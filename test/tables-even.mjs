/* test/tables-even.mjs: TABLES THAT SHARE THEIR HEADS SHARE THEIR COLUMNS (01 Dec 2026; his canvas comment: "the tables have the same exact column headers, then they should not have
 * different widths, it does not make sense, and is not aligned. Applies throughout and entirely across Ambient", the hand-over of 01 Dec 2026, in git history). Where such tables follow each
 * other they are ONE table (the associates, test/admin-assoc-table.mjs; the Ledger check, test/admin-ledger-one-table.mjs); where something else must stand between them (a
 * card each, a month's select) each takes Ambient's amb-table--even, whose columns are fixed. The suite draws no layout engine, so the columns' left edges are measured in
 * Chromium outside it (the hand-over of 01 Dec 2026, in git history: the probes); what it holds is the structure that makes them meet. Each check is red under its own mutation
 * (test/tables-even.mutations.json):
 *   1  Approve's Now and After is Ambient's even table: the heads Now and After, the figures right, a row each for Paid, Owed and Handed over
 *   2  its Handed over row is named in words (the unit said to a reader, visually hidden) and its figures read 2.5 of 12.5, never "of 12.5 units"
 *   3  only the figures that change are marked, in their own cell
 *   4  every card's Now and After on Approve is even, so their columns meet down the stack
 *   5  the Counter's reward lines of each book are an even table in Ambient's stack and brief form; the heads are column heads, the day's the day column and the figures right
 *   6  a line is its own heading (what it was), its ringgit the one figure trailing, its date (the day column) and size bare, each cell but the heading labelled
 *   7  no two tables in one place share their heads unless each is even: Salt Admin's Approve with two cards and the Counter's two books
 *   8  the same over the whole of Salt Admin drawn on its busiest day (every place and part), so a pair anywhere, the associates or the Ledger check included, is held
 * Drawn by the maker harness (test/maker-act.mjs) and, for the Counter, the real page in jsdom. */
import { richOwnerPage, byAct, drawEverything } from "./maker-act.mjs";
import { landingPage } from "../stmt/page.js";
import * as C from "../tools/stmt-crypto.mjs";
import { webcrypto } from "node:crypto";
import { JSDOM } from "jsdom";

const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const J = JSON.stringify;
const DAY = "2026-10-15";

/* tables that share their heads, grouped by the place they stand in: a group of two or more whose tables are not all even is the fault */
const unevenGroups = (root) => {
  const by = new Map();
  for (const tb of root.querySelectorAll("table")) {
    const key = [...tb.querySelectorAll("thead th")].map(t).join("|");
    if (key) by.set(key, [...(by.get(key) || []), tb]);
  }
  return [...by].filter(([, tbs]) => tbs.length > 1 && !tbs.every((x) => x.classList.contains("amb-table--even"))).map(([key, tbs]) => key + " x" + tbs.length);
};

/* a Correction that takes a payment back, shaped as the Desk sends it with its Now and After (src/approve-figures.js) */
const draft = (id, rid, customer, handed, qty) => ({ id, status: "pending", collection: "sales", party: customer, product: "salt", qty, total: 220, cost: null, amends: rid, amendKind: "Correction",
  entry: { at: id, payload: { mode: "amend", kind: "Correction", direction: "SELL", party: customer, rid, date: DAY, qty: 0, total: 0, cash: 0, kg: 0, fields: { cash: 0, paidOn: null } } },
  row: { rid, qty, total: 220, cash: 220, date: DAY, product: "salt", changes: [{ field: "cash", from: 220, to: 0 }], customer },
  reasoning: "Correction against " + customer + "'s order.", flags: [],
  figures: { now: { paid: 220, owed: 0, handed, qty, total: 220, delivery: 0 }, after: { paid: 0, owed: 220, handed, qty, total: 220, delivery: 0 }, party: customer, owedNow: 0, owedAfter: 220, ceiling: 250, rid } });

