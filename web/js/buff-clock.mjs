// The countdown of a buff, steadied. The digits on a fading icon are misread now and then (a 5 for a 4, a stale number), so one look is
// never believed against the clock: a reading that fits keeps the clock, one that does not has to hold up for a while, moving with time. Pure.

const KEEP = 2;          // seconds a reading may differ from the clock and still fit
const HOLD_MS = 2500;    // how long a differing reading must agree with itself before it replaces the clock
const SEEN_MS = 100;     // how long after the game changes its number the change is usually seen
export const GRACE_MS = 1500, LAST_SECONDS = 15;

const range = (r) => (r?.secs != null ? [r.secs, r.secs] : r?.mins != null ? [r.mins * 60, r.mins * 60 + 59] : null);
/** Seconds left on the clock, or null while nothing has been read. */
export const clockLeft = (clock, now) => (clock?.endAt ? Math.max(0, (clock.endAt - now) / 1000) : null);

/** One look. reading = { secs } | { mins } | null; duration = the buff's full length (a longer reading is impossible). Returns the new clock. */
export function clockStep(clock, reading, duration, now) {
  const c = clock ?? { endAt: 0, pend: null }, r = range(reading), before = c.mins ?? null, mins = reading?.mins ?? null, was = c.secs ?? null, secs = reading?.secs ?? null;
  // the seconds just stepped down by one and agree with the clock: that is the exact moment, so the clock is set from it
  if (secs != null && was === secs + 1 && c.endAt && Math.abs((c.endAt - now) / 1000 - secs) <= KEEP) return { endAt: now + secs * 1000 - SEEN_MS, pend: null, secs };
  // the minute number just stepped down: exactly that many minutes and 59 s are left
  if (mins != null && before === mins + 1) return { endAt: now + (mins * 60 + 59) * 1000, pend: null, mins };
  const out = step(c, r, reading, duration, now);
  return mins != null ? { ...out, mins } : secs != null ? { ...out, secs } : out;
}
function step(c, r, reading, duration, now) {
  if (!r || (duration && r[0] > duration + KEEP)) return c;
  const [lo, hi] = r, exact = lo === hi, read = exact ? lo : Math.min(duration || hi, lo + 30);
  if (!c.endAt) return { endAt: now + read * 1000, pend: null };
  const left = (c.endAt - now) / 1000;
  // it fits: the clock stays, nudged only downwards (a stuck digit reads high; a countdown never gains time)
  if (left >= lo - KEEP && left <= hi + KEEP) return { endAt: exact && left - lo > 0.6 ? c.endAt - (c.endAt - now - lo * 1000) / 4 : c.endAt, pend: null };
  // a differing reading: the number must keep fitting the same end time (seconds count down), or the same minute must stay
  const end = now + read * 1000, p = c.pend, same = p && (exact ? p.exact && Math.abs(end - p.end) <= 1200 : !p.exact && p.lo === lo);
  if (!same) return { endAt: c.endAt, pend: { end, since: now, exact, lo } };
  return now - p.since >= HOLD_MS ? { endAt: exact ? end : now + read * 1000, pend: null } : c;
}

/** How long a buff that was up may be unseen before it counts as gone. In its last seconds the icon blinks and greys; with more time
 *  left one missed look is nearly always the reader's, so it has to stay away for MID_MS before the alert. */
export const MID_MS = 1000;
export const goneAfter = (left) => (left == null ? MID_MS : left <= LAST_SECONDS ? GRACE_MS : MID_MS);   // no clock read: one bad look is never enough
/** The time as the status line says it. */
export const sayLeft = (left) => (left < 60 ? `~${Math.max(1, Math.round(left))} s` : `~${Math.floor(left / 60)} min`);
