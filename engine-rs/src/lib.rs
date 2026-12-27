//! salt_engine: the engine of docs/plan-engine-rust.html, compiled to WebAssembly.
//!
//!   port   the engine's modules, each written from its JavaScript by tools/rustgen.mjs
//!   hand   the few places of it written by hand
//!   rt     JavaScript's values, which the port is written in, and how a call crosses (rt/wire.rs, with engine/wire.mjs)
//!   jsnum, jsdate, v8sort   the language's figures, dates and sort, to the bit
//!
//! The boundary (D5): plain exported functions and the crate's own allocate and free, no binding generator. Text crosses as UTF-8 at a
//! pointer and a length the caller wrote into memory it took with `salt_alloc`, and gives back with `salt_free`. An answer is left in
//! one buffer: the call returns its length, and `salt_answer` its address, read before the next call. One loader, engine/wasm.mjs,
//! serves every runtime.

pub mod hand;
pub mod jsdate;
pub mod jsnum;
pub mod port;
pub mod rt;
pub mod v8sort;

#[cfg(feature = "pad")]
#[path = "pad.rs"]
pub mod pad;

use rt::{dates, json, ops, text, wire::alone, V};

/// Memory for the caller to write text into. Zero bytes ask for nothing and get a pointer that is never read.
#[no_mangle]
pub extern "C" fn salt_alloc(len: usize) -> *mut u8 {
    let mut v: Vec<u8> = Vec::with_capacity(len);
    let p = v.as_mut_ptr();
    std::mem::forget(v);
    p
}

/// Gives back what `salt_alloc` handed out, with the same length.
///
/// # Safety
/// `ptr` and `len` must be a pair `salt_alloc` returned and not yet freed.
#[no_mangle]
pub unsafe extern "C" fn salt_free(ptr: *mut u8, len: usize) {
    drop(Vec::from_raw_parts(ptr, 0, len));
}

/* THE LANGUAGE'S OWN FUNCTIONS, EACH ASKED ALONE (R3): the very ones the port runs, held to Node's on any value by tools/jsnum-fuzz.mjs. One
   whose answer is text leaves it where a call's stands and gives its length, or -1 where the language throws. */

/// # Safety
/// `ptr` and `len` must name `len` readable bytes.
unsafe fn word(ptr: *const u8, len: usize) -> V { text::new(if len == 0 { &[] } else { std::slice::from_raw_parts(ptr, len) }) }
#[no_mangle] pub extern "C" fn salt_to_fixed(x: f64, digits: u32) -> i32 { alone(&mut || Some(text::fixed(x, digits as usize))) }
#[no_mangle] pub extern "C" fn salt_fix(x: f64, digits: u32) -> f64 { text::fix(x, digits as usize) }
#[no_mangle] pub extern "C" fn salt_num_text(x: f64) -> i32 { alone(&mut || Some(text::of_number(x))) }
#[no_mangle] pub extern "C" fn salt_round(x: f64) -> f64 { ops::round(x) }
#[no_mangle] pub extern "C" fn salt_max(a: f64, b: f64) -> f64 { ops::max(a, b) }
#[no_mangle] pub extern "C" fn salt_min(a: f64, b: f64) -> f64 { ops::min(a, b) }
#[no_mangle] pub extern "C" fn salt_to_iso(t: f64) -> i32 { alone(&mut || Some(dates::iso(t))) }
/// # Safety
/// `ptr` and `len` must name `len` readable bytes.
#[no_mangle] pub unsafe extern "C" fn salt_text_num(ptr: *const u8, len: usize) -> f64 { let mut x = 0.0; alone(&mut || { x = ops::number(word(ptr, len)); None }); x }
/// # Safety
/// `ptr` and `len` must name `len` readable bytes.
#[no_mangle] pub unsafe extern "C" fn salt_date_parse(ptr: *const u8, len: usize) -> f64 { let mut t = 0.0; alone(&mut || { t = ops::date_parse(word(ptr, len)); None }); t }
/// # Safety
/// both pairs must name readable bytes.
#[no_mangle] pub unsafe extern "C" fn salt_cmp(a: *const u8, al: usize, b: *const u8, bl: usize) -> i32 { let mut c = 0; alone(&mut || { c = text::cmp(word(a, al), word(b, bl)) as i32; None }); c }
/// `JSON.stringify(JSON.parse(text))`: key order and number text for any JSON, a whole book's among them.
/// # Safety
/// `ptr` and `len` must name `len` readable bytes.
#[no_mangle] pub unsafe extern "C" fn salt_json(ptr: *const u8, len: usize) -> i32 { alone(&mut || Some(json::stringify(json::parse(word(ptr, len))))) }
