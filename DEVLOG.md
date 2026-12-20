# DEVLOG.md — the owner's notebook

Write wishes, changes, or approvals here (from your phone is fine).
Every AI working on this project reads this file first.

## How to use it
- **A wish or idea:** add a line under **Wishes** (for example
  `- [ ] Make the calendar week start on Monday`). Anything written here
  can reorder the queue in `PROJECT_NOTES.md`.
- **Approval when working without chat:** write exactly `APPROVED: step N`
  under **Approved** (N = the queue number in `PROJECT_NOTES.md`).
- Keep it short. **Never write passwords, keys, or tokens in this file.**

## Approved (repo-only sessions)
(nothing yet)

## Wishes
(nothing yet)

## Log (newest first)

### 2026-12-20 — ✅ Queue #4 DONE & LIVE-VERIFIED: Suggestions section is live in your Stats tab
- The owner uploaded `index.html` and the live Stats tab now shows the
  new **"💡 Suggestions for you"** section — heading + "Tick habits for
  a few days and personal suggestions will show up here." starter card,
  above the habit cards (confirmed by screenshot). Your account had 1
  habit with 0 ticks, so the starter card is the expected first state:
  a *"🚀 Great start on "finish habit tracker"…"* card appears after 2
  ticks in the first days, and weekday / schedule / cooled-off
  suggestions show up once a few weeks of ticks exist.
- Queue #4 ticked in `PROJECT_NOTES.md` — items #1–#4 are all live.
- **Next up: queue #5 — Maestro orchestration** (install Node.js, set
  up the open-source Maestro multi-agent orchestrator — free Gemini as
  planner, OpenCode as builder — run one real task, document it). Not
  planned with you yet: needs a short chat about what one real task to
  automate and the go-ahead to install Node.js on the PC. Remember
  `DEVLOG.md` wishes can reorder the queue at any time.
- Optional later: the fuller adaptive engine that also reads your
  local desktop diary (e.g. "you plan to study at 6pm, but that's when
  YouTube wins") — would need a deliberate import from
  `C:\Users\danie\HabitContext`, which stays private on your PC for now.
- Housekeeping: upload the updated `PLAN.md`, `PROJECT_NOTES.md`,
  `DEVLOG.md` to GitHub when convenient.

### 2026-12-20 — 🛠️ Queue #4 built: Adaptive engine (lite) — suggestions in your Stats tab (waiting for your upload)
- You chose **"go light"** → it uses **only your habit history** (no
  desktop diary, no new setup, no Supabase or Google changes). Works on
  phone and PC, cloud and offline.
- The 📊 **Stats** tab now has a **💡 Suggestions for you** section
  between the three number cards and your habit cards — up to 4
  plain-English cards, for example:
  - *"Tuesdays are your power day — you tick 81% of habits due then,
    compared with 50% on Saturdays — your soft spot."*
  - *'"Morning run" keeps slipping on Saturdays — you ticked 0 of 8
    saturdays lately, but 47 of 47 on other days (100%).'*
  - *'Maybe make "Read" weekly? — you've ticked it about once a week
    lately (3 of 28 days).'* (a suggestion only — apply it yourself
    with ✎ Edit; it never changes anything on its own)
  - *'"Meditate" has cooled off — no ticks in the last 7 days after 21
    in the three weeks before.'*
  - *'Great start on …'* / *'"…" is your most reliable habit.'*
  With very little history it shows a friendly "Tick habits for a few
  days…" line instead.
- **Tested offline:** 18 engine tests (fake calendars) + browser checks
  in cloud and offline mode (cards render, habit names stay safe plain
  text, ticking on Today updates the cards, empty states fine, other
  tabs untouched).
- **What you need to do (1 thing):** GitHub → replace **`index.html`**
  with the updated copy on your PC → **Commit changes** → wait about a
  minute. (Nothing to change in Supabase, Google Cloud or Settings.
  Optional: upload the updated `PLAN.md`, `PROJECT_NOTES.md`,
  `DEVLOG.md`.)
- **Live check:** refresh the live app → 📊 **Stats** tab → between the
  three number cards and your habit cards you should see **"💡
  Suggestions for you"** with 1–4 suggestion cards (or the friendly
  "Tick habits for a few days…" line if your account has very little
  tick history yet). Once it works, queue #4 can be ticked — next up is
  #5 (Maestro orchestration, needs Node.js installed).

