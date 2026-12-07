#!/usr/bin/env node
/* tools/find-room.mjs: THE FIND FIELD'S WORDS FIT AT EVERY WIDTH (M1b, 07 Dec 2026, his queued item 1, "Ship now, fix next").
 *
 * Salt Admin's three find rows (Orders, Customers' accounts, Vendors) hold the find field and the filter beside it. Between 960 and
 * 1020px the panes are narrow, and with a long filter choice pressed the field was squeezed under its placeholder: "A code" read "A coc"
 * at 1000px on Customers with No account pressed (30.3 of 49px of its ink), and Vendors was cut at 960 to 980px with On order or Quiet
 * pressed (v1588's landing, a pixel sweep from 880 to 1180). The row now wraps the filter under the field when the two do not fit on one
 * line (design/site.css, .afind), so the field keeps its 12rem and the words stay whole; nothing was shortened.
 *
 * MEASURED IN A REAL BROWSER, as that sweep was, since an input's boxes leave out the room a search field keeps for its clear button:
 * Salt Admin served from stmt/page.js with the suite's richest fixture (test/maker-act.mjs richOwnerPage), at each width, in each place,
 * with each filter choice pressed, the field is shot with its placeholder and without, and the placeholder's ink (the columns that differ)
 * is held against the words' own width, read once with the field at its widest (1920px, All pressed). Ink short of that by more than
 * 1px is a cut word, as v1588's sweep judged it. Exit 1 on any cut or a run that could not measure, 0 when every width holds every
 * place's words.
 *
 *   node tools/find-room.mjs                  360 to 1920: every 40px and 390, and every 10px from 880 to 1200, where the panes change
 *   node tools/find-room.mjs --widths 390,960,1000,1180,1440,1920 [--scheme light]   (dark unless asked)
 *   node tools/find-room.mjs --break          the page served with the row's wrap taken out: proves this check red
 *
 * Under 768px the browser is a phone (touch, twice the pixels). Playwright from SALT_PW or the local Salt DS tool environment, as
 * tools/maker-forms-geometry.mjs; sharp from this checkout. Nothing is written but the lines it prints; the live site is never asked. */
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { landingPage } from "../stmt/page.js";
import { richOwnerPage } from "../test/maker-act.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PW_ROOT = process.env.SALT_PW || resolve(REPO, "..", "salt-ds", ".ds-sync", "node_modules");
const { chromium } = createRequire(join(PW_ROOT, "x.js"))("playwright");
const sharp = createRequire(join(REPO, "x.js"))("sharp");
const argv = process.argv.slice(2), arg = (f) => { const i = argv.indexOf(f); return i < 0 ? null : argv[i + 1]; };
const BREAK = argv.includes("--break"), SCHEME = arg("--scheme") === "light" ? "light" : "dark";
const step = (a, b, by) => { const o = []; for (let x = a; x <= b; x += by) o.push(x); return o; };
const WIDTHS = arg("--widths") ? arg("--widths").split(",").map(Number)
  : [...new Set([...step(360, 880, 40), 390, ...step(880, 1200, 10), ...step(1240, 1920, 40), 1920])].sort((a, b) => a - b);
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
/* the three find rows: the place's way in, the row and the filter's menu */
const PLACES = [
  { name: "Orders", go: ["nav.orders", "part.orders.todo"], row: "#oOrders .afind", menu: "ofil" },
  { name: "Customers", go: ["nav.customers", "part.customers.accounts"], row: "#oCustomers .afind", menu: "afil" },
  { name: "Vendors", go: ["nav.vendors"], row: "#oVend .afind", menu: "vfil" }];
/* THE RULE THE FIX IS: a find row wraps its filter under the field when the two do not fit (design/site.css) */
const WRAP = ".afind { display: flex; flex-wrap: wrap; align-items: center; gap: var(--amb-space-2); }";

