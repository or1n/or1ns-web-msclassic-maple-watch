// An icon changes once a second but is looked at many times: while every pixel inside it is as it was, so is the answer.
// Matching it again against every picture of the buff, and reading its digits again, is what made a page with many buffs up crawl.
const MAX_AGE_MS = 1000, NOISE = 6;

/** The pixels inside the icon's outer ring (the ring lets the game behind show through). px: RGB values, nw pixels a row. */
function inner(x, y, w, px, nw) {
  const out = [], e = Math.max(1, Math.round(w * .1));
  for (let j = e; j < w - e; j++) for (let i = e; i < w - e; i++) { const q = ((y + j) * nw + x + i) * 3; out.push(px[q], px[q + 1], px[q + 2]); }
  return out;
}
export function createSettled() {
  const kept = {};
  return {
    /** Remember what was found at hit { x, y, k, s } and the digits read there (rd). */
    keep(i, hit, w, px, nw, rd, now = Date.now()) { kept[i] = { x: hit.x, y: hit.y, k: hit.k, s: hit.s, w, rd, at: now, seen: inner(hit.x, hit.y, w, px, nw) }; },
    /** The remembered answer while the icon at this place is unchanged, else null. */
    same(i, at, w, px, nw, nh, now = Date.now()) {
      const c = kept[i]; if (!c || c.x !== at.x || c.y !== at.y || c.w !== w || now - c.at > MAX_AGE_MS || at.x > nw - w || at.y > nh - w) return null;
      return inner(at.x, at.y, w, px, nw).every((v, k) => Math.abs(v - c.seen[k]) <= NOISE) ? { x: c.x, y: c.y, k: c.k, s: c.s, rd: c.rd, cached: true } : null;
    },
  };
}
