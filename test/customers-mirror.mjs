/* test/customers-mirror.mjs: VENDORS PART 9, THE MIRROR ON CUSTOMERS (docs/plan-vendors.html, "One idea, two sides" and Part 9; the canvas AccountPhone and AccountWide1180; 07 Dec 2026).
 * The account card is drawn by the same functions as a vendor's page (partyPage and the shared slots PARTY_SLOT.orders, notes and also, Part 5a and 5b) with the customer's side, and gains what the vendor page has:
 *   - an Orders group: the row ("4 open, 62 done"), which opens Orders found by the code, and Order for them, moved into it from Sign-in with its act kept;
 *   - a Notes group: the journal of the code's notes (read with This customer, GET /all/maker/customer-of/<CODE>, which carries the contacts rows of how note) and Add a note, the vendor page's own sheet, sent as one partyNote
 *     edit through the one sender with its name check;
 *   - an Also a vendor row, only for a code the vendors' list holds, which opens that vendor's page, while Also a customer on the vendor page opens the card: one code, two pages.
 * Display only on the page; on the Desk Worker one reading carries one more key (notes). Nothing here prices, books or sends but one note, which waits under Approve. Each check is red under its own mutation
 * (test/customers-mirror.mutations.json):
 *   S1  the reading: This customer carries the code's notes, of how note alone (a delivery mark is a lot's, the Desk's own messages are no note), newest first, only a note's own fields, a resale account's under its owner,
 *       and on a code that is no customer; and the Desk's route reads the contact log on the mirror's road (withContacts)
 *   G1  the groups: the shared groups stand in the vendor page's order on both pages, and the card's own in the canvas's order (Orders after their line waiting, Notes after what prices them, Also a vendor before the end group)
 *   F1  one frame: the card is drawn by partyPage with the side customer and its Orders, Notes and Also by the shared slots, which are the one function each, never a copy on the customer's side
 *   O1  the Orders group: its row and Order for them, the act kept and gone from Sign-in, Order for them opening their page as before, off with its reason for an ID with no account, and a practice account's group holding the action alone
 *   O2  the counts: open, done and ended as Orders files them, none cut (Orders lists fifty a closed stage), a practice order, another customer's, another party's row and a purchase never counted; "None yet" for none; the code compared whole (O2d, Part 9's review: a code that begins with it is not counted, its resale account is)
 *   O3  the row opens Orders found by the code, in the first part that holds one of its orders, on the side of the row (O3b and O3c, Part 9's review: Sales from the card, Purchases from a vendor's page, whatever side was chosen there)
 *   O4  a card drawn before the orders are read says so, and says the figures once they are; Also a vendor comes with the vendors' list, says its new figure in place when the lot moves on (O4d) and goes with it
 *   N1  Notes: newest first, each its day, its code, its kind and its follow-up day, from the one read of This customer; a code that is no customer still shows its notes; a read that failed is said and Add a note stays; no notes
 *       on a practice account and none on a resale account (N1g, Part 9's review)
 *   N2  Add a note: the sheet, the vault shut and open, a name refused as he types and by the sender, one partyNote edit with the code, the words, the day and its moment, the answer on the card it was sent from only
 *   A1  Also a vendor: only for a vendor, what stands between you and it (to pay, else on the way, else on order, else owed back, else its state), its place in the card, opening that vendor's page, and Also a customer opening the card
 *   D1  the measure: the card, its Orders and Notes drawn as each width sees it, 390, 1180, 1440 and 1920: every control is 44px by the system's own rule and nothing is given a width past the screen
 * Every code, figure and word is invented. */
import { readFileSync } from "node:fs";
import { richOwnerPage, byAct, enter } from "./maker-act.mjs";
import { landingPage } from "../stmt/page.js";
import { ORDERS_LIST } from "./vendor-fixtures.mjs";

const J = JSON.stringify;
const NOW = Date.parse("2026-12-05T04:00:00.000Z");
const frozen = (w) => { const Real = w.Date; w.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }; };
const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const clone = (x) => JSON.parse(J(x));
const U1 = "abcd-efgh", U2 = "jkmn-pqrs", U3 = "tvwx-yz23", U4 = "4567-89ab", UT = "0000-0000";
/* the page is handed the roster alone ({code, username}), as the live one is: an account's standing is the sheet's row of that username */
const rosterOnly = (landing) => (a, b, o) => landing(a, b, { ...o, accounts: (o.accounts || []).map((x) => ({ code: x.code, username: x.username })) });

/* the orders of CX1-ZED as the Desk reads them: three open (placed, agreed, ready), sixty done (Orders lists fifty), declined, cancelled and a declined one he must still answer (closed, so counted as ended, though filed
   in To do); a practice order and another customer's, which are no part of its count; and four rows of the book (done twice, ended, paid) beside another party's */
const mk = (id, status, o = {}) => ({ u: U1, product: "salt", delivery: 0, paid: 0, msgs: [], payments: [], history: [], id, status, mode: "collect", qty: 1, total: 100, ...o });
const ORDERS = [
  mk("c-p1", "placed"), mk("c-a1", "acknowledged"), mk("c-r1", "ready"),
  ...Array.from({ length: 60 }, (_, i) => mk("c-d" + String(i).padStart(2, "0"), "done")),
  mk("c-x1", "declined"), mk("c-x2", "declined"), mk("c-x3", "cancelled"), mk("c-x4", "declined", { again: ["pay"] }),
  mk("c-t1", "placed", { test: true }), mk("c-o1", "placed", { u: U3 })
];
const row = (rid, party, stage) => ({ rid, party, product: "salt", qty: 2, total: 200, delivery: 0, owed: 0, stage, date: "2026-11-28" });
const ROWS = [row("s901", "CX1-ZED", "done"), row("s902", "CX1-ZED", "done"), row("s903", "CX1-ZED", "ended"), row("s904", "CX1-ZED", "paid"), row("s905", "CX2-ZED", "confirmed")];
const WANT_COUNT = "4 open, 62 done, 5 ended";
/* the code's notes as This customer carries them, in no order */
const N_OLD = { date: "2026-10-02", how: "note", next: null, note: "Pays on collection.", at: "2026-10-02T01:30:00.000Z" };
const N_NEW = { date: "2026-11-26", how: "note", next: null, note: "Asked about the Raya board.", at: "2026-11-26T03:00:00.000Z" };
const N_MID = { date: "2026-11-20", how: "note", next: "2026-11-29", note: "Collects on Saturdays; asks for the receipt on the order", at: "2026-11-20T10:15:00.000Z" };
const N_ONLY = { date: "2026-11-21", how: "note", next: null, note: "Not a customer yet.", at: "2026-11-21T02:00:00.000Z" };
const CUSTOMER = { customer: true, code: "CX1-ZED", rates: [{ date: "2026-10-01", rate: 100 }, { date: "2026-10-08", rate: 110 }], unitNow: 110, highest: 110, dueIn: 3, loyal: { units: 3, every: 20 }, cost: 58, notes: [N_OLD, N_NEW, N_MID] };

