/* test/happy-book.mjs: the seventh book, keyed happy and named Smiley: a round smiley with his figure 5 as its nose, 25 for 1 unit, 100 for 5
   and 150 for 10, ordered at those three sizes and then in tens to 100, bought off SM4-KEP at 800 for 100. Ambient has
   six kinds and none is left for a seventh family, so Happy's coin wears the plain ring, never a hue that is another book's. */
import { readFileSync } from "node:fs";
import { LIVE_BOOK } from "./frozen.mjs";

/* a subpath's signed area on the 24 grid (y down: positive is clockwise on the screen), its arcs as circles and its curves sampled */
function areas(d) {
  const t = d.match(/[MLCAZ]|-?\d*\.?\d+/g) || [], subs = [];
  let i = 0, c = "", x = 0, y = 0, pts = [];
  const n = () => +t[i++];
  while (i < t.length) {
    if (/[MLCAZ]/.test(t[i])) c = t[i++];
    if (c === "Z") { if (pts.length) subs.push(pts); pts = []; continue; }
    if (c === "M") { x = n(); y = n(); pts = [[x, y]]; }
    else if (c === "L") { x = n(); y = n(); pts.push([x, y]); }
    else if (c === "C") {
      const q = [x, y, n(), n(), n(), n(), n(), n()];
      for (let k = 1; k <= 64; k++) { const u = k / 64, v = 1 - u, b = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u];
        pts.push([b[0] * q[0] + b[1] * q[2] + b[2] * q[4] + b[3] * q[6], b[0] * q[1] + b[1] * q[3] + b[2] * q[5] + b[3] * q[7]]); }
      x = q[6]; y = q[7];
    } else if (c === "A") {   /* a half circle from (x, y) to (x2, y2): its centre the chord's middle, its sweep the flag */
      const r = n(); n(); n(); n(); const fs = n(), x2 = n(), y2 = n(), cx = (x + x2) / 2, cy = (y + y2) / 2, a1 = Math.atan2(y - cy, x - cx);
      for (let k = 1; k <= 64; k++) { const a = a1 + (fs ? 1 : -1) * Math.PI * k / 64; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
      x = x2; y = y2;
    } else i++;
  }
  return subs.map((p) => {
    let a = 0; for (let k = 0; k < p.length; k++) { const [x1, y1] = p[k], [x2, y2] = p[(k + 1) % p.length]; a += x1 * y2 - x2 * y1; }
    const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
    return { area: +(a / 2).toFixed(2), box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map((v) => +v.toFixed(2)) };
  });
}

