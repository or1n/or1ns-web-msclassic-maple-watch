// Maple Watch: one page for the buff reader, the HP / MP / EXP reader, the rules and the map clock.
// ONE screen share (the Buffs reader owns the picker, the others read a copy: watch-bus.mjs) and ONE settings record per profile
// (formulas/watch-settings.mjs, saved under msclassic.maplewatch.v1.<profile>; central-store.mjs syncs it to the hub).
import "/shared/js/dry.mjs";   // first: ?dry saves nothing (storage and every POST)
import "/maple-watch/js/buff-reader.mjs";
import { html, draw, nothing } from "/shared/js/view.mjs";
import { cached } from "/shared/js/data-cache.mjs";
import { drawProgress } from "/shared/js/lazy-section.mjs";
import { pagePrefetch } from "/shared/js/prefetch-queue.mjs";
import { errorBanner } from "/shared/js/data-states.mjs";
import { shareBus } from "/maple-watch/js/watch-bus.mjs";
import { mountVitals, resetSession, attachShare, detachShare, fullFrame, rawFrame, readCost, expStats, setAreas as setVitalsAreas, lastRead as readRecords, expAnchor } from "/maple-watch/js/vitals-reader.mjs";
import { reading as readingGate } from "/maple-watch/js/reading-gate.mjs";
import { buffReads } from "/maple-watch/js/br-match2.mjs";
import { pos as posNow } from "/maple-watch/js/br-match.mjs";   // never above buff-reader: the reader modules import each other
import { mountOverlayTab } from "/maple-watch/js/overlay-tab.mjs";
import { createValues } from "/maple-watch/js/overlay-values.mjs";
import { playChosen, nags } from "/maple-watch/js/br-core.mjs";
import { pipCanvas, drawBuffs } from "/maple-watch/js/br-ui.mjs";
import { startCaptureMonitor } from "/maple-watch/js/capture-monitor.mjs";
import * as brCore from "/maple-watch/js/br-core.mjs";
import { onFps, onShed, getShed, getFps, setBuffAlerts } from "/maple-watch/js/parse-rate-store.mjs";
import { periodMs, mapFps } from "/formulas/parse-rate.mjs";
import { createMapReader } from "/maple-watch/js/map-reader.mjs";
import { normalize, normalizeRule, keyFor, fromOldVitals, AREAS } from "/formulas/watch-settings.mjs";
import { evaluate, freshState } from "/formulas/watch-rules.mjs";
import { initTabs } from "/maple-watch/js/watch-tabs.mjs";
import { settleLayout } from "/shared/js/layout-settle.mjs";
import { covered } from "/maple-watch/js/vitals-accept.mjs";
import { createHpMp } from "/maple-watch/js/overlay-hpmp.mjs";
import { mountSessions } from "/maple-watch/js/sessions-panel.mjs";
import { mountHotkeys, hotkeyKeys } from "/maple-watch/js/hotkeys-panel.mjs";
import { wheelNumbers } from "/shared/js/number-field.mjs";
import { statusOf, leftOf } from "/maple-watch/js/br-digits.mjs";
import { realDur } from "/maple-watch/js/br-events.mjs";
import { indexMaps, matchMap, createMapClock } from "/formulas/map-name.mjs";

const $ = (id) => document.getElementById(id);
const profile = (() => { try { return new URLSearchParams(location.search).get("profile") || localStorage.getItem("msclassic.maplewatch.profile") || "default"; } catch { return "default"; } })();
const KEY = keyFor(profile), PROFILE_ID = KEY.split(".").pop();
let settings = (() => {
  try { const raw = localStorage.getItem(KEY); if (raw) return normalize(JSON.parse(raw)); const old = localStorage.getItem("msclassic.vitals.v1"); return old ? fromOldVitals(JSON.parse(old)) : normalize(null); } catch { return normalize(null); }
})();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* storage full: the change lasts until the page closes */ } };
const rulesState = freshState(); let log = [];
const note = (t) => { log = [`${new Date().toLocaleTimeString()}  ${t}`, ...log].slice(0, 8); renderRules(); };

