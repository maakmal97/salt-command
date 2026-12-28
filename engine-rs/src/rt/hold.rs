//! How a call crosses, and what its caller lets stand here between calls: engine/twins.mjs is the other half.
//!
//! What a caller asks about stands on both sides, a TWIN, and goes by its address: the Desk's page asks three hundred thousand things of the
//! same rows as he walks through it, and one booking reads the whole book a dozen times over. Nothing crosses as text but a word met for
//! the first time. A value goes as its own sixty-four bits, laid in `salt_desk`; an object goes as its keys and its values in the same
//! place; and an answer is read by the caller where it lies.
//!
//!   salt_hold_text, _object, _list, _pairs, _date, _outside   one thing that is to stand, made of what lies in the desk; its address, or its atom
//!   salt_become      an object holds from now on what another holds: what the caller changed in its own since
//!   salt_level, salt_let_go   how far what stands goes, and back to there
//!   salt_ask         one call on the values in the desk, the answer left there. salt_asked closes it where the answer lies in what it made
//!
//! WHAT THE ENGINE WRITES. A twin the call changed is named to the caller (`salt_changed`), who writes it into its own. Where something that
//! stands was made to point at what the call made, nothing the call made is given back: it stands too, until the caller lets go. Where it was made
//! to name no more than a word the call met (a key with a figure beside it), the words stand and the rest goes. All of it stands
//! where a function of the caller's, asked by a call, hands something over in its turn: what it hands over lies above what the call has made.

use super::heap::{self, Addr, ALL, NAMES};
use super::objects::CHANGED;
use super::*;

/// Both sides hold this object.
pub const TWIN: u32 = 1 << 29;
/* the twins the call now running has changed, and those the last one did */
static mut TOUCHED: Vec<V> = Vec::new();
static mut LEFT: Vec<V> = Vec::new();
/// A numbered object is written to.
#[cold]
#[inline(never)]
pub fn touched(no: &mut u32, x: V) { unsafe { if *no & (CHANGED | TWIN) == TWIN { TOUCHED.push(x); } } *no |= CHANGED; }
/* an object's own number, whatever kind it is */
fn no_of(x: V) -> Option<&'static mut u32> {
    match x.tag() { T_ARR => Some(&mut arrays::arr(x).no), T_OBJ => Some(&mut objects::obj(x).no), T_MORE if matches!(x.kind(), sets::SET | sets::MAP) => Some(sets::no(x)), _ => None }
}

