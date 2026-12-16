/** The dish shape Claude fills in, and turning its answer into the app's DishOption. */
// @ts-ignore: Deno needs the .ts extension; the app's tsc (which also checks this folder) flags it.
import { asNumber, asString, asStrings, obj, S } from './ai.ts';
// @ts-ignore: see above.
import { clamp, slugify } from './text.ts';
// @ts-ignore: see above.
import { DIETS, type DishOption } from './types.ts';

export const DISH_PROPERTIES = {
  name: S.string,
  cuisine: S.string,
  minutes: S.integer,
  diets: S.arrayOf(S.enumOf(DIETS)),
  reason: S.string,
  parts: S.strings,
  cook_cost: S.number,
  out_cost: S.number,
  search_term: S.string,
} as const;

export const DISH_SCHEMA = obj(DISH_PROPERTIES);

export const DISH_FIELD_RULES =
  'Dish fields: name = the dish as a menu would print it, at most five words. cuisine = one or two words. ' +
  'minutes = honest total time to cook it at home. diets = every one of the listed diets the dish satisfies as you would make it. ' +
  'reason = one or two sentences in your voice on why this dish for this person today; name the fridge items or moods it answers when it does. ' +
  'parts = exactly four short ingredient labels (one to three words each) for a labelled drawing of the dish, most recognisable first. ' +
  'cook_cost = realistic US dollars per serving to cook it at home at current grocery prices. ' +
  'out_cost = realistic US dollars per person at a typical sit-down or fast-casual place, with tax and tip. ' +
  'search_term = a short lower-case phrase to search restaurants with, such as "pad thai".';

/** Null when the answer has no usable name. */
export function toDishOption(raw: unknown): DishOption | null {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const name = asString(r.name, 60);
  const id = slugify(name);
  if (!name || !id) return null;
  const labels = asStrings(r.parts, 4, 24);
  while (labels.length < 4) labels.push('');
  const given = asStrings(r.diets, DIETS.length, 20);
  const minutes = Math.round(asNumber(r.minutes, 5, 240, 30));
  const cook = Math.round(asNumber(r.cook_cost, 0.5, 80, 5) * 20) / 20;
  const out = Math.round(clamp(asNumber(r.out_cost, 3, 300, 18), cook, 300));
  return {
    id,
    name,
    cuisine: asString(r.cuisine, 30),
    minutes,
    diets: DIETS.filter((d) => given.includes(d)),
    reason: asString(r.reason, 280),
    parts: [labels[0], labels[1], labels[2], labels[3]],
    costs: { cook, out },
    searchTerm: asString(r.search_term, 40).toLowerCase() || name.toLowerCase(),
  };
}

export const sameName = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();
