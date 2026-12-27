/* test/sheets-ambient.mjs: THE THREE PAGES MADE OUTSIDE THE APPS WEAR AMBIENT.
 * A statement of account made as a page of its own and the review sheet (tools/make_statements.mjs), and the send sheet
 * (tools/stmt-send.mjs), as they are made, over the frozen book.
 *   W1  each stands on Slate at its root, light or dark by the device, its rems read against the reader's own size
 *   W2  each carries Ambient's tokens and its print rule, which turns the inks to ink on white
 *   W3  the layer names no colour and no face, loads nothing, and noColour refuses one that does
 *   W4  every ink a layer sets words in is one Ambient measures on every ground: 4.5:1 on white, the base and a surface, both modes
 *   W5  every control is 44px or more each way, and the search is typed at 16px or more
 *   W6  the statement names no brand, its stylesheet's words included
 *   W7  the review's index is drawn whole on paper, and a sent card is told from an unsent one by its ground
 * Every assertion is red under its own mutation (test/sheets-ambient.mutations.json). */
import { readFileSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const J = JSON.stringify, REPO = join(dirname(fileURLToPath(import.meta.url)), "..");
const bare = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "");

export async function run({ ok, KEEP }) {
  const ST = await import("../tools/stmt-style.mjs"), { makeStatements } = await import("../tools/make_statements.mjs"), { sendSheet } = await import("../tools/stmt-send.mjs");
  const { JSDOM } = await import("jsdom");
  rmSync(KEEP, { recursive: true, force: true });
  const say = console.log; console.log = () => {};
  let made; try { made = await makeStatements(KEEP, "2026-09-01", { key: "test-secret", newIssue: true }); } finally { console.log = say; }
  const pages = { statement: made.sheets[0].html, review: readFileSync(join(KEEP, "_review_2026-09-01.html"), "utf8"),
    send: sendSheet([{ who: "CX0-AA", user: "abcd-efgh", pw: "hjkm-npqr-stvw-xyz2", url: "https://site.test/?u=abcd-efgh", t: { n: 1, total: 100, owed: 0 } }], { issue: "2026-09-01", monthName: "September" }) };
  rmSync(KEEP, { recursive: true, force: true });
  const base = ST.sheetBase().trimStart(), styleOf = (h) => /<style>([\s\S]*?)<\/style>/.exec(h)[1].trimStart();
  const css = Object.fromEntries(Object.entries(pages).map(([k, h]) => [k, styleOf(h)]));
  /* what each adds after the part it shares */
  const tokens = base.slice(0, base.indexOf(".amb{margin"));
  const layer = Object.fromEntries(Object.entries(css).map(([k, c]) => [k, bare(c.slice(c.indexOf(".amb{font-size:100%}")))]));

  for (const [k, h] of Object.entries(pages)) {
    ok(/<html lang="en" class="amb" data-mood="slate">/.test(h) && /<meta name="color-scheme" content="light dark">/.test(h) && !/data-theme=/.test(h.slice(0, h.indexOf("<style>"))) && layer[k].startsWith(".amb{font-size:100%}"),
      "W1 the " + k + " stands on Slate at its root and follows the device, its sizes read against the reader's own");
    ok(tokens.length > 20000 && css[k].startsWith(tokens) && /@media print\{:root:not\(\[data-theme="light"\]\),\[data-theme\]\{--amb-on-light: initial; --amb-on-dark: ;\}\.amb\{background: none;/.test(css[k]),
      "W2 the " + k + " carries Ambient's tokens and its print rule, as cut");
    ok(layer[k].length > 1000 && !/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(|--salt-/.test(layer[k]) && !/@font-face|@import|url\(|font-family:(?!inherit|var\(--amb-font-mono\))/.test(layer[k]) && !/<link|src="(?!data:)/.test(h),
      "W3 the " + k + "'s layer names no colour and no face, and the page loads nothing");
  }
  let refused = ""; try { ST.noColour(".x{color:#fff}", "a layer"); } catch (e) { refused = e.message; }
  ok(/a layer names a colour/.test(refused) && ST.noColour("/* #fff */.x{color:var(--amb-ink)}", "a layer").length > 0, "W3 and a layer that names one is refused as it is made: " + J(refused));

  /* W4: the inks, read off docs-measured tokens and worked out here, light and dark */
  const hex = (n) => (new RegExp("--amb-" + n + ":\\s*(#[0-9a-fA-F]{6})").exec(tokens) || [])[1];
  const pair = (n) => { const m = new RegExp("--amb-" + n + ": var\\(--amb-on-light, (?:var\\(--amb-l-[\\w-]+\\)|(#\\w{6}))\\) var\\(--amb-on-dark, (?:var\\(--amb-d-[\\w-]+\\)|(#\\w{6}))\\)").exec(tokens); return m || []; };
  const slate = (mode, n) => { const at = tokens.indexOf('[data-mood="slate"]'), m = new RegExp("--amb-" + mode + "-" + n + ":\\s*(?:color-mix\\(in srgb, )?(#[0-9a-fA-F]{6})").exec(tokens.slice(at)); return m && m[1]; };
  const lum = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
  const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const inkOf = (n, mode) => { const p = pair(n); return p[mode === "l" ? 1 : 2] || slate(mode, n) || hex(mode + "-" + n); };
  const INKS = ["ink", "ink-2", "accent", "pos", "neg"], low = [], stray = [];
  for (const [k, l] of Object.entries(layer)) for (const m of l.matchAll(/[{;]\s*color:\s*([^;}]+)/g)) if (!INKS.includes((/^var\(--amb-([\w-]+)\)$/.exec(m[1].trim()) || [])[1])) stray.push(k + " " + m[1]);
  for (const n of INKS) for (const mode of ["l", "d"]) for (const g of mode === "l" ? ["#ffffff", inkOf("base", "l"), inkOf("surface", "l")] : [inkOf("base", "d"), inkOf("surface", "d")]) {
    const c = inkOf(n, mode), r = /^#/.test(c || "") && /^#/.test(g || "") ? cr(c, g) : 0; if (!(r >= 4.5)) low.push(n + " " + mode + " on " + g + ": " + r.toFixed(2)); }
  ok(!stray.length && !low.length, "W4 words are set in the ink, the second ink, the accent and the two states alone, each 4.5:1 or more on white, the base and a surface, light and dark: " + J({ stray, low }));

  /* W5: read through the cascade, which jsdom keeps in tokens; the token is Ambient's own 44px */
  const tap = /--amb-tap:\s*44px/.test(tokens), minOf = (win, e) => win.getComputedStyle(e).minHeight;
  const rv = new JSDOM(pages.review).window, sd = new JSDOM(pages.send, { runScripts: "outside-only" }).window;
  sd.HTMLCanvasElement.prototype.getContext = () => ({ fillRect() {} });
  sd.eval(/<script>([\s\S]*?)<\/script>/.exec(pages.send)[1]);
  try {
    const big = (v) => /^var\(--amb-tap\)$/.test(v) || parseFloat(v) >= 44;
    const links = [...rv.document.querySelectorAll(".idx a")], ctl = [...sd.document.querySelectorAll("button, a.site, .tick, summary, .bar input")];
    const small = links.filter((a) => !big(minOf(rv, a)) || !big(rv.getComputedStyle(a).minWidth)).map((a) => a.textContent).concat(ctl.filter((e) => !big(minOf(sd, e))).map((e) => e.className || e.tagName));
    ok(tap && links.length > 10 && ctl.length === 8 && !small.length, "W5 every link of the review's index and every control of the send sheet is 44px or more: " + J([links.length, ctl.length, small.slice(0, 5)]));
    ok(/--amb-text-field:\s*max\(1rem, 16px\)/.test(tokens) && /\.bar input\{[^}]*font-size:var\(--amb-text-field\)/.test(layer.send), "W5 and the search is typed at 16px or more, so a phone never zooms");
  } finally { rv.close(); sd.close(); }

  ok(!/Salt Command|Salt Counter|Salt Admin|Salt Desk|Ambient/.test(pages.statement) && !/\/\*/.test(css.statement.slice(tokens.length)), "W6 the statement names no brand, and its stylesheet carries no comment of ours");
  const paper = layer.review.slice(layer.review.lastIndexOf("@media print"));
  ok(/\.idxw\{overflow:visible\}\.idx\{min-width:0\}/.test(paper) && /\.idx th\{white-space:normal/.test(paper), "W7 the review's index neither scrolls nor holds a width on paper");
  ok(/\.card\.done\{background:none;border-style:dashed;border-color:var\(--amb-line-field\)\}/.test(layer.send), "W7 and a sent card gives up its ground for a dashed edge that is measured");
}
