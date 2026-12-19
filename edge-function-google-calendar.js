// ============================================================
//  google-calendar — a Supabase Edge Function (Deno).
//
//  JOB: connect the owner's Google Calendar and keep it in step
//  with the habits that have a time of day. Each timed habit
//  becomes ONE recurring event (30 minutes long, in the habit's
//  color) on the owner's primary Google Calendar.
//
//  WHY A SERVER FUNCTION? Two secrets are needed to talk to
//  Google — the OAuth client secret, and the long-lived "refresh
//  token" Google hands back after the owner taps Allow. Neither
//  may ever live in the web page. They live here instead:
//    - GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET: Edge Function
//      secrets (set in the dashboard, never in any file).
//    - refresh token: the calendar_credentials table, which the
//      browser is not allowed to read (server-only).
//
//  SECRETS IT NEEDS (dashboard → Edge Functions → Secrets):
//    GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET
//    (optional) APP_URL — where to send the browser back;
//               defaults to the live app address below.
//    (optional) GOOGLE_REDIRECT_URI — only if the function is
//               ever renamed or served from a custom domain.
//  SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided
//  automatically by Supabase when the function runs.
//
//  DEPLOY: Edge Functions → Deploy a new function → Via Editor
//  → name it EXACTLY  google-calendar  → paste this file →
//  Deploy → then switch OFF "Verify JWT" for this function.
//  (Google's redirect back carries no Supabase login, so the
//   function checks logins itself — see userFromRequest below.)
//
//  HOW THE HANDSHAKE WORKS, IN PLAIN ENGLISH:
//    1. The app asks this function for a "connect" link. We make
//       a one-time ticket (state) tied to the signed-in user and
//       hand back Google's "allow access" address.
//    2. The browser goes to Google. If the owner taps Allow,
//       Google sends the browser back here with a code.
//    3. This function checks the ticket, swaps the code for
//       tokens, and keeps the refresh token in a server-only
//       table. The browser is sent back to the app.
//    4. Later the app asks this function to "sync". We load the
//       owner's timed habits, compare them with what we already
//       put in Google Calendar, and add / update / delete events.
// ============================================================

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// ---------- Fixed addresses (none of these are secrets) ----------

const GOOGLE_AUTH_URL   = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL  = "https://oauth2.googleapis.com/token";
const GOOGLE_REVOKE_URL = "https://oauth2.googleapis.com/revoke";
const CALENDAR_API      = "https://www.googleapis.com/calendar/v3/calendars/primary/events";

// The function's own name in the Supabase dashboard. Google sends
// the browser back to  <project-url>/functions/v1/google-calendar
// — so this must match the deployed name to the letter.
const FUNCTION_SLUG = "google-calendar";

const DEFAULT_APP_URL = "https://iscarus-stack.github.io/habit-tracker/";
const EVENT_MINUTES   = 30;   // how long each habit session lasts
const STATE_MINUTES   = 15;   // how long a Connect link stays valid

// What we ask Google for:
//   calendar.events -> view and edit events (outbound sync now,
//                      and reading events for inbound later)
//   openid + userinfo.email -> only so we can show WHICH Google
//                      account is connected
const SCOPES = [
  "openid",
  "https://www.googleapis.com/auth/userinfo.email",
  "https://www.googleapis.com/auth/calendar.events",
];

// The app's 8 habit colors -> Google Calendar's 11 event colors.
const GOOGLE_COLORS = {
  blue:   "9",   // Blueberry
  green:  "10",  // Basil
  teal:   "7",   // Peacock
  orange: "6",   // Tangerine
  red:    "11",  // Tomato
  pink:   "4",   // Flamingo
  purple: "3",   // Grape
  slate:  "8",   // Graphite
};

// The browser is on a different address (GitHub Pages), so every
// JSON answer must say "yes, this page may read me". Safe here:
// the private actions require the user's own login token, which a
// stranger's web page never has.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

// ---------- Small settings helpers (read at call time) ----------

