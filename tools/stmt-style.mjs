/* tools/stmt-style.mjs: THE STATEMENT, THE REVIEW SHEET AND THE SITE'S STYLESHEET, IN AMBIENT.
 *
 * A statement of account made as a page of its own (tools/make_statements.mjs), the review sheet beside it and the
 * send sheet (tools/stmt-send.mjs) are drawn on Ambient's own tokens, read out of design/ambient/ and never typed here
 * (docs/DESIGN.md): Slate, light or dark by the device, the device's own face, ink on white in print. sheetBase() is
 * the tokens and the few rules of ambient.css such a page wears; a layer below adds layout and names no colour.
 *
 * THE STATE WORDS ARE READ FROM THE CUSTOMER'S SIDE, and that is a real decision
 * rather than an oversight. On the desk, positive is "settled and owed to you" and negative is
 * "what you owe", where "you" is the owner. This document is read by the buyer, so the same
 * two words point the other way round: the CUSTOMER'S outstanding balance is negative, because it is what
 * they owe, and salt still to collect is positive, because it is owed to them. Keeping the
 * desk's polarity here would print a customer's debt in the colour of a settled account.
 * There is no third colour: a gift and a pending order are not states, so they are the second ink,
 * and a cancelled line is struck through rather than coloured.
 *
 * THE WORKER CANNOT READ A FILE, AND THIS FILE DOES. So the Worker must never import this module:
 * the bundle would pull in node:fs, node:path and node:url, the Cloudflare build fails, and even
 * bundled, readFileSync would throw on every request. What the site serves is GENERATED into
 * stmt/statement-css.js by `node tools/stmt-style.mjs --sync`, the statements Worker imports that
 * plain constant, and `--check` proves the generated copy is what this file produces. It is the
 * same arrangement the engines, the book and the geography use: one source, a generated copy where
 * the source cannot reach, and CI holding the two together.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { carried } from "./ambientsync.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/* The statement's own layer. Class names are the ones stmtDoc already emits: this is a
   material, not a rewrite of the markup, so it stays a layer. It names no colour (noColour below). */
