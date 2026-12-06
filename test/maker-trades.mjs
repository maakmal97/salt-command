import { FROZEN_BOOK } from "./frozen.mjs";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { webcrypto } from "node:crypto";
import { JSDOM } from "jsdom";
import { landingPage } from "../stmt/page.js";
import { handleMaker } from "../stmt/maker.js";
import worker from "../src/worker.js";
import { runDrafter } from "../src/drafter.js";
import { makerTradeBatch } from "../src/maker-inputs.js";
import { plan } from "../tools/fold.mjs";
import E from "../engine/position.mjs";
import { openMaster } from "../tools/payload.mjs";
import { answerSheets, tile, tileGroup, wakeForms } from "./maker-act.mjs";
import { VENDOR_LIST } from "./vendor-fixtures.mjs";

const AT = "2099-10-05T01:00:00.000Z";
const body = (patch = {}) => ({ at: AT, product: "salt", party: "CX1-ZED", date: "2099-10-05",
  qty: 1, total: 130, cash: 170, movedUnits: 1, handover: "delivered", delivery: 40,
  extras: [{ product: "oil", qty: 2, total: 30, cash: 30, movedUnits: 2 }], ...patch });
/* 03 Nov 2026: the body Record's form used to send for the two-book sale it typed (cash 0, delivery 40), stamped as it chose; the form sends it no more, so a check posts it itself */
export const formSale = (at, patch = {}) => body({ at, cash: 0, extras: [{ product: "oil", qty: 2, total: 30, cash: 0, movedUnits: 2 }], ...patch });
/* and what the form did when the Worker named a booked twin and he said yes on the Sheet: send it again with that twin named, on the book it belongs to, until none is named */
export async function postAgreeing(post, path, input) {
  let sent = structuredClone(input), answer = await post(path, sent);
  for (let i = 0; i < 4 && answer.status === 409 && answer.json && answer.json.twin && answer.json.twin.second; i++) {
    const index = answer.json.twin.index || 0;
    if (index === 0) sent.second = answer.json.twin.second; else sent.extras[index - 1].second = answer.json.twin.second;
    sent.at = new Date(Date.parse(sent.at) + 1).toISOString();   /* the form's stamp moved with its content, as a changed request's does */
    answer = await post(path, sent);
  }
  return { ...answer, sent };
}
const book = () => ({ version: "trade-fixture", sales: [], purchases: [],
  state: { PRODUCTS: { salt: {}, oil: {}, gas: { retired: true } },
    roster: ["CX1-ZED", "AX1-ZED", "AX1-ZED-R", "SX1-ZED", "CA1-ZED", "CA1-ZED-R"], associates: ["AX1-ZED", "CA1-ZED"] },
  pricing: { v: "trade-fixture", byProduct: { salt: { stockCost: 40 }, oil: { stockCost: 8 } } } });

/* 21 Nov 2026 (item 2, every sale has its order): Salt Admin's sale is the recovery road now, taken only with `recovery: true` while D1 sale_recovery
   is on. These checks hold that road's machinery to account, so the world turns the switch on and a sale it posts asks for recovery, unless `strict`
   (test/sale-has-order.mjs), which leaves both as they ship. */
