// Browser-only mode: HP, MP and EXP alerts chime here and every active alert is drawn in the stay-on-top window. Idle while MWatch is connected.
import { renderDocument } from "/maple-watch/overlay-element.mjs";
import { appOwns } from "/maple-watch/js/output.mjs";
import { readingsOf, stepAlerts } from "/maple-watch/js/alert-watch.mjs";
import { bgTimer } from "./bg-timer.mjs";

/**
 * @param {{ doc: () => any, values: (pick?: number) => any, reading: () => any, sharing: () => boolean, perHour: () => number | null,
 *   chime: () => void, canvas: () => HTMLCanvasElement | null, goneBuffs: () => number[] }} deps
 */
export function startBrowserAlerts(deps) {
  const memory = new Map(), since = new Map();
  const step = () => {
    const doc = deps.doc();
    if (!doc?.elements || appOwns()) return;
    const now = performance.now();
    const res = deps.sharing() ? stepAlerts(doc.elements, readingsOf(deps.reading() || {}, deps.perHour()), now, memory) : { on: [], chime: false };
    if (res.chime) deps.chime();
    const cv = deps.canvas(); if (!cv) return;
    const gone = deps.goneBuffs();
    const ids = new Set(res.on);
    if (gone.length) for (const e of doc.elements) if (e.kind === "alert" && e.on !== false && (e.trigger?.source ?? "buff") === "buff") ids.add(e.id);
    for (const id of since.keys()) if (!ids.has(id)) since.delete(id);
    for (const id of ids) if (!since.has(id)) since.set(id, now);
    const W = 960, H = 540;
    if (cv.width !== W) { cv.width = W; cv.height = H; }
    const ctx = cv.getContext("2d"); if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    if (ids.size) renderDocument(ctx, W, H, doc, deps.values(gone[0] ?? 0), { visible: ids, t: now, t0: Object.fromEntries(since) });
  };
  return bgTimer.every(step, 100);   // a worker's timer: the game is in front when these matter
}
