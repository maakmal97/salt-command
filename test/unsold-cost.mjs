/* test/unsold-cost.mjs: SALT'S FLOOR STANDS ON THE HIGHER SIDE OF ITS UNSOLD LOTS (not the latest lot, not the average of
 * the lots), AND NOTHING ELSE DOES. Each check red under its own mutation
 * (test/unsold-cost.mutations.json):
 *   U1  the engine's unsoldCogs on salt's lots written out here: 56 off the 1.5 units left of the 56 lot, not the latest lot's
 *       36 nor the average 37.13
 *   U2  the edges: the oldest leaves first; a lot at the average counts; lots at one price are all counted; freight is in the rate; a lot part
 *       landed is rated over the units it was ordered for; a lot he was given, a pending and a cancelled lot never count; nothing unsold is null
 *   U3  the book: salt's Floor is that cost and COGS stays the latest lot's; with the shelf empty the Floor is the latest lot's too; the units are the
 *       shelf's as counted; another book on the same lots keeps the latest lot
 *   U4  no price moves: every step and every size, at a Median of 80 to 130, on today's lots and with a small lot at 90 on the shelf: the grids,
 *       the partner's price, the Ceiling and COGS read the same with the rule off, while the Floor moves
 *   U5  the page against the module, and the words on Pricing
 *   U6  the drafter's flag under the Floor says both costs
 *   U7  Salt Admin's reading of a sale as he keys it says the same
 *   U8  a price is held over the Floor without the unsold lots (floorFor's `priced`), and a refusal under the Floor names the lots
 * Invented codes; the lots' figures are the book's own. */
import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FROZEN_BOOK, FROZEN_MASTER } from "./frozen.mjs";
import { syncText } from "../tools/booksync.mjs";
import { openMaster } from "../tools/payload.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const J = (x) => JSON.stringify(x);
const NOW = Date.parse("2026-12-22T04:00:00Z");
const lot = (rid, date, qty, total, more) => Object.assign({ rid, date, receivedOn: date, qty, receivedQty: qty, total, cash: total, status: "paid", handover: "collected", supplier: "SUP" }, more || {});
const HIGH = lot("p103", "2026-12-19", 12.5, 700), LOW1 = lot("p105", "2026-12-19", 12.5, 450), LOW2 = lot("p108", "2026-12-21", 12.5, 450);

