/* engine/stages.mjs: the entry each order stage makes, from the Accept to the return leg. Written in engine-rs/src/port/stages.rs, asked here
 * (engine/wasm.mjs). Nothing under stmt/ imports it. */
import { faces } from "./wasm.mjs";

/* WHAT CROSSES OF A TABLE OF THE WHOLE BOOK. The return leg and the tie-out ask of every order there is, with the site's answer or a read between two of
   them, and what stands on the other side is let go of there: so an order's question is handed the two places of the index it looks in, by its
   rid and by its key, and the reward word the reward rows of its own row, not the book again for each. A word that hangs on the whole walk
   ("cross") has the whole book. */
const placesOf = (o, idx) => {
  if (!idx) return idx;
  /* what is no Map goes as it is, and is refused there in the words it would be refused in here */
  const at = (all, k) => (all instanceof Map ? new Map(k && all.has(k) ? [[k, all.get(k)]] : []) : all);
  return { byRid: at(idx.byRid, o && o.rid), byKey: at(idx.byKey, idx.byKey && ledgerKeyOf(o)) };
};
const rewardsOf = (book, row, now) => (now === "cross" || !row || !book ? book : { sales: (book.sales || []).filter((s) => s && s.rewardOf && s.rewardOf === row.rid) });

export const {
  AGREED_ON_SITE, ON_DAYS, ON_SINCE, ORDERLESS_KNOWN, ORDER_NOT_NEEDED, OWED_MOVED, acceptEntry, ackRowWanted, advanceOf, againEntry, againRoomOrder,
  amendEntry, amendHolds, bucketFor, cancelEntry, cashTap, chargeOf, claimEntry, claimOrderFlight, claimRows, closeEntry, closedKey, dayBack, dayOf,
  floorRefusal, handPaidTap, handoverEntry, handoverTap, heldOpen, holdStale, importOf, importPlan, isDay, jobEntry, keyAfter, keyClash, keyGivenBack,
  keyOnBook, klDate, lateHistory, ledgerKeyOf, lowerTap, loyalReading, onFault, onLive, onTheBook, orderKeyFor, orderRow, orderlessSales, partyOnBook,
  pastRoom, payEntry, pendingEntry, priceOf, r3For, receivedTap, redateFrom, redateWanted, restateTap, rewardCrossOf, rewardReading, ridLive, rm, rowFor,
  rowKeyFor, rowOut, rowPaidFor, rowWay, rwdOf, settledFromRow, siteTwins, stageAgainst, stageAt, termsFromRow, tripCarrier, tripLines, tripOf,
  twinCandidates, withCredit,
} = faces("stages", {
  ridLive: { into: (o, idx) => [o, placesOf(o, idx)] },
  rowKeyFor: { into: (o, idx) => [o, placesOf(o, idx)] },
  rowFor: { into: (o, idx, ...rest) => [o, placesOf(o, idx), ...rest] },
  rwdOf: { into: (book, row, now, today) => [rewardsOf(book, row, now), row, now, today] },
});
