//! salt_engine: the engine of docs/plan-engine-rust.html, compiled to WebAssembly.
//!
//! The boundary (D5): plain exported functions and the crate's own allocate and free, no binding generator. Text crosses as UTF-8
//! at a pointer and a length the caller wrote into memory it took with `salt_alloc`, and gives back with `salt_free`. A figure
//! crosses as a number. A result that is text is left in one output buffer: the call returns its length (or -1 for none) and
//! `salt_out` its address, read before the next call. One loader, engine/wasm.mjs, serves every runtime.
//!
//! R0: engine/pinned.mjs. R3: the foundations, jsnum, jscmp, jsdate and the value model, switched to nothing: exported here only
//! for tools/jsnum-fuzz.mjs and the round trip of every past book.

pub mod fdlibm;
pub mod group_a;
pub mod js;
pub mod jscmp;
pub mod jsdate;
pub mod jsnum;
pub mod pinned;
pub mod rules;
pub mod v8sort;
pub mod value;

#[cfg(feature = "pad")]
#[path = "pad.rs"]
pub mod pad;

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

unsafe fn text<'a>(ptr: *const u8, len: usize) -> Option<&'a str> {
    let bytes = if len == 0 { &[][..] } else { std::slice::from_raw_parts(ptr, len) };
    std::str::from_utf8(bytes).ok()
}

static mut OUT: Vec<u8> = Vec::new();
fn put(s: Option<String>) -> i32 {
    // SAFETY: the module is single-threaded; OUT is read by the caller before the next call.
    unsafe {
        let out = &mut *std::ptr::addr_of_mut!(OUT);
        out.clear();
        match s { Some(s) => { out.extend_from_slice(s.as_bytes()); out.len() as i32 } None => -1 }
    }
}
/// Where the last text result sits.
#[no_mangle]
pub extern "C" fn salt_out() -> *const u8 { unsafe { (*std::ptr::addr_of!(OUT)).as_ptr() } }

/// is_pinned(code): 1 when the code is pinned, 0 when not, -1 when the bytes are not UTF-8 (the loader never sends such).
///
/// # Safety
/// `ptr` and `len` must name `len` readable bytes.
#[no_mangle]
pub unsafe extern "C" fn salt_is_pinned(ptr: *const u8, len: usize) -> i32 {
    match text(ptr, len) { Some(code) => pinned::is_pinned(code) as i32, None => -1 }
}

/* R3: the foundations, for the fuzz and the round trip only */
#[no_mangle] pub extern "C" fn salt_to_fixed(x: f64, digits: u32) -> i32 { put(Some(jsnum::to_fixed(x, digits))) }
#[no_mangle] pub extern "C" fn salt_to_fixed_exact(x: f64, digits: u32) -> i32 { put(Some(jsnum::to_fixed_exact(x, digits))) }
#[no_mangle] pub extern "C" fn salt_num_text(x: f64) -> i32 { put(Some(jsnum::to_js_string(x))) }
#[no_mangle] pub extern "C" fn salt_round(x: f64) -> f64 { jsnum::round(x) }
#[no_mangle] pub extern "C" fn salt_max(a: f64, b: f64) -> f64 { jsnum::max(a, b) }
#[no_mangle] pub extern "C" fn salt_min(a: f64, b: f64) -> f64 { jsnum::min(a, b) }
#[no_mangle] pub extern "C" fn salt_pow(x: f64, y: f64) -> f64 { jsnum::pow(x, y) }
#[no_mangle] pub extern "C" fn salt_log(x: f64) -> f64 { jsnum::log(x) }
/// # Safety
/// `ptr` and `len` must name `len` readable bytes.
#[no_mangle] pub unsafe extern "C" fn salt_text_num(ptr: *const u8, len: usize) -> f64 { text(ptr, len).map(jsnum::from_js_str).unwrap_or(f64::NAN) }
/// Date.parse: the time value, NaN, or -Infinity for text only V8's legacy parser reads (never a time value Date.parse gives).
/// # Safety
/// `ptr` and `len` must name `len` readable bytes.
#[no_mangle] pub unsafe extern "C" fn salt_date_parse(ptr: *const u8, len: usize, local_offset_min: i32) -> f64 {
    text(ptr, len).and_then(|s| jsdate::parse(s, local_offset_min as i64)).unwrap_or(f64::NEG_INFINITY)
}
#[no_mangle] pub extern "C" fn salt_to_iso(t: f64) -> i32 { put(jsdate::to_iso(t)) }
/// # Safety
/// both pairs must name readable bytes.
#[no_mangle] pub unsafe extern "C" fn salt_cmp(a: *const u8, al: usize, b: *const u8, bl: usize) -> i32 {
    match (text(a, al), text(b, bl)) { (Some(x), Some(y)) => jscmp::cmp_utf16(x, y) as i32, _ => 2 }
}
/// JSON.stringify(JSON.parse(text)) by the value model: key order and number text for any JSON, not only a book. -1 if refused.
/// # Safety
/// `ptr` and `len` must name `len` readable bytes.
#[no_mangle] pub unsafe extern "C" fn salt_json(ptr: *const u8, len: usize) -> i32 {
    put(text(ptr, len).and_then(|s| value::parse(s).ok()).map(|v| value::stringify(&v, 0)))
}
/// The book's file read and written again: the round trip of R3. -1 when the text is not a book this model reads.
/// # Safety
/// `ptr` and `len` must name `len` readable bytes.
#[no_mangle] pub unsafe extern "C" fn salt_render_book(ptr: *const u8, len: usize) -> i32 {
    put(text(ptr, len).and_then(|s| value::parse(s).ok()).and_then(|v| value::render_book(&v)))
}

/// R5, group A: a call by name, its arguments a JSON array (an undefined one on the wire as {"\u0000u": 1}). Answers the JSON text of
/// {"r": result} or {"t": a TypeError's text}. -1 when the text is not JSON this model reads.
/// # Safety
/// both pairs must name readable bytes.
#[no_mangle] pub unsafe extern "C" fn salt_call(np: *const u8, nl: usize, ap: *const u8, al: usize) -> i32 {
    let (name, args) = match (text(np, nl), text(ap, al)) { (Some(n), Some(a)) => (n, a), _ => return put(None) };
    let v = match value::parse(args) { Ok(v) => value::from_wire(v), Err(_) => return put(None) };
    /* the list is taken, not copied: a collection of sales crosses once */
    let list = match v { value::Value::Obj(mut o) => o.take("a"), _ => return put(None) };
    let list = match list { Some(value::Value::Arr(a)) => a, _ => return put(None) };
    let args: Vec<Option<value::Value>> = list.into_iter().map(|x| if x == value::Value::Undef { None } else { Some(x) }).collect();
    put(Some(value::stringify(&value::to_wire(group_a::call(name, args)), 0)))
}

/// R5: the pricing rule tables as the crate carries them, written back by the value model (key order and number text kept).
#[no_mangle] pub extern "C" fn salt_rules() -> i32 { put(Some(value::stringify(&rules::tables(), 0))) }
