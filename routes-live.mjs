// Maple Watch's live routes: the overlay document, alerts and the link between the page and MWatch (SSE), HP/MP/EXP readings.
// Served by the hub (routes-data.mjs); state is in memory or in the hub's data folder.
import { createRouteTable } from "../../../shared/node/route-table.mjs";
import { keepLegacyBody, needs, noBody } from "../hub/lib/legacy-body.mjs";
import { join } from "node:path";
import { BODY } from "../hub/lib/body-shapes.mjs";
import { json, writeJson } from "../hub/routes-data-lib.mjs";
import { normalize as normalizeLayout, arrange as arrangeLayout } from "./formulas/vitals-layout.mjs";
import { sanitizeMap, sanitizeSession, otherPageIgnored, anyBuffUp } from "./formulas/vitals-push.mjs";
import { canonicalKey, createLimiter } from "./formulas/key-send-policy.mjs";
import { overlayGet, overlayBody, overlayPost } from "./routes-overlay.mjs";

// latest buff alert for the overlay window (in memory: it only matters for the next few seconds)
let overlayAlert = null, overlayAlertSeq = 0;
let buffState = { at: 0, seq: 0 };
const buffClients = new Set();
const keyLimiter = createLimiter({ perRuleMs: 1000, perMinute: 20 });
let keySendSeq = 0;
let lastSavedList = "";
// The game window MWatch found (in memory; MWatch repeats it every 5 s, so an old one is dropped): the page checks the shared window against it
let gameWindow = null;
const GAME_WINDOW_MS = 15_000;
export const gameOut = (now = Date.now()) => (gameWindow && now - gameWindow.at < GAME_WINDOW_MS ? gameWindow.game : null);
export function gameWindowOf(body) {
  const whole = (v) => (Number.isSafeInteger(Number(v)) && Number(v) > 0 ? Number(v) : 0);
  if (!body?.found) return { found: false };
  return { found: true, hwnd: whole(body.hwnd), title: String(body.title ?? "").slice(0, 200), exe: String(body.exe ?? "").slice(0, 120), w: whole(body.w), h: whole(body.h) };
}
let vitalsState = { at: 0, sharing: false, hp: null, mp: null, exp: null, stats: {} };
const MAX_CLIENTS = 20, LAYOUT_LIMIT = 20_000, MWATCH_PREFS_LIMIT = 100_000;
/** @type {Array<[string, number]>} */
const MOVED = [["/api/vitals/layout", LAYOUT_LIMIT], ["/api/vitals/state", LAYOUT_LIMIT], ["/api/mwatch/prefs", MWATCH_PREFS_LIMIT]];

// The buff list on disk (MWatch shows it after a hub restart, before the page is open again): without the running numbers (time left, slot),
// which change every second; written at most once a second, one write at a time.
let listTimer = null, listFile = "", listWrite = Promise.resolve();
export const savedList = (body) => JSON.stringify({ preset: body.preset, buffs: (body.buffs || []).map(({ left, slot, ...b }) => ({ ...b, cls: "grey", status: "page closed" })) });
function saveList(DATA, list) {
  if (list === lastSavedList) return;
  lastSavedList = list; listFile = join(DATA, "mwatch", "buffs.json");
  listTimer ??= setTimeout(flushBuffList, 1000); listTimer.unref?.();
}
export function flushBuffList() {
  if (!listTimer) return listWrite;
  clearTimeout(listTimer); listTimer = null;
  const file = listFile, value = JSON.parse(lastSavedList);
  return (listWrite = listWrite.then(() => writeJson(file, value)).catch((e) => { lastSavedList = ""; console.warn("buff list not saved:", e.message); }));
}
const stateOut = () => ({ ...buffState, age: buffState.at ? Date.now() - buffState.at : null });
export function broadcast(who, event, data) {
  const line = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const c of buffClients) if (c.who === who) { try { c.res.write(line); } catch { buffClients.delete(c); } }
}

