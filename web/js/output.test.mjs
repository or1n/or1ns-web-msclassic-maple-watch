import test from "node:test";
import assert from "node:assert/strict";
import { ownerFor, onOwner, setApps, appOwns, speechMs } from "./output.mjs";
import { readingsOf, stepAlerts } from "./alert-watch.mjs";

test("one owner at a time: MWatch when it is connected, else the browser", () => {
  assert.equal(ownerFor(0), "browser"); assert.equal(ownerFor(2), "app");
  const seen = []; onOwner((o) => seen.push(o));
  setApps(1); setApps(1); assert.equal(appOwns(), true); setApps(0);
  assert.deepEqual(seen, ["browser", "app", "browser"]);
  assert.ok(speechMs("Recast Haste") > speechMs("Hi"));
});

test("browser mode: an HP alert chimes when it appears and on its repeat, buff alerts are left alone", () => {
  const els = [
    { id: "hp", kind: "alert", on: true, trigger: { source: "hp", when: "below", pct: 30 }, repeat: { everyMs: 300, sound: true } },
    { id: "buff", kind: "alert", on: true, trigger: { source: "buff", when: "ends" }, repeat: { everyMs: 0, sound: true } },
  ];
  const memory = new Map(); let chimes = 0, t = 0, on = [];
  for (const cur of [80, 20, 20, 20, 20, 80]) { t += 100; const r = stepAlerts(els, readingsOf({ hp: { cur, max: 100 } }), t, memory); if (r.chime) chimes++; on.push(r.on.join()); }
  assert.equal(chimes, 2);
  assert.deepEqual(on, ["", "hp", "hp", "hp", "hp", ""]);
});
