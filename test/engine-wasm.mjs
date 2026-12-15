/* test/engine-wasm.mjs: R0 OF THE RUST PLAN (docs/plan-engine-rust.html; 15 Dec 2026). engine/pinned.mjs answered by the crate
   engine-rs through the one loader, engine/wasm.mjs, under its switch. Proved red by test/engine-wasm.mutations.json, one of whose
   needles is in the crate itself (tools/section.mjs rebuilds a lane's binary for it). */
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export async function run({ ok }) {
  const W = await import("../engine/wasm.mjs");
  const { isPinned, PINNED_CODES } = await import("../engine/pinned.mjs");
  const { lockFaults } = await import("../tools/wasm.mjs");
  const was = { mode: globalThis.SALT_ENGINE, strict: globalThis.SALT_ENGINE_STRICT };
  const put = (mode, strict) => { globalThis.SALT_ENGINE = mode; globalThis.SALT_ENGINE_STRICT = strict; };
  try {
    /* W1: unset is js, the engine of record, and the compiled module is not even made */
    put(undefined, undefined);
    const envSet = typeof process !== "undefined" && process.env.SALT_ENGINE;
    if (!envSet) {
      ok(W.engineMode("A") === "js" && W.engineMode("B") === "js", "W1 the switch unset reads js for every group");
      const before = W.made();
      isPinned("CJ4-OKR"); isPinned("nothing");
      ok(!before && !W.made(), "W1 at js, a call to isPinned never instantiates the compiled engine");
    }
    put("A=both,B=js");
    ok(W.engineMode("A") === "both" && W.engineMode("B") === "js" && W.engineMode("C") === "js", "W1 a per-group switch names each group, and a group it does not name reads js");
    put("wasm-ish");
    ok(W.engineMode("A") === "js", "W1 a value the switch does not know reads js");

    /* W2: every party code in the book, each pinned code and what sits under it, and the edges, answered the same by both bodies */
    const { FROZEN_BOOK } = await import("./frozen.mjs");
    const book = JSON.parse(readFileSync(FROZEN_BOOK, "utf8"));
    const codes = new Set();
    JSON.stringify(book, (k, v) => { if (typeof v === "string" && /^[A-Z]{2}\d-[A-Z]{3}/.test(v)) codes.add(v); return v; });
    for (const p of PINNED_CODES) for (const t of [p, p + "-R", p + "-2-XYZ", p + "X", p.slice(0, -1), p.toLowerCase(), " " + p, p + "-", p + "-\uD800", "é" + p]) codes.add(t);
    const cases = [...codes, "", "-", "CJ4", null, undefined, 7, {}, ["CJ4-OKR"]];
    put("both", "1");
    let thrown = null;
    try { for (const c of cases) isPinned(c); } catch (e) { thrown = e.message; }
    ok(thrown === null && Object.keys(W.differences()).length === 0, `W2 the compiled isPinned answers as the JavaScript on ${cases.length} codes, the frozen book's and the edges${thrown ? ": " + thrown : ""}`);
    put("wasm");
    const rustSays = cases.map((c) => isPinned(c));
    put("js");
    const jsSays = cases.map((c) => isPinned(c));
    ok(JSON.stringify(rustSays) === JSON.stringify(jsSays) && rustSays.filter(Boolean).length >= PINNED_CODES.length * 4, "W2 at wasm alone the compiled body gives the same answers, and finds every pinned code and those under it");
    ok(W.made(), "W2 a call at both or wasm made the compiled engine");

    /* W3: both catches a difference: it throws under strict, counts without, answers with the JavaScript, and compares a changed argument */
    const wrong = W.switched("A", "test.wrong", (x) => x + 1, (x) => x + 2);
    put("both", "1");
    let caught = null;
    try { wrong(1); } catch (e) { caught = e.message; }
    ok(caught && /engine test\.wrong: JavaScript gave 2/.test(caught), "W3 at both, strict, a different answer throws and names the export");
    put("both", "0");
    const before = (W.differences()["test.wrong"] || 0);
    ok(wrong(1) === 2 && W.differences()["test.wrong"] === before + 1, "W3 at both, not strict, the JavaScript answers and the difference is counted");
    const writes = W.switched("A", "test.writes", (o) => { o.n = 1; return 0; }, (o) => 0);
    const n0 = W.differences()["test.writes"] || 0;
    writes({});
    ok(W.differences()["test.writes"] === n0 + 1, "W3 at both, an argument changed by one body and not the other is a difference");
    const same = W.switched("A", "test.same", (o) => { o.n = 1; return { a: 1, b: 2 }; }, (o) => { o.n = 1; return { a: 1, b: 2 }; });
    const keyOrder = W.switched("A", "test.order", () => ({ a: 1, b: 2 }), () => ({ b: 2, a: 1 }));
    const s0 = W.differences()["test.same"] || 0, k0 = W.differences()["test.order"] || 0;
    same({}); keyOrder();
    ok((W.differences()["test.same"] || 0) === s0 && W.differences()["test.order"] === k0 + 1, "W3 the comparison is the printed text: the same change agrees, the same keys in another order do not");
    const fnArg = W.switched("A", "test.fnarg", (o) => typeof o.f, (o) => "never asked");
    put("both", "0");
    const nc0 = W.differences()["test.fnarg not compared"] || 0;
    let quiet; try { quiet = fnArg({ f: () => 1 }); } catch (e) { quiet = "threw " + e.message; }
    const nc1 = W.differences()["test.fnarg not compared"];
    put("both", "1");
    let loud = null; try { fnArg({ f: () => 1 }); } catch (e) { loud = e.message; }
    ok(quiet === "function" && nc1 === nc0 + 1 && /engine test\.fnarg: an argument cannot be copied/.test(loud || ""),
      "W3 an argument the comparison cannot copy gets the JavaScript's answer, counted as not compared, and strict names it");
    const thrower = W.switched("A", "test.throws", () => { throw new Error("refused: no"); }, () => { throw new Error("refused: no"); });
    let tj = null; try { thrower(); } catch (e) { tj = e.message; }
    ok(tj === "refused: no" && !W.differences()["test.throws"], "W3 the same refusal from both is no difference, and the JavaScript's is thrown");

    /* W4: the binary is its crate, read with no Rust installed; W5: the Workers take the module by import, Node reads the file */
    const faults = process.env.SALT_CRATE_LANE === "1" ? [] : lockFaults();
    ok(faults.length === 0, "W4 engine-rs/pkg/salt_engine.wasm and its sources are tools/wasm.lock.json's" + (faults.length ? ": " + faults.join("; ") : ""));
    const pkg = JSON.parse(readFileSync(resolve(REPO, "package.json"), "utf8"));
    const cond = pkg.imports && pkg.imports["#salt-engine-binary"];
    const workerFile = cond && cond.workerd && readFileSync(resolve(REPO, cond.workerd), "utf8");
    ok(cond && Object.keys(cond)[0] === "workerd" && /^import \w+ from "\.\.\/engine-rs\/pkg\/salt_engine\.wasm";$/m.test(workerFile || "") && cond.default === "./engine/wasm-binary.node.mjs",
      "W5 the Workers' condition comes first and imports the compiled module statically; every other runtime reads the file");
  } finally {
    /* the test's own exports leave the registry, so a later section in the same shard (R4's fuzz) sees only the engine's */
    for (const n of [...W.registered.keys()]) if (n.startsWith("test.")) W.registered.delete(n);
    put(was.mode, was.strict);
    if (was.mode === undefined) delete globalThis.SALT_ENGINE;
    if (was.strict === undefined) delete globalThis.SALT_ENGINE_STRICT;
  }
}

