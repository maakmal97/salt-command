#!/usr/bin/env node
/* designsync.mjs — keep the design blocks inlined in the master equal to their files.
 *
 * The desk is one self-contained page and loads nothing, so it cannot link the design
 * system's stylesheet. It carries the text instead, between markers, exactly as it carries
 * the engine, the book and the geography; this is the tool that puts it there and proves it
 * is still there unchanged. Three blocks, the base and the desk at the foot of the master's <style>, because
 * both are last-wins layers over the rules above them:
 *
 *   DESIGN base   design/salt-ds.css   the design system's stylesheet, vendored from
 *                                      Code/salt-ds/src/styles.css (tokens and recipes;
 *                                      the font import lives in fonts.css there and is
 *                                      deliberately not vendored: the CSP is self-only)
 *   DESIGN desk   design/desk.css      the desk's own layer, binding its class vocabulary
 *                                      to those tokens
 *   DESIGN fonts  design/fonts.css     the brand faces, self-hosted (22 Sep 2026): @font-face
 *                                      rules vendored from Code/salt-ds src/fonts-local.css,
 *                                      naming files --pull copies into design/fonts/ and --sync
 *                                      into public/fonts/; the block sits before the base, never
 *                                      at the foot, which is the desk layer's place
 *
 *   node tools/designsync.mjs --pull    copy the design system's stylesheet into design/
 *                                       (from ../salt-ds, or $SALT_DS)
 *   node tools/designsync.mjs --sync    write both files into the master between the markers
 *   node tools/designsync.mjs --check   exit 1 if either block in the master is not its file
 *   node tools/designsync.mjs --drift   exit 1 if design/ is not the design system checkout's files
 *
 *   17 DEC 2026, THE MOVE TO AMBIENT, THE DESK (K1 of the plan of 22 Nov 2026): Ambient stands beside salt-ds in the master,
 *   from the files tools/ambientsync.mjs pulls for Salt Admin and the Counter, so all three surfaces carry one copy:
 *   DESIGN ambient tokens  design/ambient/app.css's tokens block   before the fonts and the base, so salt-ds's own
 *                                                                    :root (its color-scheme) still wins until K12
 *   DESIGN ambient         design/ambient/ambient.css              the parts, after the desk layer
 *   DESIGN desk <name>     design/desk/<name>.css                  the Desk's Ambient layer, a file a place, after
 *                                                                    the parts; tokens only, never a colour
 *   DESIGN ambient js      design/ambient/ambient.js               its own <script>, before the Desk's
 *   DESIGN icons           design/ambient/icons.svg                straight after <body>
 *   salt-ds stays until K12, so no page breaks before its place is redrawn.
 *
 *   17 DEC 2026, K12: SALT-DS LEAVES THE MASTER. The DESIGN base, desk and fonts blocks and the master's older CSS are
 *   gone; what the Desk still drew from them is design/desk/base.css, on Ambient's tokens, which stands before the
 *   parts (where the older layers stood). No face is served: public/fonts/ is gone, and --check refuses it back. The
 *   salt-ds files stay in design/ (salt-ds.css, fonts.css, fonts/) for the statements site alone (tools/stmt-style.mjs,
 *   tools/stmt-fonts.mjs), so --pull and --drift still keep them; --sync and --check carry Ambient only.
 *
 * THE FILES ARE THE SOURCE. Edit design/desk/<name>.css, or Ambient and then tools/ambientsync.mjs --pull; run
 * --sync; build. An edit inside the markers is overwritten by the next --sync and fails
 * --check in CI until then. */
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync, readdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

