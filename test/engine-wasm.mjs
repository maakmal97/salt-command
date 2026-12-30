/* test/engine-wasm.mjs: THE ONE LOADER OF THE ENGINE (engine/wasm.mjs) and the binaries it loads (docs/plan-engine-rust.html). engine/pinned.mjs, the
 * first module written in Rust, stands here for all thirteen.
 *   W1  a face is what the crate exports of its module, by name, and another name asked of it is refused there and then; what cannot cross is refused by
 *       the export and the kind of thing it was, never by a word of it
 *   W2  every party code in the book, each pinned code with what sits under it, and the edges are answered by the rule
 *   W4  the binaries and the crate's sources are the lock's, read with no Rust installed; CI runs the crate's own tests on both their builds, and a break of
 *       the crate is proved by a test that failed and by nothing else; that job installs no package, and what it runs starts without one
 *   W5  the Workers import the compiled module, every other runtime reads the file
 *   W6  what the crate's tables and its list of words are written by refuses what the engine would read otherwise than the source says it
 *   R3  the crate's numbers, dates, text and JSON are Node's
 *   R4  the page's build answers as the Workers' does on changed books, and every function of the engine has a recipe or a recorded call
 * Proved red by test/engine-wasm.mutations.json, engine-r3.mutations.json and engine-r4.mutations.json, some of whose needles are in the crate itself
 * (tools/section.mjs builds a lane's binary for them). Invented codes only. */
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { FROZEN_BOOK } from "./frozen.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export async function run({ ok }) {
  const W = await import("../engine/wasm.mjs");
  const { isPinned, PINNED_CODES } = await import("../engine/pinned.mjs");
  const { markOf } = await import("../engine/oneoff.mjs"), { sortBook } = await import("../engine/sort.mjs"), POSITION = (await import("../engine/position.mjs")).default;
  const { lockFaults, ASKED, TESTS, askedSaid, testsOf, testSaid } = await import("../tools/wasm.mjs");
  const threw = (f) => { try { return ["gave", f()]; } catch (e) { return e.message; } };

  /* W1 */
  const face = W.faces("pinned"), none = W.faces("nowhere");
  ok(W.made() && Object.keys(face).sort().join() === "PINNED_CODES,isPinned" && W.exported().filter((n) => n.startsWith("pinned.")).length === 2 && threw(() => face.isPined) === "engine: no such export: isPined"
    && Object.keys(none).length === 0 && threw(() => { const { gone } = none; return gone; }) === "engine: no such export: gone", "W1 a module's face holds what the crate exports of it, and a name the crate has not is refused where it is asked for: " + Object.keys(face));
  const faced = [POSITION, (await import("../engine/pricing.mjs")).default, (await import("../engine/snapshot.mjs")).default].map((E) => threw(() => E.nowhere));
  ok(faced.join() === Array(3).fill("engine: no such export: nowhere").join(), "W1 and so it is of the three faces that are handed on whole: " + faced);
  const SECRET = "ZZ1-SECRET", loop = { side: "under", by: 1, who: SECRET }; loop.self = loop;
  const holed = [SECRET]; holed.length = 2;
  const named = [SECRET]; named.note = SECRET;
  class Row { constructor() { this.customer = SECRET; } }
  const lost = [() => markOf(loop, "w"), () => markOf({ side: "under", by: holed }, "w"), () => markOf({ side: "under", by: named }, "w"), () => markOf(new Row(), "w"), () => markOf({ [Symbol(SECRET)]: 1 }, "w"),
    () => sortBook({ purchases: [], sales: loop }), () => POSITION.ovKey({ customer: { valueOf: 1 }, date: SECRET, total: 1 })].map(threw);
  ok(JSON.stringify(lost) === JSON.stringify(["oneoff.markOf: not carried: a cycle", "oneoff.markOf: not carried: a list with a hole, or a key of its own on what has none", "oneoff.markOf: not carried: a list with a hole, or a key of its own on what has none",
    "oneoff.markOf: not carried: an object that is not plain", "oneoff.markOf: not carried: an object with a hidden key", "sort.sortBook: not carried: a cycle", "position.ovKey: not carried: an object's own word for itself"].map((t) => "engine " + t)),
    "W1 what cannot cross, and what the engine gives up on its way, is refused by its export and its kind, never by a word of it: " + JSON.stringify(lost));

  /* W2 */
  const under = (c) => typeof c === "string" && PINNED_CODES.some((p) => c === p || c.startsWith(p + "-"));
  const codes = new Set();
  JSON.stringify(JSON.parse(readFileSync(FROZEN_BOOK, "utf8")), (k, v) => { if (typeof v === "string" && /^[A-Z]{2}\d-[A-Z]{3}/.test(v)) codes.add(v); return v; });
  for (const p of PINNED_CODES) for (const t of [p, p + "-R", p + "-2-XYZ", p + "X", p.slice(0, -1), p.toLowerCase(), " " + p, p + "-", p + "-\uD800", "\u00e9" + p]) codes.add(t);
  const cases = [...codes, "", "-", "CJ4", null, undefined, 7, {}, ["CJ4-OKR"]], wrong = cases.filter((c) => isPinned(c) !== under(c));
  ok(PINNED_CODES.length >= 4 && Object.isFrozen(PINNED_CODES) && cases.length > 60 && wrong.length === 0 && cases.filter(under).length >= PINNED_CODES.length * 4,
    `W2 a code is pinned where it is one of the list or stands under one, on ${cases.length} codes, the book's and the edges: ` + JSON.stringify(wrong.slice(0, 5)));

  /* W4: the binary is its crate, read with no Rust installed; W5: the Workers take the module by import, Node reads the file */
  const faults = process.env.SALT_CRATE_LANE === "1" ? [] : lockFaults();
  ok(faults.length === 0, "W4 engine-rs/pkg/salt_engine.wasm and its sources are tools/wasm.lock.json's" + (faults.length ? ": " + faults.join("; ") : ""));
  /* the crate's own tests are CI's to run, where the compiler is: on the build as it ships, and with whatever is given back written over at once */
  const ci = readFileSync(resolve(REPO, ".github/workflows/ci.yml"), "utf8"), said4 = [
    testSaid(0, "running 4 tests\n\ntest result: ok. 4 passed; 0 failed"), testSaid(101, "running 4 tests\n\ntest result: FAILED. 3 passed; 1 failed\nerror: test failed, to rerun pass `--lib`"),
    testSaid(101, "running 5 tests\nerror: test failed, to rerun pass `--lib`\n\nCaused by:\n  process didn't exit successfully (signal: 11, SIGSEGV)"), testSaid(null, "running 4 tests\n\nit never ended\n"),
    testSaid(101, "error[E0425]: cannot find value\nerror: could not compile `salt-engine` (lib test)"), testSaid(0, "running 0 tests\n\ntest result: ok. 0 passed; 0 failed")];
  const loud4 = [askedSaid(0, "13501 calls (1285 of them recorded ones) of 408 functions"), askedSaid(1, "13501 calls\nDIFF round 0 (seed 1) rid.ridNum"), askedSaid(null, "\nit never ended\n"), askedSaid(1, "Error: Command failed: cargo build"), askedSaid(0, "0 calls")];
  ok(/^ +run: node tools\/wasm\.mjs --tests$/m.test(ci) && JSON.stringify(TESTS) === '[[],["loud"]]', "W4 CI runs the crate's own tests as it ships and with what is given back written over: " + JSON.stringify(TESTS));
  ok(said4.join() === "green,red,red,red,nothing,nothing" && JSON.stringify([testsOf({}), testsOf({ ships: true }), testsOf({ asked: true })]) === '[[["loud"]],[[]],[["asked"]]]', "W4 a break of the crate is proved by a test that failed, fell over or never ended, and by nothing else: " + said4);
  ok(loud4.join() === "green,red,red,nothing,nothing" && ASKED.length === 1, "W4 and so is one of what a module gives back too soon, by an export the engine built loud answers otherwise: " + loud4);
  /* the job installs no package: what it runs is started where none stands, the tool and the asking it starts */
  const far = mkdtempSync(join(tmpdir(), "salt-bare-")), starts = [];
  try {
    mkdirSync(join(far, "tools"));
    for (const f of readdirSync(join(REPO, "tools")).filter((f) => f.endsWith(".mjs"))) copyFileSync(join(REPO, "tools", f), join(far, "tools", f));
    for (const f of ["wasm.mjs", "engine-fuzz.mjs"]) starts.push(await import(pathToFileURL(join(far, "tools", f)).href).then(() => "starts", (e) => String(e.message).split(" imported from")[0]));
  } finally { rmSync(far, { recursive: true, force: true }); }
  ok(starts.join() === "starts,starts", "W4 CI's job for the crate installs no package, and what it runs starts without one: " + starts.join("; "));
  const pkg = JSON.parse(readFileSync(resolve(REPO, "package.json"), "utf8"));
  const cond = pkg.imports && pkg.imports["#salt-engine-binary"];
  const workerFile = cond && cond.workerd && readFileSync(resolve(REPO, cond.workerd), "utf8");
  ok(cond && Object.keys(cond)[0] === "workerd" && /^import \w+ from "\.\.\/engine-rs\/pkg\/salt_engine\.wasm";$/m.test(workerFile || "") && cond.default === "./engine/wasm-binary.node.mjs",
    "W5 the Workers' condition comes first and imports the compiled module statically; every other runtime reads the file");

  /* W6 */
  const { written } = await import("../tools/rulesync.mjs"), { named: words6 } = await import("../tools/words.mjs");
  const rules6 = ["{ a: 1, b: 'x' + 'y' }", "{ a: 1, a: 2 }", "{ a: 1 + 2 }", "{ a: 1e21 }", "{ a: later }", "{ ['a']: 1 }"].map((t) => threw(() => /^pub static A: .*$/m.exec(written(`const A = ${t};\nconst ALL = { A };\nexport default ALL;\n`))[0]));
  ok(JSON.stringify(rules6) === JSON.stringify([["gave", 'pub static A: js::Table = js::Table::of(|| obj! { a: 1.0, b: cat!["x", "y"] });'], ...["a key met twice in one table: JavaScript keeps the last, the engine the first: a: 2", "only words are joined: 1", "a figure in a form not known: 1e21",
    "no table above it has that name: later", "a key worked out: ['a']"].map((t) => "engine/rules.mjs:1: " + t)]), "W6 the engine's table is what the module's says in words and figures, and one that says more, or a key twice, is refused with its line: " + JSON.stringify(rules6));
  const dir = mkdtempSync(join(tmpdir(), "salt-words-"));
  try {
    for (const d of ["rt", "port"]) mkdirSync(join(dir, "engine-rs", "src", d), { recursive: true });
    const exports = (...lines) => { writeFileSync(join(dir, "engine-rs", "src", "port", "mod.rs"), `pub static EXPORTS: &[Export] = &[\n${lines.map((l) => `    (${l}),\n`).join("")}];\n`); return threw(() => words6(dir)); };
    const one = '"a.one", 1, |a| js::arg(a, 0).get(k::qty)', two = (n) => `"a.two", ${n}, |a| two(js::arg(a, 0), js::arg(a, 1))`, said6 = [exports(one, two(2), '"b.byHand", 5, crate::hand::byHand')[0], exports(one, one), exports(two(1)), exports(two(3))];
    ok(JSON.stringify(said6) === JSON.stringify(["gave", "port/mod.rs: a.one stands twice among the exports, and the last would answer for both", "port/mod.rs: a.two says 1 arguments and reads 2", "port/mod.rs: a.two says 3 arguments and reads 2"]),
      "W6 an export stands once in the crate's list, with as many arguments as its line reads, for no more are handed over: " + JSON.stringify(said6));
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

/* the foundations against Node on a short run of tools/jsnum-fuzz.mjs, and the book's round trip over what history
   the clone holds (a shallow clone holds a few; the laptop's, every version). The long run, ten million values in UTC and in KL, is by
   hand: its figures and the ten mutations it caught are in docs/engine-port/r3.md. */
export async function runR3({ ok }) {
  const { spawnSync } = await import("node:child_process");
  const r = spawnSync(process.execPath, [resolve(REPO, "tools", "jsnum-fuzz.mjs"), "--n", "60000", "--seed", "1215", "--books"], { cwd: REPO, encoding: "utf8", timeout: 170000 });
  const said = (r.stdout || "") + (r.stderr || "");
  const books = /books: (\d+) \(\d+ in git history\), (\d+) written back/.exec(said);
  ok(r.status === 0 && !/DIFF /.test(said), "R3 toFixed, String, unary plus, Math.round, max, min, Date.parse, toISOString, string order and JSON agree with Node on 60,000 values" + (r.status ? ": " + said.split("\n").filter((l) => /DIFF|Error/.test(l)).slice(0, 3).join(" | ") : ""));
  ok(books && +books[1] >= 2 && books[1] === books[2], "R3 every book the clone holds is read and written back by the crate as JSON.stringify writes it" + (books ? ` (${books[2]} of ${books[1]})` : ""));
}

/* tools/engine-fuzz.mjs on the frozen book, changed at random: the engine the page carries, another build of the crate asked by the same road, beside the one the
   Workers run. A recipe for every function is what a change of the engine is compared by (--against), so one with none fails here. */
export async function runR4({ ok }) {
  const { fuzz } = await import("../tools/engine-fuzz.mjs"), { functions, pageBuild } = await import("../tools/engine-sides.mjs");
  const all = await functions(), page = await pageBuild(), res = await fuzz({ other: page, rounds: 3, seed: 1215, bookFile: FROZEN_BOOK });
  ok(all.length > 400 && res.missing.length === 0, "R4 every function of the engine has a fuzz recipe or a recorded call: " + (res.missing.length ? "none for " + res.missing.join(", ") : all.length));
  /* two builds that both say a call is not carried are alike and have answered nothing. A value changed at random may be such a one: a handful in ten thousand */
  ok(res.asked.length > 250 && res.calls > 10000 && res.recorded > 2000 && res.changed >= 2 * 6 && res.none < res.calls / 1000 && res.faults.length === 0,
    `R4 the page's build answers as the Workers' on ${res.calls} calls of ${res.asked.length} functions over ${res.rounds} books, with ${res.changed} values of the books changed and ${res.recorded} recorded calls among them, ${res.none} carried by neither` + (res.faults.length ? ": " + res.faults[0] : ""));
  /* a side that is wrong in one thing: what it gives, what it throws, what it writes in what it was handed */
  const { txPaid } = page.position.default, crooked = { gives: ["txPaid", () => 1], throws: ["txPaid", () => { throw new Error("half way"); }], writes: ["txPaid", (t) => { const r = txPaid(t); if (t) t.seen = 1; return r; }] };
  const told = {};
  for (const [how, [name, f]] of Object.entries(crooked)) told[how] = (await fuzz({ other: { ...page, position: { default: { ...page.position.default, [name]: f } } }, rounds: 1, seed: 1215, bookFile: FROZEN_BOOK, only: /^position\.txPaid$/, most: 1 })).faults.map((x) => x.split(",")[0]);
  ok(Object.keys(crooked).every((how) => told[how].length > 0 && /position\.txPaid$/.test(told[how][0])), "R4 and one that gives, throws or writes otherwise is told of: " + JSON.stringify(Object.entries(told).map(([how, f]) => [how, f.length, f[0]])));
}
