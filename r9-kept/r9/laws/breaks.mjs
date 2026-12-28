/* breaks.mjs <tree> <out.json> : the breaks of the generated laws, each needle looked for in the tree's Rust and in the form that will be kept; it has to stand once in both */
import { readFileSync, writeFileSync } from "node:fs";
const S = "/tmp/claude-0/s/256147073536/scratchpad", [tree, out] = process.argv.slice(2);
const A = "engine-rs/src/port/apply.rs", P = "engine-rs/src/port/position.rs";
const B = [
  /* the shelf */
  ["the shelf: a handover puts the goods on it", A, "kg: -entry.get(k::pay).get(k::kg).n(),", "kg: entry.get(k::pay).get(k::kg).n(),"],
  ["the shelf: a loss dated on the day of the last count draws it", A, "lday.text().le(counted)", "lday.text().lt(counted)"],
  ["the shelf: what is lent out comes in", A, "V::num(-r.get(k::valueKg).n())", "V::num(r.get(k::valueKg).n())"],
  ["the shelf: a count leaves its day as it was", A, "book.get(k::COUNT_ON).put(c.get(k::product), c.get(k::date));", ""],
  ["the shelf: what left it is rolled off salt alone", A, "o.set(k::stated, to);", "o.set(k::stated, from);"],
  ["the shelf: a loss is held against the first count of its batch, not the last before it", A, "batchCounts.nth(batchCounts.len() - 1.0)", "batchCounts.nth(0.0)"],
  ["the shelf: what is lent out is still among the rows", P, "js::add(_S.reduce(&|a, s, _| js::add(a, txPhys(s)), 0.0), loanUnits)", "js::add(_S.reduce(&|a, s, _| js::add(a, txPhys(s)), 0.0), 0.0)"],
  ["the shelf: a lot is left with more than came of it", P, "js::fix(js::min(lots.nth(i).get(k::recv).n(), js::max(0.0, inv)), 2)", "js::fix(js::max(0.0, inv), 2)"],
  ["the shelf: a lot is left with less than nothing", P, "js::fix(js::min(lots.nth(i).get(k::recv).n(), js::max(0.0, inv)), 2)", "js::fix(js::min(lots.nth(i).get(k::recv).n(), inv), 2)"],
  /* the undo */
  ["the undo: the oldest step is taken for the newest", P, "live.nth(live.len() - 1.0)", "live.nth(0.0)"],
  ["the undo: a step undone is there to be undone again", P, "rowMoves(row).filter(&|m, _| !m.get(k::undone).t())", "rowMoves(row).filter(&|m, _| m.t())"],
  ["the undo: the goods stay handed over", P, "f.set(k::deliveredQty, js::max(0.0, r4(row.get(k::deliveredQty).n0() - m.get(k::kg).n())));", "f.set(k::deliveredQty, row.get(k::deliveredQty));"],
  ["the undo: the day they went out stays on an order with none of them out", P, "f.set(k::deliveredOn, NULL);", ""],
  ["the undo: the day it was paid stays on an order no longer paid", P, "f.set(k::paidOn, NULL);", ""],
  /* the room */
  ["the room: a payment measured before other money came is booked whatever is left", P, "!(since > 0.009) ||", "!(since > 0.009) || c > 0.009 ||"],
  ["the room: a payment that still fits is refused as other money came", P, "!(since > 0.009) || js::add(paid, c).n() <= owed + 0.009", "!(since > 0.009)"],
  ["the room: a payment he approved past it is refused", P, "!(since > 0.009) || js::add(paid, c).n() <= owed + 0.009", "js::add(paid, c).n() <= owed + 0.009"],
  ["the room: a payment that fills the row to the hundredth is refused", P, "js::add(paid, c).n() <= owed + 0.009", "js::add(paid, c).n() < owed - 0.001"],
  ["the room: what is owed back is raised again at every booking", P, "let raw: f64 = paid - owed - had;", "let raw: f64 = paid - owed;"],
  ["the room: a payment stands in the place of those before it", A, "js::add(row.get(k::cash).or(|| 0.0), pay.get(k::cash).n0()).fix(2)", "js::fix(pay.get(k::cash).n0(), 2)"],
  ["the room: a payment on a lot stands in the place of those before it", A, "js::add(before, pay.get(k::cash).n()).fix(2)", "js::fix(pay.get(k::cash).n(), 2)"],
];
const once = (text, needle) => text.split(needle).length - 1;
const bad = [], list = [];
for (const [name, file, find, replace] of B) {
  const here = once(readFileSync(tree + "/" + file, "utf8"), find), kept = once(readFileSync(S + "/r9/kept/" + file, "utf8"), find);
  if (here !== 1) bad.push(`${name}: ${here} here, ${kept} kept`); else if (kept !== 1) console.log(`only here: ${name} (${kept} kept)`);
  list.push({ name, file, find, replace });
}
console.log(bad.length ? "NOT ONCE\n" + bad.join("\n") : `all ${list.length} stand once here`);
writeFileSync(out, JSON.stringify(list, null, 1) + "\n");
