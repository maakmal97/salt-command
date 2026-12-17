/* test/engine-r2b.mjs (18 Dec 2026, Rust R2 (b) of docs/plan-engine-rust.html): THE ENGINE READS NO LANGUAGE TABLES.
 * The seven text sorts in engine/position.mjs and engine/stages.mjs compare by UTF-16 code units (POSITION_ENGINE.textOrder) where they
 * called localeCompare, and klDate shifts by eight hours where it called toLocaleDateString in Kuala Lumpur's zone. Each is proved equal to
 * what it replaced on every value of the kind it meets:
 *   L1  every day and order id in the frozen book and the fixtures (dates of rows, of amendments, of payments and of handovers; ids),
 *       every calendar day of 2024 to 2031 bare and with a time, the sorts' own fallbacks ('' and '9999') and String() of a missing day, and 4,000 ids minted the
 *       Counter's way: sorted by localeCompare and by textOrder, the
 *       same order, and every adjacent pair the same sign
 *   L2  klDate equals toLocaleDateString("en-CA", Kuala Lumpur) on each side of every Kuala Lumpur midnight from 1982 to 2100, every
 *       seven hours between, a number, a text instant, and an instant that is no date ("Invalid Date")
 *   L3  no localeCompare or toLocale call is left under engine/
 * Every assertion is red under its own mutation (test/engine-r2b.mutations.json). */
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = join(dirname(fileURLToPath(import.meta.url)), "..");
const FIX = join(REPO, "test", "fixtures");
const KEYS = new Set(["date", "on", "d", "deliveredOn", "paidOn", "receivedOn", "settledOn", "id", "due", "until", "since"]);   /* read, then kept only where the value is a day or an order id */

function collect(v, out) {
  if (Array.isArray(v)) { v.forEach((x) => collect(x, out)); return; }
  if (!v || typeof v !== "object") return;
  for (const [k, x] of Object.entries(v)) { if (KEYS.has(k) && typeof x === "string") out.add(x); else collect(x, out); }
}

export async function run({ ok }) {
  const P = (await import(join(REPO, "engine", "position.mjs"))).default;
  const S = await import(join(REPO, "engine", "stages.mjs"));
  const { mintOrderId } = await import(join(REPO, "stmt", "orders.js"));
  const J = JSON.stringify;

  /* L1 */
  const vals = new Set(["", "9999", "undefined", "null"]);   /* the fallbacks, and what String() makes of a missing day */
  for (const f of readdirSync(FIX).filter((n) => n.endsWith(".json"))) collect(JSON.parse(readFileSync(join(FIX, f), "utf8")), vals);
  const from = Date.UTC(2025, 0, 1), span = Date.UTC(2031, 0, 1) - from;
  let seed = 1218;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (let i = 0; i < 4000; i++) vals.add(mintOrderId(new Date(from + Math.floor(rnd() * span)).toISOString()));
  /* and every calendar day from 2024 to 2031, bare and with a time, since a row's day may carry one */
  for (let t = Date.UTC(2024, 0, 1); t < Date.UTC(2032, 0, 1); t += 864e5) { const d = new Date(t).toISOString(); vals.add(d.slice(0, 10)); vals.add(d); }
  /* the kinds these sorts meet: a day (bare or with a time), an order id, and the fallbacks; a party code or a product name is never sorted here */
  const list = [...vals].filter((x) => ["", "9999", "undefined", "null"].includes(x) || /^\d{4}-\d{2}-\d{2}(T[0-9:.]+Z?)?$/.test(x) || /^\d{14}-[a-z0-9]+$/.test(x));
  const days = list.filter((x) => /^\d{4}-\d{2}-\d{2}/.test(x)).length, ids = list.filter((x) => /^\d{14}-/.test(x)).length;
  const byLocale = list.slice().sort((a, b) => a.localeCompare(b)), byText = list.slice().sort(P.textOrder);
  const sgn = (n) => (n > 0 ? 1 : n < 0 ? -1 : 0);
  const pairs = byLocale.slice(1).map((b, i) => [byLocale[i], b]).concat(byLocale.slice(1).map((b, i) => [b, byLocale[i]]));
  const off = pairs.filter(([a, b]) => sgn(a.localeCompare(b)) !== sgn(P.textOrder(a, b)));
  ok(days >= 5000 && ids >= 4000 && J(byLocale) === J(byText),
    "L1: the book's and fixtures' days and ids, and ids minted the Counter's way, sort the same by textOrder as by localeCompare: " + J({ values: list.length, days, ids, first: byText.findIndex((x, i) => x !== byLocale[i]) }));
  ok(pairs.length > 8000 && off.length === 0, "L1: every neighbouring pair compares with the same sign, both ways round: " + J({ pairs: pairs.length, off: off.slice(0, 3) }));

  /* L2 */
  const kl = (t) => new Date(t).toLocaleDateString("en-CA", { timeZone: "Asia/Kuala_Lumpur" });
  const bad = [];
  let n = 0;
  const check = (t) => { n++; const a = S.klDate(new Date(t)), b = kl(t); if (a !== b && bad.length < 3) bad.push([new Date(t).toISOString(), a, b]); };
  const D = 864e5, start = Date.UTC(1982, 0, 1) - 8 * 36e5, end = Date.UTC(2100, 0, 1);
  for (let t = start; t < end; t += D) { check(t - 1); check(t); }
  for (let t = start; t < end; t += 7 * 36e5) check(t);
  const extra = [[S.klDate(Date.UTC(2026, 11, 17, 16)), kl(Date.UTC(2026, 11, 17, 16))], [S.klDate("2026-12-17T15:59:59.999Z"), kl("2026-12-17T15:59:59.999Z")],
    [(() => { try { return S.klDate("not a day"); } catch (e) { return "threw " + e.name; } })(), new Date("not a day").toLocaleDateString("en-CA", { timeZone: "Asia/Kuala_Lumpur" })]];
  ok(n > 230000 && bad.length === 0, "L2: klDate is the Kuala Lumpur day on each side of every midnight from 1982 to 2100 and every seven hours between: " + J({ n, bad }));
  ok(extra.every(([a, b]) => a === b) && extra[2][0] === "Invalid Date", "L2: and for a number, a text instant and an instant that is no date: " + J(extra));

  /* L3 */
  const left = readdirSync(join(REPO, "engine")).filter((f) => /\.m?js$/.test(f))
    .flatMap((f) => readFileSync(join(REPO, "engine", f), "utf8").split("\n").map((l, i) => [f + ":" + (i + 1), l]))
    .filter(([, l]) => /\.(localeCompare|toLocaleDateString|toLocaleString|toLocaleTimeString)\(/.test(l.replace(/\/\*.*?\*\//g, "")) && !/^\s*(\/\*|\*)/.test(l));
  ok(left.length === 0, "L3: no localeCompare or toLocale call is left under engine/: " + J(left.map(([w]) => w)));
}
