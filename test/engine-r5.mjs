/* test/engine-r5.mjs (R5 of docs/plan-engine-rust.html): THE RID, WHAT A CORRECTION EXPECTS, THE ORDER OF THE ROWS AND THE ONE-OFF. engine/rid.mjs, expect.mjs,
 * sort.mjs and oneoff.mjs, answered by engine-rs/src/port. What each is to say stands here, written out, or is asked of the runtime itself.
 *   E1  every function of the four is the crate's own and refuses by its own name what cannot cross; the two that hand a function back are made on this side,
 *       of what the crate says
 *   E2  a refusal under a Floor that stands on another cost says which, and where it stands on none says the loss
 *   E3  each function to the letter at the edges of its rule
 *   E4  a sort whose comparator is no consistent order (dates of text and numbers mixed) leaves the rows where V8's own does: a list long enough to gallop,
 *       and short ones, which V8 puts in order by another road
 *   E5  NaN, Infinity and -0 cross the boundary as themselves, both ways
 *   E6  the words two outcomes are compared by, and an answer is put on record in, say no two unlike things alike, and two refusals alike only where the
 *       runtime's own words are what parts them
 *   E7  what JSON cannot say crosses all the same (a key there but undefined, a list's undefined, a lone surrogate, a text that begins with a NUL, a Date, a
 *       Set of rows), what cannot cross (a cycle, a list with a hole) is refused, what is no function is named without the source it stands in, and the
 *       sort hands back the caller's own rows, a collection that did not move left as it was
 * Every assertion is red under its own mutation (test/engine-r5.mutations.json), the crate's rebuilt in its lane. Invented codes only. */
import { alike, did, tell } from "../tools/engine-sides.mjs";

const J = JSON.stringify;
const ASKED = ["rid.ridMax", "rid.ridOf", "rid.reservedRids", "expect.recvOf", "expect.expectFault", "sort.dateOf", "sort.sortRecords", "sort.outOfOrder", "sort.sortBook",
  "oneoff.reasonOf", "oneoff.outsideBand", "oneoff.bandRefusal", "oneoff.markOf", "oneoff.markOk", "oneoff.heldWords", "oneoff.oneOffFlag"];

