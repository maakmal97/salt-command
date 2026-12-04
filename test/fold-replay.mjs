/* test/fold-replay.mjs: S1 of the Book plan. THE ENGINE'S applyBatch, DRIVEN BY TWENTY REAL BATCHES. Twenty staged batches in git history
   ("Stage N approved row(s) for the fold", master/_to_fold.json at that commit) are folded through engine/apply.mjs against the book and
   the master as they stood when each was folded, with the clock pinned: applyBatch leaves the book it is given alone, never alters a
   staged batch, refuses a batch folded twice as a replay, dates an undated count by ctx.today, and returns the book the working fold
   writes in place. A shallow clone has no history: the section then says so and checks nothing, which is why it is run on the laptop.

   04 Dec 2026 (his answer: history-only checks go): the byte-equal replay against the fold before the booking law moved (43fc5b0a) is
   gone, and law() with it. The batches stay as fixtures, fixed at WINDOW_END, and the working fold is still loaded with an extract that
   does not exist, so no PRICING snapshot or reward scheme from another section's load leaks in. */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const git = (...a) => execFileSync("git", a, { cwd: REPO, encoding: "utf8", maxBuffer: 1 << 28 });

/* the newest staged batch in the window: the one of 24 Oct 2026 that set CA5-SEN's salt figure (v1250) */
export const WINDOW_END = "8344070c";

/* n staged batches, the newest being the one staged at `end`: [{sha, staged, book, master}] */
export function batches(n = 20, end = WINDOW_END) {
  const stages = git("log", "--format=%H", "-n", String(n), "--grep=approved row(s) for the fold", end, "--", "master/_to_fold.json").trim().split("\n").filter(Boolean);
  return stages.map((sha) => {
    const staged = JSON.parse(git("show", sha + ":master/_to_fold.json"));
    /* the fold that took it is the next commit to move the book; its parent holds the book and master the fold read */
    const next = git("log", "--reverse", "--format=%H", sha + "..HEAD", "--", "ledger/book.json").trim().split("\n")[0];
    const base = next ? next + "^" : sha + "^";
    return { sha, base, staged, book: git("show", base + ":ledger/book.json"), master: git("show", base + ":master/salt_command.html") };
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
  let bs;
  try { bs = batches(20); } catch (e) { bs = []; }
  if (!bs.length || git("rev-parse", "--is-shallow-repository").trim() === "true") {
    ok(true, "S1: no staged batch in this clone's history (shallow): the batches are folded on the laptop");
    return;
  }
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
    ok(bs.length === 20 && bs[0].sha.startsWith(WINDOW_END), `S1: the batches are the 20 staged up to ${WINDOW_END}, however many have been staged since: ${bs.length} from ${bs[0].sha.slice(0, 8)}`);
    ok(process.argv === argv0 && !existsSync(none) && NEW.planCtx.pricing === null && NEW.planCtx.reward === null,
      "S1: the fold was given an extract that is not there, so it finds no PRICING snapshot or reward scheme, and the process's arguments are as they were");
    const { writeBookFile } = await import("../tools/booksync.mjs");
    const text = (book) => { const f = join(dir, "b.json"); writeBookFile(book, f); return readFileSync(f, "utf8"); };
    /* 10 Nov 2026 (the price band): every salt figure staged in this window travels as unit "pct", which the band drops with a note
       (test/price-band.mjs holds that); a figure's unit is named as the band names it, and every other byte is the staged one */
    const bandUnit = (staged) => {
      const c = JSON.parse(JSON.stringify(staged));
      for (const it of (c.approved || [])) {
        const r = it.row || {}, t = it.collection === "roster" ? [r.tiers] : it.collection === "tierset" ? Object.values(r.tiers || {}) : [];
        if (r.unit === "pct" && t.some((x) => x && typeof x === "object" && typeof x.salt === "number")) r.unit = "band";
      }
      return c;
    };
    /* the engine's applyBatch leaves its argument alone and returns the folded book, equal to what the working fold writes in place */
    const ENG = await import("../engine/apply.mjs"), { nextRid } = await import("../tools/rid.mjs"), { sortBook } = await import("../tools/sort-ledger.mjs");
    const ctx = (extra = {}) => Object.assign(Object.create(NEW.planCtx), { nextRid, sortBook }, extra);
    const b0 = bs[0], book0 = JSON.parse(b0.book), frozen = JSON.stringify(book0);
    const s0 = bandUnit(b0.staged);   /* the newest batch sets a salt figure, handed over in the band's unit as above */
    const p0 = NEW.plan(JSON.parse(b0.book), s0, null), n0 = notesFor(p0, b0.master);
    const out = ENG.applyBatch(book0, s0, n0, ctx());
    ok(JSON.stringify(book0) === frozen, "S1: applyBatch leaves the book it is given exactly as it was");
    const inPlace = JSON.parse(b0.book), wrote = NEW.apply(inPlace, bandUnit(b0.staged), notesFor(NEW.plan(JSON.parse(b0.book), bandUnit(b0.staged), null), b0.master), b0.master);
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
    ok(appended >= 1 && inOrder === appended, `S1: every row a batch appends takes the next rid of its kind, none skipped: ${inOrder} of ${appended} batches that append`);
    /* a batch the plan refuses folds nothing: the book it just produced, folded again, is all replays */
    let replayed = 0;
    for (const b of bs) {
      const pb = NEW.plan(JSON.parse(b.book), b.staged, null), nb = notesFor(pb, b.master), c = ctx();
      const once = ENG.applyBatch(JSON.parse(b.book), b.staged, nb, c);
      if (!once.ok) continue;
      const was = JSON.stringify(once.book), again = ENG.applyBatch(once.book, b.staged, nb, c);
      if (!again.ok && /replay/.test(again.problems.join(" ")) && JSON.stringify(once.book) === was) replayed++;
    }
    ok(replayed >= 1, `S1: ${replayed} batch(es) folded twice are refused as replays through applyBatch, which returns its problems and leaves the book as it was`);
    /* the clock comes in through ctx: an undated count is dated by ctx.today and by nothing else */
    const cnt = { ok: true, count: 1, approved: [{ id: "zz-count", status: "approved", collection: "count", row: { product: "salt", qty: 5 } }] };
    const pc = ENG.planBatch(JSON.parse(b0.book), cnt, null, ctx({ today: "2031-02-03" }));
    ok(pc.items.length === 1 && pc.items[0].count && pc.items[0].count.date === "2031-02-03", "S1: planBatch dates an undated count by ctx.today");
  } finally { Date.now = realNow; rmSync(dir, { recursive: true, force: true }); }
}
