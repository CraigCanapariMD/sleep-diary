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
  assert.equal(b.fn("assignmentStats")().missing,0);
  assert.equal(b.fn("assignmentStats")().toEnter,"2026-12-13");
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
  assert.deepEqual([s.recorded,s.missing,s.next,s.morning,s.late,s.live],[2,11,1,1,1,1]);
  assert.match(a.view().textContent,/One last morning/);
  assert.match(a.fn("buildBriefReport")(),/2 of 14 recorded, 11 missed, last night not entered yet/);
  assert.match(a.fn("buildBriefReport")(),/3 nights including baseline/);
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
  assert.match(a.fn("calIcs")("07:30"),/DTSTART;TZID=[^:\r]+:20261214T073000[\s\S]*FREQ=DAILY;COUNT=14/);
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
  assert.match(a.fn("buildBriefReport")(),/3 nights including baseline/);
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
  a.view().querySelector("#durationLine").click();
  const select=a.view().querySelector("#duration");
  select.value="custom";select.dispatch("change");
  const n=a.view().querySelector("input[type=number]"); n.value="10";
  a.view().button("Use this length").click();
  a.setNow("2027-01-06T09:00:00");
  a.fn("renderDiary")();
  const s=a.fn("assignmentStats")();
  assert.equal(s.end,"2027-01-05");assert.equal(s.missing,9);assert.equal(s.toEnter,"2027-01-05");
  assert.doesNotMatch(a.view().textContent,/Your diary is ready/);
});

const labels=a=>a.view().buttons().map(b=>b.textContent.trim());
function render(a,now){ if(now)a.setNow(now); a.fn("renderDiary")(); return a.view().textContent; }

