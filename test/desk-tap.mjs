import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

/* A TAP ALONE REBUILDS NOTHING (step S1 of the Desk speed plan, docs/plan-desk-speed.html). A place keeps what it was last drawn at
 * (drawnKey in the master); a tap that finds every input as it was shows the place as it stands, and any input moved draws it again.
 *   T1  every place tapped twice: the second tap calls no builder and no recompute, and the page it shows is, letter for letter, the page a tap
 *       with the skip switched off draws; on the laptop's builders and on the phone's
 *   T2  every render() that is not a tap makes every place old: the page's one render(true) is switchTab's, and the Desk's own controls prove it
 *   T3  each input that can move with no render() makes the place old by itself, and only once
 *   T4  a tap on a place that stands still asks for what the part loads, and counts the rail
 *   T5  a draw pass cancelled by leaving the place is run when it is come back to, on the page as it stands
 *   T6  a chart library that lands while another place shows leaves the place to be drawn on its next tap
 *   T7  a chart let go by the cap makes its place old, and so does one that could not be drawn; a place whose box was written over, or whose builder threw,
 *       was never kept
 *   T8  every global the builders reach is in the key, moved only by a walk or an overlay, followed by a render(), or named here with its reason
 *       It reads the page's own functions by name. It cannot see a write through another name (bookApply fills the book's lists through BOOK_LISTS, and calls
 *       bookDirty()), a write in top-level code, a listener, a phone sheet or a handler kept as text, state held on a function, in the DOM, on window or in
 *       sessionStorage, or a read of the clock: whoever adds one of those to what a place shows puts it in the key by hand, with a case in T3
 *   T9  the timer counts a tap that drew nothing apart
 *   T10 a read that failed says so on a place that stands, and the next good one takes it away
 * Every assertion is red under its own mutation (test/desk-tap.mutations.json). */
const J = JSON.stringify;
const CHART = `window.__ch=0;window.Chart=function(c,cfg){window.__ch++;this.canvas=c;this.destroy=function(){};};window.Chart.register=function(){};
  window.Chart.defaults={font:{},animation:{},plugins:{tooltip:{},legend:{labels:{}}},elements:{line:{},point:{}}};`;
const RIG = `window.__b=[];window.__rc=0;[builders,phoneBuilders].forEach(function(B,i){Object.keys(B).forEach(function(k){var f=B[k];B[k]=function(){window.__b.push((i?'phone ':'')+k);return f.apply(this,arguments);};});});
  window.__orn=recomputeNow;recomputeNow=function(){window.__rc++;return window.__orn.apply(this,arguments);};
  window.__zero=function(){window.__b=[];window.__rc=0;};
  window.__tap=function(k){window.__zero();switchTab(k);return window.__b.slice();};
  window.__page=function(v){return document.getElementById('sec-'+v).innerHTML;};`;

