/* drafter.js: turn a queued entry into a proposed ledger ROW, in the cloud.
 *
 * This is the piece that removes the laptop from the loop. It reads the queue from KV and the
 * book from D1, writes a proposed row per entry into the `draft` table, and stops. It never
 * writes to `entry`, never touches the master, and never decides anything: the phone does that.
 *
 * IT IS ARITHMETIC, NOT A LANGUAGE MODEL, AND THAT IS A DESIGN DECISION RATHER THAN A LIMIT.
 * Everything an approval screen is read for is a number: the cost the row draws, the margin it
 * makes, whether the price sits on the party's own ladder. Those come from the book and from
 * the desk's own pricing snapshot. Putting a model on that path would add nondeterminism to
 * precisely the figures that have to be right, in a repo whose whole discipline is one engine
 * and no drift. What a model could usefully write is the ROW NOTE, which is prose, and which
 * nobody approves; that is left for later and kept off this path deliberately.
 *
 * WHAT IT REFUSES TO DRAFT is as important as what it drafts. An entry naming a party that is
 * not on the roster, or carrying a shape the desk has no row for, is left alone with a reason
 * recorded. A drafter that guessed would be worse than one that declines, which is the same
 * refusal tools/update.mjs makes for the same reason.
 *
 * THE FLAGS ARE THE POINT. A row that is merely correct tells you nothing you did not type.
 * The value is in the comparisons an entry cannot make against itself: this rate against every
 * rate that party has paid, against the product's whole observed range, against the live floor.
 * The RM115 oil unit of 14 Aug would have tripped two of them.
 */

const round = (n, dp = 2) => Math.round((n + Number.EPSILON) * 10 ** dp) / 10 ** dp;
const isNum = (v) => typeof v === "number" && Number.isFinite(v);
/* v633: a point on the map is two numbers inside Malaysia, kept to 0.01 degrees, about a kilometre; anything else is no point */
/* v679: a point may carry its locality third, the words before the place's first comma, public by his decision of 17 Sep 2026 */
const geoOf = (g) => (Array.isArray(g) && (g.length === 2 || (g.length === 3 && typeof g[2] === "string" && /^[^<>\u0000-\u001f]{1,60}$/.test(g[2].trim())))
  && isNum(g[0]) && isNum(g[1]) && g[0] > 0.8 && g[0] < 7.5 && g[1] > 99.5 && g[1] < 119.5)
  ? [Math.round(g[0] * 100) / 100, Math.round(g[1] * 100) / 100].concat(g.length === 3 ? [g[2].trim()] : []) : null;
/* a point is filed only with its locality beside it (the Desk's geoWhere); a bare point is refused as the last check, 13 Oct 2026 */
const geoFiled = (g) => { const x = geoOf(g); return x && x.length === 3 ? x : null; };
/* v617: whether the book holds a party as departed. PEOPLE reaches the Worker in the mirror's state, as every book key does. */
const isDepartedIn = (book, id) => !!id && ((book.state && book.state.PEOPLE && book.state.PEOPLE.departed) || []).some((d) => d && d.id === id);
const prodOf = (r) => (r && r.product) || "salt";
/* v781: WHICH BOOK EARNS. The reward scheme was gated on the literal "salt" here and in the
   master, so no book opened after salt could earn however the book described it. It is a field
   now, true on salt and false everywhere else, which is what the comparison meant.
   THE FALLBACK IS NOT TIDINESS. This reads state.PRODUCTS off the D1 MIRROR, and the mirror is
   re-seeded by the deploy job AFTER the Worker is live. Between those two moments the mirror is
   the old shape and carries no reward field at all, and a bare !!P[p].reward would answer false
   for salt and refuse every redemption in that window, silently. So: where no book states the
   field, the old rule stands; where any book states it, the field rules. */
const rewardBook = (book, p) => {
  const P = (book && book.state && book.state.PRODUCTS) || {};
  const stated = Object.keys(P).some((k) => typeof (P[k] || {}).reward === "boolean");
  return stated ? !!(P[p] || {}).reward : p === "salt";
};

/* ---- reading the book out of the mirror ------------------------------------------- */
/* Keep state ahead of the snapshot as before. The snapshot stays ahead of collection reads: a
 * seed deletes it before replacing rows and writes it last. The collections can then be read together. */
import { boundOf, unfolded } from "./way.js";
import { fromBook, bindBook, wayBound, bookOf } from "./book-read.js";
import { bookTap, ridStmts, voidEntries, voidUnlessApproved, tapMode, noteFallback, TAP_COLS } from "./book-tap.js";
export { bindBook, wayBound };
import PRICING_ENGINE from "../engine/pricing.mjs";
import POSITION_ENGINE from "../engine/position.mjs";
import { markOk, oneOffFlag, ONE_OFF_CLEARED } from "../engine/oneoff.mjs";
import { expectFault } from "../engine/expect.mjs";
import { admitInput, checkInputAdmission, finishInputAdmission, queueWithdrawalKey } from "./input-admission.js";

export async function readBook(db) {
  const res = await fromBook(db, "read");
  if (res) return bookOf(res);
  return readMirror(db);
}
/* the D1 mirror, whatever the flag says: the way back, and the check the Book is read against */
export async function readMirror(db) {
  const rows = async (c) => {
    const rs = await db.prepare("SELECT doc FROM entry WHERE collection=?1 ORDER BY seq").bind(c).all();
    return (rs.results || []).map((r) => { try { return JSON.parse(r.doc); } catch (e) { return null; } }).filter(Boolean);
  };
  const rs = await db.prepare("SELECT key,doc FROM state").all();
  const snap = await db.prepare("SELECT v,stamped FROM snapshot WHERE one=1").first();
  const [sales, purchases, loans] = await Promise.all([rows("sales"), rows("purchases"), rows("loans")]);
  const state = {};
  for (const r of (rs.results || [])) { try { state[r.key] = JSON.parse(r.doc); } catch (e) { /* skip */ } }
  /* 14 OCT 2026: LOANS LIVE IN `entry` (tools/d1.mjs seeds every COLLECTION there, none into `state`), so `state.loans`
     was always undefined on the Worker and entryReservationFault refused every repayment ("The loan no longer exists").
     A `state.loans` that did arrive from the state table wins; the entry rows fill it only when state lacks it. */
  if (!Array.isArray(state.loans)) state.loans = loans;
  return {
    sales,
    purchases,
    state,
    version: snap ? snap.v : null,
    pricing: state.PRICING || null
  };
}
/* plan 4 (16 Oct 2026): THE REFUNDS, a collection of `entry` the book read leaves out, read only for an undo, which says one it would strand */
export async function withRefunds(db, book) {
  if (Array.isArray(book.customerRefunds)) return { ...book, customerRefunds: book.customerRefunds.slice() };
  const rs = await db.prepare("SELECT doc FROM entry WHERE collection=?1 ORDER BY seq").bind("customerRefunds").all();
  return { ...book, customerRefunds: (rs.results || []).map((r) => { try { return JSON.parse(r.doc); } catch (e) { return null; } }).filter(Boolean) };
}
/* 01 Dec 2026 (the Vendors plan, Part 2): THE CONTACT LOG, a collection of `entry` the mirror's read leaves out, as the refunds are. The Book's read
   carries it already (bookOf), so a copy keeps it; only the mirror's road reads it here. Read by the vendors' readings alone. */
export async function withContacts(db, book) {
  if (Array.isArray(book.contacts)) return { ...book, contacts: book.contacts.slice() };
  const rs = await db.prepare("SELECT doc FROM entry WHERE collection=?1 ORDER BY seq").bind("contacts").all();
  return { ...book, contacts: (rs.results || []).map((r) => { try { return JSON.parse(r.doc); } catch (e) { return null; } }).filter(Boolean) };
}
/* 06 OCT 2026: ONE READ OF THE MIRROR AN INVOCATION. The book is four queries and every row of the mirror (299 rows,
 * 378 KB of JSON on the live extract, about 2 ms of CPU to parse), and the mirror moves only when the deploy job seeds it,
 * never inside one invocation; yet a minute that queued a stage read it twice (the reconcile, then the drafter), the
 * quarter-hour three times, the minute after a fold four, and a tap on an order twice with its tail. `bookOnce(db)` is a
 * reader: its first call reads, every later call answers the same book, and a read that failed is read again on the next
 * call, so a caller's own catch keeps its meaning. The Worker's CPU budget is per invocation, so the reads a tick repeats
 * are what it spends. A caller without a reader reads as before. THE ONE READ THAT IS NEVER SHARED WITH A CARD'S: where a
 * tap draws the row and runs the drafter in one request (Accept, a taken offer, Received on a claim), the drafter reads for
 * itself (D6, S11 11.11), so a mirror that moved under the tap drafts a row that differs from what he saw. */
export function bookOnce(db) {
  let p = null;
  return () => {
    if (!p) { p = readBook(db); p.catch(() => { p = null; }); }
    return p;
  };
}
/* 05 OCT 2026: THE LOTS DRAFTED AND NOT YET FOLDED, pending or approved, each tagged with its draft id, so a sale
   drafted after a purchase it follows (p035 and s232, one batch) is costed off that purchase, not the lot before it.
   Read by the drafting passes alone, once, just before their first draft (readBook's callers are timed against its
   reads); a store that cannot answer gives none, and the book stands as it was. */
export async function withDraftLots(db, book) {
  if (!book.draftLots) book.draftLots = await draftLotsOf(db, boundOf(book));
  return book;
}
async function draftLotsOf(db, at) {
  try {
    const rs = await db.prepare("SELECT id,row FROM draft WHERE " + unfolded(at) + " AND collection='purchases' AND status IN ('pending','approved') AND amends IS NULL ORDER BY id").all();
    return ((rs && rs.results) || []).map((r) => {
      try { const row = JSON.parse(r.row); return row && typeof row === "object" && r.id ? Object.assign(row, { _draft: String(r.id) }) : null; } catch (e) { return null; }
    }).filter(Boolean);
  } catch (e) { return []; }
}

/* ---- addressing a row, and correcting one ------------------------------------------- */
/* A ROW IS NAMED BY ITS rid, NOT BY WHAT IT SAYS. ovKey is `party|date|total`, which is
 * enough for a fulfilment (none of the three ever changes) and not enough for an editor whose
 * whole job is changing them: correct a party and the row's own key no longer names it. It
 * also already collides on the real book, on two SA5-BTR lots. tools/rid.mjs gave every row a
 * rid for this. ovKey is still accepted so an entry queued before rids existed still resolves,
 * and it is refused when it matches more than one row rather than guessing. */
/** The one patch that revives a cancelled row: the flag off and its date cleared together, nothing else. */
export function reviving(fields) {
  const keys = fields && typeof fields === "object" ? Object.keys(fields) : [];
  return keys.length === 2 && fields.cancelled === false && fields.cancelledOn === null;
}

export function findRow(book, ref) {
  if (!ref) return { err: "this correction names no row" };
  for (const coll of ["sales", "purchases"]) {
    const byRid = (book[coll] || []).filter((r) => r && r.rid === ref);
    if (byRid.length === 1) return { row: byRid[0], collection: coll };
    if (byRid.length > 1) return { err: `${ref} matches ${byRid.length} rows, which should be impossible; the book needs a look` };
  }
  for (const coll of ["sales", "purchases"]) {
    const hits = (book[coll] || []).filter((r) => r && POSITION_ENGINE.ovKey(r) === ref);
    if (hits.length === 1) return { row: hits[0], collection: coll };
    /* 20 Nov 2026 (Fable's review of the Ledger check's fix): the key's one live site row beside cancelled rows is the key's row, as the return leg and the tie-out read it
       (src/orders.js rowIndex). Counted as twins, a handover (a Correction named by its order's key) could never be drafted once its order shared a key with a cancelled one */
    const live = hits.filter((r) => !r.cancelled);
    if (hits.length > 1 && live.length === 1 && live[0].road === "site") return { row: live[0], collection: coll };
    if (hits.length > 1) return { err: `${ref} matches ${hits.length} rows on the book, so which one is meant is a judgement. It has a rid now; name that instead` };
  }
  return { err: `no row on the book matches ${ref}` };
}

/* WHAT A CORRECTION MAY SET: every attribute a person states, and nothing the desk computes.
 * Widened to the whole row on 25 Aug 2026 on his instruction, "I need to be able to edit every
 * attribute of an entry on the ledger". The first cut deliberately withheld the settlement
 * figures on the ground that cash and deliveredQty "move by fulfilment, and two writers on one
 * figure drift". READING THE ENGINE SHOWED THAT WAS WRONG: txPaid is (cash + settledRM) read
 * straight off the row, so the `amend` trail is a NARRATIVE beside the figure and never its
 * source. Setting cash directly is a correction; adding to it is a movement. Both legitimately
 * write the same field, which is exactly what the fold's applyAmend does.
 *
 * A field absent from the patch is left alone; a field set to null is CLEARED, which is how a
 * wrong attribution or a stray date comes off a row rather than being overwritten with another
 * wrong one. Four cannot be cleared, only changed, because a row without them is not a row:
 * product, party, qty and total.
 *
 * WHAT IS NOT HERE, and why each one is excluded rather than forgotten:
 *   rid           the row's identity. Editing it would rename the thing being edited.
 *   amend, mod    the trail. Written by the fold as a record of corrections, including this one.
 *   rev, ref,     DERIVED from assoc + stream. Set those and these follow; setting them
 *   refKg         directly would let a row claim R2 and R3 at once.
 *   status        DERIVED on a purchase from cash against total. Recomputed after every change.
 * Every one of those is computed or structural. Everything a person typed is editable. */
/* READ FROM THE ENGINE, re-exported here so the fold and the tests can reach them by the
   name they already use. One table, read by this drafter and tools/fold.mjs (the desk's ovAmend read it too,
   until 21 Nov 2026). */
export const CORRECT_NUM_POS = POSITION_ENGINE.CORRECT_NUM_POS;
export const CORRECT_NUM_NN = POSITION_ENGINE.CORRECT_NUM_NN;
export const CORRECT_DATE = POSITION_ENGINE.CORRECT_DATE;
export const CORRECT_BOOL = POSITION_ENGINE.CORRECT_BOOL;
export const CORRECT_CODE = POSITION_ENGINE.CORRECT_CODE;
export const CORRECT_TEXT = POSITION_ENGINE.CORRECT_TEXT;
export const HANDOVER = POSITION_ENGINE.HANDOVER;
export const CORRECTABLE = POSITION_ENGINE.CORRECTABLE;
const CORRECT_REQUIRED = POSITION_ENGINE.CORRECT_REQUIRED;

/* A date is a REAL day in YYYY-MM-DD: the shape alone let 2026-02-30 and 2026-13-01 through the queue road to a
 * row nothing could date-order. The Counter's inputs (maker-inputs.js, maker.js) already read it this way. */
