/* test/engine-page.mjs (R7 of docs/plan-engine-rust.html): THE DESK'S PAGE ON THE COMPILED ENGINE.
 * The page the master carries is opened here on the frozen book moved seventy days on, to 25 Dec 2026, where the market and the day's own price run,
 * with the clock held there. Beside it stands the same page whose engine is told of no page, so that it trusts nothing and keeps no answer, and beside
 * both the Workers' engine in Node. The road is test/engine-wasm.mjs's and the crate's figures are test/engine-twin.mjs's; what only a page has is
 * here: a book taken as it stands while a render's cache is open, a file that carries its engine, a policy that lets it run, and a browser that
 * will not.
 *   P1  the binary the page carries comes out of its text byte for byte as engine-rs/pkg has it; cut short, or of another size, it is refused at
 *       once; with a letter changed it never hangs, and is refused by the unpacker or by the browser's own reading of it but for a few in a
 *       hundred, which nothing on the page can tell (tools/engine.mjs --check compares every byte)
 *   P2  the three engines have on the page the names, the kinds and the data the Workers' have, all of them and no more, a constant no caller's to
 *       change, and the window no other. Their clock is the page's, which setNow holds
 *   P3  every place of the Desk, on each book, is drawn the same to the letter by the page and by the one that keeps nothing with no error on either,
 *       and so are a render and a second visit; that the one keeps nothing and the other does is counted. A recompute() leaves the figures written
 *       here, on each book
 *   P4  every question a visit asks, under the page's own cache, is answered as the Workers' engine answers it of copies
 *   P5  no figure is an old one: a row's figure changed, one in a list inside a row, a row pushed, a row taken away and a document replaced in
 *       place, each with nobody told, then read by a render, by a bare question and, the state raised, inside the cache that was open; and a
 *       served Book taken. What was kept of the rows is asked before each and after. The other page then sends all of it anew for every question
 *   P6  what is kept is bounded: renders on a book read anew each time, a long stretch of questions with no cache open, and more words than the
 *       kept answers hold
 *   P7  tools/engine.mjs --check refuses a block of the master out of step, one letter of the binary's included, and a policy that would not let the
 *       page run what it carries, each by name; --sync mends the first and leaves the binary's letters where they are this binary's already.
 *       This checkout is in step, and its policy lets the script do that and no more. The tools that read the page's own text find there what
 *       they need
 *   P8  a browser that runs no WebAssembly, that refuses the module or that refuses the instance shows the sentence and nothing else, and nothing of
 *       the Desk's own part of the script runs after it. The page as it is served still looks for a newer build, and loads the one it finds
 *   P9  a refusal reads alike on the page and in Node: the engine's own, the language's in its kind and its words, and one of what does not cross by
 *       name; a function of the page's own that throws is heard as it threw; and every function asked with the wrong things says the same
 *   P10 the policy a render's cache serves (pxPolicy) is the one made afresh, on every book, under every override and with the Replay open, and
 *       nobody writes in it
 *   P11 a book's cost, worked out while it is in view, is the one its engine then prices it at with another in view, in the same cache; and with
 *       a book sold out, whose floor is nothing at all, one cache still answers each question with its own answer
 *   P12 a book fourteen months longer: Clients and Pricing are drawn the same to the letter by both pages, and the walk of a customer of four
 *       hundred orders is answered as his payments say, all by the one instance that opened, which holds no more than it did
 *   P13 the page opens in three parts, each run once it has come: the engine, the book with the map, the Desk. As it opens the book is sent once,
 *       and nothing is sent before it
 * Every one is red under its own mutation (test/engine-page.mutations.json). Invented codes only. */
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateRawSync } from "node:zlib";
import vm from "node:vm";
import { laterBook } from "./frozen.mjs";
import { openMaster } from "../tools/payload.mjs";
import { syncText } from "../tools/booksync.mjs";
import { LETTERS, held } from "../engine/twins.mjs";
import POSITION from "../engine/position.mjs";
import PRICING from "../engine/pricing.mjs";
import SNAPSHOT from "../engine/snapshot.mjs";

const REPO = join(dirname(fileURLToPath(import.meta.url)), ".."), MASTER = process.env.SALT_MASTER || join(REPO, "master", "salt_command.html");
const J = JSON.stringify, AT8 = (t) => (/^threw/.test(t) ? t : J(JSON.parse(t, (k, v) => (typeof v === "number" ? +v.toFixed(8) : v)))), MOVED = 70 * 864e5, AT = Date.parse("2026-10-16T04:00:00Z") + MOVED;   /* the day the frozen book was taken, moved on */
const SAYS = "The Desk cannot open here: this browser does not run its engine, WebAssembly. Update the browser, or turn Lockdown Mode off.";
/* the engines a page has: the module, its name there, and the Workers' own */
const FACES = [["position", "POSITION_ENGINE", POSITION], ["pricing", "PRICING_ENGINE", PRICING], ["snapshot", "SNAPSHOT_ENGINE", SNAPSHOT]];

const book = () => laterBook(MOVED / 864e5);
const pin = (win, at = AT) => {
  const D = win.Date;
  win.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(at); } static now() { return at; } };
};
/* THE PAGE THAT KEEPS NOTHING: this one, its engine told of no page, as a Worker's is, so each question looks at all it is asked of and no answer is kept.
   While `__bare` stands nothing is left from one question to the next either, and what is asked of is sent anew */
const forgetful = (text) => text.replace(/^(const compiled = held\(binary, .*), globalThis\.ENGINE_PAGE, tell\);$/m, "$1);").replace("if (top - base > ROOM) drop();", "if (window.__bare || top - base > ROOM) drop();");
/* that book `n` times sixty days on: its last sixty days again and again, each time with record ids of their own */
const later = (n) => {
  const b = book(), on = (x, d) => (Array.isArray(x) ? x.map((y) => on(y, d)) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, on(v, d)]))
    : typeof x === "string" && /^\d{4}-\d\d-\d\d$/.test(x) ? new Date(Date.parse(x + "T00:00:00Z") + d * 864e5).toISOString().slice(0, 10) : x), from = new Date(AT - 60 * 864e5).toISOString().slice(0, 10);
  for (const c of ["sales", "purchases"]) { const last = b[c].filter((x) => x.date >= from); for (let i = 1; i <= n; i++) for (const x of last) b[c].push({ ...on(x, 60 * i), rid: x.rid && x.rid[0] + (+x.rid.slice(1) + i * 1e4) }); }
  return b;
};
/* P12, on each page: a customer of four hundred orders, one a day, each paid the day it was made or one or two after: the walk reads every order's delays as
   they stood on the day of each. Every third is late, and never three in a row are on time between two of them, so from the first on nothing counts. WALKED is what comes
   of it but the rows */
const WALK = `(()=>{const on=d=>new Date(Date.parse('2025-06-01')+d*864e5).toISOString().slice(0,10),sales=Array.from({length:400},(_,i)=>({rid:'s'+(9000+i),customer:'ZT9-TST',date:on(i),qty:1,total:50,listRM:50,listQty:1,cash:50,
  deliveredQty:1,deliveredOn:on(i),amend:[{kind:'Payment',date:on(i+i%3),cash:50}]}));
  return JSON.stringify(POSITION_ENGINE.loyaltyWalk({purchases:[],sales,state:{REWARD:{stated:{salt:{loyal:{every:10,since:'2025-06-01'}}}},TERMS:{holdDays:1,lockDays:9,lateResetRepeat:3,lateWindowDays:30}}},'ZT9-TST'));})()`;
