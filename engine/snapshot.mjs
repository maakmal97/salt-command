/* engine/snapshot.mjs: THE COST GLUE THE PRICING SNAPSHOT NEEDS, PURE.
   These readers take everything explicitly, so the Worker can build PRICING without the master's globals, and the master's functions
   of the same names are one-line delegations (tools/engine.mjs inlines this file after the pricing engine, the import lines dropped;
   the engines are the globals of the same names there).

   C is the context every reader takes: { B, R, today, W, over, memo }, all of it data: no reader calls a function its caller hands in
   (a crate cannot call back into its host).
     B  the book: sales, purchases, opening (by book), statedStockBy, statedStock, loanUnits (salt's loans net, a number: only salt reads it),
        supplierReceivable, counts, selfUseLog, quotes, priceSet, costRule, defaultProd
     R  the rules: COST_BASIS, SHRINK_ATTRIB, PRICE_LOCK, PRICE_ENGINE, LADDER_BY, TIER_RULE (all in engine/rules.mjs),
        and LADDER, PRICE and PRICE_LOCK_ON, all in engine/rules.mjs
     today  a Date, the page-load clock in the desk
     W  what the walk of the book in view gave: buyUnits, selfUse, wavgBuy, stockCost. In the desk these are its globals, read as they
        stand (recompute() has run for that book); here figures() walks the book itself
     over  { cost, shrink }, the desk's pxOver; null reads as no override
     memo  the render's cache, an object keyed by text that the readers fill and read (viaMemo), or nothing: every figure made fresh
   No module-level state and no cache of its own: the master keeps stockCostFor's, and the render's memo is the object it hands in.

   ORDERING, reproduced: the desk's recompute() walks a book with wavgBuyPrev = the wavgBuy of the book walked BEFORE it. That value
   only prices goodwillRM, which nothing here reads, so figures() walks with 0 and every figure is the same (the section proves it). */
import POSITION_ENGINE from "./position.mjs";
import PRICING_ENGINE from "./pricing.mjs";
import { twin } from "./wasm.mjs";

