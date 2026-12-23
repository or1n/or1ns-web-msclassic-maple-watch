// Draws one vitals bar block (HP / MP / EXP) in a configurable MapleStory look: background layers (frame, outline, dark gradient), label / value / percent
// positions, sizes, stripes. The maths is vitals-look.mjs (pure, shared vectors with MWatch); pictures are the game's own (see overlay-bar.mjs).
import { normalizeLook, layoutBlock } from "../formulas/vitals-look.mjs";
import { drawGauge, drawBar, drawStripes, drawNums, drawValue, numsWidth, labelImage, gameReady, vertical, inkLabel, paintOps, drawLabel, labelSpacing, WHITE } from "./overlay-bar.mjs";
import { skinOf, decoOps, plateOps, labelOps, cornered } from "../formulas/vitals-skins.mjs";

const EDGE = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
/**
 * The background layers over rect r at scale k, all fully solid: a skin of vitals-skins.mjs ("panel" = the status bar's dark gradient, "white", "window",
 * "parchment"...), "off" = none (the Transparent choice). Frame = the skin's rim, Outline = one thin line outside it.
 */
export function drawBackdrop(ctx, r, look, k) {
  const pv = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
  const rad = look.corners === "square" ? 0 : 1;
  const skin = skinOf(look.gradient);
  if (look.gradient !== "off") { ctx.fillStyle = vertical(ctx, r, skin.stops); ctx.beginPath(); ctx.roundRect(r.x + k, r.y + k, r.w - 2 * k, r.h - 2 * k, 4 * k * rad); ctx.fill(); paintOps(ctx, cornered(decoOps(look.gradient, r, k), look.corners)); }
  if (look.frame) { ctx.lineWidth = k; ctx.strokeStyle = skin.rim ?? vertical(ctx, r, ["#e4e6e8", "#8c9094"]); ctx.beginPath(); ctx.roundRect(r.x + k * 1.5, r.y + k * 1.5, r.w - 3 * k, r.h - 3 * k, 4 * k * rad); ctx.stroke(); }
  if (look.outline) { ctx.lineWidth = k; ctx.strokeStyle = skin.outline; ctx.beginPath(); ctx.roundRect(r.x + k / 2, r.y + k / 2, r.w - k, r.h - k, 5 * k * rad); ctx.stroke(); }
  ctx.imageSmoothingEnabled = pv;
}

/**
 * Draws the bar in box b ({ x, y, w, h }); the block is centred vertically, its scale k is the whole number that fits b.h best.
 * texts = { value: "[1596/1596]" | "", percent: "78%" | "" }. Returns false (nothing drawn) until the game pictures are loaded: the caller falls back to the plain gauge.
 */
export function drawVitalsBar(ctx, b, stat, f, rawLook, texts = {}, { backdrop = true, barStyle = "game" } = {}) {
  if (!gameReady(stat) || !labelImage(stat)) return false;
  const look = normalizeLook(rawLook), lb = labelImage(stat), value = texts.value || "", percent = texts.percent || "", lw = lb.naturalWidth + labelSpacing(stat, look.labelTrack), w = (k) => ({ w: b.w, k, labelW: lw * k, valueW: numsWidth(value, k, look.valueTrack), percentW: numsWidth(percent, k, look.percentTrack) });
  const h1 = layoutBlock(look, w(1)).h, k = Math.max(1, Math.round(b.h / h1)), L = layoutBlock(look, w(k)), ox = b.x, oy = b.y + (b.h - L.h) / 2, pv = ctx.imageSmoothingEnabled;
  if (L.panel && backdrop) drawBackdrop(ctx, { x: ox, y: oy, w: L.w, h: L.h }, look, k);
  if (look.boxVitals) paintOps(ctx, cornered(plateOps(look.gradient, { x: ox, y: oy, w: L.w, h: L.h }, k), look.corners));   // the section's own frame, wherever the layout puts it
  const gx = ox + L.gauge.x, gy = oy + L.gauge.y;   // the gauge first: label, value and percent may sit inside it
  const s0 = L.gauge.s, marks = look.markColor;
  if (barStyle === "game") drawGauge(ctx, gx, gy, L.gauge.w, s0, stat, f, look.stripes, marks);
  else {
    drawBar(ctx, { x: gx, y: gy, w: L.gauge.w, h: L.gauge.h }, stat, barStyle, f, k);
    const inner = Math.max(0, L.gauge.w - 2 * s0); drawStripes(ctx, gx, gy, inner, s0, inner * f, look.stripes, marks);
  }
  ctx.imageSmoothingEnabled = false;
  const boxed = look.boxVitals && !!skinOf(look.gradient).labelBox;
  if (boxed && L.label) paintOps(ctx, cornered(labelOps(look.gradient, { x: ox + L.label.x, y: oy + L.label.y, w: lw * k * L.label.s, h: lb.naturalHeight * k * L.label.s }, k), look.corners));
  const light = skinOf(look.gradient).light, on = (pos) => pos.startsWith("inside"), word = light && !boxed && !on(look.labelPos) ? inkLabel(stat, WHITE.label) || lb : lb;
  if (L.label) drawLabel(ctx, word, stat, ox + L.label.x, oy + L.label.y, k * L.label.s, look.labelTrack);
  // text on the gauge gets a one-pixel dark edge in the game's letters: the empty part of the game's gauge is light grey
  const put = (at, pos, paint) => {
    if (!at) return;
    const x = ox + at.x, y = oy + at.y, s = k * at.s;
    if (on(pos)) for (const [dx, dy] of EDGE) paint(x + dx * s, y + dy * s, s, "#14161a", "#14161a");
    paint(x, y, s, ...(light && !on(pos) ? [WHITE.head, WHITE.value] : []));
  };
  put(L.value, look.valuePos, (x, y, s, head, ink) => drawValue(ctx, value, x, y, s, head, ink, look.valueTrack));
  put(L.percent, look.percentPos, (x, y, s, head) => drawNums(ctx, percent, x, y, s, head === "#14161a" ? head : light && !on(look.percentPos) ? WHITE.percent : "#ffffff", look.percentTrack));
  ctx.imageSmoothingEnabled = pv;
  return true;
}
