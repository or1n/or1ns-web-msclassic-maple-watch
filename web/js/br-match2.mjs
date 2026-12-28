// Maple Watch reader: template search and checking buffs (split from buff-reader.mjs).
import "./br-match.mjs";
import { AREA as WATCHED, preset as presetNow, areaNotice } from "./br-core.mjs";
import { createSlowWatch } from "/shared/js/slow-watch.mjs";
import { createWorkBudget } from "/shared/js/work-budget.mjs";
import { createSettled } from "./br-settled.mjs";
import { reading } from "./reading-gate.mjs";
import { was as wasUp, pos as posNow, best as bestNow, seenAt as seenNow, NW as nativeW, NH as nativeH, lastSec as secsNow } from "./br-match.mjs";
import { readRecord } from "/maple-watch/js/last-read.mjs";
import { $, SH, SRC, SW, banner, endAlert, frameAt, frameCount, frozenShown, lastSearch, preset, save, set_frozenShown, useProc } from "./br-core.mjs";
import { GONE_MS, NG, NH, NW, TPL, bandProbes, best, idAt, lastSec, loadTemplates, nat, patchVar, pos, prepBand, prepTpl, seenAt, takeNative, upSince, was } from "./br-match.mjs";
import { SIZES, digRead, eliminate, followOn, followSure, recW, rememberSize, setStatus, sizeKey, readClock, leftOf } from "./br-digits.mjs";
import { goneAfter, sayLeft } from "./buff-clock.mjs";
import { otherSize } from "./br-size.mjs";
import { countdownStep, recast } from "./br-ui.mjs";