const fake = await richOwnerPage({ pageWork: () => ({ quiet: async () => {} }) });
const accounts = (await (await fake.w.fetch("/all/sheet")).json()).accounts.filter((a) => !a.test);
let html = landingPage("", "find-room", { master: "fixture-master", accounts });
if (BREAK) {
  if (html.split(WRAP).length !== 2) { console.log("refused: the find row's rule is not in the page once, so --break proves nothing"); process.exit(2); }
  html = html.replace(WRAP, WRAP.replace(" flex-wrap: wrap;", ""));
}
const server = createServer((req, res) => {
  const chunks = []; req.on("data", (c) => chunks.push(c)); req.on("end", async () => {
    const url = new URL(req.url, "http://x");
    if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/all")) { res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); return res.end(html); }
    if (url.pathname === "/sw.js" || url.pathname === "/favicon.ico" || url.pathname.startsWith("/icon")) { res.writeHead(404); return res.end(); }
    let value, status = 200;
    try { const r = await fake.w.fetch(url.pathname + url.search, { method: req.method, body: chunks.length ? Buffer.concat(chunks).toString() : undefined, headers: {} }); status = r.status || 200; value = await r.json(); }
    catch (e) { status = 503; value = { ok: false, error: String(e.message || e) }; }
    res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(value));
  });
});
const port = await new Promise((r) => server.listen(0, "127.0.0.1", () => r(server.address().port)));

const settle = (pg, ms = 200) => pg.waitForTimeout(ms);
const tap = (pg, act) => pg.evaluate((act) => { const c = [...document.querySelectorAll('[data-act="' + act + '"]')].find((n) => n.offsetParent !== null) || document.querySelector('[data-act="' + act + '"]'); if (c) c.click(); return !!c; }, act);
/* the placeholder's ink: the field shot with its placeholder and without, the columns that differ inside its content box */
async function ink(pg, rowSel) {
  const g = await pg.evaluate((s) => { const i = document.querySelector(s + " input"); if (!i) return { width: 0, height: 0, ph: "" };
    i.scrollIntoView({ block: "center", behavior: "instant" });
    const r = i.getBoundingClientRect(), cs = getComputedStyle(i);
    return { x: r.left, y: r.top, width: r.width, height: r.height, from: parseFloat(cs.borderLeftWidth) + parseFloat(cs.paddingLeft) - 2, ph: i.placeholder }; }, rowSel);
  if (!(g.width > 0 && g.height > 0)) return { ph: g.ph, inputW: 0, ink: 0 };
  const clip = { x: g.x, y: g.y, width: g.width, height: g.height };
  const a = await pg.screenshot({ clip });
  await pg.evaluate((s) => { const i = document.querySelector(s + " input"); i.setAttribute("data-fr", i.placeholder); i.placeholder = ""; }, rowSel);
  await settle(pg, 40);
  const b = await pg.screenshot({ clip });
  await pg.evaluate((s) => { const i = document.querySelector(s + " input"); i.placeholder = i.getAttribute("data-fr"); i.removeAttribute("data-fr"); }, rowSel);
  const A = await sharp(a).raw().toBuffer({ resolveWithObject: true }), B = await sharp(b).raw().toBuffer({ resolveWithObject: true });
  const W = A.info.width, H = A.info.height, C = A.info.channels, Dp = W / g.width;
  let L = -1, R = -1;
  for (let x = Math.max(0, Math.round(g.from * Dp)); x < W; x++) {
    let d = false;
    for (let y = 0; y < H && !d; y++) { const k = (y * W + x) * C; if (Math.abs(A.data[k] - B.data[k]) + Math.abs(A.data[k + 1] - B.data[k + 1]) + Math.abs(A.data[k + 2] - B.data[k + 2]) > 24) d = true; }
    if (d) { if (L < 0) L = x; R = x; }
  }
  return { ph: g.ph, inputW: Math.round(g.width * 10) / 10, ink: L < 0 ? 0 : Math.round((R - L + 1) / Dp * 10) / 10 };
}
/* each choice of a place's filter pressed in turn, the ink read under it; All pressed again after */
async function place(pg, p) {
  for (const act of p.go) { await tap(pg, act); await settle(pg, 300); }
  const choices = await pg.evaluate((m) => { const n = document.getElementById(m); return n ? [...n.querySelectorAll("button")].map((b) => b.textContent.trim()) : []; }, p.menu);
  const out = [];
  for (const c of choices) {
    await pg.evaluate(([m, c]) => { [...document.getElementById(m).querySelectorAll("button")].find((b) => b.textContent.trim() === c).click(); }, [p.menu, c]);
    await settle(pg);
    out.push({ choice: c, ...(await ink(pg, p.row)) });
  }
  await pg.evaluate((m) => { const n = document.getElementById(m); if (n) n.querySelector("button").click(); }, p.menu);
  await settle(pg);
  return out;
}

