/* engine/stages.mjs: THE ENTRY EACH ORDER STAGE MAKES (S1b of the Book plan). Lifted out of src/orders.js with no behaviour
 * change: the Accept entry (the pending row, at the goods he set for that one order, its key, and the floor no price goes under),
 * the handover with its early redate (and the key given back when it is rejected), cash, Received (the claim's allocation through
 * the engine's claimAlloc), the close, the cancellation, the amendment, and the account claim's rows.
 *
 * PURE. No env, KV, D1, fetch or clock: the order, the book, the drafts the caller read and the moment all come in as arguments,
 * and nothing it is handed is changed. The Worker (src/orders.js) reads, calls these, and queues; what a tap queues is what it
 * queued before. It is NOT in tools/engine.mjs's list, so the master's ENGINE block does not carry it, and nothing under stmt/ may
 * import it. The digest (stageDigest) and the drafter (draftRow) stay in src/drafter.js, and withPending, heldFor and bandFor come from engine/held.mjs (R2 (a)). */
import POSITION_ENGINE from "./position.mjs";
import { withPending, heldFor, bandFor } from "./held.mjs";
import { reasonOf, outsideBand, bandRefusal, markOf, markOk, heldWords } from "./oneoff.mjs";
import { twin } from "./wasm.mjs";

/* ---- WORDS AND FIGURES THE STAGES SHARE ------------------------------------------------------------------------------- */
export let rm = (n) => (Math.abs(n - Math.round(n)) < 0.005 ? String(Math.round(n)) : n.toFixed(2));
export let chargeOf = (b) => (b && typeof b.delivery === "number" && Number.isFinite(b.delivery) && b.delivery >= 0 ? +b.delivery.toFixed(2) : null);
/* Step 2: THE PRICE HE SETS ON THIS ONE ORDER at its acknowledgement, the goods to 2 dp. Absent, the
   order's own total; present and not a figure above nothing, refused. The board, the tiers and the pricing state never move. */
export let priceOf = (b) => {
  if (!b || b.total === undefined || b.total === null) return { price: null };
  const t = b.total;
  if (typeof t !== "number" || !Number.isFinite(t) || !(t > 0) || t > 1000000) return { error: "the price has to be a figure above nothing" };
  return { price: +t.toFixed(2) };
};

/* WHAT THEY OWE AT ONCE WITH THIS ORDER: the book's rows (the engine's partyOwedRM), the owner's agreed site orders whose
   row is not on the book yet, then this order with its delivery. Everything counts until paid. A SHEET IS ONE VERDICT: its lines, placed or agreed and not yet on the book, count together at their goods, the
   sheet's charge left out, so every line reads the same figure whichever is accepted first. The orders are the list the
   order was found in (findOrder), never a second read. STEP 2: A PRICE HE SETS ON A LINE MOVES THE SHEET'S FIGURE: a line
   agreed at his price counts at it and a line still placed at what it was placed at, so lines he prices differently can
   read different figures, each at the money it is agreed for. Offered again, an order keeps the verdict it was agreed on, as it
   keeps its charge: it has no move left to carry a new one. A book with no TERMS decides nothing. */
export const AGREED_ON_SITE = ["acknowledged", "ready"];
export function lateHistory(book, owner, today, terms) {
  if (!today) return { error: "the day was not read, so paid in advance after lateness cannot be decided: try again in a minute" };
  const E = POSITION_ENGINE, st = E.lateOffer(E.payDelays(book.sales || [], owner, today, terms), terms);
  const need = typeof terms.lateResetRepeat === "number" ? terms.lateResetRepeat : 3;
  return st.late && st.run < need ? { prepay: true, run: st.run, need } : { prepay: false };
}
/* THE ASSOCIATE REWARD AT AN ORDER. His reading, for Salt Admin behind Access only: the walk's progress, the
   step at today's landed cost, and for one order (a preview's figures, or a row by rid) its margin at landed cost and whether it takes
   them over: on top of the walk's PAID progress alone, so other unpaid orders are never counted ahead of it, at the lesser of today's
   step and the row's own promise (rwdStep). The unit's amount is its cost less what he gave under their own price since the last
   reward, never under nought. Nothing prices from it, and no figure of it travels to a customer: they are told one word (rwdOf). */
/* R3 (plan version 6): an associate's referees' first weeks, for his reading alone: the code, the last day of the week and the orders counted */
function r3Weeks(book, owner, walk) {
  const E = POSITION_ENGINE, state = book.state || {};
  return (state.INTRODUCTIONS || []).filter((e) => e && e.by === owner && typeof e.customer === "string" && E.r3Link(state, e.customer) === e)
    .map((e) => { const end = E.r3Until(e), last = new Date(Date.parse(end + "T00:00:00Z") - 864e5).toISOString().slice(0, 10);
      return { code: E.ownerCode(e.customer), since: e.since, last, orders: (walk && walk.r3 && walk.r3.by && walk.r3.by[E.ownerCode(e.customer)]) || 0 }; })
    .filter((w, i, all) => w.orders > 0 || w.since === all.reduce((m, x) => (x.since > m ? x.since : m), ""));
}
/* a referee's order: whose first week it counts in, for his card (codes, behind Access). Under a partner introducer,
   from the scheme's partner day, it counts only over the day's Median at its size (the engine's overMedian): a row on its own stamp, an order not
   yet rowed on its size, goods and the Median handed in (`order`) */
export function r3For(book, code, rid, day, order) {
  const E = POSITION_ENGINE, state = book.state || {}, link = E.r3Link(state, code);
  if (!link) return null;
  const row = rid ? (book.sales || []).find((s) => s && s.rid === rid) : null;
  const end = E.r3Until(link), last = new Date(Date.parse(end + "T00:00:00Z") - 864e5).toISOString().slice(0, 10);
  const probe = row || (typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day) ? Object.assign({ customer: code, date: day }, order || {}) : null);   /* an order not yet rowed: its Pending day */
  return { by: link.by, since: link.since, last, counts: probe ? E.r3Of(book, probe) === link.by && E.overMedian(E.partnerGate(book, link.by), probe) : null };
}
/* the reward unit raised on an order of theirs, or null */
function unitOn(book, owner, rid) {
  const E = POSITION_ENGINE, two = (n) => +(+n).toFixed(2);
  const unit = rid ? (book.sales || []).find((s) => s && s.rewardOf && s.rewardOf === rid && !s.cancelled && E.ownerCode(s.customer) === owner) : null;
  return unit ? { rid: unit.rid, cost: two(unit.cost), given: two(+unit.given || 0), net: two(Math.max(0, +unit.cost - (+unit.given || 0))), delivered: +unit.deliveredQty > 0.009 } : null;
}
export function rewardReading(book, code, opts = {}) {
  const E = POSITION_ENGINE, owner = E.ownerCode(code);
  const acc = E.rewardAccount(book, owner);
  if (!acc.associate) return { associate: false, r3For: r3For(book, owner, opts.rid || null, opts.day || null,
    +opts.qty > 0 && Number.isFinite(+opts.goods) ? { qty: +opts.qty, total: +opts.goods, medRM: opts.med, medQty: +opts.qty } : null) };
  /* a stood-down associate earns nothing more (the engine's standDown), so no order of theirs is
     read toward a unit or promised one at Accept (rewardCrossOf), and Salt Admin draws no meter for them */
  const off = E.standDown(book.sales, owner);
  /* a unit raised before that day still goes with its order (the fold hands it over), so the reading still names it */
  if (off) return { associate: true, standDown: off, unit: unitOn(book, owner, opts.rid), error: "This associate stood down on " + off + ", with their first written-off sale, and earns no more reward." };
  const walk = E.rewardWalk(book, owner);
  if (!walk || walk.error || walk.step == null) return { associate: true, error: (walk && walk.error) || "This book states no step." };
  const two = (n) => +(+n).toFixed(2);
  const out = { associate: true, departed: !!acc.departed, times: walk.times, rate: walk.rate, step: walk.step, progress: walk.progress, next: walk.next,
    given: walk.given, net: two(Math.max(0, walk.rate - walk.given)), order: null, unit: null, r3: r3Weeks(book, owner, walk) };
  const row = opts.rid ? (book.sales || []).find((s) => s && s.rid === opts.rid) : null;
  out.unit = row && row.rid ? unitOn(book, owner, row.rid) : null;
  const qty = row ? +row.qty : +opts.qty, goods = row ? E.txGoods(row) : +opts.goods;
  if (!(qty > 0) || !Number.isFinite(goods) || (row && (row.product || "salt") !== "salt")) return out;
  const paid = !!row && E.txDates(row).fullPaid;
  /* a partner's order counts only over the day's Median (the engine's overMedian): a row by rid on its own stamp, an order at
     Accept on the Median and the day handed in (opts.med, opts.day; with no day it is read as on the day, the safe side). Under it, it reaches nothing and
     adds no margin. An order for a friend, on his -R account from the scheme's friend day, counts at or over the Median
     (the engine's friendRow): the probe carries the account the order books to (opts.party, else the code read), and the order says it is one (friend) */
  const gate = E.partnerGate(book, owner);
  const probe = row || { customer: typeof opts.party === "string" && opts.party ? opts.party : code, date: typeof opts.day === "string" && opts.day ? opts.day : (gate ? gate.since : null),
    qty, total: goods, medRM: opts.med, medQty: qty };
  const under = !!gate && !E.overMedian(gate, probe), friend = !!gate && E.friendRow(gate, probe);
  const own = row && row.cost != null && row.qty > 0 ? E.txUnitCost(row) : null, promised = row && +row.rwdRate > 0 ? +row.rwdRate : null;
  /* a row stamped at Accept is measured at the lesser of its own cost and the rate the promise was made at, so a lot landing after Accept never clears it */
  const unitCost = own != null ? (promised != null && promised < own ? promised : own) : promised != null ? promised : +opts.unitCost > 0 ? +opts.unitCost : walk.rate;
  const margin = under ? 0 : two(goods - qty * unitCost), step = row && +row.rwdStep > 0 ? Math.min(+row.rwdStep, walk.step) : walk.step;
  const before = walk.progress;   /* a paid row is in it already, so its margin is not added */
  const reaches = !paid && before + margin >= step - 0.005;
  out.order = Object.assign({ rid: row ? row.rid : null, margin, paid, step, rate: two(unitCost), reaches: reaches && !under, short: paid ? 0 : two(Math.max(0, step - before - margin)) },
    under ? { under: true } : {}, friend ? { friend: true } : {});
  return out;
}
/* THE LOYALTY UNIT AT AN ORDER: a customer's walk (the engine's loyaltyWalk) and, for one
   order (a preview's size, goods and card, or a row by rid), whether it takes them to the next `every` units: on top of the walk's PAID units alone,
   at or above their own price for that size (the card at Accept, the row's listRM over listQty after), and only while they are not paused today.
   Nothing prices from it and no figure of it reaches a customer but the share of the next unit the publish seals. */
export function loyalReading(book, code, opts = {}) {
  const E = POSITION_ENGINE, owner = E.ownerCode(code);
  const walk = E.loyaltyWalk(book, owner, opts.today || undefined);
  if (!walk || !walk.walks) return { walks: false, why: walk ? walk.why : null };
  const out = { walks: true, every: walk.every, since: walk.since, earned: walk.earned, units: walk.units, next: walk.next, paused: walk.paused, why: walk.why,
    order: null, unit: null };
  const row = opts.rid ? (book.sales || []).find((s) => s && s.rid === opts.rid) : null;
  const unit = row && row.rid ? (book.sales || []).find((s) => s && s.rewardOf === row.rid && s.loyal && !s.cancelled) : null;
  if (unit) out.unit = { rid: unit.rid, cost: +(+unit.cost).toFixed(2), delivered: +unit.deliveredQty > 0.009 };
  const qty = row ? +row.qty : +opts.qty, goods = row ? E.txGoods(row) : +opts.goods;
  if (!(qty > 0) || !Number.isFinite(goods) || (row && (row.product || "salt") !== "salt")) return out;
  const list = row ? (+row.listRM > 0 ? +row.listRM * qty / (+row.listQty > 0 ? +row.listQty : qty) : null) : (+opts.card > 0 ? +opts.card : null);
  const at = list != null && goods >= list - 0.005, paid = !!row && E.txDates(row).fullPaid;
  const reaches = !paid && at && !walk.paused && walk.units + qty >= walk.every - 1e-9;
  out.order = { rid: row ? row.rid : null, qty, at, paid, reaches, short: paid ? 0 : +Math.max(0, walk.every - walk.units - qty).toFixed(2) };
  return out;
}
/* the verdict at Accept: { cross, step, rate } for an associate, the step it is promised at; { cross, loyal } for a customer's loyalty unit
   (opts: their card at the size, and today, Kuala Lumpur's day) */
export function rewardCrossOf(book, code, qty, goods, unitCost, opts = {}) {
  const r = rewardReading(book, code, { qty, goods, unitCost, med: opts.med, day: opts.day, party: opts.party });
  if (r.associate) return !r.error && !r.departed && r.order && r.order.reaches ? { cross: true, step: r.order.step, rate: r.order.rate } : { cross: false };
  const l = loyalReading(book, code, { qty, goods, card: opts.card, today: opts.today });
  return l.walks && l.order && l.order.reaches ? { cross: true, loyal: true } : { cross: false };
}
/* THE ONE WORD THE ORDER CARRIES (CUSTOMER_FIELDS), from the book on the return leg: "given" once a reward row names the order's row (terminal),
   null to clear a "cross" that no longer holds (another order of theirs crossed first, or a payment of theirs was undone), else nothing to say.
   A new lot never clears it: the promise is the row's rwdStep. */
