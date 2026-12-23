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
  const uid=a.state.meta.calUid, z=encodeURIComponent(a.fn("phoneZone")());
  assert.match(uid,/^[a-z0-9]{10}$/);
  assert.equal(href,"reminders/0730.ics?s=20261214&n=14&u="+uid+"&a=1&z="+z);
});

test("the worker's file matches calIcs for a diary that continues past its dates",async()=>{
  const a=visit(), w=worker();
  a.state.children.c1.assignment={start:"2026-12-01",nights:7,continued:true};
  const href=a.fn("calAppleHref")("06:30");
  assert.equal(href,"reminders/0630.ics?s=20261214&u="+a.state.meta.calUid+"&z="+encodeURIComponent(a.fn("phoneZone")()));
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
  assert.match(href,/n=11&u=[a-z0-9]{10}&a=1&z=[^&]+$/);
  const ics=await worker().fetch(href).text();
  assert.equal(noStamp(ics),noStamp(a.fn("calIcs")("09:00")));
  assert.match(ics,/DTSTART;TZID=[^:\r]+:20261217T090000[\s\S]*COUNT=11\r[\s\S]*share your diary/);
});

test("the worker leaves anything else alone",()=>{
  const w=worker();
  for (const bad of ["reminders/0730.ics","reminders/0730.ics?s=2026121&u=daily",
    "reminders/0730.ics?s=20261214&u=daily&n=0","reminders/0730.ics?s=20261214&u=x%0Ay",
    "reminders/1030.ics?s=20261214&u=daily","reminders/0730.ics?s=20261214&u=daily&a=2",
    "reminders/0730.ics?s=20261214&u=daily&z=Not%2FA_Zone","reminders/0730.ics?s=20261214&u=daily&z=..%2Fetc"])
    assert.throws(()=>w.fetch(bad),/cache touched/,bad);   // fell through to the normal path
});

test("a fixed fallback file exists for every reminder time",()=>{
  const a=visit(), {ctx}=worker();
  for (const hm of ["06:00","06:30","07:00","07:30","08:00","08:30","09:00","09:30"]){
    const t=hm.replace(":",""), f=join(root,"reminders",t+".ics");
    assert.ok(existsSync(f),f+" (run npm run build)");
    const ics=readFileSync(f,"utf8");
    assert.equal(ics,ctx.reminderIcs(t,{start:"20261218",count:null,uid:"daily",assigned:false,tz:"America/New_York"},"20261218T000000Z"));
    assert.match(ics,new RegExp("DTSTART;TZID=America/New_York:20261218T"+t+"00\r"));
    assert.match(ics,/RRULE:FREQ=DAILY\r/);
    assert.ok(a.fn("calAppleHref")(hm).startsWith("reminders/"+t+".ics?"));
  }
});

/* ---- 2.11.2: the reminder names a time zone ----
   With no zone, Craig's iPhone read a 7:00 AM reminder as UTC and rang at
   2:00 AM in New York (Dec 23, 2026). */
test("every reminder start names a time zone, and the file carries that zone's rules",async()=>{
  const a=visit(); a.state.children.c1.assignment={start:"2026-12-13",nights:14};
  const z=a.fn("phoneZone")();
  for (const ics of [a.fn("calIcs")("07:00"), await worker().fetch(a.fn("calAppleHref")("07:00")).text(),
      readFileSync(join(root,"reminders","0700.ics"),"utf8")]){
    assert.doesNotMatch(ics.slice(ics.indexOf("BEGIN:VEVENT")),/^DTSTART:/m,"the event never starts without a zone");
    const tz=ics.match(/^DTSTART;TZID=([^:]+):/m)[1];
    assert.match(ics,new RegExp("BEGIN:VTIMEZONE\r\nTZID:"+tz.replace(/[/+]/g,"\\$&")+"\r"));
    assert.ok(ics.indexOf("END:VTIMEZONE")<ics.indexOf("BEGIN:VEVENT"));
  }
  assert.match(a.fn("calIcs")("07:00"),new RegExp("DTSTART;TZID="+z.replace(/[/+]/g,"\\$&")+":20261214T070000\r"));
});

