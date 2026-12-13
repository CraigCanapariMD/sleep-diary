import {test} from "node:test";
import assert from "node:assert/strict";
import {loadApp} from "./harness.mjs";

function night(date,extra={}){
  return {date,lightsOut:"20:00", onset:"20:30", wake:"06:30", outOfBed:"07:00",
    awakenings:[],naps:[],notes:"", ...extra};
}
function visit(entries=[],now="2026-12-13T14:00:00"){
  const app=loadApp();
  app.setNow(now);
  app.fresh(entries,{initials:"AB"});
  return app;
}
function start(app,nights=14){
  app.state.children.c1.assignment={start:"2026-12-13",nights};
}
test("a deferred first entry starts the period immediately and survives reopening",()=>{
  const a=visit();
  a.fn("renderDiary")();
  a.view().button("Start tonight instead").click();
  const b=visit();
  b.state=b.fn("migrateState")(JSON.parse(JSON.stringify(a.state)));
  b.setNow("2026-12-14T09:00:00");
  assert.equal(b.fn("assignmentStats")().missing,1);
  assert.equal(b.fn("assignmentStats")().end,"2026-12-26");
  assert.equal(b.fn("assignmentStats")().recorded,0);
});
test("return is due on morning 14 even when most nights are missing",()=>{
  const a=visit([night("2026-12-12"),night("2026-12-13",{loggedAt:"2026-12-14T08:00:00",live:{lightsOut:true}}),
    night("2026-12-14",{loggedAt:"2026-12-17T09:00:00"})],"2026-12-26T18:00:00");
  start(a);
  assert.equal(a.fn("assignmentStats")().finished,false);
  a.setNow("2026-12-27T08:00:00");
  a.fn("renderDiary")();
  const s=a.fn("assignmentStats")();
  assert.deepEqual([s.recorded,s.missing,s.next,s.morning,s.late,s.live],[2,12,1,1,1,1]);
  assert.match(a.view().textContent,/One last morning/);
  assert.match(a.fn("buildBriefReport")(),/2\/14 recorded, 12 missed/);
  assert.match(a.fn("buildBriefReport")(),/3 nights .*including one baseline/);
  a.view().button("Continue recording").click();
  assert.equal(a.fn("computeSummary")().n,3);
  assert.doesNotMatch(a.view().textContent,/One last morning/);
  assert.equal(a.fn("reminderCount")(),null);
});
test("a 14-night diary does not silently exclude a first independent morning",()=>{
  const a=visit([night("2026-12-13",{loggedAt:"2026-12-14T08:00:00"})],"2026-12-14T09:00:00");
  start(a);
  assert.match(a.fn("buildTextReport")(),/Next day 1\/1/);
  assert.doesNotMatch(a.fn("buildTextReport")(),/First entry/);
});
test("calendar reminders end after the last assigned morning, even if added late",()=>{
  const a=visit();
  start(a);
  assert.match(a.fn("calIcs")("07:30"),/DTSTART:20261214T073000[\s\S]*FREQ=DAILY;COUNT=14/);
  assert.match(decodeURIComponent(a.fn("calGoogleHref")("07:30")),/COUNT=14/);
  a.setNow("2026-12-26T22:00:00");
  assert.match(a.fn("calIcs")("07:30"),/COUNT=1\r/);
  a.setNow("2026-12-27T07:00:00");
  assert.equal(a.fn("reminderCount")(),0);
  assert.doesNotMatch(a.fn("calendarReminder")().textContent,/Add to Apple/);
});
test("older diaries are open ended and legacy no-row nights remain interpretable",()=>{
  const a=visit([night("2026-12-12")]);
  a.fn("beginAssignment")();
  assert.equal(a.fn("assignmentStats")(),null);
  assert.equal(a.fn("computeSummary")().tst.m,600);
  assert.match(a.fn("buildCSV")(),/,legacy,/);
});
test("unknown wakings count as recorded but never supply zeros or uninterrupted sleep",()=>{
  const a=visit([night("2026-12-13",{wakingStatus:"unknown"})],"2026-12-14T08:00:00");
  start(a);
  const s=a.fn("computeSummary")();
  assert.equal(a.fn("assignmentStats")().recorded,1);
  assert.equal(s.sol.m,30);
  for(const k of ["tst","se","waso","nAw","nHelp","tst24"]) assert.ok(Number.isNaN(s[k].m),k);
  assert.equal(a.fn("weeklySE")(s).length,0);
  assert.equal(a.fn("rasterFor")(s.rows[0].e),null);
  for (const fn of ["buildTextReport","buildBriefReport","buildCSV","buildResearchCSV"])
    assert.doesNotMatch(a.fn(fn)(),/NaN|undefined|Infinity/);
  for (const fn of ["buildCSV","buildResearchCSV"]){
    const [header,row]=a.fn(fn)().split("\n").map(x=>x.split(","));
    assert.equal(header.length,row.length);
    for(const k of ["tst_min","se_pct","waso_min","n_awakenings","n_parent_interventions"])
      assert.equal(row[header.indexOf(k)],"");
    assert.equal(row[header.indexOf("waking_status")],"unknown");
  }
  for (const fn of ["renderSummary","renderChart","renderShare","buildPrintReport"]) a.fn(fn)();
  assert.doesNotMatch(a.view("summary").textContent,/NaN|undefined/);
  assert.match(a.view("chart").textContent,/unknown wakings/);
});
test("mixed weeks retain known sleep and include all valid clock times",()=>{
  const a=visit([night("2026-12-10",{awakenings:[{time:"01:00",dur:"60",help:"none"}]}),
    night("2026-12-11",{wakingStatus:"unknown", onset:"21:30"})]);
  const s=a.fn("computeSummary")();
  assert.equal(s.tst.m,540);
  assert.equal(s.waso.m,60);
  assert.equal(s.sol.m,60);
  assert.equal(a.fn("weeklySE")(s)[0].n,1);
  assert.equal(a.fn("computeSRI")(),null);
});
test("new nights require a waking response and copied times need confirmation",()=>{
  const a=visit([night("2026-12-11")]);
  const f=a.fn("entryForm")(null,null);
  f.button("Save night").click();
  assert.match(a.toasts.at(-1),/Choose No/);
  f.button("Not sure").click();
  a.answerConfirm(false);
  f.button("Save night").click();
  assert.match(a.confirms.at(-1),/All four/);
  assert.equal(a.fn("computeSummary")().n,1);
  a.answerConfirm(true);
  f.button("Save night").click();
  assert.equal(a.state.children.c1.entries["2026-12-12"].wakingStatus,"unknown");
});
test("switching from an entered waking to No requires permission to discard",()=>{
  const a=visit([night("2026-12-11")]);
  const f=a.fn("entryForm")(null,null);
  f.button("Yes").click();
  const field=f.querySelector("[data-aw] input"); field.value="01:00";field.dispatch("input");
  a.answerConfirm(false); f.button("No").click();
  assert.equal(f.querySelector("[data-aw] input").value,"01:00");
});
test("backup travels with assignment and uncertainty",()=>{
  const a=visit([night("2026-12-13",{wakingStatus:"unknown"})]);start(a,7);
  const b=visit();
  b.fn("applyBackup")(JSON.parse(a.fn("backupPayload")()));
  assert.equal(b.fn("assignmentStats")().end,"2026-12-19");
  assert.equal(b.fn("computeSummary")().wakeUnknown,1);
});


