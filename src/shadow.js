/* src/shadow.js: ONE OBJECT M5 (docs/plan-one-object.html), THE SHADOW: THE NIGHTLY COPY AND THE PARITY READ.
 *
 * While ORDER_HOME is "shadow" the Counter's own object still holds and serves every order; each night, at the order export's tick of
 * SHADOW_HOUR_UTC (19:20 UTC, 03:20 in Kuala Lumpur), the Desk rehearses the move: it takes the Counter's dump over STMT_SITE as the hourly
 * export does (POST /desk/orders/dump, the desk key), checks it as the export does (orderDumpFault), restores the order tables into the Book in
 * one transaction (/orders/restore, M3) and reads the Book's hash of each table against the dump's (/orders/hash). Then the parity read: the
 * Counter's object and the Book's copy each answer the same fixed list of reads (stmt/orderbook.js parityReads, read inside each object in one
 * pass), as a digest per answer, and the two lists are compared answer for answer. Each answer comes with the hash of the tables it was read
 * from, so a Counter that moved after its dump (a customer at three in the morning) is told apart from a copy that answers differently: the
 * night is copied again, up to SHADOW_TRIES times. A table or a read that differs is not tried again: it is the night's word.
 *
 * One record a night in KV (SHADOW_NIGHTS, the newest SHADOW_KEEP): its Kuala Lumpur date, whether it was equal, the count of tables, rows,
 * accounts and reads, and on a difference the name of the table or of the read and its place in the list; never a row, a name or an account.
 * The 09:00 digest says one line from it (shadowLine), and rings when a night was not equal or did not run. Seven equal nights in a row
 * (shadowRun) are the flip's gates G1 and G2 (M6 reads them). Nothing here writes to the Counter, and nothing a customer or the Desk reads
 * comes from the Book while ORDER_HOME is "shadow": the copy there is replaced each night. */
import { orderDumpFault, orderTableHashes, ORDEREXPORT_CAP, readCapped } from "./backup.js";
import { BOOK_NAME } from "./book.js";
import { deskHeaders } from "../stmt/wire.js";

export const SHADOW_HOUR_UTC = 19;
export const SHADOW_NIGHTS = "orders:shadow";
export const SHADOW_KEEP = 14;
export const SHADOW_TRIES = 3;
export const SHADOW_GATE = 7;
const HEX64 = /^[0-9a-f]{64}$/;
const OP = /^[a-z]{1,16}$/;   /* a read's name, which a difference names: a word, never anything an answer could carry */
const said = (e) => String((e && e.message) || e).replace(/\s+/g, " ").slice(0, 200);
const klDay = (t) => new Date(new Date(t).getTime() + 8 * 3600000).toISOString().slice(0, 10);
const dayBefore = (ymd) => new Date(Date.parse(ymd + "T00:00:00Z") - 86400000).toISOString().slice(0, 10);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayWords = (ymd) => ymd.slice(8, 10) + " " + MONTHS[+ymd.slice(5, 7) - 1] + " " + ymd.slice(0, 4);
const commas = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

/* the tick the night runs on: the order export's own (minute 20), at this hour of the day in UTC */
export const shadowHour = (now) => new Date(now).getUTCHours() === SHADOW_HOUR_UTC;

/* the Counter's answer to one of its two keyed reads, as text, counted as it is read */
async function askCounter(env, what) {
  let r;
  try { r = await env.STMT_SITE.fetch("https://stmt/desk/orders/" + what, { method: "POST", headers: deskHeaders(env) }); }
  catch (e) { throw new Error("the Counter did not answer its " + what); }
  if (r.status !== 200) { try { if (r.body) await r.body.cancel(); } catch (e) { /* nothing to read */ } throw new Error("the Counter answered its " + what + " with http " + r.status); }
  return new TextDecoder().decode(await readCapped(r, ORDEREXPORT_CAP));
}
/* a parity read as the order book answers one (stmt/orderbook.js parityAnswer), or a throw naming whose it was */
function parityOf(p, whose) {
  const fine = p && p.ok === true && p.v === 1 && p.kind === "orderbook-parity" && Number.isInteger(p.accounts) && p.accounts >= 0
    && p.tables && typeof p.tables === "object" && !Array.isArray(p.tables)
    && Object.values(p.tables).every((t) => t && Number.isInteger(t.rows) && HEX64.test(t.h))
    && Array.isArray(p.reads) && p.reads.every((r) => r && typeof r.op === "string" && OP.test(r.op) && Number.isInteger(r.n) && HEX64.test(r.h));
  if (!fine) throw new Error(whose + " parity read did not answer" + (p && p.error ? ": " + said(p.error) : ""));
  return p;
}