/* the page as drawn for this section: a frozen clock, the orders, the vendors' list (which holds CX1-ZED as a vendor), and This customer's reading of CX1-ZED and of CX4-ZED */
const open = async (pageWork, o = {}) => {
  const p = await richOwnerPage({ pageWork, probe: true, before: frozen, landing: rosterOnly(o.landing || landingPage), sheetAnswer: o.sheetAnswer, failRoutes: o.failRoutes || [],
    review: o.review === undefined ? (j) => ({ ...j, orders: ORDERS, rows: ROWS }) : o.review,
    extra: (route, body) => {
      if (o.extra) { const r = o.extra(route, body); if (r !== undefined) return r; }
      if (route === "/all/maker/vendors") return { ok: true, reading: o.list || ORDERS_LIST };
      const m = /^\/all\/maker\/customer-of\/(.+)$/.exec(route), code = m && decodeURIComponent(m[1]);
      if (code === "CX1-ZED") return { ok: true, reading: o.cust || CUSTOMER };
      if (code === "CX4-ZED") return { ok: true, reading: { customer: false, notes: [N_ONLY] } };
      return undefined;
    } });
  await p.work.quiet(); await p.work.quiet();
  return p;
};
const settle = async (p) => { await p.work.quiet(); await p.work.quiet(); await p.work.quiet(); };
const toCustomers = async (p) => { enter(p.d, "customers", "accounts"); await settle(p); };
const toVendors = async (p) => { enter(p.d, "vendors", "vendors"); await settle(p); };
const openAccount = async (p, u) => { const r = byAct(p.d, "acct.open", "a:" + u); if (!r) return false; r.click(); await settle(p); return true; };
const openVendor = async (p, code) => { const r = byAct(p.d, "vend.open", "a:" + code); if (!r) return false; r.click(); await settle(p); return true; };
const card = (p) => p.d.querySelector("#aopen .oacct");
const vpage = (p) => p.d.querySelector("#vopen .ovendor");
const press = async (p, e) => { e.click(); await settle(p); };
const type = (p, e, v) => { e.value = v; e.dispatchEvent(new p.w.Event("input", { bubbles: true })); e.dispatchEvent(new p.w.Event("change", { bubbles: true })); };
/* the groups of a page by the class each is drawn with */
const GROUPS = ["ahead", "astand", "athread", "aorders", "asign", "amore", "anotes", "abooks", "aprices", "adeliveries", "agive", "astory", "aalso", "aend", "afoot"];
const kids = (page) => [...page.children].map((c) => GROUPS.find((k) => c.classList.contains(k)) || "?");
const SHARED = ["aorders", "anotes", "abooks", "aalso", "aend", "afoot"];
/* the page's own draws wrapped, so what draws a page is read off what it called */
const SPY = `(function(){
  var log=window.__spy=[];
  function wrap(name, f){ return function(){ var r=f.apply(this, arguments); log.push({fn:name, side:arguments[0], arg:arguments[1], ret:r}); return r; }; }
  partyPage=wrap('partyPage', partyPage); partyOpen=wrap('partyOpen', partyOpen);
  ['orders','notes','also'].forEach(function(k){ var f=PARTY_SLOT[k]; PARTY_SLOT[k]=function(c, a, ctx){ var r=f.apply(this, arguments); log.push({fn:'slot:'+k, side:ctx.S===SIDES.vendor?'vendor':ctx.S===SIDES.customer?'customer':'?', arg:a, ret:c}); return r; }; });
  return 'on';
})()`;

