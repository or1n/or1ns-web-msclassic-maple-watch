// The followed profile changed: push that profile's session state, HP/MP alerts and shortcuts to MWatch.
import { createPrefDocs } from "../hub/lib/prefs-doc.mjs";
import * as T from "../hub/lib/training-sessions.mjs";
import { normalizeAlerts } from "./formulas/vitals-alert.mjs";
import { normaliseHotkeys } from "./formulas/hotkeys.mjs";
import { broadcast } from "./routes-live.mjs";

const store = createPrefDocs();

/** @param {any} db @param {string} profile */
export function followProfile(db, profile) {
  broadcast("app", "session", { profile, paused: !!(db && T.active(db, profile)?.paused_at) });
  broadcast("app", "hpmp", normalizeAlerts(store.read(profile, "maple-watch-alerts").doc));
  broadcast("app", "hotkeys", { keys: normaliseHotkeys(store.read(profile, "maple-watch-hotkeys").doc) });
}
