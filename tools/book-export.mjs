#!/usr/bin/env node
/* tools/book-export.mjs: S5f-6 OF THE BOOK PLAN, THE EXPORT THE CHAIN RUNS WITH THE BOOK AS THE SOURCE (29 Oct 2026; his answer to Ask C). Dormant: the chain runs it only when D1 `book_source` reads book.
 *
 * With the Book as the source an approval is not a version and the fold does not run, so git's ledger/book.json is an EXPORT of the Book, and the publish (which reads git's files) must read a current one. Every chain
 * run in that world does the first four steps; the daily run (the 00:23 Kuala Lumpur net, or a dispatch with `export`) does all of them and the workflow commits the result:
 *   1  the Book is COMPACTED (--day only: POST /book/compact marks the drafts it closes committed and writes the watermark; docs/DESK.md "S5f-3")
 *   2  the Book's view (the base with every open entry, or the base itself after a compaction) is fetched (GET /book/ledger) and written as ledger/book.json, one row a line, never into a version
 *   3  the master's baked book is brought level (booksync --sync) and the derived documents are computed over it (ledger.mjs: PRICING, OPEN, TERMS, REWARD, STOCK, FORECAST, FORECAST_LOG, by the page's own jsdom) and sent back to the Book
 *      for the revision they were computed at (POST /book/derived, which moves no revision), so the drafters' staleness flags clear
 *   4  SALT_BOOK_REV is written to $GITHUB_ENV, so the publish seals <build id>.<revision> as the Desk's /stmt/rev answers
 *   5  a row with no note gets one (POST /book/notes): the day's tapped rows carry blank notes. NOT BUILT: the model's own note (his D7); what is written is the tool's deterministic line, which says no model wrote
 *      it, exactly as tools/foldnotes.mjs does for a fold with no model. A follow-up replaces it where the model key lives.
 * The log says counts and codes only, never a figure or a row (the log is public). Any step that fails fails the run before the publish, so a statement is never sealed from a half export.
 *
 *   node tools/book-export.mjs [--day]     SALT_BASE, SALT_BOOK_KEY, CF_ACCESS_CLIENT_ID, CF_ACCESS_CLIENT_SECRET, GITHUB_ENV in the environment */
