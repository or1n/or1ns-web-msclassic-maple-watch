// Audit fixes of 2026-12-25 on the server side (W8, W9, W11, W22). Temp folders and an in-memory database only.
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { DatabaseSync } from "node:sqlite";
import { ALL_MIGRATIONS } from "../hub/lib/db.mjs";
import { liveRoutes, routeLive, flushBuffList, savedList } from "./routes-live.mjs";
import { sessionRoutes } from "./routes-watch-sessions.mjs";

const request = (method, url, body) => Object.assign(Readable.from(body === undefined ? [] : [Buffer.from(JSON.stringify(body))]), { method, url, headers: {} });
const call = (table, ctx, method, url, body) => new Promise((resolve) => {
  const u = new URL("http://x" + url);
  table.dispatch(request(method, url, body), {}, u.pathname, { ...ctx, url: u, send: (_q, _r, status, b) => resolve({ status, body: b }) }).then((h) => { if (!h) resolve({ status: 404 }); });
});
const temp = () => mkdtempSync(join(tmpdir(), "mw-audit-"));

test("W8: a broken overlay file is never replaced, a copy is kept; two saves at once do not both pass", async () => {
  const DATA = temp(), file = join(DATA, "overlay.json");
  try {
    writeFileSync(file, "{broken");
    assert.equal((await call(liveRoutes, { DATA }, "GET", "/api/overlay")).status, 500);
    assert.equal((await call(liveRoutes, { DATA }, "POST", "/api/overlay", { parseFps: 3 })).status, 500);
    assert.equal(readFileSync(file, "utf8"), "{broken"); assert.equal(readFileSync(file + ".bad", "utf8"), "{broken");
    rmSync(file);
    const doc = (await call(liveRoutes, { DATA }, "GET", "/api/overlay")).body;
    const both = await Promise.all([1, 2].map(() => call(liveRoutes, { DATA }, "POST", "/api/overlay", doc)));
    assert.deepEqual(both.map((r) => r.status).sort(), [200, 409]);
  } finally { rmSync(DATA, { recursive: true, force: true }); }
});

test("W9: the ticks of a second open page are not counted", async () => {
  const db = new DatabaseSync(":memory:"); db.exec(ALL_MIGRATIONS.find((x) => x.name === "m28-mwatch-sessions").sql); ALL_MIGRATIONS.find((x) => x.name === "m29-mwatch-session-pause").run(db);
  const post = (path, body) => call(sessionRoutes, { db, DATA: "." }, "POST", path, body);
  await post("/api/sessions/start", { mapName: "Henesys" });
  assert.equal((await post("/api/sessions/tick", { page: "aaa", exp: 10 })).body.session.exp, 10);
  assert.ok((await post("/api/sessions/tick", { page: "bbb", exp: 10 })).body.ignored);
  assert.equal((await post("/api/sessions/tick", { page: "aaa", exp: 5 })).body.session.exp, 15);
});

test("W11: the saved buff list leaves out the running numbers and is written once", async () => {
  const DATA = temp(), file = join(DATA, "mwatch", "buffs.json");
  try {
    const state = (left) => ({ tab: "t1", preset: "A", sharing: true, buffs: [{ i: 0, name: "Haste", left, slot: left, cls: "on", status: `${left} s` }] });
    assert.equal(savedList(state(5)), savedList(state(4)));
    for (const left of [9, 8, 7]) await call(liveRoutes, { DATA }, "POST", "/api/mwatch/state", state(left));
    assert.ok(!existsSync(file), "not written on every post");
    await flushBuffList();
    const saved = JSON.parse(readFileSync(file, "utf8")).buffs[0];
    assert.ok(!("left" in saved) && !("slot" in saved)); assert.equal(saved.name, "Haste");
  } finally { rmSync(DATA, { recursive: true, force: true }); }
});

test("W22: a client that leaves while the saved list is read is removed", async () => {
  const req = request("GET", "/api/mwatch/events"), written = [];
  const res = { writeHead() {}, write: (s) => written.push(s) };
  const done = routeLive(req, res, "/api/mwatch/events", { DATA: join(tmpdir(), "mw-none"), send: () => true, readBody: async () => "" });
  req.emit("close");
  await done;
  const state = await new Promise((resolve) => routeLive(request("GET", "/api/mwatch/state"), {}, "/api/mwatch/state", { DATA: ".", send: (_q, _r, _s, b) => resolve(b), readBody: async () => "" }));
  assert.equal(state.apps, 0);
});

