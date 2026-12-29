/* test/counter-b-kit.mjs: ONE SIGNED-IN COUNTER PAGE FOR COUNTER BATCH B'S CHECKS.
 *
 * open() signs an invented account in on the real page in jsdom: its list (salt on a grid of quarters, oil on a board), its orders, an
 * associate or not, and a late part `late` days past its handover (1 the hold, 3 prices hidden, 5 locked; 0 none). Every POST to /orders
 * is kept in `posts` and answered as the Worker would, its order joining the list, so Place, Sent and the re-read run their own roads.
 * The poll's timer is captured by its interval and fired by the check, never waited for. Every code, name and place here is invented. */
import { webcrypto } from "node:crypto";

const BUILD = "c".repeat(16);
/* every delivery seals its address, so the invented Counter files a slip key (a fresh P-256 pair, its public half answered) */
export const SLIP_PUB = await (async () => { const k = await webcrypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]); const j = await webcrypto.subtle.exportKey("jwk", k.publicKey); return { kty: j.kty, crv: j.crv, x: j.x, y: j.y }; })();
export const kl = (n) => new Date(Date.now() + 8 * 3600e3 + n * 864e5).toISOString().slice(0, 10);
export const ago = (h) => new Date(Date.now() - h * 3600e3).toISOString();
export const txt = (e) => { if (!e) return ""; const c = e.cloneNode(true); c.querySelectorAll("svg,.sr").forEach((x) => x.remove()); return c.textContent.replace(/\s+/g, " ").trim(); };
/* a delivery's Where to is a spot (a name and an address or a point): Add a spot, the name, the
   address, Use this spot; the spot is picked. The name is the order's place, so it is the place an older check names; the address is
   sealed and never reaches the order in the clear */
export function addSpot(d, w, place, name = 0) {
  d.getElementById("spAdd").click();
  const type = (id, v) => { const x = d.getElementById(id); x.value = v; x.dispatchEvent(new w.Event("input", { bubbles: true })); };
  type("spName", String(place).slice(0, 24));
  type("spAddr", "12 Jalan " + place);
  d.getElementById("spUse").click();
  leaveAt(d, w);
}
/* every new delivery of theirs says where to leave it if nobody meets them */
export const LEAVE = "On the rack by the door";
export function leaveAt(d, w = d.defaultView, line = LEAVE) { const x = d.getElementById("oLeave"); if (!x) return; x.value = line; x.dispatchEvent(new w.Event("input", { bubbles: true })); }
export const until = async (f, n = 300) => { for (let i = 0; i < n && !f(); i++) await new Promise((r) => setTimeout(r, 15)); return f(); };

/* salt on a grid from 0.5 to 25 in quarters, a unit at 100 to 5 units and 98 above, its board on it; oil on a board alone */
export function grid() { const p = []; for (let i = 0; i <= 98; i++) { const q = 0.5 + i * 0.25; p.push(+(q * (q <= 5 ? 100 : 98)).toFixed(2)); } return { min: 0.5, step: 0.25, max: 25, p }; }
export const LIST = () => ({ at: new Date().toISOString(), week: { monday: kl(0), label: "This week" }, digest: "d".repeat(64), soon: [],
  products: [{ product: "salt", unit: "unit", basis: "yours", rate: 100, orders: 1, sizes: [{ q: 1, price: 100 }, { q: 2.5, price: 250 }, { q: 5, price: 500 }, { q: 10, price: 980 }], grid: grid() },
    { product: "oil", unit: "unit", basis: "board", sizes: [{ q: 1, price: 40 }, { q: 3, price: 115 }] }] });

export const ord = (id, status, at, extra = {}) => Object.assign({ id, status, at, product: "salt", qty: 1, unit: "unit", total: 100, delivery: 0, paid: 0, moved: 0, mode: "collect",
  history: [{ at, status: "placed", by: "customer" }].concat(status === "placed" ? [] : [{ at, status, by: "desk" }]), msgs: [], payments: [] }, extra);
/* handed over in full: moved is the size, done */
export const done = (id, at, extra = {}) => ord(id, "done", at, Object.assign({ moved: extra.qty || 1, movedOn: at.slice(0, 10), paid: extra.total || 100 }, extra));

