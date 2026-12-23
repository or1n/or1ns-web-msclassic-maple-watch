// Backgrounds (skins) and extra bar styles of the Vitals panel, drawn after MapleStory UI parts: window headers, the minimap frame, wooden shop
// frames, book pages, notice bars, party and boss gauges, glossy buttons. Pure, no I/O. MWatch Core/VitalsSkins.cs has the same tables and
// maths, checked against vitals-skin-vectors.json on both sides. Colours of a bar op are 0xAARRGGBB numbers.

/** stops = top to bottom; rim null = the grey gradient rim of the game's status bar; light = needs dark ink. */
export const SKINS = {
  panel: { stops: ["#53585c", "#383c3f", "#232628"], rim: null, outline: "#14161a", light: false },
  top: { stops: ["#000000", "#2a2d30", "#46494d"], rim: null, outline: "#14161a", light: false },
  white: { stops: ["#d8e0e4", "#eaf1f5", "#eaf1f5", "#dee6ec"], rim: "#ffffff", outline: "#6b7275", light: true },
  window: { stops: ["#5a92c6", "#3f78b0", "#2c5680"], rim: "#e6f2ff", outline: "#14324f", light: false },
  minimap: { stops: ["#45557e", "#2f3c61", "#222c4a"], rim: "#a9c0de", outline: "#101528", light: false },
  wood: { stops: ["#8a5a32", "#6a4022", "#4a2a14"], rim: "#d9a56a", outline: "#2a1608", light: false },
  parchment: { stops: ["#f6eed6", "#efe3c0", "#e3d2a6"], rim: "#fff8e6", outline: "#8a6a3a", light: true },
  lime: { stops: ["#6f9620", "#557812", "#3f5a0b"], rim: "#e3f58a", outline: "#263805", light: false },
  rose: { stops: ["#b84e76", "#93365a", "#6c2441"], rim: "#ffc9da", outline: "#3a0f20", light: false },
  dusk: { stops: ["#2a1830", "#170d1c", "#0a0610"], rim: "#b478d0", outline: "#000000", light: false },
};
/** The skin of a background choice; "off" and unknown values use the dark panel. */
export const skinOf = (gradient) => SKINS[gradient] ?? SKINS.panel;

/** The bar styles drawn from ops (game, maple and plain have their own code in overlay-bar.mjs). */
export const OP_STYLES = ["party", "boss", "gloss", "cells", "capsule"];
const FILL = { hp: 0xffe2483f, mp: 0xff3f7fe2, exp: 0xffe2c13f };
const shade = (c, k) => ((c & 0xff000000) | (Math.min(255, Math.floor(((c >>> 16) & 255) * k)) << 16) | (Math.min(255, Math.floor(((c >>> 8) & 255) * k)) << 8) | Math.min(255, Math.floor((c & 255) * k))) >>> 0;

/** The rectangles of one bar in box b at fraction f, unit s (one game pixel): [argb, x, y, w, h, radius], back to front. */
export function barOps(style, b, f, s, stat) {
  const c = FILL[stat] ?? FILL.hp, out = [], fr = Math.max(0, Math.min(1, Number.isFinite(f) ? f : 1));
  const add = (colour, x, y, w, h, r = 0) => { if (w > 0 && h > 0) out.push([colour >>> 0, x, y, w, h, r]); };
  const inset = (colour, n, r = 0) => add(colour, b.x + n * s, b.y + n * s, b.w - 2 * n * s, b.h - 2 * n * s, r);
  const x = b.x + 2 * s, y = b.y + 2 * s, w = Math.max(0, b.w - 4 * s), h = Math.max(0, b.h - 4 * s), fw = w * fr;
  if (style === "party") { inset(0xfff0f0f0, 0); inset(0xff101010, 1); inset(0xff2b2b2b, 2); add(c, x, y, fw, h); add(0x59ffffff, x, y, fw, h / 3); }
  else if (style === "boss") { inset(0xff9aa0a8, 0); inset(0xff0a0008, 1); add(shade(c, 1.35), x, y, fw, h / 3); add(c, x, y + h / 3, fw, h / 3); add(shade(c, 0.6), x, y + (2 * h) / 3, fw, h / 3); }
  else if (style === "gloss") { inset(0xff14161a, 0, 3 * s); inset(0xff2b2f33, 1, 2 * s); const g = b.h - 2 * s, gw = (b.w - 2 * s) * fr; add(c, b.x + s, b.y + s, gw, g, 2 * s); add(0x4dffffff, b.x + 2 * s, b.y + 2 * s, gw - 2 * s, g / 2 - s, s); add(0x40000000, b.x + 2 * s, b.y + b.h - 2 * s, gw - 2 * s, s); }
  else if (style === "capsule") { inset(0xffffffff, 0, b.h / 2); inset(0xffcfe4f5, 1, b.h / 2 - s); inset(0xff35566e, 2, b.h / 2 - 2 * s); const cw = fr > 0 ? Math.max(Math.min(h, w), fw) : 0; add(c, x, y, cw, h, h / 2); add(0x66ffffff, x + h / 4, y + s / 2, cw - h / 2, h / 4, h / 8); }
  else if (style === "cells") {
    inset(0xff101216, 0);
    const inner = b.w - 2 * s, n = inner >= 59 * s ? 20 : 10, cw = (inner - (n - 1) * s) / n, ch = b.h - 2 * s, amount = fr * n;
    for (let i = 0; i < n; i++) {
      const cx = b.x + s + i * (cw + s), part = Math.max(0, Math.min(1, amount - i));
      add(0xff2a2e33, cx, b.y + s, cw, ch); add(c, cx, b.y + s, cw * part, ch); add(0x40ffffff, cx, b.y + s, cw * part, ch / 4);
    }
  }
  return out;
}
