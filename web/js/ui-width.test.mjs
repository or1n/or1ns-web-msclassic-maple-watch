import { test } from "node:test";
import assert from "node:assert/strict";
import { knownWidth, rememberWidth, iconWidth, orderWidths } from "./ui-width.mjs";

const storage = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };

test("the buff icon size points at the interface scale, and a found width is remembered per window size", () => {
  const s = storage();
  assert.equal(iconWidth(3840, s), null);
  s.setItem("msc.mwatch.iconPx.v1", "64");
  assert.equal(iconWidth(3840, s), 1920);
  assert.deepEqual(orderWidths([1366, 1920, 2560], null, 1920), [1920, 1366, 2560]);
  rememberWidth(3840, 1920, s);
  assert.equal(knownWidth(3840, s), 1920);
  assert.equal(knownWidth(2560, s), null);
  assert.deepEqual(orderWidths([1366, 1920], 1920, 1366), [1920, 1366]);
});
