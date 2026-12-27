/* engine/tally.mjs: WHAT IS OPENED AND TAPPED, COUNTED, ONE COPY.
 *
 * HIS YES OF 27 DEC 2026 to a private daily tally of each page and button on Salt Counter, Salt Admin and the Desk, so that what nobody uses is seen before it is
 * folded away. It is a count and nothing else: a day, which of the three apps, the place, the control's own name in the code, and how many. NO ONE IS IN IT: no
 * account, no order, no device, no word on the screen and no moment finer than the day, and nothing here reads one.
 *
 * A CONTROL IS NAMED FROM THE CODE ALONE, never from what it says or what it carries: its act (data-act), the function its tap calls, its id where that is letters
 * alone, its word's key (data-wl), the name of its first data attribute, its own class, or "other". A value is never read, so no name, code or figure can be one.
 *
 * NOUGHT IS COUNTED TOO. The first tap on a place files every control then on screen at nought, so one that was there and never tapped is a row, not a silence.
 *
 * IT NEVER HOLDS THE PAGE UP. Counts wait in the page and go when it is left, or with a tap a minute after the last send; a send that fails keeps them for the next
 * and says nothing. Inlined into the master by node tools/engine.mjs --sync and carried to the site as stmt/tally.js by node tools/tallysite.mjs --sync, each with a
 * --check the gate runs. client() reads nothing outside itself, so the statements page carries it as its own source. No backslash and no backtick in this file. */