const SNAPSHOT_ENGINE=(function(){
const pSales=(B,p)=>B.sales.filter(r=>((r&&r.product)||B.defaultProd)===p);
const pPurch=(B,p)=>B.purchases.filter(r=>((r&&r.product)||B.defaultProd)===p);
const openingFor=(B,p)=>B.opening[p]||{qty:0,costPerKg:null,stated:null,uncounted:true};
const dAge=(C,d)=>POSITION_ENGINE.dayAge(C.today,d);
const byDate=(a,b)=>{const x=a.receivedOn||a.date,y=b.receivedOn||b.date;if(!x||!y)return (!x&&!y)?0:(!x?1:-1);return x<y?-1:x>y?1:0;};

function countedFor(B,k){
  if(B.statedStockBy[k]!=null)return B.statedStockBy[k];
  const o=openingFor(B,k);
  if(o&&o.stated!=null)return o.stated;
  return k===B.defaultProd?B.statedStock:null;
}
function posInputs(C,P){
  const B=C.B,_isSalt=(P===B.defaultProd);
  return {sales:pSales(B,P), purchases:pPurch(B,P), opening:openingFor(B,P), isSalt:_isSalt,
    loanUnits:_isSalt?B.loanUnits:0, counted:countedFor(B,P), today:C.today,
    supplierReceivable:(_isSalt&&B.supplierReceivable!=null)?B.supplierReceivable:null,
    refunds:B.refunds||[],   /* money received by book is cash less the refunds on the row (bookCash) */
    wavgBuyPrev:C.W.wavgBuy};
}
function stockCost(C,p){return POSITION_ENGINE.walk(posInputs(C,p)).stockCost;}

/* the sizes: the walk grid, the printed rungs, a book's own ladder and its stated prices */
function hiddenFor(C,P){
  const e=C.B.priceSet?C.B.priceSet[P]:null;
  return (e&&Array.isArray(e.hide))?e.hide.map(Number):[];
}
function setPricesFor(C,P){
  const e=C.B.priceSet?C.B.priceSet[P]:null;
  return (e&&e.prices)?e.prices:{};
}
function sizesFor(C,P){
  const S=C.R.PRICE_ENGINE.sizesBy||{};
  const all=(S[P]||S[C.B.defaultProd]||C.R.PRICE_ENGINE.sizes).slice();
  const hid=hiddenFor(C,P);
  const out=all.filter(q=>!hid.some(h=>Math.abs(h-q)<0.009));
  return out.length?out:all;                 // hiding every size would leave no board at all
}
function shownSizes(C,P){
  const B=(C.R.PRICE_ENGINE.boardBy||{})[P], all=sizesFor(C,P);
  if(!Array.isArray(B)||!B.length)return all;
  const out=all.filter(q=>B.some(b=>Math.abs(b-q)<0.009));
  return out.length?out:all;
}
function shSizes(C,P){
  const all=(C.R.PRICE_ENGINE.sizesBy&&C.R.PRICE_ENGINE.sizesBy[P])||C.R.PRICE_ENGINE.sizes;
  const B=(C.R.PRICE_ENGINE.boardBy||{})[P];
  return (Array.isArray(B)&&B.length)?all.filter(q=>B.some(b=>Math.abs(b-q)<0.009)):all;
}
function ladderFor(C,P){const o=C.R.LADDER_BY[P];return o?{...C.R.LADDER,...o}:C.R.LADDER;}

/* the lots */
function latestLot(C,p){
  /* a lot he was given (a quote of nought) is no purchase and is passed over, as latestCogs passes it */
  const ls=pPurch(C.B,p).filter(x=>POSITION_ENGINE.poLive(x)&&x.qty>0&&x.total>0&&POSITION_ENGINE.poRecvUnits(x)>0).sort(byDate);
  const L=ls[ls.length-1];
  return L?{qty:L.qty,total:L.total,rate:+(L.total/L.qty).toFixed(4),date:L.receivedOn||L.date,sup:L.supplier}:null;
}
function meanLotQty(C,p){
  const ls=pPurch(C.B,p).filter(x=>POSITION_ENGINE.poLive(x)&&x.qty>0);
  if(!ls.length)return null;
  return ls.reduce((a,x)=>a+x.qty,0)/ls.length;
}
function windowLots(C,p){
  return pPurch(C.B,p).filter(x=>POSITION_ENGINE.poLive(x)&&x.qty>0&&x.total>0&&(x.receivedOn||x.date)&&POSITION_ENGINE.poRecvUnits(x)>0).sort(byDate).slice(-3);
}
function priceLockState(C,p){
  const L=C.R.PRICE_LOCK[p], cur=latestLot(C,p);
  if(!L)return {state:'none',lock:null,cur:cur};
  if(!cur)return {state:'locked',lock:L,cur:null,days:dAge(C,L.lockedOn)};
  const same=(cur.date===L.lot.date&&Math.abs(cur.rate-L.lot.rate)<0.005&&Math.abs(cur.qty-L.lot.qty)<0.005);
  return {state:same?'locked':'stale',lock:L,cur:cur,days:dAge(C,L.lockedOn),sinceLot:dAge(C,L.lot.date)};
}
/* a reward unit (rewardOf) rides its order's drop, so it is not a delivery: it is out of the share and the mean size */
function delShare(C,p){
  const rows=pSales(C.B,p).filter(s=>!s.cancelled&&!s.rewardOf&&POSITION_ENGINE.txPhys(s)>0.009);
  const said=rows.filter(s=>s.handover==='delivered'||s.handover==='collected');
  const del=said.filter(s=>s.handover==='delivered');
  return said.length
    ? {v:del.length/said.length,delivered:del.length,said:said.length,of:rows.length,measured:true}
    : {v:C.R.COST_BASIS.deliveredShare.v,delivered:0,said:0,of:rows.length,measured:false};
}
function avgDelivery(C,p){
  const rows=pSales(C.B,p).filter(s=>!s.cancelled&&!s.rewardOf&&POSITION_ENGINE.txPhys(s)>0.009);
  const unitsSum=rows.reduce((a,s)=>a+POSITION_ENGINE.txPhys(s),0);
  return rows.length?{n:rows.length,kg:+unitsSum.toFixed(2),mean:+(unitsSum/rows.length).toFixed(4)}:{n:0,kg:0,mean:null};
}

/* the rates the cost stack reads */
function replRate(C,p){
  const ps=windowLots(C,p);
  const k=ps.reduce((a,x)=>a+x.qty,0);
  if(k>0)return +(ps.reduce((a,x)=>a+x.total,0)/k).toFixed(2);
  const L=latestLot(C,p);
  return L?+L.rate.toFixed(2):null;
}
function replCost(C,p){
  if(((C.B.costRule||{})[p]||{}).kind==='latestCogs'){const lc=POSITION_ENGINE.latestCogs(pPurch(C.B,p));if(lc)return +lc.rate.toFixed(2);}
  const r=replRate(C,p);
  if(r!=null)return +r.toFixed(2);
  const c=C.W.stockCost;return +((c!=null?c:C.W.wavgBuy)).toFixed(2);
}
function quoteRate(C,p){
  const q=C.B.quotes[p]||null;
  if(!q||!q.tiers||!q.tiers.length)return replCost(C,p);
  return Math.max.apply(null,q.tiers.map(t=>t.total/t.qty));
}
function freightRate(C,p){
  let ps=windowLots(C,p).filter(x=>x.freight!=null);
  if(!ps.length)ps=pPurch(C.B,p).filter(x=>POSITION_ENGINE.poLive(x)&&x.qty>0&&x.freight!=null);
  const k=ps.reduce((a,x)=>a+x.qty,0);
  return k>0?+(ps.reduce((a,x)=>a+(+x.freight||0),0)/k).toFixed(4):0;
}
function leakCharge(C,p){
  const cmp=(a,b)=>{const x=a.date,y=b.date;if(!x||!y)return (!x&&!y)?0:(!x?1:-1);return x<y?-1:x>y?1:0;};
  const cs=C.B.counts.filter(c=>(c.product||'salt')===p&&c.date&&c.drift!=null).sort(cmp);
  const last=cs.slice(-3); if(!last.length)return null;
  const all=C.B.counts.filter(c=>(c.product||'salt')===p&&c.date).sort(cmp);
  const i=all.findIndex(c=>c.date===last[0].date);
  const start=i>0?all[i-1].date:null, end=last[last.length-1].date;
  const leak=Math.max(0,-last.reduce((a,c)=>a+(+c.drift||0),0));
  const inWin=d=>!!d&&(start==null||d>start)&&d<=end;
  const sold=pSales(C.B,p).filter(s=>!s.cancelled).reduce((a,s)=>{
    let got=0,tr=0;
    (s.amend||[]).forEach(st=>{const k=+st.kg||0;if(st.kind!=='Fulfilment'||st.undone||!(k>0))return;tr+=k;if(inWin(st.date||s.date))got+=k;});
    const rest=(+s.deliveredQty||0)-tr;
    if(rest>0&&inWin(s.deliveredOn||s.date))got+=rest;
    return a+got;},0);
  if(!(sold>0))return null;
  return {ratio:+(leak/sold).toFixed(4),leak:+leak.toFixed(2),sold:+sold.toFixed(2),cycles:last.length,from:start,to:end};
}
function sampleUnits(C,p){return C.B.selfUseLog.filter(r=>(r.product||C.B.defaultProd)===p&&r.why==='sample').reduce((a,r)=>a+(+r.kg||0),0);}
function shrinkRate(C,p){const h=C.W.buyUnits+openingFor(C.B,p).qty;
  return h>0?Math.max(0,C.W.selfUse-sampleUnits(C,p))/h:0;}

/* HIS DECISION: THE NON-REVENUE SHARE A BOOK'S FLOOR CARRIES (RULES.nrsFloor names the book and which of his three
   categories count). Units that left and earned nothing: the count shortfall (the walk's selfUse, the promotion's sample inside it),
   gifts and rewards with reward cover, and written off. Over the units handed over and paid for; a unit settled in kind is paid for. Null where nothing reads: no rule, nothing lost, or nothing paid for.
   HIS ANSWER H: IT IS RE-MEASURED ONLY WHEN HE STATES THE SHELF OR THE COST, never by trading, so the Floor and a salt
   discount, which is a place between the Median and that Floor, stand still between those days. The anchor (`nrsAnchor`) is the
   latest day, today at the latest, of a count, a recorded loss or a landed lot, read off the book; a count still queued on the
   page (the overlay's statedStockBy, which moves the page's shortfall) is a count of today, so the page previews what the fold
   will make. Each row is read as it stood when that day began (`heldBefore`): what it handed over on or after the day is left
   out, what it took back or had undone on or after it is still in, and a write-off dated on or after it (writeOffDay) is still a
   sale. The shortfall is the walk's as it stands: the roll holds it still between counts, and a recorded loss, which moves it, is
   an anchor itself. Still live, said: a loan in kind (the walk's soldUnits carries it undated), reward cover put on an older
   row, a row, a count or a loss dated before the anchor and entered or corrected after it, a lot's units restated under what
   landed, and a loan settled with units left. A book with no count, loss or lot reads live, as it did.
   A WRITE-OFF WITH NO STAMP is dated here by the step that set the flag (writeOffDay asked `exact`, Fable's two reviews of H), not
   by the newest Correction the loyalty walk reads: no road stamps a sale's defaultedOn, and by the newest a later note on a
   written-off row would take the write-off out of the share until the next measure and bring it back, a Floor that bounces.
   Also said: a trail stating more units than the row holds, with a step on or after the day, under-reads that row (one such row
   on the book, cancelled and holding none), and a queued count typed for an earlier day previews as today's. */
function nrsAnchor(C,p){
  const dp=C.B.defaultProd||'salt', now=C.today?todayISO(C):null;
  const mine=r=>r&&(r.product||dp)===p&&r.date&&(!now||String(r.date)<=now);
  const last=rows=>(rows||[]).filter(mine).map(r=>String(r.date)).sort().pop()||null;
  const lc=C.B.purchases?POSITION_ENGINE.latestCogs(pPurch(C.B,p),now):null;
  const queued=now&&C.B.statedStockBy&&C.B.statedStockBy[p]!=null?now:null;
  return [['count',queued||last(C.B.counts)],['loss',last(C.B.selfUseLog)],['lot',lc&&lc.date?String(lc.date):null]]
    .reduce((a,x)=>x[1]&&(!a||x[1]>a.at)?{at:x[1],by:x[0]}:a,null);
}
/* the units a row had handed over when day `at` began: what it holds now, less every standing move dated on or after that day (a
   Correction that took units back among them, which adds them again), plus a move made before it and undone on or after it. With
   nothing on or after the day it is txPhys to the unit, whatever the trail says. */
function heldBefore(s,at){
  const phys=POSITION_ENGINE.txPhys(s);if(!at)return phys;
  const moves=(s.amend||[]).filter(a=>a&&a.date&&((a.kind==='Fulfilment'&&+a.kg>0.0001)||(a.kind==='Correction'&&Math.abs(+a.kg||0)>0.0001)));
  const stand=moves.filter(a=>!a.undone), rest=phys-stand.reduce((t,a)=>t+ +a.kg,0);
  const since=stand.reduce((t,a)=>t+(String(a.date)>=at?+a.kg:0),0)+(rest>0.0001&&String(s.deliveredOn||s.date||'')>=at?rest:0);
  const undone=moves.reduce((t,a)=>t+(typeof a.undone==='string'&&a.undone>=at&&String(a.date)<at?+a.kg:0),0);
  return Math.max(0,phys-since+undone);
}
function nrsShare(C,p){
  const K=((C.R.RULES||{}).nrsFloor||{})[p];if(!K)return null;
  const A=nrsAnchor(C,p), at=A?A.at:null, lock=(C.R.RULES||{}).lockDays;
  let gifts=0,off=0,later=0;
  pSales(C.B,p).forEach(s=>{
    const q=heldBefore(s,at);
    later+=POSITION_ENGINE.txPhys(s)-q;           /* off the walk's soldUnits, which counts a cancelled row's units too */
    if(s.cancelled)return;
    if(s.goodwill){gifts+=q;return;}
    if(s.defaulted&&!(at&&POSITION_ENGINE.writeOffDay(s,lock,true)>=at)){off+=q;return;}
    gifts+=Math.min(q,Math.max(0,+s.coverUnits||0));
  });
  const short=Math.max(0,+C.W.selfUse||0), paid=(+C.W.soldUnits||0)-later-gifts-off;
  const lost=(K.shortfall?short:0)+(K.gifts?gifts:0)+(K.writtenOff?off:0);
  if(!(paid>0)||!(lost>0))return null;
  return Object.assign({share:+(lost/paid).toFixed(6),shortfall:+short.toFixed(2),gifts:+gifts.toFixed(2),writtenOff:+off.toFixed(2),paid:+paid.toFixed(2)},A||{});
}
/* THE PROFIT ENGINE'S FLOOR (PROFIT_RULE in engine/rules.mjs): what the book's demand cost holds. */
function demandRule(C){return ((C.R.PROFIT_RULE||{}).demand)||null;}
/* the shrink a book's Floor carries: a share he states (`fixed`), else the measured share (nrsShare) where the rule names the book as measured, or
   where there is no PROFIT_RULE at all; null for a book carrying none */
function floorShrink(C,p){
  const D=demandRule(C);if(!D)return nrsShare(C,p);
  const S=(D.shrink||{})[p];if(!S)return null;
  if(+S.fixed>0&&isFinite(+S.fixed))return {share:+(+S.fixed).toFixed(6),fixed:true};
  return S.measured?nrsShare(C,p):null;
}
/* MONEY ON CREDIT: the days from a row's first handover to the day it was paid in full, weighted by its goods, over the
   rows paid in full on a stated day or by the trail before the day the shrink is measured at (nrsAnchor; today where there is none), so it stands
   still between those days as the shrink does. Not counted: a row still unpaid, a gift, a reward, a write-off (the shrink's), a cancelled row, a
   row with an undated handover, and one paid on a day only assumed. Paid ahead reads nought. The share of the price is PRICE_ENGINE.moneyRate
   times the days over 365. Null with nothing to read or the rule off. */
function creditShare(C,p){
  const D=demandRule(C);if(!D||!D.credit||!C.today)return null;
  const rate=+((C.R.PRICE_ENGINE||{}).moneyRate)||0;if(!(rate>0))return null;
  const A=nrsAnchor(C,p),by=A?A.at:todayISO(C);
  const dn=d=>Math.round(dayAt(String(d).slice(0,10)).getTime()/864e5);
  let w=0,wd=0,n=0;
  pSales(C.B,p).forEach(s0=>{
    if(!s0||s0.cancelled||s0.goodwill||s0.rewardOf||s0.defaulted)return;
    const s=asAt(s0,by),t=POSITION_ENGINE.txDates(s);if(!t.fullPaid||!t.pOn||(t.pSrc!=='stated'&&t.pSrc!=='trail'))return;
    if(String(t.pOn)>=by)return;
    const held=POSITION_ENGINE.txHandSteps(s);if(!held.length||held.some(x=>!x.dated||!x.d||String(x.d)>=by))return;
    const g=POSITION_ENGINE.txGoods(s);if(!(g>0))return;
    w+=g;wd+=g*Math.max(0,dn(t.pOn)-dn(held[0].d));n++;
  });
  if(!(w>0))return null;
  const days=wd/w;
  return {share:+(rate*days/365).toFixed(6),days:+days.toFixed(2),rows:n,rate:rate,by:by};
}
/* a row as it stood when day `by` began, for the credit: every trail step dated on or after it taken out, with the
   cash and the units it moved, so a later payment or handover waits for the next measure as the shrink's rows do. Said: a step undone later,
   and a stated paidOn or deliveredOn on or after the day (the row is then left out until the next measure). */
function asAt(s,by){
  const am=s.amend||[],later=am.filter(a=>a&&a.date&&String(a.date)>=by&&!a.undone);if(!later.length)return s;
  const cash=later.reduce((t,a)=>t+(+a.cash||0),0),kg=later.filter(a=>a.kind==='Fulfilment'||a.kind==='Correction').reduce((t,a)=>t+(+a.kg||0),0);
  return Object.assign({},s,{amend:am.filter(a=>later.indexOf(a)<0),cash:+((+s.cash||0)-cash).toFixed(2),deliveredQty:+((+s.deliveredQty||0)-kg).toFixed(4)});
}
/* DELIVERY AND HANDLING (ask 2): what an order carries, nought until he types a figure: handling, plus delivery times the delivered share */
function demandPerOrder(C,p){
  const D=demandRule(C);if(!D)return 0;
  const del=+D.deliveryRM||0,hand=+D.handlingRM||0;
  return +(hand+(del>0?del*delShare(C,p).v:0)).toFixed(2);
}
/* what the Floor of a book RULES.unsoldFloor names stands on, over the stock the walk reads; null elsewhere and with nothing unsold */
function unsoldFloor(C,p){
  if(((C.R.RULES||{}).unsoldFloor||{})[p]!==true)return null;
  return viaMemo(C,'unsoldFloor|'+p,()=>POSITION_ENGINE.unsoldCogs(pPurch(C.B,p),POSITION_ENGINE.walk(posInputs(C,p)).currentStock));
}
/* the records the pricing engine takes */
function inputs(C,p){
  const R=C.R,o=C.over||{cost:null,shrink:null};
  const nr=floorShrink(C,p),cr=creditShare(C,p),un=unsoldFloor(C,p);
  return Object.assign(nr?{nrs:nr}:{},cr&&cr.share>0?{credit:cr}:{},{prod:p, lockOn:R.PRICE_LOCK_ON, lockState:priceLockState(C,p), lockBase:R.PRICE_LOCK[p]||null,
    over:{cost:o.cost,shrink:o.shrink}, lot:latestLot(C,p), meanLot:meanLotQty(C,p), quoteRate:quoteRate(C,p),
    repl:replRate(C,p), freightRate:freightRate(C,p), leak:leakCharge(C,p),
    costRule:(C.B.costRule||{})[p]||null,
    /* `lots` rides beside the rest only when a small lot is blended (latestCogs), so a book with none reads as before */
    latest:(x=>x&&Object.assign({rid:x.rid,date:x.date,quote:x.quote,freight:x.freight,units:x.units,rate:x.rate},x.lots?{lots:x.lots}:{}))(POSITION_ENGINE.latestCogs(pPurch(C.B,p))),
    costBasis:{freightPerTrip:{rm:R.COST_BASIS.freightPerTrip.rm},txnPerDelivery:{rm:R.COST_BASIS.txnPerDelivery.rm},
      deliveredShare:{v:delShare(C,p).v}},
    attrib:R.SHRINK_ATTRIB, shrinkRate:shrinkRate(C,p), avgDel:avgDelivery(C,p)},un?{unsold:un}:{});
}
/* the policy carries the day's market move on a band book (marketOf) and his re-anchored points (ruleFor). `plain` leaves the move
   out: the evidence (a past sale's place, the 90-day reading) is read against the plain Median, never the day's move. */
/* from the rule's dynamic.since the policy carries the day's reading as `dynamic` (dynamicOf) in place of
   `market` and `test`, and the pricing engine scales the whole band by its f. `plain` carries none of the three: scale 1, the Median at 125. */
function policy(C,p,plain){
  const R=C.R,pq=C.B.quotes[p]||null,dy=plain?null:dynamicToday(C,p),mk=plain||dy?null:marketK(C,p),tt=plain||dy?null:testOf(C,p);
  return Object.assign({LADDER:ladderFor(C,p), minPerUnit:R.PRICE_ENGINE.minPerUnit||0, timePerOrder:R.PRICE_ENGINE.timePerOrder||0, perOrder:demandPerOrder(C,p), floorTo:(R.RULES&&R.RULES.floorTo)||0, lotFloor:R.PRICE.lotFloor||{},
    stated:setPricesFor(C,p),
    tierRule:ruleFor(C,p),
    tiers:(pq&&pq.tiers)?pq.tiers:[],
    boardSizes:sizesFor(C,p)},mk?{market:mk}:{},tt?{test:{q:tt.q,rm:tt.rm}}:{},dy?{dynamic:dynamicCarried(dy)}:{});
}

/* ============ THE MARKET ============
   Pure arithmetic on the book, no model and no state: the move on a day is a walk from the rule's `since`, a day at a time, so the Desk, the
   drafter's snapshot, the price lists and the replay of the past read one figure for one day. Each day is read off the book AS IT STOOD WHEN
   THE DAY BEGAN (rows dated before it), so trading through the day moves no price until the next. His switch and his points are the book's
   MARKET document ({[book]: {switch: [{on, from}], anchors: [{q, x, from, price}]}}), written only by entries he approves; an absent document
   is on, with no points of his. Said, not modelled: a loan in kind, a lot part received over several days (all on its receivedOn), a row
   dated earlier and entered later (the walk reads it as of its date, so a past day can read anew). */
const isoOf=d=>d.toISOString().slice(0,10);
const dayAt=s=>new Date(String(s)+'T00:00:00Z');
const addDays=(s,n)=>isoOf(new Date(dayAt(s).getTime()+n*864e5));
const clampN=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
function marketDoc(C,p){const M=(C.B.market||{})[p];return M&&typeof M==='object'?M:{};}
function marketRule(C,p){const R=C.R.TIER_RULE[p];return R&&R.band&&R.market&&R.market.since?R.market:null;}
/* his re-anchored points over the rule's own, each from its day, the newest at a size winning; a band book alone */
/* the same reading as of any day, and with `before` his points as they stood when that day began (a point dated the day itself
   left out, since one typed in the afternoon was not there for the morning's order) */
function ruleFor(C,p){return ruleOn(C,p,C.today?todayISO(C):null,false);}
function ruleOn(C,p,day,before){
  const R=C.R.TIER_RULE[p];if(!R||!R.band)return R||null;
  return viaMemo(C,'rule|'+p+'|'+day+(before?'|before':''),()=>{
    /* the newest point at each size alone, by its day and then its stamp, so a superseded point is
       never read again; withPoints kept the last one too, in the document's own order */
    const by={};(marketDoc(C,p).anchors||[]).filter(a=>a&&+a.q>0&&+a.x>0&&isFinite(+a.x)&&(!day||!a.from||String(a.from)<=day))
      .filter(a=>!before||!a.from||String(a.from)<String(day))
      .map((a,i)=>({a,i})).sort((x,y)=>String(x.a.from||'')<String(y.a.from||'')?-1:String(x.a.from||'')>String(y.a.from||'')?1:String(x.a.at||'')<String(y.a.at||'')?-1:String(x.a.at||'')>String(y.a.at||'')?1:x.i-y.i)
      .forEach(o=>{by[(+o.a.q).toFixed(4)]=o.a;});
    const A=Object.keys(by).map(k=>by[k]);
    /* each point carries the price he typed; withPoints keeps it only above nought. That price is his on a day
       when 1 unit is 125, and the day's scale moves it with the band (the pricing engine's bandCurves) */
    return A.length?PRICING_ENGINE.withPoints(R,A.map(a=>[a.q,a.x,a.price])):R;
  });
}
function switchOn(C,p,t){let on=true;(marketDoc(C,p).switch||[]).forEach(s=>{if(s&&s.from&&String(s.from)<=t)on=s.on!==false;});return on;}
/* the units a row handed over on the days `inWin` passes, its trail read as heldBefore reads it */
function movedIn(s,inWin){
  const moves=(s.amend||[]).filter(a=>a&&a.date&&!a.undone&&((a.kind==='Fulfilment'&&+a.kg>0.0001)||(a.kind==='Correction'&&Math.abs(+a.kg||0)>0.0001)));
  const rest=POSITION_ENGINE.txPhys(s)-moves.reduce((t,a)=>t+ +a.kg,0);
  return moves.reduce((t,a)=>t+(inWin(a.date)?+a.kg:0),0)+(rest>0.0001&&inWin(s.deliveredOn||s.date)?rest:0);
}
/* WHEN A LOT'S UNITS LANDED, the Desk's lotLandings to the letter: a Fulfilment step a part,
   the rest on receivedOn, else the lot's date; one step for the whole lot dated before a stated receivedOn lands on receivedOn; steps past what was
   received land the lot whole on its day. A lot received by a Fulfilment days after its order no longer reads as stock on the day it was ordered. */
function landingsOf(lot){
  const all=POSITION_ENGINE.poRecvUnits(lot),day=String(lot.receivedOn||lot.date||''),out=[];let got=0;
  (lot.amend||[]).forEach(st=>{if(st&&st.kind==='Fulfilment'&&!st.undone&&+st.kg>0.0001&&st.date){out.push([String(st.date),+st.kg]);got+=+st.kg;}});
  if(lot.receivedOn&&out.length===1&&Math.abs(out[0][1]-all)<0.0001&&out[0][0]<String(lot.receivedOn))return [[String(lot.receivedOn),all]];
  if(got>all+0.0001)return all>0.0001?[[day,all]]:[];
  const left=+(all-got).toFixed(4);if(Math.abs(left)>0.0001)out.push([day,left]);
  return out;
}
/* THE SHELF AT THE START OF DAY t (one plain cover): the last count dated before it (its qty), else the opening; plus the units of
   each live lot received since, less every handover and recorded loss since. An estimate: a count is taken as the day's end. */
function shelfAt(C,p,t){
  const dp=C.B.defaultProd||'salt';
  const cs=(C.B.counts||[]).filter(c=>c&&(c.product||dp)===p&&c.date&&String(c.date)<t&&c.qty!=null&&isFinite(+c.qty)).sort((a,b)=>String(a.date)<String(b.date)?-1:String(a.date)>String(b.date)?1:0);
  const last=cs[cs.length-1], from=last?String(last.date):null;
  const inWin=d=>!!d&&String(d)<t&&(from==null||String(d)>from);
  let shelf=last?+last.qty:+(openingFor(C.B,p).qty||0);
  pPurch(C.B,p).forEach(x=>{if(!POSITION_ENGINE.poLive(x))return;landingsOf(x).forEach(l=>{if(inWin(l[0]))shelf+=l[1];});});
  pSales(C.B,p).forEach(s=>{shelf-=movedIn(s,inWin);});
  (C.B.selfUseLog||[]).forEach(r=>{if(r&&(r.product||dp)===p&&inWin(r.date))shelf-=(+r.kg||0);});
  return shelf;
}
function demandBefore(C,p,t){return pSales(C.B,p).filter(s=>pbPriced(s)&&!s.rewardOf&&!s.goodwill&&s.date&&String(s.date)<t&&+s.qty>0).map(s=>({date:String(s.date),qty:+s.qty}));}
/* the cover on day t: the engine's restockPlan over the demand before it and the shelf at its start, no rhythm, dues or holidays. days is
   Infinity past the forecast; none, no demand measured */
function marketCover(C,p,t){
  const rows=demandBefore(C,p,t), free=+Math.max(0,shelfAt(C,p,t)).toFixed(2);
  const plan=POSITION_ENGINE.restockPlan({rows:rows,today:dayAt(t),free:free,leadDays:1});
  if(plan.empty)return {free:free,days:null,none:true};
  return {free:free,days:plan.coverDays==null?Infinity:+plan.coverDays};
}
function supplyPts(cv,M){
  if(!cv||cv.none||cv.days==null)return 0;
  for(const s of (M.supply||[]))if(cv.days<=+s[0]+1e-9)return +s[1];
  return +M.long||0;
}
function marketPace(C,p,t,M){
  const P=M.pace||{},rows=demandBefore(C,p,t),u=n=>rows.filter(r=>r.date>=addDays(t,-n)).reduce((a,r)=>a+r.qty,0);
  const l=u(+P.long||56)/(+P.long||56), s=u(+P.short||14)/(+P.short||14);
  if(!(l>0))return {ratio:null,pts:0};
  const ratio=+(s/l).toFixed(4);
  return {ratio:ratio,pts:ratio>=(+P.fast||1.25)-1e-9?(+P.k||0):ratio<=(+P.slow||0.75)+1e-9?-(+P.k||0):0};
}
/* margin a day over [a, b): the goods less the row's own cost, priced sales with a cost; a row with none is left out */
function marginDay(C,p,a,b){
  const rows=pSales(C.B,p).filter(s=>pbPriced(s)&&!s.goodwill&&!s.rewardOf&&s.date&&String(s.date)>=a&&String(s.date)<b&&typeof s.cost==='number'&&isFinite(s.cost));
  const days=Math.max(1,Math.round((dayAt(b)-dayAt(a))/864e5));
  return rows.reduce((t,s)=>t+POSITION_ENGINE.txGoods(s)-s.cost,0)/days;
}
/* margin a day fell `n` weeks running, the newest full week (the seven days before t) under the one before, and so on */
function fellRunning(C,p,t,n){
  const w=[];for(let i=0;i<=n;i++)w.push(marginDay(C,p,addDays(t,-7*(i+1)),addDays(t,-7*i)));
  for(let i=0;i<n;i++)if(!(w[i]<w[i+1]-0.005))return false;
  return true;
}
/* THE WALK OF THE MOVE from `from` (the rule's since) to `day`, inclusive: each day's target is the supply's points (and the pace's, only once it
   acts), held between min and max, capped at nought while stood down; the move goes at most `step` towards it. Switched off, the move is nought
   that day, and on again it climbs from nought. Answers the last day's entry with the whole log, or null for a book with no market rule. */
function marketWalk(C,p,day,from){
  const M=marketRule(C,p);if(!M)return null;
  const start=from||M.since;
  if(!day||String(day)<String(start))return {day:day,k:0,on:false,before:true,since:start,log:[]};
  const step=+M.step||0.05,lo=+M.min,hi=+M.max,st=M.stand||{},log=[];
  let k=0,downTo=null;
  for(let t=String(start);t<=String(day);t=addDays(t,1)){
    if(!switchOn(C,p,t)){k=0;downTo=null;log.push({day:t,k:0,on:false});continue;}
    const cv=marketCover(C,p,t),sp=supplyPts(cv,M),pc=marketPace(C,p,t,M),acts=!!(M.pace&&M.pace.acts);
    let target=clampN(sp+(acts?pc.pts:0),lo,hi),stood=false;
    if(downTo&&t<=downTo)stood=true;
    else{downTo=null;if(k>1e-9&&+st.weeks>0&&fellRunning(C,p,t,+st.weeks)){downTo=addDays(t,(+st.hold||7)-1);stood=true;}}
    if(stood)target=Math.min(target,0);
    k=+(k+clampN(target-k,-step,step)).toFixed(4);
    log.push({day:t,k:k,on:true,target:+target.toFixed(4),cover:cv.days===Infinity?null:cv.days,long:cv.days===Infinity,none:!!cv.none,free:cv.free,
      supply:sp,pace:pc.ratio,pacePts:pc.pts,paceActs:acts,stood:stood});
  }
  return Object.assign({},log[log.length-1],{since:start,log:log});
}
/* the day's move for a book, null off a band book or before the rule's since; marketK the number the walk reads */
/* from dynamic.since the day's entry is the day's reading, not the walk. It keeps the walk's shape (day, k nought, on,
   since) so every reader stands; `supply` is the old step off the day's cover, which marketHeat reads for itself; `dynamic` is dynamicOf's reading and `quote`
   the Median at 1 unit as quoted on the day's policy. */
function marketOf(C,p){if(!marketRule(C,p)||!C.today)return null;const d=todayISO(C);return viaMemo(C,'market|'+p+'|'+d,()=>{
  if(!dynamicOn(C,p,d))return marketWalk(C,p,d);
  const dy=dynamicOf(C,p,d),M=marketRule(C,p),q1=PRICING_ENGINE.quoteAt(1,cost(C,p),Object.assign({},policy(C,p,true),{dynamic:{f:dy.f}}),0);
  return Object.assign({day:d,k:0,on:dy.on,since:dynamicRule(C,p).since,dynamic:dy,quote:q1!=null&&isFinite(q1)?q1:null},dy.on?{supply:supplyPts(coverOn(C,p,d),M)}:{});});}
function marketK(C,p){if(C.today&&dynamicOn(C,p,todayISO(C)))return null;const m=marketOf(C,p);return m&&m.on&&Math.abs(m.k)>1e-9?m.k:null;}

/* ============ HIS DECISION: THE DYNAMIC MEDIAN (rule S3b) ============
   docs/median-dynamic-question.md. Each day, read off the book as it stood when the day began (rows dated before it, as the move above), 1 unit is
   the base, the 28-day lot blend over the typed supplier's price times `one` (125), plus demand and stock, each up to 15 and each only on an
   unusual day; at once, with no step from the day before and no stand-down. f, that 1-unit price over `one`, scales the whole band in the pricing
   engine (dynF). His switch off sets demand and stock to nought; the base still follows the lots. No state: every day can be read again. */
function dynamicRule(C,p){const R=C.R.TIER_RULE[p];return R&&R.band&&R.dynamic&&R.dynamic.since?R.dynamic:null;}
function dynamicOn(C,p,t){const D=dynamicRule(C,p);return !!(D&&t&&String(t)>=String(D.since));}
function dynamicToday(C,p){return C.today&&dynamicOn(C,p,todayISO(C))?dynamicOf(C,p,todayISO(C)):null;}
/* a policy as it stood on day t: the plain policy P scaled by that day's f from the rule's since, P itself before it. A past sale is read on its own
   day's band, never today's */
/* its own day's SCALE, on his points as they stand today, as the replay says of itself ("on today's cost and
   posts"). So a point he types later moves the band a past day is read on at that size; at 1 unit it is also the limit's centre from its day on,
   and never moves a past day's own reading (dynamicCentre is as of the day). test/median-limit.mjs L15 holds both. */
function policyOnDay(C,p,P,t){return dynamicOn(C,p,t)?Object.assign({},P,{dynamic:{f:dynamicOf(C,p,t).f}}):P;}
/* what the policy carries: the figures, to 2 places, and f to six places */
function dynamicCarried(d){return Object.assign({day:d.day,on:d.on,one:d.one,f:d.f,blend:d.blend,n:d.n,base:d.base,pace:d.pace,demand:d.demand,cover:d.cover,usual:d.usual,stock:d.stock},
  d.lo!=null?{raw:d.raw,centre:d.centre,lo:d.lo,hi:d.hi,held:d.held,step:d.step}:{});}
/* what a reader of the day's market is told of it (Salt Admin's catalogue, the laptop's extract): the 1 unit and the scale, and on a day of the limit
   its centre and its two ends */
function dynamicSaid(d){return Object.assign({one:d.one,f:d.f},d.lo!=null?{centre:d.centre,lo:d.lo,hi:d.hi}:{});}
/* the Median's limit (the rule's dynamic.limit) on day t, null before its `from`, and THE CENTRE it is struck on: his newest priced
   point at 1 unit as of that day (the MARKET document's, by its day, then its stamp, then its place, as ruleFor reads them), else the
   rule's `one`. As of the day, never today, so a past day reads the centre it was quoted on; and the limit in force that day
   (limitOn). */
function dynamicLimit(C,p,t){const D=dynamicRule(C,p),L=D&&PRICING_ENGINE.limitOn(D.limit,t);return L&&L.from&&+L.rm>0&&dynamicOn(C,p,t)&&String(t)>=String(L.from)?L:null;}
function dynamicCentre(C,p,t){
  const D=dynamicRule(C,p)||{};let best=null;
  (marketDoc(C,p).anchors||[]).forEach(a=>{
    if(!a||(+a.q).toFixed(4)!=='1.0000'||!(+a.x>0)||!isFinite(+a.x)||(a.from&&String(a.from)>String(t)))return;
    const k=[String(a.from||''),String(a.at||'')];
    if(!best||k[0]>best.k[0]||(k[0]===best.k[0]&&k[1]>=best.k[1]))best={a:a,k:k};
  });
  return best&&+best.a.price>0&&isFinite(+best.a.price)?+best.a.price:+D.one||125;
}
/* THE BLEND (his 10/60/30): the lots landed (receivedOn, else the lot's date) in the `days` before t, each at its price a unit, freight out (its quote,
   total over qty, as latestLot), ranked cheapest first; the lot of rank i of n sits in the first band whose share reaches i/n; each band's plain mean
   takes its weight. A band with no lot (under four lots) gives its weight to the others in proportion. amount for the supplier's units (12.5), unrounded;
   null with no lot. */
function lotBlend(C,p,t){
  const D=dynamicRule(C,p)||{},R=C.R.TIER_RULE[p],units=+(R&&R.band&&R.band.ceiling&&R.band.ceiling.supplier&&R.band.ceiling.supplier.units)||12.5;
  const a=addDays(t,-(+D.days||28)),W=(D.weights||[[0.5,0.1],[0.75,0.6],[1,0.3]]).map(w=>[+w[0],+w[1]]);
  const ls=pPurch(C.B,p).filter(x=>POSITION_ENGINE.poLive(x)&&POSITION_ENGINE.poRecvUnits(x)>0.0001&&x.qty>0&&x.total>0&&(x.receivedOn||x.date))
    .map(x=>({rid:x.rid,day:String(x.receivedOn||x.date),rate:x.total/x.qty})).filter(x=>x.day>=a&&x.day<String(t)).sort((x,y)=>x.rate-y.rate);
  const n=ls.length;if(!n)return {n:0,blend:null,lots:[],per:units};
  const sums=W.map(()=>({t:0,c:0}));
  ls.forEach((x,i)=>{const pc=(i+1)/n;let j=W.findIndex(w=>pc<=w[0]+1e-9);if(j<0)j=W.length-1;sums[j].t+=x.rate;sums[j].c++;});
  let num=0,den=0;sums.forEach((b,j)=>{if(b.c){num+=W[j][1]*b.t/b.c;den+=W[j][1];}});
  return {n:n,blend:den>0?num/den*units:null,lots:ls.map(x=>x.rid),per:units};
}
/* the cover on day t once a context: the 56 days before each day are read by the next day too */
function coverOn(C,p,t){return viaMemo(C,'cover|'+p+'|'+t,()=>marketCover(C,p,t));}
/* the usual cover before t: the median over the `days` before it of each day's cover, a day with no demand measured left out (Infinity counts);
   null on fewer than `least` measured days */
function coverUsual(C,p,t,S){
  const ds=[];for(let i=1;i<=(+S.days||56);i++){const c=coverOn(C,p,addDays(t,-i));if(!c.none&&c.days!=null)ds.push(c.days);}
  if(ds.length<(+S.least||14))return null;
  ds.sort((x,y)=>x-y);const m=Math.floor(ds.length/2);return ds.length%2?ds[m]:(ds[m-1]+ds[m])/2;
}
/* a straight line from nought at `from` to `rm` at `full`, held between; either way round */
const rampRM=(v,A)=>{const a=+A.from,b=+A.full,r=+A.rm||0;if(v==null||!isFinite(v)||!(Math.abs(b-a)>1e-12))return 0;return r*clampN((v-a)/(b-a),0,1);};
function dynamicOf(C,p,t){
  const D=dynamicRule(C,p);if(!D||!t)return null;
  return viaMemo(C,'dyn|'+p+'|'+t,()=>{
    const R=C.R.TIER_RULE[p],sup=R.band.ceiling&&R.band.ceiling.supplier,anchor=sup&&+sup.total>0?+sup.total:700;
    /* from its day `one` is the limit's centre, his point at 1 unit, and the base is struck on it */
    const L=dynamicLimit(C,p,t),one=L?dynamicCentre(C,p,t):+D.one||125;
    const lb=lotBlend(C,p,t),base=PRICING_ENGINE.dayBase(one,lb.blend,anchor);
    const on=!marketRule(C,p)||switchOn(C,p,t),Dm=D.demand||{},Sk=D.stock||{};
    /* switched off, neither adder is read: no pace, no cover and no usual (57 restock plans), so a day off costs the blend alone */
    const pc=on?marketPace(C,p,t,{pace:{short:+Dm.short||14,long:+Dm.long||56}}):{ratio:null},demand=on?rampRM(pc.ratio,Dm):0;
    const cv=on?coverOn(C,p,t):{none:true,days:null},usual=on?coverUsual(C,p,t,Sk):null;
    const rel=!cv.none&&cv.days!=null&&isFinite(cv.days)&&usual!=null&&usual>0&&isFinite(usual)?cv.days/usual:null;
    const stock=on&&rel!=null?rampRM(rel,Sk):0;
    const v=+(base+demand+stock).toFixed(2);
    /* the sum to the nearest 5, held within the limit's amount of the centre, is the day's 1 unit, and f is that price over the centre;
       `raw` keeps the sum, and `held` says which end held it */
    const lim=L?PRICING_ENGINE.dayLimit(L,one,v):null;
    return Object.assign({day:String(t),on:on,one:v,f:+(v/one).toFixed(6),blend:lb.blend!=null?+lb.blend.toFixed(2):null,n:lb.n,per:lb.per,days:+D.days||28,base:+base.toFixed(2),
      pace:pc.ratio,demand:+demand.toFixed(2),cover:cv.none||cv.days==null?null:cv.days===Infinity?null:cv.days,long:cv.days===Infinity,usual:usual!=null&&isFinite(usual)?+usual.toFixed(4):null,
      stock:+stock.toFixed(2),lots:lb.lots},lim?{one:lim.one,f:+(lim.one/one).toFixed(6),raw:v,centre:one,lo:lim.lo,hi:lim.hi,held:lim.held,step:lim.step}:{});
  });
}
/* THE HEAT, the colour a staff screen takes (Dusk
   tight, Flare before; Lagoon otherwise), read off the day's SUPPLY STEP and never off the move itself, which walks 5 points a day towards its target and so lags
   a lot that lands. Tight while supply's step is up (7 days of cover or under), soft while it is down (past 14 days), neutral between. A day
   switched off, a day before the rule's since and a book with no market carry no supply step, and no demand measured is a step of nought:
   each reads neutral. A reading only: nothing prices from it. */
/* the day's supply step as one word. It strikes no cost: the Desk asks salt's while another book is in view, and a cost struck there is on that book's walk, and the
   render's cache kept it for whoever asked salt's own after it. So a dynamic day reads its switch and its cover alone */
function marketHeat(C,p){
  const M=marketRule(C,p),d=M&&C.today?todayISO(C):null;
  const s=!d?0:!dynamicOn(C,p,d)?+(marketOf(C,p)||{}).supply||0:switchOn(C,p,d)?supplyPts(coverOn(C,p,d),M):0;
  return s>1e-9?"tight":s<-1e-9?"soft":"neutral";}
/* THE REASON, in his words, the one place they are made (the Desk's Pricing and Salt Admin both show it): "Median +5: 4.2 days of cover" */
function marketWhy(e){
  if(!e)return '';
  if(e.dynamic)return dynamicWhy(e);
  const pts=v=>(v>0?'+':v<0?'-':'')+Math.round(Math.abs(v)*100);
  if(e.before)return 'The market move starts on '+e.since+'.';
  if(e.on===false)return 'Switched off: every price is on the plain Median.';
  const cov=e.none?'no demand measured':e.long?'over 14 days of cover':(+e.cover).toFixed(1)+' days of cover';
  let w='Median '+(Math.abs(e.k)<1e-9?'0':pts(e.k))+': '+cov;
  if(e.stood)w+=', held at nought or under: margin a day fell two weeks running while the move was up';
  else if(Math.abs(e.target-e.k)>1e-9)w+=', moving 5 a day towards '+pts(e.target);
  if(e.pace!=null&&e.pacePts&&!e.paceActs)w+='; pace '+Math.round(Math.abs(e.pace-1)*100)+'% '+(e.pace>1?'above':'below')+' normal, said and not priced';
  return w+'.';
}
/* THE DYNAMIC MEDIAN IN HIS WORDS, the one place they are made (marketWhy hands a dynamic day here): "Median 140 at 1 unit: base
   123.88 (lots 693.75 for 12.5 units), demand +7.57 (sales 40% above usual), stock +8.18 (0.2 days of cover, usual 0.55 days)." An adder
   at nought is left out. */
function dynamicWhy(e){
  const d=e.dynamic,two=v=>(+v).toFixed(2),grp=v=>{const x=String(Math.round(v));let o='';for(let i=0;i<x.length;i++){if(i&&(x.length-i)%3===0)o+=',';o+=x[i];}return o;};
  const q=(e.quote!=null?grp(e.quote):two(d.one));
  const per=+d.per>0?+d.per:12.5,base='base '+two(d.base)+(d.n?' (lots '+two(d.blend)+' for '+per+' units)':' (no lot in '+d.days+' days)');
  /* on a day of the limit the reason ends on how the sum became the 1 unit: "147.43 in all, held
     at the limit of 140." where an end held it, "132.43 in all, 130 to the nearest 5." where it was only rounded; nothing where the sum
     is the price. With no adder the base is the sum, so it is not said twice. */
  const lim=n=>d.lo==null?'':d.held?' '+(n?two(d.raw)+' in all, held':'Held')+' at the limit of '+grp(d.one)+'.'
    :Math.abs(d.raw-d.one)>0.004?' '+(n?two(d.raw)+' in all, ':'')+grp(d.one)+' to the nearest '+(+d.step||5)+'.':'';
  if(!d.on)return 'Switched off: demand and stock add nothing. Median '+q+' at 1 unit, '+base+'.'+lim(false);
  const parts=[base];
  if(d.demand>0.004)parts.push('demand +'+two(d.demand)+' (sales '+Math.round((d.pace-1)*100)+'% above usual)');
  if(d.stock>0.004)parts.push('stock +'+two(d.stock)+' ('+(+d.cover).toFixed(1)+' days of cover, usual '+(+d.usual).toFixed(2)+' days)');
  return 'Median '+q+' at 1 unit: '+parts.join(', ')+(parts.length===1?'. Demand and stock add nothing.':'.')+lim(parts.length>1);
}
/* THE REPLAY OF THE PAST ("proved on the past before it runs"): the walk from the book's first priced day to today, each day's move and what it
   would have quoted at q on TODAY's posts (today's cost and Median: the move is what is replayed), beside the median goods paid that day at q */
function marketReplay(C,p,q){
  const M=marketRule(C,p);if(!M||!C.today)return null;
  const rows=pSales(C.B,p).filter(s=>pbPriced(s)&&!s.goodwill&&!s.rewardOf&&s.date&&+s.qty>0);
  const first=rows.map(s=>String(s.date)).sort()[0];if(!first)return null;
  const K=cost(C,p),P0=policy(C,p,true),med=a=>{const s=a.slice().sort((x,y)=>x-y),m=Math.floor(s.length/2);return s.length?(s.length%2?s[m]:(s[m-1]+s[m])/2):null;};
  /* once the dynamic Median runs (today on or after its since) the replay is its reading of each day from the first priced day (the rule
     replayed on the past, before its since too), quoted at q on today's cost; before it, and on a book without it, the walk's replay stands */
  if(dynamicOn(C,p,todayISO(C))){
    const out=[],memo={},to=todayISO(C);
    for(let t=first;t<=to;t=addDays(t,1)){const d=dynamicOf(C,p,t),key=d.f.toFixed(6);
      if(!(key in memo)){const x=PRICING_ENGINE.driftAt(q,K,Object.assign({},P0,{dynamic:{f:d.f}}),0);memo[key]=x?x.p:null;}
      const paid=rows.filter(s=>String(s.date)===t&&Math.abs(+s.qty-q)<0.009&&!s.oneOff).map(s=>POSITION_ENGINE.txGoods(s));
      out.push({day:t,k:0,on:d.on,one:d.one,f:d.f,quote:memo[key],paid:med(paid),n:paid.length});}
    return out;
  }
  const w=marketWalk(C,p,todayISO(C),first);if(!w)return null;
  const at=k=>{const x=PRICING_ENGINE.driftAt(q,K,Object.assign({},P0,k?{market:k}:{}),0);return x?x.p:null;};
  const memo={};
  return w.log.map(e=>{const key=e.k.toFixed(4);if(!(key in memo))memo[key]=at(e.k);
    const paid=rows.filter(s=>String(s.date)===e.day&&Math.abs(+s.qty-q)<0.009&&!s.oneOff).map(s=>POSITION_ENGINE.txGoods(s));
    return {day:e.day,k:e.k,on:e.on,quote:memo[key],paid:med(paid),n:paid.length};});
}
/* THE 90-DAY READING (Step 4): at each size with sales in the window, the usual goods paid, the profit-best price and the plain Median, with the
   count behind each. The profit-best is the price among those paid that earns the most per buyer seen, (price less exact cost) times the share
   who would take it: those who paid it or more, and those who cancelled at a higher price (a cancelled order is a buyer who declined at its
   price, the plan's losses, and would have taken a lower one); a one-off, a gift or a reward is left out. Only prices that sold are in the book, so it is a floor on the true answer. A re-anchor is SUGGESTED, never made, where the
   profit-best and the Median differ by 5 or more at a size with 10 or more sales; his tap makes it. `smaller` counts, as said and not
   priced, the sales over 8% above the usual whose buyer's next order was smaller. */
function priceReading(C,p,days){
  const R=C.R.TIER_RULE[p];if(!R||!R.band||!C.today)return null;
  const to=todayISO(C),from=addDays(to,-(days||90)),K=cost(C,p),P0=policy(C,p,true);
  /* a sale from the rule's since paid its day's scale, so it is read at scale 1, what it paid
     over that day's f, to 2 places: the frame the Median here and his points are in. The margin a price would earn is at today's scale, and a
     point the Use link offers is the profit-best on his 5 steps, one the maker takes */
  const fOn=t=>dynamicOn(C,p,t)?dynamicOf(C,p,t).f:1,fT=fOn(to);
  const g=s=>{const v=POSITION_ENGINE.txGoods(s),f=fOn(String(s.date));return f===1?v:+(v/f).toFixed(2);};
  const all=pSales(C.B,p).filter(s=>s.date&&String(s.date)>=from&&String(s.date)<to&&!s.goodwill&&!s.rewardOf&&!s.oneOff&&+s.qty>0&&POSITION_ENGINE.txGoods(s)>0);
  const cancelled=s=>POSITION_ENGINE.txStat(s).order==='Cancelled';
  const sizes=[...new Set(all.map(s=>+(+s.qty).toFixed(4)))].sort((a,b)=>a-b);
  const med=a=>{const s=a.slice().sort((x,y)=>x-y),m=Math.floor(s.length/2);return s.length?(s.length%2?s[m]:(s[m-1]+s[m])/2):null;};
  const allP=pSales(C.B,p).filter(s=>s.date&&+s.qty>0&&!s.goodwill&&!s.rewardOf).sort((a,b)=>String(a.date)<String(b.date)?-1:1);
  return sizes.map(q=>{
    const rows=all.filter(s=>Math.abs(+s.qty-q)<0.009),sold=rows.filter(s=>!cancelled(s)&&pbPriced(s)),dec=rows.filter(cancelled);
    const prices=sold.map(g),usual=med(prices),c=PRICING_ENGINE.costTotal(q,K,P0),seen=sold.length+dec.length;
    const scaled=rows.some(s=>fOn(String(s.date))!==1);
    let best=null,bestM=-Infinity;
    [...new Set(prices)].sort((a,b)=>a-b).forEach(x=>{const m=(x*fT-c)*(prices.filter(v=>v>=x-0.009).length+dec.filter(s=>g(s)>x+0.009).length)/seen;if(m>bestM+1e-9){bestM=m;best=x;}});
    /* the profit-best is said as read, and the point the link offers is it on his 5 steps; the suggestion is decided on the best as read
       (Fable's re-check: a Median sale at half a unit reads up to 2.5 over f off the grid, and its step down offered a point under the Median
       every sale paid) */
    const point=scaled&&best!=null?Math.max(5,Math.round(best/5)*5):best;
    const mq=PRICING_ENGINE.quoteAt(q,K,P0,0);
    const smaller=usual==null?0:sold.filter(s=>{if(!(g(s)>usual*1.08))return false;
      const nx=allP.find(x=>POSITION_ENGINE.ownsCode(ownerOf(s.customer)||s.customer,x.customer)&&String(x.date)>String(s.date));return !!nx&&+nx.qty<+s.qty-0.009;}).length;
    const suggest=best!=null&&mq!=null&&sold.length>=10&&Math.abs(best-mq)>=5-1e-9;
    return Object.assign({q:q,sales:sold.length,declined:dec.length,usual:usual,best:best,median:mq,cost:+(+c).toFixed(2),smaller:smaller,suggest:suggest},scaled?{scaled:true,point:point}:{});
  });
}
/* THE WEEKLY SCORECARD (Dependable): the seven days before today against the eight weeks before them. Margin a day, orders, new buyers (a first
   salt order), regulars won back (four orders or more before, this one after more than one and a half times their own usual gap), and what
   the move added or cost: each sale of the week priced again at its customer's held place with the day's move and with none (an estimate,
   since an order is priced when agreed and their place can have changed since). */
function marketScore(C,p){
  const M=marketRule(C,p);if(!M||!C.today)return null;
  const to=todayISO(C),a=addDays(to,-7),rows=pSales(C.B,p).filter(s=>pbPriced(s)&&!s.goodwill&&!s.rewardOf&&s.date&&+s.qty>0);
  const inW=(s,x,y)=>String(s.date)>=x&&String(s.date)<y;
  const prior=[];for(let i=1;i<=8;i++)prior.push(marginDay(C,p,addDays(a,-7*i),addDays(a,-7*(i-1))));
  const week=rows.filter(s=>inW(s,a,to)),firstOf={};
  rows.slice().sort((x,y)=>String(x.date)<String(y.date)?-1:1).forEach(s=>{const o=ownerOf(s.customer)||s.customer;if(!(o in firstOf))firstOf[o]=String(s.date);});
  const newB=[...new Set(week.map(s=>ownerOf(s.customer)||s.customer))].filter(o=>firstOf[o]>=a).length;
  let back=0;
  [...new Set(week.map(s=>ownerOf(s.customer)||s.customer))].forEach(o=>{
    const ds=[...new Set(rows.filter(s=>POSITION_ENGINE.ownsCode(o,s.customer)).map(s=>String(s.date)))].sort(),i=ds.findIndex(d=>d>=a);
    if(i<4)return;const gaps=[];for(let j=1;j<i;j++)gaps.push((dayAt(ds[j])-dayAt(ds[j-1]))/864e5);
    const g=gaps.slice().sort((x,y)=>x-y)[Math.floor(gaps.length/2)];if(g>0&&(dayAt(ds[i])-dayAt(ds[i-1]))/864e5>1.5*g)back++;});
  const w=marketWalk(C,p,addDays(to,-1)),byDay={};((w&&w.log)||[]).forEach(e=>{byDay[e.day]=e.k;});
  const K=cost(C,p),P0=policy(C,p,true);let added=0;
  /* from the dynamic Median's since a day's lift is its scale, not the walk's move: what the scale added against the Median at 125 */
  const lift=day=>dynamicOn(C,p,day)?(f=>Math.abs(f-1)>1e-9?{dynamic:{f:f}}:null)(dynamicOf(C,p,day).f):(k=>k?{market:k}:null)(byDay[day]||0);
  week.forEach(s=>{const L=lift(String(s.date));if(!L||isPartner(C,s.customer))return;const pc=markOf(driftOf(C,p,s.customer));   /* a tier is held, so the scale adds nothing to it */
    const x=PRICING_ENGINE.quoteAt(+s.qty,K,Object.assign({},P0,L),pc),y=PRICING_ENGINE.quoteAt(+s.qty,K,P0,pc);if(x!=null&&y!=null)added+=x-y;});
  const mean=prior.reduce((t,v)=>t+v,0)/prior.length;
  return {from:a,to:to,margin:+marginDay(C,p,a,to).toFixed(2),prior:+mean.toFixed(2),orders:week.length,newBuyers:newB,wonBack:back,added:+added.toFixed(2)};
}
/* ============ THE CUSTOMERS ============
   Readings on the book, no model and no state. Nothing here prices but the price test, which the policy carries as `test` and the walk reads at its
   one size alone. A regular is a buyer with `habit.regular` order days or more in the window; their gap is the median gap between those days, their
   usual the median size; early, due (past one gap), late (past `late` gaps) or lapsed (past `lapse` gaps or `lapseDays`, whichever is longer).
   A partner, a bucket's own account and an order of goodwill or a reward are not habits. */
function habitRule(C,p){const R=C.R.TIER_RULE[p];return R&&R.band&&R.habit?R.habit:null;}
const medOf=a=>{const s=a.slice().sort((x,y)=>x-y),m=Math.floor(s.length/2);return s.length?(s.length%2?s[m]:(s[m-1]+s[m])/2):null;};
function habitOf(C,p,code){
  const H=habitRule(C,p);if(!H||!C.today||!code)return null;
  const who=ownerOf(code)||code;if(isPartner(C,who))return null;
  return viaMemo(C,'habit|'+p+'|'+who+'|'+todayISO(C),()=>{
    const to=todayISO(C),from=addDays(to,-H.window);
    const rows=pSales(C.B,p).filter(s=>POSITION_ENGINE.ownsCode(who,s.customer)&&pbPriced(s)&&!s.goodwill&&!s.rewardOf&&s.date&&+s.qty>0
      &&String(s.date)>=from&&String(s.date)<=to);
    const days=[...new Set(rows.map(s=>String(s.date)))].sort();
    if(days.length<H.regular)return {code:who,regular:false,orders:days.length};
    const gaps=[];for(let i=1;i<days.length;i++)gaps.push((dayAt(days[i])-dayAt(days[i-1]))/864e5);
    const gap=Math.max(1,medOf(gaps)),last=days[days.length-1],since=Math.round((dayAt(to)-dayAt(last))/864e5);
    const usual=medOf(rows.map(s=>+s.qty));
    /* a party with a write-off is not approached (the Desk's approachable), so no win-back and no reminder reads them as a habit to answer */
    const writtenOff=C.B.sales.filter(s=>POSITION_ENGINE.ownsCode(who,s.customer)).reduce((t,s)=>t+POSITION_ENGINE.txWrittenOff(s),0)>0.004;
    const state=since>Math.max(H.lapse*gap,H.lapseDays)?'lapsed':since>H.late*gap?'late':since>=gap?'due':'early';
    const span=Math.max(30,(dayAt(to)-dayAt(days[0]))/864e5);
    const m=rows.filter(s=>typeof s.cost==='number'&&isFinite(s.cost)).reduce((t,s)=>t+POSITION_ENGINE.txGoods(s)-s.cost,0);
    const units=rows.reduce((t,s)=>t+ +s.qty,0);
    return {code:who,regular:true,orders:days.length,gap:+gap.toFixed(1),usual:+usual.toFixed(2),last,since,state,
      margin30:+(m*30/span).toFixed(2),units30:+(units*30/span).toFixed(2),owes:+POSITION_ENGINE.partyOwedRM(C.B.sales,who).toFixed(2),
      next:addDays(last,Math.round(gap)),writeOff:writtenOff};
  });
}
/* the snapshot's shape of the habits, by code, each with its size warning (shown on This customer, never priced) */
function habitMap(hs,C,p){const o={};hs.forEach(h=>{const w=C&&p?sizeWarn(C,p,h.code):null;o[h.code]=Object.assign({state:h.state,gap:h.gap,usual:h.usual,last:h.last,since:h.since,next:h.next,margin30:h.margin30,owes:h.owes},h.writeOff?{writeOff:true}:{},w?{warn:{perUnit:w.perUnit,units30:w.units30,bigger:w.bigger,tenOff:w.tenOff}}:{});});return o;}
/* every regular on the book, those who need a word first (lapsed, late, due), then the largest margin a month */
function habits(C,p){
  if(!habitRule(C,p)||!C.today)return [];
  const RANK={lapsed:0,late:1,due:2,early:3};
  const who=[...new Set(pSales(C.B,p).map(s=>ownerOf(s.customer)||s.customer).filter(Boolean))];
  return who.map(c=>habitOf(C,p,c)).filter(h=>h&&h.regular).sort((a,b)=>RANK[a.state]-RANK[b.state]||b.margin30-a.margin30||(a.code<b.code?-1:1));
}
/* THE SIZE WARNING (shown on the customer's card, never priced): what a bigger lot or ten points off would do to what they earn him a month, at
   their own units a month. A bigger lot is the smallest ordered size at three times their usual or more, at their own place on the band. */
function sizeWarn(C,p,code){
  const h=habitOf(C,p,code);if(!h||!h.regular)return null;
  const K=cost(C,p),P0=policy(C,p,true);if(!K||!P0)return null;
  const d=driftOf(C,p,h.code),pc=markOf(d);
  const at=(q,k)=>{const x=PRICING_ENGINE.quoteAt(q,K,P0,k);return x==null?null:(x-PRICING_ENGINE.costTotal(q,K,P0))/q;};
  const now=at(h.usual,pc);if(now==null)return null;
  const big=shownSizes(C,p).filter(q=>q>=3*h.usual-1e-9).sort((a,b)=>a-b)[0];
  const bigU=big!=null?at(big,pc):null;
  const off=typeof pc==='number'?at(h.usual,Math.max(-1,pc-0.1)):null;   /* ten points off means nothing on a tier */
  return {usual:h.usual,perUnit:+now.toFixed(2),units30:h.units30,
    bigger:bigU!=null?{q:big,perUnit:+bigU.toFixed(2),less30:+((now-bigU)*h.units30).toFixed(2)}:null,
    tenOff:off!=null?{less30:+((now-off)*h.units30).toFixed(2)}:null};
}
/* THE WIN-BACK: at his Accept of a lapsed regular's order, a place ten points under their own, never
   under `winBackFloor`, so the order still earns; a suggestion he takes or leaves, their card never changed */
function winBack(C,p,code){
  const H=habitRule(C,p),h=habitOf(C,p,code);if(!H||!h||!h.regular||h.state!=='lapsed'||h.writeOff)return null;
  const d=driftOf(C,p,h.code),pc=d&&typeof d.d==='number'?d.d:0;
  const k=Math.max(H.winBackFloor,+(pc-H.winBack).toFixed(4));
  return k<pc-1e-9?{from:pc,to:k,since:h.since,gap:h.gap}:null;
}
/* NEW BUYERS (the plan's "New buyers"): first orders by week over eight weeks, each by its road (an introduction of an associate's, or their own),
   how many came back, and thin when the newest two weeks each run under half the eight weeks' mean */
function newBuyers(C,p){
  if(!habitRule(C,p)||!C.today)return null;
  const to=todayISO(C),rows=pSales(C.B,p).filter(s=>pbPriced(s)&&!s.goodwill&&!s.rewardOf&&s.date&&+s.qty>0).sort((a,b)=>String(a.date)<String(b.date)?-1:1);
  /* came back counts distinct order days up to today (Fable: a two-line first sheet is one day) */
  const first={},days={};rows.filter(s=>String(s.date)<=to).forEach(s=>{const o=ownerOf(s.customer)||s.customer;(days[o]=days[o]||new Set()).add(String(s.date));if(!(o in first))first[o]=String(s.date);});
  const n={};Object.keys(days).forEach(o=>{n[o]=days[o].size;});
  const intro={};(C.B.introductions||[]).forEach(x=>{if(x&&x.customer)intro[x.customer]=x.by;});
  const weeks=[];for(let i=7;i>=0;i--){const a=addDays(to,-7*(i+1)),b=addDays(to,-7*i);
    const who=Object.keys(first).filter(o=>first[o]>=a&&first[o]<b&&!isPartner(C,o));
    weeks.push({from:a,to:b,count:who.length,introduced:who.filter(o=>intro[o]).length,back:who.filter(o=>n[o]>1).length});}
  const mean=weeks.reduce((t,w)=>t+w.count,0)/weeks.length;
  return {weeks,mean:+mean.toFixed(2),thin:mean>0&&weeks.slice(-2).every(w=>w.count<mean/2)};
}
/* THE PRICE TEST (5 his answer): at `test.q` alone, from the rule's `from` (a Monday) for `weeks`
   weeks, `rm` amount up in the even weeks and down in the odd, riding on the day's Median; nought before and after, and while his switch is off */
/* THE TEST ENDS where the dynamic Median starts, or after its weeks, whichever is first: one date for every reader of it */
function testEnd(C,p){
  const R=C.R.TIER_RULE[p],T=R&&R.band&&R.test;if(!T||!T.from)return null;
  const end=addDays(T.from,7*T.weeks),D=dynamicRule(C,p);
  return D&&String(D.since)<end?String(D.since):end;
}
function testOf(C,p){return C.today?testOn(C,p,todayISO(C)):null;}
/* the price test as it stood on any day */
function testOn(C,p,d){
  const R=C.R.TIER_RULE[p],T=R&&R.band&&R.test;if(!T||!T.from||!d)return null;
  if(d<T.from||d>=testEnd(C,p))return null;
  const w=Math.floor((dayAt(d)-dayAt(T.from))/(7*864e5));if(w>=T.weeks)return null;
  if(marketRule(C,p)&&!switchOn(C,p,d))return null;
  return {q:+T.q,rm:w%2===0?+T.rm:-T.rm,week:w+1,weeks:T.weeks,from:T.from};
}
/* what the test measured: orders and margin a day at its size, the up weeks against the down weeks */
function testReading(C,p){
  const R=C.R.TIER_RULE[p],T=R&&R.band&&R.test;if(!T||!T.from||!C.today)return null;
  const to=todayISO(C),end=testEnd(C,p),q=+T.q,acc={up:{days:0,orders:0,margin:0},down:{days:0,orders:0,margin:0}};
  const rows=pSales(C.B,p).filter(s=>pbPriced(s)&&!s.goodwill&&!s.rewardOf&&!s.oneOff&&s.date&&Math.abs(+s.qty-q)<0.009&&!isPartner(C,s.customer));
  for(let d=T.from,i=0;d<to&&d<end&&i<T.weeks*7;d=addDays(d,1),i++){
    if(marketRule(C,p)&&!switchOn(C,p,d))continue;
    const side=Math.floor(i/7)%2===0?'up':'down',x=acc[side];x.days++;
    rows.filter(s=>String(s.date)===d).forEach(s=>{x.orders++;if(typeof s.cost==='number'&&isFinite(s.cost))x.margin+=POSITION_ENGINE.txGoods(s)-s.cost;});
  }
  const per=x=>({days:x.days,orders:x.orders,ordersDay:x.days?+(x.orders/x.days).toFixed(2):null,marginDay:x.days?+(x.margin/x.days).toFixed(2):null});
  return {q,from:T.from,weeks:T.weeks,up:per(acc.up),down:per(acc.down)};
}
/* THE CALENDAR (marks stand at once, removable): each mark {name, from, to} his on Salt Admin (Counter KV `calendar`, not the
   book). The lift is the book's units a day inside the mark against the 28 days before it; a name that has passed twice is suggested stock to hold
   and a move of +5, his tap */
function calendarLift(C,p,marks){
  if(!C.today||!Array.isArray(marks))return [];
  const to=todayISO(C),rows=pSales(C.B,p).filter(s=>pbPriced(s)&&!s.goodwill&&s.date&&+s.qty>0);
  const units=(a,b)=>rows.filter(s=>String(s.date)>=a&&String(s.date)<b).reduce((t,s)=>t+ +s.qty,0);
  const out=marks.filter(m=>m&&m.name&&m.from&&m.to&&String(m.to)>=String(m.from)).map(m=>{
    const end=addDays(m.to,1),n=Math.round((dayAt(end)-dayAt(m.from))/864e5),passed=end<=to;
    const before=units(addDays(m.from,-28),m.from)/28,inside=passed?units(m.from,end)/n:null;
    return {name:m.name,from:m.from,to:m.to,passed,lift:passed&&before>0?+(inside/before-1).toFixed(3):null,perDay:inside==null?null:+inside.toFixed(2)};});
  const byName={};out.filter(x=>x.lift!=null).forEach(x=>{(byName[x.name]=byName[x.name]||[]).push(x);});
  out.forEach(x=>{const past=byName[x.name]||[];x.measured=past.length;
    if(!x.passed&&past.length>=2){const l=medOf(past.map(y=>y.lift)),pd=medOf(past.map(y=>y.perDay));
      const n=Math.round((dayAt(addDays(x.to,1))-dayAt(x.from))/864e5);x.suggest={hold:+(pd*n).toFixed(1),move:l>0?0.05:0,lift:l};}});
  return out;
}
/* the board for a book, on its own rungs (its stated prices, or its floor, Set Price and Ceiling); null for a book with no rule. `K` is the cost stack
   when the caller holds it (figuresOf), else the book's own cost(C,p), made only when there is a rule (R2 (d): the desk handed in its pxCost, a function) */
function fiveTiers(C,p,K){
  const R=C.R.TIER_RULE[p];
  const sizes=R?R.rungs.concat(sizesFor(C,p).filter(q=>!R.rungs.some(r=>Math.abs(r-q)<0.009))).sort((a,b)=>a-b):null;
  return R?PRICING_ENGINE.fiveTiers(sizes,K||cost(C,p),policy(C,p)):null;
}

/* THE CARDS AND THE DRIFT. Whose account a code is, who is a person, who is a partner, and what each customer is quoted.
   Added to C: B.roster, B.partners, B.tierOf (the held % lifts, TIER_OF), B.prodOrder; R.RULES and R.PROFILE_RULE; and C.memo, the render's cache,
   which the desk fills (its RENDER_MEMO) and a Worker may leave out (none: made fresh). The cache is the object itself, read and
   written here as the desk's renderMemo reads and writes it, never a function of the caller's that runs the reader for it. */
const viaMemo=(C,k,f)=>{const m=C.memo;if(!m)return f();return (k in m)?m[k]:(m[k]=f());};
const isResellAcct=id=>typeof id==='string'&&id.slice(-2)==='-R';
const ownerOf=id=>isResellAcct(id)?id.slice(0,-2):id;      /* the desk's isBucket has been always false */
const isPerson=id=>!!id;
const todayISO=C=>C.today.toISOString().slice(0,10);
function pbPriced(s){const st=POSITION_ENGINE.txStat(s).order;
  if(st==='Pending'||st==='Cancelled'||st==='Default')return false;
  if((s.rebate||s.goodwill)&&!((+s.cash||0)>0.009))return false;
  return true;}
function isPartner(C,code){return C.B.partners.includes(ownerOf(code)||code);}
function lateOf(C,code){return POSITION_ENGINE.lateOffer(POSITION_ENGINE.payDelays(C.B.sales,ownerOf(code)||code,todayISO(C),C.R.RULES),C.R.RULES);}
function buyerProfile(C,prod,code){
  const R=C.R.PROFILE_RULE, DAY=86400000, now=C.today.getTime();
  const rows=pSales(C.B,prod).filter(s=>POSITION_ENGINE.ownsCode(code,s.customer)&&pbPriced(s)&&s.date&&s.total>0&&s.qty>0);
  if(!rows.length)return null;
  const times=rows.map(s=>new Date(s.date).getTime()).sort((a,b)=>a-b);
  const tenure=(now-times[0])/DAY, sinceLast=(now-times[times.length-1])/DAY;
  const perMonth=rows.length/(Math.max(tenure,R.spanFloorDays)/30.44);
  const unitsPerMonth=rows.reduce((a,s)=>a+s.qty,0)/(Math.max(tenure,R.spanFloorDays)/30.44);   /* the drift's volume signal */
  const smallShare=rows.filter(s=>s.qty<=R.smallUpTo+0.0001).length/rows.length;
  const bigShare=rows.filter(s=>s.qty>=R.bigFrom-0.0001).length/rows.length;
  const frequent=perMonth>=R.frequentPerMonth, small=smallShare>=R.smallShare, bigger=bigShare>=R.biggerShare;
  const loyal=rows.length>=R.loyalOrders&&sinceLast<=R.loyalWithinDays;
  const rare=perMonth<R.rarePerMonth||sinceLast>R.rareAfterDays;
  const name=rows.length===1?'one-off'
    :small?(frequent?'small and often':'small and rare')
    :bigger?(frequent?'large and regular':'rare and large')
    :frequent?'consistent mid':'occasional mid';
  return {name,orders:rows.length,tenureDays:Math.round(tenure),sinceLastDays:Math.round(sinceLast),
    perMonth:+perMonth.toFixed(2),unitsPerMonth:+unitsPerMonth.toFixed(2),smallShare:+smallShare.toFixed(2),bigShare:+bigShare.toFixed(2),
    frequent,small,bigger,loyal,rare};
}
function driftBook(C,p){const R=C.R.TIER_RULE[p];return !!(R&&R.drift);}
/* a book that takes Their %, a Set Price or a stated board carrying `pct` (the engine's pctBook) */
function pctBook(C,p){return PRICING_ENGINE.pctBook(C.R.TIER_RULE[p]);}
function driftSignals(C,prod,code){
  const who=ownerOf(code)||code,pf=buyerProfile(C,prod,who),RU=C.R.RULES;
  const dl=POSITION_ENGINE.payDelays(C.B.sales,who,todayISO(C),RU),settled=dl.filter(x=>!x.open),open=dl.filter(x=>x.open);
  const lt=lateOf(C,who);
  const wo=C.B.sales.filter(s=>POSITION_ENGINE.ownsCode(who,s.customer)).reduce((a,s)=>a+POSITION_ENGINE.txWrittenOff(s),0);
  return {settled:settled.length,onTime:settled.filter(x=>x.days<=RU.holdDays).length,
    perMonth:pf?pf.perMonth:0,unitsPerMonth:pf?pf.unitsPerMonth:0,orders:pf?pf.orders:0,sinceLastDays:pf?pf.sinceLastDays:null,
    late:!!lt.on,lateLong:!!(lt.on&&lt.why==='long'),writtenOff:+wo.toFixed(2),
    overdueDays:open.reduce((m,x)=>Math.max(m,x.days-RU.holdDays),0)};
}
/* HIS DECISION: THE FIGURE THAT PRICES IS THE % LIFT HE HOLDS, OR NOUGHT. `d` is that figure (-0.3 to +0.3) and nothing automatic reaches it:
   `auto`, `G` and `B` are the record's reading (autoDrift) kept for the card, and the suggestion is suggestOf below. */
function driftOfNow(C,p,code){
  const R=C.R.TIER_RULE[p];if(!PRICING_ENGINE.pctBook(R))return null;
  /* the held figure is judged on this book's own range (read as it stands, the switch's carry-over booked and gone) */
  const who=ownerOf(code)||code,h=(C.B.tierOf[who]||{})[p],tier=PRICING_ENGINE.tierAt(R,h),hand=PRICING_ENGINE.markPct(h,R);   /* a tier he placed them on reads as its own %, and `tier` names it */
  const sig=driftSignals(C,p,who),a=PRICING_ENGINE.autoDrift(sig,R.auto);
  return Object.assign({},a,{auto:a.d,hand:hand,d:hand!=null?hand:0,sig:sig},tier?{tier:tier.k}:{});
}
/* what the price is struck on: the tier where he placed them on one, so the guard between the tiers holds, else their % */
function markOf(dr){return dr?dr.tier||dr.d:0;}
function driftOf(C,p,code){return viaMemo(C,'drift|'+(ownerOf(code)||code)+'|'+p,()=>driftOfNow(C,p,code));}
/* THE SUGGESTED % LIFT: the engine's suggestPct over the record's signals and the rate each of the customer's
   last S.recent salt sales paid over the Set Price rate at that sale's size (today's Set Price, the cost being today's). Prices nothing. */
function suggestOf(C,p,code){
  const R=C.R.TIER_RULE[p];if(!R||!R.drift||(driftOf(C,p,code)||{}).tier)return null;   /* a customer on a tier is suggested no % */
  return viaMemo(C,'suggest|'+(ownerOf(code)||code)+'|'+p,()=>{
    const who=ownerOf(code)||code,S=R.suggest||{},K=cost(C,p),P=policy(C,p,true);   /* the plain Median, his points in, the day's move out */
    /* a sale he let stand outside the band as a one-off (row.oneOff) is left out of the evidence */
    /* a sale at the price test's size inside its weeks paid the test, not their place, so the evidence leaves it out */
    const T=R.band&&R.test&&R.test.from?R.test:null,tEnd=T?testEnd(C,p):null,inTest=x=>T&&Math.abs(+x.qty-+T.q)<0.009&&String(x.date)>=T.from&&String(x.date)<tEnd;
    const rows=pSales(C.B,p).filter(x=>POSITION_ENGINE.ownsCode(who,x.customer)&&pbPriced(x)&&!x.oneOff&&x.date&&x.total>0&&x.qty>0&&!inTest(x))
      .sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0).slice(-(+S.recent||5));
    /* each sale against its own day's Set Price and band, so a sale that paid the dynamic Median's scale reads at its place */
    const ratios=rows.map(x=>{const set=PRICING_ENGINE.quoteAt(x.qty,K,policyOnDay(C,p,P,String(x.date)),0);return set>0?(POSITION_ENGINE.txGoods(x)/x.qty)/(set/x.qty):null;}).filter(v=>v!=null);
    /* on a band each of those sales is also placed on it at its own size (the engine's bandPct between today's -100% post, Median and
       Ceiling; the -100% post is the low curve on his three curves, else the Floor) */
    const places=R.band?rows.map(x=>{const w=PRICING_ENGINE.driftAt(x.qty,K,policyOnDay(C,p,P,String(x.date)),0);return w&&w.set>0?PRICING_ENGINE.bandPct(POSITION_ENGINE.txGoods(x),w.low!=null?w.low:w.floor,w.set,w.ceiling):null;}).filter(v=>v!=null):null;
    return PRICING_ENGINE.suggestPct(driftSignals(C,p,who),ratios,S,R.auto,Object.assign({},PRICING_ENGINE.liftRange(R),places?{places:places}:{}));
  });
}
/* ============ HIS WORD: ALIGN THEIR % TO THE LAST PURCHASE ("Then, align their % back into each Customers"; his pick of
   the plan the same day, "Build both as planned") ============
   A customer's reading is the place on the band that gives what they paid for their newest normally priced order, at that order's size, on his
   points as they stand today, at the level of the order's own day (levelOn). Nothing here sets a %: Salt Admin lists the readings, he ticks
   customers, and one tierset entry he approves carries them (src/maker-inputs.js makerAlign). */
/* the level a day stood at: from the dynamic's since that day's scale; before it, from the market's since, that day's move and that day's price
   test; before both, none. One walk to the dynamic's eve serves every day before it. */
function levelOn(C,p,t){return viaMemo(C,'level|'+p+'|'+t,()=>{
  if(dynamicOn(C,p,t))return {dynamic:{f:dynamicOf(C,p,t).f}};
  const D=dynamicRule(C,p),end=D?addDays(D.since,-1):(C.today?todayISO(C):t);
  const w=marketRule(C,p)?viaMemo(C,'walkTo|'+p+'|'+end,()=>marketWalk(C,p,end)):null;
  const e=w&&(w.log||[]).filter(x=>x.day===t)[0],k=e&&e.on&&Math.abs(e.k)>1e-9?e.k:null,tt=testOn(C,p,t);
  return Object.assign({},k!=null?{market:k}:{},tt?{test:{q:tt.q,rm:tt.rm}}:{});
});}
/* ONE CUSTOMER'S READING, null for a partner, a customer with no such order and a book with no align rule.
   `fits` is the run of whole % that give the paid price, its two ends, and `to` the % offered: their own where it is in the run, else the nearest in
   it, a multiple of 5 where the run holds one. `state`: 'keep' (their % gives it already, or the % offered stands a point from it), 'move', 'none' (no % gives it: paid
   under the band's lowest, over its Ceiling, or a sum that falls between two steps of the %), and 'look', where the order's own stamps say the day cannot be read back, so nothing is offered:
   `why` 'median' when the Median stamped on the order (medRM) is not the day's on his points as they stood that day or as it began; 'card' when
   they paid the card stamped on the order (listRM) and their % today does not give that card on the day's own curve, so either their % is newer
   than the order or the day does not rebuild. `old` marks an order dated before the rule's `from`, his reset of every Their %. */
function alignOf(C,p,code){
  const R=C.R.TIER_RULE[p],A=R&&R.band&&R.align;if(!A||!A.from||!PRICING_ENGINE.pctBook(R))return null;
  const who=ownerOf(code)||code;
  return viaMemo(C,'align|'+who+'|'+p,()=>{
    if(isPartner(C,who)||(driftOf(C,p,who)||{}).tier)return null;   /* a customer on a tier is not read back to a % */
    /* the evidence is suggestOf's: a booked order priced the normal way, a one-off he let stand outside the band left out; the newest by its date,
       the later row of a day. One more is left out here (Fable's review L2): a sale a reward covered (coverUnits), which paid a lower margin he
       marked for that sale alone, never their place */
    const s=pSales(C.B,p).filter(x=>POSITION_ENGINE.ownsCode(who,x.customer)&&pbPriced(x)&&!x.oneOff&&!(+x.coverUnits>0)&&x.date&&x.total>0&&x.qty>0)
      .sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0).pop();
    if(!s)return null;
    const d=String(s.date),q=+s.qty,paid=POSITION_ENGINE.txGoods(s),K=cost(C,p),P=policy(C,p,true),L=levelOn(C,p,d),g=PRICING_ENGINE.liftRange(R);
    const dr=driftOf(C,p,who),cur=Math.round((dr&&typeof dr.d==='number'&&isFinite(dr.d)?dr.d:0)*100);
    const quote=(Pol,i)=>{const v=PRICING_ENGINE.quoteAt(q,K,Pol,i/100);return v!=null&&isFinite(v)?v:null;};
    const gives=(Pol,i)=>{const v=quote(Pol,i);return v!=null&&Math.abs(v-paid)<0.01;};
    /* a quote never falls as the % rises (test/align.mjs A2 holds it across the band), so the run is found by halving, about sixteen quotes a
       customer where a walk of the whole band took 201: the first % that reaches the paid price, and the first % past it */
    const Pt=Object.assign({},P,L),lo0=Math.round(g.min*100),hi0=Math.round(g.max*100);
    const firstAt=ok=>{let a=lo0,b=hi0+1;while(a<b){const m=Math.floor((a+b)/2),v=quote(Pt,m);if(v!=null&&ok(v))b=m;else a=m+1;}return a;};
    const from=firstAt(v=>v>paid-0.01),past=firstAt(v=>v>=paid+0.01),fits=from<past?[from,past-1]:null;
    const inFit=!!fits&&cur>=fits[0]&&cur<=fits[1],f0=fits?Math.ceil(fits[0]/5)*5+0:0,f1=fits?Math.floor(fits[1]/5)*5+0:0;
    const to=!fits?null:inFit?cur:cur<fits[0]?(f0<=f1?f0:fits[0]):(f0<=f1?f1:fits[1]);
    /* the order's own stamps, where it carries them at this size: the Median then (medRM) and their card then (listRM), the drafter's */
    const stamp=(v,sq)=>+v>0&&isFinite(+v)&&Math.abs(+sq-q)<=0.0004?+v:null,med=stamp(s.medRM,s.medQty),list=stamp(s.listRM,+s.listQty>0?s.listQty:q);
    /* the day's own curves: his points as of the day, and as the day began (the same curve where no point is dated the day itself) */
    const own=[false,true].map(b=>Object.assign({},P,{tierRule:ruleOn(C,p,d,b)},L));
    const setAt=Pol=>{const w=PRICING_ENGINE.driftAt(q,K,Pol,0);return w?w.set:null;};
    const then=med==null?own[0]:own.filter(Pol=>Math.abs(setAt(Pol)-med)<0.01)[0]||null;
    const paidCard=list!=null&&Math.abs(list-paid)<0.01;
    /* kept where the % offered stands a point from theirs: a move of one point is no entry worth his Approve. It is measured to the % offered, never
       to the run's near end (Fable's review L1 asked which): beside a run that holds a multiple of 5 further in, a customer a point outside it is
       offered that multiple, a move that makes their % give what they paid */
    const state=!fits?'none':inFit||Math.abs(to-cur)<=1?'keep':!then||(paidCard&&!gives(then,cur))?'look':'move';
    return Object.assign({state:state,cur:cur,to:to,fits:fits,rid:s.rid||null,date:d,qty:q,paid:+paid.toFixed(2),old:d<String(A.from)},
      list!=null?{list:list}:{},state==='look'?{why:!then?'median':'card'}:{},s.customer!==who?{on:s.customer}:{});
  });
}
/* every customer's reading on a book that aligns, by code; null on any other book */
function alignMap(C,p,ids){
  const R=C.R.TIER_RULE[p];if(!R||!R.band||!R.align||!R.align.from||!PRICING_ENGINE.pctBook(R))return null;
  const out={};(ids||tierCustomers(C)).forEach(id=>{const a=alignOf(C,p,id);if(a)out[id]=a;});return out;
}
function tierCustomers(C){
  const rev={};
  /* a reward unit (rewardOf) is not revenue, so it moves no customer up the list the cards are drawn in */
  C.B.sales.forEach(s=>{const o=ownerOf(s.customer);if(!o||!isPerson(o)||s.rewardOf||!(s.total>0)||POSITION_ENGINE.txStat(s).order==='Cancelled')return;rev[o]=(rev[o]||0)+s.total;});
  const rest=C.B.roster.map(ownerOf).filter((id,i,a)=>a.indexOf(id)===i&&isPerson(id)&&!(id in rev));   /* a supplier is carded too, so Order for them prices salt for it */
  return Object.keys(rev).sort((a,b)=>rev[b]-rev[a]).concat(rest);
}
function cost(C,p){const o=C.over||{cost:null,shrink:null};return viaMemo(C,'pxCost|'+p+'|'+o.cost+'|'+o.shrink,()=>PRICING_ENGINE.costStack(inputs(C,p)));}
/* a named customer's price at any size: a partner his own schedule, never under COGS; a stated board the board; a drift book the Set Price moved by their drift */
function cardQuote(C,p,code,q){
  if(!(q>0))return null;
  const o=C.over||{cost:null,shrink:null},K=cost(C,p),P=policy(C,p);   /* the policy's rule is his points over the rule's, and it carries the day's move */
  if(isPartner(C,code))return PRICING_ENGINE.quoteAt(q,K,P,'partner');   // a partner pays his schedule, never under COGS (the engine's partnerTotal); the Floor before
  const row=viaMemo(C,'tierAt|'+p+'|'+q+'|'+o.cost+'|'+o.shrink,()=>PRICING_ENGINE.fiveTierAt(q,K,P));
  if(row&&row.fixed){const dr=pctBook(C,p)?driftOf(C,p,code):null;return PRICING_ENGINE.quoteAt(q,K,P,markOf(dr));}
  if(row&&row.drift){const dr=driftOf(C,p,code);return PRICING_ENGINE.quoteAt(q,K,P,markOf(dr));}
  return null;}
