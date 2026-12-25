// Sharing the game window and taking pictures of it at the game's own size. Used by the Vitals page (Maple Watch has its own, older copy).
// Frames come from the capture track itself (MediaStreamTrackProcessor), which keeps delivering while the tab is in the background; a hidden <video> would stop.
// A window bigger than the game's own 1366 px (a 4K screen, Windows display scaling) is read at 1366: the game draws its pixels bigger, the page takes them back.
import { workerUrl } from "/shared/js/worker-url.mjs";
import { BASE_WIDTH, knownWidth } from "./ui-width.mjs";

export const GAME_WIDTH = BASE_WIDTH;

export function createCapture() {
  const video = document.createElement("video"); video.muted = true; video.playsInline = true;
  let stream = null, frame = null, frames = 0, frameAt = 0, useProc = false, onEnd = null;
  const cv = document.createElement("canvas"), cx = cv.getContext("2d", { willReadFrequently: true });
  const fullCv = document.createElement("canvas"), fullCx = fullCv.getContext("2d");
  const part = document.createElement("canvas"), px = part.getContext("2d", { willReadFrequently: true });

  async function pump(track) {
    const reader = new (/** @type {any} */ (globalThis).MediaStreamTrackProcessor)({ track }).readable.getReader();
    try { for (;;) { const { value, done } = await reader.read(); if (done) break; frame?.close(); frame = value; frames++; frameAt = performance.now(); } }
    finally { frame?.close(); frame = null; useProc = false; }
  }
  const source = () => frame || video;
  const size = () => (frame ? { w: frame.displayWidth, h: frame.displayHeight } : { w: video.videoWidth, h: video.videoHeight });

  return {
    get active() { return !!stream; },
    get frames() { return frames; },
    /** Milliseconds since the last new picture arrived from the window (it only sends one when the window changes). */
    get idleMs() { return frameAt ? performance.now() - frameAt : Infinity; },
    get size() { return size(); },
    /** Asks for the window (the browser shows its picker). Resolves with the size, rejects when it was cancelled. */
    async start(ended) {
      return this.attach(await navigator.mediaDevices.getDisplayMedia(/** @type {any} */ ({ video: { frameRate: 30 }, audio: false, selfBrowserSurface: "exclude", surfaceSwitching: "include", monitorTypeSurfaces: "exclude" })), ended);
    },
    /** Reads a screen share somebody else already asked for (Maple Watch has one share for every reader). Works on its own copy of the track, so stopping the owner ends it too. */
    async attach(shared, ended) {
      stream = new MediaStream([shared.getVideoTracks()[0].clone()]);
      const track = stream.getVideoTracks()[0]; onEnd = ended; track.addEventListener("ended", () => { this.stop(); onEnd?.(); });
      video.srcObject = stream; useProc = typeof (/** @type {any} */ (globalThis).MediaStreamTrackProcessor) === "function";
      if (useProc) { pump(track).catch(() => { useProc = false; video.play().catch(() => {}); }); for (let n = 0; n < 60 && !frame; n++) await new Promise((r) => setTimeout(r, 40)); }
      if (!useProc || !frame) { useProc = false; await video.play(); }
      return size();
    },
    stop() { stream?.getTracks().forEach((t) => t.stop()); video.pause(); video.srcObject = null; stream = null; frame?.close(); frame = null; frames = 0; frameAt = 0; },
    /**
     * The bottom part of the window (the status bar is there) at the game's size: { rgba, w, h, vw, vh, y0 } where y0 is the row of the full picture it starts at.
     * fraction: how much of the window's height, counted from the bottom.
     */
    grab(fraction = 0.4, width = GAME_WIDTH) {
      const { w: vw, h: vh } = size(); if (!stream || !vw) return null;
      const rs = Math.min(1, width / vw), fw = Math.round(vw * rs), fh = Math.round(vh * rs), h = Math.max(20, Math.round(fh * fraction)), sy = vh - Math.round(h / rs);
      if (cv.width !== fw || cv.height !== h) { cv.width = fw; cv.height = h; }
      cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = "high";
      try { cx.drawImage(source(), 0, sy, vw, vh - sy, 0, 0, fw, h); } catch { return null; }
      const d = cx.getImageData(0, 0, fw, h);
      return { rgba: d.data.buffer, w: fw, h, vw, vh, y0: fh - h };
    },
    /** Only the rectangle rect of the window shrunk to width: { rgba, w, h } (its own small canvas, so the status bar preview stays). */
    grabRect(rect, width = GAME_WIDTH) {
      const { w: vw } = size(); if (!stream || !vw) return null;
      const rs = Math.min(1, width / vw);
      if (part.width !== rect.w || part.height !== rect.h) { part.width = rect.w; part.height = rect.h; }
      px.imageSmoothingEnabled = true; px.imageSmoothingQuality = "high";
      try { px.drawImage(source(), rect.x / rs, rect.y / rs, rect.w / rs, rect.h / rs, 0, 0, rect.w, rect.h); } catch { return null; }
      return { rgba: px.getImageData(0, 0, rect.w, rect.h).data.buffer, w: rect.w, h: rect.h };
    },
    /** The newest frame at the window's own resolution, for previews that are zoomed: { source, w, h } or null. */
    raw() { const { w, h } = size(); return stream && w ? { source: source(), w, h } : null; },
    /** The whole window as it is now, at the game's own size: for choosing where HP, MP and EXP are read. */
    full() {
      const { w: vw, h: vh } = size(); if (!stream || !vw) return null;
      const rs = Math.min(1, (knownWidth(vw) ?? GAME_WIDTH) / vw), fw = Math.round(vw * rs), fh = Math.round(vh * rs);
      if (fullCv.width !== fw || fullCv.height !== fh) { fullCv.width = fw; fullCv.height = fh; }
      try { fullCx.drawImage(source(), 0, 0, vw, vh, 0, 0, fw, fh); } catch { return null; }
      return fullCv;
    },
    /** A picture of that bottom part as it was last grabbed, for the "where it reads" preview. */
    get canvas() { return cv; },
  };
}

/** Timers that keep their pace in a background tab (Chrome slows ordinary page timers to once a minute there). */
export function ticker(fn, ms) {
  let w = null, id = 1, timer = 0;
  try { w = new Worker(workerUrl("/maple-watch/tick-worker.js")); w.onmessage = () => fn(); w.postMessage({ id, ms }); } catch { timer = /** @type {any} */ (setInterval)(fn, ms); }
  return () => { if (w) { w.postMessage({ id, stop: true }); w.terminate(); } else clearInterval(timer); };
}