export const liveRoutes = createRouteTable()
  .add({ method: "GET", path: "/api/overlay", summary: "The overlay document v4 { v, rev, parseFps, screen, watch.areas (Buff/Vitals/HP/MP/EXP/Map watch area), groups, elements (alert | panel, max 64), design, parts, legacy? }; ?v=3 gives the v3 aura shape and ?v=2 the old { design, parts, parseFps } for older MWatch builds. 422 when the file is newer than this program.", handler: overlayGet })
  .add({ method: "POST", path: "/api/overlay", summary: "Save the overlay: a v4 document whose rev equals the stored rev (409 with the stored document if stale, 400 for unknown keys or caps, 413 over 256 KiB), a v3 body from an older page (migrated to v4, same rev rule), or an old body { design, parts, parseFps }.", limit: 256 * 1024, body: overlayBody, handler: overlayPost(broadcast) })
  .add({ method: "POST", limit: 2 * 1024 * 1024, path: "/api/overlay/live", body: BODY["/api/overlay/live"], summary: "live preview while designing: MWatch draws the design over the game until 'on' is false", handler: async (req, res, c) => {
    const { send } = c;
      const body = c.body;
      const icon = String(body?.icon ?? "");
      broadcast("app", "live", { on: !!body?.on, design: body?.design ?? null, buff: String(body?.buff ?? "").slice(0, 60), key: String(body?.key ?? "").slice(0, 20), icon: icon.length < 200000 ? icon : "" });
      return send(req, res, 200, { ok: true });
  } })
  .add({ method: "POST", limit: 64 * 1024, path: "/api/overlay/alert", body: BODY["/api/overlay/alert"], summary: "Buff alerts: the Maple Watch page posts one when a buff is gone; the overlay window polls the latest one.", handler: async (req, res, c) => {
    const { send } = c;
      const body = c.body;
      const text = String(body?.text ?? "").slice(0, 120), clear = !!body?.clear;
      if (!text && !clear) return send(req, res, 400, { error: "text required" });
      const icon = String(body?.icon ?? "");
      // hold: stays on the game until a clear for the same buff comes
      overlayAlert = { id: ++overlayAlertSeq, text, buff: String(body?.buff ?? "").slice(0, 60), key: String(body?.key ?? "").slice(0, 20), icon: icon.length < 200000 ? icon : "", hold: !!body?.hold, clear, at: Date.now() };
      broadcast("app", "alert", overlayAlert);
      return send(req, res, 200, { ok: true, id: overlayAlert.id });
  } })
  .add({ method: "POST", limit: 4096, path: "/api/mwatch/sendkey", body: BODY["/api/mwatch/sendkey"], summary: "Key send request (W3): the page asks, MWatch decides. Off by default in MWatch; this route only checks the key name and the rate.", handler: async (req, res, c) => {
    const { send } = c;
      const body = c.body;
      const key = canonicalKey(body?.key), rule = String(body?.rule ?? "").slice(0, 40);
      if (!key) return send(req, res, 400, { error: "key not allowed" });
      const ok = keyLimiter.allow(rule, Date.now());
      if (!ok.ok) return send(req, res, 429, { error: ok.reason });
      const apps = [...buffClients].filter((c) => c.who === "app").length;
      if (!apps) return send(req, res, 503, { error: "MWatch is not running" });
      broadcast("app", "sendkey", { id: ++keySendSeq, key, rule, at: Date.now() });
      return send(req, res, 200, { ok: true, id: keySendSeq, key });
  } })
  .add({ method: "POST", limit: 4096, path: "/api/mwatch/window", body: BODY["/api/mwatch/window"], summary: "MWatch reports the game window it picked { found, hwnd, title, exe (file name only), w, h }; GET /api/mwatch/state returns it as 'game' for 15 s.", handler: async (req, res, c) => {
    const { send } = c;
      gameWindow = { at: Date.now(), game: gameWindowOf(c.body) };
      return send(req, res, 200, { ok: true });
  } })
  .add({ method: "POST", limit: 1024 * 1024, path: "/api/mwatch/state", body: BODY["/api/mwatch/state"], summary: "Write /api/mwatch/state", handler: async (req, res, c) => {
    const { send, DATA } = c;
      const body = c.body;
      // two Maple Watch pages open: one owns the state, so MWatch does not flip between them
      const owner = { sharing: buffState.sharing, id: buffState.tab, at: buffState.at, has: anyBuffUp(buffState.buffs) };
      if (otherPageIgnored(owner, { id: body.tab, has: body.sharing && anyBuffUp(body.buffs) }, Date.now())) return send(req, res, 200, { ok: true, ignored: true });
      buffState = { ...body, at: Date.now(), seq: buffState.seq + 1 };
      broadcast("app", "state", stateOut());
      saveList(DATA, savedList(body));
      return send(req, res, 200, { ok: true, seq: buffState.seq });
  } })
  .add({ method: "POST", limit: 4096, path: "/api/mwatch/play", body: BODY["/api/mwatch/play"], summary: "A sound for MWatch to play in place of the browser: notes [[hz, at s, length s]] or a line to say. 503 when MWatch is not connected.", handler: async (req, res, c) => {
    const { send } = c;
      const body = c.body, within = (v, lo, hi, d) => (Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Number(v))) : d);
      const notes = (Array.isArray(body.notes) ? body.notes : []).slice(0, 16).filter((n) => Array.isArray(n) && n.every(Number.isFinite)).map(([hz, at, len]) => [within(hz, 50, 8000, 440), within(at, 0, 5, 0), within(len, 0.01, 2, 0.1)]);
      const say = String(body.say ?? "").slice(0, 120);
      if (!notes.length && !say) return send(req, res, 400, { error: "notes or say required" });
      if (![...buffClients].some((x) => x.who === "app")) return send(req, res, 503, { error: "MWatch is not running" });
      broadcast("app", "sound", say ? { say, pitch: within(body.pitch, 0.5, 2, 1), rate: within(body.rate, 0.5, 2, 1), voice: String(body.voice ?? "").slice(0, 120) } : { notes });
      return send(req, res, 200, { ok: true });
  } })
  .add({ method: "GET", path: "/api/overlay/alert", summary: "Read /api/overlay/alert", handler: async (req, res, c) => {
    const { send } = c;
      return send(req, res, 200, overlayAlert ?? { id: 0, text: "", at: 0 });
  } });

