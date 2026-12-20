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
history preserved · **automatic Google Calendar sync, outbound
(live-verified: "calendar synced")** — timed habits become recurring
30-minute events in the owner's Google Calendar · **automatic Google
Calendar sync, inbound (live-verified Dec 19, 2026: colored event bars
on days in the live Calendar tab)** — the owner's Google Calendar events
show inside the app's Calendar tab.

## CALENDAR SYNC, OUTBOUND — HOW IT'S BUILT (for inbound #2 and beyond)
- `calendar-sync-setup.sql` — 3 server-only tables (`calendar_credentials`,
  `calendar_oauth_states`, `habit_calendar_events`; RLS on, no browser
  policies, grants only to `service_role`), plus section 4:
  `grant select on table public.habits to service_role;`.
- `edge-function-google-calendar.js` — Edge Function `google-calendar`
  (POST actions `status | connect-url | sync | disconnect` + GET OAuth
  callback; manual user-JWT check because "Verify JWT" is OFF for it;
  secrets `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`; optional `APP_URL`,
  `GOOGLE_REDIRECT_URI`). Offline-tested with Deno: 33 tests (fake DB +
  fake Google) all pass. Deployed from the dashboard editor — to change
  it, re-paste the file and click **Deploy updates**.
- `index.html` — section N + ⚙ Settings card + `?calendar=connected|error`
  return handling; quiet sync after habit add/edit/delete and on app open;
  ticking does not sync. Browser-tested with a mocked backend.
- `CALENDAR-SYNC-GUIDE.md` — owner's setup guide (Parts A–D) +
  troubleshooting + architecture.
Gotchas worth remembering (learned live):
- Function must be named EXACTLY `google-calendar`; its Authorized redirect
  URI is `https://<ref>.supabase.co/functions/v1/google-calendar`. The
  OAuth client lives in the owner's Google Cloud project "Habit Tracker"
  (External / Testing, owner added as test user).
- **Grants:** the service role needs an explicit grant on EVERY table the
  function reads/writes, even `habits` — missing it gave "permission
  denied for table habits". Already granted: habits (select),
  user_settings (select), calendar_credentials, calendar_oauth_states,
  habit_calendar_events. New tables need their own `grant ... to
  service_role`.
