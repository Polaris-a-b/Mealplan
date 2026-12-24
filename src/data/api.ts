/**
 * The backend contract. The app only ever talks to an `Api`:
 *  - mockApi.ts implements it locally (no network) so the app can be demoed with no backend;
 *  - siteApi.ts calls the server on chud.ing, a Cloudflare Worker;
 *  - supabaseApi.ts calls one Supabase edge function per method, same request and response.
 *
 * No AI or maps key ever lives in the app. The server holds them.
 */
import type {
  Budget,
  Dish,
  FridgeIdea,
  Meal,
  Mood,
  Plan,
  Potluck,
  PotluckDiet,
  PotluckSuggestion,
  Recipe,
  RecipeKind,
  Restaurant,
  TasteProfile,
  Usage,
} from './types';

// ---------------------------------------------------------------- errors

export type ApiErrorCode =
  /** Free plan and today's picks are used up. */
  | 'cap_reached'
  /** Unknown potluck id, unknown dish. */
  | 'not_found'
  /** Someone claimed that potluck spot first. */
  | 'slot_taken'
  /** Missing or invalid input. */
  | 'bad_request'
  /** Could not reach the backend. */
  | 'network'
  | 'unknown';

/** Every Api method rejects with one of these. `message` is safe to show (mom's voice). */
export class ApiError extends Error {
  readonly code: ApiErrorCode;
  constructor(code: ApiErrorCode, message: string) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
  }
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError;

/** A sentence to show for any thrown value. */
export const errorMessage = (e: unknown): string =>
  isApiError(e) ? e.message : "Something went wrong on my end. Give it another try in a moment.";

// ---------------------------------------------------------------- requests and responses

export interface DecideRequest {
  meal: Meal;
  moods: Mood[];
  taste: TasteProfile;
  /** What is in the fridge, the user's wording. */
  fridge: string[];
  /** Dish names eaten recently (newest first), so she does not repeat them. */
  recent: string[];
  /** Dish names already offered this round ("Something else entirely" must skip these). */
  exclude: string[];
}

export interface DecideResponse {
  dish: Dish;
  /** Usage after this pick was counted. */
  usage: Usage;
}

export interface RecipeRequest {
  /** 'write': she writes one around the fridge, diet and time. 'find': a published recipe, with its source. */
  kind: RecipeKind;
  /** Dish name. */
  dish: string;
  servings: number;
  taste: TasteProfile;
  fridge: string[];
}

export type SearchRadiusKm = 1 | 3 | 5;

export interface RestaurantsRequest {
  /** Dish name, for the wording of results. */
  dish: string;
  /** Short search phrase, e.g. 'pad thai'. */
  searchTerm: string;
  /** Search centre. Null when the user has not shared a location (free deep link still works). */
  near: { lat: number; lng: number } | null;
  /** Price ceiling. */
  budget: Budget;
  radiusKm: SearchRadiusKm;
  openNow: boolean;
}

export interface RestaurantsResponse {
  /**
   * 'maps-link': free plan. `restaurants` is empty; send the user to `mapsUrl`.
   * 'ranked': supporter. `restaurants` is the ranked list, best first (at most 5).
   */
  access: 'maps-link' | 'ranked';
  /** Search for this dish in the user's maps app. Always present, on every plan. */
  mapsUrl: string;
  /** Label for the search centre, e.g. "Queen St W, Toronto". Empty when unknown. */
  area: string;
  restaurants: Restaurant[];
}

export interface FridgeIdeasRequest {
  fridge: string[];
  taste: TasteProfile;
  /** Default 3. */
  limit?: number;
}

export interface InventRequest {
  fridge: string[];
  taste: TasteProfile;
  servings: number;
}

export interface PotluckCreateRequest {
  occasion: string;
  when: string;
  /** 4 to 20. */
  people: number;
  diets: PotluckDiet[];
  hostName: string;
}

