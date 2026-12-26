/* stmt/wire.js: THE HEADERS A SECRET TRAVELS IN (his yes, 27 Dec 2026).
 *
 * Cloudflare keeps every request's headers in a Worker's logs and hides a value only by its header's NAME: cookie and set-cookie, and any name
 * holding auth, jwt, key, secret or token (Workers Logs, "Fetch request data"). The desk key and a customer's session travelled as X-Stmt-Desk
 * and X-Stmt-Session, which it does not hide, so both stood in the logs in clear. Every secret goes under a name it hides now, and
 * test/logs-hide-secrets.mjs refuses one that does not.
 *
 * THE OLD NAMES ARE STILL READ, for a page open since before and for the half of a deploy that has not landed; nothing sends one.
 * THE DESK KEY HAS TWO SLOTS while it is replaced (tools/desk-key.mjs): each Worker takes either STMT_DESK_KEY or STMT_DESK_KEY_NEXT, and sends
 * the first unless STMT_DESK_SEND says next, so the two Workers change one at a time and never refuse each other. Outside a replacement
 * only the first is set, and only the first is taken. With none set nothing is taken: a setup half done stays closed.
 * It imports nothing: the Desk's Worker reads this same file. */
export const HIDDEN_NAME = /^(?:set-)?cookie$|auth|jwt|key|secret|token/i;
export const DESK_KEY = "X-Stmt-Desk-Key", SESSION = "X-Stmt-Session-Token", ACCOUNT = "X-Stmt-Auth-User";
const WAS = { [DESK_KEY]: "X-Stmt-Desk", [SESSION]: "X-Stmt-Session", [ACCOUNT]: "X-Stmt-User" };
/* THE FIRST OF TWO DEPLOYS: both Workers read both names, and still send the old ones, since the Desk lands some seconds before the Counter. The second sends the new */
const SENT = WAS;

/** what a request carries under one of the three names, new or old, or "" */
export const carried = (request, name) => String(request.headers.get(name) || request.headers.get(WAS[name]) || "");
export const sessionToken = (request) => carried(request, SESSION);

const same = (a, b) => { if (!b || a.length !== b.length) return false; let d = 0; for (let i = 0; i < b.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
/** does the request carry the desk key? Both slots are compared whatever the first says */
export function deskKeyOk(request, env) {
  const got = carried(request, DESK_KEY), first = same(got, String(env.STMT_DESK_KEY || "")), next = same(got, String(env.STMT_DESK_KEY_NEXT || ""));
  return first || next;
}
/** the headers a call to the other Worker carries: the desk key, and the account it asks about where it names one */
export const deskHeaders = (env, u) => Object.assign({ [SENT[DESK_KEY]]: env.STMT_DESK_SEND === "next" && env.STMT_DESK_KEY_NEXT ? env.STMT_DESK_KEY_NEXT : env.STMT_DESK_KEY }, u ? { [SENT[ACCOUNT]]: u } : {});
