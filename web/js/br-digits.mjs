// Maple Watch reader: digits, tracking, slots and casting (split from buff-reader.mjs).
import "./br-match2.mjs";
import { html, fresh, sty } from "/shared/js/view.mjs";
import { prepare as prepareCountdown, readCountdown, cellsFromRgb, digitCells, minuteGlyph, readMinuteGlyphs } from "/formulas/countdown.mjs";
import { gameLooks, entryOf, gameBank } from "/maple-watch/js/game-looks.mjs";
import { isThisBuff } from "/formulas/buff-icons.mjs";
import { capUrl, capsReady } from "/maple-watch/overlay-render.mjs";
import { $, COUNT_DEFAULT, SH, SW, banner, endAlert, pctx, preset, prev, save, state, stream } from "./br-core.mjs";
import { HALF, NG, NH, NW, TPL, best, idAt, loadTemplates, nat, pos, seenAt, takeNative, upSince, was } from "./br-match.mjs";
import { MATCH, PEND, TRK, atSize, findSize, known, lastDarkAt, lastK, nccAt, perf, scan, searchTpl, set_lastDarkAt, shareAt, sweepDone } from "./br-match2.mjs";
import { drawAll, drawBuffs, pushState, renderPip } from "./br-ui.mjs";
import { mergePresets } from "./preset-restore.mjs";
import { realDur } from "./br-events.mjs";
import { clockStep, clockLeft, goneAfter, sayLeft } from "./buff-clock.mjs";