test("New York's rules: the daylight-saving changes around a winter diary",()=>{
  const {ctx}=worker();
  const v=ctx.vtimezone("America/New_York",2026).join("\n");
  for (const [kind,at,from,to] of [["DAYLIGHT","20260308T020000","-0500","-0400"],["STANDARD","20261101T020000","-0400","-0500"],
      ["DAYLIGHT","20270314T020000","-0500","-0400"],["STANDARD","20271107T020000","-0400","-0500"]])
    assert.ok(v.includes(["BEGIN:"+kind,"DTSTART:"+at,"TZOFFSETFROM:"+from,"TZOFFSETTO:"+to,"END:"+kind].join("\n")),at);
  assert.equal(ctx.vtimezone("Asia/Tokyo",2026).filter(l=>l.startsWith("DTSTART")).length,1,"no daylight saving in Tokyo");
  /* southern hemisphere: Sydney leaves daylight time in April */
  assert.ok(ctx.vtimezone("Australia/Sydney",2026).join("\n").includes("BEGIN:STANDARD\nDTSTART:20260405T030000\nTZOFFSETFROM:+1100\nTZOFFSETTO:+1000"));
});

test("the worker's file uses the zone in the link, and the phone's own when a link has none",async()=>{
  const w=worker();
  const tokyo=await w.fetch("reminders/0700.ics?s=20261214&u=daily&z=Asia%2FTokyo").text();
  assert.match(tokyo,/DTSTART;TZID=Asia\/Tokyo:20261214T070000\r/);
  const own=await w.fetch("reminders/0700.ics?s=20261214&u=daily").text();
  assert.match(own,new RegExp("DTSTART;TZID="+w.ctx.phoneZone().replace(/[/+]/g,"\\$&")+":"));
});

test("the time zone helpers in index.html and sw.js are the same code",()=>{
  const cut=src=>{ const s=src.indexOf("/* ---- time zone for the reminder (2.11.2) ----");
    return src.slice(s, src.indexOf("function vtimezone",s)) + src.slice(src.indexOf("function vtimezone",s)).split("\n}\n")[0]; };
  const html=readFileSync(join(root,"index.html"),"utf8"), sw=readFileSync(join(root,"sw.js"),"utf8");
  assert.equal(cut(html),cut(sw));
});

test("one event per phone: a new time or new dates keep the same UID",()=>{
  const a=visit(); a.state.children.c1.assignment={start:"2026-12-13",nights:14};
  const uid=hm=>a.fn("calIcs")(hm).match(/^UID:.*$/m)[0];
  const first=uid("07:00");
  assert.equal(uid("08:30"),first);
  a.state.children.c1.assignment={start:"2026-12-20",nights:7};
  assert.equal(uid("07:00"),first);
  assert.doesNotMatch(first,/2026|0700/,"the UID says nothing about dates or times");
});

test("the Google link names the phone's time zone",()=>{
  const a=visit();
  assert.ok(a.fn("calGoogleHref")("07:00").endsWith("&ctz="+encodeURIComponent(a.fn("phoneZone")())));
});

test("the setup says what will be added before the parent taps",()=>{
  const a=visit(); a.state.children.c1.assignment={start:"2026-12-13",nights:14};
  const box=a.fn("calendarReminder")();
  assert.match(box.textContent,/Daily at 7:00 AM, starting tomorrow, through .*\(14 mornings\)/);
  a.state.children.c1.assignment={start:"2026-12-01",nights:7,continued:true};
  assert.match(a.fn("calSummary")("06:30"),/Daily at 6:30 AM, starting tomorrow, no end date/);
});

test("a reminder added before 2.11.2 is flagged so the family adds it again",()=>{
  const a=visit(); a.state.children.c1.assignment={start:"2026-12-13",nights:14};
  a.state.meta.calAddedAt="2026-12-13T14:00:00";
  assert.match(a.fn("calendarReminder")().textContent,/may ring at the wrong time[\s\S]*Delete it in your calendar/);
  a.state.meta.calTz="America/New_York";
  assert.doesNotMatch(a.fn("calendarReminder")().textContent,/wrong time/);
});
