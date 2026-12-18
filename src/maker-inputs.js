import POSITION_ENGINE from "../engine/position.mjs";
import PRICING_ENGINE from "../engine/pricing.mjs";
import { costFor, cogsFor, newestUnits, floorFor, heldFor, priceFor, theirRates, recentRates, draftRow, findRow, checkCorrection, reviving, undoNotes } from "./drafter.js";
import { cardAt, rowRoom, siteWords } from "./orders.js";
import { rewardReading, loyalReading } from "../engine/stages.mjs";
import { rowFigures, moveRow } from "./approve-figures.js";
import { AGREED_ON_SITE } from "../engine/stages.mjs";
import { heldWords } from "../engine/oneoff.mjs";
import MEASURE_ENGINE from "../engine/measure.mjs";

/* note and settle are free prose a row carries about itself, so they stay on the Desk */
const DESK_ONLY_FIELDS = ["note", "settle"];
/* a trip is set by These are one order alone (makerTripJoin), which holds the whole trip together; Correct a row never offers it */
const JOIN_ONLY_FIELDS = ["trip"];
/* 25 Nov 2026 (his answers): what is paid, settled or handed over moves on Record, a payment or a handover adding to it and Undo taking it
   back, so a move approved while a typed figure waits is never written over; Correct a row never offers them. A lot's cash set lower on Record
   is the one Correction that carries one, naming the cash it was read with (lotDown below). A lot's units received stay on Correct a row: a lot
   has no Undo here, so it is the one road to lower a receipt typed too high.
   07 Dec 2026 (Fable's whole-diff review of the Vendors version, round 1): Record is retired (Vendors part 8) and its trade form is Change a row, opened from Other fields on a purchase's
   Change sheet, a row of Ledger check or #row/<rid>, so the refusals of this road name Change a row and the order's Change sheet, never Record */
const RECORD_ONLY_FIELDS = ["cash", "settledRM", "deliveredQty"];
const ONLY_SAID = "Only a lower cash paid or units received on a lot name the figure they were read with.";

const object = (body) => !!body && typeof body === "object" && !Array.isArray(body);
const timestamp = (at) => typeof at === "string" && Number.isFinite(Date.parse(at))
  && new Date(at).toISOString() === at;
const date = (value) => typeof value === "string" && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(value)
  && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
const figure = (value) => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1000000;
const code = (value, roster) => typeof value === "string" && /^[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)+$/.test(value)
  && roster.includes(value);
const active = (product, book) => typeof product === "string" && /^[a-z]{1,20}$/.test(product)
  && Object.hasOwn(book.state.PRODUCTS || {}, product) && !book.state.PRODUCTS[product].retired;
const ready = (book) => !!(book && object(book.state) && book.version);
const proposed = (entry, book) => {
  const draft = draftRow(entry, book);
  return draft.skip ? { error: draft.skip } : { entry, draft };
};

/** Dedicated trade inputs, not a queue-entry or row-patch forwarding road. */
export function makerTradeEntry(operation, body, book, trip = null, pending = [], registrations = []) {
  if (!["sale", "purchase"].includes(operation)) return { error: "Choose sale or purchase." };
  const sale = operation === "sale";
  const fields = ["at", "product", "party", "date", "qty", "total", "cash", "movedUnits", "handover", "second"]
    .concat(sale ? ["delivery", "assoc", "stream", "downstream", "cover"] : ["freight", "expectedOn"]);
  /* 05 Dec 2026 (Vendors part 4): the expected day is a purchase's alone; a sale that carries one is told so, not left to the general refusal */
  if (sale && object(body) && body.expectedOn !== undefined) return { error: "An expected day belongs to a purchase, never a sale." };
  if (!object(body) || Object.keys(body).some((key) => !fields.includes(key)))
    return { error: "Unsupported trade input fields." };
  if (!timestamp(body.at)) return { error: "A trade needs its canonical request timestamp." };
  if (!date(body.date)) return { error: "A trade needs a real date in YYYY-MM-DD." };
  if (!ready(book)) return { error: "The Desk mirror is being seeded." };
  if (!active(body.product, book)) return { error: "Choose an active product." };
  const roster = book.state.roster || [];
  const verified = registrations.filter((item) => item && code(item.code, [item.code])
    && ["customer", "supplier", "reseller", "referral", "downstream", "bucket"].includes(item.kind)
    && ["pending", "approved"].includes(item.status));
  const partyKind = sale ? body.stream === "R2" ? "associate" : "buyer" : "supplier";
  const partyKinds = sale && body.stream === "R2"
    ? ["reseller"] : ["customer", "supplier", "reseller", "referral", "downstream"];
  const partyRegistered = verified.some((item) => item.code === body.party && partyKinds.includes(item.kind));
  if (!code(body.party, roster) && !partyRegistered) return { error:
    `Choose ${partyKind === "associate" ? "an" : "a"} ${partyKind} on the roster. Register a new ${partyKind} under Salt Admin > Add ID first, then pick the code.` };
  for (const key of ["qty", "total", "cash", "movedUnits"])
    if (!figure(body[key])) return { error: "Trade figures must be finite, non-negative numbers." };
  if (!(body.qty > 0)) return { error: "Units must be above zero." };
  const carry = sale ? "delivery" : "freight";
  if (body[carry] !== undefined && !figure(body[carry]))
    return { error: "Carriage must be a finite, non-negative number." };
  if (body.expectedOn !== undefined && body.expectedOn !== null && !date(body.expectedOn))
    return { error: "The expected day is a real date in YYYY-MM-DD." };
  if (body.handover !== undefined && body.handover !== null && !POSITION_ENGINE.HANDOVER.includes(body.handover))
    return { error: "Handover is delivered, collected or not stated." };
  const assoc = body.assoc || null, stream = body.stream || null, downstream = body.downstream || null;
  const assocKind = stream === "R2" ? "reseller" : "referral";
  for (const key of ["assoc", "downstream"])
    if (body[key] !== undefined && body[key] !== null
      && !code(body[key], roster) && !verified.some((item) => item.code === body[key]
        && (key === "downstream" ? item.kind === "downstream" : item.kind === assocKind)))
      return { error: key === "downstream"
        ? "Choose an end buyer on the roster, or leave End customer as Not named. Register a new end buyer under Salt Admin > Add ID first, then pick the code."
        : body.stream === "R3"
          ? "Choose a referrer on the roster. Register a new referrer under Salt Admin > Add ID first, then pick the code."
          : "Choose an associate on the roster. Register a new associate under Salt Admin > Add ID first, then pick the code." };
  if (body.stream !== undefined && body.stream !== null && !["R2", "R3"].includes(body.stream))
    return { error: "Choose R2 or R3." };
  if (assoc ? !["R2", "R3"].includes(stream) : stream || downstream)
    return { error: "An attribution needs an associate and its stream." };
  if (downstream && stream !== "R2") return { error: "An end buyer belongs to an R2 sale." };
  if (stream === "R2") {
    const bucket = POSITION_ENGINE.ownerCode(assoc) + POSITION_ENGINE.BUCKET_SFX;
    const appointed = verified.some((item) => item.code === assoc && POSITION_ENGINE.ADDID_APPOINTS[item.kind]);
    if (!roster.includes(bucket) && !appointed) return { error: "Register the associate's resale account first." };
    if (body.party !== assoc) return { error: "An R2 sale names its associate as the party." };
  }
  if (sale && !(costFor(book, body.product).cost > 0))
    return { error: "This product has no inventory cost yet. Record the lot first." };
  if (body.cover !== undefined && typeof body.cover !== "boolean")
    return { error: "Cover is a choice, never a typed reward figure." };
  const cover = body.cover ? makerCoverPlan(body, book, pending) : null;
  if (body.cover && !cover) return { error: "No reward cover is available for this sale. Read the offer again." };
  if (body.second !== undefined && body.second !== null && body.second !== true
    && (typeof body.second !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(body.second)))
    return { error: "A second order names its booked twin." };
  const booked = stream === "R2" ? POSITION_ENGINE.ownerCode(assoc) + POSITION_ENGINE.BUCKET_SFX : body.party;
  const twin = (book[sale ? "sales" : "purchases"] || []).find((row) =>
    row[sale ? "customer" : "supplier"] === booked && (row.product || "salt") === body.product
    && row.date === body.date && +row.qty === body.qty && +row.total === body.total);
  const second = twin ? twin.rid || true : null;
  if (twin && body.second !== second)
    return { error: "A row with this party, date, units and total is already booked. Confirm a separate order.", twin: { second } };
  if (!twin && body.second != null) return { error: "The booked twin has changed. Read the trade again." };
  const entry = POSITION_ENGINE.tradeEntry({
    at: body.at, product: body.product, direction: sale ? "SELL" : "BUY", party: body.party,
    date: body.date, qty: body.qty, total: body.total, cash: body.cash, movedUnits: body.movedUnits,
    delivery: sale ? body.delivery ?? 0 : 0, freight: sale ? 0 : body.freight ?? 0,
    handover: body.handover ?? null, assoc, stream, downstream, second: body.second ?? null, trip,
    ...(body.expectedOn ? { expectedOn: body.expectedOn } : {}),
    ...(cover ? { more: { coverUnits: cover.units, coverRM: cover.rm }, coverFree: cover.free } : {})
  });
  const roles = [
    [body.party, partyKinds],
    [assoc, [assocKind]],
    [downstream, ["downstream"]]
  ];
  const required = [...new Set(roles.filter(([value]) => value && !roster.includes(value)).map(([value]) => value))];
  const dependencies = required.map((value) => {
    const kinds = roles.filter(([candidate]) => candidate === value).flatMap(([, allowed]) => allowed);
    const registration = verified.find((item) => item.code === value && kinds.includes(item.kind));
    return registration && { id: registration.id, code: registration.code };
  }).filter(Boolean);
  if (required.length !== dependencies.length)
    return { error: "The party's confirmed Add ID is no longer available. Read the catalog again." };
  if (dependencies.length) entry.registrationDependencies = dependencies;
  return proposed(entry, book);
}

/** The Workbench's extra books: validate all before queueing any; carriage belongs to the first row alone. */
export function makerTradeBatch(operation, body, book, pending = [], registrations = []) {
  if (!object(body)) return { error: "Unsupported trade input fields." };
  const { extras, ...first } = body;
  if (extras === undefined) return makerTradeEntry(operation, first, book, null, pending, registrations);
  if (!timestamp(first.at) || Math.abs(Date.parse(first.at)) > 8.64e15 - 20)
    return { error: "A trade needs its canonical request timestamp." };
  if (!Array.isArray(extras) || !extras.length || extras.length > 19)
    return { error: "Choose one or more extra books, at most one row per book." };
  const products = [first.product];
  const inputs = [first];
  const start = Date.parse(first.at);
  for (const [i, extra] of extras.entries()) {
    if (!object(extra) || Object.keys(extra).some((key) =>
      !["product", "qty", "total", "cash", "movedUnits", "second", "cover", "expectedOn"].includes(key)))
      return { error: "An extra book carries only its book, units, goods, cash, movement and booked-twin confirmation." };
    if (products.includes(extra.product)) return { error: "Choose each book once." };
    products.push(extra.product);
    if (!Number.isFinite(start + i + 1)) return { error: "A trade needs its canonical request timestamp." };
    const r2 = first.stream === "R2";
    inputs.push({
      at: new Date(start + i + 1).toISOString(), product: extra.product, party: first.party, date: first.date,
      qty: extra.qty, total: extra.total, cash: extra.cash, movedUnits: extra.movedUnits,
      handover: first.handover ?? null, [operation === "sale" ? "delivery" : "freight"]: 0,
      ...(extra.cover === undefined ? {} : { cover: extra.cover }),
      ...(extra.expectedOn === undefined ? {} : { expectedOn: extra.expectedOn }),   /* 05 Dec 2026 (Vendors part 4): each book's own expected day, never the first's */
      ...(r2 ? { assoc: first.assoc, stream: "R2", downstream: first.downstream ?? null } : {}),
      ...(extra.second == null ? {} : { second: extra.second })
    });
  }
  const trip = operation === "sale" && first.delivery > 0.005 ? "t" + start : null;
  const entries = [], drafts = [];
  for (const [i, input] of inputs.entries()) {
    const made = makerTradeEntry(operation, input, book, trip, pending.concat(entries), registrations);
    if (made.error) return { ...made, ...(made.twin ? { twin: { ...made.twin, index: i } } : {}) };
    entries.push(made.entry); drafts.push(made.draft);
  }
  const fault = trip && POSITION_ENGINE.tripFault(drafts.map((draft) => draft.row));
  return fault ? { error: fault } : { entries, drafts, trip };
}

/** An input already queued or waiting under Approve with the same content (a double tap, or a second device) is refused;
    the same request moment with the same content is one request retried, and passes. */
function queuedTwinCheck(entry, queue, same, words) {
  const entries = queue || [];
  const sameStamp = entries.find((queued) => queued && queued.at === entry.at);
  if (sameStamp) {
    if (sameStamp.raw === entry.raw && JSON.stringify(sameStamp.payload) === JSON.stringify(entry.payload))
      return { retry: true, at: sameStamp.at };
    return { error: "This request timestamp already carries another entry. Read its draft instead.",
      queuedTwin: { at: sameStamp.at } };
  }
  const twin = entries.find((queued) => queued && queued.payload && same(queued.payload));
  return twin ? { error: words, queuedTwin: { at: twin.at } } : {};
}

/** A gift with the same party, book, date and units, queued or waiting under Approve. */
export function makerQueuedGiftCheck(entry, queue) {
  const p = entry.payload;
  return queuedTwinCheck(entry, queue, (q) => q.mode === "gift" && q.party === p.party && q.product === p.product
    && q.date === p.date && +q.qty === +p.qty, "The same gift is already queued. Read its draft instead.");
}

export function makerQueuedTradeCheck(entry, queue) {
  const p = entry.payload;
  return queuedTwinCheck(entry, queue, (q) => q.mode === "new" && q.direction === p.direction
    && (q.product || "salt") === p.product && q.party === p.party && q.date === p.date
    && +q.qty === p.qty && +q.total === p.total, "The same order is already queued. Read its draft instead.");
}

/** A loan with the same party, direction, book, amount and date (units or ringgit), queued or waiting under Approve. */
export function makerQueuedLoanCheck(entry, queue) {
  const p = entry.payload;
  return queuedTwinCheck(entry, queue, (q) => q.mode === "loan" && q.party === p.party && q.direction === p.direction
    && q.date === p.date && (q.product || null) === (p.product || null)
    && +q.qty === +p.qty && +q.total === +p.total, "The same loan is already queued. Read its draft instead.");
}

export function makerQueuedTradeFault(entry, queue) {
  return makerQueuedTradeCheck(entry, queue).error || "";
}

function driftCustomerCode(id) {
  return typeof id === "string" && !id.startsWith("S") && !POSITION_ENGINE.isBucket(id);
}

/** The suggestion's reason crosses to Counter Admin only as the engine's own few words (suggestWhy: 'paid 10% over', 'written off', 'paid very late',
 *  'paid late', joined by a comma), so it names no one and no margin; anything else is left behind. */
const SUGGEST_WHY = /^(paid [0-9]{1,3}% over|written off|paid very late|paid late|good record)(, (paid [0-9]{1,3}% over|written off|paid very late|paid late|good record))?$/;
const suggestWhyOk = (value) => typeof value === "string" && value.length <= 40 && SUGGEST_WHY.test(value);

/** The held % (-0.3 to +0.3 since 21 Oct 2026) or nought, and the engine's suggestion with its reason beside it, which the Desk's drift card reads; no pricing is computed here. */
function driftCards(book, roster, products) {
  const driftProducts = products.filter((item) => item.drift).map((item) => item.product);
  const held = object(book.state.TIER_OF) ? book.state.TIER_OF : {};
  const cards = [];
  for (const id of roster.filter(driftCustomerCode)) {
    for (const product of driftProducts) {
      /* 10 Nov 2026: judged on the book's own range */
      const rule = book.pricing.byProduct[product].inputs?.policy?.tierRule || {};
      const set = object(held[id]) && Object.hasOwn(held[id], product)
        && PRICING_ENGINE.driftOk(held[id][product], rule);
      const lift = book.pricing.byProduct[product].lift, sug = book.pricing.byProduct[product].suggest;
      const current = object(lift) && PRICING_ENGINE.driftOk(lift[id], rule) ? lift[id] : null;
      const given = object(sug) && object(sug[id]) ? sug[id] : null;
      const suggest = given && PRICING_ENGINE.driftOk(given.pct, rule) ? given.pct : null;
      cards.push({ code: id, product, held: !!set, value: set ? held[id][product] : null, current, suggest, why: suggest !== null && suggestWhyOk(given.why) ? given.why : "" });
    }
  }
  return cards;
}

function rewardFree(book, code, product, pending) {
  const account = POSITION_ENGINE.rewardAccount(book, code, product);
  const resource = "reward:" + product + ":" + code;
  const reserved = pending.reduce((sum, entry) => {
    const claim = POSITION_ENGINE.inputResource(entry, book);
    return claim?.resource === resource ? sum + claim.amount : sum;
  }, 0);
  return { ...account, free: +Math.max(0, (account.held || 0) - reserved).toFixed(2) };
}

/** 20 Oct 2026: the associate reward's figures for Salt Admin (engine/stages.mjs rewardReading), a read that writes nothing, for one order's
    row named by its ledgerKey (the order's own, as the book keys it, ovKey); behind Access and the bridge key, never on a customer road.
    A key two rows share names neither, as the return leg reads it. */
export function makerRewardReading(book, key) {
  if (!ready(book)) return { error: "The Desk mirror is being seeded." };
  const parts = typeof key === "string" ? key.split("|") : [];
  if (parts.length < 3 || parts.length > 4 || !/^\d{4}-\d{2}-\d{2}$/.test(parts[1])) return { error: "Name the order's row by its key." };
  const owner = POSITION_ENGINE.ownerCode(parts[0]);
  if (!realCode(owner, book.state.roster || [])) return { error: "Choose a party on the roster." };
  const hits = (book.sales || []).filter((s) => s && s.rid && POSITION_ENGINE.ovKey(s) === key);
  if (hits.length > 1) return { error: "Two rows share that key, so it names neither." };
  return rewardReading(book, owner, { rid: hits.length ? hits[0].rid : null });
}
/** 21 Oct 2026: THIS CUSTOMER, for Salt Admin's order card (the loyalty plan's This customer card, canvas V55), a read that writes nothing, for
    one order's row named by its ledgerKey as the reward reading is: their last six paid salt rates (recentRates), their card at their median
    size a unit, the highest, their cadence (the engine's cadenceOf), the days to their next order, the loyalty walk (units, step, paused and
    why, and whether this order takes them to the next unit), the unit's landed cost today, the suggested % exactly as the pricing snapshot
    carries the desk's suggestOf, and the gain in two halves at their median size scaled to 20 units: the % on his tap, and the unit's cost.
    The halves are null when the suggestion is at or under their %, and the pairing (pair) is said only when they are not paused and reorder
    on cadence. An associate, a partner or a supplier is no customer here. Nothing prices from it; the % stays his tap through tier-set. */