export const linkRoutes = createRouteTable()
  // How the overlays are laid out (shared by the web overlay and MWatch). GET gives the layout, and with ?w=&h= the real rectangles for a window of that size.
  .add({ method: "GET", path: "/api/vitals/layout", summary: "The overlay layout; with ?w=&h= also the rectangles for that window size.", handler: async (req, res, c) => {
    const { send, DATA } = c;
    const file = join(DATA, "vitals-layout.json");
      const L = normalizeLayout(await json(file, {})), w = Math.round(Number(new URL(req.url, "http://x").searchParams.get("w"))), h = Math.round(Number(new URL(req.url, "http://x").searchParams.get("h")));
      return send(req, res, 200, { layout: L, arranged: w >= 200 && h >= 150 && w <= 16000 && h <= 9000 ? arrangeLayout(L, { w, h }) : null });
  } })
  .add({ method: "POST", path: "/api/vitals/layout", summary: "Save the overlay layout.", limit: LAYOUT_LIMIT, body: needs((b) => Object.keys(b).length > 0, "a layout object is required"), handler: async (req, res, c) => {
    const { send, DATA } = c;
    const file = join(DATA, "vitals-layout.json");
      const body = c.body;
      const prev = normalizeLayout(await json(file, {})), L = normalizeLayout({ ...body, rev: prev.rev + 1 });
      await writeJson(file, L); return send(req, res, 200, { ok: true, layout: L });
  } })
  // HP, MP and EXP as the Vitals page reads them from the game window: the newest reading and the EXP numbers, kept for an overlay or another app to read.
  .add({ method: "GET", path: "/api/vitals/state", summary: "The newest HP, MP and EXP reading.", handler: async (req, res, c) => {
    const { send } = c;
    return send(req, res, 200, { ...vitalsState, age: vitalsState.at ? Date.now() - vitalsState.at : null });
  } })
  .add({ method: "POST", path: "/api/vitals/state", summary: "A reading from the Maple Watch page.", limit: LAYOUT_LIMIT, body: noBody, handler: async (req, res, c) => {
    const { send } = c;
      const body = c.body, n = (v, hi = 1e15) => (Number.isFinite(Number(v)) && v !== null && v !== "" ? Math.max(0, Math.min(hi, Number(v))) : null);
      const bar = (b) => (b && n(b.max) ? { cur: n(b.cur), max: n(b.max), pct: Math.round((Math.min(b.cur, b.max) / b.max) * 1000) / 10 } : null);
      const e = body?.exp, st = body?.stats || {};
      // Every open Maple Watch page posts here. One page owns the state (two pages made the overlay flicker); its own "stopped" post is always taken.
      const page = String(body?.page ?? "").replace(/[^A-Za-z0-9]/g, "").slice(0, 16);
      const owner = { sharing: vitalsState.sharing, id: vitalsState.page, at: vitalsState.at, has: !!(vitalsState.hp || vitalsState.mp || vitalsState.exp) };
      if (otherPageIgnored(owner, { id: page, has: !!(body?.sharing && (bar(body?.hp) || bar(body?.mp) || e)) }, Date.now())) return send(req, res, 200, { ok: true, ignored: "another page is sharing" });
      vitalsState = { at: Date.now(), page, sharing: !!body?.sharing, hp: bar(body?.hp), mp: bar(body?.mp), exp: e && n(e.cur) != null ? { cur: n(e.cur), pct: n(e.pct, 100) } : null, level: n(body?.level, 300),
        stats: { gained: n(st.gained), lost: n(st.lost), perHour: n(st.perHour), perHourSession: n(st.perHourSession), remaining: n(st.remaining), etaMs: n(st.etaMs, 1e12), levelSize: n(st.levelSize), levelUps: n(st.levelUps, 1e4), elapsedMs: n(st.elapsedMs, 1e12) },
        map: sanitizeMap(body?.map), session: sanitizeSession(body?.session) };
      broadcast("app", "vitals", { ...vitalsState, age: 0 });   // MWatch draws it at once, no polling
      return send(req, res, 200, { ok: true });
  } })
  // The Maple Watch settings that must survive a browser that forgets them: each buff's hotkey, length and links, small fields only (no pictures).
  .add({ method: "GET", path: "/api/mwatch/prefs", summary: "Each buff's hotkey, length and links.", handler: async (req, res, c) => {
    const { send, DATA } = c;
    const file = join(DATA, "mwatch", "prefs.json");
    return send(req, res, 200, await json(file, { presets: [] }));
  } })
  .add({ method: "POST", path: "/api/mwatch/prefs", summary: "Save those settings: { presets }.", limit: MWATCH_PREFS_LIMIT, body: needs((b) => Array.isArray(b.presets), "presets (a list) required"), handler: async (req, res, c) => {
    const { send, DATA } = c;
    const file = join(DATA, "mwatch", "prefs.json");
      const body = c.body, str = (v, n) => String(v ?? "").slice(0, n), num = (v, hi) => (Number.isFinite(Number(v)) && v !== null && v !== "" ? Math.max(0, Math.min(hi, Number(v))) : undefined);
      const presets = body.presets.slice(0, 10).map((pr) => ({ name: str(pr?.name, 40), buffs: (Array.isArray(pr?.buffs) ? pr.buffs : []).slice(0, 60).map((b) => ({ name: str(b?.name, 80), hotkey: str(b?.hotkey, 20), off: !!b?.off, duration: num(b?.duration, 86400), countAt: num(b?.countAt, 3600), src: str(b?.src, 10), gameId: num(b?.gameId, 1e9), lvl: num(b?.lvl, 300), durKey: str(b?.durKey, 80) })).filter((b) => b.name) }));
      await writeJson(file, { updated_at: new Date().toISOString(), presets });
      return send(req, res, 200, { ok: true });
  } })
  // Live link between the Maple Watch page and the MWatch window: the page posts its state.
  // Server-Sent Events: MWatch gets every state change at once ("state").
  .add({ method: "GET", path: "/api/mwatch/events", summary: "Server-sent events: every change at once (?for=page).", handler: async (req, res, c) => {
    const { send, DATA } = c;
    if (buffClients.size >= MAX_CLIENTS) return send(req, res, 503, { error: "too many open links" });
    res.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" });
    res.write("retry: 1000\n\n");
    const who = new URL(req.url, "http://x").searchParams.get("for") === "page" ? "page" : "app";
    const client = { res, who };
    buffClients.add(client);
    // listened for before anything is awaited: a client that leaves during the read below is still removed
    let ping = null, gone = false;
    req.on("close", () => { gone = true; clearInterval(ping); buffClients.delete(client); });
    if(who === "app" && buffState.at) res.write(`event: state\ndata: ${JSON.stringify(stateOut())}\n\n`);
    else if (who === "app") { const saved = await json(join(DATA, "mwatch", "buffs.json"), null); if (saved) res.write(`event: state\ndata: ${JSON.stringify({ ...saved, sharing: false, at: 0, seq: 0 })}\n\n`); }
    if (!gone) ping = setInterval(() => res.write(": ping\n\n"), 15000);
    return;
  } })
  .add({ method: "GET", path: "/api/mwatch/state", summary: "The buff list as last posted, the game window and the number of MWatch links.", handler: async (req, res, c) => {
    const { send } = c;
    return send(req, res, 200, { ...buffState, age: buffState.at ? Date.now() - buffState.at : null, game: gameOut(), apps: [...buffClients].filter((c) => c.who === "app").length });
  } });

/** The links between the page and MWatch. Returns null when the path is not one of them. */
export async function routeLive(req, res, p, { DATA, send, readBody }) {
  keepLegacyBody(req, p, readBody, MOVED);
  return (await linkRoutes.dispatch(req, res, p, { DATA, send })) ? true : null;
}
