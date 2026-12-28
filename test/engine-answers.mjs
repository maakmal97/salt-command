#!/usr/bin/env node
/* test/engine-answers.mjs: WHAT THE ENGINE ANSWERS, ON RECORD (docs/engine-port/engine-rs.md, The proofs).
 *
 * R4 and the days of test/engine-twin.mjs ask two builds of one source, or one engine by two roads: a wrong answer that both give is told by nobody there. Here what is
 * answered is held to what was answered, by the sums test/fixtures/engine-answers.json holds, one an export and one a road of the booking law:
 *
 *   A1  every constant, and every function on the frozen book, on that book seventy days on with its market running, and on both with values changed: by its recipe, by its
 *       recorded calls, by those damaged, and with nothing at all, a null, a figure or a word where an object is looked for. In a sum is what the call gave or threw, what it
 *       left in what it was handed and what it asked of the caller's functions; one more says what all of them left of the books they were asked of. What reads the clock by
 *       itself is asked again at the last instant of a day in Kuala Lumpur and at the first of the next. No recorded call is one the engine will not carry
 *   A2  two hundred days of booking made up at random, half of them odd, by every road there is to the law
 *
 * Most recorded calls (test/fixtures/engine-calls.json) come from the suite and the Desk's own pages. The rest were found by breaking the port a little at a time, thousands of
 * ways (a condition turned, a figure a step on, a word misspelt, a statement left out), and keeping for each the least call that told it.
 *
 * The sums are those the JavaScript gave, which the engine was written from, asked the same by this file before it went. A rule changed on purpose moves the sums of its own
 * functions and of those that ask them, and no other's:
 *
 *   node test/engine-answers.mjs --write                             takes them anew and names each that moved, which goes in the change beside the rule
 *   node test/engine-answers.mjs --against <revision or folder>      says which of another engine's are others (SALT_ENGINE=js, and one that still has its JavaScript answers by it)
 *   node tools/engine-fuzz.mjs --against <revision> --only <name>    shows the calls
 *
 * Red under its own mutations (test/engine-answers.mutations.json). */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { frozenBook, laterBook } from "./frozen.mjs";
import { answers } from "../tools/engine-fuzz.mjs";
import { bookerIn, lawAnswers } from "../tools/engine-days.mjs";
import { REPO, engineIn, folderOf } from "../tools/engine-sides.mjs";

const KEPT = resolve(REPO, "test", "fixtures", "engine-answers.json"), kept = () => JSON.parse(readFileSync(KEPT, "utf8"));
/* asked as the suite asks everything (SALT_ENGINE_STRICT), so a call that is not carried says nothing to the log: it is in the sum */
const taken = async (folder = null) => {
  const strict = globalThis.SALT_ENGINE_STRICT;
  globalThis.SALT_ENGINE_STRICT = "1";
  try { return { A1: await answers({ of: folder && (await engineIn(folder)), books: [frozenBook(), laterBook(70)] }), A2: lawAnswers({ of: folder && (await bookerIn(folder)) }) }; } finally { globalThis.SALT_ENGINE_STRICT = strict; }
};
const parted = (a, b) => Object.keys({ ...a, ...b }).filter((n) => a[n] !== b[n]);

export async function run({ ok }) {
  const was = kept(), now = await taken(), moved = Object.fromEntries(["A1", "A2"].map((k) => [k, parted(was[k], now[k].sums)]));
  const say = (k) => (moved[k].length ? ". Not so of " + moved[k].map((n) => n + (was[k][n] ? "" : " (none on record: --write)")).join(", ") : "");
  ok(now.A1.asked > 400 && now.A1.calls > 40000 && !moved.A1.length, `A1 what ${now.A1.asked} functions answer over ${now.A1.calls} calls, and what each constant is, is what is on record` + say("A1"));
  ok(now.A1.turned === 0, "A1 and none of the recorded calls is one the engine will not carry: " + now.A1.turned);
  ok(now.A2.entries > 500 && !moved.A2.length, `A2 and so is what the booking law makes of ${now.A2.entries} entries made up at random` + say("A2"));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const at = process.argv.indexOf("--against"), folder = at > 0 ? folderOf(process.argv[at + 1]) : null, write = process.argv.includes("--write");
  if (!folder && !write) { console.log("--write or --against <revision or folder>: test/engine-answers.mjs says what each does"); process.exit(1); }
  const its = Object.fromEntries(Object.entries(await taken(folder)).map(([k, r]) => [k, r.sums])), was = (() => { try { return kept(); } catch { return { A1: {}, A2: {} }; } })(), moved = ["A1", "A2"].flatMap((k) => parted(was[k], its[k]));
  console.log((folder ? "others there than on record: " : "moved: ") + (moved.join(", ") || "none"));
  if (write) writeFileSync(KEPT, JSON.stringify(its, null, 1) + "\n");
  process.exit(write || !moved.length ? 0 : 1);
}
