// The look cards of the Vitals panel (docs/overlay-look-msclassic-maple-watch.md): style, text places and sizes, bars and spacing, buffs. Choices are clicked through
// (shared/js/segmented.mjs), numbers step by 0.1. A preset writes every field; editing any field makes the preset "custom".
import { html } from "/shared/js/view.mjs";
import { fieldRow } from "/shared/js/field-row.mjs";
import { segmented, segIcon } from "/shared/js/segmented.mjs";
import { groupHead } from "/shared/js/number-field.mjs";
import { swatchField } from "/shared/js/swatch-field.mjs";
import { LOOK, normalizeLook, presetLook } from "/formulas/vitals-look.mjs";
import { BAR_STYLES } from "/formulas/overlay-v3.mjs";
import { skinOf } from "/formulas/vitals-skins.mjs";

const D = () => LOOK.defaults;
const range = (key, lo, hi) => /** @type {any} */ (LOOK.ranges)[key] ?? [lo, hi];
const PRESET = { game: "Game", white: "White", compact: "Compact", minimal: "Minimal", "top-strip": "Top strip", "outline-only": "Outline", custom: "Custom" };
const BACK = { off: "None", panel: "Dark", top: "Gradient", white: "White", window: "Window blue", minimap: "Minimap", wood: "Wood", parchment: "Book page", lime: "Green", rose: "Rose", dusk: "Dusk", inventory: "Inventory", equip: "Equip window", stats: "Stat window", options: "Options", keyboard: "Key config", shop: "Cash shop", notice: "Notice box", special: "Special preview", beauty: "Beauty album", scroll: "Scroll", book: "Open book", sticky: "Shop sign", tooltip: "Tooltip", wooden: "Shop counter" };
/** @type {[string, string][]} */
const MARKS = [["", "Own shade"], ["#ffffff", "White"], ["#000000", "Black"], ["#ffd23c", "Yellow"], ["#ff8c1a", "Orange"], ["#ff3b30", "Red"], ["#3ddc57", "Green"], ["#2fd6f0", "Cyan"], ["#3f6bff", "Blue"], ["#b45cff", "Purple"], ["#ff5fa8", "Pink"]];
const BAR = { game: ["Game gauge", [[2, 4, 28, 8, 0.35], [2, 4, 20, 8], [2, 5, 20, 2, 0.6]]], maple: ["Maple gauge", [[1, 2, 30, 12, 0.25], [3, 4, 18, 8]]], plain: ["Plain bar", [[2, 6, 28, 4, 0.35], [2, 6, 18, 4]]],
  party: ["Party gauge (white rim)", [[1, 3, 30, 1], [1, 12, 30, 1], [1, 4, 1, 8], [30, 4, 1, 8], [3, 5, 18, 6]]], boss: ["Boss gauge (shaded)", [[2, 4, 28, 8, 0.25], [2, 4, 20, 3, 0.7], [2, 7, 20, 2], [2, 9, 20, 3, 0.45]]],
  gloss: ["Glossy button bar", [[3, 3, 26, 10, 0.3], [4, 4, 18, 8], [5, 5, 16, 3, 0.5]]], cells: ["Pixel cells", [[2, 4, 4, 8], [7, 4, 4, 8], [12, 4, 4, 8], [17, 4, 4, 8], [22, 4, 4, 8, 0.3], [27, 4, 3, 8, 0.3]]],
  capsule: ["Capsule (slider)", [[5, 3, 22, 1], [5, 12, 22, 1], [3, 4, 2, 8], [27, 4, 2, 8], [6, 6, 14, 4]]],
  slots: ["Quick slots", [[2, 3, 6, 10], [9, 3, 6, 10], [16, 3, 6, 10], [23, 3, 6, 10, 0.3]]], scroll: ["Scroll rod", [[1, 2, 3, 12], [28, 2, 3, 12], [5, 5, 15, 6], [20, 5, 7, 6, 0.3]]],
  bevel: ["Bevel button", [[2, 3, 28, 2, 0.6], [2, 5, 2, 8, 0.6], [5, 6, 16, 6]]], neon: ["Neon line", [[2, 6, 28, 4, 0.3], [2, 7, 18, 2]]],
  stat: ["Stat row", [[2, 4, 28, 8, 0.25], [3, 5, 18, 6], [3, 11, 18, 1, 0.5]]], knob: ["Slider", [[2, 7, 28, 2, 0.35], [2, 7, 16, 2], [15, 4, 7, 8]]] };