test("the morning button leads the screen and last night is not missed yet",()=>{
  const a=visit([night("2026-12-12")],"2026-12-14T07:15:00");
  start(a);
  let text=render(a);
  assert.equal(labels(a)[0],"+ Add last night");
  assert.equal(labels(a).filter(x=>/Add last night|Last night \(/.test(x)).length,1);
  assert.doesNotMatch(text,/Missing/);
  assert.equal(a.view().button("Nap started").className,"btn-secondary");
  /* once the day is over it is missing, and the next night is the one to enter */
  render(a,"2026-12-15T07:15:00");
  assert.equal(a.fn("assignmentStats")().missing,1);
  assert.equal(a.fn("assignmentStats")().toEnter,"2026-12-14");
  a.view().button("I don’t remember last night").click();
  assert.equal(a.fn("assignmentStats")().missing,2);
  assert.equal(a.fn("assignmentStats")().toEnter,null);
});
test("a bedtime draft is finished from the one button at the top",()=>{
  const a=visit([night("2026-12-12")],"2026-12-14T07:15:00");
  start(a);
  a.state.children.c1.live={"2026-12-13":{lightsOut:"20:10",naps:[],at:{}}};
  render(a);
  assert.equal(labels(a)[0],"Finish last night");
  assert.equal(labels(a).filter(x=>x==="Finish last night").length,1);
  a.view().button("Finish last night").click();
  assert.equal(a.view().querySelectorAll("input").find(i=>i.getAttribute("type")==="time").value,"20:10");
});
test("sharing leads after the final morning and survives Continue recording",()=>{
  const a=visit([night("2026-12-12"),night("2026-12-13")],"2026-12-27T08:00:00");
  start(a); render(a);
  assert.match(labels(a)[0],/^Add final night/);
  assert.equal(a.view().button("Share with my sleep team").className,"btn-secondary");
  assert.match(render(a,"2026-12-28T08:00:00"),/ready to share/);
  assert.equal(labels(a)[0],"Share with my sleep team");
  assert.equal(a.view().button("Share with my sleep team").className,"btn-primary");
  a.view().button("Continue recording").click();
  render(a,"2027-01-05T08:00:00");
  assert.match(a.view().textContent,/Share your 14 nights/);
  a.view().button("Share with my sleep team").click();
  assert.match(a.fn("buildBriefReport")(),/2026-12-13 to 2026-12-26: 1 of 14 recorded, 13 missed/);
});
test("a cancelled calendar event can be set again without a second series",()=>{
  const a=visit([night("2026-12-12")]); start(a);
  const uid=()=>a.fn("calIcs")("07:00").match(/UID:.*/)[0], first=uid();
  a.state.meta.calAddedAt="2026-12-13T14:00:00"; a.state.meta.calTz="America/New_York";
  render(a,"2026-12-16T08:00:00");
  assert.ok(a.view().button("Reminder not in your calendar? Set it again"));
  assert.equal(uid(),first);
  assert.match(a.fn("calIcs")("07:00"),/DTSTART;TZID=[^:\r]+:20261217T070000[\s\S]*COUNT=11\r[\s\S]*After the last morning\\, share your diary/);
});
test("restoring into an icon with no nights keeps the backup's dates",()=>{
  const src=visit([night("2026-12-12"),night("2026-12-13")],"2026-12-14T08:00:00"); start(src);
  const backup=JSON.parse(src.fn("backupPayload")());
  const icon=visit([],"2026-12-14T09:00:00");
  icon.state.children.c1.assignment={start:"2026-12-14",nights:7};
  icon.fn("applyBackup")(backup);
  assert.equal(icon.fn("assignmentStats")().start,"2026-12-13");
  assert.equal(icon.fn("assignmentStats")().recorded,1);
  /* a phone that already has nights keeps its own dates */
  const used=visit([night("2026-12-14")],"2026-12-15T09:00:00");
  used.state.children.c1.assignment={start:"2026-12-14",nights:7};
  used.fn("applyBackup")(backup);
  assert.equal(used.fn("assignmentStats")().start,"2026-12-14");
});
test("erasing a practice diary clears its dates, gaps and drafts",()=>{
  const a=visit([night("2026-12-12")],"2026-12-20T09:00:00"); start(a);
  Object.assign(a.state.children.c1,{skipped:{"2026-12-14":"x"},live:{"2026-12-19":{lightsOut:"20:00",naps:[],at:{}}}});
  a.fn("renderShare")(); a.answerConfirm(true);
  a.view("share").button("Erase this child's diary data").click();
  const c=a.state.children.c1;
  assert.deepEqual([Object.keys(c.entries).length,Object.keys(c.skipped).length,Object.keys(c.live).length,c.assignment],[0,0,0,undefined]);
  assert.match(render(a),/Start with last night/);
  assert.equal(a.fn("proposedAssignment")().start,"2026-12-20");
});
test("a finished period asks for a first evening before starting another",()=>{
  const a=visit([night("2026-12-13")],"2027-03-01T14:00:00"); start(a);
  const f=()=>a.fn("assignmentFields")();
  f().querySelector("#durationLine").click();
  let box=f(); const menu=box.querySelector("#duration");
  menu.value="7"; menu.dispatch("change");
  assert.equal(a.state.children.c1.assignment.start,"2026-12-13");
  assert.equal(box.querySelector("#startDate").value,"2027-03-01");
  box.button("Start these dates").click();
  assert.deepEqual({...a.state.children.c1.assignment},{start:"2027-03-01",nights:7});
  assert.equal(Object.keys(a.state.children.c1.entries).length,1);
});
test("a delayed start waits, and reminders begin the morning after it",()=>{
  const a=visit(); a.fn("renderDiary")();
  a.view().querySelector("#durationLine").click();
  const d=a.view().querySelector("#startDate"); d.value="2026-12-20"; d.dispatch("change");
  assert.match(a.view().textContent,/Start on .*Dec 20 instead/);
  const s=a.fn("assignmentStats")();
  assert.deepEqual([s.start,s.end,s.missing,s.toEnter],["2026-12-20","2027-01-02",0,null]);
  assert.match(a.fn("calIcs")("07:00"),/DTSTART;TZID=[^:\r]+:20261221T070000[\s\S]*COUNT=14\r/);
  assert.match(decodeURIComponent(a.fn("calGoogleHref")("07:00")),/dates=20261221T/);
  assert.equal(render(a,"2026-12-18T08:00:00").includes("Missing"),false);
});
test("a waking with no length points to Not sure and Notes",()=>{
  const a=visit([night("2026-12-11")]);
  const f=a.fn("entryForm")(null,null);
  f.button("Yes").click();
  const i=f.querySelector("[data-aw] input"); i.value="01:00"; i.dispatch("input");
  f.button("Save night").click();
  assert.match(a.toasts.at(-1),/Not sure .*Notes/);
  a.answerConfirm(true); f.button("Not sure").click();
  assert.match(f.textContent,/Tell us what you know in Notes/);
});
test("the short summary is statistics plus missed and unknown dates, and stays short",()=>{
  const list=[]; const pad=n=>String(n).padStart(2,"0");
  for(let i=0;i<15;i++){
    const d="2026-12-"+pad(12+i); if(i===4||i===9) continue;
    list.push(night(d,{lightsOut:"20:"+pad(5+i),onset:"20:"+pad(30+i),wake:"06:"+pad(20+i),loggedAt:"2026-12-"+pad(13+i)+"T08:00:00",
      napAsked:true,noNap:true, notes:i===3?"cold, woke twice":"",
      ...(i===3||i===11?{wakingStatus:"unknown"}:i%2?{wakingStatus:"no"}:{wakingStatus:"yes",awakenings:[{time:"01:00",dur:"25",help:"voice"}]})}));
  }
  const a=visit(list,"2026-12-27T08:00:00"); start(a);
  a.state.children.c1.skipped={"2026-12-16":"2026-12-17T08:00:00"};
  const t=a.fn("buildBriefReport")();
  assert.match(t,/^Missed nights: 12\/16, 12\/21\.$/m);
  assert.match(t,/^Unknown wakings: 2 nights \(12\/15, 12\/23\)\./m);
  assert.doesNotMatch(t,/^12\//m);
  assert.match(t,/Variability \(SD\): sleep onset \d+ min, wake time \d+ min/);
  assert.match(t,/Notes on 1 night/);
  assert.doesNotMatch(t,/cold|NaN|undefined/);
  assert.match(t,/^[\x0a\x20-\x7e]*$/,"plain characters only");
  assert.ok(t.length<700,"length "+t.length);
  if (process.env.SHOW) console.log(t.length+"\n"+t);
});
test("missed dates in the short summary are joined into runs, and last night waits",()=>{
  const a=visit([night("2026-12-12"),night("2026-12-13"),night("2026-12-17")],"2026-12-20T08:00:00"); start(a);
  assert.match(a.fn("buildBriefReport")(),/^Missed nights: 12\/14-12\/16, 12\/18\.$/m);
  a.setNow("2026-12-27T08:00:00");
  a.state.children.c1.skipped={"2026-12-26":"2026-12-27T08:00:00"};
  assert.match(a.fn("buildBriefReport")(),/^Missed nights: 12\/14-12\/16, 12\/18-12\/26\.$/m);
});
test("the Share screen asks for the message and the PDF",()=>{
  const a=visit([night("2026-12-12")],"2026-12-27T08:00:00"); start(a);
  a.fn("renderShare")();
  const t=a.document.querySelector("#view-share").textContent;
  assert.match(t,/two things/); assert.match(t,/1\. Copy the message/); assert.match(t,/2\. Save the PDF and attach it/);
  assert.match(t,/email the PDF to the address your clinic gave you/);
});
