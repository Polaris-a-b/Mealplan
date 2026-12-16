/**
 * The demo catalogue in a usable shape, plus the matching rules the mock backend uses
 * (diet tags, fridge matching, diagram labels). Local only: nothing here touches the network.
 */
import { RAW_DISHES, type RawDish, type RawStyle } from './catalogue';
import { capitalize, slugify } from './format';
import type { Diet, DishOption, Ingredient, Meal } from './types';

export interface CatalogueIngredient {
  name: string;
  /** Amount for 2 servings; null when there is no number. */
  qty: number | null;
  unit: string;
}

export interface CatalogueDish {
  id: string;
  name: string;
  cuisine: string;
  meals: Record<Meal, boolean>;
  diets: Diet[];
  minutes: number;
  costCook: number;
  costOut: number;
  searchTerm: string;
  style: RawStyle;
  /** Main protein or ingredient, for step templates. */
  main: string;
  keywords: string;
  ingredients: CatalogueIngredient[];
  /** Dish-specific steps, when the catalogue has them. */
  steps: string[] | null;
}

/** Servings the catalogue amounts are written for. */
export const CATALOGUE_SERVINGS = 2;

const TAG_DIETS: Record<string, Diet[]> = {
  v: ['Vegetarian'],
  vg: ['Vegan', 'Vegetarian', 'Dairy-free'],
  gf: ['Gluten-free'],
  df: ['Dairy-free'],
  h: ['Halal'],
  lc: ['Low-carb'],
};

/** '1 1/2 cups' -> { qty: 1.5, unit: 'cups' }; 'to serve' -> { qty: null, unit: 'to serve' }. */
export function parseQty(text: string): { qty: number | null; unit: string } {
  const t = text.trim();
  const m = /^(\d+(?:\.\d+)?)(?:\s+(\d+)\/(\d+)|\/(\d+))?\s*(.*)$/.exec(t);
  if (!m) return { qty: null, unit: t };
  let n = Number(m[1]);
  if (m[2] && m[3]) n += Number(m[2]) / Number(m[3]);
  if (m[4]) n /= Number(m[4]);
  return { qty: n, unit: m[5].trim() };
}

function build(raw: RawDish): CatalogueDish {
  const diets = new Set<Diet>();
  for (const tag of raw.tags.split(/\s+/).filter(Boolean)) for (const d of TAG_DIETS[tag] ?? []) diets.add(d);
  return {
    id: slugify(raw.name),
    name: raw.name,
    cuisine: raw.cuisine,
    meals: { lunch: raw.meals.includes('L'), dinner: raw.meals.includes('D') },
    diets: [...diets],
    minutes: raw.mins,
    costCook: raw.costCook,
    costOut: raw.costOut,
    searchTerm: raw.searchTerm,
    style: raw.style,
    main: raw.main,
    keywords: raw.keywords,
    ingredients: raw.ingredients.split(';').map((part) => {
      const [name, qty = ''] = part.split('=');
      return { name: name.trim(), ...parseQty(qty) };
    }),
    steps: raw.steps ?? null,
  };
}

export const DISHES: readonly CatalogueDish[] = RAW_DISHES.map(build);

const BY_ID = new Map(DISHES.map((d) => [d.id, d]));

/** Find a catalogue dish by id, exact name or search term (case-insensitive). */
export function findDish(nameOrId: string): CatalogueDish | null {
  const n = nameOrId.trim().toLowerCase();
  if (!n) return null;
  return BY_ID.get(slugify(n)) ?? DISHES.find((d) => d.searchTerm === n) ?? DISHES.find((d) => d.name.toLowerCase().includes(n)) ?? null;
}

/** Everything searchable about a dish, lower case. */
export const dishText = (d: CatalogueDish): string =>
  `${d.name} ${d.cuisine} ${d.searchTerm} ${d.keywords} ${d.ingredients.map((i) => i.name).join(' ')}`.toLowerCase();

// ---------------------------------------------------------------- fridge matching

/** Things every kitchen is assumed to have; never counted as "to buy". */
const STAPLES = new Set(['salt', 'pepper', 'black pepper', 'salt and pepper', 'oil', 'olive oil', 'water', 'sugar']);

export const isStaple = (ingredient: string): boolean => STAPLES.has(ingredient.trim().toLowerCase());

/**
 * Words that turn an ingredient into a different product: "chicken" in the fridge does not
 * cover "chicken broth", and "rice" does not cover "rice noodles".
 */
