# DESIGN BRIEF — HabitNow-inspired redesign (DRAFT v0)

> Status: draft with sensible defaults based on HabitNow's real format.
> Confirm or override the five open questions at the bottom — from
> your phone via DEVLOG.md, with Gemini's help, or at the resume
> session. Everything else is decided.
>
> **Status, Dec 19: BUILT.** The full redesign shipped: bottom
> tab bar, categories, per-habit colors, daily/weekly/monthly
> schedules with optional times, Today's due-filtering, and the
> Stats tab. The open questions below were settled with their
> defaults (light theme, week-of-dots, categories, standalone
> build session) — revisit any of them by asking for a change.

## What we're building

A redesign of the app's SURFACE in the spirit of HabitNow: same
engines, login, database, and streak logic untouched underneath.
"Colorful enough to catch the eye while still clean enough to easily
identify the information."

## Layout

- **Bottom tab bar, four tabs:** Today | Habits | Calendar | Stats
- **Today:** this day's habits to tick, the date at top, streak
  highlights.
- **Habits:** full list grouped by category. Each row: a color dot,
  the habit name, a **week-of-dots** (7 little circles showing this
  week), and the streak.
- **Calendar:** a month grid with dots on days where habits were
  completed; tap a day to see what was done.
- **Stats:** totals, best streaks, per-habit completion bars.
  (Absorbs the old "weekly insights" backlog idea.)

## New data (one SQL Editor run — the pattern you already know)

- Habits gain: `category` (default "General"), `schedule`
  (daily/weekly/monthly, default daily), and `time_of_day`
  (optional).
- The "add habit" form gains small fields for these.

## Tier-1 calendar feature (ships with the redesign, zero setup)

- Habits with a time get a one-tap **"Add to Google Calendar"**
  link. Full automatic sync (Edge Function + OAuth) remains backlog
  item 3 and reuses the notifications machinery.

## Theme

Keep the light theme; "colorful" comes from per-habit colors picked
from a fixed palette.

## Open questions — answer any time (defaults in parentheses)

1. Bottom tabs: yes (yes) / no?
2. Theme: light (light) / dark?
3. Week-of-dots rows: yes (yes) / no?
4. Categories: yes (yes) / no?
5. First build session: redesign alone (alone) / redesign + Stats?

## Out of scope (unchanged): widgets, timers, OS alarms, native app.
