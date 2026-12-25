// The Profiles card of each overlay tab: what it saves and how it is put back (shared/js/saved-profiles.mjs draws it).
import { createProfiles, profilesCard } from "/shared/js/saved-profiles.mjs";
import { takeElements, putElements, buffSettings, mergeBuffs } from "/maple-watch/js/profile-data.mjs";

const HINT = {
  setup: "Saves this tab: watch areas, reading speed, icon size, reader settings and shortcuts.",
  alerts: "Saves every alert as it is now, the buffs you track with their keys and sounds, the rules and the sound settings.",
  vitals: "Saves the whole Vitals panel: what it shows, where it sits and its look.",
};
const SOUND_FIELDS = ["sound", "repeatMs", "voiceMs"];   // the controls keep their own value in the browser: setting it and firing change applies it

/** @param {{ store: any, deps: any, toast: Function, confirm: (title: string, text: string, ok: string) => Promise<boolean>, redraw: () => void, refresh: () => void }} o */
export function createProfileCards({ store, deps, toast, confirm, redraw, refresh }) {
  const field = (id) => /** @type {HTMLInputElement | null} */ (document.getElementById(id));
  const parts = {
    setup: {
      take: () => ({ watch: store.doc.watch, parseFps: store.doc.parseFps, screen: store.doc.screen, reader: deps.reader.get(), keys: deps.shortcuts.get() }),
      async apply(d) {
        store.mutate("Load profile", (x) => { if (d.watch) x.watch = structuredClone(d.watch); if (d.parseFps) x.parseFps = d.parseFps; if (d.screen) x.screen = structuredClone(d.screen); });
        const b = d.watch?.areas?.buff; if (b) deps.brCore.setArea({ x: b.x / 100, y: b.y / 100, w: b.w / 100, h: b.h / 100 });
        if (d.watch?.iconPx) deps.brCore.setIconPx(d.watch.iconPx);
        if (d.reader) deps.reader.set(d.reader);
        if (d.keys && !(await deps.shortcuts.set(d.keys))) toast("Shortcuts were not restored: the hub did not take them", { tone: "warn" });
      },
    },
    alerts: {
      take: () => ({
        ...takeElements(store.doc, "alert"), buffs: deps.brCore.preset().buffs.map(buffSettings), rules: deps.rules.get(),
        sound: Object.fromEntries(SOUND_FIELDS.map((id) => [id, field(id)?.value ?? ""])), gauges: deps.hpmp.config(),
      }),
      apply(d) {
        for (const k of ["hp", "mp"]) if (d.gauges?.[k]) deps.hpmp.change(k, d.gauges[k]);
        store.mutate("Load profile", (x) => putElements(x, "alert", d));
        const p = deps.brCore.preset(); p.buffs = mergeBuffs(p.buffs, d.buffs); deps.brCore.save(); deps.redrawBuffs();
        if (d.rules) deps.rules.set(d.rules);
        for (const id of SOUND_FIELDS) { const el = field(id); if (el && d.sound?.[id]) { el.value = d.sound[id]; el.dispatchEvent(new Event("change")); } }
      },
    },
    vitals: {
      take: () => takeElements(store.doc, "panel"),
      apply: (d) => store.mutate("Load profile", (x) => putElements(x, "panel", d)),
    },
  };
  const cards = Object.fromEntries(Object.entries(parts).map(([id, part]) => [id, { profiles: createProfiles({ key: `mw.profiles.v1.${id}` }), part }]));
  return (/** @type {"setup" | "alerts" | "vitals"} */ id) => {
    const { profiles, part } = cards[id];
    return profilesCard({ profiles, hint: HINT[id], take: part.take, apply: async (d) => { await part.apply(d); refresh(); }, toast: (t, o) => toast(t, o), confirm, redraw });
  };
}
