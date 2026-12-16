/**
 * potluck: a host sets up a table; guests join by link with no account.
 *   POST { op: 'create',  ...PotluckCreateRequest }  -> Potluck            (signed-in host)
 *   POST { op: 'get',     id }                       -> Potluck            (anyone with the link)
 *   POST { op: 'claim',   ...PotluckClaimRequest }   -> Potluck            (anyone with the link)
 *   POST { op: 'suggest', ...PotluckSuggestRequest } -> PotluckSuggestion  (anyone with the link)
 *   POST { op: 'release', potluckId, slotId, token } -> Potluck            (the guest who claimed it)
 *   POST { op: 'remove',  potluckId, slotId }        -> Potluck            (signed-in host)
 *   POST { op: 'delete',  id }                       -> { deleted: true }  (signed-in host)
 *
 * The potluck tables have no row level security policy for guests. This function is the only
 * door, the unguessable id is the key, and every guest call is rate limited per potluck and IP,
 * with a whole-project counter behind that. A potluck expires 30 days after it is set up.
 *
 * Suggestions are the one paid thing a guest can trigger, so each uncached one is charged to the
 * HOST's daily AI allowance, counted against the potluck's lifetime allowance, and capped per
 * potluck per day and across all potlucks per day.
 */
// @ts-ignore: Deno needs the .ts extension; the app's tsc (which also checks this folder) flags it.
import { askJson, asArray, asString, obj, S, VOICE } from '../_shared/ai.ts';
// @ts-ignore: see above.
import { db, ipKey, optionalUser, requireUser, sha256Hex, utcDay } from '../_shared/auth.ts';
// @ts-ignore: see above.
import { billed, BROKEN, envNumber, handle, HttpError, type Json } from '../_shared/http.ts';
// @ts-ignore: see above.
import { cached, rateLimit, takeAiCall } from '../_shared/limits.ts';
// @ts-ignore: see above.
import { claimWarning, emptySlots, POTLUCK_MAX_PEOPLE, POTLUCK_MIN_PEOPLE, SLOT_LABEL, tableNote } from '../_shared/potluck.ts';
// @ts-ignore: see above.
import { slugify } from '../_shared/text.ts';
// @ts-ignore: see above.
import { POTLUCK_DIETS, SLOT_KINDS, type Potluck, type PotluckSuggestion, type Slot } from '../_shared/types.ts';
// @ts-ignore: see above.
import { int, oneOf, requiredText, subset, text } from '../_shared/validate.ts';

const NOT_FOUND = "I can't find that potluck. Check the link with whoever sent it.";
const NO_SLOT = "That spot isn't on the table plan.";
const SLOW = "That's a lot of knocking on one door. Give it a few minutes and try again.";

const NOT_YOURS = "Only the person who set this potluck up can do that.";

/** Every guest call, whatever the address says: the layer that holds if addresses are forged. */
const guestGate = async (): Promise<void> => rateLimit('potluck:guest:all', 3600, envNumber('HOURLY_GUEST_CALLS', 6000), SLOW);

/** The token a guest's device keeps for its own claim: 16 to 64 url-safe characters, or nothing. */
const claimToken = (value: unknown): string | null => (typeof value === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(value) ? value : null);

const notFound = (message: string = NOT_FOUND): HttpError => new HttpError(404, 'not_found', message);

function fail(what: string, error: { message: string }): never {
  console.error(`${what} failed: ${error.message}`);
  throw new HttpError(500, 'unknown', BROKEN);
}

/** A potluck id as this function mints them. Anything else is not looked up at all. */
const potluckId = (value: unknown): string => {
  if (typeof value !== 'string' || !/^[a-z0-9-]{17,64}$/.test(value)) throw notFound();
  return value;
};

const slotId = (value: unknown): string => {
  if (typeof value !== 'string' || !/^(main|side|dessert|drinks)-[0-9]{1,2}$/.test(value)) throw notFound(NO_SLOT);
  return value;
};

/** 16 characters from a 32-letter alphabet: 80 bits from the system's secure random source. */
function randomSuffix(): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz234567';
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => alphabet[b % 32]).join('');
}

