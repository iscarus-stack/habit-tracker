#!/usr/bin/env python3
"""
Habit Context Tracker — a tiny, private "where did my time go?" diary
for Windows. Runs quietly in the background; no installs needed
(standard library only).

WHAT IT DOES (plain English)
  Every second it looks at the ONE program in front of you (the
  "foreground window") and notes its name, e.g. "VS Code" or "Chrome".
  When the program in front is a web browser, it also notes the
  website's name — just the domain, like "github.com". The browser
  extension (Chrome / Opera) sends that domain to a small local door
  on THIS PC only (http://127.0.0.1:8766).

WHAT IT SAVES (on this PC only — never uploaded)
  <data_dir>\\raw\\YYYY-MM-DD.jsonl
      One JSON line per finished time slice, e.g.
      {"start": "2026-12-19T21:30:00", "end": "2026-12-19T21:30:30",
       "seconds": 30, "app": "chrome.exe", "name": "Chrome",
       "domain": "github.com"}
  <data_dir>\\daily\\YYYY-MM-DD.md
      An Obsidian-friendly note for each day: time totals + timeline.
      Only the text between the two "habit-context:auto" marker lines
      is written by the tracker. Everything else in the note is yours
      and is never touched.
  Default data folder: C:\\Users\\<you>\\HabitContext  (change it in config.json)

WHAT IT NEVER SAVES
  No window titles, no page addresses/paths, no page content, no
  keystrokes, no screenshots. Only program names and website domains.

HOW IT STAYS OUT OF THE WAY
  When you haven't touched the keyboard or mouse for a while
  (idle_minutes in config.json, default 5), it stops counting and
  gives back the idle time. While something stays in front, it saves
  a slice at least every 30 seconds (checkpoint_seconds), so even an
  unexpected shutdown loses almost nothing.

HOW TO RUN
  Double-click "Start Tracker.bat" (starts hidden, no window).
  Double-click "Stop Tracker.bat" to stop it.
  "Autostart ON.bat" makes Windows start it whenever you sign in.
"""

from __future__ import annotations

import ctypes
import http.server
import json
import os
import re
import signal
import socket
import sys
import threading
import time
from datetime import datetime, timedelta
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent

# ============================================================
#  1. SETTINGS
# ============================================================

DEFAULT_CONFIG = {
    # Where the private diary lives. "~" means C:\Users\<you>.
    "data_dir": "~/HabitContext",
    # Pause counting after this many minutes without keyboard/mouse.
    "idle_minutes": 5,
    # Local door the browser extension talks to (127.0.0.1 only).
    "port": 8766,
    # Write the Obsidian-friendly daily Markdown notes?
    "daily_notes": True,
    # System windows that are not "real" apps (lock screen, Start menu).
    "ignored_processes": [
        "lockapp.exe",
        "logonui.exe",
        "searchhost.exe",
        "searchapp.exe",
        "shellexperiencehost.exe",
        "startmenuexperiencehost.exe",
    ],
}

# Advanced keys: not written to the auto-created config.json, but honored
# if you add them yourself (handy for tests and power users).
ADVANCED_DEFAULTS = {
    "checkpoint_seconds": 30,   # save the current slice at least this often
    "fresh_seconds": 150,       # ignore a browser report older than this
    "sample_seconds": 1,        # how often to look at the foreground window
}

# Which browser program belongs to which extension "kind". The extension
# tells us its kind ("chrome", "opera", ...) and we match the program in
# front to it, so Chrome's page is never blamed on Opera or the other way.
DEFAULT_BROWSERS = {
    "chrome":  {"label": "Chrome",  "processes": ["chrome.exe"]},
    "opera":   {"label": "Opera",   "processes": ["opera.exe"]},
    "edge":    {"label": "Edge",    "processes": ["msedge.exe"]},
    "brave":   {"label": "Brave",   "processes": ["brave.exe"]},
    "vivaldi": {"label": "Vivaldi", "processes": ["vivaldi.exe"]},
}

