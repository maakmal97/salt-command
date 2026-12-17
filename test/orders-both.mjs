/* test/orders-both.mjs: VENDORS PART 7, ORDERS FOR BOTH SIDES (docs/plan-vendors.html "Orders, both sides", "The money road", "One word a spot" and Ask A; the canvas OrdersPhone, OrdersWide1180,
 * PurchasePhone, GoodsSheet, ChangeSheet and NeedsPhone, settled with him on 01 Dec 2026; built 06 Dec 2026).
 * Orders holds both sides, drawn together and stored apart: a sale is a site order or a row of the book, a purchase a lot of the Book off the vendors' list reading. A purchase is drawn by the sale's own order
 * card (stmt/owner.js orderCard, given a lot): its band and steps, one stage pill, one Change row opening one Change sheet, the Bill, its log and This vendor, Cancel the order and Never delivered last; every
 * control of it posts only /all/maker/inputs/ledger-amend (the lot's rid in the body) or /all/maker/inputs/edit (a mark or a note). Each check is red under its own mutation (test/orders-both.mutations.json):
 *   C1  the card by one function both sides: orderCard draws a purchase as it draws a sale, the same frame in the same order (band, steps, the stage's part, the Bill, where next, the ember end, the foot)
 *   C2  the stage pill's two words in their turn: Goods received while goods are due, then Money paid once they are in and money is owed; a lot done or ended has no pill and no Change
 *   C3  the Change sheet's fields in the canvas's order, the money ones plain inputs, and Expected shown while the lot is not wholly received and hidden once it would be
 *   C4  Cancel the order and Never delivered, the two ember rows, last, while nothing has been received, saying what is owed back
 *   C5  each control's route and body: the pill's two sheets, the Change sheet, the two ember rows and Add a note post ledger-amend with the lot's rid and today's keys, or edit with a mark or a note, and nothing else
 *       (review round 1: C5a counts every POST the controls make, whatever its route, so a post to any other road turns it red)
 *   C6  Rate the delivery inside Goods received: the mark is sent after the receipt, through the one sender; a line holding a vault name, or words with the vault shut, holds the whole Send; a mark with no words needs no vault
 *   C6c (09 Dec 2026) the sheet's gate above its Note while the vault is shut and the note has words, gone with the words or once the vault is open
 *   C7  the Bill: the two meter rows Goods received and Paid while the lot is in play, then Goods, Freight, Total, Paid and To pay or Settled; none for a lot done
 *   C8  To pay is the engine's oweRM, the freight said beside it and never folded in, on the Bill and the Money paid sheet
 *   C9  the card's log: the marks on this lot and the notes on its vendor since it was ordered, newest first, and Add a note; C9b a log whose read failed is read again on Orders' tick (review round 1)
 *   C10 what a Send has sent is shut, its stepper with it, and what did not go stays open, so a Send again sends the rest alone and never says Sent of a change it did not send: the Change sheet's terms
 *       and Goods received, raised or lowered, and the Goods received sheet's goods (Fable's whole-diff review, round 1, 07 Dec 2026)
 *   C11 a lot received to a third place is read at four, so the Change sheet's lowered Goods received names the units the Desk holds and is drafted; a refusal as moved hands the sheet the Desk's
 *       figure, so Send again sets them from it (Fable's whole-diff review, round 1, 07 Dec 2026)
 *   O1  the filters All, Sales and Purchases, each counted for the part in view, and what each narrows the list to
 *   O2  each row's second line ends with Sale or Purchase after its reason, and its link says the side first; O2b the side is its own last span, kept whole while the words before it take the ellipsis
 *   O3  Open's heads a step at a time, a purchase's beside a sale's, a row under its head dropping the stage word; a lot waiting under Approve is not listed
 *   O4  the find field takes any code on either side; a vendor page's Their orders opens Orders found by its code
 *   O5  a purchase row carries the pace once goods or money has moved
 *   O6  To do's line says what is his to pay beside what waits on him; Open's the purchases to come
 *   O7  To do files its purchases ahead of its sales, as the canvas OrdersPhone draws them (review round 1)
 *   O8  Done's line sums the sales alone as settled and says its purchases apart, never adding money paid to money received (review round 1)
 *   N1  Needs you's purchase cards: Overdue past the expected day, Due when expected today, To pay once the goods are in, each in the Action card's one shape with its figure and the card's own pill
 *   N2  the rail's Orders count is every open order on both sides (Ask A); Needs you's lead says what is to pay
 *   N3  a read of the purchases that failed is said on Orders' lead and Needs you's banner, and forgotten when a read gets through (review round 1)
 *   H1  a lot with a move waiting under Approve says so on its row and its card, offers no pill and no move, is not his to pay, and draws no Needs you card (review round 1)
 *   H2  and its Change sheet, which stays, holds Paid now and Goods received while that move waits, drawing neither and sending neither whatever they hold, its terms open (review round 2)
 *   T1  the tap: a payment on a lot measured before other money reached the lot is refused at Approve by payFault, through the Book's own tap (bookEntry, planBatch)
 *   D1  the act audit takes the purchase card and its sheets; D2, D3 every control of them 44px by the system's rule and nothing wider than the screen at 390, 1180, 1440 and 1920; D4 the recipes worn,
 *       every class Ambient's, the site layer's, the sale card's own or a named hook
 * Every code, figure and name is invented. */
import { richOwnerPage, byAct, enter, actAudit, docActs } from "./maker-act.mjs";
import { VENDOR_LIST_BARE, VENDOR_PAGES, ORDERS_LIST } from "./vendor-fixtures.mjs";
import { objectState } from "./orderbook-harness.mjs";
import { frozenBook } from "./frozen.mjs";
import { Book } from "../src/book.js";
import { landingPage } from "../stmt/page.js";

const J = JSON.stringify;
const NOW = Date.parse("2026-12-05T04:00:00.000Z"), TODAY = "2026-12-05";
const frozen = (w) => { const Real = w.Date; w.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }; };
const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
/* the lots, a lot of every kind the reading names (test/vendor-fixtures.mjs ORDER_LOTS) */
const LIST = ORDERS_LIST;
/* SD5-NOR's page holds a note since p070 was ordered, a mark on another lot of its own and an older note: the card's log of p070 holds the first alone */
const PAGES = { ...VENDOR_PAGES, "SD5-NOR": { ...VENDOR_PAGES["SD5-NOR"], notes: [
  { date: "2026-11-25", how: "note", next: "2026-11-27", note: "Called them; the lorry comes on Thursday.", at: "2026-11-25T01:10:00.000Z" },
  { date: "2026-11-21", how: "delivery", lot: "p078", onTime: false, quality: 2, note: "Nothing came.", at: "2026-11-21T03:00:00.000Z" },
  { date: "2026-11-01", how: "note", next: null, note: "Asked for a quote.", at: "2026-11-01T02:00:00.000Z" }] } };
const AMEND = "/all/maker/inputs/ledger-amend", EDIT = "/all/maker/inputs/edit";
const VAULT = "makerVault={base:null,names:{'VZ9-ZZZ':'Zaphod Xe Quill (Bukit Orlen)'},places:{},slip:null}";
const q2 = async (p) => { await p.work.quiet(); await p.work.quiet(); };
const open = async (pageWork, o = {}) => {
  const p = await richOwnerPage({ pageWork, probe: true, before: frozen, landing: o.landing, review: o.review,
    extra: (route, body) => {
      if (o.extra) { const r = o.extra(route, body); if (r !== undefined) return r; }
      if (route === "/all/maker/vendors") return { ok: true, reading: o.list || LIST };
      const m = /^\/all\/maker\/vendor-of\/(.+)$/.exec(route);
      if (m) return { ok: true, reading: PAGES[decodeURIComponent(m[1])] || { vendor: false } };
      if (route === AMEND || route === EDIT) return { ok: true, queued: true };
      return undefined;
    } });
  await q2(p);
  return p;
};
const toOrders = async (p, part = "todo") => { enter(p.d, "orders", part); await q2(p); };
const press = async (p, el) => { el.click(); await q2(p); };
const fire = (p, c) => { c.dispatchEvent(new p.w.Event("input", { bubbles: true })); c.dispatchEvent(new p.w.Event("change", { bubbles: true })); };
const put = (p, c, v) => { c.value = String(v); fire(p, c); };
/* a row's id, its second line and its link's words, in a part, as drawn */
const rows = (d, part) => [...d.querySelectorAll('#makerOrderList section[data-in="orders.' + part + '"] li.ordcard')].map((r) => ({ id: r.getAttribute("data-rowof"), sub: t(r.querySelector(".amb-row__sub")),
  aria: r.querySelector(".ordrow").getAttribute("aria-label"), pace: r.querySelector(".amb-pace"), tone: r.querySelector(".amb-row__sub").className }));
