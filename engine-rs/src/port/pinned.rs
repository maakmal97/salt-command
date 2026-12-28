//! pinned: engine/pinned.mjs, written in Rust by tools/rustgen.mjs. Edit the JavaScript, then `node tools/rustgen.mjs --sync`.
use crate::rt::{self as js, arrays, dates, funcs, host, json, objects, regex, sets, text, words::k, EMPTY, FALSE, NAN, NULL, TRUE, UNDEF, V};
use crate::{cat, key, list, obj, s, spread, take, val};
use std::cell::Cell;
pub static PINNED_CODES: js::Table = js::Table::of(|| list!["CJ4-OKR", "SA5-BTR", "SP7-PUD", "CM6-HCM"]);

pub fn isPinned(code: V) -> bool {
    let _r = js::Region::new();
    code.is_text() && PINNED_CODES.some(&|p, _| code.same(p) || code.on(k::startsWith).starts(cat![p, "-"]))
}

/// What the module works out once, when the engine starts.
pub fn start() {
    js::fill(&[&PINNED_CODES])
}
