/* test/desk-frame.mjs: THE DESK'S SHELL ON AMBIENT (17 Dec 2026, the move to Ambient, the Desk, K2 of the plan of 22 Nov 2026; his A1, A2, A7
 * and A10). It replaces the checks of the salt-ds frame of 5 Nov 2026 ("like Mail or Messages on a Mac"), which held the rail, the bar and #deskcol
 * as salt-frame--side: the same job is now Salt Admin's working shell. The six places are Ambient's dock, which stands up as the rail from 960px and
 * stays at a phone's foot below it; #deskcol is the screen, the one box that scrolls, its bar the place's title and its status; the mood is the
 * market's heat. jsdom lays nothing out, so the shell is proved as markup and as what the script writes; the measured page is the version's.
 *   D1  the shell is Ambient's working shell, its screen holding the bar, the status and every page, its dock the six places
 *   D2  nothing of the old frame is left: no menu button, veil, floating rail, Back to top, Close, crystal, aurora, theme switch or #deskApp
 *   D3  a place opens at the screen's top, under its own title, its dock tab current; its pages are Ambient's underlined tabs, the shown one pressed
 *   D4  the status: the role a dot and a word, the date, Updated and the version, the indicators and the bell at its end
 *   D5  the mood: Slate while the Desk cannot read live, Flare while salt's supply is tight (and Supply tight said), Lagoon otherwise
 *   D6  every old address lands where it did
 * Every assertion is red under its own mutation (test/desk-frame.mutations.json). */
import { openMaster } from "../tools/payload.mjs";

const J = JSON.stringify;
/* a scroll box of its own: a scrollTop held to its range */
function scrollBox(node, room) {
  let top = 0;
  Object.defineProperty(node, "scrollTop", { configurable: true, get: () => top, set: (v) => { top = Math.max(0, Math.min(+v || 0, room)); } });
}

