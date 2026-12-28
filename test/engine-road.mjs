/* test/engine-road.mjs (R7 and R8 of docs/plan-engine-rust.html): THE ROAD TO THE COMPILED ENGINE AT ITS EDGES. engine/twins.mjs keeps the caller's objects
 * and the engine's side by side in a memory that may grow, run out, or not be had at all, and what it has once handed over it does not send again. Here
 * each of those goes wrong in its turn, on the road a page asks by and on a Worker's. What is right is written out here, or is what an engine says that was
 * opened for that one question and keeps nothing; of the booking in X1 it is what the modules' own engine says before anything moves.
 *   X1  a memory that moves at every crossing: no answer is read from where something else now lies
 *   X2  a page whose device has no more memory to give while its book is sent says so once, and is then answered by an engine of its own; and a call whose
 *       memory ends, as it is handed over or half way through its run, has written nothing
 *   X3  a page's book that cannot cross answers nothing until it is mended, and the render's cache is the engine's own as ever
 *   X4  an engine the runtime will not open: every call is refused by its export's name and writes nothing, a held stretch goes on, and where memory is had
 *       again the engine answers
 *   X5  a word that something standing names is not taken for the next new word: what a render's cache holds of one party is never another's
 *   X6  a figure that is none, whatever its bits, is NaN; a key named __proto__ is a key like another; an object with a key that will not go is written round
 *       it, and where that is the key to go nothing is written at all
 *   X7  a list that has been given a name of its own since it was handed over cannot cross any more, and crosses again once it has none
 *   X8  the first object an engine is ever handed is one like another: written to and asked about again, it is changed where every holder of it sees it
 *   X9  what a question asked from inside another looked at is looked at again by that other: its asker may have written there since
 *   X10 a refusal says why, and says it once: a thing that goes round, where a function of the caller's answers with it, and a text nested past what the
 *       engine can read, or a fault in a step of the engine's own, in the runtime's words for it; and what the caller's own object throws as it is read
 *       there is the caller's own again
 *   X11 the log hears of a call that was not carried, whoever catches it: the first of each kind and each hundredth, by the export's name and never by what
 *       was asked about; and nothing of the suite's own
 * Every one is red under its own mutation (test/engine-road.mutations.json), the crate's rebuilt in its lane. Invented codes only. */
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { frozenBook } from "./frozen.mjs";
import { bookEntry, lawCtx } from "../src/book.js";
import { did, tell } from "../tools/engine-sides.mjs";

const REPO = join(dirname(fileURLToPath(import.meta.url)), ".."), J = JSON.stringify, WHO = "ZZ1-AAA", NEW = "ZZ1-NEW";

