import { test } from "node:test";
import assert from "node:assert/strict";
import { loadApp } from "./harness.mjs";

function visit() {
  const app = loadApp();
  app.setNow("2026-12-13T14:00:00");
  app.fresh([], { initials:"AB" });
  app.fn("renderDiary")();
  return app;
}

test("a real first night is baseline when the plan starts today", () => {
  const app = visit();
  assert.match(app.view().textContent, /Start with last night/);
  app.state.children.c1.plan = {start:"2026-12-13", targets:{bedtime:"20:00"}, checklist:[]};
  app.view().button("+ Add last night").click();
  const form = app.view();
  assert.match(form.textContent, /when sleep began/);
  const times = form.querySelectorAll("input").filter(i=>i.getAttribute("type")==="time");
  ["20:00","20:30","06:30","06:45"].forEach((value,i)=>{
    times[i].value = value;
    times[i].dispatch("input");
  });
  app.view().button("No").click();
  form.button("Save night").click();
  const summary = app.fn("computeSummary")();
  assert.equal(summary.n,1);
  assert.equal(summary.first,"2026-12-12");
  assert.equal(app.fn("planAdherence")(),null);
  assert.doesNotMatch(app.view().textContent,/Start with last night/);
  app.setNow("2026-12-14T08:00:00");
  app.view().button("+ Add last night").click();
  assert.doesNotMatch(app.view().textContent,/when sleep began/);
  app.view().button("No").click();
  app.view().button("Save night").click();
  assert.equal(app.fn("planAdherence")().nights,1);
  assert.equal(app.fn("computeSummary")().n,2);
});

test("starting tonight creates no skipped or saved night and preserves access", () => {
  const app = visit();
  app.view().button("Start tonight instead").click();
  app.fn("renderDiary")();
  assert.match(app.view().textContent,/Tomorrow morning/);
  assert.equal(app.fn("computeSummary")(),null);
  assert.equal(Object.keys(app.state.children.c1.skipped).length,0);
  app.view().button("+ Add last night").click();
  assert.match(app.view().textContent,/when sleep began/);
  app.view().button("Cancel").click();
  app.setNow("2026-12-14T08:00:00");
  app.fn("renderDiary")();
  assert.match(app.view().textContent,/0 of 14 nights recorded/);
  assert.ok(app.view().button("+ Add last night"));
});

test("a first live draft keeps Finish last night and its form guidance", () => {
  const app = visit();
  app.setNow("2026-12-13T20:00:00");
  app.fn("renderDiary")();
  app.view().button("Lights out now").click();
  app.setNow("2026-12-14T08:00:00");
  app.fn("renderDiary")();
  assert.doesNotMatch(app.view().textContent,/Start tonight instead/);
  app.view().button("Finish last night").click();
  assert.match(app.view().textContent,/wakings you know about/);
});

const times = form => form.querySelectorAll("input").filter(i=>i.getAttribute("type")==="time");
const values = form => times(form).slice(0,4).map(i=>i.value);
const type = (input, value) => { input.value = value; input.dispatch("input"); };
function saveFirst(app, list) {
  app.view().button("+ Add last night").click();
  list.forEach((value,i)=> type(times(app.view())[i], value));
  app.view().button("No").click();
  app.view().button("Save night").click();
}
function secondNight(list) {
  const app = visit();
  saveFirst(app, list);
  app.setNow("2026-12-14T08:00:00");
  app.fn("renderDiary")();
  app.view().button("+ Add last night").click();
  return app;
}

test("later nights keep the carried sleep onset and rising times", () => {
  const app = secondNight(["20:00","20:30","06:30","06:45"]);
  const form = app.view();
  type(times(form)[0],"20:15");
  type(times(form)[2],"06:40");
  assert.deepEqual(values(form),["20:15","20:30","06:40","06:45"]);
  assert.doesNotMatch(form.textContent,/when sleep began/);
  /* a later time pushes the pair along and explains it; moving back restores it */
  type(times(form)[0],"21:00");
  assert.deepEqual(values(form),["21:00","21:00","06:40","06:45"]);
  assert.match(form.textContent,/when sleep began/);
  type(times(form)[0],"20:15");
  assert.equal(values(form)[1],"20:30");
});

test("carried times are kept across midnight and noon", () => {
  const app = secondNight(["23:30","00:15","11:45","12:10"]);
  const form = app.view();
  type(times(form)[0],"23:50");
  type(times(form)[2],"11:55");
  assert.deepEqual(values(form),["23:50","00:15","11:55","12:10"]);
});

test("the time hints return on a later night when a pair matches", () => {
  const app = secondNight(["20:00","20:00","06:30","06:45"]);
  assert.match(app.view().textContent,/when sleep began/);
  assert.doesNotMatch(app.view().textContent,/enter the later time here/);
  type(times(app.view())[1],"20:20");
  assert.doesNotMatch(app.view().textContent,/when sleep began/);
});

test("the first night comes before the reminder; later Right now leads", () => {
  const app = visit();
  let text = app.view().textContent;
  assert.ok(text.indexOf("Start with last night") < text.indexOf("Daily reminder"));
  assert.match(text,/not for emergencies/);
  saveFirst(app,["20:00","20:30","06:30","06:45"]);
  text = app.view().textContent;
  assert.ok(text.indexOf("Right now") < text.indexOf("parent fills in"));
});

test("starting tonight offers the reminder until it is set, and Setup still folds", () => {
  const app = visit();
  app.view().button("Start tonight instead").click();
  app.view().button("Set a reminder for tomorrow morning").click();
  saveFirst(app,["20:00","20:30","06:30","06:45"]);
  assert.doesNotMatch(app.view().textContent,/Child's initials/);
  const other = visit();
  other.state.meta.calAddedAt = "2026-12-13T14:00:00Z";
  other.view().button("Start tonight instead").click();
  assert.equal(other.view().button("Set a reminder for tomorrow morning"), null);
});

test("the report leaves the first saved entry out of the next-day count", () => {
  const app = loadApp();
  const n = (date, loggedAt) => ({date,lightsOut:"20:00",onset:"20:30",wake:"06:30",outOfBed:"06:45",awakenings:[],naps:[],notes:"",loggedAt});
  const first = n("2026-12-12","2026-12-13T14:00:00");
  app.fresh([first]);
  let st = app.fn("computeSummary")().logging;
  assert.equal(st.stamped,0);
  assert.match(app.fn("loggingLine")(st),/First entry .* not counted.*No later nights/);
  app.fresh([first, n("2026-12-13","2026-12-14T08:00:00")]);
  const s = app.fn("computeSummary")();
  assert.equal(s.n,2);
  assert.match(app.fn("loggingLine")(s.logging),/^1 of 1 later night logged the next day/);
  /* an older night with no log time: the first entry isn't known */
  app.fresh([n("2026-12-11",undefined), first]);
  st = app.fn("computeSummary")().logging;
  assert.equal(st.firstSaved,null);
  assert.equal(st.stamped,1);
});
