//! pinned: engine/pinned.mjs, written in Rust by tools/rustgen.mjs. Edit the JavaScript, then `node tools/rustgen.mjs --sync`.

use crate::rt::{self as js, words::k, EMPTY, FALSE, NAN, NULL, TRUE, UNDEF, V};
use crate::{key, s};
use std::cell::Cell;

static mut PINNED_CODES__: V = UNDEF;
pub fn PINNED_CODES() -> V { unsafe { PINNED_CODES__ } }

pub fn isPinned(code: V) -> bool {
    let _r = js::Region::new();
    code.is_text() && js::arrays::some(PINNED_CODES(), &|p: V, _: f64| -> bool { js::same(code, p) || js::text::starts(js::own(js::on(code, k::startsWith), k::startsWith), js::cat(&[p, s!("-")])) })
}

/// What the module works out once, when the engine starts.
pub fn start() { unsafe { PINNED_CODES__ = js::arrays::of(&[s!("CJ4-OKR"), s!("SA5-BTR"), s!("SP7-PUD"), s!("CM6-HCM")]); } }
