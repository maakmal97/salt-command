/* test/partner-friend.mjs: his decision, A PARTNER'S ORDER FOR A FRIEND IS AT THE MEDIAN PRICE, AND COUNTS AT IT. From the scheme's
   friend day (REWARD.stated.salt.partner.friend), a partner's order for a friend, on his -R account, is held to the middle price at its size: the
   day's Median Price on salt, a stated board's own price at nought (the pricing engine's friendAt), never under the Floor, marked `held: "friend"`
   and named "their friend price"; and it counts toward his reward AT OR OVER the Median stamped on it, while his own and his referees' rows stay
   strictly over. Before the day, with no day named, on his own account and for everyone else, nothing changes.
   1. friendAt: quoteAt at nought on the snapshot, the Median on salt (medianAt's figure) and every stated board's own price at every size on the
      live book; null where the book has no rule.
   2. The gate: his -R row from the friend day at the Median counts, 5 under it nothing (gatedFriend); the same row before the friend day, his
      own row and his referee's at the Median count nothing; another associate's -R is never a friend row; with no friend day it reads as before.
      His reading and the verdict read the account the order books to (party): at the Median an order for a friend reaches, and says so.
   3. heldFor and priceFor: his -R from the friend day is held to the Median (1,140 at 12.5 over a Floor of 900), before the day and with no
      day to the Floor; a stranger's -R keeps the Floor; his own account his partner price. priceFor quotes the friend price on his -R, his card
      on his own account.
   4. The words: flag 3, the ask, floorRefusal and the One-off line name their friend price; underFloor only under the Floor itself.
   5. Salt Admin's sale reading on an R2 reads the friend price; ledger-amend's refusal on his -R row from the friend day names it, before it the Floor.
   6. Through both Workers: his order for a friend at 1,140 for 12.5 is not asked; placed at his list of 750 with no figure typed it is asked
      by 390 under their friend price and with his reason books marked; made 10 units with no figure it refills at the friend price, 960; the
      Counter's amendment making one for a friend is relayed at 1,140, his own at his card.
   7. The Desk: the scheme's words name the friend day; boundaryScan's Pending names a friend's order under the friend price from the day, the
      Floor before it; a partner's card counts a friend's order under the Median on its own row.
   Every code, username and order id is invented. Mutations: test/partner-friend.mutations.json. */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { signIns } from "./signins-harness.mjs";

