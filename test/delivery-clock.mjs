/* test/delivery-clock.mjs: THE HOURS OF A DELIVERY (the owner's words of 31 Dec 2026 and 1 Jan 2027; stmt/window.js). Any hour from the next one on is asked for,
 * ASAP or an hour is chosen before Review, three deliveries go out in an hour, over 250 of goods is said to need a resupply run, perhaps, and each of these warns and
 * none refuses. NOTHING WAITS ON A PAYMENT BEFORE IT IS BEGUN: the 60% rule of v1773 is removed (1 Jan 2027). Each check is red under its own mutation
 * (test/delivery-clock.mutations.json). Every code is invented.
 *   K1  the hours are counted, paid or not: a sheet once, what is out or ended not at all, and as soon as possible takes the first hour with room
 *   K2  Place takes the next hour, as soon as possible over 250 and a full hour, from anyone
 *   K3  the order book counts it, over every customer, a fourth taken; GET /slots names the full hours and nobody
 *   K4  an unpaid delivery is made ready, handed over and takes cash at the door like any other
 *   K5  the customer's page: ASAP or an hour, neither preset; every hour from the next is offered; ASAP says it may take longer, a busy hour that it will be
 *       confirmed, a large order that it may need a resupply run; an agreed delivery is asked to pay, and nothing says 60%
 *   K6  Salt Admin: an accepted delivery with nothing paid offers Ready, asking nothing, with no Payment first; an order still to be agreed says what is out of
 *       the ordinary; goods out and owed are offered Paid */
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
  const slot = "2026-12-30T15", load = (l, t = now) => Wn.slotLoad(l, t, S);
  const three = [ord({ id: "a", slot }), ord({ id: "b", slot, sheet: "s1" }), ord({ id: "c", slot, sheet: "s1" }), ord({ id: "d", slot, status: "placed" })];
  const asap = ord({ id: "z", at: iso(now + 2.2 * H) });   /* placed 14:32 with nothing paid, so 15:00, the next hour */
  ok(J([S.big, S.max]) === "[250,3]" && S.share === undefined && J(load(three)) === J({ [slot]: 3 }) && J(Wn.slotsFull(load(three), S)) === J([slot])
    && J(load([ord({ slot, moved: 1 }), ord({ slot, status: "done" }), ord({ slot, status: "cancelled" }), ord({ slot, mode: "collect" })])) === "{}"
    && J(load([ord({ slot })], now + 4 * H)) === "{}" && J(load([asap], now + 2.2 * H)) === J({ [slot]: 1 }) && J(load(three.concat([asap]))) === J({ [slot]: 3, "2026-12-30T16": 1 }),
    "K1 an hour's deliveries are counted, paid or not, a sheet once, what is out or ended not at all, and one wanted as soon as possible takes the first hour with room: "
    + J([load(three), load(three.concat([asap])), load([asap], now + 2.2 * H)]));

  /* K2 */
  const body = (x) => Object.assign({ product: "salt", qty: 1, mode: "deliver", unit: 100, total: 100, place: "Taman Contoh", forFriend: false, digest: "d" }, x);
  const place = (x, open = [], ctx = {}, by = "customer") => { const r = O.decidePlace("a", body(x), open, iso(now), "d", by, null, ctx); return r.ev ? r.ev.order.slot || "asap" : r.code || r.error; };
  const line = { id: "l", u: "a", status: "placed", sheet: "sheetAAAA0000001", product: "oil", total: 200 }, S13 = "2026-12-30T13", S17 = "2026-12-30T17";
  ok(J([place({}), place({ slot: S13 }), place({ total: 251 }), place({ total: 251, slot: S17 }), place({ sheet: "sheetAAAA0000001" }, [line]), place({ slot: S17 }, [], { load: { [S17]: 3 } })]) === J(["asap", S13, "asap", S17, "asap", S17])
    && place({ slot: "2026-12-30T10" }) === "slot",
    "K2 the next hour, a large order as soon as possible or in any hour, and a full hour are all taken; an hour gone by is not: " + J([place({ slot: S13 }), place({ total: 251 }), place({ total: 251, slot: S17 }), place({ slot: "2026-12-30T10" })]));

  /* K3 */
  const bk = orderBook({}), kv = { get: async () => null, put: async () => {}, list: async () => ({ keys: [] }) }, env = { ORDERBOOK: bk.ns, STMT: kv }, soon = slotOf(Date.now() + 30 * H), later = slotOf(Date.now() + 31 * H);
  const put = (u, x) => O.placeOrder(env, u, Object.assign({ product: "salt", qty: 1, mode: "deliver", unit: 100, total: 100, place: "Taman Contoh", week: "", slot: soon }, x)).then((r) => (r.order ? "ok" : r.code || r.error));
  const got = [await put("aaaa-aaaa"), await put("bbbb-bbbb"), await put("cccc-cccc", { sheet: "sheetAAAA0000001" }), await put("dddd-dddd"), await put("cccc-cccc", { product: "oil", sheet: "sheetAAAA0000001" }), await put("dddd-dddd", { slot: later })];
  const full = await O.fullHours(env);
  ok(J(got) === J(["ok", "ok", "ok", "ok", "ok", "ok"]) && J(full) === J([soon]), "K3 the order book counts an hour over every customer: a fourth is taken, and the full hours are named alone: " + J([got, full]));

  /* K4 */
  const ready = (o) => { const x = ord(o), r = O.decideDesk(x, x.mode === "deliver" ? { status: "ready" } : { status: "ready", point: "Z9", pointAt: { lat: 3, lng: 101 } }, iso(now)); return r.ev ? "ready" : r.error; };
  const cod = (o) => { const r = O.decideCustomer(ord(o), "method", { method: "cod" }, [ord(o)], iso(now)); return r.ev ? "cod" : r.code; };
  ok(ready({}) === "ready" && ready({ mode: "collect", delivery: 0, prepay: true }) === "ready" && !!O.decideDesk(ord({}), { handover: { units: 1, mode: "deliver" } }, iso(now)).ev && cod({}) === "cod",
    "K4 a delivery with nothing paid is made ready, handed over and takes cash at the door: " + J([ready({}), cod({})]));

  /* K5 */
  const klDay = (t) => iso(t + 8 * H).slice(0, 10), shut = [slotOf(Date.now() + 26 * H)];
  const list = LIST(), P = await counter({ ok, pageWork, list, orders: [
    { ...ord({ id: "20261230000000-kaaa", slot: slotOf(Date.now() + 5 * H), slotSpan: "10:00-11:00" }) }, { ...ord({ id: "20261230000000-kbbb" }) },
    { ...ord({ id: "20261230000000-kccc", slot: slotOf(Date.now() - H), slotSpan: "10:00-11:00", history: [{ at: iso(Date.now() - 5 * H), status: "acknowledged", by: "desk" }] }) }] });
  try {
    const { d, w } = P, real = w.fetch;
    w.fetch = async (path, init) => (String(path) === "/slots" ? { ok: true, status: 200, type: "basic", json: async () => ({ ok: true, full: shut }) } : real(path, init));
    const says = async (id) => { const r = d.querySelector('#pOrder [data-row="' + id + '"]'); if (!r) return "(no row)"; r.click(); await P.settle(); return d.querySelector("#pOrder .oscreen").textContent.replace(/\s+/g, " "); };
    const tab = d.querySelector('button[data-t="order"]'); tab.click(); await P.settle();
    const a = await says("20261230000000-kaaa"), b = await says("20261230000000-kbbb"), c = await says("20261230000000-kccc");
    const pay1 = W.EN["ow.payNowCredit"];
    ok([a, b, c].every((x) => x.includes(pay1) && !/60%|was not paid in time/.test(x)), "K5 an agreed delivery is asked to pay, its hour begun or not, and nothing says 60%: " + J([a.slice(-200), c.slice(-200)]));
    const sheet = async (q) => { const x = d.querySelector('#osheet [data-k="close"]'); if (x) x.click(); await startAt(d, "salt", q); await P.settle(); d.querySelector('#osheet [data-k="mode:1"]').click(); await P.settle(); await P.settle(); };
    const hours = () => { const day = d.getElementById("oDay"), out = []; if (!day) return out; for (const o of [...day.options].map((x) => x.value).slice(0, 3)) { const s = d.getElementById("oDay"); s.value = o; s.dispatchEvent(new w.Event("change", { bubbles: true })); out.push(...[...d.getElementById("oHour").options].map((x) => x.value).filter(Boolean)); } return out; };
    const hint = (slot) => { const D = d.getElementById("oDay"); D.value = slot.slice(0, 10); D.dispatchEvent(new w.Event("change", { bubbles: true })); const h = d.getElementById("oHour"), t = [...h.options].find((x) => x.value === slot);
      h.value = slot; h.dispatchEvent(new w.Event("change", { bubbles: true })); return [t && t.textContent, [...d.querySelectorAll("#osheet .amb-field__hint")].map((x) => x.textContent).filter((x) => /Delivery will be/.test(x)).join(" ")]; };
    const win = (i) => d.querySelector('#osheet [data-k="win:' + i + '"]'), pressed = () => [0, 1].map((i) => win(i).getAttribute("aria-pressed") === "true"), byHour = () => win(1).click();
    const foot = () => d.getElementById("osheet").textContent, next = () => slotOf(Date.now() + H), nextOffered = (l) => l[0] === next() || Wn.slotStart(l[0]) - Date.now() <= H;
    await sheet("1"); const s1 = pressed(); win(0).click(); await P.settle(); const asapSays = foot(); byHour(); const small = hours(), near = hint(small[0]), full1 = hint(shut[0]);
    await sheet("5"); const s5 = pressed(); win(0).click(); await P.settle(); const big = foot(); byHour(); const near5 = hint(hours()[0]);
    ok(!s1[0] && !s1[1] && !s5[0] && !s5[1] && /ASAP may take longer at busy times\./.test(asapSays) && !/60%/.test(asapSays + near[1]) && !/resupply run/.test(asapSays)
      && /A large order may require a resupply run\. Prompt payment may be necessary to fulfil it\./.test(big) && !/six hours|sooner than usual/.test(big) && nextOffered(small) && small.includes(shut[0])
      && /busy$/.test(full1[0]) && /That hour is busy, so we will confirm it with you\./.test(full1[1]) && /Delivery will be between/.test(near[1]) && !/confirm it with you|resupply/.test(near[1]) && /resupply run/.test(near5[1]),
      "K5 neither ASAP nor an hour is preset, on a new sheet either; every hour from the next is offered; ASAP says it may take longer, a busy hour that it is confirmed, a large order that it may need a resupply run: "
      + J([s1, s5, small.slice(0, 2), full1, near, near5]));
  } finally { P.close(); }

  /* K6 */
  const base = { u: "abcd-efgh", product: "salt", qty: 1, total: 100, delivery: 10, mode: "deliver", place: "Taman Contoh", paid: 0, moved: 0, payments: [], msgs: [], at: iso(Date.now() - 5 * H), status: "acknowledged", ledgerKey: "CX1-ZED|2026-12-30|110",
    history: [{ at: iso(Date.now() - 5 * H), status: "placed", by: "customer" }, { at: iso(Date.now() - 4 * H), status: "acknowledged", by: "desk" }] };
  const busy = slotOf(Date.now() + 29 * H), lateSlot = slotOf(Date.now() - H);
  const A = await richOwnerPage({ pageWork, bare: true, review: (j) => ({ ...j, hours: null, orders: [{ ...base, id: "20261230010000-kwt1" }, { ...base, id: "20261230010000-klt1", slot: lateSlot, slotSpan: "10:00-11:00", paid: 60, payments: [{ at: iso(Date.now()), amount: 60, method: "cod" }] },
    { ...base, id: "20261230010000-knew", status: "placed", history: [], ledgerKey: undefined }, { ...base, id: "20261230010000-kbig", status: "placed", total: 300, qty: 3, history: [], ledgerKey: undefined },
      { ...base, id: "20261230010000-kout", moved: 1, movedOn: "2026-12-30", ledgerKey: "CX1-ZED|2026-12-30|9" }, ...["1", "2", "3"].map((n) => ({ ...base, id: "20261230010000-kbz" + n, slot: busy, slotSpan: "10:00-11:00", total: 50 + (+n), ledgerKey: "CX1-ZED|2026-12-30|" + n }))] }) });
  try {
    const { d, w } = A, go = async (part, id) => { byAct(d, "nav.orders").click(); await A.work.quiet(); byAct(d, "part.orders." + part).click(); await A.work.quiet(); byAct(d, "order.open", id).click(); await A.work.quiet(); return cardOf(d, id); };
    const wait1 = await go("open", "20261230010000-kwt1"), words = wait1.textContent.replace(/\s+/g, " "), pill = byAct(wait1, "order.ready-deliver");
    const sent = () => A.posts.filter((x) => x.route === "/all/maker/orders/20261230010000-kwt1/move" || (x.route.startsWith("/all/maker/orders/20261230010000-kwt1/") && x.route.endsWith("/move"))).map((x) => x.body);
    const noFirst = !!pill && pill.classList.contains("amb-pill") && !byAct(wait1, "order.paid") && !byAct(wait1, "order.handed") && !/Payment first|60%|not paid yet/.test(words);
    pill?.click(); await A.work.quiet();
    ok(noFirst && sent().length === 1 && sent()[0].status === "ready", "K6 an accepted delivery with nothing paid offers Ready as its pill, sends it asking nothing, and has no Payment first: " + J([noFirst, sent()]));
    const late = await go("open", "20261230010000-klt1"), lw = late.textContent.replace(/\s+/g, " ");
    ok(!/60%|First hour with room/.test(lw) && /Wanted 10:00 to 11:00 on /.test(lw) && !/They pay first/.test(d.getElementById("oOrders").textContent), "K6 an hour begun says only what was asked for, and no list is headed They pay first: " + lw.slice(0, 300));
    const fresh = await go("todo", "20261230010000-knew"); pickHour(w, fresh, "order.window", busy);
    const sel = byAct(cardOf(d, "20261230010000-knew"), "order.window"), opt = sel && [...sel.options].find((x) => x.value === busy);
    const warnOf = (c) => { const e = c.querySelector("[data-slotwarn]"); return e && !e.hidden ? e.textContent : ""; }, wFull = warnOf(cardOf(d, "20261230010000-knew")), wBig = warnOf(await go("todo", "20261230010000-kbig"));
    ok(/^Check first\. That hour has 3 deliveries already\.$/.test(wFull) && /^Check first\. Over 250\.00, so it may need a resupply run\.$/.test(wBig), "K6 an order still to agree says what is out of the ordinary over Agree: " + J([wFull, wBig]));
    const out = await go("open", "20261230010000-kout");
    ok(!!byAct(out, "order.paid") && !byAct(out, "order.ready-deliver") && !/Payment first|To make ready/.test(out.textContent) && /Delivered 30 Dec 2026/.test(out.textContent), "K6 goods handed over and still owed say so and are offered Paid, and no Ready: " + out.textContent.slice(0, 160));
    ok(!!opt && / full$|, full$/.test(opt.textContent), "K6 the hour with three in it says full on his own choice, which stays his: " + J(opt && opt.textContent));
  } finally { A.w.close(); }
}
