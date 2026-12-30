/* stmt/admin-sw.js: SALT ADMIN'S OWN SERVICE WORKER, as a string the Worker serves at
 * /all/sw.js inside the /all gate, so both locks hold it, with Service-Worker-Allowed: /all.
 *
 * It exists to show one banner when the Desk wakes Salt Admin (stmt/push.js wakeOwner) for something that waits on his decision. It is
 * registered at scope /all, which is more specific than the customer's worker at the root, so it controls Admin's pages alone and the
 * customer's worker never sees them. It answers only a page's opening (to the network, or with the offline page below where there is
 * none) and caches nothing.
 *
 * THE WAKE CARRIES { k, o, s }: a kind, and an order id and its sheet's where they are known, sealed to this phone. The words are this file's own and name
 * no customer, code, amount or product: a kind tells him where to act, never what or how much. HE MAY WRITE HIS OWN WORDS for a kind
 * (Settings, This device, Alerts), kept in this phone's own store and read here at the banner, so they never reach the site. Unknown or missing payload is the fixed
 * Something needs you. One kind replaces itself (a tag per kind, and per order where an order is named).
 *
 * WHAT COMES FIRST IS MARKED BY ITSELF, by the kind's level (OWNER_LEVEL, push.js): a 1 has the solid icon and, on a computer, stays until it
 * is answered; a 2 rings; a 3 comes in silence. A phone's own list order is Android's or Apple's to decide, and no page can set it.
 *
 * A TAP clears its banner and every other of the same order or sheet (CLEAR_JS, stmt/sw.js), and opens Salt Admin where the kind is answered: an open Admin window is told where to go and focused, else one is opened there.
 * A WAKE THAT NAMES AN ORDER OPENS THAT ORDER (Customers, Messages holds account threads only),
 * at the part of its card the kind is about, by the
 * page's own wants (stmt/owner.js addrOf): #order/<id> its card, #money/<id> its Money received, #reply/<id> its reply box. A wake with no order
 * (an account's own line or claim, or the Desk's minute pass, which knows no order) opens the kind's place, a customer's line the newest line
 * waiting on him (#said/new: a thread in Customers, Messages, or an order at its reply). The banner carries the place (hash) and the want apart,
 * so a Salt Admin page opened before this worker, which knows no want, still lands on the place (docs/STATEMENTS.md, "A banner opens the
 * part its kind is about").
 */
import { ambPage, OFFLINE_CSP, b64Of } from "./maintenance.js";
import { OWNER_KINDS, OWNER_LEVEL } from "./push.js";
import { CLEAR_JS } from "./sw.js";

/* the kinds the Desk may send, each: title, body, the place a tap opens, the want it opens with no order named, and the want of the order a wake names */
export const ADMIN_NEWS = {
  order: ["New order", "Tap to open it and answer.", "#orders", "", "order"],
  pay: ["A customer says they paid", "Check it arrived, then press Received or Not found.", "#orders/payments", "", "money"],
  cancel: ["A customer cancelled", "Tap to see the order.", "#orders/ended", "", "order"],
  said: ["A customer wrote", "Tap to read and answer.", "#customers/messages", "#said/new", "reply"],
  rate: ["A customer rated an order", "Tap to read it.", "#orders/done", "", "order"],
  take: ["A customer took your price", "Tap to see the agreed order.", "#orders", "", "order"],
  pass: ["A customer said no to your price", "Tap to see the order.", "#orders", "", "order"],
  approve: ["Rows to approve", "Open Approve to decide them.", "#orders/approve", "", ""],
  /* Send a test, asked for by this phone (stmt/push.js wakeTest); the Desk may not send it */
  test: ["Test notification", "Salt Admin can reach this phone.", "#shop/device", "", ""]
};
export const ADMIN_FALLBACK = ["Something needs you", "Open Salt Admin to see what.", "#needs"];
/* the kinds as Settings lists them, by level and each by its short name */
export const ADMIN_ALERTS = [["order", "New order"], ["pay", "Payment to check"], ["approve", "Rows to approve"], ["said", "Message"],
  ["take", "Price accepted"], ["pass", "Price refused"], ["cancel", "Order cancelled"], ["rate", "Rating"]];
