# Habit Context Tracker — your private "where did my time go?" diary

A small helper for your Windows PC that quietly notes **which program is
in front of you** and — when you're browsing in Chrome or Opera — **which
website** you're on. It saves everything as private files on your PC,
including **Obsidian-friendly daily notes** you can read and annotate.

- **Records:** program names (e.g. `VS Code`, `Chrome`, `Opera`) and
  website names (the domain only, e.g. `github.com`, `youtube.com`), plus
  how long.
- **Never records:** window titles, full web addresses (no paths, no
  search terms), page content, what you type, messages, passwords, or
  screenshots. Nothing is ever uploaded to the internet.
- **Pauses by itself:** after 5 minutes without keyboard or mouse it
  stops counting, and it doesn't blame your break on whatever was on
  screen before you left.

---

## One-time setup (about 5 minutes)

There are two halves: the **tracker** (a hidden background script) and
the **browser bridge** (a small extension for Chrome and Opera that tells
the tracker only the website name). You install each half once.

### 1. Start the tracker

Open the `desktop-tracker` folder and **double-click `Start Tracker.bat`**.

- Nothing seems to happen — that's normal: it runs hidden, with no window.
- On first run it creates:
  - `config.json` in this folder (your settings — you can open it in
    Notepad to change the data folder, idle minutes, etc.), and
  - your diary folder **`C:\Users\<you>\HabitContext`** (see below).

### 2. Add the browser bridge to Chrome

1. In Chrome, open a new tab and type `chrome://extensions` → Enter.
2. Turn **Developer mode** ON (top-right corner).
3. Click **Load unpacked**.
4. Choose the **`extension`** folder inside `desktop-tracker`
   (`...\habit-tracker\desktop-tracker\extension`) → **Select Folder**.
5. *(Optional but handy)* Click the puzzle-piece icon near the address
   bar and **pin** "Habit Context Bridge" so its icon stays visible.
6. Open a normal website (say `github.com` or `youtube.com`).

Chrome may warn that the extension can "read your browsing history" —
that's because it's allowed to see the active tab's address (needed to
know the site's name). It only sends the **current site's name** to your
own PC and never stores or sends a history anywhere.

### 3. Add the browser bridge to Opera

Same idea, Opera's own page:

1. In Opera, open a new tab and type `opera://extensions` → Enter.
2. Turn **Developer mode** ON.
3. Click **Load unpacked** → choose the same **`extension`** folder.
4. *(Optional)* Pin the Habit Context Bridge icon too.

> The extension folder is the same for both browsers — you only load it
> once in each. When a browser updates or you move the folder, the
> browser may ask you to load it again.

### 4. Quick check

Click the **Habit Context Bridge** icon in Chrome (or Opera). A small
popup should say:

> ✓ Connected — your PC tracker is running on this PC.

If it says the tracker isn't running: double-click `Start Tracker.bat`
again, then press **Check again**. That's it — start browsing and check
your daily note after a minute.

---

## Make it start automatically (optional, recommended)

Double-click **`Autostart ON.bat`**. From then on the tracker starts by
itself whenever you sign in to Windows. Want it off again? Double-click
**`Autostart OFF.bat`**.

To stop the tracker for now, double-click **`Stop Tracker.bat`** (it
saves the current minute and closes politely). Starting it again is just
`Start Tracker.bat`.

---

## Where your diary lives

Default folder: **`C:\Users\<you>\HabitContext`** (change `data_dir` in
`config.json` if you like — you could even point it inside an existing
Obsidian vault):

```
HabitContext\
  daily\
    2026-12-19.md      <- one Obsidian-friendly note per day
    2026-12-20.md
  raw\
    2026-12-19.jsonl   <- the plain one-line-per-slice log
  README.md            <- short welcome note
```

**The daily note (`daily\YYYY-MM-DD.md`)** looks like this:

```markdown
---
date: 2026-12-19
tags:
  - habit-context
  - time-log
---

# Saturday, December 19, 2026

<!-- habit-context:auto:start -->
## Where the time went

| App / site | Time |
| --- | ---: |
| github.com (Chrome) | 42m |
| VS Code | 18m |

**Tracked: 1h 00m** · idle time is left out

## Timeline

- 09:00–09:42 · github.com (Chrome)
- 09:42–10:00 · VS Code
<!-- habit-context:auto:end -->

## Notes

_Your own notes for today go here..._
```

The tracker only rewrites what sits **between the two marker lines**
(`<!-- habit-context:auto:start -->` and `<!-- habit-context:auto:end -->`).
Anything you write above or below them — your own study notes, links,
tags — is yours and is never touched.

### Using it with Obsidian

1. Open Obsidian → **Open folder as vault** → choose
   `C:\Users\<you>\HabitContext`.
2. The daily notes appear under `daily\` (try the calendar or daily-notes
   plugins, or search `tag:#habit-context`).
3. Write your own notes in any daily note — the *Notes* section is there
   for you.
4. *(Optional)* To hide the machine log from Obsidian: **Settings →
   Files and links → Excluded files → add `raw`**.

### The raw log (`raw\YYYY-MM-DD.jsonl`)

One JSON line per saved time slice — only these six fields:

```json
{"start": "2026-12-19T10:00:00", "end": "2026-12-19T10:00:30", "seconds": 30, "app": "chrome.exe", "name": "Chrome", "domain": "github.com"}
```

