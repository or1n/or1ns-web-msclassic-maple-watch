import test from "node:test";
import assert from "node:assert/strict";
import { createSettled } from "./br-settled.mjs";

const NW = 40, NH = 20, W = 10;
const picture = () => Float32Array.from({ length: NW * NH * 3 }, (_, k) => k % 251);
const hit = { x: 5, y: 4, k: 3, s: .93 };
const paint = (px, x, y, by) => { px[(y * NW + x) * 3] += by; };

test("an icon whose pixels did not change keeps its answer, digit reading included", () => {
  const m = createSettled(), px = picture();
  m.keep(0, hit, W, px, NW, { secs: 12 }, 1000);
  paint(px, 8, 8, 5);   // capture noise
  assert.deepEqual(m.same(0, { x: 5, y: 4 }, W, px, NW, NH, 1500), { ...hit, rd: { secs: 12 }, cached: true });
});

test("it is matched again when a pixel changes, after a second, or at another place or size", () => {
  const m = createSettled(), px = picture();
  m.keep(0, hit, W, px, NW, null, 1000);
  assert.equal(m.same(0, { x: 6, y: 4 }, W, px, NW, NH, 1100), null);
  assert.equal(m.same(0, hit, W + 1, px, NW, NH, 1100), null);
  assert.equal(m.same(0, hit, W, px, NW, NH, 2100), null);
  assert.equal(m.same(1, hit, W, px, NW, NH, 1100), null);
  assert.equal(m.same(0, hit, W, px, NW, 12, 1100), null);   // the watched area shrank
  paint(px, 9, 8, 40);
  assert.equal(m.same(0, hit, W, px, NW, NH, 1100), null);
});

test("what changes around the icon (the game behind the slot's edge) does not count", () => {
  const m = createSettled(), px = picture();
  m.keep(0, hit, W, px, NW, null, 1000);
  paint(px, 5, 4, 90);   // the outer ring
  assert.ok(m.same(0, hit, W, px, NW, NH, 1100));
});
