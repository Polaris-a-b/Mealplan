/** Small pure helpers for wording and numbers. Shared by screens, the mock and the store. */
import type { DayKey, Ingredient, Restaurant } from './types';

/** Local calendar day as 'YYYY-MM-DD'. */
export function dayKey(date: Date = new Date()): DayKey {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}

/** Parse a DayKey as a local date (noon, to stay clear of DST edges). */
export function dayDate(day: DayKey): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12);
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

/** 'Wednesday' */
export const weekdayLong = (day: DayKey): string => WEEKDAYS[dayDate(day).getDay()];
/** 'Wed' */
export const weekdayShort = (day: DayKey): string => weekdayLong(day).slice(0, 3);

/** The DayKey `n` days before `from`. */
export function daysAgo(n: number, from: Date = new Date()): DayKey {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() - n, 12);
  return dayKey(d);
}

/** '$5.50' (grocery costs always show cents). */
export const dollars = (n: number): string => `$${n.toFixed(2)}`;
/** '$22' (restaurant prices and totals, rounded). */
export const wholeDollars = (n: number): string => `$${Math.round(n)}`;
/** '$$' for a price level. */
export const priceMarks = (level: number): string => '$'.repeat(Math.max(1, Math.min(4, Math.round(level))));

/** '650 m' or '1.4 km'. */
export const distanceLabel = (metres: number): string =>
  metres < 1000 ? `${Math.round(metres / 10) * 10} m` : `${(metres / 1000).toFixed(1)} km`;

/** '4.7 stars · 1,240 reviews · $$ · 650 m' (+ ' · closed now'). Skips what is unknown. */
export function restaurantLine(r: Restaurant): string {
  const bits: string[] = [];
  if (r.rating != null) bits.push(`${r.rating.toFixed(1)} stars`);
  if (r.reviews != null) bits.push(`${r.reviews.toLocaleString('en-US')} ${r.reviews === 1 ? 'review' : 'reviews'}`);
  if (r.price != null) bits.push(priceMarks(r.price));
  if (r.distance != null) bits.push(distanceLabel(r.distance));
  if (r.open === false) bits.push('closed now');
  return bits.join(' · ');
}

const FRACTIONS: Record<string, string> = { '0.25': '1/4', '0.5': '1/2', '0.75': '3/4' };

/**
 * Amount text for an ingredient at `factor` times the recipe's servings, rounded to quarters:
 * scaleQty({ qty: 0.25, unit: 'cup' }, 2) -> '1/2 cup'. With no number it returns the unit phrase.
 */
export function scaleQty(ing: Pick<Ingredient, 'qty' | 'unit'>, factor = 1): string {
  if (ing.qty == null) return ing.unit;
  const v = Math.max(0.25, Math.round(ing.qty * factor * 4) / 4);
  const whole = Math.floor(v);
  const frac = FRACTIONS[String(v - whole)];
  const num = whole && frac ? `${whole} ${frac}` : (frac ?? String(whole));
  return ing.unit ? `${num} ${ing.unit}` : num;
}

/** 'mushrooms, cilantro' -> ['mushrooms', 'cilantro'] (lower case, trimmed, no blanks). */
export const splitList = (text: string): string[] =>
  text
    .split(/[,;\n]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

/** ['eggs', 'rice', 'spinach'] -> 'eggs, rice and spinach' */
export function joinNice(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];

/** 3 -> 'three' (0 to 20; larger numbers come back as digits). */
export const numberWord = (n: number): string => NUMBER_WORDS[n] ?? String(n);

/** 'pad thai' -> 'Pad thai' */
export const capitalize = (s: string): string => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** "Sunday potluck at Maya's" -> 'sunday-potluck-at-mayas' */
export function slugify(s: string): string {
  const words = s
    .toLowerCase()
    .replace(/['’]/g, '')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  return words.join('-').slice(0, 48);
}

/** '17:30' -> '5:30 pm' */
export function clockLabel(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hhmm;
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

/** Short unique id for local records. */
export const newId = (): string => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

/**
 * A random token (26 letters and digits) for things only this device should be able to undo,
 * such as a potluck claim. Uses the system's secure random source where there is one.
 */
export function newToken(): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz234567';
  const bytes = new Uint8Array(26);
  const source = (globalThis as { crypto?: { getRandomValues?: (array: Uint8Array) => Uint8Array } }).crypto;
  if (source?.getRandomValues) source.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  return Array.from(bytes, (b) => alphabet[b % 32]).join('');
}
