/* the breaks the mover could not say, written by hand in the Rust, and those that go, with the reason. node hand.mjs <tree> : checks each find stands once */
import fs from "node:fs";
const T = process.argv[2] || "/tmp/claude-0/s/256147073536/scratchpad/wt-r9b", P = (m) => "engine-rs/src/port/" + m + ".rs";
export const HAND = [
  { manifest: "floor-small-lot.mutations.json", name: "counting the last lot whole (MYR 45.25)", file: P("position"),
    find: "let take: f64 = js::min(L.get(k::units).n(), need);\n            let f: f64 = take / L.get(k::units).n();", replace: "let take: f64 = L.get(k::units).n();\n            let f: f64 = 1.0;" },
  { manifest: "floor-small-lot.mutations.json", name: "the Desk binds the other rules table (the old rule, no error)", to: "the minimum is read off the wrong rules table (the old rule, no error)", file: P("position"), page: true,
    find: "let min: f64 = rules::COST_MIN.at(book).n0();", replace: "let min: f64 = rules::RULES.get(k::COST_MIN).or(|| obj! {}).at(book).n0();" },
  { manifest: "book-tap.mutations.json", name: "the fold's mint ignores the rids staged rows carry", file: P("apply"),
    find: "let nextRid = rid::nextRidReserving(ctx.get(k::nextRid), staged);", replace: "let nextRid = ctx.get(k::nextRid);" },
  { manifest: "pricing-from-book.mutations.json", name: "the cache is never kept", to: "a context made of a book comes with no cache", file: P("book_inputs"), find: "memo: obj! {},", replace: "memo: NULL," },
  { manifest: "assoc-reward-walk.mutations.json", name: "a row over their price gives a minus", file: P("position"),
    find: "given: if !s.get(k::listRM).nil() && !s.get(k::goodwill).t() {\n                    V::num(js::max(\n                        0.0,", replace: "given: if !s.get(k::listRM).nil() && !s.get(k::goodwill).t() {\n                    V::num(js::max(\n                        f64::NEG_INFINITY," },
  { manifest: "price-band.mutations.json", name: "the engine still exports a reader of the table", file: P("mod"),
    find: '    ("pricing.driftWalk", 4, ', replace: '    ("pricing.heldPct", 3, |a| V::bool(js::arg(a, 0).t() && js::arg(a, 1).t() && js::arg(a, 2).t())),\n    ("pricing.driftWalk", 4, ' },
  { manifest: "engine-r2d.mutations.json", name: "D1, D2, D3: the memo is called as a function again", file: P("snapshot"),
    find: "    if !m.t() {\n        return f();\n    }\n    if js::is_in(k, m) {", replace: "    if !m.t() {\n        return f();\n    }\n    m.call(&[k]);\n    if js::is_in(k, m) {" },
  { manifest: "contact-log.mutations.json", name: "M1 a pricing reader nets a delivery mark's units short off the units received", to: "M1 the page hands the engine a marked lot with its units short taken off what came", file: null,
    find: "get purchases(){return purchases;}", replace: "get purchases(){return purchases.map(p=>{const s=POSITION_ENGINE.lotShort(p,contacts);return s>0?Object.assign({},p,{receivedQty:Math.max(0,POSITION_ENGINE.poRecvUnits(p)-s)}):p;});}" },
];
if (process.argv[2]) for (const h of HAND) {
  const f = h.file || "master/salt_command.html", n = fs.readFileSync(`${T}/${f}`, "utf8").split(h.find).length - 1;
  const l = JSON.parse(fs.readFileSync(`${T}/test/${h.manifest}`, "utf8"));
  console.log(n === 1 && l.filter((m) => m.name === h.name).length === 1 ? "ok " : "NO ", n, h.name);
}
