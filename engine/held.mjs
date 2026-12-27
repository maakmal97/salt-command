/* engine/held.mjs: WHAT A FIGURE IS HELD TO, AND THE BOOK AS A PENDING ROW WILL LEAVE IT.
 *
 * Kept here, not in src/drafter.js, so that nothing under engine/ imports from outside it (test/engine-r2a.mjs):
 * the Floor at a size (floorFor), the price band (bandFor), the least a card may be (leastFor), what a figure typed for an account is
 * held to (heldFor, partnerResale) and a later stage's book (withPending). src/drafter.js re-exports each under its old name, so every
 * caller in src/ and test/ reads the one copy here.
 *
 * PURE. No env, KV, D1, fetch or store: the book and the pricing snapshot it carries come in as arguments, and nothing handed in is
 * changed. The one read of the present (heldFor's day when none is named) goes through POSITION_ENGINE.now(). It is NOT in
 * tools/engine.mjs's list, so the master's ENGINE block does not carry it. */
import PRICING_ENGINE from "./pricing.mjs";
import POSITION_ENGINE from "./position.mjs";
import { twin } from "./wasm.mjs";

const isNum = (v) => typeof v === "number" && Number.isFinite(v);

/* ---- what the desk would refuse ---------------------------------------------------- */
export function floorFor(book, product, qty) {
  const snap = book.pricing && book.pricing.byProduct && book.pricing.byProduct[product || "salt"];
  if (!snap || !snap.floors) return null;
  /* WHAT THE FLOOR CHARGES FOR HIS TIME, READ OFF THE POLICY AND NEVER TYPED HERE. The
     flag has to say what the floor is made of now that the markup leg is gone, and the one
     figure in it that is a stated policy rather than a cost is timePerOrder. Computed on both
     roads, since a snapshot without inputs still carries carded floors that mean the same
     thing. Null on an older snapshot, and the flag then leaves the clause out rather than
     guessing at 25. */
  const time = snap.inputs && snap.inputs.policy && isNum(snap.inputs.policy.timePerOrder)
    ? +snap.inputs.policy.timePerOrder : null;
  /* THE ENGINE ANSWERS THE EXACT SIZE when the snapshot carries its inputs.
     It is the same module the desk runs, fed the same inputs, so the figure is the
     desk's figure at that size and not an interpolation of it. A snapshot without
     inputs takes the carded-size road below. */
  if (snap.inputs && snap.inputs.cost && snap.inputs.policy && isNum(qty) && qty > 0) {
    try {
      const C = PRICING_ENGINE.costStack(snap.inputs.cost);
      const x = PRICING_ENGINE.floorTotal(qty, C, snap.inputs.policy);
      /* the Floor is the cost rounded up to the next 5, so what the order costs is its own figure (costTotal), never the Floor */
      const cost = PRICING_ENGINE.costTotal(qty, C, snap.inputs.policy);
      /* `nrs`, the non-revenue share the Floor carries over COGS where the stack has one (salt), so a flag can say what the Floor is made of */
      /* `newest`, the units a blended cost was read over (the stack's latest carries lots only then) */
      if (isNum(x)) return { floor: +x.toFixed(2), cost: isNum(cost) ? +cost.toFixed(2) : null, at: qty, exact: true, time, nrs: isNum(C.nrs) && C.nrs > 0 ? C.nrs : null,
        /* what it adds to COGS, in words (the engine's floorAdds: the shrink, fixed or measured, and money on credit) */
        adds: PRICING_ENGINE.floorAdds(C) || null,
        /* what the Floor is struck on where it is not COGS (the engine's floorOn), else null; `priced`, the Floor a price is held over (the engine's priceFloor) */
        priced: +PRICING_ENGINE.priceFloor(qty, C, snap.inputs.policy).toFixed(2),
        on: C.floorCost ? PRICING_ENGINE.floorOn(C) : null,
        newest: C.latest && Array.isArray(C.latest.lots) && isNum(C.latest.units) ? +C.latest.units : null };
    } catch (e) { /* fall through to the carded sizes */ }
  }
  /* the carded sizes are what the snapshot holds; an odd size takes the nearest carded one
     BELOW it, because rounding up would report a floor the desk never quoted. One floor per
     size; a snapshot carrying a collected/delivered pair is read by its
     collected figure, which is what the floor is. */
  const one = (f) => f && (isNum(f.floor) ? f.floor : (isNum(f.collected) ? f.collected : null));
  const sizes = Object.keys(snap.floors).map(Number).filter((n) => Number.isFinite(n)).sort((a, b) => a - b);
  if (!sizes.length) return null;
  const exact = one(snap.floors[String(qty)]);
  if (exact != null) return { floor: exact, at: qty, exact: true, time };
  let pick = sizes[0];
  for (const s of sizes) if (s <= qty) pick = s;
  const f = one(snap.floors[String(pick)]);
  return f != null ? { floor: f, at: pick, exact: false, time } : null;
}

