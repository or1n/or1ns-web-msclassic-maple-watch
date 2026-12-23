// Once HP, MP and EXP have been found only the part of the picture that holds them is grabbed, so every new frame can be read. Pure.
const PAD_X = 60, PAD_Y = 20;   // room for the EXP line growing and for the second look around it

/** The rectangle of the full (shrunk) picture that holds all found boxes. boxes are relative to a picture that starts at row y0. */
export function cropOf(boxes, y0, w, h) {
  const b = Object.values(boxes || {}).map((v) => v?.box).filter(Boolean);
  if (!b.length) return null;
  const x = Math.max(0, Math.min(...b.map((r) => r.x)) - PAD_X), y = Math.max(0, Math.min(...b.map((r) => r.y)) + y0 - PAD_Y);
  return { x, y, w: Math.min(w - x, Math.max(...b.map((r) => r.x + r.w)) + PAD_X - x), h: Math.min(h - y, Math.max(...b.map((r) => r.y + r.h)) + y0 + PAD_Y - y) };
}
/** The same boxes relative to that rectangle. */
export function moveBoxes(boxes, y0, crop) {
  return Object.fromEntries(Object.entries(boxes || {}).map(([k, v]) => [k, v?.box ? { ...v, box: { ...v.box, x: v.box.x - crop.x, y: v.box.y + y0 - crop.y } } : v]));
}
