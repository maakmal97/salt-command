/* test/gate-extract.mjs: THE GATE READS THE EXTRACT ON DISK (29 Nov 2026, his word "I do not like a half baked work"). A hand edit of
 * ledger/book.json was regenerated with `ledger.mjs` BEFORE `booksync --sync`, so ledger/ledger.json kept the old quote; the gate said OK,
 * because `ledger.mjs --check` reads the master and never the file, and only the suite's v339 section saw it. The gate now reads both files
 * (tools/gate.mjs extractDiffers, extractCheck) before anything else it runs. Each check is red under its own mutation
 * (test/gate-extract.mutations.json):
 *   E1  a key of the book that reads otherwise in the extract is named, and so is one the extract lacks
 *   E2  NOTES is not compared, nor the extract's own keys (its version, its stamp, the derived documents)
 *   E3  on the live files the gate's own read passes
 *   E4  the gate's command line stops at this check on a stale extract, names the key and the two commands, and runs nothing after it */
import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { liveEnv } from "./frozen.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const J = JSON.stringify;

export async function run({ ok }) {
  const G = await import("../tools/gate.mjs");
  const book = { sales: [{ rid: "s1", total: 10 }], QUOTES: { salt: { tiers: [1, 2, 3] } }, STATED_STOCK: 5, NOTES: { QUOTES: ["a line"] } };
  const fresh = { v: "v1", stamped: "a stamp", ledger: { sales: [{ rid: "s1", total: 10 }], QUOTES: { salt: { tiers: [1, 2, 3] } }, STATED_STOCK: 5, PRICING: { takenAt: "a moment" } } };
  const stale = JSON.parse(J(fresh)); stale.ledger.QUOTES.salt.tiers = [1];
  const lacking = JSON.parse(J(fresh)); delete lacking.ledger.STATED_STOCK;
  ok(J(G.extractDiffers(book, stale)) === J(["QUOTES"]) && J(G.extractDiffers(book, lacking)) === J(["STATED_STOCK"]) && G.extractDiffers(book, {}).length === 3,
    "E1: a key of the book that reads otherwise in the extract is named, and so is one the extract lacks: " + J([G.extractDiffers(book, stale), G.extractDiffers(book, lacking), G.extractDiffers(book, {})]));
  ok(G.extractDiffers(book, fresh).length === 0,
    "E2: NOTES is not compared, nor the extract's own keys (its version, its stamp, a derived document): " + J(G.extractDiffers(book, fresh)));

  let keys = 0, why = "";
  try { keys = G.extractCheck(); } catch (e) { why = String((e && e.message) || e); }
  ok(keys >= 30 && !why, "E3: on the live files the gate's own read passes, over " + keys + " keys" + (why ? ": " + why : ""));

  /* E4: the command line, on a copy of the live extract with one of the book's own values moved */
  const dir = join(REPO, "test", "tmp", "gate-extract-" + process.pid + "-" + Date.now());
  mkdirSync(dir, { recursive: true });
  try {
    const ext = JSON.parse(readFileSync(join(REPO, "ledger", "ledger.json"), "utf8"));   /* book-read-ok: the live extract, copied and moved */
    ext.ledger.STATED_STOCK = (+ext.ledger.STATED_STOCK || 0) + 1000;
    const file = join(dir, "ledger.json");
    writeFileSync(file, J(ext));
    /* the timeout is a hang guard: a gate that passes this check goes on to every other, about a minute */
    const r = spawnSync(process.execPath, [join(REPO, "tools", "gate.mjs")], { cwd: REPO, encoding: "utf8", env: liveEnv({ SALT_EXTRACT: file }), timeout: 300000 });
    const out = String(r.stdout || "");
    ok(r.status === 1 && /FAIL  ledger\/ledger\.json is not the extract of ledger\/book\.json \(STATED_STOCK\)/.test(out)
      && /booksync\.mjs --sync, then node tools\/ledger\.mjs/.test(out) && !/the workflows parse/.test(out) && /GATE FAILED after/.test(out),
      "E4: the gate stops at a stale extract, names the key and the two commands, and runs nothing after it: " + J({ status: r.status, out: out.trim().split("\n").slice(-3) }));
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
