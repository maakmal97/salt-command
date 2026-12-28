/* engine/rid.mjs: the rid minter, one rule for the Book and the fold (tools/rid.mjs hands it on). Written in engine-rs/src/port/rid.rs,
 * asked here (engine/wasm.mjs). A function is no answer the engine can give, so the two that hand one back are made here, of what it says. */
import { faces } from "./wasm.mjs";
/* the largest is read off each row's rid and nothing else, so only that crosses: a row of sales is a kilobyte, its rid a few bytes */
const ridOnly = (rows) => (Array.isArray(rows) ? rows.map((r) => (r && typeof r === "object" && !Array.isArray(r) ? { rid: r.rid } : r)) : rows);
export const { ridMax, ridOf, reservedRids } = faces("rid", { ridMax: { into: (rows, prefix) => [ridOnly(rows), prefix] } });
/** What mints the rids after the largest the rows hold: the first, the second. */
export function nextRid(rows, prefix) {
  const max = ridMax(rows, prefix);
  return (n) => ridOf(prefix, max + n);
}
/** `mint`, counting as taken every rid a booked row of the batch already carries (S4b): a row beside it is never given one of them. */
export function nextRidReserving(mint, staged) {
  const held = reservedRids(staged).map((rid) => ({ rid }));
  return (rows, prefix) => mint((rows || []).concat(held), prefix);
}