function clientId()     { return (Deno.env.get("GOOGLE_CLIENT_ID") || "").trim(); }
function clientSecret() { return (Deno.env.get("GOOGLE_CLIENT_SECRET") || "").trim(); }
function appUrl()       { return (Deno.env.get("APP_URL") || DEFAULT_APP_URL).trim(); }

// The exact address Google must send the browser back to. It has
// to match, character for character, the "Authorized redirect URI"
// saved in the Google Cloud Console.
function redirectUri() {
  const custom = (Deno.env.get("GOOGLE_REDIRECT_URI") || "").trim();
  if (custom) return custom;
  const base = (Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/, "");
  return base + "/functions/v1/" + FUNCTION_SLUG;
}

// ---------- Tiny HTTP helpers ----------

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...CORS },
  });
}

// Send the browser back to the app with a short note in the address:
//   ...habit-tracker/?calendar=connected
//   ...habit-tracker/?calendar=error&reason=cancelled
function backToApp(kind, reason) {
  const target = new URL(appUrl());
  target.searchParams.set("calendar", kind);
  if (reason) target.searchParams.set("reason", reason);
  return new Response(null, {
    status: 302,
    headers: { Location: target.toString(), "Cache-Control": "no-store" },
  });
}

// Supabase answers "table not found" in a couple of shapes.
function isMissingTable(error) {
  if (!error) return false;
  const text = (error.message || "") + " " + (error.details || "");
  return error.code === "42P01" || error.code === "PGRST205" ||
    /could not find the table|does not exist/i.test(text);
}

function randomState() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function validTimeZone(tz) {
  if (!tz || typeof tz !== "string") return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch (_err) {
    return false;
  }
}

// The email inside Google's signed "id_token" (a JWT). It is only
// used for the friendly "Connected as you@gmail.com" line.
function emailFromIdToken(idToken) {
  try {
    const part = String(idToken).split(".")[1];
    if (!part) return null;
    const b64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const pad = "=".repeat((4 - (b64.length % 4)) % 4);
    const bin = atob(b64 + pad);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const payload = JSON.parse(new TextDecoder().decode(bytes));
    return typeof payload.email === "string" ? payload.email : null;
  } catch (_err) {
    return null;
  }
}

// ============================================================
//  PURE HELPERS: turning a habit into a Google Calendar event.
//  (No network, no database — easy to reason about and test.)
// ============================================================

function pad2(n) { return String(n).padStart(2, "0"); }
function ymd(p) { return String(p.y) + "-" + pad2(p.m) + "-" + pad2(p.d); }

// "7:30" or "07:30" -> { h: 7, m: 30 }; anything else -> null.
function parseTime(text) {
  if (typeof text !== "string") return null;
  const match = text.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return { h: h, m: m };
}

// "What calendar date is it RIGHT NOW in the owner's time zone?"
// (The server runs on UTC, which may already be tomorrow there.)
function datePartsInZone(now, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timeZone, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const map = {};
  for (const p of parts) map[p.type] = p.value;
  return { y: Number(map.year), m: Number(map.month), d: Number(map.day) };
}

