/* test/median-dynamic-show.mjs: THE DYNAMIC MEDIAN WHERE HE READS IT (18 Dec 2026; his decision of 13 Dec 2026, S3b, "Demand from +20%"; docs/median-dynamic-question.md).
 * Display and words only; the engine (SNAPSHOT_ENGINE.dynamicOf, dynamicWhy, the pricing engine's dynF) is held by test/median-dynamic.mjs. On the Desk the
 * engine's answer is stubbed on the page, as test/desk-market.mjs does, so the frozen book's switch and lots do not decide what is drawn.
 *   S1  from its since the Desk's card is "Median today": the 1 unit quoted, the reason in his words, the scale every size takes, Switch off, and a table a day
 *       back to its since (1 unit, base, demand, stock)
 *   S2  switched off it says so, the day's demand and stock read "off", and the link is Switch on
 *   S3  with no lot in 28 days the base is said to have none
 *   S4  the Price test card is not drawn from the test's end and is before it; the Calendar card stands either way
 *   S5  Salt Admin on a dynamic day: the switch is Demand and stock, the scale line, the foot, both questions, and the point's hint; the move's words otherwise
 *   S6  the drafter: off and on said as demand and stock from since, the move's words before it; a point is struck at scale 1 and says what it quotes today;
 *       Salt Admin's catalogue carries the day's 1 unit and scale; a point over the Ceiling at scale 1 is refused though the day's scale would hold it
 *   S7  the scorecard's last row is what the scale added, and the replay's rows are each day's 1 unit, an off day marked; the reading's Use link offers
 *       the point on his RM 5 steps
 * Every check is red under its own mutation (test/median-dynamic-show.mutations.json). */
import { openMaster } from "../tools/payload.mjs";
import { frozenBook } from "./frozen.mjs";
import { richOwnerPage, byAct, enter } from "./maker-act.mjs";

const J = JSON.stringify;
const text = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");