export function makerCustomerReading(book, key, today) {
  if (!ready(book)) return { error: "The Desk mirror is being seeded." };
  const parts = typeof key === "string" ? key.split("|") : [];
  if (parts.length < 3 || parts.length > 4 || !/^\d{4}-\d{2}-\d{2}$/.test(parts[1])) return { error: "Name the order's row by its key." };
  const owner = POSITION_ENGINE.ownerCode(parts[0]);
  if (!realCode(owner, book.state.roster || [])) return { error: "Choose a party on the roster." };
  const hits = (book.sales || []).filter((s) => s && s.rid && POSITION_ENGINE.ovKey(s) === key);
  if (hits.length > 1) return { error: "Two rows share that key, so it names neither." };
  return customerReadingFor(book, owner, hits.length ? hits[0].rid : null, today);
}
/** 26 Oct 2026 (Salt Admin Customers, P4; his yes to Ask B): THE SAME TWO READINGS FOR AN ACCOUNT, named by its roster code with no order, for the
    account's card on Customers: This customer and the associate reward as the order card reads them, less what only an order knows (whether this
    order reaches a unit). A code is the roster's own, never a bucket (-R) or a username; nothing prices from either, and both write nothing. */
/* one dash only: every bucket (-R, the roster holds them) has two, so none passes, and neither does a username (lower case) */
const ACCOUNT_CODE = /^[A-Z]+[0-9]+-[A-Z0-9]+$/;
function accountOwner(book, code) {
  if (!ready(book)) return { error: "The Desk mirror is being seeded." };
  if (typeof code !== "string" || !ACCOUNT_CODE.test(code)) return { error: "Name the account by its code." };
  if (!realCode(code, book.state.roster || [])) return { error: "Choose a party on the roster." };
  return { owner: code };
}
export function makerRewardReadingOf(book, code) {
  const a = accountOwner(book, code);
  return a.error ? a : rewardReading(book, a.owner, { rid: null });
}
/* 07 Dec 2026 (Vendors part 9, the account card's Notes group): the code's notes (the contacts rows of how note, newest first, their own fields only) ride on this reading for every roster code, a customer or none, as the
   vendor's page carries them: codes and the words he sent after the name check on his device, no name and no place. A delivery mark is a lot's and stands on the vendor's page alone. */
export function makerCustomerReadingOf(book, code, today) {
  const a = accountOwner(book, code);
  return a.error ? a : { ...customerReadingFor(book, a.owner, null, today), notes: contactRows((book.contacts || []).filter(object), a.owner, ["note"]) };
}
function customerReadingFor(book, owner, rid, today) {
  const loyal = loyalReading(book, owner, { rid, today });
  if (!loyal.walks) return { customer: false };
  const two = (n) => +(+n).toFixed(2);
  /* their priced salt rows, the desk's pricedSales for them (no gift, no cancelled, nothing Pending), an Open row unpaid included as the desk's is */
  const priced = (book.sales || []).filter((s) => s && (s.product || "salt") === "salt" && POSITION_ENGINE.ownsCode(owner, s.customer) && !s.goodwill && !s.cancelled
    && s.date && +s.total > 0 && +s.qty > 0 && POSITION_ENGINE.txStat(s).order !== "Pending");
  const rates = recentRates(book, owner, "salt", 6).reverse();
  const qs = priced.map((s) => +s.qty).sort((a, b) => a - b), med = qs.length ? qs[Math.floor(qs.length / 2)] : null;
  const card = med ? cardAt(book.pricing, owner, "salt", med).card : null;
  const cad = POSITION_ENGINE.cadenceOf(priced, owner, true);
  const dayNo = (d) => Math.round(Date.parse(String(d).slice(0, 10) + "T00:00:00Z") / 864e5);
  const dueIn = cad && today ? dayNo(cad.last) + cad.med - dayNo(today) : null;
  const lots = (book.purchases || []).filter((p) => (p.product || "salt") === "salt"), lc = POSITION_ENGINE.latestCogs(lots, today || undefined);
  const cost = lc && lc.rate > 0 ? two(lc.rate) : null;
  const snap = book.pricing && book.pricing.byProduct && book.pricing.byProduct.salt;
  const saltRule = snap && snap.inputs && snap.inputs.policy && snap.inputs.policy.tierRule || {};
  const sug = snap && object(snap.suggest) && object(snap.suggest[owner]) && PRICING_ENGINE.driftOk(snap.suggest[owner].pct, saltRule) ? snap.suggest[owner] : null;
  const held = snap && object(snap.lift) && PRICING_ENGINE.driftOk(snap.lift[owner], saltRule) ? snap.lift[owner] : 0;
  const suggest = sug ? { pct: sug.pct, why: suggestWhyOk(sug.why) ? sug.why : "" } : null;
  let gain = null;
  if (suggest && suggest.pct > held + 1e-9 && med && snap.inputs && snap.inputs.cost && snap.inputs.policy && cost != null) {
    try {
      const K = PRICING_ENGINE.costStack(snap.inputs.cost), at = (d) => PRICING_ENGINE.quoteAt(med, K, snap.inputs.policy, d);
      const now = at(held), up = at(suggest.pct);
      if (now > 0 && up > 0) { const pct = two(20 * (up - now) / med); gain = { pct, unit: cost, net: two(pct - cost), size: med }; }
    } catch (e) { gain = null; }
  }
  const onCadence = !!cad && dueIn != null && dueIn >= -cad.med;
  return { customer: true, code: owner, rates, unitNow: card && med ? two(card / med) : null, highest: rates.length ? Math.max(...rates.map((r) => r.rate)) : null,
    cadence: cad ? { every: cad.med, orders: cad.n, last: cad.last } : null, dueIn,
    loyal: { units: loyal.units, every: loyal.every, earned: loyal.earned, paused: loyal.paused, why: loyal.why, order: loyal.order, unit: loyal.unit },
    cost, held, suggest, gain, pair: !!gain && !loyal.paused && onCadence,
    /* 13 Nov 2026, version 3: their habit and the size warning as the snapshot holds them (never priced) */
    habit: snap && snap.habits && object(snap.habits[owner]) ? snap.habits[owner] : null };
}
/* ====== THE VENDORS' READINGS (01 Dec 2026, docs/plan-vendors.html, Part 2) ======
   Salt Admin's Vendors place reads the Book by VENDOR. A vendor has no record of its own: it is the owner code of each purchase's `supplier` (a resale
   account's lots sit on its owner, as the account card folds them) and every roster code an Add ID made with the supplier kind (the S of its code, as
   driftCustomerCode reads a customer's), lot or none. Both are pure functions over the book readBook returns, with `draftLots` (withDraftLots) and
   `contacts` (bookOf, withContacts) on it. Neither prices, writes or carries a name, a place or a point: codes, books, days and figures, and the words of
   a note (checked against the vault on his device before it was sent). A vendor is the roster's own code, one dash (ACCOUNT_CODE), never a bucket. A lot
   WAITING under Approve (a drafted purchase not yet on the Book) is read as a lot with `waiting: true` and its `draft` id and is never counted in a figure or
   a count; a draft naming a code off the roster waits for its Add ID.

   LOT (list.lots, page.lots): {rid, draft, code (the owner's), party (as booked), book, date, qty, total, freight, cash (paid), recv (units received),
     oweRM (the engine's ledgerRow figure: the total less what was paid, freight outside it; nought on an ended lot), oweUnits (still to arrive), expectedOn,
     receivedOn, rate (its own landed rate a unit, null until it lands), lead (days ordered to goods received), short (units a delivery mark says never came),
     onTime (true, false or null), closedOn (the newest day on a done or ended lot), stage, word, waiting}. `stage` and its `word`:
       ended: Cancelled; Never delivered.   done: Goods received and paid.
       todo (it waits on you): Late (an expected day before today with nothing received); Goods short (the newest delivery mark says units never came, the lot
         not done); Goods received, unpaid (something received and money owed).
       open: Ordered (nothing paid, nothing received); On the way (paid, nothing received); Goods part received.
   VENDOR (list.vendors): {code, books, state, toPay, onWay, onOrder, owedBack, open, done, ended, late, waiting, lastBought, quiet, alsoCustomer}.
     state: now (a lot in todo), else soon (a lot open), else watch. toPay: oweRM on the lots with goods received. onWay: the lesser of what was paid and the
     goods still to arrive (the total over the units, times the units owed), summed over the lots paid and not all in. onOrder: the total of the lots with
     nothing paid and nothing received. owedBack: what a cancelled lot was paid, and supplierReceivable while it is open on this vendor. open counts the open
     and todo lots; quiet is the days since a lot was last placed; alsoCustomer is a code that is not an S code or has a sale.
   LIST: {version (the Book's), today, vendors (state, then the larger sum first), lots (every lot open or waiting, and those done or ended in the last 30
     days), compare ({book: [{code, rateNow, rateMedian, lots, units, lead, leadOf, onTime, timed, last}]}, the units bought first), totals: {toPay, onOrder}}.
   PAGE: {vendor: true, version, today, code, books, state, late, waiting, lastBought, quiet, alsoCustomer, figure ({key, word, rm}: To pay, else On the way,
     else On order, else Owed back, null with all nought), stands ({onOrder, onWay, toPay, owedBack, writtenOff}, each {rm, lots}; onOrder and onWay add
     units), orders {open, done, ended}, prices (a book each: {book, rateNow, rateLow, rateHigh, lots, units, last, spark (the last six own rates, oldest
     first), history (the last eight landed lots {rid, date, units, rate}, newest first), costNow (the BOOK's cost a unit now, cogsFor, never this vendor's
     price), quote ({quotedOn, tiers: [{qty, total, rate}]} only while this vendor holds the book's live quote, else null)}), spend ({months: [{month,
     goods, freight}], newest first, twelve at most; share: {book: this vendor's % of that book's units bought}}), deliveries ({days, all, recent}: vendorDeliveries
     with the contact log as the marks), notes (this code's contacts of how note or delivery, newest first), loans (this code's loans, as the catalogue's), lots}.
   {vendor: false} is a roster code that is no vendor: no lot, and not an S code. Everything else off the roster or not a code is the same refusal as customer-of's. */
const VENDOR_RECENT = 30;
const dayStr = (d) => (typeof d === "string" && /^[0-9]{4}-[0-9]{2}-[0-9]{2}/.test(d) ? d.slice(0, 10) : null);
const midOf = (xs) => { if (!xs.length) return null; const s = xs.slice().sort((a, b) => a - b), h = s.length >> 1; return s.length % 2 ? s[h] : +((s[h - 1] + s[h]) / 2).toFixed(4); };
function bookOrder(book, products) {
  const order = Array.isArray(book.state.PROD_ORDER) ? book.state.PROD_ORDER : [], at = (b) => (order.indexOf(b) < 0 ? order.length : order.indexOf(b));
  return [...new Set(products)].sort((a, b) => at(a) - at(b) || (a < b ? -1 : 1));
}
function vendorLotStage(p, lr, today, marks) {
  if (p.cancelled) return { stage: "ended", word: "Cancelled" };
  if (p.defaulted) return { stage: "ended", word: "Never delivered" };
  const E = POSITION_ENGINE, q = +p.qty || 0, recv = E.poRecvUnits(p), none = recv <= 0.0001, owes = !!lr.oweRM, due = dayStr(p.expectedOn);
  if (q > 0 && recv >= q - 0.0001 && !owes) return { stage: "done", word: "Goods received and paid" };
  if (none && due && due < today) return { stage: "todo", word: "Late" };
  if (E.lotShort(p, marks) > 0) return { stage: "todo", word: "Goods short" };
  if (!none && owes) return { stage: "todo", word: "Goods received, unpaid" };
  if (none) return { stage: "open", word: lr.cash <= 0.004 ? "Ordered" : "On the way" };
  return { stage: "open", word: "Goods part received" };
}
/* 07 Dec 2026 (Fable's whole-diff review of the Vendors version, round 1): a lot's units received ride at four places, the places the Desk names them by, since the Change sheet names them
   back as the units it was read with and the Desk compares them at 0.0004: at two places a lot received to a third place was refused as moved on every Send */
function vendorLot(p, owner, waiting, today, marks) {
  const E = POSITION_ENGINE, lr = E.ledgerRow(p, "B", "salt"), st = vendorLotStage(p, lr, today, marks), ended = st.stage === "ended";
  const closed = [p.date, p.receivedOn, p.paidOn, p.cancelledOn, p.defaultedOn].map(dayStr).filter(Boolean).sort();
  return { rid: p.rid || null, draft: p._draft || null, code: owner, party: p.supplier, book: p.product || "salt", date: dayStr(p.date),
    qty: +p.qty || 0, total: +p.total || 0, freight: +p.freight || 0, cash: lr.cash, recv: +E.poRecvUnits(p).toFixed(4),
    oweRM: ended ? 0 : lr.oweRM || 0, oweUnits: ended ? 0 : lr.oweUnits || 0, expectedOn: dayStr(p.expectedOn), receivedOn: dayStr(p.receivedOn),
    rate: E.lotRate(p), lead: E.lotLead(p), short: E.lotShort(p, marks), onTime: E.lotOnTime(p, marks),
    closedOn: (st.stage === "done" || ended) && closed.length ? closed[closed.length - 1] : null, stage: st.stage, word: st.word, waiting };
}
function vendorWorld(book, today) {
  if (!ready(book)) return { error: "The Desk mirror is being seeded." };
  if (!date(today)) return { error: "Name today as YYYY-MM-DD." };
  const E = POSITION_ENGINE, roster = Array.isArray(book.state.roster) ? book.state.roster : [], marks = (book.contacts || []).filter(object);
  const rostered = (c) => typeof c === "string" && ACCOUNT_CODE.test(c) && roster.includes(c);
  const codes = new Set(roster.filter((c) => rostered(c) && c.startsWith("S"))), entries = [];
  const take = (p, waiting) => {
    if (!object(p) || typeof p.supplier !== "string") return;
    const owner = E.ownerCode(p.supplier);
    if (!rostered(owner)) return;
    codes.add(owner);
    entries.push({ p, owner, waiting, lot: vendorLot(p, owner, waiting, today, marks) });
  };
  (book.purchases || []).forEach((p) => take(p, false));
  (book.draftLots || []).forEach((p) => take(p, true));
  return { book, today, marks, codes: [...codes].sort(), entries };
}
/* what stands with one vendor, off the booked lots alone */
function vendorStands(w, code) {
  const E = POSITION_ENGINE, mine = w.entries.filter((e) => e.owner === code && !e.waiting), live = mine.map((e) => e.lot).filter((l) => l.stage !== "ended");
  const sum = (rows, f) => +rows.reduce((a, r) => a + f(r), 0).toFixed(2);
  const toPay = live.filter((l) => l.recv > 0.0001 && l.oweRM > 0), onWay = live.filter((l) => l.cash > 0.004 && l.oweUnits > 0.004);
  const onOrder = live.filter((l) => l.cash <= 0.004 && l.recv <= 0.0001), back = mine.filter((e) => e.p.cancelled && e.lot.cash > 0.009);
  const sr = object(w.book.state.supplierReceivable) ? w.book.state.supplierReceivable : null, mineSr = sr && E.ownerCode(sr.party) === code ? sr : null;
  const srOpen = mineSr && mineSr.status !== "writtenOff" && mineSr.status !== "closed" ? mineSr : null, srOff = mineSr && mineSr.status === "writtenOff" ? mineSr : null;
  const lost = E.supplierLosses(w.book.purchases || [], sr).filter((r) => E.ownerCode(r.party) === code);
  return {
    onOrder: { rm: sum(onOrder, (l) => l.total), lots: onOrder.length, units: sum(onOrder, (l) => l.qty) },
    onWay: { rm: sum(onWay, (l) => Math.min(l.cash, l.total * l.oweUnits / l.qty)), lots: onWay.length, units: sum(onWay, (l) => l.oweUnits) },
    toPay: { rm: sum(toPay, (l) => l.oweRM), lots: toPay.length },
    owedBack: { rm: +(sum(back, (e) => e.lot.cash) + (srOpen ? +srOpen.amount || 0 : 0)).toFixed(2), lots: back.length + (srOpen ? 1 : 0) },
    writtenOff: { rm: +(sum(lost, (r) => r.amount) + (srOff ? +srOff.amount || 0 : 0)).toFixed(2), lots: lost.length + (srOff ? 1 : 0) }
  };
}
function vendorRow(w, code) {
  const E = POSITION_ENGINE, mine = w.entries.filter((e) => e.owner === code), booked = mine.filter((e) => !e.waiting).map((e) => e.lot), stands = vendorStands(w, code);
  const open = booked.filter((l) => l.stage === "todo" || l.stage === "open").length;
  const placed = mine.filter((e) => !e.waiting && !e.p.cancelled && dayStr(e.p.date)).map((e) => dayStr(e.p.date)).sort(), last = placed.length ? placed[placed.length - 1] : null;
  return { code, books: bookOrder(w.book, mine.map((e) => e.lot.book)),
    state: booked.some((l) => l.stage === "todo") ? "now" : open ? "soon" : "watch",
    toPay: stands.toPay.rm, onWay: stands.onWay.rm, onOrder: stands.onOrder.rm, owedBack: stands.owedBack.rm,
    open, done: booked.filter((l) => l.stage === "done").length, ended: booked.filter((l) => l.stage === "ended").length,
    late: booked.filter((l) => l.word === "Late").length, waiting: mine.filter((e) => e.waiting).length,
    lastBought: last, quiet: last ? E.dayAge(new Date(w.today), last) : null,
    alsoCustomer: !code.startsWith("S") || (w.book.sales || []).some((s) => s && typeof s.customer === "string" && E.ownerCode(s.customer) === code) };
}
/* the lots the list carries: all that are open or waiting, and those closed in the last 30 days, the newest day first */
function vendorLotsOf(w, owner) {
  const since = dayAfter(w.today, -VENDOR_RECENT);
  return w.entries.filter((e) => (owner === undefined || e.owner === owner) && (e.waiting || e.lot.stage === "todo" || e.lot.stage === "open" || (e.lot.closedOn && e.lot.closedOn >= since)))
    .map((e) => e.lot).sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")) || String(b.rid || b.draft).localeCompare(String(a.rid || a.draft)));
}
export function vendorList(book, today) {
  const w = vendorWorld(book, today);
  if (w.error) return w;
  const E = POSITION_ENGINE, rank = { now: 0, soon: 1, watch: 2 };
  const vendors = w.codes.map((code) => vendorRow(w, code))
    .sort((a, b) => rank[a.state] - rank[b.state] || (b.toPay + b.onWay + b.onOrder + b.owedBack) - (a.toPay + a.onWay + a.onOrder + a.owedBack) || (a.code < b.code ? -1 : 1));
  const counted = w.entries.filter((e) => !e.waiting && !e.p.cancelled).map((e) => e.p), key = (p) => E.ownerCode(p.supplier), compare = {};
  for (const b of bookOrder(book, counted.map((p) => p.product || "salt"))) {
    const lots = counted.filter((p) => (p.product || "salt") === b), dv = E.vendorDeliveries(lots, w.today, { key, marks: w.marks });
    const rows = E.vendorStats(lots, w.today, { key }).filter((r) => r.landed.length > 0).map((r) => {
      const d = (dv.find((x) => x.id === r.id) || {}).all || {};
      return { code: r.id, rateNow: r.rateNow, rateMedian: midOf(r.landed.map((x) => x.rate)), lots: r.lots, units: +r.kg.toFixed(2),
        lead: d.lead == null ? null : d.lead, leadOf: d.leadOf || 0, onTime: d.onTime || 0, timed: d.timed || 0, last: r.last || null };
    });
    if (rows.length) compare[b] = rows;
  }
  const total = (f) => +vendors.reduce((a, v) => a + v[f], 0).toFixed(2);
  return { version: book.version, today: w.today, vendors, lots: vendorLotsOf(w), compare, totals: { toPay: total("toPay"), onOrder: total("onOrder") } };
}
const NO_TALLY = { lots: 0, lead: null, leadOf: 0, onTime: 0, timed: 0, short: 0, ordered: 0, quality: null, marked: 0, cancelled: 0, never: 0 };
const NOTE_KEYS = ["date", "how", "next", "note", "at", "lot", "onTime", "quality", "short"];
/* 07 Dec 2026 (Vendors part 9): THE CONTACT LOG AS A PAGE READS IT, one function for both sides: this code's contacts rows of the kinds asked (a vendor's page reads a note and a delivery mark, the account card a note), newest first,
   each carrying its own fields only (never its party, or the Desk's own messages). A resale account's rows are its owner's (ownerCode). */
