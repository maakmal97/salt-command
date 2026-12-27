/* test/counter-supply-home.mjs: THE RESTOCK LIGHT MADE PLAIN, AVAILABILITY ON HOME AND THE WORD ON PRICES.
 * What is proved here, each check red under its own mutation (test/counter-supply-home.mutations.json), on the signed-in page in jsdom
 * (test/counter-b-kit.mjs):
 *   1  Home carries Availability among the parts after Order, above the group orders (27 Dec 2026; it stood above New order in the first column): a row a
 *      book with a light, in the list's order, titled by its shape's name, told once, its mark ringed in its hue and the light at its side
 *      as a dot and its words (Available, Selling fast, Low on stock, Pre-order;
 *      red's word Pre-order), the dot
 *      yellow or red and green plain; More by DD Mon under a yellow or red with a
 *      day, never under green; no figure but the day
 *   2  a row is a button that opens Prices and brings that book's pane into view
 *   3  on Prices the word stands under the mark, no border rule is left, a row is 44px tall
 *   4  no light sealed, no card; greyed and inert with the rest of Home on a locked account
 *   5  out of stock means pre-order: on the check a red book's line carries the pre-order note (with his day when
 *      one is set), another line none, and Place stands */
import { open, txt, kl, LIST, startAt } from "./counter-b-kit.mjs";

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dm = (iso) => iso.slice(8, 10) + " " + MON[+iso.slice(5, 7) - 1];

