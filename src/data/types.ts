/**
 * Domain types shared by the app, the mock backend and the Supabase edge functions.
 * Everything here is plain JSON (no Dates, no classes) so it can cross the wire unchanged.
 */

// ---------------------------------------------------------------- basics

export type Meal = 'lunch' | 'dinner';

/** The "nudge me" chips on the Decide tab, in display order. */
export const MOODS = ['Cozy', 'Fresh', 'Spicy', 'Quick', 'Cheap', 'Healthy', 'Noodles', 'Comfort'] as const;
export type Mood = (typeof MOODS)[number];

/** Diet chips on the You tab, in display order. */
export const DIETS = ['Vegetarian', 'Vegan', 'Gluten-free', 'Dairy-free', 'Halal', 'Low-carb'] as const;
export type Diet = (typeof DIETS)[number];

/** Price level, 1 ($) to 4 ($$$$). */
export type Budget = 1 | 2 | 3 | 4;
export const BUDGETS: readonly Budget[] = [1, 2, 3, 4];

export type Plan = 'free' | 'supporter';

/** Free plan: picks per local day. Supporters have no cap. */
export const FREE_DAILY_PICKS = 5;

/** A local calendar day, 'YYYY-MM-DD'. */
export type DayKey = string;

export interface Place {
  lat: number;
  lng: number;
  /** Short human label, e.g. "Queen St W, Toronto". */
  label: string;
}

// ---------------------------------------------------------------- preferences

export interface Autopilot {
  on: boolean;
  /** 24h 'HH:MM'. */
  lunchAt: string;
  dinnerAt: string;
}

export interface Prefs {
  /** First name, used on potlucks ("Maya invited you"). May be empty. */
  name: string;
  diets: Diet[];
  /** Free text exactly as typed: "mushrooms, cilantro". Use splitList() to get items. */
  avoid: string;
  budget: Budget;
  /** Time to cook, minutes (15 to 90, step 5). */
  minutes: number;
  autopilot: Autopilot;
  /** Where to look for restaurants. Null until the user shares a location. */
  place: Place | null;
  /** An area typed by hand ("Queen St W, Toronto"), used when there is no shared location. */
  area: string;
}

/** The slice of Prefs the backend needs to choose and write food. */
export interface TasteProfile {
  diets: Diet[];
  /** Individual items, already split and trimmed. */
  avoid: string[];
  budget: Budget;
  minutes: number;
}

// ---------------------------------------------------------------- dishes

/** A dish without its alternates. */
export interface DishOption {
  /** Stable slug of the name, e.g. 'pad-thai'. */
  id: string;
  name: string;
  cuisine: string;
  /** Total cooking time in minutes. */
  minutes: number;
  /** Diets this dish satisfies. */
  diets: Diet[];
  /** Mom's reason for this pick, first person, one or two sentences. Shown as the note. */
  reason: string;
  /** Four ingredient labels for the diagram: top-left, top-right, bottom-left, bottom-right. */
  parts: [string, string, string, string];
  costs: {
    /** Grocery cost per serving, in dollars. */
    cook: number;
    /** Restaurant price per person with tax and tip, in dollars. */
    out: number;
  };
  /** Short phrase to search restaurants with, lower case: 'pad thai'. */
  searchTerm: string;
}

/** The pick, with two other options she would also stand behind. */
export interface Dish extends DishOption {
  alternates: DishOption[];
}

// ---------------------------------------------------------------- recipes

export type RecipeKind = 'write' | 'find';

export interface Ingredient {
  /** Amount for `Recipe.servings`; null when there is no number ("to serve"). */
  qty: number | null;
  /** 'oz', 'cup', 'tbsp', 'cloves', '' for a plain count, or the whole phrase when qty is null. */
  unit: string;
  name: string;
  /** True when the user's fridge already covers it. */
  have: boolean;
}

export interface RecipeSource {
  /** Where a found recipe came from. */
  name: string;
  url: string | null;
}

