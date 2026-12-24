/* stmt/admins.js: WHO MAY OPEN SALT ADMIN, AND HOW.
 *
 * "The entry to Salt Admin now comes from Salt Counter first. Just like all my customers, I will need an account." An admin is an
 * ordinary Counter account, signed in at the Counter's own door with its username and password, whose code is an admin code
 * (A, then the initial and the length of the name, then the place: AA10-KUL is his) and whose tier is filed in the committed
 * statements/_admins.json, codes only, never a name. Tier 1 is the owner, one account and no more; tier 2 is staff ("Hand over, cash, chats"), who reach /staff alone (stmt/staff.js) by a key of their own, kept by the same rules, and never /all.
 * Tier 3 is a staff account STOPPED: no door opens for it and it is still no party of the book, so it signs in to an empty account that orders, pays and claims nothing, though it may still
 * write to him.
 * It keeps its line and its account, since a username taken off its code is a spare the next customer would be given (tools/staff-account.mjs).
 *
 * AN ADMIN IS NOT A PARTY OF THE BOOK. The code is in no roster and on no row, so no price, count or reading moves for it, and its
 * account places no order, sends no claim and joins no group order (the Worker refuses each).
 *
 * THE DOOR TO /all (one sign-in for 12 hours; his pick, "Both apps lock each open": the face or
 * the finger again on each open and after five minutes away). A tier 1 account's live PASSWORD or PASSKEY session (a passkey's is
 * verified by the face, the finger or the phone's passcode, stmt/passkey.js), at POST /admin/enter, mints a key for this browser,
 * filed only as its hash at adm:<sha256> for twelve hours (ADMIN_TTL) and set as an HttpOnly cookie on /all alone. Beside it, its
 * liveness admk:<sha256> lives FIVE MINUTES (ADMIN_IDLE) and no longer than twelve hours from the sign-in: his page renews only the
 * liveness at POST /all/keep every two minutes while it is in view and once as it hides, so five minutes away lets it go, and a keep
 * can never write back a record that Leave, Log out or Sign out everywhere deleted. The page itself sends him back to the door on each open and on a return after
 * five minutes away (stmt/owner.js). The fifteen-minute session is needed only to mint the key, never to keep it. With ADMIN_DOOR on,
 * /all opens only for a request holding that key AND the owner's verified Access token (checked on every request), and only while the
 * account's published record is still tier 1.
 * WHAT CLOSES IT: five minutes with no renewal, or twelve hours from the sign-in; the Counter's Log out (every key of the account, through its pointers); Leave
 * (POST /all/leave, this browser's key); Sign out everywhere (POST /all/signout); the account losing tier 1 at a publish.
 * A device signed out from Account (POST /devices/signout) does not end it: a key is tied to a browser's cookie, not to a device row.
 * With it off (the value it ships with), /all is as before and the Counter's road is tried beside it.
 * ADMIN_DOOR MAY BE TURNED ON once he has signed in once: his maintenance switch is now the notice at the door and a stop on customers
 * signing in (stmt/maintenance.js), and an admin account signs in, reaches /admin and /all as normal under it. MAINTENANCE_UNTIL, the
 * deploy's complete block, still holds /admin and the sign-in roads with everything else.
 *
 * NO IMPORT. Only a sibling would do and this file needs none.
 */

export const ADMIN_TIERS = Object.freeze({ owner: 1, staff: 2, stopped: 3 });
export const ADMIN_CODE_RE = /^A[A-Z]{1,4}[0-9]{1,2}-[A-Z]{2,4}$/;
export const ADMIN_COOKIE = "salt_adm";
export const ADMIN_TTL = 12 * 3600;
export const ADMIN_IDLE = 300;
export const ADMIN_KEY_RE = /^[A-Za-z0-9_-]{32}$/;

const TIERS = Object.values(ADMIN_TIERS);
/** The tier a published record carries in the clear (1, 2 or 3), or 0 for every other account. */
export const adminTier = (rec) => (rec && TIERS.includes(rec.admin) ? rec.admin : 0);

