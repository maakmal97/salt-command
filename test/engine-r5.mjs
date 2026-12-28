/* test/engine-r5.mjs (Rust R5 of docs/plan-engine-rust.html): GROUP A IN RUST. engine/pinned.mjs, rid.mjs, sort.mjs, expect.mjs and
 * oneoff.mjs answered by engine-rs/src/port under the switch of engine/wasm.mjs, group A. Until 27 Dec 2026 their Rust was written by hand,
 * and its bandRefusal lacked a clause of the JavaScript's sentence that no call at both had met; it is translated since, as groups B and C
 * are (tools/rustgen.mjs), and the four modules' own cases below hold it.
 *   E1  every export of the four modules that answers with a value is under the switch, in group A, and unset (js) none of them makes the
 *       compiled engine
 *   E2  the clause the hand-written Rust lacked: a refusal under a Floor that stands on another cost says which, at wasm as at js
 *   E3  the fuzz drives every Group A export on changed books at both, strict: no difference, and no export without a recipe (the other two
 *       groups' are R4's, test/engine-wasm.mjs)
 *   E4  a sort whose comparator is no consistent order (dates of text and numbers mixed) leaves the rows where V8 does, at wasm alone: a list
 *       long enough to gallop, and short ones, which V8 puts in order by another road
 *   E5  NaN, Infinity and -0 cross the boundary as themselves, both ways
 *   E6  the both comparison sees NaN against null and -0 against 0 as differences
 *   E7  what JSON cannot say crosses all the same (a key there but undefined, a list's undefined, a lone surrogate, a text that begins as the
 *       wire's own marks do, a Date, a Set of rows), what cannot cross (a cycle, a list with a hole) is answered in JavaScript, what is no
 *       function is named without the source it stands in, and the Rust sort hands back the caller's own rows, a collection that did not move
 *       left as it was
 *   E8  the Worker runs all three groups by one word: wrangler.jsonc says it of each alike, and fetch, scheduled and the Book read it off
 *       env, keeping a setting already made
 * Every assertion is red under its own mutation (test/engine-r5.mutations.json), the crate's rebuilt in its lane. Invented codes only. */
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = join(dirname(fileURLToPath(import.meta.url)), "..");
const J = JSON.stringify;
const GROUP_A = ["rid.ridMax", "rid.ridOf", "rid.reservedRids", "expect.recvOf", "expect.expectFault", "sort.dateOf", "sort.sortRecords", "sort.outOfOrder", "sort.sortBook",
  "oneoff.reasonOf", "oneoff.outsideBand", "oneoff.bandRefusal", "oneoff.markOf", "oneoff.markOk", "oneoff.heldWords", "oneoff.oneOffFlag"];