# Friendly names for common programs. Anything not listed simply shows
# its program name without ".exe" (e.g. "myapp").
DEFAULT_APP_NAMES = {
    "chrome.exe": "Chrome",
    "opera.exe": "Opera",
    "msedge.exe": "Edge",
    "brave.exe": "Brave",
    "vivaldi.exe": "Vivaldi",
    "firefox.exe": "Firefox",
    "code.exe": "VS Code",
    "code - insiders.exe": "VS Code Insiders",
    "cursor.exe": "Cursor",
    "devenv.exe": "Visual Studio",
    "pycharm64.exe": "PyCharm",
    "idea64.exe": "IntelliJ IDEA",
    "webstorm64.exe": "WebStorm",
    "clion64.exe": "CLion",
    "rider64.exe": "Rider",
    "explorer.exe": "File Explorer",
    "notepad.exe": "Notepad",
    "notepad++.exe": "Notepad++",
    "windowsterminal.exe": "Windows Terminal",
    "cmd.exe": "Command Prompt",
    "powershell.exe": "PowerShell",
    "pwsh.exe": "PowerShell",
    "mintty.exe": "Git Bash",
    "obsidian.exe": "Obsidian",
    "onenote.exe": "OneNote",
    "winword.exe": "Word",
    "excel.exe": "Excel",
    "powerpnt.exe": "PowerPoint",
    "outlook.exe": "Outlook",
    "olk.exe": "Outlook (new)",
    "spotify.exe": "Spotify",
    "discord.exe": "Discord",
    "steam.exe": "Steam",
    "telegram.exe": "Telegram",
    "whatsapp.exe": "WhatsApp",
    "zoom.exe": "Zoom",
    "ms-teams.exe": "Teams",
    "teams.exe": "Teams",
    "slack.exe": "Slack",
    "vlc.exe": "VLC",
    "photoshop.exe": "Photoshop",
    "blender.exe": "Blender",
    "unity.exe": "Unity",
    "opencode.exe": "OpenCode",
    "claude.exe": "Claude",
}


def _number(value, default, minimum, maximum):
    """A safe number: fall back to the default if it isn't a real number."""
    try:
        number = float(value)
    except (TypeError, ValueError):
        return float(default)
    if number != number:            # NaN
        return float(default)
    return max(float(minimum), min(float(maximum), number))


def normalize_config(raw=None):
    """Merge whatever is in config.json with sensible defaults, and make
    every value safe to use. (Pure function — easy to test.)"""
    raw = raw if isinstance(raw, dict) else {}
    merged = dict(DEFAULT_CONFIG)
    merged.update({k: v for k, v in raw.items()
                   if k in DEFAULT_CONFIG or k in ADVANCED_DEFAULTS})

    data_dir = str(merged.get("data_dir") or DEFAULT_CONFIG["data_dir"]).strip()
    idle_minutes = _number(merged.get("idle_minutes"), 5, 0.1, 240)
    port = int(_number(merged.get("port"), 8766, 1024, 65535))

    ignored = merged.get("ignored_processes")
    if not isinstance(ignored, list):
        ignored = DEFAULT_CONFIG["ignored_processes"]
    ignored = [str(p).strip().lower() for p in ignored if str(p).strip()]

    # Browsers: allow an advanced override, otherwise use the defaults.
    browsers = {}
    source = raw.get("browsers") if isinstance(raw.get("browsers"), dict) else DEFAULT_BROWSERS
    for kind, info in source.items():
        if not isinstance(info, dict):
            continue
        label = str(info.get("label") or kind).strip()
        procs = info.get("processes")
        if not isinstance(procs, list):
            continue
        procs = [str(p).strip().lower() for p in procs if str(p).strip()]
        if procs:
            browsers[str(kind).strip().lower()] = {"label": label, "processes": procs}

    # Friendly app names: defaults, then any overrides from config.json,
    # then browser labels (so a browser always matches its configured name).
    app_names = dict(DEFAULT_APP_NAMES)
    if isinstance(raw.get("app_names"), dict):
        for key, label in raw["app_names"].items():
            app_names[str(key).strip().lower()] = str(label).strip() or str(key)
    browser_by_process = {}
    for kind, info in browsers.items():
        for proc in info["processes"]:
            browser_by_process[proc] = kind
            app_names[proc] = info["label"]

    return {
        "data_dir": data_dir,
        "idle_seconds": idle_minutes * 60.0,
        "idle_minutes": idle_minutes,
        "port": port,
        "daily_notes": bool(merged.get("daily_notes", True)),
        "ignored_processes": ignored,
        "checkpoint_seconds": _number(merged.get("checkpoint_seconds"), 30, 1, 3600),
        "fresh_seconds": _number(merged.get("fresh_seconds"), 150, 5, 3600),
        "sample_seconds": _number(merged.get("sample_seconds"), 1, 0.1, 60),
        "browsers": browsers,
        "browser_by_process": browser_by_process,
        "app_names": app_names,
    }


