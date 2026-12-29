// Templates and list operations for overlay elements (v4, formulas/overlay-v4.mjs). Pure: every template is complete and normalizes to a valid element.
// "Add" menus offer presets only (docs/overlay-ux-msclassic-maple-watch.md sections 5 and 11): nobody starts from an empty element.
import { normalizeElement, V4_MAX_ELEMENTS } from "../../formulas/overlay-v4.mjs";

const ICON = { on: true, size: 6, border: "none", opacity: 1, at: "middle-center" };
const KEY = { on: true, size: 45, match: false, style: "keycap", color: "#ffffff", at: "bottom-right" };
const TEXT = (str, at = "bottom-center") => ({ on: true, str, font: "system", size: 3.2, color: "#ffffff", weight: 700, edge: "outline", edgeColor: "#000000", at });
const PULSE = { anim: { start: { kind: "pop", ms: 200 }, main: { kind: "pulse", speed: 1.5, intensity: 40 }, finish: { kind: "fade", ms: 200 } }, glow: { on: true, color: "#ffd84a", strength: 40 } };
const BAR = (stat) => ({ on: true, stat, style: "game", w: "auto", h: "auto", showPercent: true, showValues: true, backdrop: "game" });
const alert = (name, trigger, parts, at = { anchor: "middle-center", dx: 0, dy: -12 }) => ({ name, kind: "alert", group: "alerts", trigger, parts, place: at, fx: PULSE, repeat: { everyMs: 2000, sound: true, volume: 80 } });
// Two stages: a warning appears once and stays still and silent; danger pops, glows red and chimes until it is over.
const STILL = { anim: { start: PULSE.anim.start, main: { kind: "none", speed: 1, intensity: 50 }, finish: PULSE.anim.finish }, glow: { on: false, color: "#ffd84a", strength: 40 } };
const warn = (...a) => ({ ...alert(...a), fx: STILL, repeat: { everyMs: 0, sound: false, volume: 80 } });
const danger = (...a) => ({ ...alert(...a), fx: { ...STILL, glow: { on: true, color: "#ff3b30", strength: 70 } }, repeat: { everyMs: 1500, sound: true, volume: 80 } });
const panel = (name, content, parts, extra = {}) => ({ name, kind: "panel", group: "vitals", content, parts, place: { anchor: "bottom-center", dx: 0, dy: 0 }, ...extra });

