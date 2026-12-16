-- Mom's Kitchen: the atomic counters and potluck writes the edge functions call.
--
-- Every function here is SECURITY DEFINER with an empty search_path, and EXECUTE is granted to
-- the service role only. The app (anon / authenticated keys) cannot call any of them.

-- ------------------------------------------------------------------ picks

-- Count one pick, or refuse. Free plan: at most p_cap on p_day (the caller's local day);
-- supporters: at most p_supporter_cap, a generous limit the app never shows, so one account
-- cannot use up the whole project's daily budget.
-- The local day comes from the client, so a second guard stops clock tricks: no more than
-- twice the cap across the day before, that day and the day after.
-- Returns { "allowed": bool, "picks": int (today, after this call), "plan": text }.
create function public.take_pick(p_user uuid, p_day date, p_cap integer, p_supporter_cap integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan    text;
  v_today   integer;
  v_window  integer;
  v_cap     integer;
begin
  select pr.plan into v_plan from public.profiles pr where pr.id = p_user;
  v_plan := coalesce(v_plan, 'free');

  -- One pick at a time per user, so two taps at once cannot both slip under the cap.
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 0));

  v_cap := case when v_plan = 'supporter' then p_supporter_cap else p_cap end;

  select coalesce(sum(u.picks) filter (where u.day = p_day), 0), coalesce(sum(u.picks), 0)
    into v_today, v_window
    from public.usage_daily u
   where u.user_id = p_user and u.day between p_day - 1 and p_day + 1;

  if v_today >= v_cap or v_window >= v_cap * 2 then
    return jsonb_build_object('allowed', false, 'picks', v_today, 'plan', v_plan);
  end if;

  insert into public.usage_daily as u (user_id, day, picks)
  values (p_user, p_day, 1)
  on conflict (user_id, day) do update set picks = u.picks + 1, updated_at = now()
  returning u.picks into v_today;

  return jsonb_build_object('allowed', true, 'picks', v_today, 'plan', v_plan);
end;
$$;

-- Give a pick back when the dish could not be produced after it was counted.
create function public.refund_pick(p_user uuid, p_day date)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.usage_daily
     set picks = greatest(picks - 1, 0), updated_at = now()
   where user_id = p_user and day = p_day;
$$;