def load_config(base_dir=BASE_DIR):
    """Read config.json next to this script. If it doesn't exist yet,
    create it with the default settings and a short explanation."""
    base_dir = Path(base_dir)
    path = base_dir / "config.json"
    if not path.exists():
        starter = {
            "_help": (
                "Settings for the Habit Context desktop tracker. "
                "data_dir = where your private logs and daily notes are saved "
                "(default: a HabitContext folder in your user folder; you can "
                "point it inside an Obsidian vault instead). "
                "idle_minutes = pause counting after this many minutes without "
                "keyboard or mouse. port = local door the browser extension "
                "uses (leave 8766 unless another program needs it). "
                "daily_notes = write Obsidian-friendly daily Markdown notes. "
                "Close and reopen the tracker after changing anything here."
            ),
            "data_dir": DEFAULT_CONFIG["data_dir"],
            "idle_minutes": DEFAULT_CONFIG["idle_minutes"],
            "port": DEFAULT_CONFIG["port"],
            "daily_notes": DEFAULT_CONFIG["daily_notes"],
            "ignored_processes": list(DEFAULT_CONFIG["ignored_processes"]),
        }
        try:
            path.write_text(json.dumps(starter, indent=2) + "\n", encoding="utf-8")
        except OSError:
            pass
    raw = {}
    if path.exists():
        try:
            loaded = json.loads(path.read_text(encoding="utf-8"))
            if isinstance(loaded, dict):
                raw = loaded
        except (OSError, ValueError):
            raw = {}
    return normalize_config(raw)


# ============================================================
#  2. SMALL HELPERS: domains, friendly names, durations
# ============================================================

# A hostname is letters, digits, hyphens and dots — nothing else.
DOMAIN_RE = re.compile(
    r"^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$"
)


def clean_domain(value):
    """Accept only a plain website name like "github.com". Anything that
    looks like a path, spaces, junk or is too long becomes "" (ignored)."""
    if not isinstance(value, str):
        return ""
    host = value.strip().lower().rstrip(".")
    if host.startswith("www."):
        host = host[4:]
    if not host or len(host) > 253 or ".." in host:
        return ""
    if not DOMAIN_RE.match(host):
        return ""
    return host


def friendly_name(process, cfg):
    """Program name -> friendly label, e.g. chrome.exe -> Chrome."""
    proc = (process or "").strip().lower()
    if not proc:
        return "Unknown"
    label = cfg["app_names"].get(proc)
    if label:
        return label
    if proc.endswith(".exe"):
        proc = proc[:-4]
    return proc or "Unknown"


def activity_label(app, name, domain):
    """How one activity is shown in notes: "github.com (Chrome)" or
    "Visual Studio Code"."""
    if domain:
        return f"{domain} ({name or app})"
    return name or app or "Unknown"


def format_duration(seconds):
    """75 -> '1m', 3900 -> '1h 05m', 42 -> '42s'."""
    seconds = int(max(0, round(seconds)))
    if seconds < 60:
        return f"{seconds}s"
    minutes = seconds // 60
    if minutes < 60:
        return f"{minutes}m"
    hours = minutes // 60
    return f"{hours}h {minutes % 60:02d}m"


# ============================================================
#  3. THE EXTENSION REPORTS (kept in memory, never written down)
# ============================================================
# The browser extension POSTs the active tab's DOMAIN to our local door
# whenever you switch tabs/windows, plus a heartbeat every 30 seconds.
# We keep only the latest report per browser, in memory.

class ReportStore:
    def __init__(self, fresh_seconds=150.0):
        self.fresh_seconds = float(fresh_seconds)
        self._lock = threading.Lock()
        self._reports = {}          # browser kind -> {"focused", "domain", "received"}

    def update(self, browser, focused, domain, now=None):
        """Remember what a browser just reported. Returns True if it looked
        like a valid report."""
        if not isinstance(browser, str):
            return False
        browser = browser.strip().lower()[:20]
        if not re.match(r"^[a-z0-9_-]+$", browser):
            return False
        received = time.monotonic() if now is None else float(now)
        with self._lock:
            self._reports[browser] = {
                "focused": bool(focused),
                "domain": clean_domain(domain),
                "received": received,
            }
        return True

    def get_fresh(self, browser, now=None):
        """The latest report for this browser, or None if it's missing or
        too old to trust."""
        now = time.monotonic() if now is None else float(now)
        with self._lock:
            report = self._reports.get(browser)
            if not report:
                return None
            if now - report["received"] > self.fresh_seconds:
                return None
            return dict(report)

    def clear(self):
        with self._lock:
            self._reports.clear()


def resolve_activity(process, store, cfg, now=None):
    """Turn "which program is in front?" into what we should record, or
    None when we should pause (unknown / ignored "system" windows).

    For a browser, the website comes from that same browser's fresh
    report — and only when the browser window says it is focused.
    `now` is in the report store's clock units (monotonic seconds; tests
    may pass an explicit float)."""
    proc = (process or "").strip().lower()
    if not proc or proc in cfg["ignored_processes"]:
        return None
    domain = ""
    browser_kind = cfg["browser_by_process"].get(proc)
    if browser_kind:
        report = store.get_fresh(browser_kind, now)
        if report and report["focused"]:
            domain = report["domain"]
    return {"app": proc, "name": friendly_name(proc, cfg), "domain": domain}


