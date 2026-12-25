// Which profile MWatch follows. MWatch sends no profile, so "no profile" means: the one the Maple Watch page used last.
// In memory only: after a hub restart it is "default" until a page loads or counts again.
const QUIET_MS = 10_000;
const state = new WeakMap(), NO_DB = {};   // db -> { profile, at }

/** @param {object} db */
export const activeProfile = (db) => state.get(db || NO_DB)?.profile ?? "default";

/**
 * A page used `profile`. A passive use (the once-a-second EXP ticks) only takes over when the current profile has been quiet,
 * so two open pages do not flip it back and forth; a load or a click takes over at once.
 * @param {object} db @param {string} profile @param {number} now @param {{ passive?: boolean }} [o]
 * @returns {boolean} true when the followed profile changed
 */
export function notePage(db, profile, now, { passive = false } = {}) {
  const cur = state.get(db || NO_DB);
  if (cur && cur.profile !== profile && passive && now - cur.at < QUIET_MS) return false;
  state.set(db || NO_DB, { profile, at: now });
  return profile !== (cur?.profile ?? "default");
}
