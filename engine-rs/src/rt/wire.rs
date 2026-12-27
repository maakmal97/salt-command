//! How a call's arguments come in and its answer goes out: engine/wire.mjs is the other half.
//!
//! Both ways the text is JSON. What JSON cannot say is a text that begins "\u{0}": `u` undefined, `N` `I` `J` `Z` the figures NaN,
//! Infinity, -Infinity and -0, `d` a Date by its time, `f` a function of the caller's by its number, `r` an object of the arguments by
//! its number, `o` an object of this same answer by its number, `s` a text that itself begins "\u{0}", and `S` or `M` as a list's first
//! element: a Set, a Map. An object's number is its place in the order the brackets open.
//!
//! So an object handed in and handed back is the caller's own object again, one the call changed is written back into the caller's own,
//! and one the answer holds in two places is one object there too.

use super::json::{put_figure, quote, Reader};
use super::objects::CHANGED;
use super::*;

pub const SETS: V = V((T_WORD as u64) << 48 | 10);
pub const MAPS: V = V((T_WORD as u64) << 48 | 11);

fn marked(b: &[u8], met: &std::cell::RefCell<Vec<V>>) -> V {
    let rest = &b[2.min(b.len())..];
    let num = || std::str::from_utf8(rest).ok().and_then(|s| s.parse::<f64>().ok()).unwrap_or(f64::NAN);
    match b.get(1) {
        Some(b'u') => UNDEF,
        Some(b'N') => NOT_A_NUMBER,
        Some(b'I') => V::num(f64::INFINITY),
        Some(b'J') => V::num(f64::NEG_INFINITY),
        Some(b'Z') => V::num(-0.0),
        Some(b'd') => dates::new(num()),
        Some(b'f') => funcs::outside(num() as u32),
        Some(b'r') => met.borrow().get(num() as usize - 1).copied().unwrap_or(UNDEF),
        Some(b's') => text::new(rest),
        Some(b'S') => SETS,
        Some(b'M') => MAPS,
        _ => UNDEF,
    }
}

/// What a call was handed: every object of its arguments, by number.
static mut MET: Vec<V> = Vec::new();

fn read(b: &[u8], own: bool) -> Option<V> {
    /* a mark may name an object read earlier in the same text: the reader's own list is looked at as it stands */
    let seen = std::cell::RefCell::new(Vec::new());
    let mark = |t: &[u8]| marked(t, &seen);
    let mut r = Reader::new(b, Some(&mark));
    r.met = own;
    r.share = Some(&seen);
    let v = r.whole()?;
    if own { unsafe { MET = seen.take(); } }
    Some(v)
}

/* `whole`: the caller's objects are written out as they now stand, not named */
struct Writer { out: Vec<u8>, marks: bool, made: u32, mine: Vec<(V, u32)>, whole: bool }
/* a new object of the answer carries its own number above this while the answer is written */
const MADE: u32 = 1 << 30;
/* what stands between calls (a table of the engine's own) and was numbered for this answer, with the number it had: put back when the answer
   is written, or the next answer to hold it would name an object of this one */
