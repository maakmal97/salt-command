/* test/engine-r2d.mjs (docs/plan-engine-rust.html): NO CALLS BACK. What the snapshot's readers (engine-rs/src/port/snapshot.rs) are asked with is data,
 * never a function of their host: the memo object itself, read and written by key, no hooks, the figure B.loanUnits for the loans net, and the board's
 * cost as the cost stack or nothing.
 *   D1  a context of data alone prices: the frozen book's context sent through JSON, which can carry no function, holds none, and pricing() over
 *       it is pricingFromBook's, book for book
 *   D2  no reader reaches for anything the context does not hold: each reader the snapshot exports, over every book and the first customers of
 *       each, answers as with the plain context when it is handed one that throws on a key it lacks, and when it is handed one that holds, under every
 *       other key the engine's own code names (engine-rs/src/rt/words.rs), a function that says it was asked, and none was (the frozen book on
 *       16 Oct 2026, and the 13 Dec salt book on 18 Dec 2026, where the market, the habits and the dynamic Median run); the readers left unswept
 *       are exactly the ten that take no context (NO_CONTEXT), so a reader added later is swept or named
 *   D3  the memo is the object handed in: pricing() writes its figures there by key, each the figure a fresh read gives; a second pricing() over
 *       the same object writes nothing and answers the same, and a context with no memo answers the same
 *   D4  the Desk hands in data: snapCtx() holds B, R, W, today, over and memo and no function at any depth (the rules and the book walked whole),
 *       memo is RENDER_MEMO (null outside a render, the render's own object inside one), and B.loanUnits is loanDrawUnits(). What the engine makes in
 *       a render is its own to keep: none of it is written in that object, and it answers for as long as the Desk holds the object and no longer
 *   D5  the board the Desk draws, fiveTiersNow(), is the board on its own cost stack, pxCost(), handed in as data, for every live book; inside one
 *       render a cost moved mid-way (as boardHeadroom moves it) reads the board a fresh read gives, and moving it back reads the first
 *   D6  no reader calls what it was handed: with a function that says it was asked in place of each thing a reader takes, and then of each thing the
 *       context, the book, the walk, the rules and the override hold, none is ever asked, whatever the reader makes of it; and in the module's own
 *       source every call of a function value is of one made where it stands, on whatever road these readings do not take
 * Every assertion is red under its own mutation (test/engine-r2d.mutations.json). Invented codes only. */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FROZEN_BOOK } from "./frozen.mjs";
import { openMaster } from "../tools/payload.mjs";
import { MEMO_WATCH } from "./memo-watch.mjs";

const REPO = join(dirname(fileURLToPath(import.meta.url)), "..");
const FIXTURE_NOW = Date.parse("2026-10-16T04:00:00Z");   /* the day the frozen book's fixture was taken (test/pricing-from-book.mjs) */
const J = JSON.stringify;
const r8 = (v) => J(v, (k, x) => (typeof x === "number" ? Math.round(x * 1e8) / 1e8 : x));
const safe = (f) => { try { return r8(f()); } catch (e) { return "threw " + ((e && e.message) || e); } };

/* every path in a value at which a function sits (getters read as they stand) */
const functionsIn = (v, where = "C", seen = new Set(), out = []) => {
  if (typeof v === "function") { out.push(where); return out; }
  if (!v || typeof v !== "object" || seen.has(v) || v instanceof Date) return out;
  seen.add(v);
  for (const k of Object.keys(v)) functionsIn(v[k], where + "." + k, seen, out);
  return out;
};

/* THE TWO OTHER CONTEXTS a reader is asked with, each the plain one dressed: C, and the book, the walk and the rules in it. One throws where it is asked for a
   key it does not hold: that is the road to the engine, which reads what is there. The engine itself, asked for a key an object has not, reads undefined and says
   nothing, so the other holds something under every key its code can name: a function, which no reader takes for a figure, a list or nothing at all, and which
   says so where one calls it. What every object answers to (toString) is no key of a context. */