### 2026-12-20 — ✅ Queue #3 DONE & LIVE-VERIFIED: Desktop context tracker works
- The owner installed the tracker (`Start Tracker.bat`) and the **Habit
  Context Bridge** extension in Chrome and Opera, and confirmed it works
  live ("it works"). Queue #3 ticked in `PROJECT_NOTES.md` — queues #1,
  #2 and #3 are all live now.
- Your private diary stays in `C:\Users\danie\HabitContext\` (open it as
  an Obsidian vault; `daily\<date>.md` notes + `raw\` log). Nothing is
  uploaded anywhere.
- **Next up: queue #4 — Adaptive engine (lite first).** The Stats tab's
  insights grow into personal suggestions like "you skip this habit
  after 9pm" or "you're most consistent on Tuesdays". Needs a short
  planning chat first: which suggestions you want, and whether it should
  use only your habit history (works on phone + PC) or also the local
  desktop diary from #3 (that diary lives only on the PC — using it in
  the cloud app would need a deliberate import step, which is your call
  because you asked for it to stay private on your PC).
- Housekeeping: upload `PLAN.md`, `PROJECT_NOTES.md`, `DEVLOG.md`, and
  the `desktop-tracker/` folder (`README.md`, `context_tracker.py`, the
  `.bat` helpers, `extension\` without private/runtime files) to GitHub
  when convenient so the repo copies match.

### 2026-12-19 — 🛠️ Queue #3 built: Desktop context tracker (waiting for your install)
- Your answers: **Chrome + Opera**, a **private file on your PC**, and
  **Obsidian** for educational notes → all built that way. No cloud, no
  changes to the habit-tracker app itself.
- New folder **`desktop-tracker/`** with:
  - a small hidden **Python tracker** (`Start Tracker.bat` / `Stop
    Tracker.bat` / `Autostart ON.bat` / `Autostart OFF.bat`) that notes
    which program is in front and, for Chrome/Opera, which website
    **domain** (only the name, like `github.com`). It **never** records
    window titles, full addresses, page content, what you type, or
    screenshots. After 5 idle minutes it pauses and doesn't count the
    break.
  - a tiny **Habit Context Bridge** extension for Chrome and Opera
    (`desktop-tracker/extension/`) that only tells the tracker on your
    PC the current site's name (through `127.0.0.1`, never the internet).
  - your private diary in **`C:\Users\danie\HabitContext\`**:
    Obsidian-friendly daily notes (`daily\2026-12-19.md` — totals table
    + timeline, plus a free **Notes** area that is never overwritten) and
    a raw one-line log (`raw\`). Open that folder as an Obsidian vault to
    use it.
- **Tested offline:** 32 Python unit tests + 14 real-Windows integration
  checks (live foreground sampling, domain attribution, Start/Stop bats,
  single-instance guard, Autostart ON/OFF) + 13 extension tests — all
  pass.
- **Your one-time setup (~5 min) — full steps in `desktop-tracker/README.md`:**
  1. Double-click **`Start Tracker.bat`** in `desktop-tracker` (it runs
     hidden; first run creates `config.json` + `HabitContext` folder).
  2. **Chrome:** `chrome://extensions` → Developer mode ON → **Load
     unpacked** → pick `desktop-tracker\extension`.
  3. **Opera:** `opera://extensions` → Developer mode ON → **Load
     unpacked** → same `extension` folder.
  4. Optional: double-click **`Autostart ON.bat`** so it starts with
     Windows.
  - Upload the `desktop-tracker` folder to GitHub when convenient
    (skip `config.json`, `tracker.log`, `tracker.pid` if they exist).
- **Live check:** click the **Habit Context Bridge** icon in Chrome →
  popup says "✓ Connected — your PC tracker is running." Browse a site
  or two (say github.com) for a minute or two, then open
  `C:\Users\danie\HabitContext\daily\<today's date>.md` → under *Where
  the time went* you should see `github.com (Chrome)` and `Chrome` with
  time, plus a timeline. Once it works, queue #3 can be ticked — next up
  is #4 (adaptive engine, lite).

