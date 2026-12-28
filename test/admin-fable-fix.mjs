/* test/admin-fable-fix.mjs: FABLE'S REVIEW OF SALT ADMIN, the move to Ambient. Display and markup only: no route, request body, act, price or booking changes.
 * What is proved here, each check red under its own mutation (test/admin-fable-fix.mutations.json):
 *   A1  item 2: the dock's Confirm bar carries Ambient's save-bar class only while it shows (Ambient keeps a save bar's room clear even while it is hidden, which
 *       stopped every pane about 98px short of the screen's foot), and the page's old status line holds no room while it is empty (it stopped them 34px short)
 *   A2  item 1: Record is a chain of places (the place, its body and its forms), so its hero rests as Needs you's does and its forms' two panes take the screen
 *   A3  item 3: Needs you's glance heads the queue's pane under its own section head, two tiles across and Receivables across both; Customers' summary notice, find
 *       field and sent count head the accounts' first pane, and only its filters stand before the split; a draw of the list keeps that head
 *   A4  item 5: a row's move is a small quiet pill and the hero's Approve a quiet pill, so the record's foot is the one filled pill on screen
 *   A5  item 10: an empty pane is Shop's form on Needs you, Customers and Record, a head over a one-row card; nothing opens by itself
 *   A6  items 11, 15, 16 and 20: the hours chip a 44px hit area; from 960px what stands before the split takes the panes' edge and the second pane's group and foot its width;
 *       a part of his decision stands a section gap under the Steps
 * Drawn by the maker harness (test/maker-act.mjs). */
import { richOwnerPage, byAct, enter, wakeForms } from "./maker-act.mjs";
import { readFileSync } from "node:fs";
import { landingPage, SITE_STYLE } from "../stmt/page.js";

const t = (e) => (e ? e.textContent.replace(/\s+/g, " ").trim() : "");

