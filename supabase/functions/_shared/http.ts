/** Request and response plumbing shared by every edge function. */

/** Same codes as ApiErrorCode in src/data/api.ts. */
export type ErrorCode = 'cap_reached' | 'not_found' | 'slot_taken' | 'bad_request' | 'network' | 'unknown';

/** Thrown anywhere in a handler; `message` is shown to the user as is, so it is in mom's voice. */
export class HttpError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  /**
   * Whether a paid call was made before this failure:
   *   'no'    nothing was spent (the default): counters may be handed back;
   *   'yes'   the provider answered and billed, the answer was just unusable: nothing is handed back;
   *   'maybe' a timeout or dropped connection: the provider may have billed, so the money
   *           reserved for the call stays reserved.
   */
  billed: 'no' | 'yes' | 'maybe' = 'no';
  constructor(status: number, code: ErrorCode, message: string) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
  }
}

/** Mark a failure as having cost money (see HttpError.billed). */
export function billed(error: HttpError, how: 'yes' | 'maybe' = 'yes'): HttpError {
  error.billed = how;
  return error;
}

export const bad = (message: string): HttpError => new HttpError(400, 'bad_request', message);

export const BROKEN = 'Something went wrong on my end. Give it another try in a moment.';
export const BUSY = "I've got too much on the stove right now. Give me a minute and ask again.";

export type Json = Record<string, unknown>;

export const isRecord = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Read a required secret. Missing configuration is a server fault, never shown in detail. */
export function env(name: string): string {
  const value = Deno.env.get(name)?.trim();
  if (!value) {
    console.error(`Missing environment variable ${name}`);
    throw new HttpError(500, 'unknown', BROKEN);
  }
  return value;
}

export const envOr = (name: string, fallback: string): string => Deno.env.get(name)?.trim() || fallback;

export function envNumber(name: string, fallback: number): number {
  const n = Number(Deno.env.get(name));
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

/**
 * CORS. Tokens travel in the Authorization header (no cookies), so any origin may call; set
 * ALLOWED_ORIGINS (comma separated) to pin the web app's origin once it has a home.
 */
function corsHeaders(req: Request): Record<string, string> {
  const allowed = envOr('ALLOWED_ORIGINS', '').split(',').map((o) => o.trim()).filter(Boolean);
  const origin = req.headers.get('origin') ?? '';
  const allowOrigin = allowed.length === 0 ? '*' : allowed.includes(origin) ? origin : allowed[0];
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-device-id, x-local-day',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function respond(req: Request, status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

const MAX_BODY_BYTES = 16_000;

const TOO_BIG = "That's more than I can read at once. Trim it down a little.";

/**
 * The body as text, counted in bytes as it arrives. A request with no Content-Length (chunked)
 * is cut off at the limit instead of being read into memory first: this runs before any
 * sign-in check, so it must not trust the caller about its size.
 */
async function readText(req: Request): Promise<string> {
  const declared = Number(req.headers.get('content-length') ?? '0');
  if (declared > MAX_BODY_BYTES) throw bad(TOO_BIG);
  if (!req.body) return '';
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BODY_BYTES) {
      await reader.cancel().catch(() => undefined);
      throw bad(TOO_BIG);
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let at = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, at);
    at += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

async function readBody(req: Request): Promise<Json> {
  const text = await readText(req);
  if (!text.trim()) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw bad("I couldn't read that request.");
  }
  if (!isRecord(parsed)) throw bad("I couldn't read that request.");
  return parsed;
}

/**
 * Wrap a handler: CORS preflight, POST only, a size-limited JSON body in, JSON out, and every
 * failure as { "error": { "code", "message" } } with a matching status.
 */
export function handle(fn: (req: Request, body: Json) => Promise<unknown>): (req: Request) => Promise<Response> {
  return async (req) => {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(req) });
    try {
      if (req.method !== 'POST') throw new HttpError(405, 'bad_request', "I couldn't read that request.");
      const body = await readBody(req);
      return respond(req, 200, await fn(req, body));
    } catch (e) {
      if (e instanceof HttpError) return respond(req, e.status, { error: { code: e.code, message: e.message } });
      console.error('Unhandled error', e);
      return respond(req, 500, { error: { code: 'unknown', message: BROKEN } });
    }
  };
}
