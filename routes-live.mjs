// Maple Watch's live routes: the overlay document, alerts and the link between the page and MWatch (SSE), recordings, HP/MP/EXP readings.
// Served by the hub (routes-data.mjs); state is in memory or in the hub's data folder.
import { createRouteTable } from "../../../shared/node/route-table.mjs";
import { parseJsonSafe, s } from "../../../shared/node/schema.mjs";
import { writeFile, mkdir, readdir, rm, rename, stat, readFile } from "node:fs/promises";
import { join } from "node:path";
import { BODY } from "../hub/lib/body-shapes.mjs";
import { isPng } from "../hub/routes-market-lib.mjs";
import { json, writeJson } from "../hub/routes-data-lib.mjs";
import { normalize as normalizeLayout, arrange as arrangeLayout } from "./formulas/vitals-layout.mjs";
import { sanitizeMap, sanitizeSession, otherPageIgnored, anyBuffUp } from "./formulas/vitals-push.mjs";
import { canonicalKey, createLimiter } from "./formulas/key-send-policy.mjs";
import { overlayGet, overlayBody, overlayPost } from "./routes-overlay.mjs";

// latest buff alert for the overlay window (in memory: it only matters for the next few seconds)
let overlayAlert = null, overlayAlertSeq = 0;
// Maple Watch start key (in memory): which key is armed, and the latest press MWatch saw
let buffArm = { key: "", armed: false }, buffPress = { id: 0, at: 0 };
let buffState = { at: 0, seq: 0 }, buffCmd = { id: 0, cmd: "", i: null, at: 0 };
const safeSession = (s) => String(s || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 80);
const safeFile = (s) => String(s || "").replace(/[^A-Za-z0-9_.-]/g, "").slice(0, 80);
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
const MAX_CLIENTS = 20, TRACE_MAX = 1024 * 1024;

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
/** Opens the folder; false when the file manager cannot be started. */
export function openFolder(spawn, dir) {
  return new Promise((resolve) => {
    let child;
    try { child = spawn("explorer.exe", [dir], { detached: true, stdio: "ignore" }); } catch { return resolve(false); }
    child.on("error", () => resolve(false));
    child.once("spawn", () => { child.unref(); resolve(true); });
  });
}
const PRUNE = s.object({ session: s.string({ min: 1, max: 80 }), discard: s.optional(s.bool()), keep: s.optional(s.array(s.string({ max: 80 }), { max: 20000 })) });
const stateOut = () => ({ ...buffState, age: buffState.at ? Date.now() - buffState.at : null, arm: buffArm, press: buffPress });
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
  .add({ method: "POST", limit: 4 * 1024 * 1024, path: "/api/mwatch/note", body: BODY["/api/mwatch/note"], summary: "Write /api/mwatch/note", handler: async (req, res, c) => {
    const { send, DATA } = c;
    const recRoot = join(DATA, "mwatch", "recordings");
      const body = c.body; const session = safeSession(body.session);
      if (!session || !body.data) return send(req, res, 400, { error: "session and data required" });
      await mkdir(join(recRoot, session), { recursive: true });
      await writeFile(join(recRoot, session, "log.json"), JSON.stringify(body.data, null, 1));
      return send(req, res, 200, { ok: true });
  } })
  .add({ method: "POST", limit: 1024 * 1024, path: "/api/mwatch/frame", body: BODY["/api/mwatch/frame"], summary: "Write /api/mwatch/frame", handler: async (req, res, c) => {
    const { send, DATA } = c;
    const recRoot = join(DATA, "mwatch", "recordings");
      const body = c.body;
      const session = safeSession(body.session), file = safeFile(body.file);
      const png = String(body.png || "").replace(/^data:image\/png;base64,/, "");
      if (!session || !file.endsWith(".png") || !png) return send(req, res, 400, { error: "session, file (.png) and png required" });
      const frame = Buffer.from(png, "base64");
      if (!isPng(frame)) return send(req, res, 400, { error: "png is not a PNG (8-byte signature)" });
      await mkdir(join(recRoot, session), { recursive: true });
      await writeFile(join(recRoot, session, file), frame);
      return send(req, res, 200, { ok: true });
  } })
  .add({ method: "GET", path: "/api/mwatch/sessions", summary: "Read /api/mwatch/sessions", handler: async (req, res, c) => {
    const { send, DATA } = c;
    const recRoot = join(DATA, "mwatch", "recordings");
      let dirs = []; try { dirs = (await readdir(recRoot, { withFileTypes: true })).filter((d) => d.isDirectory() && d.name !== "_discarded").map((d) => d.name).sort(); } catch {}
      return send(req, res, 200, { sessions: dirs });
  } })
  .add({ method: "GET", path: "/api/mwatch/file", summary: "Read /api/mwatch/file", handler: async (req, res, c) => {
    const { send, DATA } = c;
    const recRoot = join(DATA, "mwatch", "recordings");
      const q = new URL(req.url, "http://x").searchParams, session = safeSession(q.get("session")), file = safeFile(q.get("file"));
      if (!session || !file.endsWith(".png")) return send(req, res, 400, { error: "session and file required" });
      try { const buf = await readFile(join(recRoot, session, file)); res.writeHead(200, { "Content-Type": "image/png", "Cache-Control": "max-age=86400" }); return res.end(buf); } catch { return send(req, res, 404, { error: "not found" }); }
  } })
  .add({ method: "GET", path: "/api/mwatch/frames", summary: "Read /api/mwatch/frames", handler: async (req, res, c) => {
    const { send, DATA } = c;
    const recRoot = join(DATA, "mwatch", "recordings");
      const session = safeSession(new URL(req.url, "http://x").searchParams.get("session"));
      if (!session) return send(req, res, 400, { error: "session required" });
      let files = []; try { files = (await readdir(join(recRoot, session))).filter((f) => f.endsWith(".png")).sort(); } catch {}
      return send(req, res, 200, { session, files });
  } })
  .add({ method: "POST", limit: 4096, path: "/api/mwatch/open", body: BODY["/api/mwatch/open"], summary: "Write /api/mwatch/open", handler: async (req, res, c) => {
    const { send, DATA } = c;
    const recRoot = join(DATA, "mwatch", "recordings");
      const body = c.body;
      const session = safeSession(body.session), dir = session ? join(recRoot, session) : recRoot;
      await mkdir(dir, { recursive: true });
      const { spawn } = await import("node:child_process");
      if (!(await openFolder(spawn, dir))) return send(req, res, 500, { error: "the folder could not be opened on this computer" });
      return send(req, res, 200, { ok: true });
  } })
  .add({ method: "POST", limit: 1024 * 1024, path: "/api/mwatch/prune", body: PRUNE, summary: "After a recording review: { session, keep: [files] } moves every other frame to the folder's _dropped; { session, discard: true } moves the whole folder to recordings/_discarded. Nothing is deleted.", handler: async (req, res, c) => {
    const { send, DATA, body } = c;
    const recRoot = join(DATA, "mwatch", "recordings"), session = safeSession(body.session), dir = join(recRoot, session);
      if (!session || session.startsWith("_") || (!body.discard && !body.keep?.length)) return send(req, res, 400, { error: "session and keep or discard required" });
      let files;
      try { files = (await readdir(dir)).filter((f) => f.endsWith(".png")); } catch { return send(req, res, 404, { error: "not found" }); }
      if (body.discard) {
        await mkdir(join(recRoot, "_discarded"), { recursive: true });
        await rename(dir, join(recRoot, "_discarded", session));
        return send(req, res, 200, { ok: true, moved: files.length });
      }
      const keep = new Set(body.keep), drop = files.filter((f) => !keep.has(f));
      if (drop.length) await mkdir(join(dir, "_dropped"), { recursive: true });
      for (const f of drop) await rename(join(dir, f), join(dir, "_dropped", f));
      return send(req, res, 200, { ok: true, moved: drop.length });
  } })
  .add({ method: "POST", limit: 4096, path: "/api/mwatch/arm", body: BODY["/api/mwatch/arm"], summary: "Start key: the page arms a key; MWatch (which only reads whether that key is down) reports a press; the page picks it up.", handler: async (req, res, c) => {
    const { send } = c;
      const body = c.body;
      buffArm = { key: String(body.key || "").slice(0, 20), armed: !!body.armed };
      broadcast("app", "arm", buffArm);
      return send(req, res, 200, { ok: true, ...buffArm });
  } })
  .add({ method: "POST", limit: 1024, path: "/api/mwatch/press", body: BODY["/api/mwatch/press"], summary: "Write /api/mwatch/press", handler: async (req, res, c) => {
    const { send } = c;
      if (buffArm.armed) { buffPress = { id: buffPress.id + 1, at: Date.now() }; broadcast("page", "press", buffPress); }
      return send(req, res, 200, { ok: true, press: buffPress });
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
  .add({ method: "POST", limit: 4096, path: "/api/mwatch/command", body: BODY["/api/mwatch/command"], summary: "Write /api/mwatch/command", handler: async (req, res, c) => {
    const { send } = c;
      const body = c.body;
      const cmd = String(body.cmd || "");
      if (!["record", "stop", "cancel", "test"].includes(cmd)) return send(req, res, 400, { error: "unknown cmd" });
      buffCmd = { id: buffCmd.id + 1, cmd, i: Number.isInteger(body.i) ? body.i : null, at: Date.now() };
      broadcast("page", "command", buffCmd);
      return send(req, res, 200, { ok: true, ...buffCmd });
  } })
  .add({ method: "GET", path: "/api/overlay/alert", summary: "Read /api/overlay/alert", handler: async (req, res, c) => {
    const { send } = c;
      return send(req, res, 200, overlayAlert ?? { id: 0, text: "", at: 0 });
  } });

/** The routes that are not on the table. Returns null when the path is not one of them. */
export async function routeLive(req, res, p, { DATA, send, readBody }) {
  // How the overlays are laid out (shared by the web overlay and MWatch). GET gives the layout, and with ?w=&h= the real rectangles for a window of that size.
  if (p === "/api/vitals/layout") {
    const file = join(DATA, "vitals-layout.json");
    if (req.method === "GET") {
      const L = normalizeLayout(await json(file, {})), w = Math.round(Number(new URL(req.url, "http://x").searchParams.get("w"))), h = Math.round(Number(new URL(req.url, "http://x").searchParams.get("h")));
      return send(req, res, 200, { layout: L, arranged: w >= 200 && h >= 150 && w <= 16000 && h <= 9000 ? arrangeLayout(L, { w, h }) : null });
    }
    if (req.method === "POST") {
      const body = parseJsonSafe(await readBody(req, 20_000)); if (!body || typeof body !== "object") return send(req, res, 400, { error: "a layout object is required" });
      const prev = normalizeLayout(await json(file, {})), L = normalizeLayout({ ...body, rev: prev.rev + 1 });
      await writeJson(file, L); return send(req, res, 200, { ok: true, layout: L });
    }
  }
  // HP, MP and EXP as the Vitals page reads them from the game window: the newest reading and the EXP numbers, kept for an overlay or another app to read.
  if (p === "/api/vitals/state") {
    if (req.method === "GET") return send(req, res, 200, { ...vitalsState, age: vitalsState.at ? Date.now() - vitalsState.at : null });
    if (req.method === "POST") {
      const body = parseJsonSafe(await readBody(req, 20_000)), n = (v, hi = 1e15) => (Number.isFinite(Number(v)) && v !== null && v !== "" ? Math.max(0, Math.min(hi, Number(v))) : null);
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
    }
  }
  // A trace of every up / not up / gone flip: the watched-area picture at that moment and what the page thought, so a wrong flip can be looked at afterwards.
  if (req.method === "POST" && p === "/api/mwatch/trace") {
    const body = parseJsonSafe(await readBody(req, 400_000)), dir = join(DATA, "mwatch", "trace"), safe = (v, n) => String(v ?? "").replace(/[^A-Za-z0-9 _.:%~>-]+/g, "").slice(0, n);
    await mkdir(dir, { recursive: true });
    const at = new Date().toISOString().replace(/[:.]/g, "-"), tag = safe(body?.buff, 30).replace(/ /g, "-"), png = String(body?.png || "").replace(/^data:image\/png;base64,/, "");
    const base = `${at}_${tag}_${safe(body?.from, 8)}-${safe(body?.to, 8)}`.replace(/[%:~>]/g, "");
    const shot = png && /^[A-Za-z0-9+/=]+$/.test(png) && png.length < 300_000 ? Buffer.from(png, "base64") : null;
    if (shot && isPng(shot)) await writeFile(join(dir, base + ".png"), shot);
    // one older file is kept: the trace never grows without limit
    if ((await stat(join(dir, "trace.jsonl")).catch(() => null))?.size > TRACE_MAX) await rename(join(dir, "trace.jsonl"), join(dir, "trace.1.jsonl"));
    await writeFile(join(dir, "trace.jsonl"),JSON.stringify({ t: at, buff: safe(body?.buff, 60), from: safe(body?.from, 80), to: safe(body?.to, 80), file: base + ".png", note: safe(body?.note, 200) }) + "\n", { flag: "a" });
    const files = (await readdir(dir)).filter((f) => f.endsWith(".png")).sort(); for (const f of files.slice(0, Math.max(0, files.length - 400))) await rm(join(dir, f)).catch(() => {});
    return send(req, res, 200, { ok: true });
  }
  // The Maple Watch settings that must survive a browser that forgets them: each buff's hotkey, length and links, small fields only (pictures and recordings are not here).
  if (p === "/api/mwatch/prefs") {
    const file = join(DATA, "mwatch", "prefs.json");
    if (req.method === "GET") return send(req, res, 200, await json(file, { presets: [] }));
    if (req.method === "POST") {
      const body = parseJsonSafe(await readBody(req, 100_000)), str = (v, n) => String(v ?? "").slice(0, n), num = (v, hi) => (Number.isFinite(Number(v)) && v !== null && v !== "" ? Math.max(0, Math.min(hi, Number(v))) : undefined);
      if (!Array.isArray(body?.presets)) return send(req, res, 400, { error: "presets (a list) required" });
      const presets = body.presets.slice(0, 10).map((pr) => ({ name: str(pr?.name, 40), buffs: (Array.isArray(pr?.buffs) ? pr.buffs : []).slice(0, 60).map((b) => ({ name: str(b?.name, 80), hotkey: str(b?.hotkey, 20), off: !!b?.off, duration: num(b?.duration, 86400), countAt: num(b?.countAt, 3600), src: str(b?.src, 10), gameId: num(b?.gameId, 1e9), lvl: num(b?.lvl, 300), durKey: str(b?.durKey, 80) })).filter((b) => b.name) }));
      await writeJson(file, { updated_at: new Date().toISOString(), presets });
      return send(req, res, 200, { ok: true });
    }
  }
  if (req.method === "GET" && p === "/api/mwatch/arm") return send(req, res, 200, { ...buffArm, press: buffPress });
  // Live link between the Maple Watch page and the MWatch window: the page posts its state, MWatch posts commands the page runs.
  // Server-Sent Events: MWatch gets every state change at once ("state"), the page gets every command at once ("command").
  if (req.method === "GET" && p === "/api/mwatch/events") {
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
    else if (who === "app") { const saved = await json(join(DATA, "mwatch", "buffs.json"), null); if (saved) res.write(`event: state\ndata: ${JSON.stringify({ ...saved, sharing: false, at: 0, seq: 0, arm: buffArm, press: buffPress })}\n\n`); }
    if (!gone) ping = setInterval(() => res.write(": ping\n\n"), 15000);
    return;
  }
  if (req.method === "GET" && p === "/api/mwatch/state") return send(req, res, 200, { ...buffState, age: buffState.at ? Date.now() - buffState.at : null, arm: buffArm, press: buffPress, game: gameOut(), apps: [...buffClients].filter((c) => c.who === "app").length });
  if (req.method === "GET" && p === "/api/mwatch/command") return send(req, res, 200, buffCmd);
  return null;
}
