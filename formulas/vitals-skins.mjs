// Backgrounds (skins) and extra bar styles of the Vitals panel, drawn after MapleStory UI parts: window headers, the minimap frame, wooden shop
// frames, book pages, notice bars, party and boss gauges, glossy buttons. Pure, no I/O. MWatch Core/VitalsSkins.cs has the same tables and
// maths, checked against vitals-skin-vectors.json on both sides. Colours of a bar op are 0xAARRGGBB numbers.

/** stops = top to bottom; rim null = the grey gradient rim of the game's status bar; light = needs dark ink; studs (in ink), top and foot strips are decoOps; plate = the frame drawn behind each
 * section (a gauge block, a detail cell, the map row); labelBox = the colour behind each name; spine = the line between detail columns. */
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
  inventory: { stops: ["#f7f8fa","#eef0f3","#e6e9ee"], rim: "#ffffff", outline: "#5b7799", light: true, plate: { edge: "#c9c5b8", fill: "#e4e1d8", hi: "#d2cec2", lo: "#f4f2ec", r: 3 }, foot: "#9db0c8" },
  equip: { stops: ["#fbfcfe","#f0f3f8","#e6ebf2"], rim: "#ffffff", outline: "#5b7799", light: true, plate: { edge: "#a9c0da", fill: "#ffffff", hi: "#ffffff", lo: "#d3e0ee", r: 3 }, top: "#b0282e", foot: "#9db0c8" },
  stats: { stops: ["#ffffff","#f7f7f4","#eeeee8"], rim: "#ffffff", outline: "#5b7799", light: true, plate: { edge: "#d3d0c4", fill: "#e4e2d8", hi: "#eeece4", lo: "#d3d0c4", r: 2 }, labelBox: "#4f7fb5", foot: "#9db0c8" },
  options: { stops: ["#fbfbfc","#f1f2f4","#e7e9ee"], rim: "#ffffff", outline: "#6b7f9e", light: true, plate: { edge: "#d6d3c8", fill: "#e6e4da", hi: "#f0eee6", lo: "#d6d3c8", r: 2 }, labelBox: "#cc4f84", top: "#cc4f84", foot: "#9db0c8" },
  keyboard: { stops: ["#1c1c1e","#121214","#0a0a0b"], rim: "#8a8a8a", outline: "#000000", light: false, plate: { edge: "#000000", fill: "#3a3a40", hi: "#62626a", lo: "#202024", r: 4 } },
  shop: { stops: ["#1f4680","#1a3a6b","#132c54"], rim: "#cfd8e8", outline: "#0a1730", light: false, top: "#e0b53c", foot: "#e0b53c" },
  notice: { stops: ["#4f93c4","#3f82b4","#346f9c"], rim: "#ffffff", outline: "#23516f", light: false, foot: "#d8dde2" },
  special: { stops: ["#9b76d2","#8a64c4","#7450ac"], rim: "#d9ccf2", outline: "#3f2a68", light: false },
  beauty: { stops: ["#f7e3cc","#f3dcc4","#ecd0b4"], rim: "#fff1e2", outline: "#c9763a", light: true, plate: { edge: "#d9a877", fill: "#f9ead9", hi: "#ffffff", lo: "#e8cbac", r: 4 } },
  scroll: { stops: ["#f6dfa8","#edc983","#e0b25f"], rim: "#a86a25", outline: "#5a3312", light: true, pattern: "studs", ink: "#1b3fa8" },
  book: { stops: ["#fdf8e8","#f7efd8","#ecdfbd"], rim: "#c79a4a", outline: "#5a3312", light: true, plate: { edge: "#e2d2a4", fill: "#fffdf2", hi: "#fffdf2", lo: "#e6d5a8", r: 1 }, spine: "#c2a86a" },
  sticky: { stops: ["#fff3a8","#ffe98a","#f7da62"], rim: "#c98a1e", outline: "#6e4a0c", light: true },
  tooltip: { stops: ["#e2e2e4","#d3d3d6","#c6c6ca"], rim: "#ffffff", outline: "#77777d", light: true },
  wooden: { stops: ["#c98a45","#a86a2e","#874f1c"], rim: "#f0c27e", outline: "#3d2008", light: false, plate: { edge: "#3d2008", fill: "#9a5e28", hi: "#d99a55", lo: "#6e3e12", r: 2 } },
};
/** The skin of a background choice; "off" and unknown values use the dark panel. */
export const skinOf = (gradient) => SKINS[gradient] ?? SKINS.panel;
const argb = (hex, a = 255) => (((a << 24) >>> 0) + parseInt(hex.slice(1), 16)) >>> 0;

