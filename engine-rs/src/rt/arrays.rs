//! Arrays, and the methods the engine calls on one. A method whose receiver may as well be text (slice, includes, indexOf, concat)
//! asks which it was given. A callback is told the element and its place; the elements are read as the walk reaches them, up to the
//! length the walk began with, as the language reads them.

use super::heap::{alloc, at as ptr, barrier, pin, who, Addr};
use super::*;
use crate::v8sort;

#[repr(C)]
pub struct Arr { data: Addr, len: u32, cap: u32, pub no: u32 }
pub const HEAD: u32 = 16;
/// Where a list's elements stand, for how many there is room, and whether that is behind its own header.
pub fn laid(x: V) -> (Addr, u32, bool) { let a = arr(x); (a.data, a.cap, a.data == x.addr() + HEAD) }
/// Its elements and where they stand, rewritten before it is moved (settle.rs).
pub fn settle(x: V, to: &dyn Fn(V) -> V, at: &dyn Fn(Addr) -> Addr) { for i in 0..len(x) { unsafe { *cell(x, i) = to(*cell(x, i)); } } arr(x).data = at(arr(x).data); }

#[inline(always)] pub fn arr(x: V) -> &'static mut Arr { unsafe { &mut *ptr::<Arr>(x.addr()) } }
#[inline(always)] fn cell(x: V, i: u32) -> *mut V { unsafe { ptr::<V>(arr(x).data).add(i as usize) } }

/* a list longer than this is no list of the engine's: its bytes would not be counted right, so it is not made */
const MOST: u32 = 1 << 26;
#[cold]
#[inline(never)]
fn too_long() -> ! { host::not_carried(&["a list longer than the engine holds"]) }
/* a place left out on the way to a later one is a hole, which the language tells from undefined */
#[cold]
#[inline(never)]
fn hole() -> ! { host::not_carried(&["a list with a hole"]) }

/// An empty array with room for `cap`.
#[inline(never)]
pub fn new(cap: u32) -> V {
    if cap > MOST { too_long(); }
    let a = alloc(HEAD + cap * 8);
    unsafe { *ptr::<Arr>(a) = Arr { data: a + HEAD, len: 0, cap, no: 0 }; }
    V::heap(T_ARR, a)
}
/// `[a, b, c]`
#[inline(never)]
pub fn of(items: &[V]) -> V {
    let v = new(items.len() as u32);
    unsafe { std::ptr::copy_nonoverlapping(items.as_ptr(), cell(v, 0), items.len()); }
    arr(v).len = items.len() as u32;
    v
}
#[inline(always)] pub fn len(x: V) -> u32 { arr(x).len }
/// The length of what is spread over a call's arguments: a list.
pub fn len_of(x: V) -> u32 { if x.tag() == T_ARR { len(x) } else if x.is_text() || (x.tag() == T_MORE && x.kind() != dates::DATE) { host::not_carried(&["a spread of what is no list"]) } else { ops::no_iter(x) } }
#[inline(always)] pub fn at(x: V, i: u32) -> V { if i < len(x) { unsafe { *cell(x, i) } } else { UNDEF } }
/// The elements as they stand now. The slice is good until the array next grows.
pub fn items(x: V) -> &'static [V] { unsafe { std::slice::from_raw_parts(cell(x, 0), len(x) as usize) } }
#[inline(never)]
fn grow(x: V, want: u32) {
    let a = arr(x);
    if want > MOST { too_long(); }
    let cap = want.max(a.cap * 2).max(4);
    let data = alloc(cap * 8);
    pin(who(T_ARR, x.addr()), data);
    unsafe { std::ptr::copy_nonoverlapping(ptr::<V>(a.data), ptr::<V>(data), a.len as usize); }
    a.data = data;
    a.cap = cap;
}
#[inline(always)] fn touched(x: V) { let a = arr(x); if a.no != 0 { hold::touched(&mut a.no, x); } }
#[inline(never)]
pub fn push(x: V, v: V) {
    let n = len(x);
    if n == arr(x).cap { grow(x, n + 1); }
    touched(x);
    barrier(who(T_ARR, x.addr()), v);
    unsafe { *cell(x, n) = v; }
    arr(x).len = n + 1;
}
/// `x[i] = v`
pub fn set(x: V, i: u32, v: V) {
    if i >= len(x) { if i > len(x) { hole(); } return push(x, v); }
    touched(x);
    barrier(who(T_ARR, x.addr()), v);
    unsafe { *cell(x, i) = v; }
}
/// `x.length = n`
pub fn truncate(x: V, n: f64) {
    if !((0.0..=u32::MAX as f64).contains(&n) && n.trunc() == n) { host::fail("\u{2}Invalid array length"); }
    if n > len(x) as f64 { hole(); }
    if n < len(x) as f64 { touched(x); arr(x).len = n as u32; }
}

