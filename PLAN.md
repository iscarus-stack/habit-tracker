# Habit Tracker — the Project Brain 🧠

> This file is the meeting point between three teammates: **you** (the
> human and decision-maker), **Gemini** (the free planner), and
> **OpenCode** (the builder). Point every AI at this file instead of
> re-explaining the project — that one habit is the biggest credit
> saver there is.

## Current status (updated 2026-12-18)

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

## Architecture in one paragraph

A single-file app (`index.html`) written in plain HTML, CSS, and
JavaScript — no frameworks, no build tools. Two swappable "engines"
decide where data lives: a **local engine** (browser storage + PIN
lock) and a **cloud engine** (Supabase database + real login). Each
habit stores its tick-mark calendar in a `days` column (one entry per
day, like `{"2026-12-18": true}`). Hosting is GitHub Pages (free,
auto-deploys on every commit). The Supabase library loads from a CDN.

## Backlog — priority order (do ONE per working session)

1. **HabitNow-inspired redesign** — bottom tabs (Today / Habits /
   Calendar / Stats), per-habit colors + week-of-dots rows,
   categories, weekly/monthly habits, habit schedule/time fields.
   Mostly surface work (HTML + CSS); one small database addition
   (same SQL Editor pattern as before). Absorbs the old "weekly
   insights" idea as the Stats tab. Spec: DESIGN-BRIEF.md (draft v0
   written — finalize with answers to its five open questions).
2. **Daily reminder notifications** — closed-app delivery via a
   Supabase Edge Function + web push + a daily schedule.
   **Local tier shipped Dec 18:** the ⚙ Settings screen (reminder
   time, once-per-day nudges while the app is open or installed and
   running, graceful fallback to an in-app banner) plus dormant
   `push` handlers in sw.js — the Edge Function session reuses the
   saved setting and needs no client changes.
3. **Google Calendar integration — both directions.** Outbound:
   the app pushes schedule and notes to YOUR Google calendar.
   Inbound: your Google Calendar events display inside the app's
   Calendar view. Both need the same one-time Google Cloud setup +
   an "allow access" OAuth handshake, with the refresh token stored
   in an Edge Function (secret-keeping lesson #3). Design call:
   scheduled habits as real events vs one tidy daily summary note.
   Quick win available early: one-tap "Add to Google Calendar"
   links — zero setup, no OAuth.
4. **Optional daily-PIN privacy overlay** — the "verify once a day"
   feel from the original vision, layered over the real login.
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