test("a family completes the last night, then finds Share and a bounded short report",()=>{
  const a=visit([night("2026-12-11",{notes:"earlier"}),night("2026-12-12",{notes:"baseline"}),night("2026-12-13")],"2026-12-27T08:00:00");
  start(a);
  a.fn("renderDiary")();
  a.view().button(/^Add final night/).click();
  a.view().button("No").click();
  a.view().button("Save night").click();
  assert.match(a.view().textContent,/Your diary is ready to share/);
  a.view().button("Share with my sleep team").click();
  assert.match(a.view("share").textContent,/Copy short summary for MyChart/);
  assert.match(a.fn("buildBriefReport")(),/3 nights .*including one baseline/);
  assert.doesNotMatch(a.fn("buildBriefReport")(),/earlier|NOTES/);
  assert.match(a.fn("buildTextReport")(),/earlier/);
});
test("a teenage diary retains bed time but neither efficiency under uncertainty",()=>{
  const a=visit([night("2026-12-12",{intoBed:"19:00",wakingStatus:"unknown"})]);
  a.state.children.c1.settings.ageBand="teen";
  const s=a.fn("computeSummary")();
  assert.equal(s.rows[0].b.tibBed,720);
  assert.ok(Number.isNaN(s.seBed.m) && Number.isNaN(s.se.m));
  assert.doesNotMatch(a.fn("buildTextReport")(),/NaN/);
});
test("native reminders start tomorrow, stop after night 14 and cancel on request",async()=>{
  let ids=[], scheduled=[];
  const plugin={cancel:async x=>{ids=x.notifications.map(n=>n.id);},
    requestPermissions:async()=>({display:"granted"}),schedule:async x=>{scheduled=x.notifications;}};
  const a=loadApp({capacitor:{isNativePlatform:()=>true,Plugins:{LocalNotifications:plugin}}});
  a.fresh(); a.setNow("2026-12-13T06:00:00");
  Object.assign(a.state.meta.reminder,{enabled:true,first:"2026-12-14",until:"2026-12-27"});
  await a.fn("applyReminder")();
  assert.equal(scheduled.length,14);
  assert.equal(scheduled[0].schedule.at.getDate(),14);
  assert.equal(scheduled.at(-1).schedule.at.getDate(),27);
  const previous=scheduled;
  a.state.meta.reminder.enabled=false;scheduled=[];ids=[];
  await a.fn("applyReminder")();
  assert.ok(previous.every(x=>ids.includes(x.id)));
  assert.equal(scheduled.length,0);
});
test("a custom assignment crosses New Year and survives a missed first week",()=>{
  const a=visit([],"2026-12-27T12:00:00");
  a.fn("renderDiary")();
  const select=a.view().querySelector("#duration");
  select.value="custom";select.dispatch("change");
  const n=a.view().querySelector("input[type=number]"); n.value="10";
  a.view().button("Use this length").click();
  a.setNow("2027-01-06T09:00:00");
  a.fn("renderDiary")();
  const s=a.fn("assignmentStats")();
  assert.equal(s.end,"2027-01-05");assert.equal(s.missing,10);
  assert.doesNotMatch(a.view().textContent,/Your diary is ready/);
});