export async function run({ ok }) {
  const { openMaster } = await import("../tools/payload.mjs");
  const file = process.env.SALT_MASTER || undefined;
  const { w } = await openMaster(file);
  const val = (e) => JSON.parse(String(w.eval("JSON.stringify(" + e + ")")));
  try {
    w.eval(CHART + RIG + "switchTab('book');render();");
    /* T1 */
    for (const phone of [false, true]) {
      w.eval(`PHONE_MQ.matches=${phone};switchTab('book');phoneHeard();`);
      const r = val(`(function(){var V=VIEWS.map(function(v){return v.id;}),o={first:[],again:[],walks:0,same:[],len:[]};
        V.forEach(function(v){o.first.push(__tap(v).length);});
        V.forEach(function(v){var n=__tap(v).length;o.again.push(n);o.walks+=__rc;});
        V.forEach(function(v){__tap(v);var kept=__page(v);window.SALT_NO_KEEP=true;var b=__tap(v).length;window.SALT_NO_KEEP=false;var fresh=__page(v);o.same.push(b>0&&kept===fresh);o.len.push(kept.length);__tap(v);});return o;})()`);
      /* the place showing when the width was crossed was drawn by that, so its first tap draws nothing */
      const on = phone ? "the phone's" : "the laptop's";
      ok(r.first.length === 6 && r.first.slice(0, 5).every((n) => n >= 1) && r.again.every((n) => n === 0) && r.walks === 0,
        "T1: each of the six places tapped a second time calls no builder and walks no book, on " + on + " builders: " + J(r));
      ok(r.same.every(Boolean) && r.len.every((n) => n > 500), "T1: and the page it shows is the page a tap with the skip switched off draws, letter for letter, on " + on + " builders: " + J([r.same, r.len]));
    }
    w.eval("PHONE_MQ.matches=false;phoneHeard();");
    /* T2: the one render that raises nothing is the tap's own */
    const src = readFileSync(file || new URL("../master/salt_command.html", import.meta.url), "utf8");
    const code = src.replace(/\/\*[\s\S]*?\*\//g, "");
    ok((code.match(/(?<![\w.])render\(true\)/g) || []).length === 1 && /else render\(true\);\}?/.test(code), "T2: the page asks for a tap's render in one place, switchTab");
    /* a control of each kind, pressed on one place; the other must draw again on its next tap, and stand on the one after */
    const old = (what, before) => val(`(function(){__tap('stock');__tap('stock');var stood=__b.length;(function(){${before}})();var n=__tap('stock').length,m=__tap('stock').length;return {what:${J(what)},stood:stood,after:n,then:m};})()`);
    const CONTROLS = {
      "a planner on Next 30 days": "switchTab('forward');fwdToggle('plans');",
      "the map's measure": "switchTab('map');mapMetric('margin');",
      "the clients' order": "switchTab('people');sortConc('id');",
      "a price override": "switchTab('price');pxSet('cap','5');",
      "the book in view": "switchTab('price');setProdView(PROD_IDS.filter(function(p){return p!==PROD;})[0]);",
      "a month planned": "switchTab('people');planSet({dem:10});",
      "names locked": "switchTab('people');lockVault();render();",
      "a fresh draw of any kind": "switchTab('people');render();",
    };
    for (const [what, js] of Object.entries(CONTROLS)) {
      const r = old(what, js);
      ok(r.stood === 0 && r.after === 1 && r.then === 0, "T2: " + what + " makes another place old, once: " + J(r));
    }
    /* T3: what moves with no render(), each alone. curAddr is another place's throughout, as the loads read it */
    const INPUTS = {
      "a restock date": "EXPECTED=Object.assign({},EXPECTED,{salt:'2030-01-0'+(1+Math.floor(Math.random()*9))});",
      "a hush": "HUSH=Object.assign({},HUSH,{zt:Math.random()});",
      "a draft to approve": "AP_DRAFTS=AP_DRAFTS.concat([{id:'zt'+Math.random()}]);",
      "an open order": "ORD_OPEN=ORD_OPEN.concat([{id:'zt'+Math.random(),status:'cancelled'}]);",
      "the market's quotes": "MK_QUOTES={};",
      "the calendar": "CK_CAL=[];",
      "a row moved and walked by hand": "recompute();var s=pSales(PROD).filter(function(x){return x.total>0;})[0];s.total=s.total+1;recompute();",
      "the book in view, set by hand": "PROD=PROD_IDS.filter(function(p){return p!==PROD;})[0];",
      "the light or dark": "document.documentElement.setAttribute('data-theme',deskScheme()==='dark'?'light':'dark');",
      "the phone's width": "PHONE_MQ.matches=!PHONE_MQ.matches;",
      "the window's width": "window.innerWidth=window.innerWidth+100;window.dispatchEvent(new Event('resize'));",
      "the Ledger's order": "ledSort={key:'tot',dir:1};",
      "the Ledger's fold": "ledOlder=!ledOlder;",
      "the Ledger's filter": "ledF=Object.assign({},ledF,{party:'ZT9-TST'});",
      "the map's player stopping": "MAP_PLAY=MAP_PLAY?null:1;",
      "a correction put away on this device": "localStorage.setItem('salt-analysis-correction-dismissed-v1',JSON.stringify(['c'+Math.random()]));",
      "a name change held on this device": "localStorage.setItem('saltVaultPending','{}');",
      "a plan kept on this device": "localStorage.setItem('salt-plan-v1',JSON.stringify({dem:-10}));",
      "a phone's builder swapped": "PHONE_MQ.matches=true;__tap('stock');__tap('people');var f=phoneBuilders.inventory;phoneBuilders.inventory=function(){return f.apply(this,arguments);};",
      "a builder swapped": "PHONE_MQ.matches=false;__tap('stock');__tap('people');var f=builders.inventory;builders.inventory=function(){return f.apply(this,arguments);};",
    };
    for (const [what, js] of Object.entries(INPUTS)) {
      const r = old(what, "switchTab('people');" + js);
      ok(r.stood === 0 && r.after >= 1 && r.then === 0, "T3: " + what + " makes a place old with no render(), once: " + J(r));
    }
    w.eval("PHONE_MQ.matches=false;MAP_PLAY=null;phoneHeard();");
    const same = val(`(function(){__tap('stock');window.dispatchEvent(new Event('resize'));return __tap('stock').length;})()`);
    ok(same === 0, "T3: a resize that leaves the width as it was, a phone's address bar going, keeps the place: " + same);
    const part = val(`(function(){__tap('financials');__tap('stock');var lead=__tap('money'),again=__tap('money').length;return [lead,again];})()`);
    const shared = val("(function(){var P=[];VIEWS.forEach(function(v){[v.lead].concat(v.parts).forEach(function(p){P.push(p);});});return [P.length,new Set(P.map(function(p){return builders[p];})).size];})()");
    ok(shared[0] > 10 && shared[0] === shared[1], "T3: no two parts share a builder, which is what names the part in the key: " + J(shared));
    ok(part[0].length === 1 && part[0][0] === "receivables" && part[1] === 0, "T3: a place that holds another of its parts draws the part asked for: " + J(part));
    const led = val(`(function(){__tap('ledger');__tap('stock');goParty(sales[0].customer);var n=__b.length,f=document.getElementById('ledParty');return [n,!!f&&f.value===sales[0].customer];})()`);
    ok(led[0] >= 1 && led[1], "T3: a party's statement opened from another place draws the Ledger on that party, though the Ledger stood: " + J(led));
    /* a filter set by a tap from elsewhere, cleared in the Ledger itself, and set again: the key is as it was and the page is not */
    const back = val(`(function(){var who=sales[0].customer,q=function(){var e=document.getElementById('ledParty');return e&&e.value;},o=[];__tap('stock');goParty(who);o.push(q()===who);document.getElementById('ledClear').onclick();o.push(q());
      __tap('stock');goParty(who);o.push(q()===who);document.querySelector('.lhead [data-lsort]').onclick();var n=__tap('ledger').length;o.push(n);return o;})()`);
    ok(back[0] === true && back[1] === "" && back[2] === true && back[3] >= 1, "T3: a party's statement cleared in the Ledger and asked for again is that party's, and a Ledger sorted in place is drawn again: " + J(back));
    ok((code.match(/(?<![\w.])renderPart\(/g) || []).length === 3 && /placeOld\(host\);\s*renderPart\('ledger',host\);/.test(code), "T3: a part is written by renderNow and by the Ledger's own filters alone, and those make the place old");
    /* T4 */
    const loads = val(`(function(){var o={},was=[expLoad,hushLoad,pinDraw,ckCalLoad,navCounts,drawPass],n={};
      drawPass=function(){n.draw=(n.draw||0)+1;return was[5].apply(this,arguments);};
      expLoad=function(){n.exp=(n.exp||0)+1;};hushLoad=function(){n.hush=(n.hush||0)+1;};pinDraw=function(){n.pin=(n.pin||0)+1;};ckCalLoad=function(){n.cal=(n.cal||0)+1;};navCounts=function(){n.count=(n.count||0)+1;};
      try{PROD='salt';['stock','today','map','price','people'].forEach(function(k){__tap(k);n={};var b=__tap(k).length;o[k]=Object.assign({built:b},n);});}
      finally{expLoad=was[0];hushLoad=was[1];pinDraw=was[2];ckCalLoad=was[3];navCounts=was[4];drawPass=was[5];}return o;})()`);
    ok(J(loads) === J({ stock: { built: 0, exp: 1, count: 1 }, today: { built: 0, hush: 1, count: 1 }, map: { built: 0, pin: 1, count: 1 }, price: { built: 0, cal: 1, count: 1 }, people: { built: 0, count: 1 } }),
      "T4: a tap on a place that stands asks for what its part loads, the dates, the hushes, the spots and the calendar, draws no chart again, and counts the rail once: " + J(loads));
    /* T7: the box written over, and a builder that throws */
    const over = val(`(function(){__tap('price');pxRedraw();var strip=!!document.querySelector('#sec-price .vpart');var n=__tap('price').length;return [strip,n,!!document.querySelector('#sec-price .vpart')];})()`);
    ok(over[0] === false && over[1] >= 1 && over[2] === true, "T7: a place whose box an override wrote over is drawn again: " + J(over));
    const threw = val(`(function(){var f=builders.inventory,g=0;builders.inventory=function(){window.__b.push('t');if(!g++)throw new Error('zt');return f();};try{switchTab('stock');}catch(e){}
      var n=__tap('stock').length;builders.inventory=f;__tap('stock');return [g,n];})()`);
    ok(threw[0] === 2 && threw[1] >= 1, "T7: a place whose builder threw is built again on the next tap, never kept half drawn: " + J(threw));
    /* T7: a chart that throws, and a draw pass that does, are tried again on the next tap, as they were when every tap drew */
    const bad = val(`(function(){var E=console.error;console.error=function(){};   /* the faults are made here, and said on the page */
      try{var C=window.Chart,o={},P=PART_DRAW.today,note=function(v){return /could not be drawn/.test(document.getElementById('sec-'+v).textContent);};
      switchTab('people');CHART_KEEP.clear();render();window.Chart=function(){throw new Error('zt');};
      try{__tap('price');o.chart=[note('price')];}finally{window.Chart=C;}__tap('people');o.chart.push(__tap('price').length,note('price'));
      var D=drawAnalysis;switchTab('people');render();drawAnalysis=function(){throw new Error('zt');};
      try{__tap('analysis');o.draw=[note('book')];}finally{drawAnalysis=D;}__tap('people');o.draw.push(__tap('analysis').length,note('book'));
      switchTab('people');render();PART_DRAW.today=function(){throw new Error('zt');};
      try{__tap('today');o.pass=[note('today')];}finally{PART_DRAW.today=P;}__tap('people');o.pass.push(__tap('today').length,note('today'));return o;}finally{console.error=E;}})()`);
    ok(bad.chart[0] === true && bad.chart[1] >= 1 && bad.chart[2] === false, "T7: a place one of whose charts threw is drawn again, and its note goes: " + J(bad.chart));
    ok(bad.draw[0] === true && bad.draw[1] >= 1 && bad.draw[2] === false, "T7: and so is a place one of whose drawings threw whole: " + J(bad.draw));
    ok(bad.pass[0] === true && bad.pass[1] >= 1 && bad.pass[2] === false, "T7: and so is a place whose draw pass threw: " + J(bad.pass));
    /* T10 */
    const said = JSON.parse(await w.eval(`(async function(){var F=window.fetch,M=cloudMode,o=[],good=false,text=function(){var m=document.getElementById('expMsg');return m?m.textContent:null;},wait=function(){return new Promise(function(r){setTimeout(r,30);});};
      cloudMode=function(){return true;};window.fetch=function(u){return Promise.resolve(good?{ok:true,status:200,json:function(){return Promise.resolve({ok:true,expected:{}});}}:{ok:false,status:500});};
      try{EXPECTED={};EXPECTED_READ=true;switchTab('people');render();__tap('stock');await wait();o.push(text());__tap('people');good=true;var n=__tap('stock').length;await wait();o.push(n,text());}
      finally{window.fetch=F;cloudMode=M;}return JSON.stringify(o);})()`));
    ok(said[0] === "The restock dates could not be read." && said[1] === 0 && said[2] === "", "T10: a failed read of the restock dates is said, and the next good one, on the place as it stands, takes it away: " + J(said));
    /* T9 */
    const seen = val(`(function(){__tap('stock');var k=SALT_PERF.n.kept,r=SALT_PERF.n.render;__tap('stock');var e=SALT_PERF.ring[SALT_PERF.ring.length-1];return {kept:SALT_PERF.n.kept-k,renders:SALT_PERF.n.render-r,k:e.k,why:e.why,ms:typeof e.ms,said:saltPerf().split('\\n')[0]};})()`);
    ok(seen.kept === 1 && seen.renders === 0 && seen.k === "kept" && /^stock /.test(seen.why) && seen.ms === "number" && / \d+ taps on a place that stood$/.test(seen.said.replace(/,$/, "")),
      "T9: the timer counts a tap that drew nothing apart, and its first line says how many: " + J(seen));
  } finally { w.close(); }
  await late({ ok, openMaster, file });
  guard({ ok, file });
}

/* T5, T6 and the cap: a window with the deferral on, its frames and tasks in the test's hands, and a Chart that counts */
async function late({ ok, openMaster, file }) {
  const { w } = await openMaster(file, { late: true });
  const val = (e) => JSON.parse(String(w.eval("JSON.stringify(" + e + ")")));
  try {
    /* the place the Desk opened on stands the first time it is come back to: nothing in the key is worked out only once a place has been drawn */
    const opened = val(`(function(){var n=0,o=renderNow;renderNow=function(){n++;return o.apply(this,arguments);};try{switchTab('people');var a=n;switchTab('today');return [a,n];}finally{renderNow=o;}})()`);
    ok(opened[0] === 1 && opened[1] === 1, "T1: the place the Desk opened on stands on the first tap back to it: " + J(opened));
    w.eval(RIG + `window.__dp=[];window.__odp=drawPass;drawPass=function(t){window.__dp.push(t);return window.__odp.apply(this,arguments);};
      window.__nc=0;window.__onc=navCounts;navCounts=function(){window.__nc++;return window.__onc.apply(this,arguments);};
      window.__frames=[];window.requestAnimationFrame=function(f){window.__frames.push(f);return 1;};window.__tasks=[];window.__st=window.setTimeout;
      window.setTimeout=function(f,ms){if(!(ms>0)){window.__tasks.push(f);return -1;}return window.__st.apply(window,arguments);};
      window.__run=function(){window.__frames.splice(0).forEach(function(f){f();});var n=0,f;while((f=window.__tasks.shift())&&n++<200)f();};
      window.__chart=function(){${CHART}};`);
    /* T6 first, while the library has not come: it is asked for by the first chart, and lands while another place shows */
    const lib = val(`(function(){chartTried=false;chartWait=null;switchTab('price');__run();var waiting=!!chartWait,at0=PLACE_KEPT.price.at;switchTab('people');__run();
      __chart();document.querySelector('script[src="assets/chart.umd.js"]').onload();var at1=PLACE_KEPT.price.at,on=PLACE_KEPT.people.at,n=__tap('price').length;__ch=0;__run();
      return {waiting:waiting,at:[at0,at1,PLACE_KEPT.price.at],shown:on,built:n,charts:__ch};})()`);
    ok(lib.waiting && lib.at[0] === 1 && lib.at[1] === 1 && lib.at[2] === 2 && lib.shown === 2 && lib.built === 0 && lib.charts > 0,
      "T6: a chart library that lands while another place shows leaves the first place owing its charts, and its next tap draws them on the page as it stands: " + J(lib));
    /* T5 */
    const cut = val(`(function(){render();__run();__tap('stock');__run();SALT_NO_KEEP=true;__tap('price');SALT_NO_KEEP=false;__tap('stock');__run();__tap('price');__dp=[];__nc=0;
      __tap('stock');var gone=__dp.length;__tap('price');var built=__b.length;__run();var once=__dp.slice(),counts=__nc;__dp=[];__tap('stock');__run();__tap('price');__run();return {built:built,gone:gone,once:once,counts:counts,after:__dp};})()`);
    ok(cut.built === 0 && cut.gone === 0 && J(cut.once) === J(["pricing"]) && cut.counts === 1 && cut.after.length === 0,
      "T5: a draw pass cancelled by leaving the place is run once when it is come back to, on the page as it stands, and the rail is counted; no place owes one after that: " + J(cut));
    /* T7: a queued chart that throws as the library lands leaves its note on the place showing, which is drawn again */
    const lands = val(`(function(){var E=console.error;console.error=function(){};try{render();__run();__tap('people');__run();var C=window.Chart;window.Chart=undefined;chartTried=false;chartWait=null;ensureChart(function(){throw new Error('zt');});window.Chart=C;
      [].slice.call(document.querySelectorAll('script[src="assets/chart.umd.js"]')).pop().onload();var note=/could not be drawn/.test(document.getElementById('sec-people').textContent);
      __tap('stock');__run();var n=__tap('people').length;__run();return [note,n,/could not be drawn/.test(document.getElementById('sec-people').textContent)];}finally{console.error=E;}})()`);
    ok(lands[0] && lands[1] >= 1 && !lands[2], "T7: and so is the place a late chart's fault was written on: " + J(lands));
    /* T7: the cap. Sixty younger charts let the place's own go */
    const cap = val(`(function(){render();__run();__tap('price');__run();var had=[...CHART_KEEP.keys()].filter(function(k){return k.indexOf('pricing|')===0;}).length;__tap('stock');__run();var stood=!!PLACE_KEPT.price;
      for(var i=0;i<CHART_KEEP_MAX;i++){var c=document.createElement('canvas');c.id='zt'+i;document.getElementById('sec-book').appendChild(c);freshChart(c,{type:'bar',data:{labels:[i]}});}
      var left=[...CHART_KEEP.keys()].filter(function(k){return k.indexOf('pricing|')===0;}).length,n=__tap('price').length;return {had:had,stood:stood,left:left,built:n};})()`);
    ok(cap.had > 0 && cap.stood && cap.left === 0 && cap.built >= 1, "T7: a place whose charts the cap let go is drawn again: " + J(cap));
  } finally { w.close(); }
}

/* T8: the builders' own code, read whole. A global that something writes after the load and a builder reads must be one a tap can see has moved */
const DERIVED = "worked out again from the book, or the draw's own scratch: it moves only when something in the key has", OPEN = "what the reader opened, already so in the page as it stands", SHELL = "the shell's own, drawn outside the places";
const NAMED = {
    wideOpen: "which folds and long tables he opened from 960px: the kept page holds them open in its own markup, and no figure reads it",
  AREA_SHAPES: DERIVED, CHART_KEEP: DERIVED, CHART_SEATED: DERIVED, DRAW_BLK: DERIVED, LATE: DERIVED, LATE_GEN: DERIVED, LED_FIT: "the Ledger's column widths, measured on its own markup", PLACE_KEPT: DERIVED, PRICE_TIERS: DERIVED,
  RENDER_MEMO: DERIVED, SESSION_MEMO: DERIVED, TASK_MEMO: DERIVED, TOK: DERIVED, WARM_T: DERIVED, _wavgMemo: DERIVED, ledShown: DERIVED, tdRemind: DERIVED, tdRowN: DERIVED,
  ccParetoObj: DERIVED, ccScatterObj: DERIVED, fwdCashObj: DERIVED, fwdStockObj: DERIVED, lgTimeObj: DERIVED, nwPartnerObj: DERIVED, tdCoverObj: DERIVED, tdKindObj: DERIVED,
  chartTried: "the chart library's own state; placeDrawn waits for it", chartWait: "the chart library's own state; placeDrawn waits for it",
  tdOpen: OPEN, mkRepOpen: OPEN,
  CK_CAL_TRIED: "when the load last asked, never drawn; what it brought is in the key", MK_QUOTES_TRIED: "when the load last asked, never drawn; what it brought is in the key",
  BOOK_ASK: SHELL, BOOK_SEEN: SHELL, DESK_BAR: SHELL, DESK_LIVE_H: SHELL, DESK_MENU_H: SHELL, idOpen: SHELL, vaultOpenT: "the tick that looks at the names' thirty minutes, never drawn; what it locks is drawn again", deskNameCheck: SHELL, deskNameRun: SHELL,
  phRemind: "the phone's sheet, which stands outside the places", phSaid: "the phone's sheet, which stands outside the places",
  ORD_PIN: "the spots on Coverage, drawn by pinDraw, which the map asks for on every tap", vaultPlaces: "read by the spots alone; an unlock and a lock both draw again", vaultSlipKey: "read by the spots alone; an unlock and a lock both draw again",
  PB_USERS: "read by the printed board as it is made, never by the page", PB_SITE: "read by the printed board as it is made, never by the page",
  anCorrectionMessage: "said by a correction's own change, which draws again, or by the builder's own read of this device as it draws", nameToId: "what a typed name is looked up in, never drawn",
  newLocs: "set as the vault is read, which draws again; applyCodes, its other writer, is called by nothing",
  queueCleared: "moved with the queue, which is in the key", queueStuck: "moved with the queue, which is in the key",
};
const STORES = { saltWriteKey: "read by the loads and the price sheet's own buttons, never by what is drawn" };
function guard({ ok, file }) {
  const ts = createRequire(import.meta.url)("typescript");
  const html = readFileSync(file || new URL("../master/salt_command.html", import.meta.url), "utf8");
  /* the page's own script, every part of it: from the one its rules open to the last */
  const all = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]), text = all.slice(all.findIndex((t) => t.startsWith("\n/* ==== ENGINE rules:"))).join("\n");
  const sf = ts.createSourceFile("desk.js", text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const isFn = (n) => n && (ts.isArrowFunction(n) || ts.isFunctionExpression(n)), vars = new Set(), body = new Map(), TABLES = ["builders", "phoneBuilders", "PART_DRAW", "PART_LOAD"];
  sf.statements.forEach((s) => {
    if (ts.isFunctionDeclaration(s) && s.name) body.set(s.name.text, s);
    if (ts.isVariableStatement(s)) s.declarationList.declarations.forEach((d) => { if (!ts.isIdentifier(d.name)) return; if (isFn(d.initializer) || TABLES.includes(d.name.text)) body.set(d.name.text, d.initializer); else vars.add(d.name.text); });
  });
  const inner = new Map();   /* names a function declares for itself hide the page's */
  const own = (f) => { if (!inner.has(f)) { const s = new Set(); (function walk(n) { if ((ts.isVariableDeclaration(n) || ts.isParameter(n) || ts.isBindingElement(n)) && ts.isIdentifier(n.name)) s.add(n.name.text); ts.forEachChild(n, walk); })(body.get(f)); inner.set(f, s); } return inner.get(f); };
  const MUT = new Set(["push", "pop", "shift", "unshift", "splice", "sort", "reverse", "set", "delete", "clear", "fill"]);
  const root = (e) => { while (ts.isPropertyAccessExpression(e) || ts.isElementAccessExpression(e)) e = e.expression; return ts.isIdentifier(e) ? e.text : ""; };
  const writers = new Map(), stores = new Map();
  for (const [f, node] of body) (function walk(n) {
    const w = (e) => { const r = root(e); if (vars.has(r) && !own(f).has(r)) { if (!writers.has(r)) writers.set(r, new Set()); writers.get(r).add(f); } };
    if (ts.isBinaryExpression(n) && n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && n.operatorToken.kind <= ts.SyntaxKind.LastAssignment) w(n.left);
    if ((ts.isPrefixUnaryExpression(n) || ts.isPostfixUnaryExpression(n)) && (n.operator === ts.SyntaxKind.PlusPlusToken || n.operator === ts.SyntaxKind.MinusMinusToken)) w(n.operand);
    if (ts.isDeleteExpression(n)) w(n.expression);
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression)) {
      if (MUT.has(n.expression.name.text)) w(n.expression.expression);
      if (n.expression.name.text === "assign" && n.arguments[0]) w(n.arguments[0]);
      if (n.expression.getText(sf) === "localStorage.getItem") { const a = n.arguments[0]; if (!stores.has(f)) stores.set(f, []); stores.get(f).push(ts.isStringLiteral(a) ? a.text : a.getText(sf)); }
    }
    ts.forEachChild(n, walk);
  })(node);
  /* a render() that runs only while a certain place shows leaves every other place as it was: such a writer is no better than one with none */
  const draws = (f) => { let runs = false, whereShown = false; (function walk(n) {
    if (ts.isCallExpression(n) && n.expression.getText(sf) === "render") runs = true;
    const c = ts.isIfStatement(n) ? n.expression : ts.isConditionalExpression(n) ? n.condition : ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken ? n.left : null;
    if (c && /\bcur(?:Addr|Tab)\b/.test(c.getText(sf))) whereShown = true;
    ts.forEachChild(n, walk); })(body.get(f)); return runs && !whereShown; };
  const inKey = new Set(); for (const f of ["drawnKey", "badgeKey"]) (function walk(n) { if (ts.isIdentifier(n)) inKey.add(n.text); ts.forEachChild(n, walk); })(body.get(f));
  /* what a builder reaches by drawing: a name inside a string or a handler written as text is not reached, and a function it only hands on is */
  const seen = new Set(), q = ["builders", "phoneBuilders"], reads = new Map();
  while (q.length) { const f = q.pop(); if (seen.has(f)) continue; seen.add(f);
    (function walk(n) { if (ts.isIdentifier(n) && !own(f).has(n.text)) { const p = n.parent, prop = (ts.isPropertyAccessExpression(p) && p.name === n) || (ts.isPropertyAssignment(p) && p.name === n);
      if (!prop) { if (body.has(n.text)) q.push(n.text); if (writers.has(n.text)) reads.set(n.text, f); } } ts.forEachChild(n, walk); })(body.get(f)); }
  const loose = [...reads.keys()].filter((g) => !inKey.has(g) && !(g in NAMED) && ![...writers.get(g)].every((f) => f === "recomputeNow" || f === "applyOverlay" || draws(f))).sort();
  ok(seen.size > 200 && reads.size > 60 && loose.length === 0, "T8: every global the builders reach is in the key, moved by a walk or an overlay alone, followed by a render(), or named here: " + J(loose.map((g) => [g, reads.get(g), [...writers.get(g)]])));
  const idle = Object.keys(NAMED).filter((g) => !reads.has(g) || inKey.has(g));
  ok(idle.length === 0, "T8: and nothing is named here that the builders no longer reach: " + J(idle));
  const held = /PLACE_STORES=(\[[^\]]*\])/.exec(text), kept = held ? JSON.parse(held[1].replace(/'/g, '"')) : [], plan = (/const PLAN_KEY='([^']+)'/.exec(text) || [])[1];
  const read = [...new Set([...seen].filter((f) => f !== "drawnKey").flatMap((f) => stores.get(f) || []).map((k) => (k === "PLAN_KEY" ? plan : k)))].filter((k) => !(k in STORES));
  ok(kept.length === 3 && read.length > 0 && read.every((k) => kept.includes(k)), "T8: and every thing they read from this device's storage is in the key: " + J([read, kept]));
}
