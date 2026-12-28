//! Objects: keys in the order the language keeps them (an array index first, ascending; then as they were first written), each beside
//! its value. A key is an atom, so finding one is comparing numbers: first a mask that says most absent keys are absent, then the place the
//! same key was found last time in an object of the same mask (rows that hold the same keys are laid out alike), then a scan, and an index
//! once an object of many keys has been scanned often enough to be worth one.

use super::atoms::{self, NOT};
use super::heap::{alloc, at, barrier, named, pin, who, Addr};
use super::*;

#[repr(C)]
pub struct Obj { mask: u64, slots: Addr, pub len: u32, cap: u32, index: Addr, pub no: u32, scans: u32 }
pub const HEAD: u32 = 32;
/// Where an object's keys and values stand, for how many there is room, and whether that is behind its own header.
pub fn laid(x: V) -> (Addr, u32, bool) { let o = obj(x); (o.slots, o.cap, o.slots == x.addr() + HEAD) }
/// Its values and where they stand, rewritten before it is moved (settle.rs). An index is not moved: it is built again if it is wanted.
pub fn settle(x: V, to: &dyn Fn(V) -> V, at: &dyn Fn(Addr) -> Addr) {
    let o = obj(x);
    for i in 0..o.len as usize { unsafe { let v = vals(o).add(i); *v = to(*v); } }
    o.slots = at(o.slots);
    o.index = 0;
    o.scans = 0;
}
/* in `no`, which is 0 for an object the engine made: the call has changed it (hold.rs has the other bit) */
pub const CHANGED: u32 = 1 << 31;

/* `__proto__`: written, it is what the object inherits from and no key of its own */
const PROTO: K = K(atoms::word("__proto__"));

const HINTS: usize = 2048;
static mut HINT: [u16; HINTS] = [0; HINTS];

#[inline(always)] pub fn obj(x: V) -> &'static mut Obj { unsafe { &mut *at::<Obj>(x.addr()) } }
#[inline(always)] unsafe fn keys(o: &Obj) -> *mut u32 { at::<u32>(o.slots) }
#[inline(always)] unsafe fn vals(o: &Obj) -> *mut V { at::<V>(o.slots + o.cap * 4) }
#[inline(always)] fn bit(k: K) -> u64 { 1 << (k.0 & 63) }

/// An empty object with room for `n` keys.
pub fn new(n: u32) -> V {
    let cap = (n + 1) & !1;
    let a = alloc(HEAD + cap * 12);
    unsafe { *at::<Obj>(a) = Obj { mask: 0, slots: a + HEAD, len: 0, cap, index: 0, no: 0, scans: 0 }; }
    V::heap(T_OBJ, a)
}
/// `{a: x, b: y}` where no key is an array index and none is repeated.
#[inline(never)]
pub fn lit(ks: &[K], vs: &[V]) -> V {
    let v = new(ks.len() as u32);
    let o = obj(v);
    unsafe {
        let (kp, vp) = (keys(o), vals(o));
        for i in 0..ks.len() { *kp.add(i) = ks[i].0; *vp.add(i) = vs[i]; o.mask |= bit(ks[i]); }
    }
    o.len = ks.len() as u32;
    v
}
/* the most keys that are always scanned */
const FEW: usize = 16;
fn probe(o: &Obj, k: K) -> Option<usize> {
    /* an index of twice the room, each cell a place in the object and one more */
    let size = (o.cap * 2).next_power_of_two();
    let cells = at::<u32>(o.index);
    let mut i = k.0.wrapping_mul(0x9e37_79b1) >> (32 - size.trailing_zeros());
    unsafe {
        loop {
            let c = *cells.add(i as usize);
            if c == 0 { return None; }
            if *keys(o).add(c as usize - 1) == k.0 { return Some(c as usize - 1); }
            i = (i + 1) & (size - 1);
        }
    }
}
fn enter(o: &Obj, k: K, place: u32) {
    let size = (o.cap * 2).next_power_of_two();
    let cells = at::<u32>(o.index);
    let mut i = k.0.wrapping_mul(0x9e37_79b1) >> (32 - size.trailing_zeros());
    unsafe { while *cells.add(i as usize) != 0 { i = (i + 1) & (size - 1); } *cells.add(i as usize) = place + 1; }
}
#[inline(never)]
fn build(a: Addr) {
    let o = unsafe { &mut *at::<Obj>(a) };
    let size = (o.cap * 2).next_power_of_two();
    let ix = alloc(size * 4);
    pin(who(T_OBJ, a), ix);
    unsafe { std::ptr::write_bytes(at::<u32>(ix), 0, size as usize); }
    o.index = ix;
    for i in 0..o.len { enter(o, K(unsafe { *keys(o).add(i as usize) }), i); }
}
/* a constant is scanned however many its keys: an index built in a call would go with the call, and the next would read what lies there then.
   What a caller holds here has its index from the start (`ready`) */
