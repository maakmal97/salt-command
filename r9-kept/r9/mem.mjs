/* mem.mjs <tree>: what the engine's memory comes to for the heaviest things asked of the live book: the instance's own bytes after each, on an instance of its own */
import { readFileSync } from "node:fs";
const T = process.argv[2]; globalThis.SALT_ENGINE = "js";
const { held } = await import(T + "/engine/twins.mjs"), { binary } = await import(T + "/engine/wasm-binary.node.mjs");
const A = await import(T + "/engine/apply.mjs"), BI = await import(T + "/engine/book-inputs.mjs");
const text = readFileSync(T + "/ledger/book.json", "utf8"), book = () => JSON.parse(text), MB = (n) => (n / 1048576).toFixed(1);
const now = Date.parse("2026-12-28T02:00:00Z"), b = book(), days = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((d) => now - d * 864e5);
const code = b.roster[0], id = (n) => "2026-12-27T01:" + String(n).padStart(2, "0") + ":00.000Z";
const sale = (n) => ({ id: id(n), status: "approved", collection: "sales", row: { customer: code, date: "2026-12-27", qty: 1, total: 101 + n, cash: 101 + n, deliveredQty: 1, product: "salt" }, entry: { at: id(n), payload: { mode: "new", date: "2026-12-27" } } });
const batch = (n) => { const it = Array.from({ length: n }, (_, i) => sale(i + 1)); return [{ approved: it }, { version: "v1", rows: Object.fromEntries(it.map((x) => [x.id, { note: "n" }])) }]; };
const ctx = (B) => ({ today: "2026-12-27", driftBooks: ["salt"], reward: null, pricing: null, nextRid: "engine", sortBook: "engine" });
const one = (name, f) => { const r = held(binary, () => now); const x = r.exports(); const go = (what, ...a) => r.ask(x.get(what)[0], a, a.length); let said = ""; const s = performance.now(); try { said = f(go, r) || ""; } catch (e) { said = "REFUSED " + String(e.message).slice(0, 90); } console.log(name.padEnd(52), MB(r.engine ? r.engine().salt_held() : 0).padStart(6), "MB held", MB(r.engine ? r.engine().memory.buffer.byteLength : 0).padStart(6), "MB of memory", (performance.now() - s).toFixed(0).padStart(5), "ms", said); };
one("the book handed over", (go) => { go("position.txPaid", b); });
one("its pricing worked out", (go) => { go("book-inputs.pricingFromBook", b, now, null); });
one("its pricing on each of ten days, one after another", (go) => { for (const d of days) go("book-inputs.pricingFromBook", b, d, null); });
for (const n of [1, 20, 200]) one(`a batch of ${n} booked`, (go) => { const [s, k] = batch(n); const r = go("apply.applyBatch", b, s, k, ctx(b)); return JSON.stringify(r && (r.answer || r).ok); });
