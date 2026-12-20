# Habit Tracker — the Project Brain 🧠

> This file is the meeting point between three teammates: **you** (the
> human and decision-maker), **Gemini** (the free planner), and
> **OpenCode** (the builder). Point every AI at this file instead of
> re-explaining the project — that one habit is the biggest credit
> saver there is.

## Current status (updated 2026-12-19)

- **App is LIVE:** https://iscarus-stack.github.io/habit-tracker/
- **Cloud mode works:** Supabase email+password login, `habits` table,
  Row Level Security (only the owner can read/write their rows),
  permissions granted. Same habits on PC and phone.
- **PWA:** installable as a real phone app (`manifest.json` + `sw.js` +
  three `icon-*.png` files).
- **Offline mode:** PIN + browser storage, still works from the local
  file. `step1-offline-backup.html` is the very first version, kept
  for nostalgia.
- **Guides:** `SETUP.md` = full setup walkthrough. `README.md` = repo intro.
- **Schedule:** `habit-tracker-schedule.ics` = the project calendar
  (imported to Google Calendar; personal file — no need to upload).
- **Calendar sync (outbound): LIVE-VERIFIED (Dec 19, 2026).** Timed
  habits become recurring 30-minute Google Calendar events and follow
  the app's edits/deletes. One-time setup done (Google Cloud project
  + `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` secrets + `google-calendar`
  Edge Function + `calendar-sync-setup.sql`); guide in
  `CALENDAR-SYNC-GUIDE.md`.
- **Calendar sync (inbound) — queue #2: LIVE-VERIFIED (Dec 19, 2026).**
  The owner's Google Calendar events now show inside the app's Calendar
  tab: colored bars on the month grid (owner confirmed live), and
  tapping a day lists that day's habits completed plus its Google
  events (time, place, and a small "habit" tag on events the app itself
  created). Same connection, same `calendar.events` permission — no
  Google Cloud, SQL or secret changes: the Edge Function gained a
  read-only `events` action and `index.html` gained the Calendar-tab
  view.
- **Desktop context tracker (queue #3): LIVE-VERIFIED (Dec 20, 2026).**
  Built & tested Dec 19; the owner installed it and confirmed it works.
  A hidden Python background script (`desktop-tracker/context_tracker.py`)
  notes the program in front of you and — via a small extension for
  Chrome and Opera — the website's domain (metadata only: app names +
  domains; never window titles, paths, content, keys or screenshots).
  It pauses when you're idle and writes a private diary on the PC:
  Obsidian-friendly daily notes (`daily\YYYY-MM-DD.md`; only the marked
  auto block is rewritten, your own notes are never touched) plus a raw
  JSONL log in `C:\Users\<you>\HabitContext`. No cloud, no app changes;
  the habit tracker app itself does not read this diary (it stays
  local-only by the owner's choice). Guide: `desktop-tracker/README.md`.
- **Adaptive engine, lite (queue #4): LIVE-VERIFIED (Dec 20, 2026).**
  Built & tested Dec 20; owner uploaded `index.html` and the live Stats
  tab shows the new "💡 Suggestions for you" section (starter card
  confirmed while the account had 0 ticks; real suggestion cards appear
  as tick history builds). Owner chose "go light": habit history only —
  the desktop diary is not read or uploaded. The Stats tab has a "💡
  Suggestions for you" section: 1–4 plain-English cards computed from
  your own tick history (weekday power day / soft spot; one habit that
  keeps slipping on a weekday; a daily habit that might fit better as
  weekly or monthly; a habit that cooled off after a strong run; and,
  when there's room, a "Great start" or "most reliable habit" note).
  With very little history it shows a friendly "Tick habits for a few
  days…" line. Only `index.html` changed (no cloud, SQL, Settings or
  Edge Function changes); works in cloud and offline mode. **Next up:
  queue #5 — Maestro orchestration** (needs Node.js; plan with the
  owner first).

## Architecture in one paragraph

A single-file app (`index.html`) written in plain HTML, CSS, and
JavaScript — no frameworks, no build tools. Two swappable "engines"
decide where data lives: a **local engine** (browser storage + PIN
lock) and a **cloud engine** (Supabase database + real login). Each
habit stores its tick-mark calendar in a `days` column (one entry per
day, like `{"2026-12-18": true}`). Hosting is GitHub Pages (free,
auto-deploys on every commit). The Supabase library loads from a CDN.

## Backlog — priority order (do ONE per working session)

1. **HabitNow-inspired redesign — ✅ COMPLETE (Dec 18–19).**
   Bottom tab bar (Today / Habits / Calendar / Stats), the
   floating ＋ button, categories with grouped catalog, per-habit
   colors, daily/weekly/monthly schedules with an optional time,
   Today's due-filtering, and the Stats tab (totals, longest
   streak ever, 30-day completion bars). Database columns came
   from the Dec 19 upgrade migration. Sliced-in early pieces
   (week-of-dots, chips, calendar view) shipped Dec 18.
