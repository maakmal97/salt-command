/* engine/position.mjs: THE POSITION ENGINE, OUT OF THE DESK (move 1 of the rebuild, session 2).
 *
 * ONE DEFINITION of the transaction model and the ledger walk. The row helpers (what a row has
 * paid, delivered, deferred, pending, its state and its dates; what a lot has received and paid;
 * the ageing ladder) are the desk's own text, lifted verbatim. The walk is recompute() with the
 * globals it set turned into the fields of a record, and the facts it read turned into an input
 * record the desk gathers in posInputs(). Cover, the commitments and the phone's row shape follow.
 *
 * The desk keeps every name as a one-line wrapper, so its hundreds of call sites are untouched.
 * Inlined into master/salt_command.html by `node tools/engine.mjs --sync`; CI proves the copy is
 * this file. See engine/pricing.mjs for the rules of the shape, which are the same here. */
/* the rule tables, for COST_MIN (latestCogs). Written exactly so, the one form tools/engine.mjs drops: in the master the
   rules block's PRICING_RULES is the global of the same name. Another name (RULES, say) would bind the master's other table. */
import PRICING_RULES from "./rules.mjs";
import { twin } from "./wasm.mjs";
const POSITION_ENGINE=(function(){
function stockCountEntry({at,product,date,qty}){
  return {at,type:'COUNT',party:'stock count',qty,total:null,status:'count',
    raw:'Stock count: '+qty+' unit '+product+' on hand on '+date,
    payload:{mode:'count',product,direction:null,party:null,date,qty,total:null,cash:null,kg:qty,
      assoc:null,downstream:null,kind:null,orderCode:null,linkTo:null,note:null}};
}
function rewardMargin({id,refs=[],sales=[],averageCost=0}){
  const mine={margin:0,n:0},intro={margin:0,n:0};
  sales.forEach(s=>{
    if(s.loyal)return;   /* the loyalty unit is its own gift, never charged against a reward */
    const st=txStat(s).order;
    if(st==='Default'||st==='Pending'||st==='Cancelled'||s.cancelled)return;
    const owner=ownerCode(s.customer),part=owner===id?mine:refs.includes(owner)?intro:null;
    if(!part)return;
    if(s.goodwill){
      if(!s.rebate)part.margin-=(s.qty||0)*txUnitCost(s,averageCost);
      return;
    }
    let rm=s.total||0,q=s.qty||0;
    if(s.rebate){
      rm=Math.max(0,rm-(+s.settledRM||0));
      q=Math.max(0,q-(s.rebateKg!=null?+s.rebateKg:(s.qty||0)));
      if(rm<0.009&&q<1e-9)return;
    }
    part.margin+=rm-q*txUnitCost(s,averageCost);part.n++;
  });
  mine.margin=+mine.margin.toFixed(2);intro.margin=+intro.margin.toFixed(2);
  return {mine,intro,total:+(mine.margin+intro.margin).toFixed(2)};
}
function rewardUnits(total,unit){
  if(unit==null)return {earned:0,toNext:null};
  const earned=Math.max(0,Math.floor(total/unit));
  return {earned,toNext:+((earned+1)*unit-total).toFixed(2)};
}
/* THE ASSOCIATE REWARD STEPS WITH LANDED COST (salt only). From the switch, REWARD.stated.salt.associate
   carries times (10) and since; an associate opens on a STATED position at the switch, REWARD_OPEN in the book (his answer to Ask 3:
   nothing they hold or see moves), {earned, share, upTo, on, pend}: the units the old count had earned, the share of the next one,
   the last sales rid the old count could read, the day it was taken, and any row of theirs that was Pending then (the old count
   read none of those, so they count here once paid). From there a row counts when it is PAID IN FULL by any road (txDates.fullPaid,
   on its pOn), in pOn then rid order, its margin the goods less its units at the row's own cost, the paid part of a row the reward
   part settled; a gift's cost comes off on the day it is handed over in full; a redemption, a reward row and a written-off row count
   nothing; the party's own code and -R account only (Ask 1: an introduction no longer counts). Each time progress reaches the step,
   times the latestCogs rate ON THAT DAY, one unit is earned and the step comes off; a row stamped rwdStep at Accept is measured at
   the lesser of that and the day's, so a lot landing after Accept never breaks the promise. With COGS fallen and nothing paid, next
   holds at 1 and the next paid row earns. given is what their own price (listRM, the drafter's stamp) came to over the goods since
   the last crossing: his information, never a price. null when the scheme states no step. */
function rewardRid(rid){const m=/(\d+)/.exec(String(rid==null?'':rid));return m?+m[1]:-1;}
function rewardScheme(book,product='salt'){
  const R=(book&&book.state||{}).REWARD,S=R&&R.stated&&R.stated[product],A=S&&S.associate||{};
  return +A.times>0&&typeof A.since==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(A.since)?{times:+A.times,since:A.since}:null;
}
function rewardStep(purchases,day,times){
  const lc=latestCogs(purchases,day||undefined);
  return lc&&lc.rate>0?{rate:+lc.rate,step:+(lc.rate*times).toFixed(2)}:null;
}
/* the switch's rid: the newest the count read when the openings were taken (the least upTo of them, a later opening being a party who became an
   associate since); null before the switch */
function rewardCut(book){
  const ups=Object.values((book&&book.state||{}).REWARD_OPEN||{}).map(o=>o&&typeof o.upTo==='string'?rewardRid(o.upTo):null).filter(n=>n!=null&&n>=0);
  return ups.length?Math.min(...ups):null;
}
/* R3, THE FIRST WEEK (plan version 6): a referee's orders in the `days` (7) after their account opens
   count toward their introducer's step, as the associate's own buying does, once paid in full. The link is an INTRODUCTIONS entry with a
   window, {by, customer, since, days}, filed by the fold at an Add ID naming its introducer, `since` the day it booked (the account binds in
   that run); an entry with no since is the declared network, read by the old count and the map alone. The first windowed entry naming a
   customer is their one link (the fold files no second). A row is in the week by its own date (the Pending day, or his on-the-spot day). */
const R3_DAYS=7;
function r3Link(state,code){
  const owner=ownerCode(code);
  return (state&&state.INTRODUCTIONS||[]).find(e=>e&&typeof e.by==='string'&&typeof e.customer==='string'&&ownerCode(e.customer)===owner&&e.by!==owner
    &&typeof e.since==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(e.since)&&+e.days>0)||null;
}
/* the first day outside the week */
function r3Until(link){return new Date(Date.parse(link.since+'T00:00:00Z')+Math.round(+link.days)*864e5).toISOString().slice(0,10);}
function r3In(link,day){return !!link&&typeof day==='string'&&day>=link.since&&day<r3Until(link);}
/* the associate a row counts for in its referee's first week, or null: their introducer, an associate with an opening on the book (a departed
   one keeps it, as their own rows wait on their return in rewardAccount) */
function r3Of(book,s){
  const state=book&&book.state||{};
  if(!s||typeof s.customer!=='string')return null;
  const link=r3Link(state,s.customer);
  if(!link||!r3In(link,s.date))return null;
  if(!((state.REWARD_OPEN||{})[link.by]&&rewardIsAssociate(state,book.sales||[],link.by)))return null;
  /* a row dated on or after its introducer's stand-down counts for nobody's step (standDown) */
  const off=standDown(book.sales,link.by);
  return off&&s.date>=off?null:link.by;
}
/* HIS DECISION: A PARTNER'S ROW COUNTS TOWARD HIS REWARD ONLY OVER THE DAY'S MEDIAN. From the scheme's partner.since (REWARD.stated.salt
   .partner, a day), a row read for a partner (his own, his -R resale, or a referee's in its first week for him, on its own stamp) counts only when its
   goods sit STRICTLY over the Median stamped on it at its own size (medRM, medQty: the drafter's stamp, the pricing engine's medianAt); at the Median
   exactly it counts nothing. A row dated before the day stands, and so does an undated row, an old one; a row dated on or after it with no stamp, or a
   stamp at another size, counts nothing (fail closed). partnerGate is null when the scheme names no day or the party is no partner, and overMedian
   then passes every row.
   HIS DECISION: A PARTNER'S ORDER FOR A FRIEND IS AT THE MEDIAN, AND COUNTS AT IT. From the scheme's partner.friend (a day, friendDay),
   a row on his own -R account (friendRow: the bucket's owner is the partner himself, dated on or after that day) counts AT OR OVER the Median
   stamped on it at its size; his own rows and a referee's stay strictly over it. With no friend day named, every row reads as before. */
const DAY_RE=/^\d{4}-\d{2}-\d{2}$/;
function friendDay(state){
  const R=state&&state.REWARD,P=R&&R.stated&&R.stated.salt&&R.stated.salt.partner;
  return P&&typeof P.friend==='string'&&DAY_RE.test(P.friend)?P.friend:null;
}
function partnerGate(book,id){
  const state=book&&book.state||{},R=state.REWARD,P=R&&R.stated&&R.stated.salt&&R.stated.salt.partner;
  if(!P||typeof P.since!=='string'||!DAY_RE.test(P.since))return null;
  return (state.partners||[]).includes(id)?{since:P.since,friend:friendDay(state),id}:null;
}
function friendRow(gate,row){
  return !!gate&&!!gate.friend&&!!row&&isBucket(row.customer)&&ownerCode(row.customer)===gate.id&&typeof row.date==='string'&&row.date>=gate.friend;
}
function medStamped(row){return !!row&&+row.medRM>0&&Math.abs(+row.medQty-+row.qty)<=0.0004;}
function overMedian(gate,row){
  if(!gate)return true;
  if(!row||typeof row.date!=='string'||!row.date||row.date<gate.since)return true;
  if(friendRow(gate,row))return medStamped(row)&&+row.total>=+row.medRM-0.005;
  return medStamped(row)&&+row.total>+row.medRM+0.005;
}
function rewardWalk(book,id,today){
  const product='salt',state=book&&book.state||{},scheme=rewardScheme(book,product);
  if(!scheme)return null;
  const open=(state.REWARD_OPEN||{})[id];
  if(!open||!Number.isFinite(+open.earned)||!Number.isFinite(+open.share)||typeof open.upTo!=='string')
    return {error:'This associate has no reward opening on the book.'};
  const purchases=(book.purchases||[]).filter(p=>(p.product||'salt')===product);
  const opening=state.PROD_OPENING&&state.PROD_OPENING[product]||{qty:0,costPerKg:null};
  const lots=purchases.filter(p=>!p.defaulted&&poRecvUnits(p)>0.0001);
  const buyUnits=lots.reduce((n,p)=>n+poRecvUnits(p),0),buyRM=lots.reduce((n,p)=>n+poRecvUnits(p)*poRate(p),0);
  const openUnits=opening.costPerKg!=null?(+opening.qty||0):0;
  const averageCost=buyUnits+openUnits>0?(buyRM+openUnits*(+opening.costPerKg||0))/(buyUnits+openUnits):0;
  const upTo=rewardRid(open.upTo),pend=new Set(Array.isArray(open.pend)?open.pend:[]),on=open.on||scheme.since;
  /* from an associate's stand-down (standDown) no row counts toward their step, so what they hold stands */
  const off=standDown(book.sales,id);
  const rows=[],gate=partnerGate(book,id),gated=[],unstamped=[],gatedFriend=[];
  (book.sales||[]).forEach(s=>{
    /* R3: a referee's first-week order counts here as their own would, a priced order only, with no stamp of theirs: no promise was made to this
       associate at its Accept, and what he gave under the referee's price is not netted off this associate's unit (Fable's review) */
    const r3=s&&ownerCode(s.customer)!==id&&r3Of(book,s)===id?ownerCode(s.customer):null;
    if(r3){
      if((s.product||'salt')!==product||s.rewardOf||s.loyal||s.goodwill||!(rewardRid(s.rid)>upTo)||s.cancelled||s.defaulted)return;
      s={...s,rwdStep:null,rwdRate:null,listRM:null};
    }else{
    if(!s||(s.product||'salt')!==product||ownerCode(s.customer)!==id||s.rewardOf||s.loyal)return;
    if(!(rewardRid(s.rid)>upTo||pend.has(s.rid))||s.cancelled||s.defaulted)return;
    if(r3Of(book,s))return;   /* their own row inside a first week of theirs counts for their introducer, once */
    }
    const d=txDates(s);let day,margin;
    if(s.goodwill){
      if(s.rebate||!d.full||!d.dOn)return;
      day=d.dOn;margin=-(+s.qty||0)*txUnitCost(s,averageCost);
    }else{
      if(!d.fullPaid||!d.pOn)return;
      let rm=+s.total||0,q=+s.qty||0;
      /* a partner's row counts only over the day's Median (partnerGate, overMedian); goodwill rows above are no price and stand */
      if(!overMedian(gate,s)){(medStamped(s)?gated:unstamped).push(s.rid);if(medStamped(s)&&friendRow(gate,s))gatedFriend.push(s.rid);return;}
      if(s.rebate){rm=Math.max(0,rm-(+s.settledRM||0));q=Math.max(0,q-(s.rebateKg!=null?+s.rebateKg:q));if(rm<0.009&&q<1e-9)return;}
      const uc=txUnitCost(s,averageCost),held=+s.rwdRate>0&&+s.rwdRate<uc?+s.rwdRate:uc;   /* the Accept-day rate a promise was made at (rwdRate) */
      day=d.pOn;margin=rm-q*held;
    }
    if(off&&day>=off)return;
    rows.push({rid:s.rid,day,margin:+margin.toFixed(2),rwdStep:+s.rwdStep>0?+s.rwdStep:null,...(r3?{r3}:{}),
      given:s.listRM!=null&&!s.goodwill?Math.max(0,+((+s.listQty>0?+s.listRM*(+s.qty||0)/+s.listQty:+s.listRM)-(+s.total||0)).toFixed(2)):0});   /* at the row's size, as loyaltyWalk */
  });
  rows.sort((a,b)=>a.day<b.day?-1:a.day>b.day?1:rewardRid(a.rid)-rewardRid(b.rid));
  const first=rewardStep(purchases,on,scheme.times);
  const openRM=+((+open.share)*(first?first.step:0)).toFixed(2);
  let progress=openRM,given=0,counted=0;const crossings=[];
  rows.forEach(r=>{
    progress=+(progress+r.margin).toFixed(2);given=+(given+r.given).toFixed(2);counted=+(counted+r.margin).toFixed(2);
    const at=rewardStep(purchases,r.day,scheme.times);if(!at)return;
    const step=r.rwdStep!=null&&r.rwdStep<at.step?r.rwdStep:at.step;
    while(step>0&&progress>=step-0.005){progress=+(progress-step).toFixed(2);crossings.push({rid:r.rid,day:r.day,step,rate:at.rate,given});given=0;}
  });
  const now=rewardStep(purchases,today,scheme.times);
  return {earned:+open.earned+crossings.length,open:{earned:+open.earned,share:+open.share,upTo:open.upTo,on,rm:openRM},
    rows:rows.length,counted,progress,times:scheme.times,step:now?now.step:null,rate:now?now.rate:null,
    next:now&&now.step>0?Math.max(0,Math.min(1,+(progress/now.step).toFixed(4))):null,crossings,given,
    r3:{rows:rows.filter(r=>r.r3).length,by:rows.reduce((m,r)=>{if(r.r3)m[r.r3]=(m[r.r3]||0)+1;return m;},{})},...(gate?{gated,unstamped,gatedFriend}:{})};
}
/* what the count before the switch reads for a party, taken once and written
   into REWARD_OPEN by tools/reward-open.mjs at the switch, and by the fold the day a customer becomes an associate. earned is the old
   count's units (never what they hold: every unit taken stays netted at the reader), share its part of the next unit, never under
   nought; upTo the newest sales rid the count read, on the day, and pend the party's salt rows Pending then, which the old count
   read none of. */
function rewardOpening(book,id,on){
  const a=rewardAccount(book,id,'salt',{old:true});
  if(a.error&&!a.departed)return {error:a.error};
  const toNext=(a.earned+1)*a.hurdle-a.margin;
  const top=Math.max(0,...(book.sales||[]).map(s=>rewardRid(s&&s.rid)));
  const pend=(book.sales||[]).filter(s=>s&&s.rid&&(s.product||'salt')==='salt'&&ownerCode(s.customer)===id&&!s.cancelled&&!s.rewardOf
    &&txStat(s).order==='Pending').map(s=>s.rid);
  return {earned:a.earned,share:Math.max(0,Math.min(1,+(1-toNext/a.hurdle).toFixed(4))),upTo:'s'+top,on,...(pend.length?{pend}:{})};
}
function rewardAccount(book,id,product='salt',opts={}){
  const state=book.state||{},scheme=state.REWARD&&state.REWARD.stated&&state.REWARD.stated[product];
  const products=state.PRODUCTS||{},stated=Object.values(products).some(p=>p&&typeof p.reward==='boolean');
  if(stated&&!(products[product]||{}).reward||!scheme||!Number.isFinite(+scheme.margin)||+scheme.margin<=0)
    return {error:'This book has no configured reward.'};
  const allSales=book.sales||[],sales=allSales.filter(s=>(s.product||'salt')===product);
  const introductions=state.INTRODUCTIONS||[];
  const associate=rewardIsAssociate(state,allSales,id);
  const refs=new Set();
  if(associate){
    allSales.forEach(s=>{if(s.ref===id&&s.customer)refs.add(ownerCode(s.customer));});
    introductions.forEach(e=>{if(e&&e.by===id&&e.customer&&e.since==null)refs.add(ownerCode(e.customer));});   /* R3's windowed entries count in the walk alone */
  }
  const opening=state.PROD_OPENING&&state.PROD_OPENING[product]||{qty:0,costPerKg:null};
  const lots=(book.purchases||[]).filter(p=>(p.product||'salt')===product&&!p.defaulted&&poRecvUnits(p)>0.0001);
  const buyUnits=lots.reduce((n,p)=>n+poRecvUnits(p),0),buyRM=lots.reduce((n,p)=>n+poRecvUnits(p)*poRate(p),0);
  const openUnits=opening.costPerKg!=null?(+opening.qty||0):0;
  const averageCost=buyUnits+openUnits>0?(buyRM+openUnits*(+opening.costPerKg||0))/(buyUnits+openUnits):0;
  /* from the switch a customer's count stands where it stood, read on the rows it read then */
  const cut=!associate&&product==='salt'&&!opts.old&&rewardScheme(book,product)?rewardCut(book):null;
  const margin=rewardMargin({id,refs:[...refs],sales:cut==null?sales:sales.filter(s=>rewardRid(s.rid)<=cut),averageCost});
  const hurdle=associate?(+((scheme.associate||{}).margin)||+scheme.margin):+scheme.margin;
  let pooled=+(associate?margin.mine.margin+margin.intro.margin/(+((scheme.associate||{}).r3Hurdle)||1):margin.mine.margin).toFixed(2);
  let {earned}=rewardUnits(pooled,hurdle);
  /* from the switch an associate's units are the walk's, and a customer redeems nothing (kept by
     his answer to the loyalty plan's Ask 4): what they hold stays as it stands, read by no spend */
  const switched=product==='salt'&&!!rewardScheme(book,product)&&!opts.old;
  if(switched&&associate){
    const walk=rewardWalk(book,id);
    if(walk&&walk.error)return {error:walk.error};
    if(walk){earned=walk.earned;pooled=walk.progress;}
  }
  const applied=+sales.reduce((n,s)=>ownerCode(s.customer)===id
    ?n+(s.rebate?(s.rebateKg!=null?+s.rebateKg:(+s.qty||0)):0)+Math.max(0,+s.coverUnits||0):n,0).toFixed(2);
  const balance={earned,applied,held:+(earned-applied).toFixed(2),associate,margin:pooled,redeemable:associate||!switched,...(opts.old?{hurdle}:{})};
  return ((state.PEOPLE||{}).departed||[]).some(p=>p&&p.id===id)
    ?{...balance,departed:true,error:"A departed party's reward waits until they return."}:balance;
}
/* who the reward reads as an associate: appointed, an R2 or a ref of theirs on a sale, an introduction, or the R0 reseller */
function rewardIsAssociate(state,allSales,id){
  return (state.associates||[]).includes(id)
    ||allSales.some(s=>s.rev==='R2'&&ownerCode(s.customer)===id||s.ref===id)
    ||(state.INTRODUCTIONS||[]).some(e=>e&&e.by===id)
    ||!!(state.R0_NETWORK&&state.R0_NETWORK.reseller===id);
}
/* THE LOYALTY UNIT (salt only). From REWARD.stated.salt.loyal.since, a CUSTOMER earns one
   unit at cost for every `every` (20) salt units they buy AT OR ABOVE THEIR OWN PRICE, everyone starting at nought on since (Ask 7). A row
   counts its final qty, on its pOn, in pOn then rid order, when it is: (a) paid in full by any road (txDates.fullPaid); (b) at or above their
   price, its goods against listRM over listQty for its size (the drafter's stamp, re-stamped by the fold on an amendment), a row with no
   stamp counting nothing and a row under it counting none of its units (Ask 2); (c) not itself late, its own delay within the term; and (d)
   bought while they were not paused on pOn. Paused is a write-off of theirs dated on or before the day, for good (Ask 5), whether or not its
   goods went out, or the V5b2c rule over the delays as they stood that day: any late in the history and fewer than lateResetRepeat (3)
   payments on time since, a delay still open that day counting though it was settled later, a late on the same day pausing, and the row's
   own prompt payment counting in the run. A pause keeps progress and never resets it. A gift, a redemption, a reward or loyal row and a
   written-off row count nothing. Every `every` units crosses once; one big order may cross twice. An associate, a partner, a supplier and
   a -R bucket do not walk (Ask 1): they have the associate reward, or pay their partner price. Nothing prices from it. null before the switch. */
function loyalScheme(book){
  const R=(book&&book.state||{}).REWARD,L=R&&R.stated&&R.stated.salt&&R.stated.salt.loyal||{};
  return +L.every>0&&typeof L.since==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(L.since)?{every:+L.every,since:L.since}:null;
}
function loyalWho(book,id){
  const state=book&&book.state||{};
  if(!id||isBucket(id))return 'bucket';
  if((state.partners||[]).includes(id))return 'partner';
  if((book.purchases||[]).some(p=>p&&p.supplier&&ownerCode(p.supplier)===id))return 'supplier';
  if(rewardIsAssociate(state,book.sales||[],id))return 'associate';
  return '';
}
/* THE DAY A ROW WAS WRITTEN OFF, read by the loyalty walk and the snapshot's nrsShare alike: the
   fold's stamp, else the newest Correction on the row from its first handover, else the first handover plus the lock (`lock`, the
   caller's lockDays: the walk's from TERMS, the share's from RULES; 4 where none is passed), the order's own date only with none of
   those. `exact` is how nrsShare asks: no road stamps a sale, and by the newest Correction a later
   note on a written-off row would re-date it, while by the oldest a site order, whose handover is itself a Correction, would be
   written off on its handover day. So: the newest Correction whose own `was` names `defaulted` (the fold has written what a
   Correction changed, and a row written off again after being revived reads the later one), else the oldest
   Correction that moved no units and is not an undo (rows written off before the fold wrote `was`), else the lock. */
function writeOffDay(s,lock,exact){
  if(s.defaultedOn)return String(s.defaultedOn);
  const held=txHandSteps(s),first=held.length&&held[0].d?String(held[0].d):null;
  const corr=(s.amend||[]).filter(a=>a&&!a.undone&&a.kind==='Correction'&&a.date&&(!first||String(a.date)>=first));
  const days=rows=>rows.map(a=>String(a.date)).sort();
  if(exact){
    const set=days(corr.filter(a=>a.was&&Object.prototype.hasOwnProperty.call(a.was,'defaulted')));
    if(set.length)return set[set.length-1];
    const plain=days(corr.filter(a=>!(Math.abs(+a.kg||0)>0.0001)&&a.undoes==null));
    if(plain.length)return plain[0];
  }else{
    const steps=days(corr);
    if(steps.length)return steps[steps.length-1];
  }
  return first?dayIso(dayNo(first)+(lock!=null?+lock:4)):String(s.date||'');
}
/* THE STAND-DOWN (when CN3-WM and CR3-DAM were written off): an associate's standing ends on the day of
   their first written-off sale, on their own code or their resale account, the day writeOffDay reads exactly (the Correction whose `was`
   names `defaulted`); null while none is written off. Derived, never imported, so every later write-off of an associate stands them down
   the same way. From that day they are off the bench (the Desk's associateIds, Salt Admin's associateCodes), the associate credit cap and
   new resale, and their reward earns nothing (rewardWalk, r3Of); rewardIsAssociate still reads them as associates, so what they earned
   before the day is never counted again on the customer rule. */
function standDown(sales,id){
  let first=null;
  (sales||[]).forEach(s=>{
    if(!s||!s.defaulted||typeof s.customer!=='string'||ownerCode(s.customer)!==id)return;
    const d=writeOffDay(s,undefined,true);
    if(d&&(first==null||d<first))first=d;
  });
  return first;
}
function loyaltyWalk(book,id,today){
  const sch=loyalScheme(book);if(!sch)return null;
  const who=loyalWho(book,id);if(who)return {walks:false,why:who};
  const rules=(book.state||{}).TERMS||{},need=rules.lateResetRepeat!=null?+rules.lateResetRepeat:3,term=rules.holdDays!=null?+rules.holdDays:1;
  const mine=(book.sales||[]).filter(s=>s&&ownsCode(id,s.customer));
  /* the day of a write-off (Fable's review): the fold's stamp, else the newest Correction on the row from its first handover (the one that wrote it
     off, or one after it), else the first handover plus the lock, as payDelays dates one; the order's own date only with none of those */
  const lock=rules.lockDays!=null?+rules.lockDays:4;
  const offDay=s=>writeOffDay(s,lock);
  const offs=mine.filter(s=>s.defaulted).map(offDay).filter(Boolean).sort();
  /* why they are paused on a day: their delays as they stood that day, one settled later read as still open on it */
  const pausedOn=day=>{
    if(offs.length&&offs[0]<=day)return 'writeoff';
    const ds=payDelays(mine,id,day,rules).map(x=>{
      if(String(x.on)<=day)return x;
      const late=dayNo(day)-dayNo(x.d);
      return late>term?Object.assign({},x,{on:day,days:late,open:true}):null;
    }).filter(Boolean);
    const st=lateOffer(ds,rules);
    return st.late&&st.run<need?'late':'';
  };
  const rows=[];
  mine.forEach(s=>{
    if((s.product||'salt')!=='salt'||s.goodwill||s.rebate||+s.coverUnits>0||s.rewardOf||s.loyal||s.cancelled||s.defaulted)return;
    if(!s.date||s.date<sch.since)return;
    const d=txDates(s);if(!d.fullPaid||!d.pOn)return;
    rows.push({s,day:d.pOn});
  });
  rows.sort((a,b)=>a.day<b.day?-1:a.day>b.day?1:rewardRid(a.s.rid)-rewardRid(b.s.rid));
  let units=0,earned=0;const crossings=[],read=[];
  rows.forEach(({s,day})=>{
    const q=+s.qty||0,list=+s.listRM,lq=+s.listQty>0?+s.listQty:q;
    let why='';
    if(!(list>0)||!(q>0))why='unstamped';
    else if(txGoods(s)<list*q/lq-0.005)why='under';
    else if(txHandSteps(s).some(x=>!x.dated||!x.d))why='undated';   /* Fable's review: its lateness cannot be read */
    else why=pausedOn(day);   /* (c) and (d) at once: the row's own delay is among the day's, so a row paid late pauses itself */
    read.push({rid:s.rid,day,qty:q,counts:!why,why:why||null});
    if(why)return;
    units=+(units+q).toFixed(4);
    while(units>=sch.every-1e-9){units=+(units-sch.every).toFixed(4);earned++;crossings.push({rid:s.rid,day});}
  });
  const on=today||new Date(now()+8*36e5).toISOString().slice(0,10),why=pausedOn(on);
  return {walks:true,every:sch.every,since:sch.since,earned,units:+units.toFixed(2),next:Math.max(0,Math.min(1,+(units/sch.every).toFixed(4))),
    paused:!!why,why:why||null,crossings,rows:read};
}
/* THE MEDIAN GAP BETWEEN ORDER DATES (the desk's custCadence, moved here for Salt Admin's This customer card): over the priced
   rows handed in (W.pricedSales), the party's own code, and with merge their -R bucket too; null under two dates */
function cadenceOf(sales,id,merge){
  const ds=[...new Set((sales||[]).filter(s=>s&&(merge?ownsCode(id,s.customer):s.customer===id)&&!s.cancelled&&s.date).map(s=>s.date))].sort();
  if(ds.length<2)return null;
  const g=[];for(let i=1;i<ds.length;i++)g.push(Math.round((new Date(ds[i])-new Date(ds[i-1]))/86400000));
  const sorted=g.slice().sort((a,b)=>a-b);
  return {n:ds.length,med:sorted[Math.floor(sorted.length/2)],last:ds[ds.length-1],gaps:g};
}
function coverPlan({qty,free,ask,goods,cost}){
  if(!(qty>0)||!(free>0.009)||ask==null)return null;
  const gap=+(ask-goods).toFixed(2);
  if(!(gap>0.009)||!(cost>0))return null;
  const units=Math.floor(Math.min(free,gap/cost)*100)/100;
  return units>0?{free,ask,gap,cost,units,rm:+(units*cost).toFixed(2)}:null;
}
function rewardReservation(entry,book){
  const p=entry&&entry.payload;if(!p)return null;
  if(p.mode==='redeem')return {party:ownerCode(p.party),product:p.product||'salt',units:+p.qty||0};
  if(p.mode==='new'&&p.direction==='SELL'&&p.more&&+p.more.coverUnits>0)
    return {party:ownerCode(p.party),product:p.product||'salt',units:+p.more.coverUnits};
  if(p.mode==='amend'&&p.kind==='Correction'&&p.direction!=='BUY'&&p.fields){
    const row=(book.sales||[]).find(s=>p.rid?s.rid===p.rid:ovKey(s)===p.orderKey);
    if(!row||row.loyal)return null;   /* a loyalty unit is never read as a spend */
    const f=p.fields;
    const attribution=attributionOf(row);
    const terms={party:attribution.stream==='R2'?(attribution.downstream||null):row.customer,
      assoc:attribution.assoc,stream:attribution.stream,...f};
    const customer=terms.stream==='R2'&&terms.assoc?bookR2({},'customer',terms.assoc,null).customer
      :row.rev==='R2'&&!terms.assoc?terms.party||ownerCode(row.customer):terms.party||row.customer;
    const after={...row,...f,customer};
    const spent=s=>(s.rebate?(s.rebateKg!=null?+s.rebateKg:(+s.qty||0)):0)+Math.max(0,+s.coverUnits||0);
    const same=ownerCode(after.customer)===ownerCode(row.customer)&&(after.product||'salt')===(row.product||'salt');
    const units=Math.max(0,spent(after)-(same?spent(row):0));
    if(units>0.009)return {party:ownerCode(after.customer),product:after.product||'salt',units};
  }
  return null;
}
function entryReservationFault(entry,pending,book){
  const p=entry&&entry.payload;if(!p)return '';
  const entries=[...new Map((pending||[]).filter(e=>e&&e.at!==entry.at).map(e=>[e.at,e])).values()];
  if(p.mode==='repay'){
    const loan=((book.state||{}).loans||[]).find(l=>l&&l.rid===p.loan);
    if(!loan)return 'The loan no longer exists.';
    const cash=loan.form==='cash',field=cash?'rm':'kg';
    const paid=(loan.repaid||[]).reduce((n,r)=>n+(+r[field]||0),0);
    const reserved=entries.reduce((n,e)=>e.payload&&e.payload.mode==='repay'&&e.payload.loan===p.loan?n+(+e.payload[field]||0):n,0);
    const room=(cash?+loan.valueRM:+loan.valueKg)-paid-reserved;
    if(loan.status==='settled'||!(+p[field]>0)||+p[field]>room+0.005)
      return 'This repays '+(+p[field]||0)+' against '+(+room.toFixed(2))+' still owing after payments already on their way.';
    /* a clearing by their sales takes only the credit their margin has earned, less clearings already on their way */
    if(p.by!=null&&p.by!=='sales')return 'A repayment is in cash or goods, or cleared by their sales.';
    if(p.by==='sales'){
      const ls=cash?loanSalesOf(book,p.loan):null;
      if(!ls)return 'Only a cash loan to an associate or a partner is cleared by their sales.';
      if(typeof p.date==='string'&&p.date<ls.from)return 'A clearing by their sales is dated on or after '+ls.from+', the day their sales start to count.';
      const held=entries.reduce((n,e)=>e.payload&&e.payload.mode==='repay'&&e.payload.loan===p.loan&&e.payload.by==='sales'?n+(+e.payload.rm||0):n,0);
      const credit=Math.max(0,ls.untaken-held);
      if(+p.rm>credit+0.005)return 'This clears '+(+p.rm||0)+' against '+(+credit.toFixed(2))+' their sales have earned after clearings already on their way.';
    }
  }
  const spend=rewardReservation(entry,book);
  if(spend){
    const claim=inputResource(entry,book);   /* the one refusal, so a customer's spend is refused here as at admission */
    if(claim&&claim.error)return claim.error;
    const balance=rewardAccount(book,spend.party,spend.product);
    if(balance.error)return balance.error;
    const reserved=entries.reduce((n,e)=>{
      const held=rewardReservation(e,book);
      return held&&held.party===spend.party&&held.product===spend.product?n+held.units:n;
    },0);
    if(spend.units>balance.held-reserved+0.005)
      return 'The reward is already spent or reserved by another input awaiting its fold.';
  }
  return '';
}
function inputConsumesResource(entry){
  const p=entry&&entry.payload;
  return !!p&&(p.mode==='repay'||p.mode==='redeem'
    ||p.mode==='new'&&p.more&&+p.more.coverUnits>0
    ||p.mode==='amend'&&p.kind==='Correction'&&p.fields
      &&['rebate','rebateKg','coverUnits','qty','party','product','assoc','stream','downstream'].some(k=>Object.hasOwn(p.fields,k)));
}
function inputResource(entry,book){
  const p=entry&&entry.payload;if(!p)return null;
  if(p.mode==='repay'){
    const loan=((book.state||{}).loans||[]).find(l=>l&&l.rid===p.loan);
    if(!loan||loan.status==='settled')return {error:'Choose an open loan.'};
    const cash=loan.form==='cash',field=cash?'rm':'kg';
    const paid=(loan.repaid||[]).reduce((n,r)=>n+(+r[field]||0),0);
    return {resource:'loan:'+loan.rid,amount:+p[field]||0,available:(cash?+loan.valueRM:+loan.valueKg)-paid};
  }
  const spend=rewardReservation(entry,book);
  if(!spend)return null;
  const reward=rewardAccount(book,spend.party,spend.product);
  /* from the switch a customer redeems nothing, on every road: a redemption,
     a cover, an offset and a Correction putting reward on their row are all refused here, the one place admission and the reservation read */
  if(!reward.error&&reward.redeemable===false)return {error:"A customer's reward is not redeemed: only an associate's is."};
  return reward.error?reward:{resource:'reward:'+spend.product+':'+spend.party,amount:spend.units,available:reward.held};
}
function tradeEntry({at,product,direction,party,date,qty,total,cash,movedUnits,delivery=0,freight=0,
  handover=null,assoc=null,stream=null,downstream=null,note=null,second=null,more=null,coverFree=null,trip=null,expectedOn=null,raw}){
  const booking={customer:party};
  if(direction==='SELL'&&assoc&&stream==='R2')bookR2(booking,'customer',assoc,downstream);
  const state=txStat({total,qty,cash,delivery,deliveredQty:movedUnits});
  const status=state.pay==='Paid'?'paid':state.pay==='Unpaid'?'unpaid':'partial';
  return {at,type:direction,party:booking.customer,qty,total,status,
    raw:raw===undefined?(direction==='SELL'?'Sell ':'Buy ')+qty+' unit '+product
      +(direction==='SELL'?' to ':' from ')+booking.customer+' for '+total+' on '+date
      +(delivery>0.009?' plus '+delivery+' delivery':'')+(freight>0.009?' plus '+freight+' freight':'')
      +(handover?', '+handover:'')+(expectedOn?', expected '+expectedOn:'')+', '+cash+' cash, '+movedUnits+' unit moved → '+state.order
      +(assoc?(stream==='R2'?' (R2 via ':' (R3 referred by ')+assoc+')':'')
      +(downstream?', end buyer '+downstream:'')
      +(more&&more.coverUnits>0?', covered by '+more.coverUnits+' unit reward, '+more.coverRM:''):raw,
    payload:{mode:'new',product,direction,party,newId:null,date,qty,total,delivery,freight,cash,
      kg:movedUnits,assoc,stream,downstream,kind:null,orderCode:null,linkTo:null,note,
      handover,second,more,coverFree,...(trip?{trip}:{}),...(expectedOn?{expectedOn}:{})}};
}
/* a Whiteboard tip's id: its family, then codes, dates and figures (a decimal total included) */
const TIP_ID=/^[a-z]{2,8}(?::[A-Za-z0-9.-]{1,24}){1,5}$/;
/* WHAT A CUSTOMER'S ORDERS SAY OF THEIR TIER ("based on their most recent purchase, to the nearest tens, each customer
   can be assigned a tier"). `level` reads a size and its goods as a 1 unit price (the pricing engine's tierLevel). Their own orders of the book: dated,
   sized and priced, not cancelled (one written off since was still agreed at its price), no reward, goodwill or covered unit and no one-off he let stand. An order under `least`
   a unit is counted and read as no price. A resale account's orders are its associate's friends' and are not read. `last` is the newest, {date, qty, paid, level}, and `top` the highest they paid in full, the newest of equals,
   both null with none. It says and prices nothing: he places them (src/maker-inputs.js makerPlace). */
function placeOf({sales,code,product,least,level}){
  const rows=(sales||[]).filter(s=>s&&(s.product||'salt')===product&&s.customer===code&&s.date&&s.total>0&&s.qty>0&&!s.rebate&&!s.goodwill&&!s.rewardOf
      &&!s.oneOff&&!(+s.coverUnits>0)&&txStat(s).order!=='Cancelled')
    .map(s=>({date:String(s.date).slice(0,10),qty:+s.qty,paid:+txGoods(s).toFixed(2),level:+level(+s.qty,txGoods(s)).toFixed(2),full:(+s.cash||0)>=s.total-0.01}))
    .sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0), read=rows.filter(r=>r.level>=least);
  const out=r=>r?{date:r.date,qty:r.qty,paid:r.paid,level:r.level}:null;
  return {orders:rows.length,last:out(read[read.length-1]),top:out(read.filter(r=>r.full).reduce((m,r)=>!m||r.level>=m.level?r:m,null))};
}
function tierSetEntry({at,tiers,unit=null,raw}){
  const codes=Object.keys(tiers),copied={};
  codes.forEach(c=>{copied[c]={};Object.keys(tiers[c]).forEach(p=>{copied[c][p]=tiers[c][p];});});
  const say=t=>t==null?'not set':typeof t==='number'?(+(t*100).toFixed(2))+'% lift':String(t);
  return {at,type:'TIER',party:codes.length===1?codes[0]:null,qty:null,total:null,status:'tierset',
    raw:raw===undefined?'Set '+codes.map(c=>c+': '+Object.keys(copied[c]).map(p=>p+' '+say(copied[c][p])).join(', ')).join('; '):raw,
    payload:{mode:'tierset',tiers:copied,...(unit?{unit}:{})}};
}
function loanEntry({at,product,direction,party,date,form,amount,note=null,raw}){
  const cash=form==='cash',type=direction==='in'?'BORROW':'LEND';
  return {at,type,party,qty:cash?null:amount,total:cash?amount:null,status:'open',
    raw:raw===undefined?(cash?(direction==='in'?'Borrowed ':'Lent ')+amount+' in cash '+(direction==='in'?'from ':'to ')+party+' on '+date
    :(direction==='in'?'Borrowed ':'Lent ')+amount+' unit '+product+' '+(direction==='in'?'from ':'to ')+party+' on '+date):raw,
    payload:{mode:'loan',form,product:cash?null:product,direction,party,date,qty:cash?null:amount,
    total:cash?amount:null,cash:null,kg:cash?null:amount,rm:cash?amount:null,note}};
}
function repaymentEntry({at,loan,party,date,form,product,amount,by=null,note=null,raw}){
  const cash=form==='cash',bySales=cash&&by==='sales';   /* a cash loan cleared by their sales (loanSales) moves no cash */
  return {at,type:'REPAY',party,qty:cash?null:amount,total:cash?amount:null,status:'open',
    raw:raw===undefined?(bySales?'Cleared '+amount+' of loan '+loan.rid+' by the sales of '+party+' on '+date
    :'Repaid '+(cash?amount:amount+' unit '+product)+' '+(loan.direction==='in'?'to ':'by ')+party+' against loan '+loan.rid+' on '+date):raw,
    payload:{mode:'repay',loan:loan.rid,party:loan.party,date,kg:cash?null:amount,rm:cash?amount:null,
    qty:null,total:null,cash:null,note,...(bySales?{by:'sales'}:{})}};
}
/* HIS WORD: LOANS ARE FOR ASSOCIATES AND PARTNERS ONLY, AND A CASH LOAN TO ONE MAY BE CLEARED BY THEIR SALES ("Associates can pay
   them in cash or they can pay in terms of getting sales such that gross margin is triple the amount owed. They can track their progress").
   A loan in goods is repaid in goods, as before. A cash loan out to an associate or a partner (loanParty: a partner is an associate with a -R
   account) is repaid in cash, or cleared by the gross margin of their own orders and their -R friends' orders, every book, paid in full on or
   after the loan's day, and never before LOAN_SALES.since, the day the rule began: LOAN_SALES.times amount of margin clears one owed.
   A row's margin is what its goods were sold for less its own unit cost, a rebate's part taken off as the reward walk takes it (loanSaleRow); a
   cancelled, defaulted, goodwill, loyalty or reward row counts nothing, and a row with no cost on it counts nothing until it is costed (it is
   listed as uncosted). Each sale counts toward one loan: a party's loans take margin oldest first, each up to times what it can still clear
   (loanSales). What the margin has earned is credit; he takes it with a repayment marked by 'sales' (his tap on Salt Admin), which moves no
   cash: the amount cleared is a cost in the profit and loss, and stays out of the till in the cash flow (loanCashOut). */
const LOAN_SALES={times:3,since:'2026-12-21'};
function loanParty(state,code){
  if(typeof code!=='string'||!code||isBucket(code))return false;
  const st=state||{};return (st.associates||[]).includes(code)||(st.partners||[]).includes(code);
}
function loanRepaid(l){
  let cash=0,sales=0;
  (l&&l.repaid||[]).forEach(x=>{if(!x||x.rm==null)return;if(x.by==='sales')sales+=+x.rm||0;else cash+=+x.rm||0;});
  return {cash:+cash.toFixed(2),sales:+sales.toFixed(2)};
}
/* what of a cash loan is out of the till: while open, what was lent less the cash back; once settled, only what their sales cleared */
function loanCashOut(l){
  if(!l||l.form!=='cash')return 0;
  const r=loanRepaid(l);
  return l.status==='settled'?r.sales:+Math.max(0,(+l.valueRM||0)-r.cash).toFixed(2);
}
/* the day a cash loan's sales start to count, or null where the rule does not reach it */
function loanSalesFrom(l,state){
  if(!l||l.form!=='cash'||l.direction==='in'||l.preOpening||!loanParty(state,l.party))return null;
  if(typeof l.date!=='string'||!DAY_RE.test(l.date))return null;
  return l.date>LOAN_SALES.since?l.date:LOAN_SALES.since;
}
function loanSaleRow(s,code){
  if(!s||typeof s.customer!=='string'||ownerCode(s.customer)!==code)return null;
  if(s.cancelled||s.defaulted||s.goodwill||s.loyal||s.rewardOf||s.total==null)return null;
  const d=txDates(s);if(!d.fullPaid||!d.pOn)return null;
  let rm=+s.total||0,q=+s.qty||0;
  if(s.rebate){rm=Math.max(0,rm-(+s.settledRM||0));q=Math.max(0,q-(s.rebateKg!=null?+s.rebateKg:q));if(rm<0.009&&q<1e-9)return null;}
  const uc=txUnitCost(s,null),row={rid:s.rid||null,day:d.pOn,book:s.product||'salt'};
  return uc==null?{...row,uncosted:true}:{...row,margin:+(rm-q*uc).toFixed(2)};
}
/* every cash loan the rule reaches, with what their sales have earned toward it; book is the engine's {state, sales} or the book itself */
function loanSales(book){
  const st=book&&book.state||book||{},loans=Array.isArray(st.loans)?st.loans:[],sales=Array.isArray(book&&book.sales)?book.sales:(Array.isArray(st.sales)?st.sales:[]);
  const times=LOAN_SALES.times,byParty=new Map(),out=[];
  loans.forEach(l=>{const from=loanSalesFrom(l,st);if(!from)return;
    const r=loanRepaid(l),lent=+(+l.valueRM||0).toFixed(2),settled=l.status==='settled';
    const owed=settled?0:+Math.max(0,lent-r.cash-r.sales).toFixed(2);
    /* the margin it may take: times what is still to clear, and for a settled loan only what its sales already cleared */
    const cap=+(times*(settled?r.sales:Math.max(0,lent-r.cash))).toFixed(2);
    const x={rid:l.rid||null,party:l.party,date:l.date,from,times,lent,cash:r.cash,taken:r.sales,owed,settled,cap,margin:0,rows:[],uncosted:[]};
    (byParty.get(l.party)||byParty.set(l.party,[]).get(l.party)).push(x);out.push(x);});
  byParty.forEach((list,code)=>{
    list.sort((a,b)=>a.from<b.from?-1:a.from>b.from?1:a.date<b.date?-1:a.date>b.date?1:rewardRid(a.rid)-rewardRid(b.rid));
    const rows=sales.map(s=>loanSaleRow(s,code)).filter(Boolean)
      .sort((a,b)=>a.day<b.day?-1:a.day>b.day?1:rewardRid(a.rid)-rewardRid(b.rid));
    rows.forEach(r=>{if(r.uncosted)list.filter(x=>x.from<=r.day).forEach(x=>x.uncosted.push(r.rid));});
    /* the oldest loan first takes the net margin of the paid orders from its own day on, in the order they were paid, until it holds its cap; the order
       that fills it passes what is over to the next loan, and an order paid before a loan's day counts for none from there on. So a loss after a loan is
       full comes off what was over, never off the loan, and a loan with nothing to clear takes nothing, a loss included */
    const costed=rows.filter(r=>!r.uncosted);let i=0,carry=null;
    for(const x of list){
      let m=0;
      for(;;){
        let r;if(carry){r=carry;carry=null;}else if(i<costed.length){const c=costed[i++];r={day:c.day,rid:c.rid,v:c.margin};}else break;
        if(r.day<x.from)continue;
        if(m>=x.cap-0.005){carry=r;break;}
        const room=+(x.cap-m).toFixed(2);
        if(r.v>room){m=x.cap;x.rows.push(r.rid);carry={...r,v:+(r.v-room).toFixed(2)};break;}
        m=+(m+r.v).toFixed(2);x.rows.push(r.rid);
      }
      x.margin=m;
    }
  });
  return out.map(x=>{
    /* earned rounds down to the cent, so what is cleared never asks more margin than was made (review L8) */
    const earned=Math.floor(Math.max(0,x.margin)/x.times*100+1e-6)/100;
    const untaken=x.settled?0:+Math.max(0,Math.min(x.owed,earned-x.taken)).toFixed(2);
    const left=+Math.max(0,x.owed-untaken).toFixed(2);
    /* cleared: the part of what is still owed their sales already cover, a share of one (the Counter's bar) */
    return {...x,earned,untaken,left,need:+(left*x.times).toFixed(2),cleared:x.owed>0.005?Math.max(0,Math.min(1,+(untaken/x.owed).toFixed(4))):1};
  });
}
function loanSalesOf(book,rid){return loanSales(book).find(x=>x.rid===rid)||null;}
function giftEntry({at,product,party,date,qty,movedUnits=qty,handover=null,note=null,raw}){
  return {at,type:'GIFT',party,qty,total:0,status:'inkind',
    raw:raw===undefined?'Give '+qty+' unit '+product+' free to '+party+' on '+date:raw,
    payload:{mode:'gift',product,party,qty,date,kg:movedUnits,handover,note}};
}
/* UNITS OUT WITH NO SALE, filed from Salt Admin: own use, a sample or a gift, spillage or damage,
   a delivery that came in short. One word, non-revenue (no reason is chosen); what it was goes in the note. It lands in selfUseLog by
   the drafter's loss mode; the fold's date gate (engine/apply.mjs) decides whether it draws the shelf or explains a count that already found it short. */
function lossEntry({at,product,date,kg,note=null}){
  return {at,type:'LOSS',party:'non-revenue',qty:kg,total:0,status:'nonrev',
    raw:'Out with no sale: '+kg+' unit '+product+' on '+date,
    payload:{mode:'loss',product,date,kg,why:'nonrev',note}};
}
function redeemEntry({at,product,party,date,qty,earned,applied,balance}){
  return {at,type:'REDEEM',party,qty,total:0,status:'inkind',
    raw:'Redeem '+qty+' free unit '+product+' for '+party+' on '+date,
    payload:{mode:'redeem',product,party,qty,date,earned,applied,balance}};
}
function rebateOffsetEntry({at,party,date,sale,units,rm,raw,auto=false}){
  return {at,type:'AMEND',party,qty:0,total:0,status:'inkind',
    raw:raw===undefined?'Rebate offset '+units+' unit for '+party+' against '+(sale.date||'undated')+' order, '+rm+' settled in kind':raw,
    payload:{...(auto?{auto:true}:{}),mode:'amend',kind:'Correction',direction:'SELL',party,rid:sale.rid||null,
    orderKey:ovKey(sale),date,fields:{settledRM:+((+sale.settledRM||0)+rm).toFixed(2),
      rebate:true,rebateKg:+((+sale.rebateKg||0)+units).toFixed(2)}}};
}
function addIdEntry({at,code,kind,parent=null,rev=null,geo=null,tiers=null,unit=null,note=null,introducer=null,raw}){
  return {at,type:'ADDID',party:code,qty:null,total:null,status:'addid',
    raw:raw===undefined?'Add '+code+' to the roster as '+kind+(parent?' under '+parent:''):raw,
    payload:{mode:'addid',code,kind,parent,rev,note,geo,tiers,...(unit?{unit}:{}),...(introducer?{introducer}:{})}};
}
/* A PARTNER IS AN ASSOCIATE ON HIS OWN PRICE (their partner price, their own schedule, never under COGS). One name-free entry naming a code already on the roster; the
   drafter makes it a roster row carrying partner:true, which the fold files in `partners` and, if they are no associate yet,
   appoints them on the R2 stream with their -R account, so every associate property comes with the standing. */
function partnerEntry({at,code,raw}){
  return {at,type:'PARTNER',party:code,qty:null,total:null,status:'partner',
    raw:raw===undefined?'Make '+code+' a partner: pays their partner price, keeps every associate property':raw,
    payload:{mode:'partner',code}};
}
/* S5f-5 (Ask A): A HAND EDIT OF THE LEDGER HE APPROVES, for the two common ones the flip would otherwise leave to the laptop: a refund the book still owes marked paid (`refundPaid`, with the day it went back), and a stale
   refund taken off (`refundRemove`). A refund has no id of its own, so it is named by the three things it carries (party, since, amount) and must be the ONE open refund those name. It moves no stock and no sale. */
function editEntry({at,kind,party,since,amount,paidOn=null,note=null,raw,next,lot,onTime,quality,short}){
  if(CONTACT_KINDS.includes(kind))return contactEntry({at,kind,party,note,next,lot,onTime,quality,short,raw});
  return {at,type:'EDIT',party,qty:null,total:null,status:'edit',
    raw:raw===undefined?(kind==='refundPaid'?'Mark paid: the '+amount+' refund to '+party+' of '+since+', returned on '+paidOn:'Remove the '+amount+' refund to '+party+' of '+since+' from the book'):raw,
    payload:{mode:'edit',kind,party,since,amount,...(paidOn?{paidOn}:{}),...(note?{note}:{})}};
}
/* THE PRICE BAND, HIS MARKET SWITCH AND A RE-ANCHORED MEDIAN POINT, an
   edit of the book's MARKET document. marketOff holds every price on the plain Median from the day it is asked for, marketOn lets the move climb
   again from nought, and anchor sets the Median's multiple at a size (the drafter strikes it off the price he typed and the COGS Floor there, so
   his yes answers the multiple; the walk holds the price he typed and the multiple is a record). A point outside the band carries his reason (`why`). It moves no stock, no sale and no cash. */
const MARKET_KINDS=['marketOff','marketOn','anchor'];
function marketEditEntry({at,kind,product='salt',q=null,price=null,why=null,raw}){
  /* off stops demand and stock adding, and the base still follows lots; on adds them again at once */
  const say=kind==='marketOff'?'Switch the market off: demand and stock add nothing to the '+product+' Median, which still follows lot cost':kind==='marketOn'?'Switch the market on: demand and stock add again from the next publish'
    :'Re-anchor the Median: '+price+' at '+q+' unit'+(why?', outside the band: '+why:'');
  return {at,type:'EDIT',party:null,qty:null,total:null,status:'edit',raw:raw===undefined?say:raw,
    payload:Object.assign({mode:'edit',kind,product},kind==='anchor'?{q:+q,price:+price}:{},why?{why:String(why)}:{})};
}
/* the KL day of an entry's moment, the day a switch or a point takes effect from */
function klDayOf(at){const t=Date.parse(at);return isFinite(t)?new Date(t+8*36e5).toISOString().slice(0,10):null;}
/* the open refunds an edit's three names pick out: exactly one is an edit that can be applied */
function editRefunds(list,p){
  return (list||[]).map((r,i)=>[r,i]).filter(([r])=>r&&!r.paidOn&&r.party===p.party&&r.since===p.since&&+r.amount===+p.amount);
}
/* THE CONTACT LOG: A NOTE on a party and a MARK on a lot's delivery, two more kinds of the `edit` entry, each appending ONE row to the
   Book's `contacts` and writing nothing else. A note is {date, party, how:'note', next, note, at}; a mark is {date, party, how:'delivery', lot, onTime, quality, short, note, at}, the keys he gave.
   A mark names its lot as `lot`, never `rid`: the Book keys any row that carries a rid by it across every list, so a mark holding p063 would stand in for p063 itself. They carry no cash, units, total or
   price. `null` is a key not given. contactFault is the ONE check: the Worker's makerEdit, the drafter and the fold's plan each call it over the book they hold, so the three cannot drift. The party is
   the owner code (never a resale account's -R), and a mark's lot must be a purchase whose vendor, by owner code, is that party (p062, sold by CM4-TO-R, is marked from CM4-TO). A row carries its `at`, so two
   like notes on one day stay two rows, and the fold files one `at` once. ctx = {roster, purchases}; purchases null means the lots were not read. */
const CONTACT_KINDS=['partyNote','lotMark'];
const CONTACT_WORDS=300;
const CONTACT_MONEY=/^(cash|units?|qty|kg|total|price|rate|amount|rm|cost|freight|delivery|paid|paidOn|owed|settledRM|deliveredQty|movedUnits|receivedQty)$/i;
function contactEntry({at,kind,party,note,next,lot,onTime,quality,short,raw}){
  const mark=kind==='lotMark',given=v=>v!==undefined&&v!==null;
  return {at,type:'EDIT',party,qty:null,total:null,status:'edit',
    raw:raw===undefined?(mark?'Delivery of '+lot+' from '+party:'Note on '+party):raw,
    payload:Object.assign({mode:'edit',kind,party},mark&&given(lot)?{lot}:{},given(note)?{note:typeof note==='string'?note.trim():note}:{},
      !mark&&given(next)?{next}:{},mark&&given(onTime)?{onTime}:{},mark&&given(quality)?{quality}:{},mark&&given(short)?{short}:{})};
}
function contactFault(p,ctx){
  const kind=p&&p.kind,mark=kind==='lotMark',word=mark?'A delivery mark':'A note',given=v=>v!==undefined&&v!==null;
  if(!CONTACT_KINDS.includes(kind))return String(kind)+' is not a note or a delivery mark.';
  const keys=Object.keys(p).filter(k=>k!=='mode'&&k!=='kind'&&given(p[k]));
  if(Object.keys(p).includes('rid'))return word+' never carries a rid; a mark names its lot as lot.';
  if(keys.some(k=>CONTACT_MONEY.test(k)))return word+' carries no cash, units, total or price.';
  const own=mark?['party','lot','onTime','quality','short','note']:['party','next','note'];
  if(keys.some(k=>!own.includes(k)))return word+' carries only its party, its words and '+(mark?'its lot, on time, quality and units short':'a follow-up day')+'.';
  const roster=(ctx&&ctx.roster)||[];
  if(typeof p.party!=='string'||!roster.includes(p.party)||isBucket(p.party))return "Choose a party on the roster, by its own code and not a resale account's.";
  const words=given(p.note)?p.note:'';
  if(given(p.note)&&(typeof p.note!=='string'||p.note.length>CONTACT_WORDS))return 'A note is text of '+CONTACT_WORDS+' characters at most.';
  if(!mark){
    if(!words.trim())return 'A note needs its words.';
    if(given(p.next)&&!(typeof p.next==='string'&&/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(p.next)&&isFinite(Date.parse(p.next+'T00:00:00Z'))&&new Date(p.next+'T00:00:00Z').toISOString().slice(0,10)===p.next))return 'A follow-up day is a real date in YYYY-MM-DD.';
  }else{
    const lots=ctx&&ctx.purchases;
    if(!Array.isArray(lots))return 'The lots on the book could not be read, so the mark could not be checked.';
    const lot=typeof p.lot==='string'&&p.lot?lots.find(x=>x&&x.rid===p.lot):null;
    if(!lot)return 'Choose a purchase lot the book holds.';
    if(ownerCode(lot.supplier)!==p.party)return "That lot was bought from another vendor. Mark it from that vendor's page.";
    if(given(p.onTime)&&typeof p.onTime!=='boolean')return 'On time is yes or no.';
    if(given(p.quality)&&!(typeof p.quality==='number'&&Number.isInteger(p.quality)&&p.quality>=1&&p.quality<=5))return 'Quality is a whole number from 1 to 5.';
    if(given(p.short)&&!(typeof p.short==='number'&&Number.isFinite(p.short)&&p.short>=0&&p.short<=(+lot.qty||0)))return "Units short is a figure from nothing up to the lot's units.";
    if(!given(p.onTime)&&!given(p.quality)&&!given(p.short)&&!words.trim())return 'A delivery mark says something: on time, quality, units short or a note.';
  }
  return '';
}
/* the contacts row an entry files: the day is the Kuala Lumpur day of its moment, the keys only those he gave, never a rid and never the kind */
function contactRow(p,at){
  const mark=p.kind==='lotMark',words=typeof p.note==='string'?p.note.trim():'',date=klDayOf(at);
  if(!mark)return {date,party:p.party,how:'note',next:p.next||null,note:words,at};
  const row={date,party:p.party,how:'delivery',lot:p.lot};
  if(typeof p.onTime==='boolean')row.onTime=p.onTime;
  if(p.quality!=null)row.quality=p.quality;
  if(p.short!=null)row.short=p.short;
  row.note=words;row.at=at;
  return row;
}
/* the draft's row (the kind beside the contacts row, so the fold can tell which check to run); the fold files contactRow of it */
function contactDraftRow(at,p){return Object.assign({kind:p.kind},contactRow(p,at));}
function renameEntry({at,from,to,geo=null,raw}){
  return {at,type:'RENAME',party:from,qty:null,total:null,status:'rename',
    raw:raw===undefined?'Amend ID: re-key '+from+' to '+to+' wherever the book names it':raw,
    payload:{mode:'rename',from,to,geo}};
}
function placeEntry({at,places,party=null,raw}){
  const codes=Object.keys(places);
  return {at,type:'PLACE',party,qty:null,total:null,status:'place',
    raw:raw===undefined?'Place '+codes.length+(codes.length===1?' party':' parties')+' on the map: '+codes.join(', '):raw,
    payload:{mode:'place',places}};
}
function ledgerAmendmentEntry({at,row,direction,kind,date,cash=0,movedUnits=0,fields,
  party=direction==='BUY'?row.supplier:row.customer,note=null,raw,status,orderCode=null,sameDay=date===row.date,undo=null}){
  if(!['Correction','Fulfilment','Cancellation','Modification','Default'].includes(kind)
    && !(direction==='BUY'&&['Payment','Receipt'].includes(kind)))
    throw new Error('This amendment kind is retired or unsupported.');
  const correction=kind==='Correction',cancel=kind==='Cancellation',mod=kind==='Modification';
  return {at,type:'AMEND',party,qty:cancel||mod?null:correction?0:movedUnits,total:cancel||mod?null:correction?0:cash,
    status:status|| (cancel?'cancelled':correction?'corrected':mod?'modified':kind==='Default'?'defaulted':'partial'),
    raw:raw===undefined?kind+' against '+row.rid+' for '+party+' on '+date:raw,
    payload:{mode:'amend',direction,party,product:row.product||'salt',rid:row.rid||null,orderKey:ovKey(row),
      date,kind,orderCode,linkTo:null,assoc:null,downstream:null,sameDay,note,
      ...(correction?{fields:{...fields},qty:0,total:0,cash:0,kg:0,...(undo!=null?{undo}:{})}
        :mod?{newTotal:cash,newQty:movedUnits,wasTotal:row.total,wasQty:row.qty,qty:null,total:null,cash:null,kg:null}
        :cancel?{qty:null,total:null,cash:null,kg:null}
        :{qty:movedUnits,total:cash,cash,kg:movedUnits})}};
}
/* ---- the row helpers, verbatim from the desk ---- */
/* ============ HIS INSTRUCTION: THE PRICE AND THE CARRIAGE ARE SEPARATE ============
   "Please completely separate sell price and delivery price, from the ledger, enter, statement,
   order. Do the same for buy price and freight."
   A SALE'S `total` IS THE GOODS ALONE NOW, and `delivery` sits BESIDE it, which is the convention a
   purchase has always had. Until today the two sides carried opposite conventions and both failure
   modes had just been seen on the live book within a day: p025 double-counted its freight because a
   purchase's sits beside the total and a person added it in as well, and s172 absorbed its carriage
   into the rate because a sale's had nowhere else to go, reading 52.50 a unit against 90.
   WHAT THEY OWE IS THE GOODS PLUS THE CARRIAGE, which is what txPrice answers and what every
   reading of what is owed, paid, advanced or deferred is struck on. The rate is txGoods over the
   quantity and is now the total itself, so the derivation that used to be written out in twelve
   places is written in none. */
function txOwed(s){return (+s.total||0)+(+s.delivery||0);}
function txPrice(s){return s.qty>0?txOwed(s)/s.qty:0;}
function txPaid(s){return (s.cash||0)+(s.settledRM||0);}
/* the goods half of an order; the rate a unit was sold at is this over the quantity.
   It IS the total too, the carriage standing beside it. Kept as a named
   function rather than inlined, because every reader that means "the goods" should say so: a
   bare `total` reads the same as what they owe, and the two differ the day the convention changes. */
function txGoods(s){return +(s.total||0);}
/* S11 11.9: WHAT AN ORDER CLOSED SHORT COMES TO, the goods at the rate agreed pro rata to the units that went, to 2 places.
   The ONE copy: the desk's card shows it and the desk Worker sends it to the site as a stated figure, the site pricing
   nothing. Whether a short close charges this or their card at the size that went awaits his word. */
function closeGoods(total,qty,n){return qty>0?+((+total||0)*n/qty).toFixed(2):0;}
function txDeliv(s){return (s.deliveredQty||0)+(s.settledKg||0);}
/* ====== COST IS ABSOLUTE ================
   A sale's `cost` is the cost of the order, stored as a person states it, and the cost
   of a movement is stored on the step that moved it, `amend[i].cost`, also. It is never an
   amount per unit: readers would each multiply it by a quantity of their own choosing. The
   unit cost is DERIVED here, once, and nothing else divides. `fallback` is what a row with
   no stated cost is costed at, the caller's shelf figure, so the fallback stays the caller's
   and the derivation stays here. A row with no quantity has no unit cost. */
function txCost(s){return s.cost!=null?+s.cost:null;}
function txUnitCost(s,fallback){return (s.cost!=null&&s.qty>0)?+s.cost/s.qty:(fallback==null?null:fallback);}
function txPhys(s){return (s.deliveredQty||0);}
function txEffDeliv(s){return txDeliv(s)+(s.advanceUnits||0);}
/* A DEFAULTED SALE IS WRITTEN OFF, not carried: carried as gross owed, the desk would go on chasing it,
   counting it against the party's credit and offering the party more. What a defaulted sale still has out and unpaid
   is written off: txAdvance reads nothing owed on it, as poOwed reads nothing owed on a defaulted lot, and txWrittenOff carries the figure to every reading of what was LOST, so no loss leaves the book. */
function txUnpaidOut(s){return Math.max(0,(s.deliveredQty||0)*txPrice(s)-txPaid(s));}
function txAdvance(s){return s.defaulted?0:txUnpaidOut(s);}
/* here so the desk and the Worker share it: a reward priced on the goods rate, the units never over what was sold, the amount never over what is owed */
function offsetFor(s,free,cap){const owe=txAdvance(s),q=+s.qty||0,rate=q>0?txGoods(s)/q:0;
  const offUnits=+Math.min(free,cap,q,rate>0?owe/rate:0).toFixed(2);
  return {offUnits:offUnits,offRM:+Math.min(owe,rate*offUnits).toFixed(2)};}
function txWrittenOff(s){return s.defaulted?txUnpaidOut(s):0;}
/* OVERDUE IS COUNTED FROM THE DAY THE GOODS WERE COLLECTED OR DELIVERED. txUnpaidSince
   names that day for the goods still unpaid: the handovers walked in date order against the units the money covers,
   the day of the first handover that goes past them, so money paid for the first units starts no clock and a later
   handover restarts none. A unit step carries its own day: a Fulfilment moving units, or a Correction restating what
   moved, which the fold writes with the difference (a reversal's is negative). Units handed over
   with no step of their own (a Correction folded before 28 Sep 2026) go on deliveredOn, the last handover's day, else on
   the row's date. Null where nothing handed over is unpaid (txAdvance: a write-off or a cancelled row owes nothing),
   and where no day is known. */
function txUnpaidSince(s){
  if(!s||s.cancelled||!(txAdvance(s)>0.009))return null;
  const p=txPrice(s),paidU=p>0?txPaid(s)/p:0;
  let cum=0;
  for(const x of txHandSteps(s)){cum+=x.u;if(cum>paidU+0.0001)return x.d||null;}
  return null;
}
/* THE UNITS A ROW HAS HANDED OVER, oldest first, each with its day (txUnpaidSince walks
   them): the units they hold, units handed back leaving the latest handover first, and a trail stating more than
   deliveredQty cut from the latest too, so what is walked is what they hold. `dated` is false where the day is only the
   row's own date, no step or deliveredOn naming one. */
/* NO LANGUAGE TABLES. The engine's sorts of text compare it by its UTF-16 code units, as < does, never by
   localeCompare, which reads the runtime's language tables (ICU) and so could not be carried into the compiled engine without them. Every
   value these sorts meet is an ISO day or an order id (digits, lower-case letters and dashes at fixed places), on which the two agree: the
   suite proves it on every such value in the book's history and the fixtures ("Rust R2 (b)"). */
/* RUST R2 (c): ONE CLOCK. Every read of the present inside the engine goes through now(), the wall clock's milliseconds
   unless setNow has fixed it (a number of milliseconds, a Date or an ISO instant with its zone, since one without is read in the host's;
   null gives the wall clock back; a figure past the last day a Date can hold is refused). Nothing but a test sets it: in a Worker one
   isolate serves many requests, so a set clock would hold for all of them (the R2 (c) section refuses a setNow( outside engine/ and test/). The compiled engine
   keeps no clock of its own: its host hands it this one figure. A caller that passes its own instant is read as before. */
let NOW_AT=null;
function now(){return NOW_AT!=null?NOW_AT:Date.now();}
function setNow(t){const was=NOW_AT,v=t==null?null:new Date(t instanceof Date?t.getTime():t).getTime();
  if(v!=null&&!isFinite(v))throw new Error('setNow: not an instant');NOW_AT=v;return was;}
function textOrder(a,b){return a<b?-1:a>b?1:0;}
function txHandSteps(s){
  const phys=txPhys(s);
  const steps=(s.amend||[]).filter(a=>a&&a.date&&!a.undone&&((a.kind==='Fulfilment'&&+a.kg>0.0001)||(a.kind==='Correction'&&Math.abs(+a.kg||0)>0.0001)))
    .map(a=>({d:String(a.date),u:+a.kg,dated:true}));
  const rest=phys-steps.reduce((t,x)=>t+x.u,0);
  if(rest>0.0001)steps.push({d:s.deliveredOn||s.date||'',u:rest,dated:!!s.deliveredOn});
  steps.sort((a,b)=>textOrder(a.d,b.d));
  const held=[],drop=n=>{while(n>0.0001&&held.length){const x=held[held.length-1],t=Math.min(n,x.u);x.u-=t;n-=t;if(x.u<=0.0001)held.pop();}};
  for(const x of steps){if(x.u>0)held.push({d:x.d,u:x.u,dated:x.dated});else drop(-x.u);}
  drop(held.reduce((t,x)=>t+x.u,0)-phys);
  return held;
}
/* V5c: HOW LATE EACH ROW WAS PAID, in days from its handover. Every row the party owns
   (their bucket included), not cancelled and not a gift, whose every handover is dated. Paid in full: each stage of the
   handover is covered by the money in the order it came (the trail, what came with the row on its own date), and the
   row's delay is its latest-covered stage's; paid on a stated day with no trail, that day less the first handover.
   A row paid on a day only assumed counts neither way. Unpaid with goods out, the days since txUnpaidSince, listed
   only once past the term (`open`). A write-off is a delay of the lock, dated its first handover plus the lock. Paid
   ahead reads 0. Days are calendar dates. */
const dayNo=d=>Math.round(Date.parse(String(d).slice(0,10)+'T00:00:00Z')/864e5);
const dayIso=n=>new Date(n*864e5).toISOString().slice(0,10);
function payDelays(sales,party,today,rules){
  const R=rules||{},term=R.holdDays!=null?+R.holdDays:1,lock=R.lockDays!=null?+R.lockDays:4,out=[];
  (sales||[]).forEach(s=>{
    if(!s||s.cancelled||s.goodwill||!ownsCode(party,s.customer)||!(txOwed(s)>0))return;
    const held=txHandSteps(s);
    if(!held.length||held.some(x=>!x.dated||!x.d))return;   /* an undated handover is skipped, a defaulted one too: it counts in no walk */
    const first=held[0].d,base={date:s.date||null,d:first};
    if(s.defaulted){out.push(Object.assign(base,{on:dayIso(dayNo(first)+lock),days:lock,open:false}));return;}
    const t=txDates(s);
    if(t.fullPaid&&t.pSrc==='stated'){out.push(Object.assign(base,{on:t.pOn,days:Math.max(0,dayNo(t.pOn)-dayNo(first)),open:false}));return;}
    if(t.fullPaid&&t.pSrc==='trail'){
      const p=txPrice(s),steps=(s.amend||[]).filter(a=>a&&!a.undone&&+a.cash>0.0001).map(a=>({d:String(a.date||s.date),rm:+a.cash}));
      const first$=txPaid(s)-steps.reduce((a,x)=>a+x.rm,0),pays=(first$>0.009?[{d:String(s.date),rm:first$}]:[]).concat(steps)
        .sort((a,b)=>textOrder(a.d,b.d));
      let days=0,cum=0,paid=0,i=0;
      for(const x of held){
        cum+=x.u*p;
        while(i<pays.length&&paid<cum-0.009){paid+=pays[i].rm;i++;}
        const by=paid>=cum-0.009&&i>0?pays[i-1].d:t.pOn;
        days=Math.max(days,dayNo(by)-dayNo(x.d));
      }
      out.push(Object.assign(base,{on:t.pOn,days:Math.max(0,days),open:false}));return;
    }
    if(txAdvance(s)>0.009){
      const since=txUnpaidSince(s);if(!since)return;
      const days=dayNo(today)-dayNo(since);
      if(days>term)out.push(Object.assign(base,{on:String(today).slice(0,10),days,open:true}));
    }
  });
  return out;
}
/* THE LATE PAYER'S OFFER, walked over those delays by the day each was settled (a delay before a prompt payment on the
   same day). On time is paid within the term (RULES.holdDays, his answer); a short delay is past it and under the lock
   (RULES.lockDays), a long one the lock or more. It turns on at one long delay, or at a second short delay within
   RULES.lateWindowDays of the one before; one payment on time turns it off. Within the window after that, any delay turns
   it on again, and then it takes RULES.lateResetRepeat payments on time in a row. It prices
   nothing; the suggested % reads it. `late` and `run` are V5b2c's reading of the same walk, for PREPAY after lateness:
   whether any delay is in the history, and how many payments on time follow the last. */
function lateOffer(delays,rules){
  const R=rules||{},term=R.holdDays!=null?+R.holdDays:1,lock=R.lockDays!=null?+R.lockDays:4,
    win=R.lateWindowDays!=null?+R.lateWindowDays:90,rep=R.lateResetRepeat!=null?+R.lateResetRepeat:3;
  const kind=x=>x.days<=term?'prompt':x.days>=lock?'long':'short';
  const ev=(delays||[]).map(x=>Object.assign({k:kind(x)},x))
    .sort((a,b)=>textOrder(String(a.on),String(b.on))||(a.k==='prompt')-(b.k==='prompt')||textOrder(String(a.d),String(b.d)));
  let on=false,need=0,streak=0,why=null,last=null,resetOn=null,lastShort=null,everLate=false,run=0;
  for(const e of ev){
    const n=dayNo(e.on);
    if(e.k==='prompt')run++;else{everLate=true;run=0;}
    if(on){
      if(e.k==='prompt'){if(++streak>=need){on=false;resetOn=n;lastShort=null;streak=0;}}
      else{streak=0;last=e;}
      continue;
    }
    if(e.k==='prompt')continue;
    if(resetOn!=null&&n-resetOn<=win){on=true;need=rep;why='repeat';}
    else if(e.k==='long'){on=true;need=1;why='long';}
    else if(lastShort!=null&&n-lastShort<=win){on=true;need=1;why='shorts';}
    else{lastShort=n;continue;}
    last=e;streak=0;lastShort=null;
  }
  return on?{on:true,need,streak,why,days:last.days,open:!!last.open,since:last.on,late:everLate,run}:{on:false,late:everLate,run};
}
/* A CANCELLED ORDER OWES NO SALT, as txPendUnits, txPendUnitsRaw and txPendRM below also guard.
   txDeferUnits turns MONEY into a claim on the shelf: it asks how much salt has
   been paid for and not yet handed over, so without the guard a cancelled order paid in full would answer the
   whole quantity, the desk saying it owes that salt while txStat on the SAME ROW says `Refund due`,
   and the false claim would drive a purchase.
   THE PURCHASE SIDE TAKES THIS EXACT SHAPE: poRecvUnits and poOpenUnits,
   with poCash deliberately left unguarded because money that left the bank still left it. This
   is the sale-side mirror, and txPaid stays unguarded for the same reason: the cash is real, it
   is simply a refund due rather than salt owed.
   AND MONEY PAST THE ORDER IS NO SALT EITHER: 5 units for 455 paid 480 and all handed over
   would read 480/91 = 5.27 units paid for, so 0.27 unit owed out; the 25 is their credit
   (creditOf), never a claim on the shelf. The units paid for stop at the units ordered. */
function txDeferUnits(s){if(s.cancelled)return 0;const p=txPrice(s);if(!(p>0))return 0;return Math.max(0,Math.min(+s.qty||0,txPaid(s)/p)-txEffDeliv(s));}
function txPendUnits(s){if(s.cancelled)return 0;return Math.max(0,+(s.qty-txEffDeliv(s)-txDeferUnits(s)).toFixed(2));}
function txPendUnitsRaw(s){if(s.cancelled)return 0;return Math.max(0,s.qty-txEffDeliv(s)-txDeferUnits(s));}
function txPendRM(s){if(s.cancelled)return 0;const p=txPrice(s);if(!(p>0))return 0;return +(Math.max(0,s.qty-txEffDeliv(s)-txDeferUnits(s))*p).toFixed(2);}
function txStat(t){
  /* THE SAME MONEY, SETTLED TWO WAYS, MUST READ THE SAME WAY. A cancelled row's money is
     cash plus settledRM, as for every other row (txPaid is the one rule for it). Measured on
     t.cash alone, a cancelled order the customer had settled in kind would report `Unpaid`, which
     says the business owes nothing, when it holds that customer's value and owes it back,
     while cash says `Refund due` on the identical figure.
     `deliv` STAYS HARDCODED and that is deliberate rather than an oversight: the fold refuses to
     record a movement against a cancelled row and refuses to cancel a row that has moved, so
     a cancelled row carrying delivery cannot be written.
     If those guards ever come off, this is the line that goes with them. */
  if(t.cancelled)return {order:'Cancelled',cls:'def',pay:txPaid(t)>0.009?'Refund due':'Unpaid',deliv:'Undelivered'};
  const paid=(t.cash||0)+(t.settledRM||0), del=(t.deliveredQty||0)+(t.settledKg||0);
  /* A ZERO-VALUE ROW IS PAID IN FULL BY DEFINITION. payFull required total>0, so the
     first free unit ever handed over read as Open - Advance: salt out, nothing in,
     therefore money owed. Nothing was owed. There is no price to meet, so the test is
     met. Without this a rebate redemption sits on the books for ever as a debt.
     AND A ZERO IS NOT ALWAYS THAT ZERO. An order can be agreed before its price is
     struck, and the rule above would read it as settled in full: Pending, Paid, nothing
     owed, on a row where the whole point is that the figure is not decided. `unpriced` says
     which of the two a zero is. It can never be paid, because there is nothing yet to pay,
     so payFull is false and the label says so. Everything downstream then behaves: undated
     with nothing moved it is Pending and counts nowhere, and if goods go out before a price
     is agreed it becomes Open - Advance, which is exactly what that would be. */
  const owedT=txOwed(t);   /* the goods and the delivery together, as ledgerRow has read */
  const payFull=t.unpriced?false:(owedT<=0.009?true:(paid>=owedT-0.009)), payNone=paid<=0.009, delFull=t.qty>0&&del>=t.qty-0.009, delNone=del<=0.009;
  const pay=t.unpriced?'Unpriced':payFull?'Paid':payNone?'Unpaid':'Partial';
  const deliv=delFull?'Delivered':delNone?'Undelivered':'Partial';
  let order=(payFull&&delFull)?'Completed':(payNone&&delNone)?'Pending':'Open';
  if(order==='Open'){                                                  // split Open the same way the replay does
    const paidFrac=owedT>0?paid/owedT:0,delivFrac=t.qty>0?del/t.qty:0;
    if(delivFrac>paidFrac+1e-9)order='Open · Advance';                 // delivered ahead, they owe cash
    else if(paidFrac>delivFrac+1e-9)order='Open · Deferred';           // paid ahead, you owe salt
  }
  let cls=order==='Completed'?'paid':order==='Pending'?'pendingt':'open';
  if((t.settle==='barter'||t.waived||t.rebate)&&payFull&&delFull){order='In-Kind';cls='inkind';}
  /* A DEFAULTED SALE READS Default, AS A DEFAULTED LOT DOES IN poStat.
     Unread, the flag leaves the row at Open. Advance, the Ledger's Default filter matches
     nothing, and the Approve card paints a written-off debt in the design system's word for
     settled. pay and deliv are left as computed, because they are still true: unpaid, and
     delivered. Only the order word and its class change. It sits AFTER cancelled, which
     returns above and wins, and after In-Kind, which cannot coincide with it because In-Kind
     requires payFull. */
  if(t.defaulted){order='Default';cls='def';}
  return {order,cls,pay,deliv};
}
function txDates(s){
  const am=(s.amend||[]).filter(a=>a&&!a.undone);   /* plan 4: a step undone moved nothing */
  const unitSteps=am.filter(a=>a.kind==='Fulfilment'&&+a.kg>0.0001);
  const cashSteps=am.filter(a=>+a.cash>0.0001);
  const phys=txPhys(s), eff=txEffDeliv(s), paid=txPaid(s);
  const owedS=txOwed(s);   /* paid in full is the goods and the delivery */
  const full=s.qty>0&&eff>=s.qty-0.01, fullPaid=owedS>0&&paid>=owedS-0.01;
  let dOn=null,dSrc=null,pOn=null,pSrc=null;
  if(s.cancelled){return {dOn:null,dSrc:'cancelled',pOn:null,pSrc:'cancelled',full:false,fullPaid:false};}
  if(eff>0.0001){
    if(!full){dSrc='partial';}
    else if(unitSteps.length){dOn=unitSteps[unitSteps.length-1].date||s.date;dSrc='trail';}
    else if(s.deliveredOn){dOn=s.deliveredOn;dSrc='stated';}
    else if(phys>0.0001||eff>0.0001){dOn=s.date;dSrc='assumed';}
  }else{dSrc='undelivered';}
  if(paid>0.0001){
    if(!fullPaid){pSrc='partial';}
    else if(cashSteps.length){pOn=cashSteps[cashSteps.length-1].date||s.date;pSrc='trail';}
    else if(s.paidOn){pOn=s.paidOn;pSrc='stated';}
    else{pOn=s.date;pSrc='assumed';}
  }else{pSrc='unpaid';}
  return {dOn,dSrc,pOn,pSrc,full,fullPaid};
}
function poRecvUnits(p){
  /* A CANCELLED LOT IS NOT A LOT. Nothing here tested it, so a cancelled purchase kept its
     units in stock, its cost in the basis and its quantity in "still to arrive", while the control
     that cancelled it promised in its own hint that the row leaves every figure on the desk. The
     cancellation gate only lets a lot be cancelled when nothing has arrived, so on today's book
     this changes no figure; it is the state the gate ADMITS that this closes. */
  if(p.cancelled)return 0;
  if(p.defaulted)return 0;
  /* a PENDING lot is agreed and nothing more: no money has moved and no salt has landed,
     so it must not be read as received. Without this it defaults to fully received and
     silently walks into stock, the cost basis and therefore every margin on the desk. */
  if(p.pending)return 0;
  if(p.receivedQty!=null)return Math.max(0,Math.min(+p.receivedQty,p.qty));
  return p.inTransit?0:p.qty;
}
/* DELIBERATELY NO CANCELLED TEST, and this is the one of the four that must not have one.
   Money that left the bank still left it: the desk already states that rule beside outRM, "a
   defaulted lot was still paid for". A cancelled lot that was paid for is a REFUND DUE from the
   supplier, which is what the sale side calls it, and zeroing the payment here would erase the
   fact rather than record the claim. What a cancelled lot must not do is look like an unpaid
   BILL, and billsOut is where that is handled. */
function poCash(p){
  if(p.pending)return 0;                       // agreed only: no money has moved
  if(p.cash!=null)return +p.cash;              // an explicit figure always wins
  return p.status==='paid'?+p.total:0;         // only a row that SAYS paid is assumed paid
}
function poLive(p){return !p.pending&&!p.defaulted&&!p.cancelled;}
/* ====== WHAT A LOT IS ====================================================
   The lot's status sits here beside the sale's (txStat), so the two answer the same
   questions alike; kept apart they drift. The desk's ledgerBuy is a one-line wrapper, as
   txStat is.
     CANCELLED: it needs its own branch. poCash is deliberately unguarded, because money
     that left the bank has left it, so without one a cancelled lot already paid for reads Paid
     and Undelivered and falls through to `Open - Deferred`, which on a purchase says the
     supplier owes you SALT on an order that is off. The supplier owes you the MONEY. Same
     words as on the sale. Three sites in the Ledger's own card render test for
     si.order==='Cancelled': ledFinal, `completed`, stateCls.
     UNPRICED: `paid>=total-0.009` on a total of nothing is `0>=-0.009`, which is true, so
     without the test a lot agreed before its price was struck reads Paid, and once the salt
     lands Completed: settled, nothing owed, on a row whose whole point is that the figure is
     not decided. txStat answers `Unpriced` here. Only the two pay predicates differ for it.
   `deliv` IS HARDCODED ON BOTH TERMINAL BRANCHES, deliberately, and on the same footing as
   txStat's: applyAmend refuses to cancel a lot that has received (it picks the ruler by
   direction) and correctionFaults refuses cancelled-and-moved on either side, so a
   cancelled lot carrying delivery cannot be written. If those guards come off, this goes
   with them.
   AND `pay` ON THE DEFAULT BRANCH IS MEASURED, not asserted: a flat 'Paid' is false the
   moment the flag is set on a lot that never paid. */
function poStat(p){
  const paid=poCash(p);
  if(p.defaulted)return {order:'Default',cls:'def',pay:paid>0.009?'Paid':'Unpaid',deliv:'Undelivered'};
  if(p.cancelled)return {order:'Cancelled',cls:'def',pay:paid>0.009?'Refund due':'Unpaid',deliv:'Undelivered'};
  const payFull=p.unpriced?false:paid>=p.total-0.009, payNone=paid<=0.009;
  const pay=p.unpriced?'Unpriced':payFull?'Paid':payNone?'Unpaid':'Partial';
  const r=poRecvUnits(p);
  const deliv=r<=0.0001?'Undelivered':(r>=p.qty-0.0001?'Delivered':'Partial');
  const order=(payFull&&deliv==='Delivered')?'Completed':(payNone&&deliv==='Undelivered')?'Pending':(deliv==='Delivered'?'Open · Advance':'Open · Deferred');
  return {order,cls:order==='Completed'?'paid':/^Open/.test(order)?'open':'pendingt',pay,deliv};
}
function poRate(p){return p.qty>0?p.total/p.qty:0;}
/* ====== WHAT A LOT STILL OWES ITS SUPPLIER ===============================
   One answer for every reader: readers that each exclude a DIFFERENT subset of {pending,
   cancelled, defaulted} give the owner different figures for one question, and the
   difference stays hidden while they all read 0. poLive is the rule for whether a lot is
   live; what it owes is that rule and a subtraction, and it lives here.
   THE FLOOR AT ZERO IS PART OF THE RULE: without Math.max an overpaid lot subtracts from
   what the other lots owe and quietly reduces the total. */
function poOwed(p){return poLive(p)?Math.max(0,+(+p.total-poCash(p)).toFixed(2)):0;}
/* without the cancelled test this returns the WHOLE quantity as still to arrive, because
   poRecvUnits reads nothing received and the subtraction then has nothing to take away.
   A DEFAULTED LOT IS NOT STILL TO ARRIVE EITHER, for the same arithmetic and a plainer
   reason: the supplier took the money and sent nothing, which is the definition of the flag. A
   reader that does not filter defaulted by hand is not told it is coming. */
function poOpenUnits(p){return (p.cancelled||p.defaulted)?0:+(p.qty-poRecvUnits(p)).toFixed(4);}
/* A SUPPLIER'S LOSS ON A LOT (written off at once, no
   ladder). The book's one supplierReceivable stays ONE object, SF6-KLC's: a list would make bookApply refuse a served
   book and change the Book's storage kind. Every other defaulted lot paid for is read off its own row instead, {rid, party, amount,
   since, writtenOffOn}: the cash that left (poCash), the lot's date and the day of its Default step. The lot the object speaks for (its
   party, on its since) is the object's and is never counted twice; a lot that paid nothing lost nothing. */
function supplierLosses(purchases,sr){
  return (purchases||[]).filter(p=>p&&p.defaulted&&poCash(p)>0.009&&!(sr&&p.supplier===sr.party&&p.date===sr.since))
    .map(p=>({rid:p.rid||null,party:p.supplier||null,amount:+poCash(p).toFixed(2),since:p.date||null,writtenOffOn:p.defaultedOn||null}));
}
function provRate(days){return days>=21?1:days>=14?0.75:days>=8?0.5:days>=4?0.25:0;}
/* A DECLARED DEFAULT PROVISIONS IN FULL. The ladder measures how likely money is to come
   by how long it has been out; a default is his statement that it will not come at all, and it
   beats the ladder the way the supplier write-off beats it four lines below in the walk. This is
   the ONE reader of that fact for the sale side. Every net-of-ladder figure on the desk goes
   through it. THE DEFAULT IS WRITTEN OFF: txAdvance reads
   nothing owed on a defaulted sale, so it reaches no receivable at all, and txWrittenOff carries
   the figure to what was lost (the P&L, the month's charge, the bad-debt rate, the party's quote).
   The rate still answers 1 for a caller that hands it the row. The supplier readers keep calling
   provRate directly: that side has its own rule and its own record. */
/* V5, HIS ANSWERS: A SALE'S LADDER IS ITS OWN AND COUNTS FROM THE HANDOVER. Nothing on the handover day,
   then 25%, 50% and 75% a day, and all of it from the fourth day, the day the Counter locks the account. The day is the
   one the goods still unpaid were collected or delivered (txUnpaidSince), the order date only for a row that names none.
   The supplier side keeps provRate above. */
const SALE_FULL_DAYS=4;
function saleLadder(days){return days>=SALE_FULL_DAYS?1:days>=3?0.75:days>=2?0.5:days>=1?0.25:0;}
function saleProvSince(s){return (s&&(txUnpaidSince(s)||s.date))||null;}
function saleProvRate(s,days){return (s&&s.defaulted)?1:saleLadder(days);}
/* ============ WHAT THE INVENTORY IS CARRIED AT ============
   Every book's inventory rate is DERIVED here from the lots and nothing typed remains: a rate
   rolled by hand or by the fold, lot by lot, falls behind the book.
   THE METHOD: units leave oldest first (FIFO), so the
   units on hand are the NEWEST ones: the stock (counted where a count stands, else the walk, the
   walk's own currentStock) is allocated newest-first onto the book's received lots, and the rate is
   the units-weighted rate of those allocations. A lot is live and received (poLive, poRecvUnits):
   pending, defaulted, cancelled and in-transit units hold no stock. The rate is the GOODS rate,
   poRate, the total over the quantity bought; freight is left out because every reader adds it
   separately (Financials' "before freight in", freightPerUnit on the IAS 2 line). Stock beyond
   every lot sits on the opening at its costPerKg; where the opening has no cost those units are
   left out of the weighting rather than valued at nothing. At or under nought there is nothing to
   weigh, so the rate is the newest received lot's, else the opening's, else null (the caller's
   fallback). lotOutlook's allocation is this one: lotAlloc is what it walks. Rounded to 4 places,
   the precision the pricing snapshot carries. */
function lotAlloc(purchases,stock){
  const lots=(purchases||[]).filter(p=>poLive(p)&&poRecvUnits(p)>0.0001)
    .map(p=>({p:p,recv:poRecvUnits(p),date:p.receivedOn||p.date}))
    .sort((a,b)=>{const x=a.date,y=b.date;if(!x||!y)return (!x&&!y)?0:(!x?1:-1);return x<y?-1:x>y?1:0;});
  let inv=+stock||0;
  for(let i=lots.length-1;i>=0;i--){const left=+Math.min(lots[i].recv,Math.max(0,inv)).toFixed(2);inv-=left;lots[i].left=left;}
  return {lots:lots,beyond:Math.max(0,+inv.toFixed(2))};
}
function stockBasis(purchases,stock,opening){
  const A=lotAlloc(purchases,stock), op=opening||{};
  const opRate=(op.costPerKg!=null&&Number.isFinite(+op.costPerKg))?+op.costPerKg:null;
  const parts=A.lots.filter(l=>l.left>0.0001).map(l=>({rid:l.p.rid||null,date:l.date,units:l.left,rate:poRate(l.p)}));
  let units=0,rm=0;
  parts.forEach(x=>{units+=x.units;rm+=x.units*x.rate;});
  if(A.beyond>0.0001&&opRate!=null){units+=A.beyond;rm+=A.beyond*opRate;}
  const newest=A.lots.length?poRate(A.lots[A.lots.length-1].p):null;
  const rate=units>0.0001?rm/units:(newest!=null?newest:opRate);
  return {rate:rate==null?null:+rate.toFixed(4),parts:parts,onOpening:A.beyond,openingRate:opRate,
    from:units>0.0001?'lots':(newest!=null?'newest lot':(opRate!=null?'opening':null))};
}
/* COGS A UNIT, HIS SETTLED RULE (salt first; oil, candy and rice to follow): the LATEST purchase entry's
   quote total plus its trip freight, over its units. Not the shelf's weighted goods rate (stockBasis above, which is
   what the inventory is CARRIED at and leaves freight out), not a trailing average, and no leakage. The caller passes one
   book's lots. A lot counts once something of it has landed (poLive, poRecvUnits), on its receivedOn else its date; with
   `onOrBefore`, a lot landing after that day is not yet the latest. On one day the lot later in the list wins, so a lot
   appended after the book (a drafted one) is the newer. The row itself comes back as `p` for its caller to name.
   HIS ANSWERS: A SMALL LOT NO LONGER SETS THE FLOOR. The book's
   minimum is COST_MIN in the rules, read here by the newest lot's book (no product is salt), so no caller can forget it. When the
   newest lot holds that many units or more, the answer is that lot alone, exactly as before. Under it, the lots that may be read are
   taken newest first, each at its own quote and freight over its units received, the last only for the units still needed: cost is
   what the newest N units cost. Lots that together fall short are all taken whole. p, rid and date stay the newest lot's; quote,
   freight and units are the shares counted, rate their sum over the units; and `lots` ([{rid, date, units, rate, draft}], newest
   first) names each lot, the units taken from it and its own rate. `lots` is present only when a blend is in force.
   A LOT HE WAS GIVEN IS NO PURCHASE AND SETS NO COST. Its quote is nought, so it is passed over,
   whatever its trip cost, as the snapshot's windowLots always did: read as the latest lot it would put COGS and the Floor at 0, or at the trip alone.
   With no paid lot the book prices as one never bought. */
function latestCogs(purchases,onOrBefore){
  const live=[];
  (purchases||[]).forEach((p,i)=>{
    if(!p||!poLive(p)||!(poRecvUnits(p)>0.0001)||!(+p.qty>0)||!(+p.total>0)||!Number.isFinite(+p.total))return;
    const d=p.receivedOn||p.date||null;
    if(onOrBefore&&d&&d>onOrBefore)return;
    live.push({p:p,date:d,i:i});
  });
  if(!live.length)return null;
  /* newest first: the later landed day, an undated lot the oldest, and on one day the later in the list */
  live.sort((a,b)=>{const x=a.date||'',y=b.date||'';return x<y?1:x>y?-1:b.i-a.i;});
  /* a lot partly landed is costed over the units RECEIVED, the whole quote and freight on what is on the
     shelf, so the floor never rests on goods still on the road; a lot with nothing received is not landed and is passed over */
  const lotOf=x=>{const p=x.p,fr=Number.isFinite(+p.freight)?+p.freight:0,u=Math.min(+p.qty,poRecvUnits(p));return {p:p,date:x.date,quote:+p.total,freight:fr,units:+u,rate:+((+p.total+fr)/u).toFixed(4)};};
  const n=lotOf(live[0]), book=n.p.product||'salt', min=+((PRICING_RULES.COST_MIN||{})[book])||0;
  if(!(n.units<min-0.0001))return {p:n.p,rid:n.p.rid||null,date:n.date,quote:n.quote,freight:n.freight,units:n.units,rate:n.rate};
  let need=min,quote=0,freight=0,units=0;const lots=[];
  for(const x of live){
    if(!(need>0.0001))break;
    if((x.p.product||'salt')!==book)continue;
    const L=lotOf(x),take=Math.min(L.units,need),f=take/L.units;
    quote+=L.quote*f;freight+=L.freight*f;units+=take;need-=take;
    lots.push({rid:L.p.rid||null,date:L.date,units:+take.toFixed(4),rate:L.rate,draft:L.p._draft||null});
  }
  return {p:n.p,rid:n.p.rid||null,date:n.date,quote:+quote.toFixed(6),freight:+freight.toFixed(6),units:+units.toFixed(4),rate:+((quote+freight)/units).toFixed(4),lots:lots};
}
/* HIS WORD: THE COST SALT'S FLOOR STANDS ON IS THE HIGHER SIDE OF THE UNSOLD LOTS. "It cannot be the latest lots as that may
   underprice existing lots. It cannot be average of lots too. It should be the higher side of the average price of the current unsold lots." So:
   the units still on the shelf by lot (lotAlloc, the oldest leaving first), their plain average weighed by units, and then the average of only the
   lots at that average or over it. A lot's rate is its quote and freight over the units it was ordered for: a lot part landed has its other units
   still to come, so what has landed is not charged with the whole bill. A lot he was given sets no cost, as in latestCogs. `lots` names each lot
   counted, the highest first; null with nothing unsold. It is the Floor's cost and nothing else's (RULES.unsoldFloor names the books): COGS, a sale's
   own cost, the partner's price, the Median, the associate's reward step and the loyalty unit stay on latestCogs, what a lot costs to replace. */
function unsoldCogs(purchases,stock){
  const left=lotAlloc((purchases||[]).filter(p=>p&&+p.qty>0),stock).lots.filter(l=>l.left>0.0001&&+l.p.total>0&&Number.isFinite(+l.p.total))
    .map(l=>({rid:l.p.rid||null,date:l.date||null,units:l.left,rate:+((+l.p.total+(Number.isFinite(+l.p.freight)?+l.p.freight:0))/+l.p.qty).toFixed(4)}));
  const sum=(L,f)=>L.reduce((a,l)=>a+f(l),0), avg=L=>sum(L,l=>l.units*l.rate)/sum(L,l=>l.units);
  if(!left.length)return null;
  const mean=avg(left), high=left.filter(l=>l.rate>=mean-0.00005).sort((a,b)=>b.rate-a.rate);
  return {rate:+avg(high).toFixed(4),units:+sum(high,l=>l.units).toFixed(4),mean:+mean.toFixed(4),lots:high};
}
/* ============ A VENDOR'S FIGURES (the Vendors plan) ============
   ONE COPY, TWO DRAWINGS. The Desk's Sourcing tab (its supplierStats, now a one-line wrapper) and Salt Admin's Vendors
   readings both call these, so the two can never tell one vendor two ways. Everything is read off the lots and the day
   passed in, never a page's PROD or TODAY.
   A LOT'S OWN RATE is its quote and freight over the units it landed, the lot alone. Never latestCogs, which blends a
   small lot with the lots before it (COST_MIN): p057 reads its own 94 a unit while candy's cost reads 47.20. The
   vendor page shows each lot's own rate and says so; the book's cost a unit is the trade reading's. A lot that has
   landed nothing (pending, cancelled, defaulted, in transit) has no rate. */
function lotRate(p){
  if(!p||!poLive(p)||!Number.isFinite(+p.total))return null;
  const u=Math.min(+p.qty,poRecvUnits(p));
  if(!(u>0.0001))return null;
  const landed=+p.total+(Number.isFinite(+p.freight)?+p.freight:0);
  return +(landed/u).toFixed(4);
}
/* LEAD TIME: whole days from the day a lot was ordered (`date`) to the day its goods were received (`receivedOn`), once
   something has landed. Unknown (null) without both days, and when the goods read as landing before the order: that is a
   date moved by a correction (p057), not a lead time. */
function lotLead(p){
  if(!p||!(poRecvUnits(p)>0.0001)||!p.date||!p.receivedOn)return null;
  const n=dayNo(p.receivedOn)-dayNo(p.date);
  return Number.isFinite(n)&&n>=0?n:null;
}
/* A DELIVERY MARK is a contacts row {how:'delivery', lot, onTime, quality, short, note, at}, keyed by `lot`, never `rid`
   (the Book keys any row carrying a rid by it). The newest mark on a lot speaks for it: a later mark corrects an earlier. */
function lotMark(marks,rid){
  let m=null;
  if(!rid)return null;
  (marks||[]).forEach(c=>{if(c&&c.how==='delivery'&&c.lot===rid&&(!m||String(c.at||c.date||'')>=String(m.at||m.date||'')))m=c;});
  return m;
}
/* UNITS SHORT: what the newest mark on a lot says never came, never more than was ordered; nought where no mark says so.
   Nothing on the lot itself keeps a shortfall (p057's missing units left no trace when its quantity was corrected). */
function lotShort(p,marks){
  const m=p?lotMark(marks,p.rid):null,s=m?+m.short:0;
  return Number.isFinite(s)&&s>0?+Math.min(s,+p.qty||0).toFixed(4):0;
}
/* ON TIME, once known: the goods-received day against the expected day (`expectedOn`) on a lot that has landed, else the newest
   mark's word; unknown (null) otherwise. THE DATES WIN: two days he set and the goods
   kept say more than a tap, so a mark speaks only where a day is missing. */
function lotOnTime(p,marks){
  if(p&&poRecvUnits(p)>0.0001&&p.expectedOn&&p.receivedOn)return String(p.receivedOn).slice(0,10)<=String(p.expectedOn).slice(0,10);
  const m=p?lotMark(marks,p.rid):null;
  if(m&&typeof m.onTime==='boolean')return m.onTime;
  return null;
}
/* ONE ROW A VENDOR A BOOK. The Desk passes one book's lots (pPurch(PROD)) and gets its Sourcing rows exactly as before:
   one a supplier, every figure the one supplierStats worked out on the page. Salt Admin passes every book's lots and gets
   a row for each vendor in each book it sold, keyed by `opts.key` (the readings pass ownerCode, so a resale account's
   lots sit on its owner's row). Kept from the page's own comments:
     THE SHARES ARE PER BOOK, ALWAYS. One table across books would put an oil supplier at 7 a unit beside a salt supplier at
       50 and call one of them 81% of supply, counting units of oil against units of salt. Each book's rows share
       out that book's units alone, whatever the caller passes.
     A PENDING LOT IS NOT A LOT: agreed only, no money moved and nothing landed. Counted as agreed, never in the lots, the
       units, the rates or the days.
     THE RECENT WINDOW is the 30 days the pricing engine reads for the buy rate: all-time share flatters a book that has
       changed hands, so both are reported.
     THE NEWEST RATE IS THE NEWEST DATED LOT'S: an undated lot is not known to be last.
   Beside the Desk's figures each row carries what Salt Admin draws: `landed`, each landed lot's own rate ([{rid, date,
   units, rate}], newest landed first, an undated lot last, on one day the later in the list first), the newest of them
   (`rateNow`) and their range. */
function vendorStats(lots,today,opts){
  const o=opts||{},keyOf=typeof o.key==='function'?o.key:(p=>p.supplier);
  const T=(today instanceof Date)?today:new Date(today);
  const m={},byBook={};
  (lots||[]).forEach(p=>{
    if(!p)return;
    const id=keyOf(p),book=p.product||'salt',k=book+'|'+id;
    (byBook[book]=byBook[book]||[]).push(p);
    if(!m[k])m[k]={id,book,lots:0,kg:0,rm:0,recvUnits:0,defaults:0,defaultRM:0,pending:0,pendingUnits:0,first:p.date,last:p.date,rates:[],_lots:[]};
    const r=m[k];
    r._lots.push(p);
    if(p.pending){if(!p.cancelled){r.pending++;r.pendingUnits+=p.qty;}return;}
    r.lots++;r.kg+=p.qty;r.rm+=p.total;r.recvUnits+=poRecvUnits(p);
    r.rates.push({r:+(p.total/p.qty).toFixed(2),d:p.date,kg:p.qty});
    if(p.defaulted){r.defaults++;r.defaultRM+=p.total;}
    if(p.date<r.first)r.first=p.date;if(p.date>r.last)r.last=p.date;
  });
  const RECENT=30,from=new Date(T.getTime()-RECENT*86400000);
  const recentUnits=p=>(!poLive(p)||new Date(p.receivedOn||p.date)<from)?0:p.qty;
  const tot={},rtot={};
  Object.keys(byBook).forEach(b=>{
    tot[b]=Object.values(m).filter(r=>r.book===b).reduce((a,r)=>a+r.kg,0)||1;
    rtot[b]=byBook[b].reduce((a,p)=>a+recentUnits(p),0)||1;
  });
  return Object.values(m).map(r=>{
    const L=r._lots;delete r._lots;
    r.recentUnits=+L.reduce((a,p)=>a+recentUnits(p),0).toFixed(2);
    const landed=L.map((p,i)=>({p:p,i:i,rate:lotRate(p),date:p.receivedOn||p.date||null})).filter(x=>x.rate!=null)
      .sort((a,b)=>{const da=a.date||'',db=b.date||'';return da<db?1:da>db?-1:b.i-a.i;})
      .map(x=>({rid:x.p.rid||null,date:x.date,units:+Math.min(+x.p.qty,poRecvUnits(x.p)).toFixed(4),rate:x.rate}));
    const own=landed.map(x=>x.rate);
    return Object.assign(r,{
      share:+(r.kg/tot[r.book]*100).toFixed(1),
      recentShare:+(r.recentUnits/rtot[r.book]*100).toFixed(1),
      recentDays:RECENT,
      quiet:dayAge(T,r.last),
      wavg:r.kg>0?+(r.rm/r.kg).toFixed(2):null,
      best:r.rates.length?Math.min.apply(null,r.rates.map(x=>x.r)):null,
      worst:r.rates.length?Math.max.apply(null,r.rates.map(x=>x.r)):null,
      fill:r.kg>0?+(r.recvUnits/r.kg*100).toFixed(0):null,
      lastRate:r.rates.length?r.rates.slice().sort((a,b)=>{const x=a.d||'',y=b.d||'';return x<y?1:x>y?-1:0;})[0].r:null,
      landed:landed,
      rateNow:landed.length?landed[0].rate:null,
      rateLow:own.length?Math.min.apply(null,own):null,
      rateHigh:own.length?Math.max.apply(null,own):null});
  }).sort((a,b)=>b.kg-a.kg);
}
/* A VENDOR'S DELIVERIES across every book it sold, all time beside the last `opts.days` (90 unless asked), a lot in the
   window by the day it was ordered: lead time, the median of the lots' known lead times; on time, of the lots whose timing
   is known; units short over units ordered, on live lots; quality, the mean of the newest mark's 1 to 5 on each marked
   lot; and the lots cancelled and never delivered (defaulted) beside every lot, a pending one included. */
function vendorDeliveries(lots,today,opts){
  const o=opts||{},keyOf=typeof o.key==='function'?o.key:(p=>p.supplier),marks=o.marks||[];
  const T=(today instanceof Date)?today:new Date(today),days=o.days!=null?+o.days:90;
  const since=dayIso(dayNo(T.toISOString())-days);
  const tally=L=>{
    const leads=L.map(lotLead).filter(n=>n!=null).sort((a,b)=>a-b),h=leads.length>>1;
    const timed=L.map(p=>lotOnTime(p,marks)).filter(x=>x!=null);
    const live=L.filter(p=>poLive(p));
    const q=L.map(p=>lotMark(marks,p.rid)).filter(x=>x&&Number.isFinite(+x.quality)&&+x.quality>=1&&+x.quality<=5).map(x=>+x.quality);
    return {lots:L.length,
      lead:leads.length?(leads.length%2?leads[h]:+((leads[h-1]+leads[h])/2).toFixed(1)):null,leadOf:leads.length,
      onTime:timed.filter(Boolean).length,timed:timed.length,
      short:+live.reduce((a,p)=>a+lotShort(p,marks),0).toFixed(4),ordered:+live.reduce((a,p)=>a+(+p.qty||0),0).toFixed(4),
      quality:q.length?+(q.reduce((a,x)=>a+x,0)/q.length).toFixed(1):null,marked:q.length,
      cancelled:L.filter(p=>p.cancelled).length,never:L.filter(p=>p.defaulted&&!p.cancelled).length};
  };
  const by={};
  (lots||[]).forEach(p=>{if(!p)return;const id=keyOf(p);(by[id]=by[id]||[]).push(p);});
  return Object.keys(by).map(id=>({id:id,days:days,all:tally(by[id]),recent:tally(by[id].filter(p=>p.date&&String(p.date).slice(0,10)>=since))}));
}
/* ============ THE WALK (was recompute) ============
   Everything the desk's tabs read about a product is set by one pass over that product's
   rows: what arrived, what left, what the shelf carries, what is owed each way, and what the
   book earned. Ported verbatim; the globals it used to set are the fields of W, and the facts
   it used to read are the fields of I:
     sales, purchases   this product's rows only, or oil sold would eat salt off the shelf
     opening            {qty, costPerKg, stated, uncounted} for the product
     isSalt             loans and the supplier receivable are salt arrangements
     loanUnits             units drawn against loans, net: lent out less borrowed in (salt only; pre-opening loans are inside the opening count)
     counted            the hand count that beats the ledger, or null when this book was never counted
     supplierReceivable {amount, since, status} or null
     today              the as-of date, for ageing the receivables
     wavgBuyPrev        the weighted buying rate as it stood before this pass: goodwill is
                        valued with it, exactly as the desk always has, because that line runs
                        before the rate is recomputed */
function daysBetween(today,d){return Math.floor((today-new Date(d))/86400000+1e-9);}
/* ONE RULE FOR AN AGE, AND ONE COPY OF IT: the desk's dAge is a one-line wrapper over it, since
   a second floor would drift.
   WHAT IT IS FOR. A date ahead of the clock is either a mistyped
   row or a clock stepped back; unfloored, the same money reads -16d on one surface and 0d out
   on another. AND AN ABSENT DATE IS NOT A DAY COUNT: dbet(undefined)
   is NaN, Math.max(0,NaN) is NaN, and NaN prints as NaNd ago and compares false against every
   threshold, so a party with an undated order falls out of the overdue tile rather than showing
   wrong. null is the trap and it is worse than undefined, because new Date(null) is the epoch and a
   finiteness test waves twenty thousand days straight through; an undated row on this book stores
   null, not undefined, so that is the case that actually occurs.
   It takes a date or a day count, because half the sites hold one and half the other. */
function dayAge(today,d){
  if(d===null||d===undefined||d==='')return 0;
  const n=(typeof d==='number')?d:daysBetween(today,d);
  return Number.isFinite(n)?Math.max(0,n):0;
}
function walk(I){
  const _S=I.sales||[], _B=I.purchases||[];
  const today=(I.today instanceof Date)?I.today:new Date(I.today);
  const dbet=d=>daysBetween(today,d);          /* SIGNED: for a countdown to a future date */
  const dage=d=>dayAge(today,d);               /* FLOORED: for how long ago, which is what a ladder eats */
  const W={};
  W.receivedPO=_B.filter(p=>!p.defaulted&&poRecvUnits(p)>0.0001);
  W.defaultPO=_B.filter(p=>p.defaulted);
  /* goodwill is an EXPENSE, not a sale. The row stays in sales so the salt it
     moved still leaves the shelf; it is only kept out of the priced set. */
  W.pricedSales=_S.filter(s=>{const o=txStat(s).order;return o!=='Pending'&&o!=='Cancelled'&&!s.goodwill;});
  W.goodwillRM=+_S.filter(s=>s.goodwill).reduce((a,s)=>a+(s.qty||0)*txUnitCost(s,I.wavgBuyPrev),0).toFixed(2);
  /* the cost basis follows the units ACTUALLY ON THE SHELF, valued at the rate of the lot they
     came off: a part-delivered lot enters as it lands, not whole on the first unit */
  W.buyUnits=W.receivedPO.reduce((s,p)=>s+poRecvUnits(p),0);
  W.buyRM=W.receivedPO.reduce((s,p)=>s+poRecvUnits(p)*poRate(p),0);
  const _op=I.opening||{qty:0,costPerKg:null,stated:null,uncounted:true};
  const openInCost=_op.costPerKg!=null;
  const costUnits=W.buyUnits+(openInCost?_op.qty:0);
  const costRM=W.buyRM+(openInCost?_op.qty*_op.costPerKg:0);
  W.wavgBuy=costUnits>0?costRM/costUnits:0;                 // no lots yet is not a division by nothing
  const loanUnits=I.isSalt?(+I.loanUnits||0):0;
  const drawnUnits=_S.reduce((a,s)=>a+txPhys(s),0)+loanUnits;
  W.soldUnits=drawnUnits;
  W.ledgerStock=+(_op.qty+W.buyUnits-drawnUnits).toFixed(2);
  /* A COUNT AND A ZERO ARE DIFFERENT CLAIMS: a counted shelf beats the ledger; a book never
     counted falls back to what the ledger says rather than inventing a count. */
  const _cnt=I.counted;
  W.stockCounted=_cnt!=null;
  W.currentStock=+((_cnt!=null?_cnt:W.ledgerStock)).toFixed(2);
  W.selfUse=W.stockCounted?Math.max(0,+(_op.qty+W.buyUnits-drawnUnits-W.currentStock).toFixed(2)):0;
  /* the same difference the other way: a count ABOVE the ledger is a surplus, not shrinkage,
     and flooring selfUse to zero hid it entirely (round six). The reconciliation prints it;
     nothing else reads it, so pricing and the P&L are untouched. */
  W.surplus=W.stockCounted?Math.max(0,+(W.currentStock-(_op.qty+W.buyUnits-drawnUnits)).toFixed(2)):0;
  /* what the inventory is carried at, derived from this book's lots and this stock. A book
     with no received lot and no opening cost has nothing to weigh, and takes the fallback the desk has
     always given it, this book's own weighted buying rate, which is 0 for such a book. */
  W.stockBasis=stockBasis(_B,W.currentStock,_op);
  W.stockCost=W.stockBasis.rate!=null?W.stockBasis.rate:W.wavgBuy;
  W.revTotal=W.pricedSales.reduce((a,s)=>a+(s.total||0)-txPendRM(s),0);   // net of any pending tail on a part-moved order
  W.revCollected=_S.reduce((a,s)=>a+bookCash(s,I.refunds),0);   // less the refunds raised on each row (bookCash)
  /* AR = advance only: pending unpaid-and-undelivered is not a receivable */
  W.arList=_S.filter(s=>txAdvance(s)>0.009);
  W.arGross=W.arList.reduce((a,s)=>a+txAdvance(s),0);
  W.ar=Math.max(0,+W.arList.reduce((a,s)=>a+txAdvance(s)*(1-saleProvRate(s,dage(saleProvSince(s)))),0).toFixed(2)); // net of provisioning, aged from the handover (V5); a written-off default is not on the list
  W.advTotal=W.arGross;
  W.writtenOffRM=+_S.reduce((a,s)=>a+txWrittenOff(s),0).toFixed(2);   // off the receivables, still a loss
  W.defUnits=+_S.reduce((a,s)=>a+txDeferUnits(s),0).toFixed(2);
  const _sr=I.isSalt?(I.supplierReceivable||null):null;
  W.supRecovGross=_sr?_sr.amount:0;
  const srDays=_sr?dage(_sr.since):0;
  W.supRecovNet=(_sr&&_sr.status==='writtenOff')?0
    :+(W.supRecovGross*(1-provRate(srDays))).toFixed(2);
  /* every other defaulted lot this book paid for, written off at once (supplierLosses); the object above keeps its own */
  W.supLost=supplierLosses(_B,_sr);
  W.supLostRM=+W.supLost.reduce((a,l)=>a+l.amount,0).toFixed(2);
  W.cogs=W.pricedSales.reduce((a,s)=>a+(s.qty-txPendUnitsRaw(s))*txUnitCost(s,W.wavgBuy),0);  // no cost against salt not yet moved
  W.grossMargin=W.revTotal-W.cogs;W.marginPct=W.revTotal>0?W.grossMargin/W.revTotal*100:0;
  return W;
}
/* ============ COVER ============ how many days the free shelf lasts at the rate actually shipped */
function coverStats(S){
  const MS=86400000, today=(S.today instanceof Date)?S.today:new Date(S.today);
  const rows=S.pricedSales||[];
  const win=n=>{const from=new Date(today.getTime()-n*MS);
    return +rows.filter(s=>new Date(s.date)>=from).reduce((a,s)=>a+txPhys(s),0).toFixed(2);};
  const units14=win(14),units28=win(28);
  const rate14=+(units14/14).toFixed(3),rate28=+(units28/28).toFixed(3);
  const rate=rate14>0?rate14:rate28;
  const free=+(S.currentStock-S.defUnits).toFixed(2),usable=Math.max(0,free);
  const days=rate>0?+(usable/rate).toFixed(1):null;
  const zero=days!=null?new Date(today.getTime()+days*MS):null;
  return {units14,units28,rate14,rate28,rate,free,days,zero,
    reorderAt:S.reorderUnits,below:free<S.reorderUnits,shortBy:+(S.reorderUnits-usable).toFixed(2)};
}
/* ============ RESTOCK FROM MEASURED DEMAND ============
   "What is the typical buy size, so I can plan to restock properly, as inefficient inventory is also
   as costly." Then: coverage dynamic, every trend and forecast off measured data points, and the
   reorder point on the same footing, never more than two weeks and never less than four days.
   ONE BOOK AT A TIME, EVERY INPUT MEASURED, and the desk gathers them (restockFor in the master):
     rows      the book's demand rows {date, qty}: priced, not cancelled, not a reward
     today     the desk's clock; free is on hand less what is owed out, as coverStats reads it
     tiers     the supplier's quote [{qty, total}]; leakPct the book's measured leak per lot
     rhythm    {dow:[7], pay, mid}, the Whiteboard's factors, already shrunk; payWin its pay window
     dues      [{date, units}] a named customer's usual lot on the day their own cadence says
     holidays  iso -> name; holVerifiedTo where that table stops
     leadDays  order to receipt, median; reviewDays the median gap between his lots (null: not measured)
   THE FORECAST is base x trend x weekday x pay window for each day ahead. Base is the units a day,
   weighted by recency (half-life 14 days) over every calendar day of the book, silent ones included.
   Trend is the slope of weekly units over up to the last eight full weeks, pulled towards none by
   n/(n+8) and capped at 50% either way. A holiday in the window is flagged and moves nothing until
   one has been traded through, the Whiteboard's rule. Any window's demand is the run rate or what
   the named customers are due to take in it, whichever is more, and both are reported.
   THE REORDER POINT is lead days plus safety stock over the base rate, clamped to 4 and 14 days (his
   bound); safety is 1.65 sigma of the last 28 days' daily units, over the lead and review days.
   THE LOT is the cheapest to HOLD, not to buy: a tier's rate carries the leak for half the lot's cover,
   and a lot the forecast would not sell inside 28 days is overstock and is not offered.
   Every division is guarded to null, never NaN; a book with no demand returns {empty:true}. */
function restockPlan(S){
  const MS=86400000, today=(S.today instanceof Date)?S.today:new Date(S.today);
  const rows=(S.rows||[]).filter(r=>r&&r.date&&+r.qty>0);
  if(!rows.length)return {empty:true,n:0};
  const div=(a,b)=>(b&&isFinite(b)&&isFinite(a))?a/b:null;
  const r2=v=>v==null?null:+v.toFixed(2);
  const iso=d=>d.toISOString().slice(0,10);
  const ageOf=d=>Math.round((today-new Date(d))/MS);
  const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
  /* ---- buy size: what one order looks like ---- */
  const qs=rows.map(r=>+r.qty).sort((a,b)=>a-b), n=qs.length, tot=qs.reduce((a,x)=>a+x,0);
  const pct=p=>{const k=(n-1)*p,lo=Math.floor(k),hi=Math.ceil(k);return r2(qs[lo]+(qs[hi]-qs[lo])*(k-lo));};
  const cnt={};qs.forEach(q=>{cnt[q]=(cnt[q]||0)+1;});
  const common=Object.keys(cnt).map(q=>({qty:+q,n:cnt[q]})).sort((a,b)=>b.n-a.n||a.qty-b.qty).slice(0,3);
  const sUp=S.smallUpTo!=null?S.smallUpTo:1, bFrom=S.bigFrom!=null?S.bigFrom:3;
  const bandOf=q=>q<=sUp+0.0001?'small':(q>=bFrom-0.0001?'big':'mid');
  const bands={small:{orders:0,units:0},mid:{orders:0,units:0},big:{orders:0,units:0}};
  qs.forEach(q=>{const b=bands[bandOf(q)];b.orders++;b.units+=q;});
  Object.keys(bands).forEach(k=>{const b=bands[k];b.units=r2(b.units);
    b.orderShare=r2(div(b.orders,n));b.unitShare=r2(div(b.units,tot));});
  const buy={n:n,conf:n>=40?'measured':'thin',median:pct(0.5),p25:pct(0.25),p75:pct(0.75),p90:pct(0.9),
    mean:r2(div(tot,n)),common:common,bands:bands,smallUpTo:sUp,bigFrom:bFrom};
  /* ---- base: units a day, recency weighted over every calendar day ----
     A BOOK YOUNGER THAN 28 DAYS IS READ OVER 28, the days before its first order counted silent. Two
     candy orders in three days read over three days forecast 174 unit a month and asked for 150 unit;
     no 28-day forecast stands on fewer than 28 days. The trend is read off the book's real weeks only. */
  const first=rows.map(r=>r.date).sort()[0];
  const span=Math.max(1,ageOf(first)+1), bSpan=Math.max(span,28);
  const byAge=new Array(bSpan).fill(0);
  rows.forEach(r=>{const a=ageOf(r.date);if(a>=0&&a<bSpan)byAge[a]+=+r.qty;});
  let wS=0,uS=0;byAge.forEach((u,a)=>{const w=Math.pow(0.5,a/14);wS+=w;uS+=w*u;});
  const base=div(uS,wS)||0;
  /* ---- trend: weekly units over up to eight full weeks, today being part of none ---- */
  const nW=Math.min(8,Math.floor((span-1)/7)), wk=[];
  for(let j=nW-1;j>=0;j--){let s=0;for(let a=1+7*j;a<=7+7*j;a++)s+=byAge[a]||0;wk.push(s);}
  let trendRaw=null,trend=0;
  if(nW>=2){
    const mx=(nW-1)/2, my=wk.reduce((a,x)=>a+x,0)/nW;
    let sxy=0,sxx=0;wk.forEach((y,x)=>{sxy+=(x-mx)*(y-my);sxx+=(x-mx)*(x-mx);});
    const rel=div(div(sxy,sxx),my);
    if(rel!=null){trendRaw=+rel.toFixed(4);trend=+clamp(rel*nW/(nW+8),-0.5,0.5).toFixed(4);}
  }
  /* ---- volatility: daily units over the last 28 days ---- */
  const last=byAge.slice(0,28), lm=last.reduce((a,x)=>a+x,0)/last.length;
  const sigma=last.length>1?Math.sqrt(last.reduce((a,x)=>a+(x-lm)*(x-lm),0)/(last.length-1)):0;
  const lead=Math.max(1,+S.leadDays||0);
  const reviewMeasured=S.reviewDays!=null&&+S.reviewDays>0;
  const review=reviewMeasured?+S.reviewDays:14;
  /* ---- the daily forecast ---- */
  const H=Math.max(28,Math.ceil(14+review)), R=S.rhythm||null, pw=S.payWin||(()=>false), hol=S.holidays||{};
  const days=[];
  for(let i=1;i<=H;i++){
    const dt=new Date(today.getTime()+i*MS), d=iso(dt);
    const fD=R&&R.dow&&R.dow[dt.getUTCDay()]!=null?R.dow[dt.getUTCDay()]:1;
    const fP=R?(pw(dt)?(R.pay!=null?R.pay:1):(R.mid!=null?R.mid:1)):1;
    const fT=clamp(1+trend*i/7,0.5,1.5);
    days.push({iso:d,units:base*fT*fD*fP,hol:hol[d]||null});
  }
  const dues=(S.dues||[]).filter(x=>x&&x.date&&+x.units>0)
    .map(x=>({date:x.date,units:+x.units,id:x.id||null,off:Math.max(1,-ageOf(x.date))}));
  const run=(a,b)=>days.reduce((s,d,k)=>s+d.units*Math.max(0,Math.min(k+1,b)-Math.max(k,a)),0);
  const named=(a,b)=>dues.filter(x=>x.off>a&&x.off<=b).reduce((s,x)=>s+x.units,0);
  const demand=(a,b)=>{const r=run(a,b),m=named(a,b);return {run:r2(r),named:r2(m),use:r2(Math.max(r,m)),by:m>r?'named':'run'};};
  /* ---- the reorder point ---- */
  const safety=1.65*sigma*Math.sqrt(lead+review);
  const cover=div(safety,base);
  const rawDays=cover==null?14:lead+cover;
  const rDays=+clamp(rawDays,4,14).toFixed(1);
  const bound=rawDays<4?'floor':(rawDays>14?'ceiling':null);
  const reorderUnits=demand(0,rDays).use;
  const free=+(+S.free||0).toFixed(2);
  /* ---- when the free inventory reaches the reorder point, and when it runs out, on the run rate ---- */
  const reach=lvl=>{if(free<=lvl+1e-9)return 0;let c=0;
    for(let k=0;k<days.length;k++){const u=days[k].units;if(free-(c+u)<=lvl+1e-9)return +(k+div(free-lvl-c,u)).toFixed(1);c+=u;}
    return null;};
  const reachD=reach(reorderUnits), coverD=reach(0);
  const dayISO=d=>d==null?null:iso(new Date(today.getTime()+Math.ceil(d)*MS));
  /* ---- the lot ---- */
  const need=r2(Math.max(0,reorderUnits+demand(rDays,rDays+review).use-free));
  const d28=demand(0,28), perDay=div(d28.use,28);
  const leakDay=div((+S.leakPct||0)/100,review)||0;
  const price=(q,t)=>{const rate=t.total/t.qty, cov=div(q,perDay);
    return {qty:r2(q),total:r2(rate*q),rate:r2(rate),lots:Math.round(q/t.qty),tier:t.qty,cover:cov==null?null:+cov.toFixed(1),
      score:+(rate*(1+leakDay*(cov==null?0:cov/2))).toFixed(4)};};
  const tiers=(S.tiers||[]).filter(t=>t&&+t.qty>0&&+t.total>0).map(t=>({qty:+t.qty,total:+t.total})).sort((a,b)=>a.qty-b.qty);
  const cands=[];
  tiers.forEach(t=>{for(let k=1;k<=1000;k++){const q=k*t.qty;if(q>d28.use+1e-9)break;if(q>=need-1e-9)cands.push(price(q,t));}});
  /* A LOT MAY MIX TIERS. Oil needed 53 unit under a 90 unit cap and was offered 6 x 10 unit for 600 when 50 + 10 is
     480: one tier's multiples were the only candidates. Every mix of two or more tiers inside the cap is scored the same way,
     at its blended rate; `mix` lists it, largest tier first, and `tier` is the largest. */
  if(tiers.length>1){
    const cnt=new Array(tiers.length).fill(0);let seen=0;
    const walkMix=(i,q,tot)=>{if(++seen>50000)return;
      if(i===tiers.length){if(q>=need-1e-9&&cnt.filter(n=>n>0).length>1){const cov=div(q,perDay),rate=tot/q;
          cands.push({qty:r2(q),total:r2(tot),rate:r2(rate),lots:cnt.reduce((a,n)=>a+n,0),tier:tiers[cnt.map((n,k)=>n>0?k:-1).filter(k=>k>=0).pop()].qty,
            mix:tiers.map((t,k)=>({tier:t.qty,n:cnt[k]})).filter(x=>x.n>0).reverse(),cover:cov==null?null:+cov.toFixed(1),
            score:+(rate*(1+leakDay*(cov==null?0:cov/2))).toFixed(4)});}return;}
      for(let n=0;q+n*tiers[i].qty<=d28.use+1e-9;n++){cnt[i]=n;walkMix(i+1,q+n*tiers[i].qty,tot+n*tiers[i].total);}cnt[i]=0;};
    walkMix(0,0,0);
  }
  const best=l=>l.slice().sort((a,b)=>a.score-b.score||a.qty-b.qty)[0]||null;
  const smallest=t=>price(Math.max(1,Math.ceil((need-1e-9)/t.qty))*t.qty,t);
  let lot=best(cands);
  /* nothing fits under the 28-day cap: the smallest lot that covers the need, marked as overstock */
  if(!lot&&tiers.length){lot=tiers.map(smallest).sort((a,b)=>a.qty-b.qty||a.rate-b.rate)[0];lot.overstock=true;}
  /* THE NEXT PRICE BREAK: a cheaper tier than the chosen lot's, and why it lost; or, where the lot is
     itself on a cheaper tier than the highest rate, the break it took and why it won */
  let next=null;
  if(lot){
    const cheaper=tiers.filter(t=>t.total/t.qty<lot.rate-0.005).sort((a,b)=>b.total/b.qty-a.total/a.qty)[0];
    if(cheaper){
      const alt=best(cands.filter(c=>c.tier===cheaper.qty&&!c.mix))||smallest(cheaper);
      next=Object.assign(alt,{won:false,why:alt.qty>d28.use+1e-9?'overstock':'leak'});
    }else{
      const pricier=tiers.filter(t=>t.total/t.qty>lot.rate+0.005).sort((a,b)=>a.total/a.qty-b.total/b.qty)[0];
      if(pricier){const alt=best(cands.filter(c=>c.tier===pricier.qty&&!c.mix))||smallest(pricier);
        next=Object.assign({},lot,{won:true,why:'rate',over:alt});}
    }
  }
  return {empty:false,n:n,conf:buy.conf,buy:buy,
    base:r2(base),days:span,young:span<28,trend:trend,trendRaw:trendRaw,weeks:nW,sigma:r2(sigma),lead:lead,review:review,reviewMeasured:reviewMeasured,
    forecast:{d7:demand(0,7),d14:demand(0,14),d28:d28},
    reorder:{days:rDays,rawDays:+rawDays.toFixed(1),bound:bound,units:reorderUnits,safety:r2(safety),min:4,max:14},
    free:free,coverDays:coverD,coverDate:dayISO(coverD),reachDays:reachD,reachDate:dayISO(reachD),below:free<=reorderUnits+1e-9,
    need:need,lot:lot,next:next,leakPct:+(+S.leakPct||0),dues:dues.filter(x=>x.off<=H),
    hols:days.filter(d=>d.hol).map(d=>({iso:d.iso,name:d.hol})),
    pastTable:S.holVerifiedTo?iso(new Date(today.getTime()+28*MS))>S.holVerifiedTo:false};
}
/* ============ COMMITMENTS ============ what is owed out (paid ahead of delivery) and promised
   (agreed, nothing moved), which is the part of the forecast the phone and the drafter read */
function commitments(sales,currentStock){
  const rows=sales||[];
  const defRows=rows.filter(s=>txDeferUnits(s)>0.009)
    .map(s=>({id:s.customer,kg:+txDeferUnits(s).toFixed(2),rm:0,why:'paid ahead of delivery'}));
  const pendRows=rows.filter(s=>txPendUnits(s)>0.009)
    .map(s=>({id:s.customer,kg:+txPendUnits(s).toFixed(2),rm:txPendRM(s),why:'agreed, nothing moved'}));
  const owedUnits=+defRows.reduce((a,r)=>a+r.kg,0).toFixed(2);
  const promUnits=+pendRows.reduce((a,r)=>a+r.kg,0).toFixed(2);
  const promRM=+pendRows.reduce((a,r)=>a+r.rm,0).toFixed(2);
  const commitUnits=+(owedUnits+promUnits).toFixed(2);
  return {defRows,pendRows,owedUnits,promUnits,promRM,commitUnits,
    shortUnits:+Math.max(0,commitUnits-currentStock).toFixed(2), coverable:currentStock>=commitUnits};
}
/* ============ THE RESTOCK LIGHT, FOUR STEPS ============ one colour a
   book, the worst step that holds. `commitUnits` is commitments().commitUnits, owed out (paid ahead) plus agreed with nothing moved;
   `demand.agreed` is the agreed part (commitments().promUnits). Free is the shelf less what is owed out; after is free less what is agreed.
   `demand` also carries the book's measured demand, restockPlan's own: `coverDays`, the days its free stock lasts at the forecast
   (null past the forecast or with no demand), and `usual`, its median order (buy.median).
     RED, Out of stock: nothing free, the shelf empty or every unit on it paid for ahead. An agreed order never makes a book red
       (a pending order showing Out of stock would deter people from ordering).
     AMBER, Low on stock: what is agreed takes it under one usual order or to nothing (the most an agreed order can do), or free
       lasting LIGHT_DAYS.low days or fewer.
     YELLOW, Selling fast: free lasting LIGHT_DAYS.fast days or fewer.
     GREEN, Available: otherwise, and on a book with no demand measured that still has stock free.
   The basis, replayed over every book's days with the engine's own forecast: cover of 7 days or fewer
   caught 88% of the times the shelf fell under one usual order within the week (62% of those lit came true); 3 days or fewer
   caught 65% of the times it did so within three days (71% came true). Half a hundredth is no unit, as everywhere.
   `by` is the day he expects the next lot (YYYY-MM-DD), shown only while the light is not green and the day is not past. */
const LIGHT_DAYS={fast:7,low:3};
function restockLight(shelf,commitUnits,demand){
  const d=demand||{}, agreed=Math.max(0,+d.agreed||0), after=(+shelf||0)-(+commitUnits||0), free=after+agreed;
  if(free<0.005)return 'red';
  const cover=d.coverDays==null||!isFinite(+d.coverDays)?null:+d.coverDays, usual=+d.usual||0;
  if(after<0.005||(usual>0&&usual-after>0.005)||(cover!=null&&cover<=LIGHT_DAYS.low))return 'amber';
  if(cover!=null&&cover<=LIGHT_DAYS.fast)return 'yellow';
  return 'green';
}
function restockSupply(shelf,commitUnits,by,today,demand){
  const light=restockLight(shelf,commitUnits,demand);
  const ok=light!=='green'&&/^\d{4}-\d{2}-\d{2}$/.test(String(by||''))&&String(by)>=String(today||'');
  return {light:light,by:ok?String(by):null};
}
/* ============ A ROW AS THE PHONE SEES IT ============ the ledger and open-order shape of the
   payload: what was traded, what moved, what is still to be handed over each way, and a state
   word. No cost and no margin, because the phone is public. */
function ledgerRow(t,dir,defaultProd){
  const q=+t.qty||0, tot=+t.total||0;
  const buy=(dir==='B');
  const paidRM=buy?poCash(t):txPaid(t);
  const mv=buy?poRecvUnits(t):txEffDeliv(t);
  /* A CANCELLED ROW OWES NOTHING, EITHER WAY. txPendRM and txPendUnits have said so since
     they were written and txDeferUnits; this shape said a cancelled order still owed
     its whole total and its whole quantity, on all five cancelled sales on the book, beside a
     state that says canc. Money the customer had paid on a cancelled order is a refund, which is
     customerRefunds' shape, not a negative here. */
  const oweRM=t.cancelled?0:+Math.max(0,(buy?tot:txOwed(t))-paidRM).toFixed(2);      // money still to be handed over: on a sale the goods and the delivery together
  const oweUnits=t.cancelled?0:+Math.max(0,q-mv).toFixed(2);          // goods still to be handed over
  let st;
  if(t.cancelled) st='canc';
  else if(!t.date||t.pending) st='pend';
  else if(oweRM<0.005&&oweUnits<0.005) st='done';
  else if(oweUnits>=0.005&&oweRM>=0.005) st='part';
  else if(oweUnits>=0.005) st=buy?'dueStock':'oweStock';
  else st=buy?'oweMoney':'dueMoney';
  const r={ d:t.date||null, p:t.customer||t.supplier||'', dir:dir,
    q:q, t:tot, cash:+paidRM.toFixed(2), mv:+mv.toFixed(2), st:st };
  if(oweRM>=0.005) r.oweRM=oweRM;
  if(oweUnits>=0.005) r.oweUnits=oweUnits;
  if(!buy&&+t.delivery>0) r.dv=+(+t.delivery).toFixed(2);   // the delivery beside the goods, so the phone can say what is owed
  const pr=t.product||defaultProd;
  if(pr!==defaultProd) r.pr=pr;
  /* THE ID AND THE ATTRIBUTION, so the phone can name a row and prefill an edit of it.
     Neither is a cost and neither is a margin, so neither trips the leak rule the rest of this
     shape obeys: a rid is opaque and an attribution is a code that is already on the roster the
     payload ships anyway. THE NOTE IS STILL NOT HERE, and that is the one field the phone
     editor cannot touch: the notes carry lot costs and margins in prose, and this app is
     public by decision. That is a policy line, not a size one. */
  if(t.rid) r.rid=t.rid;
  /* THE RAW FIGURES, WHERE THEY DIFFER FROM THE DERIVED ONES. r.cash is txPaid and
     r.mv is txEffDeliv, which is right for READING a row (they are what the row has
     actually settled) and wrong for EDITING one: a correction writes the raw cash and
     deliveredQty fields, and on the thirteen rows carrying in-kind settlements the two
     part company. The phone's editor prefilled the derived figure into a box that writes
     the raw field, so retyping 100 over a shown 80 on a row whose raw cash was 0
     would have set effective paid to 180. Emitted only where they differ, which is
     what keeps this a few bytes rather than two fields on every row. */
  if(dir!=='B'){
    if(Math.abs((t.cash||0)-paidRM)>0.005) r.cashRaw=+(t.cash||0);
    if(Math.abs((t.deliveredQty||0)-mv)>0.005) r.delivRaw=+(t.deliveredQty||0);
  }
  const at=attributionOf(t,dir==='B'?'supplier':'customer');
  if(at.assoc){ r.as=at.assoc; r.st2=at.stream; if(at.downstream) r.dn=at.downstream; }
  /* EVERY REMAINING EDITABLE ATTRIBUTE, so the phone's editor can prefill a row rather
     than offering a blank box for a field that already has a value. Emitted only when present,
     which is why this costs 2 KB across 125 rows: most rows carry none of them.

     TWO ARE DELIBERATELY ABSENT AND MUST STAY ABSENT. `cost` is a per-unit cost, which is the
     one figure the phone app's leak gate banned outright. `note` is prose that quotes lot costs and
     margins in words, which is the same ban in a longer form. The phone therefore cannot edit
     those two, and its sheet says so rather than leaving it a mystery: it will not offer to
     replace a value it is not allowed to show you. */
  for(const k of CORRECT_DATE.concat(CORRECT_TEXT,CORRECT_BOOL,['receivedQty','settledRM','settledKg','rebate','rebateKg','goodwill'])){
    if(k==='date'||k==='note') continue;                 // date is already `d`; note never travels
    if(t[k]!=null&&t[k]!==false) r[k]=t[k];
  }
  return r;
}
function openable(r){return r.st!=='done'&&r.st!=='canc';}
/* WHO THE ASSOCIATE IS, READ BACK OUT OF A ROW. An attribution is not stored the way it is
   typed: a row has no assoc field and no stream field, and the book never carried either.
   What it carries is the desk's translation of them, and the two streams translate
   differently.

     R2  the row books TO the associate. The counterparty field holds the associate, rev is
         'R2', and the actual buyer is kept beside it as downstream. The buyer is not the
         counterparty on that row and gets no statement from it.
     R3  the row books to the BUYER as normal, and the introduction is credited beside it:
         ref holds the associate, refKg the size.

   So the associate has to be DERIVED from a row rather than read off a field, and clearing
   an R2 has to put the buyer back from downstream or the counterparty is lost outright.
   It lives here, in the engine, because several places need the same answer: the fold's
   applyAmend, the desk's row editor and the phone payload below. A copy of their
   own in any of them is exactly the drift this file exists to stop. */
/* WHAT A CORRECTION MAY SET, grouped by how each field is checked. It lives in the engine
   for the same reason attributionOf does, one line above: the drafter decides whether to
   accept a correction and the fold's applyAmend alone applies it, and both
   have to agree about which fields exist and what kind each one is. A table in two
   places is a table that will differ.

   NOT HERE, and excluded rather than forgotten: rid (identity), amend and mod (the trail),
   rev/ref/refKg (derived from assoc + stream) and a purchase's status (derived from cash
   against total). Everything a person typed is editable; nothing the desk computes is. */
const CORRECT_NUM_POS=['qty'];
/* rebate and goodwill are FLAGS, not amounts -- every row that carries either stores
   it as true, never a figure, and the real redemption size lives in the neighbouring
   rebateKg. Both sat here as numeric until an untouched Save on a rebate-settled phone row
   queued a boolean coerced into a blank number box back out as null, silently clearing the
   flag. Kept out of CORRECT_NUM_NN and into CORRECT_BOOL instead. */
/* `delivery` is the amount of an order's total that is the delivery charge, typed per order. It is INSIDE the total, so nothing that reads what is owed or
   paid changes; what changes is the rate, which is struck on the goods: txGoods below. */
const CORRECT_NUM_NN=['total','cash','deliveredQty','receivedQty','cost',
  'settledRM','settledKg','rebateKg','delivery',
  'freight',    /* the trip for a lot, typed per purchase, beside the total */
  'coverUnits','coverRM'];   /* reward spent covering a lower margin on a sale he marks, units and the amount they cover at cost */
/* `expectedOn` is the day a purchase is expected, a lot's alone (correctionFaults refuses it on a sale, on a lot that would be
   wholly received and before the order's day). It is KEPT after the lot lands, so on time reads off the dates (lotOnTime); no cost reader names it. */
const CORRECT_DATE=['date','agreedOn','paidOn','deliveredOn','receivedOn','cancelledOn','expectedOn'];
const CORRECT_BOOL=['unpriced','cancelled','pending','inTransit','defaulted','rebate','goodwill'];
const CORRECT_CODE=['party','assoc','downstream'];
/* handover says WHO MOVED THE GOODS, 'delivered' when he drove and 'collected' when
   they came. Absent is not a third answer, it is NO answer: the share of orders delivered
   is measured over the rows that say, so a row
   that has not been asked has to be distinguishable from one that has. It rides in
   CORRECT_TEXT because everything a text field does is what it needs, an empty box clearing
   the key included; the only thing it adds is a closed list of values, which the drafter
   checks and both editors render as a select rather than a box to mistype into. */
const HANDOVER=['delivered','collected'];
/* `trip` joins, so a buyer's same-day rows entered apart can be made one
   order, a Correction each; Counter Admin's These are one order is the only road that sets it (src/maker-inputs.js makerTripJoin),
   and correctionFaults below holds it to the desk's own id on a sale. */
const CORRECT_TEXT=['orderCode','settle','note','handover','trip'];
const CORRECT_REQUIRED=['product','party','qty','total'];
const CORRECTABLE=['product','stream'].concat(CORRECT_NUM_POS,CORRECT_NUM_NN,CORRECT_DATE,
  CORRECT_BOOL,CORRECT_CODE,CORRECT_TEXT);
/* AN R2 ROW BOOKS TO THE ASSOCIATE'S BUCKET, SO THE ASSOCIATE IS WHOEVER OWNS THE CODE IT SITS ON.
   A row filed on the plain code reads the same way, which is what lets a correction name
   the associate unchanged and still move the row into the bucket. The downstream is read as stored:
   an old row carrying its own bucket there is a leg a correction can clear. */
function attributionOf(row,partyKey){
  const pk=partyKey||(row.supplier!=null?'supplier':'customer');
  if(row.rev==='R2')return {assoc:ownerCode(row[pk]),stream:'R2',downstream:row.downstream||null};
  if(row.ref)return {assoc:row.ref,stream:'R3',downstream:null};
  return {assoc:null,stream:null,downstream:null};
}
/* ====== ONE RULER FOR WHETHER A CORRECTION IS LEGAL ======================
   FOUR readers decide this and only two ever held a rule. The drafter refused at the gate,
   tools/fold.mjs refused again in --plan with a rule of its own, applyAmend wrote whatever it
   was handed, and the desk's ovAmend PREVIEWED whatever it was handed. So the row editor drew a
   cancelled-and-delivered order as done, and the queue then refused the very edit the desk had
   just shown the owner as applied. A desk and a fold that disagree about what an edit does is two
   books. The cross-field refusals live here now and every caller reads them from one place (three since the desk's ovAmend
   went).
   WHAT STAYS WITH THE DRAFTER: the per-field type and roster checks. It is the only reader taking
   untyped input off the wire; the other three are handed values the drafter has already typed. */
/* ====== THE SAME MONEY BY TWO ROADS =========================================
   A payment against the account and cash at the counter on the same order can both be drafted on
   the row at 0 paid, each saying it settles it: cash then reads 420 on 210, Completed, the second
   210 nowhere. This refuses a payment
   the drafter MEASURED BEFORE OTHER MONEY REACHED ITS ROW, which would now take the row past what it
   owes. `drafted` is the row's paid figure the draft was measured on (the drafted row's `cash`, which
   is ledgerRow's txPaid or poCash). A payment drafted on the row as it stands, flagged past what it
   owes and approved, is his decision and folds; with no `drafted` (a hand-written
   batch) it measures nothing. A ceiling, not a reader of what is owed: txAdvance stays that. A sale
   owes the goods and the delivery less what was paid, cash and in kind; a lot owes its total less
   poCash, a pending lot having paid nothing; an unpriced row has no figure to be past. ONE RULE, read
   by the fold's plan on the row as its batch leaves it and by applyAmend. */
function payFault(row,cash,isSale,drafted){
  const c=+cash||0;
  if(!(c>0.009)||!row||row.unpriced||drafted==null||!isFinite(+drafted))return '';
  const paid=isSale?txPaid(row):poCash(row),owed=isSale?txOwed(row):(+row.total||0),since=+(paid-(+drafted)).toFixed(2);
  if(!(since>0.009)||paid+c<=owed+0.009)return '';
  return since+' reached this row after the payment was measured ('+(+(+drafted).toFixed(2))+' paid then, '+(+paid.toFixed(2))+' now), so '
    +(+c.toFixed(2))+' more would take it '+(+(paid+c-owed).toFixed(2))+' past the '+(+(+owed).toFixed(2))+' it owes: the same money booked by two roads is a judgement, left for a person';
}
function correctionFaults(row,fields,isSale){
  const f=fields||{};const out=[];
  const partyKey=isSale?'customer':'supplier';
  const at=attributionOf(row,partyKey);
  const now=Object.assign({},row,{party:at.stream==='R2'?(at.downstream||null):(row[partyKey]||null),
    assoc:at.assoc,stream:at.stream,downstream:at.downstream});
  const after=Object.assign({},now);
  Object.keys(f).forEach(k=>{if(f[k]===undefined)return;if(f[k]===null)delete after[k];else after[k]=f[k];});
  /* THE CONTRADICTION, MEASURED WITH THE FLAG STRIPPED. poRecvUnits and txEffDeliv both answer
     nothing for a cancelled row, which is right, and the question here is what the row CARRIES
     regardless of the flag this correction is setting. Measuring the flag's own effect silently
     disarms the gate. */
  const bare=Object.assign({},after);delete bare.cancelled;
  const moved=isSale?txEffDeliv(bare):poRecvUnits(bare);
  if(after.cancelled===true&&moved>0.009)
    out.push('the corrected row would be cancelled AND carry '+moved+' unit already moved, which contradicts itself: restate qty by Modification for what moved, then cancel the remainder');
  /* A CANCELLED-ON DATE NEEDS A CANCELLATION, AND CANNOT PRECEDE THE ORDER. cancelledOn is
     a correctable date and nothing here read it: a Correction could stamp one on a row that
     is not cancelled, or revive a cancelled row and leave the date behind, or date the
     cancellation before the order was agreed. refundOnCancel dates the refund from it and the
     statement prints it, so the row has to carry it consistently or not at all. */
  /* a trip is the desk's own id, and only a sale rides one */
  if(f.trip!=null&&(!isSale||!TRIP_RE.test(String(f.trip))))
    out.push('a trip is the desk\'s own id on a sale, never '+f.trip);
  /* THE EXPECTED DAY IS A LOT'S, SET WHILE IT IS STILL TO ARRIVE. A sale never carries one. A day is set or changed only on a lot
     that, as the correction leaves it, is not wholly received (a landed lot is never given a day ahead of it), and never before the order's day. Clearing one is
     always allowed, and a day the row already carries is no change, so a lot that has landed keeps its day through every other correction. */
  if(f.expectedOn!==undefined&&isSale)out.push('an expected day is a lot\'s, never a sale\'s');
  else if(!isSale){
    const setting=f.expectedOn!==undefined&&f.expectedOn!==null&&f.expectedOn!==row.expectedOn;
    if(setting){
      if(+after.qty>0&&poRecvUnits(bare)>=+after.qty-0.0001)out.push('the lot would be wholly received, so it has no expected day to set: an expected day is for a lot still to arrive');
      /* a lot the correction leaves cancelled or never delivered will not arrive, and the wholly-received test above strips the cancelled flag and sees a defaulted lot as nothing received */
      if(after.cancelled===true)out.push('the lot would be cancelled, so it has no expected day to set: an expected day is for a lot still to arrive');
      if(after.defaulted===true)out.push('the lot would be never delivered, so it has no expected day to set: an expected day is for a lot still to arrive');}
    /* the day the corrected row carries, set now or kept, is never before the order's day, so a correction moving the order's day past a day already there is refused as one setting a day before it is */
    if((setting||f.date!==undefined)&&after.expectedOn&&after.date&&String(after.expectedOn)<String(after.date))out.push('the expected day, '+after.expectedOn+', is before the order\'s day, '+after.date);}
  if(after.cancelledOn&&after.cancelled!==true)
    out.push('the corrected row would carry a cancelled-on date of '+after.cancelledOn+' without being cancelled: clear the date, or cancel the row with it');
  if(after.cancelled===true&&after.cancelledOn&&after.date&&after.cancelledOn<after.date)
    out.push('the corrected row would be cancelled on '+after.cancelledOn+', before it was agreed on '+after.date);
  /* A DEFAULT IS AN ORDER WITH GOODS OUT AND MONEY OWED: a sale in Advance can be moved to
     Default from the editor, and the Defaulted tick follows the same rule on both sides:
     a sale that has handed nothing over is cancelled, not defaulted; a sale paid in full has
     nothing to default on; a lot that has received its salt cannot be defaulted on. It fires on
     a correction that SETS the flag, not on a row that already carries it, or a note edit on a
     defaulted lot would be refused. Measured with the flag stripped, as the
     cancellation rule above is: a defaulted lot answers nothing received by design, so measuring
     it with the flag on would pass every lot. A
     defaulted lot may still be cancelled. */
  if(f.defaulted===true){
    const bareD=Object.assign({},after);delete bareD.defaulted;
    if(isSale){
      if(txEffDeliv(bareD)<=0.009)out.push('a sale nothing has been handed over on cannot default: cancel it instead');
      /* paid in full is the goods AND the delivery (txOwed), as txStat and txAdvance have read it. On the
         goods alone a delivered order whose charge was never paid read as paid in full, so the amount it still owed could not be
         written off: txAdvance said money owed and this line said nothing to default on. */
      else if(!after.unpriced&&txPaid(bareD)>=txOwed(bareD)-0.009)out.push('a sale paid in full has nothing to default on');}
    else{const rcv=poRecvUnits(bareD);if(rcv>0.009)out.push('a lot that has received '+rcv+' unit cannot be defaulted on');}}
  /* AN UNDATED ROW READS AS PENDING EVERYWHERE, which a row with movement is not. Measured on the
     row as it stands, and only when the row actually HAS a date to clear. */
  if(f.date===null&&row.date){
    const eff=isSale?txPaid(row):poCash(row);
    const mvd=isSale?txEffDeliv(row):poRecvUnits(row);
    if(eff>0.005||mvd>0.005)
      out.push('the date cannot be cleared: money or stock has moved against this row, and an undated row reads as pending, which a row with movement is not');}
  /* AN ATTRIBUTION IS THREE FIELDS THAT ONLY MEAN ANYTHING TOGETHER: R2 books the row to the
     associate with the buyer behind it, R3 leaves the buyer on the row and credits the
     introduction. One leg without the others is how a downsell reaches a bucket owed by nobody. */
  /* READ THE LEGS THE WAY THE WRITER WRITES THEM. The fold's applyAmend takes `no associate`
     to mean no attribution at all: it deletes rev, ref, refKg and
     downstream outright. So a stream left over on the BEFORE state of a row whose associate is
     being cleared is not a contradiction, it is a leg about to be deleted. The drafter's
     wording, lifted literally, refuses every attribution clear (`clearing an attribution applies`
     in the fold's suite). What the rule is actually for is a leg being ASSERTED with nobody to
     credit. */
  const askd=k=>Object.prototype.hasOwnProperty.call(f,k)&&f[k]!==undefined;
  const effAssoc=askd('assoc')?f.assoc:now.assoc;
  const effStream=askd('stream')?f.stream:(effAssoc?now.stream:null);
  if(effAssoc&&!effStream)out.push('an associate needs a stream, R2 or R3, to say how the credit reaches them');
  if(!effAssoc&&((askd('stream')&&f.stream)||(askd('downstream')&&f.downstream)))
    out.push('a stream or a downstream without an associate credits nobody');
  return out;
}
/* ====== A CANCELLED ORDER THAT WAS PAID FOR IS A PAYABLE =====================
   It is recorded exactly like an overpayment, cash to be returned to the customer as soon as
   possible. customerRefunds IS that mechanism, so this writes the same shape rather than
   inventing a second one: {party, amount, since, note}, with paidOn absent until the money
   actually goes back. Six readers already understand it and none of them changes: refundsOut,
   the cash-flow walk, the Order book's open-refunds list, the forecast's day-0 cash out, the
   action list, and the statement's own stmtRefunds. Writing the row is what makes the payable
   appear in all six.
   THE AMOUNT IS txPaid, NOT row.cash, because what the customer put in is cash plus anything
   settled in kind, and txStat reads it that way. The note records the split when
   there is one, since returning a set-off is not the same act as handing back notes.
   IT IS IDEMPOTENT ON PURPOSE. The desk rebuilds its overlay on every recompute and the fold can
   be re-run, so a second call for the same row must add nothing. rid names the row; where a row
   predates rids, party, amount and since together do.
   THE CALLER OWNS THE LIST. The fold passes book.customerRefunds and the desk passes its own
   array, which is why this takes a list rather than reaching for one. */
function refundOnCancel(list,row,date){
  if(!list||!row||!row.cancelled)return null;
  /* THE THRESHOLD TESTS THE MONEY, NOT THE ROUNDED FIGURE. Rounding first turns 0.005 into
     0.01, which then clears 0.009 and books a one-cent payable out of a rounding crumb. Read the
     raw value, decide, then round for storage. */
  const raw=+txPaid(row);
  if(!(raw>0.009))return null;
  const amt=+raw.toFixed(2);
  const party=row.customer||null;
  if(!party)return null;
  const since=date||row.cancelledOn||row.date||null;
  const has=list.some(r=>r&&((row.rid&&r.rid===row.rid)||
    (r.party===party&&Math.abs((+r.amount||0)-amt)<0.011&&(r.since||null)===since)));
  if(has)return null;
  const inKind=+(+(row.settledRM||0)).toFixed(2);
  const rec={party:party,amount:amt,since:since,
    note:'cancelled order'+(row.rid?' '+row.rid:'')+': '+amt+' payable back to the customer'
      +(inKind>0.009?', of which '+inKind+' was settled in kind':'')+'.'};
  if(row.rid)rec.rid=row.rid;
  list.push(rec);
  return rec;
}
/* ====== A ROW PAID PAST WHAT IT COMES TO IS THE SAME PAYABLE =============
   A close at what was handed over, or an amendment of an agreed order, can take a row under what
   the customer has paid, and nothing booked the difference: the desk held such a close under
   Approve and refused such an amendment, "the book carries no refund for that". It carries one
   now, in the shape above, so the same six readers show it and the money he holds is Now from the
   day it is raised. IT ASKS THE ROW WHAT IT IS, as refundOnCancel does: what was paid less what
   the row comes to (nothing, on a cancelled row), less every refund already raised on the rid,
   open or paid, so a second lowering raises only the further difference, a cancellation after a
   partial refund raises the rest, and a re-run adds nothing. An unpriced row comes to nothing yet
   and books none; a row with no rid is refundOnCancel's and the hand's. */
function refundOnOverpay(list,row,date){
  if(!list||!row||!row.rid||row.unpriced)return null;
  const party=row.customer||null;
  if(!party)return null;
  const paid=+txPaid(row), owed=row.cancelled?0:+txOwed(row);
  const had=list.reduce((a,r)=>a+(r&&r.rid===row.rid?(+r.amount||0):0),0);
  const raw=paid-owed-had;
  if(!(raw>0.009))return null;
  const amt=+raw.toFixed(2);
  const rec={party:party,rid:row.rid,amount:amt,since:date||row.date||null,
    note:(row.cancelled?'cancelled order ':'order ')+row.rid+' paid '+(+paid.toFixed(2))+' against '+(+owed.toFixed(2))
      +' it comes to: '+amt+' payable back to the customer.'};
  list.push(rec);
  return rec;
}
/* A REFUND THE BOOK NO LONGER OWES IS FLAGGED, NEVER WITHDRAWN (owner). A later correction can take the
   cash on a row down, or the row up, until what it was paid past is less than the refunds the rid carries. This answers
   how much of the OPEN ones (no paidOn) that is, 0 when none; the fold and the desk's overlay say it in a note, and he
   removes the row in ledger/book.json by hand. It writes nothing. */
/* AND A REFUND SET OFF AS CREDIT whose row was later paid less: the credit was given and is
   no longer owed, so it is flagged with the open ones, never withdrawn. One paid out in cash is the hand's, as before. */
function refundStale(list,row){
  if(!list||!row||!row.rid||row.unpriced)return 0;
  const paid=+txPaid(row), owed=row.cancelled?0:+txOwed(row);
  let had=0,open=0;
  for(const r of list)if(r&&r.rid===row.rid){const a=+r.amount||0;had+=a;if(!r.paidOn||r.setOff)open+=a;}
  const x=Math.min(open,had-(paid-owed));
  return x>0.009?+x.toFixed(2):0;
}
/* A REFUND IS NEVER THE BOOK'S MONEY. What a book received on a row is its cash
   less every refund raised on its rid, open, paid out or set off as credit, so s296's 480 reads 455 on salt and the 25 counts once,
   on the order it pays. Money received by book, the product summary, the P&L and the Collected cells read it; cash flow is the till and keeps
   raw cash, the refunds going out in refPaid (the s190 and s191 precedent). Never under nought: a cancelled row's refund may carry what was
   settled in kind, which was never cash. */
function bookCash(row,refunds){
  const c=+(row&&row.cash)||0;
  if(!row||!row.rid||!Array.isArray(refunds)||!refunds.length)return c;
  const r=refunds.reduce((a,x)=>a+(x&&x.rid===row.rid?(+x.amount||0):0),0);
  return r>0.004?Math.max(0,+(c-r).toFixed(2)):c;
}
/* ====== A REFUND BECOMES THEIR CREDIT ======================================
   Every open refund of theirs (customerRefunds with no paidOn), on their own code or their -R bucket, overpays and cancelled orders alike, is
   their credit; it comes off their next order at his Accept, booked on its row as cash already paid (`credit` on the row says how much of the
   cash it is), and the order keeps its true price. creditOf is what is left to spend: the open refunds less the credit every unfolded Accept
   already carries (`onWay`, the Worker's read of the drafts on their way and the queue, a rejected one released). A bucket spends none: an
   associate's refunds pay their own orders only. The figure is never under nought. */
function creditOf(refunds,party,onWay){
  if(!party||isBucket(party))return 0;
  const owner=ownerCode(party);
  const open=(refunds||[]).reduce((a,r)=>a+(r&&!r.paidOn&&ownsCode(owner,r.party)&&+r.amount>0?+r.amount:0),0);
  const way=(onWay||[]).reduce((a,e)=>a+(e&&ownsCode(owner,e.party)&&+e.credit>0?+e.credit:0),0);
  return Math.max(0,+(open-way).toFixed(2));
}
/* THE FOLD CLOSES WHAT IS SPENT: the open refunds of the row's party (their own code and bucket), oldest first by `since` then by place, up to
   the row's credit. One used whole takes paidOn, the row's day, and setOff, the row's rid. One used in part is SPLIT: the used part a copy beside
   it, closed and marked, and the rest left open, both keeping the rid, so refundOnOverpay's measure of what the rid carries never moves and the
   fold never raises the remainder again. What is already set off on this row counts first, so a replay changes nothing. Returns the parts spent
   and what no open refund covered (`short`), which the fold says; null when the row spends none. The caller owns the list. */
function setOffCredit(list,row,date){
  const credit=+(row&&row.credit)||0;
  if(!list||!row||!row.rid||!(credit>0.004))return null;
  const owner=ownerCode(row.customer);
  const done=list.reduce((a,r)=>a+(r&&r.setOff===row.rid?(+r.amount||0):0),0);
  let left=+(credit-done).toFixed(2);
  const spent=[];
  if(!(left>0.004))return {spent,short:0,replay:done>0.004};
  const day=date||row.date||null;
  if(!day)return {spent,short:left,replay:false,undated:true};   /* never closed undated: an undated paidOn would leave it spendable (Fable) */
  const open=list.map((r,i)=>({r,i})).filter(x=>x.r&&!x.r.paidOn&&ownsCode(owner,x.r.party)&&+x.r.amount>0.004)
    .sort((a,b)=>{const p=String(a.r.since||''),q=String(b.r.since||'');return p<q?-1:p>q?1:a.i-b.i;});
  for(const {r} of open){
    if(!(left>0.004))break;
    const a=+r.amount;
    if(a<=left+0.004){
      r.paidOn=day;r.setOff=row.rid;
      r.note=String(r.note||'').trim()+(r.note?' ':'')+'Set off as credit on '+row.rid+' on '+day+'.';
      spent.push({rid:r.rid||null,amount:+a.toFixed(2),whole:true});left=+(left-a).toFixed(2);
    }else{
      const used=+left.toFixed(2),rest=+(a-used).toFixed(2);
      const part=Object.assign({},r,{amount:used,paidOn:day,setOff:row.rid,
        note:used+' of the refund'+(r.rid?' on '+r.rid:'')+' raised '+(r.since||'undated')+', set off as credit on '+row.rid+' on '+day+'; '+rest+' of it stays open.'});
      r.amount=rest;
      list.splice(list.indexOf(r)+1,0,part);
      spent.push({rid:r.rid||null,amount:used,whole:false});left=0;
    }
  }
  return {spent,short:left>0.004?+left.toFixed(2):0,replay:false};
}
/* ====== PLAN 4, EASY REVERT (the newest move only, and a site order's customer told by a banner) ======
   A ROW'S MOVES are the steps of its trail booked after the row itself (step 0 is the row as booked): a payment or a handover, which a
   Fulfilment carries, and a Correction, which since this version says what it replaced (`was`). An undo is itself a Correction, whose step
   names the step it undoes (`undoes`) and marks that step `undone`, which every reader of the trail then passes over; neither is a move.
   undoOf reads the NEWEST move and nothing else, so undos peel back in order, and says what undoing it sets, as the absolute figures a
   Correction carries: the drafter, the fold and Counter Admin's sheet each call it, and the fold refuses an undo whose figures differ.
   A payment: cash less it, and paidOn cleared once what remains is under what is owed. A handover: deliveredQty less its units, and
   deliveredOn and handover cleared at none. A Correction: the figures it replaced, read off its own step, and only cash, payment and
   handover dates, units, the order's terms and its cost; a payment in kind, a party, a trip or anything else is undone by hand, as is a
   step of a kind no undo reads (a Modification, a Cancellation, a link). A price is never written by an undo but a Correction's own
   `was`. A cancelled or defaulted row is undone by hand. */
const UNDO_FIELDS=['cash','paidOn','deliveredQty','deliveredOn','handover','qty','total','delivery','cost','unpriced'];
function rowMoves(row){
  const am=(row&&row.amend)||[],out=[];
  am.forEach((a,i)=>{
    if(!i||!a||a.undoes!=null)return;
    const c=+a.cash||0,k=+a.kg||0;
    out.push({i,date:a.date||null,kind:a.kind,cash:c>0.009?+c.toFixed(2):0,kg:Math.abs(k)>0.0009?+k.toFixed(4):0,
      was:a.was&&typeof a.was==='object'?Object.assign({},a.was):null,undone:!!a.undone});
  });
  return out;
}
function undoOf(row,i){
  if(!row)return {fault:'there is no such row'};
  if(row.cancelled)return {fault:'a cancelled row is undone by hand'};
  if(row.defaulted)return {fault:'a defaulted row is undone by hand'};
  const live=rowMoves(row).filter(m=>!m.undone);
  const m=live[live.length-1];
  if(!m)return {fault:'nothing has been booked on this row since it was entered'};
  if(i!=null&&i!==m.i)return {fault:'only the newest move on a row is undone, and that is no longer the move asked for'};
  const f={},r4=v=>+(+v).toFixed(4);
  let kind;
  if(m.kind==='Fulfilment'){
    if(m.cash){
      if((+row.cash||0)<m.cash-0.009)return {i:m.i,move:m,fault:'the row no longer holds that payment'};
      f.cash=+((+row.cash||0)-m.cash).toFixed(2);
    }
    if(m.kg>0){
      if((+row.deliveredQty||0)<m.kg-0.0009)return {i:m.i,move:m,fault:'the row no longer holds that handover'};
      f.deliveredQty=Math.max(0,r4((+row.deliveredQty||0)-m.kg));
      if(f.deliveredQty<=0.0009){if(row.deliveredOn)f.deliveredOn=null;if(row.handover)f.handover=null;}
    }
    if(!Object.keys(f).length)return {i:m.i,move:m,fault:'that step moved nothing'};
    if(f.cash!=null&&row.paidOn&&txPaid(Object.assign({},row,f))<txOwed(row)-0.009)f.paidOn=null;
    kind=m.cash&&m.kg>0?'payhand':m.cash?'pay':'hand';
  }else if(m.kind==='Correction'&&m.was){
    const keys=Object.keys(m.was);
    if(!keys.length||keys.some(k=>!UNDO_FIELDS.includes(k)))return {i:m.i,move:m,fault:'that change is undone by hand'};
    keys.forEach(k=>{f[k]=m.was[k]===undefined?null:m.was[k];});
    kind=keys.some(k=>['qty','total','delivery'].includes(k))?'terms':keys.some(k=>['deliveredQty','deliveredOn','handover'].includes(k))
      ?(keys.includes('cash')?'payhand':'hand'):keys.some(k=>['cash','paidOn'].includes(k))?'pay':'change';
  }else return {i:m.i,move:m,fault:m.kind==='Correction'?'that change was booked before a change said what it replaced, so it is undone by hand':'a '+String(m.kind||'step').toLowerCase()+' is undone by hand'};
  return {i:m.i,move:m,kind,fields:f};
}
/* the figures an undo carries are those undoOf gives, field for field, a figure to the ten-thousandth; a field cleared is null either way */
function undoSame(a,b){
  const ka=Object.keys(a||{}).sort(),kb=Object.keys(b||{}).sort();
  if(ka.join()!==kb.join())return false;
  return ka.every(k=>{const x=a[k],y=b[k];
    if(x==null||y==null)return x==null&&y==null;
    return typeof x==='number'&&typeof y==='number'?Math.abs(x-y)<0.00005:x===y;});
}
/* the key an amendment names a row by, shared with the phone and the drafter */
/* THE ORDER KEY IS WHAT THE CUSTOMER AGREED TO PAY, goods and carriage together, and it must stay
   so: a site order names a row by this to the character, written onto a LIVE order at
   acknowledgement, so a key that moves would orphan every order in flight. It is also what
   stops a collision: on the goods alone, two orders of one party on one day can share a key. */
/* AND IT NAMES THE PRODUCT, ON EVERY BOOK BUT SALT. A salt sale and a candy sale to one party on one
   day for one figure were one key (s190 and s191), and two lines of one order sheet acknowledged together would be too:
   findRow refuses a key that names two rows, so every later stage of both would stick. Salt's keys predate products, and
   a salt row carries no product while an order or an entry names salt, so salt takes no tail whether or not it is named:
   every salt key, on the book and on a live order, is what it was to the character, and any other product's key is that
   and `|product`. KEY_PLAIN is the one product this engine names, for this alone; a new book needs nothing here.
   keyTail is the one place the tail is spelt; ovRekey gives a key written before V4a its tail and changes nothing else. */
const KEY_PLAIN='salt';
function keyTail(product){return product&&product!==KEY_PLAIN?'|'+product:'';}
function ovKey(t){return (t.customer||t.supplier)+'|'+t.date+'|'+((+t.total||0)+(+t.delivery||0))+keyTail(t.product);}
function ovRekey(key,product){return typeof key==='string'&&key.split('|').length===3?key+keyTail(product):key;}
/* ====== WHICH Add ID KIND APPOINTS AN ASSOCIATE, AND WHICH STREAM IT IS FOR ========
   THREE READERS AND THEY HAVE TO AGREE, which is the same reason CORRECTABLE sits in this file:
   the drafter decides whether to accept the entry, the fold applies it, and the Add ID pane
   previews what the tap will do. A table in three places is a table that will differ.

   THE VALUE IS THE STREAM an appointment starts on. The other kinds -- customer, downstream,
   bucket, supplier -- register a code and confer no standing, which is why they are absent rather
   than listed as false.
   EVERY APPOINTMENT MINTS THE <CODE>-R ACCOUNT, whichever stream it
   starts on. An associate's own buying and their buying to sell on are one stream for the reward,
   and any associate may resell, so a referrer is appointed with one too. appointBucket
   below is the one answer the preview, the drafter and the fold all read. */
const ADDID_APPOINTS={reseller:'R2',referral:'R3'};
/* ====== THE BUCKET IS NOT ITS OWN PERSON ==========================
   An associate's <CODE>-R account holds the salt they buy to sell on. It is theirs: on their
   statement, their price list and the rate the order card calls usual, the code and the bucket
   read as one account, and the bucket has no statement, username or record of its own. One rule,
   stated here, because the statements tool, the price list and the desk all have to agree on it. */
const BUCKET_SFX='-R';
function isBucket(code){return typeof code==='string'&&code.length>BUCKET_SFX.length&&code.slice(-BUCKET_SFX.length)===BUCKET_SFX;}
function ownerCode(code){return isBucket(code)?code.slice(0,-BUCKET_SFX.length):code;}
function ownsCode(party,code){return !!party&&(code===party||code===party+BUCKET_SFX);}
/* V5b2: WHAT A PARTY OWES AT ONCE, across every book, their bucket included: each row's goods
   and delivery less what is paid. A gift, a write-off or a cancelled row owes nothing; everything else counts until it is
   paid, an order paid in advance included, and so does an agreed row dated ahead (a pending order). A row with no
   figure counts nought. Against RULES.creditCeilingRM it decides an order paid in advance. */
/* WHAT AN ACCOUNT STANDS AT, BY THE STATEMENT'S OWN ROW RULE (tools/make_statements.mjs
   stmtRows and accountTotals), so Salt Admin's card reads it live off the Book. partyOwedRM is not it: it counts an agreed order, the statement never does.
   A row: owed is goods and delivery less cash and settled in kind, over 0.01, nought for an agreed, cancelled, gift or written-off row; goods to hand
   over is units less handed over and settled in kind, to four places, not for an agreed or cancelled row (a gift or a write-off still counts); agreed is
   the goods total of an agreed row, a gift nought. The account: the code and its -R bucket, an agreed row whatever its date, any other dated after to left
   out (an undated row kept). The statement builder does not call this; a parity check pins the two equal on every book. */
function standingRow(s){const st=txStat(s).order,paid=+(s.cash||0),kind=+(s.settledRM||0),bal=+(txOwed(s)-paid-kind).toFixed(2),owed=s.defaulted?0:bal;
  const gift=!!s.goodwill||(!!s.rebate&&paid<=0.009&&owed<=0.009),pending=st==='Pending',cancelled=st==='Cancelled';
  const toGet=+(s.qty-(+(s.deliveredQty||0))-(+(s.settledKg||0))).toFixed(4);
  return {owed:(pending||cancelled||gift)?0:(owed>0.009?owed:0),toGet:(!pending&&!cancelled&&toGet>0)?toGet:0,pend:pending&&!gift?(+s.total||0):0};}
function accountStanding(sales,party,to){const end=to?new Date(to):null,t={owed:0,toGet:0,pend:0};
  (sales||[]).forEach(s=>{if(!s||!ownsCode(party,s.customer))return;if(txStat(s).order!=='Pending'&&end&&new Date(s.date)>end)return;
    const r=standingRow(s);t.owed+=r.owed;t.toGet+=r.toGet;t.pend+=r.pend;});
  return {owed:+t.owed.toFixed(2),toGet:+t.toGet.toFixed(4),pend:+t.pend.toFixed(2)};}
function partyOwedRM(sales,party){return +(sales||[]).filter(s=>s&&ownsCode(party,s.customer)&&!s.cancelled&&!s.goodwill&&!s.defaulted)
  .reduce((a,s)=>a+Math.max(0,txOwed(s)-txPaid(s)),0).toFixed(2);}
/* S6 11.15: A PAYMENT AGAINST THE ACCOUNT, OLDEST FIRST. What a customer says they sent
   against the account settles the rows they owe on as the statement's To pay now lists them: every row of theirs or their
   bucket with goods out and money owed (txAdvance; a gift or a write-off owes nothing), by the order date, undated last.
   Each row takes what it owes or what is left of the figure; what no row owes is `left`. The desk draws this and nothing
   else, so the rows his one tap approves are the engine's.
   HIS INSTRUCTION (pay terms V2): AN ORDER AT READY IS DUE AT ONCE. `ready` names, by ovKey, the rows whose site
   orders he has made Ready. Such a row owes all that is left on it (the goods and the delivery less what was paid), not
   only the goods handed over: with goods out it takes its place among the rows with goods out, oldest first; with nothing
   handed over it comes after all of them, oldest first. A cancelled or written-off row is never Ready. Without `ready` the
   allocation is as it was, so the rows are settled as the statement's To pay now lists them. */
function claimAlloc(sales,party,amount,ready){
  const rd=new Set(ready||[]),isRd=s=>rd.size>0&&!s.cancelled&&!s.defaulted&&rd.has(ovKey(s));
  const owes=s=>isRd(s)?Math.max(0,txOwed(s)-txPaid(s)):txAdvance(s),out1=s=>!isRd(s)||(s.deliveredQty||0)>0.0001;
  const byDate=(a,b)=>textOrder(String(a.date||'9999'),String(b.date||'9999'));
  const mine=(sales||[]).filter(s=>s&&ownsCode(party,s.customer)&&!s.goodwill&&owes(s)>0.009);
  const rows=mine.filter(out1).sort(byDate).concat(mine.filter(s=>!out1(s)).sort(byDate));
  let left=+(+amount||0).toFixed(2);const out=[];
  for(const s of rows){if(left<=0.004)break;const owed=+owes(s).toFixed(2),take=+Math.min(left,owed).toFixed(2);
    out.push({key:ovKey(s),rid:s.rid||null,party:s.customer,date:s.date||null,owed:owed,rm:take});left=+(left-take).toFixed(2);}
  return {rows:out,left:Math.max(0,left)};
}
/* HIS DESIGN: ONE DELIVERY FOR A TRIP OF SEVERAL BOOKS. The rows one trip carries to one customer on one day
   share `trip`, an id the desk mints at entry; the delivery stays on ONE of them, so txOwed, every reading of what is owed
   and every statement read the charge once, as they did when the four earlier trips were folded by hand. A trip refuses a
   second delivery, a second customer, a second date and a book twice. A lone row of a trip is no fault: it is today's
   convention, and its siblings may still be waiting. */
const TRIP_RE=/^t[0-9]{6,16}$/;
function tripRows(sales,s){return s&&s.trip?(sales||[]).filter(x=>x&&x.trip===s.trip&&!x.cancelled):[];}
function tripFault(rows){
  const R=(rows||[]).filter(x=>x&&x.trip&&!x.cancelled);if(!R.length)return null;
  const id=R[0].trip;
  if(R.some(x=>!TRIP_RE.test(String(x.trip))))return 'the trip id is not one the desk mints';
  if(R.some(x=>x.trip!==id))return 'these rows name more than one trip';
  if(new Set(R.map(x=>x.customer)).size>1)return 'trip '+id+' names more than one customer, and a trip is one customer\'s';
  if(new Set(R.map(x=>x.date||null)).size>1)return 'trip '+id+' spans more than one date, and a trip is one day\'s';
  if(new Set(R.map(x=>x.product||'salt')).size<R.length)return 'trip '+id+' names a book twice, and a trip carries one row a book';
  const dv=R.filter(x=>+x.delivery>0.005).length;
  if(dv>1)return 'trip '+id+' carries a delivery on '+dv+' rows: one trip, one delivery, on one row';
  return null;
}
function appointBucket(kind,code){return (ADDID_APPOINTS[kind]&&code)?code+BUCKET_SFX:null;}
function addIdPlan(code,kind,roster=[],associates=[]){
  const stream=ADDID_APPOINTS[kind]||null,known=!!code&&roster.indexOf(code)>=0;
  const resell=appointBucket(kind,code);
  return {stream,known,elevate:!!stream&&known,already:!!stream&&!!code&&associates.indexOf(code)>=0,
    resell:resell&&roster.indexOf(resell)<0?resell:null};
}
/* ====== AN R2 SALE BOOKS TO THE ASSOCIATE'S BUCKET ===============
   Whether or not the end buyer is named: R2 sales are parked under the -R account only, and a buyer
   whose name is known is noted on the row as downstream and credited nothing. The bucket is never a
   buyer, so it is never written as one. ONE WRITER for the four roads that book an R2: the drafter's
   entry, the fold's correction, and the desk's queue branch and correction preview, which disagreed
   about nothing only because each carried the same four lines by hand. */
function bookR2(row,partyKey,assoc,buyer){
  const a=ownerCode(assoc),b=a+BUCKET_SFX;
  row[partyKey]=b;row.rev='R2';
  if(buyer&&buyer!==a&&buyer!==b)row.downstream=buyer;else delete row.downstream;
  return row;
}
/* ====== A RENAME IS A RE-KEY =========================
   A code is the party's one identifier, the string the ledger carries, so a new name or place that
   derives a new code moves the code wherever the book holds it: every whole value and every key that
   is the code. The codes built on it move with it, the -R account and an end buyer's
   <code>-<n>-<place>, because ownerCode reads the party back out of them. Prose is never touched: a
   note naming the old code says what was true when it was written. ONE WRITER for the drafter's
   count, the fold's apply and the phone's preview. */
function renamePairs(roster,from,to){
  return (roster||[]).filter(c=>c===from||c.indexOf(from+'-')===0).map(c=>[c,to+c.slice(from.length)]);
}
/* ====== A PLACE AS IT IS TYPED, AND AS IT IS LOOKED UP =========================
   Add ID and Amend ID find a party's place on the map from what is typed, with no step of his. ONE SPELLING RULE for
   tools/gazfetch.mjs, which hashes the place list, and for the phone, which hashes what is typed: lower case, accents off,
   punctuation to spaces, and the abbreviations people write expanded. The candidates run from the whole place to its
   parts to runs of its words, longest first, so "Taman X, Town" tries itself, then X, then the town. */
const PLACE_ABBR={kg:'kampung',kpg:'kampung',tmn:'taman',bdr:'bandar',jln:'jalan',sg:'sungai',sgi:'sungai',bt:'batu',bkt:'bukit',sri:'seri',pj:'petaling jaya',kl:'kuala lumpur'};
const PLACE_GENERIC=['taman','kampung','bandar','jalan','pekan','mukim','seksyen','section','baru'];
function placeKey(s){
  return String(s==null?'':s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()
    .split(' ').filter(Boolean).map(w=>PLACE_ABBR[w]||w).join(' ');
}
/* ONE SPELLING ON THE POINT.
   A locality typed by hand is filed in the spelling the lists carry: the first given spelling sharing its place key (his list,
   an area, a district, then one already filed), else its own words tidied: spaces closed, the short forms written for kampung,
   taman, bandar, jalan, sungai, bukit and batu spelled out, each word capitalised, a short word typed in capitals (KLCC, OUG) kept
   so, and a word holding a figure (SS2) in capitals. The place key is unchanged, so what the lists and the gazetteer accept is too. */
const PLACE_SPELL={kg:'Kampung',kpg:'Kampung',tmn:'Taman',bdr:'Bandar',jln:'Jalan',sg:'Sungai',sgi:'Sungai',bkt:'Bukit',bt:'Batu'};
const PLACE_LOWER=['dan','di','de'];
function placeShape(s){
  return String(s==null?'':s).normalize('NFC').replace(/\.(?=[A-Za-z])/g,' ').replace(/\s+/g,' ').trim().split(' ').filter(Boolean).map((w,i)=>{
    const bare=w.replace(/\.+$/,''),low=bare.toLowerCase();
    if(PLACE_SPELL[low])return PLACE_SPELL[low];
    if(/\d/.test(bare))return bare.toUpperCase();
    if(bare.length<=4&&/[A-Z]/.test(bare)&&bare===bare.toUpperCase())return bare;
    if(i>0&&PLACE_LOWER.indexOf(low)>=0)return low;
    return low.charAt(0).toUpperCase()+low.slice(1);
  }).filter(Boolean).join(' ');
}
function placeCanon(s,names){
  const k=placeKey(s);
  if(k)for(const n of names||[])if(typeof n==='string'&&n.trim()&&placeKey(n)===k)return n.trim();
  return placeShape(s);
}
function placeBare(k){const w=k.split(' ');while(w.length>1&&PLACE_GENERIC.indexOf(w[0])>=0)w.shift();return w.join(' ');}
function placeCandidates(s){
  const out=[],add=k=>{if(k&&k.length>=3&&out.indexOf(k)<0)out.push(k);};
  const whole=placeKey(s);add(whole);add(placeBare(whole));
  String(s==null?'':s).split(',').forEach(p=>{const k=placeKey(p);add(k);add(placeBare(k));});
  const w=whole.split(' ');
  for(let len=Math.min(4,w.length);len>=1;len--)for(let i=0;i+len<=w.length;i++){const run=w.slice(i,i+len).join(' ');if((len>1||run.length>=6)&&run.split(' ').some(x=>PLACE_GENERIC.indexOf(x)<0))add(run);}
  return out;
}
function vaultRekeyMap(map,from,to){
  if(from===to)return map;
  const next={...map};
  Object.keys(map).filter(code=>code===from||code.startsWith(from+'-')).forEach(code=>{
    const target=to+code.slice(from.length);
    if(Object.hasOwn(map,target))throw new Error('The new code already holds a vault entry. Resolve it on Desk first.');
    next[target]=map[code];delete next[code];
  });
  return next;
}
function vaultPendingOk(record,publicWord=()=>false){
  const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
  const envelope=v=>object(v)&&Object.keys(v).every(k=>['v','salt','iv','ct','it'].includes(k))
    &&v.v===1&&['salt','iv','ct'].every(k=>typeof v[k]==='string'&&/^[A-Za-z0-9+/]+={0,2}$/.test(v[k]));
  const pair=v=>object(v)&&Object.keys(v).every(k=>['names','places'].includes(k))
    &&envelope(v.names)&&(v.places===null||envelope(v.places));
  const fields=['at','expectedRevision','names','places','pair','code','kind','parent','geo','tiers','vault','addrVault',
    'from','to','product','party','date','qty','total','cash','delivery','freight','hand','deliveredQty','receivedQty',
    'stream','associate','assoc','downstream','trip','level','tier','unit','form','direction','amount','loan','rid','movedUnits','fields','sameDay','handover',
    'cost','settledRM','settledKg','rebateKg','coverUnits','coverRM','agreedOn','paidOn','deliveredOn','receivedOn',
    'id','until','cancelledOn','unpriced','cancelled','pending','inTransit','defaulted','rebate','goodwill','hide','orderCode','second','extras','cover',
    'shares','rids','undo','introducer','expect','expectedOn','by'];   /* introducer: R3, the associate whose join link brought a customer in (plan version 6); expect: a lot's lower cash names the cash it was read with; expectedOn: the day a purchase is expected, a date or null and never prose, on a Correction's fields, a purchase and an extra book (Vendors part 4 review) */
  const enumWords=['customer','supplier','reseller','referral','downstream','bucket','cash','goods','in','out',
    'SELL','BUY','Correction','Fulfilment','Cancellation','Payment','Receipt','Default','R1','R2','R3','salt','oil','candy','rice','ricejelly','gas','flour','delivered','collected',
    'Ambassador','Titanium','Platinum','Gold','Silver','A','T1','T2','T3','T4','small','mid','big','pct','band','rm90','rm100','rm110','rm120','rm130','rm140','rm150'];   /* band: the unit a salt % travels with since the price band */
  const house=object(record)&&typeof record.path==='string'&&/\/house-sizes$/.test(record.path);
  const offset=object(record)&&typeof record.path==='string'&&/^\/?all\/maker\/inputs\/offset$/.test(record.path);
  const appointment=object(record)&&typeof record.path==='string'&&/^\/?all\/maker\/inputs\/appoint-existing$/.test(record.path);
  const safe=(v,key)=>{
    /* a repayment their sales clear (by 'sales', loanSales) is kept for a retry with that word, and by stands nowhere else */
    if(key==='by')return object(record)&&typeof record.path==='string'&&/^\/?all\/maker\/inputs\/repay$/.test(record.path)&&v==='sales';
    if(v===null||typeof v==='boolean')return true;
    if(typeof v==='number')return Number.isFinite(v);
    if(['vault','addrVault','names'].includes(key))return envelope(v);
    if(key==='places'&&envelope(v))return true;
    if(typeof v==='string')return offset&&key==='rid'&&/^[A-Za-z0-9_-]{1,64}$/.test(v)
      ||['rid','loan'].includes(key)&&/^[a-z][a-z0-9-]{0,60}$/.test(v)
      ||key==='id'&&TIP_ID.test(v)
      ||enumWords.includes(v)||/^[CS][A-Z0-9]+-[A-Z0-9]+(?:-[A-Za-z0-9]+)*$/.test(v)
      ||/^\d{4}-\d\d-\d\d(?:T[\d:.]+Z)?$/.test(v)||/^[a-z][0-9]+$/.test(v)
      ||key==='orderCode'&&/^[A-Za-z0-9][A-Za-z0-9-]{0,15}$/.test(v);
    if(key==='hide')return house&&Array.isArray(v)&&v.length<=50&&v.every(n=>typeof n==='number'&&Number.isFinite(n)&&n>0);
    if(key==='extras')return /\/inputs\/(sale|purchase)$/.test(record.path)&&Array.isArray(v)&&v.length>0&&v.length<=19
      &&v.every(n=>object(n)&&Object.keys(n).every(k=>['product','qty','total','cash','movedUnits','second','cover','expectedOn'].includes(k))
        &&safe(n,'trade'));
    /* an order of several books, its payment kept with the split he read and its join with the rows it joins */
    if(key==='shares')return /\/inputs\/trip-pay$/.test(record.path)&&Array.isArray(v)&&v.length>0&&v.length<=20
      &&v.every(n=>object(n)&&Object.keys(n).length===2&&/^[a-z][a-z0-9-]{0,60}$/.test(String(n.rid))&&typeof n.rm==='number'&&Number.isFinite(n.rm));
    if(key==='rids')return /\/inputs\/trip-join$/.test(record.path)&&Array.isArray(v)&&v.length>1&&v.length<=20
      &&v.every(n=>typeof n==='string'&&/^[a-z][a-z0-9-]{0,60}$/.test(n));
    if(Array.isArray(v))return v.length<=3&&v.every((n,i)=>typeof n==='number'&&Number.isFinite(n)
      ||i===2&&typeof n==='string'&&publicWord(n));
    return object(v)&&Object.entries(v).every(([k,n])=>
      (fields.includes(k)||enumWords.includes(k)||/^[CS][A-Z0-9]+-[A-Z0-9]+(?:-[A-Za-z0-9]+)*$/.test(k))&&safe(n,k));
  };
  /* his weekly target, kept for a retry in this exact shape alone: a book or all, a figure or null, its moment */
  if(object(record)&&record.path==='/all/maker/inputs/targets')return Object.keys(record).every(k=>['path','body'].includes(k))&&object(record.body)
    &&Object.keys(record.body).length===3&&['at','book','marginRM'].every(k=>Object.prototype.hasOwnProperty.call(record.body,k))
    &&typeof record.body.at==='string'&&Number.isFinite(Date.parse(record.body.at))&&new Date(record.body.at).toISOString()===record.body.at
    &&(record.body.book==='all'||enumWords.includes(record.body.book)&&/^[a-z]+$/.test(record.body.book))
    &&(record.body.marginRM===null||typeof record.body.marginRM==='number'&&Number.isFinite(record.body.marginRM));
  /* his cash plan's figures, kept for a retry in this exact shape alone: cash and running costs each a figure or
     null, a cash loan's rid and its day each a value or null, its moment */
  if(object(record)&&record.path==='/all/maker/inputs/plan')return Object.keys(record).every(k=>['path','body'].includes(k))&&object(record.body)
    &&Object.keys(record.body).length===5&&['at','cash','run','loan','loanDay'].every(k=>Object.prototype.hasOwnProperty.call(record.body,k))
    &&typeof record.body.at==='string'&&Number.isFinite(Date.parse(record.body.at))&&new Date(record.body.at).toISOString()===record.body.at
    &&['cash','run'].every(k=>record.body[k]===null||typeof record.body[k]==='number'&&Number.isFinite(record.body[k]))
    &&(record.body.loan===null||typeof record.body.loan==='string'&&/^l[0-9]{3,6}$/.test(record.body.loan))
    &&(record.body.loanDay===null||typeof record.body.loanDay==='string'&&/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(record.body.loanDay));
  /* units out with no sale, kept for a retry in this exact shape alone: an active book's word, a day, units over nought, a note of 300
     characters or none (the page has read it against the vault before it is kept), its moment */
  if(object(record)&&record.path==='/all/maker/inputs/nonrev')return Object.keys(record).every(k=>['path','body'].includes(k))&&object(record.body)
    &&Object.keys(record.body).length===5&&['at','product','date','kg','note'].every(k=>Object.prototype.hasOwnProperty.call(record.body,k))
    &&typeof record.body.at==='string'&&Number.isFinite(Date.parse(record.body.at))&&new Date(record.body.at).toISOString()===record.body.at
    &&typeof record.body.product==='string'&&enumWords.includes(record.body.product)&&/^[a-z]+$/.test(record.body.product)
    &&typeof record.body.date==='string'&&/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(record.body.date)
    &&typeof record.body.kg==='number'&&Number.isFinite(record.body.kg)&&record.body.kg>0
    &&(record.body.note===null||typeof record.body.note==='string'&&record.body.note.length<=300);
  if(!object(record)||Object.keys(record).some(k=>!['path','body','base','desired','input'].includes(k))
    ||typeof record.path!=='string'||!/^\/?((all\/maker\/inputs|vault\/inputs)\/(add-id|appoint-existing|amend-id|place|stock-count|sale|purchase|tier-set|partner|house-sizes|hush|loan|repay|gift|redeem|ledger-amend)|all\/maker\/inputs\/(offset|trip-pay|trip-join)|vault\/pair)$/.test(record.path)
    ||!object(record.body)||!safe(record.body,'body'))return false;
  if(appointment&&(Object.keys(record).some(k=>!['path','body'].includes(k))
    ||Object.keys(record.body).length!==3||Object.keys(record.body).some(k=>!['at','code','kind'].includes(k))
    ||typeof record.body.at!=='string'||!Number.isFinite(Date.parse(record.body.at))
    ||new Date(record.body.at).toISOString()!==record.body.at
    ||typeof record.body.code!=='string'
    ||!['reseller','referral'].includes(record.body.kind)))return false;
  if(/\/offset$/.test(record.path)&&(Object.keys(record).some(k=>!['path','body'].includes(k))
    ||Object.keys(record.body).length!==4||Object.keys(record.body).some(k=>!['at','code','rid','date'].includes(k))
    ||typeof record.body.at!=='string'||!Number.isFinite(Date.parse(record.body.at))||new Date(record.body.at).toISOString()!==record.body.at
    ||typeof record.body.code!=='string'||!/^C[A-Z0-9]+-[A-Z0-9]+(?:-[A-Za-z0-9]+)*$/.test(record.body.code)
    ||typeof record.body.rid!=='string'||!/^[A-Za-z0-9_-]{1,64}$/.test(record.body.rid)
    ||typeof record.body.date!=='string'||!/^\d{4}-\d\d-\d\d$/.test(record.body.date)||!Number.isFinite(Date.parse(record.body.date))
    ||new Date(record.body.date).toISOString().slice(0,10)!==record.body.date))return false;
  if(record.base!==undefined&&!pair(record.base)||record.desired!==undefined&&!pair(record.desired))return false;
  if(record.input!=null&&(!object(record.input)||Object.keys(record.input).some(k=>!['operation','body'].includes(k))
    ||!['add-id','amend-id','place'].includes(record.input.operation)||!safe(record.input.body,'body')))return false;
  return true;
}
function vaultMapMerge(base,intended,latest,reviewed=[]){
  const clone=value=>JSON.parse(JSON.stringify(value));
  const stable=value=>{
    if(Array.isArray(value))return value.map(stable);
    if(value&&typeof value==='object')
      return Object.fromEntries(Object.keys(value).sort().map(key=>[key,stable(value[key])]));
    return value;
  };
  const same=(left,right)=>JSON.stringify(stable(left))===JSON.stringify(stable(right));
  const result=clone(latest),conflicts=[];
  const changed=[...new Set([...Object.keys(base),...Object.keys(intended)])].filter(key=>
    Object.hasOwn(base,key)!==Object.hasOwn(intended,key)||!same(base[key],intended[key]));
  for(const key of changed){
    const localGone=!Object.hasOwn(intended,key),latestGone=!Object.hasOwn(latest,key);
    const remoteChanged=Object.hasOwn(base,key)!==Object.hasOwn(latest,key)||!same(base[key],latest[key]);
    const alreadyDesired=localGone===latestGone&&same(intended[key],latest[key]);
    if(remoteChanged&&!alreadyDesired&&!reviewed.includes(key)){conflicts.push(key);continue;}
    if(localGone)delete result[key];
    else Object.defineProperty(result,key,{value:clone(intended[key]),enumerable:true,writable:true,configurable:true});
  }
  return {map:result,conflicts,changed};
}
/* THE ROAD A SALE OR A PURCHASE CAME BY, stamped on the row as it is booked and on the history once:
   site (a site order, the one stream), admin (a Salt Admin entry), desk (the Desk's form or the laptop queue), hand (a hand fold, no draft),
   fold (a unit the fold raised). A purchase (`buy`) is admin, desk or hand alone: no customer's order raises one, so an order's id on its entry is not read.
   It classifies and nothing reads it to price, book or owe. */
const ROADS={site:'Site order',admin:'Salt Admin entry',desk:'Desk entry',hand:'Hand fold',fold:'Fold-raised unit'};
function roadOf(entry,buy){ return !buy&&entry&&entry.orderId?'site':entry&&entry.makerRequest?'admin':'desk'; }
function renameInBook(book,pairs){
  const map=new Map(pairs);let n=0;
  const walk=v=>{
    if(!v||typeof v!=='object')return;
    for(const k of Object.keys(v)){
      if(typeof v[k]==='string'&&map.has(v[k])){v[k]=map.get(v[k]);n++;}else walk(v[k]);
      if(!Array.isArray(v)&&map.has(k)){v[map.get(k)]=v[k];delete v[k];n++;}
    }
  };
  walk(book);return n;
}

return {placeOf:placeOf,now:now,setNow:setNow,textOrder:textOrder,coverPlan:coverPlan,TIP_ID:TIP_ID,offsetFor:offsetFor,ledgerAmendmentEntry:ledgerAmendmentEntry,inputConsumesResource:inputConsumesResource,inputResource:inputResource,rewardAccount:rewardAccount,partnerGate:partnerGate,overMedian:overMedian,friendDay:friendDay,friendRow:friendRow,rewardWalk:rewardWalk,R3_DAYS:R3_DAYS,r3Link:r3Link,r3Until:r3Until,r3In:r3In,r3Of:r3Of,loyaltyWalk:loyaltyWalk,loyalScheme:loyalScheme,cadenceOf:cadenceOf,rewardIsAssociate:rewardIsAssociate,standDown:standDown,rewardOpening:rewardOpening,rewardCut:rewardCut,rewardStep:rewardStep,rewardScheme:rewardScheme,rewardRid:rewardRid,entryReservationFault:entryReservationFault,rewardMargin:rewardMargin,rewardUnits:rewardUnits,stockCountEntry:stockCountEntry,tradeEntry:tradeEntry,tierSetEntry:tierSetEntry,loanEntry:loanEntry,repaymentEntry:repaymentEntry,LOAN_SALES:LOAN_SALES,loanParty:loanParty,loanRepaid:loanRepaid,loanCashOut:loanCashOut,loanSalesFrom:loanSalesFrom,loanSaleRow:loanSaleRow,loanSales:loanSales,loanSalesOf:loanSalesOf,giftEntry:giftEntry,lossEntry:lossEntry,redeemEntry:redeemEntry,rebateOffsetEntry:rebateOffsetEntry,addIdEntry:addIdEntry,partnerEntry:partnerEntry,editEntry:editEntry,editRefunds:editRefunds,CONTACT_KINDS:CONTACT_KINDS,CONTACT_WORDS:CONTACT_WORDS,contactFault:contactFault,contactRow:contactRow,contactDraftRow:contactDraftRow,MARKET_KINDS:MARKET_KINDS,marketEditEntry:marketEditEntry,klDayOf:klDayOf,renameEntry:renameEntry,placeEntry:placeEntry,txPrice:txPrice,txOwed:txOwed,txPaid:txPaid,txCost:txCost,txUnitCost:txUnitCost,txDeliv:txDeliv,txPhys:txPhys,txEffDeliv:txEffDeliv,txAdvance:txAdvance,txWrittenOff:txWrittenOff,txUnpaidSince:txUnpaidSince,txHandSteps:txHandSteps,writeOffDay:writeOffDay,payDelays:payDelays,lateOffer:lateOffer,
        txDeferUnits:txDeferUnits,txPendUnits:txPendUnits,txPendUnitsRaw:txPendUnitsRaw,txPendRM:txPendRM,txStat:txStat,txDates:txDates,txGoods:txGoods,closeGoods:closeGoods,
        poRecvUnits:poRecvUnits,poCash:poCash,poLive:poLive,poOwed:poOwed,poRate:poRate,poOpenUnits:poOpenUnits,supplierLosses:supplierLosses,poStat:poStat,provRate:provRate,saleProvRate:saleProvRate,saleLadder:saleLadder,saleProvSince:saleProvSince,SALE_FULL_DAYS:SALE_FULL_DAYS,
        daysBetween:daysBetween,dayAge:dayAge,walk:walk,lotAlloc:lotAlloc,stockBasis:stockBasis,latestCogs:latestCogs,unsoldCogs:unsoldCogs,lotRate:lotRate,lotLead:lotLead,lotMark:lotMark,lotShort:lotShort,lotOnTime:lotOnTime,vendorStats:vendorStats,vendorDeliveries:vendorDeliveries,coverStats:coverStats,restockPlan:restockPlan,commitments:commitments,LIGHT_DAYS:LIGHT_DAYS,restockLight:restockLight,restockSupply:restockSupply,
        ledgerRow:ledgerRow,ROADS:ROADS,roadOf:roadOf,openable:openable,ovKey:ovKey,ovRekey:ovRekey,attributionOf:attributionOf,correctionFaults:correctionFaults,payFault:payFault,refundOnCancel:refundOnCancel,refundOnOverpay:refundOnOverpay,refundStale:refundStale,bookCash:bookCash,creditOf:creditOf,setOffCredit:setOffCredit,UNDO_FIELDS:UNDO_FIELDS,rowMoves:rowMoves,undoOf:undoOf,undoSame:undoSame,
        CORRECTABLE:CORRECTABLE,CORRECT_REQUIRED:CORRECT_REQUIRED,CORRECT_NUM_POS:CORRECT_NUM_POS,
        CORRECT_NUM_NN:CORRECT_NUM_NN,CORRECT_DATE:CORRECT_DATE,CORRECT_BOOL:CORRECT_BOOL,
        CORRECT_CODE:CORRECT_CODE,CORRECT_TEXT:CORRECT_TEXT,HANDOVER:HANDOVER,
        ADDID_APPOINTS:ADDID_APPOINTS,BUCKET_SFX:BUCKET_SFX,isBucket:isBucket,ownerCode:ownerCode,ownsCode:ownsCode,partyOwedRM:partyOwedRM,standingRow:standingRow,accountStanding:accountStanding,appointBucket:appointBucket,addIdPlan:addIdPlan,bookR2:bookR2,claimAlloc:claimAlloc,TRIP_RE:TRIP_RE,tripRows:tripRows,tripFault:tripFault,
        vaultPendingOk:vaultPendingOk,vaultRekeyMap:vaultRekeyMap,vaultMapMerge:vaultMapMerge,renamePairs:renamePairs,renameInBook:renameInBook,placeKey:placeKey,placeBare:placeBare,placeCandidates:placeCandidates,placeShape:placeShape,placeCanon:placeCanon};
})();
export default twin("B", "position", POSITION_ENGINE, ["refundOnCancel", "refundOnOverpay", "setOffCredit", "bookR2", "renameInBook"]);
