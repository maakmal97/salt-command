/* v521: THE FOLD AS ONE CALL, END TO END ON A FIXTURE (split 02 Dec 2026, build speed fix 5a).
 *
 * The section ran eight foldcall children one after another; its parts v521b to v521e each stage the same one-row batch on
 * their own copies of the frozen book and master under test/tmp, through this, so they run in separate shards. A part
 * that folds needs copies no other part reads, since a folded batch would stand the next run down. */
import { mkdirSync, copyFileSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";

export const id9 = "2099-01-02T00:00:00.001Z";

/* a batch of one approved sale staged under test/tmp/<name>-<now>, the book, the master and the record copied beside it */
export function stage({ REPO, FROZEN_BOOK, FROZEN_MASTER }, name) {
  const dir = join(REPO, "test", "tmp", name + "-" + Date.now());
  mkdirSync(dir, { recursive: true });
  const bk = JSON.parse(readFileSync(FROZEN_BOOK, "utf8"));
  const party = bk.sales.filter((r) => r.customer && r.date && !r.cancelled).slice(-1)[0].customer;
  const f = { dir, party, B: join(dir, "book.json"), M: join(dir, "salt_command.html"), S: join(dir, "_to_fold.json"), N: join(dir, "_fold_notes.json"),
    FD: join(dir, "_folded.json"), FAKE: join(dir, "reply.json") };
  copyFileSync(FROZEN_BOOK, f.B); copyFileSync(FROZEN_MASTER, f.M); copyFileSync(join(REPO, "master", "changelog.json"), join(dir, "changelog.json"));
  writeFileSync(f.S, JSON.stringify({ ok: true, count: 1, approved: [{ id: id9, collection: "sales",
    row: { customer: party, qty: 1, total: 130, cost: 48, cash: 130, delivery: 0, handover: "collected", date: "2099-01-02", deliveredQty: 1, deliveredOn: "2099-01-02", paidOn: "2099-01-02" },
    reasoning: "Sold 1 unit of salt for RM 130.", flags: ["a flag from the drafter"], amends: null, amendKind: null,
    entry: { raw: "Sell 1 unit for RM 130", payload: { mode: "new", qty: 1, total: 130 } }, decidedAt: "2099-01-02T00:01:00.000Z", decidedBy: "phone" }] }));
  f.args = ["--staged", f.S, "--book", f.B, "--master", f.M, "--notes", f.N, "--folded", f.FD, "--today", "2099-01-02"];
  f.rm = () => rmSync(dir, { recursive: true, force: true });
  return f;
}

/* the version this fold is, as foldcall reads it: the master's evolution[0] plus one (readBook in tools/book.mjs) */
export function nextVersion(F, masterFile) {
  const m = /const evolution=\[\{"v":"(v\d+)"/.exec(readFileSync(masterFile, "utf8"));
  return m ? F.nextVersion(m[1]) : null;
}

/* the request's one schema, built through requestFor at n rows, and the suite's own count of its union-typed parameters */
export const UNION_LIMIT = 16;
export const unionsIn = (s) => (s && typeof s === "object") ? Object.values(s).reduce((a, v) => a + unionsIn(v), (Array.isArray(s.type) && s.type.length > 1) || Array.isArray(s.anyOf) ? 1 : 0) : 0;
export const idsN = (n) => Array.from({ length: n }, (_, i) => "2099-01-01T00:00:00." + String(i).padStart(3, "0") + "Z");
export const reqSchema = (F, n) => { const ii = idsN(n); return F.requestFor({ todayKL: "02 Jan 2099", version: { last: "v998", next: "v999" }, items: ii.map((id) => ({ id })) }, ii).output_config.format.schema; };
