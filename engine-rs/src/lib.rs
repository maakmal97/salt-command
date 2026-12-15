//! salt_engine: the engine of docs/plan-engine-rust.html, compiled to WebAssembly.
//!
//! The boundary (D5): plain exported functions and the crate's own allocate and free, no binding generator. Text crosses as UTF-8
//! at a pointer and a length the caller wrote into memory it took with `salt_alloc`, and gives back with `salt_free`. A figure
//! crosses as a number. One loader, engine/wasm.mjs, serves every runtime.
//!
//! R0 holds one module: engine/pinned.mjs.

pub mod pinned;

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

/// is_pinned(code): 1 when the code is pinned, 0 when not, -1 when the bytes are not UTF-8 (the loader never sends such).
///
/// # Safety
/// `ptr` and `len` must name `len` readable bytes.
#[no_mangle]
pub unsafe extern "C" fn salt_is_pinned(ptr: *const u8, len: usize) -> i32 {
    let bytes = if len == 0 { &[][..] } else { std::slice::from_raw_parts(ptr, len) };
    match std::str::from_utf8(bytes) {
        Ok(code) => pinned::is_pinned(code) as i32,
        Err(_) => -1,
    }
}