2. **Daily reminder notifications — ✅ COMPLETE (Dec 19).**
   Closed-app push, end to end: ⚙ Settings (reminder time, cloud-
   synced), 🔔 per-device registration, VAPID keys generated
   locally on Windows, the `send-habit-reminders` Edge Function
   (deployed from the dashboard editor), and a pg_cron scheduler
   firing every 15 minutes. Buzz confirmed on two devices.
   Hard-won lessons worth remembering: function names must match
   to the letter (the dashboard invents defaults — always paste
   the name); database grants are needed even for the service
   role; page-level notifications don't work on Android — go
   through the service worker.
3. **Google Calendar integration — both directions.** Outbound:
   the app pushes schedule and notes to YOUR Google calendar.
   Inbound: your Google Calendar events display inside the app's
   Calendar view. Both need the same one-time Google Cloud setup +
   an "allow access" OAuth handshake, with the refresh token stored
   in an Edge Function (secret-keeping lesson #3). Design call:
   scheduled habits as real events vs one tidy daily summary note.
   **Tier-1 shipped Dec 19:** one-tap "📅 Add to Google Calendar"
   links on habits with a time — zero setup, no OAuth. **Outbound
   automatic sync shipped & live-verified Dec 19** ("calendar synced"):
   Edge Function `google-calendar` runs the OAuth handshake (secrets in
   the dashboard, refresh token in a server-only table, one-time state
   ticket, own login check because "Verify JWT" is off), and keeps
   one recurring 30-minute event per timed habit in step with the app
   (create / update / delete, 404 = recreated, `invalid_grant` =
   Reconnect). The scope (`calendar.events`) is already the one
   inbound will reuse. Lessons: Google External/Testing apps expire
   their refresh token after ~7 days — Reconnect is one tap and
   never duplicates events; the service role needs an explicit table
   grant even on `habits` (hit live: "permission denied for table
   habits" until `grant select on table public.habits to service_role`).
   **Inbound LIVE-VERIFIED Dec 19, 2026 (owner confirmed colored event
   bars on days in the live Calendar tab):** the same `google-calendar`
   function gained a
   read-only `events` action (Google `events.list`, one month at a
   time, recurring events expanded, up to 4 pages, window capped at 62
   days) and the app's Calendar tab draws the owner's Google events as
   colored bars on the grid, with a tapped-day detail panel (habits
   completed + events with time, place, and a "habit" tag for
   app-created events), a ↻ Refresh button and friendly Reconnect /
   Connect / error messages. Cache clears after connect, disconnect and
   whenever outbound sync changes something. No new consent, no SQL,
   no secrets — only `edge-function-google-calendar.js` and `index.html`
   changed. Tested offline: 54 function tests (21 inbound + 33
   existing) + browser walkthrough with a fake backend.
4. **Optional daily-PIN privacy overlay — ✅ COMPLETE (Dec 19).**
   The day-one wish, built as the full-circle brick: a per-device
   4-digit PIN asked once per day in cloud mode, layered over the
   real login. Enable/disable in ⚙ Settings; the header's 🔒 Lock
   gates anytime; "Forgot your PIN?" simply turns the privacy
   screen off (the account login remains the true lock).
5. **Desktop context tracker** (original plan's Phase 2) — Python
   background script + Chromium extension. The biggest item; needs
   the PC and installs. Log metadata only, never content.
   **Built & tested Dec 19, 2026; LIVE-VERIFIED Dec 20, 2026** (owner
   installed it and confirmed it works). Lives in `desktop-tracker/`
   (guide: `desktop-tracker/README.md`):
   `context_tracker.py` (standard-library Python, runs hidden via
   `Start Tracker.bat`; `Autostart ON.bat` starts it at sign-in) samples
   the foreground program every second and receives ONLY website domains
   from the extension over a local-only door (`127.0.0.1:8766`). A
   Manifest V3 extension (`desktop-tracker/extension/`, loaded unpacked
   in Chrome and Opera) reports the active tab's domain on tab/window
   events and a 30 s heartbeat (`{browser, focused, domain, at}`; no
   titles, paths, or content). Idle time (default 5 min) is paused and
   given back; slices are checkpointed every 30 s and split at midnight.
   Private output in `C:\Users\<you>\HabitContext`: `raw\YYYY-MM-DD.jsonl`
   (fields: start, end, seconds, app, name, domain) and Obsidian-friendly
   `daily\YYYY-MM-DD.md` (totals table + timeline inside
   `habit-context:auto` markers; owner's own Notes are never touched).
   Tested: 32 Python unit tests + 14 real-Windows integration checks
   (live foreground sampling, domain attribution through the HTTP door,
   Start/Stop/Autostart bats, single-instance guard) + 13 extension tests
   in Deno; live-confirmed by the owner Dec 20, 2026. The diary is
   local-only — the cloud app does not read it.
6. **Adaptive engine** (original plan's Phase 4) — depends on #5's
   data, or a lighter version on top of #1's Stats tab.
   **Lite version (queue #4): LIVE-VERIFIED Dec 20, 2026** (owner
   uploaded `index.html`; live Stats tab shows the new Suggestions
   section — starter card confirmed with 0 ticks, pattern cards grow as
   tick history builds). Owner chose "go
   light": habit history only (no desktop diary, no cloud/SQL/Settings
   changes, only `index.html`). Adds a "💡 Suggestions for you" section
   to the Stats tab with up to 4 plain-English cards from pure functions
   (`buildInsights(habits, today)`; engine block fenced by
   `ADAPTIVE-ENGINE-START/END` markers): weekday power day / soft spot,
   a habit that slips on one weekday, a daily habit that might fit
   better as weekly/monthly, a habit that cooled off after a strong run,
   and (when there's room) "Great start" / "most reliable habit". Tested
   with 18 Deno engine tests + browser checks in cloud & offline mode.
   The fuller version with the local desktop diary (e.g. "you plan to
   study at 6pm, but that's when YouTube wins") remains a future option
   and would need a deliberate, owner-approved import of the PC diary.
7. **Someday:** rebuild in React/Next.js; an AI coach via a Supabase
   Edge Function holding a *secret* key (mirror-image of the
   publishable-key lesson).
8. **Maestro orchestration (post-trip, tooling):** set up the
   open-source Maestro multi-agent orchestrator — free Gemini as the
   planner, OpenCode as the builder — to automate the manual PLAN.md
   loop below. One dedicated session; needs Node.js installed first.
   Adopt when the backlog has parallel-sized work (e.g., the
   desktop-tracker phase), not for one-file edits. Re-check the
   project's README for current install steps when the time comes.

## How to delegate (the rules that save credits)

- **Planning, brainstorming, "what should we build next," questions
  about how something works** → ask **Gemini** (free). Paste this file
  plus your idea.
- **Building and changing code** → **OpenCode**, in a **fresh
  session**, one backlog item at a time. Fresh sessions are cheaper
  than long ones — a long chat history burns credits on re-reading.
- **Never paste old chat history into a new session.** Say "read
  PLAN.md" instead. Files are the memory; chat is disposable.
- **Later:** the loop above can be automated with Maestro (a
  multi-agent orchestrator). Learn it only after running the manual
  version a few times yourself — see backlog item 7.
- **Tiny edits** (a color, a label): do it free from any phone at
  github.com → `index.html` → pencil icon → commit → live in ~1 min.

## Handoff prompts — copy/paste as needed

**To Gemini (planning, free):**
> Here is PLAN.md from my habit-tracker project:
> [paste this file]
> Help me plan backlog item [N]. Ask me clarifying questions, then
> give an updated Backlog section plus a short step-by-step build
> plan I can hand to my coding agent. Do not write the final code.

**To OpenCode (building, uses credits):**
> Open the habit-tracker folder in C:\Users\danie\Desktop\OpenCode
> projects and read PLAN.md and index.html first. I'm a beginner —
> explain everything in plain English. Build backlog item [N] from
> PLAN.md. Test it in the browser before handing it back, and update
> PLAN.md's status section when done.

**To any fresh OpenCode session (resume):**
> Open the habit-tracker folder in C:\Users\danie\Desktop\OpenCode
> projects. Read PLAN.md, SETUP.md, and index.html first. Status and
> next steps are in PLAN.md. I'm a beginner — plain English please.

## Credit routing (from the original plan, still correct)

- Building features: the workhorse model (GLM-5.3 built this app).
- Quick questions / small explanations: the cheapest fast model.
- Planning: Gemini, which costs nothing.
