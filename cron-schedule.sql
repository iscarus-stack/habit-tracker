-- ============================================================
--  THE DAILY KNOCKER — runs the reminder function every 15 min.
--
--  Paste this into: Supabase → SQL Editor → New query → Run.
--  IMPORTANT: first replace  <PASTE-SERVICE-KEY-HERE>  with
--  your Secret key (dashboard → Settings → API Keys → the
--  "sb_secret_..." or "service_role" value).
--
--  That key stays inside your database's scheduler — it never
--  goes in any file, the app, or the repo.
-- ============================================================

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Replace any previous version of the schedule, then set it.
select cron.unschedule('habit-reminders')
where exists (select 1 from cron.job where jobname = 'habit-reminders');

select cron.schedule(
  'habit-reminders',
  '*/15 * * * *',
  $$
  select net.http_post(
    url := 'https://zlldlylbwnrzfbvunzho.supabase.co/functions/v1/send-habit-reminders',
    headers := '{"Content-Type": "application/json", "Authorization": "Bearer <PASTE-SERVICE-KEY-HERE>"}'::jsonb
  );
  $$
);
