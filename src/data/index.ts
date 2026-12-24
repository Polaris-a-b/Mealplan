/**
 * Data layer entry point. Screens import from '@/data' only.
 *
 * `api` is, in this order:
 *   1. the chud.ing server, when EXPO_PUBLIC_API_BASE is set;
 *   2. Supabase, when EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY are both set;
 *   3. the local mock, with sample data.
 * The choice is made once, when the app is built. A server that fails shows its error; nothing
 * ever falls back to the mock.
 *
 * These are require() calls on purpose: Expo writes the values above into the bundle, the
 * branches that can't run are dropped, and so are the files only they ask for. That is what keeps
 * the sample dishes out of a build that has a server.
 */
import type { Api } from './api';
import type { Place } from './types';

interface Backend {
  api: Api;
  isMock: boolean;
  demoPlace: Place | null;
}

/* eslint-disable @typescript-eslint/no-require-imports */
let backend: Backend;
if (process.env.EXPO_PUBLIC_API_BASE) {
  backend = { api: (require('./siteApi') as typeof import('./siteApi')).siteApi, isMock: false, demoPlace: null };
} else if (process.env.EXPO_PUBLIC_SUPABASE_URL && process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY) {
  backend = { api: (require('./supabaseApi') as typeof import('./supabaseApi')).supabaseApi, isMock: false, demoPlace: null };
} else {
  const mock = require('./mockApi') as typeof import('./mockApi');
  backend = { api: mock.mockApi, isMock: true, demoPlace: mock.DEMO_PLACE };
}
/* eslint-enable @typescript-eslint/no-require-imports */

export const api: Api = backend.api;

/** True when the app is running on the local mock (no backend configured). */
export const isMock = backend.isMock;

/** On the mock only: a sample neighbourhood to search around when location is refused. */
export const demoPlace = backend.demoPlace;

export * from './types';
export {
  ApiError,
  errorMessage,
  isApiError,
  FUNCTION_NAMES,
  type Api,
  type ApiErrorCode,
  type DecideRequest,
  type DecideResponse,
  type RecipeRequest,
  type RestaurantsRequest,
  type RestaurantsResponse,
  type SearchRadiusKm,
  type FridgeIdeasRequest,
  type InventRequest,
  type PotluckCreateRequest,
  type PotluckClaimRequest,
  type PotluckReleaseRequest,
  type PotluckRemoveClaimRequest,
  type PotluckSuggestRequest,
} from './api';
export {
  capitalize,
  clockLabel,
  dayDate,
  dayKey,
  daysAgo,
  distanceLabel,
  dollars,
  joinNice,
  newId,
  newToken,
  numberWord,
  priceMarks,
  restaurantLine,
  scaleQty,
  slugify,
  splitList,
  weekdayLong,
  weekdayShort,
  wholeDollars,
} from './format';
export { dishMapsUrl, mapsSearchUrl, potluckShareLabel, potluckShareUrl, siteOrigin } from './links';
export { locateMessage, locateOnce, type LocateResult } from './location';
export { CONTACT_EMAIL, PRICE_LABEL } from './plan';
export { storage } from './storage';
export {
  claimWarning,
  dietLine,
  emptySlots,
  openSlots,
  planNote,
  POTLUCK_MAX_PEOPLE,
  POTLUCK_MIN_PEOPLE,
  SLOT_LABEL,
  SLOT_LABEL_PLURAL,
  slotCounts,
  slotHint,
  tableNote,
  takenCount,
  whenLine,
} from './potluck';
export { BAYES_M, bayesScore, rankRestaurants, type RankOptions } from './ranking';