/* THE PRICE BAND AT A SIZE, on a book whose rule carries one (salt): the Ceiling the walk strikes there, the curve on the
   supplier's price down to 5 and never under the Floor (the engine's driftAt, read and never worked out here). Null on a book with no band, on
   a snapshot without its inputs and at a size the engine does not answer, so every road of such a book reads as it always did.
   `code`, the account a figure is typed for. A customer on one of his tiers is held their price while the band moves with the day, so on a
   soft day their own price may stand over that day's Ceiling, and on a high day under its -100% post: for them the Ceiling is never under their price, nor
   `low` over it, so an order at the price he set them is neither asked about as over the band nor refused as under it. His -R account reads its owner's. */
export function bandFor(book, product, qty, code) {
  const snap = book.pricing && book.pricing.byProduct && book.pricing.byProduct[product || "salt"];
  const I = snap && snap.inputs, P = I && I.policy;
  if (!P || !P.tierRule || !P.tierRule.band || !I.cost || !(isNum(qty) && qty > 0)) return null;
  const who = typeof code === "string" ? POSITION_ENGINE.ownerCode(code) : null;
  try {
    const w = PRICING_ENGINE.driftAt(qty, PRICING_ENGINE.costStack(I.cost), P, 0);
    /* and the -100% post where the rule has his three curves (the low curve, which may sit under the Floor) */
    const own = who && !!snap.lift && PRICING_ENGINE.tierAt(P.tierRule, snap.lift[who]) ? PRICING_ENGINE.cardAt(book.pricing, who, product || "salt", qty).card : null;
    return w && isNum(w.ceiling) && w.ceiling > 0 ? Object.assign({ ceiling: +Math.max(w.ceiling, isNum(own) ? own : 0).toFixed(2) }, isNum(w.low) ? { low: +Math.min(w.low, isNum(own) ? own : w.low).toFixed(2) } : {}) : null;
  } catch (e) { return null; }
}

/* WHAT A PRICE THE APP ITSELF QUOTED, OR A SALE ALREADY MADE AND PUT RIGHT, IS HELD TO: the figure heldFor answers with, except where the
   Floor stands on the unsold lots, whose cost no price reads: there it is the Floor without them (`priced`). A figure he types today is asked under
   the Floor itself. */
export let quotedFloor = (fl) => fl && !fl.held && isNum(fl.priced) ? fl.priced : fl ? fl.floor : null;

/* the least a customer's own card may be at a size, the lower of the Floor and the band's -100% post: on salt's
   three curves a deep discount sits under the Floor, while under about 5 units the low curve sits over it, and a partner's card is his own schedule, never under COGS. `code` is the account, whose tier's price is never over it (bandFor) */
export function leastFor(book, product, qty, code) {
  const fl = floorFor(book, product, qty), b = bandFor(book, product, qty, code);
  if (!fl) return null;
  return b && isNum(b.low) ? Math.min(b.low, fl.floor) : fl.floor;
}

/* WHAT A FIGURE TYPED FOR THIS ACCOUNT IS HELD TO AT A SIZE. floorFor's answer, the Floor, except a partner's own
   account, held to his card at EVERY size, over the Floor as well as under it (Fable's review: a figure under his own price is asked, in his
   words): his price is his schedule, never under COGS (the engine's partnerTotal, read off the snapshot as his card through cardAt, which off the
   board and past its last size quotes his schedule as it stands, flat beyond it), so the hold never falls under cost. `floor` is the figure held
   to, marked `held: "partner"`, and `trueFloor` the Floor itself. His -R account keeps the Floor (a resale is to an end buyer), and so does
   everyone else; so does he where the pricing snapshot, which trails the book, does not name him a partner too, or his card cannot be read.
   HIS DECISION: A PARTNER'S ORDER FOR A FRIEND IS AT THE MIDDLE PRICE. His -R account, on a row dated from the scheme's friend day
   (POSITION_ENGINE.friendDay; `day` the row's date, today in Kuala Lumpur when none is given, and null for a row with no date, an old row, which
   keeps the Floor as friendRow reads it), is held to the middle price at its size (the pricing engine's
   friendAt: the Median Price on salt, a stated board's own price), never under the Floor, marked `held: "friend"`, `trueFloor` the Floor itself;
   a partner is one the book or the snapshot names (partnerResale, the higher side). Before the day, with no day named, or where the price cannot be
   read, his -R keeps the Floor. */
