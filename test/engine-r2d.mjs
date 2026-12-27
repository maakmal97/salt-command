/* test/engine-r2d.mjs (docs/plan-engine-rust.html): NO CALLS BACK. engine/snapshot.mjs takes data, never a function from its
 * host, since a crate cannot call back into the page or a Worker: the memo object itself, read and written by key, no hooks, the figure
 * B.loanUnits for the loans net, and the board's cost as the cost stack or nothing.
 *   D1  a context of data alone prices: the frozen book's context sent through JSON, which can carry no function, holds none, and pricing() over
 *       it is pricingFromBook's, book for book
 *   D2  no reader reaches for anything the context does not hold: each reader the snapshot exports, over every book and the first customers of
 *       each, called with a context that throws on a key it lacks or a function it holds, answers as with the plain context (the frozen book on
 *       16 Oct 2026, and the 13 Dec salt book on 18 Dec 2026, where the market, the habits and the dynamic Median run); the readers left unswept
 *       are exactly the nine that take no context (NO_CONTEXT), so a reader added later is swept or named
 *   D3  the memo is the object handed in: pricing() writes its figures there by key, each the figure a fresh read gives; a second pricing() over
 *       the same object writes nothing and answers the same, and a context with no memo answers the same
 *   D4  the Desk hands in data: snapCtx() holds B, R, W, today, over and memo and no function at any depth (the rules and the book walked whole),
 *       memo is RENDER_MEMO (null outside a render, the render's own object inside one, where the engine's drift| keys land: the JavaScript's, for the
 *       compiled one keeps its own and leaves the object as it was), and B.loanUnits is loanDrawUnits()
 *   D5  the board the Desk draws, fiveTiersNow(), is the board on its own cost stack, pxCost(), handed in as data, for every live book; inside one
 *       render a cost moved mid-way (as boardHeadroom moves it) reads the board a fresh read gives, and moving it back reads the first
 *   D6  the snapshot's source calls nothing it was handed: no call on a member of C or B that is not a method of a list, a text, a day or a
 *       number, and no call of an exported reader's own parameter. It reads names: a call through an alias (const m=C.memo; m()) or a parameter
 *       handed to a helper that is not exported is D1's and D2's to catch, by the answer or the throw
 * Every assertion is red under its own mutation (test/engine-r2d.mutations.json). Invented codes only. */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FROZEN_BOOK } from "./frozen.mjs";
import { openMaster } from "../tools/payload.mjs";
import { listening } from "./memo-watch.mjs";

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

/* a context that throws when a reader asks it for a key it does not hold, or finds a function in it: C, C.B and C.W */
const guarded = (C) => {
  const strict = (o, where) => new Proxy(o, { get(t, k, r) {
    if (typeof k === "symbol" || k === "toJSON") return Reflect.get(t, k, r);   /* what the language itself asks of any object: JSON.stringify looks for a toJSON, and at `both` the context is written out to cross */
    if (!(k in t)) throw new Error("the reader asked " + where + "." + String(k) + ", which the context does not hold");
    const v = Reflect.get(t, k, r);
    if (typeof v === "function" && Object.prototype.hasOwnProperty.call(t, k)) throw new Error(where + "." + String(k) + " is a function");
    return v;
  } });
  return strict(Object.assign({}, C, { B: strict(C.B, "C.B"), W: strict(C.W, "C.W") }), "C");
};

