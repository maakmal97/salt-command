/* test/wave1-e-cash.mjs: WAVE 1 W1-E OF THE DESK'S DATA (the plan "Desk data, Wave 1: the build plan").
 * THE NEXT 30 DAYS OF CASH. MEASURE_ENGINE.cashEvents dates every amount the book, the Counter's open orders and his own figures say will move;
 * cashPlan walks them a day at a time. A planner: nothing is written to the book, queued or priced. His figures (cash today, running costs a
 * month, a day for a cash loan) sit in the Desk queue's KV under `plan`.
 * Each check is red under its own mutation (test/wave1-e-cash.mutations.json):
 *   E1  no cash typed: the walk is a movement from nought, said so, and its lowest point still found
 *   E2  a receivable lands on its credit day net of the provision ladder; an open order whose row is on the book counts only what the
 *       receivable does not (joined by rid), never twice
 *   E3  a supplier bill for a lot still to arrive leaves on its expected day; a past expected day, or a lot received, leaves today
 *   E4  forecast sales stop at the inventory held (free now plus lots landing, the next lot's too), paid after the book's delay
 *   E5  running costs add to the monthly figure over 30 days, to 2 places
 *   E6  a cash loan with no day stands outside the walk and is listed; given a day, it moves on that day
 *   E7  the lowest point is the FIRST lowest day; after the next lot is the cash at the end of its day; booked and agreed alone are walked apart
 *   E8  the walk changes nothing it is given and answers the same twice
 *   E9  his planned lot beside a booked lot of the same book within 2 days is dropped, and a note says why
 *   E10 makerPlan's checks and the store; makerCash reads forecast sales only off a forecast measured today, and leaves closed orders out
 *   E11 the device keeps the plan to resend only in its exact shape (vaultPendingOk)
 *   E12 the Desk's roads: the bridged plan writes KV once a request and refuses a settled loan, writing nothing; the cash route reads the
 *       mirror and the plan, the Counter unread said; the practice surface answers the cash plan
 *   E13 Salt Admin draws the plan under the Week: four tiles, the notice under nought, a row a day that moves money with how sure each line
 *       is, the undated loan, and Save sends the five fields, blank as null; with no cash typed there is no notice and no warn tone
 *   E14 Fable's review: a next lot is covered first by a booked lot still on its way (whole: dropped and said; part: what is
 *       left), its goods land the book's lead after it is paid; an open order's units are the first of the forecast; small running costs
 *       add to 2 places; a loan dated past the horizon is said as after it
 * The codes are invented (rule 2 allows codes); every figure is invented. */
