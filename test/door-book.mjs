/* test/door-book.mjs: THE ORDER BOOK THROUGH THE DESK'S DOOR, for the suite's second run of every order test (One Object M3).
 *
 * M3's proof (docs/plan-one-object.html): every check that drives the Counter's order book through test/orderbook-harness.mjs is run a second
 * time against the Desk's Book, reached through its door, with the harness unchanged. test/door-register.mjs, loaded with node --import,
 * points the harness's one import of ../stmt/orderbook.js here; nothing else in the suite is touched, and nothing here is shipped.
 *
 * What the harness constructs as `new OrderBook(state, env)` is, here, the Desk as the Counter will reach it from M4:
 *   - the Desk's env: BOOK, a namespace over two objects of the Book class, "book" on the harness's own database (so a check reading
 *     h.db reads the Book's database, where the order tables now sit beside the ledger's) and "live-site" on a database of its own, both
 *     sharing the harness's sockets, as the platform hands each object the sockets it accepted; STMT_SITE, the binding back to the Counter,
 *     which lands on the Counter's own /desk routes (stmt/worker.js handleDesk) with the Counter's env, on the key the two Workers share;
 *     COUNTER_MAKER_KEY, the Counter's own, read when a nudge leaves, as the Desk's secret of that name would be;
 *   - the book object's state carries `exports.default`, the Desk's own fetch, which here is the check's DESK_MAKER where it set one;
 *   - fetch(request) is the Counter's stub call: the request goes to OrdersDoor (src/door.js) as it came, and the dump, which the door does
 *     not carry (D4), goes to the Book's own /orders/dump, as the Desk's hourly filing will; so does the parity read (M5), to /orders/parity;
 *   - a note told to live-site travels as a request there; it is settled before fetch answers, since the Counter's object told its own
 *     sockets inside the request, and a check reads the sockets on the next line;
 *   - every other member a check reads or calls (order, append, run, meta, rings, nudging and the rest) is the copy's, on the book object,
 *     and a socket's message, close and error, with the 101 seam, are live-site's, where the platform delivers them.
 */
import { Book, BOOK_NAME, LIVE_SITE_NAME } from "../src/book.js";
import { OrdersDoor } from "../src/door.js";
import { handleDesk } from "../stmt/worker.js";
import { objectState } from "./orderbook-harness.mjs";

const SITE = Symbol("live-site storage");
const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, "0")).join("");
const idOf = (name) => ({ name, equals: (o) => !!o && o.name === name, toString: () => name });
const asRequest = (u, init) => (u instanceof Request && init === undefined ? u : new Request(u, init));
const OWN = new Set(["fetch", "webSocketMessage", "webSocketClose", "webSocketError", "upgraded", "desk", "site", "door"]);

export class OrderBook {
  constructor(state, env) {
    const counter = env || {}, pending = new Set(), shared = "door-" + hex(24);
    const objects = {};
    const counterView = new Proxy(counter, { get: (t, k) => (k === "STMT_DESK_KEY" ? t.STMT_DESK_KEY || shared : t[k]) });
    const desk = {
      BOOK: {
        idFromName: (n) => idOf(String(n)),
        get: (id) => {
          const o = objects[id && id.name];
          if (!o) throw new Error("no object " + String(id && id.name) + " in this Desk");
          return { fetch: (u, init) => {
            const p = o.fetch(asRequest(u, init));
            if (o === objects[LIVE_SITE_NAME]) { pending.add(p); p.finally(() => pending.delete(p)).catch(() => {}); }
            return p;
          } };
        }
      },
      STMT_SITE: { fetch: (u, init) => { const r = asRequest(u, init); return handleDesk(r, counterView, new URL(r.url).pathname, r.method); } },
      get STMT_DESK_KEY() { return counter.STMT_DESK_KEY || shared; },
      get COUNTER_MAKER_KEY() { return counter.COUNTER_MAKER_KEY; }
    };
    /* the book object on the harness's state; its own id, and the Desk's default export where the check gave the Counter a Desk to nudge */
    const bookState = Object.create(state, {
      id: { value: idOf(BOOK_NAME) },
      exports: { get: () => (counter.DESK_MAKER ? { default: counter.DESK_MAKER } : undefined) }
    });
    /* live-site's database survives a restart of the book object, as every object's storage does */
    if (!state[SITE]) Object.defineProperty(state, SITE, { value: objectState().storage });
    const siteState = Object.create(state, { id: { value: idOf(LIVE_SITE_NAME) }, storage: { value: state[SITE] } });
    objects[BOOK_NAME] = new Book(bookState, desk);
    objects[LIVE_SITE_NAME] = new Book(siteState, desk);
    /* constructed, the Counter's object had made its tables: the Book makes them on its first order request, so it is asked for the copy now */
    const copy = objects[BOOK_NAME].orders();
    this.desk = desk; this.site = objects[LIVE_SITE_NAME]; this.door = OrdersDoor;
    this.settle = async () => { while (pending.size) await Promise.allSettled([...pending]); };
    return new Proxy(this, {
      get: (t, k) => {
        if (typeof k === "symbol" || OWN.has(k) || k === "settle") return k === "upgraded" ? t.site.siteOrders().upgraded : Reflect.get(t, k);
        const v = copy[k];
        return typeof v === "function" ? v.bind(copy) : v;
      },
      set: (t, k, v) => {
        if (k === "upgraded") t.site.siteOrders().upgraded = v;
        else copy[k] = v;
        return true;
      },
      has: (t, k) => OWN.has(k) || k in copy
    });
  }
  async fetch(request) {
    const op = new URL(request.url).pathname.slice(1);
    const r = op === "dump" || op === "parity"
      ? await this.desk.BOOK.get(this.desk.BOOK.idFromName(BOOK_NAME)).fetch("https://book/orders/" + op, { method: "GET" })
      : await this.door.fetch(request, this.desk);
    await this.settle();
    return r;
  }
  webSocketMessage(ws, message) { return this.site.webSocketMessage(ws, message); }
  webSocketClose(ws, code) { return this.site.webSocketClose(ws, code); }
  webSocketError(ws) { return this.site.webSocketError(ws); }
}
