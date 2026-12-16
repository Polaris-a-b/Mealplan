/**
 * Wire types for the edge functions: a mirror of src/data/types.ts and the request types in
 * src/data/api.ts. Edge functions are bundled from supabase/functions only, so they cannot
 * import the app's files. If a shape changes there, change it here too.
 */

export type Meal = 'lunch' | 'dinner';

export const MEALS = ['lunch', 'dinner'] as const;
export const MOODS = ['Cozy', 'Fresh', 'Spicy', 'Quick', 'Cheap', 'Healthy', 'Noodles', 'Comfort'] as const;
export type Mood = (typeof MOODS)[number];

export const DIETS = ['Vegetarian', 'Vegan', 'Gluten-free', 'Dairy-free', 'Halal', 'Low-carb'] as const;
export type Diet = (typeof DIETS)[number];

export type Budget = 1 | 2 | 3 | 4;
export type Plan = 'free' | 'supporter';
export const FREE_DAILY_PICKS = 5;

export interface TasteProfile {
  diets: Diet[];
  avoid: string[];
  budget: Budget;
  minutes: number;
}

export interface DishOption {
  id: string;
  name: string;
  cuisine: string;
  minutes: number;
  diets: Diet[];
  reason: string;
  parts: [string, string, string, string];
  costs: { cook: number; out: number };
  searchTerm: string;
}

export interface Dish extends DishOption {
  alternates: DishOption[];
}

export type RecipeKind = 'write' | 'find';

export interface Ingredient {
  qty: number | null;
  unit: string;
  name: string;
  have: boolean;
}

export interface Recipe {
  title: string;
  kind: RecipeKind;
  servings: number;
  minutes: number;
  ingredients: Ingredient[];
  steps: string[];
  note: string;
  tip: string;
  source: { name: string; url: string | null } | null;
}

export interface Restaurant {
  id: string;
  name: string;
  rating: number | null;
  reviews: number | null;
  price: Budget | null;
  distance: number | null;
  open: boolean | null;
  score: number;
  why: string;
  address: string;
  mapsUrl: string;
}

export interface RestaurantsResponse {
  access: 'maps-link' | 'ranked';
  mapsUrl: string;
  area: string;
  restaurants: Restaurant[];
}

export interface FridgeIdea {
  id: string;
  name: string;
  minutes: number;
  uses: string[];
  missing: string[];
  total: number;
  dish: DishOption;
}

export interface Usage {
  plan: Plan;
  day: string;
  picksToday: number;
  cap: number | null;
}

export const SLOT_KINDS = ['main', 'side', 'dessert', 'drinks'] as const;
export type SlotKind = (typeof SLOT_KINDS)[number];

export const POTLUCK_DIETS = ['Vegetarian', 'Nut allergy', 'Vegan', 'Gluten-free', 'Dairy-free', 'Halal'] as const;
export type PotluckDiet = (typeof POTLUCK_DIETS)[number];

export interface Claim {
  name: string;
  dish: string;
  warning: string | null;
  at: string;
}

export interface Slot {
  id: string;
  kind: SlotKind;
  claim: Claim | null;
}

export interface Potluck {
  id: string;
  occasion: string;
  when: string;
  people: number;
  diets: PotluckDiet[];
  hostName: string;
  slots: Slot[];
  note: string;
  createdAt: string;
}

export interface PotluckSuggestion {
  dish: string;
  why: string;
}
