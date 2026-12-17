/* test/desk-k12.mjs: SALT-DS OUT OF THE MASTER (17 Dec 2026, the move to Ambient, the Desk, K12 of the plan of 22 Nov 2026; his A8, A12).
 * The DESIGN base, desk and fonts blocks and the master's own older CSS are gone; what the Desk still drew from them is
 * design/desk/base.css, on Ambient's tokens; no face is served; the Desk follows the device, light or dark.
 *   S1  no DESIGN base, desk or fonts block in the master, and the master's own style is the printed board's block alone (A8)
 *   S2  no salt- token or salt- class in the Desk's style or markup (the BOOK block's data aside)
 *   S3  no colour literal in the Desk's style but the printed board's block
 *   S4  design/desk/base.css stands before Ambient's parts, the places' files after them
 *   S5  no font is served or precached: public/fonts/ is gone, the shell names no woff2, the style no @font-face
 *   S6  Night is released: <body> carries no data-theme, and the head two theme-colors, one a mode, and color-scheme light dark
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
}
