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

// Both places are the classic status bar of the game's own layout (UI/StatusBar.img), in game px from the number's top-left (the reader
// finds the number): posNumberExp (470,45), the EXP gauge ExpGaugeLeftTop (444,55) to ExpGaugeRightBottom (561,71). The second font's
// glyph cell starts 1 px left of and above the number's ink (MAIN_GAUGE, at.main). row = the bar row the number box starts on.
export const GAUGE = { dx: -26, dy: 10, w: 117, h: 16, row: 45 }, MAIN_GAUGE = { dx: -25, dy: 11, w: 117, h: 16, row: 44 }, LINE = { dy: -2, h: 11 };
// the dark panel behind EXP, one colour a bar row from row 38 (canvas:backgrnd1 over backgrnd and backgrnd2); flat below, so the gauge
// rows (55 to 70) are all the last colour
export const PANEL = ["#767a7e", "#737679", "#6c7174", "#63686b", "#585d63", "#4e565a", "#485056", "#444c53", "#424a50", "#3f474c", "#3c4549", "#394247", "#363f45", "#343d42", "#323b40", "#31393e"];
export const PANEL_ROW = 38, UNDER = PANEL[PANEL.length - 1], TROUGH = "#cccccc";   // the empty gauge is canvas:gaugeBack under layer:gaugeCover
export const SAMPLE_AT = { x: 0.6, y: 0.93, unit: 1 / 768, split: 20 };

/** The rectangles a cover hides, in px of a W x H window: [{ type: "line" | "bar", x, y, w, h, row }]; empty without a position. */
export function coverRects(cover, W, H, at = cover?.at) {
  if (!cover || !at) return [];
  const G = at.main ? MAIN_GAUGE : GAUGE, u = at.unit * H, x0 = at.x * W + (cover.nx ?? 0) * u, y0 = at.y * H + (cover.ny ?? 0) * u, edge = x0 + (G.dx + G.w) * u, mid = x0 + at.split * u, out = [];
  // the line reaches the gauge's right edge, further (to the panel's end) only when a very long number pushes the percentage past it
  const right = Math.max(edge, Math.min(edge + 8 * u, mid + (at.main ? 50 : 42) * u));
  const line = (a, b) => out.push({ type: "line", x: a, y: y0 + LINE.dy * u, w: Math.max(0, b - a), h: LINE.h * u, row: G.row + LINE.dy });
  if (cover.number && cover.percent) line(x0 - u, right); else if (cover.number) line(x0 - u, mid); else if (cover.percent) line(mid, right);
  if (cover.bar) out.push({ type: "bar", x: x0 + G.dx * u, y: y0 + G.dy * u, w: G.w * u, h: G.h * u, row: G.row + G.dy });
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
/** The empty part of the game's bar: its own panel colours row by row behind text, the empty gauge (grey under the game's frame) where the gauge is. */
function emptyBar(ctx, r, u) {
  if (r.type === "line") {
    const rows = Math.max(1, Math.round(r.h / u));
    for (let i = 0; i < rows; i++) { ctx.fillStyle = PANEL[Math.min(PANEL.length - 1, Math.max(0, r.row - PANEL_ROW + i))]; fillSnapped(ctx, r.x, r.y + i * r.h / rows, r.w, r.h / rows + 0.5); }
    return;
  }
  ctx.fillStyle = UNDER; fillSnapped(ctx, r.x, r.y, r.w, r.h);
  ctx.fillStyle = TROUGH; fillSnapped(ctx, r.x + u, r.y + u, r.w - 2 * u, r.h - 2 * u);
  const f = picture("/data/sprites/hud/gauge/frame-exp.png"); if (f) drawPixels(ctx, f, 0, 0, f.naturalWidth, f.naturalHeight, r.x, r.y, r.w, r.h);
}

/** Draws the cover and returns its bounds. opts.sample: show it at a sample place while the EXP has not been found. */
export function drawCover(ctx, W, H, el, opts = {}) {
  const c = el.cover, at = c?.at ?? (opts.sample ? SAMPLE_AT : null), rects = coverRects(c, W, H, at);
  if (!rects.length) return [0, 0, 0, 0];
  const u = at.unit * H, box = boundsOf(rects);
  ctx.save();
  // a ready-made cover is only the gauge; the number and percentage keep the game's own empty panel
  for (const r of rects) emptyBar(ctx, r, u);
  if (c.fill === "template") drawTemplate(ctx, c.template, rects, u, templatePictures());
  else {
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
