import { test } from "node:test";
import assert from "node:assert/strict";
import { lengthOf, isFixedLength, applyGameLength } from "./buff-length.mjs";

test("a potion takes the hub's time, not what a short recording measured", () => {
  const b = { name: "Warrior Potion", src: "item", duration: 69, liveDur: 69 };
  assert.equal(applyGameLength(b, null, 600), true);
  assert.deepEqual([b.known, b.duration, b.liveDur, lengthOf(b)], [600, 600, undefined, 600]);
  assert.equal(applyGameLength(b, null, 600), false);
});
test("a skill takes its table at its level; an unknown buff keeps what was measured", () => {
  const b = { lvl: 2, duration: 5 }; applyGameLength(b, [30, 60]);
  assert.equal(b.duration, 60); assert.equal(isFixedLength(b, [30, 60]), true);
  assert.equal(lengthOf({ duration: 40, liveDur: 45 }), 45); assert.equal(isFixedLength({ duration: 40 }), false); assert.equal(applyGameLength({ duration: 40 }), false);
});