/* ONE TRY: the dump, the restore, the hashes, the parity read. Answers {equal} with the night's counts, {moved} where the Counter's read was not
   of the rows copied, or {equal: false, differs}; throws on a road that did not answer. */
async function copyOnce(env, clock) {
  const text = await askCounter(env, "dump");
  let dump;
  try { dump = JSON.parse(text); } catch (e) { throw new Error("the Counter's dump was not JSON"); }
  const fault = orderDumpFault(dump, new Date(clock()));
  if (fault) throw new Error(fault);
  const hashes = await orderTableHashes(dump.tables), names = Object.keys(hashes).sort();
  const counts = { tables: names.length, rows: dump.tables.reduce((n, t) => n + t.rows.length, 0) };
  dump = null;
  const book = env.BOOK.get(env.BOOK.idFromName(BOOK_NAME));
  /* a Book that throws is said in fixed words: what the object threw stays out of the night's record */
  const ask = async (what, req) => { try { return await book.fetch(req); } catch (e) { throw new Error("the Book did not answer its " + what); } };
  const rr = await ask("restore", new Request("https://book/orders/restore", { method: "POST", headers: { "content-type": "application/json" }, body: text }));
  const rb = await rr.json().catch(() => null);
  if (rr.status !== 200 || !rb || rb.ok !== true) throw new Error("the Book refused the restore: " + said((rb && rb.error) || "http " + rr.status));
  const hb = await (await ask("hash", new Request("https://book/orders/hash"))).json().catch(() => null);
  if (!hb || hb.ok !== true || !hb.hashes || typeof hb.hashes !== "object") throw new Error("the Book's hash did not answer");
  const off = names.find((n) => hb.hashes[n] !== hashes[n]) || Object.keys(hb.hashes).sort().find((n) => !Object.hasOwn(hashes, n));
  if (off) return Object.assign({ ok: true, equal: false, differs: "the table " + off + (await howDiffers(book, text, off)) }, counts);
  let sp;
  try { sp = JSON.parse(await askCounter(env, "parity")); } catch (e) { if (e instanceof SyntaxError) throw new Error("the Counter's parity read was not JSON"); throw e; }
  const site = parityOf(sp, "the Counter's");
  const copy = parityOf(await (await ask("parity read", new Request("https://book/orders/parity"))).json().catch(() => null), "the Book's");
  const moved = names.find((n) => !site.tables[n] || site.tables[n].h !== hashes[n]) || Object.keys(site.tables).find((n) => !Object.hasOwn(hashes, n));
  if (moved) return Object.assign({ ok: true, equal: false, moved: true }, counts);
  const held = names.find((n) => !copy.tables[n] || copy.tables[n].h !== hashes[n]) || Object.keys(copy.tables).find((n) => !Object.hasOwn(hashes, n));
  if (held) return Object.assign({ ok: true, equal: false, differs: "the table " + held + " as the Book's read found it" }, counts);
  const reads = site.reads.length;
  Object.assign(counts, { accounts: site.accounts, reads });
  if (copy.accounts !== site.accounts || copy.reads.length !== reads)
    return Object.assign({ ok: true, equal: false, differs: "the list of reads (" + copy.reads.length + " in the Book, " + reads + " at the Counter)" }, counts);
  const i = site.reads.findIndex((r, k) => r.op !== copy.reads[k].op || r.n !== copy.reads[k].n || r.h !== copy.reads[k].h);
  if (i >= 0) return Object.assign({ ok: true, equal: false, differs: "the read " + site.reads[i].op + " (" + (i + 1) + " of " + reads + ")" }, counts);
  return Object.assign({ ok: true, equal: true }, counts);
}

/* WHERE A TABLE'S HASH DIFFERS, whether in its CREATE statement or its rows (its columns are the restore's to refuse): the dump's table against the Book's own dump of it, read
   only on such a night, compared here and never kept; "" where the Book's dump cannot be read. The CREATE statement is in the hash, and the Book
   makes its tables by its own statements, so a Counter whose table was made by other words would differ every night with every row equal. */