export interface Recipe {
  title: string;
  kind: RecipeKind;
  /** Servings the ingredient amounts are written for. Scale with scaleQty(). */
  servings: number;
  minutes: number;
  ingredients: Ingredient[];
  steps: string[];
  /** The cook's note for this recipe (her voice, one or two sentences). */
  note: string;
  /** A substitution or timing tip, plain small text. May be empty. */
  tip: string;
  /** Null for a recipe she wrote herself. */
  source: RecipeSource | null;
}

// ---------------------------------------------------------------- restaurants

export interface Restaurant {
  id: string;
  name: string;
  /** Stars out of 5, or null when unrated. */
  rating: number | null;
  reviews: number | null;
  price: Budget | null;
  /** Metres from the search centre. */
  distance: number | null;
  /** Open right now; null when unknown. */
  open: boolean | null;
  /** Bayesian average used for ranking (see ranking.ts). Higher is better. */
  score: number;
  /** One line on why it ranks where it does, in mom's voice. */
  why: string;
  address: string;
  /** Opens this place (or the search) in the user's maps app. */
  mapsUrl: string;
}

// ---------------------------------------------------------------- fridge

export interface FridgeIdea {
  /** Dish slug. */
  id: string;
  name: string;
  minutes: number;
  /** Fridge items this dish uses (the user's own wording). */
  uses: string[];
  /** Ingredients still to buy. Empty means nothing to buy. Ideas arrive sorted by this, fewest first. */
  missing: string[];
  /** Number of ingredients the dish needs in total. */
  total: number;
  /** The full dish, ready for useCurrentDish().setDish() before opening /cook. */
  dish: DishOption;
}

// ---------------------------------------------------------------- week log

export type LogHow = 'cooked' | 'ate-out';

export interface LogEntry {
  id: string;
  day: DayKey;
  meal: Meal;
  dish: string;
  how: LogHow;
  /** Restaurant name when eaten out. */
  place: string | null;
  /** What it cost per person, dollars. */
  cost: number;
  /** Dollars kept by cooking instead of eating out (0 when eaten out). */
  saved: number;
  /** ISO timestamp. */
  at: string;
}

// ---------------------------------------------------------------- usage

export interface Usage {
  plan: Plan;
  /** The local day the count belongs to. */
  day: DayKey;
  picksToday: number;
  /** Picks allowed per day, or null for no cap. */
  cap: number | null;
}

// ---------------------------------------------------------------- potluck

export const SLOT_KINDS = ['main', 'side', 'dessert', 'drinks'] as const;
export type SlotKind = (typeof SLOT_KINDS)[number];

/** Diet and allergy chips on the potluck set-up screen, in display order. */
export const POTLUCK_DIETS = ['Vegetarian', 'Nut allergy', 'Vegan', 'Gluten-free', 'Dairy-free', 'Halal'] as const;
export type PotluckDiet = (typeof POTLUCK_DIETS)[number];

export interface Claim {
  /** Guest's name as typed. */
  name: string;
  dish: string;
  /** A problem mom spotted, e.g. "Has nuts: one guest is allergic". Null when fine. */
  warning: string | null;
  /** ISO timestamp. */
  at: string;
}

export interface Slot {
  id: string;
  kind: SlotKind;
  /** Null while the spot is still open. */
  claim: Claim | null;
}

export interface Potluck {
  /** URL slug, e.g. 'sunday-at-mayas'. Whoever has it can view and claim. */
  id: string;
  occasion: string;
  /** Free text: "Sunday, 6:00 pm". */
  when: string;
  people: number;
  diets: PotluckDiet[];
  /** Host's first name; may be empty. */
  hostName: string;
  slots: Slot[];
  /** Mom's read of the table so far (gaps, allergy clashes). Her voice; never empty. */
  note: string;
  /** ISO timestamp. */
  createdAt: string;
}

/** What the app remembers about a potluck the user set up or joined. */
export interface PotluckRef {
  id: string;
  occasion: string;
  when: string;
  role: 'host' | 'guest';
  /** The slot this user claimed, when a guest. */
  slotId: string | null;
  /** The random token this device sent with its claim. Presenting it again takes the claim back. */
  token?: string | null;
  createdAt: string;
}

export interface PotluckSuggestion {
  dish: string;
  /** Why it fits this table, her voice. */
  why: string;
}