/* ---- the methods ---- */

#[inline] fn list(x: V, name: K) -> V { if x.tag() != T_ARR { ops::no_call(x, name); } x }
use super::words::k;

/// `x.push(v)`: the new length
pub fn push_to(x: V, v: V) -> f64 { push(list(x, k::push), v); len(x) as f64 }
/// `x.push(...list)`
pub fn push_from(x: V, list_: V) -> f64 { extend(list(x, k::push), list_); len(x) as f64 }
/// `x.push(a, b)`
pub fn push_all(x: V, vs: &[V]) -> f64 { list(x, k::push); for v in vs { push(x, *v); } len(x) as f64 }
/// `[...x]`
pub fn listed(x: V) -> V { let v = new(if x.is_arr() { len(x) } else { 4 }); extend(v, x); v }
/// `x.length` of what is known to be a list
#[inline(always)] pub fn length(x: V) -> f64 { if x.is_arr() { len(x) as f64 } else { x.get(k::length).n() } }
pub fn pop(x: V) -> V { list(x, k::pop); let n = len(x); if n == 0 { return UNDEF; } touched(x); let v = at(x, n - 1); arr(x).len = n - 1; v }
pub fn shift(x: V) -> V { list(x, k::shift); if len(x) == 0 { return UNDEF; } let v = at(x, 0); splice(x, 0.0, 1.0, &[]); v }
/// Every element with its place, in order.
pub fn each(x: V, f: &dyn Fn(V, f64)) { if x.tag() == T_ARR { let n = len(x); let mut i = 0; while i < n && i < len(x) { f(at(x, i), i as f64); i += 1; } } else { iterate(x, &|v| { f(v, 0.0); true }); } }
/// `x.forEach((v) => ...)`: a Set and a Map have one of their own, which tells the value first
#[inline(never)]
pub fn for_each(x: V, f: &dyn Fn(V, f64)) {
    if matches!(x.kind(), sets::SET | sets::MAP) { let map = x.kind() == sets::MAP; return sets::each(x, &|key, v| f(if map { v } else { key }, f64::NAN)); }
    each(list(x, k::forEach), f)
}
/// `x.forEach((v, i) => ...)`: `i` is a list's place. What a Set or a Map tells there is its key, which this callback has no room for
#[inline(never)]
pub fn for_each_placed(x: V, f: &dyn Fn(V, f64)) {
    if matches!(x.kind(), sets::SET | sets::MAP) { host::not_carried(&["a Set's or a Map's own forEach, by its key"]); }
    each(list(x, k::forEach), f)
}
#[inline(never)]
pub fn map(x: V, f: &dyn Fn(V, f64) -> V) -> V {
    let n = len(list(x, k::map));
    let out = new(n);
    let mut i = 0;
    while i < n { let v = if i < len(x) { f(at(x, i), i as f64) } else { UNDEF }; push(out, v); i += 1; }
    out
}
#[inline(never)]
pub fn filter(x: V, f: &dyn Fn(V, f64) -> bool) -> V {
    let n = len(list(x, k::filter));
    let out = new(if n < 16 { n } else { 16 });
    let mut i = 0;
    while i < n && i < len(x) { let v = at(x, i); if f(v, i as f64) { push(out, v); } i += 1; }
    out
}
#[inline(never)]
fn first(x: V, want: bool, f: &dyn Fn(V, f64) -> bool) -> Option<u32> {
    let n = len(x);
    let mut i = 0;
    /* a place gone since the walk began (the callback cut the list short) is not asked about */
    while i < n.min(len(x)) { let v = at(x, i); if f(v, i as f64) == want { return Some(i); } i += 1; }
    None
}
pub fn some(x: V, f: &dyn Fn(V, f64) -> bool) -> bool { first(list(x, k::some), true, f).is_some() }
pub fn every(x: V, f: &dyn Fn(V, f64) -> bool) -> bool { first(list(x, k::every), false, f).is_none() }
#[inline(never)]
pub fn find(x: V, f: &dyn Fn(V, f64) -> bool) -> V {
    let n = len(list(x, k::find));
    let mut i = 0;
    while i < n { let v = at(x, i); if f(v, i as f64) { return v; } i += 1; }
    UNDEF
}
pub fn find_index(x: V, f: &dyn Fn(V, f64) -> bool) -> f64 { first(list(x, k::findIndex), true, f).map_or(-1.0, |i| i as f64) }
#[inline(never)]
pub fn reduce(x: V, f: &dyn Fn(V, V, f64) -> V, start: V) -> V {
    let n = len(list(x, k::reduce));
    let (mut a, mut i) = (start, 0);
    while i < n && i < len(x) { a = f(a, at(x, i), i as f64); i += 1; }
    a
}
/// `reduce` whose running value is a figure throughout.
#[inline(never)]
pub fn reduce_n(x: V, f: &dyn Fn(f64, V, f64) -> f64, start: f64) -> f64 {
    let n = len(list(x, k::reduce));
    let (mut a, mut i) = (start, 0);
    while i < n && i < len(x) { a = f(a, at(x, i), i as f64); i += 1; }
    a
}
/// `sort(f)`, in place, as V8 sorts: undefined last, never asked about.
#[inline(never)]
pub fn sort(x: V, f: &dyn Fn(V, V) -> f64) -> V {
    list(x, k::sort);
    touched(x);
    let all = items(x);
    let real: Vec<V> = all.iter().copied().filter(|v| !v.is_undef()).collect();
    let done = v8sort::sort(&real, f);
    for i in 0..len(x) { unsafe { *cell(x, i) = done.get(i as usize).copied().unwrap_or(UNDEF); } }
    x
}
/// `sort()`: by text.
pub fn sort_text(x: V) -> V { sort(x, &|a, b| text::cmp(a.text(), b.text()) as i32 as f64) }
pub fn reverse(x: V) -> V { list(x, k::reverse); touched(x); let n = len(x) as usize; unsafe { std::slice::from_raw_parts_mut(cell(x, 0), n).reverse(); } x }
#[inline(never)]
pub fn join(x: V, by: V) -> V {
    list(x, k::join);
    let by = if by.is_undef() { s!(",") } else { by.text() };
    let mut parts = Vec::with_capacity(len(x) as usize * 2);
    for i in 0..len(x) { if i > 0 { parts.push(by); } let v = at(x, i); parts.push(if v.nil() { EMPTY } else { v.text() }); }
    text::cat(&parts)
}
/* a place counted from the end where it is below nought, held inside the length */
fn place(i: f64, n: u32) -> u32 { let i = if i != i { 0.0 } else { i.trunc() }; let n = n as f64; (if i < 0.0 { (n + i).max(0.0) } else { i.min(n) }) as u32 }
/// `x.slice(a, b)`, a list's or a text's; `b` Infinity where it is not given
#[inline(never)]
pub fn slice(x: V, a: f64, b: f64) -> V {
    if x.is_text() { let n = text::units(x); return text::cut(x, place(a, n), place(b, n)); }
    let n = len(list(x, k::slice));
    let (a, b) = (place(a, n), place(b, n));
    if a >= b { return new(0); }
    of(&items(x)[a as usize..b as usize])
}
/// `x.concat(...more)`: a list among them is spread
pub fn concat(x: V, more: &[V]) -> V {
    if x.is_text() { let mut p = vec![x]; p.extend_from_slice(more); return text::cat(&p); }
    let extra: u32 = more.iter().map(|m| if m.is_arr() { len(*m) } else { 1 }).sum();
    let out = new(len(list(x, k::concat)) + extra);
    extend(out, x);
    for m in more { if m.is_arr() { extend(out, *m); } else { push(out, *m); } }
    out
}
/// `...x` into an array already begun: anything the language can walk
#[inline(never)]
pub fn extend(out: V, x: V) { if x.is_arr() { let n = len(x); let mut i = 0; while i < n { push(out, at(x, i)); i += 1; } } else { iterate(x, &|v| { push(out, v); true }); } }
pub fn index_of(x: V, v: V) -> f64 {
    if x.is_text() { return text::find(x, v.text(), 0).map_or(-1.0, |i| i as f64); }
    list(x, k::indexOf);
    items(x).iter().position(|e| ops::same(*e, v)).map_or(-1.0, |i| i as f64)
}
#[inline(never)]
pub fn includes(x: V, v: V) -> bool {
    if x.is_text() { return text::find(x, v.text(), 0).is_some(); }
    items(list(x, k::includes)).iter().any(|e| ops::zero_same(*e, v))
}
/// `x.splice(a, n, ...put)`: what was taken out
pub fn splice(x: V, a: f64, n: f64, put: &[V]) -> V {
    let was = len(list(x, k::splice));
    let a = place(a, was);
    let n = (if n > 0.0 { n.trunc() } else { 0.0 }).min((was - a) as f64) as u32;
    let gone = of(&items(x)[a as usize..(a + n) as usize]);
    let tail = of(&items(x)[(a + n) as usize..]);
    touched(x);
    arr(x).len = a;
    for v in put { push(x, *v); }
    extend(x, tail);
    gone
}
pub fn flat_map(x: V, f: &dyn Fn(V, f64) -> V) -> V { let out = new(4); each(list(x, k::flatMap), &|v, i| { let r = f(v, i); if r.is_arr() { extend(out, r) } else { push(out, r) } }); out }
/// `new Array(n).fill(v)`
pub fn filled(n: f64, v: V) -> V {
    if !((0.0..=u32::MAX as f64).contains(&n) && n.trunc() == n) { host::fail("\u{2}Invalid array length"); }
    if n > MOST as f64 { too_long(); }
    let out = new(n as u32);
    for _ in 0..n as u32 { push(out, v); }
    out
}

