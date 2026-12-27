/* test/fold-replay.mjs: THE ENGINE'S applyBatch, DRIVEN BY TWENTY BATCHES. Twenty staged batches, built here on the frozen book
   (test/fixtures/book-frozen.json) with an invented customer, are folded through engine/apply.mjs with the clock pinned:
   applyBatch leaves the book it is given alone, never alters a staged batch, refuses a batch folded twice as a replay, gives each new row the
   next rid of its kind, dates an undated count by ctx.today, and returns the book the working fold writes in place.

   The batches were once read from git history, which this repository's no longer holds, so the section checked nothing
   anywhere (found 26 Dec 2026); built here they run on every clone. The working fold is loaded with an extract that
   does not exist, so no PRICING snapshot or reward scheme from another section's load leaks in. */
import { mkdtempSync, rmSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { frozenBook } from "./frozen.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const MASTER = join(REPO, "master", "salt_command.html");


const DAY = (n) => "2031-01-" + String(n).padStart(2, "0");

/* n staged batches on one book: a sale, a count and a new customer, a purchase, two sales, a sale beside a purchase and a count, in turn, each batch its own day and sizes: [{staged, book, master}] */
export function batches(n = 20) {
  const bk = frozenBook(); bk.roster.push("ZZ1-AAA");
  const book = JSON.stringify(bk), master = readFileSync(MASTER, "utf8");
  return Array.from({ length: n }, (_, i) => {
    const d = DAY(i + 1), q = i + 1, id = (k) => d + "T0" + k + ":00:00.000Z";
    const sale = (k, qty) => ({ id: id(k), status: "approved", collection: "sales", row: { customer: "ZZ1-AAA", date: d, qty, total: qty * 100, cash: qty * 100, deliveredQty: qty, product: "salt" } });
    const buy = (k) => ({ id: id(k), status: "approved", collection: "purchases", row: { supplier: "SA5-BTR", date: d, qty: q, total: q * 56, cash: q * 56, receivedQty: q, product: "salt" } });
    const count = (k) => ({ id: id(k), status: "approved", collection: "count", row: { product: "salt", qty: 10 + q, date: d } });
    /* a new customer with the place found for them: the one value of a batch the book takes whole, so a fold that did not copy the batch would share it */
    const join = (k) => ({ id: id(k), status: "approved", collection: "roster", row: { code: "ZZ9-NEW", kind: "customer", geo: { lat: 3.1, lng: 101.6 } } });
    const approved = [[sale(1, 1), count(2), join(3)], [buy(1)], [sale(1, 1), sale(2, 2)], [sale(1, 1), buy(2), count(3)]][i % 4];
    return { staged: { ok: true, count: approved.length, approved }, book, master };
  });
}

/* synthetic notes: a version after the master's, a note on every item */
export function notesFor(p, master) {
  const m = /const evolution=\[\{\s*"?v"?\s*:\s*['"]v(\d+)['"]/.exec(master);
  const rows = {};
  for (const it of p.items) rows[it.id] = { note: "synthetic note for " + it.id, what: it.what };
  return { version: "v" + ((m ? +m[1] : 0) + 1), date: "14 Oct 2026", title: "SYNTHETIC", notes: ["<b>synthetic</b>"], rows, stockNote: "synthetic stock note" };
}

export async function run({ ok }) {
  const bs = batches(20);
  const dir = mkdtempSync(join(tmpdir(), "foldreplay-"));
  const realNow = Date.now;
  try {
    Date.now = () => Date.UTC(2026, 9, 14, 3, 0, 0);   /* pinned: the LAST_UPDATED stamp and the default today */
    /* NO EXTRACT: the fold reads its --ledger when it loads, so it is loaded with one that is not there */
    const none = join(dir, "no-extract.json"), argv0 = process.argv;
    let NEW;
    process.argv = [...argv0, "--ledger", none];
    try {
      NEW = await import(pathToFileURL(join(REPO, "tools", "fold.mjs")).href + "?replay");
    } finally { process.argv = argv0; }
    ok(bs.length === 20 && new Set(bs.map((b) => JSON.stringify(b.staged))).size === 20, "S1: twenty batches are folded, no two alike: " + bs.length);
    ok(process.argv === argv0 && !existsSync(none) && NEW.planCtx.pricing === null && NEW.planCtx.reward === null,
      "S1: the fold was given an extract that is not there, so it finds no PRICING snapshot or reward scheme, and the process's arguments are as they were");
    const { writeBookFile } = await import("../tools/booksync.mjs");
    const text = (book) => { const f = join(dir, "b.json"); writeBookFile(book, f); return readFileSync(f, "utf8"); };
    /* the engine's applyBatch leaves its argument alone and returns the folded book, equal to what the working fold writes in place */
    const ENG = await import("../engine/apply.mjs"), { nextRid } = await import("../tools/rid.mjs"), { sortBook } = await import("../tools/sort-ledger.mjs");
    const ctx = (extra = {}) => Object.assign(Object.create(NEW.planCtx), { nextRid, sortBook }, extra);
    const b0 = bs[0], book0 = JSON.parse(b0.book), frozen = JSON.stringify(book0);
    const s0 = b0.staged;
    const p0 = NEW.plan(JSON.parse(b0.book), s0, null), n0 = notesFor(p0, b0.master);
    const out = ENG.applyBatch(book0, s0, n0, ctx());
    ok(JSON.stringify(book0) === frozen, "S1: applyBatch leaves the book it is given exactly as it was");
    const inPlace = JSON.parse(b0.book), wrote = NEW.apply(inPlace, b0.staged, notesFor(NEW.plan(JSON.parse(b0.book), b0.staged, null), b0.master), b0.master);
    ok(out.ok && wrote.ok && text(out.book) === text(inPlace), "S1: and returns the book the working fold writes in place");
    /* nothing aliases the staged batch */
    const mark = (o, seen = new Set()) => { if (!o || typeof o !== "object" || seen.has(o)) return; seen.add(o); if (Array.isArray(o)) o.push("TOUCHED"); else o.zzTouched = 1; for (const v of Object.values(o)) mark(v, seen); };
    /* and a row a batch appends takes the next rid of its kind, one after another with none skipped (tools/rid.mjs mints them) */
    const num = (rid, p) => (typeof rid === "string" && rid.startsWith(p) && /^\d+$/.test(rid.slice(p.length)) ? +rid.slice(p.length) : null);
    const minted = (before, after, coll, p) => {
      const had = new Set((before[coll] || []).map((x) => x && x.rid)), top = Math.max(0, ...(before[coll] || []).map((x) => num(x && x.rid, p)).filter((n) => n !== null));
      const got = (after[coll] || []).map((x) => x && x.rid).filter((rid) => rid && !had.has(rid)).map((rid) => num(rid, p)).sort((a, z) => a - z);
      return { n: got.length, next: got.every((v, i) => v === top + 1 + i) };
    };
    let clean = 0, appended = 0, inOrder = 0;
    for (const b of bs) {
      const sb = JSON.stringify(b.staged), pb = NEW.plan(JSON.parse(b.book), b.staged, null), r = ENG.applyBatch(JSON.parse(b.book), b.staged, notesFor(pb, b.master), ctx());
      if (r.ok) {
        const before = JSON.parse(b.book), m = [minted(before, r.book, "sales", "s"), minted(before, r.book, "purchases", "p")];
        if (m.some((x) => x.n)) { appended++; if (m.every((x) => x.next)) inOrder++; }
        mark(r.book);
      }
      if (JSON.stringify(b.staged) === sb) clean++;
    }
    ok(clean === bs.length, "S1: mutating the book applyBatch returns leaves every staged batch unchanged");
    ok(appended === bs.length && inOrder === appended, `S1: every row a batch appends takes the next rid of its kind, none skipped: ${inOrder} of ${appended} batches that append`);
    /* a batch the plan refuses folds nothing: the book it just produced, folded again, is all replays */
    let replayed = 0;
    for (const b of bs) {
      const pb = NEW.plan(JSON.parse(b.book), b.staged, null), nb = notesFor(pb, b.master), c = ctx();
      const once = ENG.applyBatch(JSON.parse(b.book), b.staged, nb, c);
      if (!once.ok) continue;
      const was = JSON.stringify(once.book), again = ENG.applyBatch(once.book, b.staged, nb, c);
      if (!again.ok && /replay/.test(again.problems.join(" ")) && JSON.stringify(once.book) === was) replayed++;
    }
    ok(replayed === bs.length, `S1: ${replayed} of ${bs.length} batches folded twice are refused as replays through applyBatch, which returns its problems and leaves the book as it was`);
    /* the clock comes in through ctx: an undated count is dated by ctx.today and by nothing else */
    const cnt = { ok: true, count: 1, approved: [{ id: "zz-count", status: "approved", collection: "count", row: { product: "salt", qty: 5 } }] };
    const pc = ENG.planBatch(JSON.parse(b0.book), cnt, null, ctx({ today: "2031-02-03" }));
    ok(pc.items.length === 1 && pc.items[0].count && pc.items[0].count.date === "2031-02-03", "S1: planBatch dates an undated count by ctx.today");
  } finally { Date.now = realNow; rmSync(dir, { recursive: true, force: true }); }
}