#[inline(never)]
fn find(a: Addr, k: K) -> Option<usize> {
    let o = unsafe { &mut *at::<Obj>(a) };
    if o.index != 0 { return probe(o, k); }
    let n = o.len as usize;
    if n > FEW && !host::fixed(a) { o.scans += n as u32; if o.scans > 512 { build(a); return probe(o, k); } }
    unsafe { let p = keys(o); let mut i = 0; while i < n { if *p.add(i) == k.0 { return Some(i); } i += 1; } }
    None
}
/// An object that is to stand: one of many keys is given its index now, so that no call that only reads it has to build one.
pub fn ready(x: V) { if x.tag() == T_OBJ && obj(x).len as usize > FEW && obj(x).index == 0 { build(x.addr()); } }
/// Where `k` stands in the object at `a`.
#[inline(always)]
fn place(a: Addr, k: K) -> Option<usize> {
    unsafe {
        let o = &*at::<Obj>(a);
        if o.mask & bit(k) == 0 { return None; }
        let shape = (o.mask as u32 ^ (o.mask >> 32) as u32).wrapping_mul(0x9e37_79b1) >> 21;
        let hint = HINT.as_mut_ptr().add((k.0 ^ shape) as usize & (HINTS - 1));
        let h = *hint as usize;
        if h < o.len as usize && *keys(o).add(h) == k.0 { return Some(h); }
        let f = find(a, k);
        if let Some(i) = f { *hint = i as u16; }
        f
    }
}
/// `x.k`
#[inline(never)]
pub fn get(x: V, k: K) -> V {
    if x.tag() != T_OBJ { return other(x, k); }
    match place(x.addr(), k) { Some(i) => unsafe { *vals(obj(x)).add(i) }, None => if inborn(k) { language(x, k) } else { UNDEF } }
}
/* the twelve names every object answers to without holding them (`constructor`, `toString`): the first words of words.rs. What the language
   gives for one is a function of its own, which this engine does not carry */