const guarded = (C) => {
  const strict = (o, where) => new Proxy(o, { get(t, k, r) { if (!(k in t)) throw new Error("asked for " + where + "." + String(k) + ", which the context does not hold"); return Reflect.get(t, k, r); } });
  return strict({ ...C, B: strict(C.B, "C.B"), W: strict(C.W, "C.W"), R: strict(C.R, "C.R") }, "C");
};
const KEYS = [...readFileSync(join(REPO, "engine-rs", "src", "rt", "words.rs"), "utf8").matchAll(/pub const (?:r#)?(\w+): K = K\(\d+\);/g)].map((m) => m[1]).filter((k) => !(k in {}));
const asked = [], hook = (at) => () => { if (asked.length < 5) asked.push(at); return 0; };
const planted = (C) => {
  const plant = (o, where) => { const out = { ...o }; for (const k of KEYS) if (!(k in out)) out[k] = hook(where + "." + k); return out; };
  return plant({ ...C, B: plant(C.B, "C.B"), W: plant(C.W, "C.W"), R: plant(C.R, "C.R"), over: plant({ cost: null, shrink: null }, "C.over") }, "C");
};

/* EVERY QUESTION THERE IS OF A READER, each [its name, ...what it is handed], of one book on one day. `given` is what is worked out beforehand and is
   the same for every context asked with: the customers, the sizes, the book's habits and its policy. */
const PER_BOOK = ("sizesFor shownSizes shSizes ladderFor latestLot meanLotQty priceLockState delShare avgDelivery replRate replCost quoteRate freightRate leakCharge shrinkRate nrsShare "
  + "floorShrink creditShare demandPerOrder inputs policy cost fiveTiers posInputs stockCost ruleFor marketOf marketK marketHeat marketScore dynamicRule habits newBuyers testOf testEnd "
  + "testReading driftBook pctBook hiddenFor setPricesFor").split(" ");
const PER_DAY = "shelfAt marketCover marketWalk switchOn dynamicOn dynamicOf dynamicLimit dynamicCentre lotBlend coverOn levelOn".split(" ");
const PER_CODE = "buyerProfile driftSignals driftOfNow driftOf suggestOf habitOf sizeWarn winBack alignOf".split(" ");
/* three marks of an invented calendar, two passed and one to come, so calendarLift measures and suggests */
const shift = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const marks = (day) => [[-40, -38], [-12, -10], [20, 22]].map(([from, to]) => ({ name: "Mark Q", from: shift(day, from), to: shift(day, to) }));
const asks = (C, p, day, given) => [
  ...PER_BOOK.map((n) => [n, C, p]), ["policy", C, p, true],
  ...PER_DAY.map((n) => [n, C, p, day]),
  ...["pSales", "pPurch", "openingFor", "countedFor"].map((n) => [n, C.B, p]),
  ["figures", C.B, C.R, p, C.today, null], ["marketPace", C, p, day, { pace: { short: 14, long: 56 } }], ["coverUsual", C, p, day, { days: 56, least: 14 }],
  ["habitMap", given.habits, C, p], ["calendarLift", C, p, marks(day)], ["policyOnDay", C, p, given.policy, day], ["priceReading", C, p, 30],
  ["marketReplay", C, p, 1], ["friendQuote", C, p, 1], ["tierCustomers", C], ["alignMap", C, p],
  ...given.ids.flatMap((id) => [["lateOf", C, id], ["isPartner", C, id], ...PER_CODE.map((n) => [n, C, p, id]), ...given.sizes.map((q) => ["cardQuote", C, p, id, q])]),
  ["pricing", C.B, C.R, C.today, null]];
const NO_CONTEXT = ["dynamicSaid", "dynamicWhy", "heldBefore", "isPerson", "isResellAcct", "markOf", "marketWhy", "ownerOf", "pbPriced", "rampRM"];

export async function run({ ok }) {
  const S = (await import("../engine/snapshot.mjs")).default;
  const P = (await import("../engine/position.mjs")).default;
  const RULES = (await import("../engine/rules.mjs")).default;
  const { inputsFromBook, pricingFromBook, klToday } = await import("../engine/book-inputs.mjs");
  const frozen = JSON.parse(readFileSync(FROZEN_BOOK, "utf8"));
  const salt13 = JSON.parse(readFileSync(join(REPO, "test", "fixtures", "book-1213-salt.json"), "utf8")), NOW13 = Date.parse("2026-12-18T04:00:00Z");
  /* the salt book fixture of 13 Dec 2026 reads the dynamic Median from the ship day, as test/median-dynamic.mjs reads it */
  const R13 = JSON.parse(J(RULES)); R13.TIER_RULE.salt.dynamic.since = "2026-12-13";

  /* D1: a context of data alone */
  const data = JSON.parse(J(inputsFromBook(frozen)));
  const dataFns = functionsIn({ B: data, R: RULES }), control = functionsIn({ B: Object.assign({}, data, { planted: () => 0 }) });
  const viaData = safe(() => S.pricing(data, RULES, klToday(FIXTURE_NOW), null)), viaBook = safe(() => pricingFromBook(frozen, FIXTURE_NOW).byProduct);
  const books = /^threw/.test(viaData) ? [] : Object.keys(JSON.parse(viaData));
  ok(dataFns.length === 0 && J(control) === '["C.B.planted"]' && !/^threw/.test(viaData) && viaData === viaBook && books.length >= 5
    && Object.keys(JSON.parse(viaData).salt.cards).length > 10,
    "D1: the frozen book's context sent through JSON holds no function (a planted one is found), and pricing() over it is pricingFromBook's, book for book: "
    + J({ functions: dataFns, control, books, data: viaData.slice(0, 120), equal: viaData === viaBook }));

  /* a book's context, plain, one for each book in view; `given` for it; and the day it is asked about */
  const ctxOf = (book, now, R) => {
    const B = JSON.parse(J(inputsFromBook(book))), C0 = { B, R, today: klToday(now), over: null, W: { buyUnits: 0, selfUse: 0, wavgBuy: 0, stockCost: null } };
    return (p) => ({ ...C0, memo: {}, W: P.walk(S.posInputs({ ...C0, memo: {} }, p)) });
  };
  const givenOf = (C, p, most) => {
    const all = S.tierCustomers(C), ids = all.slice(0, most);
    return { ids: ids.concat(C.B.partners.filter((x) => !ids.includes(x))), sizes: S.shownSizes(C, p), habits: S.habits(C, p), policy: S.policy(C, p, true) };
  };
  const dayOf = (now) => klToday(now).toISOString().slice(0, 10);

  /* D2: every reader, with the plain context and the two dressed ones, a book of its own to each */
  const sweep = (book, now, R) => {
    const out = { calls: 0, differ: [], threw: [], keys: KEYS.length }, swept = new Set(), day = dayOf(now), sides = [(C) => C, guarded, planted].map((dress) => [dress, ctxOf(book, now, R)]);
    asked.length = 0;
    for (const p of sides[0][1]("salt").B.prodOrder) {
      const Cs = sides.map(([dress, of]) => dress(of(p))), given = givenOf(Cs[0], p, 15), [plain, ...others] = Cs.map((C) => asks(C, p, day, given));
      plain.forEach(([n, ...a], i) => {
        if (n === "pricing" && swept.has(n)) return;   /* it prices every book, whichever is in view */
        swept.add(n);
        const was = safe(() => S[n](...a));
        others.forEach((o, side) => {
          const is = safe(() => S[n](...o[i].slice(1))), threw = /^threw/.test(is), to = threw ? out.threw : is !== was ? out.differ : [];
          out.calls++;
          if (to.length < 5) to.push(p + " " + n + (typeof a[2] === "string" ? " " + a[2] : "") + (side ? ", planted" : ", guarded") + (threw ? ": " + is.slice(0, 140) : ""));
        });
      });
    }
    /* every reader the snapshot exports is swept, but those that take no context at all (a text, a sale, a code or a figure alone) */
    return { ...out, asked: asked.slice(), swept: swept.size, rest: Object.keys(S).filter((n) => !swept.has(n)).sort() };
  };
  for (const [label, book, now, R] of [["the frozen book on 16 Oct 2026", frozen, FIXTURE_NOW, RULES], ["the 13 Dec salt book on 18 Dec 2026", salt13, NOW13, R13]]) {
    let s;
    try { s = sweep(book, now, R); } catch (e) { s = { calls: 0, differ: [], threw: ["the sweep itself: " + String((e && e.message) || e).slice(0, 140)], asked: [], keys: 0, rest: null }; }
    ok(s.calls > 600 && s.keys > 900 && s.threw.length === 0 && s.differ.length === 0 && s.asked.length === 0 && J(s.rest) === J(NO_CONTEXT),
      "D2: on " + label + ", every reader the snapshot exports (but the ten that take no context) answers as with the plain context when it is handed one that throws on a key it lacks, and one that holds under every other key the engine names a function that says it was asked, which none was: " + J(s));
  }

  /* D3: the memo is the object handed in */
  const today = klToday(FIXTURE_NOW);
  const M = Object.create(null), B1 = Object.assign(inputsFromBook(frozen), { memo: M });
  const first = safe(() => S.pricing(B1, RULES, today, null));
  const kinds = [...new Set(Object.keys(M).map((k) => k.split("|")[0]))].sort();
  const driftKey = Object.keys(M).find((k) => k.startsWith("drift|") && k.endsWith("|salt"));
  const fresh = safe(() => { const c = ctxOf(frozen, FIXTURE_NOW, RULES)("salt"); c.memo = null; return driftKey ? S.driftOfNow(c, "salt", driftKey.split("|")[1]) : null; });
  let writes = 0;
  const B2 = Object.assign(inputsFromBook(frozen), { memo: new Proxy(M, { set: (t, k, v) => { writes++; t[k] = v; return true; } }) });
  const second = safe(() => S.pricing(B2, RULES, today, null));
  const none = safe(() => S.pricing(Object.assign(inputsFromBook(frozen), { memo: null }), RULES, today, null));
  ok(["drift", "pxCost", "suggest", "tierAt"].every((k) => kinds.includes(k)) && !!driftKey && r8(M[driftKey]) === fresh && writes === 0 && second === first && none === first && !/^threw/.test(first),
    "D3: pricing() writes its figures into the memo it is handed, by key, each a fresh read's figure; a second pricing() over it writes nothing and answers the same, as does one with no memo: "
    + J({ kinds, keys: Object.keys(M).length, driftKey, sameAsFresh: !!driftKey && r8(M[driftKey]) === fresh, writes, second: second === first, none: none === first }));

  /* D4 and D5: the Desk */
  const { w } = await openMaster(process.env.SALT_MASTER || undefined);
  const rd = (e) => { try { return JSON.parse(String(w.eval("JSON.stringify(" + e + ")"))); } catch (x) { return { threw: String((x && x.message) || x) }; } };
  try {
    w.eval(MEMO_WATCH + ";window.SALT_NO_KEEP=1;");   /* S1: each tap here draws */
    const d4 = rd(`(function(){
      var C=snapCtx(),out={keys:Object.keys(C).sort(),fns:[],walked:0},seen=new Set();
      (function walk(v,where){if(typeof v==='function'){if(out.fns.length<10)out.fns.push(where);return;}
        if(!v||typeof v!=='object'||v instanceof Date||seen.has(v))return;seen.add(v);out.walked++;
        Object.keys(v).forEach(function(k){walk(v[k],where+'.'+k);});})(C,'C');
      out.rows=sales.length;out.outside=RENDER_MEMO===null&&C.memo===null;
      out.loan=typeof C.B.loanUnits==='number'&&C.B.loanUnits===loanDrawUnits();
      var on=renderNow;
      renderNow=function(){var r=on.apply(this,arguments);out.inside=RENDER_MEMO!==null&&C.memo===RENDER_MEMO;return r;};
      try{switchTab('concentration');}finally{renderNow=on;}
      out.after=RENDER_MEMO===null&&C.memo===null;
      return out;})()`);
    ok(J(d4.keys) === J(["B", "R", "W", "memo", "over", "today"]) && J(d4.fns) === "[]" && d4.walked > d4.rows && d4.outside && d4.loan && d4.inside === true && d4.after,
      "D4: the Desk's context is data: B, R, W, today, over and memo, no function at any depth (the rules and the book walked whole), memo RENDER_MEMO itself (null outside a render, the render's own object inside), and B.loanUnits the loans net: " + J(d4));
    /* what a render leaves in the Desk's memo, against what the engine made in the same render with a memo it is heard in; and one figure asked over and over, with
       the newest sales left out of the book from the second time on: it is the first one while the Desk's memo is, and a fresh one once that is another or none */
    const k4 = rd(`(function(){
      var on=renderNow,desk=[],made={},out={};
      renderNow=function(){var r=on.apply(this,arguments);desk=Object.keys(RENDER_MEMO||{});return r;};
      try{switchTab('concentration');}finally{renderNow=on;}
      var undo=__memoWatch(function(k){made[k]=1;});try{switchTab('concentration');}finally{undo();}
      out.desk=desk.length;out.engine=Object.keys(made).length;out.drift=Object.keys(made).filter(function(k){return k.indexOf('drift|')===0;}).length;
      out.wrote=desk.filter(function(k){return made[k]&&k.indexOf('pxCost|')!==0;});
      var B=snapCtx().B,d=Object.getOwnPropertyDescriptor(B,'sales'),less=sales.slice(0,-60),cost=function(){return JSON.stringify(SNAPSHOT_ENGINE.cost(snapCtx(),PROD));};
      try{RENDER_MEMO={};var whole=cost();Object.defineProperty(B,'sales',{configurable:true,enumerable:true,get:function(){return less;}});
        var held=cost();RENDER_MEMO={};var anew=cost();RENDER_MEMO=null;var bare=cost();out.held=held===whole;out.anew=anew!==whole;out.none=bare===anew;}
      finally{Object.defineProperty(B,'sales',d);RENDER_MEMO=null;}
      return out;})()`);
    ok(k4.desk > 0 && k4.drift >= 10 && J(k4.wrote) === "[]" && k4.held && k4.anew && k4.none,
      "D4: what the engine makes in a render it keeps on its own side: nothing of it is written in the Desk's memo (pxCost| is kept by both), and a figure made once answers for as long as the Desk holds that memo, and no longer: " + J(k4));
    const d5 = rd(`(function(){var keep=PROD,out={books:[],differ:[],ruled:0};
      var board=function(){return JSON.stringify(fiveTiersNow());},onStack=function(){return JSON.stringify(SNAPSHOT_ENGINE.fiveTiers(snapCtx(),PROD,pxCost()));};
      out.over={moved:0,bad:[]};
      try{liveBooks().forEach(function(p){setProd(p);recompute();out.books.push(p);
        var a=board(),b=onStack();
        if(a!==b)out.differ.push(p);if(a!=='null')out.ruled++;
        /* inside one render, with the cost moved mid-way as boardHeadroom moves it: the board reads the moved stack (as a fresh read with no
           memo does), the stack handed in agrees, and putting the cost back reads the first board again */
        var s=pxOver.cost;RENDER_MEMO={};
        try{var a0=board();pxOver.cost=pxCost().repl+50;var a1=board(),b1=onStack(),m=RENDER_MEMO;RENDER_MEMO=null;var f1=board();RENDER_MEMO=m;
          pxOver.cost=s;var a2=board();
          if(a1!==f1||a1!==b1||a2!==a0)out.over.bad.push(p);if(a1!==a0)out.over.moved++;}
        finally{pxOver.cost=s;RENDER_MEMO=null;}});}finally{setProd(keep);recompute();}
      return out;})()`);
    ok(Array.isArray(d5.books) && d5.books.length >= 2 && d5.ruled >= 2 && d5.differ.length === 0 && d5.over && d5.over.moved >= 1 && d5.over.bad.length === 0,
      "D5: the board the Desk draws is the board on its own cost stack, handed in as data, for every live book, and inside a render a cost moved mid-way reads the moved board and moving it back the first: " + J(d5));
  } finally { try { w.close(); } catch (e) { /* best effort */ } }

  /* D6: what a reader is handed, and what that holds, each in its turn a function. Each member is put to every reader there is, so the book is cut to its last
     sixty sales and the customers in them: every kind of figure the memo keeps is still made of it */
  const d6 = { taken: 0, held: 0, kinds: 0, asked: null };
  try {
    const whole = JSON.parse(J(inputsFromBook(salt13))), sales = whole.sales.slice(-60), buys = new Map();
    for (const s of sales) buys.set(S.ownerOf(s.customer), (buys.get(S.ownerOf(s.customer)) || 0) + 1);
    const B = { ...whole, sales, roster: whole.roster.filter((c) => buys.has(S.ownerOf(c))) }, over = { cost: null, shrink: null }, day = dayOf(NOW13);
    const C = { B, R: R13, today: klToday(NOW13), over: null, memo: {}, W: { buyUnits: 0, selfUse: 0, wavgBuy: 0, stockCost: null } };
    C.W = P.walk(S.posInputs(C, "salt"));
    /* the customer who bought the most of them, so there is a habit, a drift and a size of theirs to read */
    const most = S.tierCustomers(C).sort((a, b) => buys.get(S.ownerOf(b)) - buys.get(S.ownerOf(a)))[0];
    const given = { ids: [most], sizes: S.shownSizes(C, "salt").slice(0, 1), habits: S.habits(C, "salt"), policy: S.policy(C, "salt", true) };
    /* a memo to each, or a figure kept with the member as it was would answer for it */
    const own = () => ({ ...C, over, memo: {}, B: { ...B, memo: {} } });
    const put = ([n, ...a]) => { try { S[n](...a); } catch { /* what it makes of a function is not what is asked here */ } };
    asked.length = 0;
    const plain = own();
    for (const q of asks(plain, "salt", day, given)) S[q[0]](...q.slice(1));
    d6.kinds = new Set([...Object.keys(plain.memo), ...Object.keys(plain.B.memo)].map((k) => k.split("|")[0])).size;
    for (const [n, ...a] of asks(C, "salt", day, given)) a.forEach((_, i) => { d6.taken++; put([n, ...a.with(i, hook(n + ", what it takes at " + (i + 1)))]); });
    for (const at of ["C", "B", "W", "R", "over"]) for (const k of Object.keys(at === "C" ? C : own()[at])) {
      const c = own(), f = hook(at + "." + k);
      if (at === "C") c[k] = f; else c[at] = { ...c[at], [k]: f };
      d6.held++;
      for (const q of asks(c, "salt", day, given)) put(q);
    }
    d6.asked = asked.slice();
  } catch (e) { d6.threw = String((e && e.message) || e); }
  const src = readFileSync(join(REPO, "engine-rs", "src", "port", "snapshot.rs"), "utf8").replace(/^\s*\/\/.*$/gm, "");
  const calls = (src.match(/[.]call\(/g) || []).length, made = (src.match(/funcs::new\(Box::new\(/g) || []).length, onOwn = (src.match(/\}\)\)\s*[.]call\(/g) || []).length;
  ok(d6.taken > 190 && d6.held > 70 && d6.kinds >= 13 && J(d6.asked) === "[]" && calls > 0 && calls === onOwn && calls === made && !/funcs::(?!new\()/.test(src),
    "D6: no reader calls what it was handed, put in place of each thing it takes and of each the context, the book, the walk, the rules and the override hold, and the module's source calls no function value but one it made where it stands: " + J({ ...d6, calls, onOwn, made }));
}
