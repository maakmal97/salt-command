/* test/surfaces-r2.mjs (1 Nov 2026, the surfaces pass's next pass, his word "Yes, next pass"): faults the round 2 audit confirmed
 * on the Desk and on Salt Admin, each driven in the page as served. Each check is red under its own mutation
 * (test/surfaces-r2.mutations.json).
 *   D1  retired 21 Nov 2026 with the Desk's ovAmend (the Desk replays no queued trade; the fold's gate stands)
 *   D2  To do's cash act reads the credit an Accept spent: an order its credit covers owes nothing, as Salt Admin and the Counter say
 *   D3  a tap on a rail tab's count opens that tab (the count had no data-s, so the tap did nothing)
 *   D4  an Analysis link to a ledger row opens the older fold and clears the filters, so a row older than seven days is reached
 *   D5  the Associates chart's role labels stand at the type floor, 10.5px (they were 10px, measured on Network)
 *   D6  the price board has one filled pill, Print; its four saves (JPG, PDF, HTML, Copy as text) are the system's ghosts, not pills restyled inline
 *   D7  the Network groups' headers (Chase first, Due now, Lapsing, Tried once) stand at the type floor, 10.5px (they were 10px)
 *   D8  no place on the Desk says simply (the words rule's tone); a Noticed list still did
 *   A1  Record's Try again reads again after a failed read (the box kept its read mark, so the retry returned at once)
 *   A2  a redraw of an account while This customer is still being read draws it once the read lands (the new box waited for nothing)
 * Invented codes only. */
import { openMaster } from "../tools/payload.mjs";
import { richOwnerPage, byAct, enter, wakeForms } from "./maker-act.mjs";

const J = JSON.stringify;

