// The Alerts tab and the Vitals tab: one factory, two kinds (docs/overlay-ux-msclassic-maple-watch.md sections 5 to 11). Columns: list | canvas | properties.
//   list: elements of this tab (add from a template, show/hide, up/down, copy, delete with undo), plus the group switch Individual | Merged.
//   canvas: the game picture at 1 fps behind the elements; press selects, drag moves (3 px), release keeps selection and position (canvas-select).
//   properties: section cards with Basic and Advanced; every number is a field row with Reset; the effects have their own card and a locked-aspect preview.
import { html, nothing } from "/shared/js/view.mjs";
import { rowMenu } from "/shared/js/row-menu.mjs";
import { drawSample } from "/shared/js/preview-sample.mjs";
import { mountCanvasEditor } from "/shared/js/canvas-editor.mjs";
import { sectionCard } from "/shared/js/section-card.mjs";
import { renderDocument } from "/maple-watch/overlay-element.mjs";
import { layoutDocument } from "/maple-watch/js/element-layout.mjs";
import { TEMPLATES, addFromTemplate, duplicateElement, moveElement, removeElement, setGroupMode, setExpHidden } from "/maple-watch/js/element-presets.mjs";
import { itemBoxes, itemOf, anchorOfItem, applyBoxes, effectCycle } from "/maple-watch/js/element-preview-math.mjs";
import { elementKit } from "/maple-watch/js/element-kit.mjs";
import { triggerBasic, triggerAdvanced } from "/maple-watch/js/element-trigger.mjs";
import { partsBasic, partsAdvanced, placeBasic } from "/maple-watch/js/element-parts.mjs";
import { gaugeValues } from "/maple-watch/js/overlay-values.mjs";
import { gaugeCard } from "/maple-watch/js/element-gauge.mjs";
import { partItems, movePart, isPartItem } from "/maple-watch/js/element-drag.mjs";
import { fxBasic, fxAdvanced } from "/maple-watch/js/element-fx.mjs";
import { shareCard } from "/maple-watch/js/share-cta.mjs";
import { showCard, buffsToggle } from "/maple-watch/js/panel-props.mjs";
import { clockBasic, coverBasic } from "/maple-watch/js/element-static.mjs";
import { styleCard, textCard, barsCard, buffsCard } from "/maple-watch/js/vitals-look-editor.mjs";

