/* Pediatric Sleep Diary — service worker.
   Cache-first app shell so the diary opens instantly and fully offline
   (parents log at 6 AM with no signal). Bump CACHE_VERSION on any release
   so installed phones pick up the new files on their next online visit. */
const CACHE_VERSION = "peds-sleep-diary-v2.11.2";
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
   files with reminderIcs() below, set to New York time. Keep reminderIcs()
   in step with calIcs() in index.html; tests/reminder.test.mjs checks that
   they match. */
/* ---- time zone for the reminder (2.11.2) ----
   The event names the phone's time zone, so the alert rings at the clock
   time the family picked. Before 2.11.2 the start had no zone, and a real
   iPhone read it as UTC: a 7:00 AM reminder rang at 2:00 AM in New York
   (Craig's phone, Dec 23, 2026). The VTIMEZONE block gives the zone's
   offsets and daylight-saving changes, taken from the phone's own time zone
   data (Intl), for the year before through the year after the first
   reminder. Keep these helpers identical to the copies in index.html;
   tests/reminder.test.mjs checks that the two files match. */
const TZ_FALLBACK = "America/New_York";
function validZone(tz) {
  if (typeof tz !== "string" || !/^[A-Za-z][A-Za-z0-9_+-]*(\/[A-Za-z0-9_+-]+){0,2}$/.test(tz)) return false;
  try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); return true; } catch (e) { return false; }
}
function phoneZone() {
  let tz = null;
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) {}
  return validZone(tz) ? tz : TZ_FALLBACK;
}
const TZ_FMT = {};
function tzOffset(tz, ms) {                          /* minutes east of UTC at instant ms */
  const f = TZ_FMT[tz] || (TZ_FMT[tz] = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23",
    year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }));
  const p = {};
  for (const x of f.formatToParts(ms)) p[x.type] = Number(x.value);
  return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute, p.second) - Math.floor(ms / 1000) * 1000) / 60000);
}
function vtimezone(tz, year) {
  const two = n => String(n).padStart(2, "0");
  const off = m => (m < 0 ? "-" : "+") + two(Math.floor(Math.abs(m) / 60)) + two(Math.abs(m) % 60);
  const local = ms => { const d = new Date(ms);
    return d.getUTCFullYear() + two(d.getUTCMonth() + 1) + two(d.getUTCDate()) + "T" + two(d.getUTCHours()) + two(d.getUTCMinutes()) + "00"; };
  const DAY = 86400000, MIN = 60000, from = Date.UTC(year - 1, 0, 1), to = Date.UTC(year + 2, 0, 1);
  const first = tzOffset(tz, from), changes = [];
  let prev = first;
  for (let t = from + DAY; t <= to; t += DAY) {
    const now = tzOffset(tz, t);
    if (now === prev) continue;
    let lo = t - DAY, hi = t;                         /* the change is in (lo, hi] */
    while (hi - lo > MIN) {
      const mid = lo + Math.floor((hi - lo) / MIN / 2) * MIN;
      if (tzOffset(tz, mid) === prev) lo = mid; else hi = mid;
    }
    changes.push([hi, prev, now]);
    prev = now;
  }
  const std = Math.min(first, ...changes.map(c => c[2]));
  const kind = m => m === std ? "STANDARD" : "DAYLIGHT";
  const out = ["BEGIN:VTIMEZONE", "TZID:" + tz,
    "BEGIN:" + kind(first), "DTSTART:19700101T000000", "TZOFFSETFROM:" + off(first), "TZOFFSETTO:" + off(first), "END:" + kind(first)];
  for (const [at, a, b] of changes)
    out.push("BEGIN:" + kind(b), "DTSTART:" + local(at + a * MIN), "TZOFFSETFROM:" + off(a), "TZOFFSETTO:" + off(b), "END:" + kind(b));
  out.push("END:VTIMEZONE");
  return out;
}
const REMINDER_PATH = /\/reminders\/(0[6-9](?:00|30))\.ics$/;
function reminderQuery(params) {
  const s = params.get("s"), n = params.get("n"), u = params.get("u"), a = params.get("a"), z = params.get("z");
  if (!/^\d{8}$/.test(s || "")) return null;
  if (n !== null && !/^[1-9]\d{0,2}$/.test(n)) return null;
  if (!/^(\d{8}|daily|[a-z0-9]{10})$/.test(u || "")) return null;
  if (a !== null && a !== "1") return null;
  /* a page from before 2.11.2 sends no zone: use this phone's own */
  const tz = z === null ? phoneZone() : z;
  if (!validZone(tz)) return null;
  return { start: s, count: n === null ? null : Number(n), uid: u, assigned: a === "1", tz };
}
function reminderIcs(hhmm, q, stamp) {
  const note = "Use the same diary icon or browser. Tap Add last night."
    + (q.assigned ? " After the last morning, share your diary with your sleep team." : "");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Pediatric Sleep Diary//Daily reminder//EN",
    "CALSCALE:GREGORIAN", "METHOD:PUBLISH", ...vtimezone(q.tz, Number(q.start.slice(0, 4))), "BEGIN:VEVENT",
    "UID:sleep-diary-reminder-" + q.uid + "@pediatric-sleep-diary",
    "DTSTAMP:" + stamp, "DTSTART;TZID=" + q.tz + ":" + q.start + "T" + hhmm + "00", "DURATION:PT5M",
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
