-- ============================================================
--  GOOGLE CALENDAR SYNC — database setup
--
--  WHAT TO DO WITH THIS FILE:
--    In your Supabase project, open  SQL Editor  (left sidebar),
--    click  New query , paste ALL of this in, press  Run .
--
--  SAFE TO RUN AGAIN at any time. Expect "Success".
--
--  WHAT IT ADDS, IN PLAIN ENGLISH:
--    Three small tables that ONLY the server-side function
--    (google-calendar) uses. Your web page is not allowed to
--    read or write any of them.
--
--    1. calendar_credentials — one row per person: Google's
--       long-lived "refresh token" (the key that lets the function
--       keep your calendar in sync without asking again) plus
--       which Google account it belongs to. Locked away so the
--       browser can never see it.
--    2. calendar_oauth_states — short-lived one-time tickets that
--       protect the "allow access" handshake (so nobody can wire
--       THEIR Google account to YOUR app).
--    3. habit_calendar_events — the memory of which Google
--       Calendar event belongs to which habit. This is how an
--       edited habit UPDATES its event instead of making a
--       duplicate, and a deleted habit REMOVES its event.
--
--  SECURITY MODEL (same idea as the habits table):
--    Row Level Security is ON, with NO rules for browser users —
--    so signed-in visitors get nothing. The function uses the
--    server's own service role, which bypasses RLS — but only
--    after Postgres grants it permission (the "grants" below).
-- ============================================================

-- ---------- 1. The Google connection (server-only) ----------
create table if not exists public.calendar_credentials (
  user_id         uuid primary key default auth.uid(),
  provider        text not null default 'google',
  refresh_token   text not null,
  calendar_email  text,
  needs_reconnect boolean not null default false,
  connected_at    timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

alter table public.calendar_credentials enable row level security;

-- Take away every browser permission; hand them to the server role.
revoke all on table public.calendar_credentials from anon, authenticated;
grant select, insert, update, delete on table public.calendar_credentials to service_role;

-- ---------- 2. One-time handshake tickets (server-only) ----------
create table if not exists public.calendar_oauth_states (
  state       text primary key,
  user_id     uuid not null,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null
);

alter table public.calendar_oauth_states enable row level security;
revoke all on table public.calendar_oauth_states from anon, authenticated;
grant select, insert, delete on table public.calendar_oauth_states to service_role;

-- ---------- 3. Habit <-> Google event map (server-only) ----------
create table if not exists public.habit_calendar_events (
  habit_id   bigint primary key references public.habits(id) on delete cascade,
  user_id    uuid not null default auth.uid(),
  provider   text not null default 'google',
  event_id   text not null,
  signature  text,
  synced_at  timestamptz not null default now()
);

alter table public.habit_calendar_events enable row level security;
revoke all on table public.habit_calendar_events from anon, authenticated;
grant select, insert, update, delete on table public.habit_calendar_events to service_role;

-- Done. Nothing in your existing tables (habits, user_settings,
-- push_subscriptions) is touched.
