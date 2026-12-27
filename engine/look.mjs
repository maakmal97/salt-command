/* engine/look.mjs: THE THEME A PERSON CHOOSES, ONE COPY.
 *
 * HIS WORD OF 27 DEC 2026: on Salt Admin, Salt Desk and Salt Counter each person is asked once for a theme colour, Lagoon, Flare, Dusk or Slate, and for Light,
 * Dark or System; the choice stays, and is changed under Account or Settings. Three surfaces ask it, so what is kept, how it is painted, when it is asked and
 * the sheet itself are here once: inlined into the master between markers by node tools/engine.mjs --sync, and carried into the statements site as stmt/look.js,
 * byte for byte, by node tools/looksite.mjs --sync, each with a --check the gate runs.
 *
 * THE CHOICE STANDS ON <html>: data-mood is the colour, data-theme light or dark, and no data-theme is System, the device's own. Every shell and sheet takes it
 * from there, so none names a mood of its own but the pages at rest, which stay Slate. The browser's bar takes the ground on screen.
 *
 * TWO COPIES. This device's, read before the first paint so nothing flashes, and the account's, so the choice follows the person to another device. settle() holds
 * them together once a person is in: a choice this device never got through goes up, a newer one comes down, and with neither the person is asked. A read that
 * failed never asks. Log out takes the name off the device's copy and leaves the colours, so the door keeps them.
 *
 * client() is one function that reads nothing outside itself, so the statements page carries it as its own source, in its head.
 * No backslash and no backtick anywhere in this file: the statements site ships it inside its own script. */