function contactRows(marks, code, hows) {
  const E = POSITION_ENGINE;
  return marks.filter((c) => hows.includes(c.how) && typeof c.party === "string" && E.ownerCode(c.party) === code)
    .map((c) => Object.fromEntries(NOTE_KEYS.filter((k) => c[k] !== undefined).map((k) => [k, c[k]])))
    .sort((x, y) => String(y.at || y.date || "").localeCompare(String(x.at || x.date || "")));
}
export function vendorReading(book, code, today) {
  const a = accountOwner(book, code);
  if (a.error) return a;
  const w = vendorWorld(book, today);
  if (w.error) return w;
  if (!w.codes.includes(code)) return { vendor: false };
  const E = POSITION_ENGINE, row = vendorRow(w, code), stands = vendorStands(w, code), booked = w.entries.filter((e) => e.owner === code && !e.waiting);
  const key = (p) => E.ownerCode(p.supplier), counted = w.entries.filter((e) => !e.waiting && !e.p.cancelled).map((e) => e.p);
  const quotes = object(book.state.QUOTES) ? book.state.QUOTES : {}, mine = E.vendorStats(counted, w.today, { key }).filter((r) => r.id === code);
  const prices = bookOrder(book, mine.map((r) => r.book)).map((b) => {
    const r = mine.find((x) => x.book === b), q = quotes[b], held = object(q) && typeof q.supplier === "string" && E.ownerCode(q.supplier) === code && Array.isArray(q.tiers);
    const cost = cogsFor(book, b, w.today).cost;
    return { book: b, rateNow: r.rateNow, rateLow: r.rateLow, rateHigh: r.rateHigh, lots: r.lots, units: +r.kg.toFixed(2), last: r.last || null,
      spark: r.landed.slice(0, 6).map((x) => x.rate).reverse(), history: r.landed.slice(0, 8), costNow: cost > 0 ? +(+cost).toFixed(2) : null,
      quote: held ? { quotedOn: dayStr(q.quotedOn), tiers: q.tiers.filter(object).map((t) => ({ qty: +t.qty, total: +t.total, rate: +t.qty > 0 ? +(t.total / t.qty).toFixed(2) : null })) } : null };
  });
  const months = new Map();
  for (const e of booked) {
    if (e.p.pending || e.p.cancelled || !dayStr(e.p.date)) continue;
    const m = e.p.date.slice(0, 7), r = months.get(m) || { month: m, goods: 0, freight: 0 };
    r.goods += +e.p.total || 0; r.freight += +e.p.freight || 0; months.set(m, r);
  }
  const spend = { months: [...months.values()].sort((x, y) => (x.month < y.month ? 1 : -1)).slice(0, 12).map((r) => ({ month: r.month, goods: r2(r.goods), freight: r2(r.freight) })),
    share: Object.fromEntries(mine.map((r) => [r.book, r.share])) };
  const dv = E.vendorDeliveries(booked.map((e) => e.p), w.today, { key, marks: w.marks })[0];
  const notes = contactRows(w.marks, code, ["note", "delivery"]);
  const loans = (book.state.loans || []).filter((l) => object(l) && typeof l.party === "string" && E.ownerCode(l.party) === code).map((l) => {
    const cash = l.form === "cash", paid = (l.repaid || []).reduce((s, part) => s + (+((cash ? part.rm : part.kg)) || 0), 0), value = +(cash ? +l.valueRM : +l.valueKg) || 0;
    return { rid: l.rid || null, party: l.party, date: l.date || null, product: l.product || "salt", form: cash ? "cash" : "salt", value: r2(value), repaid: r2(paid),
      remaining: r2(Math.max(0, value - paid)), direction: l.direction || null, settled: l.status === "settled", settledOn: l.settledOn || null };
  });
  const pick = (k, word) => (stands[k].rm > 0 ? { key: k, word, rm: stands[k].rm } : null);
  const figure = pick("toPay", "To pay") || pick("onWay", "On the way") || pick("onOrder", "On order") || pick("owedBack", "Owed back");
  return { vendor: true, version: book.version, today: w.today, code, books: row.books, state: row.state, late: row.late, waiting: row.waiting, lastBought: row.lastBought,
    quiet: row.quiet, alsoCustomer: row.alsoCustomer, figure, stands, orders: { open: row.open, done: row.done, ended: row.ended }, prices, spend,
    deliveries: dv ? { days: dv.days, all: dv.all, recent: dv.recent } : { days: 90, all: { ...NO_TALLY }, recent: { ...NO_TALLY } },
    notes, loans, lots: vendorLotsOf(w, code) };
}
export function makerCoverPlan(body, book, pending = []) {
  if (body.product !== "salt" || body.stream === "R2" || !(body.qty > 0)
    || !code(body.party, book.state.roster || [])) return null;
  const reward = rewardFree(book, body.party, body.product, pending.filter((entry) => entry.at !== body.at));
  const snapshot = book.pricing?.byProduct?.[body.product], inputs = snapshot?.inputs;
  /* 20 Oct 2026: a cover is a customer's spend, so from the switch it is retired (reward.redeemable false) */
  if (reward.error || reward.associate || reward.redeemable === false || !inputs || inputs.policy?.tierRule?.fixed) return null;
  const ask = cardAt(book.pricing, body.party, body.product, body.qty).card;
  return POSITION_ENGINE.coverPlan({ qty: body.qty, free: reward.free, ask, goods: body.total, cost: snapshot.stockCost });
}

/* B1 of #62: what the Workbench shows before Record, read before Send. A read, never a price: COGS is the engine's latestCogs
   (the drafter's cogsFor), the floor is the drafter's floorFor, the history is the drafter's own. A sale gets COGS, the goods,
   the margin over COGS, the floor with a refusal-style line when the goods are under it, and the party's recent prices on
   this book. A purchase is never measured with a seller's ruler: its cost a unit sits against the current COGS, no margin. */
export function makerTradeReading(body, book) {
  const keys = ["direction", "product", "party", "qty", "total", "freight", "date", "stream"];
  if (!object(body) || Object.keys(body).some((key) => !keys.includes(key))) return { error: "Unsupported reading fields." };
  if (!["sale", "purchase"].includes(body.direction)) return { error: "Choose sale or purchase." };
  if (body.stream !== undefined && body.stream !== null && !(body.direction === "sale" && ["R2", "R3"].includes(body.stream))) return { error: "Choose R2 or R3." };
  if (!ready(book)) return { error: "The Desk mirror is being seeded." };
  if (!active(body.product, book)) return { error: "Choose an active product." };
  /* 27 Oct 2026, his word: the sale form fills their price once who and the units are chosen, so a sale's reading may come without a total and is then their price alone */
  const priceOnly = body.direction === "sale" && body.total === undefined;
  if (!(figure(body.qty) && body.qty > 0) || (!priceOnly && !figure(body.total))) return { error: "Send units and a goods total." };
  if (body.freight !== undefined && body.freight !== null && !figure(body.freight)) return { error: "Send a freight figure." };
  if (body.date !== undefined && body.date !== null && body.date !== "" && !date(body.date)) return { error: "Send a real date in YYYY-MM-DD." };
  const sale = body.direction === "sale", qty = body.qty;
  /* their price at this size: the engine's cardAt over the pricing snapshot, read and never worked out here (rule 5); a partner's is his own schedule, never under COGS.
     05 Dec 2026 (his decision): read on the account the sale books to, an R2 to the associate's resale account as Record books it, so a partner's sale for
     a friend reads the friend price, the middle price at its size (the drafter's priceFor and heldFor), from the scheme's friend day */
  const who = sale && typeof body.party === "string" && code(body.party, book.state.roster || []) ? POSITION_ENGINE.ownerCode(body.party) : null;
  const acct = who ? (body.stream === "R2" ? who + POSITION_ENGINE.BUCKET_SFX : body.party) : null, onDay = typeof body.date === "string" && body.date ? body.date : undefined;
  const theirs = who ? priceFor(book, body.product, qty, acct, onDay) : null;
  const card = theirs && theirs.card != null && Number.isFinite(+theirs.card) ? { rm: +theirs.card, note: theirs.cardNote } : null;
  if (priceOnly) return { direction: "sale", product: body.product, qty, card };
  const goods = POSITION_ENGINE.txGoods({ total: body.total });
  /* a sale is costed at the latest purchase on or before its date, as the drafter does (drafter.js, cogsFor with pay.date) */
  const c = cogsFor(book, body.product, body.date || null);
  const rate = c.cost > 0 ? +c.cost.toFixed(2) : null;
  /* 25 Nov 2026: a blended cost reads "the newest 10 units" (docs/plan-small-lot.html) */
  const cogs = { rate, source: c.basis ? (c.basis.lots ? newestUnits(c.basis.units) : "the latest purchase") : c.source, basis: c.basis || null };
  const price = +(goods / qty).toFixed(2);
  if (!sale) {
    const perUnit = +((goods + (body.freight || 0)) / qty).toFixed(2);
    return { direction: "purchase", product: body.product, qty, goods, cogs,
      purchase: { perUnit, versusCogs: rate == null ? null : +(perUnit - rate).toFixed(2) } };
  }
  const reading = { direction: "sale", product: body.product, qty, goods, price, cogs, margin: null, floor: null, history: null, card };
  if (rate != null) {
    /* struck on the unrounded rate, as the drafter's row cost and flag 4 are; only the display is rounded */
    reading.margin = { rm: +(goods - Math.round(c.cost * qty * 100) / 100).toFixed(2),
      pct: price > 0 ? +((goods / qty - c.cost) / (goods / qty) * 100).toFixed(4) : null,
      belowCost: qty > 0 && goods / qty < c.cost };
  }
  /* 04 Dec 2026 (his decision): a partner's own sale is held to his partner price at every size (the drafter's heldFor), and
     the warning names it; the Floor shown stays the true one. 05 Dec 2026 (his decision): his -R account, from the friend day, to the friend price */
  const floor0 = floorFor(book, body.product, qty);
  if (floor0) {
    const fl = heldFor(book, body.product, qty, sale && typeof body.party === "string" ? (acct || body.party) : null, onDay) || floor0;
    const under = goods < fl.floor - 0.005;
    reading.floor = { rm: floor0.floor, at: floor0.at, exact: floor0.exact, nrs: floor0.nrs || null, adds: floor0.adds || null, under,
      short: under ? +(fl.floor - goods).toFixed(2) : 0,
      warn: under && fl.held === "partner" ? "RM " + (+goods.toFixed(2)) + " for the goods is RM " + (+(fl.floor - goods).toFixed(2)) + " under their partner price of RM "
        + fl.floor + ", their schedule at this size, never under COGS."
        : under && fl.held === "friend" ? "RM " + (+goods.toFixed(2)) + " for the goods is RM " + (+(fl.floor - goods).toFixed(2)) + " under their friend price of RM "
        + fl.floor + ", " + (PRICING_ENGINE.medianAt(book.pricing, body.product, qty) != null ? "the Median Price" : "the board's price") + " at this size."
        : under ? "RM " + (+goods.toFixed(2)) + " for the goods is RM " + (+(fl.floor - goods).toFixed(2)) + " under the Floor of RM "
        + fl.floor + (fl.adds ? ", which is COGS plus " + fl.adds + ", times the size, rounded up to the next RM 5." : fl.nrs ? ", which is COGS plus " + (+(fl.nrs * 100).toFixed(1)) + "% for the units that left unpaid, times the size, rounded up to the next RM 5." : ", which is COGS times the size rounded up to the next RM 5.") : null };
  }
  if (typeof body.party === "string" && code(body.party, book.state.roster || [])) {
    /* 05 Dec 2026 (Opus's review): an R2 sale's history is the resale account's alone, so a friend's order at the friend price is read against
       what his resales paid, never against his own buying at his partner price */
    const who = body.stream === "R2" ? POSITION_ENGINE.ownerCode(body.party) + POSITION_ENGINE.BUCKET_SFX : POSITION_ENGINE.ownerCode(body.party), rates = theirRates(book, who, body.product);
    if (rates.length) {
      const mid = rates.length % 2 ? rates[(rates.length - 1) / 2] : (rates[rates.length / 2 - 1] + rates[rates.length / 2]) / 2;
      reading.history = { count: rates.length, median: +mid.toFixed(2), low: +rates[0].toFixed(2), high: +rates[rates.length - 1].toFixed(2),
        offMedianPct: price > 0 && mid > 0 ? +((price - mid) / mid * 100).toFixed(1) : null,
        recent: recentRates(book, who, body.product, 5) };
    }
  }
  return reading;
}

/* 15 Oct 2026 (plan 1, parts 3 and 4): WHAT IS OWED, BOTH WAYS, as Salt Admin's Needs you shows it, read off the engine so the Counter computes
   nothing. Money: a sale's txAdvance (goods handed over and not paid for), from txUnpaidSince, due that day plus TERMS.holdDays, and past term
   once that day is behind today in Kuala Lumpur; summed per party, the oldest first. Goods: a sale paid in full (txStat) with units still to
   hand over, the oldest first. Each row carries its ovKey, so the page finds the site order it belongs to. Codes and figures only (rule 2). */
