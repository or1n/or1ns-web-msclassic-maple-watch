import { test } from "node:test";
import assert from "node:assert/strict";
import { missingKeys, mergeBoxes } from "./vitals-missing.mjs";

test("EXP missing after HP and MP were found is reported, and a later scan adds it without dropping them", () => {
  const first = mergeBoxes(null, { hp: { box: 1 }, mp: { box: 2 }, exp: null });
  assert.deepEqual(missingKeys(first), ["exp"]);
  const next = mergeBoxes(first, { hp: null, mp: null, exp: { box: 3 } });
  assert.deepEqual(missingKeys(next), []);
  assert.equal(next.hp.box, 1);
});

test("the search slows down once it keeps finding nothing", async () => {
  const { searchEvery, GIVE_UP } = await import("./vitals-missing.mjs");
  assert.equal(searchEvery(0), 1500);
  assert.equal(searchEvery(GIVE_UP), 15000);
});

test("a 4K window is tried at the default and the other interface sizes", async () => {
  const { readWidths } = await import("./vitals-missing.mjs");
  assert.deepEqual(readWidths(3840), [1366, 1920, 2560, 1280, 3840]);
  assert.deepEqual(readWidths(1366), [1366, 683, 911]);
});

test("a window under 2000 wide with the interface drawn twice is tried at half its width", async () => {
  const { readWidths } = await import("./vitals-missing.mjs");
  assert.ok(readWidths(1568).includes(784));
  assert.ok(readWidths(1920).includes(960));
});
