#!/usr/bin/env node
/* standing.mjs: THE STANDING STATE, the seven lines every task closes with (CLAUDE.md, "Working on it"), so that no
 * session builds them by hand. Shelf, live credit and written off are each live book's, read in an openMaster window
 * after setProdView, as the desk reads them; pending orders (the engine's txStat Pending: nothing paid, nothing moved)
 * and undated rows count every book. The queue line is the tools' own reads (drafts.mjs --list and --approved, drain.mjs
 * --status), each tried once more on a failure (docs/TRAPS.md: one Cloudflare timeout is "run it again"), and a queued entry
 * is folded or waiting as drain.mjs --status groups it, by its draft where D1 answered and by QUEUE_COMMITTED where it
 * did not, since a phone's own key keeps what it sent. Staged and the tree are git's. A read that fails says so in its
 * line and never reads as nothing, and the tool then exits 1; a fetch that failed or an origin that could not be read
 * is such a read, except under --offline.
 * THE BOOK IS THE LIVE ONE'S (29 Dec 2026). Git's copy moves once a night, and the table read it all day and gave no time, so a count or a sale booked at 08:00 was missing from every table until the
 * next midnight. What the Book has booked since is read from D1 (drafts.mjs --open) and replayed on git's copy by the Book's own bookEntry, in its order, as its own view is; the head names the moment
 * the figures are good to. Where that cannot be done whole, the figures are git's, the head says NOT CURRENT with git's time and the reason, and the tool exits 1.
 *
 *   node tools/standing.mjs             the table, in markdown, for this checkout's master (SALT_MASTER reads another)
 *   node tools/standing.mjs --offline   no Cloudflare and no fetch: the queue line says it was not read, and the head that the book is git's
 *   node tools/standing.mjs --json      the figures behind the table
 */