const WALKED = { walks: true, every: 10, since: "2025-06-01", earned: 0, units: 3, next: 0.3, paused: true, why: "late", crossings: [] };
const drawn = (w) => w.document.body.innerHTML.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
/* where two texts part, with a little of each */
const part = (a, b, [one, other] = ["keeping nothing", "the page"]) => {
  if (a === b) return "the same";
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return `at letter ${i} ${one} ${J(a.slice(Math.max(0, i - 50), i + 90))}, ${other} ${J(b.slice(Math.max(0, i - 50), i + 90))}`;
};
/* where two answers part, whichever realm each was made in; or null */
const apart = (a, b, at = "") => {
  if (Object.is(a, b)) return null;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return `${at || "the answer"}: in Node ${String(J(a)).slice(0, 80)}, on the page ${String(J(b)).slice(0, 80)}`;
  const kind = Object.prototype.toString.call(a), ka = Object.keys(a), kb = Object.keys(b);
  if (kind !== Object.prototype.toString.call(b) || J(ka) !== J(kb)) return `${at || "the answer"}: in Node ${kind} ${ka.slice(0, 12)}, on the page ${Object.prototype.toString.call(b)} ${kb.slice(0, 12)}`;
  if (kind === "[object Date]" && !Object.is(+a, +b)) return at + ": two days";
  if (kind === "[object Set]" || kind === "[object Map]") return apart([...a], [...b], at);
  for (const k of ka) { const d = apart(a[k], b[k], at + "." + k); if (d) return d; }
  return null;
};
/* what a question is asked of, as another would hold it: one object of it met twice is one in the copy, a getter is what it answers, a function goes as it is.
   `met` says what of it has its copy already */
const copied = (x, met) => {
  if (typeof x !== "object" || x === null) return x;
  if (met.has(x)) return met.get(x);
  const kind = Object.prototype.toString.call(x), y = Array.isArray(x) ? [] : kind === "[object Date]" ? new Date(+x) : kind === "[object Set]" ? new Set() : kind === "[object Map]" ? new Map() : {};
  met.set(x, y);
  if (y instanceof Set) for (const v of x) y.add(copied(v, met));
  else if (y instanceof Map) for (const [k, v] of x) y.set(copied(k, met), copied(v, met));
  else for (const k of Object.keys(x)) y[k] = copied(x[k], met);
  return y;
};
/* the engine's own door on a page about to open: the questions that go through it, the objects sent, and how many had been each time a book came to stand there */
const door = (win) => {
  const W = win.WebAssembly, n = win.__door = { asked: 0, sent: 0, stood: [] };
  win.WebAssembly = { Module: W.Module, RuntimeError: W.RuntimeError, Instance: class {
    constructor(m, i) {
      const its = this.exports = { ...new W.Instance(m, i).exports }, { salt_ask: ask, salt_level: level } = its;
      for (const k of ["salt_hold_object", "salt_hold_list"]) { const f = its[k]; its[k] = (many) => { n.sent++; return f(many); }; }
      its.salt_ask = (no, many) => { n.asked++; return ask(no, many); };
      its.salt_level = () => { n.stood.push(n.sent); return level(); };
    }
  } };
};

/* P2: some of the data, a pattern and a list among it, and on each page its clock, with the one question that reads the clock itself: whether a customer four days
   late is paused, no day given */
const DATA = { TRIP_RE: "data /^t[0-9]{6,16}$/", LIGHT_DAYS: 'data {"fast":7,"low":3}', HANDOVER: 'data ["delivered","collected"]', BUCKET_SFX: 'data "-R"', LIFT_MIN: "data -0.3", txStat: "a function" };
const CLOCK = `(()=>{const E=POSITION_ENGINE,late=()=>E.loyaltyWalk({purchases:[],sales:[{rid:'s1',customer:'ZT9-TST',date:'2026-12-20',qty:1,total:50,cash:0,deliveredQty:1,deliveredOn:'2026-12-20'}],
  state:{REWARD:{stated:{salt:{loyal:{every:10,since:'2026-12-01'}}}},TERMS:{holdDays:1,lockDays:9,lateResetRepeat:3,lateWindowDays:30}}},'ZT9-TST').paused;
  return JSON.stringify([E.now(),late(),E.setNow('2026-12-20T04:00:00Z'),E.now(),late(),E.setNow(null),E.now(),late()]);})()`;

/* P3, on each page: ten times in one open cache a question of the whole book, of a row, of a word and of two. What came of it: the questions that reached the
   engine, how often the row was looked at, and the objects sent */
const KEEPS = `(()=>{const E=POSITION_ENGINE,s=sales[0],I=posInputs(),d=__door,was=[d.asked,d.sent];let looks=0;
  Object.defineProperty(s,'seen',{get(){looks++;return 1;},enumerable:true,configurable:true});RENDER_MEMO={};
  try{for(let i=0;i<10;i++){E.walk(I);E.txPaid(s);E.isBucket('ZT1-KPS');E.ownsCode('ZT1-KPS','ZT2-KPS');}}finally{RENDER_MEMO=null;delete s.seen;}
  return JSON.stringify([d.asked-was[0],looks,d.sent-was[1]]);})()`;
/* what recompute() leaves for the page to draw, and what it comes to on each book, to eight places */
const RECOMPUTED = "buyUnits,buyRM,wavgBuy,soldUnits,ledgerStock,currentStock,selfUse,surplus,revTotal,revCollected,arGross,ar,advTotal,writtenOffRM,defUnits,supRecovGross,supRecovNet,supLostRM,cogs,grossMargin,marginPct";
const FIGURES = {
  salt: [631.25, 32025, 50.83486599, 527.56, 108.59, 20.14, 88.45, 0, 45733, 44068.4, 340, 0, 340, 260, 7, 750, 0, 0, 27181.43, 18551.57, 40.5649531],
  oil: [410, 3074, 7.49959839, 261, 154, 10, 144, 0, 2651.5, 2686.5, 0, 0, 0, 0, 0, 0, 0, 0, 1921.60598394, 729.89401606, 27.52758876],
  candy: [45, 1770, 39.33333333, 33, 12, 11, 1, 0, 1590, 1590, 0, 0, 0, 0, 0, 0, 0, 0, 886, 704, 44.27672956],
  rice: [100, 320, 3.2, 54, 46, 29, 17, 0, 343, 328, 15, 0, 15, 0, 0, 0, 0, 0, 178.2, 164.8, 48.04664723],
};

/* P5, on each page: the figures read; the five ways the book is changed, nobody told; and the roads a reader comes by. Each road first asks
   everything twice in one cache, so that whatever is kept is kept. From the change on the page that keeps nothing is sent all of it anew for every question */
