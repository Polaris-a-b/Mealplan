# Mom's Kitchen: "Plan my days" (supporter feature) — shared spec

Every agent working on this feature reads this whole file first. It is the single source of truth
for names, types, behaviour and copy. If something here is wrong or impossible, do the closest
correct thing and say so in your report; do not silently invent a different design.

Repo: /home/user/moms-kitchen (Expo SDK 58, expo-router in src/app, TypeScript strict, React Native
Web). Read AGENTS.md there. Commands: `npm run typecheck`, `npm run lint`, `npm run export:web`,
`npm run build:website`. Nothing is committed or pushed; do not run git commit/push.

## 1. The idea (from the owner, in their words)

"For the paying subscription: AI will plan for a whole X amount of days so they only have to shop
once. The ingredients they pay for get reused into the next one."

So the supporter feature is:
1. Pick 3 to 7 days (and dinners only, or lunch and dinner).
2. Mom plans those days around what is already in the fridge, choosing dishes that share
   ingredients, so ONE shopping trip covers all of it and as little as possible is wasted.
3. One shopping list, rounded to the packs a store sells, grouped by aisle.
4. "I've done the shopping" puts everything into the Fridge WITH amounts. Cooking a planned meal
   takes its amounts out. Whatever is left when the plan ends (half a bag of rice, four eggs)
   stays in the fridge and is used first by the next plan. That is "reused into the next one".

Free users can see a sample plan (built from a fixed demo fridge) and are invited to become a
supporter. In the local mock (the website demo) "Chip in" flips the plan for free, so the whole
flow can be tried.

Who does what:
- The AI (backend only) proposes candidate dishes that suit the person and share ingredients.
- Deterministic code (the planner) chooses which dishes go on which day, does all arithmetic
  (amounts, packs, what is left), checks freshness and diets, and writes the plan's sentences.
  The mock and the backend fallback use the same planner with catalogue dishes as candidates.

## 2. Product rules

