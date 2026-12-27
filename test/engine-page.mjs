/* test/engine-page.mjs (R7 of docs/plan-engine-rust.html): THE DESK'S PAGE ON THE COMPILED ENGINE, before the switch is thrown and after it.
 * The page tools/engine-page.mjs writes is opened here beside the one on the JavaScript modules, both on the frozen book moved seventy days on, to
 * 25 Dec 2026, where the market and the day's own price run, with the clock held there. The road is test/engine-wasm.mjs's and the crate's
 * figures are test/engine-twin.mjs's; what only a page has is here: a book taken as it stands while a render's cache is open, a file that carries
 * its engine, a policy that lets it run, and a browser that will not.
 *   P1  the binary the page carries comes out of its text byte for byte as engine-rs/pkg has it; cut short, or of another size, it is refused at
 *       once; with a letter changed it never hangs, and is refused by the unpacker or by the browser's own reading of it but for a few in a
 *       hundred, which nothing on the page can tell (tools/engine.mjs --check compares every byte)
 *   P2  the three engines have on the page the names, the kinds and the data the modules have, all of them and no more, and the window no other.
 *       Their clock is the page's, which setNow holds
 *   P3  every place of the Desk, on each book, is drawn the same to the letter by both pages with no error on either, and so are a render, a
 *       recompute() and a second visit
 *   P4  every question a visit asks, put to both engines on the same arguments under the page's own cache, is answered alike
 *   P5  no figure is an old one: a row's figure changed, one in a list inside a row, a row pushed, a row taken away and a document replaced in
 *       place, each with nobody told, then read by a render, by a bare question and, the state raised, inside the cache that was open; and a
 *       served Book taken. What was kept of the rows is asked before each and after
 *   P6  what is kept is bounded: renders on a book read anew each time, a long stretch of questions with no cache open, and more words than the
 *       kept answers hold
 *   P7  one switch: the blocks of the master and the policy of public/_headers follow SALT_ENGINE, --check refuses either out of step, and back
 *       at both the files are the first ones to the byte. This checkout is in step now. The tools that read the page's text read it alike
 *   P8  a browser that runs no WebAssembly, that refuses the module or that refuses the instance shows the sentence and nothing else
 *   P9  a refusal reads alike: the engine's own in the same words, a function of the page's own that throws heard as it threw, and every function
 *       asked with the wrong things answering alike or refusing in the same kind
 *   P10 the policy a render's cache serves (pxPolicy) is the one made afresh, on every book, under every override and with the Replay open, and
 *       nobody writes in it
 *   P11 a book's cost, worked out while it is in view, is the one its engine then prices it at with another in view, in the same cache; and with
 *       a book sold out, whose floor is nothing at all, one cache still answers each question with its own answer
 * Every one is red under its own mutation (test/engine-page.mutations.json). Invented codes only. */
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { FROZEN_BOOK } from "./frozen.mjs";
import { openMaster } from "../tools/payload.mjs";
import { syncText } from "../tools/booksync.mjs";
import { modulePage } from "../tools/engine.mjs";
import { FACES, SHUTS, compiledPage, pageRuns } from "../tools/engine-page.mjs";
import { LETTERS, held } from "../engine/twins.mjs";

const REPO = join(dirname(fileURLToPath(import.meta.url)), ".."), MASTER = process.env.SALT_MASTER || join(REPO, "master", "salt_command.html");
const J = JSON.stringify, MOVED = 70 * 864e5, AT = Date.parse("2026-10-16T04:00:00Z") + MOVED;   /* the day the frozen book was taken, moved on */
const SAYS = "The Desk cannot open here: this browser does not run its engine, WebAssembly. Lockdown Mode turns it off.";