const PRODUCT_WORDS = ['broth', 'stock', 'noodles', 'vinegar', 'sauce', 'paste', 'powder', 'oil', 'milk', 'butter', 'flakes', 'seeds', 'leaves', 'juice', 'wrappers', 'cream', 'flour'];

const singular = (w: string): string => (w.length > 3 && w.endsWith('es') && !w.endsWith('ses') ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w);
const tokens = (s: string): string[] =>
  s
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((w) => w && w !== 'or' && w !== 'and')
    .map(singular);

const hasPhrase = (hay: string[], needle: string[]): boolean => {
  if (!needle.length || needle.length > hay.length) return false;
  for (let i = 0; i + needle.length <= hay.length; i += 1) if (needle.every((w, k) => hay[i + k] === w)) return true;
  return false;
};

/** Does one fridge item cover one ingredient? */
export function covers(fridgeItem: string, ingredient: string): boolean {
  const f = tokens(fridgeItem);
  const g = tokens(ingredient);
  if (!f.length || !g.length) return false;
  if (!hasPhrase(g, f) && !hasPhrase(f, g)) return false;
  const product = PRODUCT_WORDS.map(singular).find((w) => g.includes(w));
  return !product || f.includes(product);
}

/** The fridge item that covers this ingredient, if any. */
export const fridgeMatch = (fridge: readonly string[], ingredient: string): string | null => fridge.find((item) => covers(item, ingredient)) ?? null;

export interface FridgeFit {
  /** Fridge items the dish uses. */
  uses: string[];
  /** Ingredient names not covered (staples left out). */
  missing: string[];
  /** Ingredients counted (staples left out). */
  total: number;
}

export function fridgeFit(dish: CatalogueDish, fridge: readonly string[]): FridgeFit {
  const uses = new Set<string>();
  const missing: string[] = [];
  let total = 0;
  for (const ing of dish.ingredients) {
    if (isStaple(ing.name)) continue;
    total += 1;
    const hit = fridgeMatch(fridge, ing.name);
    if (hit) uses.add(hit);
    else missing.push(ing.name);
  }
  return { uses: [...uses], missing, total };
}

/** Catalogue ingredients as recipe ingredients, marked against the fridge. */
export const toIngredients = (dish: CatalogueDish, fridge: readonly string[]): Ingredient[] =>
  dish.ingredients.map((i) => ({ qty: i.qty, unit: i.unit, name: i.name, have: isStaple(i.name) || fridgeMatch(fridge, i.name) != null }));

// ---------------------------------------------------------------- taste rules

export const fitsDiets = (dish: CatalogueDish, diets: readonly Diet[]): boolean => diets.every((d) => dish.diets.includes(d));

export const avoids = (dish: CatalogueDish, avoid: readonly string[]): boolean => {
  const text = dishText(dish);
  return !avoid.some((a) => a && text.includes(singular(a.toLowerCase())));
};

// ---------------------------------------------------------------- diagram labels

const PARTS_OVERRIDE: Record<string, [string, string, string, string]> = {
  'pad-thai': ['Rice noodles', 'Egg', 'Peanuts', 'Green onion'],
  'chicken-shoyu-ramen': ['Noodles', 'Soft egg', 'Sesame', 'Spinach'],
  bibimbap: ['Rice', 'Fried egg', 'Sesame', 'Spinach'],
};

const DULL = /^(salt|pepper|black pepper|salt and pepper|oil|olive oil|water|sugar|brown sugar|flour|cornstarch|butter|garlic)$/;

/** Four short ingredient labels for the diagram, most characteristic first. */
export function diagramParts(dish: CatalogueDish): [string, string, string, string] {
  const fixed = PARTS_OVERRIDE[dish.id];
  if (fixed) return fixed;
  const names = dish.ingredients.map((i) => i.name.split(' or ')[0].trim());
  const good = names.filter((n) => n.length <= 16 && !DULL.test(n));
  const rest = names.filter((n) => !good.includes(n)).map((n) => (n.length > 16 ? (n.split(' ').pop() ?? n) : n));
  const picked = [...good, ...rest, 'Salt', 'Pepper', 'Oil', 'Heat'].slice(0, 4).map(capitalize);
  return [picked[0], picked[1], picked[2], picked[3]];
}

/** A catalogue dish as the app's DishOption, with the given reason. */
export const toDishOption = (dish: CatalogueDish, reason: string): DishOption => ({
  id: dish.id,
  name: dish.name,
  cuisine: dish.cuisine,
  minutes: dish.minutes,
  diets: dish.diets,
  reason,
  parts: diagramParts(dish),
  costs: { cook: dish.costCook, out: dish.costOut },
  searchTerm: dish.searchTerm,
});