/** The decorations of a skin inside rect r (the rim stays clear), unit k: bar ops like barOps, drawn over the background gradient. */
export function decoOps(gradient, r, k) {
  const skin = SKINS[gradient], out = []; if (!skin || gradient === "off") return out;
  const x0 = r.x + 2 * k, y0 = r.y + 2 * k, x1 = r.x + r.w - 2 * k, y1 = r.y + r.h - 2 * k;
  const add = (colour, x, y, w, h, rad = 0) => { const cw = Math.min(w, x1 - x), ch = Math.min(h, y1 - y); if (cw > 0 && ch > 0) out.push([colour, x, y, cw, ch, rad]); };
  if (skin.pattern === "studs") for (const x of [x0 + k, x1 - 5 * k]) for (const y of [y0 + k, y1 - 5 * k]) add(argb(skin.ink), x, y, 4 * k, 4 * k, 2 * k);
  if (skin.top) add(argb(skin.top), x0, y0, x1 - x0, 2 * k);
  if (skin.foot) add(argb(skin.foot), x0, y1 - 3 * k, x1 - x0, 3 * k);
  return out;
}

/** The same ops with square corners when the look asks for them (the choice holds for every background). */
export const cornered = (ops, corners) => (corners === "square" ? ops.map((o) => [o[0], o[1], o[2], o[3], o[4], 0]) : ops);

/** The frame behind one section, following its rect (so it moves and grows with the layout); [] for skins without one. */
export function plateOps(gradient, r, k) {
  const p = SKINS[gradient]?.plate, out = []; if (!p || gradient === "off" || !(r.w > 4 * k && r.h > 3 * k)) return out;
  out.push([argb(p.edge), r.x, r.y, r.w, r.h, p.r * k], [argb(p.fill), r.x + k, r.y + k, r.w - 2 * k, r.h - 2 * k, Math.max(0, p.r - 1) * k]);
  out.push([argb(p.hi), r.x + 2 * k, r.y + k, r.w - 4 * k, k, 0], [argb(p.lo), r.x + 2 * k, r.y + r.h - 2 * k, r.w - 4 * k, k, 0]);
  return out;
}
/** The box behind a name (stat and option windows): r = the name picture's rect. */
export function labelOps(gradient, r, k) {
  const c = SKINS[gradient]?.labelBox;
  return c && gradient !== "off" ? [[argb(c), r.x - 2 * k, r.y, r.w + 4 * k, r.h, 2 * k]] : [];
}
/** One line in each gap between detail columns (an open book); cells = [{x, y, w, h}]. */
export function spineOps(gradient, cells, k) {
  const c = SKINS[gradient]?.spine, out = []; if (!c) return out;
  const cols = [...new Set(cells.map((q) => q.x))].sort((a, b) => a - b);
  for (let i = 1; i < cols.length; i++) {
    const left = cells.filter((q) => q.x === cols[i - 1]), mid = (left[0].x + left[0].w + cols[i]) / 2;
    const y0 = Math.min(...left.map((q) => q.y)), y1 = Math.max(...left.map((q) => q.y + q.h));
    out.push([argb(c), mid - k / 2, y0, k, y1 - y0, 0]);
  }
  return out;
}

