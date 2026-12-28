//! Functions held as values: the few the engine passes about, and one handed in from outside (a caller's `nextRid`), which is called
//! back through the host. Every other function of the engine is a Rust function or closure and never becomes a value.

use super::heap::{alloc, at};
use super::*;

pub const FUNC: u32 = 4;
#[repr(C)]
struct F { kind: u32, no: u32, outside: u32, pad: u32 }   // `outside`: 1 where it is the caller's, and `no` the caller's number for it
type Body = Box<dyn Fn(&[V]) -> V>;
static mut MADE: Vec<Body> = Vec::new();

/// A function of the engine's as a value.
pub fn new(f: Body) -> V {
    let a = alloc(16);
    unsafe { *at::<F>(a) = F { kind: FUNC, no: MADE.len() as u32, outside: 0, pad: 0 }; MADE.push(f); }
    V::heap(T_MORE, a)
}
/// A function of the caller's, by the number the caller gave it.
pub fn outside(no: u32) -> V { let a = alloc(16); unsafe { *at::<F>(a) = F { kind: FUNC, no, outside: 1, pad: 0 }; } V::heap(T_MORE, a) }
pub fn is(x: V) -> bool { x.kind() == FUNC }
/// `f(a, b)`
#[inline(never)]
pub fn call(f: V, args: &[V]) -> V {
    if !is(f) { ops::fail_type(&[&ops::said(ops::type_of(f)), " is not a function"]); }
    let h = unsafe { &*at::<F>(f.addr()) };
    if h.outside == 1 { return hold::call_out(h.no, args); }
    let body: *const Body = unsafe { &MADE[h.no as usize] };
    unsafe { (*body)(args) }
}
/// How many were made, and back to that many: the call's end lets go of what the call made.
pub fn count() -> usize { unsafe { MADE.len() } }
pub fn truncate(n: usize) { unsafe { MADE.truncate(n); } }
/// Whether it is the caller's, known by its number and holding nothing of the arena's (sweep.rs).
#[cfg(feature = "page")]
pub fn theirs(x: V) -> bool { is(x) && unsafe { (*at::<F>(x.addr())).outside == 1 } }
#[cfg(feature = "page")]
pub const HEAD: u32 = 16;