export const ALERT_TITLE_MAX = 60, ALERT_LINE_MAX = 120;
/* THE PHONE'S OWN CHOICES, one record in this browser's IndexedDB, which a page and a worker both read: { off: [kinds], words: { kind: [title,
   line] } }. The one copy of the reading, put into the page and the worker alike. A store that cannot be read, or does not answer in 1.5 s,
   is no choice at all, so a banner always shows; a write answers whether it was kept. No backtick, no backslash. */
export const ALERT_STORE_JS = `
  function alertClean(v){
    var kinds=${JSON.stringify(OWNER_KINDS)}, out={off:[], words:{}}, w=v&&v.words;
    kinds.forEach(function(k){
      if(v&&Array.isArray(v.off)&&v.off.indexOf(k)>=0) out.off.push(k);
      if(w&&Array.isArray(w[k])){ var t=String(w[k][0]||'').trim().slice(0,${ALERT_TITLE_MAX}), b=String(w[k][1]||'').trim().slice(0,${ALERT_LINE_MAX}); if(t||b) out.words[k]=[t,b]; }
    });
    return out;
  }
  function alertStore(put){
    return new Promise(function(done){
      var fail=put?false:alertClean(null), t=null, end=function(x){ if(t) clearTimeout(t); done(x); };
      if(typeof indexedDB==='undefined') return done(fail);
      t=setTimeout(function(){ done(fail); }, 1500);
      try{
        var q=indexedDB.open('salt-admin-alerts',1);
        q.onupgradeneeded=function(){ q.result.createObjectStore('kept'); };
        q.onerror=q.onblocked=function(){ end(fail); };
        q.onsuccess=function(){
          try{
            var db=q.result, x=db.transaction('kept',put?'readwrite':'readonly'), r=put?x.objectStore('kept').put(alertClean(put),'alerts'):x.objectStore('kept').get('alerts');
            x.oncomplete=function(){ db.close(); end(put?true:alertClean(r.result)); };
            x.onerror=x.onabort=function(){ db.close(); end(fail); };
          }catch(e){ end(fail); }
        };
      }catch(e){ end(fail); }
    });
  }
`;
/* the places a long press on the installed icon offers (stmt/worker.js, the manifest): name, then the address a banner opens */
export const ADMIN_SHORTCUTS = [["Orders", "#orders"], ["Chat", "#customers/messages"], ["Needs you", "#needs"]];

/* the page a device with no signal sees, written in the
   script and cached nowhere, as the Counter's (stmt/sw.js). It names no customer, order or figure. */
export const ADMIN_OFFLINE = ["No connection", "Salt Admin opens once this device is back online.", "Try again"];
export const ADMIN_OFFLINE_HTML = ambPage(ADMIN_OFFLINE[0], ADMIN_OFFLINE[0], ADMIN_OFFLINE[1], { href: "", text: ADMIN_OFFLINE[2] });

