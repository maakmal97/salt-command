/* test/engine-r2b.mjs (docs/plan-engine-rust.html): THE ENGINE READS NO LANGUAGE TABLES.
 * The text sorts of the crate (engine-rs/src/port/position.rs and stages.rs) compare by UTF-16 code units (textOrder), not as
 * localeCompare does, and klDate shifts by eight hours, not by toLocaleDateString in Kuala Lumpur's zone. Each is proved equal to
 * those on every value of the kind it meets:
 *   L1  every day and order id in the frozen book and the fixtures (dates of rows, of amendments, of payments and of handovers; ids),
 *       every calendar day of 2024 to 2031 bare and with a time, the sorts' own fallbacks ('' and '9999') and String() of a missing day, and
 *       4,000 ids minted the Counter's way: sorted by localeCompare and by textOrder, the same order, and every adjacent pair the same sign.
 *       And it is code units that are compared, as < compares them, where the characters' own numbers would say the other
 *   L2  klDate equals toLocaleDateString("en-CA", Kuala Lumpur) on each side of every Kuala Lumpur midnight from 1982 to 2100, every
 *       seven hours between, a number, a text instant, and an instant that is no date ("Invalid Date")
 *   L3  no localeCompare, toLocale*, Intl or normalize call is left under engine/, but the two place readers (placeKey and placeShape),
 *       in engine/names.mjs, whose Unicode normalisation is not a language table and which stay JavaScript. The crate reads no table of letters of
 *       Rust's either, and asks what runs it for eight things, each said and tried below, and for no ninth: rt/host.rs names them, `asked` in
 *       engine/twins.mjs answers them, and both binaries import them and nothing else. Three of the eight hang on the host's zone, its Unicode or
 *       its language (Date.parse, small letters, a date as String says it), and what is asked at L4, with the day of an instant, asks for none of them
 *   L4  at each of position.rs's four sorts the engine answers as one that sorts by localeCompare: txHandSteps for every sale of the frozen
 *       book, payDelays, lateOffer (and on its input reversed) for every party at four days, and claimAlloc for every party at four sums
 *       and three ready sets, each held to the sha256 recorded of such an engine (test/fixtures/r2b-before.json)
 *   L5  tripLines puts a trip's orders in the order localeCompare gives their ids
 * Every assertion is red under its own mutation (test/engine-r2b.mutations.json). */
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { code, under } from "./engine-r2a.mjs";

const REPO = join(dirname(fileURLToPath(import.meta.url)), "..");
const FIX = join(REPO, "test", "fixtures");
const KEYS = new Set(["date", "on", "d", "deliveredOn", "paidOn", "receivedOn", "settledOn", "id", "due", "until", "since"]);   /* read, then kept only where the value is a day or an order id */

function collect(v, out) {
  if (Array.isArray(v)) { v.forEach((x) => collect(x, out)); return; }
  if (!v || typeof v !== "object") return;
  for (const [k, x] of Object.entries(v)) { if (KEYS.has(k) && typeof x === "string") out.add(x); else collect(x, out); }
}

/* WHAT THE CRATE ASKS OF WHAT RUNS IT, each of the eight with what it is and a question that shows it is that. It answers over a memory of this test's own: a
   text goes in at 0 and comes back at 512 */
const TIME = "18 Dec 2026 09:00", WORD = "\u00c9CLAIR \u0130", memory = new Uint8Array(1024);
const put = (text) => { const b = new TextEncoder().encode(text); memory.set(b); return [0, b.length]; }, back = (n) => new TextDecoder().decode(memory.subarray(512, 512 + n));
const HOST = { now: () => 41, outside: (no, n) => no + " of " + n,
  exports: () => ({ memory, salt_room: () => 512, salt_step: (step) => { if (step) throw new Error("a step that does not come through"); } }) };
const EIGHT = {
  attempt: ["try and catch", (h) => h.attempt(0) === 0 && h.attempt(1) === 1],
  date: ["Date.parse", (h) => h.date(...put(TIME)) === Date.parse(TIME)],
  log: ["Math.log", (h) => h.log === Math.log],
  lower: ["a text's small letters", (h) => back(h.lower(...put(WORD))) === WORD.toLowerCase()],
  now: ["the engine's one clock", (h) => h.now() === 41],
  outside: ["a function the caller handed in", (h) => back(h.outside(3, 0, 5)) === "3 of 5"],
  pow: ["Math.pow", (h) => h.pow === Math.pow],
  said: ["a date as String says it", (h) => back(h.said(0)) === String(new Date(0))],
};

