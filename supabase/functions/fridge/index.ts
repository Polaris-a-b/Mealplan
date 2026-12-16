/**
 * fridge: cooking from what is already in the house. Free of picks on every plan.
 *   POST { op: 'ideas',  ...FridgeIdeasRequest } -> FridgeIdea[]  (fewest things to buy first)
 *   POST { op: 'invent', ...InventRequest }      -> Recipe        (only the fridge, plus oil, salt, pepper, water)
 */
// @ts-ignore: Deno needs the .ts extension; the app's tsc (which also checks this folder) flags it.
import { askJson, asArray, asStrings, obj, S, VOICE } from '../_shared/ai.ts';
// @ts-ignore: see above.
import { ipKey, localDay, requireUser } from '../_shared/auth.ts';
// @ts-ignore: see above.
import { DISH_FIELD_RULES, DISH_PROPERTIES, toDishOption } from '../_shared/dish.ts';
// @ts-ignore: see above.
import { bad, handle, HttpError } from '../_shared/http.ts';
// @ts-ignore: see above.
import { cacheGet, cacheKey, cachePut, planOf, rateLimit, takeAiCall, takeIpAiCall } from '../_shared/limits.ts';
// @ts-ignore: see above.
import { RECIPE_FIELD_RULES, RECIPE_SCHEMA, toRecipe } from '../_shared/recipe.ts';
// @ts-ignore: see above.
import { isStaple } from '../_shared/text.ts';
// @ts-ignore: see above.
import type { FridgeIdea, Recipe } from '../_shared/types.ts';
// @ts-ignore: see above.
import { fridge, int, oneOf, taste } from '../_shared/validate.ts';

const DAY = 24 * 60 * 60;

// ---------------------------------------------------------------- ideas

const IDEAS_SYSTEM = `${VOICE}

Suggest "count" different real dishes this person could cook that use what is in "fridge". Prefer dishes that need the fewest extra ingredients; a dish that needs nothing more is the best answer of all.
Hard rules: respect every diet in taste.diets; use nothing in taste.avoid; keep each within taste.minutes if you can.
For each dish also give: uses = the fridge items it uses, spelled exactly as they appear in "fridge"; missing = the other ingredients it needs, lower case, one item each (do not list oil, salt, pepper or water).
${DISH_FIELD_RULES} For reason, say which fridge items it puts to work.`;

const IDEAS_SCHEMA = obj({ ideas: S.arrayOf(obj({ ...DISH_PROPERTIES, uses: S.strings, missing: S.strings })) });

async function ideas(user: string, req: Request, body: Record<string, unknown>): Promise<FridgeIdea[]> {
  const items = fridge(body.fridge);
  const prefs = taste(body.taste);
  const limit = int(body.limit, 1, 5, 3, 'how many ideas');
  if (!items.length) return [];

  const key = await cacheKey('fridge.ideas.v1', {
    fridge: items.map((f) => f.toLowerCase()).sort(),
    diets: [...prefs.diets].sort(),
    avoid: prefs.avoid.map((a) => a.toLowerCase()).sort(),
    minutes: prefs.minutes,
    limit,
  });
  const hit = await cacheGet<FridgeIdea[]>(key);
  if (hit) return hit;

  await takeIpAiCall(req);
  await takeAiCall(user, localDay(req));
  // Two more than asked for, so the ones needing the least shopping can be kept.
  const answer = await askJson({
    system: IDEAS_SYSTEM,
    input: { count: limit + 2, fridge: items, taste: { diets: prefs.diets, avoid: prefs.avoid, minutes: prefs.minutes } },
    schema: IDEAS_SCHEMA,
    maxTokens: 1400,
    tier: await planOf(user),
  });

  const seen = new Set<string>();
  const out: FridgeIdea[] = [];
  for (const raw of asArray(answer.ideas)) {
    const dish = toDishOption(raw);
    if (!dish || seen.has(dish.id)) continue;
    seen.add(dish.id);
    const r = raw as Record<string, unknown>;
    const named = asStrings(r.uses, 20, 40).map((u) => u.toLowerCase());
    // Only items that really are in this fridge, in the user's own wording.
    const uses = items.filter((item) => named.includes(item.toLowerCase()));
    if (!uses.length) continue;
    const missing = asStrings(r.missing, 12, 40)
      .map((m) => m.toLowerCase())
      .filter((m) => !isStaple(m) && !uses.some((u) => u.toLowerCase() === m));
    out.push({ id: dish.id, name: dish.name, minutes: dish.minutes, uses, missing, total: uses.length + missing.length, dish });
  }
  out.sort((a, b) => a.missing.length - b.missing.length || b.uses.length - a.uses.length || a.minutes - b.minutes);
  const result = out.slice(0, limit);
  if (!result.length) throw new HttpError(502, 'unknown', "I couldn't make anything of that just now. Ask me again.");
  await cachePut(key, 'fridge.ideas', result, DAY);
  return result;
}

// ---------------------------------------------------------------- invent

const INVENT_SYSTEM = `${VOICE}

Invent one good dish for "servings" servings using ONLY what is in "fridge", plus oil, salt, pepper and water. Nothing else may appear in the ingredients. You do not have to use every item; leave out what does not belong.
Hard rules: respect every diet in taste.diets; use nothing in taste.avoid; keep it within taste.minutes.
Give it an honest, appetising name (not "fridge surprise").
${RECIPE_FIELD_RULES}`;

async function invent(user: string, req: Request, body: Record<string, unknown>): Promise<Recipe> {
  const items = fridge(body.fridge);
  const prefs = taste(body.taste);
  const servings = int(body.servings, 1, 12, 2, 'how many servings');
  if (!items.length) throw bad('Tell me what is in the fridge first, even if it is not much.');

  const key = await cacheKey('fridge.invent.v1', {
    fridge: items.map((f) => f.toLowerCase()).sort(),
    diets: [...prefs.diets].sort(),
    avoid: prefs.avoid.map((a) => a.toLowerCase()).sort(),
    minutes: prefs.minutes,
    servings,
  });
  const hit = await cacheGet<Recipe>(key);
  if (hit) return hit;

  await takeIpAiCall(req);
  await takeAiCall(user, localDay(req));
  const answer = await askJson({
    system: INVENT_SYSTEM,
    input: { servings, fridge: items, taste: { diets: prefs.diets, avoid: prefs.avoid, minutes: prefs.minutes } },
    schema: RECIPE_SCHEMA,
    maxTokens: 1500,
    effort: 'medium',
    tier: await planOf(user),
  });
  const recipe = toRecipe(answer, 'Fridge supper', servings, items);
  if (!recipe) throw new HttpError(502, 'unknown', "I couldn't get that recipe down properly. Ask me again.");
  // The promise of this button is "nothing to buy": drop anything that slipped in from outside the fridge.
  recipe.ingredients = recipe.ingredients.filter((i) => i.have);
  if (!recipe.ingredients.length) throw new HttpError(502, 'unknown', "I couldn't get that recipe down properly. Ask me again.");
  recipe.note = 'Nothing to buy. This is all yours already, so let us not waste it.';
  await cachePut(key, 'fridge.invent', recipe, DAY);
  return recipe;
}

Deno.serve(
  handle(async (req, body): Promise<FridgeIdea[] | Recipe> => {
    const user = await requireUser(req);
    const op = oneOf(body.op, ['ideas', 'invent'] as const, 'what to do with the fridge');
    await rateLimit(`fridge:ip:${await ipKey(req)}`, 3600, 90);
    return op === 'ideas' ? await ideas(user, req, body) : await invent(user, req, body);
  }),
);