function addDays(p, amount) {
  const t = new Date(Date.UTC(p.y, p.m - 1, p.d + amount));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

// The Google recurrence rule for a habit's schedule.
function rruleFor(schedule) {
  const s = schedule || "daily";
  if (s.indexOf("weekly:") === 0) {
    const n = Number(s.slice(7));
    if (Number.isInteger(n) && n >= 0 && n <= 6) {
      return "RRULE:FREQ=WEEKLY;BYDAY=" + ["SU", "MO", "TU", "WE", "TH", "FR", "SA"][n];
    }
    return "RRULE:FREQ=DAILY";
  }
  if (s.indexOf("monthly:") === 0) {
    const n = Number(s.slice(8));
    if (Number.isInteger(n) && n >= 1 && n <= 31) {
      return "RRULE:FREQ=MONTHLY;BYMONTHDAY=" + n;
    }
    return "RRULE:FREQ=DAILY";
  }
  return "RRULE:FREQ=DAILY";
}

// The first date the recurring event should land on. Google needs
// the event's start date to fit its rule: a "day 31 of each month"
// habit can't start on a 30-day month's day.
function firstOccurrenceDate(schedule, today) {
  const s = schedule || "daily";
  const base = Date.UTC(today.y, today.m - 1, today.d);

  if (s.indexOf("weekly:") === 0) {
    const target = Number(s.slice(7));
    if (Number.isInteger(target) && target >= 0 && target <= 6) {
      const delta = (target - new Date(base).getUTCDay() + 7) % 7;
      return addDays(today, delta);
    }
    return today;
  }

  if (s.indexOf("monthly:") === 0) {
    const want = Number(s.slice(8));
    if (Number.isInteger(want) && want >= 1 && want <= 31) {
      let yy = today.y;
      let mm = today.m;
      // Look at this month, then the next, ... until a month has
      // that day AND that day hasn't already passed this month.
      for (let i = 0; i < 24; i++) {
        const daysInMonth = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
        const alreadyPassed = (yy === today.y && mm === today.m && want < today.d);
        if (daysInMonth >= want && !alreadyPassed) return { y: yy, m: mm, d: want };
        mm++;
        if (mm > 12) { mm = 1; yy++; }
      }
    }
    return today;
  }

  return today;   // daily
}

// Build the exact event Google Calendar should store, or null if
// the habit has no time of day (then it is not a calendar habit).
function buildEvent(habit, timeZone, now = new Date()) {
  const hm = parseTime(habit.time_of_day);
  if (!hm) return null;

  const today = datePartsInZone(now, timeZone);
  const first = firstOccurrenceDate(habit.schedule, today);

  // End time = start + 30 minutes. Done on a "calendar clock" in
  // UTC so 23:45 -> 00:15 rolls over to the next day correctly.
  const endClock = new Date(Date.UTC(first.y, first.m - 1, first.d, hm.h, hm.m) + EVENT_MINUTES * 60000);
  const endDate = ymd({ y: endClock.getUTCFullYear(), m: endClock.getUTCMonth() + 1, d: endClock.getUTCDate() });
  const endTime = pad2(endClock.getUTCHours()) + ":" + pad2(endClock.getUTCMinutes()) + ":00";

  const event = {
    summary: habit.name,
    description: "Tracked in My Habit Tracker" +
      (habit.category && habit.category !== "General" ? " · " + habit.category : ""),
    start: { dateTime: ymd(first) + "T" + pad2(hm.h) + ":" + pad2(hm.m) + ":00", timeZone: timeZone },
    end:   { dateTime: endDate + "T" + endTime, timeZone: timeZone },
    recurrence: [rruleFor(habit.schedule)],
    reminders: { useDefault: true },
    extendedProperties: { private: { habitTrackerHabitId: String(habit.id) } },
  };
  const colorId = GOOGLE_COLORS[habit.color];
  if (colorId) event.colorId = colorId;
  return event;
}

// A short fingerprint of everything we send to Google. If it hasn't
// changed since last time, the event doesn't need rewriting.
function eventSignature(event) {
  return JSON.stringify([
    event.summary,
    event.description,
    event.start.dateTime, event.start.timeZone,
    event.end.dateTime, event.end.timeZone,
    event.recurrence,
    event.colorId || "",
  ]);
}

// ============================================================
//  TALKING TO GOOGLE
// ============================================================

// Trade the stored refresh token for a fresh 1-hour access token.
async function freshAccessToken(refreshToken, cid, csec) {
  let res, data;
  try {
    res = await fetch(GOOGLE_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: cid,
        client_secret: csec,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }),
    });
    data = await res.json().catch(() => ({}));
  } catch (_err) {
    const e = new Error("Couldn't reach Google.");
    e.code = "network";
    throw e;
  }
  if (!res.ok || !data.access_token) {
    const e = new Error(data.error_description || data.error || "Google refused the token request.");
    e.code = data.error || "token_failed";
    throw e;
  }
  return data.access_token;
}

