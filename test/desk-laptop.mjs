/* test/desk-laptop.mjs: THE DESK FROM 960PX, TIDIED (docs/POLISH.md, D1; 26 Dec 2026). deskTidy runs on a part its own builder has drawn: folds for
 * what is studied, the first rows of a long table, two columns on Today, plain words on a tile with nothing lost in it.
 *   L1  no figure leaves a page: every part says, folded or not, each figure its builder drew, as many times as it drew it
 *   L2  what is studied is a fold, shut at first, and one he opened stays open through a redraw
 *   L3  a long table shows eight rows and a pill for the rest, which stays as he left it
 *   L4  Today stands in two columns, what is due now in the first
 *   L5  a tile in the loss tone whose word says none is plain, and one with something lost keeps its tone
 *   L6  a phone's page is never tidied
 *   L7  every rule of the layer stands in a container query from 960px, the books on one row
 * Each check is red under its own mutation (test/desk-laptop.mutations.json). */
import { readFileSync } from "node:fs";
import { phoneDesk, J, flat } from "./desk-phone-kit.mjs";

const PARTS = ["today", "receivables", "financials", "inventory", "forward", "sourcing", "pricing", "overview", "concentration", "network", "map", "analysis"];
export async function run({ ok, REPO }) {
  const D = await phoneDesk(), { w, d, on, show, T, tap } = D;
  try {
    const wide = (v) => w.eval(`PHONE_MQ.matches=${!v};render()`);
    const nums = (e) => { const c = e.cloneNode(true); c.querySelectorAll("script, style, [data-more]").forEach((x) => x.remove()); const o = []; const k = d.createTreeWalker(c, 4); while (k.nextNode()) o.push(k.currentNode.data);
      return (o.join(" ").match(/[\d,]*\d(?:\.\d+)?%?/g) || []).sort(); };
    wide(true);
    const lost = [], read = {};
    for (const p of PARTS) {
      const after = nums(show(p)); w.eval("window.__dt=deskTidy;deskTidy=()=>{};render()"); const before = nums(show(p)); w.eval("deskTidy=window.__dt;render()");
      read[p] = before.length; if (J(before) !== J(after)) lost.push(p);
    }
    ok(!lost.length && Object.values(read).every((n) => n > 5), "L1 no figure leaves a page from 960px, folded or not, on " + PARTS.length + " parts: " + J({ lost, read }));

    show("pricing");
    const folds = () => [...on().querySelectorAll("details[data-wide]")], was = folds().map((f) => [T(f.querySelector("h3")), f.open]);
    const f0 = folds()[0], name = f0 && T(f0.querySelector("h3"));
    if (f0) { f0.open = true; f0.dispatchEvent(new w.Event("toggle")); } w.eval("render()");
    const now = folds().map((f) => [T(f.querySelector("h3")), f.open]);
    ok(was.length >= 4 && was.every((x) => x[0] && !x[1]) && ["From cost to the Median Price", "Print a board"].every((n) => was.some((x) => x[0] === n)) && folds().every((f) => f.children.length > 1 || f.childNodes.length > 1) && now.filter((x) => x[1]).map((x) => x[0]).join() === name,
      "L2 the board's working, its readings and Print a board are folds, shut, and one opened stays open through a redraw: " + J([was, now]));

    show("concentration");
    const pill = () => on().querySelector("button[data-more]"), rows = () => { const t = pill().previousElementSibling, b = (t.matches("table") ? t : t.querySelector("table")).tBodies[0]; return [[...b.rows].filter((r) => !r.hidden).length, b.rows.length]; };
    const a0 = pill() && [rows(), T(pill()), pill().getAttribute("aria-expanded")]; if (pill()) tap(pill()); w.eval("render()");
    const a1 = pill() && [rows(), T(pill()), pill().getAttribute("aria-expanded")]; if (pill()) tap(pill()); const a2 = pill() && [rows()[0], T(pill())];
    ok(!!a0 && a0[0][0] === 8 && a0[0][1] > 10 && a0[1] === "Show the other " + (a0[0][1] - 8) && a0[2] === "false" && a1[0][0] === a1[0][1] && a1[1] === "Show the first 8 only" && a1[2] === "true" && J(a2) === J([8, a0[1]]),
      "L3 a long table shows its first eight rows and a pill for the rest, open through a redraw, shut again by the same pill: " + J([a0, a1, a2]));

    show("today");
    const g = on().querySelector(":scope > .tdcols"), cols = g ? [...g.children].map((c) => [...c.querySelectorAll(":scope > .sevh")].map((h) => flat(h.firstChild.data))) : null;
    ok(!!g && cols.length === 2 && J(cols[0]) === J(["Now"]) && cols[1].length >= 1 && !cols[1].includes("Now") && on().querySelectorAll(":scope > .sevh, :scope > .acts").length === 0 && [...g.children].every((c) => c.querySelectorAll(":scope > .acts").length === c.querySelectorAll(":scope > .sevh").length),
      "L4 Today stands in two columns, what is due now in the first, the rest in the second, each list under its head: " + J(cols));

    const red = []; for (const p of PARTS) red.push(...[...show(p).querySelectorAll(".kpi.r")].map((k) => [T(k.querySelector(".amb-tile__delta")), k.classList.contains("calm")]));
    ok(red.some((x) => x[1]) && red.some((x) => !x[1]) && red.every((x) => x[1] === /^(no|none|nothing|every lot|all lots)\b/i.test(x[0])), "L5 a tile whose word says none is plain, and one with something lost keeps its tone: " + J(red.slice(0, 12)));

    wide(false); w.eval("window.__n=0;deskTidy=()=>{window.__n++;}"); const tidied = PARTS.filter((p) => show(p).querySelector("[data-wide], [data-more], .tdcols, .calm")); tidied.push(...Array(w.eval("window.__n")).fill("called"));
    ok(!tidied.length, "L6 a phone's page is never tidied: " + J(tidied));

    wide(true); const css = readFileSync(REPO + "/design/desk/laptop.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, ""), tops = []; let deep = 0, at = 0;
    for (let i = 0; i < css.length; i++) { if (css[i] === "{" && deep++ === 0) tops.push(flat(css.slice(at, i))); if (css[i] === "}" && --deep === 0) at = i + 1; }
    ok(tops.length >= 3 && tops.every((t) => /^@container amb \(min-width: (9[6-9]\d|1\d{3})px\)/.test(t)) && /\.prodsw \{ flex-wrap: nowrap;/.test(css) && /max-width: 1099\.98px\) \{\s*\.desk \.stkwrap > \.amb-table :is\(th, td\) \{ padding-inline-end:/.test(css) && show("sourcing").querySelectorAll(".stkwrap > .amb-table th").length >= 10, "L7 every rule of the layer stands in a container query from 960px, the books are one row, and the suppliers' ten columns are drawn in under 1100px: " + J(tops));
  } finally { w.close(); }
}