const LAYER = `
*{box-sizing:border-box}
body{margin:0;padding:22px 18px 60px;font-size:var(--amb-text-callout);line-height:1.6}

/* figures line up by their digits, in the device's own face */
.dt,.q,.amt,.tr>span:last-child,.owedv,.idx td,.mini td{font-variant-numeric:tabular-nums}

.w{max-width:620px;margin:0 auto}
.eyebrow,.whol,.owedl,.recl{margin:0;font-size:var(--amb-text-footnote);font-weight:600;color:var(--amb-ink-2)}
.eyebrow{margin:0 0 10px}
h2,h3,h4{font-weight:600}
h1,h2.stmth{margin:0;font-size:var(--amb-text-title1);font-weight:var(--amb-weight-title);line-height:1.15}
.meta{color:var(--amb-ink-2);font-size:var(--amb-text-subhead);margin:10px 0 0}
.whol.gap1{margin:26px 0 0}.whol.gap2{margin:30px 0 0}
.who{margin:4px 0;font-size:var(--amb-text-title3);font-weight:var(--amb-weight-title)}
.rule{height:1px;background:var(--amb-line);margin:24px 0 4px;border:0}

.tblw{overflow-x:auto;-webkit-overflow-scrolling:touch}
table{width:100%;border-collapse:collapse;min-width:340px}
/* A TABLE IN ITS BOX FITS THE PHONE'S COLUMN. Held at 340px inside a box of 280 to 335, the Status column is
   cut mid-word with nothing to say the box scrolls; so the long status line wraps instead, and the box
   stays only as the net. */
.tblw table{min-width:0}
.tblw .owedunits{white-space:normal}
/* UX10: each column is set apart from the one before, where the quantity and the amount read as one token */
.tblw td+td,.tblw th+th{padding-left:10px}
table.rft{margin-top:10px}
th{font-size:var(--amb-text-footnote);color:var(--amb-ink-2);font-weight:600;padding:0 0 10px;text-align:right;white-space:nowrap}
th.l{text-align:left}
td{padding:15px 0;border-bottom:1px solid var(--amb-line);text-align:right;vertical-align:top}
td.l{text-align:left}
.nodt,.nilamt,.cx,.cxn,.gift,.pend{color:var(--amb-ink-2)}
.sub2,.rsn{font-size:var(--amb-text-footnote);color:var(--amb-ink-2)}
.sub2{margin-top:4px;font-weight:400}
.u{font-size:var(--amb-text-footnote);color:var(--amb-ink-2);margin-left:5px}
/* THE BOOK'S MARK, beside the quantity it qualifies. It takes the row's own ink rather
   than the book's hue, because a statement is read on paper as often as on a screen and a hue
   that survives one may not survive the other; the SHAPE is what carries the meaning, which is
   why the shape is also the accessible name. .sr is the name for a screen reader and is off the
   page rather than display:none, which would take it out of the accessibility tree as well. */
.pm{display:inline-flex;align-items:center;margin-right:5px;vertical-align:-1px;color:var(--amb-ink-2)}
.pm .psym{display:block}
.sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}
.amt{font-weight:600}

/* THE STATE WORDS. Each is a word in its colour; nothing here is a filled badge. */
.ok,.due,.pend,.owedunits,.cx,.gift{font-size:var(--amb-text-subhead)}
.ok,.owedunits{color:var(--amb-pos)}
.due{font-weight:600;color:var(--amb-neg);white-space:nowrap}
.pend,.cx,.owedunits{font-weight:600}
.owedunits{margin-top:5px;white-space:nowrap}
.cxr{text-decoration:line-through;color:var(--amb-ink-2)}
.gift{white-space:nowrap}
.nilamt{font-weight:400}

.tot{margin-top:30px}
.tot .tr{display:flex;justify-content:space-between;align-items:baseline;gap:14px;padding:8px 0;
  font-size:var(--amb-text-subhead);color:var(--amb-ink-2)}
/* the figure is the row's own last child: the cancelled note nested in the words wraps */
.tot .tr>span:last-child{color:var(--amb-ink);white-space:nowrap}
.tot .tr.big{margin-top:10px;padding-top:16px;border-top:1px solid var(--amb-line);
  font-size:var(--amb-text-title3);font-weight:700;color:var(--amb-ink)}
.tot .tr.big.due{white-space:normal}
.tot .tr.big>span:last-child{color:var(--amb-neg)}
.tot .tr.big.clear>span:last-child{color:var(--amb-pos)}

/* a pane on the ground; a pane inside a pane is never drawn */
.owed,.rec{margin-top:26px;border:1px solid var(--amb-line);border-radius:var(--amb-radius-lg);
  background:var(--amb-surface)}
.owed{padding:20px 22px}
.owedv{margin:8px 0 0;font-size:var(--amb-text-title1);font-weight:var(--amb-weight-title);color:var(--amb-pos)}
.owedv>span:last-child{font-size:var(--amb-text-callout);font-weight:600;margin-left:6px;color:var(--amb-ink-2)}
.rec{padding:22px 22px 8px}
.recl{margin:0 0 18px}
.stp{display:flex;gap:14px;margin-bottom:20px}
.stpn{flex:0 0 24px;height:24px;border-radius:var(--amb-radius-pill);border:1px solid var(--amb-line-field);
  color:var(--amb-ink-2);font-size:var(--amb-text-caption);font-weight:600;
  display:flex;align-items:center;justify-content:center;line-height:1}
.stpb{flex:1 1 auto;min-width:0}
.stpt{margin:0;font-weight:600;line-height:1.5}
.stpd{margin:7px 0 0;font-size:var(--amb-text-subhead);color:var(--amb-ink-2)}
table.mini{margin-top:10px;min-width:0}
table.mini th{padding:0 0 6px}
table.mini td{padding:8px 0;font-size:var(--amb-text-subhead)}
table.mini tr.tot td{border-bottom:0;border-top:1px solid var(--amb-line);font-weight:600;padding-top:9px}
table.mini tr.sub td{border-bottom:0;font-weight:600}
b.short{color:var(--amb-neg)}
.recn{margin:2px 0 16px;font-size:var(--amb-text-subhead);color:var(--amb-ink-2);
  border-top:1px solid var(--amb-line);padding-top:14px}
.note{margin-top:34px;font-size:var(--amb-text-subhead);color:var(--amb-ink-2)}

/* The QR block. A code on paper is only useful if what it opens is written beside it. */
.qrb{margin-top:34px;display:flex;gap:20px;align-items:center;
  border-top:1px solid var(--amb-line);padding-top:26px}
.qrb svg{display:block;flex:0 0 auto}
.qrt{margin:0;font-size:var(--amb-text-subhead);color:var(--amb-ink-2)}
.qrt code{font-size:var(--amb-text-footnote);word-break:break-all}
@media (max-width:460px){.qrb{flex-direction:column;align-items:flex-start}}

/* the inks turn to ink on white by Ambient's own print rule, in sheetBase() */
@media print{body{padding:24px}.owed,.rec,.stp,tr{break-inside:avoid}}`;

/* Salt Admin's page carries Ambient, which tools/ambientsync.mjs pulls into design/ambient/ and checks
   there against its lock: the token block, ambient.css, ambient.js and the icon sprite, each byte for byte
   as pulled (a carried copy is never edited here), and the site's own layer, design/site.css, which reads
   --amb-* tokens only. They travel to the Worker as JSON strings and are interpolated into the page,
   never pasted into its template literals, where a backslash in ambient.js would be eaten and a backtick
   in a comment would end the literal; the suite proves the served page holds each one whole, its hash the
   lock's.
   Both faces of the site (Salt Counter and Salt Admin) wear it, so the site's own layer is design/site.css
   (SITE_CSS), and two more things are made here: AMB_THEME, the browser bar's colour in light and in dark,
   read out of the carried tokens (Lagoon's base in each mode, the shell's default mood), never typed; and
   AMB_MAINT_CSS, the few rules the maintenance page draws with, cut out of ambient.css whole. */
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
/* the quiet pill joins, for the offline page's Try again (stmt/maintenance.js ambPage, which the maintenance page shares) */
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
        /* split at the list's own commas only: one inside (...) or [...] (:where(a, b), :not(a *, b *)) belongs to its selector, and a cut there leaves a bracket unclosed that swallows every rule after it (Ambient 0.7.57) */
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

