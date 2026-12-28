// Small DOM-free steps of the buff reader: removing from a list with undo, clearing per-buff state, one flush at a time.
/** Removes item `at`; returns { gone, undo } (undo puts it back where it was). */
export function removeAt(list, at) {
  const [gone] = list.splice(at, 1);
  return { gone, undo: () => { list.splice(at, 0, gone); } };
}
/** Empties every map that is keyed by a buff's place in the list. */
export function clearMaps(...maps) { for (const m of maps) for (const k of Object.keys(m)) delete m[k]; }
/** Runs `fn` one call at a time; every call returns a promise that ends after its own run. */
export function serial(fn) {
  let last = Promise.resolve();
  return () => (last = last.then(fn, fn));
}
