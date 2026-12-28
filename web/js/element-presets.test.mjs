import { test } from "node:test";
import assert from "node:assert/strict";
import { TEMPLATES, addFromTemplate, duplicateElement, moveElement, removeElement, setGroupMode, copyElementStyle, uniqueId, coverTaken, setExpHidden } from "./element-presets.mjs";
import { normalizeV4, validateV4 } from "../../formulas/overlay-v4.mjs";

test("every template makes a valid element and a valid document, in the right group", () => {
  const doc = normalizeV4(null);
  for (const [k, t] of Object.entries(TEMPLATES)) { const e = addFromTemplate(doc, k); assert.ok(e, k); assert.equal(e.group, t.tab === "alerts" ? "alerts" : "vitals"); assert.equal(e.kind, k === "clock" ? "clock" : /^exp-.*cover$/.test(k) ? "cover" : t.tab === "alerts" ? "alert" : "panel"); }
  assert.deepEqual(validateV4(normalizeV4(doc)).errors, []);
});
test("ids stay unique; duplicate, move, remove; the 64 cap", () => {
  const doc = normalizeV4(null); addFromTemplate(doc, "hp-low"); addFromTemplate(doc, "hp-low");
  assert.deepEqual(doc.elements.map((a) => a.id), ["hp-low", "hp-low-2"]); assert.equal(uniqueId("Bad Id!", []), "bad-id");
  const c = duplicateElement(doc, "hp-low"); assert.equal(doc.elements[1], c); assert.match(c.id, /^[a-z0-9-]{1,32}$/);
  assert.ok(moveElement(doc, c.id, 1)); assert.ok(!moveElement(doc, doc.elements[0].id, -1)); assert.ok(removeElement(doc, c.id)); assert.equal(doc.elements.length, 2);
  for (let i = 0; i < 70; i++) addFromTemplate(doc, "vitals"); assert.equal(doc.elements.length, 64); assert.equal(addFromTemplate(doc, "vitals"), null);
});
test("a group is individual or merged, nothing else; copy style leaves place and content alone", () => {
  const doc = normalizeV4(null); assert.ok(setGroupMode(doc, "alerts", "merged")); assert.equal(doc.groups.find((g) => g.id === "alerts").mode, "merged"); assert.ok(!setGroupMode(doc, "alerts", "both"));
  const a = addFromTemplate(doc, "hp-low"), b = addFromTemplate(doc, "mp-low"); a.parts.text.color = "#ff0000"; a.fx.glow.strength = 90;
  assert.ok(copyElementStyle(doc, a.id, b.id, ["parts", "fx"])); assert.equal(b.parts.text.color, "#ff0000"); assert.equal(b.fx.glow.strength, 90); assert.equal(b.parts.text.str, "Low MP"); assert.equal(b.place.dy, 4);
});

test("moving skips elements of the other tab", () => {
  const doc = { elements: [] }; addFromTemplate(doc, "hp-low"); addFromTemplate(doc, "vitals"); addFromTemplate(doc, "mp-low");
  assert.ok(moveElement(doc, "mp-low", -1));
  assert.deepEqual(doc.elements.map((e) => e.id), ["mp-low", "vitals", "hp-low"]);
});

test("hiding the EXP adds one full cover, then only switches the covers on and off", () => {
  const doc = normalizeV4(null);
  assert.equal(setExpHidden(doc, false), true); assert.equal(doc.elements.length, 0);
  assert.equal(setExpHidden(doc, true), true); assert.equal(doc.elements.length, 1);
  const c = doc.elements[0]; assert.deepEqual([c.kind, c.on, c.cover.bar, c.cover.number, c.cover.percent], ["cover", true, true, true, true]);
  setExpHidden(doc, false); assert.equal(c.on, false); setExpHidden(doc, true); assert.equal(c.on, true); assert.equal(doc.elements.length, 1);
});

test("the counter and the gauge can each have their own cover, never twice", () => {
  const counter = TEMPLATES["exp-counter-cover"].make(), gauge = TEMPLATES["exp-gauge-cover"].make();
  assert.equal(coverTaken([counter], gauge.cover), false);
  assert.equal(coverTaken([counter, gauge], TEMPLATES["exp-cover"].make().cover), true);
  assert.equal(coverTaken([gauge], gauge.cover), true);
});

test("an old cover keeps its settings: the empty bar becomes the ready-made empty gauge, the old nudge is dropped, the capture choice moves to the overlay", () => {
  const d = normalizeV4({ v: 4, elements: [{ id: "exp-cover", kind: "cover", on: true, cover: { fill: "game", template: "leet", excludeCapture: false, nx: 11, ny: -2 } }] });
  const c = d.elements[0].cover;
  assert.deepEqual([c.fill, c.template, c.nx, c.ny, c.geo], ["template", "empty", 0, 0, 2]);
  assert.equal(d.excludeCapture, false);
  const again = normalizeV4({ ...d, elements: [{ ...d.elements[0], cover: { ...c, nx: 3 } }], excludeCapture: true });
  assert.deepEqual([again.elements[0].cover.nx, again.excludeCapture], [3, true]);
});