# ============================================================
#  4. THE LOCAL DOOR FOR THE BROWSER EXTENSION (127.0.0.1 only)
# ============================================================

class BridgeHandler(http.server.BaseHTTPRequestHandler):
    server_version = "HabitContextBridge/1.0"

    def log_message(self, fmt, *args):      # keep consoles quiet
        return

    def _send(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        try:
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Headers", "content-type")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)
        except OSError:
            pass

    def do_OPTIONS(self):
        self._send(200, {"ok": True})

    def do_GET(self):
        if self.path.split("?")[0] == "/ping":
            self._send(200, {"ok": True, "service": "habit-context-tracker"})
        else:
            self._send(404, {"ok": False, "error": "not found"})

    def do_POST(self):
        if self.path.split("?")[0] != "/report":
            self._send(404, {"ok": False, "error": "not found"})
            return
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except (TypeError, ValueError):
            length = 0
        if length <= 0:
            self._send(400, {"ok": False, "error": "empty"})
            return
        if length > 4096:
            self._send(413, {"ok": False, "error": "too big"})
            return
        try:
            raw = self.rfile.read(length)
            data = json.loads(raw.decode("utf-8"))
        except (ValueError, UnicodeDecodeError):
            self._send(400, {"ok": False, "error": "bad json"})
            return
        if not isinstance(data, dict):
            self._send(400, {"ok": False, "error": "bad report"})
            return
        ok = self.server.report_store.update(
            data.get("browser"), data.get("focused"), data.get("domain")
        )
        self._send(200 if ok else 400, {"ok": bool(ok)})


class BridgeServer(http.server.ThreadingHTTPServer):
    daemon_threads = True
    # On Windows, SO_REUSEADDR would let a second program bind the same
    # port and silently steal the extension's reports. So we do NOT use
    # it; instead the socket is bound exclusively to this process.
    allow_reuse_address = False

    def server_bind(self):
        exclusive = getattr(socket, "SO_EXCLUSIVEADDRUSE", None)
        if exclusive is not None:
            try:
                self.socket.setsockopt(socket.SOL_SOCKET, exclusive, 1)
            except OSError:
                pass
        super().server_bind()

    def __init__(self, address, report_store):
        self.report_store = report_store
        super().__init__(address, BridgeHandler)


def start_bridge(port, report_store, log=None):
    """Open the local door on 127.0.0.1:<port>. Returns the server, or
    None if the port is busy (tracking still works, just without website
    names — so we never crash over it)."""
    try:
        server = BridgeServer(("127.0.0.1", int(port)), report_store)
    except OSError as err:
        if log:
            log(f"browser bridge could not start on port {port} ({err}) — "
                "app names will still be tracked, without website names")
        return None
    thread = threading.Thread(target=server.serve_forever, name="bridge", daemon=True)
    thread.start()
    if log:
        log(f"browser bridge listening on http://127.0.0.1:{port}")
    return server


# ============================================================
#  5. WINDOWS SYSTEM PROBES (foreground program, idle time, pid check)
# ============================================================

_user32 = None
_kernel32 = None
_LASTINPUTINFO = None

if os.name == "nt":
    from ctypes import wintypes

    try:
        _user32 = ctypes.WinDLL("user32", use_last_error=True)
        _kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)

        _user32.GetForegroundWindow.restype = wintypes.HWND
        _user32.GetWindowThreadProcessId.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.DWORD)]
        _user32.GetWindowThreadProcessId.restype = wintypes.DWORD
        _user32.GetLastInputInfo.argtypes = [ctypes.c_void_p]
        _user32.GetLastInputInfo.restype = wintypes.BOOL

        _kernel32.OpenProcess.argtypes = [wintypes.DWORD, wintypes.BOOL, wintypes.DWORD]
        _kernel32.OpenProcess.restype = wintypes.HANDLE
        _kernel32.QueryFullProcessImageNameW.argtypes = [
            wintypes.HANDLE, wintypes.DWORD, wintypes.LPWSTR, ctypes.POINTER(wintypes.DWORD)
        ]
        _kernel32.QueryFullProcessImageNameW.restype = wintypes.BOOL
        _kernel32.GetExitCodeProcess.argtypes = [wintypes.HANDLE, ctypes.POINTER(wintypes.DWORD)]
        _kernel32.GetExitCodeProcess.restype = wintypes.BOOL
        _kernel32.CloseHandle.argtypes = [wintypes.HANDLE]
        _kernel32.CloseHandle.restype = wintypes.BOOL
        _kernel32.GetTickCount.restype = wintypes.DWORD

        class _LastInputInfo(ctypes.Structure):
            _fields_ = [("cbSize", wintypes.UINT), ("dwTime", wintypes.DWORD)]

        _LASTINPUTINFO = _LastInputInfo
    except Exception:                       # pragma: no cover - only on odd systems
        _user32 = None
        _kernel32 = None

