/* test/log-purchase.mjs: LOG A PURCHASE.
 * THE PURCHASE HALF OF RECORD'S SALE-OR-PURCHASE FORM IS A SHEET, drawn by one function (stmt/owner.js purchaseSheet). It opens from a vendor's row pill, the vendor page's Orders group and its foot with the vendor filled in and fixed,
 * and from Record's pill (its act kept), which opens it for the vendor typed under Who and sends nothing itself. Its fields are Record's purchase fields in the canvas's order and one more, Expected, shown only while the lot is not wholly
 * received. Send posts /all/maker/inputs/purchase with the body Record's form sent, key for key, plus expectedOn, and keeps it on the phone under the one key until the Desk confirms it. Nothing here prices or books: the Desk's drafter
 * does, and the last group reads its rows. Each check is red under its own mutation (test/log-purchase.mutations.json).
 *   A   the sheet opens from the row's pill, the page's Orders group and its foot with the vendor fixed (no vendor field), and from Record's pill for the vendor under Who; Record's form keeps its fields for a row to change and draws
 *       none for a new purchase, and holds no Add a book
 *   B   its fields in order, in his words (Paid now, Goods received now, Ordered on), each keeping the act it had on Record; the money fields are plain inputs, units and goods received now the stepper; the starting values
 *   C   Expected: shown while goods received now is less than the units (a lot within the drafter's 0.005 of a unit of full counts as received), left out of the body while hidden or empty, carried by each added book under its own rule, its hint naming the book; a day before the day ordered is said on the sheet and sent nowhere
 *   D   the body: byte for byte the old form's for the same inputs (a fixture of what Record's form posted, test/fixtures/log-purchase-old.json), plus expectedOn in the place after freight; one POST to the one route
 *       A cleared Freight, Paid now or Goods received now is sent as 0, a blank Units or Price is asked for by name, and a purchase the Desk refuses for a figure is not kept (D4 to D6)
 *   E   the kept entry: kept under saltMakerPending:/all/maker/inputs/purchase when the answer is lost and sent again byte for byte; an entry kept by the old form is drawn in the sheet with its card (Resend, Update and send, Discard) and
 *       sent from there, the card offering Resend and Discard (Update and send needs a sealed name or place, which a purchase never holds) and its words, and the banner's, saying so; Record's Entry draws and counts no card for a kept purchase and its other cards keep
 *       Update and send; a different Send is refused while one is kept and leaves no body of that tap behind, so the next Send, once the kept one is discarded, sends what the sheet then holds; the banner stands over Vendors and its Open and the Soon card open the sheet,
 *       the banner opening Needs you when a purchase and another kind are both kept; a send leaves the sheet holding only its answer; a booked twin is asked about in the sheet's words
 *   F   what the Desk's drafter makes of the sheet's bodies: nothing paid and nothing received is a purchase order, paid only is on the way, goods received is landed, and the foot of the sheet says which
 *   G   its reading is the trade reading's, the lot a unit against the book's cost now, a read that never holds Send
 *   H   the display audits: the act audit and the table of acts take the sheet, and every control of it is 44px by the system's own rule and nothing wider than the screen at 390, 1180, 1440 and 1920
 * WHERE THE BUILD DIFFERS FROM THE CANVAS (LogSheet in the canvas boards, System/Code/Artifacts/vendors-canvas):
 *   - The reading's foot says "0.25 under the book’s cost now. Cost from the latest purchase." where the canvas draws "3% under the book's cost now.": the trade reading the Desk's engine answers carries the difference in a unit
 *     (versusCogs) and where the cost came from and no percentage, and nothing outside the engine prices, so the sheet says the engine's own figure and works out no second one in the page. G1 holds the words.
 *   - The canvas draws no kept entry. The sheet draws Resend and Discard only, since Update and send reads an entry's sealed name or place
 *     afresh, a purchase holds none, and it could only answer that the entry cannot be sent (E3 and E3b hold it, E7 that Record's cards keep Update and send).
 * The page is the maker harness's with the vendors' readings (test/vendor-fixtures.mjs); every code and figure is invented. */
import { readFileSync } from "node:fs";
import { richOwnerPage, byAct, enter, tile, tileGroup, tileValue, answerSheets, actAudit, docActs, wakeForms, formSheetOpen } from "./maker-act.mjs";
import { world, ownerTrade } from "./maker-trades.mjs";
import { landingPage } from "../stmt/page.js";

const J = JSON.stringify;
const NOW = Date.parse("2026-12-05T04:00:00.000Z");
const frozen = (w) => { const Real = w.Date; w.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }; };
const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const OLD = JSON.parse(readFileSync(new URL("./fixtures/log-purchase-old.json", import.meta.url), "utf8"));
const KEY = "saltMakerPending:/all/maker/inputs/purchase", ROUTE = "/all/maker/inputs/purchase";
const READING = { direction: "purchase", product: "salt", qty: 50, goods: 380, cogs: { rate: 7.85, source: "the latest purchase", basis: null }, purchase: { perUnit: 7.6, versusCogs: -0.25 } };
/* Record's catalogue holds the vendors' codes beside the customers', as the Desk's would */
const catalogue = (j) => { j.catalog.parties.push("SP2-LUM", "SD5-NOR", "SA1-KOV"); return j; };
const open = async (pageWork, o = {}) => {
  const p = await richOwnerPage({ pageWork, before: frozen, retained: o.retained || [], bare: !!o.bare, inputsAnswer: catalogue, landing: o.landing,
    extra: (route, body) => {
      if (o.extra) { const r = o.extra(route, body); if (r !== undefined) return r; }
      if (route === "/all/maker/trade-reading") return { ok: true, reading: READING };
      return undefined;
    } });
  p.asked = []; answerSheets(p.w, p.asked, () => o.yes !== false);
  await p.work.quiet(); await p.work.quiet();
  return p;
};
const q2 = async (p) => { await p.work.quiet(); await p.work.quiet(); };
const toVendors = async (p) => { enter(p.d, "vendors", "vendors"); await q2(p); };
const sheet = (p) => p.d.getElementById("vSheet");
const sent = (p) => p.posts.filter((x) => x.route === ROUTE);
const fire = (p, c) => { c.dispatchEvent(new p.w.Event("input", { bubbles: true })); c.dispatchEvent(new p.w.Event("change", { bubbles: true })); };
const put = (p, root, act, v) => { const c = byAct(root, act); c.value = v; fire(p, c); return c; };
const press = async (p, el) => { el.click(); await q2(p); };
/* the sheet opened from a vendor row's pill */
const openRow = async (p, code) => { await toVendors(p); await press(p, byAct(p.d.getElementById("vlist"), "vend.log", code)); return sheet(p); };
const labels = (sh) => [...sh.querySelectorAll(".amb-sheet__body .amb-setting__name, .amb-sheet__body .amb-field__label")].filter((n) => { for (let e = n; e && e !== sh; e = e.parentElement) if (e.hidden) return false; return true; }).map(t);
/* the inputs of a stored set typed into the open sheet, as a person types them */
const fill = async (p, s) => {
  const sh = sheet(p);
  tile(sh, "Book", s.product); put(p, sh, "record.trade.date", s.date); put(p, sh, "record.trade.units", s.qty); put(p, sh, "record.trade.total", s.total);
  put(p, sh, "record.trade.delivery", s.freight); put(p, sh, "record.trade.cash", s.cash); put(p, sh, "record.trade.moved", s.moved); tile(sh, "Handover", s.handover);
  for (const x of s.extras || []) {
    const row = await addBook(p, sh); if (!row) continue;
    tile(row, "Book", x.product); put(p, row, "record.trade.extra-units", x.qty); put(p, row, "record.trade.extra-total", x.total); put(p, row, "record.trade.extra-cash", x.cash); put(p, row, "record.trade.extra-moved", x.moved);
    put(p, row, "record.trade.extra-expected", "");
  }
  /* the sheet prefills Expected; the old form had none, so the day is cleared as a person would, and the body is the old one */
  put(p, sh, "record.trade.expected", "");
  await p.work.quiet();
};
/* the sheet's Add a book pressed and the new row returned, null when the control is not there: a block whose own check has failed goes on to the checks after it, and the run ends with its totals, instead of stopping on a missing node */
const addBook = async (p, sh) => { const b = byAct(sh, "record.trade.add-book"); if (!b) return null; b.click(); await p.work.quiet(); return [...sh.querySelectorAll(".maker-extra-trade")].at(-1) || null; };
const strip = (b, ...drop) => { const c = JSON.parse(J(b)); delete c.at; for (const k of drop) delete c[k]; return c; };

