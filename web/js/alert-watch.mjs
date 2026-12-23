// Which overlay alerts are on, for browser-only use (MWatch does the same itself). Pure: the trigger rules come from formulas/overlay-triggers.mjs.
import { evaluate } from "../../formulas/overlay-triggers.mjs";

/** The page's reading ({ hp: { cur, max }, mp, exp: { pct } }) in the shape the triggers read. */
export function readingsOf(r = {}, perHour = null) {
  const gauge = (g) => (g && g.max > 0 ? { pct: (g.cur / g.max) * 100 } : null);
  return { hp: gauge(r.hp), mp: gauge(r.mp), exp: r.exp ? { pct: Number(r.exp.pct), perHour } : null };
}
/**
 * One step over the HP, MP and EXP alerts of a document. `memory` is kept by the caller. Returns the ids that are on and whether to chime now
 * (an alert with sound appeared, or its repeat time passed). Buff alerts are left to the buff reader, which has its own sounds.
 * @param {any[]} elements @param {any} readings @param {number} now @param {Map<string, any>} memory
 */
export function stepAlerts(elements, readings, now, memory) {
  const on = [];
  let chime = false;
  for (const el of elements) {
    if (el.kind !== "alert" || el.on === false || (el.trigger?.source ?? "buff") === "buff") continue;
    const m = memory.get(el.id) ?? { state: null, was: false, chimed: 0 };
    const res = evaluate(el, readings, now, m.state);
    if (res.active) {
      on.push(el.id);
      const every = el.repeat?.everyMs ?? 0;
      if (el.repeat?.sound && (!m.was || (every > 0 && now - m.chimed >= every))) { chime = true; m.chimed = now; }
    }
    memory.set(el.id, { state: res.state, was: res.active, chimed: m.chimed });
  }
  return { on, chime };
}
