/* test/wave1-c-week.mjs: WAVE 1 W1-C OF THE DESK'S DATA (the plan "Desk data, Wave 1: the build plan").
 * ONE WEEKLY SCORECARD ACROSS THE BOOKS. MEASURE_ENGINE.weekScore reads the book (and W1-B's turned-away rows, and today's stock cover) into eight
 * weeks, Monday to Sunday by the Kuala Lumpur day, each line defined once; his weekly target, a gross margin, sits in the Desk queue's KV.
 * Each check is red under its own mutation (test/wave1-c-week.mutations.json):
 *   C1  weekOf: a day and a moment fall in their Kuala Lumpur Monday's week; Sunday night and the Monday after part
 *   C2  revenue is the goods of orders dated in the week: no cancelled order, no goodwill, no reward, no delivery charge
 *   C3  the margin takes each order's stamped cost, and an order with no cost is left out and counted
 *   C4  cash in dates each Payment step by its own day, the rest on its paid day; a refund paid comes off all books; the dated steps are held to
 *       what the row holds now (a Correction that lowered it, a refund paid back on it), the earliest first, and a reward's settlement is no cash
 *   C5  units go by the handover day, and are never added across books
 *   C6  a new customer is an owner code whose first order on any book falls in the week; a resale account is its owner's
 *   C7  lapsed falls in exactly the week the 45th day does, once, and never for a code of one order
 *   C8  against: none without a target or with 0, a percentage with one; week on week compares whole weeks
 *   C9  the target's checks: a book or all, 0 to 1,000,000 to 2 places, null clears; the store keeps the rest
 *   C10 makerWeek takes today's cover from the Desk's stock and counts turned-away orders by the day they were turned away
 *   C11 Salt Admin draws the week: its head, the part-way words, four tiles, a line a book, eight weeks, and no username
 *   C12 Salt Admin's Save target sends the book and the figure, blank as null, through the inputs road
 *   C13 the practice surface answers the week
 *   C14 the device keeps a target to resend only in its exact shape (vaultPendingOk), and the Desk's two roads: the bridged targets input writes KV
 *       once a request, refuses a bad one and writes nothing, and the week route reads the mirror and says the Counter was not read
 * The codes are invented (rule 2 allows codes); every figure is invented. */
import MEASURE_ENGINE from "../engine/measure.mjs";
import { makerTargets, targetFault, targetsPut, targetsGet, makerWeek } from "../src/maker-inputs.js";
import { handleMaker } from "../stmt/maker.js";
import { richOwnerPage, byAct } from "./maker-act.mjs";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import POSITION_ENGINE from "../engine/position.mjs";

