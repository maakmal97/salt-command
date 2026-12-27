/* test/desk-k12.mjs: SALT-DS OUT OF THE MASTER.
 * There are no DESIGN base, desk or fonts blocks and no older CSS of the master's own; what the Desk needs of them is in
 * design/desk/base.css, on Ambient's tokens; no face is served; the Desk follows the device, light or dark.
 *   S1  no DESIGN base, desk or fonts block in the master, and the master's own style is the printed board's block alone (A8)
 *   S2  no salt- token or salt- class in the Desk's style or markup (the BOOK block's data aside)
 *   S3  no colour literal in the Desk's style but the printed board's block
 *   S4  design/desk/base.css stands before Ambient's parts, the places' files after them
 *   S5  no font is served or precached: public/fonts/ is gone, the shell names no woff2, the style no @font-face
 *   S6  no Night: <body> carries no data-theme, and the head two theme-colors, one a mode, and color-scheme light dark
 *   S7  no layer draws words in nothing (color:transparent) or a state colour as a solid ground
 *       under its own words, every custom property a layer or the master's inline style reads is defined, and every animation a
 *       layer names has its keyframes
 *   S8  the device turning light or dark, and the shell's mood changing, draw the page again (the charts and
 *       the map keep the colours they were drawn in until then); a mood that stands draws nothing more
 * Every assertion is red under its own mutation (test/desk-k12.mutations.json). */
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const J = JSON.stringify, REPO = join(dirname(fileURLToPath(import.meta.url)), "..");
const COLOUR = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|\boklch\(|\boklab\(/g;
export async function run({ ok }) {
  const m = readFileSync(process.env.SALT_MASTER || join(REPO, "master", "salt_command.html"), "utf8");
  const s0 = m.indexOf("<style>\n"), s1 = m.indexOf("</style>");
  const style = m.slice(s0, s1);
  /* S1 */
  const retired = ["DESIGN base:", "DESIGN desk:", "DESIGN fonts:"].filter((k) => m.includes("/* ==== " + k));
  const tokAt = style.indexOf("/* ==== DESIGN ambient tokens:");
  const own = style.slice(8, tokAt < 0 ? style.length : tokAt).replace(/\/\*[\s\S]*?\*\//g, "").trim();
  const ownSels = (own.match(/[^{}]+(?=\{)/g) || []).map((x) => x.trim()).filter((x) => !/^@media print$/.test(x));
  ok(retired.length === 0 && tokAt > 0 && ownSels.length > 0 && ownSels.every((x) => /pbPrinting|#pbSheet/.test(x)),
    "S1 salt-ds's blocks are gone and the master's own style is the printed board alone: " + J({ retired, own: ownSels.filter((x) => !/pbPrinting|#pbSheet/.test(x)).slice(0, 5) }));
  /* S2: the BOOK block carries product accents as data no page draws */
  const b0 = m.indexOf("/* ==== BOOK"), b1 = m.indexOf("/* ==== END BOOK");
  const rest = (b0 > 0 && b1 > b0 ? m.slice(0, b0) + m.slice(b1) : m).slice(s0).replace(/\/\*[\s\S]*?\*\//g, "");
  const tokens = [...new Set(rest.match(/var\(--salt-[\w-]+/g) || [])];
  const classes = [...new Set([...rest.matchAll(/class(?:Name)?\s*=\s*["'`]([^"'`]*)/g)].flatMap((x) => x[1].split(/\s+/)).filter((c) => /^salt-/.test(c)))];
  const sels = [...new Set(style.replace(/\/\*[\s\S]*?\*\//g, "").match(/\.salt-[\w-]+/g) || [])];
  ok(tokens.length === 0 && classes.length === 0 && sels.length === 0, "S2 no salt- token or class in the Desk: " + J({ tokens: tokens.slice(0, 5), classes: classes.slice(0, 5), sels: sels.slice(0, 5) }));
  /* S3 */
  /* the Desk's own: the master's style before Ambient's tokens, less the printed board, and each design/desk block (Ambient's own blocks hold its palette) */
  const pb0 = style.indexOf("@media print{");
  const desk = [...style.matchAll(/\/\* ==== DESIGN desk [a-z0-9-]+: generated[\s\S]*?\/\* ==== END DESIGN desk [a-z0-9-]+ ==== \*\//g)].map((x) => x[0]);
  const outside = (style.slice(0, pb0 < 0 ? tokAt : pb0) + desk.join("\n")).replace(/\/\*[\s\S]*?\*\//g, "").replace(/url\("data:[^"]*"\)/g, "");
  const lits = outside.match(COLOUR) || [];
  ok(lits.length === 0, "S3 no colour literal in the Desk's style but the printed board's: " + J(lits.slice(0, 5)));
  /* S4 */
  const at = (k) => m.indexOf("/* ==== DESIGN " + k);
  const base = at("desk base:"), amb = at("ambient:"), kit = at("desk kit:");
  ok(base > 0 && amb > base && kit > amb, "S4 design/desk/base.css stands before Ambient's parts, the places after: " + J([base, amb, kit]));
  /* S5 */
  const sw = readFileSync(join(REPO, "public", "sw.js"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  ok(!existsSync(join(REPO, "public", "fonts")) && !/woff2|fonts\//.test(sw) && !/@font-face/.test(style), "S5 no face is served or precached");
  /* S6 */
  const body = (m.match(/<body class="[^"]*"[^>]*>/) || [""])[0];
  const metas = m.match(/<meta name="theme-color"[^>]*>/g) || [];
  ok(/\bamb\b/.test(body) && !/data-theme/.test(body) && metas.length === 2 && metas.some((x) => /prefers-color-scheme: light/.test(x)) && metas.some((x) => /prefers-color-scheme: dark/.test(x))
    && /<meta name="color-scheme" content="light dark">/.test(m), "S6 the Desk follows the device: " + J({ body, metas }));
  /* S7 */
  const layers = desk.join("\n").replace(/\/\*[\s\S]*?\*\//g, "");
  const rules = [...layers.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((x) => ({ sel: x[1].trim(), body: x[2] }));
  const clear = rules.filter((r) => /(^|;)\s*color\s*:\s*transparent/.test(r.body)).map((r) => r.sel);
  const solid = rules.filter((r) => /(^|;)\s*background(-color)?\s*:\s*var\(--amb-(neg|pos|warn)\)\s*(;|$)/.test(r.body)).map((r) => r.sel);
  ok(clear.length === 0 && solid.length === 0, "S7.1 no layer draws words in nothing or a state as a solid ground: " + J({ clear, solid }));
  const defined = new Set([...m.matchAll(/(--[\w-]+)\s*:/g)].map((x) => x[1]));
  const inline = [...m.matchAll(/style="([^"]*)"/g)].map((x) => x[1]).join(";");
  const used = [...new Set([...(layers + ";" + inline).matchAll(/var\((--[\w-]+)\s*\)/g)].map((x) => x[1]))];
  const undef = used.filter((v) => !defined.has(v));
  ok(used.length > 20 && undef.length === 0, "S7.2 every custom property a layer or an inline style reads without a fallback is defined: " + J(undef));
  const frames = new Set([...m.matchAll(/@keyframes\s+([\w-]+)/g)].map((x) => x[1]));
  const anims = [...new Set(rules.flatMap((r) => [...r.body.matchAll(/(?:^|;)\s*animation(?:-name)?\s*:\s*([\w-]+)/g)].map((x) => x[1])))].filter((a) => !/^(none|inherit|initial|unset)$/.test(a));
  const lost = anims.filter((a) => !frames.has(a));
  ok(lost.length === 0, "S7.3 every animation a layer names has its keyframes: " + J(lost));
  /* S8 */
  const { openMaster } = await import("../tools/payload.mjs");
  const heard = [];
  const before = (win) => { win.matchMedia = (q) => ({ matches: false, media: q, addEventListener: (t, f) => { if (/prefers-color-scheme: dark/.test(q) && t === "change") heard.push(f); }, removeEventListener() {}, addListener() {}, removeListener() {} }); };
  const { w } = await openMaster(process.env.SALT_MASTER || undefined, { before });
  w.eval("window.__r=0;window.__c=0;var __R=render,__C=chartTheme;render=function(){window.__r++;return __R.apply(this,arguments);};chartTheme=function(){window.__c++;return __C.apply(this,arguments);};");
  const wait = () => new Promise((r) => setTimeout(r, 60));
  const count = () => JSON.parse(w.eval("JSON.stringify([window.__r,window.__c])"));
  w.eval("window.__r=0;window.__c=0;"); heard.forEach((f) => f({ matches: true })); await wait();
  const scheme = count();
  ok(heard.length >= 1 && scheme[0] >= 1 && scheme[1] >= 1, "S8.1 the device turning dark draws the page again, charts' theme first: " + J({ heard: heard.length, scheme }));
  /* the theme's sheet: a colour tried moves the page by its tokens alone, and the charts are drawn again once, as it shuts */
  w.eval("window.__r=0;window.__c=0;THEME.open(null);var __d=document.getElementById('themeSheet'),__i=__d.querySelector('[value=dusk]');__i.checked=true;__i.dispatchEvent(new Event('change',{bubbles:true}));"); await wait();
  const tried = count();
  w.eval("document.getElementById('themeGo').click();"); await wait();
  const moved = count();
  w.eval("window.__r=0;window.__c=0;THEME.open(null);document.getElementById('themeX').click();"); await wait();
  const still = count();
  ok(tried[0] === 0 && moved[0] === 1 && moved[1] >= 1 && still[0] === 0, "S8.2 a new theme draws the page again, once, as its sheet shuts, and one that stands draws nothing: " + J({ tried, moved, still }));
  try { w.close(); } catch (e) {}
}
