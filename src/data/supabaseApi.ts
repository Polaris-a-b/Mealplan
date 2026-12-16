/**
 * The real backend: Supabase edge functions in supabase/functions, six of them.
 *
 *   decide       POST DecideRequest                          -> DecideResponse
 *   recipe       POST RecipeRequest                          -> Recipe
 *   restaurants  POST RestaurantsRequest                     -> RestaurantsResponse
 *   fridge       POST { op: 'ideas' | 'invent', ...request } -> FridgeIdea[] | Recipe
 *   potluck      POST { op: 'create' | 'get' | 'claim' | 'suggest' | 'release' | 'remove' | 'delete', ...request }
 *                                                            -> Potluck | PotluckSuggestion | { deleted: true }
 *   usage        POST {}                                     -> Usage
 *
 *  - Failure: non-2xx with JSON { "error": { "code": ApiErrorCode, "message": string } }.
 *    The message is written in mom's voice by the function and shown to the user as is.
 *  - Identity: the app signs in anonymously on first use (supabaseClient.ts) and the client
 *    attaches that user's token to every call. The guest side of a potluck (get, claim,
 *    release, suggest) works without signing in, so opening a share link never creates an account.
 *  - Two extra headers go on every call:
 *      x-local-day   the caller's local day 'YYYY-MM-DD'; the pick count resets when it changes
 *      x-device-id   a random id for this install (not used for limits; those follow the user)
 *  - The plan and every count are decided on the server. Nothing sent from here can raise them.
 */
import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';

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
import { dayKey } from './format';
import { dishMapsUrl } from './links';
import { ensureSession, getDeviceId, getSupabase, renewSession } from './supabaseClient';
import type { FridgeIdea, Potluck, PotluckSuggestion, Recipe, Usage } from './types';

const CODES: readonly ApiErrorCode[] = ['cap_reached', 'not_found', 'slot_taken', 'bad_request', 'network', 'unknown'];
const isCode = (value: unknown): value is ApiErrorCode => typeof value === 'string' && (CODES as readonly string[]).includes(value);

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

const OFFLINE = "I can't reach the kitchen right now. Check your connection and try again.";
const BROKEN = 'Something went wrong on my end. Give it another try in a moment.';

async function toApiError(error: unknown): Promise<ApiError> {
  if (error instanceof FunctionsFetchError) return new ApiError('network', OFFLINE);
  if (error instanceof FunctionsHttpError) {
    const response: unknown = error.context;
    if (response instanceof Response) {
      try {
        const body: unknown = await response.json();
        const inner = isRecord(body) ? body.error : null;
        if (isRecord(inner) && isCode(inner.code)) {
          return new ApiError(inner.code, typeof inner.message === 'string' && inner.message ? inner.message : BROKEN);
        }
      } catch {
        // Not JSON: fall through to the status code.
      }
      if (response.status === 404) return new ApiError('not_found', "I can't find that. Check the link and try again.");
      if (response.status === 429) return new ApiError('cap_reached', "That's all my picks for today. I'll have fresh ideas tomorrow.");
    }
  }
  return new ApiError('unknown', BROKEN);
}

type FunctionName = 'decide' | 'recipe' | 'restaurants' | 'fridge' | 'potluck' | 'usage';

interface CallOptions {
  /** False for the guest side of a potluck: it must work with no account. */
  account?: boolean;
}

const isUnauthorized = (error: unknown): boolean =>
  error instanceof FunctionsHttpError && error.context instanceof Response && error.context.status === 401;

async function call<Res>(name: FunctionName, body: object, { account = true }: CallOptions = {}): Promise<Res> {
  let data: unknown;
  let error: unknown;
  try {
    if (account && !(await ensureSession())) throw new ApiError('network', OFFLINE);
    const headers = { 'x-device-id': await getDeviceId(), 'x-local-day': dayKey() };
    ({ data, error } = await getSupabase().functions.invoke(name, { body, headers }));
    // The server no longer knows this session: start a fresh anonymous one and ask once more.
    if (account && isUnauthorized(error) && (await renewSession())) {
      ({ data, error } = await getSupabase().functions.invoke(name, { body, headers }));
    }
  } catch {
    throw new ApiError('network', OFFLINE);
  }
  if (error) throw await toApiError(error);
  if (data == null) throw new ApiError('unknown', BROKEN);
  // The edge functions validate and shape every response; the shapes are the ones in api.ts.
  return data as Res;
}

const GUEST: CallOptions = { account: false };

export const supabaseApi: Api = {
  decide: (req: DecideRequest) => call<DecideResponse>('decide', req),
  recipe: (req: RecipeRequest) => call<Recipe>('recipe', req),
  restaurants: async (req: RestaurantsRequest) => {
    const res = await call<RestaurantsResponse>('restaurants', req);
    // The search link is built here so it opens the right maps app for this device (Apple Maps on iOS).
    return { ...res, mapsUrl: dishMapsUrl(req.searchTerm || req.dish) };
  },
  fridgeIdeas: (req: FridgeIdeasRequest) => call<FridgeIdea[]>('fridge', { op: 'ideas', ...req }),
  inventFromFridge: (req: InventRequest) => call<Recipe>('fridge', { op: 'invent', ...req }),
  potluckCreate: (req: PotluckCreateRequest) => call<Potluck>('potluck', { op: 'create', ...req }),
  potluckGet: (id: string) => call<Potluck>('potluck', { op: 'get', id }, GUEST),
  potluckClaim: (req: PotluckClaimRequest) => call<Potluck>('potluck', { op: 'claim', ...req }, GUEST),
  potluckRelease: (req: PotluckReleaseRequest) => call<Potluck>('potluck', { op: 'release', ...req }, GUEST),
  potluckRemoveClaim: (req: PotluckRemoveClaimRequest) => call<Potluck>('potluck', { op: 'remove', ...req }),
  potluckDelete: async (id: string) => {
    await call<{ deleted: true }>('potluck', { op: 'delete', id });
  },
  potluckSuggest: (req: PotluckSuggestRequest) => call<PotluckSuggestion>('potluck', { op: 'suggest', ...req }, GUEST),
  usage: () => call<Usage>('usage', {}),
};
