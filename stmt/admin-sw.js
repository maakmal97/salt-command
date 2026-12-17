/* stmt/admin-sw.js: SALT ADMIN'S OWN SERVICE WORKER (19 Oct 2026, docs/plan-notifications.html section 3), as a string the Worker serves at
 * /all/sw.js inside the /all gate, so both locks hold it, with Service-Worker-Allowed: /all.
 *
 * It exists to show one banner when the Desk wakes Salt Admin (stmt/push.js wakeOwner) for something that waits on his decision. It is
 * registered at scope /all, which is more specific than the customer's worker at the root, so it controls Admin's pages alone and the
 * customer's worker never sees them. It answers only a page's opening (to the network, or with the offline page below where there is
 * none) and caches nothing.
 *
 * THE WAKE CARRIES { k, o }: a kind, and an order id when the Desk knows it, sealed to this phone. The words are this file's own and name
 * no customer, code, amount or product: a kind tells him where to act, never what or how much. Unknown or missing payload is the fixed
 * Something needs you. One kind replaces itself (a tag per kind, and per order where an order is named); every banner renotifies.
 *
 * A TAP opens Salt Admin at the place that answers the kind (the page's own addresses: #orders, #orders/payments, #customers/messages,
 * #needs): an open Admin window is told where to go and focused, else one is opened there. Salt Admin has no address for a single order,
 * so the order id travels as data and the tap lands on the place whose first waiting stage it opens.
 */
import { ambPage, OFFLINE_CSP, b64Of } from "./maintenance.js";

/* the kinds the Desk may send, each: title, body, and the Admin address a tap opens */
export const ADMIN_NEWS = {
  order: ["New order", "Open Orders to answer it.", "#orders"],
  pay: ["A customer says they paid", "Check it arrived, then press Received or Not found.", "#orders/payments"],
  cancel: ["A customer cancelled", "Open Orders to see which.", "#orders"],
  said: ["A customer wrote", "Open Chat to read and answer.", "#customers/messages"],
  rate: ["A customer rated an order", "Open Orders to read it.", "#orders"],
  take: ["A customer took your price", "Open Orders to see the agreed order.", "#orders"],
  pass: ["A customer said no to your price", "Open Orders to see the order.", "#orders"],
  approve: ["Rows to approve", "Open Needs you to approve them.", "#needs"]
};
export const ADMIN_FALLBACK = ["Something needs you", "Open Salt Admin to see what.", ""];
/* 18 Dec 2026: the places a long press on the installed icon offers (stmt/worker.js, the manifest): name, then the address a banner opens */
export const ADMIN_SHORTCUTS = [["Orders", "#orders"], ["Chat", "#customers/messages"], ["Needs you", "#needs"]];

/* 18 Dec 2026 (his ask: Salt Admin as a web app on the Galaxy, offline included): the page a device with no signal sees, written in the
   script and cached nowhere, as the Counter's (stmt/sw.js). It names no customer, order or figure. */
export const ADMIN_OFFLINE = ["No connection", "Salt Admin opens once this device is back online.", "Try again"];
export const ADMIN_OFFLINE_HTML = ambPage(ADMIN_OFFLINE[0], ADMIN_OFFLINE[0], ADMIN_OFFLINE[1], { href: "", text: ADMIN_OFFLINE[2] });

export function adminSwScript() {
  return `
var OFF = '${b64Of(ADMIN_OFFLINE_HTML)}', OFF_CSP = ${JSON.stringify(OFFLINE_CSP)};
var NEWS = ${JSON.stringify(ADMIN_NEWS).replace(/</g, "\\u003c")}, FALL = ${JSON.stringify(ADMIN_FALLBACK).replace(/</g, "\\u003c")};
self.addEventListener('install', function(){ self.skipWaiting(); });
self.addEventListener('activate', function(e){ e.waitUntil(self.clients.claim()); });
/* 16 Dec 2026 (a Galaxy offered no install): Chromium browsers, Samsung Internet's install mark and Chrome's own Install among them, offer
   an install only to a page whose worker handles fetch. A page opened goes to the network exactly as before; nothing is cached.
   18 Dec 2026: and where the network cannot be reached at all, the page above, written here and cached nowhere */
self.addEventListener('fetch', function(e){ if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(function(){ return offline(); })); });
function offline(){ var t = atob(OFF), b = new Uint8Array(t.length); for (var i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return new Response(b, { status: 200, headers: { 'content-type': 'text/html;charset=utf-8', 'content-security-policy': OFF_CSP, 'cache-control': 'no-store' } }); }
self.addEventListener('push', function(e){
  var n = null;
  try { n = e.data ? e.data.json() : null; } catch (x) { n = null; }
  var k = n && typeof n.k === 'string' && Object.prototype.hasOwnProperty.call(NEWS, n.k) ? n.k : '';
  var o = k && typeof n.o === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(n.o) ? n.o : '';
  var w = k ? NEWS[k] : FALL;
  e.waitUntil(self.registration.showNotification(w[0], {
    body: w[1], tag: k ? 'admin-' + k + (o ? '-' + o : '') : 'admin-update', renotify: true,
    icon: '/icon-key.png', data: { hash: w[2], order: o }
  }));
});
self.addEventListener('notificationclick', function(e){
  e.notification.close();
  var d = e.notification.data || {}, hash = typeof d.hash === 'string' ? d.hash : '';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(list){
    for (var i = 0; i < list.length; i++) {
      var c = list[i], path = '';
      try { path = new URL(c.url).pathname; } catch (x) { path = ''; }
      /* Salt Admin's own page only: the test surface under /all/test is not where his work waits */
      if ((path === '/all' || path === '/all/') && 'focus' in c) {
        try { c.postMessage({ salt: 'admin', hash: hash }); } catch (x) {}
        return c.focus();
      }
    }
    return self.clients.openWindow('/all' + hash);
  }));
});
`;
}
export const ADMIN_SW_JS = adminSwScript();