export async function run({ ok, pageWork }) {
  const page = landingPage("", "fable-nonce", { master: "", accounts: [] });
  const css = SITE_STYLE.replace(/\s+/g, " ");
  const open = async () => { const p = await richOwnerPage({ pageWork }); await p.work.quiet(); return p; };
  const p = await open();
  try {
    const d = p.d;
    /* A1 */
    ok(/<div id="apBar" class="apbar" hidden><\/div><nav class="amb-tabbar"/.test(page) && !/id="apBar" class="amb-savebar/.test(page) && /#rmsg:empty \{ margin: 0; min-height: 0; \}/.test(css),
      "the Confirm bar's markup does not carry the save-bar class at rest, and the page's empty status line holds no room");
    const bar = d.getElementById("apBar");
    ok(bar.hidden && !bar.classList.contains("amb-savebar"), "at rest the bar is hidden and is no save bar: Ambient would keep its room clear under every pane");
    enter(d, "orders", "approve"); await p.work.quiet();
    const tick = byAct(d, "draft.approve"); if (tick) { tick.click(); await p.work.quiet(); }
    ok(!tick || (!bar.hidden && bar.classList.contains("amb-savebar")), "once a card is chosen the bar shows and is the save bar: " + bar.className);
    if (tick) { tick.click(); await p.work.quiet(); }
    ok(bar.hidden && !bar.classList.contains("amb-savebar"), "and when the choice is cleared the bar is hidden and no save bar again: " + bar.className);

    /* A2 */
    /* Record is retired, so no place of the chain holds forms: the forms stand in one sheet, a dialog on the body outside every place */
    ok(!/id="oRecord"/.test(page) && !/id="makerInputs"/.test(page) && !!d.getElementById("mfSheet") && d.getElementById("mfSheet").tagName === "DIALOG" && d.getElementById("mfSheet").parentElement === d.body && !!d.querySelector("#mfSheet > .amb-sheet__body#makerInputs"),
      "the page draws no Record place, and the forms' sheet is a dialog on the body holding the forms, so no chain of places carries them");

    /* A3 */
    const needsSplit = d.querySelector("#mHome .nsplit"), first = needsSplit && needsSplit.children[0];
    /* the kinds' pull-down stands between the glance and the list it narrows */
    /* what needs him comes first, so the queue's pane is the kinds, the list, then the glance */
    ok(!!first && first.children[0].matches(".nkinds") && first.children[1].id === "nlist" && first.children[2].id === "nGlanceBox" && !!d.querySelector("#nGlanceBox > h2.amb-section.amb-section--quiet")
      && !!d.querySelector("#nGlanceBox > ul#nGlance.amb-list.amb-list--card") && !d.querySelector("#mHome > .amb-stack #nGlance"),
    "Needs you's glance is the first group of the queue's pane, under its own section head, and no longer stands before the split");
    /* the glance is three rows on one card, so the two rules that laid its tiles out (two across, Receivables across both) are gone and the card takes the pane's edge */
    ok(/\.nglancebox > \.amb-list \{ margin-inline: 0; \}/.test(css) && !/\.nglancebox > \.amb-tiles/.test(css) && d.querySelector("#nGlance").classList.contains("amb-list--card"),
      "the glance is rows on one card at the pane's edge, no tile rule left");
    /* from 960px the headline keeps the panes' edge with no margin of its own, and a row with no thumb on a card draws its hairline from its words' edge */
    ok(css.includes(".amb-shell--work :is(.amb-screen, .amb-place) > .amb-lede { margin-inline: 0; }") && css.includes(".amb-list--card .amb-row:not(:has(> .amb-thumb))::after { left: 0; }")
      && [...d.querySelectorAll("#nGlance .amb-row")].length === 4 && !d.querySelector("#nGlance .amb-thumb"),   /* four rows, Ledger check the last */
      "the headline keeps the panes' edge and a glance row's hairline starts at its words (Ambient 0.7.67)");
    /* the to-do rows' own rules in the site's layer: the card at the stack's edge, a row that wraps so its note is a line of its own
       under the words while its main part takes what the pill leaves (so the pill never drops under the words), a figure never broken after its amount, the note taking no room while it says nothing, and the code in the mono face */
    ok(css.includes(".nlist .nrows { margin-inline: 0; }") && css.includes(".nrows > .amb-row { flex-wrap: wrap; }") && css.includes(".nrows .amb-row__main { flex: 1 1 0; }") && /\.nrows \.nfig \{[^}]*white-space: nowrap; \}/.test(css) && css.includes(".nrows .nbody { flex: 1 0 100%; }")
      && css.includes(".nrows .nbody:not(:has(> :not(:empty))) { display: none; }") && css.includes(".nrows .need-who--code { font-family: var(--amb-font-mono); }")
      && css.includes(".nrows .nage--late { color: var(--amb-neg); }") && css.includes(".nrows .amb-row__sub { display: block; }"),   /* the review's L1 and L2: the second line is never cut at two lines (the figure ends it), and a late age keeps its tone */
      "a group's rows stand at the stack's edge, a row's note is a line of its own under its words and takes no room empty, and its code is the mono face");
    enter(d, "customers", "accounts"); await p.work.quiet();
    const rl = d.getElementById("rlist"), find = d.getElementById("rq"), afind = d.querySelector("#oAccts .afind");
    /* the filters are a pull-down beside the find field, in the pane's head; nothing stands before the split */
    ok(!d.getElementById("alead") && !!d.querySelector("#oCustomers > .amb-lede #mFoot") && !!rl.querySelector(":scope > .afhead > .afind > .amb-search > #rq") && !!rl.querySelector(":scope > .afhead > #scount")
      && !!afind && afind.closest("#rlist") === rl && !!afind.querySelector("#afil") && !afind.querySelector("#scount") && !d.querySelector("#oAccts > .amb-stack"),
    "Customers' summary is the place's lede, and the find field with the filters' pull-down beside it heads the first pane; nothing stands before the split");
    find.value = "cx1"; find.dispatchEvent(new d.defaultView.Event("input", { bubbles: true })); await p.work.quiet();
    ok(d.getElementById("rq") === find && !!rl.querySelector(":scope > .afhead") && rl.querySelectorAll("#rlist [data-u]").length >= 1,
      "a draw of the list keeps the pane's head and the find field, and draws the groups afresh");
    find.value = ""; find.dispatchEvent(new d.defaultView.Event("input", { bubbles: true })); await p.work.quiet();

    /* A4 */
    const moves = [...d.querySelectorAll("#rlist .amb-row__trail .amb-pill")];
    ok(moves.length >= 2 && moves.every((b) => b.classList.contains("amb-pill--sm") && b.classList.contains("amb-pill--quiet")),
      "an account row's move is a small quiet pill: " + moves.map((b) => b.className).join(" | "));
    enter(d, "orders", "todo"); await p.work.quiet();
    const omoves = [...d.querySelectorAll("#makerOrderList .amb-row__trail .amb-pill")];
    ok(omoves.length >= 1 && omoves.every((b) => b.classList.contains("amb-pill--sm") && b.classList.contains("amb-pill--quiet")),
      "an order row's move is a small quiet pill: " + omoves.map((b) => b.className).join(" | "));
    ok(/<button type="button" class="amb-pill amb-pill--quiet" id="aApprove"/.test(page), "the hero's Approve is a quiet pill");

    /* A5 */
    /* Record is retired; the forms are drawn on the first home that opens one, so New customer's row wakes them and each form is read where it stands */ await wakeForms(d, p.work);
    const cardOf = (e) => e && e.querySelector(":scope > h3.amb-settings__head + ul.amb-settings__list > li > .amb-setting > .amb-setting__name");
    ok(/<div class="amb-settings rnone panenone"><h3 class="amb-settings__head">No card open<\/h3>/.test(page)
      && /<div class="amb-settings" id="anone"><h3 class="amb-settings__head">No account open<\/h3>/.test(page),
    "Needs you's and Customers' empty panes are a head over a one-row card, as Shop's is (06 Dec 2026, Vendors part 8: Record's went with its panes)");
    ok(!d.querySelector("#nopen:not([hidden])") && d.getElementById("aopen").hidden && !d.getElementById("makerFormGrid"), "and nothing opens by itself in either");

    /* A6 */
    /* the shop's state is Ambient's amb-status__state, a quiet button a tap wide and tall; the layer writes no rule for it */
    ok(/\.amb-status__state \{[^}]*min-width: var\(--amb-tap\);[^}]*min-height: var\(--amb-tap\);/.test(css) && !/\[data-barhours\] \{/.test(css), "the shop's state is a 44px hit area, by Ambient's own rule");
    /* the rule is Ambient's, for any stack before shown panes in a working shell, and the site's layer writes none */
    /* the rule now lists the head and the headline too, and what stands before the split is the head, the failed read and the unsent banner */
    ok(css.includes(".amb-shell--work :is(.amb-screen, .amb-place) > :is(.amb-stack, .amb-list, .amb-tiles, .amb-form, .amb-head, .amb-lead, .amb-lede):not(.amb-split) { padding-inline: calc(var(--amb-pane-room) - min(var(--amb-pane-room), var(--amb-inset-l))) calc(var(--amb-pane-room) - min(var(--amb-pane-room), var(--amb-inset-r))); }")
      && !!d.querySelector("#mHome > .amb-head") && ["#unsentBar", "#nFail"].every((id) => { const n = d.querySelector(id), st = n && (n.matches(".amb-stack") ? n : n.parentElement); return !!st && st.matches(".amb-stack") && st.parentElement.matches(".amb-screen, .amb-place"); }),
      "from 960px what stands before the split takes the panes' own edge");
    ok(/\.amb-split--panes > \.amb-stack:last-child \.amb-settings, \.amb-split--panes > \.amb-stack:last-child \.amb-foot > \.amb-pill \{ max-width: none; \}/.test(css),
      "the second pane's group and the foot take the pane's width");
    ok(/\.odecide__part \{ min-width: 0; margin-top: var\(--amb-space-3\); \}/.test(css), "a part of his decision stands a section gap under the Steps");

    /* A7 (Fable's second round, A): a queue row's code never breaks at its dash, and its sub line is one line ending in an ellipsis */
    ok(/\.ordcard \.ocode \{ font-family: var\(--amb-font-mono\); white-space: nowrap; \}/.test(css) && !/\.ordcard \.amb-row__sub \{[^}]*(nowrap|ellipsis)/.test(css) && !/\.ordsub__what/.test(css) && /\.ordcard > \.amb-row__trail \{ flex: 0 0 auto; \}/.test(css),
      "a queue row's customer code stays whole (its trail wraps rather than cutting it) and its sub line is never cut to one line (26 Dec 2026, his A2: what was asked for was lost to an ellipsis)");
    ok(/\.ordcard \.amb-row__sub \{ -webkit-line-clamp: none; \}/.test(css), "nor cut after its second line: a late purchase's took three at 360 and 390px, and its end was lost");
    /* A9 (E): a queue row's trail is one column at its own width, so the sub line takes the room up to it (a wrapped row trail kept its wide basis and left about 50px empty at 1440) */
    ok(/\.amb-split:not\(\.amb-split--alone\) \.ordcard > \.amb-row__trail \{ flex-direction: column; align-items: flex-end; row-gap: var\(--amb-space-1\); \}/.test(css) && /@container amb \(max-width: 719\.98px\) \{ \.ordcard > \.amb-row__trail \{ flex-direction: column;/.test(css) && !/\.ordcard > \.amb-row__trail \{[^}]*flex-wrap/.test(css),
      "a queue row's trail is a column at its own width beside an open order and on a phone, never a wrapping row, so the sub line runs to it");
    /* A10 (F): Orders' empty record pane is Shop's form, a head over a one-row card, and keeps its id and its show and hide */
    enter(d, "orders", "todo"); await p.work.quiet();
    const none = d.getElementById("ordnone"), ownSrc = readFileSync(new URL("../stmt/owner.js", import.meta.url), "utf8");
    ok(!!none && none.classList.contains("amb-settings") && t(cardOf(none)) === "Choose an order." && t(none.querySelector(":scope > h3.amb-settings__head")) === "No order open" && !none.matches("p, .amb-empty")
      && /var none=document\.getElementById\('ordnone'\); if\(none\) none\.hidden=!!e;/.test(ownSrc),
    "Orders' empty record pane is a head over a one-row card (No order open), its id and its hiding kept");
    /* A8 (D): an unsent card's Resend is the small pill it is drawn as, its acts row not stretching it */
    ok(/\.unsent-card \.amb-task__acts > \.amb-pill \{ flex: none; max-width: none; \}/.test(css) && /aPill\(label,act,undefined,true\)/.test(readFileSync(new URL("../stmt/owner.js", import.meta.url), "utf8")),
      "Resend is a small filled pill (amb-pill--sm) at its own width, not a block");
  } finally { p.w.close(); }
}