- Design system: the "Field Cookbook" look already in the app (src/theme/tokens.ts, src/ui/*).
  Spec: /tmp/claude-0/s/460687106854/scratchpad/canvas/DESIGN.md. Only token colours. Cards have
  a 1.5px ink border. Stamped tags: Have/Cooked = moss ("have" variant), Buy/Ate out = ember
  ("buy" variant).
- Impeccable craft rules: no kickers (no small uppercase eyebrow labels above headings), no hero
  metrics (no big numbers as decoration; counts live in sentences), no nested cards, exactly one
  primary (ember) button per screen state, text contrast 4.5:1 (3:1 for large text and UI parts),
  touch targets at least 44px.
- Voice (all user-facing copy, including generated sentences): Mom, first person, warm, short
  plain sentences. No exclamation marks, no em dashes, no emoji. Use " · " to join meta bits.
  Numbers: words for one to ten in sentences ("five dinners"), digits for amounts ("300 g").
- Plan copy never claims savings in dollars it cannot know. It may say how many things to buy.
- Accessibility: every pressable has a role and label; check toggles use the checkbox role with
  checked state; live regions for loading and results, as the existing screens do.

## 3. Types (src/data/mealplan/types.ts)

The planner lives in `src/data/mealplan/`. It is self-contained so the backend can use a copy:
- files in that folder import values ONLY from files in the same folder;
- the only import from outside is `import type { ... } from '../types'` (type-only, so it is
  erased at runtime; in the backend copy `../types.ts` is supabase/functions/_shared/types.ts,
  which mirrors the same names: Diet, Meal, DishOption, TasteProfile, DayKey is a string);
- no React, React Native, Expo, `@/` aliases, Date.now() inside pure functions (time comes in as
  arguments), Math.random() (use the seeded PRNG), enums, namespaces or parameter properties
  (Node's type stripping must be able to run it). Type-only imports must use `import type`.

Names (exact; other agents code against them):

```ts
import type { Diet, Meal, TasteProfile } from '../types';

export type DayKey = string;                         // 'YYYY-MM-DD' (local calendar day)
export type StockUnit = 'g' | 'ml' | 'pc';
export type Aisle = 'produce' | 'meat' | 'dairy' | 'bakery' | 'pantry' | 'frozen';
/** fresh: goes off in days. keeper: weeks or longer. cupboard: spices, sauces, oils, condiments
 *  (listed under "Check the cupboard", never bought or counted). staple: salt, pepper, water,
 *  plain oil, sugar (never shown at all). */
export type PantryKind = 'fresh' | 'keeper' | 'cupboard' | 'staple';

export interface PantryItem {
  id: string;                     // 'spinach', 'chicken-thighs'
  label: string;                  // lower case, as shown in lists: 'spinach', 'chicken thighs'
  plural?: string;                // for pc items: 'eggs', 'limes'
  aliases: string[];              // other catalogue names meaning this item, lower case
  unit: StockUnit;
  aisle: Aisle;
  kind: PantryKind;
  keeps: number;                  // days it stays good after buying
  pack: { size: number; label: string; plural: string };  // size in `unit`; 'bag'/'bags', 'bunch'/'bunches'
  flags: { meat?: true; pork?: true; fish?: true; dairy?: true; egg?: true; gluten?: true; carb?: true; alcohol?: true };
  per: Record<string, number>;    // recipe unit -> `unit` amount: { cup: 30, oz: 28.35, each: 250 }
}

export interface PlanIngredient { id: string; qty: number }   // for 2 servings, in the pantry unit

/** A dish the planner can place. Structurally a DishOption plus what the planner needs. */
export interface PlanDish {
  id: string; name: string; cuisine: string; minutes: number; diets: Diet[];
  reason: string;                                  // may be '' (the planner writes entry notes)
  parts: [string, string, string, string];         // diagram labels, as DishOption
  costs: { cook: number; out: number };
  searchTerm: string;
  meals: Meal[];                                   // meals it suits
  protein: string;                                 // variety group: chicken beef pork lamb fish shrimp egg tofu beans lentils cheese none
  ingredients: PlanIngredient[];                   // for 2 servings
  source: 'catalogue' | 'ai';
}

export type EntryKind = 'cook' | 'leftovers' | 'out';
export type EntryStatus = 'planned' | 'done' | 'skipped';

export interface PlanUse {                         // one ingredient of one entry
  id: string; label: string; qty: number; unit: StockUnit;
  from: 'fridge' | 'shop';
  firstDay: DayKey;                                // first plan day that uses this item
}

export interface PlanEntry {
  id: string;                                      // `${day}-${meal}`
  day: DayKey; meal: Meal; kind: EntryKind;
  dish: PlanDish | null;                           // null when kind is 'out'
  servings: number;                                // cooked (doubled when it feeds tomorrow's lunch) or eaten
  feeds: string | null;                            // id of the leftovers entry this cook makes extra for
  leftoverOf: string | null;                       // for 'leftovers': the cook entry id
  uses: PlanUse[];                                 // [] for leftovers and out
  note: string;                                    // one sentence, her voice
  status: EntryStatus;
}

export interface ShoppingLine {
  id: string; label: string; aisle: Aisle; unit: StockUnit;
  need: number; have: number;                      // have: known amount in stock (0 if unknown)
  packs: number; buy: number;                      // buy = packs * pack.size
  amount: string;                                  // '2 bags (600 g)', '1 dozen'
  forEntries: string[];                            // entry ids that use it, in plan order
  checked: boolean;
}

export interface HaveLine {                        // covered by the fridge
  id: string; label: string; need: number; unit: StockUnit;
  known: boolean;                                  // false: the fridge lists it by name only ("check you have enough")
  amount: string;                                  // 'need about 200 g'
  forEntries: string[];
}

export interface StockLine { id: string; label: string; qty: number; unit: StockUnit; amount: string }

export interface StockEntry { id: string; label: string; qty: number; unit: StockUnit; boughtOn: DayKey }

export interface MealPlanOptions {
  startDay: DayKey;
  days: number;                                    // 3..7
  meals: Meal[];                                   // ['dinner'] or ['lunch', 'dinner']
  servings: number;                                // 1..6
  cookOnceEatTwice: boolean;                       // only meaningful with lunches
  out: DayKey[];                                   // dinners eaten out (no cooking)
  seed: number;                                    // 0 by default; "Make a different plan" bumps it
}

export interface PlanInput {
  options: MealPlanOptions;
  taste: TasteProfile;                             // diets, avoid (split items), budget, minutes
  fridge: string[];                                // the Fridge tab list as typed (lower case)
  stock: StockEntry[];                             // known amounts from earlier shops
  recent: string[];                                // dish names eaten in the last week
}

export interface MealPlan {
  id: string;
  createdAt: string;                               // ISO, passed in
  options: MealPlanOptions;
  source: 'ai' | 'planner';
  entries: PlanEntry[];                            // date order, lunch before dinner
  shopping: ShoppingLine[];                        // what is still to buy, aisle order then label
  cupboard: string[];                              // labels to check in the cupboard
  fromFridge: HaveLine[];
  leftovers: StockLine[];                          // projected to be left once every planned meal is cooked
  spare: PlanDish[];                               // unused candidates kept for swaps (at most 24)
  note: string;                                    // her summary, one or two sentences
  stats: { meals: number; cooks: number; toBuy: number; fromFridge: number };
  shoppedOn: DayKey | null;
}

export interface SwapOption { dish: PlanDish; extra: string[]; note: string }   // extra: labels of new things to buy
export interface MoveOption { day: DayKey; ok: boolean; why: string }           // why: '' when ok
```

`src/data/types.ts` re-exports these types (`export type * from './mealplan/types'` or explicit
re-exports) so screens import them from '@/data'.

## 4. Planner behaviour (src/data/mealplan/planner.ts and friends)

Exports from `src/data/mealplan/index.ts` (exact names):
- data: `PANTRY`, `pantryById(id)`, `matchPantry(name): PantryItem | null`, `PLAN_DISHES`,
  `AISLE_ORDER`, `AISLE_LABEL` (produce 'Produce', meat 'Meat and fish', dairy 'Dairy and eggs',
  bakery 'Bakery', pantry 'Pantry', frozen 'Frozen'), `PLAN_DAYS_MIN = 3`, `PLAN_DAYS_MAX = 7`,
  `PLAN_SERVINGS_MIN = 1`, `PLAN_SERVINGS_MAX = 6`, `SAMPLE_FRIDGE`.
- `catalogueCandidates(taste): PlanDish[]` — plannable catalogue dishes that pass diets and avoid.
- `makePlan(input, candidates, opts?: { prefer?: readonly string[]; id?: string; now?: string; source?: 'ai' | 'planner' }): MealPlan`
  Pure and deterministic for the same arguments. `prefer` = dish ids that get a bonus (AI ones).
- `rebuildPlan(plan, ctx: { fridge: string[]; stock: StockEntry[] }): MealPlan` — recompute uses,
  shopping, fromFridge, leftovers, notes and stats from the entries as they are now (statuses,
  dishes and shoppedOn kept). Needs count only entries with status 'planned'.
- `swapOptions(plan, entryId, ctx): SwapOption[]` — up to 3 dishes from `plan.spare` (same meal
  type, passing freshness on that day), fewest extra things to buy first.
- `applySwap(plan, entryId, dishId, ctx): MealPlan` — the old dish goes back into `spare`.
- `moveOptions(plan, entryId): MoveOption[]` — other planned cook entries of the same meal; ok
  false with a reason when a fresh ingredient would be past its days ("The salmon won't keep
  till Friday.").
- `applyMove(plan, entryId, toDay, ctx): MealPlan` — swaps the two entries' dishes (leftover
  links follow the dish).
- `skipEntry(plan, entryId, ctx): MealPlan` — status 'skipped'; a leftovers lunch that depended
  on it becomes 'out'. Its ingredients stay in the fridge and roll into the next plan.
- `markDone(plan, entryId): { plan: MealPlan; used: StockLine[] }` — status 'done'; `used` is
  what to take out of stock (the entry's uses; [] for leftovers).
- `shoppedStock(plan, day): StockEntry[]` — what "I've done the shopping" adds to stock: every
  shopping line's `buy`, boughtOn = day. Then plan.shoppedOn = day and shopping lines are cleared
  by a rebuild against the new stock.
- `addStock(stock, add): StockEntry[]` and `useStock(stock, used): StockEntry[]` — merge by id
  (newest boughtOn wins on add); drop an entry once below 3% of its pack.
- `samplePlan(today: DayKey): MealPlan` — 5 dinners for 2 from `SAMPLE_FRIDGE` (eggs, rice,
  spinach, chicken thighs, green onions, lime), seed 0.
- helpers: `addDays(day, n)` (UTC arithmetic on the 'YYYY-MM-DD' string, no time zones; weekday
  names for the planner's own sentences come from a private helper in the folder — do NOT export
  anything named weekdayShort/weekdayLong/dayKey/daysAgo, src/data/format.ts already exports those
  and src/data/index.ts re-exports both modules; screens use format.ts for dates),
  `formatQty(qty, item)` ('300 g', '1.2 kg', '4 eggs',
  'half a bunch'), `planTitle(plan)` ('Your next five days', 'Your next three dinners' etc. —
  pick one clear pattern), `planRange(plan)` ('Mon 14 to Fri 18 Dec'), `isActive(plan, today)`
  (today within the plan's days and some entry still planned), `entryFor(plan, day, meal)`.

### 4.1 Slots
Days = startDay .. startDay+days-1. For each day, in order lunch then dinner, for each meal in
`options.meals`:
- a dinner on a day in `options.out` is kind 'out';
- with lunches and cookOnceEatTwice: lunch on day k>0 is 'leftovers' of dinner k-1 when that
  dinner is a cook entry (the dinner's servings double and `feeds` points at the lunch);
  otherwise lunch is a 'cook' entry;
- every other slot is a 'cook' entry. Lunch cook entries prefer dishes that suit lunch and are
  quick (20 minutes or less is ideal).

### 4.2 Sourcing and freshness
- Day index k = days after startDay (the shop day is k=0).
- A fresh item bought on the shop day can be used while k < item.keeps.
- A stock entry bought on day b has `keeps - (startDay - b)` days left at the start.
- A fridge item known by name only (no stock entry) is treated as enough of it, with no freshness
  limit, and earns a bonus for being used early (it has been sitting there).
- cupboard items are never bought or counted: they are listed in `plan.cupboard`.
- staple items are ignored completely.

### 4.3 Choosing dishes (score: lower is better; weights as named constants)
```
W_BUY_ITEM          = 10    per distinct non-cupboard item that has to be bought
W_PACK_WASTE        = 4     per fraction of a pack left over of a fresh item with keeps < 10
W_FRIDGE_USE        = -6    per distinct fridge item used (by stock or by name)
W_FRIDGE_SOON       = -4    extra per stock item that goes off within the plan and gets used
W_FRESHNESS         = 100   per ingredient use after the item has gone off
W_REPEAT_DISH       = 60    the same dish twice in one plan
W_SAME_PROTEIN_NEXT = 6     same protein on consecutive cook dinners
W_SAME_CUISINE_RUN  = 3     third same cuisine in a row
W_RECENT            = 12    a dish eaten in the last week
W_OVER_TIME         = 1     per 5 minutes over taste.minutes
W_LUNCH_SLOW        = 2     per 5 minutes over 20 on a lunch cook entry
W_PREFER            = -5    a dish in opts.prefer
```
Search: seeded PRNG (mulberry32(seed)) only to order ties/candidates; greedy fill of cook slots in
date order (each slot takes the candidate that gives the lowest score of the partial plan), then
local search passes (replace one slot's dish; swap two same-meal slots) until a pass improves
nothing or 6 passes. Must finish in well under 200 ms for 7 days with lunch and dinner and ~100
candidates on a laptop. Hard rules are filters, not weights: diets, avoid, meal suitability.

### 4.4 Amounts
- need(item) = sum over planned cook entries of qty * servings / 2.
- have(item) = known stock qty (respecting freshness); a name-only fridge item covers the need.
- buy: packs = smallest whole number of packs with have + packs*size >= need, but allow a 10%
  shortfall before adding another pack (505 g needed from 500 g packs buys one pack).
- leftovers(item) = have + buy - need, shown when at least 5% of a pack; amounts read 'about 150 g'.
- Every line gets display strings from `formatQty`. Never show more than one decimal.

### 4.5 Sentences the planner writes (her voice; examples, not exact)
- plan.note: "Five dinners from one shop of 12 things, and you already have 4 of them. The fish goes
  first and the cabbage keeps till Friday." When nothing to buy: "You have everything for these."
- entry.note, first that applies: leftovers "Tuesday's curry, heated up."; uses a stock item that
  goes off soon "Uses the spinach before it wilts."; reuses a shop item first used on an earlier
  day "Uses the rest of Monday's cilantro."; feeds tomorrow's lunch "I'm making enough for
  tomorrow's lunch."; uses a name-only fridge item "Puts your eggs to work."; otherwise the dish's
  reason or "<Cuisine>, <minutes> minutes."
- moveOptions why: "The salmon won't keep till Friday."
- SwapOption.note: "Nothing more to buy." / "You'd need leeks." / "You'd need leeks and dill."

## 5. The pantry and the plannable catalogue

`src/data/catalogue.ts` holds 96 demo dishes with free-text ingredients for 2 servings
("chicken thighs=1 lb; garlic=3 cloves; ..."), 352 distinct ingredient names. Build:
- `src/data/mealplan/pantry.ts`: PantryItem entries for every catalogue ingredient name that
  appears in two or more dishes, plus obvious singletons, with aliases folding variants
  ("limes"/"lime", "eggs"/"egg"/"egg yolk", "boneless chicken thighs"/"bone-in chicken thighs"/
  "chicken thighs", "scallions"/"green onions"). Realistic Canadian-store packs (metric) and
  keeps: fish 2, ground meat 2, chicken 2, shrimp (fresh) 2, frozen shrimp 90, herbs 5, leafy
  greens 5, avocado 4, berries 4, mushrooms 6, tomato 7, cucumber 7, bell pepper 10, broccoli 7,
  carrot 21, cabbage 21, onion 30, potato 30, garlic 30, ginger 21, lemon/lime 21, eggs 28,
  milk 7, cream 10, yogurt 14, hard cheese 30, fresh mozzarella 5, tofu 7, bread 5, tortillas 14,
  rice, pasta, noodles, cans, flour, dried beans 365. Spices, sauces, vinegars, oils, condiments
  are 'cupboard'. Salt, pepper, water, plain/olive oil, sugar are 'staple'.
- `src/data/mealplan/dishes.ts` (generated, checked in): `PLAN_DISHES: readonly PlanDish[]` built
  by `scripts/gen-plan-dishes.mjs` from RAW_DISHES + the pantry (unit conversion via `per` and
  sensible defaults; quantity text like "to serve" becomes a small default amount; names that map
  to nothing become their own one-off fresh item so nothing is silently dropped). Ids and names
  match the catalogue (slugify(name)) so the existing Dish and Cook screens and the mock recipe
  work for planned meals. Diets come from the catalogue tags AND are re-checked from ingredient
  flags (a dish loses a diet claim its ingredients contradict). The generator prints coverage.

## 6. The app (screens, state, flows)

Routes (new files under src/app/plan/):
- `/plan/new` — "Plan my days" set-up.
- `/plan` — the current plan; `/plan?sample=1` shows `samplePlan(today)` read-only for anyone.
- `/plan/shop` — the shopping list.
- `/plan/meal?entry=<id>` — one planned meal: cook it, swap it, move it, skip it.

State (src/state/store.tsx + hooks.ts):
- `mealPlan: MealPlan | null` and `stock: StockEntry[]` in AppState; revive() defaults them
  (null / []) so older saved state still loads; demo state has no plan.
- Hook `useMealPlan()` returns { plan, active (isActive for today), tonight (entryFor today's
  current meal, status planned), make(options) (calls api.mealPlan with taste, fridge, stock,
  recent; stores the result), swap, move, skip, done (markDone + useStock + remove fridge
  items the plan added once used up + log via logDish), shopped (shoppedStock + addStock + add
  labels to the fridge list + rebuild), toggleChecked(lineId), clear }. Every edit calls
  rebuildPlan with the current fridge and stock.
- `useStock()` or fields on useFridge() so the Fridge tab can show amounts.

API (src/data/api.ts, mockApi.ts, supabaseApi.ts, index.ts):
- `export type MealPlanRequest = PlanInput;` `Api.mealPlan(req: MealPlanRequest): Promise<MealPlan>`.
- New ApiErrorCode `'supporter_only'`: free plan asking for a plan (message in her voice:
  "Plans are part of the supporter plan. I can show you a sample first.").
- FUNCTION_NAMES gets `mealPlan: 'plan'`; supabaseApi calls the `plan` edge function with the
  request as the body (FunctionName union gains 'plan').
- mockApi.mealPlan: supporter only (the mock's own plan flag); ~1.2 s pause; makePlan with
  catalogueCandidates(taste); source 'planner'; id via newId-like string.

Screens (copy is a starting point; keep the voice):
1. `/plan/new` "Plan my days". BackLink to Week. Body: "Tell me how many days and I'll plan them
   around your fridge, so you shop once." Controls: days 3 to 7 (default 5); meals "Dinners" /
   "Lunch and dinner"; cooking for 1 to 6 (default 2); switch "Cook once, eat twice" ("I'll make
   extra at dinner for the next day's lunch", only with lunches); "Any nights out?" day chips
   for the plan's days; start "Today" / "Tomorrow" (default today before 3 pm, else tomorrow).
   A plain line about the fridge: "I'll use your eggs, rice, spinach and three more first." plus
   leftovers from the last shop when stock is not empty, and a "Change the fridge" text link.
   Primary "Plan my days" with a loading state ("Planning your days around your fridge."). If a
   plan is active: a Small line "This replaces your current plan. What's in the fridge stays."
   Free user: Note "Plans are part of the supporter plan." + primary "See the supporter plan"
   (to /supporter?from=plan) + text link "See a sample plan" (/plan?sample=1).
2. `/plan` "Your plan". BackLink Week. H1 planTitle; Small planRange. Note = plan.note.
   Entries listed like the Week log rows (left column weekday + meal, middle dish name + Small
   note line, right Tag for status: "Cooked" have, "Skipped"/"Out" plain text, "Leftovers" have).
   Rows open /plan/meal. Primary: "See the shopping list" until shopped, then "Cook tonight's"
   when tonight has a planned entry, else no primary. Text links: "Make a different plan"
   (/plan/new). Once shopped: Small "Shopped on Monday. It's all in your fridge."
   Sample mode: Note "This is a sample around a demo fridge. As a supporter I'll plan around
   yours." Rows are read-only. Primary "Become a supporter" (/supporter?from=plan).
   No plan and not sample: redirect to /plan/new.
3. `/plan/shop` "Shopping list". BackLink "Your plan". Body: "Twelve things for five dinners. You
   already have four." Aisles in AISLE_ORDER, each an H2 + Card of check rows (label, Small
   amount and which days use it: "1 bag (300 g) · Mon, Wed"). "Check the cupboard" (cupboard
   labels as one Small line). "Already in your fridge" rows ("Have" tag; name-only items say
   "check you have enough"). "Left after this plan" Small lines ("About 150 g spinach, 4 eggs.
   They stay in the fridge and start your next plan."). Primary "I've done the shopping" (then
   back to /plan with the shopped line). Secondary "Copy the list" (copyText; ManualCopy
   fallback). When nothing is left to buy: "Nothing left to buy." and no primary.
4. `/plan/meal` one entry. BackLink "Your plan". Small bold "Dinner · Wednesday". H1 dish name.
   Small meta "Thai · 30 min · for 4, half for tomorrow's lunch". Note = entry.note. H2 "What it
   uses": rows with Small amounts and a tag ("Fridge" have / "Shop" buy). Primary "Cook it" ->
   /cook with params { dish: name, from: 'plan', entry: id, servings, cook, out }. H2 "Swap it":
   up to 3 NavRows from swapOptions (title dish name, sub SwapOption.note). H2 "Move it": Chips
   for moveOptions (disabled with the reason as hint when not ok). Text link "Skip this one"
   (her line: "I'll keep what it needed for your next plan."). Leftovers entries: note + primary
   "I ate it" (markDone + log as cooked, cost 0). Done entries: Small "Cooked on Wednesday." and
   no primary.
Integration:
- Week tab: H1 "This week". Plan section on top: active plan -> H2 "Your plan" + compact rows
  (status tags) + text link "Open your plan"; supporter without plan -> NavRow "Plan my next
  days" sub "Shop once for three to seven days." -> /plan/new (when stock is not empty the sub
  says what is left from the last shop); free -> NavRow "Plan your days, shop once" sub "For
  supporters. See a sample first." -> /plan?sample=1. Then the existing note, log and
  potlucks. Primary stays "Decide the next one" (one primary).
- Decide tab: when `tonight` exists, a Card with a NavRow "From your plan" sub "<dish> · <min>
  min" -> /plan/meal?entry=... Keep "Decide for me" as the one primary.
- Cook screen: params from=plan&entry=<id>: "I made it" logs as cooked AND calls done(entryId);
  then goes back to /plan (not /week). Recipe fetch passes the current fridge as today.
- Fridge tab: items that have stock show the amount ("spinach · about 150 g"). Removing an item
  removes its stock too.
- Supporter screen: lead the comparison with "Plan my days": Free "See a sample" / Supporter
  "Plan 3 to 7 days, shop once". Body copy mentions plans. New `from=plan` back target (label
  "Your plan" when a plan exists else "Week"). After chipping in from=plan, the done block
  offers primary "Plan my days" (/plan/new).
- About screen: one plain line about plans in the privacy section only if it describes data the
  app keeps (the plan and amounts live on the device).

## 7. Backend (supabase/)

- Copy of the planner: `scripts/sync-shared.mjs` copies src/data/mealplan/*.ts to
  supabase/functions/_shared/mealplan/ adding `.ts` to relative imports (and `../types` ->
  `../types.ts`) with a `// @ts-ignore: Deno needs the .ts extension...` line above each such
  import, as the existing functions do; header comment "Generated by scripts/sync-shared.mjs from
  src/data/mealplan. Do not edit." `--check` mode exits 1 when the copy is stale. npm scripts:
  `sync:shared`, `check:shared`, `test:plan` (sync then `node --test scripts/mealplan.test.mjs`,
  tests import the synced copy, which Node 22 runs directly).
- Edge function `supabase/functions/plan/index.ts` (+ deno.json like decide/, config.toml entry
  with verify_jwt = false): POST PlanInput -> MealPlan. requireUser; supporter only (403,
  code 'supporter_only'); strict validation (days 3..7, servings 1..6, meals subset of
  lunch/dinner and non-empty, out within the plan's days, startDay within yesterday..tomorrow
  UTC, fridge via the existing validator, stock <= 80 entries with known pantry ids and clamped
  amounts, recent <= 14 names); rate limit per IP; a new atomic counter `take_meal_plan` (per user
  per local day and per rolling 30 days; env SUPPORTER_DAILY_PLANS default 4,
  SUPPORTER_MONTHLY_PLANS default 20) taken before any model call; takeIpAiCall; one askJson call
  (tier 'supporter', effort 'medium') whose schema asks for 8 to 14 candidate dishes using only
  pantry ids (enum of non-staple pantry ids with their unit and pack in the prompt) with qty for
  2 servings, meals, minutes, cuisine, protein, diets, parts, searchTerm, costs, a short reason,
  plus a plan note; server validation drops anything unusable (unknown ids, silly amounts,
  diet claims contradicted by flags, avoid matches); candidates = AI dishes + catalogueCandidates
  (prefer = AI ids); makePlan with source 'ai' when at least half the cook entries are AI dishes.
  If the model call fails or the spend ceiling is hit: return the catalogue-only plan (source
  'planner') and refund the counter unless the model was billed for an unusable answer (same rule
  as decide). No response cache (plans are personal). Never log fridge contents.
- Migration `supabase/migrations/20261216000001_meal_plans.sql`: usage_daily.plans column,
  take_meal_plan / refund_meal_plan (security definer, empty search_path, service_role only, same
  style as 20261209000002), and a 30-day cap on supporter restaurant lookups (today the cap is 30
  per DAY, so one supporter could cost about $31 a month in Places calls; add
  SUPPORTER_MONTHLY_RESTAURANT_LOOKUPS default 40 enforced atomically alongside the daily cap).
- Model: keep the existing low-cost model in _shared/ai.ts (claude-haiku-5-5). Do not change it.
  docs/BACKEND.md gains: the plan function, its limits and cost per plan (about 3K tokens in and
  2.5K out, roughly $0.0016 at $0.10/$0.50 per million tokens), the restaurant monthly cap, and a
  short "Changing the model" note (MODEL and the two price constants in _shared/ai.ts; Claude
  Opus 5.5 cannot run with thinking disabled, so remove that line, raise maxTokens for thinking
  room and set effort explicitly; it costs about 40 times as much per token).

## 8. Prototype canvas (scratchpad, separate from the repo)

Canvas project: /tmp/claude-0/s/460687106854/scratchpad/canvas/project (boards *.dc.html,
index canvas.json). Boards link with plain `<a href="Other.dc.html">`. New boards appended to the
flow at y=0, x = 7990, 8460, 8930, 9400, 9870 (470 apart, width 390): "18 Plan my days"
(PlanSetup.dc.html), "19 Your plan" (Plan.dc.html), "20 A planned meal" (PlanMeal.dc.html),
"21 Shopping list" (Shopping.dc.html), "22 Sample plan (free)" (PlanSample.dc.html). Update
Week, Main, Supporter, Fridge boards for the entry points above, and Map.dc.html (every new
screen, when it shows, and each button -> destination). Use one consistent sample plan across
boards: Mon to Fri dinners for 2 from a fridge of eggs, rice, spinach, chicken thighs, green
onions, lime; pick real catalogue dish names that share ingredients.
