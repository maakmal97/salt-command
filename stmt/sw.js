/* stmt/sw.js: THE CUSTOMER'S SERVICE WORKER, as a string the Worker serves at /sw.js.
 *
 * It exists for one thing: to show a banner when a push wakes it. It handles no fetch, so the page a
 * customer opens is still fetched from the Worker every time and nothing about a statement is ever
 * held in a cache on the phone. It holds no session and reads nothing from the Cache.
 *
 * THE BANNER IS A PLAIN SENTENCE OF ITS KIND. A wake for a phone whose keys are on file carries { k, o } and, where the kind
 * has them, its case and his text (sealedNews in stmt/push.js), encrypted for that phone; the words are
 * the table's news.* keys: never an amount, a product or a name. His line on an order is its body in
 * quotation marks, under a tag of its own; his reason at Decline or Cancel is the body. A tap opens
 * the Counter at that order (#o=<id>, which the page reads), and a page already open is told to
 * re-read and open it, where focusing it alone showed whatever it drew last. The tag is the order's,
 * so a banner about one order never replaces another's; a tap clears its order's and its sheet's (CLEAR_JS). A wake with no
 * payload, from a subscription filed before its keys were, keeps the fixed words below.
 *
 * THE ONE THING IT MAY READ IS THE NOTICE, because the notice is public: the page polls it
 * unsigned-in and the door itself draws it. A notice's wake carries no payload, so it cannot say what
 * it is; instead the notice carries its own moment, and one set in the last two minutes is
 * what this wake is about. Being wrong costs a customer the notice's first line instead of a line
 * about an order that is on their page anyway, and being right means a notice actually arrives.
 *
 * The username rides on the script's own address (/sw.js?u=xxxx-xxxx) so a tap on the banner
 * opens the page with it filled in, the way the QR does. A string rather than a file because the
 * site has no assets and every byte it serves is generated per request.
 */
import { WORDS } from "./words.js";
import { ambPage, OFFLINE_CSP, b64Of } from "./maintenance.js";

/* S13 13.3: THE WORDS ARE THE TABLE'S (stmt/words.js, "news.<kind>" and four more), one table a language; NEWS is
   English's by kind, which is what a wake's kind is checked against. Only the news words travel in the script. */
const KINDS = ["test", "confirmed", "confirmed-credit", "ready-collect", "ready-deliver", "reply", "paid", "notfound", "due",
  "delivered", "collected", "part-delivered", "part-collected", "complete", "declined", "cancelled", "rate", "message", "pool-closed", "offer", "confirm", "corrected", "point-moved", "placed", "remind", "changed", "discount"];
/* Step 1b: the cases a kind's body is chosen by (stmt/orders.js payCase), and the kinds whose body is his own text:
   his line on the order (reply), his line on the account's thread (message, Step 7) and his reason at Decline or Cancel */
export const CASES = ["owed", "waiting", "paid"];
export const TEXT_KINDS = ["reply", "declined", "cancelled", "message"];
/* the kinds that are a line of his, each a banner of its own under its moment */
export const LINE_KINDS = ["reply", "message"];
/* A BANNER ABOUT AN ORDER OPENS IT AT THE PART
   ITS KIND IS ABOUT, the order screen's own part (stmt/page.js OPARTS): his line at the order's newest line, the rating at Rate, his figure or the change that needs
   their yes at the price part, a payment, a payment due and a change to what it comes to at the Bill; a kind whose case says they owe (payCase owed) at the Bill too,
   since its body says pay; every other kind, a step taken back among them, at the order's top (Fable's plan check) */
export const PART_OF = { reply: "thread", rate: "rate", offer: "price", confirm: "price", paid: "money", notfound: "money", due: "money", changed: "money", discount: "money" };
export const TEXT_MAX = 200;
export const NEWS = Object.fromEntries(KINDS.map((k) => [k, WORDS.en["news." + k]]));
const SW_WORDS = { en: Object.fromEntries(Object.keys(WORDS.en).filter((k) => k.startsWith("news.")).map((k) => [k.slice(5), WORDS.en[k]])) };

/* THE PAGE A PHONE WITH NO SIGNAL SEES, in place of the browser's own error. It is
   written here, in the script, so nothing is fetched or cached to draw it: a heading, a sentence and Try again, and no statement, name or
   figure; Try again opens the same address afresh. It is answered only where the page's opening could not reach the Worker at all; any answer the Worker gives passes as before. */
export const OFFLINE_HTML = ambPage(WORDS.en["off.title"], WORDS.en["off.h"], WORDS.en["off.text"], { href: "", text: WORDS.en["off.retry"] });

/* A TAP CLEARS WHAT IT ANSWERS (his word of 30 Dec 2026), the one copy, in this worker and Salt Admin's (stmt/admin-sw.js): the banner tapped, and
   every other still in the phone's list that stands for the same thing: the same tag (an iPhone replaces nothing by its tag, so banners of one
   order stack there), the same order, an order placed on the same sheet, or, for his lines on the account's thread, any other of them. What is
   about anything else stays. It never holds the tap up: a phone that cannot list its banners closes the one tapped, as before.
   No backtick, no backslash. */
export const CLEAR_JS = `
function sameNews(a, b){
  var x = a.data || {}, y = b.data || {};
  return !!(a.tag && a.tag === b.tag || x.order && x.order === y.order || x.sheet && x.sheet === y.sheet || x.thread && y.thread);
}
function clearNews(n){
  n.close();
  return Promise.resolve().then(function(){ return self.registration.getNotifications(); })
    .then(function(list){ list.forEach(function(b){ if (sameNews(n, b)) b.close(); }); }).catch(function(){});
}
`;

