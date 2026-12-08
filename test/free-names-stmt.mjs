/* 9 Dec 2026 (the audit of v1594): the standing check of 28 Sep 2026, every name the page calls is defined, read the Desk
 * master alone. Salt Admin's page and the Counter's customer page, which `landingPage` serves and whose scripts (stmt/owner.js
 * and CLIENT_JS in stmt/page.js) are the two most-edited outside the master, were swept by hand, and the hand's list of names
 * left out of reach had already fallen three behind (actParties, actPlace, actKey). tools/freenames.mjs loads each page in
 * jsdom and asks it the same two questions; what it may leave out of reach is STMT_FREE there, a reason each.
 *   N1  no name the page's script uses is out of the loaded page's reach, bar what STMT_FREE lists
 *   N2  every name STMT_FREE lists is still used and still out of reach on its page, so a list cannot outlive its need
 *   N3  every inline handler string on the page calls a function the page defines (the pages set `.onclick` in script, which
 *       the checker reads, so there are none today: the regex's one hit on Salt Admin is `ORD_HEAD.onway='...'`, no call)
 */
import { landingPage } from "../stmt/page.js";
import { freeNamesOf, STMT_FREE } from "../tools/freenames.mjs";

export async function run({ ok }) {
  const user = { username: "0000-0000", code: "" };
  for (const [key, owner, label] of [["admin", true, "Salt Admin"], ["counter", false, "Salt Counter"]]) {
    const r = await freeNamesOf(landingPage(user, "n0nce", owner, null, false), STMT_FREE[key]);
    const said = r.loadErrors.length ? " (jsdom said: " + JSON.stringify(r.loadErrors.slice(0, 3)) + ")" : "";
    ok(r.names.length === 0,
      "N1: no name " + label + "'s page uses is out of its reach, bar the " + Object.keys(STMT_FREE[key]).length + " listed: " + JSON.stringify(r.names) + said);
    ok(r.stale.length === 0,
      "N2: every name listed for " + label + " is still used and still out of reach there: " + JSON.stringify(r.stale));
    ok(r.calls.length === 0,
      "N3: every inline handler on " + label + "'s page calls a function the page defines: " + JSON.stringify(r.calls));
  }
}
