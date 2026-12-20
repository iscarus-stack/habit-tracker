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
