/** The recipe shape Claude fills in, and turning its answer into the app's Recipe. */
// @ts-ignore: Deno needs the .ts extension; the app's tsc (which also checks this folder) flags it.
import { asArray, asNumber, asString, asStrings, obj, S } from './ai.ts';
// @ts-ignore: see above.
import { inFridge, isStaple, numberWord, round2 } from './text.ts';
// @ts-ignore: see above.
import type { Ingredient, Recipe } from './types.ts';

export const RECIPE_SCHEMA = obj({
  title: S.string,
  minutes: S.integer,
  ingredients: S.arrayOf(obj({ qty: S.nullableNumber, unit: S.string, name: S.string })),
  steps: S.strings,
  tip: S.string,
});

export const RECIPE_FIELD_RULES =
  'Recipe fields: title = the dish name. minutes = honest total time. ' +
  'ingredients = at most 14, each with qty (a number for the requested servings, or null when there is no number, as in "to taste"), ' +
  'unit ("cup", "tbsp", "oz", "cloves", "" for a plain count, or the whole phrase such as "to taste" when qty is null) and name (lower case, no amount in it). ' +
  'steps = five to eight short imperative sentences, no numbering. ' +
  'tip = one sentence in your voice: a substitution, a timing trick or what to watch for.';

/** The cook's note under the ingredient list: how much of this is already in the house. */
export function shoppingNote(ingredients: readonly Ingredient[]): string {
  const have = ingredients.filter((i) => i.have).length;
  const buy = ingredients.length - have;
  if (!buy) return "You've got everything already. No shopping tonight.";
  if (!have) return "You'll need to shop for all of it this time. It's worth the trip.";
  return `You've already got ${numberWord(have)} of these. The other ${numberWord(buy)} you'll need to pick up.`;
}

/** Mark what the fridge covers. Oil, salt, pepper and water always count as in the house. */
export const withHave = (items: readonly Omit<Ingredient, 'have'>[], fridge: readonly string[]): Ingredient[] =>
  items.map((i) => ({ ...i, have: isStaple(i.name) || inFridge(i.name, fridge) }));

/** Null when the answer is not a usable recipe. `note` and `kind` are set by the caller. */
export function toRecipe(raw: Record<string, unknown>, fallbackTitle: string, servings: number, fridge: readonly string[]): Recipe | null {
  const ingredients = asArray(raw.ingredients)
    .slice(0, 16)
    .map((value) => {
      const i = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
      const qty = typeof i.qty === 'number' && Number.isFinite(i.qty) && i.qty > 0 ? round2(Math.min(i.qty, 5000)) : null;
      return { qty, unit: asString(i.unit, 24), name: asString(i.name, 60) };
    })
    .filter((i) => i.name);
  const steps = asStrings(raw.steps, 10, 400);
  if (ingredients.length < 1 || steps.length < 2) return null;
  const marked = withHave(ingredients, fridge);
  return {
    title: asString(raw.title, 60) || fallbackTitle,
    kind: 'write',
    servings,
    minutes: Math.round(asNumber(raw.minutes, 5, 240, 30)),
    ingredients: marked,
    steps,
    note: shoppingNote(marked),
    tip: asString(raw.tip, 240),
    source: null,
  };
}
