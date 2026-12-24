/* test/align.mjs: ALIGN their % back into each customer (the Align control: the owner ticks customers and Approves once on Salt Admin).
   A customer's reading is the place on the band that gives what they paid for their newest normally priced order, at that order's size, on the owner's points
   as they stand today, at the level of the order's own day. Nothing sets a % for the owner: Salt Admin lists the readings, the owner ticks customers, and ONE
   entry of the Their % road carries them all to Approve.
   The engine (the snapshot's levelOn, alignOf and alignMap; rule TIER_RULE.salt.align):
   A1. The level a day stood at: none before the market, the day's move and price test in the market's time, the day's scale from the dynamic Median.
   A2. A quote never falls as the % rises, across seven days and eight sizes, so the run found by halving is the run a walk of the whole band finds.
   A3. Keep: their % is in the run, or the % offered stands one point from it; two points away moves.
   A4. Move: the nearest % in the run, a multiple of 5 where the run holds one, from under and from over; the run's near end where it holds none.
   A5. The evidence is the newest normally priced order: the later row of a day, a one-off and a cancelled order left out, a resale account's order
       read for its owner and said so.
   A6. The level is the order's own day's, never today's, and the points are the owner's as they stand today.
   A7. The Median stamped on the order: where it is not that day's on the owner's points as of the day, nor as the day began, nothing is offered ('median');
       a stamp at another size is not read.
   A8. The card stamped on the order: paid, and their % today still gives it on the day's own curve, the reading stands (the restore); paid, and their
       % no longer gives it, nothing is offered ('card'); not paid, it is not read; and keep comes before either.
   A9. None: paid under the band's lowest, or over its Ceiling.
   A10. No reading for a partner, a customer with no order, a book with no align rule or no band; an order before the rule's day is marked old.
   A11. The snapshot carries the readings by code, and two snapshots that differ there name the codes.
   The road (src/maker-inputs.js alignCatalog and makerAlign, the Desk Worker's tier-set route):
   C1. The catalogue's rows: roster customers alone, by code, eight fields and no row id, run, card stamp or account; who already waits is marked.
   C2. One entry of many customers, the figures the mirror's own, drafted as one tierset that says each move.
   C3. Each refusal, in its order: a stray key, the timestamp, the mirror, the book, no readings, none or too many, the unit, who, the shape, a
       customer already waiting (not its own retry), and a reading that moved (another figure, a customer not offered).
   C4. The form for one customer is as it was.
   C5. The real Desk Worker: one pending draft of many customers, a retry lands once, a twin and a moved figure answer 409 and draft nothing, and the
       phone may keep the entry (vaultPendingOk).
   Salt Admin (stmt/owner.js drawAlign, Shop > Market, under the points):
   U1. The groups and their words: to align, last bought before the rule's day, waiting under Approve, held for a look; the count line.
   U2. A tick, Tick all and Untick all; nothing is ticked for the owner, and Tick all leaves the older orders out.
   U3. Send posts exactly one tier-set body of the ticked customers, says what was sent, and reads the list again; with none ticked it sends nothing.
   U4. A refusal's words stay over the list, the list is read again, nothing is kept on the phone, and a book with no readings draws no list.
   One mutation or more a check: test/align.mutations.json. */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { richOwnerPage, enter, byAct } from "./maker-act.mjs";

const J = JSON.stringify;
const text = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");

