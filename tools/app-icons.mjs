/* tools/app-icons.mjs: THE THREE SALT APPS' ICONS ON AMBIENT (v1612, his pick of 16 Dec 2026, "Glass").
 *
 * Each app's mark sits on a disc of Ambient's glass over its own mood's mesh: Salt Counter on Flare, Salt Admin on Slate,
 * Salt Desk on Dusk (Salt QR, on Lagoon, is drawn by qr-command's own tools/icons.mjs from the same recipe). The mesh is
 * Ambient's `.amb-mesh` (src/ambient.css): three radial gradients in the mood's dark mesh stops over its dark base, the
 * colours copied from design/ambient/tokens.css (Ambient 0.7.57). White is the ink Ambient measures on the dark mesh.
 * Neither the Counter's ring nor Salt Admin's keyhole names the business (CLAUDE.md, no brand on the customer's page).
 *
 * Run by hand when the icons change, like tools/vectorise.mjs in Salt QR: it needs the global Playwright, which CI
 * does not have, so it writes files the repo keeps and nothing reads it at build time.
 *   design/icons/counter-512.png, admin-512.png   the home-screen tiles, 512 px RGB, read by tools/stmt-icon.mjs
 *   design/icons/counter-tab.png, admin-tab.png   the browser tab's, 128 px RGBA with clear corners
 *   public/icon-180.png, icon-192.png, icon-512.png, icon-512-maskable.png, icon-tab.png   Salt Desk's
 * Every mark stands inside the central circle of 40 per cent of the side, the zone Android keeps under any mask,
 * so one tile serves as both "any" and "maskable". Then run `node tools/stmt-icon.mjs --sync` and bump public/sw.js.
 *
 *   node tools/app-icons.mjs
 */
import { createRequire } from "node:module";
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const S = 512, C = 256;

/* Ambient 0.7.57's dark tokens per mood: --amb-d-base, --amb-d-mesh-1, -2, -3 */
export const MOODS = {
  lagoon: ["#1b2d4d", "#1b7a9a", "#00881b", "#008560"],
  flare: ["#48211a", "#df3000", "#927000", "#e80c3a"],
  dusk: ["#312649", "#4b15e8", "#b4567c", "#9333ea"],
  slate: ["#2c2d39", "#5b6478", "#6b7589", "#6e7583"],
};
/* the marks on a 512 grid, in Ambient's stroke manner: round caps and joins */
export const GLYPH = {
  qr: (sw) => `<rect x="150" y="150" width="212" height="212" rx="44" fill="none" stroke-width="${sw}"/><rect x="214" y="214" width="84" height="84" rx="18" stroke="none"/>`,
  counter: (sw) => `<circle cx="256" cy="256" r="112" fill="none" stroke-width="${sw}"/><circle cx="256" cy="256" r="36" stroke="none"/>`,
  admin: (sw) => `<circle cx="256" cy="256" r="122" fill="none" stroke-width="${sw}"/><circle cx="256" cy="232" r="34" stroke="none"/><path d="M240 250 L226 320 Q256 330 286 320 L272 250 Z" stroke="none"/>`,
  desk: (sw) => `<path d="M256 128 L367 192 L367 320 L256 384 L145 320 L145 192 Z M256 256 L256 384 M256 256 L367 192 M256 256 L145 192" fill="none" stroke-width="${sw}"/>`,
};

/* The icon as SVG. tab: the browser tab's, with no disc (it would be lost at 16 px), the mark larger and heavier. */
export function iconSvg(app, mood, tab = false) {
  const [base, m1, m2, m3] = MOODS[mood], id = app + (tab ? "t" : "h");
  const rg = (n, cx, cy, rx, ry, col, a, b) => `<radialGradient id="${id}${n}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="translate(${cx} ${cy}) scale(${rx} ${ry})"><stop offset="${a}" stop-color="${col}"/><stop offset="${b}" stop-color="${col}" stop-opacity="0"/></radialGradient>`;
  const sw = tab ? 60 : 40, k = tab ? 1.15 : 0.9;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}"><defs>`
    + rg("a", 0, S * 0.58, S * 0.98, S * 0.86, m1, 0.16, 0.8) + rg("b", S, 0, S * 0.74, S * 0.8, m2, 0.14, 0.78) + rg("c", S * 0.64, S * 0.48, S * 0.5, S * 0.5, m3, 0, 0.74)
    + `<linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity=".08"/></linearGradient></defs>`
    + `<rect width="${S}" height="${S}" fill="${base}"/><rect width="${S}" height="${S}" fill="url(#${id}a)"/><rect width="${S}" height="${S}" fill="url(#${id}c)"/><rect width="${S}" height="${S}" fill="url(#${id}b)"/>`
    + (tab ? "" : `<circle cx="256" cy="256" r="178" fill="#fff" fill-opacity=".16" stroke="url(#${id}r)" stroke-width="5"/>`)
    + `<g transform="translate(${C} ${C}) scale(${k}) translate(${-C} ${-C})" fill="#fff" stroke="#fff" stroke-linecap="round" stroke-linejoin="round">${GLYPH[app](sw)}</g></svg>`;
}

/* PNG writing as tools/stmt-icon.mjs always has: filter 0 on every row, so the suite's readers need no unfilter */
const crcTable = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return t; })();
const crc32 = (buf) => { let c = -1; for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type, "ascii"), data]); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td)); return Buffer.concat([len, td, crc]); };
export function encodePng(rgba, size, alpha) {
  const bpp = alpha ? 4 : 3, row = size * bpp + 1, raw = Buffer.alloc(size * row);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) for (let i = 0; i < bpp; i++) raw[y * row + 1 + x * bpp + i] = rgba[(y * size + x) * 4 + i];
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = alpha ? 6 : 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

/* draws the SVG into a canvas of `size` in a real browser and hands back its pixels; a tab icon's corners are cut
   round (22 per cent of the side), clear, so the tab shows no square tile */
export async function render(page, svg, size, tab) {
  const px = await page.evaluate(async ([svg, size, tab]) => {
    const img = new Image(); img.src = "data:image/svg+xml;base64," + btoa(svg); await img.decode();
    const cv = document.createElement("canvas"); cv.width = cv.height = size; const g = cv.getContext("2d");
    if (tab) { g.beginPath(); g.roundRect(0, 0, size, size, size * 0.22); g.clip(); }
    g.drawImage(img, 0, 0, size, size);
    return Array.from(g.getImageData(0, 0, size, size).data);
  }, [svg, size, tab]);
  return encodePng(Uint8Array.from(px), size, tab);
}

async function main() {
  const { chromium } = createRequire(import.meta.url)("playwright");
  const browser = await chromium.launch(), page = await browser.newPage();
  const put = (rel, bytes) => { const p = join(REPO, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, bytes); console.log("  ok    " + rel + ", " + bytes.length + " bytes"); };
  put("design/icons/counter-512.png", await render(page, iconSvg("counter", "flare"), 512, false));
  put("design/icons/admin-512.png", await render(page, iconSvg("admin", "slate"), 512, false));
  put("design/icons/counter-tab.png", await render(page, iconSvg("counter", "flare", true), 128, true));
  put("design/icons/admin-tab.png", await render(page, iconSvg("admin", "slate", true), 128, true));
  for (const n of [180, 192, 512]) put("public/icon-" + n + ".png", await render(page, iconSvg("desk", "dusk"), n, false));
  put("public/icon-512-maskable.png", await render(page, iconSvg("desk", "dusk"), 512, false));
  put("public/icon-tab.png", await render(page, iconSvg("desk", "dusk", true), 128, true));
  await browser.close();
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) await main();
