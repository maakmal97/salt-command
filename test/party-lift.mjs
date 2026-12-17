/* test/party-lift.mjs: VENDORS PART 5a, THE SHARED PARTY PAGE LIFTED OUT OF THE ACCOUNT CARD (docs/plan-vendors.html, Part 5 and its Risk "the account card's code is lifted into a shared frame"; 05 Dec 2026, with its review round 1 of the same day).
 * stmt/owner.js draws a customer through six functions that take a side: partyPage (the card's frame: head and big figure, Where it stands, the side's own groups in the order its table gives, Loans, the end
 * group, one pill at the foot), partyRow (a list's row), partyList (the list: counted filters, find, groups by what waits on him), partyOpen (a row's tap: the page beside the list from 960px, in its place below it,
 * with its way back, partyBack), partyFilter (choosing a filter, marked by partyMark) and rateTile (Ambient's tile with its spark line). Nothing vendor-specific is
 * drawn in 5a: the account card and Customers' list draw EXACTLY as they did before the lift, and the Vendors place (5b) is drawn by the same functions with its own side. Each check is red under its own
 * mutation (test/party-lift.mutations.json):
 *   L0  the cases the driver draws are the baseline's, every one a real draw (the list in eleven states, a card for each of twelve accounts, Mark as sent), so an empty draw on both sides is never an equal pair
 *   L1  Customers' list draws as before the lift: its rows, groups, notice, count and filters (pressed as chosen), in every state the list is found in, a filter let go once its accounts are gone included
 *   L2  the account card draws as before the lift, for every kind of account (owing, no account, locked, not sent, practice, a refund, a partner, an associate, goods to hand over, one whose page differs),
 *       opened as a tap on its row opens it (the pane, its way back, the row marked open, the prompt beside the list gone), and the card Mark as sent redraws
 *   L3  the rate tile of This customer draws as before: Ambient's tile, label and figure, its spark a polyline whose points the test works out from the rates itself, and no tile for one rate
 *   F1  the account card is drawn by partyPage with the side customer, the list by partyList, each row by partyRow, the tile by rateTile, a tap on a row by partyOpen and a filter by partyFilter: the page's own bindings
 *       are wrapped and its draws read (F1a the card, F1b the list, F1c each row, F1d the tile, F1e the open, F1f the filter), so a lookalike copy left on the customer side, which draws the same, is never called and turns this red
 *   F2  a side is data: a second side registered in the table is drawn by the same functions in its own classes, words, groups and order (F2a the page, F2b the list, F2c a row, F2d the tile, F2e the open and its
 *       way back, F2f the filter), so a customer's word, class, test or box hard-coded into a function turns this red
 *   F3  the names the lift adds are each declared once, in stmt/owner.js, and clash with nothing the customer's page declares, which carries none of them
 * 05 Dec 2026, Vendors part 5b: the baseline was written again for ONE change made on purpose, Customers' list gaining New customer, the twin of New vendor, under its notice (the twelve cases of the list); proved by taking that
 * row out of the new file and reading the old one back, byte for byte, in all 37 cases.
 * 07 Dec 2026, Vendors part 9: the baseline was written again for the account card's changes made on purpose, which touch the thirteen card cases and no other: Orders, Notes and Also a vendor groups drawn by the shared slots, and
 * Order for them moved out of Sign-in into Orders with its act kept (and a key, the code, a practice account's none); proved by taking those three groups out of the new file and Order for them back into Sign-in, after View as them,
 * and reading the old one back, byte for byte, in all 13 card cases, the other 24 cases being the old file's byte for byte.
 * 07 Dec 2026, v1588 part 9 (review round 2): the baseline was written again for the find field's words changed on purpose, the accounts' placeholder "A code" (was "A code or a username")
 * and its name "Find an account by code or username" (was "Find an account"), which touch the twelve cases of the list and no other; proved by putting the two old attributes back into the new
 * file and reading the old one back, byte for byte, in all 37 cases.
 * 14 Dec 2026, partner-six item 2: the baseline was written again for the roster row's Partner word, made on purpose: the catalog names CX6-ZED a partner, so a partner's row closes its second line with ", Partner"
 * after the sum, which touches four cases (list: all, list: owes, mark as sent: the list, list: a filter let go) and no other; proved by taking the four words out of the new file and reading the old one back, byte for byte, in all 37 cases.
 * 17 Dec 2026, links removed: the baseline was written again for the guest link's Show pill going on purpose: the associate's row (jkmn-pqrs) now takes Open (acct.open-card), as any row with no
 * other way does, and its tail holds no empty note, which touches four cases (list: all, list: none, mark as sent: the list, list: a filter let go) and no other; proved by putting the old pill and note
 * back into the new file and reading the old one back, byte for byte, in all 37 cases.
 * The baseline is test/fixtures/party-lift.snap.json: the DOM of each case as the code drew it BEFORE the lift (commit 339af6a8), written by this file's own driver under PARTY_LIFT_WRITE=1 with that commit's
 * stmt/owner.js in place, never by hand. A run under that variable writes the file and then FAILS on purpose (it checks nothing), so it can never read green. A later part that changes the account card on purpose regenerates it in its own commit, saying why. The clock is frozen (a Date that never moves), so an age reads the
 * same on every day. Every code and figure is invented. */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { richOwnerPage, byAct, enter } from "./maker-act.mjs";
import { landingPage } from "../stmt/page.js";

const HERE = dirname(fileURLToPath(import.meta.url)), REPO = resolve(HERE, "..");
const SNAP = join(HERE, "fixtures", "party-lift.snap.json");
const J = JSON.stringify;
const ISO = "2026-10-10T08:00:00.000Z";
const NOW = Date.parse("2026-12-05T04:00:00.000Z");
/* the page's clock stands still, so "56 d" and "5 d late" are the same on every day the suite runs */
const frozen = (w) => { const Real = w.Date; w.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } }; };