let lastReading = null;
// ---- one share: whoever owns the picker, the vitals reader gets a copy of the stream
shareBus.on((stream) => { if (stream) { attachShare(stream); loadMaps().then(() => mapReader.start()); } else { detachShare(); mapReader.stop(); hpmp.clearHeld(); } });
// ---- HP, MP and EXP
mountVitals($("vitalsHost"), {
  requestShare: () => shareBus.ask.share(), requestStop: () => shareBus.ask.stop(),
  vitals: () => settings.vitals, setVitals: (v) => { settings.vitals = { ...settings.vitals, ...v }; save(); },
  extra: () => { const m = mapReader.current, ss = sessions?.snapshot?.(); return { map: m ? { name: m.name, confidence: m.confidence } : undefined, session: ss ? { state: !ss.running ? "stopped" : ss.paused ? "paused" : "running", startedAt: ss.startedAt, elapsedMs: Math.round(ss.secs * 1000) } : undefined }; },
  onTick: (r, now) => { lastReading = r; hpmp.onReading(r, now); sessions.onReading(r); },   // every read, about 100 ms
  onReading: (r, now) => {
    const { alerts, presses, cleared } = evaluate(settings.rules, r, rulesState, now);
    for (const a of alerts) { if (covered(a, hpmp.config())) continue; const text = `${a.area.toUpperCase()} below ${a.below}${a.mode === "pct" ? " %" : ""}`; note(text); postAlert({ text, buff: "rule:" + a.id }); }
    for (const c of cleared) postAlert({ clear: true, buff: "rule:" + c.id });
    // Key presses are decided here; MWatch sends them only if its own key switch is on, the game is in front and its rate limit allows.
    for (const p of presses) {
      fetch("/api/mwatch/sendkey", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: p.key, rule: p.id }) })
        .then((r) => r.json().catch(() => ({})).then((j) => note(r.ok ? `asked MWatch to press ${p.key} (${p.area.toUpperCase()})` : `press ${p.key} not sent: ${j.error || r.status}`)))
        .catch(() => note(`press ${p.key} not sent: hub not reachable`));
    }
  },
});
function postAlert(body) { fetch("/api/overlay/alert", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => {}); }

