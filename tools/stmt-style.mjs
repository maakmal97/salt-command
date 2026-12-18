/* tools/stmt-style.mjs: THE STATEMENT IN THE SALT IDENTITY.
 *
 * v472 put the Salt design system onto the desk (docs/DESIGN.md). The statement was left
 * behind: it still carried the pre-identity scheme in hardcoded hexes, #0f1115 and #2a3140
 * and #ffc75a, so the one document a customer ever sees was the only surface not drawn in
 * the product's own material.
 *
 * TWO THEMES (11 Oct 2026, his word): the :root block is Night and the :root[data-theme="tide"] block after it is Tide, both
 * read the same way. The Counter sets data-theme on <html> from the device's choice (stmt/page.js); nothing below holds a
 * colour that is not a token (12 Oct 2026, Phase 5b): the print block is drawn in the system's paper inks, --salt-paper-*,
 * which are the same under both themes, and a tint is a mix of a token into transparent.
 *
 * ONE COPY OF THE TOKENS, NOT A SECOND. The :root block is read out of design/salt-ds.css at
 * generation time rather than transcribed, so a retune of the design system reaches the
 * statement with nothing to keep in step. What is NOT carried over is the rest of that file:
 * the salt- recipes are a desk vocabulary and a statement uses none of them, so inlining all
 * 45KB into every one of thirty-five standalone documents, every month, would be weight in
 * the repo for nothing. The tokens are the part that must not drift, and they are 3KB.
 *
 * THE THREE SEMANTIC WORDS ARE READ FROM THE CUSTOMER'S SIDE, and that is a real decision
 * rather than an oversight. On the desk, verdigris is "settled and owed to you" and ember is
 * "what you owe", where "you" is the owner. This document is read by the buyer, so the same
 * two words point the other way round: HIS outstanding balance is ember, because it is what
 * he owes, and salt still to collect is verdigris, because it is owed to him. Keeping the
 * desk's polarity here would print a customer's debt in the colour of a settled account.
 * Steel stays pending in both readings. There is no fourth colour: a gift is not a state, so
 * it is mist, and a cancelled line is struck through rather than coloured.
 *
 * THE WORKER CANNOT READ A FILE, AND THIS FILE DOES. That is what broke the first attempt:
 * the unlock page imported this module, so the Worker bundle pulled in node:fs, node:path and
 * node:url, and the Cloudflare build failed. Even had it bundled, readFileSync would have
 * thrown on every request. So the stylesheet is GENERATED into stmt/statement-css.js by
 * `node tools/stmt-style.mjs --sync`, the statements Worker imports that plain constant, and
 * `--check` proves the generated copy is what this file produces. It is the same arrangement
 * the engines, the book and the geography already use: one source, a generated copy where the
 * source cannot reach, and CI holding the two together.
 *
 * PRINT IS NOT AN AFTERTHOUGHT. These are printed and photographed, and a dark page prints as
 * a black rectangle or not at all, so the print block inverts to ink on white and keeps the
 * three semantic words legible as ink colours (the --salt-paper-* tokens of the design system).
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { carried } from "./ambientsync.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** The design system's own :root block, verbatim, and after it the Tide block (11 Oct 2026, his word: two themes, Night and
    Tide, on every surface). Night is :root; Tide is :root[data-theme="tide"], which restates colour tokens only, so a page
    wears it by setting data-theme on <html> and every rule below follows. A document that sets no attribute stays Night:
    the sealed issues and his sheets carry the Tide block unused. */
export function saltTokens() {
  const css = readFileSync(join(REPO, "design", "salt-ds.css"), "utf8");
  const m = /:root\s*\{[\s\S]*?\n\}/.exec(css), t = /:root\[data-theme="tide"\]\s*\{[\s\S]*?\n\}/.exec(css);
  if (!m) throw new Error("stmt-style: no :root block in design/salt-ds.css");
  if (!t) throw new Error("stmt-style: no :root[data-theme=\"tide\"] block in design/salt-ds.css");
  return m[0] + "\n\n" + t[0];
}

/** The brand faces' @font-face rules, vendored as design/fonts.css (22 Sep 2026): the page carries
    them first and the Worker serves the files they name from stmt/fonts.js.
    THE ADDRESS IS MADE ABSOLUTE HERE (stage 1 of the Counter redesign, 24 Sep 2026). The vendored
    rules say url(fonts/...), which is right beside the desk and wrong on this site: the page is also
    served at /s/<token> and /g/<id>, where a relative url asks /s/fonts/ and /g/fonts/, and the Worker
    serves the faces at /fonts/ alone. The desk's copy is untouched. */