/// What `for (const v of x)` and `...x` walk: a list as it stands at each step, a Set, a Map's pairs, a text's characters. `f` answers
/// whether to go on.
#[inline(never)]
pub fn iterate(x: V, f: &dyn Fn(V) -> bool) {
    let mut it = Iter::of(x);
    while let Some(v) = it.step() { if !f(v) { return; } }
}
/// The same walk for a `for` loop of the generated code.
pub struct Iter { x: V, i: u32 }
impl Iter {
    #[inline(never)]
    pub fn of(x: V) -> Iter {
        if !(x.is_arr() || x.is_text() || matches!(x.kind(), sets::SET | sets::MAP)) { ops::no_iter(x); }
        Iter { x, i: 0 }
    }
    #[inline(never)]
    pub fn step(&mut self) -> Option<V> {
        let x = self.x;
        match x.tag() {
            T_ARR => { if self.i < len(x) { self.i += 1; Some(at(x, self.i - 1)) } else { None } }
            T_MORE => sets::step(x, &mut self.i),
            _ => {
                let n = text::units(x);
                if self.i >= n { return None; }
                /* a character of text is a whole one: a pair of halves is one step */
                let pair = matches!(text::unit(x, self.i), Some(0xD800..=0xDBFF)) && matches!(text::unit(x, self.i + 1), Some(0xDC00..=0xDFFF));
                let from = self.i;
                self.i += if pair { 2 } else { 1 };
                Some(text::cut(x, from, self.i))
            }
        }
    }
}
impl Iterator for Iter { type Item = V; #[inline(always)] fn next(&mut self) -> Option<V> { self.step() } }
