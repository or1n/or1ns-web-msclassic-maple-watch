// What the ONE Vitals panel shows (docs/overlay-ux-msclassic-maple-watch.md section 6): a switch per part (nothing ticked = no panel on screen), the detail rows, and whether
// the details sit above or below the bars. Writes show / details / order / on, never the old content fields.
import { html, nothing } from "/shared/js/view.mjs";
import { segmented } from "/shared/js/segmented.mjs";
import { SHOW_KEYS, DETAIL_ROWS } from "/formulas/overlay-v4-panel.mjs";
import { INFO_LABEL } from "/maple-watch/overlay-element.mjs";
import { groupHead } from "/shared/js/number-field.mjs";
import { tools as lookTools } from "/maple-watch/js/vitals-look-editor.mjs";

const PART = { hp: "HP", mp: "MP", exp: "EXP", details: "Details", map: "Current map", buffs: "Active buffs" };
/** The show flags as they are on screen: a panel that is switched off shows nothing. */
export const shownParts = (e) => Object.fromEntries(SHOW_KEYS.map((p) => [p, e.on !== false && !!e.show?.[p]]));
// the detail rows as they are ticked on screen, three to a line; "" keeps a place free so related rows stay together
const DETAIL_GRID = ["perhour", "gained", "levelups", "ttl", "left", "", "session", "map"];
/** The buffs row is its own thing: this tick heads the Buffs card. @param {ReturnType<typeof import("./element-kit.mjs").elementKit>} k */
export const buffsToggle = (k) => { const e = k.el(); return html`<label class="opt"><input type="checkbox" .checked=${shownParts(e).buffs} @change=${(ev) => k.edit("show", (x) => { x.show = { ...shownParts(x), buffs: ev.target.checked }; x.on = SHOW_KEYS.some((s) => x.show[s]); })}> Show active buffs</label>`; };
/** @param {ReturnType<typeof import("./element-kit.mjs").elementKit>} k */
export function showCard(k) {
  const e = k.el(); if (!e || e.kind !== "panel") return nothing; const show = shownParts(e), rows = e.details || [], t = lookTools(k);
  const toggle = (p, v) => k.edit("show", (x) => { x.show = { ...shownParts(x), [p]: v }; x.on = SHOW_KEYS.some((s) => x.show[s]); });
  // there is no Details switch: the details are on while at least one row is ticked
  const row = (r, v) => k.edit("details", (x) => { const s = new Set(shownParts(x).details ? x.details || [] : []); if (v) s.add(r); else s.delete(r); x.details = DETAIL_ROWS.filter((i) => s.has(i)); x.show = { ...shownParts(x), details: s.size > 0 }; x.on = SHOW_KEYS.some((q) => x.show[q]); });
  const box = (label, checked, change) => html`<label class="opt"><input type="checkbox" .checked=${checked} @change=${(ev) => change(ev.target.checked)}> ${label}</label>`;
  const r1 = (v) => Math.round(v * 10) / 10;
  const head = (title, x, y, low) => groupHead({ title, label: "Padding", min: low, max: 60, step: 0.1, fields: [["X", x], ["Y", y]].map(([name, key]) => ({ name, value: r1(t.look[key]), onChange: (v) => t.set({ [key]: v }) })) });
  return html`<div class="ui-group">${head("Vitals", "barPadX", "barPadY", -2)}
    <div class="ui-checks ui-checks--3" role="group" aria-label="Vitals">${["hp", "mp", "exp"].map((p) => box(PART[p], show[p], (v) => toggle(p, v)))}</div></div>
    <div class="ui-group">${head("Details", "cellPadX", "cellPadY", -2)}
    <div class="ui-checks ui-checks--3" role="group" aria-label="Details">${DETAIL_GRID.map((r) => (r === "" ? html`<span></span>` : r === "map" ? box("Current map", show.map, (v) => toggle("map", v))
      : box(INFO_LABEL[r], show.details && rows.includes(r), (v) => row(r, v))))}</div>
    ${show.details || show.map ? html`${segmented({ label: "Details, compared with the bars", value: e.order, options: [{ value: "details-first", title: "Details above the bars", text: "Above" }, { value: "bars-first", title: "Details below the bars", text: "Below" }], onChange: (v) => k.setAt("order", v) })}` : nothing}</div>
    ${SHOW_KEYS.some((p) => show[p]) ? nothing : html`<p class="note" role="status">Nothing is ticked: no panel is drawn on screen.</p>`}`;
}