export function fontFaceCss() {
  /* THE COMMENT IS LEFT OUT (06 Nov 2026): the vendored file's own note names the other sites that inline these rules, and a customer is served this
     constant. The rules are the file's, to the character. */
  const css = readFileSync(join(REPO, "design", "fonts.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s+/, "").split("url(fonts/").join("url(/fonts/");
  if (/url\((?!\/fonts\/)/.test(css)) throw new Error("stmt-style: a face in design/fonts.css is not under fonts/, so the site would not serve it");
  return css;
}

/* THE SYSTEM'S RECIPES THE SITE USES, VERBATIM (22 Sep 2026, his instruction that the Counter use
   the design system rather than restate it): the one filled button, the quiet one, the field, the
   tab strip and the state chip, sliced by their headers out of the same vendored stylesheet as the
   tokens. The page carries them beside the tokens, so a recipe changed upstream reaches the
   customer at the next sync, and the page's own layer decides only geometry. */
export const RECIPE_HEADS = [
  "/* ---- Pill button ---- */", "/* ---- Fields ---- */", "/* ---- Tab strip ---- */",
  "/* ---- Status chip:", "/* ---- Ghost button:", "/* ---- Status chip, the added tones ---- */",
  /* STAGE 2 OF THE COUNTER REDESIGN (24 Sep 2026): the nine recipes the system gained for it, and
     fold 2.11's, the ones the Counter will use from stage 3 on. Carried before the page uses them, so
     a stage 3 fold changes markup and never this list. The Sheet's close control is the Orb, carried
     from its own section since the review of 24 Sep 2026 (it lived inside the Desk bar's).
     FOR STAGE 3, WHAT IS CARRIED BUT NEEDS THE PAGE'S SCRIPT: Steps reads --salt-steps-n (4 unless set)
     and the Meter its fill and marker from --salt-fill and --salt-mark (0 unless set), which the
     components write in a style attribute. This page's style-src is a nonce and refuses a style
     attribute, so either one written in markup draws four steps or an empty bar: set them from the
     nonce'd script through el.style.setProperty, which the policy allows, and leave the Meter off the
     guest board, where no script runs. And the Code field is held to its width only inside its
     wrapper, .salt-code, the container it measures. */
  "/* ---- Sheet:", "/* ---- Orb:", "/* ---- App bar:", "/* ---- Inbox row:", "/* ---- Option ---- */",
  "/* ---- Code field ---- */", "/* ---- Statement lines ---- */", "/* ---- Ledger list, plain ---- */",
  "/* ---- Steps:", "/* ---- Bubble and thread:",
  "/* ---- Glass card ---- */", "/* ---- Eyebrow ---- */", "/* ---- KPI tile:", "/* ---- Action:",
  "/* ---- Approve card:", "/* ---- Insight:", "/* ---- Meter:", "/* ---- Ledger list ---- */",
  "/* ---- Queue chip:", "/* ---- QR panel.", "/* ---- Desk rail", "/* ---- Plan:",
  /* 5 NOV 2026, HIS WORD ("like Mail or Messages on a Mac"): his page's frame from 1080px, the bar and the rail fixed and the column
     the one scroll box, and the pane a record opens in, its one main action pinned at its foot (salt-ds 1.28.0) */
  "/* ---- Frame and pane",
  /* PHASE 5 OF THE SALT ADMIN REDESIGN (12 Oct 2026): the three recipes his page was drawing by hand. Metric row, a label over a
     figure, which the approve card's figures were drawn on maker-facts lines for lack of (#142) and the report card's three
     cells restated; Table, the hours grid; Product tag, the book's name on a row of his page, its hue the book's own accent
     (PRODUCTS.accent in ledger/book.json, reached as the system's --salt-product-* token). Product tag is his page's alone:
     no customer's page draws one, and the site's rule that a product is a mark and never a word stands. */
  "/* ---- Metric row ---- */", "/* ---- Table (synced to the desk", "/* ---- Product tag:",
  /* 18 OCT 2026, HIS WORD: THE LIGHT IS THE SYSTEM'S, as the Desk draws it. The ground was two radial gradients restated here at a fraction of the
     orbs' strength, so the glass rail and cards read flat black on the Counter and warm on the Desk. Aurora is carried whole and both pages draw
     .salt-aurora--page --fixed first in the body; the layer below only lays it under the content. The system's last section comes with it: no Aurora under
     reduced transparency or on paper, and the pane fill where a renderer cannot frost the glass. */
  "/* ---- Aurora ---- */", "/* ---- Where the frost cannot be drawn ----",
  /* and the Desk bar, which heads Salt Admin as it heads the Desk (18 Oct 2026) */
  "/* ---- Desk bar (synced to the desk",
  /* COUNTER BATCH A (18 Oct 2026, salt-ds 1.7.0): the root and the brand title, which head the wide rail as Salt Counter, and the nine recipes the
     batch drew: the state chip's glyph, the marked steps, the turning notice, the receipt, the band, the empty state, the card that is a link, the pin
     and the glance. Carried before the page uses them, so each part of the batch changes markup and never this list. */
  "/* ---- Root ---- */", "/* ---- Brand title ---- */", "/* ---- Status glyph:", "/* ---- Steps, marked:", "/* ---- Notice:",
  "/* ---- Ledger list, receipt:", "/* ---- Band:", "/* ---- Empty state:", "/* ---- Glass card, link:", "/* ---- Pin:", "/* ---- Glance:",
  /* COUNTER BATCH C (20 Oct 2026, salt-ds 1.9): the slider, his pick of three, for a choice of two to six that fits a phone */
  "/* ---- Segment (",
  /* 26 Oct 2026 (his word on Salt Admin's This device): one thing on or off, and the plain list of settings that holds it */
  "/* ---- Switch (",
  "/* ---- Settings (",
  /* SALT ADMIN NEEDS YOU (22 Oct 2026, his canvas): the kinds are a text tab row on the system's Nav bar, so its link is carried */
  "/* ---- Nav bar ---- */",
  /* PLAN VERSION 9 (03 Nov 2026, salt-ds 1.24.0): a book's units chosen on Order, a step at a time */
  "/* ---- Stepper (",
  /* PLAN VERSION 10 (03 Nov 2026, salt-ds 1.25.0): a book's mark as a coin, and the restock light as a dot and its word beside it */
  "/* ---- Coin (",
  /* 9 NOV 2026, HIS WORD (salt-ds 1.30.0): no scrollbar drawn on any surface, so a page that scrolls and one that does not are the same width */
  "/* ---- No scrollbars (",
];
export function siteRecipes() {
  const css = readFileSync(join(REPO, "design", "salt-ds.css"), "utf8");
  /* IN THE SYSTEM'S OWN ORDER, whatever the order of the list: a modifier (the plain ledger list, the
     code field) wins over its base only by coming after it, as it does upstream. */
  const out = RECIPE_HEADS.map((h) => {
    const i = css.indexOf(h);
    if (i < 0) throw new Error("stmt-style: no recipe headed " + h + " in design/salt-ds.css");
    if (css.indexOf(h, i + 1) >= 0) throw new Error("stmt-style: two recipes headed " + h + " in design/salt-ds.css");
    const j = css.indexOf("\n/* ---- ", i + h.length);
    return [i, css.slice(i, j < 0 ? css.length : j)];
  }).sort((a, b) => a[0] - b[0]).map((s) => s[1]).join("\n")
    /* NOT THE SELECT. The recipe draws its chevron with a data: image, and this site's page loads
       NOTHING, a data: URL included (asserted since v694): its own select.fld draws the chevron
       out of two gradients and keeps it. Stripped here, and a url( anywhere else in a recipe
       stops the generation rather than the suite. */
    .replace(/\n\.salt-field__input\.salt-field__select \{[^}]*\}/, "")
    /* NOT THE COMMENTS (24 Sep 2026). The system's notes name its other surfaces (the Inbox row's
       names Salt Admin, which S1 1.10 keeps off the customer's page) and are a fifth of the bytes;
       the rules are carried whole, the prose stays upstream. No recipe holds a string with a comment
       mark in it; one that did would unbalance the braces, which stops the generation. */
    .replace(/\/\*[\s\S]*?\*\//g, "").replace(/\n{3,}/g, "\n\n");
  if (/url\(/.test(out)) throw new Error("stmt-style: a site recipe carries a url(), which the page may not load");
  if (out.split("{").length !== out.split("}").length) throw new Error("stmt-style: the site recipes' braces do not balance");
  return out;
}

/* The statement's own layer. Class names are the ones stmtDoc already emits: this is a
   change of material, not a rewrite of the markup, for the same reason v472 was a layer. */
const LAYER = `
/* 18 OCT 2026, HIS WORD: THE DESK'S TYPE AND GUTTER, from salt-ds. A heading is the display face at 300, as the Desk's; every figure, label and
   total is at the system's 500, where this layer had set 600 and 700 (the system keeps 700 for the one filled pill); the page starts 22px from the top, as the Desk's does. */
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{
  margin:0;padding:22px 18px 60px;
  color:var(--salt-text);
  background:var(--salt-obsidian);
  font-family:var(--salt-font-display);
  font-size:var(--salt-text-md);line-height:1.6;-webkit-font-smoothing:antialiased}
/* the light is the system's Aurora (SITE_RECIPES), the first thing in the body; laid under every block of the page and over the body's ground, a selector that outweighs the recipe's z-index, which the recipes, coming later, would otherwise win */
body>.salt-aurora{z-index:-1}

/* FIGURES IN MONO, SENTENCES IN THE DISPLAY FACE. Decision 3 of the identity, and the whole
   figure vocabulary of a statement is listed here once. */
.dt,.q,.amt,.u,.tr>span:last-child,.owedv,.who,.idx td,.mini td,.mini th,.pw,
.ok,.due,.pend,.cx,.owedunits,.gift,.nilamt,.eyebrow,.whol,th,.rvh,.slab
  {font-family:var(--salt-font-mono);font-variant-numeric:tabular-nums}

.w{max-width:620px;margin:0 auto}
.eyebrow{font-size:var(--salt-text-xs);letter-spacing:.32em;color:var(--salt-copper);
  font-weight:500;margin:0 0 10px;text-transform:uppercase}
/* a section head is the system's 500, never the browser's bold (18 Oct 2026) */
h2,h3,h4{font-weight:500}
h1,h2.stmth{margin:0;font-size:var(--salt-text-2xl);font-weight:300;letter-spacing:.04em;line-height:1.12;
  font-family:var(--salt-font-display)}
.meta{color:var(--salt-text-muted);font-size:var(--salt-text-sm);margin:10px 0 0}
.whol{font-size:var(--salt-text-xs);letter-spacing:.2em;text-transform:uppercase;
  color:var(--salt-copper);font-weight:500;margin:0}
.whol.gap1{margin:26px 0 0}.whol.gap2{margin:30px 0 0}
.who{margin:8px 0 4px;font-size:var(--salt-text-lg);font-weight:500;color:var(--salt-text);
  letter-spacing:.06em}
/* brass leads the hairlines: decision 1 */
.rule{height:1px;background:var(--salt-line);margin:24px 0 4px;border:0}

.tblw{overflow-x:auto;-webkit-overflow-scrolling:touch}
table{width:100%;border-collapse:collapse;min-width:340px}
/* UX1, 24 Sep 2026: A LIVE TABLE FITS THE PHONE'S COLUMN. Held at 340px inside a box of 280 to 335, the
   Status column was cut mid-word with nothing to say the box scrolls; the long status line wraps instead,
   and the box stays only as the net. .tblw is on live documents alone, so a sealed issue keeps the look it
   was issued with. */
.tblw table{min-width:0}
.tblw .owedunits{white-space:normal}
/* UX10: each column is set apart from the one before, where the quantity and the amount read as one token */
.tblw td+td,.tblw th+th{padding-left:10px}
table.rft{margin-top:10px}
th{font-size:var(--salt-text-xs);letter-spacing:.16em;text-transform:uppercase;
  color:var(--salt-text-muted);font-weight:500;padding:0 0 10px;text-align:right;white-space:nowrap}
th.l{text-align:left}
td{padding:15px 0;border-bottom:1px solid var(--salt-line-faint);text-align:right;vertical-align:top}
td.l{text-align:left}
.dt{font-size:var(--salt-text-md);color:var(--salt-text)}
.nodt{color:var(--salt-text-muted)}
.sub2{font-size:var(--salt-text-sm);color:var(--salt-text-muted);margin-top:4px;
  font-family:var(--salt-font-display)}
.rsn{font-size:var(--salt-text-sm);color:var(--salt-text-muted);font-family:var(--salt-font-display)}
.q{font-size:var(--salt-text-md);color:var(--salt-mist-light)}
.u{font-size:var(--salt-text-xs);color:var(--salt-text-muted);margin-left:5px}
/* v782: THE BOOK'S MARK, beside the quantity it qualifies. It takes the row's own colour rather
   than the book's hue, because a statement is read on paper as often as on a screen and a hue
   that survives one may not survive the other; the SHAPE is what carries the meaning, which is
   why the shape is also the accessible name. .sr is the name for a screen reader and is off the
   page rather than display:none, which would take it out of the accessibility tree as well. */
.pm{display:inline-flex;align-items:center;margin-right:5px;vertical-align:-1px;color:var(--salt-text-muted)}
.pm .psym{display:block}
.sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
.amt{font-size:var(--salt-text-lg);font-weight:500;color:var(--salt-text)}

/* THE THREE WORDS. Each is a mono word in its colour; nothing here is a filled badge. */
.ok{font-size:var(--salt-text-sm);color:var(--salt-verdigris);letter-spacing:.02em}
.due{font-size:var(--salt-text-sm);font-weight:500;color:var(--salt-ember);white-space:nowrap}
.pend{color:var(--salt-steel);font-weight:500;font-size:var(--salt-text-sm);letter-spacing:.02em}
.owedunits{font-size:var(--salt-text-sm);color:var(--salt-verdigris);margin-top:5px;
  font-weight:500;white-space:nowrap}
.cx{color:var(--salt-text-muted);font-weight:500;font-size:var(--salt-text-sm);letter-spacing:.02em}
.cxn{color:var(--salt-text-muted);font-weight:500}
.cxr{text-decoration:line-through;text-decoration-thickness:1px;opacity:.45}
.gift{font-size:var(--salt-text-sm);color:var(--salt-mist-light);letter-spacing:.02em;white-space:nowrap}
.nilamt{color:var(--salt-text-muted);font-weight:400}

.tot{margin-top:30px}
.tot:not(.salt-settings) .tr{display:flex;justify-content:space-between;align-items:baseline;gap:14px;padding:8px 0;
  font-size:var(--salt-text-sm);color:var(--salt-text-muted)}
/* the figure is the row's own last child: the cancelled note nested in the words wraps (S7-R4, 25 Sep 2026) */
.tot:not(.salt-settings) .tr>span:last-child{color:var(--salt-text);white-space:nowrap}
.tot:not(.salt-settings) .tr.big{margin-top:10px;padding-top:16px;border-top:1px solid var(--salt-line);
  font-size:var(--salt-text-xl);font-weight:500;color:var(--salt-text)}
.tot:not(.salt-settings) .tr.big span:last-child{color:var(--salt-ember)}
.tot:not(.salt-settings) .tr.big.clear span:last-child{color:var(--salt-verdigris)}
.tot:not(.salt-settings) .tr.sub{color:var(--salt-text-muted);font-size:var(--salt-text-sm)}
/* 28 Oct 2026 (his yes, the statement in the language): the live footer is a settings list, the figures at the right in the text
   colour, the balance in ember or verdigris, a row of marks alone, and a line under the sums in the muted ink */
.tot.salt-settings .salt-settings__value{color:var(--salt-text);font-size:var(--salt-text-md)}
.tot.salt-settings .tr.big .salt-settings__value{color:var(--salt-ember)}
.tot.salt-settings .tr.big.clear .salt-settings__value{color:var(--salt-verdigris)}
.tot.salt-settings .tr.sub .salt-settings__label{color:var(--salt-text-muted);font-size:var(--salt-text-sm)}
.tot.salt-settings .salt-settings__row--tiles{min-height:0;padding:12px 0}
.tot.salt-settings .salt-settings__row--tiles .mtiles{margin:0}

/* GLASS ONCE: a pane is white 3% with a brass hairline. A pane inside a pane is flat. */
.owed,.rec{margin-top:26px;border:1px solid var(--salt-line);border-radius:var(--salt-radius-md);
  background:var(--salt-glass)}
.owed{padding:20px 22px}
.owedl{margin:0;font-size:var(--salt-text-xs);letter-spacing:.2em;text-transform:uppercase;
  color:var(--salt-copper);font-weight:500}
.owedv{margin:8px 0 0;font-size:var(--salt-text-2xl);font-weight:500;color:var(--salt-verdigris);
  letter-spacing:-.01em}
.owedv>span:last-child{font-size:var(--salt-text-md);font-weight:500;margin-left:6px;color:var(--salt-text-muted)}
.owedn{margin:12px 0 0;font-size:var(--salt-text-sm);color:var(--salt-text-muted);line-height:1.6}
.rec{padding:22px 22px 8px}
.recl{margin:0 0 18px;font-size:var(--salt-text-xs);letter-spacing:.2em;text-transform:uppercase;
  color:var(--salt-copper);font-weight:500}
.stp{display:flex;gap:14px;margin-bottom:20px}
.stpn{flex:0 0 24px;height:24px;border-radius:var(--salt-radius-pill);border:1px solid var(--salt-line);
  color:var(--salt-brass);font-size:var(--salt-text-xs);font-weight:500;font-family:var(--salt-font-mono);
  display:flex;align-items:center;justify-content:center;line-height:1}
.stpb{flex:1 1 auto;min-width:0}
.stpt{margin:0;font-size:var(--salt-text-md);font-weight:500;color:var(--salt-text);line-height:1.5}
.stpd{margin:7px 0 0;font-size:var(--salt-text-sm);color:var(--salt-text-muted);line-height:1.65}
table.mini{width:100%;border-collapse:collapse;margin-top:10px;min-width:0}
table.mini th{font-size:var(--salt-text-xs);letter-spacing:.14em;padding:0 0 6px;color:var(--salt-text-muted)}
table.mini td{padding:8px 0;font-size:var(--salt-text-sm);border-bottom:1px solid var(--salt-line-faint);
  color:var(--salt-mist-light)}
table.mini tr.tot td{border-bottom:0;border-top:1px solid var(--salt-line);font-weight:500;
  color:var(--salt-text);padding-top:9px}
table.mini tr.sub td{border-bottom:0;color:var(--salt-text);font-weight:500}
b.short{color:var(--salt-ember)}
.recn{margin:2px 0 16px;font-size:var(--salt-text-sm);color:var(--salt-text-muted);line-height:1.65;
  border-top:1px solid var(--salt-line-faint);padding-top:14px}
.note{margin-top:34px;font-size:var(--salt-text-sm);color:var(--salt-text-muted);line-height:1.7}

/* The QR block. A code on paper is only useful if what it opens is written beside it. */
.qrb{margin-top:34px;display:flex;gap:20px;align-items:center;
  border-top:1px solid var(--salt-line);padding-top:26px}
.qrb svg{border-radius:var(--salt-radius-sm);display:block;flex:0 0 auto}
.qrt{margin:0;font-size:var(--salt-text-sm);color:var(--salt-text-muted);line-height:1.7}
.qrt code{font-family:var(--salt-font-mono);font-size:var(--salt-text-xs);color:var(--salt-brass);
  word-break:break-all}
@media (max-width:460px){.qrb{flex-direction:column;align-items:flex-start}}

@media print{
  body{background:var(--salt-paper);color:var(--salt-paper-ink);padding:24px}
  .eyebrow,.whol,.owedl,.recl{color:var(--salt-paper-copper)}
  .meta,.note,.sub2,.u,.nilamt,.cxn,.cx,.stpd,.recn,.qrt,.rsn,.nodt{color:var(--salt-paper-ink-muted)}
  .q,.mini td{color:var(--salt-paper-ink-soft)}
  .ok,.owedunits,.tr.big.clear span:last-child,.owedv{color:var(--salt-paper-verdigris)}
  .due,.tr.big span:last-child,b.short{color:var(--salt-paper-ember)}
  .pend{color:var(--salt-paper-steel)}
  .gift{color:var(--salt-paper-ink-muted)}
  td{border-color:var(--salt-paper-rule)}.rule,.tr.big{border-color:var(--salt-paper-brass)}
  .tr{color:var(--salt-paper-ink-soft)}.tr>span:last-child,.amt,.dt{color:var(--salt-paper-ink)}
  .owed,.rec{background:var(--salt-paper-card);border-color:var(--salt-paper-edge)}
  .stpn{color:var(--salt-paper-copper);border-color:var(--salt-paper-edge)}
  .stpt{color:var(--salt-paper-ink)}
  .qrb{border-color:var(--salt-paper-rule)}.qrt code{color:var(--salt-paper-copper)}
}`;

/* 14 NOV 2026, THE MOVE TO AMBIENT (docs/plan-ambient-move.html, his answers of 14 Nov 2026: Salt Admin first). Salt Admin's page carries
   Ambient, which tools/ambientsync.mjs pulls into design/ambient/ and checks there against its lock: the token block, ambient.css,
   ambient.js and the icon sprite, each byte for byte as pulled (a carried copy is never edited here), and the site's own layer,
   design/site.css, which reads --amb-* tokens only. They travel to the Worker as JSON strings and are interpolated into the page,
   never pasted into its template literals, where a backslash in ambient.js would be eaten and a backtick in a comment would end the
   literal; the suite proves the served page holds each one whole, its hash the lock's.
   15 Nov 2026, THE MOVE TO AMBIENT (Salt Counter and Salt Admin together, his word of 15 Nov 2026): both faces of the site wear it, so the
   site's own layer is design/site.css (SITE_CSS; it was design/admin.css, ADMIN_CSS, never drawn), and two more things are made here:
   AMB_THEME, the browser bar's colour in light and in dark, read out of the carried tokens (Lagoon's base in each mode, the shell's
   default mood), never typed; and AMB_MAINT_CSS, the few rules the maintenance page draws with, cut out of ambient.css whole. */
export function ambientParts() {
  const dir = join(REPO, "design", "ambient"), read = (f) => readFileSync(join(dir, f), "utf8").replace(/\r\n/g, "\n");
  const tokens = carried();
  if (tokens == null) throw new Error("stmt-style: design/ambient/app.css carries no DESIGN tokens block: run node tools/ambientsync.mjs --pull");
  const own = join(REPO, "design", "site.css");
  const site = existsSync(own) ? readFileSync(own, "utf8").replace(/\r\n/g, "\n") : "";
  if (/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(site.replace(/\/\*[\s\S]*?\*\//g, ""))) throw new Error("stmt-style: design/site.css names a colour; it reads --amb-* tokens only");
  const css = read("ambient.css");
  return { tokens, css, js: read("ambient.js"), icons: read("icons.svg"), site, theme: ambTheme(tokens), maint: cutRules(css, MAINT_PARTS) };
}
/** The browser bar's two colours: Lagoon's base in light and in dark, as the token block states them. */
export function ambTheme(tokens) {
  const lagoon = /\[data-mood="lagoon"\]\s*\{([^}]*)\}/.exec(tokens);
  const pick = (k) => { const m = lagoon && new RegExp("--amb-" + k + "-base:\\s*(#[0-9a-fA-F]{3,8})\\s*;").exec(lagoon[1]); return m ? m[1] : null; };
  const light = pick("l"), dark = pick("d");
  if (!light || !dark) throw new Error("stmt-style: the carried tokens state no Lagoon base in light and in dark (--amb-l-base, --amb-d-base)");
  return { light, dark };
}
/* THE MAINTENANCE PAGE'S PARTS. Its policy is closed (no script, no stylesheet fetched), so the CSS it uses travels inline; ambient.css
   whole is about 118 KB, and the page draws one shell, its mesh and a hero. These are the classes it wears; cutRules keeps every rule
   whose selector names nothing else (a selector naming no class at all, :root or a bare element, is kept too), inside the at-rules
   that hold them, and drops the rest: the rules are ambient.css's own, to the character, never retyped. */
/* 18 Dec 2026: the quiet pill joins, for the offline page's Try again (stmt/maintenance.js ambPage, which the maintenance page shares) */
export const MAINT_PARTS = ["amb", "amb-shell", "amb-screen", "amb-mesh", "amb-hero", "amb-hero__title", "amb-hero__sub", "amb-pill", "amb-pill--quiet"];
export function cutRules(css, keep) {
  const want = new Set(keep), src = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const fits = (sel) => { const cls = sel.match(/\.[A-Za-z0-9_-]+/g) || []; return cls.every((c) => want.has(c.slice(1))); };
  const walk = (s) => {
    let out = "", i = 0;
    while (i < s.length) {
      const open = s.indexOf("{", i);
      if (open < 0) break;
      const head = s.slice(i, open).trim();
      let depth = 1, j = open + 1;
      for (; j < s.length && depth; j++) { if (s[j] === "{") depth++; else if (s[j] === "}") depth--; }
      const body = s.slice(open + 1, j - 1);
      if (head.startsWith("@")) {
        if (/^@(container|media|supports|layer)\b/.test(head)) { const inner = walk(body); if (inner) out += head + "{" + inner + "}"; }
        else if (/^@property\b/.test(head)) out += head + "{" + body.trim() + "}";
      } else {
        /* split at the list's own commas only: one inside (...) or [...] (:where(a, b), :not(a *, b *)) belongs to its selector, and a cut there leaves a bracket unclosed that swallows every rule after it (08 Dec 2026, Ambient 0.7.57) */
        const sels = [];
        for (let d = 0, from = 0, k = 0; k <= head.length; k++) {
          const ch = head[k];
          if (ch === "(" || ch === "[") d++; else if (ch === ")" || ch === "]") d--;
          else if (k === head.length || (ch === "," && d === 0)) { const x = head.slice(from, k).trim(); if (x && fits(x)) sels.push(x); from = k + 1; }
        }
        if (sels.length) out += sels.join(",") + "{" + body.trim() + "}";
      }
      i = j;
    }
    return out;
  };
  const out = walk(src);
  if (out.split("{").length !== out.split("}").length) throw new Error("stmt-style: the cut rules' braces do not balance");
  return out;
}

/** The whole stylesheet for a statement document. */
export function statementCss() {
  return saltTokens() + LAYER;
}

/* The review sheet's own additions. It is his page and not a customer's, so it carries the
   two things a statement must never: every account side by side, and the passwords. */
export const REVIEW_CSS = `
.rv{max-width:960px;margin:0 auto 40px}
.rvh{font-size:var(--salt-text-xs);letter-spacing:.3em;text-transform:uppercase;
  color:var(--salt-copper);font-weight:500;margin:0 0 10px}
.rvt{margin:0 0 8px;font-size:var(--salt-text-2xl);font-weight:300;letter-spacing:.04em}
.rvs{color:var(--salt-text-muted);font-size:var(--salt-text-sm);margin:0 0 26px;line-height:1.7}
.rvs b{color:var(--salt-text)}
.idxw{overflow-x:auto;-webkit-overflow-scrolling:touch}
.idx{width:100%;border-collapse:collapse;margin-bottom:14px;min-width:760px}
.idx th{font-size:var(--salt-text-xs);letter-spacing:.16em;text-transform:uppercase;
  color:var(--salt-text-muted);font-weight:500;padding:0 10px 9px;text-align:right;
  border-bottom:1px solid var(--salt-line);white-space:nowrap}
.idx th.l{text-align:left}
.idx td{padding:11px 10px;border-bottom:1px solid var(--salt-line-faint);text-align:right;
  font-size:var(--salt-text-sm)}
.idx td.l{text-align:left}.idx td.r{text-align:right}
.idx a{color:var(--salt-brass);text-decoration:none;font-weight:500}
.idx a:hover{text-decoration:underline}
.idx tr.f-owes{background:color-mix(in srgb, var(--salt-ember) 7%, transparent)}
.idx tr.f-goods{background:color-mix(in srgb, var(--salt-verdigris) 7%, transparent)}
.idx tr.f-pend{background:color-mix(in srgb, var(--salt-steel) 7%, transparent)}
/* v454's fourth flag: money owed back TO a customer. It is the owner's liability, so it takes
   ember like anything else he owes, and the row tint follows the same reading. */
.idx tr.f-refund{background:color-mix(in srgb, var(--salt-ember) 7%, transparent)}
b.owe{color:var(--salt-ember)}b.gd{color:var(--salt-verdigris)}b.pd{color:var(--salt-steel)}
b.rf{color:var(--salt-ember)}
.pw{font-size:var(--salt-text-sm);color:var(--salt-brass);letter-spacing:.04em;white-space:nowrap}
.cut{margin:0;border:0;border-top:1px dashed var(--salt-line);padding:0}
.slab{max-width:960px;margin:34px auto 6px;font-size:var(--salt-text-xs);letter-spacing:.24em;
  text-transform:uppercase;color:var(--salt-copper);font-weight:500}
.warn{max-width:960px;margin:0 auto 26px;border:1px solid color-mix(in srgb, var(--salt-ember) 40%, transparent);
  border-radius:var(--salt-radius-md);padding:16px 20px;background:color-mix(in srgb, var(--salt-ember) 8%, transparent);
  color:var(--salt-mist-light);font-size:var(--salt-text-sm);line-height:1.7}
.warn b{color:var(--salt-ember)}
@media print{
  .rv,.slab{color:var(--salt-paper-ink)}.idx a{color:var(--salt-paper-copper)}.sheet{page-break-after:always}
  .rvs,.idx td{color:var(--salt-paper-ink-soft)}.pw{color:var(--salt-paper-ink)}
  .warn{background:var(--salt-paper-warn);border-color:var(--salt-paper-edge-ember);color:var(--salt-paper-ink-soft)}
  .idx tr.f-owes,.idx tr.f-goods,.idx tr.f-pend{background:transparent}
}`;

/* ---- the generated copy, for the one consumer that cannot read a file ----------------
   stmt/statement-css.js is written from here and committed. The statements Worker imports
   it; nothing else should. `--check` is what stops it drifting from design/salt-ds.css, and it
   belongs in CI beside the engine, book and geography checks for exactly the same reason. */
const GENERATED = resolve(REPO, "stmt", "statement-css.js");

function moduleText() {
  return "/* GENERATED by `node tools/stmt-style.mjs --sync`. Do not edit.\n"
    + " *\n"
    + " * The statement stylesheet, baked flat so the statements Worker can serve its page\n"
    + " * without reading a file: a Worker has no filesystem, and tools/stmt-style.mjs reads\n"
    + " * design/salt-ds.css for its tokens. Edit that module or the design system, then sync.\n"
    + " * CI runs `--check` and fails if this file is not what the module produces.\n"
    + " */\n"
    + "export const STATEMENT_CSS = " + JSON.stringify(statementCss()) + ";\n"
    + "export const SITE_RECIPES = " + JSON.stringify(siteRecipes()) + ";\n"
    + "export const FONT_FACE_CSS = " + JSON.stringify(fontFaceCss()) + ";\n"
    + ambientModule();
}
function ambientModule() {
  const a = ambientParts();
  return "export const AMB_TOKENS = " + JSON.stringify(a.tokens) + ";\n"
    + "export const AMB_CSS = " + JSON.stringify(a.css) + ";\n"
    + "export const AMB_JS = " + JSON.stringify(a.js) + ";\n"
    + "export const AMB_ICONS = " + JSON.stringify(a.icons) + ";\n"
    + "export const AMB_THEME = " + JSON.stringify(a.theme) + ";\n"
    + "export const AMB_MAINT_CSS = " + JSON.stringify(a.maint) + ";\n"
    + "export const SITE_CSS = " + JSON.stringify(a.site) + ";\n";
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const mode = process.argv[2] || "--check";
  const want = moduleText();
  if (mode === "--sync") {
    writeFileSync(GENERATED, want);
    console.log("wrote stmt/statement-css.js (" + want.length + " bytes)");
    /* One Object M2 (19 Dec 2026): the order book reaches this file (push, sw, maintenance), so its copy in src/ob/ is written on, or the
       gate's ordersync check fails after every Ambient release (ambient-ds's propagate runs this sync, then the build) */
    const { sync: orderSync } = await import("./ordersync.mjs");
    console.log("wrote src/ob/ from stmt/: " + orderSync().length + " files");
  } else if (mode === "--check") {
    const got = existsSync(GENERATED) ? readFileSync(GENERATED, "utf8") : "";
    if (got !== want) {
      console.error("stmt/statement-css.js is not what tools/stmt-style.mjs produces.");
      console.error("The design system or the statement layer changed and the copy was not synced.");
      console.error("Run: node tools/stmt-style.mjs --sync");
      process.exit(1);
    }
    console.log("stmt/statement-css.js matches tools/stmt-style.mjs");
  } else {
    console.error("usage: node tools/stmt-style.mjs [--sync|--check]");
    process.exit(2);
  }
}
