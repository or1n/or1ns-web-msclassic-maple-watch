import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { clockText, coverRects, boundsOf } from "./overlay-static.mjs";
import { formatClock } from "../../../../shared/js/clock-format.mjs";
import { normalizeV4, validateV4 } from "../formulas/overlay-v4.mjs";
import { renderDocument } from "./overlay-element.mjs";

test("clock vectors (MWatch runs the same file)", () => {
  for (const c of JSON.parse(readFileSync(new URL("../formulas/clock-vectors.json", import.meta.url))).cases) assert.equal(formatClock(c.t, c.opts), c.want);
});
test("session clock", () => assert.equal(clockText({ source: "session", seconds: true }, { sessionMs: 61000 }), "0:01:01"));

test("the cover follows the found place at any window size, and only hides what is chosen", () => {
  const cover = { bar: true, number: true, percent: false, at: { x: 0.5, y: 0.9, unit: 1 / 768, split: 20 } };
  const a = coverRects(cover, 1366, 768), b = coverRects(cover, 2732, 1536);
  assert.equal(a.length, 2);
  assert.ok(Math.abs(a[0].x + a[0].w - (683 + 20)) < 1e-6);   // stops where the percentage starts
  assert.deepEqual(boundsOf(b).map((v) => Math.round(v)), boundsOf(a).map((v) => Math.round(v * 2)));
  assert.deepEqual(coverRects({ ...cover, at: null }, 1366, 768), []);
});

test("clock and cover are kept, bad pictures are not", () => {
  const doc = normalizeV4({ v: 4, elements: [{ id: "c", kind: "clock", clock: { hour12: true, format: "nope" } }, { id: "e", kind: "cover", cover: { image: "data:text/html;base64,AAAA", fill: "image" } }] });
  assert.equal(doc.elements[0].clock.hour12, true);
  assert.equal(doc.elements[0].clock.format, "time");
  assert.equal(doc.elements[1].cover.image, "");
  assert.equal(doc.elements[1].group, "alerts");
  assert.ok(validateV4(doc).ok, validateV4(doc).errors.join());
  assert.equal(validateV4({ v: 4, elements: [{ id: "e", kind: "cover", cover: { image: "data:text/html;base64,AA" } }] }).ok, false);
  const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === "measureText" ? () => ({ width: 1 }) : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
  const out = renderDocument(ctx, 1366, 768, doc, {});
  assert.ok(out.c && out.e);
});