PROCESS_QUERY_LIMITED_INFORMATION = 0x1000
STILL_ACTIVE = 259


def get_foreground_process():
    """The program (file name, e.g. "chrome.exe") whose window is in front
    right now. Returns "" if it can't be read. Never reads window titles."""
    if os.name != "nt" or _user32 is None:
        return ""
    try:
        hwnd = _user32.GetForegroundWindow()
        if not hwnd:
            return ""
        pid = wintypes.DWORD(0)
        _user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
        if not pid.value:
            return ""
        handle = _kernel32.OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, False, pid.value)
        if not handle:
            return ""
        try:
            buffer = ctypes.create_unicode_buffer(1024)
            size = wintypes.DWORD(1024)
            if not _kernel32.QueryFullProcessImageNameW(handle, 0, buffer, ctypes.byref(size)):
                return ""
            return os.path.basename(buffer.value).strip().lower()
        finally:
            _kernel32.CloseHandle(handle)
    except Exception:
        return ""


def get_idle_seconds():
    """How many seconds since the last keyboard or mouse input on this PC."""
    if os.name != "nt" or _user32 is None or _LASTINPUTINFO is None:
        return 0.0
    try:
        info = _LASTINPUTINFO()
        info.cbSize = ctypes.sizeof(_LASTINPUTINFO)
        if not _user32.GetLastInputInfo(ctypes.byref(info)):
            return 0.0
        now_ticks = int(_kernel32.GetTickCount()) & 0xFFFFFFFF
        elapsed_ms = (now_ticks - int(info.dwTime)) & 0xFFFFFFFF
        return elapsed_ms / 1000.0
    except Exception:
        return 0.0


def pid_alive(pid):
    """Is a Windows process with this id still running?"""
    try:
        pid = int(pid)
    except (TypeError, ValueError):
        return False
    if pid <= 0:
        return False
    if os.name != "nt" or _kernel32 is None:
        try:
            os.kill(pid, 0)
            return True
        except OSError:
            return False
    try:
        handle = _kernel32.OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, False, pid)
        if not handle:
            return False
        try:
            code = wintypes.DWORD(0)
            if not _kernel32.GetExitCodeProcess(handle, ctypes.byref(code)):
                return False
            return code.value == STILL_ACTIVE
        finally:
            _kernel32.CloseHandle(handle)
    except Exception:
        return False


# ============================================================
#  6. STORAGE: raw slices + Obsidian-friendly daily notes
# ============================================================

AUTO_START = "<!-- habit-context:auto:start -->"
AUTO_END = "<!-- habit-context:auto:end -->"
MIN_TIMELINE_SECONDS = 3        # tiny clicks don't clutter the timeline


def append_record(raw_dir, record):
    """Add one finished time slice to that day's .jsonl file."""
    raw_dir = Path(raw_dir)
    raw_dir.mkdir(parents=True, exist_ok=True)
    path = raw_dir / (record["start"][:10] + ".jsonl")
    with open(path, "a", encoding="utf-8", newline="\n") as fh:
        fh.write(json.dumps(record, ensure_ascii=False) + "\n")


def load_day_records(raw_dir, day):
    """Every saved slice for one day ("YYYY-MM-DD"), oldest first."""
    path = Path(raw_dir) / (day + ".jsonl")
    if not path.exists():
        return []
    out = []
    try:
        with open(path, "r", encoding="utf-8") as fh:
            for line in fh:
                line = line.strip()
                if not line:
                    continue
                try:
                    record = json.loads(line)
                except ValueError:
                    continue
                if not isinstance(record, dict):
                    continue
                if str(record.get("start", ""))[:10] != day:
                    continue
                if "seconds" not in record or "start" not in record:
                    continue
                out.append(record)
    except OSError:
        return []
    out.sort(key=lambda r: str(r.get("start", "")))
    return out


def merge_segments(records, gap_seconds=2):
    """Glue neighbouring slices of the same activity back together, so a
    long VS Code session reads as ONE line even though it is saved in
    30-second checkpoints."""
    merged = []
    for record in records:
        try:
            start = datetime.fromisoformat(str(record.get("start")))
            end = datetime.fromisoformat(str(record.get("end")))
        except (TypeError, ValueError):
            continue
        try:
            seconds = int(record.get("seconds") or 0)
        except (TypeError, ValueError):
            seconds = 0
        if seconds <= 0 and end > start:
            seconds = int(round((end - start).total_seconds()))
        if seconds <= 0:
            continue
        key = (str(record.get("app", "")), str(record.get("domain", "")))
        name = str(record.get("name") or key[0])
        if merged:
            last = merged[-1]
            gap = (start - last["end"]).total_seconds()
            if last["key"] == key and 0 <= gap <= gap_seconds:
                last["end"] = max(last["end"], end)
                last["seconds"] += seconds
                continue
        merged.append({
            "key": key, "app": key[0], "name": name, "domain": key[1],
            "start": start, "end": end, "seconds": seconds,
        })
    return merged


