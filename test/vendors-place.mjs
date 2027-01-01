/* test/vendors-place.mjs: THE VENDORS PLACE.
 * Vendors has its own slot in Salt Admin's rail (Ambient's tag), with two parts, Vendors and Compare. The list and a vendor's page are drawn by the SAME functions as Customers' (stmt/owner.js partyList, partyRow,
 * partyOpen, partyFilter, partyPage, rateTile) with the side vendor; Orders, Notes and Also a are shared slots. Every figure comes from the two vendor readings (test/vendor-fixtures.mjs, invented codes). Display only:
 * nothing here prices, books or sends but one note, a partyNote edit through the one sender, which waits under Approve. Each check is red under its own mutation (test/vendors-place.mutations.json).
 *   R   the rail: five places in order with the tag on Vendors and none for Record, the two parts, #record landing on Vendors, the rail's count the vendors To do
 *   L   the list: the notice, the counted filters and what each narrows to, the groups, a row's line and its one pill, the foot, the find field, book marks kept off a row
 *   P   a vendor's page: its head (state chip, a chip a book, the big figure and its freight), the groups in order, Where it stands holding only what it holds, the figure's order of cases, Orders, Prices (tiles,
 *       quote, cost, Price history's last eight and Spend's months), Deliveries' two windows, Notes newest first and Add a note with its name check, Loans, Also a customer, the end group and the one pill
 *   C   Compare: a book by its tab, a vendor a column and the measures down the side
 *   N   New vendor and New customer: the one Add ID form with its Role set, the Role's word Vendor, the two rows twins
 *   M   the mirror by function: the page, the list, each row, the open, the filter and the tile are drawn by the customer's own functions, and Orders, Notes and Also a by the shared slots
 *   D   the display audits extended to Vendors: the act audit and the table of acts, the recipes worn (no class Ambient and the site's layer lack), the dead-rule audit, the 44px rule on every control, and the measure
 *       at 390, 1180, 1440 and 1920 (the page beside the list from 960px, in its place below it, nothing wider than the screen), in the list and a page, the three sheets and Compare
 * The page is handed the roster alone ({code, username}), as the live one is, and Record's catalogue holds the vendors and the vendor's loan, so a form opened from a vendor's page is checked filled.
 * WHERE THE BUILD DIFFERS FROM THE CANVAS (the canvas boards in System/Code/Artifacts/vendors-canvas):
 *   - Compare's basis line stops at the lot's own price and freight and the lead time's note: the canvas adds "Cost a unit now, <book>: x, from the trade reading.", which the list reading does not carry (the book's cost
 *     is on a vendor's page, Prices); it needs a field on the list's compare, a change to src/maker-inputs.js.
 *   - Compare's column for a vendor with a lot still on order (the canvas draws SD5-NOR there, "1 open", "0 of 12.5", "Late") is not drawn: Compare lists only vendors who have landed a lot, so the fixture's compare
 *     holds none that has not, and a vendor's lots in flight stand on its own page and in the list.
 *   - The canvas's "Offset what each owes" row under Also a customer is not drawn here; Also a customer says what the account owes as the customer's card says it ("They owe 100"), as the canvas does. */
import { richOwnerPage, byAct, enter, actAudit, docActs, formSheetOpen } from "./maker-act.mjs";
import { landingPage } from "../stmt/page.js";
import { AMB_CSS, SITE_CSS } from "../stmt/statement-css.js";
import { VENDOR_LIST, VENDOR_PAGES, V_TODAY } from "./vendor-fixtures.mjs";
import { JSDOM } from "jsdom";

const J = JSON.stringify;
const NOW = Date.parse("2026-12-05T04:00:00.000Z");
/* the clock is frozen at NOW; a check that needs time to pass between two taps moves it (Vendors part 5b review round 1: a pinned moment is only proved pinned once the clock has moved between the taps) */
let clock = NOW;
const frozen = (w) => { const Real = w.Date; w.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(clock); } static now() { return clock; } }; };
const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const sparkPoints = (rates) => { const lo = Math.min(...rates), hi = Math.max(...rates), span = hi - lo || 1; return rates.map((x, i) => (i * 120 / (rates.length - 1)).toFixed(1) + "," + (32 - (x - lo) / span * 28).toFixed(1)).join(" "); };
const clone = (x) => JSON.parse(J(x));
/* the page's own draws wrapped, so what draws a place is read off what it called: the lifted functions of Customers, and the shared slots */
const SPY = `(function(){
  var log=window.__spy=[];
  function wrap(name, f){ return function(){ var r=f.apply(this, arguments); log.push({fn:name, side:arguments[0], arg:arguments[1], ret:r}); return r; }; }
  partyPage=wrap('partyPage', partyPage); partyList=wrap('partyList', partyList); partyRow=wrap('partyRow', partyRow); rateTile=wrap('rateTile', rateTile);
  partyOpen=wrap('partyOpen', partyOpen); partyFilter=wrap('partyFilter', partyFilter);
  ['orders','notes','also'].forEach(function(k){ var f=PARTY_SLOT[k]; PARTY_SLOT[k]=function(c, a, ctx){ var r=f.apply(this, arguments); log.push({fn:'slot:'+k, side:ctx.S===SIDES.vendor?'vendor':ctx.S===SIDES.customer?'customer':'?', arg:a, ret:c}); return r; }; });
  return 'on';
})()`;

/* the roster as the live page is handed it: {code, username} and nothing else (stmt/worker.js roster()), so an account's standing is the sheet's row of that username, read once the page is open (review round 1: the page was
   handed whole sheet rows here, which it never has, and Also a customer read its state off them) */
const rosterOnly = (landing) => (a, b, o) => landing(a, b, { ...o, accounts: (o.accounts || []).map((x) => ({ code: x.code, username: x.username })) });
/* Record's catalogue holds the vendors' codes and the vendor's loan beside the customers', as the Desk's would, so a form opened from a vendor's page is filled with it chosen (review round 1: it was filled with nothing and no check said so) */
const vendorCatalogue = (j) => { j.catalog.parties.push("SP2-LUM", "SD5-NOR", "SA1-KOV"); j.catalog.loans.push({ rid: "loan-v1", party: "SP2-LUM", remaining: 5, form: "cash" });
  j.catalog.loanParties = [...(j.catalog.loanParties || []), "SP2-LUM"]; return j; };   /* the Loan form's Who lists associates and partners alone, and SP2-LUM stands as one (test/vendor-fixtures.mjs lends) */
/* the page as drawn for this section: a frozen clock, the vendors' readings, and any page or list a case replaces */
const open = async (pageWork, o = {}) => {
  /* the harness's own list carries no lot now (test/vendor-fixtures.mjs VENDOR_LIST_BARE), so this section is handed VENDOR_LIST itself, whose lots its rows' lines read */
  const over = { list: o.list || VENDOR_LIST, pages: o.pages || {} };
  const p = await richOwnerPage({ pageWork, probe: true, before: frozen, landing: rosterOnly(o.landing || landingPage), inputsAnswer: vendorCatalogue, sheetAnswer: o.sheetAnswer,
    extra: (route, body) => {
      if (o.extra) { const r = o.extra(route, body); if (r !== undefined) return r; }
      if (route === "/all/maker/vendors" && over.list) return { ok: true, reading: over.list };
      const m = /^\/all\/maker\/vendor-of\/(.+)$/.exec(route), code = m && decodeURIComponent(m[1]);
      if (m && over.pages[code]) return { ok: true, reading: over.pages[code] };
      return undefined;
    } });
  p.over = over;
  await p.work.quiet(); await p.work.quiet();
  return p;
};
const toVendors = async (p, part = "vendors") => { enter(p.d, "vendors", part); await p.work.quiet(); await p.work.quiet(); };
const openVendor = async (p, code) => {
  const row = byAct(p.d, "vend.open", "a:" + code);
  if (!row) return false;
  row.click(); await p.work.quiet(); await p.work.quiet(); await p.work.quiet();
  return true;
};
const pageOf = (p) => p.d.querySelector("#vopen .ovendor");
const rowsOf = (d, sel) => [...d.querySelectorAll(sel + " li[data-u]")].map((r) => r.getAttribute("data-u"));
const sub = (d, code) => t(d.querySelector('#vlist li[data-u="' + code + '"] .amb-row__sub'));
const lines = (card, sel) => [...card.querySelectorAll(sel)].map((r) => t(r));
const press = async (p, el) => { el.click(); await p.work.quiet(); await p.work.quiet(); };
const type = (p, el, v) => { el.value = v; el.dispatchEvent(new p.w.Event("input", { bubbles: true })); el.dispatchEvent(new p.w.Event("change", { bubbles: true })); };