export function world({ strict = false } = {}) {
  const sqlite = new DatabaseSync(":memory:"), b = book();
  for (const f of readdirSync(new URL("../migrations/", import.meta.url)).filter((s) => /^[0-9]+_.*[.]sql$/.test(s)).sort())
    sqlite.exec(readFileSync(new URL("../migrations/" + f, import.meta.url), "utf8"));
  if (!strict) sqlite.exec("UPDATE sale_recovery SET mode='on' WHERE one=1");
  for (const [k, v] of Object.entries({ ...b.state, PRICING: b.pricing }))
    sqlite.prepare("INSERT INTO state(key,doc) VALUES (?,?)").run(k, JSON.stringify(v));
  sqlite.exec("INSERT INTO snapshot(one,v,stamped) VALUES (1,'trade-fixture',NULL)");
  const bound = (st, args) => ({ run() { return { meta: { changes: Number(st.run(...args).changes) } }; },
    first() { return st.get(...args) || null; }, all() { return { results: st.all(...args) }; } });
  const d1 = { prepare(sql) { const st = sqlite.prepare(sql); return Object.assign(bound(st, []), { bind: (...a) => bound(st, a) }); },
    batch(list) { sqlite.exec("BEGIN IMMEDIATE"); try { const out = list.map((s) => s.run()); sqlite.exec("COMMIT"); return out; }
      catch (error) { sqlite.exec("ROLLBACK"); throw error; } } };
  const map = new Map(), puts = [];
  const kv = { get: async (k, type) => { const v = map.get(k) ?? null; return type === "json" && v ? JSON.parse(v) : v; },
    put: async (k, v) => { puts.push([k, v]); map.set(k, v); }, delete: async (k) => map.delete(k),
    list: async ({ prefix = "" } = {}) => ({ keys: [...map.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }) };
  const key = "counter-trades-fixture-key-0123456789", calls = [];
  const desk = { SALT_LEDGER: d1, SALT_QUEUE: kv, COUNTER_MAKER_KEY: key };
  const counter = { COUNTER_MAKER_KEY: key, DESK_MAKER: { fetch(request) {
    calls.push(new URL(request.url).pathname); return worker.fetch(request, desk, { waitUntil() {} });
  } } };
  const asks = (p, value) => !strict && /\/inputs\/sale$/.test(p) && value && typeof value === "object" && !Array.isArray(value) && !("recovery" in value)
    ? { ...value, recovery: true } : value;
  const call = (p, value, identity = { email: "maakmal97@icloud.com" }) =>
    handleMaker(new Request("https://counter.test" + p, value === undefined ? {} : {
      method: "POST", body: JSON.stringify(asks(p, value)) }), counter, p, identity);
  const drafts = () => sqlite.prepare("SELECT * FROM draft ORDER BY id").all().map((r) =>
    ({ ...r, row: JSON.parse(r.row), entry: JSON.parse(r.entry), flags: JSON.parse(r.flags) }));
  return { sqlite, b, kv, map, puts, desk, calls, call, drafts };
}

const button = (root, label) => [...root.querySelectorAll("button")].find((e) => e.textContent === label);
/* 27 Oct 2026: the tail (Handed over, Cash paid) stands after the added books, so the form's own row is the one outside an added book */
const mainField = (root, label) => [...root.querySelectorAll("label, div.amb-field")].filter((e) => !e.closest(".maker-extra-trade"))
  .find((e) => e.firstChild.textContent === label)?.querySelector("input,select");
const field = (root, label) => [...root.querySelectorAll("label, div.amb-field")]
  .find((e) => e.firstChild.textContent === label)?.querySelector("input,select");
/* 22 Oct 2026 (multi-tick Approve): a card's Approve chooses; the bar's Confirm asks on the sheet, and its go sends the batch */
async function decide(doc, work, approve) {
  approve.click(); await work.quiet();
  const confirm = doc.querySelector('[data-act="approve.confirm"]');
  if (confirm) { confirm.click(); await work.quiet(); }
  const go = doc.getElementById("ynGo");
  if (go) { go.click(); await work.quiet(); }
}
/* 27 Oct 2026: forge, a code the roster does not hold, is added to the catalog the page is given, so a typed Who the page would refuse reaches the Counter and the Desk, which are what these checks hold to account.
   03 Nov 2026 (his decision, Record records no new sale): with no row chosen the form is a purchase, so this page types a two-book PURCHASE. A new sale is posted with post(), the
   body the form used to send, straight to the same route through the page's own fetch, so the real bridge and Worker still run. rows are sale rows added to the catalog, for a check
   that changes one (pick(rid) chooses it under Row). */
/* 06 Dec 2026, Vendors part 8: the list Vendors draws, with a row for the code a purchase is logged for (the sheet opens from that vendor's row), a copy of a vendor's row under that code when the list has none */
const vendorsFor = (code) => { const l = JSON.parse(JSON.stringify(VENDOR_LIST)); if (!l.vendors.some((v) => v.code === code)) l.vendors.push({ ...l.vendors.find((v) => v.code === "CX1-ZED"), code }); return l; };
export async function ownerTrade(wd, pageWork, cover, forge, rows, vendor = "CX1-ZED") {
  const sent = [];
  let work, loseAnswer = false, tick = Date.parse(AT);
  const dom = new JSDOM(landingPage("", "trade-nonce", { master: "fixture-master", accounts: [] }), {
    url: "https://counter.test/all", runScripts: "dangerously", pretendToBeVisual: true,
    beforeParse(win) {
      Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true });
      win.TextEncoder = TextEncoder; win.TextDecoder = TextDecoder; win.scrollTo = () => {};
      const NativeDate = win.Date;
      win.Date = class extends NativeDate { constructor(...args) { super(...(args.length ? args : [tick += 100])); } };
      win.fetch = async (path, init = {}) => {
        if (cover && String(path) === "/all/maker/trade-cover") return cover(JSON.parse(init.body));
        if (String(path) === "/all/maker/trade-reading") return wd.call(String(path), JSON.parse(init.body));
        if (String(path).startsWith("/all/maker/inputs") || String(path).startsWith("/all/maker/drafts/")) {
          const input = init.body && JSON.parse(init.body);
          if (input) sent.push({ path: String(path), bytes: init.body, body: input });
          let response = await wd.call(String(path), input || undefined);
          if ((forge || rows) && String(path) === "/all/maker/inputs" && !input) {
            const j = await response.json(); if (forge) j.catalog.parties = [...j.catalog.parties, forge];
            if (rows) j.catalog.rows = rows;
            response = new Response(JSON.stringify(j), { status: response.status, headers: { "content-type": "application/json" } });
          }
          if (loseAnswer && /^\/all\/maker\/inputs\/(sale|purchase)$/.test(String(path))) {
            loseAnswer = false; throw new Error("Fixture lost the completed response.");
          }
          return response;
        }
        return new Response(JSON.stringify(String(path) === "/all/maker/review"
          ? { ok: true, orders: [], drafts: wd.drafts(), refused: [] }
          : String(path) === "/all/maker/vendors" ? { ok: true, reading: vendorsFor(vendor) }   /* 06 Dec 2026, Vendors part 8: the vendors list, whose row opens Log a purchase */
          : { ok: true, accounts: [], orders: [], drafts: [], claims: [], threads: [],
            pools: [], config: null, status: { open: true } }));
      };
      work = pageWork(win);
    }
  });
  answerSheets(dom.window, [], () => true);   /* a twin is put to him on the page's Sheet (Phase 2c) and answered yes as it comes up */
  /* 06 Dec 2026, Vendors part 8: Record is retired; the forms are drawn on the first home that opens one, so New customer's row at the head of Customers wakes them and the form is read where it stands */ await wakeForms(dom.window.document, work);
  const section = [...dom.window.document.querySelectorAll("#makerInputs .maker-input")]
    .find((s) => s.querySelector("h3")?.textContent === "Sale or purchase");
  /* 05 Dec 2026, Vendors part 6: a new purchase is the Log a purchase sheet. Record's pill, with the vendor typed under Who (no event: the price does not fill itself), opens it, and the two books are typed
     into the sheet under its own names: Ordered on, Price, RM, Paid now, RM, Goods received now and Freight, RM. section stays Record's form, which the sale's held controls and a row's change still use */
  /* 06 Dec 2026, Vendors part 8: Record is retired, so the sheet opens from the vendor's row on Vendors' list, its pill (the vendor's code is on VENDOR_LIST) */
  dom.window.document.querySelector('button[data-act="nav.vendors"]').click(); await work.quiet(); await work.quiet();
  dom.window.document.querySelector('#vlist [data-act="vend.log"][data-key="' + vendor + '"]').click(); await work.quiet(); await work.quiet();
  const sheet = dom.window.document.getElementById("vSheet");
  button(sheet, "Add a book").click(); await work.quiet();
  for (const [label, value] of Object.entries({ "Ordered on": "2099-10-05", Units: "1",
    "Price, RM": "130", "Paid now, RM": "0", "Goods received now": "1",
    "Freight, RM": "0" })) mainField(sheet, label).value = value;   /* a purchase's carriage is Freight, and a multi-book purchase carries none */
  tile(sheet, "Handover", "delivered");
  const extra = sheet.querySelector(".maker-extra-trade");
  for (const [label, value] of Object.entries({ Units: "2", "Price, RM": "30",
    "Paid now, RM": "0", "Goods received now": "2" })) field(extra, label).value = value;
  const change = (label, value) => {
    if (tileGroup(section, label)) { tile(section, label, value); return; }   /* a few, fixed choices are tiles, and a tap on one is the change */
    const control = field(section, label); control.value = value;
    control.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
  };
  const send = async () => { button(sheet, "Send").click(); await work.quiet(); };
  /* a figure or a choice of the sheet changed as a person changes it: its input and change events */
  const sheetChange = (label, value) => {
    if (tileGroup(sheet, label)) { tile(sheet, label, value); return; }
    const control = field(sheet, label); control.value = value;
    control.dispatchEvent(new dom.window.Event("input", { bubbles: true })); control.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
  };
  /* a body posted as the page posts one: through its own fetch to the same route, answered by the same bridge and Worker */
  const post = async (path, input) => { const r = await dom.window.fetch(path, { method: "POST", body: JSON.stringify(input) }); return { status: r.status, json: await r.json() }; };
  const refresh = async () => {   /* the page reads the review again on coming to Orders, and the form is as he left it on coming back to Record */
    for (const place of ["orders", "vendors"]) { dom.window.document.querySelector('button[data-act="nav.' + place + '"]').click(); await work.quiet(); }   /* 06 Dec 2026, Vendors part 8: Record is retired; the page leaves Orders for Vendors, the place in its slot, and the form is read where it stands */
  };
  const pick = async (rid) => { const e = section.querySelector('[data-act="record.trade.edit"]'); e.value = rid; e.dispatchEvent(new dom.window.Event("change", { bubbles: true })); await work.quiet(); };
  return { dom, section, sheet, sent, work, change, sheetChange, send, post, pick, refresh, lose: () => { loseAnswer = true; } };
}

