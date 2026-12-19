/* test/one-look.mjs: ONE LOOK ON EVERY SALT SURFACE (16 Nov 2026, his word: "consistent across all apps", "layering, scrolling, visual", and
 * his four answers: slide under the bar, the bar beside the rail on Salt Admin, the lighter shadow everywhere, the bar of places on the Desk).
 * His report: no space between cards and a black shadow behind them on the Desk and Salt Admin, never on the Counter. Measured: on the Desk's
 * To do the book table and its Cover chart touched (0px), every pane inside a pane and every tile cast the 40px drop shadow, which showed through
 * the glass under it; in the two frames what scrolled was cut at a line under the bar and a pane's shadow cut flat at the column's sides.
 * jsdom lays nothing out, so the rules are proved as each surface's served stylesheets and markup, and two behaviours (the bar of places, the cap)
 * by driving the page. The measured pages (the bar and the rail at one place on all three at 1180, 1440 and 1920, 16px down on a phone; panes 14px
 * apart; one drop shadow on a page's own panes, none inside one) are the Chromium probe's, in the version's notes.
 *   O1  the recipe: a glass card casts no drop shadow (16 Nov 2026, his "you can still see the shadow"), a card inside a card none
 *   O2  the recipe's side frame: the bar laid over the column's one cell, the column one bar and a gap down, room for a shadow at each side, drawn
 *       from the bar's middle, running to the frame's foot with the rail --salt-frame-foot above it
 *   O3  the Desk: panes one under another 14px apart (not inside a grid that spaces them); a tile, and a pane inside a pane, no drop shadow; the
 *       Counter's 16px padding; a phone's 16px gutter and bar
 *   O4  the Desk: Ambient's working shell, as Salt Admin and the Counter (17 Dec 2026, the move to Ambient, the Desk, K2: the salt-ds frame,
 *       its rail floating from the orb under 1080px and its bar of places, went with it)
 *   O5  the Desk: the six places Ambient's dock, in VIEWS' order, a glyph and a word each, the place showing marked, a tap its road, its counts
 *   O6  Salt Admin: the side frame (the rail full height, the bar over the column right of it), to the screen's foot at the page's edge
 *   O7  Salt Admin and the Counter: once the page has moved, the bar casts the Desk's cap
 *   O8  the Counter: its rail 20px from its column, as the Desk's and Salt Admin's
 * Every assertion is red under its own mutation (test/one-look.mutations.json). */
import { readFileSync } from "node:fs";
import { JSDOM, VirtualConsole } from "jsdom";
import { openMaster } from "../tools/payload.mjs";
import { landingPage } from "../stmt/page.js";
import { SITE_RECIPES } from "../stmt/statement-css.js";

const J = JSON.stringify;
const sel = (r) => r.selectorText.replace(/\s*,\s*/g, ",").replace(/\s*>\s*/g, " > ").replace(/\s*\+\s*/g, " + ").replace(/\s+/g, " ").trim();
function rulesOf(sheets) {
  const all = [...sheets].flatMap((s) => [...s.cssRules]);
  const media = all.filter((r) => r.media).map((r) => ({ q: r.media.mediaText.replace(/\s+/g, ""), rules: [...r.cssRules].filter((x) => x.selectorText) }));
  const at = (q, s) => media.filter((m) => m.q === q).flatMap((m) => m.rules).filter((r) => sel(r) === s).map((r) => r.style.cssText).join(" ");
  const top = (s) => all.filter((r) => r.selectorText && sel(r) === s).map((r) => r.style.cssText).join(" ");
  return { at, top };
}
const sheetsOf = (html) => new JSDOM("<!doctype html><html><head>" + [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => "<style>" + m[1] + "</style>").join("") + "</head></html>",
  { virtualConsole: new VirtualConsole() }).window.document.styleSheets;