export async function run({ ok }) {
  const S = (await import("../engine/snapshot.mjs")).default;
  const P = (await import("../engine/position.mjs")).default;
  const RULES = (await import("../engine/rules.mjs")).default;
  const { inputsFromBook, pricingFromBook, klToday } = await import("../engine/book-inputs.mjs");
  const frozen = JSON.parse(readFileSync(FROZEN_BOOK, "utf8"));
  const salt13 = JSON.parse(readFileSync(join(REPO, "test", "fixtures", "book-1213-salt.json"), "utf8"));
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

  /* D2: every reader with a context that holds only data */
  const ctxOf = (book, now, R) => {
    const B = JSON.parse(J(inputsFromBook(book)));
    const C0 = { B, R, today: klToday(now), over: null, memo: {}, W: { buyUnits: 0, selfUse: 0, wavgBuy: 0, stockCost: null } };
    return (p) => { const c = Object.assign({}, C0, { memo: {} }); return Object.assign(c, { W: P.walk(S.posInputs(c, p)) }); };
  };
  const perBook = [
    ["sizesFor"], ["shownSizes"], ["shSizes"], ["ladderFor"], ["latestLot"], ["meanLotQty"], ["priceLockState"], ["delShare"], ["avgDelivery"], ["replRate"],
    ["replCost"], ["quoteRate"], ["freightRate"], ["leakCharge"], ["shrinkRate"], ["nrsShare"], ["floorShrink"], ["creditShare"], ["demandPerOrder"],
    ["inputs"], ["policy"], ["policy", true], ["cost"], ["fiveTiers"], ["posInputs"], ["stockCost"], ["ruleFor"], ["marketOf"], ["marketK"], ["marketHeat"],
    ["marketScore"], ["dynamicRule"], ["habits"], ["newBuyers"], ["testOf"], ["testEnd"], ["testReading"], ["driftBook"], ["pctBook"]];
  const perDay = [["shelfAt"], ["marketCover"], ["marketWalk"], ["switchOn"], ["dynamicOn"], ["dynamicOf"], ["dynamicLimit"], ["dynamicCentre"], ["lotBlend"], ["coverOn"], ["levelOn"]];
  const perCode = [["lateOf"], ["buyerProfile", "p"], ["driftSignals", "p"], ["driftOfNow", "p"], ["driftOf", "p"], ["suggestOf", "p"], ["habitOf", "p"],
    ["sizeWarn", "p"], ["winBack", "p"], ["alignOf", "p"], ["isPartner"]];
  /* three marks of an invented calendar, two passed and one to come, so calendarLift measures and suggests */
  const shift = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
  const marks = (day) => [{ name: "Mark Q", from: shift(day, -40), to: shift(day, -38) }, { name: "Mark Q", from: shift(day, -12), to: shift(day, -10) },
    { name: "Mark Q", from: shift(day, 20), to: shift(day, 22) }];
  const sweep = (label, book, now, R) => {
    const make = ctxOf(book, now, R), day = klToday(now).toISOString().slice(0, 10), out = { calls: 0, differ: [], threw: [] }, swept = new Set();
    let plain = null, guard = null;
    const one = (reader, name, call) => {
      swept.add(reader);
      const a = safe(() => call(plain)), b = safe(() => call(guard));
      out.calls++;
      if (/^threw/.test(b)) { if (out.threw.length < 5) out.threw.push(name + ": " + b.slice(0, 140)); }
      else if (a !== b && out.differ.length < 5) out.differ.push(name);
    };
    for (const p of make("salt").B.prodOrder) {
      plain = make(p); guard = guarded(make(p));
      for (const [n, x] of perBook) one(n, p + " " + n, (C) => S[n](C, p, x));
      for (const [n] of perDay) one(n, p + " " + n + " " + day, (C) => S[n](C, p, day));
      for (const n of ["pSales", "pPurch", "openingFor", "countedFor"]) one(n, p + " " + n, (C) => S[n](C.B, p));
      one("figures", p + " figures", (C) => S.figures(C.B, C.R, p, C.today, null));
      one("hiddenFor", p + " hiddenFor", (C) => S.hiddenFor(C, p));
      one("setPricesFor", p + " setPricesFor", (C) => S.setPricesFor(C, p));
      one("marketPace", p + " marketPace " + day, (C) => S.marketPace(C, p, day, { pace: { short: 14, long: 56 } }));
      one("coverUsual", p + " coverUsual " + day, (C) => S.coverUsual(C, p, day, { days: 56, least: 14 }));
      one("habitMap", p + " habitMap", (C) => S.habitMap(S.habits(C, p), C, p));
      one("calendarLift", p + " calendarLift", (C) => S.calendarLift(C, p, marks(day)));
      one("policyOnDay", p + " policyOnDay", (C) => S.policyOnDay(C, p, S.policy(C, p, true), day));
      one("priceReading", p + " priceReading", (C) => S.priceReading(C, p, 30));
      one("marketReplay", p + " marketReplay", (C) => S.marketReplay(C, p, 1));
      one("friendQuote", p + " friendQuote", (C) => S.friendQuote(C, p, 1));
      one("tierCustomers", "tierCustomers", (C) => S.tierCustomers(C));
      one("alignMap", p + " alignMap", (C) => S.alignMap(C, p));
      const ids = S.tierCustomers(plain), pick = ids.slice(0, 15).concat(plain.B.partners.filter((x) => !ids.slice(0, 15).includes(x)));
      for (const id of pick) {
        for (const [n, withP] of perCode) one(n, p + " " + n + " " + id, (C) => (withP ? S[n](C, p, id) : S[n](C, id)));
        for (const q of S.shownSizes(plain, p)) one("cardQuote", p + " cardQuote " + id + " " + q, (C) => S.cardQuote(C, p, id, q));
      }
    }
    one("pricing", "pricing", (C) => S.pricing(C.B, C.R, C.today, null));
    /* every reader the snapshot exports is swept, but those that take no context at all (a text, a sale, a code or a figure alone) */
    const rest = Object.keys(S).filter((n) => !swept.has(n)).sort();
    return Object.assign({ label }, out, { swept: swept.size, rest });
  };
  const NO_CONTEXT = ["dynamicSaid", "dynamicWhy", "heldBefore", "isPerson", "isResellAcct", "markOf", "marketWhy", "ownerOf", "pbPriced", "rampRM"];
  for (const [label, book, now, R] of [["the frozen book on 16 Oct 2026", frozen, FIXTURE_NOW, RULES], ["the 13 Dec salt book on 18 Dec 2026", salt13, Date.parse("2026-12-18T04:00:00Z"), R13]]) {
    let s;
    try { s = sweep(label, book, now, R); } catch (e) { s = { label, calls: 0, differ: [], threw: ["the sweep itself: " + String((e && e.message) || e).slice(0, 140)], rest: null }; }
    ok(s.calls > 300 && s.threw.length === 0 && s.differ.length === 0 && J(s.rest) === J(NO_CONTEXT),
      "D2: on " + label + ", every reader the snapshot exports (but the ten that take no context), called with a context that throws on a key it lacks or a function it holds, answers as with the plain one: " + J(s));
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
  const { w } = await openMaster(process.env.SALT_MASTER || undefined), heard = await listening(w);
  const rd = (e, win = w) => { try { return JSON.parse(String(win.eval("JSON.stringify(" + e + ")"))); } catch (x) { return { threw: String((x && x.message) || x) }; } };
  try {
    const asked4 = `(function(){
      var C=snapCtx(),out={keys:Object.keys(C).sort(),fns:[],walked:0},seen=new Set();
      (function walk(v,where){if(typeof v==='function'){if(out.fns.length<10)out.fns.push(where);return;}
        if(!v||typeof v!=='object'||v instanceof Date||seen.has(v))return;seen.add(v);out.walked++;
        Object.keys(v).forEach(function(k){walk(v[k],where+'.'+k);});})(C,'C');
      out.rows=sales.length;out.outside=RENDER_MEMO===null&&C.memo===null;
      out.loan=typeof C.B.loanUnits==='number'&&C.B.loanUnits===loanDrawUnits();
      var on=renderNow,seen=null;
      renderNow=function(){var r=on.apply(this,arguments);seen={same:RENDER_MEMO!==null&&C.memo===RENDER_MEMO,drift:Object.keys(RENDER_MEMO||{}).filter(function(k){return k.indexOf('drift|')===0;}).length};return r;};
      try{switchTab('concentration');}finally{renderNow=on;}
      out.inside=seen;out.after=RENDER_MEMO===null&&C.memo===null;
      return out;})()`, d4 = rd(asked4), js4 = heard.w === w ? d4 : rd(asked4, heard.w);
    ok(J(d4.keys) === J(["B", "R", "W", "memo", "over", "today"]) && J(d4.fns) === "[]" && d4.walked > d4.rows && d4.outside && d4.loan && !!d4.inside && d4.inside.same && d4.after
      && !!js4.inside && js4.inside.same && js4.inside.drift >= 10 && (js4 === d4 || d4.inside.drift === 0),
      "D4: the Desk's context is data: B, R, W, today, over and memo, no function at any depth (the rules and the book walked whole), memo RENDER_MEMO itself (null outside a render, the render's own object inside, holding the engine's drift| keys, none of them the compiled engine's), and B.loanUnits the loans net: " + J([d4, js4 === d4 ? "the same page" : js4]));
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
  } finally { heard.shut(); try { w.close(); } catch (e) { /* best effort */ } }

  /* D6: the source calls nothing it was handed */
  const ts = (await import("typescript")).default;
  const file = join(REPO, "engine", "snapshot.mjs"), src = readFileSync(file, "utf8");
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const builtin = new Set();
  for (const proto of [Array.prototype, String.prototype, Date.prototype, Number.prototype, Object.prototype, Boolean.prototype])   /* the context holds no Map or Set */
    for (const k of Object.getOwnPropertyNames(proto)) builtin.add(k);
  for (const k of ["call", "apply", "bind"]) builtin.delete(k);   /* a host function called by another road is still a call back */
  const ret = src.slice(src.lastIndexOf("return {"));
  const exported = new Set((ret.slice(0, ret.indexOf("}")).match(/[A-Za-z]+/g) || []).filter((x) => x !== "return"));
  const calls = [], at = (n) => sf.getLineAndCharacterOfPosition(n.getStart()).line + 1;
  const visit = (n, params) => {
    if ((ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n) || ts.isArrowFunction(n))) {
      const own = n.name && exported.has(n.name.text) ? new Set(n.parameters.map((x) => x.name.getText(sf))) : null;
      ts.forEachChild(n, (c) => visit(c, own || params));
      return;
    }
    if (ts.isCallExpression(n)) {
      const e = n.expression;
      if (ts.isIdentifier(e) && params && params.has(e.text)) calls.push(at(n) + ": " + e.text + "(");
      if (ts.isPropertyAccessExpression(e)) {
        let root = e.expression; while (ts.isPropertyAccessExpression(root) || ts.isElementAccessExpression(root) || ts.isCallExpression(root)) root = root.expression;
        if (ts.isIdentifier(root) && (root.text === "C" || root.text === "B") && !builtin.has(e.name.text)) calls.push(at(n) + ": " + e.getText(sf) + "(");
      }
    }
    ts.forEachChild(n, (c) => visit(c, params));
  };
  visit(sf, null);
  ok(exported.has("fiveTiers") && exported.has("pricing") && exported.size > 80 && calls.length === 0,
    "D6: engine/snapshot.mjs calls no member of C or B but a method of a list, a text, a day or a number, and no exported reader calls its own parameter (" + exported.size + " readers): " + J(calls));
}