function foldRows(wd) {
  const foldedBook = JSON.parse(readFileSync(FROZEN_BOOK, "utf8"));
  foldedBook.sales = []; foldedBook.roster = wd.b.state.roster;
  const approved = wd.drafts().filter((r) => r.status === "approved")
    .map((r) => ({ id: r.id, collection: r.collection, row: r.row, entry: r.entry }));
  return plan(foldedBook, { ok: true, count: approved.length, approved }, null);
}

export async function run({ ok, pageWork }) {
  const b = book(), made = makerTradeBatch("sale", body(), b);
  const { w } = await openMaster();
  let incumbent;
  try {
    w.eval("qPost=function(){return Promise.resolve(true)};qDownload=function(){return true};qFlush=function(){return Promise.resolve(true)};");
    incumbent = JSON.parse(w.eval("JSON.stringify(queue.map(function(e){var p=Object.assign({},e.payload);delete p.trip;return p;}))"));
  } finally { w.close(); }
  const incumbentBook = book(); incumbentBook.state.roster.push("CA2-SEN");
  const replacement = makerTradeBatch("sale", body({ party: "CA2-SEN" }), incumbentBook);
  const replacementPayloads = replacement.entries?.map((e) => { const p = { ...e.payload }; delete p.trip; return p; });
  const want = [E.tradeEntry({ at: AT, product: "salt", direction: "SELL", party: "CX1-ZED", date: "2099-10-05",
    qty: 1, total: 130, cash: 170, movedUnits: 1, delivery: 40, handover: "delivered", trip: "t" + Date.parse(AT) }),
  E.tradeEntry({ at: "2099-10-05T01:00:00.001Z", product: "oil", direction: "SELL", party: "CX1-ZED", date: "2099-10-05",
    qty: 2, total: 30, cash: 30, movedUnits: 2, handover: "delivered", trip: "t" + Date.parse(AT) })];
  const r2 = makerTradeBatch("sale", body({ party: "AX1-ZED", assoc: "AX1-ZED", stream: "R2", downstream: "CX1-ZED" }), b);
  ok(r2.drafts?.length === 2 && r2.drafts.every((d) => d.row.customer === "AX1-ZED-R" && d.row.rev === "R2" && d.row.downstream === "CX1-ZED"),
    "multi-book R2: both native drafts book to the associate bucket, not to the named buyer");
  const r3 = makerTradeBatch("sale", body({ assoc: "AX1-ZED", stream: "R3" }), b);
  ok(r3.drafts?.[0].row.ref === "AX1-ZED" && !r3.drafts?.[1].row.ref,
    "multi-book R3: the introduction belongs to the active row only, as on the Workbench");
  const noDelivery = makerTradeBatch("sale", body({ delivery: 0, cash: 130 }), b);
  const purchase = makerTradeBatch("purchase", { ...body({ handover: "delivered" }), delivery: undefined, freight: 0 }, b);
  // An absent field, not a sale-only field whose value happens to be undefined.
  const buy = body({ handover: "delivered" }); delete buy.delivery; buy.freight = 0;
  const bought = makerTradeBatch("purchase", buy, b);
  ok(noDelivery.entries?.length === 2 && noDelivery.entries.every((e) => !e.payload.trip)
    && bought.entries?.length === 2 && bought.entries.every((e) => e.type === "BUY" && !e.payload.trip)
    && !!purchase.error,
    "multi-book without delivery: independent sales and purchases carry no trip, and purchase fields remain closed");
  for (const extras of [
    [{ ...body().extras[0], product: "salt" }], [{ ...body().extras[0], product: "gas" }],
    [{ ...body().extras[0], qty: "2" }], [{ ...body().extras[0], delivery: 5 }],
    [{ ...body().extras[0], party: "SX1-ZED" }], [{ ...body().extras[0], date: "2099-10-06" }],
    [{ ...body().extras[0], trip: "t1" }]
  ]) {
    const wd = world();
    try {
      const response = await wd.call("/all/maker/inputs/sale", body({ extras }));
      ok(response.status === 400 && wd.drafts().length === 0 && wd.puts.length === 0,
        "multi-book invalid extra: the actual route refuses the whole input before writes " + JSON.stringify(extras));
    } finally { wd.sqlite.close(); }
  }
  const wd = world();
  try {
    const denied = await wd.call("/all/maker/inputs/sale", body(), null);
    const noKey = await worker.fetch(new Request("https://desk.test/_internal/maker/inputs/sale", {
      method: "POST", body: JSON.stringify(body()) }), wd.desk, { waitUntil() {} });
    ok(denied.status === 403 && noKey.status === 404 && wd.puts.length === 0,
      "multi-book boundary: owner and capability checks still refuse before writes");
    const first = await wd.call("/all/maker/inputs/sale", body()), answer = await first.json(), rows = wd.drafts();
    const queuePut = wd.puts.filter(([k]) => k.startsWith("q:"));
    ok(first.status === 200 && rows.length === 2 && rows.every((r) => r.status === "pending")
      && answer.drafts?.length === 2 && queuePut.length === 1 && JSON.parse(queuePut[0][1]).queue.length === 2
      && rows[0].row.delivery === 40 && !rows[1].row.delivery && rows[0].row.trip === rows[1].row.trip
      && rows[0].row.cost === 40 && rows[1].row.cost === 16,
      "multi-book route: one atomic queue document reaches two native pending drafts with product-specific costs and one delivery");
    const retry = await wd.call("/all/maker/inputs/sale", body()), clash = await wd.call("/all/maker/inputs/sale", body({ total: 131 }));
    ok(retry.status === 200 && JSON.stringify(await retry.json()) === JSON.stringify(answer)
      && clash.status === 409 && wd.drafts().length === 2,
      "multi-book retry: the whole request has one immutable answer and changed content cannot reuse it");
    wd.sqlite.prepare("UPDATE maker_request SET response=NULL WHERE id=?").run(AT);
    const recovered = await wd.call("/all/maker/inputs/sale", body());
    ok(recovered.status === 200 && (await recovered.json()).drafts?.length === 2 && wd.drafts().length === 2,
      "multi-book recovery: a lost final receipt resumes every retained entry, not just the first draft");
    const tap = await wd.call("/all/maker/drafts/" + encodeURIComponent(AT) + "/approve", {});
    ok(tap.status === 200 && wd.drafts().every((r) => r.status === "approved") && (await tap.json()).trip?.length === 1,
      "multi-book approval: the real bridge/native Worker approves both rows in one tap");
    const foldedBook = JSON.parse(readFileSync(FROZEN_BOOK, "utf8"));
    foldedBook.sales = []; foldedBook.roster = b.state.roster;
    const approved = wd.drafts().map((r) => ({ id: r.id, collection: r.collection, row: r.row, entry: r.entry }));
    const good = plan(foldedBook, { ok: true, count: 2, approved }, null);
    const bad = structuredClone(approved); if (bad[1]) bad[1].row.delivery = 5;
    const refused = plan(foldedBook, { ok: true, count: 2, approved: bad }, null);
    ok(good.items.length === 2 && good.refused.length === 0 && E.partyOwedRM(rows.map((r) => ({ ...r.row, cash: 0 })), "CX1-ZED") === 200
      && refused.items.length === 0 && refused.refused.length === 2,
      "multi-book fold: both route rows fold whole, owed counts carriage once, and a second delivery holds the whole trip");
  } finally { wd.sqlite.close(); }

  const deviceWorld = world();
  deviceWorld.sqlite.prepare("INSERT INTO entry(collection,seq,hash,doc) VALUES ('sales',0,'trade-twin',?)")
    .run(JSON.stringify({ rid: "s900", customer: "CX1-ZED", product: "oil", date: "2099-10-05",
      qty: 2, total: 30, cash: 30, deliveredQty: 2 }));
  let work;
  const dom = new JSDOM(landingPage("", "trade-nonce", { master: "fixture-master", accounts: [] }), {
    url: "https://counter.test/all", runScripts: "dangerously", pretendToBeVisual: true,
    beforeParse(win) {
      Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true });
      win.TextEncoder = TextEncoder; win.TextDecoder = TextDecoder; win.scrollTo = () => {};
      win.fetch = (path, init = {}) => String(path).startsWith("/all/maker/inputs") || String(path).startsWith("/all/maker/drafts/")
        ? deviceWorld.call(String(path), init.body ? JSON.parse(init.body) : undefined)
        : String(path) === "/all/maker/vendors" ? Promise.resolve(new Response(JSON.stringify({ ok: true, reading: VENDOR_LIST })))   /* 06 Dec 2026, Vendors part 8: the vendors list, whose row opens Log a purchase */
        : String(path) === "/all/maker/review"
          ? Promise.resolve(new Response(JSON.stringify({ ok: true, orders: [], drafts: deviceWorld.drafts(), refused: [] })))
          : Promise.resolve(new Response(JSON.stringify({ ok: true, accounts: [], orders: [], drafts: [], claims: [], threads: [],
            pools: [], config: null, status: { open: true } })));
      work = pageWork(win);
    }
  });
  answerSheets(dom.window, [], () => true);
  try {
    await wakeForms(dom.window.document, work);
    const section = [...dom.window.document.querySelectorAll("#makerInputs .maker-input")].find((s) => s.querySelector("h3")?.textContent === "Sale or purchase");
    const button = (root, label) => [...root.querySelectorAll("button")].find((e) => e.textContent === label);
    /* 03 Nov 2026 (rule 1): the form sends no new sale, so the body it used to send for this two-book sale is posted to the same route through the page's own fetch,
       the booked oil twin named as his yes on the Sheet named it. The bridge, the Worker and the drafter are the ones that ran. The page's own review then shows the trip. */
    const post = async (path, input) => { const r = await dom.window.fetch(path, { method: "POST", body: JSON.stringify(input) }); return { status: r.status, json: await r.json() }; };
    const placed = await postAgreeing(post, "/all/maker/inputs/sale", formSale(AT, { cash: 170, extras: [{ product: "oil", qty: 2, total: 30, cash: 30, movedUnits: 2 }] }));
    for (const place of ["orders", "vendors"]) { dom.window.document.querySelector('button[data-act="nav.' + place + '"]').click(); await work.quiet(); }   /* 06 Dec 2026, Vendors part 8: Record is retired; the page leaves Orders for Vendors */
    const rows = deviceWorld.drafts();
    ok(placed.status === 200 && rows.length === 2 && rows[0].row.delivery === 40 && rows[1].row.product === "oil" && !rows[1].row.delivery
      && rows[1].row.qty === 2 && rows[1].row.cash === 30 && rows[1].row.deliveredQty === 2 && rows[1].entry.payload.second === "s900",
      "multi-book sale route: independent second-book figures, with the booked oil twin named, go through the real bridge/drafter " +
        JSON.stringify({ rows: rows.map((r) => r.row), placed, calls: deviceWorld.calls }));
    const approve = button(dom.window.document, "Approve both");
    /* 05 Dec 2026, Vendors part 6: the sentence "approved in one tap" stood under Add a book on Record's form, which left it for the Log a purchase sheet; the trip decision is held on the Approve card */
    ok(approve && /Two books, one trip/.test(dom.window.document.body.textContent),
      "multi-book owner review: the actual page labels the trip decision and shows the waiting siblings");
    if (approve) await decide(dom.window.document, work, approve);
    ok(!!approve && deviceWorld.drafts().length === 2 && deviceWorld.drafts().every((r) => r.status === "approved"),
      "multi-book owner tap: the generated Approve trip button decides both actual drafts");
    /* 05 Dec 2026, Vendors part 6: a new purchase is the Log a purchase sheet, which Record's pill (Who typed, as before) opens; its fields are named as the sheet names them
       (Ordered on, Price, RM, Paid now, RM, Goods received now, Freight, RM), and Send is its pill */
    /* 06 Dec 2026, Vendors part 8: Record is retired, so the sheet opens from the vendor's row, its pill, on Vendors' list */
    dom.window.document.querySelector('button[data-act="nav.vendors"]').click(); await work.quiet(); await work.quiet();
    dom.window.document.querySelector('#vlist [data-act="vend.log"][data-key="CX1-ZED"]').click(); await work.quiet(); await work.quiet();
    const sheet = dom.window.document.getElementById("vSheet");
    button(sheet, "Add a book")?.click(); await work.quiet();
    const extra = sheet.querySelector(".maker-extra-trade");
    button(sheet, "Remove this book")?.click();   /* 27 Oct 2026 (Record's forms as settings rows): the danger row's words */
    ok(extra && !sheet.querySelector(".maker-extra-trade"),
      "multi-book owner removal: Remove book actually removes its fields from the submitted trade");
    await work.quiet();
    button(sheet, "Add a book")?.click(); await work.quiet();
    const buyExtra = sheet.querySelector(".maker-extra-trade");
    if (buyExtra) {
      /* 27 Oct 2026: by name, as everywhere in this file (Freight is the purchase's Delivery); 03 Nov 2026: the handover is typed here, no sale having typed it first */
      tile(sheet, "Handover", "delivered");
      [["Ordered on", "2099-10-05"], ["Units", "1"], ["Price, RM", "130"], ["Paid now, RM", "130"], ["Goods received now", "1"], ["Freight, RM", "0"]].forEach(([label, value]) => { mainField(sheet, label).value = value; });
      [["Units", "2"], ["Price, RM", "30"], ["Paid now, RM", "30"], ["Goods received now", "2"]].forEach(([label, value]) => { field(buyExtra, label).value = value; });
      button(sheet, "Send").click(); await work.quiet();
    }
    const lots = deviceWorld.drafts().filter((r) => r.collection === "purchases");
    ok(lots.length === 2 && lots.every((r) => r.status === "pending" && !r.row.trip && !r.row.delivery)
      && lots[0].row.receivedQty === 1 && lots[1].row.product === "oil" && lots[1].row.receivedQty === 2,
      "multi-book owner purchase: actual controls send two native lots with separate units and no customer trip " + JSON.stringify([lots.map((r) => r.row), sheet.querySelector('[role="status"]')?.textContent]));
    ok(E.vaultPendingOk({ path: "/all/maker/inputs/sale", body: body() })
      && !E.vaultPendingOk({ path: "/all/maker/inputs/sale", body: body({ extras: [{ ...body().extras[0], note: "unchecked prose" }] }) }),
      "multi-book device recovery: the whole safe batch is retainable and an extra cannot hide prose");
  } finally { dom.window.close(); deviceWorld.sqlite.close(); }

  const receiptWorld = world(), receiptPage = await ownerTrade(receiptWorld, pageWork);
  try {
    /* 03 Nov 2026 (rule 1): the sale is posted as the form posted it; its stamp is its own, as the form's was until a figure changed */
    const first = await receiptPage.post("/all/maker/inputs/sale", formSale(AT));
    const original = receiptPage.sent.find((s) => s.path.endsWith("/sale"));
    await receiptPage.refresh();
    const approve = button(receiptPage.dom.window.document, "Approve both");
    if (approve) await decide(receiptPage.dom.window.document, receiptPage.work, approve);
    for (const [i, row] of foldRows(receiptWorld).items.entries())
      receiptWorld.sqlite.prepare("INSERT INTO entry(collection,seq,hash,doc) VALUES ('sales',?,?,?)")
        .run(i, "confirmed-" + i, JSON.stringify(row.row));
    receiptWorld.sqlite.exec("UPDATE draft SET committed_at='2099-10-05T02:00:00.000Z'");
    receiptWorld.sqlite.prepare("INSERT INTO state(key,doc) VALUES ('QUEUE_COMMITTED',?)")
      .run(JSON.stringify(receiptWorld.drafts().at(-1).id));
    await runDrafter(receiptWorld.desk);
    /* the same batch again: named as a twin of the booked rows, nothing drafted, then sent again with each twin named and a fresh stamp (as the form did on his yes) */
    const again = formSale("2099-10-05T03:00:00.000Z");
    const bare = await receiptPage.post("/all/maker/inputs/sale", again);
    const confirmed = await postAgreeing(receiptPage.post, "/all/maker/inputs/sale", again);
    const requests = receiptPage.sent.filter((s) => s.path.endsWith("/sale"));
    ok(first.status === 200 && approve && original && bare.status === 409 && bare.json.twin && confirmed.status === 200
      && confirmed.sent.at !== original.body.at && requests.at(-1)?.body.at !== original.body.at
      && requests.at(-1)?.body.second && requests.at(-1)?.body.extras[0].second
      && receiptWorld.drafts().length === 4,
      "multi-book confirmed receipt: an identical intentional second batch is refused as a twin, then gets fresh ids and its own twin confirmations " +
        JSON.stringify({ requests, bare, rows: receiptWorld.drafts().map((r) => r.row) }));
  } finally { receiptPage.dom.window.close(); receiptWorld.sqlite.close(); }

  const lostWorld = world(), lostPage = await ownerTrade(lostWorld, pageWork);
  try {
    lostPage.lose(); await lostPage.send();
    const saved = lostPage.dom.window.localStorage.getItem("saltMakerPending:/all/maker/inputs/purchase");
    field(lostPage.sheet, "Price, RM").value = "999";
    field(lostPage.sheet, "Price, RM").dispatchEvent(new lostPage.dom.window.Event("input", { bubbles: true }));
    await lostPage.send();
    const requests = lostPage.sent.filter((s) => s.path.endsWith("/purchase"));
    ok(saved && requests.length === 2 && requests[0].bytes === requests[1].bytes && lostWorld.drafts().length === 2
      && lostWorld.drafts()[0].row.total === 130
      && !lostPage.dom.window.localStorage.getItem("saltMakerPending:/all/maker/inputs/purchase"),
      "multi-book lost answer: edited controls retry the original whole batch byte-for-byte until confirmation");
  } finally { lostPage.dom.window.close(); lostWorld.sqlite.close(); }

  for (const [stream, buyer] of [["R2", "CX1-ZED"], ["R2", ""], ["R3", null]]) {
    const attributed = world(), page = await ownerTrade(attributed, pageWork);
    try {
      /* 03 Nov 2026 (rule 2): the attribution controls are a new sale's; the form no longer records one, but its Type still takes Sale (it then refuses to send), so the controls are held as they were.
         The sale they described is posted as they built it (rule 1) */
      page.change("Type", "sale");
      page.change("Associate", stream); page.change("Which associate", "CA1-ZED");
      if (stream === "R2") page.change("Their customer", buyer);
      const party = [...page.section.querySelectorAll(":scope > label.amb-field")].find((e) => e.contains(field(page.section, stream === "R3" ? "Buyer" : "Who")));
      ok((stream === "R2" ? party?.hidden && !field(page.section, "Their customer").closest(".amb-field").hidden
        : !party?.hidden && field(page.section, "Their customer").closest(".amb-field").hidden)
        && field(page.section, "Which associate").value === "CA1-ZED",
        "multi-book attribution controls: " + stream + " exposes its own party/end-customer conditions " + String(buyer));
      const posted = await page.post("/all/maker/inputs/sale", formSale(AT, stream === "R2"
        ? { party: "CA1-ZED", assoc: "CA1-ZED", stream, downstream: buyer || null } : { assoc: "CA1-ZED", stream }));
      await page.refresh();
      const request = page.sent.find((s) => s.path.endsWith("/sale")), rows = attributed.drafts();
      ok(posted.status === 200 && request?.body.stream === stream && request.body.assoc === "CA1-ZED" && rows.length === 2
        && (stream === "R2"
          ? request.body.party === "CA1-ZED" && rows.every((r) => r.row.customer === "CA1-ZED-R"
            && r.row.rev === "R2" && (r.row.downstream || null) === (buyer || null))
          : request.body.party === "CX1-ZED" && rows.every((r) => r.row.customer === "CX1-ZED")
            && rows[0].row.ref === "CA1-ZED" && !rows[1].row.ref),
        "multi-book attributed sale route: " + stream + " attribution reaches real bridge/Worker/native drafts " + String(buyer) +
          JSON.stringify({ request, posted, rows: rows.map((r) => r.row) }));
      const approve = button(page.dom.window.document, "Approve both");
      if (approve) await decide(page.dom.window.document, page.work, approve);
      const folded = foldRows(attributed), sales = folded.items.map((item) => item.row);
      ok(approve && attributed.drafts().every((r) => r.status === "approved")
        && folded.refused.length === 0 && sales.length === 2
        && (stream === "R2"
          ? sales.every((r) => r.customer === "CA1-ZED-R" && r.rev === "R2" && (r.downstream || null) === (buyer || null))
            && E.partyOwedRM(sales, "CA1-ZED-R") === 200 && E.partyOwedRM(sales, "CX1-ZED") === 0
          : sales.every((r) => r.customer === "CX1-ZED") && sales[0].ref === "CA1-ZED" && !sales[1].ref
            && E.partyOwedRM(sales, "CX1-ZED") === 200 && E.partyOwedRM(sales, "CA1-ZED") === 0),
        "multi-book attributed approval/fold: " + stream + " books the correct account and credits no downstream buyer " + String(buyer));
      page.change("Type", "purchase");
      ok(page.section.querySelector(".maker-trade-attribution").hidden
        && !field(page.section, "Who").parentElement.hidden,
        "multi-book attribution purchase boundary: sale-only controls disappear and Party returns " + stream + String(buyer));
    } finally { page.dom.window.close(); attributed.sqlite.close(); }
  }

  const choicesWorld = world();
  choicesWorld.sqlite.prepare("INSERT INTO state(key,doc) VALUES ('INTRODUCTIONS',?)")
    .run(JSON.stringify([{ by: "CX1-ZED" }, { by: "SX1-ZED" }]));
  choicesWorld.sqlite.prepare("INSERT INTO state(key,doc) VALUES ('PEOPLE',?)")
    .run(JSON.stringify({ banned: [{ id: "SX1-ZED" }] }));
  const choicesPage = await ownerTrade(choicesWorld, pageWork);
  try {
    choicesPage.change("Type", "sale");   /* 03 Nov 2026 (rule 2): the control is a sale's, held with Type forced to Sale as the attribution controls above */
    choicesPage.change("Associate", "R2");
    const r2Choices = [...field(choicesPage.section, "Which associate").options].map((o) => o.value);
    choicesPage.change("Associate", "R3");
    const r3Choices = [...field(choicesPage.section, "Which associate").options].map((o) => o.value);
    ok(!r2Choices.includes("CX1-ZED") && r3Choices.includes("CX1-ZED") && !r3Choices.includes("SX1-ZED"),
      "multi-book associate catalog: actual controls include the incumbent introduction bench, exclude bans and require an R2 bucket");
  } finally { choicesPage.dom.window.close(); choicesWorld.sqlite.close(); }

  for (const scenario of [
    { name: "buyer", direction: "sale", field: "Who",
      error: "Choose a buyer on the roster. Register a new buyer under Salt Admin > Add ID first, then pick the code.",
      plain: "Choose a customer from the list. A new customer is added with New customer, at the head of Customers, first." },
    { name: "supplier", direction: "purchase", field: "Who",
      error: "Choose a supplier on the roster. Register a new supplier under Salt Admin > Add ID first, then pick the code.",
      plain: "Choose a vendor from the list. A new vendor is added with New vendor, at the head of Vendors, first." },
    { name: "end buyer", direction: "sale", stream: "R2", field: "Their customer",
      error: "Choose an end buyer on the roster, or leave End customer as Not named. Register a new end buyer under Salt Admin > Add ID first, then pick the code.",
      plain: "Choose their customer from the list, or leave it as Not named. A new customer is added with New customer, at the head of Customers, first." },
    { name: "referrer", direction: "sale", stream: "R3", field: "Which associate",
      error: "Choose a referrer on the roster. Register a new referrer under Salt Admin > Add ID first, then pick the code.",
      plain: "Choose who introduced the buyer from the list. A new one is added with New customer, at the head of Customers, first." },
    { name: "associate", direction: "sale", stream: "R2", field: "Which associate",
      error: "Choose an associate on the roster. Register a new associate under Salt Admin > Add ID first, then pick the code.",
      plain: "Choose an associate from the list. A new one is added with New customer, at the head of Customers, first." }
  ]) {
    const refusedWorld = world(), page = await ownerTrade(refusedWorld, pageWork, undefined, scenario.field === "Who" ? "CZ9-ZED" : undefined, undefined, scenario.field === "Who" ? "CZ9-ZED" : "CX1-ZED");   /* 05 Dec 2026, Vendors part 6: the vendor a purchase is logged for is fixed when the sheet opens, so the forged code is the vendor the sheet is opened for */
    try {
      let answer = null;
      if (scenario.direction === "purchase") {
        await page.send();
      } else {
        /* 03 Nov 2026 (rule 1): a sale is no longer typed into the form, so the forged body the form would have built is posted to the same route; the Worker's refusal and
           its Add ID guidance are what is held. The page's plain sentence over that refusal is a purchase's alone now, held by the supplier case */
        answer = await page.post("/all/maker/inputs/sale", formSale(AT, scenario.field === "Who" ? { party: "CZ9-ZED" }
          : scenario.field === "Their customer" ? { party: "CA1-ZED", assoc: "CA1-ZED", stream: "R2", downstream: "CZ9-ZED" }
          : scenario.stream === "R3" ? { assoc: "CZ9-ZED", stream: "R3" } : { party: "CZ9-ZED", assoc: "CZ9-ZED", stream: "R2" }));
      }
      const request = page.sent.find((s) => s.path.endsWith("/" + scenario.direction));
      const counts = ["maker_request", "input_admission", "input_admission_source", "draft"]
        .map((table) => refusedWorld.sqlite.prepare("SELECT COUNT(*) AS n FROM " + table).get().n);
      const status = page.sheet.querySelector('[role="status"]');
      ok(request && (scenario.field === "Their customer" ? request.body.downstream
        : scenario.field === "Which associate" ? request.body.assoc : request.body.party) === "CZ9-ZED"
        && refusedWorld.calls.includes("/_internal/maker/inputs/" + scenario.direction)
        && (answer ? answer.status >= 400 && answer.json.error === scenario.error
          : status.firstChild.textContent === scenario.plain && status.querySelector(".rraw").textContent === scenario.error.replace(/ under Salt Admin > Add ID/, " with New customer or New vendor").replace(/supplier/g, "vendor"))   /* 06 Dec 2026, Vendors part 8: the Desk's words in Details pass the word table, which says vendor, never supplier, on any screen, and (review round 2) sends him to New customer or New vendor, never to Add ID; the Worker's own text (scenario.error, below) is unchanged */
        && counts.every((n) => n === 0) && refusedWorld.puts.length === 0,
        "trade unknown " + scenario.name + ": forged generated-owner input reaches the real bridge/Worker, shows precise Add ID guidance and writes no queue, draft or admission " +
          JSON.stringify({ request, calls: refusedWorld.calls, counts, answer: answer || status.textContent }));
    } finally { page.dom.window.close(); refusedWorld.sqlite.close(); }
  }
}

