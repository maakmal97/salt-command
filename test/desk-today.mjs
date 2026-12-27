/* test/desk-today.mjs: TODAY ON AMBIENT.
 * To do is Ambient's to-dos under Now, This week and Watch; Noticed Ambient's fold of folds; the queue box and its
 * recovery panel Ambient's notices and rows; the vault input kept for a retry Ambient's notice that carries actions. jsdom lays nothing out,
 * so the place is proved as the markup the builders write and as what each control calls when it is pressed.
 *   T1  every item is a to-do: its kind, its state word (Due, Open, Watch) in its tone, its title, its money as the to-do's figure
 *   T2  its controls are at most three small quiet pills: Copy reminder, the way there (Their rows or the page), Salt Admin
 *   T3  the share of the largest item is a meter in the data's own units, the figures in its label
 *   T4  a book on an item is Ambient's kind chip, numbered in the books' order (the Counter's PSYM order)
 *   T5  every Their rows still opens its party's rows; every page pill still opens its page
 *   T6  Noticed is a fold, its figures tiles with their tone on the word, each observation a fold whose head is a row
 *   T7  the queue box draws its entries as rows; the recovery panel's one control, Discard, calls qRecDiscard with the entry's own stamp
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
    /* each item is Ambient's row (li.act.amb-row) on its severity's one card (ul.amb-list--card). The row is one
       button: title, then kind, the state word in its tone and the books, the money and the open mark; what stood on the to-do card (the meter, why,
       the pills) is under the row, shown when it is opened. T1 to T5 are re-aimed at that shape; T1.5 to T1.8 are new. */
    const cards = [...host.querySelectorAll("li.act")];
    const WORD = { now: ["Due", "amb-neg"], soon: ["Open", "amb-warn"], watch: ["Watch", null] };
    /* T1 */
    ok(A.length > 0 && cards.length === A.length && cards.every((c) => c.classList.contains("amb-row") && c.parentElement.matches("ul.acts.amb-list.amb-list--card")
      && c.parentElement.previousElementSibling.matches("h2.amb-section.amb-section--quiet.sevh") && c.parentElement.previousElementSibling.dataset.sev === c.dataset.sev),
      "T1.1 every item on To do is Ambient's row on its severity's card under a quiet head, one an item: " + cards.length + " of " + A.length);
    const t1 = cards.map((c, i) => {
      const x = A[i], W = WORD[x.sev], main = c.querySelector(":scope > button.amb-row__main.acttap"), chip = main && main.querySelector(".amb-row__sub > .actst"), kind = main && main.querySelector(".amb-row__sub > .actk");
      const fig = main && main.querySelector(":scope > .amb-row__amount.actm");
      return { i, word: chip && chip.textContent, wordOk: !!chip && chip.textContent === W[0] && (W[1] ? chip.classList.contains(W[1]) : !/amb-(neg|warn)/.test(chip.className)),
        kind: !!kind && !!kind.textContent.trim(), title: !!main && !!main.querySelector(".amb-row__text > .amb-row__title.actt"), money: !!fig && fig.textContent === x.money,
        text: !!c.querySelector(":scope > .actmore > .amb-task__text.actw") };
    });
    ok(t1.every((t) => t.wordOk), "T1.2 each to-do says its state in a word and its tone: Now Due, This week Open, Watch Watch: " + J(t1.filter((t) => !t.wordOk)));
    ok(t1.every((t) => t.kind && t.title && t.text), "T1.3 each to-do carries its kind, its title and why: " + J(t1.filter((t) => !(t.kind && t.title && t.text))));
    ok(t1.every((t) => t.money), "T1.4 each to-do's figure is the money it puts at stake, or nothing drawn as nil: " + J(t1.filter((t) => !t.money).map((t) => t.i)));
    /* T1.5 to T1.8, new with the rows */
    const lede = host.querySelector("#tdLede.amb-lede"), dueRM = rd("fmt0(+allActions().filter(function(x){return x.sev==='now';}).reduce(function(t,x){return t+x.rm;},0).toFixed(2))");
    const nNow = A.filter((x) => x.sev === "now").length;
    ok(!!lede && [...lede.children].map((e) => e.className).join() === "amb-lede__label,amb-lede__figure,amb-lede__line" && lede.children[0].textContent === "At stake now"
      && lede.children[1].textContent === dueRM && dueRM.length <= 14 && lede.children[2].textContent === A.length + " thing" + (A.length === 1 ? "" : "s") + " to do, " + (nNow ? nNow + (nNow === 1 ? " is" : " are") + " due" : "none due") + "."
      && lede.previousElementSibling.matches("h1.sr-only") && d.getElementById("deskbar").matches("header.amb-hero.amb-hero--compact.amb-hero--title.amb-hero--lead.amb-mesh"),
      "T1.5 the place's title leads, and To do leads with the money at stake now, then how many things and how many are due: " + J(lede && [...lede.children].map((e) => e.textContent)) + " against " + dueRM);
    ok(cards.every((c) => { const b = c.querySelector(":scope > .acttap"), m = c.querySelector(":scope > .actmore"); return b.getAttribute("aria-expanded") === "false" && m.hidden && b.getAttribute("aria-controls") === m.id && !!m.id
      && b.lastElementChild.matches("svg.amb-icon.amb-row__more[aria-hidden='true']"); }) && new Set(cards.map((c) => c.querySelector(".actmore").id)).size === cards.length,
      "T1.6 every row is shut as drawn, its button naming what it opens by an id of its own, the open mark last: " + cards.length);
    const b0 = cards[0].querySelector(".acttap"), b1 = cards[1].querySelector(".acttap"), m0 = cards[0].querySelector(".actmore"), m1 = cards[1].querySelector(".actmore");
    b0.click(); const one = [b0.getAttribute("aria-expanded"), m0.hidden, rd("tdOpen") === cards[0].dataset.key];
    b1.click(); const two = [b0.getAttribute("aria-expanded"), m0.hidden, b1.getAttribute("aria-expanded"), m1.hidden, rd("tdOpen") === cards[1].dataset.key];
    ok(J(one) === J(["true", false, true]) && J(two) === J(["false", true, "true", false, true]), "T1.7 a tap opens a row and shuts the one that was open: " + J([one, two]));
    const again = d.createElement("div"); again.innerHTML = w.eval("tabToday()");
    const kept = [...again.querySelectorAll("li.act")].map((c) => [c.querySelector(".acttap").getAttribute("aria-expanded"), c.querySelector(".actmore").hidden]);
    b1.click(); const shut = [b1.getAttribute("aria-expanded"), m1.hidden, rd("tdOpen")];
    ok(kept.length === cards.length && kept.every((k, i) => J(k) === J(i === 1 ? ["true", false] : ["false", true])) && J(shut) === J(["false", true, ""]),
      "T1.8 the open row stays open across a redraw, and a second tap shuts it: " + J([kept.filter((k) => k[0] === "true").length, shut]));
    /* T1.9 (the review's M3): two items alike in severity, kind and title but not in their sum are two rows with two keys, so one open row never opens the other */
    const twin = d.createElement("div");
    twin.innerHTML = w.eval("(function(){var keep=allActions;allActions=function(){return [{sev:'now',kind:'buy',title:'Reorder',rm:10,why:'a',books:['salt']},{sev:'now',kind:'buy',title:'Reorder',rm:20,why:'a',books:['oil']}];};try{return tabToday();}finally{allActions=keep;}})()");
    const tk = [...twin.querySelectorAll("li.act")].map((c) => c.dataset.key);
    ok(tk.length === 2 && !!tk[0] && tk[0] !== tk[1], "T1.9 two items alike but for their sum and book carry two keys: " + J(tk));
    /* T2 */
    const t2 = cards.map((c, i) => {
      const x = A[i], acts = c.querySelector(":scope > .actmore > .amb-task__acts"), pills = acts ? [...acts.children] : [];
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
      const x = A[i], m = c.querySelector(":scope > .actmore > progress.amb-meter"), why = c.querySelector(":scope > .actmore > .actw");
      if (!(x.rm > 0.009)) return { i, ok: !m };
      return { i, ok: !!m && +m.getAttribute("value") === +x.rm.toFixed(2) && +m.getAttribute("max") === +peak.toFixed(2) && !m.previousElementSibling && m.nextElementSibling === why
        && m.getAttribute("aria-label").includes(x.money) && m.getAttribute("aria-label").includes(rd("fmt0(" + peak + ")")) };
    });
    ok(t3.every((t) => t.ok), "T3 the share of the largest item is a meter first in what the row opens, over why, value and max the money, both said in its label: " + J(t3.filter((t) => !t.ok)));
    /* T4 */
    const order = rd("PROD_ORDER");
    const chips = cards.flatMap((c, i) => [...c.querySelectorAll(".amb-row__sub .prodtag")].map((s) => ({ i, cls: s.className, name: s.textContent })));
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
      const way = [...c.querySelectorAll(".actmore > .amb-task__acts > button")].find((b) => /&rarr;|\u2192/.test(b.innerHTML));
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
    const was = w.qIsUnsent; w.eval("qIsUnsent=function(){return true;};");
    w.eval("renderQueue()");
    const sent = []; w.qRecDiscard = (at) => sent.push(["discard", at]);
    const rec = box.querySelector("#qRecovery"), rrow = rec && rec.querySelector(".amb-list > li.amb-row");
    ok(!!rec && !!rec.querySelector(":scope > .amb-notice") && !!rrow && /Self-use 2 units/.test(rrow.textContent), "T7.1 the recovery panel is a notice over the entries as rows");
    const bs = rrow ? [...rrow.querySelectorAll("button")] : [];
    bs.forEach((b) => b.click());
    ok(J(sent) === J([["discard", "2099-01-01T00:00:09.000Z"]]) && bs.length === 1 && bs[0].classList.contains("amb-pill") && bs[0].classList.contains("amb-pill--quiet"),
      "T7.2 an unsent entry's one control is the quiet Discard, calling qRecDiscard with the entry's own stamp: " + J(sent));
    const live = [...box.querySelectorAll(".qrows > li.amb-row")].filter((li) => !rec.contains(li));
    ok(live.length >= 1 && live.every((li) => li.querySelector(".amb-row__title") && li.querySelector(".amb-row__trail > .amb-chip")), "T7.3 the entries awaiting commit are rows, each with its status a chip: " + live.length);
    w.qIsUnsent = was;
    /* T8: since item 4 step E1 a name change held from before is a notice with Salt Admin's link and one quiet Discard */
    w.localStorage.setItem("saltVaultPending", "{\"invented\":1}");
    const vh = d.createElement("div"); vh.innerHTML = w.eval("wbVaultRetryMarkup()");
    const nt = vh.querySelector(".amb-notice"), acts = nt ? [...nt.querySelectorAll(".amb-notice__acts > *")] : [];
    const pressed = []; w.wbVaultDiscard = () => pressed.push("discard");
    acts.filter((b) => b.tagName === "BUTTON").forEach((b) => b.click());
    ok(!!nt && acts.length === 2 && acts[0].tagName === "A" && /admin\?to=needs/.test(acts[0].getAttribute("href") || "")
      && acts[1].tagName === "BUTTON" && acts[1].classList.contains("amb-pill--quiet") && J(pressed) === J(["discard"]),
      "T8 a held name change is a notice: Salt Admin's link, then the quiet Discard calling wbVaultDiscard: " + J(pressed));
    w.localStorage.removeItem("saltVaultPending");
  } finally { try { w.close(); } catch (e) {} }
}
