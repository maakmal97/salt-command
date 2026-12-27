/* test/free-lot.mjs: a lot he was given is stock and no purchase, whatever its trip cost: the cost, and so the Floor, stays on what is paid for, and a sale
   off it is taken and books at no cost. Read on flour, its own lots and sales set aside. And a live statement line's book is its place in a list
   that only grows, so a page and a statement a run apart read one line as one book. Its mutations: ./free-lot.mutations.json. */
import { readFileSync } from "node:fs";
import { LIVE_BOOK } from "./frozen.mjs";

export async function run({ ok }) {
  const J = JSON.stringify, B = "flour";
  const P = await import("../stmt/page.js");
  const git = JSON.parse(readFileSync(LIVE_BOOK, "utf8"));

  /* a live statement line's book is its place in a list that only grows (Fable's M2): every place held */
  const BI = P.BOOK_INDEX, keys = Object.keys(P.PSYM).filter((k) => k !== "_").concat(Object.keys(P.PFAM));
  const { liveFor } = await import("../tools/make_statements.mjs");
  const U = "CX1-ZED", day = new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 10);
  const sale = (rid, product, total) => ({ rid, customer: U, product, date: day, qty: 1, total, cost: 8, cash: 0, deliveredQty: 1 });
  const doc = liveFor({ sales: [sale("h2", "ricejelly", 20), sale("h3", "flour", 200)], customerRefunds: [] }, U, new Date(), "abcd-efgh");
  const lineB = (g) => { const m = new RegExp('data-g="' + g + '"[^>]*data-b="(-?[0-9]+)"').exec(doc ? doc.body : ""); return m ? +m[1] : null; };
  const served = P.landingPage("abcd-efgh", "nflour", null), bookix = (/var BOOKIX=(\[[^\]]*\]);/.exec(served) || [])[1];
  ok(J(BI) === J(["salt", "oil", "candy", "rice", "gas", "flour", "ricejelly"]) && J([...BI].sort()) === J([...keys].sort()) && lineB(20) === 6 && lineB(200) === 5 && bookix === J(BI),
    "a statement line's book is its place in a list that only grows, in the publish and in the page's own list: " + J({ jelly: lineB(20), flour: lineB(200), bookix }));

  const PE = (await import("../engine/position.mjs")).default;
  const { pricingFromBook } = await import("../engine/book-inputs.mjs");
  const { draftRow } = await import("../src/drafter.js");
  const lotOf = (over) => ({ rid: "p901", product: B, supplier: "CX1-ZED", date: "2026-12-22", receivedOn: "2026-12-22", qty: 5, receivedQty: 5, total: 0, cash: 0, status: "paid", ...over });
  const gift = lotOf({}), paid = lotOf({ rid: "p900", date: "2026-12-20", receivedOn: "2026-12-20", qty: 100, receivedQty: 100, total: 800, cash: 800 });
  const c0 = PE.latestCogs([gift]), c1 = PE.latestCogs([paid, gift]), c2 = PE.latestCogs([lotOf({ freight: 10 })]);
  ok(c0 === null && c1 && c1.rate === 8 && c1.rid === "p900" && !("lots" in c1) && c2 === null,
    "a lot he was given sets no cost: alone it reads as none, after 100 at 800 the cost stays 8, and one that cost 10 to fetch sets none either: " + J([c0, c1 && c1.rate, c2]));
  const at = new Date("2026-12-22T09:00:00Z"), bare = { ...git, purchases: git.purchases.filter((p) => p.product !== B), sales: git.sales.filter((s) => s.product !== B) };
  const px = (book) => pricingFromBook(book, at), given = { ...bare, purchases: bare.purchases.concat([gift]) }, was = px(bare).byProduct[B], now = px(given).byProduct[B];
  const floors = Object.values(was.floors).map((x) => x.floor);
  ok(floors.length >= 3 && floors.every((x) => x > 0) && J(now.floors) === J(was.floors),
    "five given free leave the book's Floor where its supplier's quote puts it, not 0: " + J([was.floors, now.floors]));
  const { sales, purchases, ...docs } = given, pricing = px(given);
  const sold = draftRow({ at: "2026-12-22T09:00:00.000Z", type: "SELL", party: "CD3-BAN", qty: 2.5, total: 400, status: "Pending", raw: "x",
    payload: { mode: "new", direction: "SELL", product: B, party: "CD3-BAN", date: "2026-12-22", qty: 2.5, total: 400, cash: 0, kg: 2.5 } }, { sales, purchases, state: { ...docs, PRICING: pricing }, version: "v", pricing });
  ok(sold && sold.row && sold.row.cost === 0 && sold.row.total === 400 && sold.row.qty === 2.5, "a sale off the free lot drafts, at no cost: " + J(sold && (sold.skip || sold.row)));
  /* Salt Admin's own inputs, which stand in front of the drafter, and the fold's costing of an order booked first and handed over later */
  const { makerTradeEntry, makerLedgerInput, makerInputCatalog, makerTradeReading } = await import("../src/maker-inputs.js");
  const deskOf = (b) => { const { sales: s, purchases: p, ...d } = b, x = pricingFromBook(b, at); return { sales: s, purchases: p, state: { ...d, PRICING: x }, version: "v", pricing: x }; };
  const asks = (b) => { const d = deskOf(b), cat = makerInputCatalog(d);
    return [makerTradeEntry("sale", { at: "2026-12-22T09:00:00.000Z", product: B, party: "CD3-BAN", date: "2026-12-22", qty: 2.5, total: 400, cash: 0, movedUnits: 0 }, d),
      makerLedgerInput("gift", { at: "2026-12-22T09:00:00.000Z", product: B, code: "CD3-BAN", date: "2026-12-22", qty: 1 }, d)].map((r) => !r.error)
      .concat(((cat.products || (cat.catalog || {}).products || []).find((p) => p.product === B) || {}).saleReady); };
  ok(J(asks(bare)) === J([false, false, false]) && J(asks(given)) === J([true, true, true]),
    "Salt Admin takes a sale and a gift once the free lot has landed, and neither while no lot has: " + J([asks(bare), asks(given)]));
  const APPLY = await import("../engine/apply.mjs"), { nextRid } = await import("../tools/rid.mjs");
  const handed = (b, over) => { const bk = structuredClone(b), row = { rid: "s9999", customer: "CD3-BAN", date: "2026-12-22", qty: 2.5, total: 400, deliveredQty: 0, product: B, ...over };
    bk.sales.push(row); APPLY.applyEntry(bk, { id: "q-1", dir: "SELL", target: row, pay: { kind: "Fulfilment", cash: 0, kg: 2.5, date: "2026-12-22" } },
      { nextRid, staged: { approved: [] }, notes: { version: "v1", rows: {} }, moves: [{ product: B, kg: -2.5, who: "CD3-BAN", when: "2026-12-22" }] }); return row.cost; };
  const bought = { ...given, purchases: given.purchases.concat([paid]) };
  ok(handed(given) === 0 && handed(bare) == null && handed(bought) === 20,
    "an order booked first and handed over later takes 0 off the free lot, 8 a unit off the paid lot where one has landed, and no cost while no lot has: " + J([handed(given), handed(bare), handed(bought)]));
  /* what is not a landed free lot by that day stays a blank, and Salt Admin still refuses it; a paid lot landed after the day does not reach back */
  const withLots = (...l) => ({ ...bare, purchases: bare.purchases.concat(l) }), not = { road: { receivedQty: 0, inTransit: true }, defaulted: { defaulted: true }, blank: { total: null } };
  const fold = Object.values(not).map((o) => handed(withLots(lotOf(o)))), later = [handed(withLots(lotOf({ date: "2026-12-25", receivedOn: "2026-12-25" }))),
    handed(withLots(gift, lotOf({ rid: "p902", date: "2026-12-25", receivedOn: "2026-12-25", qty: 100, receivedQty: 100, total: 800 })))];
  ok(fold.every((x) => x == null) && later[0] == null && later[1] === 0 && Object.values(not).every((o) => J(asks(withLots(lotOf(o)))) === J([false, false, false])),
    "a free lot still on the road, defaulted or with no total costs nothing out and lets no sale through; one landed after the day costs none either: " + J([fold, later]));
  const readOf = (b, over) => makerTradeReading({ direction: "sale", product: B, qty: 2.5, total: 400, party: "CD3-BAN", date: "2026-12-22", ...over }, deskOf(b)), free = readOf(given), none = readOf(bare), buy = readOf(given, { direction: "purchase", party: undefined });
  ok(free.cogs.rate === 0 && free.margin && free.margin.rm === 400 && free.margin.pct === 100 && free.margin.belowCost === false && none.cogs.rate === null && none.margin === null && buy.cogs.rate === null && buy.purchase.versusCogs === null,
    "Salt Admin reads a sale off the free lot at no cost, all of it kept; with no lot there is no cost to read, and a purchase is not held against a nought: " + J([free.cogs, free.margin, none.cogs, buy.purchase]));
}
