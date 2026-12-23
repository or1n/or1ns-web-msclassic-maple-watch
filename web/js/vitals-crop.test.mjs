import { test } from "node:test";
import assert from "node:assert/strict";
import { cropOf, moveBoxes } from "./vitals-crop.mjs";

test("the crop holds every found box and the boxes are moved into it", () => {
  const boxes = { hp: { font: "f", box: { x: 500, y: 280, w: 50, h: 7 } }, exp: { box: { x: 750, y: 280, w: 60, h: 7 } } };
  const c = cropOf(boxes, 460, 1366, 768);
  assert.deepEqual(c, { x: 440, y: 720, w: 430, h: 47 });
  const m = moveBoxes(boxes, 460, c);
  assert.deepEqual(m.hp.box, { x: 60, y: 20, w: 50, h: 7 });
  assert.equal(m.hp.font, "f");
  assert.equal(cropOf({}, 0, 100, 100), null);
});