const dayAfter = (day, n) => new Date(Date.parse(day + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
export function owedBothWays(book, today) {
  const E = POSITION_ENGINE, terms = (book.state && book.state.TERMS) || {};
  const hold = typeof terms.holdDays === "number" && Number.isFinite(terms.holdDays) ? terms.holdDays : null;
  if (hold == null) return { today, owedError: "The Desk has no payment term (TERMS.holdDays), so what is owed cannot be read." };
  const money = new Map(), goods = [];
  for (const row of book.sales || []) {
    if (!row || !row.rid || row.cancelled || row.goodwill || !code(row.customer, [row.customer])) continue;
    const rm = +E.txAdvance(row).toFixed(2), since = rm > 0.009 ? E.txUnpaidSince(row) : null;
    const due = since && date(since) && hold != null ? dayAfter(since, hold) : null;
    if (due && due < today) {
      const m = money.get(row.customer) || { party: row.customer, rm: 0, since, due, rows: [] };
      m.rm = +(m.rm + rm).toFixed(2);
      if (since < m.since) { m.since = since; m.due = due; }
      m.rows.push({ rid: row.rid, key: E.ovKey(row), product: row.product || "salt", rm, since, due });
      money.set(row.customer, m);
    }
    const left = +(row.qty - E.txEffDeliv(row)).toFixed(4);
    if (!row.defaulted && left > 0.0001 && E.txStat(row).pay === "Paid")
      goods.push({ party: row.customer, rid: row.rid, key: E.ovKey(row), product: row.product || "salt", units: left, date: row.date || null });
  }
  const byOld = (a, b) => String(a || "9999").localeCompare(String(b || "9999"));
  const owedMoney = [...money.values()].sort((a, b) => byOld(a.since, b.since));
  owedMoney.forEach((m) => m.rows.sort((a, b) => byOld(a.since, b.since)));
  return { today, owedMoney, owedGoods: goods.sort((a, b) => byOld(a.date, b.date)) };
}

/* 16 Oct 2026, PLAN 3 OF docs/plans-counter-admin.html: ORDERS ACROSS SEVERAL BOOKS, Counter Admin's half. CS6-PER's salt, oil and rice
   of 14 Oct were three cards, each handed over and paid on its own. A trip already ties a buyer's rows of one day (one delivery on one
   row, tripFault); what follows reads and writes it for Counter Admin, and the Counter computes no money:
   - makerTrips: each open trip as one card, the head (owed, paid, lines handed in full) and one line a book off the engine's figures
     (rowFigures, the approve card's own reading), and a buyer's same-day rows with no trip that could be one (sameDay);
   - makerTripSplit: one payment for the order split across its lines oldest first by the engine's claimAlloc, every line owing all
     that is left on it (each line's key in `ready`), read before anything is sent;
   - makerTripPay: that split as one Fulfilment a line, refused whole unless the split is the one he read; the Worker then holds each
     share to rowRoom before any is queued (worker.js), so one refused share refuses the batch;
   - makerTripJoin: These are one order, a Correction a row setting one new trip, refused unless the rows make a trip tripFault passes.
   Nothing here reprices a line: a payment moves cash, a join moves the trip id, and the delivery stays on the one row that has it. */
const r2 = (n) => +(+n || 0).toFixed(2);
/* each row as it will stand once the moves waiting on it are approved and folded (`held`: entries queued or drafted, pending or approved and
   not folded), read in the order entered by the approve card's own moveRow, so a second Handover all or payment never counts a move twice.
   A move names its row as rowRoom reads it: by rid, else by the order key it was queued under (a claim against the account) */
const heldMoves = (row, held) => (held || []).filter((e) => e && e.payload && e.payload.mode === "amend" && e.payload.direction !== "BUY"
  && (e.payload.rid ? e.payload.rid === row.rid : e.payload.orderKey === POSITION_ENGINE.ovKey(row)))
  .sort((a, b) => String(a.at).localeCompare(String(b.at)));
const standing = (rows, held) => rows.map((row) => {
  const moves = heldMoves(row, held);
  let s = row;
  for (const e of moves) s = moveRow(s, { entry: e });
  return { row: s, waiting: moves.length };
});
const tripLine = ({ row, waiting }) => {
  const f = rowFigures(row);
  return { rid: row.rid, key: POSITION_ENGINE.ovKey(row), product: row.product || "salt", qty: f.qty, total: f.total, delivery: f.delivery, paid: f.paid, owed: f.owed,
    handed: f.handed, left: +Math.max(0, f.qty - f.handed).toFixed(3), waiting,
    open: POSITION_ENGINE.openable(POSITION_ENGINE.ledgerRow(row, "S", "salt")), ...(row.road ? { road: row.road } : {}) };   /* 4 Nov 2026: the road it came by */
};
const tripCard = (rows, held) => {
  const lines = standing(rows, held).map(tripLine);
  const owed = r2(lines.reduce((a, l) => a + l.owed, 0)), paid = r2(lines.reduce((a, l) => a + l.paid, 0));
  const handedLines = lines.filter((l) => l.left <= 0.0005).length;
  /* 18 Oct 2026: an order of several books stands at the stage its lines put it, by the one rule a row's is read by (flowStage): every line out
     is its goods out, what it owes is its lines' (CN3-WM's, all collected and owing, sat under Agreed) */
  const stage = flowStage({ qty: lines.length, handed: handedLines, owed, paid, ended: rows.every((s) => s.defaulted) });
  return { party: rows[0].customer, date: rows[0].date || null, owed, paid, handedLines, waiting: lines.reduce((a, l) => a + l.waiting, 0), lines, stage };
};
const joiningRids = (held) => new Set((held || []).filter((e) => e && e.payload && e.payload.mode === "amend"
  && e.payload.kind === "Correction" && e.payload.fields && e.payload.fields.trip != null).map((e) => e.payload.rid));
export function makerTrips(book, held = []) {
  const E = POSITION_ENGINE, byTrip = new Map(), byDay = new Map();
  const open = (s) => E.openable(E.ledgerRow(s, "S", "salt"));
  for (const s of (book && book.sales) || []) {
    if (!s || !s.rid || s.cancelled || !code(s.customer, [s.customer])) continue;
    if (s.trip) { if (!byTrip.has(s.trip)) byTrip.set(s.trip, []); byTrip.get(s.trip).push(s); continue; }
    if (s.goodwill || s.defaulted || !date(s.date)) continue;
    const k = s.customer + "|" + s.date;
    if (!byDay.has(k)) byDay.set(k, []);
    byDay.get(k).push(s);
  }
  const joining = joiningRids(held);
  /* a buyer's day that already has one open trip offers its untripped rows as joining that trip (a join that landed in part) */
  const tripOfDay = new Map();
  for (const [trip, rows] of byTrip) { if (!E.TRIP_RE.test(trip)) continue; const k = rows[0].customer + "|" + rows[0].date; tripOfDay.set(k, tripOfDay.has(k) ? null : trip); }
  const withTrip = (rows) => { const t = tripOfDay.get(rows[0].customer + "|" + rows[0].date); return t ? byTrip.get(t).filter((s) => !s.cancelled).concat(rows) : rows; };
  const byDate = (a, b) => String(a.date || "9999").localeCompare(String(b.date || "9999")) || String(a.party).localeCompare(String(b.party));
  const trips = [...byTrip].filter(([trip, rows]) => E.TRIP_RE.test(trip) && rows.length > 1 && rows.some(open) && !E.tripFault(rows))
    .map(([trip, rows]) => ({ trip, ...tripCard(rows, held) })).sort(byDate);
  const sameDay = [...byDay.values()].map(withTrip).filter((rows) => rows.length > 1 && rows.some(open)
    && new Set(rows.map((s) => s.product || "salt")).size === rows.length
    && rows.filter((s) => +s.delivery > 0.005).length <= 1 && !rows.some((s) => joining.has(s.rid)))
    .map((rows) => ({ rids: rows.map((s) => s.rid), ...tripCard(rows, held) })).sort(byDate);
  return { trips, sameDay };
}
/* 17 Oct 2026, HIS FLOW (docs/order-flow-map.html): EVERY LIVE ROW OF THE BOOK IS AN ORDER ON COUNTER ADMIN, not only the 38 a site order made.
   A stage is read off the row's figures as they will stand once the moves waiting on it fold (standing), by one rule the page keeps for a site
   order too (flowStage): ended when cancelled or written off; completed when every unit is out and nothing is owed; delivered or paid when
   either is whole and the other is not; else agreed. A row on a trip card is that card's, and a row a live site order holds is that order's
   (stmt/maker.js drops those by key), so no order is drawn twice. */
export function flowStage(f) {
  if (f.ended) return "ended";
  const out = f.qty > 0 && f.handed >= f.qty - 0.0005, paid = f.owed <= 0.004;
  return out && paid ? "done" : out || (paid && f.paid > 0.004) ? "paid" : f.ready ? "ready" : "confirmed";
}
/* 17 Oct 2026: a refund the book still owes on a row (customerRefunds with no paidOn), by rid, which a row card and an order's card show */
export function openRefunds(book) {
  const out = {};
  for (const r of (book && book.customerRefunds) || []) if (r && r.rid && !r.paidOn && +r.amount > 0.004) out[r.rid] = r2((out[r.rid] || 0) + +r.amount);
  return out;
}
export function makerRows(book, held = [], onTrips = []) {
  const E = POSITION_ENGINE, carded = new Set(onTrips), refunds = openRefunds(book);
  return ((book && book.sales) || []).filter((s) => s && s.rid && !carded.has(s.rid) && code(s.customer, [s.customer]))
    .map((s) => {
      const st = standing([s], held)[0], line = tripLine(st);
      const ended = !!(st.row.cancelled || st.row.defaulted);
      /* his answer of 17 Oct 2026: a cancel once goods are out cancels the rest, the order closing at what was handed over at the same rate
         (the engine's closeGoods, as a site order's close); anything paid above that is a refund the fold raises */
      const closeAt = !ended && line.handed > 0.0005 && line.left > 0.0005 ? { closeAt: r2(E.closeGoods(st.row.total, +st.row.qty, line.handed)) } : {};
      return { ...line, ...closeAt, party: s.customer, date: s.date || null, key: E.ovKey(s), ...(s.trip ? { trip: s.trip } : {}),
        ...(st.row.cancelled ? { cancelled: true } : {}), ...(st.row.defaulted ? { writtenOff: true } : {}),
        ...(s.goodwill ? { gift: true } : {}), ...(refunds[s.rid] ? { refund: refunds[s.rid] } : {}),
        /* 22 Oct 2026 (his word): a unit the fold raised is labelled, an associate's reward or a customer's loyalty unit, with the order it came of */
        ...(s.rewardOf ? { reward: s.loyal ? "loyal" : "associate", rewardOf: String(s.rewardOf) } : {}), stage: flowStage({ ...line, ended }) };
    })
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")) || b.rid.localeCompare(a.rid, "en", { numeric: true }));
}
const tripRowsOf = (book, trip) => ((book && book.sales) || []).filter((s) => s && s.rid && s.trip === trip && !s.cancelled);
export function makerTripSplit(body, book, held = []) {
  const E = POSITION_ENGINE;
  if (!ready(book)) return { error: "The Desk mirror is being seeded." };
  if (!object(body) || typeof body.trip !== "string" || !E.TRIP_RE.test(body.trip)
    || !figure(body.amount) || !(body.amount > 0.004) || r2(body.amount) !== body.amount)
    return { error: "Choose an order of several books and an amount above zero, to the sen." };
  const booked = tripRowsOf(book, body.trip);
  if (booked.length < 2) return { error: "That order of several books is not on the book. Read the orders again." };
  const fault = E.tripFault(booked);
  if (fault) return { error: "That order does not hold together: " + fault + "." };
  /* the rows as they will stand, so money already waiting under Approve is not asked for twice; the allocator is the engine's */
  const rows = standing(booked, held).map((x) => x.row);
  /* 27 Oct 2026, his word: THE OTHER BOOKS ARE PAID FIRST AND SALT LAST, each part by the engine's claimAlloc, so an excess lands on salt */
  const salt = (s) => (s.product || "salt") === "salt", keys = rows.map(E.ovKey);
  const others = E.claimAlloc(rows.filter((s) => !salt(s)), rows[0].customer, body.amount, keys);
  const salts = E.claimAlloc(rows.filter(salt), rows[0].customer, others.left, keys);
  const alloc = { rows: others.rows.concat(salts.rows), left: salts.left };
  const owed = r2(alloc.rows.reduce((a, s) => a + s.owed, 0));
  /* 27 Oct 2026, his word: money past what the order owes is taken, the excess on its last line, which the fold pays past what it owes and so
     raises as a refund to them (refundOnOverpay); with nothing owed it is refused */
  if (alloc.left > 0.004 && !alloc.rows.length) return { error: "RM " + body.amount.toFixed(2) + " is more than this order still owes (RM " + owed.toFixed(2) + ")." };
  const over = r2(alloc.left), last = alloc.rows.length - 1;
  return Object.assign({ trip: body.trip, party: rows[0].customer, amount: body.amount,
    shares: alloc.rows.map((a, i) => ({ rid: a.rid, product: (rows.find((s) => s.rid === a.rid) || {}).product || "salt", rm: i === last ? r2(a.rm + over) : a.rm, owed: a.owed })) },
    over > 0.004 ? { refund: over } : {});
}
export function makerTripPay(body, book, held = []) {
  if (!exact(body, ["at", "trip", "date", "amount", "shares"]) || !timestamp(body.at) || !date(body.date))
    return { error: "A payment for the order carries its moment, the order, the day, the amount and the split you read." };
  const split = makerTripSplit({ trip: body.trip, amount: body.amount }, book, held);
  if (split.error) return split;
  const seen = Array.isArray(body.shares) ? body.shares.map((s) => [s && s.rid, s && s.rm]) : null;
  if (!seen || JSON.stringify(seen) !== JSON.stringify(split.shares.map((s) => [s.rid, s.rm])))
    return { error: "The split changed since you read it. Read it again before you send.", stale: true };
  const rows = tripRowsOf(book, body.trip), start = Date.parse(body.at), entries = [], drafts = [];
  for (const [i, share] of split.shares.entries()) {
    const row = rows.find((s) => s.rid === share.rid);
    const made = proposed(POSITION_ENGINE.ledgerAmendmentEntry({ at: new Date(start + i).toISOString(), row, direction: "SELL",
      kind: "Fulfilment", date: body.date, cash: share.rm, movedUnits: 0 }), book);
    if (made.error) return { error: share.rid + ": " + made.error };
    entries.push(made.entry); drafts.push(made.draft);
  }
  return { entries, drafts, shares: split.shares, amendBatch: true };
}
export function makerTripJoin(body, book) {
  const E = POSITION_ENGINE;
  if (!ready(book)) return { error: "The Desk mirror is being seeded." };
  if (!exact(body, ["at", "date", "rids"]) || !timestamp(body.at) || !date(body.date) || !Array.isArray(body.rids)
    || body.rids.length < 2 || body.rids.length > 20 || new Set(body.rids).size !== body.rids.length
    || body.rids.some((rid) => typeof rid !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(rid)))
    return { error: "Choose two or more rows of one buyer and one day." };
  const rows = [];
  for (const rid of body.rids) {
    const found = findRow(book, rid);
    if (found.err) return { error: found.err };
    if (found.collection !== "sales" || found.row.cancelled) return { error: rid + " is not an open sale." };
    rows.push(found.row);
  }
  if (new Set(rows.map((s) => s.customer)).size > 1 || new Set(rows.map((s) => s.date || null)).size > 1 || !rows[0].date)
    return { error: "These rows are not one buyer's on one day." };
  /* Fable's review of 16 Oct 2026: a join that landed in part leaves rows on a trip and one beside it; naming them together extends that trip,
     so the order can always be made whole. Rows on two trips are never one order. */
  const on = [...new Set(rows.filter((s) => s.trip).map((s) => s.trip))];
  if (on.length > 1) return { error: "These rows are on two orders of several books already." };
  const joining = rows.filter((s) => !s.trip);
  if (!joining.length) return { error: "These rows are one order already." };
  const trip = on[0] || "t" + Date.parse(body.at);
  if (!on.length && tripRowsOf(book, trip).length) return { error: "That moment already names an order of several books. Start again." };
  const fault = E.tripFault(tripRowsOf(book, trip).filter((s) => !rows.includes(s)).concat(rows.map((s) => ({ ...s, trip }))));
  if (fault) return { error: "These rows cannot be one order: " + fault + "." };
  const start = Date.parse(body.at), entries = [], drafts = [];
  for (const [i, row] of joining.entries()) {
    const made = proposed(E.ledgerAmendmentEntry({ at: new Date(start + i).toISOString(), row, direction: "SELL",
      kind: "Correction", date: body.date, fields: { trip } }), book);
    if (made.error) return { error: row.rid + ": " + made.error };
    entries.push(made.entry); drafts.push(made.draft);
  }
  return { entries, drafts, trip, amendBatch: true };
}

/* 16 Oct 2026, PLAN 4 OF docs/plans-counter-admin.html: EASY REVERT, the Desk's half (his answers: the newest move only; a site order's
   customer is told by a banner). makerUndo reads one sale's History, its moves newest first off the engine's rowMoves, and the newest
   move's undo off the engine's undoOf: the figures it sets, Now and After off the approve card's own reading (rowFigures), and what he must
   know (undoNotes: a refund the undo would strand, a handover undone after a count). Nothing is undone while anything is on its way to the
   row (Fable's review: an undo sets absolute figures, and the checks on money only measure it going up), nor while the site order the row
   belongs to has a move the book has not heard. The road it takes: a restatement of a site order's terms goes through restateOrder, so the
   order keeps its row; every other undo is a Correction through ledger-amend, the site order following by the fix event once it folds.
   ctx: { held: the moves waiting (makerHeldMoves), onWay: money on its way to the row (rowRoom's `on`), order: the site order whose row
   this is, or null, siteError: the site's orders could not be read }. */
const UNDO_TERMS = ["qty", "total", "delivery", "cost", "unpriced"];
export function makerUndo(book, rid, ctx = {}) {
  const E = POSITION_ENGINE;
  if (!ready(book)) return { error: "The Desk mirror is being seeded." };
  if (typeof rid !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(rid)) return { error: "Choose a row." };
  const found = findRow(book, rid);
  if (found.err) return { error: found.err };
  if (found.collection !== "sales") return { error: "A lot's moves are undone by hand." };
  const row = found.row, order = ctx.order || null;
  const moves = E.rowMoves(row).reverse().map((m) => ({ i: m.i, date: m.date, kind: m.kind, cash: m.cash, kg: m.kg, undone: m.undone,
    changed: m.was ? Object.keys(m.was) : null }));
  const out = { rid: row.rid, party: row.customer, product: row.product || "salt", handover: row.handover || null, moves, undo: null,
    order: order ? order.id : null };
  const u = E.undoOf(row);
  if (u.fault) return { ...out, why: u.fault };
  const after = Object.assign({}, row);
  for (const [k, v] of Object.entries(u.fields)) { if (v === null) delete after[k]; else after[k] = v; }
  const restate = !!order && u.kind === "terms";
  const blocked = heldMoves(row, ctx.held).length ? "A move on this row waits under Approve or on its way to the Desk. Decide it first."
    : (+ctx.onWay || 0) > 0.004 ? "Money is already on its way to this row. Decide it before undoing a move."
      : ctx.siteError ? "The site's orders could not be read, so nothing is undone until they can be."
        : order && (order.payments || []).some((p) => p && p.claim === "waiting") ? "A payment they say they sent waits on the order. Answer it first."
          : order && ((+order.paid || 0) - (+((order.queued || {}).paid) || 0) > 0.004 || Math.abs((+order.moved || 0) - (+((order.queued || {}).moved) || 0)) > 0.0004)
            ? "The order has a move on the site the book has not heard yet. Wait for it to land."
            : restate && Object.keys(u.fields).some((k) => !UNDO_TERMS.includes(k)) ? "That change on a site order is undone by hand."
              : restate && !["acknowledged", "ready", "done"].includes(order.status) ? "The order is " + order.status + ", so its terms are not changed." : null;
  out.undo = { i: u.i, kind: u.kind, date: u.move.date, cash: u.move.cash, kg: u.move.kg, fields: u.fields,
    now: rowFigures(row), after: rowFigures(after), notes: undoNotes(book, row, u), route: restate ? "restate" : "ledger",
    ...(restate ? { restate: { qty: +after.qty, total: +(+after.total).toFixed(2), delivery: +(+(after.delivery || 0)).toFixed(2) } } : {}),
    ...(blocked ? { blocked } : {}) };
  return out;
}

/** 22 Oct 2026, HIS WORD: THEIR % SHOWN LIVE before it goes to Approve. Salt Admin's Their % form asks this as he types, a read that writes
    nothing: one customer's price on one book at the board's printed sizes and their usual size (the median of their priced rows there), now
    (their held %, or nought) and at the % typed, beside the Floor and the Ceiling, every figure the engine's quoteAt and floorTotal over the
    pricing snapshot, which the drafter and the price list read. A partner pays their partner price and has no %; a supplier and a bucket have none. */
export function makerDriftPreview(book, who, product, pct) {
  if (!ready(book)) return { error: "The Desk mirror is being seeded." };
  if (!active(product, book)) return { error: "Choose an active product." };
  if (!code(who, book.state.roster || []) || POSITION_ENGINE.isBucket(who) || !driftCustomerCode(who))
    return { error: "Choose a customer on the roster." };
  if ((book.state.partners || []).includes(who)) return { error: "A partner pays their partner price and has no %." };
  const snap = book.pricing?.byProduct?.[product], I = snap?.inputs, rule = I?.policy?.tierRule;
  if (!PRICING_ENGINE.pctBook(rule) || !I.cost) return { error: "This book takes no %." };
  if (!PRICING_ENGINE.driftOk(pct, rule)) return { error: "Choose a % from " + PRICING_ENGINE.rangeSay(rule).pct + "." };
  const held = object(snap.lift) && PRICING_ENGINE.driftOk(snap.lift[who], rule) ? snap.lift[who] : 0;
  const qs = (book.sales || []).filter((s) => s && (s.product || "salt") === product && POSITION_ENGINE.ownsCode(who, s.customer) && !s.goodwill
    && !s.cancelled && +s.total > 0 && +s.qty > 0).map((s) => +s.qty).sort((a, b) => a - b);
  const usual = qs.length ? qs[Math.floor(qs.length / 2)] : null;
  const sizes = houseRungs(book, product).concat(usual ? [usual] : []).sort((a, b) => a - b).filter((n, i, a) => !i || n - a[i - 1] > 0.009);
  const K = PRICING_ENGINE.costStack(I.cost), cx = +rule.ceilingX > 0 ? +rule.ceilingX : 3, two = (n) => +(+n).toFixed(2);
  const rows = [];
  for (const q of sizes) {
    let now = null, at = null, floor = null;
    try { now = PRICING_ENGINE.quoteAt(q, K, I.policy, held); at = PRICING_ENGINE.quoteAt(q, K, I.policy, pct); floor = PRICING_ENGINE.floorTotal(q, K, I.policy); }
    catch (e) { continue; }
    if (!(now > 0) || !(at > 0) || !(floor > 0)) continue;
    /* 10 Nov 2026: the Ceiling is struck on the COGS Floor (the engine's floorBase), as the walk strikes it, while the Floor carries the non-revenue share */
    /* 10 Nov 2026: on a band the Ceiling is the walk's own, the curve on the supplier's price down to RM 5 (the engine's driftAt) */
    const walked = rule.band ? PRICING_ENGINE.driftAt(q, K, I.policy, 0) : null;
    const ceiling = two(walked ? walked.ceiling : cx * PRICING_ENGINE.floorBase(q, K, I.policy));
    rows.push({ q, now: two(now), at: two(at), floor: two(floor), ceiling, usual: usual != null && Math.abs(q - usual) < 0.009,
      edge: at <= floor + 0.009 ? "floor" : at >= ceiling - (walked ? 0.009 : (+I.policy.LADDER?.round?.to || 5) - 0.009) ? "ceiling" : null });
  }
  return { code: who, product, held, pct, rows };
}

/* 17 Dec 2026 (Wave 1 W1-A, his pick "All of Wave 1"): THE EXPECTED DAY LOG A PURCHASE PREFILLS, as whole days after the day ordered, by
   the measure engine's leadDefault: `leadDays[code][book]` for a vendor with lots on the book, `leadBooks[book]` for any other (the book's
   own ordered-ahead lead, else one day assumed). Codes and whole numbers only; nothing here prices, and nothing is written: the form
   shows the day and he may change it. */
export function leadDays(book, products) {
  const E = POSITION_ENGINE, M = MEASURE_ENGINE, reading = M.vendorLead(book.purchases || [], { key: (p) => E.ownerCode(p.supplier) });
  const books = products.map((item) => item.product), leadDays = {}, leadBooks = {};
  for (const b of books) { const d = M.leadDefault(reading, "", b); leadBooks[b] = { days: d.days, from: d.from }; }
  for (const code of Object.keys(reading.vendors)) {
    leadDays[code] = {};
    for (const b of books) { const d = M.leadDefault(reading, code, b); leadDays[code][b] = { days: d.days, from: d.from, n: d.n }; }
  }
  return { leadDays, leadBooks };
}

export function makerInputCatalog(book, hush = {}, pending = [], registrations = [], today = mytDay(new Date().toISOString())) {
  if (!ready(book)) return { error: "The Desk mirror is being seeded." };
  const bookRoster = (book.state.roster || []).filter((value) => code(value, book.state.roster || []));
  const verified = registrations.filter((item) => item && code(item.code, [item.code])
    && ["customer", "supplier", "reseller", "referral", "downstream", "bucket"].includes(item.kind)
    && ["pending", "approved"].includes(item.status));
  const parties = [...new Set(bookRoster.concat(
    verified.filter((item) => item.kind !== "bucket").map((item) => item.code)))];
  const products = Object.keys(book.state.PRODUCTS || {}).filter((product) => active(product, book)).map((product) => {
    const snapshot = book.pricing && book.pricing.byProduct && book.pricing.byProduct[product];
    const rule = snapshot && snapshot.inputs && snapshot.inputs.policy && snapshot.inputs.policy.tierRule;
    const cost = costFor(book, product).cost;
    const driftPresets = PRICING_ENGINE.pctBook(rule) && object(rule.presets)
      ? Object.entries(rule.presets).filter(([name, value]) => typeof name === "string" && name
        && PRICING_ENGINE.driftOk(value, rule)).map(([name, value]) => ({ name, value }))
      : [];
    /* 10 Nov 2026: the book's own range in whole %, and the unit its figure travels with, for Salt Admin's stepper and forms */
    const range = PRICING_ENGINE.liftRange(rule);
    /* 22 Oct 2026: `drift` says the book takes Their %, a Set Price or a stated board carrying `pct` */
    return { product, fixed: !!(rule && rule.fixed), drift: PRICING_ENGINE.pctBook(rule),
      ...(PRICING_ENGINE.pctBook(rule) ? { driftPresets, driftMin: Math.round(range.min * 100), driftMax: Math.round(range.max * 100), driftUnit: PRICING_ENGINE.unitOf(rule) } : {}), saleReady: cost > 0, purchaseReady: cost !== null };
  });
  return {
    version: book.version, products, parties, ...owedBothWays(book, today), ...leadDays(book, products),
    rewards: bookRoster.filter((id) => !POSITION_ENGINE.isBucket(id)).flatMap((id) => {
      const reward = rewardFree(book, id, "salt", pending);
      if (reward.earned == null || !(reward.earned || reward.applied)) return [];
      const free = reward.redeemable === false ? 0 : reward.associate ? reward.free : reward.free >= 1 - 1e-9 ? 1 : 0;   /* 20 Oct 2026: a customer's, never */
      const sale = book.sales.filter((row) => row.customer === id && (row.product || "salt") === "salt"
        && POSITION_ENGINE.txAdvance(row) > 0.009).sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"))[0];
      return [{ code: id, held: reward.held, free: reward.free, associate: reward.associate, departed: !!reward.departed,
        action: !reward.error && free > 0.009 ? sale ? "Offset" : "Redeem" : null }];
    }),
    placed: Object.fromEntries(Object.entries(book.state.PLACED || {})
      .filter(([id, point]) => bookRoster.includes(id) && Array.isArray(point) && safePoint(point))),
    associates: [...new Set(associateCodes(book).concat(verified.filter((item) =>
      item.kind === "reseller" || item.kind === "referral")
      .map((item) => item.code)))].filter((value) => code(value, parties) && !POSITION_ENGINE.isBucket(value))
      .map((value) => ({ code: value, resaleReady: bookRoster.includes(value + POSITION_ENGINE.BUCKET_SFX)
        || verified.some((item) => item.code === value && POSITION_ENGINE.ADDID_APPOINTS[item.kind]) })),
    tierCustomers: bookRoster.filter((value) => !POSITION_ENGINE.isBucket(value)),
    driftCustomers: bookRoster.filter(driftCustomerCode),
    houseBoards: Object.fromEntries(products.map((item) => [item.product, { sizes: houseRungs(book, item.product),
      hidden: ((book.state.PRICE_SET || {})[item.product] || {}).hide || [] }])),
    tips: ((book.pricing && book.pricing.obs) || []).filter((tip) => tip && typeof tip.id === "string" && typeof tip.title === "string")
      .map((tip) => ({ id: tip.id, sev: tip.sev, title: tip.title, hush: Object.hasOwn(hush, tip.id) ? hush[tip.id] : undefined })),
    driftCards: driftCards(book, bookRoster, products),
    partners: (book.state.partners || []).filter((value) => code(value, bookRoster)),
    partnerWaiting: (pending || []).filter((entry) => entry && entry.payload && entry.payload.mode === "partner")
      .map((entry) => entry.payload.code),
    /* S5f-5: the refunds the book still owes (no paid day), and the edits of them already waiting, for Salt Admin's refund card (Ask A); nothing here prices */
    openRefunds: ((book && book.customerRefunds) || []).filter((r) => r && !r.paidOn && +r.amount > 0.004 && typeof r.party === "string" && typeof r.since === "string")
      .map((r) => ({ party: r.party, since: r.since, amount: +r.amount, ...(r.rid ? { rid: r.rid } : {}) })),
    /* 20 Nov 2026 (docs/plan-admin-live-owed.html P2): each owner's standing off the live book, by the statement's own rule (the engine's
       accountStanding, pinned to it by test/standing-parity.mjs), so Salt Admin's card says what they owe without waiting on a publish; codes
       and figures only, the bucket read with its owner */
    standing: { today, rows: bookRoster.filter((id) => !POSITION_ENGINE.isBucket(id))
      .map((id) => ({ party: id, ...POSITION_ENGINE.accountStanding(book.sales || [], id, today) })) },
    editWaiting: (pending || []).filter((entry) => entry && entry.payload && entry.payload.mode === "edit")
      .map((entry) => ({ party: entry.payload.party, since: entry.payload.since, amount: +entry.payload.amount })),
    /* 11 Nov 2026, the price band's version 2 (Salt Admin's Market part): the day's move and its words as the snapshot reads them, the points he has set, the sizes a point may name and the market edits waiting under Approve; nothing here prices */
    ...marketCatalog(book, pending),
    /* 13 Nov 2026, the price band's version 3 (Salt Admin's customers): the regulars who are due, late or lapsed and the newest week's new buyers, as the snapshot reads them; nothing here prices */
    ...customersCatalog(book),
    handovers: POSITION_ENGINE.HANDOVER.slice(), streams: ["R2", "R3"],
    correctionFields: POSITION_ENGINE.CORRECTABLE.filter((field) => !DESK_ONLY_FIELDS.includes(field) && !JOIN_ONLY_FIELDS.includes(field) && !RECORD_ONLY_FIELDS.includes(field))
      .map((field) => ({ field, required: POSITION_ENGINE.CORRECT_REQUIRED.includes(field),
        kind: field === "orderCode" ? "text" : POSITION_ENGINE.CORRECT_BOOL.includes(field) ? "boolean"
          : POSITION_ENGINE.CORRECT_DATE.includes(field) ? "date"
            : POSITION_ENGINE.CORRECT_CODE.includes(field) ? "code"
              : field === "product" ? "product" : field === "stream" ? "stream"
                : field === "handover" ? "handover" : "number" })),
    rows: ["sales", "purchases"].flatMap((collection) => (book[collection] || [])
      .filter((row) => row && row.rid && !row.cancelled).map((row) => {
        const sale = collection === "sales";
        const open = POSITION_ENGINE.openable(POSITION_ENGINE.ledgerRow(row, sale ? "S" : "B", "salt"));
        const movedUnits = sale ? POSITION_ENGINE.txEffDeliv(row) : POSITION_ENGINE.poRecvUnits(row);
        const cancelled = { ...row, cancelled: true };
        const after = sale ? POSITION_ENGINE.txStat(cancelled) : POSITION_ENGINE.poStat(cancelled);
        const refund = sale ? POSITION_ENGINE.refundOnCancel([], cancelled) : null;
        return { rid: row.rid, direction: sale ? "SELL" : "BUY", party: row[sale ? "customer" : "supplier"],
          ...(row.defaulted ? { defaulted: true } : {}),
          product: row.product || "salt", date: row.date || null, qty: row.qty, total: row.total,
          cash: sale ? POSITION_ENGINE.txPaid(row) : POSITION_ENGINE.poCash(row),
          movedUnits, open,
          /* 27 Oct 2026: what the sale form shows beside them, so a row on the Ledger opens that form filled in */
          [sale ? "delivery" : "freight"]: +(+(sale ? row.delivery : row.freight) || 0).toFixed(2),
          handover: row.handover || null, ...(sale ? POSITION_ENGINE.attributionOf(row, "customer") : { stream: null, assoc: null, downstream: null }),
          ...(row.trip ? { trip: String(row.trip) } : {}),
          cancellation: open && !row.defaulted && movedUnits <= 0.009
            ? { pay: after.pay, deliv: after.deliv, order: after.order, refundRM: refund ? refund.amount : null } : null };
      })),
    revivable: ["sales", "purchases"].flatMap((collection) => (book[collection] || [])
      .filter((row) => row && row.rid && row.cancelled).map((row) => {
        const sale = collection === "sales";
        return { rid: row.rid, direction: sale ? "SELL" : "BUY", party: row[sale ? "customer" : "supplier"],
          product: row.product || "salt", date: row.date || null, cancelledOn: row.cancelledOn || null, qty: row.qty, total: row.total,
          paid: sale ? POSITION_ENGINE.txPaid(row) : POSITION_ENGINE.poCash(row),
          movedUnits: sale ? POSITION_ENGINE.txEffDeliv(row) : POSITION_ENGINE.poRecvUnits(row) };
      })),
    loans: (book.state.loans || []).filter((row) => row && row.status !== "settled").map((row) => {
      const cash = row.form === "cash";
      const paid = (row.repaid || []).reduce((sum, part) => sum + (+((cash ? part.rm : part.kg)) || 0), 0);
      return { rid: row.rid, party: row.party, date: row.date, product: row.product || "salt",
        form: cash ? "cash" : "salt", value: +(cash ? +row.valueRM : +row.valueKg).toFixed(2) || 0, repaid: +paid.toFixed(2),
        remaining: +Math.max(0, (cash ? +row.valueRM : +row.valueKg) - paid).toFixed(2),
        direction: row.direction };
    })
  };
}


/** The parties the Desk's associateIds names: the bench, R2 owners, referrers, introducers and the R0 reseller, less a standing ban and,
    since 30 Nov 2026 (his answers), anyone stood down by their first written-off sale (the engine's standDown): off the card, the picker,
    an introduction and the offsets offered. */
function associateCodes(book) {
  const state = book.state, ids = new Set(state.associates || []);
  for (const sale of book.sales || []) {
    if (sale && sale.rev === "R2") ids.add(POSITION_ENGINE.ownerCode(sale.customer));
    if (sale && sale.ref) ids.add(sale.ref);
  }
  for (const entry of state.INTRODUCTIONS || []) if (entry && entry.by) ids.add(entry.by);
  if (state.R0_NETWORK && state.R0_NETWORK.reseller) ids.add(state.R0_NETWORK.reseller);
  const banned = ((state.PEOPLE || {}).banned || []).filter((row) => row && !row.lifted).map((row) => row.id);
  return [...ids].filter((id) => typeof id === "string" && !banned.includes(id) && !POSITION_ENGINE.standDown(book.sales, id)).sort();
}

/** Counter Maker A2: what the Desk's autoOffsets would propose, from the mirror alone. A departed holder has no reward account
    (rewardAccount refuses them), so nothing here offsets them. `held` is the three lists the Desk's own `offered` reads, the same
    way: `queued` (a Correction naming the rid), `pending` (a Correction naming the rid or the row's key) and `refused` (any entry
    naming the rid, whatever it was). */
export function makerOffsetOffers(book, held = {}) {
  if (!ready(book)) return { error: "The Desk mirror is being seeded." };
  const pay = (entry) => entry && entry.payload || {};
  const offered = (sale) => (held.queued || []).some((e) => pay(e).mode === "amend" && pay(e).kind === "Correction" && pay(e).rid === sale.rid)
    || (held.pending || []).some((e) => pay(e).kind === "Correction"
      && (pay(e).rid === sale.rid || pay(e).orderKey === POSITION_ENGINE.ovKey(sale)))
    || (held.refused || []).some((e) => pay(e).rid === sale.rid);
  const offers = [];
  for (const code of associateCodes(book)) {
    const reward = POSITION_ENGINE.rewardAccount(book, code);
    if (reward.error || !(reward.held > 0.009)) continue;
    const sale = (book.sales || []).filter((row) => row && row.customer === code && (row.product || "salt") === "salt"
      && POSITION_ENGINE.txAdvance(row) > 0.009)
      .sort((a, b) => !a.date ? (b.date ? 1 : 0) : !b.date ? -1 : a.date < b.date ? -1 : a.date > b.date ? 1 : 0)[0];
    if (!sale || !sale.rid || offered(sale)) continue;
    const { offUnits: units, offRM: rm } = POSITION_ENGINE.offsetFor(sale, reward.held, 1);
    if (units > 0.009) offers.push({ code, rid: sale.rid, saleDate: sale.date || null, units, rm,
      owed: +POSITION_ENGINE.txAdvance(sale).toFixed(2), held: reward.held });
  }
  return { offers };
}

/** Counter Admin's mini ledger: the customer sales orders of every book, read off the mirror by the engine's own rules (txStat, txOwed,
    txPaid, txAdvance, txEffDeliv) and never a status or pricing rule of its own. Open is every txStat order word that begins Open (Open,
    Advance and Deferred), Pending is the word Pending, and the latest are by date then order id, newest first, a row with no date last. */
export function makerLedgerMini(book, recent = 20) {
  if (!ready(book)) return { error: "The Desk mirror is being seeded." };
  const P = POSITION_ENGINE, two = (n) => +(+n || 0).toFixed(2);
  const rows = (book.sales || []).filter((s) => s && s.rid && s.customer).map((s) => {
    const stat = P.txStat(s);
    return { rid: s.rid, date: s.date || null, customer: s.customer, product: s.product || "salt", qty: two(s.qty), total: two(s.total),
      paid: two(P.txPaid(s)), owed: s.cancelled || s.defaulted ? 0 : two(Math.max(0, P.txOwed(s) - P.txPaid(s))), advance: two(P.txAdvance(s)),
      moved: +(+P.txEffDeliv(s) || 0).toFixed(3), stage: stat.order, pay: stat.pay, deliv: stat.deliv };
  });
  const newest = (a, b) => (a.date === b.date ? 0 : !a.date ? 1 : !b.date ? -1 : a.date < b.date ? 1 : -1)
    || b.rid.localeCompare(a.rid, "en", { numeric: true });
  rows.sort(newest);
  return { open: rows.filter((r) => r.stage.startsWith("Open")), pending: rows.filter((r) => r.stage === "Pending"),
    recent: rows.slice(0, recent), orders: rows.length };
}

/** 20 Oct 2026 (canvas V62): Salt Admin's glance, the stock of each book as the desk measured it (STOCK, tools/book.mjs stockSnapshot),
 *  carried as it is and computed by nothing here: five figures a book, each a number or null, the books in the PRICING snapshot's order,
 *  and the desk's day. No lot, supplier or customer travels. 22 Oct 2026: and the light (restockLight, measured with them) when it is one
 *  of the three; a STOCK seeded before it carries none. */
const light = (l) => (l === "green" || l === "yellow" || l === "amber" || l === "red" ? { light: l } : {});
export function makerStock(book) {
  if (!ready(book)) return { error: "The Desk mirror is being seeded." };
  const S = book.state.STOCK;
  if (!object(S) || !object(S.books)) return { error: "The stock is not measured on this mirror yet." };
  const n = (x) => (typeof x === "number" && Number.isFinite(x) ? +x.toFixed(2) : null);
  const order = book.pricing && object(book.pricing.byProduct) ? Object.keys(book.pricing.byProduct) : Object.keys(S.books);
  const books = {};
  for (const p of order) {
    const b = S.books[p];
    if (object(b)) books[p] = { shelf: n(b.shelf), free: n(b.free), commit: n(b.commit), coverDays: n(b.coverDays), transit: n(b.transit), ...light(b.light) };
  }
  return { today: typeof S.today === "string" && /^\d{4}-\d{2}-\d{2}$/.test(S.today) ? S.today : null, books };
}

/** One owner tap on one offer. The figures are the mirror's, never the request's: the body names only the holder, the row and a date. */
export function makerOffset(body, book, held) {
  if (!exact(body, ["at", "code", "rid", "date"]) || !timestamp(body.at) || !date(body.date)
    || typeof body.rid !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(body.rid))
    return { error: "An offset carries only its timestamp, party code, order row and date." };
  if (!ready(book)) return { error: "The Desk mirror is being seeded." };
  if (!realCode(body.code, book.state.roster || []) || POSITION_ENGINE.isBucket(body.code))
    return { error: "Choose an associate on the roster." };
  const offer = (makerOffsetOffers(book, held).offers || []).find((item) => item.code === body.code && item.rid === body.rid);
  if (!offer) return { error: "That offset is not on offer: the reward is spent or held, the order is settled, or it already has a correction waiting." };
  const sale = book.sales.find((row) => row && row.rid === offer.rid);
  return proposed(POSITION_ENGINE.rebateOffsetEntry({ at: body.at, party: body.code, date: body.date, sale,
    units: offer.units, rm: offer.rm, auto: true,
    raw: "Automatic offset: " + body.code + " reward, " + offer.units + " unit, against the " + (sale.date || "undated")
      + " order, RM" + offer.rm + " settled in kind" }), book);
}

const OLD_UNIT = "This Salt Admin page is out of date and sends the old unit for a %. Reload Salt Admin and send it again.";

/** One customer, one product; null clears its held % lift through the same tierset road. */
export function makerTierSet(body, book) {
  if (!object(body) || Object.keys(body).some((key) => !["at", "code", "product", "tier", "unit"].includes(key)))
    return { error: "A % input carries only its timestamp, code, product, % and unit." };
  if (!timestamp(body.at)) return { error: "A % input needs its canonical request timestamp." };
  if (!ready(book)) return { error: "The Desk mirror is being seeded." };
  if (!active(body.product, book)) return { error: "Choose an active product." };
  if (!code(body.code, book.state.roster || []) || POSITION_ENGINE.isBucket(body.code))
    return { error: "Choose a customer on the roster, not a resale account." };
  const snapshot = book.pricing && book.pricing.byProduct && book.pricing.byProduct[body.product];
  const rule = snapshot && snapshot.inputs && snapshot.inputs.policy && snapshot.inputs.policy.tierRule;
  if (!PRICING_ENGINE.pctBook(rule)) return { error: "This book takes no %." };
  if (!driftCustomerCode(body.code)) return { error: "A supplier has no % on the Median Price." };
  if (body.tier !== null && !PRICING_ENGINE.driftOk(body.tier, rule))
    return { error: "Choose a % from " + PRICING_ENGINE.rangeSay(rule).pct + " (" + PRICING_ENGINE.rangeSay(rule).num + "), or clear it." };
  /* 19 Oct 2026: a figure travels with its unit. A Counter Admin page cached from before the % lift still sends 0.3 meaning 30% of the floor; it is refused here, by unit and not by time. */
  if (body.tier !== null && !PRICING_ENGINE.unitOk(rule, body.unit)) return { error: OLD_UNIT };
  return proposed(POSITION_ENGINE.tierSetEntry({
    at: body.at, tiers: { [body.code]: { [body.product]: body.tier } }, unit: body.tier !== null ? PRICING_ENGINE.unitOf(rule) : null
  }), book);
}

/** Make partner, the Desk's partnerMake: a name-free `partner` entry for a customer already on the roster, on a drift book only.
    The raw line is the Desk's word for word; the drafter and the fold are the Desk's own. */
export function makerPartner(body, book, pending = []) {
  if (!object(body) || Object.keys(body).some((key) => !["at", "code"].includes(key)))
    return { error: "A partner input carries only its timestamp and code." };
  if (!timestamp(body.at)) return { error: "A partner input needs its canonical request timestamp." };
  if (!ready(book)) return { error: "The Desk mirror is being seeded." };
  const driftBook = Object.keys(book.state.PRODUCTS || {}).some((product) => {
    if (!active(product, book)) return false;
    const rule = book.pricing && book.pricing.byProduct && book.pricing.byProduct[product]
      && book.pricing.byProduct[product].inputs && book.pricing.byProduct[product].inputs.policy
      && book.pricing.byProduct[product].inputs.policy.tierRule;
    return !!rule && !!rule.drift && !rule.fixed;
  });
  if (!driftBook) return { error: "A partner is made on a book with a Median Price." };
  if (!code(body.code, book.state.roster || []) || POSITION_ENGINE.isBucket(body.code))
    return { error: "Choose a customer on the roster, not a resale account." };
  if ((book.state.partners || []).includes(body.code)) return { error: body.code + " is already a partner." };
  if (pending.some((entry) => entry && entry.at !== body.at && entry.payload && entry.payload.mode === "partner" && entry.payload.code === body.code))
    return { error: body.code + " is already waiting under Approve as a partner.", twin: true };
  const bucket = POSITION_ENGINE.appointBucket("reseller", body.code);
  return proposed(POSITION_ENGINE.partnerEntry({ at: body.at, code: body.code,
    raw: "Make " + body.code + " a partner: pays their partner price, keeps every associate property"
      + ((book.state.associates || []).includes(body.code) ? "" : ", appointed an associate on the R2 stream with " + bucket + " as their resell account") }), book);
}

/** Version 3: the snapshot's habits of the regulars who need a word (lapsed, then late, then due; the larger margin a month first) and the newest week of new buyers. */
function customersCatalog(book) {
  const snap = ((book && book.pricing && book.pricing.byProduct) || {}).salt;
  const hs = snap && snap.habits && typeof snap.habits === "object" ? snap.habits : {}, RANK = { lapsed: 0, late: 1, due: 2 };
  const habits = Object.keys(hs).filter((c) => hs[c] && RANK[hs[c].state] != null)
    .sort((a, b) => RANK[hs[a].state] - RANK[hs[b].state] || (+hs[b].margin30 || 0) - (+hs[a].margin30 || 0) || (a < b ? -1 : 1))
    .map((c) => ({ code: c, state: hs[c].state, since: hs[c].since, gap: hs[c].gap, usual: hs[c].usual, margin30: hs[c].margin30, owes: hs[c].owes }));
  const wk = snap && snap.buyers && Array.isArray(snap.buyers.weeks) ? snap.buyers.weeks[snap.buyers.weeks.length - 1] : null;
  return { habits, buyers: wk ? { count: wk.count, introduced: wk.introduced, back: wk.back, thin: !!snap.buyers.thin } : null };
}

function marketCatalog(book, pending) {
  const snap = ((book && book.pricing && book.pricing.byProduct) || {}).salt, R = snap && snap.inputs && snap.inputs.policy && snap.inputs.policy.tierRule;
  const m = snap && snap.market, doc = ((book && book.state && book.state.MARKET) || {}).salt || {};
  const G = R && PRICING_ENGINE.gridOf(R);
  return {
    /* 13 Nov 2026, version 3: the price test, on the days it runs, so the move is never unseen */
    test: snap && snap.test && typeof snap.test === "object" && +snap.test.q > 0 && Number.isFinite(+snap.test.rm)
      ? { q: +snap.test.q, rm: +snap.test.rm, week: +snap.test.week, weeks: +snap.test.weeks, from: snap.test.from } : null,
    market: m && typeof m === "object" ? { day: m.day, k: m.k, on: m.on !== false, why: typeof m.why === "string" ? m.why : "",
      /* 18 Dec 2026: on a dynamic Median day, its 1 unit and the scale every size takes (engine/snapshot.mjs pricing) */
      ...(m.dynamic && +m.dynamic.one > 0 && +m.dynamic.f > 0 ? { dynamic: { one: +m.dynamic.one, f: +m.dynamic.f } } : {}) } : null,
    marketSizes: G ? PRICING_ENGINE.gridSizes(G).filter((q) => q <= 12.5 + 1e-9 && PRICING_ENGINE.onGrid(q, G)) : [],
    marketPoints: (Array.isArray(doc.anchors) ? doc.anchors : []).filter((a) => a && +a.q > 0 && +a.price > 0)
      .map((a) => ({ q: +a.q, price: +a.price, from: a.from, ...(a.outside && typeof a.outside.why === "string" ? { outside: { side: a.outside.side, why: a.outside.why } } : {}) })),
    marketWaiting: (pending || []).filter((entry) => entry && entry.payload && entry.payload.mode === "edit" && POSITION_ENGINE.MARKET_KINDS.includes(entry.payload.kind))
      .map((entry) => ({ kind: entry.payload.kind, ...(entry.payload.q != null ? { q: +entry.payload.q } : {}), ...(entry.payload.price != null ? { price: +entry.payload.price } : {}) }))
  };
}

/* 11 NOV 2026, THE PRICE BAND'S VERSION 2 (his answer: the switch and the re-anchor on Salt Admin, approved): Off, On or Use this point, drafted
   through the drafter's marketEditRow. A point is a price in steps of RM 5 at a size the book is ordered in; outside the band (the snapshot's
   Floor and Ceiling at the size, the day's move left out) it is refused once with what it means, and stands with his reason (`why`, answer D).
   Nothing is queued twice: a market edit of the same book already waiting is a twin. */
export function makerMarket(body, book, pending = []) {
  const keys = ["at", "kind", "product", "q", "price", "why"];
  if (Object.keys(body).some((key) => !keys.includes(key))) return { error: "A market edit carries only its timestamp, kind, book, and for a point its size, price and reason." };
  if (!timestamp(body.at)) return { error: "A market edit needs its canonical request timestamp." };
  if (!ready(book)) return { error: "The Desk mirror is being seeded." };
  const product = body.product == null ? "salt" : body.product;
  const snap = ((book.pricing || {}).byProduct || {})[product], I = snap && snap.inputs, R = I && I.policy && I.policy.tierRule;
  if (!R || !R.band || !R.market) return { error: "That book has no market move." };
  if (pending.some((entry) => entry && entry.at !== body.at && entry.payload && entry.payload.mode === "edit" && POSITION_ENGINE.MARKET_KINDS.includes(entry.payload.kind) && (entry.payload.product || "salt") === product))
    return { error: "A market change for that book is already waiting under Approve.", twin: true };
  if (body.kind !== "anchor") {
    if (body.q != null || body.price != null || body.why != null) return { error: "A switch carries no size, price or reason." };
    return proposed(POSITION_ENGINE.marketEditEntry({ at: body.at, kind: body.kind, product }), book);
  }
  const q = +body.q, price = +body.price;
  if (!(q > 0) || !PRICING_ENGINE.onGrid(q, PRICING_ENGINE.gridOf(R))) return { error: "Choose a size the book is ordered in." };
  /* 13 Nov 2026 (Fable): a point is set where his Median points are, at 12.5 units or under, as Salt Admin offers; the curve is flat above */
  if (q > 12.5 + 1e-9) return { error: "A Median point is set at 12.5 units or under." };
  if (!(price > 0) || Math.abs(price / 5 - Math.round(price / 5)) > 1e-9) return { error: "A Median point is a price in steps of RM 5." };
  let w;
  /* 18 Dec 2026: a point is his price at scale 1, so the band it is held to leaves the day's scale out, as the drafter does */
  try { const plain = Object.assign({}, I.policy); delete plain.market; delete plain.dynamic; w = PRICING_ENGINE.driftAt(q, PRICING_ENGINE.costStack(I.cost), plain, 0); }
  catch (e) { w = null; }
  if (!w) return { error: "The Median at that size could not be read." };
  const why = typeof body.why === "string" ? body.why.trim() : "";
  if (body.why != null && !(why.length >= 3 && why.length <= 120 && !/[<>]/.test(why))) return { error: "A reason is one line of 3 to 120 characters, with no < or >." };
  const side = price < w.floor - 0.009 ? "under" : price > w.ceiling + 0.009 ? "over" : null;
  if (side && !why) {
    const by = +Math.abs(price - (side === "under" ? w.floor : w.ceiling)).toFixed(2);
    /* 18 Dec 2026 (Opus's L4): on the dynamic Median the Ceiling here is the one at scale 1, so the refusal says so */
    const s1 = I.policy.dynamic ? ", at scale 1" : "";
    return { error: side === "under" ? `RM ${by} under the Floor of RM ${w.floor} at ${q} unit: every stranger would be quoted under cost. Give a reason and it stands, marked on Pricing.`
      : `RM ${by} over the Ceiling of RM ${w.ceiling} at ${q} unit${s1}. Give a reason and it stands, marked on Pricing.`, outside: { side, by, floor: w.floor, ceiling: w.ceiling }, restate: true };
  }
  return proposed(POSITION_ENGINE.marketEditEntry({ at: body.at, kind: "anchor", product, q, price, why: side ? why : null }), book);
}

/* 01 DEC 2026, THE CONTACT LOG (the Vendors plan, Part 3): a note on a party (`partyNote`) or a delivery mark on a lot (`lotMark`), the two new kinds of the `edit` entry; each files one row of `contacts` and nothing else.
   The check is the engine's contactFault, the one the drafter and the fold run too: any cash, units, total, price or rid, a note over 300 characters, a code off the roster or a resale account's, a lot that is not a
   purchase of this party by owner code (p062, sold by CM4-TO-R, is marked from CM4-TO), a quality outside 1 to 5, units short over the lot's, an on time that is not yes or no, a follow-up day that is not a real day. A body
   carries no day of its own (it is the day of its moment) and no twin guard stands: each note is its own row, and the same request is the request claim's to answer once. Whether the words hold a name is the device's
   to say, against the vault (stmt/owner.js, noteVerdict); the Worker has no vault and sees only these words. */
export function makerContact(body, book) {
  if (!timestamp(body.at)) return { error: "A note or a mark needs its canonical request timestamp." };
  if (!ready(book)) return { error: "The Desk mirror is being seeded." };
  const { at, ...fields } = body;
  const fault = POSITION_ENGINE.contactFault(fields, { roster: book.state.roster || [], purchases: Array.isArray(book.purchases) ? book.purchases : null });
  if (fault) return { error: fault };
  return proposed(POSITION_ENGINE.editEntry({ at, ...fields }), book);
}

/* S5f-5 (Ask A): a hand edit of one open refund, for Salt Admin's refund card: marked paid on a day, or removed as stale. The refund is named by party, since and amount (it has no id), drafted through the drafter's own
   `edit` branch, which checks it is the ONE open refund those pick out when the Book's read carries the refunds. Nothing is queued twice: an edit of the same refund already waiting is a twin. */
export function makerEdit(body, book, pending = []) {
  if (object(body) && POSITION_ENGINE.MARKET_KINDS.includes(body.kind)) return makerMarket(body, book, pending);
  if (object(body) && POSITION_ENGINE.CONTACT_KINDS.includes(body.kind)) return makerContact(body, book);
  const keys = ["at", "kind", "party", "since", "amount", "paidOn", "note"];
  if (!object(body) || Object.keys(body).some((key) => !keys.includes(key))) return { error: "A refund edit carries only its timestamp, kind, party, day, amount, the day it was paid and a note." };
  if (!timestamp(body.at)) return { error: "A refund edit needs its canonical request timestamp." };
  if (!["refundPaid", "refundRemove"].includes(body.kind)) return { error: "Choose mark paid or remove." };
  if (!ready(book)) return { error: "The Desk mirror is being seeded." };
  if (!code(body.party, book.state.roster || [])) return { error: "Choose a party on the roster." };
  if (!date(body.since)) return { error: "The refund's day needs a real date in YYYY-MM-DD." };
  if (!(Number.isFinite(+body.amount) && +body.amount > 0)) return { error: "The refund's amount is what the book holds, over nothing." };
  if (body.kind === "refundPaid" && !date(body.paidOn)) return { error: "A refund marked paid needs the day it went back, YYYY-MM-DD." };
  if (body.kind === "refundRemove" && body.paidOn != null) return { error: "A removal carries no paid day." };
  if (body.note != null && (typeof body.note !== "string" || body.note.length > 300)) return { error: "A note is text of 300 characters at most." };
  if (pending.some((entry) => entry && entry.at !== body.at && entry.payload && entry.payload.mode === "edit" && entry.payload.party === body.party && entry.payload.since === body.since && +entry.payload.amount === +body.amount))
    return { error: "That refund already has an edit waiting under Approve.", twin: true };
  return proposed(POSITION_ENGINE.editEntry({ at: body.at, kind: body.kind, party: body.party, since: body.since, amount: +body.amount, paidOn: body.paidOn || null, note: body.note || null }), book);
}

/* A6: the sizes the printed board shows. The Desk's shQueueHouse queues the sizes he unticks as a hide list and no price:
   this is that entry, over the rungs the snapshot carries (sizes now on the board plus those already hidden). A price is
   never an input here, and the entry's own prices stay empty. */
export function houseRungs(book, product) {
  const snap = book.pricing && book.pricing.byProduct && book.pricing.byProduct[product];
  const hidden = book.state.PRICE_SET && book.state.PRICE_SET[product] && book.state.PRICE_SET[product].hide;
  /* the Desk's shSizes travels in the snapshot as `rungs`; a snapshot from before it falls back to the sizes on the board */
  const base = snap && Array.isArray(snap.rungs) ? snap.rungs : snap && Array.isArray(snap.sizes) ? snap.sizes : [];
  const all = [].concat(base, snap && Array.isArray(snap.rungs) || !Array.isArray(hidden) ? [] : hidden)
    .filter((n) => typeof n === "number" && Number.isFinite(n) && n > 0).sort((a, b) => a - b);
  return all.filter((n, i) => !i || n - all[i - 1] > 0.009);
}
export function makerHouseSizes(body, book) {
  if (!exact(body, ["at", "product", "hide"])) return { error: "Printed sizes carry only a timestamp, a book and the sizes to hide; a price is never an input." };
  if (!timestamp(body.at)) return { error: "A board input needs its canonical request timestamp." };
  if (!ready(book)) return { error: "The Desk mirror is being seeded." };
  if (!active(body.product, book)) return { error: "Choose an active book." };
  if (!Array.isArray(body.hide) || body.hide.length > 50 || !body.hide.every((n) => typeof n === "number" && Number.isFinite(n) && n > 0))
    return { error: "Choose the sizes to hide from the board." };
  const rungs = houseRungs(book, body.product), hide = [];
  for (const n of body.hide) {
    const rung = rungs.find((r) => Math.abs(r - n) < 0.009);
    if (rung === undefined) return { error: "A size to hide must be one of this book's board sizes." };
    if (!hide.includes(rung)) hide.push(rung);
  }
  hide.sort((a, b) => a - b);
  if (hide.length >= rungs.length) return { error: "Every size is unticked, so there is no board to make." };
  const say = (n) => Number(n).toLocaleString("en-MY", { maximumFractionDigits: 2 }) + " unit";
  return proposed({ at: body.at, type: "PRICE", party: null, qty: null, total: null, status: "price",
    raw: "Board sizes on " + body.product + ": " + (hide.length ? "hiding " + hide.map(say).join(", ") : "every size printed"),
    payload: { mode: "price", product: body.product, prices: {}, hide, clearing: true } }, book);
}
/* THE HUSHES: one KV key, {tip id: snooze day, or null for dismissed}, read by the Desk on load and written by the Desk
   and by Counter Maker, never a queue entry, a draft or a fold. A past day is dropped on every write. */
export const HUSH_KEY = "hush";
const mytDay = (at) => new Date(Date.parse(at) + 8 * 3600000).toISOString().slice(0, 10);
export async function hushGet(kv) {
  let map = null;
  try { map = await kv.get(HUSH_KEY, "json"); } catch { map = null; }
  return object(map) ? map : {};
}
/** until: a day to snooze to, null to dismiss; clear removes the tip's hush. today is MYT, from the request. */
export async function hushPut(kv, id, until, today, clear = false) {
  const map = await hushGet(kv), next = {};
  for (const [tip, day] of Object.entries(map)) if (day === null || (typeof day === "string" && day > today)) next[tip] = day;
  if (clear) delete next[id]; else next[id] = until;
  await kv.put(HUSH_KEY, JSON.stringify(next));
  return next;
}
/** The one check of a hush, for Maker and for the Desk's own route: a tip id, and a day after today and within a year, or null. */
export function hushFault(id, until, today) {
  if (typeof id !== "string" || !POSITION_ENGINE.TIP_ID.test(id)) return "That is not a tip id.";
  if (until !== null && !date(until)) return "A snooze is a real day, or null to dismiss.";
  if (until !== null && (until <= today || until > new Date(Date.parse(today) + 366 * 86400000).toISOString().slice(0, 10)))
    return "A snooze ends after today and within a year.";
  return null;
}
/** Maker's hush over the snapshot's tips (the Desk's own observations). It moves no figure. */
export function makerHush(body, book) {
  if (!exact(body, ["at", "id", "until"]) || typeof body.id !== "string" || body.until === undefined)
    return { error: "Hushing carries a tip, its request timestamp and a date or null." };
  if (!timestamp(body.at)) return { error: "A hush needs its canonical request timestamp." };
  if (!ready(book)) return { error: "The Desk mirror is being seeded." };
  if (!((book.pricing && book.pricing.obs) || []).some((tip) => tip && tip.id === body.id))
    return { error: "Choose a tip the Desk is showing." };
  const today = mytDay(body.at), fault = hushFault(body.id, body.until, today);
  if (fault) return { error: fault };
  return { id: body.id, until: body.until, today };
}

const safePoint = (value) => value.length >= 2
  && value.slice(0, 2).every((n) => typeof n === "number" && Number.isFinite(n))
  && value[0] >= 0.8 && value[0] <= 7.5 && value[1] >= 99.5 && value[1] <= 120;
/* a point filed is [lat, lng, locality]: never without the locality beside it (the Desk's geoWhere) */
const safeGeo = (value) => Array.isArray(value) && value.length === 3 && safePoint(value)
  && typeof value[2] === "string" && /^[^<>\u0000-\u001f]{1,60}$/.test(value[2].trim());
const exact = (body, fields) => object(body) && !Object.keys(body).some((key) => !fields.includes(key));
const realCode = (value, roster) => code(value, roster);

export function makerLedgerAmendment(body, book, undoCtx = null) {
  if (!ready(book)) return { error: "The Desk mirror is being seeded." };
  if (!exact(body, ["at", "rid", "kind", "date", "cash", "movedUnits", "fields", "undo", "expect"])
    || !timestamp(body.at) || !date(body.date) || typeof body.rid !== "string"
    || !/^[A-Za-z0-9_-]{1,64}$/.test(body.rid)
    || !["Correction", "Fulfilment", "Cancellation", "Payment", "Receipt", "Default"].includes(body.kind))
    return { error: "Choose a ledger row, amendment kind and real date; identity and raw prose are not input fields." };
  const found = findRow(book, body.rid);
  if (found.err) return { error: found.err };
  const row = found.row, sale = found.collection === "sales";
  /* plan 4: an undo is the newest move's, exactly as the History read it, by the ledger's road, and refused while it is blocked */
  if (body.undo !== undefined) {
    if (body.kind !== "Correction" || !Number.isInteger(body.undo) || !object(body.fields)) return { error: "An undo is a Correction naming the move it undoes." };
    const read = makerUndo(book, body.rid, undoCtx || { siteError: true });
    const u = read.undo;
    if (read.error || !u) return { error: read.error || "Nothing on this row can be undone: " + (read.why || "read it again") + "." };
    if (u.i !== body.undo) return { error: "Only the newest move on a row is undone, and that is no longer the move you read. Read it again.", stale: true };
    if (u.blocked) return { error: u.blocked };
    if (u.route !== "ledger") return { error: "A change of a site order's terms is undone on its order card, so the order keeps its row." };
    if (!POSITION_ENGINE.undoSame(u.fields, body.fields)) return { error: "The undo changed since you read it. Read it again.", stale: true };
  }
  /* 16 Oct 2026, his word on CR3-DAM's s263: A CUSTOMER'S AGREED ORDER AND ITS ROW CHANGE TOGETHER. A Correction of the row's units, price or
     delivery reached the book alone and the order kept its old figure, so it is refused here, naming the order, and Counter Admin sends it
     as the order's Amend (restateOrder): the floor, the refund and the customer's page follow, as from the order card */
  const terms = ["qty", "total", "delivery"], fields = object(body.fields) ? Object.keys(body.fields) : [];
  if (sale && body.kind === "Correction" && body.undo === undefined && fields.some((k) => terms.includes(k))) {
    const ctx = undoCtx || {}, order = ctx.order;   /* no context asked for: no site order to name */
    if (ctx.siteError) return { error: "The site's orders could not be read, so a change of units, price or delivery waits until they can be." };
    if (order && (AGREED_ON_SITE.includes(order.status) || order.status === "done")) {
      if (fields.some((k) => !terms.includes(k)))
        return { error: "This row is a customer's order: send its units, price or delivery on their own, so the order changes with the row." };
      const f = body.fields;
      if (f.qty === null || f.total === null) return { error: "A customer's order keeps a size and a price." };
      /* a row on a trip carries the trip's one delivery, never its order's own: that is changed by hand */
      if (row.trip && "delivery" in f) return { error: "This row's delivery is its trip's: change it by hand." };
      return { error: "This row is a customer's order, so its units, price or delivery change on the order and the row together.",
        restate: { order: order.id, qty: f.qty !== undefined ? +f.qty : +order.qty, total: f.total !== undefined ? +f.total : +order.total,
          delivery: f.delivery !== undefined ? +(f.delivery || 0) : +(order.delivery || 0) } };
    }
  }
  /* the drafter's own rule: a cancelled row takes its revival and nothing else, the drafter judging what is paid or moved */
  if (row.cancelled && (body.kind !== "Correction" || !object(body.fields) || !reviving(body.fields)))
    return { error: "A cancelled row takes only its revival: cancelled off and its date cleared." };
  if (row.defaulted && body.kind !== "Correction") return { error: "A defaulted row takes a Correction only." };
  const lotKind = ["Payment", "Receipt", "Default"].includes(body.kind);
  if (lotKind && sale) return { error: "Payment, Receipt and Default are purchase-lot movements." };
  /* 25 Nov 2026 (his answer: a lot's cash paid may be set lower; the review standing in for Fable): A LOWER CASH ON A LOT NAMES THE CASH IT WAS
     MEASURED ON. The Correction sets an absolute figure, so a payment that reached the lot while it waited, or a retry sent after one was approved,
     would be written over. The form's figure is checked on the row now, and the row's own stored figure rides as `expect`, which the drafter, the
     fold's plan and the writer check again (engine/expect.mjs), so any move landing between refuses it */
  const lotDown = !sale && body.kind === "Correction" && body.undo === undefined && object(body.fields)
    && figure(body.fields.cash) && body.fields.cash < POSITION_ENGINE.poCash(row) - 0.004;
  /* 25 Nov 2026 (his answer: a lot's units received stay on Correct a row, since a lot has no Undo there): A LOT'S UNITS RECEIVED NAME THE UNITS THEY
     WERE READ WITH, the same way. The figure is absolute, so a Receipt approved while it waited would be written over and the shelf rolled back by the
     Correction's step. Read as the engine reads it (poRecvUnits: a lot stored with none has received its whole qty unless in transit) */
  const lotRecv = !sale && body.kind === "Correction" && body.undo === undefined && object(body.fields)
    && Object.prototype.hasOwnProperty.call(body.fields, "receivedQty");
  /* the review standing in for Fable: a clear is refused, since the fold's shelf roll follows a figure and a lot with none reads its whole qty (or nothing, in transit) */
  if (lotRecv && body.fields.receivedQty === null)
    return { error: "A lot's units received are set to a figure, 0 included: a lot with none reads as received in full, or nothing in transit." };
  if (lotDown || lotRecv) {
    const e = body.expect, now = POSITION_ENGINE.poCash(row), got = POSITION_ENGINE.poRecvUnits(row);
    const cashSaid = "A lot's cash paid is lowered with Cash paid on Change a row (Other fields, on the order's Change sheet), which sends the cash it was read with.";
    const recvSaid = "A lot's units received are set with the units it was read with. Read the row again.";
    if (!object(e)) return { error: lotDown ? cashSaid : recvSaid };
    if (Object.keys(e).some((k) => !(k === "cash" && lotDown || k === "receivedQty" && lotRecv))) return { error: ONLY_SAID };
    if (lotDown && !figure(e.cash)) return { error: cashSaid };
    if (lotRecv && !figure(e.receivedQty)) return { error: recvSaid };
    if (lotDown && Math.abs(now - e.cash) > 0.004)
      return { error: "The lot's cash moved since it was read (RM " + now.toFixed(2) + ", not RM " + e.cash.toFixed(2) + "). Read the row again.", stale: true };
    if (lotRecv && Math.abs(got - e.receivedQty) > 0.0004)
      return { error: "The lot's units received moved since it was read (" + +(+got).toFixed(4) + " unit, not " + +e.receivedQty.toFixed(4) + "). Send it again to set them from " + +(+got).toFixed(4) + ".",
        stale: true, received: +(+got).toFixed(4) };
  } else if (body.kind === "Fulfilment" && body.expect !== undefined) {
    /* 25 Nov 2026 (the review standing in for Fable, on his answer "Re-read rows"): RECORD'S MOVEMENT NAMES THE ROW IT WAS WORKED OUT ON. Record sends the
       difference from the row as it opened it, so a payment or a receipt folded since, a retry of one kept after a failed send included, would be counted
       twice. Its paid and moved figures as Record read them are checked on the row now, as the catalog reads them, and nothing rides on the draft */
    const e = body.expect, paidNow = sale ? POSITION_ENGINE.txPaid(row) : POSITION_ENGINE.poCash(row);
    const movedNow = sale ? POSITION_ENGINE.txEffDeliv(row) : POSITION_ENGINE.poRecvUnits(row);
    if (!object(e) || Object.keys(e).sort().join() !== "cash,movedUnits" || !figure(e.cash) || !figure(e.movedUnits))
      return { error: "A movement from Change a row names the paid and moved figures it was worked out on." };
    if (Math.abs(paidNow - e.cash) > 0.005 || Math.abs(movedNow - e.movedUnits) > 0.0004)   /* half a cent: the page sends the figure to two places */
      return { error: "This row moved since Change a row read it (paid RM " + (+paidNow).toFixed(2) + " and " + +(+movedNow).toFixed(4) + " unit moved, not RM "
        + e.cash.toFixed(2) + " and " + +e.movedUnits.toFixed(4) + "), so nothing was sent. Open it again.", stale: true };
  } else if (body.expect !== undefined) return { error: ONLY_SAID };
  if (body.kind === "Correction" && body.undo === undefined && object(body.fields)
    && Object.keys(body.fields).some((field) => RECORD_ONLY_FIELDS.includes(field) && !(field === "cash" && lotDown)))
    return { error: "Paid, settled and handed over figures change on the order's Change sheet or Change a row: a payment or a handover adds to them, Undo takes one back, and a lot's cash paid is set lower with Cash paid on Change a row." };
  if (body.kind === "Correction") {
    if (body.cash !== undefined || body.movedUnits !== undefined || !object(body.fields)
      || !Object.keys(body.fields).length || Object.keys(body.fields).length > POSITION_ENGINE.CORRECTABLE.length
      || Object.keys(body.fields).some((field) => !POSITION_ENGINE.CORRECTABLE.includes(field)
        || DESK_ONLY_FIELDS.includes(field) || JOIN_ONLY_FIELDS.includes(field)))
      return { error: "Choose correctable typed fields; notes and settlement prose stay on Desk." };
    for (const [field, value] of Object.entries(body.fields)) {
      if (value == null) continue;
      if (field === "orderCode") {
        if (typeof value !== "string" || !/^[A-Za-z0-9][A-Za-z0-9-]{0,15}$/.test(value))
          return { error: "An order code is up to 16 letters, digits and hyphens." };
        const why = siteWords(value);
        if (why) return { error: "Not sent: " + why + "." };
      }
      if (POSITION_ENGINE.CORRECT_DATE.includes(field) && !date(value))
        return { error: "Correction dates must be real dates." };
      if ((POSITION_ENGINE.CORRECT_NUM_POS.includes(field) || POSITION_ENGINE.CORRECT_NUM_NN.includes(field)) && !figure(value))
        return { error: "Correction figures must be finite, non-negative numbers." };
      if (POSITION_ENGINE.CORRECT_CODE.includes(field) && !code(value, book.state.roster || []))
        return { error: "Choose a roster code; names and places are not correction values." };
      if (field === "product" && !active(value, book))
        return { error: "Choose an active book." };
      if (POSITION_ENGINE.CORRECT_BOOL.includes(field) && typeof value !== "boolean")
        return { error: "Correction flags are true or false." };
      if (field === "stream" && !["R2", "R3"].includes(value)
        || field === "handover" && !POSITION_ENGINE.HANDOVER.includes(value))
        return { error: "Choose a listed stream or handover." };
    }
    const checked = checkCorrection(body.fields, book, row, sale);
    if (checked.errs.length) return { error: checked.errs.join("; ") };
    /* 17 Oct 2026 (Fable's review): NEVER UNDER THE FLOOR, on this road as on an order's Amend (restateTap): a change of a sale's units or price
       is refused under the floor at its size, where one is known; a gift, a rebate and a waived row are priced at nothing by design */
    const f = body.fields;
    /* 04 Dec 2026 (his decision; Fable's reviews): THE ROW IS CHECKED AS IT WILL STAND, ON THE ACCOUNT IT WILL BOOK TO, read off the correction's own
       result (checkCorrection's `after`) by the drafter's rule: an R2 with an associate books to that associate's resale account whoever the end
       buyer is; an R2 cleared books to its buyer, else back to the associate; anything else, an R3 included, to its buyer. It is checked whenever its
       units or price change, against that account's figure: a partner's own account held to his partner price at every size (the drafter's heldFor),
       every other account to the Floor. A change of account alone is checked only where the hold changes with it, the account before or after being a
       partner's own (Fable's review): a row mis-booked between two other accounts, strangers or -R accounts, is put right as it always was */
    const af = checked.after || {};
    const acct = !sale ? null : af.stream === "R2" && af.assoc ? POSITION_ENGINE.bookR2({}, "customer", af.assoc, null).customer
      : row.rev === "R2" && !af.assoc ? af.party || POSITION_ENGINE.ownerCode(row.customer) : af.party || row.customer;
    /* 05 Dec 2026 (his decision): a partner's -R row from the friend day is held to the friend price, read on the row's date as it will stand */
    const onDay = typeof af.date === "string" && af.date ? af.date : (row.date || null);
    const heldOn = (code, qty, day) => !!(heldFor(book, row.product || "salt", qty, code, day) || {}).held;
    const moved = sale && acct !== row.customer && (heldOn(row.customer, +row.qty, row.date || null) || heldOn(acct, f.qty != null ? +f.qty : +row.qty, onDay));
    if (sale && body.undo === undefined && (f.qty != null || f.total != null || moved) && !row.goodwill && !row.rebate && !row.waived) {
      const q = f.qty != null ? +f.qty : +row.qty, t = f.total != null ? +f.total : +row.total;
      const fl = heldFor(book, row.product || "salt", q, acct, onDay);
      if (fl && fl.exact && t < fl.floor - 0.005)
        return { error: "RM " + t.toFixed(2) + " is under " + (heldWords(fl.held) || "the floor") + " of RM " + (+fl.floor).toFixed(2) + " at " + q + " unit, so it cannot be set" };
    }
  } else {
    if (body.fields !== undefined) return { error: "A movement or cancellation carries no row patch." };
    if (!POSITION_ENGINE.openable(POSITION_ENGINE.ledgerRow(row, sale ? "S" : "B", "salt")))
      return { error: "This row is no longer open." };
    if (lotKind) {
      const paid = POSITION_ENGINE.poCash(row), got = POSITION_ENGINE.poRecvUnits(row);
      if (body.kind === "Payment") {
        if (body.movedUnits !== undefined || !figure(body.cash) || !(body.cash > 0.004))
          return { error: "A payment is cash only, and above zero." };
        if (body.cash > (+row.total || 0) - paid + 0.009)
          return { error: "Only RM " + Math.max(0, (+row.total || 0) - paid).toFixed(2) + " is outstanding on this lot." };
      } else if (body.kind === "Receipt") {
        if (body.cash !== undefined || !figure(body.movedUnits) || !(body.movedUnits > 0.004))
          return { error: "A receipt is units only, and above zero." };
        if (body.movedUnits > (+row.qty || 0) - got + 0.009)
          return { error: "Only " + Math.max(0, (+row.qty || 0) - got).toFixed(2) + " unit is still to arrive on this lot." };
      } else if (body.cash !== undefined || body.movedUnits !== undefined || got > 0.009)
        return { error: "A default moves nothing, and a lot that has received units cannot default." };
    } else if (body.kind === "Cancellation") {
      if (body.cash !== undefined || body.movedUnits !== undefined
        || (sale ? POSITION_ENGINE.txEffDeliv(row) : POSITION_ENGINE.poRecvUnits(row)) > 0.009)
        return { error: "A cancellation moves nothing and cannot cancel goods already handed over." };
    } else if (!figure(body.cash) || !figure(body.movedUnits)
      || !(body.cash > 0.004 || body.movedUnits > 0.004))
      return { error: "A fulfilment needs non-negative cash and units, with at least one movement." };
  }
  if (!book.state.OPEN) return { error: "The open-order snapshot is unavailable. Reseed the mirror before amending." };
  if (lotKind) {
    /* the Workbench's own status and line for a lot, read through the engine's poStat */
    const cash = body.cash || 0, units = body.movedUnits || 0;
    const next = POSITION_ENGINE.poStat({ ...row, total: row.total, qty: row.qty, status: undefined, settledRM: 0, settledKg: 0,
      ...(body.kind === "Default" ? { defaulted: true } : {}),
      cash: POSITION_ENGINE.poCash(row) + cash, receivedQty: POSITION_ENGINE.poRecvUnits(row) + units });
    const status = body.kind === "Default" ? "defaulted" : next.pay === "Paid" ? "paid" : next.pay === "Unpaid" ? "unpaid" : "partial";
    const raw = body.kind + " on " + row.rid + " · lot from " + row.supplier + ", RM " + cash + " paid and " + units
      + " unit received on " + body.date + (body.kind === "Default"
        ? " → supplier default; cash already paid becomes a recoverable" : " → " + next.order);
    return proposed(POSITION_ENGINE.ledgerAmendmentEntry({ at: body.at, row, direction: "BUY", party: row.supplier,
      kind: body.kind, date: body.date, cash, movedUnits: units, status, raw }), book);
  }
  const entry = POSITION_ENGINE.ledgerAmendmentEntry({ at: body.at, row, direction: sale ? "SELL" : "BUY",
    kind: body.kind, date: body.date, cash: body.cash, movedUnits: body.movedUnits, fields: body.fields,
    ...(body.undo !== undefined ? { undo: body.undo } : {}) });
  /* the stored figures, as expectFault reads them: the raw cash, and the units received as the engine reads them (engine/expect.mjs recvOf) */
  if (lotDown || lotRecv) entry.payload.expect = { ...(lotDown ? { cash: +(+row.cash || 0).toFixed(2) } : {}),
    ...(lotRecv ? { receivedQty: +(+POSITION_ENGINE.poRecvUnits(row)).toFixed(4) } : {}) };
  return proposed(entry, book);
}

export async function makerAmendmentRoom(db, entry, book, held) {
  const p = entry.payload;
  const found = findRow(book, p.rid);
  if (found.err) return found.err;
  const sale = found.collection === "sales", row = found.row;
  /* 25 Nov 2026 (the review standing in for Fable): A LOT'S UNITS RECEIVED AND A MOVE OF ITS GOODS NEVER WAIT TOGETHER. The Correction's expect refuses it
     behind a Receipt approved first; one approved after it would add its units to a figure that already counts them, the shelf rolled twice. So each is
     held while the other waits, the moves read as an undo's are (`held`) */
  if (!sale && Array.isArray(held)) {
    const sets = (e) => e.payload.kind === "Correction" && e.payload.undo == null && !!e.payload.fields && typeof e.payload.fields === "object"
      && Object.prototype.hasOwnProperty.call(e.payload.fields, "receivedQty");
    const moves = (e) => ["Receipt", "Fulfilment"].includes(e.payload.kind) && +e.payload.kg > 0.0004;
    const others = held.filter((e) => e && e.at !== entry.at && e.payload && e.payload.mode === "amend" && e.payload.direction === "BUY"
      && (e.payload.rid ? e.payload.rid === row.rid : e.payload.orderKey === POSITION_ENGINE.ovKey(row)));
    if (sets(entry) && others.some(moves)) return "Goods are already on their way to this lot. Decide that receipt under Approve before setting its units received.";
    if (moves(entry) && others.some(sets)) return "A change of this lot's units received waits under Approve. Decide it first, and discard this one if that change already counts these goods.";
  }
  const after = p.kind === "Correction" ? { ...row, ...p.fields } : row;
  const paid = (value) => sale ? POSITION_ENGINE.txPaid(value) : POSITION_ENGINE.poCash(value);
  const cash = p.kind === "Fulfilment" || p.kind === "Payment" ? +p.cash || 0
    : p.kind === "Correction" ? Math.max(0, paid(after) - paid(row)) : 0;
  /* 25 Nov 2026 (his answer: a lot's cash paid may be set lower): a Correction that lowers what a row holds paid is held while money is on its way to it, as an undo is */
  const lowers = p.kind === "Correction" && p.undo == null && paid(after) < paid(row) - 0.004;
  const stops = p.kind === "Cancellation" || p.kind === "Default" || p.undo != null || lowers;
  if (!(cash > 0.004) && !stops) return "";
  const room = await rowRoom(db, sale ? "SELL" : "BUY");
  if (!room.version || room.version !== book.version) return "The mirror changed or could not be read. Read the row again.";
  const reading = room(POSITION_ENGINE.ovKey(row), entry);
  if (!reading) return "The row's remaining money could not be confirmed.";
  if (stops && reading.on > 0.004)
    return "Money is already on its way to this row. Decide it before " + (p.undo != null ? "undoing a move." : p.kind === "Default" ? "defaulting it."
      : lowers ? "lowering what it holds paid." : "cancelling.");
  const changedTotal = p.kind === "Correction" && p.fields.total != null ? p.fields.total - (+row.total || 0) : 0;
  const changedDelivery = sale && p.kind === "Correction" && p.fields.delivery != null
    ? p.fields.delivery - (+row.delivery || 0) : 0;
  /* 27 Oct 2026, his word: a sale's payment past what it owes is the refund the fold raises, so it passes while no money and no other move (an undo,
     a correction) waits on the row, which would change what it owes before this folds; with the moves not read (`held` absent) it is held as before */
  if (sale && p.kind === "Fulfilment" && !(reading.on > 0.004) && Array.isArray(held) && reading.owes > 0.004 && !row.unpriced && !row.goodwill
    && !heldMoves(row, held).some((e) => e.at !== entry.at)) return "";
  return cash > Math.max(0, reading.left + changedTotal + changedDelivery) + 0.004
    ? "This row can still take RM " + reading.left.toFixed(2) + "; money already on its way is reserved."
    : "";
}

export function makerLedgerInput(operation, body, book, pending = []) {
  if (!ready(book)) return { error: "The Desk mirror is being seeded." };
  const roster = book.state.roster || [];
  if (!timestamp(body && body.at)) return { error: "The input needs its canonical request timestamp." };
  let entry;
  if (operation === "loan") {
    if (!exact(body, ["at", "form", "direction", "product", "code", "date", "amount", "second"]))
      return { error: "A loan carries only its timestamp, form, direction, product, code, date, amount and booked-twin confirmation." };
    if (!date(body.date) || !realCode(body.code, roster) || !["in", "out"].includes(body.direction)
      || !["cash", "salt"].includes(body.form) || !figure(body.amount) || !(body.amount > 0))
      return { error: "Choose a roster party, direction, real date and positive amount." };
    if (body.form === "salt" && !active(body.product, book)) return { error: "Choose an active book for an in-kind loan." };
    if (body.form === "cash" && body.product != null) return { error: "A cash loan has no book." };
    /* a loan already on the book with this party, direction, book, amount and date is asked about, as a booked trade is */
    const twin = (book.state.loans || []).find((row) => row && row.party === body.code && row.direction === body.direction
      && row.date === body.date && (body.form === "cash" ? Math.abs((+row.valueRM || 0) - body.amount) < 0.005
        : Math.abs((+row.valueKg || 0) - body.amount) < 0.005 && (row.product || "salt") === (body.product || "salt")));
    const second = twin ? twin.rid || true : null;
    if (twin && body.second !== second)
      return { error: "A loan with this party, book, amount and date is already booked. Confirm a separate loan.", twin: { second } };
    if (!twin && body.second != null) return { error: "The booked twin has changed. Read the loan again." };
    entry = POSITION_ENGINE.loanEntry({ at: body.at, product: body.product || "salt", direction: body.direction,
      party: body.code, date: body.date, form: body.form, amount: body.amount });
  } else if (operation === "repay") {
    if (!exact(body, ["at", "loan", "date", "amount"]))
      return { error: "A repayment carries only its timestamp, loan id, date and amount." };
    const loan = (book.state.loans || []).find((row) => row && row.rid === body.loan);
    if (!loan || !date(body.date) || !figure(body.amount) || !(body.amount > 0))
      return { error: "Choose an open loan, real date and positive amount." };
    const cash = loan.form === "cash", paid = (loan.repaid || []).reduce((sum, row) => sum + (+((cash ? row.rm : row.kg)) || 0), 0);
    const owed = +((cash ? +loan.valueRM : +loan.valueKg) - paid).toFixed(2);
    if (loan.status === "settled" || body.amount > owed + 0.005)
      return { error: "That loan is settled or the amount exceeds what remains owing." };
    entry = POSITION_ENGINE.repaymentEntry({ at: body.at, loan, party: loan.party, date: body.date,
      form: cash ? "cash" : "salt", product: loan.product || "salt", amount: body.amount });
  } else if (operation === "gift") {
    if (!exact(body, ["at", "product", "code", "date", "qty", "movedUnits", "handover", "second"]))
      return { error: "A gift carries only its timestamp, book, code, date, units, handover and booked-twin confirmation." };
    if (!active(body.product, book) || !realCode(body.code, roster) || !date(body.date)
      || !figure(body.qty) || !(body.qty > 0)
      || (body.movedUnits !== undefined && (!figure(body.movedUnits) || body.movedUnits > body.qty))
      || (body.handover != null && !POSITION_ENGINE.HANDOVER.includes(body.handover)))
      return { error: "Choose a valid book, roster party, date, amount and handover." };
    if (!(costFor(book, body.product).cost > 0)) return { error: "This book has no inventory cost yet." };
    entry = POSITION_ENGINE.giftEntry({ at: body.at, product: body.product, party: body.code,
      date: body.date, qty: body.qty, movedUnits: body.movedUnits, handover: body.handover });
    /* a gift already on the book as the fold reads it (party, book, date, units and cost) is asked about, as a booked trade is.
       The one he confirms carries `second`, which is what the fold's replay guard looks for. */
    const made = proposed(entry, book);
    if (made.error) return made;
    const row = made.draft.row;
    const twin = (book.sales || []).find((sale) => sale && sale.customer === row.customer
      && (sale.product || "salt") === (row.product || "salt") && (sale.date || null) === (row.date || null)
      && +sale.total === +row.total && +sale.qty === +row.qty);
    const second = twin ? twin.rid || true : null;
    if (twin && body.second !== second)
      return { error: "A gift with this party, book, units and date is already booked. Confirm a separate gift.", twin: { second } };
    if (!twin && body.second != null) return { error: "The booked twin has changed. Read the gift again." };
    if (twin) entry.payload.second = second;
    return made;
  } else if (operation === "redeem") {
    if (!exact(body, ["at", "code", "date"]) || !realCode(body.code, roster) || POSITION_ENGINE.isBucket(body.code)
      || !date(body.date)) return { error: "A redemption carries only its timestamp, party code and date." };
    const state = rewardFree(book, body.code, "salt", pending.filter((entry) => entry.at !== body.at));
    if (state.error) return state;
    if (state.redeemable === false) return { error: "A customer's reward is not redeemed: only an associate's is." };
    const free = state.associate ? state.free : state.free >= 1 - 1e-9 ? 1 : 0;
    if (!(free > 0.009)) return { error: state.held >= 1 - 1e-9
      ? "The reward is already spent or reserved by another input awaiting its fold."
      : "There is no whole reward unit available to redeem." };
    const advances = (book.sales || []).filter((sale) => sale && sale.customer === body.code
      && (sale.product || "salt") === "salt" && POSITION_ENGINE.txAdvance(sale) > 0.009)
      .sort((a, b) => !a.date ? (b.date ? 1 : 0) : !b.date ? -1 : a.date.localeCompare(b.date));
    if (advances.length) {
      const sale = advances[0], { offUnits: units, offRM: rm } = POSITION_ENGINE.offsetFor(sale, free, free);
      if (!(units > 0.009) || !(rm > 0.009)) return { error: "The available reward cannot offset this order." };
      entry = POSITION_ENGINE.rebateOffsetEntry({ at: body.at, party: body.code, date: body.date, sale, units, rm });
    } else {
      entry = POSITION_ENGINE.redeemEntry({ at: body.at, product: "salt", party: body.code, date: body.date,
        qty: free, earned: state.earned, applied: state.applied, balance: state.held });
    }
  } else if (operation === "add-id") {
    if (!exact(body, ["at", "code", "kind", "parent", "geo", "tiers", "unit", "vault", "addrVault", "introducer"])
      || !/^[A-Z]{1,3}[0-9]{0,2}[A-Z0-9-]*$/.test(body.code) || !["customer", "supplier", "reseller", "referral", "downstream", "bucket"].includes(body.kind))
      return { error: "An ID entry carries only codes, role, point, starting % and the encrypted vault envelope." };
    if (body.kind === "bucket") {
      if (!realCode(body.parent, roster) || body.vault !== null || body.geo != null || body.tiers != null)
        return { error: "A resale account has a parent code and no name vault." };
    } else if (!isSealedEnvelope(body.vault)) return { error: "File the encrypted vault on this device before adding the ID." };
    if (body.addrVault !== undefined && (!isSealedEnvelope(body.addrVault) || body.kind === "bucket"))
      return { error: "A filed address needs an encrypted envelope for a named party." };
    if (roster.includes(body.code)) return { error: "That code is already on the roster." };
    if (body.parent != null && !realCode(body.parent, roster)) return { error: "Choose a parent already on the roster." };
    /* R3 (plan version 6): a customer brought in by an associate's join link names them, so their first week counts toward that associate's step */
    if (body.introducer != null && (body.kind !== "customer" || typeof body.introducer !== "string" || !realCode(body.introducer, roster)
      || POSITION_ENGINE.isBucket(body.introducer) || !associateCodes(book).includes(body.introducer) || !((book.state.REWARD_OPEN || {})[body.introducer])))
      return { error: "Only a customer is brought in, and only by an associate on the roster." };
    if (body.geo != null && !safeGeo(body.geo)) return { error: "The map point is outside Malaysia or has invalid locality text." };
    const tiers = body.tiers == null ? null : body.tiers;
    if (tiers != null) {
      if (!["customer", "reseller", "referral"].includes(body.kind))
        return { error: "Only a customer, reseller or referral holds a starting %." };
      if (!object(tiers) || !Object.keys(tiers).length) return { error: "A starting % must name an active book with a Median Price." };
      if (body.unit !== "pct" && body.unit !== "band") return { error: OLD_UNIT };
      for (const [product, tier] of Object.entries(tiers)) {
        const snapshot = book.pricing?.byProduct?.[product], rule = snapshot?.inputs?.policy?.tierRule;
        if (active(product, book) && PRICING_ENGINE.pctBook(rule) && !PRICING_ENGINE.unitOk(rule, body.unit)) return { error: OLD_UNIT };
        if (active(product, book) && PRICING_ENGINE.pctBook(rule) && !PRICING_ENGINE.driftOk(tier, rule))
          return { error: "A starting % is a number from " + PRICING_ENGINE.rangeSay(rule).num + " (" + PRICING_ENGINE.rangeSay(rule).pct + ")." };
        if (!active(product, book) || !PRICING_ENGINE.pctBook(rule))
          return { error: "A starting % must name an active book that takes a %." };
      }
    }
    entry = POSITION_ENGINE.addIdEntry({ at: body.at, code: body.code, kind: body.kind,
      parent: body.parent || null, rev: body.kind === "reseller" ? "R2" : body.kind === "referral" ? "R3" : null,
      geo: body.geo || null, tiers, unit: tiers != null ? body.unit : null, introducer: body.introducer || null });
  } else if (operation === "amend-id") {
    if (!exact(body, ["at", "from", "to", "geo", "vault", "addrVault"])
      || !realCode(body.from, roster) || POSITION_ENGINE.isBucket(body.from)
      || !/^[A-Z]{1,3}[0-9]{0,2}[A-Z0-9-]*$/.test(body.to)
      || body.to[0] !== body.from[0] || (body.to !== body.from && roster.includes(body.to))
      || !isSealedEnvelope(body.vault) || (body.addrVault !== undefined && !isSealedEnvelope(body.addrVault))
      || (body.geo != null && !safeGeo(body.geo)))
      return { error: "Amend ID needs its existing code, a free matching code, a point and the encrypted vault envelope." };
    if (body.to === body.from) {
      const current = (book.state.PLACED || {})[body.from];
      if (!body.geo || JSON.stringify(current) === JSON.stringify(body.geo))
        return { vaultOnly: true, vault: body.vault };
      entry = POSITION_ENGINE.placeEntry({ at: body.at, party: body.from, places: { [body.from]: body.geo } });
    } else entry = POSITION_ENGINE.renameEntry({ at: body.at, from: body.from, to: body.to, geo: body.geo || null });
  } else if (operation === "place") {
    if (!exact(body, ["at", "places", "addrVault"]) || !object(body.places) || !Object.keys(body.places).length
      || Object.keys(body.places).length > 100)
      return { error: "A placement carries a timestamp and a bounded map of code to point." };
    if (body.addrVault !== undefined && !isSealedEnvelope(body.addrVault))
      return { error: "File a new address only as the encrypted places envelope." };
    for (const [party, point] of Object.entries(body.places))
      if (!realCode(party, roster) || POSITION_ENGINE.isBucket(party) || !safeGeo(point))
        return { error: "Each map point must belong to a roster party and remain inside Malaysia." };
    entry = POSITION_ENGINE.placeEntry({ at: body.at, places: body.places });
  } else {
    return { error: "That input operation is not available." };
  }
  return proposed(entry, book);
}

function isSealedEnvelope(value) {
  return object(value) && Object.keys(value).sort().join(",") === "ct,iv,salt,v" && value.v === 1
    && ["salt", "iv", "ct"].every((key) => typeof value[key] === "string"
      && /^[A-Za-z0-9+/]+={0,2}$/.test(value[key]) && value[key].length > 0);
}

/** Wave 1, item 1 (18 Dec 2026, his pick of 17 Dec 2026): TURNED-AWAY DEMAND for Salt Admin, read and never written. `rows` are the site's cut
 *  (src/orders.js listTurned), the book's lostDemand rows typed by hand join them once, and `short` is said only for a day whose shelf the
 *  mirror knows (today's STOCK); an older day's is not kept here, so it is never guessed. */
export function makerTurned(book, rows, today, days = 30) {
  if (!ready(book)) return { error: "The Desk mirror is being seeded." };
  const t = Date.parse(String(today || "") + "T00:00:00Z");
  if (!Number.isFinite(t)) return { error: "Name the day." };
  const since = new Date(t - (Math.max(1, days) - 1) * 86400000).toISOString().slice(0, 10);
  const S = book.state && book.state.STOCK, books = object(S) && object(S.books) ? S.books : {};
  const shelfOn = (day, p) => (day === today && object(books[p]) && Number.isFinite(books[p].shelf) ? books[p].shelf : null);
  const r = MEASURE_ENGINE.turnedAway(rows, Array.isArray(book.lostDemand) ? book.lostDemand : [], { since, until: today, shelfOn });
  return { since, until: today, days, ...r };
}

/* 18 DEC 2026 (Wave 1, item 4, his pick of 17 Dec 2026): THE WEEK. His weekly target is a gross margin in RM (his default Q2), one figure a
   book and one for all, kept in the Desk queue's KV under `targets` as `/hush` keeps its map: it books nothing, so nothing approves it. */
const TARGETS_KEY = "targets";
export async function targetsGet(kv) {
  let v = null;
  try { v = await kv.get(TARGETS_KEY, "json"); } catch { v = null; }
  const books = object(v) && object(v.books) ? v.books : {};
  return { v: 1, at: object(v) && typeof v.at === "string" ? v.at : null, books, all: object(v) && object(v.all) ? v.all : null };
}
/** The one check of a target figure: RM from 0 to 1,000,000 to the sen, or null to clear. */
export function targetFault(value) {
  if (value === null) return "";
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 1_000_000) return "A target is RM from 0 to 1,000,000, or null to clear it.";
  if (Math.abs(value * 100 - Math.round(value * 100)) > 1e-6) return "A target is kept to the sen.";
  return "";
}
/** Salt Admin's Target: {at, book, marginRM}; book is a book's id or "all". */
export function makerTargets(body, book) {
  if (!exact(body, ["at", "book", "marginRM"]) || body.marginRM === undefined || typeof body.book !== "string")
    return { error: "A target carries its book, its figure or null, and its request timestamp." };
  if (!timestamp(body.at)) return { error: "A target needs its canonical request timestamp." };
  if (!ready(book)) return { error: "The Desk mirror is being seeded." };
  const books = Array.isArray(book.state.PROD_ORDER) ? book.state.PROD_ORDER : [];
  if (body.book !== "all" && !books.includes(body.book)) return { error: "Choose one of the books, or all." };
  const fault = targetFault(body.marginRM);
  if (fault) return { error: fault };
  return { book: body.book, marginRM: body.marginRM, at: body.at };
}
export async function targetsPut(kv, which, marginRM, at) {
  const t = await targetsGet(kv), books = Object.assign({}, t.books);
  let all = t.all;
  if (which === "all") all = marginRM === null ? null : { marginRM };
  else if (marginRM === null) delete books[which]; else books[which] = { marginRM };
  const next = { v: 1, at, books, all };
  await kv.put(TARGETS_KEY, JSON.stringify(next));
  return next;
}
/** The week's reading for Salt Admin: the last eight weeks, each book and all, against his targets. */
export function makerWeek(book, rows, targets, today, weeks = 8) {
  if (!ready(book)) return { error: "The Desk mirror is being seeded." };
  if (!date(today)) return { error: "Name the day." };
  const S = book.state && book.state.STOCK, stock = object(S) && object(S.books) ? S.books : {};
  const cover = {};
  /* the cover the Desk measured today; a measure of another day is not this week's */
  if (object(S) && S.today === today) for (const [p, v] of Object.entries(stock)) if (object(v) && Number.isFinite(v.coverDays)) cover[p] = v.coverDays;
  const since = new Date(Date.parse(MEASURE_ENGINE.weekOf(today) + "T00:00:00Z") - (weeks - 1) * 7 * 86400000).toISOString().slice(0, 10);
  const turned = MEASURE_ENGINE.turnedAway(rows, Array.isArray(book.lostDemand) ? book.lostDemand : [], { since, until: today }).rows;
  const whole = Object.assign({}, book, { PROD_ORDER: Array.isArray(book.state.PROD_ORDER) ? book.state.PROD_ORDER : [] });
  const r = MEASURE_ENGINE.weekScore(whole, { turned, cover, targets }, today, { weeks });
  /* Wave 1, item 5: each book's forecast scored against the units then ordered (the weeks the day's export kept, the rest rebuilt and said so),
     and what the Desk forecasts for the next seven days where it was measured today */
  const F = book.state.FORECAST, log = object(book.state.FORECAST_LOG) && Array.isArray(book.state.FORECAST_LOG.weeks) ? book.state.FORECAST_LOG.weeks : [];
  const scored = MEASURE_ENGINE.forecastScore(log, book.sales || [], today, { books: whole.PROD_ORDER, weeks });
  const forecast = {};
  for (const p of whole.PROD_ORDER) {
    const now = object(F) && F.today === today && object(F.books) && object(F.books[p]) && Number.isFinite(+F.books[p].use7) ? +F.books[p].use7 : null;
    forecast[p] = { next7: now, ...(scored.books[p] || { rows: [], n: 0, last: null, mape: null, bias: null }) };
  }
  return { ...r, targets: object(targets) ? targets : null, forecast };
}
