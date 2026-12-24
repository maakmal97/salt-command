/* test/desk-phone-today.mjs: TODAY ON A PHONE (docs/desk-phone/plan.md, part 2).
 * One lede, then every item as a tall row whose why and ways there stand in the one sheet it opens. Nothing is priced or left out: the rows are
 * held to allActions(), the figures to its sums, and the laptop's own Today to what it draws with no phone in the page.
 *   T1  the lede is what is due and what rides on it
 *   T2  every item has its row, in its own state, with its own amount; the buyers past their habit are one row, counted and summed
 *   T3  a row opens its item: the amount, the state, the book, the whole why, and each way there
 *   T4  what the laptop said in a table and in a fold is a row each: where each book stands, and Noticed whole
 *   T5  the sheet: one memo a fill, the shell's mood, shut on the way out
 *   T6  the width chooses the builder, both ways, and from 960px Today is the laptop's
 * Every assertion is red under its own mutation (test/desk-phone-today.mutations.json). */
import { readFileSync } from "node:fs";
import { openMaster } from "../tools/payload.mjs";

/* the frozen book's last sale is 14 Oct 2026: the window reads the 16th, as test/desk-cleanup.mjs does, so no day that passes moves a figure */
const pinClock = (w) => { w.Date.now = () => Date.parse("2026-10-16T04:00:00Z"); };
const J = JSON.stringify, flat = (s) => String(s).replace(/\s+/g, " ").trim();

