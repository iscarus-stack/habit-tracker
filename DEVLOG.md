# DEVLOG.md — the owner's notebook

Write wishes, changes, or approvals here (from your phone is fine).
Every AI working on this project reads this file first.

## How to use it
- **A wish or idea:** add a line under **Wishes** (for example
  `- [ ] Make the calendar week start on Monday`). Anything written here
  can reorder the queue in `PROJECT_NOTES.md`.
- **Approval when working without chat:** write exactly `APPROVED: step N`
  under **Approved** (N = the queue number in `PROJECT_NOTES.md`).
- Keep it short. **Never write passwords, keys, or tokens in this file.**

## Approved (repo-only sessions)
(nothing yet)

## Wishes
(nothing yet)

## Log (newest first)

### 2026-12-19 — Calendar sync, outbound: code built, waiting for your setup
- Built the automatic Google Calendar sync for habits that have a time:
  each becomes one recurring 30-minute event in the habit's color, and
  follows every add / edit / delete / time change you make in the app.
- New files: `edge-function-google-calendar.js`, `calendar-sync-setup.sql`,
  `CALENDAR-SYNC-GUIDE.md`; updated: `index.html` (⚙ Settings now has a
  Google Calendar card), `PLAN.md`, `PROJECT_NOTES.md`.
- Tested offline: 33 function tests + browser walkthrough with a fake
  backend. The real Google connection goes live when you follow
  `CALENDAR-SYNC-GUIDE.md` (Parts A–D) and commit the files.
- Note: in Google's free "Testing" mode the connection asks to be renewed
  about once a week (one tap on Reconnect). Nothing is lost or duplicated.
