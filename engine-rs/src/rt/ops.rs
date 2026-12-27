//! The language's operators and the small library the engine calls, on values and on plain figures.

use super::*;
use crate::{jsnum, jsdate};
use host::fail;
use std::cmp::Ordering;

pub use text::{fix, fixed};

/* ---- reading one value as another ---- */

#[inline(never)]
pub fn number(v: V) -> f64 {
    match v.tag() {
        T_WORD => match v.0 & 3 { 0 => f64::NAN, 3 => 1.0, _ => 0.0 },
        T_ATOM | T_TEXT => text::to_number(v),
        T_MORE if v.kind() == dates::DATE => dates::time(v),
        T_ARR | T_OBJ | T_MORE => text::to_number(string(v)),
        _ => v.f(),
    }
}
#[inline(never)]
pub fn string(v: V) -> V {
    match v.tag() {
        T_WORD => match v.0 & 3 { 0 => s!("undefined"), 1 => s!("null"), 2 => s!("false"), _ => s!("true") },
        T_ATOM | T_TEXT => v,
        T_ARR => arrays::join(v, s!(",")),
        /* an object that holds a key of its own by either name is asked by it, and what the name holds is no function */
        T_OBJ => if objects::has(v, K(atoms::word("toString"))) || objects::has(v, K(atoms::word("valueOf"))) { host::not_carried(&["an object's own word for itself"]) } else { s!("[object Object]") },
        T_MORE => match v.kind() { dates::DATE => dates::said(v), sets::SET => s!("[object Set]"), sets::MAP => s!("[object Map]"), _ => host::not_carried(&["a function's own text"]) },
        _ => text::of_number(v.f()),
    }
}
/// `typeof x`
pub fn type_of(v: V) -> V {
    match v.tag() {
        T_WORD => match v.0 & 3 { 0 => s!("undefined"), 1 => s!("object"), _ => s!("boolean") },
        T_ATOM | T_TEXT => s!("string"),
        T_ARR | T_OBJ => s!("object"),
        T_MORE => if v.kind() == funcs::FUNC { s!("function") } else { s!("object") },
        _ => s!("number"),
    }
}
/// `typeof x === "object"`: null too.
pub fn is_object(v: V) -> bool { v.is_null() || (v.tag() >= T_ARR && v.kind() != funcs::FUNC) }
/// `x || 0` for a figure.
#[inline(always)] pub fn or0(x: f64) -> f64 { if x > 0.0 || x < 0.0 { x } else { 0.0 } }
/// ToBoolean of a figure.
#[inline(always)] pub fn t(x: f64) -> bool { !(x == 0.0 || x != x) }

/// A yes or no as a figure.
#[inline(always)] pub fn nb(b: bool) -> f64 { b as u8 as f64 }

/* ---- `||`, `&&`, `??`, and a value that may not be there ---- */

