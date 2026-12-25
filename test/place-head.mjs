/* test/place-head.mjs: ONE HEAD FOR EVERY PLACE (Ambient 0.7.32).
 * Display only: no route, request body, price or booking changes. Every act a control had is kept; nav.add (the +) is retired.
 * Every place of Salt Admin opens the same way on every screen: its title alone, with no room kept over it for a button; then its head,
 * row 1 its parts as a sliding segment and row 2 its status, the same on every place (live, the time, the shop's state, Supply tight,
 * Ledger, Approve); then its headline. Filters leave the navigation: a list's filter is a pull-down menu at the head of that list.
 * Needs you's parts are its groups, To do, Pending and FYI; many parts slide (answer 2).
 * What is proved here, each check red under its own mutation (test/place-head.mutations.json):
 *   H1  every place's hero is its title alone, and the head stands next to it: nothing between
 *   H2  every head is the parts then the status; each segment slides and none wraps; Needs you's parts are To do, Pending, FYI
 *   H3  the status is the same on every place, Ledger and Approve at its end, and nothing carries a wide-only mark
 *   H4  no app bar and no + on his page; nav.add is gone and Record is in the dock
 *   H5  the kinds and the accounts' filters are pull-down menus at the head of their lists, outside every head, each choice keeping its act
 *   H6  the carried Ambient: two rows of one height, the title's hero with no room kept, the one sideways scroll, the words a phone does without
 *   H7  the page running: a part of Needs you draws its group alone and its tab counts; Approve is said on every place, never hidden;
 *       Ledger keeps its word until a tick or a count says it; the kinds' menu narrows the list
 *   H9 Orders' headline is shown on Approve, Payments and Ledger check and names the part in view, and
 *       Approve is the current view (aria-current) on its own part alone
 *   H10 an answer for the only order of a stage, whose card has gone, is shown on the headline, a repaint of the part leaves it, and a
 *       part taken lets it go
 *   H11 Customers' count of accounts stands over Accounts alone, hidden on Messages, Links and Associates; on the practice
 *       surface no headline in sight still says "Reading." once the reads settle, on any place
 * Geometry is measured in Chromium (the session's shots: every place at 360, 390, 430, 768, 1180, 1536 and 1920, rows at one height and top);
 * jsdom lays nothing out, so these read markup, rules and state. */
import { JSDOM } from "jsdom";
import { landingPage, SITE_STYLE } from "../stmt/page.js";
import { richOwnerPage, byAct } from "./maker-act.mjs";

