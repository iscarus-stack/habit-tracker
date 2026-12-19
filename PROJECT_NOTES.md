# PROJECT_NOTES.md — HANDOFF BRIEF FOR THE NEXT AI DEVELOPER

You (an AI agent) are continuing development of a working, deployed
habit-tracking app. The owner approves remotely, from wherever they
are. Read this file + PLAN.md + SETUP.md before touching any code.

## THE APP
- Live: https://iscarus-stack.github.io/habit-tracker/
- Repo: github.com/iscarus-stack/habit-tracker (GitHub Pages: every
  commit deploys in ~1 minute)
- The whole app is one heavily-commented file: `index.html` (vanilla
  HTML/CSS/JS — it is written to be read).
- Two storage "engines" behind one shared interface: LOCAL (browser
  localStorage + offline PIN) and CLOUD (Supabase: email login, habits
  table, RLS, user_settings, push_subscriptions).
- Supporting cast: `manifest.json` + `sw.js` + icons (PWA install),
  and an Edge Function deployed in Supabase (`edge-function-send-
  reminders.js`) called by a pg_cron schedule every 15 minutes for
  closed-app push reminders.

## DONE (verified Dec 19, 2026)
Cloud login + cross-device sync · closed-app push notifications ·
full mobile redesign (bottom tabs Today/Habits/Calendar/Stats,
categories, per-habit colors, daily/weekly/monthly schedules, Stats
with insights) · privacy PIN lock (once/day per device) · one-tap
add-to-Google-Calendar · forgot-password flow · habit editing with
history preserved.

## BUILT, AWAITING OWNER SETUP (Dec 19, 2026)
**Calendar sync, outbound (queue #1) — code lives in this folder, not yet
live-verified.** Needs the owner's hands on Google Cloud Console + Supabase:
follow `CALENDAR-SYNC-GUIDE.md` Parts A–D, then tick queue #1.
What exists:
- `calendar-sync-setup.sql` — 3 server-only tables (`calendar_credentials`,
  `calendar_oauth_states`, `habit_calendar_events`; RLS on, no browser
  policies, grants only to `service_role`).
- `edge-function-google-calendar.js` — Edge Function `google-calendar`
  (POST actions `status | connect-url | sync | disconnect` + GET OAuth
  callback; manual user-JWT check because "Verify JWT" is OFF for it;
  secrets `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`). Offline-tested with
  Deno: 33 tests (fake DB + fake Google) all pass.
- `index.html` — section N + ⚙ Settings card + `?calendar=connected|error`
  return handling; quiet sync after habit add/edit/delete and on app open;
  ticking does not sync. Browser-tested with a mocked backend (connect,
  sync, edit/add/delete/remove-time, expired→reconnect, disconnect, setup
  states, local/offline mode). Real Google API calls are untested here.
Gotchas worth remembering:
- Function must be named EXACTLY `google-calendar`; its Authorized redirect
  URI is `https://<ref>.supabase.co/functions/v1/google-calendar`.
- Google External/Testing apps expire refresh tokens after ~7 days — the
  app handles `invalid_grant` by showing Reconnect (keeps the habit↔event
  map, so reconnect never duplicates events).
- Disconnect keeps `habit_calendar_events` on purpose (reconnect reuses
  the same events); revoking the token happens at Google + row deleted.
- Scope requested is `calendar.events` + `openid` + `userinfo.email`;
  inbound sync (#2) reuses the same OAuth connection.

## HOW TO WORK HERE (the rules)
1. Read first: PLAN.md (roadmap + lessons), SETUP.md (build story),
   then index.html top-to-bottom before changing it.
2. Plain English always — the owner is a beginner, often on a phone.
3. Test before handing back. No test browser? Keep changes small,
   say so, and have the owner verify live after commit. Never ship
   large untested rewrites.
4. Secrets live in dashboard vaults, never in files. Before
   committing, search the folder for `sb_secret` — expect zero hits
   (a comment in index.html mentions `eyJ` as a key-format example;
   that is fine, it contains no value).
5. One task per session; fresh sessions beat long ones.
6. Auth, RLS, the engines, and sw.js are the load-bearing walls —
   extra care, and the owner's explicit go-ahead, before touching.
7. Changes only matter once committed to the repo. The owner may be
   committing from a phone — keep commits small and few.

## THE QUEUE — take the first unchecked item, in order
- [ ] 1. CALENDAR SYNC, OUTBOUND — CODE BUILT + offline-tested Dec 19
      (see "BUILT, AWAITING OWNER SETUP" above). Remaining: owner does
      CALENDAR-SYNC-GUIDE.md Parts A–D, then one live check; tick this
      once events actually appear in Google Calendar.
- [ ] 2. CALENDAR SYNC, INBOUND — the owner's Google Calendar events
      shown inside the app's Calendar view (same OAuth as #1; the
      `calendar.events` scope already grants read access, so this needs
      no new Google consent — just a new action in the same function).
- [ ] 3. DESKTOP CONTEXT TRACKER — Windows Python background script
      + Chromium extension; metadata only (app names, domains),
      never content.
- [ ] 4. ADAPTIVE ENGINE (lite first) — Stats-tab insights grow into
      suggestions ("you skip this after 9pm").
- [ ] 5. MAESTRO ORCHESTRATION — install Node.js, set up the
      multi-agent orchestrator, run one real task, document it.
- [ ] 6. The owner's DEVLOG.md wishes (create it if absent) may
      reorder this queue at any time — check it every session.

## APPROVAL PROTOCOL
The owner approves in chat with whichever AI is working. If working
repo-only with no chat: the owner writes "APPROVED: step N" into
DEVLOG.md; proceed on seeing it. After each step: commit, then hand
back one live check ("refresh the app, tap X — you should see Y").

## DEEPER CONTEXT
PLAN.md · SETUP.md · CALENDAR-SYNC-GUIDE.md · DEVLOG.md (owner's wishes /
approvals) · DESIGN-BRIEF.md · EXERCISES.md · step1-offline-backup.html
(the original). The code explains itself.
