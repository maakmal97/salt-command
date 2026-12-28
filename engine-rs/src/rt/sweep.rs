//! The Desk's page alone: of what a function made and something older was made to point at, only what still counts is kept.
//!
//! A render keeps its answers in one cache, which is older than all of them. So a function that writes an answer there pins its region (heap.rs),
//! and everything it made on the way would stand to the render's end: of one customer's card eighteen megabytes, of which a few thousand bytes are
//! the answer. Here, as such a function ends, what still counts is found, moved down to where the function began, and the rest given back.
//!
//! What counts is what the answer holds and what the older things hold that were written to since the function began (`wrote`, told by heap::pin).
//! Nothing else can point there, for the reason settle.rs gives. What the caller knows by its address is never moved, and nothing below it: a region
//! open when something is made to stand is `fixed` (heap::stays), and so is one open when something is kept outside the arena.
//!
//! Each eight bytes are one bit: set where they count. A thing's new place is where the first that counts of its chunk goes, and the bits set
//! below its own. Everything a chunk holds moves down together, into the lowest room that takes it whole, so nothing lands on what has yet to move.
//!
//! In a Worker a call is one question and no cache outlives it, so its build does without this.

use super::super::*;
use super::{at as ptr, reset, Addr, Mark, CHUNKS, CUR, DEEP, DEPTH, MADE, OPEN, TOP};

/* where a function made less than WORTH, what of it counts is not worth finding inside a call. As the call ends, or once it holds more than MUCH, LAST is worth it:
   a question that asks a function for each customer leaves a little by each, and it is their number that grows */
const WORTH: u32 = if cfg!(feature = "loud") { 0 } else { 1 << 20 };
const LAST: u32 = if cfg!(feature = "loud") { 0 } else { 1 << 15 };
const MUCH: u32 = 1 << 23;

/* beside each open region: whether nothing in it may be moved, and how many had been written to when it began */
#[derive(Clone, Copy)]
struct Beside { fixed: bool, from: usize }
static mut BESIDE: [Beside; DEEP] = [Beside { fixed: false, from: 0 }; DEEP];
/* the older things made to point at something newer, in the order it was done, and how many are too many to hold one twice */
static mut WROTE: Vec<V> = Vec::new();
static mut MANY: usize = 4096;
fn wrote_to() -> &'static mut Vec<V> { unsafe { &mut *std::ptr::addr_of_mut!(WROTE) } }

/// The region at `depth` begins.
pub fn open(depth: usize) { let l = wrote_to(); if depth == 0 { l.clear(); } unsafe { BESIDE[depth] = Beside { fixed: false, from: l.len() }; } }
/// Nothing in the `n` regions now open may be moved.
pub fn fix(n: usize) { unsafe { for b in &mut (&mut *std::ptr::addr_of_mut!(BESIDE))[..n] { b.fixed = true; } } }
/// `holder` was made to point at something newer than a region that is open.
pub fn wrote(holder: V) {
    let (l, from) = (wrote_to(), unsafe { BESIDE[DEPTH.min(DEEP) - 1].from });
    if l[from.max(l.len().saturating_sub(4))..].contains(&holder) { return; }
    l.push(holder);
    if l.len() < unsafe { MANY } { return; }
    let mut own = l.split_off(from);
    own.sort_unstable_by_key(|h| h.0);
    own.dedup();
    l.append(&mut own);
    unsafe { MANY = (l.len() * 2).max(4096); }
}
/* how much was made since `m` */
fn since(m: Mark) -> u32 {
    unsafe { (m.cur as usize..=CUR).map(|i| (if i == CUR { TOP } else { CHUNKS[i].end }) - (if i == m.cur as usize { m.top } else { CHUNKS[i].start })).sum() }
}
/// The region at `depth` is open no longer, and something may point at what it made; its function answers `v`. The answer where it now stands.
#[inline(never)]
pub fn shut(depth: usize, v: V) -> V {
    let (m, b) = unsafe { (OPEN[depth].m, BESIDE[depth]) };
    let done = if b.fixed { None } else { down(m, b.from, v, depth == 0) };
    if let Some((_, to)) = done { reset(to); }
    /* what the region around this one has no use for is forgotten, and the rest is held once */
    let l = wrote_to();
    if depth == 0 { l.clear(); } else {
        let (low, mut n) = (unsafe { OPEN[depth - 1].m.top }, b.from);
        for i in b.from..l.len() { let h = l[i]; if h.addr() < low && !l[b.from.max(n.saturating_sub(16))..n].contains(&h) { l[n] = h; n += 1; } }
        l.truncate(n);
    }
    done.map_or(v, |d| d.0)
}
/// A call begins: it is a region like another, but that what it made is given back by its own end (hold.rs) unless something that stands points at it.
pub fn begin() { std::mem::forget(super::Region::new()); }
/// The call is over and answers `v`, which is nothing where it threw: the answer where it now stands. Where something that stands was made to point at what
/// it made, all of that stands, and from here on no more than what counts.
pub fn end(v: V) -> V { unsafe { DEPTH -= 1; if DEPTH < DEEP && OPEN[DEPTH].pinned { shut(DEPTH, v) } else { v } } }