// ---- rules
const rulesRoot = $("rulesHost");
const setRules = (fn) => { fn(settings.rules); settings = normalize(settings); save(); renderRules(); };
function ruleView(r) {
  const upd = (patch) => setRules((x) => { const i = x.list.findIndex((q) => q.id === r.id); x.list[i] = normalizeRule({ ...x.list[i], ...patch }); });
  const num = (e) => Number(/** @type {any} */ (e.target).value);
  return html`<div class="rule">
    <label>Area <select @change=${(e) => upd({ area: /** @type {any} */ (e.target).value })}>${AREAS.map((a) => html`<option value=${a} ?selected=${r.area === a}>${a.toUpperCase()}</option>`)}</select></label>
    <label>Below <select @change=${(e) => upd({ mode: /** @type {any} */ (e.target).value })}><option value="pct" ?selected=${r.mode === "pct"}>a percent</option><option value="value" ?selected=${r.mode === "value"}>a value</option></select></label>
    <label>${r.mode === "pct" ? "Percent" : "Value"} <input type="number" min="0" .value=${String(r.below)} @change=${(e) => upd({ below: num(e) })}></label>
    <label class="opt"><input type="checkbox" .checked=${r.on} @change=${(e) => upd({ on: /** @type {any} */ (e.target).checked })}> On</label>
    <label class="opt"><input type="checkbox" .checked=${r.alert} @change=${(e) => upd({ alert: /** @type {any} */ (e.target).checked })}> Alert</label>
    <label class="opt"><input type="checkbox" .checked=${r.press.enabled} @change=${(e) => upd({ press: { ...r.press, enabled: /** @type {any} */ (e.target).checked } })}> Press a key</label>
    <label>Key <input .value=${r.press.key} maxlength="12" size="6" @change=${(e) => upd({ press: { ...r.press, key: /** @type {any} */ (e.target).value } })}></label>
    <label>Cool-down s <input type="number" min="1" max="600" .value=${String(r.press.cooldownMs / 1000)} @change=${(e) => upd({ press: { ...r.press, cooldownMs: num(e) * 1000 } })}></label>
    <button @click=${() => setRules((x) => { x.list = x.list.filter((q) => q.id !== r.id); })}>Remove</button>
  </div>`;
}
function renderRules() {
  const R = settings.rules;
  draw(html`<section class="tile-surface" data-bento-def="1" data-closed aria-label="Rules">
    <h2>Rules</h2>
    <p class="note">Each rule watches one number from the status bar. Below your limit it raises the alert (drawn by MWatch over the game, and here). Nothing is pressed unless you switch key presses on below.</p>
    ${R.list.length ? R.list.map(ruleView) : html`<p class="note">No rules yet. Add one: for example HP below 30 %.</p>`}
    <div class="row"><button class="primary" @click=${() => setRules((x) => { if (x.list.length < 12) x.list.push(normalizeRule({})); })}>Add a rule</button></div>
    <div class="risk" role="note"><label class="opt"><input type="checkbox" .checked=${R.keysEnabled} @change=${(e) => setRules((x) => { x.keysEnabled = /** @type {any} */ (e.target).checked; })}>
      <b>Allow key presses (stop switch, off by default)</b></label>
      <p class="note">Risk: a key press is the same as you pressing the key. It only ever goes to your own game window, only for rules that have "Press a key" on, and never faster than the rule's cool-down. Many games forbid automated input in their rules; use it only where yours allows it and at your own risk. Untick this to stop every press at once.</p></div>
    <h3>What happened</h3>${log.length ? html`<ul class="note">${log.map((l) => html`<li>${l}</li>`)}</ul>` : html`<p class="note">Nothing yet.</p>`}
  </section>`, rulesRoot);
}