export async function run({ ok }) {
  const PE = (await import("../engine/position.mjs")).default, PX = (await import("../engine/pricing.mjs")).default, S = (await import("../engine/snapshot.mjs")).default;
  const RULES = (await import("../engine/rules.mjs")).default;
  const { inputsFromBook } = await import("../engine/book-inputs.mjs");
  const { makerTradeReading, makerLedgerAmendment } = await import("../src/maker-inputs.js");
  const { floorFor, heldFor } = await import("../engine/held.mjs"), { bandRefusal } = await import("../engine/oneoff.mjs");
  const { cogsFor, flagsFor } = await import("../src/drafter.js");
  const say = (x) => x && [x.rate, x.units, x.lots.map((l) => [l.rid, l.units, l.rate])];

  /* U1 */
  const u1 = PE.unsoldCogs([HIGH, LOW1, LOW2], 26.5);
  ok(J(say(u1)) === J([56, 1.5, [["p103", 1.5, 56]]]) && u1.mean === 37.1321 && PE.latestCogs([HIGH, LOW1, LOW2]).rate === 36,
    "U1: 26.5 units unsold, 1.5 of them at 56 and 25 at 36, cost 56: the lots over their average of 37.13, not the latest lot's 36: " + J([say(u1), u1 && u1.mean]));

  /* U2 */
  const old = lot("p1", "2026-12-01", 10, 600), mid = lot("p2", "2026-12-05", 10, 500), low = lot("p3", "2026-12-09", 10, 400);
  const e = {
    fifo: say(PE.unsoldCogs([old, mid, low], 20)),                                              /* p1 has left: 50 and 40, average 45, so p2 alone */
    atMean: say(PE.unsoldCogs([old, mid, low], 30)),                                            /* 60, 50, 40: average 50, and the lot at it counts */
    same: say(PE.unsoldCogs([lot("a", "2026-12-01", 5, 250), lot("b", "2026-12-02", 5, 250)], 8)),
    freight: say(PE.unsoldCogs([lot("a", "2026-12-01", 10, 500, { freight: 50 }), lot("b", "2026-12-02", 10, 520)], 20)),
    part: say(PE.unsoldCogs([lot("a", "2026-12-01", 10, 500), lot("b", "2026-12-02", 10, 520, { receivedQty: 4 })], 14)),
    given: say(PE.unsoldCogs([lot("a", "2026-12-01", 10, 500), lot("g", "2026-12-02", 5, 0)], 15)),
    pending: say(PE.unsoldCogs([lot("a", "2026-12-01", 10, 500), lot("w", "2026-12-02", 5, 400, { receivedQty: 0, receivedOn: null, pending: true, handover: null, status: "unpaid" }), lot("x", "2026-12-03", 5, 450, { cancelled: true })], 10)),
    none: PE.unsoldCogs([old, mid, low], 0), empty: PE.unsoldCogs([], 5), givenAlone: PE.unsoldCogs([lot("g", "2026-12-02", 5, 0)], 5)
  };
  ok(J(e.fifo) === J([50, 10, [["p2", 10, 50]]]), "U2: the oldest lot leaves first, so with 20 left of three lots of 10 the 60 lot, sold out, sets nothing: " + J(e.fifo));
  ok(J(e.atMean) === J([55, 20, [["p1", 10, 60], ["p2", 10, 50]]]), "U2: a lot at the average itself counts, the highest first: " + J(e.atMean));
  ok(J(e.same) === J([50, 8, [["a", 3, 50], ["b", 5, 50]]]), "U2: lots at one price are all counted: " + J(e.same));
  ok(J(e.freight) === J([55, 10, [["a", 10, 55]]]), "U2: a lot's trip is in its rate, so 500 and 50 of freight is over 520: " + J(e.freight));
  ok(J(e.part) === J([52, 4, [["b", 4, 52]]]), "U2: a lot of 10 with 4 landed costs 52 a unit, its bill over the 10 ordered, never 130: " + J(e.part));
  ok(J(e.given) === J([50, 10, [["a", 10, 50]]]) && J(e.pending) === J([50, 10, [["a", 10, 50]]]), "U2: a lot he was given, one not landed and one cancelled never count: " + J([e.given, e.pending]));
  ok(e.none === null && e.empty === null && e.givenAlone === null, "U2: nothing unsold, or only a gift, is no answer: " + J([e.none, e.empty, e.givenAlone]));

  /* U3: a book of these lots, 11 units sold off the first */
  const sale = (rid, qty, total) => ({ rid, date: "2026-12-20", customer: "CZ9-DA", qty, total, cash: total, cost: 56 * qty, deliveredQty: qty, deliveredOn: "2026-12-20", handover: "collected" });
  const bookOf = (sold, p) => ({ sales: [Object.assign(sale("s1", sold, sold * 100), p === "salt" ? {} : { product: p })], purchases: [HIGH, LOW1, LOW2].map((x) => Object.assign({}, x, p === "salt" ? {} : { product: p })),
    PROD_OPENING: { salt: { qty: 0, costPerKg: 56 }, [p]: { qty: 0, costPerKg: 56 } }, STATED_STOCK: null, COUNTS: [], selfUseLog: [], QUOTES: {}, COST_RULE: { [p]: { kind: "latestCogs" } }, customerRefunds: [], roster: ["CZ9-DA"],
    partners: [], TIER_OF: {}, PROD_ORDER: [p], loans: [], MARKET: {} });
  const figs = (book, p, rules) => S.pricing(inputsFromBook(book), rules || RULES, new Date(NOW), null)[p];
  const read = (book, p) => { const f = figs(book, p), K = PX.costStack(f.inputs.cost); return { repl: f.replCost, cogs: K.effEx, on: K.floorCost ? [K.floorCost.rate, K.floorCost.units] : null, one: PX.costTotal(1, K, f.inputs.policy), floor: PX.floorTotal(1, K, f.inputs.policy) }; };
  const b1 = read(bookOf(11, "salt"), "salt"), gone = read(bookOf(37.5, "salt"), "salt"), other = read(bookOf(11, "candy"), "candy");
  ok(J(RULES.RULES.unsoldFloor) === J({ salt: true }) && J(b1) === J({ repl: 36, cogs: 36, on: [56, 1.5], one: 36, floor: 60 }),
    "U3: on the book COGS and the order's cost stay 36, the latest lot's, and salt's Floor for 1 unit is 60, its 56 up to the next 5, where the latest lot gave 40: " + J(b1));
  ok(J(gone) === J({ repl: 36, cogs: 36, on: null, one: 36, floor: 40 }), "U3: with the shelf empty the Floor is the latest lot's, 40: " + J(gone));
  ok(J(other) === J({ repl: 36, cogs: 36, on: null, one: 36, floor: 40 }), "U3: a book the rule does not name keeps its latest lot on the same lots: " + J(other));
  const lost = bookOf(11, "salt"); lost.COUNTS = [{ date: "2026-12-22", physical: 24, product: "salt" }]; lost.STATED_STOCK = 24;
  const nr = read(lost, "salt");
  ok(J(nr.on) === J([36, 24]), "U3: the units are the shelf's as counted: a count of 24 leaves none of the 56 lot, and the Floor stands on the 36 lots: " + J(nr));

  /* U5: the page */
  const tmp = join(REPO, "test", "tmp", "unsold-cost-" + process.pid + "-" + Date.now());
  mkdirSync(tmp, { recursive: true });
  try {
    const frozen = JSON.parse(readFileSync(FROZEN_BOOK, "utf8"));
    const book = Object.assign({}, frozen, { purchases: frozen.purchases.concat([HIGH, LOW1, LOW2]), COUNTS: frozen.COUNTS.concat([{ date: "2026-12-22", physical: 26.5, product: "salt" }]), STATED_STOCK: 26.5 });
    const file = join(tmp, "salt_command.html");
    writeFileSync(file, syncText(readFileSync(process.env.SALT_MASTER || FROZEN_MASTER, "utf8"), book));
    const { w } = await openMaster(file, { before: (win) => { win.Date.now = () => NOW; } });
    const page = JSON.parse(String(w.eval("(function(){PROD='salt';recompute();var c=pxCost();return JSON.stringify({cogs:c.effEx,rate:c.floorEx,on:c.floorCost,repl:replCost(),stock:currentStock,floors:[0.5,1,2.5,12.5].map(function(q){return floorTotal(q);}),pricing:tabPricing()});})()")));
    const mod = figs(book, "salt"), mk = PX.costStack(mod.inputs.cost), P = mod.inputs.policy;
    ok(page.stock === 26.5 && page.cogs === 36 && page.repl === 36 && page.on && page.on.rate === 56 && page.on.units === 1.5 && page.rate === mk.floorEx && J(page.on) === J(mk.floorCost) && J(page.floors) === J([0.5, 1, 2.5, 12.5].map((q) => PX.floorTotal(q, mk, P))),
      "U5: with 26.5 units counted the page and the module both keep COGS at 36 and stand salt's Floor on 56: " + J([page, mk.floorEx].map((x) => x.pricing ? Object.assign({}, x, { pricing: 0 }) : x)));

    /* U4: the rule off against the rule on, over the frozen book, whose Median, steps and partner price are salt's own */
    const off = figs(book, "salt", Object.assign({}, RULES, { RULES: Object.assign({}, RULES.RULES, { unsoldFloor: {} }) })), ko = PX.costStack(off.inputs.cost);
    const steps = [-1, -0.8, -0.55, -0.3, -0.1, 0, 0.3, 0.6, 1, "partner", "rm90", "rm100", "rm110", "rm120", "rm130", "rm140", "rm150"], sizes = [0.5, 1, 1.5, 2.5, 5, 6.25, 12.5, 25];
    /* the same book with a small lot at 90 a unit on the shelf, where the Floor passes the Median itself: only what he is refused under may move */
    const steep = structuredClone(mod.inputs.cost); steep.unsold = { rate: 90, units: 2.5, mean: 40, lots: [{ rid: "p110", date: "2026-12-22", units: 2.5, rate: 90 }] };
    const ks = PX.costStack(steep), moved = [], base = P.dynamic && P.dynamic.f, one = P.dynamic && P.dynamic.one; let n = 0, told = 0;
    for (const m of [80, 95, 110, 120, 130]) {
      const pol = (I) => { const p = structuredClone(I.policy); if (p.dynamic) p.dynamic.f = base * m / one; return p; }, pn = pol(mod.inputs), pf = pol(off.inputs);
      for (const k of steps) for (const q of sizes) {
        const was = PX.quoteAt(q, ko, pf, k), on = [PX.quoteAt(q, mk, pn, k), PX.quoteAt(q, ks, pn, k)]; n++;
        if (typeof was === "number" && was > 0) told++;
        if (on.some((x) => x !== was)) moved.push([m, k, q, was, on]);
      }
      const g = (K, p) => J([-0.8, 0, 0.6, "partner", "loyal"].map((k) => PX.quoteGrid(K, p, k)));
      if (g(ks, pn) !== g(ko, pf) || !/"p":\[/.test(g(ko, pf))) moved.push([m, "grid"]);
      const walk = (K, p) => J([0, 0.6].map((k) => PX.driftAt(2.5, K, p, k)).map((x) => [x.p, x.set, x.ceiling, x.low]));
      if (walk(ks, pn) !== walk(ko, pf)) moved.push([m, "walk", walk(ks, pn), walk(ko, pf)]);
    }
    const flat = (K) => J([K.effEx, K.landed, K.repl, K.latest]);
    ok(base > 0 && one > 0 && n === told && !moved.length && flat(mk) === flat(ko) && mod.replCost === off.replCost && ko.floorCost === undefined && ko.priceEx === undefined
      && PX.floorTotal(12.5, mk, P) > PX.floorTotal(12.5, ko, P) && PX.floorTotal(1, ks, P) > 100 && [1, 2.5, 12.5].every((q) => PX.priceFloor(q, ks, P) === PX.floorTotal(q, ko, P)),
      "U4: " + n + " prices at five Medians, their grids, the Median, the Ceiling and COGS read the same with the rule off, at 56 and at a lot of 90, and only the Floor moves: " + J([n, told, moved.length, moved.slice(0, 5), flat(mk), flat(ko), PX.floorTotal(1, ks, P), PX.priceFloor(1, ks, P)]));
    ok(PX.floorOn(mk) === "56 a unit (the 1.5 units unsold at the higher cost)" && PX.floorOn(PX.costStack(Object.assign({}, mod.inputs.cost, { unsold: { rate: 36, units: 24, mean: 36, lots: [] } }))) === "36 a unit (the 24 units unsold)" && PX.floorOn(ko) === "COGS",
      "U4: the words name a higher cost only where there is one: " + J([PX.floorOn(mk), PX.floorOn(ko)]));

    /* U8: a friend's price is a price: held to the Median, never lifted by the unsold lots; and a refusal under the Floor claims no loss it does not know */
    const fbook = (cost) => ({ pricing: { byProduct: { salt: Object.assign({}, mod, { partners: ["CZ9-DA"], inputs: Object.assign({}, mod.inputs, { cost }) }) } }, state: { partners: ["CZ9-DA"], roster: ["CZ9-DA"], REWARD: { stated: { salt: { partner: { since: "2026-01-01", friend: "2026-01-01" } } } } } });
    const fl = floorFor(fbook(steep), "salt", 1), plainFl = floorFor(fbook(off.inputs.cost), "salt", 1);
    const high = Object.assign({}, steep, { unsold: Object.assign({}, steep.unsold, { rate: 150 }) }), fr = heldFor(fbook(high), "salt", 1, "CZ9-DA-R", "2026-12-22"), frPlain = heldFor(fbook(off.inputs.cost), "salt", 1, "CZ9-DA-R", "2026-12-22");
    ok(fr.held === "friend" && frPlain.held === "friend" && fr.floor === frPlain.floor && fr.floor === PX.friendAt(fbook(high).pricing, "salt", 1) && fr.trueFloor > fr.floor,
      "U8: a friend's price is the Median at its size whatever the unsold lots cost: " + J([fr.floor, frPlain.floor, fr.trueFloor, frPlain.trueFloor]));
    /* and a sale already made is put right against the Floor without the unsold lots, while the same figure typed today is under the Floor */
    const made = Object.assign(fbook(steep), { version: "v1", purchases: book.purchases, draftLots: [], sales: [{ rid: "s9001", customer: "CZ8-DA", product: "salt", date: "2026-12-20", qty: 1, total: 120, cash: 0, deliveredQty: 0 }] });
    made.state = Object.assign({}, made.state, { roster: ["CZ8-DA", "CZ9-DA"], PRODUCTS: { salt: {} }, OPEN: { byKey: {}, position: {} } });
    const fix = (total) => String((makerLedgerAmendment({ at: "2026-12-22T01:00:00.000Z", rid: "s9001", kind: "Correction", date: "2026-12-22", fields: { total } }, made) || {}).error || "");
    const put = fix(plainFl.floor), under0 = fix(plainFl.floor - 5);
    ok(plainFl.floor < fl.floor && !/cannot be set/.test(put) && under0 === (plainFl.floor - 5).toFixed(2) + " is under the floor of " + plainFl.floor.toFixed(2) + " at 1 unit, so it cannot be set",
      "U8: a sale already made is put right down to the Floor without the unsold lots: " + J([plainFl.floor, fl.floor, put, under0]));
    const no = bandRefusal({ side: "under", floor: fl.floor, by: 10, ceiling: 300 }, fl, 1).error, yes = bandRefusal({ side: "under", floor: plainFl.floor, by: 10, ceiling: 300 }, plainFl, 1).error;
    ok(fl.priced === plainFl.floor && fl.floor > fl.priced && plainFl.priced === plainFl.floor && /which stands on 90 a unit \(the 2\.5 units unsold at the higher cost\)\. Give a reason/.test(no) && !/loss/.test(no) && /: a loss of 10 on this order\. Give a reason/.test(yes),
      "U8: the Floor a price is held over is the one without the unsold lots, and a refusal names the lots and no loss: " + J([fl.floor, fl.priced, plainFl.floor, no, yes]));

    const text = (h) => String(h).replace(/<[^>]+>/g, " ").replace(/&[a-z]+;/g, " ").replace(/\s+/g, " "), pg = text(page.pricing);
    const said = {
      floor: /Floor on 56 a unit \(the 1\.5 units unsold at the higher cost\): 1\.5 of p103/.test(pg),
      line: /COGS is 36(\.00)? a unit off [^.]*?; the Floor is [\d.]+ a unit, 56 a unit \(the 1\.5 units unsold at the higher cost\)/.test(pg)
    };
    ok(Object.values(said).every(Boolean), "U5: Pricing says what the Floor stands on, beside COGS: " + J(said) + " " + pg.slice(Math.max(0, pg.indexOf("COGS is") - 20), pg.indexOf("COGS is") + 330));

    /* U6 */
    const at = (total) => { const row = { customer: "CZ9-DA", product: "salt", qty: 1, total, date: "2026-12-22" };
      const M = { version: "v1", purchases: book.purchases, draftLots: [], sales: [], pricing: { byProduct: { salt: mod } }, state: { roster: ["CZ9-DA"], partners: [], PRODUCTS: { salt: {} }, QUEUE_COMMITTED: "2026-12-21T00:00:00.000Z" } };
      return flagsFor({ at: "2026-12-22T01:00:00.000Z", payload: { mode: "new", direction: "SELL", product: "salt", party: "CZ9-DA", qty: 1, total, cash: total, kg: 1, date: "2026-12-22" } }, row, M, cogsFor(M, "salt", "2026-12-22")); };
    const under = at(50).filter((f) => /under the Floor/.test(f));
    ok(under.length === 1 && /the order costs 36 to take out/.test(under[0]) && /the Floor is 56 a unit \(the 1\.5 units unsold at the higher cost\)/.test(under[0]), "U6: an order under the Floor is flagged with what it costs and what the Floor stands on: " + J(under));

    /* U7: Salt Admin's reading as he keys a sale: COGS and the margin on the latest lot, the Floor's refusal on the unsold lots */
    const seen = makerTradeReading({ direction: "sale", product: "salt", party: "CZ9-DA", qty: 1, total: 50, date: "2026-12-22" },
      { version: "v1", purchases: book.purchases, draftLots: [], sales: [], pricing: { byProduct: { salt: mod } }, state: { roster: ["CZ9-DA"], partners: [], PRODUCTS: { salt: {} }, QUEUE_COMMITTED: "2026-12-21T00:00:00.000Z" } });
    ok(seen.cogs && seen.cogs.rate === 36 && seen.margin && seen.margin.rm === 14 && seen.margin.belowCost === false && seen.floor && seen.floor.under === true && /^56 a unit \(the 1\.5 units/.test(seen.floor.on || "") && /which is 56 a unit \(the 1\.5 units unsold at the higher cost\) plus /.test(seen.floor.warn || ""),
      "U7: Salt Admin's sale form shows the cost at 36 and refuses under a Floor it says stands on 56: " + J(seen));
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
