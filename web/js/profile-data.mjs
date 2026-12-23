// What a saved profile holds for each tab of Maple Watch, and how it goes back. Pure, no DOM.

const clone = (v) => structuredClone(v);
/** The elements of one kind ("alert" or "panel") with the groups they sit in. */
export function takeElements(doc, kind) {
  const elements = doc.elements.filter((e) => e.kind === kind), used = new Set(elements.map((e) => e.group));
  return clone({ elements, groups: doc.groups.filter((g) => used.has(g.id)) });
}
/** Puts saved elements in place of the document's elements of that kind (in a store.mutate draft). */
export function putElements(doc, kind, saved) {
  if (!Array.isArray(saved?.elements)) return;
  doc.elements = [...doc.elements.filter((e) => e.kind !== kind), ...clone(saved.elements)];
  for (const g of clone(saved.groups ?? [])) { const i = doc.groups.findIndex((x) => x.id === g.id); if (i >= 0) doc.groups[i] = g; else doc.groups.push(g); }
}

const LIVE = /^(live|session)/, BIG = 4000;
/** A buff's own settings: not what was learned from the screen (pictures and live readings stay where they are). */
export const buffSettings = (buff) => Object.fromEntries(Object.entries(buff).filter(([k, v]) => !LIVE.test(k) && v !== undefined && (JSON.stringify(v) ?? "").length < BIG));
/** The saved buff list, each laid over the current buff of the same name so learned pictures survive. */
export function mergeBuffs(current, saved) {
  if (!Array.isArray(saved)) return current;
  return saved.map((s) => ({ ...(current.find((c) => c.name === s.name) ?? {}), ...clone(s) }));
}
