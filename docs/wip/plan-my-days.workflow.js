export const meta = {
  name: 'plan-my-days',
  description: "Build the supporter 'Plan my days' feature: planner core, prototype boards, app screens, backend, review, fixes, website demo and end-to-end check",
  phases: [
    { title: 'Core and prototype', detail: 'planner core + tests; prototype boards in parallel' },
    { title: 'App and backend', detail: 'app screens and state; plan edge function and limits' },
    { title: 'Review', detail: 'app/planner review and backend/security review' },
    { title: 'Fix', detail: 'confirm and fix review findings' },
    { title: 'Website and verify', detail: 'landing page section, build, end-to-end walkthrough' },
  ],
}

const SPEC = '/home/user/moms-kitchen/docs/plan-feature-spec.md'

const COMMON = `You are one of several agents building the "Plan my days" supporter feature for Mom's Kitchen, a hobby Expo app (repo /home/user/moms-kitchen). Read the whole shared spec first: ${SPEC}. It is the source of truth for names, types, behaviour and copy.

Environment facts:
- Node 22 runs .ts files directly (type stripping), and \`node --test\` works.
- Playwright and Chromium are preinstalled: require('playwright') works from any directory and chromium.launch() needs no options. Never run "playwright install". Screenshots meant for the owner use deviceScaleFactor 2; checks only you look at use 1. Look at screenshots by reading the PNG files.
- api.expo.dev is blocked; do not add dependencies to the app unless the spec says so. The npm registry is reachable.
- Never git commit or push. Do not put AI model names in code comments or docs except where the spec names the model the backend calls.
- Write only the files your task owns (listed below). If you find a problem in a file another agent owns, describe it in your report instead of editing it.
- Before finishing, run the checks your task lists and report their real results. Never claim a check passed unless you ran it and saw it pass.
- Temporary files go in /tmp/claude-0/s/460687106854/scratchpad, not in the repo.`

const REPORT = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    files: { type: 'array', items: { type: 'string' } },
    checks: {
      type: 'array',
      items: {
        type: 'object',
        properties: { name: { type: 'string' }, passed: { type: 'boolean' }, detail: { type: 'string' } },
        required: ['name', 'passed', 'detail'],
      },
    },
    gaps: { type: 'array', items: { type: 'string' } },
    notes_for_next: { type: 'string' },
  },
  required: ['summary', 'files', 'checks', 'gaps', 'notes_for_next'],
}

const FINDINGS = {
  type: 'object',
  properties: {
    findings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          file: { type: 'string' },
          line: { type: 'integer' },
          severity: { type: 'string', enum: ['high', 'medium', 'low'] },
          summary: { type: 'string' },
          scenario: { type: 'string' },
          fix: { type: 'string' },
        },
        required: ['file', 'line', 'severity', 'summary', 'scenario', 'fix'],
      },
    },
  },
  required: ['findings'],
}

const FIX_REPORT = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    outcomes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          finding: { type: 'string' },
          outcome: { type: 'string', enum: ['fixed', 'refuted', 'skipped'] },
          detail: { type: 'string' },
        },
        required: ['finding', 'outcome', 'detail'],
      },
    },
    checks: REPORT.properties.checks,
  },
  required: ['summary', 'outcomes', 'checks'],
}

