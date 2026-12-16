-- Mom's Kitchen: tables and row level security.
--
-- Rules of the house:
--   * A signed-in user (anonymous sign-in included) can read and write only their own rows.
--   * Plan, usage counts, potlucks, the response cache, spend and rate limits are written only
--     by the edge functions (service role). Nothing the app sends can raise a plan or reset a count.
--   * Potluck tables have NO policy for guests. A guest reaches a potluck only through the
--     `potluck` edge function, keyed by the unguessable id in the share link.

-- ------------------------------------------------------------------ profiles

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  plan        text not null default 'free' check (plan in ('free', 'supporter')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;

create policy "profiles: read own" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

-- One profile per auth user, created the moment they sign in for the first time.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------------------ usage

create table public.usage_daily (
  user_id             uuid not null references auth.users (id) on delete cascade,
  day                 date not null,                      -- the user's local day
  picks               integer not null default 0 check (picks >= 0),
  restaurant_lookups  integer not null default 0 check (restaurant_lookups >= 0),
  ai_calls            integer not null default 0 check (ai_calls >= 0),  -- uncached recipes and fridge ideas
  updated_at          timestamptz not null default now(),
  primary key (user_id, day)
);

alter table public.usage_daily enable row level security;
revoke all on public.usage_daily from anon, authenticated;
grant select on public.usage_daily to authenticated;

create policy "usage: read own" on public.usage_daily
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- ------------------------------------------------------------------ the user's own data
-- The app keeps these on the device today; the tables are ready for sync across devices.
-- Until sync is built nobody may write them: an open insert grant would let any freshly minted
-- anonymous user fill the database. When sync ships, grant writes together with per-user row caps.

create table public.prefs (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  data        jsonb not null default '{}'::jsonb check (pg_column_size(data) < 8192),  -- the app's Prefs object
  updated_at  timestamptz not null default now()
);

create table public.fridge_items (
  user_id   uuid not null references auth.users (id) on delete cascade,
  item      text not null check (char_length(item) between 1 and 40),
  added_at  timestamptz not null default now(),
  primary key (user_id, item)
);

create table public.meals_log (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null references auth.users (id) on delete cascade,
  day       date not null,
  meal      text not null check (meal in ('lunch', 'dinner')),
  dish      text not null check (char_length(dish) between 1 and 80),
  how       text not null check (how in ('cooked', 'ate-out')),
  place     text check (place is null or char_length(place) <= 120),
  cost      numeric(8, 2) not null default 0 check (cost >= 0),
  saved     numeric(8, 2) not null default 0 check (saved >= 0),
  at        timestamptz not null default now()
);

create index meals_log_user_day on public.meals_log (user_id, day desc);

alter table public.prefs enable row level security;
alter table public.fridge_items enable row level security;
alter table public.meals_log enable row level security;

revoke all on public.prefs, public.fridge_items, public.meals_log from anon, authenticated;
grant select on public.prefs, public.fridge_items, public.meals_log to authenticated;

create policy "prefs: read own" on public.prefs
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "fridge: read own" on public.fridge_items
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "meals: read own" on public.meals_log
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- ------------------------------------------------------------------ potlucks

create table public.potlucks (
  -- Readable slug plus 16 random characters (80 bits). Whoever holds it can view and claim.
  id          text primary key check (id ~ '^[a-z0-9-]{17,64}$'),
  host_id     uuid references auth.users (id) on delete set null,
  occasion    text not null check (char_length(occasion) between 1 and 80),
  when_text   text not null default '' check (char_length(when_text) <= 60),
  people      integer not null check (people between 4 and 20),
  diets       text[] not null default '{}',
  host_name   text not null default '' check (char_length(host_name) <= 40),
  -- Uncached "Decide for me" model calls made for this potluck, ever. Capped in take_potluck_ai.
  ai_calls    integer not null default 0 check (ai_calls >= 0),
  created_at  timestamptz not null default now(),
  -- A potluck and its guests' names do not live forever: after this the link stops working
  -- and purge_expired() deletes the rows.
  expires_at  timestamptz not null default now() + interval '30 days'
);

create index potlucks_host on public.potlucks (host_id);
create index potlucks_expires on public.potlucks (expires_at);

create table public.potluck_slots (
  potluck_id  text not null references public.potlucks (id) on delete cascade,
  slot_id     text not null check (slot_id ~ '^(main|side|dessert|drinks)-[0-9]{1,2}$'),
  kind        text not null check (kind in ('main', 'side', 'dessert', 'drinks')),
  position    integer not null,
  primary key (potluck_id, slot_id)
);

-- One claim per slot: the primary key is what makes "someone got there first" atomic.
create table public.potluck_claims (
  potluck_id  text not null,
  slot_id     text not null,
  name        text not null check (char_length(name) between 1 and 40),
  dish        text not null check (char_length(dish) between 1 and 80),
  warning     text check (warning is null or char_length(warning) <= 120),
  user_id     uuid references auth.users (id) on delete set null,  -- null for a guest with no account
  -- SHA-256 of a random token the guest's device made up and keeps. Presenting it again is how
  -- a guest with no account takes their own claim back. Null: only the host can remove it.
  token_hash  text check (token_hash is null or token_hash ~ '^[0-9a-f]{64}$'),
  created_at  timestamptz not null default now(),
  primary key (potluck_id, slot_id),
  foreign key (potluck_id, slot_id) references public.potluck_slots (potluck_id, slot_id) on delete cascade
);

alter table public.potlucks enable row level security;
alter table public.potluck_slots enable row level security;
alter table public.potluck_claims enable row level security;

revoke all on public.potlucks, public.potluck_slots, public.potluck_claims from anon, authenticated;
grant select on public.potlucks, public.potluck_slots, public.potluck_claims to authenticated;

-- The host may read their own tables directly. Everyone else goes through the edge function.
create policy "potlucks: host reads own" on public.potlucks
  for select to authenticated
  using ((select auth.uid()) = host_id);

create policy "potluck slots: host reads own" on public.potluck_slots
  for select to authenticated
  using (exists (select 1 from public.potlucks p where p.id = potluck_id and p.host_id = (select auth.uid())));

create policy "potluck claims: host reads own" on public.potluck_claims
  for select to authenticated
  using (exists (select 1 from public.potlucks p where p.id = potluck_id and p.host_id = (select auth.uid())));

-- ------------------------------------------------------------------ server-only tables
-- Row level security is on with no policy at all: only the service role (edge functions) gets in.

-- AI and restaurant responses, keyed by a SHA-256 of the normalized request.
create table public.response_cache (
  key         text primary key check (key ~ '^[0-9a-f]{64}$'),
  kind        text not null,
  body        jsonb not null,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null
);

create index response_cache_expires on public.response_cache (expires_at);

-- What the whole project has spent today (UTC), in millionths of a dollar.
create table public.spend_daily (
  day           date primary key,
  micro_usd     bigint not null default 0 check (micro_usd >= 0),
  ai_calls      integer not null default 0,
  places_calls  integer not null default 0
);

-- Fixed-window counters, e.g. 'potluck:claim:<id>:<ip hash>'.
create table public.rate_limits (
  bucket        text not null,
  window_start  timestamptz not null,
  count         integer not null default 0,
  primary key (bucket, window_start)
);

create index rate_limits_window on public.rate_limits (window_start);

-- "Someone is already producing the answer for this cache key": see cache_claim().
create table public.cache_pending (
  key    text primary key check (key ~ '^[0-9a-f]{64}$'),
  until  timestamptz not null
);

alter table public.response_cache enable row level security;
alter table public.spend_daily enable row level security;
alter table public.rate_limits enable row level security;
alter table public.cache_pending enable row level security;

revoke all on public.response_cache, public.spend_daily, public.rate_limits, public.cache_pending from anon, authenticated;