const DATE_RE = { test: (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v };

/* Each field checked against the book it is going onto, so a correction is refused for the same
 * reasons a new row is: an unknown product cannot be costed, an unknown code cannot be credited.
 * Anything checkable is CHECKED and refuses; anything merely unusual is FLAGGED and proceeds. */
export function checkCorrection(fields, book, target, isSale) {
  const errs = [], flags = [], changes = [];
  const roster = (book.state && book.state.roster) || [];
  const products = (book.state && book.state.PRODUCTS) || {};
  const associates = (book.state && book.state.associates) || [];
  const partyKey = isSale ? "customer" : "supplier";

  /* THE ROW AS A PERSON WOULD NAME IT, not as it is stored. On an R2 row the counterparty field
     holds the associate and the buyer is the downstream, so reading target[partyKey] as "party"
     would report the associate as the buyer and every before-and-after line would be wrong. The
     engine's attributionOf is the one place that knows this. */
  const at = POSITION_ENGINE.attributionOf(target, partyKey);
  const buyerNow = at.stream === "R2" ? (at.downstream || null) : (target[partyKey] || null);
  const now = Object.assign({}, target, {
    party: buyerNow, assoc: at.assoc, stream: at.stream, downstream: at.downstream,
    product: prodOf(target),
  });

  /* v617, HIS RULING OF 13 SEP 2026: AN OFFSET IS A REDEMPTION IN KIND, and a departed associate's reward is
     held until they return. Only a correction that ADDS reward to the row is refused; undoing one is not a
     redemption and still goes through. */
  const owner = POSITION_ENGINE.ownerCode(target[partyKey] || "");
  const addsReward = (fields.rebate === true && !target.rebate) || (isNum(fields.rebateKg) && +fields.rebateKg > (+target.rebateKg || 0) + 1e-9);
  if (addsReward && isDepartedIn(book, owner)) errs.push(`${owner} has departed: their reward is held until they return, so it cannot settle this row`);

  for (const k of Object.keys(fields)) {
    if (!CORRECTABLE.includes(k)) { errs.push(`${k} is not a field a correction may set`); continue; }
    const v = fields[k];
    if (v === undefined) continue;
    /* AN ABSENT FLAG AND false ARE THE SAME THING on this book: a row that is not cancelled
       simply has no `cancelled` key. Comparing them raw would read null against false as a
       change and record a correction on every save that touched nothing. */
    const raw = now[k] === undefined ? null : now[k];
    const isBool = CORRECT_BOOL.includes(k);
    const was = isBool ? !!raw : raw;
    const asIs = isBool ? !!v : v;
    if (JSON.stringify(asIs) === JSON.stringify(was)) continue;   /* asked for, already true */
    changes.push({ field: k, from: was, to: v });

    if (v === null) {
      if (CORRECT_REQUIRED.includes(k)) errs.push(`${k} cannot be cleared, only changed`);
      continue;
    }
    if (k === "product" && !products[v]) errs.push(`${v} is not a product on this book`);
    if (k === "stream" && v !== "R2" && v !== "R3") errs.push(`a stream is R2 or R3, not ${v}`);
    if (k === "handover" && !HANDOVER.includes(v)) errs.push(`handover is delivered or collected, not ${v}`);
    if (CORRECT_DATE.includes(k) && !DATE_RE.test(String(v))) errs.push(`${k} is not a date in YYYY-MM-DD: ${v}`);
    if (CORRECT_NUM_POS.includes(k) && !(isNum(v) && v > 0)) errs.push(`${k} has to be a number above zero`);
    if (CORRECT_NUM_NN.includes(k) && !(isNum(v) && v >= 0)) errs.push(`${k} has to be a number, and not negative`);
    if (CORRECT_BOOL.includes(k) && typeof v !== "boolean") errs.push(`${k} is true or false, not ${v}`);
    if (CORRECT_TEXT.includes(k) && typeof v !== "string") errs.push(`${k} has to be text`);
    if (CORRECT_CODE.includes(k) && !roster.includes(String(v))) {
      flags.push(`${v} is not on the roster. A party needs a code and a directory entry before this is committed.`);
    }
    if (k === "assoc" && !associates.includes(POSITION_ENGINE.ownerCode(String(v)))) {   /* v611: a bucket named here reads as its associate */
      flags.push(`${v} is on the book but is not listed as an associate, so crediting a downsell to them is a new relationship rather than an existing one.`);
    }
  }
  if (!changes.length) errs.push("this correction changes nothing on the row it names");

  const after = Object.assign({}, now);
  for (const k of Object.keys(fields)) {
    if (fields[k] === undefined) continue;
    if (fields[k] === null) delete after[k]; else after[k] = fields[k];
  }
  /* 30 Nov 2026, his answers (and Fable's review): a row dated from an associate's stand-down (the engine's standDown) cannot COME to credit a
     resale to them, by naming them, by booking to their resale account, by a stream or by a date moved onto it; one that already did is history */
  if (isSale) {
    /* a credit is the associate and its road: their resale account (an R2, or the row booked to it) or a referral (R3), so moving an R3 row of
       theirs into their account is new (Fable's re-check) */
    const credits = (r) => [[r.assoc ? POSITION_ENGINE.ownerCode(String(r.assoc)) : null, r.stream === "R2" ? "account" : "ref"],
      [POSITION_ENGINE.isBucket(String(r.party || "")) ? POSITION_ENGINE.ownerCode(String(r.party)) : null, "account"]]
      .filter(([x]) => x).map(([x, via]) => ({ x, via, off: POSITION_ENGINE.standDown(book.sales, x) })).filter((y) => y.off && !(r.date && String(r.date) < y.off));
    const already = new Set(credits(now).map((y) => y.x + "|" + y.via)), said = new Set();
    for (const y of credits(after)) if (!already.has(y.x + "|" + y.via) && !said.has(y.x)) {
      said.add(y.x);
      errs.push(`${y.x} stood down as an associate on ${y.off}, the day of their first written-off sale, so a row dated from then cannot credit a resale to them`);
    }
  }
  /* round six: cancelled-and-delivered is a contradiction the desk then chases as money owed
     while the delivered unit leaves the inventory uncosted. The two fields are individually
     correctable, so the PAIR is checked here, on the state the correction would leave. */
  /* v407, round seven: a LOT records receivedQty, so a Correction cancelling a landed lot walked
     past a gate that tested deliveredQty alone, kept its units on the inventory and its cost in the
     basis, and therefore moved wavgBuy and every floor beneath it. Whichever field the direction
     uses, the contradiction is the same one. */
  /* v421: CALL THE RULE, DO NOT RETYPE IT. v413 hand-rolled the received-in-full convention here
     and dropped its defaulted case, so the drafter refused a DEFAULTED lot's cancellation with a
     message asserting 12.5 unit had arrived from a supplier who delivered nothing. A probe made
     the identical mistake against this same rule three folds ago and reported correct code as
     wrong; the rule lives in one place and both readers now call it.
     The sale side gets the same treatment: deliveredQty alone misses a settlement in kind, which
     is why the fold reads txEffDeliv since v415. */
  /* AND IT MUST IGNORE THE CANCELLATION IT IS TESTING. v417 taught poRecvUnits that a cancelled
     lot received nothing, which is right, and this gate measures the state the correction WOULD
     leave, which is cancelled by definition. So it asked how much a cancelled row had received,
     was told none, and let every landed lot through: fold 3 silently disarmed this gate and fold 7
     found it. The question here is what the row carries REGARDLESS of the flag being set. */
  /* v436: ONE RULER. Every cross-field refusal on this road is now POSITION_ENGINE.correctionFaults,
     because the desk previewed as applied the very edits this function refuses (round ten). The
     comments above are kept: they are why each rule exists, and the rule now lives in one place.
     What stays here is everything above -- the per-field type and roster checks -- because this is
     the only reader taking untyped input off the wire. */
  for (const why of POSITION_ENGINE.correctionFaults(target, fields, isSale)) errs.push(why);

  /* AN ATTRIBUTION IS THREE FIELDS THAT ONLY MEAN ANYTHING TOGETHER, and the desk's own rule is
     that R2 books the sale to the associate with the buyer behind it, while R3 leaves the buyer
     on the row and credits the introduction. Setting one leg and not the others is how a
     downsell ends up booked to a bucket owed money by nobody, which is the 02 Aug CS6-BS-R
     failure the desk already guards against at entry. */
  /* v611: an R2 books to the associate's bucket and a named end buyer is only noted, so an R2 with no
     downstream is the ordinary case now and is not flagged. */

  /* THE COMPARISONS A FIELD CANNOT MAKE AGAINST ITSELF. Each of these is a figure that is legal
     on its own and says something worth reading beside the rest of the row. */
  const num = (x) => (isNum(x) ? x : 0);
  /* 05 Oct 2026: a sale is worth the goods AND the delivery beside them since v727 (txOwed); this read the goods alone and
     called s233's RM170, RM130 of salt and RM40 of delivery, RM40 overpaid. A lot is worth its total. */
  const worth = num(after.total) + (isSale ? num(after.delivery) : 0);
  if (num(after.cash) > worth + 0.005) {
    flags.push(`RM ${round(after.cash)} is recorded as paid against a row worth RM ${round(worth)}, so it would be RM ${round(num(after.cash) - worth)} overpaid.`);
  }
  if (num(after.deliveredQty) > num(after.qty) + 0.005) {
    flags.push(`${round(after.deliveredQty)} unit is recorded as handed over against an order of ${round(after.qty)} unit.`);
  }
  if (num(after.receivedQty) > num(after.qty) + 0.005) {
    flags.push(`${round(after.receivedQty)} unit is recorded as received against a lot of ${round(after.qty)} unit.`);
  }
  const touchedFigure = changes.some((c) => c.field === "cash" || c.field === "deliveredQty" || c.field === "receivedQty");
  if (touchedFigure && (target.amend || []).length) {
    flags.push(`This row carries a trail of ${target.amend.length} step${target.amend.length === 1 ? "" : "s"}. Setting the figure directly does not rewrite them, so the trail will no longer add up to it; the correction is recorded beside them saying so.`);
  }
  if (changes.some((c) => c.field === "cost")) {
    flags.push("A cost typed here overrides what the inventory says this row drew, and it is what every margin on the row is then measured against.");
  }
  if (changes.some((c) => c.field === "cancelled" && c.to === true)) {
    flags.push("Cancelling takes this row out of every figure on the desk: the revenue, the stock it drew and anything owed on it.");
  }
  if (changes.some((c) => c.field === "party")) {
    flags.push(`This moves the row from ${buyerNow} to ${after.party}, so what each of them owes changes with it, and so does every figure drawn per party.`);
  }
  if (changes.some((c) => c.field === "date") && (num(target.deliveredQty) > 0.005 || num(target.cash) > 0.005)) {
    flags.push("Money or stock has already moved against this row, so redating it moves when that counts as having happened.");
  }

  return { errs, flags, changes, after };
}

/* ---- the lot the row draws --------------------------------------------------------- */
/* THE DESK'S OWN ANSWER FIRST. stockCost is what the master says the inventory is carried at, and
 * it is the number every recent row has used. It is preferred over anything computed here for
 * the reason the whole file exists: two engines drift.
 *
 * The FIFO walk below is a CHECK on that, not a replacement. Where the inventory spans two lots the
 * single figure is an average and the true cost of the next unit out depends on which lot it
 * comes off; that is exactly the case that produced the RM54.20 blend on 14 Aug, and it is
 * flagged rather than silently averaged. */
export function costFor(book, product) {
  const p = product || "salt";
  const snap = book.pricing && book.pricing.byProduct && book.pricing.byProduct[p];
  const deskCost = snap && isNum(snap.stockCost) ? snap.stockCost : null;

  /* 08 Sep 2026: ONLY A LOT THAT HAS LANDED IS "THE NEWEST RECEIVED LOT". This filtered out the
     defaulted lot alone, so a lot on order, in transit or cancelled was the newest, the blend
     flag fired on every sale while a lot was on order, and with no snapshot the cost fell back
     to a rate nothing on the shelf was bought at. poRecvUnits is the book's own ruler. */
  const lots = (book.purchases || [])
    .filter((x) => prodOf(x) === p && isNum(x.qty) && x.qty > 0 && isNum(x.total))
    .filter((x) => !x.defaulted && !x.cancelled && !x.pending && !x.inTransit && POSITION_ENGINE.poRecvUnits(x) > 0)
    .map((x) => ({ date: x.receivedOn || x.date, qty: x.qty, rate: round(x.total / x.qty, 4) }))
    .sort((a, b) => (a.date || "") < (b.date || "") ? -1 : 1);
  const latest = lots.length ? lots[lots.length - 1] : null;

  /* IS THE SHELF ONE LOT OR A BLEND? The desk already answers this and the answer is the pair
     of numbers, not the purchase history. The desk's stockCost (derived from the lots since 26 Sep
     2026: the stock allocated newest-first onto the received lots, at their goods rate) equal to
     the newest lot rate means every unit standing there came off that lot or one at its rate;
     different means it is an average across two rates and the true cost of the next unit out
     depends which one it draws.
     The first version of this compared the last few PURCHASE rates instead, which was wrong in
     the way that matters: it would have flagged a blend on every row for ever after any rate
     change, including now, when the inventory is a single RM56 lot and the RM47 remnant is gone.
     A flag that fires when nothing is wrong is worse than no flag, because it teaches the
     reader to tap through. */
  const blend = (deskCost != null && latest != null) ? Math.abs(deskCost - latest.rate) > 0.005 : false;

  return {
    cost: deskCost != null ? deskCost : (latest ? latest.rate : null),
    source: deskCost != null ? "the desk's own inventory cost" : (latest ? "the newest received lot" : null),
    latestRate: latest ? latest.rate : null,
    mayBlend: blend
  };
}

/* ---- what a SALE costs: COGS off the latest purchase (his settled rule, 05 Oct 2026) ------------------------ */
/* A sale's cost is COGS a unit, the latest purchase entry's quote plus its freight over its units, read by the engine's
 * latestCogs over this book's lots as the drafter has them: the mirror's, then the lots drafted and not yet folded
 * (book.draftLots), then any lot drafted earlier in this pass. The latest dated on or before the sale wins, so a
 * purchase and a sale of one batch are honoured in order. No leakage, no shrink, no delivery share, no trailing
 * average. `basis` names the lot so the note can state it; a book with no landed lot falls back to costFor, said so.
 * Gifts and a reward's cover stay on costFor, the desk's own shelf figure, which is what the desk values them at. */
/* THEIR PRICE ON THE ROW (the associate reward, 20 Oct 2026, his rule 4): from the reward's switch, every salt sale carries what their own
   card says for its size (listRM) and that size (listQty), read off the PRICING snapshot (the engine's cardAt, the figure the Accept preview
   showed unless a % or a lot moved between the two) and never a figure carried on the entry. It prices nothing: the walk reads it as the
   discount he gave under their price, his information only. A partner's card is his own schedule, never under COGS (04 Dec 2026). No card, no
   stamp. 04 Dec 2026 (his decision): beside it, under the same conditions, the day's Median at its size (medRM, medQty, the engine's medianAt off
   the same snapshot), on every salt sale whoever buys it, so a party made partner later is never failed for want of one: a partner's row counts
   toward his reward only over it (the position engine's overMedian). */
/* 13 Nov 2026 (Fable): a new statement customer naming no salt figure is started by the fold at the rule's `start` (engine/apply.mjs `fresh`), so the
   Approve card says so; read off the PRICING snapshot's rule, nothing on the entry */
export function startLine(book, roster, code, kind, pay, at) {
  const sp = ((book && book.pricing && book.pricing.byProduct) || {}).salt, R = sp && sp.inputs && sp.inputs.policy && sp.inputs.policy.tierRule, st = R && R.band ? R.start : null;
  if (R && R.startFrom && Date.parse(at) < Date.parse(R.startFrom)) return "";   /* stamped before the start shipped, the fold gives 0% (engine/apply.mjs) */
  if (typeof st !== "number" || (roster || []).includes(code) || !["customer", "reseller", "referral"].includes(kind) || (pay && pay.partner) || (pay && pay.tiers && "salt" in pay.tiers)) return "";
  return ` It names no salt figure, so the fold starts them at ${st > 0 ? "+" : ""}${Math.round(st * 100)}% on salt, where a new customer starts.`;
}
export function listStamp(row, book, listed) {
  if (!row || (row.product || "salt") !== "salt" || !(+row.qty > 0)) return row;
  const sch = POSITION_ENGINE.rewardScheme({ state: (book && book.state) || {} });
  if (!sch || !row.date || row.date < sch.since) return row;
  const card0 = PRICING_ENGINE.cardAt(book && book.pricing, POSITION_ENGINE.ownerCode(row.customer), "salt", +row.qty).card;
  /* 13 Nov 2026: a site order carries the total its sealed list quoted at Place; their price is the lower of that and the card today */
  const card = card0 != null && +listed > 0 ? Math.min(card0, +listed) : card0;
  if (card != null && isFinite(card) && card > 0) { row.listRM = +(+card).toFixed(2); row.listQty = +row.qty; }
  /* a sale's only, never a purchase's (Fable's review): the drafter calls this for every new row, and a lot carries no Median */
  const med = row.supplier ? null : PRICING_ENGINE.medianAt(book && book.pricing, "salt", +row.qty);
  if (med != null && isFinite(med) && med > 0) { row.medRM = +(+med).toFixed(2); row.medQty = +row.qty; }
  return row;
}
export function cogsFor(book, product, onOrBefore) {
  const p = product || "salt";
  const lots = (book.purchases || []).concat(book.draftLots || []).filter((x) => prodOf(x) === p);
  const c = POSITION_ENGINE.latestCogs(lots, onOrBefore || null);
  if (!c) return Object.assign({}, costFor(book, p), { basis: null });
  const nameOf = (rid, draft) => rid ? `purchase ${rid}` : (draft ? `drafted purchase ${draft} (not yet folded)` : "purchase, unnumbered,");
  const name = nameOf(c.rid, c.p._draft);
  /* 25 Nov 2026 (docs/plan-small-lot.html): under the book's minimum the engine blends the newest lots, and the note names the units
     counted and each lot at its own rate, newest first */
  const source = c.lots
    ? `COGS off ${newestUnits(c.units)}: ${andList(c.lots.map((l) => `${round(l.units)} of ${nameOf(l.rid, l.draft)} at RM ${round(l.rate)}`))}`
    : `COGS off the latest ${name} landed ${c.date || "undated"}: RM ${round(c.quote)} quote plus RM ${round(c.freight)} freight over ${round(c.units)} unit`;
  return {
    cost: c.rate,
    source,
    latestRate: c.rate,
    mayBlend: false,
    basis: Object.assign({ rid: c.rid, draft: c.p._draft || null, date: c.date, quote: c.quote, freight: c.freight, units: c.units, rate: c.rate }, c.lots ? { lots: c.lots } : {})
  };
}
/* 25 Nov 2026: the words for a blended cost, "the newest 10 units", and a list joined "a, b and c" */
export const newestUnits = (n) => `the newest ${round(n)} unit${Math.abs(n - 1) < 1e-9 ? "" : "s"}`;
const andList = (xs) => xs.length < 2 ? xs.join("") : xs.slice(0, -1).join(", ") + " and " + xs[xs.length - 1];
/* the one line every sale's flags carry when its basis is a lot not yet on the book. 25 Nov 2026: a drafted lot anywhere in a blend
   raises it, not only the newest */
const basisFlags = (priced) => {
  const b = priced && priced.basis;
  const drafts = !b ? [] : (Array.isArray(b.lots) ? b.lots.map((l) => l && l.draft).filter(Boolean) : (b.draft ? [b.draft] : []));
  if (!drafts.length) return [];
  return drafts.length === 1
    ? [`The cost reads the drafted purchase ${drafts[0]}, which is not on the book yet: reject that lot and this row's cost is wrong, so decide the lot first.`]
    : [`The cost reads the drafted purchases ${andList(drafts)}, which are not on the book yet: reject any of those lots and this row's cost is wrong, so decide the lots first.`];
};

/* ---- what the desk would refuse ---------------------------------------------------- */
export function floorFor(book, product, qty) {
  const snap = book.pricing && book.pricing.byProduct && book.pricing.byProduct[product || "salt"];
  if (!snap || !snap.floors) return null;
  /* v385: WHAT THE FLOOR CHARGES FOR HIS TIME, READ OFF THE POLICY AND NEVER TYPED HERE. The
     flag has to say what the floor is made of now that the markup leg is gone, and the one
     figure in it that is a stated policy rather than a cost is timePerOrder. Computed on both
     roads, since a snapshot without inputs still carries carded floors that mean the same
     thing. Null on an older snapshot, and the flag then leaves the clause out rather than
     guessing at RM25. */
  const time = snap.inputs && snap.inputs.policy && isNum(snap.inputs.policy.timePerOrder)
    ? +snap.inputs.policy.timePerOrder : null;
  /* v337: THE ENGINE ANSWERS THE EXACT SIZE when the snapshot carries its inputs, which it does
     from v337. It is the same module the desk runs, fed the same inputs, so the figure is the
     desk's figure at that size and not an interpolation of it. An older snapshot without
     inputs still takes the carded-size road below. */
  if (snap.inputs && snap.inputs.cost && snap.inputs.policy && isNum(qty) && qty > 0) {
    try {
      const C = PRICING_ENGINE.costStack(snap.inputs.cost);
      const x = PRICING_ENGINE.floorTotal(qty, C, snap.inputs.policy);
      /* 19 Oct 2026: the Floor is the cost rounded up to the next RM 5, so what the order costs is its own figure (costTotal), never the Floor */
      const cost = PRICING_ENGINE.costTotal(qty, C, snap.inputs.policy);
      /* 10 Nov 2026: `nrs`, the non-revenue share the Floor carries over COGS where the stack has one (salt), so a flag can say what the Floor is made of */
      /* 25 Nov 2026: `newest`, the units a blended cost was read over (the stack's latest carries lots only then) */
      if (isNum(x)) return { floor: +x.toFixed(2), cost: isNum(cost) ? +cost.toFixed(2) : null, at: qty, exact: true, time, nrs: isNum(C.nrs) && C.nrs > 0 ? C.nrs : null,
        /* 16 Dec 2026, the profit engine's Floor: what it adds to COGS, in words (the engine's floorAdds: the shrink, fixed or measured, and money on credit) */
        adds: PRICING_ENGINE.floorAdds(C) || null,
        newest: C.latest && Array.isArray(C.latest.lots) && isNum(C.latest.units) ? +C.latest.units : null };
    } catch (e) { /* fall through to the carded sizes */ }
  }
  /* the carded sizes are what the snapshot holds; an odd size takes the nearest carded one
     BELOW it, because rounding up would report a floor the desk never quoted. v502: one floor per
     size; a snapshot from before v502 carried a collected/delivered pair and is read by its
     collected figure, which is what the floor now is. */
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

/* 10 Nov 2026 (his ask D): THE PRICE BAND AT A SIZE, on a book whose rule carries one (salt): the Ceiling the walk strikes there, the curve on the
   supplier's price down to RM 5 and never under the Floor (the engine's driftAt, read and never worked out here). Null on a book with no band, on
   a snapshot without its inputs and at a size the engine does not answer, so every road of such a book reads as it always did. */
export function bandFor(book, product, qty) {
  const snap = book.pricing && book.pricing.byProduct && book.pricing.byProduct[product || "salt"];
  const I = snap && snap.inputs, P = I && I.policy;
  if (!P || !P.tierRule || !P.tierRule.band || !I.cost || !(isNum(qty) && qty > 0)) return null;
  try {
    const w = PRICING_ENGINE.driftAt(qty, PRICING_ENGINE.costStack(I.cost), P, 0);
    /* 28 Nov 2026: and the -100% post where the rule has his three curves (the low curve, which may sit under the Floor) */
    return w && isNum(w.ceiling) && w.ceiling > 0 ? Object.assign({ ceiling: +w.ceiling.toFixed(2) }, isNum(w.low) ? { low: +w.low.toFixed(2) } : {}) : null;
  } catch (e) { return null; }
}

/* 29 Nov 2026 (Fable's review): the least a customer's own card may be at a size, the lower of the Floor and the band's -100% post: on salt's
   three curves a deep discount sits under the Floor, while under about 5 units the low curve sits over it, and a partner's card is his own schedule, never under COGS */
export function leastFor(book, product, qty) {
  const fl = floorFor(book, product, qty), b = bandFor(book, product, qty);
  if (!fl) return null;
  return b && isNum(b.low) ? Math.min(b.low, fl.floor) : fl.floor;
}

/* 04 Dec 2026, HIS DECISION: WHAT A FIGURE TYPED FOR THIS ACCOUNT IS HELD TO AT A SIZE. floorFor's answer, the Floor, except a partner's own
   account, held to his card at EVERY size, over the Floor as well as under it (Fable's review: a figure under his own price is asked, in his
   words): his price is his schedule, never under COGS (the engine's partnerTotal, read off the snapshot as his card through cardAt, which off the
   board and past its last size quotes his schedule as it stands, flat beyond it), so the hold never falls under cost. `floor` is the figure held
   to, marked `held: "partner"`, and `trueFloor` the Floor itself. His -R account keeps the Floor (a resale is to an end buyer), and so does
   everyone else; so does he where the pricing snapshot, which trails the book, does not name him a partner too, or his card cannot be read.
   05 DEC 2026, HIS DECISION: A PARTNER'S ORDER FOR A FRIEND IS AT THE MIDDLE PRICE. His -R account, on a row dated from the scheme's friend day
   (POSITION_ENGINE.friendDay; `day` the row's date, today in Kuala Lumpur when none is given, and null for a row with no date, an old row, which
   keeps the Floor as friendRow reads it), is held to the middle price at its size (the pricing engine's
   friendAt: the Median Price on salt, a stated board's own price), never under the Floor, marked `held: "friend"`, `trueFloor` the Floor itself;
   a partner is one the book or the snapshot names (partnerResale, the higher side). Before the day, with no day named, or where the price cannot be
   read, his -R keeps the Floor. */
export const klToday = () => new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10);
export function heldFor(book, product, qty, code, day) {
  const fl = floorFor(book, product, qty);
  if (!fl || typeof code !== "string") return fl;
  const owner = POSITION_ENGINE.ownerCode(code);
  if (POSITION_ENGINE.isBucket(code)) {
    const fd = POSITION_ENGINE.friendDay(book && book.state), on = day === undefined ? klToday() : day;
    if (!fd || typeof on !== "string" || !on || on < fd || !partnerResale(book, product, code)) return fl;
    const mid = PRICING_ENGINE.friendAt(book.pricing, product || "salt", qty);
    return isNum(mid) && mid > 0 ? Object.assign({}, fl, { floor: +Math.max(mid, fl.floor).toFixed(2), held: "friend", trueFloor: fl.floor }) : fl;
  }
  if (!((book.state && book.state.partners) || []).includes(owner)) return fl;
  const snap = book.pricing && book.pricing.byProduct && book.pricing.byProduct[product || "salt"];
  if (!((snap && snap.partners) || []).includes(owner)) return fl;
  const card = PRICING_ENGINE.cardAt(book.pricing, owner, product || "salt", qty).card;
  return isNum(card) && card > 0 ? Object.assign({}, fl, { floor: +(+card).toFixed(2), held: "partner", trueFloor: fl.floor }) : fl;
}
/* 04 Dec 2026 (Fable's whole-diff review, his decision): A PARTNER'S -R ACCOUNT KEEPS THE FLOOR, so nothing books under it unasked. One sealed list
   serves his own orders and his orders for a friend, and from about 6 units his card, his partner price, is under the Floor. True where `code` is a
   -R account whose owner the book or the pricing snapshot, which trails it, names a partner: either one, the safe side */
export function partnerResale(book, product, code) {
  if (typeof code !== "string" || !POSITION_ENGINE.isBucket(code)) return false;
  const owner = POSITION_ENGINE.ownerCode(code), snap = book && book.pricing && book.pricing.byProduct && book.pricing.byProduct[product || "salt"];
  return ((book && book.state && book.state.partners) || []).includes(owner) || ((snap && snap.partners) || []).includes(owner);
}
/* 05 Dec 2026 (his decision): WHAT AN ORDER IS PRICED AT WHERE NO FIGURE IS TYPED, on the account it books to: a partner's order for a friend the
   middle price heldFor holds it to (friendAt, never under the Floor), else the owner's own card (cardAt). The Accept card, a resize's refill and the
   Counter's amendment read this one copy, so a friend's order is never refilled at his partner price */
export function priceFor(book, product, qty, party, day) {
  const h = heldFor(book, product, qty, party, day);
  if (h && h.held === "friend") return { card: h.floor, cardNote: "their friend price at " + qty + " unit", friend: true };
  return PRICING_ENGINE.cardAt(book && book.pricing, POSITION_ENGINE.ownerCode(party), product || "salt", qty);
}
/* the mark a row's figure is held to, for the one-off flag's words: "partner" on a partner's own account, held to his price at every size;
   "friend" on his -R from the friend day, read on the row's own date (05 Dec 2026) */
const heldOf =(book, row) => { const h = row && heldFor(book, row.product || "salt", +row.qty, row.customer, row.date || null); return h && h.held ? h.held : null; };

/* ---- what a party pays: flag 2 below and the card's "usual" read this one copy (S11 11.1) ---- */
/* Only rows that actually MOVED count as history. A pending row is an intention: nothing was
   paid and nothing went out, so it is not evidence of what a party pays. This matters here
   and not in theory: CC5-OKR's pending RM80 sits on the book undated, and counting it made
   his four RM90 orders look like a party with no standing rate at all. */
/* 08 Sep 2026: SINCE v540 EVERY PENDING ROW IS DATED, so "has a date" no longer means "moved".
   The status is the ruler: a Pending row (nothing paid, nothing out) is not history. */
const committedSales = (book) => (book.sales || []).filter((s) => !s.cancelled && POSITION_ENGINE.txStat(s).order !== "Pending");
/* A GIFT IS NOT A PRICE ANYONE PAID, and it is the GOODWILL MARK that says so, not the total.
   This tested `s.total > 0` alone, which was right when a free unit was written at total nought
   (s103 still is) and has been inert since s031 in July, because the book's convention became
   total = COST, settled by settledRM with goodwill true. So every giveaway has been entering
   these two sets at the inventory rate as though the customer had paid it: measured on the live
   book, CJ4-BJ's median read RM68 against a real RM70 and CS6-BS RM107 against RM107.50.
   The zero test stays beside it, because a row at nought is still not a price and one of them
   pulled salt's observed low to RM0, which made the low-side check unfireable (round six).
   Both filters are fixed together: v407's own lesson was that fixing one and not its twin
   leaves the fault live on the other side. */
/* 10 Nov 2026 (his ask D): NOR IS A ONE-OFF, a price he let stand outside the band on one order with his reason (row.oneOff): it is not what the
   book trades at nor what they usually pay, so the product's range (flag 1), their own rates (flag 2, the card's usual) and Salt Admin's readings
   of both leave it out. */
const aPriceSomeonePaid = (s) => !s.goodwill && !s.oneOff && isNum(s.total) && s.total > 0 && isNum(s.qty) && s.qty > 0;
/* v407, round seven: the party's own set takes the same two filters as the product's range. v406
   added the zero-total filter to the observed range and not to the party's own history, so one free
   unit still dragged a party's median down: CS6-BS read RM 108.50 against a real RM 110, which
   misfires at a rate they have actually paid and stays silent 10.9% adrift. Same rule, both sets.
   v611: THE PERSON, NOT THE CODE: `who` is the owner, and their bucket's rows count as theirs. */
const theirPaidRows = (book, who, p) => committedSales(book).filter((s) => POSITION_ENGINE.ownsCode(who, s.customer) && prodOf(s) === p && aPriceSomeonePaid(s));
export function theirRates(book, who, p) {
  return theirPaidRows(book, who, p).map((s) => (s.total) / s.qty).sort((a, b) => a - b);
}
/* A party's last few prices on one book, newest first: the same committed, paid-for rows theirRates reads, so the Counter's
   pre-send reading and the drafter's flag 2 see one history. Superseded replacement-cost advice is not in it. */
export function recentRates(book, who, p, n = 5) {
  return theirPaidRows(book, who, p)
    .map((s) => ({ date: s.date || null, rate: round(POSITION_ENGINE.txGoods(s) / s.qty) }))
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || ""))).slice(0, n);
}
const medianOf = (xs) => (xs.length % 2 ? xs[(xs.length - 1) / 2] : (xs[xs.length / 2 - 1] + xs[xs.length / 2]) / 2);
/** What a customer typically pays for a product, and where this row's rate sits against it: the card's "usual". */
export function usualFor(book, row) {
  const who = POSITION_ENGINE.ownerCode(row.customer), p = prodOf(row);
  const theirs = theirRates(book, who, p);
  if (!theirs.length) return { who, rate: null, orders: 0 };
  const mid = medianOf(theirs), rate = isNum(row.total) && row.qty > 0 ? row.total / row.qty : null;
  const off = rate != null && mid > 0 ? (rate - mid) / mid : null;
  return { who, rate: round(mid), orders: theirs.length, uniform: theirs.every((r) => Math.abs(r - theirs[0]) < 0.005),
    off: off == null ? null : round(off * 100, 1), dir: off == null ? null : (Math.abs(off) < 0.0005 ? "level" : (off > 0 ? "above" : "below")),
    /* the same line flag 2 draws at, so the card's tone and the drafter's flag agree about what is far */
    far: off != null && theirs.length >= 2 && Math.abs(off) >= 0.10 };
}

/* ---- the comparisons an entry cannot make against itself --------------------------- */
/* `onDay` (05 Dec 2026, Fable's whole-diff review): the day a Correction or a Modification leaves the row on, for the hold alone, where the row
   handed in carries no date of its own (its synth carries none, so the replay test below never matches the row it restates) */