export async function run({ ok }) {
  const J = JSON.stringify;
  const P = await import("../stmt/page.js"), O = await import("../src/orders.js"), R = await import("../engine/rules.mjs"), D = R.default || R;
  const git = JSON.parse(readFileSync(LIVE_BOOK, "utf8"));

  /* the mark: a smiley, named by its shape */
  const s = P.psymSvg("happy", 28);
  ok(P.PSHAPE.happy === "Grin" && !!P.PSYM.happy && !/<text/.test(s) && O.PRODUCT_WORDS.includes("smiley") && !O.PRODUCT_WORDS.includes("happy"),
    "Smiley is a round face with no figure in it, and the Counter's words name the book");
  /* a filled coin cuts the eyes and the grin out of the face only where they wind the other way round (nonzero fill) */
  const sub = areas(P.PSYM.happy), face = sub[0], rest = sub.slice(1);
  ok(sub.length === 4 && face.area > 250 && rest.every((p) => p.area < 0) && J(face.box) === J([2.6, 2.6, 21.4, 21.4]),
    "the face is drawn one way round and its two eyes and its grin the other, so the coin's fill cuts all three out of it: " + J(sub.map((p) => p.area)));
  const [eyeL, eyeR] = rest.map((p) => p.box);
  /* the hairline mark strokes at 1.4, so an eye's stroke reaches 0.7 past its edge, and the face's inside edge is 8.7 from its centre (Fable's M1) */
  const reach = [eyeL, eyeR].map((b) => Math.hypot((b[0] + b[2]) / 2 - 12, (b[1] + b[3]) / 2 - 12) + (b[2] - b[0]) / 2 + 0.7);
  ok(reach.every((r) => r <= 8.7), "each eye's stroke stands clear of the face's rim in the hairline mark, so the eye never fuses with it: " + J(reach.map((r) => +r.toFixed(2))));
  /* the face reads level: its eyes stand the same way out from its middle and at one height, and its grin hangs centred under them, clear of the rim by the same stroke */
  const grin = rest[2].box, eq = (a, b) => Math.abs(a - b) < 0.02, mid = (b) => (b[0] + b[2]) / 2;
  ok(eq(12 - mid(eyeL), mid(eyeR) - 12) && eq(eyeL[1], eyeR[1]) && eq(mid(grin), 12), "the eyes stand level and the same way out from the middle, the grin centred under them: " + J([eyeL, eyeR, grin]));
  ok(grin[1] > eyeL[3] + 1.4 && Math.max(grin[3] - 12, Math.hypot(grin[0] - 12, grin[1] - 12)) + 0.7 <= 8.7, "and the grin's stroke stands clear of the eyes and of the face's rim: " + J(grin));

  /* a live statement line's book is its place in a list that only grows (Fable's M2): Happy after Jelly 100, every earlier place held */
  const BI = P.BOOK_INDEX, keys = Object.keys(P.PSYM).filter((k) => k !== "_").concat(Object.keys(P.PFAM));
  const { liveFor } = await import("../tools/make_statements.mjs");
  const U = "CX1-ZED", day = new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 10);
  const sale = (rid, product, total) => ({ rid, customer: U, product, date: day, qty: 1, total, cost: 8, cash: 0, deliveredQty: 1 });
  const doc = liveFor({ sales: [sale("h1", "happy", 25), sale("h2", "ricejelly", 20), sale("h3", "flour", 200)], customerRefunds: [] }, U, new Date(), "abcd-efgh");
  const lineB = (g) => { const m = new RegExp('data-g="' + g + '"[^>]*data-b="(-?[0-9]+)"').exec(doc ? doc.body : ""); return m ? +m[1] : null; };
  const served = P.landingPage("abcd-efgh", "nhappy", null), bookix = (/var BOOKIX=(\[[^\]]*\]);/.exec(served) || [])[1];
  ok(J(BI.slice(0, 7)) === J(["salt", "oil", "candy", "rice", "gas", "flour", "ricejelly"]) && BI[7] === "happy" && J([...BI].sort()) === J([...keys].sort())
    && lineB(25) === 7 && lineB(20) === 6 && lineB(200) === 5 && bookix === J(BI),
    "a statement line's book is its place in a list that only grows: Jelly 100 keeps 6 and Happy is 7, in the publish and in the page's own list: " + J({ happy: lineB(25), jelly: lineB(20), flour: lineB(200), bookix }));

  /* no hue that is another book's: Ambient's six kinds are the six families before it */
  const coin = P.markThumbHtml("happy", "md"), chip = P.AMB.kindChip("happy", "x");
  ok(!/amb-kind-/.test(coin) && !/amb-kind-/.test(chip) && /amb-thumb--ring/.test(coin) && /amb-kind-6/.test(P.markThumbHtml("flour", "md")) && /amb-kind-1/.test(P.markThumbHtml("salt", "md")),
    "Happy's coin and chip wear the plain ring and no kind, and the six families before it keep theirs");

  /* the book: his registry, SM4-KEP's quote, and the fewest units a cost is read over */
  const H = git.PRODUCTS.happy;
  ok(H && H.name === "Smiley" && H.unit === "unit" && H.retired === false && H.since === "2026-12-21" && git.PROD_ORDER[git.PROD_ORDER.length - 1] === "happy"
    && git.PROD_OPENING.happy && git.PROD_OPENING.happy.qty === 0 && git.COST_RULE.happy.kind === "latestCogs",
    "the Book opens it last, named Smiley, in its order, its unit a unit, nothing on hand, priced off its latest lot");
  ok(git.QUOTES.happy.supplier === "SM4-KEP" && J(git.QUOTES.happy.tiers.map((t) => [t.qty, t.total])) === J([[100, 800]]) && D.COST_MIN.happy === 100,
    "SM4-KEP quotes Happy at 100 units for 800, and its cost is read over 100 units, its lot: " + J(git.QUOTES.happy.tiers));

  /* the board: his three prices, his sizes, and on in tens to 100 at a rate that never rises */
  const tr = D.TIER_RULE.happy;
  ok(J(tr.fixed) === J({ "1": 25, "5": 100, "10": 150 }) && J(tr.rungs) === J([1, 5, 10]) && J(D.PRICE_ENGINE.sizesBy.happy) === J([1, 5, 10])
    && J(tr.grid.only) === J([1, 2, 3, 4, 5, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100]) && tr.grid.min === 1 && tr.grid.step === 1 && tr.grid.max === 100
    && J(D.LADDER_BY.happy) === J({ round: { to: 1, up: true } }) && J(tr.partner.rates) === J([[1, 9]]),
    "Happy's board is his: 25 for 1 unit, 100 for 5, 150 for 10, ordered at 1 to 5, 10 and in tens to 100 (2 to 4 by his card of the evening), a partner at 9, 10% margin on 8 to the whole number (his word of 22 Dec 2026): " + J({ fixed: tr.fixed, only: tr.grid.only }));
  const SO = await import("../stmt/orders.js");
  ok([1, 2, 3, 4, 5, 10, 20, 50, 100].every((q) => SO.onStep(q, tr.grid)) && [6, 7, 8, 9, 15, 25, 110, 0.5, 2.5].every((q) => !SO.onStep(q, tr.grid)),
    "a customer orders Happy at 1 to 5 units, 10, or a ten to 100, and never 6 to 9, which would cost more than 10");
  const E = (await import("../engine/pricing.mjs")).default;
  const pol = { LADDER: { ...D.LADDER, ...(D.LADDER_BY.happy || {}) }, floorTo: D.RULES.floorTo, minPerUnit: 0, timePerOrder: 0, lotFloor: {}, tierRule: tr };
  const C = { eff: 8, effEx: 8, landed: 8 };
  const board = tr.grid.only.map((q) => E.quoteAt(q, C, pol)), partner = tr.grid.only.map((q) => E.quoteAt(q, C, pol, "partner"));
  const rates = board.map((v, k) => v / tr.grid.only[k]);
  ok(J(board.slice(0, 7)) === J([25, 50, 75, 100, 100, 150, 300]) && board[board.length - 1] === 1500 && rates.every((r, k) => k === 0 || r <= rates[k - 1] + 1e-9)
    && board.every((v, k) => k === 0 || v >= board[k - 1]) && J(partner.slice(0, 6)) === J([9, 18, 27, 36, 45, 90]) && board.every((v, k) => v >= E.floorTotal(tr.grid.only[k], C, pol)),
    "on SM4-KEP's 8 a unit the engine quotes his board, 25 a unit to 4, 100 for 5, 150 for 10, then 300 for 20 to 1,500 for 100, no size dearer a unit than a smaller one and none dearer than a larger one, a partner 9 a unit, every size over its Floor: " + J({ board, partner }));

  /* the five from CM4-TO "are given as gift". Logged at 0, the lot is stock and no purchase, whatever its
     trip cost: the cost, and so the Floor, stays on what is paid for, and a sale off it is taken and books at no cost. */
  const PE = (await import("../engine/position.mjs")).default;
  const { pricingFromBook } = await import("../engine/book-inputs.mjs");
  const { draftRow } = await import("../src/drafter.js");
  const lotOf = (over) => ({ rid: "p901", product: "happy", supplier: "CX1-ZED", date: "2026-12-22", receivedOn: "2026-12-22", qty: 5, receivedQty: 5, total: 0, cash: 0, status: "paid", ...over });
  const gift = lotOf({}), paid = lotOf({ rid: "p900", date: "2026-12-20", receivedOn: "2026-12-20", qty: 100, receivedQty: 100, total: 800, cash: 800 });
  const c0 = PE.latestCogs([gift]), c1 = PE.latestCogs([paid, gift]), c2 = PE.latestCogs([lotOf({ freight: 10 })]);
  ok(c0 === null && c1 && c1.rate === 8 && c1.rid === "p900" && !("lots" in c1) && c2 === null,
    "a lot he was given sets no cost: alone it reads as none, after 100 at 800 the cost stays 8, and one that cost 10 to fetch sets none either: " + J([c0, c1 && c1.rate, c2]));
  const at = new Date("2026-12-22T09:00:00Z"), bare = { ...git, purchases: git.purchases.filter((p) => p.product !== "happy"), sales: git.sales.filter((s) => s.product !== "happy") };
  const px = (book) => pricingFromBook(book, at), given = { ...bare, purchases: bare.purchases.concat([gift]) }, was = px(bare).byProduct.happy, now = px(given).byProduct.happy;
  ok(J(was.floors) === J({ 1: { floor: 10 }, 5: { floor: 40 }, 10: { floor: 80 } }) && J(now.floors) === J(was.floors),
    "five given free leave Smiley's Floor where SM4-KEP's quote puts it, 10, 40 and 80, not 0: " + J([was.floors, now.floors]));
  const { sales, purchases, ...docs } = given, pricing = px(given);
  const sold = draftRow({ at: "2026-12-22T09:00:00.000Z", type: "SELL", party: "CD3-BAN", qty: 3, total: 60, status: "Pending", raw: "x",
    payload: { mode: "new", direction: "SELL", product: "happy", party: "CD3-BAN", date: "2026-12-22", qty: 3, total: 60, cash: 0, kg: 3 } }, { sales, purchases, state: { ...docs, PRICING: pricing }, version: "v", pricing });
  ok(sold && sold.row && sold.row.cost === 0 && sold.row.total === 60 && sold.row.qty === 3, "a sale of 3 off the free lot drafts, at no cost: " + J(sold && (sold.skip || sold.row)));
  /* Salt Admin's own inputs, which stand in front of the drafter, and the fold's costing of an order booked first and handed over later */
  const { makerTradeEntry, makerLedgerInput, makerInputCatalog, makerTradeReading } = await import("../src/maker-inputs.js");
  const deskOf = (b) => { const { sales: s, purchases: p, ...d } = b, x = pricingFromBook(b, at); return { sales: s, purchases: p, state: { ...d, PRICING: x }, version: "v", pricing: x }; };
  const asks = (b) => { const d = deskOf(b), cat = makerInputCatalog(d);
    return [makerTradeEntry("sale", { at: "2026-12-22T09:00:00.000Z", product: "happy", party: "CD3-BAN", date: "2026-12-22", qty: 3, total: 60, cash: 0, movedUnits: 0 }, d),
      makerLedgerInput("gift", { at: "2026-12-22T09:00:00.000Z", product: "happy", code: "CD3-BAN", date: "2026-12-22", qty: 1 }, d)].map((r) => !r.error)
      .concat(((cat.products || (cat.catalog || {}).products || []).find((p) => p.product === "happy") || {}).saleReady); };
  ok(J(asks(bare)) === J([false, false, false]) && J(asks(given)) === J([true, true, true]),
    "Salt Admin takes a sale and a gift of Smiley once the free lot has landed, and neither while no lot has: " + J([asks(bare), asks(given)]));
  const APPLY = await import("../engine/apply.mjs"), { nextRid } = await import("../tools/rid.mjs");
  const handed = (b, over) => { const bk = structuredClone(b), row = { rid: "s9999", customer: "CD3-BAN", date: "2026-12-22", qty: 3, total: 60, deliveredQty: 0, product: "happy", ...over };
    bk.sales.push(row); APPLY.applyEntry(bk, { id: "q-1", dir: "SELL", target: row, pay: { kind: "Fulfilment", cash: 0, kg: 3, date: "2026-12-22" } },
      { nextRid, staged: { approved: [] }, notes: { version: "v1", rows: {} }, moves: [{ product: "happy", kg: -3, who: "CD3-BAN", when: "2026-12-22" }] }); return row.cost; };
  const bought = { ...given, purchases: given.purchases.concat([paid]) };
  ok(handed(given) === 0 && handed(bare) == null && handed(bought) === 24,
    "an order booked first and handed over later takes 0 off the free lot, 8 a unit off the paid lot where one has landed, and no cost while no lot has: " + J([handed(given), handed(bare), handed(bought)]));
  /* what is not a landed free lot by that day stays a blank, and Salt Admin still refuses it; a paid lot landed after the day does not reach back */
  const withLots = (...l) => ({ ...bare, purchases: bare.purchases.concat(l) }), not = { road: { receivedQty: 0, inTransit: true }, defaulted: { defaulted: true }, blank: { total: null } };
  const fold = Object.values(not).map((o) => handed(withLots(lotOf(o)))), later = [handed(withLots(lotOf({ date: "2026-12-25", receivedOn: "2026-12-25" }))),
    handed(withLots(gift, lotOf({ rid: "p902", date: "2026-12-25", receivedOn: "2026-12-25", qty: 100, receivedQty: 100, total: 800 })))];
  ok(fold.every((x) => x == null) && later[0] == null && later[1] === 0 && Object.values(not).every((o) => J(asks(withLots(lotOf(o)))) === J([false, false, false])),
    "a free lot still on the road, defaulted or with no total costs nothing out and lets no sale through; one landed after the day costs none either: " + J([fold, later]));
  const readOf = (b, over) => makerTradeReading({ direction: "sale", product: "happy", qty: 3, total: 60, party: "CD3-BAN", date: "2026-12-22", ...over }, deskOf(b)), free = readOf(given), none = readOf(bare), buy = readOf(given, { direction: "purchase", party: undefined });
  ok(free.cogs.rate === 0 && free.margin && free.margin.rm === 60 && free.margin.pct === 100 && free.margin.belowCost === false && none.cogs.rate === null && none.margin === null && buy.cogs.rate === null && buy.purchase.versusCogs === null,
    "Salt Admin reads a sale of 3 off the free lot at no cost, 60 kept; with no lot there is no cost to read, and a purchase is not held against a nought: " + J([free.cogs, free.margin, none.cogs, buy.purchase]));

  /* the road to the live Book: the chain's open_book reads its registry from git */
  const T = await import("../tools/book-open.mjs");
  const reg = T.take(git, "happy");
  ok(reg.id === "happy" && reg.at === git.PROD_ORDER.indexOf("happy") && reg.maps.PRODUCTS.name === "Smiley" && reg.maps.QUOTES.supplier === "SM4-KEP",
    "the chain's open_book takes Happy's registry from git's book, every map and its place: " + J(Object.keys(reg.maps)));
  const Q = await import("../stmt/quotes.js");
  /* Salt Admin's scan for book words, read out of the page's own script (Fable's review L1): the book's key and name go, the everyday word stays */
  const { OWNER_JS } = await import("../stmt/owner.js");
  const scanSrc = (OWNER_JS.match(/var BOOKS=(\/[^\n]*\/gi);/) || [])[1];
  const SCAN = scanSrc ? new Function("return " + scanSrc)() : null;
  const said = (t) => (SCAN ? t.replace(SCAN, "the book") : t);
  const scanned = {
    key: said("no tier is held or proposed for them on happy, so there is no card"),
    name: said("Smiley 5 units at 100"),
    to: said("the customer is happy to wait"),
    with: said("happy with the price"),
    flour: said("flour 2.5 units"),
  };
  ok(Q.QUOTE_BOOKS.includes("happy") && scanned.key === "no tier is held or proposed for them on the book, so there is no card" && scanned.name === "the book 5 units at 100"
    && scanned.to === "the customer is happy to wait" && scanned.with === "happy with the price" && scanned.flour === "the book 2.5 units",
    "Salt Admin reads Happy's quotes, and its scan takes the book's key and name out of a Desk sentence but leaves happy the everyday word (happy to, happy with): " + JSON.stringify(scanned));
  /* its name wherever a page says one, the key kept on every row: Salt Admin's own words, and the Ledger check's differences */
  const say = (/(  var BOOK_SAY=[^\n]*\n  function bookWord[^\n]*)/.exec(OWNER_JS) || [])[1];
  const word = say ? new Function("pfam", "pvar", say + "; return bookWord;")((k) => P.PFAM[k] || k, (k) => P.pvarOf(k)) : () => "";
  const row = { customer: "CX1-ZED", product: "happy", qty: 5, total: 100, date: "2026-12-21" };
  ok(word("happy") === "Smiley" && word("ricejelly") === "Rice Jelly 100" && word("oil") === "Oil" && /, Smiley, 5 units,/.test(O.rowWho(row)) && /, Smiley, 5 units,/.test(O.tieWho({ code: "CX1-ZED", ...row })) && /, Oil, /.test(O.rowWho({ ...row, product: "oil" })),
    "Salt Admin says Smiley for the book keyed happy, in its own words and in the Ledger check's, and every other book by its own name: " + J([word("happy"), word("ricejelly"), O.rowWho(row)]));
}
