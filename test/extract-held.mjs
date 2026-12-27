/* test/extract-held.mjs: ONE READ OF THE PAGE HOLDS THE PAGE'S OWN MEMO (tools/book.mjs HOLD and heldRead).
 * The chain's export and the publish read the Desk's page in jsdom, and each snapshot read the dynamic Median with no memo held, so the
 * same days of cover were worked out thousands of times over (100 to 140 s a read, twice an approval). One window on the frozen master,
 * its clock pinned to 14 Oct 2026 and the dynamic Median's start moved back to 25 Sep 2026, so its reading runs over rows that trade.
 *   H1  one working out a day: read from cold, no day's cover is worked out more than once a held read by any snapshot (MOST), where the
 *       same snapshot with no memo held anywhere (taskMemo a plain call, so a bare recompute() holds none either) does so many times over
 *   H2  the same figures: every snapshot reads the same with the memo held as with none
 *   H3  nothing kept: no memo is left after any snapshot, nor after one whose reading threw
 *   H4  never stale: a lot landed between two reads moves the second read, to what a read with no memo held gives, and back once it goes
 *   H5  every pxCost|, tierAt| and suggest| key a snapshot asks of the engine names the book in view at the call: the engine's cost stack
 *       reads the walk in view, so a key naming another book would hold that book's price off the wrong walk for the rest of the read
 *   H6  nothing kept while one book is in view is read again while another is, by any key of the engine's or the Desk's own (renderMemo)
 *   H7  salt's pricing snapshot carries the engine's own Align readings (test/align-extract.mutations.json)
 * H5 and H6 listen inside the engine, in a window it can be heard in (test/memo-watch.mjs, listening); the rest is read off the page as it stands.
 * Every check is red under its own mutation (test/extract-held.mutations.json). Counts, never a clock. Invented codes only. */
import { openMaster } from "../tools/payload.mjs";
import * as BOOK from "../tools/book.mjs";
import { MEMO_WATCH, listening } from "./memo-watch.mjs";

const AT = Date.UTC(2026, 9, 14, 4, 0, 0);
const pin = (win) => {
  const D = win.Date;
  win.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(AT); } static now() { return AT; } };
};
/* each snapshot, and the most times one day's cover may be worked out in it over n books: once in each held read, and once in each bare
   recompute() of salt beside them (pricingSnapshot sets salt, then puts the desk back on it after every book) */
const MOST = { pricingSnapshot: (n) => n + 4, openSnapshot: () => 1, stockSnapshot: () => 3, forecastSnapshot: () => 3, supplySnapshot: () => 3 };
const READS = Object.keys(MOST);