/* DESIGNSYNC_REPO points the tool at a copy of the checkout, so the suite proves its refusals on a copy and never here */
const REPO = resolve(process.env.DESIGNSYNC_REPO || resolve(dirname(fileURLToPath(import.meta.url)), ".."));
const MASTER = resolve(REPO, "master", "salt_command.html");
const DS_ROOT = resolve(process.env.SALT_DS || resolve(REPO, "..", "salt-ds"));
const DS_SRC = resolve(DS_ROOT, "src", "styles.css");
const DS_FONTS_CSS = resolve(DS_ROOT, "src", "fonts-local.css");
const DS_FONTS = resolve(DS_ROOT, "src", "fonts");   /* beside fonts-local.css since 22 Sep 2026 */
const FONT_FILES = ["newsreader-latin.woff2", "geist-mono-latin.woff2"];
const FONTS_SRC = resolve(REPO, "design", "fonts");
const FONTS_PUB = resolve(REPO, "public", "fonts");   /* K12: retired, and --check refuses it back */
/* the salt-ds files the statements site reads; since K12 (17 Dec 2026) none of them is a block in the master */
const SALT_FILES = [
  { name: "base", file: resolve(REPO, "design", "salt-ds.css"),
    begin: "/* ==== DESIGN base: generated from design/salt-ds.css, vendored from Code/salt-ds src/styles.css, by tools/designsync.mjs. Edit the design system, --pull, --sync; never this block. ==== */",
    end: "/* ==== END DESIGN base ==== */" },
  { name: "desk", file: resolve(REPO, "design", "desk.css"),   /* the file left with K12; its markers are kept so --check refuses the block back */
    begin: "/* ==== DESIGN desk: generated from design/desk.css by tools/designsync.mjs. Edit the file, never this block. ==== */",
    end: "/* ==== END DESIGN desk ==== */" },
  { name: "fonts", file: resolve(REPO, "design", "fonts.css"),
    begin: "/* ==== DESIGN fonts: generated from design/fonts.css, vendored from Code/salt-ds src/fonts-local.css, by tools/designsync.mjs. Edit the design system, --pull, --sync; never this block. ==== */",
    end: "/* ==== END DESIGN fonts ==== */" },
];
const BLOCKS = [];
const text = (f) => readFileSync(f, "utf8").replace(/\r\n/g, "\n").replace(/\n+$/, "");

