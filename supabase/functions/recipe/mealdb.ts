/**
 * Found recipes come from TheMealDB (free, no key), the way the hackathon server did it:
 * search by name, accept only a result whose name really matches and whose ingredients pass
 * the diet check, then reshape it into the app's Recipe.
 */
// @ts-ignore: Deno needs the .ts extension; the app's tsc (which also checks this folder) flags it.
import { shoppingNote, withHave } from '../_shared/recipe.ts';
// @ts-ignore: see above.
import { clamp, hasPhrase, round2, tokens } from '../_shared/text.ts';
// @ts-ignore: see above.
import type { Diet, Recipe } from '../_shared/types.ts';

type Meal = Record<string, unknown>;

const field = (m: Meal, key: string): string => {
  const v = m[key];
  return typeof v === 'string' ? v.trim() : '';
};

/** TheMealDB writes amounts for an unstated number of people; four is its usual size. */
const MEALDB_SERVINGS = 4;
const TIMEOUT_MS = 8_000;

// ---------------------------------------------------------------- diet check

const MEAT_CATEGORIES = new Set(['Beef', 'Chicken', 'Lamb', 'Pork', 'Seafood', 'Goat']);
const MEAT_RE = /(?<![\p{L}])(chicken|beef|pork|bacon|ham|lamb|mutton|goat|veal|venison|turkey|duck|sausages?|chorizo|pancetta|prosciutto|salami|pepperoni|gammon|mince|minced meat|steaks?|fish|salmon|tuna|cod|haddock|anchov\w*|sardines?|prawns?|shrimps?|crab|lobster|mussels?|clams?|oysters?|squid|scallops?|gelatine?|lard|suet)(?![\p{L}])/iu;
const NOT_HALAL_RE = /(?<![\p{L}])(pork|bacon|ham|gammon|pancetta|prosciutto|lard|chorizo|salami|pepperoni|wine|beer|sherry|brandy|rum|bourbon|whiske?y|cognac|marsala|mirin|sake)(?![\p{L}])/iu;
const DAIRY_RE = /(?<!(coconut|almond|oat|soy|soya|rice|cashew|peanut|nut|cocoa|shea) )(?<![\p{L}])(milk|butter|cheese|cream|yogh?urt|ghee|parmesan|mozzarella|cheddar|feta|ricotta|mascarpone|cr[eè]me fra[iî]che|buttermilk|paneer|gruy[eè]re)(?![\p{L}])/iu;
const EGG_HONEY_RE = /(?<![\p{L}])(eggs?|egg yolks?|egg whites?|honey|mayonnaise|mayo)(?![\p{L}])/iu;

/** Diets an ingredient list cannot prove. With one of these, she writes the recipe herself instead. */
export const UNCHECKABLE: readonly Diet[] = ['Gluten-free', 'Low-carb'];

function ingredientsOf(m: Meal): { item: string; measure: string }[] {
  const out: { item: string; measure: string }[] = [];
  for (let i = 1; i <= 20; i += 1) {
    const item = field(m, `strIngredient${i}`);
    if (item) out.push({ item, measure: field(m, `strMeasure${i}`) });
  }
  return out;
}

function fits(m: Meal, diets: readonly Diet[], avoid: readonly string[]): boolean {
  const items = ingredientsOf(m).map((i) => i.item);
  const any = (re: RegExp) => items.some((x) => re.test(x));
  const category = field(m, 'strCategory');
  const vegan = diets.includes('Vegan');
  if ((vegan || diets.includes('Vegetarian')) && (MEAT_CATEGORIES.has(category) || any(MEAT_RE))) return false;
  if (diets.includes('Halal') && (category === 'Pork' || any(NOT_HALAL_RE))) return false;
  if ((vegan || diets.includes('Dairy-free')) && any(DAIRY_RE)) return false;
  if (vegan && any(EGG_HONEY_RE)) return false;
  if (avoid.some((a) => items.some((x) => hasPhrase(x, a)) || hasPhrase(field(m, 'strMeal'), a))) return false;
  return true;
}

// ---------------------------------------------------------------- name match

const normName = (w: string): string => (w.length > 4 ? w.replace(/[ae]$/, '') : w); // lasagna / lasagne
const nameSet = (s: string): Set<string> => new Set(tokens(s).map(normName));
const NAME_STOP = nameSet(
  'a an and the with without of in on for to or de la le el al alla au style classic easy quick simple best homemade home made ' +
    'weeknight spicy mild sweet sour savory savoury crispy creamy cheesy healthy fresh light hearty cozy one pot pan sheet mom mum my our ' +
    'bowl salad soup plate platter dish meal wrap sandwich',
);
const NAME_PROTEINS = nameSet('chicken beef pork lamb mutton goat fish salmon tuna cod shrimp prawn crab tofu turkey duck paneer bean lentil chickpea');
const NAME_COMMON = nameSet(
  'seafood egg vegetable veggie vegan vegetarian rice noodle pasta potato tomato mushroom cheese garlic lemon herb ' +
    'curry masala stew sauce fried roast roasted grilled baked braised stir fry steamed pie tart cake bread ' +
    'spaghetti penne linguine fettuccine tagliatelle macaroni rigatoni pizza burger taco burrito tortilla quesadilla',
);
const nameWords = (s: string): string[] => [...nameSet(s)].filter((w) => w.length >= 3 && !NAME_STOP.has(w));
const distinctive = (words: readonly string[]): string[] => words.filter((w) => !NAME_COMMON.has(w) && !NAME_PROTEINS.has(w));

