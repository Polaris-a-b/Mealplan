/**
 * Input validation. Wrong types are rejected; text is trimmed, stripped of control characters
 * and cut to a fixed length; lists are cut to a fixed size. Nothing unbounded reaches a prompt,
 * a cache key or the database.
 */
// @ts-ignore: Deno needs the .ts extension; the app's tsc (which also checks this folder) flags it.
import { bad, isRecord, type Json } from './http.ts';
// @ts-ignore: see above.
import { DIETS, type Budget, type TasteProfile } from './types.ts';

/** Collapse whitespace, drop control characters and anything that could break out of a prompt line. */
export function clean(value: string, max: number): string {
  return value
    // deno-lint-ignore no-control-regex
    .replace(/[\u0000-\u001f\u007f<>{}`]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
    .trim();
}

/** Optional text: missing becomes ''. */
export function text(value: unknown, max: number, what: string): string {
  if (value == null) return '';
  if (typeof value !== 'string') throw bad(`I couldn't read ${what}.`);
  return clean(value, max);
}

/** Required text. `need` completes "I need ... first." */
export function requiredText(value: unknown, max: number, need: string): string {
  const v = text(value, max, need);
  if (!v) throw bad(`I need ${need} first.`);
  return v;
}

/** A list of short strings: non-strings and blanks dropped, case-insensitive duplicates removed. */
export function textList(value: unknown, maxItems: number, maxLength: number, what: string): string[] {
  if (value == null) return [];
  if (!Array.isArray(value)) throw bad(`I couldn't read ${what}.`);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const v = clean(item, maxLength);
    const key = v.toLowerCase();
    if (!v || seen.has(key)) continue;
    seen.add(key);
    out.push(v);
    if (out.length >= maxItems) break;
  }
  return out;
}

export function oneOf<T extends string>(value: unknown, allowed: readonly T[], what: string): T {
  const hit = allowed.find((a) => a === value);
  if (hit === undefined) throw bad(`I couldn't read ${what}.`);
  return hit;
}

/** Keep only known values, in the canonical order. */
export function subset<T extends string>(value: unknown, allowed: readonly T[], what: string): T[] {
  if (value == null) return [];
  if (!Array.isArray(value)) throw bad(`I couldn't read ${what}.`);
  return allowed.filter((a) => value.includes(a));
}

/** A whole number, clamped into [min, max]. */
export function int(value: unknown, min: number, max: number, fallback: number | null, what: string): number {
  if (value == null && fallback != null) return fallback;
  if (typeof value !== 'number' || !Number.isFinite(value)) throw bad(`I couldn't read ${what}.`);
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function bool(value: unknown): boolean {
  return value === true;
}

export function record(value: unknown, what: string): Json {
  if (!isRecord(value)) throw bad(`I couldn't read ${what}.`);
  return value;
}

export function budget(value: unknown): Budget {
  const n = int(value, 1, 4, 2, 'the budget');
  return n === 1 ? 1 : n === 3 ? 3 : n === 4 ? 4 : 2;
}

export function taste(value: unknown): TasteProfile {
  const t = isRecord(value) ? value : {};
  return {
    diets: subset(t.diets, DIETS, 'the diets'),
    avoid: textList(t.avoid, 20, 40, 'what to avoid'),
    budget: budget(t.budget),
    minutes: int(t.minutes, 15, 90, 30, 'the cooking time'),
  };
}

/** What is in the fridge: at most 40 items of 40 characters. */
export const fridge = (value: unknown): string[] => textList(value, 40, 40, 'the fridge list');

/** 'YYYY-MM-DD', shape only. */
export const isDay = (value: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
