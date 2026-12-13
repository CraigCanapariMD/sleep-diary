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
  form.button("Save night").click();
  const summary = app.fn("computeSummary")();
  assert.equal(summary.n,1);
  assert.equal(summary.first,"2026-12-12");
  assert.equal(app.fn("planAdherence")(),null);
  assert.doesNotMatch(app.view().textContent,/Start with last night/);
  app.setNow("2026-12-14T08:00:00");
  app.view().button("+ Add last night").click();
  assert.doesNotMatch(app.view().textContent,/when sleep began/);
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
  assert.match(app.view().textContent,/Start with last night/);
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