/* more accounts than the harness's five, one for each state the card and the list draw: a refund, goods to hand over, agreed, opened and clear, sent and never opened; an associate; a page that differs */
const MORE = [
  { username: "rfnd-acct", code: "CX5-ZED", account: true, t: { owed: 0, toGet: 0, refund: 25, pend: 0 }, flag: "refund", seen: { opens: 2, last: ISO, how: "link" }, sent: ISO, issued: "2026-10-01" },
  { username: "gds1-acct", code: "CX6-ZED", account: true, t: { owed: 0, toGet: 3.5, refund: 0, pend: 0 }, flag: "goods", seen: { opens: 1, last: ISO, how: "qr" }, sent: ISO, issued: "2026-10-01" },
  { username: "agrd-acct", code: "CX7-ZED", account: true, t: { owed: 0, toGet: 0, refund: 0, pend: 40 }, flag: "pend", seen: { opens: 3, last: ISO, how: "remembered" }, sent: ISO, issued: "2026-10-01" },
  { username: "clr1-acct", code: "CX8-ZED", account: true, t: { owed: 0, toGet: 0, refund: 0, pend: 0 }, flag: "clear", seen: { opens: 4, last: ISO, how: "passkey" }, sent: ISO, issued: "2026-10-01" },
  { username: "unop-acct", code: "CX9-ZED", account: true, t: { owed: 0, toGet: 0, refund: 0, pend: 0 }, flag: "clear", seen: { opens: 0 }, sent: ISO, issued: "2026-10-01" },
  { username: "assc-acct", code: "AX1-ZED", account: true, t: { owed: 0, toGet: 0, refund: 0, pend: 0 }, flag: "clear", seen: { opens: 1, last: ISO, how: "link" }, sent: ISO, issued: "2026-10-01" },
  /* their sealed page says RM 10 of credit, the Desk holds none: the card says their page differs */
  { username: "dffr-acct", code: "CX10-ZED", account: true, t: { owed: 0, toGet: 0, refund: 10, pend: 0 }, flag: "refund", seen: { opens: 1, last: ISO, how: "link" }, sent: ISO, issued: "2026-10-01" }
];
const DUE = "2026-11-30";
const catalogMore = (j) => ({
  ...j,
  catalog: {
    ...j.catalog,
    driftCustomers: ["CX1-ZED", "CX5-ZED", "CX6-ZED", "CX7-ZED", "CX8-ZED"],
    partners: ["CX6-ZED"], partnerWaiting: ["CX7-ZED"],
    openRefunds: [{ party: "CX5-ZED", since: "2026-11-01", amount: 25 }],
    loans: [{ rid: "loan-1", party: "CX1-ZED", remaining: 5, form: "cash", value: 20, repaid: 15, date: "2026-09-20", direction: "out" }, { rid: "loan-2", party: "CX5-ZED", remaining: 2, form: "stock", value: 4, repaid: 2, direction: "in" }],
    rewards: [{ code: "AX1-ZED", held: 2, free: 1, associate: true, departed: false }],
    owedMoney: [{ party: "CX1-ZED", rm: 100, since: "2026-10-01", due: DUE, rows: [{ rid: "s1", key: "k1", product: "salt" }] }],
    owedGoods: []
  }
});
const READINGS = {
  "customer-of/CX1-ZED": { customer: true, code: "CX1-ZED", rates: [{ date: "2026-10-01", rate: 100 }, { date: "2026-10-08", rate: 110 }, { date: "2026-10-15", rate: 104.5 }], unitNow: 110, highest: 110,
    cadence: { every: 7, orders: 3, last: "2026-10-15" }, dueIn: -2, loyal: { units: 3, every: 20, earned: 0, paused: true, why: "writeoff" }, cost: 58, held: 0, suggest: null, gain: null, pair: false,
    habit: { state: "late", gap: 7, usual: 2, last: "2026-10-01", since: 12, next: "2026-10-08", margin30: 60, units30: 4, owes: 0, warn: { perUnit: 40, units30: 4, bigger: { q: 3, perUnit: 10, less30: 120 }, tenOff: { less30: 45 } } } },
  "customer-of/CX8-ZED": { customer: true, code: "CX8-ZED", rates: [{ date: "2026-10-01", rate: 100 }], unitNow: 100, highest: 100, dueIn: 3, loyal: { units: 0, every: 20 }, cost: 58 },
  "reward-of/AX1-ZED": { associate: true, code: "AX1-ZED", step: 80, progress: 30, times: 2, given: 12, net: 40, r3: [{ code: "CX8-ZED", orders: 2, last: "2026-10-12" }] }
};
/* the page as drawn for this section: a frozen clock, the extra accounts, the Desk's reading of each; probe: true leaves window.__owner(code), which evaluates code inside the page script's own scope */
const open = async (pageWork) => {
  const p = await richOwnerPage({ pageWork, probe: true, before: frozen, sheetAnswer: (j) => ({ ...j, accounts: j.accounts.concat(MORE) }), inputsAnswer: catalogMore,
    extra: (route) => {
      if (route === "/all/sent/4567-89ab") return { ok: true, sent: ISO };
      const m = /^\/all\/maker\/(customer-of|reward-of)\/(.+)$/.exec(route), k = m && m[1] + "/" + decodeURIComponent(m[2]);
      return k && READINGS[k] ? { ok: true, reading: READINGS[k] } : k ? { ok: true, reading: {} } : undefined;
    } });
  await p.work.quiet(); await p.work.quiet();
  /* the threads are read on entering Messages, so the card can say a line of theirs waits for his reply */
  enter(p.d, "customers", "messages"); await p.work.quiet(); await p.work.quiet();
  enter(p.d, "customers", "accounts"); await p.work.quiet(); await p.work.quiet();
  return p;
};
const tidy = (n) => (n ? n.outerHTML : "(none)");
const KEY = { owe: "abcd-efgh", none: "jkmn-pqrs", lock: "tvwx-yz23", unsent: "4567-89ab", test: "0000-0000", rfnd: "rfnd-acct", gds1: "gds1-acct", agrd: "agrd-acct", clr1: "clr1-acct", unop: "unop-acct", assc: "assc-acct", dffr: "dffr-acct" };
/* a card opened as he opens it: a tap on its row's text, then the reads it makes settle */
const openCard = async (p, k) => {
  const row = p.d.querySelector('#rlist [data-u="' + KEY[k] + '"] [data-act="acct.open"]');
  if (!row) return false;
  row.click(); await p.work.quiet(); await p.work.quiet(); await p.work.quiet();
  return true;
};
/* every case of the section, drawn: the list in each state, then each account's card, then the two things a card does that redraw it. The names are the keys of the baseline. */
export async function drawAll(pageWork) {
  const p = await open(pageWork), d = p.d, w = p.w, out = {};
  const type = async (v) => { const q = d.getElementById("rq"); q.value = v; q.dispatchEvent(new w.Event("input", { bubbles: true })); await p.work.quiet(); };
  const list = () => ["alead", "scount", "rlist", "afil"].map((id) => id + ": " + tidy(d.getElementById(id))).join("\n");
  out["list: all"] = list();
  for (const f of ["unsent", "unopened", "owes", "locked", "none", "all"]) { d.querySelector('#afil button[data-f="' + f + '"]').click(); await p.work.quiet(); out["list: " + f] = list(); }
  await type("cx3"); out["list: find cx3"] = list();
  await type("cx 3"); out["list: find with a space"] = list();
  await type("agrd"); out["list: find a username"] = list();
  await type("nothing-like-this"); out["list: find with no hit"] = list();
  await type("");
  const cards = [["owing, a waiting line, their % and reward", "owe"], ["no account", "none"], ["locked", "lock"], ["not sent", "unsent"], ["practice", "test"], ["a refund", "rfnd"], ["goods to hand over", "gds1"],
    ["agreed, partner waiting", "agrd"], ["clear, one rate", "clr1"], ["never opened", "unop"], ["an associate", "assc"], ["their page differs", "dffr"]];
  for (const [name, k] of cards) {
    if (!await openCard(p, k)) { out["card: " + name] = "(no row)"; continue; }
    out["card: " + name] = tidy(d.getElementById("aopen"));
    out["card: " + name + " (the row marked open)"] = [...d.querySelectorAll("#rlist [aria-current]")].map((r) => r.tagName + " " + (r.getAttribute("data-u") || r.getAttribute("data-key"))).join(", ") + " | open: " + d.getElementById("oAccts").classList.contains("open") + " | none: " + d.getElementById("anone").hidden;
  }
  /* Mark as sent, on the card of the account not sent: Where it stands gains a row, the button goes, and the list moves the account from To do to Pending */
  await openCard(p, "unsent");
  const sent = byAct(d.getElementById("aopen"), "acct.sent");   /* a card that is not there is a failed check, never a crash */
  if (sent) sent.click();
  await p.work.quiet(); await p.work.quiet();
  out["mark as sent: the card"] = tidy(d.getElementById("aopen"));
  out["mark as sent: the list"] = list();
  /* a filter let go: Locked out is chosen, then the one locked account is unlocked, and the list falls back to All with the menu marked so */
  d.querySelector('#afil button[data-f="locked"]').click(); await p.work.quiet();
  w.__owner("sheetRows.forEach(function(a){ a.locked=null; }); drawRoster();"); await p.work.quiet();
  out["list: a filter let go"] = list();
  return { out, p };
}
const diffs = (now, base, names) => names.filter((k) => now[k] !== base[k]);
const where = (now, base, k) => { const a = now[k] || "", b = base[k] || ""; let i = 0; while (i < a.length && a[i] === b[i]) i++; return k + " from " + i + ": was " + J(b.slice(Math.max(0, i - 40), i + 70)) + " now " + J(a.slice(Math.max(0, i - 40), i + 70)); };

