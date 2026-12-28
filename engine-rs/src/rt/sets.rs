//! Set, Map and WeakMap: what was put in, in the order it was put in. A key is matched as the language matches one (NaN is itself, -0 is
//! 0, text by its characters, an object by being that object), through an index of the key's own number.

use super::heap::{alloc, at as ptr, barrier, pin, who, Addr};
use super::*;

pub const SET: u32 = 1;
pub const MAP: u32 = 2;

/* `used` counts the places taken, a deleted one included: its key is GONE and the walk steps over it. `no` is what a list's and an object's is:
   whether it is the caller's own, and whether the call has changed it */
#[repr(C)]
struct Tab { kind: u32, rows: Addr, used: u32, cap: u32, live: u32, index: Addr, size: u32, no: u32 }
pub const HEAD: u32 = 32;
const GONE: V = V((T_WORD as u64) << 48 | 9);

fn tab(x: V) -> &'static mut Tab { unsafe { &mut *ptr::<Tab>(x.addr()) } }
fn row(t: &Tab, i: u32) -> *mut [V; 2] { unsafe { ptr::<[V; 2]>(t.rows).add(i as usize) } }
fn make(kind: u32) -> V {
    let a = alloc(32);
    unsafe { *ptr::<Tab>(a) = Tab { kind, rows: 0, used: 0, cap: 0, live: 0, index: 0, size: 0, no: 0 }; }
    V::heap(T_MORE, a)
}
/// Where hold.rs keeps whose it is.
pub fn no(x: V) -> &'static mut u32 { &mut tab(x).no }
fn touched(x: V) { let t = tab(x); if t.no != 0 { hold::touched(&mut t.no, x); } }
pub fn new_set() -> V { make(SET) }
pub fn new_map() -> V { make(MAP) }
/// `new Set(list)`
pub fn set_of(list: V) -> V { let s = new_set(); if !list.nil() { arrays::iterate(list, &|v| { add(s, v); true }); } s }
/// `new Map(pairs)`
pub fn map_of(pairs: V) -> V { let m = new_map(); if !pairs.nil() { arrays::iterate(pairs, &|e| { let e = pair(e); map_set(m, ops::at(e, V::num(0.0)), ops::at(e, V::num(1.0))); true }); } m }
/// What a Map or `Object.fromEntries` is made of: an object, whose places 0 and 1 are read.
pub fn pair(e: V) -> V { if e.is_text() || !e.on_heap() { ops::fail_type(&["Iterator value ", &ops::said(e), " is not an entry object"]); } e }

