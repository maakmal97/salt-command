//! rt: JavaScript's values, for the engine's modules as tools/rustgen.mjs writes them in Rust.
//!
//! The engine is written in JavaScript's own terms: a row is an object any key of which may be absent, a figure may be a number or its
//! text, `a || b` picks a value and `+x` reads one. Its Rust has to answer byte for byte what it answers today, in every branch, the ones
//! no test reaches included. So the port keeps the language's values rather than restating each row as a struct: `V` is one value, sixty-
//! four bits, copied like a number, and this module is what the language does to one. Where the translator can prove a figure is a
//! number, a yes/no, it is a plain `f64` or `bool` in the Rust and none of this runs.
//!
//!   heap     the memory of one call
//!   atoms    interned text: every key, and every word the code names
//!   text     strings, and numbers as text
//!   forms    what the engine is written in: an object, a list and a text as they are laid out, and what is asked of a value as its own
//!   objects  objects, their keys in the language's order
//!   arrays   arrays and their methods
//!   sets     Set, Map and WeakMap
//!   dates    Date
//!   settle   a function's answer moved down when it returns, and what it made on the way given back
//!   names    what the language itself answers to on each kind of value
//!   regex    the engine's sixty-three patterns
//!   json     JSON.parse and JSON.stringify
//!   host     what only the runtime can answer: the clock, Math.pow and Math.log, a legacy date, Unicode's tables, and try/catch
//!   hold     how a call crosses, and what its caller lets stand here between calls

#![allow(clippy::missing_safety_doc, static_mut_refs)]

pub mod arrays;
pub mod atoms;
pub mod dates;
pub mod forms;
pub mod funcs;
pub mod heap;
pub mod hold;
pub mod host;
pub mod json;
pub mod names;
pub mod objects;
pub mod ops;
pub mod regex;
pub mod sets;
pub mod settle;
pub mod text;
pub mod words;

pub use atoms::K;
pub(crate) use crate::s;
pub use heap::{stays, tidy, Region};
pub use forms::{add, fill, Table};
pub use ops::*;
use heap::Addr;

/// One value. A number is its own bits. Everything else sits in the top of the negative quiet NaNs, where no arithmetic ever lands
/// (a NaN the machine makes is 0x7FF8 or 0xFFF8, both numbers here): sixteen bits of tag, then a number's worth of what it names.
#[derive(Clone, Copy, PartialEq, Eq)]
#[repr(transparent)]
pub struct V(pub u64);

pub const T_WORD: u32 = 0xFFF9;   // undefined, null, false, true
pub const T_ATOM: u32 = 0xFFFA;   // interned text
pub const T_TEXT: u32 = 0xFFFB;   // text made by the call
pub const T_ARR: u32 = 0xFFFC;
pub const T_OBJ: u32 = 0xFFFD;
pub const T_MORE: u32 = 0xFFFE;   // a Date, Set, Map or function: its first word says which

const fn word(n: u64) -> V { V((T_WORD as u64) << 48 | n) }
pub const UNDEF: V = word(0);
pub const NULL: V = word(1);
pub const FALSE: V = word(2);
pub const TRUE: V = word(3);
/// The empty text: atom 0.
pub const EMPTY: V = V((T_ATOM as u64) << 48);
/// NaN as a figure, and as a value.
pub const NAN: f64 = f64::NAN;
pub const NOT_A_NUMBER: V = V(0x7FF8_0000_0000_0000);
const FIRST_TAG: u64 = (T_WORD as u64) << 48;
const FIRST_HEAP: u64 = (T_TEXT as u64) << 48;

