/* JSDOM 31'S OWN ANSWERS, PINNED.
 *
 * jsdom 31 answers CSS as a window of its own, and the checks written for it read through those answers without saying so. The four
 * width rewrites (`atWidth` in test/counter-tablet.mjs; `at` in the Phone frame section and the laptop section, both in test/verify.mjs;
 * `open` in test/test-surface-shell.mjs) answer width features only. Every other feature is jsdom's own answer: the served Counter and
 * Salt Admin carry 9 `(min-height: 640px)` blocks, 1 `(max-height: 479.98px)` and 6 `(hover: hover)`, the Desk a `(hover:none)` and two
 * `(pointer: coarse)` rail rules, so every "phone" reads 768px tall with a fine pointer and hover. A later jsdom could change any of these
 * answers with no check turning red. This section pins each in a bare window with a stylesheet, so it turns red first and names the
 * checks to read again; package.json pins jsdom at exactly 31.0.1 for the same reason.
 *
 * It also pins the colour scheme, motion, forced colours, the media types, the Desk's rail query and
 * env() with and without a fallback, and the two guards below, which every width rewrite runs.
 *
 * Proved red: test/jsdom-answers.mutations.json moves each media query in CANARY across the line jsdom 31 answers it at, and gives the
 * fallback-less env() a fallback, one at a time. The other four facts are falsified only by a different jsdom, so they carry no mutation:
 * run by hand against jsdom 30.1.1, the var(), zero-length and focus checks are red there (it returns a var() as its text,
 * writes a zero in minmax() and in a shorthand carrying a var() as 0, and focuses a control under a hidden ancestor), as is every media
 * feature check and the env() check (it answers no media feature and returns an env() as its text); its print and screen answers are
 * 31's, so that check is proved by its own two mutations alone. No jsdom at hand has a matchMedia of its own, so that check is proved by none. */
import { JSDOM } from "jsdom";

/* THE WIDTH REWRITES' TWO GUARDS, run by all four rewrites named above.
   `envAtZero`: jsdom 31 computes a declaration holding an env() with no fallback to its initial value (pinned below), so a 16px gutter
   written as calc(16px + env(safe-area-inset-left)) read as no gutter where Chromium draws 16px. Each env() with no fallback is given
   `, 0px`, so it computes as Chromium does at an inset of 0; only a hyphenated name is matched, so a page script's env(x) is never touched.
   `answeredOnly`: a rewrite answers `(min|max)-width: Npx` and leaves `(min|max)-height: Npx`, and `Nem` (Ambient 0.8.0 asks one), to jsdom's 768px
   window, 48em, both pinned below; any other feature on the window's size or shape (range syntax, an em width, a rem or calc() length, device-width, aspect-ratio, orientation) would be
   answered for jsdom's 1024x768 with no check knowing, so the rewrite throws on the page instead, naming each such feature. */
export const envAtZero = (text) => text.replace(/\benv\(\s*([a-z]+(?:-[a-z]+)+)\s*\)/gi, "env($1, 0px)");
const GEOMETRY = /width|height|aspect-ratio|orientation/i, PLAIN = /^\s*(?:(?:min|max)-width\s*:\s*[\d.]+px|(?:min|max)-height\s*:\s*[\d.]+(?:px|em))\s*$/;   /* case-sensitive, as the four rewrites are: `(MIN-WIDTH: 720PX)` is refused, not passed unanswered */
const groups = (q) => { const out = []; let depth = 0, from = 0;
  for (let i = 0; i < q.length; i++) { if (q[i] === "(") { if (depth++ === 0) from = i + 1; } else if (q[i] === ")" && depth > 0 && --depth === 0) out.push(q.slice(from, i)); }
  return out; };