export function rwdOf(book, row, now, today) {
  if (!row || (row.product || "salt") !== "salt") return undefined;
  if (!row.rid) return undefined;
  const own = POSITION_ENGINE.ownerCode(row.customer);   /* R3: the associate's unit raised on a referee's order is never the referee's word */
  const units = (book.sales || []).filter((s) => s && s.rewardOf && s.rewardOf === row.rid && !s.cancelled && POSITION_ENGINE.ownerCode(s.customer) === own);
  if (units.some((s) => +s.deliveredQty > 0.009)) return now === "given" ? undefined : "given";   /* given once the unit is handed over (Fable's review) */
  if (units.length) return undefined;   /* raised and waiting for its handover: the word stands */
  if (now !== "cross") return undefined;
  if (POSITION_ENGINE.txDates(row).fullPaid) return null;
  /* a loyalty unit's cross (rwdLoyal on the row) holds while it is at their price, they are not paused, and no other order crossed first */
  const r = row.rwdLoyal ? loyalReading(book, row.customer, { rid: row.rid, today }) : rewardReading(book, row.customer, { rid: row.rid });
  return r.order && r.order.reaches ? undefined : null;
}
export function advanceOf(book, o, code, delivery, ctx) {
  if (ctx.again) return { prepay: !!o.prepay, owedWith: null, ceiling: null };
  const terms = (book.state && book.state.TERMS) || {};
  const ceiling = typeof terms.ceiling === "number" && Number.isFinite(terms.ceiling) ? terms.ceiling : null;
  if (ceiling == null) return { prepay: false, owedWith: null, ceiling: null };
  if (!Array.isArray(ctx.orders)) return { error: "the site's orders were not read, so paid in advance cannot be decided: try again in a minute" };
  const E = POSITION_ENGINE, owner = E.ownerCode(code);
  const keys = new Set((book.sales || []).map((s) => E.ovKey(s)));
  const onBook = (k, p) => !!k && (keys.has(k) || keys.has(E.ovRekey(k, p)));
  const onSheet = (x) => !!o.sheet && x.sheet === o.sheet && x.u === o.u;
  const mineToo = ctx.orders.filter((x) => x.id !== o.id && x.code && E.ownsCode(owner, x.code));
  const agreed = mineToo.filter((x) => !onSheet(x) && AGREED_ON_SITE.includes(x.status) && !onBook(x.ledgerKey, x.product))
    .reduce((a, x) => a + Math.max(0, (+x.total || 0) + (+x.delivery || 0) - (+x.paid || 0) - (+x.credit || 0)), 0);
  const sheet = mineToo.filter((x) => onSheet(x) && (x.status === "placed" || (AGREED_ON_SITE.includes(x.status) && !onBook(x.ledgerKey, x.product))));
  const lines = sheet.reduce((a, x) => a + Math.max(0, (+x.total || 0) - (+x.paid || 0) - (+x.credit || 0)), 0);
  /* judged on what is left after their credit (ctx.credit), which is paid already */
  const mine = Math.max(0, (+o.total || 0) + (sheet.length ? 0 : (+delivery || 0)) - (+ctx.credit || 0));
  const owedWith = +(E.partyOwedRM(book.sales, owner) + agreed + lines + mine).toFixed(2);
  /* V5b2c: a customer who has EVER paid late pays in advance until three payments
     in a row are on time. It reads the engine's lateOffer, the one state machine, over payDelays on the book's rows: on time is
     within the term, a paid-in-advance order counts once handed over, an amount open past the term is late today. */
  const late = lateHistory(book, owner, ctx.today, terms);
  if (late.error) return late;
  return { prepay: owedWith > ceiling + 0.004 || late.prepay, owedWith, ceiling, late: late.prepay ? late : null };
}
/* the refusal a tap gives when its payment would take the row past what it can still take. A claim of
   theirs is also told how it is answered: Received, on the book already, which the site takes only once its order has
   heard of the money (the return leg, in the minute after the mirror is re-seeded), or Not found */
export function pastRoom(room, o, entry, word, claim, overOk) {
  const r = room ? room(ledgerKeyOf(o), entry) : null, rm = +((entry && entry.payload) || {}).cash || 0;
  if (!r || !(rm > r.left + 0.004)) return null;
  const due = +((+o.total + (+o.delivery || 0)) - (+o.paid || 0) - (+o.credit || 0)).toFixed(2);
  /* cash past what the row owes is a refund the fold raises, so it passes while nothing else is on its way to the row
     and the row owes what the order does, so the refund he is told is the one the fold raises */
  if (overOk && !(r.on > 0.004) && Math.abs(r.left - due) < 0.005) return null;
  return { status: 409, error: "the row owes " + r.owes.toFixed(2)
    + (r.on > 0.004 ? ", and " + r.on.toFixed(2) + " of it is on its way already, received or waiting under Approve and not folded yet" : "")
    + ", so " + rm.toFixed(2) + " " + word + " would pay it past what it owes" + (r.left > 0.004 ? ": " + r.left.toFixed(2) + " is what it can still take" : "")
    + (claim ? ". " + (r.on > 0.004 ? "Once that is folded, answer" : rm > due + 0.004 ? "Answer" : "Within the minute its order hears of the book: then answer")
      + " it Received, on the book already, if you recorded it, or Not found" : "") };
}
export function claimOrderFlight(sales, orders, u, by = {}, off = new Set()) {
  const cash = {}, ready = [];
  const add = (k, rm) => { rm = +(+rm).toFixed(2); if (k && rm > 0.004) by[k] = +((by[k] || 0) + rm).toFixed(2); };
  const done = new Set(orders.filter((o) => o.u === u && o.status === "done").map((o) => o.id));
  const byRid = new Map();
  for (const s of sales) { const k = POSITION_ENGINE.ovKey(s); cash[k] = (cash[k] || 0) + (+s.cash || 0); if (s && s.rid) byRid.set(s.rid, s); }
  for (const o of orders) {
    if (o.u !== u || !o.ledgerKey || off.has(o.id) || ["cancelled", "declined"].includes(o.status)) continue;
    const lk = rowKeyFor(o, { byRid });   /* V4a: the row's key as the book names it, whether or not the pass has reached the order; item 3A: by its rid first */
    if (o.status === "ready") ready.push(lk);
    add(lk, done.has(o.id) ? (+o.paid || 0) - (+((o.queued || {}).paid) || 0) : (+o.paid || 0) + (+o.credit || 0) + (+o.claimed || 0) - (cash[lk] || 0));   /* the row's cash holds their credit too (Fable) */
  }
  return { by, ready };
}
export function claimRows(book, c, fl) {
  const sales = (book.sales || []).map((s) => { const on = fl && fl.by[POSITION_ENGINE.ovKey(s)];
    return on ? Object.assign({}, s, { cash: +((+s.cash || 0) + on).toFixed(2) }) : s; });
  const alloc = POSITION_ENGINE.claimAlloc(sales, c.code, +c.amount, fl && fl.ready);
  const date = klDate(new Date(c.at)), method = c.method + (c.account ? " via " + c.account : "");
  const entries = alloc.rows.map((r, i) => ({ at: new Date(Date.parse(c.at) + i).toISOString(), type: "SELL", party: r.party, qty: 0, total: r.rm,
    status: "Payment", by: "customer", claim: true, claimId: c.id,
    raw: "Payment of " + r.rm + " on " + r.party + ", against the account (claim " + c.id + "), by " + method,
    payload: { mode: "amend", kind: "Fulfilment", direction: "SELL", party: r.party, rid: r.rid || null, orderKey: r.key, orderCode: null, linkTo: null,
      assoc: null, downstream: null, date, qty: 0, total: 0, cash: r.rm, kg: 0, note: "Paid on the statements site against the account, by " + method + "." } }));
  return { alloc, entries };
}
/** The amendment as a Correction restating the row's size, the goods' price and the delivery charge. */
export function amendEntry(order, code, figs, was, now, mode) {
  const at = atOf(now);
  const books = partyOnBook(order, code);
  const said = ["qty", "total", "delivery"].filter((k) => Math.abs(figs[k] - was[k]) > 0.0004).map((k) => (k === "qty" ? "size " : k === "total" ? "goods " : "delivery ") + was[k] + " to " + figs[k]);
  /* a change of way; on goods already out it restates the row's handover, before any it is the order's alone */
  const way = mode === "deliver" ? "delivered" : mode === "collect" ? "collected" : null;
  if (way) said.push("way " + (order.mode === "deliver" ? "delivered" : "collected") + " to " + way);
  const fields = { qty: figs.qty, total: figs.total, delivery: figs.delivery };
  if (way && (+order.moved || 0) > 0.0004) fields.handover = way;
  return {
    at: at.toISOString(), type: "SELL", party: books, qty: figs.qty, total: figs.total, status: "Amendment",
    raw: "Amended " + books + ", order " + order.id + ": " + said.join(", "),
    payload: { mode: "amend", kind: "Correction", direction: "SELL", party: books, rid: ridFor(order),
      orderKey: ledgerKeyOf(order), orderCode: null, linkTo: null, assoc: null, downstream: null,
      date: klDate(at), qty: 0, total: 0, cash: 0, kg: 0,
      fields,
      note: "Amended after Accept for order " + order.id + ": " + said.join(", ") + "." }
  };
}

/* IT IS THE ENGINE'S ovKey AND NOTHING ELSE: `${party}|${date}|${total}`, the total as the row
   carries it. It was written here with toFixed(2) and every amendment missed its row by the two
   noughts, which is the sort of thing that only shows when the chain is driven end to end. */
/* AND ovKey BUILDS IT, from the goods, the carriage and the product the row will carry, so the key
   and the row cannot part: `party|date|amount` on salt, as it always was, and `|product` after it on any other book. */
export let orderKeyFor = (code, date, total, product, delivery) => POSITION_ENGINE.ovKey({ customer: code, date, total, delivery, product });
/* the Kuala Lumpur day as the eight-hour shift the engine uses elsewhere, not toLocaleDateString's language
   and zone tables. Equal on every instant from 1982 to the year 9999 (Malaysia has kept UTC+8 since 01 Jan 1982 and has no summer time); an instant
   that is no date reads "Invalid Date", as toLocaleDateString's did. */
/* the instant a stage is dated: the caller's own (a Date, or what new Date reads), else the engine's one clock */
const atOf = (now) => (now instanceof Date ? now : new Date(now || POSITION_ENGINE.now()));
export let klDate = (now) => {
  const t = atOf(now).getTime();
  return isNaN(t) ? "Invalid Date" : new Date(t + 8 * 36e5).toISOString().slice(0, 10);
};

/* ---- THE DAY OF THE SALE (plan version 4, part 3c, Fable's F2) -----------------------------------------------------------
 * His stall sale may be dated the day it happened, on his road alone and only with Handed over and paid now, so one day rides
 * every stage: the pending row, the handover (here and on the Counter, movedOn) and the payment, and nothing reads late. Bounded:
 * not after today, at most ON_DAYS back, not before ON_SINCE (the reward and loyalty walks' start), and not before the book's
 * newest lot of it, so the Floor and the cost are the day's as they are today's. `newest` is that lot's day, or null. */
export const ON_SINCE = "2026-10-21", ON_DAYS = 30;
export let isDay = (v) => /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(String(v || "")) && !isNaN(Date.parse(v + "T00:00:00Z"))
  && new Date(v + "T00:00:00Z").toISOString().slice(0, 10) === v;