/* what stood when the caller marked it: the arena, the atoms, the functions */
#[derive(Clone, Copy)]
struct Level { heap: heap::Mark, atoms: atoms::Mark, funcs: usize, top: Addr }
static mut LEVELS: Vec<Level> = Vec::new();
/* the lowest thing that stands and was made to point at something newer: a level between the two cannot be gone back to */
static mut LOWEST: Addr = Addr::MAX;
pub fn wrote(holder: Addr) { unsafe { if holder < LOWEST { LOWEST = holder; } } }
/* the atoms that stand, by how many they are: one above them is the call's own */
static mut ATOMS: usize = 0;
fn keep() { host::keep(); names(); #[cfg(feature = "page")] { heap::stays(UNDEF); host::his_now(); } }
fn names() { unsafe { ATOMS = atoms::atoms().len(); } }
/// Whether an atom is the call's own.
#[inline(always)]
pub fn met(atom: u32) -> bool { unsafe { atom as usize >= ATOMS } }
/// What stands now is a level: its number. The first is the engine's own constants, 0; the second the book, 1, which a later one takes the place of.
#[no_mangle]
pub extern "C" fn salt_level() -> usize {
    start();
    unsafe { LEVELS.truncate(1); LOWEST = Addr::MAX; LEVELS.push(Level { heap: heap::mark(), atoms: atoms::mark(), funcs: funcs::count(), top: heap::top() }); keep(); LEVELS.len() - 1 }
}
/// Everything made since level `n` is given back: whether it could be. Not where something under it points above it, unless `n` is the first.
#[no_mangle]
pub extern "C" fn salt_let_go(n: usize) -> u32 {
    unsafe {
        let l = LEVELS[n];
        if n > 0 && LOWEST < l.top { return 0; }
        LEVELS.truncate(n + 1);
        LOWEST = Addr::MAX;
        heap::reset(l.heap);
        atoms::reset(l.atoms);
        funcs::truncate(l.funcs);
        keep();
        1
    }
}

/* ---- what the caller hands over ---- */

/* where the two halves lay values for each other: a call's arguments first, and from here on what an object is made of */
static mut DESK: Vec<V> = Vec::new();
const ARGS: usize = 16;
/// The desk, with room for `n` values at least.
#[no_mangle]
pub extern "C" fn salt_desk(n: usize) -> *const V { unsafe { if DESK.len() < n { DESK.resize(n.next_power_of_two().max(64), UNDEF); } DESK.as_ptr() } }
fn desk(from: usize, n: usize) -> &'static [V] { unsafe { &DESK[from..from + n] } }
/* what has just been handed over stands. Handed over while a call is running it lies above what that call has made, so none of that is given back
   before the caller lets go: not by a function's end, not by the call's */
fn stays() { if unsafe { !RUNNING.is_empty() } { heap::stays(UNDEF); heap::set_stands(ALL); } keep(); }
fn stand(x: V) -> Addr { if let Some(n) = no_of(x) { *n = TWIN; } objects::ready(x); stays(); x.addr() }
/// The text whose bytes lie in `salt_room`: an atom where it is short or a key, which has the top bit of its answer set, else its address.
#[no_mangle]
pub extern "C" fn salt_hold_text(len: usize, key: u32) -> u32 {
    let b = host::answer(len);
    if key != 0 || len <= 24 { let id = atoms::intern(b); stays(); id | 1 << 31 } else { let v = text::new(b); stays(); v.addr() }
}
/// `n` keys, each an atom, and after them their `n` values.
#[no_mangle]
pub extern "C" fn salt_hold_object(n: usize) -> Addr {
    let ks: Vec<K> = desk(ARGS, n).iter().map(|k| K(k.addr())).collect();
    let vs = desk(ARGS + n, n);
    stand(if ks.iter().any(|x| atoms::atom(x.0).index != atoms::NOT) { let v = objects::new(n as u32); for (i, x) in ks.iter().enumerate() { objects::define(v, *x, vs[i]); } v } else { objects::lit(&ks, vs) })
}
#[no_mangle]
pub extern "C" fn salt_hold_list(n: usize) -> Addr { stand(arrays::of(desk(ARGS, n))) }
/// A Set of `n` values, or a Map of the pairs they make.
#[no_mangle]
pub extern "C" fn salt_hold_pairs(n: usize, map: u32) -> Addr {
    stand(if map != 0 { let v = sets::new_map(); for p in desk(ARGS, n).chunks_exact(2) { sets::map_set(v, p[0], p[1]); } v } else { let v = sets::new_set(); for x in desk(ARGS, n) { sets::add(v, *x); } v })
}
#[no_mangle]
pub extern "C" fn salt_hold_date(t: f64) -> Addr { stand(dates::new(host::figure(t))) }
/// A function of the caller's, by the caller's own number for it.
#[no_mangle]
pub extern "C" fn salt_hold_outside(no: u32) -> Addr { stand(funcs::outside(no)) }
/// What the object at `old` holds from now on is what the one at `new`, of the same kind, holds. Both stand, and `new` is no more.
#[no_mangle]
pub extern "C" fn salt_become(tag: u32, old: Addr, new: Addr) {
    let size = match tag { T_ARR => arrays::HEAD, T_OBJ => objects::HEAD, _ => if V::heap(tag, new).kind() == dates::DATE { dates::HEAD } else { sets::HEAD } };
    unsafe { std::ptr::copy_nonoverlapping(heap::at::<u8>(new), heap::at::<u8>(old), size as usize); }
    wrote(old);
}
/// The object is the engine's own from now on (the render's memo): what a call writes in it is not told.
#[no_mangle]
pub extern "C" fn salt_own(tag: u32, a: Addr) { if let Some(n) = no_of(V::heap(tag, a)) { *n = 0; } }

/* ---- a call ---- */

/* the calls now running, the innermost last. One asked by a function that another call is asking leaves that other call's own as it was: its
   tables, its hidden keys, the turns it has left, the twins it has changed, and what of its making must stand */
struct Frame { heap: heap::Mark, atoms: atoms::Mark, funcs: usize, own: crate::port::Own, hidden: Vec<(u32, V)>, turns: u32, touched: Vec<V>, stands: u32, #[cfg(feature = "page")] kept: Addr }
static mut RUNNING: Vec<Frame> = Vec::new();
fn begin() { #[cfg(feature = "page")] let kept = host::kept_to(); #[cfg(feature = "page")] if unsafe { !RUNNING.is_empty() } { host::keep(); }
    let f = Frame { heap: heap::mark(), atoms: atoms::mark(), funcs: funcs::count(), own: crate::port::own(None), hidden: objects::hidden_all(vec![]), turns: host::turns(host::TURNS),
        touched: unsafe { std::mem::take(&mut *std::ptr::addr_of_mut!(TOUCHED)) }, stands: heap::stands(), #[cfg(feature = "page")] kept };
    heap::set_stands(0); #[cfg(feature = "page")] heap::sweep::begin();
    unsafe { RUNNING.push(f); }
}
/// How far what stands goes, left in the second place of the desk: the first address above it, and the number of atoms.
#[no_mangle]
pub extern "C" fn salt_stood() { salt_desk(ARGS); unsafe { DESK[1] = V((ATOMS as u64) << 32 | host::his_to() as u64); } }
/// The export `no` on the first `n` values of the desk. The answer is left in the first place, how far what stands goes in the second, and in
/// the third how many of the caller's own objects the call has changed. 0: the call is over, and what the answer names stands. 1: it lies in what the
/// call made, which `salt_asked` gives back. 2: the engine threw, 3: the call is not carried; the words are where an answer stands.
#[no_mangle]
pub unsafe extern "C" fn salt_ask(no: u32, n: usize) -> u32 {
    begin();
    let args: [V; ARGS] = std::array::from_fn(|i| if i < n { DESK[i] } else { UNDEF });
    let mut v = UNDEF;
    let end = host::tried(|| v = (crate::port::EXPORTS[no as usize].2)(&args[..n]));
    #[cfg(feature = "page")] { v = heap::sweep::end(v); } kept();
    LEFT = std::mem::take(&mut *std::ptr::addr_of_mut!(TOUCHED));
    DESK[0] = v;
    DESK[2] = V((*std::ptr::addr_of!(LEFT)).len() as u64);
    salt_stood();
    if end != host::End::Ran {
        let bad = end == host::End::Fault || host::thrown().first() == Some(&4);
        OUT = std::mem::take(host::thrown());
        salt_asked();
        return if bad { 3 } else { 2 };
    }
    let lies = match v.tag() { T_ATOM => v.addr() as usize >= ATOMS, _ => v.on_heap() && !host::his(v.addr()) };
    if lies { return 1; }
    salt_asked();
    0
}
/* what outlasts the call now running stands from here on */
fn kept() { match heap::stands() { ALL => keep(), NAMES => names(), _ => {} } #[cfg(feature = "page")] if heap::stands() != ALL { unsafe { host::keep_to((*std::ptr::addr_of!(RUNNING)).last().unwrap().kept); } } }
/// The call is over: what it made is given back, unless something that stands points at it, and so are its words, unless something that stands names one.
#[no_mangle]
pub unsafe extern "C" fn salt_asked() {
    let Some(f) = RUNNING.pop() else { return };
    crate::port::own(Some(f.own));
    objects::hidden_all(f.hidden);
    host::turns(f.turns);
    TOUCHED = f.touched;
    let stands = heap::stands();
    heap::set_stands(stands.max(f.stands));
    if stands == ALL { return; }
    heap::reset(f.heap);
    funcs::truncate(f.funcs);
    if stands != NAMES { atoms::reset(f.atoms); }
}
/// The twins the last call changed, left in the desk: how many they are.
#[no_mangle]
pub extern "C" fn salt_changed() -> usize {
    let all = unsafe { std::mem::take(&mut *std::ptr::addr_of_mut!(LEFT)) };
    salt_desk(all.len());
    for (i, x) in all.iter().enumerate() { if let Some(n) = no_of(*x) { *n &= !CHANGED; } unsafe { DESK[i] = *x; } }
    all.len()
}
/// Where an atom's bytes are, and how many: the first two words there.
#[no_mangle]
pub extern "C" fn salt_atom(id: u32) -> *const atoms::Atom { atoms::atom(id) }

/// A function of the caller's is asked. What it is handed lies on the desk, and after that whether the call has changed anything of the caller's: it
/// is written there only at the call's end, so what the function sees is then a copy. It says `p`, and the answer lies on the desk; `s` and a
/// text; or `t` and what it threw.
pub fn call_out(no: u32, args: &[V]) -> V {
    salt_desk(args.len() + 1);
    let said = unsafe {
        for (i, a) in args.iter().enumerate() { DESK[i] = *a; }
        DESK[args.len()] = V((*std::ptr::addr_of!(TOUCHED)).len() as u64);
        host::outside(no, std::slice::from_raw_parts(DESK.as_ptr() as *const u8, args.len()))
    };
    match said.first() { Some(b't') => host::throw(text::new(&said[1..])), Some(b's') => text::new(&said[1..]), _ => unsafe { DESK[0] } }
}

/* ---- outside a call ---- */

static mut OUT: Vec<u8> = Vec::new();
/// Where a text the engine answers stands: what a call threw, the names of the exports, what one of the language's functions says.
#[no_mangle]
pub extern "C" fn salt_answer() -> *const u8 { unsafe { OUT.as_ptr() } }
#[no_mangle]
pub extern "C" fn salt_answer_len() -> usize { unsafe { OUT.len() } }
/// The names of the exports in order, a line each, and beside each how many arguments it reads: the caller's list of numbers.
#[no_mangle]
pub extern "C" fn salt_exports() -> usize {
    start();
    let all: Vec<String> = crate::port::EXPORTS.iter().map(|e| format!("{} {}", e.0, e.1)).collect();
    unsafe { OUT = all.join("\n").into_bytes(); OUT.len() }
}
/// Bytes the arena holds.
#[no_mangle]
pub extern "C" fn salt_held() -> u32 { heap::held() }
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

#[cfg(test)]
mod tests {
    use super::*;
    fn word(s: &str) -> V { V::atom(atoms::intern(s.as_bytes())) }
    fn held(v: V) -> V { stand(v); v }
    /* one call of the caller's, by its body */
    fn call(body: impl FnOnce()) { begin(); body(); #[cfg(feature = "page")] heap::sweep::end(UNDEF); kept(); unsafe { salt_asked(); } }
    fn said(v: V) -> String { String::from_utf8(text::bytes(v).to_vec()).unwrap() }
    /* the engine's memory is one, and tests run beside each other */
    static ONE: std::sync::Mutex<()> = std::sync::Mutex::new(());
    pub fn alone() -> std::sync::MutexGuard<'static, ()> { ONE.lock().unwrap_or_else(|e| e.into_inner()) }

    /* What stands may name a word a call met for the first time, as a key with nothing but a figure or null beside it, as a value, or as one of a Set. The
       word is then not given back with the call: the next new word would take its number, and what stands would say that one in its place */
    #[test]
    fn a_word_that_something_standing_names_outlasts_the_call_that_met_it() {
        let _one = alone();
        salt_level();
        let (o, l, s) = (held(objects::new(6)), held(arrays::of(&[NULL, NULL])), held(sets::new_set()));
        sets::add(s, V::num(1.0));
        salt_level();
        let top = heap::top();
        call(|| { let k = word("a key nobody had said"); objects::set(o, K(k.addr()), NULL); arrays::new(400); });
        assert_eq!(heap::top(), top, "nothing but the word stays of a call that wrote a null");
        call(|| { let k = word("and another"); objects::set(o, K(k.addr()), V::num(7.0)); });
        call(|| arrays::set(l, 1, word("a value nobody had said")));
        call(|| { sets::add(s, text::new(b"one of a Set nobody had said")); });
        call(|| { for i in 0..9 { word(&format!("word {i} of a later call")); } });
        let keys: Vec<String> = (0..objects::len(o)).map(|i| said(V::atom(objects::key_at(o, i).0))).collect();
        assert_eq!(keys, ["a key nobody had said", "and another"]);
        assert_eq!(said(arrays::at(l, 1)), "a value nobody had said");
        assert!(sets::has(s, text::new(b"one of a Set nobody had said")) && !sets::has(s, text::new(b"word 0 of a later call")));
        /* and where nothing that stands names one, it goes */
        let n = atoms::atoms().len();
        call(|| { word("said and forgotten"); objects::set(objects::new(2), K(word("said of what goes").addr()), NULL); });
        assert_eq!(atoms::atoms().len(), n);
        /* below it is a level that cannot be gone back to: the object there names what lies above */
        assert_eq!(salt_let_go(1), 0);
        assert_eq!(salt_let_go(0), 1);
    }
}
#[cfg(test)]
#[path = "random.rs"]
mod random;