export async function run({ ok }) {
  const Q = "(min-width:1080px)", U = "(max-width:1079.98px)";
  /* O1, O2: the recipes as carried to the Counter and Salt Admin (the Desk carries the same file, design/salt-ds.css) */
  {
    const { at, top } = rulesOf(new JSDOM("<style>" + SITE_RECIPES + "</style>").window.document.styleSheets);
    const card = top(".salt-glass-card"), inner = top(".salt-glass-card .salt-glass-card");
    ok(/box-shadow: inset 0(px)? 1px 0(px)? var\(--salt-highlight\)/.test(card) && !/--salt-shadow/.test(card), "O1.1 a glass card casts no drop shadow on any surface, its highlight alone: " + card.slice(0, 200));
    ok(/box-shadow: inset 0(px)? 1px 0(px)? var\(--salt-highlight\)/.test(inner) && !/--salt-shadow/.test(inner), "O1.2 a card inside a card casts no drop shadow, its highlight alone: " + inner);
    const col = at(Q, ".salt-frame__col"), bar = at(Q, ".salt-frame__col > .salt-frame__bar"), main = at(Q, ".salt-frame__col > .salt-frame__main"),
      pane = at(Q, ".salt-frame__col > .salt-frame__main .salt-pane"), rail = at(Q, ".salt-frame--side > .salt-rail");
    ok(/display: grid/.test(col) && /grid-area: 1 \/ 1/.test(bar) && /grid-area: 1 \/ 1/.test(main) && /z-index: 3/.test(bar) && /align-self: start/.test(bar),
      "O2.1 the side frame's bar lies over the column's one cell, above what scrolls: " + J([col, bar]));
    ok(/padding: calc\(var\(--salt-frame-bar-h, 64px\) \+ var\(--salt-frame-gap, 20px\)\) var\(--salt-frame-room, 20px\) calc\(var\(--salt-frame-room, 20px\) \+ var\(--salt-frame-foot, 24px\)\)/.test(main)
      && /margin: 0(px)? calc\(-1 \* var\(--salt-frame-room, 20px\)\)/.test(main),
      "O2.2 the column opens one bar and a gap down and reaches past its sides and over its foot, so no shadow is cut flat: " + main);
    ok(/clip-path: inset\(calc\(var\(--salt-frame-bar-h, 64px\) \/ 2\) 0(px)? 0(px)? 0(px)?\)/.test(main), "O2.3 what slides under the bar is drawn from its middle down, nothing at its rounded corners: " + main);
    ok(/top: calc\(var\(--salt-frame-bar-h, 64px\) \+ var\(--salt-frame-gap, 20px\)\)/.test(pane) && /margin-bottom: var\(--salt-frame-foot, 24px\)/.test(rail),
      "O2.4 a pane holds under the bar, and the rail stands its foot above the screen's: " + J([pane, rail]));
  }
  /* O3, O4, O5: the Desk */
  const { w } = await openMaster();
  try {
    const d = w.document, { at, top } = rulesOf(d.styleSheets);
    /* 17 Dec 2026, the move to Ambient, the Desk (K12): the rules are design/desk/base.css's now, carried onto Ambient's tokens, and name only the
       panes the Desk still draws (the quote card and the update box left the markup) */
    const STACK = ":is(.card,.chartbox,.pend,.ledsum) + :is(.card,.chartbox,.pend,.ledsum)", GRID = ":is(.two,.kpis) > :is(.card,.chartbox,.pend)";
    ok(/margin-top: 14px/.test(top(STACK)) && /margin-top: 0(px)?/.test(top(GRID)),
      "O3.1 the Desk's panes one under another stand 14px apart, as the Counter's, and a grid's own gap is left alone: " + J([top(STACK), top(GRID)]));
    const flat = (s) => d.styleSheets && [...d.styleSheets].flatMap((x) => [...x.cssRules]).filter((r) => r.selectorText && sel(r).split(",").map((x) => x.trim()).includes(s) && !r.media).map((r) => r.style.cssText).pop() || "";
    /* 16 Nov 2026, his "you can still see the shadow": no pane casts one, so every box-shadow a .kpi or .card rule sets is the highlight alone */
    const casts = [...d.styleSheets].flatMap((x) => [...x.cssRules]).filter((r) => r.selectorText && !r.media && sel(r).split(",").map((x) => x.trim()).some((s) => s === ".kpi" || s === ".card") && r.style.boxShadow).map((r) => r.style.boxShadow);
    /* 17 Dec 2026, the move to Ambient, the Desk (K12): a tile is Ambient's (no .kpi rule of the Desk's left) and a pane is Ambient's flat
       surface, so every box-shadow a .kpi or .card rule sets is none, salt-ds's highlight having gone with it.
       19 Dec 2026, the Desk's redesign on Ambient: a page's own pane casts Ambient's card shadow, the one token Ambient's pane, tile and to-do
       cast on Salt Admin and the Counter (his "the lighter shadow everywhere", "consistent across all apps"), so the Desk's cards no longer
       stand flat beside theirs; never a shadow of the Desk's own, and a pane inside a pane still casts none */
    /* 19 Dec 2026, the review of the redesign: the Desk's layer had restated Ambient's pane (a ground, an edge, a radius and that shadow on
       .card and six more), against rule 6, while 38 of its 62 cards already wore amb-pane beside their hook. Every card wears it now
       (test/desk-redesign.mjs R10.4 reads each one drawn), so the layer casts nothing on a card: the shadow a card casts is the one Ambient's
       pane rule sets, which no rule of the Desk's changes, and a pane inside a pane is flattened by the layer's one rule for it */
    const inner = top(":is(.card,.pend,details.rcard) :is(.card,.chartbox,.apcal,.apside)");
    const paneCasts = [...d.styleSheets].flatMap((x) => [...x.cssRules]).filter((r) => r.selectorText && !r.media && sel(r).split(",").some((s) => /\.amb-pane$/.test(s.trim())) && r.style.boxShadow).map((r) => r.style.boxShadow);
    ok(casts.every((b) => /^none( !important)?$/.test(b)) && paneCasts.length > 0 && paneCasts.every((b) => b === "var(--amb-shadow-card)") && /box-shadow: none/.test(inner),
      "O3.2 a card casts Ambient's pane's shadow alone on the Desk, as on Salt Admin and the Counter, the layer none of its own, and a pane inside a pane none: " + J([casts, paneCasts, inner]));
    /* 17 Dec 2026, the move to Ambient, the Desk (K12): the Desk's older wrap and its bar's top variable drew nothing since K2 (no element
       wears .wrap), so they left with salt-ds; a phone's gutter is Ambient's screen's own (the safe area each side), and the Desk's layer
       restates neither. A card keeps the Counter's 16px padding.
       19 Dec 2026, the Desk's redesign on Ambient: that 16px is Ambient's own step (--amb-space-4) on every side at every width, so the
       18px at a card's sides and the phone's rule of its own are gone */
    const styleText = [...d.querySelectorAll("style")].map((x) => x.textContent).join("");
    /* 19 Dec 2026, the review of the redesign: the 16px is Ambient's pane's own padding, so no rule of the Desk's for a card or a pending
       card sets one, at any width */
    const pads = [...d.styleSheets].flatMap((x) => [...x.cssRules]).flatMap((r) => r.media ? [...r.cssRules] : [r])
      .filter((r) => r.selectorText && sel(r).split(/,(?![^()]*\))/).map((x) => x.trim()).some((s) => s === ".card" || s === ".pend") && /(^|[; ])padding(-[a-z]+)?:/.test(r.style.cssText)).map((r) => sel(r) + "{" + r.style.cssText + "}");
    const pane = [...d.styleSheets].flatMap((x) => [...x.cssRules]).filter((r) => r.selectorText && sel(r) === ".amb-pane").map((r) => r.style.cssText).join(" ");
    ok(pads.length === 0 && /padding: var\(--amb-space-4\)/.test(pane)
      && !/(^|[\s,{}])\.wrap[\s{,.>:]/.test(styleText) && !/--dbtop/.test(styleText)
      && /padding: 0 var\(--amb-inset-r\) calc\(var\(--amb-space-6\) \+ var\(--amb-safe-bottom\)\) var\(--amb-inset-l\);/.test(styleText),
      "O3.3 the Counter's 16px: a card's padding is Ambient's pane's own step, which the Desk restates at no width, and a phone's gutter is Ambient's screen's: " + J([pads, pane]));
    /* 17 Dec 2026, THE MOVE TO AMBIENT, THE DESK (K2; his A1 to A12, "Accept all"): the Desk's frame is Ambient's working shell, as Salt Admin's
       and the Counter's, so the screen's foot, the rail's foot and the rail's gap are Ambient's own rules, read for those two below (O6, O8) */
    const shell = d.getElementById("deskShell"), kids = shell ? [...shell.children].map((k) => k.tagName.toLowerCase() + "." + [...k.classList].join(".")) : [];
    ok(!!shell && shell.matches(".amb-shell.amb-shell--rail.amb-shell--work") && !shell.querySelector(":scope > .amb-appbar") && /^main\.amb-screen\.amb-screen--docked/.test(kids[0]) && /^div\.amb-dock/.test(kids[1] || "")
      && !d.querySelector(".salt-frame, #navbtn, .salt-rail, #deskApp"),
      "O4.1 the Desk is Ambient's working shell, its screen and its dock, as Salt Admin and the Counter, and no salt-ds frame, orb or rail is left: " + J(kids));
    const tabs = [...d.querySelectorAll("#tabs > .amb-tab[data-s]")], order = w.eval("VIEWS.map(v=>v.id)");
    ok(tabs.length === 6 && J(tabs.map((b) => b.dataset.s)) === J(order) && d.getElementById("tabs").parentElement.classList.contains("amb-dock")
      && tabs.every((b) => b.querySelector(":scope > svg.amb-icon use") && b.querySelector(":scope > span:not(.amb-tab__count)").textContent.trim()),
      "O5.1 the Desk's six places are Ambient's dock, in VIEWS' order, each a glyph and its word: " + J(tabs.map((b) => b.dataset.s)));
    tabs[1].click();
    const cur = tabs.filter((b) => b.getAttribute("aria-current") === "page").map((b) => b.dataset.s);
    ok(d.body.getAttribute("data-sec") === "money" && J(cur) === J(["money"]), "O5.2 a tap on the dock opens the place, and marks it: " + J([d.body.getAttribute("data-sec"), cur]));
    tabs[0].click();
    w.navCounts();
    const c = d.querySelector('#tabs [data-s="today"] [data-count]'), want = w.eval("railCounts().today") || 0;
    ok(!!c && c.classList.contains("amb-tab__count") && c.textContent === (want ? String(want) : "") && c.hidden === !want, "O5.3 the dock carries the counts, hidden at nought: " + J([c && c.textContent, want]));
  } finally { w.close(); }
  /* O6, O7, O8: 16 Nov 2026, THE MOVE TO AMBIENT (0.7.9). Salt Admin and the Counter are Ambient work screens, so his answers are Ambient's own rules and tokens:
     the bar beside the rail over what scrolls, to the screen's foot, the rail --amb-rail-foot (24px) above it and --amb-rail-gap (20px) from its column, and the
     cap once the screen has moved (ambient.js marks the shell data-amb-moved; what scrolls is then drawn from the bar's middle down). jsdom lays nothing out and
     drops container rules, so they are read as the served text; the measured figures are the probe's. The site's own layer restates none of it. */
  {
    const { AMB_CSS, AMB_TOKENS, AMB_JS, SITE_CSS } = await import("../stmt/statement-css.js");
    const flat = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ");
    const amb = flat(AMB_CSS), tok = flat(AMB_TOKENS + AMB_CSS), site = flat(SITE_CSS);
    const shellOf = (html, id) => { const d = new JSDOM(html, { virtualConsole: new VirtualConsole() }).window.document, g = d.getElementById(id); return { d, g, kids: g ? [...g.children].map((k) => k.tagName.toLowerCase() + "." + [...k.classList].join(".")) : [] }; };
    const A = shellOf(landingPage("", "ol-nonce", { master: "fixture-master", accounts: [] }), "roster"), C = shellOf(landingPage("0000-0000", "ol-nonce"), "tabs");
    /* 22 Nov 2026 (the place head): Salt Admin keeps no app bar (the + is gone) and the Counter keeps none either (its bell ends the status row, his answer 3), so each shell is the screen that scrolls and the dock */
    const workBare = (x) => !!x.g && x.g.matches(".amb-shell.amb-shell--rail.amb-shell--work") && !x.d.querySelector("#" + x.g.id + " > .amb-appbar") && /^main\.amb-screen\.amb-screen--docked/.test(x.kids[0]) && /^div\.amb-dock/.test(x.kids[1] || "");
    ok(workBare(A) && workBare(C) && /\.amb-shell--rail > \.amb-appbar \{ left: calc\(var\(--amb-rail-w\) \+ var\(--amb-dock-inset\) \+ var\(--amb-rail-gap\)\); \}/.test(amb)
      && !/(\.amb-appbar|\.amb-screen|\.amb-dock)[^{,]*\{[^}]*(left|right|inset|position|top|bottom|padding|margin|width)\s*:/.test(site),
      "O6.1 Salt Admin and the Counter are Ambient's work screens with no app bar since the place head (a bar, where a shell has one, stands beside the rail, not across it); the site's layer restates none of it: " + J([A.kids, C.kids]));
    ok(/--amb-rail-foot: 24px;/.test(tok) && /\.amb-shell--rail > \.amb-dock \{ inset: calc\(var\(--amb-dock-inset\) \+ var\(--amb-safe-top\)\) auto calc\(var\(--amb-rail-foot\) \+ var\(--amb-safe-bottom\)\)/.test(amb)
      && /--amb-pane-room: 20px;/.test(tok) && !/--amb-rail-foot|--amb-pane-room|--amb-dock-inset/.test(site),
      "O6.2 what scrolls runs to the screen's foot with 20px of room at a pane's sides, the rail 24px above the foot, by Ambient's tokens alone");
    /* 22 Nov 2026 (the place head): with a bar the cap is the bar's middle; with none, as on Salt Admin and the Counter now, it keeps only the safe area clear, Ambient 0.7.32's cap() marking it once it scrolls */
    ok(workBare(A) && workBare(C) && AMB_JS.includes('shell.toggleAttribute("data-amb-moved", moved)') && AMB_JS.includes('shell.toggleAttribute("data-amb-moved", off)')
      && /\.amb-shell\[data-amb-moved\]:has\(> \.amb-appbar\) > \.amb-screen--docked \{ clip-path: inset\(calc\(var\(--amb-bar-h\) - var\(--amb-tap\) \/ 2\) 0 0 0\); \}/.test(amb)
      && /\.amb-shell\[data-amb-moved\]:not\(:has\(> \.amb-appbar\)\) > \.amb-screen--docked \{ clip-path: inset\(var\(--amb-safe-top\) 0 0 0\); \}/.test(amb)
      && [A, C].every((x) => [...x.d.querySelectorAll("script")].some((s) => s.textContent.includes('toggleAttribute("data-amb-moved"'))) && !/data-amb-moved|clip-path|salt-stuck/.test(site),
      "O7 on Salt Admin and the Counter, once the screen has moved the shell is marked and what scrolls is drawn from the bar's middle down, or with no bar from the safe area down, Ambient's cap, not the page's");
    ok(workBare(C) && /--amb-rail-gap: 20px;/.test(tok) && /\.amb-shell--rail > \.amb-screen \{ --amb-inset-l: calc\(var\(--amb-rail-w\) \+ var\(--amb-dock-inset\) \+ var\(--amb-rail-gap\)/.test(amb) && !/--amb-inset-l|--amb-rail-gap/.test(site),
      "O8 the Counter's rail stands 20px from its column, as Salt Admin's, by Ambient's --amb-rail-gap: " + J(C.kids));
  }
}