impl V {
    #[inline(always)] pub const fn heap(tag: u32, a: Addr) -> V { V((tag as u64) << 48 | a as u64) }
    #[inline(always)] pub const fn atom(id: u32) -> V { V((T_ATOM as u64) << 48 | id as u64) }
    #[inline(always)] pub const fn num(x: f64) -> V { V(x.to_bits()) }
    #[inline(always)] pub fn bool(b: bool) -> V { V(FALSE.0 | b as u64) }
    /// The tag, or 0xFFF8 and below for a number.
    #[inline(always)] pub const fn tag(self) -> u32 { (self.0 >> 48) as u32 }
    #[inline(always)] pub const fn addr(self) -> Addr { self.0 as u32 }
    #[inline(always)] pub const fn on_heap(self) -> bool { self.0 >= FIRST_HEAP }
    #[inline(always)] pub const fn is_num(self) -> bool { self.0 < FIRST_TAG }
    #[inline(always)] pub const fn is_undef(self) -> bool { self.0 == UNDEF.0 }
    #[inline(always)] pub const fn is_null(self) -> bool { self.0 == NULL.0 }
    /// `x == null`
    #[inline(always)] pub const fn nil(self) -> bool { self.0 | 1 == NULL.0 }
    #[inline(always)] pub const fn is_bool(self) -> bool { self.0 | 1 == TRUE.0 }
    #[inline(always)] pub const fn is_text(self) -> bool { let t = self.tag(); t == T_ATOM || t == T_TEXT }
    /// `Array.isArray(x)`
    #[inline(always)] pub const fn is_arr(self) -> bool { self.tag() == T_ARR }
    #[inline(always)] pub const fn is_plain(self) -> bool { self.tag() == T_OBJ }
    /// What a T_MORE value is.
    #[inline] pub fn kind(self) -> u32 { if self.tag() == T_MORE { unsafe { *heap::at::<u32>(self.addr()) } } else { 0 } }
    #[inline(always)] pub fn f(self) -> f64 { f64::from_bits(self.0) }

    /// ToNumber: `+x`, and an operand of arithmetic.
    #[inline] pub fn n(self) -> f64 { if self.is_num() { self.f() } else { ops::number(self) } }
    /// ToBoolean.
    #[inline(never)] pub fn t(self) -> bool {
        if self.is_num() { let x = self.f(); return !(x == 0.0 || x != x); }
        /* undefined, null and false are the three words under true; "" is atom 0; everything else is true */
        self.0 >= TRUE.0 && self.0 != EMPTY.0
    }
    /// ToString.
    #[inline] pub fn text(self) -> V { if self.is_text() { self } else { ops::string(self) } }
    /// `x.k`
    #[inline(always)] pub fn get(self, k: K) -> V { objects::get(self, k) }
    /// `x === word`, the word being one the code itself names.
    #[inline] pub fn is(self, w: V) -> bool { self.0 == w.0 || (self.tag() == T_TEXT && text::eq(self, w)) }
}

/// What the translator knows about a figure is its Rust type; this is any of them as a value again.
pub trait ToV { fn v(self) -> V; }
impl ToV for V { #[inline(always)] fn v(self) -> V { self } }
impl ToV for f64 { #[inline(always)] fn v(self) -> V { V::num(self) } }
impl ToV for bool { #[inline(always)] fn v(self) -> V { V::bool(self) } }

/// A word the code names, as a value: `s!("paid")`. One that is not in words.rs does not compile.
#[macro_export]
macro_rules! s { ($w:expr) => {{ const A: $crate::rt::V = $crate::rt::V::atom($crate::rt::atoms::word($w)); A }}; }
/// A key that is not a Rust name: `key!("0.5")`.
#[macro_export]
macro_rules! key { ($w:expr) => {{ const A: $crate::rt::K = $crate::rt::K($crate::rt::atoms::word($w)); A }}; }

/// The module's start: the words, and what the modules hold for good.
pub fn start() {
    static mut UP: bool = false;
    unsafe { if UP { return; } UP = true; }
    /* for the bench only: what the port's own fault says */
    #[cfg(all(feature = "loud", not(test)))]
    std::panic::set_hook(Box::new(|i| { let t = host::thrown(); t.clear(); t.extend_from_slice(i.to_string().as_bytes()); }));
    atoms::start();
    crate::port::start();
    host::fix();
}
