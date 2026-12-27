import { test } from "node:test";
import assert from "node:assert/strict";
import { acceptBar, acceptExp, covered, oldAreas } from "./vitals-accept.mjs";

test("a new maximum needs two identical reads", () => {
  const s = {}, shown = { cur: 500, max: 1315 };
  assert.deepEqual(acceptBar(s, "hp", { cur: 400, max: 1315 }, shown), { cur: 400, max: 1315 });
  assert.equal(acceptBar(s, "hp", { cur: 400, max: 1415 }, shown), null);
  assert.equal(acceptBar(s, "hp", { cur: 400, max: 1315 }, shown).max, 1315);
  assert.equal(acceptBar(s, "hp", { cur: 400, max: 1415 }, shown), null);   // the good read in between started over
  assert.equal(acceptBar(s, "hp", { cur: 400, max: 1415 }, shown).max, 1415);
  assert.equal(acceptBar(s, "mp", { cur: 9, max: 5 }, null), null);
  assert.equal(acceptBar(s, "mp", { cur: 1, max: 5 }, null).max, 5);
});
test("a wildly different maximum needs ten identical reads; a wrong first value is replaced that way", () => {
  const s = {}, shown = { cur: 1, max: 711 }, real = { cur: 1596, max: 1596 };
  for (let i = 0; i < 9; i++) assert.equal(acceptBar(s, "hp", real, shown), null);
  assert.equal(acceptBar(s, "hp", real, shown).max, 1596);
});
test("rejected and held EXP is not shown", () => {
  assert.equal(acceptExp("rejected"), false);
  assert.equal(acceptExp("waiting"), false);
  assert.equal(acceptExp("gain"), true);
});
test("one low-HP alert, not two", () => {
  const cfg = { hp: { on: true, below: 30 }, mp: { on: false, below: 50 } };
  assert.equal(covered({ area: "hp", mode: "pct", below: 30 }, cfg), true);
  assert.equal(covered({ area: "hp", mode: "pct", below: 50 }, cfg), false);
  assert.equal(covered({ area: "mp", mode: "pct", below: 20 }, cfg), false);
  assert.equal(covered({ area: "exp", mode: "pct", below: 20 }, cfg), false);
});
test("old 'Where to read' areas move to automatic watch areas only", () => {
  const raw = JSON.stringify({ vitals: { x: 0.3, y: 0.9, w: 0.4, h: 0.08 }, exp: { x: 0.3, y: 0.88, w: 0.4, h: 0.03 } });
  assert.deepEqual(oldAreas(raw, { vitals: { mode: "auto" }, exp: { mode: "pinned" } }), [["vitals", { x: 30, y: 90, w: 40, h: 8, mode: "pinned" }]]);
  assert.deepEqual(oldAreas(null, {}), []);
  assert.deepEqual(oldAreas("x", {}), []);
});