const STALE = `(function(){
  const E=POSITION_ENGINE,S=SNAPSHOT_ENGINE,copy=x=>JSON.parse(JSON.stringify(x)),swap=(o,c)=>{Object.keys(o).forEach(k=>delete o[k]);Object.assign(o,c);};
  const rows=()=>[sales.map(s=>[E.txStat(s),E.txPrice(s),E.txPendRM(s),E.txHandSteps(s)]),purchases.map(p=>[E.poStat(p),E.poCash(p),E.poRate(p),E.rowMoves(p)])];
  const read=()=>JSON.stringify([rows(),E.walk(posInputs()),S.policy(snapCtx(),PROD),S.marketOf(snapCtx(),PROD)]),twice=()=>{read();return read();};
  const open=f=>{RENDER_MEMO={};try{return f();}finally{RENDER_MEMO=null;}},last=a=>a.filter(x=>(x.product||'salt')===PROD&&!x.cancelled&&!x.defaulted).slice(-1)[0];
  const body=()=>document.body.innerHTML.replace(/<script\\b[^>]*>[\\s\\S]*?<\\/script>/g,'');
  let n=0;
  const change={
    figure(){last(sales).cash+=5;last(sales).total+=10;last(purchases).total+=20;last(purchases).cash+=15;},
    step(){const s=sales.filter(x=>(x.product||'salt')===PROD&&!x.cancelled&&!x.defaulted&&(x.amend||[]).some(a=>a.kind==='Fulfilment'&&!a.undone&&a.kg>1)).slice(-1)[0],a=s.amend.find(a=>a.kind==='Fulfilment'&&!a.undone&&a.kg>1);a.kg-=0.5;},
    pushed(){n++;sales.push(Object.assign(copy(last(sales)),{rid:'s99'+n,customer:'ZT9-TST'}));purchases.push(Object.assign(copy(last(purchases)),{rid:'p99'+n,supplier:'ZT9-TST'}));},
    removed(){sales.splice(sales.indexOf(last(sales)),1);purchases.splice(purchases.indexOf(last(purchases)),1);},
    document(){n++;const o=copy(PROD_OPENING),p=copy(PRICE_SET);o[PROD].qty+=n;p[PROD].prices={1:125+5*n};swap(PROD_OPENING,o);swap(PRICE_SET,p);
      swap(MARKET_BOOK,{[PROD]:{switch:[{on:n%2===0,from:'2026-12-20',at:'ZT9-TST'}]}});},
  };
  const road={
    render(f){const was=open(twice),w=body();f();render();const now=body();return [was!==open(read)&&w!==now,now,open(twice)];},
    bare(f){const was=open(twice);f();const now=read();return [was!==now,now,read()];},
    open(f){return open(()=>{const was=twice();f();bookDirty();const now=read();return [was!==now,now,read()];});},
  };
  const after=(how,f)=>{try{return JSON.stringify(road[how](()=>{f();window.__bare=true;}));}finally{window.__bare=false;}};
  window.__stale=(what,how)=>after(how,change[what]);
  /* a served Book, as /book/page answers it, taken by the page's own hand */
  window.__served=()=>{const b={STATED_STOCK:BOOK_STATED,QUEUE_COMMITTED:BOOK_MARK};Object.keys(BOOK_LISTS).forEach(k=>{b[k]=BOOK_LISTS[k];});Object.keys(BOOK_DOCS).forEach(k=>{b[k]=BOOK_DOCS[k];});b.MARKET=MARKET_BOOK;
    const j=copy({ok:true,rev:5,booked:[],book:b});last(j.book.sales).cash+=7;last(j.book.purchases).total+=9;j.book.PROD_OPENING[PROD].qty+=2;
    return after('render',()=>{const no=bookApply(j);if(no)throw new Error(no);applyOverlay();});};
})()`;

/* P9: one question, and what came of it, on the pages and in Node; and what some of them come to */
const SAY = "(E,k,args)=>{try{return 'gave '+JSON.stringify(E[k](...args));}catch(e){return e.name+': '+e.message;}}";
const SAID = [
  ["POSITION_ENGINE", "ledgerAmendmentEntry", "[{at:'2026-12-25T04:00:00.000Z',row:{rid:'s1',customer:'ZT9-TST',date:'2026-12-20'},direction:'SELL',kind:'Nonsense',date:'2026-12-25'}]", "Error: This amendment kind is retired or unsupported."],
  ["POSITION_ENGINE", "setNow", "['no instant']", "Error: setNow: not an instant"],
  ["POSITION_ENGINE", "txStat", "[null]", "TypeError: Cannot read properties of null (reading 'cancelled')"],
  ["PRICING_ENGINE", "board", "[]", "TypeError: Cannot read properties of undefined (reading 'map')"],
  ["POSITION_ENGINE", "r3Until", "[{}]", "RangeError: Invalid time value"],
  ["POSITION_ENGINE", "ownerCode", "[]", "gave undefined"],
  ["POSITION_ENGINE", "appointBucket", "[]", "gave null"],
  ["PRICING_ENGINE", "liftRange", "[null]", 'gave {"min":-0.3,"max":0.3}'],
  ["SNAPSHOT_ENGINE", "marketWhy", "[{}]", 'gave "Median NaN: NaN days of cover."'],
  ["POSITION_ENGINE", "editEntry", "['x']", "Error: engine position.editEntry: not carried: the language's own 'at' of string"],
];

/* P10, on each page: each policy served from an open cache is held against one made with none open, at its first service under that key and again when
   the place has been drawn, and its text against the first at every service between */
const SERVED = `(function(){
  const own=pxPolicy,say=JSON.stringify,off=[],keys=new Set();let first=new Map(),memo=null,busy=false,n=0;
  const fresh=()=>{const m=RENDER_MEMO;RENDER_MEMO=null;busy=true;try{return say(own());}finally{RENDER_MEMO=m;busy=false;}};
  const bad=(k,why)=>{if(off.length<4)off.push(k+' '+why);};
  const close=()=>{const P=PROD,over=pxOver;for(const [k,t] of first){const [p,c,s]=k.split('|');PROD=p;pxOver=Object.assign({},over,{cost:c==='null'?null:+c,shrink:s==='null'?null:+s});if(fresh()!==t)bad(k,'has moved by the end');}PROD=P;pxOver=over;first=new Map();memo=null;};
  pxPolicy=function(){const r=own();if(busy||!RENDER_MEMO)return r;
    if(RENDER_MEMO!==memo){first=new Map();memo=RENDER_MEMO;}
    n++;const k=PROD+'|'+pxOver.cost+'|'+pxOver.shrink,t=say(r),was=first.get(k);keys.add(k);
    if(was===undefined){first.set(k,t);if(fresh()!==t)bad(k,'is not the one made afresh');}else if(was!==t)bad(k,'was written in');
    return r;};
  window.__policies={close,done(){close();pxPolicy=own;return say({n,keys:keys.size,books:new Set([...keys].map(k=>k.split('|')[0])).size,off});}};
})()`;

