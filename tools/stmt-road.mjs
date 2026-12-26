#!/usr/bin/env node
/* tools/stmt-road.mjs: WHICH ROAD A CUSTOMER'S LIVE STATEMENT TAKES, READ AND MOVED (docs/plan-statement-on-read.md).
 *
 * One row in D1, stmt_road (migrations/0027): kv, shadow or cloud, and the usernames the cloud road is kept to while it is tried. With no
 * flag this reads the row and the comparison's tally and says whether the gate holds. It writes only when asked:
 *
 *   node tools/stmt-road.mjs                               the row, the tally, the gate
 *   node tools/stmt-road.mjs --shadow                      the Desk builds each statement beside the old road, and serves none
 *   node tools/stmt-road.mjs --go "<his words>" [--only <username,...>] [--early]
 *                                                          the Desk serves it, to those accounts or to everyone. Refused before the gate holds,
 *                                                          unless his words are for going early and --early says so
 *   node tools/stmt-road.mjs --back                        the old road, at once
 *
 * THE GATE: MOVES_WANTED moves of the Book in a row, each compared with no difference (his words, 27 Dec 2026: "I don't want to wait 7 days. 7
 * instance is good enough"). The same revision compared twice is one move, and a run on kv is none: the count is of the trial, with the Desk
 * building each statement on real opens too. `--go` keeps his words and the moment in the tally. A write is read back, and one that does not read back is a failure.
 * Backing out needs no gate, no deploy and no words. */
import { wrangler as runWrangler } from "./cloudflare.mjs";
import { d1Rows, commandArgs, sqlText } from "./d1json.mjs";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export const ROADS = ["kv", "shadow", "cloud"], MOVES_WANTED = 7;
export const TALLY_KEY = "stmt-compare";
const USER_RE = /^[23456789abcdefghjkmnpqrstvwxyz]{4}-[23456789abcdefghjkmnpqrstvwxyz]{4}$/;
const wrangler = (args) => runWrangler(args, { quiet: true });

/** the row: {mode, only} or {error}; a store with no table reads kv, as the Worker reads it */
export function readRoad(run = wrangler) {
  const r = d1Rows(run(["d1", "execute", "salt_ledger", "--remote", "--json", ...commandArgs("SELECT mode, only_users FROM stmt_road WHERE one=1")]));
  if (r.error) return /no such table/i.test(r.error) ? { mode: "kv", only: "", why: "no stmt_road table yet" } : { error: r.error };
  const row = r.rows[0];
  return row && ROADS.includes(row.mode) ? { mode: row.mode, only: String(row.only_users || "") } : { error: "stmt_road holds no row this tool knows" };
}
/** the row moved and read back: {mode, only} or {error} */
export function setRoad(mode, only = "", run = wrangler) {
  if (!ROADS.includes(mode)) return { error: "no such road: " + mode };
  const w = d1Rows(run(["d1", "execute", "salt_ledger", "--remote", "--json", ...commandArgs("UPDATE stmt_road SET mode=" + sqlText(mode) + ", only_users=" + sqlText(only) + " WHERE one=1")]));
  if (w.error) return { error: w.error };
  const now = readRoad(run);
  return now.error ? now : now.mode === mode && now.only === only ? now : { error: "the row reads " + now.mode + " after it was set to " + mode };
}
/** the comparison's tally from the Desk's store, or null with none kept (a failed read is {error}) */
export function readTally(run = wrangler) {
  const r = run(["kv", "key", "get", TALLY_KEY, "--remote", "--binding", "SALT_QUEUE"]);
  if (r.code !== 0) return / - 404:|not found/i.test(r.out) ? null : { error: "the tally did not read" };
  try { const t = JSON.parse(r.out.slice(r.out.indexOf("{"), r.out.lastIndexOf("}") + 1)); if (t && typeof t === "object") return t; } catch (e) { /* said below */ }
  return { error: "the tally did not read" };
}
/** the tally written: false when the store did not take it */
export function keepTally(t, run = wrangler) {
  const dir = mkdtempSync(join(tmpdir(), "salt-compare-")), f = join(dir, "tally.json");
  try { writeFileSync(f, JSON.stringify(t)); return run(["kv", "key", "put", TALLY_KEY, "--path", f, "--remote", "--binding", "SALT_QUEUE"]).code === 0; }
  finally { rmSync(dir, { recursive: true, force: true }); }
}
/** what still stands between the tally and the gate, in words; [] when it holds */
export function gateWants(t) {
  if (!t || t.error) return ["no compared run is kept yet"];
  const out = t.moves >= MOVES_WANTED ? [] : [(MOVES_WANTED - (t.moves || 0)) + " more move(s) of the Book compared with no difference"];
  if (t.blind && t.blind.faults > 0) out.push("a run that can compare again (" + t.blind.faults + " could not)");
  return out;
}
/** the switch: {ok, said} */
export function move(argv, run = wrangler) {
  const has = (f) => argv.includes(f), after = (f) => { const i = argv.indexOf(f); return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : ""; };
  const asked = ["--shadow", "--go", "--back"].filter(has);
  if (asked.length > 1) return { ok: false, said: "one of --shadow, --go and --back" };
  if (!asked.length) {
    const r = readRoad(run), t = readTally(run), w = gateWants(t);
    return { ok: !r.error, said: "the road is " + (r.error || r.mode + (r.only ? ", for " + r.only.split(/[ ,]+/).length + " account(s)" : "")) + "\n"
      + (t && !t.error ? t.moves + " moves of the Book compared with no difference since " + t.since + ", " + t.runs + " run(s) in all" : "no compared run is kept yet") + "\n"
      + (w.length ? "the gate wants " + w.join(", ") : "the gate holds") };
  }
  if (has("--back")) { const r = setRoad("kv", "", run); return { ok: !r.error, said: r.error || "back on the old road, read back" }; }
  if (has("--shadow")) { const r = setRoad("shadow", "", run); return { ok: !r.error, said: r.error || "in shadow, read back" }; }
  if (!after("--go").trim()) return { ok: false, said: "--go takes his words" };
  const only = has("--only") ? after("--only").split(/[ ,]+/).filter(Boolean) : [];
  if (has("--only") && (!only.length || !only.every((u) => USER_RE.test(u)))) return { ok: false, said: "--only takes usernames" };
  const t = readTally(run), w = gateWants(t);
  if (w.length && !has("--early")) return { ok: false, said: "the gate does not hold yet: it wants " + w.join(", ") };
  const r = setRoad("cloud", only.join(","), run);
  if (r.error) return { ok: false, said: r.error };
  const kept = !(t && t.error) && keepTally({ ...(t || {}), go: { at: new Date().toISOString(), words: after("--go"), only: only.length, early: w.length > 0 } }, run);
  return { ok: true, said: "the Desk serves the live statement" + (only.length ? " to " + only.length + " account(s)" : " to everyone") + ", read back" + (kept ? "" : "; his words were not kept in the tally") };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const r = move(process.argv.slice(2));
  (r.ok ? console.log : console.error)(r.said);
  process.exit(r.ok ? 0 : 1);
}
