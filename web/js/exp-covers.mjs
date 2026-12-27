// Ready-made EXP cover pictures: template data and drawing, no DOM. The caller passes a 2D context, the rects of coverRects()
// (overlay-static.mjs), the game pixel size u and the loaded images of ASSETS. Every game pixel is a whole number of screen pixels.

const GAUGE = "/data/sprites/hud/gauge/", MOB = "/data/sprites/mobs/", ICON = "/data/icons/game/";
export const ASSETS = {
  frame: GAUGE + "frame-exp.png",
  fill: GAUGE + "fill-exp.png",
  nums: "/data/sprites/hud/fonts/mainbar-exp.png",
  snail: MOB + "3/stand/0.png",
  shock: MOB + "9/hit1/0.png",
  cap: MOB + "9/die1/2.png",
  golem: MOB + "48/stand/0.png",
  wraith: MOB + "32/stand/0.png",
  pig: MOB + "8/stand/0.png",
  ribbon: MOB + "10/stand/0.png",
  slime: MOB + "7/stand/0.png",
  scroll: ICON + "2040805.png",
  zakum: ICON + "1002180.png",
  stump: MOB + "6/stand/0.png",
  eye: MOB + "23/stand/0.png",
  octo: MOB + "12/stand/0.png",
  zombie: MOB + "21/stand/0.png",
  lupin: MOB + "35/stand/0.png",
  potion: ICON + "2000000.png",
  home: ICON + "2030000.png",
  mom: MOB + "700000/stand/0.png",
  blue: MOB + "14/stand/0.png",
};

// the status bar's own colours (overlay-static.mjs PANEL from row 3, and the empty gauge)
const PANEL = ["#545b62", "#50585e", "#4c545a", "#485157", "#454d53", "#414a4f", "#3f474d", "#3c454a", "#394247", "#363f45", "#343d43", "#323b40", "#31393e"];
const TROUGH = "#cccccc", INK = "#ffffff", EDGE = "#101010";

// own 5 x 7 letters, one number per row, bit 4 = left column
const FONT = {
  A: "e hh v hhh", B: "u hh u hhu", C: "e hggg he", D: "u hhhh hu", E: "v gg u ggv", F: "v gg u ggg", G: "e hg nhhf",
  H: "h hh v hhh", I: "e4444 4e", J: "72222 ic", K: "hik o kih", L: "ggggggv", M: "h rllhhh", N: "hhpljhh", O: "e hhhhhe",
  P: "u hh u ggg", Q: "e hhhlid", R: "u hh u kih", S: "fgg e 11u", T: "v444444", U: "hhhhhhe", V: "hhhhha4", W: "hhhlll a",
  X: "hha 4 ahh", Y: "hha4444", Z: "v124 8gv", "0": "e hjlphe", "1": "4c4444 e", "9": "e hh f12c", "?": "e h1240 4",
  "!": "444440 4", "'": "4480000", ".": "000000 4",
  "2": "eh1248v", "3": "u11e11u", "4": "26aiv22", "5": "vgu11he", "6": "68guhhe", "7": "v124888", "8": "ehhehhe", "%": "op248j3", ">": "8421248", ":": "0440440", ",": "0000048", "/": "11248gg", "-": "000v000", "+": "044v440",
};
const ROWS = Object.fromEntries(Object.entries(FONT).map(([c, s]) => [c, [...s.replaceAll(" ", "")].map((d) => parseInt(d, 32))]));

/** Width in game px: a letter is 5 wide plus 1 of space, a blank is 3. */
export const textWidth = (s) => [...s].reduce((w, c) => w + (c === " " ? 3 : 6), 0) - 1;

// the game's digits in mainbar-exp.png: [x in the atlas, width]; neighbours share one edge column, as in the game
const NUM = {
  0: [0, 7], 1: [8, 4], 2: [13, 7], 3: [21, 7], 4: [29, 7], 5: [37, 7], 6: [45, 7], 7: [53, 7], 8: [61, 7], 9: [69, 7],
  "[": [77, 7], "]": [85, 4], "%": [98, 9],
};