/* a partner's order for a friend at any size, the middle price: quoteAt at nought, the Median Price on a drift book and
   the board's own price on a stated board (the pricing engine's friendAt reads the same off the snapshot) */
function friendQuote(C,p,q){
  if(!(q>0))return null;
  const v=PRICING_ENGINE.quoteAt(q,cost(C,p),policy(C,p),0);return v!=null&&isFinite(v)&&v>0?v:null;}

/* a book's moved figures, the Worker's road: the walk is made here, and nothing else is read */
function ctxFor(B,R,prod,today,over){
  const C0={B,R,today,over,memo:B.memo,W:{buyUnits:0,selfUse:0,wavgBuy:0,stockCost:null}};   /* S5b: B.memo, when a caller gives one (engine/book-inputs.mjs), is the render's cache of the page */
  return {...C0,W:POSITION_ENGINE.walk(posInputs(C0,prod))};
}
function figuresOf(C,prod){
  const W=C.W,cost=PRICING_ENGINE.costStack(inputs(C,prod)),P=policy(C,prod),sizes=sizesFor(C,prod),floors={};
  sizes.forEach(q=>{floors[q]={floor:PRICING_ENGINE.floorTotal(q,cost,P)};});
  return {stockCost:W.stockCost, replCost:replCost(C,prod), inputs:{cost:inputs(C,prod),policy:P}, sizes, floors,
    rungs:shSizes(C,prod), ladder:fiveTiers(C,prod,cost)};
}
function figures(B,R,prod,today,over=null){return figuresOf(ctxFor(B,R,prod,today,over),prod);}

