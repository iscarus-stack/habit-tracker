// ============================================================
//  THE SERVICE WORKER — the app's "on-call assistant".
//
//  The browser keeps this little helper alive even when the app
//  page is closed. Phones require one before they will treat a
//  website as a real, installable app. Ours does two jobs:
//
//    1. Certifies the app as installable (icon, full-screen).
//    2. Keeps a small offline copy of the app's "shell" — the
//       page and its pictures — so the app opens instantly and
//       even works with no connection. Your HABITS themselves
//       always come live from the database, never from this
//       cache, so they're never stale.
// ============================================================

const CACHE = "habit-tracker-v1";

// The shell files we keep a copy of.
const SHELL = [
  "./",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png"
];

// Install: save the shell once, then take charge immediately.
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)));
  self.skipWaiting();
});

// Activate: throw away any older cache versions.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Fetch: decide what to do for every file the app asks for.
self.addEventListener("fetch", (event) => {
  // Rule 1: anything belonging to the database (a different
  // "origin") is none of our business — always let it through live.
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Rule 2: the app page itself — network first, so updates from
  // GitHub arrive immediately; the cached copy is only a fallback
  // for when you're completely offline.
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((c) => c.put(event.request, copy));
          return response;
        })
        .catch(() => caches.match(event.request).then((m) => m || caches.match("./")))
    );
    return;
  }

  // Rule 3: icons and the manifest — they almost never change,
  // so serve the cached copy instantly and refresh it quietly.
  event.respondWith(
    caches.match(event.request).then((m) => {
      if (m) return m;
      return fetch(event.request).then((response) => {
        const copy = response.clone();
        caches.open(CACHE).then((c) => c.put(event.request, copy));
        return response;
      });
    })
  );
});

// ============================================================
//  FUTURE: real push notifications. These handlers sleep until
//  a server starts sending pushes (backlog item 2: a Supabase
//  Edge Function on a daily schedule). They are wired up NOW so
//  that day needs no changes to this file.
// ============================================================
self.addEventListener("push", (event) => {
  let body = "Time to tick your habits!";
  try {
    const data = event.data.json();
    if (data && data.body) body = data.body;
  } catch (err) {}
  event.waitUntil(
    self.registration.showNotification("🔥 Habit Tracker", {
      body: body,
      icon: "icon-192.png",
      badge: "icon-192.png"
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(clients.openWindow("./"));
});