export async function run({ ok, pageWork }) {
  /* ---- the Desk ---- */
  {
    const { w } = await openMaster();
    try {
      const d = w.document, E = (s) => w.eval(s);
      const hrefs = (root) => [...root.querySelectorAll("a[href^='admin?to=']")].map((a) => decodeURIComponent(a.getAttribute("href").slice("admin?to=".length)));
      const draw = () => { E("render()"); };
      E("switchTab('pricing')");
      /* the day of 13 Dec 2026 his question was answered on, read on 20 Dec, three days into the rule; 19 Dec switched off */
      const day = (t, on, one, base, demand, stock) => ({ day: t, on, one, f: +(one / 125).toFixed(6), blend: 693.75, n: 9, days: 28, base, pace: on ? 1.4 : null, demand, cover: on ? 0.2 : null, long: false, usual: on ? 0.55 : null, stock });
      const days = { "2026-12-20": day("2026-12-20", true, 139.64, 123.88, 7.57, 8.18), "2026-12-19": day("2026-12-19", false, 123.88, 123.88, 0, 0), "2026-12-18": day("2026-12-18", true, 131.45, 123.88, 7.57, 0) };
      E(`SNAPSHOT_ENGINE.dynamicOf=(C,p,t)=>(${J(days)})[t]||null`);
      E("SNAPSHOT_ENGINE.switchOn=()=>true");
      E(`SNAPSHOT_ENGINE.marketOf=()=>({day:'2026-12-20',k:0,on:true,since:'2026-12-18',dynamic:${J(days["2026-12-20"])},quote:140,supply:0.15})`);
      draw();
      const card = d.getElementById("mkCard");
      const rows = [...d.querySelectorAll("#mkLog tbody tr")].map((tr) => [...tr.children].map(text));
      ok(!!card && /^Median today demand and stock on/.test(text(card)) && text(d.getElementById("mkMove")) === "RM 140 1 unit"
        && text(d.getElementById("mkWhy")) === "Median RM 140 at 1 unit: base RM 123.88 (lots RM 693.75 for 12.5 units), demand +RM 7.57 (sales 40% above usual), stock +RM 8.18 (0.2 days of cover, usual 0.55 days)."
        && text(d.getElementById("mkScale")) === "1 unit RM 139.64 before rounding. Every size x 1.117." && !/plain/.test(text(card)),
        "S1.1 the card is Median today, demand and stock on: the day's own quote at 1 unit (RM 140), the reason in his words and the scale every size takes: " + J(text(card).slice(0, 400)));
      ok(J([...d.querySelectorAll("#mkLog thead th")].map(text)) === J(["Day", "1 unit, before rounding", "Base", "Demand", "Stock"]) && rows.length === 3
        && J(rows[0].slice(1)) === J(["RM 139.64", "RM 123.88", "RM 7.57", "RM 8.18"]) && J(rows[1].slice(1)) === J(["RM 123.88", "RM 123.88", "off", "off"]) && J(rows[2].slice(1)) === J(["RM 131.45", "RM 123.88", "RM 7.57", "RM 0"]),
        "S1.2 the table reads a day back to its since, newest first, an off day's demand and stock as off: " + J(rows));
      ok(J(hrefs(card)) === J(["market/off"]) && /Switch off/.test(text(card)), "S1.3 with his switch on the card links Switch off: " + J(hrefs(card)));

      /* S2: switched off */
      const off = day("2026-12-20", false, 123.88, 123.88, 0, 0);
      E("SNAPSHOT_ENGINE.switchOn=()=>false");
      E(`SNAPSHOT_ENGINE.marketOf=()=>({day:'2026-12-20',k:0,on:false,since:'2026-12-18',dynamic:${J(off)},quote:125})`);
      draw();
      const c2 = d.getElementById("mkCard");
      ok(/^Median today demand and stock off/.test(text(c2)) && text(d.getElementById("mkWhy")) === "Switched off: demand and stock add nothing. Median RM 125 at 1 unit, base RM 123.88 (lots RM 693.75 for 12.5 units)."
        && J(hrefs(c2)) === J(["market/on"]),
        "S2 switched off: the card says so, that demand and stock add nothing, and links Switch on: " + J([text(c2).slice(0, 200), hrefs(c2)]));

      /* S3: no lot in 28 days */
      const none = Object.assign(day("2026-12-20", true, 125, 125, 0, 0), { blend: null, n: 0 });
      E("SNAPSHOT_ENGINE.switchOn=()=>true");
      E(`SNAPSHOT_ENGINE.marketOf=()=>({day:'2026-12-20',k:0,on:true,since:'2026-12-18',dynamic:${J(none)},quote:125})`);
      draw();
      ok(text(d.getElementById("mkWhy")) === "Median RM 125 at 1 unit: base RM 125.00 (no lot in 28 days). Demand and stock add nothing.",
        "S3 with no lot in 28 days the base says so: " + J(text(d.getElementById("mkWhy"))));

      /* S7: the scorecard and the replay */
      E(`SNAPSHOT_ENGINE.marketOf=()=>({day:'2026-12-20',k:0,on:true,since:'2026-12-18',dynamic:${J(days["2026-12-20"])},quote:140})`);
      E("SNAPSHOT_ENGINE.marketScore=()=>({from:'2026-12-18',to:'2026-12-25',margin:400,prior:200,orders:20,newBuyers:3,wonBack:1,added:42})");
      E(`SNAPSHOT_ENGINE.marketReplay=()=>{window.__repMemo=RENDER_MEMO!==null;return [{day:'2026-12-18',k:0,on:true,one:131.45,f:1.0516,quote:130,paid:125,n:2},{day:'2026-12-19',k:0,on:false,one:123.88,f:0.99104,quote:125,paid:null,n:0}];}`);
      E("mkRepOpen=false");
      draw();
      const score = [...d.querySelectorAll("#mkScore tbody tr")].map((tr) => [...tr.children].map(text));
      E("SNAPSHOT_ENGINE.marketScore=()=>({from:'2026-12-14',to:'2026-12-21',margin:400,prior:200,orders:20,newBuyers:3,wonBack:1,added:42})");
      draw();
      const straddle = [...d.querySelectorAll("#mkScore tbody tr")].map((tr) => [...tr.children].map(text))[4];
      ok(score.length === 5 && J(score[4]) === J(["What the scale added", "RM 42 estimate"]) && J(straddle) === J(["What the move and the scale added", "RM 42 estimate"])
        && /^The Median replayed/.test(text(d.querySelector("#mkReplay .dsc"))),
        "S7.1 the scorecard's last row is what the scale added, the move and the scale over a week that starts before since, and the replay says the Median is replayed: " + J([score[4], straddle, text(d.querySelector("#mkReplay .dsc"))]));
      E("window.__repMemo=null;(function(){const el=document.getElementById('mkReplay');el.open=true;mkRepToggle(el);})()");
      const repMemo = E("window.__repMemo"), memoAfter = E("RENDER_MEMO===null");
      const rep = [...d.querySelectorAll("#mkRepBody tbody tr")].map((tr) => [...tr.children].map(text));
      ok(J([...d.querySelectorAll("#mkRepBody thead th")].map(text)) === J(["Day", "1 unit", "Quote at 1 unit", "Median paid at 1 unit"]) && rep.length === 2
        && J(rep[0]) === J(["2026-12-19", "RM 123.88 off", "RM 125", "-"]) && J(rep[1]) === J(["2026-12-18", "RM 131.45", "RM 130", "RM 125 (2)"]),
        "S7.2 the replay's rows are each day's 1 unit, newest first, an off day marked: " + J(rep));
      ok(repMemo === true && memoAfter === true, "S7.3 opened outside a render, the replay is read inside one task's memo, dropped after: " + J({ repMemo, memoAfter }));
      E("(function(){const el=document.getElementById('mkReplay');el.open=false;mkRepToggle(el);})()");

      /* S7.4: the 90-day reading's Use link offers the point on his RM 5 steps, and a reading with a scaled sale says it reads at scale 1 */
      E("SNAPSHOT_ENGINE.priceReading=()=>[{q:1,sales:12,declined:0,usual:158.37,best:157.5,median:125,cost:64,smaller:0,suggest:true,scaled:true,point:160}]");
      draw();
      const use = [...d.querySelectorAll("#mkReading tbody tr")].map((tr) => [...tr.children].map(text)), useHref = hrefs(d.getElementById("mkReading"));
      const scaledLine = text(d.getElementById("mkScaled"));
      E("SNAPSHOT_ENGINE.priceReading=()=>[{q:1,sales:12,declined:0,usual:150,best:150,median:125,cost:64,smaller:0,suggest:true}]");
      draw();
      const plainHref = hrefs(d.getElementById("mkReading")), plainLine = !!d.getElementById("mkScaled");
      ok(use.length === 1 && use[0][4] === "RM 157.50" && /Use RM 160/.test(use[0][use[0].length - 1]) && J(useHref) === J(["anchor/1/160"])
        && scaledLine === "From 18 Dec 2026 each sale is read at scale 1, what it paid over its day’s scale, as the Median here and your points are."
        && J(plainHref) === J(["anchor/1/150"]) && plainLine === false,
        "S7.4 the reading says the profit-best as read (RM 157.50) and its link offers RM 160, on his RM 5 steps, with a line that sales from since read at scale 1; a reading with no scaled sale offers its best: " + J({ use, useHref, scaledLine, plainHref, plainLine }));

      /* S4: the Price test ends where the dynamic Median starts; the Calendar stands */
      E("SNAPSHOT_ENGINE.testOf=()=>null");
      E("SNAPSHOT_ENGINE.calendarLift=()=>[{name:'Payday',from:'2026-11-25',to:'2026-11-27',passed:true,lift:0.4,perDay:7,measured:2}]");
      E("CK_CAL={v:1,list:[{id:'a',name:'Payday',from:'2026-11-25',to:'2026-11-27'}]};CK_CAL_TRIED=Date.now();cloudMode=()=>true");
      const today = E("snapCtx().today.toISOString().slice(0,10)");
      const dayAfter = new Date(Date.parse(today + "T00:00:00Z") + 864e5).toISOString().slice(0, 10);
      E(`SNAPSHOT_ENGINE.testEnd=()=>'${today}'`);
      draw();
      const ended = [!!d.getElementById("ckTest"), !!d.getElementById("ckCal")];
      E(`SNAPSHOT_ENGINE.testEnd=()=>'${dayAfter}'`);
      draw();
      const before = [!!d.getElementById("ckTest"), !!d.getElementById("ckCal"), text(d.getElementById("ckTestNow"))];
      ok(J(ended) === J([false, true]) && J(before) === J([true, true, "No test today"]),
        "S4 the Price test card is not drawn from the test's end and is the day before it; the Calendar card stands either way: " + J({ today, ended, before }));
    } finally { w.close(); }
  }

  /* ---- the laptop's extract (tools/book.mjs) carries what the engine's market carries, on the rule's first day ---- */
  {
    const RULES = (await import("../engine/rules.mjs")).default, since = RULES.TIER_RULE.salt.dynamic.since, NOW = Date.parse(since + "T04:00:00Z");
    const { w } = await openMaster(undefined, { before: (x) => { x.Date.now = () => NOW; } });
    try {
      const { pricingSnapshot } = await import("../tools/book.mjs");
      const m = pricingSnapshot(w).byProduct.salt.market;
      const e = w.eval("(function(){var m=SNAPSHOT_ENGINE.marketOf(snapCtx(),'salt');return JSON.stringify(m&&m.dynamic?{one:m.dynamic.one,f:m.dynamic.f}:null);})()");
      ok(m && m.day === since && m.dynamic && J(m.dynamic) === e && m.dynamic.one > 0,
        "S6.5 the laptop's extract carries the day's 1 unit and scale beside the move's fields, as the engine reads them: " + J([m, e]));
    } finally { w.close(); }
  }

  /* ---- Salt Admin ---- */
  {
    const why = "Median RM 140 at 1 unit: base RM 123.88 (lots RM 693.75 for 12.5 units), demand +RM 7.57 (sales 40% above usual), stock +RM 8.18 (0.2 days of cover, usual 0.55 days).";
    const state = { market: { day: "2026-12-20", k: 0, on: true, why, dynamic: { one: 139.64, f: 1.11712 } }, marketSizes: [0.5, 1, 6.25, 12.5], marketPoints: [{ q: 1, price: 130, from: "2026-12-18" }], marketWaiting: [] };
    const open = async () => {
      const p = await richOwnerPage({ pageWork, inputsAnswer: (j) => { Object.assign(j.catalog, JSON.parse(JSON.stringify(state))); return j; } });
      await p.work.quiet(); enter(p.d, "shop", "market"); await p.work.quiet(); return p;
    };
    const asked = async (p) => { byAct(p.d, "market.switch").click(); await p.work.quiet(); const s = p.d.getElementById("ynSheet"); return s ? text(s) : ""; };
    const read = (p) => {
      const box = p.d.getElementById("makerMarket");
      return { name: text(box.querySelector(".amb-setting__name")), scale: text(box.querySelector("[data-market-scale]")), foot: text(box.querySelector(".amb-settings__foot")), hint: text(box.querySelector("[data-market-hint]")),
        points: /Points you have set, at scale 1/.test(text(box)) ? "scale 1" : /Points you have set/.test(text(box)) ? "plain" : "" };
    };
    const p = await open(), on = read(p), qOff = await asked(p);
    ok(on.name === "Demand and stock" && on.scale === "1 unit RM 139.64 before rounding. Every size x 1.117." && on.points === "scale 1"
      && on.foot === "Salt follows lot cost over 28 days. Demand and stock each add up to RM 15 at 1 unit on unusual days."
      && on.hint === "A point is your price on a day at scale 1, when 1 unit is RM 125. The scale moves it each day with every size.",
      "S5.1 Salt Admin's switch is Demand and stock, with the scale line, the foot, the point's hint and his points said at scale 1: " + J(on));
    ok(/Switch demand and stock off\?/.test(qOff) && /Demand and stock stop adding at the next publish\. The base still follows lots\./.test(qOff),
      "S5.2 switching off asks whether to switch demand and stock off, the base still following lots: " + J(qOff));
    state.market.on = false;
    const qOn = await asked(await open());
    ok(/Switch demand and stock on\?/.test(qOn) && /Demand and stock add again from the next publish\./.test(qOn), "S5.3 switching on asks whether to switch demand and stock on, from the next publish: " + J(qOn));
    delete state.market.dynamic; state.market.on = true;
    const p0 = await open(), old = read(p0), qOld = await asked(p0);
    ok(old.name === "Market move" && old.scale === "" && old.hint === "" && old.points === "plain" && /5 a day, by what stock says/.test(old.foot) && /Switch the market move off\?/.test(qOld),
      "S5.4 with no dynamic reading the move's words stand: " + J([old, qOld.slice(0, 80)]));
  }

  /* ---- the drafter and Salt Admin's server side ---- */
  {
    const E = (await import("../engine/pricing.mjs")).default;
    const RULES = (await import("../engine/rules.mjs")).default;
    const DR = await import("../src/drafter.js");
    const MI = await import("../src/maker-inputs.js");
    const { pricingFromBook } = await import("../engine/book-inputs.mjs");
    const R = RULES.TIER_RULE.salt, since = R.dynamic.since;
    const costIn = (quote) => ({ prod: "salt", lockOn: false, lockState: { state: "none", lock: null }, lockBase: null, over: { cost: null, shrink: null },
      lot: { qty: 12.5, total: quote, rate: quote / 12.5, date: "2026-12-08" }, quoteRate: 56, repl: quote / 12.5, freightRate: 0, meanLot: 12.5, leak: null,
      costRule: { kind: "latestCogs" }, latest: { quote, freight: 0, units: 12.5, rate: +(quote / 12.5).toFixed(4) },
      costBasis: { freightPerTrip: { rm: 0 }, txnPerDelivery: { rm: 0 }, deliveredShare: { v: 0.2 } }, attrib: 1, shrinkRate: 0, avgDel: { n: 5, mean: 2 }, nrs: { share: 0.223814 } });
    const pol = (rule, f) => Object.assign({ LADDER: { round: { to: 5, up: true } }, minPerUnit: 0, timePerOrder: 0, lotFloor: {}, floorTo: 5, tierRule: rule }, f ? { dynamic: { one: +(125 * f).toFixed(2), f } } : {});
    const book = (f) => ({ state: {}, version: "v1", pricing: { byProduct: { salt: { inputs: { cost: costIn(700), policy: pol(R, f) } } } } });
    const atKL = (day) => day + "T04:00:00.000Z";
    const dayBefore = new Date(Date.parse(since + "T00:00:00Z") - 864e5).toISOString().slice(0, 10);

    const offOn = ["marketOff", "marketOn"].map((kind) => DR.marketEditRow({ at: atKL(since) }, { kind, product: "salt" }, book(1.11712)).reasoning);
    const offOnBefore = ["marketOff", "marketOn"].map((kind) => DR.marketEditRow({ at: atKL(dayBefore) }, { kind, product: "salt" }, book(1.11712)).reasoning);
    ok(offOn[0] === `Switches the salt market off from ${since}: demand and stock add nothing at the next publish. The Median still follows lot cost over 28 days, a partner's and the Floor unchanged.`
      && offOn[1] === `Switches the salt market back on from ${since}: demand and stock add again from the next publish, each up to RM 15 at 1 unit on an unusual day. The Median still follows lot cost over 28 days.`
      && /market move off from .*plain Median/.test(offOnBefore[0]) && /market move back on from .*climbs from nought/.test(offOnBefore[1]),
      "S6.1 from its since the drafter says off and on as demand and stock, and the move's words the day before: " + J([offOn, offOnBefore]));

    const f = 1.11712, d = DR.marketEditRow({ at: atKL(since) }, { kind: "anchor", product: "salt", q: 1, price: 130 }, book(f));
    const said = d && d.flags && /goes from RM (\d+) to RM (\d+)/.exec(d.flags[0]), today = d && d.flags && /today every size is x ([\d.]+), so it quotes RM (\d+) there\./.exec(d.flags[0]);
    const want = d && d.row ? E.driftAt(1, E.costStack(costIn(700)), pol(E.withPoints(R, [[1, d.row.x, 130]]), f), 0).set : null;
    const plain = DR.marketEditRow({ at: atKL(since) }, { kind: "anchor", product: "salt", q: 1, price: 130 }, book(null));
    const before = DR.marketEditRow({ at: atKL(dayBefore) }, { kind: "anchor", product: "salt", q: 1, price: 130 }, book(null));
    ok(said && +said[1] === 125 && +said[2] === 130 && today && today[1] === "1.117" && +today[2] === want && want > 130 && /That is at scale 1, when 1 unit is RM 125;/.test(d.flags[0])
      && plain && plain.flags && !/today every size/.test(plain.flags[0]),
      "S6.2 a point is struck at scale 1 (RM 125 to RM 130 at 1 unit) and says what it quotes today at x 1.117; at scale 1 it says nothing of today: " + J([d && d.flags && d.flags[0], want, plain && plain.flags && plain.flags[0]]));
    ok(d && d.reasoning.startsWith(`Re-anchors the salt Median at 1 unit from ${since}: RM 130 at scale 1, when 1 unit is RM 125. Each day the scale moves it with every size, so it follows lot cost over 28 days, and demand and stock while the market is on; today it quotes RM ${want}.`)
      && !/whatever a lot costs/.test(d.reasoning) && plain && !/today it quotes/.test(plain.reasoning) && /RM 130 at scale 1/.test(plain.reasoning)
      && before && /RM 130, which it holds whatever a lot costs/.test(before.reasoning),
      "S6.6 from since the point's reason says it is at scale 1 and moves with the scale, what it quotes today where that differs, and the day before the Hold's words: " + J([d && d.reasoning, plain && plain.reasoning, before && before.reasoning]));

    /* Salt Admin's server: the catalogue carries the day's 1 unit and scale, read off the frozen book on a day of the rule */
    const pricing = pricingFromBook(frozenBook(), new Date(since + "T04:00:00Z"));
    const cat = MI.makerInputCatalog({ state: { roster: [], associates: [], MARKET: { salt: { anchors: [] } } }, pricing, ledger: [], version: "v1" }, {}, [], []);
    const dm = cat.market && cat.market.dynamic, snapDm = pricing.byProduct.salt.market && pricing.byProduct.salt.market.dynamic;
    ok(dm && snapDm && dm.one > 0 && dm.f > 0 && dm.one === snapDm.one && dm.f === snapDm.f && Math.abs(dm.one / 125 - dm.f) < 1e-5,
      "S6.3 the snapshot's market carries the day's 1 unit and scale, and Salt Admin's catalogue passes them on: " + J([cat.market, snapDm]));

    /* a point over the Ceiling at scale 1 is outside the band, though the day's scale (x 1.5 here) would hold it */
    const ceil1 = E.driftAt(1, E.costStack(costIn(700)), pol(R), 0).ceiling, over = Math.ceil((ceil1 + 0.01) / 5) * 5;
    const ceilF = E.driftAt(1, E.costStack(costIn(700)), pol(R, 1.5), 0).ceiling;
    const r = MI.makerMarket({ at: atKL(since), kind: "anchor", product: "salt", q: 1, price: over }, book(1.5), []);
    const r1 = MI.makerMarket({ at: atKL(since), kind: "anchor", product: "salt", q: 1, price: over }, book(null), []);
    const dr = DR.marketEditRow({ at: atKL(since) }, { kind: "anchor", product: "salt", q: 1, price: over }, book(1.5));
    ok(ceilF > over && r && r.outside && r.outside.side === "over" && new RegExp(`over the Ceiling of RM ${ceil1} at 1 unit, at scale 1\\.`).test(r.error || "")
      && r1 && /at 1 unit\. Give a reason/.test(r1.error || "") && dr && dr.skip === `RM ${over} is over the Ceiling of RM ${ceil1} at 1 unit, at scale 1: a point outside the band needs his reason`,
      "S6.4 Salt Admin's server holds a point to the band at scale 1: RM " + over + " is over the Ceiling of RM " + ceil1 + " at 1 unit though the day's x 1.5 gives RM " + ceilF + ", and both refusals say it is the Ceiling at scale 1: " + J([r, r1 && r1.error, dr]));
  }
}
