// Restoring presets from the hub's copy when this browser has no hotkeys (its storage was cleared), and saving to the browser's storage.
const hasKey = (p) => (p?.buffs || []).some((b) => b.hotkey);
/** Adds every hub preset (and its buffs) that this browser lacks; hotkeys set here are never overwritten.
 *  @param {any[]} local @param {any[]} hub @param {(h: any) => any} makeBuff @returns {{ added: number, keys: number, presets: number }} */
export function mergePresets(local, hub, makeBuff) {
  const out = { added: 0, keys: 0, presets: 0 };
  if (!(hub || []).some(hasKey) || local.some(hasKey)) return out;
  const used = new Set();
  hub.forEach((h, n) => {
    let p = local.find((x) => !used.has(x) && x.name === h.name) || (n === 0 && !used.has(local[0]) ? local[0] : null);
    if (!p) { p = { id: "p" + Date.now() + "-" + n, name: h.name || "Preset", level: "", job: "", buffs: [] }; local.push(p); out.presets++; }
    used.add(p);
    for (const hb of h.buffs || []) {
      const b = p.buffs.find((x) => x.name === hb.name);
      if (b) {
        if (hb.hotkey) { b.hotkey = hb.hotkey; out.keys++; }
        for (const k of ["countAt", "lvl", "durKey", "gameId", "duration"]) if (b[k] == null && hb[k] != null) b[k] = hb[k];
        continue;
      }
      p.buffs.push(makeBuff(hb)); out.added++; if (hb.hotkey) out.keys++;
    }
  });
  return out;
}
/** False when the storage refused (full or blocked). */
export function writeStore(storage, key, value) {
  try { storage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}
