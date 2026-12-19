/* 17 Dec 2026, the move to Ambient, the Desk (K3): every figure tile is Ambient's now, so the tiles are read by amb-tile, amb-tile__label, amb-tile__figure and amb-tile__delta. */
/* test/partner-title.mjs: his decision of 04 Dec 2026, A PARTNER CARRIES THE TITLE, NOT A RANK (plan D7). On the Desk's Associates page a partner
   is no ranked associate: networkStats marks him (`partner`), sorts the co-founder first, then the partners, then the rest by what they made you,
   and numbers only the rest; his badge reads Partner with no number; the tree draws the partners between the co-founder and the associates, each
   labelled PARTNER; and the first KPI reads Network, "1 co-founder, 2 partners, N associates".
   On the frozen master, with an invented second partner who has sold nothing, so a sort by total alone would put him last. Every code made up for
   it is invented. The scheme states the partner rule from its day (REWARD.stated.salt.partner.since) under What counts, and why, and a partner's
   card counts the orders the walk left out at or under the day's Median and with no Median on the row. Mutations: test/partner-title.mutations.json. */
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
  const kpi = /amb-tile__label">([^<]*)<\/div><div class="v amb-tile__figure">(\d+)<\/div><div class="n amb-tile__delta">([^<]*)<\/div>/.exec(html);
  const want = "1 co-founder, 2 partners, " + rest.length + " associate" + (rest.length === 1 ? "" : "s");
  ok(!!kpi && kpi[1] === "Network" && +kpi[2] === ns.length && kpi[3] === want,
    "the first KPI reads Network, " + ns.length + ", with \"" + want + "\": " + J(kpi && kpi.slice(1)));
  /* 14 Dec 2026 (his yes of 07 Dec, item 5): the chart "What each associate is made of" draws one row for each of the network, and its box grows with
     them, since a box fixed at 180px dropped nine of 14 labels and drew every bar under 5px (measured in Chromium at 390, 1180, 1440 and 1920); its
     legend reads Bought, Sold for you, Brought you, to match the head "bought, sold for you, brought you". Chart.js is stubbed, as test/desk-wave1.mjs
     stubs it: the config the chart would be built from is read, not a picture */
  /* 17 Dec 2026, the move to Ambient, the Desk (K10): the box's height is a class of design/desk/kit.css (drowsN, 18px a row over 90px), not
     a style; re-aimed: the class is read from the markup and its height from the rule the master carries */
  const masterText = (await import("node:fs")).readFileSync(process.env.SALT_MASTER || new URL("../master/salt_command.html", import.meta.url), "utf8");
  const boxH = (h) => { const m = /class="chartbox amb-pane (drows\d+)"><canvas id="nwPartnerChart"/.exec(h); if (!m) return 0;
    const r = new RegExp("\\.desk \\." + m[1] + " \\{ height: (\\d+)px; \\}").exec(masterText); return r ? +r[1] : 0; };
  const h1 = boxH(html);
  w.eval("roster.push('CP9-ZED');associates.push('CP9-ZED');recompute();");
  const ns2 = rd("networkStats().length"), h2 = boxH(String(w.eval("tabNetwork()")));
  w.eval("(function(){var d=document.createElement('div');d.innerHTML=tabNetwork();document.body.appendChild(d);ensureChart=function(cb){cb(true);};freshChart=function(el,cfg){window.__nwCfg=cfg;return {};};drawNetworkCharts();})()");
  const cfg = rd("window.__nwCfg&&{labels:window.__nwCfg.data.labels,sets:window.__nwCfg.data.datasets.map(function(s){return s.label;})}");
  w.eval("roster.pop();associates.pop();recompute();");
  ok(h1 >= 16 * ns.length + 60 && ns2 === ns.length + 1 && h2 > h1 && !!cfg && cfg.labels.length === ns2 && J(cfg.sets) === J(["Bought", "Sold for you", "Brought you"]),
    "the associates chart gives each row 16px or more and its box grows with the rows, one label a row, and its legend reads Bought, Sold for you, Brought you: " + J({ h1, h2, rows: [ns.length, ns2], cfg }));

  /* Fable's review: under about 600px the tree breaks its row after each standing (a .nbreak only a narrow screen shows), so the co-founder stands
     alone, the partners together and the associates in even pairs; the stylesheet shows it at 600px and under only */
  const seq = [...html.matchAll(/(CO-FOUNDER(?: &middot; DEPARTED)?|PARTNER|ASSOCIATE &middot; #\d+)<\/div>|class="nbreak"/g)]
    .map((m) => (m[0] === 'class="nbreak"' ? "BREAK" : m[1].replace(/ &middot; .*$/, "").replace(/^ASSOCIATE.*/, "ASSOCIATE")));
  const css = String(w.eval("Array.from(document.querySelectorAll('style')).map(function(s){return s.textContent;}).join('\\n')"));
  /* 17 Dec 2026, the move to Ambient, the Desk (K12): the tree's rules came out of the master's older layer into design/desk/base.css, one rule a
     line, the 600px block holding both; re-aimed: the rules are read inside every block for a screen of 600px or under, by its braces */
  const narrow = (() => { let out = "", at = 0; const head = "@media (max-width:600px){";
    while ((at = css.indexOf(head, at)) >= 0) { let i = at + head.length, d = 1; const from = i;
      while (i < css.length && d > 0) { if (css[i] === "{") d++; else if (css[i] === "}") d--; i++; }
      out += css.slice(from, i - 1) + "\n"; at = i; }
    return out; })();
  ok(J(seq.slice(0, 5)) === J(["CO-FOUNDER", "BREAK", "PARTNER", "PARTNER", "BREAK"]) && seq.slice(5).every((x) => x === "ASSOCIATE") && seq.length === ns.length + 2
    && /\.nbreak\{display:none;flex-basis:100%;height:0;\}/.test(css) && narrow.includes(".nbreak{display:block;}"),
    "the tree breaks its row after the co-founder and after the partners, a break only a screen of 600px or under shows: " + J(seq));
  /* Fable's re-check: there the co-founder stands alone, so his half connector, which would join nothing, is not drawn (measured in Chromium) */
  ok(narrow.includes(".ncol:has(+ .nbreak):first-child::before{display:none;}"),
    "a screen of 600px or under draws no connector stub beside the co-founder standing alone");
  /* Fable's review: the co-founder is never drawn a partner, even where he is one (networkStats' !isR0), and the tree and the KPI's note stand */
  w.eval("partners.push(" + J(r0[0].id) + ");recompute();");
  const r0p = rd("networkStats().filter(function(r){return r.kind==='R0';}).map(function(r){return r.partner;})");
  const html2 = String(w.eval("tabNetwork()")), kpi2 = /amb-tile__delta">([^<]*)<\/div>/.exec(html2);
  ok(J(r0p) === J([false]) && (html2.match(/PARTNER<\/div>/g) || []).length === 2 && !!kpi2 && kpi2[1] === want,
    "the co-founder made a partner too is no partner on the page: networkStats marks him none, the tree draws the same two PARTNER nodes and the note reads the same: " + J({ r0p, note: kpi2 && kpi2[1] }));
  /* Fable's review: a partner who has left is named under the tree with the rest who have */
  w.eval("PEOPLE.departed.push({id:'CP8-ZED',since:'01 Nov 2026'});recompute();");
  const stand = String(w.eval("(function(){var d=document.createElement('div');d.innerHTML=tabNetwork();var s=d.querySelector('#nwStand');return s?s.textContent:'';})()"));
  ok(/\bCP8-ZED left 01 Nov 2026\b/.test(stand), "a partner who has left is named under the tree: " + J(stand));
  /* Fable's review: the phone's network rows carry the partner mark */
  const net = rd("phonePayload().people.network.map(function(r){return [r.id,r.partner];})");
  ok(net.length === ns.length && net.filter((r) => r[1] === true).map((r) => r[0]).sort().join() === pals.map((r) => r.id).sort().join() && net.every((r) => typeof r[1] === "boolean"),
    "the phone's network rows carry partner, true for the two partners and false for the rest: " + J(net.filter((r) => r[1])));
  /* Fable's whole-diff review: the scheme states the partner rule where it names its day, beside the window under What counts, and why, and a
     partner's card counts the orders the walk left out at or under the day's Median, and with no Median on the row, from its gated and unstamped.
     The frozen book's partner, who has an opening, gets two invented rows paid in full the day after the partner day: one at its stamped Median, one
     with no stamp */
  const pDay = rd("REWARD.stated.salt.partner.since"), dd = String(pDay).split("-"), mon = rd("MAP_MON")[+dd[1] - 1];
  const after = new Date(Date.parse(pDay + "T00:00:00Z") + 864e5).toISOString().slice(0, 10), P1 = pals.find((r) => r.id !== "CP8-ZED").id;
  const paid = (rid, extra) => Object.assign({ rid, customer: P1, product: "salt", date: after, qty: 1, total: 100, cost: 50, cash: 100, deliveredQty: 1, deliveredOn: after, paidOn: after }, extra);
  w.eval("sales.push(" + J(paid("s99971", { medRM: 100, medQty: 1 })) + "," + J(paid("s99972", {})) + ");recompute();");
  const words = rd("rewardSchemeWords('salt')"), html4 = String(w.eval("tabNetwork()"));
  const sw = rd("networkStats().filter(function(r){return r.id===" + J(P1) + ";}).map(function(r){return r.walk;})")[0];
  const card = html4.split('<details class="rcard">').find((c) => c.includes('rname">' + P1 + "<")) || "";
  /* 05 Dec 2026 (his decision): from the scheme's friend day the words name the friend rule too (test/partner-friend.mjs proves it) */
  const fDay = rd("REWARD.stated.salt.partner.friend"), fd = fDay ? String(fDay).split("-") : null;
  const rule = fd ? "from " + (+dd[2]) + " " + mon + " " + dd[0] + ", a partner’s own and R3 orders count only over the day’s Median, and from " + (+fd[2]) + " " + rd("MAP_MON")[+fd[1] - 1] + " " + fd[0] + " an order for a friend at or over it"
    : "from " + (+dd[2]) + " " + mon + " " + dd[0] + ", a partner’s own, resale and R3 orders count only over the day’s Median";
  ok(!!words && words.partner === rule && html4.includes('id="nwRwPartner">' + rule + "</span>") && !!sw && sw.gated === 1 && sw.unstamped === 1
    && card.includes("Left out, at or under the day’s Median</td><td>1</td>") && card.includes("Left out, no Median on the row</td><td>1</td>"),
    "What counts, and why states the partner rule from its day, and the partner's card counts one order left out at the Median and one with no Median on the row: "
      + J({ words: words && words.partner, walk: sw, rows: (card.match(/Left out[^<]*<\/td><td>\d+/g) || []) }));
}
