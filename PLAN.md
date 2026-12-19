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
- **Calendar sync (outbound):** code is built and offline-tested
  (`edge-function-google-calendar.js` + `calendar-sync-setup.sql` +
  the Google Calendar card in ⚙ Settings). It goes live once the
  owner does the one-time Google Cloud + Supabase setup in
  `CALENDAR-SYNC-GUIDE.md` (Parts A–D) and commits the new files.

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
   automatic sync built Dec 19** (awaiting the owner's one-time setup
   + live check — see `CALENDAR-SYNC-GUIDE.md`): Edge Function
   `google-calendar` runs the OAuth handshake (secrets in the
   dashboard, refresh token in a server-only table, one-time state
   ticket, own login check because "Verify JWT" is off), and keeps
   one recurring 30-minute event per timed habit in step with the app
   (create / update / delete, 404 = recreated, `invalid_grant` =
   Reconnect). The scope (`calendar.events`) is already the one
   inbound will reuse. Lesson: Google External/Testing apps expire
   their refresh token after ~7 days — Reconnect is one tap and
   never duplicates events.
4. **Optional daily-PIN privacy overlay — ✅ COMPLETE (Dec 19).**
   The day-one wish, built as the full-circle brick: a per-device
   4-digit PIN asked once per day in cloud mode, layered over the
   real login. Enable/disable in ⚙ Settings; the header's 🔒 Lock
   gates anytime; "Forgot your PIN?" simply turns the privacy
   screen off (the account login remains the true lock).
5. **Desktop context tracker** (original plan's Phase 2) — Python
   background script + Chromium extension. The biggest item; needs
   the PC and installs. Log metadata only, never content.
6. **Adaptive engine** (original plan's Phase 4) — depends on #5's
   data, or a lighter version on top of #1's Stats tab.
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
