/** Who is calling: the service-role database client, the signed-in user, the caller's IP and day. */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// @ts-ignore: Deno needs the .ts extension; the app's tsc (which also checks this folder) flags it.
import { env, envNumber, HttpError } from './http.ts';
// @ts-ignore: see above.
import { isDay } from './validate.ts';

let admin: SupabaseClient | null = null;

/**
 * Service-role client. It bypasses row level security, so it never leaves the edge functions
 * and every query made with it names the user or potluck it is for.
 */
export function db(): SupabaseClient {
  admin ??= createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return admin;
}

function bearer(req: Request): string | null {
  const header = req.headers.get('authorization') ?? '';
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  return match ? match[1] : null;
}

/**
 * The signed-in user's id, or null for a guest. The token is verified by Supabase Auth
 * (signature, expiry and that the user still exists). The project's anon / publishable key is
 * what a guest's request carries, and it is not a user.
 */
export async function optionalUser(req: Request): Promise<string | null> {
  const token = bearer(req);
  if (!token || token === Deno.env.get('SUPABASE_ANON_KEY') || token.startsWith('sb_publishable_')) return null;
  const { data, error } = await db().auth.getUser(token);
  if (error || !data.user) return null;
  return data.user.id;
}

/** The signed-in user's id. Anonymous sign-in counts; no token or a bad one does not. */
export async function requireUser(req: Request): Promise<string> {
  const user = await optionalUser(req);
  if (!user) throw new HttpError(401, 'unknown', "I've lost track of who you are. Close the app, open it again and try once more.");
  return user;
}

/**
 * The caller's address, for rate limits. Proxies APPEND to x-forwarded-for, so the entries at
 * the start are whatever the caller chose to send and only the end of the list is trustworthy.
 * This takes the last entry, or the one TRUSTED_PROXY_HOPS places before it when the platform
 * adds hops of its own after the caller's address (docs/BACKEND.md says how to check which).
 * Never the first entry, and never a header the caller can set freely (x-real-ip).
 * With no usable address every such caller shares the one 'unknown' bucket.
 */
export function clientIp(req: Request): string {
  const hops = (req.headers.get('x-forwarded-for') ?? '')
    .split(',')
    .map((hop) => hop.trim())
    .filter(Boolean);
  const skip = Math.min(8, Math.floor(envNumber('TRUSTED_PROXY_HOPS', 0)));
  const ip = hops[hops.length - 1 - skip];
  // An address is short and has no spaces; anything else is not one.
  return ip && /^[0-9a-fA-F:.]{3,45}$/.test(ip) ? ip.toLowerCase() : 'unknown';
}

export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * A short one-way id for an IP, so raw addresses are never stored in rate-limit rows. The salt
 * is RATE_LIMIT_SALT, or failing that the service-role key: always a secret, never a constant,
 * because IPv4 hashes with a known salt can be reversed by trying every address.
 */
export async function ipKey(req: Request): Promise<string> {
  const salt = Deno.env.get('RATE_LIMIT_SALT')?.trim() || env('SUPABASE_SERVICE_ROLE_KEY');
  return (await sha256Hex(`${salt}|${clientIp(req)}`)).slice(0, 24);
}

export const utcDay = (offsetDays = 0): string => new Date(Date.now() + offsetDays * 86_400_000).toISOString().slice(0, 10);

/**
 * The caller's local day from the x-local-day header, accepted only when it is yesterday, today
 * or tomorrow in UTC (every time zone on earth fits in that). Anything else falls back to the
 * UTC day, so a made-up date cannot open a fresh set of picks.
 */
export function localDay(req: Request): string {
  const claimed = req.headers.get('x-local-day')?.trim() ?? '';
  if (isDay(claimed) && [utcDay(-1), utcDay(0), utcDay(1)].includes(claimed)) return claimed;
  return utcDay(0);
}
