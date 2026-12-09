/* Night and summary calculations (computeNight, computeSummary).
   Fixtures are made up. Known bugs from the v2.9.1 review are marked
   { todo } so they report without failing the run; the fix flips each one
   into a normal test. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadApp } from "./harness.mjs";

const app = loadApp();
const computeNight = app.fn("computeNight");
const computeSummary = app.fn("computeSummary");
const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.01, `${msg}: ${a} vs ${b}`);

/* the review's baseline night */
const BASE = {
  date: "2026-12-01", lightsOut: "20:00", onset: "20:30", wake: "06:30", outOfBed: "07:00",
  awakenings: [{ time: "01:00", dur: "30", help: "none" }],
  naps: [{ asleep: "13:00", woke: "14:00", dur: "60" }, { asleep: "14:30", woke: "15:00", dur: "30" }],
  notes: "",
};
const NIGHT2 = {
  date: "2026-12-02", lightsOut: "20:00", onset: "20:30", wake: "06:30", outOfBed: "07:00",
  awakenings: [], naps: [], noNap: true, napAsked: true, notes: "",
};

test("baseline night", () => {
  const c = computeNight(BASE);
  assert.equal(c.valid, true);
  assert.equal(c.tib, 660); assert.equal(c.sol, 30); assert.equal(c.spt, 600);
  assert.equal(c.waso, 30); assert.equal(c.tst, 570); close(c.se, 86.3636, "SE");
  assert.equal(c.napSleep, 90); assert.equal(c.tst24, 660);
  assert.equal(c.warnings.length, 0);
});

test("second night: no wakings, no naps", () => {
  const c = computeNight(NIGHT2);
  assert.equal(c.tst, 600); close(c.se, 90.9091, "SE"); assert.equal(c.waso, 0); assert.equal(c.napSleep, 0);
});

test("summary of the two nights", () => {
  app.fresh([BASE, NIGHT2]);
  const s = computeSummary();
  assert.equal(s.tst.m, 585); close(s.se.m, 88.6364, "SE mean"); assert.equal(s.waso.m, 15);
  assert.equal(s.napSleep.m, 45); assert.equal(s.tst24.m, 630);
});

test("a waking outside the sleep window takes no sleep away", () => {
  const c = computeNight({ ...BASE, awakenings: [{ time: "18:00", dur: "30" }] });
  assert.equal(c.waso, 0); assert.equal(c.tst, 600);
});

/* ---- known bugs (review P0-6, P0-7, P0-8, P1-7, P1-11) ---- */
test("late sleeper: lights out 3 AM, out of bed 1 PM", { todo: "P0-6: noon wrap gives negative time in bed" }, () => {
  const c = computeNight({ lightsOut: "03:00", onset: "03:30", wake: "12:30", outOfBed: "13:00", awakenings: [], naps: [] });
  assert.equal(c.tib, 600); assert.equal(c.tst, 540); close(c.se, 90, "SE");
});

test("overlapping wakings count once", { todo: "P0-7: overlap counted twice" }, () => {
  const c = computeNight({ ...BASE, naps: [], awakenings: [{ time: "01:00", dur: "30" }, { time: "01:15", dur: "30" }] });
  assert.equal(c.waso, 45); assert.equal(c.tst, 555);
});

test("overlapping naps count once", { todo: "P0-7: overlap counted twice" }, () => {
  const c = computeNight({ ...BASE, awakenings: [], naps: [{ asleep: "13:00", woke: "14:00" }, { asleep: "13:30", woke: "14:30" }] });
  assert.equal(c.napSleep, 90);
});

test("onset before lights out stays out of the SE average", { todo: "P0-8: SE 125% reaches the report" }, () => {
  const bad = { date: "2026-12-03", lightsOut: "22:00", onset: "20:00", wake: "06:00", outOfBed: "06:00", awakenings: [], naps: [] };
  app.fresh([NIGHT2, bad]);
  const s = computeSummary();
  assert.ok(s.se.m <= 100, "SE mean " + s.se.m);
});

test("a legacy negative untimed waking can't add sleep", { todo: "P0-8: TST exceeds the sleep period" }, () => {
  const c = computeNight({ ...BASE, naps: [], awakenings: [{ dur: "-60" }] });
  assert.ok(c.tst <= c.spt);
});

test("nap length comes from its times", { todo: "P1-11: stored dur can disagree" }, () => {
  const napDur = app.fn("napDur");
  assert.equal(napDur({ asleep: "13:00", woke: "14:00", dur: "90" }), "60");
});