export function adminSwScript() {
  return `
var OFF = '${b64Of(ADMIN_OFFLINE_HTML)}', OFF_CSP = ${JSON.stringify(OFFLINE_CSP)};
var NEWS = ${JSON.stringify(ADMIN_NEWS).replace(/</g, "\\u003c")}, FALL = ${JSON.stringify(ADMIN_FALLBACK).replace(/</g, "\\u003c")};
var LEVEL = ${JSON.stringify(OWNER_LEVEL)};
${ALERT_STORE_JS}${CLEAR_JS}
self.addEventListener('install', function(){ self.skipWaiting(); });
self.addEventListener('activate', function(e){ e.waitUntil(self.clients.claim()); });
/* Chromium browsers, Samsung Internet's install mark and Chrome's own Install among them, offer
   an install only to a page whose worker handles fetch. A page opened goes to the network, and where
   the network cannot be reached at all, the page above, written here and cached nowhere. Nothing is cached */
self.addEventListener('fetch', function(e){ if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(function(){ return offline(); })); });
function offline(){ var t = atob(OFF), b = new Uint8Array(t.length); for (var i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return new Response(b, { status: 200, headers: { 'content-type': 'text/html;charset=utf-8', 'content-security-policy': OFF_CSP, 'cache-control': 'no-store' } }); }
self.addEventListener('push', function(e){
  var n = null;
  try { n = e.data ? e.data.json() : null; } catch (x) { n = null; }
  e.waitUntil(alertStore().then(function(kept){ return banner(n, kept, false); }));
});
/* Settings asks to see one of his alerts as it will come: drawn here and nowhere else, under the test's own tag, so it never takes the place
   of a real one that is still standing */
self.addEventListener('message', function(e){
  var d = e.data;
  if (d && d.salt === 'show' && Object.prototype.hasOwnProperty.call(LEVEL, d.k)) e.waitUntil(alertStore().then(function(kept){ return banner({ k: d.k }, kept, true); }));
});
function banner(n, kept, trial){
  var k = n && typeof n.k === 'string' && Object.prototype.hasOwnProperty.call(NEWS, n.k) ? n.k : '';
  var o = k && typeof n.o === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(n.o) ? n.o : '';
  var w = k ? NEWS[k] : FALL, mine = kept.words[k] || [], level = LEVEL[k] || 2;
  return self.registration.showNotification(mine[0] || w[0], {
    body: mine[1] || w[1], tag: trial ? 'admin-test' : k ? 'admin-' + k + (o ? '-' + o : '') : 'admin-update',
    renotify: level < 3, silent: level === 3, requireInteraction: level === 1 && !trial,
    icon: LEVEL[k] ? '/alert-' + k + '.png' : '/icon-key.png', badge: '/alert-badge.png',
    data: Object.assign(trial ? { hash: '#shop/device', want: '', order: '' } : { hash: w[2], want: k ? (o && w[4] ? '#' + w[4] + '/' + o : w[3]) : '', order: o },
      o && typeof n.s === 'string' && n.s ? { sheet: n.s } : {})
  });
}
/* A SUBSCRIPTION THE BROWSER REPLACED OR TOOK AWAY IS MADE AGAIN HERE, with no page open. A sign-in that has lapsed answers with a
   redirect, which files nothing; the page files it on its next opening (stmt/owner.js alertRead) */
self.addEventListener('pushsubscriptionchange', function(e){
  e.waitUntil(fetch('/push/key', { cache: 'no-store' }).then(function(r){ return r.json(); }).then(function(k){
    if (!k || !k.key || !k.configured) return null;
    var t = atob(k.key.replace(/-/g, '+').replace(/_/g, '/')), b = new Uint8Array(t.length); for (var i = 0; i < t.length; i++) b[i] = t.charCodeAt(i);
    return self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b });
  }).then(function(s){
    if (!s) return null;
    return alertStore().then(function(kept){ return file(s, kept.off); });
  }).catch(function(){}));
});
/* and what he turned off goes with it, or the phone would ring for it again */
function file(s, off){
  var b = { endpoint: s.endpoint, keys: s.toJSON().keys }; if (off.length) b.off = off;
  return fetch('/all/push/subscribe', { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
}
self.addEventListener('notificationclick', function(e){
  e.waitUntil(clearNews(e.notification));
  var d = e.notification.data || {}, hash = typeof d.hash === 'string' ? d.hash : '', want = typeof d.want === 'string' ? d.want : '';
  /* a banner the worker before the wants showed, tapped after this one took over (Opus's review): its order and its place say which part */
  if (typeof d.want !== 'string' && typeof d.order === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(d.order))
    want = (hash === '#customers/messages' ? '#reply/' : hash === '#orders/payments' ? '#money/' : '#order/') + d.order;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(list){
    for (var i = 0; i < list.length; i++) {
      var c = list[i], path = '';
      try { path = new URL(c.url).pathname; } catch (x) { path = ''; }
      /* Salt Admin's own page only: the test surface under /all/test is not where his work waits */
      if ((path === '/all' || path === '/all/') && 'focus' in c) {
        try { c.postMessage({ salt: 'admin', hash: hash, want: want }); } catch (x) {}
        return c.focus();
      }
    }
    return self.clients.openWindow('/all' + (want || hash));
  }));
});
`;
}
export const ADMIN_SW_JS = adminSwScript();