`app` is the program's file name, `name` is its friendly label, `domain`
is the website name (empty for non-browser programs, or for browser
pages that aren't normal websites like settings/new tab).

---

## Settings (`config.json`)

The tracker writes `config.json` next to itself on first run. Close and
reopen the tracker after changing anything. (Advanced keys like
`checkpoint_seconds`, `fresh_seconds`, `sample_seconds`, `browsers` and
`app_names` are optional — the defaults are fine.)

| Key | Default | What it means |
|---|---|---|
| `data_dir` | `~/HabitContext` | Where your private notes and logs are saved. `~` means `C:\Users\<you>`; you can also use a full path like `D:\Notes\HabitContext`. |
| `idle_minutes` | `5` | After this many minutes without keyboard/mouse, counting pauses. |
| `port` | `8766` | The local door (`127.0.0.1` only) the browser extension talks to. Leave it alone unless another program needs 8766; if you change it, also change `8766` in `extension/background.js` and `extension/popup.js` (and reload the extension). |
| `daily_notes` | `true` | Write the Obsidian-friendly daily Markdown notes. |
| `ignored_processes` | lock screen / Start menu helpers | System windows that should pause counting instead of being logged. |

How it saves: the current slice is written at least every **30 seconds**
(`checkpoint_seconds`), and the daily note refreshes a few seconds after
new slices. Even an unexpected shutdown loses at most half a minute.

---

## Troubleshooting

| What you see | What to do |
|---|---|
| Extension popup says **"Tracker isn't running"** | Double-click `Start Tracker.bat` in the `desktop-tracker` folder, then **Check again**. Still nothing? Open `tracker.log` there — the last lines say what happened. |
| Notes show **Chrome / Opera** with no website name | The bridge for that browser isn't loaded or is turned off. Open `chrome://extensions` (or `opera://extensions`), make sure **Habit Context Bridge** is there and switched ON, then open a normal website tab. The popup should say ✓ Connected. |
| A site has no name on a tab that *is* a normal website | Only the **front-most window's active tab** is reported. Some browser pages (new tab, settings, extensions, local PDF files) have no website name by design. If it stays blank, click the extension icon (that wakes it) and reload the tab. |
| Nothing recorded at all for a while | Check you weren't idle (after 5 idle minutes it pauses) and that the tracker is running (popup ✓). Look at `tracker.log`; look in the data folder shown in `config.json`. |
| I changed the data folder / settings and nothing changed | Close and reopen the tracker: `Stop Tracker.bat`, then `Start Tracker.bat`. |
| Chrome says "Disable developer mode extensions" on startup | Chrome shows that for unpacked extensions occasionally — click **Cancel/Keep**; don't disable it. |
| Obsidian doesn't show the notes | In Obsidian choose **Open folder as vault** and pick the `HabitContext` folder itself (not `daily`); notes live under `daily\`. |
| Everything seems fine but there's no `HabitContext` folder yet | It's created on first start of the tracker. Check `tracker.log` for "data folder:" and any error. |
| I want it gone | `Stop Tracker.bat` → `Autostart OFF.bat` → remove the extension in `chrome://extensions` and `opera://extensions` → delete `desktop-tracker` and (if you want) `HabitContext`. |

Log files: `tracker.log` (latest) and `tracker.log.old` sit in
`desktop-tracker` and only contain start/stop notes and errors.

---

## Privacy — what stays where

- **The diary stays on this PC.** The default data folder is in your user
  profile, private to your Windows account. Nothing is uploaded anywhere.
- **The browser extension only talks to `127.0.0.1:8766`** — this same
  computer. It sends `{ browser, focused, domain }`: e.g.
  `{ "browser": "chrome", "focused": true, "domain": "github.com" }`.
  No page content, no titles, no full addresses, no cookies.
- **The tracker keeps browser reports only in memory** (the latest one
  per browser, expiring after 2½ minutes) and never writes them down
  except as the website name on a time slice.
- **Don't upload your private files.** If you put this folder on GitHub,
  the program files are fine to share, but leave out `config.json`,
  `tracker.log`, `tracker.pid`, `stop.flag` and anything inside your
  `HabitContext` data folder (that folder is outside this project by
  default, so nothing to worry about).

## Under the hood (for future sessions / the curious)

- `context_tracker.py` — one file, standard-library Python only (no
  installs). Every second it reads the foreground window's process
  (`GetForegroundWindow` + `QueryFullProcessImageNameW`) and the idle
  seconds (`GetLastInputInfo`). A tiny HTTP server on `127.0.0.1:<port>`
  (`POST /report`, `GET /ping`) receives the extension's reports.
  `SegmentTracker` turns samples into slices (checkpointed every 30 s,
  split at midnight, idle time given back), appends them to
  `raw/YYYY-MM-DD.jsonl`, and `write_day_note()` refreshes the marked
  block inside `daily/YYYY-MM-DD.md` without touching the owner's text.
  `stop.flag` asks it to finish cleanly; `tracker.pid` stops a second
  copy from starting.
- `extension/` — Manifest V3 extension (`tabs`, `alarms`, host permission
  `http://127.0.0.1/*` only). `background.js` is an ES module; it reports
  on tab/window events (debounced), on browser start/install, and on a
  30-second heartbeat alarm. It identifies its browser kind from the
  user agent (`OPR/` → opera, `Edg/` → edge, `Vivaldi/` → vivaldi,
  `navigator.brave` → brave, else chrome) so Chrome's page is never
  blamed on Opera. `popup.html` + `popup.js` just ping the tracker.
- Bat helpers: `Start Tracker.bat` runs `pyw -3 context_tracker.py`
  hidden; `Stop Tracker.bat` writes `stop.flag`, waits, and only
  force-ends the process as a fallback; `Autostart ON/OFF.bat` create or
  remove a Startup shortcut named `Habit Context Tracker.lnk`.
- Offline tests (not shipped, in the temp tools folder): Python unit
  tests (fake clock/PC) + a Windows integration run of the real tracker,
  its `.bat` files and HTTP door + extension tests in Deno with a fake
  `chrome` API.
