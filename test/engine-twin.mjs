/* test/engine-twin.mjs (R6 to R8 of docs/plan-engine-rust.html): THE WHOLE ENGINE IN RUST, BESIDE ITS JAVASCRIPT. engine-rs/src/port is written
 * from engine/*.mjs by tools/rustgen.mjs, function for function, and answers under the switch of engine/wasm.mjs. Group A's own cases are in
 * test/engine-r5.mjs, the switch's in test/engine-wasm.mjs; the calls nobody wrote by hand are tools/engine-fuzz.mjs's.
 *   T1  the Rust is what the JavaScript says today; every export of the thirteen modules but the four that stay JavaScript is under the switch,
 *       in its own group, and known to the compiled engine; with the switch unset no call of any of them makes it
 *   T2  a whole book is priced alike, byte for byte, a small one alike again and again, all on one instance, which grows by nothing
 *   T3  booking days at random: planned, applied, refused, sorted, by each road the Book and the fold have, both engines leaving the same book
 *   T4  a call inside a call: the engine's own isPinned asked by a rename, and a mint that asks the engine, spoil nothing of the call around them
 *   T5  what the language does at its edges the Rust does too, and what the crate does not hold the JavaScript answers, in its own words
 *   T6  a function of the caller's is asked once, whatever becomes of the call, and is the caller's own again after it
 *   T7  a loop with no end and a memory with no room stop the compiled engine, not the Worker: the JavaScript answers
 *   T8  what the translator does not know it refuses by name, never a guess
 *   T9  inside Cloudflare's own runtime, which is not Node, every recorded call is answered alike by both engines
 * Every one is red under its own mutation (test/engine-twin.mutations.json), the crate's rebuilt in its lane. Invented codes only. */
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = join(dirname(fileURLToPath(import.meta.url)), "..");
const J = JSON.stringify;
const GROUPS = { A: ["pinned", "rid", "sort", "expect", "oneoff"], B: ["pricing", "position", "snapshot", "book-inputs"], C: ["held", "vault-check", "stages", "apply"] };
const MODULES = Object.values(GROUPS).flat();
/* the four that stay JavaScript: two hand back a closure the caller keeps, two are the engine's clock */
const STAY = ["position.now", "position.setNow", "rid.nextRid", "rid.nextRidReserving"];
const ID = (n) => `2026-12-20T0${n}:00:00.000Z`, WHO = "ZZ1-AAA";

