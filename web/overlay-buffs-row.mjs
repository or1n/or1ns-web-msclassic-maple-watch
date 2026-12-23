// The active-buffs row of a vitals panel: game buff slots with the icon and the game's own countdown digits (data/game/countdown-digits.json:
// pixel masks on the 32 x 32 buff icon; seconds 5..59 yellow in the middle, whole minutes 1..9 white bottom left, 4..1 never drawn).
// layoutBuffsRow and timeCells are pure (tested; MWatch Services/Aura/AuraBuffsRow.cs has the same maths).
import { paintOps } from "./overlay-bar.mjs";
import { drawBackdrop } from "./overlay-vitals-look.mjs";
import { plateOps, cornered } from "../formulas/vitals-skins.mjs";
import { drawSprite } from "./overlay-pixel.mjs";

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

const pic = (u) => (typeof Image === "function" ? Object.assign(new Image(), { src: "/data/sprites/" + u }) : null);
const SLOT = pic("ui/BuffIcon/IconBase/0.png");
// the game's own pictures: the grey shade over a running buff (16 steps) and the small white numbers it writes whole minutes with
const SHADES = Array.from({ length: 16 }, (_, k) => pic(`ui/SkillIcon/CoolTime/${k}.png`)), MINUTES = Array.from({ length: 10 }, (_, k) => pic(`ui/Basic/ItemNo/${k}.png`));
const ready = (i) => !!i?.complete && i.naturalWidth > 0;

/** The game draws a buff slot (with its picture and shade) slightly see-through; the numbers on it are solid. */
export const SLOT_ALPHA = 0.83;
let LAYER = null;
/** The slot as one 32 x 32 picture, or null where there is no canvas to build it on. */
function slotLayer(b, shade) {
  if (typeof document === "undefined") return null;
  LAYER ??= Object.assign(document.createElement("canvas"), { width: 32, height: 32 });
  const g = LAYER.getContext("2d"); g.clearRect(0, 0, 32, 32); g.imageSmoothingEnabled = false;
  if (ready(SLOT)) g.drawImage(SLOT, 0, 0);
  if (b.img?.complete && b.img.naturalWidth) {
    const nw = b.img.naturalWidth, nh = b.img.naturalHeight, r = b.item && nw <= 32 && nh <= 32 ? itemRect(nw, nh) : { x: 0, y: 0, w: 32, h: 32 };
    g.drawImage(b.img, r.x, r.y, r.w, r.h);
  }
  if (shade != null && ready(SHADES[shade])) g.drawImage(SHADES[shade], 0, 0);
  return LAYER;
}

/** The shade picture for a buff: 0 covers the whole icon, 15 nothing; the covered part is the part of the time already gone. null = draw none. */
export const shadeIndex = (left, duration) => (Number.isFinite(left) && duration > 0 ? Math.max(0, Math.min(15, Math.floor((16 * left) / duration))) : null);
/** What the game writes on a buff: whole minutes from 60 s, seconds from 59 down to 5, nothing in the last 4. */
export function timeShown(left) {
  if (!Number.isFinite(left)) return null;
  if (left >= 60) return { kind: "min", value: Math.min(9, Math.floor(left / 60)) };
  const value = Math.ceil(left); return value >= 5 && value <= 59 ? { kind: "sec", value } : null;
}
// The seconds are the game's own cooldown digits (cooldown-large: yellow, dark edge built in), set where the game sets them on its
// 32 x 32 icon: neighbours overlap by 2 px, the number is centred, its top at row 10.
const LARGE = pic("hud/fonts/cooldown-large.png"), GLYPHS = [[0, 10], [11, 8], [20, 9], [30, 9], [40, 10], [51, 10], [62, 10], [73, 10], [84, 10], [95, 10]];
const PAINTED = new Map();
/** Where each digit of value goes: [atlasX, width, x]. */
export function secondsLayout(value) {
  const g = [...String(value)].map((c) => GLYPHS[Number(c)]), total = g.reduce((a, [, w]) => a + w, 0) - 2 * (g.length - 1);
  let x = Math.floor((32 - total) / 2);
  return g.map(([ax, w]) => { const out = [ax, w, x]; x += w - 2; return out; });
}
/** The seconds on an icon at (x, y) of size s. */
export function drawSeconds(ctx, value, x, y, s) {
  let c = PAINTED.get(value);
  if (!c) {
    if (!ready(LARGE)) return;
    c = document.createElement("canvas"); c.width = c.height = 32; const g = c.getContext("2d");
    for (const [ax, w, at] of secondsLayout(value)) g.drawImage(LARGE, ax, 0, w, 13, at, 10, w, 13);
    PAINTED.set(value, c);
  }
  drawSprite(ctx, c, x, y, s, s);
}

