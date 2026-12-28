// Property cards of the two elements that are always there: "current time" and the EXP cover.
import { html, nothing, ref } from "/shared/js/view.mjs";
import { TEMPLATES, drawTemplate } from "./exp-covers.mjs";
import { coverRects, templatePictures } from "../overlay-static.mjs";
import { formatClock } from "/shared/js/clock-format.mjs";
import { tilePicker } from "/shared/js/tile-picker.mjs";
import { nudgePad } from "/shared/js/nudge-pad.mjs";
import { CLOCK_SOURCES, CLOCK_FORMATS, COVER_FILLS, COVER_IMAGE_MAX } from "/formulas/overlay-v4.mjs";

// a wide time: the layout estimates the box from the number of characters
const WIDE = { y: 2026, mo: 9, d: 30, wd: 3, h: 22, mi: 48, s: 48 };
export const clockSample = (c) => (c.source === "session" ? "10:00:00" : formatClock(WIDE, c)).slice(0, 80);
const SOURCE_NAME = { local: "This computer's time", utc: "UTC", session: "Session timer" };
const FORMAT_NAME = { time: "Time", date: "Date and time", weekday: "Weekday and time", custom: "Own pattern" };
const FILL_NAME = { template: "Ready-made cover", image: "A picture", text: "Own text" };

const select = (label, value, list, names, set) => html`<label class="field">${label}<select class="select" @change=${(e) => set(e.target.value)}>${list.map((v) => html`<option value=${v} ?selected=${v === value}>${names[v]}</option>`)}</select></label>`;
const check = (label, on, set, hint = "") => html`<label class="opt" title=${hint}><input type="checkbox" .checked=${on} @change=${(e) => set(e.target.checked)}> ${label}</label>`;

export function clockBasic(k) {
  const c = k.el().clock, set = (patch) => k.edit("clock", (e) => { Object.assign(e.clock, patch); e.parts.text.str = clockSample(e.clock); });
  return html`${select("Time from", c.source, CLOCK_SOURCES, SOURCE_NAME, (source) => set({ source }))}
    ${c.source === "session" ? nothing : select("Shows", c.format, CLOCK_FORMATS, FORMAT_NAME, (format) => set({ format }))}
    ${c.source === "session" || c.format === "custom" ? nothing : check("12-hour (AM / PM)", c.hour12, (hour12) => set({ hour12 }))}
    ${c.format === "custom" && c.source !== "session" ? html`<label class="field">Pattern<input class="input" maxlength="40" .value=${c.pattern} @input=${(e) => set({ pattern: e.target.value })}></label>
      <p class="note">HH or h: hour, mm: minute, ss: second, tt: AM / PM, dddd: weekday, d, MMM, yyyy: date.</p>` : check("Show seconds", c.seconds, (seconds) => set({ seconds }))}
    ${k.num("Text size (% screen)", "parts.text.size", 0.5, 30, 0.1)}`;
}

/** PNG, JPEG or GIF by its first bytes. */
export const isPicture = (b) => (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) || (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) || (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38);

/** The file as a small PNG data address (re-encoded, so nothing but pixels is kept). */
async function smallPng(file) {
  if (file.size > 2 * 1024 * 1024) throw new Error("The picture is over 2 MB.");
  if (!isPicture(new Uint8Array(await file.slice(0, 4).arrayBuffer()))) throw new Error("Only PNG, JPEG or GIF pictures.");
  const bmp = await createImageBitmap(file);
  for (let max = 320; max >= 40; max = Math.floor(max * 0.75)) {
    const s = Math.min(1, max / Math.max(bmp.width, bmp.height)), c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(bmp.width * s)); c.height = Math.max(1, Math.round(bmp.height * s)); c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    const url = c.toDataURL("image/png"); if (url.length <= COVER_IMAGE_MAX) return url;
  }
  throw new Error("The picture cannot be made small enough.");
}

// each choice is drawn by the same code that draws it over the game, at 2 screen px per game px: the gauge only, 117 x 16
const PREVIEW = { x: 0.076, y: 0.004, unit: 0.002, split: 20 }, TILE = { w: 234, h: 32 };
function paint(id, cv) {
  const again = () => paint(id, cv), g = cv.getContext("2d"), [r] = coverRects({ bar: true }, 1000, 1000, PREVIEW);
  g.clearRect(0, 0, cv.width, cv.height);
  drawTemplate(g, id, [{ ...r, x: 0, y: 0 }], 2, templatePictures(again));
}
const templates = (chosen, set) => tilePicker({ label: "Ready-made covers", all: "All covers", chosen, items: TEMPLATES.map((t) => ({ id: t.id, name: t.name, title: t.about })), onPick: (template) => set({ template }), paint, width: TILE.w, height: TILE.h });

export function coverBasic(k, toast) {
  const c = k.el().cover, set = (patch) => k.edit("cover", (e) => { Object.assign(e.cover, patch); });
  const upload = async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; try { set({ image: await smallPng(f), fill: "image" }); toast("Picture added", { tone: "ok" }); } catch (err) { toast(err.message, { tone: "warn" }); } };
  return html`<p class="note" role="status">${c.at ? "Placed on the EXP the reader found. It follows the game window." : "Not placed yet: share the game window once with EXP visible, and the cover moves onto it."}</p>
    <div class="ui-checks ui-checks--3" role="group" aria-label="What is hidden">${check("EXP number", c.number, (number) => set({ number }))}${check("Percentage", c.percent, (percent) => set({ percent }))}${check("EXP gauge", c.bar, (bar) => set({ bar }))}</div>
    ${select("Cover with", c.fill, COVER_FILLS, FILL_NAME, (fill) => set({ fill }))}
    ${c.fill === "template" ? templates(c.template, set) : nothing}
    ${c.fill === "image" ? html`<label class="field">Picture (stays on this computer)<input class="input" type="file" accept="image/png,image/jpeg,image/gif" @change=${upload}></label>${c.image ? html`<button type="button" class="btn btn--sm" @click=${() => set({ image: "" })}>Remove the picture</button>` : nothing}` : nothing}
    ${c.fill === "text" ? html`${k.txt("Text", "parts.text.str", 40)}${k.col("Colour", "parts.text.color")}` : nothing}
    ${nudgePad({ label: "Nudge", x: c.nx, y: c.ny, unit: "game px", onChange: (nx, ny) => set({ nx, ny }) })}`;
}