export async function run({ ok, pageWork }) {
  const { makerCustomerReadingOf } = await import("../src/maker-inputs.js"), deskW = (await import("../src/worker.js")).default;

  /* ---- S1: the reading ---- */
  {
    const roster = ["CQ5-EEE", "CM6-FFF", "CM6-FFF-R", "SX1-AAA", "CZ7-NIL"];
    const contacts = [
      { date: "2026-11-02", party: "CQ5-EEE", how: "note", next: null, note: "older words", at: "2026-11-02T10:00:00.000Z" },
      { date: "2026-11-26", party: "CQ5-EEE", how: "note", next: "2026-12-05", note: "newer words", at: "2026-11-26T08:00:00.000Z" },
      { date: "2026-11-14", party: "CQ5-EEE", how: "delivery", lot: "a2", onTime: true, quality: 4, short: 2, note: "a mark on a lot", at: "2026-11-14T09:00:00.000Z" },
      { date: "2026-08-06", party: "CQ5-EEE", how: "message", note: "said hello", outcome: "noreply" },
      { date: "2026-11-27", party: "CM6-FFF-R", how: "note", next: null, note: "a resale account's words", at: "2026-11-27T08:00:00.000Z" },
      { date: "2026-11-28", party: "SX1-AAA", how: "note", next: null, note: "a vendor's words", at: "2026-11-28T08:00:00.000Z" }
    ];
    const book = { sales: [{ rid: "s2", customer: "CQ5-EEE", product: "salt", date: "2026-11-02", qty: 1, total: 60 }], purchases: [], customerRefunds: [], contacts, version: "book@7", pricing: null,
      state: { roster, PRODUCTS: { salt: {} }, PROD_ORDER: ["salt"], loans: [] } };
    const read = (code, b = book) => makerCustomerReadingOf(b, code, "2026-12-01");
    const a = read("CQ5-EEE"), r = read("CM6-FFF"), n = read("CZ7-NIL"), s = read("SX1-AAA"), off = read("ZZ9-NONE"), bucket = read("CM6-FFF-R");
    ok(J(a.notes.map((x) => [x.how, x.at])) === J([["note", "2026-11-26T08:00:00.000Z"], ["note", "2026-11-02T10:00:00.000Z"]]) && !J(a.notes).includes("a mark on a lot") && !J(a.notes).includes("said hello"),
      "S1a This customer's reading carries the code's notes, of how note alone, newest first: a delivery mark is a lot's and the Desk's own message is no note: " + J(a.notes.map((x) => [x.how, x.at])));
    /* 07 Dec 2026 (review): a reading that carried no notes fails this check, it does not throw */
    ok(!!a.notes[0] && J(Object.keys(a.notes[0]).sort()) === J(["at", "date", "how", "next", "note"]) && !("party" in a.notes[0]) && !("lot" in a.notes[0]) && a.notes[0].next === "2026-12-05",
      "S1b a note carries its own fields only, never its party: " + J(a.notes[0] && Object.keys(a.notes[0])));
    ok(J(r.notes.map((x) => x.note)) === J(["a resale account's words"]) && J(s.notes.map((x) => x.note)) === J(["a vendor's words"]) && J(n.notes) === J([]) && a.customer === false && n.customer === false,
      "S1c a resale account's note stands under its owner's code, a code that is no customer still carries its notes (this one a vendor's), and a code with none carries an empty list: " + J([r.notes.length, s.notes.length, n.notes]));
    ok(off.error === "Choose a party on the roster." && !("notes" in off) && bucket.error === "Name the account by its code." && !("notes" in bucket),
      "S1d a code off the roster and a bucket are refused with no notes in the answer: " + J([off, bucket]));
    /* the Desk's route, on the mirror's road: the contact log is read from entry, as the vendors' route reads it */
    const KEY = "k".repeat(40), env = { COUNTER_MAKER_KEY: KEY }, noop = async () => ({ meta: { changes: 0 } });
    const state = { roster, PRODUCTS: { salt: {} }, PROD_ORDER: ["salt"] };
    const mirror = { prepare(q) {
      const all = async (b) => /FROM entry/.test(q) ? { results: ({ sales: book.sales, purchases: [], contacts }[b] || []).map((x) => ({ doc: J(x) })) }
        : /FROM state/.test(q) ? { results: Object.entries(state).map(([k, v]) => ({ key: k, doc: J(v) })) } : { results: [] };
      const first = async () => (/FROM snapshot/.test(q) ? { v: "v1999", stamped: null } : null);
      return { bind: (...x) => ({ all: () => all(x[0]), first, run: noop }), all: () => all(null), first, run: noop };
    } };
    const ask = async (path, init = {}) => { try { const rs = await deskW.fetch(new Request("https://desk.test" + path, init), { ...env, SALT_LEDGER: mirror }, { waitUntil() {} }); return { status: rs.status, body: await rs.json().catch(() => null) }; } catch (e) { return { status: 599, body: null }; } };
    const now = Date.now; Date.now = () => Date.parse("2026-12-01T17:00:00Z");
    let one, reward;
    try { one = await ask("/_internal/maker/customer-of/CQ5-EEE", { headers: { "X-Counter-Maker-Key": KEY } }); reward = await ask("/_internal/maker/reward-of/CQ5-EEE", { headers: { "X-Counter-Maker-Key": KEY } }); } finally { Date.now = now; }
    ok(one.status === 200 && one.body.ok === true && J(one.body.reading.notes.map((x) => x.note)) === J(["newer words", "older words"]) && !("notes" in (reward.body.reading || {})),
      "S1e through the Desk's route on the mirror's road the reading carries the notes read from the contact log, and the reward reading is as it was, with none: " + J([one.status, one.body && one.body.reading && one.body.reading.notes, reward.status]));
  }

  /* ---- the page ---- */
  const p = await open(pageWork), d = p.d, w = p.w, V = (js) => w.__owner(js);
  await toCustomers(p);
  await openAccount(p, U1);
  const c1 = card(p);

  /* ---- G1: the groups' order ---- */
  const cardKids = kids(c1);
  const shared = (ks) => ks.filter((k) => SHARED.includes(k));
  await toVendors(p); await openVendor(p, "CX1-ZED");
  const vendKids = kids(vpage(p));
  const at = (k) => cardKids.indexOf(k);
  ok(!!c1 && J(shared(cardKids)) === J(shared(vendKids)) && J(shared(vendKids)) === J(SHARED) && !cardKids.includes("?"),
    "G1a the groups both pages draw stand in the same order on both, Orders, Notes, Loans, Also, the end group and the foot: " + J([shared(cardKids), shared(vendKids)]));
  ok(at("astand") < at("aorders") && at("aorders") < at("asign") && at("asign") < at("amore") && at("amore") < at("anotes") && at("anotes") < at("abooks") && at("abooks") < at("agive") && at("agive") < at("astory") && at("astory") < at("aalso") && at("aalso") < at("aend") && at("aend") < at("afoot"),
    "G1b the card's own groups stand where the canvas draws them: Orders after Where it stands and their line waiting and before Sign-in, Notes after what prices them and before Loans, Also a vendor after Sign-ins and before the end group: " + J(cardKids));

  /* ---- F1: one frame ---- */
  const same = await V("PARTY_SLOT.orders===partyOrders&&PARTY_SLOT.notes===partyNotes&&PARTY_SLOT.also===partyAlso&&!SIDES.customer.slots.orders&&!SIDES.customer.slots.notes&&!SIDES.customer.slots.also&&SIDES.customer.order.indexOf('orders')>=0&&SIDES.customer.order.indexOf('notes')>=0&&SIDES.customer.order.indexOf('also')>=0");
  w.__owner(SPY);
  const spy = () => w.__spy.splice(0), calls = (log, fn) => log.filter((c) => c.fn === fn);
  await toCustomers(p); spy();
  await press(p, byAct(d, "acct.open", "a:" + U4)); await press(p, byAct(d, "acct.open", "a:" + U1));
  const logC = spy(), pagesC = calls(logC, "partyPage"), slotsC = logC.filter((c) => c.fn.startsWith("slot:")), cardNow = card(p);
  ok(pagesC.length === 2 && pagesC[1].side === "customer" && pagesC[1].ret === cardNow && J(slotsC.slice(-3).map((c) => c.fn + ":" + c.side)) === J(["slot:orders:customer", "slot:notes:customer", "slot:also:customer"])
    && slotsC.slice(-3).every((c) => c.ret === cardNow) && calls(logC, "partyOpen").every((c) => c.side === "customer"),
    "F1a the account card is drawn by partyPage with the side customer, and its Orders, Notes and Also by the shared slots, each given the card it draws into: " + J(logC.map((c) => c.fn + ":" + c.side)));
  await toVendors(p); spy(); await openVendor(p, "CX1-ZED");
  const slotsV = spy().filter((c) => c.fn.startsWith("slot:")).map((c) => c.fn + ":" + c.side);
  ok(J(slotsV) === J(["slot:orders:vendor", "slot:notes:vendor", "slot:also:vendor"]),
    "F1b the vendor's page draws the same three slots, with its side: " + J(slotsV));
  ok(same === true, "F1c the shared slots are the one function each (partyOrders, partyNotes and partyAlso), and the customer's side names them in its order with none of its own: " + same);

  /* ---- O1: the Orders group ---- */
  await toCustomers(p); await openAccount(p, U1);
  {
    const c = card(p), g = c.querySelector(".aorders"), rowO = byAct(g, "acct.orders", "CX1-ZED"), forO = byAct(g, "acct.order-for", "CX1-ZED"), sign = c.querySelector(".asign");
    ok(!!g && t(g.querySelector("h3")) === "Orders" && g.querySelectorAll("li").length === 2 && !!rowO && rowO.classList.contains("amb-setting") && t(rowO.querySelector(".amb-setting__name")) === "Their orders" && !!rowO.querySelector("svg")
      && !!forO && t(forO) === "Order for them" && forO.classList.contains("amb-action") && forO.tagName === "BUTTON" && forO.disabled === false && g.getAttribute("aria-label") === "Orders",
    "O1a the Orders group is the vendor page's: the row Their orders with its chevron and Order for them as an action row, keyed by the code: " + t(g));
    /* 07 Dec 2026 (review): a card with no Order for them, or no Sign-in, fails this check, it does not throw */
    const signActs = sign ? [...sign.querySelectorAll("button")].map((b) => b.getAttribute("data-act")) : [];
    ok(!!sign && !!forO && !byAct(sign, "acct.order-for") && J(signActs) === J(["acct.show-code", "acct.view-as", "acct.sent"]) && forO.closest(".asign") === null,
      "O1b Order for them is gone from Sign-in, which holds Show a code and View as them (and Mark as sent, hidden once sent), and its act is the group's, acct.order-for: " + J(signActs));
    V("window.__for=[]; makerForAccount=function(a){ window.__for.push(a.username); };");
    if (forO) await press(p, forO);
    ok(J(w.__for) === J([U1]), "O1c Order for them opens the account it was drawn for through makerForAccount, as it did from Sign-in: " + J(w.__for));
    /* the card of an ID with no account offers the action off, with its reason, and counts the orders of its code all the same */
    await openAccount(p, U2);
    const cn = card(p), fn = byAct(cn, "acct.order-for", "CX2-ZED"), rn = byAct(cn, "acct.orders", "CX2-ZED");
    ok(!!fn && fn.disabled === true && fn.title === "No account yet" && t(rn) === "Their orders1 open",
      "O1d an ID with no account draws Order for them off, saying No account yet, and its row counts the orders of its code: " + J([fn && fn.disabled, fn && fn.title, t(rn)]));
    await openAccount(p, UT);
    const ct = card(p), gt = ct.querySelector(".aorders");
    ok(!!gt && !byAct(gt, "acct.orders") && J([...gt.querySelectorAll("button")].map((b) => b.getAttribute("data-act"))) === J(["acct.order-for"]) && !byAct(gt, "acct.order-for").hasAttribute("data-key") && !ct.querySelector(".anotes") && !ct.querySelector(".aalso"),
      "O1e a practice account has no code to count against: its Orders group holds the action alone, with no key, and it has no Notes and no Also a vendor: " + J(kids(ct)));
  }

  /* ---- O2: the counts ---- */
  await openAccount(p, U1);
  {
    const rowO = byAct(card(p), "acct.orders", "CX1-ZED"), shown = await V("Object.keys(ordEntries).map(function(k){ return ordEntries[k]; }).filter(function(e){ return codeOfParty(e)==='CX1-ZED'; }).reduce(function(n, e){ var k=e.parts.replace('orders.',''); n[k]=(n[k]||0)+1; return n; }, {})");
    ok(t(rowO.querySelector(".amb-setting__value")) === WANT_COUNT,
      "O2a the row counts open (three orders and a row paid), done (sixty orders and two rows) and ended (declined twice, cancelled, a declined one he must still answer, and a row), as each is filed: " + t(rowO.querySelector(".amb-setting__value")));
    const doneSaid = +((/(\d+) done/.exec(t(rowO)) || [])[1] || 0);
    ok(shown.done === 50 && doneSaid === 62 && doneSaid > shown.done && shown.todo + shown.open > 4,
      "O2b Orders lists fifty of the sixty-two done, and the row says all of them; what Orders lists as open for the code is more than the row's four, since it lists the practice order and the purchase on order, which are no order of theirs: Orders holds " + J(shown) + " against the row's " + t(rowO.querySelector(".amb-setting__value")));
    await openAccount(p, U3);
    const quiet = byAct(card(p), "acct.orders", "CX3-ZED"), other = t(quiet.querySelector(".amb-setting__value"));
    await openAccount(p, U4);
    const none = t(byAct(card(p), "acct.orders", "CX4-ZED").querySelector(".amb-setting__value"));
    ok(other === "1 open" && none === "None yet",
      "O2c another customer's order is counted for that customer alone, and a code with no order says None yet: " + J([other, none]));
    await openAccount(p, U1);
  }

  /* ---- O2d and N1g: a code is compared whole, and a resale account has no notes (07 Dec 2026, Part 9's review) ----
     CX1-ZEDX begins with CX1-ZED and is another customer's, so its order and its row are never counted on CX1-ZED's card; CX1-ZED-R is CX1-ZED's resale account, whose order and row are counted with its owner's; and the
     card of CX1-ZED-R draws no Notes, the Desk refusing to read or file one under a resale account (S1d), so it would say Their notes could not be read for good */
  {
    const U5 = "mnpq-rstu", U6 = "vwxy-z234";
    const roster = [{ code: "CX1-ZEDX", username: U5 }, { code: "CX1-ZED-R", username: U6 }];
    const q = await open(pageWork, {
      landing: (a, b, o2) => landingPage(a, b, { ...o2, accounts: [...(o2.accounts || []), ...roster] }),
      sheetAnswer: (j) => ({ ...j, accounts: [...j.accounts, ...roster.map((r) => ({ ...r, account: true, t: { owed: 0, toGet: 0, refund: 0, pend: 0 }, flag: "clear", seen: { opens: 0 }, sent: null }))] }),
      review: (j) => ({ ...j, orders: [...ORDERS, mk("c-z1", "placed", { u: U5 }), mk("c-z2", "placed", { u: U6 })], rows: [...ROWS, row("s906", "CX1-ZEDX", "confirmed"), row("s907", "CX1-ZED-R", "confirmed")] })
    });
    try {
      await toCustomers(q);
      const said = async (u, code) => { const opened = await openAccount(q, u); const r = opened && byAct(card(q), "acct.orders", code); return r ? t(r.querySelector(".amb-setting__value")) : "(no card)"; };
      const own = await said(U1, "CX1-ZED"), longer = await said(U5, "CX1-ZEDX");
      ok(own === "6 open, 62 done, 5 ended" && longer === "2 open",
        "O2d the code is compared whole: CX1-ZEDX's order and row are no part of CX1-ZED's count, which does hold its resale account's order and row (two more open), and CX1-ZEDX's own card counts its two: " + J([own, longer]));
      const opened = await openAccount(q, U6), c = card(q);
      ok(opened === true && !!c && c.getAttribute("data-acct") === U6 && !c.querySelector(".anotes") && !byAct(c, "acct.note") && !!c.querySelector(".aorders"),
        "N1g a resale account's card draws no Notes and no Add a note (its words stand under its owner's code, and the Desk would refuse the read and the note), and still draws its Orders: " + J([opened, c && kids(c)]));
    } finally { q.w.close(); }
  }

  /* ---- O3: the jump ---- */
  {
    await toCustomers(p); await openAccount(p, U1);
    await press(p, byAct(card(p), "acct.orders", "CX1-ZED"));
    const part = d.querySelector('.aparts[data-place="orders"] [data-part="todo"]'), q = d.getElementById("oq"), found = await V("ordQ");
    ok(!d.getElementById("oOrders").hidden && d.querySelector('.place[data-m="orders"]').getAttribute("aria-current") === "page" && q.value === "CX1-ZED" && found === "cx1-zed" && part.getAttribute("aria-pressed") === "true",
      "O3 the Orders row opens Orders with the code in the find field, in To do, where the first of its orders is: " + J([q.value, found, part.getAttribute("aria-pressed")]));
  }

  /* ---- O3b: the side it opens on (07 Dec 2026, Part 9's review) ---- */
  {
    const picked = (code) => V("Object.keys(ordEntries).map(function(k){ return ordEntries[k]; }).filter(function(e){ return e.parts==='orders.'+partNow&&codeOfParty(e)==='" + code + "'&&ordPick(e); }).map(function(e){ return e.lot?'purchase':'sale'; })");
    enter(d, "orders", "todo"); await settle(p);
    V("ordSideTake('purchases')");   /* Purchases was chosen on Orders: the card's Their orders is their sales, so the list it opens must not be the purchases */
    await toCustomers(p); await openAccount(p, U1);
    await press(p, byAct(card(p), "acct.orders", "CX1-ZED"));
    const fromCard = { side: await V("ordSide"), part: await V("partNow"), picked: await picked("CX1-ZED"), pressed: (d.querySelector('#ofil button[aria-pressed="true"]') || { getAttribute: () => "" }).getAttribute("data-f") };
    ok(fromCard.side === "sales" && fromCard.pressed === "sales" && fromCard.part === "todo" && fromCard.picked.length > 0 && fromCard.picked.every((x) => x === "sale"),
      "O3b the card's Their orders opens Orders on Sales whatever side was chosen there, and the list holds the customer's sales: " + J(fromCard));
    enter(d, "orders", "todo"); await settle(p);
    V("ordSideTake('sales')");   /* and Sales on Orders: a vendor's Their orders is their purchases */
    await toVendors(p); await openVendor(p, "CX1-ZED");
    await press(p, byAct(vpage(p), "vend.orders", "CX1-ZED"));
    const fromVendor = { side: await V("ordSide"), part: await V("partNow"), picked: await picked("CX1-ZED"), pressed: (d.querySelector('#ofil button[aria-pressed="true"]') || { getAttribute: () => "" }).getAttribute("data-f") };
    ok(fromVendor.side === "purchases" && fromVendor.pressed === "purchases" && fromVendor.part === "open" && fromVendor.picked.length > 0 && fromVendor.picked.every((x) => x === "purchase"),
      "O3c a vendor page's Their orders opens Orders on Purchases whatever side was chosen there, in the first part holding one of its purchases (Open, though a sale of the same code waits in To do): " + J(fromVendor));
  }

  /* ---- O4: read after the card is drawn ---- */
  {
    await toCustomers(p);
    V("makerData=null; vList=null;"); await openAccount(p, U1);
    const before = { row: t(byAct(card(p), "acct.orders", "CX1-ZED").querySelector(".amb-setting__value")), also: !!card(p).querySelector(".aalso") };
    enter(d, "needs"); await settle(p); V("loadMaker()"); await settle(p);   /* Needs you reads the orders once a minute at most, so the read is asked for */
    const mid = { row: t(byAct(card(p), "acct.orders", "CX1-ZED").querySelector(".amb-setting__value")), also: !!card(p).querySelector(".aalso") };
    ok(before.row === "Not read yet" && before.also === false && mid.row === WANT_COUNT,
      "O4a a card drawn before the orders are read says Not read yet, and says the figures when they are, in the card already open: " + J([before, mid]));
    await toVendors(p);
    const after = card(p), also = after && after.querySelector(".aalso");
    V("drawVendors()"); await settle(p);   /* the list is read again, as on its tick: the row is neither doubled nor moved */
    ok(!!also && also.nextElementSibling === after.querySelector(".aend") && t(byAct(also, "acct.also", "CX1-ZED")) === "Also a vendorRM 900 on order" && after.querySelectorAll(".aalso").length === 1 && after.querySelector(".aalso") === also,
      "O4b Also a vendor comes when the vendors' list is read, once, in its place before the end group, and stays one when the list is read again: " + (also ? t(also) : "none") + " x" + after.querySelectorAll(".aalso").length);
    /* the row says its figure again where the lot moved on: the lot paid for and on order comes to be owed money (07 Dec 2026, review) */
    V("vList=Object.assign({}, vList, {vendors: vList.vendors.map(function(v){ return v.code==='CX1-ZED'?Object.assign({}, v, {toPay: 120, onWay: 0, onOrder: 0}):v; })}); drawVendors();"); await settle(p);
    ok(!!card(p).querySelector(".aalso") && t(byAct(card(p).querySelector(".aalso"), "acct.also", "CX1-ZED")) === "Also a vendorRM 120 to pay" && card(p).querySelectorAll(".aalso").length === 1,
      "O4d the Also a vendor row says its new figure in place when the vendors' list is read again and the lot has moved on: " + t(card(p).querySelector(".aalso")));
    /* and goes when the list no longer holds the code */
    V("vList=Object.assign({}, vList, {vendors: vList.vendors.filter(function(v){ return v.code!=='CX1-ZED'; })}); drawVendors();"); await settle(p);
    ok(!card(p).querySelector(".aalso"), "O4c Also a vendor goes when the list no longer holds the code");
  }

  /* ---- N1: Notes ---- */
  {
    const q = await open(pageWork);
    try {
      await toCustomers(q); await openAccount(q, U1);
      const c = card(q), entries = () => [...card(q).querySelectorAll(".anotes .amb-journal__entry")].map((e) => [t(e.querySelector("time")), t(e.querySelector(".amb-journal__ref")), t(e.querySelector(".amb-journal__kind")), t(e.querySelector(".amb-journal__text")), t(e.querySelector(".amb-journal__by")), e.querySelector("time").getAttribute("datetime")]);
      ok(J(entries()) === J([["26 Nov 2026, 11:00", "CX1-ZED", "Note", "Asked about the Raya board.", "You, on Salt Admin", "2026-11-26T03:00:00.000Z"],
        ["20 Nov 2026, 18:15", "CX1-ZED", "Note", "Collects on Saturdays; asks for the receipt on the order. Follow up on 29 Nov 2026.", "You, on Salt Admin", "2026-11-20T10:15:00.000Z"],
        ["02 Oct 2026, 09:30", "CX1-ZED", "Note", "Pays on collection.", "You, on Salt Admin", "2026-10-02T01:30:00.000Z"]]) && c.querySelector(".anotes ol").classList.contains("amb-journal"),
      "N1a Notes is Ambient's journal of the code's notes, newest first whatever order they were read in, each dated in Kuala Lumpur with its code, the kind Note and its follow-up day said: " + J(entries().map((e) => e[0])));
      const grp = c.querySelector(".anotes"), add = byAct(grp, "acct.note", "CX1-ZED");
      ok(t(grp.querySelector("h2")) === "Notes" && !!add && t(add) === "Add a note" && add.classList.contains("amb-action") && add.closest(".anoteact") !== null && grp.lastElementChild === add.closest(".anoteact") && grp.getAttribute("aria-label") === "Notes",
        "N1b Add a note is the action row under the journal, its act acct.note and keyed by the code: " + t(grp));
      ok(q.wire.filter((x) => /^\/all\/maker\/customer-of\/CX1-ZED GET/.test(x)).length === 1,
        "N1c the notes come with This customer's reading, one read for both: " + J(q.wire.filter((x) => /customer-of/.test(x)).map((x) => x.split(" ").slice(0, 2).join(" "))));
      await openAccount(q, U4);
      const only = [...card(q).querySelectorAll(".anotes .amb-journal__entry")].map((e) => t(e.querySelector(".amb-journal__text")));
      const cust = card(q).querySelector(".acust");
      ok(J(only) === J(["Not a customer yet."]) && (!cust || cust.hidden === true),
        "N1d a code that is no customer shows no This customer card and still draws its notes: " + J(only));
    } finally { q.w.close(); }
    const f = await open(pageWork, { failRoutes: ["/all/maker/customer-of/CX1-ZED"] });
    try {
      await toCustomers(f); await openAccount(f, U1);
      const g = card(f).querySelector(".anotes");
      ok(!!g && /Their notes could not be read\./.test(t(g)) && g.querySelectorAll(".amb-journal__entry").length === 0 && !!byAct(g, "acct.note", "CX1-ZED") && !!g.querySelector(".anote.bad"),
        "N1e a read that failed says so where the journal stands and still offers Add a note: " + t(g));
    } finally { f.w.close(); }
    const e = await open(pageWork, { cust: { ...CUSTOMER, notes: [] } });
    try {
      await toCustomers(e); await openAccount(e, U1);
      const g = card(e).querySelector(".anotes");
      ok(!!g && !g.querySelector(".amb-stack") && !g.querySelector(".anote.bad") && !!byAct(g, "acct.note", "CX1-ZED") && g.children.length === 2,
        "N1f a code with no note draws the heading and Add a note alone: " + t(g));
    } finally { e.w.close(); }
  }

  /* ---- N2: Add a note ---- */
  {
    const q = await open(pageWork);
    try {
      await toCustomers(q); await openAccount(q, U1);
      const edits = () => q.posts.filter((x) => x.route === "/all/maker/inputs/edit"), sheetNow = () => q.d.getElementById("vSheet");
      const TEXT = "Collects on Saturdays and wants the receipt";
      /* a stage of the note reads the sheet as it finds it, and opens it again if an earlier stage closed it, so a draw that goes wrong at one stage is read at the next */
      const noteSheetNow = async () => { if (!sheetNow()) await press(q, byAct(card(q), "acct.note", "CX1-ZED")); return sheetNow(); };
      await press(q, byAct(card(q), "acct.note", "CX1-ZED"));
      let sh = sheetNow(), ta = byAct(sh, "vend.note-text", "CX1-ZED"), send = byAct(sh, "vend.note-send", "CX1-ZED");
      ok(!!sh && t(sh.querySelector(".amb-sheet__title")) === "Add a note, CX1-ZED" && send.disabled === true && !sh.querySelector(".amb-notice").hidden && ta.maxLength === 300 && byAct(sh, "vend.note-next", "CX1-ZED").type === "date",
        "N2a Add a note opens the vendor page's sheet for this code, Send held until there are words and the vault is open: " + (sh && t(sh.querySelector(".amb-sheet__title"))));
      type(q, ta, TEXT); send.disabled = false; send.click(); await settle(q);
      const footed = sheetNow() ? t(sheetNow().querySelector(".amb-sheet__foot")) : "(the sheet closed)";
      ok(edits().length === 0 && /Open the vault to check the words\./.test(footed),
        "N2b with the vault shut a Send forced anyway is refused by the one sender, which says to open the vault, and nothing leaves: " + footed);
      await q.w.__owner("makerVault={base:null,names:{'VZ9-ZZZ':'Zaphod Xe Quill (Bukit Orlen)'},places:{},slip:null}; makerVaultNotify();"); await settle(q);
      sh = await noteSheetNow(); ta = byAct(sh, "vend.note-text", "CX1-ZED"); send = byAct(sh, "vend.note-send", "CX1-ZED");
      type(q, ta, "Zaphod collects on Saturdays");
      const bad = sh.querySelector(".amb-field.is-error");
      ok(!!bad && ta.getAttribute("aria-invalid") === "true" && send.disabled === true && !/zaphod/i.test(t(bad.querySelector(".amb-field__error"))),
        "N2c a word of a vault name in the note is refused as he types, naming nothing that matched, and Send is held: " + t(bad));
      send.disabled = false; send.click(); await settle(q);
      ok(edits().length === 0 && !!sheetNow(), "N2d a Send forced past the held button is refused by the sender's own name check: nothing leaves and the sheet stays");
      sh = await noteSheetNow();
      type(q, byAct(sh, "vend.note-text", "CX1-ZED"), TEXT); type(q, byAct(sh, "vend.note-next", "CX1-ZED"), "2026-12-10");
      await press(q, byAct(sh, "vend.note-send", "CX1-ZED"));
      const sent = edits();
      ok(sent.length === 1 && sent[0].body.kind === "partyNote" && sent[0].body.party === "CX1-ZED" && sent[0].body.note === TEXT && sent[0].body.next === "2026-12-10" && /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(sent[0].body.at)
        && J(Object.keys(sent[0].body).sort()) === J(["at", "kind", "next", "note", "party"]),
      "N2e Send posts one partyNote edit to the Desk, the code, the words, the follow-up day and its moment, and nothing else: " + J(sent.map((x) => x.body)));
      ok(!sheetNow() && t(card(q).querySelector("[data-note-said]")) === "Sent. It waits under Approve.",
        "N2f the sheet closes on a sent note and the card says it waits under Approve: " + t(card(q).querySelector("[data-note-said]")));
      await openAccount(q, U4);
      ok(t(card(q).querySelector("[data-note-said]")) === "", "N2g the answer belongs to the card it was sent from: another card says nothing: " + t(card(q).querySelector("[data-note-said]")));
    } finally { q.w.close(); }
  }

  /* ---- A1: Also a vendor, and Also a customer ---- */
  {
    const q = await open(pageWork);
    try {
      await toCustomers(q); await openAccount(q, U1);
      const c = card(q), g = c.querySelector(".aalso");
      ok(!!g && t(g.querySelector("h3")) === "Both sides" && t(byAct(g, "acct.also", "CX1-ZED")) === "Also a vendorRM 900 on order" && byAct(g, "acct.also", "CX1-ZED").classList.contains("amb-setting") && !!byAct(g, "acct.also", "CX1-ZED").querySelector("svg"),
        "A1a a code the vendors' list holds draws Also a vendor under Both sides, with what stands between you and it as the vendor's row says it: " + (g ? t(g) : "none"));
      await openAccount(q, U4); const no = card(q); await openAccount(q, UT); const pr = card(q);
      ok(!no.querySelector(".aalso") && !pr.querySelector(".aalso"), "A1b an account whose code is no vendor, and a practice account, draw no Also a vendor row");
      /* what stands: to pay first, then on the way, on order, owed back, then the vendor's state */
      const stand = async (patch) => {
        const list = clone(ORDERS_LIST); list.vendors = list.vendors.map((v) => (v.code === "CX1-ZED" ? { ...v, ...patch } : v));
        const r = await open(pageWork, { list });
        try { await toCustomers(r); await openAccount(r, U1); return t(byAct(card(r), "acct.also", "CX1-ZED")); } finally { r.w.close(); }
      };
      const said = [await stand({ toPay: 10, onWay: 20, onOrder: 30, owedBack: 40 }), await stand({ toPay: 0, onWay: 20, onOrder: 30, owedBack: 40 }), await stand({ toPay: 0, onWay: 0, onOrder: 30, owedBack: 40 }), await stand({ toPay: 0, onWay: 0, onOrder: 0, owedBack: 40 }),
        await stand({ toPay: 0, onWay: 0, onOrder: 0, owedBack: 0, state: "watch", open: 0, late: 0 })];
      ok(J(said) === J(["Also a vendorRM 10 to pay", "Also a vendorRM 20 on the way", "Also a vendorRM 30 on order", "Also a vendorRM 40 owed back", "Also a vendorLast lot"]),
        "A1c what stands is to pay, else on the way, else on order, else owed back, else the vendor's own state: " + J(said));
      await toCustomers(q); await openAccount(q, U1);
      await press(q, byAct(card(q), "acct.also", "CX1-ZED"));
      ok(!q.d.getElementById("oVendors").hidden && q.d.querySelector('.place[data-m="vendors"]').getAttribute("aria-current") === "page" && !!vpage(q) && vpage(q).getAttribute("data-vendor") === "CX1-ZED",
        "A1d Also a vendor opens that vendor's page under Vendors: " + (vpage(q) ? vpage(q).getAttribute("data-vendor") : "none"));
      await press(q, byAct(vpage(q), "vend.also", "CX1-ZED"));
      ok(!q.d.getElementById("oCustomers").hidden && !!card(q) && card(q).getAttribute("data-acct") === U1,
        "A1e and Also a customer on the vendor's page opens the account card of the same code, one code and two pages: " + (card(q) ? card(q).getAttribute("data-acct") : "none"));
    } finally { q.w.close(); }
  }

  /* ---- D1: the measure ---- */
  {
    const holds = (qq, px) => qq.split(",").some((one) => { const fs = one.split(/\band\b/).map((s) => s.trim()).filter(Boolean);
      return fs.length > 0 && fs.every((f) => { const x = /^\(\s*(min|max)-width\s*:\s*([\d.]+)px\s*\)$/.exec(f); return !!x && (x[1] === "min" ? px >= +x[2] : px <= +x[2]); }); });
    const atWidth = (h, px) => h.replace(/@media\s*([^{]+)\{/g, (m, qq) => (holds(qq, px) ? "@media all{" : "@media " + qq.replace(/\(\s*(min|max)-width\s*:\s*([\d.]+)px\s*\)/g, (f, k, v) => ((k === "min" ? px >= +v : px <= +v) ? "(min-width: 0px)" : "(max-width: 0px)")) + "{"));
    const atContainer = (h, px) => h.replace(/@container\s+amb\s*\(([^)]*)\)\s*\{/g, (m, qq) => "@media all and (" + qq + ") {").replace(/@media all and \((min|max)-width:\s*([\d.]+)px\)\s*\{/g, (m, k, v) => ((k === "min" ? px >= +v : px <= +v) ? "@media all{" : "@media (max-width: 0px){"));
    const TARGETS = 'button, a[href], input:not([type="hidden"]), select, textarea, summary, [role="button"]';
    const px = (v) => (/px$/.test(v) ? parseFloat(v) : v === "0" ? 0 : NaN);
    const seen = {};
    for (const width of [390, 1180, 1440, 1920]) {
      const q = await open(pageWork, { landing: (...a) => atContainer(atWidth(landingPage(...a), width), width) });
      try {
        await toCustomers(q); await openAccount(q, U1);
        const dd = q.d, ww = q.w, shown = (n) => { for (let e = n; e && e !== dd.body; e = e.parentElement) { if (e.hidden || ww.getComputedStyle(e).display === "none") return false; } return true; };
        const measure = (scope) => {
          const controls = [...dd.querySelectorAll(TARGETS.split(", ").map((x) => scope + " " + x).join(", "))].filter(shown);
          const tall = controls.filter((c) => { const cs = ww.getComputedStyle(c), h = px(cs.minHeight), hh = px(cs.height); return !(h >= 44 || hh >= 44); }).map((c) => c.getAttribute("data-act") || c.tagName);
          const wides = [...dd.querySelectorAll(scope + " *")].filter((n) => { const cs = ww.getComputedStyle(n); return px(cs.width) > width || px(cs.minWidth) > width || /auto|scroll/.test(cs.overflowX) && !n.classList.contains("amb-segment"); }).map((n) => n.tagName + "." + n.className);
          return { controls: controls.length, tall, wides };
        };
        const views = { orders: measure("#aopen .aorders"), notes: measure("#aopen .anotes"), also: measure("#aopen .aalso"), card: measure("#aopen .oacct") };
        await press(q, byAct(card(q), "acct.note", "CX1-ZED")); views.sheet = measure("#vSheet");
        seen[width] = { views, tall: Object.values(views).flatMap((v) => v.tall), wides: Object.values(views).flatMap((v) => v.wides) };
      } finally { q.w.close(); }
    }
    ok([390, 1180, 1440, 1920].every((x) => { const v = seen[x].views; return v.orders.controls === 2 && v.notes.controls === 1 && v.also.controls === 1 && v.card.controls > 8 && v.sheet.controls >= 5 && seen[x].tall.length === 0; }),
      "D1a every control of the card's Orders, Notes and Also a vendor groups, the card and the Add a note sheet is 44px high by the system's own rule at 390, 1180, 1440 and 1920: "
      + J(Object.fromEntries(Object.entries(seen).map(([k, s]) => [k, Object.entries(s.views).map(([n, v]) => n + " " + v.controls).join(", ") + "; short: " + J(s.tall)]))));
    ok([390, 1180, 1440, 1920].every((x) => seen[x].wides.length === 0),
      "D1b nothing in the card or its sheet is given a width past the screen or scrolls sideways at 390, 1180, 1440 and 1920: " + J(Object.fromEntries(Object.entries(seen).map(([k, s]) => [k, s.wides]))));
  }
  p.w.close();
}
