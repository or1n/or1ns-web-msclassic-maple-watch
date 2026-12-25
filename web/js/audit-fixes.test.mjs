// Audit fixes of 2026-12-25 (W1, W2, W4-W7, W10, W13-W19, W21): the DOM-free steps and the parts that run under node.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createSessionList } from "./session-pick.mjs";
import { clearMaps, dropTemplates, mapLimited, removeAt, serial } from "./list-ops.mjs";
import { mergePresets, writeStore } from "./preset-restore.mjs";
import { troubleshooting, setTroubleshooting } from "./troubleshoot.mjs";
import { bgTimer } from "./bg-timer.mjs";
import { createValues, levelInfo, proxied } from "./overlay-values.mjs";
import { createHpMp } from "./overlay-hpmp.mjs";
import { createMapReader } from "./map-reader.mjs";
import { normalize } from "../../formulas/watch-settings.mjs";

const tick = () => new Promise((r) => setTimeout(r, 0));

test("W1: the chosen rate window survives a reload; the old 5 min default means the whole session", () => {
  for (const ms of [0, 60_000, 300_000, 900_000]) assert.equal(normalize(normalize({ vitals: { windowMs: ms, rateV: 2 } })).vitals.windowMs, ms);
  assert.equal(normalize({ vitals: { windowMs: 300_000 } }).vitals.windowMs, 0);
  assert.equal(normalize(null).vitals.windowMs, 0);
  assert.match(readFileSync(new URL("./vitals-reader.mjs", import.meta.url), "utf8"), /^\s*S\.sprites = o\.sprites; tracker\.setWindow\(S\.windowMs\);/m);
});

test("W2: a folder recorded while the page is open wins over the fetched list; a discarded one does not", async () => {
  let fetches = 0;
  const list = createSessionList(async () => { fetches++; return ["20261201-000000_Haste"]; });
  assert.equal(await list.newest("Haste", null), "20261201-000000_Haste");
  list.add("20261225-000000_Haste");
  assert.equal(await list.newest("Haste", "20261201-000000_Haste"), "20261225-000000_Haste");
  list.remove("20261225-000000_Haste");
  assert.equal(await list.newest("Haste", null), "20261201-000000_Haste");
  assert.equal(fetches, 1);
});

test("W4: invalidating a buff drops its frames and every scaled copy, not a neighbour's", () => {
  const tpl = { Haste: 1, "Haste@x": 2 }, scaled = { "Haste@32": 1, "Haste@34": 1, "Haste@x@32": 1 };
  dropTemplates("Haste", tpl, scaled);
  assert.deepEqual(Object.keys(tpl), ["Haste@x"]);
  assert.deepEqual(Object.keys(scaled), ["Haste@x@32"]);
});

test("W5 and W18: per-place state is cleared, and a removed buff comes back where it was", () => {
  const a = { 0: 1, 1: 2 }, b = { 1: 3 };
  clearMaps(a, b); assert.deepEqual([a, b], [{}, {}]);
  const list = ["x", "y", "z"], r = removeAt(list, 1);
  assert.equal(r.gone, "y"); assert.deepEqual(list, ["x", "z"]); r.undo(); assert.deepEqual(list, ["x", "y", "z"]);
});

test("W6 and W7: nothing is changed before the alerts are loaded, and a held alert is cleared on stop", async () => {
  const calls = [], real = globalThis.fetch;
  let up = false;
  const stored = { hp: { on: true, below: 30, itemId: 5, icon: "", key: "D", text: "Potion" }, mp: { on: false, below: 20, itemId: 0, icon: "", key: "", text: "Low MP" } };
  globalThis.fetch = /** @type {any} */ (async (url, o) => {
    calls.push({ url: String(url), body: o?.body ? JSON.parse(o.body) : null, keepalive: o?.keepalive });
    return { ok: up, status: up ? 200 : 503, json: async () => structuredClone(stored) };
  });
  try {
    const h = createHpMp({ profile: "default" });
    h.change("hp", { on: true, below: 50 }); await tick(); await tick();
    assert.equal(calls.filter((c) => c.body).length, 0, "a failed load saves nothing");
    assert.equal(h.config().hp.key, "");
    up = true; h.change("hp", { below: 40 }); await tick(); await tick();
    assert.equal(h.config().hp.key, "D", "the stored key is kept"); assert.equal(h.config().hp.below, 40);
    for (let t = 0; t < 5000 && !h.state().hp; t += 100) h.onReading({ hp: { cur: 1, max: 100 } }, t);
    assert.equal(h.state().hp, true);
    h.clearHeld();
    const last = calls.at(-1);
    assert.deepEqual(last.body, { clear: true, buff: "hpmp:hp" }); assert.equal(last.keepalive, true); assert.equal(h.state().hp, false);
  } finally { globalThis.fetch = real; await new Promise((r) => setTimeout(r, 600)); }
});