/* the frozen book with every day in it moved on. Its market was switched off for the older sections: here it runs */
const book = () => {
  const b = JSON.parse(readFileSync(FROZEN_BOOK, "utf8").replace(/(?<!\d)20\d\d-\d\d-\d\d(?!\d)/g, (d) => new Date(Date.parse(d + "T00:00:00Z") + MOVED).toISOString().slice(0, 10)));
  delete b.MARKET;
  return b;
};
const pin = (win) => {
  const D = win.Date;
  win.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(AT); } static now() { return AT; } };
};
const drawn = (w) => w.document.body.innerHTML.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
/* where two texts part, with a little of each */
const part = (js, rust) => {
  if (js === rust) return "the same";
  let i = 0;
  while (i < js.length && js[i] === rust[i]) i++;
  return `at letter ${i} JavaScript ${J(js.slice(Math.max(0, i - 50), i + 90))}, compiled ${J(rust.slice(Math.max(0, i - 50), i + 90))}`;
};
/* where two answers part, whichever window each was made in; or null */
const apart = (a, b, at = "") => {
  if (Object.is(a, b)) return null;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return `${at || "the answer"}: JavaScript ${String(J(a)).slice(0, 80)}, compiled ${String(J(b)).slice(0, 80)}`;
  const kind = Object.prototype.toString.call(a), ka = Object.keys(a), kb = Object.keys(b);
  if (kind !== Object.prototype.toString.call(b) || J(ka) !== J(kb)) return `${at || "the answer"}: JavaScript ${kind} ${ka.slice(0, 12)}, compiled ${Object.prototype.toString.call(b)} ${kb.slice(0, 12)}`;
  if (kind === "[object Date]" && !Object.is(+a, +b)) return at + ": two days";
  if (kind === "[object Set]" || kind === "[object Map]") return apart([...a], [...b], at);
  for (const k of ka) { const d = apart(a[k], b[k], at + "." + k); if (d) return d; }
  return null;
};

/* what recompute() leaves for the page to draw */
const RECOMPUTED = "buyUnits,buyRM,wavgBuy,soldUnits,ledgerStock,currentStock,selfUse,surplus,revTotal,revCollected,arGross,ar,advTotal,writtenOffRM,defUnits,supRecovGross,supRecovNet,supLostRM,cogs,grossMargin,marginPct";

/* P2, on each page: its clock, and the one question that reads the clock itself: whether a customer four days late is paused, no day given */
const CLOCK = `(()=>{const E=POSITION_ENGINE,late=()=>E.loyaltyWalk({purchases:[],sales:[{rid:'s1',customer:'ZT9-TST',date:'2026-12-20',qty:1,total:50,cash:0,deliveredQty:1,deliveredOn:'2026-12-20'}],
  state:{REWARD:{stated:{salt:{loyal:{every:10,since:'2026-12-01'}}}},TERMS:{holdDays:1,lockDays:9,lateResetRepeat:3,lateWindowDays:30}}},'ZT9-TST').paused;
  return JSON.stringify([E.now(),late(),E.setNow('2026-12-20T04:00:00Z'),E.now(),late(),E.setNow(null),E.now(),late()]);})()`;