const TALLY_ENGINE=(function(){
function tallyClient(){
  var CTRL='button,a[href],summary,select,input[type=checkbox],input[type=radio],input[type=file],input[type=submit],[role=button]';
  var NAME=/^[a-z][a-z0-9.-]{0,47}$/, MOST=400, EVERY=60000, AWAY=300000;
  /* attributes that every control or no control in particular carries: none is a name */
  var DULL=/^data-(key|k|u|n|v|r|s|t|w|wt|word|value|lab|i|id|idx|amb-.*)$/;
  function cleanName(v){ v=String(v==null?'':v).toLowerCase(); return NAME.test(v)?v:''; }
  function nameOf(e){
    var a=cleanName(e.getAttribute('data-act')), m, i, n;
    if(a) return a;
    m=/^(?:return )?([A-Za-z_$][A-Za-z0-9_$]*)[(]/.exec(String(e.getAttribute('onclick')||'')); if(m&&cleanName(m[1])) return cleanName(m[1]);
    if(/^[A-Za-z]{2,40}$/.test(e.id||'')) return cleanName(e.id);
    a=cleanName(e.getAttribute('data-wl')); if(a) return a;
    for(i=0;i<e.attributes.length;i++){ n=e.attributes[i].name; if(n.indexOf('data-')===0&&!DULL.test(n)&&cleanName(n.slice(5))) return cleanName(n.slice(5)); }
    for(i=0;i<e.classList.length;i++){ n=e.classList[i].split('__')[0]; if(!/^(amb|is)-/.test(n)&&cleanName(n)) return cleanName(n); }
    if(e.tagName==='SUMMARY'&&e.parentNode&&e.parentNode.classList) return nameOf(e.parentNode);   /* a fold is its details' own */
    if(e.hasAttribute('data-amb-close')) return 'close';
    return 'other';
  }
  function shown(e){ return e.checkVisibility?e.checkVisibility():e.offsetParent!==null; }
  /* ONE TALLY A PAGE. o: doc; now(), the moment, since the engine reads no clock of its own; place(), the place on screen by its name in the code; may(), whether a send can be made now; send(body), a promise of true once kept;
     name(e) and sheet(d), a surface's own name for a control and for a sheet, or nothing */
  function tallyBegin(o){
    var q={}, size=0, base='', sheet='', seen={}, last=o.now(), left=0, doc=o.doc;
    function addTo(p,n,by){ var k=p+'|'+n; if(!(k in q)){ if(size>=MOST) return; q[k]=0; size++; } q[k]+=by; }
    function topSheet(){ var d=doc.querySelectorAll('dialog[open]'); return d.length?d[d.length-1]:null; }
    /* where the page stands: a place, or a sheet over it. Either is counted as opened when it was not the one before; a sheet shut is not its place opened again */
    function at(){
      var p=cleanName(o.place()), d=topSheet(), s=d?cleanName(o.sheet&&o.sheet(d))||(/^[A-Za-z]{2,40}$/.test(d.id)?cleanName(d.id):'sheet'):'';
      if(p&&p!==base){ base=p; addTo(p,'',1); }
      if(s!==sheet){ sheet=s; if(s) addTo(s,'',1); }
      return d;
    }
    function called(e){ return cleanName(o.name&&o.name(e))||nameOf(e); }
    function hit(e){
      var d=at(), p=sheet||base;
      if(!p||e.closest('.amb-tabbar')) return;   /* the dock's own taps are the places' opens */
      if(!seen[p]){ seen[p]=true; [].forEach.call((d||doc).querySelectorAll(CTRL),function(x){ if(shown(x)&&!x.closest('.amb-tabbar')) addTo(p,called(x),0); }); }
      addTo(p,called(e),1);
      if(o.now()-last>EVERY) flush();
    }
    function flush(){
      var b=q, k=Object.keys(b);
      if(!k.length||!o.may()) return;
      q={}; size=0; last=o.now();
      var back=function(){ k.forEach(function(x){ var c=x.split('|'); addTo(c[0],c[1],b[x]); }); };
      try{ Promise.resolve(o.send({c:k.map(function(x){ var c=x.split('|'); return [c[0],c[1],b[x]]; })})).then(function(ok){ if(!ok) back(); },back); }catch(e){ back(); }
    }
    /* a tap the person made, read before the page's own answer to it changes what is on screen; a select is counted when it is changed */
    doc.addEventListener('click',function(ev){
      if(!ev.isTrusted||!ev.target.closest) return;
      var e=ev.target.closest(CTRL); if(e&&e.tagName!=='SELECT') hit(e);
    },true);
    doc.addEventListener('change',function(ev){ if(ev.isTrusted&&ev.target.tagName==='SELECT') hit(ev.target); },true);
    /* left for five minutes or more, a page come back to is opened again */
    doc.addEventListener('visibilitychange',function(){
      if(doc.visibilityState==='hidden'){ left=o.now(); flush(); return; }
      if(left&&o.now()-left>AWAY){ base=''; sheet=''; at(); }
    });
    try{ new doc.defaultView.MutationObserver(at).observe(doc.documentElement,{subtree:true, attributes:true, attributeFilter:['open']}); }catch(e){}
    return {at:at, hit:hit, flush:flush, waiting:function(){ return q; }};
  }
  return {nameOf:nameOf, clean:cleanName, begin:tallyBegin};
}
var C=tallyClient();
/* WHAT IS KEPT: one row a day, an app, a place and a name, in a D1 of its own (salt_tally), which holds nothing else and is bound to both Workers as TALLY. A name of ''
   is the place opened. The day is Kuala Lumpur's and the server's. A row that is not three such fields is dropped, never mended; a store unbound keeps nothing and
   says so without fault, since no page may stop for want of a count. ROWS bounds what one app can file in a day. */
var ROWS=4000, KEEP=120;
var ADD='INSERT INTO tally (day,app,place,name,n) SELECT ?1,?2,value->>0,value->>1,value->>2 FROM json_each(?3) WHERE (SELECT count(*) FROM tally WHERE day=?1 AND app=?2)<'+ROWS
  +' ON CONFLICT(day,app,place,name) DO UPDATE SET n=n+excluded.n WHERE excluded.n>0';
function dayOf(ms){ return new Date(ms+8*3600000).toISOString().slice(0,10); }
async function road(db,app,method,read,ms){
  if(method!=='POST') return {status:405, body:{ok:false, error:'method not allowed'}};
  var b=await read(), c=b&&typeof b==='object'?b.c:null;
  if(!Array.isArray(c)||!c.length||c.length>400) return {status:400, body:{ok:false, error:'A tally is up to 400 counts.'}};
  var rows=c.filter(function(r){ return Array.isArray(r)&&r.length===3&&typeof r[0]==='string'&&C.clean(r[0])===r[0]&&!!r[0]&&(r[1]===''||typeof r[1]==='string'&&!!r[1]&&C.clean(r[1])===r[1])
    &&Number.isInteger(r[2])&&r[2]>=0&&r[2]<=1000; });
  if(!db||!rows.length) return {status:200, body:{ok:true, kept:0}};
  try{ await db.prepare(ADD).bind(dayOf(ms),app,JSON.stringify(rows)).run(); }
  catch(e){ return {status:503, body:{ok:false, error:'The tally could not be kept just now.'}}; }
  return {status:200, body:{ok:true, kept:rows.length}};
}
/* a count older than KEEP days is let go, on the site's hourly turn */
async function prune(db,ms){ if(db) await db.prepare('DELETE FROM tally WHERE day<?1').bind(dayOf(ms-KEEP*86400000)).run(); }
return Object.assign(C,{client:tallyClient, road:road, prune:prune});
})();
export default TALLY_ENGINE;