export interface PotluckClaimRequest {
  potluckId: string;
  slotId: string;
  /** Guest's name. */
  name: string;
  dish: string;
  /**
   * A random string this device makes up and keeps (16 to 64 letters, digits, - or _). Sending
   * the same one with potluckRelease is how a guest with no account takes their claim back.
   */
  token?: string;
}

export interface PotluckReleaseRequest {
  potluckId: string;
  slotId: string;
  /** The token sent with the claim. */
  token: string;
}

export interface PotluckRemoveClaimRequest {
  potluckId: string;
  slotId: string;
}

export interface PotluckSuggestRequest {
  potluckId: string;
  slotId: string;
  /** 0 for the first idea, 1 for the next, and so on ("Decide for me" pressed again). */
  turn: number;
}

// ---------------------------------------------------------------- the interface

export interface Api {
  /** Pick a dish. Counts one pick; rejects with 'cap_reached' on the free plan after five a day. */
  decide(req: DecideRequest): Promise<DecideResponse>;
  /** A recipe for a dish, written or found. Free on every plan. */
  recipe(req: RecipeRequest): Promise<Recipe>;
  /** Where to eat the dish. Free plan gets a maps deep link; supporters get the ranked list. */
  restaurants(req: RestaurantsRequest): Promise<RestaurantsResponse>;
  /** Dishes that use the fridge, fewest things to buy first. */
  fridgeIdeas(req: FridgeIdeasRequest): Promise<FridgeIdea[]>;
  /** A recipe that uses only what is in the fridge (plus oil, salt, pepper). */
  inventFromFridge(req: InventRequest): Promise<Recipe>;
  /** Set up a potluck. The returned id is the share link's slug. */
  potluckCreate(req: PotluckCreateRequest): Promise<Potluck>;
  /** Read a potluck by id. No account needed. Rejects with 'not_found'. */
  potluckGet(id: string): Promise<Potluck>;
  /** Claim an open spot. Rejects with 'slot_taken' or 'not_found'. Returns the updated potluck. */
  potluckClaim(req: PotluckClaimRequest): Promise<Potluck>;
  /** The guest who claimed a spot gives it back. Rejects with 'bad_request' when the token does not match. */
  potluckRelease(req: PotluckReleaseRequest): Promise<Potluck>;
  /** Host only: clear a spot (a joke entry, a guest who dropped out). Returns the updated potluck. */
  potluckRemoveClaim(req: PotluckRemoveClaimRequest): Promise<Potluck>;
  /** Host only: delete the potluck. The link stops working and the guests' names are gone. */
  potluckDelete(id: string): Promise<void>;
  /** "Decide for me" on the guest page: something that fits the spot and the table's diets. */
  potluckSuggest(req: PotluckSuggestRequest): Promise<PotluckSuggestion>;
  /** Plan and today's pick count. */
  usage(): Promise<Usage>;
  /**
   * Mock only: switch plan so the supporter screens can be demoed. Undefined on the real
   * backend, where the plan changes through a purchase, never from the client.
   */
  devSetPlan?(plan: Plan): Promise<Usage>;
  /** Forget what this backend kept on this device: the mock's records, or the site's host tokens. */
  devReset?(): Promise<void>;
}

/** Edge function name for each method (supabase/functions/<name>). */
export const FUNCTION_NAMES = {
  decide: 'decide',
  recipe: 'recipe',
  restaurants: 'restaurants',
  fridgeIdeas: 'fridge-ideas',
  inventFromFridge: 'invent-from-fridge',
  potluckCreate: 'potluck-create',
  potluckGet: 'potluck-get',
  potluckClaim: 'potluck-claim',
  potluckRelease: 'potluck-release',
  potluckRemoveClaim: 'potluck-remove-claim',
  potluckDelete: 'potluck-delete',
  potluckSuggest: 'potluck-suggest',
  usage: 'usage',
} as const satisfies Record<Exclude<keyof Api, 'devSetPlan' | 'devReset'>, string>;
