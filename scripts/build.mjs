/* Build step for the Capacitor shell + demo page.
   1. Copies the web app into www/ (Capacitor's webDir).
   2. Regenerates demo.html from index.html so the two never drift.
   Run via: npm run build */
import { rmSync, mkdirSync, copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import vm from "node:vm";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const www = join(root, "www");

/* ---- 0. Content-Security-Policy ----
   The policy lives in a <meta> tag in index.html (GitHub Pages cannot send
   headers). The app is one inline <script>, so script-src allows exactly
   that script by its SHA-256 hash: any other script, injected or remote,
   is refused. Re-stamped on every build, so run the build after any edit.
   Nothing outside this site is allowed unless GOOGLE_CLIENT_ID is set
   (optional Google Drive backup), and then only Google's sign-in and Drive
   hosts. frame-ancestors cannot be set from a <meta> tag. */
const CSP_RE = /<meta http-equiv="Content-Security-Policy" content="[^"]*">/;
function inlineScriptHashes(html) {
  const out = [];
  for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))
    out.push("'sha256-" + createHash("sha256").update(m[1], "utf8").digest("base64") + "'");
  return out;
}
function buildCsp(html, { native = false } = {}) {
  const google = /const GOOGLE_CLIENT_ID = "[^"]+"/.test(html);
  const G_SIGNIN = "https://accounts.google.com";
  const G_API = "https://www.googleapis.com";
  /* The native shell's Android bridge injects its own inline script at run
     time, so the hash cannot be known here; www/ allows inline script. */
  const scripts = native ? ["'self'", "'unsafe-inline'"] : ["'self'", ...inlineScriptHashes(html)];
  if (google) scripts.push(G_SIGNIN + "/gsi/client");
  const d = {
    "default-src": ["'none'"],
    "script-src": scripts,
    /* inline <style> plus style="" attributes the app sets on elements */
    "style-src": ["'self'", "'unsafe-inline'", ...(google ? [G_SIGNIN + "/gsi/style"] : [])],
    "img-src": ["'self'", "data:", "blob:"],
    "connect-src": ["'self'", ...(google ? [G_SIGNIN, G_API] : [])],
    "frame-src": google ? [G_SIGNIN] : ["'none'"],
    "manifest-src": ["'self'"],
    "worker-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'none'"],
    "form-action": ["'none'"]
  };
  return Object.entries(d).map(([k, v]) => k + " " + v.join(" ")).join("; ");
}
function withCsp(html, opts) {
  if (!CSP_RE.test(html)) throw new Error("CSP <meta> tag not found in index.html");
  /* the meta tag is outside any <script>, so stamping it does not change the hash */
  return html.replace(CSP_RE, `<meta http-equiv="Content-Security-Policy" content="${buildCsp(html, opts)}">`);
}
{
  const before = readFileSync(join(root, "index.html"), "utf8");
  const after = withCsp(before);
  if (after !== before) {
    writeFileSync(join(root, "index.html"), after);
    console.log("index.html: Content-Security-Policy updated");
  } else console.log("index.html: Content-Security-Policy already current");
}

/* ---- 0b. reminders/HHMM.ics: the Apple Calendar fallback ----
   The service worker answers reminders/HHMM.ics?s=… with a file made on the
   phone. These fixed files answer the same link when no worker is running
   (some in-app browsers, or before it first starts): a daily reminder with
   no end date, in New York time. Same builder as the worker (reminderIcs in sw.js), fixed
   dates so the files only change when the builder does. */
{
  const sw = { self: { addEventListener() {}, location: { origin: "https://example.invalid" } }, Response, URL };
  vm.runInNewContext(readFileSync(join(root, "sw.js"), "utf8"), sw);
  const dir = join(root, "reminders");
  mkdirSync(dir, { recursive: true });
  const times = ["0600", "0630", "0700", "0730", "0800", "0830", "0900", "0930"];
  for (const t of times)
    writeFileSync(join(dir, t + ".ics"),
      sw.reminderIcs(t, { start: "20261218", count: null, uid: "daily", assigned: false, tz: "America/New_York" }, "20261218T000000Z"));
  console.log(`reminders/ built (${times.length} calendar files)`);
}

/* ---- 1. www/ for the native shell ---- */
const ASSETS = [
  "index.html",
  "manifest.webmanifest",
  "sw.js",
  "icon-192.png",
  "icon-512.png",
  "apple-touch-icon.png"
];
rmSync(www, { recursive: true, force: true });
mkdirSync(www);
for (const f of ASSETS) copyFileSync(join(root, f), join(www, f));
writeFileSync(join(www, "index.html"), withCsp(readFileSync(join(root, "index.html"), "utf8"), { native: true }));
console.log(`www/ built (${ASSETS.length} files)`);

