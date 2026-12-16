/**
 * Data layer entry point. Screens import from '@/data' only.
 *
 * `api` is the Supabase-backed client when EXPO_PUBLIC_SUPABASE_URL and
 * EXPO_PUBLIC_SUPABASE_ANON_KEY are both set, otherwise the local mock.
 */
import type { Api } from './api';
import { DEMO_PLACE, mockApi } from './mockApi';
import { hasSupabase } from './supabase';
import { supabaseApi } from './supabaseApi';

/** True when the app is running on the local mock (no backend configured). */
export const isMock = !hasSupabase;

export const api: Api = hasSupabase ? supabaseApi : mockApi;

/** On the mock only: a sample neighbourhood to search around when location is refused. */
export const demoPlace = isMock ? DEMO_PLACE : null;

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
