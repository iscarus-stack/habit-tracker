# 📘 The 9-Day Phone Bootcamp
### Real development on your own app — no PC required

One ~20-minute exercise per day: make a small real change to your live
app, ship it, and watch it appear on the internet. That loop — edit,
commit, deploy, verify — is the daily heartbeat of professional
development, miniaturized for a phone.

## The loop (learn it once, Day 1, use it forever)

1. Open **github.com** in your phone's browser → sign in → open your
   `habit-tracker` repo → tap **index.html** → tap the **pencil** icon.
2. Find the spot: your browser menu has **"Find in page"** — paste the
   exercise's search text and it jumps you there.
3. Make the change.
4. Tap **Commit changes** → wait about a minute.
5. Open `https://iscarus-stack.github.io/habit-tracker/` → refresh →
   your work is live on the internet.

**Nothing is breakable.** GitHub keeps every version of every file
forever. If an edit misbehaves: reopen the file, look near your change
for a missing quote or semicolon, fix it, commit again. Worst case we
restore yesterday's version together when you're back. That safety net
is called *version control* — you've had it since your first upload.

**Don't touch yet (plumbing we'll build together at the PC):** the
ENGINE sections, the Supabase calls, `sw.js`, the auth logic. Every
exercise below deliberately stays in the safe surface layer.

---

## Day 1 (Sat Dec 19) — Ship your first change
- **Find:** `background: #eef1f6`
- **Change to:** `background: #fdf6ec` (warm cream) — or any hex color
  you like.
- **You should see:** the whole page's backdrop change.
- **You learned:** CSS controls the looks, `#rrggbb` mixes red-green-blue,
  and the deploy loop itself.

## Day 2 (Sun Dec 20) — Titles and emoji
- **Find:** `<h1>🔥 My Habits</h1>` — swap the emoji or the words.
- **Also find:** `<title>My Habit Tracker</title>` — this is the text on
  the browser tab.
- **You learned:** visible text lives in HTML; the tab title is its own
  thing.

## Day 3 (Mon Dec 21) — The ghost text
- **Find:** `placeholder="e.g. Read 10 pages"`
- **Change to:** an example habit of yours.
- **You should see:** the hint inside the empty add-habit box change.
- **You learned:** attributes like `placeholder` configure an element.

## Day 4 (Tue Dec 22) — Button words live in JavaScript
- **Find:** `"Mark done"`
- **Change to:** `"Did it!"`
- **To see it:** add a throwaway habit in the app (delete it after) —
  testing an edit isn't "using" the tracker.
- **You learned:** JavaScript writes parts of the screen; same change,
  different layer of the file.

## Day 5 (Wed Dec 23) — Streak wording
- **Find:** `"no streak yet"`
- **Change to:** `"start today!"`
- **You learned:** strings in code are just text you own; you also met
  a `condition ? this : that` expression nearby.

## Day 6 (Thu Dec 24) — Your sign-in tagline
- **Find:** `your habits follow you to any device`
- **Change to:** your own motto.
- **You should see:** it on the sign-in screen.
- **You learned:** the gate screens are plain HTML, ripe for
  personalizing.

## Day 7 (Fri Dec 25) — Rounded corners
- **Find:** `border-radius: 16px`
- **Change to:** `4px` (sharp) or `28px` (softer).
- **You should see:** every gate card change at once.
- **You learned:** one CSS class styles many elements — that's the
  whole trick of classes.

## Day 8 (Sat Dec 26) — Re-theming across TWO files
- **In index.html find:** `#4f6df5` — use Find-in-page repeatedly; it
  appears several times (buttons, borders). Change them all.
- **In manifest.json find:** `"theme_color": "#4f6df5"` — change it to
  the same new color.
- **You learned:** a "theme" spans files; the manifest tells phones
  your app's identity color.

## Day 9 (Sun Dec 27) — Free change + reflection
- Make one change entirely of your own design (color, wording, emoji).
- Then open **DEVLOG.md** and jot: the change you're proudest of, one
  thing you now understand about the file, one question for tomorrow's
  resume session.
- **You learned:** you're now someone who reads code. That was the
  point.

---

## Finished early and hungry for more?

- **Codespaces:** on your repo page tap the green **Code** button →
  **Codespaces** — a full code editor running in your phone browser
  (free monthly allowance). Bigger edits, same repo.
- **Plan ahead with Gemini (free):** paste `PLAN.md` plus "help me plan
  backlog item 1, the weekly insights screen" — arrive at your first
  post-trip build session with the design already thought through.
