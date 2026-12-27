/* test/loans-by-sales.mjs: LOANS ARE FOR ASSOCIATES AND PARTNERS, AND A CASH LOAN TO ONE IS CLEARED BY THEIR SALES. A loan in goods is repaid in goods. A cash loan out to an associate or a partner is repaid in cash, or cleared by the gross margin of their own and their
 * -R friends' orders, every book, paid in full on or after the loan's day and never before LOAN_SALES.since: three of margin for one owed. Each sale counts toward one
 * loan, oldest first. He takes what the margin has earned with one tap on Salt Admin (a repayment marked by "sales"), which moves no cash and is a cost of the loan.
 * Each check is red under its own mutation (test/loans-by-sales.mutations.json). Every code, day and figure is invented.
 *  A. the engine (engine/position.mjs)
 *   E1  who a loan may be with: an associate or a partner, never a -R account, a customer or nothing; the rule is three to one from the rule's day
 *   E2  what counts: own, -R and every book, paid in full, a rebate's part taken off; unpaid, part paid, cancelled, defaulted, goodwill, loyalty, reward, another party's and
 *       an unpriced row count nothing; a row with no cost is listed, not counted; earned, credit, left, what is still to sell and the share follow
 *   E3  from when: never before the rule's day, never before the loan's day; a sale counts on the day it was paid in full
 *   E4  each sale counts toward one loan, oldest first, each up to three times what it can still clear; a sale before a loan never reaches it
 *   E5  cash back lowers what a loan can take; a clearing already taken is no credit twice; a sale under cost takes margin off
 *   E6  a loan settled in cash takes nothing, one settled by sales keeps what it took; a goods loan, a loan in, an opening loan, a customer's or a -R account's is not reached
 *   E7  what a cash loan holds out of the till: what was lent less the cash back while open, only what their sales cleared once settled
 *   E8  a repayment by sales says so in its words and carries by "sales"; one in cash or in goods carries no such mark
 *   E9  a loss after a loan is full comes off what was over, never off the loan; a loss lands on the loan still filling; a loan with nothing to clear takes nothing
 *  B. the roads to the book
 *   M1  Salt Admin's repayment by sales queues within what is earned, and is refused over it, in the future, before their sales count, on a goods loan, on a customer's
 *       loan and with any other word
 *   M2  the forms are told what each cash loan's sales have earned, less what is waiting under Approve, and who a loan may be with
 *   G1  at admission, clearings already on their way are taken from the credit; a word other than sales, and a day before their sales count, are refused
 *   D1  the drafter drafts a clearing by sales in its own words, and skips one over what is earned, any other word, a goods loan, a loan with a customer and a day
 *       before their sales count
 *   F1  the fold: a loan with a customer is refused; a clearing writes its line marked by sales and settles with cash; two in one batch never take the credit twice;
 *       a goods loan, any other word and a day before their sales count are refused
 *  C. the Desk
 *   K1  the cash flow keeps what their sales cleared out of the till; the profit and loss and the month carry it as "Loans cleared by sales"; the associate's card carries
 *       each open cash loan as its day, what was lent, the cash back, what their sales cleared, what is owed and the share their sales cover, and nothing of the margin
 *   K2  the share goes down to a step of 5%, so their margin cannot be read back from it; one with an open loan and no row in the book gets a card of the
 *       loans alone, and each associate or partner with an open cash loan is named for one
 *  D. the two apps
 *   A1  Salt Admin's account card says what their sales have earned and offers Clear by their sales, which sends that amount by sales; a loan with no sales sends cash;
 *       Lend or borrow stands only for an associate or a partner, and the Loan form lists those alone; a loan's own row opens on Cash with Their sales' figure gone,
 *       and Paid with goes back to Cash once a clearing is sent
 *   C1  the Counter shows the associate each open loan as what is still owed and a bar of what their sales cover, rounded down, and what their sales cleared, and no
 *       margin; a partner's card of loans alone shows them under Your loan */
import E from "../engine/position.mjs";
import { makerLedgerInput, makerInputCatalog } from "../src/maker-inputs.js";
import { draftRow } from "../src/drafter.js";
import { frozenBook } from "./frozen.mjs";
import { richOwnerPage, byAct, openForm } from "./maker-act.mjs";
import { open as openCounter, ord, ago } from "./counter-b-kit.mjs";

const J = JSON.stringify;
const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const near = (a, b) => Math.abs(a - b) < 0.006;

