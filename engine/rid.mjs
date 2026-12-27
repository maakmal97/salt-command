/* engine/rid.mjs: THE RID MINTER, PURE (S4a of the Book plan). Lifted out of tools/rid.mjs with no change so the Book can mint on
   the same rule as the fold; tools/rid.mjs re-exports it. */
import { switched, callRust } from "./wasm.mjs";
/* Parsed rather than matched with a regex, deliberately. The first version built the pattern
   with a template literal, where a lone backslash-d is just "d", so it read as ^s(d+)$ and
   matched nothing: max stayed at zero and it handed out s001 every single time. It looked
   right in a diff, and the FIRST assignment was correct by luck, because that one counts up
   from zero anyway. The collision would only have shown up on the first fold after it, on a
   real row. A parse has no escaping to get wrong.

   Found by a test asserting a folded row gets an unused id, which is the only reason it was
   not shipped: nothing else on this road would have noticed until two rows shared a name. */
function ridMax(rows, prefix) {
  let max = 0;
  for (const r of rows) {
    if (!r || typeof r.rid !== "string" || !r.rid.startsWith(prefix)) continue;
    const tail = r.rid.slice(prefix.length);
    if (!tail.length || [...tail].some((c) => c < "0" || c > "9")) continue;
    max = Math.max(max, Number(tail));
  }
  return max;
}
/* the closure is made here from the largest number the rows hold, so the switch compares a figure (R5) */
export function nextRid(rows, prefix) {
  const max = ridMaxA(rows, prefix);
  return (n) => `${prefix}${String(max + n).padStart(3, "0")}`;
}

/* S4b: THE RIDS A BATCH ALREADY HOLDS. A row the tap booked carries the rids it minted (row.rids) and the fold copies them; a row it did not book is minted by the
   fold. So the fold's mint counts every staged rid as taken, or an un-booked row beside a booked one (or a held batch) could be given a rid a booked row already holds. */
function reservedRids(staged) {
  return ((staged && staged.approved) || []).flatMap((a) => (a && a.row && Array.isArray(a.row.rids) ? a.row.rids : [])).filter((x) => typeof x === "string");
}
export function nextRidReserving(mint, staged) {
  const held = reservedRids(staged).map((rid) => ({ rid }));
  return (rows, prefix) => mint((rows || []).concat(held), prefix);
}

/* R5 of docs/plan-engine-rust.html: each export answered under the switch of engine/wasm.mjs, group A, by its twin in
   engine-rs/src/group_a.rs. Unset, the switch is js and the bodies above are the only ones that run; at both the Rust body runs on a
   copy and what each prints is compared. The bodies keep their names, so a call inside this file stays JavaScript. */
const A = (name, js, rust) => switched("A", "rid." + name, js, rust || ((...args) => callRust("rid." + name, args)), { leaves: true });
/* ridMax reads only each row's rid, so only that crosses: a row of sales is a kilobyte, its rid a few bytes */
const ridOnly = (rows) => (Array.isArray(rows) ? rows.map((r) => (r && typeof r === "object" && !Array.isArray(r) ? { rid: r.rid } : r)) : rows);
const ridMaxA = A("ridMax", ridMax, (rows, prefix) => callRust("rid.ridMax", [ridOnly(rows), prefix])), reservedRidsA = A("reservedRids", reservedRids);
export { reservedRidsA as reservedRids, ridMaxA as ridMax };