const heads = (d, part) => [...d.querySelectorAll('#makerOrderList section[data-in="orders.' + part + '"]')].map((s) => s.getAttribute("aria-label"));
const cardOf = (d, id) => d.querySelector('#makerReview [data-maker-card="' + id + '"]');
const openRow = async (p, id, part) => { if (part) await toOrders(p, part); const r = byAct(p.d, "order.open", id); if (!r) return null; await press(p, r); return cardOf(p.d, id); };
const sheet = (p) => p.d.getElementById("vSheet");
const shown = (n, stop) => { for (let e = n; e && e !== stop; e = e.parentElement) if (e.hidden) return false; return true; };
const labels = (sh) => [...sh.querySelectorAll(".amb-sheet__body .amb-field__label")].filter((n) => shown(n, sh)).map(t);
const posts = (p, from = 0) => p.posts.slice(from).filter((x) => x.route === AMEND || x.route === EDIT || /\/all\/maker\/(inputs|orders)\//.test(x.route));
const FRAME = ["ohead", "ordsteps", "odecide", "obill", "onext", "ordend", "ordlead"];
const frame = (card) => [...card.children].map((c) => FRAME.find((k) => c.classList.contains(k))).filter(Boolean);

export async function run({ ok, pageWork }) {
  const guarded = async (name, body) => { try { await body(); } catch (e) { ok(false, "block " + name + " stopped on an error: " + (e && e.stack ? e.stack.split("\n").slice(0, 3).join(" | ") : e)); } };

  /* ---- C: the card ---- */
  await guarded("C1", async () => {
    const p = await open(pageWork);
    try {
      await p.w.__owner("(function(){ var log=window.__oc=[], f=orderCard; orderCard=function(root,order,opts){ var r=f.apply(this,arguments); log.push({lot:isLot(order), id:order.id, card:r}); return r; }; return 'on'; })()");
      const lc = await openRow(p, "lot:p070", "todo"), lotCall = p.w.__oc.find((x) => x.lot && x.id === "lot:p070");
      const sc = await openRow(p, "ord-r1", "open"), saleCall = p.w.__oc.find((x) => !x.lot && x.id === "ord-r1");
      ok(!!lc && !!lotCall && lotCall.card === lc && lc.getAttribute("data-side") === "purchase" && !!sc && !!saleCall && saleCall.card === sc && sc.getAttribute("data-side") === "sale"
        && J(frame(lc)) === J(FRAME) && J(frame(sc)) === J(FRAME),
      "C1 a purchase's card is drawn by orderCard, the sale's own function, which draws a sale's too, the same frame in the same order (band, steps, the stage's part, Bill, where next, the ember end, the foot): "
        + J({ lot: lc && frame(lc), sale: sc && frame(sc), calls: p.w.__oc.map((x) => (x.lot ? "lot " : "sale ") + x.id) }));
    } finally { p.w.close(); }
  });

  await guarded("C2-C4,C7-C9", async () => {
    const p = await open(pageWork), d = p.d;
    try {
      const pillOf = (c) => { const b = c && c.querySelector(':scope > .ordlead [data-act="lot.pill"]'); return b ? t(b) + "/" + b.getAttribute("data-pill") : "none"; };
      const changeOf = (c) => !!(c && byAct(c, "lot.change"));
      const c70 = await openRow(p, "lot:p070", "todo"), pill70 = pillOf(c70), ch70 = changeOf(c70);
      /* the Bill of p070 and its ember rows */
      const end70 = c70 && c70.querySelector(":scope > .ordend"), dangers = end70 ? [...end70.querySelectorAll("button.amb-action--danger")].map((b) => t(b) + "/" + b.getAttribute("data-act")) : [];
      const lastTwo = c70 ? [...c70.children].slice(-2).map((x) => x.className) : [];
      const c71 = await openRow(p, "lot:p071", "todo"), pill71 = pillOf(c71), end71 = !!(c71 && c71.querySelector(":scope > .ordend"));
      const bill = c71 && c71.querySelector(".obill"), meters = bill ? [...bill.querySelectorAll("li[data-pace-row]")].map((r) => [r.getAttribute("data-pace-row"), t(r.querySelector(".amb-row__title")), t(r.querySelector(".amb-row__amount")), r.querySelector("progress").getAttribute("value") + "/" + r.querySelector("progress").getAttribute("max")]) : [];
      const billRows = bill ? [...bill.querySelectorAll(".obillrow")].map((r) => [t(r.querySelector(".obill__k")), t(r.querySelector(".obill__sub")), t(r.querySelector(".amb-setting__value"))]) : [];
      const c73 = await openRow(p, "lot:p073", "todo"), pill73 = pillOf(c73), end73 = !!(c73 && c73.querySelector(":scope > .ordend"));
      const c75 = await openRow(p, "lot:p075", "open"), pill75 = pillOf(c75);
      const c76 = await openRow(p, "lot:p076", "done"), pill76 = pillOf(c76), ch76 = changeOf(c76), end76 = !!(c76 && c76.querySelector(":scope > .ordend"));
      const bill76 = c76 && c76.querySelector(".obill"), meters76 = bill76 ? bill76.querySelectorAll("li[data-pace-row]").length : -1, settled76 = bill76 ? [...bill76.querySelectorAll(".obill__k")].map(t) : [];
      ok(pill70 === "Goods received/goods" && pill73 === "Goods received/goods" && pill75 === "Goods received/goods" && pill71 === "Money paid/money" && ch70 && pill76 === "none" && !ch76,
        "C2 the stage pill says Goods received while goods are due (p070 none in, p073 short, p075 part in) and Money paid once they are in and money is owed (p071); a lot done has no pill and no Change: "
          + J({ pill70, pill73, pill75, pill71, pill76, ch70, ch76 }));
      ok(J(dangers) === J(["Cancel the order/lot.cancel", "Never delivered/lot.never"]) && J(lastTwo) === J(["amb-settings ordend", "amb-foot ofoot ordlead"]) && t(end70.querySelector(".amb-settings__foot")) === "Either leaves RM 650.00 owed back by SD5-NOR."
        && !end71 && !end73 && !end76,
      "C4 Cancel the order and Never delivered are the ember rows, last before the foot, while nothing has been received, saying what is owed back; none once goods are in or the lot is done: "
        + J({ dangers, lastTwo, end71, end73, end76 }));
      ok(J(meters) === J([["goods", "Goods received", "20 of 20 units", "20/20"], ["paid", "Paid", "RM 0 of RM 152", "0/152"]])
        && J(billRows.map((r) => r[0])) === J(["Goods", "Freight", "Total", "Paid", "To pay"]) && J(billRows[0]) === J(["Goods", "RM 7.60 a unit", "RM 152.00"])
        && meters76 === 0 && settled76.includes("Settled") && !settled76.includes("To pay"),
      "C7 the Bill opens on the two meter rows, Goods received and Paid, then Goods (its rate a unit), Freight, Total, Paid and To pay; a lot done draws no meter and is Settled: " + J({ meters, billRows, meters76, settled76 }));
      ok(J(billRows[4]) === J(["To pay", "Freight RM 6.00 apart", "RM 152.00"]) && J(billRows[1]) === J(["Freight", "said apart, not in the total", "RM 6.00"]) && J(billRows[2]) === J(["Total", "", "RM 152.00"]),
        "C8 To pay is the engine's oweRM (RM 152.00, not with the RM 6.00 freight), the freight said beside it and apart from the total: " + J(billRows));
      /* the Change sheet */
      await openRow(p, "lot:p070", "todo");
      await press(p, byAct(cardOf(d, "lot:p070"), "lot.change"));
      const sh = sheet(p), L = sh ? labels(sh) : [], plain = sh ? ["lot.change-paid", "lot.change-total", "lot.change-freight"].map((a) => { const c = byAct(sh, a); return c && c.tagName === "INPUT" && c.type === "number" && !c.closest(".amb-stepper"); }) : [];
      const steppers = sh ? ["lot.change-goods", "lot.change-units"].map((a) => { const c = byAct(sh, a); return !!(c && c.closest(".amb-stepper")); }) : [];
      const dueShown = sh ? shown(byAct(sh, "lot.change-expected"), sh) : null;
      if (sh) put(p, byAct(sh, "lot.change-goods"), "12.5");
      const dueAfter = sh ? shown(byAct(sh, "lot.change-expected"), sh) : null;
      if (sh) await press(p, byAct(d, "vend.sheet-close"));
      await openRow(p, "lot:p071", "todo"); await press(p, byAct(cardOf(d, "lot:p071"), "lot.change"));
      const sh71 = sheet(p), due71 = sh71 ? shown(byAct(sh71, "lot.change-expected"), sh71) : null;
      if (sh71) await press(p, byAct(d, "vend.sheet-close"));
      ok(sh && t(sh.querySelector(".amb-sheet__title")) === "Change, p070" && J(L) === J(["Paid now, RM", "Goods received, of 12.5 units", "Units", "Price, RM", "Freight, RM", "Expected"])
        && plain.every(Boolean) && steppers.every(Boolean) && dueShown === true && dueAfter === false && due71 === false,
      "C3 the one Change sheet holds Paid now, Goods received, Units, Price, Freight and Expected, the money plain inputs and the units steppers; Expected is shown while the lot is not wholly received and hidden once it would be: "
        + J({ L, plain, steppers, dueShown, dueAfter, due71 }));
      /* the log */
      await openRow(p, "lot:p070", "todo"); await q2(p);
      const log = cardOf(d, "lot:p070").querySelector('[data-lotlog="p070"]'), entries = log ? [...log.querySelectorAll(".amb-journal__entry")].map((x) => t(x)) : [];
      const order = log ? [...cardOf(d, "lot:p070").children].map((x) => x.classList.contains("olotlog") ? "log" : x.classList.contains("onext") ? "next" : "").filter(Boolean) : [];
      ok(!!log && t(log.querySelector("h2")) === "Order log" && entries.length === 1 && /Called them; the lorry comes on Thursday\./.test(entries[0]) && /Follow up on 27 Nov 2026/.test(entries[0]) && /Note/.test(entries[0])
        && !!byAct(log, "lot.note", "p070") && J(order) === J(["log", "next"]),
      "C9 the card's Order log holds the notes on its vendor since the lot was ordered and the marks on this lot (not another lot's, not an older note), with Add a note, above This vendor: " + J({ entries, order }));
    } finally { p.w.close(); }
  });

  await guarded("C5", async () => {
    const p = await open(pageWork), d = p.d;
    try {
      await p.w.__owner(VAULT);
      /* review round 1: the window is every POST from here on, whatever its route, so C5a's "no other route" holds of all of them (the filter is for the two lists alone) */
      const from = p.posts.length;
      const card = async (id, part) => { await openRow(p, id, part); return cardOf(d, id); };
      /* the pill: Goods received with a rating, and Money paid */
      await press(p, byAct(await card("lot:p070", "todo"), "lot.pill"));
      let sh = sheet(p); byAct(sh, "lot.goods-quality", "p070-4").click(); put(p, byAct(sh, "lot.goods-note"), "Two bags torn."); await press(p, byAct(sh, "lot.goods-send"));
      await press(p, byAct(await card("lot:p071", "todo"), "lot.pill"));
      sh = sheet(p); await press(p, byAct(sh, "lot.pay-send"));
      /* the Change sheet: terms, goods up and a payment on p072; goods down on p075 */
      await press(p, byAct(await card("lot:p072", "open"), "lot.change"));
      sh = sheet(p); put(p, byAct(sh, "lot.change-units"), "35"); put(p, byAct(sh, "lot.change-total"), "1000"); put(p, byAct(sh, "lot.change-freight"), "10"); put(p, byAct(sh, "lot.change-expected"), "2026-12-10");
      put(p, byAct(sh, "lot.change-goods"), "5"); put(p, byAct(sh, "lot.change-paid"), "100"); await press(p, byAct(sh, "lot.change-send"));
      await press(p, byAct(await card("lot:p075", "open"), "lot.change"));
      sh = sheet(p); put(p, byAct(sh, "lot.change-goods"), "2"); await press(p, byAct(sh, "lot.change-send"));
      /* the ember rows, each asked on the Sheet and answered yes */
      for (const [id, act, part] of [["lot:p072", "lot.never", "open"], ["lot:p070", "lot.cancel", "todo"]]) {
        await press(p, byAct(await card(id, part), act)); const go = d.getElementById("ynGo"); if (go) await press(p, go);
      }
      /* Add a note, from the card's log */
      await press(p, byAct(await card("lot:p070", "todo"), "lot.note", "p070"));
      sh = sheet(p); put(p, byAct(sh, "vend.note-text"), "Lorry due Thursday."); await press(p, byAct(sh, "vend.note-send"));
      const all = p.posts.slice(from), amends = all.filter((x) => x.route === AMEND), edits = all.filter((x) => x.route === EDIT), others = all.filter((x) => x.route !== AMEND && x.route !== EDIT);
      const KEYS = ["at", "rid", "kind", "date", "cash", "movedUnits", "fields", "expect"];
      const shape = amends.map((x) => { const b = { ...x.body }; delete b.at; return b; });
      const want = [
        { rid: "p070", kind: "Receipt", date: TODAY, movedUnits: 12.5 },
        { rid: "p071", kind: "Payment", date: TODAY, cash: 152 },
        { rid: "p072", kind: "Correction", date: TODAY, fields: { qty: 35, total: 1000, freight: 10, expectedOn: "2026-12-10" } },
        { rid: "p072", kind: "Receipt", date: TODAY, movedUnits: 5 },
        { rid: "p072", kind: "Payment", date: TODAY, cash: 100 },
        { rid: "p075", kind: "Correction", date: TODAY, fields: { receivedQty: 2 }, expect: { receivedQty: 4 } },
        { rid: "p072", kind: "Default", date: TODAY },
        { rid: "p070", kind: "Cancellation", date: TODAY }];
      ok(others.length === 0 && amends.length === 8 && edits.length === 2,
        "C5a every control of a purchase card posts /all/maker/inputs/ledger-amend or /all/maker/inputs/edit and no other route: " + J(all.map((x) => x.route)));
      ok(J(shape) === J(want) && amends.every((x) => typeof x.body.at === "string" && Object.keys(x.body).every((k) => KEYS.includes(k)) && typeof x.body.rid === "string" && x.body.rid.length > 0)
        && new Set(amends.map((x) => x.body.at)).size === amends.length,
      "C5b each ledger-amend carries today's body for its lot, its rid always, the kind and the cash, units or fields, each its own moment: " + J(amends.map((x) => x.body)));
      const mark = edits.find((x) => x.body.kind === "lotMark"), note = edits.find((x) => x.body.kind === "partyNote");
      ok(!!mark && J({ ...mark.body, at: 0 }) === J({ at: 0, kind: "lotMark", party: "SD5-NOR", lot: "p070", quality: 4, note: "Two bags torn." }) && !("rid" in mark.body)
        && !!note && note.body.party === "SD5-NOR" && note.body.note === "Lorry due Thursday." && !("lot" in note.body) && !("rid" in note.body),
      "C5c a mark names its lot as lot and its vendor by owner code and carries no money and no rid; a note names the vendor alone: " + J(edits.map((x) => x.body)));
    } finally { p.w.close(); }
  });

  await guarded("C6", async () => {
    const p = await open(pageWork), d = p.d;
    try {
      const goods = async () => { await openRow(p, "lot:p070", "todo"); await press(p, byAct(cardOf(d, "lot:p070"), "lot.pill")); return sheet(p); };
      /* in order: the receipt, then the mark, through the one sender */
      await p.w.__owner(VAULT);
      let sh = await goods(); const timeHidden = (() => { for (let e = byAct(sh, "lot.goods-ontime", "p070-no"); e && e !== sh; e = e.parentElement) if (e.hidden) return true; return false; })();
      byAct(sh, "lot.goods-quality", "p070-5").click(); byAct(sh, "lot.goods-ontime", "p070-no").click(); put(p, byAct(sh, "lot.goods-short"), "0.5"); put(p, byAct(sh, "lot.goods-note"), "Came late.");
      let n0 = p.posts.length; await press(p, byAct(sh, "lot.goods-send"));
      const sent = posts(p, n0).map((x) => x.route + ":" + (x.body.kind || ""));
      ok(J(sent) === J([AMEND + ":Receipt", EDIT + ":lotMark"]) && J((posts(p, n0)[1] || {}).body && { ...posts(p, n0)[1].body, at: 0 }) === J({ at: 0, kind: "lotMark", party: "SD5-NOR", lot: "p070", quality: 5, short: 0.5, note: "Came late." }) && timeHidden,
        "C6a Rate the delivery is asked inside Goods received and sent after the receipt, as a lotMark through the one sender, quality, units short and the line; p070 has an expected day, so its two days time it and the On time tile is neither shown nor sent (Wave 1 W1-A): " + J([sent, timeHidden]));
      /* a line holding a vault name holds the whole Send, before the goods leave */
      sh = await goods(); put(p, byAct(sh, "lot.goods-note"), "Zaphod brought half."); n0 = p.posts.length; await press(p, byAct(sh, "lot.goods-send"));
      const named = posts(p, n0).length, namedSaid = t(sh.querySelector(".amb-sheet__foot [role=status]"));
      await press(p, byAct(d, "vend.sheet-close"));
      /* the vault shut: words wait, and a mark with no words goes */
      await p.w.__owner("makerVault=null");
      sh = await goods(); put(p, byAct(sh, "lot.goods-note"), "Came late again."); n0 = p.posts.length; await press(p, byAct(sh, "lot.goods-send"));
      const shut = posts(p, n0).length, shutSaid = t(sh.querySelector(".amb-sheet__foot [role=status]"));
      await press(p, byAct(d, "vend.sheet-close"));
      sh = await goods(); byAct(sh, "lot.goods-quality", "p070-3").click(); n0 = p.posts.length; await press(p, byAct(sh, "lot.goods-send"));
      const bare = posts(p, n0).map((x) => x.route + ":" + (x.body.kind || ""));
      ok(named === 0 && /A name or place from your vault is in the note\. Nothing was sent\./.test(namedSaid) && !/zaphod/i.test(namedSaid)
        && shut === 0 && /Open the vault to check the words\. Nothing was sent\./.test(shutSaid) && J(bare) === J([AMEND + ":Receipt", EDIT + ":lotMark"]),
      "C6b the name check holds the whole Send: a line holding a vault name sends nothing and names nothing, words with the vault shut send nothing, a mark with no words needs no vault: " + J({ named, namedSaid, shut, shutSaid, bare }));
    } finally { p.w.close(); }
  });

  /* 09 Dec 2026 (his word on the Change sheet's take-back, the class swept): Goods received reads its note against the vault on Send, so while the vault is shut and the note has words the sheet draws the
     gate above the Note (Vault shut, and the one Open the vault), and the gate goes with the words or once the vault is open; the Send's own refusal (C6b) is unchanged */
  /* 17 Dec 2026 (Wave 1 W1-A): a lot with no expected day (p073) still asks On time, and the tile's word is sent in the mark */
  await guarded("C6b", async () => {
    const p = await open(pageWork), d = p.d;
    try {
      await p.w.__owner(VAULT);
      await openRow(p, "lot:p073", "todo"); await press(p, byAct(cardOf(d, "lot:p073"), "lot.pill")); const sh = sheet(p);
      const tileOn = byAct(sh, "lot.goods-ontime", "p073-no"), shown = !!tileOn && (() => { for (let e = tileOn; e && e !== sh; e = e.parentElement) if (e.hidden) return false; return true; })();
      if (tileOn) tileOn.click();
      const n0 = p.posts.length; await press(p, byAct(sh, "lot.goods-send"));
      const mark = posts(p, n0).find((x) => x.body && x.body.kind === "lotMark");
      ok(shown && !!mark && mark.body.lot === "p073" && mark.body.onTime === false,
        "C6b a lot with no expected day still asks On time, and Late is sent in its mark: " + J([shown, mark && mark.body]));
    } finally { p.w.close(); }
  });

  await guarded("C6c", async () => {
    const p = await open(pageWork), d = p.d;
    try {
      await openRow(p, "lot:p070", "todo"); await press(p, byAct(cardOf(d, "lot:p070"), "lot.pill"));
      const sh = sheet(p), note = byAct(sh, "lot.goods-note"), gate = byAct(sh, "vault.unlock", "goods:p070"), shown = (n) => !!n && !n.closest("[hidden]");
      const bare = !!gate && !shown(gate);
      put(p, note, "Came late again.");
      const above = shown(gate) && /Vault shut/.test(t(gate.closest(".amb-notice"))) && gate.closest(".amb-notice").nextElementSibling === note.closest("label");
      put(p, note, "");
      const cleared = !shown(gate);
      /* Fable's whole-diff review: the gate follows the check, which reads a letter or a figure as a word, so a note of marks alone (nothing to read, nothing to check) draws none */
      put(p, note, "!!");
      const marks = !shown(gate);
      put(p, note, "Came late again.");
      await p.w.__owner("makerVault={base:null,names:{},places:{},slip:null};makerVaultNotify()");
      const opened = !shown(gate);
      ok(bare && above && cleared && marks && opened,
        "C6c Goods received draws the gate above its Note while the vault is shut and the note has words, and not with no words, a note of marks alone, nor with the vault open: " + J([bare, above, cleared, marks, opened]));
    } finally { p.w.close(); }
  });

  /* review round 1: a log whose read failed said so until a reload or Add a note; Orders' tick reads it again */
  await guarded("C9b", async () => {
    let failing = true;
    const p = await open(pageWork, { extra: (route) => (failing && route === "/all/maker/vendor-of/SD5-NOR" ? { refuse: "fixture: the vendor's page could not be read" } : undefined) });
    try {
      const log = () => t(p.d.querySelector('#makerReview [data-lotlog="p070"] .olotlog__list'));
      await openRow(p, "lot:p070", "todo"); await q2(p);
      const failed = log();
      failing = false;
      await p.w.__owner("tickPlace()"); await q2(p);
      const again = log();
      ok(failed === "The log could not be read." && /Called them; the lorry comes on Thursday\./.test(again) && !/could not be read/.test(again),
        "C9b a purchase card's log whose read failed says so, and Orders' next tick reads it again and draws it: " + J({ failed, again }));
    } finally { p.w.close(); }
  });

  /* 07 Dec 2026, Fable's whole-diff review of the Vendors version, round 1 (C10): a Send part of which landed left the sheet open with what went still to be typed over, so a second change of terms
     typed there after the payment was refused was never sent and the run said Sent all the same. What a Send has sent is shut, the field and its stepper's two buttons, what did not go stays open,
     and Send again sends the rest alone. The Goods received sheet shuts its goods and their stepper the same way (the class swept) */
  await guarded("C10", async () => {
    let payNo = true, markNo = true;
    const p = await open(pageWork, { extra: (route, body) => (route === AMEND && body.kind === "Payment" && payNo ? { refuse: "fixture: the payment is refused" }
      : route === EDIT && body.kind === "lotMark" && markNo ? { refuse: "fixture: the mark is refused" } : undefined) }), d = p.d;
    try {
      /* a control as a finger finds it: shut with its stepper's buttons, shut with a stepper still live, or open */
      const shutOf = (sh, act) => { const c = byAct(sh, act), st = c && c.closest(".amb-stepper"); return !c ? "none" : c.disabled !== true ? "open" : st && [...st.querySelectorAll("button")].some((b) => !b.disabled) ? "stepper open" : "shut"; };
      const said = (sh) => t(sh.querySelector('.amb-sheet__foot [role="status"]'));
      const TERMS = ["lot.change-units", "lot.change-total", "lot.change-freight", "lot.change-expected"], ALL = [...TERMS, "lot.change-goods", "lot.change-paid"];
      /* C10a: the terms, goods up and a payment on p072, the payment refused, then sent again */
      await openRow(p, "lot:p072", "open"); await press(p, byAct(cardOf(d, "lot:p072"), "lot.change"));
      let sh = sheet(p); const from = p.posts.length;
      put(p, byAct(sh, "lot.change-units"), "35"); put(p, byAct(sh, "lot.change-total"), "1000"); put(p, byAct(sh, "lot.change-freight"), "10"); put(p, byAct(sh, "lot.change-expected"), "2026-12-10");
      put(p, byAct(sh, "lot.change-goods"), "5"); put(p, byAct(sh, "lot.change-paid"), "100"); await press(p, byAct(sh, "lot.change-send"));
      const part = said(sh), after = Object.fromEntries(ALL.map((a) => [a, shutOf(sh, a)]));
      const upBtn = byAct(sh, "lot.change-units.up"); if (upBtn) await press(p, upBtn);
      const units = byAct(sh, "lot.change-units").value;
      payNo = false; await press(p, byAct(sh, "lot.change-send"));
      const kinds = posts(p, from).map((x) => x.body.kind), closed = !sheet(p);
      ok(/^Part is sent; the rest is not: /.test(part) && TERMS.every((a) => after[a] === "shut") && after["lot.change-goods"] === "shut" && after["lot.change-paid"] === "open" && !!upBtn && units === "35"
        && J(kinds) === J(["Correction", "Receipt", "Payment", "Payment"]) && closed,
      "C10a a Send whose payment was refused after its terms and goods landed shuts the four terms and Goods received, their steppers with them, so Units cannot be stepped off what went, leaves Paid now open, and Send again sends the payment alone: "
        + J({ part, after, units, kinds, closed }));
      /* C10b: a lowered Goods received and a payment on p075, the payment refused: the goods alone went */
      payNo = true;
      await openRow(p, "lot:p075", "open"); await press(p, byAct(cardOf(d, "lot:p075"), "lot.change"));
      sh = sheet(p); const from2 = p.posts.length;
      put(p, byAct(sh, "lot.change-goods"), "2"); put(p, byAct(sh, "lot.change-paid"), "50"); await press(p, byAct(sh, "lot.change-send"));
      const downSaid = said(sh), down = Object.fromEntries(ALL.map((a) => [a, shutOf(sh, a)])), downKinds = posts(p, from2).map((x) => x.body.kind);
      await press(p, byAct(d, "vend.sheet-close"));
      ok(/^Part is sent; the rest is not: /.test(downSaid) && TERMS.every((a) => down[a] === "open") && down["lot.change-goods"] === "shut" && down["lot.change-paid"] === "open" && J(downKinds) === J(["Correction", "Payment"]),
        "C10b a lowered Goods received that landed before its payment was refused shuts Goods received alone: the terms, which did not go, and Paid now stay open: " + J({ downSaid, down, downKinds }));
      /* C10c: the Goods received sheet on p070, its mark refused after the receipt landed */
      await openRow(p, "lot:p070", "todo"); await press(p, byAct(cardOf(d, "lot:p070"), "lot.pill"));
      sh = sheet(p); const from3 = p.posts.length;
      byAct(sh, "lot.goods-quality", "p070-4").click(); await press(p, byAct(sh, "lot.goods-send"));
      const goodsSaid = said(sh), goods = { units: shutOf(sh, "lot.goods-units"), on: shutOf(sh, "lot.goods-on"), short: shutOf(sh, "lot.goods-short"), note: shutOf(sh, "lot.goods-note") };
      const goodsKinds = posts(p, from3).map((x) => x.route + ":" + x.body.kind);
      ok(/^The goods are sent; the mark is not: /.test(goodsSaid) && goods.units === "shut" && goods.on === "shut" && goods.short === "open" && goods.note === "open" && J(goodsKinds) === J([AMEND + ":Receipt", EDIT + ":lotMark"]),
        "C10c the Goods received sheet whose mark was refused after its receipt landed shuts Goods received now, its stepper with it, and the day, and leaves the mark's fields open: " + J({ goodsSaid, goods, goodsKinds }));
    } finally { p.w.close(); }
  });

  /* 07 Dec 2026, Fable's whole-diff review of the Vendors version, round 1 (C11): the list reading carried a lot's units received at two places while the Desk compares the units the Change sheet
     names back with the lot's own at 0.0004, so a lot received to a third place was refused as moved on every Send, Send again resending the same figure. The reading carries four places (C11a,
     through vendorList and the Desk's own check on what the sheet posts), and a refusal as moved hands the sheet the Desk's figure, so Send again sets them from it, as the refusal says (C11b) */
  await guarded("C11a", async () => {
    const M = await import("../src/maker-inputs.js");
    const book = { sales: [], purchases: [{ rid: "p095", supplier: "SX9-ZED", product: "salt", date: "2026-11-20", qty: 10, total: 500, cash: 0, status: "unpaid", receivedQty: 2.125, receivedOn: "2026-11-21" }],
      contacts: [], customerRefunds: [], draftLots: [], version: "book@1", pricing: null,
      state: { roster: ["SX9-ZED"], PRODUCTS: { salt: {} }, PROD_ORDER: ["salt"], OPEN: { v: "v1585", at: "2026-12-01T01:00:00.000Z", count: 0, byKey: {} } } };
    const list = M.vendorList(book, TODAY), lot = ((list && list.lots) || []).find((l) => l.rid === "p095") || {};
    const p = await open(pageWork, { list }), d = p.d;
    try {
      await openRow(p, "lot:p095", "todo"); const card = cardOf(d, "lot:p095"); if (card) await press(p, byAct(card, "lot.change"));
      const sh = sheet(p), from = p.posts.length;
      if (sh) { put(p, byAct(sh, "lot.change-goods"), "2"); await press(p, byAct(sh, "lot.change-send")); }
      const sent = posts(p, from).filter((x) => x.route === AMEND).map((x) => x.body), drafted = sent.length === 1 ? M.makerLedgerAmendment(sent[0], book) : { error: "sent " + sent.length };
      ok(lot.recv === 2.125 && sent.length === 1 && J(sent[0].fields) === J({ receivedQty: 2 }) && J(sent[0].expect) === J({ receivedQty: 2.125 }) && !!drafted.entry && !drafted.error,
        "C11a a lot received to a third place is read at four, and the Change sheet's lowered Goods received names the units it was read with as the Desk holds them, so the Desk drafts it rather than refuse it as moved: "
          + J({ recv: lot.recv, sent: sent.map((b) => ({ fields: b.fields, expect: b.expect })), drafted: drafted.error || "drafted" }));
    } finally { p.w.close(); }
  });
  await guarded("C11b", async () => {
    const p = await open(pageWork, { extra: (route, body) => (route === AMEND && body.kind === "Correction" && body.expect && body.expect.receivedQty === 4
      ? { refuse: "The lot's units received moved since it was read (5 unit, not 4). Send it again to set them from 5.", detail: { stale: true, received: 5 } } : undefined) }), d = p.d;
    try {
      await openRow(p, "lot:p075", "open"); await press(p, byAct(cardOf(d, "lot:p075"), "lot.change"));
      const sh = sheet(p), from = p.posts.length;
      put(p, byAct(sh, "lot.change-goods"), "2"); await press(p, byAct(sh, "lot.change-send"));
      const first = t(sh.querySelector('.amb-sheet__foot [role="status"]'));
      await press(p, byAct(sh, "lot.change-send"));
      const sent = posts(p, from).filter((x) => x.route === AMEND).map((x) => ({ fields: x.body.fields, expect: x.body.expect }));
      ok(J(sent) === J([{ fields: { receivedQty: 2 }, expect: { receivedQty: 4 } }, { fields: { receivedQty: 2 }, expect: { receivedQty: 5 } }]) && !sheet(p),
        "C11b a lowered Goods received refused as moved takes the Desk's own figure, so Send again names the units the Desk now holds and goes: " + J({ first, sent }));
    } finally { p.w.close(); }
  });

  /* ---- O: the list ---- */
  await guarded("O1-O6", async () => {
    const p = await open(pageWork), d = p.d;
    try {
      await toOrders(p, "todo");
      const bar = () => [...d.querySelectorAll("#ofil button[data-f]")].map((b) => b.getAttribute("data-f") + ":" + t(b.querySelector(".amb-filter__word")) + ":" + t(b.querySelector(".amb-segment__count")) + ":" + b.getAttribute("data-act"));
      const todoBar = bar(), choose = async (f) => { await press(p, d.querySelector('#ofil button[data-f="' + f + '"]')); return rows(d, "todo").map((r) => r.id); };
      const purch = await choose("purchases"), sales = await choose("sales"), pressed = [...d.querySelectorAll("#ofil button[data-f]")].filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.getAttribute("data-f"));
      await choose("all");
      await toOrders(p, "open"); const openBar = bar();
      ok(J(todoBar) === J(["all:All:10:orders.side-all", "sales:Sales:7:orders.side-sales", "purchases:Purchases:3:orders.side-purchases"]) && J(purch) === J(["lot:p070", "lot:p071", "lot:p073"])
        && sales.length === 7 && sales.every((x) => !/^lot:/.test(x)) && J(pressed) === J(["sales"]) && J(openBar.map((x) => x.split(":")[2])) === J(["6", "3", "3"]),
      "O1 the filters All, Sales and Purchases are counted for the part in view and narrow the list to that side: " + J({ todoBar, purch, sales, pressed, openBar }));
      await toOrders(p, "todo");
      const todo = rows(d, "todo"), open = (await toOrders(p, "open"), rows(d, "open"));
      const sideOk = todo.concat(open).every((r) => { const s = /^lot:/.test(r.id) ? "Purchase" : "Sale"; return r.sub.endsWith(" · " + s) && r.sub.split(" · ").filter((x) => x === "Sale" || x === "Purchase").length === 1 && r.aria.startsWith(s + ", "); });
      const p70 = todo.find((r) => r.id === "lot:p070") || {}, p71 = todo.find((r) => r.id === "lot:p071") || {}, s1 = todo.find((r) => r.id === "ord-p1") || {};
      ok(sideOk && p70.sub === "Late · 12.5 units due 24 Nov · Purchase" && /amb-neg/.test(p70.tone) && p71.sub === "To pay · Purchase" && s1.sub === "Placed · collect 2 units · Sale"
        && p70.aria === "Purchase, SD5-NOR, Salt, 12.5 units, Late, RM 650",
      "O2 each row's second line ends with Sale or Purchase, once, after its reason (Late in the loss colour), and its link says the side first: " + J({ p70, p71: p71.sub, s1: s1.sub, sideOk }));
      /* review round 1: the canvas OrdersPhone lists To do's purchases first, Late and To pay over the sales */
      const todoIds = todo.map((r) => r.id);
      ok(J(todoIds.slice(0, 3)) === J(["lot:p070", "lot:p071", "lot:p073"]) && todoIds.length === 10 && todoIds.slice(3).every((x) => !/^lot:/.test(x)),
        "O7 To do files its purchases ahead of its sales, as the canvas OrdersPhone draws them: " + J(todoIds));
      /* the side never gives way: it is its own span, last, which the site layer keeps whole while the words before it take the ellipsis (a row is narrow at 390, and the side was cut off) */
      const subs = [...d.querySelectorAll("#makerOrderList li.ordcard .amb-row__sub")], cs = (n) => p.w.getComputedStyle(n);
      const pinned = subs.length > 0 && subs.every((s) => { const w = s.firstElementChild, sd = s.lastElementChild; return s.children.length === 2 && w.className === "ordsub__what" && sd.className === "ordsub__side"
        && /^ · (Sale|Purchase)$/.test(sd.textContent) && cs(s).display === "flex" && cs(sd).flexShrink === "0" && cs(sd).whiteSpace === "pre" && cs(w).overflowX === "hidden" && cs(w).textOverflow === "ellipsis" && cs(w).minWidth === "0px"; });
      ok(pinned, "O2b the side is the second line's own last span, kept whole (flex none) while the words before it take the ellipsis: " + J(subs.slice(0, 2).map((s) => [s.className, [...s.children].map((c) => c.className + "|" + c.textContent + "|" + cs(c).flexShrink + "|" + cs(c).overflowX)])));
      const hs = heads(d, "open"), under = (h) => [...d.querySelectorAll('#makerOrderList section[data-in="orders.open"][aria-label="' + h + '"] li.ordcard')].map((r) => r.getAttribute("data-rowof") + "|" + t(r.querySelector(".amb-row__sub")));
      const anyWaiting = !!d.querySelector('#makerOrderList [data-rowof^="lot:"][data-rowof*="2026-12-04"]') || [...d.querySelectorAll("#makerOrderList li.ordcard")].some((r) => /^lot:(null|$)/.test(r.getAttribute("data-rowof")));
      ok(J(hs) === J(["Ordered", "On the way", "Ready", "Goods part received"]) && J(under("Ordered")) === J(["lot:p072|30 units · expected 09 Dec · Purchase"])
        && J(under("On the way")) === J(["lot:p074|40 units · expected 05 Dec · Purchase"]) && J(under("Goods part received")) === J(["lot:p075|4 of 12 units · expected 12 Dec · Purchase"])
        && under("Ready").length === 3 && !anyWaiting,
      "O3 Open's heads go a step at a time, a purchase's beside a sale's (Ordered, On the way, Ready, Goods part received), each row under its head without the stage word; a lot waiting under Approve is not listed: "
        + J({ hs, ordered: under("Ordered"), onway: under("On the way"), part: under("Goods part received") }));
      const find = async (v, part) => { const q = d.getElementById("oq"); put(p, q, v); await q2(p); return rows(d, part).map((r) => r.id); };
      const f1 = await find("sd5-nor", "todo"), f2 = await find(" CX1-ZED ", "open"); await find("", "open");
      ok(J(f1) === J(["lot:p070"]) && J(f2) === J(["lot:p072", "ord-r1", "ord-r2", "ord-r3"]) && d.getElementById("oq").getAttribute("placeholder") === "A code",
        "O4 the find field takes a code on either side, case and spaces aside, a sale's and a purchase's alike: " + J({ f1, f2 }));
      await toOrders(p, "todo"); const f3 = await find("SD5-NOR", "todo"); await find("", "todo");
      const pace = (id, part) => { const r = rows(d, part).find((x) => x.id === id); return r && r.pace ? [...r.pace.querySelectorAll("progress")].map((g) => g.getAttribute("value") + "/" + g.getAttribute("max")) : null; };
      const pc75 = pace("lot:p075", "open"), pc72 = pace("lot:p072", "open"), pc70 = pace("lot:p070", "todo");
      ok(J(f3) === J(["lot:p070"]) && J(pc75) === J(["4/12", "300/600"]) && pc72 === null && J(pc70) === J(["0/12.5", "650/650"]),
        "O5 a purchase row carries the pace, goods then money, once goods or money has moved, and none before: " + J({ f3, pc75, pc72, pc70 }));
      const leadTodo = t(d.getElementById("makerReviewStatus"));
      await toOrders(p, "open"); const leadOpen = t(d.getElementById("makerReviewStatus"));
      ok(leadTodo === "RM 930 waits on you and RM 152 is yours to pay; RM 110 more on their yes." && leadOpen === "RM 300 owed on 3 open orders; 3 purchases to come.",
        "O6 To do's line says what is his to pay beside what waits on him, and Open's the purchases to come: " + J({ leadTodo, leadOpen }));
      /* a vendor page's Their orders opens Orders found by its code */
      enter(d, "vendors", "vendors"); await q2(p);
      const vr = byAct(d, "vend.open", "a:SP2-LUM"); if (vr) await press(p, vr);
      const their = byAct(d.getElementById("vopen"), "vend.orders", "SP2-LUM"); if (their) await press(p, their);
      const where = d.querySelector('.aparts[data-place="orders"] [aria-pressed="true"]'), found = rows(d, "todo").map((r) => r.id);
      ok(!!their && !d.getElementById("oOrders").hidden && where && where.getAttribute("data-part") === "todo" && d.getElementById("oq").value === "SP2-LUM" && J(found) === J(["lot:p071"]),
        "O4b a vendor page's Their orders opens Orders found by its code, in the part holding its first order: " + J({ part: where && where.getAttribute("data-part"), q: d.getElementById("oq").value, found }));
    } finally { p.w.close(); }
  });

  /* review round 1: Done's settled figure is the sales' money received; a purchase done is money he paid out, said apart (a done sale of RM 200 beside p076's RM 1,060 read RM 1,260 settled) */
  await guarded("O8", async () => {
    const DONE = { rid: "s901", party: "CX1-ZED", product: "salt", qty: 2, total: 200, delivery: 0, owed: 0, stage: "done", date: "2026-11-28" };
    const p = await open(pageWork, { review: (j) => ({ ...j, rows: [DONE] }) }), alone = await open(pageWork);
    try {
      await toOrders(p, "done"); await toOrders(alone, "done");
      const both = t(p.d.getElementById("makerReviewStatus")), lots = t(alone.d.getElementById("makerReviewStatus"));
      const shown = rows(p.d, "done").map((r) => r.id);
      ok(both === "RM 200 settled on 1 done order shown; 1 purchase received and paid." && lots === "1 purchase received and paid." && J(shown.slice().sort()) === J(["lot:p076", "row:s901"]),
        "O8 Done's line sums the sale alone as settled and says the purchase apart, never adding the RM 1,060 paid out to the RM 200 received: " + J({ both, lots, shown }));
    } finally { p.w.close(); alone.w.close(); }
  });

  /* ---- N: Needs you and the rail ---- */
  await guarded("N", async () => {
    const p = await open(pageWork), d = p.d;
    try {
      const card = (k) => d.querySelector('#nlist [data-need="' + k + '"]');
      const say = (k) => { const c = card(k); if (!c) return null; const f = c.querySelector(".amb-task__figures"); return [c.getAttribute("data-kind"), t(c.querySelector(".nkind")).split(" · ")[0], t(c.querySelector(".amb-task__head .amb-chip")),
        c.querySelector(".amb-task__head .amb-chip").className.replace("amb-chip", "").trim(), f ? t(f.querySelector(".amb-stat__label")) + " " + t(f.querySelector(".amb-stat__value")) : "", t(c.querySelector(".ngo"))]; };
      const got = { p070: say("lot:p070"), p074: say("lot:p074"), p071: say("lot:p071"), p073: say("lot:p073") }, none = ["lot:p072", "lot:p075", "lot:p076", "lot:p077", "lot:p078"].filter((k) => card(k));
      ok(J(got) === J({ p070: ["purchases", "Purchase", "Overdue", "amb-chip--neg", "Goods due 12.5 units", "Goods received"], p074: ["purchases", "Purchase", "Due", "amb-chip--warn", "Goods due 40 units", "Goods received"],
        p071: ["purchases", "Purchase", "Due", "amb-chip--warn", "To pay RM 152", "Money paid"], p073: ["purchases", "Purchase", "Due", "amb-chip--warn", "Goods due 2 units", "Goods received"] }) && none.length === 0
        && !card("lot:p070").querySelector(".amb-stat__label") === false && ![...d.querySelectorAll("#nlist [data-need^='lot:'] .amb-stat__label")].some((x) => t(x) === "Amount"),
      "N1 Needs you's purchase cards, in the Action card's one shape: Overdue past the expected day, Due when expected today, To pay once the goods are in, each with its figure and the card's own pill; none for a lot still to come on a later day, done or ended: "
        + J({ got, none }));
      const rail = () => +((d.querySelector('[data-count="orders"]') || {}).textContent || 0);
      const lead = t(d.getElementById("nCount"));
      const bare = await open(pageWork, { list: VENDOR_LIST_BARE });
      let railBare = -1; try { railBare = +((bare.d.querySelector('[data-count="orders"]') || {}).textContent || 0); } finally { bare.w.close(); }
      ok(rail() - railBare === 6 && /RM 152 to pay/.test(lead),
        "N2 the rail's Orders count is every open order on both sides, the six lots in To do and Open on top of the sales (Ask A), and Needs you's lead says what is to pay: " + J({ withLots: rail(), sales: railBare, lead }));
    } finally { p.w.close(); }
  });

  /* review round 1: a failed read of the purchases was swallowed, Orders and Needs you showing the sales alone with nothing said */
  await guarded("N3", async () => {
    let failing = true;
    const p = await open(pageWork, { extra: (route) => (failing && route === "/all/maker/vendors" ? { refuse: "fixture: the Desk could not be reached" } : undefined) }), d = p.d;
    try {
      const banner = () => { const f = d.getElementById("nFail"); return f && !f.hidden ? t(f.querySelector(".nfail__what")) : ""; };
      const needSaid = banner();
      await toOrders(p, "todo");
      const leadFail = t(d.getElementById("makerReviewStatus")), rowsFail = rows(d, "todo").map((r) => r.id);
      failing = false;
      await p.w.__owner("tickPlace()"); await q2(p);
      const leadOk = t(d.getElementById("makerReviewStatus")), rowsOk = rows(d, "todo").map((r) => r.id), needOk = banner();
      /* and a tick's read that fails after one got through: said again, the purchases last read still drawn */
      failing = true;
      await p.w.__owner("tickPlace()"); await q2(p);
      const leadAgain = t(d.getElementById("makerReviewStatus")), lotsAgain = rows(d, "todo").filter((r) => /^lot:/.test(r.id)).length;
      ok(needSaid === "Couldn't read purchases." && leadFail === "RM 930 waits on you, RM 110 more on their yes. Purchases could not be read." && rowsFail.every((x) => !/^lot:/.test(x))
        && leadOk === "RM 930 waits on you and RM 152 is yours to pay; RM 110 more on their yes." && rowsOk.filter((x) => /^lot:/.test(x)).length === 3 && needOk === ""
        && leadAgain === "RM 930 waits on you and RM 152 is yours to pay; RM 110 more on their yes. Purchases could not be read." && lotsAgain === 3,
      "N3 a read of the purchases that failed is said on Needs you's banner and after Orders' lead, the next read that gets through forgets it and draws the purchases, and a tick's read that fails is said again: "
        + J({ needSaid, leadFail, leadOk, needOk, leadAgain, lotsAgain, lots: rowsOk.filter((x) => /^lot:/.test(x)) }));
    } finally { p.w.close(); }
  });

  /* review round 1: nothing said a move sent on a lot waited under Approve, so the pill stayed and invited the same send again */
  await guarded("H1", async () => {
    const amendOf = (id, rid, kind, party, product, qty, total, more) => ({ id, status: "pending", collection: "purchases", product, qty, total, amends: rid, amendKind: kind,
      entry: { type: "BUY", party, date: TODAY, payload: { mode: "amend", direction: "BUY", rid, kind, date: TODAY, ...more } }, row: { rid, supplier: party, product, qty, total },
      cost: { total: 0 }, flags: [] });
    const waiting = [amendOf("2026-12-05T03:00:00.000Z", "p071", "Payment", "SP2-LUM", "oil", 20, 152, { cash: 152 }), amendOf("2026-12-05T03:01:00.000Z", "p070", "Receipt", "SD5-NOR", "salt", 12.5, 650, { movedUnits: 12.5 })];
    const p = await open(pageWork, { review: (j) => ({ ...j, drafts: j.drafts.concat(waiting) }) }), d = p.d;
    try {
      await toOrders(p, "todo");
      const row = (id) => { const r = rows(d, "todo").find((x) => x.id === id); const li = d.querySelector('#makerOrderList li.ordcard[data-rowof="' + id + '"]');
        return r ? [r.sub, /amb-neg/.test(r.tone) ? "loss" : /ordwhy/.test(r.tone) ? "why" : "", li && li.querySelector('[data-act="order.move"]') ? t(li.querySelector('[data-act="order.move"]')) : "none"] : null; };
      const r71 = row("lot:p071"), r70 = row("lot:p070"), r73 = row("lot:p073"), lead = t(d.getElementById("makerReviewStatus"));
      const c71 = await openRow(p, "lot:p071", "todo"), said = c71 && c71.querySelector("[data-lot-held]");
      const card71 = { pill: !!(c71 && c71.querySelector('[data-act="lot.pill"]')), change: !!(c71 && byAct(c71, "lot.change")), said: said ? t(said) : "" };
      const c73 = await openRow(p, "lot:p073", "todo"), pill73 = !!(c73 && c73.querySelector('[data-act="lot.pill"]')) && !c73.querySelector("[data-lot-held]");
      enter(d, "needs", "todo"); await q2(p);
      const needs = ["lot:p070", "lot:p071", "lot:p073"].filter((k) => d.querySelector('#nlist [data-need="' + k + '"]'));
      ok(J(r71) === J(["Waits under Approve · Purchase", "why", "none"]) && J(r70) === J(["Waits under Approve · 12.5 units due 24 Nov · Purchase", "why", "none"])
        && J(r73) === J(["Goods short · 2 units short · Purchase", "why", "Goods received"]) && lead === "RM 930 waits on you, RM 110 more on their yes."
        && !card71.pill && card71.change && card71.said === "A move on this purchase waits under Approve. Decide it there first." && pill73 && J(needs) === J(["lot:p073"]),
      "H1 a lot with a move waiting under Approve says so on its row in place of its reason and draws no move, its card says why and offers no pill (Change stays), its money is not his to pay, and Needs you draws no card for it; a lot with none is as it was: "
        + J({ r71, r70, r73, lead, card71, pill73, needs }));
      /* review round 2 (H2): Change stays, so its sheet holds what the pill would have sent: nothing before Approve refuses a second Receipt on the same rid. p070's Receipt of 12.5 units waits */
      await openRow(p, "lot:p070", "todo"); await press(p, byAct(cardOf(d, "lot:p070"), "lot.change"));
      const sh = sheet(p), L = sh ? labels(sh) : [], heldSaid = sh ? t(sh.querySelector(".amb-sheet__body [data-lot-held]")) : "";
      ok(J(L) === J(["Units", "Price, RM", "Freight, RM", "Expected"]) && heldSaid === "A move on this purchase waits under Approve. Decide it there first to change Paid now, Goods received or the other fields.",   /* 06 Dec 2026, Vendors part 8, review round 1: Other fields is held too, the notice says so */
        "H2 the Change sheet of a lot whose move waits under Approve draws Units, Price, Freight and Expected, not Paid now or Goods received, and says why: " + J({ L, heldSaid }));
      const from = p.posts.length;
      if (sh) { put(p, byAct(sh, "lot.change-goods"), "12.5"); put(p, byAct(sh, "lot.change-paid"), "100"); await press(p, byAct(sh, "lot.change-send")); }
      const none = posts(p, from).length, firstSaid = sh ? t(sh.querySelector('.amb-sheet__foot [role="status"]')) : "";
      if (sh) { put(p, byAct(sh, "lot.change-freight"), "7"); await press(p, byAct(sh, "lot.change-send")); }
      const sent = posts(p, from).map((x) => { const b = { ...x.body }; delete b.at; return [x.route, b]; });
      ok(none === 0 && firstSaid === "Change a figure first." && J(sent) === J([[AMEND, { rid: "p070", kind: "Correction", date: TODAY, fields: { freight: 7 } }]]),
        "H2 and its Send sends no Receipt and no Payment, whatever a held field holds: the goods and the money alone send nothing, and with a term changed the Correction goes alone: " + J({ none, firstSaid, sent }));
      /* 06 Dec 2026, Vendors part 8, review round 1 (H2c): Other fields opens Change a row, where cash paid and units received are sent again as a Fulfilment, the road this sheet shuts while a move waits, so it is not offered here either; a lot with no move waiting offers it */
      const heldOther = !!(sh && byAct(sh, "lot.other"));
      if (sh) { await press(p, byAct(sh, "vend.sheet-close")); }
      await openRow(p, "lot:p073", "todo"); await press(p, byAct(cardOf(d, "lot:p073"), "lot.change"));
      const sh73 = sheet(p), freeOther = !!(sh73 && byAct(sh73, "lot.other"));
      ok(!!sh && !heldOther && freeOther, "H2c the Change sheet of a lot whose move waits under Approve offers no Other fields, and a lot with none waiting offers it: " + J({ heldOther, freeOther }));
    } finally { p.w.close(); }
  });

  /* ---- T: the tap refuses a stale payment on a lot ---- */
  await guarded("T1", async () => {
    const { makerLedgerAmendment } = await import("../src/maker-inputs.js");
    const R = await import("../src/book-read.js");
    const V = "v1585", ID = (n) => new Date(Date.UTC(2031, 2, 2, 10, 0, n)).toISOString();
    const fb = () => { const b = frozenBook(); b.roster.push("VX9-AAA"); b.purchases.push({ rid: "p904", supplier: "VX9-AAA", product: "salt", date: "2031-03-01", qty: 10, total: 500, cash: 200, status: "partial", receivedQty: 10, receivedOn: "2031-03-01" }); return b; };
    const derived = { OPEN: { v: V, at: "2026-12-01T01:00:00.000Z", count: 0, byKey: {} }, TERMS: { creditDays: 7 }, REWARD: { stated: {} }, STOCK: { today: "2026-12-01", books: {} } };
    const pricing = { v: V, floors: { salt: { 1: 60 } }, sizes: [0.5, 1], byProduct: { salt: {}, oil: {}, candy: {}, rice: {} } };
    const bookOf = async () => {
      const B = new Book(objectState(), {}); let n = 0;
      B.clock = () => "2026-12-01T10:00:" + String(10 + (n++ % 50)).padStart(2, "0") + ".000Z";
      const call = async (path, init) => { const r = await B.fetch(new Request("https://book" + path, init)); return { status: r.status, ...(await r.json()) }; };
      await B.fetch(new Request("https://book/load", { method: "POST", body: J({ rev: "r", book: fb(), pricing, derived, v: V, stamped: "06 Dec 2026, 10:00 KL" }) }));
      return { call, tap: (items) => call("/tap", { method: "POST", body: J({ items, day: "2031-03-02", v: V }) }), read: () => call("/read") };
    };
    const A = await bookOf(), fresh = R.bookOf({ ...(await A.read()), source: "book", rev: 1, derivedRev: 1 });
    const item = (r) => ({ id: r.entry.at, status: "approved", collection: r.draft.collection, amends: r.draft.amends, amendKind: r.draft.amendKind, row: r.draft.row, entry: r.entry });
    /* two payments of RM 300 on the lot, each measured on it at RM 200 paid (the card's body, the Worker's own read): one booked first, the other then reaches a lot already paid in full */
    const pay = (n) => makerLedgerAmendment({ at: ID(n), rid: "p904", kind: "Payment", date: "2031-03-02", cash: 300 }, fresh), a = pay(40), b = pay(41);
    const first = await A.tap([item(a)]), second = await A.tap([item(b)]);
    const C = await bookOf(), alone = await C.tap([item(b)]);
    const lotNow = R.bookOf({ ...(await A.read()), source: "book", rev: 1, derivedRev: 1 }).purchases.find((x) => x.rid === "p904") || {};
    ok(!a.error && !b.error && a.draft.row.cash === 200 && b.draft.row.cash === 200 && first.ok === true && second.ok !== true
      && /RM 300 reached this row after the payment was measured \(RM 200 paid then, RM 500 now\)/.test(J(second.refused || second.error || "")) && lotNow.cash === 500 && alone.ok === true,
    "T1 the tap refuses a payment on a lot measured before other money reached it: two RM 300 payments drafted at RM 200 paid, the first books and the second is refused by payFault through bookEntry and planBatch, the lot left at RM 500; the same payment alone books: "
      + J({ a: a.error || a.draft.row.cash, first: first.ok, second: second.refused || second.error, lot: lotNow.cash, alone: alone.ok }));
  });

  /* ---- D: the display audits ---- */
  await guarded("D1", async () => {
    const p = await open(pageWork), d = p.d;
    try {
      const states = [];
      await openRow(p, "lot:p070", "todo"); states.push(["a purchase's card", actAudit(d)]);
      await press(p, byAct(cardOf(d, "lot:p070"), "lot.pill")); states.push(["Goods received", actAudit(d)]); await press(p, byAct(d, "vend.sheet-close"));
      await press(p, byAct(cardOf(d, "lot:p070"), "lot.change")); states.push(["Change", actAudit(d)]); await press(p, byAct(d, "vend.sheet-close"));
      await openRow(p, "lot:p071", "todo"); await press(p, byAct(cardOf(d, "lot:p071"), "lot.pill")); states.push(["Money paid", actAudit(d)]); await press(p, byAct(d, "vend.sheet-close"));
      enter(d, "needs", "todo"); await q2(p); states.push(["Needs you with purchases", actAudit(d)]);
      const lacking = states.flatMap(([n, a]) => a.missing.map((m) => n + ": " + m)), clashing = states.flatMap(([n, a]) => a.clashes.map((m) => n + ": " + m));
      const listed = docActs() || [], drawn = new Set(states.flatMap(([, a]) => [...a.acts]).filter((a) => !/[.]cancel-retained$/.test(a))), absent = [...drawn].filter((a) => !listed.includes(a));
      const mine = ["lot.pill", "lot.change", "lot.cancel", "lot.never", "lot.note", "lot.vendor", "lot.goods-units", "lot.goods-on", "lot.goods-ontime", "lot.goods-quality", "lot.goods-short", "lot.goods-note", "lot.goods-send",
        "lot.change-paid", "lot.change-goods", "lot.change-units", "lot.change-total", "lot.change-freight", "lot.change-expected", "lot.change-send", "lot.pay-cash", "lot.pay-on", "lot.pay-send", "need.lot", "orders.find", "orders.side-purchases", "need.kind.purchases"];
      ok(lacking.length === 0 && clashing.length === 0 && absent.length === 0 && mine.every((a) => drawn.has(a)),
        "D1 every control of a purchase's card, its three sheets and Needs you's purchase cards carries a data-act, none shares one inside its card, and each is in the table of acts in docs/STATEMENTS.md: "
          + J({ lacking, clashing, absent, missing: mine.filter((a) => !drawn.has(a)) }));
    } finally { p.w.close(); }
  });
  await guarded("D4", async () => {
    /* THE RECIPES ARE WORN: every class a purchase's row, card and three sheets draw is Ambient's, the site layer's, one a sale's card draws too (the order card is one function), or a named hook of the purchase that no rule styles */
    const { AMB_CSS, SITE_CSS } = await import("../stmt/statement-css.js");
    const p = await open(pageWork), d = p.d;
    try {
      const known = new Set([...(AMB_CSS + SITE_CSS).matchAll(/\.([a-zA-Z][\w-]*)/g)].map((m) => m[1]));
      const classesIn = (nodes) => new Set(nodes.filter(Boolean).flatMap((n) => [n, ...n.querySelectorAll("*")]).flatMap((n) => (n.getAttribute && n.getAttribute("class") ? n.getAttribute("class").split(/\s+/) : [])).filter(Boolean));
      const sale = await openRow(p, "ord-r1", "open"), shared = classesIn([sale, ...d.querySelectorAll("#makerOrderList li.ordcard:not([data-rowof^='lot:'])")]);
      await toOrders(p, "todo");
      const used = classesIn([...d.querySelectorAll('#makerOrderList [data-rowof^="lot:"]')]);
      for (const [id, act] of [["lot:p070", "lot.pill"], ["lot:p070", "lot.change"], ["lot:p071", "lot.pill"]]) {
        const c = await openRow(p, id, "todo"); for (const x of classesIn([c])) used.add(x);
        await press(p, byAct(c, act)); for (const x of classesIn([sheet(p)])) used.add(x); await press(p, byAct(d, "vend.sheet-close"));
      }
      const HOOKS = ["olotlog", "olotlog__list", "lot-rate"];
      /* the hooks of the builders a purchase reuses: the Vendors sheet and its Add a note group (vSheetOpen, partyNotes), and Record's stepper and option tiles (makerWheel, makerTiles) */
      const BUILT = ["vsheet", "asheet", "anoteact", "mrow", "maker-tiles"];
      const unknown = [...used].filter((c) => !known.has(c) && !shared.has(c) && !HOOKS.includes(c) && !BUILT.includes(c)), stale = HOOKS.filter((c) => !used.has(c));
      ok(used.size > 40 && unknown.length === 0 && stale.length === 0,
        "D4 the recipes are worn: every class a purchase's row, card and sheets draw is Ambient's, the site layer's or the sale card's own, apart from " + HOOKS.length + " named hooks that carry no rule, each drawn: " + J({ unknown, stale, n: used.size }));
    } finally { p.w.close(); }
  });
  await guarded("D2", async () => {
    const holds = (q, px) => q.split(",").some((one) => { const fs = one.split(/\band\b/).map((x) => x.trim()).filter(Boolean);
      return fs.length > 0 && fs.every((f) => { const x = /^\(\s*(min|max)-width\s*:\s*([\d.]+)px\s*\)$/.exec(f); return !!x && (x[1] === "min" ? px >= +x[2] : px <= +x[2]); }); });
    const atWidth = (h, px) => h.replace(/@media\s*([^{]+)\{/g, (m, q) => (holds(q, px) ? "@media all{" : "@media " + q.replace(/\(\s*(min|max)-width\s*:\s*([\d.]+)px\s*\)/g, (f, k, v) => ((k === "min" ? px >= +v : px <= +v) ? "(min-width: 0px)" : "(max-width: 0px)")) + "{"));
    const atContainer = (h, px) => h.replace(/@container\s+amb\s*\(([^)]*)\)\s*\{/g, (m, q) => "@media all and (" + q + ") {").replace(/@media all and \((min|max)-width:\s*([\d.]+)px\)\s*\{/g, (m, k, v) => ((k === "min" ? px >= +v : px <= +v) ? "@media all{" : "@media (max-width: 0px){"));
    const TARGETS = 'button, a[href], input:not([type="hidden"]), select, textarea, summary, [role="button"]', px = (v) => (/px$/.test(v) ? parseFloat(v) : v === "0" ? 0 : NaN);
    const seen = {};
    for (const width of [390, 1180, 1440, 1920]) {
      const q = await open(pageWork, { landing: (...a) => atContainer(atWidth(landingPage(...a), width), width) });
      try {
        const dd = q.d, ww = q.w, vis = (n) => { for (let e = n; e && e !== dd.body; e = e.parentElement) { if (e.hidden || ww.getComputedStyle(e).display === "none") return false; } return true; };
        /* a radio's target is the label it stands in (an option tile, a star), which is what a finger meets */
        const target = (c) => (c.matches('input[type="radio"], input[type="checkbox"]') && c.closest("label") ? c.closest("label") : c);
        const measure = (sel) => { const cs = [...dd.querySelectorAll(TARGETS.split(", ").map((x) => sel + " " + x).join(", "))].filter(vis);
          return { n: cs.length, short: cs.filter((c) => { const s = ww.getComputedStyle(target(c)), h = px(s.minHeight), hh = px(s.height); return !(h >= 44 || hh >= 44); }).map((c) => c.getAttribute("data-act") || c.tagName),
            wide: [...dd.querySelectorAll(sel + " *")].filter((n) => { const s = ww.getComputedStyle(n); return px(s.width) > width || px(s.minWidth) > width || /auto|scroll/.test(s.overflowX) && !n.classList.contains("amb-segment"); }).map((n) => n.tagName + "." + n.className) }; };
        await toOrders(q, "todo"); const list = measure("#makerOrderList");
        await openRow(q, "lot:p070", "todo"); const card = measure('#makerReview [data-maker-card="lot:p070"]');
        await press(q, byAct(cardOf(dd, "lot:p070"), "lot.pill")); const goods = measure("#vSheet"); await press(q, byAct(dd, "vend.sheet-close"));
        await press(q, byAct(cardOf(dd, "lot:p070"), "lot.change")); const change = measure("#vSheet"); await press(q, byAct(dd, "vend.sheet-close"));
        await openRow(q, "lot:p071", "todo"); await press(q, byAct(cardOf(dd, "lot:p071"), "lot.pill")); const pay = measure("#vSheet");
        seen[width] = { list, card, goods, change, pay };
      } finally { q.w.close(); }
    }
    const all = (k) => [390, 1180, 1440, 1920].map((w) => seen[w] && seen[w][k]);
    const parts = ["list", "card", "goods", "change", "pay"];
    ok(parts.every((k) => all(k).every((m) => m && m.n > 0 && m.short.length === 0)),
      "D2 every control of the list with purchases, a purchase's card and its three sheets is 44px high by the system's own rule at 390, 1180, 1440 and 1920: " + J(Object.fromEntries(Object.entries(seen).map(([w, s]) => [w, Object.fromEntries(parts.map((k) => [k, s[k] && [s[k].n, s[k].short]]))]))));
    ok(parts.every((k) => all(k).every((m) => m && m.wide.length === 0)),
      "D3 nothing in them is given a width past the screen or scrolls sideways at 390, 1180, 1440 and 1920: " + J(Object.fromEntries(Object.entries(seen).map(([w, s]) => [w, Object.fromEntries(parts.map((k) => [k, s[k] && s[k].wide]))]))));
  });
}
