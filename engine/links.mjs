/* engine/links.mjs: A LINK IN A MESSAGE OR A LOCATION, READ AND SAID SHORT, ONE COPY.
 *
 * The owner's word of 27 Dec 2026: "I want location to allow link embed and link in messages are shortened and hyperlinked." The order book
 * holds a message to its length and quotes it, and Salt Admin, the staff page and Salt Counter draw it, so what a link is, how it is said and how
 * much of a message it takes are here once. Carried to stmt/links.js, byte for byte, by node tools/linksite.mjs --sync, which the gate checks.
 *
 * SHORT ON SCREEN, WHOLE BEHIND. A link is said by its site and the start of its path, and opens the address as it was sent: no shortening service is
 * asked, so nobody else learns of a customer's link and none dies with a service. The site is read from the address itself by the browser's own
 * reader, never from its words, so a link can never say it goes to one place and go to another. Only http and https; an address carrying a name or
 * a password (which can dress one site as another) stays plain words.
 *
 * NOTHING IS FETCHED. A card is what the address itself says: which map it is and the place it names. The page loads nothing from the site linked.
 *
 * A LINK IS NEVER CUT. A message is held to its count of words; a link counts as COST letters however long it is and goes whole, or not at all.
 *
 * client() is one function that reads nothing outside itself, so a page carries it as its own source.
 * No backslash and no backtick anywhere in this file: the statements site ships it inside its own script. */
