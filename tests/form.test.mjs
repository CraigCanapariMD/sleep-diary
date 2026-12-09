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

test("an older night with an untimed waking can still be edited", { todo: "P1-1: regression from v2.9.1" }, () => {
  const app = loadApp();
  app.fresh([night("2026-10-05", { awakenings: [{ dur: "45", help: "none" }] })]);
  editNote(app, "2026-10-05", "note only");
  assert.equal(app.state.children.c1.entries["2026-10-05"].notes, "note only");
  assert.equal(app.state.children.c1.entries["2026-10-05"].awakenings.length, 1, "the old waking is kept");
});

test("editing a night keeps 'recorded at the time'", { todo: "P1-3: any edit deletes the marker" }, () => {
  const app = loadApp();
  app.fresh([night("2026-12-07", { live: { lightsOut: "2026-12-08T01:00:00.000Z" } })]);
  editNote(app, "2026-12-07", "slept well");
  assert.ok(app.state.children.c1.entries["2026-12-07"].live?.lightsOut);
});