export async function run({ ok }) {
  const W = await import("../engine/wasm.mjs");
  const mods = { rid: await import("../engine/rid.mjs"), expect: await import("../engine/expect.mjs"), sort: await import("../engine/sort.mjs"), oneoff: await import("../engine/oneoff.mjs") };
  const was = { mode: globalThis.SALT_ENGINE, strict: globalThis.SALT_ENGINE_STRICT };
  const put = (mode, strict) => { globalThis.SALT_ENGINE = mode; globalThis.SALT_ENGINE_STRICT = strict; };
  try {
    /* E1 */
    const exportOf = (n) => mods[n.split(".")[0]][n.split(".")[1]];
    const inA = GROUP_A.filter((n) => W.registered.has(n) && W.registered.get(n).group === "A" && W.registered.get(n).fn === exportOf(n));
    const exported = Object.entries(mods).flatMap(([m, x]) => Object.entries(x).filter(([, f]) => typeof f === "function").map(([k]) => m + "." + k));
    const plain = exported.filter((n) => !W.registered.has(n) || W.registered.get(n).fn !== exportOf(n)).sort();
    /* at js nothing makes the compiled engine: asked of a fresh process, since an earlier section in this one may have made it */
    let made;
    {
      const code = 'const W = await import("./engine/wasm.mjs"); const rid = await import("./engine/rid.mjs"), ex = await import("./engine/expect.mjs"), so = await import("./engine/sort.mjs"), oo = await import("./engine/oneoff.mjs");'
        + ' const before = W.made(); rid.nextRid([{ rid: "s1" }], "s")(1); rid.ridMax([], "s"); rid.ridOf("s", 1); rid.reservedRids(null); ex.expectFault({ cash: 1 }, { cash: 1 }); ex.recvOf({ qty: 1 });'
        + ' so.sortRecords([{ date: "2026-01-02" }, { date: "2026-01-01" }]); so.outOfOrder([]); so.dateOf({}); so.sortBook({ sales: [], purchases: [] });'
        + ' oo.outsideBand(10, { floor: 12, exact: true }, null); oo.reasonOf(null); oo.heldWords("partner"); oo.markOk(null); oo.markOf({ side: "under", by: 1 }, "w");'
        + ' oo.oneOffFlag({ why: "abc", side: "over", by: 1 }, null); oo.bandRefusal({ side: "over", by: 1, floor: 1, ceiling: 2 }, null, 1);'
        + ' console.log(JSON.stringify({ before, after: W.made() }));';
      const env = { ...process.env, SALT_ENGINE: "js" }; delete env.SALT_ENGINE_STRICT;
      const r = spawnSync(process.execPath, ["--input-type=module", "-e", code], { cwd: REPO, env, encoding: "utf8" });
      try { made = JSON.parse(r.stdout.trim().split("\n").pop()); } catch { made = { failed: (r.stderr || "").slice(0, 200) }; }
    }
    ok(J(inA) === J(GROUP_A) && J(plain) === J(["rid.nextRid", "rid.nextRidReserving"]) && made.before === false && made.after === false,
      "E1: every Group A export but the two that hand back a closure is under the switch in group A, and at js none makes the compiled engine: " + J({ missing: GROUP_A.filter((n) => !inA.includes(n)), plain, made }));

    /* E2 */
    const over = { floor: 115, at: 1, exact: true, trueFloor: 115, on: "which stands on 90 a unit" }, band2 = { side: "under", by: 10, floor: 115, ceiling: 300 };
    const say2 = () => { try { return mods.oneoff.bandRefusal(band2, over, 1).error; } catch (e) { return "threw " + e.message; } };
    put("js"); const js2 = say2(), plain2 = (() => { const { on, ...rest } = over; return mods.oneoff.bandRefusal(band2, rest, 1).error; })();
    put("wasm"); let rust2; try { rust2 = say2(); } finally { put("js"); }
    ok(js2 === rust2 && js2 !== plain2 && js2.includes(over.on), "E2: a refusal under a Floor that stands on another cost says which, in the Rust as in the JavaScript: " + J({ js2, rust2 }));

    /* E3 */
    const { fuzz } = await import("../tools/engine-fuzz.mjs");
    const { FROZEN_BOOK } = await import("./frozen.mjs");
    const f = await fuzz({ rounds: 6, seed: 20261220, bookFile: FROZEN_BOOK, only: /^(?:pinned|rid|sort|expect|oneoff)\./ });
    const covered = GROUP_A.filter((n) => f.registered.includes(n));
    ok(f.faults.length === 0 && f.missing.length === 0 && J(covered) === J(GROUP_A) && f.calls > 20000 && f.recorded > 200,
      "E3: the fuzz drives every Group A export on changed books at both, strict, with no difference: " + J({ calls: f.calls, missing: f.missing, faults: f.faults.slice(0, 2) }));

    /* E4: 300 rows, dates text, numbers and none, in an order fixed by a seed: a comparator V8's TimSort must run as written, gallops included */
    let s = 7;
    const next = () => (s = (s * 48271) % (2 ** 31 - 1)) / (2 ** 31 - 1);
    const rows = Array.from({ length: 300 }, (_, i) => {
      const k = next();
      const date = k < 0.6 ? "2026-" + String(1 + Math.floor(next() * 12)).padStart(2, "0") + "-" + String(1 + Math.floor(next() * 28)).padStart(2, "0")
        : k < 0.8 ? Math.floor(next() * 3000) : k < 0.9 ? undefined : "2026-06-1" + (i % 10);
      return date === undefined ? { n: i } : { n: i, date };
    }).sort((a, b) => (a.n % 7) - (b.n % 7));
    put("js");
    const viaJs = mods.sort.sortRecords(rows).map((r) => r.n);
    put("wasm");
    let viaRust = null;
    try { viaRust = mods.sort.sortRecords(rows).map((r) => r.n); } finally { put("js"); }
    ok(J(viaRust) === J(viaJs) && J(viaJs) !== J(rows.map((r) => r.n)), "E4: a sort with no consistent order leaves 300 rows where V8 does: " + J({ first: viaRust && viaRust.findIndex((x, i) => x !== viaJs[i]) }));
    /* two to nine rows, whose dates part text from numbers */
    const few = Array.from({ length: 400 }, (_, i) => Array.from({ length: 2 + (i % 8) }, (_, n) => ({ n, date: next() < 0.35 ? Math.floor(next() * 5) : "2026-0" + (1 + Math.floor(next() * 4)) + "-01" })));
    few.push(["2026-02-01", "2026-03-01", 5, "2026-01-01"].map((date, n) => ({ n, date })));
    const sorts = (mode) => { put(mode); try { return few.map((l) => mods.sort.sortRecords(l).map((r) => r.n).join("")); } finally { put("js"); } };
    const [fewJs, fewRust] = [sorts("js"), sorts("wasm")], parts = few.map((l, i) => i).filter((i) => fewJs[i] !== fewRust[i]);
    ok(parts.length === 0, "E4: and so do short ones, " + few.length + " lists of two to nine rows: " + J(parts.slice(0, 2).map((i) => [few[i].map((r) => r.date), fewJs[i], fewRust[i]])));

    /* E5 */
    put("wasm");
    let e5;
    try {
      e5 = [mods.oneoff.outsideBand(100, { floor: NaN, exact: true }, { ceiling: Infinity }), mods.expect.recvOf({ qty: Infinity }), mods.rid.ridMax([{ rid: "s" + "9".repeat(400) }], "s"),
        mods.sort.dateOf({ date: Infinity }), Object.is(mods.oneoff.markOf({ side: "under", by: -0 }, "w").by, -0),
        Number.isNaN(mods.oneoff.markOf({ side: "under", by: NaN }, "w").by), Number.isNaN(mods.expect.recvOf({ qty: 5, receivedQty: "x" }))];
    } finally { put("js"); }
    const e5js = [mods.oneoff.outsideBand(100, { floor: NaN, exact: true }, { ceiling: Infinity }), mods.expect.recvOf({ qty: Infinity }), mods.rid.ridMax([{ rid: "s" + "9".repeat(400) }], "s"),
      mods.sort.dateOf({ date: Infinity }), Object.is(mods.oneoff.markOf({ side: "under", by: -0 }, "w").by, -0),
      Number.isNaN(mods.oneoff.markOf({ side: "under", by: NaN }, "w").by), Number.isNaN(mods.expect.recvOf({ qty: 5, receivedQty: "x" }))];
    const same = e5.every((v, i) => Object.is(v, e5js[i]) || (v && typeof v === "object" && J(v) === J(e5js[i]) && Object.keys(v).every((k) => Object.is(v[k], e5js[i][k]))));
    ok(same && e5[1] === Infinity && e5[2] === Infinity && e5[3] === Infinity && e5[4] === true && e5[5] === true && e5[6] === true, "E5: NaN, Infinity and -0 cross the boundary as themselves, both ways: " + J(e5.map(String)));

    /* E6: markOf hands back what it is handed, so with another JavaScript body in its place the two answers part by one figure alone */
    put("both", "1");
    const seen = [], kept = W.registered.get("oneoff.markOf");
    try {
      for (const [name, js, rust] of [["nan", NaN, null], ["zero", -0, 0], ["inf", Infinity, null], ["undef", undefined, null], ["mark", undefined, "\u0000u"], ["same", 7, 7]]) {
        const f = W.twin("A", "oneoff", { markOf: () => ({ why: "w", side: "under", by: js }) }).markOf;
        try { f({ side: "under", by: rust }, "w"); seen.push("alike"); } catch (e) { seen.push(/JavaScript gave/.test(e.message) ? "differs" : name + ": " + e.message); }
      }
    } finally { put("js"); W.registered.set("oneoff.markOf", kept); }
    ok(J(seen) === J(["differs", "differs", "differs", "differs", "differs", "alike"]), "E6: the both comparison sees NaN against null, -0 against 0, Infinity against null, undefined against null and undefined against the text that marks one as differences, and the same as the same: " + J(seen));

    /* E7 */
    const at = (mode, f) => { put(mode, mode === "both" ? "1" : undefined); try { return f(); } catch (e) { return "throws " + e.message; } finally { put("js"); } };
    const probes = {
      undefKey: () => J([mods.expect.expectFault({ cash: 5 }, { cash: 5, x: undefined }), mods.oneoff.markOk({ why: "abc", side: "under", by: 1, x: undefined })]),
      undefElement: () => { try { return mods.sort.dateOf([undefined]); } catch (e) { return e.constructor.name + ": " + e.message; } },
      surrogate: () => J(mods.oneoff.reasonOf({ oneOff: "abc\ud800def" })),
      wireText: () => J(mods.oneoff.markOf({ side: "under", by: 1 }, "\u0000u")),
      wireKey: () => J(mods.oneoff.markOf({ side: "under", by: { "\u0000n": "\u0000I", s: "\u0000s\u0000r1", l: ["\u0000S", 1] } }, "w")),
      lowSurrogate: () => J(mods.oneoff.reasonOf({ oneOff: "abc\udc00def" })),
      /* words about the length the desk writes letter by letter, with a letter of every kind at the front, in the middle and at the end */
      words: () => { const off = []; for (const n of [1, 39, 40, 41, 42, 90]) for (const c of ["z", "\u007f", "\u0080", "\u00e9", "\u0142", "\u20ac", "\ufffd", "\ud83d\ude00", "\ud800", "\udc00", "\ufffd\ud800"]) for (const i of [0, n >> 1, n - 1]) {
        const s = "a".repeat(i) + c + "b".repeat(n - 1 - i); if (mods.oneoff.markOf({ side: "under", by: 1 }, s).why !== s) off.push([n, c, i]); } return J(off); },
      keySurrogate: () => J(mods.oneoff.markOf({ side: "under", by: 1, ["k\ud800"]: 1 }, "w")),
      undefAnswer: () => { const m = mods.oneoff.markOf({ side: "under", by: 1 }, undefined); return J(Object.keys(m)) + ("why" in m); },
      undefNested: () => { const d = mods.sort.dateOf({ date: [undefined, 1] }); return J(d) + (0 in d) + d.length; },
      aDate: () => { const d = mods.sort.dateOf({ date: new Date(5) }); return String(d instanceof Date) + +d; },
      setRows: () => J(mods.rid.ridMax(new Set([{ rid: "s7" }]), "s")),
      hole: () => J(mods.sort.sortRecords([{ date: "2026-01-02" }, , { date: "2026-01-01" }])),
      cycle: () => { const m = { side: "under", by: 1 }; m.self = m; return J(Object.keys(mods.oneoff.markOf(m, "w"))); },
      refuseLate: () => { const b = { purchases: [{ date: "2026-01-02" }, { date: "2026-01-01" }], sales: 5 }; let t; try { mods.sort.sortBook(b); } catch (e) { t = e.constructor.name + ": " + e.message; } return J([t, b.purchases.map((r) => r.date)]); },
    };
    const e7 = {};
    for (const [k, f] of Object.entries(probes)) e7[k] = { js: at("js", f), wasm: at("wasm", f) };
    const rows7 = [{ date: "2026-02-01" }, { date: "2026-01-01" }, { date: "2026-01-05" }];
    const ident = at("wasm", () => { const r = mods.sort.sortRecords(rows7); const b = { purchases: rows7.slice(), sales: [{ date: "2026-01-01" }] }, s0 = b.sales; const rep = mods.sort.sortBook(b);
      return { rec: r[0] === rows7[1] && r[1] === rows7[2] && r[2] === rows7[0], book: b.purchases[0] === rows7[1] && b.sales === s0, moved: rep.report.map((x) => x.moved) }; });
    /* at both, strict: what crosses is compared, and what cannot is named. ridMax sends only each row's rid, so a row it could not send is no reason not to compare */
    const both7 = Object.fromEntries(Object.entries(probes).map(([k, f]) => [k, at("both", f)])), loop = { rid: "s7" }; loop.self = loop;
    const refusedAt = Object.keys(both7).filter((k) => /not carried/.test(both7[k])), sent = at("both", () => mods.rid.ridMax([loop], "s"));
    /* where the runtime quotes its own source the Rust names what is no function without it; the kind is the same, and so is all it wrote before */
    ok(Object.entries(e7).every(([k, x]) => (k === "refuseLate" ? x.js.replace("recs.", "") : x.js) === x.wasm && !/^throws/.test(x.js)) && /TypeError: Cannot read properties of undefined/.test(e7.undefElement.wasm)
      && e7.undefAnswer.js === '["why","side","by"]true' && e7.undefNested.js === "[null,1]true2" && /"TypeError: recs\.\w+ is not a function"/.test(e7.refuseLate.js) && /"2026-01-01","2026-01-02"/.test(e7.refuseLate.js)
      && e7.undefKey.js === J(["it names the row's figures in a shape the desk does not make", false]) && J(ident) === J({ rec: true, book: true, moved: [3, 0] })
      && e7.words.js === "[]" && e7.wireText.js === '{"why":"\\u0000u","side":"under","by":1}' && J(refusedAt) === J(["hole", "cycle"]) && sent === 7,
      "E7: what JSON cannot say crosses, what cannot cross is the JavaScript's, and the Rust sort hands back the caller's own rows: " + J({ e7, ident, refusedAt, sent }));

    /* E8: a fresh process, so no earlier section's setting stands. A setting that is not the word the switch reads unset, so each is seen to be read */
    const vars = /"SALT_ENGINE":\s*"([^"]*)"/.exec(readFileSync(join(REPO, "wrangler.jsonc"), "utf8").replace(/^\s*\/\/.*$/gm, ""));
    put(vars && vars[1]); const groups8 = ["A", "B", "C"].map((g) => W.engineMode(g)); put("js");
    const code8 = 'const out = {}; const env = { SALT_ENGINE: "both" }; const W = await import("./engine/wasm.mjs");'
      + ' const worker = (await import("./src/worker.js")).default; const { Book } = await import("./src/book.js");'
      + ' const one = async (k, f) => { delete globalThis.SALT_ENGINE; try { await f(); } catch {} out[k] = globalThis.SALT_ENGINE === undefined ? null : globalThis.SALT_ENGINE; };'
      + ' await one("fetch", () => worker.fetch(new Request("https://x.example/rev"), env, { waitUntil() {} }));'
      + ' await one("scheduled", () => worker.scheduled({ cron: "* * * * *", scheduledTime: 0 }, env, { waitUntil() {} }));'
      + ' await one("book", () => new Book({ storage: {}, blockConcurrencyWhile() {} }, env));'
      + ' W.engineFrom({ SALT_ENGINE: "wasm" }); W.engineFrom({}); out.moved = [globalThis.SALT_ENGINE, W.engineMode("B")];'
      + ' globalThis.SALT_ENGINE = "js"; W.engineFrom(env); out.kept = globalThis.SALT_ENGINE;'
      + ' console.log("E8 " + JSON.stringify(out));';
    const env8 = { ...process.env }; delete env8.SALT_ENGINE; delete env8.SALT_ENGINE_STRICT;
    const r8 = spawnSync(process.execPath, ["--input-type=module", "-e", code8], { cwd: REPO, env: env8, encoding: "utf8", timeout: 60000 });
    let e8; try { e8 = JSON.parse(r8.stdout.split("\n").find((l) => l.startsWith("E8 ")).slice(3)); } catch { e8 = { failed: (r8.stderr || r8.stdout || "").slice(-300) }; }
    ok(["js", "both", "wasm"].some((m) => J(groups8) === J([m, m, m])) && J(e8) === J({ fetch: "both", scheduled: "both", book: "both", moved: ["wasm", "wasm"], kept: "js" }),
      "E8: the Worker runs all three groups by one word, read off env by fetch, scheduled and the Book and followed where it moves, a setting already made by another hand kept: " + J({ vars: vars && vars[1], groups8, e8 }));
  } finally { put(was.mode, was.strict); if (was.mode === undefined) delete globalThis.SALT_ENGINE; if (was.strict === undefined) delete globalThis.SALT_ENGINE_STRICT; }
}