// ---- the countdown digits: how far a buff is, read from the icon itself ----
// Over 1 minute the whole minutes left show small in the bottom-left box; from 59 to 5 s the seconds show big in the middle.
// the time an icon at (x, y) shows: { secs } or { mins }, with how sure; null when the digits are not clear
const DIGC = {};   // the last read per buff: shared by the callers of one look
export function digRead(b, x, y, w) {
  const c = DIGC[b.name], now = performance.now();
  // every look reads the digits (up to 20 a second); the clock is set from the moment the number changes
  if (c && now - c.at < 40 && c.x === x && c.y === y) return c.r;
  const r = digRead0(b, x, y, w); DIGC[b.name] = { at: now, x, y, r }; return r;
}
// Is the icon at this spot really this buff? Checked against the game's own pictures (frame, picture, shade), once a second per buff, with the
// countdown digits left out. It never decides whether a buff is found (its templates do that); it only ends a buff that is merely being followed
// (the spot it was last seen at) when another buff or an empty slot has clearly taken that spot for 3 looks in a row. Only for icons at the game's
// normal size (32 to 36 px); anything else, or a buff the game does not list, is not second-guessed. The digits never decide this.
// The bank needs every buff's picture, so it is built at the first look at a watched icon, never just by opening the page.
let GL = null, BANK = null, bankAsked = false;
function askBank() {
  if (bankAsked) return;
  bankAsked = true; gameLooks().then(async (G) => { if (G) { BANK = await gameBank(G); GL = G; } }).catch(() => {});
}
const VER = {};
function iconIsBuff(b, x, y, w) {
  askBank();
  if (!GL || !BANK || w < 32 || w > 36 || !NG) return true;
  const c = VER[b.name] ??= { at: 0, bad: 0 }, now = performance.now(); if (now - c.at < 1000) return c.bad < 3;
  const e = entryOf(GL, b); if (!e) return true;
  const g = livePatch(x, y, w).g, off = (w - 32) >> 1, patch = new Float32Array(32 * 32 * 3);
  for (let j = 0; j < 32; j++) for (let i = 0; i < 32; i++) { const q = ((j + off) * w + i + off) * 3, o = (j * 32 + i) * 3; patch[o] = g[q]; patch[o + 1] = g[q + 1]; patch[o + 2] = g[q + 2]; }
  const ex = CDT ? digitCells(readCountdown(cellsFromRgb(patch), CDT), CDT) : null, ok = isThisBuff(patch, BANK, e.id, ex, 20, 95);   // only another buff fitting clearly better (or nothing fitting)
  c.at = now; c.bad = ok ? 0 : c.bad + 1; if (!ok) perf.rejected = (perf.rejected || 0) + 1;
  return c.bad < 3;                                                                                              // and only after 3 looks in a row, a second apart: never a flicker
}
// A browser with no hotkeys at all (its storage was cleared) gets the hub's copy: the hotkeys, and the buffs that were in the preset. Hotkeys set here are never overwritten.
gameLooks().then((G) => {
  if (!G) return; let fixed = 0;
  for (const p of state.presets) for (const b of p.buffs) {
    if (!/^(Warrior|Speed) Potion$/.test(b.name || "") || b.iconFix === 2) continue;
    const e = entryOf(G, b); if (!e) continue;
    b.icon = e.icon; b.gameId = e.id; b.iconFix = 2; fixed++;
  }
  if (fixed) { save(); drawBuffs(); banner(`Fixed the picture of ${fixed} potion${fixed > 1 ? "s" : ""}: Warrior is purple, Speed is red, as in the game files.`); }
}).catch(() => {});
async function restoreFromHub() {
  const hub = (await fetch("/api/mwatch/prefs").then((r) => (r.ok ? r.json() : null)).catch(() => null))?.presets;
  if (!hub?.length) return;
  const G = await gameLooks().catch(() => null);
  const n = mergePresets(state.presets, hub, (h) => {
    const nb = { name: h.name, hotkey: h.hotkey || "", off: !!h.off, duration: h.duration, countAt: h.countAt ?? COUNT_DEFAULT, src: h.src || "manual", gameId: h.gameId, lvl: h.lvl, durKey: h.durKey, icon: null };
    const e = entryOf(G, nb); if (e) { nb.icon = e.icon; nb.gameId = e.id; }
    return nb;
  });
  if (!n.keys && !n.added) return;
  save(); drawAll(); banner(`Restored from the hub: ${n.keys} hotkeys${n.added ? ` and ${n.added} buffs` : ""}${n.presets ? ` in ${n.presets} more presets` : ""} (this browser had none).`);
}
restoreFromHub();
// The game's countdown digits (data/game/countdown-digits.json). Icons of 32 to 36 px (the game at its normal size).
export let CDT = null;
fetch("/data/game/countdown-digits.json").then((r) => (r.ok ? r.json() : null)).then((j) => { if (j) CDT = prepareCountdown(j); }).catch(() => {});
// the game's small minute digits as pictures (ui/Basic/ItemNo), for the captures where they are too soft for the pixel test
// Asked for at the first digit read, not when the page opens.
let GLYPHS = [], glyphsAsked = false;
const askGlyphs = () => { if (glyphsAsked) return; glyphsAsked = true; Promise.all([1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => new Promise((res, rej) => {
  const im = new Image();
  im.onload = () => { const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext("2d"); x.drawImage(im, 0, 0); res(minuteGlyph(n, { w: c.width, h: c.height, rgba: x.getImageData(0, 0, c.width, c.height).data })); };
  im.onerror = rej; im.src = `/data/sprites/ui/Basic/ItemNo/${n}.png`;
}))).then((all) => { GLYPHS = all; }).catch(() => { glyphsAsked = false; }); };
function digReadGame(g, w) {
  if (!CDT || w < 32 || w > 36) return null;
  askGlyphs();
  const off = Math.floor((w - 32) / 2), cells = new Array(1024);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const q = ((y + off) * w + x + off) * 3, r = g[q], gr = g[q + 1], bl = g[q + 2];
    cells[y * 32 + x] = { y: r > 150 && gr > 130 && bl < 140 && r - bl > 60 ? 1 : 0, d: (r + gr + bl) / 3 < 90 ? 1 : 0, w: r > 215 && gr > 215 && bl > 215 ? 1 : 0 };
  }
  const c = readCountdown(cells, CDT);
  if (c.kind === "seconds") return { secs: c.seconds, s: c.score };
  const m = readMinuteGlyphs(g, w, GLYPHS);
  return m ? { mins: m.value, s: m.score } : c.kind === "minutes" ? { mins: c.minutes, s: c.score } : null;
}
// a hotkey shown as the game's own key picture (nearest neighbour, real game pixels), or the plain key name until the pictures are loaded
export const capImg = (k) => { const n = k === " " ? "Space" : k, u = capUrl(n, 1); return u ? html`<img class="keycap" src=${u} alt=${n} title=${n}>` : html`<kbd>${n}</kbd>`; };
capsReady.then(() => { try { drawBuffs(); } catch { /* not drawn yet */ } });
function digRead0(b, x, y, w) {
  if (!NG || x < 0 || y < 0 || x + w > NW || y + w > NH) return null;
  return digReadGame(livePatch(x, y, w).g, w);
}
const pitchOf = (w) => { const xs = Object.values(pos).filter(Boolean).map((p) => p.x).sort((a, b) => a - b); let d = 0; for (let k = 1; k < xs.length; k++) { const g = xs[k] - xs[k - 1]; if (g >= w * .8 && (!d || g < d)) d = g; } return d || w + 1; };
function livePatch(x, y, w) { const g = new Float32Array(w * w * 3); for (let j = 0; j < w; j++) { const r = ((y + j) * NW + x) * 3; g.set(NG.subarray(r, r + w * 3), j * w * 3); } return { f: "live", w, g, m: new Uint8Array(w * w).fill(1) }; }
/* is the spot now a darker copy of the icon's last picture? Recorded map changes: the fade multiplies everything, icons
   included, by one factor (0.40-0.95 on the frames in between, error 0.013-0.022), so this holds on dark maps too; an ended
   buff leaves other content there (error 0.48-0.70) */