export const TEMPLATES = [
  { id: "empty", name: "Empty gauge", about: "Looks like 0 EXP: the game's own empty gauge and nothing else.", bar: {} },
  { id: "blank", name: "Missing bar", about: "Plain status bar colour, as if the EXP bar was never there.", bar: { plain: true } },
  { id: "over-9000", name: "Over 9000", about: "A full bar that says OVER 9000!", line: { text: "OVER 9000" }, bar: { full: true, text: "OVER 9000!" } },
  { id: "leet", name: "1337", about: "A real-looking read-out: 1337[1337%] in the game's digits, bar full.", line: { nums: "1337[1337%]" }, bar: { full: true } },
  { id: "who-needs-exp", name: "Who needs EXP", about: "WHO NEEDS EXP? on the empty gauge.", bar: { text: "WHO NEEDS EXP?" } },
  { id: "percent-percent", name: "Percent percent", about: "PERCENT PERCENT? for when the % is all you look at.", bar: { text: "PERCENT PERCENT?" } },
  { id: "one-more-mob", name: "One more mob", about: "JUST ONE MORE MOB over a bar that is nearly full, for ever.", bar: { full: 0.97, text: "JUST ONE MORE MOB" } },
  { id: "dont-look", name: "Don't look", about: "A shocked Orange Mushroom stares back: DON'T LOOK!", bar: { sprite: { key: "shock", sx: 12, sy: 17, sw: 38, sh: 14 }, text: "DON'T LOOK!" } },
  { id: "snail-pace", name: "Snail's pace", about: "A sleepy Blue Snail admits the levelling speed.", bar: { sprite: { key: "snail", sx: 1, sy: 0, sw: 27, sh: 14 }, text: "SNAIL'S PACE" } },
  { id: "nap", name: "Mushroom nap", about: "A hiding mushroom cap: SHH... ZZZ.", bar: { sprite: { key: "cap", sx: 6, sy: 0, sw: 40, sh: 14 }, text: "SHH... ZZZ" } },
  { id: "touch-grass", name: "Touch grass", about: "The Stone Golem has grass on its head already.", bar: { sprite: { key: "golem", sx: 72, sy: 22, sw: 30, sh: 14 }, text: "TOUCH GRASS" } },
  { id: "aura-farming", name: "Aura farming", about: "A Jr. Wraith farms aura instead of EXP.", bar: { sprite: { key: "wraith", sx: 1, sy: 2, sw: 28, sh: 14 }, text: "AURA FARMING" } },
  { id: "so-cooked", name: "So cooked", about: "A Pig who has seen how much is left.", bar: { sprite: { key: "pig", sx: 1, sy: 13, sw: 30, sh: 14 }, text: "SO COOKED" } },
  { id: "skill-issue", name: "Skill issue", about: "The Ribbon Pig has a diagnosis.", bar: { sprite: { key: "ribbon", sx: 16, sy: 3, sw: 28, sh: 14 }, text: "SKILL ISSUE" } },
  { id: "six-seven", name: "Level 6, 7?", about: "A Slime lost count somewhere around six, seven.", bar: { sprite: { key: "slime", sx: 3, sy: 19, sw: 30, sh: 14 }, text: "LVL 6... 7?" } },
  { id: "scroll-boom", name: "10% boom", about: "A scroll that failed, as they do.", bar: { sprite: { key: "scroll", sx: 1, sy: 3, sw: 28, sh: 14 }, text: "10%... BOOM" } },
  { id: "zakum-later", name: "Zakum later", about: "The Zakum Helmet will have to wait.", bar: { sprite: { key: "zakum", sx: 4, sy: 11, sw: 28, sh: 14 }, text: "ZAKUM? LATER." } },
  { id: "sell-exp", name: "Free Market", about: "Free Market listing: S> EXP, 1 meso.", line: { text: "S> EXP" }, bar: { text: "S> EXP 1 MESO" } },
  { id: "stumped", name: "Stumped", about: "The Stump has no idea either.", bar: { sprite: { key: "stump", sx: 16, sy: 6, sw: 28, sh: 14 }, text: "EXP? STUMPED." } },
  { id: "stop-staring", name: "Stop staring", about: "The Evil Eye caught you checking.", bar: { sprite: { key: "eye", sx: 18, sy: 10, sw: 30, sh: 14 }, text: "STOP STARING" } },
  { id: "saw-nothing", name: "Saw nothing", about: "Three tired eyes, none on the bar.", bar: { sprite: { key: "octo", sx: 2, sy: 20, sw: 30, sh: 14 }, text: "SAW NOTHING" } },
  { id: "brains", name: "Brains, not %", about: "Even the Zombie Mushroom has better priorities.", bar: { sprite: { key: "zombie", sx: 14, sy: 17, sw: 28, sh: 14 }, text: "BRAINS, NOT %" } },
  { id: "banana-break", name: "Banana break", about: "Lupin is AFK with a snack.", bar: { sprite: { key: "lupin", sx: 6, sy: 5, sw: 28, sh: 14 }, text: "BANANA BREAK" } },
  { id: "chug-hit-cry", name: "Chug, hit, cry", about: "The whole training routine.", bar: { sprite: { key: "potion", sx: 2, sy: 10, sw: 24, sh: 14 }, text: "CHUG. HIT. CRY" } },
  { id: "go-to-bed", name: "Go to bed", about: "A Return Scroll with good advice.", bar: { sprite: { key: "home", sx: 3, sy: 5, sw: 26, sh: 14 }, text: "GO TO BED" } },
  { id: "dry-as-perion", name: "Dry as Perion", about: "For the long stretches with nothing to show.", bar: { text: "DRY AS PERION" } },
  { id: "mom-said-no", name: "Mom said no", about: "Mushmom has taken the percentage away.", bar: { sprite: { key: "mom", sx: 24, sy: 53, sw: 30, sh: 14 }, text: "MOM SAID NO" } },
  { id: "ding-eta", name: "Ding ETA", about: "A realistic estimate for the next level.", line: { text: "SOON" }, bar: { text: "DING ETA: 2031" } },
  { id: "almost-there", name: "Almost there", about: "99.99%, as it has been since May.", line: { text: "ANY DAY NOW" }, bar: { full: 0.99, text: "99.99% SINCE MAY" } },
  { id: "lock-in", name: "Lock in", about: "A Blue Slime, fully locked in. Probably.", bar: { sprite: { key: "blue", sx: 5, sy: 20, sw: 30, sh: 14 }, text: "LOCK IN." } },
];
export const templateById = (id) => TEMPLATES.find((t) => t.id === id) ?? null;