export async function run({ ok }) {
  const W = await import("../engine/wasm.mjs"), P = (await import("../engine/position.mjs")).default, { held, NotCarried } = await import("../engine/twins.mjs"), { binary } = await import("#salt-engine-binary");
  const { markOf } = await import("../engine/oneoff.mjs"), { holdStale, stageAgainst } = await import("../engine/stages.mjs"), { inputsFromBook } = await import("../engine/book-inputs.mjs"), RULES = (await import("../engine/rules.mjs")).default;
  const strict = globalThis.SALT_ENGINE_STRICT, Instance = WebAssembly.Instance, noon = () => Date.UTC(2026, 11, 20, 4);
  const got = (f) => { try { return f(); } catch (e) { return e instanceof NotCarried ? e.message : "threw " + (e && e.message); } };
  /* the engine asked straight, by an export's name, on a road of this test's own; a page's names its book, its render's cache and its state */
  const by = (road) => (name, ...a) => { const [no, n] = road.exports().get(name); return road.ask(no, a, Math.min(a.length, n)); };
  const page = (list) => { const p = { at: 0, cache: null, list, state: () => p.at, memo: () => p.cache, book: () => p.list }; p.road = held(binary, noon, p); p.ask = by(p.road); return p; };
  /* an engine opened for this one question */
  const alone = (...a) => by(held(binary, noon))(...a);
  /* the engine the modules ask is grown to its end and handed more than fits */
  const lose = () => { const m = W.engine().memory; m.grow(1152 - m.buffer.byteLength / 65536); return got(() => P.renameInBook([new Array(2e6).fill(1.5)], [[WHO, WHO]])); };
  const refused = (name, why) => `engine ${name}: not carried: ${why}`, HOLE = "a list with a hole, or a key of its own on what has none";
  try {
    const book = frozenBook(), docs = [book.sales, book.purchases];

    /* ---- X1: the recorded calls that plain JSON says, on arguments made afresh; and a booking, which asks this side for the pins and the rids ---- */
    const known = new Set(W.exported()), calls = Object.entries(JSON.parse(readFileSync(join(REPO, "test", "fixtures", "engine-calls.json"), "utf8"))).flatMap(([name, texts]) => (known.has(name) ? texts.filter((t) => !t.includes("\\u0000")).map((t) => [name, t]) : []));
    const said = (ask, name, t) => { const a = JSON.parse(t), out = did(() => ask(name, ...a)); return [!/^Error: engine \S+ not carried: /.test(out.threw || ""), tell([out, a])]; };
    const booking = () => got(() => { const b = frozenBook(); b.roster.push(WHO); const r = bookEntry(b, { id: "2026-12-20T01:00:00.000Z", status: "approved", collection: "sales", row: { customer: WHO, date: "2026-12-20", qty: 1, total: 100, cash: 100, deliveredQty: 1, product: "salt" } }, lawCtx({ TERMS: { creditDays: 7 }, REWARD: null, PRICING: null }, "2026-12-20"), null); return [r, b.sales.at(-1), J(b)]; });
    const right = calls.map(([name, t]) => said(alone, name, t)[1]), still = booking();
    /* whatever of the engine's may ask for memory takes the old sight of it away, as it does where it is given more, before it asks this side anything too */
    let moved = 0, laid = 0;
    const MAY = /^salt_(room|desk|hold_|ask$|changed|exports|stood|let_go|level)/;
    WebAssembly.Instance = function (m, i) {
      let x = null;
      const move = () => { x.memory.grow(0); moved++; }, host = Object.fromEntries(Object.entries(i.host).map(([k, f]) => [k, (...a) => { move(); return f(...a); }]));
      x = new Instance(m, { host }).exports;
      return { exports: { ...x, ...Object.fromEntries(Object.keys(x).filter((k) => MAY.test(k)).map((k) => [k, (...a) => { const r = x[k](...a); move(); if (/^salt_hold_[^t]/.test(k)) laid++; return r; }])) } };
    };
    const w1 = by(held(binary, noon)), p1 = page(docs), astray = [], carried = { page: 0, worker: 0 };
    calls.forEach(([name, t], i) => {
      p1.cache = {};   /* a render of its own, whose first question this is */
      for (const [who, ask] of [["page", p1.ask], ["worker", w1]]) { const [crossed, r] = said(ask, name, t); if (crossed) carried[who]++; if (r !== right[i]) astray.push([who, name, right[i].slice(0, 120), r.slice(0, 120)]); }
    });
    /* one row of a list written in between two questions: it alone is sent again, into its own place */
    const rows = [{ date: "2026-12-01" }, { date: "2026-12-02" }], many = () => got(() => w1("sort.outOfOrder", rows).length), late = [many()]; laid = 0; rows[0].date = "2026-12-03"; late.push(many(), laid);
    lose();
    const booked = booking();
    WebAssembly.Instance = Instance;
    lose();
    ok(J(late) === "[0,1,1]" && J(still.slice(0, 2)) === J([{ ok: true, minted: ["s267"], effects: null }, { customer: WHO, date: "2026-12-20", qty: 1, total: 100, cash: 100, deliveredQty: 1, product: "salt", note: "", road: "desk", rid: "s267" }]) && J(booked) === J(still),
      "X1 a row written in between two questions is sent again by itself, and a booking asks for its pins and its rids and leaves the book that one in a memory at rest does: " + J([late, still.slice(0, 2), J(booked).slice(0, 160)]));
    ok(calls.length > 600 && astray.length === 0 && carried.page === calls.length && carried.worker === calls.length && moved > 10 * calls.length,
      `X1 ${calls.length} recorded calls are answered by an engine whose memory moves at every crossing, on a page's road and on a Worker's, as each is by an engine of its own: ` + J({ carried, moved, astray: astray.length, first: astray.slice(0, 2) }));

    /* ---- X2: grown to within four pages of its end before a book of several years is sent; three renders, five sales asked of in each ---- */
    const years = Array.from({ length: 8 }, () => structuredClone(book.sales)).flat(), five = years.slice(0, 5), paid = [100, 300, 600, 85, 300], brim = page([years, book.purchases]), renders = [];
    { const x = brim.road.engine(); x.memory.grow(1152 - x.memory.buffer.byteLength / 65536 - 4); }
    for (let i = 0; i < 3; i++) { brim.at++; brim.cache = {}; renders.push(five.map((r) => got(() => brim.ask("position.txPaid", r)))); }
    ok(J(renders) === J([[refused("position.txPaid", "no memory left"), ...paid.slice(1)], paid, paid]), "X2 a page whose book does not fit in the memory it is given says so once, and is then answered by an engine of its own: " + J(renders));
    /* a call that writes, handed ever more rows where the memory has ended: small enough it is answered, larger it ends in its run, larger still before it */
    const sized = (n) => ({ purchases: [{ date: "2026-01-02" }, { date: "2026-01-01" }], sales: Array.from({ length: n }, (_, i) => ({ rid: "s" + i, date: `2026-0${1 + (i * 7) % 9}-01` })) }), ends = [];
    let runs = 0;
    WebAssembly.Instance = function (m, i) { const x = new Instance(m, i).exports; return { exports: { ...x, salt_ask: (...a) => { runs++; return x.salt_ask(...a); } } }; };
    for (let n = 250; n < 6000; n = Math.ceil(n * 1.3)) {
      const road = held(binary, noon), m = road.engine().memory, b = sized(n), was = J(b), done = sized(n), due = alone("sort.sortBook", done).changed, ask = () => got(() => by(road)("sort.sortBook", b).changed);
      m.grow(1152 - m.buffer.byteLength / 65536); runs = 0;
      const said = ask(), whole = J(b) === was, how = said === due ? "answered" : !String(said).startsWith(refused("sort.sortBook", "")) ? said : runs ? "ended in its run" : "ended before it";
      ends.push([n, how, how === "answered" || (whole && ask() === due), J(b) === J(done)]);
    }
    WebAssembly.Instance = Instance;
    ok(ends.every(([, , ...all]) => all.every(Boolean)) && J([...new Set(ends.map(([, how]) => how))]) === J(["answered", "ended in its run", "ended before it"]), "X2 a call whose memory ends has written nothing, wherever it ends, and the next engine answers: " + J(ends));

    /* ---- X3 ---- */
    const knot = { rid: "s2", cash: 3 }, tied = page([[{ rid: "s1", cash: 2 }], [knot]]); knot.self = knot; tied.cache = {};
    const first = () => got(() => tied.ask("position.txPaid", tied.list[0][0])), said3 = [first(), first()];
    delete knot.self; said3.push(first());
    const cost = (memo) => [{ B: { ...inputsFromBook(book), sales: tied.list[0], purchases: book.purchases }, R: RULES, today: new Date("2026-12-20T00:00:00Z"), over: null, W: { buyUnits: 0, selfUse: 0, wavgBuy: 0, stockCost: null }, memo }, "salt"], memo3 = {};
    const one3 = alone("snapshot.cost", ...cost(memo3)); said3.push(tell(tied.ask("snapshot.cost", ...cost(tied.cache))) === tell(one3), Object.keys(tied.cache).length, Object.keys(memo3).length, one3.eff, one3.lotDate);
    ok(J(said3) === J([refused("position.txPaid", "a cycle"), refused("position.txPaid", "a cycle"), 2, true, 0, 2, 58, "2026-10-13"]), "X3 a page's book that cannot cross answers nothing until it is mended, in the same render, and the render's cache is then the engine's own: " + J(said3));

    /* ---- X4: the engine is lost, and the runtime then has no memory for another ---- */
    const NONE = "WebAssembly.Instance(): Out of memory: Cannot allocate Wasm memory for new instance", none = function () { throw new RangeError(NONE); };
    const placed = { PLACED: { [WHO]: 1 } }, rename = () => got(() => P.renameInBook(placed, [[WHO, NEW]])), stretch = (guard) => got(() => { globalThis.SALT_ENGINE_STRICT = guard; return W.holding([placed], () => [rename(), J(placed), "went on"]); });
    const lost = [lose(), W.made()], four = [];
    W.engine();
    WebAssembly.Instance = none;
    try { lost.push(lose()); four.push(got(() => P.txPaid({ cash: 150 })), rename(), J(placed), stretch("0"), stretch("1"), W.made()); } finally { WebAssembly.Instance = Instance; globalThis.SALT_ENGINE_STRICT = strict; }
    four.push(got(() => P.txPaid({ cash: 9 })), rename(), J(placed), W.made());
    const nameless = (x) => JSON.parse(J(x).replace(/engine position\.\w+: (?=not carried: )/g, "")), kept = J({ PLACED: { [WHO]: 1 } }), no = "not carried: " + NONE, on = [no, kept, "went on"], full = refused("position.renameInBook", "no memory left");
    ok(J(nameless(four)) === J([no, no, kept, on, on, false, 9, 1, J({ PLACED: { [NEW]: 1 } }), true]), "X4 while the runtime opens no engine every call is refused and writes nothing, a held stretch goes on, and the engine answers again as soon as it does: " + J(four));
    ok(J(lost) === J([full, false, full]) && J([four[0], four[1], four[3][0]]) === J(["txPaid", "renameInBook", "renameInBook"].map((k) => refused("position." + k, NONE))),
      "X4 each by its export's name and for its own reason, and no engine is opened to say so: " + J([lost, four.slice(0, 2)]));

    /* ---- X5: one render, every party on the roster asked of in turn; and each of them of an engine opened for it ---- */
    const codes = [...new Set(book.roster.map((c) => c.replace(/-R$/, "")))], B5 = inputsFromBook(book), own = { buyUnits: 100, selfUse: 0, soldUnits: 90, wavgBuy: 50, stockCost: 50 }, five5 = page(docs); five5.cache = {};
    const align = (ask, memo, c) => tell(did(() => ask("snapshot.alignOf", { B: B5, R: RULES, today: new Date("2026-12-20T00:00:00Z"), over: null, W: own, memo }, "salt", c)));
    const each = codes.map((c) => align(alone, {}, c)), together = codes.map((c) => align(five5.ask, five5.cache, c)), off5 = codes.filter((c, i) => each[i] !== together[i]);
    ok(off5.length === 0 && codes.length === 46 && each.filter((x) => x === '{"gave":null}').length === 8 && new Set(each).size === 39, `X5 what a render's cache keeps of ${codes.length} parties is each one's own: ` + J([new Set(each).size, off5.length, off5.slice(0, 2).map((c) => [each[codes.indexOf(c)].slice(0, 90), together[codes.indexOf(c)].slice(0, 90)])]));

    /* ---- X6 ---- */
    const bits = (hi, lo) => { const f = new Float64Array(1), u = new Uint32Array(f.buffer); u[0] = lo; u[1] = hi; return f[0]; };
    const odd = [[0xfff90000, 1], [0xfff90000, 3], [0xfffa0000, 9], [0xfffb0000, 16], [0xfffc0000, 64], [0xfffd0000, 64], [0xfffe0000, 64], [0xffffffff, 0xffffffff]].map(([hi, lo]) => { const r = got(() => markOf({ side: "under", by: bits(hi, lo) }, "w")); return Object.is(r && r.by, NaN); });
    const text = J({ rid: "s1", customer: WHO, date: "2026-12-27", total: 100, qty: 1 }).replace("{", '{"__proto__":{"paid":100},');
    const proto = got(() => { const r = stageAgainst({ sales: [], state: {} }, { payload: { orderKey: `${WHO}|2026-12-27|100` } }, null, { status: "pending", row: text }, false).against.sales.at(-1); return [Reflect.ownKeys(r), Object.getPrototypeOf(r) === Object.prototype, r.paid === undefined]; });
    ok(odd.every(Boolean) && J(proto) === J([["__proto__", "rid", "customer", "date", "total", "qty"], true, true]), "X6 a figure of the caller's that is none is NaN whatever its bits, and a key named __proto__ is read out of a text as a key: " + J({ odd, proto }));
    /* a key that will not go stands where it is while another goes from beside it; where it is the one to go nothing is written */
    const stuck = (key) => { const b = { PLACED: Object.defineProperty({ [WHO]: 1, "ZZ2-BBB": 2 }, key, { value: 3, enumerable: true, writable: true, configurable: false }) }; return [got(() => P.renameInBook(b, [[WHO, NEW]])), J(b)]; };
    const beside6 = stuck("ZZ0"), itself6 = stuck(WHO);
    ok(J(beside6) === J([1, J({ PLACED: { "ZZ2-BBB": 2, ZZ0: 3, [NEW]: 1 } })]), "X6 an object with a key that will not go is written round it: " + J(beside6));
    ok(J(itself6) === J([`threw Cannot delete property '${WHO}' of #<Object>`, J({ PLACED: { [WHO]: 3, "ZZ2-BBB": 2 } })]), "X6 and where that is the key to go the engine says so in the language's words and leaves it as it was: " + J(itself6));

    /* and the runtime's own: a power that is no figure, by such bits. bandTop takes one */
    const power = (r) => { WebAssembly.Instance = function (m, i) { return new Instance(m, { host: { ...i.host, pow: r } }); }; try { return got(() => alone("pricing.bandTop", 100, 50, 200, 0.5)); } finally { WebAssembly.Instance = Instance; } };
    const powers = tell([Math.pow, () => bits(0xfff6ffff, 0xfff6ffff), () => bits(0xfffb0000, 16), () => bits(0xffffffff, 0xffffffff)].map(power));
    ok(powers === `[${100 * Math.SQRT2},NaN,NaN,NaN]`, "X6 and so is one of the runtime's own making: " + powers);

    /* ---- X7 ---- */
    const seven = (() => { const l = [], row = { cash: 5, amend: l }, ask = () => got(() => P.txPaid(row)), r = [ask()]; l.date = "2026-12-01"; r.push(ask()); delete l.date; r.push(ask()); return r; })();
    ok(J(seven) === J([5, refused("position.txPaid", HOLE), 5]), "X7 a list given a name of its own is no longer carried, and is again once it has none: " + J(seven));

    /* ---- X8: a road of its own, whose first object is the row: what the list holds of it is asked before the change and after ---- */
    const eight = (ask) => { const r = { rid: "s1", customer: WHO, date: "2026-12-20", qty: 2, total: 200, cash: 0, deliveredQty: 0 }, sales = [r], all = () => got(() => [ask("position.txPaid", r), ask("position.accountStanding", sales, WHO, "2026-12-27")]), a = all(); r.cash = 200; return [a, all()]; };
    const said8 = [eight(by(held(binary, noon))), eight(page([[], []]).ask)], due8 = [[0, { owed: 0, toGet: 0, pend: 200 }], [200, { owed: 0, toGet: 2, pend: 0 }]];
    ok(J(said8) === J([due8, due8]), "X8 the first object handed over, paid since, is paid in the list that holds it: " + J(said8));

    /* ---- X9: a hold on a unit, whose reading the caller's own function gives. It asks the engine about the row, then writes the money on its way into it; and one that cannot cross ---- */
    const nine = (inside) => { const r = { total: 100, qty: 1, cash: 40, on: 0 }; return got(() => holdStale({ id: "o1", status: "done", customer: WHO, date: "2026-12-20", qty: 1, total: 100, payments: [] }, { room: () => { inside(r); return r; } })); };
    const hole = [1, 2]; delete hole[0];
    let inner = null;
    const said9 = [nine((r) => { P.txPaid(r); r.on = 50; }), nine((r) => { r.parts = hole; inner = got(() => P.txPaid(r)); })];
    ok(J(said9[0]) === J({ status: 409, code: "onWay", error: "money is on its way to this order, so its cash hold stands" }) && inner === refused("position.txPaid", HOLE) && String(said9[1]).startsWith(refused("stages.holdStale", "")) && said9[1].endsWith(HOLE),
      "X9 a row asked about from inside a question and then written to is read as it was handed over, and one that cannot cross is no nearer to it for having been asked about: " + J([said9, inner]));

    /* ---- X10: the same hold, whose reading goes round, throws as it is read, or can be read; and an entry's text ten thousand deep ---- */
    const its = new TypeError("the caller's own"), round = {}, deep = "[".repeat(1e4) + "]".repeat(1e4); round.self = round;
    const ten = (r) => { try { return holdStale({ id: "o1", status: "done", customer: WHO, date: "2026-12-20", qty: 1, total: 100, payments: [] }, { room: () => r }); } catch (e) { return e === its ? "as itself" : e.message; } };
    const said10 = [ten(round), ten({ get on() { throw its; } }), got(() => stageAgainst({ sales: [] }, {}, { status: "open", entry: deep }, null, null)), ten({ on: 0 })];
    ok(J(said10) === J([refused("stages.holdStale", "a cycle"), "as itself", refused("stages.stageAgainst", "a fault of the engine's own: Maximum call stack size exceeded"), { stale: true, recorded: false }]), "X10 a refusal says why once, and what a getter of the caller's throws is the caller's own again: " + J(said10));
    /* the price of a friend's order is worked out in a step whose throw the engine catches. What stops the machine there is no throw: the engine hands it on by one of its own */
    let steps = 0;
    WebAssembly.Instance = function (m, i) { const x = new Instance(m, i).exports; return { exports: { ...x, salt_step: (s) => { if (++steps === 2) throw new WebAssembly.RuntimeError("the machine stopped here"); return x.salt_step(s); } } }; };
    const step10 = [0, 1].map(() => got(() => alone("pricing.friendAt", { byProduct: { salt: { inputs: { cost: {}, policy: { tierRule: {} } } } } }, "salt", 1)));
    WebAssembly.Instance = Instance;
    ok(J(step10) === J([refused("pricing.friendAt", "a fault of the engine's own: the machine stopped here"), null]) && steps === 4, "X10 a fault in a step whose throws the engine catches is no throw to it, and is told by its own words: " + J([step10, steps]));

    /* ---- X11: a module of its own, so that nothing asked before is counted; as the Desk has it, and then as the suite does ---- */
    const its11 = (await import("../engine/wasm.mjs?x11")).faces("oneoff"), log11 = [], print = console.error;
    const hear = (on, n, x) => { globalThis.SALT_ENGINE_STRICT = on; console.error = (...a) => { log11.push(a.join(" ")); }; try { for (let i = 0; i < n; i++) got(() => its11.markOf(x, WHO)); } finally { console.error = print; } };
    hear("0", 3, round); hear("0", 1, { who: WHO, list: hole }); hear("0", 97, round); hear("1", 101, round); hear("1", 1, { by: 1n }); hear("0", 1, round);
    ok(J(log11) === J([refused("oneoff.markOf", "a cycle") + " (1 of these so far)", refused("oneoff.markOf", HOLE) + " (1 of these so far)", refused("oneoff.markOf", "a cycle") + " (100 of these so far)"]),
      "X11 the log hears of the first call of a kind that was not carried and of each hundredth, by the export's name and the kind alone, and of none of the suite's: " + J(log11));
  } finally { WebAssembly.Instance = Instance; if (strict === undefined) delete globalThis.SALT_ENGINE_STRICT; else globalThis.SALT_ENGINE_STRICT = strict; }
}