export let dayBack = (today, n) => { const d = new Date(today + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
export function onFault(on, today, newest, theirs) {
  if (!isDay(on)) return "the day of the sale is a date";
  if (on > today) return "the day of the sale cannot be after today";
  if (on < dayBack(today, ON_DAYS)) return "a sale is dated at most " + ON_DAYS + " days back";
  if (on < ON_SINCE) return "a sale is dated 21 Oct 2026 or after";
  if (isDay(newest) && on < newest) return "the newest lot of it came in on " + newest + ", so the sale is dated that day or after";
  /* Fable's review: and not before their own newest salt row (`theirs`), since the reward and loyalty walks read their rows in the order paid */
  if (isDay(theirs) && on < theirs) return "their newest salt sale is dated " + theirs + ", so this one is dated that day or after";
  return "";
}
/* Fable's review: HIS DAY HOLDS ONLY ON THE DAY HE PLACED IT, where Handed over and paid now runs; an order left Placed and agreed later, or
   paid and handed over on a later day, is dated as that day, so nothing is recorded as done on a day it was not */
export let onLive = (order, at) => !!order && isDay(order.on) && !!order.at && klDate(at) === klDate(new Date(order.at));
/* ---- ONE SHEET, ONE TRIP (one delivery for a trip of several books) ----------------
 * The delivered lines of one sheet of theirs are one trip: the Desk names it from the sheet (the same id for every line, nothing stored on the order),
 * its one delivery rides the sheet's first line still standing (by id), and a line joins it only on the day its siblings' rows are dated, since a
 * trip is one day's (the engine's tripFault). `orders` is every order the site handed over. */
export function tripOf(o) {
  if (!o || o.mode !== "deliver" || typeof o.sheet !== "string" || !o.sheet) return null;
  const h = /^[0-9a-f]+$/i.test(o.sheet) ? BigInt("0x" + o.sheet) : [...o.sheet].reduce((n, c) => (n * 131n + BigInt(c.charCodeAt(0))) % (10n ** 18n), 0n);
  return "t" + String(h % (10n ** 16n)).padStart(16, "0");
}
export let tripLines = (o, orders) => (tripOf(o) ? [o].concat((orders || []).filter((x) => x && x.id !== o.id && x.u === o.u && x.sheet === o.sheet
  && x.mode === "deliver" && !["cancelled", "declined"].includes(x.status))).sort((a, b) => POSITION_ENGINE.textOrder(String(a.id), String(b.id))) : [o]);
export let tripCarrier = (o, orders) => tripLines(o, orders)[0];
/* the day an order's stages are dated: its own day of the sale, on the day he placed it, else the day of the stage */
export let dayOf = (order, at) => (onLive(order, at) ? order.on : klDate(at));

/* ---- ON BEHALF OF A FRIEND ----------------------------
 * An associate's own order and one placed for somebody else are no longer told apart by what they
 * buy; they tick it, and a ticked order books to their `<CODE>-R` bucket exactly as a phone-entered
 * downsell does. NOTHING HERE DOES THE BOOKING: the entry carries `stream: "R2"` and `assoc`, which
 * is the shape the drafter already takes, and the drafter calls the engine's own bookR2. A second
 * copy of that rule would be a second kind of downsell in the book.
 *
 * THE KEY NAMES THE ROW AS IT WILL STAND, so it is built on the BUCKET, because that is the party
 * the fold will write. Built on the associate's own code, every later amendment would miss its row.
 */
export let bucketFor = (code) => POSITION_ENGINE.bookR2({}, "customer", code, null).customer;
export let partyOnBook = (order, code) => (order && order.forFriend ? bucketFor(code) : code);
/* THE KEY AN ORDER NAMES ITS ROW BY, for every stage it builds and every road here that looks the row up: its own
   ledgerKey, given the product's tail where it lacks one, so an order still holding the old shape never
   names a salt twin's row by the old shape */
export let ledgerKeyOf = (order) => POSITION_ENGINE.ovRekey(order && order.ledgerKey, order && order.product) || null;
/* EVERY ORDER FOLLOWS ITS ROW BY RID. The one reader of an order's row: the row its
   `rid` names, while that row is live and of the order's own book, and its key the row's key AS IT STANDS, so a Correction that moved the key moves no
   order off its row; else, as before, the row its key names (`byKey`, rowIndex's). A rid naming a cancelled row falls back to the key, so a row he
   cancelled and booked again reads as it always did (Opus's M1: a rid moves only by a mark naming the old and the new). `idx` is { byKey, byRid }
   (Maps); `tally`, when given, is a Map of reader to the ids of the orders read by key that should have named their row by rid (accepted, not a
   test, not ended, their row on the book), which the seven days before version B count. ADDITIVE: an order with no rid reads exactly as before. */
export let ridLive = (o, idx) => {
  const r = o && typeof o.rid === "string" && o.rid && idx && idx.byRid ? idx.byRid.get(o.rid) : null;
  /* Fable's M1: and of the order's own account, its code or their bucket: a row moved to another party never takes this order's moves */
  return r && !r.cancelled && (r.product || "salt") === ((o && o.product) || "salt") && !!o.code && POSITION_ENGINE.ownerCode(r.customer) === o.code ? r : null;
};
export function rowFor(o, idx, tally, reader) {
  const r = ridLive(o, idx);
  if (r) return { row: r, k: POSITION_ENGINE.ovKey(r), by: "rid" };
  const k = ledgerKeyOf(o), row = k && idx && idx.byKey ? idx.byKey.get(k) || null : null;
  if (tally && row && o && !o.test && !["cancelled", "declined", "placed"].includes(o.status)) {
    const l = tally.get(reader || "?") || new Set();
    tally.set(reader || "?", l.add(o.id));
  }
  return { row, k, by: "key" };
}
/* the key an order's row is read by, for a reader that holds key-indexed figures (the open rows, money on its way): the rid's row's key when live, else its own */
export let rowKeyFor = (o, idx) => rowFor(o, idx).k;
/* the one live row a tap reads for an order: its rid's, else the first live row its key names, as before */
export function orderRow(book, o) {
  const sales = (book && book.sales) || [], byRid = new Map();
  if (o && o.rid) for (const s of sales) if (s && s.rid === o.rid) byRid.set(s.rid, s);
  const r = ridLive(o, { byRid });
  if (r) return r;
  const k = ledgerKeyOf(o);
  return sales.find((s) => s && !s.cancelled && POSITION_ENGINE.ovKey(s) === k);
}
/* rowRoom reads a row by the rid an entry names: a tap with no entry of its own names the order's */
const ridOwn = (o) => (ridFor(o) ? { at: "", payload: { rid: ridFor(o) } } : null);
/* the rid a stage entry carries, so the drafter finds the row by rid first (findRow), as the fold does */
const ridFor = (o) => (o && typeof o.rid === "string" && /^[a-z]\d{1,6}$/i.test(o.rid) ? o.rid : null);
/* A ROW'S NEW NAME IS NEVER ANOTHER ROW'S. An amendment, a close or an early
   handover's redate moves the key its row is named by (party, day, goods and delivery, book), and the book names one row a key: where the
   moved key is already another row's (live or ended, as Accept reads a twin), both rows stick, every later stage of both is refused and
   the tie-out names neither. The row that already carries `key`; null when the key does not move, or no other row carries it. */
export function keyClash(book, o, key) {
  const own = ledgerKeyOf(o);
  if (!key || !own || key === own) return null;
  /* item 3A (Fable's L6): the order's own row, named by its rid, is never its own twin */
  return ((book && book.sales) || []).find((s) => s && POSITION_ENGINE.ovKey(s) === key && !(o.rid && s.rid === o.rid)) || null;
}
const clashError = (row, what) => ({ status: 409, twin: true, error: "a sale of theirs on the book" + (row.rid ? ", " + row.rid + "," : "")
  + " is on that day at that figure, and the book keeps one row of it a day: " + what });

/** The pending row an acknowledged order becomes: agreed, nothing paid, nothing moved. */
export function pendingEntry(order, code, now) {
  const at = atOf(now);
  const date = dayOf(order, at);   /* plan version 4: the day of the sale he set, else the acknowledgement's */
  const delivery = +(order.delivery || 0);
  /* THE ROW TAKES THE GOODS AND THE CARRIAGE APART, and the KEY keeps them together.
     The site has always kept them apart (stmt/page.js prints "x for the goods and amount y delivery")
     and this is where they were folded back into one figure on the way to the book. The row now
     carries what the site sent; the order key is still what the customer agreed to pay, which is the
     two together, because that key is written onto a LIVE order and a key that moved would orphan
     every order in flight. */
  const goods = +(+order.total).toFixed(2);
  const owed = +(order.total + delivery).toFixed(2);
  const friend = !!order.forFriend;
  const books = partyOnBook(order, code);
  /* the general location the customer typed stays on the site, on his card: a note reaches the
     committed book, and free text a customer typed is the one thing here that could carry a street */
  const note = "Ordered on the statements site, order " + order.id + ", acknowledged"
    + (friend ? ", on behalf of a friend" + (order.buyer ? ", their customer " + order.buyer : "") : "")
    + (order.mode === "deliver" ? ", to be delivered" : ", to collect")
    + (delivery > 0 ? ", delivery " + delivery : "")
    /* a price he set on this order at its acknowledgement, and what they placed at. Never of an order past the list, which
       was asked for and placed at no figure: the row of his offer on one would read "placed at 0", and a take's row is his offer's */
    + (typeof order.asked === "number" && order.asked > 0.004 && Math.abs(order.asked - goods) > 0.004 ? ", priced at " + goods + " on this order, placed at " + order.asked : "")
    /* the day they asked for rides as fixed words, never their text; the row stays dated at the acknowledgement */
    + (/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(order.wantBy || "") ? ", wanted by " + order.wantBy : "")
    + ". Nothing paid and nothing handed over yet.";
  const raw = "SELL " + books + " " + order.qty + " " + (order.product || "salt") + " " + owed
    + ", nothing paid, nothing moved (order " + order.id + ")";
  return {
    at: at.toISOString(), type: "SELL", party: books, qty: order.qty, total: goods, status: "Pending", raw,
    orderKey: orderKeyFor(books, date, goods, order.product || "salt", delivery),
    payload: { mode: "new", product: order.product || "salt", direction: "SELL", party: code, newId: null,
      date, qty: order.qty, total: goods, delivery, cash: 0, kg: 0,
      /* plan version 4, part 3e: the end buyer he named on an associate's order for a friend, noted on the row and credited nothing (bookR2) */
      assoc: friend ? code : null, stream: friend ? "R2" : null, downstream: friend && order.buyer ? order.buyer : null,
      kind: null, orderCode: null, linkTo: null, note,
      handover: null, second: null }
  };
}

/** What a customer paid, as a Fulfilment against the row the acknowledgement made. `cash`: money he took at the
 *  handover and recorded on the card (S11 11.8, 11.12), the one payment the site did not hear first: the desk's own
 *  entry, said as his and marked `by: "desk"`, so the desk never reads it as a payment of theirs waiting on him. */
export function payEntry(order, code, amount, now, cash) {
  const at = atOf(now);
  const date = dayOf(order, at);   /* plan version 4: an order dated the day of the sale is paid that day */
  const rm = +(+amount).toFixed(2);
  const books = partyOnBook(order, code);
  const method = cash ? "cash at the counter" : (order.method ? (order.method + (order.account ? " via " + order.account : "")) : "not stated");
  return {
    at: at.toISOString(), type: "SELL", party: books, qty: 0, total: rm, status: "Payment", by: cash ? "desk" : "customer",
    raw: "Payment of " + rm + " on " + books + ", order " + order.id + ", by " + method,
    payload: { mode: "amend", kind: "Fulfilment", direction: "SELL", party: books, rid: ridFor(order),
      orderKey: ledgerKeyOf(order), orderCode: null, linkTo: null, assoc: null, downstream: null,
      date, qty: 0, total: 0, cash: rm, kg: 0,
      note: (cash ? "Cash received at the handover, recorded on the desk, order " + order.id : "Paid on the statements site, order " + order.id + ", by " + method) + "." }
  };
}

/** S6 6.5: a claim's own Fulfilment, flagged as a claim for his check and stamped with the claim's moment, the one
 *  builder for the reconcile that queues it and the Received that answers it before it is queued. */
export function claimEntry(order, p) {
  const e = payEntry(Object.assign({}, order, { method: p.method || null, account: p.account || null }), order.code, p.amount, new Date(p.at));
  e.orderId = order.id; e.claim = true; e.claimOf = p.at;
  return e;
}

/** What was handed over, as a Correction: the running total, the day, and who moved it. */
export function handoverEntry(order, code, units, now) {
  const at = atOf(now);
  /* the day HE typed it on the site: movedOn is that moment's Kuala Lumpur day, so the Correction
     and the order agree even when this runs after midnight; a record from before movedOn falls back */
  const date = order.movedOn || klDate(at);
  const moved = +(+units).toFixed(2);
  const books = partyOnBook(order, code);
  const how = order.mode === "deliver" ? "delivered" : "collected";
  const was = moved > 0 ? redateFrom(order, date) : "";
  return Object.assign({
    at: at.toISOString(), type: "SELL", party: books, qty: moved, total: 0, status: "Handover",
    raw: moved + " unit " + how + " to " + books + ", order " + order.id + ", on " + date,
    payload: { mode: "amend", kind: "Correction", direction: "SELL", party: books, rid: ridFor(order),
      orderKey: ledgerKeyOf(order), orderCode: null, linkTo: null, assoc: null, downstream: null,
      date, qty: 0, total: 0, cash: 0, kg: 0,
      fields: Object.assign({ deliveredQty: moved, deliveredOn: date, handover: how }, was ? { date } : {}),
      note: moved + " unit " + how + " for order " + order.id + redateWords(was, date) + "." }
  }, was ? { redate: true } : {});
}

/* The first later handover moves a wanted-day order from its acknowledgement's date. */
export function redateFrom(order, date) {
  if (!order || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(order.wantBy || "")) return "";
  if (+((order.queued || {}).moved) > 0) return "";
  const rowOn = String(order.ledgerKey || "").split("|")[1] || "";
  const h = order.history || [];
  let ack = null;
  for (let i = h.length - 1; i >= 0 && !ack; i--) if (h[i] && h[i].status === "acknowledged" && h[i].by === "desk" && !h[i].note) ack = h[i].at;
  if (!ack || isNaN(Date.parse(ack)) || rowOn !== klDate(new Date(ack))) return "";
  return /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date || "") && date > rowOn ? rowOn : "";
}
const redateWords = (was, date) => (was ? ", its first handover, so the row moves from " + was + " to " + date : "");
export let keyAfter = (order, e) => (e.status === "Close" || e.redate ? closedKey(order, e.redate ? e.payload.fields.date : undefined) : ledgerKeyOf(order));

/** S11 11.9: an order closed at what was handed over, as a Correction restating the row: its size and the
 *  goods' total at what went, what was handed over and when. The cost follows the size in the fold. */
export function closeEntry(order, code, now) {
  const at = atOf(now);
  const date = order.movedOn || klDate(at);
  const books = partyOnBook(order, code);
  const how = order.mode === "deliver" ? "delivered" : "collected";
  const qty = +(+order.qty).toFixed(3), goods = +(+order.total).toFixed(2), was = (order.closed && order.closed.qty) || qty;
  const from = +order.moved > 0 ? redateFrom(order, date) : "";
  return Object.assign({
    at: at.toISOString(), type: "SELL", party: books, qty, total: goods, status: "Close",
    raw: "Closed at " + qty + " unit " + how + " to " + books + " for " + goods + ", order " + order.id + ", of " + was + " ordered",
    payload: { mode: "amend", kind: "Correction", direction: "SELL", party: books, rid: ridFor(order),
      orderKey: ledgerKeyOf(order), orderCode: null, linkTo: null, assoc: null, downstream: null,
      date, qty: 0, total: 0, cash: 0, kg: 0,
      fields: Object.assign({ qty, total: goods, deliveredQty: +(+order.moved || 0).toFixed(3), deliveredOn: date, handover: how }, from ? { date } : {}),
      note: "Closed at " + qty + " unit " + how + " for order " + order.id + ", of the " + was + " ordered" + redateWords(from, date) + "." }
  }, from ? { redate: true } : {});
}
/* THE ROW'S NAME MOVES WITH ITS TOTAL: the engine's ovKey of the row as the close leaves it, the party and the
   day kept from the key the acknowledgement wrote. Later stages then wait for the close to fold, as a first
   stage waits for its pending row, and the return leg finds the row by the name it will carry. */
/* V4a: and the product the order carries, so a close keeps a row's tail. `date` is a day a stage restates in place of
   the key's own: Step 2's early handover redates the row, and its key moves here as a close's does. */
export let closedKey = (order, date) => {
  const [party, was] = String(order.ledgerKey || "").split("|");
  return POSITION_ENGINE.ovKey({ customer: party, date: date || was, total: +(+order.total).toFixed(2), delivery: +order.delivery || 0, product: order.product });
};

/** Either side withdrew it: the row is cancelled, and the fold raises any refund itself. */
export function cancelEntry(order, code, why, now) {
  const at = atOf(now);
  const date = klDate(at);
  const books = partyOnBook(order, code);
  return {
    at: at.toISOString(), type: "SELL", party: books, qty: 0, total: 0, status: "Cancellation",
    raw: "Cancellation on " + books + ", order " + order.id + ", recorded " + date,
    payload: { mode: "amend", kind: "Cancellation", direction: "SELL", party: books, rid: ridFor(order),
      orderKey: ledgerKeyOf(order), orderCode: null, linkTo: null, assoc: null, downstream: null,
      date, qty: 0, total: 0, cash: 0, kg: 0,
      note: "Withdrawn on the statements site by " + (why === "desk" ? "the desk" : "the customer") + ", order " + order.id + "." }
  };
}

/* ---- THE STAGE'S OWN MOMENT -----------------------------------------------------
 * A draft's id IS the entry's `at`, so entries stamped with one pass's clock collapse to ONE draft in the drafter's byAt map,
 * and a row is never made. An entry is stamped with the moment its stage
 * happened on the site instead: the acknowledgement's history event, the last payment, the handover
 * (movedAt), the withdrawal. Two stages are two moments, so two ids; a stage queued again after a
 * failed mark lands on the same id, which the drafter's INSERT OR IGNORE collapses; and the pending
 * row is dated the day he agreed it rather than the day the cron noticed (acknowledged at 23:59 and
 * reconciled at 00:00 it would be dated tomorrow, inside its own key). Where a record carries
 * no movedAt, the handover's own history note stands in, and the pass's clock is the last resort. */
export function stageAt(order, job, now) {
  const h = (order && order.history) || [];
  const last = (test) => { for (let i = h.length - 1; i >= 0; i--) if (h[i] && test(h[i])) return h[i].at; return null; };
  let at = null;
  if (job === "ack") at = last((x) => x.status === "acknowledged" && x.by === "desk");
  else if (job === "pay") { const p = ((order && order.payments) || []).filter((x) => x && !x.claim); at = p.length ? p[p.length - 1].at : null; }   /* a claim is stamped by its own moment (S6) */
  else if (job === "move") at = (order && order.movedAt) || last((x) => x.by === "desk" && / unit (delivered|collected)$/.test(String(x.note || "")));
  else if (job === "cancel") at = last((x) => x.status === "cancelled" || x.status === "declined");
  else if (job === "close") at = (order && order.closed && order.closed.at) || null;
  const d = at ? new Date(at) : null;
  return d && !isNaN(d.getTime()) ? d : (atOf(now));
}

/* ---- ACCEPT: THE PENDING ROW AT THE GOODS HE SET, AND THE ONE LINE NO PRICE GOES UNDER (rule 5) ---------------------------
   The order as it is agreed: the charge the site decides (typed for a delivery, nought for a collection) and, when he sets a
   price on this one order, the goods at it with what they placed it at kept beside it as `asked`. The entry, its key and its
   note are all built on the agreed order, so the row, its key and the digest are drafted on what he set. */
/* plan version 3: AN EQUAL ORDER ROWED TODAY. Two tests, as the book has them. A row is NAMED by its key: party, day,
   goods and delivery together, and book (the engine's ovKey, no size and no order in it), and a key naming two rows sticks every later stage of
   both (findRow refuses it, a payment by key lands on the first): so another order whose row would carry this one's key is refused at the
   preview, and so at Accept, with the way on (refuse it, say why). The fold's REPLAY test is party, book, day, size and goods (the
   delivery not in it): an order equal to another there but keyed apart (another delivery charge) is two rows that never stick, and is marked
   `second` so the fold takes it. Both read ANOTHER order of the SAME ACCOUNT AND ROW (findOrder hands over every order on the site; for a friend
   books to the associate's -R bucket, another party): `twinCandidates` names them, and the desk finds each one's pending row (queued, or waiting
   under Approve after a yes of his) and the day that row is dated (src/orders.js previewAck), so `siteTwins` reads rows as `{order, day}`. */
export function twinCandidates(agreed, others) {
  /* Fable's re-check: only an order whose own figures could be a twin is a candidate, so the desk reads D1 for those alone, normally none */
  const d = +(+agreed.delivery || 0).toFixed(2), g = +(+agreed.total || 0).toFixed(2);
  const may = (x) => { const xg = +(+x.total || 0).toFixed(2), xd = +(+x.delivery || 0).toFixed(2);
    return Math.abs((xg + xd) - (g + d)) < 0.005 || (+x.qty === +agreed.qty && Math.abs(xg - g) < 0.005); };
  return (others || []).filter((x) => x && x.id !== agreed.id && x.u === agreed.u && !!x.forFriend === !!agreed.forFriend
    && (x.product || "salt") === (agreed.product || "salt") && may(x));
}
export function siteTwins(agreed, rows, today) {
  const d = +(+agreed.delivery || 0).toFixed(2), g = +(+agreed.total || 0).toFixed(2);
  const out = { key: [], fold: [] };
  for (const r of rows || []) {
    const x = r && r.order;
    if (!x || r.day !== today) continue;
    const xg = +(+x.total || 0).toFixed(2), xd = +(+x.delivery || 0).toFixed(2);
    if (Math.abs((xg + xd) - (g + d)) < 0.005) out.key.push(x);
    else if (+x.qty === +agreed.qty && Math.abs(xg - g) < 0.005) out.fold.push(x);
  }
  return out;
}
export function acceptEntry(o, code, delivery, price, now) {
  const agreed = Object.assign({}, o, { delivery: o.mode === "deliver" ? (delivery || 0) : 0 }, price != null ? { total: price, asked: +(+o.total).toFixed(2) } : {});
  const entry = pendingEntry(agreed, code, now);
  entry.orderId = o.id;
  return { agreed, entry };
}
/* HIS ACCEPT SPENDS THEIR CREDIT. The order keeps its true price, the Floor, the Set
   Price and their % untouched, and up to what it comes to, goods and delivery together, the credit is booked on its pending row as cash already
   paid (`cash`, with `credit` saying how much of it is credit), the way s190 and s191's set-off was booked by hand; the fold closes the refunds
   it spends (the engine's setOffCredit). The caller reads the figure (src/credit.js creditFor) and gives none on an order for a friend. */
export function withCredit(entry, credit) {
  const p = entry && entry.payload, c = +(+credit || 0).toFixed(2);
  if (!p || !(c > 0.004)) return entry;
  const use = +Math.min(c, (+p.total || 0) + (+p.delivery || 0)).toFixed(2);
  if (!(use > 0.004)) return entry;
  p.cash = use; p.credit = use;
  p.note = String(p.note || "").replace(/\. Nothing paid and nothing handed over yet\.$/, "") + ". " + use + " of it paid by their credit, the refunds of theirs the fold closes; nothing handed over yet.";
  entry.raw = String(entry.raw || "").replace(", nothing paid, nothing moved", ", " + use + " paid by their credit, nothing moved");
  return entry;
}
/* what the row says the order paid, less the credit the order carries apart from `paid`: the return leg, a settled order's restatement
   and the tie-out read it, so the credit is never told to the order as a payment of theirs */
export let rowPaidFor = (o, row) => +Math.max(0, POSITION_ENGINE.txPaid(row) - (+(o && o.credit) || 0)).toFixed(2);
/* never under the floor at this size: the one line no price he sets goes under (rule 5). A price is set only against the
   floor AT this size: none known, or only a carded size below it (an older snapshot), and no price can be set on it. `fl` is
   the drafter's floorFor answer, or its heldFor answer (a partner's own figure is held to his partner price at every size,
   `held` "partner", and the words name it, the refusal's `floor` staying the Floor itself and his figure `held` beside it;
   and a partner's order for a friend to the middle price, `held` "friend", "their friend price", oneoff.mjs's heldWords);
   null when no price is set, or the price holds. */
export function floorRefusal(price, fl, qty) {
  if (price != null && (!fl || !fl.exact))
    return { ok: false, status: 409, underFloor: true, floor: fl ? { rm: fl.floor, at: fl.at, exact: false } : null,
      error: "no floor is known at " + qty + " unit, so no price can be set on it: accept it at theirs" };
  if (price != null && price < fl.floor - 0.005) {
    const r = Object.assign({ ok: false, status: 409, underFloor: true, floor: { rm: fl.floor, at: fl.at, exact: fl.exact },
      error: rm(price) + " is under " + (heldWords(fl.held) || "the floor") + " of " + rm(fl.floor) + " at " + qty + " unit, so it cannot be set" },
      heldWords(fl.held) ? { floor: { rm: fl.trueFloor != null ? fl.trueFloor : fl.floor, at: fl.at, exact: fl.exact }, held: { rm: fl.floor, mark: fl.held, under: true } } : {});
    /* Fable's re-check: `underFloor` rides only on a refusal under the Floor itself, never on one under his partner or friend price and over the Floor */
    if (heldWords(fl.held) && !(price < (fl.trueFloor != null ? fl.trueFloor : fl.floor) - 0.005)) delete r.underFloor;
    return r;
  }
  return null;
}

/* ---- THE BOOK A STAGE'S ENTRY IS DRAFTED AGAINST --------------------------------------------------------------------------
   Not on the book yet, the pending row as it was drafted is what will land, and an early handover's redate stands in the
   row it moves. `rd` is the redate entry's draft ({entry, status}) or null and `ackRow` the pending row's draft ({row, status})
   or null, both read by the caller (ackRowWanted says whether the second is needed). Returns { ok, against, waits } or the
   refusal. The book is never changed. */
const NO_ROW = (r, imported) => imported ? ({ ok: false, status: 409, error: "an older sale's order changes on the book, not here" }) : ({ ok: false, status: 409, error: "its pending row " + (r ? "was rejected" : "is not drafted yet") + ", so there is no row for this to amend" });
/* A ROW IS ON THE BOOK WHEN THE BOOK'S SALES HOLD IT, not only
   when the OPEN snapshot lists it. OPEN is derived (the Desk's open rows at the Book's derived revision): it lags a row the tap booked into the
   Book at once, and it never lists a row paid and handed over in full. Read alone, it would draft a stage against the book with its Accept row
   added a second time, and the drafter refuses the twin. A live sale under the key is the row; a cancelled one is not. */
export let keyOnBook = (book, key) => {
  if (!key) return false;
  const open = (book && book.state && book.state.OPEN && book.state.OPEN.byKey) || {};
  return !!open[key] || ((book && book.sales) || []).some((s) => s && !s.cancelled && POSITION_ENGINE.ovKey(s) === key);
};
/* whether a stage's preview reads the order's early-handover redate: only while its row is not on the book under the stage's key (Fable's re-check:
   a redate already booked, read again, rebuilt the redated row beside itself and the drafter refused the twin) */
export let redateWanted = (book, entry, o) => !keyOnBook(book, entry.payload.orderKey) && !!(o && o.queued && o.queued.redate);
export let ackRowWanted = (book, entry, rd) =>
  rd && rd.status !== "rejected" ? !keyOnBook(book, JSON.parse(rd.entry).payload.orderKey) : !keyOnBook(book, entry.payload.orderKey);
export function stageAgainst(book, entry, rd, ackRow, imported) {
  if (rd && rd.status !== "rejected") {
    const re = JSON.parse(rd.entry), was = re.payload.orderKey, day = re.payload.fields.date;
    let base = book;
    if (!keyOnBook(book, was)) {
      if (!ackRow || ackRow.status === "rejected") return NO_ROW(ackRow, imported);
      base = withPending(book, JSON.parse(ackRow.row));
    }
    const row = (base.sales || []).find((s) => POSITION_ENGINE.ovKey(s) === was);
    if (!row) return { ok: false, status: 409, error: "the row its first handover redates is not on the book, so there is no row for this to amend" };
    const sales = base.sales.filter((s) => s !== row), st = Object.assign({}, base.state || {}), op = Object.assign({}, st.OPEN || {});
    op.byKey = Object.assign({}, op.byKey || {}); delete op.byKey[was]; st.OPEN = op;
    return { ok: true, waits: true, against: withPending(Object.assign({}, base, { sales, state: st }), Object.assign({}, row, { date: day })) };
  }
  if (!keyOnBook(book, entry.payload.orderKey)) {
    if (!ackRow || ackRow.status === "rejected") return NO_ROW(ackRow, imported);
    return { ok: true, waits: true, against: withPending(book, JSON.parse(ackRow.row)) };
  }
  return { ok: true, waits: false, against: book };
}

/* ---- THE ENTRY A JOB OF THE RECONCILE MAKES, stamped with its stage's own moment (stageAt) -------------------------------
   `told` is the payment a pay job carries; null for a job this does not make. WHO ENDED IT is read off the event that ended
   it: a cancellation of his own was noted in the committed row as the customer's. */
export function jobEntry(job, order, code, told, now) {
  if (job === "ack") return pendingEntry(order, code, stageAt(order, job, now));
  if (job === "pay") return payEntry(order, code, told, stageAt(order, job, now));
  if (job === "move") return handoverEntry(order, code, +order.moved || 0, stageAt(order, job, now));
  if (job === "close") return closeEntry(order, code, stageAt(order, job, now));
  if (job === "cancel") {
    const ended = [...(order.history || [])].reverse().find((x) => x && (x.status === "cancelled" || x.status === "declined"));
    return cancelEntry(order, code, ended && ended.by === "desk" ? "desk" : "customer", stageAt(order, job, now));
  }
  return null;
}
/* a move he rejected, offered again: the same entry under a fresh moment, its key in the shape the row key has now (V4a) */
export function againEntry(rejected, o, at) {
  const entry = Object.assign({}, rejected, { at: at.toISOString() });
  if (entry.payload && entry.payload.orderKey) entry.payload = Object.assign({}, entry.payload, { orderKey: POSITION_ENGINE.ovRekey(entry.payload.orderKey, o.product) });
  return entry;
}
/* A CLOSE OR REDATE HE REJECTS NEVER LANDS, so the row keeps the name it had: the key the order is given back, or null */
export let keyGivenBack = (entry, o) => ((entry.status === "Close" || entry.redate) && entry.payload && entry.payload.orderKey ? POSITION_ENGINE.ovRekey(entry.payload.orderKey, o.product) : null);

/* ---- THE TAPS: what each queues, from the order and what the caller read ------------------------------------------------
   Each answers as stageTap's build does: { error, status } | { again: stage } | { entry, site, shown, ... }. None reads a store. */

/** Collected or Delivered: the running total handed over, or a close at what was. `rej` is the newest rejected move, if any. */
export function handoverTap(o, body, at, rej, book) {
  const qty = body && body.qty;
  if (typeof qty !== "number" || !Number.isFinite(qty) || qty < 0 || qty > +o.qty + 0.004) return { error: "the units handed over have to be a figure from zero to the " + o.qty + " ordered" };
  /* S11 11.9: CLOSE AT WHAT WAS HANDED OVER is a close only under the size, as the site decides it; its row is the
     one Correction restating size and total (closeEntry), so that is the row his yes is the digest of, and a close
     at what is already out is a tap of its own, never "that is what the order already says" */
  const closing = body.close === true && qty < +o.qty - 0.004;
  if (closing && !(qty > 0)) return { error: "nothing was handed over, so there is nothing to close at: cancel it instead" };
  if (!closing && Math.abs(qty - (+o.moved || 0)) < 0.0004) {
    if (rej && Math.abs(qty - (+((rej.entry.payload.fields || {}).deliveredQty) || 0)) < 0.0004) return { again: "move" };
    return { status: 409, error: "that is what the order already says was handed over" };
  }
  /* stamped as the site stamps it: the Kuala Lumpur day of the tap, the handover's own day */
  /* a close at what is already out moves nothing, so the handover keeps its own day; Cancel the rest restamped it */
  const still = closing && Math.abs(qty - (+o.moved || 0)) < 0.0004 && o.movedOn;
  const handed = Object.assign({}, o, { movedOn: still ? o.movedOn : dayOf(o, at), moved: qty });   /* plan version 4: or the day of the sale */
  const entry = closing
    ? closeEntry(Object.assign(handed, { qty, total: POSITION_ENGINE.closeGoods(o.total, +o.qty, qty), closed: { at: at.toISOString(), qty: o.qty, total: o.total } }), o.code, at)
    : handoverEntry(handed, o.code, qty, at);
  entry.orderId = o.id;
  /* a close restates the goods and an early handover the day, so the row's name moves with either: never onto another row's (keyClash) */
  if (book && (closing || entry.redate)) {
    const twin = keyClash(book, o, keyAfter(handed, entry));
    if (twin) return clashError(twin, closing ? "record the handover without closing, or amend the order to another figure first" : "amend the order to another figure first");
  }
  const handover = { units: qty, mode: o.mode };
  if (body && typeof body.from === "number") handover.from = body.from;   /* a staff tap's measure, held by the order book (stmt/orders.js MOVED_SAYS) */
  if (closing) { handover.close = true; handover.total = entry.total; }   /* stated, the site pricing nothing */
  /* A CLOSE UNDER WHAT THEY HAVE PAID leaves money he holds that is theirs: the fold raises a customerRefunds row for the
     difference as its Correction lands (the engine's refundOnOverpay), so the tap files his yes like any close, and the
     answer and the drafter's flag say what opens */
  const over = closing ? +((+o.paid || 0) + (+o.credit || 0) - (+entry.total + (+o.delivery || 0))).toFixed(2) : 0;   /* and their credit, paid on the row */
  const shown = { units: qty, how: o.mode === "deliver" ? "delivered" : "collected", close: closing };
  if (over > 0.004) shown.refund = over;
  return Object.assign({ entry, site: { handover }, shown }, over > 0.004 ? { refund: over } : {});
}

/** Received: their payment, or a claim of theirs, in his bank. ctx: { queued: their pending Payment entries, shut: ids of claims
 *  filed not found, onRows: money on its way by row key, rej: the newest rejected payment, room: rowRoom's reader or null }. */
export function receivedTap(o, at, body, ctx) {
  const { queued, shut, onRows, rej, room } = ctx;
  const b = (() => {
    const amount = body && body.amount;
    if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) return { error: "say how much was received" };
    /* S6 6.5 (D7): A CLAIM OF THEIRS, named by its moment (the oldest waiting when the tap names none). His yes is to
       the claim's own entry, drafted or still to be, and the site hears it as one verdict: it becomes paid there */
    const waiting = (o.payments || []).filter((p) => p && p.claim === "waiting");
    if (waiting.length) {
      const p = body.claim ? waiting.find((x) => x.at === body.claim) : waiting[0];
      if (!p) return { status: 409, error: "that claim of theirs is not waiting any more: look again" };
      if (Math.abs(p.amount - amount) > 0.004) return { status: 409, error: p.amount.toFixed(2) + " they say they sent is waiting to be received here, not " + amount.toFixed(2) };
      if (shut.has(p.queued || "") || shut.has(p.at)) return { status: 409, error: "that claim was filed not found, and its row with it: it cannot be received now" };
      /* S6 fix: money sent against the account, booked on this order's row and not folded yet, may be this very money */
      const onRow = onRows[(ctx.rowKey || ledgerKeyOf)(o)] || 0, due = +((+o.total + (+o.delivery || 0)) - (+o.paid || 0) - (+o.credit || 0)).toFixed(2);
      if (onRow > 0.004 && p.amount > due - onRow + 0.004) return { status: 409, error: onRow.toFixed(2) + " sent against their account is booked on this order's row and not folded yet, so this claim would pay it twice: answer it once the fold lands" };
      const site = { verdict: { kind: "received", claim: p.at, amount: p.amount } }, shown = { amount: p.amount, claim: p.at };
      const own = Object.assign({}, queued.find((e) => e.at === p.queued) || claimEntry(o, p));
      if (p.queued) { own.at = p.queued; return { entry: own, pin: p.queued, site, shown }; }
      return { entry: own, site, shown };
    }
    const drafted = queued.find((e) => Math.abs(+e.payload.cash - amount) < 0.005 && !e.claim);
    if (drafted) return { entry: drafted, pin: drafted.at, shown: { amount: +drafted.payload.cash } };
    /* a claim he received and not yet queued is told by its own entry, as the site's paidUntold reads it */
    const own = (o.payments || []).filter((p) => p && p.claim === "received" && !p.queued).reduce((n, p) => n + (+p.amount || 0), 0);
    const inc = +((+o.paid || 0) - own - (+((o.queued || {}).paid) || 0)).toFixed(2);
    if (!(inc > 0.004) && rej && Math.abs(+rej.entry.payload.cash - amount) < 0.005) return { again: "pay" };
    if (!(inc > 0.004)) return { status: 409, error: "nothing they recorded is waiting to be received here" };
    if (Math.abs(inc - amount) > 0.004) return { status: 409, error: inc.toFixed(2) + " they recorded is waiting to be received, not " + amount.toFixed(2) };
    /* the Fulfilment the reconcile will queue for it: the increment, stamped with their last payment */
    const entry = payEntry(o, o.code, inc, stageAt(o, "pay", at));
    entry.orderId = o.id;
    return { entry, shown: { amount: inc } };
  })();
  /* whichever entry his yes answers, it answers to what the row can still take */
  return (b.entry && pastRoom(room, o, b.entry, "received", !!b.site)) || b;
}

