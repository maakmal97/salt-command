/* THE CODE THAT ACTED, FILED WHERE "Counter Admin" WAS.
 *
 * Salt Admin's calls to the Desk's private routes (/_internal/maker/*) are admitted by the maker key alone, as before. A call that writes also names
 * the admin code that made it (MAKER_BY, stmt/admins.js actingCode: the door's account with the door on, the tier 1 account on the roster with it
 * off). The Desk files that code wherever it filed the words "Counter Admin": a draft's decided_by under Approve, Reject and Approve all, a
 * preapproval's tapped_by on an offer, an accept, a stage tap and a claim's Received, and his own yes's tapped_by, which its spend files again as
 * "preapproved by <code>". A call that names none, or anything not shaped as an admin code, is filed as "Counter Admin" as before.
 *
 * The Desk then names the same code to the site (DESK_BY) on his line, his move and his answer on a claim, and the order book files it on that
 * event alone; their page is never handed it. A code, never a name (rule 2), and it books nothing: every check a tap makes is unchanged. */
import { codeOf, MAKER_BY, DESK_BY } from "../stmt/admins.js";

export const ADMIN_BY = "Counter Admin";

/** The code a Salt Admin call names, else the words filed before. */
export const makerBy = (request) => codeOf(request && request.headers && request.headers.get(MAKER_BY)) || ADMIN_BY;

/** The header the Desk's call to the site carries the code in: an admin code alone, else none (a move the Desk makes by itself names nobody). */
export const byHead = (by) => { const c = codeOf(by); return c ? { [DESK_BY]: c } : {}; };

/** A word the Desk's own page names its tap by ("phone" when it names none) is kept as its words, never as a code: only Salt Admin's call names
 *  the code that acted, so a body that reads as an admin code is filed as "phone" and names nobody to the site. */
export const phoneBy = (w) => (codeOf(w) ? "phone" : w);
