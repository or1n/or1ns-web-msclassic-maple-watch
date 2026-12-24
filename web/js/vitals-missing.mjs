// Which of HP, MP and EXP has no place found yet, and how a later scan adds to the places already found. Pure.
export const RESCAN_MS = 5000;
// A search of the whole bar is the expensive step: after this many in a row found nothing it slows down and the page says what to do.
export const GIVE_UP = 10;
export const searchEvery = (empty) => (empty < GIVE_UP ? 1500 : 15000);
/** Widths to shrink a window of width vw to before reading: the game's 1366 first, then the usual interface sizes (2x, 1.5x, 3x, 1x). */
export const readWidths = (vw) => [...new Set([1366, vw / 2, vw / 1.5, vw / 3, vw].map(Math.round).filter((w) => w >= 1000 && w <= vw))].concat(vw < 1000 ? [vw] : []);
/** A search that found no status bar (one area or both): counted, so the next one tries another width. True when it is time to give up. */
export function emptySearch(S) { if (S.areas.vitals || S.areas.exp) S.pinFails++; S.status = "Looking for the status bar…"; return ++S.empty === GIVE_UP; }
/** The chosen areas gave only part of the bar (they were placed for another interface size): counted, so the whole bar gets searched. */
export function partSearch(S) { if ((S.areas.vitals || S.areas.exp) && S.boxes && missingKeys(S.boxes).length) S.pinFails++; }
const KEYS = ["hp", "mp", "exp"];
/** @param {Record<string, any> | null} boxes @returns {string[]} */
export const missingKeys = (boxes) => KEYS.filter((k) => !boxes?.[k]);
/** A new find replaces the old place; a part the scan did not find keeps the place it had. */
export function mergeBoxes(old, found) {
  const out = { ...(old || {}) };
  for (const k of KEYS) if (found?.[k]) out[k] = found[k];
  return out;
}