export function flagsFor(entry, row, book, priced, onDay) {
  const flags = [];
  const p = prodOf(row);
  const qty = row.qty;
  /* v502: the rate and the floor are read on the GOODS: the delivery charge inside the total is
     not a price paid for salt, so it comes out before anything is compared. */
  const total = isNum(row.total) ? row.total : row.total;
  const rate = (isNum(total) && isNum(qty) && qty > 0) ? total / qty : null;
  /* A PURCHASE IS NOT A SALE and most of what follows is meaningless on one. The floor is a
     SELLING floor, "below cost" is circular when the row IS the cost, and a supplier has no
     buying history to compare against. The first version ran all of it on both and told me a
     RM700 restock was RM300 under floor, which is the kind of flag that teaches a reader to
     stop reading them. */
  const isSale = !row.supplier;
  const committed = committedSales(book);

  /* 1. THE RATE AGAINST THE PRODUCT'S WHOLE OBSERVED RANGE. This is the RM115 oil check, and
        it is first because it is the one that would have caught it: RM115 against a book whose
        oil had never left the RM6 to RM13 band. A factor rather than a fixed band, so it
        scales with whatever the product actually trades at. */
  const seen = committed.filter((s) => prodOf(s) === p && aPriceSomeonePaid(s))
    .map((s) => (s.total) / s.qty);
  /* 08 Sep 2026: gated on isSale like every check after it. `seen` holds SALE rates, and this
     one comparison ran on a lot too, so a RM 40 lot read "less than half the lowest rate". */
  if (isSale && rate != null && seen.length >= 3) {
    const lo = Math.min(...seen), hi = Math.max(...seen);
    if (rate > hi * 2) flags.push(`RM ${round(rate)}/unit is more than double the highest ${p} rate this book has ever carried (RM ${round(hi)}). Check the figure before approving.`);
    else if (rate < lo / 2) flags.push(`RM ${round(rate)}/unit is less than half the lowest ${p} rate on the book (RM ${round(lo)}).`);
  }

  /* 2. THE RATE AGAINST THIS PARTY'S OWN HISTORY. The CC5-OKR case: RM80 against a party who
        had paid RM90 every time.
        MEASURED AGAINST THE MEDIAN, NOT AGAINST PERFECT UNIFORMITY. The first version fired
        only when every prior rate was identical, which meant one odd order switched the check
        off for that party for ever. A median with a tolerance keeps working, and says plainly
        that it is a typical rate rather than a rule. */
  const party = row.customer || row.supplier;
  /* v611: THE PERSON, NOT THE CODE. A resale books to the bucket, and the bucket is the associate's own,
     so their history and their credit are read across the code and the bucket and named by the
     associate. The replay check below keeps the exact code, because the fold's guard compares it. */
  const who = isSale ? POSITION_ENGINE.ownerCode(party) : party;
  const theirs = isSale ? theirRates(book, who, p) : [];
  if (rate != null && theirs.length >= 2) {
    const mid = medianOf(theirs);
    if (mid > 0 && Math.abs(rate - mid) / mid >= 0.10) {
      const uniform = theirs.every((r) => Math.abs(r - theirs[0]) < 0.005);
      flags.push(uniform
        ? `${who} has paid RM ${round(mid)}/unit on every one of their ${theirs.length} orders of ${p}; this one is RM ${round(rate)}.`
        : `${who} typically pays about RM ${round(mid)}/unit for ${p} across ${theirs.length} orders; this one is RM ${round(rate)}, ${round(Math.abs(rate - mid) / mid * 100, 1)}% ${rate > mid ? "above" : "below"} that.`);
    }
  }

  /* 3. AGAINST THE LIVE FLOOR, which moves with the cost and is the reason a printed floor is
        refused anywhere on this desk. Sales only: there is no floor on what you pay a supplier.
        v385: THE FLOOR STOPPED MEANING THIN MARGIN AND THIS SENTENCE IS THE ONLY PLACE ANYONE
        FINDS OUT. The markup leg is gone, so floorTotal is the cost leg alone and a row AT the
        floor now earns nothing whatever: it returns the goods, the run out and the stated
        charge for his time, and not a ringgit above them. The old wording said "under the
        delivered floor" and left the reader to supply a meaning that had just changed under it,
        which on a screen whose whole product is the flags is the worst place to be quietly out
        of date. Removing the leg moves no ask on either book, so this refusal line IS the
        change rather than a caption on it.
        AND IT NAMES WHICH FLOOR. RM10 separates delivered from collected where RM50 used to,
        so "the floor" now reads as one thing when it is two. */
  /* 04 Dec 2026 (his decision): a partner's own row is held to his partner price at every size (heldFor), and says so */
  const fl = isSale ? heldFor(book, p, qty, row.customer, row.date || onDay || null) : null;
  if (fl && isNum(total) && total < fl.floor - 0.005) {
    /* v502: ONE FLOOR; since 05 Oct 2026 it is COGS times the size, no leak in it. Delivery is a figure on the order,
       taken out of the total before this comparison, and his time is not charged. */
    const at = fl.exact ? "" : ` (read at ${fl.at} unit, the nearest carded size)`;
    /* 25 Nov 2026: a blended cost says the units it was read over (floorFor's `newest`) */
    const off = isNum(fl.newest) ? `off ${newestUnits(fl.newest)}` : "off the latest lot";
    const made = isNum(fl.time) && fl.time > 0
      ? `the goods at COGS, purchase plus freight ${off}, and RM ${round(fl.time)} for your time`
      : `the goods at COGS, purchase plus freight ${off}`;
    /* 19 Oct 2026: THE FLOOR IS THE PRICE FLOOR, NOT THE COST. It is the cost rounded up to the next RM 5, so the flag names the
       Floor for the comparison and the exact cost (costTotal) where it says what the order costs. The carded-size road holds
       the Floor alone and says only what it is made of. */
    const costs = isNum(fl.cost) ? `the order costs RM ${round(fl.cost)} to take out: ${made}; the Floor is that${fl.adds ? ` plus ${fl.adds},` : fl.nrs ? ` plus ${+(fl.nrs * 100).toFixed(1)}% for the units that left unpaid,` : ""} rounded up to the next RM 5` : `the Floor is ${made}, rounded up to the next RM 5`;
    if (fl.held === "partner") flags.push(`RM ${round(total)} for the goods is RM ${round(fl.floor - total)} under their partner price of RM ${round(fl.floor)}: their schedule at this size, never under COGS${isNum(fl.cost) ? ` (RM ${round(fl.cost)} for this order)` : ""}.`);
    /* 05 Dec 2026 (his decision): a partner's order for a friend, held to the middle price at its size */
    else if (fl.held === "friend") flags.push(`RM ${round(total)} for the goods is RM ${round(fl.floor - total)} under their friend price of RM ${round(fl.floor)}: ${PRICING_ENGINE.medianAt(book.pricing, p, qty) != null ? "the Median Price" : "the board's price"} at this size${total < fl.trueFloor - 0.005 ? `, and under the Floor of RM ${round(fl.trueFloor)}` : ""}.`);
    else flags.push(`RM ${round(total)} for the goods is RM ${round(fl.floor - total)} under the Floor of RM ${round(fl.floor)}${at}: ${costs}.`);
  }

  /* 4. BELOW COST. Separate from the floor because it is a different fact and the book has
        actually done it: the RM6 oil resell of 11 Aug. */
  /* v407, round seven: a cost typed on the full order sheet reached the row and not this flag,
     which priced off the inventory, so an under-water row drew no flag and the prose beside it called
     it profitable while the card's own KPI grid printed the opposite number. The row's own stated
     cost wins where there is one, because that is what every margin on the row is measured
     against once it lands. */
  /* v496: the row's cost is absolute; the unit figure is the engine's derivation, and the inventory's figure is already per unit. */
  const ownCost = isNum(row && row.cost) ? POSITION_ENGINE.txUnitCost(row, priced.cost) : (isNum(priced.cost) ? priced.cost : null);
  if (isSale && ownCost != null && rate != null && rate < ownCost) {
    flags.push(`This sells at RM ${round(rate)}/unit against a cost of RM ${round(ownCost)}${isNum(row && row.cost) ? " stated on the row itself" : (priced && priced.basis ? (priced.basis.lots ? `, COGS off ${newestUnits(priced.basis.units)}` : ", COGS off the latest purchase") : " from the inventory")}: it loses money on every unit.`);
  }

  /* 5. A BLENDED SHELF. The cost given is an average and the row may in truth draw two lots. */
  if (priced.mayBlend) {
    flags.push(`The inventory spans more than one lot rate, so RM ${round(priced.cost)}/unit is the inventory average rather than the lot this row draws. Check the blend before approving.`);
  }

  /* 6. A PARTY THIS BOOK DOES NOT KNOW. Checked against the right list for the direction: the
        roster names customers, and a supplier is known by having supplied before. Getting this
        wrong told me SA5-BTR, who has sold the desk almost everything on the inventory, had "no
        committed salt order", which is true and completely beside the point. */
  if (party) {
    if (isSale) {
      const roster = (book.state && book.state.roster) || [];
      if (!roster.includes(party)) flags.push(`${party} is not on the roster. A new party needs a code and a directory entry before this row is committed.`);
      else if (!theirs.length) flags.push(`${who} has no committed ${p} order on the book, so there is no rate of theirs to compare this against.`);
    } else {
      const suppliers = new Set((book.purchases || []).map((x) => x.supplier).filter(Boolean));
      if (!suppliers.has(party)) flags.push(`${party} has never supplied this desk before. Check the code before approving.`);
    }
  }

  /* 6b. A ROW THIS ONE WOULD REPLAY (v526). The fold refuses an entry that matches a row on the
        book by party, date, size and total unless the phone asked and the entry says it is a
        second order. Either way the match is named here, so the approval reads it. */
  {
    const key = isSale ? "customer" : "supplier";
    /* the FULL total, as the fold compares it (fold.mjs, the replay guard): `total` here is the
       goods after delivery, and a twin with delivery inside was missed on the phone and then
       refused at the fold as a replay (08 Sep 2026) */
    /* V4a: and the product, as the fold's guard compares it: a row of another book is never a replay */
    const twin = (book[isSale ? "sales" : "purchases"] || []).find((x) => x[key] === party && (x.product || "salt") === (row.product || "salt") && (x.date || null) === (row.date || null) && +x.total === +row.total && +x.qty === +qty);
    if (twin) {
      flags.push((entry && entry.payload && entry.payload.second)
        ? `This matches ${twin.rid || "a row"} on the book by party, date, size and total, and the entry says it is a SECOND order: the fold will take it as one.`
        : `This matches ${twin.rid || "a row"} on the book by party, date, size and total and is not marked a second order, so the fold will refuse it as a replay. If it is a second order, reject this and enter it again, answering yes.`);
    }
  }

  /* 7. AN ADVANCE, and whether it sits at the retail credit cap. Reported rather than judged:
        the cap lives in the master's RULES, which is configuration and not mirrored here. */
  /* against the row's FULL total: the customer owes the delivery charge too (08 Sep 2026) */
  /* v626: THE ENGINE'S ADVANCE, the units handed over less what was paid in cash AND in kind, which is what
     Receivables and the credit cap read. Cash alone called every settlement in kind unpaid: s139, settled by
     CS6-BS's reward, said "1 unit goes out with RM 110 unpaid" on three cards, and CN6-WM's two corrections of
     14 Sep said half a unit each on rows paid in full. */
  const owed = POSITION_ENGINE.txAdvance(row);
  if (owed > 0.005) {
    flags.push(`This is an ADVANCE: ${row.deliveredQty} unit goes out with RM ${round(owed)} unpaid. Check it against ${who}'s credit cap.`);
  }
  /* 7b. MORE THAN THE ORDER, either way. A correction is flagged for this (checkCorrection) and a
        new row was not, so RM 900 cash on a RM 100 order and 50 unit out on an order of 5 drafted
        without a word (08 Sep 2026). */
  /* v626: A NEW ROW ONLY. An amendment says it already (checkCorrection, and a Modification's own two lines), and once a
     correction's figures became the row as it will stand, this said every overpayment on it twice. */
  const amending = !!(entry && entry.payload && entry.payload.mode === "amend");
  /* v738: what an order is worth to the customer is the goods and the delivery together, the engine's txOwed */
  const owedNew = isNum(row.total) ? POSITION_ENGINE.txOwed(row) : NaN;
  if (!amending && isNum(row.cash) && isNum(owedNew) && row.cash > owedNew + 0.005)
    flags.push(`RM ${round(row.cash)} is paid on an order of RM ${round(owedNew)}: RM ${round(row.cash - owedNew)} more than it is worth. Check the figures.`);
  if (!amending) { const movedU = isSale ? row.deliveredQty : row.receivedQty;
    if (isNum(qty) && isNum(movedU) && movedU > qty + 0.005)
      flags.push(`${movedU} unit ${isSale ? "goes out" : "arrives"} on an order of ${qty} unit. Check the figures.`); }

  /* 8. A STALE SNAPSHOT prices the row off a inventory that has since moved. */
  if (book.pricing && book.version && book.pricing.v && book.pricing.v !== book.version) {
    flags.push(`The pricing snapshot was taken at ${book.pricing.v} but the mirror is at ${book.version}, so the cost and floors here may be stale.`);
  }

  return flags;
}

/* PLAN 4 (16 Oct 2026, Fable's review): WHAT AN UNDO LEAVES FOR HIM TO KNOW, said on Counter Admin's sheet and as the draft's flags.
 * A refund is never closed by an undo: one the row would no longer owe after it is said, and stays open until he removes it by hand.
 * A handover undone after a count of its book is said too: the shelf takes the units back, and the count may not have held them. */
export function undoNotes(book, row, u) {
  const out = [], st = (book && book.state) || {}, after = Object.assign({}, row, u.fields || {});
  for (const k of Object.keys(u.fields || {})) if (u.fields[k] === null) delete after[k];
  const stale = POSITION_ENGINE.refundStale((book && book.customerRefunds) || st.customerRefunds || [], after);
  if (stale > 0.009) out.push(`An open refund of RM ${round(stale)} on ${row.rid} is more than the row is paid past once this is undone. The undo does not close it: remove it by hand in the book if it is not owed.`);
  const units = +(+(row.deliveredQty || 0) - (+(after.deliveredQty || 0))).toFixed(4);
  const counted = (st.COUNT_ON || {})[prodOf(row)];
  if (units > 0.0009 && counted && u.move && u.move.date && String(counted) >= String(u.move.date))
    out.push(`A count of this book on ${counted} came after this handover of ${round(units)} unit. Undoing it puts the units back on the shelf, which that count may not have held.`);
  return out;
}

/* ---- the row ----------------------------------------------------------------------- */
/* Built to the shape the master's own arrays use, because the commit run folds it in verbatim.
 * A PENDING order carries THE DAY IT WAS AGREED (v540, 08 Sep 2026). It used to carry no date,
 * on the belief that a dated row draws stock and books revenue; it does not. The desk reads
 * Pending, stock and revenue from cash and deliveredQty (txStat in engine/position.mjs), so a
 * dated row with nothing paid and nothing moved is Pending and counts nowhere. Since v487 no
 * undated row may stand on the ledger, and the first two pending orders approved after it
 * failed the gate on exactly that. The agreed date is what the phone typed. */
/* 05 Oct 2026 (A4): a lot's Payment, Receipt and Default, the Workbench's purchase kinds. Linked and Rewarded stay refused. */
const BUY_KINDS = ["Payment", "Receipt", "Default"];
/* 4 Nov 2026 (his yes, after the ledger conventions): A NEW SALE IS A SITE ORDER. Record's form stopped taking one at v1389; the Desk's queue and the laptop's
   still did (two on 03 Nov 2026, road desk). The queue's roads (the drafter's pass, its dry run and tools/drafts.mjs --from-queue) refuse a new sale with no site
   order behind it and no Salt Admin request; draftRow, the law, is unchanged. A purchase, a gift, a redemption and a change to a booked row go on as before. */
/* 21 Nov 2026 (item 2, every sale has its order): A NEW SALE WITH NO SITE ORDER BEHIND IT says so on its card, frozen with the draft's flags: the
   recovery road (Salt Admin's sale with D1 sale_recovery on) or an older queued entry. The row is listed on the Ledger check until it is imported. */
export const NO_ORDER_FLAG = "No site order names this sale: it is listed on the Ledger check until it is paid, handed over and brought in as an older sale's order.";
export const QUEUE_SALE_REFUSAL = "a new sale is a site order now: place it with Order for them on Salt Admin";
/* from the day he said so: an entry stamped earlier was queued under the old rule and is still drafted, never dropped (the watermark's own rule) */
export const QUEUE_SALE_SINCE = "2026-11-04";
export function queueSaleFault(entry) {
  const pay = entry && entry.payload;
  if (!pay || (pay.mode != null && pay.mode !== "new") || String(pay.direction || "").toUpperCase() !== "SELL") return null;
  if (typeof entry.at === "string" && entry.at.slice(0, 10) < QUEUE_SALE_SINCE) return null;
  return entry.orderId || entry.makerRequest ? null : QUEUE_SALE_REFUSAL;
}
/* 01 DEC 2026, THE CONTACT LOG (the Vendors plan, Part 3): a note on a party or a delivery mark on a lot (an `edit` row; engine/position.mjs contactFault, contactDraftRow). The row is the contacts row the fold files
   (the kind beside it), keyed by its `at`, never by a rid; the check is the engine's own, the one the Worker ran, and the fold runs it again on the book it folds into. It moves no stock, no sale and no cash. A read that
   carries no lots cannot check a mark's lot, so a mark is refused there rather than let through unchecked. */
export function contactEditRow(entry, pay, book) {
  const E = POSITION_ENGINE;
  if (!E.klDayOf(entry.at)) return { skip: "a note or a mark needs the moment it was asked for" };
  const fault = E.contactFault(pay, { roster: (book.state && book.state.roster) || [], purchases: Array.isArray(book.purchases) ? book.purchases : null });
  if (fault) return { skip: fault };
  const mark = pay.kind === "lotMark", row = E.contactDraftRow(entry.at, pay);
  return {
    collection: "edit",
    row,
    flags: [],
    reasoning: mark ? `Files a delivery mark on ${pay.lot} from ${pay.party} in the contact log. It moves no stock, no sale and no cash on a row.`
      : `Files a note on ${pay.party} in the contact log${pay.next ? `, to follow up on ${pay.next}` : ""}. It moves no stock, no sale and no cash on a row.`,
  };
}
/* 11 NOV 2026, THE PRICE BAND'S VERSION 2: HIS MARKET SWITCH AND A RE-ANCHORED MEDIAN POINT (an `edit` row; engine/position.mjs marketEditEntry).
   The day it takes effect from is the KL day he asked. A point is struck off the snapshot: its multiple is his price over the COGS Floor at the size
   (floorBase, what every point is a multiple of), so the row he approves holds the multiple; the flag says what the walk then quotes there and
   what it quoted. Outside the band (under the Floor or over the Ceiling at the size) it needs his reason, his answer D; arithmetic only.
   08 Dec 2026 (the interim Hold): on a book with the three curves the walk holds his price itself, whatever a lot costs, and the multiple is
   a record. The preview strikes the new point by its multiple, which on the same snapshot's Floor is his price to the sen, so it quotes what
   the approved point will; the points already on the snapshot's rule keep their prices through withPoints. */