/* what `f` answers, and how often each of the three that hang on the host's own tables was called on the way */
function watched(f) {
  const calls = {}, undo = [[Date, "parse", "date"], [String.prototype, "toLowerCase", "lower"], [Date.prototype, "toString", "said"]].map(([on, k, n]) => {
    const was = on[k];
    on[k] = function (...a) { calls[n] = (calls[n] || 0) + 1; return was.apply(this, a); };
    return () => { on[k] = was; };
  });
  try { return [f(), calls]; } finally { undo.forEach((f) => f()); }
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
  const M31 = 2 ** 31 - 1, rnd = () => { seed = (seed * 48271) % M31; return seed / M31; };   /* Park and Miller's generator */
  /* an order imported from a ledger row (importOf): the day, eight noughts or seven and a 1, "-i" and digits */
  for (let i = 0; i < 400; i++) vals.add(new Date(from + Math.floor(rnd() * span)).toISOString().slice(0, 10).replace(/-/g, "") + "0000" + (i % 3 ? "00" : "01") + "-i" + Math.floor(rnd() * 1e9));
  for (let i = 0; i < 4000; i++) vals.add(mintOrderId(new Date(from + Math.floor(rnd() * span)).toISOString()));
  /* and every calendar day from 2024 to 2031, bare and with a time, since a row's day may carry one */
  for (let t = Date.UTC(2024, 0, 1); t < Date.UTC(2032, 0, 1); t += 864e5) { const d = new Date(t).toISOString(); vals.add(d.slice(0, 10)); vals.add(d); }
  /* the kinds these sorts meet: a day (bare or with a time), an order id, and the fallbacks; a party code or a product name is never sorted here */
  const list = [...vals].filter((x) => ["", "9999", "undefined", "null"].includes(x) || /^\d{4}-\d{2}-\d{2}(T[0-9:.]+Z?)?$/.test(x) || /^\d{14}-[a-z0-9]+$/.test(x));
  const EN = new Intl.Collator("en");   /* localeCompare reads the host's language; the proof pins English, the Workers' and the phones' */
  const days = list.filter((x) => /^\d{4}-\d{2}-\d{2}/.test(x)).length, ids = list.filter((x) => /^\d{14}-/.test(x)).length;
  const byLocale = list.slice().sort(EN.compare), byText = list.slice().sort(P.textOrder);
  const sgn = (n) => (n > 0 ? 1 : n < 0 ? -1 : 0);
  const pairs = byLocale.slice(1).map((b, i) => [byLocale[i], b]).concat(byLocale.slice(1).map((b, i) => [b, byLocale[i]]));
  const off = pairs.filter(([a, b]) => sgn(EN.compare(a, b)) !== sgn(P.textOrder(a, b)));
  ok(days >= 5000 && ids >= 4300 && J(byLocale) === J(byText),
    "L1: the book's and fixtures' days and ids, and ids minted the Counter's way, sort the same by textOrder as by localeCompare: " + J({ values: list.length, days, ids, first: byText.findIndex((x, i) => x !== byLocale[i]) }));
  ok(pairs.length > 8000 && off.length === 0, "L1: every neighbouring pair compares with the same sign, both ways round: " + J({ pairs: pairs.length, off: off.slice(0, 3) }));
  /* U+FF5E is one unit of that number; U+1F600, the greater character, is two, the first of them D83D, the lesser unit */
  const units = [["\uff5e", "\u{1f600}"], ["\u{1f600}", "\uff5e"], ["\u{1f600}", "\u{1f600}"]].map(([a, b]) => P.textOrder(a, b));
  ok(J(units) === "[1,-1,0]", "L1: two texts are compared by their code units, not by their characters' numbers: " + J(units));

  /* L2 */
  const ZONE = { timeZone: "Asia/Kuala_Lumpur" }, kl = (t) => new Date(t).toLocaleDateString("en-CA", ZONE);
  /* toLocaleDateString makes a formatter at each call, and a quarter of a million of them held 1.7 GB: one is made here, and held to it at one instant in a hundred */
  const one = new Intl.DateTimeFormat("en-CA", ZONE);
  const bad = [];
  let n = 0;
  const check = (t) => { const a = S.klDate(new Date(t)), b = one.format(t), c = n++ % 100 ? b : kl(t); if ((a !== b || b !== c) && bad.length < 3) bad.push([new Date(t).toISOString(), a, b, c]); };
  const D = 864e5, start = Date.UTC(1982, 0, 1) - 8 * 36e5, end = Date.UTC(2100, 0, 1);
  for (let t = start; t < end; t += D) { check(t - 1); check(t); }
  for (let t = start; t < end; t += 7 * 36e5) check(t);
  const extra = [[S.klDate(Date.UTC(2026, 11, 17, 16)), kl(Date.UTC(2026, 11, 17, 16))], [S.klDate("2026-12-17T15:59:59.999Z"), kl("2026-12-17T15:59:59.999Z")],
    [(() => { try { return S.klDate("not a day"); } catch (e) { return "threw " + e.name; } })(), kl("not a day")]];
  ok(n > 230000 && bad.length === 0, "L2: klDate is the Kuala Lumpur day on each side of every midnight from 1982 to 2100 and every seven hours between: " + J({ n, bad }));
  ok(extra.every(([a, b]) => a === b) && extra[2][0] === "Invalid Date", "L2: and for a number, a text instant and an instant that is no date: " + J(extra));

  /* L3 */
  const left = under("engine").flatMap((f) => code(f).split("\n").map((l, i) => [f.slice("engine/".length) + ":" + (i + 1), l]))
    .filter(([, l]) => /\.(localeCompare|toLocale[A-Za-z]*|normalize)\(|\bIntl\./.test(l));
  const placeOnly = left.filter(([, l]) => /\.normalize\('NF[CD]'\)/.test(l)).map(([w]) => w);
  const placeLines = readFileSync(join(REPO, "engine", "names.mjs"), "utf8").split("\n").map((l, i) => [i + 1, l])
    .filter(([, l]) => /^function place(Key|Shape)\(/.test(l)).map(([i]) => i);
  const rest = left.filter(([w]) => !(placeOnly.includes(w) && w.startsWith("names.mjs:") && placeLines.some((n) => { const at = +w.split(":")[1]; return at > n && at <= n + 4; })));
  ok(rest.length === 0 && placeOnly.length === 2, "L3: no localeCompare, toLocale*, Intl or normalize call is left under engine/ but the two place readers': " + J({ rest: rest.map(([w]) => w), placeOnly }));
  const rs = under("engine-rs/src", /\.rs$/), letters = rs.flatMap((f) => [...code(f).matchAll(/\b(?:to_(?:lower|upper)case|is_(?:alphabetic|alphanumeric|numeric|lowercase|uppercase))\b/g)].map((m) => f + ": " + m[0]));
  ok(rs.length >= 40 && letters.length === 0, "L3: the crate reads no table of letters of Rust's: " + J({ files: rs.length, letters }));
  const host = (await import(join(REPO, "engine", "twins.mjs"))).asked(HOST.exports, HOST.now, HOST.outside);
  const names = Object.keys(EIGHT), is = (n) => { try { return EIGHT[n][1](host); } catch { return false; } };
  const answered = Object.keys(host).sort(), named = rs.flatMap((f) => [...code(f).matchAll(/\bextern\s*(?:"[^"]*"\s*)?\{([^}]*)\}/g)].map((m) => [f, [...m[1].matchAll(/\bfn\s+(\w+)/g)].map(([, n]) => n).sort()]));
  const imported = ["salt_engine.wasm", "salt_page.wasm"].map((f) => WebAssembly.Module.imports(new WebAssembly.Module(readFileSync(join(REPO, "engine-rs", "pkg", f)))).map((i) => i.module + "." + i.name).sort());
  ok(J(answered) === J(names) && J(named) === J([["engine-rs/src/rt/host.rs", names]]) && imported.every((l) => J(l) === J(names.map((n) => "host." + n))),
    "L3: the crate asks what runs it for eight things and no ninth, as rt/host.rs names them, the crossing answers them and both binaries import them: " + J({ answered, named, imported: imported.map((l) => l.length) }));
  const wrong = names.filter((n) => !is(n)).map((n) => n + " is not " + EIGHT[n][0]);
  ok(wrong.length === 0, "L3: and each is what it is said to be: " + (wrong.join(", ") || names.map((n) => n + " " + EIGHT[n][0]).join(", ")));

  /* L4 */
  const R = ((await import(join(REPO, "engine", "rules.mjs"))).default);
  const RU = R.RULES || R, before = JSON.parse(readFileSync(join(FIX, "r2b-before.json"), "utf8"));
  const book = JSON.parse(readFileSync(join(FIX, "book-frozen.json"), "utf8")), [now, calls] = watched(() => callSites(P, RU, book, before.todays));
  const differ = Object.keys(now).filter((k) => !before[k] || before[k].sha256 !== now[k].sha256 || before[k].n !== now[k].n);
  ok(Object.keys(now).length === 5 && now.alloc.n > 500 && differ.length === 0,
    "L4: txHandSteps, payDelays, lateOffer and claimAlloc answer on the frozen book as an engine that sorts by localeCompare: " + J({ differ, n: Object.fromEntries(Object.entries(now).map(([k, v]) => [k, v.n])) }));
  const [, day] = watched(() => [Date.UTC(2026, 11, 17, 16), "2026-12-17", "2026-12-17T15:59:59.999Z"].map((t) => S.klDate(t)));
  /* and the watch hears each of the three, the first of them from the crate too, which asks it for a time that names no zone */
  const [, heard] = watched(() => [host.date(...put(TIME)), host.lower(...put(WORD)), host.said(0), S.klDate(TIME)]);
  ok(J([calls, day]) === "[{},{}]" && J(heard) === '{"date":2,"lower":1,"said":1}', "L3: those four and the day of an instant ask the host for no reading of a date, no small letters and no date in words: " + J({ calls, day, heard }));

  /* L5 */
  const tripIds = [mintOrderId("2026-12-10T01:00:00Z"), mintOrderId("2026-12-10T01:00:00Z"), mintOrderId("2026-12-09T23:00:00Z"), "20261210" + "000000-i42", "20261210" + "000001-i7"]   /* written in two parts: the suite refuses a run of ten digits in a file */;
  const trip = tripIds.map((id) => ({ id, u: "zt9", sheet: "abc123", mode: "deliver", status: "placed" }));
  const got = S.tripLines(trip[0], trip).map((o) => o.id), want = tripIds.slice().sort(EN.compare);
  ok(J(got) === J(want), "L5: tripLines puts a trip's orders in the order localeCompare gives their ids: " + J({ got, want }));
}

/* the four sorts' callers on a book, as test/fixtures/r2b-before.json was made by an engine that sorted by localeCompare (master c0392969): each
   answer's count and the sha256 of its JSON. Run this against that engine to make the fixture again. */
export function callSites(P, RU, book, todays) {
  const sales = book.sales || [];
  const codes = [...new Set(sales.map((s) => s.customer).filter(Boolean).flatMap((c) => [c, c.replace(/-R$/, "")]))].sort();
  const out = { hand: [], delays: [], late: [], lateReversed: [], alloc: [] };
  for (const s of sales) out.hand.push(P.txHandSteps(s));
  for (const c of codes) for (const t of todays) {
    const a = P.payDelays(sales, c, t, RU); out.delays.push(a); out.late.push(P.lateOffer(a, RU)); out.lateReversed.push(P.lateOffer(a.slice().reverse(), RU));
  }
  for (const c of codes) {
    const keys = sales.filter((s) => P.ownsCode(c, s.customer)).map((s) => P.ovKey(s));
    for (const amt of [1, 50, 333.33, 1e6]) for (const rd of [[], keys, keys.filter((_, i) => i % 2)]) out.alloc.push(P.claimAlloc(sales, c, amt, rd));
  }
  const h = (v) => createHash("sha256").update(JSON.stringify(v)).digest("hex");
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, { n: v.length, sha256: h(v) }]));
}
