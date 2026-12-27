/* test/admin-look.mjs: SALT ADMIN'S LOOK.
 *
 * Night and Tide stay gone: no Look row, choice Sheet or look act of theirs, and a page with no theme chosen follows the device (the theme itself, his word of
 * 27 Dec 2026, is test/theme.mjs's). This file holds that rule on his page. Each check is red
 * under its own mutation (test/admin-look.mutations.json, run with tools/section.mjs).
 *   1  his page draws no Look row, no choice Sheet and no look act, and Shop > This device holds the one unlock and the notifications
 *   2  opened on a device that kept a look, his page sets no theme, reads and writes no salt-look, and asks nothing
 *   3  the page it gives way to when Access lapses is an Ambient shell at rest, its one pill Sign in again, nothing of a look on it */
import { richOwnerPage, byAct } from "./maker-act.mjs";
import { landingPage } from "../stmt/page.js";

export async function run({ ok, pageWork }) {
  /* 1 */
  const html = landingPage("", "nlook", { master: "fixture-master", accounts: [] });
  ok(!/id="lookRow"|id="lookSheet"|data-look=|data-act="look\./.test(html) && /<div id="oLook" class="amb-stack" data-in="shop.device"[^>]*>[\s\S]*?<div class="amb-settings adevice"><ul class="amb-settings__list"><li><label id="vaultRow"/.test(html),
    "his page draws no Look row, no choice Sheet and no look act; This device opens on the one unlock");
  /* 2 */
  const seen = [];
  const p = await richOwnerPage({ pageWork, before: (w) => {
    try { w.localStorage.setItem("salt-look", "tide"); } catch (e) { /* the store may refuse; the check below reads what was asked */ }
    const set = w.Storage.prototype.setItem, get = w.Storage.prototype.getItem;
    w.Storage.prototype.setItem = function (k, v) { if (/look/.test(k)) seen.push("set " + k); return set.call(this, k, v); };
    w.Storage.prototype.getItem = function (k) { if (/look/.test(k)) seen.push("get " + k); return get.call(this, k); };
  } });
  try {
    await p.work.quiet();
    const d = p.d;
    ok(!d.documentElement.hasAttribute("data-theme") && seen.length === 0 && !d.querySelector("[data-look]") && !d.getElementById("lookSheet"),
      "opened on a device that kept Tide, his page sets no theme, reads and writes no look, and asks nothing: " + JSON.stringify(seen));
    /* 3 */
    const tap = byAct(d, "nav.shop"); if (tap) tap.click(); await p.work.quiet();
    const end = d.getElementById("aEnded");
    ok(!!end && end.classList.contains("amb-shell") && end.getAttribute("data-mood") === "slate" && !!end.querySelector('a.amb-pill[data-act="ended.sign-in"]') && !end.querySelector("[data-look]"),
      "and the ended page is an Ambient shell at rest, its one pill Sign in again, nothing of a look on it");
  } finally { try { p.w.close(); } catch (e) { } }
}