test("W10: two starts make one worker, stop during a read frees the reader, stop during a load makes none", async () => {
  const made = [];
  const makeWorker = () => {
    const on = { message: new Set(), error: new Set() };
    const w = { dead: false, sent: [], addEventListener: (t, f) => on[t].add(f), removeEventListener: (t, f) => on[t].delete(f), terminate() { w.dead = true; },
      postMessage(m) { w.sent.push(m.type); if (m.type === "init") queueMicrotask(() => { for (const f of on.message) f({ data: { type: "ready" } }); }); } };
    made.push(w); return w;
  };
  const fetchFn = async () => ({ ok: true, json: async () => [] });
  const r = createMapReader({ getFrame: () => null, makeWorker, fetchFn });
  await Promise.all([r.start(), r.start()]);
  assert.equal(made.length, 1);
  r.stop(); assert.equal(made[0].dead, true);
  const p = r.start(); r.stop(); await p;
  assert.equal(made.length, 1, "stopped while loading");
  await r.start(); assert.equal(made.length, 2); r.stop();
  const bad = createMapReader({ getFrame: () => null, makeWorker, fetchFn: async () => ({ ok: false, status: 404 }) });
  await bad.start(); assert.match(bad.status.last, /^error/);
});

test("W13: troubleshooting pictures are off until switched on", () => {
  const m = new Map(), storage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  assert.equal(troubleshooting(storage), false);
  setTroubleshooting(true, storage); assert.equal(troubleshooting(storage), true);
});

test("W14: the timer calls and stops", async () => {
  let n = 0; const id = bgTimer.every(() => n++, 5);
  await new Promise((r) => setTimeout(r, 40)); bgTimer.stop(id); const seen = n;
  await new Promise((r) => setTimeout(r, 20));
  assert.ok(seen > 0); assert.equal(n, seen);
});

test("W15: level numbers come from the EXP stats while a session runs", () => {
  assert.deepEqual(levelInfo({ etaMs: 90_000, levelUps: 2 }, 40), { eta: "0:01:30", levelups: "2", left: "60.0%" });
  assert.equal(levelInfo({ etaMs: null }, NaN).eta, "--");
  const values = createValues({ reading: () => ({ exp: { cur: 5, pct: 75 } }), sessions: { snapshot: () => ({ running: true, secs: 1 }) }, mapRead: () => ({ name: "" }), expStats: () => ({ etaMs: 3_600_000, levelUps: 1 }) });
  const v = values();
  assert.deepEqual([v.eta, v.info.ttl, v.info.left, v.info.levelups], ["1:00:00", "1:00:00", "25.0%", "1"]);
});

test("W17: flushes run one after the other, and a later one waits for the earlier", async () => {
  const log = []; let release;
  const flush = serial(async () => { log.push("in"); if (log.length === 1) await new Promise((r) => { release = r; }); log.push("out"); });
  flush(); const second = flush(); await tick();
  assert.deepEqual(log, ["in"]); release(); await second;
  assert.deepEqual(log, ["in", "out", "in", "out"]);
});

test("W19: only http addresses are wrapped by the icon route", () => {
  assert.equal(proxied("https://meowdb.com/a.png"), "/api/icon?src=https%3A%2F%2Fmeowdb.com%2Fa.png");
  assert.equal(proxied("/api/icon?src=x"), "/api/icon?src=x");
});

test("W20: limited loading keeps the order", async () => {
  let now = 0, most = 0;
  const out = await mapLimited([1, 2, 3, 4, 5], 2, async (x) => { most = Math.max(most, ++now); await tick(); now--; return x * 2; });
  assert.deepEqual(out, [2, 4, 6, 8, 10]); assert.equal(most, 2);
});

test("W21: every hub preset is restored, local hotkeys are never overwritten, a full storage is reported", () => {
  const local = [{ id: "p1", name: "Default", buffs: [{ name: "Haste" }] }];
  const hub = [{ name: "Default", buffs: [{ name: "Haste", hotkey: "D" }] }, { name: "Boss", buffs: [{ name: "Rage", hotkey: "F" }] }];
  assert.deepEqual(mergePresets(local, hub, (h) => ({ ...h })), { added: 1, keys: 2, presets: 1 });
  assert.deepEqual(local.map((p) => [p.name, p.buffs.map((b) => b.hotkey)]), [["Default", ["D"]], ["Boss", ["F"]]]);
  assert.equal(mergePresets(local, hub, (h) => h).added, 0);
  assert.equal(writeStore({ setItem() { throw new Error("full"); } }, "k", {}), false);
});
