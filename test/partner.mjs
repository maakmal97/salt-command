/* test/partner.mjs: his decision of 04 Dec 2026, A PARTNER PAYS HIS OWN SCHEDULE, NEVER UNDER COGS, ON EVERY BOOK (it was the Floor, RM 5 up,
   from 18 Oct 2026, and cost to the sen from 06 Oct). A party in `partners` is quoted at every size of every book the higher of his schedule
   (TIER_RULE[book].partner, RM a unit, a straight line in size between its points and flat beyond both ends) times the size and COGS there
   (costTotal: the purchase and its freight, never the Floor's unpaid share), each rounded UP to the book's own grid, through the engine's
   quoteAt and quoteGrid ('partner', partnerTotal), the desk's cardQuote, cardAt and the Counter's sealed list. A rule with no schedule keeps
   the Floor, and every book names one.
   1. Every TIER_RULE entry names a schedule of positive sizes and rates, so a new book states its figure.
   2. His figures where COGS is under them: salt RM 40, 80, 120, 160, 195, 230, 300, 370, 445 and 750 from half a unit to 12.5 (RM 80 a unit at
      1 unit to RM 60 at 12.5) and RM 1,500 for 25 (flat past 12.5), oil RM 8 a unit, candy RM 45, rice RM 5 and gas RM 70.
   3. COGS holds it up, on the book's own grid: gas at RM 54.67 a unit for 5 units is RM 274 under a schedule below COGS (the ringgit), not the
      Floor's RM 275; oil at RM 7.20 for 10 is RM 80 (its ten), not RM 75; salt at RM 70 a unit is RM 875 at 12.5, over his RM 750; and the
      Floor's unpaid share moves none of it (salt at RM 59.20 with the share of 28 Nov 2026: the Floor RM 895, the partner RM 750).
   4. A rule with no schedule, or a broken one, keeps the Floor.
   5. quoteGrid is quoteAt at every grid point of every book, on three costs, and each is the rule read apart from the engine.
   6. On the frozen book the engine, the desk's cardQuote, cardAt (an off-board size too) and the partner's sealed list and grid are that price
      at every rung of every book; an associate who is no partner is still quoted off the board, never under the least.
   7. The words: no file under engine/, src/ or stmt/ (Salt Admin's page included), the price list or the Desk's master
      says a partner pays the Floor or cost, and each says "pays their partner price", never "pays the partner price".
   A failure names a count or a figure, never a code. Mutations: test/partner.mutations.json. */
import { FROZEN_BOOK } from "./frozen.mjs";
import fs from "node:fs";

/* his figures, the order total at each size where COGS is under the schedule: his schedule of 04 Dec 2026, worked to each book's grid */
const SCHEDULE = {
  salt: [[0.5, 40], [1, 80], [1.5, 120], [2, 160], [2.5, 195], [3, 230], [4, 300], [5, 370], [6.25, 445], [12.5, 750], [25, 1500]],
  oil: [[10, 80], [20, 160], [30, 240], [40, 320], [50, 400]],
  candy: [[1, 45], [5, 225], [10, 450], [20, 900], [30, 1350]],
  rice: [[1, 5], [5, 25], [10, 50]],
  gas: [[1, 70], [5, 350], [10, 700], [20, 1400]],
  flour: [[1, 150], [2.5, 375], [5, 750]],
  ricejelly: [[1, 14], [4, 56], [7, 98]]   /* rice's Jelly 100, RM 14 a unit until he names a rate (18 Dec 2026) */
};
/* a cost a unit under his rate at every size on each book, so the schedule alone sets the price */
const LOW = { salt: 50, oil: 7, candy: 30, rice: 2.95, gas: 50, flour: 66, ricejelly: 10 };