/* the fixture: CZ8-LOAN an associate, CZ8-LOAN-R their friends' account, CZ7-PART a partner, CZ9-NOPE a customer */
const AS = "CZ8-LOAN", FR = "CZ8-LOAN-R", PA = "CZ7-PART", NO = "CZ9-NOPE";
const sale = (rid, customer, date, qty, total, cost, cash, patch = {}) => ({ rid, customer, date, product: "salt", qty, total, cost, cash, ...patch });
/* margin 120, 60 (oil, a friend's) and 60 (a rebate: 300 less 150 settled, 2 units less 1 at 90 a unit): 240 counted; the rest count nothing */
const SALES = () => [
  sale("s901", AS, "2026-12-22", 2, 300, 180, 300),
  sale("s902", FR, "2026-12-23", 1, 150, 90, 150, { product: "oil" }),
  sale("s903", AS, "2026-12-24", 2, 300, 180, 150, { rebate: true, settledRM: 150, rebateKg: 1 }),
  sale("s904", AS, "2026-12-20", 2, 300, 100, 300),                       /* paid before the rule's day */
  sale("s905", AS, "2026-12-22", 1, 200, 50, 0),                          /* unpaid */
  sale("s906", AS, "2026-12-22", 1, 200, 50, 100),                        /* part paid */
  sale("s907", AS, "2026-12-22", 1, 200, 50, 200, { cancelled: true }),
  sale("s908", AS, "2026-12-22", 1, 200, 50, 200, { defaulted: true }),
  sale("s909", AS, "2026-12-22", 1, 200, 50, 200, { goodwill: true }),
  sale("s910", AS, "2026-12-22", 1, 200, 50, 200, { loyal: true }),
  sale("s911", AS, "2026-12-22", 1, 200, 50, 200, { rewardOf: "s901" }),
  sale("s912", NO, "2026-12-22", 1, 200, 50, 200),                        /* another party's */
  sale("s913", AS, "2026-12-22", 1, null, 50, 200),                       /* no price */
  sale("s914", AS, "2026-12-22", 1, 200, null, 200)                       /* no cost yet: listed, not counted */
];
const cashLoan = (rid, patch = {}) => ({ rid, party: AS, direction: "out", form: "cash", product: null, valueKg: null, valueRM: 100, date: "2026-12-21", status: "open", repaid: [], ...patch });
const state = (loans, extra = {}) => ({ roster: [AS, FR, PA, NO], associates: [AS], partners: [PA], loans, ...extra });
const of = (book, rid) => E.loanSalesOf(book, rid) || {};

