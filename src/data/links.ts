/** Links out of the app. Building a URL makes no network call; opening one hands off to the OS. */
import { Platform } from 'react-native';

/** Search the user's maps app: Apple Maps on iOS, Google Maps elsewhere. No API key involved. */
export function mapsSearchUrl(query: string): string {
  const q = encodeURIComponent(query.trim());
  return Platform.OS === 'ios' ? `https://maps.apple.com/?q=${q}` : `https://www.google.com/maps/search/?api=1&query=${q}`;
}

/** "pad thai" -> a maps search for restaurants serving it near the user. */
export const dishMapsUrl = (searchTerm: string): string => mapsSearchUrl(`${searchTerm} restaurant`);

const trimSlashes = (url: string): string => {
  let end = url.length;
  while (end > 0 && url[end - 1] === '/') end -= 1;
  return url.slice(0, end);
};

/**
 * Public origin for share links. Set EXPO_PUBLIC_SITE_URL in production; on web it falls back
 * to wherever the app is being served from, sub-path included (EXPO_BASE_URL is Expo's own name
 * for experiments.baseUrl, and is empty in a normal build).
 */
export function siteOrigin(): string {
  const fromEnv = process.env.EXPO_PUBLIC_SITE_URL;
  if (fromEnv) return trimSlashes(fromEnv);
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    // A sandboxed frame has an opaque origin, which reads as the string "null".
    try {
      const origin = window.location?.origin;
      if (origin && /^https?:\/\//.test(origin)) return trimSlashes(`${origin}${process.env.EXPO_BASE_URL ?? ''}`);
    } catch {
      // Fall through to the public address.
    }
  }
  return 'https://momskitchen.app';
}

/** The link a host sends to guests: <origin>/p/<id>, or <origin>/kitchen/app/p/<id> on chud.ing. */
export const potluckShareUrl = (id: string): string => `${siteOrigin()}/p/${encodeURIComponent(id)}`;

/** The same link without the scheme, for display: 'momskitchen.app/p/sunday-at-mayas'. */
export const potluckShareLabel = (id: string): string => {
  const url = potluckShareUrl(id);
  const at = url.indexOf('://');
  return at < 0 ? url : url.slice(at + 3);
};