const A_PROMPT = `${COMMON}

Your task: the planner core (spec sections 3, 4, 5, and the sync/test tooling from section 7).
You own: src/data/mealplan/** (new), scripts/gen-plan-dishes.mjs, scripts/sync-shared.mjs, scripts/mealplan.test.mjs, supabase/functions/_shared/mealplan/** (the generated copy only), the npm scripts sync:shared / check:shared / test:plan in package.json, and the re-exports in src/data/types.ts and src/data/index.ts (export the plan types and the mealplan functions and data; avoid name clashes with src/data/format.ts).

Steps:
1. Read src/data/catalogue.ts, src/data/dishes.ts (parseQty, diet tags, covers/fridge matching, diagramParts), src/data/types.ts, src/data/format.ts, src/data/index.ts and supabase/functions/_shared/types.ts.
2. Build the pantry (every ingredient name used by two or more catalogue dishes, plus obvious singletons; aliases; realistic metric packs and keeps; flags; per-unit conversions) and the generator that writes src/data/mealplan/dishes.ts. The generator prints coverage: the share of non-staple ingredient mentions mapped to a real pantry item, the names that fell back to one-off items, and dishes that lost a diet claim. Aim for at least 95% of non-staple mentions mapped.
3. Implement the planner exactly as spec section 4. The exported names are fixed: other agents will code against them.
4. Tests in scripts/mealplan.test.mjs (node:test, importing the synced copy at supabase/functions/_shared/mealplan/index.ts): determinism; every slot filled; out days; leftovers links with cookOnceEatTwice; diets (Vegetarian, Vegan, Gluten-free, Halal) and avoid respected; no fresh item used past its keeps; shopping maths (have + buy >= need, packs minimal within the 10% rule, leftovers = have + buy - need); fridge-first (a fridge of eggs, rice and spinach gets used; known stock lowers what is bought compared with an empty fridge); at least one shop item reused across two or more entries in a 5-dinner plan; swapOptions/applySwap, moveOptions/applyMove, skipEntry, markDone, shoppedStock + addStock + useStock keep the plan consistent, and the stock after cooking everything matches plan.leftovers within rounding; a second plan built from the first plan's leftover stock uses at least one of them; 7 days with lunch and dinner under 200 ms; samplePlan works for any start day.
5. Realism check: print samplePlan for start day 2026-12-14 (dishes per day, shopping lines with amounts, cupboard, fromFridge, leftovers, note) and read it like a home cook. Nothing absurd: no 9 bags of spinach, no 0 g lines, no fish on day 5, no full pack of herbs bought for a garnish when the plan could reuse it. Tune pantry data or weights until it reads like a sensible week. Put this printed sample in notes_for_next.

Checks to run and report: npm run typecheck, npm run lint, npm run test:plan, npm run check:shared, node scripts/gen-plan-dishes.mjs (coverage numbers).
In notes_for_next also give the exact exported API (function signatures) and anything the app and backend agents must know.`

const E_PROMPT = `${COMMON}

Your task: the clickable prototype boards for the plan feature (spec section 8; screens as in spec section 6). You do NOT touch the repo at all.
You own: /home/user/moms-kitchen/design/prototype/{PlanSetup,Plan,PlanMeal,Shopping,PlanSample}.dc.html (new), edits to Week.dc.html, Main.dc.html, Supporter.dc.html, Fridge.dc.html and Map.dc.html in that folder, and canvas.json (board entries).

Steps:
1. Read /home/user/moms-kitchen/design/DESIGN.md, canvas.json, Map.dc.html, and Week.dc.html, Fridge.dc.html, Supporter.dc.html, Main.dc.html and Cook.dc.html in full. New boards copy their exact structure: doctype, <script src="./support.js">, <x-dc> with <helmet> (same font link and base styles), one 390px-wide root div with the double-rule header, the tab bar where tab screens have it, and the closing <script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":390,"height":H}}'> block with a Component class (renderVals may return {} for static boards). Navigation is plain <a href="Other.dc.html">.
2. Make the five new boards with realistic content from one consistent sample: Mon to Fri dinners for 2 from a fridge of eggs, rice, spinach, chicken thighs, green onions and lime; real dish names from /home/user/moms-kitchen/src/data/catalogue.ts that share ingredients; a believable shopping list with metric packs grouped by aisle; the cupboard line; already-in-the-fridge rows; "Left after this plan" lines. Every button and row links to the board it leads to (Cook it -> Cook.dc.html, See the shopping list -> Shopping.dc.html, I've done the shopping -> Plan.dc.html, Become a supporter -> Supporter.dc.html, and so on).
3. Update Week (plan section and entry points), Main (the "From your plan" row), Supporter (plans lead the comparison; primary after chipping in from a plan), Fridge (amount text on items from the shop) and Map (the new screens, when each shows, every button and where it goes; keep the Map's existing style and extend its height as needed).
4. canvas.json: add the five boards at y=0, x=7990, 8460, 8930, 9400, 9870, w=390, h = each board's real content height, titles "18 Plan my days", "19 Your plan", "20 A planned meal", "21 Shopping list", "22 Sample plan (free)", is_interactive true. Update h for any board whose height you changed (and its $preview height). Keep the JSON valid and every other entry unchanged.
5. Look at every new and changed board: render each .dc.html in Playwright at 390 wide (the markup is plain HTML with inline styles; support.js comes from the host, so its absence locally is fine) and read the screenshots. Check that nothing is cut off at the bottom, text fits, each board has one primary button, no nested cards, design tokens only, and the voice rules hold.

Do not publish anything. Report the boards you made and changed, their heights, and anything that differs from the spec.`