export async function run({ ok, root }) {
  const master = readFileSync(process.env.SALT_MASTER || root + "/master/salt_command.html", "utf8");
  const { w } = await openMaster(undefined, { before: pinClock });
  try {
    const d = w.document, $ = (id) => d.getElementById(id), sec = () => $("sec-today"), T = (e) => flat(e ? e.textContent : "");
    w.eval("cloudMode=()=>true;qSyncState='server';renderRole();switchTab('today')");
    const laptop = sec().innerHTML;
    w.eval("PHONE_MQ.matches=true;render()");
    const acts = JSON.parse(w.eval("JSON.stringify(allActions().map(x=>({sev:x.sev,kind:x.kind,rm:x.rm,fig:fmt0(x.rm),title:x.title,books:x.books.map(p=>PRODUCTS[p].name),why:x.why,party:x.party||'',tab:x.tab||'',key:phKey(x),admin:x.admin?adminTo(x.admin[0]):'',copy:!!x.copy})))")), of = (s) => acts.filter((x) => x.sev === s);
    const quiet = of("watch").filter((x) => x.kind === "reconnect"), lists = () => [...sec().querySelectorAll(".amb-list--card")], heads = () => [...sec().querySelectorAll(".amb-section--quiet")].map((h) => T(h.firstChild));
    /* T1 */
    const due = of("now"), sum = w.eval(`fmt0(${+due.reduce((t, x) => t + x.rm, 0).toFixed(2)})`);
    ok(T(sec().querySelector(".amb-lede__figure")) === sum && T(sec().querySelector(".amb-lede__label")) === "At stake now", "T1.1 what rides on what is due leads: " + J([T(sec().querySelector(".amb-lede__figure")), sum]));
    ok(T(sec().querySelector(".amb-lede__line")) === `${acts.length} things to do, ${due.length} are due.`, "T1.2 with how many there are, and how many are due: " + J(T(sec().querySelector(".amb-lede__line"))));
    ok(!!sec().querySelector(".amb-lede__acts > a.amb-pill[href='admin']"), "T1.3 and the one way to act, Salt Admin");
    /* T2 */
    const states = [["now", "Due now"], ["soon", "This week"], ["watch", "Watch"]], short = [];
    states.forEach(([s, head], i) => {
      const at = heads().indexOf(head), want = of(s).filter((x) => x.kind !== "reconnect").map((x) => [x.key, x.rm > 0.009 ? x.fig : ""]);
      const h = [...sec().querySelectorAll(".amb-section--quiet")][at], ul = h && h.nextElementSibling, got = ul && ul.matches(".amb-list--card") ? [...ul.querySelectorAll("[data-ph^='act:']")].map((r) => [r.dataset.ph.slice(4), T(r.querySelector(".amb-row__amount"))]) : [];
      if (at !== i || J(got) !== J(want)) short.push([head, at, got.length, want.length]);
    });
    ok(!short.length && acts.length > 5 && new Set(acts.map((x) => x.key)).size === acts.length, "T2.1 every item has its row in its own state with its own amount: " + J(short));
    const buyers = [...sec().querySelectorAll(".amb-row")].find((r) => /past their habit$/.test(T(r.querySelector(".amb-row__title")))), nQ = quiet.reduce((t, x) => t + parseInt(x.title, 10), 0);
    ok(quiet.length > 1 && T(buyers.querySelector(".amb-row__title")) === `${nQ} buyers past their habit` && T(buyers.querySelector(".amb-row__amount")) === w.eval(`fmt0(${+quiet.reduce((t, x) => t + x.rm, 0).toFixed(2)})`) && quiet.every((x) => T(buyers.querySelector(".amb-row__text > .amb-row__sub")).includes(`${x.books[0]} ${parseInt(x.title, 10)}`)),
      "T2.2 the buyers past their habit are one row, counted, summed, and split by book: " + J(T(buyers)));
    const row = (i) => sec().querySelector(`[data-ph='act:${acts[i].key}']`), chase = acts.findIndex((x) => x.party && x.copy), buy = acts.findIndex((x) => x.kind === "buy" && x.books.length === 1);
    ok(chase >= 0 && T(row(chase).querySelector(".amb-row__title")) === "Chase " + acts[chase].party && T(row(chase).querySelector(".amb-row__text > .amb-row__sub")).startsWith(acts[chase].books[0] + ", unpaid "), "T2.3 a chase says who, the book and how long: " + J(T(row(chase))));
    ok(buy >= 0 && new RegExp("^(Buy|Reorder) " + acts[buy].books[0] + "$").test(T(row(buy).querySelector(".amb-row__title"))) && /\d/.test(T(row(buy).querySelector(".amb-row__text > .amb-row__sub"))), "T2.4 a buy says the book and what of it: " + J(T(row(buy))));
    ok([...sec().querySelectorAll(".amb-row")].every((r) => r.matches("button[type=button]") && r.querySelector(".amb-row__more") && (r.dataset.ph ? r.dataset.ambOpen === "phSheet" && w.eval(`typeof PH[${J(r.dataset.ph.split(":")[0])}]`) === "function" : /^switchTab\('\w+'\)$/.test(r.getAttribute("onclick")))) && row(buy).querySelector(".amb-thumb--ring").className.includes(w.eval(`prodKind(PROD_ORDER.find(p=>PRODUCTS[p].name===${J(acts[buy].books[0])}))`).trim()), "T2.5 every row opens something and says so, and a book wears its own hue");
    /* T3 */
    const body = $("phSheetBody"), tap = (e) => e.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true })), sets = () => [...body.querySelectorAll(".amb-setting")].map((x) => T(x.querySelector(".amb-setting__name")) + " " + T(x.querySelector(".amb-setting__value")));
    const lost = []; acts.forEach((x, i) => { if (x.kind === "reconnect") return; tap(row(i)); const probe = d.createElement("div"); probe.innerHTML = x.why; w.dSweep(probe);
      if (T(body.querySelector(".phwhy")) !== T(probe) || !sets().includes("State " + { now: "Due", soon: "This week", watch: "Watch" }[x.sev]) || (x.rm > 0.009 && !sets().includes("At stake " + x.fig)) || (x.books.length && !sets().includes("Book " + x.books.join(", ")))) lost.push([i, T(row(i)).slice(0, 40)]); });
    ok(!lost.length, "T3.1 a row opens its item whole, the amount, the state, the book and the why: " + J(lost));
    tap(row(chase)); const c = acts[chase];
    ok($("phSheetTitle").textContent === "Chase " + c.party && !!body.querySelector("button[data-remind]") && w.eval("phRemind[0]") === w.eval(`allActions()[${chase}].copy`) && w.eval("phRemind[0]").length > 20 && /copyRemind\(0,this,phRemind\)/.test(body.querySelector("button[data-remind]").getAttribute("onclick")) && body.querySelector("a.amb-pill").getAttribute("href") === c.admin, "T3.2 a chase carries the reminder to copy and its row on Salt Admin: " + J(T(body.querySelector(".phacts"))));
    body.querySelector("[data-party]").click();
    ok(w.eval("curTab") === "book" && w.eval("ledF.party") === c.party, "T3.3 and the way to their rows: " + J([w.eval("curTab"), w.eval("ledF.party")]));
    w.eval("switchTab('today')"); tap(row(buy));
    ok($("phSheetTitle").textContent === T(row(buy).querySelector(".amb-row__title")) && [...body.querySelectorAll(".phacts button")].some((b) => /switchTab\('inventory'\)/.test(b.getAttribute("onclick"))), "T3.4 a buy keeps its title and the way to Stock: " + J($("phSheetTitle").textContent));
    /* T4 */
    const stands = [...sec().querySelectorAll(".amb-row")].find((r) => T(r.querySelector(".amb-row__title")) === "Where each book stands"), B = JSON.parse(w.eval("JSON.stringify(bookBand())")), live = Object.keys(B);
    ok(!!stands && T(stands.querySelector(".amb-row__text > .amb-row__sub")) === `${live.filter((p) => B[p].below).length} of ${live.length} at or under the reorder point`, "T4.1 where each book stands is a row to Stock: " + J(T(stands)));
    w.eval(`window.__bb=bookBand;bookBand=()=>{const b=__bb();b[${J(live[0])}]=Object.assign({},b[${J(live[0])}],{below:false});return b;};render()`);
    const said1 = T([...sec().querySelectorAll(".amb-row__text > .amb-row__sub")].find((x) => /at or under the reorder point/.test(T(x)))), low1 = live.slice(1).filter((p) => B[p].below).length;
    ok(said1 === `${low1} of ${live.length} at or under the reorder point`, "T4.1 a book over its reorder point is not counted: " + J([said1, low1])); w.eval("bookBand=__bb;render()");
    const first = live.filter((p) => B[p].days != null || B[p].dry === 0).sort((p, q) => (B[p].dry === 0 ? -1 : B[p].days) - (B[q].dry === 0 ? -1 : B[q].days))[0];
    ok(T(stands.querySelector(".amb-row__trail .amb-row__sub")) === w.eval(`PRODUCTS[${J(first)}].name`), "T4.2 naming the book that runs out first: " + J([T(stands.querySelector(".amb-row__trail .amb-row__trail")), first]));
    const lap = d.createElement("div"); lap.innerHTML = laptop; const cards = (r) => [...r.querySelectorAll(".noticed .obs")].length;
    tap(sec().querySelector("[data-ph='noticed']"));
    ok(cards(lap) > 3 && cards(body) === cards(lap) && body.querySelectorAll(".noticed .obsec").length === lap.querySelectorAll(".noticed .obsec").length && T(sec().querySelector("[data-ph='noticed'] .amb-row__amount")) === String(cards(lap)), "T4.3 Noticed is a row that says how many and opens them all: " + J([cards(lap), cards(body), T(sec().querySelector("[data-ph='noticed']"))]));
    const seen = JSON.parse(w.eval("(()=>{const X=observations();return JSON.stringify(noticedDraw(X.live,X.hushed).map(o=>o.sev));})()")), nA = seen.filter((s) => s === "act").length, nW = seen.filter((s) => s === "watch").length, nRow = () => sec().querySelector("[data-ph='noticed']");
    ok(nA > 0 && T(nRow().querySelector(".amb-row__text > .amb-row__sub")) === `${nA} to act on, ${nW} to watch` && nRow().querySelector(".amb-row__amount").classList.contains("amb-neg"), "T4.4 and says what in it is to act on, in the tone of what costs something to ignore: " + J([nA, nW, T(nRow())]));
    w.eval("window.__nd=noticedDraw;noticedDraw=(a,b)=>__nd(a,b).filter(o=>o.sev==='note');render()");
    ok(T(nRow().querySelector(".amb-row__text > .amb-row__sub")) === "What the desk saw in the book on this load" && !nRow().querySelector(".amb-neg"), "T4.5 and says no more than that where nothing in it is: " + J(T(nRow())));
    w.eval("noticedDraw=__nd;window.__aa=allActions;allActions=()=>[];render()");
    ok(J(heads()) === J(["Watch"]) && T(sec().querySelector(".amb-lede__line")) === "Nothing is outstanding.", "T4.6 with nothing to do, one line says so once: " + J([heads(), T(sec().querySelector(".amb-lede__line"))]));
    w.eval("allActions=__aa;render()");
    /* T5 */
    w.eval("window.__memo=[];{const f=PH.noticed;PH.noticed=()=>{__memo.push(!!RENDER_MEMO);return {t:'x',h:''};};phFill('noticed');__memo.push(!!RENDER_MEMO);PH.noticed=f;}");
    ok(J(w.__memo) === J([true, false]), "T5.1 a fill reads the book under a memo of its own, and leaves none behind: " + J(w.__memo));
    w.eval("document.getElementById('deskShell').setAttribute('data-mood','flare');phFill('noticed')");
    ok($("phSheet").getAttribute("data-mood") === "flare", "T5.2 the sheet wears the shell's mood: " + $("phSheet").getAttribute("data-mood"));
    let shut = 0; $("phSheet").close = () => { shut++; $("phSheet").removeAttribute("open"); }; $("phSheet").setAttribute("open", ""); w.eval("switchTab('inventory')");
    ok(shut === 1 && !$("phSheet").hasAttribute("open"), "T5.3 and a way out of it shuts it");
    w.eval("switchTab('today')"); const sheet = $("phSheet"), up = (on) => { if (on) sheet.setAttribute("open", ""); else sheet.removeAttribute("open"); };
    tap(row(chase)); up(true); const said = T(body), copy = () => body.querySelector("button[data-remind]"), was = copy(); was.focus(); w.eval("render()"); const kept = copy() !== was && d.activeElement === copy();
    w.eval(`window.__aa=allActions;allActions=()=>__aa().map(x=>phKey(x)===${J(acts[chase].key)}?Object.assign({},x,{rm:7777,why:'said again'}):x);render()`);
    ok(kept && T(body) !== said && /7,777/.test(T(body)) && /said again/.test(T(body)) && $("phSheetTitle").textContent === "Chase " + acts[chase].party, "T5.4 a redraw under an open sheet says its item again, as it stands now, and keeps the focus where it was: " + J([kept, T(body).slice(0, 80)]));
    shut = 0; w.eval(`allActions=()=>__aa().filter(x=>phKey(x)!==${J(acts[chase].key)});render()`);
    ok(shut === 1, "T5.5 and shuts it once the item is gone: " + shut);
    w.eval("allActions=__aa;render()"); tap(row(chase)); d.body.focus(); if (d.activeElement && d.activeElement.blur) d.activeElement.blur(); sheet.dispatchEvent(new w.Event("close"));
    ok(d.activeElement === row(chase), "T5.6 a sheet that shuts with the focus nowhere gives it to the row that said it: " + J(T(d.activeElement).slice(0, 30)));
    tap(row(chase)); up(false); w.eval("lockVault()");
    ok(!T(body) && !$("phSheetTitle").textContent && w.eval("phRemind.length") === 0, "T5.7 a lock empties the shut sheet, its title and its reminder: " + J([$("phSheetTitle").textContent, T(body).slice(0, 30)]));
    /* T6 */
    w.eval("revealed=true;PHONE_MQ.matches=true;switchTab('today')");
    ok(!sec().querySelector("table, canvas, .acts, #tdLede"), "T6.1 a phone's Today draws no table, no chart and none of the laptop's rows");
    w.eval("PHONE_MQ.matches=false;render()");
    ok(sec().innerHTML === laptop && !!sec().querySelector("#tdLede"), "T6.2 from 960px Today is the laptop's own, to the letter");
    shut = 0; up(true); const heard = w.eval("(()=>{let n=0;const r=render;render=()=>{n++;};PHONE_MQ.matches=true;try{phoneHeard();}finally{render=r;}return n;})()");
    ok(heard === 1 && shut === 1, "T6.3 a turned phone or a resized window draws the part again, and shuts the phone's sheet: " + J([heard, shut]));
    /* how the page listens, run on its own line of the master against each kind of window: Safari before 14 has addListener alone, and a window
       with no matchMedia is the laptop's */
    const line = (/^if\(PHONE_MQ\)\{.*phoneHeard.*\}$/m.exec(master) || [""])[0], on = (mq) => { const got = []; new Function("PHONE_MQ", "phoneHeard", line)(mq && mq(got), "it"); return got; };
    ok(!!line && master.split("phoneHeard").length - 1 === 3 && J([on(() => null), on((g) => ({ addEventListener: (e, f) => g.push(e, f) })), on((g) => ({ addListener: (f) => g.push(f) })), on(() => ({}))]) === J([[], ["change", "it"], ["it"], []]), "T6.4 it listens where the browser can say so, and a window that cannot still draws");
  } finally { try { w.close(); } catch (e) { } }
}