/** Cash received: cash taken at the counter. ctx: { rej: the newest rejected cash entry, room: rowRoom's reader or null }. */
/** a cash offered again is measured on the order as it stood before it, since the site's paid already counts it */
export function againRoomOrder(o, rej, stage) {
  return stage === "cash" ? Object.assign({}, o, { paid: +((+o.paid || 0) - (+((rej && rej.entry && rej.entry.payload) || {}).cash || 0)).toFixed(2) }) : o;
}
export const OWED_MOVED = "what they owe moved since this cash was taken: nothing was recorded";
export function cashTap(o, at, body, ctx) {
  const { rej, room } = ctx;
  const amount = body && body.amount;
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) return { error: "say how much cash was taken" };
  /* the order already counts that cash: raising it again would count it twice */
  if (rej && Math.abs(+rej.entry.payload.cash - amount) < 0.005) return { again: "cash" };
  const due = +((+o.total + (+o.delivery || 0)) - (+o.paid || 0) - (+o.credit || 0) - (+o.claimed || 0)).toFixed(2);   /* S6: less what they say they sent; P3: and their credit */
  /* CASH PAST WHAT THE ORDER OWES IS TAKEN, goods plus delivery the measure, and the excess is the refund the fold raises
     (refundOnOverpay). Beside a claim of theirs, or on an order owing nothing, it is still refused: whether that money is the same is a judgement. */
  /* and his tap names what he saw owed. The same cash recorded from another device, or by staff, while an
     earlier tap of his was still not confirmed, moved what is owed, so the earlier one lands on nothing: here, and in the order book, which is asked last */
  if (typeof body.due === "number" && ((+o.claimed || 0) > 0.004 || Math.abs(due - body.due) >= 0.005)) return { status: 409, code: "moved", error: OWED_MOVED };
  if (amount > due + 0.004 && ((+o.claimed || 0) > 0.004 || due <= 0.004))
    return { error: "that is more than the " + due.toFixed(2) + " still owed on this order" + ((+o.claimed || 0) > 0.004 ? " beside what they say they sent" : "") };
  const over = amount > due + 0.004 ? +(amount - due).toFixed(2) : 0;
  /* a payment of theirs not yet queued would be swallowed by the mark the cash moves (orderWork reads paid against it) */
  /* S6: a claim he received and not yet queued is told by its own entry, so it is left out, as the site's paidUntold leaves it */
  const own = (o.payments || []).filter((p) => p && p.claim === "received" && !p.queued).reduce((n, p) => n + (+p.amount || 0), 0);
  if ((+o.paid || 0) - own > (+((o.queued || {}).paid) || 0) + 0.004) return { status: 409, error: "a payment they recorded is still waiting for its row: receive that first" };
  const entry = payEntry(o, o.code, amount, at, true);
  entry.orderId = o.id; entry.counter = true;   /* the desk's own, which a Received never answers */
  /* AND WHAT THE ROW CAN STILL TAKE, asked of every road the money can come by */
  const past = pastRoom(room, o, entry, "cash", false, over > 0);
  if (past) return past;
  /* the site's own cash event (S11 11.8): paid at once, kept as his in cash, and the ledger's mark of the money moved
     by the same figure, because this Fulfilment is the desk's own and the reconcile must not queue it again */
  return Object.assign({ entry, queueIt: true, site: { cash: Object.assign({ amount: +amount.toFixed(2) }, typeof body.owed === "number" ? { owed: body.owed } : typeof body.due === "number" ? { owed: body.due } : {}) },
    shown: Object.assign({ amount: +amount.toFixed(2), cash: true }, over ? { refund: over } : {}) }, over ? { refund: over } : {});
}
/** HANDED OVER AND PAID, IN ONE TAP. An order whose goods go out with
 *  their cash taken in the same moment was two taps, Handed over then Paid, two rows under one order, and the handover's row was drafted first, so it
 *  said "an ADVANCE: N unit goes out with X unpaid" of goods that were paid a minute later (74 of the 130 handovers he made). Now it is one entry:
 *  ONE FULFILMENT CARRYING THE CASH AND THE UNITS, as the fold has always taken it (applyAmend adds both and stamps the day each completes), with the
 *  handover's word, so the drafter says it settles the order and nothing else. The site hears both in one step (decideDesk's handed over and paid),
 *  and the ledger's marks of the money and the goods move with it, because this entry is the desk's own (queueIt), as Cash received's is.
 *  Only where it is exactly that: nothing handed over yet, told or not, and none on the row, so every unit goes out now,
 *  and exactly what the order owes paid in cash, no claim of theirs waiting, no payment of theirs still on its way to the book, and no first handover
 *  that would move the row's day (redateFrom: that is a Correction's to make, so such an order keeps the two taps). Any other figure is the two taps,
 *  each with its own checks. body: { amount, qty }, qty the order's whole size. ctx: { room: rowRoom's reader or null, rid: Salt Admin's request id,
 *  carried to the site, rej and rejMove: the newest cash and handover drafts he rejected on the order, or null }. */
