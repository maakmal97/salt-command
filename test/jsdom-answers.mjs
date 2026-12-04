/* 04 Dec 2026: JSDOM 31'S OWN ANSWERS, PINNED (the review of the jsdom 31 lane, finding 2).
 *
 * jsdom 31 answers CSS as a window of its own, and the checks re-aimed to it read through those answers without saying so. The four
 * width rewrites (`atWidth` in test/counter-tablet.mjs; `at` in the Phone frame section and the v684 laptop, both in test/verify.mjs;
 * `open` in test/test-surface-shell.mjs) answer width features only. Every other feature is jsdom's own answer: the served Counter and
 * Salt Admin carry 9 `(min-height: 640px)` blocks, 1 `(max-height: 479.98px)` and 6 `(hover: hover)`, the Desk a `(hover:none)` and two
 * `(pointer: coarse)` rail rules, so every "phone" reads 768px tall with a fine pointer and hover. A later jsdom could change any of these
 * answers with no check turning red. This section pins each in a bare window with a stylesheet, so it turns red first and names the
 * checks to read again; package.json pins jsdom at exactly 31.0.1 for the same reason.
 *
 * Proved red: test/jsdom-answers.mutations.json moves each media query in CANARY across the line jsdom 31 answers it at, one at a time.
 * The other four facts are falsified only by a different jsdom, so they carry no mutation: run by hand against jsdom 30.1.1 (04 Dec 2026),
 * the var(), zero-length and focus checks were red there (it returned a var() as its text, wrote a zero in minmax() and in a shorthand
 * carrying a var() as 0, and focused a control under a hidden ancestor), as were the four media checks (it answered no media feature).
 * No jsdom at hand has a matchMedia of its own, so that check is proved by none. */
import { JSDOM } from "jsdom";

/* each media rule sets `order: 1` on its own element only while its query holds; every element starts at `order: 0`, so a query that
   fails reads 0 and a dead read (an empty string) fails both ways */
export const CANARY = `#w1024, #w1025, #h768, #h769, #hover, #fine { order: 0; }
@media (min-width: 1024px) { #w1024 { order: 1; } }
@media (min-width: 1025px) { #w1025 { order: 1; } }
@media (min-height: 768px) { #h768 { order: 1; } }
@media (min-height: 769px) { #h769 { order: 1; } }
@media (hover: hover) { #hover { order: 1; } }
@media (pointer: fine) { #fine { order: 1; } }
:root { --canary-len: 13px; }
#tok { padding-left: var(--canary-len); }
#zero { padding: var(--canary-len) var(--canary-len) var(--canary-len) 0; grid-template-columns: minmax(0, 1fr) auto; }`;

const BODY = '<div id="w1024"></div><div id="w1025"></div><div id="h768"></div><div id="h769"></div><div id="hover"></div><div id="fine"></div>'
  + '<div id="tok"></div><div id="zero"></div><div hidden><p><button id="inHidden">hidden</button></p></div><button id="shown">shown</button>';

export async function run({ ok }) {
  const dom = new JSDOM("<!doctype html><html><head><style>" + CANARY + "</style></head><body>" + BODY + "</body></html>");
  const w = dom.window, d = w.document, cs = (id, p) => w.getComputedStyle(d.getElementById(id)).getPropertyValue(p);
  try {
    const width = [cs("w1024", "order"), cs("w1025", "order")];
    ok(width[0] === "1" && width[1] === "0",
      "jsdom 31 answers a width feature for a 1024px window, (min-width: 1024px) holding and (min-width: 1025px) not: the four width rewrites (atWidth in test/counter-tablet.mjs, at in the Phone frame section, the v684 laptop at 1440px, open in test/test-surface-shell.mjs) answer every width feature themselves for this reason, and a read left unanswered is the Desk under 1080px: " + JSON.stringify(width));
    const height = [cs("h768", "order"), cs("h769", "order")];
    ok(height[0] === "1" && height[1] === "0",
      "jsdom 31 answers a height feature for a 768px window, (min-height: 768px) holding and (min-height: 769px) not: every phone the width rewrites read is 768px tall, so the served Counter's and Salt Admin's 9 (min-height: 640px) blocks apply and its 1 (max-height: 479.98px) block does not, in the Phone frame section and test/counter-tablet.mjs alike: " + JSON.stringify(height));
    ok(cs("hover", "order") === "1",
      "jsdom 31 answers (hover: hover) as a laptop: the served Counter's and Salt Admin's 6 (hover: hover) blocks apply in every read the width rewrites make, phones included, and the Desk's (hover:none) block never does: " + cs("hover", "order"));
    ok(cs("fine", "order") === "1",
      "jsdom 31 answers (pointer: fine) as a laptop: in every openMaster window, the v684 laptop's included, the Desk's rail rule under (min-width: 861px), not all and (pointer: coarse) holds and its (max-width: 860px) and (pointer: coarse) block does not, whatever width is answered: " + cs("fine", "order"));

    /* a var() read resolved, and moving with its token when the token is set on the element to a length nothing else uses */
    const tok = cs("tok", "padding-left");
    d.getElementById("tok").style.setProperty("--canary-len", "17px");
    const moved = cs("tok", "padding-left");
    d.getElementById("tok").style.removeProperty("--canary-len");
    ok(tok === "13px" && moved === "17px",
      "jsdom 31 resolves a var() in getComputedStyle to its value, as Chromium does (30.1.1 returned the token's text): every re-aim that moves a token and reads the value follow it leans on it (the chosen controls' fill in 24 Sep 2026's chosen pill, S7 polish Rewards' 17px, the Phone frame's gap, test/counter-tablet.mjs's sheets, the Actions and Ghosts recipes, test/home-pay-foot.mjs's tap heights): " + JSON.stringify([tok, moved]));

    const zero = [cs("zero", "padding-left"), cs("zero", "grid-template-columns")];
    ok(zero[0] === "0px" && zero[1] === "minmax(0px, 1fr) auto",
      "jsdom 31 writes a zero length as 0px, in a shorthand carrying a var() and inside minmax() too (30.1.1 wrote 0 in both): S7 polish Rewards' 0px cells, the Phone frame's 0px rows and the Actions recipe's 66px minmax(0px, 1fr) lean on it: " + JSON.stringify(zero));

    /* focus asked of a control under a hidden ancestor, then of a shown one (the control: focus works at all), then of the hidden one again */
    const before = d.activeElement;
    d.getElementById("inHidden").focus();
    const afterHidden = d.activeElement;
    d.getElementById("shown").focus();
    const afterShown = d.activeElement;
    d.getElementById("inHidden").focus();
    const afterBoth = d.activeElement, idOf = (e) => (e ? e.id || e.tagName : "none");
    ok(afterHidden === before && before === d.body && afterShown === d.getElementById("shown") && afterBoth === afterShown,
      "jsdom 31, like a browser, gives no focus to a control under a hidden ancestor and leaves the active element where it was, while a shown control takes it (30.1.1 focused the hidden one): test/order-stream-v8-list.mjs's 7c enters Account before it asks the focus back for this reason: " + JSON.stringify([before, afterHidden, afterShown, afterBoth].map(idOf)));

    ok(typeof w.matchMedia === "undefined",
      "jsdom 31 has no window.matchMedia: the stub at tools/payload.mjs:79 (w.matchMedia || ...) answers every page script's query false only while jsdom has none; a jsdom with its own would answer the Desk's scripts for 1024x768 in every openMaster window, the v684 laptop's included: " + typeof w.matchMedia);
  } finally { w.close(); }
}