/* the snapshot's pricing part for every book, as tools/book.mjs pricingSnapshot() reads it off the page: figures to four places,
   the ladder as the price list carries it, every customer's card at the shown sizes, and on a drift book each one's drift */
function pricing(B,R,today,over=null){
  const r4=v=>(typeof v==='number'&&Number.isFinite(v))?+v.toFixed(4):null, out={};
  for(const p of B.prodOrder){
    const C=ctxFor(B,R,p,today,over),f=figuresOf(C,p),ids=tierCustomers(C),floors={};
    Object.keys(f.floors).forEach(q=>{floors[q]={floor:r4(f.floors[q].floor)};});
    const cards={};
    ids.forEach(id=>{const r=[];shownSizes(C,p).forEach(q=>{const x=cardQuote(C,p,id,q);if(x!=null&&isFinite(x))r.push([q,x]);});if(r.length)cards[id]=r;});
    let lift=null,suggest=null;
    if(pctBook(C,p)){lift={};suggest=driftBook(C,p)?{}:null;ids.forEach(id=>{if(isPartner(C,id)){lift[id]='partner';return;}const d=driftOf(C,p,id);if(d&&typeof d.d==='number'&&isFinite(d.d))lift[id]=markOf(d);const g=suggestOf(C,p,id);if(g&&suggest)suggest[id]={pct:g.pct,why:PRICING_ENGINE.suggestWhy(g).join(', ')};});}
    out[p]=Object.assign({stockCost:r4(f.stockCost), replCost:r4(f.replCost), floors, inputs:f.inputs, sizes:f.sizes, rungs:f.rungs,
      ladder:(f.ladder||[]).map(r=>Object.assign({q:r.q,prices:r.prices,fixed:!!r.fixed},r.drift?{drift:true}:{})), cards, partners:B.partners.slice()},
      lift?{lift,suggest}:{},
      /* the day's market move, its reason and his switch, for the drafter, Salt Admin and the price list's reader */
      /* from its since the day's 1 unit and the scale every size takes ride with it, for Salt Admin */
      (m=>m?{market:Object.assign({day:m.day,k:m.k,on:m.on!==false&&!m.before,why:marketWhy(m)},m.dynamic?{dynamic:dynamicSaid(m.dynamic)}:{})}:{})(marketOf(C,p)),
      /* every regular's habit (the price band's version 3), for Accept's win-back and the publish's reminder; nothing prices from it */
      (hs=>hs.length?{habits:habitMap(hs,C,p)}:{})(habits(C,p)),
      /* each customer's reading off their newest order, for Salt Admin's list; nothing prices from it */
      (al=>al?{align:al}:{})(alignMap(C,p,ids)),
      /* the day's price test, said beside the market move wherever a reader prints it (Fable) */
      (t=>t?{test:{q:t.q,rm:t.rm,week:t.week,weeks:t.weeks,from:t.from}}:{})(testOf(C,p)),
      /* and the new-buyer line, eight weeks by road */
      (nb=>nb?{buyers:nb}:{})(newBuyers(C,p)));
  }
  return out;
}

