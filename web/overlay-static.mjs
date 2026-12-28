// The two elements that are always there: "current time" and the EXP cover. MWatch Aura/StaticDraw.cs follows the same numbers and steps.
import { formatClock, formatElapsed, timeParts } from "../../../../shared/js/clock-format.mjs";
import { ASSETS, drawTemplate } from "./js/exp-covers.mjs";
import { drawPixels, fillSnapped } from "./overlay-pixel.mjs";

/** The words of a clock element. values.sessionMs = the session timer; values.now = a fixed time (tests). */
export function clockText(clock, values = {}) {
  const c = clock ?? {};
  if (c.source === "session") return formatElapsed(values.sessionMs ?? 0, c.seconds !== false);
  return formatClock(timeParts(new Date(values.now ?? Date.now()), c.source === "utc"), c);
}

// The classic status bar (GAUGE) and the newer bottom bar (MAIN_GAUGE, at.main) in game px, measured from the number's top-left
// (the reader finds the number): the EXP gauge below it and the text line.
export const GAUGE = { dx: -37, dy: 12, w: 117, h: 16 }, MAIN_GAUGE = { dx: -25, dy: 11, w: 116, h: 16 }, LINE = { dy: -2, h: 11 };
// the bar behind the text line: the game's own canvas_backgrnd1 over backgrnd, one colour a game px from the top of the panel
export const PANEL = ["#5f686d", "#5b6369", "#575f65", "#545b62", "#50585e", "#4c545a", "#485157", "#454d53", "#414a4f", "#3f474d", "#3c454a", "#394247", "#363f45", "#343d43", "#323b40", "#31393e"];
export const PANEL_TOP = 3, TROUGH = "#cccccc";   // the text line starts 3 rows into the panel; the empty gauge is canvas_gaugeBack
export const SAMPLE_AT = { x: 0.6, y: 0.93, unit: 1 / 768, split: 20 };

/** The rectangles a cover hides, in px of a W x H window: [{ type: "line" | "bar", x, y, w, h }]; empty without a position. */
export function coverRects(cover, W, H, at = cover?.at) {
  if (!cover || !at) return [];
  const G = at.main ? MAIN_GAUGE : GAUGE, u = at.unit * H, x0 = at.x * W + (cover.nx ?? 0) * u, y0 = at.y * H + (cover.ny ?? 0) * u, right = x0 + (G.dx + G.w) * u, mid = x0 + at.split * u, out = [];
  const line = (a, b) => out.push({ type: "line", x: a, y: y0 + LINE.dy * u, w: Math.max(0, b - a), h: LINE.h * u });
  if (cover.number && cover.percent) line(x0 - u, right); else if (cover.number) line(x0 - u, mid); else if (cover.percent) line(mid, right);
  if (cover.bar) out.push({ type: "bar", x: x0 + G.dx * u, y: y0 + G.dy * u, w: G.w * u, h: G.h * u });
  return out;
}
export function boundsOf(rects) {
  if (!rects.length) return [0, 0, 0, 0];
  const x = Math.min(...rects.map((r) => r.x)), y = Math.min(...rects.map((r) => r.y));
  return [x, y, Math.max(...rects.map((r) => r.x + r.w)) - x, Math.max(...rects.map((r) => r.y + r.h)) - y];
}

const images = new Map();
function picture(src) {
  if (!src || typeof Image !== "function") return null;
  let im = images.get(src); if (!im) { if (images.size > 64) images.clear(); im = new Image(); im.src = src; images.set(src, im); }
  return im.complete && im.naturalWidth ? im : null;
}
/** The loaded pictures of the ready-made covers; onLoad runs when a missing one arrives. */
export function templatePictures(onLoad) {
  const out = {};
  for (const [key, src] of Object.entries(ASSETS)) {
    const im = picture(src);
    if (im) out[key] = im; else if (onLoad) images.get(src)?.addEventListener("load", onLoad, { once: true });
  }
  return out;
}
/** The empty part of the game's bar: its own gradient behind text, the empty gauge (grey with the game's frame) where the gauge is. */
function emptyBar(ctx, r, u) {
  if (r.type === "line") {
    const rows = Math.max(1, Math.round(r.h / u));
    for (let i = 0; i < rows; i++) { ctx.fillStyle = PANEL[Math.min(PANEL.length - 1, PANEL_TOP + i)]; fillSnapped(ctx, r.x, r.y + i * r.h / rows, r.w, r.h / rows + 0.5); }
    return;
  }
  ctx.fillStyle = TROUGH; fillSnapped(ctx, r.x, r.y, r.w, r.h);
  const f = picture("/data/sprites/hud/gauge/frame-exp.png"); if (!f) return;
  const cap = 4, cw = cap * u;
  drawPixels(ctx, f, 0, 0, cap, f.naturalHeight, r.x, r.y, cw, r.h);
  drawPixels(ctx, f, cap, 0, f.naturalWidth - 2 * cap, f.naturalHeight, r.x + cw, r.y, r.w - 2 * cw, r.h);
  drawPixels(ctx, f, f.naturalWidth - cap, 0, cap, f.naturalHeight, r.x + r.w - cw, r.y, cw, r.h);
}

/** Draws the cover and returns its bounds. opts.sample: show it at a sample place while the EXP has not been found. */
export function drawCover(ctx, W, H, el, opts = {}) {
  const c = el.cover, at = c?.at ?? (opts.sample ? SAMPLE_AT : null), rects = coverRects(c, W, H, at);
  if (!rects.length) return [0, 0, 0, 0];
  const u = at.unit * H, box = boundsOf(rects);
  ctx.save();
  if (c.fill === "template" && drawTemplate(ctx, c.template, rects, u, templatePictures())) { ctx.restore(); return box; }
  for (const r of rects) emptyBar(ctx, r, u);
  if (c.fill !== "game") {
    ctx.beginPath(); for (const r of rects) ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
    const [x, y, w, h] = box, im = c.fill === "image" ? picture(c.image) : null;
    if (im) { const s = Math.max(w / im.naturalWidth, h / im.naturalHeight), dw = im.naturalWidth * s, dh = im.naturalHeight * s; drawPixels(ctx, im, 0, 0, im.naturalWidth, im.naturalHeight, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh); }
    else if (c.fill === "text") {
      const t = el.parts?.text ?? {}, px = Math.max(8, Math.min(h, 11 * u));
      ctx.font = `${t.weight ?? 700} ${px}px "Segoe UI", sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillStyle = "#000000"; ctx.fillText(t.str ?? "", x + w / 2 + u, y + h / 2 + u, w); ctx.fillStyle = t.color ?? "#ffffff"; ctx.fillText(t.str ?? "", x + w / 2, y + h / 2, w);
    }
  }
  ctx.restore();
  return box;
}
