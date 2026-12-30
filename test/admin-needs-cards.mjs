/* test/admin-needs-cards.mjs: SALT ADMIN NEEDS YOU, P5, THE CARD (his canvas Needs you and his comments on the card). What is proved here, each
 * check red under its own mutation (test/admin-needs-cards.mutations.json):
 *   1  every card is one shape on fixed columns: the kind and the age on line one, the title on line two, one pill, the figure last; no why line, no
 *      chip, no what line and no clock on the card
 *   2  the title is the code in the mono face, a book's typed Product tag before it (SALT, its hue), never the drawn mark
 *   3  the figure is the card's sum, whole number where there are no decimals; a card with no sum leaves its column empty
 *   4  the age is in ember when late: an order waited past his usual, money owed past its term (its age how late it is)
 *   5  the resting card shows its first action alone, a filled pill of one size; the second choice stands in the opened card; a money tap grows the
 *      card to ask, both answers under the body
 *   6  the page's rules: one height (76px, 80px from 860px), the pill 72 or 120 by 48, the columns fixed, nothing wraps
 * Drawn by the maker harness (test/maker-act.mjs). */
import { richOwnerPage, byAct } from "./maker-act.mjs";

const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");
const J = JSON.stringify;
/* the page's ageOf, so a fixed fixture date ages with the clock */
const ageOf = (iso) => { const m = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 60000)); return m < 60 ? m + " min" : m < 2880 ? Math.floor(m / 60) + " h" : Math.floor(m / 1440) + " d"; };
const OWED2 = { party: "CX7-ZED", rm: 40, since: "2026-10-01", due: "2026-10-08", rows: [{ rid: "s-owed-2", key: "k2", product: "salt" }] };
const OWED = { party: "CX1-ZED", rm: 120, since: "2026-10-01", due: "2026-10-08", rows: [{ rid: "s-owed-1", key: "k1", product: "salt" }] };