/* `bits` from `base` on, a word of them to every 512 bytes; `to`, where the first that counts of those goes; `met`, what holds others */
struct Sweep { base: Addr, low: Addr, bits: Vec<u64>, to: Vec<Addr>, met: Vec<V>, todo: Vec<V> }
static mut SWEEP: Sweep = Sweep { base: 0, low: 0, bits: Vec::new(), to: Vec::new(), met: Vec::new(), todo: Vec::new() };
impl Sweep {
    #[inline(always)]
    fn is(&self, a: Addr) -> bool { let i = (a - self.base) >> 3; self.bits[(i >> 6) as usize] >> (i & 63) & 1 != 0 }
    fn counts(&mut self, a: Addr, size: u32) {
        let (i, j) = ((a - self.base) >> 3, (a - self.base + size - 1) >> 3);
        let (w, e, first, last) = ((i >> 6) as usize, (j >> 6) as usize, !0u64 << (i & 63), !0u64 >> (63 - (j & 63)));
        if w == e { self.bits[w] |= first & last; return; }
        self.bits[w] |= first;
        self.bits[w + 1..e].fill(!0);
        self.bits[e] |= last;
    }
    #[inline(always)]
    fn ask(&mut self, v: V) { if v.on_heap() && v.addr() >= self.low && !self.is(v.addr()) { self.todo.push(v); } }
    /* what `v` holds, and what it stands in: `own`, its header with it. An older one's parts may lie straight after its header and yet be new: the last thing
       made before the function began, and empty then. False for a function of the engine's, which holds what cannot be seen from here */
    fn meet(&mut self, v: V, own: bool) -> bool {
        let (a, low) = (v.addr(), self.low);
        match v.tag() {
            T_TEXT => self.counts(a, text::room(v)),
            T_ARR => {
                let (data, cap, inside) = arrays::laid(v);
                if own { self.counts(a, arrays::HEAD + if inside { cap * 8 } else { 0 }); }
                if !(own && inside) && cap > 0 && data >= low { self.counts(data, cap * 8); }
                for x in arrays::items(v) { self.ask(*x); }
                self.met.push(v);
            }
            T_OBJ => {
                let ((slots, cap, inside), (index, size)) = (objects::laid(v), objects::index(v));
                if own { self.counts(a, objects::HEAD + if inside { cap * 12 } else { 0 }); }
                if !(own && inside) && cap > 0 && slots >= low { self.counts(slots, cap * 12); }
                if index >= low { self.counts(index, size); }
                for i in 0..objects::len(v) { self.ask(objects::val_at(v, i)); }
                self.met.push(v);
            }
            _ => match v.kind() {
                dates::DATE => self.counts(a, dates::HEAD),
                sets::SET | sets::MAP => {
                    if own { self.counts(a, sets::HEAD); }
                    for (from, size) in sets::laid(v) { if from >= low { self.counts(from, size); } }
                    let mut i = 0;
                    while let Some([k, x]) = sets::row_at(v, &mut i) { self.ask(k); self.ask(x); }
                    self.met.push(v);
                }
                _ if funcs::theirs(v) => self.counts(a, funcs::HEAD),
                _ => return false,
            },
        }
        true
    }
    /* where what stands at `a` will stand */
    #[inline(always)]
    fn at(&self, a: Addr) -> Addr {
        if a < self.low { return a; }
        let i = (a - self.base) >> 3;
        let w = (i >> 6) as usize;
        self.to[w] + (self.bits[w] & ((1 << (i & 63)) - 1)).count_ones() * 8
    }
    /* and where a part of `x` will, `x` with room for `cap`: with none it has no part, and what says where is kept beside its header, never on a thing's own place */
    #[inline(always)]
    fn part(&self, x: V, cap: u32, head: u32, a: Addr) -> Addr { if cap == 0 && a != 0 { self.at(x.addr()) + head } else { self.at(a) } }
    #[inline(always)]
    fn moved(&self, v: V) -> V { if v.on_heap() { V::heap(v.tag(), self.at(v.addr())) } else { v } }
}

/* the function whose region began at `m`, when `from` things had been written to, answers `v`. Where it made enough, what counts is moved down: the answer where
   it now stands, and the end of it all. `last`: it is the call itself that is over */
