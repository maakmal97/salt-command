/* test/desk-k10.mjs: THE DESK WRITES NO STYLE OF ITS OWN (17 Dec 2026, the move to Ambient, the Desk, K10 of the plan of 22 Nov 2026; his A8).
 * The last inline styles in the Desk's markup and script became classes of design/desk/kit.css; wrapTables, its scroll fade and the
 * .tscroll wrapper retire, and a table that has no room stacks as Ambient's amb-table--stack, each cell labelled by its head.
 *   K1  outside the board's printed outputs (PB_MARK to pbWire), every style= the script writes is on an SVG drawing's own element
 *   K2  the script writes no style property but the ledger's measured column widths (--lc-*, custom properties a CSP allows)
 *   K3  wrapTables, tscrollFade, tscrollLeft and the .tscroll wrapper are gone from the script
 *   K4  a place's tables stack by Ambient's class, every body cell labelled with its column's head
 *   K5  a place's drawn markup holds no style attribute outside an SVG drawing
 * Every assertion is red under its own mutation (test/desk-k10.mutations.json). */
import { openMaster } from "../tools/payload.mjs";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const J = JSON.stringify, REPO = join(dirname(fileURLToPath(import.meta.url)), "..");
const SVG = /^<(svg|path|text|g|rect|circle|line|polyline|polygon|tspan|ellipse)\b/;
export async function run({ ok }) {
  const m = readFileSync(process.env.SALT_MASTER || join(REPO, "master", "salt_command.html"), "utf8");
  const all = m.slice(m.indexOf("</style>"));
  const a = all.indexOf("PB_MARK"), b = all.indexOf("pbWire");
  const script = (a > 0 && b > a ? all.slice(0, a) + all.slice(b) : all).replace(/\/\*[\s\S]*?\*\//g, "");
  /* K1: the tag that holds each style= */
  const loose = [];
  for (const x of script.matchAll(/\sstyle=/g)) {
    let open = x.index;
    do open = script.lastIndexOf("<", open - 1); while (open > 0 && !/[A-Za-z]/.test(script[open + 1]));
    const tag = script.slice(open, x.index + 7);
    if (!SVG.test(tag)) loose.push(script.slice(Math.max(0, x.index - 60), x.index + 30).replace(/\s+/g, " "));
  }
  ok(loose.length === 0, "K1 every style= outside the board is on an SVG drawing's element: " + J(loose.slice(0, 5)));
  /* K2 */
  const writes = [...script.matchAll(/\.style(\.[A-Za-z]+\s*=|\.cssText|\.setProperty\(\s*(['"`])([^'"`]*))/g)]
    .filter((x) => !(x[3] !== undefined && x[3].startsWith("--lc-"))).map((x) => x[0]);
  ok(writes.length === 0, "K2 the script writes no style but the ledger's measured widths: " + J(writes.slice(0, 5)));
  /* K3 */
  const old = ["wrapTables", "tscrollFade", "tscrollLeft", "'tscroll'", "\"tscroll\"", "class=\"tscroll"].filter((n) => script.includes(n));
  ok(old.length === 0, "K3 the old table scroll is gone: " + J(old));
  const { w } = await openMaster(process.env.SALT_MASTER || undefined);
  try {
    const d = w.document;
    const seen = [], bare = [], styled = [];
    for (const s of ["money", "stock", "price", "people", "book"]) {
      w.eval(`switchTab(${J(s)})`);
      w.eval("stackTables()");
      const sec = d.querySelector(".sec.on");
      if (!sec) continue;
      for (const t of sec.querySelectorAll("table.amb-table:not(.amb-table--wide)")) {
        if (!t.tHead || !t.tHead.rows.length) continue;
        seen.push(s + (t.id ? "#" + t.id : ""));
        if (!t.classList.contains("amb-table--stack")) { bare.push(s + ": not stacked " + (t.id || t.className)); continue; }
        const hr = t.tHead.rows[t.tHead.rows.length - 1], heads = [];
        for (const c of hr.cells) for (let i = 0; i < Math.max(1, +c.colSpan || 1); i++) heads.push(c.textContent.replace(/\s+/g, " ").trim());
        const row = t.tBodies[0] && t.tBodies[0].rows[0];
        let at = 0;
        for (const c of row ? row.cells : []) { if (heads[at] && !c.getAttribute("data-label")) bare.push(s + ": unlabelled " + heads[at]); at += Math.max(1, +c.colSpan || 1); }
      }
      for (const e of sec.querySelectorAll("[style]")) if (!e.closest("svg")) styled.push(s + ": " + e.tagName + (e.id ? "#" + e.id : "." + String(e.className).split(" ")[0]));
    }
    ok(seen.length >= 5 && bare.length === 0, "K4 every place's table stacks by Ambient's class, its cells labelled: " + J({ seen: seen.length, bare: bare.slice(0, 5) }));
    ok(styled.length === 0, "K5 no drawn element outside an SVG carries a style attribute: " + J(styled.slice(0, 8)));
  } finally { w.close(); }
}