/* ---- a second side, in the page's own scope: nothing of the customer's in it, to read back what the lifted functions take from a table ---- */
const PROBE = `(function(){
  var holder=document.createElement('div'); holder.id='probebox';
  holder.innerHTML='<div class="afhead"><div id="probebar"><button data-f="all"><span class="amb-segment__count"></span></button><button data-f="odd"><span class="amb-segment__count"></span></button><button data-f="none"><span class="amb-segment__count"></span></button></div></div>';
  document.body.appendChild(holder);
  /* the place the list and the open page share, its two panes, a pane to scroll, and a stylesheet the test fills to say "from 960px" (the way back hidden) */
  var placeEl=document.createElement('div'), noneEl=document.createElement('div'), paneEl=document.createElement('div'), scrollEl={scrollTop:0}, styleEl=document.createElement('style');
  placeEl.id='probeplace'; noneEl.id='probenone'; paneEl.id='probepane'; paneEl.hidden=true; placeEl.appendChild(noneEl); placeEl.appendChild(paneEl); document.body.appendChild(placeEl); document.head.appendChild(styleEl);
  var kept='all', typed={value:''}, drawn=0, redrawn=0, ready=true, tapped=[], opened='P2';
  var pool=[{n:'1',code:'PX1-AAA',sev:'soon',word:'Waits',rm:5},{n:'2',code:'PX2-AAA',sev:'now',word:'Late',rm:30},{n:'3',code:'PX3-AAA',sev:'now',word:'Late',rm:70},{n:'4',code:'PX4-AAA',sev:'watch',word:'Quiet',rm:0}];
  SIDES.probe={
    card:'oprobe scard', keyAttr:'data-probe', nofig:function(a){ return !!a.hidefig; },
    view:function(a){ return {id:'P-'+a.code, title:'Probe '+a.code, code:a.code, plain:false, state:{sev:'now', word:'Probe state', age:'2 d', late:true}, under:'under it', hint:'A probe hint', loans:!!a.loans}; },
    cases:[[function(a){ return !!a.owing; }, function(a, t, s){ return {word:'Probe owes', fig:'RM '+a.owing, hot:!!s.late}; }], [function(){ return true; }, function(){ return {word:'Probe rest', fig:'Nil', hot:false}; }]],
    stand:function(a, standRow){ standRow('Probe row','one'); standRow('Second row','two',true); }, standFoot:function(a, stand){ stand.foot('Probe foot'); },
    order:['stand','probeown','loans'], slots:{probeown:function(c, a, ctx){ var g=aGroup('Probe group','aprobe'); g.add(aLine('Own line', ctx.v.id)); c.appendChild(g); }},
    pill:function(a, ctx){ var b=el('button','amb-pill amb-pill--block','Probe pill'); b.type='button'; return b; }, end:function(a, endList, ctx){ endList.add(el('span',null,'End row')); },
    box:function(){ return document.getElementById('probebox'); }, find:function(){ return typed; }, bar:'#probebar button[data-f]',
    filters:{all:function(){ return true; }, odd:function(a){ return /[13]$/.test(a.n); }, none:function(){ return false; }}, get:function(){ return kept; }, set:function(v){ kept=v; }, draw:function(){ redrawn++; partyList('probe'); },
    pool:function(){ return pool; }, ready:function(){ return ready; }, hay:function(a){ return a.code+' '+a.word; }, head:function(){ drawn++; }, none:'Nothing here.',
    state:function(a){ return {sev:a.sev, word:a.word, age:'', rm:a.rm}; }, who:function(a){ return a.code; }, id:function(a){ return 'P'+a.n; }, also:function(a){ return ' / probe'; },
    way:function(a, s, c){ var b=el('button','amb-pill amb-pill--sm','Go'); b.type='button'; c._add(b); }, act:'probe.open', opened:function(){ return opened; }, open:function(id){ tapped.push(id); }, tile:'aprobe',
    place:function(){ return placeEl; }, pane:function(){ return paneEl; }, empty:function(){ return noneEl; }, scroller:function(){ return scrollEl; },
    look:function(id){ return pool.filter(function(a){ return 'P'+a.n===id; })[0]; }, setOpen:function(v){ opened=v; },
    back:{act:'probe.back', to:'probes', word:'All probes'}, page:function(box, a){ box.appendChild(partyPage('probe', a)); }
  };
  window.__probe={ find:function(v){ typed.value=v; }, kept:function(){ return kept; }, keep:function(v){ kept=v; }, drawn:function(){ return drawn; }, redrawn:function(){ return redrawn; }, ready:function(v){ ready=v; }, tapped:function(){ return tapped.slice(); }, box:holder,
    pressed:function(){ return [].map.call(holder.querySelectorAll('#probebar button'), function(b){ return b.getAttribute('aria-pressed')||''; }); },
    place:placeEl, pane:paneEl, none:noneEl, scroll:scrollEl, opened:function(){ return opened; }, wide:function(on){ styleEl.textContent=on?'.aback{display:none}':''; } };
  return 'registered';
})()`;
/* the page's bindings wrapped, each call logged with the side it was given and what it returned */
const SPY = `(function(){
  var log=window.__spy=[];
  function wrap(name, f){ return function(){ var r=f.apply(this, arguments); log.push({fn:name, side:arguments[0], arg:arguments[1], ret:r}); return r; }; }
  partyPage=wrap('partyPage', partyPage); partyList=wrap('partyList', partyList); partyRow=wrap('partyRow', partyRow); rateTile=wrap('rateTile', rateTile);
  partyOpen=wrap('partyOpen', partyOpen); partyFilter=wrap('partyFilter', partyFilter); pageTop=wrap('pageTop', pageTop);
  return 'on';
})()`;
const sparkPoints = (rates) => { const lo = Math.min(...rates), hi = Math.max(...rates), span = hi - lo || 1; return rates.map((x, i) => (i * 120 / (rates.length - 1)).toFixed(1) + "," + (32 - (x - lo) / span * 28).toFixed(1)).join(" "); };
const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");

