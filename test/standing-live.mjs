/* test/standing-live.mjs: THE STANDING TABLE'S BOOK IS THE LIVE BOOK'S (29 Dec 2026). Git's copy moves once a night, and the table read it all day with no time on it.
 *   L1  git's copy with the open entries replayed is the Book's own view, row for row, for a sale, a payment on it, a part paid sale, a count and a lost sale, each row under the rid the Book gave it
 *   L2  an entry already in git's copy is not booked twice, and an approval the Book has not booked is counted, never replayed
 *   L3  what cannot be done whole is refused with its reason, and nothing is handed back: D1 not read, the other source, no time from git, a closing later than git's copy, an entry that may be in it, one the law refuses
 *   L4  the head's words, and the exit
 *   L5  the tool's own steps put it on the page, and the shelf the table prints is the count's; a book the page refuses is git's again
 *   L6  each read under its own name, and what is open read in one statement, in booked order, with the last closing
 * Every assertion is red under its own mutation (test/standing-live.mutations.json). */
import { objectState } from "./orderbook-harness.mjs";
import { frozenBook } from "./frozen.mjs";
import { Book, unshape, canon } from "../src/book.js";

const J = JSON.stringify, T = (n) => "2031-01-0" + n, IDN = (n) => "2031-01-02T0" + n + ":00:00.000Z", V = "v1252";

