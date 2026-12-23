// The width the shared window has to be shrunk to so the game's interface is its original size. It depends on the game's UI size
// (Default stretches it with the screen, Ideal draws it 2x), so it is worked out once, remembered for that window size and used by
// every reader of numbers and the map. Buffs are matched at full size and tell the scale: their icon is 32 px in the game.
export const BASE_WIDTH = 1366;
const KEY = "msc.mwatch.uiwidth.v1", ICON_KEY = "msc.mwatch.iconPx.v1";
const store = () => (typeof localStorage === "object" ? localStorage : null);

/** The remembered width for a window vw wide, or null. */
export function knownWidth(vw, s = store()) {
  try { const k = JSON.parse(s?.getItem(KEY) || "null"); return k && k.vw === vw && k.w > 0 ? k.w : null; } catch { return null; }
}
export function rememberWidth(vw, w, s = store()) { try { s?.setItem(KEY, JSON.stringify({ vw, w })); } catch { /* worked out again next time */ } }
/** The width the learned buff icon size points at, or null. */
export function iconWidth(vw, s = store()) {
  let px = 0; try { px = Number(s?.getItem(ICON_KEY)) || 0; } catch { /* none */ }
  return px >= 30 ? Math.round(vw / (px / 32)) : null;
}
/** The candidate widths, the most likely first: the remembered one, else those nearest to what the buff icons say. */
export function orderWidths(widths, known, fromIcon) {
  const near = fromIcon ? [...widths].sort((a, b) => Math.abs(a - fromIcon) - Math.abs(b - fromIcon)) : widths;
  return known ? [known, ...near.filter((w) => w !== known)] : near;
}
