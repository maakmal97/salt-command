/* test/partner-title.mjs: his decision of 04 Dec 2026, A PARTNER CARRIES THE TITLE, NOT A RANK (plan D7). On the Desk's Associates page a partner
   is no ranked associate: networkStats marks him (`partner`), sorts the co-founder first, then the partners, then the rest by what they made you,
   and numbers only the rest; his badge reads Partner with no number; the tree draws the partners between the co-founder and the associates, each
   labelled PARTNER; and the first KPI reads Network, "1 co-founder, 2 partners, N associates".
   On the frozen master, with an invented second partner who has sold nothing, so a sort by total alone would put him last. Every code made up for
   it is invented. Mutations: test/partner-title.mutations.json. */
export async function run({ ok }) {
  const { openMaster } = await import("../tools/payload.mjs");
  const { w } = await openMaster(process.env.SALT_MASTER || undefined);
  const J = JSON.stringify;
  const rd = (e) => JSON.parse(String(w.eval("JSON.stringify(" + e + ")")));
  w.eval("roster.push('CP8-ZED');associates.push('CP8-ZED');partners.push('CP8-ZED');setProd('salt');recompute();");
  const ns = rd("networkStats().map(function(r){return {id:r.id,kind:r.kind,partner:r.partner,rNum:r.rNum===undefined?null:r.rNum,total:r.total};})");
  const r0 = ns.filter((r) => r.kind === "R0"), pals = ns.filter((r) => r.partner), rest = ns.filter((r) => r.kind !== "R0" && !r.partner);
  const order = ns.map((r) => (r.kind === "R0" ? 0 : r.partner ? 1 : 2));
  ok(r0.length === 1 && pals.length === 2 && pals.some((r) => r.id === "CP8-ZED" && r.total === 0) && rest.length > 2 && rest.some((r) => r.total > 0)
    && J(order) === J(order.slice().sort((a, b) => a - b)) && order[0] === 0,
    "networkStats marks the partners and sorts the co-founder first, then the partners, then the rest, even a partner who has sold nothing above an associate who has: "
      + J(ns.map((r) => [r.id, r.kind, r.partner, r.rNum, Math.round(r.total)])));
  ok(pals.every((r) => r.rNum === null) && r0.every((r) => r.rNum === null) && J(rest.map((r) => r.rNum)) === J(rest.map((r, i) => i + 1))
    && rest.every((r, i) => i === 0 || rest[i - 1].total >= r.total),
    "a partner carries no rank: the #n ranks run 1, 2, 3 over the associates alone, by what they made you: " + J({ partners: pals.map((r) => r.rNum), rest: rest.map((r) => r.rNum) }));
  const badge = (id) => String(w.eval("partnerBadge(networkStats().find(function(r){return r.id===" + J(id) + ";}))"));
  const bP = badge("CP8-ZED"), bA = badge(rest[0].id);
  ok(/<span class="rtag">Partner<\/span>/.test(bP) && !/#\d/.test(bP) && /Associate &middot; #1</.test(bA),
    "a partner's badge reads Partner with no number, and the first associate's Associate #1: " + J([bP, bA]));
  const html = String(w.eval("tabNetwork()"));
  const labels = [...html.matchAll(/(CO-FOUNDER(?: &middot; DEPARTED)?|PARTNER|ASSOCIATE &middot; #\d+)<\/div>/g)].map((m) => m[1].replace(/ &middot; .*$/, "").replace(/^ASSOCIATE.*/, "ASSOCIATE"));
  const firstA = labels.indexOf("ASSOCIATE"), lastP = labels.lastIndexOf("PARTNER");
  ok(labels[0] === "CO-FOUNDER" && labels.filter((x) => x === "PARTNER").length === 2 && lastP < firstA && labels.indexOf("PARTNER") === 1 && labels.length === ns.length,
    "the tree draws the partners between the co-founder and the associates, each labelled PARTNER with no rank: " + J(labels));
  const kpi = /salt-kpi__label">([^<]*)<\/div><div class="v salt-kpi__value">(\d+)<\/div><div class="n salt-kpi__note">([^<]*)<\/div>/.exec(html);
  const want = "1 co-founder, 2 partners, " + rest.length + " associate" + (rest.length === 1 ? "" : "s");
  ok(!!kpi && kpi[1] === "Network" && +kpi[2] === ns.length && kpi[3] === want,
    "the first KPI reads Network, " + ns.length + ", with \"" + want + "\": " + J(kpi && kpi.slice(1)));
}
