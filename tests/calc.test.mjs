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
test("late sleeper: lights out 3 AM, out of bed 1 PM", () => {
  const c = computeNight({ lightsOut: "03:00", onset: "03:30", wake: "12:30", outOfBed: "13:00", awakenings: [], naps: [] });
  assert.equal(c.tib, 600); assert.equal(c.tst, 540); close(c.se, 90, "SE");
});

test("overlapping wakings count once", () => {
  const c = computeNight({ ...BASE, naps: [], awakenings: [{ time: "01:00", dur: "30" }, { time: "01:15", dur: "30" }] });
  assert.equal(c.waso, 45); assert.equal(c.tst, 555);
});

test("overlapping naps count once", () => {
  const c = computeNight({ ...BASE, awakenings: [], naps: [{ asleep: "13:00", woke: "14:00" }, { asleep: "13:30", woke: "14:30" }] });
  assert.equal(c.napSleep, 90);
});

test("onset before lights out stays out of the SE average", () => {
  const bad = { date: "2026-12-03", lightsOut: "22:00", onset: "20:00", wake: "06:00", outOfBed: "06:00", awakenings: [], naps: [] };
  app.fresh([NIGHT2, bad]);
  const s = computeSummary();
  assert.ok(s.se.m <= 100, "SE mean " + s.se.m);
});

test("a legacy negative untimed waking can't add sleep", () => {
  const c = computeNight({ ...BASE, naps: [], awakenings: [{ dur: "-60" }] });
  assert.ok(c.tst <= c.spt);
});

test("nap length comes from its times", () => {
  const napDur = app.fn("napDur");
  assert.equal(napDur({ asleep: "13:00", woke: "14:00", dur: "90" }), "60");
});

test("late sleeper: a waking after noon still counts", () => {
  const c = computeNight({ lightsOut: "03:00", onset: "03:30", wake: "13:00", outOfBed: "13:30",
    awakenings: [{ time: "12:10", dur: "20", help: "none" }], naps: [] });
  assert.equal(c.timesOk, true); assert.equal(c.waso, 20); assert.equal(c.nAw, 1); assert.equal(c.tst, 550);
});

test("an AM/PM slip on wake time is flagged, not read as 22 hours of sleep", () => {
  const c = computeNight({ lightsOut: "20:00", onset: "20:30", wake: "18:30", outOfBed: "19:00", awakenings: [], naps: [] });
  assert.equal(c.timesOk, false);
  assert.ok(c.warnings.length);
});

test("a waking outside the sleep window isn't counted as a waking", () => {
  const c = computeNight({ ...BASE, naps: [], awakenings: [{ time: "18:00", dur: "30", help: "comfort" }, { time: "01:00", dur: "10", help: "none" }] });
  assert.equal(c.nAw, 1); assert.equal(c.nHelp, 0);
});

test("a 12-hour nap is rejected everywhere alike", () => {
  const napLen = app.fn("napLen");
  assert.equal(napLen({ asleep: "06:00", woke: "18:00" }), 0);
  assert.equal(napLen({ asleep: "06:00", woke: "17:59" }), 719);
});

test("the report names a night left out of the averages", () => {
  const bad = { date: "2026-12-03", lightsOut: "22:00", onset: "20:00", wake: "06:00", outOfBed: "06:00", awakenings: [], naps: [] };
  app.fresh([NIGHT2, bad]);
  const s = computeSummary();
  assert.equal(s.n, 2); assert.equal(s.ok.length, 1); assert.deepEqual(s.leftOut, ["2026-12-03"]);
  assert.match(app.fn("leftOutLine")(s), /^1 night left out of the averages because its times don't fit together: .*Dec 3.*\. Edit that night to fix it\.$/);
});

test("a diary where every night is left out still builds a report", () => {
  const bad = { date: "2026-12-03", lightsOut: "22:00", onset: "20:00", wake: "06:00", outOfBed: "06:00", awakenings: [], naps: [] };
  app.fresh([bad]);
  const s = computeSummary();
  assert.ok(Number.isNaN(s.se.m));
  assert.doesNotMatch(app.fn("buildTextReport")(), /NaN/);
});

/* ---- regularity score and days with naps not recorded (P1-9) ---- */
const day = (date, naps, extra = {}) => ({ date, lightsOut: "20:00", onset: "20:30", wake: "06:30", outOfBed: "07:00",
  awakenings: [], naps, napAsked: true, notes: "", ...extra });
const NAP = [{ asleep: "13:00", woke: "14:30", dur: "90" }];

test("SRI: a day with naps not recorded isn't read as a skipped nap", () => {
  app.fresh([day("2026-12-01", NAP), day("2026-12-02", []), day("2026-12-03", NAP)]);
  assert.equal(app.fn("computeSRI")(), 100);
});

test("SRI: a day answered 'no nap' still counts as awake", () => {
  app.fresh([day("2026-12-01", NAP), day("2026-12-02", [], { noNap: true }), day("2026-12-03", NAP)]);
  assert.ok(app.fn("computeSRI")() < 100);
});

test("SRI: identical days with naps every day score 100", () => {
  app.fresh([day("2026-12-01", NAP), day("2026-12-02", NAP), day("2026-12-03", NAP)]);
  assert.equal(app.fn("computeSRI")(), 100);
});

/* ---- mean times either side of noon (P1-6) ---- */
test("mean wake time of 11:50 AM and 12:10 PM is 12:00 PM", () => {
  const late = (date, wake) => ({ date, lightsOut: "02:00", onset: "02:30", wake, outOfBed: "12:30", awakenings: [], naps: [], notes: "" });
  app.fresh([late("2026-12-01", "11:50"), late("2026-12-02", "12:10")]);
  const s = computeSummary();
  assert.equal(app.fn("clock")(s.wake.m), "12:00 PM");
  assert.ok(s.wake.sd < 20, "SD " + s.wake.sd);
});