/* ---- 2. demo.html = index.html + first-open seed ---- */
const seed = `<script>
/* DEMO BUILD — the only differences from index.html: this seed block and a
   separate storage key, so the demo NEVER touches (or shows) a family's real
   diary in the same browser. Regenerated by scripts/build.mjs — edit there. */
(function(){
  try{
    if (localStorage.getItem("peds-sleep-diary-demo-v1")) return;
    var today = new Date();
    function dAgo(k){
      var t = new Date(today.getFullYear(), today.getMonth(), today.getDate()-k);
      return t.getFullYear()+"-"+String(t.getMonth()+1).padStart(2,"0")+"-"+String(t.getDate()).padStart(2,"0");
    }
    var demo = [
      {lo:"19:45",on:"20:10",wk:"06:20",ob:"06:35",aw:[{time:"01:30",dur:20,help:"held"}],naps:[{asleep:"12:55",dur:75,woke:"14:10"}]},
      {lo:"20:05",on:"20:50",wk:"06:05",ob:"06:25",aw:[{time:"00:45",dur:15,help:"fed"},{time:"03:20",dur:25,help:"bed"}],naps:[{asleep:"13:10",dur:70,woke:"14:20"}]},
      {lo:"19:50",on:"20:15",wk:"06:30",ob:"06:40",aw:[],naps:[{asleep:"12:50",dur:65,woke:"13:55"}]},
      {lo:"20:30",on:"21:15",wk:"06:15",ob:"06:45",aw:[{time:"02:10",dur:35,help:"bed"}],naps:[]},
      {lo:"19:40",on:"20:00",wk:"06:25",ob:"06:35",aw:[{time:"01:00",dur:10,help:"none"}],naps:[{asleep:"13:00",dur:90,woke:"14:30"}]},
      {lo:"20:00",on:"20:35",wk:"05:50",ob:"06:20",aw:[{time:"23:50",dur:15,help:"soothed"},{time:"03:40",dur:20,help:"soothed"}],naps:[{asleep:"13:25",dur:50,woke:"14:15"}]},
      {lo:"19:55",on:"20:20",wk:"06:10",ob:"06:30",aw:[],naps:[{asleep:"13:05",dur:80,woke:"14:25"}]}
    ];
    /* loggedAt: the morning after the night began (k = how many days late) */
    function loggedOn(date, late, hh, mm){
      var p = date.split("-").map(Number);
      return new Date(p[0], p[1]-1, p[2]+1+(late||0), hh, mm).toISOString();
    }
    var demoQ = [4,2,4,2,5,3,4];
    var entries = {};
    demo.forEach(function(d,i){
      var date = dAgo(demo.length - i);
      entries[date] = { date:date, lightsOut:d.lo, onset:d.on, wake:d.wk, outOfBed:d.ob,
        awakenings:d.aw, naps:d.naps, notes: i===3 ? "Skipped nap at daycare; bedtime battle" : "",
        quality:demoQ[i], loggedAt:loggedOn(date, i===2 ? 1 : 0, 6, 50), napAsked:true };
      if (!d.naps.length) entries[date].noNap = true;
      /* where the child fell asleep / where a parent was (carried on most nights) */
      entries[date].onsetPlace = i===3 ? "parbed" : "own";
      entries[date].onsetWith = (i===1 || i===3 || i===5) ? "room" : "out";
      entries[date].onsetCarried = (i===2 || i===4 || i===6);
    });
    /* A made-up teenager (pick "Teen" under Setup > Child): the teen age band
       adds "Got into bed" and the second efficiency number. ib = got into
       bed; on most nights it is earlier than lights out. */
    var teen = [
      {ib:"22:15",lo:"23:10",on:"23:40",wk:"06:40",ob:"06:55",aw:[],q:3},
      {ib:"22:30",lo:"23:30",on:"00:05",wk:"06:40",ob:"06:50",aw:[],q:2},
      {ib:"22:45",lo:"22:45",on:"23:15",wk:"06:45",ob:"06:55",aw:[{time:"03:10",dur:15,help:"none"}],q:3},
      {ib:"21:50",lo:"23:20",on:"23:55",wk:"06:40",ob:"06:55",aw:[],q:2},
      {ib:"23:30",lo:"00:40",on:"01:05",wk:"09:50",ob:"10:30",aw:[],q:4},
      {ib:"23:45",lo:"00:55",on:"01:15",wk:"10:20",ob:"11:05",aw:[],q:5},
      {ib:"22:20",lo:"23:15",on:"00:10",wk:"06:40",ob:"06:55",aw:[{time:"04:30",dur:20,help:"none"}],q:2}
    ];
    var teenEntries = {};
    teen.forEach(function(d,i){
      var date = dAgo(teen.length - i);
      teenEntries[date] = { date:date, intoBed:d.ib, lightsOut:d.lo, onset:d.on, wake:d.wk, outOfBed:d.ob,
        awakenings:d.aw, naps: i===1 ? [{asleep:"16:20",dur:50,woke:"17:10"}] : [], napAsked:true, noNap: i!==1 && i!==5,
        notes: i===4 ? "Friday night; phone in bed" : "",
        quality:d.q, loggedAt:loggedOn(date, i===3 ? 2 : 0, i>=4 ? 11 : 7, 5) };
    });
    var state = { version:2, activeChild:"c1",
      children:{ c1:{ settings:{ initials:"Demo", ageBand:"toddler", reporter:"parent" }, entries:entries },
                 c2:{ settings:{ initials:"Teen", ageBand:"teen", reporter:"teen" }, entries:teenEntries } },
      meta:{ lastBackupAt:null }, drive:{ fileId:null, lastBackupAt:null } };
    localStorage.setItem("peds-sleep-diary-demo-v1", JSON.stringify(state));
  }catch(e){}
})();
</${"script"}>
`;

const src = readFileSync(join(root, "index.html"), "utf8");
const marker = '<script>\n"use strict";';
if (!src.includes(marker)) throw new Error("main script marker not found in index.html");
const demoHtml = src
  .replace("<title>Pediatric Sleep Diary</title>", "<title>Pediatric Sleep Diary — Demo</title>")
  .replace('const STORE_KEY = "peds-sleep-diary-v1";', 'const STORE_KEY = "peds-sleep-diary-demo-v1";')
  .replace(marker, seed + marker);
/* demo.html has two inline scripts (seed + app), so it gets its own hashes */
const demoOut = withCsp(demoHtml);
if (!demoOut.includes("peds-sleep-diary-demo-v1")) throw new Error("demo storage-key rewrite failed");
writeFileSync(join(root, "demo.html"), demoOut);
console.log("demo.html regenerated");