static mut LENT: Vec<(V, u32)> = Vec::new();
fn give_back() { for (v, was) in unsafe { &mut *std::ptr::addr_of_mut!(LENT) }.drain(..) { if let Some(n) = no_of(v) { *n = was; } } }
impl Writer {
    fn mark(&mut self, c: u8, n: Option<f64>) { self.marks = true; self.out.extend_from_slice(b"\"\\u0000"); self.out.push(c); if let Some(n) = n { put_figure(n, &mut self.out); } self.out.push(b'"'); }
    /* whether the object is named by its number rather than written: the caller's own, or one already written */
    fn named(&mut self, v: V, no: &mut u32) -> bool {
        let n = *no & !CHANGED;
        if n & MADE != 0 { self.mark(b'o', Some((n & !MADE) as f64)); return true; }
        if n != 0 && !self.whole { self.mark(b'r', Some(n as f64)); return true; }
        self.made += 1;
        if host::kept(v.addr()) { unsafe { (*std::ptr::addr_of_mut!(LENT)).push((v, *no)); } }
        self.mine.push((v, *no));
        *no = MADE | self.made;
        false
    }
    fn value(&mut self, v: V) {
        match v.tag() {
            T_WORD => if v.is_undef() { self.mark(b'u', None) } else { self.out.extend_from_slice(text::bytes(v.text())) },
            T_ATOM | T_TEXT => {
                let b = text::bytes(v);
                if b.first() == Some(&0) { self.marks = true; let mut t = vec![0, b's']; t.extend_from_slice(b); quote(&t, &mut self.out) } else { quote(b, &mut self.out) }
            }
            T_ARR => if !self.named(v, &mut arrays::arr(v).no) { self.body(v) },
            T_OBJ => if !self.named(v, &mut objects::obj(v).no) { self.body(v) },
            T_MORE => match v.kind() {
                dates::DATE => { let t = dates::time(v); self.marks = true; self.out.extend_from_slice(b"\"\\u0000d"); if t == t { put_figure(t, &mut self.out) } else { self.out.extend_from_slice(b"NaN") } self.out.push(b'"'); }
                sets::SET | sets::MAP => if !self.named(v, sets::no(v)) { self.body(v) },
                _ => match funcs::outside_no(v) { Some(n) => self.mark(b'f', Some(n as f64)), None => host::fail("\u{4}a function cannot cross") },
            },
            _ => {
                let x = v.f();
                if x == 0.0 && x.is_sign_negative() { self.mark(b'Z', None) }
                else if x.is_finite() { put_figure(x, &mut self.out) }
                else { self.mark(if x != x { b'N' } else if x > 0.0 { b'I' } else { b'J' }, None) }
            }
        }
    }
    /* what an object or a list holds */
    fn body(&mut self, v: V) {
        if v.tag() == T_ARR {
            self.out.push(b'[');
            for i in 0..arrays::len(v) { if i > 0 { self.out.push(b','); } self.value(arrays::at(v, i)); }
            self.out.push(b']');
        } else if v.tag() == T_MORE {
            let map = v.kind() == sets::MAP;
            self.out.push(b'[');
            self.mark(if map { b'M' } else { b'S' }, None);
            let me = std::cell::RefCell::new(&mut *self);
            sets::each(v, &|key, x| { let mut w = me.borrow_mut(); w.out.push(b','); w.value(key); if map { w.out.push(b','); w.value(x); } });
            self.out.push(b']');
        } else {
            self.out.push(b'{');
            for i in 0..objects::len(v) { if i > 0 { self.out.push(b','); } quote(text::bytes(V::atom(objects::key_at(v, i).0)), &mut self.out); self.out.push(b':'); self.value(objects::val_at(v, i)); }
            self.out.push(b'}');
        }
    }
}

/* an object's own number, whatever kind it is */
fn no_of(x: V) -> Option<&'static mut u32> {
    match x.tag() { T_ARR => Some(&mut arrays::arr(x).no), T_OBJ => Some(&mut objects::obj(x).no), T_MORE if matches!(x.kind(), sets::SET | sets::MAP) => Some(sets::no(x)), _ => None }
}
fn changed(x: V) -> bool { no_of(x).is_some_and(|n| *n & CHANGED != 0) }

static mut OUT: Vec<u8> = Vec::new();
/// Where the last answer stands; `salt_go` gave its length.
#[no_mangle]
pub extern "C" fn salt_answer() -> *const u8 { unsafe { OUT.as_ptr() } }

/* the value, then the caller's objects the call changed, each as its number and what it now holds */
fn written(v: V, letters: [u8; 2]) -> Vec<u8> {
    let mut w = Writer { out: vec![letters[0], b'['], marks: false, made: 1, mine: vec![], whole: false };
    w.value(v);
    let met = unsafe { &*std::ptr::addr_of!(MET) };
    for i in 1..met.len() {
        let x = met[i];
        if !changed(x) { continue; }
        w.out.extend_from_slice(b",[");
        put_figure((i + 1) as f64, &mut w.out);
        w.out.push(b',');
        w.made += 2;
        w.body(x);
        w.out.push(b']');
    }
    w.out.push(b']');
    if w.marks { w.out[0] = letters[1]; }
    w.out
}