export async function run({ ok }) {
  const { exported } = await import("../engine/wasm.mjs");
  const mods = { rid: await import("../engine/rid.mjs"), expect: await import("../engine/expect.mjs"), sort: await import("../engine/sort.mjs"), oneoff: await import("../engine/oneoff.mjs") };
  const { nextRid, nextRidReserving, ridMax } = mods.rid, { expectFault, recvOf } = mods.expect, { dateOf, sortBook, sortRecords } = mods.sort, { bandRefusal, markOf, markOk, outsideBand, reasonOf } = mods.oneoff;
  const fn = (name) => { const [m, k] = name.split("."); return mods[m][k]; };
  const loop = { rid: "s7" }; loop.self = loop;

  /* E1: a cycle is refused by the crossing and by nothing else, so whatever refuses it crosses */
  const theirs = new Set(exported()), here = Object.entries(mods).flatMap(([m, x]) => Object.entries(x).filter(([, f]) => typeof f === "function").map(([k]) => m + "." + k));
  const astray = ASKED.filter((n) => !theirs.has(n) || did(() => fn(n)(loop)).threw !== `Error: engine ${n}: not carried: a cycle`), made = here.filter((n) => !ASKED.includes(n)).sort();
  const minted = did(() => { const mint = nextRid([{ rid: "s7" }, { rid: "s3" }], "s"); return [mint(1), mint(2), nextRidReserving(nextRid, { approved: [{ row: { rids: ["s012"] } }] })([{ rid: "s7" }], "s")(1), nextRidReserving(nextRid, null)(null, "p")(1)]; });
  ok(astray.length === 0 && J(made) === J(["rid.nextRid", "rid.nextRidReserving"]) && J(minted) === J({ gave: ["s008", "s009", "s013", "p001"] }),
    "E1: every function of the four is the crate's own and refuses a cycle by its own name, and the two that mint are made of what it says: " + J({ astray, made, minted }));

  /* E2 */
  const STANDS = ". Give a reason and it stands as a one-off.", under = (by, floor, ceiling = null) => ({ side: "under", by, floor, ceiling }), over = (by, floor, ceiling) => ({ side: "over", by, floor, ceiling });
  const two = [{ on: "58 a unit (the 20.14 units unsold)" }, {}].map((on) => did(() => bandRefusal(under(10, 115, 300), { floor: 115, at: 1, exact: true, trueFloor: 115, ...on }, 1).error).gave);
  ok(J(two) === J(["10 under the Floor of 115 at 1 unit, which stands on 58 a unit (the 20.14 units unsold)" + STANDS, "10 under the Floor of 115 at 1 unit: a loss of 10 on this order" + STANDS]),
    "E2: a refusal under a Floor that stands on another cost says which, and any other the loss: " + J(two));

  /* E3: of each function, the answer and then what it was asked */
  const BAD = { error: "the reason is one line of 3 to 120 characters, with no < or >" }, SHAPE = "it names the row's figures in a shape the desk does not make", MOVED = "moved since it was measured", LONG = "r".repeat(120);
  const five = [{ n: 0, date: "2026-02-01" }, { n: 1 }, { n: 2, date: "2026-01-01" }, { n: 3, date: "2026-02-01" }, { n: 4, date: null }], days = (...all) => all.map((d) => (d ? { date: "2026-01-0" + d } : {}));
  const refusal = (outside, error, more) => ({ ok: false, status: 409, ...more, outside, error: error + STANDS }), price = (rm) => ({ rm, at: 1, exact: true }), exact = (floor) => ({ floor, exact: true });
  const partner = { floor: 12, trueFloor: 15, held: "partner", cost: 8, at: 1, exact: true }, reason = "a good reason", mark = (more) => ({ why: reason, side: "under", by: 2, ...more });
  const RULE = {
    "rid.ridMax": [[12, [{ rid: "s7" }, { rid: "s0012" }, { rid: "s9" }, { rid: "s" }, { rid: "s1x" }, { rid: "p99" }, { rid: 7 }, null], "s"], [0, [], "s"], [0, "ab", "s"]],
    "rid.ridOf": [["s007", "s", 7], ["p1234", "p", 1234], ["l1.5", "l", 1.5]],
    "rid.reservedRids": [[["s001", "s002"], { approved: [{ row: { rids: ["s001", 5, null, "s002"] } }, null, 5, { row: null }, { row: { rids: "s9" } }] }], [[], null], [[], {}]],
    "expect.recvOf": [[0, null], [0, { qty: 5, cancelled: true }], [0, { qty: 5, defaulted: true }], [0, { qty: 5, pending: true }], [0, { qty: 5, inTransit: true }], [5, { qty: 5 }], [2, { qty: 5, receivedQty: 2, inTransit: true }],
      [5, { qty: 5, receivedQty: 9 }], [0, { qty: 5, receivedQty: -1 }], [3, { qty: "4", receivedQty: "3" }]],
    "expect.expectFault": [["", { cash: 1 }, undefined], ["", { cash: 10 }, { cash: 10.003 }], [`the row's money ${MOVED} (10.00, not 10.01)`, { cash: 10 }, { cash: 10.01 }], [`the row's money ${MOVED} (0.00, not 1.00)`, null, { cash: 1 }],
      ["", { deliveredQty: 2 }, { deliveredQty: 2.0003 }], [`the row's goods ${MOVED} (2 unit, not 2.5)`, { deliveredQty: 2 }, { deliveredQty: 2.5 }], ["", { qty: 5, receivedQty: 3 }, { receivedQty: 3.0003 }],
      [`the lot's goods ${MOVED} (3 unit received, not 3.05)`, { qty: 5, receivedQty: 3 }, { receivedQty: 3.05 }], ...[null, {}, [1], 5, { cash: "1" }, { cash: Infinity }, { other: 1 }].map((x) => [SHAPE, {}, x])],
    "sort.dateOf": [["2026-01-02", { date: "2026-01-02" }], [null, { n: 1 }], [null, { date: "" }], ["2026-01-02", ["{rid:'s1',date:'2026-01-02'}"]], ["2026-02-03", ["{amend:[{date:'2026-01-01'}],date:'2026-02-03'}"]], [null, ["{amend:[{date:'2026-01-01'}]}"]],
      [null, ["{date:'2026-1-2'}"]], [null, [""]]],
    "sort.sortRecords": [[[2, 0, 3, 1, 4].map((i) => five[i]), five], [[], []]],
    "sort.outOfOrder": [[[{ i: 1, d: "2026-01-01", why: "2026-01-01 sits after 2026-01-02" }, { i: 4, d: "2026-01-04", why: "a dated row sits after an undated one" }], days(2, 1, 3, 0, 4)], [[], days(1, 1, 2, 0, 0)]],
    "sort.sortBook": [[{ changed: 2, report: [{ name: "purchases", rows: 3, moved: 2, bad: [{ i: 1, d: "2026-01-01", why: "2026-01-01 sits after 2026-01-02" }] }, { name: "sales", rows: 2, moved: 0, bad: [] }] }, { purchases: days(2, 1, 3), sales: days(1, 0) }],
      [{ changed: 0, report: ["purchases", "sales"].map((name) => ({ name, rows: 0, moved: 0, bad: [] })) }, {}]],
    "oneoff.reasonOf": [[{ why: null }, null], [{ why: null }, { oneOff: null }], [{ why: "ok reason" }, { oneOff: "  ok reason  " }], [{ why: "abc" }, { oneOff: "abc" }], [{ why: LONG }, { oneOff: LONG }], ...["ab", LONG + "r", "a<b", "a\tbc", 5].map((oneOff) => [BAD, { oneOff }])],
    "oneoff.outsideBand": [[null, 100, exact(100), null], [under(0.01, 100), 99.99, exact(100), null], [under(20, 100, 90), 80, exact(100), { ceiling: 90 }], [over(1, 90, 100), 101, exact(90), { ceiling: 100 }], [null, 100, exact(90), { ceiling: 100 }],
      [null, 101, exact(90), { ceiling: 0 }], [null, 50, { floor: 100, exact: false }, null], [null, 50, null, null], [null, "50", exact(100), null]],
    "oneoff.bandRefusal": [[refusal(under(12.04, 30.5), "12.04 under the Floor of 30.50 at 2 unit: a loss of 12.04 on this order", { underFloor: true, floor: price(30.5) }), under(12.04, 30.5), { floor: 30.5, at: 1, exact: true }, 2],
      [refusal(over(0.04, 9, 11.96), "0.04 over the Ceiling of 11.96 at 1 unit"), over(0.04, 9, 11.96), null, 1],
      [refusal(under(2, 10), "2 under their partner price of 10 at 1 unit", { underFloor: true, floor: price(15), held: { rm: 10, mark: "partner", under: true } }), under(2, 10), partner, 1],
      [refusal(under(3, 10), "3 under their partner price of 10 at 1 unit: a loss of 1 on this order", { underFloor: true, floor: price(15), held: { rm: 10, mark: "partner", under: true } }), under(3, 10), partner, 1],
      [refusal(under(1, 20), "1 under their friend price of 20 at 12.5 unit", { floor: price(16), held: { rm: 20, mark: "friend", under: true } }), under(1, 20), { ...partner, floor: 15, trueFloor: 16, held: "friend", cost: 5 }, 12.5]],
    "oneoff.markOf": [[mark(), under(2, 9), reason]],
    "oneoff.markOk": [[true, mark()], [true, { by: 1000000, side: "over", why: "abc" }], ...[mark({ by: 0 }), mark({ by: 1000000.01 }), mark({ by: "2" }), mark({ why: "ab" }), mark({ side: "beside" }), mark({ x: 1 }), ["abc"], null].map((m) => [false, m])],
    "oneoff.heldWords": [["their partner price", "partner"], ["their friend price", "friend"], [null, "other"], [null, null]],
    "oneoff.oneOffFlag": [["One-off: 12.35 under their partner price, his reason: a good reason.", mark({ why: reason + "..", by: 12.345 }), "partner"], ["One-off: 3 under their friend price, his reason: a good reason.", mark({ by: 3.004 }), "friend"],
      ["One-off: 2 under the Floor, his reason: a. b.", mark({ why: "a. b" }), null], ["One-off: 1.50 over the Ceiling, his reason: a good reason.", mark({ side: "over", by: 1.5 }), "partner"]],
  };
  for (const m of Object.keys(mods)) {
    const cases = ASKED.filter((n) => n.startsWith(m + ".")).flatMap((n) => RULE[n].map((c) => [n, ...c]));
    const off = cases.flatMap(([n, want, ...args]) => { const was = tell(args), got = tell(did(() => fn(n)(...args))); return got === tell({ gave: want }) ? [] : [`${n} of ${was}: ${got}`]; });
    ok(off.length === 0, `E3: engine/${m}.mjs answers by its rule at each of ${cases.length} edges: ` + J(off.slice(0, 2)));
  }

  /* E4: 300 rows, dates text, numbers and none, in an order fixed by a seed. The rule is sortRecords' own (engine-rs/src/port/sort.rs): undated rows last, two of one date as they stood */
  let s = 7;
  const next = () => (s = (s * 48271) % (2 ** 31 - 1)) / (2 ** 31 - 1);
  const rows = Array.from({ length: 300 }, (_, i) => {
    const k = next();
    const date = k < 0.6 ? "2026-" + String(1 + Math.floor(next() * 12)).padStart(2, "0") + "-" + String(1 + Math.floor(next() * 28)).padStart(2, "0")
      : k < 0.8 ? Math.floor(next() * 3000) : k < 0.9 ? undefined : "2026-06-1" + (i % 10);
    return date === undefined ? { n: i } : { n: i, date };
  }).sort((a, b) => (a.n % 7) - (b.n % 7));
  const v8 = (list) => list.map((r, i) => ({ n: r.n, i, d: r.date || null })).sort((a, b) => (a.d === b.d ? a.i - b.i : a.d === null ? 1 : b.d === null ? -1 : a.d < b.d ? -1 : 1)).map((x) => x.n);
  const crate = (list) => { const r = did(() => sortRecords(list).map((x) => x.n)); return r.gave || [r.threw]; };
  const right = v8(rows), long = crate(rows);
  ok(J(long) === J(right) && J(right) !== J(rows.map((r) => r.n)), "E4: a sort with no consistent order leaves 300 rows where V8 does: " + J({ first: long.findIndex((x, i) => x !== right[i]) }));
  /* two to nine rows, whose dates part text from numbers */
  const few = Array.from({ length: 400 }, (_, i) => Array.from({ length: 2 + (i % 8) }, (_, n) => ({ n, date: next() < 0.35 ? Math.floor(next() * 5) : "2026-0" + (1 + Math.floor(next() * 4)) + "-01" })));
  few.push(["2026-02-01", "2026-03-01", 5, "2026-01-01"].map((date, n) => ({ n, date })));
  const parts = few.map((l) => [l.map((r) => r.date), v8(l).join(""), crate(l).join("")]).filter(([, a, b]) => a !== b);
  ok(parts.length === 0, "E4: and so do short ones, " + few.length + " lists of two to nine rows: " + J(parts.slice(0, 2)));

  /* E5 */
  const e5 = tell(did(() => [outsideBand(100, { floor: NaN, exact: true }, { ceiling: Infinity }), recvOf({ qty: Infinity }), ridMax([{ rid: "s" + "9".repeat(400) }], "s"), dateOf({ date: Infinity }),
    markOf({ side: "under", by: -0 }, "w").by, markOf({ side: "under", by: NaN }, "w").by, recvOf({ qty: 5, receivedQty: "x" })]));
  ok(e5 === tell({ gave: [null, Infinity, Infinity, Infinity, -0, NaN, NaN] }), "E5: NaN, Infinity and -0 cross the boundary as themselves, both ways: " + e5);

  /* E6: the words an outcome is said in, here and by whatever compares two engines or keeps an answer on record (tools/engine-sides.mjs): each of these is another thing, so no two are one text */
  const it = {}, WORDS = [0, -0, NaN, Infinity, -Infinity, null, undefined, "null", "-0", [undefined], [null], new Array(1), new Date(0), new Date(1), [1], new Set([1]), new Set([1, 2]), new Map([[1, 2]]), { a: 1, b: 2 }, { b: 2, a: 1 }, { a: 1 }, { a: 1, b: undefined }, [it, it], [{}, {}]].map((v) => tell(v));
  ok(new Set(WORDS).size === WORDS.length, "E6: what tells two outcomes apart says no two of " + WORDS.length + " things alike: " + J(WORDS.filter((t, i) => WORDS.indexOf(t) !== i)));
  /* and of two refusals, whose words of the runtime's own are left out but where they are fixed */
  const NOTHING = "TypeError: Cannot read properties of undefined (reading ", one6 = (a, b) => alike(tell({ threw: a }), tell({ threw: b }));
  const refusals = [one6("TypeError: a is not a function", "TypeError: b.c is not a function"), one6("SyntaxError: a", "SyntaxError: b"), one6(NOTHING + "'a')", NOTHING + "'b')"), one6("Error: a", "Error: b"), one6("TypeError: a", "Error: a")];
  ok(J(refusals) === "[true,true,false,false,false]", "E6: two refusals are one where only the runtime's own words part them: " + J(refusals));

  /* E7: of each, what comes of it, and the call */
  const w = (by) => ({ why: "w", side: "under", by }), one = { side: "under", by: 1 }, knot = { ...one }, late = { purchases: days(2, 1), sales: 5 }; knot.self = knot;
  const odd = { "\u0000n": "\u0000I", s: "\u0000s\u0000r1", l: ["\u0000S", 1] };
  const PROBES = {
    undefKey: [{ gave: [SHAPE, false] }, () => [expectFault({ cash: 5 }, { cash: 5, x: undefined }), markOk({ ...one, why: "abc", x: undefined })]],
    undefElement: [{ threw: "TypeError: Cannot read properties of undefined (reading 'length')" }, () => dateOf([undefined])],
    undefAnswer: [{ gave: { why: undefined, side: "under", by: 1 } }, () => markOf(one, undefined)],
    undefNested: [{ gave: [undefined, 1] }, () => dateOf({ date: [undefined, 1] })],
    surrogate: [{ gave: { why: "abc\ud800def" } }, () => reasonOf({ oneOff: "abc\ud800def" })],
    lowSurrogate: [{ gave: { why: "abc\udc00def" } }, () => reasonOf({ oneOff: "abc\udc00def" })],
    keySurrogate: [{ gave: w(1) }, () => markOf({ ...one, ["k\ud800"]: 1 }, "w")],
    nulText: [{ gave: { ...w(1), why: "\u0000u" } }, () => markOf(one, "\u0000u")],
    nulKey: [{ gave: w(odd) }, () => markOf({ side: "under", by: odd }, "w")],
    /* words about the length the desk writes letter by letter, with a letter of every kind at the front, in the middle and at the end */
    words: [{ gave: [] }, () => { const off = []; for (const n of [1, 39, 40, 41, 42, 90]) for (const c of ["z", "\u007f", "\u0080", "\u00e9", "\u0142", "\u20ac", "\ufffd", "\ud83d\ude00", "\ud800", "\udc00", "\ufffd\ud800"]) for (const i of [0, n >> 1, n - 1]) {
      const t = "a".repeat(i) + c + "b".repeat(n - 1 - i); if (markOf(one, t).why !== t) off.push([n, c, i]); } return off; }],
    aDate: [{ gave: new Date(5) }, () => dateOf({ date: new Date(5) })],
    setRows: [{ gave: 7 }, () => ridMax(new Set([{ rid: "s7" }]), "s")],
    hole: [{ threw: "Error: engine sort.sortRecords: not carried: a list with a hole, or a key of its own on what has none" }, () => sortRecords([{ date: "2026-01-02" }, , { date: "2026-01-01" }])],
    cycle: [{ threw: "Error: engine oneoff.markOf: not carried: a cycle" }, () => markOf(knot, "w")],
    /* of a row of ridMax's only its rid crosses, so what else a row holds is no matter */
    sent: [{ gave: 7 }, () => ridMax([loop], "s")],
    refuseLate: [{ gave: [{ threw: "TypeError: forEach is not a function" }, days(1, 2)] }, () => [did(() => sortBook(late)), late.purchases]],
  };
  const parted = Object.entries(PROBES).flatMap(([k, [want, f]]) => { const got = tell(did(f)); return got === tell(want) ? [] : [`${k}: ${got}`]; });
  const three = [{ date: "2026-02-01" }, { date: "2026-01-01" }, { date: "2026-01-05" }], book = { purchases: three.slice(), sales: days(1) }, sales = book.sales;
  const own = did(() => { const r = sortRecords(three), { report } = sortBook(book); return [r[0] === three[1] && r[1] === three[2] && r[2] === three[0], book.purchases[0] === three[1] && book.sales === sales, report.map((x) => x.moved)]; });
  ok(parted.length === 0 && J(own) === J({ gave: [true, true, [3, 0]] }), "E7: what JSON cannot say crosses, what cannot cross is refused, and the sort hands back the caller's own rows: " + J({ parted, own }));
}
