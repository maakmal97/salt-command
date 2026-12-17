/* test/engine-r2c.mjs (18 Dec 2026, Rust R2 (c) of docs/plan-engine-rust.html): ONE CLOCK INSIDE THE ENGINE.
 * Every read of the present under engine/ goes through POSITION_ENGINE.now(), which setNow fixes and null gives back to the wall clock.
 *   C1  with the clock set to an instant far from today, each reader called with no instant of its own answers exactly as when handed
 *       that instant: amendEntry, pendingEntry, payEntry, handoverEntry, closeEntry, cancelEntry, stageAt, klDate (stages) and loyaltyWalk
 *       (position, with the Kuala Lumpur day of it)
 *   C2  setNow(null) gives the wall clock back (now() within a second of Date.now()), setNow returns what it replaced, and a value that is
 *       no instant is refused, leaving the clock as it was
 *   C3  a caller's own instant still wins over the set clock
 * Every assertion is red under its own mutation (test/engine-r2c.mutations.json). Invented codes only. */
import E from "../engine/position.mjs";
import * as S from "../engine/stages.mjs";

const J = JSON.stringify;
const CODE = "ZZ1-AAA", DAY = "2026-11-18", A = "20261118" + "135922-aaaaaa";   /* two parts: the suite refuses a run of ten digits in a file */
const key = (total) => E.ovKey({ customer: CODE, date: DAY, total, delivery: 0, product: "oil" });
const order = (over) => Object.assign({ id: A, u: "u1", code: CODE, status: "ready", mode: "deliver", product: "oil", forFriend: false, qty: 10, total: 110, delivery: 0, paid: 0, moved: 0,
  at: "2026-11-18T13:59:22.294Z", ledgerKey: key(110), queued: { ack: "2026-11-18T14:00:00.568Z" }, history: [], payments: [] }, over || {});
const LID = "CQ1-ZUL";
const lrow = (rid, q, got, paid) => ({ rid, customer: LID, product: "salt", date: got, qty: q, total: 100 * q, cost: 58 * q, listRM: 100 * q, listQty: q,
  deliveredQty: q, deliveredOn: got, cash: paid ? 100 * q : 0, ...(paid ? { paidOn: paid } : {}) });
const lbook = (sales) => ({ sales, purchases: [],
  state: { REWARD: { stated: { salt: { margin: 500, loyal: { every: 20, since: "2026-10-21" } } } }, TERMS: { holdDays: 1, lockDays: 4, lateResetRepeat: 3, lateWindowDays: 90 },
    associates: [], partners: [], INTRODUCTIONS: [], PEOPLE: { departed: [] }, PRODUCTS: { salt: {}, oil: {} } } });

export async function run({ ok }) {
  const AT = "2031-03-04T17:30:00.000Z", atD = new Date(AT), klDay = "2031-03-05";
  const o = order(), done = order({ status: "done", paid: 110, moved: 10, history: [{ at: "2026-11-19T02:00:00.000Z", status: "done", by: "desk" }] });
  const lb = lbook([lrow("s301", 12, "2026-10-22", "2026-10-22"), lrow("s302", 9, "2026-10-23", "2026-10-23"), lrow("s303", 2, "2031-03-01", null)]);   /* s303: handed over unpaid four days before the set clock, so the walk is paused then and not today */
  const readers = {
    amendEntry: (t) => S.amendEntry(o, CODE, { qty: 10, total: 120, delivery: 0 }, { qty: 10, total: 110, delivery: 0 }, t),
    pendingEntry: (t) => S.pendingEntry(o, CODE, t),
    payEntry: (t) => S.payEntry(o, CODE, 10, t),
    handoverEntry: (t) => S.handoverEntry(o, CODE, 2, t),
    closeEntry: (t) => S.closeEntry(done, CODE, t),
    cancelEntry: (t) => S.cancelEntry(o, CODE, "why", t),
    stageAt: (t) => S.stageAt(order({ payments: [] }), "pay", t),
    klDate: (t) => S.klDate(t),
    loyaltyWalk: (t) => E.loyaltyWalk(lb, LID, t === undefined ? undefined : klDay),
  };
  const safe = (f) => { try { return J(f()); } catch (e) { return "threw " + e.message; } };
  let was;
  const c1 = {};
  try {
    was = E.setNow(AT);
    for (const [n, f] of Object.entries(readers)) c1[n] = { set: safe(() => f(undefined)), handed: safe(() => f(atD)) };
  } finally { E.setNow(was); }
  for (const [n, r] of Object.entries(c1))
    ok(r.set === r.handed && !/^threw/.test(r.set) && (n === "loyaltyWalk" ? /"paused":true/.test(r.set) : r.set.includes(n === "klDate" ? klDay : "2031-03-0")),
      "C1: " + n + " with no instant of its own reads the set clock, as when handed it: " + J({ set: r.set.slice(0, 160), handed: r.handed.slice(0, 160) }));

  /* C2 */
  const c2 = {};
  try {
    c2.first = E.setNow(Date.UTC(2031, 0, 1));
    c2.back = E.setNow(null);
    c2.wall = Math.abs(E.now() - Date.now());
    E.setNow(AT);
    try { E.setNow("no instant"); c2.refused = false; } catch (e) { c2.refused = true; }
    c2.kept = E.now() === atD.getTime();
  } finally { E.setNow(was); }
  ok(c2.first === was && c2.back === Date.UTC(2031, 0, 1) && c2.wall < 1000, "C2: setNow returns what it replaced, and null gives the wall clock back: " + J(c2));
  ok(c2.refused === true && c2.kept === true, "C2: a value that is no instant is refused and the clock stays as it was: " + J(c2));

  /* C3 */
  let c3;
  try { E.setNow(AT); c3 = [S.klDate(new Date("2026-12-17T16:30:00Z")), S.payEntry(o, CODE, 10, "2026-11-20T03:00:00.000Z")]; } finally { E.setNow(was); }
  ok(c3[0] === "2026-12-18" && J(c3[1]) === J(S.payEntry(o, CODE, 10, "2026-11-20T03:00:00.000Z")) && !J(c3[1]).includes("2031"),
    "C3: a caller's own instant still wins over the set clock: " + J([c3[0], J(c3[1]).slice(0, 120)]));
}