import MEASURE_ENGINE from "../engine/measure.mjs";
import POSITION_ENGINE from "../engine/position.mjs";
import { makerPlan, planStoreGet, planStorePut, makerCash } from "../src/maker-inputs.js";
import { handleMaker } from "../stmt/maker.js";
import { richOwnerPage, byAct } from "./maker-act.mjs";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const J = JSON.stringify;
const M = MEASURE_ENGINE;
const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
/* the owner's identity, read from the module rather than written again here */
const OWNER_ID = { email: (readFileSync(new URL("../stmt/maker.js", import.meta.url), "utf8").match(/const OWNER_EMAIL = "([^"]+)"/) || [])[1] };
const TODAY = "2026-12-20";
const day = (n) => new Date(Date.parse(TODAY + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const walk = (book, o, opening = null) => M.cashPlan(M.cashEvents(book, Object.assign({ today: TODAY, creditDays: 10 }, o)), { today: TODAY, opening });
const lineOf = (p, label) => p.rows.flatMap((r) => r.lines).filter((l) => l.label.startsWith(label));
/* a sale handed over today, unpaid: its receivable is its whole price, age nought, so the ladder takes nothing */
const handed = (rid, extra) => ({ rid, customer: "CA4-DAM", product: "salt", date: TODAY, qty: 2, total: 200, cash: 0, deliveredQty: 2, ...extra });

export async function run({ ok, pageWork, KV, worker, REPO }) {
  const guarded = async (name, body) => { try { await body(); } catch (e) { ok(false, "block " + name + " stopped on an error: " + (e && e.stack)); } };

  await guarded("E1", async () => {
    const p = walk({ customerRefunds: [{ amount: 40, party: "CA4-DAM", rid: "s1" }] }, {});
    const q = walk({ customerRefunds: [{ amount: 40, party: "CA4-DAM", rid: "s1" }] }, {}, 100);
    ok(p.known === false && p.opening === null && p.rows[0].cash === -40 && p.low.rm === -40 && p.low.day === TODAY && p.rows.length === 31
      && q.known === true && q.rows[0].cash === 60 && q.end === 60,
      "E1 no cash typed walks from nought and says so, its lowest point found; typed, it walks from the figure: " + J([p.known, p.rows[0].cash, p.low, q.rows[0].cash]));
  });

  await guarded("E2", async () => {
    const book = { sales: [handed("s10"), handed("s11", { date: day(-12), deliveredOn: day(-2) })] };
    const p = walk(book, { openOrders: [{ rid: "s10", product: "salt", day: day(3), rm: 250 }, { rid: null, product: "salt", day: day(4), rm: 90, sure: "estimate" }] });
    const rec = lineOf(p, "Receivable"), open = lineOf(p, "Open order");
    const r10 = rec.find((l) => l.rid === "s10"), r11 = rec.find((l) => l.rid === "s11");
    ok(r10 && r10.day === day(10) && r10.rm === 200 && r11 && r11.day === TODAY && r11.rm < 200 && open.length === 2
      && open.find((l) => l.rid === "s10").rm === 50 && open.find((l) => l.rid === null).rm === 90 && open.find((l) => l.rid === "s10").sure === "agreed" && open.find((l) => l.rid === null).sure === "estimate",
      "E2 a receivable on its credit day net of the ladder (an old one today, provisioned), and an open order on the book counts only what its receivable does not: " + J([rec, open]));
  });

  await guarded("E3", async () => {
    const book = { purchases: [
      { rid: "p1", supplier: "SA5-BTR", product: "salt", date: day(-1), qty: 10, total: 500, cash: 0, receivedQty: 0, expectedOn: day(6) },
      { rid: "p2", supplier: "SA5-BTR", product: "salt", date: day(-9), qty: 10, total: 300, cash: 0, receivedQty: 0, expectedOn: day(-2) },
      { rid: "p3", supplier: "SA5-BTR", product: "salt", date: day(-3), qty: 5, total: 120, cash: 0, receivedQty: 5, receivedOn: day(-1) }] };
    const bills = lineOf(walk(book, {}), "Supplier bill");
    const at = (rid) => (bills.find((l) => l.rid === rid) || {}).day;
    ok(bills.length === 3 && at("p1") === day(6) && at("p2") === TODAY && at("p3") === TODAY && bills.every((l) => l.sure === "booked"),
      "E3 a lot still to arrive is billed on its expected day; a past expected day and a lot received bill today: " + J(bills));
  });

  await guarded("E4", async () => {
    const book = { purchases: [{ rid: "p1", supplier: "SA5-BTR", product: "salt", date: day(-1), qty: 4, total: 200, cash: 200, receivedQty: 0, expectedOn: day(5) }] };
    const p = walk(book, { expected: { salt: { perDay: 2, price: 50, payDelay: 1, free: 3 } } });
    const ex = lineOf(p, "Expected sales"), units = ex.reduce((a, l) => a + l.units, 0);
    ok(Math.abs(units - 7) < 1e-9 && ex[0].day === day(2) && ex[0].rm === 100 && ex[1].units === 1 && ex.every((l) => l.sure === "estimate")
      && ex.some((l) => l.day === day(6)),
      "E4 forecast sales stop at the free units and the lot landing, each paid a day after it is sold: " + J(ex.map((l) => [l.day, l.units, l.rm])));
  });

  await guarded("E5", async () => {
    const p = walk({}, { plan: { run: 350.01 } });
    const run = lineOf(p, "Running costs"), sum = +run.reduce((a, l) => a + l.rm, 0).toFixed(2);
    ok(run.length === 30 && sum === 350.01 && run[0].day === day(1) && run.every((l) => l.sure === "plan"),
      "E5 running costs add to the month's figure over 30 days, to 2 places: " + J([run.length, sum]));
  });

  await guarded("E6", async () => {
    const loans = [{ rid: "l003", form: "cash", direction: "out", party: "CS6-PER", status: "open", valueRM: 175, repaid: [{ rm: 25 }] },
      { rid: "l004", form: "cash", direction: "in", party: "CM4-TO", status: "open", valueRM: 300 },
      { rid: "l005", form: "cash", direction: "in", party: "CM4-TO", status: "settled", valueRM: 80 }, { rid: "l006", form: "salt", direction: "in", party: "CM4-TO", status: "open", valueKg: 1 }];
    const a = walk({ loans }, {}), b = walk({ loans }, { plan: { loanDays: { l004: day(7) } } });
    const owed = lineOf(b, "Loan you owe");
    ok(a.undated.length === 2 && a.undated.find((u) => u.rid === "l003").rm === 150 && a.undated.find((u) => u.rid === "l004").dir === "out" && a.outAll === 0 && a.inAll === 0
      && owed.length === 1 && owed[0].day === day(7) && owed[0].rm === 300 && b.undated.length === 1,
      "E6 an undated cash loan stands outside the walk and is listed, what is left of it; dated, it moves that day: " + J([a.undated, owed]));
  });

  await guarded("E7", async () => {
    /* opening 100; forecast sales of 10 on days 1 to 3 (two units free, one landing on day 3); a bill of 150 on day 3; the next lot of 300 on day 4, of another book, so the salt lot on its way does not cover it */
    const book = { purchases: [{ rid: "p1", supplier: "SA5-BTR", product: "salt", date: day(-1), qty: 1, total: 150, cash: 0, receivedQty: 0, expectedOn: day(3) }] };
    const p = walk(book, { nextLot: { book: "oil", day: day(4), rm: 300 }, openOrders: [{ rid: null, product: "salt", day: day(2), rm: 100 }],
      expected: { salt: { perDay: 1, price: 10, payDelay: 0, free: 2 } } }, 100);
    const q = walk({ customerRefunds: [{ amount: 50, party: "CA4-DAM", rid: "s1" }] }, { openOrders: [{ rid: null, product: "salt", day: day(2), rm: 50 }, { rid: null, product: "salt", day: day(3), rm: -1 }] }, 50);
    ok(p.low.day === day(4) && p.low.rm === -220 && p.nextLot.day === day(4) && p.nextLot.after === -220 && p.nextLot.rm === 300 && p.under.day === day(4)
      && p.lowSure.rm === 50 && p.lowSure.day === day(3) && q.low.day === TODAY && q.low.rm === 0,
      "E7 the lowest point is the first lowest day, the cash after the next lot its day's end, booked and agreed walked apart from the estimate: " + J([p.low, p.nextLot, p.lowSure, q.low]));
  });

  await guarded("E8", async () => {
    const book = { sales: [handed("s10")], purchases: [{ rid: "p1", supplier: "SA5-BTR", product: "salt", date: day(-1), qty: 4, total: 200, cash: 0, receivedQty: 0, expectedOn: day(5) }],
      loans: [{ rid: "l004", form: "cash", direction: "in", party: "CM4-TO", status: "open", valueRM: 300 }], customerRefunds: [{ amount: 20, party: "CA4-DAM", rid: "s1" }] };
    const opts = { today: TODAY, creditDays: 10, plan: { run: 90, loanDays: { l004: day(8) }, lots: [{ book: "salt", units: 3, rate: 40, day: day(20) }, { book: "salt", units: 1, rate: 40, day: day(25) }] },
      openOrders: [{ rid: null, product: "salt", day: day(2), rm: 100 }], expected: { salt: { perDay: 1, price: 50, payDelay: 0, free: 2 } } };
    const deep = (o) => { Object.freeze(o); Object.values(o).forEach((v) => { if (v && typeof v === "object" && !Object.isFrozen(v)) deep(v); }); return o; };
    const before = J([book, opts]);
    deep(book); deep(opts);
    const a = M.cashPlan(M.cashEvents(book, opts), { today: TODAY, opening: 500 }), b = M.cashPlan(M.cashEvents(book, opts), { today: TODAY, opening: 500 });
    ok(J(a) === J(b) && J([book, opts]) === before && a.rows.length === 31,
      "E8 the walk changes nothing it is given and answers the same twice");
  });

  await guarded("E9", async () => {
    const book = { purchases: [{ rid: "p1", supplier: "SA5-BTR", product: "salt", date: day(-1), qty: 4, total: 200, cash: 200, receivedQty: 0, expectedOn: day(5) }] };
    const ev = M.cashEvents(book, { today: TODAY, plan: { lots: [{ book: "salt", units: 3, rate: 40, day: day(6) }, { book: "salt", units: 2, rate: 40, day: day(12) }, { book: "oil", units: 2, rate: 10, day: day(6) }] } });
    const planned = ev.cout.filter((l) => l.label === "Planned lot");
    ok(planned.length === 2 && planned.some((l) => l.book === "salt" && l.day === day(12)) && planned.some((l) => l.book === "oil")
      && ev.notes.length === 1 && ev.notes[0].book === "salt" && ev.notes[0].day === day(6),
      "E9 a planned lot within 2 days of a booked one of the same book is dropped and said; another book's or a later day's stands: " + J([planned, ev.notes]));
  });

  await guarded("E10", async () => {
    const at = "2026-12-20T02:00:00.000Z";
    const book = { version: 1, state: { PROD_ORDER: ["salt"], loans: [{ rid: "l004", form: "cash", direction: "in", party: "CM4-TO", status: "open", valueRM: 300 },
      { rid: "l005", form: "cash", direction: "in", party: "CM4-TO", status: "settled", valueRM: 80 }] } };
    const f = (b) => makerPlan(Object.assign({ at, cash: null, run: null, loan: null, loanDay: null }, b), book, TODAY).error;
    const faults = [f({ cash: -1 }), f({ cash: 10000001 }), f({ run: 100001 }), f({ cash: 1.005 }), f({ cash: "9" }), f({ loan: "l005", loanDay: day(3) }), f({ loan: "l004", loanDay: day(-1) }),
      f({ loanDay: day(2) }), makerPlan({ at, cash: 1, run: null, loan: null }, book, TODAY).error, f({ extra: 1 })];
    const good = makerPlan({ at, cash: 4200.5, run: 350, loan: "l004", loanDay: day(9) }, book, TODAY);
    const store = new Map(), kv = { get: async (k) => (store.has(k) ? JSON.parse(store.get(k)) : null), put: async (k, v) => { store.set(k, v); } };
    await planStorePut(kv, good, TODAY);
    const kept1 = await planStoreGet(kv);
    await planStorePut(kv, { cash: 4200.5, run: null, loan: "l004", loanDay: null, at }, day(1));
    const kept2 = await planStoreGet(kv);
    const F = { today: TODAY, creditDays: 10, books: { salt: { use7: 14, price60: 50, payDelay: 0, free: 4, nextLot: { day: day(3), units: 10, rm: 400 } },
      oil: { use7: 0, price60: null, payDelay: 0, free: 0, lead: 2, nextLot: { day: day(9), units: 5, rm: 250 } } } };
    const cbook = { version: 1, state: { PROD_ORDER: ["salt", "oil"], FORECAST: F, loans: [{ rid: "l007", form: "cash", direction: "in", party: "CM4-TO", status: "open", valueRM: 60 }] },
      sales: [], purchases: [], customerRefunds: [] };
    const orders = [{ status: "acknowledged", product: "salt", total: 90, paid: 10, credit: 5, wantBy: day(4) }, { status: "placed", product: "salt", total: 40, slot: day(6) + "T10:00" },
      { status: "cancelled", product: "salt", total: 500 }, { status: "done", product: "salt", total: 500 }, { status: "declined", product: "salt", total: 500 }];
    const fresh = makerCash(cbook, orders, { cash: 100, run: null, loanDays: {} }, TODAY);
    const stale = makerCash({ ...cbook, state: { ...cbook.state, FORECAST: { ...F, today: day(-1) } } }, orders, null, TODAY);
    const ex = (r) => r.rows.flatMap((x) => x.lines).filter((l) => l.label === "Expected sales").length;
    const op = fresh.rows.flatMap((x) => x.lines).filter((l) => l.label === "Open order");
    const lots = fresh.rows.flatMap((x) => x.lines).filter((l) => l.label === "Next lot");
    ok(faults.every((x) => typeof x === "string" && x.length > 0) && !good.error && kept1.cash === 4200.5 && kept1.cashOn === TODAY && kept1.run === 350 && kept1.loanDays.l004 === day(9)
      && kept2.run === null && kept2.cashOn === TODAY && !("l004" in kept2.loanDays)
      && ex(fresh) === 7 && ex(stale) === 0 && fresh.nextLot && fresh.nextLot.day === day(3) && stale.nextLot === null && op.length === 2 && op[0].rm === 75 && op[0].day === day(4) && op[0].sure === "agreed"
      && op[1].rm === 40 && op[1].day === day(6) && op[1].sure === "estimate" && lots.length === 2 && lots[1].book === "oil" && lots[1].day === day(9)
      && fresh.loans.length === 1 && fresh.loans[0].rid === "l007" && fresh.undated.length === 1 && fresh.undated[0].rid === "l007"
      && makerPlan({ at, cash: null, run: null, loan: "l004", loanDay: null }, { version: 1, state: { PROD_ORDER: ["salt"] }, loans: book.state.loans }, TODAY).error
      && fresh.known && !stale.known,
      "E10 his figures are to 2 places in bounds, a day for an open cash loan alone; the store keeps the typed day; the plan reads forecast sales and the next lot only off today's forecast, and leaves closed orders out: "
      + J([faults, kept1, kept2, ex(fresh), ex(stale), op, lots, fresh.loans, fresh.undated]));
  });

  const P = "/all/maker/inputs/plan", AT = "2026-12-20T02:00:00.000Z";
  await guarded("E11", async () => {
    const keep = (r) => POSITION_ENGINE.vaultPendingOk(JSON.parse(J(r)), () => false), base = { at: AT, cash: 100, run: null, loan: null, loanDay: null };
    const kept = [keep({ path: P, body: base }), keep({ path: P, body: { ...base, loan: "l004", loanDay: day(3), run: 20.5 } })];
    const refused = [keep({ path: P, body: { ...base, x: 1 } }), keep({ path: P, body: { at: AT, cash: 1, run: null, loan: null } }), keep({ path: P, body: { ...base, cash: "1" } }),
      keep({ path: P, body: { ...base, at: "yesterday" } }), keep({ path: P, body: { ...base, loan: "s12" } }), keep({ path: P, body: { ...base, loanDay: "tomorrow" } }),
      keep({ path: "/vault/inputs/plan", body: base }), keep({ path: P, body: base, extra: 1 })];
    ok(kept.every((x) => x === true) && refused.every((x) => x === false), "E11 the plan is kept to resend only in its exact shape, at its own path: " + J([kept, refused]));
  });

  await guarded("E12", async () => {
    const { DatabaseSync } = await import("node:sqlite");
    const db = new DatabaseSync(":memory:");
    for (const file of readdirSync(join(REPO, "migrations")).filter((f) => /^[0-9]+_.*[.]sql$/.test(f)).sort()) db.exec(readFileSync(join(REPO, "migrations", file), "utf8"));
    const d1 = { batch(statements) { db.exec("BEGIN IMMEDIATE"); try { const r = statements.map((s) => s.run()); db.exec("COMMIT"); return r; } catch (e) { db.exec("ROLLBACK"); throw e; } },
      prepare(sql) { const st = db.prepare(sql);
        const bound = (a) => ({ run() { return { meta: { changes: Number(st.run(...a).changes) } }; }, first() { return st.get(...a) || null; }, all() { return { results: st.all(...a) }; } });
        return Object.assign(bound([]), { bind: (...a) => bound(a) }); } };
    for (const [k, v] of Object.entries({ PRODUCTS: { salt: { name: "salt" } }, PROD_ORDER: ["salt"], roster: [] })) db.prepare("INSERT INTO state(key,doc) VALUES (?,?)").run(k, J(v));
    db.prepare("INSERT INTO snapshot(one,v,stamped) VALUES (1,'w1e-fixture',NULL)").run();
    /* the Worker names its own day off the clock, so the loan's day is set off that day, not the fixture's */
    const kl = (n) => new Date(Date.parse(new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10) + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
    const loanRow = { rid: "l003", form: "cash", direction: "in", party: "CS6-PER", status: "open", valueRM: 175, date: day(-30) };
    db.prepare("INSERT INTO entry(collection,seq,hash,date,party,product,status,qty,total,doc) VALUES ('loans',0,'h0',?,?,NULL,'open',NULL,175,?)").run(loanRow.date, loanRow.party, J(loanRow));
    /* a refund owed, on the mirror's road read only by withRefunds */
    db.prepare("INSERT INTO entry(collection,seq,hash,date,party,product,status,qty,total,doc) VALUES ('customerRefunds',0,'h1',NULL,'CA4-DAM',NULL,NULL,NULL,35,?)").run(J({ rid: "s7", party: "CA4-DAM", amount: 35 }));
    const key = "counter-maker-test-key-0123456789abcdef", deskEnv = { COUNTER_MAKER_KEY: key, SALT_QUEUE: new KV(), SALT_LEDGER: d1 };
    const counter = { COUNTER_MAKER_KEY: key, DESK_MAKER: { fetch: (request) => worker.fetch(request, deskEnv, { waitUntil() {} }) } };
    const call = (path, method, body) => handleMaker(new Request("https://counter.test" + path, { method, body: body === undefined ? undefined : J(body) }), counter, path, OWNER_ID);
    const stored = () => JSON.parse(deskEnv.SALT_QUEUE.m.get("plan") || "null");
    let planPuts = 0; const put0 = deskEnv.SALT_QUEUE.put.bind(deskEnv.SALT_QUEUE);
    deskEnv.SALT_QUEUE.put = (k, ...a) => { if (k === "plan") planPuts++; return put0(k, ...a); };
    const queued = () => [...deskEnv.SALT_QUEUE.m.keys()].filter((k) => k !== "plan").length;
    const q0 = queued();
    const bad = await call(P, "POST", { at: AT, cash: 100, run: null, loan: "l009", loanDay: null });
    const badStored = stored();
    const good = await call(P, "POST", { at: AT, cash: 100, run: 30, loan: null, loanDay: null }), goodBody = await good.json();
    const again = await call(P, "POST", { at: AT, cash: 100, run: 30, loan: null, loanDay: null });
    const putsOnce = planPuts;
    const dated = await call(P, "POST", { at: "2026-12-20T02:05:00.000Z", cash: 100, run: 30, loan: "l003", loanDay: kl(5) });
    const cash = await call("/all/maker/cash", "GET"), cb = await cash.json();
    const owe = cb.reading ? cb.reading.rows.flatMap((r) => r.lines).filter((l) => l.label.startsWith("Loan you owe")) : [];
    const refund = cb.reading ? cb.reading.rows.flatMap((r) => r.lines).filter((l) => l.label.startsWith("Refund owed")) : [];
    const tr = await handleMaker(new Request("https://x/all/test/maker/cash", { method: "GET" }), {}, "/all/maker/cash", OWNER_ID, { test: true }), tj = tr ? await tr.json() : null;
    ok(bad.status === 400 && badStored === null && good.status === 200 && goodBody.plan.cash === 100 && again.status === 200 && putsOnce === 1 && queued() === q0
      && dated.status === 200 && stored().run === 30 && stored().loanDays.l003 === kl(5) && cb.reading.loans.length === 1 && cb.reading.loans[0].rid === "l003"
      && owe.length === 1 && owe[0].day === kl(5) && owe[0].rm === 175 && cb.reading.undated.length === 0
      && cb.reading.refundsRead === true && refund.length === 1 && refund[0].rm === 35
      && cash.status === 200 && cb.reading.ordersRead === false && cb.reading.opening === 100 && cb.reading.rows.length === 31
      && !!tj && tr.status === 200 && tj.test === true && Array.isArray(tj.reading.rows),
      "E12 the bridged plan writes KV once a request, nothing else, and refuses a loan not open, writing nothing; the cash route reads the mirror and the plan, the Counter unread said; the practice surface answers: "
      + J([bad.status, good.status, again.status, putsOnce, dated.status, queued() - q0, cash.status, cb.reading && cb.reading.ordersRead, cb.reading && cb.reading.loans, owe, refund, tr && tr.status]));
  });

  await guarded("E13", async () => {
    const reading = JSON.parse(J((await (await handleMaker(new Request("https://x/all/test/maker/cash", { method: "GET" }), {}, "/all/maker/cash", OWNER_ID, { test: true })).json()).reading));
    const stock = { ok: true, today: TODAY, books: { salt: { shelf: 3, free: 1, commit: 2, coverDays: 7, transit: 0, light: "amber" } }, by: {} };
    const p = await richOwnerPage({ pageWork, extra: (route) => (route === "/all/maker/stock" ? stock : route === "/all/maker/cash" ? { ok: true, reading } : route === P ? { ok: true } : undefined) });
    try {
      const d = p.d; await p.work.quiet();
      byAct(d, "nav.needs").click(); await p.work.quiet(); await p.work.quiet();
      const box = d.querySelector("[data-cash-part]");
      const tiles = box ? [...box.querySelectorAll("[data-cash]")].map(t) : [];
      const rows = box ? [...box.querySelectorAll("tr[data-cash-day]")] : [];
      const sures = box ? [...box.querySelectorAll("[data-sure]")].map((e) => e.getAttribute("data-sure")) : [];
      const under = box && box.querySelector("[data-cash-under]"), und = box && box.querySelector("[data-cash-undated]");
      byAct(d, "cash.plan.open").click(); await p.work.quiet();
      const cashF = byAct(d, "cash.plan.cash"), runF = byAct(d, "cash.plan.run"), before = cashF ? cashF.value : null;
      runF.value = "75.5"; runF.dispatchEvent(new p.w.Event("input", { bubbles: true }));
      cashF.value = ""; cashF.dispatchEvent(new p.w.Event("input", { bubbles: true }));
      byAct(d, "cash.plan.save").click(); await p.work.quiet(); await p.work.quiet();
      const sent = p.posts.filter((x) => /inputs\/plan$/.test(x.route)).map((x) => x.body);
      ok(!!box && tiles.length === 4 && /Lowest\s*\u2212355/.test(tiles[0]) && /After the next lot\s*\u2212355/.test(tiles[3]) && rows.length === 4
        && sures.join() === "booked,booked,estimate,plan,agreed" && !!under && /Under nought from .*355 short/.test(t(under)) && !!und && /CS6-PER 175/.test(t(und))
        && box.querySelectorAll(".amb-tiles .amb-warn").length === 2 && before === "1200"
        && sent.length === 1 && sent[0].cash === null && sent[0].run === 75.5 && sent[0].loan === null && Object.keys(sent[0]).sort().join() === "at,cash,loan,loanDay,run",
        "E13 Salt Admin draws four tiles, the notice under nought, a row a day that moves money with how sure each line is and the undated loan, and Save sends the five fields, blank as null: "
        + J([tiles, rows.length, sures, sent, t(d.querySelector(".acash__plan [role=status]"))]));
    } finally { p.w.close(); }
    /* no cash typed (the next lot kept, under nought by its figure): no notice, no tone; no forecast today and no lot: Not measured */
    const seen = [];
    for (const r of [{ ...reading, known: false, opening: null }, { ...reading, forecastToday: false, nextLot: null }]) {
      const q = await richOwnerPage({ pageWork, extra: (route) => (route === "/all/maker/stock" ? stock : route === "/all/maker/cash" ? { ok: true, reading: r } : undefined) });
      try {
        const d = q.d; await q.work.quiet();
        byAct(d, "nav.needs").click(); await q.work.quiet(); await q.work.quiet();
        const box = d.querySelector("[data-cash-part]");
        seen.push({ box: !!box, under: !!(box && box.querySelector("[data-cash-under]")), warn: box ? box.querySelectorAll(".amb-warn").length : -1,
          next: t(box && box.querySelector("[data-cash=next]")), head: t(box && box.querySelector("h2")) });
      } finally { q.w.close(); }
    }
    ok(seen[0].box && !seen[0].under && seen[0].warn === 0 && /Cash today not set/.test(seen[0].head) && /1,300|1300/.test(seen[0].next)
      && seen[1].box && /Not measured today/.test(seen[1].next) && !/No lot due/.test(seen[1].next),
      "E13 with no cash typed nothing reads as under nought and no tone warns; with no forecast today the next lot is Not measured, never No lot due: " + J(seen));
    /* his read of the cash plan answers after the stock's has drawn, released by hand: the card is still drawn, for the redraw's signature holds it */
    let land = null;
    const late = await richOwnerPage({ pageWork, extra: (route) => (route === "/all/maker/stock" ? stock : route === "/all/maker/cash" ? new Promise((r) => { land = () => r({ ok: true, reading }); }) : undefined) });
    try {
      const d = late.d; await late.work.quiet();
      byAct(d, "nav.needs").click(); await late.work.quiet();
      const first = !!d.querySelector("#nStock li[data-book]") && !d.querySelector("#nStock [data-cash-part]");
      land(); await new Promise((r) => setTimeout(r, 50)); await late.work.quiet();
      ok(first && !!d.querySelector("#nStock [data-cash-part]"), "E13 Next 30 days is drawn when its read is the last to land: " + J([first]));
    } finally { late.w.close(); }
  });

  await guarded("E14", async () => {
    const onWay = (qty) => ({ purchases: [{ rid: "p1", supplier: "SA5-BTR", product: "salt", date: day(-1), qty, total: qty * 40, cash: qty * 40, receivedQty: 0, expectedOn: day(4) }] });
    const nl = { book: "salt", day: TODAY, rm: 400, units: 10, lead: 3 };
    const whole = M.cashEvents(onWay(10), { today: TODAY, nextLots: [nl] }), part = M.cashEvents(onWay(4), { today: TODAY, nextLots: [nl] });
    const lotOf = (ev) => ev.cout.filter((l) => l.next);
    /* the lot's goods land at its lead: nothing free, nothing on the way, a lot paid today with a lead of 3 sells from day 3 */
    const lead = M.cashEvents({}, { today: TODAY, nextLots: [nl], expected: { salt: { perDay: 2, price: 10, payDelay: 0, free: 0 } } });
    const sold = lead.cin.filter((l) => l.label === "Expected sales");
    /* an open order of 3 units: the first 3 of the forecast demand are the order's, so forecast sales start after them */
    const ord = M.cashEvents({}, { today: TODAY, openOrders: [{ rid: null, product: "salt", day: day(2), rm: 30, units: 3 }], expected: { salt: { perDay: 2, price: 10, payDelay: 0, free: 10 } } });
    const fs = ord.cin.filter((l) => l.label === "Expected sales"), fu = +fs.reduce((a, l) => a + l.units, 0).toFixed(3);
    const run = M.cashEvents({}, { today: TODAY, plan: { run: 0.5 } }).cout.filter((l) => l.label === "Running costs"), rs = +run.reduce((a, l) => a + l.rm, 0).toFixed(2);
    const far = M.cashEvents({ loans: [{ rid: "l004", form: "cash", direction: "in", party: "CM4-TO", status: "open", valueRM: 300 }] }, { today: TODAY, plan: { loanDays: { l004: day(40) } } });
    ok(lotOf(whole).length === 0 && whole.notes.some((n) => /covers the next lot/.test(n.why)) && lotOf(part).length === 1 && lotOf(part)[0].rm === 240
      && part.notes.some((n) => /covers part/.test(n.why)) && sold.length > 0 && sold[0].day === day(3)
      && fs[0].day === day(2) && fs[0].units === 1 && fu === 7 && rs === 0.5 && run.every((l) => l.rm >= 0)
      && far.undated.length === 1 && far.undated[0].after === true && far.undated[0].day === day(40),
      "E14 a booked lot on its way covers the next lot first (whole: dropped and said; part: what it leaves), its goods land at the lead; an open order is the first of the forecast; 0.50 a month adds to 2 places; a loan past the horizon is after it: "
      + J([lotOf(part), whole.notes, sold.slice(0, 2), fs.slice(0, 2), fu, rs, far.undated]));
  });
}