export async function run({ ok, pageWork }) {
  /* a block that stops on an error (a click on a control its own failed check found missing, a node that is not there) says so as a failed check, and the run goes on to the blocks after it and ends with its totals;
     nothing is hidden by it: the error is the failed check's evidence, and a green run has none */
  const guarded = async (name, body) => { try { await body(); } catch (e) { ok(false, "block " + name + " stopped on an error: " + (e && e.stack)); } };
  /* ---- A: where it opens ---- */
  await guarded("A", async () => {
    const p = await open(pageWork), d = p.d;
    try {
      await toVendors(p);
      await press(p, byAct(d.getElementById("vlist"), "vend.log", "SD5-NOR"));
      const row = sheet(p);
      const read = (sh) => sh && [t(sh.querySelector(".amb-sheet__title")), t(sh.querySelector(".amb-setting__value")), sh.querySelector(".amb-setting__value").getAttribute("data-who"), !!sh.querySelector('[data-act="record.trade.party"]'), d.querySelectorAll("#vSheet").length];
      const fromRow = read(row);
      await press(p, byAct(d, "vend.sheet-close"));
      await press(p, byAct(d.getElementById("vlist"), "vend.open", "a:SP2-LUM"));
      const pageEl = d.querySelector("#vopen .ovendor");
      await press(p, byAct(pageEl, "vend.orders-log", "SP2-LUM")); const fromOrders = read(sheet(p));
      await press(p, byAct(d, "vend.sheet-close"));
      await press(p, byAct(pageEl.querySelector(".afoot"), "vend.log", "SP2-LUM")); const fromFoot = read(sheet(p));
      ok(J(fromRow) === J(["Log a purchase", "SD5-NOR", "SD5-NOR", false, 1]) && J(fromOrders) === J(["Log a purchase", "SP2-LUM", "SP2-LUM", false, 1]) && J(fromFoot) === J(["Log a purchase", "SP2-LUM", "SP2-LUM", false, 1])
        && !d.getElementById("oVendors").hidden && !d.getElementById("oRecord"),
      "A1 the sheet opens from a vendor row's pill, from the Orders group and from the page's foot, each with that vendor filled in and fixed (no field to choose one), one sheet at a time, over the Vendors place: " + J([fromRow, fromOrders, fromFoot]));
      await press(p, byAct(d, "vend.sheet-close"));
      ok(!d.getElementById("vSheet"), "A1b Close takes the sheet away");
      /* Record is retired, and Change a row (its sale-or-purchase form) is only for a row: its pill opens no sheet, sends nothing and says to choose a row, since a new purchase is this sheet and opens from a vendor's row */
      await wakeForms(d, p.work);
      const form = d.querySelector('#makerInputs section.maker-input[data-form="sale-or-purchase"]'), who = byAct(form, "record.trade.party"), pill = byAct(form, "record.trade.send");
      const fields = ["record.trade.book", "record.trade.date", "record.trade.units", "record.trade.total", "record.trade.delivery", "record.trade.handover", "record.trade.moved", "record.trade.cash"]
        .map((a) => { const c = byAct(form, a); const w = c.closest(".amb-field") || c.closest("fieldset") || c; return !!c && w.hidden; });
      who.value = "SP2-LUM"; await press(p, pill);
      const none = [!!sheet(p), t(form.querySelector(":scope > p[role=status]"))];
      ok(t(pill) === "Record the change" && J(none) === J([false, "Choose a row to change first."]) && p.posts.filter((x) => /\/inputs\/(purchase|sale)$/.test(x.route)).length === 0,
        "A2 the Change a row form's pill (its act kept) opens no sheet for a vendor typed under Who and sends nothing: it says to choose a row first: " + J([t(pill), none]));
      ok(fields.every(Boolean) && !byAct(form, "record.trade.add-book") && !form.querySelector(".maker-extra-trade") && !form.querySelector(".maker-reading:not([hidden])"),
        "A3 the Change a row form draws none of a new purchase's fields and holds no Add a book: " + J(fields));
      /* with a row open to change, the fields stand again and the pill is the change's */
      const pick = byAct(form, "record.trade.edit"); pick.value = "row-1"; fire(p, pick); await q2(p);
      const shown = ["record.trade.units", "record.trade.total", "record.trade.cash"].map((a) => { const c = byAct(form, a); return !(c.closest(".amb-field") || c).hidden; });
      ok(shown.every(Boolean) && t(pill) === "Record the change", "A4 a row chosen under Row brings the fields back and the pill is Record the change: " + J([shown, t(pill)]));
    } finally { p.w.close(); }
  });

  /* ---- B: the fields ---- */
  await guarded("B", async () => {
    const p = await open(pageWork), d = p.d;
    try {
      const sh = await openRow(p, "SP2-LUM"), A = (a, k) => byAct(sh, a, k);
      ok(J(labels(sh)) === J(["Vendor", "Book", "Units", "Price", "Freight", "Paid now", "Goods received now", "Handover", "Ordered on", "Expected"]),
        "B1 the fields stand in the canvas's order, in his words: Vendor, Book, Units, Price, Freight, Paid now, Goods received now, Handover, Ordered on, Expected: " + J(labels(sh)));
      const acts = [["record.trade.book", "salt"], ["record.trade.units"], ["record.trade.total"], ["record.trade.delivery"], ["record.trade.cash"], ["record.trade.moved"], ["record.trade.handover", "none"], ["record.trade.date"], ["record.trade.expected"], ["record.trade.add-book"], ["record.trade.send"]];
      const seq = acts.map(([a, k]) => A(a, k));
      ok(seq.every((x, i) => !!x && (i === 0 || (seq[i - 1].compareDocumentPosition(x) & 4) === 4)), "B2 each control keeps the act it had on Record (book, units, price, freight, paid now, goods received now, handover, date) and the new one is record.trade.expected, in the order they stand: " + J(acts.map(([a]) => a)));
      const money = ["record.trade.total", "record.trade.delivery", "record.trade.cash"].map((a) => A(a)), wheels = ["record.trade.units", "record.trade.moved"].map((a) => A(a));
      ok(money.every((c) => c.tagName === "INPUT" && c.type === "number" && c.classList.contains("amb-input") && !c.hasAttribute("data-amb-values") && !c.closest(".amb-stepper"))
        && wheels.every((c) => c.parentElement.classList.contains("amb-stepper") && /^(0 )?0\.25 /.test(c.getAttribute("data-amb-values")) && c.step === "any"),
      "B3 the money fields are plain inputs, as the sale's are, and units and goods received now the stepper over values");
      const start = [tileValue(sh, "Book"), A("record.trade.units").value, A("record.trade.total").value, A("record.trade.delivery").value, A("record.trade.cash").value, A("record.trade.moved").value, tileValue(sh, "Handover"), A("record.trade.date").value, A("record.trade.expected").value];
      ok(J(start) === J(["salt", "1", "", "0", "0", "0", "", "2026-12-05", ""]) && t(sh.querySelector(".amb-sheet__foot > p:last-child")) === "Nothing paid and nothing received: it books as on order, and waits under Approve.",
        "B4 it starts on the first book, one unit, the price empty, freight and paid now at nought, nothing received, no handover, ordered today (Kuala Lumpur) and no expected day, since no lot was ordered ahead (Wave 1 W1-A prefills only a measured lead): " + J(start));
      const discard = A("record.trade.send.cancel-retained");
      ok(t(A("record.trade.send")) === "Send" && A("record.trade.send").classList.contains("amb-pill--block") && !!A("record.trade.send").closest(".amb-sheet__foot") && !!discard && discard.hidden && discard.parentElement === A("record.trade.send").parentElement,
        "B5 Send is the block pill in the sheet's foot, with its Discard beside it hidden until something is kept");
    } finally { p.w.close(); }
  });

  /* ---- C: Expected ---- */
  /* a purchase typed into a fresh sheet and sent: its body */
  const buy = async (p, code, steps) => {
    const sh = await openRow(p, code); put(p, sh, "record.trade.total", "100"); if (steps) await steps(sh);
    const before = sent(p).length; byAct(sheet(p) || sh, "record.trade.send").click(); await q2(p);
    return sent(p).length === before + 1 ? sent(p).at(-1).body : null;
  };
  await guarded("C", async () => {
    const p = await open(pageWork);
    try {
      const sh = await openRow(p, "SP2-LUM"), A = (a, k) => byAct(sh, a, k), due = () => A("record.trade.expected").closest(".amb-field"), seen = [];
      const note = () => t(due().querySelector(".amb-field__hint"));
      seen.push(["1 of 0", !due().hidden]);
      put(p, sh, "record.trade.units", "5"); put(p, sh, "record.trade.moved", "5"); seen.push(["5 of 5", !due().hidden]);
      put(p, sh, "record.trade.moved", "2"); seen.push(["2 of 5", !due().hidden]);
      put(p, sh, "record.trade.units", "2"); seen.push(["2 of 2", !due().hidden]);
      put(p, sh, "record.trade.units", "3"); seen.push(["2 of 3", !due().hidden]);
      ok(J(seen) === J([["1 of 0", true], ["5 of 5", false], ["2 of 5", true], ["2 of 2", false], ["2 of 3", true]]),
        "C1 Expected is shown while goods received now is less than the units and gone once the lot is wholly received, so a landed lot is never given a day ahead of it: " + J(seen));
      const first = note(); tile(sh, "Book", "oil");
      ok(first === "No lot ordered ahead yet. Sets salt’s restock date on the Counter." && note() === "No lot ordered ahead yet. Sets oil’s restock date on the Counter.",
        "C2 its hint names the book whose restock date it sets, and follows the book chosen: " + J([first, note()]));
      /* the drafter's own tolerance (src/drafter.js deliveredInFull: moved >= units - 0.005): a lot within it of full is wholly received there, so a day typed for it would be refused and the entry kept; the sheet hides Expected at the same line, for the first book and an added one */
      put(p, sh, "record.trade.units", "10"); put(p, sh, "record.trade.moved", "9.994"); const under = !due().hidden;
      put(p, sh, "record.trade.moved", "9.996"); const within = !due().hidden;
      const xrow = await addBook(p, sh), xdue = () => byAct(xrow, "record.trade.extra-expected").closest(".amb-field");
      let xUnder = null, xWithin = null;
      if (xrow) { put(p, xrow, "record.trade.extra-units", "10"); put(p, xrow, "record.trade.extra-moved", "9.994"); xUnder = !xdue().hidden; put(p, xrow, "record.trade.extra-moved", "9.996"); xWithin = !xdue().hidden; }
      ok(J([under, within, xUnder, xWithin]) === J([true, false, true, false]),
        "C2b Expected is hidden within 0.005 of a unit of full, the drafter's own line, and shown just outside it, for the first book and an added one: 9.994 of 10 shown, 9.996 of 10 hidden: " + J([under, within, xUnder, xWithin]));
    } finally { p.w.close(); }
    const p2 = await open(pageWork);
    try {
      const shown = await buy(p2, "SP2-LUM", (sh) => { put(p2, sh, "record.trade.units", "5"); put(p2, sh, "record.trade.moved", "2"); put(p2, sh, "record.trade.expected", "2026-12-12"); });
      const empty = await buy(p2, "SP2-LUM", (sh) => { put(p2, sh, "record.trade.units", "5"); put(p2, sh, "record.trade.moved", "2"); put(p2, sh, "record.trade.expected", ""); });
      const hidden = await buy(p2, "SP2-LUM", (sh) => { put(p2, sh, "record.trade.units", "5"); put(p2, sh, "record.trade.moved", "2"); put(p2, sh, "record.trade.expected", "2026-12-12"); put(p2, sh, "record.trade.moved", "5"); });
      ok(shown && shown.expectedOn === "2026-12-12" && empty && !Object.hasOwn(empty, "expectedOn") && hidden && !Object.hasOwn(hidden, "expectedOn") && hidden.movedUnits === 5,
        "C3 the body carries expectedOn when the day is typed and the lot is not wholly received, and leaves it out when it is cleared and when it was typed and then hidden by the goods received: " + J([shown && shown.expectedOn, empty && Object.keys(empty), hidden && Object.keys(hidden)]));
      const nearFull = await buy(p2, "SP2-LUM", (sh) => { put(p2, sh, "record.trade.units", "10"); put(p2, sh, "record.trade.moved", "9.996"); put(p2, sh, "record.trade.expected", "2026-12-12"); });
      const notFull = await buy(p2, "SP2-LUM", (sh) => { put(p2, sh, "record.trade.units", "10"); put(p2, sh, "record.trade.moved", "9.994"); put(p2, sh, "record.trade.expected", "2026-12-12"); });
      ok(nearFull && !Object.hasOwn(nearFull, "expectedOn") && nearFull.movedUnits === 9.996 && notFull && notFull.expectedOn === "2026-12-12" && notFull.movedUnits === 9.994,
        "C3b a day typed for a lot within the drafter's 0.005 of a unit of full (9.996 of 10) is left out of the body, as it would be refused, and one just outside it (9.994 of 10) is sent: " + J([nearFull && nearFull.expectedOn, notFull && notFull.expectedOn]));
      const withBooks = await buy(p2, "SP2-LUM", async (sh) => {
        put(p2, sh, "record.trade.units", "5"); put(p2, sh, "record.trade.moved", "2"); put(p2, sh, "record.trade.expected", "2026-12-12");
        const row = await addBook(p2, sh); if (!row) return;
        const xd = () => byAct(row, "record.trade.extra-expected").closest(".amb-field");
        put(p2, row, "record.trade.extra-units", "4"); put(p2, row, "record.trade.extra-total", "40"); put(p2, row, "record.trade.extra-moved", "1"); put(p2, row, "record.trade.extra-expected", "2026-12-20");
        sh.setAttribute("data-xd", J([!xd().hidden]));
        put(p2, row, "record.trade.extra-moved", "4"); sh.setAttribute("data-xd", sh.getAttribute("data-xd") + J([!xd().hidden]));
        put(p2, row, "record.trade.extra-moved", "1");
      });
      const whole = await buy(p2, "SP2-LUM", async (sh) => {
        put(p2, sh, "record.trade.units", "5"); put(p2, sh, "record.trade.moved", "2"); put(p2, sh, "record.trade.expected", "");
        const row = await addBook(p2, sh); if (!row) return;
        put(p2, row, "record.trade.extra-units", "4"); put(p2, row, "record.trade.extra-total", "40"); put(p2, row, "record.trade.extra-expected", "2026-12-20"); put(p2, row, "record.trade.extra-moved", "4");
      });
      ok(withBooks && withBooks.expectedOn === "2026-12-12" && withBooks.extras && withBooks.extras.length === 1 && withBooks.extras[0].expectedOn === "2026-12-20"
        && J(Object.keys(withBooks.extras[0])) === J(["product", "qty", "total", "cash", "movedUnits", "expectedOn"]) && whole && whole.extras && !Object.hasOwn(whole.extras[0], "expectedOn") && !Object.hasOwn(whole, "expectedOn"),
      "C4 an added book carries Expected too, on its own rule: its own day goes in its own row of the body (the first book's stays the first's), after its goods received, and not while it is wholly received: " + J([withBooks && withBooks.extras, whole && whole.extras]));
      const refusedAt = sent(p2).length, soon = await buy(p2, "SP2-LUM", (sh) => { put(p2, sh, "record.trade.date", "2026-12-05"); put(p2, sh, "record.trade.units", "5"); put(p2, sh, "record.trade.expected", "2026-12-04"); });
      const said = t(sheet(p2).querySelector('.amb-sheet__foot [role="status"]')), keptAfter = p2.w.localStorage.getItem(KEY), postedAfter = sent(p2).length;
      const same = await buy(p2, "SP2-LUM", (sh) => { put(p2, sh, "record.trade.date", "2026-12-05"); put(p2, sh, "record.trade.units", "5"); put(p2, sh, "record.trade.expected", "2026-12-05"); });
      const viaBook = await buy(p2, "SP2-LUM", async (sh) => {
        put(p2, sh, "record.trade.date", "2026-12-05"); put(p2, sh, "record.trade.units", "5"); put(p2, sh, "record.trade.expected", "2026-12-12");
        const row = await addBook(p2, sh); if (!row) return;
        put(p2, row, "record.trade.extra-total", "40"); put(p2, row, "record.trade.extra-expected", "2026-12-01");
      });
      ok(soon === null && postedAfter === refusedAt && /^Expected is before the day ordered\./.test(said) && keptAfter === null && !!same && same.expectedOn === "2026-12-05" && viaBook === null,
        "C5 an expected day before the day ordered, the first book's or an added book's, is said on the sheet and sent nowhere, and kept nowhere, while the same day is sent: " + J([soon, said, same && same.expectedOn, viaBook]));
    } finally { p2.w.close(); }
  });

  /* ---- D: the body, against the old form's ---- */
  await guarded("D", async () => {
    const mismatch = [], counts = [], pages = [];
    /* the old form sent a cleared Freight, Paid now or Goods received as null, which the Desk refused; blank means 0 since his word of 31 Dec 2026, so the sheet sends 0 there and the rest as the old form did */
    const nought = (b) => { const c = JSON.parse(J(b)); for (const x of [c, ...(c.extras || [])]) for (const k of ["cash", "movedUnits", "freight"]) if (x[k] === null) x[k] = 0; return c; };
    for (const s of OLD.sets) {
      const p = await open(pageWork);
      try {
        await openRow(p, "SP2-LUM"); await fill(p, s.inputs);
        byAct(sheet(p), "record.trade.send").click(); await q2(p);
        const posted = sent(p); counts.push(posted.length);
        if (!posted.length || J(strip(posted.at(-1).body)) !== J(strip(nought(s.body)))) mismatch.push([s.inputs.name, posted.length && strip(posted.at(-1).body), strip(nought(s.body))]);
      } finally { p.w.close(); }
    }
    ok(OLD.sets.length === 6 && mismatch.length === 0 && counts.every((n) => n === 1),
      "D1 for the same inputs the sheet posts the body Record's form posted, key for key and value for value (stamp apart, and a cleared Freight, Paid now or Goods received now 0): six inputs, an order, paid only, goods received, part received, cleared figures and two books: " + J(mismatch.length ? mismatch : counts));
    const p = await open(pageWork);
    try {
      const s = OLD.sets[5], old = s.body;
      await openRow(p, "SP2-LUM"); await fill(p, s.inputs);
      put(p, sheet(p), "record.trade.expected", "2026-12-12"); put(p, sheet(p).querySelector(".maker-extra-trade"), "record.trade.extra-expected", "2026-12-20");
      byAct(sheet(p), "record.trade.send").click(); await q2(p);
      const b = (sent(p).at(-1) || {}).body || { extras: [{}] }, keys = (o) => Object.keys(o), after = (arr, key, add) => { const c = arr.slice(); c.splice(c.indexOf(key) + 1, 0, add); return c; };
      /* the extra's own day: the second extra book is wholly received in this set (2 of 2), so its day is not sent; the first book is not received */
      ok(J(keys(b)) === J(after(keys(old), "freight", "expectedOn")) && J(strip(b, "expectedOn")) === J(strip(old)) && b.expectedOn === "2026-12-12" && !Object.hasOwn(b.extras[0], "expectedOn"),
        "D2 plus expectedOn the body is the old form's, the key standing right after freight and before the extra books, and an extra book wholly received sends none: " + J(keys(b)));
      const posts = p.posts.filter((x) => /^\/all\/maker\/inputs\//.test(x.route));
      ok(posts.length === 1 && posts[0].route === ROUTE, "D3 one send is one POST, to the one route /all/maker/inputs/purchase: " + J(posts.map((x) => x.route)));
    } finally { p.w.close(); }
  });

  /* ---- D4: blank means 0, but for the units and the price ---- */
  await guarded("D4", async () => {
    const says = (p) => t(sheet(p).querySelector('.amb-sheet__foot [role="status"]'));
    const p = await open(pageWork);
    try {
      await openRow(p, "SP2-LUM"); await fill(p, { ...OLD.sets[5].inputs });
      const sh = sheet(p), row = sh.querySelector(".maker-extra-trade");
      for (const a of ["record.trade.delivery", "record.trade.cash", "record.trade.moved"]) put(p, sh, a, "");
      for (const a of ["record.trade.extra-cash", "record.trade.extra-moved"]) put(p, row, a, "");
      byAct(sh, "record.trade.send").click(); await q2(p);
      const b = (sent(p)[0] || {}).body || { extras: [{}] }, x = (b.extras || [{}])[0];
      ok(sent(p).length === 1 && J([b.freight, b.cash, b.movedUnits, x.cash, x.movedUnits]) === J([0, 0, 0, 0, 0]),
        "D4 Freight, Paid now and Goods received now left blank are sent as 0, an added book's too: " + J([sent(p).length, b.freight, b.cash, b.movedUnits, x.cash, x.movedUnits]));
    } finally { p.w.close(); }
    const p2 = await open(pageWork);
    try {
      await openRow(p2, "SP2-LUM"); await fill(p2, OLD.sets[5].inputs);
      const said = [], sh = sheet(p2), row = sh.querySelector(".maker-extra-trade"), go = async () => { byAct(sheet(p2), "record.trade.send").click(); await q2(p2); said.push(says(p2)); };
      const was = (r, a) => byAct(r, a).value;
      for (const [r, a] of [[sh, "record.trade.units"], [sh, "record.trade.total"], [row, "record.trade.extra-units"], [row, "record.trade.extra-total"]]) {
        const old = was(r, a); put(p2, r, a, ""); await go(); put(p2, r, a, old);
      }
      ok(J(said) === J(["Type the units.", "Type the price. For a free lot, type 0.", "Another book: type the units.", "Another book: type the price. For a free lot, type 0."]) && sent(p2).length === 0 && p2.w.localStorage.getItem(KEY) === null,
        "D5 blank units and a blank price are asked for by name, an added book's too, with nothing sent and nothing kept: " + J([said, sent(p2).length]));
      put(p2, sh, "record.trade.total", "0"); await go();
      ok(sent(p2).length === 1 && sent(p2)[0].body.total === 0, "D5b a price of 0 typed in is sent, a free lot: " + J(sent(p2).map((s) => s.body.total)));
    } finally { p2.w.close(); }
    /* a purchase the Desk refuses for what it holds (400) booked nothing and never will as it stands: it is not kept, so the figure put right is what the next Send sends */
    const p3 = await open(pageWork, { extra: (route, body) => (route !== ROUTE ? undefined : body && body.freight < 0 ? { refuse: "Freight must be a finite, non-negative number.", status: 400 } : { ok: true }) });
    try {
      await openRow(p3, "SP2-LUM"); await fill(p3, OLD.sets[0].inputs);
      put(p3, sheet(p3), "record.trade.delivery", "-5"); byAct(sheet(p3), "record.trade.send").click(); await q2(p3);
      const after = [says(p3), p3.w.localStorage.getItem(KEY), byAct(sheet(p3), "record.trade.send.cancel-retained").hidden];
      put(p3, sheet(p3), "record.trade.delivery", "5"); byAct(sheet(p3), "record.trade.send").click(); await q2(p3);
      ok(/^Freight cannot be negative[.]/.test(after[0]) && J(after.slice(1)) === J([null, true]) && J(sent(p3).map((s) => s.body.freight)) === J([-5, 5]) && p3.w.localStorage.getItem(KEY) === null,
        "D6 a purchase the Desk refuses for a figure is said in the sheet's words and not kept half sent, so once the figure is put right Send sends the new one: " + J([after, sent(p3).map((s) => s.body.freight)]));
    } finally { p3.w.close(); }
  });

  /* ---- E: the kept entry ---- */
  await guarded("E", async () => {
    const p = await open(pageWork);
    try {
      await openRow(p, "SP2-LUM"); await fill(p, OLD.sets[0].inputs);
      const sh = sheet(p); p.fail.add(ROUTE);
      byAct(sh, "record.trade.send").click(); await q2(p);
      const kept = p.w.localStorage.getItem(KEY), rec = kept && JSON.parse(kept), first = sent(p).at(-1) && sent(p).at(-1).body;
      const discard = byAct(sh, "record.trade.send.cancel-retained"), said = t(sh.querySelector('.amb-sheet__foot [role="status"]')), discardShown = !discard.hidden;
      p.fail.delete(ROUTE);
      byAct(sh, "record.trade.send").click(); await q2(p);
      ok(!!rec && rec.path === ROUTE && J(rec.body) === J(first) && J(Object.keys(rec)) === J(["path", "body"]) && discardShown && /Not sent/.test(said),
        "E1 when the answer is lost the entry is kept on the phone under saltMakerPending:/all/maker/inputs/purchase, as {path, body} with the body sent, and its Discard shows beside Send: " + J([kept && Object.keys(rec), said, discardShown]));
      const gone = (sh) => !sh.querySelector('[data-act="record.trade.total"]') && sh.querySelector(".amb-sheet__foot").hidden && /Sent\. It waits under Approve\./.test(t(sh.querySelector(".amb-sheet__body")));
      ok(sent(p).length === 2 && J(sent(p)[1].body) === J(first) && p.w.localStorage.getItem(KEY) === null && gone(sheet(p)),
        "E2 Send again posts the kept body byte for byte, with its stamp, the key goes once the Desk confirms it, and the sheet is left holding only its answer, no form to send it a second time: " + J([sent(p).length, p.w.localStorage.getItem(KEY), gone(sheet(p))]));
    } finally { p.w.close(); }
    /* a send the Desk confirms at once leaves the same state, and the vendors are read again, since a lot sent waits under Approve and the vendor's page counts it as waiting */
    const pq = await open(pageWork);
    try {
      await openRow(pq, "SP2-LUM"); await fill(pq, OLD.sets[0].inputs);
      const lists = () => pq.reads.filter((r) => r === "/all/maker/vendors").length, before = lists();
      byAct(sheet(pq), "record.trade.send").click(); await q2(pq);
      const shq = sheet(pq), answer = t(shq.querySelector(".amb-sheet__body"));
      ok(sent(pq).length === 1 && /^Sent\. It waits under Approve\.$/.test(answer) && !shq.querySelector('[data-act="record.trade.total"]') && shq.querySelector(".amb-sheet__foot").hidden && lists() === before + 1 && pq.w.localStorage.getItem(KEY) === null,
        "E2b a send the Desk confirms at once leaves the sheet holding only its answer, its foot gone, and reads the vendors again: " + J([answer, lists() - before, !!shq.querySelector(".amb-sheet__foot").hidden]));
    } finally { pq.w.close(); }
    /* a purchase the Desk holds a twin of: the sheet asks, in its own words, whether to log it again; yes sends it once more with the twin's stamp, no sends nothing and keeps nothing */
    for (const yes of [true, false]) {
      const pt = await open(pageWork, { yes, extra: (route, body) => (route === ROUTE ? (body && body.second ? { ok: true } : { refuse: "A purchase like this is already waiting.", detail: { twin: { second: "p070", index: 0 } } }) : undefined) });
      try {
                await openRow(pt, "SP2-LUM"); await fill(pt, OLD.sets[0].inputs);
        byAct(sheet(pt), "record.trade.send").click(); await q2(pt); await q2(pt);
        const posts = sent(pt), ask = pt.asked.at(-1) || "", shown = t(sheet(pt));
        if (yes) ok(posts.length === 2 && !Object.hasOwn(posts[0].body, "second") && posts[1].body.second === "p070" && strip(posts[1].body, "second").product === "salt" && /^Log this purchase again\?/.test(ask) && /Log it again as a separate purchase\?/.test(ask)
          && /Sent\. It waits under Approve\./.test(shown) && pt.w.localStorage.getItem(KEY) === null,
        "E10 a purchase the Desk already holds is asked about in the sheet's words (Log this purchase again?), and said yes to it is sent once more carrying the twin's stamp as second, and is done: " + J([posts.length, posts[1] && posts[1].body.second, ask.slice(0, 80)]));
        else ok(posts.length === 1 && /^Log this purchase again\?/.test(ask) && pt.w.localStorage.getItem(KEY) === null && !!sheet(pt).querySelector('[data-act="record.trade.total"]') && /already waiting/.test(t(sheet(pt).querySelector('.amb-sheet__foot [role="status"]'))),
          "E11 said no to the twin question nothing more is sent and nothing is kept on the phone, the form stands and the Desk's words are under Send: " + J([posts.length, pt.w.localStorage.getItem(KEY), t(sheet(pt).querySelector('.amb-sheet__foot [role="status"]'))]));
      } finally { pt.w.close(); }
    }
    /* an entry kept by the old form, exactly as it kept it */
    const keptBody = JSON.parse(OLD.kept.text).body;
    const p2 = await open(pageWork, { bare: true, retained: [[OLD.kept.key, OLD.kept.text]] });
    try {
      const bar = p2.d.getElementById("unsentBar"), card0 = bar.querySelector(".amb-notice");
      await press(p2, bar.querySelector('[data-act="unsent.open"]'));
      const sh = sheet(p2), card = sh && sh.querySelector('section.maker-input.unsent[data-key="purchase"]');
      /* a purchase holds no sealed name or place, so Update and send (which reads one afresh and could only say the entry cannot be sent) is not drawn on its card; null stands where it would be */
      const ways = card && ["record.retained.retry", "record.retained.review", "record.retained.cancel"].map((a) => (byAct(card, a) ? t(byAct(card, a)) : null));
      ok(!!card0 && /^1 unsent entry/.test(t(card0)) && !!sh && t(sh.querySelector(".amb-setting__value")) === "SP2-LUM" && J(ways) === J(["Resend", null, "Discard"])
        && !!card && /^A purchase you sent on .* was not confirmed\./.test(t(card.querySelector(".unsent-open .msg"))) && t(sh.querySelector(".unsent-head")) === "Unsent",
      "E3 an entry kept by Record's form is shown by the banner, and its Open draws the sheet for its vendor with its card above the form, Resend and Discard (no Update and send, which a purchase has nothing to feed): " + J([t(card0), ways]));
      const open3 = card && card.querySelector(".unsent-open");
      ok(!!card0 && !!open3 && / Send it again, or discard it\.$/.test(t(open3.querySelector(".msg"))) && !/update/i.test(t(open3)) && /Open it to send it again or discard it\./.test(t(card0)) && !/update/i.test(t(card0)),
        "E3b with no Update and send to offer, the kept purchase's card says send it again or discard it, and the banner says open it to send it again or discard it, neither speaking of updating: " + J([open3 && t(open3), t(card0)]));
      const retry = card && byAct(card, "record.retained.retry"); if (retry) { retry.click(); await q2(p2); }
      ok(sent(p2).length === 1 && J(sent(p2)[0].body) === J(keptBody) && p2.w.localStorage.getItem(KEY) === null && !(sheet(p2) || p2.d).querySelector(".unsent") && p2.d.getElementById("unsentBar").hidden,
        "E4 Resend sends the entry the old form kept, its body and stamp untouched, and clears it, its card and the banner: " + J([sent(p2).length, p2.w.localStorage.getItem(KEY)]));
    } finally { p2.w.close(); }
    const p3 = await open(pageWork, { bare: true, retained: [[OLD.kept.key, OLD.kept.text]] });
    try {
      await press(p3, p3.d.getElementById("unsentBar").querySelector('[data-act="unsent.open"]'));
      const gone5 = sheet(p3) && byAct(sheet(p3), "record.retained.cancel"); if (gone5) { gone5.click(); await q2(p3); }
      ok(p3.w.localStorage.getItem(KEY) === null && !(sheet(p3) || p3.d).querySelector(".unsent") && sent(p3).length === 0 && p3.d.getElementById("unsentBar").hidden,
        "E5 Discard on the card clears the entry kept by the old form and sends nothing: " + J(sent(p3).length));
    } finally { p3.w.close(); }
    const p4 = await open(pageWork, { bare: true, retained: [[OLD.kept.key, OLD.kept.text]] });
    try {
      await openRow(p4, "SP2-LUM"); await fill(p4, OLD.sets[1].inputs);
      byAct(sheet(p4), "record.trade.send").click(); await q2(p4);
      ok(sent(p4).length === 0 && /half sent/.test(t(sheet(p4).querySelector('.amb-sheet__foot [role="status"]'))) && p4.w.localStorage.getItem(KEY) === OLD.kept.text,
        "E6 a different purchase is not sent while one is kept: nothing posts, the sheet says it is half sent, and the kept entry stays as it was: " + t(sheet(p4).querySelector('.amb-sheet__foot [role="status"]')));
    } finally { p4.w.close(); }
    /* E6b is held twice over (the refusal drops the tap's body, and the next tap drops one whose entry is gone), so no one break turns it red */
    /* the half-sent refusal leaves nothing of that tap in the button: with the kept entry discarded, the next Send sends what the sheet holds then, not the body the refused tap built */
    const p6 = await open(pageWork, { bare: true, retained: [[OLD.kept.key, OLD.kept.text]] });
    try {
      await openRow(p6, "SP2-LUM"); await fill(p6, OLD.sets[1].inputs);
      byAct(sheet(p6), "record.trade.send").click(); await q2(p6);
      const refused = [sent(p6).length, /half sent/.test(t(sheet(p6).querySelector('.amb-sheet__foot [role="status"]')))];
      put(p6, sheet(p6), "record.trade.units", "7");
      const drop6 = byAct(sheet(p6), "record.retained.cancel"); if (drop6) { drop6.click(); await q2(p6); }
      const again = byAct(sheet(p6), "record.trade.send"); if (again) { again.click(); await q2(p6); }
      const body6 = (sent(p6)[0] || {}).body || {};
      ok(J(refused) === J([0, true]) && sent(p6).length === 1 && body6.qty === 7 && body6.product === "oil" && p6.w.localStorage.getItem(KEY) === null,
        "E6b a send refused as half sent leaves no body behind: after the kept entry is discarded and the units changed, Send posts the sheet's own figures (7 units, not the 12.5 of the refused tap), once: " + J([refused, sent(p6).map((x) => x.body.qty)]));
    } finally { p6.w.close(); }
    /* Record's Entry, the banner over Vendors and the Soon card on Needs you */
    const p5 = await open(pageWork, { retained: [[OLD.kept.key, OLD.kept.text]] });
    try {
      /* Record is retired; a kept loan is drawn above its own form, in the forms' sheet, which the card's Open opens, and a kept purchase is drawn in no form of it */
      await wakeForms(p5.d, p5.work);
      const cards = [...p5.d.querySelectorAll("#makerInputs section.maker-input.unsent")].map((c) => c.getAttribute("data-key"));
      const loanWays = ["record.retained.retry", "record.retained.review", "record.retained.cancel"].map((a) => !!byAct(p5.d.querySelector('#makerInputs section.maker-input.unsent[data-key="loan"]') || p5.d, a));
      ok(cards.length > 0 && !cards.includes("purchase") && cards.includes("loan") && J(loanWays) === J([true, true, true]),
        "E7 the forms' sheet draws no card for a kept purchase (it stands in its own sheet), while another kept entry (a loan) is drawn there, with Resend, Update and send and Discard as it was: " + J([cards, loanWays]));
      await toVendors(p5);
      const bar = p5.d.getElementById("unsentBar");
      ok(!bar.hidden && bar.parentElement === p5.d.getElementById("oVendors") && /unsent entr/.test(t(bar)),
        "E8 the banner stands over the Vendors place, under its head, as it does over every other place: " + J([bar.hidden, bar.parentElement && bar.parentElement.id]));
      /* a purchase and a loan are both kept: the banner's Open, taken to the oldest's home, would hide the other, so it opens Needs you, where each has its card (a purchase kept alone opens its sheet: E3) */
      await press(p5, bar.querySelector('[data-act="unsent.open"]'));
      const here = [!p5.d.getElementById("mHome").hidden, p5.d.getElementById("oVendors").hidden, !formSheetOpen(p5.d), !!sheet(p5)];
      const both = [ROUTE, "/all/maker/inputs/loan"].map((r) => !!byAct(p5.d, "need.unsent", "u:" + r));
      ok(J(here) === J([true, true, true, false]) && J(both) === J([true, true]),
        "E8b with a purchase and a loan both kept, the banner's Open goes to Needs you, no sheet and no form, where the purchase and the loan each have their card: " + J([here, both]));
      enter(p5.d, "needs"); await q2(p5);
      const soon = byAct(p5.d, "need.unsent", "u:" + ROUTE);
      await press(p5, soon);
      ok(!!soon && !!sheet(p5) && t(sheet(p5).querySelector(".amb-setting__value")) === "SP2-LUM" && !!sheet(p5).querySelector('.unsent[data-key="purchase"]'),
        "E9 the Soon card on Needs you opens the sheet for the kept purchase's vendor, its card above the form: " + J([!!soon, !!sheet(p5)]));
    } finally { p5.w.close(); }
  });

  /* ---- F: what the Desk's drafter makes of the sheet's bodies ---- */
  await guarded("F", async () => {
    const rows = [];
    for (const [name, paid, got] of [["order", "0", "0"], ["on the way", "100", "0"], ["landed", "130", "1"]]) {
      const wd = world(), page = await ownerTrade(wd, pageWork);
      try {
        [...page.sheet.querySelectorAll("button")].find((b) => b.textContent === "Remove this book").click(); await page.work.quiet();
        page.sheetChange("Paid now", paid); page.sheetChange("Goods received now", got);
        const hint = t(page.sheet.querySelector(".amb-sheet__foot > p:last-child"));
        await page.send();
        const body = page.sent.filter((s) => s.path === ROUTE).at(-1);
        const row = wd.drafts().filter((r) => r.collection === "purchases").map((r) => r.row);
        rows.push([name, hint, body && [body.body.cash, body.body.movedUnits], row]);
      } finally { page.dom.window.close(); wd.sqlite.close(); }
    }
    const [order, way, landed] = rows.map((r) => r[3][0] || {});
    ok(J(rows.map((r) => r[2])) === J([[0, 0], [100, 0], [130, 1]]) && rows.every((r) => r[3].length === 1)
      && order.pending === true && order.cash === 0 && order.receivedQty === undefined && !order.inTransit
      && way.cash === 100 && way.receivedQty === 0 && way.inTransit === true && !way.pending
      && landed.receivedQty === 1 && landed.receivedOn === "2099-10-05" && !landed.pending && !landed.inTransit,
    "F1 through the real bridge, Worker and drafter, a purchase with nothing paid and nothing received is a purchase order (pending), one only paid is on the way (in transit, nothing received) and one with goods received is landed (its units and its day received), the body's cash and movedUnits read off the row: " + J(rows.map((r) => [r[0], r[2], r[3][0]])));
    ok(J(rows.map((r) => r[1])) === J(["Nothing paid and nothing received: it books as on order, and waits under Approve.", "Paid and nothing received: it books as on the way, and waits under Approve.", "Goods received: it books as landed, and waits under Approve."]),
      "F2 the foot of the sheet says which of the three it will book, as the fields stand: " + J(rows.map((r) => r[1])));
  });

  /* ---- G: the reading ---- */
  await guarded("G", async () => {
    const p = await open(pageWork);
    try {
      const sh = await openRow(p, "SP2-LUM"), reads = () => p.posts.filter((x) => x.route === "/all/maker/trade-reading"), rd = () => sh.querySelector(".lp-reading");
      const before = [rd().hidden, reads().length];
      put(p, sh, "record.trade.units", "50"); put(p, sh, "record.trade.total", "380"); put(p, sh, "record.trade.delivery", "6"); await q2(p);
      const rows = [...rd().querySelectorAll(".amb-setting")].map((r) => [t(r.querySelector(".amb-setting__name")), t(r.querySelector(".amb-setting__value"))]), foot = t(rd().querySelector(".amb-settings__foot"));
      ok(J(before) === J([true, 0]) && !rd().hidden && J(reads().at(-1).body) === J({ direction: "purchase", product: "salt", qty: 50, total: 380, date: "2026-12-05", freight: 6 })
        && J(rows) === J([["This lot a unit", "7.60"], ["Cost a unit now, salt", "7.85"]]) && foot === "0.25 under the book’s cost now. Cost from the latest purchase.",
      "G1 once units and price stand it asks the trade reading for a purchase of that book, units, price, day and freight, and shows the lot a unit against the book's cost now, the engine's difference said under them: " + J([before, reads().at(-1) && reads().at(-1).body, rows, foot]));
      tile(sh, "Book", "oil"); await q2(p);
      ok(reads().at(-1).body.product === "oil" && /Cost a unit now, oil/.test(t(rd())), "G2 a change of book reads again, for that book: " + J(reads().at(-1).body));
      /* a read that is held in flight, and one that is refused, never hold Send */
      /* the next read is held in the window's own fetch (the harness's hold gates only the answers it makes itself, and this route is the test's own); the held answer keeps the page's work from going
         quiet, so these wait on the microtask queue alone */
      const tick = async () => { for (let i = 0; i < 60; i++) await Promise.resolve(); };
      let release, used = false; const held = new Promise((r) => { release = r; }), real = p.w.fetch;
      p.w.fetch = (path, init) => (String(path) === "/all/maker/trade-reading" && !used ? ((used = true), held.then(() => real(path, init))) : real(path, init));
      { const c = byAct(sh, "record.trade.total"); c.value = "390"; c.dispatchEvent(new p.w.Event("input", { bubbles: true })); }   /* one event, so one read, the held one */
      await tick();
      const waiting = t(rd().querySelector(".amb-settings__foot"));
      byAct(sh, "record.trade.send").click(); await tick();
      const posted = sent(p).length; release(); p.w.fetch = real; await q2(p);
      ok(waiting === "Reading." && posted === 1, "G3 a reading still in flight does not hold Send: the purchase is posted while it waits: " + J([waiting, posted]));
    } finally { p.w.close(); }
    const q = await open(pageWork);
    try {
      q.refuse["/all/maker/trade-reading"] = "The Desk could not read the book just now.";
      const sh = await openRow(q, "SP2-LUM");
      put(q, sh, "record.trade.units", "5"); put(q, sh, "record.trade.total", "40"); await q2(q);
      const said = t(sh.querySelector(".lp-reading .amb-settings__foot"));
      byAct(sh, "record.trade.send").click(); await q2(q);
      ok(/^Reading not available\./.test(said) && /The Desk could not read the book just now\./.test(said) && sent(q).length === 1,
        "G4 a reading the Desk refuses says so under the figures and does not stop Send: " + J([said, sent(q).length]));
    } finally { q.w.close(); }
  });

  /* ---- H: the display audits ---- */
  await guarded("H1", async () => {
    const p = await open(pageWork);
    try {
      const states = [];
      let sh = await openRow(p, "SP2-LUM"); states.push(["Log a purchase", actAudit(p.d)]);
      await addBook(p, sh); states.push(["with another book", actAudit(p.d)]);
      await press(p, byAct(p.d, "vend.sheet-close"));
      p.w.localStorage.setItem(KEY, OLD.kept.text);
      sh = await openRow(p, "SP2-LUM"); states.push(["with an entry kept", actAudit(p.d)]);
      const lacking = states.flatMap(([n, a]) => a.missing.map((m) => n + ": " + m)), clashing = states.flatMap(([n, a]) => a.clashes.map((m) => n + ": " + m));
      const listed = docActs() || [], drawn = new Set(states.flatMap(([, a]) => [...a.acts]).filter((a) => !/[.]cancel-retained$/.test(a))), absent = [...drawn].filter((a) => !listed.includes(a));
      ok(states.every(([, a]) => a.controls >= 14) && lacking.length === 0 && clashing.length === 0 && absent.length === 0 && ["record.trade.expected", "record.trade.extra-expected", "record.retained.retry"].every((a) => drawn.has(a)),
        "H1 every control of the sheet, plain, with another book added and with an entry kept above it, carries a data-act, none shares one inside its card, and each is in the table of acts in docs/STATEMENTS.md (" + states.map(([n, a]) => n + ": " + a.controls).join(", ") + ")"
          + J({ lacking, clashing, absent }));
    } finally { p.w.close(); }
  });
  await guarded("H2", async () => {
    const holds = (q, px) => q.split(",").some((one) => { const fs = one.split(/\band\b/).map((x) => x.trim()).filter(Boolean);
      return fs.length > 0 && fs.every((f) => { const x = /^\(\s*(min|max)-width\s*:\s*([\d.]+)px\s*\)$/.exec(f); return !!x && (x[1] === "min" ? px >= +x[2] : px <= +x[2]); }); });
    const atWidth = (h, px) => h.replace(/@media\s*([^{]+)\{/g, (m, q) => (holds(q, px) ? "@media all{" : "@media " + q.replace(/\(\s*(min|max)-width\s*:\s*([\d.]+)px\s*\)/g, (f, k, v) => ((k === "min" ? px >= +v : px <= +v) ? "(min-width: 0px)" : "(max-width: 0px)")) + "{"));
    const atContainer = (h, px) => h.replace(/@container\s+amb\s*\(([^)]*)\)\s*\{/g, (m, q) => "@media all and (" + q + ") {").replace(/@media all and \((min|max)-width:\s*([\d.]+)px\)\s*\{/g, (m, k, v) => ((k === "min" ? px >= +v : px <= +v) ? "@media all{" : "@media (max-width: 0px){"));
    const TARGETS = 'button, a[href], input:not([type="hidden"]), select, textarea, summary, [role="button"]', px = (v) => (/px$/.test(v) ? parseFloat(v) : v === "0" ? 0 : NaN);
    const seen = {};
    for (const width of [390, 1180, 1440, 1920]) {
      const q = await open(pageWork, { landing: (...a) => atContainer(atWidth(landingPage(...a), width), width) });
      try {
        q.w.localStorage.setItem(KEY, OLD.kept.text);
        await openRow(q, "SP2-LUM"); await addBook(q, sheet(q));
        put(q, sheet(q), "record.trade.units", "5"); put(q, sheet(q), "record.trade.total", "380"); await q2(q);
        const dd = q.d, ww = q.w, shown = (n) => { for (let e = n; e && e !== dd.body; e = e.parentElement) { if (e.hidden || ww.getComputedStyle(e).display === "none") return false; } return true; };
        const controls = [...dd.querySelectorAll(TARGETS.split(", ").map((x) => "#vSheet " + x).join(", "))].filter(shown);
        const tall = controls.filter((c) => { const cs = ww.getComputedStyle(c), h = px(cs.minHeight), hh = px(cs.height); return !(h >= 44 || hh >= 44); }).map((c) => c.getAttribute("data-act") || c.tagName);
        const wides = [...dd.querySelectorAll("#vSheet *")].filter((n) => { const cs = ww.getComputedStyle(n); return px(cs.width) > width || px(cs.minWidth) > width || /auto|scroll/.test(cs.overflowX) && !n.classList.contains("amb-segment"); }).map((n) => n.tagName + "." + n.className);
        seen[width] = { controls: controls.length, tall, wides, reading: !dd.querySelector("#vSheet .lp-reading").hidden, card: !!dd.querySelector("#vSheet .unsent") };
      } finally { q.w.close(); }
    }
    ok([390, 1180, 1440, 1920].every((x) => seen[x].controls >= 20 && seen[x].tall.length === 0 && seen[x].reading && seen[x].card),
      "H2 every control of the sheet, with an extra book, its reading and a kept entry drawn, is 44px high by the system's own rule at 390, 1180, 1440 and 1920: " + J(seen));
    ok([390, 1180, 1440, 1920].every((x) => seen[x].wides.length === 0), "H3 nothing in the sheet is given a width past the screen or scrolls sideways at 390, 1180, 1440 and 1920: " + J(Object.fromEntries(Object.entries(seen).map(([k, s]) => [k, s.wides]))));
  });
}
