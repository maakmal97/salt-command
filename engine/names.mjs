/* engine/names.mjs: A PLACE'S NAME AS IT IS TYPED, AND WHAT THE NAMES' VAULT KEEPS.
 *
 * These read words and never a figure, and two pages run their text: the Desk carries this file between markers (tools/engine.mjs), and Salt Admin's
 * page takes its functions from it (tools/maker-geosync.mjs, into stmt/maker-geo.js). So they are JavaScript's alone, as the QR encoder and the distance
 * are, and the compiled engine holds no second copy of them that could drift.
 *
 * engine/position.mjs hands them on: a caller asks POSITION_ENGINE for them, as it did when they stood there. */
const NAMES_ENGINE=(function(){
/* a Whiteboard tip's id: its family, then codes, dates and figures (a decimal total included) */
const TIP_ID=/^[a-z]{2,8}(?::[A-Za-z0-9.-]{1,24}){1,5}$/;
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
return {TIP_ID:TIP_ID,placeKey:placeKey,placeBare:placeBare,placeCandidates:placeCandidates,placeShape:placeShape,placeCanon:placeCanon,vaultRekeyMap:vaultRekeyMap,vaultPendingOk:vaultPendingOk,vaultMapMerge:vaultMapMerge};
})();
export default NAMES_ENGINE;