const STRIPE = {
  none: ["No 10 % marks", [[2, 4, 28, 8]]],
  soft: ["Soft marks", [[2, 4, 8, 8], [11, 4, 9, 8, 0.7], [21, 4, 9, 8]]],
  line: ["Thin dark lines", [[2, 4, 9, 8], [12, 4, 9, 8], [22, 4, 8, 8]]],
  notch: ["Dark notches, top and bottom", [[2, 4, 9, 3], [12, 4, 9, 3], [22, 4, 8, 3], [2, 7, 28, 2], [2, 9, 9, 3], [12, 9, 9, 3], [22, 9, 8, 3]]],
  tick: ["Light ticks at the bottom", [[2, 4, 28, 4, 0.55], [9, 9, 2, 3], [19, 9, 2, 3]]],
  blocks: ["Segmented blocks", [[2, 4, 5, 8], [9, 4, 5, 8], [16, 4, 5, 8], [23, 4, 5, 8, 0.35]]],
};
// a gauge (faint) with the text (solid) where the place puts it
const PLACE = {
  above: ["Above the bar", [[2, 1, 10, 4], [2, 7, 28, 7, 0.3]]],
  "inside-left": ["Inside, left", [[2, 4, 28, 8, 0.3], [4, 6, 9, 4]]],
  "inside-center": ["Inside, centre", [[2, 4, 28, 8, 0.3], [11, 6, 10, 4]]],
  "inside-right": ["Inside, right", [[2, 4, 28, 8, 0.3], [19, 6, 9, 4]]],
  beside: ["Beside the bar", [[1, 6, 7, 4], [11, 4, 20, 8, 0.3]]],
  hidden: ["Hidden", [[2, 4, 28, 8, 0.3], [9, 7, 14, 2, 0.8]]],
};
const icons = (map) => Object.entries(map).map(([value, [title, r]]) => ({ value, title, icon: segIcon(/** @type {any} */ (r)) }));

