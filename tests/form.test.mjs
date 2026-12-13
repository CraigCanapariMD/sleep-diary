/* The night form (entryForm): saving, checks, and what an edit keeps. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadApp, tick } from "./harness.mjs";

const night = (date, extra = {}) => ({
  date, lightsOut: "20:00", onset: "20:30", wake: "06:30", outOfBed: "07:00",
  awakenings: [], naps: [], notes: "", ...extra,
});
const input = (el, v) => { el.value = v; el.dispatch("input"); };

/* open the form for an existing night, change the note, press Save night */
function editNote(app, date, note) {
  const form = app.fn("entryForm")(app.state.children.c1.entries[date], null);
  input(form.querySelector("textarea"), note);
  form.button("Save night").click();
  return form;
}

test("a half-filled nap blocks Save and says what's missing", () => {
  const app = loadApp();
  app.setNow("2026-12-09T08:00:00");
  app.fresh([night("2026-12-07")]);
  const form = app.fn("entryForm")(null, "2026-12-08");
  form.button(/^\+ Add a( different)? nap$/).click();
  input(form.querySelector("[data-nap] input"), "14:13");
  form.button("Save night").click();
  assert.equal(app.state.children.c1.entries["2026-12-08"], undefined);
  assert.match(app.toasts.at(-1), /nap at 2:13 PM needs when it ended/);
});

test("an older night with an untimed waking can still be edited", () => {
  const app = loadApp();
  app.fresh([night("2026-10-05", { awakenings: [{ dur: "45", help: "none" }] })]);
  editNote(app, "2026-10-05", "note only");
  assert.equal(app.state.children.c1.entries["2026-10-05"].notes, "note only");
  assert.equal(app.state.children.c1.entries["2026-10-05"].awakenings.length, 1, "the old waking is kept");
});

test("editing a night keeps 'recorded at the time'", () => {
  const app = loadApp();
  app.fresh([night("2026-12-07", { live: { lightsOut: "2026-12-08T01:00:00.000Z" } })]);
  editNote(app, "2026-12-07", "slept well");
  assert.ok(app.state.children.c1.entries["2026-12-07"].live?.lightsOut);
});

test("changing lights out on edit drops 'recorded at the time'", () => {
  const app = loadApp();
  app.fresh([night("2026-12-07", { live: { lightsOut: "2026-12-08T01:00:00.000Z" } })]);
  const form = app.fn("entryForm")(app.state.children.c1.entries["2026-12-07"], null);
  const lo = form.querySelectorAll("input").find(i => i.value === "20:00");
  input(lo, "20:15");
  form.button("Save night").click();
  assert.equal(app.state.children.c1.entries["2026-12-07"].lightsOut, "20:15");
  assert.equal(app.state.children.c1.entries["2026-12-07"].live, undefined);
});

test("a new untimed waking still needs its time", () => {
  const app = loadApp();
  app.fresh([night("2026-12-07")]);
  const form = app.fn("entryForm")(app.state.children.c1.entries["2026-12-07"], null);
  form.button("+ Add a waking").click();
  input(form.querySelectorAll("[data-aw] input")[1], "20");
  form.button("Save night").click();
  assert.match(app.toasts.at(-1), /A waking needs the time/);
  assert.equal(app.state.children.c1.entries["2026-12-07"].awakenings.length, 0);
});

/* a new night for Dec 8 with "Right now" times recorded that evening */
function withLive() {
  const app = loadApp();
  app.setNow("2026-12-09T08:00:00");
  app.fresh([night("2026-12-06", { lightsOut: "19:45", onset: "20:15" })]);
  app.state.children.c1.live = { "2026-12-08": { lightsOut: "20:05", naps: [{ asleep: "13:00", woke: "14:30", dur: "90" }],
    at: { lightsOut: "2026-12-09T01:05:00.000Z" } } };
  const form = app.fn("entryForm")(null, "2026-12-08");
  return { app, form, date: form.querySelector("input[type='date']") };
}

test("Right now times fill in a new night", () => {
  const { app, form } = withLive();
  form.button("No").click();
  form.button("Save night").click();
  const e = app.state.children.c1.entries["2026-12-08"];
  assert.equal(e.lightsOut, "20:05"); assert.equal(e.naps.length, 1); assert.ok(e.live.lightsOut);
  assert.equal(app.state.children.c1.live["2026-12-08"], undefined, "the draft became the night");
});

test("changing the date leaves the Right now times with their own night", () => {
  const { app, form, date } = withLive();
  input(date, "2026-12-07");
  form.button("No").click();
  form.button("Save night").click();
  const e = app.state.children.c1.entries["2026-12-07"];
  assert.equal(e.lightsOut, "19:45", "back to the last night's time");
  assert.equal(e.naps.length, 0); assert.equal(e.live, undefined);
  assert.equal(app.state.children.c1.live["2026-12-08"].lightsOut, "20:05", "draft kept for Dec 8");
  assert.match(form.textContent, /stay with the night of .*Dec 8/);
});

test("changing the date back puts the Right now times back", () => {
  const { app, form, date } = withLive();
  input(date, "2026-12-07"); input(date, "2026-12-08");
  form.button("No").click();
  form.button("Save night").click();
  const e = app.state.children.c1.entries["2026-12-08"];
  assert.equal(e.lightsOut, "20:05"); assert.equal(e.naps.length, 1); assert.ok(e.live.lightsOut);
});

test("what Save night says is missing stays under the row until it's fixed", () => {
  const app = loadApp();
  app.setNow("2026-12-09T08:00:00");
  app.fresh([night("2026-12-07")]);
  const form = app.fn("entryForm")(null, "2026-12-08");
  form.button(/^\+ Add a( different)? nap$/).click();
  input(form.querySelector("[data-nap] input"), "14:13");
  form.button("Save night").click();
  const msg = () => form.querySelector("[data-nap] .row-check");
  assert.match(msg().textContent, /needs when it ended/);
  assert.ok(msg().classList.contains("warnmsg"));
  input(form.querySelectorAll("[data-nap] input")[1], "15:00");
  assert.match(msg().textContent, /^✓ Nap 2:13 PM to 3:00 PM/);
  assert.ok(!msg().classList.contains("warnmsg"));
});

test("removing a row with times in it asks first; an empty one doesn't", () => {
  const app = loadApp();
  app.fresh([night("2026-12-07", { naps: [{ asleep: "13:00", woke: "14:00", dur: "60" }] })]);
  const form = app.fn("entryForm")(app.state.children.c1.entries["2026-12-07"], null);
  app.answerConfirm(false);
  form.querySelector("[data-nap] button").click();
  assert.equal(form.querySelectorAll("[data-nap]").length, 1, "kept after No");
  assert.match(app.confirms.at(-1), /Remove this nap\?/);
  const asked = app.confirms.length;
  form.button("+ Add a waking").click();
  form.querySelector("[data-aw] button").click();
  assert.equal(form.querySelectorAll("[data-aw]").length, 0);
  assert.equal(app.confirms.length, asked, "no question for an empty row");
});

test("the nap heading names the day, and follows a date change", () => {
  const app = loadApp();
  app.setNow("2026-12-09T08:00:00");
  app.fresh([night("2026-12-07")]);
  const form = app.fn("entryForm")(null, "2026-12-08");
  assert.match(form.textContent, /Naps on .*Dec 8, before bedtime/);
  input(form.querySelector("input[type='date']"), "2026-12-05");
  assert.match(form.textContent, /Naps on .*Dec 5, before bedtime/);
});