export async function run({ ok, pageWork }) {
  const p = await richOwnerPage({ pageWork, probe: true, review: (j) => ({ ...j, queue: [], drafts: [draft("2026-10-15T12:48:33.817Z", "s267", "CS6-BS-R", 2.5, 12.5), draft("2026-10-15T12:52:26.992Z", "s262", "CC9-OKR", 6.25, 6.25)] }) });
  try {
    const d = p.d;
    await p.work.quiet();
    byAct(d, "nav.orders").click(); await p.work.quiet();
    byAct(d, "part.orders.approve").click(); await p.work.quiet();
    const cards = ["2026-10-15T12:48:33.817Z", "2026-10-15T12:52:26.992Z"].map((id) => d.querySelector('#makerDrafts [data-maker-card="draft:' + id + '"]'));
    const na = cards[0] && cards[0].querySelector("table.apnow");
    const rows = na ? [...na.querySelectorAll("tbody tr")] : [];
    /* 1 */
    ok(!!na && na.matches("table.amb-table.amb-table--even.apnow") && J([...na.querySelectorAll("thead th")].map((h) => [t(h), h.classList.contains("is-num")])) === J([["", false], ["Now", true], ["After", true]])
      && rows.length === 3 && J(rows.map((r) => t(r.firstChild).replace(/, units$/, ""))) === J(["Paid", "Owed", "Handed over"]) && rows.every((r) => r.firstChild.matches("th[scope=row]") && [...r.children].slice(1).every((c) => c.classList.contains("is-num"))),
    "Approve's Now and After is Ambient's even table: the heads Now and After, a row each for Paid, Owed and Handed over, the figures right: " + J(rows.map((r) => [...r.children].map(t))));
    /* 2 */
    const hand = rows[2];
    ok(!!hand && hand.firstChild.firstChild.textContent === "Handed over" && t(hand.firstChild.querySelector(".amb-vh")) === ", units" && J([...hand.children].slice(1).map(t)) === J(["2.5 of 12.5", "2.5 of 12.5"]) && !/units/.test([...hand.children].slice(1).map(t).join(" ")),
      "the Handed over row says its unit to a reader and its figures read 2.5 of 12.5, no unit written in them: " + (hand && J([...hand.children].map(t))));
    /* 3 */
    const mark = (r) => [...r.children].slice(1).map((c) => c.classList.contains("apchg") && !!c.querySelector("strong"));
    ok(J(rows.map(mark)) === J([[false, true], [false, true], [false, false]]) && t(rows[0].children[2].querySelector("strong")) === "RM 0.00",
      "only the figures that change are marked, each in its own cell: " + J(rows.map(mark)));
    /* 4, and 7 on Salt Admin's Approve */
    const all = [...d.querySelectorAll("#makerDrafts table.apnow")], nb = cards[1] && cards[1].querySelector("table.apnow");
    ok(all.length === 2 && all.every((x) => x.classList.contains("amb-table--even")) && !!nb && J([...nb.querySelectorAll("tbody tr")].map((r) => t(r.children[1]))) === J(["RM 220.00", "RM 0.00", "6.25 of 6.25"]),
      "every card's Now and After on Approve is even, so their columns meet down the stack: " + J(all.map((x) => x.className)));
    ok(unevenGroups(d.getElementById("makerDrafts")).length === 0 && all.length === 2, "no two tables of Approve share their heads unless each is even: " + J(unevenGroups(d.getElementById("makerDrafts"))));
    /* the seam draws the table as the page does, for the figures a card cannot reach: a fraction of three places, the unit of one */
    const seam = p.w.__owner("nowAfter({now:{paid:0,owed:100,handed:1.3333,qty:2.5},after:{paid:0,owed:100,handed:2.5,qty:2.5}})");
    const last = seam.querySelector("tbody tr:last-child"), now = last.children[1], after = last.children[2];
    ok(t(now) === "1.333 of 2.5" && t(after) === "2.5 of 2.5" && after.classList.contains("apchg") && !!after.querySelector("strong"),
      "a handed figure keeps three places at most, and is marked when it changes: " + t(last));
  } finally { p.w.close(); }

  /* the Counter's reward lines: an associate's card of two books, each with lines of one month */
  const u = "abcd-efgh", pass = "fixture-pass-tev1", ck = await C.contentKey("test-secret", u);
  const card = { products: [
    { product: "salt", unit: "unit", summary: { bought: 270 }, lines: [{ date: "2026-09-12", kind: "through", qty: 2.5, rm: 270 }, { date: "2026-09-02", kind: "own", qty: 1, rm: 100 }] },
    { product: "oil", unit: "unit", summary: { bought: 90 }, lines: [{ date: "2026-09-05", kind: "own", qty: 1, rm: 90 }] }] };
  const body = { ok: true, wrap: await C.wrapKey(pass, ck), session: "", assoc: true,
    env: await C.encryptWith(ck, JSON.stringify({ statements: [{ issued: "2026-09-01", label: "September", body: "<p>Statement</p>" }] })), card: await C.encryptWith(ck, JSON.stringify(card)) };
  const dom = new JSDOM(landingPage(u, "ntev1", null), { url: "https://site.test/", runScripts: "dangerously", pretendToBeVisual: true, beforeParse(win) {
    try { Object.defineProperty(win, "crypto", { value: webcrypto, configurable: true }); } catch (e) { win.crypto = webcrypto; }
    if (!win.TextEncoder) win.TextEncoder = TextEncoder;
    if (!win.TextDecoder) win.TextDecoder = TextDecoder;
    win.scrollTo = () => {};
    win.fetch = async (path) => { const j = String(path) === "/open" ? body : null; return { ok: !!j, status: j ? 200 : 404, json: async () => j || { ok: false } }; };
  } });
  const W = dom.window, D = W.document;
  try {
    D.getElementById("un").value = u; D.getElementById("pw").value = pass;
    D.getElementById("f").dispatchEvent(new W.Event("submit", { bubbles: true, cancelable: true }));
    for (let i = 0; i < 160 && D.querySelectorAll("#pCard .amb-table tbody td").length < 6; i++) await new Promise((r) => setTimeout(r, 50));
    const tables = [...D.querySelectorAll("#pCard table.amb-table")];
    /* 5 */
    ok(tables.length === 2 && tables.every((x) => x.matches("table.amb-table.amb-table--stack.amb-table--even.amb-table--brief")) && tables.every((x) => J([...x.querySelectorAll("thead th")].map((h) => [t(h), h.className, h.getAttribute("scope")])) === J([["Date", "is-day", "col"], ["What", "", "col"], ["Size", "is-num", "col"], ["RM", "is-num", "col"]])),
      "the reward lines of each book are an even table in Ambient's stack and brief form, the day's head the day column and the figures right: " + J(tables.map((x) => x.className)));
    /* 6 */
    const row = tables[0] && tables[0].querySelector("tbody tr"), c = row ? [...row.children] : [];
    ok(c.length === 4 && c[1].matches("th[scope=row]") && t(c[1]) === "Through you" && !c[1].hasAttribute("data-label") && c[0].matches("td.is-day.amb-table__bare") && c[0].getAttribute("data-label") === "Date" && t(c[0]) === "12 Sep 2026"
      && c[2].matches("td.is-num.amb-table__bare") && c[2].getAttribute("data-label") === "Size" && c[3].matches("td.is-num.amb-table__lead.amb-table__bare") && c[3].getAttribute("data-label") === "RM" && t(c[3]) === "RM 270.00",
    "a line is its own heading (what it was), its ringgit the one figure trailing, its date and size bare, each cell but the heading labelled: " + J(c.map((x) => x.className || x.tagName)));
    /* 7 */
    ok(tables.length === 2 && unevenGroups(D.getElementById("pCard")).length === 0, "the Counter's two books share their heads, so each is even: " + J(unevenGroups(D.getElementById("pCard"))));
  } finally { W.close(); }

  /* 8: the whole of Salt Admin, every place and part drawn once (the busy page of test/maker-act.mjs), so a same-head pair in a place outside Approve and the Counter's card is held too */
  const q = await richOwnerPage({ pageWork, slip: true });
  try {
    await drawEverything(q);
    const bad = unevenGroups(q.d.body);
    ok(!!q.d.querySelector("#clist table.atable") && bad.length === 0, "no two tables of Salt Admin, drawn on its busiest day, share their heads unless each is even: " + J([q.d.querySelectorAll("table").length, bad]));
  } finally { q.w.close(); }
}
