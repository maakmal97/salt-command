/* test/engine-road.mjs (R7 and R8 of docs/plan-engine-rust.html): THE ROAD TO THE COMPILED ENGINE AT ITS EDGES. engine/twins.mjs keeps the caller's objects
 * and the engine's side by side in a memory that may grow, run out, or not be had at all, and what it has once handed over it does not send again. Here
 * each of those goes wrong in its turn, on the road a page asks by and on a Worker's.
 *   X1  a memory that moves at every crossing: no answer is read from where something else now lies
 *   X2  a page whose device has no more memory to give while its book is sent says so once, and is then answered by an engine of its own
 *   X3  a page's book that cannot cross answers nothing until it is mended, and the render's cache is the engine's own as ever
 *   X4  an engine the runtime will not open: the JavaScript answers, in a held stretch too, and where memory is had again the engine does
 *   X5  a word that something standing names is not taken for the next new word: what a render's cache holds of one party is never another's
 *   X6  a figure that is none, whatever its bits, is NaN; a key named __proto__ is a key like another; what cannot all be written in is written by the JavaScript
 *   X7  a list that has been given a name of its own since it was handed over cannot cross any more
 *   X8  the first object an engine is ever handed is one like another: written to and asked about again, it is changed where every holder of it sees it
 *   X9  what a question asked from inside another looked at is looked at again by that other: its asker may have written there since
 *   X10 a call that is handed back for a fault of the engine's own says what stopped the machine, wherever in the engine that was, and so does the log
 * Every one is red under its own mutation (test/engine-road.mutations.json), the crate's rebuilt in its lane. Invented codes only. */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { frozenBook } from "./frozen.mjs";
import { bookEntry, lawCtx } from "../src/book.js";

const REPO = join(dirname(fileURLToPath(import.meta.url)), ".."), J = JSON.stringify, WHO = "ZZ1-AAA";