export async function run({ ok }) {
  const dir = mkdtempSync(join(tmpdir(), "engine-page-")), windows = [];
  const file = (name, text) => { const f = join(dir, name); writeFileSync(f, text); return f; };
  const open = async (path, before, at) => {
    const errors = [], { w } = await openMaster(path, { before(win) { pin(win, at); win.addEventListener("error", (e) => errors.push(String((e.error && e.error.stack) || e.message).slice(0, 300))); if (before) before(win); } });
    windows.push(w);
    return { w, errors, rd: (e) => JSON.parse(String(w.eval("JSON.stringify(" + e + ")"))) };
  };
  try {
    const module = readFileSync(join(REPO, "engine-rs", "pkg", "salt_page.wasm")), carried = readFileSync(MASTER, "utf8"), text = syncText(carried, book()), page = file("page.html", text);

    /* ---- P1 ---- */
    {
      const letters = (/^const BINARY="([^"]*)";$/m.exec(text) || [])[1] || "", own = /^const unpack = \(text, size\) => \{\n[\s\S]*?\n\};$/m.exec(text);
      /* the page's own unpacker, in a room of its own with a clock on it: what never ends is stopped, and nothing is tried after it */
      const room = vm.createContext({}), out = (t, n) => { room.t = t; room.n = n; return vm.runInContext("unpack(t,n)", room, { timeout: 4000 }); };
      let hung = false;
      vm.runInContext(`const LETTERS=${J(LETTERS)};${own ? own[0] : ""};globalThis.unpack=unpack;`, room);
      const tried = (t, n) => { if (hung) return "never ends"; try { return Buffer.from(out(t, n)).equals(module) ? "the same" : "other bytes"; } catch (e) { hung = /timed out/.test(e.message); return hung ? "never ends" : e.message; } };
      const NO = "engine: the page's binary is not as it was written";
      /* two words, and not one: the last may hold nothing but the noughts that fill it, and then what is cut off is nothing */
      const whole = tried(letters, module.length), cut = [8, 400, Math.floor(letters.length / 8) * 4, letters.length - 4].map((n) => tried(letters.slice(0, -n), module.length)), sizes = [module.length - 1, module.length + 1, 1000, 0].map((n) => tried(letters, n));
      ok(whole === "the same" && letters.length > 3e5, `P1 the binary the page carries comes out of its ${letters.length} letters byte for byte as engine-rs/pkg/salt_page.wasm, ${module.length} bytes: ` + whole);
      ok(cut.every((x) => x === NO), "P1 with its tail cut off, by two words, a hundred, half of it and all but one, it is refused at once: " + J(cut));
      ok(sizes.every((x) => x === NO), "P1 of another size than the page names, one byte less, one more, a thousand and none, it is refused at once: " + J(sizes));
      let seed = 7; const some = (n) => { seed = (seed * 69069 + 1) & 0x7fffffff; return (seed >>> 8) % n; };
      const came = { "by the unpacker": 0, "by the browser": 0, "through": 0, "never ends": 0 };
      for (let i = 0; i < 40; i++) {
        const at = some(letters.length), t = letters.slice(0, at) + LETTERS[(LETTERS.indexOf(letters[at]) + 1 + some(63)) % 64] + letters.slice(at + 1), r = tried(t, module.length);
        if (r === NO || r === "never ends") came[r === NO ? "by the unpacker" : r]++; else { try { new WebAssembly.Module(Buffer.from(out(t, module.length))); came.through++; } catch { came["by the browser"]++; } }
      }
      ok(came["never ends"] === 0 && came.through <= 12 && came["by the unpacker"] > 10, "P1 with a letter changed it never hangs and is refused, but for the few whose bytes are another engine's nobody can tell from this one: of forty, " + J(came));
    }

    /* the page, and the one that keeps nothing; and a third for P4, whose engines are wrapped before the Desk's script takes hold of them. Each answers for itself, and
       while `asking` the Workers' is put the same question of copies. The render's cache is the engine's to write in, so in Node it has one of its own for each */
    let asking = false, inside = false, calls = 0, differ = 0;
    const who = new Set(), found = [], memos = new WeakMap(), unit = new WebAssembly.Module(module);
    const beside = (win) => (faces) => {
      for (const [mod, name, its] of FACES) for (const [k, own] of Object.entries(faces[name])) {
        if (typeof own !== "function" || k === "now" || k === "setNow") continue;
        faces[name][k] = function (...a) {
          if (!asking || inside) return own.apply(this, a);
          calls++;
          who.add(mod + "." + k);
          const met = new Map(), memo = win.ENGINE_PAGE.memo(), did = (f) => { try { return [f()]; } catch (e) { return [undefined, e]; } };
          if (memo !== null) met.set(memo, memos.get(memo) || memos.set(memo, {}).get(memo));
          inside = true;
          let b, r, n;
          try { b = a.map((x) => copied(x, met)); r = did(() => own.apply(this, a)); n = did(() => its[k](...b)); } finally { inside = false; }
          const said = ([, e]) => (e === undefined ? "answered" : `threw ${e && e.name}: ${e && e.message}`), no = said(n) !== said(r) ? `in Node ${said(n)}, on the page ${said(r)}` : differ < 50 && r.length === 1 ? apart(n[0], r[0]) : null;
          if (no) { differ++; if (found.length < 4) found.push(mod + "." + k + " " + no.slice(0, 200)); }
          if (r.length > 1) throw r[1];
          return r[0];
        };
      }
    };
    /* C's window also says what names it has before the engine's part of the script, and after it */
    const NAMES = "Object.getOwnPropertyNames(window)", hooked = text.replace("/* ==== ENGINE wasm: ", (s) => `window.__names.push(${NAMES});\n` + s)
      .replace("/* ==== END ENGINE snapshot ==== */", (s) => s + `\nwindow.__names.push(${NAMES});window.__beside({${FACES.map(([, name]) => name)}});`);
    const A = await open(file("forgetful.html", forgetful(text)), door), B = await open(page, door), C = await open(file("hooked.html", hooked), (win) => { win.__names = []; win.__beside = beside(win); });
    const both = (code) => [A, B].map((p) => { try { return String(p.w.eval(code)); } catch (e) { return "threw " + String((e && e.stack) || e).slice(0, 300); } });

    /* ---- P2 ---- */
    {
      const kind = (v) => (typeof v === "function" ? "a function" : "data " + (Object.prototype.toString.call(v) === "[object RegExp]" ? v : J(v))), off = [], all = {};
      let n = 0;
      for (const [mod, name, its] of FACES) {
        const has = B.w.eval(name);
        Object.assign(all, has);
        n += Object.keys(its).length;
        for (const k of new Set([...Object.keys(its), ...Object.keys(has)])) if (!(k in its) || !(k in has) || kind(its[k]) !== kind(has[k])) off.push(mod + "." + k);
      }
      ok(!off.length && n > 300, `P2 the page's three engines have the names, the kinds and the data of the Workers', all ${n} and no more: ` + J(off.slice(0, 6)));
      const some = Object.keys(DATA).filter((k) => kind(all[k]) !== DATA[k]);
      ok(!some.length, `P2 and ${Object.keys(DATA).join(", ")} are as written here: ` + J(some.map((k) => [k, kind(all[k])])));
      const lists = [unit, new WebAssembly.Module(readFileSync(join(REPO, "engine-rs", "pkg", "salt_engine.wasm")))].map((m) => J([...held(() => m, Date.now).exports()].filter(([k]) => FACES.some(([mod]) => k.startsWith(mod + "."))).map(([k, [, many]]) => [k, many])));
      ok(lists[0] === lists[1] && lists[0].includes("position.TRIP_RE"), "P2 the page's build of the crate lists for the three modules all that the Workers' does, constants too: " + part(lists[1], lists[0], ["the Workers'", "the page's"]));
      const free = B.rd("Object.entries({...POSITION_ENGINE,...PRICING_ENGINE,...SNAPSHOT_ENGINE}).filter(([k,v])=>/^[A-Z]/.test(k)&&typeof v==='object'&&!Object.isFrozen(v)).map(([k])=>k)");
      ok(J(free) === '["TIP_ID"]', "P2 a constant of the engine's is nobody's to change, a list or a pattern as well; only the one the names' own text holds is loose: " + J(free));
      const [was, now] = C.w.__names, more = now.filter((k) => !was.includes(k));
      ok(was.length > 100 && J(more) === '["ENGINE_PAGE"]', `P2 of the ${now.length} names the window has, the engine's part of the script brings ENGINE_PAGE and no other: ` + J(more));
      const told = both(CLOCK), then = Date.parse("2026-12-20T04:00:00Z"), due = J([AT, true, null, then, false, then, AT, true]);
      ok(told.every((t) => t === due), "P2 the clock of each is the page's own, is held where setNow puts it and let go again, and the question that reads it is answered by it: " + J(told));
    }

    /* ---- P3 ---- */
    const places = B.rd("VIEWS.map(v=>[v.id,...v.parts])").flat(), books = B.rd("liveBooks()"), OF = ["today", "money", "stock", "forward", "sourcing", "price", "analysis"];
    const visit = (all) => {
      const off = [], texts = new Set();
      for (const [p, v] of all) { const threw = both(`if(PROD!==${J(p)})setProd(${J(p)});switchTab(${J(v)});0`).filter((t) => t !== "0"), [a, b] = [A, B].map((x) => drawn(x.w)); texts.add(a); if (a !== b || a.length < 5000 || threw.length) off.push(`${v} of ${p} ${threw.join(" ")} ${part(a, b)}`); }
      return { off, n: all.length, texts: texts.size };
    };
    const every = places.map((v) => [books[0], v]), others = books.slice(1).flatMap((p) => OF.map((v) => [p, v]));
    {
      const counted = both(KEEPS), bare = (A.w.__bare = true) && both(KEEPS)[0], [a, b, c] = [...counted, bare].map((t) => (t.startsWith("threw") ? [t] : JSON.parse(t)));
      A.w.__bare = false;
      ok(J(a.slice(0, 2)) === "[40,20]" && J(b.slice(0, 2)) === "[13,1]" && J(c.slice(0, 2)) === "[40,20]" && a[2] < 100 && c[2] > 5000,
        "P3 of four questions asked ten times in one open cache, of the whole book, of a row, of a word and of two, the page it is held against hands all forty to its engine, looks at the row for each of the twenty that hold it and, where it is told to, sends the book anew each time; the page looks at it once and asks thirteen: " + J([a, b, c]));
      const r = visit([...others, ...every]);
      ok(!r.off.length && r.texts === r.n && books.length > 3, `P3 every place of the Desk, ${places.length} on ${books[0]} and ${OF.length} on each other book, is drawn the same to the letter by both pages, ${r.texts} of ${r.n} unlike one another: ` + J(r.off.slice(0, 3)));
      const [m, k] = both("render()") && [A, B].map((x) => drawn(x.w)), left = both(`(()=>{const P=PROD,out={};try{for(const p of liveBooks()){PROD=p;recompute();out[p]=[${RECOMPUTED}];}}finally{PROD=P;recompute();}return JSON.stringify(out);})()`);
      ok(m === k && m.length > 5000, "P3 a render by hand draws the same: " + part(m, k));
      ok(left[0] === left[1] && AT8(left[0]) === J(FIGURES), `P3 a bare recompute() leaves the ${RECOMPUTED.split(",").length} figures written here on each of the ${books.length} books, to eight places, and the same to the letter on both pages: ` + left.map((t) => part(J(FIGURES), AT8(t), ["here", "there"])).join("; ") + "; " + part(...left));
      const again = visit(every);
      ok(!again.off.length, "P3 a second visit draws the same: " + J(again.off.slice(0, 3)));
      ok(!A.errors.length && !B.errors.length, "P3 with no error on either page: " + J([A.errors.slice(0, 2), B.errors.slice(0, 2)]));
    }

    /* ---- P4 ---- */
    {
      const threw = [], was = POSITION.setNow(AT);
      asking = true;
      /* another book first: Today is worked out again for the book it is come back to */
      try { for (const [p, v] of [[books[1], "today"], ...every]) try { C.w.eval(`if(PROD!==${J(p)})setProd(${J(p)});switchTab(${J(v)})`); } catch (e) { threw.push(v + " " + e.message); } } finally { asking = false; POSITION.setNow(was); }
      ok(!differ && !threw.length && !C.errors.length && calls > 1e5 && who.size > 100, `P4 every question of a visit to the ${places.length} places of ${books[0]} from another book, ${calls} of ${who.size} functions, is answered by the page under its own cache as by the Workers' engine, which is handed copies and keeps nothing: ${differ} apart ` + J([found, threw.slice(0, 2), C.errors.slice(0, 2)]));
    }

    /* ---- P10 ---- */
    {
      both(SERVED);
      const go = (code) => both(code + ";__policies.close()"), KEYS = "[[null,null],[52.5,null],[null,12],[61.25,8]]", body = () => both("document.getElementById('mkRepBody').innerHTML");
      for (const v of ["today", "overview", "price"]) go(`switchTab(${J(v)})`);
      go("mkRepToggle({open:true})"); go("render()");
      const replay = body();
      go("mkRepToggle({open:false});eachBook(()=>[ladderAsk(1),floorTotal(2),boardHeadroom()])");
      /* one cache, every book under every override, there and back, the Replay read between */
      go(`taskMemo(()=>{const P=PROD,O=pxOver,all=[];for(const p of liveBooks())for(const [cost,shrink] of ${KEYS})all.push([p,cost,shrink]);const ask=l=>{for(const [p,cost,shrink] of l){PROD=p;pxOver=Object.assign({},O,{cost,shrink});pxPolicy();}};ask(all);PROD=P;pxOver=O;mkRepBody();ask(all.reverse());PROD=P;pxOver=O;})`);
      const r = both("__policies.done()").map((t) => (t.startsWith("threw") ? { off: [t] } : JSON.parse(t)));
      ok(replay[0] === replay[1] && replay[0].length > 3000, "P10 the Replay opened is drawn alike by both pages: " + part(...replay));
      for (const [i, which] of ["the page that keeps nothing", "the page"].entries()) ok(!r[i].off.length && r[i].n > 1000 && r[i].keys >= 4 * books.length && r[i].books >= books.length,
        `P10 on ${which} the policy a render's cache serves is the one made afresh and is as it was at every service after, boardHeadroom's walk and the open Replay among them: ` + J(r[i]));
    }

    /* ---- P11 ---- */
    {
      /* a book's cost reads the walk of the book in view, so it is right where it was worked out with that book in view, and the engine must find it there */
      const costs = both(`JSON.stringify((()=>{const P=PROD,all=liveBooks(),of=()=>all.map(p=>SNAPSHOT_ENGINE.cost(snapCtx(),p).floorEx),out=[];
        try{for(const v of all){PROD=v;recompute();out.push(taskMemo(()=>{const own=eachBook(()=>pxCost().floorEx);return [all.map(p=>own[p]),of()];}));}}finally{PROD=P;recompute();}return out;})())`), COSTS = [68.479897, 9.328252, null, 4.080441], due = J(books.map(() => [COSTS, COSTS]));
      ok(costs.every((c) => c === due), `P11 whichever book is in view, the engine prices each at the cost its own walk came to, ${J(COSTS)} for ${books.join(", ")}: ` + costs.map((c) => part(due, c, ["here", "there"])).join("; "));
      /* every book sold out in its turn, each on the rule that asks what of it is unsold: for all but salt a word the engine first meets in these questions (no recompute() before them), and with nothing left its answer is nothing at all */
      const gone = both(`JSON.stringify((()=>{const P=PROD,was=BOOK_STATED,U=PRICING_RULES.RULES.unsoldFloor,q=[()=>pxPolicy(),()=>pxInputs(),()=>pxCost(),()=>friendQuote(3),()=>pxMarket(),()=>SNAPSHOT_ENGINE.fiveTiers(snapCtx(),PROD)],say=f=>{try{return f();}catch(e){return 'threw '+e.message;}},out=[];
        BOOK_STATED=0;try{for(const p of liveBooks()){const had=U[p],O=PROD_OPENING[p],left=O.stated;U[p]=true;O.stated=0;PROD=p;bookDirty();for(let i=0;i<q.length;i++)out.push(taskMemo(()=>[...q.slice(i),...q.slice(0,i),()=>p,()=>'unsold' in pxInputs()].map(say)));O.stated=left;if(had===undefined)delete U[p];}}finally{BOOK_STATED=was;PROD=P;bookDirty();recompute();}return out;})())`), none = gone[0].startsWith("threw") ? [] : JSON.parse(gone[0]);
      ok(gone[0] === gone[1] && none.length === 6 * books.length && none.every((r) => r[7] === false) && !/threw/.test(gone[0]), "P11 and with a book sold out one cache answers each question with its own answer, whichever is asked first: " + part(...gone) + ", " + J([...new Set(none.map((r) => r.slice(6).join(" ")))]));
    }

    /* ---- P12 ---- */
    {
      const far = later(7), long = syncText(carried, far), at = AT + 7 * 60 * 864e5, L = await open(file("far-forgetful.html", forgetful(long)), null, at), R = await open(file("far.html", long), null, at);
      const first = R.w.eval("ENGINE.engine()"), off = [], stands = [];
      /* the first one's opening transition had its time while the second opened */
      for (const { w } of [L, R]) for (const e of w.document.querySelectorAll(".switching")) e.classList.remove("switching");
      for (const v of ["people", "price"]) {
        const threw = [L, R].map((x) => { try { x.w.eval(`switchTab(${J(v)})`); return ""; } catch (e) { return "threw " + e.message; } }).filter(Boolean), [a, b] = [L, R].map((x) => drawn(x.w));
        if (a !== b || a.length < 5000 || threw.length) off.push(`${v} ${threw.join(" ")} ${part(a, b)}`);
        stands.push(R.w.eval("ENGINE.engine()") === first ? first.salt_held() / 1048576 : NaN);
      }
      const walks = [L, R].map((x) => { try { return x.w.eval(WALK); } catch (e) { return "threw " + e.message; } }), { rows = [], ...said } = walks[1].startsWith("threw") ? {} : JSON.parse(walks[1]);
      stands.push(R.w.eval("ENGINE.engine()") === first ? first.salt_held() / 1048576 : NaN);
      ok(!off.length && !L.errors.length && !R.errors.length, `P12 on a book of ${far.sales.length} sales, fourteen months longer, Clients and Pricing are drawn the same to the letter by both pages: ` + J([off, L.errors.slice(0, 1), R.errors.slice(0, 1)]));
      ok(walks[0] === walks[1] && J(said) === J(WALKED) && rows.length === 400 && J(rows.filter((r) => r.counts).map((r) => r.rid)) === '["s9000","s9001","s9003"]' && rows.every((r) => r.counts || r.why === "late"),
        "P12 and the walk of a customer of four hundred orders counts the three paid before his first late payment and none after it, on both: " + part(...walks) + " " + J([said, rows.length]));
      ok(stands.every((x) => x <= 4), "P12 all by the one instance that opened, which holds four megabytes at the most: " + J(stands));
    }

    /* ---- P9 ---- */
    {
      both(`window.__say=${SAY};0`);
      const names = ["__say", ...FACES.map(([, name]) => name)], its = [new Function("return " + SAY)(), ...FACES.map(([, , x]) => x)];
      const three = (code) => { let n; try { n = String(new Function(...names, "return " + code)(...its)); } catch (e) { n = "threw " + ((e && e.stack) || e); } return [...both(code), n]; };
      const own = SAID.map(([name, k, args, want]) => [k, want, ...three(`__say(${name},${J(k)},${args})`)]).filter(([, want, ...said]) => said.some((s) => s !== want));
      ok(!own.length, "P9 a refusal of the engine's own, of the language's by its kind and of what does not cross by its name, and an answer that is nothing at all, are said in the words written here by both pages and in Node: " + J(own));
      const LOTS = "lot=(n,who)=>({rid:'p'+n,supplier:who,date:'2026-12-0'+n,qty:n,total:50*n,cash:50*n,receivedQty:n}),lots=[lot(1,'SQ1-SSS'),lot(2,'SQ2-SSS'),lot(3,'SQ1-SSS')]";
      const heard = three(`(()=>{const mine=new RangeError('the page said so'),asked=[],${LOTS},at=(f)=>{try{return POSITION_ENGINE.vendorStats(lots,'2026-12-20',{key:p=>{asked.push([p.supplier,lots.includes(p)]);return f(p);}}).map(v=>[v.id,v.lots]);}catch(e){return e===mine?'the same one thrown':'another: '+e;}};
        return JSON.stringify([at(()=>{throw mine;}),at(p=>p.supplier),at(()=>'all'),asked]);})()`);
      const lots9 = ["SQ1-SSS", "SQ2-SSS", "SQ1-SSS"].map((s) => [s, true]);
      ok(heard.every((h) => h === J(["the same one thrown", [["SQ1-SSS", 2], ["SQ2-SSS", 1]], [["all", 3]], [lots9[0], ...lots9, ...lots9]])), "P9 a function of the page's own is asked with the page's own rows, and what it throws is heard as it threw it: " + J(heard));
      /* and one that asks the engine a question of its own in the middle of the first: what is asked after it is answered as before */
      const asks = three(`(()=>{const row=(n,o)=>({rid:'s'+n,customer:'ZT9-TST',date:'2026-12-0'+n,qty:n,total:100*n,cash:10*n,...o}),rows=[row(1),row(2,{cash:200,deliveredQty:2,deliveredOn:'2026-12-12'}),row(3,{cancelled:true}),row(4,{deliveredQty:4,deliveredOn:'2026-12-14'}),row(5,{cash:500})];
        const stats=()=>rows.map(r=>JSON.stringify(POSITION_ENGINE.txStat(r))),was=stats();let n=0;
        const ${LOTS},yes=POSITION_ENGINE.vendorStats(lots.slice(0,1),'2026-12-20',{key:()=>{n++;return POSITION_ENGINE.txPaid(rows[1])===200&&POSITION_ENGINE.txStat(rows[2]).order==='Cancelled'?'as before':'otherwise';}})[0].id;
        const now=stats();return JSON.stringify([yes,n,now.filter((x,i)=>x!==was[i]).length,now.map(t=>{const s=JSON.parse(t);return [s.order,s.pay,s.deliv].join(', ');})]);})()`);
      const stats9 = ["Open · Deferred, Partial, Undelivered", "Completed, Paid, Delivered", "Cancelled, Refund due, Undelivered", "Open · Advance, Partial, Delivered", "Open · Deferred, Paid, Undelivered"];
      ok(asks.every((a) => a === J(["as before", 1, 0, stats9])), "P9 a function of the page's own that asks the engine in its turn is answered, and so is all that is asked after it: " + J(asks));
      /* the wrong things, as an object goes and in an object's place. Handed a number, a text or a list where an object belongs the engine may say it does not carry that; nowhere else, and it says nothing that is not one of these */
      const WRONG = ["[]", "[null]", "[undefined,1]", "[{}]", "[{},{}]", "[{sales:5}]"], ODD = ["[5]", "['x']", "[[]]", "[[null]]"], off = [];
      let n = 0, threw = 0, left = 0;
      for (const [mod, name, face] of FACES) for (const k of Object.keys(face)) if (typeof face[k] === "function" && k !== "now" && k !== "setNow") for (const args of [...WRONG, ...ODD]) {
        const [a, b, c] = three(`__say(${name},${J(k)},${args})`), not = b.startsWith(`Error: engine ${mod}.${k}: not carried: `);
        n++;
        if (!b.startsWith("gave ")) threw++;
        if (not) left++;
        if (a !== b || c !== b || !(/^(gave |TypeError: .|RangeError: .|SyntaxError: .)/.test(b) || (not && ODD.includes(args)))) off.push(`${mod}.${k}(${args}) keeping nothing ${a.slice(0, 90)}, the page ${b.slice(0, 90)}, in Node ${c.slice(0, 90)}`);
      }
      ok(!off.length && threw > 1000 && left > 0 && left < 100, `P9 every function asked with the wrong things, ${n} questions, ${threw} of them refused, says the same on both pages and in Node, refuses in the language's own kinds, and says it does not carry one only of the ${left} handed no object where one belongs: ` + J(off.slice(0, 5)));
    }

    /* ---- P5 ---- */
    {
      both(STALE); both("switchTab('stock')");
      const WAYS = { figure: "a row's figure changed", step: "a figure changed in a list inside a row", pushed: "a row pushed", removed: "a row taken away", document: "a document replaced in place" }, ROADS = { render: "a render", bare: "a bare question", open: "the open cache, its state raised" };
      const one = (code, say) => {
        const [a, b] = both(code), r = a.startsWith("threw") || b.startsWith("threw") ? [false] : JSON.parse(a);
        ok(a === b && r[0] === true && r[1].length > 10000, say + (r[0] === true ? ", which had moved" : ", which did NOT move") + ": " + part(a, b));
      };
      for (const what of Object.keys(WAYS)) for (const how of Object.keys(ROADS)) one(`__stale(${J(what)},${J(how)})`, `P5 ${WAYS[what]} with nobody told, then ${ROADS[how]}: the page has the figures of the one that is sent all of it anew`);
      one("__served()", "P5 a served Book taken: the page has the figures of the one that is sent all of it anew and draws the same");
    }

    /* ---- P6 ---- */
    {
      const MB = 1 << 20;
      B.w.eval(`try{switchTab('today');}catch(e){}window.__stands={most:0,held:0,made:0,was:null,see(){const e=ENGINE.engine();if(e!==this.was){this.made++;this.was=e;}this.most=Math.max(this.most,e.memory.buffer.byteLength);this.held=Math.max(this.held,e.salt_held());},
        said(){const r=JSON.stringify([this.made,this.most,this.held]);this.most=this.held=0;return r;}};`);
      const after = (code) => { B.w.eval(`try{${code}}catch(e){__stands.made=NaN;}`); return JSON.parse(B.w.eval("__stands.said()")); }, says = ([made, most, its]) => `${(most / MB).toFixed(1)} MB of memory, ${(its / MB).toFixed(1)} held, by ${made} instance${made > 1 ? "s" : ""}`;
      /* every row another object each time, as a served Book leaves them */
      const caches = after(`for(let i=0;i<200;i++){for(const a of [sales,purchases]){const b=JSON.parse(JSON.stringify(a));a.length=0;b.forEach(x=>a.push(x));}if(i%10===0)render();else taskMemo(()=>POSITION_ENGINE.walk(posInputs()));__stands.see();}`);
      ok(caches[0] === 1 && caches[1] <= 16 * MB, "P6 two hundred caches, twenty of them renders, on a book read anew for each leave it under 16 MB: " + says(caches));
      /* a text of 64 KB never seen before, asked about with two words more, so that no answer is kept */
      const bare = after("for(let i=0;i<1500;i++){POSITION_ENGINE.ownsCode('ZT'+i+'x'.repeat(65536),'ZT9-TST',null);if(i%10===0)__stands.see();}");
      ok(bare[0] === 1 && bare[2] <= 48 * MB, "P6 fifteen hundred questions with no cache open, 94 MB of texts in all, are answered by the same instance, which lets go of them: " + says(bare));
      /* one text of 40 MB is more than any instance holds, and five hundred of 64 KB leave one past what it may have grown to. Each time: how it went, what stood, and whether a render draws as before */
      const drew = drawn(B.w), big = (ask) => { const r = after(`__stands.was=null;__stands.made=0;__stands.see();window.__came=(()=>{try{return 'gave '+${ask};}catch(e){return e.message;}})();try{render();}catch(e){__came+=', and no render after it';}__stands.see();`); return [B.w.eval("__came"), r, drawn(B.w) === drew]; };
      const burst = big(`POSITION_ENGINE.ownsCode('x'.repeat(40*${MB}),'ZT9-TST',null)`), grown = big("POSITION_ENGINE.txPrice({qty:0,...Object.fromEntries(Array.from({length:500},(_,i)=>['k'+i,i+'x'.repeat(65536)]))})");
      ok(burst[0] === "engine position.ownsCode: not carried: no memory left" && burst[1][0] === 2 && burst[2], "P6 one question too large for any instance is refused, and the render after it draws the same on another: " + J(burst[0]) + ", " + says(burst[1]));
      ok(grown[0] === "gave 0" && grown[1][0] === 2 && grown[2], "P6 an instance grown past 48 MB by one question answers it and no more, and the render after it draws the same on another: " + J(grown[0]) + ", " + says(grown[1]));
      /* the maps of a face, as they are made: the answers kept of one word and of two. The engine stands already, so that none is its own */
      const maps = [], Own = globalThis.Map, one = held(() => unit, () => AT, { state: () => 0, memo: () => null, book: () => [] });
      let face, most = 0;
      one.engine();
      try { globalThis.Map = class extends Own { constructor(...a) { super(...a); maps.push(this); } }; face = one.face("position"); } finally { globalThis.Map = Own; }
      const used = () => maps.filter((m) => m.size && [...m.values()].some((v) => !(v instanceof Own) || v.size)), kept = () => used().reduce((n, m) => Math.max(n, [...m.values()].reduce((k, v) => k + (v instanceof Own ? v.size : 1), 0)), 0), none = used().length;
      const pass = (n) => { for (let i = 0; i < n; i++) { face.isBucket("ZT" + i + "-TST"); face.ownsCode("ZT" + (i % 7) + "-TST", "ZT" + i + "-TST"); if (i % 5000 === 4999) most = Math.max(most, kept()); } return kept(); };
      const first = pass(40000), again = pass(40000);
      ok(none === 0 && used().length === 2 && first === 40000 && again === 40000, "P6 what a pass over a book of forty thousand rows asks of a word, or of two, is there for the next pass: " + J([none, used().length, first, again]));
      pass(120000);
      ok(most > 40000 && most <= 50000, "P6 and of three times as many a function keeps fifty thousand answers at the most: " + most);
    }

    /* ---- P7 ---- */
    {
      const box = join(dir, "step"), PAGE = join(box, "master", "salt_command.html"), POLICY = join(box, "public", "_headers"), WORD = "'wasm-unsafe-eval'";
      for (const f of ["package.json", "public/_headers", "master/salt_command.html", "tools/engine.mjs", "tools/engine-page.mjs", "engine", "engine-rs/pkg"]) { mkdirSync(dirname(join(box, f)), { recursive: true }); cpSync(join(REPO, f), join(box, f), { recursive: true }); }
      const its = readFileSync(PAGE, "utf8"), policy = readFileSync(POLICY, "utf8");
      const run = (how, where = box) => { const r = spawnSync(process.execPath, [join(where, "tools", "engine.mjs"), how], { cwd: where, encoding: "utf8" }); return [r.status, ((r.stdout || "") + (r.stderr || "")).split("\n").filter((l) => /FAIL|Error/.test(l)).map((l) => l.trim().replace(/^FAIL\s+/, "").slice(0, 200))]; };
      const GOOD = "[0,[]]", here = run("--check", REPO), level = run("--check");
      ok(J(here) === GOOD && J(level) === GOOD, "P7 in this checkout the master's blocks are the engine's and the policy lets it run: " + J([here, level]));
      /* --check asks for the word alone; what else the policy lets the script do is asked here */
      const script = (/^\s*Content-Security-Policy: (.*)$/m.exec(policy) || ["", ""])[1].split(";").map((d) => d.trim()).filter((d) => /^script-src\b|eval/.test(d));
      ok(J(script) === J(["script-src 'self' 'unsafe-inline' " + WORD]), "P7 the policy lets the script be the page's own and run WebAssembly, by the one word for it, and nothing else, no eval among it: " + J(script));
      const NOT = "public/_headers: the policy does not let the page run the engine it carries: script-src needs 'wasm-unsafe-eval'", stale = (name, whose) => `${name}: the block in the master differs from ${whose}. Run: node tools/engine.mjs --sync`, WASM = stale("wasm", "the engine built from engine-rs, or its road");
      writeFileSync(PAGE, its.replace("const ARGS = 16,", "const ARGS = 17,").replace('ENGINE.faces("pricing")', 'ENGINE.faces("snapshot")'));
      writeFileSync(POLICY, policy.replace(" " + WORD, ""));
      const off = run("--check"), sync = run("--sync"), mended = readFileSync(PAGE, "utf8") === its, still = run("--check");
      ok(off[0] === 1 && J(off[1]) === J([WASM, stale("pricing", "engine/pricing.mjs"), NOT]),
        "P7 with a figure of the road and a face typed over in the master, and the word out of the policy, --check refuses the three by name and no other: " + J(off));
      ok(J(sync) === GOOD && mended && J(still) === J([1, [NOT]]), "P7 --sync gives the master back as it was, to the byte, and touches no policy: " + J([sync, mended, still]));
      writeFileSync(POLICY, policy.replace(" " + WORD, "").replace("style-src 'self'", "style-src 'self' " + WORD));
      const elsewhere = run("--check");
      writeFileSync(POLICY, policy);
      ok(J(elsewhere) === J([1, [NOT]]), "P7 the word under another directive is no word for the script: " + J(elsewhere));
      /* the binary's letters: one of them changed, and the same bytes in others, as another machine's compressor writes them */
      const BINARY = /^const BINARY="([^"]*)";$/m, was = BINARY.exec(its)[1], half = was.length >> 1, z = deflateRawSync(module, { level: 1 });
      let other = "";
      for (let i = 0; i < z.length; i += 3) { const v = z[i] << 16 | (z[i + 1] || 0) << 8 | (z[i + 2] || 0); other += [18, 12, 6, 0].map((b) => LETTERS[v >> b & 63]).join(""); }
      const carrying = (t) => its.replace(BINARY, () => `const BINARY="${t}";`), tried = (t) => { writeFileSync(PAGE, carrying(t)); return [run("--check"), run("--sync"), run("--check"), readFileSync(PAGE, "utf8") === carrying(t)]; };
      const changed = tried(was.slice(0, half) + LETTERS[(LETTERS.indexOf(was[half]) + 1) % 64] + was.slice(half + 1)), alike = tried(other);
      ok(J(changed) === J([[1, [WASM]], [0, []], [0, []], false]), "P7 one letter of the binary changed is refused, and mended: " + J(changed));
      ok(other !== was && J(alike) === J([[0, []], [0, []], [0, []], true]), "P7 the same binary in other letters, as another machine writes them, passes and is left as it is: " + J(alike));
      /* two tools take what they need out of the page's own text: the extract, which must know all that is declared there, and Salt Admin's geography, which reads the names' */
      const { checkMakerGeo } = await import("../tools/maker-geosync.mjs"), geo = (m) => { try { return checkMakerGeo(m); } catch (e) { return e.message; } }, NAMED = /\/\* ==== ENGINE names: [\s\S]*?\/\* ==== END ENGINE names ==== \*\//;
      const extract = spawnSync(process.execPath, [join(REPO, "tools", "ledger.mjs"), "--check"], { cwd: REPO, env: { ...process.env, SALT_MASTER: MASTER }, encoding: "utf8" }), geos = [geo(carried), geo(carried.replace(NAMED, ""))];
      ok(extract.status === 0 && geos[0] === true && /^Expected one incumbent geography declaration/.test(geos[1]), "P7 the tools that read the page's own text find there what they need: the extract accounts for all it declares, and Salt Admin's geography is read off its text of the names, and without that is refused: "
        + J([extract.status, (extract.stdout + extract.stderr).split("\n").filter((l) => /FAIL|Error/.test(l)).slice(0, 3), geos]));
    }

    /* ---- P8 ---- */
    {
      const KINDS = {
        "has no WebAssembly, as Lockdown Mode leaves it,": (win) => { delete win.WebAssembly; Object.defineProperty(win, "WebAssembly", { value: undefined, configurable: true }); },
        "refuses the module": (win) => { const W = win.WebAssembly; win.WebAssembly = { Module: class { constructor() { throw new W.CompileError("refused"); } }, Instance: W.Instance, RuntimeError: W.RuntimeError }; },
        "refuses the instance, as WebKit does by the policy,": (win) => { const W = win.WebAssembly; win.WebAssembly = { Module: W.Module, Instance: class { constructor() { throw new W.CompileError("refused"); } }, RuntimeError: W.RuntimeError }; },
      };
      for (const [say, before] of Object.entries(KINDS)) {
        /* what the page's script throws is on the page's own error list; jsdom would print it besides */
        const print = console.error;
        let p;
        console.error = () => {};
        try { p = await open(page, before); } finally { console.error = print; }
        const kids = [...p.w.document.body.children].filter((e) => e.tagName !== "SCRIPT"), shown = drawn(p.w).replace(/<[^>]*>/g, "").trim(), ran = p.w.eval("(()=>{try{return typeof TODAY;}catch(e){return 'not run';}})()");
        ok(kids.length === 1 && kids[0].matches("p.amb-empty") && kids[0].textContent === SAYS && shown === SAYS && p.errors.length > 0 && ran === "not run", `P8 a browser that ${say} shows the sentence and nothing else, and the Desk's own part is not run: ` + J([kids.map((e) => e.tagName + "." + e.className).slice(0, 5), shown.slice(0, 160), p.errors.length, ran]));
      }
      /* the page as it is served, with the look for a newer build at its head (tools/build.mjs): the worker's cache answers an opening with the page
         it holds, so a refused one that did not look would stand there once more after it is mended */
      const parts = (t) => { const from = t.indexOf("/* ==== ENGINE wasm: "), to = t.indexOf("/* ==== END ENGINE wasm ==== */"); return [t.slice(0, from), t.slice(from, to), t.slice(to)]; };
      const stands = parts(readFileSync(join(REPO, "public", "desk.html"), "utf8")), served = file("served.html", stands[0] + parts(carried)[1] + stands[2]);
      const looks = async (id) => {
        const asked = [], went = [], print = console.error;
        console.error = (...a) => went.push(String((a[0] && a[0].message) || a[0]));
        try {
          const p = await open(served, (win) => {
            Object.values(KINDS)[0](win);
            /* the harness puts a network that refuses in its place, so this one stands fast */
            const net = async (u) => { asked.push(String(u)); return { ok: true, json: async () => ({ id: id || win.SALT_BUILD_ID, v: "v1" }) }; };
            Object.defineProperty(win, "fetch", { get: () => net, set() {}, configurable: true });
          });
          await new Promise((ok) => setTimeout(ok, 50));
          return [asked.join(" "), went.filter((t) => /navigation/i.test(t)).length, drawn(p.w).replace(/<[^>]*>/g, "").trim() === SAYS];
        } finally { console.error = print; }
      };
      const same = await looks(null), newer = await looks("another build");
      ok(J(same) === J(["rev", 0, true]) && J(newer) === J(["rev", 1, true]), "P8 the page as it is served, its engine refused, asks once as it opens whether there is a newer build, and loads it only where there is: " + J([same, newer]));
    }

    /* ---- P13 ---- */
    {
      const all = [...text.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
      const parts = all.slice(all.findIndex((t) => t.startsWith("\n/* ==== ENGINE rules:"))).map((t) => ["ENGINE wasm", "ENGINE snapshot", "BOOK", "GEO"].filter((k) => t.includes(`/* ==== END ${k} ==== */`)).join(", "));
      ok(J(parts) === J(["ENGINE wasm, ENGINE snapshot", "BOOK, GEO", ""]), "P13 the page's own script stands in three parts, the engine, the book with the map, and the Desk: " + J(parts));
      /* what has been sent each time a book has come to stand, the engine's constants first */
      const p = await open(page, door), size = p.rd("(()=>{const s=new Set(),go=x=>{if(x&&typeof x==='object'&&!s.has(x)){s.add(x);Object.values(x).forEach(go);}};ENGINE_PAGE.book().forEach(go);return s.size;})()"), { stood, sent } = p.w.__door;
      ok(p.errors.length === 0 && size > 1000 && J(stood) === J([0, size]), `P13 as the page opens its book is sent once, ${size} objects, and nothing before it: ` + J([stood, sent, p.errors.slice(0, 2)]));
    }
  } finally {
    for (const w of windows) w.close();
    rmSync(dir, { recursive: true, force: true });
  }
}
