/* test/held-memo.mjs: A MEMO HELD FOR ONE BARE ENGINE TASK.
 * recompute() and eachBook() outside any render hold RENDER_MEMO for their own length (taskMemo, beside renderMemo in the master), as a
 * render already holds one across eachBook's switch of the book in view, and drop it after. One window on the frozen master, its clock
 * pinned to 20 Nov 2026, a week past the market rule's start, so the market walk runs.
 *   K1  one walk: with the context's memo counted, a bare recompute() makes the book's market walk once (with taskMemo swapped for a plain
 *       call, more than once), and one bare allActions(), its kept reads dropped first, once a book (plain, more than once)
 *   K2  the same answers: for each live book in view, the globals recompute() sets, PRICE_TIERS, railCounts()'s two figures, allActions(),
 *       bookBand() and expLights(), as text, are the same with taskMemo on and swapped for a plain call
 *   K3  nothing kept: RENDER_MEMO is null after each bare task, and a row pushed shows at the next bare call as a fresh walk reads it
 *   K4  a throw inside eachBook's function, made while its memo is held, still drops it
 *   K5  a render's memo is neither replaced nor dropped by a recompute() or an eachBook() inside it, and they read and write it
 *   K6  one bare recompute() adds exactly one SALT_PERF recompute, and a bare eachBook() one a live book
 *   K7  every pxCost|, tierAt| and suggest| key a held recompute() or allActions() asks of the engine names the book in
 *       view at the call, for each live book in view: the engine's cost stack reads the walk in view (snapCtx().W), so a key naming
 *       another book would hold that book's price off the wrong walk for the rest of the task
 * Every assertion is red under its own mutation (test/held-memo.mutations.json). Invented codes only.
 * The engine's memo is RENDER_MEMO itself, handed in as data, so K1 and K7 count what the engine asks and makes by
 * watching that object (test/memo-watch.mjs), not by wrapping a memo function: in a window it can be heard in (listening). */
import { openMaster } from "../tools/payload.mjs";
import { MEMO_WATCH, listening } from "./memo-watch.mjs";

const AT = Date.UTC(2026, 10, 20, 4, 0, 0);   /* 20 Nov 2026, 12:00 in Kuala Lumpur, for Date.now() and every new Date() alike */
const pin = (win) => {
  const D = win.Date;
  win.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(AT); } static now() { return AT; } };
};
/* the globals recompute() sets (its body, recomputeNow), read by name in the page so a let reads as well as a var */
const GLOBALS = ["receivedPO", "defaultPO", "pricedSales", "goodwillRM", "buyUnits", "buyRM", "wavgBuy", "soldUnits", "ledgerStock", "stockCounted",
  "currentStock", "selfUse", "surplus", "revTotal", "revCollected", "arList", "arGross", "ar", "advTotal", "writtenOffRM", "defUnits",
  "supRecovGross", "supRecovNet", "supLost", "supLostRM", "cogs", "grossMargin", "marginPct"];
const READS = ["globals", "PRICE_TIERS", "railCounts", "allActions", "bookBand", "expLights"];

