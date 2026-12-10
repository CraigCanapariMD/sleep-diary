/* "Right now": recording bedtime and naps as they happen. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadApp } from "./harness.mjs";

function setup(nowIso) {
  const app = loadApp();
  app.fresh([{ date: "2026-12-07", lightsOut: "20:00", onset: "20:30", wake: "06:30", outOfBed: "07:00", awakenings: [], naps: [], notes: "" }],
    { initials: "TS" });
  app.setNow(nowIso);
  return app;
}
const card = app => app.fn("rightNowCard")();

test("Nap started records the time of the tap", () => {
  const app = setup("2026-12-09T11:05:00");
  card(app).button("Nap started").click();
  assert.equal(app.state.children.c1.live["2026-12-09"].naps[0].asleep, "11:05");
});

test("a tap later than the screen was drawn records the tap time", () => {
  const app = setup("2026-12-09T19:15:00");
  const c = card(app);                  // screen drawn at 7:15 PM
  app.setNow("2026-12-09T20:00:00");    // parent comes back and taps at 8:00
  c.button("Lights out now").click();
  assert.equal(app.state.children.c1.live["2026-12-09"].lightsOut, "20:00");
});

test("the screen redraws when the app comes back", () => {
  const app = setup("2026-12-09T19:15:00");
  app.view().classList.add("active");
  app.fn("renderDiary")();
  app.setNow("2026-12-09T20:00:00");
  app.document.visibilityState = "visible";
  app.fire("visibilitychange");
  const h2 = app.view().querySelectorAll("h2").find(h => /^Right now/.test(h.textContent));
  assert.match(h2.textContent, /· 8:00 PM$/);
});

test("a long nap gets the 'tap Change' note", () => {
  const app = setup("2026-12-09T16:10:00");
  app.state.children.c1.live = { "2026-12-09": { naps: [{ asleep: "11:05", woke: "16:05", dur: "300" }], at: {} } };
  assert.match(card(app).textContent, /long nap\. If it ended earlier, tap Change/);
});

test("lights out tapped after midnight goes on the night before", () => {
  const app = setup("2026-12-09T23:50:00");
  const c = card(app);
  app.setNow("2026-12-10T00:20:00");
  c.button("Lights out now").click();
  const d = app.state.children.c1.live["2026-12-09"];
  assert.equal(d.lightsOut, "00:20");
  assert.equal(app.state.children.c1.live["2026-12-10"], undefined);
});

test("no redraw while a Change box is open", () => {
  const app = setup("2026-12-09T19:15:00");
  app.view().classList.add("active");
  app.fn("renderDiary")();
  app.rnEdit = "lo";
  const before = app.view().children[0];
  app.setNow("2026-12-09T20:00:00");
  app.fire("visibilitychange");
  assert.equal(app.view().children[0], before);
});

test("a half-typed Change box survives a look at another tab", () => {
  const app = setup("2026-12-09T20:30:00");
  app.state.children.c1.live = { "2026-12-09": { lightsOut: "20:05", naps: [], at: {} } };
  app.view().classList.add("active");
  app.fn("renderDiary")();
  app.view().button("✎ Change").click();
  const box = app.view().querySelector(".rn-edit input");
  box.value = "19:50"; box.dispatch("input");
  app.fn("renderDiary")();                 // back from the Summary tab
  assert.equal(app.view().querySelector(".rn-edit input").value, "19:50");
  app.view().button("Cancel").click();
  app.view().button("✎ Change").click();   // reopened: starts from what's saved
  assert.equal(app.view().querySelector(".rn-edit input").value, "20:05");
});