/// `a || b`
#[inline(always)] pub fn or(a: V, b: impl FnOnce() -> V) -> V { if a.t() { a } else { b() } }
/// `a && b`
#[inline(always)] pub fn and(a: V, b: impl FnOnce() -> V) -> V { if a.t() { b() } else { a } }
/// `a ?? b`
#[inline(always)] pub fn nn(a: V, b: impl FnOnce() -> V) -> V { if a.nil() { b() } else { a } }
/// `a || b`, both figures
#[inline(always)] pub fn or_n(a: f64, b: impl FnOnce() -> f64) -> f64 { if t(a) { a } else { b() } }
/// `+(a || b)`, `b` a figure
#[inline(always)] pub fn n_or(a: V, b: impl FnOnce() -> f64) -> f64 { if a.t() { a.n() } else { b() } }
/// `+(a || 0)`
#[inline] pub fn n_or0(a: V) -> f64 { if a.is_num() { or0(a.f()) } else if a.t() { a.n() } else { 0.0 } }
/// `a && b`, both figures
#[inline(always)] pub fn and_n(a: f64, b: impl FnOnce() -> f64) -> f64 { if t(a) { b() } else { a } }
/// `+(a && b)`, `b` a figure
#[inline(always)] pub fn n_and(a: V, b: impl FnOnce() -> f64) -> f64 { if a.t() { b() } else { a.n() } }
/// A parameter's or a pattern's default: `(a = b)`
#[inline(always)] pub fn given(a: V, b: impl FnOnce() -> V) -> V { if a.is_undef() { b() } else { a } }
/// What a caller gave in a place, or nothing.
#[inline(always)] pub fn arg(a: &[V], i: usize) -> V { if i < a.len() { a[i] } else { UNDEF } }
/// A function that may not have been handed in, about to be called.
pub fn called<F: ?Sized>(f: Option<&F>) -> &F { match f { Some(f) => f, None => fail_type(&["a function not given is not a function"]) } }
/// `const [a, b] = x`: the element at `i` of anything the language can walk
pub fn item(x: V, i: u32) -> V {
    if x.is_arr() { return arrays::at(x, i); }
    let mut it = arrays::Iter::of(x);
    let mut v = UNDEF;
    for _ in 0..=i { match it.step() { Some(y) => v = y, None => return UNDEF } }
    v
}
/// A figure's own method asked of any value: it is one, or there is no such method.
#[inline(always)] pub fn figure(v: V, name: K) -> f64 { if v.is_num() { v.f() } else { no_call(v, name) } }
/// A text's own method asked of any value.
#[inline(always)] pub fn own(v: V, name: K) -> V { if v.is_text() { v } else { no_call(v, name) } }
/// The decimals `toFixed` is asked for.
pub fn places(d: f64) -> usize { let d = if d != d { 0.0 } else { d.trunc() }; if !(0.0..=100.0).contains(&d) { fail("\u{2}toFixed() digits argument must be between 0 and 100"); } d as usize }
/// The second place of `slice`: not given is the end.
pub fn end(v: V) -> f64 { if v.is_undef() { f64::INFINITY } else { v.n() } }

/* ---- operators ---- */

/// `a === b`, `b` a figure
#[inline(always)] pub fn is_n(a: V, b: f64) -> bool { a.is_num() && a.f() == b }
/// `a === b`, `a` a figure
#[inline(always)] pub fn n_is(a: f64, b: V) -> bool { b.is_num() && a == b.f() }

/// `a === b`
#[inline(never)]
pub fn same(a: V, b: V) -> bool {
    if a.is_num() && b.is_num() { return a.f() == b.f(); }
    a.0 == b.0 || (a.is_text() && b.is_text() && text::eq(a, b))
}
/// `a == b`
pub fn alike(a: V, b: V) -> bool {
    if a.nil() || b.nil() { return a.nil() && b.nil(); }
    let kind = |v: V| if v.is_num() { 0 } else if v.is_text() { 1 } else if v.is_bool() { 2 } else { 3 };
    let (x, y) = (kind(a), kind(b));
    if x == y { return same(a, b); }
    if x == 3 { return alike(prim(a, false), b); }
    if y == 3 { return alike(a, prim(b, false)); }
    a.n() == b.n()
}
/* ToPrimitive: a Date asked for no kind in particular answers its text, asked for a number its time; any other object its text */
fn prim(v: V, number: bool) -> V {
    if v.tag() < T_ARR || v.is_num() { return v; }
    if number && v.kind() == dates::DATE { return V::num(dates::time(v)); }
    string(v)
}
/// `a + b`
#[inline(never)]
pub fn add(a: V, b: V) -> V {
    if a.is_num() && b.is_num() { return V::num(a.f() + b.f()); }
    let (a, b) = (prim(a, false), prim(b, false));
    if a.is_text() || b.is_text() { return text::cat(&[a, b]); }
    V::num(a.n() + b.n())
}
/* the abstract relational comparison: None where either reads as NaN */
#[inline(never)]
fn order(a: V, b: V) -> Option<Ordering> {
    let (a, b) = (prim(a, true), prim(b, true));
    if a.is_text() && b.is_text() { return Some(text::cmp(a, b)); }
    a.n().partial_cmp(&b.n())
}
#[inline] pub fn lt(a: V, b: V) -> bool { if a.is_num() && b.is_num() { a.f() < b.f() } else { order(a, b) == Some(Ordering::Less) } }
#[inline] pub fn gt(a: V, b: V) -> bool { if a.is_num() && b.is_num() { a.f() > b.f() } else { order(a, b) == Some(Ordering::Greater) } }
#[inline] pub fn le(a: V, b: V) -> bool { if a.is_num() && b.is_num() { a.f() <= b.f() } else { matches!(order(a, b), Some(Ordering::Less | Ordering::Equal)) } }
#[inline] pub fn ge(a: V, b: V) -> bool { if a.is_num() && b.is_num() { a.f() >= b.f() } else { matches!(order(a, b), Some(Ordering::Greater | Ordering::Equal)) } }
/// `a % b`
pub fn rem(a: f64, b: f64) -> f64 { a % b }
/// ToInt32, for `>>`
pub fn int32(x: f64) -> i32 { if !x.is_finite() { return 0; } (x.trunc() % 4_294_967_296.0) as i64 as i32 }
/// `k in o`
pub fn is_in(k: V, o: V) -> bool {
    if o.is_text() || !o.on_heap() { fail_type(&["Cannot use 'in' operator to search for '", &said(k), "' in ", &said(o)]); }
    let k = key_of(k);
    /* its own, or one the language gives it */
    objects::has(o, k) || objects::inborn(k) || names::theirs(o, k) || (k == words::k::size && matches!(o.kind(), sets::SET | sets::MAP))
}
pub fn said(v: V) -> String { String::from_utf8_lossy(text::bytes(v.text())).into_owned() }
#[cold]
pub fn fail_type(parts: &[&str]) -> ! { fail(&(String::from("\u{1}") + &parts.concat())) }