export async function runCoverRead({ ok, pageWork }) {
  const wd = world(), reads = [];
  let gate = null, mode = "offer";
  const page = await ownerTrade(wd, pageWork, async (input) => {
    reads.push(input);
    if (gate) await gate.promise;
    return mode === "fail" ? Response.json({ ok: false, error: "The Desk did not answer." }, { status: 503 })
      : Response.json({ ok: true, cover: { rm: 30, units: 0.75, free: 1, ask: 130 } });
  });
  try {
    /* 03 Nov 2026 (rule 2, with a note for the owner): the reward cover is a new sale's, and the form records none. Its Type still takes Sale, which it then refuses to send, and
       the cover box and its read are still the code that runs there, so they are held as they were with Type forced to Sale; a purchase offers no cover (held below). */
    page.change("Price", "130"); await page.work.quiet();
    ok(page.section.querySelector("[data-reward-cover]").parentNode.hidden && reads.length === 0,
      "cover read: the form as it stands, a purchase, offers no reward cover and asks the Worker for none " + JSON.stringify(reads));
    page.change("Type", "sale"); await page.work.quiet(); reads.length = 0;
    const check = page.section.querySelector("[data-reward-cover]"), label = check.parentNode;
    /* 17 Nov 2026, the move to Ambient (the third red fix): the cover is a settings row inside the form's list; its note is the paragraph after that list's group */
    const noteEl = () => label.closest(".maker-cover-row").nextElementSibling, note = () => noteEl().firstChild?.textContent ?? "", raw = () => noteEl().querySelector(".rraw")?.textContent;
    page.change("Price", "130"); await page.work.quiet();
    ok(!label.hidden && !check.disabled && !check.checked && /Use 0[.]75 unit of their reward.*RM 30[.]00 off/.test(label.textContent) && reads.length === 1,
      "cover read: the first answer offers an unticked cover, and the read asked for the typed figures " + JSON.stringify(reads));
    check.checked = true;
    let release; gate = { promise: new Promise((resolve) => { release = resolve; }) };
    page.change("Price", "131");
    const mid = { hidden: label.hidden, disabled: check.disabled, ticked: check.checked, reads: reads.length, words: label.textContent };
    release(); gate = null; await page.work.quiet();
    ok(mid.reads === 2 && mid.hidden === false && mid.disabled && !mid.ticked && /Checking[.]/.test(mid.words)
      && !label.hidden && !check.disabled && /RM 30[.]00 off/.test(label.textContent),
      "cover read: a read in flight keeps the offered box at its place, unticked and disabled, so the tap on Send beside it is not moved "
        + JSON.stringify({ mid, now: label.textContent }));
    mode = "fail"; page.change("Price", "132"); await page.work.quiet();
    const retry = [...page.section.querySelectorAll("button")].find((e) => e.textContent === "Read again");
    ok(retry && !retry.hidden && !retry.disabled && !label.hidden && check.disabled && !check.checked
      && /Reward not read/.test(label.textContent) && note() === "The Counter could not do that. Try again." && raw() === "The Desk did not answer." && reads.length === 3,
      "cover read: a failed read keeps the box with its note and an enabled retry beside it");
    mode = "offer"; retry?.click(); await page.work.quiet();
    ok(retry && reads.length === 4 && JSON.stringify(reads[3]) === JSON.stringify(reads[2])
      && !label.hidden && !check.disabled && retry.hidden && note() === "" && /RM 30[.]00 off/.test(label.textContent),
      "cover read: the retry reads the same figures again and, on an answer, offers the cover and drops itself");
  } finally { page.dom.window.close(); wd.sqlite.close(); }
}