#[inline(always)] pub fn inborn(k: K) -> bool { k.0.wrapping_sub(1) < words::INBORN }
#[cold]
#[inline(never)]
fn language(x: V, k: K) -> V { host::not_carried(&["the language's own '", &ops::said(V::atom(k.0)), "' of ", &ops::said(ops::type_of(x))]) }
/* a read on anything but an object: what an array, a text, a Set or a Map answers for its own few names */
#[inline(never)]
fn other(x: V, k: K) -> V {
    let i = atoms::atom(k.0).index;
    match x.tag() {
        T_ARR if i != NOT => return arrays::at(x, i),
        T_ARR if k == words::k::length => return V::num(arrays::len(x) as f64),
        T_ATOM | T_TEXT if i != NOT => return if i < text::units(x) { text::cut(x, i, i + 1) } else { UNDEF },
        T_ATOM | T_TEXT if k == words::k::length => return V::num(text::units(x) as f64),
        T_WORD if x.nil() => ops::no_read(x, V::atom(k.0)),
        T_MORE if k == words::k::size && (x.kind() == sets::SET || x.kind() == sets::MAP) => return V::num(sets::size(x) as f64),
        _ => {}
    }
    if inborn(k) || names::theirs(x, k) { language(x, k) } else { UNDEF }
}
/// `Object.hasOwn(x, k)`, `k in x`
pub fn has(x: V, k: K) -> bool {
    match x.tag() {
        T_OBJ => place(x.addr(), k).is_some(),
        T_ARR => { let i = atoms::atom(k.0).index; (i != NOT && i < arrays::len(x)) || k == words::k::length }
        T_ATOM | T_TEXT => { let i = atoms::atom(k.0).index; (i != NOT && i < text::units(x)) || k == words::k::length }
        _ => { if x.nil() { ops::fail_type(&["Cannot convert undefined or null to object"]); } false }
    }
}
#[inline(never)]
fn grow(a: Addr, want: u32) {
    let o = unsafe { &mut *at::<Obj>(a) };
    let cap = (want.max(o.cap * 2).max(4) + 1) & !1;
    let slots = alloc(cap * 12);
    pin(who(T_OBJ, a), slots);
    unsafe {
        std::ptr::copy_nonoverlapping(keys(o), at::<u32>(slots), o.len as usize);
        std::ptr::copy_nonoverlapping(vals(o), at::<V>(slots + cap * 4), o.len as usize);
    }
    o.slots = slots;
    o.cap = cap;
    if o.index != 0 { build(a); }
}
/// `x.k = v`
#[inline(never)]
pub fn set(x: V, k: K, v: V) {
    if x.tag() != T_OBJ { return set_other(x, k, v); }
    let a = x.addr();
    let o = obj(x);
    if o.no != 0 { hold::touched(&mut o.no, x); }
    barrier(who(T_OBJ, a), v);
    if let Some(i) = place(a, k) { unsafe { *vals(o).add(i) = v; } return; }
    if k == PROTO { language(x, k); }
    add(a, k, v);
}
/// The same as `JSON.parse` writes a key: the object's own whatever its name.
pub fn define(x: V, k: K, v: V) { let a = x.addr(); if k == PROTO && place(a, k).is_none() { add(a, k, v); } else { set(x, k, v); } }
fn add(a: Addr, k: K, v: V) {
    named(a, k.0);
    let o = unsafe { &mut *at::<Obj>(a) };
    if o.len == o.cap { grow(a, o.len + 1); }
    let n = o.len as usize;
    let mut to = n;
    let ix = atoms::atom(k.0).index;
    unsafe {
        if ix != NOT {
            /* an array index goes before every key that is none, among its own in order */
            to = 0;
            while to < n { let m = atoms::atom(*keys(o).add(to)).index; if m == NOT || m > ix { break; } to += 1; }
            std::ptr::copy(keys(o).add(to), keys(o).add(to + 1), n - to);
            std::ptr::copy(vals(o).add(to), vals(o).add(to + 1), n - to);
        }
        *keys(o).add(to) = k.0;
        *vals(o).add(to) = v;
    }
    o.len += 1;
    o.mask |= bit(k);
    if o.index != 0 { if to == n { enter(o, k, n as u32); } else { build(a); } }
}
#[inline(never)]
fn set_other(x: V, k: K, v: V) {
    if x.tag() == T_ARR { let i = atoms::atom(k.0).index; if i != NOT { return arrays::set(x, i, v); } if k == words::k::length { return arrays::truncate(x, v.n()); } }
    let key = ops::said(V::atom(k.0));
    if x.nil() { ops::fail_type(&["Cannot set properties of ", &ops::said(x), " (setting '", &key, "')"]); }
    if x.is_text() && (k == words::k::length || atoms::atom(k.0).index < text::units(x)) { ops::fail_type(&["Cannot assign to read only property '", &key, "' of string '", &ops::said(x), "'"]); }
    if !x.on_heap() || x.is_text() { ops::fail_type(&["Cannot create property '", &key, "' on ", &ops::said(ops::type_of(x)), " '", &ops::said(x), "'"]); }
    /* the language writes a named key on a Date or a list too, which this engine has no room for */
    host::not_carried(&["a key '", &key, "' written on a list, a date, a Set or a Map"]);
}
/// `delete x.k`, `x` an object
pub fn remove(x: V, k: K) {
    let a = x.addr();
    let o = obj(x);
    let Some(i) = place(a, k) else { return };
    if o.no != 0 { hold::touched(&mut o.no, x); }
    let n = o.len as usize;
    unsafe {
        std::ptr::copy(keys(o).add(i + 1), keys(o).add(i), n - i - 1);
        std::ptr::copy(vals(o).add(i + 1), vals(o).add(i), n - i - 1);
    }
    o.len -= 1;
    if o.index != 0 { o.index = 0; o.scans = 0; }
}
#[inline(always)] pub fn key_at(x: V, i: u32) -> K { unsafe { K(*keys(obj(x)).add(i as usize)) } }
#[inline(always)] pub fn val_at(x: V, i: u32) -> V { unsafe { *vals(obj(x)).add(i as usize) } }
#[inline(always)] pub fn len(x: V) -> u32 { obj(x).len }