export function handPaidTap(o, at, body, ctx) {
  const { room, rid, rej, rejMove } = ctx;
  const amount = body && body.amount, qty = body && body.qty;
  if (typeof qty !== "number" || !Number.isFinite(qty) || Math.abs(qty - (+o.qty)) > 0.0004) return { error: "handed over and paid hands over the whole order, " + o.qty + " unit" };
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) return { error: "say how much cash was taken" };
  /* what Salt Admin's offer already leaves out is refused at the Desk too, since a tap can come by another road */
  if (o.writtenOff || o.test || o.imported === true) return { status: 409, error: o.writtenOff ? "this order is written off: nothing is handed over or paid on it" : o.test ? "a practice order is handed over and paid on the Counter alone" : "an older sale's order changes on the book, not here: record the handover and the cash apart" };
  /* the same tap again after he rejected its row is that row offered again (the site holds it already); any other step
     he rejected is settled first, since this one would be measured beside it */
  if (rej && (+rej.entry.payload.kg || 0) > 0.009 && Math.abs(+rej.entry.payload.cash - amount) < 0.005) return { again: "cash" };
  if (rej || rejMove) return { status: 409, error: rej ? "a rejected cash payment waits on this order: offer it again first" : "a rejected handover waits on this order: offer it again, or mark it Not needed, first" };
  const q = o.queued || {}, left = +((+o.qty) - (+o.moved || 0)).toFixed(3);
  if (o.closed || !(left > 0.0004)) return { status: 409, error: "every unit is handed over already: record the cash with Paid" };
  /* ONLY BEFORE ANY UNIT IS HANDED OVER. The entry adds its units to the row (a Fulfilment adds), where a handover's
     Correction states them, so an earlier handover still under Approve, or rejected there, would be counted beside it or stranded under it: an order part
     handed over, told or not, keeps the two taps */
  if ((+o.moved || 0) > 0.0004 || (+q.moved || 0) > 0.0004) return { status: 409, error: "part of this order is handed over already: record the rest as Handed over, then Paid" };
  if ((+o.claimed || 0) > 0.004 || (o.payments || []).some((p) => p && p.claim === "waiting")) return { status: 409, error: "a payment they say they sent waits on this order: answer it first" };
  const own = (o.payments || []).filter((p) => p && p.claim === "received" && !p.queued).reduce((n, p) => n + (+p.amount || 0), 0);
  if ((+o.paid || 0) - own > (+q.paid || 0) + 0.004) return { status: 409, error: "a payment they recorded is still waiting for its row: receive that first" };
  const due = +((+o.total + (+o.delivery || 0)) - (+o.paid || 0) - (+o.credit || 0)).toFixed(2);
  if (!(due > 0.004)) return { status: 409, error: "nothing is owed on this order: record the handover alone" };
  if (Math.abs(amount - due) > 0.004) return { status: 409, error: "handed over and paid takes the " + due.toFixed(2) + " owed, no other figure: record the handover and the cash apart" };
  const day = dayOf(o, at);
  if (redateFrom(Object.assign({}, o, { movedOn: day, moved: +o.qty }), day)) return { status: 409, code: "redate", error: "its first handover moves its row to " + day + ": record the handover, then the cash" };
  const entry = payEntry(o, o.code, due, at, true);
  const how = o.mode === "deliver" ? "delivered" : "collected", books = entry.party, rm = +entry.payload.cash;
  entry.qty = left;
  entry.raw = left + " unit " + how + " to " + books + " and " + rm + " paid in cash, order " + o.id + ", on " + entry.payload.date;
  entry.payload.kg = left; entry.payload.handover = how;
  entry.payload.note = left + " unit " + how + " and " + rm.toFixed(2) + " received in cash at the handover, recorded on the desk, order " + o.id + ".";
  entry.orderId = o.id; entry.counter = true;   /* the desk's own, which a Received never answers */
  const past = pastRoom(room, o, entry, "handed over and paid", false, false);
  if (past) return past;
  /* and units the row already shows out that the Counter never heard of (a hand step on the row), which this entry would count again */
  const r = room ? room(ledgerKeyOf(o), entry) : null;
  if (r && (+r.out || 0) > 0.0004) return { status: 409, error: "its row already shows " + r.out + " unit handed over that this order never said: record the handover and the cash apart" };
  /* the site hears it under Salt Admin's request id, which the order book keeps, so a step whose answer was lost is
     asked again and answered once (stageTap, handPaidOrder) */
  return { entry, queueIt: true, site: Object.assign({ handover: { units: +o.qty, mode: o.mode }, cash: { amount: rm } }, rid ? { rid } : {}),
    shown: { amount: rm, cash: true, units: left, how } };
}
/** A CASH HOLD IS STALE, and the one device that keeps it may forget it, only when its
 *  order is closed (done, cancelled, declined or written off; a declined order since his answer) and no money is on its way to it by any
 *  road: none on its way to its row (rowRoom's `on` for the row its rid names, else its key, with the key the order names if that is another, as Cash
 *  received reads it; a row not on the book reads as nought), none on its way that names the order by its id, whatever row it finds (rowRoom reads a live row's alone, so a cancelled row or none found read as nought), no claim of theirs waiting or claimed, no yes of his
 *  live at pay or cash, and the hold's own request not mid-record. ctx: { room: rowRoom's reader, named: a payment on its way names the order, live: a
 *  yes at pay or cash waiting or differing, request: the hold's own request record ({ response }) or null }. No room read refuses, never stale. Read
 *  only: nothing is booked, un-booked or moved, whatever the answer. THE PRACTICE COPY: stmt/maker.js exampleAction judges a practice order's hold by
 *  the closed and claim tests below, written out by hand since the Counter imports nothing from engine/: a change to them is made in both places. */