// One Calendar API call. Never throws — always reports back
// { ok, status, data } so the sync loop can keep going.
async function gcal(accessToken, method, suffix, payload) {
  try {
    const res = await fetch(CALENDAR_API + suffix, {
      method: method,
      headers: {
        "Authorization": "Bearer " + accessToken,
        "Content-Type": "application/json",
      },
      body: payload ? JSON.stringify(payload) : undefined,
    });
    if (res.status === 204) return { ok: true, status: 204, data: null };
    let data = null;
    try { data = await res.json(); } catch (_err) { data = null; }
    return { ok: res.ok, status: res.status, data: data };
  } catch (_err) {
    return { ok: false, status: 0, data: { error: { message: "Couldn't reach Google Calendar." } } };
  }
}

// ============================================================
//  THE ACTIONS (each one answers one request from the app)
// ============================================================

async function actionStatus(admin, user) {
  const configured = Boolean(clientId() && clientSecret());
  const { data: cred, error } = await admin
    .from("calendar_credentials")
    .select("calendar_email, needs_reconnect")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    if (isMissingTable(error)) return json({ ok: true, configured: configured, connected: false, setup_needed: true });
    return json({ ok: false, message: "Couldn't check the calendar connection — " + error.message });
  }

  let linked = 0;
  const { count, error: linkErr } = await admin
    .from("habit_calendar_events")
    .select("habit_id", { count: "exact", head: true })
    .eq("user_id", user.id);
  if (!linkErr) linked = count || 0;

  return json({
    ok: true,
    configured: configured,
    connected: Boolean(cred),
    email: (cred && cred.calendar_email) || "",
    needs_reconnect: Boolean(cred && cred.needs_reconnect),
    linked: linked,
  });
}

async function actionConnectUrl(admin, user) {
  const cid = clientId();
  const csec = clientSecret();
  if (!cid || !csec) {
    return json({
      ok: false,
      missing_secrets: true,
      message: "Google Calendar isn't set up on the server yet — add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in Supabase (CALENDAR-SYNC-GUIDE.md, Part B).",
    });
  }

  // A one-time ticket, good for 15 minutes, tied to THIS user.
  const state = randomState();
  const expiresAt = new Date(Date.now() + STATE_MINUTES * 60000).toISOString();
  const { error } = await admin
    .from("calendar_oauth_states")
    .insert({ state: state, user_id: user.id, expires_at: expiresAt });

  if (error) {
    if (isMissingTable(error)) {
      return json({ ok: false, setup_needed: true, message: "The calendar database tables are missing — run calendar-sync-setup.sql in Supabase's SQL editor." });
    }
    return json({ ok: false, message: "Couldn't start the Google connection — " + error.message });
  }

  // Housekeeping: old tickets are useless; don't let them pile up.
  await admin.from("calendar_oauth_states").delete().lt("expires_at", new Date().toISOString());

  const params = new URLSearchParams({
    client_id: cid,
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: SCOPES.join(" "),
    access_type: "offline",     // ask for a refresh token
    prompt: "consent",          // make sure Google hands one over every time
    include_granted_scopes: "true",
    state: state,
  });
  return json({ ok: true, url: GOOGLE_AUTH_URL + "?" + params.toString() });
}