export function marketEditRow(entry, pay, book) {
  const product = String(pay.product || "salt"), snap = ((book.pricing || {}).byProduct || {})[product], I = snap && snap.inputs;
  const R = I && I.policy && I.policy.tierRule;
  if (!R || !R.band || !R.market) return { skip: `${product} has no market move to switch or re-anchor` };
  const from = POSITION_ENGINE.klDayOf(entry.at);
  if (!from) return { skip: "a market edit needs the moment it was asked for" };
  /* 18 Dec 2026 (the dynamic Median, his decision of 13 Dec): from the rule's since the switch is demand and stock alone; the base follows lots either way */
  const dyn = !!(R.dynamic && R.dynamic.since && from >= String(R.dynamic.since));
  if (pay.kind !== "anchor") {
    const on = pay.kind === "marketOn";
    return { collection: "edit", row: { kind: pay.kind, product, from, at: entry.at }, flags: [],
      reasoning: dyn ? (on ? `Switches the ${product} market back on from ${from}: demand and stock add again from the next publish, each up to RM 15 at 1 unit on an unusual day. The Median still follows lot cost over 28 days.`
          : `Switches the ${product} market off from ${from}: demand and stock add nothing at the next publish. The Median still follows lot cost over 28 days, a partner's and the Floor unchanged.`)
        : on ? `Switches the ${product} market move back on from ${from}: it climbs from nought, 5 points a day at most, towards what stock says.`
        : `Switches the ${product} market move off from ${from}: every ${product} price goes back to the plain Median at the next publish, a partner's and the Floor unchanged.` };
  }
  const q = +pay.q, price = +pay.price;
  if (!(q > 0) || !PRICING_ENGINE.onGrid(q, PRICING_ENGINE.gridOf(R))) return { skip: `${pay.q} is not a size ${product} is ordered in` };
  if (q > 12.5 + 1e-9) return { skip: "a Median point is set at 12.5 units or under" };   /* 13 Nov 2026, as makerMarket refuses (Fable's re-check) */
  if (!(price > 0) || Math.abs(price / 5 - Math.round(price / 5)) > 1e-9) return { skip: "a Median point is a price in steps of RM 5" };
  let K, plain, fb;
  /* 18 Dec 2026: a point is his price at scale 1 (1 unit at RM 125), so it is struck and held to the band with the day's scale left out, as the move is */
  try { K = PRICING_ENGINE.costStack(I.cost); plain = Object.assign({}, I.policy); delete plain.market; delete plain.dynamic; fb = PRICING_ENGINE.floorBase(q, K, plain); }
  catch (e) { return { skip: "the pricing snapshot could not be read, so the point was not struck" }; }
  if (!(fb > 0)) return { skip: "the COGS Floor at that size could not be read" };
  const was = PRICING_ENGINE.driftAt(q, K, plain, 0), x = +(price / fb).toFixed(6);
  const now = PRICING_ENGINE.driftAt(q, K, Object.assign({}, plain, { tierRule: PRICING_ENGINE.withPoints(R, [[q, x]]) }), 0);
  if (!was || !now) return { skip: "the Median at that size could not be read" };
  const side = price < was.floor - 0.009 ? "under" : price > was.ceiling + 0.009 ? "over" : null;
  const why = typeof pay.why === "string" ? pay.why.trim() : "";
  if (side && !(why.length >= 3 && why.length <= 120 && !/[<>]/.test(why))) return { skip: `RM ${price} is ${side === "under" ? "under the Floor of RM " + was.floor : "over the Ceiling of RM " + was.ceiling} at ${q} unit${dyn && side === "over" ? ", at scale 1" : ""}: a point outside the band needs his reason` };
  const flags = [`The Median at ${q} unit goes from RM ${was.set} to RM ${now.set}${Math.abs(now.set - price) > 0.009 ? ` (the walk quotes RM ${now.set} for RM ${price}: the rate never rises with size, and the margin never falls under a smaller size's)` : ""}; every size between its neighbouring points moves with it, and every customer's price rides on it.`];
  /* 18 Dec 2026 (the dynamic Median): on a day whose scale is not 1, what the point quotes today too, struck with his price as the approved point is */
  const f = I.policy.dynamic && +I.policy.dynamic.f > 0 && Number.isFinite(+I.policy.dynamic.f) ? +I.policy.dynamic.f : 1;
  let td = null;
  if (Math.abs(f - 1) > 1e-9) {
    try { const P = Object.assign({}, I.policy); delete P.market; td = PRICING_ENGINE.driftAt(q, K, Object.assign(P, { tierRule: PRICING_ENGINE.withPoints(R, [[q, x, price]]) }), 0); } catch (e) { td = null; }
    if (td) flags[0] += ` That is at scale 1, when 1 unit is RM 125; today every size is x ${f.toFixed(3)}, so it quotes RM ${td.set} there.`;
  }
  if (side) flags.push(`Outside the band: RM ${Math.abs(+(price - (side === "under" ? was.floor : was.ceiling)).toFixed(2))} ${side} the ${side === "under" ? "Floor" : "Ceiling"}, his reason: ${why}. It shows on Pricing every day until he changes it.`);
  const row = { kind: "anchor", product, from, at: entry.at, q, price, x };
  if (side) row.outside = { side, why };
  return { collection: "edit", row, flags,
    /* 18 Dec 2026 (Opus's H1): on the dynamic Median a point no longer holds whatever a lot costs; it is scaled each day with every size */
    reasoning: dyn ? `Re-anchors the ${product} Median at ${q} unit from ${from}: RM ${price} at scale 1, when 1 unit is RM 125. Each day the scale moves it with every size, so it follows lot cost over 28 days, and demand and stock while the market is on${td ? `; today it quotes RM ${td.set}` : ""}. The Floor there, or the walk's margin lift over the smaller sizes, still lifts it where either rises over it. On today's COGS Floor of RM ${+fb.toFixed(2)} that is ${x.toFixed(4)} times it, kept as a record.`
      : `Re-anchors the ${product} Median at ${q} unit from ${from}: RM ${price}, which it holds whatever a lot costs (since 08 Dec 2026), unless the Floor there, or the walk's margin lift over the smaller sizes (both read the lot), rises over it. On today's COGS Floor of RM ${+fb.toFixed(2)} that is ${x.toFixed(4)} times it, kept as a record.` };
}
export function draftRow(entry, book) {
  const pay = entry && entry.payload;
  if (!pay || typeof pay !== "object") return { skip: "the entry carries no payload the desk can read" };
  /* ONE DATE GATE FOR EVERY MODE: a count, loss, loan, gift, redemption and the rest read pay.date unchecked, so an
   * impossible day (2026-02-30) drafted, was approved and reached the fold. */
  if (pay.date != null && pay.date !== "" && !DATE_RE.test(String(pay.date))) return { skip: `the date is not a date in YYYY-MM-DD: ${pay.date}` };
  /* THE REASON HAS TO NAME THE ACTUAL CASE. This once answered "amends an existing row" for
     every mode that was not `new`, so an ADDID, which registers a party and amends nothing,
     was reported as an amendment. That reads as a bug in the entry rather than a category the
     drafter does not handle, and it is the reason a person reads before deciding what to do. */
  /* AMENDMENTS ARE DRAFTED FROM 20 Aug 2026, AND THE RULE THEY REPLACE WAS RIGHT WHEN WRITTEN.
   * It said "which row it amends is a judgement", and that was true of an amendment arriving as
   * free text with nothing identifying its target. It stopped being true when the phone's Amend
   * tab started making you TAP a specific open order and sending the desk's own ovKey for it:
   * the judgement is now made by the person making it, before the entry is ever queued.
   *
   * FULFILMENT, CANCELLATION AND, FROM 24 Aug 2026, MODIFICATION. All three are mechanical once
   * the row is named: a Modification's payload carries newQty and newTotal exactly as a
   * Fulfilment's carries cash and kg, so "what changed" is no longer free text either, it is a
   * figure typed against a specific tapped order. What is left to judge is whether the NEW
   * figure is sound, and that is exactly what flagsFor already answers for a brand new row: the
   * rate against the product's range, against the party's own history, against the live floor,
   * below cost. Running the same comparisons on a restated rate is what closed the 20 Aug gap
   * (docs/CLOUD_FOLD.md and the changelog record it): a Modification that restated an order to
   * 5 unit for RM50, RM10 a unit against salt that has never gone below RM46, reached the fold
   * with nothing beside it but a person reading it, because a Modification did not go through
   * the gate. It does now. Linked and Rewarded stay refused: neither has a phone form that
   * captures a figure to check, only a judgement about which other row or which award applies.
   *
   * IT DOES NOT COMPUTE THE RESULT, and that is the important restraint. The fold's applyAmend
   * is layered, careful logic: a pending lot that stops being pending, a partial receipt, the
   * inTransit flag that exists so a deposit cannot walk a whole lot into the cost basis. A
   * second copy of it here would drift from the first the day either changed. So what is
   * drafted, and therefore what is approved, is the IDENTIFICATION and the FIGURES: is this the
   * right row, and is that what happened to it (or, for a Modification, what it would become).
   * The fold applies it where the desk is. */
  if (pay.mode === "amend") {
    const kind = String(pay.kind || "");
    if (kind !== "Fulfilment" && kind !== "Cancellation" && kind !== "Modification" && kind !== "Correction"
      && !BUY_KINDS.includes(kind)) {
      return { skip: `this is a ${kind || "nameless"} amendment, and what changed is a judgement rather than which row, so it is left for a person` };
    }

    /* A CORRECTION IS THE ONLY AMENDMENT THAT CAN TARGET ANY ROW, so it takes its branch above
       the open-order lookup rather than through it. Every other kind amends an order that is
       still running, and the OPEN snapshot is the right place to find one. A correction fixes
       what a row SAYS about itself, and a row is as often wrong once it is settled as while it
       is live: 118 of the 125 rows on this book are closed, and none of them could be reached
       at all before this. It reads the full book, which readBook already loads. */
    if (kind === "Correction") {
      const fields = (pay.fields && typeof pay.fields === "object" && !Array.isArray(pay.fields)) ? pay.fields : null;
      if (!fields) return { skip: "this correction carries no fields to set" };
      let found = findRow(book, pay.rid || pay.orderKey);
      /* 21 Nov 2026 (item 3A, Fable's M2): an entry carries its order's rid; where that row is cancelled and this is no revival, the key it was queued under
         names the row, as it did before entries carried a rid (and as a Fulfilment's target falls back below) */
      if (pay.rid && pay.orderKey && found.row && found.row.cancelled && !reviving(fields)) { const byKey = findRow(book, pay.orderKey); if (byKey.row) found = byKey; }
      if (found.err) return { skip: found.err };
      const target = found.row;
      const isSale = found.collection === "sales";
      const partyKey = isSale ? "customer" : "supplier";
      /* 06 Oct 2026: A CANCELLED ROW TAKES ONE CORRECTION, ITS REVIVAL, and only a clean one: cancelled off and the date
         cleared together, with nothing paid against it (a paid cancel raised a refund, and reviving it would count the
         money twice) and no goods out. Anything else on a cancelled row is still a judgement. */
      const revival = !!target.cancelled && reviving(fields);
      if (target.cancelled && !revival) {
        return { skip: `the row at ${target.rid || pay.orderKey} is cancelled, and correcting a cancelled row is a judgement about whether it should be revived` };
      }
      if (revival) {
        const kept = isSale ? POSITION_ENGINE.txPaid(target) : POSITION_ENGINE.poCash(target);
        const out = isSale ? POSITION_ENGINE.txEffDeliv(target) : POSITION_ENGINE.poRecvUnits(target);
        if (kept > 0.009) return { skip: `the row at ${target.rid || pay.orderKey} is cancelled with RM ${round(kept)} paid against it, which is a refund owed, not an order to revive` };
        if (out > 0.009) return { skip: `the row at ${target.rid || pay.orderKey} is cancelled with ${round(out)} unit already moved, which contradicts a revival` };
      }

      const chk = checkCorrection(fields, book, target, isSale);
      if (chk.errs.length) return { skip: chk.errs.join("; ") };
      /* 10 Nov 2026 (his ask D): THE ONE-OFF MARK RIDES BESIDE THE FIELDS, never among them (it is not a field a correction form may set): the mark
         an amendment outside the band carries with his reason, or null where the amendment brings the row back inside it. A sale's alone, and
         only in the shape the tap makes (engine/oneoff.mjs). */
      if (pay.oneOff !== undefined && (!isSale || (pay.oneOff !== null && !markOk(pay.oneOff))))
        return { skip: isSale ? "the one-off mark on this correction is not one the desk makes" : "a one-off marks a sale's price, and this row is a purchase" };
      /* plan 4 (16 Oct 2026): AN UNDO is the newest move on the row and exactly the figures undoing it sets, or it is not drafted */
      let undone = null;
      if (pay.undo != null) {
        undone = Number.isInteger(pay.undo) ? POSITION_ENGINE.undoOf(target, pay.undo) : { fault: "it names no step" };
        if (undone.fault) return { skip: "the undo was refused: " + undone.fault };
        if (!POSITION_ENGINE.undoSame(undone.fields, fields)) return { skip: "the undo was refused: it does not set what undoing that move sets; read the row again" };
      }
      /* 18 Nov 2026 (order changes, version 4): a take-back is drafted only on the row it was measured on (engine/expect.mjs) */
      { const ex = expectFault(target, pay.expect); if (ex) return { skip: "the take-back was refused: " + ex }; }
      /* 16 Oct 2026 (plan 3): a row joining a trip holds the trip together with the rows already on it (one buyer, one day, a book once,
         one delivery); its siblings joining in the same tap are held together by the Worker before any is queued, and by the fold */
      /* Fable's review of 16 Oct 2026: and a row already on a trip whose correction moves its delivery, buyer, day or book is held to the
         same rule, so a second delivery cannot reach a trip by Correct a row */

      const flags = chk.flags.slice();
      const after = chk.after;
      const product = after.product || "salt";
      const priced = isSale ? cogsFor(book, product, after.date || target.date) : { cost: null, mayBlend: false };

      /* THE CORRECTED ROW GETS THE SAME COMPARISONS A NEW ONE DOES. A correction can change the
         product, the size and the price, which between them are every input the rate flags read.
         Running them on the RESULT is the whole reason this goes through the gate instead of
         straight onto the book, and it is the same argument that put Modification through it on
         24 Aug: what is approved is the row as it will stand, not the edit that produced it. */
      /* v611: THE ACCOUNT A ROW SITS ON CAN MOVE WITHOUT BEING NAMED. An R2 books to the associate's bucket, so a
         correction that leaves the associate as it is still moves a row filed on the plain code into the bucket,
         and one that clears the R2 with no buyer returns it to the associate's code. The field list reads the
         buyer and would not say so, so the card does, by the same rule the fold applies. */
      const bookedAfter = !isSale ? null
        : (after.stream === "R2" && after.assoc) ? POSITION_ENGINE.bookR2({}, partyKey, after.assoc, null)[partyKey]   /* the writer itself, not a second copy of it */
        : (target.rev === "R2" && !after.assoc) ? (after.party || POSITION_ENGINE.ownerCode(target[partyKey])) : null;
      const moveLine = (bookedAfter && bookedAfter !== target[partyKey])
        ? `It moves the row from ${target[partyKey]} to ${bookedAfter}${POSITION_ENGINE.isBucket(bookedAfter) ? ", the associate's resale account, where an R2 books since v611" : ""}.` : "";
      const tripOn = fields.trip !== undefined ? fields.trip : target.trip;
      if (isSale && tripOn != null && (fields.trip != null || ["delivery", "party", "date", "product", "assoc", "stream"].some((k) => k in fields))) {
        const sim = Object.assign({}, target, { trip: tripOn });
        for (const [k, v] of Object.entries(fields)) { if (k === "party") continue; if (v === null) delete sim[k]; else if (v !== undefined) sim[k] = v; }
        /* the account the row books to as the fold will file it (an R2's party is its downstream buyer, never the account; Fable's re-check) */
        sim.customer = bookedAfter || after.party || target.customer;
        const tf = POSITION_ENGINE.tripFault((book.sales || []).filter((s) => s && s !== target && s.trip === tripOn).concat([sim]));
        if (tf) return { skip: tf };
      }
      if (isSale) {
        /* v626: THE FIGURES AS THE ROW WILL STAND, settledRM with them. Taken off the row before the patch, a correction
           settling an advance in kind was flagged as the advance it settles, and one cancelling a redemption (s152) as a
           fresh one. */
        const synth = { customer: bookedAfter || after.party, qty: +after.qty, total: +after.total, cash: +after.cash || 0, settledRM: +after.settledRM || 0, deliveredQty: +after.deliveredQty || 0 };
        /* v611: the delivery charge travels with the row, or the rate flags read it on the total, which v606 took off every
           other surface: s151, RM 130 with RM 30 delivery, read "19.3% above" a RM 109 median its RM 100 of goods sits under */
        if (isNum(after.delivery) && after.delivery > 0.005) synth.delivery = +after.delivery;
        if (product !== "salt") synth.product = product;
        for (const f of flagsFor(entry, synth, book, priced, after.date || target.date || null)) flags.push(f);
      }
      /* THE EFFECTIVE FIGURES, NOT THE RAW FIELDS. txPaid is cash plus what was settled in
         kind, and txEffDeliv folds the settled and advanced units in; raw cash misses every
         in-kind settlement, and s010 (cash 0, settledRM 80) proved it by raising nothing when
         its total was corrected below what had actually been paid. */
      /* v626: EACH NAMES THE CORRECTED FIGURE, SO EACH WAITS FOR THAT FIGURE TO BE CORRECTED, and a sale is measured as it
         will stand, since the same correction can restate what was paid or handed over. s139 stood 45 sen overpaid until a
         correction set its settlement to RM 110, and that card said its unchanged RM 117.5 was under RM 117.95 paid. A lot
         is measured on the row it corrects: what it holds paid stays its cash when its total moves (engine/apply.mjs, 25 Nov 2026),
         so a lot paid in full and raised owes the difference, which the card says. */
      const changed = (f) => chk.changes.some((c) => c.field === f);
      const paid = isSale ? POSITION_ENGINE.txPaid(after) : POSITION_ENGINE.poCash(target);
      const movedQty = isSale ? POSITION_ENGINE.txEffDeliv(after) : POSITION_ENGINE.poRecvUnits(target);
      /* 25 Nov 2026 (the review): a lot's cash set lower on Record in the same Correction is what it then holds paid */
      const lotPaid = !isSale && changed("cash") ? (+after.cash || 0) : paid;   /* a cleared cash reads as nothing, as the writer reads it */
      /* 06 Oct 2026: ON A SALE THE DIFFERENCE IS A REFUND THE FOLD RAISES (the engine's refundOnOverpay), so a close at what
         was handed over or an amendment under what they paid is approved like any row, and the card says what opens */
      const owedAfter = isSale && isNum(after.total) ? +after.total + (isNum(after.delivery) ? +after.delivery : 0) : null;
      if (isSale && (changed("total") || changed("delivery")) && owedAfter != null && owedAfter < paid - 0.005) {
        flags.push(`The corrected row comes to RM ${round(owedAfter)}, under the RM ${round(paid)} already paid: the fold raises a refund payable to the customer for RM ${round(paid - owedAfter)}, open and Now until it is returned (paidOn in the book).`);
      } else if (!isSale && changed("total") && isNum(after.total) && after.total < lotPaid - 0.005) {
        flags.push(`The corrected total of RM ${round(after.total)} is under the RM ${round(lotPaid)} already paid against this row.`);
      } else if (!isSale && changed("total") && !changed("cash") && isNum(after.total) && paid > 0.009 && paid >= (+target.total || 0) - 0.009 && after.total > paid + 0.005) {
        flags.push(`The lot was paid in full at RM ${round(paid)}; at RM ${round(after.total)} it owes RM ${round(after.total - paid)}.`);
      }
      if (changed("qty") && isNum(after.qty) && after.qty < movedQty - 0.005) {
        flags.push(`The corrected quantity of ${round(after.qty)} unit is under the ${round(movedQty)} unit already ${isSale ? "handed over" : "received"}.`);
      }
      if (chk.changes.some((c) => c.field === "total") && after.total > 0.005 && target.unpriced && after.unpriced !== false) {
        flags.push("This row is marked unpriced, and this sets a real total, so the fold clears the unpriced flag with it: a row with an agreed figure is priced by definition.");
      }
      if (!isSale && target.pending && after.pending !== false
        && chk.changes.some((c) => c.field === "cash" || c.field === "receivedQty")) {
        flags.push("This lot is marked pending, which means nothing has moved, and this records money or stock against it. Untick pending if it is no longer agreed-only.");
      }
      if (chk.changes.some((c) => c.field === "product") && isSale && priced.cost != null && isNum(target.cost) && Math.abs(priced.cost - POSITION_ENGINE.txUnitCost(target, priced.cost)) > 0.005) {
        flags.push(`The row carries RM ${round(POSITION_ENGINE.txUnitCost(target, priced.cost))}/unit of cost from its old product. ${product} costs RM ${round(priced.cost)}/unit, ${priced.source}, so this row's margin moves when it is recosted.`);
      }

      if (revival) flags.push(`Revives a cancelled ${isSale ? "order" : "lot"}: ${round(target.qty)} unit for RM ${round(target.total)} is on the book again.`);
      if (pay.oneOff) flags.push(oneOffFlag(pay.oneOff, isSale ? heldOf(book, { customer: bookedAfter || after.party || target.customer, product, qty: +after.qty, date: after.date || target.date }) : null));
      else if (pay.oneOff === null && target.oneOff) flags.push(ONE_OFF_CLEARED);
      if (undone) for (const n of undoNotes(book, target, undone)) flags.push(n);

      const words = chk.changes.map((c) => `${c.field} from ${c.from == null ? "unset" : c.from} to ${c.to == null ? "cleared" : c.to}`);
      const row = {
        rid: target.rid || null,
        qty: target.qty, total: target.total, cash: target.cash != null ? target.cash : 0,
        date: target.date || null, product: prodOf(target), changes: chk.changes,
      };
      row[partyKey] = target[partyKey];

      return {
        collection: found.collection,
        row,
        reasoning: [
          undone ? `Undoes the newest move on the row, step ${undone.i} of its trail${undone.move.date ? `, booked ${undone.move.date}` : ""}, which the fold marks undone.` : "",
          `Correction against ${target[partyKey]}'s ${isSale ? "order" : "lot"} of ${round(target.qty)} unit for RM ${round(target.total)}${target.date ? ` dated ${target.date}` : ", pending and undated"}${target.rid ? ` (${target.rid})` : ""}.`,
          `Sets ${words.join(", ")}.`,
          moveLine,
          "It moves no cash and no stock: it changes what the row says about itself.",
          "The row is not rewritten here. The fold applies the patch, so there is one definition of what a correction does rather than two.",
        ].filter(Boolean).join(" "),
        flags,
        amends: target.rid || pay.orderKey,
        amendKind: kind,
      };
    }

    const key = pay.orderKey;
    const open = (book.state && book.state.OPEN) || null;
    /* 09 Sep 2026: THE RID NAMES THE ROW, read off the book itself; the open-order snapshot by key
       is the fallback for an entry queued before rids existed. Two identical CS6-BS orders of 07 Sep
       shared one key, so the snapshot held one of them under it, the draft named the key, the fold
       refused it as matching two rows, and neither twin could be fulfilled from the phone. The row
       is shaped with the engine's own ledgerRow, which is what the snapshot entries are. */
    let t = null;
    if (pay.rid) {
      const found = findRow(book, pay.rid);
      if (found.row && !found.row.cancelled && POSITION_ENGINE.openable(POSITION_ENGINE.ledgerRow(found.row, found.collection === "purchases" ? "B" : "S", "salt")))
        t = Object.assign(POSITION_ENGINE.ledgerRow(found.row, found.collection === "purchases" ? "B" : "S", "salt"), { key: POSITION_ENGINE.ovKey(found.row) });
    }
    if (!t) {
      if (!key) return { skip: "this amendment names no order, so which row it amends is still a judgement" };
      if (!open || !open.byKey) {
        return { skip: "the mirror carries no open-order snapshot, so the target row cannot be confirmed. Reseed the mirror and it will draft" };
      }
      t = open.byKey[key];
      /* 02 Dec 2026 (Fable's review of the Bill fix): OPEN is derived and lags a row the tap booked into the Book at once, so a row it does not
         list yet is read off the book's own sales by its key, the same sole live row findRow names (twins still refused), and only while open */
      if (!t) {
        const found = findRow(book, key), lr = found.row && !found.row.cancelled ? POSITION_ENGINE.ledgerRow(found.row, found.collection === "purchases" ? "B" : "S", "salt") : null;
        if (lr && POSITION_ENGINE.openable(lr)) t = Object.assign(lr, { key: POSITION_ENGINE.ovKey(found.row) });
      }
      if (!t) {
        return { skip: `no OPEN order on the book matches ${key}. It has been settled or cancelled since the phone listed it, or it was folded already` };
      }
    }
    const dir2 = t.dir === "B" ? "BUY" : "SELL";
    if (BUY_KINDS.includes(kind) && dir2 !== "BUY") return { skip: `a ${kind.toLowerCase()} is a purchase movement, and this row is a sale` };

    /* A MODIFICATION IS A DIFFERENT SHAPE FROM A FULFILMENT: it carries newQty/newTotal rather
       than cash/kg, and nothing moves, so it takes its own branch rather than forcing the
       cash/moved reading below to mean two different things. */
    if (kind === "Modification") {
      const newQty = isNum(pay.newQty) ? +pay.newQty : null;
      const newTotal = isNum(pay.newTotal) ? +pay.newTotal : null;
      if (newQty == null || newTotal == null || newQty <= 0) {
        return { skip: "this modification carries no new quantity and total to restate to" };
      }
      if (newTotal < 0) return { skip: "a modification cannot restate to a negative total" };
      const isSale = dir2 === "SELL";
      const product = t.pr || "salt";
      const priced = isSale ? cogsFor(book, product, t.d) : { cost: null, mayBlend: false };
      /* THE SAME COMPARISONS A NEW ROW GETS, run on the RESTATED rate rather than a fresh one.
         This is the check that was missing on 17 Aug: nothing put the new RM10/unit beside the
         product's RM46-and-up range before it reached the fold. flagsFor is the one place those
         comparisons live, so it is reused rather than re-written here. */
      const synth = { qty: newQty, total: newTotal, cash: t.cash, deliveredQty: t.mv || 0 };
      synth[isSale ? "customer" : "supplier"] = t.p;
      if (product !== "salt") synth.product = product;
      const flags = isSale ? flagsFor(entry, synth, book, priced, t.d || null) : [];
      if (newTotal < (t.cash || 0) - 0.005) {
        flags.push(`The new total of RM ${round(newTotal)} is less than the RM ${round(t.cash || 0)} already paid against this order.`);
      }
      if (newQty < (t.mv || 0) - 0.005) {
        flags.push(`The new quantity of ${round(newQty)} unit is less than the ${round(t.mv || 0)} unit already moved against this order.`);
      }
      if (open && open.v && book.version && open.v !== book.version) {
        flags.push(`The open-order snapshot was taken at ${open.v} but the mirror is at ${book.version}, so the terms it is restating from may be stale.`);
      }
      const rate = newQty > 0 ? newTotal / newQty : null;
      const reasoning = [
        `Modification against ${t.p}'s ${isSale ? "order" : "lot"} of ${round(t.q)} unit for RM ${round(t.t)}${t.d ? ` agreed ${t.d}` : ", pending and undated"}.`,
        `Restates it to ${round(newQty)} unit for RM ${round(newTotal)}, RM ${round(rate)}/unit.`,
        (isSale && priced.cost != null) ? `Costed at RM ${round(priced.cost)}/unit from ${priced.source}, so ${round((newTotal - priced.cost * newQty) / newTotal * 100, 1)}% margin on the new terms.` : "",
        "The row itself is NOT recomputed here: the Book applies it when it is approved, so there is one definition of what a modification does rather than two.",
      ].filter(Boolean).join(" ");

      /* Shaped like a row so the Approve panel needs no special case for what it shows: the
         TARGET as it stands today, WITH the proposed new figures beside it. */
      const row = { qty: t.q, total: t.t, cash: t.cash, date: t.d || null, newQty: round(newQty), newTotal: round(newTotal) };
      row[isSale ? "customer" : "supplier"] = t.p;
      if (t.pr) row.product = t.pr;

      return {
        collection: isSale ? "sales" : "purchases",
        row, reasoning, flags,
        amends: t.rid || key,
        amendKind: kind,
      };
    }

    const cash = isNum(pay.cash) ? +pay.cash : 0;
    const moved = isNum(pay.kg) ? +pay.kg : 0;
    const when = pay.date || null;
    const isMove = kind === "Fulfilment" || kind === "Payment" || kind === "Receipt";
    /* 1 Nov 2026: a negative figure is refused here as on the new-row road; the fold would lower the row's cash or units by it */
    if (cash < 0 || moved < 0) return { skip: "cash and units moved cannot be negative" };
    /* 19 Dec 2026 (handed over and paid in one tap): a Fulfilment may say how its units went, in the handover's closed list, as a Correction's field does */
    if (isMove && pay.handover != null && pay.handover !== "" && !HANDOVER.includes(pay.handover)) return { skip: `handover is delivered or collected, not ${pay.handover}` };
    if (isMove) {
      if (cash < 0.005 && moved < 0.005) {
        return { skip: `this ${kind.toLowerCase()} moves neither cash nor stock, so there is nothing to apply` };
      }
      if (kind === "Payment" && moved > 0.005) return { skip: "a payment moves no units: a receipt books an arrival" };
      if (kind === "Receipt" && cash > 0.005) return { skip: "a receipt moves no cash: a payment books money out" };
    }
    if (kind === "Default" && (cash > 0.005 || moved > 0.005)) return { skip: "a default moves neither cash nor stock" };
    if (kind === "Default" && (+t.mv || 0) > 0.009) {
      return { skip: `this lot has received ${round(+t.mv)} unit, so it cannot be recorded as a supplier default: a default means nothing arrived` };
    }
    if ((isMove || kind === "Default") && !when) return { skip: "something moved on this amendment but it carries no date, and dating it is a judgement" };

    /* Shaped like a row so the Approve panel needs no special case: it is the TARGET as it
       stands today, which is what has to be recognised before the change is agreed to. */
    const row = { qty: t.q, total: t.t, cash: t.cash, date: t.d || null };
    row[dir2 === "BUY" ? "supplier" : "customer"] = t.p;
    if (t.pr) row.product = t.pr;

    const oweRM = +(t.oweRM || 0), oweUnits = +(t.oweUnits || 0);
    const flags = [];
    /* THE COMPARISONS AN AMENDMENT CANNOT MAKE AGAINST ITSELF, which is the same idea as the
       flags on a new row: everything here is the entry measured against the order it targets. */
    if (kind === "Default") {
      flags.push(`Marks the lot as never delivered: the RM ${round(t.cash || 0)} already paid becomes a recoverable, not inventory, and the lot leaves the cost basis.`);
    } else if (isMove) {
      if (cash > oweRM + 0.005) {
        flags.push(`This pays RM ${round(cash)} against RM ${round(oweRM)} outstanding, so RM ${round(cash - oweRM)} more than the order is owed.`
          + (dir2 === "SELL" ? ` The fold raises a refund payable to the customer for it, open and Now until it is returned (paidOn in the book).` : ""));
      }
      if (moved > oweUnits + 0.005) {
        flags.push(`This hands over ${round(moved)} unit against ${round(oweUnits)} still to move, so ${round(moved - oweUnits)} unit more than the order calls for.`);
      }
      if (t.d && when && when < t.d) {
        flags.push(`Dated ${when}, which is before the order's own date of ${t.d}.`);
      }
      if (cash >= oweRM - 0.005 && moved >= oweUnits - 0.005) {
        flags.push(`This SETTLES the order in full: nothing is left outstanding after it.`);
      }
    } else {
      if (t.cash > 0.005 || t.mv > 0.005) {
        flags.push(`This order has already had RM ${round(t.cash)} and ${round(t.mv)} unit against it. Cancelling a row that has moved is not the same as cancelling one that has not.`);
      }
      if (dir2 === "SELL" && (+t.cash || 0) > 0.009 && !((+t.mv || 0) > 0.009)) {
        flags.push(`Cancels with RM ${round(t.cash)} paid: the fold raises a refund payable to the customer for it, open and Now until it is returned (paidOn in the book).`);
      }
    }
    if (open.v && book.version && open.v !== book.version) {
      flags.push(`The open-order snapshot was taken at ${open.v} but the mirror is at ${book.version}, so what is outstanding here may be stale.`);
    }

    const left = isMove
      ? `Leaves RM ${round(Math.max(0, oweRM - cash))} and ${round(Math.max(0, oweUnits - moved))} unit outstanding.`
      : kind === "Default" ? "The lot is marked as never delivered and leaves the cost basis." : "The order is withdrawn and counts nowhere.";
    const reasoning = [
      `${kind} against ${t.p}'s ${dir2 === "BUY" ? "lot" : "order"} of ${round(t.q)} unit for RM ${round(t.t)}${+t.dv > 0 ? " with RM " + round(t.dv) + " delivery, RM " + round(+t.t + +t.dv) + " owed" : ""}`,
      t.d ? `agreed ${t.d}.` : "which is pending and undated.",
      isMove
        ? `RM ${round(cash)} and ${round(moved)} unit move on ${when}, against RM ${round(oweRM)} and ${round(oweUnits)} unit outstanding. ${left}`
        : left,
      "The row itself is NOT recomputed here: the Book applies it when it is approved, so there is one definition of what a fulfilment does rather than two.",
    ].join(" ");

    return {
      collection: dir2 === "BUY" ? "purchases" : "sales",
      row, reasoning, flags,
      amends: t.rid || key,
      amendKind: kind,
    };
  }
  /* ---- THE BOOKKEEPING ENTRIES (20 Aug 2026) ------------------------------------------
   * A count, a loss, a lost sale and a party registration. None of them is a row in sales or
   * purchases, which is why migrations/0005 had to widen `collection` before any of this could
   * be stored. The desk's own applyOverlay already applies the first three exactly as the fold
   * will, so nothing here is invented: it is the same treatment, made permanent.
   *
   * WHAT IS BEING APPROVED IS NOT THE FACT, IT IS WHAT THE FACT MEANS. He looked at the inventory;
   * that is not in dispute. What the tap is for is seeing the drift with the part that matters
   * attached, which on 20 Aug was that a count of zero against a roll of 8.05 included SIX UNIT
   * somebody had already paid for. Read as ordinary shrinkage it would have missed that. */
  if (pay.mode === "count") {
    const prod = pay.product || "salt";
    const q = isNum(pay.qty) ? +pay.qty : (isNum(pay.kg) ? +pay.kg : null);
    if (q == null || q < 0) return { skip: "a count needs a quantity. Zero is a valid count; nothing is not" };
    const when = pay.date || null;
    if (!when) return { skip: "a count needs the date it was taken, and dating it is a judgement" };

    const snap = (book.state && book.state.OPEN) || null;
    const pos = (snap && snap.position && snap.position[prod]) || null;
    const flags = [];
    let drift = null;
    if (pos && isNum(pos.onHand)) {
      drift = round(q - pos.onHand);
      if (Math.abs(drift) < 0.005) {
        flags.push(`The book says ${round(pos.onHand)} and you counted the same. Nothing is unaccounted for, which is the first time that can be said since the last count.`);
      } else {
        flags.push(`The book says ${round(pos.onHand)} and you counted ${round(q)}: ${drift > 0 ? "+" : ""}${drift} unit unaccounted for. A COUNT ALWAYS WINS, so this becomes the inventory and the gap books as shrinkage across every unit sold.`);
      }
      /* THE PART THAT IS NOT SHRINKAGE. Stock owed out is paid for and belongs to somebody. */
      if (drift != null && drift < -0.005 && isNum(pos.owedOut) && pos.owedOut > 0.005) {
        flags.push(`${round(pos.owedOut)} unit of this inventory is OWED OUT and already paid for. If the count is right, that stock is not there to deliver, which is a different problem from shrinkage and a worse one.`);
      }
      if (q < 0.005 && isNum(pos.promised) && pos.promised > 0.005) {
        flags.push(`Counting zero against ${round(pos.promised)} unit of promises means every open order on the book is unmeetable until a lot lands.`);
      }
    } else {
      flags.push("The mirror carries no position for this product, so the difference could not be worked out. The count still stands; the comparison does not.");
    }
    const since = snap && snap.countedOn && snap.countedOn[prod];
    return {
      collection: "count",
      row: { product: prod, qty: q, date: when, was: pos ? pos.onHand : null, drift },
      flags,
      reasoning: `Counted ${round(q)} unit of ${prod} by hand on ${when}`
        + (pos ? `, against ${round(pos.onHand)} on the book: a difference of ${drift > 0 ? "+" : ""}${drift}.` : ".")
        + (since ? ` The last count was ${since}.` : "")
        + " A count wins over the ledger, and the fold sets the stated stock and moves COUNT_ON to this date.",
    };
  }

  if (pay.mode === "loss") {
    const prod = pay.product || "salt";
    const q = isNum(pay.kg) ? +pay.kg : (isNum(pay.qty) ? +pay.qty : null);
    if (q == null || !(q > 0)) return { skip: "a loss needs a quantity that actually left the inventory" };
    const when = pay.date || null;
    if (!when) return { skip: "a loss needs a date, and dating it is a judgement" };
    const why = String(pay.why || "").trim();
    if (!why) return { skip: "a loss needs a reason. Without one it is indistinguishable from shrinkage, which the plug already carries" };

    const pos = ((book.state && book.state.OPEN && book.state.OPEN.position) || {})[prod] || null;
    const flags = [];
    if (pos && isNum(pos.onHand)) {
      if (q > pos.onHand + 0.005) {
        flags.push(`This is ${round(q)} unit against a inventory the book puts at ${round(pos.onHand)}. Losing more than you hold means the inventory figure is already wrong, and a COUNT would say more than this entry can.`);
      } else if (pos.onHand > 0.005 && q / pos.onHand >= 0.25) {
        flags.push(`That is ${round(q / pos.onHand * 100, 1)}% of the inventory.`);
      }
    }
    return {
      collection: "loss",
      row: { date: when, product: prod, kg: q, why, note: pay.note || null },
      flags,
      reasoning: `${round(q)} unit of ${prod} left the inventory without a sale on ${when}: ${why}.`
        + " It draws stock and books no revenue, so it lands in selfUseLog and raises the effective cost of everything else.",
    };
  }

  /* ---- A LOAN, EITHER WAY (v527, Part B step 9). Salt borrowed from a party lands on the
   * inventory and is owed back in kind; salt lent to a party leaves it and is owed back. The
   * loan book has carried both since v518; until now a loan was entered on his word in a Code
   * session. Measured here against the position and the party's open loans, never priced. */
  if (pay.mode === "loan") {
    const prod = pay.product || "salt";
    const party = pay.party || null;
    if (!party) return { skip: "a loan names the party it is with" };
    const roster = (book.state && book.state.roster) || [];
    const direction = String(pay.direction || "").toLowerCase();
    if (direction !== "in" && direction !== "out") return { skip: "a loan is in (borrowed from them) or out (lent to them)" };
    /* v589, HIS RULING OF 11 SEP 2026: A LOAN CAN BE CASH, and is repaid in what was lent. A cash loan is
       ringgit that changed hands: it moves the cash flow and no salt, so it is measured against nothing
       on the inventory, and it carries no product. */
    if (pay.form === "cash") {
      const rm = isNum(pay.rm) ? +pay.rm : null;
      if (rm == null || !(rm > 0)) return { skip: "a cash loan needs the ringgit that changed hands" };
      const whenC = pay.date || null;
      if (!whenC) return { skip: "a loan needs the date it changed hands" };
      const flagsC = [];
      if (!roster.includes(party)) flagsC.push(`${party} is not on the roster. A new party needs a code and a directory entry before this is committed.`);
      const openC = ((book.state && book.state.loans) || []).filter((l) => l && l.party === party && l.status !== "settled" && l.form === "cash");
      if (openC.length) flagsC.push(`${party} already has ${openC.length} open cash loan${openC.length === 1 ? "" : "s"} on the book. This one is beside ${openC.length === 1 ? "it" : "them"}, not a settlement.`);
      return {
        collection: "loan",
        row: { date: whenC, party, direction, form: "cash", valueKg: null, valueRM: +rm.toFixed(2), status: "open", product: null, note: pay.note || null },
        flags: flagsC,
        reasoning: (direction === "in" ? `Borrowed RM ${rm.toFixed(2)} in cash from ${party} on ${whenC}, owed back in cash.` : `Lent RM ${rm.toFixed(2)} in cash to ${party} on ${whenC}, owed back in cash.`)
          + " It moves the cash flow while it is open and no inventory. The fold appends it to the loan book.",
      };
    }
    const q = isNum(pay.kg) ? +pay.kg : (isNum(pay.qty) ? +pay.qty : null);
    if (q == null || !(q > 0)) return { skip: "a loan needs the units that changed hands" };
    const when = pay.date || null;
    if (!when) return { skip: "a loan needs the date it changed hands" };
    const pos = ((book.state && book.state.OPEN && book.state.OPEN.position) || {})[prod] || null;
    const flags = [];
    if (!roster.includes(party)) flags.push(`${party} is not on the roster. A new party needs a code and a directory entry before this is committed.`);
    if (direction === "out" && pos && isNum(pos.onHand) && q > pos.onHand + 0.005) {
      flags.push(`This lends ${round(q)} unit against an inventory the book puts at ${round(pos.onHand)}. Lending more than you hold means the inventory figure is already wrong.`);
    }
    const open = ((book.state && book.state.loans) || []).filter((l) => l && l.party === party && l.status !== "settled" && !l.preOpening);
    if (open.length) {
      const inn = open.filter((l) => l.direction === "in").reduce((a, l) => a + (+l.valueKg || 0), 0), out = open.filter((l) => l.direction !== "in").reduce((a, l) => a + (+l.valueKg || 0), 0);
      flags.push(`${party} already has ${open.length} open loan${open.length === 1 ? "" : "s"} on the book: ${inn ? round(inn) + " unit borrowed from them" : ""}${inn && out ? ", " : ""}${out ? round(out) + " unit lent to them" : ""}. This one is beside those, not a settlement.`);
    }
    return {
      collection: "loan",
      row: { date: when, party, direction, form: "salt", valueKg: q, valueRM: null, status: "open", product: prod, note: pay.note || null },
      flags,
      reasoning: (direction === "in" ? `Borrowed ${round(q)} unit of ${prod} from ${party} on ${when}, owed back in kind.` : `Lent ${round(q)} unit of ${prod} to ${party} on ${when}, owed back in kind.`)
        + (direction === "in" ? " It lands on the inventory while open and counts nowhere once settled." : " It leaves the inventory and is drawn against loans until settled.")
        + " The fold appends it to the loan book and rolls the stated inventory.",
    };
  }

  /* ---- A REPAYMENT (v595, his ruling of 11 Sep 2026): a loan is repaid in what was lent, in part or in full.
   * The entry names the loan by its rid; the amount is units for a salt loan and ringgit for a cash loan.
   * More than is owing is refused, since interest is not a repayment. Paid off, the loan settles. */
  if (pay.mode === "repay") {
    const rid = pay.loan || null;
    if (!rid) return { skip: "a repayment names the loan it repays" };
    const loan = ((book.state && book.state.loans) || []).find((l) => l && l.rid === rid);
    if (!loan) return { skip: `no loan ${rid} is on the book` };
    if (loan.status === "settled") return { skip: `loan ${rid} is already settled` };
    const cashL = loan.form === "cash";
    const amt = cashL ? (isNum(pay.rm) ? +pay.rm : null) : (isNum(pay.kg) ? +pay.kg : null);
    if (amt == null || !(amt > 0)) return { skip: cashL ? "a repayment of a cash loan needs the ringgit" : "a repayment of a salt loan needs the units" };
    const when = pay.date || null;
    if (!when) return { skip: "a repayment needs the date it was made" };
    const paid = (loan.repaid || []).reduce((a, x) => a + (+(cashL ? x.rm : x.kg) || 0), 0);
    const owed = +((cashL ? +loan.valueRM : +loan.valueKg) - paid).toFixed(2);
    if (amt > owed + 0.005) return { skip: `this repays ${amt} against ${owed} still owing on ${rid}; interest is not a repayment` };
    const left = +(owed - amt).toFixed(2), settles = left < 0.005;
    const flags = [];
    const pos = ((book.state && book.state.OPEN && book.state.OPEN.position) || {})[loan.product || "salt"] || null;
    if (!cashL && loan.direction === "in" && pos && isNum(pos.onHand) && amt > pos.onHand + 0.005)
      flags.push(`This returns ${round(amt)} unit against an inventory the book puts at ${round(pos.onHand)}.`);
    const what = cashL ? `RM ${amt.toFixed(2)}` : `${round(amt)} unit of ${loan.product || "salt"}`;
    return {
      collection: "repayment",
      row: { loan: rid, party: loan.party, direction: loan.direction, form: cashL ? "cash" : "salt", date: when,
        kg: cashL ? null : amt, rm: cashL ? amt : null, left, settles, product: cashL ? null : (loan.product || "salt"), note: pay.note || null },
      flags,
      reasoning: (loan.direction === "in" ? `Repays ${what} to ${loan.party} against the loan of ${loan.date}` : `${loan.party} repays ${what} against the loan of ${loan.date}`)
        + (settles ? ", which settles it." : `, leaving ${cashL ? "RM " + left.toFixed(2) : round(left) + " unit"} owing.`)
        + (cashL ? " It moves the cash flow and no inventory." : (loan.direction === "in" ? " The salt leaves the inventory." : " The salt comes back onto the inventory.")),
    };
  }

  if (pay.mode === "lost") {
    const prod = pay.product || "salt";
    const q = isNum(pay.kg) ? +pay.kg : (isNum(pay.qty) ? +pay.qty : null);
    if (q == null || !(q > 0)) return { skip: "a lost sale needs the quantity that was wanted" };
    const when = pay.date || null;
    if (!when) return { skip: "a lost sale needs a date" };
    const why = String(pay.why || "").trim();
    if (!why) return { skip: "a lost sale needs a reason, or it teaches nothing about why it was lost" };

    const pos = ((book.state && book.state.OPEN && book.state.OPEN.position) || {})[prod] || null;
    const flags = [];
    /* THE ONE COMPARISON WORTH MAKING: was it lost for want of stock, which is a buying
       decision, or for some other reason, which is a pricing or a relationship one. */
    if (pos && isNum(pos.onHand) && pos.onHand < q) {
      flags.push(`The inventory held ${round(pos.onHand)} against ${round(q)} wanted, so this was lost for want of stock rather than on price. That is a restock signal, not a pricing one.`);
    }
    return {
      collection: "lostDemand",
      row: { date: when, product: prod, party: pay.party || null, kg: q, rm: isNum(pay.total) ? +pay.total : 0, why, note: pay.note || null },
      flags,
      reasoning: `${round(q)} unit of ${prod} was wanted on ${when}`
        + (pay.party ? ` by ${pay.party}` : " by a walk-up")
        + (isNum(pay.total) && pay.total > 0 ? ` at RM ${round(pay.total)}` : "")
        + ` and not supplied: ${why}.`
        + " It moves no stock and no cash; it is evidence for restock sizing and for what the price is doing.",
    };
  }

  if (pay.mode === "addid") {
    const code = String(pay.code || "").trim().toUpperCase();
    if (!code) return { skip: "a registration needs a code" };
    if (!/^[A-Z]{1,3}\d{0,2}[A-Z0-9-]*$/.test(code)) {
      return { skip: `"${code}" does not look like a desk code. They run like CA4-DAM or SP7-PUD` };
    }
    const kind = String(pay.kind || "customer");
    const parent = pay.parent || null;
    if (kind === "bucket" && !parent) return { skip: "a bucket sits under a party, and which party is a judgement" };
    if (pay.geo != null && !geoFiled(pay.geo)) return { skip: geoOf(pay.geo) ? "the point given for the place has no locality beside it" : "the point given for the place is not in Malaysia" };   // v633
    /* v645: the starting figure chosen at Add ID, for each product since v646, checked against the book's products: a % lift
       from -0.3 to +0.3 on a book with a Set Price (21 Oct 2026), and nothing on any other */
    const products = (book.state && book.state.PRODUCTS) || {};
    const tierLine = (t) => Object.keys(t).map((p) => `${(products[p] && products[p].name) || p} ${t[p]}`).join(", ");
    if (pay.tiers != null) {
      const ruleB = (p) => (((((book.pricing || {}).byProduct || {})[p] || {}).inputs || {}).policy || {}).tierRule || null;
      const driftB = (p) => PRICING_ENGINE.pctBook(ruleB(p));
      const ps = (typeof pay.tiers === "object" && !Array.isArray(pay.tiers)) ? Object.keys(pay.tiers) : [];
      if (!ps.length) return { skip: "a starting % names no product" };
      for (const p of ps) {
        if (!products[p]) return { skip: `${p} is not a product on this book` };
        /* a book with a Set Price starts on a figure he picks (18 Oct 2026: a % lift; 21 Oct 2026: -0.3 to +0.3); any other book takes none */
        /* 10 Nov 2026: the range is the book's own, salt's band -1 to +1 */
        if (!(driftB(p) && PRICING_ENGINE.driftOk(pay.tiers[p], ruleB(p)))) return { skip: driftB(p) ? `${pay.tiers[p]} is not a % from ${PRICING_ENGINE.rangeSay(ruleB(p)).plain} (${PRICING_ENGINE.rangeSay(ruleB(p)).num})` : `${pay.tiers[p]} is not held per customer on this book` };
      }
      if (!["customer", "reseller", "referral"].includes(kind)) return { skip: `a ${kind} holds no starting %` };
    }

    const roster = (book.state && book.state.roster) || [];
    const associates = (book.state && book.state.associates) || [];
    const flags = [];
    /* v570: AN APPOINTMENT AND A REGISTRATION ARE TWO ACTS ON ONE COLLECTION, and only one of
       them is a duplicate when the code is already known. A party is registered when they first
       buy and appointed when he decides, which is months apart on this book, so an appointment
       naming a code the roster already holds is the ordinary road and not a fault. What IS a
       duplicate here is appointing an associate twice, and the fold refuses that outright. */
    const stream = POSITION_ENGINE.ADDID_APPOINTS[kind] || null;
    /* 19 Oct 2026: a starting % with no unit is the old form's (-1 to +1); the fold drops it, as it drops one stamped before the switch */
    /* 10 Nov 2026: and a salt figure sent as "pct" is from the form before the band: the unit a figure travels with is its book's (the engine's unitOk) */
    const tierRuleOf = (p) => (((((book.pricing || {}).byProduct || {})[p] || {}).inputs || {}).policy || {}).tierRule || null;
    if (pay.tiers && Object.keys(pay.tiers).some((p) => !PRICING_ENGINE.unitOk(tierRuleOf(p), pay.unit))) flags.push(`The starting % carries no unit, so it is from the old form: the fold drops it and ${code} starts on the Median Price at 0%.`);
    if (roster.includes(code) && !stream) {
      flags.push(`${code} is ALREADY on the roster. Folding this would list the party twice, and the desk walks the roster to build its own tables.`);
    }
    if (stream && associates.includes(code)) {
      flags.push(`${code} is ALREADY an associate, so this appointment would be refused at the fold.`);
    }
    if (parent && !roster.includes(parent)) {
      flags.push(`The parent ${parent} is not on the roster either, so this bucket would hang off nothing.`);
    }
    /* R3 (plan version 6): the associate whose join link brought them; their first week counts toward that associate's step */
    const introducer = typeof pay.introducer === "string" && pay.introducer ? pay.introducer.trim().toUpperCase() : null;
    if (pay.introducer != null && !introducer) return { skip: "an introducer is an associate's code" };
    if (introducer && kind !== "customer") return { skip: "only a customer is brought in by an associate" };
    if (introducer && !associates.includes(introducer) && !(((book.state && book.state.INTRODUCTIONS) || []).some((e) => e && e.by === introducer)))
      flags.push(`${introducer} is not on the associate bench, so the fold files no first week for ${code}.`);
    else if (introducer && POSITION_ENGINE.standDown(book.sales, introducer))   /* 30 Nov 2026: a stood-down associate brings no one in */
      flags.push(`${introducer} stood down as an associate on ${POSITION_ENGINE.standDown(book.sales, introducer)}, so the fold files no first week for ${code}.`);
    /* THE STANDING IS THE POINT, so the reasoning says what it changes rather than only that a
       code joined a list. He approves the ROW, and on this row the row is a rule change: the
       credit cap, the reward hurdle and which table the party is counted on all move with it. */
    /* v610, his ruling of 13 Sep 2026: every appointment mints the -R account, on either stream */
    const resell = POSITION_ENGINE.appointBucket(kind, code);
    const appointBits = stream
      ? ` It APPOINTS them an associate on the ${stream} stream: ${stream === "R2"
          ? "a sale they resell is credited to them"
          : "a sale stays with the buyer and their introduction is credited beside it"}${resell ? `, and ${resell} joins the roster as their resell account, which holds what they buy to sell on` : ""}.`
        + " Their credit cap moves from the retail one to the associate one, their turnover hurdles to the associate hurdle, and they leave the customer reward table for the network bench."
      : "";
    return {
      collection: "roster",
      row: Object.assign({ code, kind, parent, note: pay.note || null }, geoOf(pay.geo) ? { geo: geoOf(pay.geo) } : {}, pay.tiers ? { tiers: { ...pay.tiers } } : {}, pay.tiers && (pay.unit === "pct" || pay.unit === "band") ? { unit: pay.unit } : {}, introducer ? { introducer } : {}),
      flags,
      reasoning: `${stream && roster.includes(code) ? "Appoints" : "Registers"} ${code} as a ${kind}${parent ? ` under ${parent}` : ""}.`
        + (pay.tiers ? ` It starts them at ${tierLine(pay.tiers)}.` : "")
        /* 13 Nov 2026 (Fable): a new statement customer naming no salt figure is started by the fold at the rule's `start`, so the card says so */
        + (introducer ? ` ${introducer} brought them in: their orders placed in the ${POSITION_ENGINE.R3_DAYS} days from the day this folds count toward ${introducer}'s reward step once paid in full.` : "")
        + ((sl) => sl ? sl + " The fold appends the code to the roster." : ` It touches no figure: the fold appends ${roster.includes(code) ? "nothing new" : "the code"} to the roster.`)(startLine(book, roster, code, kind, pay, entry && entry.at))
        + appointBits
        + " THE NAME AND THE PLACE ARE NOT HERE AND MUST NOT BE: the directory is typed at the laptop and never travels.",
    };
  }
  /* v628, AMEND ID (his rulings of 11 Sep 2026): a new name or place that derives a new code re-keys the
     party through Approve. The phone has already filed the name in the vault; this carries codes only.
     What moves is the engine's renamePairs, so the card, the fold and the phone's preview agree. */
  if (pay.mode === "rename") {
    const from = String(pay.from || "").trim().toUpperCase(), to = String(pay.to || "").trim().toUpperCase();
    const roster = (book.state && book.state.roster) || [];
    if (!roster.includes(from)) return { skip: `${from || "the code"} is not on the roster, so there is nothing to amend` };
    if (POSITION_ENGINE.isBucket(from)) return { skip: `${from} is a resale account, and it follows its associate's code rather than taking its own` };
    if (!/^[A-Z]{1,3}\d{0,2}[A-Z0-9-]*$/.test(to)) return { skip: `"${to}" does not look like a desk code. They run like CA4-DAM or SP7-PUD` };
    if (to === from) return { skip: "the code does not change, so there is nothing to approve: a new spelling of the name or the place is filed in the vault alone" };
    if (to[0] !== from[0]) return { skip: `${from} is a ${from[0] === "S" ? "supplier" : "customer"}, and ${to} would not be` };
    if (pay.geo != null && !geoFiled(pay.geo)) return { skip: geoOf(pay.geo) ? "the point given for the place has no locality beside it" : "the point given for the place is not in Malaysia" };   // v633
    const pairs = POSITION_ENGINE.renamePairs(roster, from, to);
    const taken = pairs.map((p) => p[1]).filter((c) => roster.includes(c));
    if (taken.length) return { skip: `${taken.join(" and ")} already belongs to another party` };
    const touches = (rows) => (rows || []).filter((r) => POSITION_ENGINE.renameInBook(JSON.parse(JSON.stringify(r)), pairs) > 0).length;
    const orders = touches(book.sales), lots = touches(book.purchases);
    const also = pairs.slice(1).map((p) => `${p[0]} becomes ${p[1]}`);
    return {
      collection: "rename",
      row: Object.assign({ from, to, pairs, orders, lots }, geoOf(pay.geo) ? { geo: geoOf(pay.geo) } : {}),
      flags: also.length ? [`${also.join(", and ")} with it, so the account and everything booked to it follow the party.`] : [],
      reasoning: `Re-keys ${from} to ${to} wherever the book names it: ${orders} order${orders === 1 ? "" : "s"}, ${lots} lot${lots === 1 ? "" : "s"}, the roster and every list that carries the code.`
        + " The old code is retired outright; notes, the changelog and issued statements keep saying what was true when they were written."
        + " The statement account moves to the new code and its username stays. It moves no cash and no stock."
        + (geoOf(pay.geo) ? " Its place on the map moves with it, to the point the new place was found at." : "")
        + " THE NAME AND THE PLACE ARE NOT HERE: the phone filed them in the vault, encrypted.",
    };
  }
  /* v633, HIS DECISION OF 14 SEP 2026: A PARTY'S PLACE ON THE MAP, one party from Amend ID or many from the map, as points to
     0.01 degrees. Codes and points only: the place typed stays in the vault. */
  if (pay.mode === "place") {
    const places = (pay.places && typeof pay.places === "object" && !Array.isArray(pay.places)) ? pay.places : {};
    const codes = Object.keys(places);
    if (!codes.length) return { skip: "a place entry names no party" };
    const roster = (book.state && book.state.roster) || [], placed = (book.state && book.state.PLACED) || {};
    const row = { places: {} };
    for (const c of codes) {
      if (!roster.includes(c)) return { skip: `${c} is not on the roster` };
      if (POSITION_ENGINE.isBucket(c)) return { skip: `${c} is a resale account, and it stands where its associate does` };
      const g = geoFiled(places[c]);
      if (!g) return { skip: geoOf(places[c]) ? `the point for ${c} has no locality beside it` : `the point for ${c} is not in Malaysia` };
      row.places[c] = g;
    }
    const moves = codes.filter((c) => placed[c]);
    return {
      collection: "place",
      row,
      flags: moves.length ? [`${moves.join(", ")} ${moves.length === 1 ? "is" : "are"} on the map already, and move${moves.length === 1 ? "s" : ""} to the new point.`] : [],
      reasoning: `Files the place of ${codes.length} ${codes.length === 1 ? "party" : "parties"} as a point on the map, each to about a kilometre: ${codes.join(", ")}.`
        + " It moves no cash and no stock. The name stays in the vault; the point travels, with the locality where one was typed.",
    };
  }
  /* v643, HIS DECISIONS OF 15 SEP 2026: EACH CUSTOMER'S HELD FIGURE, one customer or several, one for each product, code to
     product to figure (18 Oct 2026: a % on the Set Price; 21 Oct 2026: -0.3 to +0.3), a null clearing a product's figure. Codes, products and
     numbers only; the book's rule says which products take one. */
  /* 09 Oct 2026, his decision: A PARTNER IS AN ASSOCIATE ON HIS OWN PRICE (cost then; since 04 Dec 2026 their partner price, their own schedule, never under COGS). The row is a roster row for someone already on the roster: the fold
     appoints them on the R2 stream with their -R account if they are no associate yet, and files them in `partners`, whom the
     engine quotes their own schedule, never under COGS. No name travels; the code is the whole of it. */
  if (pay.mode === "partner") {
    const code = String(pay.code || "").trim().toUpperCase();
    const roster = (book.state && book.state.roster) || [];
    const associates = (book.state && book.state.associates) || [];
    const partners = (book.state && book.state.partners) || [];
    if (!code || !roster.includes(code)) return { skip: `${code || "the code"} is not on the roster, so there is no one to make a partner` };
    if (code[0] !== "C" || POSITION_ENGINE.isBucket(code) || /-Gen$/.test(code) || /-\d+-/.test(code)) return { skip: `${code} is not a customer's own code: a partner is a person, never a supplier, a resale account or an end buyer` };
    if (partners.includes(code)) return { skip: `${code} is already a partner` };
    const resell = POSITION_ENGINE.appointBucket("reseller", code), isAssoc = associates.includes(code);
    return {
      collection: "roster",
      row: { code, kind: "reseller", parent: null, note: null, partner: true },
      flags: [],
      reasoning: `Makes ${code} a PARTNER. A partner pays their partner price: every quote to them, on every book, is their own schedule at the size, never under COGS, and Their % sets nothing for them.`
        + (isAssoc ? " They are an associate already, so nothing is appointed twice." : ` They are no associate yet, so this APPOINTS them on the R2 stream${resell && !roster.includes(resell) ? `, and ${resell} joins the roster as their resell account` : ""}: the associate credit cap, hurdles and bench come with it.`)
        + " It moves no stock and no cash, and carries no name.",
    };
  }
  if (pay.mode === "tierset") {
    const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
    const tiers = isObj(pay.tiers) ? pay.tiers : {};
    const codes = Object.keys(tiers);
    if (!codes.length) return { skip: "a % entry names no customer" };
    const roster = (book.state && book.state.roster) || [], held = (book.state && book.state.TIER_OF) || {};
    const products = (book.state && book.state.PRODUCTS) || {};
    const name = (p) => (products[p] && products[p].name) || p;
    const ruleB = (p) => (((((book.pricing || {}).byProduct || {})[p] || {}).inputs || {}).policy || {}).tierRule || null;
    const driftB = (p) => PRICING_ENGINE.pctBook(ruleB(p));
    const say = (v) => v == null ? "not set" : typeof v === "number" ? (v < 0 ? (+(-v * 100).toFixed(2)) + "% off" : (+(v * 100).toFixed(2)) + "% lift") : isObj(v) ? JSON.stringify(v) : String(v);
    const row = { tiers: {} }, flags = [];
    if (pay.unit === "pct" || pay.unit === "band") row.unit = pay.unit;
    for (const c of codes) {
      if (!roster.includes(c)) return { skip: `${c} is not on the roster` };
      if (POSITION_ENGINE.isBucket(c)) return { skip: `${c} is a resale account, and it holds its associate's %` };
      const ps = isObj(tiers[c]) ? Object.keys(tiers[c]) : [];
      if (!ps.length) return { skip: `the % entry for ${c} names no product` };
      row.tiers[c] = {};
      for (const p of ps) {
        const t = tiers[c][p], was = isObj(held[c]) ? held[c][p] : null;
        if (!products[p]) return { skip: `${p} is not a product on this book` };
        /* on a book with a Set Price what is held is a figure of his (18 Oct 2026: a % lift; 21 Oct 2026: -0.3 to +0.3); a null clears it; any other book holds none */
        if (t !== null && !(driftB(p) && PRICING_ENGINE.driftOk(t, ruleB(p)))) return { skip: driftB(p) ? `${say(t)} is not a % from ${PRICING_ENGINE.rangeSay(ruleB(p)).plain} (${PRICING_ENGINE.rangeSay(ruleB(p)).num})` : `${say(t)} is not held per customer on this book` };
        row.tiers[c][p] = t;
        if (t !== null && !PRICING_ENGINE.unitOk(ruleB(p), pay.unit)) flags.push(`${c}'s ${name(p)} figure carries no unit, so it is from the old form: the fold drops it and ${c} stays on the Median Price.`);
        if (was != null && JSON.stringify(was) !== JSON.stringify(t)) flags.push(`${c}'s ${name(p)} moves from ${say(was)} to ${say(t)}.`);
      }
    }
    return {
      collection: "tierset",
      row,
      flags,
      reasoning: `Sets their % for ${codes.length} ${codes.length === 1 ? "customer" : "customers"}: ${codes.map((c) => c + " " + Object.keys(row.tiers[c]).map((p) => name(p) + " " + say(row.tiers[c][p])).join(" and ")).join(", ")}.`
        + " It moves no cash and no stock; a % lift moves that customer's own price and never the board.",
    };
  }
  /* S5f-5 (Ask A): A HAND EDIT OF ONE OPEN REFUND, marked paid or taken off. It moves no stock, no sale and no cash on a row; it is named by party, since and amount and must be the one open refund those pick out (the fold
     checks again against the book it folds into). With the mirror read the refunds are not in the book, so only the Book's read can check it here, and the flag says so when it cannot. */
  if (pay.mode === "edit" && POSITION_ENGINE.MARKET_KINDS.includes(pay.kind)) return marketEditRow(entry, pay, book);
  if (pay.mode === "edit" && POSITION_ENGINE.CONTACT_KINDS.includes(pay.kind)) return contactEditRow(entry, pay, book);
  if (pay.mode === "edit") {
    if (!["refundPaid", "refundRemove"].includes(pay.kind)) return { skip: `${pay.kind} is not an edit this desk drafts` };
    if (typeof pay.party !== "string" || !pay.party || typeof pay.since !== "string" || !(+pay.amount > 0)) return { skip: "an edit names the refund by its party, its day and its amount" };
    if (pay.kind === "refundPaid" && !/^\d{4}-\d\d-\d\d$/.test(String(pay.paidOn || ""))) return { skip: "a refund marked paid needs the day it went back" };
    const flags = [], refunds = Array.isArray(book.customerRefunds) ? book.customerRefunds : null;
    if (refunds) {
      const hit = POSITION_ENGINE.editRefunds(refunds, pay);
      if (hit.length !== 1) return { skip: hit.length ? `${hit.length} open refunds of RM ${pay.amount} to ${pay.party} of ${pay.since} match, so the edit does not say which` : `no open refund of RM ${pay.amount} to ${pay.party} of ${pay.since} is on the book` };
    } else flags.push("The refunds were not read here, so this edit is checked against the book at the fold.");
    const row = { kind: pay.kind, party: pay.party, since: pay.since, amount: +pay.amount };
    if (pay.paidOn) row.paidOn = pay.paidOn;
    if (pay.note) row.note = String(pay.note).slice(0, 300);
    return {
      collection: "edit",
      row,
      flags,
      reasoning: pay.kind === "refundPaid"
        ? `Marks the RM ${pay.amount} refund to ${pay.party} of ${pay.since} as paid, returned on ${pay.paidOn}. It closes what the book owes them; it moves no stock, no sale and no cash on a row.`
        : `Takes the RM ${pay.amount} refund to ${pay.party} of ${pay.since} off the book: it is stale, so the book no longer owes it. It moves no stock, no sale and no cash on a row.`,
    };
  }
  /* A PRICE EDIT (v354). It moves no stock, no cash and no row: it states what the board asks and
     which sizes it shows. What it CAN do is put a price under its own floor, so that is the flag,
     and it is computed off the PRICING snapshot rather than re-derived here, for the same reason
     nothing else in this file prices anything: two engines drift. */
  if (pay.mode === "price") {
    const product = String(pay.product || "salt");
    const prices = (pay.prices && typeof pay.prices === "object") ? pay.prices : {};
    const hide = Array.isArray(pay.hide) ? pay.hide.map(Number).filter((x) => x > 0) : [];
    /* v656: A STATED PRICE IS NOT FOLDED ANY MORE. The board is the ladder, so `stated` cannot reach
       the ask and a row folding one would write a figure nothing reads, on a key the desk still
       shows. A phone left on an older build can still queue one, which is exactly why this refuses
       here rather than trusting the control to be gone. */
    if (Object.keys(prices).length) {
      return { skip: "the board is the ladder since v656, so a stated price is not folded: set the customer's % instead" };
    }
    if (!Object.keys(prices).length && !hide.length && !pay.clearing) {
      return { skip: "the edit sets no price and hides no size, so there is nothing to fold" };
    }
    const px = (book.state && book.state.PRICING) || {};
    /* round six: the snapshot nests floors at byProduct[product].floors; a read of px.floors
       was always empty, so the under-floor warning below had never once fired. */
    const floors = (px.byProduct && px.byProduct[product] && px.byProduct[product].floors) || {};
    const flags = [];
    for (const k of Object.keys(prices)) {
      const f = floors[k] && (floors[k].floor != null ? floors[k].floor : (floors[k].collected != null ? floors[k].collected : floors[k].delivered));   /* v502: one floor; older snapshots by their collected figure */
      if (f != null && +prices[k] < f - 0.009) {
        flags.push(`RM${prices[k]} at ${k} unit is UNDER the floor of RM${f.toFixed(2)}. The board will lift it to the next step above the floor rather than quote it, so this is not the price it would set.`);
      }
    }
    if (hide.length) {
      flags.push(`It hides ${hide.length} size${hide.length === 1 ? "" : "s"} from the board: ${hide.join(", ")} unit. They stay priceable off the board; they stop being quoted on it.`);
    }
    const bits = Object.keys(prices).map((k) => `${k} unit at RM${prices[k]}`);
    return {
      collection: "priceset",
      row: { product, prices, hide },
      flags,
      reasoning: `Sets which sizes the board prints for ${product}${hide.length ? `, hiding ${hide.join(", ")} unit` : ""}.`
        + " It moves no stock, no cash and no ledger row, and since v656 it sets no price either:"
        + " the ask at every size is the board's own price. A size taken off stays priceable at the"
        + " counter and off a quote; it simply stops being printed.",
    };
  }
  /* v584, HIS INSTRUCTION OF 11 SEP 2026: A REDEMPTION GOES THROUGH APPROVE LIKE EVERY OTHER LEDGER WRITE.
     The desk's Redeem button queued REDEEM with no payload, the first check in this function refused
     every one, and the refusal cleaned itself away at the next fold: not one redemption pressed on the
     cloud desk ever reached the book. It is a sales row settled in kind: the salt leaves the inventory
     and nothing is paid in cash. On his ruling of the same day it is booked as a COST and not as revenue,
     goodwill as well as rebate, exactly as s050 is, so the walk leaves it out of revenue and books its
     cost as an expense. The total and the settlement are the salt's own cost, read where every other
     row's cost is read.
     THE DRAFTER CANNOT CHECK THE REWARD, and says so. Rewards are worked out on the desk from the whole
     book; what reaches the Approve card is the desk's own statement of the balance, carried in the
     payload, beside everything this CAN measure: the party, the inventory and the cost. */
  if (pay.mode === "redeem") {
    const prod = pay.product || "salt";
    if (!rewardBook(book, prod)) return { skip: `${prod} has no reward scheme, so there is no reward to redeem` };
    const party = pay.party || null;
    if (!party) return { skip: "a redemption names the party it is for" };
    if (isDepartedIn(book, party)) return { skip: `${party} has departed: they keep earning, but nothing is redeemed until they return, on his ruling of 13 Sep 2026` };
    if (POSITION_ENGINE.rewardAccount(book, POSITION_ENGINE.ownerCode(party), prod).redeemable === false)
      return { skip: `${party} is a customer, and from the switch of 20 Oct 2026 a customer's reward is not redeemed: only an associate's is` };
    const q = isNum(pay.qty) ? +pay.qty : null;
    if (q == null || !(q > 0)) return { skip: "a redemption needs the units handed over" };
    const when = pay.date || null;
    if (!when) return { skip: "a redemption needs the date the salt went out" };
    if (!DATE_RE.test(String(when))) return { skip: `the date is not a date in YYYY-MM-DD: ${when}` };
    const priced = costFor(book, prod);
    if (priced.cost == null) return { skip: "the inventory has no cost on the book, so the salt given away cannot be costed" };
    const cost = round(priced.cost * q);
    const roster = (book.state && book.state.roster) || [];
    const pos = ((book.state && book.state.OPEN && book.state.OPEN.position) || {})[prod] || null;
    const flags = [];
    if (!roster.includes(party)) flags.push(`${party} is not on the roster. A new party needs a code and a directory entry before this is committed.`);
    if (pos && isNum(pos.onHand) && q > pos.onHand + 0.005) flags.push(`This hands over ${round(q)} unit against an inventory the book puts at ${round(pos.onHand)}.`);
    const said = isNum(pay.balance)
      ? `The desk says ${party} held ${round(pay.balance)} unit earned and unredeemed when this was pressed${isNum(pay.earned) ? ` (${round(pay.earned)} earned, ${round(pay.applied || 0)} already used)` : ""}.`
      : `The desk did not state ${party}'s balance.`;
    flags.push(`${said} Rewards are worked out on the desk, not here, so that figure is the desk's word and the drafter cannot check it.`);
    if (isNum(pay.balance) && q > pay.balance + 0.005) flags.push(`This redeems ${round(q)} unit against the ${round(pay.balance)} unit the desk says is available.`);
    return {
      collection: "sales",
      row: { customer: party, qty: q, total: cost, cost, cash: 0, settledRM: cost, rebate: true, rebateKg: q, goodwill: true, deliveredQty: q, deliveredOn: when, date: when },
      flags,
      reasoning: `Redeems ${round(q)} unit of salt free to ${party} on ${when}, settled by the reward rather than in cash.`
        + ` Booked as a cost and not as revenue, on his ruling of 11 Sep 2026: the row carries goodwill as well as rebate, so it stays out of revenue and its RM ${round(cost)} of cost is an expense.`
        + " The salt leaves the inventory and the fold rolls the stated shelf by it.",
    };
  }
  /* v733, HIS INSTRUCTION OF 19 SEP 2026: A FREE UNIT IS A TAP, NOT A HAND FOLD. Four gifts are on
     the book and every one was typed at the laptop, because the only route that minted a goodwill
     row was Redeem, which settles against a balance the customer EARNED. A gift is not that: it is
     salt given away. The two are told apart on the row by one flag and always have been -- a
     redemption carries `rebate` as well as `goodwill`, a gift carries `goodwill` alone -- and since
     v729 that distinction also decides whether the giving comes off the reward, so minting the
     wrong one would charge a customer twice for a unit they had earned.
     THE PRICE IS THE SHELF'S AND NOT HIS. total, settledRM and cost are all the inventory's own
     figure, read where every other row's cost is read, so a gift cannot be booked at a number
     somebody typed. Nothing is owed and nothing is paid: it is settled in kind, in full, on the day. */
  if (pay.mode === "gift") {
    const prod = pay.product || "salt";
    const party = pay.party || null;
    if (!party) return { skip: "a gift names the party it is for" };
    const q = isNum(pay.qty) ? +pay.qty : null;
    if (q == null || !(q > 0)) return { skip: "a gift needs the units handed over" };
    const when = pay.date || null;
    if (!when) return { skip: "a gift needs the date the salt went out" };
    if (!DATE_RE.test(String(when))) return { skip: `the date is not a date in YYYY-MM-DD: ${when}` };
    if (pay.handover != null && pay.handover !== "" && !HANDOVER.includes(pay.handover))
      return { skip: `handover is delivered or collected, not ${pay.handover}` };
    const priced = costFor(book, prod);
    if (priced.cost == null) return { skip: "the inventory has no cost on the book, so the salt given away cannot be costed" };
    const cost = round(priced.cost * q);
    const moved = isNum(pay.kg) ? +pay.kg : q;
    const roster = (book.state && book.state.roster) || [];
    const pos = ((book.state && book.state.OPEN && book.state.OPEN.position) || {})[prod] || null;
    const flags = [];
    if (!roster.includes(party)) flags.push(`${party} is not on the roster. A new party needs a code and a directory entry before this is committed.`);
    if (pos && isNum(pos.onHand) && q > pos.onHand + 0.005) flags.push(`This hands over ${round(q)} unit against an inventory the book puts at ${round(pos.onHand)}.`);
    flags.push(`A gift, not a redemption: it carries goodwill without rebate, so it is booked out of revenue AND comes off ${party}'s reward by its RM ${round(cost)} of cost. A unit they earned is redeemed through Redeem instead, which nets at the reader.`);
    const row = { customer: party, qty: q, total: cost, cost, cash: 0, settledRM: cost, goodwill: true,
      deliveredQty: moved, deliveredOn: when, date: when };
    if (HANDOVER.includes(pay.handover)) row.handover = pay.handover;
    if (pay.note) row.note = String(pay.note);
    if (prod !== "salt") row.product = prod;
    return {
      collection: "sales",
      row,
      flags,
      reasoning: `Gives ${round(q)} unit of ${prod} free to ${party} on ${when}, at the inventory's own RM ${round(priced.cost)}/unit from ${priced.source}.`
        + ` Booked as a cost and not as revenue, on his ruling of 11 Sep 2026, and charged against their reward on his decision of 19 Sep 2026: RM ${round(cost)} of margin they would otherwise have earned on.`
        + " Nothing is owed and nothing is paid; the salt leaves the inventory and the fold rolls the stated shelf by it.",
    };
  }
  if (pay.mode && pay.mode !== "new") {
    return { skip: `this entry carries mode "${pay.mode}", which the drafter has no row shape for, so it is left for a person` };
  }

  const dir = String(pay.direction || "").toUpperCase();
  if (dir !== "SELL" && dir !== "BUY") return { skip: "the entry names no direction" };
  const party = pay.party;
  if (!party) return { skip: "the entry names no counterparty" };
  /* ASSOCIATE ATTRIBUTION IS CHECKED NOW, NOT REFUSED WHOLESALE (25 Aug 2026, on his
     instruction). The old line refused any entry carrying assoc, stream, downstream, linkTo or
     orderCode together, on the ground that "whose bucket the row books to" is a judgement. That
     was true of the link fields and never true of the other three: an associate, a stream and a
     downstream are three codes, each either on the roster or not, and the desk's own rule for
     turning them into a row is four lines long and unambiguous. Refusing them meant a downsell
     could only be typed at the laptop, which is the gap that made this whole change necessary.

     THE LINK FIELDS STAY REFUSED, and for the reason the old wording gave: linkTo and orderCode
     name ANOTHER order, and which order a row links to is a judgement no figure settles. */
  if (pay.linkTo || pay.orderCode) {
    return { skip: "the entry links to another order, and which order it links to is a judgement rather than a figure, so it is left for a person" };
  }
  const assoc = pay.assoc || null;
  const stream = pay.stream || null;
  const downstream = pay.downstream || null;
  if (assoc && stream !== "R2" && stream !== "R3") {
    return { skip: `an associate is credited through a stream, R2 or R3, and this entry carries ${stream ? `"${stream}"` : "none"}` };
  }
  if (!assoc && (stream || downstream)) {
    return { skip: "the entry carries a stream or a downstream but names no associate, so the credit reaches nobody" };
  }
  if (assoc && dir === "BUY") {
    return { skip: "an associate credits a sale, and this entry is a purchase" };
  }
  /* 30 Nov 2026, his answers: an associate stands down on the day of their first written-off sale (the engine's standDown), so a resale
     dated from that day cannot name them, nor book to their resale account (Fable's review); one dated before it is their history and is
     drafted as before */
  const resaleBy = [...new Set([assoc ? POSITION_ENGINE.ownerCode(String(assoc)) : null,
    dir === "SELL" && POSITION_ENGINE.isBucket(String(party)) ? POSITION_ENGINE.ownerCode(String(party)) : null].filter(Boolean))];   /* both, Fable's re-check */
  for (const who of resaleBy) {
    const assocOff = POSITION_ENGINE.standDown(book.sales, who);
    if (assocOff && !(pay.date && String(pay.date) < assocOff))
      return { skip: `${who} stood down as an associate on ${assocOff}, the day of their first written-off sale, so a resale dated from then cannot name them` };
  }

  const product = pay.product || "salt";
  const qty = isNum(pay.qty) ? pay.qty : null;
  const total = isNum(pay.total) ? pay.total : null;
  if (qty == null || total == null) return { skip: "the entry has no quantity or no total" };
  /* 08 Sep 2026: THE GATE REFUSES WHAT NO ROW MAY CARRY. Zero and negative figures drafted, and
     a date in any shape drafted; the phone's entryFault masks it, the laptop's queue road does not. */
  if (!(qty > 0)) return { skip: "the quantity has to be above zero" };
  if (total < 0) return { skip: "the total cannot be negative" };
  if (isNum(pay.cash) && pay.cash < 0) return { skip: "cash cannot be negative" };
  if (isNum(pay.kg) && pay.kg < 0) return { skip: "the units moved cannot be negative" };
  if (pay.date != null && pay.date !== "" && !DATE_RE.test(String(pay.date))) return { skip: `the date is not a date in YYYY-MM-DD: ${pay.date}` };

  const cash = isNum(pay.cash) ? pay.cash : 0;
  const moved = isNum(pay.kg) ? pay.kg : 0;
  /* 05 Oct 2026: A SALE IS COSTED AT COGS OFF THE LATEST PURCHASE ON OR BEFORE ITS DATE (cogsFor); a lot, and a
     reward's cover, still read the desk's shelf figure (costFor), which is what the desk values a cover at. */
  const shelf = costFor(book, product);
  const priced = dir === "SELL" ? cogsFor(book, product, pay.date) : shelf;
  if (priced.cost == null) return { skip: dir === "BUY"
    ? `the book has no cost for ${product} yet, so this first lot has nothing to be checked against: fold it by hand to establish the cost, then later lots go through this gate`
    : `nothing on the book says what ${product} costs, so the row cannot be priced` };

  /* v728: WHAT THEY OWE IS THE GOODS AND THE CARRIAGE. v727 made `total` the goods alone, so this
     read a delivered order paid in full the moment the goods were covered, while the carriage stood
     beside it unpaid. The engine's txOwed is the same sum; this is the drafter's own copy of it and
     the only one, because the row is not on the book yet for the engine to read. */
  const carriage = dir === "SELL" && isNum(pay.delivery) ? +pay.delivery : 0;
  const owed = total + carriage;
  const paidInFull = cash >= owed - 0.005;
  const deliveredInFull = moved >= qty - 0.005;
  const nothingMoved = cash < 0.005 && moved < 0.005;

  /* v496: the inventory prices per unit; the row's cost is the order's, absolute. */
  const row = { customer: party, qty, total, cost: round(priced.cost * qty), cash: round(cash) };
  /* v502, restated at v728: the carriage stands BESIDE the goods since v727. The old refusal here
     was a delivery above the total, which was a real rule while the charge sat inside it and is a
     meaningless one now: a half-unit order with a long drive can genuinely cost more to carry than
     the salt is worth. What replaces it is the contradiction, below. */
  if (isNum(pay.delivery) && pay.delivery > 0.005) row.delivery = round(pay.delivery);
  /* 27 Oct 2026 (docs/plan-refund-credit.html P3): HOW MUCH OF THE CASH IS THEIR CREDIT, which his Accept spent and the fold closes against their
     refunds; a row on which nothing is handed over carries no cost yet, as a pending sale does */
  if (isNum(pay.credit) && pay.credit > 0.004) {
    if (dir !== "SELL") return { skip: "credit is a customer's, and this entry is a purchase" };
    if (pay.credit > cash + 0.005) return { skip: `the credit of RM ${round(pay.credit)} is more than the RM ${round(cash)} it is booked as paid` };
    row.credit = round(pay.credit);
    if (moved < 0.005) delete row.cost;
  }
  /* v373: who moved the goods, when the entry says. A row that does not say carries no key,
     because the measured delivered share counts the rows that answered and not the silent ones.
     v728: AND A PURCHASE ANSWERS THE SAME QUESTION. It was read on a sale alone, so the word the
     Workbench collected on a lot was thrown away here. On a lot the buyer is him: collected means he
     fetched it and the freight beside it is what the trip cost, delivered means the supplier drove
     and the carriage is theirs. delShare still measures over sales alone, reading pSales. */
  if (HANDOVER.includes(pay.handover)) row.handover = pay.handover;
  /* v728, HIS INSTRUCTION OF 19 SEP 2026: the word and the figure have to agree, and the drafter
     refuses rather than drafts, as it does for every other contradiction it can measure. The phone's
     entryFault masks all three; the laptop's queue road does not, which is why they are stated here. */
  if (dir === "SELL" && pay.handover === "collected" && isNum(pay.delivery) && pay.delivery > 0.005)
    return { skip: `this says the customer collected it and charges RM ${round(pay.delivery)} to deliver it: either they collected it, or it was delivered` };
  if (dir === "BUY" && pay.handover === "delivered" && isNum(pay.freight) && pay.freight > 0.005)
    return { skip: `this says the supplier delivered the lot and charges RM ${round(pay.freight)} of freight: their delivery is their cost, so clear the freight or say it was collected` };
  if (dir === "BUY" && pay.handover === "collected" && isNum(pay.freight) && !(pay.freight > 0.005))
    return { skip: "this says the lot was collected, so it cost a trip: enter the freight, or leave the handover unstated" };
  /* 05 Oct 2026, HIS DESIGN: ONE DELIVERY FOR A TRIP OF SEVERAL BOOKS. The id travels onto the row; whether the trip
     holds together is asked against its siblings by tripCheck, where the drafter can see them. */
  if (pay.trip != null) {
    if (dir !== "SELL") return { skip: "a trip carries a delivery to a customer, and this entry is a purchase" };
    if (!POSITION_ENGINE.TRIP_RE.test(String(pay.trip))) return { skip: `the trip id is not one the desk mints: ${pay.trip}` };
    row.trip = String(pay.trip);
  }
  /* v377: THE REST OF THE ROW, when the sheet stated it. The Workbench names eleven fields in
     the queue contract; the order sheet renders the whole correctable table, so anything past
     those eleven arrives in `more` and is checked HERE, field by field, against the same
     arrays a correction goes through. It refuses rather than guesses: an unknown key, a date
     that is not a date, a flag that is not a boolean, and the row is not drafted at all. */
  if (pay.more && typeof pay.more === "object") {
    const bad = [];
    for (const k of Object.keys(pay.more)) {
      const v = pay.more[k];
      if (v === null || v === undefined) continue;
      if (!CORRECTABLE.includes(k)) { bad.push(`${k} is not a field an entry may set`); continue; }
      if (CORRECT_DATE.includes(k) && !DATE_RE.test(String(v))) bad.push(`${k} is not a date in YYYY-MM-DD: ${v}`);
      else if (CORRECT_NUM_POS.includes(k) && !(isNum(v) && v > 0)) bad.push(`${k} has to be a number above zero`);
      else if (CORRECT_NUM_NN.includes(k) && !(isNum(v) && v >= 0)) bad.push(`${k} has to be a number, and not negative`);
      else if (CORRECT_BOOL.includes(k) && typeof v !== "boolean") bad.push(`${k} is true or false, not ${v}`);
      else if (CORRECT_TEXT.includes(k) && typeof v !== "string") bad.push(`${k} has to be text`);
      /* v728: handover is the one CORRECT_TEXT field with a CLOSED list, and this road never checked
         it. A correction's own gate does (line 174); an entry's `more` bag reached the row on shape
         alone, so the list was enforced on one road and not the other. */
      else if (k === "handover" && !HANDOVER.includes(v)) bad.push(`handover is delivered or collected, not ${v}`);
      else if (CORRECT_BOOL.includes(k)) { if (v === true) row[k] = true; }
      else row[k] = v;
    }
    if (bad.length) return { skip: bad.join("; ") };
  }
  /* v620, HIS RULING OF 14 SEP 2026: A COVER IS REWARD SPENT ON A LOWER MARGIN, on a sale he marks at entry,
     at the salt's cost. Rewards are worked out on the desk, so the balance it drew on is the desk's word; what
     the drafter can check, it does: a cover sits on a sale of salt to a customer, both halves travel together,
     and the ringgit is the units at the book's cost. */
  const coverFlags = [];
  if (row.coverUnits != null || row.coverRM != null) {
    if (dir !== "SELL" || !rewardBook(book, product)) return { skip: `a reward covers a sale on a book that earns, and ${product} does not` };
    if (!(row.coverUnits > 0) || !(row.coverRM > 0)) return { skip: "a cover carries both the units of reward and the ringgit they cover" };
    if (((book.state && book.state.associates) || []).includes(POSITION_ENGINE.ownerCode(party)))
      return { skip: `${party} is an associate, whose reward is redeemed or offset on their own card rather than spent covering a sale` };
    if (POSITION_ENGINE.rewardAccount(book, POSITION_ENGINE.ownerCode(party), product).redeemable === false)
      return { skip: `from the switch of 20 Oct 2026 a customer's reward covers nothing: only an associate's reward is redeemed` };
    if (shelf.cost != null && Math.abs(row.coverRM - round(row.coverUnits * shelf.cost)) > 0.05)
      coverFlags.push(`The cover says RM ${round(row.coverRM)} for ${round(row.coverUnits)} unit, where the book's cost of RM ${round(shelf.cost)}/unit makes it RM ${round(row.coverUnits * shelf.cost)}.`);
    coverFlags.push(`${isNum(pay.coverFree) ? `The desk says ${party} held ${round(pay.coverFree)} unit of reward` : `The desk did not state what reward ${party} held`}, and ${round(row.coverUnits)} unit of it covers RM ${round(row.coverRM)} of this sale. Rewards are worked out on the desk, so that balance is its word.`);
  }
  if (dir === "BUY") {
    delete row.customer; delete row.cost;
    row.supplier = party;
    /* v503: the trip for this lot, typed per purchase; beside the total, so the lot rate stays the goods */
    if (isNum(pay.freight) && pay.freight > 0.005) row.freight = round(pay.freight);
    /* 05 Dec 2026 (Vendors part 4): the day he expects the lot, optional; checked below, once the order's day is known */
    if (pay.expectedOn != null && pay.expectedOn !== "") row.expectedOn = pay.expectedOn;
    row.status = paidInFull ? "paid" : (cash > 0.005 ? "part" : "unpaid");
    /* PENDING PURCHASES MUST CARRY pending:true, and this was found by folding one.
       poLive() excludes a lot by THIS FLAG, not by any status string, so a purchase written
       without it counts as live the moment it exists. It adds no stock, because received
       quantity is read from receivedOn, but it is eligible to become the NEWEST LOT, and the
       newest lot sets the replacement cost the whole floor is built on. An order that had not
       arrived would have been pricing the book. The first version emitted status:"part" for a
       purchase with nothing paid and nothing received, which is wrong twice over. */
    if (nothingMoved) row.pending = true;
  }
  if (product !== "salt") row.product = product;

  /* THE DATE, and the rule it follows. Every row is dated (v487). A row on which nothing moved
     carries the day it was agreed and is pending: it counts nowhere until something moves. */
  row.date = pay.date || null;
  if (!row.date) return { skip: nothingMoved ? "the order carries no date, and dating it is a judgement" : "something moved on this entry but it carries no date, and dating it is a judgement" };
  /* 05 Dec 2026 (Vendors part 4), THE EXPECTED DAY: a lot's alone (the `more` bag reaches a sale's row too, so a sale carrying one is refused here as well), a real
     day, never before the order's, and only while the lot is still to arrive: a lot received in full on its order has no day ahead of it to give. The Worker's
     trade check, the laptop's queue and the correction road all end here or in the engine's correctionFaults, so the rule is read in one place on each road. */
  if (dir !== "BUY" && (row.expectedOn != null || (pay.expectedOn != null && pay.expectedOn !== ""))) return { skip: "an expected day is a lot's, never a sale's" };
  if (row.expectedOn != null) {
    if (!DATE_RE.test(String(row.expectedOn))) return { skip: `the expected day is not a date in YYYY-MM-DD: ${row.expectedOn}` };
    if (String(row.expectedOn) < String(row.date)) return { skip: `the expected day, ${row.expectedOn}, is before the order's day, ${row.date}` };
    if (deliveredInFull) return { skip: "this lot is received in full on its order, so it has no expected day to give: an expected day is for a lot still to arrive" };
  }
  if (!nothingMoved) {
    if (dir === "SELL") {
      row.deliveredQty = moved;
      if (moved > 0.005) row.deliveredOn = row.date;
      if (paidInFull) row.paidOn = row.date;
    } else {
      /* v385: A LOT THAT IS PAID AND HAS NOT ARRIVED USED TO BE DRAFTED AS THOUGH IT HAD.
         The SELL branch above states what moved including a zero; this one stated it only when
         something did, so a settled lot came out with no receivedQty and no inTransit. By the
         book's own convention an absent receivedQty on a settled lot means received IN FULL,
         and poRecvUnits agrees, so the row asserted the salt had landed: approve it and the fold
         walks the whole lot into stock and into the cost basis.
         BOTH FIELDS ARE SET, not one, because that is what the fold's own v146 guard does on
         the correction road for exactly this case. A row drafted here and a row corrected there
         have to come out the same shape or the book holds two kinds of unarrived lot. */
      if (moved > 0.005) { row.receivedOn = row.date; row.receivedQty = moved; }
      else { row.receivedQty = 0; row.inTransit = true; }
      if (paidInFull) row.paidOn = row.date;
    }
  } else if (dir === "SELL") {
    /* A PENDING SALE CARRIES NO COST, which is the v266 rule: nothing has been paid and
       nothing delivered, so there is no cost of goods against it, and printing one states a
       profit on a trade that has not happened. The desk suppresses the margin for a Pending
       order anyway, so a stray cost was inert rather than wrong; it is dropped so a drafted
       row has the same shape as every pending row already on the book. */
    delete row.cost;
    row.deliveredQty = 0;
  }
  /* THE DESK'S OWN RULE, READ FROM THE ENGINE. R2 books the row to the associate's bucket (v611);
     R3 leaves the buyer on the row and credits the introduction beside it. The master's queue branch
     calls the same bookR2, deliberately: a phone-entered downsell and a laptop-entered one have to
     produce the same row or the book has two kinds of downsell in it. What is NOT copied is the desk's assocOf() inference, which reads the whole
     sales history to guess an associate from a code. Guessing belongs on one side of the gate
     only: the drafter states what it was given and flags the silence, below. */
  /* v611, HIS RULING OF 13 SEP 2026: AN R2 BOOKS TO THE ASSOCIATE'S BUCKET, named end buyer or not, through
     the engine's bookR2, which the fold and the desk read too. A buyer whose name is known is noted as the
     downstream and credited nothing, so "the end buyer is recorded nowhere" is no longer a fault to flag. */
  const assocFlags = [];
  if (dir === "SELL" && assoc) {
    if (stream === "R3") { row.ref = assoc; row.refKg = qty; }
    else POSITION_ENGINE.bookR2(row, "customer", assoc, downstream);
    const roster0 = (book.state && book.state.roster) || [];
    const assocs0 = (book.state && book.state.associates) || [];
    const owner0 = POSITION_ENGINE.ownerCode(assoc);
    if (!roster0.includes(owner0)) assocFlags.push(`${owner0} is not on the roster, so the credit would go to a code the book does not know.`);
    else if (!assocs0.includes(owner0)) assocFlags.push(`${owner0} is on the roster but is not listed as an associate, so this is a new reselling relationship rather than an existing one.`);
    if (downstream && !roster0.includes(downstream)) assocFlags.push(`The downstream ${downstream} is not on the roster.`);
    if (stream === "R2") {
      if (!roster0.includes(row.customer)) assocFlags.push(`${row.customer}, the resale account this books to, is not on the roster.`);
      assocFlags.push(`Booked to ${row.customer} as R2: ${owner0} buys it to sell on${row.downstream ? `, and ${row.downstream} is noted as the end buyer, credited nothing and sent no statement from it` : ""}.`);
    }
  }

  if (pay.note) row.note = String(pay.note);
  listStamp(row, book, entry && entry.payload && entry.payload.listed);
  /* 20 Oct 2026: the step his Accept promised the reward at, on the Pending row of an order that takes them over (rewardCrossOf) */
  if (entry && entry.rwd === "cross" && +entry.rwdStep > 0 && dir === "SELL") {
    row.rwdStep = +(+entry.rwdStep).toFixed(2);
    if (+entry.rwdRate > 0) row.rwdRate = +(+entry.rwdRate).toFixed(4);   /* and the rate it was measured at (Fable's review) */
  }
  /* 21 Oct 2026: a customer's order that takes them to their next loyalty unit; the row is in both digests, so the mark is named only when set */
  if (entry && entry.rwd === "cross" && entry.rwdLoyal === true && dir === "SELL") row.rwdLoyal = true;
  /* 10 Nov 2026 (his ask D): a price he let stand outside the band on this one order, with his reason: the mark the evidence readers leave out.
     Copied from the entry in the tap's own shape or the row is not drafted; the row is in both digests, so it is named only when set */
  const oneOffFlags = [];
  if (pay.oneOff != null) {
    if (dir !== "SELL" || !markOk(pay.oneOff)) return { skip: dir === "SELL" ? "the one-off mark on this entry is not one the desk makes" : "a one-off marks a sale's price, and this entry is a purchase" };
    row.oneOff = { why: pay.oneOff.why, side: pay.oneOff.side, by: pay.oneOff.by };
    oneOffFlags.push(oneOffFlag(row.oneOff, heldOf(book, row)));
  }

  /* v606: THE RATE AND THE MARGIN ARE BOTH STRUCK ON THE GOODS, on his ruling of 12 Sep 2026
     that the delivery charge is a pass-through at cost, neither more nor less. It is revenue
     with NO matching cost anywhere on the row, so counting it flatters both figures: s157, 1
     unit at RM110 with RM20 of delivery, read "RM130/unit" and 66.2% where the goods are
     RM110/unit at 60.0%. The direction of that error is the whole problem, because these two
     numbers exist to catch UNDERPRICING and this made every delivered order look better priced
     than it was. The rate had already been put on the goods at v502 for the Approve card and at
     v602 for the laptop's list; this line and the margin beside it were what was left. */
  /* v728: the goods ARE the total since v727, so the derivation is gone and with it the branch that
     named the carriage, which could no longer fire. The carriage is named from its own field now. */
  const goodsTotal = total;
  const carryRM = dir === "BUY" ? (isNum(pay.freight) ? +pay.freight : 0) : carriage;
  const rate = qty > 0 ? goodsTotal / qty : null;
  const margin = (dir === "SELL" && rate != null && goodsTotal > 0)
    ? ((goodsTotal - priced.cost * qty) / goodsTotal) * 100 : null;
  const bits = [
    `${dir === "BUY" ? "Bought" : "Sold"} ${qty} unit of ${product} ${dir === "BUY" ? "from" : "to"} ${dir === "BUY" ? party : row.customer} for RM ${round(total)}`
      + (carryRM > 0.005
        ? `, with RM ${round(carryRM)} of ${dir === "BUY" ? "freight beside it" : `delivery beside it, RM ${round(owed)} owed`}`
        : "")
      + `, RM ${round(rate)}/unit.`,
    dir === "SELL" ? `Costed at RM ${round(priced.cost)}/unit from ${priced.source}, so ${margin == null ? "no margin could be computed" : `RM ${round(goodsTotal - priced.cost * qty)} on the goods at ${round(margin, 1)}%`}.` : "",
    /* plan version 3, part 3d (Fable's review): a site order's row on a trip is approved on its own, as tripStmts leaves it */
    row.trip ? (entry && entry.orderId ? (carryRM > 0.005 ? `One row of trip ${row.trip}, its sheet's: it carries the sheet's one delivery, and is approved on its own.`
      : `One row of trip ${row.trip}, its sheet's: the delivery rides the sheet's first order, so none is charged here, and it is approved on its own.`)
      : carryRM > 0.005 ? `One row of trip ${row.trip}: it carries the trip's one delivery, and approving it approves every row of the trip.`
      : `One row of trip ${row.trip}: the trip's delivery sits on another of its rows, so none is charged here, and approving it approves every row of the trip.`) : "",
    nothingMoved
      ? `Nothing was paid and nothing moved, so the row is PENDING, dated ${row.date} as the day it was agreed: it draws no stock and books no revenue until something moves.`
      : `${paidInFull ? "Paid in full" : `RM ${round(cash)} of RM ${round(owed)} paid`} and ${deliveredInFull ? "delivered in full" : `${moved} of ${qty} unit moved`} on ${row.date}.`,
    dir === "BUY" && row.expectedOn ? `Expected ${row.expectedOn}; on approval the book's restock date follows the earliest day expected among its lots still to arrive.` : "",
    "Drafted from the queued entry; the figures come from the mirror and the desk's own pricing snapshot, and nothing is committed until this is approved."
  ].filter(Boolean);

  return {
    collection: dir === "BUY" ? "purchases" : "sales",
    row,
    reasoning: bits.join(" "),
    flags: assocFlags.concat(coverFlags, flagsFor(entry, row, book, priced), row.cost != null ? basisFlags(priced) : [], oneOffFlags,
      dir === "SELL" && !(entry && entry.orderId) ? [NO_ORDER_FLAG] : [])
  };
}