/* P5, on each page: the figures read; the five ways the book is changed, nobody told; and the roads a reader comes by. Each road first asks
   everything twice in one cache, so that whatever is kept is kept */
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
  window.__stale=(what,how)=>JSON.stringify(road[how](change[what]));
  /* a served Book, as /book/page answers it, taken by the page's own hand */
  window.__served=()=>{const b={STATED_STOCK:BOOK_STATED,QUEUE_COMMITTED:BOOK_MARK};Object.keys(BOOK_LISTS).forEach(k=>{b[k]=BOOK_LISTS[k];});Object.keys(BOOK_DOCS).forEach(k=>{b[k]=BOOK_DOCS[k];});b.MARKET=MARKET_BOOK;
    const j=copy({ok:true,rev:5,booked:[],book:b});last(j.book.sales).cash+=7;last(j.book.purchases).total+=9;j.book.PROD_OPENING[PROD].qty+=2;
    return JSON.stringify(road.render(()=>{const no=bookApply(j);if(no)throw new Error(no);applyOverlay();}));};
})()`;

/* P9, on each page: one question, and what came of it */
const SAY = `window.__say=(E,k,args)=>{try{return 'gave '+JSON.stringify(E[k](...args));}catch(e){return e.name+': '+e.message;}}`;
/* the language quotes the source of what it refuses, which the compiled engine does not hold: what it refuses is compared, and not how it is written there */
const meant = (s) => s.replace(/^(TypeError: Cannot destructure property '\w+') of .*$/, "$1").replace(/^TypeError: .*?(\w+) is not a function$/, "TypeError: $1 is no function").replace(/^TypeError: .* is not iterable.*$/, "TypeError: not iterable").replace(/^SyntaxError: .*$/, "SyntaxError");

/* P10, on the compiled page: each policy served from an open cache is held against one made with none open, at its first service under that key and again when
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
  const open = async (path, before) => {
    const errors = [], { w } = await openMaster(path, { before(win) { pin(win); win.addEventListener("error", (e) => errors.push(String((e.error && e.error.stack) || e.message).slice(0, 300))); if (before) before(win); } });
    windows.push(w);
    return { w, errors, rd: (e) => JSON.parse(String(w.eval("JSON.stringify(" + e + ")"))) };
  };
  try {
    const module = readFileSync(join(REPO, "engine-rs", "pkg", "salt_page.wasm")), js = modulePage(syncText(readFileSync(MASTER, "utf8"), book())), compiled = compiledPage(js);
    const compiledFile = file("compiled.html", compiled);

    /* ---- P1 ---- */
    {
      const text = (/^const BINARY="([^"]*)";$/m.exec(compiled) || [])[1] || "", own = /^const unpack = \(text, size\) => \{\n[\s\S]*?\n\};$/m.exec(compiled);
      /* the page's own unpacker, in a room of its own with a clock on it: what never ends is stopped, and nothing is tried after it */
      const room = vm.createContext({}), out = (t, n) => { room.t = t; room.n = n; return vm.runInContext("unpack(t,n)", room, { timeout: 4000 }); };
      let hung = false;
      vm.runInContext(`const LETTERS=${J(LETTERS)};${own ? own[0] : ""};globalThis.unpack=unpack;`, room);
      const tried = (t, n) => { if (hung) return "never ends"; try { return Buffer.from(out(t, n)).equals(module) ? "the same" : "other bytes"; } catch (e) { hung = /timed out/.test(e.message); return hung ? "never ends" : e.message; } };
      const NO = "engine: the page's binary is not as it was written";
      const whole = tried(text, module.length), cut = [4, 400, Math.floor(text.length / 8) * 4, text.length - 4].map((n) => tried(text.slice(0, -n), module.length)), sizes = [module.length - 1, module.length + 1, 1000, 0].map((n) => tried(text, n));
      ok(whole === "the same" && text.length > 3e5, `P1 the binary the page carries comes out of its ${text.length} letters byte for byte as engine-rs/pkg/salt_page.wasm, ${module.length} bytes: ` + whole);
      ok(cut.every((x) => x === NO), "P1 with its tail cut off, by one word, a hundred, half of it and all but one, it is refused at once: " + J(cut));
      ok(sizes.every((x) => x === NO), "P1 of another size than the page names, one byte less, one more, a thousand and none, it is refused at once: " + J(sizes));
      let seed = 7; const some = (n) => { seed = (seed * 69069 + 1) & 0x7fffffff; return (seed >>> 8) % n; };
      const came = { "by the unpacker": 0, "by the browser": 0, "through": 0, "never ends": 0 };
      for (let i = 0; i < 40; i++) {
        const at = some(text.length), t = text.slice(0, at) + LETTERS[(LETTERS.indexOf(text[at]) + 1 + some(63)) % 64] + text.slice(at + 1), r = tried(t, module.length);
        if (r === NO || r === "never ends") came[r === NO ? "by the unpacker" : r]++; else { try { new WebAssembly.Module(Buffer.from(out(t, module.length))); came.through++; } catch { came["by the browser"]++; } }
      }
      ok(came["never ends"] === 0 && came.through <= 12 && came["by the unpacker"] > 10, "P1 with a letter changed it never hangs and is refused, but for the few whose bytes are another engine's nobody can tell from this one: of forty, " + J(came));
    }

    /* the two pages. The JavaScript one is wrapped before the Desk's script takes hold of it, and answers alone until it is told to ask the compiled engine too */
    let asking = false, inside = 0, calls = 0, differ = 0;
    const who = new Set(), found = [], unit = new WebAssembly.Module(module);
    const beside = (faces, page) => {
      const rust = held(() => unit, () => faces.position.now(), page);
      for (const [mod, face] of Object.entries(faces)) for (const [k, own] of Object.entries(face)) {
        if (typeof own !== "function" || k === "now" || k === "setNow") continue;
        face[k] = function (...a) {
          if (!asking || inside) return own.apply(this, a);
          calls++;
          who.add(mod + "." + k);
          let r, threw, mine, fell;
          inside++;
          try {
            try { const e = rust.exports().get(mod + "." + k); r = rust.ask(e[0], a, e[1]); } catch (e) { threw = String(e && e.message); }
            try { mine = own.apply(this, a); } catch (e) { fell = e; }
          } finally { inside--; }
          const no = fell !== undefined || threw !== undefined ? (String(fell && fell.message) === threw ? null : `JavaScript ${fell ? "threw " + fell.message : "answered"}, compiled ${threw === undefined ? "answered" : "threw " + threw}`) : differ < 50 ? apart(mine, r) : null;
          if (no) { differ++; if (found.length < 4) found.push(mod + "." + k + " " + no.slice(0, 200)); }
          if (fell !== undefined) throw fell;
          return mine;
        };
      }
    };
    const HOOK = "\nwindow.ENGINE_PAGE={state:()=>0,memo:()=>null,book:()=>[]};window.__beside({position:POSITION_ENGINE,pricing:PRICING_ENGINE,snapshot:SNAPSHOT_ENGINE},window.ENGINE_PAGE);";
    const A = await open(file("modules.html", js.replace(SHUTS("snapshot"), (s) => s + HOOK)), (win) => { win.__beside = beside; }), B = await open(compiledFile);
    const both = (code) => [A, B].map((p) => { try { return String(p.w.eval(code)); } catch (e) { return "threw " + String((e && e.stack) || e).slice(0, 300); } });

    /* ---- P2 ---- */
    {
      const kind = (v) => (typeof v === "function" ? "a function" : v instanceof RegExp || Object.prototype.toString.call(v) === "[object RegExp]" ? "data " + v : "data " + J(v)), off = [];
      let n = 0;
      for (const [mod, name, its] of FACES) for (const [say, page] of [["on the modules", A], ["compiled", B]]) {
        const has = page.w.eval(name), names = new Set([...Object.keys(its), ...Object.keys(has)]);
        if (page === B) n += Object.keys(its).length;
        for (const k of names) if (!(k in its) || !(k in has) || kind(its[k]) !== kind(has[k])) off.push(`${say}, ${mod}.${k}`);
      }
      const names = [A, B].map((p) => Object.getOwnPropertyNames(p.w).filter((k) => k !== "__beside" && k !== "ENGINE_PAGE").sort().join(" "));
      ok(!off.length && n > 300, `P2 the page's three engines have the names, the kinds and the data of their modules, all ${n} and no more: ` + J(off.slice(0, 6)));
      ok(names[0] === names[1], "P2 the window holds the same names on both pages, the compiled one's ENGINE_PAGE apart: " + part(names[0], names[1]));
      const told = both(CLOCK), then = Date.parse("2026-12-20T04:00:00Z"), due = J([AT, true, null, then, false, then, AT, true]);
      ok(told.every((t) => t === due), "P2 the clock of each is the page's own, is held where setNow puts it and let go again, and the question that reads it is answered by it: " + J(told));
    }

    /* ---- P3 ---- */
    const places = A.rd("VIEWS.map(v=>[v.id,...v.parts])").flat(), books = A.rd("liveBooks()"), OF = ["today", "money", "stock", "forward", "sourcing", "price", "analysis"];
    const visit = (all) => {
      const off = [], texts = new Set();
      for (const [p, v] of all) { const threw = both(`if(PROD!==${J(p)})setProd(${J(p)});switchTab(${J(v)});0`).filter((t) => t !== "0"), [a, b] = [A, B].map((x) => drawn(x.w)); texts.add(a); if (a !== b || a.length < 5000 || threw.length) off.push(`${v} of ${p} ${threw.join(" ")} ${part(a, b)}`); }
      return { off, n: all.length, texts: texts.size };
    };
    const every = places.map((v) => [books[0], v]), others = books.slice(1).flatMap((p) => OF.map((v) => [p, v]));
    {
      const r = visit([...others, ...every]);
      ok(!r.off.length && r.texts === r.n && books.length > 3, `P3 every place of the Desk, ${places.length} on ${books[0]} and ${OF.length} on each other book, is drawn the same to the letter by both pages, ${r.texts} of ${r.n} unlike one another: ` + J(r.off.slice(0, 3)));
      const [a, b] = both("render()") && [A, B].map((x) => drawn(x.w)), [m, k] = both(`recompute();JSON.stringify([${RECOMPUTED}])`);
      ok(a === b && a.length > 5000, "P3 a render by hand draws the same: " + part(a, b));
      ok(m === k && JSON.parse(m).every((x) => typeof x === "number"), `P3 a bare recompute() leaves the same ${RECOMPUTED.split(",").length} figures: ` + part(m, k));
    }

    /* ---- P4 ---- */
    {
      asking = true;
      const r = visit(every);
      asking = false;
      ok(!r.off.length, "P3 a second visit draws the same: " + J(r.off.slice(0, 3)));
      ok(!differ && calls > 1e5 && who.size > 90, `P4 every question of that visit, ${calls} of ${who.size} functions, is answered alike by both engines on the same arguments: ${differ} apart ` + J(found));
      ok(!A.errors.length && !B.errors.length, "P3 with no error on either page: " + J([A.errors.slice(0, 2), B.errors.slice(0, 2)]));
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
      for (const [i, page] of ["the JavaScript page", "the compiled page"].entries()) ok(!r[i].off.length && r[i].n > 1000 && r[i].keys >= 4 * books.length && r[i].books >= books.length,
        `P10 on ${page} the policy a render's cache serves is the one made afresh and is as it was at every service after, boardHeadroom's walk and the open Replay among them: ` + J(r[i]));
    }

    /* ---- P11 ---- */
    {
      /* a book's cost reads the walk of the book in view, so it is right where it was worked out with that book in view, and the engine must find it there */
      const costs = both(`JSON.stringify((()=>{const P=PROD,all=liveBooks(),of=()=>all.map(p=>SNAPSHOT_ENGINE.cost(snapCtx(),p).floorEx),out=[];
        try{for(const v of all){PROD=v;recompute();out.push(taskMemo(()=>{const own=eachBook(()=>pxCost().floorEx);return [all.map(p=>own[p]),of()];}));}}finally{PROD=P;recompute();}return out;})())`), at = JSON.parse(costs[1]);
      ok(costs[0] === costs[1] && at.length === books.length && at.every(([own, engine]) => J(own) === J(engine)) && new Set(at[0][0]).size > 2, "P11 whichever book is in view, the engine prices each at the cost its own walk came to: " + part(...costs) + " " + J(at[0]));
      /* every book sold out in its turn, each on the rule that asks what of it is unsold: for all but salt a word the engine first meets in these questions (no recompute() before them), and with nothing left its answer is nothing at all */
      const gone = both(`JSON.stringify((()=>{const P=PROD,was=BOOK_STATED,U=PRICING_RULES.RULES.unsoldFloor,q=[()=>pxPolicy(),()=>pxInputs(),()=>pxCost(),()=>friendQuote(3),()=>pxMarket(),()=>SNAPSHOT_ENGINE.fiveTiers(snapCtx(),PROD)],say=f=>{try{return f();}catch(e){return 'threw '+e.message;}},out=[];
        BOOK_STATED=0;try{for(const p of liveBooks()){const had=U[p],O=PROD_OPENING[p],left=O.stated;U[p]=true;O.stated=0;PROD=p;bookDirty();for(let i=0;i<q.length;i++)out.push(taskMemo(()=>[...q.slice(i),...q.slice(0,i),()=>p,()=>'unsold' in pxInputs()].map(say)));O.stated=left;if(had===undefined)delete U[p];}}finally{BOOK_STATED=was;PROD=P;bookDirty();recompute();}return out;})())`), none = gone[0].startsWith("threw") ? [] : JSON.parse(gone[0]);
      ok(gone[0] === gone[1] && none.length === 6 * books.length && none.every((r) => r[7] === false) && !/threw/.test(gone[0]), "P11 and with a book sold out one cache answers each question with its own answer, whichever is asked first: " + part(...gone) + ", " + J([...new Set(none.map((r) => r.slice(6).join(" ")))]));
    }

    /* ---- P9 ---- */
    {
      both(SAY);
      const say = (name, k, args) => both(`__say(${name},${J(k)},${args})`), own = [
        ["ledgerAmendmentEntry", "[{at:'2026-12-25T04:00:00.000Z',row:{rid:'s1',customer:'ZT9-TST',date:'2026-12-20'},direction:'SELL',kind:'Nonsense',date:'2026-12-25'}]", "Error: This amendment kind is retired or unsupported."],
        ["vaultRekeyMap", "[{'ZT9-TST':1,'ZT9-NEW':2},'ZT9-TST','ZT9-NEW']", "Error: The new code already holds a vault entry. Resolve it on Desk first."],
        ["setNow", "['no instant']", "Error: setNow: not an instant"],
        ["txStat", "[null]", "TypeError: Cannot read properties of null (reading 'cancelled')"],
      ].map(([k, args, want]) => [k, want, ...say("POSITION_ENGINE", k, args)]).filter(([, want, a, b]) => a !== want || b !== want);
      ok(!own.length, "P9 a refusal of the engine's own is said in the same words by both, and so is one of the language's: " + J(own));
      const heard = both(`(()=>{const mine=new RangeError('the page said so'),asked=[],at=(f)=>{try{return POSITION_ENGINE.vaultPendingOk({path:'/all/maker/inputs/place',body:{geo:[1.5,2.5,'a word']}},w=>{asked.push(w);return f();});}catch(e){return e===mine?'the same one thrown':'another: '+e;}};
        return JSON.stringify([at(()=>{throw mine;}),at(()=>true),at(()=>false),asked]);})()`);
      ok(heard.every((h) => h === J(["the same one thrown", true, false, ["a word", "a word", "a word"]])), "P9 a function of the page's own is asked in its own words, and what it throws is heard as it threw it: " + J(heard));
      /* the wrong things, as an object goes and in an object's place. Handed a number, a text or a list where an object belongs the compiled engine may say it does not carry that, never answer otherwise */
      const WRONG = ["[]", "[null]", "[undefined,1]", "[{}]", "[{},{}]", "[{sales:5}]"], ODD = ["[5]", "['x']", "[[]]", "[[null]]"], off = [], gave = (t) => t.startsWith("gave ");
      let n = 0, threw = 0, left = 0;
      for (const [mod, name, its] of FACES) for (const k of Object.keys(its)) if (typeof its[k] === "function" && k !== "now" && k !== "setNow") for (const args of [...WRONG, ...ODD]) {
        const [a, b] = say(name, k, args);
        n++;
        if (!gave(a)) threw++;
        if (a === b || meant(a) === meant(b)) continue;
        if (ODD.includes(args) && !gave(b)) left++; else off.push(`${mod}.${k}(${args}) JavaScript ${a.slice(0, 90)}, compiled ${b.slice(0, 90)}`);
      }
      ok(!off.length && threw > 1000 && left < 100, `P9 every function asked with the wrong things, ${n} questions, ${threw} of them refused, answers alike or refuses in the same kind, and gives no answer of its own to the ${left} handed no object where one belongs: ` + J(off.slice(0, 5)));
    }

    /* ---- P5 ---- */
    {
      both(STALE); both("switchTab('stock')");
      const WAYS = { figure: "a row's figure changed", step: "a figure changed in a list inside a row", pushed: "a row pushed", removed: "a row taken away", document: "a document replaced in place" }, ROADS = { render: "a render", bare: "a bare question", open: "the open cache, its state raised" };
      const one = (code, say) => {
        const [a, b] = both(code), r = a.startsWith("threw") || b.startsWith("threw") ? [false] : JSON.parse(a);
        ok(a === b && r[0] === true && r[1].length > 10000, say + (r[0] === true ? ", which had moved" : ", which did NOT move") + ": " + part(a, b));
      };
      for (const what of Object.keys(WAYS)) for (const how of Object.keys(ROADS)) one(`__stale(${J(what)},${J(how)})`, `P5 ${WAYS[what]} with nobody told, then ${ROADS[how]}: the compiled page has the JavaScript's figures`);
      one("__served()", "P5 a served Book taken: the compiled page has the JavaScript's figures and draws the same");
    }

    /* ---- P6 ---- */
    {
      const MB = 1 << 20;
      B.w.eval(`try{switchTab('today');}catch(e){}window.__stands={most:0,held:0,made:0,was:null,see(){const e=ENGINE_DESK.engine();if(e!==this.was){this.made++;this.was=e;}this.most=Math.max(this.most,e.memory.buffer.byteLength);this.held=Math.max(this.held,e.salt_held());},
        said(){const r=JSON.stringify([this.made,this.most,this.held]);this.most=this.held=0;return r;}};`);
      const after = (code) => { B.w.eval(`try{${code}}catch(e){__stands.made=NaN;}`); return JSON.parse(B.w.eval("__stands.said()")); }, says = ([made, most, held]) => `${(most / MB).toFixed(1)} MB of memory, ${(held / MB).toFixed(1)} held, by ${made} instance${made > 1 ? "s" : ""}`;
      /* every row another object each time, as a served Book leaves them */
      const caches = after(`for(let i=0;i<200;i++){for(const a of [sales,purchases]){const b=JSON.parse(JSON.stringify(a));a.length=0;b.forEach(x=>a.push(x));}if(i%10===0)render();else taskMemo(()=>POSITION_ENGINE.walk(posInputs()));__stands.see();}`);
      ok(caches[0] === 1 && caches[1] <= 16 * MB, "P6 two hundred caches, twenty of them renders, on a book read anew for each leave it under 16 MB: " + says(caches));
      /* a text of 64 KB never seen before, asked about with two words more, so that no answer is kept */
      const bare = after("for(let i=0;i<1500;i++){POSITION_ENGINE.ownsCode('ZT'+i+'x'.repeat(65536),'ZT9-TST',null);if(i%10===0)__stands.see();}");
      ok(bare[0] === 1 && bare[2] <= 48 * MB, "P6 fifteen hundred questions with no cache open, 94 MB of texts in all, are answered by the same instance, which lets go of them: " + says(bare));
      /* one text of 40 MB is more than any instance holds, and five hundred of 64 KB leave one past what it may have grown to. Each time: how it went, what stood, and whether a render draws as before */
      const drew = drawn(B.w), big = (ask) => { const r = after(`__stands.was=null;__stands.made=0;__stands.see();window.__came=(()=>{try{return 'gave '+${ask};}catch(e){return e.message;}})();try{render();}catch(e){__came+=', and no render after it';}__stands.see();`); return [B.w.eval("__came"), r, drawn(B.w) === drew]; };
      const burst = big(`POSITION_ENGINE.ownsCode('x'.repeat(40*${MB}),'ZT9-TST',null)`), grown = big("POSITION_ENGINE.txPrice({qty:0,...Object.fromEntries(Array.from({length:500},(_,i)=>['k'+i,i+'x'.repeat(65536)]))})");
      ok(/no memory left/.test(burst[0]) && burst[1][0] === 2 && burst[2], "P6 one question too large for any instance is refused, and the render after it draws the same on another: " + J(burst[0]) + ", " + says(burst[1]));
      ok(grown[0] === "gave 0" && grown[1][0] === 2 && grown[2], "P6 an instance grown past 48 MB by one question answers it and no more, and the render after it draws the same on another: " + J(grown[0]) + ", " + says(grown[1]));
      /* the maps of a face, as they are made: the answers kept of one word and of two */
      const maps = [], Own = globalThis.Map;
      let face, most = 0;
      try { globalThis.Map = class extends Own { constructor(...a) { super(...a); maps.push(this); } }; face = held(() => unit, () => AT, { state: () => 0, memo: () => null, book: () => [] }).face("position", ["isBucket", "ownsCode"], {}); } finally { globalThis.Map = Own; }
      const kept = () => maps.reduce((n, m) => Math.max(n, [...m.values()].reduce((k, v) => k + (v instanceof Own ? v.size : 1), 0)), 0);
      for (let i = 0; i < 12000; i++) { face.isBucket("ZT" + i + "-TST"); face.ownsCode("ZT" + (i % 7) + "-TST", "ZT" + i + "-TST"); if (i % 500 === 499) most = Math.max(most, kept()); }
      ok(maps.length === 4 && most > 4000 && most <= 5000, "P6 of twelve thousand words, and as many pairs, a function keeps five thousand answers at the most: " + J([maps.length, most]));
    }

    /* ---- P7 ---- */
    {
      const box = join(dir, "switch"), CONFIG = readFileSync(join(REPO, "wrangler.jsonc"), "utf8"), WORD = "'wasm-unsafe-eval'", THREE = FACES.map(([mod]) => mod);
      for (const f of ["package.json", "public/_headers", "master/salt_command.html", "tools/engine.mjs", "tools/engine-page.mjs", "engine", "engine-rs/pkg"]) { mkdirSync(dirname(join(box, f)), { recursive: true }); cpSync(join(REPO, f), join(box, f), { recursive: true }); }
      const at = (mode) => CONFIG.replace(/^(\s*"SALT_ENGINE":\s*")[^"]*/m, (__, a) => a + mode), set = (mode) => writeFileSync(join(box, "wrangler.jsonc"), at(mode));
      const run = (how, where = box) => { const r = spawnSync(process.execPath, [join(where, "tools", "engine.mjs"), how], { cwd: where, encoding: "utf8" }); return { code: r.status, bad: ((r.stdout || "") + (r.stderr || "")).split("\n").filter((l) => /FAIL|Error/.test(l)).map((l) => l.trim().slice(0, 110)) }; };
      const has = () => ({ master: readFileSync(join(box, "master", "salt_command.html"), "utf8"), headers: readFileSync(join(box, "public", "_headers"), "utf8") });
      /* the policy's words, each with what it stands under */
      const words = (h) => (/^\s*Content-Security-Policy: (.*)$/m.exec(h) || ["", ""])[1].split(";").flatMap((d) => { const [name, ...its] = d.trim().split(/\s+/); return its.map((w) => name + " " + w); });
      const evals = (h) => words(h).filter((w) => /eval/.test(w));
      const here = run("--check", REPO);
      ok(here.code === 0 && !here.bad.length, "P7 in this checkout the blocks and the policy are what the switch says: " + J(here.bad));
      const table = { js: false, both: false, wasm: true, "A=js,B=wasm": true, "A=wasm,B=both": false, "B=wasm": true, nonsense: false, "": false }, said = Object.fromEntries(Object.keys(table).map((m) => [m, pageRuns(at(m))]));
      ok(J(said) === J(table) && pageRuns("{}") === false, "P7 the page runs the compiled engine where the Workers' group B does, and nowhere else: " + J(said));
      set("both"); const start = run("--sync"), first = has(), level = run("--check");
      ok(start.code === 0 && level.code === 0 && !evals(first.headers).length && THREE.every((m) => first.master.includes(`/* ==== ENGINE ${m}: generated from engine/${m}.mjs `)) && !first.master.includes("ENGINE_DESK") && first.master === modulePage(first.master),
        "P7 at both the page carries the modules and its policy names no WebAssembly: " + J([start.bad, level.bad, evals(first.headers)]));
      set("wasm"); const thrown = run("--check"), sync = run("--sync"), on = has(), again = run("--check");
      ok(thrown.code === 1 && thrown.bad.length === 4 && THREE.every((m) => thrown.bad.some((l) => l.includes(m + ":"))) && thrown.bad.some((l) => l.includes("public/_headers")), "P7 the switch thrown, --check refuses the three blocks and the policy: " + J(thrown.bad));
      ok(sync.code === 0 && again.code === 0 && on.master === compiledPage(first.master) && on.master.split("const BINARY=").length === 2 && modulePage(on.master) === first.master, "P7 --sync writes the page this section opens, and --check then passes it: " + J([sync.bad, again.bad]));
      ok(J(evals(on.headers)) === J(["script-src " + WORD]) && on.headers.replace(" " + WORD, "") === first.headers, "P7 the policy then lets WebAssembly run by its one word, in script-src alone, allows no eval and is otherwise as it was: " + J(evals(on.headers)));
      /* two tools take what they need out of the page's own text, and the engine's is no longer in it */
      const { makerGeoText, placeLinkText } = await import("../tools/maker-geosync.mjs"), geo = (m) => { try { return makerGeoText(m) + placeLinkText(m); } catch (e) { return String(e); } };
      const extract = (file) => { const r = spawnSync(process.execPath, [join(REPO, "tools", "ledger.mjs"), "--check"], { cwd: REPO, env: { ...process.env, SALT_MASTER: file }, encoding: "utf8" }); return [r.status, (r.stdout + r.stderr).replace(/\(\d+ top-level consts scanned\)|^.*Trace-deprecation.*$/gim, "")]; };
      writeFileSync(join(box, "first.html"), first.master); const extracts = [join(box, "first.html"), join(box, "master", "salt_command.html")].map(extract);
      ok(geo(on.master) === geo(first.master) && geo(first.master).length > 1e5 && extracts[0][0] === 0 && J(extracts[1]) === J(extracts[0]), "P7 the tools that read the page's own text read the compiled one alike: the extract accounts for all it declares, and Salt Admin's geography is the same: "
        + J([geo(on.master).slice(0, 90), extracts.map((x) => x[0]), part(extracts[0][1], extracts[1][1])]));
      set("A=js,B=wasm"); const alone = run("--check");
      set("A=wasm,B=both"); const other = run("--check");
      ok(alone.code === 0 && other.code === 1 && other.bad.length === 4, "P7 with group B alone thrown the same page passes, and with it alone at both it is refused: " + J([alone.bad, other.bad.length]));
      set("both"); const back = run("--sync"), last = has();
      ok(back.code === 0 && last.master === first.master && last.headers === first.headers, "P7 back at both, both files are the first ones to the byte: " + J([part(first.master, last.master), part(first.headers, last.headers)]));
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
        try { p = await open(compiledFile, before); } finally { console.error = print; }
        const kids = [...p.w.document.body.children].filter((e) => e.tagName !== "SCRIPT"), text = drawn(p.w).replace(/<[^>]*>/g, "").trim();
        ok(kids.length === 1 && kids[0].matches("p.amb-empty") && kids[0].textContent === SAYS && text === SAYS && p.errors.length > 0, `P8 a browser that ${say} shows the sentence and nothing else: ` + J([kids.map((e) => e.tagName + "." + e.className).slice(0, 5), text.slice(0, 160), p.errors.length]));
      }
    }
  } finally {
    for (const w of windows) w.close();
    rmSync(dir, { recursive: true, force: true });
  }
}