def summarize(records):
    """-> (merged spans for the timeline, [(label, seconds)...] biggest
    first, total tracked seconds)."""
    spans = merge_segments(records)
    totals = {}
    for span in spans:
        label = activity_label(span["app"], span["name"], span["domain"])
        totals[label] = totals.get(label, 0) + int(span["seconds"])
    ordered = sorted(totals.items(), key=lambda item: (-item[1], item[0].lower()))
    return spans, ordered, sum(totals.values())


def day_title(day):
    """"2026-12-19" -> "Saturday, December 19, 2026"."""
    try:
        d = datetime.strptime(day, "%Y-%m-%d")
    except ValueError:
        return day
    return f"{d.strftime('%A, %B')} {d.day}, {d.year}"


def build_auto_block(day, records):
    """The part of the daily note the tracker owns: where the time went,
    plus a timeline. Plain Markdown so Obsidian renders it nicely."""
    spans, totals, tracked = summarize(records)
    lines = ["## Where the time went", ""]
    if not totals:
        lines.append("_Nothing tracked yet — this note fills in as you use your PC._")
        return "\n".join(lines)
    lines.append("| App / site | Time |")
    lines.append("| --- | ---: |")
    for label, seconds in totals:
        safe_label = label.replace("|", "/")
        lines.append(f"| {safe_label} | {format_duration(seconds)} |")
    lines.append("")
    lines.append(f"**Tracked: {format_duration(tracked)}** · idle time is left out")
    lines.append("")
    lines.append("## Timeline")
    lines.append("")
    shown = 0
    for span in spans:
        if span["seconds"] < MIN_TIMELINE_SECONDS:
            continue
        label = activity_label(span["app"], span["name"], span["domain"])
        start_min, end_min = span["start"].strftime("%H:%M"), span["end"].strftime("%H:%M")
        if span["seconds"] >= 60 and start_min != end_min:
            when = f"{start_min}–{end_min}"
        else:
            # Short visits show seconds so the line never reads "14:05–14:05".
            when = f"{span['start'].strftime('%H:%M:%S')}–{span['end'].strftime('%H:%M:%S')}"
        lines.append(f"- {when} · {label}")
        shown += 1
    if shown == 0:
        lines.append("_Only quick clicks so far._")
    return "\n".join(lines)


def render_new_note(day, auto_block):
    """A brand-new daily note: Obsidian frontmatter, title, the tracker's
    marked block, and a free "Notes" area for the owner."""
    return (
        "---\n"
        f"date: {day}\n"
        "tags:\n"
        "  - habit-context\n"
        "  - time-log\n"
        "---\n\n"
        f"# {day_title(day)}\n\n"
        f"{AUTO_START}\n{auto_block}\n{AUTO_END}\n\n"
        "## Notes\n\n"
        "_Your own notes for today go here. The tracker only rewrites what is "
        "between the two marker lines above — anything you write is yours._\n"
    )


def update_note_text(existing, auto_block):
    """Put fresh auto content into an existing note WITHOUT touching
    anything outside the marker lines (your own notes stay exactly as
    they are). If the note has no markers yet, add the block at the end."""
    block = f"{AUTO_START}\n{auto_block}\n{AUTO_END}"
    start = existing.find(AUTO_START)
    end = existing.find(AUTO_END, start + len(AUTO_START)) if start != -1 else -1
    if start != -1 and end != -1:
        return existing[:start] + block + existing[end + len(AUTO_END):]
    if existing.endswith("\n\n"):
        separator = ""
    elif existing.endswith("\n"):
        separator = "\n"
    else:
        separator = "\n\n"
    return existing + separator + block + "\n"


def write_day_note(daily_dir, day, records):
    """Create or refresh daily/<day>.md. Returns True on success."""
    daily_dir = Path(daily_dir)
    daily_dir.mkdir(parents=True, exist_ok=True)
    path = daily_dir / f"{day}.md"
    auto_block = build_auto_block(day, records)
    try:
        if path.exists():
            existing = path.read_text(encoding="utf-8")
            updated = update_note_text(existing, auto_block)
            if updated != existing:
                path.write_text(updated, encoding="utf-8", newline="\n")
        else:
            path.write_text(render_new_note(day, auto_block), encoding="utf-8", newline="\n")
        return True
    except OSError:
        return False