- **Secrets:** saved in Supabase → Edge Functions → Secrets ("Custom
  secrets": GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, VAPID_*). If a
  function can't see a freshly saved secret, click **Deploy updates** /
  re-save the secret.
- A transient **504** can appear in the function logs right while a new
  deploy is booting; the health-check GET should answer 200 text
  ("Habit Tracker Google Calendar endpoint is running.") once warm.
- Google External/Testing apps expire refresh tokens after ~7 days — the
  app handles `invalid_grant` by showing Reconnect (keeps the habit↔event
  map, so reconnect never duplicates events). Optional escape hatch:
  Audience → Publish app (if Google allows it).
- Disconnect keeps `habit_calendar_events` on purpose (reconnect reuses
  the same events); revoking the token happens at Google + row deleted.
- Scope requested is `calendar.events` + `openid` + `userinfo.email`;
  inbound sync (#2) reuses the same OAuth connection and needs NO new
  Google Cloud setup or consent — `calendar.events` already allows
  listing/reading events on the primary calendar (`events.list`).

## CALENDAR SYNC, INBOUND — HOW IT'S BUILT (for later items)
Status: **DONE & LIVE-VERIFIED Dec 19, 2026.** The owner uploaded the
updated `index.html`, re-pasted the function into Supabase and deployed
it, and confirmed the live app shows colored event bars on the right
days in the Calendar tab. (Deployment gotcha seen live: the dashboard
code editor must be emptied completely before pasting — leftover old
code gave "Expression expected … }" from the bundler; clear the box,
paste the whole file, check line 1 is the `// ====` comment, then
Deploy updates.)
- **No SQL, no Google Cloud, no secret changes.** Inbound reuses the
  same `calendar_credentials` row, the same OAuth connection and the
  same `calendar.events` scope. Only 2 functional files changed: the
  Edge Function and `index.html` (plus docs).
- `edge-function-google-calendar.js` — new POST action `events` (same
  login check + CORS as the others). Body: `{ action:"events",
  timeMin, timeMax, timezone }`. It swaps the stored refresh token for
  a fresh access token (same `freshAccessToken`), then calls Google
  `events.list` on `primary` with: `timeMin`/`timeMax` (RFC3339 UTC;
  bad/missing input falls back; window capped at 62 days),
  `singleEvents=true` (recurring events arrive as single occurrences),
  `orderBy=startTime`, `timeZone=<resolved zone>`, `showDeleted=false`,
  `maxResults=250`, `fields=nextPageToken,items(id,status,summary,
  start,end,location,colorId,extendedProperties)`. Follows
  `nextPageToken` up to 4 pages (1,000 events; `truncated:true` if more
  remain). Read-only — never writes at Google. Pure helpers:
  `normalizeGoogleEvent(item)` (null for cancelled/malformed;
  untitled → "(No title)"; all-day keeps `start.date`/`end.date` —
  Google's end date is exclusive; timed keeps Google's `dateTime` text
  verbatim; `fromApp:true` when `extendedProperties.private.
  habitTrackerHabitId` is set) and `eventWindow(body, now)`. Answers
  `{ ok:true, events:[{id,title,start,end,allDay,location,colorId,
  fromApp}], count, truncated, timeMin, timeMax, timezone, email }`.
  Error shapes match `sync`: `{ok:false, not_connected}`,
  `{needs_reconnect:true}` (invalid_grant → sets `needs_reconnect` in
  the DB), `{setup_needed:true}`, or `{ok:false, message}` carrying
  Google's reason. Offline-tested with Deno: 21 new tests (fake DB +
  fake Google) + the original 33 outbound tests = 54 pass.
- `index.html` — section N holds the inbound state/functions:
  `GOOGLE_EVENT_COLORS` (Google colorId 1–11 → hex; default
  `#039be5`), `googleEventsCache` (Map keyed "YYYY-MM"),
  `loadGoogleEvents(key)`, `requestGoogleEventsIfNeeded()`,
  `refreshGoogleEvents()`, `invalidateGoogleEvents()`,
  `googleEventsState()` (modes: checking / unavailable / not_connected /
  reconnect / loading / error / ready), `googleEventsByDay()`,
  `googleEventDayKeys()`, `googleEventTimeLabel()`,
  `buildGoogleEventRow()`. Section J's `renderCalendar()` draws each
  day as a `<button>` with up to 3 colored `.cal-evbar`s (+ "+N"), keeps
  the green habit dot, updates `#calHint`, and renders `#calDetail`
  (selected day: "Habits completed" chips + "Google Calendar" section
  listing that day's events with time, 📍 location, and a "habit" tag
  for `fromApp` events). Selected day defaults to today in the current
  month, otherwise the 1st (`resetCalSelectedDay`). Fetch only happens
  when the Calendar tab renders, if `googleEventsUsable()` (cloud +
  connected + not needs_reconnect), the month isn't cached/loading/
  failed. A failed load shows "⚠️ …" + "↻ Try again" and does NOT
  auto-retry — keep the `googleEventsErrorKey === key` guard in
  `requestGoogleEventsIfNeeded` (without it, browser testing hit an
  endless request loop). "Unknown action." (old deployed function) is
  translated into "re-paste edge-function-google-calendar.js … Deploy
  updates". Cache is invalidated on connect/reconnect return,
  disconnect, and whenever outbound sync reports created/updated/
  removed > 0; the Calendar view re-renders after the status check
  resolves (handles tapping Calendar before it finishes). Offline/local
  mode is unchanged (no Google section, no fetches).
- Browser-tested with a mocked backend (fake Supabase + fake function):
  monthly load (timed, all-day, multi-day across months, 5-event day →
  3 bars + "+2", colors, location, "habit" tag), day taps, month
  navigation + cache, Refresh, loading, error + Try again (no retry
  loop), old-function hint, expired token → Reconnect, Connect/
  Disconnect, outbound create/delete invalidating the calendar cache,
  tick-habit detail, early Calendar tap during status check, offline
  local mode.
- To change the function: re-paste the file into the Supabase dashboard
  editor for `google-calendar` → **Deploy updates**. No SQL run needed.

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
- [x] 1. CALENDAR SYNC, OUTBOUND — DONE & LIVE-VERIFIED Dec 19, 2026
      (Google connected, timed habits synced; see notes above).
- [x] 2. CALENDAR SYNC, INBOUND — DONE & LIVE-VERIFIED Dec 19, 2026
      (owner uploaded + deployed; live check confirmed: colored event
      bars on days in the Calendar tab; see section above).
- [ ] 3. DESKTOP CONTEXT TRACKER — Windows Python background script
      + Chromium extension; metadata only (app names, domains),
      never content. NEXT UP (needs planning with the owner first —
      see note below the queue items).
      NOTE for the next session: before building, settle with the
      owner in plain English what gets tracked, where the data lives
      (local file vs cloud), whether it needs a dashboard/Stats-tab
      display, and how it starts with Windows. Python `py` (3.15) is
      already installed on this PC; git/deno/node are NOT on PATH
      (deno is only in temp tools).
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
