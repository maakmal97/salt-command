/* test/wave1-b-turned.mjs: WAVE 1 W1-B OF THE DESK'S DATA (the plan "Desk data, Wave 1: the build plan").
 * TURNED-AWAY DEMAND, WITH NO TYPING. A Decline or a Cancel is already kept for good on the Counter's order book; it gains the key of the reason he picked
 * (why) and an order placed while its book's light was red a stamp (pre). The Desk reads the orders turned away from the book at read time, cut on the
 * site to codes and figures, and the measure engine counts them. Each check is red under its own mutation (test/wave1-b-turned.mutations.json):
 *   B1  decideDesk keeps a valid reason key on a Decline and on a Cancel, drops an unknown one and any on another state, and never refuses for it
 *   B2  applyEvent writes the key on the history line and nowhere else on the order
 *   B3  decidePlace stamps pre only on a red light for the order's own book; no lights, no stamp; the order is otherwise the same
 *   B4  the site's cut carries exactly its fields (no note, message, place, pin or rail), and the Desk's relay puts the code on and takes the username off
 *   B5  turnWhy: the key first, then the three fixed sentences, a lapsed price, other words as his own, nothing as none
 *   B6  turnedAway counts a Decline, his Cancel, their own Cancel and a lapse, and leaves out goods handed over (even taken back), a book cancellation and a
 *       change of size; a test account and an import are cut on the site
 *   B7  a lostDemand row typed by hand joins once, as typed
 *   B8  short is said only where the shelf of that day is known, and only when it held less than the order
 *   B9  Salt Admin: a tile's key rides the Decline; typing after a pick sends own; Stock by book draws Turned away from the reading, words by kind and
 *       reason, and no note text
 *   B10 the customer's read of their own order carries no pre and no reason key
 *   B12 Fable's review: a fix's cancel is a sale taken back, never turned away, and its stamp never reaches the customer; the turn is the first line of
 *       the order's last run, a later line moving nothing; the window reads the turn's day; the pre-orders waiting count their own units alone;
 *       the practice surface answers the reading
 *   B11 the order moves refuse a reason key beside any state but Decline and Cancel, or a key outside the four, on both bridges
 * The codes are invented (rule 2 allows codes); every figure is invented. */