/// One call: the export's number, and its arguments as a JSON list. The answer's first letter says how it went: `p` it answered, `t` it
/// threw (`m` and `u`: the same, with marks in the text), then a JSON list, the value or the text thrown and after it the caller's
/// objects it changed; `x` the call was not carried, with why.
///
/// # Safety
/// `ptr` and `len` name bytes the caller wrote.
#[no_mangle]
pub unsafe extern "C" fn salt_go(no: u32, ptr: *const u8, len: usize) -> usize {
    start();
    let (heap_was, atoms_were, funcs_were) = (heap::mark(), atoms::mark(), funcs::count());
    /* a call made by a function that another call is asking leaves that other call's own tables as they were */
    let (met_was, own_was, hidden_was, left) = (std::mem::take(&mut MET), crate::port::own(None), objects::hidden_all(vec![]), host::turns(host::TURNS));
    let args = if len == 0 { &b"[]"[..] } else { std::slice::from_raw_parts(ptr, len) };
    let (mut v, mut out) = (UNDEF, Vec::new());
    let end = host::tried(|| {
        let Some(list) = read(args, true) else { host::fail("\u{4}the arguments are not text this engine reads") };
        /* the list of arguments is the wire's, not the caller's */
        v = (crate::port::EXPORTS[no as usize].1)(arrays::items(list));
    });
    let thrown = if end == host::End::Ran { None } else { Some(std::mem::take(host::thrown())) };
    let carried = end != host::End::Fault && !thrown.as_ref().is_some_and(|t| t.first() == Some(&4))
        && host::tried(|| out = match &thrown { None => written(v, *b"pm"), Some(t) => written(text::new(t), *b"tu") }) == host::End::Ran;
    if !carried {
        out = vec![b'x'];
        out.extend_from_slice(&thrown.unwrap_or_else(|| host::thrown().clone()));
    }
    give_back();
    OUT = out;
    MET = met_was;
    crate::port::own(Some(own_was));
    objects::hidden_all(hidden_was);
    host::turns(left);
    heap::reset(heap_was);
    atoms::reset(atoms_were);
    funcs::truncate(funcs_were);
    OUT.len()
}

/// A function the caller handed in, called back: its arguments go out as an answer does, and what it gives comes in as arguments do. An
/// object of the call's own arguments goes by its number, so the caller's function sees the caller's own object, unless the call has
/// changed any: then what it sees is a copy of each as it now stands, because the caller's own is written back only at the end. The first
/// letter says which: `n` named, `w` one of the caller's own written out whole.
pub fn call_out(no: u32, args: &[V]) -> V {
    let held = args.iter().any(|a| matches!(a.tag(), T_ARR | T_OBJ | T_MORE));
    let whole = held && unsafe { &*std::ptr::addr_of!(MET) }.iter().any(|x| changed(*x));
    let mut w = Writer { out: vec![b'n', b'['], marks: false, made: 1, mine: vec![], whole };
    for (i, a) in args.iter().enumerate() { if i > 0 { w.out.push(b','); } w.value(*a); }
    w.out.push(b']');
    if w.mine.iter().any(|(_, was)| *was != 0) { w.out[0] = b'w'; }
    for (v, was) in &w.mine { if let Some(n) = no_of(*v) { *n = *was; } }
    let b = host::outside(no, &w.out).to_vec();
    match b.first() { Some(b't') => host::throw(text::new(&b[1..])), Some(_) => read(&b[1..], false).unwrap_or(UNDEF), None => UNDEF }
}

/// One of the language's functions run by itself, outside any call: the length of the text it answers, left where a call's answer stands, or
/// -1 where it answers none or throws.
pub fn alone(body: &mut dyn FnMut() -> Option<V>) -> i32 {
    start();
    let (heap_was, atoms_were) = (heap::mark(), atoms::mark());
    let mut n = -1;
    host::tried(|| if let Some(v) = body() { unsafe { OUT.clear(); OUT.extend_from_slice(text::bytes(v)); n = OUT.len() as i32; } });
    heap::reset(heap_was);
    atoms::reset(atoms_were);
    n
}

/// The names of the exports in order, a line each: the loader's list of numbers.
#[no_mangle]
pub extern "C" fn salt_exports() -> usize {
    start();
    let all: Vec<&str> = crate::port::EXPORTS.iter().map(|e| e.0).collect();
    unsafe { OUT = all.join("\n").into_bytes(); OUT.len() }
}
/// Bytes the arena holds.
#[no_mangle]
pub extern "C" fn salt_held() -> u32 { heap::held() }