export const unanswered = (text) => [...new Set([...text.matchAll(/@media\s*([^{]+)\{/g)]
  .flatMap((m) => groups(m[1]).filter((f) => GEOMETRY.test(f) && !PLAIN.test(f)).map((f) => "(" + f.trim() + ")")))];
/* given the section's `ok`, an unanswered feature is a failed check (red), not a throw (a crash, which tools/section.mjs counts as proving nothing) */
export const answeredOnly = (text, who, ok) => { const u = unanswered(text);
  if (!u.length) return text;
  const say = who + ": a width or height feature no rewrite answers, so jsdom would answer it for 1024x768: " + u.join(" | ");
  if (ok) { ok(false, say); return text; }
  throw new Error(say); };

/* each media rule sets `order: 1` on its own element only while its query holds; every element starts at `order: 0`, so a query that
   fails reads 0 and a dead read (an empty string) fails both ways */
export const CANARY = `#w1024, #w1025, #h768, #h769, #h48em, #h49em, #hover, #fine, #light, #motion, #forced, #print, #screen, #notCoarse { order: 0; }
@media (min-width: 1024px) { #w1024 { order: 1; } }
@media (min-width: 1025px) { #w1025 { order: 1; } }
@media (min-height: 768px) { #h768 { order: 1; } }
@media (min-height: 769px) { #h769 { order: 1; } }
@media (min-height: 48em) { #h48em { order: 1; } }
@media (min-height: 49em) { #h49em { order: 1; } }
@media (hover: hover) { #hover { order: 1; } }
@media (pointer: fine) { #fine { order: 1; } }
@media (prefers-color-scheme: light) { #light { order: 1; } }
@media (prefers-reduced-motion: no-preference) { #motion { order: 1; } }
@media (forced-colors: none) { #forced { order: 1; } }
@media print { #print { order: 1; } }
@media screen { #screen { order: 1; } }
@media not all and (pointer: coarse) { #notCoarse { order: 1; } }
:root { --canary-len: 13px; }
#tok { padding-left: var(--canary-len); }
#zero { padding: var(--canary-len) var(--canary-len) var(--canary-len) 0; grid-template-columns: minmax(0, 1fr) auto; }
#envBare { padding-left: calc(16px + env(safe-area-inset-left)); }
#envFall { padding-left: calc(16px + env(safe-area-inset-left, 0px)); }
#box { container: amb / inline-size; width: 500px; }
#cSized, #cNamed { order: 0; }
@container (min-width: 0px) { #cSized { order: 1; } }
@container amb (min-width: 0px) { #cNamed { order: 1; } }`;

const BODY = '<div id="w1024"></div><div id="w1025"></div><div id="h768"></div><div id="h769"></div><div id="h48em"></div><div id="h49em"></div><div id="hover"></div><div id="fine"></div>'
  + '<div id="light"></div><div id="motion"></div><div id="forced"></div><div id="print"></div><div id="screen"></div><div id="notCoarse"></div>'
  + '<div id="tok"></div><div id="zero"></div><div id="envBare"></div><div id="envFall"></div><div id="box"><div id="cSized"></div><div id="cNamed"></div></div>'
  + '<div hidden><p><button id="inHidden">hidden</button></p></div><button id="shown">shown</button>';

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
    const heightEm = [cs("h48em", "order"), cs("h49em", "order")];
    ok(heightEm[0] === "1" && heightEm[1] === "0" && unanswered("@media (min-height: 36em) {").length === 0 && unanswered("@media (min-width: 36em) {").length === 1,
      "jsdom 31 answers a height feature in em against the same 768px window at 16px, (min-height: 48em) holding and (min-height: 49em) not, so the width rewrites leave Ambient's one (min-height: 36em) block to it and still refuse a width in em: " + JSON.stringify(heightEm));
    ok(cs("hover", "order") === "1",
      "jsdom 31 answers (hover: hover) as a laptop: the served Counter's and Salt Admin's 6 (hover: hover) blocks apply in every read the width rewrites make, phones included, and the Desk's (hover:none) block never does: " + cs("hover", "order"));
    ok(cs("fine", "order") === "1",
      "jsdom 31 answers (pointer: fine) as a laptop: in every openMaster window, the v684 laptop's included, the Desk's rail rule under (min-width: 861px), not all and (pointer: coarse) holds and its (max-width: 860px) and (pointer: coarse) block does not, whatever width is answered: " + cs("fine", "order"));
    ok(cs("notCoarse", "order") === "1",
      "jsdom 31 holds not all and (pointer: coarse): the Desk's rail rule (min-width: 861px), not all and (pointer: coarse) holds through this branch at any width a rewrite answers, so a Desk read at a phone's width finds the rail sticky as on a laptop, never as on a touch phone: " + cs("notCoarse", "order"));
    ok(cs("light", "order") === "1",
      "jsdom 31 answers (prefers-color-scheme: light): every Counter, Salt Admin and Desk read is the light scheme, the served pages' (prefers-color-scheme: dark) block off, so a colour a check reads (the chosen controls' well and pill among them) is the light one: " + cs("light", "order"));
    ok(cs("motion", "order") === "1",
      "jsdom 31 answers (prefers-reduced-motion: no-preference): the served pages' (prefers-reduced-motion: reduce) block and the Desk's 11 stay off and its (prefers-reduced-motion: no-preference) block applies, so every read is with full motion: " + cs("motion", "order"));
    ok(cs("forced", "order") === "1",
      "jsdom 31 answers (forced-colors: none): the served pages' 13 (forced-colors: active) blocks and the Desk's 1 stay off in every read, so no check reads a system colour (GrayText, Canvas) in place of a token: " + cs("forced", "order"));
    const media = [cs("print", "order"), cs("screen", "order")];
    ok(media[0] === "0" && media[1] === "1",
      "jsdom 31 is a screen and not print: a rule under print never applies in a read and a rule under screen always does: " + JSON.stringify(media));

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

    const env = [cs("envBare", "padding-left"), cs("envFall", "padding-left")];
    ok(env[0] === "0px" && env[1] === "16px",
      "jsdom 31 computes a declaration holding an env() with no fallback to its initial value, and one with a fallback as Chromium does (30.1.1 returned the text): calc(16px + env(safe-area-inset-left)) reads 0px where Chromium draws 16px, so every width rewrite gives such an env() a 0px fallback (envAtZero) and the Phone frame's no-gutter checks can see a gutter written that way: " + JSON.stringify(env));

    /* the guard scans @media only, because jsdom applies no sized @container rule at all,
       30.1.1 and 31.0.1 alike (lib/jsdom/living/css/match/container.js holds a container query only when it has no query); a fact only
       another jsdom can falsify, so no mutation: a jsdom that applies them turns this check red first */
    const cq = [cs("cSized", "order"), cs("cNamed", "order")];
    ok(cq[0] === "0" && cq[1] === "0",
      "jsdom 31 (as 30.1.1) applies no sized @container rule, named or not, where Chromium applies one inside a sized container: the served sheets' 54 such rules (40 in AMB_CSS, 14 in SITE_CSS, counted 04 Dec 2026, mostly @container amb (min-width: 960px) and (max-width: 959px)) are off in every read, so no check reads them; when this turns red the width rewrites must answer @container too: " + JSON.stringify(cq));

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