const C_PROMPT = (core) => `${COMMON}

Your task: the app side (spec section 6): state, hooks, the API contract, the mock, the Supabase client call, the four plan screens, and the integration into Week, Decide, Cook, Fridge and Supporter (and About if needed).
The planner core is done. Its author's report:
---
${core}
---
You own: everything under src/, but do not rewrite src/data/mealplan/** (you may fix a real bug there; if you do, run npm run sync:shared and npm run test:plan and say so). Do not edit supabase/ (another agent is building the plan edge function right now: the request body is PlanInput, the function name is 'plan', the response is MealPlan, and a free user gets the error code 'supporter_only').

Steps:
1. Read the existing screens and kit before writing: src/app/(tabs)/week.tsx, index.tsx, fridge.tsx, src/app/cook.tsx, dish.tsx, supporter.tsx, src/state/store.tsx, hooks.ts, src/data/api.ts, mockApi.ts, supabaseApi.ts, index.ts and src/ui/*. Reuse the kit (Screen, BackLink, H1, H2, Body, Small, Note, Card, CardRow, NavRow, Tag, Chip, Segmented, Stepper, Switch, PrimaryButton, SecondaryButton, TextLink, Busy, ManualCopy, copyText). Match how existing screens handle loading, errors (TroubleBody / errorMessage), live regions and accessibility.
2. Implement the state slice and hooks, the Api method in all three places, then the screens and integrations.
3. Checks to run and report: npm run typecheck, npm run lint, npm run export:web, npm run test:plan.
4. Walk the flow in a browser: serve the web export (dist/) with a small static server that falls back to index.html, open it at 390x844 in Playwright with empty storage (first run shows the welcome screens; get through them), then: Week -> sample plan -> Become a supporter -> Chip in -> Plan my days (defaults) -> the plan -> a meal -> Swap one -> Move one -> back -> shopping list -> tick two lines -> I've done the shopping -> Fridge tab shows amounts -> Decide tab shows "From your plan" -> open it -> Cook it -> I made it -> lands on the plan with that entry cooked -> Week shows the plan with statuses. Also try "Lunch and dinner" with "Cook once, eat twice", and reload the page mid-plan to confirm the plan and amounts survive. Zero console errors. Save screenshots (deviceScaleFactor 2) to docs/screens/plan-*.png (setup, plan, meal, shop, shop-done, week, decide, fridge, sample) and LOOK at each one; fix anything cut off, crowded, misaligned, off-voice or against the design rules before you finish.
In notes_for_next say exactly how to reach each plan screen in the demo, and list known gaps.`

const D_PROMPT = (core) => `${COMMON}

Your task: the backend (spec section 7), except the sync script and tests, which exist already.
The planner core is done. Its author's report:
---
${core}
---
You own: supabase/** except supabase/functions/_shared/mealplan/** (generated by npm run sync:shared from src/data/mealplan; never hand-edit it), and docs/BACKEND.md. Do not edit src/ (another agent is building the app right now; it calls the 'plan' function with PlanInput as the body, expects MealPlan back, and expects error code 'supporter_only' for free users). If the core needs a change for the backend, describe it in your report.

Steps:
1. Read docs/BACKEND.md, supabase/config.toml, every file in supabase/functions/_shared/, the decide/, fridge/ and restaurants/ functions (patterns for validation, limits, refunds, askJson and errors), and all three migrations.
2. Build supabase/functions/plan/ (index.ts + deno.json), the config.toml entry, the migration supabase/migrations/20261216000001_meal_plans.sql (plan counter functions, the 30-day supporter restaurant cap, grants in the existing style), the limits.ts helpers, the restaurants function change for the monthly cap, additions to the _shared/types.ts mirror if needed, and the shims in _shared/app-typecheck-shims.d.ts if the app's typecheck needs them. Call Claude only through the existing askJson in _shared/ai.ts (it already uses the official @anthropic-ai/sdk). Keep the model as it is.
3. Validate input as strictly as the other functions do; supporter only; counters taken before any paid call; refunds by the same rule as decide; the catalogue fallback when the model fails or the spend ceiling is reached; never log fridge contents or names.
4. Check the SQL for real: run all four migrations in PGlite (npm package @electric-sql/pglite, installed in a scratch directory under /tmp/claude-0/s/460687106854/scratchpad, not in the repo) with stubs for what Supabase provides (schema auth with auth.users(id uuid primary key) and auth.uid(), roles anon, authenticated and service_role), then call take_meal_plan / refund_meal_plan and the restaurant lookup function enough times to see the daily and 30-day caps refuse at the right count. If PGlite cannot run something Supabase-specific, stub it and say so.
5. Update docs/BACKEND.md as spec section 7 says (plan function, limits, cost per plan, restaurant monthly cap, changing the model).

Checks to run and report: npm run typecheck (it also type-checks supabase/ through the shims), npm run lint, npm run check:shared, the PGlite run.`

