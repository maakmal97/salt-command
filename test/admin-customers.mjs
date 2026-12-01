/* test/admin-customers.mjs: CUSTOMERS AS ROWS (the layout rework, 14 Oct 2026). Each check is red under its own mutation (test/admin-customers.mutations.json).
 *   A  an account row is a settings row (2 Nov 2026, his Customers canvas; Needs you's card from 25 Oct): its state and age, its one way as a lit ghost, its sum; the row's text is the tap
 *   B  a filter with no account in its state is dimmed and cannot be chosen (22 Nov 2026, the place head: the filters are the choices of a pull-down menu beside the find field)
 *   C  a guest link is one row: its address, QR and moves are inside a shut details, opened by its summary; a withdrawn link says so in a pill
 *   D  an associate's code is its own element beside its marks, its counts a ledger
 *   E  an account's card lists its loans with the date, what was lent, repaid and left, and Repayment opens Record's form with that loan chosen; their reward stands there */
import { richOwnerPage, byAct, enter } from "./maker-act.mjs";
const ISO = "2026-10-10T08:00:00.000Z";

export async function run({ ok, pageWork }) {
  const loans = [{ rid: "loan-0", party: "CX9-ZED", remaining: 1, form: "cash", direction: "in" }, { rid: "loan-1", party: "CX1-ZED", date: "2026-09-15", form: "cash", value: 500, repaid: 200, remaining: 300, direction: "out" },
    { rid: "loan-2", party: "CX2-ZED", remaining: 5, form: "cash", direction: "in" }];
  const p = await richOwnerPage({ pageWork,
    inputsAnswer: (j) => { j.catalog.loans = loans; j.catalog.parties = ["CX1-ZED", "CX2-ZED"]; j.catalog.rewards = [{ code: "CX1-ZED", held: 2, free: 1, associate: false, departed: false }]; return j; },
    assocAnswer: (j) => ({ ...j, products: [{ product: "salt", rows: [{ id: "CV5-BRN", founder: true, rank: 1, bought: 10, soldFor: 5, introduced: 2, onward: 3, referred: 2, share: 12 }] }] }) });
  try {
    const d = p.d; await p.work.quiet();
    enter(d, "customers", "accounts"); await p.work.quiet();
    /* 2 Nov 2026 (Customers on the canvas): an account is a settings row, its state the second line of its text, its way a lit ghost, its sum the row's value */
    const row = (u) => d.querySelector('#rlist [data-u="' + u + '"]');
    const cards = () => [...d.querySelectorAll("#rlist .arow[data-u]")], /* 16 Nov 2026, the move to Ambient (place H): an account is Ambient's row, its state the second line, its way a small pill in the trail */
    kindOf = (r) => ((r.querySelector(".amb-row__sub") || {}).textContent || "");
    const locked = cards().filter((r) => /^Locked/.test(kindOf(r)))[0];
    ok(!!locked && locked.tagName === "LI" && locked.classList.contains("amb-row") && locked.getAttribute("data-u") === locked.querySelector('[data-act="acct.open"]').getAttribute("data-key").slice(2)
      && locked.querySelectorAll(".amb-row__trail .amb-pill").length === 1 && /Send/.test(locked.querySelector(".amb-row__trail .amb-pill").textContent)
      && !locked.querySelector(".salt-pill") && !locked.querySelector('[data-act="acct.open-card"]') && !locked.classList.contains("salt-inbox-row"),
      "an account row is Ambient's row with its one Send pill and no Open: " + (locked && locked.textContent));
    const owes = cards().find((r) => /^Owed/.test(kindOf(r)));
    ok(!!owes && /RM [0-9]/.test((owes.querySelector(".amb-row__sub") || {}).textContent || "") && owes.querySelectorAll(".amb-row__trail .amb-pill").length === 1,
      "the owing account has Owed as its state and its sum as its value: " + (owes && owes.textContent));
    ok([...d.querySelectorAll('#afil button[data-f]')].find((b) => b.getAttribute("data-f") === "refund") === undefined, "no filter is offered for a state the filter list does not name");
    const quiet = cards().find((r) => /CX4-ZED/.test(r.textContent));
    ok(!!quiet && quiet.querySelectorAll(".amb-chip").length === 0 && quiet.querySelectorAll(".salt-pill").length === 0, "an account with nothing to say has no pill: " + (quiet && quiet.textContent));
    const none = d.querySelector('#afil button[data-f="none"]'), locks = d.querySelector('#afil button[data-f="locked"]');
    ok(!!none && none.getAttribute("aria-disabled") !== "true" && !!locks && locks.getAttribute("aria-disabled") !== "true" && none.classList.contains("amb-filter__opt") && !none.classList.contains("amb-segment__opt"),
      /* 22 Nov 2026 (the place head): the filters are the choices of a pull-down menu (#afil), no longer options of a segment */
      "a filter can be chosen while an account is in its state");

    const q = await richOwnerPage({ pageWork, sheetAnswer: (j) => ({ ...j, accounts: j.accounts.filter((a) => !a.locked && a.account !== false) }) });
    try { await q.work.quiet(); enter(q.d, "customers", "accounts"); await q.work.quiet();
      const f = (k) => q.d.querySelector('#afil button[data-f="' + k + '"]');
      ok(!!f("all") && f("all").getAttribute("aria-disabled") !== "true" && f("locked").getAttribute("aria-disabled") === "true" && f("none").getAttribute("aria-disabled") === "true" && f("owes").getAttribute("aria-disabled") !== "true" && !f("locked").hidden, "a filter for a state no account is in is dimmed and cannot be chosen, not hidden"); }
    finally { q.w.close(); }

    enter(d, "customers", "links"); await p.work.quiet();
    const g = d.querySelector('#glist .glpanel[data-link="s1"]'), off = d.querySelector('#glist .glpanel[data-link="r1"]');
    const gc = d.querySelector('#glist [data-glink="s1"]'), oc = d.querySelector('#glist [data-glink="r1"]');
    ok(!!g && !!gc && g.hidden && !g.open && gc.querySelector(".amb-row__main").getAttribute("aria-expanded") === "false" && !!g.querySelector(".amb-codeframe img") && !!byAct(g, "link.copy"),
      "a guest link is Ambient's row with its panel, holding the QR in the code frame and the moves, hidden until the row is tapped");
    ok(!!off && !!oc && oc.classList.contains("off") && /Withdrawn/.test(oc.querySelector(".amb-row__sub").textContent) && !/Withdrawn/.test(gc.querySelector(".amb-row__sub").textContent),
      "only a withdrawn link's row says Withdrawn in its second line and is dimmed");
    ok(d.querySelectorAll('#glist .glpanel:not([hidden])').length === 0, "no link panel is open until its row is tapped");

    enter(d, "customers", "associates"); await p.work.quiet();
    /* 01 Dec 2026: the code is its row's title with Founder under it, and the counts of resales and of people stand under the money they belong to */
    const card = d.querySelector("#clist table.amb-table tbody tr:not(.amb-table__group)");
    const under = (label) => { const c = card && [...card.querySelectorAll("td")].find((x) => x.getAttribute("data-label") === label); return c && c.querySelector(".amb-table__sub") && c.querySelector(".amb-table__sub").textContent; };
    ok(!!card && !!card.querySelector("th[scope=row] > .acode") && /Founder/.test(card.querySelector("th").textContent) && under("Sold") === "3 onward sales" && under("Brought in") === "2 people", "an associate's code stands beside its marks and its counts stand under their money in the table");

    enter(d, "customers", "accounts"); await p.work.quiet();
    const u = [...d.querySelectorAll("#rlist [data-u]")].find((r) => /CX1-ZED/.test(r.textContent));
    u.querySelector('[data-act="acct.open"]').click(); await p.work.quiet(); await p.work.quiet();
    /* 3 Nov 2026 (the account on Shop's grid): a loan is a row that opens Repayment: what was lent, the day under it, what is left at the right
       (what was repaid follows from the two, so the line fits one line at 390) */
    const box = d.querySelector(".oacct .abooks"), loanRows = box ? [...box.querySelectorAll(".aloan")] : [];
    ok(loanRows.length === 1 && loanRows[0].getAttribute("data-loan") === "loan-1" && /^Lent RM 500\.00/.test(loanRows[0].textContent) && /15 Sep 2026$/.test(loanRows[0].querySelector(".amb-setting__name").textContent)
      && loanRows[0].querySelector(".amb-setting__value").textContent === "RM 300.00 left",
    "the card lists this customer's loan only, with its date, what was lent, repaid and left: " + (box && box.textContent));
    ok(!!box && !!box.querySelector('[data-reward="CX1-ZED"]') && /^Reward2 units held, 1 unit free$/.test(box.querySelector('[data-reward="CX1-ZED"]').textContent), "their reward standing is on the card: " + (box && box.textContent));
    const go = loanRows[0].getAttribute("data-act") === "acct.repay" && loanRows[0].getAttribute("data-key") === "loan-1" ? loanRows[0] : null;
    go.click(); await p.work.quiet(); await p.work.quiet();
    const form = d.querySelector('#makerInputs [data-form="repayment"]'), pick = form && form.querySelector('[data-act="record.repay.loan"]');
    ok(!!form && !form.hidden && !!pick && pick.value === "loan-1", "Repayment opens Record's form with that loan chosen: " + (pick && pick.value));
  } catch (e) { ok(false, "a section stopped on an error: " + (e && e.stack)); } finally { p.w.close(); }
}