export async function run({ ok, w }) {
  const T_ = await import("../tools/standing.mjs"), law = { ...await import("../src/book.js"), ...await import("../src/book-tap.js"), ...await import("../engine/sort.mjs") };
  const derived = { OPEN: { v: V, at: "2026-10-28T01:00:00.000Z", count: 0, byKey: {} }, TERMS: { creditDays: 7 }, REWARD: { stated: {} }, STOCK: { today: "2026-10-28", books: {} } }, pricing = { v: V, floors: { salt: { 1: 60 } }, sizes: [0.5, 1] };
  const base = frozenBook(); base.roster.push("ZZ1-AAA", "ZZ2-BBB"); base.STATED_STOCK = 10;
  const B = new Book(objectState(), {}), ask = async (path, body) => (await B.fetch(new Request("https://book" + path, body ? { method: "POST", body: J(body) } : undefined))).json();
  await ask("/load", { rev: "r", book: base, pricing, derived, v: V, stamped: "28 Oct 2026, 10:00 KL" });
  const read = async () => { const { book } = unshape(await ask("/read")); return book; }, git = await read(), gitAt = Date.parse("2031-01-01T16:06:12Z");
  const sale = (n, qty, cash) => ({ id: IDN(n), status: "approved", collection: "sales", row: { customer: "ZZ1-AAA", date: T(2), qty, total: qty * 100, cash, deliveredQty: cash ? qty : 0, product: "salt" } });
  const paid = (n, key, cash) => ({ id: IDN(n), status: "approved", collection: "sales", amends: key, amendKind: "Fulfilment", row: { cash, kg: 0, date: T(2) }, entry: { at: IDN(n), payload: { mode: "amend", kind: "Fulfilment", amends: key, cash, kg: 0, date: T(2) } } });
  const items = [sale(1, 2, 200), sale(2, 3, 0)], rows = [];
  /* D1's row for an entry the tap booked, as src/book-tap.js ridStmts leaves it */
  const d1 = (it, b, at) => ({ id: it.id, collection: it.collection, entry: J(it.entry || null), row: J(b ? { ...it.row, rids: b.rids, booked_seq: b.seq } : it.row), reasoning: null, flags: null, amends: it.amends || null, amend_kind: it.amendKind || null, decided_at: at || it.id, decided_by: "phone" });
  const tap = async (it) => { const r = await ask("/tap", { items: [it], day: T(2), v: V }); if (!r.ok || !r.booked) throw new Error("the Book did not book it: " + J(r)); rows.push(d1(it, r.booked[0])); return r.booked[0]; };
  await tap(items[0]); const s2 = await tap(items[1]); await tap(paid(3, s2.rids[0], 100)); await tap({ id: IDN(4), status: "approved", collection: "count", row: { product: "salt", qty: 4, date: T(2) } });
  await tap({ id: IDN(6), status: "approved", collection: "lostDemand", row: { date: T(2), qty: 1, product: "salt", customer: "ZZ1-AAA" } });
  const view = await read(), open = (over = {}) => ({ ok: true, source: "book", closed: "2031-01-01T16:05:52.000Z", open: rows, ...over }), docs = { ...derived, PRICING: pricing };
  const up = (o, at = gitAt, book = git) => T_.caughtUp(o, at, book, docs, law), key = (b) => canon(Object.fromEntries(Object.entries(b).map(([k, v]) => [k, Array.isArray(v) ? v.map(canon).sort() : v])));

  const before = canon(git), a = up(open());
  ok(a.booked === 5 && !a.error && key(a.book) === key(view) && key(git) !== key(view) && canon(git) === before, "L1 git's copy with what was booked since is the Book's own view, and git's copy is left as it was: " + J([a.booked, a.error]));
  const gap = up(open({ open: [d1(items[0], { rids: ["s9990"], seq: 1 })] }));
  ok(!gap.error && gap.book.sales.some((s) => s.rid === "s9990"), "L1 a sale stands under the rid the Book gave it, not the next one free: " + J(gap.error || gap.book.sales.slice(-1)[0].rid));
  const days = [], spy = { ...law, lawCtx: (d, day) => { days.push(day); return law.lawCtx(d, day); } }, late = d1(items[0], { rids: ["s9991"], seq: 1 }, "2031-01-01T15:50:00.000Z");
  T_.caughtUp(open({ open: [late, d1(items[1], { rids: ["s9992"], seq: 2 }, "2031-01-02T17:00:00.000Z")] }), gitAt, git, docs, spy);
  ok(J(days) === J(["2031-01-02", "2031-01-03"]), "L1 an entry approved before midnight and booked after the closing is booked on the closing's day, and any other on its own: " + J(days));
  const half = structuredClone(git); half.sales.push(view.sales.find((s) => s.rid === JSON.parse(rows[0].row).rids[0]));
  const b = up(open({ open: rows.concat(d1(sale(5, 1, 0), null)) }), gitAt, half);
  ok(!b.error && b.booked === 4 && b.unbooked === 1 && b.book.sales.length === view.sales.length, "L2 a sale git's copy already holds is not booked twice, and an approval with no booking is counted and not replayed: " + J([b.error, b.booked, b.unbooked]));

  const was = "2031-01-01T16:06:00.000Z", no = [
    [/^D1 not read: timed out$/, up({ error: "timed out" })], [/^D1 book_source reads d1$/, up(open({ source: "d1" }))], [/^git did not say/, up(open(), 0)],
    [/^the Book has closed its entries since/, up(open({ closed: "2031-01-02T16:05:52.000Z" }))],
    [/may or may not be in git's copy$/, up(open({ open: rows.map((r, i) => (i === 3 ? { ...r, decided_at: was } : r)) }))],
    [/would not book again/, up(open({ open: [d1({ ...paid(3, "s99999", 100) }, { rids: [], seq: 9 })] }))]
  ];
  for (const [say, r] of no) ok(say.test(r.error || "") && !r.book, "L3 refused with its reason, and no book handed back: " + J([String(say), r.error || "taken"]));
  const inGit = up(open({ open: rows.slice(0, 1).map((r) => ({ ...r, decided_at: was })) }));
  ok(!inGit.error && inGit.booked === 1, "L3 while a sale decided then is known by its row, and booked where git's copy lacks it: " + J(inGit.error || inGit.booked));
  const rd = [T_.readOpen({ status: 0, out: "a warning {x}\n" + J(open()) + "\n" }), T_.readOpen({ status: 0, out: "nothing" }), T_.readOpen({ status: 1, out: "  FAIL  timed out" })];
  ok(rd[0].open && rd[0].open.length === 5 && !!rd[1].error && !!rd[2].error, "L3 the tool's answer is read past a warning, and no answer or a failure is an error: " + J(rd.map((x) => x.error || x.open.length)));

  const at = { git: gitAt, live: Date.parse("2031-01-02T07:12:00Z"), booked: 14, unbooked: 0 };
  const said = [T_.asOf(at), T_.asOf({ ...at, booked: 1, unbooked: 2 }), T_.asOf({ git: gitAt, error: "D1 not read: timed out" }), T_.asOf({ git: gitAt, offline: true }), T_.asOf({ git: 0, error: "x" })];
  ok(J(said) === J([", the Book at 15:12 MYT 02 Jan: git's copy of 00:06 MYT 02 Jan and 14 entries booked since", ", the Book at 15:12 MYT 02 Jan: git's copy of 00:06 MYT 02 Jan and 1 entry booked since, with 2 approved and not yet booked",
    ", GIT'S COPY of 00:06 MYT 02 Jan, NOT CURRENT: D1 not read: timed out", ", git's copy of 00:06 MYT 02 Jan: what was booked since was not read", ", GIT'S COPY, its time not read, NOT CURRENT: x"]), "L4 the head says the moment the figures are good to, and never that git's copy is the Book: " + J(said));
  const state = (x) => ({ at: x, book: { books: {}, pending: [], undated: 0 }, queue: null, tree: { branch: "b", head: "h", dirty: [], ahead: 0, behind: 0, fetched: true, staged: [] } });
  const head = T_.table(state(at)).split("\n")[0];
  ok(head === "| Line | State" + said[0] + " |" && T_.exitOf(state(at), false) === 0 && T_.exitOf(state({ git: gitAt, error: "x" }), false) === 1 && T_.exitOf(state({ git: gitAt, offline: true }), true) === 0, "L4 it stands on the table, and figures that are not current exit 1: " + J(head));

  /* L5: through the page, by the tool's own steps, on the page's own book */
  const own = JSON.parse(w.eval("JSON.stringify(Object.assign({},BOOK_LISTS,BOOK_DOCS,{STATED_STOCK:BOOK_STATED,QUEUE_COMMITTED:BOOK_MARK}))")), asked = Date.parse("2031-01-02T07:12:00Z");
  const { sales: _, ...half2 } = own, was2 = T_.bookState(w).books.salt.shelf, no2 = T_.bringUp(w, open({ open: [] }), gitAt, asked, half2, docs, law);
  ok(typeof no2.error === "string" && no2.error.length > 3 && !no2.live && no2.git === gitAt && T_.bookState(w).books.salt.shelf === was2 && T_.bringUp(w, { error: "x" }, gitAt, asked, own, docs, law).error === "D1 not read: x",
    "L5 a book the page refuses, or one not caught up, leaves git's figures and their reason: " + J([no2, was2]));
  const up5 = T_.bringUp(w, open({ open: [rows[3]] }), gitAt, asked, own, docs, law), st = T_.bookState(w);
  ok(J(up5) === J({ git: gitAt, live: asked, booked: 1, unbooked: 0 }) && st.books.salt.shelf === 4 && was2 !== 4, "L5 the page takes it, the shelf the table prints is the count booked since, and the moment is the one before the reads: " + J([up5, st.books.salt]));

  /* L6: each read under its own name, and the statement on SQLite */
  const ran = await T_.readAll(async (file, args) => ({ status: 0, out: args[0] === "--open" ? J(open()) : args[0] === "--approved" ? J({ ok: true, count: 0, approved: [] }) : args[0] === "--list" ? "nothing is waiting for a decision" : "" }));
  ok(ran.open.open && ran.open.open.length === 5 && ran.queue.list.n === 0 && ran.queue.approved.n === 0 && Array.isArray(ran.queue.queue.waiting), "L6 what is open is read from --open, and the queue from its own three: " + J([ran.open.error, ran.queue]));
  const { OPEN_SQL, openAnswer } = await import("../tools/drafts.mjs"), { DatabaseSync } = await import("node:sqlite"), db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE draft (id TEXT, status TEXT, collection TEXT, entry TEXT, row TEXT, reasoning TEXT, flags TEXT, amends TEXT, amend_kind TEXT, decided_at TEXT, decided_by TEXT, drafted_at TEXT, committed_at TEXT)");
  const put = (id, status, seq, at, done) => db.prepare("INSERT INTO draft (id,status,collection,row,drafted_at,committed_at) VALUES (?,?,'sales',?,?,?)").run(id, status, seq === "bad" ? "{" : J(seq == null ? {} : { booked_seq: seq }), at, done || null);
  put("c1", "approved", 1, "1", "2031-01-01T16:05:50.000Z"); put("c2", "approved", 2, "2", "2031-01-01T16:05:52.000Z"); put("r1", "rejected", 3, "3", "2031-01-05T00:00:00.000Z");
  const none = openAnswer(db.prepare(OPEN_SQL).all(), "book");
  put("b", "approved", 12, "4"); put("a", "approved", 9, "5"); put("p", "pending", 10, "6"); put("n", "approved", null, "7"); put("x", "approved", "bad", "8");
  const all = openAnswer(db.prepare(OPEN_SQL).all(), "book"), ids = all.open.map((r) => r.id);
  ok(J(none) === J({ ok: true, source: "book", closed: "2031-01-01T16:05:52.000Z", open: [] }) && all.closed === none.closed && !("closed" in all.open[0]) && J(ids.filter((i) => i === "a" || i === "b")) === J(["a", "b"]) && J(ids.slice().sort()) === J(["a", "b", "n", "x"]),
    "L6 one statement gives what is approved and not closed, in the order it was booked, with the last closing even where nothing is open: " + J([none, all.closed, ids]));
}
