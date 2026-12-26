import { test } from "node:test";
import assert from "node:assert/strict";
import { clockStep, clockLeft, goneAfter, sayLeft } from "./buff-clock.mjs";

const run = (reads, duration = 220, step = 1000) => { let c = null; const out = []; reads.forEach((secs, i) => { c = clockStep(c, secs == null ? null : { secs }, duration, i * step); out.push(Math.round(clockLeft(c, i * step))); }); return out; };

test("single misreads and a stuck digit never move the clock (the readings seen on a fading Haste)", () => {
  assert.deepEqual(run([55, 54, 5, 52, 51, 51, 51, 48, 41, 46]), [55, 54, 53, 52, 51, 50, 49, 48, 47, 46]);
});
test("a real change holds up and is taken over: the buff was cast again", () => {
  const out = run([10, 9, 8, 220, 219, 218, 217, 216]);
  assert.equal(out[3], 7); assert.equal(out.at(-1), 216);
});
test("a wrong first reading is corrected; a reading longer than the buff is ignored", () => {
  assert.equal(run([5, 55, 54, 53, 52]).at(-1), 52);
  assert.deepEqual(run([90, 180, 180, 180, 180, 180], 100), [90, 89, 88, 87, 86, 85]);
  assert.equal(clockLeft(clockStep(null, null, 100, 0), 0), null);
});
test("minutes: the clock is kept inside the minute shown", () => {
  let c = clockStep(null, { mins: 1 }, 100, 0); assert.equal(Math.round(clockLeft(c, 0)), 90);
  c = clockStep(c, { mins: 1 }, 100, 20000); assert.equal(Math.round(clockLeft(c, 20000)), 70);
});
test("a short absence is forgiven while time is left, longest in the last seconds", () => {
  assert.equal(goneAfter(9), 1500); assert.equal(goneAfter(40), 1000); assert.equal(goneAfter(0), 1500); assert.equal(goneAfter(null), 1000);
  assert.equal(sayLeft(9.4), "~9 s"); assert.equal(sayLeft(125), "~2 min");
});

test("when the minute number steps down the time is known to the second", () => {
  let c = clockStep(null, { mins: 2 }, 220, 0);
  c = clockStep(c, { mins: 2 }, 220, 10000); c = clockStep(c, { mins: 1 }, 220, 30000);
  assert.equal(Math.round(clockLeft(c, 30000)), 119);
});

test("a late clock is put right the moment the seconds step down", () => {
  let c = clockStep(null, { secs: 30 }, 100, 800);          // first seen 800 ms after the game showed 30
  c = clockStep(c, { secs: 30 }, 100, 900);
  c = clockStep(c, { secs: 29 }, 100, 1100);                // the game changed to 29 just now
  assert.equal(Math.ceil(clockLeft(c, 1100)), 29);
  assert.ok(Math.abs(clockLeft(c, 1100) - 28.9) < 0.01);
});