/** key -> { label, hint, tab ("alerts" | "vitals"), make() } */
export const TEMPLATES = {
  vitals: { tab: "vitals", label: "Vitals panel", hint: "One panel: tick HP, MP, EXP, details, map and buffs", make: () => ({ ...panel("Vitals", "bars", { bar: BAR("hp"), text: { ...TEXT("", "middle-center"), size: 2.6 }, icon: { ...ICON, size: 3.2 } }), show: { hp: true, mp: true, exp: true, details: false, map: false, buffs: false }, details: ["perhour", "ttl"], buffsAttach: "above", order: "bars-first" }) },
  "buff-ends": { tab: "alerts", label: "Buff ends", hint: "Icon, key and name when a buff runs out", make: () => alert("Buff ends", { source: "buff", when: "ends", buffId: "any", secs: 0 }, { icon: ICON, key: KEY, text: TEXT("{buff}") }) },
  "hp-low": { tab: "alerts", label: "HP low", hint: "Shows below a percent of HP", make: () => warn("HP low", { source: "hp", when: "below", pct: 30, hyst: 2 }, { icon: ICON, key: KEY, text: TEXT("Low HP") }, { anchor: "middle-center", dx: 0, dy: -4 }) },
  "mp-low": { tab: "alerts", label: "MP low", hint: "Shows below a percent of MP", make: () => warn("MP low", { source: "mp", when: "below", pct: 20, hyst: 2 }, { icon: ICON, key: KEY, text: TEXT("Low MP") }, { anchor: "middle-center", dx: 0, dy: 4 }) },
  "hp-danger": { tab: "alerts", label: "HP danger", hint: "Red glow and a chime below a lower percent of HP", make: () => danger("HP danger", { source: "hp", when: "below", pct: 15, hyst: 2 }, { icon: { ...ICON, size: 9 }, key: KEY, text: TEXT("HP danger") }, { anchor: "middle-center", dx: 0, dy: -10 }) },
  "mp-danger": { tab: "alerts", label: "MP danger", hint: "Red glow and a chime below a lower percent of MP", make: () => danger("MP danger", { source: "mp", when: "below", pct: 8, hyst: 2 }, { icon: { ...ICON, size: 9 }, key: KEY, text: TEXT("MP danger") }, { anchor: "middle-center", dx: 0, dy: 10 }) },
  clock: { tab: "alerts", label: "Current time", hint: "A clock over the game", make: () => ({ name: "Current time", kind: "clock", group: "alerts", clock: { source: "local", hour12: false, seconds: false, format: "time", pattern: "HH:mm" }, parts: { icon: { ...ICON, on: false }, text: TEXT("22:48", "middle-center") }, place: { anchor: "top-center", dx: 0, dy: 2 } }) },
  "exp-cover": { tab: "alerts", label: "EXP cover", hint: "Hide the EXP on the game screen", make: () => ({ name: "EXP cover", kind: "cover", group: "alerts", cover: { bar: true, number: true, percent: true, fill: "template", template: "empty" }, parts: { icon: { ...ICON, on: false }, text: TEXT("No peeking", "middle-center") }, place: { anchor: "bottom-center", dx: 0, dy: 0 } }) },
  "exp-counter-cover": { tab: "alerts", label: "EXP counter cover", hint: "Hide only the EXP number and percentage, with its own template", make: () => ({ name: "EXP counter cover", kind: "cover", group: "alerts", cover: { bar: false, number: true, percent: true, fill: "template", template: "empty" }, parts: { icon: { ...ICON, on: false }, text: TEXT("No peeking", "middle-center") }, place: { anchor: "bottom-center", dx: 0, dy: 0 } }) },
  "exp-gauge-cover": { tab: "alerts", label: "EXP gauge cover", hint: "Hide only the EXP bar, with its own template", make: () => ({ name: "EXP gauge cover", kind: "cover", group: "alerts", cover: { bar: true, number: false, percent: false, fill: "template", template: "empty" }, parts: { icon: { ...ICON, on: false }, text: { ...TEXT("", "middle-center"), on: false } }, place: { anchor: "bottom-center", dx: 0, dy: 0 } }) },
  "exp-low": { tab: "alerts", label: "EXP low", hint: "Shows when EXP per hour drops", make: () => alert("EXP low", { source: "exp", when: "perHour-below", value: 1000000 }, { text: TEXT("EXP per hour is low", "middle-center") }, { anchor: "top-center", dx: 0, dy: 10 }) },
};
/** True when adding this cover would hide a part of the EXP that another cover already hides. */
export function coverTaken(elements, cover) {
  return elements.some((e) => e.kind === "cover" && ["bar", "number", "percent"].some((part) => e.cover[part] && cover[part]));
}
/** The UI tab's "Hide the game's EXP": switches every cover on or off, adding a full one the first time. False when the list is full. */
export function setExpHidden(doc, on) {
  const covers = doc.elements.filter((e) => e.kind === "cover");
  if (!covers.length) return !on || !!addFromTemplate(doc, "exp-cover");
  for (const e of covers) e.on = on;
  return true;
}
/** An id not used yet: base, base-2, base-3 ... (a-z0-9- only, at most 32). */
export function uniqueId(base, list) {
  const root = String(base || "element").toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 26) || "element", used = new Set(list.map((a) => a.id));
  if (!used.has(root)) return root;
  for (let n = 2; n < 1000; n++) if (!used.has(`${root}-${n}`)) return `${root}-${n}`;
  return root;
}
/** A new element from a template key, appended; returns it, or null when the list is full or the key is unknown. */
export function addFromTemplate(doc, key) {
  const t = TEMPLATES[key]; if (!t || doc.elements.length >= V4_MAX_ELEMENTS) return null;
  const el = normalizeElement({ ...t.make(), id: uniqueId(key, doc.elements) }, doc.elements.length);
  doc.elements.push(el); return el;
}
export function duplicateElement(doc, id) {
  const i = doc.elements.findIndex((a) => a.id === id); if (i < 0 || doc.elements.length >= V4_MAX_ELEMENTS) return null;
  const c = structuredClone(doc.elements[i]); c.id = uniqueId(c.id, doc.elements); c.name = `${c.name} copy`.slice(0, 40);
  c.place.dx = Math.min(100, c.place.dx + 2); c.place.dy = Math.min(100, c.place.dy + 2); doc.elements.splice(i + 1, 0, c); return c;
}
/** Moves an element one place up or down among the elements of its own tab (alerts and panels share one list). */
export function moveElement(doc, id, dir) {
  const i = doc.elements.findIndex((a) => a.id === id); if (i < 0) return false;
  let j = i + dir; while (doc.elements[j] && doc.elements[j].kind !== doc.elements[i].kind) j += dir;
  if (!doc.elements[j]) return false;
  [doc.elements[i], doc.elements[j]] = [doc.elements[j], doc.elements[i]]; return true;
}
export const removeElement = (doc, id) => { const n = doc.elements.length; doc.elements = doc.elements.filter((a) => a.id !== id); return doc.elements.length < n; };
/** The group's mode: "individual" (each element has its own place) or "merged" (drawn as one block). A single switch, never both. */
export function setGroupMode(doc, groupId, mode) { const g = doc.groups.find((x) => x.id === groupId); if (!g || !["individual", "merged"].includes(mode)) return false; g.mode = mode; return true; }
/** Copy chosen style groups from one element to another: "parts" (the parts' look) and/or "fx" (glow, outline, animation). */
export function copyElementStyle(doc, fromId, toId, names) {
  const a = doc.elements.find((x) => x.id === fromId), b = doc.elements.find((x) => x.id === toId); if (!a || !b || a === b) return false;
  if (names.includes("fx")) b.fx = structuredClone(a.fx);
  if (names.includes("parts")) for (const k of Object.keys(b.parts)) if (a.parts[k]) b.parts[k] = { ...b.parts[k], ...structuredClone(Object.fromEntries(Object.entries(a.parts[k]).filter(([f]) => !["on", "at", "ox", "oy", "stat", "str"].includes(f)))) };
  return true;
}
