# Maple Watch

**Buffs, HP, MP, EXP and the map from one shared screen, with alerts and an overlay you design yourself.**

Maple Watch is a web page for MapleStory Classic. It reads only the game window you choose to share: nothing is injected and no game memory is read. [MWatch](https://github.com/or1n/or1ns-web-msclassic-mwatch) is its Windows companion, which draws the result over the game.

![How Maple Watch works](docs/diagrams/maple-watch.svg)

## What it does

| Tab | For |
|---|---|
| Setup | Share the game, check what was read, place the watch areas, shortcuts |
| Alerts | Buff, HP, MP and EXP alerts: potion icon and key, text, effects, sounds, which buffs to track |
| UI | The panel over the game: HP, MP, EXP and details, backgrounds, bar styles, padding, letter spacing, buff row |

Each tab keeps its own named **profiles**, so a set-up can be saved and loaded back.

![Alerts tab](docs/screenshots/tab-alerts.png)

![UI tab](docs/screenshots/tab-ui.png)

![Setup tab](docs/screenshots/tab-setup.png)

## With or without MWatch

- **With MWatch:** the overlay is drawn on the game window and the sounds come from MWatch.
- **Without it:** sounds play in the browser, and a small window that stays on top shows the alerts.

MWatch draws the same overlay with its own code; both are checked against shared test vectors.

![The panel as MWatch draws it](docs/screenshots/mwatch-drawing.png)

## Running it

Maple Watch is one app of the [MSClassic suite](https://github.com/or1n/or1ns-web-apps): the hub serves this folder at `/hub/maple-watch.html` and keeps the data, and the shared design and scripts come from the suite. Clone the suite with its submodules, start the hub, and open the page.

```powershell
git clone --recurse-submodules https://github.com/or1n/or1ns-web-apps
```

## Layout of the code

- `web/`: the page, the overlay renderers, the frame readers' workers and styles. Plain ES modules drawn with lit-html, under Trusted Types and a strict CSP.
- `formulas/`: screen readers, overlay rules and layout maths, pure and tested.
- `routes-*.mjs`: the hub routes for the overlay, alerts, readings, the MWatch link, sessions and shortcuts.

Tests run with `node --test "msclassic/apps/maple-watch/**/*.test.mjs"` from the suite.

## Key presses

A rule can ask MWatch to press a key. This is off by default, has its own stop switch, and may be against a game's rules: use it only where they allow it, at your own risk.

Game pictures and names belong to Nexon. This is a fan project and is not affiliated with or endorsed by Nexon.
