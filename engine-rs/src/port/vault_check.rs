//! vault-check: engine/vault-check.mjs, written in Rust by tools/rustgen.mjs. Edit the JavaScript, then `node tools/rustgen.mjs --sync`.

use super::{position};
use crate::rt::{self as js, words::k, EMPTY, FALSE, NAN, NULL, TRUE, UNDEF, V};
use crate::{key, s};
use std::cell::Cell;

pub fn object(value: V) -> V { js::and(js::and(value, || V::bool(js::is_object(value))), || V::bool(!value.is_arr())) }

pub fn canonical(value: V) -> V { js::tidy(|| -> V {
    if value.is_arr() { js::arrays::map(value, &|a0: V, _: f64| -> V { canonical(a0) }) } else { if object(value).t() { js::objects::from_entries(js::arrays::map(js::arrays::sort_text(js::objects::keys_of(value)), &|key: V, _: f64| -> V { js::arrays::of(&[key, canonical(js::at(value, key))]) })) } else { value } }
}) }

pub fn sameJson(left: V, right: V) -> bool {
    let _r = js::Region::new();
    js::same(js::json::stringify(canonical(left)), js::json::stringify(canonical(right)))
}

pub fn parsed(value: V) -> V {
    if !value.is_text() { return value; }
    let mut t_1: Option<V> = None;
    let t_2 = js::host::attempt(|| { { t_1 = Some(js::json::parse(value)); return; } });
    if !t_2 { return NULL; }
    if let Some(v) = t_1 { return v; } else { unreachable!() }
}

pub fn verifiedVaultRegistration(draft: V, receipt: V, outbox: V) -> V {
    if (((((((((((((!draft.t() || !draft.get(k::collection).is(s!("roster"))) || !(js::arrays::includes(js::arrays::of(&[s!("pending"), s!("approved")]), draft.get(k::status)))) || !receipt.t()) || !js::same(receipt.get(k::id), draft.get(k::id))) || !receipt.get(k::operation).is(s!("add-id"))) || !(js::safe_whole(receipt.get(k::revision)))) || (receipt.get(k::revision).n() < 1.0)) || !(js::regex::test(r"^[0-9a-f]{64}$", "", js::or(receipt.get(k::fingerprint), || EMPTY)))) || !(js::regex::test(r"^[0-9a-f]{64}$", "", js::or(receipt.get(k::request_fingerprint), || EMPTY)))) || !outbox.t()) || !js::same(outbox.get(k::id), draft.get(k::id))) || !outbox.get(k::state).is(s!("complete"))) || !outbox.get(k::completed_at).is_text()) || !(js::date_parse(outbox.get(k::completed_at)).is_finite()) { return NULL; }
    let entry: V = parsed(draft.get(k::entry));
    let queued: V = parsed(outbox.get(k::entry));
    let row: V = parsed(draft.get(k::row));
    if ((!(object(entry).t()) || !(object(queued).t())) || !(object(row).t())) || !sameJson(entry, queued) { return NULL; }
    let payload: V = entry.get(k::payload);
    if (((((((!(object(payload).t()) || !payload.get(k::mode).is(s!("addid"))) || !payload.get(k::note).nil()) || !(js::regex::test(r"^[A-Z]{1,3}[0-9]{0,2}[A-Z0-9-]*$", "", js::or(payload.get(k::code), || EMPTY)))) || !(js::arrays::includes(js::arrays::of(&[s!("customer"), s!("supplier"), s!("reseller"), s!("referral"), s!("downstream"), s!("bucket")]), payload.get(k::kind)))) || !js::same(js::nn(payload.get(k::parent), || NULL), js::nn(row.get(k::parent), || NULL))) || !js::same(row.get(k::code), payload.get(k::code))) || !js::same(row.get(k::kind), payload.get(k::kind))) || !js::same(js::nn(payload.get(k::rev), || NULL), js::or(js::at(position::ADDID_APPOINTS(), payload.get(k::kind)), || NULL)) { return NULL; }
    let expected: V = position::addIdEntry(js::objects::lit(&[k::at, k::code, k::kind, k::parent, k::rev, k::geo, k::tiers, k::unit, k::note], &[draft.get(k::id), payload.get(k::code), payload.get(k::kind), js::nn(payload.get(k::parent), || NULL), js::nn(payload.get(k::rev), || NULL), js::nn(payload.get(k::geo), || NULL), js::nn(payload.get(k::tiers), || NULL), js::nn(payload.get(k::unit), || NULL), NULL]));
    if !sameJson(entry, expected) { return NULL; }
    return js::objects::lit(&[k::id, k::code, k::kind, k::parent], &[draft.get(k::id), payload.get(k::code), payload.get(k::kind), js::nn(payload.get(k::parent), || NULL)]);
}

/// What the module works out once, when the engine starts.
pub fn start() { {} }