export async function run({ ok }) {
  const W = await import("../engine/wasm.mjs"), P = (await import("../engine/position.mjs")).default, { held, NotCarried } = await import("../engine/twins.mjs"), { binary } = await import("#salt-engine-binary");
  for (const m of ["pricing", "snapshot", "stages", "apply", "sort"]) await import(`../engine/${m}.mjs`);
  const { inputsFromBook } = await import("../engine/book-inputs.mjs"), RULES = (await import("../engine/rules.mjs")).default;
  const was = { mode: globalThis.SALT_ENGINE, strict: globalThis.SALT_ENGINE_STRICT }, Instance = WebAssembly.Instance;
  const at = (mode, f, strict = "0") => { globalThis.SALT_ENGINE = mode; globalThis.SALT_ENGINE_STRICT = strict; try { return f(); } finally { globalThis.SALT_ENGINE = "js"; } };
  const fn = (name) => W.registered.get(name).fn, left = () => Object.entries(W.differences()).reduce((n, [k, v]) => n + (k.endsWith(" answered by the JavaScript") ? v : 0), 0);
  const words = (x) => { try { return W.teller({ own: () => 0, fn: () => -1 }).say(x); } catch { return "not carried: " + J(x); } };
  const got = (f) => { try { return f(); } catch (e) { return e instanceof NotCarried ? e.message : "threw " + (e && e.message); } };
  /* the engine asked straight, by an export's name, on a road of this test's own; a page's names its book, its render's cache and its state */
  const by = (road) => (name, ...a) => { const [no, n] = road.exports().get(name); return road.ask(no, a, Math.min(a.length, n)); };
  const page = (list) => { const p = { at: 0, cache: null, list, state: () => p.at, memo: () => p.cache, book: () => p.list }; p.road = held(binary, () => P.now(), p); p.ask = by(p.road); return p; };
  /* the switch's own engine is grown to its end and handed more than fits: the JavaScript answers, and the next question opens another */
  const lose = () => { const m = W.engine().memory; m.grow(1152 - m.buffer.byteLength / 65536); fn("position.renameInBook")([new Array(2e6).fill(1.5)], [[WHO, WHO]]); };
  const quiet = [console.log, console.warn]; console.log = (t) => { if (!/^engine /.test(String(t))) quiet[0](t); }; console.warn = () => {};
  globalThis.SALT_ENGINE = "js";
  try {
    const book = frozenBook(), docs = [book.sales, book.purchases];

    /* ---- X1: whatever of the engine's may ask for memory takes the old sight of it away, as it does where it is given more, before it asks this side anything too ---- */
    let moved = 0, laid = 0;
    const MAY = /^salt_(room|desk|hold_|ask$|changed|exports|stood|let_go|level)/;
    WebAssembly.Instance = function (m, i) {
      let x = null;
      const move = () => { x.memory.grow(0); moved++; }, host = Object.fromEntries(Object.entries(i.host).map(([k, f]) => [k, (...a) => { move(); return f(...a); }]));
      x = new Instance(m, { host }).exports;
      return { exports: { ...x, ...Object.fromEntries(Object.keys(x).filter((k) => MAY.test(k)).map((k) => [k, (...a) => { const r = x[k](...a); move(); if (/^salt_hold_[^t]/.test(k)) laid++; return r; }])) } };
    };
    /* the recorded calls that plain JSON says, on arguments made afresh */
    const calls = Object.entries(JSON.parse(readFileSync(join(REPO, "test", "fixtures", "engine-calls.json"), "utf8"))).flatMap(([name, texts]) => (W.registered.has(name) ? texts.filter((t) => !t.includes("\\u0000")).map((t) => [name, t]) : []));
    const w1 = by(held(binary, () => P.now())), p1 = page(docs), astray = [], carried = { page: 0, worker: 0 };
    for (const [name, t] of calls) {
      const said = (f) => { const a = JSON.parse(t); let r; try { r = words(f(a)); } catch (e) { r = e instanceof NotCarried ? null : "threw"; } return r === null ? null : r + words(a); };
      const js = said((a) => W.registered.get(name).body(...a));
      p1.cache = {};   /* a render of its own, whose first question this is */
      for (const [who, ask] of [["page", p1.ask], ["worker", w1]]) { const r = said((a) => ask(name, ...a)); if (r === null) continue; carried[who]++; if (r !== js) astray.push([who, name, js.slice(0, 120), r.slice(0, 120)]); }
    }
    /* one row of a list written in between two questions: it alone is sent again, into its own place. And a booking, which asks this side for the pins and the rids */
    const rows = [{ date: "2026-12-01" }, { date: "2026-12-02" }], many = () => got(() => w1("sort.outOfOrder", rows).length), late = [many()]; laid = 0; rows[0].date = "2026-12-03"; late.push(many(), laid);
    const booking = (mode) => at(mode, () => { const b = frozenBook(), n = left(); b.roster.push(WHO); const r = got(() => bookEntry(b, { id: "2026-12-20T01:00:00.000Z", status: "approved", collection: "sales", row: { customer: WHO, date: "2026-12-20", qty: 1, total: 100, cash: 100, deliveredQty: 1, product: "salt" } }, lawCtx({ TERMS: { creditDays: 7 }, REWARD: null, PRICING: null }, "2026-12-20"), null)); return [left() - n, r.ok, J([r, b])]; });
    at("wasm", () => got(lose));
    const booked = [booking("js"), booking("wasm")];
    WebAssembly.Instance = Instance;
    at("wasm", () => got(lose));
    ok(J(late) === "[0,1,1]" && booked[0][1] && J(booked[0]) === J(booked[1]), "X1 a row written in between two questions is sent again by itself, and a booking asks for its pins and its rids and leaves the JavaScript's book: " + J([late, booked.map((x) => [x[0], x[1], x[2].length])]));
    ok(calls.length > 600 && astray.length === 0 && carried.page > 0.95 * calls.length && carried.worker > 0.95 * calls.length && moved > 10 * calls.length,
      `X1 ${calls.length} recorded calls are answered as the JavaScript answers them by an engine whose memory moves at every crossing, on a page's road and on a Worker's: ` + J({ carried, moved, astray: astray.length, first: astray.slice(0, 2) }));

    /* ---- X2: grown to within four pages of its end before a book of several years is sent; three renders, five sales asked of in each ---- */
    const years = Array.from({ length: 8 }, () => structuredClone(book.sales)).flat(), five = years.slice(0, 5), right = five.map((r) => P.txPaid(r)), brim = page([years, book.purchases]), renders = [];
    { const x = brim.road.engine(); x.memory.grow(1152 - x.memory.buffer.byteLength / 65536 - 4); }
    for (let i = 0; i < 3; i++) { brim.at++; brim.cache = {}; renders.push(five.map((r) => got(() => brim.ask("position.txPaid", r)))); }
    ok(J(renders) === J([["not carried: no memory left", ...right.slice(1)], right, right]) && right.some(Boolean), "X2 a page whose book does not fit in the memory it is given says so once, and is then answered by an engine of its own: " + J(renders));

    /* ---- X3 ---- */
    const knot = { rid: "s2", cash: 3 }, tied = page([[{ rid: "s1", cash: 2 }], [knot]]); knot.self = knot; tied.cache = {};
    const first = () => got(() => tied.ask("position.txPaid", tied.list[0][0])), said3 = [first(), first()];
    delete knot.self; said3.push(first());
    const cost = (memo) => [{ B: { ...inputsFromBook(book), sales: tied.list[0], purchases: book.purchases }, R: RULES, today: new Date("2026-12-20T00:00:00Z"), over: null, W: { buyUnits: 0, selfUse: 0, wavgBuy: 0, stockCost: null }, memo }, "salt"], alone = {};
    const js3 = words(fn("snapshot.cost")(...cost(alone))); said3.push(words(tied.ask("snapshot.cost", ...cost(tied.cache))) === js3, Object.keys(tied.cache).length, Object.keys(alone).length > 0);
    ok(J(said3) === J(["not carried: a cycle", "not carried: a cycle", 2, true, 0, true]), "X3 a page's book that cannot cross answers nothing until it is mended, in the same render, and the render's cache is then the engine's own: " + J(said3));

    /* ---- X4: the engine is lost, and the runtime then has no memory for another ---- */
    const none = () => { throw new RangeError("WebAssembly.Instance(): Out of memory: Cannot allocate Wasm memory for new instance"); };
    const four = at("wasm", () => {
      lose();
      const n = left(); WebAssembly.Instance = none;
      let r; try { r = [got(() => P.txPaid({ cash: 150 })), got(() => { const b = frozenBook(); return W.holding([b], () => P.txPaid({ cash: 7 })); }), left() - n]; } finally { WebAssembly.Instance = Instance; }
      return [...r, P.txPaid({ cash: 9 }), left() - n, W.made()];
    });
    ok(J(four) === "[150,7,2,9,2,true]", "X4 while the runtime opens no engine the JavaScript answers, a held stretch's questions among them, and the engine answers again as soon as it does: " + J(four));

    /* ---- X5: one render, every party on the roster asked of in turn; a cache of their own for the JavaScript ---- */
    const codes = [...new Set(book.roster.map((c) => c.replace(/-R$/, "")))], today = new Date("2026-12-20T00:00:00Z"), over = null, own = { buyUnits: 100, selfUse: 0, soldUnits: 90, wavgBuy: 50, stockCost: 50 };
    const align = (ask, memo) => { const C = { B: inputsFromBook(book), R: RULES, today, over, W: own, memo }; return codes.map((c) => got(() => words(ask("snapshot.alignOf", C, "salt", c)))); };
    const five5 = page(docs); five5.cache = {};
    const js5 = align((n, ...a) => fn(n)(...a), {}), rs5 = align(five5.ask, five5.cache), off5 = codes.filter((c, i) => js5[i] !== rs5[i]);
    ok(off5.length === 0 && js5.filter((x) => x === "null").length > 5 && js5.filter((x) => x !== "null").length > 5, `X5 what a render's cache keeps of ${codes.length} parties is each one's own: ` + J([js5.filter((x) => x !== "null").length, off5.length, off5.slice(0, 2).map((c) => [js5[codes.indexOf(c)].slice(0, 90), rs5[codes.indexOf(c)].slice(0, 90)])]));

    /* ---- X6 ---- */
    const bits = (hi, lo) => { const f = new Float64Array(1), u = new Uint32Array(f.buffer); u[0] = lo; u[1] = hi; return f[0]; };
    const odd = [[0xfff90000, 1], [0xfff90000, 3], [0xfffa0000, 9], [0xfffb0000, 16], [0xfffc0000, 64], [0xfffd0000, 64], [0xfffe0000, 64], [0xffffffff, 0xffffffff]].map(([hi, lo]) => { const r = at("wasm", () => got(() => fn("oneoff.markOf")({ side: "under", by: bits(hi, lo) }, "w"))); return Object.is(r && r.by, NaN); });
    const text = J({ rid: "s1", customer: WHO, date: "2026-12-27", total: 100, qty: 1 }).replace("{", '{"__proto__":{"paid":100},');
    const proto = (mode) => at(mode, () => got(() => { const r = fn("stages.stageAgainst")({ sales: [], state: {} }, { payload: { orderKey: `${WHO}|2026-12-27|100` } }, null, { status: "pending", row: text }, false).against.sales.at(-1); return [Reflect.ownKeys(r), Object.getPrototypeOf(r) === Object.prototype, r.paid === undefined]; }));
    const six = { odd, proto: [proto("js"), proto("wasm")] };
    ok(odd.every(Boolean) && J(six.proto[0]) === J(six.proto[1]) && six.proto[0][0].includes("__proto__") && six.proto[0][1] && six.proto[0][2],
      "X6 a figure of the caller's that is none is NaN whatever its bits, and a key named __proto__ is read out of a text as a key: " + J(six));
    /* a key that will not go stands where it is while another goes from beside it, as the JavaScript leaves it; where it is the one to go nothing is written */
    const stuck = (key) => ["js", "wasm"].map((mode) => at(mode, () => { const b = { PLACED: Object.defineProperty({ [WHO]: 1, "ZZ2-BBB": 2 }, key, { value: 3, enumerable: true, writable: true, configurable: false }) }, n = left(); return [got(() => fn("position.renameInBook")(b, [[WHO, "ZZ1-NEW"]])), J(b), left() - n]; }));
    const beside6 = stuck("ZZ0"), itself6 = stuck(WHO);
    ok(J(beside6[0]) === J(beside6[1]) && beside6[1][1] === J({ PLACED: { "ZZ2-BBB": 2, ZZ0: 3, "ZZ1-NEW": 1 } }), "X6 an object with a key that will not go is left as the JavaScript leaves it: " + J(beside6));
    ok(itself6[0][0] === itself6[1][0] && /Cannot delete property 'ZZ1-AAA'/.test(itself6[1][0]) && itself6[1][1] === J({ PLACED: { [WHO]: 3, "ZZ2-BBB": 2 } }) && itself6[1][2] === 0, "X6 and where that is the key to go the engine says so in the language's words and leaves it as it was: " + J(itself6));

    /* and the runtime's own: a power that is no figure, by such bits. bandTop takes one */
    const power = (r) => { WebAssembly.Instance = function (m, i) { return new Instance(m, { host: { ...i.host, pow: r } }); }; try { return words(got(() => by(held(binary, () => P.now()))("pricing.bandTop", 100, 50, 200, 0.5))); } finally { WebAssembly.Instance = Instance; } };
    const powers = [Math.pow, () => bits(0xfff6ffff, 0xfff6ffff), () => bits(0xfffb0000, 16), () => bits(0xffffffff, 0xffffffff)].map(power);
    ok(J(powers) === J([words(fn("pricing.bandTop")(100, 50, 200, 0.5)), ...Array(3).fill(words(NaN))]), "X6 and so is one of the runtime's own making: " + J(powers));

    /* ---- X7 ---- */
    const seven = at("wasm", () => { const l = [], row = { cash: 5, amend: l }, n = left(), r = [P.txPaid(row), left() - n]; l.date = "2026-12-01"; r.push(P.txPaid(row), left() - n); delete l.date; r.push(P.txPaid(row), left() - n); return r; });
    ok(J(seven) === "[5,0,5,1,5,1]", "X7 a list given a name of its own is no longer carried, and is again once it has none: " + J(seven));

    /* ---- X8: a road of its own, whose first object is the row: what the list holds of it is asked before the change and after ---- */
    const eight = (ask) => { const r = { rid: "s1", customer: WHO, date: "2026-12-20", qty: 2, total: 200, cash: 0, deliveredQty: 0 }, sales = [r], all = () => got(() => [ask("position.txPaid", r), ask("position.accountStanding", sales, WHO, "2026-12-27")]), a = all(); r.cash = 200; return words([a, all()]); };
    const said8 = [eight((n, ...a) => fn(n)(...a)), eight(by(held(binary, () => P.now()))), eight(page([[], []]).ask)];
    ok(said8[0].includes('"pend":200') && said8[1] === said8[0] && said8[2] === said8[0], "X8 the first object handed over, paid since, is paid in the list that holds it: " + J(said8));

    /* ---- X9: a hold on a unit, whose reading the caller's own function gives. It asks the engine about the row, then writes the money on its way into it; and one that cannot cross ---- */
    const nine = (change) => {
      const o = { id: "o1", status: "done", customer: WHO, date: "2026-12-20", qty: 1, total: 100, payments: [] }, r = { total: 100, qty: 1, cash: 40, on: 0 };
      return got(() => words(fn("stages.holdStale")(o, { room: () => { if (change.before) change.before(r); P.txPaid(r); if (change.after) change.after(r); return r; } })));
    };
    const hole = [1, 2]; delete hole[0];
    const said9 = [{ after: (r) => { r.on = 50; } }, { before: (r) => { r.on = 50; r.parts = hole; } }].map((how) => ["js", "wasm"].map((mode) => at(mode, () => nine(how))));
    ok(said9.every(([js, rs]) => js === rs && /onWay/.test(js)), "X9 a row asked about from inside a question and then written to is read as it was handed over, and one that cannot cross is no nearer to it for having been asked about: " + J(said9));

    /* ---- X10: an entry's text ten thousand deep; and a step whose throws the engine catches, where what stops the machine is no throw: the engine hands it on by one of its own ---- */
    const alone10 = by(held(binary, () => P.now())), deep = "[".repeat(1e4) + "]".repeat(1e4), said10 = [got(() => alone10("stages.stageAgainst", { sales: [] }, {}, { status: "open", entry: deep }, null, null))];
    let steps = 0;
    WebAssembly.Instance = function (m, i) { const x = new Instance(m, i).exports; return { exports: { ...x, salt_step: (s) => { if (++steps === 2) throw new WebAssembly.RuntimeError("the machine stopped here"); return x.salt_step(s); } } }; };
    const other10 = by(held(binary, () => P.now()));
    for (let i = 0; i < 2; i++) said10.push(got(() => other10("pricing.friendAt", { byProduct: { salt: { inputs: { cost: {}, policy: { tierRule: {} } } } } }, "salt", 1)));
    WebAssembly.Instance = Instance;
    ok(J(said10) === J([...["Maximum call stack size exceeded", "the machine stopped here"].map((w) => "not carried: a fault of the engine's own: " + w), null]) && steps === 4, "X10 a call handed back for a fault of the engine's own says what stopped the machine, in a step whose throws the engine catches too: " + J([said10, steps]));
    const log10 = [], still = console.warn; console.warn = (l) => log10.push(l);
    const gave10 = (mode) => at(mode, () => J(got(() => fn("stages.stageAgainst")({ sales: [] }, {}, { status: "open", entry: deep }, null, null))));
    try { log10.push(gave10("wasm") === gave10("js")); } finally { console.warn = still; }
    ok(J(log10) === J(["engine: stages.stageAgainst answered by the JavaScript: a fault of the engine's own: Maximum call stack size exceeded (1 in this isolate)", true]), "X10 and the log says it by the export's name, and what the JavaScript says is what is given: " + J(log10));
  } finally { WebAssembly.Instance = Instance; [console.log, console.warn] = quiet; globalThis.SALT_ENGINE = was.mode; globalThis.SALT_ENGINE_STRICT = was.strict; if (was.mode === undefined) delete globalThis.SALT_ENGINE; if (was.strict === undefined) delete globalThis.SALT_ENGINE_STRICT; }
}
