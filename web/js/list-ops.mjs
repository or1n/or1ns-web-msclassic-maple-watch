// Small DOM-free steps of the buff reader: removing from a list with undo, clearing per-buff state, dropping cached templates, limited loading.
/** Removes item `at`; returns { gone, undo } (undo puts it back where it was). */
export function removeAt(list, at) {
  const [gone] = list.splice(at, 1);
  return { gone, undo: () => { list.splice(at, 0, gone); } };
}
/** Empties every map that is keyed by a buff's place in the list. */
export function clearMaps(...maps) { for (const m of maps) for (const k of Object.keys(m)) delete m[k]; }
/** Forgets a buff's loaded frames and every scaled copy of them (keys "name@width"). */
export function dropTemplates(name, tpl, scaled) {
  delete tpl[name];
  for (const k of Object.keys(scaled)) if (k.slice(0, k.lastIndexOf("@")) === name) delete scaled[k];
}
/** fn over items, at most `n` at a time; results in the items' order. */
export async function mapLimited(items, n, fn) {
  const out = new Array(items.length);
  let next = 0;
  const worker = async () => { while (next < items.length) { const k = next++; out[k] = await fn(items[k], k); } };
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, worker));
  return out;
}
/** Runs `fn` one call at a time; every call returns a promise that ends after its own run. */
export function serial(fn) {
  let last = Promise.resolve();
  return () => (last = last.then(fn, fn));
}