async function howDiffers(book, text, name) {
  try {
    const mine = (JSON.parse(text).tables || []).find((t) => t && t.name === name);
    const r = await book.fetch(new Request("https://book/orders/dump", { method: "POST" }));
    const theirs = (((await r.json()) || {}).tables || []).find((t) => t && t.name === name);
    if (!mine || !theirs) return "";
    const parts = [];
    if (mine.sql !== theirs.sql) parts.push("its CREATE statement");
    if (JSON.stringify(mine.rows) !== JSON.stringify(theirs.rows)) parts.push("its rows");
    return parts.length ? ", in " + parts.join(" and ") : "";
  } catch (e) { return ""; }
}

/* THE NIGHT: skipped, writing nothing, unless ORDER_HOME is "shadow"; else up to SHADOW_TRIES tries, the next only after a Counter that moved or
   a road that failed; the night's record kept, and answered. */
export async function runShadow(env, now = new Date(), clock = Date.now) {
  const home = env && Object.hasOwn(env, "ORDER_HOME") ? env.ORDER_HOME : null;
  if (home !== "shadow") return { ok: false, skipped: true, why: "ORDER_HOME is " + JSON.stringify(home) };
  const t0 = clock(), rec = { night: klDay(now), at: new Date(now).toISOString() };
  let out = null, tries = 0;
  const before = [];
  if (!env.STMT_SITE || !env.STMT_DESK_KEY) out = { ok: false, equal: false, error: "no road to the Counter" };
  else if (!env.BOOK) out = { ok: false, equal: false, error: "no Book bound" };
  else for (;;) {
    tries++;
    try { out = await copyOnce(env, clock); } catch (e) { out = { ok: false, equal: false, error: said(e) }; }
    if (!(out.moved || out.error) || tries >= SHADOW_TRIES) break;
    before.push(out.moved ? "moved" : "failed: " + out.error);
  }
  Object.assign(rec, out, { tries, ms: clock() - t0 });
  if (before.length) rec.before = before;
  await keepNight(env, rec);
  return rec;
}
/* the record kept: the newest first, one a night (a second run of a night replaces its first), SHADOW_KEEP of them */
async function keepNight(env, rec) {
  if (!env.SALT_QUEUE) return;
  try {
    let nights = await env.SALT_QUEUE.get(SHADOW_NIGHTS, "json").catch(() => null);
    nights = (Array.isArray(nights) ? nights : []).filter((x) => x && x.night !== rec.night);
    await env.SALT_QUEUE.put(SHADOW_NIGHTS, JSON.stringify([rec].concat(nights).slice(0, SHADOW_KEEP)));
  } catch (e) { /* the night's log line still says it */ }
}

/* THE RUN: equal nights in a row, counted back from the newest, each the night before the one after it */
export function shadowRun(nights) {
  let n = 0, want = null;
  for (const x of Array.isArray(nights) ? nights : []) {
    if (!x || x.equal !== true || (want && x.night !== want)) break;
    n++;
    want = dayBefore(x.night);
  }
  return n;
}
/* THE DIGEST'S LINE at 09:00: null outside the shadow; else one sentence on last night, and `ring` where it was not equal or did not run */
export async function shadowLine(env, now = new Date()) {
  if (!env || env.ORDER_HOME !== "shadow") return null;
  if (!env.SALT_QUEUE) return { line: "the shadow copy has nowhere to keep its nights", ring: true };
  let nights = null;
  try { nights = await env.SALT_QUEUE.get(SHADOW_NIGHTS, "json"); } catch (e) { nights = null; }
  nights = Array.isArray(nights) ? nights : [];
  const last = nights[0], today = klDay(now);
  if (!last || last.night !== today) return { line: "the shadow copy did not run last night" + (last && last.night ? "; the last was the night to " + dayWords(last.night) : ""), ring: true };
  if (last.equal === true) {
    const run = shadowRun(nights);
    return { line: "the shadow copy of last night: " + last.tables + " tables, " + commas(last.rows) + " rows and " + commas(last.reads) + " reads, all equal"
      + (run >= SHADOW_GATE ? "; " + run + " equal nights in a row, the flip's first two gates hold" : "; equal night " + run + " of " + SHADOW_GATE), ring: false };
  }
  if (last.error) return { line: "the shadow copy failed last night: " + last.error, ring: true };
  if (last.moved) return { line: "the shadow copy could not hold still last night: the Counter moved on each of " + last.tries + " tries", ring: true };
  return { line: "the shadow copy of last night differs at " + last.differs + "; the run of equal nights starts again", ring: true };
}
