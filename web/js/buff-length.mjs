// How long a buff lasts. The game's own length (a skill's table at its level, a potion's fixed time from the hub) always wins over
// what a recording or a watched cycle measured: a measurement can be cut short, the game's number cannot. Pure.

/** Seconds: table = the skill's seconds per level (or null). */
export function lengthOf(buff, table = null) {
  const fromLevel = table && buff?.lvl ? table[buff.lvl - 1] : 0;
  return fromLevel || buff?.known || buff?.liveDur || buff?.duration || 0;
}
/** True when the length is the game's, so nothing measured may replace it. */
export const isFixedLength = (buff, table = null) => !!((table && buff?.lvl && table[buff.lvl - 1]) || buff?.known);
/** Writes the game's length onto the buff (itemSeconds = the hub's time for a potion or food). Returns true when anything changed. */
export function applyGameLength(buff, table = null, itemSeconds = 0) {
  let changed = false;
  const set = (k, v) => { if (buff[k] !== v) { buff[k] = v; changed = true; } };
  if (itemSeconds > 0) set("known", itemSeconds);
  if (isFixedLength(buff, table)) { const secs = lengthOf(buff, table); set("duration", secs); if (buff.liveDur !== undefined && buff.liveDur !== secs) { delete buff.liveDur; changed = true; } }
  return changed;
}
