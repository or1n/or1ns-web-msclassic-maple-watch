// Step 1 of Maple Watch: share the MapleStory window. A compact bar along the bottom edge of the preview while nothing is shared (the centre, where alerts sit, stays free), clear states, and a small status chip.
// States: none (never shared) | waiting (the picker is open) | sharing | lost (it was shared, now it is not). `ui.share` keeps { asked, askedAt, was }.
import { html, nothing } from "/shared/js/view.mjs";
import { shareHint } from "/shared/js/share-check.mjs";
import { shareBus } from "./watch-bus.mjs";

export function shareStatus(deps, ui) {
  const s = (ui.share ??= { asked: false, askedAt: 0, was: false });
  if (deps.shareState()) { s.was = true; s.asked = false; return "sharing"; }
  if (s.asked && Date.now() - s.askedAt < 90_000) return "waiting";
  return s.was ? "lost" : "none";
}
const WORDS = { none: "Not shared", waiting: "Waiting for the picker ...", sharing: "Sharing", lost: "Sharing stopped, click to share again" };
/** The call to action: one row (title, button, short hint) on the preview's bottom edge; while sharing only a warning that the window is not the game. */
export function shareCard(deps, ui, redraw) {
  const st = shareStatus(deps, ui);
  const go = () => { ui.share.asked = true; ui.share.askedAt = Date.now(); redraw(); deps.askShare(); };
  if (st === "sharing") return shareBus.verdict?.level !== "warn" ? nothing : html`<div class="ui-share-cta" data-level="warn" role="alert">
    <h2>Check the shared window</h2><button class="btn" type="button" @click=${() => { shareBus.ask.stop(); go(); }}>Share again</button><p>${shareBus.verdict.text}</p></div>`;
  return html`<div class="ui-share-cta" role="region" aria-label="Share the game window">
    <h2>${st === "lost" ? "Sharing stopped" : "Step 1: Share the game"}</h2>
    <button class="btn btn--primary btn--lg" type="button" ?disabled=${st === "waiting"} @click=${go}>${st === "lost" ? "Share again" : "Share MapleStory window"}</button>
    <p>${st === "waiting" ? `Pick it in the dialog. ${shareHint(shareBus.game)}` : shareHint(shareBus.game)}</p></div>`;
}
/** The chip in the session bar row: state and the live new pictures per second. */
export function shareChip(deps, ui, cap) {
  const st = shareStatus(deps, ui), n = cap?.newFps ?? 0;
  return html`<span class="ui-sharechip" data-state=${st} role="status">${st === "sharing" ? `${shareBus.verdict?.level === "warn" ? "Wrong window? " : ""}Sharing: ${n.toFixed(1)} new pictures/s` : WORDS[st]}${st === "sharing" ? nothing : html` <button class="btn btn--sm" type="button" @click=${() => { ui.share.asked = true; ui.share.askedAt = Date.now(); deps.askShare(); }}>Share</button>`}</span>`;
}
