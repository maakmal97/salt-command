/* test/desk-phone-kit.mjs: what the tests of the Desk's phone parts share: a window on the frozen book, held at one day, and how a row, a list, a
 * lede and a sheet are read. laptop(tab) draws a part as the laptop has it and gives its tiles, tables and html, so a phone figure is held to
 * the figure the laptop's page says, never to one typed here. */
import { openMaster } from "../tools/payload.mjs";

/* the frozen book's last sale is 14 Oct 2026: the window reads the 16th, as test/desk-cleanup.mjs does, so no day that passes moves a figure */
const pinClock = (w) => { w.Date.now = () => Date.parse("2026-10-16T04:00:00Z"); };
export const J = JSON.stringify, flat = (s) => String(s).replace(/\s+/g, " ").trim();
export const low = (s) => flat(s).toLowerCase().replace(/\u2212/g, "-").replace(/[.]$/, "");

export async function phoneDesk() {
  const { w } = await openMaster(undefined, { before: pinClock }), d = w.document, $ = (id) => d.getElementById(id), T = (e) => flat(e ? e.textContent : ""), on = () => d.querySelector(".sec.on .vpart"), body = $("phSheetBody"), sheet = $("phSheet");
  const E = (s) => JSON.parse(w.eval(`JSON.stringify(${s})`)), own = (e) => { const n = e.cloneNode(true); n.querySelectorAll(".sub,.amb-table__sub,div,.amb-explain__line").forEach((x) => x.remove()); return T(n); };
  const tap = (e) => e && e.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true }));
  const said = (r) => [T(r.querySelector(".amb-row__title")), T(r.querySelector(".amb-row__amount")), T(r.querySelector(".amb-row__trail .amb-row__sub")), T(r.querySelector(".amb-row__text > .amb-row__sub"))];
  const list = (head, from) => { const h = [...(from || on()).querySelectorAll(".amb-section--quiet")].find((x) => T(x.firstChild).startsWith(head)), l = h && h.nextElementSibling; return l && l.matches(".amb-list") ? [...l.querySelectorAll(".amb-row")] : []; };
  const lines = () => [...body.querySelectorAll("li.amb-row, li > .amb-row")].map(said), row = (say) => on().querySelector(`[data-ph='${say}']`), open = (say) => { tap(row(say)); return lines(); };
  const lede = () => [".amb-lede__label", ".amb-lede__figure", ".amb-lede__line"].map((c) => T(on().querySelector(c))), pills = () => [...on().querySelectorAll(".amb-lede__acts > .amb-pill")].map(T);
  const heads = () => [...body.querySelectorAll(".amb-section--quiet")].map(T), show = (tab) => { w.eval(`switchTab(${J(tab)})`); return on(); };
  const laptop = (tab) => { w.eval("PHONE_MQ.matches=false;render()"); const html = show(tab).innerHTML, e = d.createElement("div"); e.innerHTML = html; w.eval("PHONE_MQ.matches=true;render()");
    const tiles = {}; e.querySelectorAll(".kpi").forEach((k) => { const l = T(k.querySelector(".l")); if (!(l in tiles)) tiles[l] = [T(k.querySelector(".v")), T(k.querySelector(".n"))]; });
    const table = (re) => { const t = [...e.querySelectorAll("table")].find((x) => x.tHead && re.test(T(x.tHead))); return t ? [...t.tBodies[0].rows].map((r) => [...r.cells].map(own)) : []; };
    return { html, e, tiles, table }; };
  const same = (tab, html) => { w.eval("PHONE_MQ.matches=false;render()"); const now = show(tab).innerHTML; w.eval("PHONE_MQ.matches=true;render()"); return now === html && !/ data-ph="|amb-lede/.test(now); };
  /* the canvases a sheet's own passes reach, by id: a picture whose pass is not called is an empty box */
  const drawn = (say) => { w.eval("window.__got=[];window.__ce=chartEmpty;window.__ec=ensureChart;chartEmpty=(e)=>{__got.push(e.id);};ensureChart=(f)=>f(false)"); try { w.eval(`phFill(${J(say)})`); return [...new Set(w.eval("__got.join()").split(","))]; } finally { w.eval("chartEmpty=__ce;ensureChart=__ec"); } };
  w.eval("cloudMode=()=>true;qSyncState='server';renderRole();setProdView('salt');PHONE_MQ.matches=true;render()");
  let shut = 0; sheet.close = () => { shut++; sheet.removeAttribute("open"); }; sheet.showModal = () => sheet.setAttribute("open", "");
  return { w, d, $, T, on, body, sheet, E, tap, said, list, lines, row, open, lede, pills, heads, show, laptop, same, drawn, shuts: () => shut, f0: (n) => w.eval(`fmt0(${n})`), u: (n) => w.eval(`units(${n})`) };
}
/* every way a part offers, on its page and in the sheets it opens, that opens nothing: tapped, it would do nothing. One memo is held for the
 * walk, as a render holds one, so a figure of the book is worked out once. */
export function dead(D, tab) {
  const { w, on, body } = D, gone = [], seen = new Set(); D.show(tab); let q = [...on().querySelectorAll("[data-ph]")].map((x) => x.dataset.ph);
  w.eval("RENDER_MEMO={}"); try { for (let deep = 0; q.length && deep < 3; deep++) { const next = []; for (const s of q) { if (seen.has(s)) continue; seen.add(s); if (!w.eval(`phFill(${J(s)})`)) { gone.push(s); continue; } body.querySelectorAll("[data-ph]").forEach((x) => next.push(x.dataset.ph)); } q = next; } } finally { w.eval("RENDER_MEMO=null"); }
  return { gone, seen: seen.size };
}
/* every figure a laptop part says, that its phone part and the sheets under it do not: nothing is lost by the smaller screen. The sheets that
 * belong to another part (a client's, an order's, a choice of book) are not opened here. */
export function lost(D, L, tab, skip) {
  const { d, w, on, body } = D, sp = (e) => { const o = [], k = d.createTreeWalker(e, 4); while (k.nextNode()) o.push(k.currentNode.data); return o.join(" "); }, nums = (s) => new Set(s.replace(/\u2212/g, "-").match(/[\d,]*\d(?:\.\d+)?%?/g) || []);
  D.show(tab); let all = sp(on()); const q = [...on().querySelectorAll("[data-ph]")].map((x) => x.dataset.ph), seen = new Set();
  while (q.length) { const s = q.shift(); if (seen.has(s) || /^(owed|book|measure|entry):?/.test(s)) continue; seen.add(s); if (!w.eval(`phFill(${J(s)})`)) return ["unfilled " + s]; all += " " + d.getElementById("phSheetTitle").textContent + " " + sp(body); body.querySelectorAll("[data-ph]").forEach((x) => q.push(x.dataset.ph)); }
  const has = nums(all), e = L.e.cloneNode(true); e.querySelectorAll("script,style,svg,canvas,.sr-only,.prodsw,.dsclead,button" + (skip ? "," + skip : "")).forEach((x) => x.remove());
  const n = (s) => +s.replace(/[,%]/g, ""), to = (k) => (k.split(".")[1] || "").replace("%", "").length, fine = [...has].filter((h) => /[.]/.test(h));   /* said to more places is said: 362.50 is the board's 363 */
  return { miss: [...nums(sp(e))].filter((k) => !has.has(k) && !fine.some((h) => to(h) > to(k) && Math.abs(n(h) - n(k)) <= 0.5 / 10 ** to(k) + 1e-9)), read: nums(sp(e)).size, sheets: seen.size };
}
