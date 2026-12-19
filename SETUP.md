# Habit Tracker — Step 2 Setup Guide
### (online everywhere, real login, same habits on every device)

**The goal:** your app on the internet at a permanent address, with a
real email + password login, and one shared set of habits on your PC,
phone, and tablet.

**The two free services we use:**

| Service | What it gives us | Cost |
|---|---|---|
| **Supabase** | the database (where habits live) + the login system | free |
| **GitHub Pages** | hosting (a permanent web address for the app) | free |

**Total time: about 20 minutes.** Do the phases in order.

---

## Phase 1 — Create your GitHub account (~5 min)

1. Go to **github.com** → click **Sign up**.
2. Enter your email, a password, and a username you like.
   **This password is a real secret — never paste it into any file or chat.**
3. Follow the verification steps (email link, puzzle) until you're signed in.

(We create this account first on purpose: Supabase will let you sign in
with GitHub in the next phase, so you won't need another password.)

---

## Phase 2 — Create your Supabase project (~10 min)

1. Go to **supabase.com** → click **Start your project** (or **Sign in**).
2. Choose **Continue with GitHub** → authorize it.
   No new password needed — nice.
3. Click **New project**. If asked for an organization, name it anything
   (e.g. "personal").
4. Fill in:
   - **Project name:** `habit-tracker`
   - **Database password:** make up a strong one and **save it somewhere
     safe** (a password manager or a notebook). We never need it in the
     app — it's the master key to your database.
   - **Region:** pick the one closest to you.
5. Click **Create project** and wait ~2 minutes while it builds.

### One-time database setup

6. In the left sidebar, click **SQL Editor** → **New query**.
7. Open the file `supabase-setup.sql` (from this folder) in Notepad,
   select all (**Ctrl+A**), copy (**Ctrl+C**), paste into the query box
   (**Ctrl+V**), and click **Run**.
8. You should see **Success. Rows affected: N** (any number is fine).
   Your table and its security rules now exist.

### Sign-up confirmation — optional, don't hunt for it

9. In the left sidebar, click **Authentication** → **Sign In / Providers**
   → open the **Email** provider's settings.
10. If your dashboard shows a **"Confirm Email"** toggle (some newer
    dashboards don't show one at all), switch it **OFF** → **Save** —
    new accounts then work instantly, with no email involved. If you
    don't see it, **skip this step entirely**; everything still works.

    With confirmation ON (the default), creating your account sends
    one emailed link — click it once and sign in. Two things to know:
    - Links are single-use tickets. If one says "invalid or expired",
      a click (or your mail program's link-scanner) already used it —
      so first just try signing in, before assuming anything failed.
    - Supabase's built-in email sender allows only **2 emails per
      hour, project-wide, on every plan**. Don't retry signup in a
      loop; if you see "email rate limit exceeded", simply wait for
      the hourly refill and try once more.

    Why it's optional: the app supports both modes. With confirmation ON
    (the default), the first time you create an account the app says
    "check your email for a confirmation link" — click it once, sign in,
    done. If that email is slow to arrive (Supabase's free email sender
    is best-effort — also check your spam folder), go to
    **Authentication → Users**: you can confirm your user manually from
    there, or delete it and simply create the account again.

---

## Phase 3 — Connect the app to your project (~2 min)

You need two values from your project. Find them either way:

- Click the **Connect** button at the top of your project's page — it
  shows a ready-made snippet containing both values, **or**
- Go to **Settings → API Keys** — the **Project URL** is there, and so is
  your **publishable key** (it may start with `sb_publishable_` — or, on
  older-style projects, a long `eyJ...` string; both work. If you see
  both, prefer the `sb_publishable_` one. **Never** use anything called
  a *secret* key or `service_role` — those must never go in a web page).

Then:

1. Open `index.html` (in this folder) in **Notepad**.
2. Press **Ctrl+F**, search for `CLOUD`, and you'll land on the ★ section:

   ```
   const CLOUD = {
     url: "",
     key: "",
   };
   ```

3. Paste your Project URL between the first pair of quotes, and the
   publishable key between the second pair. Careful: keep the quotes!
   It should end up looking like:

   ```
   const CLOUD = {
     url: "https://abcd1234.supabase.co",
     key: "sb_publishable_abcdefgh",
   };
   ```

4. **Save** (**Ctrl+S**) and close Notepad.

*(These two values are safe to put in a web page and safe to share —
they're designed to be public, like a mailbox address. The real lock on
your data is the database's Row Level Security from Phase 2. Your
*passwords*, on the other hand, are secrets: never put those in files.)*

**Tip:** you can also just paste the two values into the OpenCode chat
and ask me to wire them in for you.

---

## Phase 4 — Put the app on the internet (~5 min)

1. Go to **github.com** (signed in) → click **+** (top right) →
   **New repository**.
2. Name it `habit-tracker`, choose **Public**, click
   **Create repository**.
3. On the new repo's page, click **Add file → Upload files**.
4. Open this folder in File Explorer, select **all the files**
   (Ctrl+A), and **drag them** into the GitHub upload area.
5. Scroll down, click the green **Commit changes** button.
6. Now switch the website on: click **Settings** (repo top bar) →
   in the sidebar under "Code, planning, and automation", click
   **Pages**.
7. Under **Build and deployment → Source**, pick
   **Deploy from a branch**. Under **Branch**, pick **main** and
   **/(root)**, then click **Save**.
8. Wait 1–5 minutes (refresh the Pages page). A banner will show
   your app's permanent address:

   **`https://YOUR-USERNAME.github.io/habit-tracker/`**

   Click it — your app loads, ready for sign-up.

*(Why is the file called `index.html`? Web servers look for that exact
name when someone visits an address — it's the convention for "this is
the homepage.")*

---

## Phase 5 — Your phone (~1 min)

1. Open the address **`https://YOUR-USERNAME.github.io/habit-tracker/`**
   on your phone's browser.
2. Tap **Create a new account**, enter your email + a password (6+
   characters), and you're in.
3. Add a habit, tick it — now open the same address on your PC and
   sign in: **same habits, same streaks**. That's the whole point. 🎉
4. Optional, for a one-tap app feel: in your phone's browser menu,
   choose **Add to Home Screen**.

---

## Phase 6 — Tell Supabase where your app lives (one-time, ~3 min)

Now that your app has a real address, tell Supabase to send its emails
(confirmation links, password resets) THERE instead of to a placeholder
address on your own machine:

1. In Supabase: **Authentication → URL Configuration**.
2. **Site URL**: replace `http://localhost:3000` with your app's real
   address: `https://YOUR-USERNAME.github.io/habit-tracker/`
3. Under **Redirect URLs**, click **Add** and enter the same address.
4. **Save**.

Why: until this is set, clicking a confirmation link ends on a scary
"localhost refused to connect" page — a placeholder dead-end. With it
set, email links land right back inside your app. (Your own account is
already confirmed by then, so this matters for future emails — like a
password reset.)

---

## Phase 7 — Install it as a real phone app (~2 min)

Your app is a PWA (Progressive Web App): phones can install it like
a native app, with its own icon and a full-screen window.

1. Make sure the newest files are in the GitHub repo —
   `manifest.json`, `sw.js`, and the three `icon-*.png` files must
   be there. Easiest: drag the whole folder in again and commit
   (same as Phase 4); GitHub adds the new files and updates the
   changed ones.
2. Open `https://YOUR-USERNAME.github.io/habit-tracker/` on your
   phone.
3. **Android (Chrome/Opera):** tap the browser menu (⋮) →
   **Install app** (or **Add to Home screen**) → confirm. A
   checkmark icon appears on your home screen like any other app.
4. **iPhone (Safari):** tap the **Share** button → scroll down →
   **Add to Home Screen**.
5. Launch it from the home screen — full-screen, no browser bars.

If **Install app** doesn't appear right after uploading, give
GitHub Pages a minute to redeploy, then refresh the page once.
(If it still doesn't appear, make sure `manifest.json` and `sw.js`
really are in the repo — they're the two files phones look for.)

---

## Troubleshooting

- **"Wrong email or password"** — retype slowly; passwords need 6+
  characters. If truly forgotten: Supabase → **Authentication →
  Users** → delete your user row, then create the account again in
  the app (a fresh start, since habits are tied to the account).
- **Confirmation link: "invalid or expired", or lands on "localhost
  refused to connect"** — two different things wearing one scary
  costume. The "localhost" page is just a placeholder address
  (fixed for good by Phase 6). "Invalid or expired" means the link
  was already used — they're single-use tickets. To see where you
  stand, simply try signing in. If the app says "isn't confirmed
  yet", send yourself a fresh one: Supabase → **Authentication →
  Users** → your user → **Send confirmation email** → click it once,
  ignore the page it lands on, then sign in.
- **Stuck on "Loading…" with a half-filled warning** — one of the two
  CLOUD values is missing in `index.html`. Recheck Phase 3.
- **"Couldn't reach the cloud…"** — your internet connection, or the
  two CLOUD values have a typo (extra spaces, missing quote).
- **The GitHub Pages address says 404** — give it a few more minutes,
  then re-check Step 7 of Phase 4 (branch must be **main** + **/(root)**).
- **Signed in on phone but not seeing PC's habits** — you created two
  different accounts (two different emails). Sign out, sign in with
  the same one everywhere.