// Google sends the browser here (a plain GET, no Supabase login).
// Protected by the one-time ticket we created a moment ago.
async function handleCallback(url, admin) {
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");

  // A plain visit (no code, no error) is just a friendly health check.
  if (!code && !state && !error) {
    return new Response("Habit Tracker Google Calendar endpoint is running.", {
      status: 200,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  if (error) return backToApp("error", error === "access_denied" ? "cancelled" : error);
  if (!code || !state) return backToApp("error", "bad_callback");

  // 1. Find and burn the one-time ticket.
  const { data: ticket, error: ticketErr } = await admin
    .from("calendar_oauth_states")
    .select("state, user_id, expires_at")
    .eq("state", state)
    .maybeSingle();
  if (ticketErr) {
    console.error("google-calendar callback: state lookup failed:", ticketErr.message);
    return backToApp("error", "database");
  }
  if (!ticket) return backToApp("error", "expired");
  await admin.from("calendar_oauth_states").delete().eq("state", state);
  if (new Date(ticket.expires_at).getTime() < Date.now()) return backToApp("error", "expired");

  const cid = clientId();
  const csec = clientSecret();
  if (!cid || !csec) return backToApp("error", "server_not_configured");

  // 2. Swap the one-time code for tokens.
  let tokens = null;
  try {
    const res = await fetch(GOOGLE_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code: code,
        client_id: cid,
        client_secret: csec,
        redirect_uri: redirectUri(),
        grant_type: "authorization_code",
      }),
    });
    tokens = await res.json().catch(() => ({}));
    if (!res.ok) {
      console.error("google-calendar token exchange failed:", tokens.error, tokens.error_description);
      return backToApp("error", "token_exchange_failed");
    }
  } catch (err) {
    console.error("google-calendar token exchange crashed:", err && err.message);
    return backToApp("error", "network");
  }
  if (!tokens.refresh_token) return backToApp("error", "no_refresh_token");

  // 3. Keep the refresh token where only the server can reach it.
  const now = new Date().toISOString();
  const { error: saveErr } = await admin
    .from("calendar_credentials")
    .upsert({
      user_id: ticket.user_id,
      provider: "google",
      refresh_token: tokens.refresh_token,
      calendar_email: emailFromIdToken(tokens.id_token),
      needs_reconnect: false,
      connected_at: now,
      updated_at: now,
    }, { onConflict: "user_id" });

  if (saveErr) {
    console.error("google-calendar could not save credentials:", saveErr.message);
    return backToApp("error", "save_failed");
  }
  return backToApp("connected");
}

// Remember which event belongs to which habit (and what we sent, so
// an unchanged habit costs nothing next time).
async function saveLink(admin, userId, habitId, eventId, signature) {
  const { error } = await admin
    .from("habit_calendar_events")
    .upsert({
      habit_id: habitId,
      user_id: userId,
      provider: "google",
      event_id: eventId,
      signature: signature,
      synced_at: new Date().toISOString(),
    }, { onConflict: "habit_id" });
  if (error) console.error("google-calendar: could not save sync link:", error.message);
}

async function resolveTimeZone(requested, admin, user) {
  if (validTimeZone(requested)) return requested;
  const { data } = await admin
    .from("user_settings")
    .select("timezone")
    .eq("user_id", user.id)
    .maybeSingle();
  if (data && validTimeZone(data.timezone)) return data.timezone;
  return "UTC";
}