const J = JSON.stringify;
const M = MEASURE_ENGINE;
const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
/* the owner's identity, read from the module rather than written again here */
const OWNER_ID = { email: (readFileSync(new URL("../stmt/maker.js", import.meta.url), "utf8").match(/const OWNER_EMAIL = "([^"]+)"/) || [])[1] };
const TODAY = "2026-12-18";   /* a Friday: the week of 14 Dec, five days in */

const sale = (rid, extra) => ({ rid, customer: "CA4-DAM", date: "2026-12-15", qty: 1, total: 100, cash: 0, deliveredQty: 0, road: "order", ...extra });

export async function run({ ok, pageWork, KV, worker, REPO }) {
  const guarded = async (name, body) => { try { await body(); } catch (e) { ok(false, "block " + name + " stopped on an error: " + (e && e.stack)); } };

  await guarded("C1", async () => {
    const got = [M.weekOf("2026-12-20"), M.weekOf("2026-12-21"), M.weekOf("2026-12-20T15:30:00Z"), M.weekOf("2026-12-20T16:30:00Z"), M.weekOf("2026-12-14"), M.weekOf("nonsense")];
    ok(J(got) === J(["2026-12-14", "2026-12-21", "2026-12-14", "2026-12-21", "2026-12-14", ""]),
      "C1 a day falls in its Monday's week, a moment in its Kuala Lumpur day's: Sunday 23:30 and Monday 00:30 part: " + J(got));
  });

  await guarded("C2", async () => {
    const book = { PROD_ORDER: ["salt"], sales: [sale("s1", { total: 100, cost: 60, delivery: 20 }), sale("s2", { total: 50, cancelled: true, cost: 10 }),
      sale("s3", { total: 40, goodwill: true, cost: 30 }), sale("s4", { total: 60, rewardOf: "s1", cost: 60 }), sale("s5", { date: "2026-12-12", total: 70, cost: 20 })] };
    const r = M.weekScore(book, {}, TODAY);
    ok(r.books.salt[0].revenue === 100 && r.books.salt[1].revenue === 70 && r.all[0].revenue === 100,
      "C2 revenue is the goods of orders dated in the week, with no cancelled order, goodwill, reward or delivery charge: " + J([r.books.salt[0].revenue, r.books.salt[1].revenue]));
  });

  await guarded("C3", async () => {
    const book = { PROD_ORDER: ["salt"], sales: [sale("s1", { total: 100, cost: 60 }), sale("s2", { total: 80 })] };
    const w = M.weekScore(book, {}, TODAY).books.salt[0];
    ok(w.margin === 40 && w.noCost === 1 && w.revenue === 180, "C3 the margin takes the stamped cost, an order with none left out and counted: " + J([w.margin, w.noCost, w.revenue]));
  });

  await guarded("C4", async () => {
    const book = { PROD_ORDER: ["salt"], sales: [
      sale("s1", { total: 100, cash: 100, paidOn: "2026-12-15", amend: [{ kind: "Fulfilment", cash: 40, date: "2026-12-10" }, { kind: "Fulfilment", cash: 60, date: "2026-12-16" }] }),
      sale("s2", { total: 30, cash: 30, paidOn: "2026-12-16" }), sale("s3", { total: 20, cash: 20 }),
      sale("s4", { total: 10, cash: 10, amend: [{ kind: "Fulfilment", cash: 10, date: "2026-12-16", undone: true }], paidOn: "2026-12-09" })],
      customerRefunds: [{ amount: 15, paidOn: "2026-12-17", party: "CA4-DAM" }, { amount: 99, party: "CA4-DAM" }] };
    const r = M.weekScore(book, {}, TODAY);
    ok(r.books.salt[0].cashIn === 110 && r.books.salt[1].cashIn === 50 && r.all[0].cashIn === 95 && r.books.salt[0].undatedPays === 1,
      "C4 each Payment step on its own day, the rest on its paid day (else the order's, counted), an undone step none, a paid refund off all: " + J([r.books.salt[0].cashIn, r.books.salt[1].cashIn, r.all[0].cashIn, r.books.salt[0].undatedPays]));
  });

  await guarded("C4b", async () => {
    /* s1 was lowered by a Correction to 50 after two steps of 40: the earlier step stands whole, the later only to what is left;
       s2's step was paid back by a refund on its own row (cash now 0), so the step is the cash that came in, and the refund goes out on its day;
       s3's Rewarded settlement is no cash in: its cash falls on its paid day */
    const book = { PROD_ORDER: ["salt"], sales: [
      sale("s1", { total: 100, cash: 50, amend: [{ kind: "Fulfilment", cash: 40, date: "2026-12-16" }, { kind: "Fulfilment", cash: 40, date: "2026-12-09" }] }),
      sale("s2", { total: 30, cash: 0, amend: [{ kind: "Fulfilment", cash: 30, date: "2026-12-15" }] }),
      sale("s3", { total: 20, cash: 20, paidOn: "2026-12-09", amend: [{ kind: "Rewarded", cash: 20, date: "2026-12-15" }] })],
      customerRefunds: [{ amount: 30, paidOn: "2026-12-17", party: "CA4-DAM", rid: "s2" }] };
    const r = M.weekScore(book, {}, TODAY);
    ok(r.books.salt[0].cashIn === 40 && r.books.salt[1].cashIn === 60 && r.all[0].cashIn === 10 && r.books.salt[0].undatedPays === 0,
      "C4b a lowered row's steps are held to its cash, the earliest first; a refunded step counts with its refund out; a reward's settlement is none: "
      + J([r.books.salt[0].cashIn, r.books.salt[1].cashIn, r.all[0].cashIn]));
  });

  await guarded("C5", async () => {
    const book = { PROD_ORDER: ["salt", "oil"], sales: [sale("s1", { qty: 2, deliveredQty: 2, deliveredOn: "2026-12-16", date: "2026-12-11" }),
      sale("s2", { product: "oil", qty: 10, deliveredQty: 10 }), sale("s3", { qty: 3, deliveredQty: 3, cancelled: true })] };
    const r = M.weekScore(book, {}, TODAY);
    ok(r.books.salt[0].units === 2 && r.books.salt[1].units === 0 && r.books.oil[0].units === 10 && r.all[0].units === null,
      "C5 units go by the handover day, no cancelled order, and are never added across books: " + J([r.books.salt[0].units, r.books.oil[0].units, r.all[0].units]));
  });

  await guarded("C6", async () => {
    const book = { PROD_ORDER: ["salt", "oil"], sales: [sale("s1", { customer: "CB4-OLD", date: "2026-10-01" }), sale("s2", { customer: "CB4-OLD-R", product: "oil" }),
      sale("s3", { customer: "CN4-NEW", product: "oil" }), sale("s4", { customer: "CN4-NEW", date: "2026-12-16" })] };
    const r = M.weekScore(book, {}, TODAY);
    ok(J(r.all[0].freshCodes) === J(["CN4-NEW"]) && r.all[0].fresh === 1 && J(r.books.oil[0].freshCodes) === J(["CN4-NEW"]) && r.books.salt[0].fresh === 0,
      "C6 a new customer is a code's first order on any book, a resale account its owner's: " + J([r.all[0].freshCodes, r.books.oil[0].freshCodes, r.books.salt[0].freshCodes]));
  });

  await guarded("C7", async () => {
    /* last order 30 Oct 2026: the 45th day is Monday 14 Dec 2026, the first day of its week; a code of one order never lapses */
    const book = { PROD_ORDER: ["salt"], sales: [sale("s1", { customer: "CL4-LAP", date: "2026-10-20" }), sale("s2", { customer: "CL4-LAP", date: "2026-10-30" }),
      sale("s3", { customer: "CO4-ONE", date: "2026-11-01" }), sale("s4", { customer: "CE4-EAR", date: "2026-10-20" }), sale("s5", { customer: "CE4-EAR", date: "2026-11-05" })] };
    const r = M.weekScore(book, {}, TODAY), all = r.all.map((w) => w.lapsedCodes.join(","));
    ok(J(r.all[0].lapsedCodes) === J(["CL4-LAP"]) && all.filter((x) => x.includes("CL4-LAP")).length === 1 && !all.join().includes("CO4-ONE") && !all.join().includes("CE4-EAR"),
      "C7 lapsed falls once, in the week of the 45th day, never for one order or a day not yet reached: " + J(all));
  });

  await guarded("C8", async () => {
    const book = { PROD_ORDER: ["salt", "oil"], sales: [sale("s1", { total: 200, cost: 100 }), sale("s2", { date: "2026-12-08", total: 300, cost: 150 }), sale("s3", { date: "2026-12-01", total: 200, cost: 100 })] };
    const none = M.weekScore(book, {}, TODAY), zero = M.weekScore(book, { targets: { books: { salt: { marginRM: 0 } } } }, TODAY);
    const one = M.weekScore(book, { targets: { books: { salt: { marginRM: 200 } }, all: { marginRM: 400 } } }, TODAY);
    ok(none.against.salt === null && zero.against.salt === null && one.against.salt.pct === 50 && one.against.salt.lastPct === 75 && one.against.all.pct === 25 && one.against.oil === null
      && one.wow.salt === 50,
      "C8 no target or one of 0 gives none; a target gives this week's share and last week's; week on week reads whole weeks: " + J([one.against, one.wow]));
  });

  await guarded("C9", async () => {
    const book = { version: 1, state: { PROD_ORDER: ["salt", "oil"] } }, at = "2026-12-18T02:00:00.000Z";
    const faults = [makerTargets({ at, book: "flour", marginRM: 10 }, book).error, makerTargets({ at, book: "salt", marginRM: -1 }, book).error, makerTargets({ at, book: "salt", marginRM: "900" }, book).error,
      makerTargets({ at, book: "salt", marginRM: 10.005 }, book).error, makerTargets({ at, book: "salt", marginRM: 1000001 }, book).error, makerTargets({ at, book: "salt", marginRM: 1, x: 1 }, book).error];
    const good = [makerTargets({ at, book: "salt", marginRM: 900.5 }, book), makerTargets({ at, book: "all", marginRM: null }, book)];
    const store = new Map(), kv = { get: async (k) => (store.has(k) ? JSON.parse(store.get(k)) : null), put: async (k, v) => { store.set(k, v); } };
    await targetsPut(kv, "salt", 900, at); await targetsPut(kv, "oil", 50, at); await targetsPut(kv, "all", 1200, at); await targetsPut(kv, "salt", null, at);
    const kept = await targetsGet(kv);
    ok(faults.every((f) => typeof f === "string" && f.length > 0) && !good[0].error && good[0].marginRM === 900.5 && !good[1].error && targetFault(null) === ""
      && J(kept.books) === J({ oil: { marginRM: 50 } }) && kept.all.marginRM === 1200,
      "C9 a target is a book or all and 0 to 1,000,000 to 2 places; null clears one and the store keeps the rest: " + J([faults, kept]));
  });

  await guarded("C10", async () => {
    const book = { version: 1, state: { PROD_ORDER: ["salt"], STOCK: { today: TODAY, books: { salt: { coverDays: 9, shelf: 4 } } } }, sales: [sale("s1")], lostDemand: [] };
    const rows = [{ id: "20261202110000-ab12", code: "CA4-DAM", product: "salt", qty: 2.5, total: 230, at: "2026-12-02T01:00:00Z", status: "declined", moved: 0, movedOn: null, pre: false,
      replacement: false, once: false, turn: { at: "2026-12-16T03:00:00Z", by: "desk", why: "stock", book: false, lapse: false } }];
    const r = makerWeek(book, rows, { v: 1, books: {}, all: null }, TODAY);
    const stale = makerWeek({ ...book, state: { ...book.state, STOCK: { ...book.state.STOCK, today: "2026-12-17" } } }, rows, { v: 1, books: {}, all: null }, TODAY);
    ok(stale.books.salt[0].cover === null && r.books.salt[0].cover === 9 && r.books.salt[1].cover === null && r.books.salt[0].turned.orders === 1 && r.books.salt[0].turned.units === 2.5 && r.books.salt[2].turned.orders === 0,
      "C10 today's cover from the Desk's stock read today, for this week alone, and an order counted in the week it was turned away: " + J([r.books.salt[0], r.books.salt[2].turned]));
  });

  const reading = { today: TODAY, weeks: ["2026-12-14", "2026-12-07"], days: 5,
    books: { salt: [{ week: "2026-12-14", partial: true, units: 12.5, revenue: 1250, margin: 410, noCost: 0, cashIn: 1100, undatedPays: 0, cover: 7, turned: { orders: 1, units: 2.5 }, fresh: 1, lapsed: 0, freshCodes: ["CN4-NEW"], lapsedCodes: [] },
      { week: "2026-12-07", partial: false, units: 10, revenue: 1000, margin: 300, noCost: 0, cashIn: 900, undatedPays: 0, cover: null, turned: { orders: 0, units: 0 }, fresh: 0, lapsed: 0, freshCodes: [], lapsedCodes: [] }] },
    all: [{ week: "2026-12-14", partial: true, units: null, revenue: 1250, margin: 410, noCost: 0, cashIn: 1100, undatedPays: 0, cover: null, turned: { orders: 1, units: null }, fresh: 1, lapsed: 0, freshCodes: ["CN4-NEW"], lapsedCodes: [] },
      { week: "2026-12-07", partial: false, units: null, revenue: 1000, margin: 300, noCost: 0, cashIn: 900, undatedPays: 0, cover: null, turned: { orders: 0, units: null }, fresh: 0, lapsed: 0, freshCodes: [], lapsedCodes: [] }],
    targets: { v: 1, at: null, books: { salt: { marginRM: 500 } }, all: { marginRM: 820 } }, against: { salt: { marginRM: 500, pct: 82, lastPct: 60 }, all: { marginRM: 820, pct: 50, lastPct: 37 } }, wow: { all: null, salt: null } };
  const stock = { ok: true, today: TODAY, books: { salt: { shelf: 3, free: 1, commit: 2, coverDays: 7, transit: 0, light: "amber" } }, by: {} };

  await guarded("C11", async () => {
    const p = await richOwnerPage({ pageWork, extra: (route) => (route === "/all/maker/stock" ? stock : route === "/all/maker/week" ? { ok: true, reading } : undefined) });
    try {
      const d = p.d; await p.work.quiet();
      byAct(d, "nav.needs").click(); await p.work.quiet(); await p.work.quiet();
      const box = d.querySelector("#nStock [data-week-part]");
      const tiles = box ? [...box.querySelectorAll("[data-week]")].map((x) => x.getAttribute("data-week") + ":" + [...x.children].map(t).join(" ")) : [];
      const rows = box ? box.querySelectorAll(".amb-chart__figures tbody tr").length : 0;
      const salt = box ? [...box.querySelectorAll('tr.aweek__book[data-book="salt"] th, tr.aweek__book[data-book="salt"] td')].map(t) : [];
      const bars = box ? box.querySelectorAll(".amb-chart__marks rect").length : 0;
      ok(!!box && /^Week of 14 Dec\s*to date, 5 d$/.test(t(box.querySelector("h2"))), "C11 the week's head names its Monday and says it is part-way: " + (box ? t(box.querySelector("h2")) : "none"));
      ok(tiles.length === 4 && /^revenue:Revenue 1,250\.00 1,000\.00 last week$/.test(tiles[0]) && /^margin:Gross margin 410\.00 50% of target/.test(tiles[1])
        && /^cash:Cash in 1,100\.00/.test(tiles[2]) && /^turned:Turned away 1 order Customers: 1 new, 0 lapsed$/.test(tiles[3])
        && salt.length === 5 && salt[0] === "Salt" && salt[1] === "1,250.00" && salt[2] === "12.5" && /^410\.00\s*82% of target$/.test(salt[3]) && salt[4] === "7 d" && rows === 2 && bars === 2
        && /50% of target, last week 37%/.test(tiles[1]) && !/CN4-NEW/.test(t(box)) && box.querySelectorAll(".amb-tiles .amb-warn").length === 1
        && !!box.querySelector('[data-week="margin"] .amb-warn'),
        "C11 four tiles for all books, a row a book with its cover and target, a bar and a row a week, no code in sight, and last week's whole week under target warned: " + J([tiles, salt, rows, bars]));
    } finally { p.w.close(); }
  });

  await guarded("C12", async () => {
    const p = await richOwnerPage({ pageWork, extra: (route) => (route === "/all/maker/stock" ? stock : route === "/all/maker/week" ? { ok: true, reading } : route === "/all/maker/inputs/targets" ? { ok: true } : undefined) });
    try {
      const d = p.d; await p.work.quiet();
      byAct(d, "nav.needs").click(); await p.work.quiet(); await p.work.quiet();
      byAct(d, "week.target.open").click(); await p.work.quiet();
      const pick = byAct(d, "week.target.book"), fig = byAct(d, "week.target.rm");
      const before = fig ? fig.value : null;
      pick.value = "salt"; pick.dispatchEvent(new p.w.Event("change", { bubbles: true }));
      const salt = fig.value;
      fig.value = ""; fig.dispatchEvent(new p.w.Event("input", { bubbles: true }));
      byAct(d, "week.target.save").click(); await p.work.quiet(); await p.work.quiet();
      const sent = p.posts.filter((x) => /inputs\/targets$/.test(x.route)).map((x) => x.body);
      ok(before === "820" && salt === "500" && sent.length === 1 && sent[0].book === "salt" && sent[0].marginRM === null && typeof sent[0].at === "string" && Object.keys(sent[0]).sort().join() === "at,book,marginRM",
        "C12 the target shows the figure kept for the book chosen, and Save sends the book and the figure, blank as null: " + J([before, salt, sent]));
    } finally { p.w.close(); }
  });

  await guarded("C13", async () => {
    const tr = await handleMaker(new Request("https://x/all/test/maker/week", { method: "GET" }), {}, "/all/maker/week", OWNER_ID, { test: true });
    const tj = tr ? await tr.json() : null;
    ok(!!tj && tr.status === 200 && tj.test === true && Array.isArray(tj.reading.all) && tj.reading.all.length === 8, "C13 the practice surface answers the week: " + (tr ? tr.status : "none"));
  });

  await guarded("C14", async () => {
    const at = "2026-12-18T02:00:00.000Z", P = "/all/maker/inputs/targets", keep = (r) => POSITION_ENGINE.vaultPendingOk(JSON.parse(J(r)), () => false);
    const kept = [keep({ path: P, body: { at, book: "salt", marginRM: 900.5 } }), keep({ path: P, body: { at, book: "all", marginRM: null } })];
    const refused = [keep({ path: P, body: { at, book: "salt", marginRM: 1, x: 1 } }), keep({ path: P, body: { at, book: "Salt", marginRM: 1 } }),
      keep({ path: P, body: { at, book: "salt", marginRM: "1" } }), keep({ path: P, body: { at: "yesterday", book: "salt", marginRM: 1 } }),
      keep({ path: "/vault/inputs/targets", body: { at, book: "salt", marginRM: 1 } }), keep({ path: P, body: { at, book: "salt", marginRM: 1 }, extra: 1 }),
      keep({ path: "/all/maker/inputs/sale", body: { at, book: "salt", marginRM: 1 } })];
    ok(kept.every((x) => x === true) && refused.every((x) => x === false),
      "C14 a target is kept to resend only in its exact shape, at its own path: " + J([kept, refused]));

    /* the Desk's two roads on a real D1 and KV, wired as test/maker-hush.mjs wires them */
    const { DatabaseSync } = await import("node:sqlite");
    const db = new DatabaseSync(":memory:");
    for (const file of readdirSync(join(REPO, "migrations")).filter((f) => /^[0-9]+_.*[.]sql$/.test(f)).sort()) db.exec(readFileSync(join(REPO, "migrations", file), "utf8"));
    const d1 = { batch(statements) { db.exec("BEGIN IMMEDIATE"); try { const r = statements.map((s) => s.run()); db.exec("COMMIT"); return r; } catch (e) { db.exec("ROLLBACK"); throw e; } },
      prepare(sql) { const st = db.prepare(sql);
        const bound = (a) => ({ run() { return { meta: { changes: Number(st.run(...a).changes) } }; }, first() { return st.get(...a) || null; }, all() { return { results: st.all(...a) }; } });
        return Object.assign(bound([]), { bind: (...a) => bound(a) }); } };
    for (const [k, v] of Object.entries({ PRODUCTS: { salt: { name: "salt" }, oil: { name: "oil" } }, PROD_ORDER: ["salt", "oil"], roster: [] }))
      db.prepare("INSERT INTO state(key,doc) VALUES (?,?)").run(k, J(v));
    db.prepare("INSERT INTO snapshot(one,v,stamped) VALUES (1,'w1c-fixture',NULL)").run();
    const key = "counter-maker-test-key-0123456789abcdef", deskEnv = { COUNTER_MAKER_KEY: key, SALT_QUEUE: new KV(), SALT_LEDGER: d1 };
    const counter = { COUNTER_MAKER_KEY: key, DESK_MAKER: { fetch: (request) => worker.fetch(request, deskEnv, { waitUntil() {} }) } };
    const call = (path, method, body) => handleMaker(new Request("https://counter.test" + path, { method, body: body === undefined ? undefined : J(body) }), counter, path, OWNER_ID);
    const stored = () => JSON.parse(deskEnv.SALT_QUEUE.m.get("targets") || "null");
    const bad = await call(P, "POST", { at, book: "flour", marginRM: 10 });
    const badStored = stored();
    const good = await call(P, "POST", { at, book: "salt", marginRM: 900 }), goodBody = await good.json();
    const again = await call(P, "POST", { at, book: "salt", marginRM: 900 });
    const week = await call("/all/maker/week", "GET"), wb = await week.json();
    ok(bad.status === 400 && badStored === null && good.status === 200 && goodBody.targets.books.salt.marginRM === 900 && stored().books.salt.marginRM === 900
      && again.status === 200 && week.status === 200 && wb.reading.turnedUnread === true && wb.reading.targets.books.salt.marginRM === 900
      && Array.isArray(wb.reading.books.salt) && wb.reading.books.salt.length === 8,
      "C14 the bridged target writes KV once a request and refuses a book not open, writing nothing; the week route reads the mirror and the target, the Counter unread said: "
      + J([bad.status, good.status, again.status, week.status, wb.reading && wb.reading.turnedUnread]));
  });
}
