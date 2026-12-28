/* test/engine-twin.mjs (docs/plan-engine-rust.html): THE WHOLE ENGINE, ASKED BY THE ROAD EVERY CALL TAKES TO IT (engine/twins.mjs). What it answers is held to
 * what is written here, to the language's own word, or to another road: an engine just opened and handed copies, the build the Desk's page carries, a book
 * written in place beside one answered whole. The loader's own cases are in test/engine-wasm.mjs, and the calls nobody wrote by hand are
 * tools/engine-fuzz.mjs's.
 *   T1  every export the engine lists stands in its module's face, by its kind, under the name it answers to, and nothing stands there beside but what the
 *       face's file adds; what is no function is there to the letter, and no caller's to change; and a module loaded twice has the one engine and the one clock
 *   T2  a whole book is priced alike, byte for byte, by the engine that stands, by one just opened and by the page's build, a small one alike again and
 *       again, all on one instance, which grows by nothing; what one call made is not taken for what another did
 *   T3  booking days at random: a batch answered whole and the same one written into the caller's own book are one outcome, and one entry after another on a
 *       book held for all of them leaves what one at a time does; none of what they ask is refused as what the engine does not carry; and what compares two
 *       engines so tells of one that is wrong, and of one that refuses what the other answers
 *   T4  a call inside a call: the engine's own isPinned asked by a rename, and a mint that asks the engine, spoil nothing of the call around them,
 *       nor does the call around them spoil what they were handed
 *   T5  what the language does at its edges the engine does too, its refusals in the same words but where those quote a source, and nothing written
 *       where an object will not be; what the engine does not hold it refuses, by the export's name and by the kind, and leaves as it was; its days are
 *       the zone's and its clock the one that was set
 *   T6  a function of the caller's is asked once, whatever becomes of the call, and is the caller's own again after it; what it throws, or a getter, reaches
 *       the caller as itself
 *   T7  a loop with no end and a memory with no room stop the instance, not the caller: the call is refused by its name, and so is one that was running around
 *       it; another instance answers the next, and one that has met either, or has grown too large, is asked nothing more
 *   T8  the fields a row of the book is read by are told apart by the numbers of their words
 *   T9  inside Cloudflare's own runtime, which is not Node, every recorded call is answered as it is in Node; a power and a logarithm are the runtime's to say
 *   T10 the road as a page asks for it: when its book is looked over and what is trusted between, which answers are kept, what goes with a render, and
 *       what of it outlasts the instance it was made in
 *   T11 what has changed in a thing since it was last handed over is seen, whatever changed in it
 *   T12 a question put of every order there is hands over the few rows it reads of the index and of the book, answers as the whole of them would,
 *       and a pass over them all, with a wait between two questions, sends each row and each order once
 * Every one is red under its own mutation (test/engine-twin.mutations.json), the crate's rebuilt in its lane. Invented codes only. */
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { MODULES, REPO, apart, did, engineIn, fnOf, functions, pageBuild, tell } from "../tools/engine-sides.mjs";

const J = JSON.stringify, ID = (n) => `2026-12-20T0${n}:00:00.000Z`, WHO = "ZZ1-AAA", NEW = "ZZ1-NEW";
/* what the engine says by a name in capitals, to the letter. The codes the Desk's own logic quotes are not written here: test/roster-road.mjs holds them to the master */
const FIELDS = { NUM_POS: ["qty"], NUM_NN: ["total", "cash", "deliveredQty", "receivedQty", "cost", "settledRM", "settledKg", "rebateKg", "delivery", "freight", "coverUnits", "coverRM"],
  DATE: ["date", "agreedOn", "paidOn", "deliveredOn", "receivedOn", "cancelledOn", "expectedOn"], BOOL: ["unpriced", "cancelled", "pending", "inTransit", "defaulted", "rebate", "goodwill"],
  CODE: ["party", "assoc", "downstream"], TEXT: ["orderCode", "settle", "note", "handover", "trip"] };
const alike2 = (rid) => `two live sales of one day and figure, which no order can tell apart (with ${rid})`;
const DATA = {
  sort: { ARRAYS: ["purchases", "sales"] },
  oneoff: { ONE_OFF_BAD: "the reason is one line of 3 to 120 characters, with no < or >", ONE_OFF_CLEARED: "No longer outside its price, so the one-off mark comes off this row." },
  pricing: { LIFT_MIN: -0.3, LIFT_MAX: 0.3 },
  position: { R3_DAYS: 7, LOAN_SALES: { times: 3, since: "2026-12-21" }, CONTACT_KINDS: ["partyNote", "lotMark"], CONTACT_WORDS: 300, MARKET_KINDS: ["marketOff", "marketOn", "anchor"], SALE_FULL_DAYS: 4, LIGHT_DAYS: { fast: 7, low: 3 },
    ROADS: { site: "Site order", admin: "Salt Admin entry", desk: "Desk entry", hand: "Hand fold", fold: "Fold-raised unit" }, HANDOVER: ["delivered", "collected"], ADDID_APPOINTS: { reseller: "R2", referral: "R3" }, BUCKET_SFX: "-R", TRIP_RE: /^t[0-9]{6,16}$/,
    UNDO_FIELDS: ["cash", "paidOn", "deliveredQty", "deliveredOn", "handover", "qty", "total", "delivery", "cost", "unpriced"], CORRECTABLE: ["product", "stream", ...Object.values(FIELDS).flat()], CORRECT_REQUIRED: ["product", "party", "qty", "total"],
    ...Object.fromEntries(Object.entries(FIELDS).map(([k, v]) => ["CORRECT_" + k, v])) },
  "book-inputs": { DEFAULT_PROD: "salt" },
  stages: { AGREED_ON_SITE: ["acknowledged", "ready"], ON_SINCE: "2026-10-21", ON_DAYS: 30, OWED_MOVED: "what they owe moved since this cash was taken: nothing was recorded",
    ORDER_NOT_NEEDED: ["a purchase", "a sale with no customer", "a reward or loyalty unit the fold raised", "cancelled", "written off", "no size or goods to carry"],
    ORDERLESS_KNOWN: { s053: alike2("s208"), s208: alike2("s053"), s234: "a line of a trip whose other line an order already names" } },
  apply: { ACCOUNT_KINDS: ["customer", "reseller", "referral", "supplier"], STATEMENT_KINDS: ["customer", "reseller", "referral"] },
};