async function actionSync(admin, user, body) {
  const cid = clientId();
  const csec = clientSecret();
  if (!cid || !csec) {
    return json({ ok: false, message: "Google Calendar isn't set up on the server yet — add the Google keys in Supabase (CALENDAR-SYNC-GUIDE.md, Part B)." });
  }

  const { data: cred, error: credErr } = await admin
    .from("calendar_credentials")
    .select("refresh_token, calendar_email, needs_reconnect")
    .eq("user_id", user.id)
    .maybeSingle();
  if (credErr) {
    if (isMissingTable(credErr)) return json({ ok: false, setup_needed: true, message: "The calendar database tables are missing — run calendar-sync-setup.sql in Supabase's SQL editor." });
    return json({ ok: false, message: "Couldn't read the calendar connection — " + credErr.message });
  }
  if (!cred) return json({ ok: false, not_connected: true, message: "Connect Google Calendar first (⚙ Settings → Google Calendar)." });

  // 1. Fresh access token for this run.
  let accessToken;
  try {
    accessToken = await freshAccessToken(cred.refresh_token, cid, csec);
  } catch (err) {
    if (err.code === "invalid_grant") {
      // Expired (7-day Testing limit) or revoked by the owner in
      // their Google account. Flag it so the app says "reconnect".
      await admin.from("calendar_credentials")
        .update({ needs_reconnect: true, updated_at: new Date().toISOString() })
        .eq("user_id", user.id);
      return json({
        ok: false,
        needs_reconnect: true,
        message: "Your Google Calendar connection expired — open ⚙ Settings and tap Connect Google Calendar to renew it.",
      });
    }
    if (err.code === "invalid_client") {
      return json({ ok: false, message: "Google rejected the server's client ID or secret — recheck GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in Supabase." });
    }
    return json({ ok: false, message: "Couldn't reach Google — " + (err.message || "try again in a moment.") });
  }

  // 2. Which time zone should the events live in? (The app sends
  //    the browser's own zone with every sync request.)
  const timeZone = await resolveTimeZone(body && body.timezone, admin, user);

  // 3. Load the owner's habits and what we already synced.
  const { data: habits, error: habitsErr } = await admin
    .from("habits")
    .select("id, name, category, schedule, time_of_day, color")
    .eq("user_id", user.id)
    .order("id");
  if (habitsErr) return json({ ok: false, message: "Couldn't read your habits — " + habitsErr.message });

  const { data: links, error: linksErr } = await admin
    .from("habit_calendar_events")
    .select("habit_id, event_id, signature")
    .eq("user_id", user.id);
  if (linksErr) {
    if (isMissingTable(linksErr)) return json({ ok: false, setup_needed: true, message: "The calendar database tables are missing — run calendar-sync-setup.sql in Supabase's SQL editor." });
    return json({ ok: false, message: "Couldn't read the sync map — " + linksErr.message });
  }

  const linkByHabit = new Map((links || []).map((l) => [Number(l.habit_id), l]));
  const habitById = new Map((habits || []).map((h) => [Number(h.id), h]));

  const counts = { created: 0, updated: 0, removed: 0, unchanged: 0, failed: 0, total: 0 };
  let detail = "";
  const noteFailure = (where, res) => {
    counts.failed++;
    const msg = (res && res.data && res.data.error && res.data.error.message) || ("HTTP " + (res && res.status));
    if (!detail) detail = msg;
    console.error("google-calendar:", where, "->", msg);
  };

  // 4. Add / update every habit that has a time of day.
  for (const habit of habits || []) {
    const event = buildEvent(habit, timeZone);
    if (!event) continue;                 // no time of day -> not a calendar habit
    counts.total++;
    const signature = eventSignature(event);
    const link = linkByHabit.get(Number(habit.id));

    try {
      if (!link) {
        // First time we see this habit: create its event.
        const res = await gcal(accessToken, "POST", "", event);
        if (!res.ok) { noteFailure("create habit " + habit.id, res); continue; }
        await saveLink(admin, user.id, habit.id, res.data.id, signature);
        counts.created++;
        continue;
      }

      // Already linked once. Is the event still in Google Calendar?
      const existing = await gcal(accessToken, "GET", "/" + encodeURIComponent(link.event_id));
      if (existing.status === 404 || existing.status === 410) {
        // The owner deleted it in Google Calendar — put it back.
        const res = await gcal(accessToken, "POST", "", event);
        if (!res.ok) { noteFailure("recreate habit " + habit.id, res); continue; }
        await saveLink(admin, user.id, habit.id, res.data.id, signature);
        counts.created++;
      } else if (!existing.ok) {
        noteFailure("check habit " + habit.id, existing);
      } else if (link.signature !== signature) {
        // The habit changed (name, time, repeat, color, time zone).
        const res = await gcal(accessToken, "PUT", "/" + encodeURIComponent(link.event_id), event);
        if (!res.ok) {
          if (res.status === 404 || res.status === 410) {
            const again = await gcal(accessToken, "POST", "", event);
            if (!again.ok) { noteFailure("recreate habit " + habit.id, again); continue; }
            await saveLink(admin, user.id, habit.id, again.data.id, signature);
            counts.created++;
          } else {
            noteFailure("update habit " + habit.id, res);
          }
          continue;
        }
        await saveLink(admin, user.id, habit.id, link.event_id, signature);
        counts.updated++;
      } else {
        counts.unchanged++;
      }
    } catch (err) {
      counts.failed++;
      if (!detail) detail = String((err && err.message) || err);
      console.error("google-calendar: habit", habit.id, "crashed:", detail);
    }
  }

  // 5. Remove events whose habit lost its time or was deleted.
  for (const link of links || []) {
    const habit = habitById.get(Number(link.habit_id));
    if (habit && parseTime(habit.time_of_day)) continue;   // still timed -> handled above
    try {
      const res = await gcal(accessToken, "DELETE", "/" + encodeURIComponent(link.event_id));
      if (res.ok || res.status === 404 || res.status === 410) {
        await admin.from("habit_calendar_events").delete().eq("habit_id", link.habit_id).eq("user_id", user.id);
        counts.removed++;
      } else {
        noteFailure("remove habit " + link.habit_id, res);
      }
    } catch (err) {
      counts.failed++;
      if (!detail) detail = String((err && err.message) || err);
    }
  }

  return json({
    ok: true,
    created: counts.created,
    updated: counts.updated,
    removed: counts.removed,
    unchanged: counts.unchanged,
    failed: counts.failed,
    total: counts.total,
    detail: detail,
    timezone: timeZone,
    email: cred.calendar_email || "",
    linked: counts.total,
  });
}