### 2026-12-19 — ✅ Queue #2 DONE & LIVE-VERIFIED: Calendar sync, inbound is live
- Uploaded `index.html`, cleared the Supabase code editor completely,
  pasted the updated `edge-function-google-calendar.js` and deployed —
  the live app's 📅 **Calendar tab now shows your Google Calendar
  events as colored bars on the right days** (owner confirmed).
- Queue #2 ticked in `PROJECT_NOTES.md`; outbound + inbound Google
  Calendar sync are both live.
- **Next up: queue #3 — Desktop context tracker** (Windows Python
  background script + Chromium extension; metadata only — app names
  and website domains, never content). It's the biggest item and needs
  a short planning chat before building: decide exactly what to record,
  where it's stored, and whether it shows up in the app.

### 2026-12-19 — 🛠️ Queue #2 built: Calendar sync, inbound (waiting for your upload)
- The app's 📅 **Calendar** tab now shows your **Google Calendar events**,
  using the same Google connection as outbound sync — **no new Google
  screens, no SQL, no secrets**. Each day with events gets small
  colored bars on the grid, and tapping any day shows that day's habits
  completed + its Google events (time, place, and a tiny "habit" tag on
  events the app itself created). Includes a ↻ Refresh button and
  plain-English Reconnect / Connect / error messages.
- **Tested offline:** 54 function tests pass (21 new inbound + 33
  existing outbound) and a full browser walkthrough with a fake
  backend (events, month navigation, refresh, error + retry, reconnect,
  connect/disconnect, outbound changes, offline mode).
- **What you need to do (2 things):**
  1. **GitHub:** replace `index.html` with the updated copy on your PC.
  2. **Supabase:** Edge Functions → `google-calendar` → select all in
     the code editor → paste the updated `edge-function-google-calendar.js`
     → click **Deploy updates**. (If you forget this one, the Calendar
     tab will tell you — it can't see the new action until you do.)
  Optional: upload the updated notes (`PLAN.md`, `PROJECT_NOTES.md`,
  `DEVLOG.md`, `CALENDAR-SYNC-GUIDE.md`, `README.md`).
- **Live check:** wait ~1 minute after uploading `index.html`, refresh
  the live app → 📅 **Calendar** tab → tap a day that has something on
  your Google Calendar → you should see those events listed under the
  month grid (and colored bars on their days). Once it works, queue #2
  can be ticked — next up is #3 (Desktop context tracker).

### 2026-12-19 — ✅ Queue #1 DONE: Google Calendar sync (outbound) is live
- Connected Google Calendar, granted the server role read access to
  `habits`, and synced — habits with a time are now recurring events in
  Google Calendar. Queue #1 ticked in `PROJECT_NOTES.md`.
- **Next up: queue #2 — Calendar sync, inbound.** Show the owner's Google
  Calendar events inside the app's Calendar view. Same Google connection
  and permission (`calendar.events`), so NO new Google Cloud screens or
  consent — just an updated `google-calendar` function (re-paste + Deploy
  updates in Supabase) and an updated `index.html`.

### 2026-12-19 — Live fix: "permission denied for table habits"
- Google connection worked; the first sync hit "permission denied for
  table habits" because the server role had no read grant on `habits`
  (same grants lesson as the reminders build).
- Fix: run `grant select on table public.habits to service_role;` in the
  Supabase SQL Editor — now included in `calendar-sync-setup.sql` (section 4)
  so re-running that file covers it too.

### 2026-12-19 — Calendar sync, outbound: code built, waiting for your setup
- Built the automatic Google Calendar sync for habits that have a time:
  each becomes one recurring 30-minute event in the habit's color, and
  follows every add / edit / delete / time change you make in the app.
- New files: `edge-function-google-calendar.js`, `calendar-sync-setup.sql`,
  `CALENDAR-SYNC-GUIDE.md`; updated: `index.html` (⚙ Settings now has a
  Google Calendar card), `PLAN.md`, `PROJECT_NOTES.md`.
- Tested offline: 33 function tests + browser walkthrough with a fake
  backend. The real Google connection goes live when you follow
  `CALENDAR-SYNC-GUIDE.md` (Parts A–D) and commit the files.
- Note: in Google's free "Testing" mode the connection asks to be renewed
  about once a week (one tap on Reconnect). Nothing is lost or duplicated.
