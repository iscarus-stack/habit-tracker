// ============================================================
//  Habit Context Bridge — the browser half of the desktop tracker.
//
//  JOB: tell the Habit Context tracker on THIS PC which website
//  domain the tab in front of you is showing (e.g. "github.com").
//  That's all. It never reads or sends page content, page titles,
//  full addresses (no paths, no search terms), or form fields.
//
//  HOW IT TALKS TO THE TRACKER: a tiny local door on this same
//  computer — http://127.0.0.1:8766/report — which only accepts
//  connections from this PC. Nothing goes to the internet.
//
//  WHEN IT REPORTS:
//    · A tab is switched, opened/closed, or its address changes
//    · A browser window gains or loses focus
//    · A heartbeat alarm every 30 seconds (keeps the report fresh)
//    · Whenever the extension wakes up (browser start / install)
//
//  WORKS IN: Chrome, Opera, Edge, Brave, Vivaldi (all Chromium).
//  The browser identifies its kind in each report so Chrome's page
//  is never blamed on Opera, or the other way round.
// ============================================================

export const ENDPOINT = "http://127.0.0.1:8766";
const HEARTBEAT_ALARM = "habit-context-heartbeat";
const DEBOUNCE_MS = 120;

// Which browser are we running in? (User-agent tags; Brave has no tag
// in its user agent, so we also check for navigator.brave.)
export function browserKind(userAgent, hasBrave) {
  const ua = String(userAgent || "");
  if (/OPR\//.test(ua)) return "opera";
  if (/Edg\//.test(ua)) return "edge";
  if (/Vivaldi\//.test(ua)) return "vivaldi";
  if (hasBrave) return "brave";
  return "chrome";
}

// Full address -> just the website's name. "https://www.github.com/
// someone/repo?tab=1" becomes "github.com". Only normal web pages
// count: browser settings pages, new tabs, local files and extension
// pages give "" (no website name).
export function domainFromUrl(url) {
  try {
    const parsed = new URL(String(url || ""));
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
    let host = parsed.hostname.toLowerCase().replace(/\.+$/, "");
    if (host.startsWith("www.")) host = host.slice(4);
    if (!host || host.length > 253) return "";
    if (!/^[a-z0-9.-]+$/.test(host)) return "";
    return host;
  } catch (_err) {
    return "";
  }
}

// Everything that talks to the browser and the local tracker lives in
// createBridge(), so tests can plug in a fake browser and fake fetch.
export function createBridge(env) {
  const { chrome, fetchImpl, userAgent, hasBrave } = env;
  const base = String(env.endpoint || ENDPOINT).replace(/\/+$/, "");
  let lastKey = "";     // "focused|domain" of the last report the tracker accepted
  let timer = null;

  // What's happening in the browser right now?
  // -> { focused: false, domain: "" }          (a browser window is not in front)
  // -> { focused: true,  domain: "github.com" } (a web page is in front)
  // -> { focused: true,  domain: "" }          (a browser page without a website, e.g. settings)
  // -> null                                     (no browser window open at all)
  async function collectCurrent() {
    let win = null;
    try {
      win = await chrome.windows.getLastFocused({ populate: false, windowTypes: ["normal"] });
    } catch (_err) {
      return null;
    }
    if (!win) return null;
    if (!win.focused) return { focused: false, domain: "" };
    let tabs = [];
    try {
      tabs = await chrome.tabs.query({ active: true, windowId: win.id });
    } catch (_err) {
      tabs = [];
    }
    const tab = tabs && tabs[0];
    return { focused: true, domain: tab ? domainFromUrl(tab.url || tab.pendingUrl || "") : "" };
  }

  // Send one report to the tracker. Unless `force` is true, skip it
  // when nothing changed since the last accepted report (the heartbeat
  // uses force=true so the tracker knows we're still alive).
  async function postReport(state, force) {
    const payload = {
      browser: browserKind(userAgent, hasBrave),
      focused: !!state.focused,
      domain: state.focused ? state.domain : "",
      at: new Date().toISOString(),
    };
    const key = payload.focused + "|" + payload.domain;
    if (!force && key === lastKey) return false;
    try {
      const res = await fetchImpl(base + "/report", {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=UTF-8" },
        body: JSON.stringify(payload),
      });
      if (res && res.ok) {
        lastKey = key;
        return true;
      }
      return false;
    } catch (_err) {
      // Tracker not running right now — stay quiet and try again on the
      // next event or heartbeat (lastKey is unchanged on purpose).
      return false;
    }
  }

  async function refreshAndReport(force) {
    const state = await collectCurrent();
    if (!state) return false;
    return postReport(state, !!force);
  }

  // Coalesce bursts of browser events (a loading page fires several).
  function reportSoon() {
    if (timer !== null) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      refreshAndReport(false).catch(() => {});
    }, DEBOUNCE_MS);
  }

  // Make sure the 30-second heartbeat alarm exists (without resetting
  // an alarm that is already running).
  async function ensureHeartbeat() {
    try {
      const existing = await chrome.alarms.get(HEARTBEAT_ALARM);
      if (!existing) {
        await chrome.alarms.create(HEARTBEAT_ALARM, { periodInMinutes: 0.5 });
      }
    } catch (_err) {}
  }

  // Register every listener once, synchronously, as the service worker
  // starts. None of these ever read page content — only which tab/window
  // is active and its address.
  function registerListeners() {
    const on = (event, handler) => {
      try {
        if (event && typeof event.addListener === "function") event.addListener(handler);
      } catch (_err) {}
    };
    on(chrome.tabs && chrome.tabs.onActivated, () => reportSoon());
    on(chrome.tabs && chrome.tabs.onUpdated, () => reportSoon());
    on(chrome.tabs && chrome.tabs.onRemoved, () => reportSoon());
    on(chrome.windows && chrome.windows.onFocusChanged, () => reportSoon());
    on(chrome.windows && chrome.windows.onRemoved, () => reportSoon());
    on(chrome.alarms && chrome.alarms.onAlarm, (alarm) => {
      if (alarm && alarm.name === HEARTBEAT_ALARM) refreshAndReport(true).catch(() => {});
    });
    on(chrome.runtime && chrome.runtime.onStartup, () => {
      ensureHeartbeat();
      refreshAndReport(true).catch(() => {});
    });
    on(chrome.runtime && chrome.runtime.onInstalled, () => {
      ensureHeartbeat();
      refreshAndReport(true).catch(() => {});
    });
  }

  return {
    collectCurrent,
    postReport,
    refreshAndReport,
    reportSoon,
    ensureHeartbeat,
    registerListeners,
    _state: () => ({ lastKey, hasTimer: timer !== null }),
  };
}

// ---- Real browser wiring (skipped when the file is imported by tests) ----
if (typeof chrome !== "undefined" && chrome && chrome.runtime && chrome.tabs &&
    chrome.windows && chrome.alarms) {
  const bridge = createBridge({
    chrome,
    fetchImpl: (url, init) => fetch(url, init),
    userAgent: (typeof navigator !== "undefined" && navigator.userAgent) || "",
    hasBrave: typeof navigator !== "undefined" && !!(navigator && navigator.brave),
  });
  bridge.registerListeners();          // synchronous, so no event is missed
  bridge.ensureHeartbeat();
  bridge.refreshAndReport(true).catch(() => {});
}
