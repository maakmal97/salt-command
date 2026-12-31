/* test/delivery-clock.mjs: THE CLOCK OF A DELIVERY (the owner's words of 31 Dec 2026; stmt/window.js). Nothing is begun until 60% of the goods is paid, and
 * that is when the clock starts; an hour is usually asked for one hour ahead, six over 250 of goods; and three deliveries go out in an hour. Since the
 * owner's word later that day ("just need warning, and I will confirm") each of these warns and none refuses. Each check is red under its own mutation (test/delivery-clock.mutations.json). Every code is invented.
 *   K1  when the clock starts: the payment that brings it to 60%, a transfer from when they sent it once received, credit from the Accept, a claim
 *       still waiting not at all
 *   K2  an hour is held while 60% is in by its lead before it, one hour or six, and is not once that has passed
 *   K3  the hours are counted: a sheet once, what is out or ended not at all, an hour not held gives its place up, and as soon as possible takes the
 *       first hour with room
 *   K4  Place takes an hour near, as soon as possible over 250 and a full hour, from anyone
 *   K5  the order book counts it, over every customer, a fourth taken; GET /slots names the full hours and nobody
 *   K6  Ready is the owner's to give before the money; no cash at the door before 60%, unless the owner made it ready
 *   K7  the customer's page: every hour ahead is offered, one near or busy and as soon as it can over 250 said to be confirmed; an agreed delivery says what starts it and by when
 *   K8  Salt Admin: the card says payment first with Paid its pill, Ready and Handed over under it asking once; money late for its hour is said, with the first with room;
 *       an order still to be agreed says what is out of the ordinary; goods out and owed are offered Paid */
import { webcrypto } from "node:crypto";
import { orderBook } from "./orderbook-harness.mjs";
import { startAt, open as counter, LIST } from "./counter-b-kit.mjs";
import { richOwnerPage, byAct, cardOf, pickHour } from "./maker-act.mjs";