function fadedCopy(prev, x, y, w) {
  const c = livePatch(x, y, w).g, p = prev.g; let cp = 0, pp = 0; for (let q = 0; q < p.length; q++) { cp += c[q] * p[q]; pp += p[q] * p[q]; }
  if (!(pp > 0)) return false; const k = cp / pp; let e = 0, mean = 0; for (let q = 0; q < p.length; q++) { const d = c[q] - k * p[q]; e += d * d; mean += c[q]; } mean /= p.length;
  // a map change fades the icon to 40-95% of itself. A spot that is black or nearly black is NOT a faded icon (k near 0 fits every icon): that is an empty slot on a dark scene,
  // and holding it as "seen" kept a buff that was gone up for ever.
  return { faded: k >= .3 && k < .97 && mean > 8 && Math.sqrt(e / pp) < .06, err: Math.sqrt(e / pp), black: mean <= 8 };
}
function trkUpdate(t, x, y) {
  const now = Date.now(); t.pos = { x, y }; t.prev = livePatch(x, y, t.w); t.lastAt = now; t.miss = 0;
}
const freshAppear = (i) => shareAt && Date.now() - shareAt > 5000 && Date.now() - (seenAt[i] || 0) > 5000;
function trkStart(b, i, x, y, fresh) {
  const p = PEND[i];
  if (p && Date.now() - p.endAt < 3500) { delete PEND[i]; if (!fresh) { TRK[i] = p; trkUpdate(p, x, y); return p; } p.dropped = "recast"; }   // a glitch: the same cycle goes on
  const t = TRK[i] = { firstAt: Date.now(), fresh, w: b.tplW, pos: { x, y } }; trkUpdate(t, x, y); return t;
}
export function followSure(b, i, hit, tpls) {
  const left = tpls[hit.k].left, dur = realDur(b), look = dur && left >= dur - 6;
  let t = TRK[i];
  if (t && t.w !== b.tplW) { delete TRK[i]; t = null; }
  if (t && look && Date.now() - t.firstAt > 15000) { delete TRK[i]; t = null; perf.recasts = (perf.recasts || 0) + 1; }   // recast early: the old cycle is not a full one
  if (!t) t = trkStart(b, i, hit.x, hit.y, freshAppear(i) || look); else trkUpdate(t, hit.x, hit.y);
  t.sureLeft = left; t.sureAt = Date.now();
}
export function followOn(b, i) {
  const t = TRK[i]; if (!t || !NG || t.w !== b.tplW) return false;
  const now = Date.now(), w = t.w, pitch = pitchOf(w); let best = { s: -1 };
  for (let y = Math.max(0, t.pos.y - 2); y <= Math.min(NH - w, t.pos.y + 2); y++) for (let x = Math.max(0, t.pos.x - pitch - 3); x <= Math.min(NW - w, t.pos.x + pitch + 3); x++) {
    const sc = nccAt(t.prev, x, y); if (sc > best.s) best = { s: sc, x, y };
  }
  // the spot followed must still look like this buff (its icon without the numbers): following only its own last picture kept an
  // emptied spot "up" for a long time after the buff was gone or the watched area changed
  const raw = TPL[b.name], tp = raw && b.tplW ? atSize(b.name, raw, w) : null, idOk = (!tp || (best.s >= .85 && idAt(tp[Math.min(tp.length - 1, lastK[i] || 0)], best.x, best.y, tp[0]) >= MATCH * .85)) && iconIsBuff(b, best.x, best.y, w);
  if (best.s >= .85 && idOk && !Object.entries(pos).some(([j, p]) => +j !== i && p && Math.abs(p.x - best.x) < w / 2 && Math.abs(p.y - best.y) < w / 2)) {
    trkUpdate(t, best.x, best.y); pos[i] = { x: best.x, y: best.y }; seenAt[i] = now; if (!was[i]) upSince[i] = now; was[i] = true; /** @type {any} */ (window).__lastSeen = now; endAlert(i);
    const dur = realDur(b), left = t.fresh && dur ? dur - (now - t.firstAt) / 1000 : t.sureAt ? t.sureLeft - (now - t.sureAt) / 1000 : null;
    const rd = digRead(b, best.x, best.y, w);
    const now_ = readClock(i, b, rd, left);
    setStatus(i, "on", (now_ == null ? "up" : sayLeft(now_)) + " · following");
    return true;
  }
  /* a fade over it: a map change, keep it as if seen. Otherwise gone at once after two looks in a row with other content there
     (screen not dark just now); the wait below stays for the last 15 s, when an icon blinks before its end */
  const fc = t.prev ? fadedCopy(t.prev, t.pos.x, t.pos.y, w) : null;
  if (fc && fc.faded) { perf.fadeHeld = (perf.fadeHeld || 0) + 1; t.lastAt = now; seenAt[i] = now; set_lastDarkAt(now); t.miss = 0; return true; }
  /* gone: one look when the spot is plainly something else (error over 0.3: the icon removed), two looks when it is only partly
     different (the cursor or a window over it); a blink near the end counts as gone too, it is time to recast anyway */
  // a black spot where the icon was is not a faded icon: the icon is blinking out (its last seconds) or gone, and a new one has to be cast. That is decided at the first black look, no waiting.
  t.miss = now - lastDarkAt > 600 ? (t.miss || 0) + (fc && (fc.black || fc.err > .3) ? 2 : 1) : 0;
  if (now - t.lastAt < Math.max(450, goneAfter(leftOf(i)))) return "held";   // a moment hidden (the blink at the end, something drawn over it): keep it
  delete TRK[i]; t.endAt = t.lastAt; PEND[i] = t; setTimeout(() => { if (PEND[i] === t) delete PEND[i]; }, 3600);
  return false;
}
// The buff slots themselves: every buff sits in a square with a border (grey-blue, it greys with the buff), over whatever the map
// shows behind it. So a slot is found by its outline alone: a sharp change of brightness along all four sides of a square (the
// weakest side counts, so a stripe or a corner of the background is not a slot). Squares of the size most found win; that size is
// kept per capture size, so the icon size follows any scaling. No colour and no buff needs to be known.
const SLOTS = { at: 0, list: [], H: 0 }, SLOT_KEY = "msc.mwatch.slotSize.v1";
let SLOTSZ = {}; try { SLOTSZ = JSON.parse(localStorage.getItem(SLOT_KEY)) || {}; } catch {}
function findSlots() {
  const L = new Float32Array(NW * NH); for (let k = 0; k < NW * NH; k++) L[k] = (NG[k * 3] + NG[k * 3 + 1] + NG[k * 3 + 2]) / 3;
  // edge strength across vertical lines (gx, between x-1 and x) and horizontal lines (gy), summed along each line
  const W1 = NW + 1, H1 = NH + 1, CX = new Float32Array(W1 * H1), CY = new Float32Array(W1 * H1);   // CX[x*H1+y]: gx summed down column x; CY[y*W1+x]: gy summed along row y
  for (let x = 1; x < NW; x++) for (let y = 0; y < NH; y++) CX[x * H1 + y + 1] = CX[x * H1 + y] + Math.abs(L[y * NW + x] - L[y * NW + x - 1]);
  for (let y = 1; y < NH; y++) for (let x = 0; x < NW; x++) CY[y * W1 + x + 1] = CY[y * W1 + x] + Math.abs(L[y * NW + x] - L[(y - 1) * NW + x]);
  const col = (x, y0, y1) => (x <= 0 || x >= NW ? 0 : CX[x * H1 + y1] - CX[x * H1 + y0]), row = (y, x0, x1) => (y <= 0 || y >= NH ? 0 : CY[y * W1 + x1] - CY[y * W1 + x0]);
  const known = SLOTSZ[sizeKey()], cands = [];
  const sMin = known ? known - 2 : 14, sMax = known ? known + 2 : Math.min(NH, 80);
  for (let s = sMin; s <= sMax; s++) for (let y = 0; y + s <= NH; y++) for (let x = 0; x + s <= NW; x++) {
    const m = s - 4, a = y + 2, c = x + 2;   // the middle of each side (corners are rounded)
    const sc = Math.min(col(x, a, a + m), col(x + s, a, a + m), row(y, c, c + m), row(y + s, c, c + m)) / m;
    if (sc >= 18) cands.push({ x, y, s, sc });
  }
  cands.sort((p, q) => q.sc * q.s - p.sc * p.s); const out = [];   // the whole outline counts: the slot beats the icon's own edges inside it
  for (const c of cands) { if (out.some((o) => Math.abs(o.x - c.x) < o.s * .7 && Math.abs(o.y - c.y) < o.s * .7)) continue; out.push(c); if (out.length >= 24) break; }
  if (!out.length) return { list: [], H: 0 };
  // the size most squares share is the slot size (each buff the same size); learned for this capture size
  const n = {}; for (const o of out) n[o.s] = (n[o.s] || 0) + o.sc; const H = +Object.entries(n).sort((p, q) => q[1] - p[1])[0][0];
  if (!known && out[0].sc >= 30) { SLOTSZ[sizeKey()] = H; try { localStorage.setItem(SLOT_KEY, JSON.stringify(SLOTSZ)); } catch {} }
  return { list: out.filter((o) => Math.abs(o.s - H) <= 2), H };
}
// A buff not found by its picture is looked for in each slot no found buff holds: every size near the slot size, centred on the
// slot. The best buff per slot takes it (65%+, each buff and slot once), and is then followed.
export function eliminate(buffs) {
  if (Date.now() - SLOTS.at < 1000) return; SLOTS.at = Date.now();
  const f = findSlots(); SLOTS.list = f.list; SLOTS.H = f.H; if (!f.list.length) return;
  const free = f.list.filter((sl) => !Object.values(pos).some((p) => p && Math.abs(p.x - sl.x) < sl.s / 2 + 3 && Math.abs(p.y - sl.y) < sl.s / 2 + 3));
  const miss = buffs.map((b, i) => i).filter((i) => !buffs[i].off && !was[i] && !TRK[i] && Array.isArray(TPL[buffs[i].name]));
  if (!free.length || !miss.length) return;
  const pairs = [];
  for (const i of miss) { const b = buffs[i], raw = TPL[b.name];
    for (const sl of free) {
      const sizes = b.tplW ? [b.tplW] : Array.from({ length: 13 }, (_, k) => sl.s - 3 + k);
      for (const w of sizes) { if (w > NW || w > NH) continue; const tpls = atSize(b.name, raw, w), cx = Math.round(sl.x + (sl.s - w) / 2), cy = Math.round(sl.y + (sl.s - w) / 2);
        const r = searchTpl(tpls, { x: cx, y: cy }, lastK[i] || 0); if (r.s >= .65) pairs.push({ i, s: r.s, x: r.x, y: r.y, w, k: r.k, sl }); }
    } }
  pairs.sort((a, c) => c.s - a.s); const usedI = new Set(), usedS = new Set();
  for (const p of pairs) {
    if (usedI.has(p.i) || usedS.has(p.sl)) continue; usedI.add(p.i); usedS.add(p.sl);
    const b = buffs[p.i], now = Date.now(); if (b.tplW !== p.w) { b.tplW = p.w; b.tplVW = SW(); save(); }
    lastK[p.i] = p.k; trkStart(b, p.i, p.x, p.y, freshAppear(p.i)); pos[p.i] = known[p.i] = { x: p.x, y: p.y }; seenAt[p.i] = now; upSince[p.i] = now; was[p.i] = true; endAlert(p.i);
    const rd = digRead(b, p.x, p.y, p.w);
    setStatus(p.i, "on", (rd ? (rd.secs != null ? `${rd.secs} s` : `${rd.mins} min`) : "up") + ` · in its slot ${Math.round(p.s * 100)}%`);
  }
}
// Every buff icon is the same size on screen, and that size only depends on the game window size: one size per capture size,
// kept for good, so a known game size is recognised at once and the first buff found sets the size for all the others.
const SIZE_KEY = "msc.mwatch.iconScale.v2";
export let SIZES = {}; try { SIZES = JSON.parse(localStorage.getItem(SIZE_KEY)) || {}; } catch {}
export const sizeKey = () => `${SW()}x${SH()}`;
// What all buffs share is the scale (icon on screen / icon in the game files). The first buff found (or one set up by clicking it) sets it.
export const recW = (b) => TPL[b.name]?.[0]?.w || b.px || 0;
export function useSize(k) { for (const b of preset().buffs) { const r = recW(b); if (!r) continue; b.tplW = Math.max(8, Math.round(r * k)); b.tplVW = SW(); delete scan[b.name]; delete sweepDone[b.name]; } }
export function rememberSize(b) { const r = recW(b); if (!r || !b.tplW) return; const k = Math.round(b.tplW / r * 1000) / 1000; if (SIZES[sizeKey()] && !b.castW) return; SIZES[sizeKey()] = k; try { localStorage.setItem(SIZE_KEY, JSON.stringify(SIZES)); } catch {} for (const o of preset().buffs) if (o !== b && !o.castW) { const ro = recW(o); if (ro) { o.tplW = Math.max(8, Math.round(ro * k)); o.tplVW = SW(); } } save(); }
// Setup per buff: cast it in the game, press "Casted", click its icon in the watched area. The icon's size and place are
// found around the click with the game's picture, kept for the buff, and then watched all the time.
export let pendingCast = null;
export async function castPick(i) {
  const b = preset().buffs[i];
  if (!stream || !takeNative()) { banner("Share the MapleStory window first"); return; }
  if (!(await loadTemplates(b))) { banner(`${b.name}: no picture of this buff in the game files`); return; }
  pendingCast = i; prev.hidden = false; prev.scrollIntoView({ block: "center" }); banner(`${b.name}: click its icon in the watched area`);
}
export function castAt(cx, cy) {
  const i = pendingCast; pendingCast = null; const b = preset().buffs[i], raw = TPL[b.name]; if (!raw || !takeNative()) return;
  let best = { s: -1 };
  const tryAt = (w, x0, x1, y0, y1, st) => { const tp = atSize(b.name, raw, w).slice(0, 3);
    for (let y = Math.max(0, y0); y <= Math.min(NH - w, y1); y += st) for (let x = Math.max(0, x0); x <= Math.min(NW - w, x1); x += st)
      for (let k = 0; k < tp.length; k++) { const sc = nccAt(tp[k], x, y); if (sc > best.s) best = { s: sc, w, x, y }; } };
  // every size, coarse places that cover the click; then the best size and its neighbours exactly
  const maxW = Math.min(NW, NH, 128); const coarse = [];
  for (let w = 10; w <= maxW; w++) { best = { s: -1 }; tryAt(w, cx - w, cx, cy - w, cy, Math.max(1, Math.round(w / 8))); coarse.push(best); }
  coarse.sort((a, c) => c.s - a.s); best = { s: -1 };
  for (const c of coarse.slice(0, 4)) { const d = Math.max(2, Math.round(c.w / 8)); tryAt(c.w, c.x - d, c.x + d, c.y - d, c.y + d, 1); }
  const k = prev.width / NW; pctx.strokeStyle = best.s >= MATCH ? "#3fb97a" : "#e5484d"; pctx.lineWidth = 2; pctx.strokeRect(best.x * k, best.y * k, best.w * k, best.w * k);
  if (best.s >= MATCH) { b.tplW = best.w; b.castW = true; pos[i] = { x: best.x, y: best.y }; save(); banner(`${b.name}: found, ${best.w} px, match ${Math.round(best.s * 100)}%. Watching it now.`); }
  else banner(`${b.name}: only ${Math.round(best.s * 100)}% there. Click the middle of the icon while the buff is up.`);
}
// "Test icon": search now, say the score and draw the box on the preview
export async function testIcon(i) {
  const b = preset().buffs[i];
  if (!stream || !takeNative()) { banner("Share the MapleStory window first"); return; }
  const raw = await loadTemplates(b); if (!raw) { banner(`${b.name}: no picture of this buff in the game files`); return; }
  delete scan[b.name]; const fs = findSize(b, raw, true); if (fs.s >= MATCH) b.tplW = fs.w;
  const tpls = b.tplW ? atSize(b.name, raw, b.tplW) : raw;
  const h = searchTpl(tpls); best[i] = h.s; pos[i] = h.s >= MATCH ? { x: h.x, y: h.y } : null;
  prev.hidden = false;
  const k = prev.width / NW; pctx.strokeStyle = h.s >= MATCH ? "#3fb97a" : "#e5484d"; pctx.lineWidth = 2; pctx.strokeRect(h.x * k, h.y * k, tpls[0].w * k, tpls[0].w * k);
  banner(`${b.name}: best match ${Math.round(h.s * 100)}% ${h.s >= MATCH ? `(found, ${tpls[0].w} px)` : "(not found: is it on screen?)"}`);
}
export const statusOf = {};
// one steadied countdown per buff (buff-clock.mjs): the digits of each look go in, the clock comes out
export const CLOCK = {};
export const leftOf = (i, now = Date.now()) => clockLeft(CLOCK[i], now);
/** reading = what this look read ({ secs } | { mins } | null); fallback = the shade's estimate, used only until digits were read. */
export function readClock(i, b, reading, fallback = null) {
  const now = Date.now(); CLOCK[i] = clockStep(CLOCK[i], reading, realDur(b), now);
  return clockLeft(CLOCK[i], now) ?? fallback;
}
export function setStatus(i, cls, text) {
  if (cls !== "on" && !was[i]) delete CLOCK[i];
  if (statusOf[i]?.text === text && statusOf[i]?.cls === cls) return;   // nothing new: no DOM write
  const el = document.querySelector(`[data-status="${i}"]`); if (el) { el.className = "status " + cls; el.textContent = text; }
  statusOf[i] = { cls, text }; pushState(); renderPip();
}