import "./cloudflare.mjs";
import { readFileSync, appendFileSync, existsSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { fetchBookSource } from "./book-source.mjs";
import { writeBookFile } from "./booksync.mjs";
import { phaseTimer } from "./phases.mjs";
import { forecastLog } from "./forecast-log.mjs";
import { bookKeyHeaders, fetchRetry } from "./worker-http.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DERIVED_KEYS = ["PRICING", "OPEN", "TERMS", "REWARD", "STOCK"];
/* 18 Dec 2026 (Wave 1, item 5): sent in a post of their own after the five, so a Worker that does not know them yet (a deploy that did not land)
   refuses only these, said in one step line, and never the day's book */
const FORECAST_KEYS = ["FORECAST", "FORECAST_LOG"];
const COLLS = ["sales", "purchases", "loans"];

/** POST a body to one of the Book's keyed routes; {ok, status, body}. A 5xx or a network failure is tried again; a 4xx is the route's answer. */
export async function postBook(base, env, path, body, { tries = 3, wait = 2000, fetchImpl = fetch } = {}) {
  if (!env.SALT_BOOK_KEY) return { ok: false, status: 0, body: { error: "SALT_BOOK_KEY is not set" } };
  const init = { method: "POST", headers: { "content-type": "application/json", ...bookKeyHeaders(env) }, body: JSON.stringify(body || {}) };
  const r = await fetchRetry(base.replace(/\/+$/, "") + path, init, { tries, wait, fetchImpl });
  if (!r.status) return { ok: false, status: 0, body: { error: r.error || "no answer" } };
  return { ok: r.status === 200 && !!r.json && r.json.ok === true, status: r.status, body: r.json };
}

/** the notes the tool writes for rows the tap booked that carry none (`tapped`: their rids): one line, saying no model wrote it. With no list, every row with a rid and no note. */
export function blankNotes(book, day, tapped) {
  const notes = {}, only = tapped ? new Set(tapped) : null;
  for (const c of COLLS) for (const r of (book && book[c]) || []) if (r && typeof r.rid === "string" && /^[a-z]\d{3,6}$/.test(r.rid) && (!only || only.has(r.rid)) && !(typeof r.note === "string" && r.note.trim()))
    notes[r.rid] = `Booked when it was approved and written into this book by the export of ${day}. Written by the tool, not a model: the figures are the row's own.`;
  return notes;
}
const chunk = (o, n) => { const k = Object.keys(o), out = []; for (let i = 0; i < k.length; i += n) out.push(Object.fromEntries(k.slice(i, i + n).map((x) => [x, o[x]]))); return out; };

/** The export. `run(cmd, args)` runs a laptop tool in the checkout (replaced by the suite); `root` is the checkout. Answers {ok, rev, rows, notes, derived, steps[], phases} or {ok: false, step, error, steps, phases}; `phases` is the one line that times each phase (Counter A, step 0.1: compact, fetch, notes, write, derive, derived), `clock` the suite's to replace. */
export async function exportBook({ base, env, root = REPO, day = false, fetchImpl = fetch, run = (cmd, args) => execFileSync(process.execPath, [join(root, "tools", cmd), ...args], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }), now = new Date(), tries = 3, wait = 2000, clock } = {}) {
  const timer = phaseTimer(clock), steps = [], lap = (name) => timer.lap(name);
  const fail = (step, error) => { lap(step + " (failed)"); return { ok: false, step, error: String(error).slice(0, 300), steps, phases: timer.line("Book export phases") }; };
  const kl = new Date(now.getTime() + 8 * 36e5).toISOString().slice(0, 10);
  if (day) {
    const c = await postBook(base, env, "/book/compact", {}, { fetchImpl, tries, wait });
    if (!c.ok) return fail("compact", c.body && c.body.error || "HTTP " + c.status);
    steps.push("compacted " + (c.body.compacted || 0) + ", marked " + (c.body.closed || 0));
    lap("compact");
  }
  let got = await fetchBookSource(base, env, { view: true, fetchImpl, tries, wait });
  if (got.error) return fail("fetch", got.error);
  lap("fetch");
  /* the notes first: they move the revision once, and the documents below are computed for the revision the export leaves */
  /* only on the day's run: a row an open entry holds is not in the base yet, and a note can be written only into the base (after the compaction above) */
  const notes = day ? blankNotes(got.book, kl, got.tapped || []) : {};
  let written = 0;
  for (const p of chunk(notes, 200)) {
    const n = await postBook(base, env, "/book/notes", { notes: p }, { fetchImpl, tries, wait });
    if (!n.ok) return fail("notes", n.body && n.body.error || "HTTP " + n.status);
    written += n.body.written || 0;
  }
  steps.push("notes written for " + written + " rows");
  if (written) { got = await fetchBookSource(base, env, { view: true, fetchImpl, tries, wait }); if (got.error) return fail("fetch", got.error); }
  lap("notes");
  if (!Number.isInteger(got.rev)) return fail("fetch", "the Book answered no revision");
  const bookFile = join(root, "ledger", "book.json");
  writeBookFile(got.book, bookFile);
  steps.push("wrote the book at revision " + got.rev + " (" + (got.book.sales || []).length + " sales, " + (got.book.purchases || []).length + " purchases)");
  lap("write");
  try { run("booksync.mjs", ["--sync"]); run("ledger.mjs", []); } catch (e) { return fail("derive", (e && e.stderr) || (e && e.message) || e); }
  lap("derive");
  const ledgerFile = join(root, "ledger", "ledger.json");
  if (!existsSync(ledgerFile)) return fail("derive", "ledger.mjs wrote no ledger/ledger.json");
  /* 18 Dec 2026 (Wave 1, item 5): THE WEEK'S FORECAST KEPT, on the day's run only, the first of each Kuala Lumpur week (ledger/forecast-log.json,
     committed with the book). A week kept moves FORECAST_LOG, so the extract is made again before the documents are read. Nothing here may lose
     the day's book: any fault is one line in the steps, with no figure in it (the log is public), and the export goes on. */
  if (day) {
    try {
      const k = forecastLog(join(root, "ledger", "forecast-log.json"), (JSON.parse(readFileSync(ledgerFile, "utf8")).ledger || {}).FORECAST, kl, got.rev);
      if (k.kept) { run("ledger.mjs", []); steps.push("kept the forecast for the week of " + k.week); } else steps.push("the forecast log is as it was (" + k.why + ")");   /* a why holds words and days only */
    } catch (e) { steps.push("the forecast log was not kept (" + (e && e.code ? String(e.code).replace(/[^A-Z_]/g, "") : "a fault") + "); the export goes on"); }
  }
  const ext = JSON.parse(readFileSync(ledgerFile, "utf8")), derived = {};
  for (const k of DERIVED_KEYS) if (ext.ledger && ext.ledger[k] !== undefined && ext.ledger[k] !== null) derived[k] = ext.ledger[k];
  if (!derived.PRICING) return fail("derive", "ledger/ledger.json carries no PRICING");
  const d = await postBook(base, env, "/book/derived", { derived, forRev: got.rev }, { fetchImpl, tries, wait });
  if (!d.ok && !(d.status === 409 && d.body && d.body.stale)) return fail("derived", d.body && d.body.error || "HTTP " + d.status);
  steps.push(d.ok ? "the derived documents are for revision " + got.rev + " (" + d.body.changed + " changed)" : "the Book already holds newer derived documents");
  if (d.ok) {
    const more = {};
    for (const k of FORECAST_KEYS) if (ext.ledger && ext.ledger[k] && typeof ext.ledger[k] === "object") more[k] = ext.ledger[k];
    if (Object.keys(more).length) {
      try {
        const f = await postBook(base, env, "/book/derived", { derived: more, forRev: got.rev }, { fetchImpl, tries, wait });
        steps.push(f.ok ? "the forecast documents are for revision " + got.rev : "the forecast documents were not taken (HTTP " + (Number(f.status) || 0) + ")");
        if (f.ok) Object.assign(derived, more);
      } catch (e) { steps.push("the forecast documents were not sent"); }
    }
  }
  if (env.GITHUB_ENV) appendFileSync(env.GITHUB_ENV, "SALT_BOOK_REV=" + got.rev + "\n");
  lap("derived");
  return { ok: true, day, rev: got.rev, rows: (got.book.sales || []).length + (got.book.purchases || []).length, notes: written, derived: Object.keys(derived).length, steps, phases: timer.line("Book export phases") };
}

/** What the run says: the log's two lines (the verdict, then the phases) and the step summary's text. The phases line holds fixed names and seconds only; the verdict of a failed run carries the step's error as it always did, cut to 300 characters. */
export function exportReport(r) {
  const said = r.ok ? "Book export: rev " + r.rev + ", " + r.rows + " rows, " + r.notes + " notes, " + r.derived + " documents; " + r.steps.join("; ") : "Book export FAILED at " + r.step + ": " + r.error;
  return { lines: [r.ok ? said : "::error::" + said, r.phases], summary: "\n### Book export\n" + said + "\n" + r.phases + "\n" };
}
/** Says it: each line to the log, and the summary to the step summary's file when the run has one. `log` and `append` are the suite's to replace. */
export function emitReport(r, env = process.env, log = console.log, append = appendFileSync) {
  const report = exportReport(r);
  for (const l of report.lines) log(l);
  if (env.GITHUB_STEP_SUMMARY) append(env.GITHUB_STEP_SUMMARY, report.summary);
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const base = process.env.SALT_BASE || "https://salt-command.qyts8mh72kyg.workers.dev";
  const r = await exportBook({ base, env: process.env, day: process.argv.includes("--day") });
  emitReport(r);
  process.exit(r.ok ? 0 : 1);
}
