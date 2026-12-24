# Mom's Kitchen backend

## Which backend

The app's home is **chud.ing/kitchen**, and its server is a Cloudflare Worker in that site's repo:
`src/kitchen/`, a port of the functions below with the same prompts, answers and errors. It is
unlisted while it is being tested. `src/data/siteApi.ts` is the client.

- **Set the key**: `npx wrangler secret put ANTHROPIC_API_KEY` in the site's folder, or Cloudflare
  dashboard, Workers, jackofallweb, Settings, Variables and Secrets. Set a monthly spend limit in
  the Claude Console too.
- **Check it**: <https://chud.ing/api/kitchen/check> says whether a key is set, what has been
  booked today and the ceiling (`KITCHEN_DAILY_USD` in the site's `wrangler.jsonc`, $1).
- **Change the app there**: `npm run build:chud -- <site folder>`, then commit in the site's repo.
- **What differs from Supabase**: no accounts (picks are counted by a random device id), no
  supporter plan, no ranked restaurants; counts live in Cloudflare KV and are approximate; a kept
  answer is not counted as a pick; a potluck's host is whoever holds the token on their device.
- A phone build can use it too: `EXPO_PUBLIC_API_BASE=https://chud.ing/api/kitchen` and
  `EXPO_PUBLIC_SITE_URL=https://chud.ing/kitchen/app`. That has not been tried. The dev server in a
  browser can't: the site answers only its own pages.

The rest of this page is the other backend, Supabase. If a prompt or a rule changes in one, change
it in the other.

## Supabase

This part takes you from nothing to a live Supabase backend; the app uses it when its two
`EXPO_PUBLIC_` variables are set and `EXPO_PUBLIC_API_BASE` is not. Nothing here has been deployed
yet: the code in `supabase/` was written and type-checked, but never run against a real project.

## What is in `supabase/`

| Path | What it is |
| --- | --- |
| `migrations/20261209000001_tables.sql` | Tables and row level security |
| `migrations/20261209000002_functions.sql` | Atomic counters and potluck writes (service role only) |
| `migrations/20261209000003_housekeeping.sql` | Schedules `purge_expired()` hourly with pg_cron |
| `functions/decide` | Pick a dish. Counts one pick |
| `functions/recipe` | Written recipe (Claude) or found recipe (TheMealDB) |
| `functions/restaurants` | Free: maps link. Supporter: Google Places, ranked |
| `functions/fridge` | `op: ideas` and `op: invent` |
| `functions/potluck` | `op: create`, `get`, `claim`, `suggest`, `release`, `remove`, `delete` |
| `functions/usage` | Plan and today's pick count |
| `functions/_shared` | Auth, validation, cache, limits, the Claude call, ranking |
| `config.toml` | Turns the gateway JWT check off per function (each function checks the caller itself) |

## Set-up

You need the [Supabase CLI](https://supabase.com/docs/guides/cli), an Anthropic API key, and
(only once you have supporters) a Google Maps Platform key with **Places API (New)** enabled.

1. **Create the project** at supabase.com. Note the project ref, the project URL and the anon
   (publishable) key from Project Settings, API.

2. **Turn on anonymous sign-ins**: Dashboard, Authentication, Sign In / Providers, "Allow
   anonymous sign-ins". The app has no sign-up screen; every install signs in anonymously.
   Leave the anonymous sign-in rate limit at its default (30 an hour per IP) or lower.
   **Do not enable CAPTCHA yet.** The app calls `signInAnonymously()` with no CAPTCHA token, so
   turning it on would break every sign-in. See "Not built yet" below.

3. **Link and run the migrations** from the repository root:

   ```bash
   supabase login
   supabase link --project-ref <your-project-ref>
   supabase db push
   ```

4. **Set the secrets.** These live on the functions only and never reach the app:

   ```bash
   supabase secrets set ANTHROPIC_API_KEY=<key from platform.claude.com>
   supabase secrets set DAILY_SPEND_CEILING_USD=2
   supabase secrets set RATE_LIMIT_SALT=$(openssl rand -hex 16)   # if unset, the service-role key is the salt
   # Only needed for the supporter restaurant list:
   supabase secrets set GOOGLE_PLACES_API_KEY=<key restricted to Places API (New)>
   ```

   `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and `SUPABASE_ANON_KEY` are provided to functions
   automatically. Optional settings, with their defaults:

   | Secret | Default | Meaning |
   | --- | --- | --- |
   | `DAILY_SPEND_CEILING_USD` | `2` | Whole-project ceiling per UTC day. `0` switches every paid call off |
   | `SUPPORTER_RESERVE_SHARE` | `0.3` | Share of the ceiling only supporters can spend. Free and guest calls stop at the rest |
   | `DAILY_AI_CALLS_PER_USER` | `40` | Uncached recipes and fridge ideas per user per day (a host's guests' suggestions count too) |
   | `DAILY_AI_CALLS_PER_IP` | `60` | Uncached model calls per address per UTC day, across all accounts behind it |
   | `SUPPORTER_DAILY_PICKS` | `50` | Picks a supporter may make in a day. The app shows no limit |
   | `POTLUCK_AI_CALLS` | `40` | Uncached suggestion calls one potluck may ever cause |
   | `DAILY_GUEST_AI_CALLS` | `200` | Uncached suggestion calls across all potlucks per UTC day |
   | `HOURLY_GUEST_CALLS` | `6000` | Guest potluck calls of any kind, whole project, per hour |
   | `TRUSTED_PROXY_HOPS` | `0` | How many entries to skip from the END of `X-Forwarded-For` to reach the caller's address. See step 7 |
   | `DAILY_RESTAURANT_LOOKUPS_PER_USER` | `30` | Paid Places lookups per supporter per day |
   | `PLACES_COST_USD_PER_1000` | `35` | What one Places call is booked at against the ceiling. Check your Google price sheet |
   | `ALLOWED_ORIGINS` | any origin | Comma-separated web origins allowed by CORS, e.g. `https://momskitchen.app` |

5. **Deploy the functions** (all six; `config.toml` is applied):

   ```bash
   supabase functions deploy
   ```

6. **Point the app at it.** Copy `.env.example` to `.env.local` and fill in:

   ```bash
   EXPO_PUBLIC_SUPABASE_URL=https://<your-project-ref>.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon or publishable key>
   ```

   For EAS builds set the same two with `eas env:create`. Restart the dev server after changing
   them. With either one empty the app goes back to the mock.

7. **Check it.** Press Decide in the app, then look at Table Editor: `usage_daily` has a row with
   `picks = 1`, `spend_daily` has today's row, `response_cache` has a `decide.v1` row. The sixth
   pick in a day must answer "That's five picks today".

   **Check the address the rate limits see.** They key on the caller's IP taken from the end of
   `X-Forwarded-For` (the start of that header is whatever the caller sent). Whether the platform
   adds hops of its own after the caller's address has not been verified on a live project, so
   do this once: call `decide` twice from one machine, each time with a different made-up
   `X-Forwarded-For` header, then once from a different network (your phone's data). Then run
   `select bucket, count from public.rate_limits where bucket like 'decide:ip:%';`. You must see
   exactly two buckets: one with count 2 (your machine, both forged headers) and one with count 1.
   One bucket with count 3 means a platform hop sits last: set `TRUSTED_PROXY_HOPS=1` and repeat.
   Three buckets means forged headers still get through: raise it likewise and repeat.

8. **Housekeeping.** The third migration schedules `purge_expired()` every hour with `pg_cron`.
   Confirm it with `select jobname, schedule from cron.job;`. If the migration printed a warning
   that pg_cron is not available, enable it (Dashboard, Database, Extensions) and run:

   ```sql
   select cron.schedule('purge-expired', '17 * * * *', 'select public.purge_expired()');
   ```

To make someone a supporter by hand (until payments exist), find their id under Authentication,
Users, then:

```sql
update public.profiles set plan = 'supporter' where id = '<user id>';
```

## Cost controls

Every one of these is enforced in Postgres, so it holds across function instances, and every
check fails closed: if the database cannot confirm a budget, no paid call is made.

- **No key in the app.** The bundle holds only the project URL and the anon key. Claude and
  Google keys are function secrets.
- **Five picks a day on the free plan.** `take_pick` counts the pick under a per-user lock
  before the cache or the model is touched. A pick is refunded only when nothing was spent on it;
  a paid answer that could not be used (a refusal, a cut-off) still counts. Supporters have a
  hidden cap of 50 a day so one account cannot drain the shared ceiling. The day is the caller's
  local day (`x-local-day`), accepted only within a day of UTC, with a second guard of ten picks
  across three days so changing the phone's clock gains nothing worth having.
- **Global daily ceiling.** Before each paid call its worst-case cost is reserved in
  `spend_daily`. If that would cross `DAILY_SPEND_CEILING_USD` the function answers politely that
  the kitchen is closed until tomorrow, and nothing is spent. After the call the reservation is
  corrected to the real token usage; after a timeout the reservation is kept, because the call
  may have been billed. Free-plan and guest calls stop at 70% of the ceiling, so the rest stays
  open for supporters. Under it sits a per-address daily count of uncached model calls, across
  accounts. Together these are the backstop against anyone minting anonymous users.
- **Cache first.** `response_cache` is keyed by a SHA-256 of the normalized request and shared
  across users: decide 6 hours, written recipes 7 days, TheMealDB lookups 30 days, fridge ideas
  and inventions 24 hours, potluck suggestions 7 days, Places results 24 hours. For decide and
  potluck suggestions, identical requests that arrive together wait for one paid call
  (`cache_claim`) instead of each making their own.
- **Cheap model, small answers.** Claude Haiku 5.5 (`claude-haiku-5-5`, $0.10 in / $0.50 out per
  million tokens), structured JSON output, thinking off, `max_tokens` 500 to 1,500. A pick costs
  well under a tenth of a cent; $2 a day is thousands of uncached calls.
- **Restaurants.** Free plan: a maps search link built from the dish name, no paid call and no
  database write. Supporters: one Places Text Search per (search term, location rounded to two
  decimals, radius) per 24 hours, with a field mask of ten fields. Budget and open-now are applied
  to the cached places (open-now is computed from weekly hours), so changing filters is free.
- **Found recipes are free.** TheMealDB needs no key. Claude is only used when it has no real
  match, or when the diet is one an ingredient list cannot prove (gluten-free, low-carb).
- **Potluck guests have no account**, so they are rate limited per potluck and IP (IPs are stored
  only as salted hashes): 120 reads per 5 minutes, 6 claims and 30 suggestions an hour, with a
  whole-project hourly counter behind that. Each uncached suggestion call is charged to the
  host's daily AI allowance and is capped at 10 per potluck per day, 40 per potluck ever and 200
  across all potlucks per day. Hosts can create 10 potlucks a day.
- **Potlucks can be undone and do not live forever.** A guest can take back their own claim (the
  device keeps a random token; only its hash is stored). The host can clear any spot or delete
  the potluck. Every potluck expires 30 days after it is set up and is then purged.
- **Inputs** are type-checked, stripped of control characters and cut to fixed lengths (fridge:
  40 items of 40 characters; request body: 16 KB) before they reach a prompt, a cache key or SQL.

To see what was spent: `select * from public.spend_daily order by day desc;` (`micro_usd` is
millionths of a dollar).

## Privacy and access

- Users read only their own `profiles`, `usage_daily`, `prefs`, `fridge_items` and `meals_log`
  rows. They cannot write any of them: `prefs`, `fridge_items` and `meals_log` stay read-only
  until sync is built, so a minted anonymous user cannot fill the database through them.
- Potluck tables have no policy for guests. The only way in is the `potluck` function with the
  id from the share link: a readable slug plus 16 random characters (80 bits).
- `response_cache`, `cache_pending`, `spend_daily` and `rate_limits` have row level security on and no policy.
- The SQL functions are `security definer` with an empty `search_path`, executable by the
  service role only.

## Not built yet

- **Payments.** Nothing sets `plan = 'supporter'` except the SQL above. "Chip in" needs a
  purchase flow (RevenueCat or Stripe) and a webhook function that updates `profiles.plan`.
- **Notifications.** Autopilot only stores its two times on the device. There is no push token
  table, no scheduler and no notification library in the app.
- **CAPTCHA on sign-in.** Anyone with the public anon key can mint a new anonymous user (five
  fresh picks each). What limits that today: Supabase's anonymous sign-in rate limit, the
  per-address daily count of model calls, and the spend ceiling with its supporter reserve. The
  proper fix is a Turnstile or hCaptcha step in the app (invisible widget on web, a WebView or
  app attestation on native) that passes `options.captchaToken` to `signInAnonymously()` in
  `src/data/supabaseClient.ts`, and only then enabling CAPTCHA in the dashboard. It needs a
  CAPTCHA site key and a new native dependency, so it was left for the owner to decide.
- **Sync.** `prefs`, `fridge_items` and `meals_log` exist, read-only. When sync ships, grant
  writes together with per-user row caps (or write through an edge function). The app
  still keeps that data on the device only. The same goes for a host's list of potlucks.
- **Accounts.** Identity is anonymous. Reinstalling the app, or clearing site data on web, starts
  a new user with a fresh pick count and the free plan. Linking an email (so a supporter keeps
  their plan) is not built.
- **Location label.** The server does not reverse-geocode (that is a paid call), so the ranked
  list is "near your location".
- **Tests and a real run.** The functions pass TypeScript checks against the app's compiler with
  hand-written stand-ins for the Deno global and the Anthropic SDK. They have not been run under
  Deno or against live Supabase, Anthropic, TheMealDB or Google. Before launch run
  `deno check --config supabase/functions/decide/deno.json supabase/functions/decide/index.ts`
  (and the same for the other five), then `supabase functions serve` and walk through each screen.
