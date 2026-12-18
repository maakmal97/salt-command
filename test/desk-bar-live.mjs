import { openMaster } from "../tools/payload.mjs";
import { adminRedirect } from "../src/worker.js";

/* 21 Oct 2026, his word: the Desk's bar is complete and persists on every view: every book's Now, what waits on you, this
   device's alerts, and Approve, which opens Salt Admin's Approve through the Worker's /admin so the site's address is never in
   the public desk. Where you are (the destination, the page under it) left the bar on his word of 23 Oct 2026. */
/* 17 Dec 2026, THE MOVE TO AMBIENT, THE DESK (K2; his A1 to A12, "Accept all", A2 the bar): the live figures are Ambient's quiet pills at the end
   of the place head's status (amb-status__end), each with its count, greyed at nought and never hidden; this device's alerts are a bell that
   opens their Ambient sheet (#deskAlerts), and Approve still opens Salt Admin's Approve through the Worker's /admin. */
export async function run({ ok }) {
  const { w } = await openMaster();
  try {
    const D = w.document;
    /* 19 Dec 2026, the Desk's redesign: the indicators stand in the status's end itself (Ambient's full end, G11), no box of their own between,
       the key's box last; each carries its glyph before its word, so a count on a phone, where the word is not drawn, is told from the next. */
    const head = D.getElementById("deskHead"), end = D.getElementById("deskEnd"), live = end;
    const own = end ? [...end.querySelectorAll("[data-dl], .dlact")] : [];
    ok(!!end && end.classList.contains("amb-status__end") && !D.getElementById("deskLive") && head.contains(end) && !end.closest(".sec")
      && own.length > 0 && own.every((x) => x.parentNode === end) && end.lastElementChild === D.getElementById("revealCtrl"),
      "the head's status end holds what is live as its own children, the key's box last, outside every view, so it persists over all of them: "
      + JSON.stringify([own.length, own.map((x) => x.parentNode && x.parentNode.id), end && end.lastElementChild && end.lastElementChild.id]));
    /* 23 Oct 2026, his word: the Desk's bar no longer says where you are, as Salt Admin's has not since 22 Oct */
    const noWhere = () => !D.getElementById("deskWhere") && !D.getElementById("dwView") && !D.getElementById("dwPage") && !head.querySelector(".salt-deskbar__where");
    ok(noWhere(), "and no where-you-are");
    w.eval("switchTab('financials')");
    ok(noWhere(), "nor does a move to another view draw one");

    const cnt = (el) => el && el.querySelector(".amb-segment__count");
    const now = live.querySelector('[data-dl="now"]'), want = w.eval("railCounts().today") || 0;
    ok(!!now && now.classList.contains("amb-pill") && now.classList.contains("amb-pill--quiet") && cnt(now).textContent === String(want) && cnt(now).hasAttribute("data-zero") === !want,
      "the Now pill carries every book's Now, the dock's figure, greyed only at nought: " + JSON.stringify([now && now.textContent, want]));
    ok(!live.querySelector('[data-dl="wait"]') && !live.querySelector(".dlact") && !live.querySelector('[data-dl="alerts"]'), "off the cloud the status draws no Waiting, no Approve and no bell");
    const glyph = (el) => { const g = el && el.firstElementChild, u = g && g.querySelector("use"), wd = g && g.nextElementSibling; return [g && g.getAttribute("class"), u && u.getAttribute("href"), wd && wd.getAttribute("class"), wd && wd.textContent]; };
    ok(JSON.stringify(glyph(now)) === JSON.stringify(["amb-icon amb-icon--sm", "#amb-clock", "amb-status__word", "Now"]) && now.getAttribute("aria-label") === "Now, " + want,
      "the Now pill opens with its glyph, then its word, and says both to a reader: " + JSON.stringify([glyph(now), now.getAttribute("aria-label")]));

    w.eval("window.SALT_CLOUD=true; AP_DRAFTS=[{id:'d1'},{id:'d2'},{id:'d3'}]; deskLiveDraw()");
    const act = live.querySelector(".dlact");
    ok(!!act && act.getAttribute("href") === "admin" && act.classList.contains("amb-pill") && cnt(act).textContent === "3" && !cnt(act).hasAttribute("data-zero"),
      "on the cloud Approve opens /admin with the rows to approve on its count: " + JSON.stringify(act && [act.getAttribute("href"), act.textContent]));
    ok(!/workers\.dev|k7m3p2/.test(head.outerHTML), "and the head carries no site address");
    const wt = live.querySelector('[data-dl="wait"]');
    ok(!!wt && glyph(wt)[1] === "#amb-inbox" && glyph(act)[1] === "#amb-check" && [wt, act, live.querySelector('[data-dl="alerts"]')].every((x) => x && x.parentNode === end) && end.lastElementChild === D.getElementById("revealCtrl"),
      "Waiting is drawn on the cloud, each indicator with a glyph of its own, all in the end itself before the key: " + JSON.stringify([wt && glyph(wt)[1], glyph(act)[1]]));
    w.eval("AP_DRAFTS=[]; deskLiveDraw()");
    ok(cnt(live.querySelector(".dlact")).hasAttribute("data-zero") && cnt(live.querySelector(".dlact")).textContent === "0", "with nothing to approve Approve greys its nought, still drawn");
    D.getElementById("ordAlert").dataset.state = "on"; w.eval("deskLiveDraw()");
    const al = live.querySelector('[data-dl="alerts"]'), sheet = D.getElementById("deskAlerts");
    ok(!!al && al.getAttribute("aria-label") === "Alerts on, this device" && al.classList.contains("is-on") && al.getAttribute("data-amb-open") === "deskAlerts"
      && !!sheet && sheet.nodeName === "DIALOG" && sheet.classList.contains("amb-sheet") && sheet.contains(D.getElementById("ordAlert")),
      "this device's alerts read on the bell, which opens the Ambient sheet that holds them: " + (al && al.getAttribute("aria-label")));
    al.click();
    ok(sheet.hasAttribute("open") && w.eval("curAddr") === "financials", "a tap on the bell opens the alerts' sheet and leaves the place as it was: " + JSON.stringify([sheet.hasAttribute("open"), w.eval("curAddr")]));

    w.eval("switchTab('ledger')"); live.querySelector('[data-dl="now"]').click();
    ok(w.eval("curTab") === "today", "a tap on Now goes to To do: " + w.eval("curTab"));
    w.eval("window.SALT_CLOUD=false");
  } finally { try { w.close(); } catch (e) { } }

  const r = adminRedirect({ ADMIN_URL: "https://site.test/all" });
  ok(r.status === 302 && r.headers.get("location") === "https://site.test/all#orders/approve", "/admin sends the bar's Approve to Salt Admin's Approve: " + r.headers.get("location"));
  ok(adminRedirect({}).status === 404 && adminRedirect({ ADMIN_URL: "http://site.test/all" }).status === 404, "and, unset or not https, answers 404 rather than guess");
}
