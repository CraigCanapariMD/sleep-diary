/* Saving, loading, migration and backup restore. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadApp, tick } from "./harness.mjs";

const night = (date, extra = {}) => ({
  date, lightsOut: "20:00", onset: "20:30", wake: "06:30", outOfBed: "07:00",
  awakenings: [], naps: [], notes: "", ...extra,
});

test("save writes both stores, and load picks the newer copy", async () => {
  const app = loadApp();
  app.fresh([night("2026-12-01")]);
  app.fn("saveState")();
  await tick(300); await tick(10);
  assert.ok(app.localStorage.getItem(app.STORE_KEY));
  assert.ok(app.idbStore.get(app.STORE_KEY));
  app.state = null;
  await app.fn("loadState")();
  assert.ok(app.state.children.c1.entries["2026-12-01"]);
});

test("closing the app mid-save still keeps the night", async () => {
  const app = loadApp();
  app.fresh([]);
  app.idb.mode = "hang";                       // the page dies before IndexedDB finishes
  app.state.children.c1.entries["2026-12-01"] = night("2026-12-01");
  app.fn("saveState")();
  app.fire("pagehide");                        // flushSave
  const saved = JSON.parse(app.localStorage.getItem(app.STORE_KEY) || "null");
  assert.ok(saved && saved.children.c1.entries["2026-12-01"]);
});

test("v1 data migrates into one child", () => {
  const app = loadApp();
  const s = app.fn("migrateState")({ settings: { initials: "AB" }, entries: { "2026-12-01": night("2026-12-01") } });
  assert.equal(s.version, 2);
  assert.equal(s.children.c1.settings.initials, "AB");
  assert.ok(s.children.c1.entries["2026-12-01"]);
});

test("data from a newer version is not rewritten as v1", () => {
  const app = loadApp();
  const v3 = { version: 3, activeChild: "k9", children: { k9: { entries: { "2026-12-01": night("2026-12-01") } } } };
  let out;
  try { out = app.fn("migrateState")(v3); } catch (e) { return; }   // refusing is fine
  assert.ok(out && out.children && out.children.k9, "children kept");
});

test("restore: a recorded night wins over a skip mark", { todo: "P1-10: skip mark survives restore" }, () => {
  const app = loadApp();
  app.fresh([]);
  app.state.children.c1.skipped = { "2026-12-01": "2026-12-05T08:00:00Z" };
  app.fn("applyBackup")({ format: "peds-sleep-diary-backup", version: 2,
    children: { c1: { settings: {}, entries: { "2026-12-01": night("2026-12-01") } } } });
  assert.equal(app.state.children.c1.skipped["2026-12-01"], undefined);
});

test("restore keeps unfinished Right now times", { todo: "P0-4: live drafts not restored" }, () => {
  const app = loadApp();
  app.fresh([]);
  app.fn("applyBackup")({ format: "peds-sleep-diary-backup", version: 2,
    children: { c1: { settings: { initials: "AB" }, entries: { "2026-12-01": night("2026-12-01") },
      live: { "2026-12-02": { lightsOut: "20:05", naps: [], at: {} } } } } });
  assert.equal(app.state.children.c1.live["2026-12-02"]?.lightsOut, "20:05");
});

test("restore doesn't merge two different children that share an id", { todo: "P0-4: every phone's first child is c1" }, () => {
  const app = loadApp();
  app.fresh([night("2026-12-01")], { initials: "AB" });
  app.fn("applyBackup")({ format: "peds-sleep-diary-backup", version: 2,
    children: { c1: { settings: { initials: "XY" }, entries: { "2026-12-02": night("2026-12-02") } } } });
  const kids = Object.values(app.state.children);
  assert.equal(kids.length, 2);
});

test("a malformed backup changes nothing", { todo: "P0-4/P0-5: restore mutates before it fails" }, () => {
  const app = loadApp();
  app.fresh([night("2026-12-01")], { initials: "AB" });
  const before = JSON.stringify(app.state);
  try {
    app.fn("applyBackup")({ format: "peds-sleep-diary-backup", version: 2,
      children: { c1: { entries: { a: night("zz") } }, c2: { entries: { b: night("2026-13-45") } } } });
  } catch (e) { /* refusing is fine */ }
  assert.equal(JSON.stringify(app.state), before);
});

test("data from a newer version is never saved over", async () => {
  const app = loadApp();
  const v3 = JSON.stringify({ version: 3, activeChild: "k9", children: { k9: { entries: {} } }, newThing: 1 });
  app.localStorage.setItem(app.STORE_KEY, v3);
  await app.fn("loadState")();
  assert.equal(app.dataTooNew, true);
  app.fn("saveState")(); app.fire("pagehide"); await app.fn("persist")();
  await new Promise(r => setTimeout(r, 300));
  assert.equal(app.localStorage.getItem(app.STORE_KEY), v3);
});

test("if neither store will save, the parent is told once", async () => {
  const app = loadApp();
  app.fresh([]);
  app.localStorage.throws = true; app.idb.mode = "fail";
  app.fn("persist")(); app.fn("persist")();
  await new Promise(r => setTimeout(r, 30));
  assert.equal(app.toasts.filter(t => /could not save/.test(t)).length, 1);
});

test("another tab's save is picked up, not overwritten", async () => {
  const app = loadApp();
  app.fresh([night("2026-12-01")]);
  const other = JSON.parse(JSON.stringify(app.state));
  other.children.c1.entries["2026-12-02"] = night("2026-12-02");
  app.fn("saveState")();                    // a save pending in this tab
  app.storageEvent({ key: app.STORE_KEY, newValue: JSON.stringify(other) });
  assert.ok(app.state.children.c1.entries["2026-12-02"]);
  await tick(300); await tick(10);
  const stored = JSON.parse(app.localStorage.getItem(app.STORE_KEY) || "null");
  assert.ok(!stored || stored.children.c1.entries["2026-12-02"], "no stale copy written");
});