export function holdStale(o, ctx) {
  if (!(o.writtenOff || o.status === "done" || o.status === "cancelled" || o.status === "declined")) return { status: 409, code: "open", error: "the order is still open, so its cash hold stands" };
  if (!ctx.room) return { status: 503, code: "unread", error: "the book could not be read, so the cash hold stands: try again in a minute" };
  const r = ctx.room(ledgerKeyOf(o), ridOwn(o));
  const claim = (o.payments || []).some((p) => p && p.claim === "waiting") || (+o.claimed || 0) > 0.004;
  if ((r && r.on > 0.004) || claim || ctx.live || ctx.named) return { status: 409, code: "onWay", error: "money is on its way to this order, so its cash hold stands" };
  if (ctx.request && ctx.request.response == null) return { status: 409, code: "recording", error: "the cash is still being recorded: try again in a minute" };
  return { stale: true, recorded: !!ctx.request };
}

/** AN AGREED ORDER STATES
 *  WHAT ITS ROW STATES. The size, the goods and the delivery the return leg restates the order to, or null when they already
 *  agree or the order cannot take them now (not agreed, a claim of theirs waiting, a size under what is out, a charge on a
 *  collection, a closed order's size). A row on a trip carries the trip's one delivery or none, so the order keeps its own. `moved` is what the order
 *  will hold once the same pass has carried the handovers back. */
/** what the row has out, as its order can hold it. An offset settled in units (settledKg) counts as
 *  handed over beside the goods collected, so a row can read more out than its size; that excess an order never holds. Goods collected past
 *  the size are another matter (a hand fold, or a Correction cutting the size under what is out): they are read whole, so the order is never
 *  shrunk to hide them and the tie-out still shows them (Fable's review). */
export function rowOut(row) {
  const all = +POSITION_ENGINE.txEffDeliv(row) || 0, qty = +(row && row.qty) || 0;
  const goods = (+(row && row.deliveredQty) || 0) + (+(row && row.advanceUnits) || 0);
  return +(goods > qty + 0.0004 ? all : Math.min(qty, all)).toFixed(3);
}

/** the way a row says its order has, ONLY where the row and the order contradict each other: a charge on a
 *  collect order is a delivery, and goods collected with no charge on a deliver order a collection. Else null, so the order keeps its own way. It heals
 *  a change of way the site took at the tap and he then rejected under Approve; a trip row leaves the order its way, as it leaves its delivery. */
export function rowWay(o, row, delivery) {
  if (!o || !row || row.trip) return null;
  if (delivery > 0.004 && o.mode !== "deliver") return "deliver";
  if (!(delivery > 0.004) && row.handover === "collected" && o.mode === "deliver") return "collect";
  return null;
}

export function termsFromRow(o, row, moved) {
  if (!o || !row || !AGREED_ON_SITE.includes(o.status)) return null;
  if ((o.payments || []).some((p) => p && p.claim === "waiting")) return null;
  const qty = +(+row.qty).toFixed(3), total = +(+row.total).toFixed(2);
  const delivery = row.trip ? +(+(o.delivery || 0)).toFixed(2) : +(+(row.delivery || 0)).toFixed(2);
  if (!(qty > 0) || !(total > 0) || !(delivery >= 0) || qty > 1000000 || total > 1000000 || delivery > 1000000) return null;   /* the site's own bounds */
  if (o.closed && Math.abs(qty - +o.qty) > 0.0004) return null;   /* closed at what was handed over, its size stays, as restateTap holds it */
  const way = rowWay(o, row, delivery);
  if (qty < Math.max(+o.moved || 0, +moved || 0) - 0.0004) return null;
  if (!way && Math.abs(qty - +o.qty) < 0.0004 && Math.abs(total - +o.total) < 0.004 && Math.abs(delivery - (+o.delivery || 0)) < 0.004) return null;
  return Object.assign({ qty, total, delivery }, way ? { mode: way } : {});
}

/** A SETTLED ORDER STATES WHAT ITS ROW STATES TOO, money and goods included, since a Correction of a settled row moves them
 *  as well (s223 cut to 260 with 260 paid while its order said 310 paid; s258 made 2 units for 16 while its order said 1 for 8). The row's
 *  size, goods, delivery, paid and handed over, or null when they agree or the order cannot take them now: not settled, a claim of theirs waiting, a
 *  move on the site the book has not heard, past the site's bounds, a charge on a collection or a closed order's size. A trip row leaves the order
 *  its delivery, as for an agreed order. */
export function settledFromRow(o, row) {
  if (!o || !row || o.status !== "done") return null;
  if ((o.payments || []).some((p) => p && p.claim === "waiting")) return null;
  const told = o.queued || {};
  if ((+o.paid || 0) > (+told.paid || 0) + 0.004 || (+o.moved || 0) > (+told.moved || 0) + 0.0004) return null;
  const qty = +(+row.qty).toFixed(3), total = +(+row.total).toFixed(2);
  const delivery = row.trip ? +(+(o.delivery || 0)).toFixed(2) : +(+(row.delivery || 0)).toFixed(2);
  const paid = rowPaidFor(o, row), moved = rowOut(row);
  if (!(qty > 0) || !(total > 0) || !(delivery >= 0) || !(paid >= 0) || !(moved >= 0)) return null;
  if (qty > 1000000 || total > 1000000 || delivery > 1000000 || paid > 1000000 || moved > qty + 0.0004) return null;
  const way = rowWay(o, row, delivery);
  if (o.closed && Math.abs(qty - +o.qty) > 0.0004) return null;
  if (!way && Math.abs(qty - +o.qty) < 0.0004 && Math.abs(total - +o.total) < 0.004 && Math.abs(delivery - (+o.delivery || 0)) < 0.004
    && Math.abs(paid - (+o.paid || 0)) < 0.004 && Math.abs(moved - (+o.moved || 0)) < 0.0004) return null;
  return Object.assign({ qty, total, delivery, paid, moved }, way ? { mode: way } : {});
}

/* AN EARLIER AMENDMENT HOLDS A CHANGE ONLY WHILE THE BOOK THE TAP READ
   DOES NOT CARRY IT. Pending holds, always (a tap may book an entry a moment before D1 says approved, and voids it if D1 never does). Approved holds
   until it is on the book: folded (committed_at, which since the Book became the source only the day's compaction sets), or held open in the Book's
   view the tap read, named in that book's `booked` from the same read as its figures (src/book.js viewOf: an entry the view could not replay is left
   out of `booked`, so it still holds). Committed counts only by the book's own bound where it carries one (`at`, as src/way.js landedBy; the compaction
   clamps each mark to the Book's moment, so a compacted one is never held), plainly where it does not (a book from the mirror, the rule as before).
   A rejected draft the book still names (a void that has not run yet) holds too: the book carries figures nobody approved (Fable's review). Item 3B's
   gate asks the same question of an order's Accept and could take `onTheBook` against the tie-out's own book; it still reads committed_at. */
export let heldOpen = (book, id) => !!book && Array.isArray(book.booked) && typeof id === "string" && book.booked.includes(id);
const committedBy = (d, book) => {
  if (!d.committed_at) return false;
  const at = book && typeof book.at === "string" ? Date.parse(book.at) : NaN;
  if (!Number.isFinite(at)) return true;
  const c = Date.parse(d.committed_at);
  return Number.isFinite(c) && c <= at;
};
export let onTheBook = (d, book) => !!d && d.status === "approved" && (committedBy(d, book) || heldOpen(book, d.id));
export let amendHolds = (d, book) => !!d && (d.status === "pending" || (d.status === "rejected" && heldOpen(book, d.id)) || (d.status === "approved" && !onTheBook(d, book)));
/* only open in the Book's view (not folded): the row's key has moved in the view, and the order follows it at the next pass of the return leg */
const openOnly = (d, book) => !!d && d.status === "approved" && !committedBy(d, book) && heldOpen(book, d.id);
/** one Correction restating size, goods and delivery. ctx: { book, room, earlier: the order's
 *  Amendment drafts ({id, status, committed_at}, read by amendHolds against this book), live: a yes waiting on an amendment or null }. */
