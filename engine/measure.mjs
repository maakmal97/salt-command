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
return {median,leadTally,vendorLead,leadDefault};
})();

export default MEASURE_ENGINE;
