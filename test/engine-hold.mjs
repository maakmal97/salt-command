/* test/engine-hold.mjs (R8 of docs/plan-engine-rust.html): A BOOK HELD FOR A STRETCH. One booking asks the engine a handful of questions of the whole
 * book, and a replay of the open entries asks them for each. Where the compiled engine answers alone, what is named to `holding`
 * (engine/wasm.mjs) is looked over once and taken as it stands to the end of the stretch, for nothing in it writes there but the engine.
 *   H1  the Book's own replay and its own booking leave the book the JavaScript leaves and answer as it does, guarded, as the suite is, and not
 *   H2  what is held is looked at once a stretch, by a replay as by a booking; where nothing is held, at every call; and after the stretch again
 *   H3  guarded, whatever another hand writes into what is held throws, wherever it writes, and whether or not a question comes after it
 *   H4  a call the JavaScript answers in the engine's place may have written there: from then on it is looked at again
 *   H5  with a group of the switch on the JavaScript nothing is held, for that group writes there too
 *   H6  what cannot cross is held of nothing, and a stretch that outgrows its room or loses its engine answers right all the same
 *   H7  what an earlier stretch held, and this one does not name, is looked at at every question, and may be written in
 *   H8  what one entry of a stretch makes, a later one changes in the caller's own book, guarded and not
 *   H9  what goes on the record is worked out by both engines, whole: the same is said; where they differ the JavaScript's is given, and the suite throws
 * Every one is red under its own mutation (test/engine-hold.mutations.json). Invented codes only. */
import { frozenBook } from "./frozen.mjs";
import { Book, bookEntry, lawCtx } from "../src/book.js";
import { applyRename } from "../engine/apply.mjs";
import { nextRid } from "../engine/rid.mjs";
import E from "../engine/position.mjs";

const J = JSON.stringify;
const DAY = "2031-01-05", T = (n) => "2031-01-0" + n, ID = (n) => `2031-01-02T0${n}:00:00.000Z`;
const WHO = "ZZ1-AAA", SHOP = "SZ1-AAA", NEW = "SZ9-ZZZ";