export async function run(ctx) {
  /* a throw anywhere below is a failed check that says so, never a run that ends without its count */
  try { await checks(ctx); } catch (e) { ctx.ok(false, "Align's checks threw before they ended: " + String((e && e.stack) || e).slice(0, 600)); }
}
async function checks({ ok, pageWork, KV, worker, REPO }) {
  const E = (await import("../engine/pricing.mjs")).default;
  const S = (await import("../engine/snapshot.mjs")).default;
  const P = (await import("../engine/position.mjs")).default;
  const RULES = (await import("../engine/rules.mjs")).default;
  const { inputsFromBook, pricingDiffer } = await import("../engine/book-inputs.mjs");
  const MI = await import("../src/maker-inputs.js");
  const FX = JSON.parse(readFileSync(new URL("./fixtures/book-1213-salt.json", import.meta.url), "utf8"));
  /* the rule with the dynamic Median from `since` (null: none) and no limit, and align from `al` (null: no align rule; undefined: the rule's own day) */
  const ruleAt = (since, al) => { const R = JSON.parse(J(RULES)), T = R.TIER_RULE.salt; if (since) { T.dynamic.since = since; delete T.dynamic.limit; } else delete T.dynamic; if (al === null) delete T.align; else if (al) T.align.from = al; return R; };
  const ctxOf = (book, day, R) => {
    const C0 = { B: inputsFromBook(book), R, today: new Date(day + "T00:00:00Z"), over: null, memo: Object.create(null), W: { buyUnits: 0, selfUse: 0, wavgBuy: 0, stockCost: null } };
    return Object.assign({}, C0, { W: P.walk(S.posInputs(C0, "salt")) });
  };
  const R = ruleAt("2026-12-08"), DAY = "2026-12-13";
  /* the fixture and invented customers: [code, held % or null, rows]; a row is booked, paid and handed over unless it says otherwise */
  const withRows = (people, extra) => {
    const b = JSON.parse(J(FX));
    for (const [code, pct, rows] of people) {
      b.roster.push(code); if (pct != null) b.TIER_OF[code] = { salt: pct };
      (rows || []).forEach((r, i) => b.sales.push(Object.assign({ rid: "z" + code.slice(2, code.indexOf("-")) + String.fromCharCode(97 + i), customer: code, cash: r.total, deliveredQty: r.qty, delivery: 0 }, r)));
    }
    return Object.assign(b, extra || {});
  };
  const read = (people, extra, day = DAY, rule = R) => { const C = ctxOf(withRows(people, extra), day, rule); return [C, Object.fromEntries(people.map((p) => [p[0], S.alignOf(C, "salt", p[0])]))]; };
  /* a walk of the whole band at a size on a day's level, on today's points: every quote, and its runs [price, first %, last %] */
  const scanOf = (C, day, q, level) => { const K = S.cost(C, "salt"), Pt = Object.assign({}, S.policy(C, "salt", true), level || S.levelOn(C, "salt", day)), o = []; for (let i = -100; i <= 100; i++) o.push(E.quoteAt(q, K, Pt, i / 100)); return o; };
  const runs = (a) => { const o = []; let s = 0; for (let i = 1; i <= a.length; i++) if (i === a.length || a[i] !== a[s]) { o.push([a[s], s - 100, i - 101]); s = i; } return o; };
  const runAt = (C, day, q, paid, level) => { const x = runs(scanOf(C, day, q, level)).filter((r) => Math.abs(r[0] - paid) < 0.01)[0]; return x ? [x[1], x[2]] : null; };
  const brief = (v) => v && [v.state, v.cur, v.to, v.fits, v.why || null];
  const r5 = (total, more) => Object.assign({ date: "2026-12-07", qty: 5, total }, more || {});

  /* A1. THE LEVEL A DAY STOOD AT */
  const C0 = ctxOf(FX, DAY, R), LD = ["2026-11-10", "2026-11-20", "2026-11-28", "2026-12-05", "2026-12-07", "2026-12-08", "2026-12-10", "2026-12-13"];
  const levels = LD.map((d) => S.levelOn(C0, "salt", d));
  const Cno = ctxOf(FX, DAY, ruleAt(null)), noDyn = ["2026-12-05", "2026-12-10"].map((d) => S.levelOn(Cno, "salt", d));
  const walk10 = (S.marketWalk(Cno, "salt", DAY).log || []).filter((x) => x.day === "2026-12-10")[0];
  ok(J(levels) === J([{}, { test: { q: 1, rm: 5 } }, { market: 0.15, test: { q: 1, rm: -5 } }, { market: 0.1, test: { q: 1, rm: 5 } }, { test: { q: 1, rm: -5 } }, { dynamic: { f: 1.18368 } }, { dynamic: { f: 1.19464 } }, { dynamic: { f: 1.11712 } }])
    && levels[6].dynamic.f === S.dynamicOf(C0, "salt", "2026-12-10").f && J(noDyn[0]) === J(levels[3]) && walk10 && walk10.on === true && walk10.k === 0 && J(noDyn[1]) === J({ test: { q: 1, rm: -5 } }) && !("dynamic" in noDyn[1]),
    "A1 the level a day stood at: none on 10 Nov, the price test alone on 20 Nov (5 over at 1 unit), the day's move and test on 28 Nov (15 points, 5 under) and 05 Dec (10 points), a flat market on 07 Dec, and from the dynamic Median's first day that day's own scale (x 1.18368, 1.19464, 1.11712); with no dynamic rule 10 Dec reads its market day: " + J({ levels, noDyn, walk10 }));

  /* the first people: every reading on the fixture's 07 Dec at 5 units unless it says otherwise */
  const A = [
    ["CX1-ZED", -0.4, [r5(425)]],
    ["CX2-ZED", 0, [r5(425)]],
    ["CX3-ZED", 0, [r5(430)]],
    ["CX4-ZED", -0.2, [{ date: "2026-12-01", qty: 5, total: 500 }, r5(425), r5(430), { date: "2026-12-09", qty: 5, total: 300, oneOff: { why: "a word" } }, { date: "2026-12-10", qty: 5, total: 300, cancelled: true, cancelledOn: "2026-12-10", cash: 0, deliveredQty: 0 }]],
    ["CX5-ZED", 0, [{ date: "2026-12-10", qty: 2, total: 250 }]],
    ["CX6-ZED", 0, [r5(5)]],
    ["CX7-ZED", 0, [r5(5000)]],
    ["CX8-ZED", 0, []],
    ["CX9-ZED", null, [{ date: "2026-11-20", qty: 1, total: 135 }]],
  ];
  const [CA, ra] = read(A);
  /* and the people around a run that holds no multiple of 5 (435 at 5 units: 34 to 32 under) */
  const N = [["CX1-ZED", 0, [r5(435)]], ["CX2-ZED", -0.6, [r5(435)]], ["CX3-ZED", -0.31, [r5(435)]], ["CX4-ZED", -0.35, [r5(435)]], ["CX5-ZED", -0.33, [r5(435)]],
    ["CX6-ZED", 0.6, [{ date: "2026-11-20", qty: 1, total: 135 }]], ["CX7-ZED", -0.36, [r5(435)]], ["CX8-ZED", -0.3, [r5(435)]],
    ["CX9-ZED", -0.39, [r5(425)]], ["CX10-ZED", -0.42, [r5(425)]], ["CX11-ZED", 0, [{ date: "2026-12-07", qty: 12.5, total: 975 }]],
    /* Fable's review L1: a point outside a run that holds a multiple of 5 (425: 42 to 39 under, 40 offered), each side, and two points outside it */
    ["CX12-ZED", -0.43, [r5(425)]], ["CX13-ZED", -0.44, [r5(425)]], ["CX14-ZED", -0.38, [r5(425)]],
    /* Fable's review L2: a sale a reward covered, newer than their normal order */
    ["CX15-ZED", -0.33, [r5(435), { date: "2026-12-08", qty: 5, total: 300, coverUnits: 0.5, coverRM: 30 }]]];
  const [CN, rn] = read(N);

  /* A2. A QUOTE NEVER FALLS AS THE % RISES, SO HALVING FINDS THE RUN A WALK FINDS */
  let steps = 0, falls = 0;
  for (const d of ["2026-11-10", "2026-11-20", "2026-11-28", "2026-12-05", "2026-12-07", "2026-12-10", "2026-12-13"]) for (const q of [0.5, 1, 2, 2.5, 5, 6.25, 12.5, 25]) {
    const a = scanOf(CA, d, q); for (let i = 1; i < a.length; i++) { steps++; if (!(a[i] >= a[i - 1])) falls++; }
  }
  const walked = (C, r) => Object.keys(r).filter((k) => r[k]).map((k) => [k, r[k].fits, runAt(C, r[k].date, r[k].qty, r[k].paid)]);
  const wa = walked(CA, ra), wn = walked(CN, rn);
  ok(steps === 11200 && falls === 0 && wa.length === 8 && wn.length === 15 && wa.concat(wn).every((x) => J(x[1]) === J(x[2])) && wa.filter((x) => x[1] === null).length === 2,
    "A2 over seven days and eight sizes no quote falls as the % rises (11,200 steps), and for every invented customer the run found by halving is the run a walk of the whole band finds, none where the walk finds none: " + J({ steps, falls, wa, wn }));

  /* A3. KEEP */
  ok(J(brief(ra["CX1-ZED"])) === J(["keep", -40, -40, [-42, -39], null]) && J(brief(rn["CX5-ZED"])) === J(["keep", -33, -33, [-34, -32], null])
    && J(brief(rn["CX3-ZED"])) === J(["keep", -31, -32, [-34, -32], null]) && J(brief(rn["CX4-ZED"])) === J(["keep", -35, -34, [-34, -32], null])
    && J(brief(rn["CX9-ZED"])) === J(["keep", -39, -39, [-42, -39], null]) && J(brief(rn["CX10-ZED"])) === J(["keep", -42, -42, [-42, -39], null])
    && rn["CX7-ZED"].state === "move" && rn["CX8-ZED"].state === "move"
    && J(brief(rn["CX12-ZED"])) === J(["move", -43, -40, [-42, -39], null]) && J(brief(rn["CX14-ZED"])) === J(["move", -38, -40, [-42, -39], null]) && J(brief(rn["CX13-ZED"])) === J(["move", -44, -40, [-42, -39], null]),
    "A3 a customer whose % is in the run keeps it (40 under for 425, a run of 42 to 39 under, and each end of that run), and so does one a single point from the run (31 and 35 under beside a run of 34 to 32); two points away is a move; the point is measured to the % offered, never to the run's near end, so 43 and 38 under beside a run of 42 to 39 move to the 40 it offers, as 44 under does: " + J({ a: brief(ra["CX1-ZED"]), n: Object.values(rn).map(brief) }));

  /* A4. MOVE */
  ok(J(brief(ra["CX2-ZED"])) === J(["move", 0, -40, [-42, -39], null]) && J(brief(ra["CX3-ZED"])) === J(["move", 0, -35, [-38, -35], null]) && J(brief(ra["CX9-ZED"])) === J(["move", 0, 25, [24, 36], null])
    && J(brief(rn["CX6-ZED"])) === J(["move", 60, 35, [24, 36], null]) && J(brief(rn["CX1-ZED"])) === J(["move", 0, -32, [-34, -32], null]) && J(brief(rn["CX2-ZED"])) === J(["move", -60, -34, [-34, -32], null])
    && J(brief(rn["CX7-ZED"])) === J(["move", -36, -34, [-34, -32], null]) && J(brief(rn["CX8-ZED"])) === J(["move", -30, -32, [-34, -32], null])
    && J(brief(rn["CX11-ZED"])) === J(["move", 0, -8, [-8, -8], null])
    && ra["CX2-ZED"].paid === 425 && ra["CX2-ZED"].qty === 5 && ra["CX2-ZED"].date === "2026-12-07" && ra["CX2-ZED"].rid === "z2a",
    "A4 a move goes to the nearest % in the run that is a multiple of 5 (0 to 40 under for 425, to 35 under for 430; from under a run of 24 to 36 over to 25, from over it to 35), and to the run's near end where it holds none (a run of 34 to 32 under: 32 from over it, 34 from under); a run one % wide is a run (975 for 12.5 units: 8 under alone): " + J({ a: Object.values(ra).map(brief), n: Object.values(rn).map(brief) }));

  /* A5. THE EVIDENCE ROW */
  const bx = withRows([["CX1-ZED", 0, [r5(425)]], ["CX2-ZED", 0, [r5(425)]], ["CX3-ZED", 0, [r5(425)]]]);
  bx.roster.push("CX1-ZED-R"); bx.sales.push({ rid: "zr", customer: "CX1-ZED-R", date: "2026-12-09", qty: 5, total: 495, cash: 495, deliveredQty: 5, delivery: 0 });
  bx.partners = (bx.partners || []).concat(["CX2-ZED"]);
  const Cx = ctxOf(bx, DAY, R), own = S.alignOf(Cx, "salt", "CX1-ZED"), viaAcct = S.alignOf(Cx, "salt", "CX1-ZED-R"), mx = S.alignMap(Cx, "salt");
  const r4 = ra["CX4-ZED"];
  ok(r4.rid === "z4c" && r4.paid === 430 && r4.date === "2026-12-07" && J(brief(r4)) === J(["move", -20, -35, [-38, -35], null]) && !("on" in r4)
    && own && own.rid === "zr" && own.on === "CX1-ZED-R" && own.paid === 495 && own.date === "2026-12-09" && J(own.fits) === J(runAt(Cx, "2026-12-09", 5, 495)) && own.fits && own.state === "move" && J(viaAcct) === J(own)
    && "CX1-ZED" in mx && !("CX1-ZED-R" in mx)
    && rn["CX15-ZED"].paid === 435 && rn["CX15-ZED"].date === "2026-12-07" && J(brief(rn["CX15-ZED"])) === J(["keep", -33, -33, [-34, -32], null]),
    "A5 the evidence is the newest normally priced order: of two rows on 07 Dec the later (430), with a one-off on 09 Dec and a cancelled order on 10 Dec left out, and a newer sale a reward covered left out too (300 on 08 Dec beside 435 on 07 Dec); an order on a customer's resale account is read for its owner and says the account, and the account has no reading of its own: " + J({ r4, own, keys: ["CX1-ZED", "CX1-ZED-R"].map((k) => k in mx) }));

  /* A6. THE ORDER'S OWN DAY, HIS POINTS AS THEY STAND */
  const pt = (q, price, from) => ({ q, x: 3, from, at: from + "T04:00:00.000Z", price });
  const mk = (pts) => ({ MARKET: { salt: Object.assign({}, FX.MARKET.salt, { anchors: (FX.MARKET.salt.anchors || []).concat(pts) }) } });
  const B = [
    ["CX1-ZED", -0.4, [r5(425, { medRM: 485, medQty: 5 })]],
    ["CX2-ZED", -0.4, [r5(425, { medRM: 470, medQty: 5 })]],
    ["CX3-ZED", -0.2, [r5(455, { medRM: 485, medQty: 5, listRM: 455, listQty: 5 })]],
    ["CX4-ZED", -0.1, [r5(455, { medRM: 485, medQty: 5, listRM: 455, listQty: 5 })]],
    ["CX5-ZED", -0.2, [r5(425, { medRM: 485, medQty: 5, listRM: 455, listQty: 5 })]],
    ["CX6-ZED", -0.4, [r5(425)]],
    ["CX7-ZED", -0.4, [r5(425, { medRM: 300, medQty: 2 })]],
    ["CX8-ZED", -0.4, [r5(425, { medRM: 450, medQty: 5 })]],
    ["CX9-ZED", -0.1, [r5(455, { listRM: 455, listQty: 2 })]],
    ["CX10-ZED", -0.1, [r5(455, { medRM: 485, medQty: 5, listRM: 455 })]],
  ];
  const [, b0] = read(B), [C1u, b1] = read(B, mk([pt(1, 120, "2026-12-12")])), [, b5] = read(B, mk([pt(5, 450, "2026-12-12")])), [, bd] = read(B, mk([pt(5, 450, "2026-12-07")]));
  const all = (r) => Object.fromEntries(Object.keys(r).map((k) => [k.split("-")[0], brief(r[k])]));
  const r5a = ra["CX5-ZED"], todays = runAt(CA, "2026-12-10", 2, 250, S.levelOn(CA, "salt", DAY));
  ok(J(brief(r5a)) === J(["move", 0, -30, [-33, -28], null]) && J(todays) === "[-6,-1]" && S.levelOn(CA, "salt", "2026-12-10").dynamic.f === 1.23216 && S.levelOn(CA, "salt", DAY).dynamic.f === 1.13776
    && J(brief(b0["CX6-ZED"])) === J(["keep", -40, -40, [-42, -39], null]) && J(brief(b1["CX6-ZED"])) === J(["move", -40, -35, [-35, -32], null]) && J(b1["CX6-ZED"].fits) === J(runAt(C1u, "2026-12-07", 5, 425)),
    "A6 the level is the order's own day's: 250 for 2 units on 10 Dec, at that day's x 1.23216, reads 30 under (a run of 33 to 28), where today's x 1.13776 would read 6 to 1 under; and the points are his as they stand today: 425 at 5 units keeps 40 under on the points of the day, and under a later point at 1 unit (120 from 12 Dec) reads 35 under: " + J({ r5a, todays, b0: brief(b0["CX6-ZED"]), b1: brief(b1["CX6-ZED"]) }));

  /* A7. THE MEDIAN STAMPED ON THE ORDER */
  /* a day whose level moves the Median at the order's size: 250 for 2 units on 10 Dec, whose Median at 2 units stood at 270 (x 1.19464), 225 with no level */
  const dayOf = (medRM, extra) => brief(read([["CX1-ZED", 0, [{ date: "2026-12-10", qty: 2, total: 250, medRM, medQty: 2 }]]], extra)[1]["CX1-ZED"]);
  const lv = [dayOf(270), dayOf(270, mk([pt(1, 120, "2026-12-12")])), dayOf(225)];
  ok(J(lv) === J([["move", 0, -20, [-23, -18], null], ["move", 0, -10, [-13, -7], null], ["look", 0, -20, [-23, -18], "median"]]) &&J([b0, b1, b5, bd].map((r) => brief(r["CX1-ZED"]))) === J([["keep", -40, -40, [-42, -39], null], ["move", -40, -35, [-35, -32], null], ["move", -40, -20, [-24, -20], null], ["move", -40, -20, [-24, -20], null]])
    && J([b0, b1, b5, bd].map((r) => brief(r["CX2-ZED"]))) === J([["keep", -40, -40, [-42, -39], null], ["look", -40, -35, [-35, -32], "median"], ["look", -40, -20, [-24, -20], "median"], ["look", -40, -20, [-24, -20], "median"]])
    && J([b1, b5, bd].map((r) => brief(r["CX8-ZED"]))) === J([["look", -40, -35, [-35, -32], "median"], ["look", -40, -20, [-24, -20], "median"], ["move", -40, -20, [-24, -20], null]])
    && J([b1, b5, bd].map((r) => brief(r["CX7-ZED"]))) === J([b1, b5, bd].map((r) => brief(r["CX6-ZED"]))) && b1["CX7-ZED"].state === "move",
    "A7 an order stamped with the day's Median (485 at 5 units) is read under a later point, and under a point dated the order's own day too, since the day began without it; one stamped 470 is held for a look ('median') wherever a move would be offered, and one stamped 450 is read only where a point of that day made it so; a stamp at another size is not read; and the day's Median is the day's own level's (270 at 2 units on 10 Dec reads, the 225 of no level is held): " + J({ lv, b0: all(b0), b1: all(b1), b5: all(b5), bd: all(bd) }));

  /* A8. THE CARD STAMPED ON THE ORDER */
  ok(J([b0, b1, b5].map((r) => brief(r["CX3-ZED"]))) === J([["keep", -20, -20, [-20, -17], null], ["move", -20, -10, [-11, -8], null], ["move", -20, 5, [4, 7], null]])
    && J([b0, b1, b5].map((r) => brief(r["CX4-ZED"]))) === J([["look", -10, -20, [-20, -17], "card"], ["keep", -10, -10, [-11, -8], null], ["look", -10, 5, [4, 7], "card"]])
    && J([b0, b1, b5].map((r) => brief(r["CX5-ZED"]))) === J([["move", -20, -40, [-42, -39], null], ["move", -20, -35, [-35, -32], null], ["keep", -20, -20, [-24, -20], null]])
    && J([b0, b5].map((r) => brief(r["CX9-ZED"]))) === J([["move", -10, -20, [-20, -17], null], ["move", -10, 5, [4, 7], null]]) && b0["CX3-ZED"].list === 455 && !("list" in b0["CX9-ZED"])
    && J([b0, b1, b5].map((r) => brief(r["CX10-ZED"]))) === J([b0, b1, b5].map((r) => brief(r["CX4-ZED"]))) && b0["CX10-ZED"].list === 455,
    "A8 a customer who paid the card stamped on their order (455), and whose % today (20 under) still gives it on that day's curve, is read under a later point: 20 under to 10 under, the restore; one whose % today (10 under) no longer gives that card is held for a look ('card'), unless their % already gives what they paid, which keeps; a card not paid (425 against 455) is not read, nor a card stamped at another size, and a card stamped with no size is the order's own: " + J({ b0: all(b0), b1: all(b1), b5: all(b5) }));

  /* A9. NONE */
  ok(J(brief(ra["CX6-ZED"])) === J(["none", 0, null, null, null]) && J(brief(ra["CX7-ZED"])) === J(["none", 0, null, null, null]) && ra["CX6-ZED"].paid === 5 && ra["CX7-ZED"].paid === 5000,
    "A9 a price no % gives, 5 under the band's lowest or 5,000 over its Ceiling, reads none and offers nothing: " + J([ra["CX6-ZED"], ra["CX7-ZED"]]));

  /* A10. NO READING, AND AN OLD ORDER */
  const noRule = ctxOf(withRows(A), DAY, ruleAt("2026-12-08", null)), early = read(A, null, DAY, ruleAt("2026-12-08", "2026-11-01"))[1];
  const onDay = ["2026-11-20", "2026-11-21"].map((d) => read(A, null, DAY, ruleAt("2026-12-08", d))[1]["CX9-ZED"].old);
  const flatRule = ruleAt("2026-12-08"); flatRule.TIER_RULE.salt.drift = false;
  const noPct = ctxOf(withRows(A), DAY, flatRule);
  ok(ra["CX8-ZED"] === null && S.alignOf(Cx, "salt", "CX2-ZED") === null && !("CX2-ZED" in mx) && S.alignOf(Cx, "salt", "CX3-ZED").state === "move"
    && S.alignMap(noRule, "salt") === null && S.alignOf(noRule, "salt", "CX2-ZED") === null && S.alignMap(CA, "oil") === null && S.alignOf(CA, "oil", "CX2-ZED") === null && S.alignMap(noPct, "salt") === null && S.alignOf(noPct, "salt", "CX2-ZED") === null
    && ra["CX9-ZED"].old === true && ra["CX2-ZED"].old === false && early["CX9-ZED"].old === false && J(onDay) === "[false,true]" && J(brief(early["CX9-ZED"])) === J(brief(ra["CX9-ZED"])) && RULES.TIER_RULE.salt.align.from === "2026-11-29",
    "A10 a customer with no order has no reading, nor a partner, nor any customer on a book with no align rule, no band or no %; an order of 20 Nov is marked old under the rule's day, 29 Nov 2026, his reset of every Their %, and not under an earlier one or one of the order's own day, its reading the same: " + J({ none: ra["CX8-ZED"], old: ra["CX9-ZED"], early: early["CX9-ZED"], onDay }));

  /* A11. THE SNAPSHOT CARRIES THEM */
  const by = S.pricing(inputsFromBook(bx), R, new Date(DAY + "T00:00:00Z"), null), by2 = JSON.parse(J(by));
  by2.salt.align["CX3-ZED"].to = -35; delete by2.salt.align["CX1-ZED"];
  const byNone = S.pricing(inputsFromBook(bx), ruleAt("2026-12-08", null), new Date(DAY + "T00:00:00Z"), null);
  ok(J(by.salt.align) === J(mx) && Object.keys(mx).length > 50 && !("align" in byNone.salt) && J(pricingDiffer({ salt: by.salt }, { salt: by2.salt })) === J(["salt.align (2: CX1-ZED, CX3-ZED)"]) && pricingDiffer({ salt: by.salt }, { salt: by.salt }).length === 0,
    "A11 the pricing snapshot carries every customer's reading by code, the fixture's own customers among them, and none under a rule with no align; two snapshots that differ there name the codes: " + J({ n: Object.keys(mx).length, differ: pricingDiffer({ salt: by.salt }, { salt: by2.salt }) }));

  /* ---- THE ROAD ---- */
  /* the Desk's mirror of a book: the state the drafter reads and the snapshot as the engine strikes it */
  const mirrorOf = (book, rule = R) => ({ version: "v1", sales: [], purchases: [], ledger: [],
    state: { PRODUCTS: { salt: { name: "salt" }, oil: { name: "oil" } }, roster: book.roster.slice(), associates: [], partners: (book.partners || []).slice(), TIER_OF: JSON.parse(J(book.TIER_OF)), MARKET: book.MARKET,
      PROD_OPENING: { salt: { qty: 0, costPerKg: null } }, PEOPLE: { departed: [] } },
    pricing: { tierNames: [], byProduct: S.pricing(inputsFromBook(book), rule, new Date(DAY + "T00:00:00Z"), null) } });
  const bookA = withRows(A, mk([pt(1, 120, "2026-12-12")]));
  bookA.roster.push("CX1-ZED-R", "SX1-ZED");
  const M = mirrorOf(bookA), readings = M.pricing.byProduct.salt.align;
  const at = "2026-12-13T04:00:00.000Z", at2 = "2026-12-13T05:00:00.000Z";
  const body = (tiers, more) => Object.assign({ at, product: "salt", tiers, unit: "band" }, more || {});
  const offered = Object.keys(readings).filter((c) => /-ZED$/.test(c) && readings[c].state === "move").sort();
  const pick = (codes) => Object.fromEntries(codes.map((c) => [c, { salt: readings[c].to / 100 }]));

  /* C1. THE CATALOGUE'S ROWS */
  const waitingEntry = P.tierSetEntry({ at: "2026-12-13T03:00:00.000Z", tiers: { "CX3-ZED": { salt: -0.3 } }, unit: "band" });
  const M1 = JSON.parse(J(M));
  Object.assign(M1.pricing.byProduct.salt.align, { "CX2-ZED": Object.assign({}, readings["CX2-ZED"], { why: "card", fits: [1, 2], list: 5, on: "CX2-ZED-R" }), "CX0-GONE": readings["CX2-ZED"], "SX1-ZED": readings["CX2-ZED"], "CX1-ZED-R": readings["CX2-ZED"], "CX8-ZED": Object.assign({}, readings["CX2-ZED"], { state: "odd" }) });
  const cat = MI.makerInputCatalog(M1, {}, [waitingEntry], []).align, zed = cat ? cat.rows.filter((r) => /ZED/.test(r.code)) : [];
  const lookRow = cat && cat.rows.filter((r) => r.state === "look")[0];
  const flat = JSON.parse(J(M)); flat.pricing.byProduct.salt.align = null;
  const noAl = mirrorOf(bookA, ruleAt("2026-12-08", null)), noAl2 = JSON.parse(J(M)), fixedM = JSON.parse(J(M));
  delete noAl2.pricing.byProduct.salt.inputs.policy.tierRule.align; fixedM.pricing.byProduct.salt.inputs.policy.tierRule = { fixed: true };
  const noPctM = JSON.parse(J(M)); noPctM.pricing.byProduct.salt.inputs.policy.tierRule.drift = false;
  ok(cat && cat.from === "2026-11-29" && cat.unit === "band" && J(cat.rows.map((r) => r.code)) === J(cat.rows.map((r) => r.code).sort()) && cat.rows.length === Object.keys(readings).length
    && J(zed.map((r) => r.code)) === J(["CX1-ZED", "CX2-ZED", "CX3-ZED", "CX4-ZED", "CX5-ZED", "CX6-ZED", "CX7-ZED", "CX9-ZED"])
    && zed[0].cur === -40 && zed[3].cur === -20
    && J(zed[1]) === J({ code: "CX2-ZED", state: "move", cur: 0, to: readings["CX2-ZED"].to, date: "2026-12-07", qty: 5, paid: 425, old: false })
    && J(zed[2]) === J({ code: "CX3-ZED", state: "move", cur: 0, to: readings["CX3-ZED"].to, date: "2026-12-07", qty: 5, paid: 430, old: false, waiting: true })
    && zed[5].state === "none" && zed[5].to === null && zed[7].old === true && lookRow && ["median", "card"].includes(lookRow.why) && cat.rows.every((r) => r.state === "look" || !("why" in r))
    && cat.rows.every((r) => Object.keys(r).every((k) => ["code", "state", "cur", "to", "date", "qty", "paid", "old", "why", "waiting"].includes(k)))
    && readings["CX2-ZED"].rid === "z2a" && MI.makerInputCatalog(flat, {}, [], []).align === null && MI.makerInputCatalog(noAl, {}, [], []).align === null && MI.makerInputCatalog(noAl2, {}, [], []).align === null && MI.makerInputCatalog(fixedM, {}, [], []).align === null && MI.makerInputCatalog(noPctM, {}, [], []).align === null,
    "C1 the catalogue carries each roster customer's reading by code, in order, as eight fields (the code, the state, their %, the % offered or none, the order's day, size and price, and old), why on a held row alone, and waiting where a % of theirs already waits under Approve; no row id, run, card stamp or account crosses, nor a reading for a code off the roster, a supplier, a resale account or a state it does not know; a book with no readings, no align rule, no band or no % carries none: " + J({ from: cat && cat.from, zed, lookRow }));

  /* C2. ONE ENTRY OF MANY CUSTOMERS */
  const two = ["CX2-ZED", "CX4-ZED"], sent = MI.makerAlign(body(pick(two)), M), viaRoute = MI.makerTierSet(body(pick(two)), M, []);
  const near = MI.makerAlign(body({ "CX2-ZED": { salt: readings["CX2-ZED"].to / 100 + 1e-9 } }), M);
  ok(offered.length >= 5 && sent.entry && !sent.error && sent.entry.type === "TIER" && sent.entry.party === null && sent.entry.status === "tierset" && sent.entry.at === at
    && J(sent.entry.payload) === J({ mode: "tierset", tiers: pick(two), unit: "band" }) && J(viaRoute.entry) === J(sent.entry)
    && sent.draft.collection === "tierset" && J(sent.draft.row) === J({ tiers: pick(two), unit: "band" })
    && J(sent.draft.flags) === J(["CX2-ZED's salt moves from 0% lift to " + (-readings["CX2-ZED"].to) + "% off.", "CX4-ZED's salt moves from 20% off to " + (-readings["CX4-ZED"].to) + "% off."])
    && near.entry && near.entry.payload.tiers["CX2-ZED"].salt === readings["CX2-ZED"].to / 100,
    "C2 the ticked customers travel as ONE entry of the Their % road, no party, the figures the mirror's own to the hundredth, and the drafter reads it as one tierset that says each customer's move; the tier-set route hands a body that carries `tiers` to it: " + J({ entry: sent.entry, draft: sent.draft, error: sent.error }));

  /* C3. EACH REFUSAL */
  const err = (b, m = M, pending = []) => { const r = MI.makerAlign(b, m, pending); return r.error ? r.error + (r.twin ? " [twin]" : "") + (r.restate ? " [restate]" : "") : null; };
  const cys = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => ["CY" + i + "-ZED", { salt: 0 }]));
  const one = pick(["CX2-ZED"]), many = cys(101), hundred = cys(100);
  const WHO = "Choose customers on the roster, not a resale account or a supplier.", SHAPE = "An align input sets one % a customer, on its own book.", COUNT = "Tick 1 to 100 customers.";
  const moved = (c) => c + "'s reading has moved since this list was drawn. Nothing was sent; the list is read again. [restate]";
  const keepCode = Object.keys(readings).filter((c) => readings[c].state === "keep")[0], lookCode = Object.keys(readings).filter((c) => readings[c].state === "look")[0];
  const refusals = [
    err(body(one, { code: "CX2-ZED" })), err(Object.assign(body(one), { at: "2026-12-13 04:00" })), err(body(one), {}), err(Object.assign(body(one), { product: "oilx" })), err(body(one), flat), err(body(one), fixedM),
    err(body({})), err(body(many)), err(body([one])), err(body(hundred)), err(Object.assign(body(one), { unit: "pct" })), err(Object.assign(body(one), { unit: undefined })),
    err(body({ "CX0-GONE": { salt: -0.4 } })), err(body({ "CX1-ZED-R": { salt: -0.4 } })), err(body({ "SX1-ZED": { salt: -0.4 } })),
    err(body({ "CX2-ZED": -0.4 })), err(body({ "CX2-ZED": { salt: -0.4, oil: 0 } })), err(body({ "CX2-ZED": { oil: -0.4 } })), err(body({ "CX2-ZED": { salt: "-0.4" } })), err(body({ "CX2-ZED": { salt: null } })), err(body({ "CX2-ZED": null })),
  ];
  const twin = err(Object.assign(body(pick(["CX2-ZED", "CX3-ZED"])), { at: at2 }), M, [waitingEntry]), retry = err(Object.assign(body(pick(["CX3-ZED"])), { at: waitingEntry.at }), M, [waitingEntry]), other = err(body(one), M, [waitingEntry]);
  const otherBook = err(body(one), M, [P.tierSetEntry({ at: "2026-12-13T03:00:00.000Z", tiers: { "CX2-ZED": { oil: 0.1 } }, unit: "band" })]), otherKind = err(body(one), M, [{ at: "2026-12-13T03:00:00.000Z", payload: { mode: "note", tiers: { "CX2-ZED": { salt: 0.1 } } } }]);
  const half = JSON.parse(J(M)), far = JSON.parse(J(M)); half.pricing.byProduct.salt.align["CX2-ZED"].to = -40.5; far.pricing.byProduct.salt.align["CX2-ZED"].to = 250;
  const bent = [err(body({ "CX2-ZED": { salt: -0.405 } }), half), err(body({ "CX2-ZED": { salt: 2.5 } }), far)];
  const stale = [err(body({ "CX2-ZED": { salt: readings["CX2-ZED"].to / 100 + 0.05 } })), err(body({ [keepCode]: { salt: readings[keepCode].cur / 100 } })), err(body({ [lookCode]: { salt: readings[lookCode].to / 100 } })),
    err(body({ "CX6-ZED": { salt: 0 } })), err(body({ "CX8-ZED": { salt: 0 } })), err(body(Object.assign({}, one, { "CX4-ZED": { salt: 0.11 } })))];
  ok(J(refusals) === J(["An align input carries only its timestamp, book, customers and unit.", "An align input needs its canonical request timestamp.", "The Desk mirror is being seeded.", "Choose an active product.", "This book has no last order to align to.", "This book has no last order to align to.",
    COUNT, COUNT, COUNT, WHO, "This Salt Admin page is out of date and sends the old unit for a %. Reload Salt Admin and send it again.", "This Salt Admin page is out of date and sends the old unit for a %. Reload Salt Admin and send it again.",
    WHO, WHO, WHO, SHAPE, SHAPE, SHAPE, SHAPE, SHAPE, SHAPE])
    && twin === "CX3-ZED's % is already waiting under Approve. Decide that one first. [twin]" && retry === null && other === null && otherBook === null && otherKind === null && J(bent) === J([moved("CX2-ZED"), moved("CX2-ZED")])
    && J(stale) === J([moved("CX2-ZED"), moved(keepCode), moved(lookCode), moved("CX6-ZED"), moved("CX8-ZED"), moved("CX4-ZED")]) && keepCode && lookCode,
    "C3 each refusal in its order: a stray key, a loose timestamp, a mirror not seeded, a book not active, a book with no readings, none, 101 or a list of customers, the old unit or none, a code off the roster, a resale account, a supplier, and a customer's figure that is not one number on its own book; 100 customers pass the count; a customer whose % already waits is a twin (not the entry's own retry, another customer, a % of theirs on another book, or an entry of another kind); and a figure the mirror does not offer at that moment is refused as moved, whether it is another figure, a customer who keeps, one held for a look, one with no fit, one with no order, one wrong among a right one, or a reading the mirror holds off a whole % or out of the book's range: " + J({ refusals, twin, retry, other, otherBook, otherKind, stale, bent }));

  /* C4. THE FORM FOR ONE CUSTOMER IS AS IT WAS */
  const single = MI.makerTierSet({ at, code: "CX2-ZED", product: "salt", tier: -0.15, unit: "band" }, M), cleared = MI.makerTierSet({ at, code: "CX1-ZED", product: "salt", tier: null, unit: "band" }, M);
  ok(single.entry && single.entry.party === "CX2-ZED" && J(single.entry.payload) === J({ mode: "tierset", tiers: { "CX2-ZED": { salt: -0.15 } }, unit: "band" }) && cleared.entry && cleared.entry.payload.tiers["CX1-ZED"].salt === null
    && MI.makerTierSet({ at, code: "CX2-ZED", product: "salt", tier: -0.15, unit: "band", note: "x" }, M).error === "A % input carries only its timestamp, code, product, % and unit."
    && MI.makerTierSet({ at, code: "CX2-ZED", product: "salt", tier: -0.15, unit: "band", tiers: one }, M).error === "An align input carries only its timestamp, book, customers and unit.",
    "C4 the form for one customer is as it was: any % in the book's range for one code, a null that clears it, and its own refusal of a stray key; a body that carries both a code and `tiers` is an align input, refused: " + J({ single: single.entry, cleared: cleared.entry && cleared.entry.payload }));

  /* C6. READINGS THAT TRAIL THE BOOK (Fable's review M1): the snapshot carries the revision it was computed at, and a book read at a newer one is stale */
  const staleM = JSON.parse(J(M)), levelM = JSON.parse(J(M)); staleM.pricing.v = "v0"; levelM.pricing.v = "v1";
  const STALE = "Something was booked since these readings were taken. Nothing was sent; they are read again within minutes.";
  const catS = MI.makerInputCatalog(staleM, {}, [], []).align, catL = MI.makerInputCatalog(levelM, {}, [], []).align, cat0 = MI.makerInputCatalog(M, {}, [], []).align;
  const stales = [err(body(one), staleM), err(body({}), staleM), err(body({ "CX2-ZED": { salt: 0.9 } }), staleM), err(Object.assign(body(one), { product: "oilx" }), staleM), err(body(one), levelM)];
  ok(J(stales) === J([STALE + " [restate]", STALE + " [restate]", STALE + " [restate]", "Choose an active product.", null])
    && catS && catS.stale === true && J(catS.rows) === J(cat0.rows) && catL && !("stale" in catL) && !("stale" in cat0) && cat0.rows.length > 5,
    "C6 readings taken at an older revision than the book read now are stale: a Send against them is refused as one to read again, whatever it carries, and the catalogue says stale beside the same rows; readings level with the book, and a mirror whose snapshot carries no revision, are not: " + J({ stales, stale: catS && catS.stale, level: catL && catL.stale }));

  /* C7. AN ENTRY HIS APPROVE HAS BOOKED WAITS NO LONGER (Fable's review M2): the book says which drafts it holds, though each stays unmarked until the night */
  const bookedM = JSON.parse(J(M)), otherM = JSON.parse(J(M)); bookedM.booked = [waitingEntry.at]; otherM.booked = ["2026-12-13T02:00:00.000Z"];
  const both = Object.assign(body(pick(["CX2-ZED", "CX3-ZED"])), { at: at2 });
  const rowOf = (m) => MI.makerInputCatalog(m, {}, [waitingEntry], []).align.rows.filter((r) => r.code === "CX3-ZED")[0];
  ok(err(both, bookedM, [waitingEntry]) === null && err(both, otherM, [waitingEntry]) === "CX3-ZED's % is already waiting under Approve. Decide that one first. [twin]" && err(both, M, [waitingEntry]) === err(both, otherM, [waitingEntry])
    && rowOf(M).waiting === true && rowOf(otherM).waiting === true && !("waiting" in rowOf(bookedM)),
    "C7 a % entry the book already holds as booked waits no longer: its customers are offered again in the catalogue and a new list may name them; an entry the book does not hold still waits, whatever else is booked: " + J({ booked: err(both, bookedM, [waitingEntry]), other: err(both, otherM, [waitingEntry]), rows: [rowOf(M), rowOf(otherM), rowOf(bookedM)] }));

  /* C5. THE REAL DESK WORKER BEHIND THE BRIDGE */
  {
    const { DatabaseSync } = await import("node:sqlite");
    const db = new DatabaseSync(":memory:");
    try {
      for (const file of readdirSync(join(REPO, "migrations")).filter((f) => /^[0-9]+_.*[.]sql$/.test(f)).sort()) db.exec(readFileSync(join(REPO, "migrations", file), "utf8"));
      const d1 = { batch(statements) {
        db.exec("BEGIN IMMEDIATE");
        try { const r = statements.map((s) => s.run()); db.exec("COMMIT"); return r; } catch (e) { db.exec("ROLLBACK"); throw e; }
      }, prepare(sql) {
        const st = db.prepare(sql);
        const bound = (a) => ({ run() { return { meta: { changes: Number(st.run(...a).changes) } }; }, first() { return st.get(...a) || null; }, all() { return { results: st.all(...a) }; } });
        return Object.assign(bound([]), { bind: (...a) => bound(a) });
      } };
      for (const [k, v] of Object.entries({ ...M.state, PRICING: M.pricing })) db.prepare("INSERT OR REPLACE INTO state(key,doc) VALUES (?,?)").run(k, J(v));
      db.prepare("INSERT OR REPLACE INTO snapshot(one,v,stamped) VALUES (1,'align-fixture',NULL)").run();
      const key = "counter-maker-test-key-0123456789abcdef", deskEnv = { COUNTER_MAKER_KEY: key, SALT_QUEUE: new KV(), SALT_LEDGER: d1 };
      const call = async (b, headers = { "X-Counter-Maker-Key": key }) => { const r = await worker.fetch(new Request("https://desk.test/_internal/maker/inputs/tier-set", { method: "POST", headers, body: J(b) }), deskEnv, { waitUntil() {} }); return [r.status, await r.json().catch(() => null)]; };
      const drafts = () => db.prepare("SELECT id,collection,status,row FROM draft").all();
      const three = offered.slice(0, 3), bodyA = body(pick(three));
      const noKey = await call(bodyA, {});
      const first = await call(bodyA), d1st = drafts();
      const again = await call(bodyA), d2nd = drafts();
      const rest = offered.slice(3, 5);
      const twinCall = await call(Object.assign(body(pick([three[0], rest[0]])), { at: at2 }));
      const movedCall = await call(Object.assign(body({ [rest[0]]: { salt: readings[rest[0]].to / 100 + 0.05 } }), { at: at2 }));
      const badCall = await call(Object.assign(body({}), { at: at2 }));
      const after = drafts();
      const next = await call(Object.assign(body(pick(rest)), { at: at2 })), last = drafts();
      const singleCall = await call({ at: "2026-12-13T06:00:00.000Z", code: "CX6-ZED", product: "salt", tier: -0.05, unit: "band" });
      /* the snapshot trails the mirror: the same list is refused as one to read again, and nothing is drafted */
      db.prepare("INSERT OR REPLACE INTO state(key,doc) VALUES (?,?)").run("PRICING", J(Object.assign({}, M.pricing, { v: "an-older-read" })));
      const staleCall = await call(Object.assign(body(pick([rest[1]])), { at: "2026-12-13T07:00:00.000Z" })), dStale = drafts().length;
      ok(noKey[0] === 404 && first[0] === 200 && first[1].ok === true && d1st.length === 1 && d1st[0].collection === "tierset" && d1st[0].status === "pending"
        && J(JSON.parse(d1st[0].row)) === J({ tiers: pick(three), unit: "band" })
        && again[0] === 200 && again[1].ok === true && again[1].queued === false && d2nd.length === 1
        && twinCall[0] === 409 && twinCall[1].twin === true && twinCall[1].error === three[0] + "'s % is already waiting under Approve. Decide that one first."
        && movedCall[0] === 409 && movedCall[1].restate === true && badCall[0] === 400 && after.length === 1
        && next[0] === 200 && last.length === 2 && J(JSON.parse(last[1].row).tiers) === J(pick(rest)) && singleCall[0] === 200 && dStale === 3
        && staleCall[0] === 409 && staleCall[1].restate === true && staleCall[1].error === STALE,
        "C5 through the real Desk Worker an align input needs the bridge key, lands as ONE pending tierset draft of three customers, and a retry under the same stamp lands once; a second list naming a customer already waiting answers 409 as a twin, a figure the mirror does not offer 409 as moved, an empty list 400, and none of the three drafts anything; the customers left then go as a second entry, and the form for one customer still lands; once the snapshot trails the mirror a list is answered 409 to read again and drafts nothing: " + J({ noKey: noKey[0], first, again, twinCall, movedCall, badCall: badCall[0], staleCall, n: [d1st.length, d2nd.length, after.length, last.length, dStale] }));
    } finally { db.close(); }
    const kept = { path: "/all/maker/inputs/tier-set", body: body(pick(two)) };
    ok(P.vaultPendingOk(kept) && !P.vaultPendingOk({ path: "/all/maker/inputs/tier-set", body: body({ "not a code": { salt: 0 } }) }) && !P.vaultPendingOk({ path: "/all/maker/inputs/tier-set", body: Object.assign(body(pick(two)), { names: ["x"] }) }),
      "C5.2 the phone may keep an align entry it has not yet heard back on, as it keeps any % entry: codes and figures alone, and never a key that is not a code or a field that is not its own: " + J(kept));
  }

  /* ---- SALT ADMIN ---- */
  {
    const row = (code, state, cur, to, more) => Object.assign({ code, state, cur, to, date: "2026-12-07", qty: 5, paid: 425, old: false }, more || {});
    const rowsAll = () => [row("CX1-ZED", "keep", -40, -40), row("CX2-ZED", "move", 0, -40), row("CX3-ZED", "move", -20, -10, { paid: 455 }), row("CX4-ZED", "move", 30, 25, { date: "2026-11-20", qty: 1, paid: 135, old: true }),
      row("CX5-ZED", "move", -20, -35, { waiting: true }), row("CX6-ZED", "look", -40, -35, { why: "median" }), row("CX7-ZED", "look", -10, -20, { why: "card" }), row("CX8-ZED", "none", 0, null, { paid: 5 }), row("CX9-ZED", "keep", 0, 0, { waiting: true })];
    const state = { market: { day: "2026-12-22", k: 0, on: true, why: "Median 140 at 1 unit.", dynamic: { one: 140, f: 1.166667, centre: 120, lo: 100, hi: 140 } }, marketSizes: [0.5, 1, 6.25, 12.5], marketPoints: [{ q: 1, price: 120, from: "2026-12-20" }], marketWaiting: [],
      align: { from: "2026-11-29", unit: "band", rows: rowsAll() } };
    const open = async (o = {}) => {
      const p = await richOwnerPage({ pageWork, bare: true, inputsAnswer: (j) => { Object.assign(j.catalog, JSON.parse(J(state))); return j; }, ...o });
      await p.work.quiet(); enter(p.d, "shop", "market"); await p.work.quiet(); return p;
    };
    const box = (p) => p.d.querySelector("#makerMarket [data-align]");
    const group = (p, k) => box(p).querySelector('[data-align-group="' + k + '"]');
    const rowsOf = (p, k) => (group(p, k) ? [...group(p, k).querySelectorAll("[data-align-row]")].map((r) => [r.getAttribute("data-align-row"), text(r.querySelector(".amb-setting__name")), text(r.querySelector(".amb-setting__value"))]) : null);
    const heads = (p) => [...box(p).querySelectorAll("[data-align-group]")].map((g) => [g.getAttribute("data-align-group"), text(g.querySelector(".amb-settings__head"))]);
    const count = (p) => text(box(p).querySelector("[data-align-count]"));
    const picks = (p) => [...box(p).querySelectorAll('[data-act="market.align-pick"]')];
    const ticked = (p) => picks(p).filter((s) => s.checked).map((s) => s.getAttribute("data-key"));
    const answer = (p) => text(box(p).querySelector(".aanswer"));
    const twinSay = "CX2-ZED's % is already waiting under Approve. Decide that one first.";
    const tierPosts = (p) => p.posts.filter((x) => x.route === "/all/maker/inputs/tier-set");
    const tick = async (p, code) => { const sw = picks(p).filter((s) => s.getAttribute("data-key") === code)[0]; sw.click(); await p.work.quiet(); };
    const kept = (p) => p.w.localStorage.getItem("saltMakerPending:/all/maker/inputs/tier-set");

    /* U1. THE GROUPS AND THEIR WORDS */
    const p1 = await open();
    const g1 = { now: rowsOf(p1, "now"), old: rowsOf(p1, "old"), wait: rowsOf(p1, "wait"), held: rowsOf(p1, "held") };
    ok(box(p1) && text(box(p1).querySelector("h3")) === "Align Their % to the last order"
      && text(box(p1).querySelector("[data-align-lead]")) === "The % that gives what each customer paid for their newest order, on your points as they stand. Tick the ones to change: one Send, one Approve."
      && J(heads(p1)) === J([["now", "To align"], ["old", "Last bought before 29 Nov 2026"], ["wait", "Waiting under Approve"], ["held", "Held for a look"]])
      && J(g1.now) === J([["CX2-ZED", "CX2-ZED \u00b7 425 for 5 units, 07 Dec 2026", "0% to \u221240%"], ["CX3-ZED", "CX3-ZED \u00b7 455 for 5 units, 07 Dec 2026", "\u221220% to \u221210%"]])
      && J(g1.old) === J([["CX4-ZED", "CX4-ZED \u00b7 135 for 1 unit, 20 Nov 2026", "+30% to +25%"]])
      && J(g1.wait) === J([["CX5-ZED", "CX5-ZED \u00b7 425 for 5 units, 07 Dec 2026", "\u221220% to \u221235%"], ["CX9-ZED", "CX9-ZED \u00b7 425 for 5 units, 07 Dec 2026", "Waiting"]])
      && J(g1.held) === J([["CX6-ZED", "CX6-ZED \u00b7 425 for 5 units, 07 Dec 2026", "Median then differs"], ["CX7-ZED", "CX7-ZED \u00b7 425 for 5 units, 07 Dec 2026", "Their % changed since"], ["CX8-ZED", "CX8-ZED \u00b7 5 for 5 units, 07 Dec 2026", "No % gives it"]])
      && /Their newest order is older than the % they hold now\. Tick one only if you want it in\./.test(text(group(p1, "old")))
      && /Nothing is offered for these: the order does not read back as that day stood, or no % gives what they paid\./.test(text(group(p1, "held")))
      && count(p1) === "None ticked. 1 customer already matches their last order." && picks(p1).length === 3 && group(p1, "wait").querySelectorAll("input").length === 0 && group(p1, "held").querySelectorAll("input").length === 0
      && [...box(p1).querySelectorAll("[data-align-row] .acode")].every((n) => n.getAttribute("data-who") === n.textContent),
      "U1 under the points Shop > Market lists the readings in four groups, each row the code, what they paid, for how much and when, and the move in words: to align, last bought before 29 Nov 2026, waiting under Approve (no tick), and held for a look (no tick, with why); a line says how many already match: " + J({ heads: box(p1) && heads(p1), g1, count: box(p1) && count(p1) }));

    /* U2. A TICK, TICK ALL, UNTICK ALL */
    const allBtn = () => byAct(p1.d, "market.align-all");
    const t0 = ticked(p1), l0 = text(allBtn());
    await tick(p1, "CX3-ZED"); const t1 = ticked(p1), c1 = count(p1);
    await p1.click(allBtn()); const t2 = ticked(p1), c2 = count(p1), l2 = text(allBtn()), pr2 = allBtn().getAttribute("aria-pressed");
    await p1.click(allBtn()); const t3 = ticked(p1), l3 = text(allBtn());
    await tick(p1, "CX4-ZED"); const t4 = ticked(p1), c4 = count(p1);
    await tick(p1, "CX4-ZED"); const t5 = ticked(p1), c5 = count(p1);
    ok(J(t0) === "[]" && l0 === "Tick all 2" && J(t1) === J(["CX3-ZED"]) && c1 === "1 ticked. 1 customer already matches their last order." && J(t2) === J(["CX2-ZED", "CX3-ZED"]) && /^2 ticked\./.test(c2) && l2 === "Untick all" && pr2 === "true"
      && J(t3) === "[]" && l3 === "Tick all 2" && J(t4) === J(["CX4-ZED"]) && /^1 ticked\./.test(c4) && J(t5) === "[]" && /^None ticked\./.test(c5) && tierPosts(p1).length === 0,
      "U2 nothing is ticked for him; a tick counts, Tick all ticks the customers to align and leaves the older orders out, Untick all clears them, an older order takes its own tick and gives it back, and no tick sends anything: " + J({ t0, l0, t1, c1, t2, c2, l2, t3, l3, t4, c4, t5, c5, posts: tierPosts(p1).length }));

    /* U3. SEND */
    const pn = await open();
    await pn.click(byAct(pn.d, "market.align-send"));
    const none = [tierPosts(pn).length, answer(pn)];
    /* an answer lost on the way: the list is kept on the phone as it stood and goes again under its own stamp, whatever is ticked by then */
    await tick(pn, "CX2-ZED"); pn.fail.add("/all/maker/inputs/tier-set");
    await pn.click(byAct(pn.d, "market.align-send"));
    const lost = { said: answer(pn), kept: !!kept(pn), ticked: ticked(pn), posts: tierPosts(pn).length };
    pn.fail.delete("/all/maker/inputs/tier-set"); await tick(pn, "CX3-ZED");
    await pn.click(byAct(pn.d, "market.align-send")); await pn.work.quiet();
    const again = { said: answer(pn), kept: kept(pn), ticked: ticked(pn), same: tierPosts(pn).length === 2 && J(tierPosts(pn)[0].body) === J(tierPosts(pn)[1].body), tiers: tierPosts(pn)[1] && tierPosts(pn)[1].body.tiers };
    await pn.click(byAct(pn.d, "market.align-send")); await pn.work.quiet();
    const fresh = { said: answer(pn), n: tierPosts(pn).length, tiers: tierPosts(pn)[2] && tierPosts(pn)[2].body.tiers, newStamp: tierPosts(pn)[2] && tierPosts(pn)[2].body.at !== tierPosts(pn)[0].body.at, ticked: ticked(pn) };
    /* a list kept from an earlier visit (the page drawn anew since): Send carries it as it stood, and what is ticked now waits for the next Send */
    const KEY = "saltMakerPending:/all/maker/inputs/tier-set", STAMP = "2026-12-21T01:02:03.000Z";
    const pk = await open();
    pk.w.localStorage.setItem(KEY, J({ path: "/all/maker/inputs/tier-set", body: { product: "salt", tiers: { "CX2-ZED": { salt: -0.4 } }, unit: "band", at: STAMP } }));
    await tick(pk, "CX3-ZED"); await pk.click(byAct(pk.d, "market.align-send")); await pk.work.quiet();
    const visit = { said: answer(pk), kept: kept(pk), ticked: ticked(pk), n: tierPosts(pk).length, body: tierPosts(pk)[0] && tierPosts(pk)[0].body };
    /* a % kept for one customer is not a list: it is never sent in a list's place, and no list goes over it */
    const ph = await open();
    ph.w.localStorage.setItem(KEY, J({ path: "/all/maker/inputs/tier-set", body: { at: STAMP, code: "CX6-ZED", product: "salt", tier: -0.05, unit: "band" } }));
    await tick(ph, "CX3-ZED"); await ph.click(byAct(ph.d, "market.align-send")); await ph.work.quiet();
    const half = { said: answer(ph), kept: !!kept(ph), ticked: ticked(ph), n: tierPosts(ph).length };
    /* a kept list the Desk refuses when it goes again (a reading moved meanwhile): nothing stays kept, and the list is read again */
    let turned = false;
    const moved = "CX2-ZED's reading has moved since this list was drawn. Nothing was sent; the list is read again.";
    const pr = await open({ extra: (route) => (route === "/all/maker/inputs/tier-set" && turned ? { refuse: moved, status: 409, detail: { restate: true } } : undefined) });
    await tick(pr, "CX2-ZED"); pr.fail.add("/all/maker/inputs/tier-set");
    await pr.click(byAct(pr.d, "market.align-send")); await pr.work.quiet();
    pr.fail.delete("/all/maker/inputs/tier-set"); turned = true;
    const rr0 = pr.reads.filter((r) => r === "/all/maker/inputs").length, keptThen = !!kept(pr);
    await pr.click(byAct(pr.d, "market.align-send")); await pr.work.quiet();
    const turnedBack = { keptThen, said: answer(pr), kept: kept(pr), n: tierPosts(pr).length, read: pr.reads.filter((r) => r === "/all/maker/inputs").length - rr0, ticked: ticked(pr) };
    const p3 = await open();
    await tick(p3, "CX2-ZED"); await tick(p3, "CX3-ZED"); await tick(p3, "CX4-ZED");
    const readsBefore = p3.reads.filter((r) => r === "/all/maker/inputs").length;
    state.align.rows = rowsAll().map((r) => (["CX2-ZED", "CX3-ZED", "CX4-ZED"].includes(r.code) ? Object.assign(r, { waiting: true }) : r));
    await p3.click(byAct(p3.d, "market.align-send"));
    const sentPosts = tierPosts(p3), b3 = sentPosts[0] && sentPosts[0].body, readsAfter = p3.reads.filter((r) => r === "/all/maker/inputs").length;
    ok(J(none) === J([0, "Tick a customer first."]) && J(lost) === J({ said: "Not sent. Check the connection and try again.", kept: true, ticked: ["CX2-ZED"], posts: 1 })
      && J(again) === J({ said: "Sent the list kept from before, as one entry for 1 customer. Their % changes once you approve it, under Approve.", kept: null, ticked: ["CX3-ZED"], same: true, tiers: { "CX2-ZED": { salt: -0.4 } } })
      && J(fresh) === J({ said: "Sent as one entry for 1 customer. Their % changes once you approve it, under Approve.", n: 3, tiers: { "CX3-ZED": { salt: -0.1 } }, newStamp: true, ticked: [] })
      && J(visit) === J({ said: "Sent the list kept from before, as one entry for 1 customer. Their % changes once you approve it, under Approve.", kept: null, ticked: ["CX3-ZED"], n: 1, body: { product: "salt", tiers: { "CX2-ZED": { salt: -0.4 } }, unit: "band", at: STAMP } })
      && J(half) === J({ said: "An entry is half sent. Send it again or discard it first.", kept: true, ticked: ["CX3-ZED"], n: 0 })
      && J(turnedBack) === J({ keptThen: true, said: moved, kept: null, n: 2, read: 1, ticked: ["CX2-ZED"] })
      && sentPosts.length === 1 && b3 && J(Object.keys(b3).sort()) === J(["at", "product", "tiers", "unit"]) && b3.product === "salt" && b3.unit === "band" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(b3.at)
      && J(b3.tiers) === J({ "CX2-ZED": { salt: -0.4 }, "CX3-ZED": { salt: -0.1 }, "CX4-ZED": { salt: 0.25 } }) && readsAfter === readsBefore + 1
      && answer(p3) === "Sent as one entry for 3 customers. Their % changes once you approve it, under Approve." && rowsOf(p3, "now") === null && rowsOf(p3, "wait").length === 5 && J(ticked(p3)) === "[]" && kept(p3) === null,
      "U3 with none ticked Send says so and sends nothing; with three ticked it posts exactly one tier-set body, the book, the unit, a stamp and each customer's % as a fraction, says it went as one entry that changes nothing until he approves, reads the list again (the three now wait under Approve) and keeps nothing on the phone; a list whose answer was lost is kept and goes again as it stood, stamp and all, whatever is ticked by then, the tick made since standing for the next list, a new entry; a list kept from an earlier visit goes the same way; a % kept for one customer is never sent in a list's place; and a kept list the Desk refuses on its way again stays kept no longer, the list read again: " + J({ none, lost, again, fresh, visit, half, turnedBack, sentPosts, readsBefore, readsAfter, answer: box(p3) && answer(p3), wait: box(p3) && rowsOf(p3, "wait") }));
    state.align.rows = rowsAll();

    /* U4. A REFUSAL, AND NO READINGS */
    const say = "CX2-ZED's reading has moved since this list was drawn. Nothing was sent; the list is read again.";
    const p4 = await open({ extra: (route) => (route === "/all/maker/inputs/tier-set" ? { refuse: say, status: 409, detail: { restate: true } } : undefined) });
    await tick(p4, "CX2-ZED");
    const r0 = p4.reads.filter((r) => r === "/all/maker/inputs").length;
    state.align.rows = rowsAll().map((r) => (r.code === "CX2-ZED" ? Object.assign(r, { to: -35 }) : r));
    await p4.click(byAct(p4.d, "market.align-send"));
    const r1 = p4.reads.filter((r) => r === "/all/maker/inputs").length, after4 = { said: answer(p4), now: rowsOf(p4, "now"), ticked: ticked(p4), kept: kept(p4), posts: tierPosts(p4).length };
    state.align.rows = rowsAll();
    const p7 = await open({ extra: (route) => (route === "/all/maker/inputs/tier-set" ? { refuse: twinSay, status: 409, detail: { twin: true } } : undefined) });
    await tick(p7, "CX2-ZED"); await p7.click(byAct(p7.d, "market.align-send"));
    const after7 = { said: answer(p7), kept: kept(p7) };
    /* a refusal this page holds no sentence for (a 400): the Desk's own words stand, the list is read again and nothing is kept */
    const noOrder = "This book has no last order to align to.";
    const p8 = await open({ extra: (route) => (route === "/all/maker/inputs/tier-set" ? { refuse: noOrder, status: 400 } : undefined) });
    await tick(p8, "CX2-ZED"); const r80 = p8.reads.filter((r) => r === "/all/maker/inputs").length;
    await p8.click(byAct(p8.d, "market.align-send")); await p8.work.quiet();
    const after8 = { said: answer(p8), kept: kept(p8), read: p8.reads.filter((r) => r === "/all/maker/inputs").length - r80 };
    state.align = null;
    const p5 = await open(), bare5 = !box(p5) && !!p5.d.querySelector("#makerMarket [data-market-scale]");
    state.align = { from: "2026-11-29", unit: "band", rows: [row("CX1-ZED", "keep", -40, -40), row("CX6-ZED", "look", -40, -35, { why: "median" })] };
    const p6 = await open(), only6 = box(p6) && { heads: heads(p6).map((h) => h[0]), count: count(p6), send: !!byAct(p6.d, "market.align-send"), all: !!byAct(p6.d, "market.align-all") };
    state.align = { from: "2026-11-29", unit: "band", rows: [row("CX4-ZED", "move", 30, 25, { date: "2026-11-20", qty: 1, paid: 135, old: true })] };
    const p9 = await open(), old9 = box(p9) && { heads: heads(p9).map((h) => h[0]), picks: picks(p9).length, send: !!byAct(p9.d, "market.align-send"), all: !!byAct(p9.d, "market.align-all") };
    ok(after4.posts === 1 && after4.said === say && after7.said === twinSay && after7.kept === null && J(after8) === J({ said: noOrder, kept: null, read: 1 }) && r1 === r0 + 1 && after4.now && after4.now[0][2] === "0% to \u221235%" && J(after4.ticked) === "[]" && after4.kept === null
      && bare5 && only6 && J(only6) === J({ heads: ["held"], count: "None ticked. 1 customer already matches their last order.", send: false, all: false })
      && old9 && J(old9) === J({ heads: ["old"], picks: 1, send: true, all: false }),
      "U4 a refusal's own words stay over the list in plain words (a reading that moved, a customer already waiting, a book with no readings), the list is read again and shows the new reading (35 under), the tick it no longer stands for is dropped and nothing is kept on the phone; a book with no readings draws no list, a list with nothing to tick draws no Send, and one with older orders alone draws Send and no Tick all: " + J({ after4, after7, after8, r0, r1, bare5, only6, old9 }));

    /* U5. READINGS THAT TRAIL A BOOKING (Fable's review M1): the moves are drawn to read, with no tick and no Send, and a Send the Desk refuses as stale leaves the list so */
    const LATE = "Something was booked since these were read. They are read again within minutes, and the ticks return then.";
    const staleSay = "Something was booked since these readings were taken. Nothing was sent; they are read again within minutes.";
    state.align = { from: "2026-11-29", unit: "band", rows: rowsAll(), stale: true };
    const ps = await open();
    const seen = box(ps) && { heads: heads(ps), late: rowsOf(ps, "late"), picks: picks(ps).length, inputs: box(ps).querySelectorAll("input").length, send: !!byAct(ps.d, "market.align-send"), all: !!byAct(ps.d, "market.align-all"), foot: text(group(ps, "late")).includes(LATE), count: count(ps) };
    state.align = { from: "2026-11-29", unit: "band", rows: rowsAll() };
    const pt = await open({ extra: (route) => (route === "/all/maker/inputs/tier-set" ? { refuse: staleSay, status: 409, detail: { restate: true } } : undefined) });
    await tick(pt, "CX2-ZED"); await tick(pt, "CX4-ZED");
    state.align = { from: "2026-11-29", unit: "band", rows: rowsAll(), stale: true };
    await pt.click(byAct(pt.d, "market.align-send")); await pt.work.quiet();
    const turnedStale = { said: answer(pt), heads: heads(pt).map((h) => h[0]), picks: picks(pt).length, send: !!byAct(pt.d, "market.align-send"), kept: kept(pt), posts: tierPosts(pt).length };
    state.align = { from: "2026-11-29", unit: "band", rows: rowsAll() };
    ok(seen && J(seen.heads) === J([["late", "Read before the last booking"], ["wait", "Waiting under Approve"], ["held", "Held for a look"]])
      && J(seen.late) === J([["CX2-ZED", "CX2-ZED \u00b7 425 for 5 units, 07 Dec 2026", "0% to \u221240%"], ["CX3-ZED", "CX3-ZED \u00b7 455 for 5 units, 07 Dec 2026", "\u221220% to \u221210%"], ["CX4-ZED", "CX4-ZED \u00b7 135 for 1 unit, 20 Nov 2026", "+30% to +25%"]])
      && seen.picks === 0 && seen.inputs === 0 && !seen.send && !seen.all && seen.foot && seen.count === "None ticked. 1 customer already matches their last order."
      && J(turnedStale) === J({ said: staleSay, heads: ["late", "wait", "held"], picks: 0, send: false, kept: null, posts: 1 }),
      "U5 a list whose readings trail a booking draws its moves to read in a group of their own, the older orders among them, with no tick, no Tick all and no Send, and says they are read again within minutes; a Send the Desk refuses as stale leaves the list so, its words over it, the ticks dropped and nothing kept on the phone: " + J({ seen, turnedStale }));
  }
}