export async function run({ ok, pageWork }) {
  const { w } = await openMaster(process.env.SALT_MASTER || undefined);
  try {
    w.eval("setProd('salt');recompute();if(!HTMLElement.prototype.scrollIntoView)HTMLElement.prototype.scrollIntoView=function(){};");
    /* D2 */
    const acts = (o) => JSON.parse(String(w.eval("JSON.stringify((function(){ORD_OPEN=" + J([o]) + ";AP_DRAFTS=[];return ordActs().map(function(a){return a.kind;});})())")));
    const handed = { id: "20261101090000-r2cr", u: "abcd-efgh", code: "CY2-NIL", status: "ready", mode: "collect", product: "salt", qty: 1, total: 100, delivery: 0, paid: 0,
      moved: 1, movedAt: "2026-11-01T09:00:00Z", at: "2026-11-01T08:00:00Z", history: [], msgs: [], payments: [] };
    const covered = acts({ ...handed, credit: 100 }), part = acts({ ...handed, credit: 25 }), none = acts(handed);
    ok(!covered.includes("cash") && part.includes("cash") && none.includes("cash"),
      "D2: an order its credit covers asks for no cash on To do, and one it covers in part still does: " + J({ covered, part, none }));

    /* D3 */
    const d3 = String(w.eval("(function(){switchTab('today');var b=document.querySelector('#tabs [data-s=\"money\"]');if(!b)return 'no Money tab';"
      + "var c=b.querySelector('.amb-tab__count');if(!c){c=document.createElement('span');c.className='amb-tab__count';c.textContent='3';b.appendChild(c);}"   /* 17 Dec 2026 (K2): the dock's count */
      + "c.dispatchEvent(new MouseEvent('click',{bubbles:true}));return curTab;})()"));
    ok(d3 === "money", "D3: a tap on a rail tab's count opens that tab: " + d3);

    /* D4 */
    const d4 = String(w.eval("(function(){var s=sales.filter(function(x){return x.rid&&x.date;}).sort(function(a,b){return a.date<b.date?-1:a.date>b.date?1:0;})[0];if(!s)return 'no row';"
      + "ledOlder=false;ledF={q:'zz-none-zz',state:'',party:'',month:'',product:''};goRid(s.rid);"
      + "return s.date+':'+(document.querySelector('.lcard[data-rid=\"'+s.rid+'\"]')?'drawn':'absent');})()"));
    ok(/:drawn$/.test(d4), "D4: an Analysis link reaches a ledger row older than seven days behind a filter: " + d4);

    /* D5 */
    /* 17 Dec 2026, the move to Ambient, the Desk (K10): a role label is a class (nnode__t) whose size is the layer's rule, Ambient's
       caption (0.75rem, 12px, the system's floor), not a style; re-aimed: every label carries the class, and the rule the master
       carries sets it at the caption token, which is 12px */
    const d5 = JSON.parse(String(w.eval("(function(){switchTab('network');return JSON.stringify([].map.call(document.querySelectorAll('#sec-people .ncol'),function(c){var n=c.lastElementChild,l=n&&n.children[1];return l?l.className:'';}));})()")));
    const mt = (await import("node:fs")).readFileSync(process.env.SALT_MASTER || new URL("../master/salt_command.html", import.meta.url), "utf8");
    const rule = /\.desk \.nnode__t \{ font-size: var\(--amb-text-caption\);/.test(mt), cap = /--amb-text-caption: 0\.75rem;/.test(mt);
    ok(d5.length > 0 && d5.every((c) => /\bnnode__t\b/.test(c)) && rule && cap, "D5: every role label on the Associates chart is Ambient's caption, 12px: " + J({ d5: d5.slice(0, 3), rule, cap }));

    /* D6 */
    /* 17 Dec 2026, the move to Ambient, the Desk (K12): the board's pills are Ambient's; the one filled pill is an amb-pill with no quiet
       modifier, and the saves are Ambient's quiet pills, salt-ds's ghost being out of the Desk */
    const board = String(w.eval("setProd('salt');pbCard()")), pills = (board.match(/class=\"(?![^\"]*amb-pill--quiet)[^\"]*amb-pill[ \"]/g) || []).length;
    ok(pills === 1 && /class=\"vbtn amb-pill amb-pill--sm amb-pill--quiet\" id=\"pbImage\"/.test(board) && /class=\"vbtn amb-pill amb-pill--sm amb-pill--quiet\" id=\"pbPdf\"/.test(board) && !/style=\"/.test(board.replace(/<svg[\s\S]*?<\/svg>/g, "")),
      "D6: the price board has one filled pill and its saves are ghosts: " + pills + " pill(s)");

    /* D7 */
    const d7 = String(w.eval("(function(){var e=document.createElement('div');e.className='aprh';document.body.appendChild(e);var px=getComputedStyle(e).fontSize;e.remove();return px;})()"));
    ok(parseFloat(d7) >= 10.5, "D7: the Network groups' headers are at least 10.5px: " + d7);

    /* D8 */
    /* 17 Nov 2026, the move to Ambient (the moderator's three): the D8 mutation ("a Noticed list says simply again", the single-order card's
       "may simply not be due yet") is KNOWN-UNNOTICED. Its subject is no longer drawn: since v1508 noticedDraw (master line 18728) drops
       cust:oneanddone, so the sentence lives only in the snapshot's obs and no place on the Desk shows it. The check below still guards every
       drawn place; the mutation stays listed to say so, and is not to be counted as proved. */
    const d8 = JSON.parse(String(w.eval("(function(){var said={};VIEWS.forEach(function(v){switchTab(v.id);[v.lead].concat(v.parts).forEach(function(p){switchTab(p);var s=document.getElementById('sec-'+v.id),t=s?s.textContent:'';var m=t.match(/[^.]{0,60}\\bsimply\\b[^.]{0,30}/i);if(m)said[p]=m[0];});});return JSON.stringify(said);})()")));
    ok(Object.keys(d8).length === 0, "D8: no place on the Desk says simply: " + J(d8));
  } finally {
    await new Promise((r) => setTimeout(r, 200));
    try { w.close(); } catch (e) { /* jsdom */ }
  }

  /* A1 */
  {
    const p = await richOwnerPage({ pageWork, failRoutes: ["/all/maker/inputs"] });
    try {
      const d = p.d, quiet = async () => { await p.work.quiet(); await p.work.quiet(); };
      await quiet();
      /* 06 Dec 2026, Vendors part 8: Record is retired; the forms are drawn on the first home that opens one, so New customer's row wakes them and each form is read where it stands */ await wakeForms(d, p.work);
      const retry = byAct(d, "record.retry"), before = p.wire.filter((x) => x.startsWith("/all/maker/inputs GET")).length;
      p.fail.delete("/all/maker/inputs");
      if (retry) retry.click();
      await quiet();
      const after = p.wire.filter((x) => x.startsWith("/all/maker/inputs GET")).length, box = d.getElementById("makerInputs");
      ok(!!retry && after === before + 1 && !byAct(d, "record.retry") && !!box && !!box.querySelector(".maker-input"),
        "A1: Record's Try again reads again after a failed read and draws the forms: " + J({ retry: !!retry, before, after, forms: box ? box.querySelectorAll(".maker-input").length : -1 }));
    } finally { try { p.w.close(); } catch (e) { /* jsdom */ } }
  }

  /* A2 */
  {
    const cust = { customer: true, code: "CX1-ZED", rates: [{ rate: 120 }, { rate: 115 }, { rate: 110 }], unitNow: 110, highest: 120, cadence: { every: 9, orders: 4 }, dueIn: 2,
      loyal: { units: 7, every: 20, paused: false }, cost: 56, held: 0, suggest: { pct: 0, why: "" } };
    let land = null;
    const held = new Promise((resolve) => { land = () => resolve({ ok: true, reading: cust }); });
    const p = await richOwnerPage({ pageWork,
      inputsAnswer: (j) => ({ ...j, catalog: { ...j.catalog, products: [{ product: "salt", drift: true, saleReady: true }], driftCustomers: ["CX1-ZED"], partners: [], partnerWaiting: [],
        driftCards: [{ code: "CX1-ZED", product: "salt", held: false, value: null, current: 0, suggest: null, why: "" }] } }),
      extra: (route) => route === "/all/maker/customer-of/CX1-ZED" ? held : route === "/all/maker/reward-of/CX1-ZED" ? { ok: true, reading: {} } : undefined });
    try {
      const d = p.d, t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : ""), quiet = async () => { await p.work.quiet(); await p.work.quiet(); };
      await quiet();
      enter(d, "customers", "accounts"); await quiet();
      /* 2 Nov 2026 (Customers on the canvas): an account is a settings row, its code the .acode */
      const row = () => [...d.querySelectorAll("#rlist [data-u]")].find((c) => t(c.querySelector(".acode")) === "CX1-ZED");
      /* the read is held open on purpose, so a short pause, never quiet(), which would wait it out */
      /* 16 Nov 2026, the move to Ambient (the red fix): an account is Ambient's row, and a tap on it is the row's main button */
      const tapRow = () => { const r = row(), b = r && r.querySelector(".arow__open"); if (b) b.click(); };
      tapRow(); await new Promise((r) => setTimeout(r, 80));
      const first = d.querySelector("#aopen .acust");
      tapRow(); await new Promise((r) => setTimeout(r, 80));
      const second = d.querySelector("#aopen .acust");
      land(); await quiet();
      const now = d.querySelector("#aopen .acust");
      ok(!!first && !!second && first !== second && !!now && !now.hidden && /RM/.test(t(now)),
        "A2: an account drawn again while This customer is read shows it once the read lands: " + J({ redrawn: first !== second, hidden: now ? now.hidden : null, text: t(now).slice(0, 80) }));
    } finally { try { p.w.close(); } catch (e) { /* jsdom */ } }
  }
}