export async function run({ ok }) {
  const { w } = await openMaster(process.env.SALT_MASTER || undefined, { before: pin });
  const heard = await listening(w, { before: pin });
  const J = JSON.stringify;
  /* a read that throws is a failed check, never a crash: tools/section.mjs counts a crash as proving nothing */
  const rd = (e, win = w) => { try { return JSON.parse(String(win.eval("JSON.stringify(" + e + ")"))); } catch (x) { return { threw: String((x && x.message) || x) }; } };
  try {
    /* the rig: the market walks counted through the context's memo, a plain call to swap in for taskMemo, and every kept read dropped */
    for (const win of new Set([w, heard.w])) win.eval(MEMO_WATCH + `;window.__hm={made:{},plain:function(f){return f();},
      market:function(){var o={},m=window.__hm.made;Object.keys(m).forEach(function(k){if(k.indexOf('market|')===0)o[k]=m[k];});return o;},
      fresh:function(){RENDER_MEMO=null;SESSION_MEMO=null;railCounts._c=null;},
      bands:function(){return liveBooks().filter(function(p){var R=TIER_RULE[p];return !!(R&&R.band&&R.market&&R.market.since);});}};`);

    /* K1: the market walk, counted */
    const k1 = rd(`(function(){
      var H=window.__hm,keep=taskMemo,out={books:H.bands()};
      var undo=__memoWatch(null,function(k){H.made[k]=(H.made[k]||0)+1;});
      try{
        if(out.books.length)setProd(out.books[0]);
        out.day=TODAY.toISOString().slice(0,10);out.key='market|'+PROD+'|'+out.day;
        H.fresh();H.made={};recompute();out.held=H.market();
        taskMemo=H.plain;
        try{H.made={};recompute();out.plain=H.market();H.fresh();H.made={};allActions();out.allPlain=H.market();}
        finally{taskMemo=keep;}
        H.fresh();H.made={};allActions();out.all=H.market();
      }finally{undo();taskMemo=keep;H.fresh();}
      return out;})()`, heard.w);
    const mk = (p) => "market|" + p + "|" + k1.day;
    ok(Array.isArray(k1.books) && k1.books.length >= 1 && J(k1.held) === J({ [k1.key]: 1 }) && !!k1.plain && k1.plain[k1.key] > 1,
      "K1: a bare recompute() makes the book's market walk once, where with no memo held it made it more than once: " + J({ key: k1.key, held: k1.held, plain: k1.plain, threw: k1.threw }));
    ok(Array.isArray(k1.books) && k1.books.length >= 1 && J(Object.keys(k1.all || {}).sort()) === J(k1.books.map(mk).sort())
      && Object.values(k1.all).every((n) => n === 1) && k1.books.every((p) => (k1.allPlain || {})[mk(p)] > 1),
      "K1: one bare allActions(), its kept reads dropped, makes each book's market walk once, where with no memo held it made it more: " + J({ all: k1.all, plain: k1.allPlain, threw: k1.threw }));

    /* K2: the same answers, held and plain, for each live book in view */
    const G = "{" + GLOBALS.map((n) => n + ":" + n).join(",") + "}";
    const k2 = rd(`(function(){
      var H=window.__hm,keep=taskMemo,keepP=PROD,out={books:[],differ:[],same:0,sizes:{}};
      var snap=function(){
        H.fresh();recompute();
        var g=${G},t=PRICE_TIERS,rc=railCounts(),a=allActions(),b=bookBand(),e=expLights();
        var s=[JSON.stringify(g),JSON.stringify(t),JSON.stringify([rc.open,rc.today]),JSON.stringify(a),JSON.stringify(b),JSON.stringify(e)];
        H.fresh();return s;};
      try{
        liveBooks().forEach(function(p){
          setProd(p);
          var on=snap(),off;
          taskMemo=H.plain;try{off=snap();}finally{taskMemo=keep;}
          out.books.push(p);
          ${J(READS)}.forEach(function(n,i){if(on[i]===off[i])out.same++;else out.differ.push(p+': '+n);});
          out.sizes[p]=on.map(function(x){return x.length;});
        });
      }finally{taskMemo=keep;setProd(keepP);H.fresh();}
      return out;})()`);
    ok(Array.isArray(k2.books) && k2.books.length >= 2 && k2.differ.length === 0 && k2.same === k2.books.length * READS.length
      && k2.books.every((p) => k2.sizes[p][1] > 100 && k2.sizes[p][3] > 2 && k2.sizes[p][4] > 20 && k2.sizes[p][5] > 20),
      "K2: for each live book in view the globals, PRICE_TIERS, the rail's two figures, allActions(), bookBand() and expLights() read the same with the memo held as with none: " + J(k2));

    /* K3: nothing kept, and a row pushed is read at the next bare call */
    const k3 = rd(`(function(){
      var H=window.__hm,keep=taskMemo,keepP=PROD,out={kept:[]};
      var day=function(n){return new Date(TODAY.getTime()+n*864e5).toISOString().slice(0,10);};
      try{
        var mb=H.bands()[0]||PROD;setProd(mb);out.book=PROD;
        var tasks={recompute:function(){recompute();},eachBook:function(){eachBook(function(p){return p;});},setProd:function(){setProd(mb);},
          railCounts:function(){SESSION_MEMO=null;railCounts._c=null;railCounts();},allActions:function(){SESSION_MEMO=null;allActions();},
          bookBand:function(){SESSION_MEMO=null;bookBand();},expLights:function(){expLights();}};
        Object.keys(tasks).forEach(function(k){RENDER_MEMO=null;tasks[k]();if(RENDER_MEMO!==null)out.kept.push(k);});
        out.tasks=Object.keys(tasks).length;
        /* a lot landed on the book in view: the next bare recompute() prices from it, as a fresh walk does, and from the book again once it goes */
        H.fresh();recompute();var t0=JSON.stringify(PRICE_TIERS);
        var lot={qty:12.5,total:2000,cash:2000,handover:'collected',supplier:'ZT9-SUP',freight:25,status:'paid',date:day(-1),receivedOn:day(-1),receivedQty:12.5,paidOn:day(-1),rid:'pZT9'};
        purchases.push(lot);
        var t1,tf,tb;
        try{recompute();t1=JSON.stringify(PRICE_TIERS);
          H.fresh();taskMemo=H.plain;try{recompute();tf=JSON.stringify(PRICE_TIERS);}finally{taskMemo=keep;}}
        finally{purchases.splice(purchases.indexOf(lot),1);}
        H.fresh();recompute();tb=JSON.stringify(PRICE_TIERS);
        out.lot={moved:t1!==t0,fresh:t1===tf,back:tb===t0};
        /* a sale handed over and unpaid: the next bare allActions() lists it, as a fresh walk does */
        H.fresh();var a0=JSON.stringify(allActions());
        var row={date:day(-10),customer:'ZT9-TST',qty:2,total:200,cash:0,deliveredQty:2,rid:'sZT9'};
        sales.push(row);
        var a1,af,ab;
        try{a1=JSON.stringify(allActions());
          H.fresh();taskMemo=H.plain;try{af=JSON.stringify(allActionsNow());}finally{taskMemo=keep;}}
        finally{sales.splice(sales.indexOf(row),1);}
        H.fresh();ab=JSON.stringify(allActions());
        out.row={moved:a1!==a0,named:a1.indexOf('ZT9-TST')>=0,fresh:a1===af,back:ab===a0};
      }finally{taskMemo=keep;setProd(keepP);H.fresh();}
      return out;})()`);
    ok(k3.tasks === 7 && Array.isArray(k3.kept) && k3.kept.length === 0,
      "K3: RENDER_MEMO is null again after each bare task (recompute, eachBook, setProd, railCounts, allActions, bookBand, expLights): " + J({ kept: k3.kept, threw: k3.threw }));
    ok(!!k3.lot && k3.lot.moved && k3.lot.fresh && k3.lot.back,
      "K3: a lot pushed on the book in view moves the board at the next bare recompute(), to what a fresh walk prices, and back once it goes: " + J({ book: k3.book, lot: k3.lot }));
    ok(!!k3.row && k3.row.moved && k3.row.named && k3.row.fresh && k3.row.back,
      "K3: an unpaid sale pushed is listed by the next bare allActions(), as a fresh walk lists it, and gone once it goes: " + J(k3.row));

    /* K4: a throw while the memo is held */
    const k4 = rd(`(function(){
      var keepP=PROD,out={msg:'',held:null,calls:0};
      RENDER_MEMO=null;
      try{eachBook(function(p){out.calls++;out.held=RENDER_MEMO!==null;throw new Error('held-memo probe');});}catch(e){out.msg=e.message;}
      out.after=RENDER_MEMO===null;out.prod=PROD===keepP;
      RENDER_MEMO=null;
      return out;})()`);
    ok(k4.msg === "held-memo probe" && k4.held === true && k4.calls === 1 && k4.after === true && k4.prod === true,
      "K4: a throw inside eachBook's function, made while its memo was held, still drops the memo and leaves the book in view: " + J(k4));

    /* K5: inside a render */
    const k5 = rd(`(function(){
      var on=renderNow,out=null;RENDER_MEMO=null;
      renderNow=function(){var R=RENDER_MEMO,n0=R?Object.keys(R).length:-1;
        recompute();var a=RENDER_MEMO===R;
        eachBook(function(p){return p;});var b=RENDER_MEMO===R;
        out={had:!!R,afterRecompute:a,afterEachBook:b,wrote:R?Object.keys(R).length-n0:-1};
        return on.apply(this,arguments);};
      try{render();}finally{renderNow=on;}
      return {inside:out,closed:RENDER_MEMO===null};})()`);
    ok(!!k5.inside && k5.inside.had && k5.inside.afterRecompute && k5.inside.afterEachBook && k5.inside.wrote > 0 && k5.closed,
      "K5: inside a render a recompute() and an eachBook() read and write the render's own memo, and neither replaces nor drops it: " + J(k5));

    /* K6: the timer's count */
    const k6 = rd(`(function(){
      var P=window.SALT_PERF;if(!P)return {none:true};
      RENDER_MEMO=null;
      var c0=P.n.recompute;recompute();var one=P.n.recompute-c0,last=P.ring[P.ring.length-1];
      var e0=P.n.recompute;eachBook(function(p){return p;});var each=P.n.recompute-e0;
      return {one:one,last:last&&last.k,each:each,live:liveBooks().length};})()`);
    ok(!k6.none && k6.one === 1 && k6.last === "recompute" && k6.each === k6.live && k6.live >= 2,
      "K6: one bare recompute() adds exactly one SALT_PERF recompute, and a bare eachBook() one a live book: " + J(k6));

    /* K7: the book-named engine keys, each against the book in view at its call (a string prefix, never a regexp across the eval) */
    const k7 = rd(`(function(){
      var H=window.__hm,keepP=PROD,out={views:[],recompute:0,allActions:0,held:0,books:{},kinds:{},off:[]},task='';
      var undo=__memoWatch(function(k){
        var kind=['pxCost','tierAt','suggest'].filter(function(x){return k.indexOf(x+'|')===0;})[0];
        if(kind){var parts=k.split('|'),book=kind==='suggest'?parts[2]:parts[1];
          if(task){out[task]++;if(RENDER_MEMO!==null)out.held++;}
          out.kinds[kind]=(out.kinds[kind]||0)+1;out.books[book]=1;
          if(book!==PROD&&out.off.length<5)out.off.push(kind+' names '+book+' while '+PROD+' is in view, in '+(task||'setProd'));}});
      try{
        liveBooks().forEach(function(p){
          setProd(p);out.views.push(PROD);
          H.fresh();task='recompute';recompute();
          H.fresh();task='allActions';allActions();task='';
        });
      }finally{undo();setProd(keepP);H.fresh();}
      out.books=Object.keys(out.books).sort();
      return out;})()`, heard.w);
    ok(Array.isArray(k7.views) && k7.views.length >= 2 && Array.isArray(k7.off) && k7.off.length === 0 && k7.allActions > 0 && k7.held === k7.recompute + k7.allActions
      && (k7.kinds || {}).pxCost > 0 && (k7.kinds || {}).tierAt > 0 && Array.isArray(k7.books) && k7.books.length >= 2,
      "K7: every pxCost|, tierAt| and suggest| key a held recompute() or allActions() asks of the engine, for each live book in view, names the book in view at the call: " + J(k7));
  } finally { heard.shut(); try { w.close(); } catch (e) { /* best effort */ } }
}