export async function run({ ok, pageWork }) {
  /* ---------------- A. the engine ---------------- */
  {
    const st = state([]);
    /* E1 */
    const who = [AS, PA, FR, NO, "", null, 7].map((c) => E.loanParty(st, c)), listed = E.loanParty({ associates: [FR], partners: [FR] }, FR);
    ok(J(who) === J([true, true, false, false, false, false, false]) && listed === false && J(E.LOAN_SALES) === J({ times: 3, since: "2026-12-21" }),
      "E1 a loan is with an associate or a partner, never a -R account (listed or not), a customer or nothing; three of margin for one owed from 21 Dec 2026: " + J([who, listed, E.LOAN_SALES]));
    /* E2 */
    const b2 = { state: state([cashLoan("l950")]), sales: SALES() };
    const x = of(b2, "l950");
    ok(x.from === "2026-12-21" && near(x.margin, 240) && J(x.rows) === J(["s901", "s902", "s903"]) && J(x.uncosted) === J(["s914"])
      && near(x.earned, 80) && near(x.untaken, 80) && near(x.owed, 100) && near(x.left, 20) && near(x.need, 60) && near(x.cleared, 0.8) && x.cap === 300 && x.times === 3,
      "E2 own, friends' and every book's orders paid in full count, a rebate's part off; the rest count nothing; no cost is listed; 240 of margin earns 80 of 100, 60 more to sell: " + J(x));
    /* E3 */
    const old = { state: state([cashLoan("l950", { date: "2026-11-17", valueRM: 200 })]), sales: [...SALES(), sale("s915", AS, "2026-12-19", 1, 150, 60, 150, { paidOn: "2026-12-22" })] };
    const later = { state: state([cashLoan("l950", { date: "2026-12-23" })]), sales: SALES() };
    const xo = of(old, "l950"), xl = of(later, "l950");
    ok(xo.from === "2026-12-21" && near(xo.margin, 330) && xo.rows.includes("s915") && !xo.rows.includes("s904")
      && xl.from === "2026-12-23" && near(xl.margin, 120) && J(xl.rows) === J(["s902", "s903"]),
      "E3 a loan from before the rule counts from 21 Dec, an order paid in full on or after it counts though placed before; a later loan counts from its own day: " + J([xo.from, xo.margin, xo.rows, xl.from, xl.margin, xl.rows]));
    /* E4 */
    /* a: 360 of margin on 22 Dec fills l950's 300 and its 60 left never reaches l951, lent on the 24th; b: 240 on 22 Dec leaves l950 room for 60 of the 90 on the 25th */
    const two = () => state([cashLoan("l951", { valueRM: 50, date: "2026-12-24" }), cashLoan("l950")]);
    const b4 = { state: two(), sales: [sale("sA", AS, "2026-12-22", 2, 600, 240, 600), sale("sB", AS, "2026-12-25", 1, 150, 60, 150)] };
    const b4b = { state: two(), sales: [sale("sC", AS, "2026-12-22", 2, 480, 240, 480), sale("sB", AS, "2026-12-25", 1, 150, 60, 150)] };
    const a = of(b4, "l950"), c = of(b4, "l951"), ab = of(b4b, "l950"), cb = of(b4b, "l951");
    ok(near(a.margin, 300) && near(a.earned, 100) && near(a.untaken, 100) && a.cleared === 1 && J(a.rows) === J(["sA"])
      && near(c.margin, 90) && near(c.earned, 30) && near(c.left, 20) && J(c.rows) === J(["sB"])
      && near(ab.margin, 300) && J(ab.rows) === J(["sC", "sB"]) && near(cb.margin, 30) && near(cb.earned, 10) && J(cb.rows) === J(["sB"]),
      "E4 the oldest loan takes first, up to three times what it can clear; a sale before a loan never reaches it, a later one goes to the oldest loan with room: " + J([a, c, ab, cb]));
    /* E5 */
    const part = cashLoan("l950", { repaid: [{ date: "2026-12-22", rm: 40 }, { date: "2026-12-23", rm: 10, by: "sales" }] });
    const full = of({ state: state([part]), sales: SALES() }, "l950");
    const one = of({ state: state([part]), sales: SALES().slice(0, 1) }, "l950");
    const under = of({ state: state([cashLoan("l950")]), sales: [...SALES(), sale("s916", AS, "2026-12-25", 1, 50, 90, 50)] }, "l950");
    ok(full.cap === 180 && near(full.margin, 180) && near(full.earned, 60) && near(full.taken, 10) && near(full.owed, 50) && near(full.untaken, 50) && full.left === 0 && full.cleared === 1
      && near(one.earned, 40) && near(one.untaken, 30) && near(one.left, 20) && near(one.need, 60) && near(one.cleared, 0.6)
      && near(under.margin, 200) && under.earned === 66.66 && under.need === 100.02,
      "E5 40 back in cash leaves 180 of margin to take; 10 already cleared by sales is no credit twice; a sale under cost takes margin off; earned rounds down to the cent: " + J([full, one, under.margin, under.earned, under.need]));
    /* E6 */
    const b6 = { state: state([cashLoan("l950"), cashLoan("l949", { valueRM: 50, status: "settled", repaid: [{ rm: 50 }] }),
      cashLoan("l948", { valueRM: 50, status: "settled", repaid: [{ rm: 30 }, { rm: 20, by: "sales" }] })]), sales: SALES() };
    const s48 = of(b6, "l948"), s49 = of(b6, "l949"), s50 = of(b6, "l950");
    const from = [cashLoan("x", { form: "salt", valueKg: 2, valueRM: null }), cashLoan("x", { direction: "in" }), cashLoan("x", { preOpening: true }),
      cashLoan("x", { party: NO }), cashLoan("x", { party: FR }), cashLoan("x", { date: "21 Dec" }), cashLoan("x", { party: PA })].map((l) => E.loanSalesFrom(l, b6.state));
    ok(near(s48.margin, 60) && s48.untaken === 0 && s49.margin === 0 && s49.cap === 0 && near(s50.margin, 180) && near(s50.earned, 60)
      && J(from) === J([null, null, null, null, null, null, "2026-12-21"]),
      "E6 a loan settled in cash takes nothing, one settled by sales keeps the margin it took; goods, a loan in, an opening loan, a customer's, a -R account's or a bad day is not reached, a partner's is: " + J([s48, s49, s50.margin, from]));
    /* E7 */
    const outs = [cashLoan("x", { repaid: [{ rm: 40 }, { rm: 10, by: "sales" }] }), cashLoan("x", { status: "settled", repaid: [{ rm: 90 }, { rm: 10, by: "sales" }] }),
      cashLoan("x", { status: "settled", repaid: [{ rm: 100 }] }), cashLoan("x", { form: "salt", valueKg: 2, valueRM: null })].map(E.loanCashOut);
    const split = E.loanRepaid(cashLoan("x", { repaid: [{ rm: 40 }, { rm: 10, by: "sales" }, { kg: 1 }] }));
    ok(J(outs) === J([60, 10, 0, 0]) && J(split) === J({ cash: 40, sales: 10 }),
      "E7 an open cash loan holds out what was lent less the cash back; a settled one only what their sales cleared; goods hold no cash: " + J([outs, split]));
    /* E8 */
    const loan = { rid: "l950", party: AS, direction: "out" };
    const rep = (form, by) => E.repaymentEntry({ at: "2026-12-22T01:00:00.000Z", loan, party: AS, date: "2026-12-22", form, product: "salt", amount: 50, by });
    const bs = rep("cash", "sales"), bc = rep("cash", null), bg = rep("salt", "sales");
    ok(bs.payload.by === "sales" && bs.raw === "Cleared 50 of loan l950 by the sales of CZ8-LOAN on 2026-12-22" && bs.total === 50 && bs.qty === null && bs.payload.rm === 50
      && !("by" in bc.payload) && bc.raw === "Repaid 50 by CZ8-LOAN against loan l950 on 2026-12-22" && !("by" in bg.payload) && bg.payload.kg === 50,
      "E8 a clearing by sales says so and carries by sales; cash and goods carry no mark: " + J([bs.raw, bs.payload, bc.raw, bg.payload]));
    /* E9: 400 of margin on 22 Dec fills l950's 300, a loss of 50 on the 23rd comes off the 100 over; with l955 beside it, the 100 over goes to l955 and the loss off it;
       a loan settled in cash dated first takes nothing, the loss included */
    const big = sale("sX", AS, "2026-12-22", 2, 500, 100, 500), loss = sale("sL", AS, "2026-12-23", 1, 50, 100, 50);
    const a9 = of({ state: state([cashLoan("l950")]), sales: [big, loss] }, "l950");
    const b9s = { state: state([cashLoan("l950"), cashLoan("l955", { valueRM: 50 })]), sales: [big, loss] }, b950 = of(b9s, "l950"), b955 = of(b9s, "l955");
    const c9s = { state: state([cashLoan("l940", { valueRM: 50, status: "settled", repaid: [{ rm: 50 }] }), cashLoan("l950")]), sales: [sale("sY", AS, "2026-12-22", 1, 200, 100, 200), loss] };
    const c940 = of(c9s, "l940"), c950 = of(c9s, "l950");
    const d9 = of({ state: state([cashLoan("l950")]), sales: [sale("sZ", AS, "2026-12-22", 1, 400, 100, 400), loss] }, "l950");   /* filled to the whole number, then a loss */
    ok(near(a9.margin, 300) && a9.cleared === 1 && J(a9.rows) === J(["sX"]) && near(b950.margin, 300) && near(b955.margin, 50) && J(b955.rows) === J(["sX", "sL"])
      && c940.margin === 0 && J(c940.rows) === J([]) && near(c950.margin, 50) && J(c950.rows) === J(["sY", "sL"]) && near(d9.margin, 300) && J(d9.rows) === J(["sZ"]),
      "E9 a loss after a loan is full comes off what was over, never off the loan; it lands on the loan still filling; a loan with nothing to clear takes nothing: " + J([a9, b950.margin, b955, c940, c950, d9]));
  }

  /* ---------------- B. the roads to the book ---------------- */
  const today = E.klDayOf(new Date(E.now()).toISOString());
  const mbook = () => ({
    version: 1, sales: SALES(), purchases: [],
    state: {
      PRODUCTS: { salt: { name: "salt" }, oil: { name: "oil" } }, ...state([cashLoan("l950"),
        { rid: "l952", party: AS, direction: "out", form: "salt", product: "salt", valueKg: 2, valueRM: null, date: "2026-12-21", status: "open", repaid: [] },
        cashLoan("l953", { party: NO, date: "2026-11-01" })]),
      TIER_OF: {}, REWARD: { stated: {} }, PROD_OPENING: { salt: { qty: 0, costPerKg: null } }, PEOPLE: { departed: [] }
    },
    pricing: { byProduct: { salt: { stockCost: 40, inputs: { policy: { tierRule: { drift: true } } } }, oil: { stockCost: 8, inputs: { policy: { tierRule: { fixed: true } } } } } }
  });
  {
    /* M1 */
    const at = "2026-12-22T01:00:00.000Z";
    const rp = (patch) => makerLedgerInput("repay", { at, loan: "l950", date: today, amount: 50, by: "sales", ...patch }, mbook());
    const good = rp({}), whole = rp({ amount: 80 }), over = rp({ amount: 80.5 }), ahead = rp({ date: "2099-01-01" }), early = rp({ date: "2026-12-20" }), goods = rp({ loan: "l952", amount: 1 }),
      theirs = rp({ loan: "l953" }), word = rp({ by: "cash" }), extra = makerLedgerInput("repay", { at, loan: "l950", date: today, amount: 50, by: "sales", note: "x" }, mbook()),
      plain = rp({ by: undefined });
    const said = { over: over.error, ahead: ahead.error, early: early.error, goods: goods.error, theirs: theirs.error, word: word.error, extra: extra.error };
    ok(good.entry && good.entry.payload.by === "sales" && good.entry.payload.rm === 50 && good.entry.payload.loan === "l950" && /^Cleared 50 of loan l950 by the sales of CZ8-LOAN/.test(good.entry.raw)
      && whole.entry && whole.entry.payload.rm === 80
      && said.over === "Their sales have earned 80.00 toward this loan so far." && said.ahead === "A clearing by sales is dated today or earlier."
      && said.early === "A clearing by sales is dated on or after 2026-12-21, the day their sales start to count."
      && said.goods === "Only a cash loan to an associate or a partner is cleared by their sales." && said.theirs === "Only a cash loan to an associate or a partner is cleared by their sales."
      && /and by sales where their sales clear it/.test(said.word || "") && /and by sales where their sales clear it/.test(said.extra || "")
      && plain.error && /timestamp, loan id, date and amount/.test(plain.error),
      "M1 a clearing by sales queues up to what is earned and is refused over it, in the future, before their sales count, on a goods loan, on a customer's loan and with any other word: " + J([good.entry && good.entry.payload, said, plain.error]));
    /* M2 */
    const waiting = [{ at: "2026-12-22T00:00:01.000Z", payload: { mode: "repay", loan: "l950", rm: 30, by: "sales" } }, { at: "2026-12-22T00:00:02.000Z", payload: { mode: "repay", loan: "l950", rm: 5 } }];
    const cat = makerInputCatalog(mbook(), {}, waiting, []);
    const l950 = (cat.loans || []).find((l) => l.rid === "l950"), l952 = (cat.loans || []).find((l) => l.rid === "l952"), l953 = (cat.loans || []).find((l) => l.rid === "l953");
    ok(!cat.error && l950 && l950.sales && l950.sales.credit === 80 && l950.sales.free === 50 && l950.sales.need === 60 && l950.sales.left === 20 && l950.sales.times === 3
      && l950.sales.rows === 3 && l950.sales.uncosted === 1 && near(l950.sales.margin, 240) && l950.sales.from === "2026-12-21"
      && l952 && !("sales" in l952) && l953 && !("sales" in l953) && J(cat.loanParties) === J([AS, PA]),
      "M2 the forms are told each cash loan's earned credit, less clearings waiting under Approve, and who a loan may be with: " + J([cat.error, l950 && l950.sales, l952, cat.loanParties]));
    /* G1 */
    const entry = (rm, by, at2 = at) => ({ at: at2, payload: { mode: "repay", loan: "l950", rm, kg: null, by } });
    const desk = { state: mbook().state, sales: SALES() };
    const g = { alone: E.entryReservationFault(entry(80, "sales"), [], desk), held: E.entryReservationFault(entry(50, "sales"), [entry(40, "sales", "2026-12-22T00:00:09.000Z")], desk),
      cashOnWay: E.entryReservationFault(entry(50, "sales"), [entry(40, null, "2026-12-22T00:00:09.000Z")], desk), self: E.entryReservationFault(entry(50, "sales"), [entry(50, "sales")], desk),
      word: E.entryReservationFault(entry(10, "cash"), [], desk), goods: E.entryReservationFault({ at, payload: { mode: "repay", loan: "l952", kg: 1, by: "sales" } }, [], desk),
      early: E.entryReservationFault({ at, payload: { mode: "repay", loan: "l950", rm: 10, kg: null, by: "sales", date: "2026-12-20" } }, [], desk),
      onDay: E.entryReservationFault({ at, payload: { mode: "repay", loan: "l950", rm: 10, kg: null, by: "sales", date: "2026-12-21" } }, [], desk) };
    ok(g.alone === "" && g.held === "This clears 50 against 40 their sales have earned after clearings already on their way." && g.cashOnWay === "" && g.self === ""
      && g.word === "A repayment is in cash or goods, or cleared by their sales." && g.goods === "Only a cash loan to an associate or a partner is cleared by their sales."
      && g.early === "A clearing by their sales is dated on or after 2026-12-21, the day their sales start to count." && g.onDay === "",
      "G1 at admission a clearing takes the credit less clearings on their way, never itself; cash on its way takes none of it; another word, a goods loan and a day before their sales count are refused: " + J(g));
    /* D1 */
    const dr = (pay) => draftRow({ at, payload: { mode: "repay", loan: "l950", date: "2026-12-25", ...pay } }, { state: mbook().state, sales: SALES() });
    const d = dr({ rm: 50, by: "sales" }), dOver = dr({ rm: 81, by: "sales" }), dWord = dr({ rm: 10, by: "cash" }), dCash = dr({ rm: 10 }), dGoods = dr({ loan: "l952", kg: 1, by: "sales" }), dEarly = dr({ rm: 10, by: "sales", date: "2026-12-20" });
    const dLoan = draftRow({ at, payload: { mode: "loan", party: NO, direction: "out", form: "cash", rm: 100, date: "2026-12-25" } }, { state: mbook().state, sales: [] });
    ok(d.collection === "repayment" && d.row.by === "sales" && d.row.rm === 50 && d.row.left === 50 && !d.row.settles
      && d.reasoning === "CZ8-LOAN's sales clear 50.00 of the loan of 2026-12-21, from 80.00 their margin has earned at 3 to 1, leaving 50.00 owing. It moves no cash: the amount cleared is a cost of the loan."
      && dOver.skip === "this clears 81 by sales against 80 their sales have earned on l950" && dWord.skip === "a repayment is in cash or goods, or cleared by their sales"
      && dGoods.skip === "loan l952 is not a cash loan to an associate or a partner, so their sales cannot clear it"
      && dEarly.skip === "this clears loan l950 by sales on 2026-12-20, before 2026-12-21, the day their sales start to count"
      && dCash.collection === "repayment" && !("by" in dCash.row) && dLoan.skip === "CZ9-NOPE is not an associate or a partner; loans are for associates and partners only",
      "D1 the drafter drafts a clearing by sales in its own words and skips one over what is earned, another word, a goods loan, a loan with a customer and a day before their sales count: " + J([d.row, d.reasoning, dOver.skip, dWord.skip, dGoods.skip, dEarly.skip, dLoan.skip]));
  }
  {
    /* F1 */
    const ENG = await import("../engine/apply.mjs");
    const FOLD = await import("../tools/fold.mjs");
    const { nextRid } = await import("../tools/rid.mjs"), { sortBook } = await import("../tools/sort-ledger.mjs");
    const ctx = Object.assign(Object.create(FOLD.planCtx), { nextRid, sortBook });
    const fb = () => {
      const bk = frozenBook();
      bk.roster = bk.roster.concat([AS, FR, NO]); bk.associates = bk.associates.concat([AS]);
      bk.loans = bk.loans.concat([cashLoan("l950"), { rid: "l952", party: AS, direction: "out", form: "salt", product: "salt", valueKg: 2, valueRM: null, date: "2026-12-21", status: "open", repaid: [] }]);
      bk.sales = bk.sales.concat(SALES()); return bk;
    };
    const clr = (id, rm, patch = {}) => ({ id, status: "approved", collection: "repayment",
      row: { loan: "l950", party: AS, direction: "out", form: "cash", date: "2026-12-25", kg: null, rm, left: 0, settles: false, product: null, note: null, by: "sales", ...patch } });
    const go = (rows) => ENG.applyBatch(fb(), { ok: true, count: rows.length, approved: rows }, { version: "v9999", rows: Object.fromEntries(rows.map((r) => [r.id, { note: "note " + r.id }])) }, ctx);
    const loanOf = (r) => r.ok ? r.book.loans.find((l) => l.rid === "l950") : null;
    const lent = go([{ id: "2026-12-25T01", status: "approved", collection: "loan", row: { party: NO, direction: "out", form: "cash", product: null, valueKg: null, valueRM: 100, date: "2026-12-25", status: "open" } }]);
    const one = go([clr("2026-12-25T01", 60)]);
    const twice = go([clr("2026-12-25T01", 60), clr("2026-12-25T02", 30)]);
    const settle = go([clr("2026-12-25T01", 80), clr("2026-12-25T02", 20, { by: undefined })]);
    const goods = go([clr("2026-12-25T01", null, { loan: "l952", form: "salt", kg: 1 })]);
    const word = go([clr("2026-12-25T01", 10, { by: "cash" })]);
    const early = go([clr("2026-12-25T01", 10, { date: "2026-12-20" })]);
    const l1 = loanOf(one), ls = loanOf(settle);
    ok(!lent.ok && /CZ9-NOPE is not an associate or a partner; loans are for associates and partners only/.test(J(lent.problems))
      && l1 && J(l1.repaid.at(-1)) === J({ date: "2026-12-25", rm: 60, by: "sales" }) && l1.status === "open"
      && !twice.ok && /This clears 30 against 20 their sales have earned after clearings already on their way[.]/.test(J(twice.problems))
      && ls && ls.status === "settled" && J(ls.repaid.slice(-2)) === J([{ date: "2026-12-25", rm: 80, by: "sales" }, { date: "2026-12-25", rm: 20 }])
      && !goods.ok && /Only a cash loan to an associate or a partner is cleared by their sales[.]/.test(J(goods.problems))
      && !word.ok && /a repayment is in cash or goods, or cleared by sales; cash is neither/.test(J(word.problems))
      && !early.ok && /A clearing by their sales is dated on or after 2026-12-21, the day their sales start to count[.]/.test(J(early.problems)),
      "F1 the fold refuses a loan with a customer, writes a clearing marked by sales, settles it with cash, never takes the credit twice in a batch, and refuses a goods loan, another word or a day before their sales count: "
      + J({ lent: lent.problems, one: l1 && l1.repaid, twice: twice.problems, settle: ls && [ls.status, ls.repaid], goods: goods.problems, word: word.problems, early: early.problems }));
  }

  /* ---------------- C. the Desk ---------------- */
  {
    /* K1 */
    const { openMaster } = await import("../tools/payload.mjs");
    const { associateCard, CARD_LOAN_FIELDS, loanCardParties } = await import("../tools/book.mjs");
    const { w } = await openMaster();
    const rd = (e) => JSON.parse(String(w.eval("JSON.stringify(" + e + ")")));
    const LOAN = (patch) => J({ rid: "l990", date: "2026-12-21", party: "CZ8-LOAN", direction: "out", form: "cash", valueKg: null, valueRM: 100, status: "open", repaid: [], ...patch });
    const net = (loan) => rd("(function(){queue=[];applyOverlay();loans.length=0;" + (loan ? "loans.push(" + loan + ");" : "") + "return cashFlow().net;})()");
    const base = net(null);
    const settledCash = net(LOAN({ status: "settled", repaid: [{ date: "2026-12-22", rm: 100 }] }));
    const settledSales = net(LOAN({ status: "settled", repaid: [{ date: "2026-12-22", rm: 60 }, { date: "2026-12-23", rm: 40, by: "sales" }] }));
    const openSales = net(LOAN({ repaid: [{ date: "2026-12-23", rm: 30, by: "sales" }] }));
    const pl = rd("(function(){loans.length=0;loans.push(" + LOAN({ status: "settled", repaid: [{ date: "2026-12-22", rm: 60 }, { date: "2026-12-23", rm: 40, by: "sales" }] }) + ");"
      + "var p=ifrsPL(DEFAULT_PROD);loans.length=0;var q=ifrsPL(DEFAULT_PROD);loans.push(" + LOAN({ status: "settled", repaid: [{ date: "2026-12-22", rm: 60 }, { date: "2026-12-23", rm: 40, by: "sales" }] }) + ");"
      + "var m=finRows().filter(function(r){return r[0]==='2026-12';})[0];return {clr:p.loanClr,opex:+(p.opex-q.opex).toFixed(2),month:m?m[1].loanClr:null,tab:/Loans cleared by sales/.test(tabFinancials())};})()");
    const code = rd("associates.filter(function(a){return typeof a==='string'&&!/-R$/.test(a);})");
    let card = null, who = null;
    w.eval("loans.length=0;");
    for (const c of code) {
      w.eval("loans.length=0;loans.push(" + LOAN({ party: c, date: "2099-01-01", repaid: [{ date: "2099-01-02", rm: 20 }] }) + ");");
      card = associateCard(w, c); if (card) { who = c; break; }
    }
    const cl = card && card.loans;
    ok(near(base - settledCash, 0) && near(base - settledSales, 40) && near(base - openSales, 100)
      && pl.clr === 40 && pl.opex === 40 && pl.month === 40 && pl.tab === true
      && !!cl && cl.length === 1 && J(Object.keys(cl[0])) === J(CARD_LOAN_FIELDS) && J(cl[0]) === J({ date: "2099-01-01", lent: 100, back: 20, bySales: 0, owed: 80, cleared: 0 })
      && !/share|star|rank|margin|profit|floor|cogs|toNext/i.test(J(cl)),
      "K1 the cash flow keeps what their sales cleared out of the till and a cash loan open whole; the profit and loss and its month carry it as Loans cleared by sales; "
      + "the associate's card carries the open loan as day, lent, back, what sales cleared, owed and the share, no margin: " + J({ base, settledCash, settledSales, openSales, pl, who, cl }));
    /* K2: the Desk's reading stood in for, so the share and the loans alone are read as the card makes them: 0.4075 goes down to 0.4, 0.9999 to 0.95, 1 stays 1 */
    w.eval("var __lsa=loanSalesAll;loanSalesAll=function(){ return [{party:" + J(who) + ",settled:false,date:'2026-12-21',lent:175,cash:32,taken:0,owed:143,cleared:0.4075},"
      + "{party:'CZ7-PART',settled:false,date:'2026-12-22',lent:100,cash:20,taken:30,owed:50,cleared:0.9999},{party:'CZ7-PART',settled:false,date:'2026-12-23',lent:10,cash:0,taken:0,owed:10,cleared:1},"
      + "{party:'CZ6-DONE',settled:true,date:'2026-12-01',lent:50,cash:50,taken:0,owed:0,cleared:1}]; };");
    let k2;
    try {
      const mine = associateCard(w, who), part = associateCard(w, "CZ7-PART"), done = associateCard(w, "CZ6-DONE");
      k2 = { mine: mine && mine.loans, products: mine && mine.products.length, part: part && { products: part.products, loans: part.loans }, done, names: loanCardParties(w) };
    } finally { w.eval("loanSalesAll=__lsa;"); }
    ok(J(k2.mine) === J([{ date: "2026-12-21", lent: 175, back: 32, bySales: 0, owed: 143, cleared: 0.4 }]) && k2.products > 0
      && J(k2.part) === J({ products: [], loans: [{ date: "2026-12-22", lent: 100, back: 20, bySales: 30, owed: 50, cleared: 0.95 }, { date: "2026-12-23", lent: 10, back: 0, bySales: 0, owed: 10, cleared: 1 }] })
      && k2.done === null && J(k2.names) === J([who, "CZ7-PART"]),
      "K2 the share goes down to a step of 5%; one with an open loan and no row in the book gets a card of the loans alone, a settled loan none; each with an open loan is named for one: " + J(k2));
  }

  /* ---------------- D. the two apps ---------------- */
  {
    /* A1: the fixture's account abcd-efgh is CX1-ZED; loan-1 a cash loan to it whose sales have earned 80 of 100, 20 of it waiting under Approve, loan-2 one with no sales */
    const SALESVIEW = { times: 3, from: "2026-12-21", margin: 240, earned: 80, taken: 0, credit: 80, free: 60, left: 20, need: 60, cleared: 0.8, rows: 3, uncosted: 1 };
    const p = await richOwnerPage({ pageWork, probe: true,
      inputsAnswer: (j) => { Object.assign(j.catalog, { loanParties: ["AX1-ZED"], loans: [
        { rid: "loan-1", party: "CX1-ZED", date: "2026-12-21", product: "salt", form: "cash", value: 100, repaid: 0, remaining: 100, direction: "out", sales: SALESVIEW },
        { rid: "loan-2", party: "CX1-ZED", date: "2026-12-01", product: "salt", form: "cash", value: 50, repaid: 0, remaining: 50, direction: "out" }] }); return j; } });
    try {
      await p.work.quiet();
      const card = await openForm(p, "repayment", { loan: "loan-2" }).then(() => p.d.getElementById("aopen")).catch(() => null);
      const sl = card && card.querySelector('[data-loan-sales="loan-1"]'), clear = card && byAct(card, "acct.loan-clear");
      const s1 = { line: t(sl), clear: t(clear), clears: card ? card.querySelectorAll('[data-act="acct.loan-clear"]').length : -1, lend: !!(card && byAct(card, "acct.loan")),
        noSales: !!(card && card.querySelector('[data-loan-sales="loan-2"]')) };
      const form = p.d.querySelector('#makerInputs [data-form="repayment"]');
      const f = (a) => form && form.querySelector('[data-act="record.repay.' + a + '"]');
      const byBox = form && f("by") && (f("by").closest('[role="radiogroup"],.amb-segment,.mtiles,fieldset') || f("by").parentElement);
      const sent = () => p.posts.filter((x) => x.route === "/all/maker/inputs/repay").map((x) => x.body);
      /* loan-2 was opened from its row: no Paid with, and the Send is cash */
      const cashHidden = !!byBox && !!byBox.closest("[hidden]");
      if (f("amount")) f("amount").value = "10";
      if (f("send")) { f("send").click(); await p.work.quiet(); }
      const cashSent = sent()[0];
      /* Clear by their sales on loan-1 */
      if (clear) { clear.click(); await p.work.quiet(); }
      const pressed = form && form.querySelector('[data-act="record.repay.by"][data-value="sales"]');
      const s2 = { loan: f("loan") && f("loan").value, amount: f("amount") && f("amount").value, date: f("date") && f("date").value, shown: !!byBox && !byBox.closest("[hidden]"),
        pressed: pressed && (pressed.getAttribute("aria-pressed") || pressed.getAttribute("aria-checked")), hint: t(form && form.querySelector(".repay-sales")) };
      /* loan-1's own row now: Cash, and Their sales' figure gone; then Clear again */
      const row1 = card && byAct(card, "acct.repay", "loan-1");
      if (row1) { row1.click(); await p.work.quiet(); }
      const byOn = () => { const on = form && form.querySelector('[data-act="record.repay.by"][aria-pressed="true"]'); return on && on.getAttribute("data-value"); };
      const s3 = { loan: f("loan") && f("loan").value, on: byOn(), amount: f("amount") && f("amount").value };
      if (clear) { clear.click(); await p.work.quiet(); }
      const s4 = { on: byOn(), amount: f("amount") && f("amount").value };
      if (f("send")) { f("send").click(); await p.work.quiet(); }
      const salesSent = sent()[1], status = t(form && form.querySelector('[role="status"]')), after = byOn();
      /* the Loan form lists associates and partners alone */
      const who = p.d.querySelector('#makerInputs [data-act="record.loan.party"]');
      const whoList = who ? [...who.options].map((o) => o.value).filter(Boolean) : null;
      ok(/^Their sales ?80[.]00 of 100[.]00 earned$/.test(s1.line) && s1.clear === "Clear 60.00 by their sales" && s1.clears === 1 && !s1.lend && !s1.noSales
        && cashHidden && cashSent && J(Object.keys(cashSent)) === J(["at", "loan", "date", "amount"]) && cashSent.loan === "loan-2"
        && s2.loan === "loan-1" && s2.amount === "60" && s2.shown && s2.pressed === "true"
        && /have earned 80[.]00 toward it [(]240[.]00 margin, 3 to 1[)], 20[.]00 of that waiting under Approve[.] 60[.]00 more margin clears the rest[.] 1 paid order has no cost yet and counts when costed[.]/.test(s2.hint)
        && salesSent && J(Object.keys(salesSent)) === J(["at", "loan", "date", "amount", "by"]) && salesSent.loan === "loan-1" && salesSent.amount === 60 && salesSent.by === "sales" && salesSent.date === s2.date
        && status === "Sent. Their sales clear it once it is approved." && J(whoList) === J(["AX1-ZED"])
        && s3.loan === "loan-1" && s3.on === "cash" && s3.amount === "" && s4.on === "sales" && s4.amount === "60" && after === "cash",
        "A1 the account card says what their sales earned and offers Clear by their sales, which sends what is free by sales; a loan with no sales sends cash; Lend or borrow and the Loan form's Who are associates and partners alone; "
        + "a loan's own row opens on Cash with the figure gone, and Paid with goes back to Cash once a clearing is sent: "
        + J({ s1, cashHidden, cashSent, s2, s3, s4, salesSent, status, after, whoList }));
    } finally { p.close && p.close(); }
  }
  {
    /* C1 */
    const C = await openCounter({ ok, pageWork, assoc: true, orders: [ord("lb1", "acknowledged", ago(2))],
      card: { at: ago(1), products: [{ product: "salt", reward: null, summary: { bought: 0, soldFor: 0, onward: 0, introduced: 0, referred: 0 }, lines: [] }],
        loans: [{ date: "2026-12-21", lent: 175, back: 32, bySales: 0, owed: 143, cleared: 0.4075 }, { date: "2026-12-01", lent: 50, back: 50, bySales: 0, owed: 0, cleared: 1 },
          { date: "2026-12-10", lent: 100, back: 20, bySales: 30, owed: 50, cleared: 0.999 }] } });
    try {
      const rows = [...C.d.querySelectorAll("#hReward [data-loan-card]")];
      const r = rows[0], m = r && r.querySelector("progress.amb-meter"), r2 = rows[1];
      const c1 = { two: r2 && [t(r2.querySelector(".amb-row__sub")), t(r2.querySelector(".amb-row__amount"))], n: rows.length, day: r && r.getAttribute("data-loan-card"), title: t(r && r.querySelector(".amb-row__title")), sub: t(r && r.querySelector(".amb-row__sub")),
        pc: t(r && r.querySelector(".amb-row__amount")), fill: m ? String(m.value) : "", aria: m && m.getAttribute("aria-label"), text: t(C.d.querySelector("#hReward")) };
      ok(c1.n === 2 && c1.day === "2026-12-21" && /Loan: 143(\.00)? still owed/.test(c1.title) && /Lent 175(\.00)? on .*, 32(\.00)? paid back[.] Your sales clear it as they are paid[.]/.test(c1.sub)
        && c1.pc === "40%" && c1.fill === "40" && c1.aria === "Your sales cover 40% of what is still owed" && !/margin|profit|cost/i.test(c1.text)
        && !!c1.two && /^Lent 100(\.00)? on .*, 20(\.00)? paid back and 30(\.00)? cleared by your sales[.] Your sales clear it as they are paid[.]$/.test(c1.two[0]) && c1.two[1] === "99%",
        "C1 the Counter shows the associate an open loan as what is still owed and a bar of the share their sales cover, rounded down, what their sales cleared, a settled one not at all, and no margin: " + J(c1));
    } finally { C.close(); }
  }
  {
    /* C1b: a partner's card holds loans alone, no reward */
    const C = await openCounter({ ok, pageWork, assoc: false, orders: [ord("lb2", "acknowledged", ago(2))],
      card: { at: ago(1), products: [], loans: [{ date: "2026-12-21", lent: 60, back: 0, bySales: 0, owed: 60, cleared: 0.25 }] } });
    try {
      const box = C.d.querySelector("#hReward"), rows = box ? [...box.querySelectorAll("[data-loan-card]")] : [];
      const c1b = { n: rows.length, head: t(box && box.querySelector("h2, h3, .amb-section")), pc: t(rows[0] && rows[0].querySelector(".amb-row__amount")) };
      ok(c1b.n === 1 && c1b.head === "Your loan" && c1b.pc === "25%",
        "C1 a partner's card of loans alone shows each open loan under Your loan: " + J(c1b));
    } finally { C.close(); }
  }
}