export async function run({ ok }) {
  const W = await import("../engine/wasm.mjs"), wire = await import("../engine/wire.mjs"), M = {};
  for (const m of MODULES) M[m] = await import(`../engine/${m}.mjs`);
  const was = { mode: globalThis.SALT_ENGINE, strict: globalThis.SALT_ENGINE_STRICT };
  const put = (mode, strict) => { globalThis.SALT_ENGINE = mode; globalThis.SALT_ENGINE_STRICT = strict; };
  const at = (mode, f) => { put(mode, "1"); try { return f(); } finally { put("js"); } };
  const fn = (name) => W.registered.get(name).fn;
  /* the same asked under each setting of the switch: what it gave, or what was thrown, a difference found at both among it */
  const each = (f, modes = ["js", "both", "wasm"]) => modes.map((m) => { try { return at(m, f); } catch (e) { return "threw " + String(e && e.message).slice(0, 400); } });
  /* how often the compiled engine has handed a call back to the JavaScript */
  const left = () => Object.entries(W.differences()).reduce((n, [k, v]) => n + (k.endsWith(" answered by the JavaScript") ? v : 0), 0);
  const words = (x) => { try { return wire.teller(wire.opened()).say(x); } catch { return "no wire says it: " + J(x); } };
  /* one question put to each engine alone, on arguments made afresh: what it gave or threw, what it left of them, which objects are one and the
     same, and whether the Rust answered it itself */
  const ask = (name, make) => {
    const one = (mode) => {
      const args = make(), n = left();
      let r;
      try { r = { gave: at(mode, () => fn(name)(...args)) }; } catch (e) { r = { threw: e.constructor.name + ": " + e.message }; }
      return { own: left() === n, said: words([r, args.filter((a) => typeof a !== "function" && !(a && typeof a === "object" && Object.values(a).some((x) => typeof x === "function")))]) };
    };
    const js = one("js"), rust = one("wasm");
    /* and at both, strict, where the two texts are compared as they cross: what was found, if anything was */
    let found = null; try { at("both", () => fn(name)(...make())); } catch (e) { if (/^engine /.test(e && e.message)) found = e.message; }
    return { same: js.said === rust.said, own: rust.own, js: js.said, rust: rust.said, found };
  };
  const cut = (r) => (r.same ? "the same, " + (r.own ? "by the Rust" : "by the JavaScript") : `JavaScript ${r.js.slice(0, 260)}, Rust ${r.rust.slice(0, 260)}`) + (r.found ? ", at both: " + r.found.slice(0, 260) : "");
  try {
    /* ---- T1 ---- */
    const synced = process.env.SALT_CRATE_LANE === "1" ? { status: 0 } : spawnSync(process.execPath, [join(REPO, "tools", "rustgen.mjs"), "--check"], { cwd: REPO, encoding: "utf8" });
    ok(synced.status === 0, "T1 engine-rs/src/port is what engine/ says today, written in Rust by tools/rustgen.mjs: " + ((synced.stderr || "") + (synced.stdout || "")).trim().slice(0, 300));
    const off = [], known = new Set(W.compiled.names());
    for (const [group, ms] of Object.entries(GROUPS)) for (const m of ms) {
      const its = { ...(M[m].default && typeof M[m].default === "object" ? M[m].default : {}), ...M[m] };
      for (const [k, f] of Object.entries(its)) { const n = m + "." + k, r = W.registered.get(n); if (k !== "default" && typeof f === "function" && !(r && r.fn === f && r.group === group && known.has(n))) off.push(n); }
    }
    ok(J(off.sort()) === J(STAY) && known.size === W.registered.size && W.registered.size > 400, `T1 every export of the thirteen modules but the four that stay JavaScript is under the switch in its own group and known to the compiled engine, ${W.registered.size} in all: ` + J(off));
    /* asked of a fresh process, since an earlier section may have made the compiled engine: one recorded call of every export that has one JSON says */
    const calls = 'const W = await import("./engine/wasm.mjs"); for (const m of ' + J(MODULES) + ') await import("./engine/" + m + ".mjs");'
      + ' const all = JSON.parse((await import("node:fs")).readFileSync("test/fixtures/engine-calls.json", "utf8")); let n = 0;'
      + ' for (const [name, texts] of Object.entries(all)) { const t = texts.find((x) => !x.includes("\\\\u0000")); if (t && W.registered.has(name)) { n++; try { W.registered.get(name).fn(...JSON.parse(t)); } catch { } } }'
      + ' console.log("T1 " + JSON.stringify({ n, made: W.made(), compared: W.shadowed().compared }));';
    const env = { ...process.env }; delete env.SALT_ENGINE; delete env.SALT_ENGINE_STRICT;
    const r1 = spawnSync(process.execPath, ["--input-type=module", "-e", calls], { cwd: REPO, env, encoding: "utf8", timeout: 60000 });
    let t1; try { t1 = JSON.parse(r1.stdout.split("\n").find((l) => l.startsWith("T1 ")).slice(3)); } catch { t1 = { failed: (r1.stderr || r1.stdout || "").slice(-300) }; }
    ok(t1.n > 200 && t1.made === false && t1.compared === 0, "T1 with the switch unset, a call of every export leaves the compiled engine unmade: " + J(t1));
    /* a test may load a module a second time under a query, and sections share a process: the second takes over neither the names nor the clock */
    const again1 = 'globalThis.SALT_ENGINE = "js"; const W = await import("./engine/wasm.mjs"), A = (await import("./engine/position.mjs")).default, B = (await import("./engine/position.mjs?again")).default;'
      + ' const { klDate } = await import("./engine/stages.mjs"); A.setNow(Date.UTC(2031, 0, 1)); globalThis.SALT_ENGINE = "wasm"; console.log("T1 " + JSON.stringify([A !== B, W.registered.get("position.txPaid").fn === A.txPaid, klDate(), W.made()]));';
    const r1b = spawnSync(process.execPath, ["--input-type=module", "-e", again1], { cwd: REPO, env, encoding: "utf8", timeout: 60000 });
    let t1b; try { t1b = JSON.parse(r1b.stdout.split("\n").find((l) => l.startsWith("T1 ")).slice(3)); } catch { t1b = (r1b.stderr || r1b.stdout || "").slice(-300); }
    ok(J(t1b) === '[true,true,"2031-01-01",true]', "T1 a module loaded a second time leaves its names and the compiled engine's clock to the first: " + J(t1b));

    /* ---- T2 ---- */
    const { FROZEN_BOOK } = await import("./frozen.mjs");
    const frozen = readFileSync(FROZEN_BOOK, "utf8"), price = (text, day) => J(M["book-inputs"].pricingFromBook(JSON.parse(text), new Date(day)));
    const n2 = left(), whole2 = () => price(frozen, "2026-10-16T04:00:00Z"), said2 = at("js", whole2), big = [1, 2, 3].map(() => at("wasm", () => { const said = whole2(); return { same: said === said2, e: W.engine() }; }));
    ok(big.every((x) => x.same && x.e === big[0].e) && said2.length > 10000 && left() === n2, `T2 the whole pricing of the frozen book is the same ${said2.length} characters from the Rust alone`);
    /* asked of a fresh process, since an instance never gives room back to the machine and an earlier section may have asked more of this one */
    const room2 = 'const W = await import("./engine/wasm.mjs"), { pricingFromBook } = await import("./engine/book-inputs.mjs"); const text = (await import("node:fs")).readFileSync(' + J(FROZEN_BOOK) + ', "utf8"), out = []; globalThis.SALT_ENGINE = "wasm"; let e = null;'
      + ' for (let i = 0; i < 3; i++) { pricingFromBook(JSON.parse(text), new Date("2026-10-16T04:00:00Z")); out.push([e === null || e === W.engine(), W.engine().salt_held()]); e = W.engine(); } console.log("T2 " + JSON.stringify(out));';
    const r2 = spawnSync(process.execPath, ["--input-type=module", "-e", room2], { cwd: REPO, env, encoding: "utf8", timeout: 60000 });
    let t2; try { t2 = JSON.parse(r2.stdout.split("\n").find((l) => l.startsWith("T2 ")).slice(3)); } catch { t2 = (r2.stderr || r2.stdout || "").slice(-300); }
    ok(Array.isArray(t2) && t2.length === 3 && t2.every((x) => x[0] && x[1] === t2[0][1]) && t2[0][1] < 24 * 2 ** 20, "T2 what a call used is given back: the instance holds no more after the third whole pricing than after the first: " + J(t2));
    const small = J({ PRODUCTS: { salt: { id: "salt", name: "Salt", unit: "unit" } }, PROD_ORDER: ["salt"], roster: [WHO], associates: [], partners: [], STATED_STOCK: 5, NOTES: {},
      purchases: [{ supplier: "SQ1-SSS", date: "2026-12-01", qty: 10, total: 700, cash: 700, receivedQty: 10, status: "paid" }], sales: [{ customer: WHO, date: "2026-12-10", qty: 1, total: 100, cost: 70, cash: 100, deliveredQty: 1 }] });
    const js2 = at("js", () => price(small, "2026-12-20T04:00:00Z")), again = [];
    for (let i = 0; i < 5; i++) again.push(at("wasm", () => price(small, "2026-12-20T04:00:00Z")) === js2);
    ok(again.every(Boolean) && W.engine() === big[0].e && left() === n2, "T2 a small book priced five times over on one instance is the same each time: " + J(again));
    /* a table of the engine's own that is read often gets an index of its keys: it must outlive the call that made it */
    const band = () => [{ PRODUCTS: { salt: { id: "salt", name: "Salt", unit: "unit", reward: true }, oil: { id: "oil", name: "Oil", unit: "unit" } }, PROD_ORDER: ["salt", "oil"], roster: [WHO], associates: [], purchases: [], sales: [], NOTES: {} },
      { approved: [{ id: ID(1), status: "approved", collection: "roster", row: { code: "ZZ9-QQQ", kind: "customer", tiers: { oil: 0.1 }, unit: "band" }, entry: { at: ID(1), payload: { mode: "addid", code: "ZZ9-QQQ", kind: "customer" } } }] }, null, { today: "2026-12-20", driftBooks: ["salt", "oil"] }];
    const one2 = () => J(M.apply.planBatch(...band())), js3 = at("js", one2), odd2 = at("wasm", () => { let bad = 0; for (let i = 0; i < 300; i++) { M.pricing.default.markOk(0.1, { band: { ceiling: { x: 2 } }, drift: { min: -0.3, max: 0.3 } }); if (one2() !== js3) bad++; } return bad; });
    ok(odd2 === 0 && /ZZ9-QQQ/.test(js3), "T2 one question asked three hundred times of one instance is answered the same three hundred times: " + odd2 + " otherwise");

    /* ---- T3 ---- */
    const { days } = await import("../tools/engine-days.mjs");
    const d3 = [{}, { odd: true }, { mix: true }].map((how) => days({ seed: 1215, count: 12, ...how }));
    ok(d3.every((d) => d.days === 12 && d.differ === 0 && d.booked > 20 && d.refused > 5), "T3 thirty-six booking days, plain, with odd rows and with the engines taking turns, leave the same book by either engine: " + J(d3.map((d) => [d.entries, d.booked, d.refused, d.differ, d.told.slice(0, 1).map((t) => t.slice(0, 300))])));

    /* ---- T4 ---- */
    const world = (over = {}) => ({ PRODUCTS: { salt: { id: "salt", name: "Salt", unit: "unit" } }, PROD_ORDER: ["salt"], roster: [WHO, "ZZ2-BBB"], associates: [], partners: [], purchases: [], loans: [], COUNTS: [], STATED_STOCK: 20, sales: [], NOTES: {}, ...over });
    const sale = (n, over = {}) => ({ id: ID(n), status: "approved", collection: "sales", row: { date: "2026-12-20", customer: WHO, product: "salt", qty: n, total: 100 * n, cost: 60 * n, cash: 0, deliveredQty: n, deliveredOn: "2026-12-20", ...over }, entry: { at: ID(n), payload: { mode: "new" } } });
    const rename = { id: ID(3), status: "approved", collection: "rename", row: { from: "ZZ2-BBB", to: "ZZ2-CCC" }, entry: { at: ID(3), payload: { mode: "rename", from: "ZZ2-BBB", to: "ZZ2-CCC" } } };
    const notes = { version: "v9999", rows: Object.fromEntries([1, 2, 3].map((n) => [ID(n), { what: "w", note: "n" }])) };
    const batch = (approved, ctx) => { const b = world(), r = M.apply.applyBatch(b, { approved: structuredClone(approved) }, notes, { today: "2026-12-20", driftBooks: ["salt"], reward: null, pricing: null, nextRid: M.rid.nextRid, sortBook: M.sort.sortBook, pinnedInMaster: () => false, ...ctx() }); return J({ ok: r.ok, moves: r.moves, stock: r.book.STATED_STOCK, rids: r.book.sales.map((s) => s.rid), roster: r.book.roster }); };
    const own = () => ({ pinnedInMaster: M.pinned.isPinned }), t4 = each(() => batch([sale(1), rename], own));
    ok(t4.every((x) => x === t4[0]) && /"stock":19/.test(t4[0]) && /ZZ2-CCC/.test(t4[0]), "T4 a rename that asks the engine's own isPinned forgets nothing of the sale before it: " + J(t4));
    /* the Book's mint: one no entry holds yet, asked of the engine */
    const minter = () => { const held = new Set(); return { nextRid: (rows, prefix) => { const next = M.rid.nextRid(rows, prefix); return (k) => { let r = next(k); while (held.has(r)) r = next(++k); held.add(r); return r; }; } }; };
    const t4b = each(() => batch([sale(1), sale(2)], minter));
    ok(t4b.every((x) => x === t4b[0]) && /"rids":\["s\d+","s\d+"\]/.test(t4b[0]) && /"stock":17/.test(t4b[0]), "T4 a mint that asks the engine in the middle of a batch: " + J(t4b));

    /* ---- T5 ---- */
    const rows5 = () => [{ rid: "s1", date: "2026-12-02", customer: WHO }, { rid: "s2", date: "2026-12-01", customer: WHO }];
    const trip = "t1791900000100", ordered = () => world({ PRODUCTS: { salt: { id: "salt", name: "Salt", unit: "unit" }, oil: { id: "oil", name: "Oil", unit: "unit" } }, PROD_ORDER: ["salt", "oil"], sales: [{ customer: WHO, date: "2026-12-19", qty: 1, total: 100, cost: 50, cash: 0, deliveredQty: 0, rid: "s9001" }, { customer: WHO, date: "2026-12-19", product: "oil", qty: 2, total: 200, cost: 100, cash: 0, deliveredQty: 0, rid: "s9002", trip }] });
    const correction = (fields) => ({ approved: [{ id: ID(4), status: "approved", collection: "sales", row: {}, amends: "s9001", amendKind: "Correction", entry: { at: ID(4), payload: { mode: "amend", direction: "SELL", party: WHO, product: "salt", rid: "s9001", orderKey: WHO + "|2026-12-19|100", date: "2026-12-20", kind: "Correction", cash: 0, kg: 0, fields } } }] });
    const order5 = (key) => [world({ state: { OPEN: { byKey: { "K\u{1F600}": { rid: "s1" } } } } }), { payload: { orderKey: "other" } }, { status: "pending", entry: `{"payload":{"orderKey":"${key}"}}` }];
    const frozenRow = () => { const b = world({ sales: rows5(), roster: [WHO] }); Object.freeze(b.sales[1]); return [b, { from: WHO, to: "ZZ1-NEW", pairs: [[WHO, "ZZ1-NEW"]] }]; };
    const EDGES = [
      /* the Rust answers these itself */
      [true, "a comparator that gives no figure", "pricing.walkSizes", () => [{ rungs: [1, 2, 3] }, [9, 8, 7, 6, 5, 4, 3, 2, 1, "x"]]],
      [true, "a place that begins with an emoji", "position.placeCanon", () => ["\u{1F600} cafe", ["Kepong"]]],
      [true, "a place with a character of two halves before a small letter", "position.placeShape", () => ["kampung \u{1F33E}sawah"]],
      [true, "a key one half raw and one half escaped", "stages.ackRowWanted", () => order5("K\ud83d\\ude00")],
      [true, "a day held in a list", "stages.klDate", () => [["2026-12-20"]]],
      [true, "an order corrected onto the trip of another book's", "apply.planBatch", () => [ordered(), correction({ trip }), null, { today: "2026-12-20" }]],
      /* the JavaScript answers these, in its own words */
      [false, "a place named as something every object has", "position.placeKey", () => ["Constructor Park"]],
      [false, "a pair that is none", "position.renameInBook", () => [{ roster: [WHO] }, [5]]],
      [false, "a list as long as no figure says", "position.restockPlan", () => [{ rows: [{ date: "abc", qty: 1, total: 100, customer: WHO }], today: new Date("2026-12-01"), purchases: [], shelf: 5, sizes: [1], lots: [] }]],
      [false, "a Map where a list is walked", "sort.outOfOrder", () => [new Map([["a", { date: "2026-12-02" }], ["b", { date: "2026-12-01" }]])]],
      [false, "a list with a key of its own", "sort.sortRecords", () => [Object.assign(rows5(), { seen: 1 })]],
      [false, "a Date with a key of its own", "sort.dateOf", () => [{ date: Object.assign(new Date(5), { seen: 1 }) }]],
      [false, "a row that is frozen", "apply.applyRename", frozenRow],
      [false, "a book whose sales are no list", "sort.sortBook", () => [{ purchases: [], sales: 5 }]],
      [false, "a list with a hole and a key of its own, as many keys as places", "pricing.walkSizes", () => [{ rungs: [1] }, Object.assign([, 2], { seen: 1 })]],
      [false, "a row of a class", "sort.sortRecords", () => [[new (class Row { date = "2026-12-02"; day() { return this.date; } })(), { date: "2026-12-01" }]]],
    ];
    for (const [rust, what, name, make] of EDGES) { const r = ask(name, make); ok(r.same && r.own === rust && (!rust || !r.found), `T5 ${what}, ${name}, ${rust ? "by the Rust as by the JavaScript" : "is the JavaScript's to answer"}: ` + cut(r)); }
    /* two texts read as days, where the clock is not at Greenwich's */
    const kl = 'globalThis.SALT_ENGINE = "js"; const W = await import("./engine/wasm.mjs"), P = (await import("./engine/position.mjs")).default;'
      + ' const say = (m) => { globalThis.SALT_ENGINE = m; return [["2026-12-27T00:00:00.000Z", "2026-12-18T00:00:00.000" + "1234567Z"], ["2026-01-02T04:00:00.000Z", "2026T10:00"], ["2026-01-02T04:00:00.000Z", "2026-01-01"]].map(([a, b]) => P.dayAge(new Date(a), b)); };'
      + ' console.log("T5 " + JSON.stringify([new Date(2026, 0, 1).getTimezoneOffset(), say("js"), say("wasm"), W.made()]));';
    const r5 = spawnSync(process.execPath, ["--input-type=module", "-e", kl], { cwd: REPO, env: { ...env, TZ: "Asia/Kuala_Lumpur" }, encoding: "utf8", timeout: 60000 });
    let t5; try { t5 = JSON.parse(r5.stdout.split("\n").find((l) => l.startsWith("T5 ")).slice(3)); } catch { t5 = [(r5.stderr || r5.stdout || "").slice(-300)]; }
    ok(t5[0] === -480 && t5[1].length === 3 && t5[1].every((x) => typeof x === "number") && J(t5[1]) === J(t5[2]) && t5[3] === true, "T5 a second's fraction of ten digits and a day of ten characters that is none are read in Kuala Lumpur as the language reads them: " + J(t5));
    /* the clock position.mjs was set to is the compiled engine's as well: one minute before midnight in Kuala Lumpur, and one after */
    const P = M.position.default, before = P.setNow(Date.UTC(2031, 0, 1, 15, 59));
    let days5; try { days5 = [each(() => M.stages.klDate())]; P.setNow(Date.UTC(2031, 0, 1, 16, 1)); days5.push(each(() => M.stages.klDate())); } finally { P.setNow(before); }
    ok(J(days5) === J([Array(3).fill("2031-01-01"), Array(3).fill("2031-01-02")]), "T5 the clock set in the JavaScript is the one the Rust reads, at both and at wasm: " + J(days5));

    /* ---- T6 ---- */
    /* one new sale booked by applyEntry with a mint of the caller's own: how the mint was asked, and what the caller can see afterwards */
    const tap = (mintOf, spoil = () => {}) => {
      const b = world(), staged = { approved: [sale(1)] }, asked = [], p = M.apply.planBatch(b, staged, notes, { today: "2026-12-20", driftBooks: ["salt"] });
      const ctx = { staged, notes, moves: M.apply.movesOf(p, p.items[0]), today: "2026-12-20", reward: null, pricing: null }, mint = ctx.nextRid = mintOf(asked, ctx), keys = J(Object.keys(ctx));
      spoil(b, ctx);
      return (mode, strict = "1") => { put(mode, strict); let r; try { r = "gave " + J(M.apply.applyEntry(b, p.items[0], ctx)); } catch (e) { r = e === tap.own ? "threw its own" : "threw " + e.constructor.name + ": " + e.message; } finally { put("js"); }
        return J({ r, asked, own: ctx.nextRid === mint, keys: J(Object.keys(ctx)) === keys, rids: b.sales.map((s) => s.rid), stock: b.STATED_STOCK }); };
    };
    const all3 = (mk, ...a) => ["js", "both", "wasm"].map((m) => mk()(m, ...a)), same3 = (x) => x.every((y) => y === x[0]);
    const mint = (asked) => (rows, prefix) => { asked.push([rows.length, prefix]); return (n) => { asked.push(n); return prefix + (900 + n); }; };
    const quiet = (f) => { const [w, l] = [console.warn, console.log]; console.warn = console.log = () => {}; try { return f(); } finally { console.warn = w; console.log = l; } };
    const a6 = all3(() => tap(mint));
    ok(same3(a6) && /"asked":\[\[0,"s"\],1\]/.test(a6[0]) && /"rids":\["s901"\]/.test(a6[0]) && /"own":true,"keys":true/.test(a6[0]), "T6 the caller's mint is asked once at js, at both and at wasm, and is the caller's own again after it: " + J(a6));
    /* the sales are frozen, so the row cannot be put in: known to the compiled engine's side only after the mint has been asked */
    const n6 = left(), b6 = ["js", "wasm"].map((m) => tap(mint, (b) => Object.freeze(b.sales))(m));
    ok(same3(b6) && /threw TypeError: /.test(b6[0]) && /"asked":\[\[0,"s"\],1\]/.test(b6[0]) && left() === n6 + 1, "T6 a call handed back after the mint was asked asks it nothing twice: " + J(b6));
    tap.own = new Error("the mint is empty");
    const c6 = all3(() => tap((asked) => () => { asked.push("mint"); throw tap.own; }));
    ok(same3(c6) && /threw its own/.test(c6[0]) && /"asked":\["mint"\]/.test(c6[0]), "T6 what the mint throws reaches the caller as itself: " + J(c6));
    const d6 = quiet(() => ["js", "both"].map((m) => tap((asked, ctx) => (rows, prefix) => { asked.push("mint"); Object.freeze(ctx); return () => prefix + "900"; })(m, "0")).map((x) => x.replace(/"own":(true|false)/, "")));
    ok(same3(d6) && /"rids":\["s900"\]/.test(d6[0]), "T6 at both, live, a mint that freezes what holds it costs the caller nothing: " + J(d6));
    const f6 = () => 1, held6 = each(() => { const o = { date: f6 }; return M.sort.dateOf(o) === f6 && o.date === f6; });
    ok(J(held6) === "[true,true,true]", "T6 a function handed in and handed back is the caller's own: " + J(held6));
    const lot = (sup, total) => ({ rid: "p1", supplier: sup, product: "salt", date: "2026-10-01", qty: 10, total, cash: total, receivedQty: 10 }), list6 = [1];
    const g6 = ask("position.vendorStats", () => [[lot(list6, 500), lot(list6, 510)], "2026-10-10", { key: (p) => p.supplier }]);
    ok(g6.same && !g6.own, "T6 a function that answers with an object of the arguments is the JavaScript's to ask: " + cut(g6));
    let read6 = 0; const h6 = each(() => { const b = { purchases: [], sales: rows5(), get roster() { read6++; throw new Error("the roster is not loaded"); } }; return J([M.sort.sortBook(b), b.sales.map((r) => r.rid)]); });
    ok(same3(h6) && read6 > 0, "T6 a getter that throws and is never read by the engine is no fault of the call's: " + J(h6));

    /* ---- T7 ---- */
    const sold = Array.from({ length: 28 }, (_, i) => ({ date: "2026-11-" + String(i + 1).padStart(2, "0"), qty: 1 }));
    const l7 = ask("position.restockPlan", () => [{ today: "2026-11-29", rows: structuredClone(sold), free: 0, leadDays: 3, reviewDays: 14, tiers: [{ qty: 1e-6, total: 5e-5 }, { qty: 5, total: 260 }] }]);
    ok(l7.same && !l7.own, "T7 a mix of lots that takes more turns than a call is allowed is the JavaScript's to finish: " + cut(l7));
    at("wasm", () => M.pinned.isPinned(WHO));
    const full = W.engine(), pages = () => full.memory.buffer.byteLength / 65536; let past = null;
    try { full.memory.grow(1153 - pages()); } catch (e) { past = e.constructor.name; full.memory.grow(1152 - pages()); }
    const m7 = ask("sort.sortBook", () => { const b = JSON.parse(frozen); [b.sales[0], b.sales[5]] = [b.sales[5], b.sales[0]]; return [b]; });
    ok(past === "RangeError" && pages() === 1152 && m7.same && !m7.own && W.engine() !== full, "T7 the compiled engine's memory ends at 72 MB; a call it has no room for is the JavaScript's, and the next has an instance of its own: " + J({ past, pages: pages(), next: W.engine() !== full }) + " " + cut(m7));

    /* ---- T8 ---- */
    const { generate } = await import("../tools/rustgen.mjs");
    const src = (m) => readFileSync(join(REPO, "engine", m + ".mjs"), "utf8"), last = /\n\(\{ reasonOf, /;
    const write = (code) => { try { return generate((m) => (m === "oneoff" ? src(m).replace(last, "\n" + code + "$&") : src(m))).get("engine-rs/src/port/oneoff.rs"); } catch (e) { return "REFUSED\n" + e.message; } };
    const FORMS = [
      ["return o.list.filter(o.keep);", "a function held as a value, handed on bare"],
      ["const n = []; for (const k of o.keys()) n.push(k); return n;", "keys, values or entries walked"],
      ["const f = []; for (let i = 0; i < o; i++) { f.push(() => i); if (i === 1) i++; } return f.map((g) => g());", "a loop's own name written in its body and kept by a function there: i"],
      ["return o?.a.b;", "a read past an optional one"],
      ["return o & 3;", "an operator not known"],
      ["return /a+?b/.test(o);", "a pattern in a form the crate's matcher does not read"],
      ["return o.replace(/a/g, (m) => m + 1);", "a replace by a function"],
      ["return o.at(-1);", "the language's own 'at'"],
      ["return o.toLocaleString();", "a method not written yet"],
      ["return Math.random() + o;", "a library call not known"],
      ["return new RegExp(o);", "a new of a kind not known"],
      ["return parseInt(o);", "a call of a name not known"],
      ["switch (o) { case 1: o = 2; case 3: return 4; } return 5;", "a case that runs into the next"],
      ["return this;", "a form not known"],
    ];
    /* one line of the module each. One refused before anything is written stops the run by itself, so what has been refused is taken out and the rest asked again */
    const line8 = src("oneoff").split(last)[0].split("\n").length + 1, said8 = FORMS.map(() => null);
    for (let n = 0; n < FORMS.length && said8.includes(null); n++) {
      const all = write(FORMS.map(([body], i) => (said8[i] === null ? `export function z${i}(o) { ${body} }` : "")).join("\n"));
      if (!all.startsWith("REFUSED\n")) break;
      for (const l of all.split("\n").slice(1)) { const m = /^engine\/oneoff\.mjs:(\d+): (.*)$/.exec(l), i = m ? m[1] - line8 : -1; if (i >= 0 && i < FORMS.length) said8[i] = m[2]; }
    }
    const bad8 = FORMS.map(([body, why], i) => [body, why, said8[i]]).filter(([, why, said]) => !(said && said.includes(why)));
    ok(bad8.length === 0, `T8 the translator refuses ${FORMS.length} forms it does not know, each by its line and its reason: ` + J(bad8.slice(0, 3)));
    const seen8 = write("export function z(o, p) { return o.includes(p.z); }");
    ok(/js::on\(o, k::includes\)/.test(seen8), "T8 a method of what may be nothing is refused before what it is handed is worked out: " + ((/pub fn z\([\s\S]{0,160}/.exec(seen8) || [seen8.slice(0, 200)])[0]));

    /* ---- T9 ---- */
    const live = await import("../tools/engine-workerd.mjs");
    let r9; try { r9 = await live.inWorkerd(live.calls(), JSON.parse(frozen)); } catch (e) { r9 = { failed: String(e && e.message).slice(0, 600), faults: [] }; }
    ok(r9.runtime === "Cloudflare-Workers" && r9.exports === W.registered.size && r9.calls > 5000 && r9.compared === r9.calls && r9.refused > 5 && r9.faults.length === 0,
      "T9 the recorded calls, and four thousand figures the language leaves to the runtime, are answered alike by both engines inside workerd: " + J({ ...r9, faults: r9.faults.length, first: r9.faults[0] }));
  } finally { put(was.mode, was.strict); if (was.mode === undefined) delete globalThis.SALT_ENGINE; if (was.strict === undefined) delete globalThis.SALT_ENGINE_STRICT; }
}