const J = JSON.stringify, H = 3600000, iso = (t) => new Date(t).toISOString(), slotOf = (t) => iso(Math.floor(t / H) * H + 8 * H).slice(0, 13);
export async function run({ ok, pageWork }) {
  const left = H - Date.now() % H; if (left < 20000) await new Promise((r) => setTimeout(r, left + 500));   /* the hours below are read off the real clock, so the checks never straddle one */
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
  const early = [{ at: iso(now - 9 * H), status: "acknowledged", by: "desk" }], at15 = { slot: "2026-12-30T15", history: early }, kept = (o, big, t = now) => Wn.slotKept(ord(o), big, t, S);
  ok(iso(Wn.payBy(ord(at15), false, S)) === "2026-12-30T06:00:00.000Z" && iso(Wn.payBy(ord(at15), true, S)) === "2026-12-30T01:00:00.000Z" && Wn.payBy(ord(), false, S) === null
    && kept(at15, false) === true && kept(at15, true) === false && kept(at15, false, now + 2 * H) === false && kept({}, false) === null
    && kept({ ...at15, paid: 60, payments: [pay(now, 60)] }, false, now + 2 * H) === true && kept({ ...at15, paid: 60, payments: [pay(now + 1.8 * H, 60)] }, false, now + 2 * H) === false,
    "K2 an hour is held while 60% is in by an hour before it, or six over 250, and not once that has passed unpaid or was paid after it");

  const near = { slot: "2026-12-30T13", history: [{ at: iso(now), status: "acknowledged", by: "desk" }, { at: iso(now + 60000), status: "acknowledged", by: "customer" }] };
  const moved = { slot: "2026-12-30T15", history: early.concat([{ at: iso(now), status: "acknowledged", by: "desk", note: "window moved earlier, to 2026-12-30T15" }]) };
  ok(kept(near, false) === true && kept(near, true, now + 0.5 * H) === true && kept(near, true, now + H) === false && kept(moved, true) === true && kept({ ...at15, status: "ready" }, true, now + 2 * H) === true
    && kept({ ...at15, history: early.concat([{ at: iso(now), status: "acknowledged", by: "customer" }]) }, true) === false,
    "K2 an hour the owner agreed to nearer than usual is held until it begins, one they moved it to as well, and one on an order they made ready is held, paid or not: "
    + J([kept(near, false), kept(near, true, now + 0.5 * H), kept(near, true, now + H), kept(moved, true), kept({ ...at15, status: "ready" }, true, now + 2 * H)]));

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
  const line = { id: "l", u: "a", status: "placed", sheet: "sheetAAAA0000001", product: "oil", total: 200 }, S13 = "2026-12-30T13", S17 = "2026-12-30T17";
  ok(J([place({}), place({ slot: S13 }), place({ total: 251 }), place({ total: 251, slot: S17 }), place({ sheet: "sheetAAAA0000001" }, [line]), place({ slot: S17 }, [], { load: { [S17]: 3 } })]) === J(["asap", S13, "asap", S17, "asap", S17])
    && place({ slot: "2026-12-30T10" }) === "slot",
    "K4 an hour near, a large order as soon as possible or under six hours ahead, and a full hour are all taken; an hour gone by is not: " + J([place({ slot: S13 }), place({ total: 251 }), place({ total: 251, slot: S17 }), place({ slot: "2026-12-30T10" })]));

  /* K5 */
  const bk = orderBook({}), kv = { get: async () => null, put: async () => {}, list: async () => ({ keys: [] }) }, env = { ORDERBOOK: bk.ns, STMT: kv }, soon = slotOf(Date.now() + 30 * H), later = slotOf(Date.now() + 31 * H);
  const put = (u, x) => O.placeOrder(env, u, Object.assign({ product: "salt", qty: 1, mode: "deliver", unit: 100, total: 100, place: "Taman Contoh", week: "", slot: soon }, x)).then((r) => (r.order ? "ok" : r.code || r.error));
  const got = [await put("aaaa-aaaa"), await put("bbbb-bbbb"), await put("cccc-cccc", { sheet: "sheetAAAA0000001" }), await put("dddd-dddd"), await put("cccc-cccc", { product: "oil", sheet: "sheetAAAA0000001" }), await put("dddd-dddd", { slot: later })];
  const full = await O.fullHours(env);
  ok(J(got) === J(["ok", "ok", "ok", "ok", "ok", "ok"]) && J(full) === J([soon]), "K5 the order book counts an hour over every customer: a fourth is taken, and the full hours are named alone: " + J([got, full]));

  /* K6 */
  const ready = (o) => { const x = ord(o), r = O.decideDesk(x, x.mode === "deliver" ? { status: "ready" } : { status: "ready", point: "Z9", pointAt: { lat: 3, lng: 101 } }, iso(now)); return r.ev ? "ready" : r.error; };
  ok(ready({}) === "ready" && ready({ mode: "collect", delivery: 0, prepay: true }) === "ready" && !!O.decideDesk(ord({}), { handover: { units: 1, mode: "deliver" } }, iso(now)).ev,
    "K6 a delivery and an order paid in advance are made ready, or handed over, before the money when the owner says so: " + J([ready({}), ready({ mode: "collect", delivery: 0, prepay: true })]));
  const cod = (o) => { const r = O.decideCustomer(ord(o), "method", { method: "cod" }, [ord(o)], iso(now)); return r.ev ? "cod" : r.code; };
  ok(cod({}) === "cashStart" && cod({ paid: 60 }) === "cod" && cod({ status: "ready" }) === "cod" && cod({ mode: "collect", delivery: 0 }) === "cod", "K6 a delivery takes no cash at the door before 60% is in unless it was made ready without waiting, and the rest of it may be cash: " + J([cod({}), cod({ paid: 60 })]));

  /* K7 */
  const klDay = (t) => iso(t + 8 * H).slice(0, 10), shut = [slotOf(Date.now() + 26 * H)];
  const list = LIST(), P = await counter({ ok, pageWork, list, orders: [
    { ...ord({ id: "20261230000000-kaaa", slot: slotOf(Date.now() + 5 * H), slotSpan: "10:00-11:00" }) }, { ...ord({ id: "20261230000000-kbbb" }) },
    { ...ord({ id: "20261230000000-kccc", slot: slotOf(Date.now() + H), slotSpan: "10:00-11:00", history: [{ at: iso(Date.now() - 5 * H), status: "acknowledged", by: "desk" }] }) }] });
  try {
    const { d, w } = P, real = w.fetch;
    w.fetch = async (path, init) => (String(path) === "/slots" ? { ok: true, status: 200, type: "basic", json: async () => ({ ok: true, full: shut }) } : real(path, init));
    const says = async (id) => { const r = d.querySelector('#pOrder [data-row="' + id + '"]'); if (!r) return "(no row)"; r.click(); await P.settle(); return d.querySelector("#pOrder .oscreen").textContent.replace(/\s+/g, " "); };
    const tab = d.querySelector('button[data-t="order"]'); tab.click(); await P.settle();
    const a = await says("20261230000000-kaaa"), b = await says("20261230000000-kbbb"), c = await says("20261230000000-kccc");
    ok(/Pay 60\.00 more by [0-9]{2}:00 on .* to keep your hour\. We start once 60% is paid\./.test(a) && /We start once 60% is paid: 60\.00 more\./.test(b) && /60% before we start on it/.test(b) && !/when it arrives/.test(b) && /60% was not paid in time for that hour, so we will confirm the time with you\./.test(c),
      "K7 an agreed delivery says what is still to pay to start it, by when to keep its hour, and that the time is confirmed again when it was not paid for in time: " + J([a.slice(-260), b.slice(-160), c.slice(-260)]));
    const sheet = async (q) => { const x = d.querySelector('#osheet [data-k="close"]'); if (x) x.click(); await startAt(d, "salt", q); await P.settle(); d.querySelector('#osheet [data-k="mode:1"]').click(); await P.settle(); await P.settle(); };
    const hours = () => { const day = d.getElementById("oDay"), out = []; if (!day) return out; for (const o of [...day.options].map((x) => x.value).slice(0, 3)) { const s = d.getElementById("oDay"); s.value = o; s.dispatchEvent(new w.Event("change", { bubbles: true })); out.push(...[...d.getElementById("oHour").options].map((x) => x.value).filter(Boolean)); } return out; };
    const hint = (slot) => { const D = d.getElementById("oDay"); D.value = slot.slice(0, 10); D.dispatchEvent(new w.Event("change", { bubbles: true })); const h = d.getElementById("oHour"), t = [...h.options].find((x) => x.value === slot);
      h.value = slot; h.dispatchEvent(new w.Event("change", { bubbles: true })); return [t && t.textContent, [...d.querySelectorAll("#osheet .amb-field__hint")].map((x) => x.textContent).filter((x) => /Delivery will be/.test(x)).join(" ")]; };
    const soonOf = () => !!d.querySelector('#osheet [data-k="win:0"]'), byHour = () => d.querySelector('#osheet [data-k="win:1"]').click(), first = (l) => (Wn.slotStart(l[0]) - Date.now()) / H;
    await sheet("1"); const s1 = soonOf(); byHour(); const small = hours(), far = hint(slotOf(Date.now() + 27 * H)), full1 = hint(shut[0]);
    await sheet("5"); const s5 = soonOf(); d.querySelector('#osheet [data-k="win:0"]').click(); await P.settle(); const must = d.getElementById("osheet").textContent; byHour(); const big = hours(), near5 = hint(slotOf(Date.now() + 3 * H)), far5 = hint(slotOf(Date.now() + 27 * H));
    ok(s1 && s5 && /Over 250\.00, we usually need six hours\. Ask for sooner and we will confirm it with you\./.test(must) && first(small) <= 1 && first(big) <= 1 && small.includes(shut[0])
      && /busy$/.test(full1[0]) && /That hour is busy, so we will confirm it with you\./.test(full1[1]) && /sooner than usual, so we will confirm/.test(near5[1]) && !/To keep it/.test(near5[1]) && !/confirm it with you/.test(far[1] + far5[1]) && /To keep it, 60% is paid by/.test(far5[1]),
      "K7 as soon as it can and every hour ahead are offered on any order; a near or busy one, and as soon as it can over 250, say they are confirmed with them: " + J([s1, s5, small.slice(0, 2), first(small), first(big), full1, near5, far5]));
  } finally { P.close(); }

  /* K8 */
  const base = { u: "abcd-efgh", product: "salt", qty: 1, total: 100, delivery: 10, mode: "deliver", place: "Taman Contoh", paid: 0, moved: 0, payments: [], msgs: [], at: iso(Date.now() - 5 * H), status: "acknowledged", ledgerKey: "CX1-ZED|2026-12-30|110",
    history: [{ at: iso(Date.now() - 5 * H), status: "placed", by: "customer" }, { at: iso(Date.now() - 4 * H), status: "acknowledged", by: "desk" }] };
  const busy = slotOf(Date.now() + 29 * H), lateSlot = slotOf(Date.now() + H);
  const A = await richOwnerPage({ pageWork, bare: true, review: (j) => ({ ...j, hours: null, orders: [{ ...base, id: "20261230010000-kwt1" }, { ...base, id: "20261230010000-klt1", slot: lateSlot, slotSpan: "10:00-11:00", paid: 60, payments: [{ at: iso(Date.now()), amount: 60, method: "cod" }] },
    { ...base, id: "20261230010000-knew", status: "placed", history: [], ledgerKey: undefined }, { ...base, id: "20261230010000-kbig", status: "placed", total: 300, qty: 3, history: [], ledgerKey: undefined },
      { ...base, id: "20261230010000-kout", moved: 1, movedOn: "2026-12-30", ledgerKey: "CX1-ZED|2026-12-30|9" }, ...["1", "2", "3"].map((n) => ({ ...base, id: "20261230010000-kbz" + n, slot: busy, slotSpan: "10:00-11:00", total: 50 + (+n), ledgerKey: "CX1-ZED|2026-12-30|" + n }))] }) });
  try {
    const { d, w } = A, go = async (part, id) => { byAct(d, "nav.orders").click(); await A.work.quiet(); byAct(d, "part.orders." + part).click(); await A.work.quiet(); byAct(d, "order.open", id).click(); await A.work.quiet(); return cardOf(d, id); };
    const wait1 = await go("open", "20261230010000-kwt1"), words = wait1.textContent.replace(/\s+/g, " "), rows = [byAct(wait1, "order.ready-deliver"), byAct(wait1, "order.handed")].map((b) => b && b.textContent), noReady = J(rows) === J(["Ready to deliver, not paid yet", "Handed over, not paid yet"]) && byAct(wait1, "order.paid").classList.contains("amb-pill");
    const sentTo = (end) => A.posts.filter((x) => x.route.startsWith("/all/maker/orders/20261230010000-kwt1/") && x.route.endsWith(end)).map((x) => x.body), press = async (act) => { byAct(cardOf(d, "20261230010000-kwt1"), act)?.click(); await A.work.quiet(); const says = (d.getElementById("ynSheet") || d.querySelector("dialog[open]") || d.body).textContent; return says; };
    const ask1 = await press("order.ready-deliver"), before = sentTo("/move").length; byAct(d, "ask.keep")?.click(); await A.work.quiet(); const keptBack = sentTo("/move").length; await press("order.ready-deliver"); byAct(d, "ask.go")?.click(); await A.work.quiet();
    ok(/Mark it ready before they pay\?/.test(ask1) && /60% is not paid yet: 60\.00 more/.test(ask1) && before === 0 && keptBack === 0 && sentTo("/move").length === 1 && sentTo("/move")[0].status === "ready",
      "K8 Ready before the money asks once, sends nothing on Not yet, and is sent on the yes: " + J([before, keptBack, sentTo("/move")]));
    await press("order.handed"); byAct(d, "ask.go")?.click(); await A.work.quiet();
    ok(sentTo("/handed").length === 1 && sentTo("/handed")[0].qty === 1, "K8 and so is the handover before the money: " + J(sentTo("/handed")));
    const late = await go("open", "20261230010000-klt1"), lw = late.textContent.replace(/\s+/g, " "), isReady = !!byAct(late, "order.ready-deliver");
    ok(/Payment first/.test(words) && /60% is usually paid before you start: 60\.00 more/.test(words) && noReady && isReady && /60% was paid at .*, after .*\. Keep the hour, or move it under Change\. First hour with room: /.test(lw),
      "K8 an agreed delivery with nothing paid offers Paid with Ready and Handed over under it; paid too late for its hour it is ready to make and says so, with the first hour with room: " + J([words.slice(0, 500), lw.slice(0, 600)]));
    const head = [...d.querySelectorAll("#oOrders h2, #oOrders h3")].map((x) => x.textContent).join(" | ");
    ok(/They pay first/.test(d.getElementById("oOrders").textContent), "K8 and the list files it under They pay first: " + head.slice(0, 200));
    const fresh = await go("todo", "20261230010000-knew"); pickHour(w, fresh, "order.window", busy);
    const sel = byAct(cardOf(d, "20261230010000-knew"), "order.window"), opt = sel && [...sel.options].find((x) => x.value === busy);
    const warnOf = (c) => { const e = c.querySelector("[data-slotwarn]"); return e && !e.hidden ? e.textContent : ""; }, wFull = warnOf(cardOf(d, "20261230010000-knew")), wBig = warnOf(await go("todo", "20261230010000-kbig"));
    ok(/^Check first\. That hour has 3 deliveries already\.$/.test(wFull) && /^Check first\. Over 250\.00 usually needs 6 hours, and this is as soon as possible\.$/.test(wBig), "K8 an order still to agree says what is out of the ordinary over Agree: " + J([wFull, wBig]));
    const out = await go("open", "20261230010000-kout");
    ok(!!byAct(out, "order.paid") && !byAct(out, "order.ready-deliver") && !/Payment first|To make ready/.test(out.textContent) && /Delivered 30 Dec 2026/.test(out.textContent), "K8 goods handed over and still owed say so and are offered Paid, and no Ready: " + out.textContent.slice(0, 160));
    ok(!!opt && / full$|, full$/.test(opt.textContent), "K8 the hour with three in it says full on his own choice, which stays his: " + J(opt && opt.textContent));
  } finally { A.w.close(); }
}