export async function run({ ok }) {
  const W = await import("../engine/wasm.mjs");
  const was = { mode: globalThis.SALT_ENGINE, strict: globalThis.SALT_ENGINE_STRICT };
  const at = (mode, guard, f) => { globalThis.SALT_ENGINE = mode; globalThis.SALT_ENGINE_STRICT = guard ? "1" : "0"; try { return f(); } finally { globalThis.SALT_ENGINE = "js"; } };
  /* how often the JavaScript has answered in the compiled engine's place */
  const fell = () => Object.entries(W.differences()).reduce((n, [k, v]) => n + (k.endsWith(" answered by the JavaScript") ? v : 0), 0);
  /* a question of the whole book that a figure answers: how many places in it hold a code (it is renamed to itself) */
  const places = (b, code) => E.renameInBook(b, [[code, code]]);
  const said = (f) => { try { return f(); } catch (e) { return "threw " + (e && e.message); } };
  const derived = { TERMS: { creditDays: 7 }, REWARD: { stated: {} }, PRICING: { v: "v1", byProduct: { salt: {} } } };
  const fresh = () => { const b = frozenBook(); b.roster.push(WHO, "ZZ2-BBB", SHOP); b.STATED_STOCK = 40; b.purchases.push({ rid: "p998", supplier: SHOP, date: T(1), qty: 4, total: 200, cash: 200, receivedQty: 4, product: "salt", cost: 200 }); return b; };
  const sale = (id, qty, d, extra) => ({ id, status: "approved", collection: "sales", row: { customer: WHO, date: d, qty, total: qty * 100, cash: qty * 100, deliveredQty: qty, product: "salt", ...extra } });
  const lot = (id, d) => ({ id, status: "approved", collection: "purchases", row: { supplier: SHOP, date: d, qty: 5, total: 250, cash: 0, receivedQty: 5, product: "salt", cost: 250 } });
  const count = (id, q, d) => ({ id, status: "approved", collection: "count", row: { product: "salt", qty: q, date: d } });
  const paid = (id, key, cash, d) => ({ id, status: "approved", collection: "sales", amends: key, amendKind: "Fulfilment", row: { cash, kg: 0, date: d }, entry: { at: id, payload: { mode: "amend", kind: "Fulfilment", amends: key, cash, kg: 0, date: d } } });
  /* a sale, one on credit, a lot, the first one's money, a count, and one whose rid a stranger's row holds, so it is left out */
  const items = [sale(ID(1), 2, T(2)), sale(ID(2), 3, T(3), { customer: "ZZ2-BBB", cash: 0 }), lot(ID(3), T(3)), paid(ID(4), `ZZ2-BBB|${T(3)}|300`, 120, T(4)), count(ID(5), 38, T(4)), sale(ID(6), 1, T(5))];
  try {
    const evs = at("js", false, () => { const b = fresh(); return items.map((it) => { const r = bookEntry(b, structuredClone(it), lawCtx(derived, DAY), null); return { draft_id: it.id, item: J(it), rids: J(r.minted || []), day: DAY, ok: r.ok, why: r.why }; }); });
    evs.push({ draft_id: ID(7), item: J(sale(ID(7), 1, T(5))), rids: J([fresh().sales[0].rid]), day: DAY, ok: true });
    /* the Book's own replay, on a base handed to it in place of its rows */
    const view = (base = fresh()) => Book.prototype.replay.call({ baseBook: () => ({ book: base, derived: structuredClone(derived) }) }, evs, false);

    /* ---- H1 ---- */
    const booking = () => { const b = fresh(); return [bookEntry(b, structuredClone(items[1]), lawCtx(derived, DAY), null), bookEntry(b, structuredClone(items[3]), lawCtx(derived, DAY), null), bookEntry(b, paid(ID(8), "ZZ7-GGG|none|1", 5, T(4)), lawCtx(derived, DAY), null), b]; };
    const by = {}, n0 = fell();
    for (const [name, mode, guard] of [["js", "js", false], ["guarded", "wasm", true], ["held", "wasm", false]]) by[name] = at(mode, guard, () => [said(() => J(view())), said(() => J(booking()))]);
    const v = JSON.parse(by.js[0]);
    ok(evs.every((e) => e.ok) && v.booked.length === 6 && v.stuck.length === 1 && by.guarded[0] === by.js[0] && by.held[0] === by.js[0],
      `H1 a replay of ${evs.length} entries on the compiled engine leaves the JavaScript's book to the letter and leaves out the same one, guarded and not: ` + J([evs.map((e) => e.why || e.ok), v.booked.length, v.stuck, by.guarded[0] === by.js[0] || by.guarded[0].slice(0, 200), by.held[0] === by.js[0] || by.held[0].slice(0, 200)]));
    const b3 = JSON.parse(by.js[1]);
    ok(b3[0].ok && b3[1].ok && !b3[2].ok && by.guarded[1] === by.js[1] && by.held[1] === by.js[1] && fell() === n0,
      "H1 so do three bookings, one of them refused, and the JavaScript answered none of it: " + J([b3.slice(0, 3), by.guarded[1] === by.js[1] || by.guarded[1].slice(0, 200), by.held[1] === by.js[1] || by.held[1].slice(0, 200), fell() - n0]));

    /* ---- H2: a row of the book that counts how often it is looked at ---- */
    const watched = () => { const b = fresh(), w = { b, looks: 0 }; Object.defineProperty(b.sales[0], "seen", { get() { w.looks++; return 1; }, enumerable: true, configurable: true }); return w; };
    const looks = (mode, guard, f) => { const w = watched(); return at(mode, guard, () => { f(w.b); const inside = w.looks; places(w.b, WHO); return [inside, w.looks - inside]; }); };
    const one = (b) => bookEntry(b, structuredClone(items[0]), lawCtx(derived, DAY), null);
    const L = { replay: looks("wasm", false, view), booking: looks("wasm", false, one), guarded: looks("wasm", true, view), none: looks("A=js,B=wasm,C=wasm", false, view) };
    ok(L.replay.join() === "1,1" && L.booking.join() === "1,1" && L.guarded[0] > evs.length && L.none[0] > evs.length,
      "H2 a book held is looked at once in a whole replay and once in a booking, and by the next question after either; guarded, or not held, at every question: " + J(L));

    /* ---- H3 ---- */
    const guarded = (write) => at("wasm", true, () => said(() => { const b = fresh(); return W.holding([b], () => { one(b); write(b); return bookEntry(b, structuredClone(items[1]), lawCtx(derived, DAY), null).ok; }); }));
    const hands = {
      nothing: () => {}, "a figure": (b) => { b.sales[3].total += 1; }, "a new key": (b) => { b.sales[3].extra = 1; }, "a key taken out": (b) => { delete b.sales[3].total; }, "keys in another order": (b) => { const t = b.sales[3].total; delete b.sales[3].total; b.sales[3].total = t; },
      "a figure under another name": (b) => { const r = b.sales[3], k = Object.keys(r).at(-1), v = r[k]; delete r[k]; r.other = v; },
      "a row put on a list": (b) => { b.loans.push({ rid: "l998" }); }, "a row taken off": (b) => { b.purchases.pop(); }, "a word on the roster": (b) => { b.roster[0] = "ZZ8-HHH"; }, "a document": (b) => { b.STATED_STOCK += 1; },
      "a row the engine made": (b) => { b.sales.find((r) => r.customer === WHO).total += 1; }, "a list the engine has put a row on": (b) => { b.sales.push({ rid: "s998" }); },
    };
    const last = (write) => at("wasm", true, () => said(() => { const b = fresh(); return W.holding([b], () => { const r = one(b).ok; write(b); return r; }); }));
    const caught = Object.fromEntries(Object.entries(hands).map(([k, f]) => [k, [guarded(f), last(f)].map((r) => (/another hand has written there/.test(r) ? "caught" : r)).join()]));
    ok(caught.nothing === "true,true" && Object.entries(caught).every(([k, r]) => k === "nothing" || r === "caught,caught"),
      "H3 guarded, whatever another hand writes into a book that is held throws, at the next question or at the stretch's end, and what the engine itself has written does not: " + J(caught));
    const thrown = at("wasm", false, () => { const b = fresh(); said(() => W.holding([b], () => { throw new Error("half way"); })); b.purchases[0].supplier = NEW; return places(b, NEW); });
    ok(thrown === 1, "H3 a stretch that throws ends like another: what is written after it is seen: " + J(thrown));

    /* ---- H4: a rename that cannot cross (its order is an object of a class). The JavaScript that answers asks the engine for the codes and writes the
       place itself ---- */
    class Order { constructor() { Object.assign(this, { from: SHOP, to: NEW, pairs: [[SHOP, NEW]], geo: { by: "ZZ5-EEE" } }); } }
    const renamed = (mode, guard) => at(mode, guard, () => said(() => { const b = fresh(); return W.holding([b], () => { const before = places(b, "ZZ5-EEE"); applyRename(b, new Order()); return [before, places(b, "ZZ5-EEE"), places(b, SHOP), b.purchases.at(-1).supplier]; }); }));
    const n1 = fell(), R = [renamed("js", false), renamed("wasm", false), renamed("wasm", true)];
    ok(J(R[0]) === J([0, 1, 0, NEW]) && J(R[1]) === J(R[0]) && J(R[2]) === J(R[0]) && fell() === n1 + 2,
      "H4 what the JavaScript writes into a held book, answering in the engine's place, the next question sees, guarded or not: " + J([R, fell() - n1]));

    /* ---- H5 ---- */
    const mixed = ["A=js,B=wasm,C=wasm", "A=wasm,B=wasm,C=js", "A=wasm,B=both,C=wasm", "both", "js"].map((mode) => at(mode, true, () => said(() => { const b = fresh(); return W.holding([b], () => { const before = places(b, NEW); b.purchases[0].supplier = NEW; return [before, places(b, NEW)]; }); })));
    ok(mixed.every((r) => J(r) === "[0,1]"), "H5 with any group of the switch off the compiled engine nothing is held, so what is written is seen and nothing throws: " + J(mixed));

    /* ---- H6 ---- */
    const odd = (mode) => at(mode, false, () => said(() => { const b = fresh(); b.self = b; const r = W.holding([b], () => one(b)); delete b.self; return J([r, b]); }));
    ok(odd("wasm") === odd("js") && /"ok":true/.test(odd("js")), "H6 a book that cannot cross is held of nothing: the stretch runs, and the JavaScript answers in it: " + odd("wasm").slice(0, 160));
    /* each question in it is one like any other, so what stands beside it is let go of as it grows; piled up, it would not fit */
    const many = at("wasm", false, () => { const b = fresh(); b.self = b; return W.holding([b], () => { const its = W.engine(), n = fell(); for (let i = 0; i < 24; i++) places([new Array(2e5).fill(i + 0.5)], WHO); return [W.engine() === its, fell() - n]; }); });
    ok(J(many) === "[true,0]", "H6 and what two dozen large questions leave in the engine there is let go of as it grows, as anywhere: " + J(many));
    const large = (mode) => at(mode, false, () => said(() => { const b = fresh(), big = new Array(17e5).fill(1.5); return J([W.holding([b, big], () => [one(b), bookEntry(b, structuredClone(items[1]), lawCtx(derived, DAY), null)]), b]); }));
    /* the engine's memory is grown to its end, and a list then finds no room in it: that engine answers no more */
    let gone = null;
    const lost = (mode) => at(mode, false, () => said(() => { const b = fresh(); return J([W.holding([b], () => {
      const r = [one(b)];
      if (mode === "wasm") { const its = W.engine(); its.memory.grow(1152 - its.memory.buffer.byteLength / 65536); places(new Array(2e6).fill(1.5), WHO); gone = W.engine() !== its; }
      return [...r, bookEntry(b, structuredClone(items[1]), lawCtx(derived, DAY), null)];
    }), b]); }));
    const G = [large("js"), large("wasm"), lost("js"), lost("wasm")];
    ok(gone === true && G[0] === G[1] && G[2] === G[3] && G[0] === G[2] && /"ok":true/.test(G[0]), "H6 a stretch that outgrows its room, and one whose engine is gone half way, book as the JavaScript does: " + J([gone, G.map((x) => x.length)]) + (G[0] === G[1] && G[2] === G[3] ? "" : G[1].slice(0, 200) + G[3].slice(0, 200)));

    /* ---- H7 ---- */
    const other = (guard) => at("wasm", guard, () => said(() => { const a = fresh(), b = fresh(); W.holding([a], () => places(a, NEW)); return W.holding([b], () => { const n = places(a, NEW); a.purchases[0].supplier = NEW; return [n, places(a, NEW), places(b, NEW)]; }); }));
    const o7 = [other(false), other(true)];
    ok(J(o7) === "[[0,1,0],[0,1,0]]", "H7 a book held before and not named now is looked at like any other, guarded or not: " + J(o7));

    /* ---- H8: a refund spent, a loan repaid, two maps the book had none of written in again, and a sale paid under the code it was renamed to ---- */
    const ent = (n, collection, row, payload, more) => ({ id: ID(n), status: "approved", collection, row: { date: T(2), ...row }, entry: { at: ID(n), payload }, ...more });
    const amend = (n, key, kind, row) => ent(n, "sales", { cash: 0, kg: 0, ...row }, { mode: "amend", kind, amends: key, cash: 0, kg: 0, date: T(2), ...row }, { amends: key, amendKind: kind });
    const owed = (n, extra) => sale(ID(n), 1, T(2), { deliveredQty: 0, ...extra }), KEY = (who) => `${who}|${T(2)}|100`, counted = (n, qty) => ent(n, "count", { product: "salt", qty, was: null, drift: null }, { mode: "count", product: "salt", qty });
    const loan = { direction: "in", form: "salt", party: WHO, product: "salt" }, lent = nextRid(fresh().loans, "l")(1);
    const CHAINS = {
      "a refund spent": [[owed(1), amend(2, KEY(WHO), "Cancellation"), owed(3, { total: 110, cash: 100, credit: 100 })]],
      "a loan repaid": [[ent(1, "loan", { ...loan, valueKg: 2, valueRM: null, status: "open" }, { mode: "loan" }), ent(2, "repayment", { ...loan, loan: lent, kg: 2, settles: true }, { mode: "repay" })], (b) => { b.associates.push(WHO); }],
      "counts, the book holding none": [[counted(1, 30), counted(2, 29)], (b) => { delete b.COUNTS; }],
      "notes, the book holding none": [[counted(1, 30), counted(2, 29)], (b) => { delete b.NOTES; }],
      "a renamed sale paid": [[owed(1, { cash: 0 }), ent(2, "rename", { from: WHO, to: "ZZ9-QQQ" }, { mode: "rename", from: WHO, to: "ZZ9-QQQ" }), amend(3, KEY("ZZ9-QQQ"), "Fulfilment", { cash: 40 }), amend(4, KEY("ZZ9-QQQ"), "Fulfilment", { cash: 60 })]],
    };
    const chain = ([its, less]) => { const b = fresh(); if (less) less(b); const v = Book.prototype.replay.call({ baseBook: () => ({ book: b, derived: { TERMS: { creditDays: 7 }, REWARD: null, PRICING: null } }) }, its.map((it) => ({ draft_id: it.id, item: J(it), rids: "[]", day: DAY })), false); return [v.stuck, v.book]; };
    const n8 = fell(), C8 = Object.fromEntries(Object.entries(CHAINS).map(([k, c]) => { const [js, free, watched] = [["js", false], ["wasm", false], ["wasm", true]].map(([mode, guard]) => at(mode, guard, () => said(() => J(chain(c))))); return [k, [js.startsWith("[[],{") || js.slice(0, 160), free === js, watched === js || watched.slice(0, 160)]]; }));
    ok(Object.values(C8).every((x) => J(x) === "[true,true,true]") && fell() === n8, "H8 what an entry of a replay made, a later one changes in the book the caller holds, guarded and not, and the JavaScript answers none of it: " + J([C8, fell() - n8]));

    /* ---- H9 ---- */
    let named = 0;
    const spoken = (mode, f) => { const lines = [], [log, error] = [console.log, console.error]; console.log = (t) => lines.push("log " + t); console.error = (t) => lines.push("error " + t); try { return [at(mode, false, () => said(f)), lines.filter((t) => / of two/.test(t)).map((t) => t.replace(/: \d+ of two/, ": a thing"))]; } finally { [console.log, console.error] = [log, error]; } };
    /* how often it is done, what is given, and what is said of it: under a name of its own each time, for of one name a line is said the first time */
    const rounds = (mode, f, guard = false) => { let n = 0; const go = () => W.twice(String(++named), () => f(++n), " of two"), r = guard ? at(mode, true, () => said(go)) : spoken(mode, go); return [n, r]; };
    const booked = () => { const b = fresh(); return J([one(b), b]); }, js9 = at("js", false, booked);
    /* the last is one the JavaScript has to answer in the engine's place, for a class cannot cross */
    const R9 = { js: rounds("js", booked), apart: rounds("A=both,B=js,C=both", booked), both: rounds("both", booked), wasm: rounds("wasm", booked), left: rounds("both", () => { const b = fresh(); applyRename(b, new Order()); return places(b, NEW); }) };
    ok(J([R9.js, R9.apart]) === J([[1, [js9, []]], [1, [js9, []]]]) && J(R9.both) === J([2, [js9, ["log engine both: a thing by the Rust alone: the same, 0 of its calls by the JavaScript"]]]) && J(R9.wasm) === J([2, [js9, ["log engine wasm: a thing by the JavaScript as well: the same (1 in this isolate)"]]])
      && R9.left[1][0] > 0 && /the same, [1-9][0-9]* of its calls by the JavaScript/.test(R9.left[1][1][0]), "H9 what goes on the record is worked out a second time by the other engine alone and is the same, and the log says it; at js, or with the groups apart, it is done once: " + J(Object.entries(R9).map(([k, [n, r]]) => [k, n, r[0] === js9, r[1]])));
    const D9 = { both: rounds("both", (n) => n), wasm: rounds("wasm", (n) => n), threw: rounds("both", (n) => { if (n === 1) throw new Error("half way"); return n; }), alike: rounds("wasm", () => { throw new Error("half way"); }), strict: rounds("both", (n) => n, true), strictly: rounds("wasm", (n) => n, true) };
    ok(J([D9.both, D9.wasm]) === J([[2, [1, ["error engine both: a thing by the Rust alone: differs (1 in this isolate)"]]], [2, [2, ["error engine wasm: a thing: differs from the JavaScript's, which is given (1 in this isolate)"]]]])
      && D9.threw[1][0] === "threw half way" && /differs/.test(D9.threw[1][1][0]) && D9.alike[1][0] === "threw half way" && /the same/.test(D9.alike[1][1][0]) && /of two: the JavaScript's is 1, Rust 2/.test(D9.strict[1]) && /of two: the JavaScript's is 2, Rust 1/.test(D9.strictly[1]),
      "H9 where the two part the JavaScript's is given, whichever engine answers, the log says it, and the suite throws: " + J(D9));
    const still = at("wasm", false, () => { const t = []; let n = 0; W.twice("a moment", () => { t.push(E.now()); for (const end = Date.now() + 3; Date.now() < end;); return 0; }); W.twice("a thing", () => W.twice("one in it", () => ++n * 0)); return [t.length, t[0] === t[1], n]; });
    ok(J(still) === "[2,true,2]", "H9 the engine's clock stands still for both, and what is worked out twice inside another is not worked out four times: " + J(still));
  } finally { globalThis.SALT_ENGINE = was.mode; globalThis.SALT_ENGINE_STRICT = was.strict; }
}