export async function run({ ok }) {
  const { w } = await openMaster(process.env.SALT_MASTER || undefined, { before: pin }), heard = await listening(w, { before: pin });
  const J = JSON.stringify;
  const plain = (v) => { const o = JSON.parse(J(v)); if (o && typeof o === "object") delete o.at; return J(o); };
  /* from cold: every kept read dropped, so a snapshot's own work is what is counted */
  const cold = (win = w) => win.eval("RENDER_MEMO=null;TASK_MEMO=null;SESSION_MEMO=null;restockFor._c=null;railCounts._c=null;");
  const bare = (f) => { w.eval("window.__held=taskMemo;taskMemo=function(f){return f();};"); try { return f(); } finally { w.eval("taskMemo=window.__held;"); } };
  try {
    for (const win of new Set([w, heard.w])) win.eval(MEMO_WATCH + ";TIER_RULE.salt.dynamic.since='2026-09-25';MARKET_BOOK.salt.switch=[];window.__eh={made:{},off:[],asked:0};"
      /* the newest sales alone, so the reads with no memo held stay short */
      + "sales.splice(0,Math.max(0,sales.length-90));recompute();");
    const on = w.eval("(function(){var C=snapCtx(),m=SNAPSHOT_ENGINE.marketOf(C,'salt');return JSON.stringify([!!(m&&m.dynamic),m&&m.dynamic&&m.dynamic.cover,m&&m.dynamic&&m.dynamic.usual]);})()");
    const [dyn, cover, usual] = JSON.parse(on);
    const watch = (win = w) => win.eval(`window.__eh.made={};window.__eh.off=[];window.__eh.asked=0;window.__ehUndo=__memoWatch(function(k){
      var kind=['pxCost','tierAt','suggest'].filter(function(x){return String(k).indexOf(x+'|')===0;})[0];
      if(kind){var a=String(k).split('|'),b=kind==='suggest'?a[2]:a[1];__eh.asked++;if(b!==PROD&&__eh.off.length<5)__eh.off.push(kind+' names '+b+' while '+PROD+' is in view');}},
      function(k){if(String(k).indexOf('cover|')===0)__eh.made[k]=(__eh.made[k]||0)+1;});`);
    const unwatch = (win = w) => { win.eval("window.__ehUndo();"); return JSON.parse(win.eval("JSON.stringify([Object.keys(__eh.made).length,Math.max.apply(null,[0].concat(Object.keys(__eh.made).map(function(k){return __eh.made[k];}))),__eh.off,__eh.asked])")); };
    const books = w.eval("PROD_ORDER.length"), held = {}, free = {}, count = {}, left = [];
    for (const n of READS) {
      cold(); watch();
      let v; try { v = plain(BOOK[n](w)); } finally { count[n] = unwatch(); }
      held[n] = v;
      if (w.eval("RENDER_MEMO!==null||TASK_MEMO!==null")) left.push(n);
      cold(); w.eval("RENDER_MEMO=null;"); watch();
      try { free[n] = bare(() => plain(BOOK[n](w))); } finally { count[n].push(unwatch()[1]); }
    }
    cold();
    ok(dyn && cover > 0 && usual > 0 && READS.every((n) => count[n][0] >= 57 && count[n][1] <= MOST[n](books)) && READS.every((n) => count[n][4] > 8 * count[n][1]),
      "H1: from cold no snapshot works out one day's cover more than once a held read, where with no memo held it does so over and over ([days, most times a day], then bare): "
      + J(Object.fromEntries(READS.map((n) => [n, [count[n][0], count[n][1], count[n][4]]]))));
    const differ = READS.filter((n) => held[n] !== free[n]);
    ok(!differ.length && READS.every((n) => held[n].length > 100) && /"dynamic"/.test(held.pricingSnapshot),
      "H2: every snapshot reads the same with the memo held as with none: " + J({ differ, sizes: READS.map((n) => held[n].length) }));
    w.eval("window.__ehPay=phonePayload;phonePayload=function(){recompute();throw new Error('extract-held probe');};");
    const threw = BOOK.openSnapshot(w); w.eval("phonePayload=window.__ehPay;");
    if (w.eval("RENDER_MEMO!==null||TASK_MEMO!==null")) left.push("a read that threw");
    ok(!left.length && threw.count === 0, "H3: no memo is left after any snapshot, nor after a read that threw: " + J(left));
    /* H4: a lot landed yesterday, dear and small, moves the day's reading; the read before it must not answer for the read after it */
    const heat = () => plain(BOOK.stockSnapshot(w)) + plain(BOOK.pricingSnapshot(w).byProduct.salt.market);
    const h0 = heat();
    w.eval("window.__ehLot={qty:40,total:9000,cash:9000,handover:'collected',supplier:'ZT9-SUP',status:'paid',date:'2026-10-12',receivedOn:'2026-10-12',receivedQty:40,paidOn:'2026-10-12',rid:'pZT9'};purchases.push(__ehLot);recompute();");
    const h1 = heat(), hf = bare(heat);
    w.eval("purchases.splice(purchases.indexOf(__ehLot),1);recompute();");
    const h2 = heat();
    ok(h1 !== h0 && h1 === hf && h2 === h0, "H4: a lot landed between two reads moves the second, to what a read with no memo held gives, and back once it goes: " + J([h1 !== h0, h1 === hf, h2 === h0]));
    const keys = heard.w === w ? count : {};
    if (heard.w !== w) for (const n of READS) { cold(heard.w); watch(heard.w); try { BOOK[n](heard.w); } finally { keys[n] = unwatch(heard.w); } }
    const off = READS.flatMap((n) => keys[n][2].map((x) => n + ": " + x)), asked = READS.reduce((t, n) => t + keys[n][3], 0);
    ok(!off.length && asked > 50, "H5: every pxCost|, tierAt| and suggest| key a snapshot asks names the book in view at the call: " + J({ asked, off }));
    /* H6: every key of the one memo, the engine's and the Desk's own, with the book in view when it was made against the book in view when it is read again */
    heard.w.eval(`(function(){var made=new WeakMap(),seen=new WeakMap(),C=snapCtx(),d=Object.getOwnPropertyDescriptor(C,'memo');window.__ehX={hits:0,cross:[]};
      var note=function(R,k,hit){var m=made.get(R);if(!m)made.set(R,m={});if(!hit){m[k]=PROD;return;}__ehX.hits++;if(k in m&&m[k]!==PROD&&__ehX.cross.length<5)__ehX.cross.push(k+' made on '+m[k]+', read on '+PROD);};
      renderMemo=function(k,f){var R=RENDER_MEMO;if(!R)return f();if(k in R){note(R,k,true);return R[k];}note(R,k,false);return R[k]=f();};
      Object.defineProperty(C,'memo',{configurable:true,enumerable:true,get:function(){var R=d.get.call(C);if(!R)return R;var p=seen.get(R);
        if(!p){p=new Proxy(R,{has:function(t,k){var h=k in t;if(h)note(t,k,true);return h;},set:function(t,k,v){note(t,k,false);t[k]=v;return true;}});seen.set(R,p);}return p;}});})();`);
    const x = READS.map((n) => { cold(heard.w); heard.w.eval("__ehX.hits=0;__ehX.cross=[];"); BOOK[n](heard.w); return [n, ...JSON.parse(heard.w.eval("JSON.stringify([__ehX.hits,__ehX.cross])"))]; });
    ok(x.every((r) => r[1] > 0 && !r[2].length), "H6: nothing kept with one book in view is read again with another in view: " + J(x));
    /* H7: Salt Admin's Align reads its suggestions off the extract alone, so a snapshot without them empties the list and says nothing */
    cold(); w.eval("PROD='salt';recompute();");
    const mine = J(BOOK.pricingSnapshot(w).byProduct.salt.align || null), engine = w.eval("JSON.stringify(SNAPSHOT_ENGINE.alignMap(snapCtx(),'salt')||null)");
    ok(mine === engine && Object.keys(JSON.parse(engine) || {}).length > 0, "H7: salt's snapshot carries the engine's own Align readings, some customers among them: " + mine.slice(0, 160));
  } finally { heard.shut(); w.close(); }
}