async function load(id: string): Promise<Potluck> {
  const [potluck, slots, claims] = await Promise.all([
    db().from('potlucks').select('id, occasion, when_text, people, diets, host_name, created_at').eq('id', id).gt('expires_at', new Date().toISOString()).maybeSingle(),
    db().from('potluck_slots').select('slot_id, kind, position').eq('potluck_id', id).order('position'),
    db().from('potluck_claims').select('slot_id, name, dish, warning, created_at').eq('potluck_id', id),
  ]);
  if (potluck.error) fail('potluck read', potluck.error);
  if (slots.error) fail('slot read', slots.error);
  if (claims.error) fail('claim read', claims.error);
  const row = potluck.data;
  if (!row) throw notFound();

  const bySlot = new Map<string, { name: string; dish: string; warning: string | null; created_at: string }>();
  for (const c of claims.data ?? []) bySlot.set(String(c.slot_id), { name: String(c.name), dish: String(c.dish), warning: typeof c.warning === 'string' ? c.warning : null, created_at: String(c.created_at) });

  const table: Slot[] = (slots.data ?? []).map((s) => {
    const claim = bySlot.get(String(s.slot_id));
    return {
      id: String(s.slot_id),
      kind: oneOf(s.kind, SLOT_KINDS, 'the table plan'),
      claim: claim ? { name: claim.name, dish: claim.dish, warning: claim.warning, at: new Date(claim.created_at).toISOString() } : null,
    };
  });
  const out: Potluck = {
    id: String(row.id),
    occasion: String(row.occasion),
    when: String(row.when_text ?? ''),
    people: Number(row.people),
    diets: subset(row.diets, POTLUCK_DIETS, 'the diets'),
    hostName: String(row.host_name ?? ''),
    slots: table,
    note: '',
    createdAt: new Date(String(row.created_at)).toISOString(),
  };
  out.note = tableNote(out);
  return out;
}

// ---------------------------------------------------------------- create

async function create(req: Request, body: Json): Promise<Potluck> {
  const host = await requireUser(req);
  const occasion = requiredText(body.occasion, 80, 'a name for the occasion');
  const when = text(body.when, 60, 'when it is');
  const people = int(body.people, POTLUCK_MIN_PEOPLE, POTLUCK_MAX_PEOPLE, null, 'how many people are coming');
  const diets = subset(body.diets, POTLUCK_DIETS, 'the diets');
  const hostName = text(body.hostName, 40, 'your name');

  await rateLimit(`potluck:create:${host}`, 86_400, 10, "That's plenty of potlucks for one day. Set up the next one tomorrow.");

  const id = `${slugify(occasion).slice(0, 24).replace(/-+$/, '') || 'potluck'}-${randomSuffix()}`;
  const { error } = await db().rpc('create_potluck', {
    p_id: id,
    p_host: host,
    p_occasion: occasion,
    p_when: when,
    p_people: people,
    p_diets: diets,
    p_host_name: hostName,
    p_slots: emptySlots(people).map((s) => ({ id: s.id, kind: s.kind })),
  });
  if (error) fail('create_potluck', error);
  return await load(id);
}

// ---------------------------------------------------------------- get

async function get(req: Request, body: Json): Promise<Potluck> {
  await guestGate();
  const ip = await ipKey(req);
  // Guessing ids is hopeless at 80 bits, and this keeps it from even being tried at volume.
  await rateLimit(`potluck:ip:${ip}`, 3600, 600, SLOW);
  const id = potluckId(body.id);
  await rateLimit(`potluck:get:${id}:${ip}`, 300, 120, SLOW);
  return await load(id);
}

// ---------------------------------------------------------------- claim

