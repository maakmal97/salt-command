/* src/door.js: THE COUNTER'S ONE DOOR TO THE ORDERS (docs/plan-one-object.html D2, D4 and D5).
 *
 * The Counter is given no binding to the Desk's object. It is given this entrypoint as a service (ORDERS_DOOR in
 * wrangler.stmt.jsonc), and once its ORDER_HOME is "book" every order request it made to its own object (stmt/orders.js `home`: a POST to
 * https://orderbook/<op> with a JSON body) reaches the Book's order routes through here instead, by the same call, so the Counter's code does
 * not change shape. Until then only the ping comes through: from Salt Admin and once an hour.
 *
 * WHAT PASSES. Three things, and every other request is refused before the Book is asked:
 *   - POST /<op>, an operation's name in lowercase letters and hyphens: handed to the book object as /o/<op>, where the order book's copy answers
 *     it, or answers "not found" to anything that is not one of its operations; the dump is refused there, so this door carries no dump, restore
 *     or hash (D4: every copy is the Desk's own work). A name can only ever land under /o/, so no route of the Book that reads or writes a ledger
 *     table is reachable from here, by construction rather than by a list of refusals;
 *   - POST /ping: answered by the book object itself, making no table (M4 calls it from an owner-only Salt Admin route);
 *   - GET /live with a socket upgrade: the request, as it came, to live-site (D5), the one thing that cannot be a call. Its address carries
 *     the account the Counter proved (stmt/orders.js liveConnect), never one the customer's page wrote.
 *
 * A PLAIN EXPORT WITH fetch(), not a class extending WorkerEntrypoint: Cloudflare documents a named entrypoint as an export that implements a
 * fetch handler, and a class would import cloudflare:workers, which no Node check can load (the reason stmt/orderbook.js is a plain class). Its
 * "methods" (D2) are therefore the paths above.
 */
import { BOOK_NAME, LIVE_SITE_NAME } from "./book.js";

/* an operation's name as the order book spells every one it answers (stmt/orderbook.js run), and no longer than any of them needs */
export const DOOR_OP = /^[a-z][a-z-]{0,31}$/;

export const OrdersDoor = {
  async fetch(request, env) {
    const url = new URL(request.url), op = url.pathname.slice(1);
    const no = (status, error) => Response.json({ ok: false, error }, { status });
    const ns = env && env.BOOK;
    if (!ns || typeof ns.idFromName !== "function") return no(503, "the orders are not here");
    if (op === "live") {
      if (request.method !== "GET" || String(request.headers.get("Upgrade") || "").toLowerCase() !== "websocket") return new Response("Expected a WebSocket upgrade.", { status: 426 });
      return ns.get(ns.idFromName(LIVE_SITE_NAME)).fetch(request);
    }
    if (request.method !== "POST" || !DOOR_OP.test(op)) return no(404, "not found");
    const book = ns.get(ns.idFromName(BOOK_NAME));
    if (op === "ping") return book.fetch("https://book/orders/ping", { method: "POST" });
    return book.fetch("https://book/o/" + op, { method: "POST", headers: { "content-type": "application/json" }, body: await request.text() });
  }
};