/* ---- reading the queue -------------------------------------------------------------- */
/* KEYS JUST QUEUED THROUGH THIS BINDING (fold 2.1). A key new to KV can be missing from list() for up to a minute
   (the KV docs), where a get at the location that wrote it reads it at once. The orders entries shared one key the
   listing always held; now each is a new key, and every road queues and drafts in the same invocation (the tap,
   Accept, the minute's reconcile), so the pass also reads by name what was queued through the same binding in the
   last two minutes. Memory of one isolate only: any other pass finds the key by the listing, the quarter-hour net
   at the latest. */
const JUST_QUEUED = new WeakMap();
export function noteQueued(kv, key) {
  if (!kv || typeof kv !== "object") return;
  let m = JUST_QUEUED.get(kv);
  if (!m) JUST_QUEUED.set(kv, (m = new Map()));
  m.set(key, Date.now());
}
/* `keysRead`, when given, collects each key's name and value as read (value null when it cannot be read), so the
   pass can prune the orders device's keys (fold 2.1) without reading them twice. */
const KV_AT_ONCE = 6;
async function queueEntries(env, keysRead) {
  const entries = [], listed = new Set();
  const take = (name, raw) => {
    let v = null;
    try { v = JSON.parse(raw); for (const e of (v.queue || [])) entries.push(e); } catch (e) { v = null; /* skip a corrupt key */ }
    if (keysRead) keysRead.push({ name, value: v });
  };
  let cursor;
  do {
    const list = await env.SALT_QUEUE.list({ prefix: "q:", cursor });
    /* 30 Sep 2026: six keys read at once (a Worker's open connections), taken in the listed order as before */
    for (let i = 0; i < list.keys.length; i += KV_AT_ONCE) {
      const part = list.keys.slice(i, i + KV_AT_ONCE);
      const raws = await Promise.all(part.map((k) => env.SALT_QUEUE.get(k.name)));
      part.forEach((k, j) => { listed.add(k.name); if (raws[j]) take(k.name, raws[j]); });
    }
    cursor = list.list_complete ? null : list.cursor;
  } while (cursor);
  const noted = JUST_QUEUED.get(env.SALT_QUEUE);
  for (const [name, t] of noted ? [...noted] : []) {
    if (listed.has(name) || Date.now() - t > 120000) { noted.delete(name); continue; }
    const raw = await env.SALT_QUEUE.get(name);
    if (raw) take(name, raw);
  }
  const byAt = new Map();
  for (const e of entries) if (e && e.at) byAt.set(e.at, e);
  return byAt;
}

