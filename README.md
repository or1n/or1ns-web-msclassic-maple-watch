# Maple Watch

**Buffs, HP, MP, EXP and the map from one shared screen, with alerts and an overlay you design yourself**

![Node 26](https://img.shields.io/badge/Node_26-5FA04E?style=flat-square&logo=nodedotjs&logoColor=white) ![lit-html](https://img.shields.io/badge/lit--html-324FFF?style=flat-square&logo=lit&logoColor=white) ![no build step](https://img.shields.io/badge/no_build_step-555555?style=flat-square) [![Apache 2.0](https://img.shields.io/badge/licence-Apache_2.0-blue?style=flat-square)](LICENSE)

[What it does](#what-it-does) · [Features](#features) · [How it is built](#how-it-is-built) · [Run](#run) · [Security](#security) · [Credits](#credits-and-licence)

<img src="docs/screenshots/tab-setup.png" width="900" alt="Maple Watch setup tab">

## What it does

The share stays on while you move between the page's tabs, and an app update waits until you stop sharing. It reads only the game window you choose to share: nothing is injected and no game memory is read. The browser always makes you pick the window yourself; with MWatch running the page names the right one and warns when the shared picture is not the game. [MWatch](https://github.com/or1n/or1ns-web-msclassic-mwatch) is its Windows companion, which draws the result over the game.

## Features

| Tab | What you get |
| --- | --- |
| **Setup** | Share the game, check what was read, place the watch areas, set shortcuts |
| **Alerts** | Buff, HP, MP and EXP alerts: icon and key, text, effects, sounds, which buffs to track |
| **UI** | The panel over the game: style presets (Game, White, Compact, Minimal, Top strip, Outline), bar styles, backgrounds, text placement, padding, spacing, the buff row and a cover that hides the game's EXP |
| **Sessions** | Live EXP per hour, time and drops per map, with pause and quick reset |

The Alerts tab also adds a clock (24 or 12 hour, date or own pattern). The EXP cover on the UI tab hides the EXP on the game window with an empty status bar, one of 30 ready-made covers, a picture or text. Each tab keeps its own named profiles. MWatch follows the profile the page used last. With MWatch the overlay is drawn on the game window; without it, sounds play in the browser and a small always-on-top window shows the alerts.

### Alerts

Each alert has its own icon, text, key hint, place, effects and sound. MWatch draws it over the game.

| Alert | Shows when | Default look |
| --- | --- | --- |
| **HP low** | HP drops below 30 % | Potion and key, appears once, silent |
| **HP danger** | HP drops below 15 % | Bigger, red glow, chime every 1.5 s |
| **MP low** | MP drops below 20 % | Potion and key, appears once, silent |
| **MP danger** | MP drops below 8 % | Bigger, red glow, chime every 1.5 s |
| **Buff ends** | A tracked buff runs out | Icon, key and name; pulses, with sound |
| **EXP low** | EXP per hour drops under your number | Text, pulses, with sound |

Every percentage can be changed. Each tracked buff has its own switches for sound, spoken name and the alert over the game.

<img src="docs/screenshots/alert-hp.png" width="440" alt="HP alert over the character: potion and key"> <img src="docs/screenshots/alert-mp.png" width="440" alt="MP alert over the character: potion and key">

### The panel, your way

Untick what you do not need and the panel shrinks around what is left. Drag it, or pick one of nine places.

| Playing | Panel |
| --- | --- |
| Grinding | <img src="docs/screenshots/overlay-exp-only.png" width="520" alt="EXP bar with EXP per hour, gained and session time"> |
| Bossing | <img src="docs/screenshots/overlay-hp-mp-corner.png" width="520" alt="Only HP and MP, in the top left corner"> |
| Max level | <img src="docs/screenshots/overlay-no-exp.png" width="520" alt="HP, MP and details without EXP"> |
| Clean bars | <img src="docs/screenshots/overlay-bars-only.png" width="520" alt="Bars without numbers or percentages"> |

<details>
<summary><b>Style presets (4)</b></summary>
<br>

<img src="docs/screenshots/overlay-compact.png" width="440" alt="Compact preset"> <img src="docs/screenshots/overlay-minimal.png" width="440" alt="Minimal preset">

<img src="docs/screenshots/overlay-top-strip.png" width="440" alt="Top strip preset"> <img src="docs/screenshots/overlay-wood.png" width="440" alt="Wood background">

</details>

<details>
<summary><b>More screenshots (4)</b></summary>
<br>

<img src="docs/screenshots/tab-alerts.png" width="900" alt="Alerts tab">

<img src="docs/screenshots/alerts-cover.png" width="460" alt="The Hide the game's EXP card on the UI tab">

<img src="docs/screenshots/tab-ui.png" width="900" alt="UI tab">

<img src="docs/screenshots/mwatch-drawing.png" width="900" alt="The panel as MWatch draws it">

</details>

## How it is built

<img src="docs/diagrams/maple-watch.svg" width="900" alt="How Maple Watch works">

| Layer | How |
| --- | --- |
| **Front end** | Plain ES modules drawn with lit-html; Trusted Types and a strict Content-Security-Policy; workers for screen reading |
| **Back end** | Hub routes (`routes-*.mjs`) for overlay, alerts, readings, sessions, shortcuts and the MWatch link |
| **Maths** | Pure, tested screen readers and layout rules in `formulas/`; MWatch is checked against the same test vectors |
| **Speed** | Buffs, HP, MP and EXP 10 to 20 times a second on automatic, or a rate from 10 to 30 you set; the map once a second |
| **Safety** | Screen capture only, with your consent; the hub answers only on your PC |

## Run

The hub serves this folder at `/maple-watch/`, and the shared scripts come from the suite. Needs **Node 26**.

```powershell
git clone --recurse-submodules https://github.com/or1n/or1ns-web-apps
```
```powershell
node or1ns-web-apps/msclassic/apps/hub/server.mjs
```

Tests: `node --test "msclassic/apps/maple-watch/**/*.test.mjs"`.

## Security

A rule can ask MWatch to press a key. This is **off by default**, has its own stop switch, and may be against a game's rules: use it only where they allow it, at your own risk.

Troubleshooting pictures (crops of the watched area saved by the hub) are **off** until you tick the box under "If it lags or misses a buff". Frames dropped in a recording review are moved aside inside the recording folder, not deleted.

## Related

**MSClassic suite:** [Hub](https://github.com/or1n/or1ns-web-msclassic-hub) · [Sin Builder](https://github.com/or1n/or1ns-web-msclassic-sin-builder) · [Scroll Lab](https://github.com/or1n/or1ns-web-msclassic-scroll-lab) · [Market](https://github.com/or1n/or1ns-web-msclassic-market) · [NX Portfolio](https://github.com/or1n/or1ns-web-msclassic-nx-portfolio) · [MWatch](https://github.com/or1n/or1ns-web-msclassic-mwatch) · [Chrome extension](https://github.com/or1n/or1ns-web-msclassic-market-chromium-extension) · [Tray](https://github.com/or1n/or1ns-web-msclassic-tray)

[All repositories](https://github.com/or1n/or1ns-web-apps) · [Shared UI library](https://github.com/or1n/or1ns-web-shared)

## Credits and licence

Game pictures and names belong to **Nexon**. This is a fan project, not affiliated with or endorsed by Nexon.

Code and design by or1n, under the [Apache License 2.0](LICENSE) ([NOTICE](NOTICE)). Third-party material is listed in [CREDITS.md](CREDITS.md) and keeps its own terms.

<!-- shared:begin -->
> [!NOTE]
> **How this is made.** I'm a software developer (or1n). I build and learn in the open and use AI coding assistants, mainly Claude (Anthropic), to draft, review and explain code. I design, test and decide every change myself.
<!-- shared:end -->