/** The bar styles drawn from ops (game, maple and plain have their own code in overlay-bar.mjs). */
export const OP_STYLES = ["party", "boss", "gloss", "cells", "capsule", "slots", "scroll", "bevel", "neon", "stat", "knob"];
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
  else if (style === "slots") {
    const n = b.w >= 90 * s ? 10 : 5, cw = (b.w - (n - 1) * s) / n, amount = fr * n;
    for (let i = 0; i < n; i++) {
      const cx = b.x + i * (cw + s), part = Math.max(0, Math.min(1, amount - i));
      add(0xffffffff, cx, b.y, cw, b.h, 3 * s); add(0xff5a6a85, cx + s, b.y + s, cw - 2 * s, b.h - 2 * s, 2 * s); add(c, cx + s, b.y + s, (cw - 2 * s) * part, b.h - 2 * s, 2 * s); add(0x40ffffff, cx + 2 * s, b.y + 2 * s, (cw - 4 * s) * part, b.h / 4, s);
    }
  }
  else if (style === "scroll") { inset(0xff8a5a1e, 0, 2 * s); inset(0xfff3d9a0, 1, s); add(c, x, y, fw, h); add(0x59ffffff, x, y, fw, h / 4); for (const cx of [b.x, b.x + b.w - 3 * s]) { add(0xff1b3fa8, cx, b.y, 3 * s, b.h, s); add(0x80ffffff, cx + s, b.y + s, s, b.h / 3); } }
  else if (style === "bevel") { inset(0xff14161a, 0); inset(0xffc9ced6, 1); add(0xff8b929e, b.x + s, b.y + s, b.w - 2 * s, 2 * s); const bw = (b.w - 2 * s) * fr, bh = b.h - 2 * s; add(shade(c, 1.4), b.x + s, b.y + s, bw, bh); add(shade(c, 0.6), b.x + 3 * s, b.y + 3 * s, bw - 2 * s, bh - 2 * s); add(c, b.x + 3 * s, b.y + 3 * s, bw - 4 * s, bh - 4 * s); }
  else if (style === "neon") { inset(0xff07080d, 0, 4 * s); inset((c & 0x00ffffff) + 0x30000000, 2, 3 * s); const nw = (b.w - 4 * s) * fr; add((c & 0x00ffffff) + 0x60000000, b.x + s, b.y + 2 * s, nw + 2 * s * (fr > 0 ? 1 : 0), b.h - 4 * s, 3 * s); add(c, b.x + 2 * s, b.y + 4 * s, nw, b.h - 8 * s, 2 * s); add(0xb0ffffff, b.x + 3 * s, b.y + b.h / 2 - s / 2, nw - 2 * s, s); }
  else if (style === "stat") { inset(0xff9aa7b8, 0); inset(0xffe1dfd5, 1); const sw = (b.w - 2 * s) * fr; add(c, b.x + s, b.y + s, sw, b.h - 2 * s); add(shade(c, 0.7), b.x + s, b.y + b.h - 3 * s, sw, 2 * s); add(0x50ffffff, b.x + s, b.y + s, sw, 2 * s); }
  else if (style === "knob") { const th = Math.max(2 * s, b.h / 3), ty = b.y + (b.h - th) / 2; add(0xff14161a, b.x, ty - s, b.w, th + 2 * s, th); add(0xff4a515c, b.x + s, ty, b.w - 2 * s, th, th / 2); add(c, b.x + s, ty, (b.w - 2 * s) * fr, th, th / 2); const d = Math.min(b.h, b.w), kx = b.x + Math.max(0, Math.min(b.w - d, b.w * fr - d / 2)); add(0xffffffff, kx, b.y + (b.h - d) / 2, d, d, d / 2); add(c, kx + 3 * s, b.y + (b.h - d) / 2 + 3 * s, d - 6 * s, d - 6 * s, d / 2); }
  return out;
}
