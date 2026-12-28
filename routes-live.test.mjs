// Maple Watch live routes: the game window MWatch reports. In memory only.
import test from "node:test";
import assert from "node:assert/strict";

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


test("the recording, start key and command routes are gone", async () => {
  const { liveRoutes, routeLive } = await import("./routes-live.mjs");
  const { Readable } = await import("node:stream");
  const call = (method, url, body) => new Promise((resolve) => {
    const req = Object.assign(Readable.from(body ? [Buffer.from(JSON.stringify(body))] : []), { method, url, headers: {} }), path = url.split("?")[0];
    liveRoutes.dispatch(req, {}, path, { send: (_q, _r, status) => resolve(status), DATA: "x", db: null }).then(async (hit) => { if (!hit && (await routeLive(req, {}, path, { DATA: "x", send: () => true, readBody: async () => "" })) === null) resolve(404); });
  });
  for (const p of ["frame", "note", "open", "prune", "press", "arm", "trace", "command"]) assert.equal(await call("POST", "/api/mwatch/" + p, {}), 404, p);
  for (const p of ["frames", "file", "sessions", "arm", "command"]) assert.equal(await call("GET", "/api/mwatch/" + p), 404, p);
});