/** @param {ReturnType<typeof import("./element-kit.mjs").elementKit>} k */
export function tools(k) {
  const e = k.el(), look = normalizeLook(e.look);
  const set = (patch) => k.edit("look " + Object.keys(patch)[0], (x) => { x.look = { ...normalizeLook(x.look), ...patch, preset: "custom" }; });
  const num = (label, key, lo, hi, unit) => { const [min, max] = range(key, lo, hi); return fieldRow({ label, value: Math.round((look[key] ?? D()[key] ?? lo) * 10) / 10, def: D()[key], min, max, step: 0.1, unit, id: `look-${e.id}-${key}`, onChange: (v) => set({ [key]: v }) }); };
  const seg = (label, key, options, caption = false) => segmented({ label, value: look[key], options, caption, onChange: (v) => set({ [key]: v }) });
  const chk = (label, key) => html`<label class="opt"><input type="checkbox" .checked=${!!look[key]} @change=${(ev) => set({ [key]: ev.target.checked })}> ${label}</label>`;
  return { e, look, set, num, seg, chk };
}
/** Preset, bar style, 10 % marks, background and frame. */
export function styleCard(k) {
  const t = tools(k);
  return html`${segmented({ label: "Preset", value: t.look.preset, options: LOOK.enums.preset.filter((p) => p !== "custom").map((p) => ({ value: p, title: `${PRESET[p] ?? p} preset: writes every look setting`, text: PRESET[p] ?? p })), onChange: (p) => k.edit("look preset", (x) => { x.look = presetLook(p); }) })}
    <div class="row">${segmented({ label: "Bar style", value: t.e.parts.bar?.style ?? "game", options: BAR_STYLES.map((s) => ({ value: s, title: BAR[s]?.[0] ?? s, icon: segIcon(BAR[s]?.[1] ?? []) })), onChange: (v) => k.setAt("parts.bar.style", v) })}
      ${t.seg("10 % marks", "stripes", icons(STRIPE))}</div>
    ${swatchField({ label: "10 % mark colour", value: t.look.markColor, swatches: MARKS, onChange: (v) => k.edit("look markColor", (x) => { x.look = { ...normalizeLook(x.look), markColor: v, preset: "custom" }; }) })}
    ${t.seg("Background", "gradient", LOOK.enums.gradient.map((g) => ({ value: g, title: `Background: ${BACK[g] ?? g}`, text: BACK[g] ?? g })))}
    <div class="ui-segfield"><span class="ui-segfield__label">Boxes around</span><div class="ui-fieldgrid ui-fieldgrid--3">${t.chk("Vitals", "boxVitals")}${t.chk("Details", "boxDetails")}${t.chk("Buffs", "boxBuffs")}</div>${skinOf(t.look.gradient).plate ? "" : html`<span class="ui-segfield__caption">This background has no boxes. Inventory, Stat window or Key config have them.</span>`}</div>
    ${t.seg("Corners", "corners", [{ value: "round", title: "Rounded corners on the panel and every box", text: "Rounded" }, { value: "square", title: "Square corners on the panel and every box", text: "Square" }])}
    <div class="ui-fieldgrid ui-fieldgrid--3">${t.chk("Frame", "frame")}${t.chk("Outline", "outline")}</div>`;
}
/** Where the name, the value and the percent sit, and how big they are. */
export function textCard(k) {
  const t = tools(k);
  return html`${t.seg("Name (HP / MP / EXP)", "labelPos", icons(PLACE), true)}${t.seg("Value (current / max)", "valuePos", icons(PLACE), true)}${t.seg("Percent", "percentPos", icons(PLACE), true)}
    <div class="ui-fieldgrid ui-fieldgrid--3">${t.num("Name size", "labelSize", 0.5, 5, "x")}${t.num("Value size", "valueSize", 0.5, 5, "x")}${t.num("Percent size", "percentSize", 0.5, 5, "x")}</div>
    ${t.seg("Number font", "textFont", [{ value: "bar", title: "The digits of the game's status bar", text: "Game" }, { value: "game", title: "The game's UI font: smooth at any size", text: "Smooth" }, { value: "pixel", title: "The game's small gauge digits", text: "Small" }])}
    ${swatchField({ label: "Value colour (first: as the game)", value: t.look.valueColor, swatches: MARKS, onChange: (v) => t.set({ valueColor: v }) })}
    ${swatchField({ label: "Percent colour (first: as the game)", value: t.look.percentColor, swatches: MARKS, onChange: (v) => t.set({ percentColor: v }) })}
    <div class="ui-segfield"><span class="ui-segfield__label">Value and percent</span><div class="ui-fieldgrid ui-fieldgrid--4">${t.chk("Brackets [ ]", "brackets")}${t.chk("Outline", "textOutline")}${t.chk("Shadow", "textShadow")}${t.chk("Glow", "textGlow")}</div></div>
    <span class="ui-segfield__label">Letter spacing (px)</span>
    <div class="ui-fieldgrid ui-fieldgrid--4">${t.num("Name", "labelTrack", -1, 12)}${t.num("Value", "valueTrack", -1, 12)}${t.num("Percent", "percentTrack", -1, 12)}${t.num("Details", "detailTrack", -1, 12)}</div>`;
}
/** Sizes of the panel itself. */
export function barsCard(k) {
  const t = tools(k), w = t.e.parts.bar?.w;
  return html`<div class="ui-fieldgrid ui-fieldgrid--3">${fieldRow({ label: "Panel width", value: typeof w === "number" ? Math.round(w * 10) / 10 : 20, def: 20, min: 5, max: 100, step: 0.1, unit: "%", id: `e-${t.e.id}-bar-w`, onChange: (v) => k.setAt("parts.bar.w", v) })}
    ${t.num("Bar height", "barHeight", 0.5, 3, "x")}${t.num("Gap", "gap", 0, 8, "px")}${t.e.show?.details || t.e.show?.map ? html`${t.num("Vitals to details", "sectionGap", -2, 60, "px")}${t.num("Row pad", "rowPad", 0, 12, "px")}${t.num("Column pad", "colPad", 0, 40, "px")}` : ""}</div>`;
}
/** The buffs row. */
export function buffsCard(k) {
  const t = tools(k);
  return html`<div class="ui-fieldgrid ui-fieldgrid--3 ui-fieldgrid--top">${segmented({ label: "Buffs row", value: t.e.buffsAttach, options: [{ value: "above", title: "Buffs above the panel", text: "Above" }, { value: "below", title: "Buffs below the panel", text: "Below" }], onChange: (v) => k.setAt("buffsAttach", v) })}
      ${t.seg("Lined up", "buffAlign", [{ value: "left", title: "Buffs start at the panel's left edge", text: "Left" }, { value: "center", title: "Buffs centred on the panel", text: "Middle" }, { value: "right", title: "Buffs end at the panel's right edge", text: "Right" }])}
      ${t.seg("Icon style", "buffStyle", [{ value: "plate", title: "The game's buff slot with its shadow behind each icon", text: "Shadow" }, { value: "icon", title: "The icon only", text: "Plain" }])}</div>
    ${t.chk("Background behind the buffs", "buffBack")}
    ${t.look.boxBuffs ? groupHead({ title: "Each buff", label: "Padding", min: 0, max: 40, step: 0.1, fields: [["X", "buffPadX"], ["Y", "buffPadY"]].map(([name, key]) => ({ name, value: Math.round(t.look[key] * 10) / 10, onChange: (v) => t.set({ [key]: v }) })) }) : ""}
    <div class="ui-fieldgrid ui-fieldgrid--3">${t.num("Icon size", "buffSize", 0.5, 3, "x")}${t.num("Spacing", "buffGap", 0, 24, "px")}${t.num("Edge", "buffPad", 0, 24, "px")}${t.num("From panel", "buffDistance", 0, 200, "px")}</div>`;
}