/* ---- Ambient beside salt-ds (17 Dec 2026, K1) ---- */
const AMB = resolve(REPO, "design", "ambient");
const LAYER = resolve(REPO, "design", "desk");
const TOK_BEGIN = "/* ==== DESIGN tokens: generated from Code/ambient-ds src/tokens.css by tools/designsync.mjs --pull. Edit the design system, --pull; never this block. ==== */";
const TOK_END = "/* ==== END DESIGN tokens ==== */";
/* the tokens Salt Admin and the Counter carry, cut from between app.css's own markers, so the master holds no second set of markers */
function ambTokens() {
  const css = text(resolve(AMB, "app.css")), i = css.indexOf(TOK_BEGIN), j = css.indexOf(TOK_END);
  if (i < 0 || j < i) throw new Error("design/ambient/app.css carries no DESIGN tokens block: run node tools/ambientsync.mjs --pull");
  return css.slice(i + TOK_BEGIN.length, j).replace(/^\n+|\n+$/g, "");
}
/* the Desk's layer: a file a place, kit first, then the places in the order the rail names them, then any other alphabetically */
const PLACE_ORDER = ["base", "kit", "today", "money", "stock", "pricing", "network", "record", "names"];
function layerFiles() {
  if (!existsSync(LAYER)) return [];
  const names = readdirSync(LAYER).filter((f) => f.endsWith(".css")).map((f) => f.slice(0, -4));
  const rank = (n) => { const r = PLACE_ORDER.indexOf(n); return r < 0 ? PLACE_ORDER.length : r; };
  return names.sort((a, b) => rank(a) - rank(b) || (a < b ? -1 : 1));
}
/* a layer file reads --amb-* tokens only: a hex, rgb() or hsl() outside a comment is a colour typed here, refused */
const COLOUR = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|\boklch\(|\boklab\(/;
const layerColour = (css) => COLOUR.test(css.replace(/\/\*[\s\S]*?\*\//g, ""));
const AMB_BLOCKS = [
  { name: "ambient tokens", read: ambTokens, at: "style-head",
    begin: "/* ==== DESIGN ambient tokens: generated from design/ambient/app.css (Ambient, pulled by tools/ambientsync.mjs) by tools/designsync.mjs. Edit Ambient, --pull, --sync; never this block. ==== */",
    end: "/* ==== END DESIGN ambient tokens ==== */" },
  { name: "ambient", read: () => text(resolve(AMB, "ambient.css")), at: "style-foot",
    begin: "/* ==== DESIGN ambient: generated from design/ambient/ambient.css (Ambient, pulled by tools/ambientsync.mjs) by tools/designsync.mjs. Edit Ambient, --pull, --sync; never this block. ==== */",
    end: "/* ==== END DESIGN ambient ==== */" },
  ...layerFiles().map((n) => ({ name: "desk " + n, file: resolve(LAYER, n + ".css"), at: n === "base" ? "before-ambient" : "style-foot", layer: true,
    begin: `/* ==== DESIGN desk ${n}: generated from design/desk/${n}.css by tools/designsync.mjs. Edit the file, never this block. ==== */`,
    end: `/* ==== END DESIGN desk ${n} ==== */` })),
  { name: "ambient js", read: () => text(resolve(AMB, "ambient.js")), at: "script",
    begin: "/* ==== DESIGN ambient js: generated from design/ambient/ambient.js (Ambient, pulled by tools/ambientsync.mjs) by tools/designsync.mjs. Edit Ambient, --pull, --sync; never this block. ==== */",
    end: "/* ==== END DESIGN ambient js ==== */" },
  { name: "icons", read: () => text(resolve(AMB, "icons.svg")), at: "body",
    begin: "<!-- ==== DESIGN icons: generated from design/ambient/icons.svg (Ambient, pulled by tools/ambientsync.mjs) by tools/designsync.mjs. Edit Ambient, --pull, --sync; never this block. ==== -->",
    end: "<!-- ==== END DESIGN icons ==== -->" },
];
BLOCKS.push(...AMB_BLOCKS);
const blockFor = (b) => b.begin + "\n" + (b.read ? b.read() : text(b.file)) + "\n" + b.end;
const label = (b) => b.file ? b.file.slice(REPO.length + 1).replace(/\\/g, "/") : "its Ambient file";
/* where a block goes the first time it is written */
function firstPlace(master, b) {
  if (b.at === "style-head") { const k = master.indexOf("<style>\n"); if (k < 0) throw new Error("no <style> in the master"); return k + 8; }
  if (b.at === "before-ambient") { const f = locate(master, AMB_BLOCKS[1]); if (!f) throw new Error("no DESIGN ambient block to stand before"); return f.i; }
  if (b.at === "script") { const k = master.indexOf("<script>\n/* ==== ENGINE rules:"); if (k < 0) throw new Error("no ENGINE rules script to stand before"); return k; }
  if (b.at === "body") { const m = /<body[^>]*>\n/.exec(master); if (!m) throw new Error("no <body> in the master"); return m.index + m[0].length; }
  const c = master.indexOf("</style>"); if (c < 0) throw new Error("no </style> in the master"); return c;
}
const wrapFirst = (b, block) => b.at === "script" ? "<script>\n" + block + "\n</script>\n" : block + "\n";

function locate(master, b) {
  const i = master.indexOf(b.begin);
  if (i < 0) return null;
  const j = master.indexOf(b.end, i);
  if (j < 0) throw new Error(`${b.name}: begin marker without an end marker`);
  if (master.indexOf(b.begin, i + 1) >= 0) throw new Error(`${b.name}: the begin marker appears twice`);
  return { i, j: j + b.end.length };
}

const mode = process.argv[2];
if (mode === "--pull") {
  if (!existsSync(DS_SRC)) { console.log(`  FAIL  no design system at ${DS_SRC} (set SALT_DS)`); process.exit(1); }
  const css = text(DS_SRC);
  if (/@import\s+url\(\s*["']?https?:/.test(css)) { console.log("  FAIL  the design system's styles.css imports a remote font; that belongs in fonts.css"); process.exit(1); }
  writeFileSync(SALT_FILES[0].file, css + "\n", "utf8");
  console.log(`  ok    pulled ${css.split("\n").length} lines into design/salt-ds.css`);
  const fcss = text(DS_FONTS_CSS);
  if (/https?:\/\//.test(fcss)) { console.log("  FAIL  the design system's fonts-local.css names another origin; the faces must be self-hosted"); process.exit(1); }
  writeFileSync(SALT_FILES[2].file, fcss + "\n", "utf8");
  mkdirSync(FONTS_SRC, { recursive: true });
  for (const f of FONT_FILES) copyFileSync(resolve(DS_FONTS, f), resolve(FONTS_SRC, f));
  console.log(`  ok    pulled design/fonts.css and ${FONT_FILES.length} font files into design/fonts/`);
  process.exit(0);
}
/* 18 Oct 2026, his word: a change to the design system reaches every surface at once. --drift
   says whether design/ still is the design system's checkout (none on this machine is not drift). */
if (mode === "--drift") {
  if (!existsSync(DS_SRC)) { console.log(`  skip  no design system at ${DS_ROOT} (set SALT_DS)`); process.exit(0); }
  /* the faces the design system names, read off its own fonts-local.css, so a renamed face is drift too */
  const faces = [...text(DS_FONTS_CSS).matchAll(/url\(\s*["']?(?:[^"')]*\/)?([^"')/]+\.woff2)/g)].map((m) => m[1]);
  const same = (a, b) => existsSync(a) && existsSync(b) && readFileSync(a).equals(readFileSync(b));
  const pairs = [[DS_SRC, SALT_FILES[0].file, true], [DS_FONTS_CSS, SALT_FILES[2].file, true],
    ...[...new Set(faces)].map((f) => [resolve(DS_FONTS, f), resolve(FONTS_SRC, f), false])];
  let bad = 0;
  for (const [src, dst, txt] of pairs) {
    const ok = txt ? existsSync(dst) && text(src) === text(dst) : same(src, dst);
    if (!ok) { console.log(`  DRIFT ${dst.slice(REPO.length + 1).replace(/\\/g, "/")} is not the design system's. Run salt-ds's npm run propagate, or here: --pull, --sync, npm run build`); bad++; }
  }
  if (faces.some((f) => !FONT_FILES.includes(f))) { console.log(`  DRIFT the design system's faces are ${faces.join(", ")}; FONT_FILES here and in tools/stmt-fonts.mjs name ${FONT_FILES.join(", ")}`); bad++; }
  if (!bad) console.log(`  ok    design/ is ${DS_ROOT}, byte for byte`);
  process.exit(bad ? 1 : 0);
}

let master = readFileSync(MASTER, "utf8");
if (mode === "--check") {
  let bad = 0;
  /* 09 Oct 2026: the time of day is retired, and the look is chosen per device, Night or Tide (11 Oct 2026), never by the clock; a DESIGN time block left in the master is a fault */
  if (master.includes("/* ==== DESIGN time:")) { console.log("  FAIL  time: the retired DESIGN time block is still in the master"); bad++; }
  for (const b of BLOCKS) {
    const at = locate(master, b);
    if (!at) { console.log(`  FAIL  ${b.name}: no DESIGN ${b.name} block in the master. Run: node tools/designsync.mjs --sync`); bad++; continue; }
    if (master.slice(at.i, at.j).replace(/\r\n/g, "\n") !== blockFor(b)) { console.log(`  FAIL  ${b.name}: the master's block is not ${label(b)}. Run: node tools/designsync.mjs --sync`); bad++; }
    else console.log(`  ok    ${b.name}: the master's DESIGN ${b.name} block is the file, byte for byte`);
    if (b.layer && layerColour(text(b.file))) { console.log(`  FAIL  ${b.name}: ${label(b)} names a colour; the Desk's layer reads --amb-* tokens only`); bad++; }
  }
  /* a DESIGN desk <name> block whose file is gone is a place left behind */
  for (const m of master.matchAll(/\/\* ==== DESIGN desk ([a-z0-9-]+): generated from design\/desk\//g)) {
    if (!layerFiles().includes(m[1])) { console.log(`  FAIL  desk ${m[1]}: a DESIGN desk ${m[1]} block in the master with no design/desk/${m[1]}.css. Take the block out`); bad++; }
  }
  /* K12 (17 Dec 2026): salt-ds is out of the master, and the Desk serves no face */
  for (const b of SALT_FILES) if (master.includes(b.begin) || master.includes(b.end)) { console.log(`  FAIL  ${b.name}: a retired DESIGN ${b.name} block is back in the master; the Desk draws on Ambient alone`); bad++; }
  if (existsSync(FONTS_PUB)) { console.log("  FAIL  public/fonts/ is back; the Desk serves no face since K12 (17 Dec 2026)"); bad++; }
  process.exit(bad ? 1 : 0);
}
if (mode === "--sync") {
  for (const b of BLOCKS) {
    const at = locate(master, b);
    const block = blockFor(b);
    if (b.layer && layerColour(text(b.file))) throw new Error(`${label(b)} names a colour; the Desk's layer reads --amb-* tokens only`);
    if (at) master = master.slice(0, at.i) + block + master.slice(at.j);
    else if (b.at) { const k = firstPlace(master, b); master = master.slice(0, k) + wrapFirst(b, block) + master.slice(k); }
    console.log(`  ok    ${b.name}: ${at ? "replaced" : "inserted"} (${block.split("\n").length} lines)`);
  }
  for (const b of SALT_FILES) { const at = locate(master, b); if (at) { master = master.slice(0, at.i) + master.slice(at.j).replace(/^\n/, ""); console.log(`  ok    ${b.name}: the retired DESIGN ${b.name} block taken out (K12)`); } }
  writeFileSync(MASTER, master, "utf8");
  process.exit(0);
}
console.log("usage: node tools/designsync.mjs --pull | --sync | --check | --drift");
process.exit(2);
