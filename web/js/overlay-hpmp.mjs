// HP / MP alerts per profile (/api/alerts/hpmp): the data, the save and the live alert step, without a card. The Overlay editor draws the controls;
// this keeps what hpmp-alerts.mjs did: on/off, threshold %, potion picture, key and text, and raising/clearing the alert on the game from every read (about 100 ms).
import { stepThreshold, pctOf, IDLE } from "../../formulas/watch-threshold.mjs";

// ?dry (browser checks): nothing is saved and nothing is raised on the game.
const dry = () => new URLSearchParams(globalThis.location?.search).has("dry");
const post = (body) => dry() ? Promise.resolve() : fetch("/api/overlay/alert", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => {});
/** @param {{ profile: string, onLog?: (t: string) => void, onStatus?: (s: { state: string, text: string }) => void }} o */
export function createHpMp({ profile, onLog, onStatus = () => {} }) {
  let cfg = { hp: { on: false, below: 30, itemId: 0, icon: "", key: "", text: "Low HP" }, mp: { on: false, below: 20, itemId: 0, icon: "", key: "", text: "Low MP" } };
  const live = { hp: IDLE, mp: IDLE }; let timer = 0;
  const say = (state, text) => onStatus({ state, text });
  let loaded = false, loading = /** @type {Promise<boolean> | null} */ (null);
  /** True once the stored config is here; a failed load can be tried again. */
  function load() {
    if (loaded) return Promise.resolve(true);
    return (loading ??= (async () => {
      try { const r = await fetch(`/api/alerts/hpmp?profile=${encodeURIComponent(profile)}`); if (r.ok) { cfg = await r.json(); loaded = true; say("saved", "Loaded"); } else say("error", `HP/MP alerts not loaded (${r.status})`); }
      catch { say("error", "HP/MP alerts not loaded: the hub is not running"); }
      loading = null; return loaded;
    })());
  }
  async function save() {
    say("saving", "Saving…");
    if (dry()) return say("saved", "Not saved (dry run)");
    try {
      const r = await fetch("/api/alerts/hpmp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ profile, hp: cfg.hp, mp: cfg.mp }) });
      if (r.ok) { const j = await r.json(); cfg = { hp: j.hp, mp: j.mp }; say("saved", `Saved ${new Date().toLocaleTimeString()}`); } else say("error", `HP/MP alerts not saved (${r.status})`);
    } catch { say("error", "HP/MP alerts not saved: the hub is not running"); }
  }
  /** Change one of hp / mp; saved 500 ms later; switching off clears a raised alert at once. */
  function change(k, patch) {
    // never on the defaults: saving them would wipe the stored potion picture, key and text
    if (!loaded) { load().then((ok) => { if (ok) change(k, patch); }); return; }
    cfg = { ...cfg, [k]: { ...cfg[k], ...patch } }; say("saving", "Saving…"); clearTimeout(timer); timer = /** @type {any} */ (setTimeout)(save, 500);
    if (patch.on === false && live[k].on) { live[k] = IDLE; post({ clear: true, buff: "hpmp:" + k }); }
  }
  /** One reading of the status bar: the same step as the buff alerts. */
  function onReading(r, now = Date.now()) {
    for (const k of /** @type {const} */ (["hp", "mp"])) {
      const c = cfg[k]; if (!c.on || !r?.[k]) continue;
      const res = stepThreshold(live[k], { reading: pctOf(r[k].cur, r[k].max), below: c.below, now }); live[k] = res.state;
      if (res.event === "on") { onLog?.(`${k.toUpperCase()} below ${c.below} %`); post({ text: c.text, buff: "hpmp:" + k, icon: c.icon ? new URL(c.icon, location.href).href : "", key: c.key, hold: true }); }
      else if (res.event === "off") { onLog?.(`${k.toUpperCase()} back above ${c.below} %`); post({ clear: true, buff: "hpmp:" + k }); }
    }
  }
  /** Sharing stopped or the page closes: nothing will ever clear a raised alert, so it is cleared now. */
  function clearHeld() {
    for (const k of /** @type {const} */ (["hp", "mp"])) { if (live[k].on) post({ clear: true, buff: "hpmp:" + k }); live[k] = IDLE; }
  }
  async function potions(kind, q) {
    try { const r = await fetch(`/api/watch/restore-items?kind=${kind}&q=${encodeURIComponent(q)}`); return r.ok ? (await r.json()).items || [] : []; } catch { return []; }
  }
  return { load, change, onReading, clearHeld,potions, config: () => cfg, state: () => ({ hp: live.hp.on, mp: live.mp.on }), setOn: (k, on) => change(k, { on }) };
}
