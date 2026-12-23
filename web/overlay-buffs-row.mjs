// The active-buffs row of a vitals panel: game buff slots with the icon and the game's own countdown digits (data/game/countdown-digits.json:
// pixel masks on the 32 x 32 buff icon; seconds 5..59 yellow in the middle, whole minutes 1..9 white bottom left, 4..1 never drawn).
// layoutBuffsRow and timeCells are pure (tested; MWatch Services/Aura/AuraBuffsRow.cs has the same maths).
import { paintOps } from "./overlay-bar.mjs";
import { drawBackdrop } from "./overlay-vitals-look.mjs";
import { plateOps, cornered } from "../formulas/vitals-skins.mjs";
import { drawSprite, fillSnapped } from "./overlay-pixel.mjs";

/** Width that holds n slots of size s in one line. */
export const buffsWidth = (n, s, gap = Math.max(1, Math.round(s / 8)), pad = gap, boxX = 0) => n * (s + 2 * boxX) + Math.max(0, n - 1) * gap + 2 * pad;

/** Slots of size s (px) in a panel of width w, wrapping; gap between slots and margin pad (both s/8 when not given) are inside the box. */
export function layoutBuffsRow(n, w, s, gap = Math.max(1, Math.round(s / 8)), pad = gap, boxX = 0, boxY = 0) {
  // each buff has its own box (icon plus boxX / boxY on every side); a slot is the icon's place inside it
  const cw = s + 2 * boxX, ch = s + 2 * boxY, per = Math.max(1, Math.floor((w - 2 * pad + gap) / (cw + gap) + 1e-6)), count = Math.max(0, Math.floor(n)), rows = Math.max(1, Math.ceil(count / per));
  return { w, h: rows * ch + (rows - 1) * gap + 2 * pad, pad, gap, per, slots: Array.from({ length: count }, (_, i) => ({ x: pad + (i % per) * (cw + gap) + boxX, y: pad + Math.floor(i / per) * (ch + gap) + boxY })) };
}

/** Which digit pixels to draw for a buff with `left` seconds: { kind: "sec" | "min", cells, outline } (indexes y*32+x) or null. data = countdown-digits.json. */
export function timeCells(left, data) {
  if (!data || !Number.isFinite(left)) return null;
  let kind, cells;
  if (left >= 60) { kind = "min"; cells = data.minutes[String(Math.min(9, Math.floor(left / 60)))]; } else { kind = "sec"; cells = data.seconds[String(Math.ceil(left))]; }
  if (!cells) return null;
  const on = new Set(cells), ring = new Set();
  for (const c of cells) { const x = c % 32, y = (c - x) / 32; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (nx >= 0 && nx < 32 && ny >= 0 && ny < 32 && !on.has(ny * 32 + nx)) ring.add(ny * 32 + nx); } }
  return { kind, cells, outline: [...ring] };
}

let DIGITS = null; if (typeof fetch === "function") fetch("/data/game/countdown-digits.json").then((r) => r.json()).then((j) => { DIGITS = j; }).catch(() => {});
const SLOT = typeof Image === "function" ? Object.assign(new Image(), { src: "/data/sprites/ui/BuffIcon/IconBase/0.png" }) : null;

/** An item picture fills its whole square, a skill icon is drawn for the slot: in the shadow slot an item is made smaller to fit. */
export const ITEM_IN_SLOT = 0.7;
/** Draws buffs [{ img, left, item }] with the panel at (x, y); returns the layout. */
export function drawBuffsRow(ctx, x, y, w, buffs, s, { panel = true, skin = "panel", plate = true, gap = undefined, pad = undefined, boxX = 0, boxY = 0, boxes = true, corners = "round", frame = true, outline = true, unit = undefined } = {}) {
  const L = layoutBuffsRow(buffs.length, w, s, gap, pad, boxX, boxY), u = s / 32, line = unit ?? u, pv = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
  // the very same backdrop as the panel above it, so every background, frame, outline and corner choice looks alike; None draws nothing
  if (panel && skin !== "off") drawBackdrop(ctx, { x, y, w, h: L.h }, { gradient: skin, corners, frame, outline }, line);   // line = one game pixel as the panel draws it, so rims and strips are as thin here as there
  buffs.forEach((b, i) => {
    const sl = L.slots[i], bx = x + sl.x, by = y + sl.y;
    if (boxes) paintOps(ctx, cornered(plateOps(skin, { x: bx - boxX, y: by - boxY, w: s + 2 * boxX, h: s + 2 * boxY }, line), corners));   // the background's section frame, one per buff
    if (plate && SLOT?.complete && SLOT.naturalWidth) drawSprite(ctx, SLOT, bx, by, s, s);
    if (b.img?.complete && b.img.naturalWidth) { const z = plate && b.item ? s * ITEM_IN_SLOT : s; drawSprite(ctx, b.img, bx + (s - z) / 2, by + (s - z) / 2, z, z); }
    const t = timeCells(b.left, DIGITS); if (!t) return;
    const px = (list, c) => { ctx.fillStyle = c; for (const n of list) { const cx = n % 32; fillSnapped(ctx, bx + cx * u, by + (n - cx) / 32 * u, u, u); } };
    px(t.outline, "#000000"); px(t.cells, t.kind === "sec" ? `rgb(${(DIGITS.secondsFill || [220, 211, 59]).join(",")})` : "#ffffff");
  });
  ctx.imageSmoothingEnabled = pv; return L;
}