/** The committed map {code: tier}, checked: an admin code's shape, a tier of ADMIN_TIERS, and one owner at most. Throws on anything else. */
export function adminMap(map) {
  if (!map || typeof map !== "object" || Array.isArray(map)) throw new Error("statements/_admins.json is an object of code to tier");
  const out = {};
  for (const [code, tier] of Object.entries(map)) {
    if (!ADMIN_CODE_RE.test(code)) throw new Error("statements/_admins.json: " + code + " is not an admin code (A, initial, length, dash, place)");
    if (!TIERS.includes(tier)) throw new Error("statements/_admins.json: " + code + " has tier " + JSON.stringify(tier) + "; a tier is 1 (owner), 2 (staff) or 3 (stopped)");
    out[code] = tier;
  }
  const owners = Object.keys(out).filter((c) => out[c] === 1);
  if (owners.length > 1) throw new Error("statements/_admins.json names more than one tier 1 account: " + owners.join(", "));
  return out;
}

/** The seconds a key's record is filed for at a renewal: five minutes, or what is left of its twelve hours from the sign-in where that
 *  is less; 0 once under a minute is left (KV files nothing for less), and the record then runs out on the life it has. */
export function keepFor(rec, now) {
  const at = Date.parse(rec && rec.at), left = Number.isFinite(at) ? Math.floor((at + ADMIN_TTL * 1000 - now) / 1000) : 0;
  const ttl = Math.min(ADMIN_IDLE, left);
  return ttl >= 60 ? ttl : 0;
}
/** Whether a key's record is inside its twelve hours from the sign-in. */
export const withinDay = (rec, now) => { const at = Date.parse(rec && rec.at); return Number.isFinite(at) && now < at + ADMIN_TTL * 1000; };

/** THE CODE THAT ACTS ON SALT ADMIN, filed on each of his acts where "Counter Admin"
 *  was. `roster` is the published list of {code, username}, `door` the record of the key that opened /all (null with the door off) and
 *  `tierOf(username)` the tier that account's published record carries. With the door on, the code of the account whose key opened /all; with
 *  it off, /all opens on the owner's Access alone, so the owner's: the one account the roster names with an admin code whose record is tier 1.
 *  null where none answers, and the act is then filed as before. A code, never a name. */
export async function actingCode(roster, door, tierOf) {
  const admins = (Array.isArray(roster) ? roster : []).filter((r) => r && typeof r.username === "string" && ADMIN_CODE_RE.test(String(r.code || "")));
  if (door) { const r = admins.find((x) => x.username === door.u); return r ? r.code : null; }
  for (const r of admins) if (await tierOf(r.username) === ADMIN_TIERS.owner) return r.code;
  return null;
}
/** THE OWNER'S COUNTER ACCOUNT, whose passkey opens Salt Admin's names (stmt/adminbio.js): the one
 *  account the roster names with an admin code whose record is tier 1, as {u, code}; null where none is. */
export async function ownerOf(roster, tierOf) {
  const rows = (Array.isArray(roster) ? roster : []).filter((r) => r && typeof r.username === "string" && typeof r.code === "string" && ADMIN_CODE_RE.test(r.code));
  for (const r of rows) if (await tierOf(r.username) === ADMIN_TIERS.owner) return { u: r.username, code: r.code };
  return null;
}
/** The acting code as a header carries it: an admin code alone, else none. */
export const codeOf = (v) => { const s = String(v == null ? "" : v).trim(); return ADMIN_CODE_RE.test(s) ? s : null; };
/** The header Salt Admin's calls to the Desk carry the acting code in (beside the maker key, which alone admits them), and the header the
 *  Desk's calls to the site carry it on in (beside the desk key), so the order book files it on the event. */
export const MAKER_BY = "X-Counter-Maker-By";
export const DESK_BY = "X-Desk-Admin";

/** Whether ADMIN_DOOR is on: "1" alone. */
export const doorOn = (env) => String((env && env.ADMIN_DOOR) || "").trim() === "1";

export function cookieOf(request, name) {
  for (const part of String(request.headers.get("cookie") || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return "";
}

export const enterCookie = (key) => ADMIN_COOKIE + "=" + key + "; Path=/all; Max-Age=" + ADMIN_TTL + "; HttpOnly; Secure; SameSite=Lax";
export const leaveCookie = () => ADMIN_COOKIE + "=; Path=/all; Max-Age=0; HttpOnly; Secure; SameSite=Lax";
/* a staff key's cookie, sent to /staff alone and never from another site; staffGone lets it go */
export const STAFF_COOKIE = "salt_stf";
export const staffCookie = (key) => STAFF_COOKIE + "=" + key + "; Path=/staff; Max-Age=" + ADMIN_TTL + "; HttpOnly; Secure; SameSite=Strict";
export const staffGone = () => STAFF_COOKIE + "=; Path=/staff; Max-Age=0; HttpOnly; Secure; SameSite=Strict";
