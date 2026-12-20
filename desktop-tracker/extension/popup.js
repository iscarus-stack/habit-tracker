// Popup check: is the Habit Context tracker running on this PC?
// (Pings the tracker's local door on 127.0.0.1 — nothing leaves the PC.)
const statusEl = document.getElementById("status");

async function check() {
  statusEl.className = "wait";
  statusEl.textContent = "Checking your PC tracker…";
  try {
    const res = await fetch("http://127.0.0.1:8766/ping", { cache: "no-store" });
    const data = await res.json();
    if (res.ok && data && data.ok) {
      statusEl.className = "ok";
      statusEl.textContent = "✓ Connected — your PC tracker is running.";
    } else {
      throw new Error("unexpected answer");
    }
  } catch (_err) {
    statusEl.className = "bad";
    statusEl.textContent =
      "Tracker isn't running. Double-click “Start Tracker.bat” in the desktop-tracker folder, then tap Check again.";
  }
}

document.getElementById("recheck").addEventListener("click", check);
check();
