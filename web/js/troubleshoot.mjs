// The "Troubleshooting pictures" switch (off unless ticked): only then are screen crops and buff traces sent to the hub and kept.
const KEY = "msc.mwatch.trouble";
export function troubleshooting(storage = globalThis.localStorage) { try { return storage.getItem(KEY) === "1"; } catch { return false; } }
export function setTroubleshooting(on, storage = globalThis.localStorage) { try { storage.setItem(KEY, on ? "1" : "0"); } catch { /* storage blocked: stays off */ } }
const box = globalThis.document?.getElementById("trouble");
if (box) { /** @type {HTMLInputElement} */ (box).checked = troubleshooting(); box.addEventListener("change", (e) => setTroubleshooting(/** @type {any} */ (e.target).checked)); }
