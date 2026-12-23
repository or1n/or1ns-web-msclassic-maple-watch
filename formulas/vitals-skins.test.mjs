import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SKINS, skinOf, OP_STYLES, barOps, decoOps, plateOps, labelOps, spineOps } from "./vitals-skins.mjs";
import { LOOK, normalizeLook } from "./vitals-look.mjs";

const V = JSON.parse(readFileSync(new URL("./vitals-skin-vectors.json", import.meta.url), "utf8"));
test("bar and skin vectors (shared with the C# harness)", () => {
  for (const c of V.bars) assert.deepEqual(barOps(c.input.style, c.input.box, c.input.f, c.input.s, c.input.stat), c.expect, c.input.style);
  for (const c of V.deco) assert.deepEqual(decoOps(c.skin, c.rect, c.k), c.expect, c.skin);
  for (const c of V.plates) assert.deepEqual(plateOps(c.skin, c.rect, c.k), c.expect, c.skin);
  for (const c of V.spines) assert.deepEqual(spineOps(c.skin, c.cells, c.k), c.expect, c.skin);
  assert.deepEqual(SKINS, V.skins);
});
test("every background choice but None has a skin; unknown falls back to the dark panel", () => {
  for (const g of LOOK.enums.gradient) if (g !== "off") assert.ok(SKINS[g], g);
  assert.equal(skinOf("off"), SKINS.panel); assert.equal(skinOf("nope"), SKINS.panel);
});
test("every op style fills with the fraction and stays inside its box", () => {
  const box = { x: 10, y: 20, w: 120, h: 16 };
  for (const style of OP_STYLES) {
    for (const [, x, y, w, h] of barOps(style, box, 0.5, 1, "hp")) assert.ok(x >= box.x && y >= box.y && x + w <= box.x + box.w + 1e-6 && y + h <= box.y + box.h + 1e-6, style);
    const red = (f) => barOps(style, box, f, 1, "hp").filter((o) => o[0] === 0xffe2483f || style === "boss").reduce((a, o) => a + o[3], 0);
    assert.ok(red(0.9) > red(0.2), style);
  }
});
test("decorations stay inside the rim", () => {
  const r = { x: 3, y: 4, w: 200, h: 90 };
  for (const id of Object.keys(SKINS)) for (const [, x, y, w, h] of decoOps(id, r, 2)) assert.ok(x >= r.x + 4 && y >= r.y + 4 && x + w <= r.x + r.w - 4 + 1e-6 && y + h <= r.y + r.h - 4 + 1e-6, id);
  assert.deepEqual(decoOps("off", r, 1), []);
});
test("frames follow the section they are given; the label box and the column line follow their rects", () => {
  const at = (r) => plateOps("inventory", r, 1)[0].slice(1, 5);
  assert.deepEqual(at({ x: 5, y: 9, w: 100, h: 30 }), [5, 9, 100, 30]); assert.deepEqual(plateOps("panel", { x: 0, y: 0, w: 100, h: 30 }, 1), []);
  assert.deepEqual(labelOps("stats", { x: 10, y: 4, w: 18, h: 13 }, 1)[0].slice(1, 5), [8, 4, 22, 13]); assert.deepEqual(labelOps("inventory", { x: 0, y: 0, w: 1, h: 1 }, 1), []);
  const cells = [{ x: 0, y: 0, w: 90, h: 16 }, { x: 100, y: 0, w: 90, h: 16 }, { x: 0, y: 16, w: 90, h: 16 }];
  assert.deepEqual(spineOps("book", cells, 1)[0].slice(1, 5), [94.5, 0, 1, 32]); assert.deepEqual(spineOps("book", [cells[0]], 1), []);
});
test("square corners drop every radius and nothing else", async () => {
  const { cornered } = await import("./vitals-skins.mjs");
  const ops = plateOps("keyboard", { x: 0, y: 0, w: 50, h: 20 }, 1);
  assert.ok(ops.some((o) => o[5] > 0)); assert.ok(cornered(ops, "square").every((o) => o[5] === 0)); assert.deepEqual(cornered(ops, "round"), ops);
  assert.equal(normalizeLook({ corners: "square" }).corners, "square"); assert.equal(normalizeLook({ corners: "x" }).corners, "round");
});
test("an own mark colour and the buff alignment are kept, junk is not", () => {
  assert.equal(normalizeLook({ markColor: "#FF3B30" }).markColor, "#ff3b30"); assert.equal(normalizeLook({ markColor: "red" }).markColor, "");
  assert.equal(normalizeLook({ buffAlign: "right" }).buffAlign, "right"); assert.equal(normalizeLook({ buffAlign: "up" }).buffAlign, "center");
});