export function swScript() {
  return `
var NEWS = ${JSON.stringify(NEWS)}, W = ${JSON.stringify(SW_WORDS).replace(/</g, "\\u003c")};
var OFF = '${b64Of(OFFLINE_HTML)}', OFF_CSP = ${JSON.stringify(OFFLINE_CSP)};
var CASES = ${JSON.stringify(CASES)}, TEXT_KINDS = ${JSON.stringify(TEXT_KINDS)}, LINE_KINDS = ${JSON.stringify(LINE_KINDS)}, TEXT_MAX = ${TEXT_MAX}, PART_OF = ${JSON.stringify(PART_OF)};
${CLEAR_JS}/* a banner word, in English */
function nw(k){ return W.en[k] || ''; }
/* Step 1b: THE BODY OF A KIND. His own text where the kind carries it (his line in quotation marks, his reason as it
   stands), else the case's sentence, else the kind's own, else Tap to open it */
function bodyOf(n){
  var t = typeof n.t === 'string' ? n.t.trim().slice(0, TEXT_MAX) : '';
  if (t && TEXT_KINDS.indexOf(n.k) >= 0) return LINE_KINDS.indexOf(n.k) >= 0 ? '“' + t + '”' : t;
  var v = typeof n.v === 'string' && CASES.indexOf(n.v) >= 0 ? nw(n.k + '.' + n.v) : '';
  return v || nw(n.k + '.b') || (TEXT_KINDS.indexOf(n.k) >= 0 ? nw('update') : nw('tap'));
}
self.addEventListener('install', function(){ self.skipWaiting(); });
self.addEventListener('activate', function(e){ e.waitUntil(self.clients.claim()); });
/* Chromium browsers, Samsung Internet's install mark and Chrome's own Install among them, offer
   an install only to a page whose worker handles fetch. A page opened goes to the network exactly as before; nothing is cached.
   Where the network cannot be reached at all, the page above, written here and cached nowhere */
self.addEventListener('fetch', function(e){ if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(function(){ return offline(); })); });
function offline(){ var t = atob(OFF), b = new Uint8Array(t.length); for (var i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return new Response(b, { status: 200, headers: { 'content-type': 'text/html;charset=utf-8', 'content-security-policy': OFF_CSP, 'cache-control': 'no-store' } }); }
self.addEventListener('push', function(e){
  var u = new URL(self.location.href).searchParams.get('u') || '';
  var n = null;
  try { n = e.data ? e.data.json() : null; } catch (x) { n = null; }
  var o = n && typeof n.o === 'string' && /^[0-9]{14}-[a-z0-9]{1,8}$/.test(n.o) ? n.o : '';
  /* Step 7: his line on the account's thread opens the thread (#thread), never an order */
  var th = !!(n && n.k === 'message');
  var ag = !!(n && n.k === 'remind');
  var at = o && n && typeof n.k === 'string' && Object.prototype.hasOwnProperty.call(NEWS, n.k) ? (Object.prototype.hasOwnProperty.call(PART_OF, n.k) ? PART_OF[n.k] : n.v === 'owed' ? 'money' : '') : '';
  var to = { url: './' + (u ? '?u=' + encodeURIComponent(u) : '') + (o ? '#o=' + o + (at ? '/' + at : '') : th ? '#thread' : ag ? '#again' : ''), order: o, at: at, thread: th, again: ag };
  if (o && typeof n.s === 'string' && n.s) to.sheet = n.s;
  e.waitUntil(Promise.resolve().then(function(){
    /* one banner a message of his (plan F1): his line takes its own tag, so a second line never replaces the first unseen */
    var m = n && LINE_KINDS.indexOf(n.k) >= 0 && typeof n.m === 'string' && /^[0-9TZ:.-]{10,30}$/.test(n.m) ? n.m : '';
    if (n && typeof n.k === 'string' && Object.prototype.hasOwnProperty.call(NEWS, n.k))
      return self.registration.showNotification(nw(n.k), { body: bodyOf(n), tag: n.k === 'test' ? 'test' : m ? 'm-' + (th ? 'thread' : o) + '-' + m : n.k === 'pool-closed' && o ? 'pool-' + o : ag ? 'remind' : o ? 'order-' + o : 'order-update', renotify: true, data: to });
    return fetch('bulletin', { cache: 'no-store' }).then(function(r){ return r.ok ? r.json() : null; })
      .catch(function(){ return null; })
      .then(function(b){
        var fresh = b && b.at && b.lines && b.lines.length && (Date.now() - Date.parse(b.at) < 120000);
        if (fresh) return self.registration.showNotification(String(b.lines[0]).slice(0, 120), {
          body: b.lines.length > 1 ? String(b.lines[1]).slice(0, 120) : nw('open'),
          tag: 'notice', renotify: true, data: to
        });
        return self.registration.showNotification(nw('order'), {
          body: nw('update'),
          tag: 'order-update', renotify: true, data: to
        });
      });
  }));
});
self.addEventListener('notificationclick', function(e){
  e.waitUntil(clearNews(e.notification));
  var d = e.notification.data || {}, want = d.url || './';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(list){
    for (var i = 0; i < list.length; i++) {
      var c = list[i], path = '';
      try { path = new URL(c.url).pathname; } catch (x) { path = ''; }
      /* S5 5.6: only the Counter's own page can open an order; a guest board or his own page in another tab cannot */
      if (c.url.indexOf(self.registration.scope) === 0 && (path === '/' || path === '/s' || path.indexOf('/s/') === 0) && 'focus' in c) {
        try { c.postMessage({ salt: 'news', order: d.order || '', at: d.at || '', thread: !!d.thread, again: !!d.again }); } catch (x) {}
        return c.focus();
      }
    }
    return self.clients.openWindow(want);
  }));
});
`;
}
export const SW_JS = swScript();