/** An item picture fills its whole square, a skill icon is drawn for the slot: in the shadow slot an item is made smaller to fit. */
/** Where an item picture sits on the 32 x 32 slot: at its own size, centred on whole game pixels, as the game draws it. */
export const itemRect = (w, h) => ({ x: Math.floor((32 - w) / 2), y: Math.floor((32 - h) / 2), w, h });
/** Draws buffs [{ img, left, duration, item }] with the panel at (x, y); returns the layout. */
export function drawBuffsRow(ctx, x, y, w, buffs, s, { panel = true, skin = "panel", plate = true, gap = undefined, pad = undefined, boxX = 0, boxY = 0, boxes = true, corners = "round", frame = true, outline = true, unit = undefined } = {}) {
  const L = layoutBuffsRow(buffs.length, w, s, gap, pad, boxX, boxY), u = s / 32, line = unit ?? u, pv = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false;
  // the very same backdrop as the panel above it, so every background, frame, outline and corner choice looks alike; None draws nothing
  if (panel && skin !== "off") drawBackdrop(ctx, { x, y, w, h: L.h }, { gradient: skin, corners, frame, outline }, line);   // line = one game pixel as the panel draws it, so rims and strips are as thin here as there
  buffs.forEach((b, i) => {
    const sl = L.slots[i], bx = x + sl.x, by = y + sl.y;
    if (boxes) paintOps(ctx, cornered(plateOps(skin, { x: bx - boxX, y: by - boxY, w: s + 2 * boxX, h: s + 2 * boxY }, line), corners));   // the background's section frame, one per buff
    const k = shadeIndex(b.left, b.duration), layer = plate ? slotLayer(b, k) : null;
    if (layer) { const a = ctx.globalAlpha; ctx.globalAlpha = a * SLOT_ALPHA; drawSprite(ctx, layer, bx, by, s, s); ctx.globalAlpha = a; }
    else {
      if (plate && ready(SLOT)) drawSprite(ctx, SLOT, bx, by, s, s);
      if (b.img?.complete && b.img.naturalWidth) {
        const nw = b.img.naturalWidth, nh = b.img.naturalHeight;
        if (b.item && nw <= 32 && nh <= 32) { const r = itemRect(nw, nh); drawSprite(ctx, b.img, bx + r.x * u, by + r.y * u, r.w * u, r.h * u); } else drawSprite(ctx, b.img, bx, by, s, s);
      }
      if (plate && k != null && ready(SHADES[k])) drawSprite(ctx, SHADES[k], bx, by, s, s);
    }
    const t = timeShown(b.left); if (!t) return;
    if (t.kind === "sec") drawSeconds(ctx, t.value, bx, by, s);
    else if (ready(MINUTES[t.value])) drawSprite(ctx, MINUTES[t.value], bx + u, by + s - (MINUTES[t.value].naturalHeight + 1) * u, MINUTES[t.value].naturalWidth * u, MINUTES[t.value].naturalHeight * u);
  });
  ctx.imageSmoothingEnabled = pv; return L;
}