// ---- map
const mapRoot = $("mapHost"), clock = createMapClock();
let mapIndex = null, mapNames = new Map(), mapErr = "", lastRead = "", lastSent = {}, lastTry = null;
let mapBusy = /** @type {{ t0: number, frac: number, label: string } | null} */ (null);
/** The map list (static game data): kept in the shared cache (versioned), read in idle time after the first paint and when the Map tab opens, with a percentage line while it reads. */
async function loadMaps() {
  if (mapIndex || mapBusy) return;
  mapErr = ""; mapBusy = { t0: Date.now(), frac: 0.1, label: "Reading the map list" }; renderMap(); const tick = setInterval(renderMap, 250);
  try {
    const rows = await cached("maple-watch:maps", () => fetch("/data/game/maps.json").then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }), { version: "game-1", ttl: 24 * 3600e3 });
    if (mapBusy) { mapBusy.frac = 0.8; mapBusy.label = "Indexing " + rows.length + " maps"; }
    mapIndex = indexMaps(rows); mapNames = new Map(rows.map((m) => [m.id, m.name]));
  } catch (e) { mapErr = "Could not load the map list: " + /** @type {any} */ (e).message; }
  clearInterval(tick); mapBusy = null; renderMap();
}
/** The test box: shows what a typed title matches. It never touches the map clock, whose time is posted to the hub. */
function testMapTitle(text) {
  if (!mapIndex) return;
  lastRead = text || ""; lastTry = text ? matchMap(text, mapIndex) : undefined; renderMap();
}
// M11: the map comes from the minimap panel in the one shared capture (title letters checked against the minimap picture and the map list), about once per second.
const mapReader = createMapReader({ getFrame: () => fullFrame(), onChange: (m) => { if (!mapIndex) return; clock.push(m ? m.id : null, Date.now()); lastRead = m ? m.name : ""; renderMap(); } });
function renderMap() {
  const secs = Object.entries(clock.seconds()).sort((a, b) => b[1] - a[1]).slice(0, 10), cur = clock.current;
  draw(html`<section class="tile-surface" data-bento-def="1" data-closed aria-label="Map">
    <h2>Map</h2>
    <p class="note">The map's name is drawn by the game in the top-left of the minimap in the client's UI face, which is not in the game files, so it is read by letter shapes (tall, short, dropping, narrow, wide) and matched against the ${mapIndex?.length ?? "…"} game maps, which corrects it and keeps the time you spend on each map. It is read from the shared window about once a second; the box below only tests the correction.</p>
    <div class="mapnow">${cur != null ? mapNames.get(cur) : "No map yet"}</div>
    <label class="fld">Title as read (test) <input .value=${lastRead} placeholder="Henesys" @input=${(e) => testMapTitle(/** @type {any} */ (e.target).value)}></label>
    ${lastRead && lastTry === null ? html`<p class="note">That does not match one map clearly.</p>` : lastRead && lastTry ? html`<p class="note">Matches ${mapNames.get(lastTry.id)}.</p>` : nothing}
    <div id="mapProg" class="ui-lazy-status" ?hidden=${!mapBusy}></div>${mapErr ? errorBanner({ message: mapErr, onRetry: loadMaps }) : nothing}
    ${secs.length ? html`<table class="note"><thead><tr><th>Map</th><th>Seconds</th></tr></thead><tbody>${secs.map(([id, s]) => html`<tr><td>${mapNames.get(+id) ?? id}</td><td>${s}</td></tr>`)}</tbody></table>` : html`<p class="note">Time per map shows here once a map was read twice in a row.</p>`}
  </section>`, mapRoot);
  const prog = $("mapProg"); if (prog && !mapBusy) draw(nothing, prog); else if (prog && mapBusy) drawProgress(prog, { status: "loading", fraction: mapBusy.frac, label: mapBusy.label, startedAt: mapBusy.t0, error: "" }, Date.now(), loadMaps);
}
// the seconds counted so far go to the hub once a minute (only what is new)
setInterval(() => {
  const now = clock.seconds(), maps = [];
  for (const [id, s] of Object.entries(now)) { const d = s - (lastSent[id] || 0); if (d > 0 && maps.length < 20) { maps.push({ id: +id, seconds: Math.min(3600, d) }); lastSent[id] = s; } }
  if (maps.length) fetch("/api/watch/map-time", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ profile: PROFILE_ID, maps }) }).catch(() => {});
}, 60_000);

renderRules(); renderMap();
wheelNumbers();   // the plain number boxes (sound timings, rules, level, recording) scroll like the others
pagePrefetch().add("maple-watch:maps", () => loadMaps());   // collapsed: read in browser idle time after the first paint
loadMaps();