export async function run({ ok }) {
  const { w } = await openMaster();
  try {
    const d = w.document;
    /* D1 */
    const shell = d.getElementById("deskShell"), screen = d.getElementById("deskcol"), dock = shell && shell.querySelector(":scope > .amb-dock");
    ok(!!shell && ["amb-shell", "amb-shell--rail", "amb-shell--page", "amb-shell--work"].every((c) => shell.classList.contains(c)) && d.body.classList.contains("amb"),
      "D1.1 the Desk is Ambient's working shell, as Salt Admin is, and the body is Ambient's: " + (shell && shell.className));
    ok(!!screen && screen.parentElement === shell && screen.tagName === "MAIN" && screen.classList.contains("amb-screen") && screen.classList.contains("amb-screen--docked"),
      "D1.2 #deskcol is the shell's screen, docked: the one box that scrolls");
    const hero = d.getElementById("deskbar"), head = d.getElementById("deskHead"), secs = [...d.querySelectorAll(".sec")];
    ok(!!hero && screen.firstElementChild === hero && hero.classList.contains("amb-hero--compact") && hero.classList.contains("amb-hero--title") && hero.querySelector("h1#deskTitle.amb-hero__title")
      && !!head && hero.nextElementSibling === head && head.classList.contains("amb-head"),
      "D1.3 the screen opens with the place's title, then its head");
    ok(secs.length === 6 && secs.every((s) => s.parentElement === screen), "D1.4 every page stands in the screen: " + J(secs.map((s) => s.parentElement && s.parentElement.id)));
    const tabs = d.getElementById("tabs"), places = tabs ? [...tabs.querySelectorAll(":scope > button[data-s]")] : [];
    ok(!!dock && !!tabs && tabs.parentElement === dock && tabs.classList.contains("amb-tabbar") && J(places.map((b) => b.dataset.s)) === J(["today", "money", "stock", "price", "people", "book"])
      && places.every((b) => b.classList.contains("amb-tab") && b.querySelector(":scope > svg.amb-icon") && b.querySelector(":scope > .amb-tab__count")),
      "D1.5 the dock holds the six places, each Ambient's tab with its glyph and its count: " + J(places.map((b) => b.className)));
    /* D2 */
    const gone = ["navbtn", "navveil", "totop", "deskApp", "lookSheet"].filter((id) => d.getElementById(id))
      .concat([".salt-aurora", ".look-switch", "[data-look]", ".salt-frame", ".salt-rail", ".salt-deskbar", ".railbrand", ".dhbrand"].filter((s) => d.querySelector(s)));
    ok(!gone.length, "D2.1 nothing of the old frame is left: " + J(gone));
    const src = d.documentElement.outerHTML;
    ok(!/function (lookSet|lookStore|lookMark|saltLook|railSubs|railIntoView)\b/.test(src) && !/localStorage\.setItem\(LOOK_KEY/.test(src) && !d.documentElement.hasAttribute("data-theme"),
      "D2.2 Night and Tide are gone: no theme on <html>, no store, no switch, no choice sheet, no rail of pages");
    /* D3 */
    scrollBox(screen, 4000);
    screen.scrollTop = 900;
    w.eval("switchTab('money')");
    const cur = () => places.filter((b) => b.getAttribute("aria-current") === "page").map((b) => b.dataset.s);
    ok(screen.scrollTop === 0, "D3.1 a place opens at the screen's top, not where the last one was left: " + screen.scrollTop);
    ok(d.getElementById("deskTitle").textContent === "Money" && J(cur()) === J(["money"]), "D3.2 under its own title, its dock tab the current one: " + J([d.getElementById("deskTitle").textContent, cur()]));
    const parts = d.querySelector("#sec-money .dparts"), opts = parts ? [...parts.querySelectorAll("button.dpart")] : [];
    ok(!!parts && parts.classList.contains("amb-segment") && parts.classList.contains("amb-segment--tabs") && opts.length === 2
      && J(opts.map((b) => b.getAttribute("aria-pressed"))) === J(["true", "false"]) && !d.querySelector(".vnav, .vpill"),
      "D3.3 a place's pages are Ambient's underlined tabs, the one shown pressed: " + J(opts.map((b) => [b.dataset.s, b.getAttribute("aria-pressed")])));
    opts[1] && opts[1].click();
    const now = [...d.querySelectorAll("#sec-money .dpart")].map((b) => b.getAttribute("aria-pressed"));
    ok(J(now) === J(["false", "true"]) && w.eval("curAddr") === "financials", "D3.4 a tap on a page's tab opens it: " + J([now, w.eval("curAddr")]));
    /* D4 */
    const role = d.getElementById("deskRole"), meta = d.getElementById("meta"), end = d.getElementById("deskEnd");
    ok(!!role && role.classList.contains("amb-status__live") && /Read only/.test(role.textContent) && role.classList.contains("amb-status__live--off"),
      "D4.1 the status says the Desk is read only until a queue server answers: " + (role && role.className));
    ok(!!meta && /\d\d [A-Z][a-z]{2} \d{4}/.test(meta.textContent) && /updated /.test(meta.textContent) && /v\d+/.test(meta.textContent),
      "D4.2 and the date, Updated and the version: " + J(meta && meta.textContent));
    ok(!!end && end.classList.contains("amb-status__end") && !!d.querySelector("#deskEnd > [data-dl='now'].amb-pill") && !!end.querySelector("#revealCtrl #idBtn.amb-circle"),
      "D4.3 at its end the indicators, then the key: " + J(end && end.innerHTML.slice(0, 200)));
    w.eval("cloudMode=()=>true;deskLiveDraw()");
    const bell = d.querySelector("#deskEnd > [data-amb-open='deskAlerts']"), sheet = d.getElementById("deskAlerts");   /* 19 Dec 2026: each stands in the end itself, no box between (test/desk-bar-live.mjs holds that) */
    ok(!!bell && !!d.querySelector("#deskEnd > [data-dl='wait']") && !!d.querySelector("#deskEnd > a.dlact[href='admin']") && !!sheet && sheet.tagName === "DIALOG" && !!sheet.querySelector("#ordAlert"),
      "D4.4 on the cloud desk Waiting and Approve stand there too, and the bell opens this device's alerts in Ambient's sheet");
    /* D5 */
    const mood = () => shell.getAttribute("data-mood"), flag = () => !d.querySelector("#deskStatus [data-heat]").hidden;
    w.eval("deskMood()");
    ok(mood() === "slate", "D5.1 Slate while the Desk cannot read live: " + mood());
    w.eval("qSyncState='server';deskHeat=()=>'neutral';deskMood()");
    ok(mood() === "lagoon" && !flag(), "D5.2 Lagoon while it reads live and supply is not tight: " + J([mood(), flag()]));
    w.eval("deskHeat=()=>'tight';deskMood()");
    ok(mood() === "flare" && flag(), "D5.3 Flare, and Supply tight said, while salt's supply is tight: " + J([mood(), flag()]));
    /* D6 */
    const lands = ["enter", "orders", "approve", "add", "plans", "inventory", "sourcing", "ledger", "map"].map((a) => { w.eval("switchTab(" + J(a) + ")"); return [a, w.eval("curTab")]; });
    ok(J(lands) === J([["enter", "money"], ["orders", "money"], ["approve", "money"], ["add", "today"], ["plans", "today"], ["inventory", "stock"], ["sourcing", "stock"], ["ledger", "book"], ["map", "people"]]),
      "D6.1 every old address lands where it did: " + J(lands));
  } finally { try { w.close(); } catch (e) { } }
}
