// Who puts alerts out: either this browser (sound and pop out) or MWatch (game overlay and sound), never both.
// MWatch connected to the hub = MWatch. The page still decides when and what; in "app" mode it sends the sound to MWatch.
let owner = "browser";
const subs = new Set();

export const ownerFor = (apps) => (Number(apps) > 0 ? "app" : "browser");
export const appOwns = () => owner === "app";
export const onOwner = (fn) => { subs.add(fn); fn(owner); return () => subs.delete(fn); };
export function setApps(apps) {
  const next = ownerFor(apps);
  if (next !== owner) { owner = next; for (const f of subs) f(owner); }
}
/** A sound for MWatch: { notes: [[hz, atSeconds, seconds]] } or { say, pitch, rate, voice }. A failed post only means a missed sound. */
export function sendToApp(sound) {
  fetch("/api/mwatch/play", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sound) }).catch(() => {});
}
/** How long a spoken line takes, roughly: the page waits this long before it repeats a line MWatch says. */
export const speechMs = (text, rate = 1) => Math.round((600 + String(text).length * 75) / Math.max(0.5, Number(rate) || 1));
