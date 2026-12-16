/**
 * recipe: how to cook a dish. POST RecipeRequest -> Recipe. Free of picks on every plan.
 *   kind 'find'  -> a published recipe from TheMealDB (free), with its source. If nothing there
 *                   really is this dish, she writes one instead and says so (kind 'write').
 *   kind 'write' -> Claude writes one around the fridge, the diets and the time.
 */
// @ts-ignore: Deno needs the .ts extension; the app's tsc (which also checks this folder) flags it.
import { askJson, VOICE } from '../_shared/ai.ts';
// @ts-ignore: see above.
import { ipKey, localDay, requireUser } from '../_shared/auth.ts';
// @ts-ignore: see above.
import { handle, HttpError } from '../_shared/http.ts';
// @ts-ignore: see above.
import { cacheGet, cacheKey, cachePut, planOf, rateLimit, takeAiCall, takeIpAiCall } from '../_shared/limits.ts';
// @ts-ignore: see above.
import { RECIPE_FIELD_RULES, RECIPE_SCHEMA, shoppingNote, toRecipe, withHave } from '../_shared/recipe.ts';
// @ts-ignore: see above.
import { capitalize } from '../_shared/text.ts';
// @ts-ignore: see above.
import type { Recipe } from '../_shared/types.ts';
// @ts-ignore: see above.
import { fridge, int, oneOf, requiredText, taste } from '../_shared/validate.ts';
// @ts-ignore: see above.
import { findInMealDb, UNCHECKABLE } from './mealdb.ts';

const SYSTEM = `${VOICE}

Write a reliable home recipe for the dish in "dish", for exactly "servings" servings.
Hard rules: respect every diet in taste.diets (swap ingredients rather than refuse); use nothing in taste.avoid; finish within taste.minutes if the dish allows it.
Use what is in "fridge" wherever it sensibly fits, and keep the rest of the shopping short.
${RECIPE_FIELD_RULES}`;

const WEEK = 7 * 24 * 60 * 60;
const MONTH = 30 * 24 * 60 * 60;

/** `have` depends on this caller's fridge, so it is recomputed on every answer, cached or not. */
function forFridge(recipe: Recipe, items: readonly string[]): Recipe {
  const ingredients = withHave(recipe.ingredients, items);
  return { ...recipe, ingredients, note: shoppingNote(ingredients) };
}

Deno.serve(
  handle(async (req, body): Promise<Recipe> => {
    const user = await requireUser(req);
    const kind = oneOf(body.kind, ['write', 'find'] as const, 'which kind of recipe');
    const dish = requiredText(body.dish, 80, 'to know which dish');
    const servings = int(body.servings, 1, 12, 2, 'how many servings');
    const prefs = taste(body.taste);
    const items = fridge(body.fridge);
    const diets = [...prefs.diets].sort();
    const avoid = prefs.avoid.map((a) => a.toLowerCase()).sort();

    await rateLimit(`recipe:ip:${await ipKey(req)}`, 3600, 90);

    if (kind === 'find' && !prefs.diets.some((d) => UNCHECKABLE.includes(d))) {
      // Free lookup, cached for a month. A miss is cached too (as null) so it is not searched again.
      const key = await cacheKey('recipe.find.v1', { dish: dish.toLowerCase(), diets, avoid });
      const hit = await cacheGet<{ recipe: Recipe | null }>(key);
      let found = hit ? hit.recipe : null;
      if (!hit) {
        try {
          found = await findInMealDb(dish, prefs.diets, prefs.avoid, []);
          await cachePut(key, 'recipe.find', { recipe: found }, MONTH);
        } catch (e) {
          console.error('TheMealDB lookup failed', e);
        }
      }
      if (found) return forFridge(found, items);
    }

    // She writes it. Cached per dish, servings, taste and fridge, shared by anyone who asks the same.
    const input = { dish, servings, taste: { diets: prefs.diets, avoid: prefs.avoid, minutes: prefs.minutes }, fridge: items };
    const key = await cacheKey('recipe.write.v1', { dish: dish.toLowerCase(), servings, diets, avoid, minutes: prefs.minutes, fridge: items.map((f) => f.toLowerCase()).sort() });
    // Asked to find one, and nothing published fits: say so rather than pass her own off as found.
    const own = (recipe: Recipe): Recipe =>
      kind === 'find' ? { ...recipe, tip: `I couldn't find a published recipe I'd trust for this, so I wrote it out myself.${recipe.tip ? ` ${recipe.tip}` : ''}` } : recipe;
    const hit = await cacheGet<Recipe>(key);
    if (hit) return own(forFridge(hit, items));

    await takeIpAiCall(req);
    await takeAiCall(user, localDay(req));
    const answer = await askJson({ system: SYSTEM, input, schema: RECIPE_SCHEMA, maxTokens: 1500, effort: 'medium', tier: await planOf(user) });
    const recipe = toRecipe(answer, capitalize(dish), servings, items);
    if (!recipe) throw new HttpError(502, 'unknown', "I couldn't get that recipe down properly. Ask me again.");
    await cachePut(key, 'recipe.write', recipe, WEEK);
    return own(recipe);
  }),
);
