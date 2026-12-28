/* test/engine-twin.mjs (R6 to R8 of docs/plan-engine-rust.html): THE WHOLE ENGINE IN RUST, BESIDE ITS JAVASCRIPT. engine-rs/src/port is written
 * from engine/*.mjs by tools/rustgen.mjs, function for function, and answers under the switch of engine/wasm.mjs. Group A's own cases are in
 * test/engine-r5.mjs, the switch's in test/engine-wasm.mjs; the calls nobody wrote by hand are tools/engine-fuzz.mjs's.
 *   T1  the Rust is what the JavaScript says today; every export of the thirteen modules but the four that stay JavaScript is under the switch,
 *       in its own group, and known to the compiled engine, and what they export that is no function is there to the letter; with the switch at js
 *       no call of any of them makes it
 *   T2  a whole book is priced alike, byte for byte, a small one alike again and again, all on one instance, which grows by nothing; what one
 *       call made is not taken for what another did
 *   T3  booking days at random: planned, applied, refused, sorted, by each road the Book and the fold have, and one entry after another on a book held
 *       for all of them, both engines leaving the same book
 *   T4  a call inside a call: the engine's own isPinned asked by a rename, and a mint that asks the engine, spoil nothing of the call around them,
 *       nor does the call around them spoil what they were handed
 *   T5  what the language does at its edges the Rust does too, its refusals in the same words but where those quote the source, and nothing written
 *       where an object will not be; what the crate does not hold the JavaScript answers, in its own words
 *   T6  a function of the caller's is asked once, whatever becomes of the call, and is the caller's own again after it
 *   T7  a loop with no end and a memory with no room stop the compiled engine, not the Worker: the JavaScript answers, and an instance that has
 *       met either, or has grown too large, is asked nothing more
 *   T8  what the translator does not know it refuses by name, never a guess; the fields a row is read by are told apart by the words' numbers
 *   T9  inside Cloudflare's own runtime, which is not Node, every recorded call is answered alike by both engines
 *   T10 the road as a page asks for it: when its book is looked over and what is trusted between, which answers are kept, what goes with a render, and
 *       what of a render stands though the instance that answered it does not
 *   T11 what has changed in a thing since it was last handed over is seen, whatever changed in it
 *   T12 a question put of every order there is hands over the few objects it reads of the index and of the book, answers as the whole of them would,
 *       and a pass over them all, with a wait between two questions, sends each row and each order once
 * Every one is red under its own mutation (test/engine-twin.mutations.json), the crate's rebuilt in its lane. Invented codes only. */
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = join(dirname(fileURLToPath(import.meta.url)), "..");
const J = JSON.stringify;
const GROUPS = { A: ["pinned", "rid", "sort", "expect", "oneoff"], B: ["pricing", "position", "snapshot", "book-inputs"], C: ["held", "vault-check", "stages", "apply"] };
const MODULES = Object.values(GROUPS).flat();
/* the four that stay JavaScript: two hand back a closure the caller keeps, two are the engine's clock. What position.mjs hands on of names.mjs is that module's */
const STAY = ["position.now", "position.setNow", "rid.nextRid", "rid.nextRidReserving"];
const ID = (n) => `2026-12-20T0${n}:00:00.000Z`, WHO = "ZZ1-AAA";