export async function run({ ok }) {
  const W = await import("../engine/wasm.mjs"), { held } = await import("../engine/twins.mjs"), { binary } = await import("#salt-engine-binary"), NAMES = (await import("../engine/names.mjs")).default;
  const M = await engineIn(REPO), P = M.position.default, ask = (name) => fnOf(M, name), { applyAmend, applyBatch, applyEntry, applyInto, applyRename, movesOf, planBatch } = M.apply, { sortBook } = M.sort, { nextRid } = M.rid;
  const strict = globalThis.SALT_ENGINE_STRICT; globalThis.SALT_ENGINE_STRICT = "1";
  /* what a run of calls said, or what it threw, as a word of its own: a check then fails by it and the ones after it are still made */
  const said = (f) => { try { return f(); } catch (e) { return "threw " + (e && e.name) + ": " + String(e && e.message).slice(0, 400); } };
  /* an engine that nothing has been asked of, by its modules' own exports: what is handed over is what is given here, with nothing taken out */
  const opened = () => { const road = held(binary, W.now); return Object.fromEntries(MODULES.map((m) => [m, road.face(m)])); };
  /* a process of its own, whose engine no other section has asked: what it says behind SAID */
  const alone = (code, env = {}) => { const r = spawnSync(process.execPath, ["--input-type=module", "-e", code], { cwd: REPO, env: { ...process.env, ...env }, encoding: "utf8", timeout: 60000 }); try { return JSON.parse(r.stdout.split("\n").find((l) => l.startsWith("SAID ")).slice(5)); } catch { return { failed: (r.stderr || r.stdout || "").slice(-300) }; } };
  try {
    /* ---- T1 ---- */
    const listed = W.exported(), ADDS = { position: { ...NAMES, now: W.now, setNow: W.setNow }, rid: { nextRid, nextRidReserving: M.rid.nextRidReserving } }, off1 = [];
    const shut = (v) => v === null || typeof v !== "object" || (Object.isFrozen(v) && Object.values(v).every(shut));
    for (const m of MODULES) {
      const its = { ...M[m].default, ...M[m] }, adds = ADDS[m] || {}, due = listed.filter((n) => n.startsWith(m + ".")).map((n) => n.slice(m.length + 1));
      off1.push(...due.filter((k) => (/^[A-Z][A-Z0-9_]*$/.test(k) ? its[k] === undefined || typeof its[k] === "function" || !shut(its[k]) : typeof its[k] !== "function")).concat(Object.keys(its).filter((k) => k !== "default" && !due.includes(k) && !(k in adds && its[k] === adds[k]))).map((k) => m + "." + k));
    }
    const fns1 = await functions();
    ok(off1.length === 0 && fns1.length > 400 && listed.every((n) => MODULES.includes(n.split(".")[0])), `T1 every export the engine lists, ${fns1.length} functions and ${listed.length - fns1.length} more, stands in its module's face by its kind, and a face holds no other but those its file adds: ` + J(off1.slice(0, 9)));
    /* what a face hands out under a name may still be another's: asked of a thing that cannot cross, each says which it is */
    const knot = {}; knot.self = knot;
    const other1 = fns1.map((n) => [n, did(() => ask(n)(...Array(9).fill(knot)))]).filter(([n, r]) => r.threw !== `Error: engine ${n}: not carried: a cycle`);
    ok(J(other1.map(([n]) => n)) === '["held.klToday"]', "T1 each of those functions answers to the name it stands under, but the one that is handed nothing: " + J(other1.slice(0, 3)));
    const letter = (v) => (v instanceof RegExp ? String(v) : tell(v)), data1 = Object.entries(DATA).flatMap(([m, all]) => Object.entries(all).map(([k, v]) => [m + "." + k, letter(v)])), apart1 = data1.filter(([n, v]) => letter(ask(n)) !== v).map(([n, v]) => [n, letter(ask(n)), v]);
    ok(apart1.length === 0 && J([...data1.map(([n]) => n), "pinned.PINNED_CODES"].sort()) === J(listed.filter((n) => !fns1.includes(n)).sort()) && data1.length > 30, `T1 what is no function, ${data1.length} beside the pinned codes, is what is written here to the letter: ` + J(apart1.slice(0, 3)));
    /* a test may load a module a second time under a query, and sections share a process */
    const again1 = (await import("../engine/position.mjs?again")).default, day1 = Date.UTC(2031, 0, 1), was1 = P.setNow(day1); let twice1;
    try { twice1 = said(() => J([again1 !== P, again1.now() === day1, M.stages.klDate(), M.held.klToday()])); } finally { P.setNow(was1); }
    ok(twice1 === '[true,true,"2031-01-01","2031-01-01"]', "T1 a module loaded a second time has the engine and the clock of the first: " + twice1);

    /* ---- T2 ---- */
    const { FROZEN_BOOK, frozenBook } = await import("./frozen.mjs"), { inputsFromBook, klToday, pricingFromBook } = M["book-inputs"], RULES = M.rules.default, page2 = await pageBuild();
    const frozen = readFileSync(FROZEN_BOOK, "utf8"), DAY2 = "2026-10-16T04:00:00Z", price = (text, day) => said(() => J(pricingFromBook(JSON.parse(text), new Date(day))));
    /* the page's build has no book to open: it is handed the inputs, and what it says of each product is put together here */
    const roads2 = (text, day) => [said(() => J(opened()["book-inputs"].pricingFromBook(JSON.parse(text), new Date(day)))),
      said(() => { const by = page2.snapshot.default.pricing(inputsFromBook(JSON.parse(text)), RULES, klToday(new Date(day)), null); return J({ sizes: by.salt.sizes, byProduct: by }); })];
    const due2 = roads2(frozen, DAY2), big = [1, 2, 3].map(() => [price(frozen, DAY2), W.engine()]);
    ok(big.every(([text, e]) => text === due2[0] && e === big[0][1]) && due2[1] === due2[0] && due2[0].length > 10000, `T2 the whole pricing of the frozen book is the same ${due2[0].length} characters three times over, from an engine just opened and from the page's build: ` + J([...big.map(([t]) => t === due2[0]), due2[1] === due2[0], due2[0].slice(0, 160)]));
    /* asked of a process of its own, since an instance never gives room back to the machine and an earlier section may have asked more of this one */
    const small = J({ PRODUCTS: { salt: { id: "salt", name: "Salt", unit: "unit" } }, PROD_ORDER: ["salt"], roster: [WHO], associates: [], partners: [], STATED_STOCK: 5, NOTES: {},
      purchases: [{ supplier: "SQ1-SSS", date: "2026-12-01", qty: 10, total: 700, cash: 700, receivedQty: 10, status: "paid" }], sales: [{ customer: WHO, date: "2026-12-10", qty: 1, total: 100, cost: 70, cash: 100, deliveredQty: 1 }] }), SMALL2 = "2026-12-20T04:00:00Z";
    const room2 = alone('const W = await import("./engine/wasm.mjs"), { pricingFromBook } = await import("./engine/book-inputs.mjs"), text = (await import("node:fs")).readFileSync(' + J(FROZEN_BOOK) + ', "utf8"), e = W.engine();'
      + ' const one = (book, day) => { pricingFromBook(JSON.parse(book), new Date(day)); return [W.engine() === e, e.salt_held()]; }, small = Array.from({ length: 20 }, () => one(' + J(small) + ', ' + J(SMALL2) + ')), whole = Array.from({ length: 8 }, () => one(text, ' + J(DAY2) + '));'
      + ' console.log("SAID " + JSON.stringify({ one: small.concat(whole).every((x) => x[0]), small: [small[0][1], small[19][1]], whole: whole.map((x) => x[1]) }));');
    ok(room2.one && room2.whole.length === 8 && room2.whole.every((n) => n === room2.whole[0]) && room2.whole[0] < 24 * 2 ** 20, "T2 what a call used is given back: the instance holds no more after the eighth whole pricing than after the first: " + J(room2));
    ok(room2.one && room2.small[0] === room2.small[1] && room2.small[1] < room2.whole[0], "T2 and no more after the twentieth pricing of a small book than after the first: " + J(room2));
    const few2 = roads2(small, SMALL2), again2 = [1, 2, 3, 4, 5].map(() => price(small, SMALL2) === few2[0]);
    ok(again2.every(Boolean) && few2[1] === few2[0] && /"byProduct"/.test(few2[0]) && W.engine() === big[0][1], "T2 a small book priced five times over on that one instance is what an engine just opened and the page's build make of it: " + J([again2, few2[1] === few2[0], few2[0].slice(0, 120)]));
    /* a table of the engine's own that is read often gets an index of its keys: it must outlive the call that made it */
    const band = () => [{ PRODUCTS: { salt: { id: "salt", name: "Salt", unit: "unit", reward: true }, oil: { id: "oil", name: "Oil", unit: "unit" } }, PROD_ORDER: ["salt", "oil"], roster: [WHO], associates: [], purchases: [], sales: [], NOTES: {} },
      { approved: [{ id: ID(1), status: "approved", collection: "roster", row: { code: "ZZ9-QQQ", kind: "customer", tiers: { oil: 0.1 }, unit: "band" }, entry: { at: ID(1), payload: { mode: "addid", code: "ZZ9-QQQ", kind: "customer" } } }] }, null, { today: "2026-12-20", driftBooks: ["salt", "oil"] }];
    const one2 = said(() => J(opened().apply.planBatch(...band()).answer)), more2 = said(() => { let bad = 0; for (let i = 0; i < 300; i++) { M.pricing.default.markOk(0.1, { band: { ceiling: { x: 2 } }, drift: { min: -0.3, max: 0.3 } }); if (J(planBatch(...band())) !== one2) bad++; } return bad; });
    ok(more2 === 0 && /REGISTER ZZ9-QQQ as customer at oil 0\.1.*30% lift on salt/.test(one2), "T2 one question asked three hundred times of one instance is answered each time as an engine just opened answers it: " + J([more2, one2.slice(0, 200)]));
    /* a key of the call's own making is known there by a number the next call's own takes */
    const key2 = (total) => Object.keys(M.held.withPending({ sales: [], state: { OPEN: { byKey: {}, position: {} } } }, { rid: "s901", customer: WHO, date: "2026-11-05", qty: 1, total, cash: 0 }).state.OPEN.byKey).join(), keys2 = said(() => [120, 121, 122].map(key2).join());
    ok(keys2 === [120, 121, 122].map((n) => WHO + "|2026-11-05|" + n).join(), "T2 a key that one call made is not taken for the next one's: " + keys2);
    /* and two texts of the caller's, too long to go as numbers: each is a key in a call of its own, then both in one, and neither keeps the number a call gave it */
    const long2 = ["a", "b"].map((c) => WHO + c.repeat(30)), trip2 = (...who) => P.tripFault(who.map((customer, i) => ({ trip: "t261201", customer, date: "2026-12-01", product: i ? "oil" : "salt" }))), who2 = said(() => J([trip2(long2[0]), trip2(long2[1]), trip2(...long2)]));
    ok(who2 === J([null, null, "trip t261201 names more than one customer, and a trip is one customer's"]), "T2 nor is a long text of the caller's that one call had for a key: " + who2);

    /* ---- T3 ---- */
    const { HERE, days, stretches } = await import("../tools/engine-days.mjs"), shied3 = [];
    /* this engine again as the other side, and heard: what both sides refuse as what cannot cross would be no difference between them */
    const heard3 = (f) => (...a) => { try { const r = f(...a); if (r && r.ok === false && /not carried: /.test(J(r))) shied3.push(J(r).slice(0, 300)); return r; } catch (e) { if (/not carried: /.test(e.message)) shied3.push(e.message); throw e; } };
    const by3 = (over = {}) => ({ ...HERE, bookEntry: heard3(HERE.bookEntry), apply: Object.fromEntries(Object.entries({ ...HERE.apply, ...over }).map(([k, f]) => [k, typeof f === "function" ? heard3(f) : f])) });
    /* a day of entries, less what its plan refuses, booked twice: on a copy of the engine's own, which it answers whole, and written into a book of the caller's as the fold and the Book have it */
    const two3 = { whole: 0, entries: 0, apart: [] }, both3 = (book, staged, notes, ctx) => {
      const p = did(() => planBatch(structuredClone(book), structuredClone(staged), notes, ctx)).gave;
      if (p) {
        const no = new Set(p.refused.map((x) => x.id)), day = { ...staged, approved: staged.approved.filter((it) => !no.has(it.id)) }, answered = did(() => applyBatch(book, day, notes, ctx));
        /* a new row with no note is a batch's alone to refuse: who writes into a book has asked for the note before */
        if (!(answered.gave && answered.gave.ok === false && answered.gave.problems.every((w) => /a new row needs a note$/.test(w)))) {
          const [b, d] = structuredClone([book, day]), [x, y] = [answered, did(() => ({ ok: true, ...applyInto(b, planBatch(b, d, notes, ctx), d, notes, ctx) }))].map((r) => tell(r));
          two3.whole++; two3.entries += day.approved.length;
          if (x !== y) two3.apart.push(apart(x, y, ["answered", "written"]));
        }
      }
      return applyBatch(book, staged, notes, ctx);
    };
    const d3 = [{}, { odd: true }].map((how) => days({ other: by3({ applyBatch: both3 }), seed: 1215, count: 24, ...how }));
    ok(two3.whole > 40 && two3.entries > 100 && two3.apart.length === 0, `T3 ${two3.whole} booking days, plain and with odd rows, ${two3.entries} entries: what a batch answers and what it writes into the caller's own book are one outcome: ` + J([two3.apart.length, two3.apart.slice(0, 1).map((t) => t.slice(0, 500))]));
    /* the comparing itself, which is what a change of the engine is proved by: of a side that is a hundredth out it tells, by the day and the road, and of one that is not, nothing */
    const odd3 = days({ other: by3({ applyAmend: (row, ...rest) => { const r = applyAmend(row, ...rest); if (row.cash) row.cash += 0.01; return r; } }), seed: 1215, count: 3 });
    ok(d3.every((d) => d.days === 24 && d.differ === 0 && d.left === 0 && d.booked > 40 && d.refused > 10) && odd3.differ === 3 && odd3.told.length === 3 && odd3.told.every((t) => /road direct, at character \d+/.test(t)),
      "T3 two engines that book alike differ on no day, and one whose amendment is a hundredth out differs on each, on the road that books it: " + J([d3.map((d) => [d.entries, d.booked, d.refused, d.differ, d.left, d.told.slice(0, 1).map((t) => t.slice(0, 300))]), odd3.differ, odd3.told.slice(0, 1).map((t) => t.slice(0, 160))]));
    /* and a side that refuses what the other answers. Two compiled engines refuse alike, so it is a difference; from one that still answers by its JavaScript, what this one alone
       refuses is none, and is told by its words, where what that one refuses is. Each engine is asked the days, the entries held, and one function by itself */
    const { NotCarried } = await import("../engine/twins.mjs"), { fuzz } = await import("../tools/engine-fuzz.mjs"), { REPO: here3, engineIn } = await import("../tools/engine-sides.mjs"), mine3 = await engineIn(here3);
    const no3 = (n) => () => { throw new NotCarried(`engine ${n}: not carried: a cycle`); }, whole3 = { ...HERE }, shy3 = { ...whole3, apply: { ...HERE.apply, applyBatch: no3("apply.applyBatch") } }, booked3 = { ...whole3, bookEntry: no3("apply.applyInto") }, PE3 = mine3.position.default, paid3 = (over) => ({ ...mine3, position: { default: { ...PE3, ...over } } });
    const as3 = (side, f) => { Object.assign(HERE, side); try { return f(); } finally { Object.assign(HERE, whole3); } }, told3 = (d) => [d.differ, d.left, d.why], some3 = { seed: 1215, count: 3 };
    const refused3 = [false, true].map((js) => [days({ ...some3, other: shy3, js }), as3(shy3, () => days({ ...some3, other: whole3, js })), stretches({ ...some3, len: 4, other: booked3, js }), as3(booked3, () => stretches({ ...some3, len: 4, other: whole3, js }))].map(told3));
    const apart3 = [3, 0, {}], left3 = (n) => [0, 3, { [`engine ${n}: not carried: a cycle`]: 3 }];
    ok(J(refused3) === J([Array(4).fill(apart3), [apart3, left3("apply.applyBatch"), apart3, left3("apply.applyInto")]]), "T3 what one of two compiled engines alone refuses is a difference, and what this one refuses beside an engine that answers by its JavaScript is counted by its words: " + J(refused3));
    /* a call as it was recorded is one both have to answer; a damaged one the JavaScript may answer alone */
    const calls3 = [], call3 = async (other, js) => { const f = await fuzz({ other, rounds: 3, seed: 1215, only: /^position\.txPaid$/, most: 1e6, js }); calls3.push([f.calls, f.faults.length, f.left]); }, no = no3("position.txPaid"), whole = paid3(), { txPaid } = PE3;
    await call3(paid3({ txPaid: no }), true);
    try { PE3.txPaid = no; await call3(whole, false); await call3(whole, true); } finally { PE3.txPaid = txPaid; }
    const [[n3, all3, l3], [, his3, m3], [, some, k3]] = calls3;
    ok(n3 > 10 && all3 === n3 && his3 === n3 && J([l3, m3]) === "[{},{}]" && some > 0 && some < n3 && J(k3) === J({ "engine position.txPaid: not carried: a cycle": n3 - some }), "T3 and so for a function asked by itself: " + J(calls3));
    /* a comparison that would say nothing says so: the other engine is this one's own binary */
    const { idle } = await import("../tools/engine-sides.mjs"), idle3 = [await idle(), await idle(here3)], stale3 = process.env.SALT_CRATE_LANE === "1" ? idle3[0].length : 0;
    ok(idle3[0].length === stale3 && J(idle3[1].slice(stale3)) === J(["the other engine is this one's binary, byte for byte"]), "T3 an engine set beside itself is no proof, and is refused as one: " + J(idle3));
    const h3 = [{}, { guard: true }, { odd: true }].map((how, i) => stretches({ other: by3(), seed: 1215 + i, count: 4, len: 40, ...how }));
    ok(h3.every((d) => d.stretches === 4 && d.differ === 0 && d.left === 0 && d.booked > 80 && d.onNew > 1), "T3 four hundred entries, forty to a book that is held for all of them, some on a row that an earlier one made, leave what one at a time leaves, the suite's look at it taken and not: " + J(h3.map((d) => [d.entries, d.booked, d.onNew, d.differ, d.left, d.told.slice(0, 1).map((t) => t.slice(0, 300))])));
    ok(shied3.length === 0, "T3 and nothing that all those days and entries ask of the engine is refused as what it does not carry: " + J([shied3.length, ...shied3.slice(0, 3)]));

    /* ---- T4 ---- */
    const world = (over = {}) => ({ PRODUCTS: { salt: { id: "salt", name: "Salt", unit: "unit" } }, PROD_ORDER: ["salt"], roster: [WHO, "ZZ2-BBB"], associates: [], partners: [], purchases: [], loans: [], COUNTS: [], STATED_STOCK: 20, sales: [], NOTES: {}, ...over });
    const sale = (n, over = {}) => ({ id: ID(n), status: "approved", collection: "sales", row: { date: "2026-12-20", customer: WHO, product: "salt", qty: n, total: 100 * n, cost: 60 * n, cash: 0, deliveredQty: n, deliveredOn: "2026-12-20", ...over }, entry: { at: ID(n), payload: { mode: "new" } } });
    const rename = { id: ID(3), status: "approved", collection: "rename", row: { from: "ZZ2-BBB", to: "ZZ2-CCC" }, entry: { at: ID(3), payload: { mode: "rename", from: "ZZ2-BBB", to: "ZZ2-CCC" } } };
    const notes = { version: "v9999", rows: Object.fromEntries([1, 2, 3].map((n) => [ID(n), { what: "w", note: "n" }])) };
    const batch = (approved, ctx) => said(() => { const r = applyBatch(world(), { approved: structuredClone(approved) }, notes, { today: "2026-12-20", driftBooks: ["salt"], reward: null, pricing: null, nextRid, sortBook, pinnedInMaster: () => false, ...ctx }); return J({ ok: r.ok, moves: r.moves, stock: r.book.STATED_STOCK, rids: r.book.sales.map((s) => s.rid), roster: r.book.roster }); });
    const after4 = (out, rids, roster) => J({ ok: true, moves: [{ product: "salt", from: 20, out, inn: 0, to: 20 - out }], stock: 20 - out, rids, roster });
    const t4 = batch([sale(1), rename], { pinnedInMaster: M.pinned.isPinned });
    ok(t4 === after4(1, ["s001"], [WHO, "ZZ2-CCC"]), "T4 a rename that asks the engine's own isPinned forgets nothing of the sale before it: " + t4);
    /* the Book's mint: one no entry holds yet, asked of the engine */
    const minter = () => { const held = new Set(); return { nextRid: (rows, prefix) => { const next = nextRid(rows, prefix); return (k) => { let r = next(k); while (held.has(r)) r = next(++k); held.add(r); return r; }; } }; };
    const t4b = batch([sale(1), sale(2)], minter());
    ok(t4b === after4(3, ["s001", "s002"], [WHO, "ZZ2-BBB"]), "T4 a mint that asks the engine in the middle of a batch spoils nothing of it: " + t4b);
    /* and as the Book books: into the caller's own book, where what the batch had changed before the mint asked must be written as well */
    const ctx4 = (over) => ({ today: "2026-12-20", driftBooks: ["salt"], reward: null, pricing: null, ...over });
    const t4c = said(() => { const b = world(), staged = { approved: [sale(1), sale(2)] }, how = ctx4({ ...minter(), sortBook, pinnedInMaster: () => false }), r = applyInto(b, planBatch(b, staged, notes, how), staged, notes, how); return J([r.book === b, b.sales.map((s) => s.rid), b.STATED_STOCK, b.QUEUE_COMMITTED]); });
    ok(t4c === J([true, ["s001", "s002"], 17, ID(2)]), "T4 what a batch had changed in the caller's own book before its mint asked the engine is written there too: " + t4c);
    /* what a mint hands over stands beside the call it is asked by, and is asked about again after it */
    const t4d = said(() => { const mine = { cash: 5, settledRM: 2, note: "a note of more than twenty-four letters" }, b = world(), staged = { approved: [sale(1)] }, p = planBatch(b, staged, notes, ctx4()), heard = [], paid = () => heard.push(P.txPaid(mine));
      applyEntry(b, p.items[0], ctx4({ staged, notes, moves: movesOf(p, p.items[0]), nextRid: (rows, prefix) => { paid(); return (n) => prefix + (900 + n); } }));
      for (let i = 2; i < 5; i++) { planBatch(world(), { approved: [sale(i)] }, notes, ctx4()); paid(); } return J([heard, b.sales.map((s) => s.rid)]); });
    ok(t4d === J([[7, 7, 7, 7], ["s901"]]), "T4 what a mint handed the engine while a call was running is still what it was after that call: " + t4d);
    /* and where the call writes nothing after it asked: made twice, it would lay the second row where the first stands */
    const t4e = said(() => { const rows = [{ cash: 5, settledRM: 2 }, { cash: 50, settledRM: 20 }], heard = [], paid = (r) => { heard.push(P.txPaid(r)); return null; }, o = { id: "o1", status: "done", customer: WHO, date: "2026-12-01", qty: 1, total: 100, rid: "s1" };
      let one; const how = { room: () => paid(one) }, stale = rows.map((r) => { one = r; return M.stages.holdStale(o, how).stale; }); rows.forEach(paid); return J([heard, stale]); });
    ok(t4e === J([[7, 70, 7, 70], [true, true]]), "T4 and so is what a function handed it in a call that writes nothing after: " + t4e);

    /* ---- T5 ---- */
    /* one question on arguments made afresh, and beside it what is due: an outcome made of arguments of its own, as what it leaves of them is. One text of each, in which a
       thing handed in and handed back is the same thing */
    const edge = (name, make, due) => { const mine = make(), theirs = make(), got = did(() => ask(name)(...mine)), was = due(...theirs); return [tell([got, mine]), tell([was, theirs])]; };
    const cut = ([a, b]) => (a === b ? a.slice(0, 160) : a.length + b.length < 600 ? `${a}, and not ${b}` : apart(a, b, ["the engine", "due"]));
    const rows5 = () => [{ rid: "s1", date: "2026-12-02", customer: WHO }, { rid: "s2", date: "2026-12-01", customer: WHO }], gave = (x) => () => ({ gave: x }), threw = (x) => () => ({ threw: x });
    const trip = "t1791900000100", ordered = () => world({ PRODUCTS: { salt: { id: "salt", name: "Salt", unit: "unit" }, oil: { id: "oil", name: "Oil", unit: "unit" } }, PROD_ORDER: ["salt", "oil"], sales: [{ customer: WHO, date: "2026-12-19", qty: 1, total: 100, cost: 50, cash: 0, deliveredQty: 0, rid: "s9001" }, { customer: WHO, date: "2026-12-19", product: "oil", qty: 2, total: 200, cost: 100, cash: 0, deliveredQty: 0, rid: "s9002", trip }] });
    const correction = (fields) => ({ approved: [{ id: ID(4), status: "approved", collection: "sales", row: {}, amends: "s9001", amendKind: "Correction", entry: { at: ID(4), payload: { mode: "amend", direction: "SELL", party: WHO, product: "salt", rid: "s9001", orderKey: WHO + "|2026-12-19|100", date: "2026-12-20", kind: "Correction", cash: 0, kg: 0, fields } } }] });
    const order5 = (key) => [world({ state: { OPEN: { byKey: { "K\u{1F600}": { rid: "s1" } } } } }), { payload: { orderKey: "other" } }, { status: "pending", entry: `{"payload":{"orderKey":"${key}"}}` }];
    const seen5 = () => ({ rid: "s7", customer: WHO, date: "2026-12-19", qty: 1, total: 100, cost: 50, cash: 0, deliveredQty: 0, seen: new Date(5) }), key5 = WHO + "|2026-12-01|100";
    const old5 = (who) => `dropped the old figure: ${who}'s salt figure was set without the % unit, in the old unit (-1 to +1), so ${who} keeps the figure it held`;
    const EDGES = [
      ["a comparator that gives no figure", "pricing.walkSizes", () => [{ rungs: [1, 2, 3] }, [9, 8, 7, 6, 5, 4, 3, 2, 1, "x"]], gave([1, 2, 3, 4, 5, 6, 7, 8, 9])],
      ["a reason that begins with an emoji", "oneoff.reasonOf", () => [{ oneOff: "\u{1F600} cafe,  a good reason" }], gave({ why: "\u{1F600} cafe,  a good reason" })],
      ["a character whose halves come of two texts", "rid.ridOf", () => ["s\ud83c", "\udf3esawah"], gave("s\u{1F33E}sawah")],
      ["a key one half raw and one half escaped", "stages.ackRowWanted", () => order5("K\ud83d\\ude00"), gave(false)],
      ["a day held in a list", "stages.klDate", () => [["2026-12-20"]], gave("2026-12-20")],
      ["an order corrected onto the trip of another book's", "apply.planBatch", () => [ordered(), correction({ trip }), null, { today: "2026-12-20" }], (book, staged) => ({ gave: { items: [{ id: ID(4), what: "Correction on s9001: trip", does: ["correct order s9001: trip to " + trip],
        target: book.sales[0], dir: "SELL", pay: { date: "2026-12-20", kind: "Correction", cash: 0, kg: 0, fields: staged.approved[0].entry.payload.fields } }], refused: [], moves: [] } })],
      ["the words of a figure that holds half a character", "apply.planBatch", () => [world(), { approved: [{ id: ID(1), status: "approved", collection: "tierset", row: { tiers: { [WHO]: { salt: { x: "a\ud800b" } } } }, entry: { at: ID(1), payload: {} } }] }, null, { today: "2026-12-20", driftBooks: ["salt"] }],
        gave({ items: [{ id: ID(1), what: `THEIR % ${WHO} salt {"x":"a\\ud800b"}`, does: [old5(WHO)], tiers: {} }], refused: [], moves: [] })],
      ["a Date the engine makes a copy of", "apply.applyBatch", () => [world({ sales: [seen5()] }), { approved: [sale(1)] }, notes, { today: "2026-12-20", driftBooks: ["salt"], nextRid, sortBook, pinnedInMaster: () => false }],
        gave({ ok: true, book: world({ STATED_STOCK: 19, sales: [seen5(), { ...sale(1).row, note: "n", road: "desk", rid: "s008" }], NOTES: { STATED_STOCK: [`ROLLED AT v9999: 1 unit to ${WHO} on 2026-12-20, so 20 less 1 is 19. A ROLL AND NOT A COUNT; COUNT_ON is untouched.`] }, QUEUE_COMMITTED: ID(1) }),
          plan: { items: [{ id: ID(1), what: `SELL ${WHO} 1 unit salt 100 on 2026-12-20`, does: ["append to sales with its note"], append: "sales", row: sale(1).row }], refused: [], moves: [{ product: "salt", kg: -1, who: WHO, when: "2026-12-20", landed: false }] },
          folded: [ID(1)], newest: ID(1), moves: [{ product: "salt", from: 20, out: 1, inn: 0, to: 19 }], renames: [] })],
      ["a pair that is none", "position.renameInBook", () => [{ roster: [WHO] }, [5]], threw("TypeError: Iterator value 5 is not an entry object")],
      ["a list as long as no figure says", "position.restockPlan", () => [{ rows: [{ date: "abc", qty: 1, total: 100, customer: WHO }], today: new Date("2026-12-01"), purchases: [], shelf: 5, sizes: [1], lots: [] }], threw("RangeError: Invalid array length")],
      ["a field of what is not there", "position.txStat", () => [null], threw("TypeError: Cannot read properties of null (reading 'cancelled')")],
      ["a frozen Map, which is written in all the same", "stages.rowFor", () => [{ id: "o1", code: WHO, product: "salt", status: "accepted", ledgerKey: key5 }, { byKey: new Map([[key5, { rid: "s1" }]]) }, Object.freeze(new Map()), "a reader"],
        (o, { byKey }, tally) => { tally.set("a reader", new Set(["o1"])); return { gave: { row: byKey.get(key5), k: key5, by: "key" } }; }],
      /* where the language quotes the source, the engine has none to quote, and says the rest */
      ["a call of what is no function", "sort.sortBook", () => [{ purchases: [], sales: 5 }], threw("TypeError: forEach is not a function")],
    ];
    for (const [what, name, make, due] of EDGES) { const r = edge(name, make, due); ok(r[0] === r[1], `T5 ${what}, ${name}, is what the language makes of it: ` + cut(r)); }
    /* what of the language the engine does not hold, and what cannot cross to it: by the export's name and the kind, never an answer, and nothing written */
    const REFUSED5 = [
      ["a product named as something every object has", "position.rewardStep", () => [[{ rid: "s1", customer: WHO, date: "2026-12-01", qty: 1, total: 100, cash: 0, product: "constructor" }], "constructor"], "the language's own 'constructor' of object"],
      ["a Map where a list is walked", "sort.outOfOrder", () => [new Map([["a", { date: "2026-12-02" }], ["b", { date: "2026-12-01" }]])], "a Set's or a Map's own forEach, by its key"],
      ["a list with a key of its own", "sort.sortRecords", () => [Object.assign(rows5(), { seen: 1 })], "a list with a hole, or a key of its own on what has none"],
      ["a Date with a key of its own", "sort.dateOf", () => [{ date: Object.assign(new Date(5), { seen: 1 }) }], "a list with a hole, or a key of its own on what has none"],
      ["a list with a hole and a key of its own, as many keys as places", "pricing.walkSizes", () => [{ rungs: [1] }, Object.assign([, 2], { seen: 1 })], "a list with a hole"],
      ["a row of a class", "sort.sortRecords", () => [[new (class Row { date = "2026-12-02"; day() { return this.date; } })(), { date: "2026-12-01" }]], "an object that is not plain"],
    ];
    for (const [what, name, make, why] of REFUSED5) { const r = edge(name, make, threw(`Error: engine ${name}: not carried: ${why}`)); ok(r[0] === r[1], `T5 ${what} is refused by ${name}'s own name, and left as it was: ` + cut(r)); }
    /* an object that will not be written in is known before anything is written: the refusal is what the language says of that one write, and the caller's book is as it was, where a write at a time
       would leave half of it changed */
    const STUCK5 = { "a frozen row": [(b) => Object.freeze(b.sales[1]), (b) => { b.sales[1].customer = NEW; }], "a field that is only read": [(b) => Object.defineProperty(b.sales[1], "customer", { value: WHO, writable: false }), (b) => { b.sales[1].customer = NEW; }],
      "a field that a getter alone answers": [(b) => Object.defineProperty(b.sales[1], "customer", { get: () => WHO }), (b) => { b.sales[1].customer = NEW; }], "a frozen row that inherits nothing": [(b) => Object.freeze(Object.setPrototypeOf(b.sales[1], null)), (b) => { b.sales[1].customer = NEW; }],
      "a map that takes no new key": [(b) => { b.PLACED = Object.preventExtensions({ [WHO]: "Tawau" }); }, (b) => { b.PLACED[NEW] = "Tawau"; }], "a list whose length is only read": [(b) => Object.defineProperty(b.sales, "length", { writable: false }), (b) => { b.sales.length = 3; }] };
    const lot5 = { ...sale(1), collection: "purchases", row: { date: "2026-12-20", supplier: "ZZ2-BBB", qty: 1, total: 60, cash: 0, receivedQty: 1 } }, two5 = () => ({ approved: [structuredClone(lot5), sale(2)] });
    const grow5 = (b) => { const how = ctx4({ nextRid, sortBook }), st = two5(); applyInto(b, planBatch(b, st, notes, how), st, notes, how); }, name5 = (b) => applyRename(b, { from: WHO, to: NEW, pairs: [[WHO, NEW]] });
    const stuck5 = Object.entries(STUCK5).map(([what, [make, write]]) => { const [b, like] = [1, 2].map(() => { const x = world({ sales: rows5(), roster: [WHO] }); make(x); return x; }), was = J(b), due = did(() => write(like)).threw; return [what, did(() => (/length/.test(what) ? grow5 : name5)(b)).threw || "gave", due, J(b) === was]; });
    ok(stuck5.every(([, got, due, whole]) => got === due && /^TypeError: Cannot (assign to read only|set|add) property/.test(due) && whole), "T5 a book with an object that will not be written in is refused in the language's words, and nothing of it is written: " + J(stuck5));
    /* and one whose field answers by a getter and takes by a setter is written through it, once, and on the row itself */
    const heard5 = [], through5 = said(() => { const b = world({ sales: rows5(), roster: [WHO] }), row = b.sales[1]; let to = WHO; Object.defineProperty(row, "customer", { get: () => to, set(v) { heard5.push([v, this === row]); if (this === row) to = v; }, enumerable: true, configurable: true }); name5(b); return b.sales.map((r) => r.customer); });
    ok(J([through5, heard5]) === J([[NEW, NEW], [[NEW, true]]]), "T5 a field that takes by a setter is written through it, once: " + J([through5, heard5]));
    /* what the engine joins of two halves is one character where it lies, and so the same key as the whole one and equal to it: read off its own memory */
    const whole5 = said(() => M.rid.ridOf("a rid of more than twenty-four letters \ud83c", "\udf3esawah")), X5 = W.engine(), u5 = new Uint32Array(X5.memory.buffer), a5 = u5[X5.salt_desk(16) >>> 2];
    const raw5 = said(() => Buffer.from(X5.memory.buffer, a5 + 16, u5[a5 >>> 2]).toString("hex")), lies5 = Buffer.from("a rid of more than twenty-four letters \u{1F33E}sawah").toString("hex");
    ok(whole5 === "a rid of more than twenty-four letters \u{1F33E}sawah" && raw5 === lies5, "T5 two halves of a character that the engine lays side by side are one from there on: " + J([whole5, raw5, lies5]));
    /* two texts read as days, where the clock is not at Greenwich's: a second's fraction of ten digits, and ten characters that are no day */
    const kl5 = alone('const P = (await import("./engine/position.mjs")).default; console.log("SAID " + JSON.stringify([new Date(2026, 0, 1).getTimezoneOffset(), ...[["2026-12-27T00:00:00.000Z", "2026-12-18T00:00:00.000" + "1234567Z"], ["2026-01-02T04:00:00.000Z", "2026T10:00"], ["2026-01-02T04:00:00.000Z", "2026-01-01"]].map(([a, b]) => P.dayAge(new Date(a), b))]));', { TZ: "Asia/Kuala_Lumpur" });
    ok(J(kl5) === "[-480,8,1,1]", "T5 a second's fraction of ten digits and a day of ten characters that is none are read in Kuala Lumpur as the language reads them: " + J(kl5));
    /* the clock position.mjs was set to is the engine's as well: one minute before midnight in Kuala Lumpur, and one after */
    const before = P.setNow(Date.UTC(2031, 0, 1, 15, 59)); let days5;
    try { days5 = [said(() => M.stages.klDate())]; P.setNow(Date.UTC(2031, 0, 1, 16, 1)); days5.push(said(() => M.stages.klDate())); } finally { P.setNow(before); }
    ok(J(days5) === '["2031-01-01","2031-01-02"]', "T5 the clock that was set is the one the engine reads: " + J(days5));

    /* ---- T6 ---- */
    /* one new sale booked by applyEntry with a mint of the caller's own: what came of it, how the mint was asked, and what the caller can see afterwards */
    const OWN6 = new Error("the mint is empty"), tap = (mintOf, spoil = () => {}) => {
      const b = world(), staged = { approved: [sale(1)] }, asked = [], p = planBatch(b, staged, notes, { today: "2026-12-20", driftBooks: ["salt"] });
      const ctx = { staged, notes, moves: movesOf(p, p.items[0]), today: "2026-12-20", reward: null, pricing: null }, mint = ctx.nextRid = mintOf(asked), keys = J(Object.keys(ctx));
      spoil(b);
      let r; try { r = applyEntry(b, p.items[0], ctx); } catch (e) { r = e === OWN6 ? "its own" : `${e.name}: ${e.message}`; }
      return J({ r, asked, own: ctx.nextRid === mint && J(Object.keys(ctx)) === keys, rids: b.sales.map((s) => s.rid), stock: b.STATED_STOCK });
    };
    const mint = (asked) => (rows, prefix) => { asked.push([rows.length, prefix]); return (n) => { asked.push(n); return prefix + (900 + n); }; }, came6 = (r, asked, rids = [], stock = 20) => J({ r, asked, own: true, rids, stock });
    const a6 = tap(mint), whole6 = { id: ID(1), newest: ID(1), moves: [], renames: [], rolls: [{ product: "salt", from: 20, out: 1, inn: 0, to: 19 }], entryMoves: [{ product: "salt", kg: -1, who: WHO, when: "2026-12-20", landed: false }] };
    ok(a6 === came6(whole6, [[0, "s"], 1], ["s901"], 19), "T6 the caller's mint is asked once, and is the caller's own again after it: " + a6);
    /* the mint answers with a word of a class, which cannot cross: known only after the mint has been asked */
    const b6 = JSON.parse(tap((asked) => (rows, prefix) => { asked.push([rows.length, prefix]); return (n) => { asked.push(n); return new String(prefix + (900 + n)); }; })), why6 = b6.r;
    ok(/^Error: engine apply\.applyEntry: not carried: [^]*an object that is not plain$/.test(why6) && J({ ...b6, r: 0 }) === came6(0, [[0, "s"], 1]), "T6 a call that is refused after the mint was asked asks it nothing twice, and writes nothing: " + J(b6));
    /* the sales are frozen, so the row cannot be put in */
    const i6 = tap(mint, (b) => Object.freeze(b.sales)), due6 = did(() => { Object.freeze([])[0] = 1; }).threw;
    ok(i6 === came6(due6, [[0, "s"], 1]) && /object is not extensible$/.test(due6), "T6 a refusal of the language's own that comes after the mint was asked is said in its words, and the mint is asked nothing twice: " + i6);
    const c6 = tap((asked) => () => { asked.push("mint"); throw OWN6; });
    ok(c6 === came6("its own", ["mint"]), "T6 what the mint throws reaches the caller as itself: " + c6);
    const f6 = () => 1, o6 = { date: f6 }, held6 = said(() => [M.sort.dateOf(o6) === f6, o6.date === f6]);
    ok(J(held6) === "[true,true]", "T6 a function handed in and handed back is the caller's own: " + J(held6));
    /* two lots of one supplier, whose name the caller's function gives as a list: they are one supplier's only where it is the one list both times. The figures beside it are the page's build's */
    const list6 = [1], lot6 = (total) => ({ rid: "p1", supplier: list6, product: "salt", date: "2026-10-01", qty: 10, total, cash: total, receivedQty: 10 }), args6 = () => [[lot6(500), lot6(510)], "2026-10-10", { key: (p) => p.supplier }];
    const [g6, page6] = [P, page2.position.default].map((E) => did(() => E.vendorStats(...args6())));
    ok(g6.gave && g6.gave.length === 1 && g6.gave[0].id === list6 && g6.gave[0].lots === 2 && g6.gave[0].wavg === 50.5 && tell(g6) === tell(page6), "T6 a function that answers with an object of the arguments answers the engine with that same one: " + tell(g6).slice(0, 300));
    const alike6 = []; did(() => P.vendorStats([lot6(500)], "2026-10-10", { key: function (p) { alike6.push(this === undefined); return p.supplier; } }));
    ok(alike6.length > 0 && alike6.every(Boolean), "T6 a function handed in is asked by itself, and is shown nothing of the engine's: " + J(alike6));
    let read6 = 0; const h6 = said(() => { const b = { purchases: [], sales: rows5(), get roster() { read6++; throw OWN6; } }; let own = false; try { sortBook(b); } catch (e) { own = e === OWN6; } return J([own, b.sales.map((r) => r.rid)]); });
    ok(h6 === '[true,["s1","s2"]]' && read6 === 1, "T6 what a getter of the caller's throws as it is read reaches the caller as itself, and nothing is written: " + J([h6, read6]));

    /* ---- T7 ---- */
    const sold = Array.from({ length: 28 }, (_, i) => ({ date: "2026-11-" + String(i + 1).padStart(2, "0"), qty: 1 })), stood7 = () => { said(() => M.pinned.isPinned(WHO)); return W.engine(); };
    const long7 = () => [{ today: "2026-11-29", rows: structuredClone(sold), free: 0, leadDays: 3, reviewDays: 14, tiers: [{ qty: 1e-6, total: 5e-5 }, { qty: 5, total: 260 }] }], over7 = "engine position.restockPlan: not carried: a loop past its last turn";
    let was7 = stood7();
    const l7 = edge("position.restockPlan", long7, threw("Error: " + over7)), next7 = [said(() => P.txPaid({ cash: 5 })), W.engine() !== was7];
    ok(l7[0] === l7[1] && J(next7) === "[5,true]", "T7 a mix of lots that takes more turns than a call is allowed is refused by its name, and another instance answers what is asked next: " + J(next7) + " " + cut(l7));
    /* the same asked by a mint, which lets the refusal out or keeps it to itself and answers: what the call around it had made lies in the instance that is done */
    const i7 = [false, true].map((keeps) => { was7 = stood7(); const r = JSON.parse(tap((asked) => () => { asked.push("mint"); try { P.restockPlan(...long7()); } catch (e) { if (!keeps) throw e; } return (n) => "s" + (900 + n); }));
      return [r.r, J({ ...r, r: 0 }) === came6(0, ["mint"]), said(() => P.txPaid({ cash: 6 })), W.engine() !== was7]; });
    ok(/^Error: engine apply\.applyEntry: not carried: /.test(i7[0][0]) && String(i7[0][0]).endsWith(over7) && i7[1][0] === "Error: engine apply.applyEntry: not carried: a fault on the way" && i7.every((r) => J(r.slice(1)) === "[true,6,true]"),
      "T7 and so is the call whose mint asked it, whether the mint lets that out or keeps it, which has written nothing: " + J(i7));
    was7 = stood7();
    /* eight texts of four million letters: the call is answered, and the instance has grown past what one may hold */
    const wide7 = Array.from({ length: 8 }, (_, i) => String(i).repeat(4 << 20)), by7 = said(() => M.oneoff.markOf({ side: "under", by: 1, wide7 }, "w").by);
    ok(by7 === 1 && was7.salt_held() > 48 * 2 ** 20 && stood7() !== was7, "T7 an instance grown too large by a call answers it, and is asked nothing more: " + J([by7, was7.salt_held(), W.engine() !== was7]));
    /* the room may end while a thing is being handed over, before the engine is asked anything: one text of eight million letters and nowhere to lay it */
    const brim = stood7(); brim.memory.grow(1152 - brim.memory.buffer.byteLength / 65536);
    const o7 = [did(() => M.oneoff.markOf({ side: "under", by: 1, wide7: "w".repeat(8 << 20) }, "w")).threw, W.engine() !== brim];
    ok(J(o7) === J(["Error: engine oneoff.markOf: not carried: no memory left", true]), "T7 a call whose own arguments there is no room for is refused by its name, and that instance is asked nothing more: " + J(o7));
    const full = stood7(), pages = () => full.memory.buffer.byteLength / 65536; let past = null;
    try { full.memory.grow(1153 - pages()); } catch (e) { past = e.constructor.name; full.memory.grow(1152 - pages()); }
    const mixed7 = JSON.parse(frozen); [mixed7.sales[0], mixed7.sales[5]] = [mixed7.sales[5], mixed7.sales[0]];
    const text7 = J(mixed7), m7 = [did(() => sortBook(mixed7)).threw, J(mixed7) === text7, did(() => sortBook(mixed7)).threw, J(mixed7) === J(JSON.parse(frozen)), W.engine() !== full];
    ok(past === "RangeError" && pages() === 1152 && J(m7) === J(["Error: engine sort.sortBook: not carried: no memory left", true, undefined, true, true]), "T7 the engine's memory ends at 72 MB; a call it has no room for is refused, its book as it was, and the next is answered by an instance of its own: " + J({ past, pages: pages(), m7 }));

    /* ---- T8 ---- */
    /* a row says which fields it holds by one bit each, the last six of the word's number: two that share one are both looked for where either stands */
    const { listed: list8, named: named8 } = await import("../tools/words.mjs"), file8 = readFileSync(join(REPO, "engine-rs", "src", "rt", "words.rs"), "utf8"), due8 = said(() => list8(named8())), book8 = JSON.parse(frozen);
    const words8 = [...(due8.split("= [")[1] || "").split("\n];")[0].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]), fields8 = [...new Set(book8.sales.concat(book8.purchases).flatMap(Object.keys))], bits8 = new Set(fields8.map((k) => words8.indexOf(k) & 63));
    ok(file8.replace(/\r\n/g, "\n") === due8 && fields8.length > 30 && fields8.every((k) => words8.indexOf(k) > 0) && bits8.size === fields8.length, "T8 the fields the book's rows carry have numbers no two of which share a bit, in the list the crate is built with: " + J([file8 === due8, words8.length, fields8.length, bits8.size]));

    /* ---- T9 ---- */
    const live = await import("../tools/engine-workerd.mjs");
    let r9; try { r9 = await live.inWorkerd(live.calls(), JSON.parse(frozen)); } catch (e) { r9 = { failed: String(e && e.message).slice(0, 600), faults: [] }; }
    ok(r9.runtime === "Cloudflare-Workers" && r9.exports === listed.length && r9.calls > 5000 && r9.refused > 5 && r9.refused < r9.calls / 20 && r9.faults.length === 0,
      "T9 the recorded calls, and four thousand figures the language leaves to the runtime, are answered inside workerd as they are in Node: " + J({ ...r9, faults: r9.faults.length, first: r9.faults[0] }));
    /* the engine has none of its own: with one, its figures would end in other digits than the ones the book was priced in */
    const real9 = { log: Math.log, pow: Math.pow }, heard9 = { log: 0, pow: 0 }, two9 = (E) => J([E.bandPct(110.5, 58.25, 96.4, 151.7), E.bandTop(96.4, 58.25, 151.7, 0.4)]); let own9;
    try { for (const k of Object.keys(real9)) Math[k] = (...a) => { heard9[k]++; return real9[k](...a); }; own9 = said(() => two9(opened().pricing)); } finally { Object.assign(Math, real9); }
    ok(heard9.log > 0 && heard9.pow > 0 && /^\[0\.3\d+,115\.5\d+\]$/.test(own9), "T9 a power and a logarithm are asked of the runtime the engine is opened in: " + J([heard9, own9]));

    /* ---- T10 ---- */
    /* a page's road (the last argument of `held`): the book it names, the render's cache and the state it raises are this test's own. `asks` counts
       what the compiled engine is asked, `made` its instances, `gone` how often what stands is let go of, `laid` the objects and lists sent */
    const Instance = WebAssembly.Instance; let asks = 0, made = 0, gone = 0, laid = 0, now10 = Date.UTC(2031, 0, 1, 15, 59);
    WebAssembly.Instance = function (m, i) { made++; const x = new Instance(m, i).exports; return { exports: { ...x, salt_ask: (no, n) => { asks++; return x.salt_ask(no, n); }, salt_let_go: (n) => { gone++; return x.salt_let_go(n); }, salt_hold_object: (n) => { laid++; return x.salt_hold_object(n); }, salt_hold_list: (n) => { laid++; return x.salt_hold_list(n); } } }; };
    try {
      const row = (cash, over = {}) => ({ rid: "s1", customer: WHO, date: "2026-12-01", qty: 1, total: 100, cash, ...over }), lot10 = (cash) => ({ rid: "p1", supplier: "SQ1-SSS", date: "2026-11-01", qty: 5, total: 300, cash, receivedQty: 5 });
      const faces = (road, to = {}) => { for (const m of MODULES) to[m] = road.face(m); return to; };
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
      const due10 = () => J(price10(M.snapshot.default, {})), costs = [];   /* a Worker's road, which looks the whole of it over at every call */
      for (const total of [300, 600]) { c.b.purchases[0].total = total; c.cache = {}; costs.push(J(price10(c.snapshot, c.cache)) === due10(), J(price10(c.snapshot, c.cache)) === due10(), Object.keys(c.cache).length, due10()); }
      ok(costs.length === 8 && costs.filter((x) => x === true).length === 4 && costs[2] === 0 && costs[6] === 0 && costs[3] !== costs[7], "T10 what the engine keeps in a render's cache is its own, is right, and goes with the render: " + J(costs));
      /* a getter that asks the engine about the row it stands in, a cycle, and what is thrown: on a page an error like another */
      const e = page(), self10 = { customer: WHO, cash: 50, get total() { return 2 * e.position.txPaid(self10, 1); } }, loop10 = { side: "under", by: 1 }; loop10.self = loop10; e.cache = {};
      const d10 = [() => e.position.txOwed(self10, 1), () => e.position.txOwed(self10, 1), () => e.oneoff.markOf(loop10, "w"), () => e.position.txOwed({ get total() { throw own10; } }), () => e.sort.sortBook({ purchases: [], sales: 5 }), () => e.position.txGoods(e.b.sales[0])].map(got);
      ok(d10[0] === 100 && d10[1] === 100 && /a cycle$/.test(d10[2]) && d10[3] === "its own error" && /^TypeError: /.test(d10[4]) && d10[5] === 100, "T10 a getter may ask the engine about its own row; a cycle is refused, and what a getter or the engine throws is thrown: " + J(d10));
      /* thirty-six texts of a million letters, on a page with no cache open and in one stretch of a Worker's work, and what stands at the end of it */
      const heavy = (f, many = 36) => { const n = made; for (let i = 0; i < many; i++) f({ side: "under", by: i, pad: String(i).padEnd(1 << 20, "x") }, "w"); return made - n; };
      const w10 = held(binary, () => now10); w10.engine(); e.cache = null;
      const room10 = [heavy(e.oneoff.markOf), heavy(w10.face("oneoff").markOf)], gone10 = gone; await null; room10.push(gone - gone10);
      ok(J(room10) === "[0,0,1]", "T10 what stands is let go of before it has grown past an instance's room, and in a Worker, where it has come to more than it may keep, when the stretch of work ends: " + J(room10));
      /* a cost read twice in one render, of two views of the book, one of which had a unit in five leave unsold: what was worked out first stands, though between
         the two the engine gives a call up, or grows too large for its instance, or meets a book it cannot be sent. In a render of its own the second view has its own cost */
      const z = page(), seen10 = (selfUse) => z.snapshot.cost({ B: { ...inputsFromBook(z.b), sales: z.b.sales, purchases: z.b.purchases }, R: RULES, today: new Date("2026-12-20T00:00:00Z"), over: null, W: { buyUnits: 5, selfUse, wavgBuy: 0, stockCost: null }, memo: z.cache }, "salt").eff;
      const lost10 = () => got(() => z.position.editEntry("x")), spoilt = () => { const [r] = z.b.sales; r.self = r; z.at++; const s = got(() => z.position.txPaid(r)); delete r.self; z.at++; return s; };
      const first10 = [() => {}, lost10, () => heavy(z.oneoff.markOf, 64) > 0, spoilt].map((between) => { z.cache = {}; const n = made; return [seen10(0), between(), seen10(1), made > n]; });
      /* and a render that ends with its instance: the next one's cache is its own */
      z.cache = {}; first10.push(seen10(0)); lost10(); z.cache = {}; first10.push(seen10(1));
      ok(J(first10) === J([[60, undefined, 60, false], [60, "NotCarried: engine position.editEntry: not carried: the language's own 'at' of string", 60, true], [60, true, 60, true], [60, "NotCarried: engine position.txPaid: not carried: a cycle", 60, false], 60, 75]),
        "T10 what the engine has written in a render's cache stands to the render's end, whatever becomes of the instance that wrote it: " + J(first10));
      /* fifty rows asked of on either side of a wait, then one of them written in meanwhile */
      const { outOfOrder: late10 } = held(binary, () => now10).face("sort"), rows10 = Array.from({ length: 50 }, (_, i) => row(i)), wait10 = [];
      for (const write of [() => {}, () => {}, () => { rows10[9].date = "2026-12-03"; }]) { write(); laid = 0; wait10.push(late10(rows10).length); wait10.push(laid); await null; await null; }
      ok(J(wait10) === J([0, 51, 0, 0, 1, 1]), "T10 in a Worker what was sent stands over a wait, is not sent again, and what is written in it meanwhile is seen: " + J(wait10));
    } finally { WebAssembly.Instance = Instance; }

    /* ---- T11 ---- */
    /* one question put twice in one stretch of work, of the same thing changed in between: nothing of what it was may answer. Beside each what it is to answer the first time and the second */
    const lifts = (...who) => ({ items: [{ id: ID(1), what: "THEIR % " + who.map((w) => w + " salt 10% lift").join(", "), does: who.map(old5), tiers: {} }], refused: [], moves: [] }), late = (d, than) => [{ i: 1, d, why: `${d} sits after ${than}` }], steps = (undated, on) => [{ d: "", u: undated, dated: false }, { d: "2026-12-02", u: on, dated: true }];
    const CHANGED = [
      ["a figure", "position.txPaid", () => [{ cash: 1 }], ([r]) => { r.cash = 2; }, 1, 2],
      ["a key in the place of another, the figure the same", "position.txGoods", () => [{ total: 5 }], ([r]) => { delete r.total; r.delivery = 5; }, 5, 0],
      ["a key put in", "position.txPaid", () => [{ cash: 1 }], ([r]) => { r.settledRM = 2; }, 1, 3],
      ["the last key taken out", "position.txPaid", () => [{ total: 9, cash: 1 }], ([r]) => { delete r.cash; }, 1, 0],
      ["the order of two keys", "apply.planBatch", () => [world(), { approved: [{ id: ID(1), status: "approved", collection: "tierset", row: { tiers: { [WHO]: { salt: 0.1 }, "ZZ2-BBB": { salt: 0.1 } } }, entry: { at: ID(1), payload: {} } }] }, null, ctx4()],
        ([, { approved: [{ row: { tiers } }] }]) => { const x = tiers[WHO]; delete tiers[WHO]; tiers[WHO] = x; }, lifts(WHO, "ZZ2-BBB"), lifts("ZZ2-BBB", WHO)],
      ["a row pushed on a list", "sort.outOfOrder", () => [[{ date: "2026-12-02" }]], ([l]) => { l.push({ date: "2026-12-01" }); }, [], late("2026-12-01", "2026-12-02")],
      ["a row taken off a list", "sort.outOfOrder", () => [[{ date: "2026-12-02" }, { date: "2026-12-01" }]], ([l]) => { l.pop(); }, late("2026-12-01", "2026-12-02"), []],
      ["a row of a list", "sort.outOfOrder", () => [[{ date: "2026-12-01" }, { date: "2026-12-02" }]], ([l]) => { l[0].date = "2026-12-03"; }, [], late("2026-12-02", "2026-12-03")],
      ["a step of a row", "position.txHandSteps", () => [{ deliveredQty: 9, amend: [{ kind: "Fulfilment", date: "2026-12-02", kg: 1 }] }], ([r]) => { r.amend[0].kg = 2; }, steps(8, 1), steps(7, 2)],
      ["a Date set to another day", "position.ovKey", () => [{ customer: WHO, date: new Date(5), total: 1 }], ([r]) => { r.date.setTime(864e5); }, `${WHO}|${new Date(5)}|1`, `${WHO}|${new Date(864e5)}|1`],
      /* the first question writes in it what the second finds: the two renames, one after the other */
      ["a row the engine itself has written in", "position.renameInBook", () => [{ sales: [{ customer: WHO }] }, [[WHO, NEW], [NEW, "ZZ1-OLD"]]], () => {}, 1, 1, ([b]) => { b.sales[0].customer = "ZZ1-OLD"; }],
    ];
    const off11 = CHANGED.map(([what, name, make, change, first, second, wrote = () => {}]) => {
      const like = make(); change(like); wrote(like);
      return [what, said(() => { const args = make(), was = tell(ask(name)(...args)); change(args); return J([was, tell(ask(name)(...args)), tell(args)]); }), J([tell(first), tell(second), tell(like)])];
    }).filter(([, got, due]) => got !== due);
    ok(off11.length === 0, `T11 what has changed in a thing handed over again is seen, ${CHANGED.length} ways, and nothing of it is changed but by the caller and by a rename: ` + J(off11.slice(0, 3)));

    /* ---- T12 ---- */
    /* every ninth sale of the frozen book, and six orders that name it: by both roads, by its key, by its rid alone, by another's code, by nothing the book has, and a test */
    const { rowIndex } = await import("../src/orders.js"), b12 = frozenBook(), few = b12.sales.filter((_, i) => i % 9 === 0), ix12 = rowIndex(b12.sales), orders12 = few.flatMap((s, i) => {
      const o = (over) => ({ id: "20261118135922-" + s.rid, code: P.ownerCode(s.customer), product: s.product, status: ["acknowledged", "done", "placed"][i % 3], rid: s.rid, ledgerKey: P.ovKey(s), history: [{ status: "placed" }], payments: [], ...over });
      return [o(), o({ rid: undefined }), o({ ledgerKey: WHO + "|2026-11-18|1" }), o({ code: WHO }), o({ rid: "s9999", ledgerKey: null }), o({ rid: 5, test: true })];
    }).concat([null, {}]);
    const whose = (r) => r && [r.rid, b12.sales.includes(r)], halves = [ix12, { byRid: ix12.byRid }, { byKey: ix12.byKey }, {}, null];
    /* and a sale whose word hangs on the whole walk: a loyalty unit that is reached with it, and one whose unit has been handed over */
    const r12 = (rid, q, date, over) => ({ rid, customer: WHO, product: "salt", date, qty: q, total: 100 * q, cost: 58 * q, listRM: 100 * q, listQty: q, deliveredQty: q, deliveredOn: date, cash: 100 * q, paidOn: date, ...over });
    const open12 = r12("s302", 5, "2026-11-01", { deliveredQty: 0, deliveredOn: undefined, cash: 0, paidOn: undefined, rwdLoyal: true }), rows12 = [r12("s301", 15, "2026-10-22"), open12];
    const walk = (sales) => ({ sales, purchases: [], state: { REWARD: { stated: { salt: { margin: 500, loyal: { every: 20, since: "2026-10-21" } } } }, TERMS: { holdDays: 1, lockDays: 4, lateResetRepeat: 3 }, associates: [], partners: [], INTRODUCTIONS: [], PEOPLE: { departed: [] }, PRODUCTS: { salt: {} } } });
    const unit = (over) => ({ rid: "s306", customer: WHO, product: "salt", qty: 1, total: 0, cost: 58, cash: 0, goodwill: true, date: "2026-11-01", rewardOf: "s302", ...over });
    const walks = [walk(rows12), walk([...rows12, unit({ deliveredQty: 1, deliveredOn: "2026-11-01" })]), walk([...rows12, unit({ deliveredQty: 0 })]), { ...walk(rows12), sales: b12.sales.concat(unit({ deliveredQty: 1 }), rows12) }];
    /* the face hands over of the index and of the book what the question reads; an engine just opened is handed the whole of both by its own exports */
    const every12 = (S) => said(() => {
      const tally = new Map(), out = [];
      for (const o of orders12) for (const ix of o && o.rid === 5 ? halves : [ix12]) out.push([whose(S.ridLive(o, ix)), ((f) => [f.k, f.by, whose(f.row)])(S.rowFor(o, ix, tally, "a reader")), S.rowKeyFor(o, ix)]);
      for (const w of walks) for (const now of [undefined, "cross", "given"]) out.push(String(S.rwdOf(w, open12, now, "2026-11-02")));
      return J([out, [...tally].map(([k, v]) => [k, [...v]])]);
    });
    const [face12, whole12] = [M.stages, opened().stages].map(every12), [words12, told12] = /^threw/.test(whole12) ? [[], []] : JSON.parse(whole12);
    const kinds12 = [words12.filter(([r]) => r && r[1]).length > 40, words12.filter(([, f]) => f && f[1] === "key" && f[2]).length > 40, told12.length === 1 && told12[0][1].length > 10, words12.slice(-12).join() === "undefined,undefined,undefined,given,given,undefined,undefined,undefined,undefined,given,given,undefined"];
    ok(face12 === whole12 && kinds12.every(Boolean), `T12 ${orders12.length} orders read their rows and a sale its reward word, the rows the caller's own, handed two places of the index and the unit's own rows, as they are read off the whole of both: ` + J([kinds12, face12 === whole12 || apart(face12, whole12, ["a few rows", "all of them"])]));
    /* an index whose places are kept in no Map is refused in the language's words for what has no `get`, never read as an empty one; ridLive alone never looks by the key */
    const ODD12 = { "a Set": () => new Set(["x"]), "a list": () => [1], "a word": () => "abc", "a figure": () => 5, "an object": () => ({ s001: 1 }) }, order12 = () => ({ id: "x", code: WHO, product: "salt", rid: "s001", ledgerKey: WHO + "|2026-11-18|1" });
    const odd12 = Object.entries(ODD12).flatMap(([what, make]) => ["ridLive", "rowFor", "rowKeyFor"].flatMap((f) => ["byRid", "byKey"].map((place) => [`${f}, ${what} at ${place}`, edge("stages." + f, () => [order12(), { [place]: make() }], f === "ridLive" && place === "byKey" ? gave(null) : threw("TypeError: get is not a function"))])));
    const off12 = odd12.filter(([, r]) => r[0] !== r[1]);
    ok(off12.length === 0 && odd12.length === 30, `T12 an index kept in no Map is refused by each question that looks in it, ${odd12.length} questions of five such: ` + J(off12.slice(0, 3).map(([what, r]) => what + ": " + cut(r))));
    /* in a process of its own, whose engine is counted: a pass over every order as the return leg makes one, a wait after each question; and what one question hands over of copies, of which nothing stands yet */
    const e12 = alone('const Real = WebAssembly.Instance; let laid = 0; WebAssembly.Instance = function (m, i) { const x = new Real(m, i).exports, y = { ...x }; for (const k of ["object", "list", "pairs"]) y["salt_hold_" + k] = (...a) => { laid++; return x["salt_hold_" + k](...a); }; return { exports: y }; };'
      + ' const { frozenBook } = await import("./test/frozen.mjs"), { rowIndex } = await import("./src/orders.js"), S = await import("./engine/stages.mjs"), P = (await import("./engine/position.mjs")).default, b = frozenBook();'
      + ' const orders = b.sales.map((s) => ({ id: s.rid, code: P.ownerCode(s.customer), product: s.product, status: "done", rid: s.rid, ledgerKey: P.ovKey(s), history: [{ status: "placed" }], payments: [] }));'
      + ' const ASK = { ridLive: (o, ix) => S.ridLive(o, ix), rowFor: (o, ix) => S.rowFor(o, ix).row, rowKeyFor: (o, ix) => S.rowKeyFor(o, ix), rwdOf: (o, ix, b) => S.rwdOf(b, ix.byRid.get(o.rid)) === undefined }, most = {};'
      + ' const count = (x) => (x && typeof x === "object" ? Object.values(x).reduce((n, y) => n + count(y), 1) : 0), own = count(b.sales) + count(orders); let found = 0; await null; laid = 0; const ix = rowIndex(b.sales);'
      + ' for (const o of orders) for (const k of Object.keys(ASK)) { if (ASK[k](o, ix, b)) found++; await null; } const pass = laid;'
      + ' for (const o of orders.filter((_, i) => i % 40 === 0)) for (const k of Object.keys(ASK)) { const its = structuredClone([o, ix, b]); laid = 0; ASK[k](...its); most[k] = Math.max(most[k] || 0, laid); }'
      + ' console.log("SAID " + JSON.stringify({ found, asked: 4 * orders.length, own, laid: pass, rows: b.sales.length, most }));');
    ok(e12.rows > 200 && Object.keys(e12.most || {}).length === 4 && Object.values(e12.most).every((n) => n > 0 && n < 40), "T12 and one such question hands over a few objects, however large the index and the book: " + J(e12));
    ok(e12.asked > 1000 && e12.found > 0.9 * e12.asked && e12.laid > 0 && e12.laid <= e12.own + 3 * e12.asked, "T12 a pass over every order, with a wait after each question, sends each row and each order once, and of the index three objects a question: " + J(e12));
  } finally { if (strict === undefined) delete globalThis.SALT_ENGINE_STRICT; else globalThis.SALT_ENGINE_STRICT = strict; }
}
