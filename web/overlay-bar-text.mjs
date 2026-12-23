// The value and percent beside or on a vitals bar: the game's UI font (sharp at any size) or its pixel digits, in the chosen colour,
// with or without the brackets, and with a dark outline, shadow or glow as the look says. MWatch mirrors this in GaugeText.cs.
import { drawFxText, measureFxText } from "../../../../shared/js/canvas-text.mjs";
import { drawBarText, barWidth } from "./overlay-bar-glyphs.mjs";
import { drawNums, numsWidth, ensureGameFont, GAME_FONT, WHITE } from "./overlay-bar.mjs";

const EDGE = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
const DARK = "#14161a", TAIL = "#b4dc3c";

/** The runs of a value: the plain number before "[" and the bracket part; without brackets the signs are left out. */
export function valueRuns(text, brackets) {
  const cut = text.indexOf("["), tail = cut > 0 ? text.slice(cut) : text, clean = brackets ? tail : tail.replace(/[[\]]/g, "");
  return [cut > 0 ? { text: text.slice(0, cut), head: true } : null, clean ? { text: clean, head: false } : null].filter(Boolean);
}
const gapOf = (look, track) => (look.textFont === "game" ? 3 + track : look.textFont === "bar" ? 1 + track : 2 + track);
const fontOpts = (size, track) => ({ size, track, family: GAME_FONT });

/** Width of a value or percent at scale 1. */
export function textWidth(ctx, runs, look, track) {
  ensureGameFont();
  const one = (t) => (look.textFont === "bar" ? barWidth(t, track) : look.textFont === "pixel" ? numsWidth(t, 1, track) : measureFxText(ctx, t, fontOpts(70, track * 10)) / 10);
  return runs.reduce((w, r) => w + one(r.text), 0) + Math.max(0, runs.length - 1) * gapOf(look, track);
}

/**
 * Paints runs at (x, y), scale s. kind "value" | "percent" picks the colour; inside = the text sits on the gauge; light = a light background.
 */
export function paintText(ctx, runs, x, y, s, look, { kind, inside, light, track }) {
  const own = kind === "value" ? look.valueColor : look.percentColor, ink = light && !inside;
  const colour = (head) => own || (ink ? (kind === "percent" ? WHITE.percent : head ? WHITE.head : WHITE.value) : kind === "value" && !head ? TAIL : "#ffffff");
  const edge = look.textOutline && !ink;
  let at = x;
  for (const r of runs) {
    const c = colour(r.head);
    if (look.textFont === "bar") {
      // the status bar's digits: white with green brackets, as the game writes them; their dark edge is part of the picture
      const of = (ch) => own || (kind === "value" && (ch === "[" || ch === "]") ? TAIL : "#ffffff"), k = ctx.getTransform?.()?.a || 1, opts = { track, edge: look.textOutline };
      if (look.textGlow) { ctx.save(); ctx.shadowColor = own || "#ffffff"; ctx.shadowBlur = 6 * s * k; drawBarText(ctx, r.text, at, y, s, of, opts); ctx.restore(); }
      if (look.textShadow) { ctx.save(); ctx.shadowColor = "rgba(0, 0, 0, 0.85)"; ctx.shadowBlur = 2 * s * k; ctx.shadowOffsetY = 1.4 * s * k; drawBarText(ctx, r.text, at, y, s, of, opts); ctx.restore(); }
      at += drawBarText(ctx, r.text, at, y, s, of, opts);
    } else if (look.textFont === "game") at += drawFxText(ctx, r.text, at, y, { ...fontOpts(7 * s, track * s), color: c, outline: edge ? DARK : null, shadow: look.textShadow, glow: look.textGlow ? c : null });
    else {
      const k = ctx.getTransform?.()?.a || 1;
      if (edge) for (const [dx, dy] of EDGE) drawNums(ctx, r.text, at + dx * s, y + dy * s, s, DARK, track);
      if (look.textGlow) { ctx.save(); ctx.shadowColor = c; ctx.shadowBlur = 6 * s * k; drawNums(ctx, r.text, at, y, s, c, track); ctx.restore(); }
      if (look.textShadow) { ctx.save(); ctx.shadowColor = "rgba(0, 0, 0, 0.85)"; ctx.shadowBlur = 2 * s * k; ctx.shadowOffsetY = 1.4 * s * k; drawNums(ctx, r.text, at, y, s, c, track); ctx.restore(); }
      at += drawNums(ctx, r.text, at, y, s, c, track);
    }
    at += gapOf(look, track) * s;
  }
}