export async function run({ ok }) {
  const W = await import("../engine/wasm.mjs"), NAMES = (await import("../engine/names.mjs")).default, M = {};
  for (const m of MODULES) M[m] = await import(`../engine/${m}.mjs`);
  const was = { mode: globalThis.SALT_ENGINE, strict: globalThis.SALT_ENGINE_STRICT };
  const put = (mode, strict) => { globalThis.SALT_ENGINE = mode; globalThis.SALT_ENGINE_STRICT = strict; };
  const at = (mode, f) => { put(mode, "1"); try { return f(); } finally { put("js"); } };
  const fn = (name) => W.registered.get(name).fn;
  /* the same asked under each setting of the switch: what it gave, or what was thrown, a difference found at both among it */
  const each = (f, modes = ["js", "both", "wasm"]) => modes.map((m) => { try { return at(m, f); } catch (e) { return "threw " + String(e && e.message).slice(0, 400); } });
  /* how often the compiled engine has handed a call back to the JavaScript */
  const left = () => Object.entries(W.differences()).reduce((n, [k, v]) => n + (k.endsWith(" answered by the JavaScript") ? v : 0), 0);
  const words = (x) => { try { return W.teller({ own: () => 0, fn: () => -1 }).say(x); } catch { return "not carried: " + J(x); } };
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
    const off = [], known = W.compiled.exports(), stand1 = [];
    for (const [group, ms] of Object.entries(GROUPS)) for (const m of ms) {
      const its = { ...(M[m].default && typeof M[m].default === "object" ? M[m].default : {}), ...M[m] };
      for (const [k, f] of Object.entries(its)) {
        const n = m + "." + k, r = W.registered.get(n);
        if (k === "default" || NAMES[k] === f) continue;
        if (typeof f === "function") { if (!(r && r.fn === f && r.group === group && known.has(n))) off.push(n); } else stand1.push([n, f]);
      }
    }
    ok(J(off.sort()) === J(STAY) && known.size === W.registered.size + stand1.length && W.registered.size > 400, `T1 every export of the thirteen modules but the four that stay JavaScript is under the switch in its own group and known to the compiled engine, ${W.registered.size} in all: ` + J(off));
    /* a table, a list, a figure or a word that a module exports is one of the crate's own as well: a pattern goes as its source */
    const apart1 = stand1.map(([n, v]) => [n, v instanceof RegExp ? words(v.source) + v.flags : words(v), known.has(n) ? words(W.compiled.ask(known.get(n)[0], [], 0)) : "not there"]).filter(([, js, rust]) => js !== rust);
    ok(stand1.length > 30 && apart1.length === 0, `T1 what they export that is no function, ${stand1.length} in all, stands in the compiled engine to the letter: ` + J(apart1.slice(0, 3)));
    /* asked of a fresh process, since an earlier section may have made the compiled engine: one recorded call of every export that has one JSON says */
    const calls = 'const W = await import("./engine/wasm.mjs"); for (const m of ' + J(MODULES) + ') await import("./engine/" + m + ".mjs");'
      + ' const all = JSON.parse((await import("node:fs")).readFileSync("test/fixtures/engine-calls.json", "utf8")); let n = 0;'
      + ' for (const [name, texts] of Object.entries(all)) { const t = texts.find((x) => !x.includes("\\\\u0000")); if (t && W.registered.has(name)) { n++; try { W.registered.get(name).fn(...JSON.parse(t)); } catch { } } }'
      + ' console.log("T1 " + JSON.stringify({ n, made: W.made(), compared: W.shadowed().compared }));';
    const env = { ...process.env, SALT_ENGINE: "js" }; delete env.SALT_ENGINE_STRICT;
    const r1 = spawnSync(process.execPath, ["--input-type=module", "-e", calls], { cwd: REPO, env, encoding: "utf8", timeout: 60000 });
    let t1; try { t1 = JSON.parse(r1.stdout.split("\n").find((l) => l.startsWith("T1 ")).slice(3)); } catch { t1 = { failed: (r1.stderr || r1.stdout || "").slice(-300) }; }
    ok(t1.n > 200 && t1.made === false && t1.compared === 0, "T1 with the switch at js, a call of every export leaves the compiled engine unmade: " + J(t1));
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
    const small = J({ PRODUCTS: { salt: { id: "salt", name: "Salt", unit: "unit" } }, PROD_ORDER: ["salt"], roster: [WHO], associates: [], partners: [], STATED_STOCK: 5, NOTES: {},
      purchases: [{ supplier: "SQ1-SSS", date: "2026-12-01", qty: 10, total: 700, cash: 700, receivedQty: 10, status: "paid" }], sales: [{ customer: WHO, date: "2026-12-10", qty: 1, total: 100, cost: 70, cash: 100, deliveredQty: 1 }] });
    const room2 = 'const W = await import("./engine/wasm.mjs"), { pricingFromBook } = await import("./engine/book-inputs.mjs"); const text = (await import("node:fs")).readFileSync(' + J(FROZEN_BOOK) + ', "utf8"), out = []; globalThis.SALT_ENGINE_STRICT = "1"; let e = null;'
      + ' const one = (mode, book, day) => { globalThis.SALT_ENGINE = mode; pricingFromBook(JSON.parse(book), new Date(day)); const was = e; e = W.engine(); return [was === null || was === e, e.salt_held()]; }; const beside = Array.from({ length: 20 }, () => one("both", ' + J(small) + ', "2026-12-20T04:00:00Z"));'
      + ' for (let i = 0; i < 3; i++) out.push(one("wasm", text, "2026-10-16T04:00:00Z")); console.log("T2 " + JSON.stringify([...out, beside[0], beside[19], [beside.every((x) => x[0]), W.shadowed().compared]]));';
    const r2 = spawnSync(process.execPath, ["--input-type=module", "-e", room2], { cwd: REPO, env, encoding: "utf8", timeout: 60000 });
    let t2; try { t2 = JSON.parse(r2.stdout.split("\n").find((l) => l.startsWith("T2 ")).slice(3)); } catch { t2 = (r2.stderr || r2.stdout || "").slice(-300); }
    ok(Array.isArray(t2) && t2.length === 6 && t2.every((x) => x[0]) && t2[1][1] === t2[0][1] && t2[2][1] === t2[0][1] && t2[0][1] < 24 * 2 ** 20, "T2 what a call used is given back: the instance holds no more after the third whole pricing than after the first: " + J(t2));
    ok(Array.isArray(t2) && t2.length === 6 && t2[3][1] === t2[4][1] && t2[4][1] < t2[0][1] && t2[5][1] === 20, "T2 and at both: no more after the twentieth pricing of a small book than after the first: " + J(t2));
    const js2 = at("js", () => price(small, "2026-12-20T04:00:00Z")), again = [];
    for (let i = 0; i < 5; i++) again.push(at("wasm", () => price(small, "2026-12-20T04:00:00Z")) === js2);
    ok(again.every(Boolean) && W.engine() === big[0].e && left() === n2, "T2 a small book priced five times over on one instance is the same each time: " + J(again));
    /* a table of the engine's own that is read often gets an index of its keys: it must outlive the call that made it */
    const band = () => [{ PRODUCTS: { salt: { id: "salt", name: "Salt", unit: "unit", reward: true }, oil: { id: "oil", name: "Oil", unit: "unit" } }, PROD_ORDER: ["salt", "oil"], roster: [WHO], associates: [], purchases: [], sales: [], NOTES: {} },
      { approved: [{ id: ID(1), status: "approved", collection: "roster", row: { code: "ZZ9-QQQ", kind: "customer", tiers: { oil: 0.1 }, unit: "band" }, entry: { at: ID(1), payload: { mode: "addid", code: "ZZ9-QQQ", kind: "customer" } } }] }, null, { today: "2026-12-20", driftBooks: ["salt", "oil"] }];
    const one2 = () => J(M.apply.planBatch(...band())), js3 = at("js", one2), own2 = left(), odd2 = at("wasm", () => { let bad = 0; for (let i = 0; i < 300; i++) { M.pricing.default.markOk(0.1, { band: { ceiling: { x: 2 } }, drift: { min: -0.3, max: 0.3 } }); if (one2() !== js3) bad++; } return bad; });
    ok(odd2 === 0 && /ZZ9-QQQ/.test(js3) && left() === own2, "T2 one question asked three hundred times of one instance is answered the same three hundred times, by the Rust: " + odd2 + " otherwise, " + (left() - own2) + " by the JavaScript");
    /* a key of the call's own making is known there by a number the next call's own takes */
    const key2 = (total) => Object.keys(M.held.withPending({ sales: [], state: { OPEN: { byKey: {}, position: {} } } }, { rid: "s901", customer: WHO, date: "2026-11-05", qty: 1, total, cash: 0 }).state.OPEN.byKey).join(), keys2 = each(() => [120, 121, 122].map(key2).join());
    ok(keys2.every((x) => x === [120, 121, 122].map((n) => WHO + "|2026-11-05|" + n).join()), "T2 a key that one call made is not taken for the next one's: " + J(keys2));
    /* and two texts of the caller's, too long to go as numbers: each is a key in a call of its own, then both in one, and neither keeps the number a call gave it */
    const long2 = ["a", "b"].map((c) => WHO + c.repeat(30)), trip2 = (...who) => fn("position.tripFault")(who.map((customer, i) => ({ trip: "t261201", customer, date: "2026-12-01", product: i ? "oil" : "salt" })));
    const who2 = each(() => J([trip2(long2[0]), trip2(long2[1]), trip2(...long2)]));
    ok(who2.every((x) => x === J([null, null, "trip t261201 names more than one customer, and a trip is one customer's"])), "T2 nor is a long text of the caller's that one call had for a key: " + J(who2));

    /* ---- T3 ---- */
    const { days, stretches } = await import("../tools/engine-days.mjs");
    const d3 = [{}, { odd: true }, { mix: true }].map((how) => days({ seed: 1215, count: 12, ...how }));
    ok(d3.every((d) => d.days === 12 && d.differ === 0 && d.booked > 20 && d.refused > 5), "T3 thirty-six booking days, plain, with odd rows and with the engines taking turns, leave the same book by either engine: " + J(d3.map((d) => [d.entries, d.booked, d.refused, d.differ, d.told.slice(0, 1).map((t) => t.slice(0, 300))])));
    const h3 = [{}, { guard: true }, { odd: true }].map((how, i) => stretches({ seed: 1215 + i, count: 4, len: 40, ...how }));
    ok(h3.every((d) => d.stretches === 4 && d.differ === 0 && d.booked > 80 && d.onNew > 1), "T3 and so do four hundred entries, forty to a book that is held for all of them, some on a row that an earlier one made, the suite's look at it taken and not: " + J(h3.map((d) => [d.entries, d.booked, d.onNew, d.differ, d.told.slice(0, 1).map((t) => t.slice(0, 300))])));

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
    /* and as the Book books: into the caller's own book, where what the batch had changed before the mint asked must be written as well */
    const ctx4 = (over) => ({ today: "2026-12-20", driftBooks: ["salt"], reward: null, pricing: null, ...over }), n4 = left();
    const t4c = each(() => { const b = world(), staged = { approved: [sale(1), sale(2)] }, how = ctx4({ ...minter(), sortBook: M.sort.sortBook, pinnedInMaster: () => false }), r = M.apply.applyInto(b, M.apply.planBatch(b, staged, notes, how), staged, notes, how); return J([r.book === b, b.sales.map((s) => s.rid), b.STATED_STOCK, b.QUEUE_COMMITTED]); });
    ok(t4c.every((x) => x === J([true, ["s001", "s002"], 17, ID(2)])) && left() === n4, "T4 what a batch had changed in the caller's own book before its mint asked the engine is written there too: " + J(t4c));
    /* what a mint hands over stands beside the call it is asked by, and is asked about again after it */
    const t4d = each(() => { const mine = { cash: 5, settledRM: 2, note: "a note of more than twenty-four letters" }, b = world(), staged = { approved: [sale(1)] }, p = M.apply.planBatch(b, staged, notes, ctx4()), said = [], paid = () => said.push(fn("position.txPaid")(mine));
      M.apply.applyEntry(b, p.items[0], ctx4({ staged, notes, moves: M.apply.movesOf(p, p.items[0]), nextRid: (rows, prefix) => { paid(); return (n) => prefix + (900 + n); } }));
      for (let i = 2; i < 5; i++) { M.apply.planBatch(world(), { approved: [sale(i)] }, notes, ctx4()); paid(); } return J([said, b.sales.map((s) => s.rid)]); });
    ok(t4d.every((x) => x === J([[7, 7, 7, 7], ["s901"]])) && left() === n4, "T4 what a mint handed the engine while a call was running is still what it was after that call: " + J(t4d));
    /* and where the call writes nothing after it asked: made twice, it would lay the second row where the first stands */
    const t4e = each(() => { const rows = [{ cash: 5, settledRM: 2 }, { cash: 50, settledRM: 20 }], said = [], paid = (r) => { said.push(fn("position.txPaid")(r)); return null; }, o = { id: "o1", status: "done", customer: WHO, date: "2026-12-01", qty: 1, total: 100, rid: "s1" };
      let one; const how = { room: () => paid(one) }, stale = rows.map((r) => { one = r; return M.stages.holdStale(o, how).stale; }); rows.forEach(paid); return J([said, stale]); });
    ok(t4e.every((x) => x === J([[7, 70, 7, 70], [true, true]])) && left() === n4, "T4 and so is what a function handed it in a call that writes nothing after: " + J(t4e));

    /* ---- T5 ---- */
    const rows5 = () => [{ rid: "s1", date: "2026-12-02", customer: WHO }, { rid: "s2", date: "2026-12-01", customer: WHO }];
    const trip = "t1791900000100", ordered = () => world({ PRODUCTS: { salt: { id: "salt", name: "Salt", unit: "unit" }, oil: { id: "oil", name: "Oil", unit: "unit" } }, PROD_ORDER: ["salt", "oil"], sales: [{ customer: WHO, date: "2026-12-19", qty: 1, total: 100, cost: 50, cash: 0, deliveredQty: 0, rid: "s9001" }, { customer: WHO, date: "2026-12-19", product: "oil", qty: 2, total: 200, cost: 100, cash: 0, deliveredQty: 0, rid: "s9002", trip }] });
    const correction = (fields) => ({ approved: [{ id: ID(4), status: "approved", collection: "sales", row: {}, amends: "s9001", amendKind: "Correction", entry: { at: ID(4), payload: { mode: "amend", direction: "SELL", party: WHO, product: "salt", rid: "s9001", orderKey: WHO + "|2026-12-19|100", date: "2026-12-20", kind: "Correction", cash: 0, kg: 0, fields } } }] });
    const order5 = (key) => [world({ state: { OPEN: { byKey: { "K\u{1F600}": { rid: "s1" } } } } }), { payload: { orderKey: "other" } }, { status: "pending", entry: `{"payload":{"orderKey":"${key}"}}` }];
    const EDGES = [
      /* the Rust answers these itself */
      [true, "a comparator that gives no figure", "pricing.walkSizes", () => [{ rungs: [1, 2, 3] }, [9, 8, 7, 6, 5, 4, 3, 2, 1, "x"]]],
      [true, "a reason that begins with an emoji", "oneoff.reasonOf", () => [{ oneOff: "\u{1F600} cafe,  a good reason" }]],
      [true, "a character whose halves come of two texts", "rid.ridOf", () => ["s\ud83c", "\udf3esawah"]],
      [true, "a key one half raw and one half escaped", "stages.ackRowWanted", () => order5("K\ud83d\\ude00")],
      [true, "a day held in a list", "stages.klDate", () => [["2026-12-20"]]],
      [true, "an order corrected onto the trip of another book's", "apply.planBatch", () => [ordered(), correction({ trip }), null, { today: "2026-12-20" }]],
      [true, "the words of a figure that holds half a character", "apply.planBatch", () => [world(), { approved: [{ id: ID(1), status: "approved", collection: "tierset", row: { tiers: { [WHO]: { salt: { x: "a\ud800b" } } } }, entry: { at: ID(1), payload: {} } }] }, null, { today: "2026-12-20", driftBooks: ["salt"] }]],
      [true, "a Date the engine makes a copy of", "apply.applyBatch", () => [world({ sales: [{ rid: "s7", customer: WHO, date: "2026-12-19", qty: 1, total: 100, cost: 50, cash: 0, deliveredQty: 0, seen: new Date(5) }] }), { approved: [sale(1)] }, notes, { today: "2026-12-20", driftBooks: ["salt"], nextRid: M.rid.nextRid, sortBook: M.sort.sortBook, pinnedInMaster: () => false }]],
      [true, "a pair that is none", "position.renameInBook", () => [{ roster: [WHO] }, [5]]],
      [true, "a list as long as no figure says", "position.restockPlan", () => [{ rows: [{ date: "abc", qty: 1, total: 100, customer: WHO }], today: new Date("2026-12-01"), purchases: [], shelf: 5, sizes: [1], lots: [] }]],
      [true, "a field of what is not there", "position.txStat", () => [null]],
      [true, "a frozen Map, which is written in all the same", "stages.rowFor", () => [{ id: "o1", code: WHO, product: "salt", status: "accepted", ledgerKey: WHO + "|2026-12-01|100" }, { byKey: new Map([[WHO + "|2026-12-01|100", { rid: "s1" }]]) }, Object.freeze(new Map()), "a reader"]],
      /* the JavaScript answers these, in its own words */
      [false, "a product named as something every object has", "position.rewardStep", () => [[{ rid: "s1", customer: WHO, date: "2026-12-01", qty: 1, total: 100, cash: 0, product: "constructor" }], "constructor"]],
      [false, "a Map where a list is walked", "sort.outOfOrder", () => [new Map([["a", { date: "2026-12-02" }], ["b", { date: "2026-12-01" }]])]],
      [false, "a list with a key of its own", "sort.sortRecords", () => [Object.assign(rows5(), { seen: 1 })]],
      [false, "a Date with a key of its own", "sort.dateOf", () => [{ date: Object.assign(new Date(5), { seen: 1 }) }]],
      [false, "a list with a hole and a key of its own, as many keys as places", "pricing.walkSizes", () => [{ rungs: [1] }, Object.assign([, 2], { seen: 1 })]],
      [false, "a row of a class", "sort.sortRecords", () => [[new (class Row { date = "2026-12-02"; day() { return this.date; } })(), { date: "2026-12-01" }]]],
    ];
    for (const [rust, what, name, make] of EDGES) { const r = ask(name, make); ok(r.same && r.own === rust && (!rust || !r.found), `T5 ${what}, ${name}, ${rust ? "by the Rust as by the JavaScript" : "is the JavaScript's to answer"}: ` + cut(r)); }
    /* where the language quotes the source, the engine has none to quote, and says the rest */
    const quoted5 = ask("sort.sortBook", () => [{ purchases: [], sales: 5 }]);
    ok(quoted5.own && !quoted5.found && /TypeError: recs\.forEach is not a function"/.test(quoted5.js) && quoted5.rust === quoted5.js.replace("recs.", ""), "T5 a refusal that quotes the source is the Rust's to give, in the same words but those: " + cut(quoted5));
    /* an object that will not be written in is known before anything is written: the refusal is the language's, and the caller's book is as it was, where the JavaScript leaves half of it changed */
    const STUCK5 = { "a frozen row": (b) => Object.freeze(b.sales[1]), "a field that is only read": (b) => Object.defineProperty(b.sales[1], "customer", { value: WHO, writable: false }), "a field that a getter alone answers": (b) => Object.defineProperty(b.sales[1], "customer", { get: () => WHO }),
      "a frozen row that inherits nothing": (b) => Object.freeze(Object.setPrototypeOf(b.sales[1], null)), "a map that takes no new key": (b) => { b.PLACED = Object.preventExtensions({ [WHO]: "Tawau" }); },
      "a list whose length is only read": (b) => Object.defineProperty(b.sales, "length", { writable: false }) };
    const lot5 = { ...sale(1), collection: "purchases", row: { date: "2026-12-20", supplier: "ZZ2-BBB", qty: 1, total: 60, cash: 0, receivedQty: 1 } }, two5 = () => ({ approved: [structuredClone(lot5), sale(2)] });
    const grow5 = (b) => { const how = ctx4({ nextRid: M.rid.nextRid, sortBook: M.sort.sortBook }), st = two5(); M.apply.applyInto(b, M.apply.planBatch(b, st, notes, how), st, notes, how); }, name5 = (b) => M.apply.applyRename(b, { from: WHO, to: "ZZ1-NEW", pairs: [[WHO, "ZZ1-NEW"]] });
    const stuck5 = Object.entries(STUCK5).map(([what, make]) => {
      const [js, rust] = ["js", "wasm"].map((m) => { const b = world({ sales: rows5(), roster: [WHO] }), n = left(); make(b); const was = J(b); let r; try { at(m, () => (/length/.test(what) ? grow5 : name5)(b)); r = "gave"; } catch (e) { r = e.constructor.name + ": " + e.message; } return [r, J(b) === was, left() - n]; });
      return [what, js[0] === rust[0] && /^TypeError: Cannot (assign to read only|set|add) property/.test(rust[0]), js[1], rust[1], js[2] + rust[2]];
    });
    ok(stuck5.every(([, same, js, rust, n]) => same && !js && rust && n === 0), "T5 a book with an object that will not be written in is refused in the language's words, and nothing of it is written: " + J(stuck5));
    /* and one whose field answers by a getter and takes by a setter is written through it, once, and on the row itself */
    const heard5 = [], through5 = at("wasm", () => { const b = world({ sales: rows5(), roster: [WHO] }), row = b.sales[1]; let to = WHO; Object.defineProperty(row, "customer", { get: () => to, set(v) { heard5.push([v, this === row]); if (this === row) to = v; }, enumerable: true, configurable: true }); name5(b); return b.sales.map((r) => r.customer); });
    ok(J([through5, heard5]) === J([["ZZ1-NEW", "ZZ1-NEW"], [["ZZ1-NEW", true]]]), "T5 a field that takes by a setter is written through it, once: " + J([through5, heard5]));
    /* what the engine joins of two halves is one character where it lies, and so the same key as the whole one and equal to it: read off its own memory */
    const whole5 = at("wasm", () => fn("rid.ridOf")("a rid of more than twenty-four letters \ud83c", "\udf3esawah")), X5 = W.engine(), u5 = new Uint32Array(X5.memory.buffer), a5 = u5[X5.salt_desk(16) >>> 2];
    const raw5 = Buffer.from(X5.memory.buffer, a5 + 16, u5[a5 >>> 2]).toString("hex"), lies5 = Buffer.from(whole5).toString("hex");
    ok(whole5 === "a rid of more than twenty-four letters \u{1F33E}sawah" && raw5 === lies5, "T5 two halves of a character that the engine lays side by side are one from there on: " + J([whole5, raw5, lies5]));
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
    /* the mint answers with a word of a class, which cannot cross: known to the compiled engine's side only after the mint has been asked */
    const classy = (asked) => (rows, prefix) => { asked.push([rows.length, prefix]); return (n) => { asked.push(n); return new String(prefix + (900 + n)); }; };
    const n6 = left(), b6 = ["js", "wasm"].map((m) => tap(classy)(m));
    ok(same3(b6) && /"asked":\[\[0,"s"\],1\]/.test(b6[0]) && /"rids":\["s901"\]/.test(b6[0]) && left() === n6 + 1, "T6 a call handed back after the mint was asked asks it nothing twice: " + J(b6));
    /* the sales are frozen, so the row cannot be put in: the engine's own refusal, in the language's words */
    const n6b = left(), i6 = ["js", "wasm"].map((m) => tap(mint, (b) => Object.freeze(b.sales))(m));
    ok(same3(i6) && /threw TypeError: Cannot add property 0, object is not extensible/.test(i6[0]) && /"asked":\[\[0,"s"\],1\]/.test(i6[0]) && left() === n6b, "T6 a refusal that comes after the mint was asked is the Rust's own, and the mint is asked nothing twice: " + J(i6));
    tap.own = new Error("the mint is empty");
    const c6 = all3(() => tap((asked) => () => { asked.push("mint"); throw tap.own; }));
    ok(same3(c6) && /threw its own/.test(c6[0]) && /"asked":\["mint"\]/.test(c6[0]), "T6 what the mint throws reaches the caller as itself: " + J(c6));
    const d6 = quiet(() => ["js", "both"].map((m) => tap((asked, ctx) => (rows, prefix) => { asked.push("mint"); Object.freeze(ctx); return () => prefix + "900"; })(m, "0")).map((x) => x.replace(/"own":(true|false)/, "")));
    ok(same3(d6) && /"rids":\["s900"\]/.test(d6[0]), "T6 at both, live, a mint that freezes what holds it costs the caller nothing: " + J(d6));
    const f6 = () => 1, held6 = each(() => { const o = { date: f6 }; return M.sort.dateOf(o) === f6 && o.date === f6; });
    ok(J(held6) === "[true,true,true]", "T6 a function handed in and handed back is the caller's own: " + J(held6));
    const lot = (sup, total) => ({ rid: "p1", supplier: sup, product: "salt", date: "2026-10-01", qty: 10, total, cash: total, receivedQty: 10 }), list6 = [1];
    const g6 = ask("position.vendorStats", () => [[lot(list6, 500), lot(list6, 510)], "2026-10-10", { key: (p) => p.supplier }]);
    ok(g6.same && g6.own && !g6.found, "T6 a function that answers with an object of the arguments answers the compiled engine with that same one: " + cut(g6));
    let read6 = 0; const h6 = each(() => { const b = { purchases: [], sales: rows5(), get roster() { read6++; throw new Error("the roster is not loaded"); } }; return J([M.sort.sortBook(b), b.sales.map((r) => r.rid)]); });
    ok(same3(h6) && read6 > 0, "T6 a getter that throws and is never read by the engine is no fault of the call's: " + J(h6));

    /* ---- T7 ---- */
    const sold = Array.from({ length: 28 }, (_, i) => ({ date: "2026-11-" + String(i + 1).padStart(2, "0"), qty: 1 }));
    const long7 = () => [{ today: "2026-11-29", rows: structuredClone(sold), free: 0, leadDays: 3, reviewDays: 14, tiers: [{ qty: 1e-6, total: 5e-5 }, { qty: 5, total: 260 }] }], stood7 = () => { at("wasm", () => M.pinned.isPinned(WHO)); return W.engine(); };
    let was7 = stood7();
    const l7 = ask("position.restockPlan", long7);
    ok(l7.same && !l7.own && W.engine() !== was7, "T7 a mix of lots that takes more turns than a call is allowed is the JavaScript's to finish, and the instance that was asked it is asked nothing more: " + cut(l7));
    /* the same asked by a mint: what the call around it had made lies in the instance that is done */
    const n7 = left(), i7 = ["js", "wasm"].map((m) => tap((asked) => (rows, prefix) => { asked.push(J(fn("position.restockPlan")(...long7())).length); return (n) => prefix + (900 + n); })(m));
    ok(same3(i7) && /"asked":\[\d{3,}\]/.test(i7[0]) && /"rids":\["s901"\]/.test(i7[0]) && left() === n7 + 2, "T7 and so is the call whose mint asked it: " + J([i7, left() - n7]));
    was7 = stood7();
    /* eight texts of four million letters: the call is answered, and the instance has grown past what one may hold */
    const wide7 = Array.from({ length: 8 }, (_, i) => String(i).repeat(4 << 20)), n7b = left(), by7 = at("wasm", () => M.oneoff.markOf({ side: "under", by: 1, wide7 }, "w").by);
    ok(by7 === 1 && left() === n7b && was7.salt_held() > 48 * 2 ** 20 && stood7() !== was7, "T7 an instance grown too large by a call answers it, and is asked nothing more: " + J([by7, left() - n7b, was7.salt_held(), W.engine() !== was7]));
    /* the room may end while a thing is being handed over, before the engine is asked anything: one text of eight million letters and nowhere to lay it */
    const brim = stood7(), n7c = left(); brim.memory.grow(1152 - brim.memory.buffer.byteLength / 65536);
    const o7 = at("wasm", () => M.oneoff.markOf({ side: "under", by: 1, wide7: "w".repeat(8 << 20) }, "w").by);
    ok(o7 === 1 && left() === n7c + 1 && W.engine() !== brim, "T7 a call whose own arguments there is no room for is the JavaScript's, and that instance is asked nothing more: " + J([o7, left() - n7c, W.engine() !== brim]));
    stood7();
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
    ok(/o\.on\(k::includes\)\.includes\(p\.get\(k::z\)\)/.test(seen8), "T8 a method of what may be nothing is refused before what it is handed is worked out: " + ((/pub fn z\([\s\S]{0,160}/.exec(seen8) || [seen8.slice(0, 200)])[0]));
    /* a function made inside another tidies up after itself, but where something outside it is told what it made: a name there has no barrier to see that */
    const GOES = "const l = []; for (const x of o) l.push([x, d]);", ENDS = [
      [`const f = (d) => { ${GOES} return l.length > 1 ? l[0] : null; }; return [f(1), f(2)];`, "js::tidy", "one that goes round"],
      [`const g = (d) => { ${GOES} return l; }, f = (d) => { const a = g(d); return a.length > 1 ? a[0] : null; }; return [f(1), f(2)];`, "js::tidy", "one that asks one that does"],
      ["const f = (d) => { let n = 0; for (const x of o) n += [x, d].length; return n; }; return [f(1), f(2)];", "js::Region", "one that answers a figure"],
      ["const f = (d) => [o, d]; return [f(1), f(2)];", "", "one that makes its answer and no more"],
      [`let z = null; const f = (d) => { ${GOES} z = l; return l[0]; }; return [f(1), f(2), z];`, "", "one that sets a name outside it"],
      [`let z = null; const h = (l) => { z = l; return 1; }, f = (d) => { ${GOES} h(l); return l[0]; }; return [f(1), f(2), z];`, "", "one that asks one that does"],
      [`let z = null; const f = (d) => { ${GOES} l.forEach((e) => { z = e; }); return l[0]; }; return [f(1), f(2), z];`, "", "one whose own function does"],
      [`let z = null; const h = (l) => { z = l; return 1; }, f = (d, e = h([d])) => { ${GOES} return l[0]; }; return [f(1), f(2), z];`, "", "one that does where it is handed nothing"],
      [`let z = null; const h = (l) => { z = l; return 1; }, f = ({ d, e = h([d]) }) => { ${GOES} return l[0]; }; return [f(o), f(o), z];`, "", "one that does where a field is not there"],
      ["let z = null; const r = y(o, (l) => { z = l; }); return [r, z];", "", "one that tells a function the one around it was handed", `function y(o, tell) { const f = (d) => { ${GOES} tell(l); return l[0]; }; return [f(1), f(2)]; }`],
    ], ends8 = write(ENDS.map(([body, , , before = ""], i) => `${before}\nexport function z${i}(o) { ${body} }`).join("\n")).split(/let f = (?=move \|)/).slice(1).map((t) => (/^move \|[^|]*\| -> \w+ \{\s*(?:let _r = )?(js::(?:tidy|Region)\b)?/.exec(t) || [])[1] || "");
    const off8 = ENDS.filter(([, end], i) => ends8[i] !== end).map(([, end, why]) => [why, end]);
    ok(ends8.length === ENDS.length && off8.length === 0, "T8 a function inside another has an end of its own where it keeps what it makes to itself, and nowhere else: " + J([ends8, off8]));
    /* and so does one handed to a function of the engine's: that one may write the answer into something older, which would hold all it was worked out of */
    const TOLD = [
      ["(d) => { const l = o.map((x) => [x, d]); return l[0]; }", "js::tidy", "one that makes things on the way"],
      ["(d) => o.filter((x) => x === d).length", "js::Region", "one that answers a figure", 1],
      ["(d) => o[d]", "", "one that makes nothing"],
      ["(d) => { z = [d]; return z; }", "", "one that sets a name outside it"],
    ], told8 = write("function y(m, k, f) { return (m[k] = f(k)); }\nfunction w(m, k, f) { let n = 0; n = f(k); return (m[k] = n + 1); }\n"
      + TOLD.map(([f, , , n], i) => `export function z${i}(o) { let z = null; const m = {}; ${n ? "w" : "y"}(m, "a", ${f}); return [m, z]; }`).join("\n")).split(/&(?=\|d\|)/).slice(1).map((t) => (/^\|d\| \{?\s*(?:let _r = )?(js::(?:tidy|Region)\b)?/.exec(t) || [])[1] || "");
    const not8 = TOLD.filter(([, end], i) => told8[i] !== end).map(([, end, why]) => [why, end]);
    ok(told8.length === TOLD.length && not8.length === 0, "T8 and so has one handed to another function of the engine's: " + J([told8, not8]));
    /* what the module itself keeps between two calls would point at what the first one made */
    const kept8 = write("let seen = null;\nexport function z(o) { seen = o.list; return seen.length; }");
    ok(/^REFUSED\n[\s\S]*a module's own name set by a function: seen = o\.list/.test(kept8), "T8 a name of the module's own that a function sets is refused: " + J(kept8.slice(0, 200)));
    /* a row says which fields it holds by one bit each, the last six of the word's number: two that share one are both looked for where either stands */
    const words8 = [...generate(src).get("engine-rs/src/rt/words.rs").split("= [")[1].split("\n];")[0].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]), book8 = JSON.parse(frozen);
    const fields8 = [...new Set(book8.sales.concat(book8.purchases).flatMap(Object.keys))], bits8 = new Set(fields8.map((k) => words8.indexOf(k) & 63));
    ok(fields8.length > 30 && fields8.every((k) => words8.indexOf(k) > 0) && bits8.size === fields8.length, "T8 the fields the book's rows carry have numbers no two of which share a bit: " + J([words8.length, fields8.length, bits8.size]));

    /* ---- T9 ---- */
    const live = await import("../tools/engine-workerd.mjs");
    let r9; try { r9 = await live.inWorkerd(live.calls(), JSON.parse(frozen)); } catch (e) { r9 = { failed: String(e && e.message).slice(0, 600), faults: [] }; }
    ok(r9.runtime === "Cloudflare-Workers" && r9.exports === W.registered.size && r9.calls > 5000 && r9.compared === r9.calls && r9.refused > 5 && r9.faults.length === 0,
      "T9 the recorded calls, and four thousand figures the language leaves to the runtime, are answered alike by both engines inside workerd: " + J({ ...r9, faults: r9.faults.length, first: r9.faults[0] }));

    /* ---- T10 ---- */
    /* a page's road (the last argument of `held`): the book it names, the render's cache and the state it raises are this test's own. `asks` counts
       what the compiled engine is asked, `made` its instances, `gone` how often what stands is let go of, `laid` the objects and lists sent */
    const { held } = await import("../engine/twins.mjs"), { binary } = await import("#salt-engine-binary"), { inputsFromBook } = await import("../engine/book-inputs.mjs"), RULES = (await import("../engine/rules.mjs")).default;
    const Instance = WebAssembly.Instance; let asks = 0, made = 0, gone = 0, laid = 0, now10 = Date.UTC(2031, 0, 1, 15, 59);
    WebAssembly.Instance = function (m, i) { made++; const x = new Instance(m, i).exports; return { exports: { ...x, salt_ask: (no, n) => { asks++; return x.salt_ask(no, n); }, salt_let_go: (n) => { gone++; return x.salt_let_go(n); }, salt_hold_object: (n) => { laid++; return x.salt_hold_object(n); }, salt_hold_list: (n) => { laid++; return x.salt_hold_list(n); } } }; };
    try {
      const row = (cash, over = {}) => ({ rid: "s1", customer: WHO, date: "2026-12-01", qty: 1, total: 100, cash, ...over }), lot10 = (cash) => ({ rid: "p1", supplier: "SQ1-SSS", date: "2026-11-01", qty: 5, total: 300, cash, receivedQty: 5 });
      const faces = (road, to = {}) => { for (const m of MODULES) to[m] = road.face(m, [...road.exports().keys()].filter((k) => k.startsWith(m + ".")).map((k) => k.slice(m.length + 1)), {}); return to; };
      const page = () => {
        const b = { PRODUCTS: { salt: { id: "salt", name: "Salt", unit: "unit" } }, PROD_ORDER: ["salt"], roster: [WHO], STATED_STOCK: 4, sales: [row(0), row(0, { rid: "s2", date: new Date(5), deliveredQty: 10, amend: [{ kind: "Fulfilment", date: "2026-12-02", kg: 0 }] })], purchases: [lot10(0)] };
        const p = { b, at: 0, cache: null, state: () => p.at, memo: () => p.cache, book: () => [b.sales, null, b.purchases] };
        return faces(p.road = held(binary, () => now10, p), p);
      };
      const got = (f) => { try { return f(); } catch (e) { return e === own10 ? "its own error" : e.constructor.name + ": " + e.message; } }, own10 = new Error("not loaded");
      /* a sale and a lot of the book and a row of nobody's, each now paid `n`: what is said of each, and again with an argument more, so that no answer is
         kept; and between them the units a step of the other sale handed over, a change deep in it alone */
      const a = page(), [s10, t10] = a.b.sales, [p10] = a.b.purchases, l10 = row(0);
      const paid = (n) => { s10.cash = p10.cash = l10.cash = t10.amend[0].kg = n; return [a.position.txPaid(s10), a.position.txPaid(s10, 1), a.position.poCash(p10), a.position.poCash(p10, 1), (a.position.txHandSteps(t10)[0] || {}).u, a.position.txPaid(l10), a.position.txPaid(l10, 1)].join(); };
      const said10 = [[paid(1), paid(2)]];
      a.cache = {}; said10.push([paid(3), paid(4)]);
      a.at++; said10.push([paid(5), paid(6)]);
      a.cache = {}; said10.push([paid(7), paid(8)]);
      a.cache = null; said10.push([paid(9), paid(10)]);
      const all7 = (n) => Array(7).fill(n).join(), stood = (n) => [n, n, n, n, n, n + 1, n + 1].join();
      ok(J(said10) === J([[all7(1), all7(2)], [all7(3), stood(3)], [all7(5), stood(5)], [all7(7), stood(7)], [all7(9), all7(10)]]),
        "T10 on a page the book is looked over when a render's cache opens and when the state moves, and taken as it stands between; a row that is not the book's, and a question with no cache open, trust nothing: " + J(said10));
      /* a sale taken out of the book is nobody's from the next look on, whatever is written in it then: neither its twin nor what was answered of it */
      const o10 = page(), out10 = o10.b.sales[0], of10 = () => [o10.position.txPaid(out10), o10.position.txPaid(out10, 1)];
      o10.cache = {}; const left10 = [of10()]; o10.b.sales.shift(); o10.at++; left10.push(of10(), of10()); out10.cash = 4; left10.push(of10());
      ok(J(left10) === "[[0,0],[0,0],[0,0],[4,4]]", "T10 a row that has left the page's book is looked at like any other: " + J(left10));
      /* and one asked about before the book has it, put in it and then written in: each question put twice, for a kept answer */
      const i10 = page(), late = row(100, { rid: "s9" }), twice = () => [i10.position.txPaid(late), i10.position.txPaid(late)];
      i10.cache = {}; const in10 = [twice()]; i10.b.sales.push(late); i10.at++; in10.push(twice()); late.cash = 150; i10.at++; in10.push(twice());
      ok(J(in10) === "[[100,100],[100,100],[150,150]]", "T10 a row that was asked about before it came into the page's book is the book's from then on, and what is written in it is seen: " + J(in10));
      /* and a look that ends before it has met the book, for a fault of the page's own as it names it: what was known of the last render's, an answer kept in it too, is known of
         this one no more */
      const u10 = page(), [q10] = u10.b.sales, named = u10.book, of11 = () => got(() => u10.position.txPaid(q10));
      u10.cache = {}; const un10 = [of11(), of11()]; u10.cache = {}; u10.book = () => { throw own10; }; un10.push(of11()); u10.cache = null; q10.cash = 5; un10.push(of11()); u10.book = named; u10.cache = {}; un10.push(of11());
      ok(J(un10) === J([0, 0, "its own error", 5, 5]), "T10 a page whose book cannot be had is answered of what it hands over, and of nothing it was answered before: " + J(un10));
      /* what two askings of one thing cost */
      const k = page(), [s11, d11] = k.b.sales, l11 = row(5), cost = (f) => { const n = asks; f(); f(); return asks - n; }, P11 = k.position;
      k.cache = {};
      const once = [() => k.oneoff.heldWords("partner"), () => P11.ownsCode(WHO, WHO), () => P11.ownsCode(WHO, "ZZ2-BBB"), () => P11.ownsCode("ZZ2-BBB", WHO), () => P11.txPaid(s11), () => k.pricing.withPoints(null), () => k.pricing.withPoints(undefined)];
      const each10 = [() => P11.txHandSteps(s11), () => k.stages.klDate(null), () => P11.klDayOf(WHO), () => P11.ovKey(d11), () => P11.txPaid(l11)];
      const c10 = { once: once.map(cost), each: each10.map(cost), said: once.map((f) => f()) };
      /* and a thing handed to a question that never reads it, which has then met nothing of the engine's */
      c10.unread = got(() => k.held.klToday({})) === got(() => k.held.klToday());
      k.at++; c10.level = cost(once[4]);
      s11.cash = 7; k.at++; c10.moved = [cost(once[4]), once[4]()];
      c10.lists = P11.txHandSteps(s11) !== P11.txHandSteps(s11);
      c10.day = [k.stages.klDate(null)]; now10 = Date.UTC(2031, 0, 1, 16, 1); c10.day.push(k.stages.klDate(null));
      l11.cash = 6; c10.loose = P11.txPaid(l11);
      /* the engine writes in the book itself: what was kept of its rows is of another one */
      c10.key = [P11.ovKey(s11)]; P11.renameInBook(k.b, [[WHO, "ZZ1-NEW"]]); c10.key.push(s11.customer, P11.ovKey(s11));
      k.cache = null; c10.closed = [cost(once[4]), cost(once[0])];
      for (let i = 0; i < 40000; i++) P11.ownsCode(WHO, "Q" + i);
      c10.words = [cost(() => P11.ownsCode(WHO, "Q1"))]; for (let i = 40000; i < 50001; i++) P11.ownsCode(WHO, "Q" + i); c10.words.push(cost(() => P11.ownsCode(WHO, "Q1")));
      ok(J(c10) === J({ once: Array(7).fill(1), each: Array(5).fill(2), said: ["their partner price", true, false, false, 0, null, undefined], unread: true, level: 1, moved: [2, 7], lists: true, day: ["2031-01-01", "2031-01-02"], loose: 6,
        key: [WHO + "|2026-12-01|100", "ZZ1-NEW", "ZZ1-NEW|2026-12-01|100"], closed: [2, 0], words: [0, 1] }) && c10.said[5] === null && c10.said[6] === undefined,
        "T10 a page asks once what it asks of a word, of two, or of a row of the book as it stands; never an answer that is an object or comes of the clock or the zone, nor one of a row that has moved or is not the book's: " + J(c10));
      /* what stands beside the book goes with its render, and the words it brought with it: twenty-four rows of nobody's, each render in another order */
      const g = page(), nobody = Array.from({ length: 24 }, (_, i) => row(i, { customer: "ZZ" + i + "-" + "QRSTUV"[i % 6].repeat(i % 3 ? 3 : 30) })), astray = [], one10 = made;
      for (const step of [1, 5, 7, 11, 13]) { g.cache = {}; for (let i = 0; i < 24; i++) { const x = nobody[(i * step) % 24], y = g.position.ovKey(x, 1); if (y !== `${x.customer}|2026-12-01|100`) astray.push([step, x.customer, String(y).length]); } }
      ok(astray.length === 0 && made === one10, "T10 what one render handed over beside the book is not taken for what the next one does: " + J(astray.slice(0, 3)));
      /* the render's cache is the engine's to write in, and nothing of it is written in the page's own */
      const c = page(), price10 = (snapshot, memo) => snapshot.cost({ B: { ...inputsFromBook(c.b), sales: c.b.sales, purchases: c.b.purchases }, R: RULES, today: new Date("2026-12-20T00:00:00Z"), over: null, W: { buyUnits: 0, selfUse: 0, wavgBuy: 0, stockCost: null }, memo }, "salt");
      const js10 = () => J(at("js", () => price10(M.snapshot.default, {}))), costs = [];
      for (const total of [300, 600]) { c.b.purchases[0].total = total; c.cache = {}; costs.push(J(price10(c.snapshot, c.cache)) === js10(), J(price10(c.snapshot, c.cache)) === js10(), Object.keys(c.cache).length, js10()); }
      ok(costs.length === 8 && costs.filter((x) => x === true).length === 4 && costs[2] === 0 && costs[6] === 0 && costs[3] !== costs[7], "T10 what the engine keeps in a render's cache is its own, is right, and goes with the render: " + J(costs));
      /* a getter that asks the engine about the row it stands in, a cycle, and what is thrown: on a page an error like another */
      const e = page(), self10 = { customer: WHO, cash: 50, get total() { return 2 * e.position.txPaid(self10, 1); } }, loop10 = { side: "under", by: 1 }; loop10.self = loop10; e.cache = {};
      const d10 = [() => e.position.txOwed(self10, 1), () => e.position.txOwed(self10, 1), () => e.oneoff.markOf(loop10, "w"), () => e.position.txOwed({ get total() { throw own10; } }), () => e.sort.sortBook({ purchases: [], sales: 5 }), () => e.position.txGoods(e.b.sales[0])].map(got);
      ok(d10[0] === 100 && d10[1] === 100 && /a cycle$/.test(d10[2]) && d10[3] === "its own error" && /^TypeError: /.test(d10[4]) && d10[5] === 100, "T10 a getter may ask the engine about its own row; a cycle is refused, and what a getter or the engine throws is thrown: " + J(d10));
      /* thirty-six texts of a million letters, on a page with no cache open and in one stretch of a Worker's work, and what stands at the end of it */
      const heavy = (f, many = 36) => { const n = made; for (let i = 0; i < many; i++) f({ side: "under", by: i, pad: String(i).padEnd(1 << 20, "x") }, "w"); return made - n; };
      const w10 = held(binary, () => now10); w10.engine(); e.cache = null;
      const room10 = [heavy(e.oneoff.markOf), heavy(w10.face("oneoff", ["markOf"], {}).markOf)], gone10 = gone; await null; room10.push(gone - gone10);
      ok(J(room10) === "[0,0,1]", "T10 what stands is let go of before it has grown past an instance's room, and in a Worker, where it has come to more than it may keep, when the stretch of work ends: " + J(room10));
      /* a cost read twice in one render, of two views of the book, one of which had a unit in five leave unsold: what was worked out first stands, though between
         the two the engine gives a call up, or grows too large for its instance, or meets a book it cannot be sent. In a render of its own the second view has its own cost */
      const z = page(), seen10 = (selfUse) => z.snapshot.cost({ B: { ...inputsFromBook(z.b), sales: z.b.sales, purchases: z.b.purchases }, R: RULES, today: new Date("2026-12-20T00:00:00Z"), over: null, W: { buyUnits: 5, selfUse, wavgBuy: 0, stockCost: null }, memo: z.cache }, "salt").eff;
      const lost10 = () => got(() => z.position.editEntry("x")), spoilt = () => { const [r] = z.b.sales; r.self = r; z.at++; const s = got(() => z.position.txPaid(r)); delete r.self; z.at++; return s; };
      const first10 = [() => {}, lost10, () => heavy(z.oneoff.markOf, 64) > 0, spoilt].map((between) => { z.cache = {}; const n = made; return [seen10(0), between(), seen10(1), made > n]; });
      /* and a render that ends with its instance: the next one's cache is its own */
      z.cache = {}; first10.push(seen10(0)); lost10(); z.cache = {}; first10.push(seen10(1));
      ok(J(first10) === J([[60, undefined, 60, false], [60, "NotCarried: not carried: the language's own 'at' of string", 60, true], [60, true, 60, true], [60, "NotCarried: not carried: a cycle", 60, false], 60, 75]),
        "T10 what the engine has written in a render's cache stands to the render's end, whatever becomes of the instance that wrote it: " + J(first10));
      /* fifty rows asked of on either side of a wait, then one of them written in meanwhile */
      const { outOfOrder: late10 } = held(binary, () => now10).face("sort", ["outOfOrder"], {}), rows10 = Array.from({ length: 50 }, (_, i) => row(i)), wait10 = [];
      for (const write of [() => {}, () => {}, () => { rows10[9].date = "2026-12-03"; }]) { write(); laid = 0; wait10.push(late10(rows10).length); wait10.push(laid); await null; await null; }
      ok(J(wait10) === J([0, 51, 0, 0, 1, 1]), "T10 in a Worker what was sent stands over a wait, is not sent again, and what is written in it meanwhile is seen: " + J(wait10));
    } finally { WebAssembly.Instance = Instance; }

    /* ---- T11 ---- */
    /* one question put twice in one stretch of work, of the same thing changed in between: nothing of what it was may answer */
    const CHANGED = [
      ["a figure", "position.txPaid", () => [{ cash: 1 }], ([r]) => { r.cash = 2; }],
      ["a key in the place of another, the figure the same", "position.txGoods", () => [{ total: 5 }], ([r]) => { delete r.total; r.delivery = 5; }],
      ["a key put in", "position.txPaid", () => [{ cash: 1 }], ([r]) => { r.settledRM = 2; }],
      ["the last key taken out", "position.txPaid", () => [{ total: 9, cash: 1 }], ([r]) => { delete r.cash; }],
      ["the order of two keys", "apply.planBatch", () => [world(), { approved: [{ id: ID(1), status: "approved", collection: "tierset", row: { tiers: { [WHO]: { salt: 0.1 }, "ZZ2-BBB": { salt: 0.1 } } }, entry: { at: ID(1), payload: {} } }] }, null, ctx4()],
        ([, { approved: [{ row: { tiers } }] }]) => { const x = tiers[WHO]; delete tiers[WHO]; tiers[WHO] = x; }],
      ["a row pushed on a list", "sort.outOfOrder", () => [[{ date: "2026-12-02" }]], ([l]) => { l.push({ date: "2026-12-01" }); }],
      ["a row taken off a list", "sort.outOfOrder", () => [[{ date: "2026-12-02" }, { date: "2026-12-01" }]], ([l]) => { l.pop(); }],
      ["a row of a list", "sort.outOfOrder", () => [[{ date: "2026-12-01" }, { date: "2026-12-02" }]], ([l]) => { l[0].date = "2026-12-03"; }],
      ["a step of a row", "position.txHandSteps", () => [{ deliveredQty: 9, amend: [{ kind: "Fulfilment", date: "2026-12-02", kg: 1 }] }], ([r]) => { r.amend[0].kg = 2; }],
      ["a Date set to another day", "position.ovKey", () => [{ customer: WHO, date: new Date(5), total: 1 }], ([r]) => { r.date.setTime(864e5); }],
      ["a row the engine itself has written in", "position.renameInBook", () => [{ sales: [{ customer: WHO }] }, [[WHO, "ZZ1-NEW"], ["ZZ1-NEW", "ZZ1-OLD"]]], () => {}],
    ];
    const n11 = left(), t11 = CHANGED.map(([what, name, make, change]) => [what, each(() => { const args = make(), first = words(fn(name)(...args)); change(args); return J([first, words(fn(name)(...args)), words(args[0])]); })]);
    const off11 = t11.filter(([, x]) => x[1] !== x[0] || x[2] !== x[0] || /^threw/.test(x[0])), same11 = t11.filter(([, x]) => !/^threw/.test(x[0]) && JSON.parse(x[0])[0] === JSON.parse(x[0])[1]).map(([what]) => what);
    ok(off11.length === 0 && J(same11) === J(["a row the engine itself has written in"]) && left() === n11, `T11 what has changed in a thing handed over again is seen, ${CHANGED.length} ways: ` + J([off11.slice(0, 3), same11, left() - n11]));

    /* ---- T12 ---- */
    /* every ninth sale of the frozen book, and six orders that name it: by both roads, by its key, by its rid alone, by another's code, by nothing the book has, and a test */
    const { frozenBook } = await import("./frozen.mjs"), { rowIndex } = await import("../src/orders.js"), P12 = M.position.default, b12 = frozenBook();
    const few = b12.sales.filter((_, i) => i % 9 === 0), [ix12, orders12] = at("js", () => [rowIndex(b12.sales), few.flatMap((s, i) => {
      const o = (over) => ({ id: "20261118135922-" + s.rid, code: P12.ownerCode(s.customer), product: s.product, status: ["acknowledged", "done", "placed"][i % 3], rid: s.rid, ledgerKey: P12.ovKey(s), history: [{ status: "placed" }], payments: [], ...over });
      return [o(), o({ rid: undefined }), o({ ledgerKey: WHO + "|2026-11-18|1" }), o({ code: WHO }), o({ rid: "s9999", ledgerKey: null }), o({ rid: 5, test: true })];
    }).concat([null, {}])]);
    const whose = (r) => r && [r.rid, b12.sales.includes(r)], halves = [ix12, { byRid: ix12.byRid }, { byKey: ix12.byKey }, {}, null];
    /* and a sale whose word hangs on the whole walk: a loyalty unit that is reached with it, and one whose unit has been handed over */
    const r12 = (rid, q, date, over) => ({ rid, customer: WHO, product: "salt", date, qty: q, total: 100 * q, cost: 58 * q, listRM: 100 * q, listQty: q, deliveredQty: q, deliveredOn: date, cash: 100 * q, paidOn: date, ...over });
    const open12 = r12("s302", 5, "2026-11-01", { deliveredQty: 0, deliveredOn: undefined, cash: 0, paidOn: undefined, rwdLoyal: true }), rows12 = [r12("s301", 15, "2026-10-22"), open12];
    const walk = (sales) => ({ sales, purchases: [], state: { REWARD: { stated: { salt: { margin: 500, loyal: { every: 20, since: "2026-10-21" } } } }, TERMS: { holdDays: 1, lockDays: 4, lateResetRepeat: 3 }, associates: [], partners: [], INTRODUCTIONS: [], PEOPLE: { departed: [] }, PRODUCTS: { salt: {} } } });
    const unit = (over) => ({ rid: "s306", customer: WHO, product: "salt", qty: 1, total: 0, cost: 58, cash: 0, goodwill: true, date: "2026-11-01", rewardOf: "s302", ...over });
    const walks = [walk(rows12), walk([...rows12, unit({ deliveredQty: 1, deliveredOn: "2026-11-01" })]), walk([...rows12, unit({ deliveredQty: 0 })]), { ...walk(rows12), sales: b12.sales.concat(unit({ deliveredQty: 1 }), rows12) }];
    const met12 = {}, objects = (x, seen = new Set()) => { if (x && typeof x === "object" && !seen.has(x)) { seen.add(x); for (const y of x instanceof Map ? [...x].flat() : Object.values(x)) objects(y, seen); } return seen.size; };
    const n12 = left(), all12 = each(() => {
      const tally = new Map(), said = [];
      for (const o of orders12) for (const ix of o && o.rid === 5 ? halves : [ix12]) said.push([whose(M.stages.ridLive(o, ix)), ((f) => [f.k, f.by, whose(f.row)])(M.stages.rowFor(o, ix, tally, "a reader")), M.stages.rowKeyFor(o, ix)]);
      for (const w of walks) for (const now of [undefined, "cross", "given"]) said.push(String(M.stages.rwdOf(w, open12, now, "2026-11-02")));
      return J([said, [...tally].map(([k, v]) => [k, [...v]])]);
    });
    /* what crosses of it, heard at both: the most objects one question of each export hands over, a word that hangs on the whole walk apart */
    W.deep.call = (name, args) => { if (args[2] !== "cross") met12[name] = Math.max(met12[name] || 0, objects(args)); };
    try { at("both", () => { for (const o of orders12) for (const f of [M.stages.ridLive, M.stages.rowFor, M.stages.rowKeyFor]) f(o, ix12); for (const w of walks) M.stages.rwdOf(w, open12, "given", "2026-11-02"); }); } finally { W.deep.call = null; }
    const words12 = JSON.parse(all12[0]), kinds12 = [words12[0].filter(([r]) => r && r[1]).length > 40, words12[0].filter(([, f]) => f && f[1] === "key" && f[2]).length > 40, words12[1].length === 1 && words12[1][0][1].length > 10, words12[0].slice(-12).join() === "undefined,undefined,undefined,given,given,undefined,undefined,undefined,undefined,given,given,undefined"];
    ok(all12[1] === all12[0] && all12[2] === all12[0] && kinds12.every(Boolean) && left() === n12, `T12 ${orders12.length} orders read their rows and a sale its reward word alike by both engines, the rows the caller's own, handed two places of the index and the unit's own rows: ` + J([kinds12, all12.map((x) => x === all12[0] || x.slice(0, 200)), left() - n12]));
    ok(objects(ix12) > 700 && Object.keys(met12).length === 4 && Object.values(met12).every((n) => n < 40), "T12 and one such question hands over a few objects, however large the index and the book: " + J([objects(ix12), met12]));
    /* and an index whose places are kept in no Map is refused in the words the JavaScript refuses it in but for the source they quote, never read as an empty one */
    const ODD12 = { "a Set": () => new Set(["x"]), "a list": () => [1], "a word": () => "abc", "a figure": () => 5, "an object": () => ({ s001: 1 }) }, named12 = (over) => ({ id: "x", code: WHO, product: "salt", rid: "s001", ledgerKey: WHO + "|2026-11-18|1", ...over });
    const odd12 = Object.entries(ODD12).flatMap(([what, make]) => ["ridLive", "rowFor", "rowKeyFor"].flatMap((f) => ["byRid", "byKey"].map((place) => [`${f}, ${what} at ${place}`, ask("stages." + f, () => [named12(), { [place]: make() }])])));
    const off12 = odd12.filter(([, r]) => r.rust !== r.js.replace(/(?<=TypeError: )[\w.]+\.(?=get is not a function)/, "") || !r.own || r.found), refused12 = odd12.filter(([, r]) => /is not a function/.test(r.js)).length;
    ok(off12.length === 0 && refused12 >= 20, `T12 an index kept in no Map is refused by both engines in the same words, ${refused12} of ${odd12.length} questions of five such: ` + J(off12.slice(0, 3).map(([what, r]) => what + ": " + cut(r))));
    /* a pass over every order as the return leg makes one, in a process of its own whose engine is counted: a wait after each question */
    const code12 = 'const Real = WebAssembly.Instance; let laid = 0; WebAssembly.Instance = function (m, i) { const x = new Real(m, i).exports, y = { ...x }; for (const k of ["object", "list", "pairs"]) y["salt_hold_" + k] = (...a) => { laid++; return x["salt_hold_" + k](...a); }; return { exports: y }; };'
      + ' const { frozenBook } = await import("./test/frozen.mjs"), { rowIndex } = await import("./src/orders.js"), S = await import("./engine/stages.mjs"), P = (await import("./engine/position.mjs")).default, b = frozenBook();'
      + ' const orders = b.sales.map((s) => ({ id: s.rid, code: P.ownerCode(s.customer), product: s.product, status: "done", rid: s.rid, ledgerKey: P.ovKey(s), history: [{ status: "placed" }], payments: [] }));'
      + ' const count = (x) => (x && typeof x === "object" ? Object.values(x).reduce((n, y) => n + count(y), 1) : 0), own = count(b.sales) + count(orders); let found = 0; await null; laid = 0; const ix = rowIndex(b.sales);'
      + ' for (const o of orders) for (const f of [() => S.ridLive(o, ix), () => S.rowFor(o, ix).row, () => S.rowKeyFor(o, ix), () => S.rwdOf(b, ix.byRid.get(o.rid)) === undefined]) { if (f()) found++; await null; }'
      + ' console.log("T12 " + JSON.stringify({ found, asked: 4 * orders.length, own, laid }));';
    const p12 = spawnSync(process.execPath, ["--input-type=module", "-e", code12], { cwd: REPO, env: { ...process.env, SALT_ENGINE: "wasm" }, encoding: "utf8", timeout: 60000 });
    let e12; try { e12 = JSON.parse(p12.stdout.split("\n").find((l) => l.startsWith("T12 ")).slice(4)); } catch { e12 = { failed: (p12.stderr || p12.stdout || "").slice(-300) }; }
    ok(e12.asked > 1000 && e12.found > 0.9 * e12.asked && e12.laid > 0 && e12.laid <= e12.own + 3 * e12.asked, "T12 a pass over every order, with a wait after each question, sends each row and each order once, and of the index three objects a question: " + J(e12));
  } finally { put(was.mode, was.strict); if (was.mode === undefined) delete globalThis.SALT_ENGINE; if (was.strict === undefined) delete globalThis.SALT_ENGINE_STRICT; }
}
