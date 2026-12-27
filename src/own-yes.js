/* HIS OWN SALT ADMIN ENTRIES ARE APPROVED BY THE SEND THAT MAKES THEM.
 *
 * Salt Admin reads an entry of his own before it is sent (POST /_internal/maker/inputs/<op>/reading: the drafts it would make, src/drafter.js ownReading)
 * and sends it with `yes`, the digest of what it drew. The Desk reads it again at Send and refuses a digest that moved (409 `differs`, nothing queued), files
 * his yes before the entry is queued, and spends it when the request's rows are drafted, on an equal digest of the stored drafts only, through the hand road
 * (src/worker.js spendOwnYes, decideDraft). Every check the Send and the approval make is unchanged; nothing new books a row.
 *
 * Which entries: rows he adds and money or goods he records (OWN_YES_OPS). Out: an order's, a claim's and a site's own (pre-approved already, or the
 * customer's), a correction, a cancellation, a default or an undo (they rewrite or void booked rows), prices and settings, Names and ID but a new
 * customer (below), a sale (recovery only), and a hush or a target (no draft). The switch is D1 `own_yes_mode` (migrations/0026), shipped off.
 *
 * A NEW CUSTOMER IS BOOKED BY ITS SEND TOO, so a walk-in's account is
 * opened by the one tap that files them: an Add ID of role Customer with no introducer (an associate's link), never a vendor, an associate, a
 * resale account or a change of name or place. It goes by the vault's own road (src/worker.js handleVaultInput), and its entry is the vault's
 * canonical form, which src/vault-pair.js verifiedVaultRegistration holds exactly, so it carries no makerRequest: it is his request's through its
 * vault receipt's request fingerprint (ownedBy). */
import { flagMode } from "./book-read.js";
import { codeOf } from "../stmt/admins.js";
import { ADMIN_BY } from "./acting.js";

export const OWN_YES_OPS = ["purchase", "stock-count", "loan", "repay", "gift", "nonrev", "redeem", "offset", "trip-pay", "ledger-amend", "add-id"];
const LEDGER_KINDS = ["Receipt", "Payment", "Fulfilment"];
export const OWN_READ_RE = /^\/_internal\/maker\/inputs\/(purchase|stock-count|loan|repay|gift|nonrev|redeem|offset|trip-pay|ledger-amend|add-id)\/reading$/;
export const OWN_BY = "preapproved by Counter Admin";
/** the words its spend files, from the code his Send was made under (src/acting.js); a yes filed with none says OWN_BY */
export const ownBy = (tapped) => "preapproved by " + (codeOf(tapped) || ADMIN_BY);

/** whether the switch is on: only when D1 says exactly 'on', and off for a store before migrations/0026 */
export async function ownYesOn(db) { return await flagMode(db, "own_yes_mode", "on", "off") === "on"; }

/** whether a request of this operation and body is one his Send may approve: a lot's receipt, payment or hand over with no undo, or one of the others whole */
export function ownYesScope(operation, body) {
  if (!OWN_YES_OPS.includes(operation)) return false;
  if (operation === "add-id") return !!body && body.kind === "customer" && body.introducer == null && body.parent == null;
  if (operation !== "ledger-amend") return true;
  return !!body && LEDGER_KINDS.includes(body.kind) && body.undo === undefined && body.expect === undefined;
}

/** and every entry it built is his own: none an order, a claim or a site made */
export const ownEntries = (entries) => entries.length > 0 && entries.every((e) => e && e.payload && !e.orderId && !e.claimId && !e.claim);

/** whether a draft is the request's his yes was filed under: its entry's makerRequest, or for a new customer (which carries none, above) the
 *  request fingerprint its vault receipt keeps for that very id */
export async function ownedBy(db, id, entry, request) {
  if (!entry || typeof entry !== "object") return false;
  if (entry.makerRequest !== undefined) return entry.makerRequest === request;
  if (!entry.payload || entry.payload.mode !== "addid") return false;
  const receipt = await db.prepare("SELECT operation,request_fingerprint FROM vault_receipt WHERE id=?1").bind(id).first();
  return !!receipt && receipt.operation === "add-id" && typeof request === "string" && receipt.request_fingerprint === request;
}

/** His yes, filed once an entry, before the entries are queued, under the code his Send was made with (idea 6a; "Counter Admin" where it named none);
 *  a store that cannot take it (before migrations/0026) files nothing and the Send is as before. */
export async function fileOwnYes(db, entries, request, hash, at, by = ADMIN_BY) {
  try {
    await db.batch(entries.map((e) => db.prepare("INSERT OR IGNORE INTO own_yes (id,request,hash,status,tapped_by,at) VALUES (?1,?2,?3,'waiting',?5,?4)")
      .bind(e.at, request, hash, at, codeOf(by) || ADMIN_BY)));
    return true;
  } catch (e) { return false; }
}