/* the moment an order was agreed (Opus's re-check): the site keeps it on the order's `queued.ack`, the mark his yes writes */
const ackOf = (o) => (o && o.queued && typeof o.queued.ack === "string" && o.queued.ack) || (o && typeof o.ack === "string" && o.ack) || null;
export function restateTap(o, at, body, ctx) {
  const { book, room, earlier, live } = ctx;
  /* his answer: a completed order keeps Amend; figures that leave it owing open it again on the site */
  if (!AGREED_ON_SITE.includes(o.status) && o.status !== "done") return { status: 409, error: "this order is " + o.status + ", so its figures are not amended" };
  const num = (v) => typeof v === "number" && Number.isFinite(v);
  const qty = body && body.qty !== undefined ? body.qty : +o.qty;
  const total = body && body.total !== undefined ? body.total : +o.total;
  const delivery = body && body.delivery !== undefined ? body.delivery : +(o.delivery || 0);
  if (!num(qty) || !(qty > 0) || qty > 1000000) return { error: "the size has to be a figure above nothing" };
  if (!num(total) || !(total > 0) || total > 1000000) return { error: "the goods' price has to be a figure above nothing" };
  if (!num(delivery) || delivery < 0 || delivery > 1000000) return { error: "the delivery charge has to be a figure from nothing" };
  /* THE WAY IS AMENDABLE TOO, collect to deliver or back, on the same Correction as the charge, so the
     order's mode and the row's handover move together; the charge is held to the way the order will have */
  if (body && body.mode !== undefined && !["collect", "deliver"].includes(body.mode)) return { error: "the way is collect or deliver" };
  const mode = body && body.mode !== undefined ? body.mode : o.mode;
  if (delivery > 0 && mode !== "deliver") return { error: "a collection carries no delivery charge" };
  const ro = reasonOf(body);   /* his reason for a figure outside the band, one line */
  if (ro.error) return { error: ro.error };
  const figs = { qty: +qty.toFixed(3), total: +total.toFixed(2), delivery: +delivery.toFixed(2) };
  const was = { qty: +o.qty, total: +(+o.total).toFixed(2), delivery: +(+(o.delivery || 0)).toFixed(2) };
  const wayMoves = mode !== o.mode;
  if (Math.abs(figs.qty - was.qty) < 0.0004 && figs.total === was.total && figs.delivery === was.delivery && !wayMoves) return { status: 409, error: "that is what the order already says" };
  if (figs.qty < (+o.moved || 0) - 0.0004) return { error: "the size cannot go under the " + o.moved + " already handed over" };
  if (o.closed && Math.abs(figs.qty - was.qty) > 0.0004) return { status: 409, error: "the order was closed at what was handed over, so its size stays; amend the price or the delivery" };
  if ((o.payments || []).some((p) => p && p.claim === "waiting")) return { status: 409, error: "a payment they say they sent waits on this order: answer it first, Received or Not found" };
  const owed = +(figs.total + figs.delivery).toFixed(2);
  /* under what they paid is no longer refused; the fold raises a refund for the difference (refundOnOverpay) */
  const over = +((+o.paid || 0) + (+o.credit || 0) - owed).toFixed(2);   /* their credit is paid on the row too */
  if (!book || book.version == null) return { status: 503, error: "the mirror is being seeded: try again in a minute" };
  /* goods and delivery are in the row's name, so a change of them never names another row of theirs (keyClash) */
  if (figs.total !== was.total || figs.delivery !== was.delivery) {
    const twin = keyClash(book, o, closedKey(Object.assign({}, o, { total: figs.total, delivery: figs.delivery })));
    if (twin) return clashError(twin, "change it to another figure, or change that sale instead");
  }
  /* never under the floor at the size, and the board is never repriced: what changes is this one order's figure */
  /* ON A BOOK WITH A PRICE BAND a goods total under the Floor or over the Ceiling at the size is asked once (409, `outside`)
     and, sent again with his reason, stands as a one-off: the Correction carries the mark beside its fields, and one that brings a marked row back
     inside the band carries null, which takes the mark off. An undo is never asked (it puts back figures already agreed) and puts back the mark the
     step it undoes replaced. A book with no band is asked the same way under its Floor, and knows no Ceiling. */
  let out = null, mark;   /* mark undefined: the row's one-off mark is left as it is */
  const undoing = !!body && body.undo !== undefined;
  if (figs.qty !== was.qty || figs.total !== was.total) {
    /* a partner's own order is held to his partner price at every size (the drafter's heldFor), read on the row's
       own account where the book holds the row (a row moved to his -R account or to another party is held as it stands), else on
       the order's: one for a friend books to his -R account and keeps the Floor. His -R row dated from the scheme's
       friend day is held to the middle price (heldFor's "friend"), read on the row's own date; a row not on the book yet on the day its Accept
       dated it, and an undated row as an old one */
    const onRow = orderRow(book, o);
    const fl = heldFor(book, o.product || "salt", figs.qty, onRow ? onRow.customer : partyOnBook(o, o.code), onRow ? (onRow.date || null) : dayOf(o, ackOf(o) ? new Date(ackOf(o)) : at));
    if (!fl || !fl.exact) return { status: 409, error: "no floor is known at " + figs.qty + " unit, so no price can be set on it" };
    const band = bandFor(book, o.product || "salt", figs.qty, onRow ? onRow.customer : partyOnBook(o, o.code));
    out = outsideBand(figs.total, fl, band);
    if (out && !ro.why && !undoing) { const r = bandRefusal(out, fl, figs.qty); return Object.assign({ status: r.status, error: r.error, outside: r.outside }, r.underFloor ? { underFloor: true } : {}); }
    {
      const marked = orderRow(book, o);
      /* a row not on the book yet (its pending row still on its way) may carry a mark this read cannot see, so it is cleared all the same */
      mark = out ? (ro.why ? markOf(out, ro.why) : undefined) : (!marked || marked.oneOff ? null : undefined);
    }
  }
  /* money on its way to the row (a claim against the account, cash, a payment typed on the desk) is measured once it lands:
     the refund is read off the row as it stands when each entry folds, so the figure waits for that money */
  const r = room ? room(ledgerKeyOf(o), ridOwn(o)) : null;
  if (r && r.on > 0.004) {
    const paidRow = +(was.total + was.delivery - r.owes).toFixed(2);
    if (owed < paidRow + r.on - 0.004) return { status: 409, error: "the row has " + rm(paidRow) + " paid and " + rm(r.on) + " more on its way, so it cannot come to " + rm(owed) + " until that lands" };
  }
  if (earlier.some((x) => amendHolds(x, book)))
    return { status: 409, error: "an earlier amendment of this order is not on the book yet: wait for it to land" };
  /* AN EARLIER AMENDMENT ONLY OPEN IN THE BOOK has moved its row's key in the view, and the order keeps the old key until
     the return leg follows it (about a minute): until then the order must still find its row at the figures it says, or this change would be measured
     on no row, or on another sale of theirs, so it waits as the earlier one did */
  if (earlier.some((x) => openOnly(x, book))) {
    const own = orderRow(book, o);
    if (!own || Math.abs(+own.qty - was.qty) > 0.0004 || Math.abs(+own.total - was.total) > 0.004 || (!own.trip && Math.abs((+own.delivery || 0) - was.delivery) > 0.004))
      return { status: 409, error: "an earlier amendment of this order is not on the book yet: wait for it to land" };
  }
  if (live && live.status === "waiting") return { status: 409, error: "an earlier amendment of this order is waiting to be drafted" };
  /* A CHANGE OF WAY ALONE, WITH NOTHING HANDED OVER, is the order's alone: the row holds no way
     until a handover (its `handover`), and the delivery it carries is already the one asked, so a Correction would change nothing and the drafter refuses
     it. The site takes it at the tap, told as changed, and no row is queued */
  if (wayMoves && !(body && body.undo !== undefined) && !((+o.moved || 0) > 0.0004)) {
    const row = orderRow(book, o);
    if (row && Math.abs(+row.qty - figs.qty) < 0.0004 && Math.abs(+row.total - figs.total) < 0.004 && Math.abs((+row.delivery || 0) - figs.delivery) < 0.004 && !row.handover && !row.trip)
      return { siteOnly: true, site: { restate: Object.assign({}, figs, { mode, tell: true }) }, shown: { was: Object.assign({ mode: o.mode || null }, was), mode } };
  }
  const entry = amendEntry(o, o.code, figs, was, at, wayMoves ? mode : undefined);
  entry.orderId = o.id;
  if (mark !== undefined) entry.payload.oneOff = mark;
  /* plan 4: AN UNDO OF THE ORDER'S NEWEST CHANGE OF TERMS comes this road, so the order keeps its row: the change must still be
     the newest move on the row, nothing on its way to it, and these figures the ones it replaced; the Correction then carries exactly what
     undoing it sets, which the drafter and the fold check again, and the site's restate says it is an undo, which tells the customer */
  let undone = null;
  if (body && body.undo !== undefined) {
    if (wayMoves) return { status: 409, error: "an undo puts back figures, never the way" };
    const row = book && orderRow(book, o);
    const u = !Number.isInteger(body.undo) ? { fault: "it names no step" } : row ? POSITION_ENGINE.undoOf(row, body.undo) : { fault: "the order's row is not on the book" };
    if (u.fault) return { status: 409, error: "the undo was refused: " + u.fault };
    if (u.kind !== "terms" || Object.keys(u.fields).some((k) => !["qty", "total", "delivery", "cost", "unpriced"].includes(k))) return { status: 409, error: "that change on a site order is undone by hand" };
    if (r && r.on > 0.004) return { status: 409, error: "money is already on its way to this row: decide it before undoing a move" };
    if ((+o.paid || 0) - (+((o.queued || {}).paid) || 0) > 0.004) return { status: 409, error: "the order has a payment the book has not heard yet: wait for it to land" };
    const back = Object.assign({}, row);
    for (const [k, v] of Object.entries(u.fields)) { if (v === null) delete back[k]; else back[k] = v; }
    if (Math.abs(figs.qty - +back.qty) > 0.0004 || Math.abs(figs.total - +back.total) > 0.004 || Math.abs(figs.delivery - (+back.delivery || 0)) > 0.004)
      return { status: 409, error: "the undo changed since it was read: read the order again" };
    entry.payload.fields = Object.assign({}, u.fields);
    entry.payload.undo = u.i;
    /* the figures put back sit outside the band: the mark the undone step replaced (the fold keeps it on the step, oneOffWas) comes back with them */
    const kept = out && row.amend && row.amend[u.i] ? row.amend[u.i].oneOffWas : null;
    if (markOk(kept)) entry.payload.oneOff = { why: kept.why, side: kept.side, by: kept.by };
    undone = u.i;
  }
  const shown = Object.assign({ was }, figs);
  if (wayMoves) { shown.mode = mode; shown.was.mode = o.mode || null; }
  if (over > 0.004) shown.refund = over;
  if (undone != null) shown.undo = undone;
  return Object.assign({ entry, queueIt: true, site: { restate: Object.assign({}, figs, wayMoves ? { mode } : {}, undone != null ? { undo: true } : { tell: true }) }, shown }, over > 0.004 ? { refund: over } : {});
}

/** LOWER WHAT IS PAID OR HANDED OVER, from Salt Admin's Change sheet, with his reason.
 *  Body { paid?, moved?, why }: the NEW figures on the order, each under what it holds now, and his one line (3 to 120 characters), which reaches
 *  the ledger note only and never the customer. One Correction of the order's row, an Amendment for Approve like a restate, setting the row's
 *  `cash` and `deliveredQty` lower by the same differences, clearing `paidOn` once it is paid under what it comes to and `deliveredOn` once nothing
 *  is out, and carrying `expect` (engine/expect.mjs): the row's figures it was measured on, which the drafter and the fold check again, so a payment
 *  or handover that folds first refuses it rather than being overwritten (Fable's review). The site lowers the order at the tap, told as changed.
 *  Measured on the row only where row and order already tie (the return leg's own readings, rowPaidFor and rowOut), so their credit, an offset and
 *  an advance are never what comes down; a lower of paid that would leave a refund already raised on the row unowed is refused: the refund is
 *  marked paid instead (Fable's review). ctx: { book (with its refunds), room, earlier, live }, as restateTap's. */
export function lowerTap(o, at, body, ctx) {
  const { book, room, earlier, live } = ctx;
  if (!AGREED_ON_SITE.includes(o.status) && o.status !== "done") return { status: 409, error: "this order is " + o.status + ", so nothing on it is taken back" };
  const num = (v) => typeof v === "number" && Number.isFinite(v);
  const has = { paid: !!body && body.paid !== undefined, moved: !!body && body.moved !== undefined };
  if (!has.paid && !has.moved) return { error: "say what is lowered: what is paid, what is handed over, or both" };
  const ro = reasonOf({ oneOff: body.why });
  if (ro.error || !ro.why) return { error: "say why, in one line of 3 to 120 characters, with no < or >" };
  const nowPaid = +(+o.paid || 0).toFixed(2), nowMoved = +(+o.moved || 0).toFixed(3);
  const paid = has.paid ? body.paid : nowPaid, moved = has.moved ? body.moved : nowMoved;
  if (!num(paid) || paid < 0 || !num(moved) || moved < 0) return { error: "what is paid and what is handed over are figures from nothing" };
  const dPaid = +(nowPaid - paid).toFixed(2), dMoved = +(nowMoved - moved).toFixed(3);
  if (dPaid < -0.004 || dMoved < -0.0004) return { error: "this only takes back: a payment or a handover is recorded as it arrives" };
  if (!(dPaid > 0.004) && !(dMoved > 0.0004)) return { status: 409, error: "that is what the order already holds" };
  if ((o.payments || []).some((p) => p && p.claim === "waiting")) return { status: 409, error: "a payment they say they sent waits on this order: answer it first, Received or Not found" };
  const told = o.queued || {};
  if (nowPaid > (+told.paid || 0) + 0.004 || nowMoved > (+told.moved || 0) + 0.0004) return { status: 409, error: "the order has a move the book has not heard yet: wait for it to land" };
  if (!book || book.version == null) return { status: 503, error: "the mirror is being seeded: try again in a minute" };
  const row = orderRow(book, o);
  if (!row) return { status: 409, error: "the order's row is not on the book yet: wait for it to land" };
  if (Math.abs(rowPaidFor(o, row) - nowPaid) > 0.004 || Math.abs(rowOut(row) - nowMoved) > 0.0004)
    return { status: 409, error: "the order and its row do not agree yet: wait for the Desk to catch up, then try again" };
  const r = room ? room(ledgerKeyOf(o), ridOwn(o)) : null;
  if (r && r.on > 0.004) return { status: 409, error: "money is already on its way to this row: decide it before taking any back" };
  if (earlier.some((x) => amendHolds(x, book)))
    return { status: 409, error: "an earlier amendment of this order is not on the book yet: wait for it to land" };
  if (live && live.status === "waiting") return { status: 409, error: "an earlier amendment of this order is waiting to be drafted" };
  const cash = +(+row.cash || 0).toFixed(2), deliv = +(+row.deliveredQty || 0).toFixed(3);
  if (dPaid > cash + 0.004) return { status: 409, error: "the row holds only " + rm(cash) + " paid in money, so no more of it is taken back here" };
  if (dMoved > deliv + 0.0004) return { status: 409, error: "the row holds only " + deliv + " unit handed over as goods, so no more is taken back here" };
  const newCash = +(cash - dPaid).toFixed(2), newDeliv = +(deliv - dMoved).toFixed(3);
  /* their credit is paid on the row as cash; an offset (settledRM) beside it can leave the cash under the credit, so it is held (Fable's review) */
  if (dPaid > 0.004 && newCash < (+row.credit || 0) - 0.004) return { status: 409, error: "their credit is paid on this row and is not taken back here" };
  const owed = POSITION_ENGINE.txOwed(row), after = POSITION_ENGINE.txPaid(row) - dPaid;
  const had = (book.customerRefunds || []).reduce((a, x) => a + (x && x.rid === row.rid ? (+x.amount || 0) : 0), 0);
  if (dPaid > 0.004 && had > 0.004 && after - owed < had - 0.004)
    return { status: 409, error: rm(+Math.min(dPaid, had).toFixed(2)) + " of this is already their refund on this order: mark the refund paid instead" };
  const fields = {}, expect = {}, said = [];
  if (dPaid > 0.004) {
    fields.cash = newCash; expect.cash = cash; said.push("paid " + rm(nowPaid) + " to " + rm(paid));
    if (row.paidOn && after < owed - 0.004) fields.paidOn = null;
  }
  if (dMoved > 0.0004) {
    fields.deliveredQty = newDeliv; expect.deliveredQty = deliv; said.push("handed over " + nowMoved + " to " + moved + " unit");
    if (row.deliveredOn && !(newDeliv + (+row.advanceUnits || 0) + (+row.settledKg || 0) > 0.0004)) fields.deliveredOn = null;
  }
  const atD = at instanceof Date ? at : new Date(at);
  const books = partyOnBook(o, o.code);
  const entry = {
    at: atD.toISOString(), type: "SELL", party: books, qty: +o.qty, total: +o.total, status: "Amendment",
    raw: "Lowered " + books + ", order " + o.id + ": " + said.join(", "),
    payload: { mode: "amend", kind: "Correction", direction: "SELL", party: books, rid: ridFor(o),
      orderKey: ledgerKeyOf(o), orderCode: null, linkTo: null, assoc: null, downstream: null,
      date: klDate(atD), qty: 0, total: 0, cash: 0, kg: 0, fields, expect,
      note: "Taken back after Accept for order " + o.id + ": " + said.join(", ") + ". His reason: " + ro.why + "." },
    orderId: o.id
  };
  /* the figures it was measured on ride along, so the order book takes it only from them (Fable's review): a move landing between is a refusal, never a wipe */
  const site = { lower: Object.assign({ tell: true }, dPaid > 0.004 ? { paid: +paid.toFixed(2), wasPaid: nowPaid } : {}, dMoved > 0.0004 ? { moved: +moved.toFixed(3), wasMoved: nowMoved } : {}) };
  const shown = Object.assign({ was: { paid: nowPaid, moved: nowMoved } }, dPaid > 0.004 ? { paid: +paid.toFixed(2) } : {}, dMoved > 0.0004 ? { moved: +moved.toFixed(3) } : {});
  return { entry, queueIt: true, site, shown };
}

