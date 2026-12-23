import { test } from "node:test";
import assert from "node:assert/strict";
import { takeElements, putElements, buffSettings, mergeBuffs } from "./profile-data.mjs";

const doc = () => ({ groups: [{ id: "alerts", mode: "individual" }, { id: "vitals", mode: "merged" }], elements: [{ id: "a", kind: "alert", group: "alerts" }, { id: "p", kind: "panel", group: "vitals" }] });
test("one kind is taken with its groups and put back without touching the other kind", () => {
  const saved = takeElements(doc(), "alert");
  assert.deepEqual(saved.elements.map((e) => e.id), ["a"]); assert.deepEqual(saved.groups.map((g) => g.id), ["alerts"]);
  const d = doc(); d.elements = [{ id: "z", kind: "alert", group: "alerts" }, d.elements[1]]; d.groups[0].mode = "merged";
  putElements(d, "alert", saved);
  assert.deepEqual(d.elements.map((e) => e.id), ["p", "a"]); assert.equal(d.groups[0].mode, "individual");
  putElements(d, "alert", null); assert.equal(d.elements.length, 2);
});
test("buff settings leave live readings and big learned data out, and loading keeps what was learned", () => {
  const b = { name: "Haste", hotkey: "A", countAt: 5, liveDur: 3, sessionPinned: true, px: "x".repeat(9000) };
  assert.deepEqual(buffSettings(b), { name: "Haste", hotkey: "A", countAt: 5 });
  const out = mergeBuffs([{ name: "Haste", hotkey: "B", px: "learned" }, { name: "Gone" }], [buffSettings(b), { name: "New" }]);
  assert.deepEqual(out, [{ name: "Haste", hotkey: "A", px: "learned", countAt: 5 }, { name: "New" }]);
});
test("a potion or food is an item, a skill buff is not", async () => {
  const { isItemBuff } = await import("./overlay-values.mjs");
  assert.equal(isItemBuff({ name: "Cider", src: "item" }), true); assert.equal(isItemBuff({ name: "Haste", src: "skill" }), false);
  assert.equal(isItemBuff({ name: "Claw Booster", src: "manual", durKey: "assassin/claw-booster" }), false); assert.equal(isItemBuff({ name: "Potion", src: "manual", gameId: 2002000 }), true);
});