fn down(m: Mark, from: usize, v: V, last: bool) -> Option<(V, Mark)> {
    let made = since(m);
    if made < if last || since(unsafe { OPEN[0].m }) > MUCH { LAST } else { WORTH } { return None; }
    let (s, low) = (unsafe { &mut *std::ptr::addr_of_mut!(SWEEP) }, m.top);
    let (chunks, cur, top) = unsafe { (&(&*std::ptr::addr_of!(CHUNKS))[..MADE], CUR, TOP) };
    /* what was written to is read whole, and that too has to be worth it */
    let roots = || wrote_to()[from..].iter().copied().filter(move |h| h.addr() < low);
    if !cfg!(feature = "loud") && roots().map(room).sum::<u32>() / 2 > made { return None; }
    s.base = low & !511;
    s.low = low;
    let words = ((top - s.base) >> 9) as usize + 1;
    s.bits.clear();
    s.bits.resize(words, 0);
    s.to.clear();
    s.to.resize(words, 0);
    s.met.clear();
    s.todo.clear();
    for h in roots() { if !s.meet(h, false) { return None; } }
    let known = s.met.len();
    s.ask(v);
    while let Some(x) = s.todo.pop() { if !s.is(x.addr()) && !s.meet(x, true) { return None; } }
    /* what each chunk holds goes, whole, into the lowest that has room for it: its own at the last */
    let (mut c, mut to) = (m.cur as usize, low);
    #[cfg(feature = "loud")]
    let mut past: Vec<(Addr, Addr)> = vec![];
    for j in m.cur as usize..=cur {
        let (a, z) = (if j == m.cur as usize { s.base } else { chunks[j].start }, if j == cur { top } else { chunks[j].end });
        let (a, z) = (((a - s.base) >> 9) as usize, ((z - s.base + 511) >> 9) as usize);
        let size = s.bits[a..z].iter().map(|x| x.count_ones()).sum::<u32>() * 8;
        if size == 0 { continue; }
        while to + size > chunks[c].end { #[cfg(feature = "loud")] past.push((to, chunks[c].end)); c += 1; to = chunks[c].start; }
        for w in a..z { s.to[w] = to; to += s.bits[w].count_ones() * 8; }
    }
    /* first every address, while all still stands where it was, then the bytes, the lowest first */
    let mut keyed: Vec<V> = Vec::new();
    for i in 0..s.met.len() {
        let x = s.met[i];
        /* one written to twice is named twice, and is pointed anew once */
        if i < known && s.met[..i].contains(&x) { continue; }
        match x.tag() {
            T_ARR => { let cap = arrays::laid(x).1; arrays::settle(x, &|v| s.moved(v), &|a| s.part(x, cap, arrays::HEAD, a)); }
            T_OBJ => { let cap = objects::laid(x).1; objects::settle_whole(x, &|v| s.moved(v), &|a| s.part(x, cap, objects::HEAD, a)); }
            _ => if sets::settle(x, &|v| s.moved(v), &|a| s.at(a)) { keyed.push(s.moved(x)); },
        }
    }
    let v = s.moved(v);
    let (mut src, mut dst, mut n) = (0, 0, 0);
    for w in 0..words {
        let (all, mut x) = (s.bits[w], s.bits[w]);
        while x != 0 {
            let i = x.trailing_zeros();
            let run = (x >> i).trailing_ones();
            let (f, t) = (s.base + (w as u32 * 64 + i) * 8, s.to[w] + (all & ((1 << i) - 1)).count_ones() * 8);
            if f == src + n && t == dst + n { n += run * 8; } else { slide(src, dst, n); (src, dst, n) = (f, t, run * 8); }
            x = if i + run == 64 { 0 } else { x >> (i + run) << (i + run) };
        }
    }
    slide(src, dst, n);
    /* nothing holds what is left at a chunk's end, below the new end of it all: it is written over as the rest is */
    #[cfg(feature = "loud")]
    for (a, z) in past { unsafe { std::ptr::write_bytes(ptr::<u8>(a), 0xEE, (z - a) as usize); } }
    /* an object is a key by where it stands */
    for x in keyed { sets::reindex(x); }
    Some((v, Mark { top: to, cur: c as u32 }))
}
fn slide(from: Addr, to: Addr, n: u32) { if from != to { unsafe { std::ptr::copy(ptr::<u8>(from), ptr::<u8>(to), n as usize); } } }
/* how much there is to read of what was written to */
fn room(h: V) -> u32 { match h.tag() { T_ARR => arrays::len(h) * 8, T_OBJ => objects::len(h) * 8, _ => sets::size(h) * 16 } }
