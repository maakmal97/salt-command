/* test/desk-phone.mjs: THE DESK'S SHELL ON A PHONE (docs/desk-phone/plan.md, part 1).
 * Under 960px the status row is not drawn: its words are the hero's kicker and its controls two circles in an app bar. jsdom lays nothing out,
 * so the shell is proved as markup and as what the script writes, and the layer as its text; the measured page is the version's.
 *   N1  the kicker says the role, the time and Supply tight, in the row's own words, and follows them
 *   N2  the bar stands before the screen under 960px alone: made there, taken away above it, never hidden
 *   N3  the bell says this device's alerts; More's menu carries Waiting, Approve, Names and IDs and Updated, with the row's own figures
 *   N4  each row goes where its figure is, and Names and IDs gives the focus back to what opened it
 *   N5  the phone's layer reaches nothing from 960px: one container query holds every rule
 * Every assertion is red under its own mutation (test/desk-phone.mutations.json). */
import { readFileSync } from "node:fs";
import { openMaster } from "../tools/payload.mjs";

const J = JSON.stringify, tight = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").trim();

export async function run({ ok, root }) {
  const css = tight(readFileSync(root + "/design/desk/phone.css", "utf8"));
  const { w } = await openMaster();
  try {
    const d = w.document, $ = (id) => d.getElementById(id), kick = () => $("deskKick").textContent, at = "\\d\\d:\\d\\d";
    /* N1 */
    ok($("deskKick").matches("#deskbar > p.amb-hero__kicker:first-child") && kick() === "Read only", "N1.1 over the title, the role, and no time while it is not live: " + J(kick()));
    w.eval("deskHeat=()=>'tight';qSyncState='server';renderRole()");
    ok(new RegExp("^Live " + at + "\\. Supply tight\\.$").test(kick()), "N1.2 it follows the role and the market's heat: " + J(kick()));
    w.eval("deskHeat=()=>'neutral';document.getElementById('deskClock').textContent='07:05';deskMood()");
    ok(kick() === "Live 07:05", "N1.3 and says no more once supply is not tight: " + J(kick()));
    w.eval("document.getElementById('deskClock').textContent='99:99';deskKick()"); d.dispatchEvent(new w.Event("visibilitychange"));
    ok(kick() === "Live " + $("deskClock").textContent && kick() !== "Live 99:99", "N1.4 and the clock carries it on as it ticks: " + J(kick()));
    /* N2 */
    const bar = () => $("deskAppbar");
    w.eval("deskBar()");
    ok(!bar() && !d.querySelector("#deskShell > .amb-appbar"), "N2.1 from 960px there is no app bar");
    w.eval("cloudMode=()=>true;ordActs=()=>[{},{},{}];AP_DRAFTS=[{},{}];PHONE_MQ.matches=true;deskLiveDraw()");
    ok(!!bar() && bar().parentElement === $("deskShell") && bar().nextElementSibling === $("deskcol") && bar().classList.contains("amb-appbar"), "N2.2 under it the bar stands straight before the screen");
    /* N3 */
    const bell = $("deskBell"), menu = $("deskMenu"), more = $("deskMore"), rows = () => [...menu.children].map((x) => [x.dataset.more, x.textContent]);
    ok(!!bell && !bell.hidden && bell.dataset.ambOpen === "deskAlerts" && bell.classList.contains("amb-circle") && /^Alerts.*, this device$/.test(bell.getAttribute("aria-label")), "N3.1 the bell opens this device's alerts and says them: " + J(bell && bell.outerHTML.slice(0, 160)));
    ok(more.getAttribute("aria-controls") === "deskMenu" && more.getAttribute("aria-expanded") === "false" && menu.hidden && menu.parentElement === more.parentElement && more.parentElement.className === "amb-menu-at", "N3.2 More opens a menu that starts shut");
    ok(J(rows()) === J([["wait", "Waiting on you, 3"], ["approve", "Approve on Salt Admin, 2"], ["names", "Names and IDs"], ["theme", "Theme, Slate, System"], ["updated", "Updated " + w.eval("LAST_UPDATED").replace(/ KL$/, "")]]), "N3.3 its rows carry the row's own figures: " + J(rows()));
    ok(menu.querySelector("a[data-more='approve']").getAttribute("href") === "admin" && [...menu.children].every((x) => x.matches(".amb-menu__item") && x.firstElementChild.matches("svg.amb-icon")), "N3.4 Approve is the link to Salt Admin, and every row opens with its glyph");
    w.eval("AP_DRAFTS=[{}];deskLiveDraw()");
    ok(rows()[1][1] === "Approve on Salt Admin, 1" && $("deskMenu") === menu, "N3.5 and follow them in the same menu: " + J(rows()[1]));
    w.eval("cloudMode=()=>false;deskLiveDraw()");
    ok(bell.hidden && J(rows().map((r) => r[0])) === J(["names", "theme", "updated"]), "N3.6 a desk that reads no queue draws no bell, no Waiting and no Approve: " + J([bell.hidden, rows()]));
    /* N4 */
    const tap = (k) => menu.querySelector(`[data-more='${k}']`).dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true }));
    w.eval("cloudMode=()=>true;deskLiveDraw();switchTab('ledger')"); tap("wait");
    ok(w.eval("curTab") === "today", "N4.1 Waiting goes to Today: " + w.eval("curTab"));
    w.eval("switchTab('ledger')"); tap("updated");
    ok($("phSheetTitle").textContent === "Noticed" && !!$("phSheetBody").querySelector(".noticed .obsec") && menu.querySelector("[data-more='updated']").dataset.ambOpen === "phSheet", "N4.2 Updated opens what the desk noticed on that update: " + J($("phSheetTitle").textContent));
    tap("names");
    ok(!!$("idPanel") && $("idPanel").hasAttribute("open"), "N4.3 Names and IDs opens its sheet");
    $("idClose").click();
    ok(!$("idPanel").hasAttribute("open") && d.activeElement === more, "N4.4 and gives the focus back to More: " + J(d.activeElement && d.activeElement.id));
    w.eval("PHONE_MQ.matches=false;deskBar()");
    ok(!bar(), "N2.3 above 960px the bar is taken away, not hidden");
    $("idBtn").click(); $("idClose").click();
    ok(d.activeElement === $("idBtn"), "N4.5 on the laptop it goes back to the key: " + J(d.activeElement && d.activeElement.id));
    /* N5 */
    const inner = /^@container amb \(max-width: 959\.98px\) \{([\s\S]*)\}$/.exec(css);
    let deep = 0, out = 0; for (const c of css) { if (c === "{") deep++; else if (c === "}") { deep--; if (!deep) out++; } }
    ok(!!inner && out === 1 && !deep, "N5.1 one container query holds the whole of design/desk/phone.css");
    ok(!!inner && /:is\(#deskHead, #deskStatus, #deskEnd, #revealCtrl\) \{ display: contents; \}/.test(inner[1]) && /:is\(#deskStatus > :not\(#deskEnd\), #deskEnd > :not\(#revealCtrl\), #idBtn\) \{ display: none; \}/.test(inner[1]),
      "N5.2 where the status row draws nothing, and the box of Names and IDs' sheet stays in the page");
  } finally { try { w.close(); } catch (e) { } }
}