/* page: the module whose landingPage draws it, stmt/page.js unless a test gives another (the bundle as wrangler builds it, test/bundled-page.mjs) */
export async function open({ ok, pageWork, user = "abcd-efgh", orders = [], assoc = false, late = 0, list = LIST(), poll = true, width = 0, hours = null, card = null, body: liveBody = "<p>Live</p>", page = null, hash = "", sw = null, newAccount = false } = {}) {
  const P = page || await import("../stmt/page.js");
  const C = await import("../tools/stmt-crypto.mjs");
  const { JSDOM } = await import("jsdom");
  const u = user, pass = "fixture-pass-bb", ck = await C.contentKey("test-secret", u);
  const parts = late ? [{ date: kl(-late), since: kl(-late), gotOn: kl(-late), due: kl(-late + 1), late: true, rm: 50, whole: 50, product: "salt", qty: 0.5, got: 0.5, resale: false, goods: 50, deliv: 0, less: 0, rate: 100 }] : [];
  const pay = { term: 1, hide: 3, lock: 4, window: 60, now: { rm: late ? 50 : 0, due: parts.length ? parts[0].due : null, parts }, overdue: { rm: late ? 50 : 0, parts }, coming: { rm: 0, parts: [] } };
  const stamped = { at: ago(1), body: liveBody, owed: late ? 50 : 0, pay, buildId: BUILD };
  const body = { ok: true, assoc, wrap: await C.wrapKey(pass, ck), session: "sess-bb-abcdefghij", liveStatus: "current",
    /* newAccount: an account with nothing on it yet, so no live statement is served (with no orders either, the page takes it as new) */
    live: newAccount ? null : Object.assign({ at: stamped.at, buildId: BUILD }, await C.encryptWith(ck, JSON.stringify(stamped))),
    env: await C.encryptWith(ck, JSON.stringify({ statements: [] })), prices: await C.encryptWith(ck, JSON.stringify(list)),
    ...(card ? { card: await C.encryptWith(ck, JSON.stringify(card)) } : {}) };
  /* refuse: the products whose Place answers as a dropped request (503), until the check lifts it */
  const st = { orders: orders.map((o) => JSON.parse(JSON.stringify(o))), posts: [], polls: [], n: 0, refuse: new Set() };
  let work;
  const dom = new JSDOM(P.landingPage(u, "nbb", null), { url: "https://site.test/" + hash, runScripts: "dangerously", pretendToBeVisual: true, beforeParse(win) {
    try { Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true }); } catch (e) { win.crypto = webcrypto; }
    if (sw) Object.defineProperty(win.navigator, "serviceWorker", { value: sw, configurable: true });
    win.scrollTo = () => {}; win.open = () => null; win.HTMLElement.prototype.scrollIntoView = () => {};
    win.matchMedia = (q) => { const m = /min-width:\s*(\d+)px/.exec(q); return { matches: !!(m && width >= +m[1]), media: q, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {} }; };
    try { win.localStorage.setItem("salt-look", "tide"); } catch (e) { /* no look Sheet over the page */ }
    const si = win.setInterval.bind(win);
    win.setInterval = (f, ms) => { if (ms === P.POLL_MS && poll) { st.polls.push(f); return 700 + st.polls.length; } return si(f, ms); };
    win.fetch = async (path, init) => {
      const p = String(path), m = (init && init.method) || "GET", j = (x, s = 200) => ({ ok: s < 300, status: s, json: async () => x });
      if (p === "/open" || p === "/account") return j(body);
      if (p === "/orders" && m === "GET") return j({ ok: true, orders: JSON.parse(JSON.stringify(st.orders)), claims: [] });
      if (p === "/orders" && m === "POST") {
        const b = JSON.parse(init.body);
        if (st.refuse.has(b.product)) return j({ ok: false }, 503);
        st.posts.push(b);
        const o = ord("bbnew-" + String(++st.n).padStart(3, "0"), "placed", new Date().toISOString(),
          { product: b.product, qty: b.qty, total: b.total, mode: b.mode, place: b.place || "", sheet: b.sheet || undefined });
        st.orders.push(o);
        return j({ ok: true, order: { id: o.id } });
      }
      if (p === "/slip/key") return j({ ok: true, key: SLIP_PUB });
      if (p === "/links") return j({ ok: true, links: [], max: 3 });
      if (p === "/pools") return j({ ok: true, pools: [] });
      /* Counter Batch C: the hours, and the measured confirm time on them, when a test gives them; unread otherwise, as before */
      if (p === "/hours" && hours) return j(typeof hours === "function" ? hours() : hours);
      return j({ ok: false }, 404);
    };
    work = pageWork(win);
  } });
  const d = dom.window.document;
  d.getElementById("un").value = u; d.getElementById("pw").value = pass;
  d.getElementById("f").dispatchEvent(new dom.window.Event("submit", { bubbles: true, cancelable: true }));
  await until(() => !d.getElementById("tabs").hidden && !!d.getElementById("pOrder").textContent);
  await work.quiet();
  const settle = () => work.quiet();
  /* one turn of the poll, its re-read awaited */
  const tick = async () => { for (const f of st.polls) f(); await work.quiet(); };
  return { w: dom.window, d, st, settle, tick, close: () => dom.window.close() };
}

/* ---- HOW A TEST STARTS AN ORDER, SINCE PLAN VERSION 8 ----
 * A new order's sheet has no size choice: an order starts on Order (the place that was Prices), at a size tapped there or at the basket's
 * Continue. Every check that starts an order goes through these three, and only these touch the size rows and the plus, so the next
 * change to Order (version 9: a stepper and one Add a book) changes them alone. `p` is a page from open() or a bare document; a product
 * is named by its mark's shape (Cube salt, Droplet oil, Lozenge candy, Capsule rice, Starburst gas), and none means the
 * first pane, where the old sheet opened. The click lands before the first await, so a caller may skip the await when it settles itself. */