const browser = await chromium.launch();
const contexts = {};
async function pageAt(width) {
  const touch = width < 768, key = touch ? "touch" : "wide";
  if (!contexts[key]) {
    const ctx = await browser.newContext({ viewport: { width, height: touch ? 844 : 900 }, deviceScaleFactor: touch ? 2 : 1, isMobile: touch, hasTouch: touch,
      reducedMotion: "reduce", colorScheme: SCHEME, userAgent: touch ? IPHONE : undefined });
    const pg = await ctx.newPage(), errors = [];
    pg.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
    await pg.goto(`http://127.0.0.1:${port}/all`, { waitUntil: "domcontentloaded" });
    await pg.waitForSelector('[data-act="nav.orders"]', { timeout: 20000 });
    await settle(pg, 800);
    contexts[key] = { pg, errors };
  }
  await contexts[key].pg.setViewportSize({ width, height: touch ? 844 : 900 });
  await settle(contexts[key].pg, 300);
  return contexts[key];
}

let cut = 0, blind = 0;
const rows = [];
try {
  /* the words' own width: each field at its widest, 1920px with All pressed */
  const wide = await pageAt(1920), need = {};
  for (const p of PLACES) { const r = await place(wide.pg, p); need[p.name] = r.length ? r[0].ink : 0; }
  console.log("the words' own ink at 1920px, All pressed: " + PLACES.map((p) => p.name + " " + need[p.name] + "px").join(", ") + (BREAK ? "   (--break: the wrap taken out)" : ""));
  for (const width of WIDTHS) {
    const { pg, errors } = await pageAt(width), line = { width, places: {} };
    for (const p of PLACES) {
      const r = await place(pg, p);
      const worst = r.reduce((m, x) => (m && m.ink <= x.ink ? m : x), null);
      const short = r.filter((x) => x.ink < need[p.name] - 1);
      if (!r.length || !(need[p.name] > 20)) blind++;
      cut += short.length;
      line.places[p.name] = short.length ? "CUT " + short.map((x) => x.choice + " " + x.ink).join(", ") : "whole (least " + (worst ? worst.ink : 0) + " of " + need[p.name] + ")";
    }
    if (errors.length) { blind++; line.errors = errors.splice(0); }
    rows.push(line);
    console.log(String(width).padStart(5) + "  " + PLACES.map((p) => p.name + ": " + line.places[p.name]).join("  |  ") + (line.errors ? "  ERRORS " + line.errors.join("; ") : ""));
  }
} finally { await browser.close(); server.close(); }
console.log("");
console.log(cut || blind
  ? `FIND ROOM FAILED: ${cut} choice(s) cut${blind ? ", " + blind + " place(s) or width(s) not measured" : ""}, across ${WIDTHS.length} widths.`
  : `FIND ROOM OK: every find row's words whole at ${WIDTHS.length} widths from ${WIDTHS[0]} to ${WIDTHS[WIDTHS.length - 1]}px, with every filter choice pressed.`);
process.exitCode = cut || blind ? 1 : 0;