/* ---- THE ORDER IMPORT: an older sale's site order, BORN TOLD ---------------------------------
 * PURE. importOf reads one sales row and what the site and the book already say about it, and answers `{ order }` (a done order whose `queued`
 * already states the row, so orderWork owes the book nothing) or `{ refused }` with a plain reason. importPlan runs it over every row, a trip
 * whole (one order a line under one sheet, the carrying line first) or not at all, and refuses a key two live rows share.
 * ctx: { users: {code: username} (a -R bucket's row under its associate's username), orders: every site order of any status,
 *        onWay: Set of rids and keys with money, a Correction or a yes on its way, test: Set of test usernames, keys: Map key -> live rows (importPlan) }.
 * The history entry carries `status`, the shape every other entry has (stageAt reads it), and `by: "import"`. `rwd` is left to the pass: rwdOf
 * needs the whole book, which a row alone does not give. */
const klDay = (iso) => new Date(new Date(iso).getTime() + 8 * 3600e3).toISOString().slice(0, 10);
export function importOf(row, ctx) {
  const E = POSITION_ENGINE, c = ctx || {};
  const no = (why) => ({ refused: why });
  if (!row || typeof row !== "object") return no("not a sale");
  if (row.supplier && !row.customer) return no("a purchase");
  const code = row.customer;
  if (!code) return no("a sale with no customer");
  if (row.road === "fold" || row.goodwill || row.rewardOf || row.loyal) return no("a reward or loyalty unit the fold raised");
  if (row.cancelled) return no("cancelled");
  if (row.defaulted) return no("written off");
  const qty = +row.qty, total = +row.total, own = +row.delivery || 0;
  if (!(qty > 0) || !(total > 0)) return no("no size or goods to carry");
  if (!isDay(row.date)) return no("no date");
  if (!/[0-9]/.test(String(row.rid || ""))) return no("no rid");
  const out = rowOut(row);
  if (E.txAdvance(row) > 0.004 || out < qty - 0.0004) return no("still owing money or goods");
  const u = (c.users || {})[code];
  if (!u) return no("the account has no username");
  if (c.test && c.test.has(u)) return no("a test account");
  const key = E.ovKey(row), live = (c.keys && c.keys.get(key)) || [];
  const other = live.filter((s) => s !== row);
  if (other.length) return no(other.some((s) => !s.cancelled) ? "another live sale shares its key" : "another sale, cancelled, shares its key");
  const orders = c.orders || [];
  const named = orders.find((o) => o && ((o.rid && o.rid === row.rid) || (o.ledgerKey && ledgerKeyOf(o) === key)));
  if (named) return no("an order already names it (" + named.id + ")");
  const at = new Date(row.date + "T00:00:00+08:00").toISOString();
  const ended = ["cancelled", "declined"];   /* a done order with no key is a bar too: its row is unknown */
  const loose = orders.find((o) => o && o.u === u && !ended.includes(o.status) && !o.ledgerKey && !o.rid && (isDay(o.on) ? o.on : klDay(o.at)) === row.date);
  if (loose) return no("their order that day (" + loose.id + ") names no row");
  const way = c.onWay || new Set();
  if (way.has(row.rid) || way.has(key)) return no("money, a Correction or a yes is on its way to it");
  const trip = row.trip ? String(row.trip) : "";
  const carrier = !trip || own > 0.004;
  const delivery = trip && !carrier ? 0 : +own.toFixed(2);
  const mode = trip || own > 0.004 || row.handover === "delivered" ? "deliver" : "collect";
  const digits = String(row.rid).replace(/[^0-9]/g, "").slice(-7);
  const credit = +(+row.credit || 0);
  const o = { id: row.date.replace(/-/g, "") + "0000" + (trip && !carrier ? "01" : "00") + "-i" + digits, u, status: "done", product: row.product || "salt",
    qty, total, delivery, mode, forFriend: E.isBucket(code), credit, movedOn: row.deliveredOn || row.date, at, imported: true, rid: row.rid, ledgerKey: key,
    rateAsk: at, payments: [], msgs: [], claimed: 0, history: [{ at, status: "done", by: "import" }] };
  if (trip) o.sheet = "imp-" + trip;
  o.paid = rowPaidFor(o, row);
  o.moved = out;
  o.queued = { ack: at, paid: o.paid, moved: o.moved };
  return { order: o };
}
export function importPlan(book, ctx) {
  const E = POSITION_ENGINE, sales = ((book && book.sales) || []).filter((s) => s && s.customer);
  const keys = new Map();
  for (const s of sales) { const k = E.ovKey(s); (keys.get(k) || keys.set(k, []).get(k)).push(s); }
  const c = Object.assign({}, ctx, { keys }), orders = [], refused = [], done = new Set();
  const trips = new Map();
  for (const s of sales) if (s.trip && !s.cancelled) (trips.get(s.trip) || trips.set(s.trip, []).get(s.trip)).push(s);
  for (const s of sales) {
    if (done.has(s)) continue;
    const lines = s.trip && !s.cancelled ? trips.get(s.trip) : [s];
    lines.forEach((x) => done.add(x));
    const fault = s.trip && !s.cancelled ? E.tripFault(lines) : null;
    const got = lines.map((x) => (fault ? { refused: fault } : importOf(x, c)));
    const bad = got.find((g) => g.refused);
    if (bad) {
      lines.forEach((x, i) => refused.push({ rid: x.rid || null, why: got[i].refused || "its trip's " + bad.refused }));
      continue;
    }
    got.forEach((g) => orders.push(g.order));
  }
  orders.sort((a, b) => POSITION_ENGINE.textOrder(String(a.id), String(b.id)));
  return { orders, refused };
}

/* ---- EVERY SALE HAS ITS ORDER (item 2 of docs/plan-ledger-simplify.html; the roads: docs/DESK.md "Every road that mints a sale") ------
 * PURE. A live customer row is named when a live order (not cancelled or declined, not a test account's) carries its rid, or names its key and the
 * row is that key's row as the tie-out's rowIndex reads it (`idx.byKey`: the one live site row at a key whose twins are cancelled, s395's shape);
 * several orders naming one row are a shared group, whose sums the tie-out checks. A row importOf refuses for a reason in ORDER_NOT_NEEDED needs no
 * order; ORDERLESS_KNOWN names the rows known to have none yet, each with its reason (in code, beside the rule). The rest is
 * returned, rows as they stand: a reading for the Ledger check, never a fault, so the import that cures one is never blocked. */
export const ORDER_NOT_NEEDED = Object.freeze(["a purchase", "a sale with no customer", "a reward or loyalty unit the fold raised", "cancelled", "written off",
  "no size or goods to carry"]);
export const ORDERLESS_KNOWN = Object.freeze({
  s053: "two live sales of one day and figure, which no order can tell apart (with s208)",
  s208: "two live sales of one day and figure, which no order can tell apart (with s053)",
  s234: "a line of a trip whose other line an order already names"
});   /* s182, s235 and s236 (CN3-WM, still owing) left the list when he wrote them off; a written-off row needs no order */
export function orderlessSales(book, orders, idx) {
  const E = POSITION_ENGINE, live = (orders || []).filter((o) => o && !o.test && !["cancelled", "declined"].includes(o.status));
  const rids = new Set(live.filter((o) => o.rid).map((o) => String(o.rid)));
  const keys = new Set(live.filter((o) => o.ledgerKey).map(ledgerKeyOf));
  const byKey = (idx && idx.byKey) || new Map(), out = [];
  /* a key's one live row is its row whatever cancelled twin sits beside it (a hand row with a cancelled twin after it is byKey's no more) */
  const liveAt = new Map();
  for (const s of (book && book.sales) || []) if (s && typeof s === "object" && !s.cancelled) { const k = E.ovKey(s); liveAt.set(k, (liveAt.get(k) || 0) + 1); }
  for (const s of (book && book.sales) || []) {
    if (!s || typeof s !== "object") continue;
    const why = importOf(s, {}).refused;
    if (why && ORDER_NOT_NEEDED.includes(why)) continue;
    if (s.rid && rids.has(String(s.rid))) continue;
    const k = E.ovKey(s);
    if (keys.has(k) && (byKey.get(k) === s || liveAt.get(k) === 1)) continue;
    if (s.rid && Object.hasOwn(ORDERLESS_KNOWN, s.rid)) continue;
    out.push(s);
  }
  return out;
}

/* WHAT CROSSES OF A TABLE OF THE WHOLE BOOK. The return leg and the tie-out ask of every order there is, with the site's answer or a read between two of them, and what
   stands on the other side is let go of there: so an order's question is handed the two places of the index it looks in, by its rid and by its key, and the reward
   word the reward rows of its own row, not the book again for each. A word that hangs on the whole walk ("cross") has the whole book. */
const placesOf = (o, idx) => {
  if (!idx) return idx;
  /* what is no Map goes as it is, and is refused there in the words it is refused in here */
  const at = (all, k) => (all instanceof Map ? new Map(k && all.has(k) ? [[k, all.get(k)]] : []) : all);
  return { byRid: at(idx.byRid, o && o.rid), byKey: at(idx.byKey, idx.byKey && ledgerKeyOf(o)) };
};
const rewardsOf = (book, row, now) => (now === "cross" || !row ? book : { sales: (book.sales || []).filter((s) => s && s.rewardOf && s.rewardOf === row.rid) });

/* RUST (docs/plan-engine-rust.html, D7): every function above that this file exports goes through the switch, group C, from here on. */
({
  rm, chargeOf, priceOf, lateHistory, r3For, rewardReading, loyalReading, rewardCrossOf, rwdOf, advanceOf, pastRoom, claimOrderFlight, claimRows,
  amendEntry, orderKeyFor, klDate, isDay, dayBack, onFault, onLive, tripOf, tripLines, tripCarrier, dayOf, bucketFor, partyOnBook, ledgerKeyOf,
  ridLive, rowFor, rowKeyFor, orderRow, keyClash, pendingEntry, payEntry, claimEntry, handoverEntry, redateFrom, keyAfter, closeEntry, closedKey,
  cancelEntry, stageAt, twinCandidates, siteTwins, acceptEntry, withCredit, rowPaidFor, floorRefusal, keyOnBook, redateWanted, ackRowWanted,
  stageAgainst, jobEntry, againEntry, keyGivenBack, handoverTap, receivedTap, againRoomOrder, cashTap, handPaidTap, holdStale, rowOut, rowWay,
  termsFromRow, settledFromRow, heldOpen, onTheBook, amendHolds, restateTap, lowerTap, importOf, importPlan, orderlessSales,
} = twin("C", "stages", {
  rm, chargeOf, priceOf, lateHistory, r3For, rewardReading, loyalReading, rewardCrossOf, rwdOf, advanceOf, pastRoom, claimOrderFlight, claimRows,
  amendEntry, orderKeyFor, klDate, isDay, dayBack, onFault, onLive, tripOf, tripLines, tripCarrier, dayOf, bucketFor, partyOnBook, ledgerKeyOf,
  ridLive, rowFor, rowKeyFor, orderRow, keyClash, pendingEntry, payEntry, claimEntry, handoverEntry, redateFrom, keyAfter, closeEntry, closedKey,
  cancelEntry, stageAt, twinCandidates, siteTwins, acceptEntry, withCredit, rowPaidFor, floorRefusal, keyOnBook, redateWanted, ackRowWanted,
  stageAgainst, jobEntry, againEntry, keyGivenBack, handoverTap, receivedTap, againRoomOrder, cashTap, handPaidTap, holdStale, rowOut, rowWay,
  termsFromRow, settledFromRow, heldOpen, onTheBook, amendHolds, restateTap, lowerTap, importOf, importPlan, orderlessSales,
}, {
  claimOrderFlight: { changes: true }, withCredit: { changes: true },
  ridLive: { into: (o, idx) => [o, placesOf(o, idx)] }, rowKeyFor: { into: (o, idx) => [o, placesOf(o, idx)] },
  rowFor: { into: (o, idx, ...rest) => [o, placesOf(o, idx), ...rest], changes: true },
  rwdOf: { into: (book, row, now, today) => [rewardsOf(book, row, now), row, now, today] },
}));