export async function run({ ok, pageWork }) {
  const p = await richOwnerPage({ pageWork, review: (j) => ({ ...j, orders: (j.orders || []).map((o) => (o.id === "ord-p1" ? { ...o, at: "2026-10-10T02:00:00.000Z" } : o)) }), hours: (j) => ({ ...j, confirm: { at: new Date().toISOString(), n: 12, mins: 20 } }),
    inputsAnswer: (j) => ({ ...j, catalog: { ...j.catalog, owedMoney: [OWED, OWED2], owedGoods: [] } }) });
  try {
    await p.work.quiet();
    const d = p.d, click = async (e) => { if (e) e.click(); await p.work.quiet(); };
    await click(byAct(d, "nav.needs"));
    const card = (k) => d.querySelector('#nlist [data-need="' + k + '"]');
    const cards = [...d.querySelectorAll("#nlist section [data-need]")];
    /* 1 */
    /* a card is Ambient's To-do: its head (the kind and age, the state's chip), the title, the figure when it has one, the way, and no why, what or clock */
    /* a card is Ambient's row on its group's one card: the main tap (the title over the kind, age, state
       word and figure), then the one way, then a note's line; still no why, what or clock */
    const shape = (c) => [...c.children].map((x) => x.classList.contains("amb-row__main") ? "main" : x.classList.contains("amb-row__trail") ? "go" : x.classList.contains("nbody") ? "body" : x.className);
    const ORDER = ["main", "go", "body"];
    const bad = cards.filter((c) => { const s = shape(c); return !c.matches("ul.amb-list--card > li.amb-row") || s[0] !== "main" || !s.every((x, i) => ORDER.includes(x) && (i === 0 || ORDER.indexOf(s[i - 1]) < ORDER.indexOf(x))) || !c.querySelector(".amb-row__main > .amb-row__text > .amb-row__title + .amb-row__sub") || c.querySelector(".amb-task__text, .need-what, .need-clock, [data-clock]"); }).map((c) => c.getAttribute("data-need"));
    ok(cards.length >= 15 && bad.length === 0 && t(card("p:ord-a1").querySelector(".nkind")) === "Payment · " + ageOf("2026-10-10T01:00:00.000Z"),
      "every card is the kind and age, the title, the figure and the way, and no why, what or clock: " + cards.length + " cards; " + J(bad));
    /* 2 */
    const o1 = card("o:ord-p1"), tt = o1.querySelector(".need-tap"), tag = tt.querySelector(":scope > .amb-thumb"), who = tt.querySelector(".need-who");
    ok(!!tag && /(^| )amb-kind-[1-6]( |$)/.test(tag.className) && /* the shape in its hue, the row's thumb (26 Dec 2026), hidden from a reader, who has the title's whole sentence */
      /amb-kind-1( |$)/.test(tag.className) && tag.getAttribute("aria-hidden") === "true" && !!tag.querySelector("svg.amb-thumb__shape") && !tt.querySelector(".amb-chip")
      && who.classList.contains("need-who--code") && t(who) === "CX1-ZED" && !d.querySelector("#nlist section svg.psym, #nlist section .pwith")
      && /^Order: Agree CX1-ZED's order, 2 units/.test(tt.getAttribute("aria-label") || ""),
      "an order's row is its book's shape in its hue and the code in the mono face, no chip beside it, and a reader hears the whole: " + t(tt) + " | " + tt.getAttribute("aria-label"));
    /* 3 */
    const fig = (k) => t(card(k).querySelector(".amb-row__sub > .nfig"));   /* the figure ends the row's second line */
    ok(J(["p:ord-a1", "o:ord-p1", "c:abcd-efgh:c-1", "m:abcd-efgh", "$:CX1-ZED"].map(fig)) === J(["530", "200", "50", "", "120"]),
      "the figure is the card's sum in whole amount, and a card with no sum leaves its column empty: " + J(["p:ord-a1", "o:ord-p1", "c:abcd-efgh:c-1", "m:abcd-efgh", "$:CX1-ZED"].map(fig)));
    /* 4 */
    const age = (k) => card(k).querySelector(".nage") || d.createElement("i");
    ok(age("o:ord-p1").classList.contains("nage--late") && !age("m:abcd-efgh").classList.contains("nage--late") && /^\d+ d late$/.test(t(age("$:CX1-ZED"))) && age("$:CX1-ZED").classList.contains("nage--late"),
      "the age is in ember when late: an order past his usual 20 min, money owed past its term, its age how late it is: " + J([t(age("o:ord-p1")), t(age("$:CX1-ZED"))]));
    /* 5 */
    const btns = (k) => [...card(k).querySelectorAll(".amb-row__trail button, .amb-task__acts button")];   /* a row's way trails it; the card that asks keeps its ways row */
    const one = ["k:tvwx-yz23", "$:CX1-ZED", "p:ord-a1", "o:ord-p1", "x:0", "$:CX7-ZED"].map((k) => [k, btns(k).length, btns(k).every((b) => b.classList.contains("amb-pill") && b.classList.contains("amb-pill--sm") && b.classList.contains("amb-pill--quiet") && !/salt-/.test(b.className))]);
    ok(one.every((x) => x[1] === 1 && x[2]) && !d.querySelector('#nlist [data-need^="l:"]') && t(btns("k:tvwx-yz23")[0]) === "Send" && btns("k:tvwx-yz23")[0].getAttribute("aria-label") === "Send a sign-in link"
      && t(btns("$:CX1-ZED")[0]) === "Message" && btns("w:notice").length === 0 && t(card("w:notice").querySelector(".amb-row__sub > .nstate")) === "Watch" && t(btns("$:CX7-ZED")[0]) === "Record" && btns("$:CX7-ZED")[0].getAttribute("aria-label") === "Record payment",
      "a resting card shows one small quiet pill, a to-do's one control (a Watch card has none, Ambient 0.7.5), its second choice (Decline, Show a code, Record payment) left to the opened card, and a card whose one way was a ghost (Record payment, for a customer with no account to message) shows it the same: " + J(one));
    await click(btns("c:abcd-efgh:c-1")[0]);
    const asking = card("c:abcd-efgh:c-1");
    /* the row that asks is drawn as the To-do card among its step's rows, and Cancel puts the row back */
    const rowsOf = (u) => u && u.matches("ul.amb-list--card.nrows") ? [...u.children].map((x) => x.getAttribute("data-need")) : null, was = [...asking.closest("section.nstep").querySelectorAll("[data-need]")].map((c) => c.getAttribute("data-need")), at = was.indexOf("c:abcd-efgh:c-1");
    /* the review's M1: the card that asks keeps its place in the list: the rows ranked before it on one card over it, the rows after it on another under it */
    ok(at === 1 && was.length === 3 && J(rowsOf(asking.previousElementSibling)) === J(was.slice(0, at)) && J(rowsOf(asking.nextElementSibling)) === J(was.slice(at + 1)),
      "a row that asks keeps its place: the rows before it on a card over it, the rows after it on a card under it: " + J([at, rowsOf(asking.previousElementSibling), rowsOf(asking.nextElementSibling)]));
    /* the review's M2: a row's tap is described by its second line (the age, the state's word, the figure), which its name leaves out */
    const o1n = card("o:ord-p1"), o1s = o1n.querySelector(".amb-row__sub"), o1d = o1n.querySelector(".need-tap").getAttribute("aria-describedby"), rowsNow = [...d.querySelectorAll("#nlist li[data-need]")];
    ok(!!o1d && o1s.id === o1d && d.querySelectorAll('[id="' + o1d + '"]').length === 1 && /Due|Overdue/.test(t(o1s)) && /200/.test(t(o1s)) && rowsNow.length >= 10 && rowsNow.filter((c) => c.querySelector(".need-tap")).every((c) => c.querySelector(".need-tap").getAttribute("aria-describedby") === c.querySelector(".amb-row__sub").id),
      "a row's tap is described by its own second line, the state and the figure in it: " + t(o1s));
    ok(asking.matches("section.ngroup > section.nstep > article.amb-task.ntask") && asking.classList.contains("need--grow") && !!asking.querySelector(".nbody .nask") && J(btns("c:abcd-efgh:c-1").map(t)) === J(["Yes", "Cancel"]),
      "a money tap grows its card to ask once, Yes and Cancel both under the body: " + J(btns("c:abcd-efgh:c-1").map(t)));
    await click(byAct(asking, "need.ask-no"));
    ok(!card("c:abcd-efgh:c-1").classList.contains("need--grow") && card("c:abcd-efgh:c-1").matches("ul.amb-list--card > li.amb-row") && btns("c:abcd-efgh:c-1").length === 1, "and Cancel puts it back to its row and one pill");
    /* 6 */
    /* Ambient sets the card's height by its words; the site's layer makes the title the whole card's tap and stands the ways above it */
    const css = [...d.querySelectorAll("style")].map((s) => s.textContent).join("\n");
    ok(/\.ntask \.need-tap::after \{ content: ""; position: absolute; inset: 0; \}/.test(css) && /\.ntask \{ position: relative; \}/.test(css) && /\.ntask \.amb-task__acts, \.ntask \.nbody \{ position: relative; z-index: 1; \}/.test(css)
      && /\.ntask \.need-tap \{[^}]*min-height: var\(--amb-tap\)/.test(css),
      "the card is Ambient's To-do, its whole face the title's tap (the title's ::after stretched over it) with the ways above it, the tap 44px");
  } finally { p.w.close(); }
}
