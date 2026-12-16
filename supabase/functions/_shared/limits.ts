/**
 * Cost controls, all enforced in the database so they hold across function instances:
 *   - the response cache (ask once, answer many times);
 *   - the global daily spend ceiling (DAILY_SPEND_CEILING_USD);
 *   - fixed-window rate limits;
 *   - per-user daily counters (picks, other AI calls, restaurant lookups).
 * Every check fails closed: if the database cannot confirm a budget, no paid call is made.
 */
// @ts-ignore: Deno needs the .ts extension; the app's tsc (which also checks this folder) flags it.
import { db, ipKey, sha256Hex, utcDay } from './auth.ts';
// @ts-ignore: see above.
import { BROKEN, BUSY, envNumber, HttpError } from './http.ts';
// @ts-ignore: see above.
import { FREE_DAILY_PICKS, type Plan, type Usage } from './types.ts';

function failClosed(what: string, error: { message: string }): never {
  console.error(`${what} failed: ${error.message}`);
  throw new HttpError(500, 'unknown', BROKEN);
}

// ---------------------------------------------------------------- cache

/** Stable JSON: object keys sorted, so the same request always hashes the same. */
function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  if (typeof value === 'object' && value !== null) {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stable(v)}`).join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}

export const cacheKey = (kind: string, request: unknown): Promise<string> => sha256Hex(`${kind}|${stable(request)}`);

export async function cacheGet<T>(key: string): Promise<T | null> {
  const { data, error } = await db()
    .from('response_cache')
    .select('body')
    .eq('key', key)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();
  if (error) {
    // A cache miss is always safe: the budgets below still apply.
    console.error(`cache read failed: ${error.message}`);
    return null;
  }
  return data ? (data.body as T) : null;
}

export async function cachePut(key: string, kind: string, body: unknown, ttlSeconds: number): Promise<void> {
  const { error } = await db()
    .from('response_cache')
    .upsert({ key, kind, body, created_at: new Date().toISOString(), expires_at: new Date(Date.now() + ttlSeconds * 1000).toISOString() });
  if (error) console.error(`cache write failed: ${error.message}`);
}

/** How long one caller may hold the right to produce an answer before others stop waiting for it. */
const PENDING_SECONDS = 30;
const WAIT_STEP_MS = 400;
const WAIT_STEPS = 20;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Return the cached answer for this request, or run `produce`, store its answer and return it.
 *
 * Single flight: when several identical requests miss the cache together, one of them marks the
 * key as pending and makes the paid call; the others wait briefly and read its answer from the
 * cache. If the marker cannot be read, or the answer does not arrive in time, the caller goes
 * ahead on its own (its budgets still apply), so a stuck marker can never block a request.
 */
export async function cached<T>(kind: string, request: unknown, ttlSeconds: number, produce: () => Promise<T>): Promise<T> {
  const key = await cacheKey(kind, request);
  const hit = await cacheGet<T>(key);
  if (hit != null) return hit;

  const { data: mine, error } = await db().rpc('cache_claim', { p_key: key, p_seconds: PENDING_SECONDS });
  if (error) console.error(`cache_claim failed: ${error.message}`);
  if (!error && mine !== true) {
    for (let i = 0; i < WAIT_STEPS; i += 1) {
      await sleep(WAIT_STEP_MS);
      const theirs = await cacheGet<T>(key);
      if (theirs != null) return theirs;
    }
  }

  try {
    const fresh = await produce();
    await cachePut(key, kind, fresh, ttlSeconds);
    return fresh;
  } finally {
    const { error: releaseError } = await db().from('cache_pending').delete().eq('key', key);
    if (releaseError) console.error(`cache release failed: ${releaseError.message}`);
  }
}

// ---------------------------------------------------------------- global spend ceiling

const CLOSED = "I've cooked for a lot of people today and the kitchen is closed until tomorrow. Come back then and I'll have fresh ideas.";

/** Today's ceiling in millionths of a dollar. Default $2 a day; 0 switches every paid call off. */
const ceilingMicro = (): number => Math.round(envNumber('DAILY_SPEND_CEILING_USD', 2) * 1_000_000);

/** Who a paid call is for. Free-plan and guest calls stop short of the ceiling; supporters get all of it. */
export type SpendTier = 'free' | 'supporter';

/**
 * The share of the ceiling kept back for supporters (default 0.3), so a flood of free-plan or
 * scripted calls cannot shut the kitchen for the people who pay for it.
 */
const tierCeilingMicro = (tier: SpendTier): number => {
  const share = Math.min(0.9, envNumber('SUPPORTER_RESERVE_SHARE', 0.3));
  return tier === 'supporter' ? ceilingMicro() : Math.floor(ceilingMicro() * (1 - share));
};

/**
 * Run a paid call under the global ceiling. `estimateMicro` (a worst case) is reserved
 * atomically first; if that would cross today's ceiling the call is refused politely and
 * nothing is spent. Afterwards the reservation is corrected to what `run` says it really cost.
 * When `run` throws, the reservation is handed back only if the failure proves nothing was
 * billed; after a timeout or a dropped connection (HttpError.billed 'maybe') it is kept.
 */
export async function withSpend<T>(
  kind: 'ai' | 'places',
  estimateMicro: number,
  run: () => Promise<{ value: T; actualMicro: number }>,
  tier: SpendTier = 'free',
): Promise<T> {
  const day = utcDay();
  const estimate = Math.max(1, Math.ceil(estimateMicro));
  const { data, error } = await db().rpc('spend_reserve', { p_day: day, p_micro: estimate, p_ceiling: tierCeilingMicro(tier), p_kind: kind });
  if (error) failClosed('spend_reserve', error);
  if (data !== true) throw new HttpError(503, 'unknown', CLOSED);

  const settle = async (actual: number) => {
    const delta = Math.ceil(actual) - estimate;
    if (delta === 0) return;
    const { error: adjustError } = await db().rpc('spend_adjust', { p_day: day, p_delta: delta });
    if (adjustError) console.error(`spend_adjust failed: ${adjustError.message}`);
  };

  try {
    const { value, actualMicro } = await run();
    await settle(actualMicro);
    return value;
  } catch (e) {
    if (!(e instanceof HttpError && e.billed === 'maybe')) await settle(0);
    throw e;
  }
}

// ---------------------------------------------------------------- rate limits

/** Count a hit against `bucket`; refuse with 429 once it passes `max` in the window. */
export async function rateLimit(bucket: string, windowSeconds: number, max: number, message: string = BUSY): Promise<void> {
  const { data, error } = await db().rpc('rate_limit_hit', { p_bucket: bucket.slice(0, 200), p_window_seconds: windowSeconds, p_max: max });
  if (error) failClosed('rate_limit_hit', error);
  if (data !== true) throw new HttpError(429, 'unknown', message);
}

/**
 * Second layer under the per-user counters: uncached model calls per address per UTC day, across
 * every account behind it. New anonymous users are free to mint, so the per-user caps alone do
 * not bound what one machine can spend. Call it right before a paid model call.
 */
export async function takeIpAiCall(req: Request): Promise<void> {
  await rateLimit(`ai:ipday:${await ipKey(req)}`, 86_400, envNumber('DAILY_AI_CALLS_PER_IP', 60), "That's a lot of cooking from one kitchen today. Let's pick this up again tomorrow.");
}

// ---------------------------------------------------------------- per-user counters

export async function planOf(user: string): Promise<Plan> {
  const { data, error } = await db().from('profiles').select('plan').eq('id', user).maybeSingle();
  if (error) failClosed('profile read', error);
  return data?.plan === 'supporter' ? 'supporter' : 'free';
}

const usageOf = (plan: Plan, day: string, picks: number): Usage => ({ plan, day, picksToday: picks, cap: plan === 'free' ? FREE_DAILY_PICKS : null });

export async function readUsage(user: string, day: string): Promise<Usage> {
  const plan = await planOf(user);
  const { data, error } = await db().from('usage_daily').select('picks').eq('user_id', user).eq('day', day).maybeSingle();
  if (error) failClosed('usage read', error);
  return usageOf(plan, day, typeof data?.picks === 'number' ? data.picks : 0);
}

/**
 * Count one pick, atomically, BEFORE any money is spent. Free plan: five per local day; the
 * sixth is refused with 'cap_reached'. Supporters see no limit in the app, but one account (or
 * one leaked token) still cannot drain the shared ceiling: SUPPORTER_DAILY_PICKS, default 50.
 * Returns the usage after this pick.
 */
export async function takePick(user: string, day: string): Promise<Usage> {
  const { data, error } = await db().rpc('take_pick', {
    p_user: user,
    p_day: day,
    p_cap: FREE_DAILY_PICKS,
    p_supporter_cap: Math.max(FREE_DAILY_PICKS, Math.floor(envNumber('SUPPORTER_DAILY_PICKS', 50))),
  });
  if (error) failClosed('take_pick', error);
  const row = (data ?? {}) as { allowed?: unknown; picks?: unknown; plan?: unknown };
  if (row.allowed !== true) {
    if (row.plan === 'supporter') throw new HttpError(429, 'unknown', "That's a great many picks for one day, even for you. I'll have fresh ideas tomorrow.");
    throw new HttpError(429, 'cap_reached', "That's five picks today, and that's my limit on the free plan. I'll have fresh ideas tomorrow.");
  }
  return usageOf(row.plan === 'supporter' ? 'supporter' : 'free', day, typeof row.picks === 'number' ? row.picks : 0);
}

/** Hand a pick back when no dish could be produced for it. */
export async function refundPick(user: string, day: string): Promise<void> {
  const { error } = await db().rpc('refund_pick', { p_user: user, p_day: day });
  if (error) console.error(`refund_pick failed: ${error.message}`);
}

/** Recipes and fridge ideas are free of picks, but each uncached one costs a little: cap them per day. */
export async function takeAiCall(user: string, day: string): Promise<void> {
  const { data, error } = await db().rpc('take_ai_call', { p_user: user, p_day: day, p_max: envNumber('DAILY_AI_CALLS_PER_USER', 40) });
  if (error) failClosed('take_ai_call', error);
  if (data !== true) throw new HttpError(429, 'unknown', "That's a lot of cooking for one day. Let's pick this up again tomorrow.");
}

/** Supporters only: cap paid restaurant lookups per day. */
export async function takeRestaurantLookup(user: string, day: string): Promise<void> {
  const { data, error } = await db().rpc('take_restaurant_lookup', { p_user: user, p_day: day, p_max: envNumber('DAILY_RESTAURANT_LOOKUPS_PER_USER', 30) });
  if (error) failClosed('take_restaurant_lookup', error);
  if (data !== true) throw new HttpError(429, 'unknown', "I've looked up a lot of places for you today. The maps link still works, and I'll look again tomorrow.");
}
