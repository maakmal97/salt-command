/* test/engine-r5.mjs (Rust R5 of docs/plan-engine-rust.html): GROUP A IN RUST. engine/rid.mjs, sort.mjs, expect.mjs and
 * oneoff.mjs answered by engine-rs/src/group_a.rs under the switch of engine/wasm.mjs, group A; engine/rules.mjs, tables and no code,
 * carried as engine-rs/src/rules.json by tools/rulesync.mjs.
 *   E1  every export of the four modules that takes arguments is under the switch, in group A, and unset (js) none of them makes the
 *       compiled engine
 *   E2  the crate's tables are engine/rules.mjs's, text for text
 *   E3  the fuzz drives every Group A export on changed books at both, strict: no difference, and no export without a recipe
 *   E4  a sort whose comparator is no consistent order (dates of text and numbers mixed, long enough to gallop) leaves the rows
 *       where V8 does, at wasm alone
 *   E5  NaN, Infinity and -0 cross the boundary as themselves, both ways
 *   E6  the both comparison sees NaN against null and -0 against 0 as differences
 *   E7  what the crate cannot hold is never sent: a key there but undefined stays there, an array's undefined is
 *       undefined, a lone surrogate or a key of the caller's that starts with \u0000 is answered in JavaScript (counted at both, thrown
 *       strict), and the Rust sort hands back the caller's own rows, a collection that did not move left as it was
 *   E8  the Worker runs group A at both: wrangler.jsonc says so, and fetch, scheduled and the Book read it off env, keeping a setting
 *       already made
 * Every assertion is red under its own mutation (test/engine-r5.mutations.json), the crate's rebuilt in its lane. Invented codes only. */
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = join(dirname(fileURLToPath(import.meta.url)), "..");
const J = JSON.stringify;
const GROUP_A = ["rid.ridMax", "rid.reservedRids", "expect.recvOf", "expect.expectFault", "sort.dateOf", "sort.sortRecords", "sort.outOfOrder", "sort.sortBook",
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
    let made = null;
    if (!(typeof process !== "undefined" && process.env.SALT_ENGINE)) {
      const code = 'const W = await import("./engine/wasm.mjs"); const rid = await import("./engine/rid.mjs"), ex = await import("./engine/expect.mjs"), so = await import("./engine/sort.mjs"), oo = await import("./engine/oneoff.mjs");'
        + ' const before = W.made(); rid.nextRid([{ rid: "s1" }], "s")(1); rid.ridMax([], "s"); rid.reservedRids(null); ex.expectFault({ cash: 1 }, { cash: 1 }); ex.recvOf({ qty: 1 });'
        + ' so.sortRecords([{ date: "2026-01-02" }, { date: "2026-01-01" }]); so.outOfOrder([]); so.dateOf({}); so.sortBook({ sales: [], purchases: [] });'
        + ' oo.outsideBand(10, { floor: 12, exact: true }, null); oo.reasonOf(null); oo.heldWords("partner"); oo.markOk(null); oo.markOf({ side: "under", by: 1 }, "w");'
        + ' oo.oneOffFlag({ why: "abc", side: "over", by: 1 }, null); oo.bandRefusal({ side: "over", by: 1, floor: 1, ceiling: 2 }, null, 1);'
        + ' console.log(JSON.stringify({ before, after: W.made() }));';
      const env = { ...process.env }; delete env.SALT_ENGINE; delete env.SALT_ENGINE_STRICT;
      const r = spawnSync(process.execPath, ["--input-type=module", "-e", code], { cwd: REPO, env, encoding: "utf8" });
      try { made = JSON.parse(r.stdout.trim().split("\n").pop()); } catch { made = { failed: (r.stderr || "").slice(0, 200) }; }
    }
    ok(J(inA) === J(GROUP_A) && J(plain) === J(["rid.nextRid", "rid.nextRidReserving"]) && (made === null || (made.before === false && made.after === false)),
      "E1: every Group A export but the two that hand back a closure is under the switch in group A, and at js none makes the compiled engine: " + J({ missing: GROUP_A.filter((n) => !inA.includes(n)), plain, made }));

    /* E2 */
    const RULES = (await import("../engine/rules.mjs")).default;
    const len = W.engine().salt_rules();
    const crate = new TextDecoder().decode(new Uint8Array(W.engine().memory.buffer, W.engine().salt_out(), len));
    const file = readFileSync(join(REPO, "engine-rs", "src", "rules.json"), "utf8");
    ok(crate === J(RULES) && file === J(RULES) + "\n", "E2: the crate's pricing tables are engine/rules.mjs's, text for text: " + J({ crate: crate.length, module: J(RULES).length, file: file === J(RULES) + "\n" }));

    /* E3 */
    const { fuzz } = await import("../tools/engine-fuzz.mjs");
    const { FROZEN_BOOK } = await import("./frozen.mjs");
    const f = await fuzz({ rounds: 6, seed: 20261220, bookFile: FROZEN_BOOK });
    const covered = GROUP_A.filter((n) => f.registered.includes(n));
    ok(f.faults.length === 0 && f.missing.length === 0 && J(covered) === J(GROUP_A) && f.calls > 20000,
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

    /* E6: two probes under the switch, each body the other's but for one figure; registered for this check alone */
    put("both", "1");
    const seen = [];
    try {
      for (const [name, js, rust] of [["r5.probe.nan", () => NaN, () => null], ["r5.probe.zero", () => -0, () => 0], ["r5.probe.inf", () => [Infinity], () => [null]], ["r5.probe.undef", () => ({ a: undefined }), () => ({})]]) {
        const f = W.switched("A", name, js, rust);
        try { f(); seen.push(name + " passed"); } catch (e) { seen.push(/JavaScript gave/.test(e.message) ? "differs" : e.message); }
        W.registered.delete(name);
      }
    } finally { put("js"); }
    ok(J(seen) === J(["differs", "differs", "differs", "differs"]), "E6: the both comparison sees NaN against null, -0 against 0, Infinity against null and a key there but undefined against none as differences: " + J(seen));

    /* E7 */
    const at = (mode, f) => { put(mode, mode === "both" ? "1" : undefined); try { return f(); } catch (e) { return "throws " + e.message; } finally { put("js"); } };
    const probes = {
      undefKey: () => J([mods.expect.expectFault({ cash: 5 }, { cash: 5, x: undefined }), mods.oneoff.markOk({ why: "abc", side: "under", by: 1, x: undefined })]),
      undefElement: () => { try { return mods.sort.dateOf([undefined]); } catch (e) { return e.constructor.name + ": " + e.message; } },
      surrogate: () => J(mods.oneoff.reasonOf({ oneOff: "abc\ud800def" })),
      wireKey: () => J(mods.oneoff.markOf({ side: "under", by: { "\u0000n": "Infinity" } }, "w")),
      lowSurrogate: () => J(mods.oneoff.reasonOf({ oneOff: "abc\udc00def" })),
      keySurrogate: () => J(mods.oneoff.markOf({ side: "under", by: 1, ["k\ud800"]: 1 }, "w")),
      undefAnswer: () => { const m = mods.oneoff.markOf({ side: "under", by: 1 }, undefined); return J(Object.keys(m)) + ("why" in m); },
      undefNested: () => { const d = mods.sort.dateOf({ date: [undefined, 1] }); return J(d) + (0 in d) + d.length; },
      notPlain: () => J(mods.sort.dateOf({ date: new Date(0) })),
      setRows: () => J(mods.rid.ridMax(new Set([{ rid: "s7" }]), "s")),
      hole: () => J(mods.sort.sortRecords([{ date: "2026-01-02" }, , { date: "2026-01-01" }])),
      cycle: () => { const m = { side: "under", by: 1 }; m.self = m; return J(Object.keys(mods.oneoff.markOf(m, "w"))); },
      refuseLate: () => { const b = { purchases: [{ date: "2026-01-02" }, { date: "2026-01-01" }], sales: 5 }; let t; try { mods.sort.sortBook(b); } catch (e) { t = e.message; } return J([t, b.purchases.map((r) => r.date)]); },
    };
    const e7 = {};
    for (const [k, f] of Object.entries(probes)) e7[k] = { js: at("js", f), wasm: at("wasm", f) };
    const rows7 = [{ date: "2026-02-01" }, { date: "2026-01-01" }, { date: "2026-01-05" }];
    const ident = at("wasm", () => { const r = mods.sort.sortRecords(rows7); const b = { purchases: rows7.slice(), sales: [{ date: "2026-01-01" }] }, s0 = b.sales; const rep = mods.sort.sortBook(b);
      return { rec: r[0] === rows7[1] && r[1] === rows7[2] && r[2] === rows7[0], book: b.purchases[0] === rows7[1] && b.sales === s0, moved: rep.report.map((x) => x.moved) }; });
    const strictSur = at("both", probes.surrogate);
    const before = W.differences()["oneoff.reasonOf not compared"] || 0;
    put("both", "0");
    let loose; try { loose = probes.surrogate(); } finally { put("js"); }
    const counted = (W.differences()["oneoff.reasonOf not compared"] || 0) - before;
    /* ridMax sends only each row's rid: a lone surrogate in another field of a row is no reason not to compare */
    const ridBefore = W.differences()["rid.ridMax not compared"] || 0;
    put("both", "0");
    try { mods.rid.ridMax([{ rid: "s1", note: "a\ud800" }], "s"); } finally { put("js"); }
    const ridSent = (W.differences()["rid.ridMax not compared"] || 0) - ridBefore;
    ok(Object.values(e7).every((x) => x.js === x.wasm && !/^throws/.test(x.js)) && /TypeError: Cannot read properties of undefined/.test(e7.undefElement.wasm)
      && e7.undefAnswer.js === '["why","side","by"]true' && e7.undefNested.js === "[null,1]true2" && /recs.forEach is not a function/.test(e7.refuseLate.js) && /"2026-01-01","2026-01-02"/.test(e7.refuseLate.js)
      && e7.undefKey.js === J(["it names the row's figures in a shape the desk does not make", false]) && J(ident) === J({ rec: true, book: true, moved: [3, 0] })
      && /not carried: a lone surrogate/.test(strictSur) && loose === e7.surrogate.js && counted === 1 && ridSent === 0,
      "E7: what the crate cannot hold is never sent, and the Rust sort hands back the caller's own rows: " + J({ e7, ident, strictSur: String(strictSur).slice(0, 80), counted, ridSent }));

    /* E8: a fresh process, so no earlier section's setting stands */
    const vars = /"SALT_ENGINE":\s*"([^"]*)"/.exec(readFileSync(join(REPO, "wrangler.jsonc"), "utf8").replace(/^\s*\/\/.*$/gm, ""));
    const code8 = 'const out = {}; const env = { SALT_ENGINE: "A=both" }; const W = await import("./engine/wasm.mjs");'
      + ' const worker = (await import("./src/worker.js")).default; const { Book } = await import("./src/book.js");'
      + ' const one = async (k, f) => { delete globalThis.SALT_ENGINE; try { await f(); } catch {} out[k] = globalThis.SALT_ENGINE === undefined ? null : globalThis.SALT_ENGINE; };'
      + ' await one("fetch", () => worker.fetch(new Request("https://x.example/rev"), env, { waitUntil() {} }));'
      + ' await one("scheduled", () => worker.scheduled({ cron: "* * * * *", scheduledTime: 0 }, env, { waitUntil() {} }));'
      + ' await one("book", () => new Book({ storage: {}, blockConcurrencyWhile() {} }, env));'
      + ' globalThis.SALT_ENGINE = "js"; W.engineFrom(env); out.kept = globalThis.SALT_ENGINE;'
      + ' console.log("E8 " + JSON.stringify(out));';
    const env8 = { ...process.env }; delete env8.SALT_ENGINE; delete env8.SALT_ENGINE_STRICT;
    const r8 = spawnSync(process.execPath, ["--input-type=module", "-e", code8], { cwd: REPO, env: env8, encoding: "utf8", timeout: 60000 });
    let e8; try { e8 = JSON.parse(r8.stdout.split("\n").find((l) => l.startsWith("E8 ")).slice(3)); } catch { e8 = { failed: (r8.stderr || r8.stdout || "").slice(-300) }; }
    ok(vars && vars[1] === "A=both" && J(e8) === J({ fetch: "A=both", scheduled: "A=both", book: "A=both", kept: "js" }),
      "E8: the Worker runs group A at both, read off env by fetch, scheduled and the Book, a setting already made kept: " + J({ vars: vars && vars[1], e8 }));
  } finally { put(was.mode, was.strict); if (was.mode === undefined) delete globalThis.SALT_ENGINE; if (was.strict === undefined) delete globalThis.SALT_ENGINE_STRICT; }
}