export async function run({ ok, pageWork }) {
  const css = SITE_STYLE.replace(/\s+/g, " ");
  const owner = landingPage("", "phead", { master: "", accounts: [] });
  const dom = new JSDOM(owner), d = dom.window.document;
  const places = ["mHome", "oOrders", "oCustomers", "oVendors", "oShop"].map((id) => d.getElementById(id));
  /* H1 */
  const heroes = places.map((p) => p && p.querySelector(":scope > header.amb-hero"));
  /* over the title stands the kicker, the status as one small line a phone reads: Live and the time, Supply tight while it is, and the shop's state,
     the kicker's one control (a tap to Settings > Hours), hidden until it has a word. Nothing else stands in a hero */
  ok(heroes.every((h) => h && h.classList.contains("amb-hero--title") && h.children.length === 2 && h.children[1].matches("h1.amb-hero__title")
    && h.children[0].matches("p.amb-hero__kicker") && !!h.querySelector(":scope > " + "p.amb-hero__kicker > span[data-kicklive] + span[data-clock] + span[data-kickheat][hidden] + span[data-kickdot][hidden] + button.amb-hero__act[data-kickhours][data-act='kick.hours'][hidden]") && h.children[0].lastElementChild.matches("button.amb-hero__act") && h.querySelectorAll("button, a").length === 1),
    "every place's hero is its kicker (Live, the time, Supply tight and the shop's state, its one control) then its title: " + JSON.stringify(heroes.map((h) => h && h.children.length)));
  ok(heroes.every((h) => h.nextElementSibling && h.nextElementSibling.classList.contains("amb-head")), "and its head stands next to it, nothing between the title and the parts");
  /* H2 */
  const heads = places.map((p) => p.querySelector(":scope > .amb-head"));
  /* Settings is a list, so its head's first row is the way back to it and the open part's name (26 Dec 2026) */
  ok(heads.every((h, i) => h.children.length === 2 && h.children[0].matches(i === 4 ? "header#shopHead.arec[hidden]" : ".amb-segment.aparts") && h.children[1].matches(".amb-status")),
    "every head is row 1 the parts, then row 2 the status: " + JSON.stringify(heads.map((h) => [...h.children].map((c) => c.className.split(" ")[0]))));
  const segs = heads.map((h) => h.children[0]);
  ok(segs.slice(0, 4).every((s) => s.classList.contains("amb-segment--slide") && !s.classList.contains("amb-segment--wrap")),
    "each place's parts slide on one row and none wraps: " + JSON.stringify(segs.map((s) => s.className)));
  ok([...segs[0].querySelectorAll("[data-part]")].map((b) => b.getAttribute("data-part") + ":" + b.textContent).join() === "todo:To do,pending:Pending,fyi:FYI"
    && [...segs[0].querySelectorAll("[data-part]")].every((b) => b.getAttribute("data-act") === "part.needs." + b.getAttribute("data-part")),
    "Needs you's parts are its groups, To do, Pending and FYI, each with its act");
  ok([...d.querySelectorAll("#roster [data-part]")].every((b) => b.closest(".amb-head") || b.closest("#shopList")) && d.querySelectorAll("#shopList [data-part]").length === 11, "no part is reached from anywhere but a head, or Settings' list");
  /* H3 */
  const sig = (st) => [...st.querySelectorAll("*")].map((e) => e.tagName + "." + [...e.classList].sort().join(".") + (e.getAttribute("data-act") ? "@" + e.getAttribute("data-act") : "")).join(" ");
  const sts = heads.map((h) => h.children[1]);
  ok(sts.every((s) => sig(s) === sig(sts[0])), "the status is the same on every place: " + sig(sts[0]).slice(0, 160));
  const end = sts[1].querySelector(":scope > .amb-status__end");
  ok(sts[1].firstElementChild.matches("span.amb-status__live[data-barlive]") && sts[1].children[1].matches("span.amb-status__time[data-clock]")
    && sts[1].children[2].matches("button.amb-status__state[data-barhours][data-act='bar.hours']") && sts[1].children[3].matches("span.amb-status__flag[data-heat]") && !!sts[1].children[3].querySelector(".amb-status__word")
    && end && end.children.length === 2 && end.children[0].matches("button[data-ledger][data-act='bar.ledger']") && end.children[1].matches("button[data-approve][data-act='bar.approve']")
    && !end.children[1].hidden && end.children[1].querySelector("[data-approve-n]"),
    "in this order: live, the time, the shop's state, Supply tight, then Ledger and Approve at its end, Approve never drawn hidden");
  ok(!/data-wide/.test(owner), "nothing on his page is shown on a wide screen alone");
  ok(d.querySelectorAll("#aBarLive, #aBarHours, #aApprove").length === 3 && d.getElementById("mHome").contains(d.getElementById("aBarLive")), "the ids the bar reads are Needs you's, once each");
  /* H4 */
  ok(!d.querySelector("#roster > .amb-appbar") && !d.getElementById("oAdd") && !/nav\.add/.test(owner), "his page has no app bar and no +: Record is one tap in the dock");
  /* Vendors took Record's slot in the dock and the rail (its tag), and Record is reached by its address until Part 8 */
  ok(!!d.querySelector('#roster .place[data-m="vendors"][data-act="nav.vendors"]') && !d.querySelector('#roster .place[data-m="record"]'), "and Vendors stands in the dock and the rail, Record in neither");
  /* H5 */
  const kinds = d.getElementById("nKinds"), afil = d.getElementById("afil");
  ok(kinds && afil && [kinds, afil].every((m) => m.matches(".amb-filter__menu[hidden]") && !m.closest(".amb-head") && m.parentNode.matches(".amb-filter")
    && m.parentNode.querySelector(":scope > button.amb-filter__btn[aria-expanded='false'][aria-controls='" + m.id + "']")),
    "the kinds and the accounts' filters are pull-down menus, shut, outside every head");
  ok(kinds.closest(".nsplit") && kinds.closest(".amb-filter").parentNode.nextElementSibling === d.getElementById("nlist"), "the kinds' menu stands at the head of the list it narrows");
  ok(afil.closest("#rlist") && afil.closest(".afind") && afil.closest(".afind").querySelector(".amb-search #rq"), "the accounts' menu stands beside the find field, at the head of the accounts");
  ok(afil.parentNode.classList.contains("amb-filter--end") && !kinds.parentNode.classList.contains("amb-filter--end"), "the accounts' menu, at the end of its row, opens toward the start so it stays on the screen");
  /* Purchases joined the kinds, beside Orders */
  ok([...kinds.querySelectorAll("button")].map((b) => b.getAttribute("data-act")).join() === "need.kind.all,need.kind.orders,need.kind.purchases,need.kind.payments,need.kind.messages,need.kind.rows,need.kind.accounts"
    && [...afil.querySelectorAll("button")].map((b) => b.getAttribute("data-act")).join() === "acct.filter-all,acct.filter-unsent,acct.filter-unopened,acct.filter-owes,acct.filter-locked,acct.filter-none"
    && [kinds, afil].every((m) => m.querySelectorAll('[aria-pressed="true"]').length === 1 && m.querySelector('[aria-pressed="true"] .amb-filter__word').textContent === "All"),
    "each choice keeps its act, one is pressed, and its word is the pill's");
  ok(!d.querySelector(".amb-segment--wrap[data-place], .amb-segment--wrap .aparts, .nchips"), "no filter is drawn as a row of pills where parts stand");
  /* H12 (measured in Chromium at 390): the three find rows (Orders, Customers, Vendors) centre their 44px Show pill on the 48px
     field, and each field's placeholder is "A code", the words that hold with the longest choice pressed (65px of room on Orders, 69px on Customers).
     M1b (the find field's review): the row wraps its filter under the field when the two do not fit, and the field's basis is 8rem, so the
     words stay whole at every width and the filter wraps only where it must (from 960 to 1100px); 12rem wrapped it 66px too early */
  const finds = [...d.querySelectorAll(".afind")].map((r) => [r.closest("[id^='o']") && r.closest("[id^='o']").id, (r.querySelector(".amb-search input") || {}).placeholder, !!r.querySelector(":scope > .amb-filter")]);
  ok(/(^| )\.afind > \.amb-filter \{ align-self: center; \}/.test(css) && /(^| )\.afind \{ display: flex; flex-wrap: wrap; align-items: center; gap: var\(--amb-space-2\); \}/.test(css)
    && /(^| )\.afind > \.amb-search \{ flex: 1 1 8rem; min-width: 0; \}/.test(css) && finds.length === 3 && finds.every((f) => f[1] === "A code" && f[2]),
    "the three find rows centre the Show pill on the field, wrap it under the field on an 8rem basis where the two do not fit, and each placeholder is A code: " + JSON.stringify(finds));
  dom.window.close();
  /* H8 (the Counter, his answer 3): the customer's places open with the title alone, then the head: Orders' views as row 1 on Orders alone (drawn by the
     page's script, test/counter-orders-cards.mjs), and on every place the status row, open or closed, who is signed in, and the bell at its end */
  const cdom = new JSDOM(landingPage("abcd-efgh", "pheadc", null)), cd = cdom.window.document, tabs = cd.getElementById("tabs");
  const chero = tabs && tabs.querySelector(".amb-screen > header.amb-hero"), chead = chero && chero.nextElementSibling, cst = chead && chead.querySelector(":scope > .amb-status");
  ok(!!tabs && !tabs.querySelector(":scope > .amb-appbar") && chero.classList.contains("amb-hero--title") && chero.children.length === 1 && chero.children[0].id === "placeT",
    "the Counter's places keep no app bar and open with the title alone");
  ok(!!chead && chead.id === "cHead" && chead.classList.contains("amb-head") && chead.lastElementChild === cst
    /* the time is its own span a phone keeps, "Signed in as" a word a phone drops, the bell one control at a time */
    && cst.children[0].matches("span.amb-status__state#cOpen[hidden]") && cst.children[1].matches("span.amb-status__time#cWhen[hidden]") && cst.children[2].matches("span.amb-status__text[data-wholine]")
    && cst.children[2].firstElementChild.matches("svg.amb-icon") && cst.children[2].children[1].matches("span.amb-status__word") && /^Signed in as\s*$/.test(cst.children[2].children[1].textContent) && cst.children[2].children[2].matches("span.mono[data-whoname]")
    && cst.children[3].matches("div#bellBox.amb-status__end[hidden]") && !!cst.querySelector("#bellCall.amb-pill.amb-pill--quiet svg") && !!cst.querySelector("#bell.amb-circle.amb-circle--plain[hidden]"),
    "then its head: the status row, open or closed, when that changes, who is signed in, and the bell, one control at a time, at its end");
  const views = chead.firstElementChild;
  ok(views.matches("div.amb-segment.amb-segment--tabs.amb-segment--slide.otabs[hidden]") && !views.classList.contains("amb-segment--wrap") && [...views.querySelectorAll("[data-otab]")].map((b) => b.getAttribute("data-otab")).join() === "all,open,pay,done"
    /* nothing is said under the title, so the head is followed by the place itself */
    && !cd.querySelector("#oPanes .otabs") && !cd.getElementById("cstay") && !cd.getElementById("todayOpen") && !!cd.querySelector("#today #todayLine"),
    "Orders' views are drawn once as the head's first row, sliding, never wrapping, hidden but on Orders; nothing is said under the title; open or closed left the Today card");
  cdom.window.close();
  const vdom = new JSDOM(owner), vst = vdom.window.document.querySelector("#tabs #cHead > .amb-status");
  ok(!!vst && !vst.querySelector("#bellBox") && !vdom.window.document.querySelector("#tabs > .amb-appbar"), "viewed as them from Salt Admin, the same head with no bell");
  vdom.window.close();
  /* H6 */
  ok(css.includes(".amb-head { display: grid; grid-auto-rows: minmax(var(--amb-head-row), 1fr); gap: var(--amb-space-2);") && /--amb-head-row: calc\(var\(--amb-tap\) \+ 8px\);/.test(css),
    "the head's two rows are one height, a segment's, and grow together");
  ok(css.includes(".nlist > .ngroup[hidden] { display: none; }"), "a group of a part not shown stands in the page, hidden");
  /* from 960px the status stands in the bar's row, at its end */
  /* the lifted status keeps the app bar circles' room, so its right edge is the bar's space plus that room */
  ok(/@container amb \(min-width: 960px\) \{[^@]*\.amb-shell--work \.amb-head > \.amb-status \{ position: absolute; right: calc\(var\(--amb-space-4\) \+ var\(--amb-bar-room, 0px\)\); bottom: calc\(100% \+ var\(--amb-space-4\) \+ var\(--amb-space-2\) \+ 1px\);/.test(css) &&css.includes(".amb-shell--work .amb-head { position: relative; }"),
    "from 960px the status stands in the bar's row, at its end beside the title, lifted by the bar's own measures; a phone keeps it as row 2");
  ok(css.includes(".amb-hero--title { padding-top: calc(var(--amb-safe-top) + var(--amb-space-4)); padding-bottom: var(--amb-space-4); }"), "the title's hero keeps no room for an app bar's circles");
  /* his A3 for Salt Desk gives the wide table's frame (.amb-wide) a sideways scroll beside the sliding
     segment's; nothing else scrolls sideways, and the second scroll is that frame's own rule */
  const sideways = [...css.matchAll(/([^{}]+)\{[^{}]*overflow-x:\s*(auto|scroll)/g)].map((m) => m[1].trim());
  ok(css.includes(".amb-segment--slide { flex-wrap: nowrap; overflow-x: auto;") && sideways.length === 2 && sideways.some((s) => /(^|[\s,])\.amb-wide$/.test(s)),
    "a sliding segment and the wide table's frame are the two boxes that scroll sideways: " + JSON.stringify(sideways));
  ok(css.includes(".amb-status__label { min-width: 0; overflow: hidden; text-overflow: ellipsis; }") && css.includes(".amb-status__time { flex: none;"), "the state's label is the one thing in the row that gives way, the time never does (the worst case fits 360px, measured)");
  ok(css.includes("@container amb (max-width: 479.98px) { .amb-status .amb-status__word { position: absolute;") && css.includes(".amb-head > .amb-segment { max-width: none; }"),
    "under 480px the words a phone does without are kept for a reader and not drawn, and the parts run the head's width");
  /* H7 */
  const swallow = () => {};
  process.on("unhandledRejection", swallow);
  const p = await richOwnerPage({ pageWork });
  try {
    await p.work.quiet();
    const D = p.d, list = D.getElementById("nlist");
    const sevs = () => [...new Set([...list.querySelectorAll(":scope > .ngroup:not([hidden])")].map((g) => g.getAttribute("data-sev")))].join();
    const counts = () => [...D.querySelectorAll('.aparts[data-place="needs"] [data-part]')].map((b) => b.querySelector(".amb-segment__count").textContent);
    ok(sevs() === "now" && D.querySelector('.aparts[data-place="needs"] [data-part="todo"]').getAttribute("aria-pressed") === "true" && !list.querySelector("h2.nsev"),
      "Needs you opens on To do, its group alone with no head of its own: " + sevs());
    ok(counts().every((c) => /^\d*$/.test(c)) && counts()[0] !== "", "each part says how many of its cards wait: " + JSON.stringify(counts()));
    await p.click(byAct(D, "part.needs.pending"));
    ok(sevs() === "soon" && p.w.location.hash === "#needs/pending" && D.querySelector('.aparts[data-place="needs"] [data-part="pending"]').getAttribute("aria-pressed") === "true",
      "Pending draws its own group alone, at its address: " + JSON.stringify([sevs(), p.w.location.hash]));
    await p.click(byAct(D, "part.needs.todo"));
    /* a to-do is a row ([data-need]) on its group's card, no longer an .ntask card */
    const before = list.querySelectorAll("[data-need]").length;
    await p.click(byAct(D, "need.kind.payments"));
    const after = [...list.querySelectorAll("[data-need]")];
    ok(after.length > 0 && after.length < before && after.every((t) => /payment/i.test(t.textContent)) && D.querySelector("#nKinds [data-chip='payments']").getAttribute("aria-pressed") === "true",
      "the kinds' menu narrows the list within the part: " + before + " to " + after.length);
    /* a kind held by both To do and Pending, chosen on To do, then Pending taken: All again, not the kind carried over */
    await p.click(byAct(D, "need.kind.all"));
    const both = [...list.querySelectorAll(":scope > .ngroup[data-sev='soon'] [data-need][data-kind]")].map((t) => t.getAttribute("data-kind")).find((k) => list.querySelector(":scope > .ngroup[data-sev='now'] [data-need][data-kind='" + k + "']"));
    if (both) { await p.click(byAct(D, "need.kind." + both)); }
    await p.click(byAct(D, "part.needs.pending"));
    ok(!!both && D.querySelector("#nKinds [data-chip='all']").getAttribute("aria-pressed") === "true" && list.querySelectorAll(":scope > .ngroup[data-sev='soon']:not([hidden]) [data-need]").length === list.querySelectorAll(":scope > .ngroup[data-sev='soon'] [data-need]").length,
      "taking another part shows All again, so a kind chosen on To do never narrows Pending: " + both);
    await p.click(byAct(D, "part.needs.todo"));
    const aps = [...D.querySelectorAll("#roster [data-approve]")];
    /* the page draws six places, each with its head (Vendors beside Record, which left the rail but not the page), so each count of the places is six */
    ok(aps.length === 5 && aps.every((a) => !a.hidden && /^Approve, \d+ to approve$/.test(a.getAttribute("aria-label")) && !a.querySelector("[data-approve-n]").hidden && /^\d+$/.test(a.querySelector("[data-approve-n]").textContent)),
      "Approve is said on every place with the rows that wait, never hidden: " + JSON.stringify(aps.map((a) => [a.hidden, a.querySelector("[data-approve-n]").textContent])));
    const words = () => [...D.querySelectorAll("#roster [data-ledger] .aled__word")].map((w) => w.classList.contains("amb-status__word"));
    ok(words().length === 5 && words().every((w) => w === false), "until a check is read Ledger keeps its word on a phone too: " + JSON.stringify(words()));
    const live = D.getElementById("aBarLive");
    ok(live.matches(".amb-status__live") && live.querySelector(".amb-chip__dot") && live.textContent === "Live" && !live.querySelector(".amb-status__word"), "Live is a dot and its word, which every phone draws: " + live.outerHTML.slice(0, 120));
    const hb = D.getElementById("aBarHours"), lab = hb.querySelector(".amb-status__label");
    ok(hb.matches(".amb-status__state") && lab && /^(Open|Closed|Paused)/.test(lab.textContent) && (!lab.querySelector(".amb-status__word") || /^( until |, opens )/.test(lab.querySelector(".amb-status__word").textContent)),
      "the state is a dot and its label, when it next changes a word a phone does without: " + hb.outerHTML.slice(0, 160));
  } finally { p.w.close(); }
  const tie = { ok: true, clean: true, faults: [], waiting: [], orders: 3, v: 1544, at: "2026-11-22T08:00:00Z" };
  const q = await richOwnerPage({ pageWork, extra: (route) => route === "/all/maker/ledger" ? { ok: true, version: 1, orders: 3, open: [], pending: [], recent: [], tieout: tie } : route === "/all/maker/stock" ? { ok: true, books: { salt: { heat: "tight" } } } : undefined });
  try {
    await q.work.quiet();
    const words = [...q.d.querySelectorAll("#roster [data-ledger] .aled__word")].map((w) => w.classList.contains("amb-status__word"));
    ok(words.length === 5 && words.every(Boolean), "once the tick says it, Ledger's word is one a phone does without: " + JSON.stringify(words));
    /* tight is Dusk, never Flare */
    const moodOf = () => q.d.getElementById("roster").getAttribute("data-mood"), tightMood = moodOf();
    /* K1 to K5, the status as one small line over the title.
       K1 every hero's kicker says Live or Offline and, while salt's supply is tight, Supply tight */
    const kicks = [...q.d.querySelectorAll("#roster .amb-place > header.amb-hero > p.amb-hero__kicker")];
    ok(kicks.length === 5 && kicks.every((k) => /^(Live|Offline)$/.test(k.querySelector("[data-kicklive]").textContent) && !k.querySelector("[data-kickheat]").hidden && k.querySelector("[data-kickheat]").textContent === " · Supply tight"),
      "K1 every place's kicker says Live or Offline and, while supply is tight, Supply tight: " + JSON.stringify(kicks.map((k) => k.textContent)));
    /* K2 the shop's state is the kicker's one control, in the status row's own words, named with what a tap does, after a dot shown with it */
    const kacts = kicks.map((k) => k.querySelector("button.amb-hero__act[data-kickhours]")), barTxt = q.d.getElementById("aBarHours").textContent;
    ok(kacts.every((b) => b && !b.hidden && /^(Open|Closed|Paused)/.test(b.textContent) && b.textContent === barTxt && b.getAttribute("aria-label") === barTxt + ". Change the hours" && b.children.length === 0
      && b.previousElementSibling.matches("span[data-kickdot]") && !b.previousElementSibling.hidden),
      "K2 the kicker's one control says the shop's state as the status row does, named with what a tap does: " + JSON.stringify(kacts.map((b) => b && [b.hidden, b.textContent, b.getAttribute("aria-label")])));
    /* K3 under 960px the status row is not drawn (the kicker says it), and the head keeps a gap under it */
    /* the review's H1: Orders keeps the row's end, Ledger and Approve, which have no other control of their own on a phone */
    ok(css.includes("@container amb (width < 960px) { .adm .amb-place > .amb-head > .amb-status { display: none; } .adm .amb-place > .amb-head { margin-bottom: var(--amb-space-4); } }")
      && q.d.querySelectorAll("#oOrders > .amb-head > .amb-status > .amb-status__end > button[data-ledger], #oOrders > .amb-head > .amb-status > .amb-status__end > button[data-approve]").length === 2
      && css.includes(".amb-shell--work .amb-hero--compact > .amb-hero__kicker { display: none; }") && css.includes(".amb-hero__act {"),
      "K3 under 960px the status row is not drawn, Orders' Ledger and Approve standing beside its figure instead (H1b), and from 960px Ambient draws no kicker in the bar's row");
    /* H1b (26 Dec 2026): on a phone the two are moved, not drawn twice, so Approve and Ledger check are never out of reach there */
    const ph = await richOwnerPage({ pageWork, before: (w) => { w.matchMedia = (m) => ({ matches: /max-width:\s*959[.]98px/.test(m), media: m, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }); } });
    try {
      await ph.work.quiet();
      const say = ph.d.querySelector("#oOrders > .alede > .amb-lede__acts");
      ok(!!say && !!say.querySelector("[data-ledger]") && !!say.querySelector("[data-approve]") && ph.d.querySelectorAll("#oOrders [data-approve]").length === 1 && ph.d.querySelectorAll("#oOrders [data-ledger]").length === 1,
        "H1b under 960px Orders' Ledger and Approve stand beside its figure, each drawn once");
    } finally { ph.w.close(); }
    /* K4 Ledger check is the glance's fourth row: what the last tie-out said, a link to the part Check now stands in */
    const lrow = q.d.querySelector('#nGlance > li > a[data-glance="ledger"]');
    ok(!!lrow && lrow.getAttribute("href") === "#orders/ledger" && lrow.getAttribute("data-act") === "need.glance.ledger" && lrow.querySelector(".amb-row__title").textContent === "Ledger check"
      && lrow.querySelector(".amb-row__amount").textContent === "Matches" && lrow.parentElement === q.d.getElementById("nGlance").lastElementChild && !!lrow.querySelector("svg.amb-row__more"),
      "K4 the glance's last row is Ledger check, Matches while every order matches the book, a link to Orders > Ledger check: " + (lrow && lrow.outerHTML.slice(0, 200)));
    /* K4b (the review's M1): a tie-out read later says so on the row at once: Check now finds two differences */
    tie.clean = false; tie.faults = [{ order: "a" }, { order: "b" }];
    await q.click(byAct(q.d, "bar.ledger")); await q.work.quiet();
    byAct(q.d, "ledger.tieout").click();
    let lamt = ""; for (let i = 0; i < 40 && lamt !== "2 differences"; i++) { await new Promise((r) => setTimeout(r, 5)); lamt = q.d.querySelector('#nGlance [data-glance="ledger"] .amb-row__amount').textContent; }   /* read within 200 ms, well before the 5 s tick */
    ok(lamt === "2 differences", "K4b once Check now finds two differences the glance's row says 2 differences at once: " + lamt);
    /* K5 a tap on the kicker's control goes to Settings > Hours, as the bar's does */
    await q.click(kacts[0]);
    ok(/^#shop/.test(q.w.location.hash) && !q.d.getElementById("oShop").hidden && q.d.getElementById("oOrders").hidden, "K5 a tap on the kicker's state opens Settings > Hours: " + q.w.location.hash);
    await q.click(byAct(q.d, "nav.shop"));
    ok(tightMood === "dusk" && moodOf() === "slate", "while salt's supply is tight Salt Admin is Dusk, never the red Flare, and Settings stays Slate: " + JSON.stringify([tightMood, moodOf()]));
    ok(!q.d.querySelector("#oShop [data-heat]").hidden && [...q.d.querySelectorAll("#roster [data-heat]")].every((c) => !c.hidden), "while salt's supply is tight every place says so, Settings too");
  } finally { q.w.close(); }
  /* H9 */
  const h9 = await richOwnerPage({ pageWork });
  try {
    await h9.work.quiet();
    const D = h9.d, lead = () => D.getElementById("makerReviewStatus"), cur = () => [...D.querySelectorAll("#roster [data-approve]")].map((b) => b.getAttribute("aria-current"));
    const go = async (hash) => { h9.w.location.hash = hash; h9.w.dispatchEvent(new h9.w.HashChangeEvent("hashchange")); await h9.work.quiet(); };
    await h9.click(byAct(D, "bar.approve"));
    const ap = [lead().hidden, lead().textContent, cur()];
    await go("#orders/payments");
    const pay = [lead().hidden, lead().textContent, cur()];
    await h9.click(byAct(D, "bar.ledger"));
    const led = [lead().hidden, lead().textContent, cur()];
    await go("#orders/todo");
    const todo = [lead().hidden, lead().textContent, cur()];
    ok(!ap[0] && ap[1] === "Rows to approve" && ap[2].length === 5 && ap[2].every((c) => c === "true"),
      "on Approve the headline is shown and names the part, as Payments and Ledger check are (review round 1: never a count), and every Approve is the current view: " + JSON.stringify(ap));
    ok(!pay[0] && pay[1] === "Payments they say they sent" && !led[0] && led[1] === "Ledger check" && [pay[2], led[2], todo[2]].every((a) => a.every((c) => c === null)),
      "on Payments and Ledger check the headline names the part, and Approve is current nowhere but on its own part: " + JSON.stringify([pay, led, todo[2]]));
  } finally { h9.w.close(); }
  /* H9b (review round 1): a read of the purchases that failed is said after the part's own name, not in its place */
  const h9b = await richOwnerPage({ pageWork, failRoutes: ["/all/maker/vendors"] });
  try {
    await h9b.work.quiet();
    await h9b.click(byAct(h9b.d, "bar.ledger"));
    const t9 = h9b.d.getElementById("makerReviewStatus");
    ok(!t9.hidden && t9.textContent === "Ledger check. Purchases could not be read.", "on Ledger check a failed purchases read stands after the part's name: " + JSON.stringify([t9.hidden, t9.textContent]));
  } finally { h9b.w.close(); }
  /* H10 */
  const gone = { on: false, more: false };
  const h10 = await richOwnerPage({ pageWork, review: (j) => {
    j.orders = j.orders.filter((o) => o.id === "ord-p1" || (gone.more && o.id === "ord-r1"));
    if (gone.on) j.orders.find((o) => o.id === "ord-p1").status = "acknowledged";
    return j;
  } });
  try {
    await h10.work.quiet();
    const D = h10.d, lead = () => D.getElementById("makerReviewStatus");
    await h10.click(byAct(D, "nav.orders"));
    const row = byAct(D, "order.open", "ord-p1"); if (row) { row.click(); await h10.work.quiet(); }
    const acc = D.querySelector("#makerReview [data-accept]");
    gone.on = true;
    if (acc) { acc.click(); await h10.work.quiet(); }
    const said = [!!row, !!acc, lead().hidden, lead().textContent, !!D.querySelector('#makerOrderList [data-row="ord-p1"]')];
    /* a later read that moves the list (another order, in another part) repaints To do: the answer stays */
    gone.more = true;
    for (const t of h10.intervals.filter((i) => !i.off)) t.f();
    await h10.work.quiet();
    const kept = [lead().hidden, lead().textContent, !!byAct(D, "order.open", "ord-r1")];
    await h10.click(byAct(D, "part.orders.open"));
    await h10.click(byAct(D, "part.orders.todo"));
    const after = [lead().hidden, lead().textContent];
    ok(said[0] && said[1] && !said[2] && said[3] === "Agreed and sent to the Desk.",
      "an answer for the only order of a stage, its card gone, is shown on the headline: " + JSON.stringify(said));
    ok(!kept[0] && kept[1] === "Agreed and sent to the Desk." && kept[2] && after[0] && after[1] !== "Agreed and sent to the Desk.",
      "a repaint of the part leaves the answer in sight, and taking another part lets it go: " + JSON.stringify([kept, after]));
  } finally { h10.w.close(); }
  /* H10b (review round 1): a kept answer names no order, so opening an order lets it go, and so does a fresh read of Orders; and a failed purchases read takes its place */
  const ANS = "Agreed and sent to the Desk.", mv = new Set();
  const h10b = await richOwnerPage({ pageWork, review: (j) => {
    j.orders = j.orders.filter((o) => o.id === "ord-p1" || o.id === "ord-p3");
    for (const o of j.orders) if (mv.has(o.id)) o.status = "acknowledged";
    return j;
  } });
  try {
    await h10b.work.quiet();
    const D = h10b.d, lead = () => D.getElementById("makerReviewStatus"), line = () => [lead().hidden, lead().textContent];
    const agree = async (id) => { const r = byAct(D, "order.open", id); if (r) { r.click(); await h10b.work.quiet(); } const a = D.querySelector("#makerReview [data-accept]"); mv.add(id); if (a) { a.click(); await h10b.work.quiet(); } return !!(r && a); };
    await h10b.click(byAct(D, "nav.orders"));
    const a3 = await agree("ord-p3"), kept3 = line();
    const r1 = byAct(D, "order.open", "ord-p1"); if (r1) { r1.click(); await h10b.work.quiet(); }
    const opened = line();
    const a1 = await agree("ord-p1"), kept1 = line();
    await h10b.click(byAct(D, "nav.orders")); await h10b.click(byAct(D, "nav.orders"));
    const fresh = line();
    ok(a3 && a1 && kept3[1] === ANS && !kept3[0] && !opened[0] && opened[1] !== ANS && opened[1] !== "" && kept1[1] === ANS,
      "an order opened lets a kept answer go, the stage's own line back over it: " + JSON.stringify([a3, a1, kept3, opened, kept1]));
    ok(fresh[0] && fresh[1] === "", "a fresh read of Orders lets a kept answer go, the emptied stage's line hidden and blank, never kept on Reading.: " + JSON.stringify(fresh));
  } finally { h10b.w.close(); }
  const h10c = await richOwnerPage({ pageWork, review: (j) => { j.orders = j.orders.filter((o) => o.id === "ord-p1"); if (mv.has("c1")) j.orders[0].status = "acknowledged"; return j; } });
  try {
    await h10c.work.quiet();
    const D = h10c.d, lead = D.getElementById("makerReviewStatus");
    await h10c.click(byAct(D, "nav.orders"));
    const r = byAct(D, "order.open", "ord-p1"); if (r) { r.click(); await h10c.work.quiet(); }
    const a = D.querySelector("#makerReview [data-accept]"); mv.add("c1"); if (a) { a.click(); await h10c.work.quiet(); }
    const before = lead.textContent;
    h10c.fail.add("/all/maker/vendors");
    for (const t of h10c.intervals.filter((i) => !i.off)) t.f();
    await h10c.work.quiet();
    ok(before === ANS && !lead.hidden && lead.textContent === "Purchases could not be read.", "a failed purchases read takes the place of a kept answer: " + JSON.stringify([before, lead.hidden, lead.textContent]));
  } finally { h10c.w.close(); }
  /* H11 */
  const h11 = await richOwnerPage({ pageWork });
  try {
    await h11.work.quiet();
    const D = h11.d, foot = () => D.getElementById("mFoot"), seen = (e) => !!e && !e.closest("[hidden]");
    await h11.click(byAct(D, "nav.customers"));
    const parts = [["accounts", seen(foot()), foot().textContent]];
    for (const k of ["messages", "associates"])   { await h11.click(byAct(D, "part.customers." + k)); parts.push([k, seen(foot())]); }
    ok(parts[0][1] && / is owed to you/.test(parts[0][2]) && parts.slice(1).every((x) => !x[1]), "Customers' lede stands over Accounts alone: " + JSON.stringify(parts));
  } finally { h11.w.close(); }
  const pr = await richOwnerPage({ pageWork, landing: (a, b, o) => landingPage(a, b, o, null, true) });
  try {
    await pr.work.quiet();
    const D = pr.d, reading = () => [...D.querySelectorAll("#roster .amb-lead, #roster .amb-lede__line")].filter((e) => !e.closest("[hidden]") && e.textContent.trim() === "Reading.").map((e) => e.closest("[id]").id);
    const navs = [...new Set([...D.querySelectorAll('#roster [data-act^="nav."]')].map((b) => b.getAttribute("data-act")))];
    const left = [];
    for (const a of navs) { const b = byAct(D, a); if (!b || b.disabled) continue; await pr.click(b); await pr.work.quiet(); const r = reading(); if (r.length) left.push([a, r]); }
    ok(navs.includes("nav.messages") && !left.length, "on the practice surface no headline in sight still says Reading. once the reads settle: " + JSON.stringify([navs, left]));
  } finally { pr.w.close(); }
  const z = await richOwnerPage({ pageWork, bare: true, review: () => ({ ok: true, orders: [], drafts: [], queue: [] }) });
  try {
    await z.work.quiet();
    const ns = [...z.d.querySelectorAll("#roster [data-approve-n]")];
    ok(ns.length === 5 && ns.every((n) => n.textContent === "0" && n.hasAttribute("data-zero") && !n.closest("[data-approve]").hidden), "with nothing waiting Approve says 0, greyed, on every place: " + JSON.stringify(ns.map((n) => n.textContent)));
  } finally { z.w.close(); }
  process.off("unhandledRejection", swallow);
}
