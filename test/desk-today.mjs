/* test/desk-today.mjs: TODAY ON AMBIENT (17 Dec 2026, the move to Ambient, the Desk, K3 of the plan of 22 Nov 2026; his A5, "Keep all
 * three", and A11 and A12). To do is Ambient's to-dos under Now, This week and Watch; Noticed Ambient's fold of folds; the queue box and its
 * recovery panel Ambient's notices and rows; the vault input kept for a retry Ambient's notice that carries actions. jsdom lays nothing out,
 * so the place is proved as the markup the builders write and as what each control calls when it is pressed.
 *   T1  every item is a to-do: its kind, its state word (Due, Open, Watch) in its tone, its title, its money as the to-do's figure
 *   T2  its controls are at most three small quiet pills: Copy reminder, the way there (Their rows or the page), Salt Admin
 *   T3  the share of the largest item is a meter in the data's own units, the figures in its label
 *   T4  a book on an item is Ambient's kind chip, numbered in the books' order (the Counter's PSYM order)
 *   T5  every Their rows still opens its party's rows; every page pill still opens its page
 *   T6  Noticed is a fold, its figures tiles with their tone on the word, each observation a fold whose head is a row
 *   T7  the queue box draws its entries as rows; the recovery panel's Send calls qRecSend with the entry's own stamp, Discard qRecDiscard
 *   T8  the retained vault input is a notice with Unlock first and a quiet Cancel, each calling what it called before
 * Every assertion is red under its own mutation (test/desk-today.mutations.json). */
import { openMaster } from "../tools/payload.mjs";

