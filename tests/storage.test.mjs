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

test("restore: a recorded night wins over a skip mark", () => {
  const app = loadApp();
  app.fresh([]);
  app.state.children.c1.skipped = { "2026-12-01": "2026-12-05T08:00:00Z" };
  app.fn("applyBackup")({ format: "peds-sleep-diary-backup", version: 2,
    children: { c1: { settings: {}, entries: { "2026-12-01": night("2026-12-01") } } } });
  assert.equal(app.state.children.c1.skipped["2026-12-01"], undefined);
});

test("restore keeps unfinished Right now times", () => {
  const app = loadApp();
  app.fresh([]);
  app.fn("applyBackup")({ format: "peds-sleep-diary-backup", version: 2,
    children: { c1: { settings: { initials: "AB" }, entries: { "2026-12-01": night("2026-12-01") },
      live: { "2026-12-02": { lightsOut: "20:05", naps: [], at: {} } } } } });
  assert.equal(app.state.children.c1.live["2026-12-02"]?.lightsOut, "20:05");
});

test("restore doesn't merge two different children that share an id", () => {
  const app = loadApp();
  app.fresh([night("2026-12-01")], { initials: "AB" });
  app.fn("applyBackup")({ format: "peds-sleep-diary-backup", version: 2,
    children: { c1: { settings: { initials: "XY" }, entries: { "2026-12-02": night("2026-12-02") } } } });
  const kids = Object.values(app.state.children);
  assert.equal(kids.length, 2);
});

test("a malformed backup changes nothing", () => {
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

const bk = children => ({ format: "peds-sleep-diary-backup", version: 2, children });

test("restore: a damaged night is left out and counted; the rest comes back", () => {
  const app = loadApp();
  app.fresh([]);
  const r = app.fn("applyBackup")(bk({ c1: { settings: { initials: "AB" }, entries: {
    a: night("2026-12-01"), b: night("2026-13-45"), c: night("2026-12-02", { wake: "25:99" }),
    d: night("2026-12-03", { naps: "oops" }) } } }));
  assert.equal(r.added, 1); assert.equal(r.bad, 3);
  assert.deepEqual(Object.keys(app.state.children.c1.entries), ["2026-12-01"]);
});

test("restore: a file that isn't a backup changes nothing", () => {
  const app = loadApp();
  app.fresh([night("2026-12-01")], { initials: "AB" });
  const before = JSON.stringify(app.state);
  for (const obj of [null, {}, { format: "peds-sleep-diary-backup", version: 2, children: 5 }, bk({ c1: "x" })]) {
    assert.throws(() => app.fn("applyBackup")(obj));
  }
  assert.equal(JSON.stringify(app.state), before);
});

test("restore: the same child (same initials) merges", () => {
  const app = loadApp();
  app.fresh([night("2026-12-01")], { initials: "AB" });
  app.fn("applyBackup")(bk({ c1: { settings: { initials: "ab" }, entries: { x: night("2026-12-02") } } }));
  assert.equal(Object.keys(app.state.children).length, 1);
  assert.equal(Object.keys(app.state.children.c1.entries).length, 2);
});

test("restore: a different child with the same id comes in separately, and no conflict is asked about", () => {
  const app = loadApp();
  app.fresh([night("2026-12-01")], { initials: "AB" });
  const obj = bk({ c1: { settings: { initials: "XY" }, entries: { x: night("2026-12-01", { wake: "07:00" }) } } });
  assert.equal(app.fn("backupConflicts")(obj).length, 0);
  const r = app.fn("applyBackup")(obj);
  assert.equal(JSON.stringify(r.newKids), "[\"XY\"]");
  const xy = Object.values(app.state.children).find(c => c.settings.initials === "XY");
  assert.equal(xy.entries["2026-12-01"].wake, "07:00");
  assert.equal(app.state.children.c1.entries["2026-12-01"].wake, "06:30");
});

test("restore onto a new phone replaces the empty child and opens the restored one", () => {
  const app = loadApp();
  app.fresh([]);
  app.fn("applyBackup")(bk({ c2: { settings: { initials: "AB" }, entries: { x: night("2026-12-01") } } }));
  assert.deepEqual(Object.keys(app.state.children), ["c2"]);
  assert.equal(app.state.activeChild, "c2");
});

test("restore: a v1 backup still goes to the child on screen", () => {
  const app = loadApp();
  app.fresh([], { initials: "AB" });
  app.fn("applyBackup")({ format: "peds-sleep-diary-backup", version: 1, entries: { x: night("2026-12-01") } });
  assert.ok(app.state.children.c1.entries["2026-12-01"]);
});

test("restore: the synthetic example backup comes back whole", async () => {
  const { readFileSync } = await import("node:fs");
  const obj = JSON.parse(readFileSync(new URL("../examples/synthetic-backup.json", import.meta.url), "utf8"));
  const app = loadApp();
  app.fresh([]);
  const r = app.fn("applyBackup")(obj);
  const n = Object.values(obj.children).reduce((t, c) => t + Object.keys(c.entries).length, 0);
  assert.equal(r.added, n); assert.equal(r.bad, 0);
});