async function claim(req: Request, body: Json): Promise<Potluck> {
  await guestGate();
  const ip = await ipKey(req);
  await rateLimit(`potluck:ip:${ip}`, 3600, 600, SLOW);
  const id = potluckId(body.potluckId);
  const slot = slotId(body.slotId);
  const dish = requiredText(body.dish, 80, 'to know what you are bringing');
  const name = requiredText(body.name, 40, 'your name');
  const token = claimToken(body.token);
  // A table has at most about twenty spots, and nobody brings more than a few things.
  await rateLimit(`potluck:claim:${id}:${ip}`, 3600, 6, SLOW);

  const before = await load(id);
  const user = await optionalUser(req);
  const { data, error } = await db().rpc('claim_potluck_slot', {
    p_potluck: id,
    p_slot: slot,
    p_name: name,
    p_dish: dish,
    p_warning: claimWarning(dish, before.diets),
    p_user: user,
    p_token_hash: token ? await sha256Hex(`claim|${id}|${token}`) : null,
  });
  if (error) fail('claim_potluck_slot', error);
  if (data === 'not_found') throw notFound(NO_SLOT);
  const after = await load(id);
  if (data === 'slot_taken') {
    const holder = after.slots.find((s) => s.id === slot)?.claim?.name ?? 'Someone';
    throw new HttpError(409, 'slot_taken', `${holder} got to that spot first. Pick another one.`);
  }
  return after;
}

// ---------------------------------------------------------------- undoing things

/** The guest who made a claim takes it back, by presenting the token their device kept. */
async function release(req: Request, body: Json): Promise<Potluck> {
  await guestGate();
  const ip = await ipKey(req);
  await rateLimit(`potluck:ip:${ip}`, 3600, 600, SLOW);
  const id = potluckId(body.potluckId);
  const slot = slotId(body.slotId);
  const token = claimToken(body.token);
  await rateLimit(`potluck:release:${id}:${ip}`, 3600, 12, SLOW);
  await load(id);
  if (!token) throw new HttpError(403, 'bad_request', "I can't tell that this one is yours. Ask the host to take it off the list.");

  const { data, error } = await db()
    .from('potluck_claims')
    .delete()
    .eq('potluck_id', id)
    .eq('slot_id', slot)
    .eq('token_hash', await sha256Hex(`claim|${id}|${token}`))
    .select('slot_id');
  if (error) fail('claim release', error);
  if (!data?.length) throw new HttpError(403, 'bad_request', "I can't tell that this one is yours. Ask the host to take it off the list.");
  return await load(id);
}

/** True when this signed-in user set the potluck up. A potluck that is not theirs reads as not found. */
async function requireHost(req: Request, id: string): Promise<string> {
  const user = await requireUser(req);
  await rateLimit(`potluck:host:${user}`, 3600, 120, SLOW);
  const { data, error } = await db().from('potlucks').select('host_id').eq('id', id).gt('expires_at', new Date().toISOString()).maybeSingle();
  if (error) fail('potluck read', error);
  if (!data) throw notFound();
  if (data.host_id !== user) throw new HttpError(403, 'bad_request', NOT_YOURS);
  return user;
}

/** The host clears a spot (a joke entry, a guest who dropped out). */
async function remove(req: Request, body: Json): Promise<Potluck> {
  const id = potluckId(body.potluckId);
  const slot = slotId(body.slotId);
  await requireHost(req, id);
  const { error } = await db().from('potluck_claims').delete().eq('potluck_id', id).eq('slot_id', slot);
  if (error) fail('claim remove', error);
  return await load(id);
}

/** The host deletes the potluck: the link stops working and the guests' names are gone. */
async function destroy(req: Request, body: Json): Promise<{ deleted: true }> {
  const id = potluckId(body.id);
  const host = await requireHost(req, id);
  // Slots and claims go with it (on delete cascade).
  const { error } = await db().from('potlucks').delete().eq('id', id).eq('host_id', host);
  if (error) fail('potluck delete', error);
  return { deleted: true };
}

// ---------------------------------------------------------------- suggest

const SUGGEST_SYSTEM = `${VOICE}

Someone is bringing one thing to a potluck and has asked you to decide for them. Give six different ideas for the "kind" of dish they are bringing.
Hard rules: every idea must be safe for every diet and allergy in "diets" (for a nut allergy, no nuts of any kind; for halal, no pork and no alcohol); none may repeat or closely resemble anything in "already_coming"; each must travel well and feed a crowd.
If "needs" is not empty, the first three ideas must answer it.
Fields: dish = the dish as you would write it on the sign-up sheet, at most five words. why = one short sentence in your voice on why it fits this table.`;

