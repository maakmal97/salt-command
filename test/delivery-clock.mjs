/* test/delivery-clock.mjs: THE CLOCK OF A DELIVERY (the owner's words of 31 Dec 2026; stmt/window.js). Nothing is begun until 60% of the goods is paid, and
 * that is when the clock starts; an hour is asked for at least one hour ahead, six over 250 of goods, where as soon as possible is not offered; and no
 * more than three deliveries go out in an hour. Each check is red under its own mutation (test/delivery-clock.mutations.json). Every code is invented.
 *   K1  when the clock starts: the payment that brings it to 60%, a transfer from when they sent it once received, credit from the Accept, a claim
 *       still waiting not at all
 *   K2  an hour is held while 60% is in by its lead before it, one hour or six, and is not once that has passed
 *   K3  the hours are counted: a sheet once, what is out or ended not at all, an hour not held gives its place up, and as soon as possible takes the
 *       first hour with room
 *   K4  Place refuses an hour too near, as soon as possible over 250 (a sheet's lines together), and a full hour; the owner's own order is not held,
 *       and an amendment keeps the hour it has
 *   K5  the order book counts it, over every customer, a fourth refused and a sheet's next line taken; GET /slots names the full hours and nobody
 *   K6  Ready waits for 60% on a delivery and on an order paid in advance, and never on a collection on credit; no cash at the door before it
 *   K7  the customer's page: over 250 no As soon as it can, hours six ahead, a full hour left out; and an agreed delivery says what starts it and by when
 *   K8  Salt Admin: the card says payment first and offers Paid in place of Ready, says an hour is not held and the first with room, and marks full hours */
import { webcrypto } from "node:crypto";
import { orderBook } from "./orderbook-harness.mjs";
import { startAt, open as counter, LIST } from "./counter-b-kit.mjs";
import { richOwnerPage, byAct, cardOf, pickHour } from "./maker-act.mjs";

