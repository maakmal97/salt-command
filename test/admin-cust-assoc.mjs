/* test/admin-cust-assoc.mjs: SALT ADMIN CUSTOMERS, P7, ASSOCIATES (26 Oct 2026; canvas Salt Admin Customers; 01 Dec 2026 the associates are one table, a tbody a book,
 * test/admin-assoc-table.mjs holds the rules of that table). Each check is red under its own mutation (test/admin-cust-assoc.mutations.json):
 *   1  a book is its group row, its name and how many associates, no other word for it
 *   2  an associate's row: Bought, Sold and Brought in right-aligned, the reward on a tiered book the system's Meter (units left, the way to the next)
 *   3  the code is the accent reference that opens the associate's account, the figures right in the head
 *   4  the code opens the associate's account under Accounts
 * Drawn by the maker harness (test/maker-act.mjs). */
import { richOwnerPage, enter } from "./maker-act.mjs";

const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const J = JSON.stringify;

export async function run({ ok, pageWork }) {
  const p = await richOwnerPage({ pageWork, assocAnswer: (j) => ({ ...j, products: [
    { product: "salt", rows: [{ id: "CX1-ZED", founder: true, rank: 1, stars: 3, bought: 2480, soldFor: 1150, introduced: 640, onward: 3, reward: { earned: 3, taken: 1, left: 1.4, next: 0.8 } }] },
    { product: "oil", rows: [{ id: "CX9-NOAC", rank: 2, bought: 360, soldFor: 96, introduced: 0 }] }] }) });
  try {
    const d = p.d, click = async (e) => { if (e) e.click(); await p.work.quiet(); };
    await p.work.quiet();
    enter(d, "customers", "associates"); await p.work.quiet();
    /* 01 Dec 2026: a book is its group row, its name and how many; its associates the rows of one Table under one head, which stacks where there is no room, the reward Ambient's meter */
    /* 1 */
    const heads = [...d.querySelectorAll("#clist tbody > tr.amb-table__group > th[scope=rowgroup]")];
    ok(heads.length === 2 && J(heads.map(t)) === J(["Salt · 1 associate", "Oil · 1 associate · no reward on this book"]) && !d.querySelector("#clist .aprodhead, #clist .aprodtag") && heads.every((h) => !!h.querySelector(".amb-chip") && !/\b(Salt|Oil)\b/.test(h.textContent.replace(h.querySelector(".amb-chip").textContent, ""))),
      "a book is its group row, its chip and how many (v1588 part 13: never its name in plain words, his rule of 22 Oct 2026), and no heading of its own: " + J(heads.map(t)));
    /* 2 */
    const tables = [...d.querySelectorAll("#clist table.amb-table--stack")];
    const rows = tables[0] ? [...tables[0].querySelectorAll("tbody tr:not(.amb-table__group)")] : [], row = rows[0] && [...rows[0].children];
    const m = row && row[5].querySelector("progress.amb-meter");
    ok(tables.length === 1 && rows.length === 2 && J(row.slice(0, 4).map((c) => t(c.firstChild))) === J(["CX1-ZED", "RM 2,480.00", "RM 1,150.00", "RM 640.00"]) && t(row[0].querySelector(".amb-table__sub")) === "★★★ · Founder"
      && t(row[2].querySelector(".amb-table__sub")) === "3 onward sales" && J([...tables[0].querySelectorAll("thead th")].map(t)) === J(["Associate", "Bought", "Sold", "Brought in", "Share", "Reward, units"])
      && !!m && m.value === 80 && t(row[5].querySelector(".amb-table__sub")) === "1.4 left · 80%" && row.slice(1).every((c) => c.hasAttribute("data-label")) && !rows[1].querySelector("progress")
      && !d.querySelector("#clist .atable table, #clist .salt-table-wrap, #clist .aclist"),
      "an associate is a row of the one stacking table, every cell labelled, the reward a meter on salt alone: " + J(row && row.map(t)));
    /* 3 */
    const code = row && row[0].querySelector("button.amb-ref");
    ok(!!code && code.getAttribute("data-act") === "assoc.open-row" && [...tables[0].querySelectorAll("thead th")].slice(1, 5).every((h) => h.classList.contains("is-num")) && !row[0].querySelector(".amb-pill"),
      "the code is the accent reference that opens the account, the figures right: " + (row && t(row[0])));
    /* 4 */
    await click(d.querySelector('#clist [data-act="assoc.open-row"]'));
    ok(!d.getElementById("oAccts").hidden && !!d.querySelector('#aopen [data-acct="abcd-efgh"]'), "the code opens the associate's account");
  } finally { p.w.close(); }
}
