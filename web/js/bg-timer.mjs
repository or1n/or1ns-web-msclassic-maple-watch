// Chrome slows timers in background tabs to about once a second or a minute, which stalled watching, recording and repeating alerts.
// A worker's timer is not slowed, so it drives them.
import { workerUrl } from "../../../../../shared/js/worker-url.mjs";

export const bgTimer = (() => {
  let w;
  try { w = new Worker(workerUrl("/maple-watch/tick-worker.js")); }
  catch (e) {
    // no worker (blocked or unsupported): fall back to plain timers so the rest of the page still starts
    if (typeof window !== "undefined") console.error("Background timer worker not started:", e);
    return { every(fn, ms) { return /** @type {any} */ (setInterval(fn, ms)); }, stop(id) { if (id) clearInterval(id); } };
  }
  const fns = {}; let n = 0; w.onmessage = (e) => fns[e.data]?.();
  return { every(fn, ms) { const id = ++n; fns[id] = fn; w.postMessage({ id, ms }); return id; }, stop(id) { if (id) { w.postMessage({ id, stop: true }); delete fns[id]; } } };
})();
