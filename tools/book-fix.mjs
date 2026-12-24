#!/usr/bin/env node
/* tools/book-fix.mjs: CORRECT ROWS ON THE LIVE BOOK FROM A REVIEWED LIST, FROM THE CHAIN.
 *
 * His corrections are keyed on Salt Admin, one row at a time, behind his own login. A session in the cloud has no road to it. So a list of corrections he has confirmed is committed as ledger/fixes/<name>.json, reviewed as any change is,
 * and a dispatch of cloud-commit.yml with `fix_book: <name>` applies it, by the road `open_book` opened (tools/book-open.mjs says why each step):
 *   1  the day's export (book-export.mjs --day): the Book compacted and written as ledger/book.json
 *   2  book-open.mjs --check-base: the Book's base is that export, nothing booked in between, else refuse and dispatch again
 *   3  book-fix.mjs --apply <name>: the list applied to the export, then booksync --sync; `held` when every line of it is on the Book already
 *   4  ledger.mjs, build, gate, book-load.mjs --import, one commit
 *
 * WHAT A LIST MAY DO, and nothing else:
 *   rows   a sale or a lot by its rid: the figures it is expected to hold (`was`) and what they become (`fields`), the two naming the same keys,
 *          money and dates alone (MAY). It is booked by the engine's own Correction (src/book.js bookEntry, the one the tap runs), so the row keeps
 *          its trail and what each figure was, and every refusal of the engine's stands. `steps` re-dates steps of the row's trail, each by its
 *          place and the day it holds, since the engine reads the trail before the row's own days (position.mjs txDates and txHandSteps,
 *          snapshot.mjs landingsOf): with the days alone moved, a sale paid as it was handed over would read as paid the day after. A lot booked
 *          whole has no trail until its Correction opens one, "as booked" on its old day, so that step is place 0. No step's money or units move.
 *          Undo refuses a Correction that names a day (position.mjs UNDO_FIELDS), so the way back is a second list with the two sides swapped.
 *   loans  a loan by its rid: the day of a repayment already on it, named by its place, its units and the day it holds. The units never move. A
 *          settled loan's settled day follows its last repayment. The engine has no Correction for a loan, so the loan's note says what moved.
 *   roads  a purchase by its rid and the road it came by, for a row booked before the engine stamped one. A row that says another road already is
 *          refused, and so is a list that would leave any purchase saying none: the history is named once, whole, in a list of its own, since it names every purchase and strays() reads no row a list names.
 * The rows are then put in date order, as every booking and fold leaves them. A row that holds neither what the list expects nor what it asks is refused, and so is the whole list: nothing is written in part. Afterwards the
 * rows the list names must be the only thing that moved (a reward unit raised, a stock figure rolled, a second row touched: refused).
 * The log says the ids and the field names, never a figure or a party: it is public. */
import { readFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { writeBookFile } from "./booksync.mjs";
import { differs } from "./book-open.mjs";
import { bookEntry, lawCtx } from "../src/book.js";
import { sortBook } from "../engine/sort.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BOOK = process.env.SALT_BOOK || resolve(REPO, "ledger", "book.json");
const LEDGER = resolve(REPO, "ledger", "ledger.json");
const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
export const MAY = ["total", "cash", "date", "agreedOn", "paidOn", "deliveredOn", "receivedOn"];
const MONEY = ["total", "cash"];
const CAME = ["admin", "desk", "hand"];   /* a purchase's roads (engine/position.mjs roadOf) */

const copy = (v) => JSON.parse(JSON.stringify(v));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const realDay = (d) => { if (!DAY.test(String(d))) return false; const t = new Date(d + "T00:00:00Z"); return !isNaN(t) && t.toISOString().slice(0, 10) === d; };
const keysOf = (o) => Object.keys(o || {}).sort().join();

/** the committed list by its name; throws on a name that is not a plain one or a list git does not carry */
export function read(name, root = REPO) {
  if (!NAME.test(String(name || "")) || String(name).length > 60) throw new Error("a list's name is lower-case words joined by hyphens");
  const file = resolve(root, "ledger", "fixes", name + ".json");
  if (!existsSync(file)) throw new Error("git carries no ledger/fixes/" + name + ".json");
  return JSON.parse(readFileSync(file, "utf8"));
}

/** what is wrong with a list as it is written, before any book is read; "" when nothing */
export function fault(list) {
  if (!list || typeof list !== "object" || keysOf(list).split(",").some((k) => !["loans", "roads", "rows", "why"].includes(k))) return "a list holds why, rows, loans and roads, nothing else";
  if (typeof list.why !== "string" || !list.why.trim()) return "a list says why";
  const rows = list.rows || [], loans = list.loans || [], roads = list.roads || [];
  if (![rows, loans, roads].every(Array.isArray) || !(rows.length + loans.length + roads.length)) return "a list names at least one row or loan";
  if (list.roads !== undefined && rows.length + loans.length) return "a list of roads stands alone";
  const rids = rows.concat(loans, roads).map((r) => r && r.rid);
  if (rids.some((r) => typeof r !== "string" || !r) || new Set(rids).size !== rids.length) return "every line names its own rid, once";
  for (const r of rows) {
    if (!["collection,fields,rid,was", "collection,fields,rid,steps,was"].includes(keysOf(r))) return r.rid + " holds collection, rid, was, fields and steps, nothing else";
    if (!["sales", "purchases"].includes(r.collection)) return r.rid + " is a sale or a purchase";
    const ks = Object.keys(r.fields);
    if (!ks.length || keysOf(r.fields) !== keysOf(r.was)) return r.rid + " says what each field was";
    if (ks.some((k) => !MAY.includes(k))) return r.rid + " corrects money and dates alone";
    for (const k of ks) for (const v of [r.fields[k], r.was[k]])
      if (MONEY.includes(k) ? !(typeof v === "number" && Number.isFinite(v) && v >= 0) : !realDay(v)) return r.rid + "'s " + k + " is not a figure or a real day";
    if (ks.every((k) => same(r.fields[k], r.was[k]))) return r.rid + " changes nothing";
    if (r.steps !== undefined) {
      if (!Array.isArray(r.steps) || !r.steps.length || new Set(r.steps.map((x) => x && x.at)).size !== r.steps.length) return r.rid + " names each step once";
      for (const x of r.steps) if (keysOf(x) !== "at,date,was" || !Number.isInteger(x.at) || x.at < 0 || !realDay(x.was) || !realDay(x.date) || x.was === x.date)
        return r.rid + "'s step names its place, the day it holds and another real day";
    }
  }
  for (const l of loans) {
    if (keysOf(l) !== "repaid,rid" || !Array.isArray(l.repaid) || !l.repaid.length) return l.rid + " holds rid and repaid, nothing else";
    if (new Set(l.repaid.map((x) => x && x.at)).size !== l.repaid.length) return l.rid + " names a repayment twice";
    for (const x of l.repaid) if (keysOf(x) !== "at,date,kg,was" || !Number.isInteger(x.at) || x.at < 0 || !(x.kg > 0) || !realDay(x.was) || !realDay(x.date) || x.was === x.date)
      return l.rid + "'s repayment names its place, its units, the day it holds and another real day";
  }
  for (const x of roads) if (keysOf(x) !== "rid,road" || !CAME.includes(x.road)) return x.rid + " holds rid and road, " + CAME.join(", ") + " alone";
  return "";
}

const stands = (row, want) => Object.keys(want).every((k) => same(row[k], want[k]));

/** the days of a row's own steps moved as the list says; true when it wrote, false when they are there already */
function restep(row, steps) {
  const am = row.amend || [], at = (x) => am[x.at];
  if (steps.some((x) => !at(x))) throw new Error(row.rid + " does not hold the steps the list names");
  if (steps.every((x) => at(x).date === x.date)) return false;
  if (steps.some((x) => at(x).date !== x.was)) throw new Error(row.rid + "'s steps moved since the list was written");
  for (const x of steps) at(x).date = x.date;
  const last = am[am.length - 1], days = [...new Set(steps.map((x) => x.was + " to " + x.date))].join(", ");
  last.note = (last.note ? last.note + "; " : "") + "its steps moved from " + days;
  return true;
}

/** one loan's repayments re-dated on `book`; true when it wrote, false when the days are there already */
function redate(book, l, day) {
  const loan = (book.loans || []).find((x) => x && x.rid === l.rid);
  if (!loan) throw new Error("no loan " + l.rid + " is on the book");
  const held = loan.repaid || [], at = (x) => held[x.at];
  if (l.repaid.some((x) => !at(x) || at(x).kg !== x.kg)) throw new Error(l.rid + " does not hold the repayments the list names");
  if (l.repaid.every((x) => at(x).date === x.date)) return false;
  if (l.repaid.some((x) => at(x).date !== x.was)) throw new Error(l.rid + "'s repayments moved since the list was written");
  if (l.repaid.some((x) => loan.date && x.date < loan.date)) throw new Error(l.rid + " would be repaid before it was lent");
  loan.repaid = held.map((r, i) => { const x = l.repaid.find((y) => y.at === i); return x ? { ...r, date: x.date } : r; });
  const said = l.repaid.map((x) => x.kg + " unit repaid on " + x.was + " to " + x.date);
  if (loan.status === "settled") {
    const last = loan.repaid.map((r) => r.date).sort().pop();
    if (loan.settledOn !== last) { said.push("settled on " + loan.settledOn + " to " + last); loan.settledOn = last; }
  }
  loan.note = "Corrected on " + day + ": " + said.join("; ") + "." + (loan.note ? " " + loan.note : "");
  return true;
}

/** what moved between two books beside the rows of `wrote`: every other key of the book, and every other row, stands as it stood and in the order it stood */
export function strays(book, out, wrote) {
  const lists = ["sales", "purchases", "loans"], rest = (b) => ({ ...b, ...Object.fromEntries(lists.map((c) => [c, null])) });
  const moved = differs(rest(book), rest(out));
  for (const c of lists) {
    const a = book[c] || [], b = out[c] || [], named = (r) => !!r && wrote.includes(r.rid), rids = (l) => l.filter(named).map((r) => r.rid).sort();
    if (!same(a.filter((r) => !named(r)), b.filter((r) => !named(r))) || !same(rids(a), rids(b))) moved.push(c);
  }
  return moved;
}

/** the list applied to `book`, which is never touched: {book, wrote: [rid], held: [rid]}. `derived` is the extract's documents (the reward scheme
 *  and the pricing the engine's Correction reads), `day` the day the correction is made. Throws on the first line that cannot stand. */
export function apply(book, list, { derived = {}, day, name = "list" } = {}) {
  const bad = fault(list);
  if (bad) throw new Error("the list is not one this tool takes: " + bad);
  if (!realDay(day)) throw new Error("a correction is made on a real day");
  const out = copy(book), wrote = [], held = [], ctx = lawCtx(derived, day);
  for (const f of list.rows || []) {
    const hits = (out[f.collection] || []).filter((x) => x && x.rid === f.rid);
    if (hits.length !== 1) throw new Error(f.rid + " names " + hits.length + " rows of " + f.collection);
    if (stands(hits[0], f.fields)) { (f.steps && restep(hits[0], f.steps) ? wrote : held).push(f.rid); continue; }
    if (!stands(hits[0], f.was)) throw new Error(f.rid + " moved since the list was written: " + Object.keys(f.was).filter((k) => !same(hits[0][k], f.was[k])).join(", "));
    const r = bookEntry(out, { id: "fix:" + name + ":" + f.rid, status: "approved", collection: f.collection, amends: f.rid, amendKind: "Correction", row: {},
      entry: { at: day + "T00:00:00Z", payload: { direction: f.collection === "purchases" ? "BUY" : "SELL", date: day, fields: f.fields } } }, ctx);
    if (!r.ok) throw Object.assign(new Error(f.rid + "'s correction was refused by the engine"), { why: r.why });   /* its reason can hold figures: --dry says it, the public log does not */
    const now = out[f.collection].find((x) => x && x.rid === f.rid);
    if (!now || !stands(now, f.fields)) throw new Error(f.rid + " does not hold what the list asks after its correction");
    if (f.steps) restep(now, f.steps);
    wrote.push(f.rid);
  }
  for (const l of list.loans || []) (redate(out, l, day) ? wrote : held).push(l.rid);
  for (const x of list.roads || []) {
    const hits = (out.purchases || []).filter((r) => r && r.rid === x.rid);
    if (hits.length !== 1) throw new Error(x.rid + " names " + hits.length + " purchases");
    if (hits[0].road && hits[0].road !== x.road) throw new Error(x.rid + " says the road it came by already");
    (hits[0].road ? held : wrote).push(x.rid);
    hits[0].road = x.road;
  }
  const none = list.roads ? (out.purchases || []).filter((r) => r && !r.road).map((r) => r.rid) : [];
  if (none.length) throw new Error("the list leaves purchases with no road: " + none.join(", "));
  if (wrote.length) sortBook(out);
  const stray = strays(book, out, wrote);
  if (stray.length) throw new Error("the list would move more than the rows it names: " + stray.join(", "));
  return { book: out, wrote, held };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const a = process.argv.slice(2);
  try {
    if (a[0] !== "--apply" && a[0] !== "--dry" || !a[1]) { console.error("usage: node tools/book-fix.mjs --apply <name> | --dry <name>"); process.exit(2); }
    const list = read(a[1]), derived = JSON.parse(readFileSync(LEDGER, "utf8")).ledger || {};
    const day = new Date(Date.now() + 8 * 36e5).toISOString().slice(0, 10);   /* Kuala Lumpur's */
    const r = apply(JSON.parse(readFileSync(BOOK, "utf8")), list, { derived, day, name: a[1] });
    if (!r.wrote.length) { console.log("held: the Book already holds every line of " + a[1] + ", nothing written"); process.exit(0); }
    const said = r.wrote.join(", ") + (r.held.length ? "; already so: " + r.held.join(", ") : "");
    if (a[0] === "--dry") { console.log("would correct " + said); process.exit(0); }
    writeBookFile(r.book, BOOK);
    execFileSync(process.execPath, [resolve(REPO, "tools", "booksync.mjs"), "--sync"], { stdio: "inherit" });
    console.log("corrected " + said);
  } catch (e) { console.error("REFUSED: " + (e && e.message || e) + (a[0] === "--dry" && e && e.why ? ": " + e.why : "")); process.exit(1); }
}
