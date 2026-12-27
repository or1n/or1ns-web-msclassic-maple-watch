// formulas/cover-vectors.json holds a fingerprint of every template's drawing; MWatch.Tests checks the C# port against the same file.
// After changing a template: UPDATE_VECTORS=1 node --test web/js/cover-vectors.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { ASSETS, TEMPLATES, drawTemplate } from "./exp-covers.mjs";
import { coverRects, SAMPLE_AT } from "../overlay-static.mjs";

const FILE = new URL("../../formulas/cover-vectors.json", import.meta.url);
const images = { frame: { key: "frame", width: 117, height: 16 }, fill: { key: "fill", width: 1, height: 14 } };
for (const k of Object.keys(ASSETS).slice(2)) images[k] = { key: k, width: 107, height: 31 };

function fingerprint(id, W, H) {
  let h = 2166136261, count = 0, color = "";
  const add = (s) => { count++; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; };
  const ctx = { save() {}, restore() {}, beginPath() {}, clip() {}, rect() {}, set fillStyle(v) { color = v; },
    fillRect: (...a) => add(`f,${color},${a.join(",")};`), drawImage: (im, ...a) => add(`i,${im.key},${a.join(",")};`) };
  drawTemplate(ctx, id, coverRects({ bar: true, number: true, percent: true }, W, H, SAMPLE_AT), H / 768, images);
  return { id, w: W, h: H, count, hash: h };
}

test("template drawings match the shared vectors", () => {
  const got = TEMPLATES.flatMap((t) => [[1366, 768], [1920, 1080], [3840, 2160]].map(([w, h]) => fingerprint(t.id, w, h)));
  if (process.env.UPDATE_VECTORS) writeFileSync(FILE, JSON.stringify({ cases: got }, null, 1) + "\n");
  assert.deepEqual(got, JSON.parse(readFileSync(FILE, "utf8")).cases);
});