export const SHAPE = { salt: "Cube", oil: "Droplet", candy: "Lozenge", rice: "Capsule", gas: "Starburst" };
const docOf = (p) => (p && p.d ? p.d : p);
const paneOf = (d, shape) => {
  const panes = [...d.querySelectorAll("#pPrices .pane")].filter((x) => x.querySelector(".szrow"));
  const s = SHAPE[shape] || shape;
  return s ? panes.find((x) => ((x.querySelector(".pmark") || {}).getAttribute("aria-label") || "").startsWith(s)) : panes[0];
};
/* the size row, for a check that reads it (the first size when q is not given) */
export function sizeRow(p, shape, q) {
  const pn = paneOf(docOf(p), shape);
  return !pn ? null : q == null ? pn.querySelector(".szrow") : [...pn.querySelectorAll(".szrow")].find((r) => r.getAttribute("data-q") === String(q)) || null;
}
/* plan version 9: a book's stepper set to q, by its size in the fold, else walked there a step at a time */
export function stepTo(p, shape, q) {
  const pn = paneOf(docOf(p), shape);
  if (!pn) throw new Error("no book on Order for " + shape);
  const row = [...pn.querySelectorAll(".szrow[data-q]")].find((r) => r.getAttribute("data-q") === String(q));
  if (row) { row.click(); return pn; }
  /* the stepper's figure is the field's value (the system's Stepper over values) */
  const val = () => parseFloat(pn.querySelector('[data-st="val"]').value);
  for (let i = 0; i < 1000 && Math.abs(val() - q) > 1e-6; i++) {
    const btn = pn.querySelector('[data-st="' + (val() < q ? "more" : "less") + '"]');
    if (!btn || btn.disabled) break;
    btn.click();
  }
  if (Math.abs(val() - q) > 1e-6) throw new Error("the stepper does not reach " + q + " for " + shape);
  return pn;
}
/* the basket emptied, by each line's Remove: startAt leaves its size in the basket, so a check that builds a basket after one takes it out first */
export function emptyBasket(p) {
  const d = docOf(p);
  for (let i = 0; i < 10; i++) { const x = d.querySelector("#pPrices [data-bkout]"); if (!x) break; x.click(); }
}
/* one size to order: the basket emptied, that size added, Continue; the sheet opens on that one line */
export async function startAt(p, shape, q) {
  const d = docOf(p), pn = paneOf(d, shape);
  if (!pn) throw new Error("no book on Order for " + (shape || "the first product"));
  /* a sheet still open (a sent one, a check) is closed first: a new sheet is built from Order, as New order replaced it before */
  const open0 = d.querySelector('#osheet [data-k="close"]'); if (open0) open0.click();
  emptyBasket(p);
  stepTo(p, shape, q == null ? +pn.querySelector(".szrow[data-q]").getAttribute("data-q") : q);
  const add = pn.querySelector('[data-st="add"]');
  add.click();
  /* at the limit Add opens the sheet's limit step itself */
  if (d.getElementById("osheet")) { if (p && p.settle) await p.settle(); return add; }
  const go = d.getElementById("bkGo");
  if (!go || go.hidden || go.disabled) throw new Error("no Continue on Order after adding " + shape + " " + q);
  go.click();
  /* a new sheet waits for its way; the older checks were written when it opened on collect, so
     the kit answers I will collect for them (test/order-way-ask.mjs reads the sheet before anything is chosen) */
  if (p && p.settle) await p.settle();
  const way = d.querySelector('#osheet [data-k="mode:0"]');
  if (way && !d.querySelector('#osheet [data-k^="mode:"][aria-pressed="true"]')) { way.click(); if (p && p.settle) await p.settle(); }
  /* Continue reviews straight to the check when nothing is missing; a size tapped opened the form, so step back to it */
  const back = d.querySelector('#osheet [data-k="back"]'); if (back && !d.getElementById("oGo")) back.click();
  if (p && p.settle) await p.settle();
  return add;
}
/* n more of a size in the basket: its line set to what it held plus n times q */
export async function basketAdd(p, shape, q, n = 1) {
  const pn = paneOf(docOf(p), shape);
  if (!pn) throw new Error("no book on Order for " + shape);
  const ln = pn.querySelector(".bkline:not([hidden]) .bkline__t"), m = ln && /:\s*([0-9.]+)/.exec(ln.textContent);
  const target = +((m ? +m[1] : 0) + q * n).toFixed(6);
  stepTo(p, shape, target);
  const add = pn.querySelector('[data-st="add"]');
  if (!add.disabled) add.click();
  if (p && p.settle) await p.settle();
  return add;
}
/* the basket's Continue: the sheet opens on its lines */
export async function toSheet(p) {
  const go = docOf(p).getElementById("bkGo");
  if (!go) throw new Error("no Continue on Order");
  go.click();
  if (p && p.settle) await p.settle();
  return go;
}