let busy = false;
// Whole-area searches run on the page's own thread. With several buffs down they took most of every second and the page froze,
// so together they get at most a quarter of it, the longest waiting buff first. A buff lost a moment ago is searched at once.
const searches = createWorkBudget({ share: .25, burstMs: 50 }), matchedAt = {}, settled = createSettled();
export const known = {}, lastK = {};   // last spot each buff was seen, kept after it is gone: a recast shows up there
export let lastColorDiff = 1, COLOR_MIN = 45;   // only clearly coloured pixels (a potion's liquid, the green +), not a tinted slot background
function bandAt(tp, x, y, st = 1) {
  prepBand(tp);
  const w = tp.w, e = tp.e, z = tp.zb, S = [0, 0, 0], Z = [0, 0, 0]; let dot = 0, cnt = 0;
  for (let j = e; j < e + tp.bh; j += st) { const r = ((y + j) * NW + x) * 3, t = j * w; for (let i = e; i < w - e; i += st) { const p = r + i * 3, q = (t + i) * 3; for (let c = 0; c < 3; c++) { const a = NG[p + c], b = z[q + c]; dot += a * b; S[c] += a; Z[c] += b; } cnt++; } }
  for (let c = 0; c < 3; c++) dot -= S[c] * Z[c] / cnt;   // only every st-th pixel is read, so the sampled means no longer cancel by themselves
  const v = patchVar(x + e, y + e, tp.s, tp.bh); if (!(v > 0)) return 0;
  return dot * (tp.s * tp.bh / cnt) / Math.sqrt(v);
}
export function nccAt(tp, x, y, st = 1) {
  prepTpl(tp);
  const w = tp.w, e = tp.e, z = tp.z, S = [0, 0, 0], Z = [0, 0, 0]; let dot = 0, cnt = 0;
  for (let j = e; j < w - e; j += st) { const r = ((y + j) * NW + x) * 3, t = j * w; for (let i = e; i < w - e; i += st) { const p = r + i * 3, q = (t + i) * 3; for (let c = 0; c < 3; c++) { const a = NG[p + c], b = z[q + c]; dot += a * b; S[c] += a; Z[c] += b; } cnt++; } }
  for (let c = 0; c < 3; c++) dot -= S[c] * Z[c] / cnt;   // only every st-th pixel is read, so the sampled means no longer cancel by themselves
  const v = patchVar(x + e, y + e, tp.s); if (!(v > 0)) return 0;
  return dot * (tp.s * tp.s / cnt) / Math.sqrt(v);   // a coarse look (st > 1) reads every st-th pixel: scaled up to the full count
}
// Whole area, cheap: places every ~1/8 icon apart with every 3rd pixel of one frame; then the best few places exactly
// with all frames. Near the last place: a few pixels around it, exactly.
export function searchTpl(tpls, near = null, lastK = 0) {
  const w = tpls[0].w, mid = Math.floor(tpls.length / 2);
  // where: a few probe frames only (the frame matched last time and its neighbours, a fresh icon, one with digits on it)
  const ks = [...new Set([lastK, lastK - 1, lastK + 1, 0, mid])].filter((k) => k >= 0 && k < tpls.length);
  const exact = (x0, x1, y0, y1) => { let b = { s: -1, x: 0, y: 0, k: 0 }; for (let y = Math.max(0, y0); y <= Math.min(NH - w, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(NW - w, x1); x++) for (const k of ks) { const sc = nccAt(tpls[k], x, y); if (sc > b.s) b = { s: sc, x, y, k }; } return b; };
  // each place found is finished on its own: which moment of the buff (every recorded frame, at that spot only: the numbers and
  // the grey fill give the time), then which buff it is (the icon without the numbers, and its colour). The best of those wins,
  // so a look-alike in the next slot (the other potion) cannot win on shape alone.
  const finish = (b) => {
    // the game's own looks carry no countdown numbers, so they correlate lower under them: the look is picked by the number-free score
    if (b.s <= .3) return b;
    let top = -Infinity, fit = -Infinity, at = b.k;
    for (let k = 0; k < tpls.length; k++) { const sc = idAt(tpls[k], b.x, b.y, tpls[0]), nc = nccAt(tpls[k], b.x, b.y); if (sc > top + .005 || (sc > top - .005 && nc > fit)) { top = sc; fit = nc; at = k; } }
    return { ...b, k: at, full: b.s, s: top };
  };
  if (near) {
    let n = exact(near.x - 2, near.x + 2, near.y - 2, near.y + 2);
    // the last spot no longer fits the few frames tried (big seconds just appeared): every frame there, one of them is this second
    if (n.s < .9 && near.x >= 0 && near.y >= 0 && near.x <= NW - w && near.y <= NH - w) for (let k = 0; k < tpls.length; k++) { const sc = nccAt(tpls[k], near.x, near.y); if (sc > n.s) n = { s: sc, x: near.x, y: near.y, k }; }
    return finish(n);
  }
  // coarse: the band (no numbers on it, from several moments, as the icon greys out) and the middle frame (numbers and all),
  // each keeping its own 4 best spots, then exactly around each spot
  const st = 2, sub = w >= 24 ? 2 : 1,   // a coarser stride can step over the icon when its row shifts
     tops = [[], []], bands = bandProbes(tpls, lastK);
  for (let y = 0; y <= NH - w; y += st) for (let x = 0; x <= NW - w; x += st) { let b = -1; for (const tp of bands) b = Math.max(b, bandAt(tp, x, y, sub)); tops[0].push({ sc: b, x, y }); tops[1].push({ sc: nccAt(tpls[mid], x, y, sub), x, y }); }
  const seen = [], h = Math.ceil(st / 2); let best = { s: -1, x: 0, y: 0, k: 0 };
  for (const t of tops) { t.sort((a, b) => b.sc - a.sc); for (const c of t.slice(0, 4)) {
    const e = exact(c.x - h, c.x + h, c.y - h, c.y + h); if (seen.some((p) => Math.abs(p.x - e.x) < 3 && Math.abs(p.y - e.y) < 3)) continue; seen.push(e);
    const f = finish(e); if (f.s > best.s) best = f;
  } }
  return best;
}
// The rows where other buffs were seen (icons line up): x in coarse steps along each row, +-2 px up and down, then exact around the best.
function rowSearch(tpls, self) {
  const ys = [...new Set(Object.entries(known).filter(([j]) => +j !== self).map(([, p]) => p.y))]; if (!ys.length) return null;
  const bands = bandProbes(tpls, lastK[self] || 0), w = tpls[0].w, mid = tpls[Math.floor(tpls.length / 2)], st = Math.max(1, Math.round(w / 8)); const all = [];
  for (const y0 of ys) for (let y = Math.max(0, y0 - 2); y <= Math.min(NH - w, y0 + 2); y++) for (let x = 0; x <= NW - w; x += st) { let sc = nccAt(mid, x, y, 2); for (const tp of bands) sc = Math.max(sc, bandAt(tp, x, y, 2)); if (sc >= .5) all.push({ sc, x, y }); }
  // the best few slots (look-alikes score alike on shape), each finished, the best by which-buff score wins
  all.sort((a, b) => b.sc - a.sc); const picked = []; let best = null;
  for (const c of all) { if (picked.length >= 4) break; if (picked.some((p) => Math.abs(p.x - c.x) < w / 2)) continue; picked.push(c); const r = searchTpl(tpls, { x: c.x, y: c.y }); if (!best || r.s > best.s) best = r; }
  return best;
}
// Two buffs can look alike (same frame, similar sprite): a spot belongs to the buff that matches it best.
function takenByBetter(i, hit) {
  for (const [j, p] of Object.entries(pos)) if (+j !== i && p && Math.abs(p.x - hit.x) < 4 && Math.abs(p.y - hit.y) < 4 && (best[j] ?? 0) > hit.s) return true;
  return false;
}
export const MATCH = .8;
const HOLD = .6;   // the score an icon already found may drop to while its countdown covers it
if (new URLSearchParams(location.search).has("debug")) /** @type {any} */ (window).__bw = { setColorMin: (v) => { COLOR_MIN = v; }, idAt, get NG() { return NG; }, get cd() { return lastColorDiff; }, nccAt, searchTpl, atSize, findSize, rowSearch, TPL, pos, known, best, get NW() { return NW; }, get NH() { return NH; }, preset: () => preset() };   // the countdown numbers look alike on every icon; the sprite behind them must match too
// The game may run at another size than the icon files (windowed vs full screen): the pictures are resampled to the size
// the icon has now. That size is found by trying every size and kept per buff (b.tplW).
export const SCALED = {};
export function atSize(name, tpls, w) {
  const key = name + "@" + w; if (SCALED[key]) return SCALED[key];
  return SCALED[key] = tpls.map((tp) => {
    const g = new Float32Array(w * w * 3), m = new Uint8Array(w * w), k = tp.w / w;
    for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
      // box average over the source pixels (cleaner than nearest when shrinking)
      const x0 = Math.floor(i * k), x1 = Math.max(x0 + 1, Math.floor((i + 1) * k)), y0 = Math.floor(j * k), y1 = Math.max(y0 + 1, Math.floor((j + 1) * k));
      const sum = [0, 0, 0]; let n = 0, on = 0;
      for (let y = y0; y < y1 && y < tp.w; y++) for (let x = x0; x < x1 && x < tp.w; x++) { const q = (y * tp.w + x) * 3; sum[0] += tp.g[q]; sum[1] += tp.g[q + 1]; sum[2] += tp.g[q + 2]; on += tp.m[y * tp.w + x]; n++; }
      const o = (j * w + i) * 3; for (let c = 0; c < 3; c++) g[o + c] = n ? sum[c] / n : 0; m[j * w + i] = on * 2 > n ? 1 : 0;
    }
    return { ...tp, w, g, m };
  });
}
export const scan = {};   // per buff: the size search in progress { w, best }
export function findSize(b, tpls, all = false) {
  // sizes from 35% to 160% of the game icon (the icon changes size with the game's resolution and UI size)
  const w0 = tpls[0].w, maxW = Math.min(NW, NH, 96, Math.round(w0 * 1.6)), sc = scan[b.name] ??= { w: Math.max(8, Math.round(w0 * .35)), best: { s: -1, w: 0 } };
  for (let n = 0; n < (all ? 999 : 1) && sc.w <= maxW; n++, sc.w += 2) { const h = searchTpl(atSize(b.name, tpls, sc.w).slice(0, 1)); if (h.s > sc.best.s) sc.best = { s: h.s, w: sc.w }; }
  if (sc.w <= maxW) return null;   // not done yet
  const res = sc.best; delete scan[b.name];
  // the best size and its neighbours exactly
  for (const w of [res.w - 1, res.w + 1]) { if (w < 8) continue; const h = searchTpl(atSize(b.name, tpls, w).slice(0, 1)); if (h.s > res.s) { res.s = h.s; res.w = w; } }
  if (res.s >= MATCH) { b.tplW = res.w; b.tplVW = SW(); save(); } else sweepDone[b.name] = Date.now();
  return res;
}
// The buff icons change once a second, so most looks see the same picture: a sample of the area (every 7th value) is compared
// with the last look's, and when nothing moved the look is skipped (the statuses stay as they are). It still runs in full
// while a buff's icon size is being found, and at least once a second.
let lastSig = null, lastFull = 0;
export const perf = { looks: 0, skipped: 0, ms: 0, frames0: 0, at: performance.now() };
function unchanged() {
  const n = Math.floor(NG.length / 7), sig = lastSig && lastSig.length === n ? lastSig : new Float32Array(n);
  let same = lastSig === sig;
  for (let k = 0, p = 0; k < n; k++, p += 7) { const v = NG[p]; if (same && Math.abs(v - sig[k]) > 6) same = false; sig[k] = v; }
  lastSig = sig; return same;
}
let lastFrameSeen = -1;
const resized = {};   // when the picture's own size was last tried, per buff
const slow = createSlowWatch({ limitMs: 150, times: 8, onSlow: (ms) => areaNotice(`Reading buffs takes ${ms} ms each time, which makes this page slow. Make the watch area smaller, or track fewer buffs.`) });
let wasStopped = false;
// when each buff was first not found: it has to stay away that long before the alert
const missSince = {};
const forgetMisses = () => { for (const k of Object.keys(missSince)) delete missSince[k]; };
export async function tick() {
  if (busy) return;
  if (!reading.on()) { wasStopped = true; return; }
  // after a stop every buff that was up gets its grace time again, so starting does not sound old alerts
  if (wasStopped) { wasStopped = false; forgetMisses(); const now = Date.now(); for (const k of Object.keys(was)) if (was[k]) seenAt[k] = now; }
  const started = performance.now();
  await look();
  slow.note(performance.now() - started);
}
async function look() {
  if (busy) return;
  const t0 = performance.now(); perf.looks++;
  // no new frame from the capture (Chrome sends one only when the window changes): nothing to read at all
  // no new picture for 6 s: the shared window is minimised, covered or the capture is stuck. The last picture says nothing about the buffs now (it would
  // keep a buff "up" at 100% for ever): nothing is judged until the window moves again, and the cards say so.
  if (useProc && t0 - frameAt > 6000) {
    if (!frozenShown) { set_frozenShown(true); banner("No new picture from the shared window (minimised, covered, or the share is stuck). Buffs are not judged until it updates; stop and share it again if this stays."); }
    preset().buffs.forEach((b, i) => { if (!b.off) setStatus(i, "grey", "no new picture from the game window"); });
    forgetMisses(); return;
  }
  if (frozenShown && useProc && t0 - frameAt <= 6000) { set_frozenShown(false); $("banner")?.classList.remove("on"); }
  if (useProc && frameCount === lastFrameSeen && t0 - lastFull < 1000) { perf.skipped++; return; }
  lastFrameSeen = frameCount;
  if (!takeNative()) { perf.looks--; return; }
  busy = true;
  if (unchanged() && t0 - lastFull < 1000 && preset().buffs.every((b) => b.off || b.tplW || !TPL[b.name] || Date.now() - (sweepDone[b.name] || 0) < 30000)) { perf.skipped++; busy = false; return; }
  lastFull = t0;
  // a map change fades the screen to black for a moment: every buff keeps its state, nothing is judged or learned meanwhile
  if (screenDark()) { forgetMisses(); const now = Date.now(); for (const k of Object.keys(was)) if (was[k]) seenAt[k] = now; for (const t of Object.values(TRK)) t.lastAt = now; lastDarkAt = now; perf.dark = (perf.dark || 0) + 1; busy = false; perf.ms += performance.now() - t0; return; }
  try {
    const buffs = preset().buffs;
    searches.pass();
    for (let i = 0; i < buffs.length; i++) try { checkBuff(buffs[i], i); } catch (e) { console.warn(e); setStatus(i, "grey", "error: " + e.message); }
    try { searches.run("slots", () => eliminate(buffs)); } catch (e) { console.warn(e); }
  } catch (e) { console.warn(e); } finally { busy = false; perf.ms += performance.now() - t0; }
}
function checkBuff(b, i) {
  {
    {
      if (b.off) { setStatus(i, "grey", "off"); return; }
      const raw = TPL[b.name];
      if (raw === undefined) { TPL[b.name] = null; loadTemplates(b).then((t) => { if (!t) TPL[b.name] = false; }).catch((e) => { console.warn(e); TPL[b.name] = false; }); return; }
      if (!raw) { setStatus(i, "grey", raw === false ? "no picture of this buff in the game files" : "loading the picture…"); return; }
      // the game icon's own size is tried first (no search); the full size search runs
      // only when that size is not found, and after a search that found nothing it rests 30 s (searching every size costs the most)
      if (b.tplW && (b.tplW > NW || b.tplW > NH)) { delete b.tplW; delete sweepDone[b.name]; }   // a size that cannot fit the area is wrong: find it again
      if (!b.tplW && !sizeTried[b.name]) { sizeTried[b.name] = Date.now(); if (raw[0].w <= NW && raw[0].w <= NH) b.tplW = raw[0].w; }
      if (!b.tplW && Date.now() - (sweepDone[b.name] || 0) < 30000) { setStatus(i, "grey", best[i] != null ? `not up · match ${Math.round(best[i] * 100)}%` : "not up"); return; }
      if (!b.tplW) { const r = searches.run("size:" + i, () => findSize(b, raw)).value; if (!r) { setStatus(i, "grey", `finding icon size… ${scan[b.name]?.w || ""} px`); return; } best[i] = r.s; if (!b.tplW) { setStatus(i, "grey", `not up · match ${Math.round(r.s * 100)}%`); return; } }
      let tpls = b.tplW ? atSize(b.name, raw, b.tplW) : raw;
      if (tpls[0].w > NW || tpls[0].w > NH) { setStatus(i, "grey", "watched area smaller than the icon"); return; }
      // where it is: near the spot it was last seen (fast), else the whole area at most every 1.5 s
      const near = pos[i] || known[i]; let hit = near ? (was[i] ? settled.same(i, near, tpls[0].w, NG, NW, NH) : null) ?? searchTpl(tpls, near, lastK[i] || 0) : null;
      // not where it was: first along the row the other buffs sit in (a new buff pushes the others sideways), then the whole area
      if ((!hit || hit.s < MATCH) && (!near || Date.now() - (lastSearch[i] || 0) >= 200)) {
        const got = searches.run(i, () => { const r = rowSearch(tpls, i); return r && r.s >= MATCH ? r : searchTpl(tpls); }, { urgent: was[i] && Date.now() - (matchedAt[i] || 0) < 1000 });
        if (got.ran) { lastSearch[i] = Date.now(); hit = got.value; }
      }
      const other = otherSize({ found: !!hit && hit.s >= MATCH, tplW: b.tplW, recW: recW(b), fits: Math.min(NW, NH), triedAt: resized[i], now: Date.now() });
      if (other) searches.run("resize:" + i, () => {
        resized[i] = Date.now();
        const at = atSize(b.name, raw, other), r = searchTpl(at);
        if (r && r.s >= MATCH) { b.tplW = other; delete b.castW; save(); tpls = at; hit = r; }
      });
      if (hit && hit.s >= MATCH && takenByBetter(i, hit)) hit = { ...hit, s: Math.min(hit.s, MATCH - .01) };
      // the game's icons have no countdown numbers, so in the last minute an icon already found here scores lower: it stays at its own spot
      if (hit && hit.s < MATCH && hit.s >= HOLD && was[i] && pos[i] && Math.abs(hit.x - pos[i].x) <= 2 && Math.abs(hit.y - pos[i].y) <= 2 && (leftOf(i) ?? 0) <= 75 && !takenByBetter(i, hit)) hit = { ...hit, s: MATCH };
      if (hit) best[i] = hit.s;
      if (hit && hit.s >= MATCH) {
        pos[i] = known[i] = { x: hit.x, y: hit.y }; matchedAt[i] = Date.now(); lastK[i] = hit.k; if (b.tplW) rememberSize(b); seenAt[i] = Date.now(); if (!was[i]) upSince[i] = Date.now(); /** @type {any} */ (window).__lastSeen = Date.now();
        endAlert(i); delete missSince[i];
        const left = tpls[hit.k].left, rd = hit.cached ? hit.rd : digRead(b, hit.x, hit.y, b.tplW);
        if (!hit.cached) settled.keep(i, hit, tpls[0].w, NG, NW, rd);
        const s = readClock(i, b, rd, left), secs = s > 0 && s < 60 ? Math.max(1, Math.round(s)) : null;
        if (secs != null && b.countAt && secs <= b.countAt && secs !== lastSec[i]) { lastSec[i] = secs; countdownStep(b, secs); }
        setStatus(i, "on", (s > 0 ? sayLeft(s) : "up") + ` · ${Math.round(hit.s * 100)}%`);   // the time is an indication only: up or gone is decided by the icon
        was[i] = true;
        followSure(b, i, hit, tpls);
      } else if (countsOn(b, i)) {
        delete missSince[i];
      } else {
        // not matched: maybe followed by the last picture seen of it (see "following a buff"); "held" = that picture is not there either
        const followed = followOn(b, i);
        if (followed === true) delete missSince[i];
        else if (was[i]) missSince[i] ??= Date.now();
        if (!followed) {
          if (was[i] && Date.now() - missSince[i] >= Math.max(GONE_MS, goneAfter(leftOf(i)))) {
            setStatus(i, "gone", "recast"); lastSec[i] = null; was[i] = false; pos[i] = null; delete missSince[i];
            recast(b.name, i);
          } else if (!was[i]) setStatus(i, "grey", best[i] != null ? `not up · match ${Math.round(best[i] * 100)}%` : "not up");
        }
      }
      // long unseen at this size: the game size may have changed, look again
      if (!was[i] && b.tplW && !b.castW && !SIZES[sizeKey()] && Date.now() - (/** @type {any} */ (window).__lastSeen || 0) > 20000 && Date.now() - (lastSize[i] || 0) > 20000) { lastSize[i] = Date.now(); delete b.tplW; }
    }
  }
}
// The icon no longer matches but its big countdown is still at the same spot and agrees with the clock: it is the same buff,
// still running (the numbers cover much of the picture in the last minute).
function countsOn(b, i) {
  const p = pos[i], left = leftOf(i);
  if (!was[i] || !p || !b.tplW || left == null) return false;
  const rd = digRead(b, p.x, p.y, b.tplW);
  if (rd?.secs == null || Math.abs(rd.secs - left) > 3) return false;
  seenAt[i] = Date.now();
  const now = readClock(i, b, rd, left);
  setStatus(i, "on", sayLeft(now) + " · counting");
  if (b.countAt && now <= b.countAt && Math.round(now) !== lastSec[i]) { lastSec[i] = Math.max(1, Math.round(now)); countdownStep(b, lastSec[i]); }
  return true;
}
export const lastSize = {}, sizeTried = {}, sweepDone = {};