def write_welcome_note(data_dir):
    """Put a short README in the data folder the first time it is created
    (it doubles as a welcome note if the folder is opened in Obsidian)."""
    path = Path(data_dir) / "README.md"
    if path.exists():
        return
    text = (
        "# HabitContext — your private time diary\n\n"
        "This folder is kept by the **Habit Context** desktop tracker on this PC. "
        "Nothing here is ever uploaded anywhere.\n\n"
        "- **daily/** — one note per day (where the time went + a timeline). "
        "Open this folder as an Obsidian vault to read and annotate them; your "
        "own writing is never touched, only the text between the "
        "`habit-context:auto` marker lines is refreshed.\n"
        "- **raw/** — the plain one-line-per-slice log for each day. You can "
        "exclude this folder in Obsidian (Settings → Files and links → Excluded "
        "files → add `raw`) if you like.\n\n"
        "Only program names and website domains are recorded — never window "
        "titles, page addresses, page content, keystrokes or screenshots. "
        "Time when you're away from the keyboard is not counted.\n"
    )
    try:
        path.write_text(text, encoding="utf-8", newline="\n")
    except OSError:
        pass


# ============================================================
#  7. THE TURNSTILE: 1-second samples -> saved time slices
# ============================================================

class SegmentTracker:
    """Turns "what's in front right now?" samples into saved time slices.

    Everything it touches (clock, foreground probe, idle probe) can be
    swapped out, so the logic is tested with a fake clock and fake PC."""

    def __init__(self, cfg, report_store, raw_dir, clock=None,
                 foreground=None, idle=None, log=None):
        self.cfg = cfg
        self.store = report_store
        self.raw_dir = Path(raw_dir)
        self.clock = clock or (lambda: datetime.now().replace(microsecond=0))
        self.foreground = foreground or get_foreground_process
        self.idle = idle or get_idle_seconds
        self.log = log or (lambda message: None)
        self.current = None         # {"start": dt, "activity": {...}, "key": (...)}
        self.dirty_days = set()     # days whose note should be refreshed

    def _emit(self, start, end, activity):
        seconds = int(round((end - start).total_seconds()))
        if seconds < 1:
            return
        record = {
            "start": start.strftime("%Y-%m-%dT%H:%M:%S"),
            "end": end.strftime("%Y-%m-%dT%H:%M:%S"),
            "seconds": seconds,
            "app": activity["app"],
            "name": activity["name"],
            "domain": activity["domain"],
        }
        try:
            append_record(self.raw_dir, record)
            self.dirty_days.add(record["start"][:10])
        except Exception as err:
            self.log("could not save a time slice: " + str(err))

    def _close(self, end_dt):
        """Finish the open slice at end_dt (splitting at midnight so each
        day's file only holds that day)."""
        current = self.current
        self.current = None
        if not current:
            return
        start = current["start"]
        if end_dt <= start:
            return
        while start < end_dt:
            next_midnight = datetime.combine(start.date() + timedelta(days=1), datetime.min.time())
            chunk_end = min(end_dt, next_midnight)
            self._emit(start, chunk_end, current["activity"])
            start = chunk_end

    def tick(self, now=None):
        """One sample. Call it about once a second."""
        now = now or self.clock()
        if getattr(now, "tzinfo", None) is not None:
            now = now.replace(tzinfo=None)

        # 1. Away from the PC? Pause, and give back the idle time since
        #    the last keypress/click (so a 20-minute break isn't blamed
        #    on whatever was on screen before you left).
        idle_seconds = float(self.idle() or 0.0)
        if idle_seconds >= self.cfg["idle_seconds"]:
            if self.current:
                self._close(now - timedelta(seconds=idle_seconds))
            return

        # 2. What is in front right now? (The report store keeps its own
        #    monotonic clock, so no time value is passed here.)
        activity = resolve_activity(self.foreground(), self.store, self.cfg)
        if activity is None:
            if self.current:
                self._close(now)
            return
        key = (activity["app"], activity["domain"])

        # 3. Same as before? Keep extending it, and save a checkpoint
        #    every checkpoint_seconds (so nothing is lost on a crash and
        #    the daily note stays fresh).
        if self.current and self.current["key"] == key:
            if (now - self.current["start"]).total_seconds() >= self.cfg["checkpoint_seconds"]:
                self._close(now)
                self.current = {"start": now, "activity": activity, "key": key}
            return

        # 4. Something else came to the front: finish the old slice,
        #    start a new one.
        if self.current:
            self._close(now)
        self.current = {"start": now, "activity": activity, "key": key}

    def finish(self, now=None):
        """Clean stop: save the open slice up to now."""
        now = now or self.clock()
        if getattr(now, "tzinfo", None) is not None:
            now = now.replace(tzinfo=None)
        if self.current:
            self._close(now)


