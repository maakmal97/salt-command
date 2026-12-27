/* test/partner-held.mjs: his decision, A PARTNER'S PRICE IS HELD TO THEIR OWN, NOT THE FLOOR. A partner pays his schedule, never
   under COGS (test/partner.mjs), and a figure on his own account is held to it at every size, over the Floor as well as under it (Fable's review):
   the drafter's heldFor is his card, marked `held: "partner"` with the Floor beside it (`trueFloor`), and every road that held him to the Floor
   reads it. His -R account keeps the Floor (a resale is to an end buyer), and so does everyone else.
   1. heldFor: his own account is held to 750 at 12.5 under a Floor of 900, 80 at 1 unit over a Floor of 75, and his schedule off the
      board; his -R account, a stranger and a customer whose card sits under the Floor (-100%) keep the Floor; so does a partner the snapshot does
      not name yet, one whose card cannot be read, and one the book no longer names. partnerResale names a -R account whose owner the book or the snapshot
      names a partner, never his own account or a stranger's -R.
   2. The drafter's flags: 750 for 12.5 on COGS of 60 a unit draws no flag 3 or 4 for him; 745 is under their partner price by 5 in
      his words, and so is 77 for 1 unit over the Floor; 750 is 150 under the Floor for a stranger and for his -R account.
   3. The refusals: under his held figure the ask and floorRefusal name their partner price, the ask saying a loss only under what the order
      costs, and the One-off flag names it too; their `floor` is the Floor itself and his figure is `held`.
   4. Salt Admin's sale reading and ledger-amend's refusal: his own row at 750 reads and corrects clean, 745 is under their partner price,
      a stranger's and his -R row's 750 stay under the Floor; a Correction moving his row's account alone is checked as it will stand.
   5. The Desk's boundaryScan: his own open sale under the Floor and over its own cost is no Margin floor row, under its own cost it is a breach,
      and his -R resale and a stranger's sale under the Floor are named; his own Pending order is measured against his price, in his words.
   6. Through both Workers (the real migrated schema, node:sqlite): Accept of his order at 750 for 12.5 is not asked, drafts no mark and no
      flag, his yes approves it, and the preview says what the goods are held to; his order listed under his price says it is under; 745 is
      asked by 5 in his words; a stranger at 750 and his order for a friend are asked by 150; an agreed order amended to 750
      (restateTap) is filed unasked and 745 is asked, while a row of his on his -R account and a friend's order with no row are held to the
      Floor; the Counter's own amendment to 12.5 units at his card is relayed to the site, one for a friend is refused; an offer he made at his
      price and taken once a costlier lot moved it is refused in his words, or in the Floor's where the -100% post holds it. At the live supplier's price
      (700 for 12.5, the -100% post 750): his order for a friend placed at his list with no figure typed is asked by 150 under the Floor and with
      his reason approved marked; one placed at 2 units and made 10 with no figure is asked on his card refilled at 645, by 75, and taken marked; the
      Counter's amendment making one for a friend is held to the Floor itself, while his own is relayed at his card.
   Every code, username and order id is invented. Mutations: test/partner-held.mutations.json. */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { signIns } from "./signins-harness.mjs";