export async function run({ ok, pageWork }) {
  const { out, p } = await drawAll(pageWork);
  if (process.env.PARTY_LIFT_WRITE) {
    mkdirSync(dirname(SNAP), { recursive: true });
    writeFileSync(SNAP, J(out, null, 1) + "\n");
    ok(false, "baseline written, not checked: " + Object.keys(out).length + " cases to " + SNAP + " (PARTY_LIFT_WRITE is set, so this section never passes)");
    return;
  }
  const base = JSON.parse(readFileSync(SNAP, "utf8")), d = p.d, w = p.w;
  const names = Object.keys(base), listNames = names.filter((k) => /^list:/.test(k)), cardNames = names.filter((k) => /^card:|^mark as sent:/.test(k));
  /* the baseline holds what the section draws, and each case is a real draw, so an empty draw on both sides is never an equal pair */
  const rows = (k) => (base[k].match(/data-u="/g) || []).length;
  const hollow = names.filter((k) => !base[k] || base[k] === "(no row)" || base[k] === "(none)" || !out[k] || out[k] === "(no row)" || out[k] === "(none)");
  ok(J(Object.keys(out).sort()) === J(names.slice().sort()) && !hollow.length && rows("list: all") === 12 && (out["list: all"].match(/data-u="/g) || []).length === 12 && (base["list: all"].match(/<section class="agroup"/g) || []).length === 3 && new Set(base["list: all"].match(/data-f="\w+"/g)).size === 6,
    "L0 the cases drawn are the baseline's, every one a real draw: " + names.length + " cases, " + rows("list: all") + " rows in the full list, hollow " + J(hollow));

  /* L1 */
  const l1 = diffs(out, base, listNames);
  ok(listNames.length === 11 && !l1.length, "L1 Customers' list draws as before the lift in all " + listNames.length + " states (each filter, three finds, none found, a filter let go): " + (l1.length ? where(out, base, l1[0]) : "equal"));
  /* L2 */
  const l2 = diffs(out, base, cardNames);
  ok(cardNames.length === 26 && !l2.length && /class="oacct scard" data-acct="abcd-efgh"/.test(base["card: owing, a waiting line, their % and reward"]) && /class="amb-foot afoot"/.test(base["card: no account"]),
    "L2 the account card draws as before the lift for each of twelve kinds of account, and after Mark as sent: " + cardNames.length + " cases, " + (l2.length ? where(out, base, l2[0]) : "equal"));
  /* L3: the tile, as the card's own box holds it, against the rates it was given */
  await openCard(p, "owe");
  const tile = d.querySelector("#aopen .acust .amb-tiles"), svg = tile && tile.querySelector("svg"), poly = svg && svg.querySelector("polyline");
  const want = sparkPoints([100, 110, 104.5]);
  const tileHtml = tile ? tile.outerHTML : "";
  await openCard(p, "clr1");
  const lone = d.querySelector("#aopen .acust");
  ok(!!tile && tile.className === "amb-tiles acust__tiles" && tile.children.length === 1 && tile.firstElementChild.className === "amb-tile acust__tile" && J([...tile.firstElementChild.children].map((e) => e.tagName)) === J(["SPAN", "SPAN", "svg"])
    && t(tile.querySelector(".amb-tile__label")) === "Last 3 rates" && t(tile.querySelector(".amb-tile__figure")) === "RM 100 to RM 110" && svg.getAttribute("class") === "amb-tile__spark acust__spark" && svg.getAttribute("viewBox") === "0 0 120 36"
    && svg.getAttribute("preserveAspectRatio") === "none" && svg.getAttribute("role") === "img" && svg.getAttribute("aria-label") === "Their price a unit, RM 100, RM 110, RM 104.50" && poly.getAttribute("points") === want && want === "0.0,32.0 60.0,4.0 120.0,19.4"
    && !!lone && !lone.querySelector(".amb-tiles") && base["card: owing, a waiting line, their % and reward"].includes(tileHtml),
  "L3 the rate tile of This customer is Ambient's tile with its label and figure and a polyline the rates give, none for one rate, and the baseline holds it as it is: " + tileHtml.slice(0, 400));

  /* F1: the bindings wrapped, then each draw made as he makes it */
  w.__owner(SPY);
  const spy = () => w.__spy.splice(0), calls = (log, fn) => log.filter((c) => c.fn === fn);
  spy();
  await openCard(p, "owe");
  const log1 = spy(), pages = calls(log1, "partyPage"), card = d.querySelector("#aopen .oacct");
  ok(pages.length === 1 && pages[0].side === "customer" && pages[0].ret === card && !!card && card.getAttribute("data-acct") === "abcd-efgh",
    "F1a the account card is drawn by partyPage with the side customer, and what it returns is the card on the page: " + J(log1.map((c) => c.fn + ":" + c.side)));
  const tiles = calls(log1, "rateTile");
  ok(tiles.length === 1 && tiles[0].side === "customer" && tiles[0].ret === d.querySelector("#aopen .acust .amb-tiles") && !!tiles[0].ret.parentNode,
    "F1d the tile of This customer is drawn by rateTile with the side customer, and what it returns is the tile on the page: " + J(log1.map((c) => c.fn + ":" + c.side)));
  /* the same tap, read as an open: partyOpen with the side customer, the pane its page and way back, and what partyPage returned standing in the pane */
  const opens = calls(log1, "partyOpen"), aopen = d.getElementById("aopen"), backs = aopen.querySelectorAll("button[data-back]");
  ok(opens.length === 1 && opens[0].side === "customer" && opens[0].arg === "abcd-efgh" && !!pages.length && aopen.contains(pages[0].ret) && aopen.firstElementChild === backs[0] && backs.length === 1
    && backs[0].getAttribute("data-back") === "accounts" && backs[0].getAttribute("data-act") === "acct.back" && aopen.children.length === 2,
  "F1e a tap on a row opens its account through partyOpen with the side customer, the pane holding the way back and the page partyPage returned: " + J(log1.map((c) => c.fn + ":" + c.side + ":" + (typeof c.arg === "string" ? c.arg : ""))));
  spy();
  const q = d.getElementById("rq"); q.value = "cx"; q.dispatchEvent(new w.Event("input", { bubbles: true })); await p.work.quiet();
  const log2 = spy(), lists = calls(log2, "partyList"), rowCalls = calls(log2, "partyRow"), onPage = [...d.querySelectorAll("#rlist li[data-u]")];
  ok(lists.length === 1 && lists[0].side === "customer" && lists[0].ret === undefined && !!onPage.length,
    "F1b the list is drawn by partyList with the side customer, once a draw: " + J(log2.map((c) => c.fn + ":" + c.side)));
  ok(onPage.length > 3 && rowCalls.length === onPage.length && rowCalls.every((c) => c.side === "customer") && rowCalls.every((c) => onPage.includes(c.ret[0]) && c.ret[1].classList.contains("oask")),
    "F1c each row of the list is drawn by partyRow with the side customer, and what it returns is the row and its tail on the page: " + rowCalls.length + " calls for " + onPage.length + " rows");
  q.value = ""; q.dispatchEvent(new w.Event("input", { bubbles: true })); await p.work.quiet();
  /* F1f: a filter chosen on the bar is chosen by partyFilter with the side customer, which has partyList draw the list again */
  spy();
  d.querySelector('#afil button[data-f="owes"]').click(); await p.work.quiet();
  const log3 = spy(), picks = calls(log3, "partyFilter"), lists3 = calls(log3, "partyList");
  ok(picks.length === 1 && picks[0].side === "customer" && picks[0].arg === "owes" && lists3.length === 1 && lists3[0].side === "customer" && log3.findIndex((c) => c.fn === "partyList") < log3.findIndex((c) => c.fn === "partyFilter")
    && d.querySelector('#afil button[data-f="owes"]').getAttribute("aria-pressed") === "true" && d.querySelector('#afil button[data-f="all"]').getAttribute("aria-pressed") === "false",
  "F1f choosing a filter calls partyFilter with the side customer, which draws the list through partyList and presses the chosen one: " + J(log3.map((c) => c.fn + ":" + c.side + ":" + (typeof c.arg === "string" ? c.arg : ""))));
  d.querySelector('#afil button[data-f="all"]').click(); await p.work.quiet();

  /* F2: a second side, drawn by the same functions */
  w.__owner(PROBE); spy();
  const pr = w.__probe, V = (js) => w.__owner(js);
  const MARK = ["ahead", "astand", "aprobe", "abooks", "aend", "afoot"], mark = (c) => MARK.find((m) => c.classList.contains(m));
  const page = V("partyPage('probe', {code:'PX1-AAA', owing:40})"), kids = [...page.children].map(mark);
  const plain = V("partyPage('probe', {code:'PX2-AAA', hidefig:true, loans:true})");
  ok(page.tagName === "SECTION" && page.className === "oprobe scard" && page.getAttribute("data-probe") === "P-PX1-AAA" && !page.hasAttribute("data-acct")
    && J(kids) === J(["ahead", "astand", "aprobe", "aend", "afoot"]) && page.children[0].className === "asec ahead"
    && t(page.querySelector(".ahead h2")) === "Probe PX1-AAA" && page.querySelector(".ahead h2").getAttribute("data-who") === "PX1-AAA" && page.querySelector(".ahead h2").classList.contains("ahead__code")
    && t(page.querySelector(".ahead__kind")) === "Probe state" && page.querySelector(".ahead__kind").classList.contains("amb-chip--neg") && t(page.querySelector(".ahead .nage")) === "2 d" && page.querySelector(".nage").classList.contains("nage--late")
    && t(page.querySelector(".ahead .un")) === "under it" && t(page.querySelector(".ahead__fig .amb-stat__label")) === "Probe owes" && t(page.querySelector(".ahead__fig .amb-stat__value")) === "RM 40"
    && page.querySelector(".ahead__fig .amb-stat__value").classList.contains("amb-neg") && t(page.querySelector(".ahead__differs")) === "A probe hint",
  "F2a partyPage draws a second side's page in its own class, key, head, figure and hint: " + J(kids) + " " + page.className);
  ok(J([...page.querySelectorAll(".astand [data-line]")].map((r) => r.getAttribute("data-line"))) === J(["Probe row", "Second row"]) && t(page.querySelector(".astand .amb-settings__foot")) === "Probe foot"
    && page.querySelector(".astand").getAttribute("aria-label") === "Where it stands" && t(page.querySelector(".aprobe")) === "Probe groupOwn lineP-PX1-AAA" && t(page.querySelector(".aend")) === "End row" && t(page.querySelector(".aend .amb-settings__foot")) === ""
    && page.querySelector(".aend .amb-settings__foot").getAttribute("role") === "status" && t(page.lastElementChild) === "Probe pill" && page.lastElementChild.className === "amb-foot afoot"
    && !page.querySelector(".asign, .athread, .abooks, .astory, .amore") && !!plain.querySelector(".abooks") && plain.querySelector(".abooks").getAttribute("data-loans") === "P-PX2-AAA" && !plain.querySelector(".ahead__fig")
    && J([...plain.children].map(mark)) === J(["ahead", "astand", "aprobe", "abooks", "aend", "afoot"]),
  "F2a and its slots: the side's own rows of Where it stands, its foot, its own group in the place its order gives, Loans only when its view says so, the end group and the pill last: " + J([...plain.children].map(mark)));
  /* the list, over the probe's own box */
  const box = () => pr.box, secs = () => [...box().querySelectorAll("section.agroup")];
  V("partyList('probe')"); await p.work.quiet();
  const rowsIn = (s) => [...s.querySelectorAll("li[data-u]")].map((r) => r.getAttribute("data-u"));
  const first = box().querySelector('li[data-u="P3"]');
  ok(J(secs().map((s) => s.getAttribute("data-sev") + ":" + t(s.querySelector("h2")))) === J(["now:To do", "soon:Pending", "watch:FYI"]) && J(rowsIn(secs()[0])) === J(["P3", "P2"]) && !!first
    && first.querySelector(".arow__open").getAttribute("data-act") === "probe.open" && first.querySelector(".arow__open").getAttribute("data-key") === "a:P3" && first.getAttribute("aria-current") === null
    && box().querySelector('li[data-u="P2"]').getAttribute("aria-current") === "true" && first.querySelector(".arow__open").getAttribute("aria-label") === "Late: PX3-AAA / probe, RM 70"
    && J([...box().querySelectorAll("#probebar button")].map((b) => t(b) + "/" + (b.getAttribute("aria-disabled") || ""))) === J(["4/", "2/", "0/true"]) && pr.drawn() === 1,
  "F2b partyList draws a second side's list under the heads To do, Pending and FYI, the largest sum first, its counts and dimmed filter, its notice drawn once: " + J(secs().map((s) => rowsIn(s))) + " " + J([...box().querySelectorAll("#probebar button")].map((b) => t(b))));
  pr.keep("odd"); V("partyList('probe')");
  const odd = secs().flatMap(rowsIn).sort();
  pr.keep("none"); V("partyList('probe')");
  const letGo = pr.kept(), pressedAt = pr.pressed(), afterLetGo = secs().flatMap(rowsIn).length;
  pr.keep("all"); pr.find("px3"); V("partyList('probe')");
  const one = secs().flatMap(rowsIn);
  pr.find("quiet"); V("partyList('probe')");
  const byWord = secs().flatMap(rowsIn);
  pr.find("ZZZ"); V("partyList('probe')");
  const none = box().querySelector("p.amb-empty"), noGroups = secs().length;
  pr.find(""); pr.ready(false); V("partyList('probe')");
  const blank = [...box().querySelectorAll("#probebar .amb-segment__count")].map((c) => c.textContent); pr.ready(true);
  ok(J(odd) === J(["P1", "P3"]) && letGo === "all" && J(pressedAt) === J(["true", "false", "false"]) && afterLetGo === 4 && J(one) === J(["P3"]) && J(byWord) === J(["P4"]) && J(blank) === J(["", "", ""]) && !!none && t(none) === "Nothing here." && noGroups === 0 && box().querySelector(".afhead") && !!box().querySelector("#probebar"),
    "F2b the chosen filter narrows, an emptied one is let go and marked, a find narrows by what the side matches (its code, its word), counts stay blank until the side is ready, and a list with no hit says the side's own word: " + J([odd, letGo, pressedAt, one, byWord, blank, none && t(none)]));
  /* a row */
  const row = V("partyRow('probe', {n:'7', code:'PX7-AAA', sev:'soon', word:'Waits', rm:12})"), pill = row[0].querySelector(".amb-row__trail button");
  row[0].querySelector(".arow__open").click();
  const tapped = pr.tapped();
  ok(Array.isArray(row) && row.length === 2 && row[0].className === "amb-row arow" && row[0].getAttribute("data-u") === "P7" && row[1].className === "oask" && row[1].getAttribute("data-rowof") === "P7" && row[1].getAttribute("role") === "status"
    && !!pill && t(pill) === "Go" && pill.getAttribute("data-key") === "P7" && J([...row[0].children].map((c) => c.className)) === J(["amb-row__main arow__open", "amb-row__trail"]) && t(row[0].querySelector(".amb-row__sub")) === "Waits, RM 12"
    && t(row[0].querySelector(".acode")) === "PX7-AAA" && row[0].querySelector(".arow__open").getAttribute("data-act") === "probe.open" && row[0].querySelector(".arow__open").getAttribute("data-key") === "a:P7" && row[0].getAttribute("aria-current") === null && J(tapped) === J(["P7"]),
  "F2c partyRow draws a second side's row in its own act, key, word and pill, the tail named for its party, and a tap on its text opens that party: " + J(tapped) + " " + (row[0] ? row[0].outerHTML.slice(0, 300) : "none"));
  /* the tile */
  const rt = V("rateTile('probe', {rates:[5,9,7,7], label:'Probe label', figure:'Probe figure', aria:'Probe aria'})"), rsvg = rt.querySelector("svg"), pw = sparkPoints([5, 9, 7, 7]);
  ok(rt.className === "amb-tiles aprobe__tiles" && rt.firstElementChild.className === "amb-tile aprobe__tile" && t(rt.querySelector(".amb-tile__label")) === "Probe label" && t(rt.querySelector(".amb-tile__figure")) === "Probe figure"
    && rsvg.getAttribute("class") === "amb-tile__spark aprobe__spark" && rsvg.getAttribute("aria-label") === "Probe aria" && rsvg.querySelector("polyline").getAttribute("points") === pw && pw === "0.0,32.0 40.0,4.0 80.0,18.0 120.0,18.0",
  "F2d rateTile draws a second side's tile in its own classes, words and a polyline of the rates it is given: " + rt.outerHTML.slice(0, 300));
  /* under two rates there is no line to draw: the tile stands with its label and figure, and no point is nought over nought; two rates draw the line between them */
  const one1 = V("rateTile('probe', {rates:[7], label:'Lone label', figure:'Lone figure', aria:'Lone aria'})"), none0 = V("rateTile('probe', {rates:[], label:'No label', figure:'No figure', aria:'No aria'})"), two2 = V("rateTile('probe', {rates:[3,8], label:'Pair label', figure:'Pair figure', aria:'Pair aria'})");
  const tkids = (n) => J([...(n.firstElementChild ? n.firstElementChild.children : [])].map((e) => e.getAttribute("class")));
  ok(one1.className === "amb-tiles aprobe__tiles" && !!one1.firstElementChild && one1.firstElementChild.className === "amb-tile aprobe__tile" && tkids(one1) === J(["amb-tile__label", "amb-tile__figure"])
    && t(one1.querySelector(".amb-tile__label")) === "Lone label" && t(one1.querySelector(".amb-tile__figure")) === "Lone figure" && !one1.querySelector("svg, polyline") && !/NaN|Infinity/.test(one1.outerHTML)
    && !!none0.firstElementChild && tkids(none0) === J(["amb-tile__label", "amb-tile__figure"]) && !none0.querySelector("svg, polyline") && !/NaN|Infinity/.test(none0.outerHTML)
    && tkids(two2) === J(["amb-tile__label", "amb-tile__figure", "amb-tile__spark aprobe__spark"]) && two2.querySelector("polyline").getAttribute("points") === sparkPoints([3, 8]) && sparkPoints([3, 8]) === "0.0,32.0 120.0,4.0",
  "F2d' one rate, or none, draws the tile with its label and figure and no spark (never a point of NaN), and two rates draw the line between them: " + one1.outerHTML.slice(0, 200) + " | " + two2.outerHTML.slice(0, 200));

  /* F2e: a tap on a row opens a party, over the probe's own place, panes, list and way back */
  const live = (n) => [...box().querySelectorAll("li[data-u]")].filter((r) => r.getAttribute("aria-current") === "true").map((r) => r.getAttribute("data-u"));
  V("partyList('probe')");
  const before = J([pr.place.classList.contains("open"), pr.pane.hidden, pr.none.hidden, live()]);
  pr.scroll.scrollTop = 50; pr.wide(true); spy();
  V("partyOpen('probe', 'P3')");
  const logWide = spy(), scrolledWide = pr.scroll.scrollTop, backB = pr.pane.firstElementChild, pageB = pr.pane.children[1];
  pr.scroll.scrollTop = 50; pr.wide(false);
  V("partyOpen('probe', 'P1')");
  const logNarrow = spy(), scrolledNarrow = pr.scroll.scrollTop;
  V("partyOpen('probe', 'P3')");
  const openNow = J([pr.place.classList.contains("open"), pr.pane.hidden, pr.none.hidden, live(), pr.opened(), pr.pane.children.length]);
  ok(before === J([false, true, false, ["P2"]]) && openNow === J([true, false, true, ["P3"], "P3", 2]) && backB.tagName === "BUTTON" && backB.className === "amb-pill amb-pill--quiet amb-pill--sm aback" && backB.getAttribute("data-act") === "probe.back"
    && backB.getAttribute("data-back") === "probes" && backB.getAttribute("aria-label") === "All probes" && t(backB) === "All probes" && !!backB.querySelector(".amb-icon--sm") && !backB.hasAttribute("data-key")
    && pageB.tagName === "SECTION" && pageB.className === "oprobe scard" && pageB.getAttribute("data-probe") === "P-PX3-AAA" && !pageB.hasAttribute("data-acct")
    && scrolledWide === 0 && !logWide.some((c) => c.fn === "pageTop") && scrolledNarrow === 50 && logNarrow.filter((c) => c.fn === "pageTop").length === 1,
  "F2e partyOpen opens a second side's party: its place open, its pane holding the way back in the side's act, destination and words and then the side's page, the prompt hidden, only that party's row marked, the side's own pane taken to its top from 960px and the page's top below it: " + before + " -> " + openNow);
  /* a party let go, or one the side does not know, closes the page and leaves nothing marked */
  V("partyOpen('probe', null)");
  const closedNull = J([pr.place.classList.contains("open"), pr.pane.hidden, pr.pane.children.length, pr.none.hidden, live(), pr.opened()]);
  V("partyOpen('probe', 'P3')"); V("partyOpen('probe', 'P99')");
  const closedUnknown = J([pr.place.classList.contains("open"), pr.pane.hidden, pr.pane.children.length, pr.none.hidden, live(), pr.opened()]);
  ok(closedNull === J([false, true, 0, false, [], null]) && closedUnknown === closedNull,
  "F2e' partyOpen with no party, or one the side does not know, closes the page: its place shut, its pane hidden and empty, the prompt shown, no row marked, nothing open: " + closedNull + " / " + closedUnknown);

  /* F2f: choosing a filter, over the probe's own bar and list */
  pr.keep("all"); pr.find(""); V("partyList('probe')");
  const redraw0 = pr.redrawn();
  V("partyFilter('probe', 'odd')");
  const pickedOdd = J([pr.kept(), pr.pressed(), secs().flatMap(rowsIn).sort(), pr.redrawn() - redraw0]);
  V("partyFilter('probe', 'no-such-filter')");
  const pickedOther = J([pr.kept(), pr.pressed(), secs().flatMap(rowsIn).sort(), pr.redrawn() - redraw0]);
  ok(pickedOdd === J(["odd", ["false", "true", "false"], ["P1", "P3"], 1]) && pickedOther === J(["all", ["true", "false", "false"], ["P1", "P2", "P3", "P4"], 2]),
  "F2f partyFilter takes the side's filter by name and an unknown name as all, presses the side's bar at the one chosen, and has the side draw its list again (S.draw): " + pickedOdd + " then " + pickedOther);

  /* F3: the names the lift adds, each declared once, and none on the customer's page */
  const own = readFileSync(join(REPO, "stmt", "owner.js"), "utf8"), pg = readFileSync(join(REPO, "stmt", "page.js"), "utf8");
  const FN = ["partyFig", "partyPage", "partyStand", "partyLoans", "partyRow", "partyList", "partyOpen", "partyBack", "partyFilter", "partyMark", "rateTile", "acctView", "acctStand", "acctStandFoot", "acctSlotThread", "acctSlotSign", "acctSlotMore", "acctSlotStory", "acctPill", "acctEnd", "acctWay"];
  const VAR = ["SIDES", "PARTY_SLOT"];
  const decl = (src, n) => (src.match(new RegExp("(^|[^A-Za-z0-9_$.])(function\\s+" + n + "\\s*\\(|(var|let|const)\\s+" + n + "\\b|" + n + "\\s*=[^=>])", "gm")) || []).length;
  const bad = [...FN, ...VAR].filter((n) => decl(own, n) !== 1 || decl(pg, n) !== 0);
  const customer = landingPage("aaaa-bbbb", "n1", null);
  const onCustomer = [...FN, ...VAR].filter((n) => customer.includes(n));
  ok(!bad.length && !onCustomer.length && FN.length + VAR.length === 23, "F3 the " + (FN.length + VAR.length) + " names the lift adds are each declared once in stmt/owner.js, none in stmt/page.js, and none travels to a customer's page: " + J([bad, onCustomer]));
}
