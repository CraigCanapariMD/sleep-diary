/* Apple Calendar reminder: the diary links to reminders/HHMM.ics?…, and the
   service worker answers with a calendar file made on the phone. A real
   iPhone ignored the old data: link (Dec 17, 2026), so these tests make sure
   the link stays an ordinary same-site link and that the worker's file is
   the one calIcs() in index.html describes. */
import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync, existsSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {dirname, join} from "node:path";
import vm from "node:vm";
import {loadApp} from "./harness.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://craigcanaparimd.github.io/sleep-diary/";

function worker(){
  const handlers = {};
  const ctx = { self:{ addEventListener:(k,f)=>{ handlers[k]=f; }, location:{ origin:new URL(SITE).origin } },
    Response, URL, caches:{ open:()=>{ throw new Error("cache touched"); } }, fetch:()=>{ throw new Error("network touched"); } };
  vm.runInNewContext(readFileSync(join(root,"sw.js"),"utf8"), ctx);
  return { ctx, fetch:(href,mode="navigate")=>{
    let answer = null;
    handlers.fetch({ request:{ method:"GET", url:new URL(href,SITE).href, mode }, respondWith:r=>{ answer=r; } });
    return answer;
  }};
}
function visit(now="2026-12-13T14:00:00"){
  const app=loadApp(); app.setNow(now); app.fresh([],{initials:"AB"}); return app;
}
const noStamp = s => s.replace(/DTSTAMP:\S+/,"DTSTAMP:x");

test("the Apple link is an ordinary link on the site, not a data: link",()=>{
  const a=visit();
  const href=a.fn("calAppleHref")("07:30");
  assert.doesNotMatch(href,/^data:/);
  assert.equal(new URL(href,SITE).origin,new URL(SITE).origin);
  assert.equal(href,"reminders/0730.ics?s=20261214&n=14&u=20261213&a=1");
});

test("the worker's file matches calIcs for a diary that continues past its dates",async()=>{
  const a=visit(), w=worker();
  a.state.children.c1.assignment={start:"2026-12-01",nights:7,continued:true};
  const href=a.fn("calAppleHref")("06:30");
  assert.equal(href,"reminders/0630.ics?s=20261214&u=daily");
  const res=w.fetch(href);
  assert.ok(res,"worker answered the reminder link");
  assert.equal(res.headers.get("content-type"),"text/calendar; charset=utf-8");
  assert.equal(res.headers.get("cache-control"),"no-store");
  assert.equal(noStamp(await res.text()),noStamp(a.fn("calIcs")("06:30")));
});

test("the worker's file matches calIcs for a 14-night assignment, added late",async()=>{
  const a=visit(); a.state.children.c1.assignment={start:"2026-12-13",nights:14};
  a.setNow("2026-12-16T08:00:00");
  const href=a.fn("calAppleHref")("09:00");
  assert.match(href,/n=11&u=20261213&a=1$/);
  const ics=await worker().fetch(href).text();
  assert.equal(noStamp(ics),noStamp(a.fn("calIcs")("09:00")));
  assert.match(ics,/DTSTART:20261217T090000[\s\S]*COUNT=11\r[\s\S]*share your diary/);
});

test("the worker leaves anything else alone",()=>{
  const w=worker();
  for (const bad of ["reminders/0730.ics","reminders/0730.ics?s=2026121&u=daily",
    "reminders/0730.ics?s=20261214&u=daily&n=0","reminders/0730.ics?s=20261214&u=x%0Ay",
    "reminders/1030.ics?s=20261214&u=daily","reminders/0730.ics?s=20261214&u=daily&a=2"])
    assert.throws(()=>w.fetch(bad),/cache touched/,bad);   // fell through to the normal path
});

test("a fixed fallback file exists for every reminder time",()=>{
  const a=visit(), {ctx}=worker();
  for (const hm of ["06:00","06:30","07:00","07:30","08:00","08:30","09:00","09:30"]){
    const t=hm.replace(":",""), f=join(root,"reminders",t+".ics");
    assert.ok(existsSync(f),f+" (run npm run build)");
    const ics=readFileSync(f,"utf8");
    assert.equal(ics,ctx.reminderIcs(t,{start:"20261218",count:null,uid:"daily",assigned:false},"20261218T000000Z"));
    assert.match(ics,/RRULE:FREQ=DAILY\r/);
    assert.ok(a.fn("calAppleHref")(hm).startsWith("reminders/"+t+".ics?"));
  }
});