const J = JSON.stringify, H = 3600000, iso = (t) => new Date(t).toISOString(), slotOf = (t) => iso(Math.floor(t / H) * H + 8 * H).slice(0, 13);
export async function run({ ok, pageWork }) {
  const Wn = await import("../stmt/window.js"), O = await import("../stmt/orders.js"), W = await import("../stmt/words.js"), S = Wn.START;
  const now = Date.parse("2026-12-30T04:20:00.000Z");   /* 12:20 in Kuala Lumpur */
  const ord = (o = {}) => Object.assign({ id: "o1", u: "a", at: iso(now - 3 * H), product: "salt", qty: 1, total: 100, delivery: 10, mode: "deliver", status: "acknowledged", paid: 0, moved: 0, payments: [],
    history: [{ at: iso(now - 3 * H), status: "placed", by: "customer" }, { at: iso(now - 2 * H), status: "acknowledged", by: "desk" }] }, o);
  const pay = (t, amount, x) => Object.assign({ at: iso(t), amount }, x);

  /* K1 */
  const started = (o) => { const t = Wn.startedAt(ord(o), S); return t === null ? null : (t - now) / 60000; };
  ok(J([S.share, S.lead, S.bigLead, S.big, S.max]) === "[0.6,1,6,250,3]" && started({}) === null && started({ paid: 59, payments: [pay(now, 59)] }) === null
    && started({ paid: 60, payments: [pay(now - 40 * 60000, 20), pay(now - 10 * 60000, 40)] }) === -10
    && started({ paid: 60, payments: [pay(now - 30 * 60000, 60, { claim: "received", answered: iso(now) })] }) === -30
    && started({ paid: 0, claimed: 100, payments: [pay(now, 100, { claim: "waiting" })] }) === null
    && started({ paid: 60, claimed: 60, payments: [pay(now - 50 * 60000, 60, { claim: "waiting" }), pay(now - 10 * 60000, 60)] }) === -10 && started({ credit: 60 }) === -120
    && Wn.startNeed(ord({ paid: 25 }), S) === 35 && Wn.startNeed(ord({ paid: 60 }), S) === 0,
    "K1 the clock starts at the payment that brings the goods to 60%, from when they sent it once it is received, or at the Accept their credit was spent at; a claim still waiting starts nothing: "
    + J([started({}), started({ paid: 60, payments: [pay(now - 40 * 60000, 20), pay(now - 10 * 60000, 40)] }), started({ credit: 60 })]));

  /* K2 */
  const at15 = { slot: "2026-12-30T15" }, kept = (o, big, t = now) => Wn.slotKept(ord(o), big, t, S);
  ok(iso(Wn.payBy(ord(at15), false, S)) === "2026-12-30T06:00:00.000Z" && iso(Wn.payBy(ord(at15), true, S)) === "2026-12-30T01:00:00.000Z" && Wn.payBy(ord(), false, S) === null
    && kept(at15, false) === true && kept(at15, true) === false && kept(at15, false, now + 2 * H) === false && kept({}, false) === null
    && kept({ ...at15, paid: 60, payments: [pay(now, 60)] }, false, now + 2 * H) === true && kept({ ...at15, paid: 60, payments: [pay(now + 1.8 * H, 60)] }, false, now + 2 * H) === false,
    "K2 an hour is held while 60% is in by an hour before it, or six over 250, and not once that has passed unpaid or was paid after it");

  /* K3 */
  const slot = "2026-12-30T15", load = (l, t = now) => Wn.slotLoad(l, t, S);
  const three = [ord({ id: "a", slot }), ord({ id: "b", slot, sheet: "s1" }), ord({ id: "c", slot, sheet: "s1" }), ord({ id: "d", slot, status: "placed" })];
  const asap = ord({ id: "z", paid: 100, payments: [pay(now + 1.2 * H, 100)] });   /* 13:32 paid, so 15:00 at the earliest */
  ok(J(load(three)) === J({ [slot]: 3 }) && J(Wn.slotsFull(load(three), S)) === J([slot])
    && J(load([ord({ slot, moved: 1 }), ord({ slot, status: "done" }), ord({ slot, status: "cancelled" }), ord({ slot, mode: "collect" })])) === "{}"
    && J(load([ord({ slot })], now + 2 * H)) === "{}" && J(load([asap])) === J({ [slot]: 1 }) && J(load(three.concat([asap]))) === J({ [slot]: 3, "2026-12-30T16": 1 }) && J(load([ord()])) === "{}",
    "K3 an hour's deliveries are counted, a sheet once, what is out or ended or not held not at all, and one wanted as soon as possible takes the first hour with room after its clock: "
    + J([load(three), load(three.concat([asap])), load([ord({ slot })], now + 2 * H)]));

  /* K4 */
  const body = (x) => Object.assign({ product: "salt", qty: 1, mode: "deliver", unit: 100, total: 100, place: "Taman Contoh", forFriend: false, digest: "d" }, x);
  const place = (x, open = [], ctx = {}, by = "customer") => { const r = O.decidePlace("a", body(x), open, iso(now), "d", by, null, ctx); return r.ev ? r.ev.order.slot || "asap" : r.code || r.error; };
  const line = { id: "l", u: "a", status: "placed", sheet: "sheetAAAA0000001", product: "oil", total: 200 };
  ok(J([place({}), place({ slot: "2026-12-30T13" }), place({ slot: "2026-12-30T14" }), place({ total: 250 }), place({ total: 251 }), place({ total: 251, slot: "2026-12-30T17" }), place({ total: 251, slot: "2026-12-30T19" })])
    === J(["asap", "slotLead", "2026-12-30T14", "asap", "slotNeed", "slotBig", "2026-12-30T19"]) && place({ sheet: "sheetAAAA0000001" }, [line]) === "slotNeed"
    && place({ mode: "collect", total: 900 }) === "asap" && place({ total: 900 }, [], {}, "desk") === "asap" && place({ slot: "2026-12-30T13" }, [], {}, "desk") === "2026-12-30T13",
    "K4 an hour under one ahead is refused, and over 250 of goods, a sheet's lines together, as soon as possible and an hour under six ahead; his own order and a collection are not held: "
    + J([place({ slot: "2026-12-30T13" }), place({ total: 251 }), place({ total: 251, slot: "2026-12-30T17" }), place({ sheet: "sheetAAAA0000001" }, [line])]));
  ok(place({ slot: "2026-12-30T15" }, [], { load: { "2026-12-30T15": 3 } }) === "slotFull" && place({ slot: "2026-12-30T15" }, [], { load: { "2026-12-30T15": 2 } }) === "2026-12-30T15",
    "K4 an hour with three in it takes no more, and one with two does");
  const mine = ord({ status: "placed", slot: "2026-12-30T13", slotSpan: "13:00-14:00", history: [] });
  const re = (x) => { const r = O.decideReplace(mine, Object.assign(body({ rid: "r".repeat(32), week: "", slot: "2026-12-30T13" }), x), [mine], iso(now), "d", {}); return r.place ? r.place.order.slot : r.code; };
  ok(re({ qty: 2, total: 200 }) === "2026-12-30T13" && re({ qty: 3, total: 300 }) === "slotBig", "K4 an amendment keeps the hour it has, near as it is, unless it grows past 250: " + J([re({ qty: 2, total: 200 }), re({ qty: 3, total: 300 })]));

  /* K5 */
  const bk = orderBook({}), kv = { get: async () => null, put: async () => {}, list: async () => ({ keys: [] }) }, env = { ORDERBOOK: bk.ns, STMT: kv }, soon = slotOf(Date.now() + 30 * H), later = slotOf(Date.now() + 31 * H);
  const put = (u, x) => O.placeOrder(env, u, Object.assign({ product: "salt", qty: 1, mode: "deliver", unit: 100, total: 100, place: "Taman Contoh", week: "", slot: soon }, x)).then((r) => (r.order ? "ok" : r.code || r.error));
  const got = [await put("aaaa-aaaa"), await put("bbbb-bbbb"), await put("cccc-cccc", { sheet: "sheetAAAA0000001" }), await put("dddd-dddd"), await put("cccc-cccc", { product: "oil", sheet: "sheetAAAA0000001" }), await put("dddd-dddd", { slot: later })];
  const full = await O.fullHours(env);
  ok(J(got) === J(["ok", "ok", "ok", "slotFull", "ok", "ok"]) && J(full) === J([soon]), "K5 the order book counts an hour over every customer: a fourth is refused, a sheet's next line is its own delivery still, another hour is open, and the full hours are named alone: " + J([got, full]));

  /* K6 */
  const ready = (o) => { const x = ord(o), r = O.decideDesk(x, x.mode === "deliver" ? { status: "ready" } : { status: "ready", point: "Z9", pointAt: { lat: 3, lng: 101 } }, iso(now)); return r.ev ? "ready" : r.error; };
  ok(ready({}) === O.PAID_FIRST && ready({ paid: 59.9 }) === O.PAID_FIRST && ready({ paid: 60 }) === "ready" && ready({ mode: "collect", delivery: 0 }) === "ready" && ready({ mode: "collect", delivery: 0, prepay: true }) === O.PAID_FIRST
    && ready({ mode: "collect", delivery: 0, prepay: true, credit: 60 }) === "ready" && !!O.decideDesk(ord({}), { handover: { units: 1, mode: "deliver" } }, iso(now)).ev,
    "K6 Ready waits for 60% on a delivery and on an order paid in advance, never on a collection on credit, and what was handed over is still recorded: " + J([ready({}), ready({ paid: 60 }), ready({ mode: "collect", delivery: 0 })]));
  const cod = (o) => { const r = O.decideCustomer(ord(o), "method", { method: "cod" }, [ord(o)], iso(now)); return r.ev ? "cod" : r.code; };
  ok(cod({}) === "cashStart" && cod({ paid: 60 }) === "cod" && cod({ mode: "collect", delivery: 0 }) === "cod", "K6 a delivery takes no cash at the door before 60% is in, and the rest of it may be cash: " + J([cod({}), cod({ paid: 60 })]));

  /* K7 */
  const klDay = (t) => iso(t + 8 * H).slice(0, 10), shut = [slotOf(Date.now() + 26 * H)];
  const list = LIST(), P = await counter({ ok, pageWork, list, orders: [
    { ...ord({ id: "20261230000000-kaaa", slot: slotOf(Date.now() + 5 * H), slotSpan: "10:00-11:00" }) }, { ...ord({ id: "20261230000000-kbbb" }) },
    { ...ord({ id: "20261230000000-kccc", slot: slotOf(Date.now() + H), slotSpan: "10:00-11:00" }) }] });
  try {
    const { d, w } = P, real = w.fetch;
    w.fetch = async (path, init) => (String(path) === "/slots" ? { ok: true, status: 200, type: "basic", json: async () => ({ ok: true, full: shut }) } : real(path, init));
    const says = async (id) => { const r = d.querySelector('#pOrder [data-row="' + id + '"]'); if (!r) return "(no row)"; r.click(); await P.settle(); return d.querySelector("#pOrder .oscreen").textContent.replace(/\s+/g, " "); };
    const tab = d.querySelector('button[data-t="order"]'); tab.click(); await P.settle();
    const a = await says("20261230000000-kaaa"), b = await says("20261230000000-kbbb"), c = await says("20261230000000-kccc");
    ok(/Pay 60\.00 more by [0-9]{2}:00 on .* to keep your hour\. We start once 60% is paid\./.test(a) && /We start once 60% is paid: 60\.00 more\./.test(b) && /60% before we start on it/.test(b) && !/when it arrives/.test(b) && /60% was not paid in time for that hour, so it is not held\./.test(c),
      "K7 an agreed delivery says what is still to pay to start it, by when to keep its hour, and that an hour not paid for in time is not held: " + J([a.slice(-260), b.slice(-160), c.slice(-260)]));
    const sheet = async (q) => { const x = d.querySelector('#osheet [data-k="close"]'); if (x) x.click(); await startAt(d, "salt", q); await P.settle(); d.querySelector('#osheet [data-k="mode:1"]').click(); await P.settle(); await P.settle(); };
    const hours = () => { const day = d.getElementById("oDay"), out = []; if (!day) return out; for (const o of [...day.options].map((x) => x.value).slice(0, 3)) { const s = d.getElementById("oDay"); s.value = o; s.dispatchEvent(new w.Event("change", { bubbles: true })); out.push(...[...d.getElementById("oHour").options].map((x) => x.value).filter(Boolean)); } return out; };
    await sheet("1"); const soonOf = !!d.querySelector('#osheet [data-k="win:0"]'); d.querySelector('#osheet [data-k="win:1"]').click(); const small = hours();
    await sheet("5"); const none = !d.querySelector('#osheet [data-k^="win:"]'), must = d.getElementById("osheet").textContent, big = hours(), first = (l) => (Wn.slotStart(l[0]) - Date.now()) / H;
    ok(soonOf && none && /Over 250\.00, pick an hour at least six hours ahead/.test(must) && first(small) >= 1 && first(small) < 2.01 && first(big) >= 6 && first(big) < 7.01 && !small.includes(shut[0]) && !big.includes(shut[0]) && small.includes(slotOf(Date.now() + 27 * H)),
      "K7 up to 250 as soon as it can or an hour one ahead; over it no As soon as it can and hours six ahead; and a full hour is left out: " + J([soonOf, none, small.slice(0, 2), big.slice(0, 2), shut]));
  } finally { P.close(); }

  /* K8 */
  const base = { u: "abcd-efgh", product: "salt", qty: 1, total: 100, delivery: 10, mode: "deliver", place: "Taman Contoh", paid: 0, moved: 0, payments: [], msgs: [], at: iso(Date.now() - 5 * H), status: "acknowledged", ledgerKey: "CX1-ZED|2026-12-30|110",
    history: [{ at: iso(Date.now() - 5 * H), status: "placed", by: "customer" }, { at: iso(Date.now() - 4 * H), status: "acknowledged", by: "desk" }] };
  const busy = slotOf(Date.now() + 29 * H), lateSlot = slotOf(Date.now() + H);
  const A = await richOwnerPage({ pageWork, bare: true, review: (j) => ({ ...j, hours: null, orders: [{ ...base, id: "20261230010000-kwt1" }, { ...base, id: "20261230010000-klt1", slot: lateSlot, slotSpan: "10:00-11:00", paid: 60, payments: [{ at: iso(Date.now()), amount: 60, method: "cod" }] },
    { ...base, id: "20261230010000-knew", status: "placed", history: [], ledgerKey: undefined }, ...["1", "2", "3"].map((n) => ({ ...base, id: "20261230010000-kbz" + n, slot: busy, slotSpan: "10:00-11:00", total: 50 + (+n), ledgerKey: "CX1-ZED|2026-12-30|" + n }))] }) });
  try {
    const { d, w } = A, go = async (part, id) => { byAct(d, "nav.orders").click(); await A.work.quiet(); byAct(d, "part.orders." + part).click(); await A.work.quiet(); byAct(d, "order.open", id).click(); await A.work.quiet(); return cardOf(d, id); };
    const wait1 = await go("open", "20261230010000-kwt1"), words = wait1.textContent.replace(/\s+/g, " "), noReady = !byAct(wait1, "order.ready-deliver") && !!byAct(wait1, "order.paid");
    const late = await go("open", "20261230010000-klt1"), lw = late.textContent.replace(/\s+/g, " "), isReady = !!byAct(late, "order.ready-deliver");
    ok(/Payment first/.test(words) && /60% is paid before you start: 60\.00 more/.test(words) && noReady && isReady && /60% was paid at .*, after .*, so the hour is not held\. First hour with room: /.test(lw),
      "K8 an agreed delivery with nothing paid offers Paid in place of Ready and says what starts it; paid too late for its hour it is ready to make and says so, with the first hour with room: " + J([words.slice(0, 500), lw.slice(0, 600)]));
    const head = [...d.querySelectorAll("#oOrders h2, #oOrders h3")].map((x) => x.textContent).join(" | ");
    ok(/They pay first/.test(d.getElementById("oOrders").textContent), "K8 and the list files it under They pay first: " + head.slice(0, 200));
    const fresh = await go("todo", "20261230010000-knew"); pickHour(w, fresh, "order.window", busy);
    const sel = byAct(cardOf(d, "20261230010000-knew"), "order.window"), opt = sel && [...sel.options].find((x) => x.value === busy);
    ok(!!opt && / full$|, full$/.test(opt.textContent), "K8 the hour with three in it says full on his own choice, which stays his: " + J(opt && opt.textContent));
  } finally { A.w.close(); }
}