/* ---- WHICH QUEUED ENTRIES ARE DRAFTED, read by id (26 Sep 2026, fold 5.7 of the streamlining plan) ----------
 * A pass asked for every id in the draft table, and a draft is kept for good, so each pass read every draft there
 * has ever been to learn about the few entries its queue holds: D1 bills the rows a query reads. It now reads those
 * entries' ids alone, by primary key, a hundred to a query (D1 takes at most 100 bound parameters). The answer is
 * the same for every entry a pass asks about, and it is still read once, before the pass drafts anything. */
const BY_ID = 100;
export async function draftedOf(db, ats) {
  const known = new Set();
  for (let i = 0; i < ats.length; i += BY_ID) {
    const part = ats.slice(i, i + BY_ID);
    const rs = await db.prepare("SELECT id FROM draft WHERE id IN (" + part.map((_, j) => "?" + (j + 1)).join(",") + ")").bind(...part).all();
    for (const r of rs.results || []) known.add(r.id);
  }
  return known;
}

/* 05 Oct 2026: A TRIP ROW IS CHECKED AGAINST ITS SIBLINGS wherever they stand: on the book, drafted and not yet
 * committed (rows this pass made included, since each is inserted before the next is drafted), and, on a dry run that
 * inserts nothing, the rows it would make. Read only when the row names a trip. A row with no delivery whose trip has no
 * row carrying one yet is FLAGGED: the delivery's row may have been refused, and this one would land with no charge. */