def flush_notes(tracker, cfg, raw_dir, daily_dir):
    """Refresh the daily Markdown notes for every day that got new slices."""
    days = sorted(tracker.dirty_days)
    tracker.dirty_days.clear()
    if not cfg["daily_notes"]:
        return
    for day in days:
        records = load_day_records(raw_dir, day)
        write_day_note(daily_dir, day, records)


# ============================================================
#  8. MAIN: start everything, loop once a second, stop cleanly
# ============================================================

def _rotate_log(log_path):
    try:
        if log_path.exists() and log_path.stat().st_size > 256 * 1024:
            old = log_path.with_name(log_path.name + ".old")
            if old.exists():
                old.unlink()
            log_path.rename(old)
    except OSError:
        pass


def main(base_dir=BASE_DIR):
    base_dir = Path(base_dir)
    log_path = base_dir / "tracker.log"
    _rotate_log(log_path)

    def log(message):
        try:
            stamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            with open(log_path, "a", encoding="utf-8") as fh:
                fh.write(f"[{stamp}] {message}\n")
        except OSError:
            pass

    # ---- One copy at a time (tracker.pid) ----
    pid_path = base_dir / "tracker.pid"
    stop_flag = base_dir / "stop.flag"
    if pid_path.exists():
        try:
            old_pid = int(pid_path.read_text(encoding="utf-8").strip())
        except (OSError, ValueError):
            old_pid = 0
        if old_pid and old_pid != os.getpid() and pid_alive(old_pid):
            log(f"already running (pid {old_pid}) — not starting a second copy")
            return 0
    try:
        pid_path.write_text(str(os.getpid()), encoding="utf-8")
    except OSError:
        log("could not write tracker.pid (tracker will still run)")
    try:
        if stop_flag.exists():
            stop_flag.unlink()
    except OSError:
        pass

    # ---- Settings + private data folder ----
    cfg = load_config(base_dir)
    data_dir = Path(os.path.expandvars(cfg["data_dir"])).expanduser()
    try:
        data_dir = data_dir.resolve()
    except OSError:
        pass
    raw_dir = data_dir / "raw"
    daily_dir = data_dir / "daily"
    try:
        raw_dir.mkdir(parents=True, exist_ok=True)
        daily_dir.mkdir(parents=True, exist_ok=True)
        write_welcome_note(data_dir)
    except OSError as err:
        log(f"could not create the data folder {data_dir}: {err}")

    # ---- Local door for the browser extension + the tracker itself ----
    store = ReportStore(fresh_seconds=cfg["fresh_seconds"])
    server = start_bridge(cfg["port"], store, log)
    tracker = SegmentTracker(cfg, store, raw_dir, log=log)

    # ---- Stop nicely on Ctrl+C / close / Stop Tracker.bat ----
    stop_event = threading.Event()

    def request_stop(signum=None, frame=None):
        stop_event.set()

    for sig_name in ("SIGINT", "SIGTERM", "SIGBREAK"):
        sig = getattr(signal, sig_name, None)
        if sig is not None:
            try:
                signal.signal(sig, request_stop)
            except (ValueError, OSError):
                pass

    log(f"started (pid {os.getpid()}); data folder: {data_dir}; "
        f"pause after {cfg['idle_minutes']:g} min idle; port {cfg['port']}")

    last_notes_flush = 0.0
    try:
        while not stop_event.is_set():
            started = time.monotonic()
            try:
                tracker.tick()
            except Exception as err:            # keep going no matter what
                log("tick error: " + repr(err))
                time.sleep(1)
            if tracker.dirty_days and (time.monotonic() - last_notes_flush >= 3.0):
                flush_notes(tracker, cfg, raw_dir, daily_dir)
                last_notes_flush = time.monotonic()
            if stop_flag.exists():
                stop_event.set()
            elapsed = time.monotonic() - started
            stop_event.wait(max(0.05, cfg["sample_seconds"] - elapsed))

        # Clean shutdown: save the open slice and refresh the note.
        try:
            tracker.finish()
            flush_notes(tracker, cfg, raw_dir, daily_dir)
        except Exception as err:
            log("shutdown flush error: " + repr(err))
        log("stopped cleanly")
    finally:
        if server:
            try:
                server.shutdown()
                server.server_close()
            except Exception:
                pass
        try:
            if stop_flag.exists():
                stop_flag.unlink()
        except OSError:
            pass
        try:
            if pid_path.exists() and pid_path.read_text(encoding="utf-8").strip() == str(os.getpid()):
                pid_path.unlink()
        except OSError:
            pass
    return 0


if __name__ == "__main__":
    sys.exit(main() or 0)