/* ---- reading and writing what a value holds ---- */

/// `x[k]` for any key.
#[inline(never)]
pub fn at(x: V, k: V) -> V {
    if k.is_num() {
        let i = k.f();
        if x.tag() == T_ARR { let n = i as u32; if n as f64 == i { return arrays::at(x, n); } }
        if x.is_text() { let n = i as u32; if n as f64 == i && n < text::units(x) { return text::cut(x, n, n + 1); } return UNDEF; }
    }
    if x.tag() == T_OBJ { return objects::get(x, key_of(k)); }
    if x.nil() { no_read(x, k); }
    objects::get(x, key_of(k))
}
/// `x[i]` for a figure
#[inline]
pub fn nth(x: V, i: f64) -> V { if x.tag() == T_ARR { let n = i as u32; if n as f64 == i { return arrays::at(x, n); } } at(x, V::num(i)) }
/// The key a value names: `o[k]`.
#[inline]
pub fn key_of(k: V) -> K { K(text::atom_of(k.text())) }
/// `x[k] = v`
#[inline(never)]
pub fn put(x: V, k: V, v: V) {
    if x.tag() == T_ARR && k.is_num() { let i = k.f(); let n = i as u32; if n as f64 == i { arrays::set(x, n, v); return; } }
    if x.nil() { no_way(x, k, "set", "setting"); }
    objects::set(x, key_of(k), v);
}
/// `delete x[k]`
pub fn drop_key(x: V, k: K) {
    if x.nil() { fail_type(&["Cannot convert undefined or null to object"]); }
    if x.tag() == T_OBJ { return objects::remove(x, k); }
    if objects::has(x, k) { if x.is_arr() && k != words::k::length { host::not_carried(&["a list with a hole"]) } fail_type(&["Cannot delete property '", &said(V::atom(k.0)), "' of ", &said(x)]) }
}
#[cold]
#[inline(never)]
pub fn no_read(x: V, k: V) -> ! { no_way(x, k, "read", "reading") }
#[cold]
#[inline(never)]
fn no_way(x: V, k: V, does: &str, doing: &str) -> ! {
    /* the runtime names a key that is an object by its kind, and says nothing of one that is a list or a Date */
    let key = match k.tag() {
        T_ARR => None,
        T_OBJ => Some("#<Object>".to_string()),
        T_MORE => match k.kind() { dates::DATE => None, sets::SET => Some("#<Set>".to_string()), sets::MAP => Some("#<Map>".to_string()), _ => Some(said(k)) },
        _ => Some(said(k)),
    };
    let named = key.map_or(String::new(), |k| [" (", doing, " '", &k, "')"].concat());
    fail_type(&["Cannot ", does, " properties of ", &said(x), &named])
}
#[cold]
#[inline(never)]
pub fn no_call(x: V, k: K) -> ! { let k = V::atom(k.0); if x.nil() { no_read(x, k) } fail_type(&[&said(k), " is not a function"]) }
#[cold]
#[inline(never)]
pub fn no_iter(x: V) -> ! { fail_type(&[&said(type_of(x)), " is not iterable"]) }
/// What a method is asked of, where what it is given has still to be worked out: nothing has no methods, and says so first.
#[inline(always)]
pub fn on(x: V, k: K) -> V { if x.nil() { no_read(x, V::atom(k.0)) } x }
/// `const {a} = x` where x may be nothing.
pub fn must(x: V, k: K) -> V { if x.nil() { fail_type(&["Cannot destructure property '", &said(V::atom(k.0)), "' of ", &said(x), " as it is ", &said(x), "."]); } x }

