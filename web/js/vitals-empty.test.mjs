import { test } from "node:test";
import assert from "node:assert/strict";
import { emptySearch, partSearch, readWidths, GIVE_UP } from "./vitals-missing.mjs";

test("an empty search counts, so split HP/MP and EXP areas move on to the next width", () => {
  const S = { areas: { vitals: {}, exp: {} }, pinFails: 0, empty: 0, status: "" }, widths = readWidths(3840), tried = [];
  for (let i = 0; i < GIVE_UP; i++) { tried.push(widths[S.empty % widths.length]); assert.equal(emptySearch(S), i === GIVE_UP - 1); }
  assert.ok(tried.includes(1366) && tried.includes(1920));
  assert.equal(S.pinFails, GIVE_UP);
});

test("areas that only hold part of the bar are given up on, so HP and MP are looked for everywhere", () => {
  const S = { areas: { vitals: {}, exp: {} }, pinFails: 0, boxes: { exp: {} } };
  partSearch(S); partSearch(S); partSearch(S);
  assert.equal(S.pinFails, 3);
  S.boxes = { hp: {}, mp: {}, exp: {} }; partSearch(S);
  assert.equal(S.pinFails, 3);
});
