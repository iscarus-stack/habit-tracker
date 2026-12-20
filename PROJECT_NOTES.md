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

## DONE (verified Dec 19–20, 2026)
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
show inside the app's Calendar tab · **desktop context tracker
(live-verified Dec 20, 2026: owner installed it and confirmed "it
works")** — `desktop-tracker/`: Windows Python background script +
Chrome/Opera extension + Obsidian-friendly private daily notes on the
PC (`C:\Users\danie\HabitContext`) · **adaptive engine, lite
(live-verified Dec 20, 2026: owner uploaded `index.html` and the live
Stats tab shows the new "💡 Suggestions for you" section)** — personal
suggestion cards built from habit history only (owner chose "go
light"; the desktop diary is not touched).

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

## DESKTOP CONTEXT TRACKER — HOW IT'S BUILT (queue #3, for later items)
Status: **DONE & LIVE-VERIFIED Dec 20, 2026.** Code built & tested
Dec 19; the owner did the one-time install (`desktop-tracker/README.md`)
and confirmed it works live ("it works"). Owner's choices (Dec 19,
2026): **Chrome and Opera** browsers; **private file on the PC**
(no cloud, no app changes); may link it to **Obsidian for educational
notes** → hence Obsidian-friendly daily Markdown notes with a free
"Notes" area. Note: the diary is local-only in
`C:\Users\danie\HabitContext` — the habit tracker app itself does NOT
read it yet (no import/upload path exists; linking it to the cloud app
would need a deliberate decision).
- **Location:** `desktop-tracker/` inside the habit-tracker project
  folder (upload-worthy program files only; runtime/private files are
  listed in `desktop-tracker/.gitignore`: `config.json`, `tracker.log*`,
  `tracker.pid`, `stop.flag`, `__pycache__/`). The private diary lives
  OUTSIDE the project by default: `C:\Users\<you>\HabitContext\`
  (`raw\YYYY-MM-DD.jsonl` + `daily\YYYY-MM-DD.md` + `README.md`).
  Config override `data_dir` can point inside an Obsidian vault.
- **`desktop-tracker/context_tracker.py`** — single file, Python standard
  library only (Python 3.15 on the PC; run hidden via `pyw -3`). Windows
  probes via ctypes: `get_foreground_process()` (GetForegroundWindow →
  pid → QueryFullProcessImageNameW → basename, never window titles),
  `get_idle_seconds()` (GetLastInputInfo + GetTickCount 32-bit wrap),
  `pid_alive()` (OpenProcess + GetExitCodeProcess == STILL_ACTIVE).
  Recorded fields are ONLY `start, end, seconds, app, name, domain`
  (naive local ISO seconds). No window titles, paths, content, keys or
  screenshots anywhere.
- **Extension reports (in memory only):** `ReportStore` keeps the latest
  report per browser kind with `time.monotonic()` timestamps and expires
  it after `fresh_seconds` (150 s default). `resolve_activity()` adds a
  domain only when the foreground process maps to that SAME browser
  kind (`browser_by_process`: chrome.exe→chrome, opera.exe→opera, plus
  edge/brave/vivaldi) and its report is fresh + `focused:true`. Test
  configs can override `browsers` (used to test attribution live).
  `clean_domain()` accepts plain hostnames only (strips `www.`).
- **Local door:** `BridgeServer` (ThreadingHTTPServer) on
  `127.0.0.1:<port>` (default 8766): `GET /ping` → `{ok:true,...}`,
  `POST /report` JSON ≤ 4 KB → `ReportStore.update`. CORS headers +
  OPTIONS handled (extension posts `text/plain` so no preflight).
  **Windows gotcha:** `allow_reuse_address=False` +
  `SO_EXCLUSIVEADDRUSE` in `server_bind()` — with SO_REUSEADDR a second
  process could bind the same port (seen in tests). If the port is busy
  the tracker still runs and logs "browser bridge could not start…".
- **`SegmentTracker`:** tick every `sample_seconds` (1 s).
  idle_seconds ≥ idle threshold → close current at `now - idle_seconds`
  (gives idle time back; zero/negative slices dropped) and pause; ignored
  or unknown foreground (e.g. LockApp.exe) → close at now, pause; same
  key `(app, domain)` → extend and checkpoint every `checkpoint_seconds`
  (30 s: close + reopen so a crash loses ≤ 30 s); different key → close +
  open. `_close()` splits at midnight so raw files only hold their day.
  `finish()` flushes on clean stop. `flush_notes()` rewrites daily notes
  for `dirty_days` (main loop throttles to every 3 s).
- **Obsidian notes:** `build_auto_block()` → "## Where the time went"
  table (biggest first, `format_duration` like `1h 05m`) + "## Timeline"
  with adjacent same-activity slices merged (`merge_segments`, 2 s gap
  tolerance); spans < 3 s skipped in the timeline only; spans < 60 s (or
  same minute) show HH:MM:SS. New note skeleton (`render_new_note`) has
  YAML frontmatter `tags: [habit-context, time-log]`, date title, marker
  block, and a free `## Notes` area. `write_day_note()` only replaces
  text between `<!-- habit-context:auto:start -->` and
  `<!-- habit-context:auto:end -->` (`update_note_text`), preserving
  everything the owner writes; an existing note without markers gets
  the block appended. **Never overwrite owner text outside the markers.**
- **Main loop:** pid file single-instance guard (stale pid ignored via
  liveness check), auto-creates `config.json` (with `_help` text) if
  missing, rotates `tracker.log` > 256 KB, starts bridge, ticks, flushes
  notes, exits cleanly on SIGINT/SIGTERM/SIGBREAK or when
  `desktop-tracker/stop.flag` appears (removes pid + stop flag, closes
  server). `Stop Tracker.bat` writes `stop.flag`, waits ~3 s, force-kills
  only as fallback. `Start Tracker.bat` uses `pyw -3` (falls back to
  pythonw beside `sys.executable`). `Autostart ON.bat` / `OFF.bat` create
  / remove a Startup shortcut named `Habit Context Tracker.lnk` pointing
  at `Start Tracker.bat` (PowerShell WScript.Shell).
- **`desktop-tracker/extension/`** — MV3, name "Habit Context Bridge";
  `permissions: ["tabs","alarms"]`, `host_permissions:
  ["http://127.0.0.1/*"]` ONLY; `background.service_worker =
  background.js` with `"type":"module"`; `action.default_popup =
  popup.html`; icons 16/32/48/128 (white check on indigo). `background.js`
  exports `browserKind`, `domainFromUrl`, `createBridge`; bottom block
  wires real `chrome` only when present (Deno tests import it safely).
  Reports `{browser, focused, domain, at}` (domain only for http/https,
  `www.` stripped, non-web pages → `""`; unfocused → `focused:false,
  domain:""` without even querying tabs). Dedupe on `focused|domain`
  unless `force`; failed POSTs keep `lastKey` so the next event retries.
  `getLastFocused({populate:false, windowTypes:["normal"]})` +
  `tabs.query({active:true, windowId})`. Listeners: tabs onActivated/
  onUpdated/onRemoved, windows onFocusChanged/onRemoved (debounced
  120 ms); alarms heartbeat `periodInMinutes: 0.5` created once; runtime
  onStartup/onInstalled → ensureHeartbeat + forced report; top level
  registers listeners, ensures alarm, sends a forced report.
  `browserKind`: OPR/→opera, Edg/→edge, Vivaldi/→vivaldi,
  navigator.brave→brave, else chrome. `popup.html` + `popup.js` ping
  `http://127.0.0.1:8766/ping` and show Connected / not-running advice.
- **Tests run Dec 19, 2026 (all pass):**
  - Python unit: 32 tests (`ctx-tests/test_tracker.py`, fake clock/PC,
    temp dirs) — domains, config, report freshness + per-browser
    attribution, checkpoints/switching/idle give-back/midnight split/
    ignored windows, note merge + owner-text preservation, HTTP bridge
    (ping/report/bad requests/port busy), Windows probes.
  - Real Windows integration: 14 checks (`ctx-integration/integration.py`,
    temp copies only, never the real data folder) — live foreground
    sampling, extension-style HTTP reports mapped to a browser → domains
    github.com/youtube.com recorded and shown in note totals + timeline,
    unfocused drops domain, Opera report ignored for Chrome process, junk
    domain rejected, clean stop via stop.flag, Start/Stop bats, second
    copy exits, Autostart ON/OFF create/remove the Startup shortcut.
  - Extension: 13 tests in Deno (`ext-tests/ext.test.mjs`, fake chrome +
    fake fetch) — domainFromUrl, browserKind, report payload/dedupe/
    focus/no-window/retry, debounce, heartbeat alarm, manifest + icons,
    privacy scan (code only talks to 127.0.0.1, never reads tab.title/
    content APIs).
  - Gotchas found in testing: (1) passing wall-clock `datetime` into the
    monotonic report store crashed domain lookup — `resolve_activity`
    must use the store's own clock; (2) SO_REUSEADDR allowed two servers
    on one port on Windows → exclusive bind; (3) piping a bat's output
    hangs if it starts a detached hidden process (test harness only).
  - Command-line `--load-extension` / headless Chrome did NOT run the
    extension (branded Chrome restriction) — the supported path is the
    owner loading it unpacked from `chrome://extensions` /
    `opera://extensions`, which is the live check. Headless-free tests
    above cover manifest/logic; real-browser quirks (if any) will show
    in the owner's live check.
- **Live check for the owner:** double-click `Start Tracker.bat`; load
  the `desktop-tracker\extension` folder unpacked in Chrome
  (`chrome://extensions` → Developer mode → Load unpacked) and in Opera
  (`opera://extensions` → Developer mode → Load unpacked); click the
  Habit Context Bridge icon → popup says "✓ Connected — your PC tracker
  is running."; browse a couple of sites for a minute; open
  `C:\Users\danie\HabitContext\daily\<today>.md` → table + timeline show
  the site names (like `github.com (Chrome)`) and the apps with time.
  Optional: `Autostart ON.bat`. To change the Python: edit
  `context_tracker.py`; nothing to re-deploy to any server (it runs
  locally from this folder).

## ADAPTIVE ENGINE, LITE — HOW IT'S BUILT (queue #4, for later items)
Status: **DONE & LIVE-VERIFIED Dec 20, 2026.** Built & tested Dec 20;
the owner uploaded `index.html` and the live Stats tab shows the new
"💡 Suggestions for you" section (the owner's account had 0 ticks at
check time, so the live screenshot showed the friendly "Tick habits
for a few days and personal suggestions will show up here." starter
card; pattern cards grow automatically as tick history builds — no
further uploads needed). **No other file changed** — no SQL, no
Edge Function, no Settings, no new columns, no network calls. Owner
chose "go light": habit history ONLY (the local `HabitContext` desktop
diary is NOT read or uploaded; it stays private on the PC).
- `index.html` only:
  - HTML: new `<div id="statsInsights"></div>` between `#statsSummary`
    and `#statsList` inside `#statsViewTab`; JS ref `statsInsights`.
  - CSS: `#statsInsights`, `.stats-insights-title`, `.insight-card`
    (white card, 4px colored left border set per insight via JS),
    `.insight-icon`, `.insight-empty`.
  - `renderStatsTab()` clears `#statsInsights`, calls `renderInsights()`
    where the old single 90-day weekday line used to be, then draws the
    usual habit cards. `renderInsights()` builds every card with
    `textContent` only (habit names never touch innerHTML — XSS-safe),
    shows the title "💡 Suggestions for you", and a placeholder when
    empty: "Add a habit first — personal suggestions will grow here."
    (no habits) or "Tick habits for a few days and personal suggestions
    will show up here." (e.g. only a single tick so far).
  - Engine block is fenced by comment markers
    `// ---- ADAPTIVE-ENGINE-START ----` / `// ---- ADAPTIVE-ENGINE-END ----`
    just before `longestStreak()`. Tests copy that block verbatim and
    prepend the app's `dayKey()`; keep the markers and keep the block
    free of other app globals/UI code. Pure functions:
    `isDueOn(habit, date)` (past dates honored for weekly:N/monthly:D),
    `dateFromKey`, `atMidnight`, `shiftDays`, `daysBetweenDates`
    (UTC-based whole-date diff, DST-safe), `firstTickDate`,
    `ticksInRange`, `countDue(habit, from, to)` → `{due, done,
    byWeekday[7]}`, `percentText`, `insightCard(icon, accent, lead,
    body)`, `buildInsights(habits, today)` → up to 4 insight objects
    `{icon, accent, lead, body}`. "Today" is excluded from pattern
    windows (only full past days count, so an unticked today isn't a
    miss); each habit's history starts at its first tick so new habits
    aren't blamed for before they existed. A `Set` (`used`) enforces one
    habit-specific suggestion per habit; input habits are never mutated.
  - Insight types (order = priority):
    1. `weekdayInsight` (🗓️ #4f6df5): last 8 full weeks, due-day rates.
       Needs total due ≥ 14. Eligible weekdays have due ≥ 3. If
       best-vs-worst gap ≥ 15 points → "X are your power day" (best rate
       ≥ 60%) or "strongest day" + "…compared with N% on Y — your soft
       spot. A lighter plan for ys might help." If no gap → "You're
       steady across the week". If fewer than 2 eligible weekdays (e.g.
       only weekly habits) → "You're ticking N% of due habits lately —
       keep going…". Else null.
    2. `habitWeakWeekdayInsight` (🎯 #f59e0b): habit with due ≥ 6 and
       overall ≥ 55% where one weekday has due ≥ 2, misses ≥ 2,
       weekday rate ≤ 40%, rest due ≥ 3 and rest-rate gap ≥ 30 points →
       `"Name" keeps slipping on X` with done/due numbers + smaller-day
       suggestion.
    3. `scheduleRightSizeInsight` (📏 #14a3a3): ONLY daily habits,
       first tick ≥ 14 days ago, last 28 full days due ≥ 14, rate ≤ 40%
       and done ≥ 2 → 'Maybe make "Name" weekly?' (per-week ≥ 0.6) or
       "monthly?" (< 0.6); body uses `timesPerWeekText` + "Tap ✎ on the
       habit…". It NEVER changes schedules itself — the owner applies it
       via ✎ Edit.
    4. `cooledOffInsight` (🌱 #f59e0b): first tick ≥ 14 days ago; ticks
       in days [-27..-7] ≥ 5; ticks in last 7 days == 0 (or prior ≥ 8
       and recent ≤ 1) → `"Name" has cooled off` with "no ticks…" /
       "only N tick(s)…" + "A tiny two-minute version today still
       counts."
    5. `positiveInsight` (only when fewer than 3 insights so far):
       (a) 🚀 #2fbf71 'Great start on "Name"' — first tick ≤ 5 days ago
       and ≥ 2 ticks; else (b) 🏆 #2fbf71 "…is your most reliable
       habit" — first tick ≥ 6 days ago, last 30 full days, due ≥ 4
       (weekly habits get ~4 due days a month — threshold was 5 at
       first and weekly habits could never qualify; lowered to 4 after
       tests), rate ≥ 50%.
    Habit-specific candidates run weak → right-size → cooled-off and
    only the first 2 are shown (`habitInsights.slice(0, 2)`); total
    capped at 4 (`slice(0, 4)`). Order is deterministic.
  - Ticking/editing/deleting a habit recomputes suggestions on the next
    Stats render from the fresh `habits` list; no caching. Works the
    same in cloud and offline/local mode (no `cloudOn` checks in the
    engine).
- Tests (Dec 20, 2026, all pass):
  - 18 Deno tests in temp `insights-tests/insights.test.mjs` extract
    the engine block from `index.html` and check: empty/no-tick/single-
    tick → []; weekday pattern wording/rates/ties; steady message;
    new-habit "Great start"; weak-weekday numbers; weekly & monthly
    right-size; weekly-scheduled habits never right-sized; cooled-off
    both variants; most reliable habit; weekly/monthly due-day logic
    (`isDueOn`, `countDue`); weekly-only message (no fake weekday
    pattern); cap of 3 cards / 2 habit insights, determinism, no input
    mutation; odd names/schedules (no NaN/undefined);
    `timesPerWeekText`. Test weekdays/rates use fake calendars relative
    to Sun Dec 20, 2026.
  - Browser (cloud mock + offline local mode, real `index.html` in the
    in-app browser): rich scenario rendered 3 cards (🗓️/🎯/📏) with
    colored borders; gentle scenario rendered 🗓️/🌱/🚀; HTML in a habit
    name displayed as literal text (no `<img>` created, no script ran);
    ticking Meditate on Today updated the cooled-off card ("no ticks…"
    → "only 1 tick…"); empty & one-tick placeholders shown; offline/
    local mode rendered insights too; Today/Habits/Calendar/Settings
    all still switch with zero console errors.
- Owner's live check (after uploading `index.html` to GitHub): open the
  live app → 📊 Stats tab → between the three number chips and the
  per-habit cards there should be a "💡 Suggestions for you" section
  with 1–4 cards (or the friendly "Tick habits for a few days…" line if
  the account has very little tick history yet).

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
- [x] 3. DESKTOP CONTEXT TRACKER — DONE & LIVE-VERIFIED Dec 20, 2026
      (`desktop-tracker/` folder: Windows Python background script +
      Chrome/Opera extension + Obsidian-friendly private daily notes in
      `C:\Users\danie\HabitContext`; metadata only — app names, domains,
      never content; owner chose Chrome + Opera and a private local file
      for Obsidian notes). Owner installed it and confirmed it works.
      See the DESKTOP CONTEXT TRACKER section above.
- [x] 4. ADAPTIVE ENGINE (lite first) — DONE & LIVE-VERIFIED Dec 20, 2026
      (owner chose "go light": habit history only, no desktop diary;
      owner uploaded `index.html` and the live Stats tab shows the
      "💡 Suggestions for you" section with the starter card while
      history is empty). ONLY `index.html` changed — no SQL, no Edge
      Function, no Settings, no new setup. See the ADAPTIVE ENGINE,
      LITE section above.
- [ ] 5. MAESTRO ORCHESTRATION — install Node.js, set up the
      multi-agent orchestrator, run one real task, document it. NEXT UP
      — not planned with the owner yet: needs Node.js installed first
      (not on PATH as of Dec 20, 2026) and a short chat about what one
      real task the orchestrator should run (free Gemini = planner,
      OpenCode = builder, per PLAN.md). Re-check Maestro's README for
      current install steps before starting.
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