export async function run({ ok, skip }) {
  const E = (await import("../engine/pricing.mjs")).default;
  const RULES = (await import("../engine/rules.mjs")).default;
  const DR = await import("../src/drafter.js");
  const MI = await import("../src/maker-inputs.js");
  const ST = await import("../engine/stages.mjs");
  const ONE = await import("../engine/oneoff.mjs");
  const J = JSON.stringify;
  const REPO = join(import.meta.dirname, "..");

  /* THE BOOK: salt on his three curves at a supplier's price of 800 for 12.5, so the -100% post (855) sits over his price at 12.5; COGS 60 a
     unit and the Floor carrying a 20% share, 900 at 12.5. His schedule is 750 there, 445 at 6.25 and 80 at 1 unit (the Floor 75) */
  const costIn = (c, share) => Object.assign({ prod: "salt", lockOn: false, lockState: { state: "none", lock: null }, lockBase: null, over: { cost: null, shrink: null },
    lot: { qty: 12.5, total: c * 12.5, rate: c, date: "2026-11-20" }, quoteRate: c, repl: c, freightRate: 0, meanLot: 12.5, leak: null,
    costBasis: { freightPerTrip: { rm: 0 }, txnPerDelivery: { rm: 0 }, deliveredShare: { v: 0 } }, attrib: 1, shrinkRate: 0, avgDel: { n: 0, mean: 0 },
    costRule: { kind: "latestCogs" }, latest: { quote: c * 12.5, freight: 0, units: 12.5, rate: c } }, share == null ? {} : { nrs: { share } });
  const R0 = RULES.TIER_RULE.salt;
  const RULE = Object.assign({}, R0, { band: Object.assign({}, R0.band, { ceiling: Object.assign({}, R0.band.ceiling, { supplier: { units: 12.5, total: 800 } }) }) });
  const P = { LADDER: { ...RULES.LADDER }, floorTo: RULES.RULES.floorTo, minPerUnit: 0, timePerOrder: 0, lotFloor: {}, tierRule: RULE, boardSizes: R0.rungs };
  const cost = costIn(60, 0.2), K = E.costStack(cost), sizes = [1, 2, 6.25, 12.5];
  const PA = "CP1-ZED", PB = "CP2-ZED", PC = "CP3-ZED", PD = "CP4-ZED", PQ = "CP5-ZED", PR = "CP6-ZED", SA = "CS1-ZED", SB = "CS2-ZED", SL = "CS3-ZED", TC = "CS4-ZED";
  const partners = [PA, PB, PC, PD, PQ, PR];
  const cards = {}, lift = {};
  for (const c of partners) { cards[c] = sizes.map((q) => [q, E.quoteAt(q, K, P, "partner")]); lift[c] = "partner"; }
  for (const c of [SA, SB]) { cards[c] = sizes.map((q) => [q, E.quoteAt(q, K, P, 0)]); lift[c] = 0; }
  cards[SL] = sizes.map((q) => [q, E.quoteAt(q, K, P, -1)]); lift[SL] = -1;   /* a customer at -100%, whose card sits under the Floor */
  cards[TC] = sizes.map((q) => [q, E.quoteAt(q, K, P, "rm90")]); lift[TC] = "rm90";   /* one on the lowest tier, whose card at 12.5 sits under the -100% post too */
  const PRICING = { v: "v900", takenAt: "2026-11-20T00:00:00.000Z", profileRule: { smallUpTo: 1, bigFrom: 3 },
    byProduct: { salt: { stockCost: 60, floors: Object.fromEntries(sizes.map((q) => [String(q), { floor: E.floorTotal(q, K, P) }])), inputs: { cost, policy: P },
      sizes, cards, partners: partners.slice(), lift } } };
  const LOT = { rid: "p9001", supplier: "SP1-ZED", product: "salt", date: "2026-11-20", receivedOn: "2026-11-20", qty: 12.5, total: 750, cash: 750, receivedQty: 12.5 };
  const roster = partners.concat(partners.map((c) => c + "-R"), [SA, SB, SL, TC]);
  const book = { version: "v900", sales: [], purchases: [LOT], pricing: PRICING,
    state: { roster, associates: partners.slice(), partners: partners.slice(), PRODUCTS: { salt: { name: "Salt" } }, OPEN: { byKey: {}, position: {} } } };
  ok(DR.floorFor(book, "salt", 12.5).floor === 900 && cards[PA][3][1] === 750 && cards[PA][2][1] === 445 && cards[PA][0][1] === 80 && DR.floorFor(book, "salt", 1).floor === 75
    && DR.leastFor(book, "salt", 12.5) === 855 && cards[SL][3][1] === 855,
    "the fixture: the Floor 900 at 12.5, his price 750 there, 445 at 6.25 and 80 at 1 unit over a Floor of 75, the -100% post 855: "
      + J({ floor: DR.floorFor(book, "salt", 12.5), partner: cards[PA], least: DR.leastFor(book, "salt", 12.5) }));

  /* the snapshot as it stands at a cost a unit and a supplier's price for 12.5, every card struck on it: a costlier lot moves his price */
  const pricingAt = (c, sup) => {
    const RX = Object.assign({}, R0, { band: Object.assign({}, R0.band, { ceiling: Object.assign({}, R0.band.ceiling, { supplier: { units: 12.5, total: sup } }) }) });
    const PX = Object.assign({}, P, { tierRule: RX }), cx = costIn(c, 0.2), KX = E.costStack(cx), cardsX = {};
    for (const code of partners) cardsX[code] = sizes.map((q) => [q, E.quoteAt(q, KX, PX, "partner")]);
    for (const code of [SA, SB]) cardsX[code] = sizes.map((q) => [q, E.quoteAt(q, KX, PX, 0)]);
    cardsX[TC] = sizes.map((q) => [q, E.quoteAt(q, KX, PX, "rm90")]);
    cardsX[SL] = sizes.map((q) => [q, E.quoteAt(q, KX, PX, -1)]);
    return { v: PRICING.v, takenAt: PRICING.takenAt, profileRule: PRICING.profileRule, byProduct: { salt: { stockCost: c,
      floors: Object.fromEntries(sizes.map((q) => [String(q), { floor: E.floorTotal(q, KX, PX) }])), inputs: { cost: cx, policy: PX }, sizes, cards: cardsX, partners: partners.slice(), lift } } };
  };

  /* 1. heldFor: his own account at every size, over the Floor as well as under it, and off the board his schedule as cardAt quotes it */
  const H = (c, q = 12.5) => DR.heldFor(book, "salt", q, c);
  ok(H(PA).floor === 750 && H(PA).held === "partner" && H(PA).trueFloor === 900 && H(PA).exact === true && H(PA + "-R").floor === 900 && !H(PA + "-R").held
    && H(SA).floor === 900 && !H(SA).held && H(SL).floor === 900 && !H(SL).held && H(PA, 1).floor === 80 && H(PA, 1).held === "partner" && H(PA, 1).trueFloor === 75
    && H(PA, 3).floor === 230 && H(PA, 25).floor === 1500 && H(null).floor === 900,
    "his own account is held to his price at every size, 750 at 12.5 under a Floor of 900 and 80 at 1 unit over a Floor of 75, and off the board his schedule (230 at 3 units, flat past 12.5 at 1,500 for 25); his -R account, a stranger and a customer whose card sits under the Floor keep the Floor: "
      + J([H(PA), H(PA + "-R").floor, H(SA).floor, H(SL).floor, H(PA, 1), H(PA, 3).floor, H(PA, 25).floor]));
  /* Fable's review: the book and the snapshot must both name him, and his card must be read. CQ1-ZED is a partner the snapshot does not name yet (it
     carries his old -100% card), CQ2-ZED one with no card on it, CQ3-ZED one the snapshot names and the book no longer does */
  const QA = "CQ1-ZED", QB = "CQ2-ZED", QC = "CQ3-ZED", bookX = JSON.parse(J(book));
  bookX.state.partners.push(QA, QB); bookX.state.roster.push(QA, QB, QC);
  Object.assign(bookX.pricing.byProduct.salt, { partners: bookX.pricing.byProduct.salt.partners.concat([QB, QC]) });
  Object.assign(bookX.pricing.byProduct.salt.cards, { [QA]: cards[SL].slice(), [QC]: cards[PA].slice() });
  Object.assign(bookX.pricing.byProduct.salt.lift, { [QA]: -1, [QC]: "partner" });
  const HX = (c) => DR.heldFor(bookX, "salt", 12.5, c);
  ok(HX(QA).floor === 900 && !HX(QA).held && HX(QB).floor === 900 && !HX(QB).held && HX(QC).floor === 900 && !HX(QC).held && HX(PA).floor === 750 && HX(PA).held === "partner",
    "his price holds only where the book and the snapshot both name him a partner and his card is read: one the snapshot does not name yet, one with no card and one the book no longer names keep the Floor of 900, never a hold of 0: "
      + J([HX(QA), HX(QB), HX(QC)]));
  /* Fable's whole-diff review: a -R account is a partner's resale where either the book or the snapshot names its owner, the safe side, since his
     list may still be his partner price; never his own account, nor a stranger's -R */
  const PRS = (c) => DR.partnerResale(bookX, "salt", c);
  ok(PRS(PA + "-R") && PRS(QA + "-R") && PRS(QC + "-R") && !PRS(PA) && !PRS(SA + "-R") && !PRS(null),
    "a partner's -R account is his resale where the book or the snapshot names him, either one, and never his own account or a stranger's -R: "
      + J({ PA: PRS(PA + "-R"), QA: PRS(QA + "-R"), QC: PRS(QC + "-R"), own: PRS(PA), stranger: PRS(SA + "-R") }));

  /* 2. THE DRAFTER'S FLAGS */
  const flagsAt = (party, qty, total) => (DR.draftRow({ at: "2026-11-21T01:00:00.000Z", payload: { mode: "new", product: "salt", direction: "SELL", party, qty, total, cash: 0, kg: 0, date: "2026-11-21" } }, book).flags || [])
    .filter((f) => /Floor|partner price|loses money/.test(f));
  const flagsOf = (party, total) => flagsAt(party, 12.5, total);
  const fA = flagsOf(PA, 750), fA5 = flagsOf(PA, 745), fS = flagsOf(SA, 750), fR = flagsOf(PA + "-R", 750);
  ok(fA.length === 0, "750 for 12.5 units on his own account, COGS 60 a unit, draws no flag 3 or 4: " + J(fA));
  ok(fA5.some((f) => f.startsWith("745 for the goods is 5 under their partner price of 750:")) && !fA5.some((f) => /under the Floor/.test(f)),
    "745 is 5 under their partner price, in his words, never the Floor's: " + J(fA5));
  ok(fS.some((f) => f.startsWith("750 for the goods is 150 under the Floor of 900")) && fR.some((f) => f.startsWith("750 for the goods is 150 under the Floor of 900"))
    && !fS.concat(fR).some((f) => /partner price/.test(f)),
    "a stranger's 750 and his -R account's are 150 under the Floor of 900: " + J([fS, fR]));
  const fA1 = flagsAt(PA, 1, 77), fS1 = flagsAt(SA, 1, 77);
  ok(fA1.some((f) => f.startsWith("77 for the goods is 3 under their partner price of 80:")) && !fA1.some((f) => /under the Floor/.test(f)) && fS1.length === 0,
    "over the Floor of 75 at 1 unit his 77 is 3 under their partner price of 80, in his words, and a stranger's 77 draws nothing: " + J([fA1, fS1]));

  /* 3. THE REFUSALS' WORDS */
  const out5 = ONE.outsideBand(745, H(PA), DR.bandFor(book, "salt", 12.5)), ask5 = ONE.bandRefusal(out5, H(PA), 12.5), fr5 = ST.floorRefusal(745, H(PA), 12.5);
  ok(out5 && out5.side === "under" && out5.by === 5 && ask5.error === "5 under their partner price of 750 at 12.5 unit: a loss of 5 on this order. Give a reason and it stands as a one-off."
    && fr5 && fr5.error === "745 is under their partner price of 750 at 12.5 unit, so it cannot be set"
    && ONE.oneOffFlag({ why: "A sample", side: "under", by: 5 }, "partner") === "One-off: 5 under their partner price, his reason: A sample."
    && ONE.oneOffFlag({ why: "A sample", side: "under", by: 5 }) === "One-off: 5 under the Floor, his reason: A sample.",
    "under his held figure the ask, floorRefusal and the One-off flag name their partner price, 745 being a loss of 5 at 12.5 units where his price is what the order costs; with no mark the Floor's words stand: " + J([ask5.error, fr5 && fr5.error]));
  /* Fable's review: under his price and over what the order costs is no loss; and over the Floor, under his price, is asked as well */
  const out6 = ONE.outsideBand(440, H(PA, 6.25), DR.bandFor(book, "salt", 6.25)), ask6 = out6 && ONE.bandRefusal(out6, H(PA, 6.25), 6.25);
  const out1 = ONE.outsideBand(77, H(PA, 1), DR.bandFor(book, "salt", 1)), ask1 = out1 && ONE.bandRefusal(out1, H(PA, 1), 1);
  ok(ask6 && ask6.error === "5 under their partner price of 445 at 6.25 unit. Give a reason and it stands as a one-off."
    && ask1 && ask1.error === "3 under their partner price of 80 at 1 unit. Give a reason and it stands as a one-off.",
    "440 for 6.25 units, 65 over what they cost, is asked with no loss said, and 77 for 1 unit, over the Floor of 75 and under his 80, is asked too: " + J([ask6 && ask6.error, ask1 && ask1.error]));
  const askS = ONE.bandRefusal(ONE.outsideBand(750, H(SA), DR.bandFor(book, "salt", 12.5)), H(SA), 12.5);
  ok(ask5.underFloor === true && ask5.floor && ask5.floor.rm === 900 && ask5.held && ask5.held.rm === 750 && ask5.held.mark === "partner"
    && fr5.floor && fr5.floor.rm === 900 && fr5.held && fr5.held.rm === 750 && fr5.held.mark === "partner" && askS.floor.rm === 900 && askS.held === undefined,
    "a refusal under his price carries the Floor itself, 900, and his figure beside it as held, 750; a stranger's carries the Floor and no held figure: " + J([ask5.floor, ask5.held, fr5.floor, fr5.held, askS.floor]));
  /* Fable's re-check: underFloor rides only on a refusal under the Floor itself; 77 for 1 unit is under his 80 and over the Floor of 75 */
  const fr1 = ST.floorRefusal(77, H(PA, 1), 1);
  ok(ask5.underFloor === true && fr5.underFloor === true && ask1 && ask1.underFloor === undefined && ask1.floor.rm === 75 && ask1.held.rm === 80
    && fr1 && fr1.status === 409 && fr1.underFloor === undefined && fr1.floor.rm === 75 && fr1.held.rm === 80,
    "a refusal under his price and over the Floor carries no underFloor, the Floor of 75 and his 80 beside it; one under the Floor itself carries it: "
      + J({ ask1: ask1 && [ask1.underFloor, ask1.floor, ask1.held], fr1: fr1 && [fr1.underFloor, fr1.floor, fr1.held] }));

  /* 4. SALT ADMIN'S SALE READING AND LEDGER-AMEND */
  const read = (party, total) => (MI.makerTradeReading({ direction: "sale", product: "salt", party, qty: 12.5, total, date: "2026-11-21" }, book).floor || {});
  const rA = read(PA, 750), rA5 = read(PA, 745), rS = read(SA, 750), rR = read(PA + "-R", 750);
  ok(rA.rm === 900 && rA.under === false && rA.warn === null && rA5.under === true && rA5.short === 5 && /^745 for the goods is 5 under their partner price of 750/.test(rA5.warn || "")
    && rS.under === true && rS.short === 150 && /under the Floor of 900/.test(rS.warn || "") && rR.under === true && /under the Floor of 900/.test(rR.warn || ""),
    "the sale reading shows the Floor, reads his 750 clean and his 745 under their partner price, and a stranger's and his -R account's 750 under the Floor: " + J([rA, rA5.warn, rS.warn, rR.warn]));
  const row = (rid, customer) => ({ rid, customer, product: "salt", date: "2026-11-21", qty: 12.5, total: 760, cash: 0, deliveredQty: 0 });
  const amBook = Object.assign({}, book, { sales: [row("s9001", PA), row("s9002", SA), row("s9003", PA + "-R")] });
  const amend = (rid, total) => MI.makerLedgerAmendment({ at: "2026-11-22T01:00:00.000Z", rid, kind: "Correction", date: "2026-11-22", fields: { total } }, amBook);
  const aA = amend("s9001", 750), aA5 = amend("s9001", 745), aS = amend("s9002", 750), aR = amend("s9003", 750);
  ok(!aA.error && aA.draft && !(aA.draft.flags || []).some((f) => /Floor|partner price/.test(f))
    && aA5.error === "745.00 is under their partner price of 750.00 at 12.5 unit, so it cannot be set"
    && aS.error === "750.00 is under the floor of 900.00 at 12.5 unit, so it cannot be set" && aR.error === aS.error,
    "a Correction of his own row to 750 is drafted with no floor flag, 745 is refused under their partner price, and a stranger's or his -R row's 750 under the floor: "
      + J([aA.error || "drafted", aA5.error, aS.error, aR.error]));
  /* Fable's reviews: a Correction is checked as the row will stand, on the account it will book to by the drafter's rule (an R2 with an associate
     on that associate's resale account, whoever the end buyer; an R2 cleared on its buyer, else the associate; anything else, an R3 included, on its
     buyer), whenever its units or its price change, or its account changes with a partner's own account on either side, against that account's figure */
  const R2 = (r) => Object.assign(r, { rev: "R2" });
  const mvBook = Object.assign({}, book, { sales: [row("s9001", PA), row("s9002", SA), R2(row("s9004", PB + "-R")), R2(row("s9005", PA + "-R")),
    Object.assign(row("s9006", PA), { total: 750 }), Object.assign(row("s9007", PA), { qty: 1, total: 85 }), R2(Object.assign(row("s9008", PA + "-R"), { qty: 1, total: 75 })),
    Object.assign(row("s9009", SA), { qty: 1, total: 77 }), Object.assign(row("s9010", SA), { total: 1140 }), R2(Object.assign(row("s9011", SA + "-R"), { qty: 1, total: 77, downstream: PA }))] });
  const move = (rid, fields) => MI.makerLedgerAmendment({ at: "2026-11-22T01:00:00.000Z", rid, kind: "Correction", date: "2026-11-22", fields }, mvBook);
  const said = (m) => m.error || (m.draft ? "drafted" : J(m));
  const U900 = (t) => t + ".00 is under the floor of 900.00 at 12.5 unit, so it cannot be set", U80 = (t) => t + ".00 is under their partner price of 80.00 at 1 unit, so it cannot be set";
  const mS = move("s9001", { party: SA }), mR = move("s9001", { party: PA + "-R" }), mS7 = move("s9001", { party: SA, total: 750 }), mB = move("s9001", { party: PB });
  const mT = move("s9002", { party: SB });
  ok(mS.error === U900(760) && mR.error === mS.error && mS7.error === U900(750) && !mB.error && !!mB.draft && !mT.error && !!mT.draft,
    "his 760 row moved to a stranger or to his -R account, alone or at 750, is refused under the Floor; moved to another partner it is held to that partner's price and drafted; a stranger's row moves as before: "
      + J([mS, mR, mS7, mB, mT].map(said)));
  const r2B = move("s9004", { party: PA, total: 750 }), r2A = move("s9005", { party: PA, total: 750 }), r2On = move("s9001", { stream: "R2", assoc: PA });
  ok(r2B.error === U900(750) && r2A.error === U900(750) && r2On.error === U900(760),
    "an R2 row stays on the associate's resale account whoever its end buyer is: one on another associate's account or his own, named for him at 750, is under the Floor; his own row made his R2 books to his -R account and is under the Floor there: "
      + J([r2B, r2A, r2On].map(said)));
  const r3 = move("s9006", { stream: "R3", assoc: PB }), r3a = move("s9007", { stream: "R3", assoc: PB, total: 77 }), t77 = move("s9007", { total: 77 });
  const cleared = move("s9008", { stream: null, assoc: null }), onto = move("s9009", { party: PA });
  ok(!r3.error && !!r3.draft && r3a.error === U80(77) && t77.error === U80(77) && cleared.error === U80(75) && onto.error === U80(77),
    "an R3 leaves the row on his account, so a referrer named on his 750 row is drafted and 77 for 1 unit is under their partner price of 80 as it is alone; his R2 cleared lands on his own account, under his price at 75; a stranger's 77 moved onto him is under it: "
      + J([r3, r3a, t77, cleared, onto].map(said)));
  /* Fable's re-check: an R2 with an end buyer, cleared, lands on that buyer, here him, whose price holds it */
  const toBuyer = move("s9011", { stream: null, assoc: null });
  ok(toBuyer.error === U80(77), "a stranger's R2 whose end buyer is him, cleared, lands on his own account and 77 for 1 unit is under their partner price: " + said(toBuyer));

  /* 5. THE DESK'S boundaryScan, on the frozen master: four open sales of 12.5 units, each costing 700 (56 a unit) */
  {
    const { openMaster } = await import("../tools/payload.mjs");
    const { w } = await openMaster(process.env.SALT_MASTER || undefined);
    const rd = (e) => JSON.parse(String(w.eval("JSON.stringify(" + e + ")")));
    /* and four Pending orders of 12.5 (Fable's review): his own at his price, his own 5 under it, his -R resale and a stranger at his price */
    const scan = rd(`(function(){
      roster.push('CP9-ZED','CP9-ZED-R','CP8-ZED','CS9-ZED');partners.push('CP9-ZED','CP8-ZED');associates.push('CP9-ZED','CP8-ZED');
      setProd('salt');recompute();
      const pc=cardQuote('CP9-ZED',12.5);
      const row=(rid,c,total)=>({rid:rid,customer:c,date:'2026-10-14',qty:12.5,total:total,cost:700,cash:0,deliveredQty:12.5,deliveredOn:'2026-10-14'});
      const pend=(rid,c,total)=>({rid:rid,customer:c,date:'2026-10-15',qty:12.5,total:total,cash:0,deliveredQty:0});
      sales.push(row('s99901','CP9-ZED',750),row('s99902','CP8-ZED',650),row('s99903','CP9-ZED-R',750),row('s99904','CS9-ZED',750),
        pend('s99905','CP9-ZED',pc),pend('s99906','CP8-ZED',pc-5),pend('s99907','CP9-ZED-R',pc),pend('s99908','CS9-ZED',pc));
      recompute();
      const all=boundaryScan();
      return {floor:floorTotal(12.5),pc:pc,rows:all.filter(function(x){return x.rule==='Margin floor'&&/^C[PS][89]-ZED/.test(x.who);}).map(function(x){return [x.who,x.sev];}),
        pend:all.filter(function(x){return /^Pending under/.test(x.rule)&&/^C[PS][89]-ZED/.test(x.who);}).map(function(x){return [x.who,x.rule,x.what];})};})()`);
    const sev = (who) => (scan.rows.find((x) => x[0] === who) || [null, null])[1];
    ok(scan.floor > 750 && !scan.rows.some((x) => x[0] === "CP9-ZED") && sev("CP8-ZED") === "breach" && sev("CP9-ZED-R") === "watch" && sev("CS9-ZED") === "watch",
      "boundaryScan: his own open sale under the Floor and over its own cost is no Margin floor row, under its own cost it is a breach, and his -R resale and a stranger's sale under the Floor are named: " + J(scan.rows));
    const pr = (who) => scan.pend.filter((x) => x[0] === who);
    ok(scan.pc > 0 && scan.pc < scan.floor - 0.5 && pr("CP9-ZED").length === 0 && pr("CP8-ZED").length === 1 && pr("CP8-ZED")[0][1] === "Pending under partner price"
      && /5 under their .*partner price$/.test(pr("CP8-ZED")[0][2]) && pr("CP9-ZED-R").length === 1 && pr("CP9-ZED-R")[0][1] === "Pending under floor"
      && pr("CS9-ZED").length === 1 && pr("CS9-ZED")[0][1] === "Pending under floor",
      "boundaryScan's Pending: his own order at his price (under the Floor) is not listed, 5 under it is named under their partner price, and his -R resale and a stranger at his price are under the Floor: " + J({ floor: scan.floor, pc: scan.pc, pend: scan.pend }));
  }

  /* 6. THROUGH BOTH WORKERS */
  let DatabaseSync = null;
  try { ({ DatabaseSync } = await import("node:sqlite")); } catch (e) { /* older runtime */ }
  if (!DatabaseSync) { if (skip) skip("node:sqlite is unavailable here, so the held figure was not driven through the Workers"); return; }
  const O = await import("../stmt/orders.js");
  const { deskPass, amendOrder, takeOffer } = await import("../src/orders.js");
  const PE = (await import("../engine/position.mjs")).default;
  const { orderBook } = await import("./orderbook-harness.mjs");
  const { Store } = await import("./maker-order-controls.mjs");
  const deskW = (await import("../src/worker.js")).default, stmtW = (await import("../stmt/worker.js")).default;
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync(join(REPO, "migrations")).filter((x) => /^\d+_.*\.sql$/.test(x)).sort()) db.exec(readFileSync(join(REPO, "migrations", f), "utf8"));
  const D1 = { prepare(sql) { const st = db.prepare(sql);
    const mk = (a) => ({ async run() { const r = st.run(...a); return { meta: { changes: Number(r.changes || 0) } }; },
      async first() { const r = st.get(...a); return r === undefined ? null : r; }, async all() { return { results: st.all(...a) }; } });
    const self = mk([]); self.bind = (...a) => mk(a); return self; } };
  const WHO = { PA: [PA, "cpab-cdef"], PB: [PB, "cpbb-cdef"], PC: [PC, "cpcb-cdef"], PD: [PD, "cpdb-cdef"], PQ: [PQ, "cpqb-cdef"], PR: [PR, "cprb-cdef"],
    SA: [SA, "csab-cdef"], SB: [SB, "csbb-cdef"], TC: [TC, "cstb-cdef"] };
  const setState = (k, doc) => db.prepare("INSERT OR REPLACE INTO state (key,doc) VALUES (?,?)").run(k, JSON.stringify(doc));
  let seq = 0;
  const seed = (collection, doc) => db.prepare("INSERT INTO entry (collection,seq,hash,doc) VALUES (?,?,?,?)").run(collection, seq++, "h" + seq, JSON.stringify(doc));
  seed("purchases", LOT);
  for (const [code] of Object.values(WHO)) seed("sales", { rid: "s8" + seq, customer: code, date: "2026-10-01", qty: 12.5, total: partners.includes(code) ? 750 : 1140, cash: partners.includes(code) ? 750 : 1140,
    deliveredQty: 12.5, deliveredOn: "2026-10-01", paidOn: "2026-10-01" });
  let open = { sales: [], state: { OPEN: { byKey: {}, position: {} } } };
  setState("roster", roster); setState("partners", partners); setState("associates", partners); setState("PRICING", PRICING); setState("OPEN", open.state.OPEN);
  db.prepare("INSERT INTO snapshot (one,v,stamped) VALUES (1,'v900',NULL)").run();
  const sent = [];
  const skv = new Store(), dkv = new Store();
  const KEY = "partner-held-maker-test-capability-01";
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
  const rid = () => ("partnerHeldTap" + (++n) + "0".repeat(20)).slice(0, 24);
  const place = async (who, qty, total, extra) => (await O.placeOrder(senv, WHO[who][1], Object.assign({ product: "salt", qty, mode: "collect", place: "", unit: total / qty, total, week: "", rid: rid() }, extra || {}))).order;
  const orderOf = async (id) => (await O.allOrders(senv, true)).find((x) => x.id === id);
  const drafts = () => db.prepare("SELECT id,status,row,flags,entry FROM draft ORDER BY id").all().map((d) => ({ ...d, row: JSON.parse(d.row || "{}"), flags: JSON.parse(d.flags || "[]"), entry: JSON.parse(d.entry || "{}") }));
  const draftOf = (id) => drafts().filter((d) => d.entry && d.entry.orderId === id).pop() || null;
  const preOf = (id, stage) => db.prepare("SELECT status FROM preapproval WHERE order_id=? AND stage=? ORDER BY at DESC").get(id, stage) || null;
  const floorish = (fs) => (fs || []).filter((f) => /Floor|partner price|loses money|One-off/.test(f));
  const WHY = "Agreed with him by phone";

  /* Accept: his order at 750 for 12.5 is not asked, drafts no mark and no flag, and his yes approves it */
  const a = await place("PA", 12.5, 750);
  const pv = await call("/orders/" + a.id + "/preview", { total: 750 });
  ok(pv.status === 200 && pv.j.row && pv.j.row.total === 750 && pv.j.row.oneOff === undefined && floorish(pv.j.flags).length === 0 && pv.j.floor && pv.j.floor.rm === 900,
    "Accept's preview of his order at 750 for 12.5 units is not asked, carries no mark and no floor flag, and still shows the Floor of 900: " + J({ st: pv.status, e: pv.j.error, row: pv.j.row, flags: pv.j.flags, floor: pv.j.floor }));
  /* Fable's review: the preview says what the goods are held to and whether they sit under it, which the Counter's one-tap agree and Salt Admin read */
  const a2 = await place("PA", 12.5, 745), pvL = await call("/orders/" + a2.id + "/preview", {});
  const s0 = await place("SB", 12.5, 1145), pvS0 = await call("/orders/" + s0.id + "/preview", {});
  ok(J(pv.j.held) === J({ rm: 750, mark: "partner", under: false }) && pvL.status === 200 && J(pvL.j.held) === J({ rm: 750, mark: "partner", under: true })
    && floorish(pvL.j.flags).some((f) => f.startsWith("745 for the goods is 5 under their partner price of 750:")) && J(pvS0.j.held) === J({ rm: 900, mark: null, under: false }),
    "his preview at 750 says it is held to his 750 and not under it; his order listed at 745 says it is under, flag 3 in his words; a stranger's says the Floor: "
      + J([pv.j.held, pvL.status, pvL.j.held, pvL.j.flags, pvS0.j.held]));
  const pv5 = await call("/orders/" + a.id + "/preview", { total: 745 }), pv5W = await call("/orders/" + a.id + "/preview", { total: 745, oneOff: WHY });
  ok(pv5.j.floor && pv5.j.floor.rm === 900 && J(pv5.j.held) === J({ rm: 750, mark: "partner", under: true }),
    "his ask at 745 carries the Floor itself, 900, and his 750 as held: " + J([pv5.j.floor, pv5.j.held]));
  ok(pv5.status === 409 && pv5.j.error === "5 under their partner price of 750 at 12.5 unit: a loss of 5 on this order. Give a reason and it stands as a one-off." && pv5.j.outside && pv5.j.outside.by === 5
    && pv5W.status === 200 && pv5W.j.row && pv5W.j.row.oneOff && pv5W.j.row.oneOff.by === 5 && (pv5W.j.flags || []).includes("One-off: 5 under their partner price, his reason: " + WHY + "."),
    "745 is asked by 5 in his words, and with a reason stands as a one-off whose flag names their partner price: " + J([pv5.status, pv5.j.error, pv5W.status, pv5W.j.flags]));
  const ac = await call("/orders/" + a.id + "/accept", { total: 750, delivery: 0, hash: pv.j.hash });
  const dA = draftOf(a.id);
  ok(ac.status === 200 && ac.j.approved === true && dA && dA.status === "approved" && dA.row.total === 750 && dA.row.oneOff === undefined && floorish(dA.flags).length === 0
    && (await orderOf(a.id)).status === "acknowledged",
    "his Accept at 750 is one tap: the row is drafted unmarked with no floor flag, his yes approves it and the order is agreed: " + J({ st: ac.status, e: ac.j.error, d: dA && [dA.status, dA.row.total, dA.flags] }));
  const s = await place("SA", 12.5, 1140);
  const pvS = await call("/orders/" + s.id + "/preview", { total: 750 });
  ok(pvS.status === 409 && pvS.j.error === "150 under the Floor of 900 at 12.5 unit: a loss of 150 on this order. Give a reason and it stands as a one-off." && pvS.j.underFloor === true,
    "a stranger's order typed at 750 for 12.5 is still asked by 150 under the Floor: " + J([pvS.status, pvS.j.error]));
  /* his order for a friend books to his -R account and keeps the Floor (D6) */
  const fo = await place("PA", 12.5, 1140, { forFriend: true }), pvF = await call("/orders/" + fo.id + "/preview", { total: 750 });
  ok(fo.forFriend === true && pvF.status === 409 && pvF.j.error === "150 under the Floor of 900 at 12.5 unit: a loss of 150 on this order. Give a reason and it stands as a one-off." && pvF.j.held === undefined,
    "his order for a friend typed at 750 for 12.5 is asked by 150 under the Floor, his -R account's: " + J([fo.forFriend, pvF.status, pvF.j.error]));

  /* restateTap: an agreed order of his amended to 750 is filed unasked; 745 is asked first, by 5 in his words; a stranger's to 750 by 150 */
  const agreed = async (who, r) => {
    seed("sales", r); open = DR.withPending(open, r); setState("OPEN", open.state.OPEN);
    const o = await place(who, r.qty, r.total);
    await O.deskMove(senv, WHO[who][1], o.id, { status: "acknowledged", mode: "collect" });
    await O.deskMove(senv, WHO[who][1], o.id, { mark: { ledgerKey: PE.ovKey(r), ack: "2026-11-05T01:00:00.000Z" } });
    return o;
  };
  const b = await agreed("PB", { rid: "s9101", customer: PB, date: "2026-11-05", qty: 12.5, total: 760, cash: 0 });
  const rs5 = await call("/orders/" + b.id + "/restate", { total: 745 });
  const asked5 = !preOf(b.id, "amend");
  const rs = await call("/orders/" + b.id + "/restate", { total: 750 });
  await deskPass(denv, new Date());
  const dB = draftOf(b.id);
  ok(rs5.status === 409 && rs5.j.error === "5 under their partner price of 750 at 12.5 unit: a loss of 5 on this order. Give a reason and it stands as a one-off." && asked5
    && rs.status === 200 && dB && dB.entry.payload.fields && dB.entry.payload.fields.total === 750 && !("oneOff" in dB.entry.payload) && floorish(dB.flags).length === 0,
    "his agreed order amended to 745 is asked by 5 in his words and nothing is filed; to 750 it is filed unasked, unmarked and with no floor flag: "
      + J({ r5: [rs5.status, rs5.j.error], r: [rs.status, rs.j.error], d: dB && [dB.entry.payload.fields, dB.flags] }));
  const pd = await agreed("PD", { rid: "s9103", customer: PD, date: "2026-11-05", qty: 12.5, total: 760, cash: 0 });
  const rsW = await call("/orders/" + pd.id + "/restate", { total: 745, oneOff: WHY });
  await deskPass(denv, new Date());
  const dD = draftOf(pd.id);
  ok(rsW.status === 200 && dD && dD.entry.payload.oneOff && dD.entry.payload.oneOff.side === "under" && dD.entry.payload.oneOff.by === 5
    && dD.flags.includes("One-off: 5 under their partner price, his reason: " + WHY + "."),
    "with a reason his amendment to 745 is filed as a one-off 5 under their partner price, and the Correction's card says so: " + J({ st: rsW.status, e: rsW.j.error, mark: dD && dD.entry.payload.oneOff, flags: dD && dD.flags }));
  const sb = await agreed("SB", { rid: "s9102", customer: SB, date: "2026-11-05", qty: 12.5, total: 1140, cash: 0 });
  const rsS = await call("/orders/" + sb.id + "/restate", { total: 750 });
  ok(rsS.status === 409 && rsS.j.error === "150 under the Floor of 900 at 12.5 unit: a loss of 150 on this order. Give a reason and it stands as a one-off." && !preOf(sb.id, "amend"),
    "a stranger's agreed order amended to 750 is asked by 150 under the Floor: " + J([rsS.status, rsS.j.error]));

  /* the Counter's own amendment: his placed order changed to 12.5 units takes his card, 750, under the -100% post (855) and the Floor, and is relayed */
  const c = await place("PC", 6.25, 445);
  const before = sent.length;
  const am = await amendOrder(denv, c.id, { u: WHO.PC[1], product: "salt", qty: 12.5, mode: "collect", rid: rid() });
  const relayed = sent.slice(before).filter((x) => x.includes("/" + c.id + "/replace"));
  ok(am.code !== "amendPrices" && relayed.length === 1 && /"total":750\b/.test(relayed[0]),
    "his own amendment on the Counter to 12.5 units is priced at his card, 750, held to that and not the -100% post, and relayed to the site: " + J({ code: am.code, e: am.error, relayed: relayed.length }));
  /* Fable's review: the amendment is read as it will stand, so one that makes it an order for a friend keeps the Floor and his card is refused there */
  const c2 = await place("PC", 6.25, 450);
  const before2 = sent.length;
  const am2 = await amendOrder(denv, c2.id, { u: WHO.PC[1], product: "salt", qty: 12.5, mode: "collect", forFriend: true, rid: rid() });
  ok(am2.code === "amendPrices" && sent.slice(before2).filter((x) => x.includes("/" + c2.id + "/replace")).length === 0,
    "his amendment on the Counter that makes it an order for a friend is read on his -R account, so his card of 750 is under its Floor and nothing is relayed: " + J({ code: am2.code, e: am2.error }));

  /* a tier customer's own price at 12.5 sits under the -100% post (855), and is never refused them: their own change of
     size is relayed at it, while the post still stands for a customer on the band */
  const cT = await place("TC", 6.25, 450), beforeT = sent.length, amT = await amendOrder(denv, cT.id, { u: WHO.TC[1], product: "salt", qty: 12.5, mode: "collect", rid: rid() });
  const relT = sent.slice(beforeT).filter((x) => x.includes("/" + cT.id + "/replace"));
  ok(cards[TC][3][1] === 755 && amT.code !== "amendPrices" && relT.length === 1 && /"total":755\b/.test(relT[0]) && DR.leastFor(book, "salt", 12.5, TC) === 755 && DR.leastFor(book, "salt", 12.5, SA) === 855 && DR.leastFor(book, "salt", 12.5) === 855,
    "a customer on the lowest tier changes their own order to 12.5 units at their own 755, under the -100% post of 855, and it is relayed: " + J({ card: cards[TC], code: amT.code, e: amT.error, relayed: relT.length, least: DR.leastFor(book, "salt", 12.5, TC) }));

  /* restateTap reads the row's own account: a row of his on his -R account is held to the Floor; a friend's order whose row is not on the book yet reads the order's */
  const bR = await agreed("PB", { rid: "s9104", customer: PB + "-R", date: "2026-11-06", qty: 12.5, total: 1140, cash: 0 });
  const rsR = await call("/orders/" + bR.id + "/restate", { total: 750 });
  const fr = await place("PD", 12.5, 1135, { forFriend: true });
  await O.deskMove(senv, WHO.PD[1], fr.id, { status: "acknowledged", mode: "collect" });
  await O.deskMove(senv, WHO.PD[1], fr.id, { mark: { ledgerKey: PE.ovKey({ customer: PD + "-R", date: "2026-11-07", qty: 12.5, total: 1135, product: "salt" }), ack: "2026-11-07T01:00:00.000Z" } });
  const rsF = await call("/orders/" + fr.id + "/restate", { total: 750 });
  const S150 = "150 under the Floor of 900 at 12.5 unit: a loss of 150 on this order. Give a reason and it stands as a one-off.";
  ok(rsR.status === 409 && rsR.j.error === S150 && !preOf(bR.id, "amend") && rsF.status === 409 && rsF.j.error === S150 && !preOf(fr.id, "amend"),
    "his order whose row stands on his -R account, and his order for a friend with no row on the book yet, amended to 750 are asked by 150 under the Floor: " + J([rsR.status, rsR.j.error, rsF.status, rsF.j.error]));

  /* an offer he made at his price, taken after a costlier lot moved it (Fable's review): the unasked road holds the take to his price, in his words, the
     Floor itself beside it; where the -100% post sits under his price it holds the take to that, which is the Floor's, never his */
  const offerTaken = async (who, c, sup, rm = 750, first = PRICING) => {
    setState("PRICING", first);
    const o = await place(who, 12.5, 700), pvO = await call("/orders/" + o.id + "/preview", { total: rm });
    const of = await call("/orders/" + o.id + "/offer", { total: rm, delivery: 0, hash: pvO.j.offerHash, rid: rid() });
    setState("PRICING", pricingAt(c, sup));
    const tk = await O.customerMove(senv, WHO[who][1], o.id, "take", { rid: rid() });
    const r = await takeOffer(denv, o.id);
    setState("PRICING", PRICING);
    return { offered: of.status, took: tk && tk.error ? tk.error : "taken", status: r.status, ok: r.ok === true, error: r.error, floor: r.floor, held: r.held };
  };
  const tE = await offerTaken("PQ", 62, 800), tF = await offerTaken("PR", 64, 725);
  ok(tE.offered === 200 && tE.status === 409 && tE.error === "750 is under their partner price of 775 at 12.5 unit, so it cannot be set" && tE.floor && tE.floor.rm === 930
    && J(tE.held) === J({ rm: 775, mark: "partner", under: true }),
    "taken once a lot at 62 a unit puts his price at 775, his offer at 750 is refused in his words, with the Floor (930) beside his figure: " + J(tE));
  ok(tF.offered === 200 && tF.status === 409 && tF.error === "750 is under the floor of 775 at 12.5 unit, so it cannot be set" && tF.floor && tF.floor.rm === 775 && tF.held === undefined,
    "taken once his price is 800 and the -100% post 775, it is held to the post, in the Floor's words and with no held figure: " + J(tF));

  /* and an offer at a tier customer's own price, over the Floor when he made it (a lot at 45 a unit), is held to their price when they
     take it on a lot at 60, whose Floor and -100% post stand over it */
  const tT = await offerTaken("TC", 60, 800, 755, pricingAt(45, 700));
  ok(tT.offered === 200 && tT.ok && !tT.error && !tE.ok, "an offer to a customer on the lowest tier at their own 755, taken, is not refused under the -100% post of 855: " + J(tT));

  /* Fable's whole-diff review: HIS ORDER FOR A FRIEND NEVER BOOKS UNDER THE FLOOR UNASKED. At the live supplier's price, 700 for 12.5,
     the -100% post is 750, his price 750 and the Floor 900; one sealed list serves his own orders and his orders for a friend */
  setState("PRICING", pricingAt(60, 700));
  /* placed at his list with no figure typed: read as typed, so asked once in the Floor's words; with his reason it stands marked and his yes approves it */
  const fl1 = await place("PA", 12.5, 750, { forFriend: true });
  const pvF1 = await call("/orders/" + fl1.id + "/preview", {}), pvF1W = await call("/orders/" + fl1.id + "/preview", { oneOff: WHY });
  const acF1 = await call("/orders/" + fl1.id + "/accept", { delivery: 0, hash: pvF1W.j.hash, oneOff: WHY });
  const dF1 = draftOf(fl1.id), mF1 = dF1 && dF1.row.oneOff;
  ok(pvF1.status === 409 && pvF1.j.error === S150 && pvF1W.status === 200 && pvF1W.j.row && pvF1W.j.row.oneOff && pvF1W.j.row.oneOff.by === 150
    && (pvF1W.j.flags || []).includes("One-off: 150 under the Floor, his reason: " + WHY + ".") && acF1.status === 200 && acF1.j.approved === true
    && dF1 && dF1.status === "approved" && dF1.row.customer === PA + "-R" && dF1.row.total === 750 && !!mF1 && mF1.side === "under" && mF1.by === 150 && mF1.why === WHY,
    "his order for a friend placed at his list of 750 for 12.5, no figure typed, is asked by 150 under the Floor; with his reason his yes approves it on his -R account, marked: "
      + J({ pv: [pvF1.status, pvF1.j.error], pvW: [pvF1W.status, pvF1W.j.row && pvF1W.j.row.oneOff], ac: [acF1.status, acF1.j.error, acF1.j.approved], d: dF1 && [dF1.status, dF1.row.customer, dF1.row.total, mF1] }));
  /* placed at 2 units at his list (160, over the Floor of 145 there) and made 10 with no figure: the card refilled at the new size, 645 under
     a Floor of 720, is read as typed, asked in the Floor's words, and his offer for their yes goes with his reason, which the row they take carries */
  const fl2 = await place("PA", 2, 160, { forFriend: true });
  const pvF2 = await call("/orders/" + fl2.id + "/preview", { qty: 10 }), pvF2W = await call("/orders/" + fl2.id + "/preview", { qty: 10, oneOff: WHY });
  const ofF2 = await call("/orders/" + fl2.id + "/offer", { qty: 10, delivery: 0, hash: pvF2W.j.offerHash, oneOff: WHY, rid: rid() });
  await O.customerMove(senv, WHO.PA[1], fl2.id, "take", { rid: rid() });
  const tkF2 = await takeOffer(denv, fl2.id), dF2 = draftOf(fl2.id), mF2 = dF2 && dF2.row.oneOff;
  ok(pvF2.status === 409 && pvF2.j.error === "75 under the Floor of 720 at 10 unit: a loss of 75 on this order. Give a reason and it stands as a one-off." && pvF2W.status === 200
    && pvF2W.j.needsYes === true && pvF2W.j.row && pvF2W.j.row.total === 645 && pvF2W.j.row.oneOff && pvF2W.j.row.oneOff.by === 75 && ofF2.status === 200 && tkF2.approved === true
    && dF2 && dF2.row.customer === PA + "-R" && dF2.row.qty === 10 && dF2.row.total === 645 && !!mF2 && mF2.by === 75 && mF2.why === WHY,
    "his order for a friend made 10 units with no figure takes his card refilled at 645, asked by 75 under the Floor of 720; his offer with his reason, once taken, books it marked: "
      + J({ pv: [pvF2.status, pvF2.j.error], pvW: [pvF2W.status, pvF2W.j.error, pvF2W.j.row && pvF2W.j.row.total], of: [ofF2.status, ofF2.j.error], tk: [tkF2.status, tkF2.error, tkF2.approved], d: dF2 && [dF2.row.qty, dF2.row.total, mF2] }));
  /* the Counter's own amendment: his order made 12.5 units is relayed at his card, 750, held to his price; made one for a friend it is held to the
     Floor itself, not the -100% post of 750, so nothing is relayed */
  const c3 = await place("PC", 6.25, 445), c3F = await place("PC", 6.25, 445);
  const before3 = sent.length;
  const am3 = await amendOrder(denv, c3.id, { u: WHO.PC[1], product: "salt", qty: 12.5, mode: "collect", rid: rid() });
  const am3F = await amendOrder(denv, c3F.id, { u: WHO.PC[1], product: "salt", qty: 12.5, mode: "collect", forFriend: true, rid: rid() });
  const rel3 = sent.slice(before3);
  ok(am3.code !== "amendPrices" && rel3.filter((x) => x.includes("/" + c3.id + "/replace") && /"total":750\b/.test(x)).length === 1
    && am3F.code === "amendPrices" && rel3.filter((x) => x.includes("/" + c3F.id + "/replace")).length === 0,
    "at the live supplier's price his own amendment to 12.5 units is relayed at his card of 750, and one that makes it an order for a friend is held to the Floor of 900, so nothing is relayed: "
      + J({ own: [am3.code, am3.error], friend: [am3F.code, am3F.error], relayed: rel3.length }));
  setState("PRICING", PRICING);
}
