# Google Calendar Sync — one-time setup guide

**What this adds:** every habit that has a **time of day** becomes a real
recurring event in your Google Calendar (30 minutes long, in the habit's
color). Edit the habit and the event updates; delete the habit (or
remove its time) and the event disappears. It all happens automatically
a second or two after you change something in the app.

**Time needed:** about 15–20 minutes, once.
**Do the parts in order:** A (Google) → B (Supabase) → C (GitHub) → D (connect in the app).

You can do Part A on a computer or a phone. Part B and C are easier on a
computer, but both work on a phone browser too.

> **Golden rule:** the Google **Client secret** is a real secret. Paste it
> straight into Supabase (Part B) — never into a file, a commit, or a chat.

---

## PART A — Google Cloud Console (~10 min)

Sign in at **console.cloud.google.com** with the Google account whose
calendar should receive the events.

### A1. Create a project
1. At the top of the page, click the project picker (it says "Select a
   project" the first time).
2. Click **New project**.
3. **Project name:** `Habit Tracker` → click **Create**.
4. Wait a few seconds. In the notification (or the top bar picker), select
   **Habit Tracker**.
5. **Check the project picker at the top says "Habit Tracker" before every
   step below** — the console loves to stay on the wrong project.

### A2. Turn on the Google Calendar API
1. Left menu (☰) → **APIs & Services** → **Library**.
2. Search for **Google Calendar API** → click it.
3. Click **Enable** (wait until it says the API is enabled).

### A3. Set up the consent screen (Google Auth Platform)
1. Left menu (☰) → **Google Auth Platform** (it may appear as
   *APIs & Services → OAuth consent screen*) → click **Get started**.
2. **App information:** App name `Habit Tracker`; User support email =
   your Gmail → **Next**.
3. **Audience:** choose **External** → **Next**.
4. **Contact information:** your Gmail → **Next**.
5. **Finish:** tick the agreement checkbox → **Continue** → **Create**.

### A4. Add yourself as a test user
1. **Google Auth Platform → Audience**.
2. Under **Test users**, click **Add users**.
3. Type your Gmail address → **Save**.
   (If you might connect a second Google account later, add it here too.)

### A5. Declare the permission the app asks for
1. **Google Auth Platform → Data Access** → **Add or remove scopes**.
2. Tick the basic ones if they are listed and not ticked yet:
   `openid`, `.../auth/userinfo.email` (and `.../auth/userinfo.profile`
   if shown).
3. In the **Manually add scopes** box, paste exactly:
   ```
   https://www.googleapis.com/auth/calendar.events
   ```
   → click **Add to table**.
4. Click **Update**, then **Save**.
   (This one permission lets the app add, change and remove events —
   and later read your events for in-app display. It cannot delete your
   calendar, read Gmail, or touch Drive.)

### A6. Create the key (OAuth client)
1. **Google Auth Platform → Clients** → **Create client**.
2. **Application type:** `Web application`.
3. **Name:** `Habit Tracker`.
4. Under **Authorized redirect URIs**, click **Add URI** and paste
   exactly (https, no trailing slash, lowercase `google-calendar`):
   ```
   https://zlldlylbwnrzfbvunzho.supabase.co/functions/v1/google-calendar
   ```
5. Click **Create**.
6. A pop-up shows your **Client ID** (ends in `.apps.googleusercontent.com`)
   and **Client secret** (starts with `GOCSPX-`). Keep this pop-up open
   for Part B — you will paste both straight into Supabase.
   - Lost the secret? In the Clients list, open the client and click
     **Add secret** to make a new one.
   - Newly created clients can take **5–10 minutes** to start working.
     If Google says `redirect_uri_mismatch` at first, wait a few minutes
     and try again.

---

## PART B — Supabase (~5 min)

Open your Supabase project (`iscarus-stack`'s habit-tracker project).

### B1. Make the small calendar tables
1. Left sidebar → **SQL Editor** → **New query**.
2. Open `calendar-sync-setup.sql` (in the app folder) in Notepad,
   **Ctrl+A**, **Ctrl+C**, paste into the query box, click **Run**.
3. Expect **"Success. No rows returned"**. (Safe to run again any time.)

### B2. Give the function its two Google keys (Secrets)
1. Left sidebar → **Edge Functions** → **Secrets**
   (direct link: `supabase.com/dashboard/project/zlldlylbwnrzfbvunzho/functions/secrets`).
2. Add two secrets:
   - Key `GOOGLE_CLIENT_ID` → Value = your **Client ID**
   - Key `GOOGLE_CLIENT_SECRET` → Value = your **Client secret**
3. Click **Save**.

### B3. Deploy the function `google-calendar`
1. Left sidebar → **Edge Functions** → **Deploy a new function** →
   **Via Editor**.
2. **Function name:** type exactly
   ```
   google-calendar
   ```
   (lowercase, one hyphen — the name must match to the letter, just like
   `send-habit-reminders` had to).
3. Select everything in the code editor and paste the **entire** contents
   of `edge-function-google-calendar.js`.
4. Click **Deploy function** and wait for the success message
   (10–30 seconds).

### B4. Switch OFF "Verify JWT" for THIS function only
1. Open the new `google-calendar` function's page → its **Settings** /
   **Details** tab.
2. Find the **Verify JWT** toggle and switch it **OFF** → **Save**.
   - **Why:** when Google sends the browser back to this function, that
     visit carries no Supabase login. So the function checks logins
     itself: every private action (status, connect link, sync,
     disconnect) still requires your signed-in session, and Google's
     redirect is protected by a one-time 15-minute ticket. (Leave
     `send-habit-reminders` exactly as it is.)

### B5. 10-second sanity check
Open this address in any browser tab:
```
https://zlldlylbwnrzfbvunzho.supabase.co/functions/v1/google-calendar
```
You should see plain text:
**"Habit Tracker Google Calendar endpoint is running."**
If instead you see an error about a missing token / 401, B4 isn't off yet.

---

## PART C — Put the updated files on GitHub (~2 min)

In the repo `github.com/iscarus-stack/habit-tracker` → **Add file → Upload files**
(or open `index.html` → pencil icon if you prefer), then **Commit changes**:

- `index.html` — **replace** the existing one (adds the Google Calendar
  corner in ⚙ Settings and the automatic syncing).
- `edge-function-google-calendar.js` — new (reference copy of the function).
- `calendar-sync-setup.sql` — new (reference copy of the SQL).
- `CALENDAR-SYNC-GUIDE.md`, `PLAN.md`, `PROJECT_NOTES.md`, `DEVLOG.md` —
  new / updated notes.

Wait about a minute for GitHub Pages to redeploy.

---

## PART D — Connect and test (at the live app)

1. Open **https://iscarus-stack.github.io/habit-tracker/** and refresh.
   Sign in (and enter your privacy PIN if it's on).
2. **⚙ Settings** → scroll to **"Google Calendar — habits with a time
   become real events"** → tap **🔗 Connect Google Calendar**.
3. Pick your Google account.
   - If Google shows **"Google hasn't verified this app"**: tap
     **Advanced** → **Go to Habit Tracker (unsafe)**. This is expected —
     Google hasn't reviewed your private app because nobody else uses it.
   - On the permission screen, leave the calendar box **ticked** → **Continue**.
4. You land back in the app. A green strip says
   **"✅ Google Calendar connected — syncing your timed habits…"** and
   then **"✅ Google Calendar synced: N added."**
5. Open **calendar.google.com** (or the Google Calendar phone app):
   your habits with a time are there as **recurring events**, 30 minutes
   long, in the habit's color.
6. Try it:
   - In the app, ✎ edit a timed habit's time → the event moves in Google
     Calendar within a couple of seconds.
   - Set a habit's time back to **"— no specific time —"** (or delete
     the habit) → its event disappears from Google Calendar.
   - In ⚙ Settings → **🔄 Sync now** gives a little report; if you delete
     an event by hand in Google Calendar, Sync now puts it back.

### About the 7-day reconnect (normal — Google's rule for personal apps)
While the Google app is in **Testing** mode (the free default), Google
makes the connection expire after **about 7 days**. When that happens
the app simply says **"⚠️ Your Google connection expired — tap Reconnect
below"**; tap **🔗 Reconnect Google Calendar** once and everything is
back. No duplicates, nothing lost.
*(Optional: Google Auth Platform → Audience → **Publish app**. If Google
lets you publish, the connection stops expiring. If it's greyed out or
asks for verification, just stay in Testing — the one-tap weekly
reconnect is harmless.)*

---

## Troubleshooting

| What you see | What it means / what to do |
|---|---|
| Settings says **"Not switched on yet — the one-time setup is in CALENDAR-SYNC-GUIDE.md."** | The app can't find the function. Check B3 (name exactly `google-calendar`) and that the new `index.html` is live (hard-refresh the page). |
| **"⚠️ One step left: run calendar-sync-setup.sql in Supabase's SQL editor."** | Do B1. |
| **"Not set up on the server yet — add the Google keys…"** | Do B2. If you just added them, open the function and click **Deploy updates** once so it picks them up. |
| Tapping Connect shows Google's **"Error 400: redirect_uri_mismatch"** | The Authorized redirect URI (A6) isn't exactly `https://zlldlylbwnrzfbvunzho.supabase.co/functions/v1/google-calendar`. Fix it in Google Cloud, wait 5 minutes, try again. |
| Google says **"Access blocked … has not completed the Google verification process"** | Sign in with a Gmail listed under **Audience → Test users** (A4), or add that Gmail there. |
| After Allow, the browser shows JSON like `{"code":"NOT_FOUND"…}` or a 401 message | Function name isn't exactly `google-calendar` (B3) or **Verify JWT** is still ON (B4). |
| Back in the app: **"Google Calendar wasn't connected … (detail: token_exchange_failed)"** | The Client ID / secret in Supabase don't match the Google client, or the redirect URI differs. Fix B2 / A6, then tap Connect again. |
| **"… (detail: save_failed)"** or **"… (detail: database)"** | Run `calendar-sync-setup.sql` (B1). |
| Settings note: **"⚠️ 1 timed habit couldn't sync — Google Calendar API has not been used in project … or it is disabled."** | Do A2 (enable Google Calendar API) **in the same project** that owns the OAuth client. Then Sync now. |
| **"Google rejected the server's client ID or secret"** | Recheck B2. If unsure, create a new secret in Google Cloud (Clients → your client → Add secret), save it in Supabase, Sync now. |
| **"You cancelled the Google permission screen."** | You tapped Cancel on Google's screen. Tap Connect again. |
| Connection expired after ~7 days | Normal in Testing mode — tap **Reconnect Google Calendar**. |
| Nothing appears for a habit | Only habits **with a time** become events. Give the habit a time, then Settings → **🔄 Sync now**. |
| I want to stop | ⚙ Settings → **Disconnect Google Calendar**. Events already in Google Calendar stay there (delete them there if you like); syncing stops. |

---

## How it stays safe (plain English)

- **The web page never holds any Google key.** The Client ID/secret live
  in Supabase's Edge Function secrets. Google's long-lived refresh token
  lives in a Supabase table (`calendar_credentials`) that the browser
  has **no permission** to read — only the server-side function can.
- **Nobody can hijack the connection.** Tapping Connect creates a
  one-time, 15-minute ticket tied to your login (`state`). Google's
  redirect back is only accepted with a valid unused ticket.
- **Private actions need your login.** `status`, `connect-url`, `sync`
  and `disconnect` only answer requests that carry a valid signed-in
  Supabase session — the function checks the token with Supabase Auth
  itself (which is why "Verify JWT" can safely be off).
- **Only your own rows are touched.** The function always filters by the
  signed-in user's id, even though it uses the server role.
- **Disconnect is clean.** It deletes the stored token and asks Google
  to revoke it, and stops syncing.

## What changed under the hood (for future AI sessions)

- `calendar-sync-setup.sql` — three server-only tables:
  `calendar_credentials` (refresh token, account email, `needs_reconnect`),
  `calendar_oauth_states` (one-time handshake tickets),
  `habit_calendar_events` (habit ↔ Google event id + signature of what
  was last sent, so unchanged habits are left alone).
- `edge-function-google-calendar.js` — one function, actions
  `status | connect-url | sync | disconnect` (POST, JSON, user JWT) plus
  a GET OAuth callback selected by `?code=…&state=…`. Recurrence rules:
  daily → `FREQ=DAILY`; weekly:N → `FREQ=WEEKLY;BYDAY=…`;
  monthly:D → `FREQ=MONTHLY;BYMONTHDAY=D`. Events are 30 minutes,
  `start.timeZone` = the time zone the app sends with each sync.
  A deleted Google event (404/410) is recreated; a missing habit/time
  deletes its event; a habit edit rewrites the same event (no duplicates).
  `invalid_grant` sets `needs_reconnect` and the app shows Reconnect.
- `index.html` — section **N** ("Google Calendar sync") drives the card
  in ⚙ Settings and the `?calendar=connected|error` return handling in
  `initCalendar()` (called from `enterApp`). Quiet syncs run after
  creating/editing/deleting a habit and on app open; ticking a habit does
  not need a sync. The scope requested (`calendar.events`) is the same
  one inbound sync (#2) will reuse.
