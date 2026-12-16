/** Small wording helpers, the same ones the app has in src/data/format.ts. */

export const capitalize = (s: string): string => (s ? s[0].toUpperCase() + s.slice(1) : s);

export const joinNice = (list: readonly string[]): string =>
  list.length <= 1 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`;

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];

export const numberWord = (n: number): string => WORDS[n] ?? String(n);

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/['’]/g, '')
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .join('-')
    .slice(0, 48);
}

/** Light singularizer so "eggs"/"egg" and "tomatoes"/"tomato" compare equal. */
const singular = (w: string): string =>
  w.length > 3 ? w.replace(/ies$/, 'y').replace(/(o|ss|sh|ch|x)es$/, '$1').replace(/([^s])s$/, '$1') : w;

export const tokens = (s: string): string[] => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean).map(singular);

/** True when every word of `needle` appears, in order and adjacent, in `hay` ("green onion" in "green onions, sliced"). */
export function hasPhrase(hay: string, needle: string): boolean {
  const h = tokens(hay);
  const n = tokens(needle);
  return n.length > 0 && h.some((_, i) => n.every((t, j) => h[i + j] === t));
}

/** Does the fridge cover this ingredient? Either wording may be the longer one ("rice" vs "jasmine rice"). */
export const inFridge = (ingredient: string, fridge: readonly string[]): boolean =>
  fridge.some((item) => hasPhrase(ingredient, item) || hasPhrase(item, ingredient));

const STAPLES = ['oil', 'olive oil', 'vegetable oil', 'salt', 'pepper', 'black pepper', 'salt and pepper', 'water'];

/** Things every kitchen has; never counted as shopping. */
export const isStaple = (ingredient: string): boolean => STAPLES.some((s) => tokens(ingredient).join(' ') === tokens(s).join(' '));

export const round2 = (n: number): number => Math.round(n * 100) / 100;

export const clamp = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, n));