export async function run({ ok, pageWork }) {
  const pages = [];
  const page = async (o) => { const p = await open(Object.assign({ pageWork }, o)); pages.push(p); return p; };
  const by = kl(5);
  const lit = () => { const L = LIST(); const sz = [{ q: 1, price: 12 }, { q: 4, price: 45 }];
    L.products[0].supply = { light: "yellow", by }; L.products[1].supply = { light: "red", by: null };
    L.products.push({ product: "candy", unit: "unit", basis: "board", sizes: sz, supply: { light: "green", by } }, { product: "rice", unit: "unit", basis: "board", sizes: sz });
    return L; };
  try {
    /* ---- 1 ---- */
    const A = await page({ list: lit() });
    const box = A.d.getElementById("hSupply"), rows = box ? [...box.querySelectorAll("button[data-sup]")] : [];
    /* a row is Ambient's row, the book's mark its thumb ringed in its hue, its title the shape's name, the light a chip at its side with its dot and word (green pos,
       red neg, amber warn, yellow plain), More by its second line */
    const read = rows.map((r) => ({ mark: r.querySelector(".amb-thumb").className, coin: !!r.querySelector(".amb-thumb--mark.amb-thumb--ring"), title: txt(r.querySelector(".amb-row__title")),
      st: (r.querySelector(".amb-row__trail .amb-chip") || { className: "" }).className, word: txt(r.querySelector(".amb-row__trail .amb-chip")),
      by: txt(r.querySelector(".amb-row__sub")), sr: txt(r.querySelector(".amb-row__text > .amb-vh")), all: txt(r), dot: !!r.querySelector(".amb-row__trail .amb-chip .amb-chip__dot") }));
    const col = box && box.parentNode, order = col ? [...col.children].map((c) => c.id) : [];
    ok(!!box && txt(box.querySelector(".amb-section")) === "Availability" && col === A.d.querySelectorAll("#pHome > .amb-stack")[1]
      && order.indexOf("hSupply") === order.indexOf("hRate") + 1 && order.indexOf("hPool") === order.indexOf("hSupply") + 1
      && read.map((r) => r.title).join("|") === "Cube|Droplet|Lozenge" && read.every((r) => r.sr === "")
      && rows.length === 3 && read.map((r) => r.word).join("|") === "Selling fast|Pre-order|Available"
      && read.every((r, i) => r.coin && r.dot && !/sup|sup-/.test(r.mark) && r.st === ["amb-chip", "amb-chip", "amb-chip amb-chip--pos"][i]),
    "Availability stands in the second column above the group orders, a row a lit book in the list's order, titled by its shape once, its mark thumb ringed and the light a chip at its side, a dot and its words, plain for yellow: " + JSON.stringify({ order, read }));
    ok(read[0].by === "More by " + dm(by) && read[1].by === "Order now, handed over when the next lot lands" && read[2].by === "" && read.every((r) => !/\d/.test(r.all.replace(r.by, ""))),
      "More by DD Mon under the yellow with a day, the pre-order line under a red with none, nothing under a green with one, and no figure but the day: " + JSON.stringify(read));

    /* ---- 2 ---- */
    let into = null; A.w.HTMLElement.prototype.scrollIntoView = function () { into = this; };
    rows[1].click(); await A.settle();
    const pr = A.d.getElementById("pPrices"), panes = [...A.d.querySelectorAll("#pPrices .pane")];
    ok(!pr.hidden && !!into && into === panes[1] && !!into.querySelector(".pmark .amb-thumb--mark") && !/sup/.test(into.querySelector(".pmark").className),
      "a row opens Prices and brings that book's pane into view: " + JSON.stringify({ shown: !pr.hidden, pane: into && into.querySelector(".pmark").className }));

    /* ---- 3 ---- */
    /* the light on Prices is the one chip (hLight, as Home's), beside the thumb in the heading, which says it once; its tone is by the light */
    const lines = panes.map((p) => txt(p.querySelector(".pmark .amb-chip")));
    const tones = panes.slice(0, 3).map((p) => p.querySelector(".pmark .amb-chip").className);
    const css = [...A.d.querySelectorAll("style")].map((s) => s.textContent).join("\n");
    ok(lines.join("|") === "Selling fast|Pre-order|Available|" && panes.slice(0, 3).every((p) => p.querySelector(".pmark .amb-chip").getAttribute("aria-hidden") === "true" && !!p.querySelector(".pmark .amb-chip .amb-chip__dot"))
      && JSON.stringify(tones) === JSON.stringify(["amb-chip", "amb-chip", "amb-chip amb-chip--pos"])
      && txt(panes[1].querySelector("p.sub2")) === "Order now, handed over when the next lot lands"
      && !/\.pmark\.sup|\.salt-status\.supst|\.sup-(green|yellow|red)/.test(css) && !/\.hsup/.test(css),
    "on Prices the one chip stands beside each lit mark (the heading says it once), its tone by the light (Selling fast and Pre-order plain, Available positive, the pre-order line under a red), no border or status rule of the old light is left and Home's rows are Ambient's: " + JSON.stringify([lines, tones]));

    /* ---- 4 ---- */
    const N = await page({ list: LIST() });
    const K = await page({ list: lit(), late: 5 });
    const k = K.d.getElementById("hSupply");
    ok(!N.d.querySelector("#hSupply [data-sup]") && !!k && k.querySelectorAll("[data-sup]").length === 3 && k.classList.contains("lockd") && k.hasAttribute("inert"),
      "no light sealed, no card; on a locked account it is greyed and inert with the rest of Home: " + JSON.stringify([!!N.d.querySelector("#hSupply [data-sup]"), k && k.className]));

    /* ---- 5 ---- */
    const check = async (L, shape, q) => { const P = await page({ list: L }); P.d.querySelector('button[data-t="order"]').click(); await P.settle(); await startAt(P, shape, q);
      const go = P.d.getElementById("oGo"); if (go) { go.click(); await P.settle(); } return P; };
    const R0 = await check(lit(), "Droplet", 1), pre0 = R0.d.querySelectorAll("#osheet [data-pre]");
    const S0 = await check(lit(), "Cube", 1);
    const L2 = lit(); L2.products[1].supply.by = by; const R2 = await check(L2, "Droplet", 1), pre2 = R2.d.querySelector('#osheet [data-pre]');
    ok(pre0.length === 1 && pre0[0].getAttribute("data-pre") === "" && txt(pre0[0]) === "Pre-order: you order now, and it is handed over when the next lot lands."
      && !!R0.d.getElementById("oPlace") && !R0.d.getElementById("oPlace").disabled
      && !S0.d.querySelector("#osheet [data-pre]") && !!S0.d.getElementById("oPlace")
      && !!pre2 && txt(pre2) === "Pre-order: you order now, and it is handed over when the next lot lands, more by " + dm(by) + ".",
      "a red book's line is checked as a pre-order and Place stands; a yellow line has no such note; with his day set the note names it: "
        + JSON.stringify([[...pre0].map(txt), !!S0.d.querySelector("#osheet [data-pre]"), pre2 && txt(pre2)]));
  } catch (e) { ok(false, "counter-supply-home stopped on an error: " + (e && e.stack)); }
  finally { pages.forEach((p) => p.close()); }
}