const LOOK_ENGINE=(function(){
function client(){
  var MOODS=['lagoon','flare','dusk','slate'], MODES=['light','dark','system'];
  var WORD={lagoon:'Lagoon',flare:'Flare',dusk:'Dusk',slate:'Slate',light:'Light',dark:'Dark',system:'System'};
  /* a choice as it is kept, or null for anything else */
  function lookOf(v){
    if(!v||typeof v!=='object'||MOODS.indexOf(v.mood)<0||MODES.indexOf(v.mode)<0) return null;
    return {mood:v.mood, mode:v.mode, at:typeof v.at==='string'?v.at:''};
  }
  /* this device's copy: whose it is, and whether it still has to go up. A private window throws on the first touch of its storage, so store is a function */
  function kept(store,key){
    try{
      var v=JSON.parse(store().getItem(key)||'null'), l=lookOf(v);
      if(!l) return null;
      l.who=typeof v.who==='string'?v.who:null; l.due=v.due===true;
      return l;
    }catch(e){ return null; }
  }
  function keep(store,key,l){ try{ store().setItem(key,JSON.stringify(l)); return true; }catch(e){ return false; } }
  /* what a device's copy and the account's say to do. The moments are the server's own, so they are compared as they stand */
  function turn(mine,theirs,who){
    var same=!!mine&&mine.who===who;
    if(same&&mine.due) return 'send';
    if(theirs) return same&&!(theirs.at>mine.at)?'rest':'take';
    return same?'send':'ask';
  }
  /* the page as it was served, so a choice tried and not kept goes back to it; on, whether a choice stands on it now */
  var served=null, on=false;
  function bars(doc){ return [].slice.call(doc.querySelectorAll('meta[name="theme-color"]')); }
  function groundDraw(doc){
    var c='';
    try{ c=doc.defaultView.getComputedStyle(doc.documentElement).getPropertyValue('--amb-base').trim(); }catch(e){}
    if(c) bars(doc).forEach(function(m){ m.setAttribute('content',c); });
  }
  function lookPut(h,name,v){ if(v==null) h.removeAttribute(name); else if(h.getAttribute(name)!==v) h.setAttribute(name,v); }
  function lookPaint(doc,l){
    var h=doc.documentElement, v=lookOf(l);
    if(!served) served={mood:h.getAttribute('data-mood'), theme:h.getAttribute('data-theme'), bars:bars(doc).map(function(m){ return m.getAttribute('content'); })};
    on=!!v;
    if(!v){
      lookPut(h,'data-mood',served.mood); lookPut(h,'data-theme',served.theme);
      bars(doc).forEach(function(m,i){ if(served.bars[i]!=null) m.setAttribute('content',served.bars[i]); });
      return;
    }
    lookPut(h,'data-mood',v.mood); lookPut(h,'data-theme',v.mode==='system'?null:v.mode);
    groundDraw(doc);
  }
  /* before the first paint: this device's copy, and the bar again when the device itself turns light or dark */
  function start(doc,store,key){
    var l=kept(store,key);
    me.key=key;
    if(l) lookPaint(doc,l);
    try{
      var mq=doc.defaultView.matchMedia('(prefers-color-scheme: dark)'), again=function(){ if(on) groundDraw(doc); };
      if(mq.addEventListener) mq.addEventListener('change',again); else if(mq.addListener) mq.addListener(again);
      doc.addEventListener('DOMContentLoaded',again);   /* a head whose stylesheet comes after this has no ground to read yet */
    }catch(e){}
  }
  /* the sheet: Ambient's four tiles, Light, Dark or System under them, and Done. w is the surface's words, glyph its icons as markup */
  function sheet(doc,w,glyph,now){
    var d=doc.createElement('dialog');
    d.id='themeSheet'; d.className='amb-sheet'; d.tabIndex=-1;
    d.setAttribute('role','dialog'); d.setAttribute('aria-modal','true'); d.setAttribute('aria-labelledby','themeT');
    d.innerHTML='<div class="amb-sheet__head"><h2 class="amb-sheet__title" id="themeT">'+w.title+'</h2><button type="button" class="amb-circle" id="themeX" data-act="theme.close" aria-label="'+w.close+'">'+glyph('close','')+'</button></div>'
      +'<div class="amb-sheet__body"><p>'+w.lead+'</p><fieldset class="amb-looks"><legend class="amb-field__label">'+w.mood+'</legend>'
      +MOODS.map(function(k){ return '<label class="amb-look"><input class="amb-vh amb-look__input" type="radio" name="themeMood" value="'+k+'" data-act="theme.mood.'+k+'"'+(k===now.mood?' checked=""':'')+'><span class="amb-look__face amb-mesh" data-mood="'+k+'">'
        +w[k]+glyph('check','amb-icon--sm')+'</span></label>'; }).join('')
      +'</fieldset><div class="amb-field"><span class="amb-field__label" id="themeModeL">'+w.modes+'</span><div class="amb-segment" id="themeMode" role="group" aria-labelledby="themeModeL">'
      +MODES.map(function(k){ return '<button type="button" class="amb-segment__opt" value="'+k+'" data-act="theme.mode.'+k+'" aria-pressed="'+(k===now.mode)+'">'+w[k]+'</button>'; }).join('')
      +'</div><p class="amb-field__hint">'+w.hint+'</p></div></div>'
      +'<div class="amb-sheet__foot"><button type="button" class="amb-pill amb-pill--block" id="themeGo" data-act="theme.done">'+w.done+'</button></div>';
    return d;
  }
  /* ONE CONTROLLER A SURFACE. o: doc, store and key (this device's copy); words(), glyph; read() and send(look), each a promise of the server's answer or of
     null; show(sheet, shut) and hide(sheet, opener); and drawn(), told whenever the choice on screen is another */
  function begin(o){
    var who='', box=null, back=null, want=false, turnN=0, loose=null;
    /* a window that can keep nothing wears the choice until it is closed, and still sends it */
    var mine=function(){ return kept(o.store,o.key)||loose; }, hold=function(l){ loose=keep(o.store,o.key,l)?null:l; }, drawn=function(){ if(o.drawn) o.drawn(); };
    /* what stands now: the kept choice, or the page as it was served */
    function now(){ var h=o.doc.documentElement; return mine()||{mood:h.getAttribute('data-mood')||'lagoon', mode:'system'}; }
    function lookSay(){ var n=now(), w=o.words(); return w[n.mood]+', '+w[n.mode]; }
    async function up(){
      var l=mine();
      if(!l||!l.due) return;
      var a=null; try{ a=await o.send({mood:l.mood, mode:l.mode}); }catch(e){ a=null; }
      var s=a&&a.ok?lookOf(a.look):null, n=mine();
      /* another tap since keeps its own turn to go up; one this device no longer holds is left alone */
      if(s&&n&&n.due&&n.who===l.who&&n.mood===l.mood&&n.mode===l.mode) hold({mood:s.mood, mode:s.mode, at:s.at, who:n.who, due:false});
    }
    function shut(){
      var d=box, f=back;
      if(!d) return;
      box=null; back=null;
      lookPaint(o.doc,mine());   /* what was only tried goes back; a choice just kept is what is kept */
      drawn(); o.hide(d,f);
    }
    function lookOpen(opener){
      if(box) return;
      want=false;
      var n=now(), pick={mood:n.mood, mode:n.mode}, d=sheet(o.doc,o.words(),o.glyph,n);
      box=d; back=opener||null;
      var tried=function(){ lookPaint(o.doc,pick); drawn(); };
      d.addEventListener('change',function(ev){ var t=ev.target; if(t&&t.name==='themeMood'&&t.checked){ pick.mood=t.value; tried(); } });
      d.addEventListener('amb:change',function(ev){ var v=ev.detail&&ev.detail.value; if(MODES.indexOf(v)>=0){ pick.mode=v; tried(); } });
      d.querySelector('#themeX').addEventListener('click',shut);
      d.querySelector('#themeGo').addEventListener('click',function(){
        hold({mood:pick.mood, mode:pick.mode, at:'', who:who, due:true});
        shut(); up();
      });
      d.addEventListener('close',function(){ if(box===d) shut(); });   /* closed by anything else, it is shut all the same */
      o.show(d,shut);
    }
    /* THE ASK WAITS ITS TURN: over a page with no other sheet up, and never on a browser that cannot hold one open. A sheet that shuts asks again */
    function ask(){
      if(!want||box) return;
      if(typeof o.doc.createElement('dialog').showModal!=='function'||o.doc.querySelector('dialog[open]')||o.may&&!o.may()) return;
      lookOpen(null);
    }
    o.doc.addEventListener('close',function(){ setTimeout(ask,0); },true);
    /* once a person is in: u is who the page says they are, and an answer that names one is believed over it */
    async function settle(u){
      var t=++turnN, l=mine(), a=null;
      who=typeof u==='string'?u:l&&l.who||'';
      try{ a=await o.read(); }catch(e){ a=null; }
      if(t!==turnN||!a||!a.ok||!('look' in a)) return;
      if(typeof a.who==='string') who=a.who;
      var theirs=lookOf(a.look), to=turn(mine(),theirs,who);
      if(to==='send'){ l=mine(); l.due=true; hold(l); await up(); }
      else if(to==='take'){ theirs.who=who; theirs.due=false; hold(theirs); if(!box){ lookPaint(o.doc,theirs); drawn(); } }
      else if(to==='ask'){ want=true; ask(); }
    }
    /* Log out: the sheet goes with the account, the colours stay and no longer say whose they were */
    function leave(){ turnN++; want=false; shut(); who=''; var l=mine(); if(l){ l.who=null; l.due=false; hold(l); } }
    return {settle:settle, open:lookOpen, shut:shut, leave:leave, say:lookSay, isOpen:function(){ return !!box; }};
  }
  var me={key:'', MOODS:MOODS, MODES:MODES, WORD:WORD, lookOf:lookOf, kept:kept, keep:keep, turn:turn, paint:lookPaint, start:start, sheet:sheet, begin:begin};
  return me;
}
var C=client();
/* THE ACCOUNT'S COPY, one small record in the surface's own store: {mood, mode, at}, the moment the server's and handed in as at,
   since the engine reads no clock of its own. read() is the request's body as JSON. The answer
   names whose it is, so a page that does not know who opened it can tell one person's copy on the device from another's */
async function road(kv,key,method,read,who,at){
  var no=function(status,error){ return {status:status, body:{ok:false, error:error}}; };
  if(method!=='GET'&&method!=='POST') return no(405,'method not allowed');
  try{
    if(method==='GET') return {status:200, body:{ok:true, look:C.lookOf(await kv.get(key,'json')), who:who||''}};
    var b=await read();
    if(!b||typeof b!=='object'||Array.isArray(b)||Object.keys(b).some(function(k){ return k!=='mood'&&k!=='mode'; })||!C.lookOf(b)) return no(400,'A theme is Lagoon, Flare, Dusk or Slate, and Light, Dark or System.');
    var l={mood:b.mood, mode:b.mode, at:String(at)};
    await kv.put(key,JSON.stringify(l));
    return {status:200, body:{ok:true, look:l, who:who||''}};
  }catch(e){ return no(503,'The theme could not be kept just now.'); }
}
return Object.assign(C,{client:client, road:road});
})();
export default LOOK_ENGINE;
