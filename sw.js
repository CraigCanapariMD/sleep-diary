/* Pediatric Sleep Diary — service worker.
   Cache-first app shell so the diary opens instantly and fully offline
   (parents log at 6 AM with no signal). Bump CACHE_VERSION on any release
   so installed phones pick up the new files on their next online visit. */
const CACHE_VERSION = "peds-sleep-diary-v2.11.1";
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-touch-icon.png"
];

/* ---- Apple Calendar reminder file ----
   A real iPhone refuses to open a calendar file from a data: link: the
   button did nothing (the iPhone simulator had accepted it). iOS does open a
   calendar file that arrives as an ordinary https page. So the diary links to
   reminders/HHMM.ics?s=…, and this worker answers that link with a calendar
   file built here, on the phone: the first reminder is tomorrow and the
   series ends after the last assigned morning. Nothing is sent anywhere.
   Without the worker (some in-app browsers, or before it first starts), the
   site's own reminders/HHMM.ics answers instead: the same daily reminder,
   but with no end date and a fixed first date. scripts/build.mjs makes those
   files with reminderIcs() below. Keep reminderIcs() in step with calIcs()
   in index.html; tests/reminder.test.mjs checks that they match. */
const REMINDER_PATH = /\/reminders\/(0[6-9](?:00|30))\.ics$/;
function reminderQuery(params) {
  const s = params.get("s"), n = params.get("n"), u = params.get("u"), a = params.get("a");
  if (!/^\d{8}$/.test(s || "")) return null;
  if (n !== null && !/^[1-9]\d{0,2}$/.test(n)) return null;
  if (!/^(\d{8}|daily)$/.test(u || "")) return null;
  if (a !== null && a !== "1") return null;
  return { start: s, count: n === null ? null : Number(n), uid: u, assigned: a === "1" };
}
function reminderIcs(hhmm, q, stamp) {
  const note = "Use the same diary icon or browser. Tap Add last night."
    + (q.assigned ? " After the last morning, share your diary with your sleep team." : "");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Pediatric Sleep Diary//Daily reminder//EN",
    "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VEVENT",
    "UID:sleep-diary-reminder-" + q.uid + "-" + hhmm + "@pediatric-sleep-diary",
    "DTSTAMP:" + stamp, "DTSTART:" + q.start + "T" + hhmm + "00", "DURATION:PT5M",
    "RRULE:FREQ=DAILY" + (q.count === null ? "" : ";COUNT=" + q.count),
    "SUMMARY:Sleep diary (about a minute)",
    "DESCRIPTION:" + note.replace(/,/g, "\\,"),
    "TRANSP:TRANSPARENT",
    "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Sleep diary", "TRIGGER:PT0M", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");
}
function reminderResponse(url) {
  const m = url.pathname.match(REMINDER_PATH);
  const q = m && reminderQuery(url.searchParams);
  if (!q) return null;
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  return new Response(reminderIcs(m[1], q, stamp), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="sleep-diary-reminder.ics"',
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store"
    }
  });
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // never intercept Google APIs etc.
  const reminder = reminderResponse(url);           // built here, never cached
  if (reminder) { event.respondWith(reminder); return; }

  // Stale-while-revalidate: serve from cache, refresh in the background.
  event.respondWith(
    caches.open(CACHE_VERSION).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: req.mode === "navigate" });
      const refresh = fetch(req)
        .then((res) => {
          if (res && res.ok) cache.put(req, res.clone());
          return res;
        })
        .catch(() => null);
      if (cached) { event.waitUntil(refresh); return cached; }
      const fresh = await refresh;
      if (fresh) return fresh;
      // Offline and uncached: fall back to the app shell for navigations.
      if (req.mode === "navigate") {
        const shell = await cache.match("./index.html");
        if (shell) return shell;
      }
      return Response.error();
    })
  );
});
