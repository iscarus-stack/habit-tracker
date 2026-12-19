// ============================================================
//  send-habit-reminders — a Supabase Edge Function (Deno).
//
//  JOB: called every 15 minutes by the scheduler. For every
//  device that asked for phone reminders, check whether it is
//  the OWNER'S reminder time (in their own time zone) — and if
//  so, buzz that phone even though the app is fully closed.
//
//  SECRETS IT NEEDS (set in the dashboard, never in code):
//    VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT
//  (SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided
//   automatically by Supabase when the function runs.)
//
//  Deployed via: dashboard → Edge Functions → Deploy a new
//  function → Via Editor → name it  send-habit-reminders  →
//  paste this whole file → Deploy function.
// ============================================================

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import * as webpush from "jsr:@negrel/webpush";

// ---- key helpers: VAPID keys arrive as base64url strings ----

function base64urlToBytes(b64url) {
  const pad = "=".repeat((4 - (b64url.length % 4)) % 4);
  const b64 = b64url.replace(/-/g, "+").replace(/_/g, "/") + pad;
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function bytesToBase64url(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// Convert the standard VAPID pair into the JWK shapes the
// webpush library wants.
function vapidToJwk(publicB64url, privateB64url) {
  const pub = base64urlToBytes(publicB64url);
  if (pub.byteLength !== 65) throw new Error("Bad VAPID public key length");
  const x = bytesToBase64url(pub.slice(1, 33));
  const y = bytesToBase64url(pub.slice(33, 65));
  const d = bytesToBase64url(base64urlToBytes(privateB64url));
  return {
    publicKey: { kty: "EC", crv: "P-256", alg: "ES256", x, y, key_ops: ["verify"], ext: true },
    privateKey: { kty: "EC", crv: "P-256", alg: "ES256", x, y, d, key_ops: ["sign"], ext: true },
  };
}

// Minutes since midnight, in a given time zone.
function localMinutes(timeZone) {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: timeZone, hour: "2-digit", minute: "2-digit", hour12: false,
    }).format(new Date()).split(":");
    return Number(parts[0]) * 60 + Number(parts[1]);
  } catch (err) {
    return null; // unknown zone name — skip this user safely
  }
}

Deno.serve(async (req) => {
  // The scheduler calls with the server's own key (service role),
  // so we may read everyone's subscriptions and settings.
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL"),
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")
  );

  // Everyone's saved reminder times, in a lookup map.
  const { data: settingRows } = await supabase
    .from("user_settings")
    .select("user_id, reminder_time, timezone");
  const settingsByUser = new Map((settingRows || []).map((s) => [s.user_id, s]));

  const { data: subs, error } = await supabase
    .from("push_subscriptions")
    .select("id, user_id, endpoint, keys");

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }
  if (!subs || subs.length === 0) {
    return new Response(JSON.stringify({ sent: 0, skipped: 0, expired: 0 }), { status: 200 });
  }

  // Unlock the push machinery with the VAPID keys.
  const jwk = vapidToJwk(
    Deno.env.get("VAPID_PUBLIC_KEY"),
    Deno.env.get("VAPID_PRIVATE_KEY")
  );
  const vapidKeys = await webpush.importVapidKeys(jwk, { extractable: false });
  const appServer = await webpush.ApplicationServer.new({
    contactInformation: Deno.env.get("VAPID_SUBJECT") || "mailto:hello@example.com",
    vapidKeys,
  });

  let sent = 0;
  let skipped = 0;
  let expired = 0;

  for (const sub of subs) {
    const settings = settingsByUser.get(sub.user_id);
    const reminderTime = (settings && settings.reminder_time) || "20:00";
    const timeZone = (settings && settings.timezone) || "UTC";

    const parts = reminderTime.split(":").map(Number);
    const reminderMinutes = parts[0] * 60 + parts[1];
    const nowMinutes = localMinutes(timeZone);
    if (nowMinutes === null) { skipped++; continue; }

    // We're woken every 15 minutes. Only buzz inside this hour's
    // 15-minute window — one clean nudge per user per day.
    if (nowMinutes < reminderMinutes || nowMinutes >= reminderMinutes + 15) {
      skipped++;
      continue;
    }

    const keys = typeof sub.keys === "string" ? JSON.parse(sub.keys) : sub.keys;
    const toB64url = (s) => s.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const subscriber = appServer.subscribe({
      endpoint: sub.endpoint,
      keys: { p256dh: toB64url(keys.p256dh), auth: toB64url(keys.auth) },
    });

    try {
      await subscriber.pushTextMessage(
        JSON.stringify({
          title: "🔥 Habit Tracker",
          body: "Time to tick your habits — your streak is waiting.",
          icon: "icon-192.png",
        }),
        {}
      );
      sent++;
    } catch (err) {
      // 404/410 means the device unsubscribed behind our back —
      // the polite move is to forget its address.
      const msg = String((err && err.message) || err);
      if ((err && (err.status === 404 || err.status === 410)) || msg.includes("404") || msg.includes("410")) {
        await supabase.from("push_subscriptions").delete().eq("id", sub.id);
        expired++;
      } else {
        skipped++;
      }
    }
  }

  return new Response(JSON.stringify({ sent, skipped, expired }), { status: 200 });
});