/* ---- Math ---- */

pub use jsnum::round;
#[inline(always)] pub fn abs(x: f64) -> f64 { x.abs() }
#[inline(always)] pub fn floor(x: f64) -> f64 { x.floor() }
#[inline(always)] pub fn ceil(x: f64) -> f64 { x.ceil() }
#[inline(always)] pub fn sqrt(x: f64) -> f64 { x.sqrt() }
/* NaN if either is, and -0 below +0: `a + b` is both where the two are zeros or one is no number */
#[inline] pub fn max(a: f64, b: f64) -> f64 { if a > b { a } else if b > a || (a == b && a != 0.0) { b } else { a + b } }
#[inline] pub fn min(a: f64, b: f64) -> f64 { if a < b { a } else if b < a || (a == b && a != 0.0) { b } else { -(-a - b) } }
/// `Math.max(...list)`
pub fn max_of(list: V) -> f64 { let mut m = f64::NEG_INFINITY; for i in 0..arrays::len_of(list) { m = max(m, arrays::at(list, i).n()); } m }
/// `Math.min(...list)`
pub fn min_of(list: V) -> f64 { let mut m = f64::INFINITY; for i in 0..arrays::len_of(list) { m = min(m, arrays::at(list, i).n()); } m }
pub use host::{log, pow};

/* ---- Number, Date.parse ---- */

/// `Number.isFinite(x)`
#[inline] pub fn finite(v: V) -> bool { v.is_num() && v.f().is_finite() }
/// `Number.isInteger(x)`
pub fn whole(v: V) -> bool { finite(v) && v.f().trunc() == v.f() }
/// `Number.isSafeInteger(x)`
pub fn safe_whole(v: V) -> bool { whole(v) && v.f().abs() <= 9_007_199_254_740_991.0 }
/// `Date.parse(x)`
#[inline(never)]
pub fn date_parse(v: V) -> f64 {
    let v = v.text();
    let b = text::bytes(v);
    /* the two forms the book holds: a day, and an instant in UTC. Any other text is the runtime's to read: its zone, its own legacy forms */
    if ((b.len() == 10 && b[4] == b'-') || b.last() == Some(&b'Z')) && b.is_ascii() {
        if let Some(t) = std::str::from_utf8(b).ok().and_then(|s| jsdate::parse(s, 0)) { return t; }
    }
    host::date_parse(v)
}

/// `Object.is`-free equality of Set, Map and includes: NaN is itself, and -0 is 0.
#[inline] pub fn zero_same(a: V, b: V) -> bool { same(a, b) || (a.is_num() && b.is_num() && a.f() != a.f() && b.f() != b.f()) }

/// The parts one after another as text: a template, or a chain of `+` whose text side is known.
#[inline] pub fn cat(parts: &[V]) -> V { text::cat(parts) }
#[inline] pub fn is_cat(x: V, parts: &[V]) -> bool { text::is_cat(x, parts) }
