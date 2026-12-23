// The bottom status bar's own digits (mainbar-exp: 0-9 [ ] / % . , with their dark edge built in), drawn pixel for pixel. A colour
// multiplies the white ink and leaves the edge dark. MWatch mirrors this in GameFonts (VitalsSprites.cs).
import { drawPixels } from "./overlay-pixel.mjs";

const NAME = "mainbar-exp";
let FONT = null;
if (typeof fetch === "function" && typeof Image === "function") fetch("/data/game/vitals-fonts.json").then((r) => r.json()).then((j) => {
  const f = j.fonts[NAME]; f.img = Object.assign(new Image(), { src: f.atlas }); f.by = new Map(f.glyphs.map((g) => [g.ch, g])); FONT = f;
}).catch(() => {});
const ready = () => !!FONT?.img.complete && FONT.img.naturalWidth > 0;

const SHEETS = new Map();
/** The atlas in one colour; edge false keeps only the ink. */
function sheet(color, edge) {
  const key = color + edge; let c = SHEETS.get(key); if (c) return c;
  c = document.createElement("canvas"); c.width = FONT.img.naturalWidth; c.height = FONT.img.naturalHeight; const x = c.getContext("2d");
  x.drawImage(FONT.img, 0, 0);
  if (!edge) { const d = x.getImageData(0, 0, c.width, c.height); for (let i = 0; i < d.data.length; i += 4) if (0.3 * d.data[i] + 0.59 * d.data[i + 1] + 0.11 * d.data[i + 2] < 140) d.data[i + 3] = 0; x.putImageData(d, 0, 0); }
  x.globalCompositeOperation = "multiply"; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
  x.globalCompositeOperation = "destination-in"; x.drawImage(FONT.img, 0, 0);
  if (!edge) { const d = x.getImageData(0, 0, c.width, c.height); for (let i = 0; i < d.data.length; i += 4) if (d.data[i] + d.data[i + 1] + d.data[i + 2] < 60) d.data[i + 3] = 0; x.putImageData(d, 0, 0); }
  SHEETS.set(key, c); return c;
}

/** Width at scale 1: neighbouring digits share one edge pixel, as in the game. */
export function barWidth(text, track = 0) {
  let w = 0, n = 0; for (const ch of text) { const g = FONT?.by.get(ch); if (!g) continue; w += g.w - 1; n++; }
  return n ? w + 1 + (n - 1) * track : 0;
}

/** Draws text with the top of its digits at y, game pixels scaled by k. colourOf(ch) gives each sign's colour. Returns the width. */
export function drawBarText(ctx, text, x, y, k, colourOf, { track = 0, edge = true } = {}) {
  if (!ready()) return 0;
  let at = x;
  for (const ch of text) {
    const g = FONT.by.get(ch); if (!g) continue;
    drawPixels(ctx, sheet(colourOf(ch), edge), g.atlasX, 0, g.w, g.h, at, y + ((g.oy || 0) - 1) * k, g.w * k, g.h * k);
    at += (g.w - 1 + track) * k;
  }
  return barWidth(text, track) * k;
}