/// `{...x}` with room for `more`: a new object, the keys and their places as they stand.
#[inline(never)]
pub fn copy(x: V, more: u32) -> V {
    if x.tag() != T_OBJ { let v = new(more); assign(v, x); return v; }
    let n = obj(x).len;
    let v = new(n + more);
    let (o, c) = (obj(x), obj(v));
    unsafe {
        std::ptr::copy_nonoverlapping(keys(o), keys(c), n as usize);
        std::ptr::copy_nonoverlapping(vals(o), vals(c), n as usize);
    }
    c.len = n;
    c.mask = o.mask;
    v
}
/// `Object.assign(to, from)`, `{...from}` into an object already begun
#[inline(never)]
pub fn assign(to: V, from: V) -> V {
    match from.tag() {
        T_OBJ => { let mut i = 0; while i < len(from) { set(to, key_at(from, i), val_at(from, i)); i += 1; } }
        T_ARR => for i in 0..arrays::len(from) { set(to, ops::key_of(V::num(i as f64)), arrays::at(from, i)); },
        T_ATOM | T_TEXT => for i in 0..text::units(from) { set(to, ops::key_of(V::num(i as f64)), text::cut(from, i, i + 1)); },
        _ => {}
    }
    to
}
/// `Object.assign({}, a, b)`
pub fn merge(from: &[V]) -> V { let v = copy(from[0], 8); for x in &from[1..] { assign(v, *x); } v }
/// `Object.assign(to, a, b)`
pub fn assign_all(to: V, from: &[V]) -> V { if to.nil() { ops::fail_type(&["Cannot convert undefined or null to object"]); } for x in from { assign(to, *x); } to }
/// `const {a, b, ...rest} = x`: what is left when the named are taken
pub fn without(x: V, gone: &[K]) -> V {
    if x.nil() { ops::fail_type(&["Cannot destructure '", &ops::said(x), "' as it is ", &ops::said(x), "."]); }
    let v = new(8);
    let from = if x.tag() == T_OBJ { x } else { copy(x, 0) };
    for i in 0..len(from) { let k = key_at(from, i); if !gone.contains(&k) { set(v, k, val_at(from, i)); } }
    v
}
/* a property no walk of the object sees (`defineProperty` with a value alone): kept beside the objects, for the one call */
static mut HID: Vec<(u32, V)> = Vec::new();
pub fn hide(x: V, v: V) -> V { super::stays(v); unsafe { HID.push((x.addr(), v)); } x }
pub fn hidden(x: V) -> V { if x.nil() { ops::no_read(x, s!("_of")); } unsafe { HID.iter().rev().find(|h| x.on_heap() && h.0 == x.addr()).map_or(UNDEF, |h| h.1) } }
/// A call's own: `now` in the place of what stood there, which is answered.
pub fn hidden_all(now: Vec<(u32, V)>) -> Vec<(u32, V)> { unsafe { std::mem::replace(&mut HID, now) } }
/// `Object.keys(x)`
#[inline(never)]
pub fn keys_of(x: V) -> V {
    match x.tag() {
        T_OBJ => { let n = len(x); let v = arrays::new(n); for i in 0..n { arrays::push(v, V::atom(key_at(x, i).0)); } v }
        T_ARR | T_ATOM | T_TEXT => { let n = if x.tag() == T_ARR { arrays::len(x) } else { text::units(x) }; let v = arrays::new(n); for i in 0..n { arrays::push(v, text::of_number(i as f64)); } v }
        _ => { if x.nil() { ops::fail_type(&["Cannot convert undefined or null to object"]); } arrays::new(0) }
    }
}
/// `Object.values(x)`
pub fn values_of(x: V) -> V {
    match x.tag() {
        T_OBJ => { let n = len(x); let v = arrays::new(n); for i in 0..n { arrays::push(v, val_at(x, i)); } v }
        T_ARR => arrays::slice(x, 0.0, f64::INFINITY),
        T_ATOM | T_TEXT => text::split(x, EMPTY),
        _ => { if x.nil() { ops::fail_type(&["Cannot convert undefined or null to object"]); } arrays::new(0) }
    }
}
/// `Object.entries(x)`
pub fn entries_of(x: V) -> V {
    if x.tag() == T_OBJ { let n = len(x); let v = arrays::new(n); for i in 0..n { arrays::push(v, arrays::of(&[V::atom(key_at(x, i).0), val_at(x, i)])); } return v; }
    let (ks, vs) = (keys_of(x), values_of(x));
    let v = arrays::new(arrays::len(ks));
    for i in 0..arrays::len(ks) { arrays::push(v, arrays::of(&[arrays::at(ks, i), arrays::at(vs, i)])); }
    v
}
/// `Object.fromEntries(list)`
pub fn from_entries(list: V) -> V {
    let v = new(4);
    arrays::iterate(list, &|e| { let e = sets::pair(e); set(v, ops::key_of(ops::at(e, V::num(0.0))), ops::at(e, V::num(1.0))); true });
    v
}
/// `structuredClone(x)`: undefined, dates, sets and maps kept, and one object met twice stays one.
pub fn clone(x: V) -> V {
    let met = sets::new_map();
    fn go(x: V, met: V) -> V {
        if !x.on_heap() || x.is_text() { return x; }
        let was = sets::map_get(met, x);
        if !was.is_undef() { return was; }
        match x.tag() {
            T_ARR => { let v = arrays::new(arrays::len(x)); sets::map_set(met, x, v); for i in 0..arrays::len(x) { arrays::push(v, go(arrays::at(x, i), met)); } v }
            T_OBJ => { let v = new(len(x)); sets::map_set(met, x, v); for i in 0..len(x) { set(v, key_at(x, i), go(val_at(x, i), met)); } v }
            _ => match x.kind() {
                dates::DATE => { let v = dates::new(dates::time(x)); sets::map_set(met, x, v); v }
                sets::SET => { let v = sets::new_set(); sets::map_set(met, x, v); sets::each(x, &|k, _| { sets::add(v, go(k, met)); }); v }
                sets::MAP => { let v = sets::new_map(); sets::map_set(met, x, v); sets::each(x, &|k, y| { sets::map_set(v, go(k, met), go(y, met)); }); v }
                _ => host::fail("a function could not be cloned."),
            },
        }
    }
    go(x, met)
}
/* what sweep.rs asks: where its index stands and how much that takes (0 where it has none); and `settle` with the index kept, which says places */
#[cfg(feature = "page")]
pub fn index(x: V) -> (Addr, u32) { let o = obj(x); (o.index, (o.cap * 2).next_power_of_two() * 4) }
#[cfg(feature = "page")]
pub fn settle_whole(x: V, to: &dyn Fn(V) -> V, at: &dyn Fn(Addr) -> Addr) { let o = obj(x); let (index, scans) = (o.index, o.scans); settle(x, to, at); o.index = at(index); o.scans = scans; }
