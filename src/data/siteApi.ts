/**
 * The chud.ing backend: one Cloudflare Worker, in that site's repo under src/kitchen/.
 *
 *   POST <EXPO_PUBLIC_API_BASE>/<name>, name one of
 *   decide, recipe, restaurants, fridge, potluck, usage
 *
 * The requests, the answers and the errors are the Supabase functions' (see supabaseApi.ts), so
 * the screens can't tell the two apart. What differs:
 *  - There are no accounts. `x-device-id`, a random id kept on this device, is what picks are
 *    counted by.
 *  - The host of a potluck is whoever holds its host token. It is made up here, sent when the
 *    table is set up, kept on this device, and sent again to clear a spot or delete the table.
 *
 * When the server can't be reached or fails, that is what the caller hears. There is no sample
 * data in here to fall back on.
 */
import {
  ApiError,
  type Api,
  type ApiErrorCode,
  type DecideRequest,
  type DecideResponse,
  type FridgeIdeasRequest,
  type InventRequest,
  type PotluckClaimRequest,
  type PotluckCreateRequest,
  type PotluckReleaseRequest,
  type PotluckRemoveClaimRequest,
  type PotluckSuggestRequest,
  type RecipeRequest,
  type RestaurantsRequest,
  type RestaurantsResponse,
} from './api';
import { getDeviceId } from './device';
import { dayKey, newToken } from './format';
import { dishMapsUrl } from './links';
import { storage } from './storage';
import type { FridgeIdea, Potluck, PotluckSuggestion, Recipe, Usage } from './types';

const BASE = process.env.EXPO_PUBLIC_API_BASE ?? '';

/** Longer than the server ever takes: it gives a recipe search and then Claude their own limits. */
const TIMEOUT_MS = 60_000;

const CODES: readonly ApiErrorCode[] = ['cap_reached', 'not_found', 'slot_taken', 'bad_request', 'network', 'unknown'];
const isCode = (value: unknown): value is ApiErrorCode => typeof value === 'string' && (CODES as readonly string[]).includes(value);

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

const OFFLINE = "I can't reach the kitchen right now. Check your connection and try again.";
const BROKEN = 'Something went wrong on my end. Give it another try in a moment.';

type Name = 'decide' | 'recipe' | 'restaurants' | 'fridge' | 'potluck' | 'usage';

async function call<Res>(name: Name, body: object): Promise<Res> {
  const headers = { 'Content-Type': 'application/json', 'x-device-id': await getDeviceId(), 'x-local-day': dayKey() };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let ok: boolean;
  let text: string;
  try {
    const response = await fetch(`${BASE}/${name}`, { method: 'POST', headers, body: JSON.stringify(body), signal: controller.signal });
    ok = response.ok;
    text = await response.text();
  } catch {
    throw new ApiError('network', OFFLINE);
  } finally {
    clearTimeout(timer);
  }

  let data: unknown = null;
  try {
    data = JSON.parse(text);
  } catch {
    // Not from the kitchen at all: an error page on the way there. Handled below.
  }
  // The server checks and shapes every answer; the shapes are the ones in api.ts.
  if (ok && typeof data === 'object' && data !== null) return data as Res;
  const error = isRecord(data) && isRecord(data.error) ? data.error : null;
  if (error && isCode(error.code)) throw new ApiError(error.code, typeof error.message === 'string' && error.message ? error.message : BROKEN);
  throw new ApiError('unknown', BROKEN);
}

// ---------------------------------------------------------------- host tokens

const HOSTS_KEY = 'mk.hosts.v1';

/** Host tokens by potluck id, for the tables set up on this device. */
async function hostTokens(): Promise<Record<string, string>> {
  try {
    const saved: unknown = JSON.parse((await storage.getItem(HOSTS_KEY)) ?? '{}');
    return isRecord(saved) ? (saved as Record<string, string>) : {};
  } catch {
    return {};
  }
}

/** Without a token the server answers that only the host can do this, which is right. */
const hostToken = async (id: string): Promise<string | undefined> => (await hostTokens())[id];

async function saveHostToken(id: string, token: string | null): Promise<void> {
  const { [id]: _old, ...rest } = await hostTokens();
  await storage.setItem(HOSTS_KEY, JSON.stringify(token ? { ...rest, [id]: token } : rest));
}

// ---------------------------------------------------------------- the interface

export const siteApi: Api = {
  decide: (req: DecideRequest) => call<DecideResponse>('decide', req),
  recipe: (req: RecipeRequest) => call<Recipe>('recipe', req),
  restaurants: async (req: RestaurantsRequest) => {
    const res = await call<RestaurantsResponse>('restaurants', req);
    // Built here so it opens the right maps app for this device (Apple Maps on iOS).
    return { ...res, mapsUrl: dishMapsUrl(req.searchTerm || req.dish) };
  },
  fridgeIdeas: (req: FridgeIdeasRequest) => call<FridgeIdea[]>('fridge', { op: 'ideas', ...req }),
  inventFromFridge: (req: InventRequest) => call<Recipe>('fridge', { op: 'invent', ...req }),
  potluckCreate: async (req: PotluckCreateRequest) => {
    const token = newToken();
    const potluck = await call<Potluck>('potluck', { op: 'create', ...req, hostToken: token });
    await saveHostToken(potluck.id, token);
    return potluck;
  },
  potluckGet: (id: string) => call<Potluck>('potluck', { op: 'get', id }),
  potluckClaim: (req: PotluckClaimRequest) => call<Potluck>('potluck', { op: 'claim', ...req }),
  potluckRelease: (req: PotluckReleaseRequest) => call<Potluck>('potluck', { op: 'release', ...req }),
  potluckRemoveClaim: async (req: PotluckRemoveClaimRequest) => call<Potluck>('potluck', { op: 'remove', ...req, hostToken: await hostToken(req.potluckId) }),
  potluckDelete: async (id: string) => {
    await call<{ deleted: true }>('potluck', { op: 'delete', id, hostToken: await hostToken(id) });
    await saveHostToken(id, null);
  },
  potluckSuggest: (req: PotluckSuggestRequest) => call<PotluckSuggestion>('potluck', { op: 'suggest', ...req }),
  usage: () => call<Usage>('usage', {}),
  /** "Delete everything on this phone": the host tokens go too. The device id stays, so wiping is not five more picks. */
  devReset: () => storage.removeItem(HOSTS_KEY),
};
