//! vault_check: THE CHECK THAT A NEW ID'S DRAFT IS THE ONE THE VAULT RECORDED.
//!
//! PURE: the draft, the vault receipt and the outbox row are read from D1 by the caller (src/vault-pair.js readVaultRegistrations, tools/drafts.mjs) and
//! handed in; this compares them and answers the registration or null. Here, so that the fold (apply.rs) imports nothing from outside the engine;
//! src/vault-pair.js re-exports it.

use super::{position};
use crate::rt::{self as js, host, json, objects, regex, words::k, EMPTY, NULL, V};
use crate::{list, obj, s};

pub fn object(value: V) -> V {
    value.and(|| value.is_object()).and(|| !value.is_arr())
}

pub fn canonical(value: V) -> V {
    js::tidy(|| {
        if value.is_arr() {
            value.map(&|a0, _| canonical(a0))
        } else if object(value).t() {
            objects::from_entries(value.keys().sort_text().map(&|key, _| list![key, canonical(value.at(key))]))
        } else {
            value
        }
    })
}

pub fn sameJson(left: V, right: V) -> bool {
    let _r = js::Region::new();
    json::stringify(canonical(left)).same(json::stringify(canonical(right)))
}

pub fn parsed(value: V) -> V {
    if !value.is_text() {
        return value;
    }
    host::trying(|| -> V { json::parse(value) }).unwrap_or(NULL)
}

pub fn verifiedVaultRegistration(draft: V, receipt: V, outbox: V) -> V {
    if !draft.t()
        || !draft.get(k::collection).is(s!("roster"))
        || !list!["pending", "approved"].includes(draft.get(k::status))
        || !receipt.t()
        || !receipt.get(k::id).same(draft.get(k::id))
        || !receipt.get(k::operation).is(s!("add-id"))
        || !js::safe_whole(receipt.get(k::revision))
        || receipt.get(k::revision).n() < 1.0
        || !regex::test(r"^[0-9a-f]{64}$", "", receipt.get(k::fingerprint).or(|| EMPTY))
        || !regex::test(r"^[0-9a-f]{64}$", "", receipt.get(k::request_fingerprint).or(|| EMPTY))
        || !outbox.t()
        || !outbox.get(k::id).same(draft.get(k::id))
        || !outbox.get(k::state).is(s!("complete"))
        || !outbox.get(k::completed_at).is_text()
        || !js::date_parse(outbox.get(k::completed_at)).is_finite()
    {
        return NULL;
    }
    let entry = parsed(draft.get(k::entry));
    let queued = parsed(outbox.get(k::entry));
    let row = parsed(draft.get(k::row));
    if !object(entry).t() || !object(queued).t() || !object(row).t() || !sameJson(entry, queued) {
        return NULL;
    }
    let payload = entry.get(k::payload);
    if !object(payload).t()
        || !payload.get(k::mode).is(s!("addid"))
        || !payload.get(k::note).nil()
        || !regex::test(r"^[A-Z]{1,3}[0-9]{0,2}[A-Z0-9-]*$", "", payload.get(k::code).or(|| EMPTY))
        || !list!["customer", "supplier", "reseller", "referral", "downstream", "bucket"].includes(payload.get(k::kind))
        || !payload.get(k::parent).nn(|| NULL).same(row.get(k::parent).nn(|| NULL))
        || !row.get(k::code).same(payload.get(k::code))
        || !row.get(k::kind).same(payload.get(k::kind))
        || !payload.get(k::rev).nn(|| NULL).same(position::ADDID_APPOINTS.at(payload.get(k::kind)).or(|| NULL))
    {
        return NULL;
    }
    let expected = position::addIdEntry(obj! {
        at: draft.get(k::id),
        code: payload.get(k::code),
        kind: payload.get(k::kind),
        parent: payload.get(k::parent).nn(|| NULL),
        rev: payload.get(k::rev).nn(|| NULL),
        geo: payload.get(k::geo).nn(|| NULL),
        tiers: payload.get(k::tiers).nn(|| NULL),
        unit: payload.get(k::unit).nn(|| NULL),
        note: NULL,
    });
    if !sameJson(entry, expected) {
        return NULL;
    }
    obj! { id: draft.get(k::id), code: payload.get(k::code), kind: payload.get(k::kind), parent: payload.get(k::parent).nn(|| NULL) }
}

/// What the module works out once, when the engine starts.
pub fn start() {}
