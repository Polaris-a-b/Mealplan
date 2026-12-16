/**
 * restaurants: where to eat the dish. POST RestaurantsRequest -> RestaurantsResponse.
 *
 *   Free plan  -> { access: 'maps-link' }: a maps search link built from the dish name. No paid
 *                 call, no database write. This is what keeps eating out free to offer.
 *   Supporter  -> { access: 'ranked' }: Google Places Text Search (New), ranked by Bayesian
 *                 average. One paid call per (search term, location rounded to about 1 km,
 *                 radius) per 24 hours, shared by every supporter nearby; budget and open-now
 *                 are applied to the cached places, so changing those filters costs nothing.
 */
// @ts-ignore: Deno needs the .ts extension; the app's tsc (which also checks this folder) flags it.
import { ipKey, localDay, requireUser } from '../_shared/auth.ts';
// @ts-ignore: see above.
import { bad, env, envNumber, handle, HttpError, isRecord } from '../_shared/http.ts';
// @ts-ignore: see above.
import { cacheGet, cacheKey, cachePut, planOf, rateLimit, takeRestaurantLookup, withSpend } from '../_shared/limits.ts';
// @ts-ignore: see above.
import { haversine, rankRestaurants } from '../_shared/ranking.ts';
// @ts-ignore: see above.
import type { Budget, Restaurant, RestaurantsResponse } from '../_shared/types.ts';
// @ts-ignore: see above.
import { bool, budget, int, requiredText, text } from '../_shared/validate.ts';

const DAY = 24 * 60 * 60;

/** Only what the list shows. Rating, price and hours put this in the Enterprise tier of Text Search. */
const FIELD_MASK = [
  'places.id',
  'places.displayName',
  'places.formattedAddress',
  'places.location',
  'places.rating',
  'places.userRatingCount',
  'places.priceLevel',
  'places.googleMapsUri',
  'places.regularOpeningHours.periods',
  'places.utcOffsetMinutes',
].join(',');

const PRICE: Record<string, Budget> = { PRICE_LEVEL_FREE: 1, PRICE_LEVEL_INEXPENSIVE: 1, PRICE_LEVEL_MODERATE: 2, PRICE_LEVEL_EXPENSIVE: 3, PRICE_LEVEL_VERY_EXPENSIVE: 4 };

interface Period {
  /** Minutes from Sunday 00:00, place-local. */
  open: number;
  /** Null for a place that never closes. */
  close: number | null;
}

/** A place as cached: nothing that depends on who is asking or when. */
interface Place {
  id: string;
  name: string;
  address: string;
  lat: number | null;
  lng: number | null;
  rating: number | null;
  reviews: number | null;
  price: Budget | null;
  mapsUrl: string;
  periods: Period[] | null;
  utcOffsetMinutes: number | null;
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.trim().slice(0, max) : '');

const mapsSearchUrl = (query: string): string => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;

function weekMinute(point: unknown): number | null {
  if (!isRecord(point)) return null;
  const day = num(point.day);
  const hour = num(point.hour);
  if (day == null || hour == null) return null;
  return day * 1440 + hour * 60 + (num(point.minute) ?? 0);
}

function toPlace(raw: unknown): Place | null {
  if (!isRecord(raw)) return null;
  const name = isRecord(raw.displayName) ? str(raw.displayName.text, 80) : '';
  const id = str(raw.id, 120);
  if (!name || !id) return null;
  const address = str(raw.formattedAddress, 160);
  const location = isRecord(raw.location) ? raw.location : {};
  const hours = isRecord(raw.regularOpeningHours) ? raw.regularOpeningHours.periods : null;
  const periods = Array.isArray(hours)
    ? hours.flatMap((p): Period[] => {
        const open = isRecord(p) ? weekMinute(p.open) : null;
        return open == null ? [] : [{ open, close: isRecord(p) ? weekMinute(p.close) : null }];
      })
    : null;
  const uri = str(raw.googleMapsUri, 300);
  const price = typeof raw.priceLevel === 'string' ? PRICE[raw.priceLevel] : undefined;
  return {
    id,
    name,
    address,
    lat: num(location.latitude),
    lng: num(location.longitude),
    rating: num(raw.rating),
    reviews: num(raw.userRatingCount),
    price: price ?? null,
    mapsUrl: uri.startsWith('https://') ? uri : mapsSearchUrl(`${name} ${address}`),
    periods,
    utcOffsetMinutes: num(raw.utcOffsetMinutes),
  };
}

/** Open right now, worked out from the weekly hours so a day-old cache entry is still right. */
function isOpen(place: Place, now: number): boolean | null {
  if (!place.periods || place.utcOffsetMinutes == null) return null;
  if (!place.periods.length) return false;
  const local = new Date(now + place.utcOffsetMinutes * 60_000);
  const t = local.getUTCDay() * 1440 + local.getUTCHours() * 60 + local.getUTCMinutes();
  const WEEK = 7 * 1440;
  return place.periods.some((p) => {
    if (p.close == null) return true;
    const close = p.close > p.open ? p.close : p.close + WEEK;
    return (t >= p.open && t < close) || (t + WEEK >= p.open && t + WEEK < close);
  });
}