const LINK_ENGINE=(function(){
function client(){
  var COST=24, WHOLE=1000, SHOWN=24, REL=['noopener','noreferrer'].join(' '), DOTS=String.fromCharCode(8230);
  /* every space the book folds to one, and the marks that turn or hide words */
  function gap(c){ return c<=32||c===160||c===5760||(c>=8192&&c<=8207)||c===8232||c===8233||c===8239||c===8287||c===12288||c===65279||(c>=8234&&c<=8238)||(c>=8294&&c<=8297); }
  /* the last whole character at or before n: never half of a pair */
  function cut(s,n){ s=s.slice(0,n); var c=s.charCodeAt(s.length-1); return c>=0xD800&&c<=0xDBFF?s.slice(0,-1):s; }
  function read(raw){
    var u=null; try{ u=new URL(/^www[.]/i.test(raw)?'https://'+raw:raw); }catch(e){ return null; }
    if((u.protocol!=='https:'&&u.protocol!=='http:')||u.username||u.password) return null;
    if(!/[a-z0-9-]+[.][a-z0-9-]{2,}$/i.test(u.hostname)) return null;
    return u;
  }
  /* what a sentence puts after a link is the sentence's: a stop, a comma, a closing bracket the link never opened */
  function trimmed(raw){
    var end=raw.length, over={')':raw.split(')').length-raw.split('(').length, ']':raw.split(']').length-raw.split('[').length};
    for(;end>0;end--){
      var c=raw.charAt(end-1);
      if('.,;:!?*'.indexOf(c)>=0||c==="'") continue;
      if(over[c]>0){ over[c]--; continue; }
      break;
    }
    return raw.slice(0,end);
  }
  /* a message as its pieces in order: {text} for words, {text, href, say} for a link, {text, big} for one longer than any message, which nothing keeps
     and nothing cuts. Read once through, however long: a customer's words reach this before they are held to a length */
  function parts(text){
    var s=String(text==null?'':text), out=[], from=0, re=/https?:[/][/]|www[.]/gi, m;
    while((m=re.exec(s))){
      var at=m.index, before=at?s.charAt(at-1):'';
      if(m[0].charAt(3)==='.'&&before&&/[A-Za-z0-9@._/-]/.test(before)) continue;
      var end=at; while(end<s.length&&!gap(s.charCodeAt(end))&&'<>"'.indexOf(s.charAt(end))<0) end++;
      var raw=trimmed(s.slice(at,end)), big=raw.length>WHOLE, u=big?null:read(raw);
      if(big){ if(at>from) out.push({text:s.slice(from,at)}); out.push({text:raw, big:true}); from=at+raw.length; re.lastIndex=from; continue; }
      if(!u){ re.lastIndex=Math.max(end,at+1); continue; }
      if(at>from) out.push({text:s.slice(from,at)});
      out.push({text:raw, href:u.href, say:say(u)});
      from=at+raw.length; re.lastIndex=from;
    }
    if(from<s.length) out.push({text:s.slice(from)});
    return out;
  }
  function has(text){ return parts(text).some(function(p){ return !!p.href; }); }
  /* the site, then what of the path there is room for. A long site keeps its END, which is the part that says whose it is */
  function say(u){
    var host=u.hostname.replace(/^www[.]/i,'');
    if(host.length>SHOWN) return DOTS+host.slice(1-SHOWN);
    var path=u.pathname.replace(/[/]+$/,''), whole=host+(u.port?':'+u.port:'')+path, more=!!(u.search||u.hash);
    if(whole.length+(more?1:0)<=SHOWN) return whole+(more?DOTS:'');
    return cut(whole,SHOWN-1)+DOTS;
  }
  /* the message with each link said short: a quote, a list's last line, a notification */
  function plain(text){ return parts(text).map(function(p){ return p.say||p.text; }).join(''); }
  /* held to max: words by their letters, a link by COST, whole or not at all, and WHOLE letters for everything. A message with no link is held as it always was */
  function clip(text,max){
    /* nothing past twice WHOLE can be kept, so nothing past it is read: a message of any length costs the same */
    var s=String(text==null?'':text).slice(0,WHOLE*2+max), room=max, out='', list=parts(s);
    if(!list.some(function(p){ return p.href||p.big; })) return cut(s,max);
    for(var i=0;i<list.length;i++){
      var p=list[i]; if(p.big) break;
      var n=p.href?Math.min(COST,p.text.length):p.text.length;
      if(p.href){ if(n>room||out.length+p.text.length>WHOLE) break; out+=p.text; room-=n; continue; }
      var left=Math.min(room,WHOLE-out.length);
      if(n>left){ out+=cut(p.text,left); break; }
      out+=p.text; room-=n;
    }
    return out;
  }
  /* may a message go as it stands: what the relays ask before they send it on, held as the order book will hold it */
  function fits(text,max){ var s=String(text==null?'':text); return s.length<=WHOLE+max&&clip(s,max)===s; }
  /* how much of its length a message has used, a link counting as clip counts it */
  function size(text){ return parts(text).reduce(function(n,p){ return n+(p.href?Math.min(COST,p.text.length):p.text.length); },0); }
  /* a message's words put into t: its links as links, each said short in a span of its own (Ambient 0.7.89) with its whole address on it, then one
     card where it holds a link to a map, headed by the place it names or by word. True where there is a link, so the page keeps t a paragraph */
  function draw(t,text,word){
    var D=t.ownerDocument, map=null, any=false;
    function put(n,cls,s){ var e=D.createElement('span'); if(cls) e.className=cls; e.textContent=s; n.appendChild(e); }
    function link(cls,href){ var a=D.createElement('a'); a.className=cls; a.href=href; a.target='_blank'; a.rel=REL; return a; }
    parts(text).forEach(function(p){
      if(!p.href){ t.appendChild(D.createTextNode(p.text)); return; }
      var a=link('amb-msg__url',p.href), c=card(p.href); a.title=p.href; put(a,'',p.say); t.appendChild(a); any=true;
      if(c&&!map) map={href:p.href, c:c};
    });
    if(map){ var k=link('amb-msg__card',map.href); put(k,'amb-msg__card-title',map.c.place||word); put(k,'amb-msg__card-site',map.c.site); t.appendChild(k); }
    return any;
  }
  /* a box that takes a message: held to max as clip holds it, in place of the browser's own limit, which would cut a pasted link in two. Only what was
     just put in gives way, from its own end, and a link in it goes whole or not at all; an edit that would break a link already there, and so leave
     more words than a message holds, is not taken. What stood in the box is never lost */
  function hold(box,max){
    var last=box.value;
    function was(e){ if(!e.isComposing) last=box.value; }
    function kept(v,at){
      var h=0, t=0, top=Math.min(v.length,last.length);
      while(h<top&&(at==null||h<at)&&v.charAt(h)===last.charAt(h)) h++;
      while(t<top-h&&v.charAt(v.length-1-t)===last.charAt(last.length-1-t)) t++;
      var head=v.slice(0,h), tail=v.slice(v.length-t), put=v.slice(h,v.length-t).slice(0,WHOLE*2+max);
      /* words of theirs put back beside newer ones may already pass max: taking some out is taken as it is */
      if(v.length<last.length&&!fits(last,max)) return {v:v, at:at};
      for(var n=max;put&&n>0;n--){ var some=clip(put,n); if(some&&fits(head+some+tail,max)) return {v:head+some+tail, at:h+some.length}; }
      return {v:last, at:last.length-t};
    }
    function fit(e){
      if(e&&e.isComposing) return;
      if(!fits(box.value,max)){ var k=kept(box.value,box.selectionStart); box.value=k.v; if(k.at!=null) try{ box.setSelectionRange(k.at,k.at); }catch(x){} }
      last=box.value;
    }
    box.addEventListener('beforeinput',was); box.addEventListener('compositionstart',function(){ last=box.value; });
    box.addEventListener('input',fit);
    box.addEventListener('compositionend',function(){ var v=box.value; fit(); if(box.value!==v) box.dispatchEvent(new Event('input',{bubbles:true})); });
  }
  function pair(t){ return /^[ ]*-?[0-9]{1,3}([.][0-9]+)?[ ]*,[ ]*-?[0-9]{1,3}([.][0-9]+)?[ ]*$/.test(t); }
  function words(t){
    t=String(t==null?'':t); try{ t=decodeURIComponent(t.split('+').join(' ')); }catch(e){}
    t=t.split('').map(function(c){ return gap(c.charCodeAt(0))?' ':c; }).join('').replace(/ +/g,' ').trim();
    return !t||pair(t)||/^[-0-9., ]+$/.test(t)||t.charAt(0)==='@'?'':t.length>80?cut(t,79)+DOTS:t;
  }
  /* what a map link's card says, or null for a link to no map: the map's own name, and the place where the address names one */
  function card(href){
    var u=read(String(href||'')); if(!u) return null;
    var h=u.hostname.toLowerCase(), p=u.pathname, q=function(k){ return words(u.searchParams.get(k)); };
    if(h==='maps.app.goo.gl'||(h==='goo.gl'&&/^[/]maps[/]/.test(p))) return {site:'Google Maps', place:''};
    if(/^(www[.]|maps[.])?google[.](com|com?[.][a-z]{2}|[a-z]{2})$/.test(h)&&(/^[/]maps([/]|$)/.test(p)||(h.indexOf('maps.')===0&&p==='/'))){
      var seg=p.split('/'), i=Math.max(seg.indexOf('place'),seg.indexOf('search'));
      return {site:'Google Maps', place:(i>0?words(seg[i+1]):'')||q('query')||q('q')||q('destination')||q('daddr')};
    }
    if(h==='waze.com'||/[.]waze[.]com$/.test(h)) return {site:'Waze', place:q('q')};
    if(h==='maps.apple.com'||h==='maps.apple') return {site:'Apple Maps', place:q('name')||q('q')||q('address')};
    return null;
  }
  return {parts:parts, has:has, plain:plain, clip:clip, fits:fits, size:size, card:card, draw:draw, hold:hold, WHOLE:WHOLE, REL:REL};
}
var made=client();
return {client:client, parts:made.parts, has:made.has, plain:made.plain, clip:made.clip, fits:made.fits, size:made.size, card:made.card, WHOLE:made.WHOLE};
})();
export default LINK_ENGINE;
