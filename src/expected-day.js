/* src/expected-day.js: THE RESTOCK DATE FOLLOWS AN APPROVED PURCHASE'S EXPECTED DAY (Vendors part 4, 05 Dec 2026; his answer to Ask B of 25 Nov 2026: a purchase order's
 * expected day SETS its book's restock date, through the existing `/expected` road, to the earliest expected day among the book's purchases not yet wholly received).
 *
 * WHY THE APPROVAL IS WHERE IT IS ASKED. `afterApproval` (src/worker.js) is the one place every approval passes: a tap, a trip, decide-many, his yes on a row he
 * pre-approved and the drafter's own approvals all end in it with the draft ids they approved. Whichever road then books the row (the tap's `bookEntry`, the minute
 * net, the fold) is a later step of the same approval, so a date asked of the booking would be asked twice or, on a road that books late, not at all. The answer is
 * therefore worked out from what the approval says and what the book holds, never from whether the booking has happened yet: the Book's view, with the approved
 * drafts the Book does not hold yet (no rid of theirs on it) laid beside it, and an approved correction's day laid over its lot.
 *
 * WHAT IT WRITES. One day a book that an approval touched, by the site's own `expectedSet` rules: today or ahead in Kuala Lumpur and within a year, so a lot that is
 * late (its day passed) gives way to the next day among the lots still to arrive. NOTHING CLEARS IT: the price list hides a past day and shows none while the light is
 * green, so a day that lapsed or a book that has since landed needs no write, and a later write typed on the Desk's Enter stands, the later write winning. An approval
 * that touches no expected day reads nothing but its own drafts (one query), and a failure here never fails an approval. A write marks `publish:wanted`, as `/expected` does.
 * No cost reader is asked anything: it reads `expectedOn` and nothing it prices from. */
import POSITION_ENGINE from "../engine/position.mjs";
import { readBook } from "./drafter.js";
import { expectedRelay } from "./orders.js";
import { boundOf, unfolded } from "./way.js";

const KL_MS = 8 * 3600000, YEAR_MS = 366 * 864e5;
const dayOf = (v) => (typeof v === "string" && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(v) ? v : null);
const productOf = (row) => (row && typeof row.product === "string" && row.product) || "salt";
const parsed = (r) => { try { const row = JSON.parse(r.row); return row && typeof row === "object" ? { id: String(r.id), amends: r.amends || null, row } : null; } catch (e) { return null; } };

/** a lot still to arrive: not cancelled, not defaulted and not wholly received (a pending purchase order is one: nothing has landed) */
export const toArrive = (p) => !!p && typeof p === "object" && !p.cancelled && !p.defaulted && !(+p.qty > 0 && POSITION_ENGINE.poRecvUnits(p) >= +p.qty - 0.0001);

/** the earliest expected day among `lots` of `product` still to arrive that the price list can hold (today or ahead, within a year, as the site keeps one), else null */
export function earliestExpected(lots, product, today) {
  let best = null;
  for (const p of lots) {
    if (productOf(p) !== product || !toArrive(p)) continue;
    const day = dayOf(p.expectedOn);
    if (day && day >= today && Date.parse(day) - Date.parse(today) <= YEAR_MS && (best === null || day < best)) best = day;
  }
  return best;
}

/** the books an approved purchase draft touches: a new lot carrying a day, or a correction setting or clearing one (its book before and after a move of book) */
export function booksTouched(drafts) {
  const out = new Set();
  for (const d of drafts) {
    if (!d.amends) { if (dayOf(d.row.expectedOn)) out.add(productOf(d.row)); continue; }
    const changes = Array.isArray(d.row.changes) ? d.row.changes : [];
    if (!changes.some((c) => c && c.field === "expectedOn")) continue;
    out.add(productOf(d.row));
    const moved = changes.find((c) => c && c.field === "product");
    if (moved && typeof moved.to === "string") out.add(moved.to);
  }
  return out;
}

/** The days to set: `book` as read (purchases, pricing), `context` every approved purchase draft not yet folded, `mine` the purchase drafts this approval decided, `today` the Kuala Lumpur day.
 *  [{product, on}] for each touched book that has a day to give, by name. */
export function restockDays(book, context, mine, today) {
  const touched = booksTouched(mine);
  if (!touched.size) return [];
  const have = Array.isArray(book.purchases) ? book.purchases : [], held = new Set(have.map((p) => p && p.rid).filter(Boolean));
  const set = new Map();   /* an approved correction's day, laid over the lot it names (the Book's view holds it already; a mirror or a Book that did not book it does not) */
  for (const d of context) {
    const c = d.amends && Array.isArray(d.row.changes) ? d.row.changes.find((x) => x && x.field === "expectedOn") : null;
    if (c) set.set(d.amends, c.to === undefined ? null : c.to);
  }
  const lots = have.filter(Boolean).map((p) => (set.has(p.rid) ? { ...p, expectedOn: set.get(p.rid) } : p))
    .concat(context.filter((d) => !d.amends && !(Array.isArray(d.row.rids) && d.row.rids.some((r) => held.has(r)))).map((d) => d.row));   /* an approved new lot the Book does not hold yet */
  const known = book.pricing && book.pricing.byProduct && typeof book.pricing.byProduct === "object" ? Object.keys(book.pricing.byProduct) : null;
  return [...touched].filter((product) => !known || known.includes(product)).sort()
    .map((product) => ({ product, on: earliestExpected(lots, product, today) })).filter((x) => x.on);
}

/** Set each touched book's restock date, once, for the drafts an approval decided. `want(reason)` marks the publish, as `/expected` does. Never throws. Answers [{product, on, ok}]. */
export async function restockAfterApproval(env, ids, want, now = new Date()) {
  try {
    if (!env || !env.SALT_LEDGER || !Array.isArray(ids) || !ids.length) return [];
    const db = env.SALT_LEDGER;
    const mine = ((await db.prepare("SELECT id,row,amends FROM draft WHERE status='approved' AND collection='purchases' AND id IN (SELECT value FROM json_each(?1))").bind(JSON.stringify(ids)).all()).results || []).map(parsed).filter(Boolean);
    if (!booksTouched(mine).size) return [];
    const book = await readBook(db);
    if (!book || !book.version) return [];
    /* the approved purchases the book the reader read does not hold folded: asked as every reader asks it (src/way.js), never by a clause of its own */
    const context = ((await db.prepare("SELECT id,row,amends FROM draft WHERE status='approved' AND collection='purchases' AND " + unfolded(boundOf(book)) + " ORDER BY id LIMIT 200").all()).results || []).map(parsed).filter(Boolean);
    const out = [];
    for (const day of restockDays(book, context, mine, new Date(now.getTime() + KL_MS).toISOString().slice(0, 10))) {
      const r = await expectedRelay(env, "POST", { product: day.product, on: day.on });
      if (r && r.ok) { if (typeof want === "function") await want("restock date"); }
      else console.log("restock date from an approval, " + day.product + " " + day.on + ": not set: " + String((r && r.error) || "no answer"));
      out.push({ ...day, ok: !!(r && r.ok) });
    }
    return out;
  } catch (e) { console.log("restock date from an approval FAILED: " + String((e && e.message) || e)); return []; }
}