const R1_PROMPT = `${COMMON}

Your task: review only (read and run; do not edit any file). Find real defects in the planner core and the app side of the plan feature: src/data/mealplan/**, scripts/gen-plan-dishes.mjs, scripts/sync-shared.mjs, scripts/mealplan.test.mjs, src/state/**, src/data/{api,mockApi,supabaseApi,index,types}.ts, src/app/plan/**, and the plan parts of src/app/(tabs)/*, src/app/cook.tsx and src/app/supporter.tsx.
Look for: wrong maths in amounts, packs or leftovers; freshness or diet rules not enforced; a flow that dead-ends or loses state (after a reload mid-plan, does revive() bring back the plan and the stock?); stock going negative or never going down; the fridge list and the stock drifting apart; swaps, moves or skips leaving the plan inconsistent; cooking a planned meal not marking it, or logging it twice; a free user reaching a supporter action; spec mismatches; design rules broken (more than one primary button in a state, nested cards, kickers, off-token colours, copy with exclamation marks or em dashes); accessibility gaps (missing roles, labels or checked state).
Run things to confirm: npm run test:plan, and a quick node script (in the scratchpad) calling makePlan on the synced copy with edge inputs: Vegan with an avoid list; 7 days lunch and dinner; cook once, eat twice; every night out but one; an empty fridge; a huge stock; a fridge that names items with odd wording.
Report only findings you confirmed, each with file, line, severity (high: wrong result or broken flow; medium: a noticeable problem; low: minor but real), what goes wrong and when, and the fix. No style preferences.`

const R2_PROMPT = `${COMMON}

Your task: review only (read and run; do not edit any file). Find real defects in the backend side of the plan feature: supabase/functions/plan/**, supabase/functions/_shared/** (limits.ts, ai.ts, validate.ts, types.ts, and the generated mealplan copy), supabase/functions/restaurants/**, supabase/migrations/20261216000001_meal_plans.sql, supabase/config.toml, scripts/sync-shared.mjs and docs/BACKEND.md.
Look for: any way a free user or an anonymous caller gets a plan; input that is not validated or clamped (sizes, ids, amounts, dates); ways to make paid model calls without being counted, or to be counted without being served; refund logic that can be abused; non-atomic counters or rolling-window maths that lets one more through; the restaurant monthly cap missing a path (cache hits should stay free; paid lookups always counted); grants that expose a SECURITY DEFINER function to anon or authenticated; logging of personal data; the model's answer trusted without checks (unknown pantry ids, absurd quantities, diet claims, prompt injection through fridge text); the catalogue fallback; the generated copy drifting from src/data/mealplan (run npm run check:shared); docs that state something the code does not do; cost numbers that are wrong for claude-haiku-5-5 ($0.10 input / $0.50 output per million tokens). Re-run the migrations in PGlite yourself if that helps confirm something (scratch directory under /tmp/claude-0/s/460687106854/scratchpad).
Report only findings you confirmed, each with file, line, severity, what goes wrong and when, and the fix.`

const FIX_PROMPT = (findings) => `${COMMON}

Your task: fix confirmed review findings. You may edit any file in the repo these fixes need (regenerate the backend copy with npm run sync:shared whenever src/data/mealplan changes).
Findings from two reviewers:
${JSON.stringify(findings, null, 1)}

For each finding, first confirm it by reading the code (and running it where possible). If it is wrong, mark it refuted and say why. If it is real, fix the root cause, not the symptom, and add a test when the planner core is involved. Then run npm run typecheck, npm run lint, npm run test:plan, npm run check:shared and npm run export:web, and report each result. Report every finding's outcome.`

