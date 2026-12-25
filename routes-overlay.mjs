// /api/overlay handlers (v3 document, rev check). Registered by routes-live.mjs; the JSON file is the store (one document, no table).
import { readFile, copyFile } from "node:fs/promises";
import { join } from "node:path";
import { writeJson } from "../hub/routes-data-lib.mjs";
import { normalizeOverlay, mergeOverlay, overlayForVersion } from "./formulas/overlay-config.mjs";

/** null only when there is no file. Anything else (bad JSON, no access) throws: a default document must never be written over the user's. */
async function read(DATA) {
  const file = join(DATA, "overlay.json");
  let text;
  try { text = await readFile(file, "utf8"); } catch (e) { if (/** @type {any} */ (e).code === "ENOENT") return null; throw e; }
  try { return JSON.parse(text); } catch (e) { await copyFile(file, file + ".bad").catch(() => {}); throw e; }
}
const UNREADABLE = { error: "the saved overlay could not be read (a copy of a broken file is kept as overlay.json.bad)" };
let queue = Promise.resolve();   // one save at a time: two at once would both pass the rev check

/** GET /api/overlay[?v=2]: declared fields only (normalizeOverlay builds the document from known fields). */
export async function overlayGet(req, res, c) {
  const v = new URL(req.url, "http://x").searchParams.get("v");
  let doc, stored;
  try { stored = await read(c.DATA); } catch { return c.send(req, res, 500, UNREADABLE); }
  try { doc = normalizeOverlay(stored); } catch (e) { return c.send(req, res, 422, { error: String(e.message) }); }
  c.send(req, res, 200, overlayForVersion(doc, v));
}

/** Body check for POST: an object with something to apply. */
export const overlayBody = (v) => (v && typeof v === "object" && !Array.isArray(v) && (v.v === 3 || v.design || v.hpmpDesign || v.parts || "parseFps" in v) ? { ok: true, value: v } : { ok: false, error: "a v3 document, or design, parts or parseFps, required" });

/** POST /api/overlay: v3 with rev (409 with the stored document when stale), or an old v2-style body. */
export const overlayPost = (broadcast) => (req, res, c) => {
  const run = queue.then(() => save(broadcast, req, res, c));
  queue = run.catch(() => {});
  return run;
};
async function save(broadcast, req, res, c) {
  let stored;
  try { stored = await read(c.DATA); } catch { return c.send(req, res, 500, UNREADABLE); }
  const r = mergeOverlay(stored, c.body);
  if (!r.ok) return c.send(req, res, r.status, { error: r.error, ...(r.current ? { current: r.current } : {}) });
  await writeJson(join(c.DATA, "overlay.json"), r.doc);
  const body = /** @type {any} */ (c.body);
  if (body.design || body.hpmpDesign) broadcast("app", "design", r.doc.design);
  broadcast("app", "overlayconfig", { parts: r.doc.parts, parseFps: r.doc.parseFps, rev: r.doc.rev });
  c.send(req, res, 200, { ok: true, rev: r.doc.rev, updated_at: r.doc.updated_at, parseFps: r.doc.parseFps, parts: r.doc.parts });
}