async function actionDisconnect(admin, user) {
  const { data: cred } = await admin
    .from("calendar_credentials")
    .select("refresh_token")
    .eq("user_id", user.id)
    .maybeSingle();

  if (cred && cred.refresh_token) {
    // Best effort: tell Google to forget our key too.
    try {
      await fetch(GOOGLE_REVOKE_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ token: cred.refresh_token }),
      });
    } catch (_err) { /* even if Google can't be reached, forget it here */ }
  }

  const { error } = await admin.from("calendar_credentials").delete().eq("user_id", user.id);
  if (error) return json({ ok: false, message: "Couldn't disconnect — " + error.message });

  // Note: the habit <-> event map is deliberately KEPT, so a later
  // reconnect recognizes the events it already made (no duplicates).
  return json({ ok: true, message: "Disconnected. Events already in Google Calendar stay there until you reconnect." });
}

// ============================================================
//  WHO IS CALLING?  (our own login check)
// ============================================================
// The platform's "Verify JWT" switch is OFF for this function
// because Google's redirect back cannot carry a Supabase login.
// So for the private actions we check the caller's token here:
// ask Supabase Auth who it belongs to. No token, no answer.
async function userFromRequest(req, admin) {
  const header = req.headers.get("Authorization") || req.headers.get("authorization") || "";
  const token = header.indexOf("Bearer ") === 0 ? header.slice(7).trim() : "";
  if (!token) return null;
  try {
    const { data, error } = await admin.auth.getUser(token);
    if (error || !data || !data.user) return null;
    return data.user;
  } catch (_err) {
    return null;
  }
}

// ============================================================
//  THE FRONT DOOR
// ============================================================
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });

  const url = new URL(req.url);
  const admin = createClient(
    Deno.env.get("SUPABASE_URL"),
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
    { auth: { persistSession: false, autoRefreshToken: false } }
  );

  // Google's redirect back arrives as a plain browser GET.
  if (req.method === "GET") return await handleCallback(url, admin);

  if (req.method !== "POST") return json({ ok: false, message: "Use POST for calendar actions." }, 405);

  const user = await userFromRequest(req, admin);
  if (!user) return json({ ok: false, message: "Please sign in again — your session wasn't accepted." }, 401);

  let body = {};
  try { body = await req.json(); } catch (_err) { body = {}; }
  const action = body && body.action;

  if (action === "status")       return await actionStatus(admin, user);
  if (action === "connect-url")  return await actionConnectUrl(admin, user);
  if (action === "sync")         return await actionSync(admin, user, body);
  if (action === "disconnect")   return await actionDisconnect(admin, user);
  return json({ ok: false, message: "Unknown action." }, 400);
});
