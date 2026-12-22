# MSClassic Maple Watch (or1ns-web-msclassic-maple-watch)

**Buffs, HP, MP, EXP and the map from one shared screen**

Maple Watch reads only the game window you choose to share: nothing is injected and no game memory is read. It is a page of the MSClassic hub (`/hub/maple-watch.html` on port 8770), which serves this folder and keeps the data; the MWatch Windows app draws the overlay.

**Stack.** Plain ES modules drawn with lit-html (Trusted Types, strict CSP) and the shared design system; frames are read in the browser and in Web Workers. Routes and state are served by the hub (Node 26, `node:http`, `node:sqlite`).

## Folders
- `web/`: the pages, scripts, overlay renderers, workers and styles.
- `formulas/`: screen readers, overlay rules and vitals maths, with tests.
- `routes-*.mjs`: overlay, alerts, readings, MWatch link, sessions and shortcuts.

Run it by starting the hub. Test with `node --test "msclassic/apps/maple-watch/**/*.test.mjs"` from `web-apps`.

## Screenshots

Maple Watch timers: presets, buffs and alert sounds.

<img src="docs/screenshots/timers.png" width="900" alt="Maple Watch timers">

Overlay: designing the recast alert that is drawn on the game window.

<img src="docs/screenshots/overlay.png" width="900" alt="Overlay">

### Maple Watch: tabs, one capture, sessions
The page captures the MapleStory window once and reads everything from that capture: HP, MP, EXP, buff icons and the map name (from the minimap panel at the top left). The areas are read every 100 ms off the main thread; only the preview picture is 1 fps. MWatch (Windows) only draws the overlay and sends keys.

![Maple Watch overview](docs/diagrams/maple-watch.svg)

- **Maple Watch tabs now:** Overlay (the one overlay: session bar, screen frame with the 1 a second game picture, auras with handles, "what was read" boxes, aura list and property editor for buffs, HP, MP, readout, map and session, watched area with anchor, parse rate and capture status; saved as the v3 document through `/api/overlay`, code in `web/js/overlay-*.mjs`), Preset (share, buff preset), Readers (HP/MP/EXP reader areas, rules, shortcuts, map) and Sessions. The older text below describes the tabs before this change.
- **Tabs:** Buffs (the buff reader, plus the buff alert layout: icon and key scale together, placed top, bottom, left, right or overlapping, with a chosen order, and the alert look: text, effects, parts, animation), Vitals (HP, MP and EXP areas, the HP and MP alerts with their own saved layout, rules, shortcuts and the map, in the same two-column grid as Buffs) and Sessions. Old links (#watch, #overlay, #alerts, #rules, #map, #design) still open the right tab. Buff alerts and HP/MP alerts share ONE alert design (`design` in `/api/overlay`; the old `hpmpDesign` is read as that one design and a different old one is kept under `legacy.hpmpDesign`), made with the editor `web/js/alert-layout.mjs` (a live, animated preview); MWatch draws it with the same renderer. `/api/overlay` also holds `parts` (buff alerts on/off) and `parseFps` (1 to 10, default 5): the Vitals tab card "Overlay parts and parse rate" switches buff alerts, HP alert, MP alert and the HP/MP/EXP readout (together or each on its own; `show` and `mode` in `/api/vitals/layout`), and sets how often the shared game window is read (HP/MP/EXP and buffs at the chosen rate, the map at most 2 a second). The page shows the measured cost (ms a read, share of one core) and lowers the rate, saying so, when a read is too slow. Pure code: `formulas/overlay-config.mjs`, `formulas/parse-rate.mjs`, `web/js/parse-rate-store.mjs`.
- **HP and MP alerts:** a threshold in percent, an icon chosen from every use item that restores HP or MP, and the key to press. The alert shows below the threshold and goes away on the first reading above it, like a re-cast buff (one shared detector, `formulas/watch-threshold.mjs`).
- **Training sessions:** map, time, EXP per hour and drops. Quick reset (Ctrl+Shift+R) and pause or resume (Ctrl+Shift+P, for AFK or repotting) work in the page and in MWatch. Meso tracking is a later step (roadmap M9).
- **Rules:** screen capture only, nothing injected, no game memory read; styling from `shared/design`.

### Maple Watch: buff reader, rules and map clock
Reads only the game window you choose to share and turns it into recast alerts. The watched area shows the buff icons it looks for.

<img src="docs/screenshots/f8-watched-area.png" width="456" alt="Watched area">

Presets hold the buffs you track.

<img src="docs/screenshots/f9-preset.png" width="456" alt="Preset">

Add buffs from the game's own list.

<img src="docs/screenshots/f10-add-buffs.png" width="456" alt="Add buffs">

Each buff in the preset, with its time and alert.

<img src="docs/screenshots/f11-buffs-in-preset.png" width="456" alt="Buffs in this preset">

Rules alert below a percent or value; key presses are off by default behind a stop switch.

<img src="docs/screenshots/f12-rules.png" width="900" alt="Rules">

The map clock.

<img src="docs/screenshots/f13-map.png" width="900" alt="Map">

*Used by:* the MWatch Windows app and the overlay use these presets and rules.