const SUGGEST_SCHEMA = obj({ ideas: S.arrayOf(obj({ dish: S.string, why: S.string })) });

const WEEK = 7 * 24 * 60 * 60;
const TIRED = "I'm out of ideas for this table today. Write in something of your own and I'll check it against everyone's diets.";

async function suggest(req: Request, body: Json): Promise<PotluckSuggestion> {
  await guestGate();
  const ip = await ipKey(req);
  await rateLimit(`potluck:ip:${ip}`, 3600, 600, SLOW);
  const id = potluckId(body.potluckId);
  const wanted = slotId(body.slotId);
  const turn = int(body.turn, 0, 1000, 0, 'which idea you are on');
  await rateLimit(`potluck:suggest:${id}:${ip}`, 3600, 30, SLOW);

  const potluck = await load(id);
  const slot = potluck.slots.find((s) => s.id === wanted);
  if (!slot) throw notFound(NO_SLOT);

  const coming = potluck.slots.flatMap((s) => (s.claim ? [s.claim.dish] : []));
  const vegMainMissing =
    slot.kind === 'main' && (potluck.diets.includes('Vegetarian') || potluck.diets.includes('Vegan')) && /no vegetarian main yet/i.test(potluck.note);
  const input = {
    kind: SLOT_LABEL[slot.kind].toLowerCase(),
    diets: potluck.diets,
    already_coming: coming.map((d) => d.toLowerCase()).sort(),
    needs: vegMainMissing ? 'a main without meat' : '',
  };

  // One paid call per state of the table (it changes only when someone signs up), shared by every
  // guest and every press of "Decide for me". Four budgets bound what a link can cost, cheapest
  // check first: all potlucks today, this potluck today, this potluck ever, and the host's own
  // daily AI allowance (the host is the only account involved, so the host pays).
  const ideas = await cached<PotluckSuggestion[]>('potluck.suggest.v1', input, WEEK, async () => {
    await rateLimit('potluck:ai:all', 86_400, envNumber('DAILY_GUEST_AI_CALLS', 200), TIRED);
    await rateLimit(`potluck:ai:${id}`, 86_400, 10, TIRED);
    const { data: host, error } = await db().rpc('take_potluck_ai', { p_potluck: id, p_max: envNumber('POTLUCK_AI_CALLS', 40) });
    if (error) fail('take_potluck_ai', error);
    if (typeof host !== 'string' || !host) throw new HttpError(429, 'unknown', TIRED);
    try {
      await takeAiCall(host, utcDay());
    } catch {
      throw new HttpError(429, 'unknown', TIRED);
    }
    const answer = await askJson({ system: SUGGEST_SYSTEM, input, schema: SUGGEST_SCHEMA, maxTokens: 500 });
    const list = asArray(answer.ideas)
      .map((raw) => {
        const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
        return { dish: asString(r.dish, 60), why: asString(r.why, 200) };
      })
      .filter((i) => i.dish && i.why && claimWarning(i.dish, potluck.diets) == null)
      .slice(0, 6);
    if (!list.length) throw billed(new HttpError(502, 'unknown', "I couldn't think of anything just now. Ask me again."));
    return list;
  });

  const taken = new Set(coming.map((d) => d.toLowerCase()));
  const open = ideas.filter((i) => !taken.has(i.dish.toLowerCase()));
  const list = open.length ? open : ideas;
  return list[turn % list.length];
}

Deno.serve(
  handle(async (req, body): Promise<Potluck | PotluckSuggestion | { deleted: true }> => {
    const op = oneOf(body.op, ['create', 'get', 'claim', 'suggest', 'release', 'remove', 'delete'] as const, 'what to do with the potluck');
    if (op === 'create') return await create(req, body);
    if (op === 'get') return await get(req, body);
    if (op === 'claim') return await claim(req, body);
    if (op === 'release') return await release(req, body);
    if (op === 'remove') return await remove(req, body);
    if (op === 'delete') return await destroy(req, body);
    return await suggest(req, body);
  }),
);
