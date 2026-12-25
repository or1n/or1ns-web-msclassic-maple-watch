import test from "node:test";
import { Readable } from "node:stream";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { ALL_MIGRATIONS } from "../hub/lib/db.mjs";
import { sessionRoutes } from "./routes-watch-sessions.mjs";
import { activeProfile, notePage } from "./active-profile.mjs";

function call(db, method, path, body) {
  return new Promise((resolve) => {
    const u = new URL("http://x" + path), out = {};
    const req = Object.assign(Readable.from(body ? [Buffer.from(JSON.stringify(body))] : []), { method, url: path, headers: {} });
    const send = (_q, _r, status, b) => { out.status = status; out.body = b; resolve(out); };
    sessionRoutes.dispatch(req, {}, u.pathname, { db, DATA: ".", send, url: u }).then((h) => { if (!h) resolve({ status: 404 }); });
  });
}

test("ticks from a second page do not take over while the first one is busy", () => {
  const db = {};
  assert.equal(activeProfile(db), "default");
  assert.equal(notePage(db, "alt", 1000), true);
  assert.equal(notePage(db, "main", 2000, { passive: true }), false);
  assert.equal(activeProfile(db), "alt");
  assert.equal(notePage(db, "main", 20000, { passive: true }), true);
  assert.equal(notePage(db, "alt", 20001), true);   // a click takes over at once
});

test("a command without a profile acts on the profile the page used last", async () => {
  const db = new DatabaseSync(":memory:"); db.exec(ALL_MIGRATIONS.find((x) => x.name === "m28-mwatch-sessions").sql); ALL_MIGRATIONS.find((x) => x.name === "m29-mwatch-session-pause").run(db);
  await call(db, "POST", "/api/sessions/start", { profile: "alt", mapName: "Henesys" });
  assert.equal((await call(db, "POST", "/api/sessions/pause", {})).body.session.paused, true);   // MWatch sends {}
  assert.equal((await call(db, "GET", "/api/sessions?profile=alt")).body.sessions[0].paused, true);
});
