/* CSV exports: cells a spreadsheet would run as formulas are made text. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadApp } from "./harness.mjs";

const app = loadApp();
const csvCell = app.fn("csvCell");

test("formula-looking text gets a leading '", () => {
  for (const x of ["=1+1", "+cmd", "-2+3", "@SUM(A1)", "\t=x", "=HYPERLINK(\"http://x\",\"y\")"])
    assert.ok(csvCell(x).replace(/^"/, "").startsWith("'"), x);
});

test("numbers, times and ordinary text are unchanged", () => {
  for (const x of ["-30", "12", "86.4", "-0.5", "20:30", "2026-12-01", "slept well", ""])
    assert.equal(csvCell(x), x);
  assert.equal(csvCell(null), "");
});

test("quotes, commas and line breaks are still quoted", () => {
  assert.equal(csvCell('a "b", c'), '"a ""b"", c"');
  assert.equal(csvCell("=a,b"), "\"'=a,b\"");
});

test("a note starting with = can't run in the clinic CSV", () => {
  app.fresh([{ date: "2026-12-01", lightsOut: "20:00", onset: "20:30", wake: "06:30", outOfBed: "07:00",
    awakenings: [], naps: [], notes: "=HYPERLINK(\"http://x\")" }], { initials: "AB" });
  const line = app.fn("buildCSV")().trim().split("\n")[1];
  assert.match(line, /,"'=HYPERLINK\(""http:\/\/x""\)"$/);
});