import MEASURE_ENGINE from "../engine/measure.mjs";
import { decidePlace, decideDesk, decideFix, applyEvent, turnedCut, turnedOrders, turnWhy, customerView, WHY_KEYS, stockLightsNow } from "../stmt/orders.js";
import { handleMaker } from "../stmt/maker.js";
import { readFileSync } from "node:fs";
/* the owner's identity, read from the module rather than written again here */
const OWNER_ID = { email: (readFileSync(new URL("../stmt/maker.js", import.meta.url), "utf8").match(/const OWNER_EMAIL = "([^"]+)"/) || [])[1] };
import { orderBook } from "./orderbook-harness.mjs";
import { listTurned } from "../src/orders.js";
import { makerTurned } from "../src/maker-inputs.js";
import { makerOrderFault } from "../src/maker.js";
import { richOwnerPage, byAct } from "./maker-act.mjs";

const J = JSON.stringify;
const M = MEASURE_ENGINE;
const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const same = (a, b) => J(a) === J(b);

export async function run({ ok, pageWork }) {
  const guarded = async (name, body) => { try { await body(); } catch (e) { ok(false, "block " + name + " stopped on an error: " + (e && e.stack)); } };
  const at = "2026-12-16T03:00:00.000Z";
  const placed = (extra = {}) => ({ id: "20261216110000-ab12", u: "ab12-cd34", at, status: "placed", product: "salt", qty: 2.5, total: 230, mode: "collect", paid: 0, moved: 0,
    payments: [], msgs: [], history: [{ at, status: "placed", by: "customer" }], ...extra });

  await guarded("B1", async () => {
    const o = placed(), ev = (body) => { const d = decideDesk(JSON.parse(J(o)), body, at); return d.error ? "refused: " + d.error : d.ev.why === undefined ? "none" : d.ev.why; };
    const got = [ev({ status: "declined", why: "place", note: "We cannot deliver there." }), ev({ status: "cancelled", why: "own", note: "Gone away." }),
      ev({ status: "declined", why: "elsewhere" }), ev({ status: "acknowledged", why: "price" }), ev({ status: "declined", why: "constructor" }), ev({ status: "declined" })];
    ok(same(got, ["place", "own", "none", "none", "none", "none"]) && same(WHY_KEYS, ["place", "price", "stock", "own"]),
      "B1 a Decline and a Cancel keep a valid reason key; an unknown key, a key on another state and no key carry none, and nothing is refused: " + J(got));
  });

  await guarded("B2", async () => {
    const o = placed(), d = decideDesk(JSON.parse(J(o)), { status: "declined", why: "price", note: "Our prices have changed." }, at);
    const after = applyEvent(JSON.parse(J(o)), d.ev).order, last = after.history[after.history.length - 1];
    const others = J(Object.assign({}, after, { history: [] }));
    ok(last.why === "price" && last.status === "declined" && last.note === "Our prices have changed." && !/"why"/.test(others) && after.history.slice(0, -1).every((h) => h.why === undefined),
      "B2 the reason key is written on the Decline's history line and nowhere else on the order: " + J(last));
  });

  await guarded("B3", async () => {
    const body = { product: "salt", qty: 2.5, total: 230, unit: 92, mode: "collect", place: "", forFriend: false, week: "", rid: "turned-place-0001-padding" };
    const place = (lights) => { const d = decidePlace("ab12-cd34", body, [], at, "", "customer", null, lights === undefined ? {} : { lights }); return d.error ? { error: d.error } : d.ev.order; };
    const red = place({ salt: "red", oil: "green" }), other = place({ salt: "amber", oil: "red" }), none = place(undefined), nul = place(null);
    const strip = (x) => { const c = Object.assign({}, x); delete c.id; delete c.pre; return J(c); };
    ok(red.pre === true && other.pre === undefined && none.pre === undefined && nul.pre === undefined && !red.error && strip(red) === strip(none),
      "B3 a placement is a pre-order only while its own book's light is red; no lights, no stamp, and the order is otherwise the same: " + J([red.pre, other.pre, none.pre, nul.pre]));
  });

  await guarded("B3b", async () => {
    const h = orderBook({});
    const body = (n) => ({ product: "salt", qty: 2.5, total: 230, unit: 92, mode: "collect", place: "", forFriend: false, week: "", rid: "turned-book-000" + n + "-padding" });
    const a = h.book.run("place", { u: "ab12-cd34", body: body(1), rid: body(1).rid, lights: { salt: "red" } });
    const b = h.book.run("place", { u: "ab12-cd34", body: body(2), rid: body(2).rid });
    const lights = [await stockLightsNow({ STMT: { get: async (k) => (k === "stocklights" ? { salt: "red" } : null) } }), await stockLightsNow({ STMT: { get: async () => { throw new Error("down"); } } }),
      await stockLightsNow({ STMT: { get: async () => ["red"] } }), await stockLightsNow({})];
    ok(a.ok && a.order.pre === true && b.ok && b.order.pre === undefined && same(lights, [{ salt: "red" }, null, null, null]),
      "B3 the order book hands the lights to the placement, and the lights are read from the store, an unread or malformed store giving none: " + J([a.order && a.order.pre, b.order && b.order.pre, lights]));
  });

  await guarded("B4", async () => {
    const o = placed({ status: "declined", place: "a place", pin: true, method: "duitnow", account: "acct", msgs: [{ at, by: "desk", text: "his words" }], pre: true,
      history: [{ at, status: "placed", by: "customer" }, { at: "2026-12-16T05:00:00.000Z", status: "declined", by: "desk", note: "his own words here", why: "own" }] });
    const cut = turnedCut(o);
    const keys = Object.keys(cut).sort(), turnKeys = Object.keys(cut.turn).sort();
    ok(same(keys, ["at", "id", "movedOn", "moved", "once", "pre", "product", "qty", "replacement", "status", "total", "turn", "u"].sort()) && same(turnKeys, ["at", "book", "by", "lapse", "why"])
      && !/his own words|his words|a place|duitnow|acct/.test(J(cut)) && cut.turn.why === "own" && cut.pre === true,
      "B4 the site's cut carries its fields alone, no note, message, place, pin or rail: " + J(cut));
    const env = { STMT_DESK_KEY: "k", STMT_SITE: { fetch: async (url) => ({ ok: true, status: 200, json: async () => ({ ok: true, rows: [cut], url }) }) },
      SALT_QUEUE: { get: async () => ({ "ab12-cd34": "CA4-DAM" }) } };
    const listed = await listTurned(env, "2026-11-17");
    ok(listed.ok && listed.rows.length === 1 && listed.rows[0].code === "CA4-DAM" && listed.rows[0].u === undefined && !/ab12-cd34/.test(J(listed)),
      "B4 the Desk's relay puts the desk code on each row and the username nowhere: " + J(listed.rows[0]));
    ok(turnedCut(placed({ u: "0000-0000", status: "declined", history: [{ at, status: "declined", by: "desk" }] })) === null
      && turnedCut(placed({ imported: true, status: "declined", history: [{ at, status: "declined", by: "desk" }] })) === null && turnedCut(placed()) === null,
      "B4 a test account, an imported order and an open order that is no pre-order are not in the reading");
  });

  await guarded("B5", async () => {
    const got = [turnWhy({ why: "stock", note: "We cannot deliver there." }), turnWhy({ note: "We cannot deliver there." }), turnWhy({ note: "Our prices have changed." }),
      turnWhy({ note: "We do not have enough in hand this week." }), turnWhy({ note: "price lapsed, order cancelled" }), turnWhy({ note: "Moving house." }), turnWhy({}), turnWhy(null)];
    ok(same(got, ["stock", "place", "price", "stock", "price", "own", "none", "none"]), "B5 turnWhy reads the key first, then the fixed sentences, a lapse, own words and none: " + J(got));
  });

  const row = (id, status, turn, extra = {}) => ({ id: "2026121" + id + "-zz", code: "CA4-DAM", product: "salt", qty: 2.5, total: 230, at: "2026-12-1" + id + "T01:00:00Z", status, moved: 0,
    movedOn: null, pre: false, replacement: false, once: false, turn: turn ? { at: "2026-12-1" + id + "T03:00:00Z", by: "desk", why: "none", book: false, lapse: false, ...turn } : null, ...extra });
  await guarded("B6", async () => {
    const rows = [row(1, "declined", { why: "place" }), row(2, "cancelled", { why: "own" }), row(3, "cancelled", { by: "customer" }), row(4, "cancelled", { by: "customer", lapse: true, why: "price" }),
      row(5, "cancelled", { by: "customer" }, { replacement: true }), row(6, "cancelled", {}, { moved: 1 }), row(7, "cancelled", { book: true }), row(8, "cancelled", {}, { once: true })];
    const r = M.turnedAway(rows, [], { since: "2026-12-01", until: "2026-12-31" });
    const kinds = r.rows.map((x) => x.id6 + ":" + x.kind);
    ok(same(kinds, ["214-zz:lapsed", "213-zz:cancelledByThem", "212-zz:cancelledByUs", "211-zz:declined"]) && r.byBook.salt.orders === 4 && r.byBook.salt.units === 10 && r.byBook.salt.rm === 920
      && same(r.byBook.salt.byWhy, { price: 1, none: 1, own: 1, place: 1 }),
      "B6 a Decline, his Cancel, their own and a lapse count, newest first; goods handed over, a book cancellation and a change of size do not: " + J([kinds, r.byBook]));
    const outside = M.turnedAway([row(1, "declined", {})], [], { since: "2026-12-12", until: "2026-12-31" });
    ok(outside.rows.length === 0, "B6 an order turned away before the window is not counted");
  });

  await guarded("B7", async () => {
    const r = M.turnedAway([row(1, "declined", {})], [{ date: "2026-12-15", kg: 5, product: "oil", party: "CE4-CHE", why: "no lot" }], { since: "2026-12-01", until: "2026-12-31" });
    const typed = r.rows.filter((x) => x.kind === "typed");
    ok(typed.length === 1 && typed[0].units === 5 && typed[0].product === "oil" && typed[0].code === "CE4-CHE" && r.byBook.oil.orders === 1 && r.rows.length === 2,
      "B7 a lost sale typed by hand joins once, as typed: " + J(typed));
  });

  await guarded("B8", async () => {
    const shelfOn = (day, book) => (day === "2026-12-11" && book === "salt" ? 1 : null);
    const r = M.turnedAway([row(1, "declined", {}), row(2, "declined", {})], [], { since: "2026-12-01", until: "2026-12-31", shelfOn });
    const big = M.turnedAway([row(1, "declined", {}, { qty: 0.5 })], [], { since: "2026-12-01", until: "2026-12-31", shelfOn });
    ok(r.rows.find((x) => x.day === "2026-12-11").short === true && r.rows.find((x) => x.day === "2026-12-12").short === false && big.rows[0].short === false,
      "B8 short is said only where that day's shelf is known and held less than the order: " + J(r.rows.map((x) => [x.day, x.short])));
    const reading = makerTurned({ version: "v", state: { STOCK: { books: { salt: { shelf: 1 } } } }, lostDemand: [] }, [row(1, "declined", {}, { turn: { at: "2026-12-18T03:00:00Z", by: "desk", why: "place", book: false, lapse: false } }), row(2, "declined", {})], "2026-12-18");
    ok(reading.rows.length === 2 && reading.rows[0].short === true && reading.rows[1].short === false && reading.since === "2026-11-19" && reading.until === "2026-12-18",
      "B8 Salt Admin's reading takes today's shelf for today only, over the last 30 days: " + J([reading.since, reading.rows]));
  });

  await guarded("B9", async () => {
    const reading = { since: "2026-11-19", until: "2026-12-18", days: 30,
      rows: [{ id6: "a1b2c3", code: "CA4-DAM", product: "salt", units: 2.5, rm: 230, at: "2026-12-16T03:00:00Z", day: "2026-12-16", kind: "declined", why: "place", pre: true, short: true },
        { id6: "d4e5f6", code: "CE4-CHE", product: "salt", units: 5, rm: 450, at: "2026-12-10T05:00:00Z", day: "2026-12-10", kind: "cancelledByThem", why: "none", pre: false, short: false }],
      preOrders: [{ id6: "a1b2c3", code: "CA4-DAM", product: "salt", units: 2.5, at: "2026-12-15T03:00:00Z", waitedDays: null }],
      byBook: { salt: { orders: 2, units: 7.5, rm: 680, byWhy: { place: 1, none: 1 } } }, pre: { orders: 1, units: 2.5, waiting: 1, waitingUnits: 2.5 } };
    const stock = { ok: true, today: "2026-12-18", books: { salt: { shelf: 3, free: 1, commit: 2, coverDays: 4, transit: 0, light: "amber" } }, by: {} };
    const p = await richOwnerPage({ pageWork, extra: (route) => (route === "/all/maker/stock" ? stock : route === "/all/maker/turned" ? { ok: true, reading } : undefined) });
    try {
      const d = p.d; await p.work.quiet();
      byAct(d, "nav.needs").click(); await p.work.quiet(); await p.work.quiet();
      const box = d.querySelector("#nStock [data-turned]");
      const lines = box ? [...box.querySelectorAll("li.amb-row")].map((li) => t(li)) : [];
      ok(!!box && /^Turned away\s*30 d$/.test(t(box.querySelector("h2"))), "B9 Stock by book carries a Turned away part, its head saying the 30 days: " + (box ? t(box.querySelector("h2")) : "none"));
      const book = box ? [...box.querySelectorAll(".aturned__book th, .aturned__book td")].map((c) => t(c)) : [];
      ok(lines.length === 2 && /2\.5 units · Cannot deliver there/.test(lines[0]) && /Declined 16 Dec · CA4-DAM/.test(lines[0]) && /Pre-order/.test(lines[0]) && /Short/.test(lines[0])
        && /5 units · No reason/.test(lines[1]) && /Cancelled by them 10 Dec/.test(lines[1]) && !/Pre-order|Short/.test(lines[1])
        && same(book, ["Salt", "680.00", "2", "7.5"]) && /1 pre-order waiting, 2\.5 units/.test(t(box.querySelector("[data-pre]"))),
      "B9 each order turned away reads its units, its reason and its kind and day, with Pre-order and Short where they apply, under a table a book (value, orders, units) and the pre-orders waiting: " + J([book, lines]));
    } finally { p.w.close(); }
    /* the tile's key rides the Decline; typing after a pick sends own */
    const q = await richOwnerPage({ pageWork });
    try {
      const d = q.d; await q.work.quiet();
      q.w.confirm = () => true;
      const sheet = () => d.getElementById("ynSheet"), inSheet = (act) => (sheet() ? byAct(sheet(), act) : null), sends = () => q.posts.filter((x) => x.route.endsWith("/move"));
      byAct(d, "nav.orders").click(); await q.work.quiet();
      byAct(d, "order.open", "ord-p2").click(); await q.work.quiet();
      byAct(d, "order.decline", "ord-p2").click(); await q.work.quiet();
      inSheet("order.reason-place").click(); inSheet("order.ask-go").click(); await q.work.quiet();
      byAct(d, "order.open", "ord-p1").click(); await q.work.quiet();
      byAct(d, "order.decline", "ord-p1").click(); await q.work.quiet();
      inSheet("order.reason-price").click();
      const f = byAct(sheet(), "order.reason"); f.value = "Closed this week."; f.dispatchEvent(new q.w.Event("input", { bubbles: true }));
      inSheet("order.ask-go").click(); await q.work.quiet();
      const s = sends().map((x) => [x.body.status, x.body.why, x.body.note]);
      ok(same(s, [["declined", "place", "We cannot deliver there."], ["declined", "own", "Closed this week."]]),
        "B9 the tile picked sends its key beside its words, and words typed after a pick send own: " + J(s));
    } finally { q.w.close(); }
  });

  await guarded("B10", async () => {
    const o = placed({ status: "declined", pre: true, history: [{ at, status: "placed", by: "customer" }, { at, status: "declined", by: "desk", note: "Our prices have changed.", why: "price" }] });
    const v = customerView(o);
    ok(v.pre === undefined && v.history.length === 2 && v.history.every((h) => h.why === undefined) && v.history[1].note === "Our prices have changed." && o.history[1].why === "price",
      "B10 the customer's read of their order carries no pre-order stamp and no reason key, keeps his words, and leaves the record as it was: " + J(v.history));
  });

  await guarded("B12", async () => {
    /* a fix's cancel, driven through the book's own event */
    const sold = placed({ status: "ready", moved: 2.5, movedOn: "2026-12-16", paid: 230, payments: [{ at: "2026-12-16T04:00:00.000Z", amount: 230, by: "desk", method: "cash" }],
      history: [{ at, status: "placed", by: "customer" }, { at: "2026-12-16T04:00:00.000Z", status: "ready", by: "desk", note: "2.5 unit collected" }] });
    const d = decideFix(JSON.parse(J(sold)), { id: sold.id, line: "2026-12-16T04:00:00.000Z", unpay: true, unmove: true, cancel: "Wrong order keyed." }, "2026-12-17T02:00:00.000Z");
    const after = d.ev ? applyEvent(JSON.parse(J(sold)), d.ev).order : null;
    const cut = after ? turnedCut(after) : null, kind = cut ? M.turnedAway([cut], [], { since: "2026-12-01", until: "2026-12-31" }) : null;
    const seen = after ? customerView(after) : null;
    ok(!!after && after.status === "cancelled" && cut.once === true && kind.rows.length === 0 && !/"fix"/.test(J(seen)) && after.history.some((h) => h.fix === true),
      "B12 a fix's cancel, through the book's own event, is a sale taken back: not turned away, and its stamp never reaches the customer: " + J([d.error, cut && cut.once, kind && kind.rows.length, seen && seen.history]));
    /* a later line on a closed order moves nothing */
    const later = placed({ status: "cancelled", history: [{ at, status: "placed", by: "customer" }, { at: "2026-12-16T05:00:00.000Z", status: "cancelled", by: "customer" },
      { at: "2026-12-20T05:00:00.000Z", status: "cancelled", by: "desk", note: "payment of 10.00 taken back" }] });
    const lt = turnedCut(later).turn;
    ok(lt.by === "customer" && lt.at === "2026-12-16T05:00:00.000Z", "B12 the turn is the first line of the order's last run, a later line of the desk's moving nothing: " + J(lt));
    /* the window reads the turn's day */
    const old = placed({ id: "20261101110000-ab12", at: "2026-11-01T03:00:00.000Z", status: "declined",
      history: [{ at: "2026-11-01T03:00:00.000Z", status: "placed", by: "customer" }, { at: "2026-12-15T03:00:00.000Z", status: "declined", by: "desk" }] });
    const gone = placed({ id: "20261210110000-ab12", at: "2026-11-02T03:00:00.000Z", status: "declined",
      history: [{ at: "2026-11-02T03:00:00.000Z", status: "placed", by: "customer" }, { at: "2026-11-03T03:00:00.000Z", status: "declined", by: "desk" }] });
    const env = { ORDERBOOK: { idFromName: () => "x", get: () => ({ fetch: async () => ({ json: async () => ({ ok: true, orders: [old, gone] }) }) }) } };
    const rows = await turnedOrders(env, "2026-11-17");
    ok(rows.length === 1 && rows[0].id === old.id, "B12 an order placed before the window and turned away inside it is read; one turned away before it is not: " + J(rows.map((r) => r.id)));
    /* the pre-orders waiting count their own units */
    const pre = (id, status, extra = {}) => ({ id: "2026121" + id + "-zz", code: "CA4-DAM", product: "salt", qty: id, total: 100, at: "2026-12-1" + id + "T01:00:00Z", status, moved: 0,
      movedOn: null, pre: true, replacement: false, once: false, turn: status === "declined" ? { at: "2026-12-1" + id + "T03:00:00Z", by: "desk", why: "stock", book: false, lapse: false } : null, ...extra });
    const w = M.turnedAway([pre(1, "placed"), pre(2, "declined"), pre(4, "acknowledged")], [], { since: "2026-12-01", until: "2026-12-31" });
    ok(w.pre.waiting === 2 && w.pre.waitingUnits === 5 && w.pre.units === 7, "B12 the pre-orders waiting count their own units, a declined one not among them: " + J(w.pre));
    /* the practice surface answers the reading */
    const tr = await handleMaker(new Request("https://x/all/test/maker/turned", { method: "GET" }), {}, "/all/maker/turned", OWNER_ID, { test: true });
    const tj = tr ? await tr.json() : null;
    ok(!!tj && tr.status === 200 && tj.test === true && Array.isArray(tj.reading.rows), "B12 the practice surface answers the turned-away reading: " + (tr ? tr.status : "none"));
  });

  await guarded("B11", async () => {
    const maker = await import("../stmt/maker.js");
    const rid = "abcdefabcdefabcdef12";
    const desk = [makerOrderFault("move", { rid, status: "declined", why: "place" }), makerOrderFault("move", { rid, status: "ready", why: "place", mode: "deliver" }), makerOrderFault("move", { rid, status: "declined", why: "late" })];
    ok(desk[0] === "" && /Decline or Cancel/.test(desk[1]) && /Decline or Cancel/.test(desk[2]), "B11 the Desk's bridge takes a reason key only on Decline or Cancel, and only one of the four: " + J(desk));
    const site = [maker.orderMoveFault("move", { rid, status: "cancelled", why: "own" }), maker.orderMoveFault("move", { rid, message: "Hello there", why: "own" }), maker.orderMoveFault("move", { rid, status: "cancelled", why: "late" })];
    ok(site[0] === "" && /Decline or Cancel/.test(site[1]) && /Decline or Cancel/.test(site[2]), "B11 and so does the Counter's: " + J(site));
  });
}