// ---- following a buff ----
// Every buff that is up is followed from look to look by its last picture, held in memory only: icons shift when another buff
// ends, and a missing buff takes the free slot that fits it best (elimination). A short glitch (under 3.5 s) is bridged.
export let shareAt = 0, lastDarkAt = 0, lumaBase = 0, darkSince = 0, darkAccepted = false;
// The game window's brightness against its usual level: under 55% of it, or near black, is a map change.
// The whole game window is measured (a 32x18 thumbnail), not the buff row: a row with few buffs is mostly black anyway.
const dthumb = document.createElement("canvas");
dthumb.width = 32; dthumb.height = 18;
export const tctx = dthumb.getContext("2d", { willReadFrequently: true });
function screenDark() {
  let sum = 0, n = 0;
  try { tctx.drawImage(SRC(), 0, 0, 32, 18); const d = tctx.getImageData(0, 0, 32, 18).data; for (let q = 0; q < d.length; q += 4) { sum += d[q] + d[q + 1] + d[q + 2]; n++; } } catch { return false; }
  const l = sum / n / 3; if (!lumaBase) { lumaBase = l; return l < 20; }
  const dark = l < 20 || l < lumaBase * .75;   /* measured map changes: one look already at 25-50% while fading, black 0.3-0.5 s, back within 0.3 s */
  if (!dark) { darkSince = 0; darkAccepted = false; lumaBase = lumaBase * .98 + l * .02; return false; }   // the usual level follows slow changes (a darker map), not a sudden fade
  // a fade is over in about a second. A screen that stays dark (a dark map, a window over the game) is the new normal: judging goes on, or every buff would stay "up" for ever
  const now = Date.now(); if (darkAccepted) { lumaBase = Math.min(lumaBase, l * 1.34 + 1); return false; }
  if (!darkSince) darkSince = now;
  if (now - darkSince > (l < 20 ? 8000 : 2500)) { darkAccepted = true; lumaBase = l; return false; }
  return true;
}
export const TRK = {}, PEND = {};
export const set_lastColorDiff = (v) => { lastColorDiff = v; };
export const set_lastDarkAt = (v) => { lastDarkAt = v; };
export const set_shareAt = (v) => { shareAt = v; };

/**
 * What the buff reader sees (last-read.mjs records, kind "buff"): one per buff of the active preset, the icon's box in pixels of the whole
 * shared picture scaled to `frame` (the game size the watched area is read at), its match score and the seconds read under it.
 * frame defaults to the watched area's size mapped back to the whole window.
 */
export function buffReads(now = Date.now()) {
  const A = WATCHED, W = nativeW / A.w, H = nativeH / A.h, frame = nativeW ? { w: Math.round(W), h: Math.round(H) } : null;
  return presetNow().buffs.map((b, i) => {
    const p = posNow[i], s = Math.max(1, b.tplW || 0);
    return readRecord({ kind: "buff", rect: p && frame ? { x: A.x * W + p.x, y: A.y * H + p.y, w: s, h: s } : null, frame, value: { name: b.name, up: !!wasUp[i], secs: secsNow[i] ?? null },
      text: b.name, confidence: bestNow[i] ?? null, at: seenNow[i] || 0 }, now);
  });
}