/* the key as its own sixty-four bits: equal keys have equal bits */
fn bits(k: V) -> V {
    if k.is_num() { let x = k.f(); return if x == 0.0 { V::num(0.0) } else if x != x { NOT_A_NUMBER } else { k }; }
    if k.tag() == T_TEXT { return V::atom(text::atom_of(k)); }
    k
}
fn slot(t: &Tab, k: V) -> u32 { ((k.0 ^ (k.0 >> 32)).wrapping_mul(0x9e37_79b9_7f4a_7c15) >> (64 - t.size.trailing_zeros())) as u32 }
fn find(t: &Tab, k: V) -> Option<u32> {
    if t.size == 0 { return None; }
    let mut i = slot(t, k);
    unsafe {
        loop {
            let c = *ptr::<u32>(t.index).add(i as usize);
            if c == 0 { return None; }
            if (*row(t, c - 1))[0] == k { return Some(c - 1); }
            i = (i + 1) & (t.size - 1);
        }
    }
}
fn enter(t: &Tab, k: V, r: u32) {
    let mut i = slot(t, k);
    unsafe { while *ptr::<u32>(t.index).add(i as usize) != 0 { i = (i + 1) & (t.size - 1); } *ptr::<u32>(t.index).add(i as usize) = r + 1; }
}
#[inline(never)]
fn grow(x: V) {
    let t = tab(x);
    let cap = (t.cap * 2).max(8);
    let (rows, size) = (alloc(cap * 16), cap * 2);
    let index = alloc(size * 4);
    pin(who(T_MORE, x.addr()), rows);
    unsafe {
        std::ptr::copy_nonoverlapping(ptr::<[V; 2]>(t.rows), ptr::<[V; 2]>(rows), t.used as usize);
        std::ptr::write_bytes(ptr::<u32>(index), 0, size as usize);
    }
    t.rows = rows;
    t.cap = cap;
    t.index = index;
    t.size = size;
    for i in 0..t.used { let k = unsafe { (*row(t, i))[0] }; if k != GONE { enter(t, k, i); } }
}
/* the key's own row, given one if it has none; whether it was there */
fn enter_row(x: V, k: V) -> (u32, bool) {
    let b = bits(k);
    if let Some(i) = find(tab(x), b) { return (i, true); }
    if tab(x).used == tab(x).cap { grow(x); }
    let t = tab(x);
    let i = t.used;
    barrier(who(T_MORE, x.addr()), b);
    unsafe { *row(t, i) = [b, b]; }
    t.used += 1;
    t.live += 1;
    enter(t, b, i);
    (i, false)
}
fn is(x: V, kind: u32, name: K) -> V { if x.kind() != kind { ops::no_call(x, name); } x }
use super::words::k;
/// `s.add(v)`
#[inline(never)]
pub fn add(x: V, v: V) -> V { if !enter_row(is(x, SET, k::add), v).1 { touched(x); } x }
/// `m.set(key, v)`
#[inline(never)]
pub fn map_set(x: V, key: V, v: V) -> V { let (i, _) = enter_row(is(x, MAP, k::set), key); touched(x); barrier(who(T_MORE, x.addr()), v); unsafe { (*row(tab(x), i))[1] = v; } x }
/// `m.get(key)`
pub fn map_get(x: V, key: V) -> V { let t = tab(is(x, MAP, k::get)); find(t, bits(key)).map_or(UNDEF, |i| unsafe { (*row(t, i))[1] }) }
/// `x.has(key)`
pub fn has(x: V, key: V) -> bool { if x.kind() != SET && x.kind() != MAP { ops::no_call(x, k::has); } find(tab(x), bits(key)).is_some() }
/// `x.delete(key)`
pub fn delete(x: V, key: V) -> bool {
    if x.kind() != SET && x.kind() != MAP { ops::no_call(x, k::delete); }
    let t = tab(x);
    let Some(i) = find(t, bits(key)) else { return false };
    /* the index still leads through the place, so what was entered after it is still found */
    unsafe { *row(t, i) = [GONE, UNDEF]; }
    t.live -= 1;
    touched(x);
    true
}
pub fn size(x: V) -> u32 { if x.kind() == SET || x.kind() == MAP { tab(x).live } else { 0 } }
/// The next of a walk: a Set's value, a Map's pair.
pub fn step(x: V, i: &mut u32) -> Option<V> {
    let t = tab(x);
    while *i < t.used {
        let r = unsafe { *row(t, *i) };
        *i += 1;
        if r[0] != GONE { return Some(if t.kind == SET { r[0] } else { arrays::of(&r) }); }
    }
    None
}
pub fn each(x: V, f: &dyn Fn(V, V)) { let mut i = 0; while i < tab(x).used { let r = unsafe { *row(tab(x), i) }; if r[0] != GONE { f(r[0], r[1]); } i += 1; } }
/// `[...m.keys()]`, `[...m.values()]`
pub fn keys(x: V) -> V { let out = arrays::new(size(is_one(x, k::keys))); each(x, &|key, _| arrays::push(out, key)); out }
pub fn values(x: V) -> V { let set = is_one(x, k::values).kind() == SET; let out = arrays::new(size(x)); each(x, &|key, v| arrays::push(out, if set { key } else { v })); out }
/// `x.size`, a Set's or a Map's
pub fn count(x: V) -> f64 { size(x) as f64 }
/// `x.forEach((v, key) => ...)`
pub fn walk(x: V, f: &dyn Fn(V, V)) { let set = is_one(x, k::forEach).kind() == SET; each(x, &|key, v| f(if set { key } else { v }, key)) }
/// `[...m.entries()]`
pub fn pairs(x: V) -> V { let out = arrays::new(size(is_one(x, k::entries))); each(x, &|key, v| arrays::push(out, arrays::of(&[key, if tab(x).kind == SET { key } else { v }]))); out }
fn is_one(x: V, name: K) -> V { if x.kind() != SET && x.kind() != MAP { ops::no_call(x, name); } x }
/* what sweep.rs asks: where the rows and the index stand and how much each takes; the next row that is not deleted; both and all they hold pointed anew, and
   whether a key was; and then the index, which finds an object by where it stands, made again */
#[cfg(feature = "page")]
pub fn laid(x: V) -> [(Addr, u32); 2] { let t = tab(x); [(t.rows, t.cap * 16), (t.index, t.size * 4)] }
#[cfg(feature = "page")]
pub fn row_at(x: V, i: &mut u32) -> Option<[V; 2]> { let t = tab(x); while *i < t.used { let r = unsafe { *row(t, *i) }; *i += 1; if r[0] != GONE { return Some(r); } } None }
#[cfg(feature = "page")]
pub fn settle(x: V, to: &dyn Fn(V) -> V, at: &dyn Fn(Addr) -> Addr) -> bool {
    let (t, mut keys) = (tab(x), false);
    for i in 0..t.used { unsafe { let r = row(t, i); let k = to((*r)[0]); keys |= k != (*r)[0]; *r = [k, to((*r)[1])]; } }
    t.rows = at(t.rows);
    t.index = at(t.index);
    keys
}
#[cfg(feature = "page")]
pub fn reindex(x: V) {
    let t = tab(x);
    unsafe { std::ptr::write_bytes(ptr::<u32>(t.index), 0, t.size as usize); }
    for i in 0..t.used { let k = unsafe { (*row(t, i))[0] }; if k != GONE { enter(t, k, i); } }
}