import { spawn, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/* ---- the book, from the engine in the window ---- */
export const pendingOf = (sales, txStat) => sales.filter((s) => txStat(s).order === "Pending").map((s) => s.rid || s.date || "?");
export const undatedOf = (sales, purchases) => sales.filter((s) => !s.date).length + purchases.filter((p) => !p.date).length;
export function bookState(w) {
  const ev = (s) => JSON.parse(w.eval("JSON.stringify(" + s + ")"));
  const was = ev("PROD"), books = {};
  for (const p of ev("PROD_IDS")) {
    w.eval("setProdView(" + JSON.stringify(p) + ")");
    books[p] = ev("({shelf:currentStock,counted:stockCounted,free:+(currentStock-defUnits).toFixed(2),"
      + "credit:+(+arGross).toFixed(2),writtenOff:+(+writtenOffRM).toFixed(2)})");
  }
  w.eval("setProdView(" + JSON.stringify(was) + ")");
  return { books, pending: pendingOf(w.eval("sales"), w.eval("POSITION_ENGINE.txStat")),
    undated: undatedOf(w.eval("sales"), w.eval("purchases")), watermark: ev("QUEUE_COMMITTED") };
}

/* ---- what the Book has booked since git's copy of it ---- */
export function readOpen(r) {
  if (r.status !== 0) return { error: why(r) };
  try { const j = JSON.parse(r.out.slice(r.out.indexOf("{\"ok\""), r.out.lastIndexOf("}") + 1)); if (Array.isArray(j.open)) return j; } catch (e) { /* no answer of its own */ }
  return { error: "no rows in its answer" };
}
const parsed = (s, d) => { try { return s == null ? d : JSON.parse(s); } catch (e) { return d; } };
/** git's `book` with the open entries on it: {book, booked, unbooked}, or {error} and never a part of them. `open` is readOpen's, `gitAt` the moment (ms) git's copy was written, `law` the Book's own functions */
export function caughtUp(open, gitAt, book, derived, law) {
  if (open.error) return { error: "D1 not read: " + open.error };
  if (open.source !== "book") return { error: "D1 book_source reads " + open.source };
  if (!gitAt) return { error: "git did not say when its copy was written" };
  if (open.closed && Date.parse(open.closed) > gitAt) return { error: "the Book has closed its entries since, and their export is not in this checkout" };
  const out = structuredClone(book), held = new Set(["sales", "purchases", "loans"].flatMap((c) => (book[c] || []).map((x) => x && x.rid)));
  let booked = 0, unbooked = 0;
  /* the law's day is the one it was booked on: an entry still open was booked after the last closing, however long before it was approved */
  const day = (r) => law.klDay(Math.max(Date.parse(r.decided_at), Date.parse(open.closed) || 0));
  for (const r of open.open) {
    const { rids, booked_seq } = parsed(r.row, null) || {};
    if (booked_seq == null) { unbooked++; continue; }   /* approved and not booked: the Book does not hold it yet either */
    const mine = Array.isArray(rids) ? rids : [], there = mine.filter((x) => held.has(x)).length;
    if (mine.length && there === mine.length) continue;   /* tapped as the export was made, and in it */
    /* an entry that mints no row leaves nothing to know it by, so one decided before git's copy was written may be in it or not */
    if (there || (!mine.length && !(Date.parse(r.decided_at) > gitAt))) return { error: "entry " + r.id + " may or may not be in git's copy" };
    let a;
    try { a = law.bookEntry(out, law.stagedItem(r, r.decided_at, r.decided_by), law.lawCtx(derived, day(r)), mine); }
    catch (e) { a = { ok: false, why: String((e && e.message) || e) }; }
    if (!a.ok) return { error: "entry " + r.id + " would not book again: " + String(a.why).slice(0, 120) };
    booked++;
  }
  if (booked) law.sortBook(out);
  return { book: out, booked, unbooked };
}
/** the live book put on the page `w`, which takes it as it takes the Book's own answer: whole, or with a reason. Answers the head's `at`; `asked` is the moment (ms) before the reads began */
export function bringUp(w, open, gitAt, asked, book, derived, law) {
  const c = caughtUp(open, gitAt, book, derived, law);
  const no = c.error || w.eval("(j=>{const no=bookApply(j);if(!no)applyOverlay();return no;})").call(w, { ok: true, book: c.book, booked: [] });
  return no ? { git: gitAt, error: no } : { git: gitAt, live: asked, booked: c.booked, unbooked: c.unbooked };
}
const klSay = (ms) => { const d = new Date(ms + 8 * 3600000); return d.toISOString().slice(11, 16) + " MYT " + String(d.getUTCDate()).padStart(2, "0") + " " + "JanFebMarAprMayJunJulAugSepOctNovDec".slice(d.getUTCMonth() * 3, d.getUTCMonth() * 3 + 3); };
/** the head's words: what book the figures are, and the moment they are good to. `at`: {git, live, booked, unbooked, error, offline} */
export function asOf(at) {
  if (!at) return "";
  const git = at.git ? "git's copy of " + klSay(at.git) : "git's copy, its time not read";
  if (at.offline) return ", " + git + ": what was booked since was not read";
  if (at.error) return ", " + git.replace("git's copy", "GIT'S COPY") + ", NOT CURRENT: " + at.error;
  return ", the Book at " + klSay(at.live) + ": " + git + " and " + plural(at.booked, "entry", "entries") + " booked since" + (at.unbooked ? ", with " + at.unbooked + " approved and not yet booked" : "");
}

/* ---- the queue, from the tools' own reads: {status, out} in, a count or {error} out ---- */
const why = (r) => {
  const out = String(r.out || ""), line = out.split("\n").map((l) => l.trim()).find((l) => /FAIL|unreachable|error|timed out/i.test(l));
  const text = (out.match(/"text":\s*"([^"]+)"/) || [])[1];
  return ((line || "exit " + r.status) + (text ? " " + text : "")).replace(/\s+/g, " ").slice(0, 140);
};
export function readList(r) {
  if (r.status !== 0) return { error: why(r) };
  if (/nothing is waiting for a decision/.test(r.out)) return { n: 0 };
  const m = r.out.match(/^\s*(\d+) waiting for a decision/m);
  return m ? { n: +m[1] } : { error: "no count in its answer" };
}
export function readApproved(r) {
  if (r.status !== 0) return { error: why(r) };
  try { const j = JSON.parse(r.out.slice(r.out.indexOf("{"))); return { n: j.count, ids: j.approved.map((a) => a.id) }; }
  catch (e) { return { error: "no count in its answer" }; }
}
/* THE GROUPS ARE DRAIN'S OWN. This judged each entry by the watermark alone, which called folded an entry at
   or under it that D1 does not know (the drafter drafts it) or that the drafter refused; drain.mjs --status now sets each
   entry against its draft where D1 answers, and says when only the watermark decided. An entry under no group it prints
   is an error, never read as nothing. */
const ENTRY = /^\s+(\S+)\s+(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z)\s+(.*)$/;
const GROUP = /^(Folded or decided|At or under the watermark, D1 not read|Still to reach the ledger): \d+\./;
export function readQueue(r) {
  if (r.status !== 0) return { error: why(r) };
  const out = { waiting: [], folded: [], d1: true };
  let group = null, stray = 0;
  for (const l of String(r.out).split("\n")) {
    const g = l.match(GROUP);
    if (g) { group = g[1]; if (group !== "Folded or decided" && group !== "Still to reach the ledger") out.d1 = false; continue; }
    const m = l.match(ENTRY);
    if (!m) continue;
    if (!group) { stray++; continue; }
    (group === "Still to reach the ledger" ? out.waiting : out.folded).push({ where: m[1], at: m[2], what: m[3].trim().replace(/\s{2,}/, ": ").replace(/\s+/g, " ") });
  }
  return stray ? { error: stray + " queued entr" + (stray === 1 ? "y" : "ies") + " under no group drain.mjs --status prints" } : out;
}
/* one run of a tool, its output and stderr together; the three reads run side by side with the window */
const runOnce = (file, args) => new Promise((done) => {
  const p = spawn(process.execPath, [resolve(REPO, "tools", file), ...args], { cwd: REPO,
    env: Object.assign({}, process.env, { NODE_OPTIONS: "--dns-result-order=ipv4first" }) });
  let out = "";
  const t = setTimeout(() => p.kill(), 180000);
  p.stdout.on("data", (d) => (out += d)); p.stderr.on("data", (d) => (out += d));
  p.on("error", (e) => { clearTimeout(t); done({ status: -1, out: String((e && e.message) || e) }); });
  p.on("close", (code) => { clearTimeout(t); done({ status: code == null ? -1 : code, out }); });
});
export async function runTool(file, args, run = runOnce) {
  let r;
  for (let i = 0; i < 2; i++) { r = await run(file, args); if (r.status === 0) break; }
  return r;
}

/* every read, side by side, each under its own name */
const READS = { list: ["drafts.mjs", "--list"], approved: ["drafts.mjs", "--approved"], queue: ["drain.mjs", "--status"], open: ["drafts.mjs", "--open"] };
export async function readAll(run) {
  const r = Object.fromEntries(await Promise.all(Object.entries(READS).map(async ([k, [file, ...args]]) => [k, await runTool(file, args, run)])));
  return { queue: { list: readList(r.list), approved: readApproved(r.approved), queue: readQueue(r.queue) }, open: readOpen(r.open) };
}

/* ---- the tree, from git ---- */
/* THE END ALONE IS STRIPPED. A full trim took the leading space of the first porcelain line (" M file"), so the first
   changed file lost its first letter under slice(3). */
export const gitOut = (p) => (p.status === 0 ? String(p.stdout).replace(/\s+$/, "") : null);
const git = (...a) => gitOut(spawnSync("git", a, { cwd: REPO, encoding: "utf8" }));
export function treeState(g, fetched) {
  const lr = g("rev-list", "--left-right", "--count", "origin/master...HEAD");
  const [behind, ahead] = lr ? lr.split(/\s+/).map(Number) : [null, null];
  const has = (ref, f) => g("cat-file", "-e", ref + ":master/" + f) !== null;
  return { branch: g("rev-parse", "--abbrev-ref", "HEAD"), head: g("rev-parse", "--short", "HEAD"),
    dirty: (g("status", "--porcelain") || "").split("\n").filter(Boolean).map((l) => l.slice(3)), ahead, behind, fetched,
    staged: ["_to_fold.json", "_folded.json"].filter((f) => has("HEAD", f) || has("origin/master", f)) };
}

/* ---- the table ---- */
const num = (x) => String(+(+x).toFixed(2));
const amt = (x) => (+x).toLocaleString("en-GB", Number.isInteger(+x) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const byBook = (books, k) => {
  const on = Object.entries(books).filter(([, b]) => b[k] > 0.004);
  return on.length ? on.map(([p, b]) => amt(b[k]) + " (" + p + ")").join(", ") : "0";
};
const said = (x, fn) => (x.error ? "could not read (" + x.error + ")" : fn(x));
const plural = (n, one, many) => n + " " + (n === 1 ? one : many);
export function table(s) {
  const shelf = Object.entries(s.book.books).filter(([, b]) => b.counted || Math.abs(b.shelf) > 0.004)
    /* free is the shelf less what is owed out; below nothing, it is a restock now, never a book error */
    .map(([p, b], i) => p + " " + num(b.shelf) + (i === 0 ? " units" : "")
      + (Math.abs(b.free - b.shelf) > 0.004 ? " (free " + num(b.free) + (b.free < -0.004 ? ": restock now" : "") + ")" : ""))
    .join(", ") || "nothing counted or held";
  const q = s.queue, t = s.tree;
  const queue = !q ? "not read (--offline)" : [
    "drafts " + said(q.list, (x) => (x.n ? x.n + " waiting" : "none waiting")),
    "approved " + said(q.approved, (x) => (x.n ? plural(x.n, "row not folded", "rows not folded") : "none")),
    "queue " + said(q.queue, (x) => (x.waiting.length ? plural(x.waiting.length, "entry", "entries") + ": " + x.waiting.map((e) => e.what + " (" + e.at + ")").join("; ") : "empty")
      + (x.folded.length ? ", and " + plural(x.folded.length, "entry", "entries") + " left in a phone's key, "
        + (x.d1 === false ? "taken as folded with D1 not read: " : "already folded or decided: ") + x.folded.map((e) => e.what).join("; ") : "")),
  ].join("; ");
  const staged = t.staged.length ? "staged " + t.staged.join(", ") : "nothing staged";
  const tree = (t.branch || "?") + " at " + (t.head || "?") + ", "
    + (t.dirty.length ? plural(t.dirty.length, "file", "files") + " changed (" + t.dirty.slice(0, 3).join(", ") + (t.dirty.length > 3 ? ", more" : "") + ")" : "clean") + ", "
    + (t.ahead == null ? "origin not read" : t.ahead || t.behind ? t.ahead + " ahead of origin, " + t.behind + " behind" : "level with origin")
    + (t.fetched ? "" : ", as last fetched");
  const rows = [["Shelf", shelf], ["Live credit", byBook(s.book.books, "credit")], ["Written off", byBook(s.book.books, "writtenOff")],
    ["Pending orders", s.book.pending.length + (s.book.pending.length ? " (" + s.book.pending.join(", ") + ")" : "")],
    ["Undated rows", String(s.book.undated)], ["Queue, drafts, staged", queue + "; " + staged], ["Tree", tree]];
  return ["| Line | State" + asOf(s.at).replace(/\|/g, "/") + " |", "|---|---|"].concat(rows.map(([k, v]) => "| " + k + " | " + String(v).replace(/\|/g, "/") + " |")).join("\n");
}

/* THE EXIT. 1 when the figures are not the live Book's, or a read failed: a queue read, or, unless --offline, the fetch or origin itself (the tree line then
   says "as last fetched" or "origin not read", and a green exit beside it read as level). --offline reads neither and is 0. */
export const exitOf = (s, offline) => ((s.at && s.at.error) || (s.queue && [s.queue.list, s.queue.approved, s.queue.queue].some((x) => x.error))
  || (!offline && (!s.tree.fetched || s.tree.ahead == null)) ? 1 : 0);

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const argv = process.argv.slice(2), offline = argv.includes("--offline");
  const fetched = !offline && spawnSync("git", ["fetch", "-q", "origin"], { cwd: REPO }).status === 0;
  const asked = Date.now(), reads = offline ? null : readAll();
  const { openMaster } = await import("./payload.mjs");
  const { w } = await openMaster(), got = await reads, git0 = Date.parse(git("log", "-1", "--format=%cI", "--", "ledger/book.json") || "") || 0;
  let at = { git: git0, offline };
  if (!offline) {
    const file = (f) => JSON.parse(readFileSync(resolve(REPO, "ledger", f), "utf8"));
    const law = { ...await import("../src/book.js"), ...await import("../src/book-tap.js"), ...await import("../engine/sort.mjs") };
    at = process.env.SALT_MASTER ? { git: git0, error: "SALT_MASTER names another master" } : bringUp(w, got.open, git0, asked, file("book.json"), file("ledger.json").ledger, law);
  }
  const book = bookState(w);
  w.close();
  const state = { at, book, queue: got && got.queue, tree: treeState(git, fetched) };
  console.log(argv.includes("--json") ? JSON.stringify(state, null, 1) : table(state));
  process.exit(exitOf(state, offline));
}
