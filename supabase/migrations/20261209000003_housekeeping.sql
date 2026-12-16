-- Mom's Kitchen: run purge_expired() every hour.
--
-- Without it response_cache, rate_limits, usage_daily and expired potlucks grow until the
-- database is full, and a full database makes every budget check fail closed (the app stops).
--
-- pg_cron ships with every Supabase project. If the extension cannot be created here (a
-- database without it, or a role that may not), this migration still succeeds and says so:
-- enable pg_cron under Database, Extensions and run the cron.schedule line by hand.
do $$
begin
  create extension if not exists pg_cron;
  -- Same name on a re-run replaces the job instead of adding a second one.
  perform cron.schedule('purge-expired', '17 * * * *', 'select public.purge_expired()');
exception when others then
  raise warning 'pg_cron is not available (%). Schedule public.purge_expired() by hand.', sqlerrm;
end;
$$;