/** 0 = not the same dish. "Spicy Weeknight Lasagne" matches "Lasagne"; "Chicken Tikka Masala" does not match "Recheado Masala Fish". */
function nameMatchScore(wanted: string, candidate: string): number {
  const want = nameWords(wanted);
  const got = nameWords(candidate);
  const shared = want.filter((w) => got.includes(w));
  const wantProteins = want.filter((w) => NAME_PROTEINS.has(w));
  const gotProteins = got.filter((w) => NAME_PROTEINS.has(w));
  if (wantProteins.length && gotProteins.length && !wantProteins.some((w) => gotProteins.includes(w))) return 0;
  const dist = distinctive(shared).length;
  return shared.length && (shared.length === want.length || shared.length >= 2 || dist >= 1) ? shared.length + dist : 0;
}

// ---------------------------------------------------------------- reshaping

const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };

/** "1 1/2 cups" -> { qty: 1.5, unit: 'cups' }; "200g" -> { qty: 200, unit: 'g' }; "Pinch" -> { qty: null, unit: 'pinch' }. */
export function parseMeasure(measure: string): { qty: number | null; unit: string } {
  const text = measure.replace(/[½¼¾⅓⅔⅛]/g, (f) => ` ${FRACTIONS[f]} `).replace(/\s+/g, ' ').trim();
  const match = /^(\d+(?:\.\d+)?)(?:\s*\/\s*(\d+))?(?:\s+(\d+)\s*\/\s*(\d+))?(?:\s+(0?\.\d+))?\s*(.*)$/.exec(text);
  if (!match) return { qty: null, unit: text.toLowerCase().slice(0, 24) };
  let qty = Number(match[1]);
  if (match[2]) qty /= Number(match[2]) || 1;
  if (match[3] && match[4]) qty += Number(match[3]) / (Number(match[4]) || 1);
  if (match[5]) qty += Number(match[5]);
  if (!Number.isFinite(qty) || qty <= 0) return { qty: null, unit: text.toLowerCase().slice(0, 24) };
  return { qty: round2(qty), unit: match[6].trim().toLowerCase().slice(0, 24) };
}

function splitInstructions(text: string): string[] {
  let lines = text
    .split(/\r?\n+/)
    .map((l) => l.replace(/^\s*(step\s*\d+\s*[:.)-]?|\d+\s*[.):-]|[-*•▢])\s*/i, '').trim())
    .filter((l) => l && !/^(step\s*)?\d+$/i.test(l));
  if (lines.length <= 2) lines = lines.flatMap((l) => l.split(/(?<=[.!?])\s+(?=[A-Z])/)).map((s) => s.trim()).filter(Boolean);
  return lines.map((l) => l.slice(0, 600)).slice(0, 14);
}

function safeUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString().slice(0, 300) : null;
  } catch {
    return null;
  }
}

async function search(query: string): Promise<Meal[]> {
  const res = await fetch(`https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(query)}`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`TheMealDB HTTP ${res.status}`);
  const body: unknown = await res.json();
  const meals = typeof body === 'object' && body !== null ? (body as { meals?: unknown }).meals : null;
  return Array.isArray(meals) ? meals.filter((m): m is Meal => typeof m === 'object' && m !== null) : [];
}

/**
 * A published recipe for `dish`, or null when TheMealDB has nothing that really is that dish
 * and fits the diets. Tries the full name, then its one or two most distinctive words.
 */
export async function findInMealDb(dish: string, diets: readonly Diet[], avoid: readonly string[], fridge: readonly string[]): Promise<Recipe | null> {
  const wanted = dish.trim();
  const raw = wanted.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const extra = distinctive(nameWords(wanted))
    .sort((a, b) => b.length - a.length)
    .slice(0, 2)
    .map((w) => raw.find((t) => t.startsWith(w)) ?? w);
  const tried = new Set<string>();
  for (const query of [wanted, ...extra]) {
    const q = query.toLowerCase();
    if (tried.has(q)) continue;
    tried.add(q);
    const best = (await search(query))
      .filter((m) => field(m, 'strMeal') && fits(m, diets, avoid))
      .map((m) => ({ m, score: field(m, 'strMeal').toLowerCase() === wanted.toLowerCase() ? Number.POSITIVE_INFINITY : nameMatchScore(wanted, field(m, 'strMeal')) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)[0];
    if (!best) continue;

    const m = best.m;
    const steps = splitInstructions(field(m, 'strInstructions'));
    const ingredients = withHave(
      ingredientsOf(m).map((i) => ({ ...parseMeasure(i.measure), name: i.item.toLowerCase().slice(0, 60) })),
      fridge,
    );
    if (steps.length < 2 || !ingredients.length) continue;
    const area = field(m, 'strArea');
    const category = field(m, 'strCategory');
    const id = field(m, 'idMeal');
    return {
      title: field(m, 'strMeal').slice(0, 60),
      kind: 'find',
      servings: MEALDB_SERVINGS,
      minutes: clamp(steps.length * 5, 15, 90),
      ingredients,
      steps,
      note: shoppingNote(ingredients),
      tip: area && category && area !== 'Unknown' ? `This one is a ${area} ${category.toLowerCase()} classic, written up by someone else. I'd make it as it stands the first time.` : '',
      source: { name: 'TheMealDB', url: safeUrl(field(m, 'strSource')) ?? safeUrl(field(m, 'strYoutube')) ?? (/^\d+$/.test(id) ? `https://www.themealdb.com/meal/${id}` : null) },
    };
  }
  return null;
}
