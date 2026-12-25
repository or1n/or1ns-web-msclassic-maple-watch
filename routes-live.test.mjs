// Maple Watch live routes: the start key, recording frames and traces. Temp folder only.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("start key arm: the start key is cut to 20 characters and echoed", async () => {
  const { liveRoutes } = await import("./routes-live.mjs");
  const { Readable } = await import("node:stream");
  const out = await new Promise((resolve) => {
    const req = Object.assign(Readable.from([Buffer.from(JSON.stringify({ key: "F".repeat(40), armed: true }))]), { method: "POST", url: "/api/mwatch/arm", headers: {} });
    liveRoutes.dispatch(req, {}, "/api/mwatch/arm", { send: (_q, _r, st, b) => resolve({ st, b }), DATA: "x", db: null });
  });
  assert.equal(out.st, 200);
  assert.deepEqual(out.b, { ok: true, key: "F".repeat(20), armed: true });
  const bad = await new Promise((resolve) => {
    const req = Object.assign(Readable.from([Buffer.from("{nope")]), { method: "POST", url: "/api/mwatch/arm", headers: {} });
    liveRoutes.dispatch(req, {}, "/api/mwatch/arm", { send: (_q, _r, st, b) => resolve({ st, b }), DATA: "x", db: null });
  });
  assert.equal(bad.st, 400);
});

test("the game window MWatch reports is cut down, returned by the state and forgotten after 15 s", async () => {
  const { liveRoutes, routeLive, gameOut, gameWindowOf } = await import("./routes-live.mjs");
  const { Readable } = await import("node:stream");
  assert.deepEqual(gameWindowOf({ found: false, title: "x" }), { found: false });
  assert.equal(gameWindowOf({ found: true, hwnd: -1, title: "t".repeat(300), w: 1.5 }).title.length, 200);
  const body = { found: true, hwnd: 4242, title: "MapleStory", exe: "MapleStory.exe", w: 1366, h: 768, path: "secret" };
  await new Promise((resolve) => {
    const req = Object.assign(Readable.from([Buffer.from(JSON.stringify(body))]), { method: "POST", url: "/api/mwatch/window", headers: {} });
    liveRoutes.dispatch(req, {}, "/api/mwatch/window", { send: resolve, DATA: "x", db: null });
  });
  const state = await new Promise((resolve) => routeLive({ method: "GET", url: "/api/mwatch/state", headers: {} }, {}, "/api/mwatch/state", { DATA: ".", send: (_q, _r, _s, b) => resolve(b), readBody: async () => "" }));
  const { path, ...kept } = body;
  assert.deepEqual(state.game, kept);
  assert.equal(gameOut(Date.now() + 16_000), null);
});

test("recording frames and traces keep only real PNGs (8-byte signature)", async () => {
  const { routeData } = await import("../hub/routes-data.mjs");
  const { existsSync, readdirSync } = await import("node:fs");
  const DATA = mkdtempSync(join(tmpdir(), "hub-png-"));
  const real = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(20, 1)]).toString("base64");
  const half = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]), Buffer.alloc(20, 1)]).toString("base64");
  const post = async (path, body) => { let out = null; const text = JSON.stringify(body);
    const req = { method: "POST", url: path, headers: {}, bodyPromise: Promise.resolve(text) };
    await routeData(req, {}, path, { DATA, db: null, send: (_q, _r, status, b) => { out = { status, body: b }; return true; }, readBody: async () => text });
    return out; };
  try {
    assert.equal((await post("/api/mwatch/frame", { session: "s1", file: "a.png", png: real }))?.status, 200);
    assert.ok(existsSync(join(DATA, "mwatch", "recordings", "s1", "a.png")));
    assert.equal((await post("/api/mwatch/frame", { session: "s1", file: "b.png", png: half }))?.status, 400, "first 4 bytes alone are not enough");
    assert.equal((await post("/api/mwatch/frame", { session: "s1", file: "c.png", png: Buffer.from("GIF89a-not-a-png").toString("base64") }))?.status, 400);
    assert.ok(!existsSync(join(DATA, "mwatch", "recordings", "s1", "b.png")));
    await post("/api/mwatch/trace", { buff: "x", from: "up", to: "gone", png: half });
    assert.equal(readdirSync(join(DATA, "mwatch", "trace")).filter((f) => f.endsWith(".png")).length, 0, "a fake trace picture is not kept");
    await post("/api/mwatch/trace", { buff: "x", from: "up", to: "gone", png: real });
    assert.equal(readdirSync(join(DATA, "mwatch", "trace")).filter((f) => f.endsWith(".png")).length, 1);
  } finally { rmSync(DATA, { recursive: true, force: true }); }
});