const F_PROMPT = `${COMMON}

Your task: the website demo and the final end-to-end check.
You own: website/index.html, scripts/build-website.mjs (only if the build needs a fix), docs/website-shots/** and docs/screens/plan-flow-*.png. You may fix small app bugs the walkthrough exposes (say exactly what you changed), then re-run the checks.

Steps:
1. Read website/index.html in full. Update the landing page: the plans section (#plans) leads the supporter plan with "Plan my days" (shop once for three to seven days; what is left starts the next plan; free users can see a sample); the questions section gains one or two honest answers (does it cost anything extra: no; what if I don't use everything: it stays in your fridge list with amounts, and the next plan starts with it); and add a new section between the fridge and potluck sections, "Shop once for the week", with a hand-drawn-looking ink SVG in the page's existing style showing five days with threads of shared ingredients running across them (for example spinach on Mon and Wed, rice on Mon and Thu, cilantro on Tue and Fri, and an arrow from what is left to "your next plan"). Give the SVG a proper <title>, and make it work in light and dark (the page uses light-dark() tokens and data-theme). Keep the claude:search meta and the description accurate (mention plans). Same voice and design rules as the app.
2. npm run build:website. It must succeed.
3. Verify the built site the way the earlier pass did: serve dist-website/ so the page lives under a sub-path (for example http://127.0.0.1:<port>/_f/abc123/ maps to dist-website/), open it in Playwright at 1280x900 and 390x844, in light and dark (prefers-color-scheme and data-theme), read every screenshot, zero console errors. Then use "Start the demo over" and drive the embedded app in the phone frame through the whole plan flow: Week -> sample plan -> Become a supporter -> Chip in -> Plan my days -> the plan -> shopping list -> I've done the shopping -> Fridge shows amounts -> Decide shows "From your plan" -> the meal -> Cook it -> I made it -> the plan shows it cooked -> Week shows the plan. Save screenshots (deviceScaleFactor 2) to docs/website-shots/plan-*.png and the in-frame flow to docs/screens/plan-flow-*.png, and look at each.
4. Final checks to run and report: npm run typecheck, npm run lint, npm run test:plan, npm run check:shared, npm run build:website.
In the report, list every screenshot path with one line on what it shows, and anything that looked wrong that you could not fix.`

const brief = (r) => (r ? `${r.summary}\n\nNotes:\n${r.notes_for_next}\n\nFiles: ${r.files.join(', ')}\nGaps: ${r.gaps.join(' | ') || 'none'}` : 'unavailable')

phase('Core and prototype')
const protoP = agent(E_PROMPT, { label: 'prototype: plan boards', phase: 'Core and prototype', schema: REPORT })
const core = await agent(A_PROMPT, { label: 'planner core', phase: 'Core and prototype', schema: REPORT })
if (!core) {
  const proto = await protoP
  return { error: 'planner core agent failed; nothing else was started', proto }
}
log(`Planner core done: ${core.checks.filter((c) => c.passed).length}/${core.checks.length} checks passed`)

phase('App and backend')
const [app, backend] = await parallel([
  () => agent(C_PROMPT(brief(core)), { label: 'app: state + screens', phase: 'App and backend', schema: REPORT }),
  () => agent(D_PROMPT(brief(core)), { label: 'backend: plan function + limits', phase: 'App and backend', schema: REPORT }),
])
const proto = await protoP
log(`App ${app ? 'done' : 'FAILED'}, backend ${backend ? 'done' : 'FAILED'}, prototype ${proto ? 'done' : 'FAILED'}`)

phase('Review')
const reviews = await parallel([
  () => agent(R1_PROMPT, { label: 'review: planner + app', phase: 'Review', schema: FINDINGS }),
  () => agent(R2_PROMPT, { label: 'review: backend + security', phase: 'Review', schema: FINDINGS }),
])
const findings = reviews.filter(Boolean).flatMap((r, i) => r.findings.map((f) => ({ ...f, reviewer: i === 0 ? 'planner+app' : 'backend' })))
log(`${findings.length} findings (${findings.filter((f) => f.severity === 'high').length} high)`)

phase('Fix')
const fixed = findings.length
  ? await agent(FIX_PROMPT(findings), { label: 'fix findings', phase: 'Fix', schema: FIX_REPORT })
  : null

phase('Website and verify')
const site = await agent(F_PROMPT, { label: 'website + end-to-end', phase: 'Website and verify', schema: REPORT })

return { core, proto, app, backend, findings, fixed, site }