export async function tripCheck(db, book, row, extra, flags, site) {
  if (!row || !row.trip) return null;
  const rs = await db.prepare(
    "SELECT row FROM draft WHERE " + unfolded(boundOf(book)) + " AND status IN ('pending','approved') AND collection='sales' AND json_extract(row,'$.trip')=?1"
  ).bind(row.trip).all();
  const sibs = (book.sales || []).filter((s) => s && s.trip === row.trip)
    .concat((rs.results || []).map((r) => JSON.parse(r.row)), (extra || []).filter((r) => r && r.trip === row.trip));
  const fault = POSITION_ENGINE.tripFault(sibs.concat([row]));
  /* a site sheet's trip may be agreed at no delivery, his charge: no flag, so its rows equal their previews */
  if (!fault && flags && !site && !sibs.concat([row]).some((s) => +s.delivery > 0.005))
    flags.push(`No row of trip ${row.trip} carrying its delivery has been drafted, so this row would land with no delivery charged: if the delivery's row was refused, reject this one too and enter the trip again.`);
  return fault;
}

/* ---- a dry run ----------------------------------------------------------------------- */
/* The same decisions, stored nowhere. This is how the drafter is proved against the real book
 * without putting a row in front of anyone: it returns exactly what it WOULD write. */
export async function dryRunDrafter(env) {
  if (!env.SALT_LEDGER) return { ok: false, error: "no ledger binding" };
  if (!env.SALT_QUEUE) return { ok: false, error: "no queue binding" };
  const byAt = await queueEntries(env);
  const book = await readBook(env.SALT_LEDGER);
  const mark = book.state && book.state.QUEUE_COMMITTED;
  const already = await draftedOf(env.SALT_LEDGER, [...byAt.keys()]);
  const out = { ok: true, dry: true, mirror: book.version, pricingAt: book.pricing && book.pricing.v, would: [], skipped: [], already: 0, committed: 0 };
  const reservations = [...byAt.values()].some(POSITION_ENGINE.inputConsumesResource) ? await env.SALT_LEDGER.prepare(
    "SELECT entry FROM draft WHERE " + unfolded(boundOf(book)) + " AND status IN ('pending','approved')"
  ).all() : { results: [] };
  const reservedEntries = (reservations.results || []).map((row) => JSON.parse(row.entry));
  for (const at of [...byAt.keys()].sort()) {
    if (mark && at <= mark && already.has(at)) { out.committed++; continue; }
    if (already.has(at)) { out.already++; continue; }
    const entry = byAt.get(at);
    const saleFault = queueSaleFault(entry);
    const admission = saleFault ? {} : await checkInputAdmission(env.SALT_LEDGER, entry, book);
    const fault = saleFault || admission.error || POSITION_ENGINE.entryReservationFault(entry, reservedEntries, book);
    let d = fault ? { skip: fault } : draftRow(entry, await withDraftLots(env.SALT_LEDGER, book));
    const tf = !d.skip && d.row && d.row.trip ? await tripCheck(env.SALT_LEDGER, book, d.row, out.would.map((w) => w.row), d.flags, !!(entry && entry.orderId)) : null;
    if (tf) d = { skip: tf };
    if (d.skip) out.skipped.push({ at, why: d.skip });
    else {
      out.would.push({ at, collection: d.collection, row: d.row, reasoning: d.reasoning, flags: d.flags });
      reservedEntries.push(entry);
      if (d.collection === "purchases" && !d.amends && !(book.draftLots || []).some((lot) => lot._draft === at))
        (book.draftLots = book.draftLots || []).push(Object.assign({}, d.row, { _draft: at }));
    }
  }
  return out;
}

/* ---- WHAT HE WAS SHOWN, AS ONE DIGEST (S11 11.1, his decision D6 of 24 Sep 2026) -------------------------
 * One tap a stage approves the row it makes only if the real draft EQUALS what he was shown, so what he was shown
 * is kept as a DIGEST: the preview hands the card one, and a draft is digested the same way the moment it exists.
 * Nothing here prices or decides: the digest reads the row and the flags this file wrote.
 *   ack    the pending row: every field of the row, every flag, and the pricing version, which is the snapshot's own
 *          `v` and a digest of the snapshot, because two extracts of one version on two days propose different tiers
 *   pay, cash, move, cancel   an amendment: kind, party, target key, date and figures, and every flag. The pricing
 *          version is left out, because the first row landing IS a fold, which moves it, and an amendment prices nothing */
const canon = (x) => Array.isArray(x) ? "[" + x.map(canon).join(",") + "]"
  : (x && typeof x === "object") ? "{" + Object.keys(x).filter((k) => x[k] !== undefined).sort().map((k) => JSON.stringify(k) + ":" + canon(x[k])).join(",") + "}"
  : JSON.stringify(x === undefined ? null : x);
async function sha(s) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
/** Which stage of a site order an entry is, by the status the reconcile gives it (src/orders.js). A close restates
 *  what was handed over (S11 11.9), so Collected's yes answers it. */
export const STAGE_OF = { Pending: "ack", Payment: "pay", Handover: "move", Close: "move", Cancellation: "cancel", Amendment: "amend" };
/** The pricing version a row was drafted against: the snapshot's own version, and a digest of the rest of it. */
export async function pricingOf(book) {
  const p = book && book.pricing;
  if (!p) return { v: null, digest: null };
  const rest = Object.assign({}, p); delete rest.takenAt;   /* minted per extract, as tools/d1.mjs says */
  return { v: p.v || null, digest: (await sha(canon(rest))).slice(0, 16) };
}
/* 20 Nov 2026 (his Received on CZ5-TM's claim, stranded): A FLAG THAT SAYS HOW OLD A SNAPSHOT WAS IS THE READ'S, NOT THE ROW'S. A handover
   folding between a payment's draft and his Received moved the mirror a version, so the preview at his tap said "snapshot at book@573, mirror
   at book@574" and the draft, read a moment earlier, said nothing: equal figures, unequal digests, his yes filed as differing. An amendment's
   digest leaves those flags out; every figure and every other flag is still in it. It is no guard on money by itself (the other flags read the
   same open-order snapshot, so a payment folded between the two reads moves neither): what a row can still take is rowRoom's and the fold's
   payFault, as it was. */