// ---- the one Overlay tab (auras, readout, HP/MP alerts, screen, session bar), the rest of the tabs
const hpmp = createHpMp({ profile: PROFILE_ID, onLog: note });
// a held alert has nothing to clear it once reading stops or the page closes
readingGate.subscribe((on) => { if (!on) hpmp.clearHeld(); });
addEventListener("pagehide", () => { hpmp.clearHeld(); brCore.stopNags(); });
const monitor = startCaptureMonitor({ frames: () => brCore.frameCount, readMs: () => readCost().readMs });
onFps((f) => mapReader.setIntervalMs(periodMs(mapFps(f, getShed()))));   // the map follows the parse rate, up to 4 a second
onShed(() => mapReader.setIntervalMs(periodMs(mapFps(getFps(), getShed()))));
const shortcutsCard = mountHotkeys($("hotkeysHost"), { profile: PROFILE_ID });
const sessions = mountSessions($("sessionsHost"), { onQuickReset: resetSession, profile: PROFILE_ID, currentMap: () => ({ id: clock.current, name: clock.current != null ? mapNames.get(clock.current) || "" : "" }) });
const openHistory = () => { sessions.load(); const d = /** @type {HTMLDialogElement} */ ($("historyDlg")); if (!d.open) d.showModal(); };
const overlayDeps = {
  barHost: $("barHost"), openHistory,
  // what a saved profile takes from outside the overlay document (profile-cards.mjs)
  reader: { get: () => ({ ...settings.vitals }), set: (v) => { settings = normalize({ ...settings, vitals: v }); save(); } },
  rules: { get: () => structuredClone(settings.rules), set: (r) => { settings = normalize({ ...settings, rules: r }); save(); renderRules(); } },
  shortcuts: { get: () => ({ ...hotkeyKeys() }), set: (k) => shortcutsCard.restore(k) }, redrawBuffs: drawBuffs,
  profile: PROFILE_ID, sessions, hpmp, monitor, brCore, setBuffAlerts, readCost, lastRead: readRecords, buffReads, expStats, expAnchor,
  reading: () => lastReading,
  liveBuffs: () => (fullFrame() ? brCore.preset().buffs.flatMap((buff, i) => (statusOf[i]?.cls === "on" ? [{ buff, left: leftOf(i) ?? NaN, duration: realDur(buff), slot: posNow[i]?.x ?? 0 }] : [])).sort((a, b) => a.slot - b.slot) : null),
  grab: () => { const c = fullFrame(); return c ? { source: c, hi: rawFrame()?.source, w: c.width, h: c.height } : null; },
  shareState: () => !!fullFrame(), askShare: () => shareBus.ask.share(),
  mapRead: () => ({ name: mapReader.current?.name || (clock.current != null ? mapNames.get(clock.current) || "" : "") }),
  mapRecord: () => mapReader.lastRead(),
  setVitalsAreas, setMapHint: (r) => mapReader.setHint(r),
  mapLayout: () => mapReader.status.layout || "none",
  mapInfo: () => { const m = mapReader.current, name = m?.name || (clock.current != null ? mapNames.get(clock.current) || "" : ""); return { name, confidence: m ? m.confidence : null, state: !name ? "none" : m && m.confidence >= 0.9 ? "ok" : "warn" }; },
};
const overlayTab = mountOverlayTab($("overlayHost"), overlayDeps);
// Browser alerts only ever have something to draw while the window is shared: their drawing modules are loaded at the first share.
const alertDeps = { doc: () => overlayTab.store.doc, values: createValues(overlayDeps), reading: () => lastReading, sharing: () => !!fullFrame(), perHour: () => sessions.snapshot().perHour ?? null,
  chime: playChosen, canvas: pipCanvas, goneBuffs: () => Object.keys(nags).map(Number) };
let alertsStarted = false;
shareBus.on((stream) => { if (!stream || alertsStarted) return; alertsStarted = true; import("/maple-watch/js/browser-alerts.mjs").then((m) => m.startBrowserAlerts(alertDeps), () => { alertsStarted = false; }); });
initTabs({ onHistory: openHistory, onShow: (id) => { loadMaps(); if (["setup", "alerts", "vitals"].includes(id)) overlayTab.show(id); } });
settleLayout($("watch-grid"), { quietMs: 60 });   // T15: safety net only: reveals once the grid reported its first pack plus a short quiet time (the causes are reserved below)
// One window, no page scroll: every tab fills the window below its own top edge (CSS `.ui-cols`, `.ui-shell-pages`); the footer and jump buttons are hidden here.
document.body.dataset.shell = "fit";
const tabOfHash = () => { document.body.dataset.tab = location.hash.slice(1) || "setup"; };
tabOfHash(); window.addEventListener("hashchange", tabOfHash);
const fitShell = () => { for (const e of /** @type {NodeListOf<HTMLElement>} */ (document.querySelectorAll(".ui-cols, .ui-shell-pages"))) if (e.offsetParent) e.style.setProperty("--top", `${Math.round(e.getBoundingClientRect().top + window.scrollY)}px`); };
window.addEventListener("resize", fitShell); window.addEventListener("hashchange", () => setTimeout(fitShell, 150)); setInterval(fitShell, 1500);