/** Screen px per game px: the nearest whole number that still leaves a full gauge (117 x 16) inside the bar. */
export function coverScale(u, rect) {
  let k = Math.max(1, Math.round(u));
  while (k > 1 && (117 * k > rect.w * 1.08 || 16 * k > rect.h * 1.08)) k--;
  return k;
}

function letters(px, s, x, y) {
  for (const [dx, dy, color] of [[-1, 0, EDGE], [1, 0, EDGE], [0, -1, EDGE], [0, 1, EDGE], [1, 1, EDGE], [0, 0, INK]]) {
    let at = x;
    for (const c of s) {
      ROWS[c]?.forEach((bits, row) => { for (let col = 0; col < 5; col++) if (bits & (16 >> col)) px(color, at + col + dx, y + row + dy, 1, 1); });
      at += c === " " ? 3 : 6;
    }
  }
}
const numsWidth = (s) => [...s].reduce((w, c) => w + NUM[c][1] - 1, 1);

/** Draws one template over the rects of a cover. images: { key of ASSETS: loaded picture }; a missing picture is left out.
 *  Returns false for an unknown id. */
export function drawTemplate(ctx, id, rects, u, images = {}) {
  const tpl = templateById(id);
  if (!tpl) return false;
  for (const r of rects) {
    const x0 = Math.round(r.x), y0 = Math.round(r.y), rw = Math.round(r.x + r.w) - x0, rh = Math.round(r.y + r.h) - y0;
    const k = coverScale(u, r.type === "bar" ? r : { w: Infinity, h: r.h * 16 / 11 });
    const W = Math.ceil(rw / k), H = Math.ceil(rh / k);
    ctx.save();
    ctx.beginPath(); ctx.rect(x0, y0, rw, rh); ctx.clip();
    ctx.imageSmoothingEnabled = false;
    const px = (color, x, y, w, h) => { ctx.fillStyle = color; ctx.fillRect(x0 + x * k, y0 + y * k, w * k, h * k); };
    const blit = (im, sx, sy, sw, sh, dx, dy, dw = sw, dh = sh) => ctx.drawImage(im, sx, sy, sw, sh, x0 + dx * k, y0 + dy * k, dw * k, dh * k);
    const panel = () => { for (let i = 0; i < H; i++) px(PANEL[Math.min(PANEL.length - 1, Math.floor(i * 11 / H))], 0, i, W, 1); };
    if (r.type === "line" || tpl.bar.plain) {
      panel();
      const line = r.type === "line" ? tpl.line : null, y = Math.floor((H - 7) / 2);
      if (line?.text && textWidth(line.text) + 2 <= W) letters(px, line.text, Math.floor((W - textWidth(line.text)) / 2), y);
      if (line?.nums && images.nums && numsWidth(line.nums) <= W) drawNumbers(blit, images.nums, line.nums, 1, y - 1);
    } else {
      gauge(px, blit, images, W, H, tpl.bar.full === true ? 1 : tpl.bar.full ?? 0);
      const { sprite, text } = tpl.bar, tw = text ? textWidth(text) : 0;
      const art = sprite && images[sprite.key] && sprite.sw + tw + 8 <= W ? sprite : null;
      const all = tw + (art ? art.sw + 4 : 0);
      let x = Math.floor((W - all) / 2);
      if (art) { blit(images[art.key], art.sx, art.sy, art.sw, art.sh, x, H - 1 - art.sh); x += art.sw + 4; }
      if (text && tw + 4 <= W) letters(px, text, x, Math.floor((H - 7) / 2));
    }
    ctx.restore();
  }
  return true;
}

function drawNumbers(blit, atlas, s, x, y) {
  let at = x;
  for (const c of s) { const g = NUM[c]; if (g) { blit(atlas, g[0], 0, g[1], 9, at, y); at += g[1] - 1; } }
}

function gauge(px, blit, images, W, H, full) {
  px(TROUGH, 0, 0, W, H);
  const f = images.frame, top = Math.max(0, Math.floor((H - 16) / 2)), h = Math.min(16, H);
  if (f) { blit(f, 0, 0, 4, 16, 0, top, 4, h); blit(f, 4, 0, f.width - 8, 16, 4, top, W - 8, h); blit(f, f.width - 4, 0, 4, 16, W - 4, top, 4, h); }
  if (full && images.fill) blit(images.fill, 0, 0, images.fill.width, images.fill.height, 1, top + 1, Math.round((W - 2) * full), h - 2);
}