return {pSales,pPurch,openingFor,countedFor,posInputs,stockCost,hiddenFor,setPricesFor,sizesFor,shownSizes,shSizes,ladderFor,
  latestLot,meanLotQty,priceLockState,delShare,avgDelivery,replRate,replCost,quoteRate,freightRate,leakCharge,shrinkRate,nrsShare,floorShrink,creditShare,demandPerOrder,heldBefore,
  inputs,policy,fiveTiers,figures,
  ruleFor,shelfAt,marketCover,marketPace,marketWalk,marketOf,marketK,marketHeat,marketWhy,marketReplay,priceReading,marketScore,switchOn,
  dynamicRule,dynamicOn,dynamicOf,dynamicLimit,dynamicCentre,dynamicSaid,policyOnDay,lotBlend,coverOn,coverUsual,rampRM,dynamicWhy,
  habitOf,habits,habitMap,sizeWarn,winBack,newBuyers,testOf,testEnd,testReading,calendarLift,
  ownerOf,isResellAcct,isPerson,pbPriced,isPartner,lateOf,buyerProfile,driftBook,pctBook,driftSignals,driftOfNow,driftOf,markOf,suggestOf,levelOn,alignOf,alignMap,tierCustomers,cost,cardQuote,friendQuote,pricing};
})();

export default twin("B", "snapshot", SNAPSHOT_ENGINE);