export async function run({ ok }) {
  const E = (await import("../engine/pricing.mjs")).default;
  const RULES = (await import("../engine/rules.mjs")).default;
  const { priceList } = await import("../tools/pricelist.mjs");
  const { pricingSnapshot } = await import("../tools/book.mjs");
  const { openMaster } = await import("../tools/payload.mjs");
  const J = JSON.stringify;
  const TR = RULES.TIER_RULE, books = Object.keys(TR);
  /* a book's policy on a made-up stack: its own grid (LADDER_BY over LADDER) and the RM 5 Floor */
  const pol = (p, rule = TR[p]) => ({ LADDER: { ...RULES.LADDER, ...(RULES.LADDER_BY[p] || {}) }, floorTo: RULES.RULES.floorTo, minPerUnit: 0, timePerOrder: 0, lotFloor: {}, tierRule: rule });
  /* a stack at c a unit, and with the Floor's unpaid share where one is given */
  const K = (c, share) => Object.assign({ eff: c, effEx: c, landed: c }, share ? { nrs: share, floorEx: +(c * (1 + share)).toFixed(6) } : {});
  /* the rule in its own words, read apart from the engine: the rate a straight line in size between his points, flat beyond both ends;
     the higher of it times the size and COGS, each up to the book's grid */
  const rateOf = (rates, q) => {
    const p = rates.map((x) => [+x[0], +x[1]]).sort((a, b) => a[0] - b[0]);
    if (q <= p[0][0]) return p[0][1];
    if (q >= p[p.length - 1][0]) return p[p.length - 1][1];
    const i = p.findIndex((x) => x[0] > q), a = p[i - 1], b = p[i];
    return a[1] + (b[1] - a[1]) * (q - a[0]) / (b[0] - a[0]);
  };
  const sched = (P) => (P.tierRule && P.tierRule.partner && Array.isArray(P.tierRule.partner.rates) ? P.tierRule.partner.rates : null);
  const want = (q, C, P) => {
    const to = P.LADDER.round.to, up = (v) => Math.ceil(v / to - 1e-9) * to, r = sched(P);
    return r ? Math.max(up(rateOf(r, q) * q), up(E.costTotal(q, C, P))) : E.floorTotal(q, C, P);
  };

  /* 1. EVERY BOOK NAMES A SCHEDULE */
  const named = books.filter((p) => { const S = TR[p] && TR[p].partner;
    return !!S && Array.isArray(S.rates) && S.rates.length > 0 && S.rates.every((x) => Array.isArray(x) && x[0] > 0 && x[1] > 0) && E.partnerRate(TR[p], 1) > 0; });
  ok(books.length >= 5 && named.length === books.length,
    "every book's rule names a partner's schedule of positive sizes and rates, so a new book states its figure: " + J({ books: books.length, named: named.length }));

  /* 2. HIS FIGURES, where COGS is under them */
  const table = {}; let tn = 0, toff = 0;
  for (const p of books) {
    const rows = SCHEDULE[p] || [];
    if (!rows.length) toff++;
    table[p] = rows.map(([q, x]) => { tn++; const v = E.quoteAt(q, K(LOW[p]), pol(p), "partner"); if (v !== x) toff++; return v; });
  }
  ok(tn === 34 && toff === 0,
    "his figures where COGS is under them, each up to the book's own grid: salt RM 40, 80, 120, 160, 195, 230, 300, 370, 445 and 750 from half a unit to 12.5 (RM 80 a unit at 1 unit to RM 60 at 12.5, a straight line in size) and RM 1,500 for 25 (flat beyond both ends), oil RM 8 a unit, candy RM 45, rice RM 5, gas RM 70, flour RM 150 and rice's Jelly 100 RM 14: " + J(table));

  /* 3. COGS HOLDS IT UP, ON THE BOOK'S OWN GRID, AND THE SHARE MOVES NONE OF IT */
  const under = (p, at, rate) => Object.assign({}, TR[p], { partner: { rates: [[at, rate]] } });   /* a schedule under COGS, on a copy */
  const gas = E.quoteAt(5, K(54.6667), pol("gas", under("gas", 1, 50)), "partner"), gasF = E.floorTotal(5, K(54.6667), pol("gas"));
  const oil = E.quoteAt(10, K(7.2), pol("oil", under("oil", 10, 7)), "partner"), oilF = E.floorTotal(10, K(7.2), pol("oil"));
  const salt70 = E.quoteAt(12.5, K(70), pol("salt"), "partner");
  const salt59 = E.quoteAt(12.5, K(59.2, 0.2094), pol("salt"), "partner"), salt59F = E.floorTotal(12.5, K(59.2, 0.2094), pol("salt"));
  ok(gas === 274 && gasF === 275 && oil === 80 && oilF === 75 && salt70 === 875 && salt59 === 750 && salt59F === 895,
    "COGS holds it up, on the book's own grid: 5 units of gas at RM 54.67 under a schedule below it are RM 274 (the ringgit), not the Floor's RM 275; 10 of oil at RM 7.20 RM 80 (its ten), not RM 75; 12.5 of salt at RM 70 a unit RM 875, over his RM 750; and the Floor's unpaid share moves none of it (salt at RM 59.20 with the share of 28 Nov 2026: the Floor RM 895, the partner RM 750): " + J([gas, gasF, oil, oilF, salt70, salt59, salt59F]));

  /* 4. NO SCHEDULE, OR A BROKEN ONE, KEEPS THE FLOOR */
  const without = (p) => { const r = Object.assign({}, TR[p]); delete r.partner; return r; };
  let fn = 0, foff = 0;
  for (const p of books) for (const [q] of SCHEDULE[p] || []) {
    const C = K(LOW[p], 0.2094), P0 = pol(p, without(p)); fn++;
    if (E.quoteAt(q, C, P0, "partner") !== E.floorTotal(q, C, P0)) foff++;
  }
  const broken = [{}, { rates: [] }, { rates: [[0, 80]] }, { rates: [[1, -5]] }, { rates: [["x", 80]] }, { rates: [[1, 80], [12.5, NaN]] }, { rates: [1, 80] }]
    .map((S) => E.quoteAt(1, K(59.2, 0.2094), pol("salt", Object.assign({}, TR.salt, { partner: S })), "partner"));
  ok(fn === 34 && foff === 0 && broken.every((v) => v === 75) && E.floorTotal(1, K(59.2, 0.2094), pol("salt")) === 75,
    "a rule with no schedule, or a broken one, keeps the Floor, RM 5 up and carrying the unpaid share, as every book did from 18 Oct 2026: " + J({ fn, foff, broken }));

  /* 5. THE GRID IS quoteAt AT EVERY POINT, AND EACH IS THE RULE */
  let gn = 0, goff = 0, gwant = 0, held = 0;
  for (const p of books) for (const C of [K(LOW[p]), K(LOW[p] * 1.5, 0.2094), K(LOW[p] * 2)]) {
    const P0 = pol(p), g = E.quoteGrid(C, P0, "partner");
    if (!g) { goff++; continue; }
    g.p.forEach((x, i) => { const q = g.min + i * g.step; gn++;
      if (x !== E.quoteAt(q, C, P0, "partner")) goff++;
      if (x !== want(q, C, P0)) gwant++;
      if (sched(P0) && x > Math.ceil(rateOf(sched(P0), q) * q / P0.LADDER.round.to - 1e-9) * P0.LADDER.round.to) held++; });
  }
  ok(gn > 600 && goff === 0 && gwant === 0 && held > 50,
    "quoteGrid is quoteAt at every grid point of every book, on three costs, and each is his schedule or COGS, the higher, on the book's grid (COGS holding it up at " + held + " of them): " + J({ gn, goff, gwant }));

  /* 6. THE FROZEN BOOK: the engine, the desk, cardAt and the sealed list agree, and nobody else's price moved */
  const { w } = await openMaster(process.env.SALT_MASTER || undefined);
  const book = JSON.parse(fs.readFileSync(FROZEN_BOOK, "utf8"));
  const partners = book.partners || [], other = (book.associates || []).find((c) => !partners.includes(c));
  ok(partners.length > 0 && !!other, "the book names a partner, and an associate who is not one");
  const rd = (e) => JSON.parse(String(w.eval("JSON.stringify(" + e + ")")));
  const snap = pricingSnapshot(w);
  const P0 = partners[0], OFF = { salt: 3.25, oil: 15, candy: 7, rice: 3, gas: 3 };
  let n = 0, offEngine = 0, offDesk = 0, offCard = 0, offList = 0, offGrid = 0, moved = 0;
  const frozenBooks = (book.PROD_ORDER || []).filter((p) => snap.byProduct[p] && TR[p]);
  for (const p of frozenBooks) {
    const s = snap.byProduct[p], C = E.costStack(s.inputs.cost), P = s.inputs.policy;
    w.eval("setProd(" + J(p) + ");recompute();");
    const rungs = rd("TIER_RULE[PROD].rungs");
    for (const q of rungs) {
      n++;
      const x = want(q, C, P);
      if (E.quoteAt(q, C, P, "partner") !== x) offEngine++;
      if (rd("cardQuote(" + J(P0) + "," + q + ")") !== x) offDesk++;
      if (E.cardAt(snap, P0, p, q).card !== x) offCard++;
    }
    if (OFF[p] != null && E.cardAt(snap, P0, p, OFF[p]).card !== want(OFF[p], C, P)) offCard++;
    const pl = priceList(P0, book, snap, Date.now()).products.find((x) => x.product === p);
    if (!pl || !pl.grid) { offList++; continue; }
    pl.sizes.forEach((x) => { if (x.price !== want(x.q, C, P)) offList++; });
    pl.grid.p.forEach((x, i) => { if (x !== want(pl.grid.min + i * pl.grid.step, C, P)) offGrid++; });
    const o = priceList(other, book, snap, Date.now()).products.find((x) => x.product === p);
    /* 28 Nov 2026: on salt's three curves their discount may sit under the Floor, never under the -100% post (the low curve) */
    const least = (q) => { const r = E.driftAt(q, C, P, 0); return r && r.low != null ? r.low : E.floorTotal(q, C, P); };
    if (!o || o.sizes.some((x) => x.price < least(x.q) - 0.006)) moved++;
  }
  /* Fable's re-check: want() falls back to the Floor on a policy with no schedule, so each book's policy as the Desk's snapshot carries it must name his schedule */
  const unnamed = frozenBooks.filter((p) => !sched(snap.byProduct[p].inputs.policy));
  ok(frozenBooks.length >= 5 && n > 20 && offEngine === 0 && frozenBooks.every((p) => sched(snap.byProduct[p].inputs.policy)),
    "on the frozen book each book's policy names his schedule, and the engine quotes the partner it or COGS, the higher, at every rung of every book: " + offEngine + " of " + n + " off, on " + frozenBooks.length + " books, unnamed " + J(unnamed));
  ok(offDesk === 0 && offCard === 0, "and so do the desk's card and cardAt, an off-board size too: " + J({ offDesk, offCard }));
  ok(offList === 0 && offGrid === 0, "and a partner's sealed list and grid: " + offList + " sizes, " + offGrid + " grid points off");
  ok(moved === 0, "an associate who is no partner is still quoted off the board, never under the floor (on salt, never under the low curve since 28 Nov 2026): " + moved + " books wrong");

  /* 7. THE WORDS (plan step 5; Fable's reviews): no file the Desk, the two Workers, Salt Admin's page or the price list run says a partner pays the
     Floor or cost, the Desk's own master included; and every one says "pays their partner price", Salt Admin's words, never "pays the partner price" */
  const ROOT = import.meta.dirname + "/../";
  const filesIn = (dir) => fs.readdirSync(ROOT + dir).filter((f) => /\.m?js$/.test(f)).map((f) => dir + "/" + f);
  const guarded = ["engine", "src", "stmt"].flatMap(filesIn).concat(["tools/pricelist.mjs", "master/salt_command.html"]);
  /* the master under test is the run's own copy where it has one (SALT_MASTER), as openMaster reads it */
  const pathOf = (f) => (f === "master/salt_command.html" && process.env.SALT_MASTER ? process.env.SALT_MASTER : ROOT + f);
  /* 05 Dec 2026: and never "pays the friend price"; the words are "their friend price" */
  const OLD = /\bpays? (?:the Floor|cost|the partner price|the friend price)\b|\bpartner(?:'s)? (?:card |price )?is the Floor\b|\bquot\w* (?:\w+ ){0,3}at (?:the floor|cost)\b/i;
  /* Fable's review: a file is read as one run of text, its lines joined (a comment's leading * dropped) so a phrase over two lines is read, and the
     master's BOOK block, his rows and their notes, is data and is left out */
  const cutBook = (t) => { const a = t.indexOf("/* ==== BOOK: generated from"), b = t.indexOf("/* ==== END BOOK ==== */"); return a >= 0 && b > a ? t.slice(0, a) + t.slice(b) : t; };
  const saidIn = (name, text) => {
    let t = name === "master/salt_command.html" ? cutBook(text) : text;
    t = t.replace(/\n[ \t]*\*(?!\/)[ \t]?/g, "\n").replace(/\s+/g, " ");
    const out = [], re = new RegExp(OLD.source, "gi");
    for (let m = re.exec(t); m; m = re.exec(t)) out.push(name + ": ..." + t.slice(Math.max(0, m.index - 30), m.index + m[0].length + 10) + "...");
    return out;
  };
  const said = guarded.flatMap((f) => saidIn(f, fs.readFileSync(pathOf(f), "utf8")));
  const probe = saidIn("master/salt_command.html", "/* a partner pays the\n   Floor */\n/* ==== BOOK: generated from ledger/book.json */ {\"note\":\"pays the Floor\"} /* ==== END BOOK ==== */\n");
  /* Fable's re-check: and the cut finds the master's own markers, so the master read is shorter than the file; a marker renamed turns this red */
  const masterText = fs.readFileSync(pathOf("master/salt_command.html"), "utf8"), masterCut = cutBook(masterText);
  ok(probe.length === 1 && /pays the Floor \*\//.test(probe[0]) && masterCut.length < masterText.length - 1000,
    "the words guard reads a phrase over two lines and leaves the master's BOOK block out, the master's own cut " + (masterText.length - masterCut.length) + " characters: " + J(probe));
  ok(guarded.length > 20 && guarded.includes("master/salt_command.html") && guarded.includes("src/maker-inputs.js") && guarded.includes("stmt/owner.js") && said.length === 0,
    "no file the Desk, the Workers, Salt Admin's page or the price list run says a partner pays the Floor, cost or the partner price, or is quoted at the Floor or cost, the Desk's master included: " + J({ files: guarded.length, said }));
}
