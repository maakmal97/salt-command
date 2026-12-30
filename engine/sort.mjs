/* engine/sort.mjs: the book's order, one rule for the Book and the fold (tools/sort-ledger.mjs hands it on). Written in
 * engine-rs/src/port/sort.rs, asked here (engine/wasm.mjs). */
import { faces } from "./wasm.mjs";
export const { ARRAYS, dateOf, outOfOrder, sortBook, sortRecords } = faces("sort");