/** @param {{ store: any, ui: any, deps: any, wide: () => boolean, pictureMs: () => number, values: (pick?: number) => any, grab: () => any, toast: Function, sections: any, redraw: () => void, buffs: () => { id: number, name: string }[], profiles?: any, keeper: { node: (id: string) => HTMLElement | null } }} c @param {"alert" | "panel"} kind */
export function createElementsTab(c, kind) {
  const { store, ui } = c, canvasHost = document.createElement("div"), noun = kind === "alert" ? "Alert" : "Panel";
  canvasHost.className = "ui-aspect-host";
  const valuesFor = gaugeValues(c.deps.hpmp);
  let parts0 = /** @type {any} */ (null);
  let editor = /** @type {any} */ (null), origin = /** @type {any} */ (null), scales = /** @type {any} */ (null);
  const aspect = () => { const g = c.grab(); return g?.w ? g.w / g.h : 16 / 9; };
  const ofTab = (e) => (kind === "panel" ? e.kind === "panel" : e.kind !== "panel" && e.kind !== "cover");   // the clock lives on the Alerts tab, the EXP cover on the UI tab
  const covers = () => store.doc.elements.filter((e) => e.kind === "cover");
  const mine = () => store.doc.elements.filter(ofTab);
  const cur = () => { const e = store.element(ui.sel || ""); return e && ofTab(e) ? e : null; };
  const single = kind === "panel";   // ONE Vitals panel: no list, no copy, no delete
  const ctxFor = (W, H) => ({ W, H, buffCount: c.values().buffs.length });
  const docOf = () => ({ ...store.doc, elements: mine().filter((e) => e.on) });
  // the selected alert plays its appear, loop and leave effects in the preview; a change or Replay starts the round again
  let play = true, round = /** @type {{ key: string, from: number } | null} */ (null);
  function effects(t) {
    const e = cur(); if (!play || origin || parts0 || kind !== "alert" || !e?.on) return {};
    const key = e.id + JSON.stringify(e.fx); if (round?.key !== key) round = { key, from: t };
    const r = effectCycle(e.fx?.anim, t - round.from); if (!r) return {};
    return { t0: { [e.id]: round.from + r.t0 }, finishAt: r.finishAt == null ? {} : { [e.id]: round.from + r.finishAt } };
  }

  function selectEl(id) { if (id !== ui.sel) for (const col of document.querySelectorAll(".ui-cols__a, .ui-cols__b, .ui-cols__fx")) col.scrollTop = 0; ui.sel = id;const e = store.element(id || ""); editor?.select(e ? [itemOf(store.doc, e)] : []); c.redraw(); }
  function onApply(fx) {
    if (fx.type === "select") { if (isPartItem(fx.ids[0])) return; const id = fx.ids[0]; if (!id) { ui.sel = null; c.redraw(); return; } const el = id.startsWith("g:") ? (mine().find((e) => e.group === id.slice(2) && e.id === ui.sel) || mine().find((e) => e.group === id.slice(2))) : store.element(id); if (el) { ui.sel = el.id; c.redraw(); } return; }
    if (fx.type === "set" && isPartItem(Object.keys(fx.boxes)[0])) { const size = editor.size(); parts0 ||= partItems(store.doc, cur(), layoutDocument(docOf(), ctxFor(size.w, size.h))); movePart(store, parts0, fx.boxes); return; }
    if (fx.type === "set") {
      const size = editor.size(); if (!origin) { origin = Object.fromEntries(Object.entries(fx.boxes).map(([i]) => [i, { ...itemBoxes(docOf(), layoutDocument(docOf(), ctxFor(size.w, size.h)), kind)[i] }])); scales = Object.fromEntries(store.doc.elements.map((e) => [e.id, e.scale])); }
      store.mutate("Move " + Object.keys(fx.boxes).join(","), (d) => applyBoxes(d, fx.boxes, origin, { w: size.w, h: size.h }, scales)); return;
    }
    if (fx.type === "commit") { origin = null; parts0 = null; return; }
    if (fx.type === "cancel") { const size = editor.size(); if (parts0) { movePart(store, parts0, fx.boxes); parts0 = null; return; } if (origin) store.mutate("Cancel move", (d) => applyBoxes(d, fx.boxes, origin, { w: size.w, h: size.h }, scales)); origin = null; return; }
    if (fx.type === "undo") store.undo(); else if (fx.type === "redo") store.redo();
    if (fx.type === "delete" && !single) { const el = cur(); if (el) remove(el); }
    if (fx.type === "duplicate" && !single) { const el = cur(); let n = null; if (el) store.mutate("Copy " + noun, (d) => { n = duplicateElement(d, el.id); }); if (n) selectEl(n.id); }
    if (fx.type === "edit") /** @type {HTMLElement | null} */ (document.querySelector(".ui-cols__props input, .ui-cols__props select"))?.focus();
  }
  function remove(el) { store.mutate("Delete " + noun, (d) => { removeElement(d, el.id); }); selectEl(mine()[0]?.id ?? null); c.toast(`Deleted "${el.name}"`, { action: { label: "Undo", run: () => store.undo() } }); }
  function ensureEditor() {
    if (editor || !canvasHost.isConnected) return;
    editor = mountCanvasEditor(canvasHost, {
      aspect, label: `${noun} preview with the game picture`, apply: onApply, animated: () => true, motion: () => !single && play, zoom: true,   // motion: the effects were asked for, so they run under reduced motion too
       loupe: true, menu: (id) => { const e = store.element(id); if (!e || single) return []; return [{ label: "Duplicate", run: () => onApply({ type: "duplicate" }) }, { label: e.on ? "Hide" : "Show", run: () => store.mutate("Show " + noun, (d) => { d.elements.find((x) => x.id === id).on = !e.on; }) }, { label: "Bring forward", run: () => store.mutate("Reorder", (d) => { moveElement(d, id, 1); }) }, { label: "Delete", run: () => remove(e) }]; }, pictureMs: () => c.pictureMs(),
      anchor: (id) => anchorOfItem(store.doc, id),
      picture: (ctx, w, h) => { const g = (() => { try { return c.grab(); } catch { return null; } })(); if (g?.source) { try { const pic = g.hi ?? g.source; ctx.imageSmoothingEnabled = w * ctx.getTransform().a < (pic.displayWidth ?? pic.videoWidth ?? pic.width); ctx.imageSmoothingQuality = "high"; ctx.drawImage(pic, 0, 0, w, h); return; } catch { /* not drawable yet */ } } drawSample(ctx, w, h); },
      paint: (ctx, w, h, t) => { const own = docOf(), d = single ? { ...own, elements: [...own.elements, ...covers().filter((e) => e.on)] } : own; renderDocument(ctx, w, h, d, c.values(), { t: play || single ? t * 1000 : 1e7, ...effects(t * 1000), buffCount: c.values().buffs.length, visible: new Set(d.elements.map((e) => e.id)), valuesFor, sample: true }); },
      items: (w, h) => { const d = docOf(), lay = layoutDocument(d, ctxFor(w, h)), items = itemBoxes(d, lay, kind); const o = {}; for (const [id, raw] of Object.entries(items)) { const el = store.element(id); const g = id.startsWith("g:") ? store.doc.groups.find((x) => x.id === id.slice(2)) : null; o[id] = { box: raw, label: el?.name || (g ? `${g.name} (merged)` : id), tone: kind === "alert" ? "accent" : "info" }; } const e = cur(); if (kind === "alert" && e?.on) for (const [id, it] of Object.entries(e.kind === "alert" ? partItems(store.doc, e, lay) : {})) o[id] = { box: it.box, label: it.label, tone: "info" }; return o; },
    });
    const e = cur(); if (e) editor.select([itemOf(store.doc, e)]);
  }
  // ---- list ----
  function list() {
    const els = mine(), groups = store.doc.groups.filter((g) => els.some((e) => e.group === g.id));
    const row = (e, i) => html`<li class="ui-aura" data-selected=${String(e.id === ui.sel)} data-on=${String(e.on)} @click=${() => selectEl(e.id)} @keydown=${(ev) => { if (ev.target === ev.currentTarget && (ev.key === "Enter" || ev.key === " ")) { ev.preventDefault(); selectEl(e.id); } }}>
      <input type="checkbox" .checked=${e.on} aria-label=${"Show " + e.name} title="Show or hide" @click=${(ev) => ev.stopPropagation()} @change=${(ev) => store.mutate("Show " + noun, (d) => { d.elements.find((x) => x.id === e.id).on = ev.target.checked; })}>
      <button type="button" class="ui-aura__name ui-aura__pick" aria-pressed=${String(e.id === ui.sel)}>${e.name}</button>
      ${rowMenu({ id: e.id, label: "Actions for " + e.name, items: [
        { text: "Up", label: "Move up", disabled: i === 0, run: () => store.mutate("Reorder", (d) => { moveElement(d, e.id, -1); }) },
        { text: "Down", label: "Move down", disabled: i === els.length - 1, run: () => store.mutate("Reorder", (d) => { moveElement(d, e.id, 1); }) },
        { text: "Copy", run: () => { let n = null; store.mutate("Copy " + noun, (d) => { n = duplicateElement(d, e.id); }); if (n) selectEl(n.id); } },
        { text: "Delete", danger: true, run: () => remove(e) }] })}</li>`;
    const menu = Object.entries(TEMPLATES).filter(([, t]) => t.tab === "alerts" && t.make().kind !== "cover");
    return html`<section class="ui-stack" aria-label=${noun + " list"}>
      <div class="row ui-listhead"><h2>Alerts and elements</h2>
        <select class="select btn btn--primary btn--sm" aria-label=${"Add " + noun.toLowerCase()} @change=${(ev) => { const k = ev.target.value; ev.target.value = ""; if (!k) return; let n = null; store.mutate("Add " + noun, (d) => { n = addFromTemplate(d, k); }); if (n) selectEl(n.id); else c.toast("The list is full (64 elements)", { tone: "warn" }); }}>
          <option value="">+ Add ${noun.toLowerCase()}</option>${menu.map(([k, t]) => html`<option value=${k} title=${t.hint}>${t.label}</option>`)}</select>
        ${groups.map((g) => html`<div class="ui-seg" role="group" aria-label=${g.name + " group"}>${[["individual", "Individual"], ["merged", "Merged"]].map(([m, n]) => html`<button type="button" class="btn btn--sm" aria-pressed=${String(g.mode === m)} title=${m === "merged" ? "One place for the whole group, drawn as one block" : "Each element has its own place"} @click=${() => store.mutate("Group mode", (d) => { setGroupMode(d, g.id, m); })}>${n}</button>`)}</div>`)}
        <button class="btn btn--sm" type="button" ?disabled=${!store.history.canUndo} @click=${() => store.undo()}>Undo</button><button class="btn btn--sm" type="button" ?disabled=${!store.history.canRedo} @click=${() => store.redo()}>Redo</button></div>
      ${els.length ? html`<ul class="ui-aura-list" aria-label=${noun + "s"}>${els.map(row)}</ul>` : html`<div class="ui-step"><b>1</b><span>No alerts yet: click + Add alert, choose Buff / HP low / MP low / EXP.</span></div>`}</section>`;
  }
  // ---- properties of an alert: A (left of the preview), B (right of it), effects (under the preview, next to the list) ----
  const cardsFor = () => (key, title, basic, advanced, hint) => sectionCard({ key: `${kind}:${key}`, title, hint, basic, advanced, store: c.sections, onToggle: () => c.redraw() });
  function propsParts() {
    const e = cur(); if (!e) return { a: html`<div class="ui-step"><b>2</b><span>${mine().length ? "Select an alert in the list under the preview to edit it" : "Add an alert in the list under the preview, then set it up here"}.</span></div>`, b: nothing, fx: nothing };
    const k = elementKit(store, e.id), card = cardsFor(), merged = store.doc.groups.find((g) => g.id === e.group)?.mode === "merged";
    if (e.kind === "clock") return { a: html`<div class="ui-stack">${k.txt("Name", "name", 40)}${card("clock", "Time", clockBasic(k))}</div>`,
      b: html`<div class="ui-stack">${card("show", "Look", html`<p class="note">Font, colour and edge are under Advanced.</p>`, partsAdvanced(k))}${card("place", "Place", placeBasic(k, { merged }))}</div>`,
      fx: card("fx", "Effects", fxBasic(k), fxAdvanced(k), "Glow, outline and animation.") };
    return {
      a: html`<div class="ui-stack">${k.txt("Name", "name", 40)}
        ${gaugeCard({ el: e, hpmp: c.deps.hpmp, card, redraw: () => { c.redraw(); editor?.refresh(); } })}
        ${card("when", "When it shows", triggerBasic(k, c.buffs()), triggerAdvanced(k))}</div>`,
      b: html`<div class="ui-stack">${card("show", "Look: icon, text, key", partsBasic(k), partsAdvanced(k))}${card("place", "Place", placeBasic(k, { merged }))}</div>`,
      fx: card("fx", "Effects", fxBasic(k), fxAdvanced(k), "Glow, outline and animation of the whole alert."),
    };
  }
  /** For the whole overlay, not only the EXP cover: MWatch's windows are left out of screen captures. */
  const captureToggle = () => html`<label class="opt" title="So the EXP stays readable when a whole screen is shared. Streams and screenshots then do not show MWatch's elements either."><input type="checkbox" .checked=${!!store.doc.excludeCapture} @change=${(ev) => store.mutate("Screen captures", (d) => { d.excludeCapture = ev.target.checked; })}> Keep the overlay out of screen captures</label>`;
  /** Hides the game's own EXP bar and numbers: a display setting, so it sits with the panel and not with the alerts. */
  function expCard(card) {
    const shown = covers().filter((e) => e.on);
    const toggle = (ev) => { let ok = true; store.mutate("Hide the EXP", (d) => { ok = setExpHidden(d, ev.target.checked); }); if (!ok) c.toast("The list is full (64 elements)", { tone: "warn" }); };
    return card("expcover", "Hide the game's EXP", html`<label class="opt"><input type="checkbox" .checked=${!!shown.length} @change=${toggle}> Cover the EXP on the game screen</label>
      ${shown.length ? shown.map((e) => html`<div class="ui-stack">${coverBasic(elementKit(store, e.id), c.toast)}</div>`) : html`<p class="note">Puts a cover over the game's EXP bar, number and percentage, so you do not see your EXP while you play.</p>`}`);
  }
  // ---- the Vitals tab: what it shows and where | preview and style | text, bars, buffs ----
  function vitalsView() {
    const e = cur(); if (!e) return html`<p class="note" role="status">Preparing the Vitals panel...</p>`;
    const k = elementKit(store, e.id), card = cardsFor();
    return html`<div class="ui-cols ui-cols--studio">
      <div class="ui-cols__a">${card("content", "Show on screen", html`${showCard(k)}${captureToggle()}`)}${card("place", "Place", placeBasic(k))}${expCard(card)}${c.profiles("vitals")}</div>
      <div class="ui-cols__main"><div class="ui-stagewrap" data-cta="bottom">${canvasHost}${shareCard(c.deps, ui, c.redraw)}</div>
        <div class="row ui-listhead">${history()}<span class="note">Drag the panel to move it.</span></div>${card("barlook", "Style", styleCard(k))}</div>
      <div class="ui-cols__b">${card("text", "Name, value, percent", textCard(k))}${card("bars", "Bars and spacing", barsCard(k))}${card("buffs", "Buffs", html`${buffsToggle(k)}${e.show?.buffs && e.on ? buffsCard(k) : nothing}`)}</div></div>`;
  }
  /** MWatch shows the HP / MP alert from the profile's gauge config: its text follows the element. */
  function syncText() {
    const e = cur(), s = e?.kind === "alert" ? e.trigger?.source : "", str = e?.parts.text?.str;
    if ((s === "hp" || s === "mp") && str && c.deps.hpmp.config()[s].on && c.deps.hpmp.config()[s].text !== str.slice(0, 40)) c.deps.hpmp.change(s, { text: str.slice(0, 40) });
  }
  const history = () => html`<button class="btn btn--sm" type="button" ?disabled=${!store.history.canUndo} @click=${() => store.undo()}>Undo</button><button class="btn btn--sm" type="button" ?disabled=${!store.history.canRedo} @click=${() => store.redo()}>Redo</button>`;
  const node = (id) => c.keeper.node(id);   // parked in the page while another tab shows
  let last = "";   // this tab's own selection: coming back (or a first visit) shows it instead of an empty property column
  function keepSelected() { if (cur()) { last = ui.sel; return; } const e = mine().find((x) => x.id === last) ?? mine()[0]; if (e) { last = ui.sel = e.id; editor?.select([itemOf(store.doc, e)]); } }
  return {
    view() { keepSelected();
      if (single) return vitalsView();
      const buffArea = html`<section class="ui-buffarea" aria-label="Which buffs to track"><div class="ui-buffarea__head"><h2>Which buffs to track</h2><details><summary class="btn btn--sm">Add buffs</summary><div>${node("cAdd")}</div></details><details><summary class="btn btn--sm">Rules</summary><div>${node("rulesHost")}</div></details></div><div>${node("cBuffs")}</div></section>`;
      const pp = propsParts();
      // three columns that stack on their own: opening a section in one never moves another
      return html`<div class="ui-cols ui-cols--stack">
      <div class="ui-cols__a">${pp.a}<div class="ui-cols__list">${list()}<details class="ui-sound"><summary>Sound of the alerts</summary>${node("cSound")}</details></div></div>
      <div class="ui-cols__main"><div class="ui-stagewrap" data-cta="bottom">${canvasHost}${shareCard(c.deps, ui, c.redraw)}</div>
        <div class="row"><label class="opt"><input type="checkbox" .checked=${play} @change=${(ev) => { play = ev.target.checked; round = null; editor?.refresh(); }}> Play the effects here</label><button class="btn btn--sm" type="button" ?disabled=${!play} @click=${() => { round = null; editor?.refresh(); }}>Replay</button></div>${buffArea}</div>
      <div class="ui-cols__b">${pp.b}${c.profiles("alerts")}<div class="ui-cols__fx">${pp.fx}</div></div></div>`; },
    after() { ensureEditor(); syncText(); editor?.refresh(); },
    show() { ensureEditor(); editor?.refresh(); },
    refresh() { editor?.refresh(); },
    select: selectEl,
    destroy() { editor?.destroy(); },
  };
}