const SNAPSHOT_AGE = /^The (pricing|open-order) snapshot was taken at \S+ but the mirror is at \S+, /;
export const rowFlags = (flags) => (flags || []).filter((f) => !SNAPSHOT_AGE.test(String(f)));
/** The digest of a draft for its stage. `d` is draftRow's answer or a stored draft ({collection,row,flags,amendKind}). */
export async function stageDigest(stage, entry, d, pricing) {
  const pay = (entry && entry.payload) || {};
  const shown = stage === "ack"
    ? Object.assign({ stage, collection: d.collection, row: d.row, flags: d.flags || [], pricing: pricing || null },
      entry && entry.prepay === true ? { prepay: true } : {},   /* V5b2: paid in advance is his to see; absent, the digest is as it was */
      entry && entry.rwd === "cross" ? { rwd: "cross" } : {})   /* 20 Oct 2026: the reward word, likewise only when set */
    : { stage: stage === "cash" ? "pay" : stage, kind: pay.kind || null, party: pay.party || null, orderKey: pay.orderKey || null,
        date: pay.date || null, cash: isNum(pay.cash) ? pay.cash : null, kg: isNum(pay.kg) ? pay.kg : null, fields: pay.fields || null,
        amendKind: d.amendKind || null, flags: rowFlags(d.flags) };
  /* 10 Nov 2026 (his ask D): an amendment's one-off mark, set or cleared, is part of what he said yes to; absent, the digest is as it was */
  if (stage !== "ack" && pay.oneOff !== undefined) shown.oneOff = pay.oneOff;
  return sha(canon(shown));
}
/* 19 Dec 2026 (his pick "Build 1 to 3" of the redundant steps review, item 1): HIS OWN ENTRY IS READ BEFORE IT IS SENT, and his Send is his yes to what he read.
   The reading is the drafter's own preparation of the entries, in order, against the book with its draft lots (as runDrafter drafts them, each purchase lot
   counted for the next) and the trip check, writing nothing; the digest is every draft's collection, row, flags (less a snapshot's age, rowFlags), the row it
   amends and how, in order. The Desk spends his yes when the request's rows are drafted, only on an equal digest of the stored drafts (src/worker.js spendOwnYes). */
export async function ownDigest(drafts) {
  return sha(canon((drafts || []).map((d) => ({ collection: d.collection || null, row: d.row || null, flags: rowFlags(d.flags), amends: d.amends || null, amendKind: d.amendKind || null }))));
}
/** The drafts a request's entries would make: { reading: [{collection,row,flags,reasoning,amends,amendKind}], hash } or { skip } where the drafter would not draft one. */
export async function ownReading(db, book, entries) {
  const b = await withDraftLots(db, Object.assign({}, book));   /* a copy: the request's own book is never given lots it has not drafted */
  b.draftLots = (b.draftLots || []).slice();
  const reading = [];
  for (const one of entries) {
    const entry = JSON.parse(JSON.stringify(one));   /* the entry queued is the one built, whatever the drafter does with its copy */
    const d = draftRow(entry, b);
    const tf = !d.skip && d.row && d.row.trip ? await tripCheck(db, b, d.row, reading.map((r) => r.row), d.flags, false) : null;
    if (d.skip || tf) return { skip: d.skip || tf };
    reading.push({ collection: d.collection, row: d.row, flags: d.flags || [], reasoning: d.reasoning || "", amends: d.amends || null, amendKind: d.amendKind || null });
    if (d.collection === "purchases" && !d.amends) b.draftLots.push(Object.assign({}, d.row, { _draft: entry.at }));
  }
  return { reading, hash: await ownDigest(reading) };
}
/* 05 Oct 2026 (Negotiate, his decisions): HIS OFFER IS HIS YES TO A ROW BEFORE THEY ANSWER, an ack pre-approval whose shown
   carries `offer`. Its digest reads the row's figures and the flags and nothing else, as a later stage's does: not the pricing
   version, which moves with every deploy and would send nearly every take to Approve, and not the row's date or note, the row
   being dated the day they take it. Every other field of the row, the party, product, size, goods, delivery and paid in
   advance, is in it, so a book that moved under the offer sends the row to Approve, marked. */
const OFFER_SKIP = (k) => k === "date" || k === "note" || k === "rid" || /On$/.test(k);
export const isOfferPre = (pre) => { try { const s = typeof pre.shown === "string" ? JSON.parse(pre.shown || "{}") : (pre.shown || {}); return !!(s && s.offer); } catch (e) { return false; } };
export async function offerDigest(entry, d) {
  const row = (d && d.row) || {}, figures = {};
  for (const k of Object.keys(row)) if (!OFFER_SKIP(k)) figures[k] = row[k];
  return sha(canon(Object.assign({ stage: "offer", collection: (d && d.collection) || null, row: figures, flags: (d && d.flags) || [] },
    entry && entry.prepay === true ? { prepay: true } : {}, entry && entry.rwd === "cross" ? { rwd: "cross" } : {})));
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

/* ---- HIS YES BEFORE THE ROW EXISTED (S11 11.11 and 11.12, migrations/0011) -------------------------
 * A tap on the order card records a PRE-APPROVAL: the digest of what he was shown. It is spent here, the moment
 * the row it answers is drafted, and only on an exact match: equal, the row is approved where it is drafted;
 * different, it waits under Approve, marked. A pre-approval's yes is spent once, on the first draft of its order
 * and stage, equal or not. */
/* The pre-approval a draft answers: the one whose entry the desk queued itself (Accept, Cash received, a move offered
   again), else the newest waiting one of its stage whose entry the site's own stage makes (Collected, Received) AND
   whose figures are this row's: the units he handed over (and whether he closed there), or the amount he received.
   A yes names no draft until its row exists, so without the figures it was spent on an older row of the same stage. */
function answers(pre, entry) {
  let f = {};
  try { f = (JSON.parse(pre.shown || "{}") || {}).figures || {}; } catch (e) { return false; }
  const p = (entry && entry.payload) || {};
  if (pre.stage === "move") return !!f.close === (entry.status === "Close") && Math.abs((+(p.fields || {}).deliveredQty || 0) - (+f.units || 0)) < 0.0004;
  if (pre.stage === "pay") return Math.abs((+p.cash || 0) - (+f.amount || 0)) < 0.005;
  return false;
}
/* the site record that made an entry: a site order, or a claim against an account (S6 11.15), whose rows his yes answers too */
export const madeBy = (e) => (e && (e.orderId || e.claimId)) || null;
export async function preFor(db, at, entry) {
  const id = madeBy(entry), stage = entry && STAGE_OF[entry.status];
  if (!id || !stage) return null;
  let rows = [];
  /* a store before migrations/0011 has no pre-approvals, and every row waits under Approve as it did before D6 */
  try { rows = (await db.prepare("SELECT * FROM preapproval WHERE order_id=?1 AND status='waiting' ORDER BY at DESC").bind(id).all()).results || []; }
  catch (e) { return null; }
  /* an offer of his waits on THEIR answer with no entry yet: only its own take (entry_at) spends it, never a row the site made */
  return rows.find((r) => r.entry_at === at) || (entry.counter ? null : rows.find((r) => !r.entry && !r.entry_at && r.stage === stage && !isOfferPre(r) && answers(r, entry))) || null;
}
/** Approve the draft if it equals what he was shown, else mark it. "applied", "differs", or null if he decided it first. */
export async function applyPre(db, pre, draft, book, now) {
  const at = now || new Date().toISOString();
  /* an offer of his taken is digested on the row's figures and flags alone (offerDigest) */
  const got = isOfferPre(pre) ? await offerDigest(draft.entry, draft)
    : await stageDigest(pre.stage, draft.entry, draft, pre.stage === "ack" ? await pricingOf(book) : null);
  if (got !== pre.hash) {
    await db.prepare("UPDATE preapproval SET status='differs', draft_id=?1, decided_at=?2 WHERE id=?3").bind(draft.id, at, pre.id).run();
    return "differs";
  }
  const by = "preapproved" + (pre.tapped_by ? " by " + pre.tapped_by : "");
  /* S4d (flag book_tap, shipped off): his yes is a tap, so it books the row in the Book first, as decideDraft's does; the rids ride in the approval's batch. A refusal by the
     law leaves the draft pending and his yes unspent, marked as differing, so the card waits under Approve and its own tap says why. */
  let booked = null;
  if (await tapMode(db) === "on") {
    const row = await db.prepare("SELECT " + TAP_COLS + " FROM draft WHERE id=?1 AND status='pending'").bind(draft.id).first();
    if (!row) return null;
    const tap = await bookTap(db, [row], by, at);
    if (tap.kind === "refused" || (tap.kind === "booked" && tap.booked.some((b) => b.folded))) {
      /* 3 Nov 2026: THE BOOK'S REASON IS KEPT beside what he was shown (`shown.refused`), never on the row, so the order card can say it; the hash is not read again once a yes differs */
      const why = (tap.kind === "refused" ? tap.refused.map((x) => x && x.why).filter(Boolean).join("; ") : "") || (tap.kind === "refused" ? "the book would not take it" : "the fold has already booked it");
      await db.prepare("UPDATE preapproval SET status='differs', draft_id=?1, decided_at=?2, shown=json_set(CASE WHEN json_valid(shown) THEN shown ELSE '{}' END,'$.refused',?4) WHERE id=?3").bind(draft.id, at, pre.id, String(why).slice(0, 200)).run();
      return "differs";
    }
    if (tap.kind === "booked") booked = tap.booked;
    if (tap.kind === "fallback") { console.log("tap fallback " + draft.id + " (his yes): " + (tap.why || "no reason")); await noteFallback(db, [draft.id], tap.why); }
  }
  const approve = db.prepare("UPDATE draft SET status='approved', decided_at=?1, decided_by=?2 WHERE id=?3 AND status='pending'").bind(at, by, draft.id);
  let u;
  try { u = booked ? (await db.batch([approve].concat(ridStmts(db, booked))))[0] : await approve.run(); }
  catch (e) { if (booked) await voidEntries(db, booked.map((b) => b.id)); throw e; }
  if (!(u && u.meta && u.meta.changes)) { if (booked) await voidUnlessApproved(db, booked.map((b) => b.id)); return null; }
  await db.prepare("UPDATE preapproval SET status='applied', draft_id=?1, decided_at=?2 WHERE id=?3").bind(draft.id, at, pre.id).run();
  return "applied";
}
/** A pre-approval whose draft already exists when it is tested (drafted in the moment between the queue and the
 *  pre-approval learning its id, or a payment drafted a minute before his Received): the same test, on the draft as
 *  it is stored, and only on the draft it names. What applyPre returns, or null with no draft to test. */
export async function settlePre(db, pre, book, now) {
  const rs = await db.prepare("SELECT id,entry,row,flags,collection,amend_kind FROM draft WHERE status='pending' AND (entry LIKE ?1 OR entry LIKE ?2) ORDER BY id DESC")
    .bind('%"orderId":"' + pre.order_id + '"%', '%"claimId":"' + pre.order_id + '"%').all();
  const want = Object.keys(STAGE_OF).find((k) => STAGE_OF[k] === (pre.stage === "cash" ? "pay" : pre.stage));
  const parse = (s, f) => { try { return JSON.parse(s); } catch (e) { return f; } };
  const rows = (rs.results || []).map((r) => ({ id: r.id, entry: parse(r.entry, {}), row: parse(r.row, {}), flags: parse(r.flags, []), collection: r.collection, amendKind: r.amend_kind || null }))
    .filter((r) => r.entry && madeBy(r.entry) === pre.order_id && r.entry.status === want);
  const draft = pre.entry_at ? rows.find((r) => r.id === pre.entry_at) : null;
  return draft ? applyPre(db, pre, draft, book, now) : null;
}

/* ---- the run ------------------------------------------------------------------------ */
/* Idempotent by construction: a draft's id IS the entry's own `at`, and the insert is
 * INSERT OR IGNORE, so a cron that fires while the last one is still finishing cannot double
 * anything. An entry at or below the watermark that the draft table knows is already in the
 * master and is skipped. ONE THAT IT DOES NOT KNOW IS DRAFTED (08 Sep 2026): `at` is minted on
 * the phone at tap time and the phone holds entries offline, so a tap that reached KV after a
 * later fold had moved the mark was counted as committed, never drafted, never refused, and the
 * phone then cleared it as folded. A sale vanished with no trace. Drafting it puts it to a
 * person; a twin already on the book is named by check 6b and rejected in one tap. */
export async function runDrafter(env, { now = () => new Date().toISOString(), mirror = null } = {}) {
  if (!env.SALT_LEDGER) return { ok: false, error: "no ledger binding" };
  if (!env.SALT_QUEUE) return { ok: false, error: "no queue binding" };

  const keysRead = [];
  const byAt = await queueEntries(env, keysRead);
  const withdrawalRows = await env.SALT_LEDGER.prepare(
    "SELECT id FROM maker_request WHERE operation='queue-withdraw'"
  ).all();
  const withdrawn = new Set((withdrawalRows.results || []).map((row) =>
    row.id.slice("queue-withdraw:".length)));
  for (const at of withdrawn) byAt.delete(at);
  /* 06 Oct 2026: the invocation's one read (bookOnce), when the caller holds one; a pass of its own reads */
  const book = await (mirror ? mirror() : readBook(env.SALT_LEDGER));
  /* NO SNAPSHOT, NO DRAFTING (26 Sep 2026, fold 2.2 of the streamlining plan). The seed deletes the snapshot row
     first and writes it last (tools/d1.mjs buildSeed), so a mirror without one is being seeded or was never
     seeded. Drafting against it refused every sale for want of a cost or, on a book half written, froze a card's
     flags wrong: a usual read off too few rows, a twin missed, a pre-approved site row landing as differing for
     want of a pricing version. Nothing is drafted and nothing refused: the entries
     stay queued and the next pass, the quarter-hour net at the latest, drafts them against the whole book. */
  if (book.version == null) return { ok: false, transition: true, error: "the mirror carries no snapshot, so it is being seeded or was never seeded; nothing is drafted until it is" };
  const mark = book.state && book.state.QUEUE_COMMITTED;
  const already = await draftedOf(env.SALT_LEDGER, [...byAt.keys()]);
  const reservations = [...byAt.values()].some(POSITION_ENGINE.inputConsumesResource) ? await env.SALT_LEDGER.prepare(
    "SELECT entry FROM draft WHERE " + unfolded(boundOf(book)) + " AND status IN ('pending','approved')"
  ).all() : { results: [] };
  const reservedEntries = (reservations.results || []).map((row) => JSON.parse(row.entry));

  /* SELF-CLEANING, and it runs before anything else, so nobody has to tidy up and a stale refusal
     cannot accumulate into a list people learn to ignore. v586, HIS DECISION OF 11 SEP 2026: A
     REFUSAL LIVES AS LONG AS ITS ENTRY IS QUEUED. This used to delete every refusal the watermark had
     passed, taking a fold past it for proof the entry had been dealt with. An unrelated fold passed it
     just as well, the phone cleared the entry on the same watermark, and a refused entry vanished with
     no record: CR3-DAM's redemption of 11 Sep went that way. Now one whose entry is still queued stays,
     whoever wrote it. One whose entry has left the queue goes at once if it is the drafter's own, since
     leaving is a withdrawal or a re-entry, and at the watermark as before if the laptop's queue or the
     fold wrote it, since their entries need never have been on this queue. */
  const held = await env.SALT_LEDGER.prepare("SELECT id,source FROM refused").all();
  /* 05 Oct 2026 (A4): A DESK LOT PAYMENT, RECEIPT OR DEFAULT REFUSED BEFORE THIS CHANGE STAYS REFUSED. The drafter now takes the
     three, so a refusal still held for an entry still queued would draft on the next pass, a decision nobody made. An entry
     refused already is left to the person who reads the refusal; one that arrives from now on drafts. A Maker input is
     never refused into the queue, so it carries no such mark. */
  const staleLot = new Set();
  for (const r of held.results || []) {
    const e = byAt.get(r.id), p = e && e.payload;
    if (p && p.mode === "amend" && BUY_KINDS.includes(p.kind) && !e.makerRequest) staleLot.add(r.id);
  }
  for (const r of held.results || []) {
    if (byAt.has(r.id)) continue;
    if (r.source === "cloud-drafter" || (mark && r.id <= mark))
      await env.SALT_LEDGER.prepare("DELETE FROM refused WHERE id=?1").bind(r.id).run();
  }
  /* 08 Sep 2026: A FOLD'S OWN NOTICE RETIRES WITH THE NEXT FOLD. foldcall and the suite write
     refusals under "fold:<id>" and "suite:<id>", which sort above every ISO id, so the rule above
     never touches them and a failure notice stayed on the phone for good. One is stale once a draft
     has been committed after it was written. The newest commit is one entry of `draft_committed`
     (migrations/0012), never a read of every draft. */
  const lastCommit = await env.SALT_LEDGER.prepare("SELECT MAX(committed_at) AS t FROM draft").first();
  if (lastCommit && lastCommit.t)
    await env.SALT_LEDGER.prepare("DELETE FROM refused WHERE (id LIKE 'fold:%' OR id LIKE 'suite:%') AND seen_at<?1").bind(lastCommit.t).run();

  const out = { ok: true, at: now(), considered: 0, drafted: 0, raced: 0, skipped: [], already: 0, committed: 0, approved: [], differs: [] };
  for (const at of [...byAt.keys()].sort()) {
    const entry = byAt.get(at);
    if (await env.SALT_LEDGER.prepare(
      "SELECT id FROM maker_request WHERE id=?1 AND operation='queue-withdraw'"
    ).bind(queueWithdrawalKey(at)).first()) continue;
    if (mark && at <= mark && already.has(at)) { out.committed++; continue; }
    out.considered++;
    if (already.has(at)) { out.already++; continue; }
    if (staleLot.has(at)) continue;
    const saleFault = queueSaleFault(entry);
    const admission = saleFault ? {} : await admitInput(env.SALT_LEDGER, entry, book, "drafter");
    const reservationFault = saleFault || admission.error || POSITION_ENGINE.entryReservationFault(entry, reservedEntries, book);
    let d = reservationFault ? { skip: reservationFault } : draftRow(entry, entry.payload && entry.payload.undo != null
      ? await withRefunds(env.SALT_LEDGER, await withDraftLots(env.SALT_LEDGER, book)) : await withDraftLots(env.SALT_LEDGER, book));
    const tf = !d.skip && d.row && d.row.trip ? await tripCheck(env.SALT_LEDGER, book, d.row, [], d.flags, !!(entry && entry.orderId)) : null;
    if (tf) d = { skip: tf };
    if (d.skip) {
      if (await env.SALT_LEDGER.prepare(
        "SELECT id FROM maker_request WHERE id=?1 AND operation='queue-withdraw'"
      ).bind(queueWithdrawalKey(at)).first()) continue;
      out.skipped.push({ at, why: d.skip });
      /* RECORDED SO IT CAN BE SEEN, never so it can be approved. See migrations/0003. */
      await env.SALT_LEDGER.prepare(
        `INSERT OR REPLACE INTO refused (id,entry,why,party,source,seen_at)
         VALUES (?1,?2,?3,?4,?5,?6)`
      ).bind(at, JSON.stringify(entry), d.skip,
        (entry && entry.party) || null, "cloud-drafter", now()).run();
      if (POSITION_ENGINE.inputConsumesResource(entry) && !admission.error)
        await finishInputAdmission(env.SALT_LEDGER, at, "rejected");
      continue;
    }
    const made = await env.SALT_LEDGER.prepare(
      `INSERT OR IGNORE INTO draft
         (id,status,collection,entry,row,reasoning,flags,party,product,date,qty,total,cost,
          amends,amend_kind,drafter,drafted_at)
       SELECT ?1,'pending',?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16
       WHERE NOT EXISTS (SELECT 1 FROM maker_request WHERE id=?17 AND operation='queue-withdraw')`
    ).bind(
      at, d.collection, JSON.stringify(entry), JSON.stringify(d.row), d.reasoning,
      JSON.stringify(d.flags), d.row.customer || d.row.supplier || null,
      d.row.product || (d.collection === "sales" ? "salt" : null),
      d.row.date || null, d.row.qty ?? null, d.row.total ?? null, d.row.cost ?? null,
      /* NULL on a new row, set on an amendment. The commit run reads these to know whether to
         APPEND the row or apply a change to the one `amends` names. */
      d.amends || null, d.amendKind || null,
      "cloud-drafter", now(), queueWithdrawalKey(at)
    ).run();
    if ((!made || !made.meta || !made.meta.changes) && await env.SALT_LEDGER.prepare(
      "SELECT id FROM maker_request WHERE id=?1 AND operation='queue-withdraw'"
    ).bind(queueWithdrawalKey(at)).first()) {
      await env.SALT_LEDGER.prepare("DELETE FROM refused WHERE id=?1").bind(at).run();
      continue;
    }
    /* If this id was refused on an earlier pass and now drafts, the refusal is stale the
       moment the row exists. Clearing it here keeps one entry from appearing in both lists. */
    await env.SALT_LEDGER.prepare("DELETE FROM refused WHERE id=?1").bind(at).run();
    /* A ROW IS COUNTED ONLY WHEN THIS PASS MADE IT. Another pass (a tap and the quarter-hour, or the
       minute cron at another location reading a stale queue) can insert the same id between this
       pass's SELECT above and this INSERT; D1 ignores the second, and counting it anyway woke him
       with "1 row waiting" for a row his own tap had just made. It is `raced`, so the log shows it. */
    if (made && made.meta && made.meta.changes) out.drafted++;
    else out.raced++;
    /* 19 Dec 2026 (item 1): a row of his own this pass made, for its yes given at Send to be spent (src/worker.js draftedTold) */
    if (entry.makerRequest && made && made.meta && made.meta.changes) (out.own || (out.own = [])).push(at);
    reservedEntries.push(entry);
    /* A raced lot must be the stored winner, once, whether it arrived before or after the lot read. */
    if (d.collection === "purchases" && !d.amends) {
      const lots = book.draftLots = book.draftLots || [];
      if (made && made.meta && made.meta.changes) lots.push(Object.assign({}, d.row, { _draft: at }));
      else {
        const saved = await env.SALT_LEDGER.prepare("SELECT id,row FROM draft WHERE id=?1 AND " + unfolded(boundOf(book))
          + " AND collection='purchases' AND status IN ('pending','approved') AND amends IS NULL").bind(at).first();
        const i = lots.findIndex((lot) => lot._draft === at);
        if (saved) {
          const row = JSON.parse(saved.row);
          if (!row || typeof row !== "object" || Array.isArray(row)) throw new Error("raced purchase draft has an invalid row: " + at);
          const lot = Object.assign(row, { _draft: at });
          if (i < 0) lots.push(lot); else lots[i] = lot;
        } else if (i >= 0) lots.splice(i, 1);
      }
    }
    /* S11 (D6): A ROW A SITE ORDER MADE MAY ALREADY HAVE HIS YES, given on the order card before it existed. It is
       spent here, where the row is made, only by the pass that made it and only on an exact match; a fault
       leaves the row pending, as every row was before. */
    if (madeBy(entry) && made && made.meta && made.meta.changes) {
      try {
        const pre = await preFor(env.SALT_LEDGER, at, entry);
        const r = pre ? await applyPre(env.SALT_LEDGER, pre, { id: at, entry, collection: d.collection, row: d.row, flags: d.flags, amendKind: d.amendKind || null }, book, now()) : null;
        if (r === "applied") out.approved.push(at);
        else if (r === "differs") out.differs.push(at);
      } catch (e) { console.log("drafter: the pre-approval for " + at + " was not applied: " + String((e && e.message) || e)); }
    }
  }
  Object.assign(out, await pruneOrders(env, keysRead, mark, already));
  return out;
}

/* ---- WHAT IS COMMITTED LEAVES THE ORDERS QUEUE (fold 2.1, 26 Sep 2026) ----------------------------------------
 * Nothing took a folded stage out of q:orders, so every pass parsed every stage ever queued, the count of committed
 * entries grew without end, and the drain listed stages folded weeks ago. An orders entry at or below the watermark
 * that the draft table knows is the one the pass counts `committed`: its own key (q:orders:<at>) is deleted, and the
 * old blob (q:orders) is rewritten without it, only when that changes it and never deleted. Retiring the blob is
 * `node tools/drain.mjs --retire-orders-blob`, which refuses while it holds anything. A device's key is the phone's
 * own and is never touched here. `legacy` is what the blob still holds, carried to the log; seven days of 0 and it
 * may be retired. A prune that fails is said and left to the next pass: the pass has done its work. */
async function pruneOrders(env, keysRead, mark, already) {
  const done = (e) => !!(e && e.at && mark && e.at <= mark && already.has(e.at));
  const out = { legacy: 0, pruned: 0 };
  for (const k of keysRead) {
    const q = k.value && Array.isArray(k.value.queue) ? k.value.queue : null;
    try {
      if (k.name === "q:orders") {
        if (!q) { out.legacy = "unreadable"; continue; }
        const kept = q.filter((e) => !done(e));
        out.legacy = kept.length;
        if (kept.length === q.length) continue;
        await env.SALT_QUEUE.put(k.name, JSON.stringify(Object.assign({}, k.value, { queue: kept })));
        out.pruned += q.length - kept.length;
      } else if (k.name.startsWith("q:orders:") && q && q.length && q.every(done)) {
        await env.SALT_QUEUE.delete(k.name);
        out.pruned += q.length;
      }
    } catch (e) { console.log("drafter: " + k.name + " was not pruned, the next pass tries again: " + String((e && e.message) || e)); }
  }
  return out;
}
