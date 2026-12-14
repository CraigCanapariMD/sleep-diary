/* Night wakings recorded as they happen, and the first-evening and count fixes. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadApp } from "./harness.mjs";

const night=(date,x={})=>({date,lightsOut:"20:00",onset:"20:30",wake:"06:30",outOfBed:"07:00",awakenings:[],wakingStatus:"no",naps:[],notes:"",...x});
function setup(now,{live,settings={},entries=[night("2026-12-14"),night("2026-12-15")]}={}){
  const a=loadApp();
  a.setNow(now);
  a.fresh(entries,{initials:"AB",ageBand:"toddler",...settings});
  a.state.children.c1.assignment={start:"2026-12-14",nights:14};
  if (live) a.state.children.c1.live=live;
  a.view().classList.add("active");
  a.fn("renderDiary")();
  return a;
}
const LO={"2026-12-16":{naps:[],lightsOut:"20:05",at:{lightsOut:"2026-12-17T01:05:00Z"}}};
const draft=a=>a.state.children.c1.live["2026-12-16"];
const form=a=>{ a.editing="__new__"; a.fn("renderDiary")(); return a.view().children[0]; };

test("two taps record a waking, on the night that began the evening before",()=>{
  const a=setup("2026-12-17T02:10:00",{live:LO});
  a.view().button("Woke up in the night").click();
  assert.equal(draft(a).wakes[0].time,"02:10");
  assert.equal(a.state.children.c1.live["2026-12-17"],undefined);
  assert.match(a.view().textContent,/Awake since 2:10 AM/);
  assert.ok(!a.view().button("Woke up in the night"),"one waking at a time");
  a.setNow("2026-12-17T02:35:00");
  a.view().button("Back to sleep").click();
  assert.deepEqual({...draft(a).wakes[0]},{time:"02:10",back:"02:35",dur:"25"});
  assert.ok(a.view().button("Woke up in the night"),"ready for the next one");
  assert.deepEqual(Object.keys(a.state.children.c1.entries),["2026-12-14","2026-12-15"],"never an entry until the morning");
});

test("a waking before midnight crosses it correctly",()=>{
  const a=setup("2026-12-16T23:50:00",{live:LO});
  a.view().button("Woke up in the night").click();
  a.setNow("2026-12-17T00:15:00"); a.fn("renderDiary")();
  a.view().button("Back to sleep").click();
  assert.equal(draft(a).wakes[0].dur,"25");
});

test("the button waits for lights out in the evening and is gone in the day",()=>{
  assert.ok(!setup("2026-12-16T21:00:00").view().button("Woke up in the night"));
  assert.ok(setup("2026-12-16T21:00:00",{live:LO}).view().button("Woke up in the night"));
  for (const t of ["06:00","09:00","14:00"]) assert.ok(!setup("2026-12-17T"+t+":00",{live:LO}).view().button("Woke up in the night"),t);
  const saved=setup("2026-12-17T05:00:00",{entries:[night("2026-12-16")]});
  assert.ok(!saved.view().button("Woke up in the night"),"not after that night is saved");
});

test("a double tap never records a waking or ends one",()=>{
  const a=setup("2026-12-16T20:05:00");
  a.view().button("Lights out now").click();
  assert.ok(!a.view().button("Woke up in the night"),"not where Lights out now just was");
  a.setNow("2026-12-16T20:15:00"); a.fn("renderDiary")();
  a.view().button("Woke up in the night").click();
  a.view().button("Back to sleep").click();
  assert.equal(draft(a).wakes[0].back,"");
  a.setNow("2026-12-16T20:20:00"); a.view().button("Back to sleep").click();
  assert.equal(draft(a).wakes[0].dur,"5");
});

test("a waking with bedtime not recorded hides Lights out now",()=>{
  const a=setup("2026-12-17T02:10:00");
  a.view().button("Woke up in the night").click();
  assert.ok(!a.view().button("Lights out now"));
  assert.ok(a.view().button("Back to sleep").classList.contains("btn-primary"));
});

test("a teen going to bed after midnight still gets Lights out first",()=>{
  const a=setup("2026-12-17T01:30:00",{settings:{ageBand:"teen"}});
  assert.ok(a.view().button("Lights out now").classList.contains("btn-primary"));
  assert.ok(a.view().button("I woke up in the night"));
});

test("an unfinished waking stays on top after 4 am",()=>{
  const a=setup("2026-12-17T03:50:00",{live:LO});
  a.view().button("Woke up in the night").click();
  a.setNow("2026-12-17T04:20:00"); a.fn("renderDiary")();
  assert.ok(a.view().children[0].button("Back to sleep"));
  assert.match(a.view().textContent,/Up for the day\?/);
  a.setNow("2026-12-17T08:30:00"); a.fn("renderDiary")();
  assert.ok(!a.view().button("Back to sleep"));
  assert.match(a.view().children[0].textContent,/How was last night\?/);
  assert.doesNotMatch(a.view().textContent,/Awake since|in the morning/);
});

test("the morning form starts from the recorded wakings and saves them",()=>{
  const a=setup("2026-12-17T07:10:00",{live:{"2026-12-16":{...LO["2026-12-16"],wakes:[{time:"02:10",back:"02:35",dur:"25"}]}}});
  assert.match(a.view().textContent,/woke 2:10 AM, awake 25/);
  const f=form(a);
  assert.match(f.textContent,/1 waking/);
  f.button("Save night").click();
  const e=a.state.children.c1.entries["2026-12-16"];
  assert.equal(e.wakingStatus,"yes");
  assert.equal(e.awakenings.map(x=>x.time+"|"+x.dur).join(),"02:10|25");
  assert.equal(a.fn("computeNight")(e).waso,25);
  assert.equal(draft(a),undefined);
});

test("a waking with no Back to sleep asks, and is never guessed",()=>{
  const a=setup("2026-12-17T07:10:00",{live:{"2026-12-16":{...LO["2026-12-16"],wakes:[{time:"05:40",back:"",dur:""}]}}});
  const f=form(a);
  assert.match(f.textContent,/How long awake\?.*stayed up for the day, tap Remove/);
  f.button("Save night").click();
  assert.equal(a.state.children.c1.entries["2026-12-16"],undefined);
});

test("wakings survive a backup; an unreadable one is refused",()=>{
  const a=loadApp(), d={lightsOut:"20:05",naps:[],wakes:[{time:"02:10",back:"02:35",dur:"25"}]};
  assert.deepEqual({...a.fn("cleanLive")(d).wakes[0]},d.wakes[0]);
  assert.equal(a.fn("cleanLive")({naps:[],wakes:[{time:"25:99"}]}),null);
  assert.ok(a.fn("cleanLive")({naps:[],lightsOut:"20:05"}),"drafts from before this version still read");
});

test("the header and the card count the same nights",()=>{
  const a=setup("2026-12-16T09:00:00",{entries:[night("2026-12-13"),night("2026-12-14"),night("2026-12-15")]});
  assert.equal(a.fn("headerSub")(),"AB · 2 of 14 nights");
  assert.match(a.view().textContent,/2 of 14 nights recorded/);
  a.state.children.c1.assignment.continued=true;
  assert.equal(a.fn("headerSub")(),"AB · 3 nights saved");
});

test("the first bedtime leads after Start tonight instead",()=>{
  const a=loadApp();
  a.setNow("2026-12-14T11:00:00");
  a.fresh([],{initials:"AB"}); a.state.children.c1.entries={}; delete a.state.children.c1.assignment;
  a.view().classList.add("active"); a.fn("renderDiary")();
  a.view().button("Start tonight instead").click();
  a.setNow("2026-12-14T20:00:00"); a.fn("renderDiary")();
  assert.ok(a.view().children[0].button("Lights out now"));
});

test("the printed chart heading names the stripes",()=>{
  const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
  assert.doesNotMatch(html,/light = nap/);
  assert.match(html,/solid = night sleep, striped = nap/);
});
