import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// overlay-bars.mjs imports the browser view by URL path, so the pure function is loaded from its own source text.
const src = readFileSync(new URL("./overlay-bars.mjs", import.meta.url), "utf8");
const fn = src.slice(src.indexOf("export function sessionState"), src.indexOf("/** @param {{ snap")).replace("export function", "return function");
const sessionState = new Function(fn)();

test("one state at a time, with only the buttons that work in it", () => {
  assert.deepEqual(sessionState({ running: false }, false), { name: "Not shared", dot: "none", buttons: ["start", "history"] });
  assert.equal(sessionState({ running: false }, true).name, "Ready");
  assert.equal(sessionState({ running: true, paused: false }, true).name, "Running");
  assert.equal(sessionState({ running: true, paused: false }, false).name, "Waiting for game");
  assert.equal(sessionState({ running: true, paused: true }, true).name, "Paused");
  assert.ok(!sessionState({ running: true }, true).buttons.includes("start"));
});