const J = JSON.stringify;
export async function run({ ok }) {
  const { w } = await openMaster();
  try {
    const d = w.document, rd = (e) => JSON.parse(String(w.eval("JSON.stringify(" + e + ")")));
    const host = d.createElement("div"); d.body.appendChild(host);
    host.innerHTML = w.eval("tabToday()");
    const A = rd("allActions().map(function(x){return {sev:x.sev,rm:x.rm,party:x.party||null,tab:x.tab||null,copy:!!x.copy,admin:!!x.admin,books:x.books,money:x.rm>0.009?fmt0(x.rm):NIL};})");
    const cards = [...host.querySelectorAll("article.act")];
    const WORD = { now: ["Due", "amb-chip--neg", "amb-task--neg"], soon: ["Open", "amb-chip--warn", "amb-task--warn"], watch: ["Watch", null, null] };
    /* T1 */
    ok(A.length > 0 && cards.length === A.length && cards.every((c) => c.classList.contains("amb-task")),
      "T1.1 every item on To do is Ambient's to-do, one a item: " + cards.length + " of " + A.length);
    const t1 = cards.map((c, i) => {
      const x = A[i], W = WORD[x.sev], chip = c.querySelector(":scope > .amb-task__head > .amb-chip"), kind = c.querySelector(":scope > .amb-task__head > .amb-task__kind");
      const fig = c.querySelector(":scope > .amb-task__figures > .amb-stat > .amb-stat__value");
      return { i, word: chip && chip.textContent, wordOk: !!chip && chip.textContent === W[0] && (W[1] ? chip.classList.contains(W[1]) : !/amb-chip--/.test(chip.className))
        && (W[2] ? c.classList.contains(W[2]) : !/amb-task--/.test(c.className)),
        kind: !!kind && !!kind.textContent.trim(), title: !!c.querySelector(":scope > h3.amb-task__title"), money: !!fig && fig.textContent === x.money,
        text: !!c.querySelector(":scope > .amb-task__text") };
    });
    ok(t1.every((t) => t.wordOk), "T1.2 each to-do says its state in a word and its tone: Now Due, This week Open, Watch Watch: " + J(t1.filter((t) => !t.wordOk)));
    ok(t1.every((t) => t.kind && t.title && t.text), "T1.3 each to-do carries its kind, its title and why: " + J(t1.filter((t) => !(t.kind && t.title && t.text))));
    ok(t1.every((t) => t.money), "T1.4 each to-do's figure is the money it puts at stake, or nothing drawn as nil: " + J(t1.filter((t) => !t.money).map((t) => t.i)));
    /* T2 */
    const t2 = cards.map((c, i) => {
      const x = A[i], acts = c.querySelector(":scope > .amb-task__acts"), pills = acts ? [...acts.children] : [];
      const want = (x.copy ? 1 : 0) + (x.party || x.tab ? 1 : 0) + (x.admin ? 1 : 0);
      return { i, n: pills.length, want, quiet: pills.every((p) => p.classList.contains("amb-pill") && p.classList.contains("amb-pill--sm") && p.classList.contains("amb-pill--quiet")),
        copy: !x.copy || pills.some((p) => /^Copy reminder$/.test(p.textContent)), admin: !x.admin || pills.some((p) => p.tagName === "A" && /\/admin|Salt Admin/.test(p.getAttribute("href") + p.textContent)) };
    });
    ok(t2.every((t) => t.n === t.want && t.n <= 3), "T2.1 each to-do carries its controls, three at most: " + J(t2.filter((t) => t.n !== t.want || t.n > 3)));
    ok(t2.every((t) => t.quiet), "T2.2 every control is a small quiet pill: " + J(t2.filter((t) => !t.quiet).map((t) => t.i)));
    ok(t2.every((t) => t.copy && t.admin), "T2.3 Copy reminder and Salt Admin are kept where the item has them: " + J(t2.filter((t) => !(t.copy && t.admin))));
    /* T3 */
    const peak = Math.max(...A.map((x) => x.rm));
    const t3 = cards.map((c, i) => {
      const x = A[i], m = c.querySelector(":scope > progress.amb-meter"), fig = c.querySelector(".amb-task__figures");
      if (!(x.rm > 0.009)) return { i, ok: !m };
      return { i, ok: !!m && +m.getAttribute("value") === +x.rm.toFixed(2) && +m.getAttribute("max") === +peak.toFixed(2) && m.previousElementSibling === fig
        && m.getAttribute("aria-label").includes(x.money) && m.getAttribute("aria-label").includes(rd("fmt0(" + peak + ")")) };
    });
    ok(t3.every((t) => t.ok), "T3 the share of the largest item is a meter straight after the figure, value and max the money, both said in its label: " + J(t3.filter((t) => !t.ok)));
    /* T4 */
    const order = rd("PROD_ORDER");
    const chips = cards.flatMap((c, i) => [...c.querySelectorAll(".amb-task__flags .prodtag")].map((s) => ({ i, cls: s.className, name: s.textContent })));
    const names = rd("Object.fromEntries(Object.keys(PRODUCTS).map(function(p){return [PRODUCTS[p].name,p];}))");
    ok(chips.length === A.reduce((t, x) => t + x.books.length, 0) && chips.every((s) => s.cls.split(" ").includes("amb-chip") && s.cls.split(" ").includes("amb-kind-" + (order.indexOf(names[s.name]) + 1))),
      "T4 every book on an item is Ambient's kind chip in the books' order: " + J(chips));
    const tagged = d.createElement("div"); tagged.innerHTML = w.eval("PROD_IDS.map(function(p){return prodTag({product:p});}).join('')");
    ok([...tagged.children].every((s) => s.querySelector(":scope > .amb-chip__dot") && !s.hasAttribute("style")), "T4.2 a book's chip draws its hue on the dot alone and carries no style");
    /* T5 */
    const calls = [];
    w.goParty = (p) => calls.push(["party", p]); w.switchTab = (t) => calls.push(["tab", t]);
    const t5 = [];
    cards.forEach((c, i) => {
      const x = A[i];
      const way = [...c.querySelectorAll(".amb-task__acts > button")].find((b) => /&rarr;|\u2192/.test(b.innerHTML));
      if (!x.party && !x.tab) return;
      calls.length = 0; if (way) way.click();
      t5.push({ i, ok: !!way && J(calls) === J([x.party ? ["party", x.party] : ["tab", x.tab]]) });
    });
    ok(t5.length > 0 && t5.every((t) => t.ok), "T5 every Their rows opens its party's rows and every page pill its page: " + J(t5.filter((t) => !t.ok)) + " of " + t5.length);
    /* T6 */
    const nh = d.createElement("div"); nh.innerHTML = w.eval("tabPlans()");
    const nf = nh.querySelector("details.noticed");
    ok(!!nf && nf.classList.contains("amb-disclose") && nf.classList.contains("amb-disclose--fold") && nf.querySelector(":scope > summary.amb-disclose__head > .amb-disclose__title")
      && nf.querySelector(":scope > summary > .amb-disclose__mark"), "T6.1 Noticed is Ambient's fold, its title and chevron in its head");
    const tiles = nf ? [...nf.querySelectorAll(".amb-tiles > .amb-tile")] : [];
    ok(tiles.length === 4 && tiles.every((t) => t.querySelector(".amb-tile__label") && t.querySelector(".amb-tile__figure") && /\bamb-(neg|warn|pos|muted)\b/.test((t.querySelector(".amb-tile__delta") || {}).className || "")),
      "T6.2 Noticed's four figures are Ambient's tiles, each tile's tone on its word: " + tiles.length);
    const obs = nf ? [...nf.querySelectorAll("details.obs")] : [];
    ok(obs.length > 0 && obs.every((o) => o.classList.contains("amb-disclose") && o.querySelector(":scope > summary.amb-disclose__head > .obsk.amb-chip") && o.querySelector(":scope > summary > .obst")
      && o.querySelector(":scope > .amb-disclose__body")), "T6.3 each observation is a fold whose head is a row: its state chip, its title, its money: " + obs.length);
    /* T7 */
    let box = d.getElementById("queueBox"); if (!box) { box = d.createElement("div"); box.id = "queueBox"; d.body.appendChild(box); }   // To do's own box where the page drew one
    w.eval("queue.push({at:'2099-01-01T00:00:09.000Z',type:'LOSS',party:null,qty:2,total:null,status:'unpaid',raw:'Self-use 2 units',payload:{mode:'loss',date:'2026-10-01',product:'salt',kg:2,why:'other',note:''}});qSyncState='server';");
    const was = w.qIsUnsent; w.eval("qIsUnsent=function(){return true;};qRoad=function(){return 'book';};");
    w.eval("renderQueue()");
    const sent = []; w.qRecSend = (at) => sent.push(["send", at]); w.qRecDiscard = (at) => sent.push(["discard", at]);
    const rec = box.querySelector("#qRecovery"), rrow = rec && rec.querySelector(".amb-list > li.amb-row");
    ok(!!rec && !!rec.querySelector(":scope > .amb-notice") && !!rrow && /Self-use 2 units/.test(rrow.textContent), "T7.1 the recovery panel is a notice over the entries as rows");
    const bs = rrow ? [...rrow.querySelectorAll("button")] : [];
    bs.forEach((b) => b.click());
    ok(J(sent) === J([["send", "2099-01-01T00:00:09.000Z"], ["discard", "2099-01-01T00:00:09.000Z"]]) && bs[0].classList.contains("amb-pill") && !bs[0].classList.contains("amb-pill--quiet") && bs[1].classList.contains("amb-pill--quiet"),
      "T7.2 Send calls qRecSend with the entry's own stamp, then the quiet Discard qRecDiscard: " + J(sent));
    const live = [...box.querySelectorAll(".qrows > li.amb-row")].filter((li) => !rec.contains(li));
    ok(live.length >= 1 && live.every((li) => li.querySelector(".amb-row__title") && li.querySelector(".amb-row__trail > .amb-chip")), "T7.3 the entries awaiting commit are rows, each with its status a chip: " + live.length);
    w.qIsUnsent = was;
    /* T8 */
    w.localStorage.setItem("saltVaultPending", "{\"invented\":1}");
    const vh = d.createElement("div"); vh.innerHTML = w.eval("wbVaultRetryMarkup()");
    const nt = vh.querySelector(".amb-notice"), vb = nt ? [...nt.querySelectorAll(".amb-notice__acts > button")] : [];
    const pressed = []; w.wbVaultRecover = () => pressed.push("recover"); w.wbVaultCancel = () => pressed.push("cancel");
    vb.forEach((b) => b.click());
    ok(!!nt && vb.length === 2 && !vb[0].classList.contains("amb-pill--quiet") && vb[1].classList.contains("amb-pill--quiet") && J(pressed) === J(["recover", "cancel"])
      && !!nt.querySelector(".amb-notice__status#wbVaultRecoveryStatus[role=status]"),
      "T8 the retained vault input is a notice: Unlock retries it unchanged (wbVaultRecover), the quiet Cancel calls wbVaultCancel, the status under them: " + J(pressed));
    w.localStorage.removeItem("saltVaultPending");
  } finally { try { w.close(); } catch (e) {} }
}
