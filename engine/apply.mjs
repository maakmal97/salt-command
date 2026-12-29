/* engine/apply.mjs: THE BOOKING LAW: what a planned batch, or one entry, does to a book. Written in engine-rs/src/port/apply.rs, asked here
 * (engine/wasm.mjs); engine-rs/src/hand.rs is the other half of what crosses beside the arguments. Nothing under stmt/ imports it.
 *
 * planBatch writes nothing. applyBatch books a clone and answers it. applyEntry and applyInto write in the very book they are handed. */
import { faces } from "./wasm.mjs";
import { nextRid } from "./rid.mjs";
import { sortBook } from "./sort.mjs";

/* WHICH ENTRY MADE EACH OF A PLAN'S MOVES. No plan carries it, for a plan is written out and read by hand, so it stands beside one, here and in the
   engine alike, and goes over as a list in the order of the moves: null for what is no plan. */
const MOVE_OF = new WeakMap(), PLANNED = new WeakSet();
const madeBy = (p) => (p && typeof p === "object" && PLANNED.has(p) ? p.moves.map((m) => MOVE_OF.get(m)) : null);
const planned = (answer, by, p) => { if (by) { PLANNED.add(p); p.moves.forEach((m, i) => MOVE_OF.set(m, by[i])); } return answer; };
/* what a booking reads beside the book, read by name, so that what else a caller keeps there does not cross. The engine's own mint and sort are said in a
   word; a mint of the caller's own is asked, with each row's rid */
const beside = (c) => (c && typeof c === "object" ? {
  today: c.today, pinnedInMaster: c.pinnedInMaster, driftBooks: c.driftBooks, reward: c.reward, pricing: c.pricing, staged: c.staged, notes: c.notes, moves: c.moves,
  nextRid: c.nextRid === nextRid ? "engine" : c.nextRid, sortBook: c.sortBook === sortBook ? "engine" : c.sortBook,
} : c);

export const {
  ACCOUNT_KINDS, STATEMENT_KINDS, applyAmend, applyBatch, applyEntry, applyInto, applyRename, movesOf, planBatch,
} = faces("apply", {
  movesOf: { into: (p, it) => [p, it, madeBy(p)] },
  planBatch: { into: (book, staged, notes, c) => [book, staged, notes, beside(c)], back: (r) => planned(r.answer, r.by, r.answer) },
  applyBatch: { into: (book, staged, notes, c) => [book, staged, notes, beside(c)], back: (r) => planned(r.answer, r.by, r.answer.plan) },
  applyEntry: { into: (book, it, c) => [book, it, beside(c)] },
  applyInto: { into: (book, p, staged, notes, c) => [book, p, staged, notes, beside(c), madeBy(p)] },
});
