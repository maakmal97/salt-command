/* test/engine-hold.mjs (R8 of docs/plan-engine-rust.html): A BOOK HELD FOR A STRETCH. One booking asks the engine a handful of questions of the whole
 * book, and a replay of the open entries asks them for each. What is named to `holding` (engine/wasm.mjs) is looked over once and taken as it stands to
 * the end of the stretch, for nothing in it writes there but the engine.
 *   H1  the Book's own replay and its own booking leave what their entries say, and the same book to the letter guarded, as the suite is, held, and with
 *       nothing held
 *   H2  what is held is looked at once a stretch, by a replay as by a booking; where nothing is held, at every call; and after the stretch again
 *   H3  guarded, whatever another hand writes into what is held throws, wherever it writes, and whether or not a question comes after it
 *   H4  a call that cannot cross is refused in a held stretch too, writes nothing there, and what is held is still right
 *   H6  what cannot cross is held of nothing, and a stretch that outgrows its room or loses its engine books as any other
 *   H7  what an earlier stretch held, and this one does not name, is looked at at every question, and may be written in
 *   H8  what one entry of a stretch makes, a later one changes in the caller's own book, guarded and not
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
  const was = globalThis.SALT_ENGINE_STRICT;
  const at = (guard, f) => { globalThis.SALT_ENGINE_STRICT = guard ? "1" : "0"; return f(); };
  /* `f` with nothing held, whatever it holds: a question asked from inside another looks at everything */
  const bare = (f) => { let r, done = false; E.txPaid({ get cash() { if (!done) { done = true; r = f(); } return 1; } }); return r; };
  const WAYS = [["guarded", (f) => at(true, f)], ["held", (f) => at(false, f)], ["with nothing held", (f) => at(false, () => bare(f))]];
  /* a question of the whole book that a figure answers: how many places in it hold a code (it is renamed to itself) */
  const places = (b, code) => E.renameInBook(b, [[code, code]]);
  const said = (f) => { try { return f(); } catch (e) { return "threw " + (e && e.message); } };
  const read = (text, f) => { try { return f(JSON.parse(text)); } catch { return String(text).slice(0, 300); } };
  const derived = { TERMS: { creditDays: 7 }, REWARD: { stated: {} }, PRICING: { v: "v1", byProduct: { salt: {} } } };
  const fresh = () => { const b = frozenBook(); b.roster.push(WHO, "ZZ2-BBB", SHOP); b.STATED_STOCK = 40; b.purchases.push({ rid: "p998", supplier: SHOP, date: T(1), qty: 4, total: 200, cash: 200, receivedQty: 4, product: "salt", cost: 200 }); return b; };
  const sale = (id, qty, d, extra) => ({ id, status: "approved", collection: "sales", row: { customer: WHO, date: d, qty, total: qty * 100, cash: qty * 100, deliveredQty: qty, product: "salt", ...extra } });
  const lot = (id, d) => ({ id, status: "approved", collection: "purchases", row: { supplier: SHOP, date: d, qty: 5, total: 250, cash: 0, receivedQty: 5, product: "salt", cost: 250 } });
  const count = (id, q, d) => ({ id, status: "approved", collection: "count", row: { product: "salt", qty: q, date: d } });
  const paid = (id, key, cash, d) => ({ id, status: "approved", collection: "sales", amends: key, amendKind: "Fulfilment", row: { cash, kg: 0, date: d }, entry: { at: id, payload: { mode: "amend", kind: "Fulfilment", amends: key, cash, kg: 0, date: d } } });
  /* a sale, one on credit, a lot, the first one's money, a count, and one whose rid a stranger's row holds, so it is left out */
  const items = [sale(ID(1), 2, T(2)), sale(ID(2), 3, T(3), { customer: "ZZ2-BBB", cash: 0 }), lot(ID(3), T(3)), paid(ID(4), `ZZ2-BBB|${T(3)}|300`, 120, T(4)), count(ID(5), 38, T(4)), sale(ID(6), 1, T(5))];
  try {
    const evs = at(true, () => { const b = fresh(); return items.map((it) => { const got = said(() => bookEntry(b, structuredClone(it), lawCtx(derived, DAY), null)), r = typeof got === "string" ? { ok: false, why: got } : got; return { draft_id: it.id, item: J(it), rids: J(r.minted || []), day: DAY, ok: r.ok, why: r.why }; }); });
    evs.push({ draft_id: ID(7), item: J(sale(ID(7), 1, T(5))), rids: J([fresh().sales[0].rid]), day: DAY, ok: true });
    /* the Book's own replay, on a base handed to it in place of its rows */
    const view = (base = fresh()) => Book.prototype.replay.call({ baseBook: () => ({ book: base, derived: structuredClone(derived) }) }, evs, false);

    /* ---- H1 ---- */
    const booking = () => { const b = fresh(); return [bookEntry(b, structuredClone(items[1]), lawCtx(derived, DAY), null), bookEntry(b, structuredClone(items[3]), lawCtx(derived, DAY), null), bookEntry(b, paid(ID(8), "ZZ7-GGG|none|1", 5, T(4)), lawCtx(derived, DAY), null), b]; };
    const by = WAYS.map(([, way]) => way(() => [said(() => J(view())), said(() => J(booking()))]));
    const alike = (i) => by.map((t, k) => t[i] === by[0][i] || WAYS[k][0] + ": " + t[i].slice(0, 200)), row = (r) => [r.rid, r.customer || r.supplier, r.qty, r.total, r.cash, r.deliveredQty ?? r.receivedQty, r.cost ?? null];
    const left = read(by[0][0], (v) => [v.booked.length, v.book.sales.slice(265).map(row), v.book.purchases.slice(40).map(row), v.book.STATED_STOCK, v.book.COUNT_ON.salt, v.stuck.map((s) => [s.id, s.why])]);
    ok(evs.every((e) => e.ok) && J(left) === J([6, [["s267", WHO, 2, 200, 200, 2, null], ["s268", "ZZ2-BBB", 3, 300, 120, 3, 156.72], ["s269", WHO, 1, 100, 100, 1, null]], [["p999", SHOP, 5, 250, 0, 5, 250]], 37, T(4),
      [[ID(7), "its rid s001 is held by another row"]]]) && J(alike(0)) === "[true,true,true]", `H1 a replay of ${evs.length} entries leaves what they say, leaves out the one whose rid is taken, and is the same guarded, held and with nothing held: ` + J([evs.map((e) => e.why || e.ok), left, alike(0)]));
    const three = read(by[0][1], (r) => [...r.slice(0, 3), row(r[3].sales.at(-1))]);
    ok(J(three) === J([{ ok: true, minted: ["s267"], effects: null }, { ok: true, minted: [], effects: null }, { ok: false, why: "no row on the book matches ZZ7-GGG|none|1" }, ["s267", "ZZ2-BBB", 3, 300, 120, 3, 166.32]]) && J(alike(1)) === "[true,true,true]",
      "H1 so do three bookings, one of them refused: " + J([three, alike(1)]));

    /* ---- H2: a row of the book that counts how often it is looked at ---- */
    const watched = () => { const b = fresh(), w = { b, looks: 0 }; Object.defineProperty(b.sales[0], "seen", { get() { w.looks++; return 1; }, enumerable: true, configurable: true }); return w; };
    const looks = (guard, f) => { const w = watched(); return at(guard, () => said(() => { f(w.b); const inside = w.looks; places(w.b, WHO); return [inside, w.looks - inside]; })); };
    const one = (b) => bookEntry(b, structuredClone(items[0]), lawCtx(derived, DAY), null);
    const L = { replay: looks(false, view), booking: looks(false, one), guarded: looks(true, view), none: looks(false, (b) => bare(() => view(b))) };
    ok(J([L.replay, L.booking]) === "[[1,1],[1,1]]" && L.guarded[0] > evs.length && L.none[0] > evs.length,
      "H2 a book held is looked at once in a whole replay and once in a booking, and by the next question after either; guarded, or not held, at every question: " + J(L));

    /* ---- H3 ---- */
    /* begun on an engine of its own: what earlier sections left in the one there could outgrow its room in the middle of a stretch, which is then held of nothing (H6)
       and guards nothing. The one there is ended as H6 ends one below: its memory grown to its end, and a list that finds no room in it */
    at(false, () => { const its = W.engine(); its.memory.grow(1152 - its.memory.buffer.byteLength / 65536); said(() => places(new Array(2e6).fill(1.5), WHO)); });
    const guarded = (write) => at(true, () => said(() => { const b = fresh(); return W.holding([b], () => { one(b); write(b); return bookEntry(b, structuredClone(items[1]), lawCtx(derived, DAY), null).ok; }); }));
    const hands = {
      nothing: () => {}, "a figure": (b) => { b.sales[3].total += 1; }, "a new key": (b) => { b.sales[3].extra = 1; }, "a key taken out": (b) => { delete b.sales[3].total; }, "keys in another order": (b) => { const t = b.sales[3].total; delete b.sales[3].total; b.sales[3].total = t; },
      "a figure under another name": (b) => { const r = b.sales[3], k = Object.keys(r).at(-1), v = r[k]; delete r[k]; r.other = v; },
      "a row put on a list": (b) => { b.loans.push({ rid: "l998" }); }, "a row taken off": (b) => { b.purchases.pop(); }, "a word on the roster": (b) => { b.roster[0] = "ZZ8-HHH"; }, "a document": (b) => { b.STATED_STOCK += 1; },
      "a row the engine made": (b) => { b.sales.find((r) => r.customer === WHO).total += 1; }, "a list the engine has put a row on": (b) => { b.sales.push({ rid: "s998" }); },
    };
    const last = (write) => at(true, () => said(() => { const b = fresh(); return W.holding([b], () => { const r = one(b).ok; write(b); return r; }); }));
    const caught = Object.fromEntries(Object.entries(hands).map(([k, f]) => [k, [guarded(f), last(f)].map((r) => (/another hand has written there/.test(r) ? "caught" : r)).join()]));
    ok(caught.nothing === "true,true" && Object.entries(caught).every(([k, r]) => k === "nothing" || r === "caught,caught"),
      "H3 guarded, whatever another hand writes into a book that is held throws, at the next question or at the stretch's end, and what the engine itself has written does not: " + J(caught));
    const thrown = at(false, () => { const b = fresh(); said(() => W.holding([b], () => { throw new Error("half way"); })); b.purchases[0].supplier = NEW; return places(b, NEW); });
    ok(thrown === 1, "H3 a stretch that throws ends like another: what is written after it is seen: " + J(thrown));

    /* ---- H4: a rename whose order is an object of a class, and then the same one plain ---- */
    class Order { constructor() { Object.assign(this, { from: SHOP, to: NEW, pairs: [[SHOP, NEW]] }); } }
    const renamed = (guard) => at(guard, () => said(() => { const b = fresh(); return W.holding([b], () => { const n = places(b, SHOP); return [n > 1, said(() => applyRename(b, new Order())), places(b, SHOP) === n, b.purchases.at(-1).supplier, said(() => { applyRename(b, { ...new Order() }); return [places(b, SHOP), places(b, NEW) === n]; })]; }); }));
    const R = [renamed(false), renamed(true)];
    ok(R.every((r) => J(r) === J([true, "threw engine apply.applyRename: not carried: an object that is not plain", true, SHOP, [0, true]])), "H4 a call that cannot cross is refused in a held stretch, writes nothing there, and the next questions answer of the book as it is: " + J(R));

    /* ---- H6 ---- */
    const odd = at(false, () => said(() => { const b = fresh(), other = fresh(); b.self = b; return W.holding([b], () => [said(() => places(b, WHO)), said(() => one(b)), places(other, SHOP) > 1, one(other).ok]); }));
    ok(J(odd) === J(["threw engine position.renameInBook: not carried: a cycle", "threw engine apply.planBatch: not carried: a cycle", true, true]), "H6 a book that cannot cross is held of nothing: the stretch runs, each question of that book is refused by name, and one of another is answered: " + J(odd));
    /* each question in it is one like any other, so what stands beside it is let go of as it grows; piled up, it would not fit */
    const many = at(false, () => said(() => { const b = fresh(); b.self = b; return W.holding([b], () => { const its = W.engine(), n = []; for (let i = 0; i < 24; i++) n.push(places([new Array(2e5).fill(i + 0.5)], WHO)); return [W.engine() === its, n.join("")]; }); }));
    ok(J(many) === J([true, "0".repeat(24)]), "H6 and what two dozen large questions leave in the engine there is let go of as it grows, as anywhere: " + J(many));
    const two = (b) => bookEntry(b, structuredClone(items[1]), lawCtx(derived, DAY), null), plainly = at(false, () => { const b = fresh(); return J([[one(b), two(b)], b]); });
    const large = at(false, () => said(() => { const b = fresh(), big = new Array(17e5).fill(1.5); return J([W.holding([b, big], () => [one(b), two(b)]), b]); }));
    /* the engine's memory is grown to its end, and a list then finds no room in it: that engine answers no more */
    let gone = null;
    const lost = at(false, () => said(() => { const b = fresh(); return J([W.holding([b], () => {
      const r = one(b), its = W.engine(); its.memory.grow(1152 - its.memory.buffer.byteLength / 65536);
      gone = [said(() => places(new Array(2e6).fill(1.5), WHO)), W.engine() !== its];
      return [r, two(b)];
    }), b]); }));
    ok(J(gone) === J(["threw engine position.renameInBook: not carried: no memory left", true]) && large === plainly && lost === plainly && plainly.startsWith('[[{"ok":true,"minted":["s267"]') && /"minted":\["s268"\]/.test(plainly.slice(0, 120)),
      "H6 a stretch that outgrows its room, and one whose engine is gone half way, book as any other does: " + J([gone, plainly.slice(0, 100), large === plainly || large.slice(0, 200), lost === plainly || lost.slice(0, 200)]));

    /* ---- H7 ---- */
    const other = (guard) => at(guard, () => said(() => { const a = fresh(), b = fresh(); W.holding([a], () => places(a, NEW)); return W.holding([b], () => { const n = places(a, NEW); a.purchases[0].supplier = NEW; return [n, places(a, NEW), places(b, NEW)]; }); }));
    const o7 = [other(false), other(true)];
    ok(J(o7) === "[[0,1,0],[0,1,0]]", "H7 a book held before and not named now is looked at like any other, guarded or not: " + J(o7));

    /* ---- H8: a refund spent, a loan repaid, two maps the book had none of written in again, and a sale paid under the code it was renamed to ---- */
    const ent = (n, collection, row, payload, more) => ({ id: ID(n), status: "approved", collection, row: { date: T(2), ...row }, entry: { at: ID(n), payload }, ...more });
    const amend = (n, key, kind, row) => ent(n, "sales", { cash: 0, kg: 0, ...row }, { mode: "amend", kind, amends: key, cash: 0, kg: 0, date: T(2), ...row }, { amends: key, amendKind: kind });
    const owed = (n, extra) => sale(ID(n), 1, T(2), { deliveredQty: 0, ...extra }), KEY = (who) => `${who}|${T(2)}|100`, counted = (n, qty) => ent(n, "count", { product: "salt", qty, was: null, drift: null }, { mode: "count", product: "salt", qty });
    const loan = { direction: "in", form: "salt", party: WHO, product: "salt" }, lent = nextRid(fresh().loans, "l")(1);
    const CHAINS = {
      "a refund spent": [[owed(1), amend(2, KEY(WHO), "Cancellation"), owed(3, { total: 110, cash: 100, credit: 100 })], () => {}, (b) => { const { party, amount, paidOn, setOff } = b.customerRefunds.at(-1); return [party, amount, paidOn, setOff, b.sales.at(-2).cancelled]; }, [WHO, 100, T(2), "s268", true]],
      "a loan repaid": [[ent(1, "loan", { ...loan, valueKg: 2, valueRM: null, status: "open" }, { mode: "loan" }), ent(2, "repayment", { ...loan, loan: lent, kg: 2, settles: true }, { mode: "repay" })], (b) => { b.associates.push(WHO); },
        (b) => { const { rid, valueKg, status, repaid, settledOn } = b.loans.at(-1); return [rid, valueKg, status, repaid, settledOn]; }, [lent, 2, "settled", [{ date: T(2), kg: 2 }], T(2)]],
      "counts, the book holding none": [[counted(1, 30), counted(2, 29)], (b) => { delete b.COUNTS; }, (b) => [b.COUNTS.map((c) => c.qty), b.STATED_STOCK], [[30, 29], 29]],
      "notes, the book holding none": [[counted(1, 30), counted(2, 29)], (b) => { delete b.NOTES; }, (b) => b.NOTES.STATED_STOCK.map((t) => /inventory held (\d+)/.exec(t)[1]), ["29", "30"]],
      "a renamed sale paid": [[owed(1, { cash: 0 }), ent(2, "rename", { from: WHO, to: "ZZ9-QQQ" }, { mode: "rename", from: WHO, to: "ZZ9-QQQ" }), amend(3, KEY("ZZ9-QQQ"), "Fulfilment", { cash: 40 }), amend(4, KEY("ZZ9-QQQ"), "Fulfilment", { cash: 60 })],
        () => {}, (b) => { const { customer, cash, paidOn, amend: its } = b.sales.at(-1); return [customer, cash, paidOn, its.map((a) => a.cash)]; }, ["ZZ9-QQQ", 100, T(2), [0, 40, 60]]],
    };
    const chain = ([its, less]) => { const b = fresh(); less(b); return Book.prototype.replay.call({ baseBook: () => ({ book: b, derived: { TERMS: { creditDays: 7 }, REWARD: null, PRICING: null } }) }, its.map((it) => ({ draft_id: it.id, item: J(it), rids: "[]", day: DAY })), false); };
    const C8 = Object.entries(CHAINS).map(([k, c]) => [k, ...WAYS.map(([, way]) => way(() => said(() => { const { stuck, book } = chain(c); return [J([stuck, c[2](book)]), J(book)]; })))]);
    ok(C8.every(([k, a, b, d]) => a[0] === J([[], CHAINS[k][3]]) && b[1] === a[1] && d[1] === a[1]), "H8 what an entry of a replay made, a later one changes in the book the caller holds, guarded, held and with nothing held: " + J(C8.map(([k, a, b, d]) => [k, a[0], b[1] === a[1], d[1] === a[1]])));
  } finally { if (was === undefined) delete globalThis.SALT_ENGINE_STRICT; else globalThis.SALT_ENGINE_STRICT = was; }
}