/* today in Kuala Lumpur off the engine's one clock (POSITION_ENGINE.now), the wall clock unless a test fixes it */
export let klToday = () => new Date(POSITION_ENGINE.now() + 8 * 36e5).toISOString().slice(0, 10);
export function heldFor(book, product, qty, code, day) {
  const fl = floorFor(book, product, qty);
  if (!fl || typeof code !== "string") return fl;
  const owner = POSITION_ENGINE.ownerCode(code);
  if (POSITION_ENGINE.isBucket(code)) {
    const fd = POSITION_ENGINE.friendDay(book && book.state), on = day === undefined ? klToday() : day;
    if (!fd || typeof on !== "string" || !on || on < fd || !partnerResale(book, product, code)) return fl;
    const mid = PRICING_ENGINE.friendAt(book.pricing, product || "salt", qty);
    return isNum(mid) && mid > 0 ? Object.assign({}, fl, { floor: +Math.max(mid, isNum(fl.priced) ? fl.priced : fl.floor).toFixed(2), held: "friend", trueFloor: fl.floor }) : fl;
  }
  if (!((book.state && book.state.partners) || []).includes(owner)) return fl;
  const snap = book.pricing && book.pricing.byProduct && book.pricing.byProduct[product || "salt"];
  if (!((snap && snap.partners) || []).includes(owner)) return fl;
  const card = PRICING_ENGINE.cardAt(book.pricing, owner, product || "salt", qty).card;
  return isNum(card) && card > 0 ? Object.assign({}, fl, { floor: +(+card).toFixed(2), held: "partner", trueFloor: fl.floor }) : fl;
}
/* A PARTNER'S -R ACCOUNT KEEPS THE FLOOR, so nothing books under it unasked. One sealed list
   serves his own orders and his orders for a friend, and from about 6 units his card, his partner price, is under the Floor. True where `code` is a
   -R account whose owner the book or the pricing snapshot, which trails it, names a partner: either one, the safe side */
export function partnerResale(book, product, code) {
  if (typeof code !== "string" || !POSITION_ENGINE.isBucket(code)) return false;
  const owner = POSITION_ENGINE.ownerCode(code), snap = book && book.pricing && book.pricing.byProduct && book.pricing.byProduct[product || "salt"];
  return ((book && book.state && book.state.partners) || []).includes(owner) || ((snap && snap.partners) || []).includes(owner);
}

/* A LATER STAGE BEFORE ITS ROW HAS LANDED (S11 11.12) is previewed against the book as it will stand when it does:
   the pending row appended, and the open-order snapshot carrying it in the engine's own ledgerRow shape, which is
   what that snapshot's entries are. Nothing else is guessed at: whatever else moves before it lands shows as a
   difference, and the row waits under Approve. */
export function withPending(book, row) {
  const key = POSITION_ENGINE.ovKey(row);
  const state = Object.assign({}, book.state || {});
  const open = Object.assign({}, state.OPEN || {});
  open.byKey = Object.assign({}, open.byKey || {}, { [key]: Object.assign(POSITION_ENGINE.ledgerRow(row, "S", "salt"), { key }) });
  state.OPEN = open;
  return Object.assign({}, book, { sales: (book.sales || []).concat([row]), state });
}

/* RUST (docs/plan-engine-rust.html, D7): every function above that this file exports goes through the switch, group C, from here on. */
({
  floorFor, bandFor, quotedFloor, leastFor, klToday, heldFor, partnerResale, withPending,
} = twin("C", "held", {
  floorFor, bandFor, quotedFloor, leastFor, klToday, heldFor, partnerResale, withPending,
}));
