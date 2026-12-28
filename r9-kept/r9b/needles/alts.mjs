/* the same breaks said in a form the translator knows: [manifest, name, find, replace] in the JavaScript */
import fs from "node:fs";
const T = process.env.TREE || "/tmp/claude-0/s/256147073536/scratchpad/wt-r9", of = (f, n) => JSON.parse(fs.readFileSync(`${T}/test/${f}`, "utf8")).find((m) => m.name === n);
export const ALTS = [
  ["order-stream-v6-r3.mutations.json", "W4 the last link wins", (m) => ["return (state&&state.INTRODUCTIONS||[]).find(e=>e&&typeof e.by==='string'", "return (state&&state.INTRODUCTIONS||[]).slice().reverse().find(e=>e&&typeof e.by==='string'"]],
  ["price-band-oneoff.mutations.json", "the fold does not put the mark on the row", (m) => [m.find, "else {}"]],
  ["price-band-oneoff.mutations.json", "the fold does not take the mark off", (m) => [m.find, "if (pay.oneOff === null) {}"]],
  ["price-band-oneoff.mutations.json", "the Correction carries no mark", (m) => [m.find, "  if (mark !== undefined && false) entry.payload.oneOff = mark;\n"]],
  ["partner-reward.mutations.json", "the fold says nothing of an unstamped row", (m) => ["    c.moves.push(`partner: ${touched.rid} of", "    [].push(`partner: ${touched.rid} of"]],
  ["partner-reward.mutations.json", "the reason is never told the unit's place", (m) => [m.find, "because ${whyOf(s.rewardOf, undefined)}"]],
  ["partner-reward.mutations.json", "stand counts a cancelled unit too", (m) => [m.find, "  for (const s of book.sales.filter((x) => mine(x))) stand[s.rewardOf] = (stand[s.rewardOf] || 0) + 1;"]],
  ["refund-credit-p2.mutations.json", "a short credit stays on the row", (m) => [m.find, ""]],
  ["sale-has-order.mutations.json", "a shared group's key names nothing", (m) => [m.find, "  const keys = new Set(live.filter((o) => o.ledgerKey).map(ledgerKeyOf).filter((k, i, a) => a.filter((x) => x === k).length === 1));"]],
  ["median-dynamic.mutations.json", "D4 the usual a mean, not the median", (m) => [m.find, "return ds.filter((x)=>isFinite(x)).reduce((a,b)=>a+b,0)/ds.filter((x)=>isFinite(x)).length;"]],
].map(([f, n, alt]) => { const m = of(f, n); if (!m) throw new Error("no " + n + " in " + f); const [find, replace] = alt(m); return { manifest: f, name: n, find, replace }; });
