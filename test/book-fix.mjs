/* test/book-fix.mjs: tools/book-fix.mjs, his confirmed corrections applied to the live Book from the chain. A committed list names
   rows by rid, what each holds and what it becomes; the engine's own Correction books it, a loan's repayment is re-dated beside it, and nothing
   the list does not name may move. Its mutations: ./book-fix.mutations.json. The plan step's fix_book is run in test/day-export.mjs. */
import { readFileSync, readdirSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { join, resolve, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { frozenBook } from "./frozen.mjs";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export async function run({ ok }) {
  const T = await import("../tools/book-fix.mjs"), J = JSON.stringify, copy = (v) => JSON.parse(J(v));
  const DAY = "2026-12-22";
  /* the frozen book and three rows of its own shape, as a site sale paid and collected, a lot received and a loan repaid stand on the live Book */
  const base = frozenBook();
  const code = (base.roster || []).find((c) => /^C/.test(c) && !/-R$/.test(c)), other = (base.roster || []).filter((c) => /^C/.test(c) && !/-R$/.test(c))[1];
  base.sales.push({ rid: "s99000", customer: other, qty: 1, total: 100, cash: 0, cost: 50, date: "2026-12-17" });   /* a row of the same old day, keyed first: the corrected one goes before it */
  base.sales.push({ rid: "s99001", customer: code, qty: 2.5, total: 275, cash: 275, cost: 140, date: "2026-12-17", deliveredOn: "2026-12-17", paidOn: "2026-12-17", deliveredQty: 2.5, handover: "collected", road: "site",
    amend: [{ date: "2026-12-17", kind: "Fulfilment", cash: 0, kg: 0, note: "as booked" }, { date: "2026-12-17", kind: "Fulfilment", cash: 275, kg: 0 }, { date: "2026-12-17", kind: "Correction", cash: 0, kg: 2.5, note: "handed over", was: { deliveredQty: 0 } }] });
  base.purchases.push({ rid: "p99001", supplier: other, product: "candy", qty: 11, total: 357.5, cash: 357.5, freight: 12, receivedQty: 11, status: "paid", date: "2026-12-17", receivedOn: "2026-12-17", paidOn: "2026-12-17" });
  base.loans = (base.loans || []).concat([{ rid: "l99001", party: code, direction: "in", form: "salt", product: "salt", date: "2026-12-13", valueKg: 6.25, valueRM: null, status: "settled", settledOn: "2026-12-12", note: "As lent.",
    repaid: [{ date: "2026-12-16", kg: 5 }, { date: "2026-12-17", kg: 1 }, { date: "2026-12-12", kg: 0.25 }] }]);
  const list = {
    why: "keyed a day late",
    rows: [
      { collection: "sales", rid: "s99001", was: { total: 275, cash: 275, date: "2026-12-17", deliveredOn: "2026-12-17", paidOn: "2026-12-17" }, fields: { total: 280, cash: 280, date: "2026-12-16", deliveredOn: "2026-12-16", paidOn: "2026-12-16" }, steps: [0, 1, 2].map((n) => ({ at: n, was: "2026-12-17", date: "2026-12-16" })) },
      { collection: "purchases", rid: "p99001", was: { date: "2026-12-17", receivedOn: "2026-12-17", paidOn: "2026-12-17" }, fields: { date: "2026-12-16", receivedOn: "2026-12-16", paidOn: "2026-12-16" }, steps: [{ at: 0, was: "2026-12-17", date: "2026-12-16" }] }],
    loans: [{ rid: "l99001", repaid: [{ at: 1, kg: 1, was: "2026-12-17", date: "2026-12-16" }, { at: 2, kg: 0.25, was: "2026-12-12", date: "2026-12-16" }] }],
  };
  const before = J(base), at = (b, c, rid) => b[c].find((x) => x && x.rid === rid);
  const go = (b, l, o = {}) => { try { return T.apply(b, l, { day: DAY, ...o }); } catch (e) { return { error: e.message }; } };
  const r = go(base, list);
  const s = r.book && at(r.book, "sales", "s99001"), p = r.book && at(r.book, "purchases", "p99001"), l = r.book && at(r.book, "loans", "l99001");
  ok(!!s && s.total === 280 && s.cash === 280 && s.date === "2026-12-16" && s.deliveredOn === "2026-12-16" && s.paidOn === "2026-12-16" && s.deliveredQty === 2.5 && s.qty === 2.5 && s.cost === 140
    && p.date === "2026-12-16" && p.receivedOn === "2026-12-16" && p.paidOn === "2026-12-16" && p.total === 357.5 && p.cash === 357.5 && p.status === "paid" && p.receivedQty === 11,
    "F1 a sale's price, money and days and a lot's days become what the list says, its units, cost and freight as they stood: " + J(r.error || [s, p]));
  const step = s && s.amend[s.amend.length - 1];
  ok(!!step && s.amend.length === 4 && step.kind === "Correction" && step.date === DAY && step.kg === 0 && step.cash === 0 && J(step.was) === J({ total: 275, cash: 275, date: "2026-12-17", paidOn: "2026-12-17", deliveredOn: "2026-12-17" })
    && /^corrected on 2026-12-22: total 275 to 280/.test(s.mod) && p.amend[p.amend.length - 1].was.date === "2026-12-17",
    "F2 each is the engine's own Correction, dated the day it was made, with what every figure was in its trail: " + J(step));
  /* the engine reads the trail before the row's own days, so the days alone moved nothing it measures */
  const E = (await import("../engine/position.mjs")).default, hand = s && E.txDates(s), was = E.txDates(at(base, "sales", "s99001"));
  ok(!!s && was.pOn === "2026-12-17" && was.pSrc === "trail" && hand.pOn === "2026-12-16" && hand.dOn === "2026-12-16" && J(E.txHandSteps(s).map((x) => [x.d, x.u])) === '[["2026-12-16",2.5]]'
    && J(s.amend.slice(0, 3).map((x) => [x.date, x.cash, x.kg])) === '[["2026-12-16",0,0],["2026-12-16",275,0],["2026-12-16",0,2.5]]' && J([p.amend[0].date, p.amend[0].kg, p.amend.length]) === '["2026-12-16",11,2]' && / its steps moved from 2026-12-17 to 2026-12-16$/.test(step.note),
    "F2b the steps of the trail move with the row, so the engine reads the sale as paid and handed over, and the lot as landed, on the corrected day; no step's money or units move: " + J([hand, s && s.amend, p && p.amend]));
  const inOrder = (r.book ? r.book.sales : []).map((x) => x.rid), dates = (r.book ? r.book.sales : []).map((x) => x.date).filter(Boolean);
  ok(inOrder.indexOf("s99001") >= 0 && inOrder.indexOf("s99001") < inOrder.indexOf("s99000") && dates.every((d, i) => !i || d >= dates[i - 1]), "F2c the corrected book is in date order, as the gate asks: " + J(inOrder.slice(-3)));
  ok(!!l && J(l.repaid) === J([{ date: "2026-12-16", kg: 5 }, { date: "2026-12-16", kg: 1 }, { date: "2026-12-16", kg: 0.25 }]) && l.settledOn === "2026-12-16" && l.status === "settled"
    && l.note === "Corrected on 2026-12-22: 1 unit repaid on 2026-12-17 to 2026-12-16; 0.25 unit repaid on 2026-12-12 to 2026-12-16; settled on 2026-12-12 to 2026-12-16. As lent.",
    "F3 a loan's repayments move to the day they were made, its units and its place in the list kept, its settled day follows the last, and its note says so: " + J(l));
  const others = (b) => J({ ...b, sales: b.sales.filter((x) => x.rid !== "s99001"), purchases: b.purchases.filter((x) => x.rid !== "p99001"), loans: b.loans.filter((x) => x.rid !== "l99001") });
  ok(!!r.book && J(base) === before && others(r.book) === others(base) && J(r.wrote) === '["s99001","p99001","l99001"]' && !r.held.length,
    "F4 no other row and no stock figure moves, and the book it was handed is untouched: " + J([r.wrote, r.held]));
  /* a correction the engine answers with more than the row (a reward unit raised, a shelf rolled, another row touched) is caught by this */
  const odd = (f) => { const b = copy(r.book || base); f(b); return T.strays(base, b, ["s99001", "p99001", "l99001"]).join(); };
  const strays = [odd(() => {}), odd((b) => { b.sales.push({ rid: "s99002", rewardOf: "s99001" }); }), odd((b) => { b.STATED_STOCK = -1; }), odd((b) => { b.sales[0].total = 1e6; }), odd((b) => { b.sales.unshift(b.sales.splice(b.sales.findIndex((x) => x.rid === "s99000"), 1)[0]); }), odd((b) => { b.loans[0].note = "x"; }), odd((b) => { b.sales = b.sales.filter((x) => x.rid !== "s99001"); }), T.strays(base, r.book || base, ["s99001", "l99001"]).join()];
  ok(J(strays) === '["","sales","STATED_STOCK","sales","sales","loans","sales","purchases"]', "F4b a unit raised, a stock figure rolled or a row the list does not name is a stray, which refuses the list: " + J(strays));
  const again = go(r.book || base, list), part = copy(base); Object.assign(at(part, "purchases", "p99001"), list.rows[1].fields, { amend: [{ date: "2026-12-16", kind: "Fulfilment", cash: 357.5, kg: 11 }] });
  /* the days corrected by hand on Salt Admin, whose Correction leaves the steps: the list moves those and writes no second Correction */
  const days = copy(base); Object.assign(at(days, "sales", "s99001"), list.rows[0].fields);
  const trail = go(days, list), ts = trail.book && at(trail.book, "sales", "s99001");
  const half = go(part, list);
  ok(J([again.wrote, again.held]) === '[[],["s99001","p99001","l99001"]]' && J(again.book) === J(r.book) && J([half.wrote, half.held]) === '[["s99001","l99001"],["p99001"]]' && !!ts && ts.amend.length === 3 && ts.amend.every((x) => x.date === "2026-12-16") && trail.wrote.includes("s99001"),
    "F5 a list already on the Book writes nothing the second time, and a line he corrected himself is left as it is: " + J([again.wrote, again.held, half.wrote, half.held, again.error, half.error]));
  const with_ = (f) => { const b = copy(base); f(b); return go(b, list).error || ""; };
  const moved = with_((b) => { at(b, "sales", "s99001").cash = 300; }), loanMoved = with_((b) => { at(b, "loans", "l99001").repaid[1].date = "2026-12-18"; }), loanUnits = with_((b) => { at(b, "loans", "l99001").repaid[1].kg = 1.25; }),
    gone = with_((b) => { b.sales = b.sales.filter((x) => x.rid !== "s99001"); }), step1 = with_((b) => { at(b, "sales", "s99001").amend[1].date = "2026-12-15"; }), step2 = with_((b) => { at(b, "sales", "s99001").amend = []; }),
    twice = with_((b) => { b.sales.push(copy(at(b, "sales", "s99001"))); });
  ok(moved === "s99001 moved since the list was written: cash" && /repayments moved since/.test(loanMoved) && /does not hold the repayments/.test(loanUnits) && /names 0 rows/.test(gone) && /names 2 rows/.test(twice) && /steps moved since/.test(step1) && /does not hold the steps/.test(step2),
    "F6 a row that moved since the list was written, or is not on the Book once, refuses the whole list, by the field's name and never its figure: " + J([moved, loanMoved, loanUnits, gone, twice, step1, step2]));
  const early = copy(list); early.loans[0].repaid = [{ at: 1, kg: 1, was: "2026-12-17", date: "2026-12-12" }];
  const alone = { why: list.why, rows: [{ collection: "sales", rid: "s99001", was: { total: 275 }, fields: { total: 280 } }] };
  ok(/before it was lent/.test(go(base, early).error || "") && !go(base, alone).error, "F7 a repayment is never moved before its loan, and a list may name a sale alone: " + J([go(base, early).error, go(base, alone).error]));
  const bad = (f) => { const x = copy(list); f(x); return T.fault(x); };
  const faults = {
    units: bad((x) => { x.rows[0].fields.deliveredQty = 3; x.rows[0].was.deliveredQty = 2.5; }), party: bad((x) => { x.rows[0].fields.party = "X"; x.rows[0].was.party = "Y"; }),
    noWas: bad((x) => { delete x.rows[0].was.cash; }), day: bad((x) => { x.rows[0].fields.date = "2026-02-30"; }), money: bad((x) => { x.rows[0].fields.total = "280"; }), minus: bad((x) => { x.rows[0].fields.cash = -1; }),
    same: bad((x) => { x.rows[1].fields = { ...x.rows[1].was }; }), twice: bad((x) => { x.loans[0].rid = "s99001"; }), where: bad((x) => { x.rows[0].collection = "roster"; }), extra: bad((x) => { x.rows[0].note = "x"; }),
    top: bad((x) => { x.PRODUCTS = {}; }), why: bad((x) => { delete x.why; }), none: bad((x) => { x.rows = []; x.loans = []; }), repaidTwice: bad((x) => { x.loans[0].repaid[1].at = 1; }), kg: bad((x) => { x.loans[0].repaid[0].toKg = 2; }),
    stepTwice: bad((x) => { x.rows[0].steps[1].at = 0; }), stepDay: bad((x) => { x.rows[0].steps[0].date = "2026-02-30"; }), stepCash: bad((x) => { x.rows[0].steps[1].cash = 280; }), stepNone: bad((x) => { x.rows[0].steps = []; }),
  };
  ok(T.fault(list) === "" && Object.values(faults).every((v) => typeof v === "string" && v.length > 0) && /money and dates alone/.test(faults.units) && /money and dates alone/.test(faults.party) && /says what each field was/.test(faults.noWas) && !!go(base, { ...list, rows: [{ ...list.rows[0], collection: "loans" }] }).error,
    "F8 a list may correct money and dates alone, each with what it was, a real day and a real figure, each row once: units, parties, prose and every other key are refused: " + J(faults));
  /* the roads: every purchase booked before the engine stamped one is named once, whole */
  const lots = copy(base); lots.purchases.forEach((x, i) => { if (i) delete x.road; else x.road = "desk"; });
  const names = lots.purchases.map((x, i) => ({ rid: x.rid, road: i ? ["admin", "hand"][i % 2] : "desk" })), roads = { why: "their drafts say", roads: names };
  const rd = go(lots, roads), twiceOver = rd.book && go(rd.book, roads), bare = (b) => J({ ...b, purchases: b.purchases.map((x) => { const y = { ...x }; delete y.road; return y; }) });
  ok(names.length > 2 && !!rd.book && rd.book.purchases.every((x) => x.road === names.find((y) => y.rid === x.rid).road) && bare(rd.book) === bare(lots) && J(rd.held) === J([names[0].rid]) && rd.wrote.length === names.length - 1
    && !!twiceOver.book && !twiceOver.wrote.length && J(twiceOver.book) === J(rd.book),
    "F8b a list of roads names how each purchase came, moves nothing else, and holds the second time: " + J([rd.error, rd.held, rd.wrote && rd.wrote.length]));
  const short = go(lots, { ...roads, roads: names.slice(0, -1) }).error, other2 = go(lots, { ...roads, roads: [{ ...names[0], road: "hand" }].concat(names.slice(1)) }).error, sale = go(lots, { ...roads, roads: names.concat([{ rid: "s99001", road: "hand" }]) }).error;
  const odds = [{ rid: "p99001", road: "site" }, { rid: "p99001", road: "fold" }, { rid: "p99001" }, { rid: "p99001", road: "hand", total: 1 }].map((x) => T.fault({ why: "w", roads: [x] }));
  let noList = ""; try { noList = T.fault({ why: "w", roads: { length: 1, rid: "p99001" } }); } catch (e) { noList = ""; }
  ok(short === "the list leaves purchases with no road: " + names[names.length - 1].rid && other2 === names[0].rid + " says the road it came by already" && sale === "s99001 names 0 purchases"
    && odds.every((x) => /admin, desk, hand alone/.test(x)) && T.fault({ why: "w", roads: [names[1], names[1]] }) !== "" && noList !== "" && T.fault(roads) === ""
    && T.fault({ ...list, roads: names }) === "a list of roads stands alone" && T.fault({ ...list, roads: [] }) !== "" && T.fault({ why: "w", loans: list.loans, roads: names }) !== "",
    "F8c a list that leaves a purchase with none, says another road for one, names a sale, gives a road no purchase comes by, or stands beside other corrections is refused whole: " + J([short, other2, sale, odds]));
  const unsafe = ["../book", "a/b", "A", "", "x y", "x;rm", "-x", "nothing-here"].map((n) => { try { T.read(n); return "read"; } catch (e) { return ""; } });
  const files = readdirSync(join(REPO, "ledger", "fixes")), lists = files.map((f) => [f, /^[a-z0-9-]+\.json$/.test(f) ? T.fault(T.read(f.slice(0, -5))) : "a name no dispatch can give"]);
  ok(unsafe.every((x) => x === "") && files.length > 0 && lists.every(([, why]) => why === ""),
    "F9 a list is read by a plain name out of ledger/fixes alone, and every list committed there is one the tool takes: " + J([unsafe, lists]));

  /* the tool as the chain runs it, on a book file of its own: the dry run writes nothing and a refusal exits 1 with no figure in the log */
  const dir = mkdtempSync(join(tmpdir(), "bookfix-")), file = join(dir, "book.json");
  try {
    const own = T.read("missed-orders-16-dec"), b = copy(base);
    for (const x of own.rows) { b[x.collection] = b[x.collection].filter((y) => y.rid !== x.rid); b[x.collection].push({ ...copy(at(base, x.collection, x.collection === "sales" ? "s99001" : "p99001")), rid: x.rid, ...x.was }); }
    b.loans = b.loans.filter((y) => y.rid !== "l015"); b.loans.push({ ...copy(at(base, "loans", "l99001")), rid: "l015" });
    const cli = (book, args) => { writeFileSync(file, J(book)); const c = spawnSync(process.execPath, [join(REPO, "tools", "book-fix.mjs"), ...args], { cwd: REPO, encoding: "utf8", env: { ...process.env, SALT_BOOK: file } }); return { code: c.status, out: (c.stdout + c.stderr).trim(), kept: readFileSync(file, "utf8") === J(book) }; };
    const dry = cli(b, ["--dry", "missed-orders-16-dec"]);
    const stale = copy(b); at(stale, "sales", "s586").total = 999;
    const no = cli(stale, ["--apply", "missed-orders-16-dec"]), use = cli(b, ["--apply"]);
    ok(dry.code === 0 && dry.kept && dry.out === "would correct s586, s587, s590, p094, l015" && no.code === 1 && no.kept && no.out === "REFUSED: s586 moved since the list was written: total" && use.code === 2,
      "F10 the list of 22 Dec 2026 corrects its three sales, its lot and its loan; a dry run writes nothing, and a refusal writes nothing, exits 1 and says no figure: " + J([dry, no, use.code]));
    /* the Book's view against the export's copy, straight before the import: a tap booked since is an open entry, which the base cannot show */
    const view = { sales: b.sales, purchases: b.purchases }, asked = [];
    let answer = view;
    const srv = createServer((q, a) => { asked.push(q.url); a.setHeader("content-type", "application/json"); a.end(J({ ok: true, v: "v1", rev: 1, book: answer })); });
    await new Promise((y) => srv.listen(0, "127.0.0.1", y));
    writeFileSync(file, J(view));
    const still = () => new Promise((y) => { const c = spawn(process.execPath, [join(REPO, "tools", "book-open.mjs"), "--check-still", file], { cwd: REPO, env: { ...process.env, NO_PROXY: "127.0.0.1", no_proxy: "127.0.0.1", SALT_BOOK_KEY: "k", SALT_BASE: "http://127.0.0.1:" + srv.address().port } }); let o = ""; c.stdout.on("data", (d) => o += d); c.stderr.on("data", (d) => o += d); c.on("close", (code) => y({ code, out: o.trim() })); });
    try {
      const quiet = await still(); answer = { ...view, sales: view.sales.map((x, i) => i ? x : { ...x, cash: 12345 }) };
      const tapped = await still();
      ok(quiet.code === 0 && tapped.code === 1 && /the Book moved while the run worked, so nothing is imported; dispatch again\. Keys: sales$/.test(tapped.out) && !/12345/.test(tapped.out) && asked.length === 2 && asked.every((u) => u === "/book/ledger?view=1"),
        "F10b a tap booked while the run worked refuses the import, by the key's name, and it is the Book's view that is read: " + J([quiet, tapped, asked]));
    } finally { srv.close(); }
  } finally { rmSync(dir, { recursive: true, force: true }); }

  /* the chain's step: after the export and its base check, the import before the one commit, and the export's own commit held for it */
  const wf = readFileSync(join(REPO, ".github", "workflows", "cloud-commit.yml"), "utf8"), steps = wf.split(/\n(?=      - name: )/);
  const named = (n) => steps.findIndex((x) => x.startsWith("      - name: " + n + "\n")), exp = named("Export the Book to git (the day's record)"), fix = named("Correct rows on the live Book"), dep = named("Deploy the statements site");
  const st = steps[fix] || "", order = ["book-open.mjs --check-base", 'book-fix.mjs --apply "$FIX_BOOK"', "node tools/ledger.mjs", "npm run build", "node tools/gate.mjs", 'book-open.mjs --check-still "$RUNNER_TEMP/exported-book.json"', "book-load.mjs --import", "git commit", "git push origin HEAD:master"].map((x) => st.indexOf(x));
  ok(exp >= 0 && fix > exp && fix < dep && order.every((x, i) => x > 0 && (!i || x > order[i - 1])) && /\n          set -euo pipefail\n/.test(st) && !/\n        continue-on-error/.test(st)
    && /\n        if: steps\.plan\.outputs\.export == '1' && inputs\.fix_book != ''\n/.test(st) && !/\$\{\{ inputs\.fix_book \}\}/.test(st.slice(st.indexOf("        run: |")))
    && /if \[ -n "\$\{FIX_BOOK:-\}" \]; then echo "The export is committed with the corrected rows, after the import\."; exit 0; fi\n          git add -A/.test(steps[exp] || "")
    && /!inputs\.export && !inputs\.fix_book && !inputs\.open_book/.test(wf),
    "F11 the chain corrects after the day's export and the base check, builds and gates before the import, commits once after it, and the early suite stands down for it: " + J({ exp, fix, dep, order }));
}
