/* test/engine-wasm.mjs: THE SWITCH OF THE RUST PLAN (docs/plan-engine-rust.html, D7). engine/pinned.mjs, the first module ported (R0), answered
   by the crate engine-rs through the one loader, engine/wasm.mjs, and what the switch promises at each position. Proved red by
   test/engine-wasm.mutations.json, some of whose needles are in the crate itself (tools/section.mjs rebuilds a lane's binary for them). */
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export async function run({ ok }) {
  const W = await import("../engine/wasm.mjs");
  const { isPinned, PINNED_CODES } = await import("../engine/pinned.mjs");
  const { heldWords, markOf } = await import("../engine/oneoff.mjs");
  const { recvOf } = await import("../engine/expect.mjs");
  const { sortBook } = await import("../engine/sort.mjs");
  const { lockFaults, TESTS, testsOf, testSaid } = await import("../tools/wasm.mjs");
  const was = { mode: globalThis.SALT_ENGINE, strict: globalThis.SALT_ENGINE_STRICT };
  const put = (mode, strict) => { globalThis.SALT_ENGINE = mode; globalThis.SALT_ENGINE_STRICT = strict; };
  const kept = new Map(W.registered);
  /* one of the engine's exports with another JavaScript body in place of its own, so that the two engines differ where this says */
  const probe = (name, body, law) => { const [module, key] = name.split("."); return W.twin("A", module, { [key]: body }, law ? { [key]: law } : {})[key]; };
  const n = (name) => W.differences()[name] || 0;
  const threw = (f) => { try { f(); return null; } catch (e) { return e.message; } };
  /* what the shadow says to the log while `f` runs */
  const T0 = Date.now, heard = (f) => { const [w, l] = [console.warn, console.log], lines = []; console.warn = console.log = (t) => lines.push(String(t)); try { f(); } finally { console.warn = w; console.log = l; } return lines; };
  try {
    /* W1: with nothing said Node runs the engine that answers in the live Worker (wrangler.jsonc), and at js the compiled module is not even made.
       Asked of fresh processes: here another section may have set the switch, or made the engine */
    const { answering } = await import("../engine/wasm-binary.node.mjs");
    const env = { ...process.env }; delete env.SALT_ENGINE; delete env.SALT_ENGINE_STRICT;
    const asks = (said) => {
      const r = spawnSync(process.execPath, ["--input-type=module", "-e", 'const W = await import("./engine/wasm.mjs"), { isPinned } = await import("./engine/pinned.mjs"); console.log(JSON.stringify([isPinned("CJ4-OKR"), isPinned("nothing"), W.made(), ...["A", "B", "C"].map(W.engineMode)]))'],
        { cwd: REPO, env: { ...env, ...said }, encoding: "utf8", timeout: 60000 });
      return r.stdout.trim() || r.stderr.slice(0, 200);
    };
    const live = ["A", "B", "C"].map((g) => W.modeIn(answering(readFileSync(resolve(REPO, "wrangler.jsonc"), "utf8")), g)), unsaid = asks({}), js = asks({ SALT_ENGINE: "js" });
    ok(js === '[true,false,false,"js","js","js"]', "W1 the switch at js is js for every group, and a call to isPinned never makes the compiled engine: " + js);
    ok(unsaid === JSON.stringify([true, false, live[0] === "wasm", ...live]) && !live.includes("both"), "W1 with nothing said Node runs what answers in the live Worker, and compares nothing: " + unsaid);
    const configs = ['\t"SALT_ENGINE": "wasm",', '"SALT_ENGINE": "both"', '"SALT_ENGINE": "A=wasm,B=both,C=js"', '// "SALT_ENGINE": "wasm"', "{}"].map(answering);
    ok(JSON.stringify(configs) === '["wasm","js","A=wasm,B=js,C=js","js","js"]', "W1 and reads it off wrangler.jsonc's own line, where both is the JavaScript's answer: " + JSON.stringify(configs));
    put("A=both,B=js");
    ok(W.engineMode("A") === "both" && W.engineMode("B") === "js" && W.engineMode("C") === "js", "W1 a per-group switch names each group, and a group it does not name reads js");
    const odd = ["wasm-ish", "", "A=wasm-ish"].map((said) => { put(said); return W.engineMode("A"); });
    ok(odd.join() === "js,js,js", "W1 a value the switch does not know reads js, and so does an empty one: " + odd);

    /* W2: every party code in the book, each pinned code and what sits under it, and the edges, answered the same by both bodies */
    const { FROZEN_BOOK } = await import("./frozen.mjs");
    const book = JSON.parse(readFileSync(FROZEN_BOOK, "utf8"));
    const codes = new Set();
    JSON.stringify(book, (k, v) => { if (typeof v === "string" && /^[A-Z]{2}\d-[A-Z]{3}/.test(v)) codes.add(v); return v; });
    for (const p of PINNED_CODES) for (const t of [p, p + "-R", p + "-2-XYZ", p + "X", p.slice(0, -1), p.toLowerCase(), " " + p, p + "-", p + "-\uD800", "é" + p]) codes.add(t);
    const cases = [...codes, "", "-", "CJ4", null, undefined, 7, {}, ["CJ4-OKR"]];
    put("both", "1");
    const w2 = threw(() => { for (const c of cases) isPinned(c); });
    ok(w2 === null && n("pinned.isPinned") === 0, `W2 the compiled isPinned answers as the JavaScript on ${cases.length} codes, the frozen book's and the edges${w2 ? ": " + w2 : ""}`);
    put("wasm");
    const rustSays = cases.map((c) => isPinned(c));
    put("js");
    const jsSays = cases.map((c) => isPinned(c));
    ok(JSON.stringify(rustSays) === JSON.stringify(jsSays) && rustSays.filter(Boolean).length >= PINNED_CODES.length * 4, "W2 at wasm alone the compiled body gives the same answers, and finds every pinned code and those under it");
    ok(W.made(), "W2 a call at both or wasm made the compiled engine");

    /* W3: both catches a difference: it throws under strict, counts without, answers with the JavaScript, and compares a changed argument */
    const wrong = probe("oneoff.heldWords", (x) => heldWords(x) + "!");
    put("both", "1");
    const w3 = threw(() => wrong("partner"));
    ok(/^engine oneoff\.heldWords: JavaScript gave .*!/.test(w3 || ""), "W3 at both, strict, a different answer throws and names the export: " + w3);
    put("both", "0");
    const b3 = n("oneoff.heldWords"); let a3; heard(() => { a3 = wrong("partner"); });
    ok(a3.endsWith("!") && n("oneoff.heldWords") === b3 + 1, "W3 at both, not strict, the JavaScript answers and the difference is counted");
    put("both", "1");
    const writes = probe("expect.recvOf", (o) => { const r = recvOf(o); o.seen = 1; return r; });
    ok(/argument object 2: JavaScript left .*seen.*which is as it was/.test(threw(() => writes({ qty: 5 })) || ""), "W3 at both, an argument the JavaScript changed and the Rust did not is a difference");
    put("js"); const rows = () => ({ purchases: [{ date: "2026-01-02" }, { date: "2026-01-01" }], sales: [] }), good = sortBook(rows()); put("both", "1");
    ok(/argument object \d: JavaScript left/.test(threw(() => probe("sort.sortBook", () => good, { changes: true })(rows())) || ""), "W3 and one the Rust changed and the JavaScript did not");
    const order = probe("oneoff.markOf", (o, why) => { const m = markOf(o, why); return Object.fromEntries(Object.entries(m).reverse()); });
    ok(threw(() => markOf({ side: "under", by: 2 }, "w")) === null && /oneoff\.markOf: JavaScript gave/.test(threw(() => order({ side: "under", by: 2 }, "w")) || ""), "W3 the comparison is the printed text: the same keys in another order are a difference");
    /* what cannot cross, and what the compiled engine cannot run: the JavaScript's answer, counted, and named under strict */
    const loop = { side: "under", by: 1 }; loop.self = loop;
    const nc = (name, f) => { put("both", "0"); const a = n(name + " not compared"); let r; heard(() => { try { r = f(); } catch (e) { r = "threw " + e.message; } }); const b = n(name + " not compared"); put("both", "1"); return { r, by: b - a, loud: threw(f) }; };
    const c1 = nc("oneoff.markOf", () => markOf(loop, "w").by), c2 = nc("nowhere.gone", () => probe("nowhere.gone", (x) => x + 1)(1)),
      c3 = nc("position.ovKey", () => probe("position.ovKey", () => "its own")({ customer: { valueOf: 1 }, date: "2026-12-01", total: 1 }));
    ok(c1.r === 1 && c1.by === 1 && /engine oneoff\.markOf: not carried: a cycle/.test(c1.loud || "") && c2.r === 2 && c2.by === 1 && /engine nowhere\.gone: not carried: no such export/.test(c2.loud || "")
      && c3.r === "its own" && c3.by === 1 && /engine position\.ovKey: not carried: an object's own word for itself/.test(c3.loud || ""),
      "W3 a call that cannot cross, that the compiled engine does not know, or that it gives up on its way, gets the JavaScript's answer, counted as not compared, and strict names it: " + JSON.stringify([c1, c2, c3]));
    const t1 = threw(() => sortBook({ purchases: [], sales: 5 }));
    ok(/^recs\.\w+ is not a function$/.test(t1 || ""), "W3 the same refusal from both is no difference, and the JavaScript's is thrown: " + t1);

    /* W6: the live shadow keeps an allowance: with the clock standing still, as a Worker's does while it computes, it stops; what is passed
       over is counted and answered; time gives it back; a first booking is compared whatever has been spent, and a replay is not */
    put("both", "0");
    let now = T0() + 1e9; Date.now = () => now;
    const big = () => ({ side: "under", by: 1, pad: Array.from({ length: 2500 }, (_, i) => ({ i })) }), run6 = (k) => { const a = W.shadowed(); let r = 0; for (let i = 0; i < k; i++) r += markOf(big(), "w").by; const b = W.shadowed(); return [b.compared - a.compared, b.passed - a.passed, r]; };
    let still, spent, later, always, never, beside;
    heard(() => {
      still = run6(20); spent = run6(5); now += 60000; later = run6(20);
      always = W.comparing("always", () => run6(3)); now += 60000; never = W.comparing("never", () => run6(3));
      run6(20); put("both", "1"); run6(20); put("both", "0"); now += 1500; beside = run6(20);
    });
    ok(still[0] >= 3 && still[0] <= 12 && still[1] === 20 - still[0] && still[2] === 20 && spent[0] === 0 && spent[2] === 5 && later[0] === still[0] && JSON.stringify([always, never]) === "[[3,0,3],[0,0,3]]",
      "W6 the live shadow stops at its allowance, answers all the same, and is given it back as time passes: " + JSON.stringify({ still, spent, later, always, never }));
    ok(beside[0] === still[0], "W6 what the suite compares, it does not spend: " + JSON.stringify({ still, beside }));
    Date.now = T0;
    /* and what it says of itself: how many were compared, and a difference by its export and the entry it was found at, never a value */
    const c0 = W.shadowed().compared, next = 10 ** Math.ceil(Math.log10(c0 + 1));
    const lines = heard(() => {
      W.comparing("always", () => wrong("friend"), "2031-01-02T01:00:00.000Z");
      if (next <= 100000) W.comparing("always", () => { for (let i = c0; i < next; i++) heldWords("partner"); });
      W.comparing("never", () => heldWords("partner"), "2031-01-02T02:00:00.000Z");
    });
    ok(lines.some((l) => /^engine both: oneoff\.heldWords differs at entry 2031-01-02T01:00:00\.000Z \(\d+ in this isolate\)$/.test(l)) && (next > 100000 || lines.some((l) => new RegExp("^engine both: " + next + " compared, \\d+ differ, \\d+ not compared, \\d+ passed over \\(this isolate\\)$").test(l))),
      "W6 the log says how many calls were compared, and a difference by export and entry: " + JSON.stringify(lines.slice(0, 4)));
    /* a real booking is counted by its entry's own line; what is replayed under one, and what is compared under none, says nothing */
    const own6 = lines.filter((l) => l.startsWith("engine both: entry "));
    ok(JSON.stringify(own6) === '["engine both: entry 2031-01-02T01:00:00.000Z: 1 compared, 1 differ, 0 not compared"]', "W6 a booking compared says so in one line of its own, by its entry's id: " + JSON.stringify(own6));

    /* W7: at wasm the log is what says that the Rust answers. A booking has its one line; what the JavaScript had to answer is said by the export and
       the kind of thing that could not be handed over, never by a word of it, the first of each export and each hundredth */
    put("wasm", "0");
    const sly = () => probe("oneoff.heldWords", (x) => "the JavaScript's"), names7 = Array.from({ length: 101 }, () => { const l = ["ZZ1-SECRET"]; l.note = "ZZ1-SECRET"; return l; });
    const d7 = W.shadowed().differ;
    let a7;
    const lines7 = heard(() => {
      W.comparing("always", () => heldWords("partner"), "2031-01-02T03:00:00.000Z");
      W.comparing("never", () => heldWords("partner"), "2031-01-02T04:00:00.000Z");
      W.comparing("always", () => { a7 = names7.map((l) => sly()(l)); }, "2031-01-02T05:00:00.000Z");
    });
    ok(a7.length === 101 && a7.every((x) => x === "the JavaScript's") && JSON.stringify(lines7) === JSON.stringify(["engine wasm: entry 2031-01-02T03:00:00.000Z: booked by the Rust, 0 of its calls by the JavaScript",
      ...[1, 100].map((i) => `engine: oneoff.heldWords answered by the JavaScript: a list with a hole, or a key of its own on what has none (${i} in this isolate)`),
      "engine wasm: entry 2031-01-02T05:00:00.000Z: booked by the Rust, 101 of its calls by the JavaScript"]),
      "W7 at wasm a booking says the Rust booked it, and what the JavaScript had to answer is said by its export and its kind, never by a value: " + JSON.stringify(lines7));
    const words7 = [], kind7 = (f) => { words7.push(...heard(() => { try { f(); } catch { /* its own */ } })); };
    kind7(() => probe("position.ovKey", () => "")({ customer: { valueOf: 1 }, date: "ZZ1-SECRET", total: 1 }));
    kind7(() => probe("expect.recvOf", () => 0)({ get qty() { throw new Error("ZZ1-SECRET"); } }));
    ok(words7.length === 2 && words7.every((l) => /^engine: [\w.]+ answered by the JavaScript: [a-z' ]+ \(1 in this isolate\)$/.test(l)) && !/SECRET/.test(words7.join()) && W.shadowed().differ === d7, "W7 nor is what a getter threw, nor a word of the row, and none of it is counted as a difference: " + JSON.stringify([words7, d7, W.shadowed().differ]));

    /* W8: a Worker's log keeps nothing said while it starts, where its clock stands at nought: that waits for the first request, is said there once and in its order. A call that was not
       compared is said by its export and the kind of thing that kept it back, the first and each hundredth, never by a word of it; and how many were compared, at each thousandth */
    put("both", "0");
    const start = (f) => heard(() => { Date.now = () => 0; try { f(); } finally { Date.now = T0; } }), at8 = "2031-01-02T06:00:00.000Z", gone = "nowhere.start" + W.registered.size;
    const quiet = start(() => { W.comparing("always", () => probe(gone, (x) => x)(1)); W.comparing("always", () => wrong("supplier"), at8); }), first8 = heard(() => W.engineFrom({})), then8 = heard(() => W.engineFrom({}));
    ok(quiet.length === 0 && first8.length === 3 && first8[0] === `engine both: ${gone} not compared: no such export (1 in this isolate)` && first8[1].startsWith(`engine both: oneoff.heldWords differs at entry ${at8} (`)
      && first8[2] === `engine both: entry ${at8}: 1 compared, 1 differ, 0 not compared` && then8.length === 0, "W8 what the log would be told while a Worker starts is said by its first request, once and in its order: " + JSON.stringify([quiet, first8, then8]));
    const b8 = n("oneoff.heldWords not compared"), lost8 = heard(() => W.comparing("always", () => { for (const l of names7) sly()(l); }));
    const due8 = Array.from({ length: 101 }, (_, i) => b8 + i + 1).filter((i) => i === 1 || i % 100 === 0);
    ok(due8.length > 0 && JSON.stringify(lost8) === JSON.stringify(due8.map((i) => `engine both: oneoff.heldWords not compared: a list with a hole, or a key of its own on what has none (${i} in this isolate)`)),
      "W8 a call not compared is said by its export and its kind, the first and each hundredth, never by a word of it: " + JSON.stringify([b8, lost8]));
    const c8 = W.shadowed().compared, told8 = heard(() => W.comparing("always", () => { for (let i = 0; i < 2000; i++) heldWords("partner"); })).map((l) => +/^engine both: (\d+) compared, /.exec(l)[1]);
    const thousands = Array.from({ length: 2000 }, (_, i) => c8 + i + 1).filter((i) => i % 1000 === 0 || i === 1 || i === 10 || i === 100);
    ok(thousands.length >= 2 && JSON.stringify(told8) === JSON.stringify(thousands), "W8 the log says how many were compared at each thousandth: " + JSON.stringify(told8));

    /* W4: the binary is its crate, read with no Rust installed; W5: the Workers take the module by import, Node reads the file */
    const faults = process.env.SALT_CRATE_LANE === "1" ? [] : lockFaults();
    ok(faults.length === 0, "W4 engine-rs/pkg/salt_engine.wasm and its sources are tools/wasm.lock.json's" + (faults.length ? ": " + faults.join("; ") : ""));
    /* the crate's own tests are CI's to run, where the compiler is: on the build as it ships, and on both with whatever is given back written over at once */
    const ci = readFileSync(resolve(REPO, ".github/workflows/ci.yml"), "utf8"), loud = TESTS.filter((t) => t.includes("loud")), said4 = [
      testSaid(0, "running 4 tests\n\ntest result: ok. 4 passed; 0 failed"), testSaid(101, "running 4 tests\n\ntest result: FAILED. 3 passed; 1 failed\nerror: test failed, to rerun pass `--lib`"),
      testSaid(101, "running 5 tests\nerror: test failed, to rerun pass `--lib`\n\nCaused by:\n  process didn't exit successfully (signal: 11, SIGSEGV)"), testSaid(null, "running 4 tests\n\nit never ended\n"),
      testSaid(101, "error[E0425]: cannot find value\nerror: could not compile `salt-engine` (lib test)"), testSaid(0, "running 0 tests\n\ntest result: ok. 0 passed; 0 failed")];
    ok(/^ +run: node tools\/wasm\.mjs --tests$/m.test(ci) && TESTS.length === 4 && ["", "page"].every((b) => TESTS.some((t) => t.join() === b)) && loud.length === 2 && loud.some((t) => t.includes("page")), "W4 CI runs the crate's own tests on each of its builds: " + JSON.stringify(TESTS));
    ok(said4.join() === "green,red,red,red,nothing,nothing" && testsOf({}).length === 2 && testsOf({ page: true }).join() === "page,loud" && JSON.stringify(testsOf({ page: true, ships: true })) === '[["page"]]', "W4 a break of the crate is proved by a test that failed, fell over or never ended, and by nothing else: " + said4);
    const pkg = JSON.parse(readFileSync(resolve(REPO, "package.json"), "utf8"));
    const cond = pkg.imports && pkg.imports["#salt-engine-binary"];
    const workerFile = cond && cond.workerd && readFileSync(resolve(REPO, cond.workerd), "utf8");
    ok(cond && Object.keys(cond)[0] === "workerd" && /^import \w+ from "\.\.\/engine-rs\/pkg\/salt_engine\.wasm";$/m.test(workerFile || "") && cond.default === "./engine/wasm-binary.node.mjs",
      "W5 the Workers' condition comes first and imports the compiled module statically; every other runtime reads the file");
  } finally {
    Date.now = T0;
    /* the probes leave the registry as it was, so a later section in the same shard (R4's fuzz) sees only the engine's own */
    W.registered.clear(); for (const [k, v] of kept) W.registered.set(k, v);
    put(was.mode, was.strict);
    if (was.mode === undefined) delete globalThis.SALT_ENGINE;
    if (was.strict === undefined) delete globalThis.SALT_ENGINE_STRICT;
  }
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

/* tools/engine-fuzz.mjs on the frozen book, changed at random, drives every export under the switch at both, strict;
   an export under the switch with no recipe fails it. The suite under both is npm run test:both (tools/suite-both.mjs). */
export async function runR4({ ok }) {
  const { FROZEN_BOOK } = await import("./frozen.mjs");
  const { fuzz } = await import("../tools/engine-fuzz.mjs");
  const was = { mode: globalThis.SALT_ENGINE, strict: globalThis.SALT_ENGINE_STRICT };
  let res;
  try { res = await fuzz({ rounds: 3, seed: 1215, bookFile: FROZEN_BOOK }); }
  finally {
    if (was.mode === undefined) delete globalThis.SALT_ENGINE; else globalThis.SALT_ENGINE = was.mode;
    if (was.strict === undefined) delete globalThis.SALT_ENGINE_STRICT; else globalThis.SALT_ENGINE_STRICT = was.strict;
  }
  ok(res.missing.length === 0 && res.registered.includes("pinned.isPinned"), "R4 every export under the switch has a fuzz recipe or a recorded call" + (res.missing.length ? ": none for " + res.missing.join(", ") : ""));
  ok(res.calls > 30000 && res.recorded > 2000 && res.changed >= 2 * 6 && res.faults.length === 0, `R4 the two engines agree on ${res.calls} calls over ${res.rounds} books, with ${res.changed} values of the books changed and ${res.recorded} recorded calls among them, two rounds of those damaged` + (res.faults.length ? ": " + res.faults[0] : ""));
  const pkg = JSON.parse(readFileSync(resolve(REPO, "package.json"), "utf8"));
  const both = readFileSync(resolve(REPO, "tools", "suite-both.mjs"), "utf8");
  ok(pkg.scripts["test:both"] === "node tools/suite-both.mjs" && /SALT_ENGINE: "both", SALT_ENGINE_STRICT: "1"/.test(both) && /tools", "suite-split\.mjs"/.test(both),
    "R4 npm run test:both is the suite's own runner with both engines, strict");
}
