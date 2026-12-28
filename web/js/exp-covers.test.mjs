import test from "node:test";
import assert from "node:assert/strict";
import { ASSETS, TEMPLATES, coverScale, drawTemplate, templateById, textWidth } from "./exp-covers.mjs";
import { coverRects } from "../overlay-static.mjs";

const RES = [[1024, 768], [1366, 768], [1920, 1080], [2560, 1440], [3840, 2160]];
const COVER = { bar: true, number: true, percent: true };
const images = Object.fromEntries(Object.keys(ASSETS).map((k) => [k, { key: k, width: 117, height: 16 }]));

function recorder() {
  const calls = [];
  return { calls, save() {}, restore() {}, beginPath() {}, clip() {}, rect() {}, fillRect: (...a) => calls.push(["fill", ...a]), drawImage: (...a) => calls.push(["image", ...a]) };
}

test("thirty templates with unique ids and served pictures only", () => {
  assert.equal(TEMPLATES.length, 30);
  assert.equal(new Set(TEMPLATES.map((t) => t.id)).size, 30);
  for (const src of Object.values(ASSETS)) assert.match(src, /^\/data\/(sprites|icons\/game)\//);
});

test("every letter of every caption exists and every caption fits the gauge", () => {
  for (const t of TEMPLATES) for (const s of [t.bar.text].filter(Boolean)) {
    for (const c of s) if (c !== " ") assert.ok(textWidth(c) > 0 && drawsInk(c), `${t.id}: ${c}`);
    assert.ok(textWidth(s) + (t.bar.sprite ? t.bar.sprite.sw + 8 : 4) <= 110, `${t.id}: ${s}`);
  }
});
function drawsInk(c) {
  const ctx = recorder();
  TEMPLATES.push({ id: "probe", bar: { text: c } });
  drawTemplate(ctx, "probe", [{ type: "bar", x: 0, y: 0, w: 117, h: 16 }], 1);
  TEMPLATES.pop();
  return ctx.calls.some((x) => x[0] === "fill" && x[3] === 1);
}

test("whole screen px per game px at every game resolution, sprites never left out", () => {
  for (const [W, H] of RES) {
    const u = H / 768, rects = coverRects(COVER, W, H, { x: 0.6, y: 0.93, unit: 1 / 768, split: 20 });
    const k = coverScale(u, rects[1]);
    const none = recorder(); drawTemplate(none, "empty", [rects[0]], u, images); assert.equal(none.calls.length, 0, "a ready-made cover never draws on the number line");
    assert.ok(Number.isInteger(k) && k >= 1);
    for (const t of TEMPLATES) {
      const ctx = recorder();
      assert.equal(drawTemplate(ctx, t.id, rects, u, images), true);
      for (const c of ctx.calls) if (c[0] === "image") { assert.equal(c[8] % k, 0); assert.equal(c[9] % k, 0); }
      if (t.bar.text) assert.ok(ctx.calls.some((c) => c[0] === "fill" && c[1] !== undefined), t.id);
      if (t.bar.sprite) assert.ok(ctx.calls.some((c) => c[1]?.key === t.bar.sprite.key), `${t.id} at ${W}x${H}`);
    }
  }
});

test("the newer bottom bar has its own gauge place", () => {
  const at = { x: 1025 / 1920, y: 1051 / 1080, unit: 1 / 1080, split: 38, main: true };
  const [line, bar] = coverRects(COVER, 1920, 1080, at);
  assert.deepEqual([bar.x, bar.y, bar.w, bar.h].map(Math.round), [1000, 1062, 117, 16]);
  assert.deepEqual([line.x, line.x + line.w].map(Math.round), [1024, 1117]);
});

test("unknown id draws nothing", () => {
  assert.equal(templateById("nope"), null);
  const ctx = recorder();
  assert.equal(drawTemplate(ctx, "nope", [], 1), false);
  assert.equal(ctx.calls.length, 0);
});

test("the gauge sits where the game's own status bar puts it, so no nudge is needed", () => {
  // StatusBar.img: posNumberExp (470,45), ExpGaugeLeftTop (444,55), ExpGaugeRightBottom (561,71)
  const at = { x: 470 / 800, y: 45 / 600, unit: 1 / 600, split: 25 };
  const [line, bar] = coverRects(COVER, 800, 600, at);
  assert.deepEqual([bar.x, bar.y, bar.w, bar.h, bar.row].map(Math.round), [444, 55, 117, 16, 55]);
  assert.deepEqual([line.x, line.x + line.w, line.y, line.row].map(Math.round), [469, 561, 43, 43]);
});

test("a very long number pushes the line's right end past the gauge, never past the panel", () => {
  const at = { x: 470 / 800, y: 45 / 600, unit: 1 / 600, split: 55 };
  const [line] = coverRects(COVER, 800, 600, at);
  assert.equal(Math.round(line.x + line.w), 567);
  assert.ok(line.x + line.w <= 569);
});
