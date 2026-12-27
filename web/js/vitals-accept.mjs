// Which reading of HP, MP and EXP is believed, so one bad read does not flash on screen. Pure.
// HP and MP: a changed maximum (level-up, gear) counts only after two identical reads. EXP: only what the tracker neither rejected nor holds back.

/** state: { hp, mp } pending maxima, kept by the caller. Returns the value to show, or null to keep the old one. */
export function acceptBar(state, key, value, shown) {
  if (!value || !(value.max > 0) || value.cur > value.max) return null;
  if (!shown || value.max === shown.max) { state[key] = null; return value; }
  if (state[key] === value.max) { state[key] = null; return value; }
  state[key] = value.max;
  return null;
}
/** A rule whose low HP or MP the profile's own alert already shows (cfg = { hp: { on, below }, mp }) is not shown twice; its key press still happens. */
export const covered = (alert, cfg) => alert.mode === "pct" && !!cfg?.[alert.area]?.on && cfg[alert.area].below >= alert.below;
/** @returns {any[]}
 * Areas set with the removed "Where to read" card (raw stored JSON, fractions) as percent boxes for the watch areas that are still automatic. */
export function oldAreas(raw, areas) {
  let a; try { a = JSON.parse(raw); } catch { return []; }
  const pc = (v) => Math.round(v * 1000) / 10;
  return ["vitals", "exp"].flatMap((k) => { const r = a?.[k]; return r && r.w > 0.01 && r.h > 0.01 && areas[k]?.mode !== "pinned" ? [[k, { x: pc(r.x), y: pc(r.y), w: pc(r.w), h: pc(r.h), mode: "pinned" }]] : []; });
}
/** kind: what the EXP tracker took the reading as. */
export const acceptExp = (kind) => kind !== "rejected" && kind !== "waiting";
