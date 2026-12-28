/* what the crossing costs, in Node, on the live book, once there is one engine: node cost9b.mjs <R9b's tree> */
import { readFileSync } from "node:fs";
const T = process.argv[2]; console.log = console.warn = console.error = () => {}; const say = (x) => process.stdout.write(x + "\n");
const { held } = await import(T + "/engine/twins.mjs"), { binary } = await import(T + "/engine/wasm-binary.node.mjs"), P = (await import(T + "/engine/position.mjs")).default;
const { Book, bookEntry, lawCtx } = await import(T + "/src/book.js"), { objectState } = await import(T + "/test/orderbook-harness.mjs");
const text = readFileSync(T + "/ledger/book.json", "utf8"), book = () => JSON.parse(text);
const best = (n, f) => { let t = Infinity; for (let i = 0; i < n; i++) { const g = f(); const s = performance.now(); g(); t = Math.min(t, performance.now() - s); } return t; };
const objs = (() => { let n = 0; const go = (x) => { if (x && typeof x === "object") { n++; for (const k of Object.values(x)) go(k); } }; go(book()); return n; })();
{ const no = held(binary, () => Date.now()).exports().get("position.txPaid")[0];
  const send = best(12, () => { const r = held(binary, () => Date.now()); r.exports(); const b = book(); r.ask(no, [{ cash: 1 }], 1); return () => r.ask(no, [b], 1); });
  const road = held(binary, () => Date.now()), b = book(); road.exports(); for (let i = 0; i < 60; i++) road.ask(no, [b], 1);
  say(`the live book, ${objs} objects: sent in ${send.toFixed(1)} ms, looked over in ${best(60, () => () => road.ask(no, [b], 1)).toFixed(2)} ms`); }
const rows = book().sales; let at = 0, sink = 0; const row = () => rows[at = (at + 1) % 600];
for (const name of ["txPaid", "txUnitCost", "txOwed"]) { const n = 12e3, f = () => P[name](row());
  say(`${name}: ${(best(12, () => () => { for (let i = 0; i < n; i++) sink += +f() || 0; }) / n * 1000).toFixed(2)} microseconds`); }
/* a booking and a view of twenty open entries, by the Book's own hands */
const AT = "27 Dec 2026, 10:00 KL", id = (n) => "2026-12-27T01:" + String(n).padStart(2, "0") + ":00.000Z", code = book().roster[0];
const sale = (n) => ({ id: id(n), status: "approved", collection: "sales", row: { customer: code, date: "2026-12-27", qty: 1, total: 101 + n, cash: 101 + n, deliveredQty: 1, product: "salt" } });
const B = new Book(objectState(), {}); { const r = await B.fetch(new Request("https://book/load", { method: "POST", body: JSON.stringify({ rev: "r", book: { ...book(), STATED_STOCK: 5000 }, pricing: { v: "v1", floors: { salt: { 1: 60 } }, sizes: [0.5, 1], byProduct: { salt: {} } }, derived: { OPEN: { byKey: {} }, TERMS: { creditDays: 7 }, REWARD: { stated: {} }, STOCK: { today: "2026-12-27", books: {} } }, v: "v1", stamped: AT }) })); if (!(await r.json()).ok) throw new Error("load"); }
for (let i = 1; i <= 20; i++) { const r = B.tap({ items: [sale(i)], day: "2026-12-27", v: "v1" }); if (!r.ok) throw new Error(JSON.stringify(r)); }
const evs = B.events(); B.viewOf(evs); const view = best(20, () => () => B.viewOf(evs)), v = B.viewOf(evs);
const one = best(20, () => { const k = 30 + Math.floor(Math.random() * 20); return () => { const b = structuredClone(v.book); return bookEntry(b, sale(k), lawCtx(v.derived, "2026-12-27"), null); }; });
say(`a view of twenty open entries ${view.toFixed(1)} ms, one booking on it ${one.toFixed(1)} ms`); process.exit(0);
