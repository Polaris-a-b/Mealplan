/**
 * Restaurant ranking: a copy of src/data/ranking.ts (the app's mock uses that one).
 *
 * Bayesian average: score = (rating * reviews + prior * M) / (reviews + M), with M = 50.
 * It pulls a rating backed by few reviews toward the prior, so 4.9 from 6 reviews does not
 * beat 4.6 from 2,000. The prior is the mean rating of the candidates (4.0 if none are rated).
 */
// @ts-ignore: Deno needs the .ts extension; the app's tsc (which also checks this folder) flags it.
import type { Budget, Restaurant } from './types.ts';

export const BAYES_M = 50;

export const bayesScore = (rating: number | null, reviews: number | null, prior: number): number =>
  rating == null ? prior - 0.5 : (rating * (reviews ?? 0) + prior * BAYES_M) / ((reviews ?? 0) + BAYES_M);

export interface RankOptions {
  /** Price ceiling; places with no known price pass. */
  budget: Budget;
  /** Search radius in metres; places with no known distance pass. */
  radiusMeters: number;
  /** Keep only places known to be open. */
  openNow: boolean;
  /** Default 5. */
  limit?: number;
}

/** Filter, score and sort (best first; ties go to the nearer place). Sets `score` on each. */
export function rankRestaurants<T extends Omit<Restaurant, 'score'>>(items: readonly T[], opts: RankOptions): (T & { score: number })[] {
  const rated = items.filter((r) => r.rating != null);
  const prior = rated.length ? rated.reduce((sum, r) => sum + (r.rating ?? 0), 0) / rated.length : 4.0;
  return items
    .filter((r) => r.price == null || r.price <= opts.budget)
    .filter((r) => r.distance == null || r.distance <= opts.radiusMeters)
    .filter((r) => !opts.openNow || r.open === true)
    .map((r) => ({ ...r, score: bayesScore(r.rating, r.reviews, prior) }))
    .sort((a, b) => b.score - a.score || (a.distance ?? 1e9) - (b.distance ?? 1e9))
    .slice(0, opts.limit ?? 5);
}

/** Great-circle distance in metres. */
export function haversine(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6_371_000;
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(a)));
}