export async function run({ ok, pageWork }) {
  const p = await open(pageWork), d = p.d, w = p.w;
  const V = (js) => w.__owner(js);

  /* ---- R: the rail ---- */
  const rail = [...d.querySelectorAll("#roster .amb-tabbar .place")];
  const vend = rail.find((b) => b.getAttribute("data-m") === "vendors");
  ok(J(rail.map((b) => b.getAttribute("data-m"))) === J(["needs", "orders", "customers", "vendors", "shop"]) && J(rail.map((b) => t(b.querySelector("span")))) === J(["Needs you", "Orders", "Customers", "Vendors", "Settings"])
    && !!vend && !!vend.querySelector('use[href="#amb-tag"]') && vend.getAttribute("data-act") === "nav.vendors" && !d.querySelector('#roster .amb-tabbar [data-m="record"]') && !d.querySelector('[data-act="nav.record"]'),
  "R1 the rail draws five places in order, Needs you, Orders, Customers, Vendors and Settings, the tag on Vendors, and Record has no place in it: " + J(rail.map((b) => b.getAttribute("data-m") + ":" + (b.querySelector("use") ? b.querySelector("use").getAttribute("href") : ""))));
  await toVendors(p);   /* a place's first part is pressed once he is in it */
  const strip = d.querySelector('.aparts[data-place="vendors"]'), parts = strip ? [...strip.querySelectorAll("[data-part]")] : [];
  ok(!!strip && J(parts.map((b) => b.getAttribute("data-part") + "/" + b.getAttribute("data-act") + "/" + t(b))) === J(["vendors/part.vendors.vendors/Vendors", "compare/part.vendors.compare/Compare"]) && parts[0].getAttribute("aria-pressed") === "true" && strip.classList.contains("amb-segment--tabs"),
    "R2 Vendors has two parts in its tab row, Vendors and Compare, the first pressed: " + J(parts.map((b) => b.getAttribute("data-act") + ":" + b.getAttribute("aria-pressed"))));
  const count = d.querySelector('[data-count="vendors"]');
  ok(!!count && count.textContent === "2" && !count.hidden && /Vendors/.test(vend.getAttribute("aria-label") || ""),
    "R3 the rail's count on Vendors is the vendors To do, the two with a lot late or money to pay: " + (count ? count.textContent + "/" + count.hidden : "none"));
  {
    /* Record is retired; its address lands on Vendors (test/record-retired.mjs C holds each old address), and #vendors/compare is the place's second part */
    w.location.hash = "#record"; w.dispatchEvent(new w.Event("hashchange")); await p.work.quiet(); await p.work.quiet();
    const landed = !d.getElementById("oVendors").hidden && d.querySelector('.aparts[data-place="vendors"] [data-part="vendors"]').getAttribute("aria-pressed") === "true" && !d.getElementById("oRecord");
    w.location.hash = "#vendors/compare"; w.dispatchEvent(new w.Event("hashchange")); await p.work.quiet();
    const cmp = d.querySelector('.aparts[data-place="vendors"] [data-part="compare"]');
    ok(landed && !d.getElementById("oVendors").hidden && cmp.getAttribute("aria-pressed") === "true",
      "R4 #record lands on Vendors, on its list, the page holding no Record place, and #vendors/compare is its second part");
  }
  await toVendors(p);

  /* ---- L: the list ---- */
  ok(/^152 ?to pay; 1,530 on order and 650 on the way\.$/.test(t(d.getElementById("vlead"))) && d.getElementById("vlead").closest(".amb-lede") !== null && t(d.querySelector("#vlead .amb-lede__figure")) === "152" && t(d.querySelector("#vlead .amb-lede__line")) === "to pay; 1,530 on order and 650 on the way.",
    "L1 the list's sentence is the place's lede, money first, to pay then on order then on the way, what is to pay its figure: " + t(d.getElementById("vlead")));
  const bar = () => [...d.querySelectorAll("#vfil button[data-f]")].map((b) => b.getAttribute("data-f") + ":" + t(b.querySelector(".amb-segment__word, .amb-filter__word")) + ":" + t(b.querySelector(".amb-segment__count")));
  ok(J(bar()) === J(["all:All:7", "topay:To pay:1", "onorder:On order:4", "late:Late:1", "quiet:Quiet:2"]) && d.querySelector('#vfil [data-f="all"]').getAttribute("aria-pressed") === "true" && d.querySelector('#vfil [data-f="topay"]').getAttribute("data-act") === "vend.filter-topay",
    "L2 the filters are All, To pay, On order, Late and Quiet, each counted (quiet is nothing bought in 30 days): " + J(bar()));
  const choose = async (f) => { await press(p, d.querySelector('#vfil [data-f="' + f + '"]')); return rowsOf(d, "#vlist"); };
  const narrowed = { topay: await choose("topay"), onorder: await choose("onorder"), late: await choose("late"), quiet: await choose("quiet") };
  const pressed = [...d.querySelectorAll("#vfil [data-f]")].filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.getAttribute("data-f"));
  await choose("all");
  ok(J(narrowed) === J({ topay: ["SP2-LUM"], onorder: ["SP2-LUM", "SD5-NOR", "CX1-ZED", "SM3-RIV"], late: ["SD5-NOR"], quiet: ["SF4-DAL", "SZ9-NEW"] }) && J(pressed) === J(["quiet"]),
    "L3 each filter narrows the list to its vendors, the one chosen pressed: " + J(narrowed));
  const groups = [...d.querySelectorAll("#vlist section.agroup")].map((s) => s.getAttribute("data-sev") + ":" + t(s.querySelector("h2").firstChild) + t(s.querySelector("h2 > .amb-section__note")).replace(/^/, " ") + ":" + rowsOf(s.parentNode === d ? d : d, "#vlist section[data-sev='" + s.getAttribute("data-sev") + "']").join(","));
  ok(J(groups) === J(["now:To do 2:SP2-LUM,SD5-NOR", "soon:Pending 2:CX1-ZED,SM3-RIV", "watch:FYI 3:SA1-KOV,SF4-DAL,SZ9-NEW"]),
    "L4 the vendors stand in the groups To do (a lot late, short or unpaid), Pending (orders open) and FYI, the larger sum first: " + J(groups));
  const SUBS = { "SP2-LUM": "To pay, 152; 480 on order · Oil, Gas", "SD5-NOR": "Late, 12.5 units due 24 Nov 2026; 150 on order · Salt", "CX1-ZED": "On order, 900, 1 lot · Rice Black 200, Candy",
    "SM3-RIV": "On the way, 650, 1 lot · Oil, Candy, Rice Black 200", "SA1-KOV": "Last lot, 18 Nov 2026, 32 lots · Salt", "SF4-DAL": "Quiet, since 08 Jul 2026, 2 lots · Salt", "SZ9-NEW": "No lot yet" };
  const got = Object.fromEntries(Object.keys(SUBS).map((c) => [c, sub(d, c)]));
  ok(J(got) === J(SUBS) && d.querySelector('#vlist li[data-u="SP2-LUM"] .amb-row__sub span').classList.contains("amb-neg") && d.querySelector('#vlist li[data-u="SD5-NOR"] .amb-row__sub span').classList.contains("amb-neg") && !d.querySelector('#vlist li[data-u="CX1-ZED"] .amb-row__sub span').classList.contains("amb-neg"),
    "L5 a row's second line is where it stands, its sum and its books (\"To pay, 152; 480 on order · Oil, Gas\"), red only while it waits on him: " + J(got));
  const pills = [...d.querySelectorAll("#vlist li[data-u]")].map((r) => [r.getAttribute("data-u"), r.querySelectorAll(".amb-row__trail button").length, t(r.querySelector(".amb-row__trail button")), (r.querySelector(".amb-row__trail button") || { getAttribute: () => "" }).getAttribute("data-act"), (r.querySelector(".amb-row__trail button") || { getAttribute: () => "" }).getAttribute("data-key")]);
  ok(pills.length === 7 && pills.every((x) => x[1] === 1 && x[2] === "Log" && d.querySelector('#vlist li[data-u="' + x[0] + '"] .amb-row__trail button').getAttribute("aria-label") === "Log a purchase from " + x[0] && x[3] === "vend.log" && x[4] === x[0]) && d.querySelector('#vlist li[data-u="SP2-LUM"] .arow__open').getAttribute("data-act") === "vend.open" && d.querySelector('#vlist li[data-u="SP2-LUM"] .arow__open').getAttribute("data-key") === "a:SP2-LUM",
    "L6 a row's one pill is Log, named Log a purchase from its code, keyed by the code, and its text opens the vendor: " + J(pills));
  ok(t(d.getElementById("vcount")) === "7 vendors" && d.getElementById("vcount").classList.contains("amb-field__hint"),
    "L7 the foot of the head counts the vendors: " + t(d.getElementById("vcount")));
  {
    const q = d.getElementById("vq"); type(p, q, "sp2"); await p.work.quiet();
    const one = rowsOf(d, "#vlist"); type(p, q, "s p 2"); await p.work.quiet(); const spaced = rowsOf(d, "#vlist"); type(p, q, "nothing-like-this"); await p.work.quiet();
    const none = t(d.querySelector("#vlist .amb-empty")); type(p, q, ""); await p.work.quiet();
    ok(J(one) === J(["SP2-LUM"]) && J(spaced) === J(["SP2-LUM"]) && none === "Nothing matches that." && rowsOf(d, "#vlist").length === 7 && q.getAttribute("data-act") === "vend.find",
      "L8 find narrows the list by a code, spaces ignored, and says when nothing matches: " + J([one, spaced, none]));
  }
  ok(![...d.querySelectorAll("#vlist li[data-u]")].some((r) => r.querySelector(".amb-chip, [class*='amb-kind'], .amb-thumb svg")) && /Oil, Gas/.test(sub(d, "SP2-LUM")),
    "L9 book marks are kept off a vendor row, which names its books in words in its second line");

  /* ---- P: a vendor's page ---- */
  p.w.__owner(SPY);
  const spy = () => w.__spy.splice(0), calls = (log, fn) => log.filter((c) => c.fn === fn);
  spy();
  await openVendor(p, "SP2-LUM");
  const log1 = spy(), card = pageOf(p), pane = d.getElementById("vopen"), back = pane.querySelector(":scope > header.arec [data-back]") || { getAttribute: () => null, textContent: "" };
  ok(!!card && card.getAttribute("data-vendor") === "SP2-LUM" && d.getElementById("oVend").classList.contains("open") && !pane.hidden && d.getElementById("vnone").hidden === true
    && back.getAttribute("data-act") === "vend.back" && back.getAttribute("data-back") === "vendors" && back.getAttribute("aria-label") === "All vendors" && t(pane.querySelector(":scope > header.arec h2")) === "SP2-LUM"
    && d.querySelector('#vlist li[data-u="SP2-LUM"]').getAttribute("aria-current") === "true" && d.querySelectorAll('#vlist [aria-current]').length === 1,
  "P1 a tap on a row opens the vendor's page in the second pane, with its way back, All vendors, and the row marked open: " + J([!!card, card && card.getAttribute("data-vendor"), d.getElementById("oVend").classList.contains("open"), pane.hidden, d.getElementById("vnone").hidden, back.getAttribute("data-act"), back.getAttribute("data-back"), t(back), d.querySelector('#vlist li[data-u="SP2-LUM"]').getAttribute("aria-current"), d.querySelectorAll('#vlist [aria-current]').length]));
  /* ---- M: the mirror by function (run first, on the page just opened, so a copy of a draw is found before anything reads what it drew) ---- */
  {
    spy();
    await press(p, d.querySelector('#vfil [data-f="topay"]'));
    const logF = spy();
    const pf = calls(logF, "partyFilter"), pl = calls(logF, "partyList");
    ok(pf.length === 1 && pf[0].side === "vendor" && pf[0].arg === "topay" && pl.length === 1 && pl[0].side === "vendor" && d.querySelector('#vfil [data-f="topay"]').getAttribute("aria-pressed") === "true",
      "M1 choosing a filter on Vendors is partyFilter with the side vendor, which draws the list through partyList: " + J(logF.map((c) => c.fn + ":" + c.side)));
    await press(p, d.querySelector('#vfil [data-f="all"]'));
    spy(); w.__owner("drawVendorList()"); await p.work.quiet();
    const logL = spy(), rowCalls = calls(logL, "partyRow"), onPage = [...d.querySelectorAll("#vlist li[data-u]")];
    ok(calls(logL, "partyList").length === 1 && calls(logL, "partyList")[0].side === "vendor" && rowCalls.length === 7 && rowCalls.length === onPage.length && rowCalls.every((c) => c.side === "vendor" && onPage.includes(c.ret[0]) && c.ret[1].classList.contains("oask")),
      "M2 the list is drawn by partyList and each of its rows by partyRow with the side vendor, the row and its tail on the page: " + rowCalls.length);
    spy(); await openVendor(p, "CX1-ZED");
    const log2 = spy(), pages = calls(log2, "partyPage"), opens = calls(log2, "partyOpen"), tiles = calls(log2, "rateTile");
    ok(pages.length === 1 && pages[0].side === "vendor" && pages[0].ret === pageOf(p) && opens.length === 1 && opens[0].side === "vendor" && opens[0].arg === "CX1-ZED" && tiles.length === 1 && tiles[0].side === "vendor" && !!tiles[0].ret.parentNode === false,
      "M3 a tap on a row is partyOpen with the side vendor, the page partyPage's with the side vendor and the tile rateTile's: " + J(log2.map((c) => c.fn + ":" + c.side)));
    const slots = log2.filter((c) => c.fn.startsWith("slot:")).map((c) => c.fn + ":" + c.side);
    ok(J(slots) === J(["slot:orders:vendor", "slot:notes:vendor", "slot:also:vendor"]) && !!pageOf(p).querySelector(".aorders") && !!pageOf(p).querySelector(".anotes") && !!pageOf(p).querySelector(".aalso"),
      "M4 Orders, Notes and Also a are the shared slots, drawn for the vendor by the functions Customers' page will use: " + J(slots));
    /* and the customer's card is still drawn by the same functions, so the two cannot differ but by their side */
    enter(d, "customers", "accounts"); await p.work.quiet(); spy();
    await press(p, byAct(d, "acct.open", "a:abcd-efgh"));
    const log3 = spy();
    /* the account card draws the three slots now, Orders, Notes and Also a vendor, each with the side customer (test/customers-mirror.mjs holds what they draw and that they are the vendor page's own functions) */
    const slotsC = log3.filter((c) => c.fn.startsWith("slot:")).map((c) => c.fn + ":" + c.side);
    ok(calls(log3, "partyPage").length === 1 && calls(log3, "partyPage")[0].side === "customer" && calls(log3, "partyOpen")[0].side === "customer" && J(slotsC) === J(["slot:orders:customer", "slot:notes:customer", "slot:also:customer"]),
      "M5 the account card is drawn by the same partyPage with the side customer, and by the same three slots, Orders, Notes and Also, which Part 9 gave it: " + J(log3.map((c) => c.fn + ":" + c.side)));
    await toVendors(p);
  }
  await toVendors(p); await openVendor(p, "SP2-LUM");
  const card2 = pageOf(p), head = card2.querySelector(".ahead"), chipsIn = [...head.querySelectorAll(".ahead__line .amb-chip")];
  ok(t(head.querySelector("h2")) === "SP2-LUM" && head.querySelector("h2").getAttribute("data-who") === "SP2-LUM" && J(chipsIn.map((c) => t(c))) === J(["To pay", "Oil", "Gas"]) && chipsIn[0].classList.contains("amb-chip--neg")
    && chipsIn[1].className.includes("amb-kind-2") && chipsIn[2].className.includes("amb-kind-5") && !!chipsIn[1].querySelector(".amb-chip__dot")
    && t(head.querySelector(".amb-stat__label")) === "To pay" && t(head.querySelector(".amb-stat__value")) === "152" && t(head.querySelector("[data-freight]")) === "Goods only; freight 6 more." && !head.querySelector("[data-differs]"),
  "P2 the head names the code, a chip for where it stands, a chip for each book it sells, the big figure and the freight beside it, never folded in: " + J(chipsIn.map((c) => t(c))));
  const kids = [...card2.children].map((c) => ["ahead", "astand", "aorders", "aprices", "adeliveries", "anotes", "abooks", "aalso", "aend", "afoot"].find((k) => c.classList.contains(k)));
  ok(J(kids) === J(["ahead", "astand", "aorders", "aprices", "adeliveries", "anotes", "abooks", "aend", "afoot"]),
    "P3 the page's groups stand in the plan's order, Where it stands, Orders, Prices, Deliveries, Notes, Loans, then the end group and the foot: " + J(kids));
  const standOf = async (code) => { await openVendor(p, code); return [lines(pageOf(p), ".astand .amb-setting"), t(pageOf(p).querySelector(".astand .amb-settings__foot"))]; };
  const stands = { sp2: await standOf("SP2-LUM"), sd5: await standOf("SD5-NOR"), cx1: await standOf("CX1-ZED"), sz9: await standOf("SZ9-NEW") };
  ok(J(stands.sp2[0]) === J(["On order480, 1 lot", "To pay152, 1 lot"]) && J(stands.sd5[0]) === J(["On order150, 1 lot, 12.5 units to come".replace(", 12.5 units to come", ""), "Written off40, 1 lot"]) && J(stands.cx1[0]) === J(["On order900, 1 lot", "Owed back20, 1 lot"])
    && stands.sz9[0].length === 0 && stands.sz9[1] === "Nothing is owed either way and nothing is on order." && stands.sp2[1] === "",
  "P4 Where it stands draws only the rows that hold something, as the account card does, and a vendor that holds nothing says so: " + J(stands));
  /* the big figure: To pay, else On the way, else On order, else Owed back, else Nil */
  const figOf = async (code, page) => { if (page) p.over.pages[code] = page; await openVendor(p, code); const f = pageOf(p).querySelector(".ahead__fig"); return f ? t(f.querySelector(".amb-stat__label")) + " " + t(f.querySelector(".amb-stat__value")) + (f.querySelector(".amb-neg") ? " red" : "") : "none"; };
  const stand = (o) => ({ onOrder: { rm: 0, lots: 0, units: 0 }, onWay: { rm: 0, lots: 0, units: 0 }, toPay: { rm: 0, lots: 0 }, owedBack: { rm: 0, lots: 0 }, writtenOff: { rm: 0, lots: 0 }, ...o });
  const withStands = (code, s, extra = {}) => ({ ...clone(VENDOR_PAGES[code]), stands: stand(s), figure: null, ...extra });
  const figs = {
    all: await figOf("SP2-LUM", withStands("SP2-LUM", { toPay: { rm: 10, lots: 1 }, onWay: { rm: 20, lots: 1, units: 2 }, onOrder: { rm: 30, lots: 1, units: 3 }, owedBack: { rm: 40, lots: 1 } })),
    noPay: await figOf("SP2-LUM", withStands("SP2-LUM", { onWay: { rm: 20, lots: 1, units: 2 }, onOrder: { rm: 30, lots: 1, units: 3 }, owedBack: { rm: 40, lots: 1 } })),
    noWay: await figOf("SP2-LUM", withStands("SP2-LUM", { onOrder: { rm: 30, lots: 1, units: 3 }, owedBack: { rm: 40, lots: 1 } })),
    back: await figOf("SP2-LUM", withStands("SP2-LUM", { owedBack: { rm: 40, lots: 1 } })),
    none: await figOf("SP2-LUM", withStands("SP2-LUM", {})),
    late: await figOf("SD5-NOR", withStands("SD5-NOR", { toPay: { rm: 10, lots: 1 } }, { late: 1 }))
  };
  ok(J(figs) === J({ all: "To pay 10", noPay: "On the way 20", noWay: "On order 30", back: "Owed back 40", none: "To pay Nil", late: "To pay 10 red" }),
    "P5 the big figure is To pay, else On the way, else On order, else Owed back, else Nil, red only while a lot is late: " + J(figs));
  delete p.over.pages["SP2-LUM"]; delete p.over.pages["SD5-NOR"];
  const freightOf = async (code, mut) => { const pg = clone(VENDOR_PAGES[code]); mut(pg); p.over.pages[code] = pg; await openVendor(p, code); const h = pageOf(p).querySelector("[data-freight]"); delete p.over.pages[code]; return h ? t(h) : "none"; };
  const frs = {
    pay: await freightOf("SP2-LUM", () => {}), none: await freightOf("SD5-NOR", () => {}),
    way: await freightOf("SM3-RIV", (pg) => { pg.lots = [{ rid: "p080", stage: "open", waiting: false, cash: 50, oweUnits: 2, recv: 0, oweRM: 0, freight: 12.5 }, { rid: "p081", stage: "open", waiting: true, cash: 50, oweUnits: 2, recv: 0, oweRM: 0, freight: 99 },
      { rid: "p084", stage: "ended", waiting: false, cash: 50, oweUnits: 2, recv: 0, oweRM: 0, freight: 77 }, { rid: "p085", stage: "done", waiting: false, cash: 50, oweUnits: 2, recv: 0, oweRM: 0, freight: 55 }]; }),
    order: await freightOf("CX1-ZED", (pg) => { pg.lots = [{ rid: "p082", stage: "open", waiting: false, cash: 0, oweUnits: 30, recv: 0, oweRM: 0, freight: 4 }]; }),
    back: await freightOf("CX1-ZED", (pg) => { pg.figure = { key: "owedBack", word: "Owed back", rm: 20 }; pg.stands = stand({ owedBack: { rm: 20, lots: 1 } }); pg.lots = [{ rid: "p083", stage: "ended", waiting: false, cash: 20, oweUnits: 0, recv: 0, oweRM: 0, freight: 7 }]; })
  };
  ok(J(frs) === J({ pay: "Goods only; freight 6 more.", none: "none", way: "Goods only; freight 12.50 more.", order: "Goods only; freight 4 more.", back: "none" }),
    "P6 the freight beside the figure is the freight of the lots that make the figure up, waiting lots and ended lots left out, and none where there is none: " + J(frs));
  await openVendor(p, "SP2-LUM");

  /* the Orders group */
  {
    const g = pageOf(p).querySelector(".aorders"), row = byAct(g, "vend.orders", "SP2-LUM"), log = byAct(g, "vend.orders-log", "SP2-LUM");
    ok(t(g.querySelector("h3")) === "Orders" && t(row) === "Their orders2 open, 17 done" && !!row.querySelector("svg") && t(log) === "Log a purchase" && log.classList.contains("amb-action") && g.querySelectorAll("li").length === 2,
      "P7 Orders is the same group as the account card's: the row \"2 open, 17 done\" and Log a purchase: " + t(g));
    spy(); await press(p, row);
    const at = d.getElementById("oOrders"), onOrders = !at.hidden && d.querySelector('.place[data-m="orders"]').getAttribute("aria-current") === "page";
    ok(onOrders, "P8 the Orders row opens Orders, where Part 7 finds the vendor's orders by its code");
    await toVendors(p); await openVendor(p, "SP2-LUM");
    await press(p, byAct(pageOf(p), "vend.orders-log", "SP2-LUM")); await p.work.quiet();
    /* Log a purchase opens its sheet with the vendor filled in and fixed, over the Vendors place, which stays where it was (the sheet's own checks are test/log-purchase.mjs) */
    const lp = d.getElementById("vSheet");
    ok(!!lp && lp.open !== false && t(lp.querySelector(".amb-sheet__title")) === "Log a purchase" && t(lp.querySelector(".amb-setting__value")) === "SP2-LUM" && !d.getElementById("oVendors").hidden && !d.getElementById("oRecord"),
      "P9 Log a purchase opens its sheet with the vendor in it, over the Vendors place: " + (lp && t(lp.querySelector(".amb-setting__value"))));
    await press(p, byAct(d, "vend.sheet-close"));
    await toVendors(p); await openVendor(p, "SP2-LUM");
  }

  /* Prices */
  {
    const pr = pageOf(p).querySelector(".aprices"), tiles = [...pr.querySelectorAll(".amb-tiles > .amb-tile")];
    const sparks = tiles.map((x) => { const pl = x.querySelector("polyline"); return pl ? pl.getAttribute("points") : null; });
    ok(tiles.length === 2 && pr.querySelectorAll(".amb-tiles").length === 1 && J(tiles.map((x) => t(x.querySelector(".amb-tile__label")))) === J(["Oil, newest lot a unit", "Gas, newest lot a unit"]) && J(tiles.map((x) => t(x.querySelector(".amb-tile__figure")))) === J(["7.60", "54.67"])
      && J(tiles.map((x) => t(x.querySelector(".amb-tile__delta")))) === J(["7.00 to 8.00 over 17 lots", "15.33 under the lot before"]) && !tiles[0].querySelector(".amb-tile__delta").classList.contains("amb-pos") && tiles[1].querySelector(".amb-tile__delta").classList.contains("amb-pos")
      && J(sparks) === J([sparkPoints([7.4, 7.5, 8, 7.8, 7.6, 7.6]), sparkPoints([70, 54.67])]),
    "P10 Prices draws a tile a book: the newest lot's own rate, its range over the lots or its move from the lot before, and the last six lots as its spark: " + J(tiles.map((x) => t(x))));
    /* the book rides on the tile that is drawn, not on the wrapper rateTile returns and vendorPrices drops (review round 1) */
    ok(J(tiles.map((x) => x.getAttribute("data-book"))) === J(["oil", "gas"]) && pr.querySelectorAll("[data-book].amb-tile").length === 2,
      "P10b each tile of Prices carries its book on itself, data-book: " + J(tiles.map((x) => x.getAttribute("data-book"))));
    const q = pr.querySelectorAll(".aquote"), qg = q[0];
    ok(q.length === 1 && t(qg.querySelector("h3")) === "Quote now, oil" && J(lines(qg, ".amb-setting")) === J(["1 to 19 units7.60 a unit", "20 units and over7.40 a unit"]) && t(qg.querySelector(".amb-settings__foot")) === "Set on the Desk; read only here.",
      "P11 the live quote's tiers stand read only where this vendor holds the book's quote (oil, not gas): " + J(lines(pr, ".aquote .amb-setting")));
    const cg = pr.querySelector(".acost");
    ok(t(cg.querySelector("h3")) === "Cost a unit now" && J(lines(cg, ".amb-setting")) === J(["Oil7.85", "Gas55.20"]) && t(cg.querySelector(".amb-settings__foot")) === "The book’s cost from the trade reading, not this vendor’s price.",
      "P12 Cost a unit now is the book's cost from the trade reading, a row a book, and says it is not this vendor's price: " + J(lines(cg, ".amb-setting")));
    const rows = pr.querySelectorAll(".asheets .amb-setting");
    ok(rows.length === 2 && t(rows[0]) === "Price historyLast 8 lots" && t(rows[1]) === "Spend5,668 since Aug" && rows[0].getAttribute("data-act") === "vend.history" && rows[1].getAttribute("data-act") === "vend.spend",
      "P13 two rows open a sheet, Price history (the last eight lots) and Spend (the months' total and when it begins): " + J([...rows].map((r) => t(r))));
    /* a vendor with one rate draws no spark, one with none landed says so */
    const one = await (async () => { await openVendor(p, "CX1-ZED"); const x = pageOf(p).querySelector(".amb-tile"); return [t(x.querySelector(".amb-tile__figure")), t(x.querySelector(".amb-tile__delta")), !!x.querySelector("polyline")]; })();
    const nil = await (async () => { await openVendor(p, "SD5-NOR"); const x = pageOf(p).querySelector(".amb-tile"); return [t(x.querySelector(".amb-tile__figure")), t(x.querySelector(".amb-tile__delta")), !!x.querySelector("polyline")]; })();
    ok(J(one) === J(["2.95", "1 lot, 100 units", false]) && J(nil) === J(["None", "Not landed yet", false]) && !pageOf(p).querySelector(".aquote"),
      "P14 a tile of one lot says its lot and its units with no spark, a book with no lot landed says None and Not landed yet: " + J([one, nil]));
    await openVendor(p, "SP2-LUM");
  }
  /* Price history: a sheet of the last eight lots, a bar a lot, the figures beside */
  {
    await press(p, byAct(pageOf(p), "vend.history", "SP2-LUM"));
    let sh = d.getElementById("vSheet");
    const bars = () => [...d.querySelectorAll("#vSheet rect.amb-series-1")], hs = () => bars().map((r) => +r.getAttribute("height"));
    ok(!!sh && t(sh.querySelector(".amb-sheet__title")) === "Price history, SP2-LUM" && J([...sh.querySelectorAll(".amb-segment__opt")].map((b) => t(b))) === J(["Oil", "Gas"]) && bars().length === 8
      && J(hs()) === J([7, 7.2, 7.67, 7.4, 7.5, 8, 7.8, 7.6].map((x) => Math.round(x / 10 * 1000) / 100)) && J([...sh.querySelectorAll(".amb-chart__scale li")].map((x) => t(x))) === J(["10", "8", "6", "4", "2", "0"])
      && J([...sh.querySelectorAll(".amb-chart__axis li")].map((x) => t(x))) === J(["p031", "p035", "p039", "p043", "p047", "p051", "p055", "p059"]) && sh.querySelector(".amb-chart__marks").getAttribute("viewBox") === "0 0 8 10",
    "P15 Price history is a sheet of Ambient's bar chart, a bar a lot, the last eight oldest first, each as high as its own rate on a scale of round figures: " + J(hs()));
    ok(J([...sh.querySelectorAll(".amb-chart__figures tbody tr")].map((r) => t(r))) === J(["p031, 14 Aug 20267.00", "p035, 29 Aug 20267.20", "p039, 10 Sep 20267.67", "p043, 24 Sep 20267.40", "p047, 09 Oct 20267.50", "p051, 23 Oct 20268.00", "p055, 06 Nov 20267.80", "p059, 18 Nov 20267.60"])
      && t(sh.querySelector(".amb-chart__title")) === "Oil a unit, by lot, the last 8 lots" && t(sh.querySelector(".amb-basis")).startsWith("Each lot’s own price and freight"),
    "P16 the figures stand beside the bars in a table, a lot and its day and its rate, and the chart says what it shows: " + J([t(sh.querySelector(".amb-chart__title")), t(sh.querySelector(".amb-basis"))]));
    await press(p, byAct(sh, "vend.history-book", "gas"));
    sh = d.getElementById("vSheet");
    ok(bars().length === 2 && J(hs()) === J([70, 54.67].map((x) => Math.round(x / 100 * 1000) / 100)) && byAct(sh, "vend.history-book", "gas").getAttribute("aria-pressed") === "true" && J([...sh.querySelectorAll(".amb-chart__scale li")].map((x) => t(x))) === J(["100", "80", "60", "40", "20", "0"]),
      "P17 a book chosen in the sheet draws that book's lots on a scale of its own: " + J(hs()));
    await press(p, byAct(sh, "vend.sheet-close"));
    ok(!d.getElementById("vSheet") && document_focus(d) === byAct(pageOf(p), "vend.history", "SP2-LUM"), "P18 Close shuts the sheet and gives focus back to the row that opened it");
    /* a reading with ten lots draws only the last eight */
    const long = clone(VENDOR_PAGES["SP2-LUM"]); long.prices[0].history = Array.from({ length: 10 }, (x, i) => ({ rid: "q" + (90 - i), date: "2026-11-" + String(20 - i).padStart(2, "0"), units: 5, rate: 7 + i / 10 }));
    p.over.pages["SP2-LUM"] = long; await openVendor(p, "SP2-LUM"); await press(p, byAct(pageOf(p), "vend.history", "SP2-LUM"));
    ok(bars().length === 8 && J([...d.querySelectorAll("#vSheet .amb-chart__axis li")].map((x) => t(x))) === J(["q83", "q84", "q85", "q86", "q87", "q88", "q89", "q90"]),
      "P19 Price history shows the last eight lots even when more are sent: " + J([...d.querySelectorAll("#vSheet .amb-chart__axis li")].map((x) => t(x))));
    await press(p, byAct(d.getElementById("vSheet"), "vend.sheet-close"));
    delete p.over.pages["SP2-LUM"]; await openVendor(p, "SP2-LUM");
  }
  /* Spend */
  {
    await press(p, byAct(pageOf(p), "vend.spend", "SP2-LUM"));
    const sh = d.getElementById("vSheet");
    ok(t(sh.querySelector(".amb-sheet__title")) === "Spend, SP2-LUM" && J([...sh.querySelectorAll("li.amb-row")].map((r) => r.getAttribute("data-month") + ":" + t(r))) === J(["2026-11:Nov 2026Goods 1,200, freight 301,230", "2026-10:Oct 2026Goods 900, freight 20920", "2026-08:Aug 2026Goods 3,500, freight 183,518"])
      && J(lines(sh, ".ashare .amb-setting")) === J(["Oil40% of units", "Gas100% of units"]) && t(sh.querySelector(".ashare h3")) === "Share of each book’s buying",
    "P20 Spend is a sheet of the months, goods and freight apart and their total, and this vendor's share of each book's buying: " + J([...sh.querySelectorAll("li.amb-row")].map((r) => t(r))));
    await press(p, byAct(sh, "vend.sheet-close"));
  }

  /* Deliveries */
  {
    const dl = () => pageOf(p).querySelector(".adeliveries"), seg = () => [...dl().querySelectorAll(".amb-segment__opt")];
    const rowsAt = () => Object.fromEntries([...dl().querySelectorAll("li.amb-row")].map((r) => [r.getAttribute("data-line"), t(r) + (r.querySelector("progress") ? "|" + r.querySelector("progress").value : "")]));
    ok(J(seg().map((b) => t(b) + ":" + b.getAttribute("aria-pressed") + ":" + b.getAttribute("data-key"))) === J(["Last 90 days:false:recent", "All time:true:all"]) && dl().querySelector(".amb-segment").getAttribute("aria-label") === "Over"
      && J(rowsAt()) === J({ "Lead time": "Lead timeMedian days, ordered to goods received0 d", "On time": "On time15 of 17 lots, 88%|88", "Short": "Short0 of 340 units ordered|0", "Quality": "QualityOver 3 marked lots4 of 5", "Cancelled or never delivered": "Cancelled or never deliveredNone of 19 lots" })
      && !!dl().querySelector(".amb-field__hint") && t(dl().querySelector(".amb-field__hint")) === "Lead time reads short: most lots were logged the day they landed.",
    "P21 Deliveries opens on all time: Lead time (median days, ordered to goods received), On time and Short as meters, Quality over the marked lots, the lots cancelled or never delivered, and the hint while most leads are nothing: " + J(rowsAt()));
    await press(p, seg()[0]);
    ok(seg()[0].getAttribute("aria-pressed") === "true" && seg()[1].getAttribute("aria-pressed") === "false"
      && J(rowsAt()) === J({ "Lead time": "Lead timeMedian days, ordered to goods received1 d", "On time": "On time3 of 4 lots, 75%|75", "Short": "Short2 of 80 units ordered|2.5", "Quality": "QualityNo lot marked yet", "Cancelled or never delivered": "Cancelled or never delivered1 of 4 lots" })
      && !dl().querySelector(".amb-field__hint"),
    "P22 the last 90 days read the recent window beside it: its lead time, on time, short, quality and cancelled, and no hint while the lead is not nothing: " + J(rowsAt()));
    await press(p, seg()[1]);
    ok(seg()[1].getAttribute("aria-pressed") === "true" && /0 d/.test(rowsAt()["Lead time"]), "P23 All time is chosen again from the segment");
    await openVendor(p, "SZ9-NEW");
    const emptyRows = Object.fromEntries([...pageOf(p).querySelectorAll(".adeliveries li.amb-row")].map((r) => [r.getAttribute("data-line"), t(r) + (r.querySelector("progress") ? "|" : "")]));
    ok(J(emptyRows) === J({ "Lead time": "Lead timeMedian days, ordered to goods receivedNone", "On time": "On timeNo lot timed yet", "Short": "ShortNo units ordered", "Quality": "QualityNo lot marked yet", "Cancelled or never delivered": "Cancelled or never deliveredNone of 0 lots" }) && !pageOf(p).querySelector(".adeliveries .amb-field__hint"),
      "P24 a vendor with no lot says None, No lot timed yet and No units ordered, no meter drawn on nothing: " + J(emptyRows));
    await openVendor(p, "SP2-LUM");
  }

  /* Notes */
  {
    const entries = () => [...pageOf(p).querySelectorAll(".anotes .amb-journal__entry")].map((e) => [t(e.querySelector("time")), t(e.querySelector(".amb-journal__ref")), t(e.querySelector(".amb-journal__kind")), t(e.querySelector(".amb-journal__text")), t(e.querySelector(".amb-journal__by")), e.querySelector("time").getAttribute("datetime")]);
    ok(J(entries()) === J([["22 Nov 2026, 10:05", "SP2-LUM", "Note", "Gas at 52 a unit from December if we take 30 units. Follow up on 01 Dec 2026.", "You, on Salt Admin", "2026-11-22T02:05:00.000Z"],
      ["18 Nov 2026, 16:40", "p060", "Delivery", "On time, 4 of 5, none short. Two tins dented.", "You, on Goods received", "2026-11-18T08:40:00.000Z"], ["02 Oct 2026, 09:30", "SP2-LUM", "Note", "Pays on landing.", "You, on Salt Admin", "2026-10-02T01:30:00.000Z"]]) && pageOf(p).querySelector(".anotes ol").classList.contains("amb-journal"),
    "P25 Notes is Ambient's journal, a note's kind Note and a mark's Delivery with its lot, each dated in Kuala Lumpur, and a note's follow-up day said: " + J(entries().map((e) => e[2] + ":" + e[0])));
    const shuffled = clone(VENDOR_PAGES["SP2-LUM"]); shuffled.notes = [shuffled.notes[2], shuffled.notes[0], shuffled.notes[1]]; p.over.pages["SP2-LUM"] = shuffled; await openVendor(p, "SP2-LUM");
    ok(J(entries().map((e) => e[0])) === J(["22 Nov 2026, 10:05", "18 Nov 2026, 16:40", "02 Oct 2026, 09:30"]), "P26 Notes stand newest first whatever order they are read in: " + J(entries().map((e) => e[0])));
    delete p.over.pages["SP2-LUM"]; await openVendor(p, "SP2-LUM");
    const edits = () => p.posts.filter((x) => x.route === "/all/maker/inputs/edit");
    const sheetNow = () => d.getElementById("vSheet"), TEXT = "Gas at 52 a unit from December";
    /* a stage of the note reads the sheet as it finds it, and opens it again if an earlier stage closed it, so a draw that goes wrong at one stage is read at the next */
    const noteSheetNow = async () => { if (!sheetNow()) await press(p, byAct(pageOf(p), "vend.note", "SP2-LUM")); return sheetNow(); };
    /* the vault shut: the words wait, the sheet says so and Send cannot go */
    await press(p, byAct(pageOf(p), "vend.note", "SP2-LUM"));
    let sh = sheetNow(), ta = byAct(sh, "vend.note-text", "SP2-LUM"), send = byAct(sh, "vend.note-send", "SP2-LUM");
    ok(t(sh.querySelector(".amb-sheet__title")) === "Add a note, SP2-LUM" && send.disabled === true && !sh.querySelector(".amb-notice").hidden && /Vault shut\./.test(t(sh.querySelector(".amb-notice"))) && !!byAct(sh, "vend.note-vault") && ta.maxLength === 300
      && t(sh.querySelector(".amb-sheet__foot .amb-field__hint:last-child")) === "It waits under Approve, where the words are checked again." && byAct(sh, "vend.note-next", "SP2-LUM").type === "date",
    "P27 Add a note opens a sheet with its words and a follow-up day, Send held until there are words, with a notice and Open the vault while the vault is shut");
    type(p, ta, TEXT);
    ok(send.disabled === true && !sh.querySelector(".amb-notice").hidden && edits().length === 0, "P28 with the vault shut a note with words cannot be sent: Send stays held and nothing leaves");
    send.disabled = false; send.click(); await p.work.quiet();
    ok(edits().length === 0 && /Open the vault to check the words\./.test(t(sh.querySelector(".amb-sheet__foot"))), "P29 and a Send forced anyway is refused by the one sender, which says to open the vault: " + t(sh.querySelector(".amb-sheet__foot")));
    /* the vault open, with an invented name */
    sh = await noteSheetNow(); ta = byAct(sh, "vend.note-text", "SP2-LUM"); if (!ta.value) type(p, ta, TEXT);
    await V("makerVaultAt=Date.now(); makerVault={base:null,names:{'VZ9-ZZZ':'Zaphod Xe Quill (Bukit Orlen)'},places:{},slip:null}; makerVaultNotify();"); await p.work.quiet();
    sh = sheetNow(); ta = byAct(sh, "vend.note-text", "SP2-LUM"); send = byAct(sh, "vend.note-send", "SP2-LUM");
    ok(sh.querySelector(".amb-notice").hidden === true && send.disabled === false && !sh.querySelector(".amb-field.is-error") && /Checked against the vault on this device\. 30 of 300 characters\./.test(t(sh.querySelector("label.amb-field .amb-field__hint"))),
      "P30 opening the vault under the sheet reads the words again: the notice goes, Send is free and the field counts its characters: " + t(sh.querySelector("label.amb-field")));
    type(p, ta, "Zaphod says gas at 52 a unit");
    const bad = sh.querySelector(".amb-field.is-error");
    ok(!!bad && ta.getAttribute("aria-invalid") === "true" && /^A name or place from your vault is in the note\. Names stay on this device: take it out to send\.$/.test(t(bad.querySelector(".amb-field__error"))) && send.disabled === true && !/zaphod/i.test(t(bad.querySelector(".amb-field__error"))),
      "P31 a word of a vault name in the note is refused as he types, the field in error, the words naming nothing that matched, and Send held: " + t(bad));
    send.disabled = false; send.click(); await p.work.quiet();
    ok(edits().length === 0 && !!sheetNow(), "P32 a Send forced past the held button is refused by the sender's own check: nothing leaves and the sheet stays");
    sh = await noteSheetNow(); ta = byAct(sh, "vend.note-text", "SP2-LUM");
    type(p, ta, "Gas at 52 a unit from December if we take 30 units."); type(p, byAct(sh, "vend.note-next", "SP2-LUM"), "2026-12-10");
    send = byAct(sheetNow(), "vend.note-send", "SP2-LUM");
    ok(send.disabled === false && !sheetNow().querySelector(".amb-field.is-error"), "P33 a clean note frees Send");
    await press(p, send);
    const sent = edits();
    ok(sent.length === 1 && sent[0].body.kind === "partyNote" && sent[0].body.party === "SP2-LUM" && sent[0].body.note === "Gas at 52 a unit from December if we take 30 units." && sent[0].body.next === "2026-12-10" && /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(sent[0].body.at)
      && J(Object.keys(sent[0].body).sort()) === J(["at", "kind", "next", "note", "party"]),
    "P34 Send posts one partyNote edit to the Desk, the code, the words, the follow-up day and its moment, and nothing else: " + J(sent.map((x) => x.body)));
    ok(!sheetNow() && t(pageOf(p).querySelector("[data-note-said]")) === "Sent. It waits under Approve.", "P35 the sheet closes on a sent note and the page says it waits under Approve: " + t(pageOf(p).querySelector("[data-note-said]")));
    /* the Desk refusing it: the sheet stays with the Desk's words and Send is free again */
    p.extraRefuse = true;
  }
  {
    const q = await open(pageWork, { extra: (route) => (route === "/all/maker/inputs/edit" ? { refuse: "A follow-up day is a real date in YYYY-MM-DD." } : undefined) });
    await toVendors(q); await openVendor(q, "SP2-LUM");
    await q.w.__owner("makerVaultAt=Date.now(); makerVault={base:null,names:{},places:{},slip:null}; makerVaultNotify();");
    await press(q, byAct(pageOf(q), "vend.note", "SP2-LUM"));
    const sh = q.d.getElementById("vSheet"); type(q, byAct(sh, "vend.note-text", "SP2-LUM"), "A plain note"); await press(q, byAct(sh, "vend.note-send", "SP2-LUM"));
    const kept = q.d.getElementById("vSheet"), said = kept ? t(kept.querySelector(".amb-sheet__foot")) : "(the sheet closed)";
    ok(!!kept && /real day|Pick a real day|real date/.test(said) && byAct(kept, "vend.note-send", "SP2-LUM").disabled === false && t(pageOf(q).querySelector("[data-note-said]")) === "",
      "P36 a note the Desk refuses stays in its sheet with the Desk's words in plain form, Send free to try again, and the page says nothing was sent: " + said);
    q.w.close();
  }
  {
    /* the request's moment is pinned (review round 1): the Desk files one row for one moment, so a Send whose answer was lost and is tapped again is the same request and files one row; the clock moves between the taps,
       so a moment minted afresh by each tap would differ */
    const q = await open(pageWork);
    try {
      await toVendors(q); await openVendor(q, "SP2-LUM");
      await q.w.__owner("makerVaultAt=Date.now(); makerVault={base:null,names:{},places:{},slip:null}; makerVaultNotify();");
      const posts = () => q.posts.filter((x) => x.route === "/all/maker/inputs/edit"), sheetOf = () => q.d.getElementById("vSheet");
      const note = async (words) => { await press(q, byAct(pageOf(q), "vend.note", "SP2-LUM")); type(q, byAct(sheetOf(), "vend.note-text", "SP2-LUM"), words); return sheetOf(); };
      let sh = await note("Gas at 52 a unit from December"), send = byAct(sh, "vend.note-send", "SP2-LUM");
      q.fail.add("/all/maker/inputs/edit");   /* the Desk is not reached: the answer is lost, as a relay timeout loses it, after the request left */
      await press(q, send);
      const first = posts().map((x) => x.body.at), kept = !!sheetOf() && byAct(sheetOf(), "vend.note-send", "SP2-LUM").disabled === false;
      clock = NOW + 90000; q.fail.delete("/all/maker/inputs/edit");
      await press(q, byAct(sheetOf(), "vend.note-send", "SP2-LUM"));
      const both = posts().map((x) => x.body.at);
      ok(first.length === 1 && both.length === 2 && both[0] === both[1] && /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(both[0]) && kept && !sheetOf(),
        "P50 a Send whose answer was lost and is tapped again posts the same moment, so the Desk files one note: " + J(both) + " (the clock then " + new Date(clock).toISOString() + ")");
      /* the words changed after a lost answer are another request, and a note opened after one was answered is another: each takes its own moment */
      clock = NOW + 180000; q.fail.add("/all/maker/inputs/edit");
      sh = await note("Gas at 52 a unit from December"); await press(q, byAct(sh, "vend.note-send", "SP2-LUM"));
      clock = NOW + 270000; type(q, byAct(sheetOf(), "vend.note-text", "SP2-LUM"), "Gas at 53 a unit from December"); q.fail.delete("/all/maker/inputs/edit");
      await press(q, byAct(sheetOf(), "vend.note-send", "SP2-LUM"));
      const later = posts().map((x) => x.body.at);
      ok(later.length === 4 && later[2] !== later[3] && later[2] !== both[0] && later[3] !== both[0] && later[3] === new Date(NOW + 270000).toISOString(),
        "P51 words changed after a lost answer are a new request with a new moment, and a note opened after one was sent has its own: " + J(later));
    } finally { clock = NOW; q.w.close(); }
  }

  /* Loans, Also a customer and the end group */
  {
    const lo = pageOf(p).querySelector(".abooks");
    const rowsL = [...lo.querySelectorAll(".aloans li")].map((r) => [t(r), (r.querySelector("[data-act]") || { getAttribute: () => "" }).getAttribute("data-act") + ":" + (r.querySelector("[data-act]") || { getAttribute: () => "" }).getAttribute("data-key")]);
    ok(t(lo.querySelector("h2")) === "Loans" && J(rowsL) === J([["Lent, 01 Sep 20265.00 left", "vend.repay:loan-v1"], ["Borrowed stock, 01 Aug 2026Repaid", ":"], ["Lend or borrow", "vend.loan:SP2-LUM"]]),
      "P37 Loans lists the loans with this code, a row that opens its repayment while any is left and a plain row once repaid, and Lend or borrow: " + J(rowsL));
    await press(p, byAct(lo, "vend.repay", "loan-v1"));
    const pick = d.querySelector('[data-act="record.repay.loan"]');
    ok(formSheetOpen(d) && !!pick && pick.value === "loan-v1" && !d.querySelector('#makerInputs [data-form="repayment"]').hidden, "P38 a loan row opens the Repayment form, in the forms' sheet, with that loan chosen, as the account card's does (06 Dec 2026, Vendors part 8: Record is retired): " + (pick ? J(pick.value) : "no select"));
    await press(p, byAct(d, "record.form-back")); await toVendors(p); await openVendor(p, "SP2-LUM");
    await press(p, byAct(pageOf(p), "vend.loan", "SP2-LUM"));
    const party = d.querySelector('[data-act="record.loan.party"]');
    ok(!d.querySelector('#makerInputs [data-form="loan"]').hidden && formSheetOpen(d) && !!party && party.value === "SP2-LUM", "P39 Lend or borrow opens the Loan form, in the forms' sheet, with the vendor chosen: " + (party ? J(party.value) : "no select"));
    await toVendors(p); await openVendor(p, "SA1-KOV");
    ok(t(pageOf(p).querySelector(".aloans")) === "With SA1-KOVNone" && !byAct(pageOf(p), "vend.loan", "SA1-KOV"),
      "P40 a vendor with no loan says None, and one that is no associate or partner draws no Lend or borrow (21 Dec 2026, his word: loans are for those alone): " + t(pageOf(p).querySelector(".aloans")));
    await openVendor(p, "SP2-LUM");
    ok(!pageOf(p).querySelector(".aalso"), "P41 a vendor that is no customer draws no Also a customer row");
    await openVendor(p, "CX1-ZED");
    const also = pageOf(p).querySelector(".aalso"), ak = [...pageOf(p).children].map((c) => ["ahead", "astand", "aorders", "aprices", "adeliveries", "anotes", "abooks", "aalso", "aend", "afoot"].find((k) => c.classList.contains(k)));
    /* the page is handed the roster alone ({code, username}), as the live one is, so the value can only be read off the sheet's row: an account that owes 100 says They owe 100, as the canvas and the customer's own card say it */
    const rosterShaped = await V("OWNER.accounts.length>0&&OWNER.accounts.every(function(x){ return Object.keys(x).sort().join('+')==='code+username'; })");
    ok(!!also && t(also.querySelector("h3")) === "Both sides" && t(byAct(also, "vend.also", "CX1-ZED")) === "Also a customerThey owe 100" && ak.indexOf("aalso") === ak.indexOf("abooks") + 1 && rosterShaped === true,
      "P42 a vendor that is also a customer draws Also a customer after Loans, with what the account owes as the customer's card says it, read off the sheet's row though the page holds only the roster (" + rosterShaped + "): " + t(also));
    {
      /* an account that owes nothing says its state, read off the sheet's row too: Opened once it has been, and what the customer's card says of a credit he holds */
      const standing = async (patch) => {
        const q = await open(pageWork, { sheetAnswer: (j) => ({ ...j, accounts: j.accounts.map((a) => (a.code === "CX1-ZED" ? { ...a, ...patch } : a)) }) });
        try { await toVendors(q); await openVendor(q, "CX1-ZED"); return t(byAct(pageOf(q), "vend.also", "CX1-ZED")); } finally { q.w.close(); }
      };
      const said = [await standing({ flag: "clear", t: { owed: 0, toGet: 0, refund: 0, pend: 0 } }), await standing({ flag: "refund", t: { owed: 0, toGet: 0, refund: 20, pend: 0 } })];
      ok(J(said) === J(["Also a customerOpened", "Also a customerTheir credit 20"]),
        "P42c Also a customer says the account's state when nothing is owed (Opened) and the customer's own words for what stands (Their credit 20), each read off the sheet's row of a page holding only the roster: " + J(said));
    }
    await V("openCard(null)");   /* the account card an earlier check opened is let go, so the tap is the one that opens it */
    await press(p, byAct(also, "vend.also", "CX1-ZED"));
    ok(!d.getElementById("oCustomers").hidden && !!d.querySelector('#aopen [data-acct="abcd-efgh"]'), "P43 Also a customer opens the account card of that code, one code, two pages");
    await toVendors(p); await openVendor(p, "SP2-LUM");
    const end = pageOf(p).querySelector(".aend"), foot = pageOf(p).querySelector(".afoot");
    ok(J([...end.querySelectorAll("button")].map((b) => t(b) + ":" + b.getAttribute("data-act"))) === J(["Change a name or place:vend.rename", "Place on the map:vend.place"]) && J([...foot.querySelectorAll("button")].map((b) => t(b) + ":" + b.getAttribute("data-act") + ":" + b.getAttribute("data-key"))) === J(["Log a purchase:vend.log:SP2-LUM"])
      && foot.classList.contains("amb-foot") && pageOf(p).lastElementChild === foot && foot.querySelector("button").classList.contains("amb-pill--block"),
    "P44 the end group holds Change a name or place and Place on the map, and the foot's one pill is Log a purchase");
    await press(p, byAct(end, "vend.rename")); const amendWho = d.querySelector('[data-act="record.amend-id.party"]');
    ok(!d.querySelector('#makerInputs [data-form="change-a-name-or-place"]').hidden && !!amendWho && amendWho.value === "SP2-LUM", "P45 Change a name or place opens its form, in the forms' sheet, with the vendor chosen (06 Dec 2026, Vendors part 8: Record is retired): " + (amendWho ? J(amendWho.value) : "no select"));
    await press(p, byAct(d, "record.form-back")); await toVendors(p); await openVendor(p, "SP2-LUM");
    await press(p, byAct(pageOf(p).querySelector(".aend"), "vend.place"));
    const placeWho = d.querySelector('[data-act="record.place.party"]');
    ok(!d.querySelector('#makerInputs [data-form="place-on-the-map"]').hidden && !!placeWho && placeWho.value === "SP2-LUM", "P46 Place on the map opens its form, in the forms' sheet, with the vendor chosen: " + (placeWho ? J(placeWho.value) : "no select"));
    await toVendors(p); await openVendor(p, "SP2-LUM");
    /* the foot's pill and a row's pill open the one sheet (it was Record's form), each with its own vendor fixed */
    await press(p, byAct(pageOf(p).querySelector(".afoot"), "vend.log", "SP2-LUM"));
    const lpFoot = d.getElementById("vSheet");
    ok(!!lpFoot && t(lpFoot.querySelector(".amb-sheet__title")) === "Log a purchase" && t(lpFoot.querySelector(".amb-setting__value")) === "SP2-LUM", "P47 the foot's pill and a row's pill open the same Log a purchase");
    await press(p, byAct(d, "vend.sheet-close"));
    await toVendors(p);
    await press(p, byAct(d.getElementById("vlist"), "vend.log", "SD5-NOR"));
    const lpRow = d.getElementById("vSheet");
    ok(!!lpRow && t(lpRow.querySelector(".amb-setting__value")) === "SD5-NOR" && d.querySelectorAll("#vSheet").length === 1, "P48 a row's pill opens Log a purchase for that vendor: " + (lpRow && t(lpRow.querySelector(".amb-setting__value"))));
    await press(p, byAct(d, "vend.sheet-close"));
    await toVendors(p); await openVendor(p, "SP2-LUM");
    await press(p, byAct(d, "part.vendors.vendors"));
    ok(!d.getElementById("oVend").classList.contains("open") && d.getElementById("vopen").hidden && !d.getElementById("vnone").hidden && !d.querySelector("#vlist [aria-current]"),
      "P49 the Vendors tab, tapped while a vendor's page is open, returns to the list, as Customers' Accounts tab does");
    await toVendors(p);
  }

  /* ---- C: Compare ---- */
  await toVendors(p, "compare");
  {
    const box = d.getElementById("vCompare"), head = () => [...box.querySelectorAll("thead th")].map((x) => t(x)), body = () => [...box.querySelectorAll("tbody tr")].map((r) => [t(r.querySelector("th")), ...[...r.querySelectorAll("td")].map((x) => t(x))]);
    ok(!box.hidden && t(box.querySelector(".amb-lead")) === "Salt from two vendors; SA1-KOV’s newest lot is the lowest a unit." && J([...box.querySelectorAll(".amb-segment__opt")].map((b) => t(b) + ":" + b.getAttribute("aria-pressed"))) === J(["Salt:true", "Oil:false"])
      && !!box.querySelector(".amb-segment--wrap") && !!box.querySelector(".amb-segment__opt .amb-chip.amb-kind-1"),
    "C1 Compare chooses a book by its tab, a chip each, and leads with a sentence naming the lowest newest lot: " + t(box.querySelector(".amb-lead")));
    ok(J(head()) === J(["Measure", "SA1-KOV", "SF4-DAL"]) && t(box.querySelector("caption")) === "Salt by vendor"
      && J(body()) === J([["Newest lot", "53.00", "64.00"], ["Median", "52.00", "62.00"], ["Lots", "32", "2"], ["Units", "1,280", "37"], ["Lead time", "0 d", "1 d"], ["On time", "97%", "100%"], ["Last bought", "18 Nov", "08 Jul"]]),
    "C2 the table is transposed: a vendor a column, the measures down the side, so a book's vendors read across: " + J(body()));
    await press(p, byAct(box, "vend.compare-book", "oil"));
    ok(J(head()) === J(["Measure", "SP2-LUM", "SM3-RIV"]) && t(box.querySelector(".amb-lead")) === "Oil from two vendors; SP2-LUM’s newest lot is the lowest a unit." && t(box.querySelector("caption")) === "Oil by vendor" && body()[0][1] === "7.60" && byAct(box, "vend.compare-book", "oil").getAttribute("aria-pressed") === "true",
      "C3 another book's tab draws that book's vendors alone: " + J(head()));
    /* a vendor that landed lots with no ordered day logged has no lead time and no timed lots: None for each, never null d or NaN% */
    ok(J(body().filter((r) => /^(Lead time|On time)$/.test(r[0]))) === J([["Lead time", "0 d", "None"], ["On time", "88%", "None"]]),
      "C5 a vendor whose landed lots carry no ordered day says None for Lead time and On time: " + J(body().filter((r) => /^(Lead time|On time)$/.test(r[0]))));
    ok(!!box.querySelector("thead .acode[data-who]") && !!box.querySelector(".amb-basis") && box.querySelector("table").classList.contains("amb-table"), "C4 the vendors' codes carry their mark for Show names and the table says what it reads");
    await press(p, byAct(box, "vend.compare-book", "salt"));
  }
  await toVendors(p);

  /* ---- N: New vendor and New customer ---- */
  {
    const vrow = d.querySelector('#oVendors [data-act="vend.new"]'), crow = d.querySelector('#oCustomers [data-act="acct.new"]');
    const shape = (b) => b.outerHTML.replace(/New (vendor|customer)/, "NEW").replace(/vend\.new|acct\.new/, "ACT");
    ok(!!vrow && !!crow && t(vrow) === "New" && t(crow) === "New" && vrow.getAttribute("aria-label") === "New vendor" && crow.getAttribute("aria-label") === "New customer" && shape(vrow) === shape(crow) && !!vrow.querySelector("svg") && vrow.classList.contains("amb-pill")
      && vrow.closest(".amb-lede").querySelector("#vlead") !== null && crow.closest(".amb-lede").querySelector("#mFoot") !== null,
    "N1 New vendor heads Vendors' list and New customer Customers', the same pill with its plus, beside the lede: " + t(vrow) + " / " + t(crow));
    await press(p, vrow);
    const form = () => d.querySelector('#makerInputs [data-form="new-customer"]'), role = (k) => d.querySelector('[data-act="record.add-id.role"][data-key="' + k + '"]');
    ok(formSheetOpen(d) && !!form() && !form().hidden && role("supplier").checked === true && role("customer").checked === false && t(role("supplier").closest("label")) === "Vendor" && !/Supplier/.test(t(form().querySelector("fieldset.maker-tiles, .mrow"))),
      "N2 New vendor opens the Add ID form, in the forms' sheet, with its Role set to Vendor, the stored kind still supplier, and the Role's word is Vendor, never Supplier: " + t(role("supplier").closest("label")));
    await press(p, byAct(d, "record.form-back")); await toVendors(p); enter(d, "customers", "accounts"); await p.work.quiet();
    await press(p, d.querySelector('#oCustomers [data-act="acct.new"]'));
    ok(!form().hidden && role("customer").checked === true && role("supplier").checked === false && formSheetOpen(d),
      "N3 New customer opens the same form with its Role set to Customer");
    const roles = [...d.querySelectorAll('[data-act="record.add-id.role"]')].map((r) => r.getAttribute("data-key") + ":" + t(r.closest("label")));
    ok(roles.includes("supplier:Vendor") && !roles.some((r) => /Supplier/.test(r)), "N4 no choice of the Role says Supplier: " + J(roles));
    await toVendors(p);
  }

  /* ---- D: the display audits, extended to Vendors ---- */
  const docTable = new Set(docActs() || []);
  {
    await openVendor(p, "SP2-LUM"); await press(p, byAct(pageOf(p), "vend.note", "SP2-LUM"));
    const a1 = actAudit(d); await press(p, byAct(d.getElementById("vSheet"), "vend.sheet-close"));
    await press(p, byAct(pageOf(p), "vend.history", "SP2-LUM")); const a2 = actAudit(d); await press(p, byAct(d.getElementById("vSheet"), "vend.sheet-close"));
    await openVendor(p, "CX1-ZED"); const a3 = actAudit(d);
    await toVendors(p, "compare"); const a4 = actAudit(d); await toVendors(p);
    const all = [a1, a2, a3, a4], vendorActs = new Set(all.flatMap((a) => [...a.acts]).filter((x) => /^(vend|part\.vendors|nav\.vendors|acct\.new)/.test(x)));
    const missing = all.flatMap((a) => a.missing), clashes = all.flatMap((a) => a.clashes), undoc = [...vendorActs].filter((x) => !docTable.has(x));
    ok(missing.length === 0 && clashes.length === 0 && vendorActs.size >= 24 && undoc.length === 0,
      "D1 every control of the Vendors place, its list, pages, sheets and Compare, carries a stable data-act, none twice in a card, and each act stands in the table of docs/STATEMENTS.md (" + vendorActs.size + "): " + J({ missing, clashes, undoc }));
  }
  {
    /* THE RECIPES ARE WORN: every class the Vendors place draws is Ambient's, the site's layer's, one Customers' own list and card draw too (the shared hooks), or a named hook of this place that no rule styles */
    const classesIn = (nodes) => new Set(nodes.flatMap((n) => [n, ...n.querySelectorAll("*")]).flatMap((n) => (n.getAttribute && n.getAttribute("class") ? n.getAttribute("class").split(/\s+/) : [])).filter(Boolean));
    /* and the words of a book's name drawn in each state read, outside a chip and the spots the canvas draws them in (admin-words' VENDOR_BOOK_WORDS): none may stand anywhere else */
    const EXEMPT = "#vlist .amb-row__sub, .avend__tile .amb-tile__label, .aquote .amb-settings__head, .acost .amb-setting__name, .ashare .amb-setting__name, #vSheet .amb-chart__title, #vCompare .amb-lead, #vCompare caption, #vopen .amb-journal__text";
    const BOOKISH = /\b(salt|oil|candy|rice|gas)\b(?!\s+(?:account|admin|counter|command|desk)\b)/i, loose = [];
    const readWords = (nodes) => nodes.forEach((root) => {
      const walk = root.ownerDocument.createTreeWalker(root, 4);
      while (walk.nextNode()) { const n = walk.currentNode, par = n.parentElement; if (par && !par.closest("svg, .amb-chip, " + EXEMPT) && BOOKISH.test(n.nodeValue)) loose.push(n.nodeValue.trim().slice(0, 60)); }
      root.querySelectorAll("[aria-label],[title],[placeholder]").forEach((e) => ["aria-label", "title", "placeholder"].forEach((k) => { if (BOOKISH.test(e.getAttribute(k) || "")) loose.push(k + ": " + e.getAttribute(k).slice(0, 60)); }));
    });
    const css = AMB_CSS + SITE_CSS, known = new Set([...css.matchAll(/\.([a-zA-Z][\w-]*)/g)].map((m) => m[1]));
    await openVendor(p, "SP2-LUM"); await press(p, byAct(pageOf(p), "vend.history", "SP2-LUM"));
    readWords([d.getElementById("oVendors"), d.getElementById("vSheet")]); const used = classesIn([d.getElementById("oVendors"), d.getElementById("vSheet")]); await press(p, byAct(d.getElementById("vSheet"), "vend.sheet-close"));
    await press(p, byAct(pageOf(p), "vend.note", "SP2-LUM")); { readWords([d.getElementById("vSheet")]); for (const c of classesIn([d.getElementById("vSheet")])) used.add(c); } await press(p, byAct(d.getElementById("vSheet"), "vend.sheet-close"));
    await press(p, byAct(pageOf(p), "vend.spend", "SP2-LUM")); { readWords([d.getElementById("vSheet")]); for (const c of classesIn([d.getElementById("vSheet")])) used.add(c); } await press(p, byAct(d.getElementById("vSheet"), "vend.sheet-close"));
    await openVendor(p, "CX1-ZED"); readWords([d.getElementById("oVendors")]); for (const c of classesIn([d.getElementById("oVendors")])) used.add(c);
    await toVendors(p, "compare"); readWords([d.getElementById("oVendors")]); for (const c of classesIn([d.getElementById("oVendors")])) used.add(c);
    /* the classes Customers draws beside, drawn by the same functions: its list, its card and its new row */
    enter(d, "customers", "accounts"); await p.work.quiet(); await press(p, byAct(d, "acct.open", "a:abcd-efgh"));
    const shared = classesIn([d.getElementById("oCustomers")]);   /* the place's head (its parts, its status, Approve and Ledger) and its list and card are one markup for both places */
    const HOOKS = ["ovendor", "scard", "avend__tiles", "avend__tile", "avend__spark", "aorders", "aprices", "adeliveries", "adelbox", "anotes", "anoteact", "aalso", "aquote", "acost", "asheets", "ashare", "vsheet", "ahead__differs", "asheet"];
    const unknown = [...used].filter((c) => !known.has(c) && !shared.has(c) && !HOOKS.includes(c)), stale = HOOKS.filter((c) => !used.has(c));
    ok(unknown.length === 0 && stale.length === 0 && /\.avend__tiles/.test(SITE_CSS) && !/#(?:oVend|vlist|vside|vopen)\b[^{]*\{[^}]*#[0-9a-f]{3,6}\b/i.test(SITE_CSS),
      "D2 the recipes are worn: every class the Vendors place draws is Ambient's, the site layer's or a hook Customers' own parts share, apart from " + HOOKS.length + " named hooks that carry no rule, and none of them is left undrawn: " + J({ unknown, stale }));
    await toVendors(p); await openVendor(p, "SP2-LUM");   /* a vendor's page is drawn while it is open: the tab tapped again closes it (31 Dec 2026) */
    const ids = ["oVendors", "oVend", "vlist", "vside", "vnone", "vopen", "vCompare", "vlead", "vq", "vfil", "vcount"], missingIds = ids.filter((i) => !d.getElementById(i));
    const siteVendor = [...new Set([...SITE_CSS.matchAll(/(#v[A-Za-z]+|#oVend\b|\.avend__\w+|\.ovendor)/g)].map((m) => m[1]))];
    const dead = siteVendor.filter((s) => { try { return !d.querySelector(s); } catch (e) { return true; } });
    ok(missingIds.length === 0 && siteVendor.length >= 7 && dead.length === 0 && /#oVend\.open #vlist/.test(SITE_CSS) && /#oVend:not\(\.open\) #vside/.test(SITE_CSS),
      "D3 no rule of design/site.css names a Vendors hook the page does not draw (" + siteVendor.length + " named): " + J({ missingIds, dead }));
    ok(loose.length === 0 && /Oil, Gas/.test(sub(d, "SP2-LUM")), "D7 a book's name is drawn in words only where the canvas draws it (a row's second line, a rate tile's label, the quote's head, the cost and share rows, the chart's title, Compare's lead and caption, the words of a note as he wrote it), and elsewhere only in its chip: " + J(loose));
    await toVendors(p);
  }

  /* the measure: Vendors drawn as each width sees it, the page's width queries answered for that width */
  const holds = (q, px) => q.split(",").some((one) => { const fs = one.split(/\band\b/).map((s) => s.trim()).filter(Boolean);
    return fs.length > 0 && fs.every((f) => { const x = /^\(\s*(min|max)-width\s*:\s*([\d.]+)px\s*\)$/.exec(f); return !!x && (x[1] === "min" ? px >= +x[2] : px <= +x[2]); }); });
  const atWidth = (h, px) => h.replace(/@media\s*([^{]+)\{/g, (m, q) => (holds(q, px) ? "@media all{" : "@media " + q.replace(/\(\s*(min|max)-width\s*:\s*([\d.]+)px\s*\)/g, (f, k, v) => ((k === "min" ? px >= +v : px <= +v) ? "(min-width: 0px)" : "(max-width: 0px)")) + "{"));
  const atContainer = (h, px) => h.replace(/@container\s+amb\s*\(([^)]*)\)\s*\{/g, (m, q) => "@media all and (" + q + ") {").replace(/@media all and \((min|max)-width:\s*([\d.]+)px\)\s*\{/g, (m, k, v) => ((k === "min" ? px >= +v : px <= +v) ? "@media all{" : "@media (max-width: 0px){"));
  const TARGETS = 'button, a[href], input:not([type="hidden"]), select, textarea, summary, [role="button"]';
  const px = (v) => (/px$/.test(v) ? parseFloat(v) : v === "0" ? 0 : NaN);
  const seen = {};
  for (const width of [390, 1180, 1440, 1920]) {
    const q = await open(pageWork, { landing: (...a) => atContainer(atWidth(landingPage(...a), width), width) });
    try {
      await toVendors(q);
      const dd = q.d, ww = q.w, shown = (n) => { for (let e = n; e && e !== dd.body; e = e.parentElement) { if (e.hidden || ww.getComputedStyle(e).display === "none") return false; } return true; };
      const disp = (sel) => { const n = dd.querySelector(sel); return n ? ww.getComputedStyle(n).display : "none"; };
      const before = { list: shown(dd.getElementById("vlist")), side: shown(dd.getElementById("vside")), none: shown(dd.getElementById("vnone")) };
      await openVendor(q, "SP2-LUM");
      const after = { list: shown(dd.getElementById("vlist")), side: shown(dd.getElementById("vside")), find: shown(dd.getElementById("vq")), back: shown(dd.querySelector("#vopen .aback")), page: shown(dd.querySelector("#vopen .ovendor .ahead")) };
      const wide = width >= 960;
      /* a view's controls and widths (review round 1: every view, the three sheets and Compare as well as the list and a page): each control shown inside the scope is 44px by the system's own rule, and nothing in it is given a width
         wider than the screen or scrolls sideways (no fixed width past the width read, an overflow-x of auto or scroll, or a table wider than its box) */
      const measure = (scope) => {
        const controls = [...dd.querySelectorAll(TARGETS.split(", ").map((x) => scope + " " + x).join(", "))].filter(shown);
        const tall = controls.filter((c) => { const cs = ww.getComputedStyle(c), h = px(cs.minHeight), hh = px(cs.height); return !(h >= 44 || hh >= 44); }).map((c) => c.getAttribute("data-act") || c.tagName);
        const wides = [...dd.querySelectorAll(scope + " *")].filter((n) => { const cs = ww.getComputedStyle(n); return px(cs.width) > width || px(cs.minWidth) > width || /auto|scroll/.test(cs.overflowX) && !n.classList.contains("amb-segment"); }).map((n) => n.tagName + "." + n.className);
        return { controls: controls.length, tall, wides };
      };
      const views = { page: measure("#oVendors") };
      for (const [name, act] of [["note", "vend.note"], ["history", "vend.history"], ["spend", "vend.spend"]]) {
        await press(q, byAct(pageOf(q), act, "SP2-LUM")); views[name] = measure("#vSheet"); await press(q, byAct(dd.getElementById("vSheet"), "vend.sheet-close"));
      }
      await toVendors(q, "compare"); views.compare = measure("#oVendors");
      seen[width] = { wide, before, after, views, tall: Object.values(views).flatMap((v) => v.tall), wides: Object.values(views).flatMap((v) => v.wides), controls: views.page.controls, panes: disp("#oVend .amb-split") };
    } finally { q.w.close(); }
  }
  ok([390, 1180, 1440, 1920].every((x) => { const s = seen[x]; return s.wide ? s.before.list && !s.before.side && !s.before.none && s.after.list && s.after.side && s.after.page && !s.after.back : s.before.list && !s.before.side && !s.after.list && s.after.side && s.after.back && s.after.page; }),
    "D4 the list has the width to itself until a vendor is opened (26 Dec 2026), whose page then stands beside it from 960px (1180, 1440 and 1920) with no way back, and in the list's place below it (390) with one: " + J(Object.fromEntries(Object.entries(seen).map(([k, s]) => [k, [s.before, s.after]]))));
  ok([390, 1180, 1440, 1920].every((x) => { const v = seen[x].views; return v.page.controls > 10 && v.note.controls >= 5 && v.history.controls >= 3 && v.spend.controls >= 1 && v.compare.controls >= 3 && seen[x].tall.length === 0; }),
    "D5 every control of the Vendors place, its list and a vendor's page, its three sheets (Close, the book tabs, The figures, Note, Follow up on, Send, Open the vault) and Compare, is 44px high by the system's own rule at 390, 1180, 1440 and 1920: "
    + J(Object.fromEntries(Object.entries(seen).map(([k, s]) => [k, Object.entries(s.views).map(([n, v]) => n + " " + v.controls).join(", ") + "; short: " + J(s.tall)]))));
  ok([390, 1180, 1440, 1920].every((x) => seen[x].wides.length === 0),
    "D6 nothing in the Vendors place, its sheets and Compare included, is given a width past the screen or scrolls sideways at 390, 1180, 1440 and 1920: " + J(Object.fromEntries(Object.entries(seen).map(([k, s]) => [k, s.wides]))));
  p.w.close();
}
const document_focus = (d) => d.activeElement;
