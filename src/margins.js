/* src/margins.js: WHAT EACH SALE MADE, AND WHEN SALT IS DUE A COUNT (his words of 27 Dec 2026 MYT: "more useful to me is the gross margin from that sale",
   "a salt count must be done every other sale, to ensure accuracy of such").

   A sale's gross margin is its goods (the engine's txGoods; the delivery charge is apart) less the cost stamped on its row, as the week reads it
   (engine/measure.mjs), and, on a book named in COUNTED, less its share of the units its count found missing: the units short at a count are shared over
   the units sold since the count before, each unit at the cost stamped on the sale that carries it. Until a count covers the sale the figure is said to
   wait for one. A count over the book is a surplus and no gain (the engine's walk reads it so), and units short with no sale between two counts belong to
   no sale: they are said apart (`unshared`) and charged to none. The Desk's Financials carry the same missing units inside the cost of goods, by the month.

   A READING, never a price: nothing here is written, and no rule of the pricing engine reads it. */
import E from "../engine/position.mjs";

export const COUNTED = "salt";
/** his "every other sale": a count is due once this many salt sales have gone out since the last */
export const COUNT_EVERY = 2;
/** how far back the approvals are read for the moment a thing happened; an older one is read by its day, as the book holds it */
export const MOMENT_DAYS = 60;

const r2 = (n) => +(+n || 0).toFixed(2), r3 = (n) => +(+n || 0).toFixed(3);
const isDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ""));
const num = (n) => typeof n === "number" && Number.isFinite(n);
const bookOfRow = (s) => s.product || "salt";
const gift = (s) => !!(s.goodwill || s.rewardOf || s.loyal || s.rebate);

/* THE MOMENTS. The book keeps a handover's day and a count's day, and one day can hold several of each. An approval's id is the moment its entry was
   sent, so the last entry that moved a row's goods is when they left, and a count's is when the shelf was counted. A range on the primary key. */
export const MOMENT_SQL = "SELECT id, collection, amends, json_extract(row,'$.rids[0]') AS rid, json_extract(row,'$.date') AS day, json_extract(row,'$.qty') AS qty,"
  + " COALESCE(json_extract(row,'$.deliveredQty'),0) AS went, json_extract(entry,'$.payload.kg') AS moved, json_extract(entry,'$.payload.fields.deliveredQty') AS fixed"
  + " FROM draft WHERE id>=?1 AND +status='approved' AND +product=?2 AND +collection IN ('sales','count') AND json_valid(row) AND json_valid(entry) ORDER BY id";
export async function readMoments(db, now = Date.now()) {
  try {
    const rs = await db.prepare(MOMENT_SQL).bind(new Date(now - MOMENT_DAYS * 86400000).toISOString(), COUNTED).all();
    return rs.results || [];
  } catch (e) { return null; }   /* the days alone then, and the reading says so */
}
/** the approvals as {gone: {rid: moment}, counts: [{day, qty, at}]} */
export function momentsOf(rows) {
  const gone = Object.create(null), counts = [];
  for (const r of rows || []) {
    if (!r || typeof r.id !== "string") continue;
    if (r.collection === "count") { counts.push({ day: r.day, qty: +r.qty, at: r.id }); continue; }
    const rid = r.amends || r.rid;
    if (!rid) continue;
    if (r.amends ? +r.moved > 0.0001 || (r.fixed != null && +r.fixed > 0.0001) : +r.went > 0.0001) gone[rid] = r.id;
  }
  return { gone, counts };
}

/* does this count hold what went out in this sale? A day before the count is in it and a day after is not; on the count's own day the moments say, and with
   no moment the sale is in it, as the book reads a day (engine/apply.mjs, the loss). A moment on another day than its row states is not used. */
const covers = (c, s) => s.day < c.day || (s.day === c.day && !(s.at && c.at && s.at > c.at));
const atOn = (at, day) => (at && E.klDayOf(at) === day ? at : null);

/** The reading: `book` as readBook gives it, `rows` the approvals (readMoments) or null.
      sales  {rid: {goods, cost, made, short?, shortUnits?, counted?}}; `made` null where the row states no cost; `counted` on the counted book alone, once
             its goods have gone: true when a count covers it, false while it waits
      keys   {the row's key: rid}, for an order that names its row by key
      count  {book, every, since, due, last: {day, at, qty, short, unshared} | null} */
export function saleMargins(book, rows) {
  if (!book || !Array.isArray(book.sales)) return { error: "The Desk mirror is being seeded." };
  const m = momentsOf(rows), left = m.counts.slice();
  const counts = ((book.state && book.state.COUNTS) || []).filter((c) => c && c.product === COUNTED && isDay(c.date)).map((c, i) => {
    const k = left.findIndex((x) => x.day === c.date && Math.abs(x.qty - +c.qty) < 0.0005), hit = k < 0 ? null : left.splice(k, 1)[0];
    /* a surplus is no shrinkage, so it is short of nothing */
    return { i, day: c.date, at: atOn(hit && hit.at, c.date), qty: r3(c.qty), short: num(c.drift) && c.drift < 0 ? r3(-c.drift) : 0, units: 0 };
  });
  /* in the order they were taken: the day, then the moment where both have one, then as the book holds them */
  counts.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.at && b.at ? (a.at < b.at ? -1 : a.at > b.at ? 1 : a.i - b.i) : a.i - b.i));
  const sales = {}, keys = {}, held = [];
  let since = 0;
  for (const s of book.sales) {
    if (!s || !s.rid || s.cancelled || s.defaulted || gift(s) || !(+s.qty > 0)) continue;
    const goods = r2(E.txGoods(s)), cost = num(s.cost) ? r2(s.cost) : null, gone = +s.deliveredQty || 0;
    const line = sales[s.rid] = { goods, cost, made: cost == null ? null : r2(goods - cost) };
    const key = E.ovKey(s);
    if (!(key in keys)) keys[key] = s.rid;
    if (bookOfRow(s) !== COUNTED || !(gone > 0.0001)) continue;
    const day = isDay(s.deliveredOn) ? s.deliveredOn : s.date, c = isDay(day) ? counts.find((x) => covers(x, { day, at: atOn(m.gone[s.rid], day) })) : counts[0];
    line.counted = !!c;
    if (!c) { since++; continue; }
    c.units += gone;
    held.push({ line, c, gone, unit: cost == null ? null : s.cost / s.qty });
  }
  for (const h of held) {
    const units = h.c.short * h.gone / h.c.units;
    if (!(units > 0.0005) || h.unit == null) continue;
    h.line.shortUnits = r3(units); h.line.short = r2(units * h.unit); h.line.made = r2(h.line.made - h.line.short);
  }
  const last = counts[counts.length - 1] || null;
  return { sales, keys, ...(rows ? {} : { byDay: true }),
    count: { book: COUNTED, every: COUNT_EVERY, since, due: since >= COUNT_EVERY,
      last: last ? { day: last.day, at: last.at, qty: last.qty, short: last.short, unshared: last.short > 0 && !last.units } : null } };
}