/* What a page made here wears of ambient.css: the root, its focus ring and its print rule, and for the send sheet the
   pill. */
export const SHEET_PARTS = ["amb"];
/** Ambient's tokens and the rules of ambient.css that `parts` names, for a page that stands alone. */
export function sheetBase(parts = SHEET_PARTS) {
  const css = readFileSync(join(REPO, "design", "ambient", "ambient.css"), "utf8").replace(/\r\n/g, "\n"), tokens = carried();
  if (tokens == null) throw new Error("stmt-style: design/ambient/app.css carries no DESIGN tokens block: run node tools/ambientsync.mjs --pull");
  return tokens.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\n\s*\n+/g, "\n") + "\n" + cutRules(css, parts)
    + "\n.amb{font-size:100%}\n";   /* the class stands on <html>, whose size every rem is read against */
}
/** A layer without its comments, which are not the reader's, refused where it names a colour: it reads --amb-* tokens only. */
export function noColour(src, name) {
  const layer = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\n\s*\n+/g, "\n");
  if (/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(|--salt-/.test(layer)) throw new Error("stmt-style: " + name + " names a colour; it reads --amb-* tokens only");
  return layer;
}
/** The whole stylesheet for a statement document. */
export function statementCss() {
  return sheetBase() + noColour(LAYER, "the statement's layer");
}

/* The review sheet's own additions. It is his page and not a customer's, so it carries the
   thing a statement must never: every account side by side. */
export const REVIEW_CSS = noColour(`
.rv{max-width:960px;margin:0 auto 40px}
.rvh{font-size:var(--amb-text-footnote);color:var(--amb-ink-2);font-weight:600;margin:0 0 6px}
.rvt{margin:0 0 8px}
.rvs{color:var(--amb-ink-2);font-size:var(--amb-text-subhead);margin:0 0 26px}
.rvs b{color:var(--amb-ink)}
.idxw{overflow-x:auto;-webkit-overflow-scrolling:touch}
.idx{margin-bottom:14px;min-width:760px}
.idx th{padding:0 10px 9px;border-bottom:1px solid var(--amb-line)}
.idx td{padding:0 10px;height:var(--amb-tap);vertical-align:middle;font-size:var(--amb-text-subhead)}
.idx td.r{text-align:right}
.idx a{display:flex;align-items:center;white-space:nowrap;min-width:var(--amb-tap);min-height:var(--amb-tap);color:var(--amb-accent);font-weight:600}
b.owe,b.rf{color:var(--amb-neg)}b.gd{color:var(--amb-pos)}
.pw{white-space:nowrap;font-family:var(--amb-font-mono)}
.cut{margin:0;border:0;border-top:1px dashed var(--amb-line);padding:0}
.slab{max-width:960px;margin:34px auto 6px;font-size:var(--amb-text-footnote);color:var(--amb-ink-2);font-weight:600}
.warn{max-width:960px;margin:0 auto 26px;border:1px solid var(--amb-line);border-radius:var(--amb-radius-lg);
  padding:16px 20px;background:var(--amb-surface);color:var(--amb-ink-2);font-size:var(--amb-text-subhead)}
.warn b{color:var(--amb-neg)}
/* on paper the index is drawn whole: nothing scrolls there */
@media print{.sheet{page-break-after:always}.idxw{overflow:visible}.idx{min-width:0}.idx th,.idx td{padding:0 4px;font-size:var(--amb-text-caption)}
.idx th{white-space:normal;padding-bottom:6px}.idx td{height:auto;padding-block:6px}.idx a{min-width:0;min-height:0}}`, "the review sheet's layer");

/* ---- the generated copy, for the one consumer that cannot read a file ----------------
   stmt/statement-css.js is written from here and committed. The statements Worker imports
   it; nothing else should. `--check` is what stops it drifting from design/, and it
   belongs in CI beside the engine, book and geography checks for exactly the same reason. */
const GENERATED = resolve(REPO, "stmt", "statement-css.js");

function moduleText() {
  return "/* GENERATED by `node tools/stmt-style.mjs --sync`. Do not edit.\n"
    + " *\n"
    + " * What the site's pages wear, baked flat so the statements Worker can serve them\n"
    + " * without reading a file: a Worker has no filesystem, and tools/stmt-style.mjs reads\n"
    + " * design/ambient/ and design/site.css. Edit Ambient or design/site.css, then sync.\n"
    + " * CI runs `--check` and fails if this file is not what the module produces.\n"
    + " */\n"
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
    /* the order book reaches this file (push, sw, maintenance), so its copy in src/ob/ is written on, or the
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
