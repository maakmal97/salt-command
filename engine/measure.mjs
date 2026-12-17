/* engine/measure.mjs: WAVE 1 OF THE DESK'S DATA (his pick of 17 Dec 2026, "All of Wave 1"; the plan "Desk data, Wave 1: the build plan").
   THE MEASURES THE DESK AND SALT ADMIN READ OF THE BOOK, PURE. Each export takes rows and returns figures: no clock, no global, no
   price. Nothing here prices anything (rule 1): it never reads the pricing engine, a tier, a Floor or a quote's rate, and the suite
   proves it (section "17 Dec 2026: Wave 1 W1-A", W0 and L7). tools/engine.mjs inlines this file after the position engine, the import
   line dropped; POSITION_ENGINE is the global of that name there. */
import POSITION_ENGINE from "./position.mjs";

const MEASURE_ENGINE=(function(){
const E=POSITION_ENGINE;
/* the median of a list of numbers, a half kept to one place as vendorDeliveries keeps it; null for none */
function median(xs){
  const a=(xs||[]).filter(n=>Number.isFinite(n)).slice().sort((x,y)=>x-y),h=a.length>>1;
  if(!a.length)return null;
  return a.length%2?a[h]:+((a[h-1]+a[h])/2).toFixed(1);
}
/* ONE TALLY OF LEAD TIMES: `lead` the median over every lot whose lead is known (lotLead), `ahead` the median over the lots
   ORDERED AHEAD only, a lead of one day or more. A lot logged on the day it landed (most of them: SA5-BTR's salt, 34 of 41 on
   17 Dec 2026) says nothing about how long an order takes, so it counts in `lead` and never in `ahead`. */
function leadTally(lots){
  const L=(lots||[]).map(E.lotLead).filter(n=>n!=null),A=L.filter(n=>n>=1);
  return {lead:median(L),n:L.length,ahead:median(A),nAhead:A.length};
}
/* LEAD TIME BY VENDOR AND BOOK (W1-A). `lots` the purchases (every book), `opts.key` the vendor a lot is counted on (the readings pass
   ownerCode, so a resale account's lot sits on its owner), `opts.book` a lot's book (the default book for a row naming none).
   Only live lots that have landed count (lotLead reads poRecvUnits); a cancelled or defaulted one has no lead.
   Answer: {vendors: {<code>: {all, books: {<book>: tally}}}, books: {<book>: tally}}. */
function vendorLead(lots,opts){
  const o=opts||{},keyOf=typeof o.key==='function'?o.key:(p=>p.supplier),bookOf=typeof o.book==='function'?o.book:(p=>p.product||'salt');
  const live=(lots||[]).filter(p=>p&&E.poLive(p)),vendors={},books={},byV={},byB={},byVB={};
  live.forEach(p=>{
    const v=keyOf(p),b=bookOf(p);
    if(typeof v!=='string'||!v||typeof b!=='string'||!b)return;
    (byV[v]=byV[v]||[]).push(p);(byB[b]=byB[b]||[]).push(p);
    const k=v+' '+b;(byVB[k]=byVB[k]||{v,b,lots:[]}).lots.push(p);
  });
  Object.keys(byV).forEach(v=>{vendors[v]={all:leadTally(byV[v]),books:{}};});
  Object.keys(byVB).forEach(k=>{const x=byVB[k];vendors[x.v].books[x.b]=leadTally(x.lots);});
  Object.keys(byB).forEach(b=>{books[b]=leadTally(byB[b]);});
  return {vendors,books};
}
/* THE DEFAULT LEAD for a new lot from `vendor` in `book`, in whole days, from a vendorLead reading: the vendor's ordered-ahead lead in
   that book, else the vendor's over every book, else the book's over every vendor, else one day assumed. Never under one day: a lot
   still to arrive is not expected on the day it is ordered. `from` says which: 'vendor-book', 'vendor', 'book' or 'assumed', and `n`
   how many ordered-ahead lots it rests on. */
function leadDefault(reading,vendor,book){
  const r=reading||{},v=(r.vendors||{})[vendor],pick=t=>t&&t.ahead!=null&&t.nAhead>0?t:null;
  const tries=[[v&&v.books&&v.books[book],'vendor-book'],[v&&v.all,'vendor'],[(r.books||{})[book],'book']];
  for(const [t,from] of tries){const ok=pick(t);if(ok)return {days:Math.max(1,Math.round(ok.ahead)),from,n:ok.nAhead};}
  return {days:1,from:'assumed',n:0};
}
/* TURNED-AWAY DEMAND (W1-B, item 1), derived from the Counter's order book at read time: nothing is typed and no row is written. `rows` are
   the orders the site cuts for it (stmt/orders.js turnedCut, a desk code joined on each), `lost` the book's lostDemand rows, which a walk-up
   or a chat he could not serve still reaches by hand and which count once, as typed. opts: since and until (YYYY-MM-DD, Kuala Lumpur days,
   both kept), shelfOn(day, book) the units on the shelf that day (null when unknown).
   What counts: a Decline; a Cancel of his with nothing handed over that the book did not make; a customer's own Cancel with nothing
   handed over and no replacement (a change of size is not lost demand); a price that lapsed. Never an order with goods handed over,
   even taken back after. Units and RM are the order's own goods, no delivery.
   Answer: {rows: [{id6, code, product, units, rm, at, day, kind, why, pre, short}], preOrders: [{id6, code, product, units, at, waitedDays}],
   byBook: {<book>: {orders, units, rm, byWhy: {<why>: orders}}}, pre: {orders, units, waiting, waitingUnits}}, rows newest first. */
const KL_MS=8*3600000;
const klDayOf=at=>{const t=Date.parse(String(at||''));return Number.isFinite(t)?new Date(t+KL_MS).toISOString().slice(0,10):'';};
const WHYS=['place','price','stock','own','none'];
function turnKind(r){
  const t=r.turn;
  if(!t||(+r.moved||0)>0.0004||r.once)return null;
  if(r.status==='declined')return 'declined';
  if(r.status!=='cancelled'||t.book)return null;
  if(t.lapse)return 'lapsed';
  if(t.by==='customer')return r.replacement?null:'cancelledByThem';
  return 'cancelledByUs';
}
function turnedAway(rows,lost,opts){
  const o=opts||{},since=o.since||'',until=o.until||'9999-12-31',shelfOn=typeof o.shelfOn==='function'?o.shelfOn:()=>null;
  const inside=d=>!!d&&d>=since&&d<=until,out=[],pres=[],byBook={},pre={orders:0,units:0,waiting:0,waitingUnits:0};
  (rows||[]).forEach(r=>{
    if(!r||typeof r!=='object')return;
    const id6=String(r.id||'').slice(-6),units=+(+r.qty||0).toFixed(3),book=String(r.product||'');
    if(r.pre===true&&inside(klDayOf(r.at))){
      const waited=r.movedOn?Math.round((Date.parse(String(r.movedOn).slice(0,10))-Date.parse(klDayOf(r.at)))/86400000):null;
      const turned=!!turnKind(r);
      pres.push({id6,code:r.code||null,product:book,units,at:String(r.at||''),waitedDays:Number.isFinite(waited)?waited:null});
      pre.orders++;pre.units=+(pre.units+units).toFixed(3);
      if(!r.movedOn&&!turned&&r.status!=='declined'&&r.status!=='cancelled'&&r.status!=='done'){pre.waiting++;pre.waitingUnits=+(pre.waitingUnits+units).toFixed(3);}
    }
    const kind=turnKind(r);if(!kind)return;
    const day=klDayOf(r.turn.at);if(!inside(day))return;
    const shelf=shelfOn(day,book);
    out.push({id6,code:r.code||null,product:book,units,rm:+(+r.total||0).toFixed(2),at:String(r.turn.at),day,kind,
      why:WHYS.includes(r.turn.why)?r.turn.why:'none',pre:r.pre===true,short:Number.isFinite(shelf)?shelf<units:false});
  });
  (lost||[]).forEach(l=>{
    if(!l||!inside(String(l.date||'')))return;
    const units=+(+(l.kg!=null?l.kg:l.qty)||0).toFixed(3),book=String(l.product||'salt'),shelf=shelfOn(l.date,book);
    out.push({id6:'',code:l.party||null,product:book,units,rm:null,at:String(l.date),day:String(l.date),kind:'typed',why:'own',pre:false,
      short:Number.isFinite(shelf)?shelf<units:false});
  });
  out.sort((a,b)=>a.at<b.at?1:a.at>b.at?-1:0);
  out.forEach(x=>{
    const t=byBook[x.product]=byBook[x.product]||{orders:0,units:0,rm:0,byWhy:{}};
    t.orders++;t.units=+(t.units+x.units).toFixed(3);t.rm=+(t.rm+(+x.rm||0)).toFixed(2);t.byWhy[x.why]=(t.byWhy[x.why]||0)+1;
  });
  pres.sort((a,b)=>a.at<b.at?1:a.at>b.at?-1:0);
  return {rows:out,preOrders:pres,byBook,pre};
}
/* W1-C, ITEM 4: ONE WEEKLY SCORECARD ACROSS THE BOOKS (his pick of 17 Dec 2026). A week is Monday to Sunday by the Kuala Lumpur day the
   book writes; the current week is shown part-way and says so (`partial`, `days`). Each line is defined once, here:
   units     handed over in the week (deliveredOn, else the order's day), not cancelled, rewards and goodwill apart;
   revenue   the goods RM (txGoods) of orders dated in the week, not cancelled, no reward, no goodwill;
   margin    revenue less each order's stamped cost, an order with no cost left out and counted (`noCost`);
   cashIn    every Payment step by its own day, the rest of an order's cash on paidOn (else its day, counted `undatedPays`); a refund paid in
             the week comes off All (a refund names no book);
   cover     the stock cover the Desk measured today, for the current week only; a past week was not kept (null);
   turned    W1-B's turned-away rows, by the day each was turned away;
   fresh     owner codes whose first order ever, on any book, falls in the week (each book counts the codes that bought from it then);
   lapsed    owner codes with two or more orders whose last reached 45 days old inside the week (a book reads its own orders).
   Units are never summed across books: All sums RM and counts and leaves units and cover null. The margin is the stamped cost only:
   no COGS, no Floor (rule 1). */
const LAPSE_DAYS=45;
const dayMs=d=>Date.parse(String(d||'')+'T00:00:00Z');
const isDay=d=>/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(String(d||''))&&Number.isFinite(dayMs(d));
const addDays=(d,n)=>new Date(dayMs(d)+n*86400000).toISOString().slice(0,10);
/* the Monday of a day (YYYY-MM-DD), or of a moment's Kuala Lumpur day */
function weekOf(day){
  const d=isDay(day)?String(day):klDayOf(day);
  if(!d)return '';
  const wd=(new Date(dayMs(d)).getUTCDay()+6)%7;   /* Monday 0 */
  return addDays(d,-wd);
}
const r2=n=>+(+n||0).toFixed(2),r3=n=>+(+n||0).toFixed(3);
const isGift=s=>!!(s.goodwill||s.rewardOf||s.loyal);
function blank(week,partial){return {week,partial,units:0,revenue:0,margin:0,noCost:0,cashIn:0,undatedPays:0,cover:null,turned:{orders:0,units:0},fresh:0,lapsed:0,freshCodes:[],lapsedCodes:[]};}
function weekScore(book,extras,today,opts){
  const b=book||{},x=extras||{},o=opts||{},n=Math.max(1,Math.min(26,+o.weeks||8));
  const sales=(b.sales||[]).filter(s=>s&&typeof s==='object');
  const books=Array.isArray(b.PROD_ORDER)&&b.PROD_ORDER.length?b.PROD_ORDER.slice():['salt'];
  const now=weekOf(today),weeks=[];
  for(let i=0;i<n;i++)weeks.push(addDays(now,-7*i));
  const oldest=weeks[weeks.length-1],partDays=Math.round((dayMs(today)-dayMs(now))/86400000)+1;
  const rows={},all={};
  books.forEach(p=>{rows[p]={};weeks.forEach(w=>{rows[p][w]=blank(w,w===now);});});
  weeks.forEach(w=>{all[w]=blank(w,w===now);all[w].units=null;all[w].turned.units=null;});
  const at=(p,day)=>{const w=weekOf(day);return w&&w>=oldest&&day<=today&&rows[p]&&rows[p][w]?rows[p][w]:null;};
  const atAll=day=>{const w=weekOf(day);return w&&w>=oldest&&day<=today?all[w]||null:null;};
  const prod=s=>s.product||'salt';
  sales.forEach(s=>{
    const p=prod(s);
    if(!s.cancelled&&!isGift(s)){
      const hand=s.deliveredOn||s.date,c=at(p,hand),mv=+s.deliveredQty||0;
      if(c&&mv>0)c.units=r3(c.units+mv);
      const r=at(p,s.date),a=atAll(s.date),g=E.txGoods(s),cost=s.cost;
      [r,a].forEach(t=>{if(!t)return;t.revenue=r2(t.revenue+g);
        if(typeof cost==='number'&&Number.isFinite(cost))t.margin=r2(t.margin+g-cost);else t.noCost++;});
    }
    /* cash: each Payment step on its own day, the rest of the order's cash on its paid day */
    /* a step a Correction later took back, or a legacy reward's settlement, is no cash in: the dated steps are held to what the row holds now
       (its cash and any refund paid back on it), the earliest first, and an undated step falls on the order's day and is counted */
    const back=(b.customerRefunds||[]).filter(f=>f&&f.rid&&f.rid===s.rid&&f.paidOn).reduce((n,f)=>n+(+f.amount||0),0);
    let room=r2((+s.cash||0)+back),stepped=0;
    const steps=(s.amend||[]).filter(a=>a&&!a.undone&&a.kind!=='Rewarded'&&+a.cash>0.0001).slice().sort((x,y)=>String(x.date||'')<String(y.date||'')?-1:String(x.date||'')>String(y.date||'')?1:0);
    steps.forEach(a=>{const c=r2(Math.min(+a.cash,room));if(c<=0.004)return;room=r2(room-c);stepped+=c;const dated=isDay(a.date),d=dated?a.date:s.date;
      [at(p,d),atAll(d)].forEach(t=>{if(!t)return;t.cashIn=r2(t.cashIn+c);if(!dated)t.undatedPays++;});});
    const rest=r2((+s.cash||0)-stepped);
    if(rest>0.004){const d=s.paidOn||s.date;[at(p,d),atAll(d)].forEach(t=>{if(!t)return;t.cashIn=r2(t.cashIn+rest);if(!s.paidOn)t.undatedPays++;});}
  });
  (b.customerRefunds||[]).forEach(f=>{if(!f||!f.paidOn)return;const t=atAll(f.paidOn);if(t)t.cashIn=r2(t.cashIn-(+f.amount||0));});
  /* turned away, by the day it was turned away */
  (Array.isArray(x.turned)?x.turned:[]).forEach(r=>{if(!r||!r.day)return;
    const c=at(r.product,r.day),a=atAll(r.day);if(c){c.turned.orders++;c.turned.units=r3(c.turned.units+(+r.units||0));}if(a)a.turned.orders++;});
  /* cover: today's, for the current week */
  const cov=x.cover&&typeof x.cover==='object'?x.cover:{};
  books.forEach(p=>{const v=cov[p];if(Number.isFinite(v))rows[p][now].cover=v;});
  /* new and lapsed, by owner code */
  const live=sales.filter(s=>!s.cancelled&&isDay(s.date)&&typeof s.customer==='string');
  const codeOf=s=>E.ownerCode(s.customer),first={};
  live.slice().sort((a,c)=>a.date<c.date?-1:a.date>c.date?1:0).forEach(s=>{const k=codeOf(s);if(!(k in first))first[k]=s.date;});
  const pushCode=(t,list,k)=>{if(t[list].indexOf(k)<0)t[list].push(k);};
  live.forEach(s=>{const k=codeOf(s);if(first[k]!==s.date)return;const w=weekOf(s.date),c=at(prod(s),s.date),a=atAll(s.date);
    if(c)pushCode(c,'freshCodes',k);if(a&&w)pushCode(a,'freshCodes',k);});
  const lapse=(list,target)=>{const by={};list.forEach(s=>{const k=codeOf(s);(by[k]=by[k]||[]).push(s.date);});
    Object.keys(by).forEach(k=>{const ds=by[k];if(ds.length<2)return;const last=ds.slice().sort().pop(),d=addDays(last,LAPSE_DAYS),t=target(d);if(t)pushCode(t,'lapsedCodes',k);});};
  books.forEach(p=>lapse(live.filter(s=>prod(s)===p),d=>at(p,d)));
  lapse(live,atAll);
  const fin=t=>{t.freshCodes.sort();t.lapsedCodes.sort();t.fresh=t.freshCodes.length;t.lapsed=t.lapsedCodes.length;return t;};
  const out={today,weeks,days:partDays,books:{},all:weeks.map(w=>fin(all[w]))};
  books.forEach(p=>{out.books[p]=weeks.map(w=>fin(rows[p][w]));});
  /* against his target: weekly gross margin, RM (his default Q2); a target of 0 or none divides nothing */
  const tg=x.targets&&typeof x.targets==='object'?x.targets:{},against={};
  const one=(list,t)=>{const m=t&&Number.isFinite(+t.marginRM)&&+t.marginRM>0?+t.marginRM:null;
    return m==null?null:{marginRM:m,pct:Math.round(list[0].margin/m*100),lastPct:list[1]?Math.round(list[1].margin/m*100):null};};
  books.forEach(p=>{against[p]=one(out.books[p],tg.books&&tg.books[p]);});
  against.all=one(out.all,tg.all);
  out.against=against;
  /* week on week: whole weeks only, the last one against the one before */
  const wow=list=>list.length>2&&list[2].margin?Math.round((list[1].margin-list[2].margin)/Math.abs(list[2].margin)*100):null;
  out.wow={all:wow(out.all)};books.forEach(p=>{out.wow[p]=wow(out.books[p]);});
  return out;
}

/* W1-D, ITEM 5: EACH WEEK'S FORECAST KEPT, AND LATER SCORED (his pick of 17 Dec 2026). The day's export keeps, on the first run of each Kuala
   Lumpur week, what the Desk itself forecast for each book (ledger/forecast-log.json: {week, on, books: {<book>: {d7, use7, ...}}}); this scores
   it against the units then ordered. The forecast (restockPlan) is of ORDERED units by the order's day (the master's obsDemandRows: not
   cancelled, no rebate, a quantity and a total), over the seven days after the day it was measured, so the actual is read the same way over
   the same days, (on, on + 7], never the handover. A week is scored once its seventh day has passed. A week the log does not hold is REBUILT
   (backcast: restockPlan as of that Monday over the orders dated before it, base and trend only, no rhythm and no names due) and marked so; a
   kept week always replaces a rebuilt one. err is forecast less actual (over is +); pct is err over actual, null when nothing was ordered. */
const FORECAST_WEEKS=8;
const demandRow=(s,p)=>!!s&&typeof s==='object'&&(s.product||'salt')===p&&!s.cancelled&&!s.rebate&&isDay(s.date)&&+s.qty>0.0001&&+s.total>0.0001;
function forecastActual(sales,p,on,days){
  const end=addDays(on,days||7);let u=0;
  (sales||[]).forEach(s=>{if(demandRow(s,p)&&s.date>on&&s.date<=end)u+=+s.qty;});
  return r3(u);
}
/* the forecast as of each Monday, rebuilt from the orders dated before it: {<monday>: {<book>: {d7, use7, base} | null}} */
function backcast(sales,mondays,books){
  const out={};
  (mondays||[]).forEach(m=>{if(!isDay(m))return;out[m]={};
    (books||['salt']).forEach(p=>{
      const rows=(sales||[]).filter(s=>demandRow(s,p)&&s.date<m).map(s=>({date:s.date,qty:+s.qty}));
      const r=rows.length?E.restockPlan({rows,today:m,free:0}):null;
      out[m][p]=r&&!r.empty?{d7:r.forecast.d7.run,use7:r.forecast.d7.use,base:r.base}:null;});});
  return out;
}
/* the score: {books: {<book>: {rows: [{week, on, kind, forecast, actual, err, pct}] newest first, n, scored (the weeks with a percentage, which mape
   and bias average), mape, bias, last}}} */
function forecastScore(log,sales,today,opts){
  const o=opts||{},n=Math.max(1,Math.min(26,+o.weeks||FORECAST_WEEKS)),books=Array.isArray(o.books)&&o.books.length?o.books:['salt'];
  const entries=(Array.isArray(log)?log:[]).filter(e=>e&&isDay(e.week)&&isDay(e.on)&&e.books&&typeof e.books==='object');
  const now=weekOf(today),mondays=[];
  for(let i=1;i<=n+1;i++){const m=addDays(now,-7*i);mondays.push(m);}
  const done=on=>addDays(on,7)<today;
  const want=mondays.filter(m=>done(m)&&!entries.some(e=>e.week===m)).slice(0,n);
  const rebuilt=backcast(sales,want,books),out={books:{}};
  books.forEach(p=>{
    const rows=[];
    mondays.forEach(m=>{
      if(rows.length>=n)return;
      const e=entries.find(x=>x.week===m),k=e&&e.books[p]&&Number.isFinite(+e.books[p].use7)?e.books[p]:null;
      let row=null;
      if(k&&done(e.on))row={week:m,on:e.on,kind:'kept',forecast:r3(+k.use7)};
      else if(!e&&rebuilt[m]&&rebuilt[m][p])row={week:m,on:m,kind:'rebuilt',forecast:r3(rebuilt[m][p].use7)};
      if(!row)return;
      row.actual=forecastActual(sales,p,row.on,7);row.err=r3(row.forecast-row.actual);
      row.pct=row.actual>0?Math.round(row.err/row.actual*100):null;
      rows.push(row);});
    const pc=rows.map(r=>r.pct).filter(v=>v!=null);
    out.books[p]={rows,n:rows.length,scored:pc.length,last:rows[0]||null,
      mape:pc.length?Math.round(pc.reduce((a,v)=>a+Math.abs(v),0)/pc.length):null,
      bias:pc.length?Math.round(pc.reduce((a,v)=>a+v,0)/pc.length):null};});
  return out;
}

return {median,leadTally,vendorLead,leadDefault,turnedAway,weekOf,weekScore,LAPSE_DAYS,FORECAST_WEEKS,forecastActual,backcast,forecastScore};
})();

export default MEASURE_ENGINE;