function why(r: Omit<Restaurant, 'score' | 'why'>, term: string): string {
  if (r.reviews != null && r.reviews < 30) return 'New on the block, so only a handful of reviews so far.';
  if (r.reviews != null && r.reviews >= 800 && r.rating != null) return `A proven favorite. A lot of people have eaten here and still rate it ${r.rating.toFixed(1)}.`;
  if (r.distance != null && r.distance < 800) return `Close enough to walk, about ${Math.max(1, Math.round(r.distance / 80))} minutes, and well liked for ${term}.`;
  if (r.price === 1) return 'The cheapest good option in range.';
  return `A solid local pick for ${term}.`;
}

async function searchPlaces(term: string, lat: number, lng: number, radiusMeters: number): Promise<Place[]> {
  const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': env('GOOGLE_PLACES_API_KEY'), 'X-Goog-FieldMask': FIELD_MASK },
    body: JSON.stringify({
      textQuery: `${term} restaurant`,
      // A bias, not a fence: the radius is enforced on the results below.
      locationBias: { circle: { center: { latitude: lat, longitude: lng }, radius: radiusMeters } },
      pageSize: 20,
    }),
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) {
    console.error(`Google Places HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`);
    throw new HttpError(502, 'unknown', "I couldn't get a look at the places nearby just now. The maps link still works.");
  }
  const body: unknown = await res.json();
  const places = isRecord(body) && Array.isArray(body.places) ? body.places : [];
  return places.flatMap((p) => toPlace(p) ?? []);
}

Deno.serve(
  handle(async (req, body): Promise<RestaurantsResponse> => {
    const user = await requireUser(req);
    const dish = text(body.dish, 80, 'the dish');
    const term = (text(body.searchTerm, 40, 'the dish') || requiredText(dish, 40, 'to know which dish')).toLowerCase();
    const ceiling = budget(body.budget);
    const radiusKm = int(body.radiusKm, 1, 5, 3, 'how far to look');
    const radiusMeters = (radiusKm <= 1 ? 1 : radiusKm <= 3 ? 3 : 5) * 1000;
    const openNow = bool(body.openNow);
    let near: { lat: number; lng: number } | null = null;
    if (body.near != null) {
      const n = isRecord(body.near) ? body.near : {};
      const lat = num(n.lat);
      const lng = num(n.lng);
      if (lat == null || lng == null || Math.abs(lat) > 90 || Math.abs(lng) > 180) throw bad("I couldn't read where you are.");
      near = { lat, lng };
    }

    // The app swaps this for an Apple Maps link on iPhones; it never needs a key either way.
    const base: RestaurantsResponse = { access: 'maps-link', mapsUrl: mapsSearchUrl(`${term} restaurant`), area: near ? 'your location' : '', restaurants: [] };

    if ((await planOf(user)) !== 'supporter') return base;
    // A supporter who has not shared a location yet: nothing to rank around.
    if (!near) return { ...base, access: 'ranked' };

    await rateLimit(`restaurants:ip:${await ipKey(req)}`, 3600, 120);

    // Two decimals is a grid of roughly one kilometre: neighbours share one paid lookup.
    const centre = { lat: Math.round(near.lat * 100) / 100, lng: Math.round(near.lng * 100) / 100 };
    const key = await cacheKey('restaurants.v1', { term, lat: centre.lat, lng: centre.lng, radiusMeters });
    let places = await cacheGet<Place[]>(key);
    if (!places) {
      await takeRestaurantLookup(user, localDay(req));
      // Default: $35 per 1,000 Text Search Enterprise requests. Set PLACES_COST_USD_PER_1000 to your rate.
      const costMicro = envNumber('PLACES_COST_USD_PER_1000', 35) * 1000;
      places = await withSpend('places', costMicro, async () => ({
        // The grid cell's corner can be about 700 m from the user, so look a little wider.
        value: await searchPlaces(term, centre.lat, centre.lng, radiusMeters + 800),
        actualMicro: costMicro,
      }), 'supporter');
      await cachePut(key, 'restaurants', places, DAY);
    }

    const now = Date.now();
    const origin = near;
    const candidates = places.map((p) => {
      const partial = {
        id: p.id,
        name: p.name,
        rating: p.rating,
        reviews: p.reviews,
        price: p.price,
        distance: p.lat != null && p.lng != null ? haversine(origin.lat, origin.lng, p.lat, p.lng) : null,
        open: isOpen(p, now),
        address: p.address,
        mapsUrl: p.mapsUrl,
      };
      return { ...partial, why: why(partial, term) };
    });
    const ranked = rankRestaurants(candidates, { budget: ceiling, radiusMeters, openNow, limit: 5 });
    return { ...base, access: 'ranked', restaurants: ranked.map((r) => ({ ...r, score: Math.round(r.score * 1000) / 1000 })) };
  }),
);
