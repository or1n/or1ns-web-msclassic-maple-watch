// Maple Watch M3/M4/M7 routes: HP/MP alert config (stored in the settings store, validated here), the list of HP/MP potions, and training sessions.
import { createRouteTable } from "../../../shared/node/route-table.mjs";
import { s } from "../../../shared/node/schema.mjs";
import { createPrefDocs, cleanProfile } from "../hub/lib/prefs-doc.mjs";
import { normalizeAlerts, restoreItems } from "./formulas/vitals-alert.mjs";
import * as T from "../hub/lib/training-sessions.mjs";
import { broadcast } from "./routes-live.mjs";
import { otherPageIgnored } from "./formulas/vitals-push.mjs";
import { activeProfile, notePage } from "./active-profile.mjs";
import { followProfile } from "./follow-profile.mjs";
import { scopedProfile } from "../hub/lib/profile-scope.mjs";

const PROFILE = s.optional(s.string({ min: 1, max: 40, pattern: /^[a-z0-9_-]{1,40}$/ }));
const DOC = "maple-watch-alerts";   // not in DOC_APPS: only the validated route below writes it
const store = createPrefDocs();
const prof = (v) => cleanProfile(v) || "default";
// A request that names a profile is a page; one without is MWatch and gets the profile the page used last.
// With a per-browser scope (MSC_PROFILE_MODE=cookie) the scope alone decides: following would cross into another user's profile.
function use(c, raw, o) {
  if (scopedProfile()) return prof(raw);
  if (!raw) return activeProfile(c.db);
  const profile = prof(raw);
  if (notePage(c.db, profile, Date.now(), o)) followProfile(c.db, profile);
  return profile;
}
const qProfile = (c) => use(c, c.url.searchParams.get("profile"));
const ALERT = s.object({ on: s.optional(s.bool()), below: s.optional(s.int({ min: 1, max: 99 })), itemId: s.optional(s.int({ min: 0, max: 999999999 })), key: s.optional(s.string({ max: 12 })), text: s.optional(s.string({ max: 40 })) });

