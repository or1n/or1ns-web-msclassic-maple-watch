// The extra fields of the vitals push (/api/vitals/state): the map the page read and the session state, so MWatch can use them in triggers. Pure.
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const num = (v, hi) => (v !== null && v !== "" && v !== undefined && Number.isFinite(Number(v)) ? Math.max(0, Math.min(hi, Number(v))) : null);
/** { name, confidence 0..1 } or null; the name is plain text (no control characters, at most 80). */
export function sanitizeMap(m) {
  if (!isObj(m)) return null;
  const name = String(m.name ?? "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 80);
  if (!name) return null;
  const c = num(m.confidence, 1);
  return { name, confidence: c == null ? null : Math.round(c * 1000) / 1000 };
}
/** { state: running|paused|stopped, startedAt (epoch ms) | null, elapsedMs } or null. */
export function sanitizeSession(s) {
  if (!isObj(s)) return null;
  const state = ["running", "paused", "stopped"].includes(s.state) ? s.state : "stopped";
  return { state, startedAt: num(s.startedAt, 1e14), elapsedMs: num(s.elapsedMs, 1e12) ?? 0 };
}

/** Two Maple Watch pages can be open at once. One owns the hub's state for as long as it shares and keeps posting (5 s); another page's
 *  post is dropped, so MWatch never flips between them. It takes over only when it reads something and the owner reads nothing.
 *  @param {{ sharing?: boolean, id?: string, at?: number, has?: boolean }} owner @param {{ id?: string, has?: boolean }} post */
export function otherPageIgnored(owner, post, now) {
  if (!owner.sharing || !owner.id || !post.id || owner.id === post.id || now - (owner.at || 0) >= 5000) return false;
  return !(post.has && !owner.has);
}
/** Whether a buff list shows any buff as running. */
export const anyBuffUp = (buffs) => Array.isArray(buffs) && buffs.some((b) => !/^(not up|off|page closed)/.test(String(b?.status ?? "not up")));
