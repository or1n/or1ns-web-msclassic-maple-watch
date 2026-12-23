import { test } from "node:test";
import assert from "node:assert/strict";
import { otherSize } from "./br-size.mjs";

test("the recording's size is tried only when the stored size finds nothing, and not on every look", () => {
  const base = { found: false, tplW: 32, recW: 35, fits: 38, now: 10_000 };
  assert.equal(otherSize(base), 35);
  assert.equal(otherSize({ ...base, found: true }), null);
  assert.equal(otherSize({ ...base, tplW: 35 }), null);
  assert.equal(otherSize({ ...base, fits: 30 }), null);
  assert.equal(otherSize({ ...base, triedAt: 9_000 }), null);
});
