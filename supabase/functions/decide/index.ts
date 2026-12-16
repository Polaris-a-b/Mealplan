/**
 * decide: pick a dish for lunch or dinner, with two alternates.
 * POST DecideRequest -> DecideResponse. Counts one pick (five a day on the free plan).
 */
// @ts-ignore: Deno needs the .ts extension; the app's tsc (which also checks this folder) flags it.
import { askJson, asArray, obj, S, VOICE } from '../_shared/ai.ts';
// @ts-ignore: see above.
import { ipKey, localDay, requireUser } from '../_shared/auth.ts';
// @ts-ignore: see above.
import { DISH_FIELD_RULES, DISH_SCHEMA, sameName, toDishOption } from '../_shared/dish.ts';
// @ts-ignore: see above.
import { billed, handle, HttpError } from '../_shared/http.ts';
// @ts-ignore: see above.
import { cached, rateLimit, refundPick, takeIpAiCall, takePick } from '../_shared/limits.ts';
// @ts-ignore: see above.
import { MEALS, MOODS, type Dish, type DishOption, type Usage } from '../_shared/types.ts';
// @ts-ignore: see above.
import { fridge, oneOf, subset, taste, textList } from '../_shared/validate.ts';

const SYSTEM = `${VOICE}

Choose three different dishes for the requested meal: your pick first, then two others you would also stand behind.
Hard rules, in this order: respect every diet in taste.diets; never include anything in taste.avoid; never offer a dish in "exclude" or "recent", or a close variant of one; it must be cookable at home within taste.minutes.
Then lean on what helps: build around what is in the fridge when it gives you a main ingredient, answer the moods, and keep the restaurant price in line with taste.budget (1 is cheap, 4 is a splurge).
The three should feel different from each other (not three noodle dishes).
${DISH_FIELD_RULES}`;

const SCHEMA = obj({ options: S.arrayOf(DISH_SCHEMA) });

/** Shared across users: the same question within six hours gets the same three dishes. */
const CACHE_SECONDS = 6 * 60 * 60;

Deno.serve(
  handle(async (req, body): Promise<{ dish: Dish; usage: Usage }> => {
    const user = await requireUser(req);
    const input = {
      meal: oneOf(body.meal, MEALS, 'which meal this is'),
      moods: subset(body.moods, MOODS, 'the moods'),
      taste: taste(body.taste),
      fridge: fridge(body.fridge),
      recent: textList(body.recent, 14, 60, 'the recent dishes'),
      exclude: textList(body.exclude, 12, 60, 'the dishes to skip'),
    };
    const day = localDay(req);

    await rateLimit(`decide:ip:${await ipKey(req)}`, 3600, 60);
    // The cap is settled in SQL before the cache or the model is touched.
    const usage = await takePick(user, day);

    let options: DishOption[];
    try {
      const key = { ...input, fridge: [...input.fridge].map((f) => f.toLowerCase()).sort(), recent: input.recent.map((r) => r.toLowerCase()), exclude: input.exclude.map((x) => x.toLowerCase()).sort() };
      options = await cached<DishOption[]>('decide.v1', key, CACHE_SECONDS, async () => {
        await takeIpAiCall(req);
        const answer = await askJson({ system: SYSTEM, input, schema: SCHEMA, maxTokens: 900, tier: usage.plan });
        const seen = new Set<string>();
        const dishes: DishOption[] = [];
        for (const raw of asArray(answer.options)) {
          const d = toDishOption(raw);
          if (!d || seen.has(d.id) || input.exclude.some((x) => sameName(x, d.name))) continue;
          seen.add(d.id);
          dishes.push(d);
          if (dishes.length === 3) break;
        }
        // The model was paid for this answer even though none of it can be used.
        if (!dishes.length) throw billed(new HttpError(502, 'unknown', "I couldn't settle on anything just now. Ask me again."));
        return dishes;
      });
    } catch (e) {
      // The pick comes back unless the model was paid and its answer was unusable. Otherwise input
      // that reliably makes it refuse or overrun would buy unlimited paid calls that never count.
      if (!(e instanceof HttpError && e.billed === 'yes')) await refundPick(user, day);
      throw e;
    }

    // Asking the same question again leads with the next of the three, so it never feels stuck.
    const lead = usage.picksToday % options.length;
    const [first, ...others] = [...options.slice(lead), ...options.slice(0, lead)];
    return { dish: { ...first, alternates: others.slice(0, 2) }, usage };
  }),
);
