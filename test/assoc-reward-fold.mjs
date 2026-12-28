/* test/assoc-reward-fold.mjs: THE ASSOCIATE REWARD, P3: THE FOLD RAISES THE UNIT AND HANDS IT OVER WITH ITS ORDER.
 * On the frozen book with an invented associate (AX1-ZED) and customer (CX1-ZED); each check red under its own mutation
 * (test/assoc-reward-fold.mutations.json):
 *   1  the paying move books exactly one row, of the reward's shape, at the crossing day's landed cost, by an amendment
 *   2  and by a new row drafted paid in full; handed over in the same entry, the unit goes with it
 *   3  a re-run books none, and a reward row he cancelled by hand is not raised again
 *   4  two units crossed by one big order book two
 *   5  the handover that takes the order to its full quantity delivers the unit with it, and the shelf rolls one more
 *   6  a reward raised after its order went out in full waits, and goes with their next salt handover; one whose own order is still to
 *      go out waits for that order, whatever else of theirs is handed over first
 *   7  the stated shelf and the rows' own deliveries move together
 *   8  an undone payment flags the row STALE and withdraws nothing
 *   9  a departed associate gets none
 *   10 a customer who becomes an associate by a ref on a sale opens that day at their %, so no unit is raised in a lump
 *   11 the pricing snapshot (every Floor, the grid, the Ceilings, every card, the delivery the cost stack reads) is byte for byte the same with a
 *      delivered reward row; only the leak's shrink rate, information beside the Floor, reads the unit that left the shelf
 *   12 and the fold tool itself (tools/fold.mjs apply) raises it, reading the scheme from the extract
 *   13 a reward row whose order no longer earns it (STALE, not yet removed) never takes another order's unit
 *   14 the openings are the ones the whole account names, by every way of being an associate, and the account is not worked for the rest of the roster */
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { frozenBook } from "./frozen.mjs";
import { readBook, pricingSnapshot } from "../tools/book.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export async function run({ ok }) {
  const ENG = await import("../engine/apply.mjs"), E = (await import("../engine/position.mjs")).default;
  const { nextRid } = await import("../tools/rid.mjs"), { sortBook } = await import("../tools/sort-ledger.mjs");
  const FOLD = await import(pathToFileURL(join(REPO, "tools", "fold.mjs")).href + "?assocreward");
  const reward = { stated: { salt: { margin: 500, associate: { margin: 470, r3Hurdle: 1.2, times: 10, since: "2026-10-20" } } } };
  const ctx = () => Object.create(FOLD.planCtx, { nextRid: { value: nextRid }, sortBook: { value: sortBook }, reward: { value: reward }, today: { value: "2031-01-09" } });
  const D = (n) => "2031-01-0" + n, T = (n, k) => D(n) + "T0" + k + ":00:00.000Z";
  const base = frozenBook();
  const rate = E.latestCogs(base.purchases.filter((p) => (p.product || "salt") === "salt"), D(2)).rate, step = +(rate * 10).toFixed(2);
  const cost = +(10 * rate).toFixed(2), unit = +(+rate).toFixed(2);
  const top = Math.max(...base.sales.map((s) => E.rewardRid(s.rid)));
  const mk = (extra) => {
    const b = frozenBook();
    b.roster.push("AX1-ZED", "AX1-ZED-R", "CX1-ZED", "CX2-ZED"); b.associates.push("AX1-ZED");
    b.REWARD_OPEN["AX1-ZED"] = { earned: 0, share: 0, upTo: "s" + top, on: "2026-10-20" };
    b.STATED_STOCK = 500;
    (extra || []).forEach((r) => b.sales.push(r));
    return b;
  };
  const order = (rid, more) => ({ rid, customer: "AX1-ZED", product: "salt", date: D(1), qty: 10, total: +(step + cost).toFixed(2), cost, cash: 0, deliveredQty: 0, ...more });
  const pay = (id, rid, cash, day) => ({ id, status: "approved", collection: "sales", amends: rid, amendKind: "Fulfilment", row: { cash: 0 },
    entry: { at: id, payload: { mode: "amend", kind: "Fulfilment", direction: "SELL", date: day, cash, kg: 0 } } });
  const hand = (id, rid, qty, day) => ({ id, status: "approved", collection: "sales", amends: rid, amendKind: "Correction", row: {},
    entry: { at: id, payload: { mode: "amend", kind: "Correction", direction: "SELL", date: day, fields: { deliveredQty: qty, deliveredOn: day, handover: "delivered" } } } });
  const sell = (id, row) => ({ id, status: "approved", collection: "sales", row: { product: "salt", ...row } });
  const go = (book, rows) => {
    const st = { ok: true, count: rows.length, approved: rows };
    const nt = { version: "v9999", rows: Object.fromEntries(rows.map((r) => [r.id, { note: "note " + r.id }])) };
    return ENG.applyBatch(book, st, nt, ctx());
  };
  const rewards = (b, code = "AX1-ZED") => b.sales.filter((s) => s.rewardOf && E.ownerCode(s.customer) === code);
  const phys = (b) => b.sales.filter((s) => (s.product || "salt") === "salt").reduce((a, s) => a + (+s.deliveredQty || 0), 0);

  /* 1 */
  const one = go(mk([order("s9001")]), [pay(T(2, 1), "s9001", +(step + cost).toFixed(2), D(2))]);
  const r1 = one.ok ? rewards(one.book) : [];
  const shape = r1[0] && JSON.stringify(Object.keys(r1[0]).sort()) === JSON.stringify(["auto", "cash", "cost", "customer", "date", "deliveredQty", "given", "goodwill",
    "note", "product", "qty", "rebate", "rebateKg", "rewardOf", "rid", "road", "settledRM", "total"].sort());   /* road: the fold road */
  ok(one.ok && r1.length === 1 && shape && r1[0].rewardOf === "s9001" && r1[0].qty === 1 && r1[0].total === unit && r1[0].cost === unit && r1[0].settledRM === unit
    && r1[0].cash === 0 && r1[0].rebate === true && r1[0].rebateKg === 1 && r1[0].goodwill === true && r1[0].deliveredQty === 0 && r1[0].auto === true && r1[0].date === D(2) && r1[0].road === "fold"
    && one.moves.some((m) => typeof m === "string" && /^reward unit: /.test(m)),
    "the paying move books one reward row of its shape at the day's landed cost: " + JSON.stringify(one.ok ? r1 : one.problems));
  /* 2 */
  const drafted = go(mk(), [sell(T(2, 1), { customer: "AX1-ZED", date: D(2), qty: 10, total: +(step + cost).toFixed(2), cost, cash: +(step + cost).toFixed(2), deliveredQty: 10 })]);
  const r2 = drafted.ok ? rewards(drafted.book) : [];
  ok(drafted.ok && r2.length === 1 && r2[0].deliveredQty === 1 && drafted.book.sales.some((s) => s.rid === r2[0].rewardOf && s.customer === "AX1-ZED" && s.qty === 10),
    "a new row drafted paid in full that crosses earns at once, and goes with that delivery: " + JSON.stringify(drafted.ok ? r2 : drafted.problems));
  /* 3: a small new order of theirs on the folded book raises nothing more; with the reward row cancelled by hand, still nothing */
  const again = go(JSON.parse(JSON.stringify(one.book)), [sell(T(3, 1), { customer: "AX1-ZED", date: D(3), qty: 1, total: 10, cost: unit, cash: 0, deliveredQty: 0 })]);
  const cancelled = JSON.parse(JSON.stringify(one.book));
  (rewards(cancelled)[0] || {}).cancelled = true;
  const again2 = go(cancelled, [sell(T(3, 1), { customer: "AX1-ZED", date: D(3), qty: 1, total: 10, cost: unit, cash: 0, deliveredQty: 0 })]);
  ok(again.ok && rewards(again.book).length === 1 && again2.ok && rewards(again2.book).length === 1,
    "a re-run books none, and a reward row cancelled by hand is not raised again: " + JSON.stringify([again.ok && rewards(again.book).length, again2.ok && rewards(again2.book).length]));
  /* 4 */
  const big = go(mk([order("s9001", { total: +(2 * step + cost).toFixed(2) })]), [pay(T(2, 1), "s9001", +(2 * step + cost).toFixed(2), D(2))]);
  ok(big.ok && rewards(big.book).length === 2 && rewards(big.book).every((s) => s.rewardOf === "s9001"), "two units crossed by one big order book two: " + (big.ok ? rewards(big.book).length : big.problems));
  /* 5 and 7: paid, then handed over in the same batch */
  const both0 = mk([order("s9001")]), shelf0 = both0.STATED_STOCK, phys0 = phys(both0);
  const both = go(both0, [pay(T(2, 1), "s9001", +(step + cost).toFixed(2), D(2)), hand(T(2, 2), "s9001", 10, D(2))]);
  const r5 = both.ok ? rewards(both.book) : [];
  ok(both.ok && r5.length === 1 && r5[0].deliveredQty === 1 && r5[0].deliveredOn === D(2) && r5[0].handover === "delivered" && both.book.STATED_STOCK === shelf0 - 11
    && ((both.book.NOTES.STATED_STOCK || [])[0] || "").includes("1 unit to AX1-ZED on " + D(2)),
    "the handover delivers the unit with its order and the shelf rolls one more: " + JSON.stringify(both.ok ? [r5, both.book.STATED_STOCK - shelf0] : both.problems));
  ok(both.ok && Math.abs((phys(both.book) - phys0) + (both.book.STATED_STOCK - shelf0)) < 1e-9,
    "the stated shelf and the rows' own deliveries move together: " + JSON.stringify(both.ok && [phys(both.book) - phys0, both.book.STATED_STOCK - shelf0]));
  /* 6: handed over at booking and paid later: the unit waits, and goes with the next salt handover */
  const out0 = mk([order("s9001", { deliveredQty: 10, deliveredOn: D(1), handover: "collected" })]), outShelf = out0.STATED_STOCK;
  const paidLate = go(out0, [pay(T(2, 1), "s9001", +(step + cost).toFixed(2), D(2))]);
  const waits = paidLate.ok && rewards(paidLate.book)[0];
  const next = paidLate.ok && go(paidLate.book, [sell(T(3, 1), { customer: "AX1-ZED", date: D(3), qty: 1, total: 100, cost: unit, cash: 0, deliveredQty: 1, handover: "collected" })]);
  const rode = next && next.ok && rewards(next.book)[0];
  ok(waits && waits.deliveredQty === 0 && paidLate.book.STATED_STOCK === outShelf && rode && rode.deliveredQty === 1 && rode.deliveredOn === D(3) && next.book.STATED_STOCK === outShelf - 2,
    "a reward after the goods went out waits, and goes with the next salt handover: " + JSON.stringify([waits && waits.deliveredQty, rode && rode.deliveredQty, next && next.ok && next.book.STATED_STOCK - outShelf]));
  const early = go(mk([order("s9001")]), [pay(T(2, 1), "s9001", +(step + cost).toFixed(2), D(2)),
    sell(T(2, 2), { customer: "AX1-ZED", date: D(2), qty: 1, total: 100, cost: unit, cash: 0, deliveredQty: 1, handover: "collected" })]);
  ok(early.ok && rewards(early.book).length === 1 && rewards(early.book)[0].deliveredQty === 0,
    "a unit whose own order is still to go out waits for it, though another order of theirs is handed over: " + JSON.stringify(early.ok ? rewards(early.book) : early.problems));
  /* 8: the payment undone (its step marked undone, its cash back off the row), then any move of theirs */
  const undone = JSON.parse(JSON.stringify(one.book)), x = undone.sales.find((s) => s.rid === "s9001");
  x.cash = 0; (x.amend || []).forEach((a) => { if (+a.cash > 0) a.undone = true; });
  const flagged = go(undone, [sell(T(3, 1), { customer: "AX1-ZED", date: D(3), qty: 1, total: 10, cost: unit, cash: 0, deliveredQty: 0 })]);
  ok(flagged.ok && rewards(flagged.book).length === 1 && !rewards(flagged.book)[0].cancelled
    && flagged.moves.some((m) => typeof m === "string" && m.startsWith("STALE reward on " + rewards(flagged.book)[0].rid) && /remove s\d+ from the Book by hand, never cancel/.test(m)),
    "an undone payment flags the reward STALE and withdraws nothing: " + JSON.stringify(flagged.ok ? flagged.moves.filter((m) => typeof m === "string") : flagged.problems));
  /* 13: s9001's payment undone, its reward row left standing; then s9101 is paid and crosses */
  const st13 = JSON.parse(JSON.stringify(one.book)), x13 = st13.sales.find((s) => s.rid === "s9001");
  x13.cash = 0; (x13.amend || []).forEach((a) => { if (+a.cash > 0) a.undone = true; });
  st13.sales.push(order("s9101"));
  const next13 = go(st13, [pay(T(3, 1), "s9101", +(step + cost).toFixed(2), D(3))]);
  ok(next13.ok && rewards(next13.book).some((s) => s.rewardOf === "s9101") && next13.moves.some((m) => typeof m === "string" && m.startsWith("STALE reward on")),
    "a STALE reward row never takes another order's unit: " + JSON.stringify(next13.ok ? rewards(next13.book).map((s) => s.rewardOf) : next13.problems));
  /* 9 */
  const gone0 = mk([order("s9001")]); gone0.PEOPLE.departed = (gone0.PEOPLE.departed || []).concat([{ id: "AX1-ZED" }]);
  const gone = go(gone0, [pay(T(2, 1), "s9001", +(step + cost).toFixed(2), D(2))]);
  ok(gone.ok && rewards(gone.book).length === 0, "a departed associate gets none: " + (gone.ok ? rewards(gone.book).length : gone.problems));
  /* 10: CX1-ZED has bought before; a sale to CX2-ZED carrying their ref makes them an associate */
  const flip0 = mk([{ rid: "s9001", customer: "CX1-ZED", product: "salt", date: D(1), qty: 10, total: +(step + cost).toFixed(2), cost, cash: +(step + cost).toFixed(2), deliveredQty: 10 }]);
  const flip = go(flip0, [sell(T(2, 1), { customer: "CX2-ZED", ref: "CX1-ZED", date: D(2), qty: 1, total: 100, cost: unit, cash: 100, deliveredQty: 1 })]);
  const o = flip.ok && flip.book.REWARD_OPEN["CX1-ZED"];
  const was = E.rewardOpening({ sales: flip.ok ? flip.book.sales : [], purchases: base.purchases, state: { ...(flip.ok ? flip.book : {}), REWARD: reward } }, "CX1-ZED", D(2));
  ok(flip.ok && o && o.on === D(2) && o.earned === was.earned && o.share === was.share && rewards(flip.book, "CX1-ZED").length === 0
    && flip.moves.some((m) => typeof m === "string" && m.startsWith("reward opening: CX1-ZED")),
    "a customer who becomes an associate by a ref opens that day at their %, and no unit is raised: " + JSON.stringify([o, flip.ok && rewards(flip.book, "CX1-ZED").length]));
  /* 14: with no opening on the book, a stranger's sale opens every associate at once: appointed, by an R2, by a ref (on a cancelled row or another product's too), by an introduction, the R0 reseller and one departed; the account itself says who */
  const WAYS = ["AW1-ZED", "AW2-ZED", "AW3-ZED", "AW4-ZED", "AW5-ZED", "AW6-ZED", "AW7-ZED", "AW8-ZED"];
  const many0 = mk(); many0.REWARD_OPEN = {}; many0.roster.push(...WAYS); many0.associates.push(WAYS[0], WAYS[5]);
  const past = (rid, more) => ({ rid, customer: "CX1-ZED", product: "salt", date: D(1), qty: 1, total: 100, cost: unit, cash: 100, deliveredQty: 1, ...more });
  many0.sales.push(past("s9001", { customer: WAYS[1], rev: "R2", downstream: "CX2-ZED" }), past("s9002", { ref: WAYS[2] }), past("s9003", { ref: WAYS[6], cancelled: true }), past("s9004", { ref: WAYS[7], product: "oil" }));
  many0.INTRODUCTIONS = [...(many0.INTRODUCTIONS || []), { by: WAYS[3], customer: "CX2-ZED", on: D(1) }];
  many0.R0_NETWORK = { ...(many0.R0_NETWORK || {}), reseller: WAYS[4] };
  many0.PEOPLE = { ...(many0.PEOPLE || {}), departed: [...((many0.PEOPLE || {}).departed || []), { id: WAYS[5] }] };
  const stranger = () => sell(T(2, 1), { customer: "CX1-ZED", date: D(2), qty: 1, total: 100, cost: unit, cash: 100, deliveredQty: 1 });
  const says = (b) => [...new Set(b.roster.filter((x) => typeof x === "string" && !E.isBucket(x)))]
    .filter((x) => E.rewardAccount({ sales: b.sales, purchases: b.purchases, state: { ...b, REWARD: reward } }, x, "salt", { old: true }).associate).sort();
  const all14 = go(many0, [stranger()]), again14 = go(mk(), [stranger()]);
  const open14 = all14.ok ? Object.keys(all14.book.REWARD_OPEN).sort() : [];
  ok(all14.ok && WAYS.every((x) => open14.includes(x)) && !open14.includes("CX1-ZED") && open14.join() === says(all14.book).join(),
    "every associate opens and nobody else, as the whole account would say, whichever way they became one: " + JSON.stringify([open14.length, all14.ok ? says(all14.book).filter((x) => !open14.includes(x)) : all14.problems]));
  /* what the engine asks of itself never passes its face, so this is read where it is written: what stands before an opening asks the one word of each code */
  const law = readFileSync(new URL("../engine-rs/src/port/apply.rs", import.meta.url), "utf8"), from14 = law.indexOf("for code in spread![..sets::set_of(book.get(k::roster)"), before14 = law.slice(from14, law.indexOf("position::rewardOpening(eb, code, day)", from14));
  ok(again14.ok && from14 > 0 && before14.length < 1500 && before14.match(/position::\w+/g).join() === "position::isBucket,position::rewardIsAssociate",
    "and an entry does not work the whole account of each code on the roster to find them: " + JSON.stringify([before14.length, before14.match(/position::\w+/g)]));
  const none = mk(); none.REWARD_OPEN = {}; none.PRODUCTS = { ...(none.PRODUCTS || {}), salt: { ...((none.PRODUCTS || {}).salt || {}), reward: false } };
  const off = go(none, [stranger()]);
  ok(off.ok && Object.keys(off.book.REWARD_OPEN).length === 0, "a book whose salt has no reward opens nobody: " + JSON.stringify(off.ok ? Object.keys(off.book.REWARD_OPEN) : off.problems));
  /* 12 */
  /* the fold reads its scheme from the extract beside the book it folds (--ledger); the suite's book is the frozen fixture, so an
     extract carrying the desk's own scheme is written to a temp file for it */
  const dir = mkdtempSync(join(tmpdir(), "assoc-reward-")), extract = join(dir, "ledger.json");
  writeFileSync(extract, JSON.stringify({ ledger: { REWARD: { stated: reward.stated } } }));
  const argv = process.argv.slice();
  process.argv.push("--ledger", extract);
  const FOLD2 = await import(pathToFileURL(join(REPO, "tools", "fold.mjs")).href + "?assocreward-ledger");
  process.argv.splice(0, process.argv.length, ...argv);
  const viaFold = mk([order("s9001")]);
  const fr = FOLD2.apply(viaFold, { ok: true, count: 1, approved: [pay(T(2, 1), "s9001", +(step + cost).toFixed(2), D(2))] },
    { version: "v9999", date: "02 Jan 2031", title: "A TEST", notes: ["<b>TEST.</b>"], rows: { [T(2, 1)]: { note: "pay" } }, stockNote: "" }, readFileSync(process.env.SALT_MASTER, "utf8"));
  ok(fr.ok && rewards(viaFold).length === 1, "the fold tool raises the unit through its own apply: " + JSON.stringify(fr.ok ? rewards(viaFold).length : fr.problems));
  /* 11: the desk's own pricing snapshot, before and after a delivered reward row is on the book */
  const desk = await readBook();
  try {
    const strip = (p) => { const c = JSON.parse(JSON.stringify(p)); delete c.at;
      for (const b of Object.values(c.byProduct || {})) if (b && b.inputs && b.inputs.cost) delete b.inputs.cost.shrinkRate;
      return JSON.stringify(c); };
    /* salt's Floor carries a live non-revenue share that this fixture's own rows would move; this section is about something else, so the share is set aside in its window (test/floor-nrs.mjs holds it) */
    desk.w.eval("RULES.nrsFloor={};recompute();");
    const before = strip(pricingSnapshot(desk.w)), code = desk.w.eval("(networkStats()[0]||{}).id");
    const row = { customer: code, product: "salt", qty: 1, total: unit, cost: unit, cash: 0, settledRM: unit, rebate: true, rebateKg: 1, goodwill: true,
      deliveredQty: 1, deliveredOn: D(2), handover: "delivered", date: D(2), rewardOf: "s1", auto: true, given: 0, rid: "s99999", note: "test" };
    desk.w.eval("sales.push(" + JSON.stringify(row) + ");BASE_SALES.push(" + JSON.stringify(row) + ");PROD='salt';recompute();");
    const after = strip(pricingSnapshot(desk.w));
    ok(before.length > 1000 && before === after, "the pricing snapshot is byte for byte the same with a delivered reward row on the book: " + before.length + " / " + after.length + (before === after ? "" : " at " + [...before].findIndex((ch, i) => ch !== after[i]) + ": " + before.slice([...before].findIndex((ch, i) => ch !== after[i]) - 400, [...before].findIndex((ch, i) => ch !== after[i]) + 40)));
  } finally { desk.dom.window.close(); }
}