-- Count one uncached AI call that is not a pick (recipe, fridge ideas). False when over p_max.
create function public.take_ai_call(p_user uuid, p_day date, p_max integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ok boolean;
begin
  if p_max < 1 then
    return false;
  end if;
  insert into public.usage_daily as u (user_id, day, ai_calls)
  values (p_user, p_day, 1)
  on conflict (user_id, day) do update set ai_calls = u.ai_calls + 1, updated_at = now()
    where u.ai_calls < p_max
  returning true into v_ok;
  return coalesce(v_ok, false);
end;
$$;

-- Count one paid restaurant lookup (supporters). False when over p_max for the day.
create function public.take_restaurant_lookup(p_user uuid, p_day date, p_max integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ok boolean;
begin
  if p_max < 1 then
    return false;
  end if;
  insert into public.usage_daily as u (user_id, day, restaurant_lookups)
  values (p_user, p_day, 1)
  on conflict (user_id, day) do update set restaurant_lookups = u.restaurant_lookups + 1, updated_at = now()
    where u.restaurant_lookups < p_max
  returning true into v_ok;
  return coalesce(v_ok, false);
end;
$$;

-- ------------------------------------------------------------------ the global spend ceiling

-- Reserve p_micro (millionths of a dollar) against today's ceiling BEFORE a paid call is made.
-- False when the reservation would cross the ceiling; nothing is recorded in that case.
create function public.spend_reserve(p_day date, p_micro bigint, p_ceiling bigint, p_kind text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ok boolean;
begin
  if p_micro < 0 or p_micro > p_ceiling then
    return false;
  end if;
  insert into public.spend_daily as s (day, micro_usd, ai_calls, places_calls)
  values (p_day, p_micro, (p_kind = 'ai')::integer, (p_kind = 'places')::integer)
  on conflict (day) do update
    set micro_usd    = s.micro_usd + excluded.micro_usd,
        ai_calls     = s.ai_calls + excluded.ai_calls,
        places_calls = s.places_calls + excluded.places_calls
    where s.micro_usd + excluded.micro_usd <= p_ceiling
  returning true into v_ok;
  return coalesce(v_ok, false);
end;
$$;

-- Correct a reservation once the real cost is known (negative delta refunds).
create function public.spend_adjust(p_day date, p_delta bigint)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.spend_daily set micro_usd = greatest(micro_usd + p_delta, 0) where day = p_day;
$$;

-- ------------------------------------------------------------------ rate limits

-- Count a hit in the current fixed window. True while the bucket is within p_max.
create function public.rate_limit_hit(p_bucket text, p_window_seconds integer, p_max integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_start  timestamptz;
  v_count  integer;
begin
  v_start := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  insert into public.rate_limits as r (bucket, window_start, count)
  values (p_bucket, v_start, 1)
  on conflict (bucket, window_start) do update set count = r.count + 1
  returning r.count into v_count;
  return v_count <= p_max;
end;
$$;

-- ------------------------------------------------------------------ potlucks

-- Create a potluck and its empty slots in one transaction.
-- p_slots: [{ "id": "main-1", "kind": "main" }, ...] in table order.
create function public.create_potluck(
  p_id text, p_host uuid, p_occasion text, p_when text, p_people integer,
  p_diets text[], p_host_name text, p_slots jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.potlucks (id, host_id, occasion, when_text, people, diets, host_name)
  values (p_id, p_host, p_occasion, p_when, p_people, p_diets, p_host_name);

  insert into public.potluck_slots (potluck_id, slot_id, kind, position)
  select p_id, s.value ->> 'id', s.value ->> 'kind', s.ordinality::integer
    from jsonb_array_elements(p_slots) with ordinality as s (value, ordinality);
end;
$$;

-- Claim a slot. Returns 'ok', 'not_found' (no such potluck or slot, or it has expired) or
-- 'slot_taken'. p_token_hash: see potluck_claims.token_hash; may be null.
create function public.claim_potluck_slot(
  p_potluck text, p_slot text, p_name text, p_dish text, p_warning text, p_user uuid, p_token_hash text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1
      from public.potluck_slots s
      join public.potlucks p on p.id = s.potluck_id
     where s.potluck_id = p_potluck and s.slot_id = p_slot and p.expires_at > now()
  ) then
    return 'not_found';
  end if;

  insert into public.potluck_claims (potluck_id, slot_id, name, dish, warning, user_id, token_hash)
  values (p_potluck, p_slot, p_name, p_dish, p_warning, p_user, p_token_hash)
  on conflict (potluck_id, slot_id) do nothing;

  if not found then
    return 'slot_taken';
  end if;
  return 'ok';
end;
$$;

-- Count one uncached suggestion call against a potluck's lifetime allowance, and report who
-- pays for it. Returns the host's user id when the call may go ahead; null when the potluck is
-- gone or expired, has no host any more, or has used its allowance.
create function public.take_potluck_ai(p_potluck text, p_max integer)
returns uuid
language sql
security definer
set search_path = ''
as $$
  update public.potlucks
     set ai_calls = ai_calls + 1
   where id = p_potluck and expires_at > now() and host_id is not null and ai_calls < p_max
  returning host_id;
$$;

-- ------------------------------------------------------------------ cache single flight

-- Mark a cache key as "being produced" for p_seconds. True for the one caller who gets to make
-- the paid call; false for everyone else while the marker is fresh (they wait and re-read the
-- cache). A marker left behind by a crashed call simply times out.
create function public.cache_claim(p_key text, p_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ok boolean;
begin
  insert into public.cache_pending as c (key, until)
  values (p_key, now() + make_interval(secs => p_seconds))
  on conflict (key) do update set until = excluded.until
    where c.until < now()
  returning true into v_ok;
  return coalesce(v_ok, false);
end;
$$;

-- ------------------------------------------------------------------ housekeeping

-- Drop expired cache rows, old counters and expired potlucks. Safe to run any time; the
-- housekeeping migration schedules it hourly with pg_cron.
create function public.purge_expired()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.response_cache where expires_at < now();
  -- Backstop on size: keep the newest 50,000 answers whatever their expiry.
  delete from public.response_cache
   where key in (select c.key from public.response_cache c order by c.created_at desc offset 50000);
  delete from public.cache_pending where until < now() - interval '1 hour';
  -- The longest rate-limit window is one day, so two days is always safe to drop.
  delete from public.rate_limits where window_start < now() - interval '2 days';
  delete from public.usage_daily where day < current_date - 90;
  delete from public.spend_daily where day < current_date - 400;
  -- Slots and claims go with the potluck (on delete cascade).
  delete from public.potlucks where expires_at < now();
$$;

-- ------------------------------------------------------------------ who may call these

revoke execute on function
  public.take_pick(uuid, date, integer, integer),
  public.refund_pick(uuid, date),
  public.take_ai_call(uuid, date, integer),
  public.take_restaurant_lookup(uuid, date, integer),
  public.spend_reserve(date, bigint, bigint, text),
  public.spend_adjust(date, bigint),
  public.rate_limit_hit(text, integer, integer),
  public.create_potluck(text, uuid, text, text, integer, text[], text, jsonb),
  public.claim_potluck_slot(text, text, text, text, text, uuid, text),
  public.take_potluck_ai(text, integer),
  public.cache_claim(text, integer),
  public.purge_expired()
from public, anon, authenticated;

grant execute on function
  public.take_pick(uuid, date, integer, integer),
  public.refund_pick(uuid, date),
  public.take_ai_call(uuid, date, integer),
  public.take_restaurant_lookup(uuid, date, integer),
  public.spend_reserve(date, bigint, bigint, text),
  public.spend_adjust(date, bigint),
  public.rate_limit_hit(text, integer, integer),
  public.create_potluck(text, uuid, text, text, integer, text[], text, jsonb),
  public.claim_potluck_slot(text, text, text, text, text, uuid, text),
  public.take_potluck_ai(text, integer),
  public.cache_claim(text, integer),
  public.purge_expired()
to service_role;