export async function run({ ok, skip }) {
  const E = (await import("../engine/pricing.mjs")).default;
  const PE = (await import("../engine/position.mjs")).default;
  const RULES = (await import("../engine/rules.mjs")).default;
  const DR = await import("../src/drafter.js");
  const MI = await import("../src/maker-inputs.js");
  const ST = await import("../engine/stages.mjs");
  const ONE = await import("../engine/oneoff.mjs");
  const J = JSON.stringify;
  const REPO = join(import.meta.dirname, "..");

  /* THE FIXTURE (as test/partner-held.mjs): salt at COGS 60 a unit, the Floor carrying a 20% share. At 12.5 units the Floor is 900, his
     price 750 and the Median 1,140; at 1 unit 75, 80 and 145; at 10 units 720, 645 and 960 */
  const costIn = (c, share) => Object.assign({ prod: "salt", lockOn: false, lockState: { state: "none", lock: null }, lockBase: null, over: { cost: null, shrink: null },
    lot: { qty: 12.5, total: c * 12.5, rate: c, date: "2026-11-20" }, quoteRate: c, repl: c, freightRate: 0, meanLot: 12.5, leak: null,
    costBasis: { freightPerTrip: { rm: 0 }, txnPerDelivery: { rm: 0 }, deliveredShare: { v: 0 } }, attrib: 1, shrinkRate: 0, avgDel: { n: 0, mean: 0 },
    costRule: { kind: "latestCogs" }, latest: { quote: c * 12.5, freight: 0, units: 12.5, rate: c } }, share == null ? {} : { nrs: { share } });
  const R0 = RULES.TIER_RULE.salt;
  const RULE = Object.assign({}, R0, { band: Object.assign({}, R0.band, { ceiling: Object.assign({}, R0.band.ceiling, { supplier: { units: 12.5, total: 800 } }) }) });
  const P = { LADDER: { ...RULES.LADDER }, floorTo: RULES.RULES.floorTo, minPerUnit: 0, timePerOrder: 0, lotFloor: {}, tierRule: RULE, boardSizes: R0.rungs };
  const cost = costIn(60, 0.2), K = E.costStack(cost), sizes = [1, 2, 6.25, 10, 12.5];
  const PA = "CP1-ZED", PC = "CP3-ZED", SA = "CS1-ZED", SB = "CS2-ZED";
  const partners = [PA, PC];
  const cards = {}, lift = {};
  for (const c of partners) { cards[c] = sizes.map((q) => [q, E.quoteAt(q, K, P, "partner")]); lift[c] = "partner"; }
  for (const c of [SA, SB]) { cards[c] = sizes.map((q) => [q, E.quoteAt(q, K, P, 0)]); lift[c] = 0; }
  const PRICING = { v: "v900", takenAt: "2026-11-20T00:00:00.000Z", profileRule: { smallUpTo: 1, bigFrom: 3 },
    byProduct: { salt: { stockCost: 60, floors: Object.fromEntries(sizes.map((q) => [String(q), { floor: E.floorTotal(q, K, P) }])), inputs: { cost, policy: P },
      sizes, cards, partners: partners.slice(), lift } } };
  const SINCE = "2026-11-01", FDAY = "2026-11-10";
  const scheme = (friend) => ({ stated: { salt: { margin: 500, associate: { margin: 470, r3Hurdle: 1.2, times: 10, since: "2026-10-20" }, partner: Object.assign({ since: SINCE }, friend ? { friend } : {}) } } });
  const LOT = { rid: "p9001", supplier: "SP1-ZED", product: "salt", date: "2026-11-20", receivedOn: "2026-11-20", qty: 12.5, total: 750, cash: 750, receivedQty: 12.5 };
  const roster = partners.concat(partners.map((c) => c + "-R"), [SA, SA + "-R", SB]);
  const bookOf = (friend) => ({ version: "v900", sales: [], purchases: [LOT], pricing: PRICING,
    state: { roster, associates: partners.concat([SA]), partners: partners.slice(), PRODUCTS: { salt: { name: "Salt" } }, OPEN: { byKey: {}, position: {} }, REWARD: scheme(friend) } });
  const book = bookOf(FDAY), book0 = bookOf(null);
  ok(DR.floorFor(book, "salt", 12.5).floor === 900 && cards[PA][4][1] === 750 && E.quoteAt(12.5, K, P, 0) === 1140 && E.quoteAt(1, K, P, 0) === 145 && E.quoteAt(10, K, P, 0) === 960,
    "the fixture: the Floor 900 at 12.5, his price 750, the Median 1,140; 145 at 1 unit and 960 at 10: " + J([DR.floorFor(book, "salt", 12.5).floor, cards[PA][4][1], E.quoteAt(12.5, K, P, 0)]));

  /* 1. friendAt */
  ok(E.friendAt(PRICING, "salt", 12.5) === 1140 && E.friendAt(PRICING, "salt", 1) === 145 && E.friendAt(PRICING, "salt", 12.5) === E.medianAt(PRICING, "salt", 12.5)
    && E.friendAt(PRICING, "salt", 0) === null && E.friendAt(PRICING, "oil", 10) === null,
    "friendAt on salt is the Median at the size, 1,140 at 12.5 and 145 at 1 unit, medianAt's figure; nothing at nought or on a book the snapshot lacks: "
      + J([E.friendAt(PRICING, "salt", 12.5), E.friendAt(PRICING, "salt", 1)]));
  const NORULE = JSON.parse(J(PRICING)); delete NORULE.byProduct.salt.inputs.policy.tierRule;
  ok(E.friendAt(NORULE, "salt", 12.5) === null, "friendAt is null on a book whose policy carries no rule");
  {
    const { readBook } = await import("../tools/book.mjs");
    const L = (await readBook()).ledger, BY = L.PRICING.byProduct, seen = [];
    let all = true, boards = 0;
    for (const [p, snap] of Object.entries(BY)) {
      const I = snap && snap.inputs; if (!I || !I.cost || !I.policy || !I.policy.tierRule) continue;
      const Kp = E.costStack(I.cost), qs = (Array.isArray(I.policy.boardSizes) && I.policy.boardSizes.length) ? I.policy.boardSizes : (snap.sizes || []);
      for (const q of qs) { const f = E.friendAt(L.PRICING, p, q), z = E.quoteAt(q, Kp, I.policy, 0); if (!(f > 0) || f !== z) all = false; seen.push([p, q, f]); }
      if (!I.policy.tierRule.drift) { boards++; if (E.medianAt(L.PRICING, p, qs[0]) !== null || !(E.friendAt(L.PRICING, p, qs[0]) > 0)) all = false; }
    }
    ok(all && boards >= 1 && seen.length >= 10, "on the live book friendAt is quoteAt at nought at every board size of every book, and a stated board with no Median still has one: " + J(seen));
  }

  /* 2. THE GATE */
  const open0 = (share = 0) => ({ earned: 0, share, upTo: "s0", on: "2026-10-20" });
  const LOT50 = { rid: "p1", product: "salt", date: "2026-10-01", receivedOn: "2026-10-01", qty: 12.5, total: 625, cash: 625 };   /* 50 a unit, a step of 500 */
  const paid = (rid, customer, date, total, med) => ({ rid, customer, product: "salt", qty: 12.5, total, cost: 625, cash: total, deliveredQty: 12.5,
    deliveredOn: date, paidOn: date, date, medRM: med, medQty: 12.5 });
  const RF = "CR1-ZED";
  const wbook = (friend, sales) => ({ sales, purchases: [LOT50], state: { REWARD: scheme(friend), REWARD_OPEN: { [PA]: open0(), [SA]: open0() },
    associates: [PA, SA], partners: [PA], roster: [PA, PA + "-R", SA, SA + "-R", RF], INTRODUCTIONS: [{ by: PA, customer: RF, since: "2026-11-12", days: 7 }],
    PEOPLE: { departed: [] }, PRODUCTS: { salt: { reward: true } }, PROD_OPENING: { salt: { qty: 0, costPerKg: null } } } });
  const rows = [
    paid("s201", PA + "-R", "2026-11-12", 1000, 1000),   /* an order for a friend at the Median, from the friend day: counts 375 */
    paid("s202", PA + "-R", "2026-11-12", 995, 1000),    /* 5 under it: nothing */
    paid("s203", PA + "-R", "2026-11-05", 1000, 1000),   /* at the Median before the friend day, after the partner day: nothing */
    paid("s204", PA, "2026-11-12", 1000, 1000),          /* his own at the Median: nothing */
    paid("s205", RF, "2026-11-13", 1000, 1000),          /* his referee's first week at the Median: nothing */
    paid("s206", PA + "-R", "2026-11-14", 1010, 1000)    /* over it: 385 */
  ];
  const g = PE.rewardWalk(wbook(FDAY, rows), PA), g0 = PE.rewardWalk(wbook(null, rows), PA);
  ok(g && g.counted === 760 && J(g.gated) === J(["s202", "s203", "s204", "s205"]) && J(g.gatedFriend) === J(["s202"]),
    "from the friend day his order for a friend at the Median counts (375) and over it (385); 5 under it is left out as a friend's order, and the same row before the friend day, his own and his referee's at the Median count nothing: "
      + J(g && { counted: g.counted, gated: g.gated, gatedFriend: g.gatedFriend }));
  ok(g0 && g0.counted === 385 && J(g0.gated) === J(["s201", "s202", "s203", "s204", "s205"]) && J(g0.gatedFriend) === J([]),
    "with no friend day named every row reads strictly over the Median, as on 04 Dec 2026: " + J(g0 && { counted: g0.counted, gated: g0.gated }));
  const gate = PE.partnerGate(wbook(FDAY, rows), PA), row0 = (c, d, t) => ({ customer: c, date: d, qty: 12.5, total: t, medRM: 1000, medQty: 12.5 });
  ok(PE.friendDay(wbook(FDAY, []).state) === FDAY && PE.friendDay(wbook(null, []).state) === null && PE.friendDay({ REWARD: scheme("12 Nov") }) === null
    && PE.friendRow(gate, row0(PA + "-R", "2026-11-12", 1000)) && !PE.friendRow(gate, row0(SA + "-R", "2026-11-12", 1000)) && !PE.friendRow(gate, row0(PA, "2026-11-12", 1000))
    && !PE.friendRow(gate, row0(PA + "-R", "2026-11-09", 1000)) && !PE.friendRow(null, row0(PA + "-R", "2026-11-12", 1000)),
    "friendDay reads the scheme's day only as a day; a friend row is his own -R from the day, never another associate's -R, his own account, a row before the day or a party with no gate");
  /* his reading and the verdict read the account the order books to */
  const wb = wbook(FDAY, []);
  const rd2 = (party, goods, day = "2026-11-20") => (ST.rewardReading(wb, PA, { qty: 12.5, goods, unitCost: 50, med: 1000, day, party }).order || {});
  const fM = rd2(PA + "-R", 1000), fU = rd2(PA + "-R", 995), oM = rd2(PA, 1000), fB = rd2(PA + "-R", 1000, "2026-11-05"), fN = rd2(undefined, 1000);
  ok(fM.margin === 375 && !fM.under && fM.friend === true && fU.under === true && fU.margin === 0 && fU.friend === true && oM.under === true && !oM.friend
    && fB.under === true && !fB.friend && fN.under === true,
    "his reading: an order for a friend at the Median adds 375 and says it is a friend's; 5 under it nothing; his own at the Median, one for a friend before the friend day and one read with no account named nothing: "
      + J({ fM, fU, oM, fB, fN }));
  const xF = ST.rewardCrossOf(wbook(FDAY, []), PA, 12.5, 1000, 50, { med: 1000, day: "2026-11-20", party: PA + "-R" });
  const wbHalf = wbook(FDAY, []); wbHalf.state.REWARD_OPEN[PA] = open0(0.5);
  const xF2 = ST.rewardCrossOf(wbHalf, PA, 12.5, 1000, 50, { med: 1000, day: "2026-11-20", party: PA + "-R" }), xO2 = ST.rewardCrossOf(wbHalf, PA, 12.5, 1000, 50, { med: 1000, day: "2026-11-20", party: PA });
  ok(xF.cross === false && xF2.cross === true && xO2.cross === false,
    "the verdict: carried halfway, his order for a friend at the Median crosses and his own at the Median does not; carried from nought, neither: " + J([xF, xF2, xO2]));

  /* 3. heldFor AND priceFor */
  const H = (c, q = 12.5, day = "2026-11-20", b = book) => DR.heldFor(b, "salt", q, c, day);
  ok(H(PA + "-R").floor === 1140 && H(PA + "-R").held === "friend" && H(PA + "-R").trueFloor === 900 && H(PA + "-R", 1).floor === 145
    && H(PA + "-R", 12.5, "2026-11-09").floor === 900 && !H(PA + "-R", 12.5, "2026-11-09").held && H(PA + "-R", 12.5, "2026-11-20", book0).floor === 900 && !H(PA + "-R", 12.5, "2026-11-20", book0).held
    && H(SA + "-R").floor === 900 && !H(SA + "-R").held && H(PA).floor === 750 && H(PA).held === "partner" && H(SA).floor === 900 && !H(SA).held
    && DR.heldFor(book, "salt", 12.5, PA + "-R").held === "friend",
    "his -R account from the friend day is held to the Median, 1,140 at 12.5 over a Floor of 900 and 145 at 1 unit; before the day and with no day the Floor; a stranger's -R the Floor; his own account his partner price; with no day given it reads today: "
      + J([H(PA + "-R"), H(PA + "-R", 12.5, "2026-11-09").floor, H(SA + "-R").floor, H(PA).floor]));
  /* Opus's review: never under the Floor. Where a share lifts the Floor (90%: 1,425 at 12.5) the Median is lifted with it, since quoteAt is
     never under the Floor, and the hold follows; an undated row is an old one and keeps the Floor, as friendRow reads it */
  const costHi = costIn(60, 0.9), KH = E.costStack(costHi), bookHi = JSON.parse(J(book));
  Object.assign(bookHi.pricing.byProduct.salt, { inputs: { cost: costHi, policy: P }, floors: Object.fromEntries(sizes.map((q) => [String(q), { floor: E.floorTotal(q, KH, P) }])) });
  const hHi = DR.heldFor(bookHi, "salt", 12.5, PA + "-R", "2026-11-20");
  ok(E.floorTotal(12.5, KH, P) === 1425 && hHi.floor === 1425 && hHi.held === "friend" && hHi.trueFloor === 1425
    && DR.heldFor(book, "salt", 12.5, PA + "-R", null).floor === 900 && !DR.heldFor(book, "salt", 12.5, PA + "-R", null).held,
    "where a share lifts the Floor to 1,425 a friend's order is held there, still marked a friend's; a row with no date keeps the Floor: " + J([hHi, DR.heldFor(book, "salt", 12.5, PA + "-R", null)]));
  const pF = DR.priceFor(book, "salt", 12.5, PA + "-R", "2026-11-20"), pO = DR.priceFor(book, "salt", 12.5, PA, "2026-11-20"), pB = DR.priceFor(book, "salt", 12.5, PA + "-R", "2026-11-09");
  ok(pF.card === 1140 && pF.friend === true && pO.card === 750 && !pO.friend && pB.card === 750,
    "priceFor quotes 1,140 on his -R from the friend day, his card of 750 on his own account, and his card before the friend day: " + J([pF, pO, pB]));

  /* 4. THE WORDS */
  const flagsAt = (party, qty, total, date = "2026-11-21") => (DR.draftRow({ at: date + "T01:00:00.000Z", payload: { mode: "new", product: "salt", direction: "SELL", party, qty, total, cash: 0, kg: 0, date } }, book).flags || [])
    .filter((f) => /Floor|partner price|friend price|loses money/.test(f));
  const fF = flagsAt(PA + "-R", 12.5, 1140), fF5 = flagsAt(PA + "-R", 12.5, 1135), fF8 = flagsAt(PA + "-R", 12.5, 800), fB0 = flagsAt(PA + "-R", 12.5, 1000, "2026-11-09");
  ok(fF.length === 0 && fF5.some((f) => f === "1135 for the goods is 5 under their friend price of 1140: the Median Price at this size.")
    && fF8.some((f) => f === "800 for the goods is 340 under their friend price of 1140: the Median Price at this size, and under the Floor of 900.") && fB0.length === 0,
    "flag 3 on his -R from the friend day: none at the Median, 5 under it in the friend's words, and under the Floor said too; before the friend day 1,000 is over the Floor and draws nothing: " + J([fF, fF5, fF8, fB0]));
  /* Fable's whole-diff review: a Correction of his -R row restates it on the row's own day, so flag 3 names the friend price; before the day the Floor */
  const cBook = Object.assign({}, book, { sales: [{ rid: "s9501", customer: PA + "-R", product: "salt", date: "2026-11-21", qty: 12.5, total: 1200, cash: 0, deliveredQty: 0 },
    { rid: "s9502", customer: PA + "-R", product: "salt", date: "2026-11-05", qty: 12.5, total: 1200, cash: 0, deliveredQty: 0 }] });
  const cFlags = (rid) => (DR.draftRow({ at: "c-" + rid, payload: { mode: "amend", kind: "Correction", rid, fields: { total: 1000 } } }, cBook).flags || []).filter((f) => /Floor|friend price/.test(f));
  const cA = cFlags("s9501"), cB = cFlags("s9502");
  ok(cA.some((f) => f === "1000 for the goods is 140 under their friend price of 1140: the Median Price at this size.") && cB.length === 0,
    "a Correction of his -R row from the friend day to 1,000 is flagged 140 under their friend price; the same row before the day, over the Floor, draws nothing: " + J([cA, cB]));
  const out5 = ONE.outsideBand(1135, H(PA + "-R"), DR.bandFor(book, "salt", 12.5)), ask5 = ONE.bandRefusal(out5, H(PA + "-R"), 12.5), fr5 = ST.floorRefusal(1135, H(PA + "-R"), 12.5);
  const out8 = ONE.outsideBand(750, H(PA + "-R"), DR.bandFor(book, "salt", 12.5)), ask8 = ONE.bandRefusal(out8, H(PA + "-R"), 12.5);
  ok(ask5.error === "5 under their friend price of 1140 at 12.5 unit. Give a reason and it stands as a one-off." && ask5.underFloor === undefined
    && ask5.floor.rm === 900 && J(ask5.held) === J({ rm: 1140, mark: "friend", under: true })
    && fr5 && fr5.error === "1135 is under their friend price of 1140 at 12.5 unit, so it cannot be set" && fr5.underFloor === undefined && fr5.held && fr5.held.mark === "friend"
    && ask8.error === "390 under their friend price of 1140 at 12.5 unit. Give a reason and it stands as a one-off." && ask8.underFloor === true
    && ONE.oneOffFlag({ why: "A sample", side: "under", by: 5 }, "friend") === "One-off: 5 under their friend price, his reason: A sample."
    && ONE.heldWords("friend") === "their friend price" && ONE.heldWords("partner") === "their partner price" && ONE.heldWords(null) === null,
    "the ask, floorRefusal and the One-off line name their friend price, the Floor itself beside the held figure; underFloor only under the Floor (750 at his cost is no loss): "
      + J([ask5.error, ask5.underFloor, fr5 && fr5.error, ask8.error, ask8.underFloor]));

  /* 5. SALT ADMIN'S SALE READING AND LEDGER-AMEND */
  const read = (party, total, stream, date = "2026-11-21") => MI.makerTradeReading(Object.assign({ direction: "sale", product: "salt", party, qty: 12.5, total, date }, stream ? { stream } : {}), book);
  const rR = read(PA, 1135, "R2"), rO = read(PA, 745), rS = read(SA, 1135, "R2"), rB = read(PA, 1000, "R2", "2026-11-09"), rP = read(PA, undefined, "R2"), rX = read(PA, 1000, "R9");
  ok(rR.card && rR.card.rm === 1140 && rR.floor.rm === 900 && rR.floor.under === true && rR.floor.short === 5
    && rR.floor.warn === "1135 for the goods is 5 under their friend price of 1140, the Median Price at this size."
    && rO.card.rm === 750 && /under their partner price of 750/.test(rO.floor.warn || "") && rS.floor.under === false && rS.card.rm === 1140 && rB.floor.under === false && rB.card.rm === 750
    && rP.card && rP.card.rm === 1140 && rX.error === "Choose R2 or R3.",
    "the sale reading on his R2 quotes the friend price, 1,140, and reads 1,135 under it; his own sale reads his partner price; a stranger's R2 the Floor; his R2 before the friend day his card and the Floor; an unknown stream is refused: "
      + J([rR.card, rR.floor, rO.card, rS.floor, rB.card, rP.card, rX]));
  /* Opus's review: an R2 reading's history is his resale account's alone; his own reads his own and his resales together, as before */
  const paidS = (rid, customer, total) => ({ rid, customer, product: "salt", date: "2026-11-15", qty: 12.5, total, cost: 750, cash: total, deliveredQty: 12.5, deliveredOn: "2026-11-15", paidOn: "2026-11-15" });
  const hBook = Object.assign({}, book, { sales: [paidS("s9401", PA, 750), paidS("s9402", PA + "-R", 1140)] });
  const hR = MI.makerTradeReading({ direction: "sale", product: "salt", party: PA, qty: 12.5, total: 1140, date: "2026-11-21", stream: "R2" }, hBook).history;
  const hO = MI.makerTradeReading({ direction: "sale", product: "salt", party: PA, qty: 12.5, total: 750, date: "2026-11-21" }, hBook).history;
  ok(!!hR && hR.count === 1 && hR.median === 91.2 && hR.offMedianPct === 0 && !!hO && hO.count === 2,
    "an R2 sale's reading reads its history off his resale account alone (91.20 a unit, the friend price on par), his own sale off both as before: " + J([hR, hO && hO.count]));
  const rowS = (rid, customer, date) => ({ rid, customer, product: "salt", date, qty: 12.5, total: 1200, cash: 0, deliveredQty: 0 });
  const amBook = Object.assign({}, book, { sales: [rowS("s9301", PA + "-R", "2026-11-21"), rowS("s9302", PA + "-R", "2026-11-05")] });
  const amend = (rid, total) => MI.makerLedgerAmendment({ at: "2026-11-22T01:00:00.000Z", rid, kind: "Correction", date: "2026-11-22", fields: { total } }, amBook);
  const a1 = amend("s9301", 1135), a2 = amend("s9302", 1000), a3 = amend("s9301", 1140);
  ok(a1 && a1.error === "1135.00 is under their friend price of 1140.00 at 12.5 unit, so it cannot be set" && !(a2 && /cannot be set/.test(a2.error || "")) && !(a3 && /cannot be set/.test(a3.error || "")),
    "ledger-amend on his -R row from the friend day refuses 1,135 under their friend price; his -R row before the day takes 1,000 over the Floor, and the friend row 1,140: " + J([a1, a2, a3]));

  /* 6. THROUGH BOTH WORKERS */
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import("node:sqlite")); } catch (e) { /* older runtime */ }
  if (!DatabaseSync) { if (skip) skip("node:sqlite is unavailable here, so the friend price was not driven through the Workers"); }
  else {
    const O = await import("../stmt/orders.js");
    const { amendOrder } = await import("../src/orders.js");
    const { orderBook } = await import("./orderbook-harness.mjs");
    const { Store } = await import("./maker-order-controls.mjs");
    const deskW = (await import("../src/worker.js")).default, stmtW = (await import("../stmt/worker.js")).default;
    const db = new DatabaseSync(":memory:");
    for (const f of readdirSync(join(REPO, "migrations")).filter((x) => /^\d+_.*\.sql$/.test(x)).sort()) db.exec(readFileSync(join(REPO, "migrations", f), "utf8"));
    const D1 = { prepare(sql) { const st = db.prepare(sql);
      const mk = (a) => ({ async run() { const r = st.run(...a); return { meta: { changes: Number(r.changes || 0) } }; },
        async first() { const r = st.get(...a); return r === undefined ? null : r; }, async all() { return { results: st.all(...a) }; } });
      const self = mk([]); self.bind = (...a) => mk(a); return self; } };
    const WHO = { PA: [PA, "cpab-cdef"], PC: [PC, "cpcb-cdef"], SA: [SA, "csab-cdef"] };
    const setState = (k, doc) => db.prepare("INSERT OR REPLACE INTO state (key,doc) VALUES (?,?)").run(k, JSON.stringify(doc));
    let seq = 0;
    const seed = (collection, doc) => db.prepare("INSERT INTO entry (collection,seq,hash,doc) VALUES (?,?,?,?)").run(collection, seq++, "h" + seq, JSON.stringify(doc));
    seed("purchases", LOT);
    for (const [code] of Object.values(WHO)) seed("sales", { rid: "s8" + seq, customer: code, date: "2026-10-01", qty: 12.5, total: partners.includes(code) ? 750 : 1140, cash: partners.includes(code) ? 750 : 1140,
      deliveredQty: 12.5, deliveredOn: "2026-10-01", paidOn: "2026-10-01" });
    setState("roster", roster); setState("partners", partners); setState("associates", partners.concat([SA])); setState("PRICING", PRICING);
    setState("OPEN", { byKey: {}, position: {} }); setState("REWARD", scheme(FDAY));
    setState("REWARD_OPEN", { [PA]: { earned: 0, share: 0.5, upTo: "s0", on: "2026-11-20" } });   /* carried halfway to a step of 600 (10 units at 60) */
    db.prepare("INSERT INTO snapshot (one,v,stamped) VALUES (1,'v900',NULL)").run();
    const sent = [];
    const skv = new Store(), dkv = new Store();
    const KEY = "partner-friend-maker-test-capability-1";
    const senv = { STMT: skv, SIGNINS: signIns(skv), STMT_DESK_KEY: "desk-key", COUNTER_MAKER_KEY: KEY };
    senv.ORDERBOOK = orderBook(senv).ns;
    await dkv.put("stmt-users", J(Object.fromEntries(Object.values(WHO).map(([c, u]) => [u, c]))));
    const assets = { fetch: async () => new Response(J({ id: "0123456789abcdef", v: "v900" }), { headers: { "content-type": "application/json" } }) };
    const denv = { SALT_QUEUE: dkv, SALT_LEDGER: D1, STMT_DESK_KEY: "desk-key", SALT_WRITE_KEY: "k-fixture", REQUIRE_ACCESS: "0", ASSETS: assets, COUNTER_MAKER_KEY: KEY,
      STMT_SITE: { fetch: async (url, init) => { sent.push(String(url) + " " + String((init && init.body) || "")); return stmtW.fetch(new Request(url, init), senv); } } };
    const bg = [], ctx = { waitUntil(p) { bg.push(Promise.resolve(p).catch(() => {})); } };
    const settle = async () => { while (bg.length) await bg.shift(); };
    senv.DESK_MAKER = { fetch: async (request) => {
      if (new URL(request.url).pathname === "/_internal/maker/nudge") return new Response(J({ ok: true }), { status: 202 });
      const r = await deskW.fetch(request, denv, ctx); await settle(); return r; } };
    const call = async (path, body) => {
      const r = await deskW.fetch(new Request("https://salt-command.example" + path, { method: "POST",
        headers: { "content-type": "application/json", "X-Salt-Key": "k-fixture" }, body: J(body || {}) }), denv, ctx);
      await settle();
      return { status: r.status, j: await r.json().catch(() => ({})) };
    };
    let n = 0;
    const rid = () => ("partnerFriendTap" + (++n) + "0".repeat(20)).slice(0, 24);
    const place = async (who, qty, total, extra) => (await O.placeOrder(senv, WHO[who][1], Object.assign({ product: "salt", qty, mode: "collect", place: "", unit: total / qty, total, week: "", rid: rid() }, extra || {}))).order;
    const drafts = () => db.prepare("SELECT id,status,row,flags,entry FROM draft ORDER BY id").all().map((d) => ({ ...d, row: JSON.parse(d.row || "{}"), flags: JSON.parse(d.flags || "[]"), entry: JSON.parse(d.entry || "{}") }));
    const draftOf = (id) => drafts().filter((d) => d.entry && d.entry.orderId === id).pop() || null;
    const WHY = "Agreed with him by phone";

    /* at the friend price, not asked: the row books to his -R account unmarked, the preview says what it is held to */
    const f1 = await place("PA", 12.5, 1140, { forFriend: true }), pv1 = await call("/orders/" + f1.id + "/preview", {});
    const rw1 = (pv1.j.reward && pv1.j.reward.order) || {};
    ok(pv1.status === 200 && pv1.j.rwd === "cross" && rw1.friend === true && !rw1.under && rw1.margin === 390 && rw1.reaches === true,
      "Accept reads his order for a friend at the Median on his -R account: it adds 390 toward his step, crosses it, and says it is a friend's: " + J({ rwd: pv1.j.rwd, order: rw1, e: pv1.j.error }));
    ok(pv1.status === 200 && pv1.j.row && pv1.j.row.customer === PA + "-R" && pv1.j.row.total === 1140 && pv1.j.row.oneOff === undefined
      && J(pv1.j.held) === J({ rm: 1140, mark: "friend", under: false }) && pv1.j.card === 1140,
      "his order for a friend at 1,140 for 12.5 is not asked: it drafts on his -R account unmarked, held to 1,140 and not under it, the card his friend price: "
        + J({ st: pv1.status, e: pv1.j.error, row: pv1.j.row && [pv1.j.row.customer, pv1.j.row.total], held: pv1.j.held, card: pv1.j.card }));
    /* placed at his own list, no figure typed: asked once by 390 under their friend price; with his reason it books marked */
    const f2 = await place("PA", 12.5, 750, { forFriend: true });
    const pv2 = await call("/orders/" + f2.id + "/preview", {}), pv2W = await call("/orders/" + f2.id + "/preview", { oneOff: WHY });
    const ac2 = await call("/orders/" + f2.id + "/accept", { delivery: 0, hash: pv2W.j.hash, oneOff: WHY }), d2 = draftOf(f2.id), m2 = d2 && d2.row.oneOff;
    ok(pv2.status === 409 && pv2.j.error === "390 under their friend price of 1140 at 12.5 unit. Give a reason and it stands as a one-off." && pv2W.status === 200
      && (pv2W.j.flags || []).includes("One-off: 390 under their friend price, his reason: " + WHY + ".") && ac2.status === 200 && ac2.j.approved === true
      && d2 && d2.row.customer === PA + "-R" && d2.row.total === 750 && !!m2 && m2.side === "under" && m2.by === 390 && m2.why === WHY,
      "his order for a friend placed at his list of 750, no figure typed, is asked by 390 under their friend price; with his reason his yes approves it on his -R account, marked: "
        + J({ pv: [pv2.status, pv2.j.error], pvW: [pv2W.status, pv2W.j.flags], ac: [ac2.status, ac2.j.error, ac2.j.approved], d: d2 && [d2.row.customer, d2.row.total, m2] }));
    /* placed at 2 units at the friend price and made 10 with no figure: refilled at the friend price at 10, 960, not his card of 645 */
    const f3 = await place("PA", 2, 260, { forFriend: true }), pv3 = await call("/orders/" + f3.id + "/preview", { qty: 10 });
    ok(pv3.status === 200 && pv3.j.row && pv3.j.row.qty === 10 && pv3.j.row.total === 960 && pv3.j.row.oneOff === undefined,
      "his order for a friend made 10 units with no figure refills at the friend price, 960, and is not asked: " + J({ st: pv3.status, e: pv3.j.error, row: pv3.j.row && [pv3.j.row.qty, pv3.j.row.total] }));
    /* his own order stays at his price: 750 for 12.5 is not asked */
    const o4 = await place("PA", 12.5, 750), pv4 = await call("/orders/" + o4.id + "/preview", {});
    ok(pv4.status === 200 && pv4.j.row && pv4.j.row.customer === PA && pv4.j.row.total === 750 && J(pv4.j.held) === J({ rm: 750, mark: "partner", under: false }),
      "his own order at his price of 750 is not asked and is held to it: " + J({ st: pv4.status, e: pv4.j.error, held: pv4.j.held }));
    /* restateTap on an agreed friend's order of the second partner: from the friend day 1,005 is asked under their friend price */
    const ro = (await O.placeOrder(senv, WHO.PC[1], { product: "salt", qty: 12.5, mode: "collect", place: "", unit: 1010 / 12.5, total: 1010, week: "", rid: rid(), forFriend: true })).order;
    await O.deskMove(senv, WHO.PC[1], ro.id, { status: "acknowledged", mode: "collect" });
    await O.deskMove(senv, WHO.PC[1], ro.id, { mark: { ledgerKey: PE.ovKey({ customer: PC + "-R", date: "2026-11-20", qty: 12.5, total: 1010, product: "salt" }), ack: "2026-11-20T01:00:00.000Z" } });
    const rsB = await call("/orders/" + ro.id + "/restate", { total: 1005 });
    ok(rsB.status === 409 && rsB.j.error === "135 under their friend price of 1140 at 12.5 unit. Give a reason and it stands as a one-off.",
      "an agreed order for a friend amended to 1,005 is asked by 135 under their friend price: " + J([rsB.status, rsB.j.error]));
    /* the Counter's amendment: made one for a friend at 12.5 it is relayed at the friend price, 1,140; his own at his card, 750 */
    const c5 = await place("PC", 6.25, 445), c5F = await place("PC", 6.25, 445);
    const before = sent.length;
    const am5 = await amendOrder(denv, c5.id, { u: WHO.PC[1], product: "salt", qty: 12.5, mode: "collect", rid: rid() });
    const am5F = await amendOrder(denv, c5F.id, { u: WHO.PC[1], product: "salt", qty: 12.5, mode: "collect", forFriend: true, rid: rid() });
    const rel = sent.slice(before);
    ok(am5.code !== "amendPrices" && rel.filter((x) => x.includes("/" + c5.id + "/replace") && /"total":750\b/.test(x)).length === 1
      && am5F.code !== "amendPrices" && rel.filter((x) => x.includes("/" + c5F.id + "/replace") && /"total":1140\b/.test(x)).length === 1,
      "the Counter's amendment to 12.5 units is relayed at his card of 750 for his own order and at the friend price of 1,140 for one for a friend: "
        + J({ own: [am5.code, am5.error], friend: [am5F.code, am5F.error], relayed: rel.length }));
    /* with a small lot at 95 a unit on the shelf the Floor passes the Median, 1,425 at 12.5 units, and the friend's order still changes at its own 1,140 */
    const costly = structuredClone(PRICING); costly.byProduct.salt.inputs.cost.unsold = { rate: 95, units: 1, mean: 60, lots: [{ rid: "p1", date: "2026-11-20", units: 1, rate: 95 }] };
    const flUp = E.floorTotal(12.5, E.costStack(costly.byProduct.salt.inputs.cost), P);
    setState("PRICING", costly);
    const c6F = await place("PC", 6.25, 445), before6 = sent.length;
    const am6F = await amendOrder(denv, c6F.id, { u: WHO.PC[1], product: "salt", qty: 12.5, mode: "collect", forFriend: true, rid: rid() });
    ok(flUp === 1425 && am6F.code !== "amendPrices" && sent.slice(before6).filter((x) => x.includes("/" + c6F.id + "/replace") && /"total":1140\b/.test(x)).length === 1,
      "with a small lot at a high cost on the shelf, the Floor over the Median, a friend's order is still changed at the friend price of 1,140: " + J([flUp, am6F.code, am6F.error]));
    setState("PRICING", PRICING);
  }

  /* 7. THE DESK */
  {
    const { openMaster } = await import("../tools/payload.mjs");
    const { w } = await openMaster(process.env.SALT_MASTER || undefined);
    const rd = (e) => JSON.parse(String(w.eval("JSON.stringify(" + e + ")")));
    const day = rd("REWARD.stated.salt.partner.friend||null"), since = rd("REWARD.stated.salt.partner.since"), MON = rd("MAP_MON");
    const say = (d) => (+d.slice(8)) + " " + MON[+d.slice(5, 7) - 1] + " " + d.slice(0, 4);
    ok(typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day) && day >= since && rd("POSITION_ENGINE.friendDay({REWARD:REWARD})") === day
      && rd("rewardSchemeWords('salt').partner") === "from " + say(since) + ", a partner’s own and R3 orders count only over the day’s Median, and from " + say(day) + " an order for a friend at or over it",
      "the master names the friend day, on or after the partner day, and the scheme's words say the friend rule from it: " + J({ day, since, words: rd("rewardSchemeWords('salt').partner") }));
    if (!day) return;   /* no friend day named: the check above is red, and the rest reads nothing */
    const after = new Date(Date.parse(day + "T00:00:00Z") + 864e5).toISOString().slice(0, 10), before = new Date(Date.parse(day + "T00:00:00Z") - 864e5).toISOString().slice(0, 10);
    const scan = rd(`(function(){
      roster.push('CP9-ZED','CP9-ZED-R');partners.push('CP9-ZED');associates.push('CP9-ZED');
      setProd('salt');recompute();
      const pc=cardQuote('CP9-ZED',12.5),fq=friendQuote(12.5);
      const pend=(rid,c,d,total)=>({rid:rid,customer:c,date:d,qty:12.5,total:total,cash:0,deliveredQty:0});
      sales.push(pend('s99911','CP9-ZED-R',${J(after)},pc),pend('s99912','CP9-ZED-R',${J(before)},pc),pend('s99913','CP9-ZED-R',${J(after)},fq));
      recompute();
      return {pc:pc,fq:fq,floor:floorTotal(12.5),pend:boundaryScan().filter(function(x){return /^Pending under/.test(x.rule)&&x.who==='CP9-ZED-R';}).map(function(x){return [x.rule,x.what];})};})()`);
    ok(scan.fq > scan.floor && scan.pc > 0 && scan.pend.length === 2 && scan.pend[0][0] === "Pending under friend price"
      && scan.pend[0][1].endsWith(" under their " + Math.round(scan.fq).toLocaleString("en-GB") + " friend price") && scan.pend[1][0] === "Pending under floor",
      "boundaryScan's Pending: his order for a friend at his own price from the friend day is named under the friend price, the same before the day under the Floor, and one at the friend price not at all: " + J(scan));
    /* a partner's card counts a friend's order under the Median on a row of its own */
    const P1 = rd("partners[0]");
    const pd = (rid, c, total) => ({ rid, customer: c, product: "salt", date: after, qty: 1, total, cost: 50, cash: total, deliveredQty: 1, deliveredOn: after, paidOn: after, medRM: 100, medQty: 1 });
    w.eval("sales.push(" + J(pd("s99921", P1 + "-R", 95)) + "," + J(pd("s99922", P1 + "-R", 100)) + "," + J(pd("s99923", P1, 100)) + ");recompute();");
    const sw = rd("networkStats().filter(function(r){return r.id===" + J(P1) + ";}).map(function(r){return r.walk;})")[0];
    const html = String(w.eval("tabNetwork()")), card = html.split('<details class="rcard">').find((c) => c.includes('rname">' + P1 + "<")) || "";
    ok(!!sw && sw.gatedFriend === 1 && sw.gated === 1 && card.includes("Left out, a friend’s order under the day’s Median</td><td>1</td>"),
      "a partner's card counts his order for a friend under the Median on its own row, apart from his own at the Median: " + J({ walk: sw }));
    /* the fold: a unit whose order for a friend now sits under the Median is flagged STALE in the friend's words */
    const { frozenBook } = await import("./frozen.mjs");
    const ENG = await import("../engine/apply.mjs"), { nextRid } = await import("../tools/rid.mjs"), { sortBook } = await import("../tools/sort-ledger.mjs");
    const { pathToFileURL } = await import("node:url");
    const FOLD = await import(pathToFileURL(join(REPO, "tools", "fold.mjs")).href + "?partnerfriend");
    const REWARD = rd("REWARD");
    const ctxOf = (reward) => Object.create(FOLD.planCtx, { nextRid: { value: nextRid }, sortBook: { value: sortBook }, reward: { value: reward }, today: { value: after } });
    const b = frozenBook();
    b.roster.push("CP9-ZED", "CP9-ZED-R"); b.associates.push("CP9-ZED"); b.partners = (b.partners || []).concat(["CP9-ZED"]);
    const top = Math.max(...b.sales.map((s) => PE.rewardRid(s.rid))), F = "s" + (top + 1);
    b.REWARD_OPEN["CP9-ZED"] = { earned: 0, share: 0, upTo: "s" + top, on: "2026-10-20" };
    b.sales.push({ rid: F, customer: "CP9-ZED-R", product: "salt", date: after, qty: 12.5, total: 995, cost: 625, cash: 995, deliveredQty: 12.5, deliveredOn: after, paidOn: after, medRM: 1000, medQty: 12.5 },
      { rid: "s" + (top + 2), customer: "CP9-ZED", product: "salt", qty: 1, total: 50, cost: 50, cash: 0, settledRM: 50, rebate: true, rebateKg: 1, goodwill: true, deliveredQty: 0, date: after, rewardOf: F, auto: true });
    const T = after + "T05:00:00.000Z";
    const res = ENG.applyBatch(b, { ok: true, count: 1, approved: [{ id: T, status: "approved", collection: "sales", row: { product: "salt", customer: "CP9-ZED", date: after, qty: 1, total: 100, cost: 50, cash: 0, deliveredQty: 0, medRM: 90, medQty: 1 } }] },
      { version: "v9999", rows: { [T]: { note: "note " + T } } }, ctxOf(REWARD));
    const stale = res.ok ? res.moves.filter((x) => typeof x === "string" && /^STALE/.test(x)) : ["refused: " + J(res.problems || res.refused)];
    ok(stale.includes("STALE reward on s" + (top + 2) + ": " + F + " now earns 0 units and 1 stands on it, because its order sits under the day's Median, which counts nothing for a partner's order for a friend; remove s" + (top + 2) + " from the Book by hand, never cancel it"),
      "a unit whose order for a friend sits 5 under the day's Median is flagged STALE in the friend's words: " + J(stale));
  }
}