// Which page's ticks count, per profile (in memory). Two open pages read the same game, so only one may add its EXP.
const tickOwner = new Map();
function otherPage(db, profile, body, now) {
  let byProfile = tickOwner.get(db); if (!byProfile) tickOwner.set(db, (byProfile = new Map()));
  const o = byProfile.get(profile), has = !!(body.exp || body.drops?.length);
  if (o && otherPageIgnored({ sharing: true, id: o.id, at: o.at, has: true }, { id: body.page, has }, now)) return true;
  if (body.page) byProfile.set(profile, { id: body.page, at: now });
  return false;
}
function pauseRoute(req, res, c, fn) {
  const profile = use(c, c.body.profile), session = fn(c.db, profile, Date.now());
  broadcast("app", "session", { profile, paused: !!session?.paused });
  return c.send(req, res, 200, { session });
}
export const sessionRoutes = createRouteTable()
  .add({ method: "GET", path: "/api/alerts/hpmp", summary: "The HP and MP alert config: { hp: { on, below, itemId, icon, key, text }, mp: {...} } (?profile=; without it the profile the page used last). Icon is a hub picture path.",
    handler: (req, res, c) => c.send(req, res, 200, normalizeAlerts(store.read(qProfile(c), DOC).doc)) })
  .add({ method: "POST", path: "/api/alerts/hpmp", limit: 4096, summary: "Save the HP and MP alert config { profile?, hp, mp }; validated, stored in the settings store and pushed to MWatch as SSE event hpmp.",
    body: s.object({ profile: PROFILE, hp: s.optional(ALERT), mp: s.optional(ALERT) }),
    handler: (req, res, c) => {
      const b = c.body, profile = use(c, b.profile), cfg = normalizeAlerts(b), r = store.write(profile, DOC, { doc: cfg });
      if (r.status === 200) broadcast("app", "hpmp", cfg);
      return c.send(req, res, r.status, r.status === 200 ? { ok: true, ...cfg } : r.body);
    } })
  .add({ method: "GET", path: "/api/watch/restore-items", summary: "Use items that restore HP or MP (?kind=hp|mp&q=name, at most 100): { items: [{ id, name, hp, mp, hpPct, mpPct, icon }] }.",
    handler: async (req, res, c) => {
      const k = c.url.searchParams.get("kind"), kind = k === "hp" || k === "mp" ? k : "";
      return c.send(req, res, 200, { items: await restoreItems(c.DATA, { kind, q: c.url.searchParams.get("q") || "", limit: 100 }) });
    } })
  .add({ method: "POST", path: "/api/sessions/start", limit: 2048, summary: "Start a training session { profile?, mapId?, mapName } (a running one is stopped first).",
    body: s.object({ profile: PROFILE, mapId: s.optional(s.int({ min: 0, max: 999999999 })), mapName: s.optional(s.string({ max: 80 })) }),
    handler: (req, res, c) => c.send(req, res, 200, T.start(c.db, use(c, c.body.profile), { mapId: c.body.mapId ?? null, mapName: c.body.mapName ?? "" }, Date.now())) })
  .add({ method: "POST", path: "/api/sessions/stop", limit: 1024, summary: "Stop the running session { profile? }.", body: s.object({ profile: PROFILE }),
    handler: (req, res, c) => c.send(req, res, 200, { session: T.stop(c.db, use(c, c.body.profile), Date.now()) }) })
  .add({ method: "POST", path: "/api/sessions/reset", limit: 1024, summary: "Quick reset: zero EXP per hour, time and drops of the running session { profile? }; without a profile, the one the page used last (also for start, stop, pause, resume).", body: s.object({ profile: PROFILE }),
    handler: (req, res, c) => c.send(req, res, 200, { session: T.reset(c.db, use(c, c.body.profile), Date.now()) }) })
  .add({ method: "POST", path: "/api/sessions/pause", limit: 1024, summary: "Pause the running session { profile? }: the clock and EXP counting stop (ticks add nothing); pausing twice is harmless. Pushed to MWatch as SSE event session { paused }.", body: s.object({ profile: PROFILE }),
    handler: (req, res, c) => pauseRoute(req, res, c, T.pause) })
  .add({ method: "POST", path: "/api/sessions/resume", limit: 1024, summary: "Resume a paused session { profile? }: paused time is left out of the elapsed time; resuming when not paused is harmless. Pushed as SSE event session { paused }.", body: s.object({ profile: PROFILE }),
    handler: (req, res, c) => pauseRoute(req, res, c, T.resume) })
  .add({ method: "POST", path: "/api/sessions/tick", limit: 8192, summary: "Add EXP gained (a delta) and drops to the running session { profile?, exp?, drops?: [{ itemId, qty }] } (at most 50 drops).",
    body: s.object({ profile: PROFILE, page: s.optional(s.string({ max: 16, pattern: /^[a-z0-9]{1,16}$/ })), exp: s.optional(s.int({ min: 0, max: 2000000000 })), drops: s.optional(s.array(s.object({ itemId: s.int({ min: 1, max: 999999999 }), qty: s.int({ min: 1, max: 100000 }) }), { max: 50 })) }),
    handler: (req, res, c) => {
      const profile = use(c, c.body.profile, { passive: true }), now = Date.now();
      if (otherPage(c.db, profile, c.body, now)) return c.send(req, res, 200, { session: null, ignored: "another page is counting" });
      const session = T.tick(c.db, profile, { exp: c.body.exp ?? 0, drops: c.body.drops ?? [] }, now);
      return c.send(req, res, 200, session?.paused ? { session, paused: true } : { session });
    } })
  .add({ method: "GET", path: "/api/sessions", summary: "Sessions of a profile, newest first (?profile=&map=<id>&limit=50, at most 200), with EXP per hour, time, paused (bool), pausedSeconds and drops.",
    handler: (req, res, c) => { const m = Number(c.url.searchParams.get("map")); return c.send(req, res, 200, { sessions: T.list(c.db, qProfile(c), { mapId: c.url.searchParams.get("map") && Number.isInteger(m) ? m : null, limit: Number(c.url.searchParams.get("limit")) || 50 }, Date.now()) }); } })
  .add({ method: "GET", path: "/api/sessions/maps", summary: "Totals per map for a profile (?profile=): sessions, seconds, EXP and average EXP per hour.",
    handler: (req, res, c) => c.send(req, res, 200, { maps: T.byMap(c.db, qProfile(c), Date.now()) }) });