/* R3 (15 Dec 2026): the foundations against Node on a short run of tools/jsnum-fuzz.mjs, and the book's round trip over what history
   the clone holds (a shallow clone holds a few; the laptop's, every version). The long run, ten million values in UTC and in KL, is by
   hand: its figures and the ten mutations it caught are in docs/engine-port/r3.md. */
export async function runR3({ ok }) {
  const { spawnSync } = await import("node:child_process");
  const r = spawnSync(process.execPath, [resolve(REPO, "tools", "jsnum-fuzz.mjs"), "--n", "60000", "--seed", "1215", "--books"], { cwd: REPO, encoding: "utf8", timeout: 170000 });
  const said = (r.stdout || "") + (r.stderr || "");
  const books = /books: (\d+) \(\d+ in git history\), (\d+) written back/.exec(said);
  ok(r.status === 0 && !/DIFF /.test(said), "R3 toFixed, String, unary plus, Math.round, max, min, log, Date.parse, toISOString, string order and JSON agree with Node on 60,000 values, and pow within one unit in the last place" + (r.status ? ": " + said.split("\n").filter((l) => /DIFF|Error/.test(l)).slice(0, 3).join(" | ") : ""));
  ok(books && +books[1] >= 2 && books[1] === books[2], "R3 every book the clone holds is written back by the crate as renderBook writes it" + (books ? ` (${books[2]} of ${books[1]})` : ""));
}

/* R4 (15 Dec 2026): tools/engine-fuzz.mjs on the frozen book, changed at random, drives every export under the switch at both, strict;
   an export under the switch with no recipe fails it. The suite under both is npm run test:both (tools/suite-both.mjs). */
export async function runR4({ ok }) {
  const { FROZEN_BOOK } = await import("./frozen.mjs");
  const { fuzz } = await import("../tools/engine-fuzz.mjs");
  const was = { mode: globalThis.SALT_ENGINE, strict: globalThis.SALT_ENGINE_STRICT };
  let res;
  try { res = await fuzz({ rounds: 30, seed: 1215, bookFile: FROZEN_BOOK }); }
  finally {
    if (was.mode === undefined) delete globalThis.SALT_ENGINE; else globalThis.SALT_ENGINE = was.mode;
    if (was.strict === undefined) delete globalThis.SALT_ENGINE_STRICT; else globalThis.SALT_ENGINE_STRICT = was.strict;
  }
  ok(res.missing.length === 0 && res.registered.includes("pinned.isPinned"), "R4 every export under the switch has a fuzz recipe" + (res.missing.length ? ": none for " + res.missing.join(", ") : ""));
  ok(res.calls > 1000 && res.changed >= 29 * 6 && res.faults.length === 0, `R4 the two engines agree on ${res.calls} calls over 30 books with ${res.changed} values changed` + (res.faults.length ? ": " + res.faults[0] : ""));
  const pkg = JSON.parse(readFileSync(resolve(REPO, "package.json"), "utf8"));
  const both = readFileSync(resolve(REPO, "tools", "suite-both.mjs"), "utf8");
  ok(pkg.scripts["test:both"] === "node tools/suite-both.mjs" && /SALT_ENGINE: "both", SALT_ENGINE_STRICT: "1"/.test(both) && /tools", "suite-split\.mjs"/.test(both),
    "R4 npm run test:both is the suite's own runner with both engines, strict");
}
