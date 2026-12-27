/* engine/vault-check.mjs: THE CHECK THAT A NEW ID'S DRAFT IS THE ONE THE VAULT RECORDED.
 *
 * Kept in engine/ so the fold (engine/apply.mjs) imports nothing from outside it.
 * PURE: the draft, the vault receipt and the outbox row are read from D1 by the caller (src/vault-pair.js readVaultRegistrations,
 * tools/drafts.mjs) and handed in; this compares them and answers the registration or null. src/vault-pair.js re-exports it. */
import POSITION_ENGINE from "./position.mjs";
import { twin } from "./wasm.mjs";

const object = (value) => value && typeof value === "object" && !Array.isArray(value);
const canonical = (value) => Array.isArray(value) ? value.map(canonical)
  : object(value) ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])])) : value;
const sameJson = (left, right) => JSON.stringify(canonical(left)) === JSON.stringify(canonical(right));
const parsed = (value) => {
  if (typeof value !== "string") return value;
  try { return JSON.parse(value); } catch { return null; }
};

export function verifiedVaultRegistration(draft, receipt, outbox) {
  if (!draft || draft.collection !== "roster" || !["pending", "approved"].includes(draft.status)
    || !receipt || receipt.id !== draft.id || receipt.operation !== "add-id"
    || !Number.isSafeInteger(receipt.revision) || receipt.revision < 1
    || !/^[0-9a-f]{64}$/.test(receipt.fingerprint || "")
    || !/^[0-9a-f]{64}$/.test(receipt.request_fingerprint || "")
    || !outbox || outbox.id !== draft.id || outbox.state !== "complete"
    || typeof outbox.completed_at !== "string" || !Number.isFinite(Date.parse(outbox.completed_at)))
    return null;
  const entry = parsed(draft.entry), queued = parsed(outbox.entry), row = parsed(draft.row);
  if (!object(entry) || !object(queued) || !object(row) || !sameJson(entry, queued)) return null;
  const payload = entry.payload;
  if (!object(payload) || payload.mode !== "addid" || payload.note != null
    || !/^[A-Z]{1,3}[0-9]{0,2}[A-Z0-9-]*$/.test(payload.code || "")
    || !["customer", "supplier", "reseller", "referral", "downstream", "bucket"].includes(payload.kind)
    || (payload.parent ?? null) !== (row.parent ?? null)
    || row.code !== payload.code || row.kind !== payload.kind
    || (payload.rev ?? null) !== (POSITION_ENGINE.ADDID_APPOINTS[payload.kind] || null))
    return null;
  const expected = POSITION_ENGINE.addIdEntry({ at: draft.id, code: payload.code, kind: payload.kind,
    parent: payload.parent ?? null, rev: payload.rev ?? null, geo: payload.geo ?? null,
    tiers: payload.tiers ?? null, unit: payload.unit ?? null, note: null });
  if (!sameJson(entry, expected)) return null;
  return { id: draft.id, code: payload.code, kind: payload.kind, parent: payload.parent ?? null };
}

/* RUST (docs/plan-engine-rust.html, D7): every function above that this file exports goes through the switch, group C, from here on. */
({
  verifiedVaultRegistration,
} = twin("C", "vault-check", {
  verifiedVaultRegistration,
}));
