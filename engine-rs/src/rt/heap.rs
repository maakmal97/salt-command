//! The engine's memory for one call: a bump arena, given back whole when the call ends.
//!
//! JavaScript's values live until its collector finds them; here nothing is collected. Every object, array and text a call makes is
//! taken off the top of the arena, and the call's end puts the top back. Two things keep a long call small:
//!
//!   Region   a function that answers a figure or a yes/no leaves nothing behind but that answer, so what it made is given back when it
//!            returns (the translator writes `let _r = Region::new();` at the top of such a function)
//!   barrier  unless something older was made to point at something the function made: the write that did so pins every region opened
//!            between the two, and a pinned region gives nothing back
//!
//! An address grows with age: a chunk is only ever added above the last, and the top only climbs between resets. So "older" is "at a
//! lower address", which is the whole of the barrier's test.

use super::V;

pub type Addr = u32;

/* wasm32: an address is the pointer. A native build (cargo test) keeps the arena in one reserved block and an address is an offset
   into it, so the same 32 bits serve both. */
#[cfg(target_arch = "wasm32")]
#[inline(always)]
pub fn at<T>(a: Addr) -> *mut T { a as usize as *mut T }
#[cfg(not(target_arch = "wasm32"))]
static mut BASE: *mut u8 = std::ptr::null_mut();
#[cfg(not(target_arch = "wasm32"))]
#[inline(always)]
pub fn at<T>(a: Addr) -> *mut T { unsafe { BASE.add(a as usize) as *mut T } }

#[derive(Clone, Copy)]
struct Chunk { start: u32, end: u32 }
const MAX_CHUNKS: usize = 256;
static mut CHUNKS: [Chunk; MAX_CHUNKS] = [Chunk { start: 0, end: 0 }; MAX_CHUNKS];
static mut MADE: usize = 0;
static mut CUR: usize = 0;
static mut TOP: u32 = 0;
static mut END: u32 = 0;

/// Where the arena stands: what a region or the call's end puts back.
#[derive(Clone, Copy)]
pub struct Mark { top: u32, cur: u32 }

#[inline(always)]
pub fn alloc(bytes: u32) -> Addr {
    unsafe {
        let a = TOP;
        let e = a + ((bytes + 7) & !7);
        if e <= END && a != 0 { TOP = e; a } else { more(bytes) }
    }
}

#[cold]
#[inline(never)]
fn more(bytes: u32) -> Addr {
    let need = (bytes + 7) & !7;
    unsafe {
        while CUR + 1 < MADE {
            CUR += 1;
            let c = CHUNKS[CUR];
            TOP = c.start;
            END = c.end;
            if END - TOP >= need { let a = TOP; TOP += need; return a; }
        }
        let last = if MADE > 0 { CHUNKS[MADE - 1].end - CHUNKS[MADE - 1].start } else { 0 };
        let size = need.max((last * 2).clamp(if cfg!(feature = "loud") { 1 << 16 } else { 1 << 20 }, 1 << 25));
        let start = grow(size);
        if start == 0 || MADE == MAX_CHUNKS { super::host::fail("\u{4}no memory left"); }
        let size = (size + 0xffff) & !0xffff;
        CHUNKS[MADE] = Chunk { start, end: start + size };
        CUR = MADE;
        MADE += 1;
        TOP = start + need;
        END = start + size;
        start
    }
}
#[cfg(target_arch = "wasm32")]
fn grow(size: u32) -> u32 {
    let pages = (size as usize).div_ceil(65536);
    let was = core::arch::wasm32::memory_grow(0, pages);
    if was == usize::MAX { 0 } else { (was * 65536) as u32 }
}
#[cfg(not(target_arch = "wasm32"))]
fn grow(size: u32) -> u32 {
    const ROOM: usize = 1 << 31;
    unsafe {
        if BASE.is_null() { BASE = std::alloc::alloc(std::alloc::Layout::from_size_align(ROOM, 65536).unwrap()); }
        let start = if MADE == 0 { 65536 } else { CHUNKS[MADE - 1].end };
        if start as usize + size as usize + 65536 > ROOM { 0 } else { start }
    }
}

/// The top of the arena as it stands.
pub fn top() -> Addr { unsafe { TOP } }
pub fn mark() -> Mark { unsafe { if TOP == 0 { alloc(8); } Mark { top: TOP, cur: CUR as u32 } } }
/// Everything made since `m` is given back. Only the call's own end and a Region may do it.
pub fn reset(m: Mark) { #[cfg(feature = "loud")] spoil(m); unsafe { TOP = m.top; CUR = m.cur as usize; END = CHUNKS[CUR].end; } }
/* the bench only: what is given back is written over, so that anything still pointing there answers wrongly at once and not one day */
#[cfg(feature = "loud")]
fn spoil(m: Mark) {
    unsafe {
        for i in m.cur as usize..=CUR {
            let (from, to) = (if i == m.cur as usize { m.top } else { CHUNKS[i].start }, if i == CUR { TOP } else { CHUNKS[i].end });
            std::ptr::write_bytes(at::<u8>(from), 0xEE, to.saturating_sub(from) as usize);
        }
    }
}
/// Bytes the arena holds, in every chunk: the loader drops an instance that has grown past its line.
pub fn held() -> u32 { unsafe { let mut n = 0; for c in &(&*std::ptr::addr_of!(CHUNKS))[..MADE] { n += c.end - c.start; } n } }

#[derive(Clone, Copy)]
struct Open { m: Mark, pinned: bool }
const DEEP: usize = 1024;
static mut OPEN: [Open; DEEP] = [Open { m: Mark { top: 0, cur: 0 }, pinned: true }; DEEP];
static mut DEPTH: usize = 0;

pub struct Region(());
impl Region {
    #[inline(never)]
    #[allow(clippy::new_without_default)]
    pub fn new() -> Region {
        unsafe {
            if DEPTH < DEEP { OPEN[DEPTH] = Open { m: mark(), pinned: false }; #[cfg(feature = "page")] sweep::open(DEPTH); }
            DEPTH += 1;
        }
        Region(())
    }
}
impl Drop for Region {
    #[inline(never)]
    fn drop(&mut self) {
        unsafe {
            #[cfg(test)] if std::thread::panicking() { return; } DEPTH -= 1;
            if DEPTH < DEEP && !OPEN[DEPTH].pinned { reset(OPEN[DEPTH].m); } #[cfg(feature = "page")] if DEPTH < DEEP && OPEN[DEPTH].pinned { sweep::shut(DEPTH, super::UNDEF); }
        }
    }
}
/* less than this is not worth looking at the answer for */
const SCRAPS: u32 = 2048;
impl Region {
    /// What the function answers: its own making is moved down to where the function began (settle.rs) and the rest given back.
    #[inline(never)]
    fn close(self, v: V) -> V {
        unsafe {
            let depth = DEPTH - 1;
            if depth >= DEEP || OPEN[depth].pinned || (v.on_heap() && v.addr() >= OPEN[depth].m.top) {
                std::mem::forget(self);
                DEPTH = depth;
                #[cfg(feature = "page")] if depth < DEEP && OPEN[depth].pinned { return sweep::shut(depth, v); } if depth >= DEEP || OPEN[depth].pinned { return v; }
                let m = OPEN[depth].m;
                let end = CHUNKS[m.cur as usize].end;
                let made = if CUR as u32 == m.cur { TOP - m.top } else { end - m.top };
                if made < SCRAPS { return v; }
                let Some((v, top)) = super::settle::down(v, m.top, made / 2) else { #[cfg(feature = "page")] return sweep::shut(depth, v); #[cfg(not(feature = "page"))] return v };
                reset(Mark { top, cur: m.cur });
                return v;
            }
        }
        v
    }
}
/// A function that answers with a value: what it made and does not answer with is given back when it returns.
#[inline(always)]
pub fn tidy(f: impl FnOnce() -> V) -> V { let r = Region::new(); let v = f(); r.close(v) }

/// The regions open now: kept across a caught refusal, which leaves without closing its own.
pub fn depth() -> usize { unsafe { DEPTH } }
pub fn set_depth(n: usize) { unsafe { DEPTH = n; } }

/// `v` is kept outside the arena until the call ends (a module's own table for one call): no region open now may give it back.
pub fn stays(v: V) -> V { unsafe { for o in &mut (&mut *std::ptr::addr_of_mut!(OPEN))[..DEPTH.min(DEEP)] { o.pinned = true; } #[cfg(feature = "page")] sweep::fix(DEPTH.min(DEEP)); } v }

/// What of the call now running outlasts it, because something that stands was made to name it: nothing, the words it met, or all it made.
pub const NAMES: u32 = 1;
pub const ALL: u32 = 2;
static mut STANDS: u32 = 0;
pub fn stands() -> u32 { unsafe { STANDS } }
pub fn set_stands(n: u32) { unsafe { STANDS = n; } }

/// `holder` now points at `held`: every region opened after the one and at or before the other must keep what it made.
#[inline(always)]
pub fn barrier(holder: Holder, held: V) { if held.on_heap() { if held.addr() > stood(holder) { pin(holder, held.addr()); } } else if held.tag() == super::T_ATOM { named(stood(holder), held.addr()); } }
/// `holder` now names an atom. A word has no place here for a region to give back, but its number goes with the call that met it, and the next word
/// takes it: so where the holder outlasts the call, the words of the call do.
#[inline(always)]
pub fn named(holder: Addr, atom: u32) { if super::hold::met(atom) && super::host::kept(holder) { names(holder); } }
#[inline(never)]
fn names(holder: Addr) {
    if super::host::fixed(holder) { super::host::fail("\u{4}engine: a constant is written to"); }
    unsafe { STANDS = STANDS.max(NAMES); }
    super::hold::wrote(holder);
}
#[inline(never)]
pub fn pin(who: Holder, held: Addr) { let holder = stood(who);
    /* a constant may never point at what a call made: the call's end gives that back. What a caller holds here may, and then nothing this
       call made is given back until the caller lets go */
    if super::host::kept(holder) { if super::host::fixed(holder) { super::host::fail("\u{4}engine: a constant is written to"); } unsafe { STANDS = ALL; } super::hold::wrote(holder); }
    unsafe {
        let mut i = DEPTH.min(DEEP); #[cfg(feature = "page")] let mut told = false;
        while i > 0 {
            i -= 1;
            let t = OPEN[i].m.top;
            if t <= holder { break; }
            if t <= held { OPEN[i].pinned = true; #[cfg(feature = "page")] { told = true; } }
        } #[cfg(feature = "page")] if told { sweep::wrote(who); }
    }
}
/* who is written to: where it stands, and on the page its kind too, for sweep.rs to read what it holds */
#[cfg(not(feature = "page"))]
pub type Holder = Addr;
#[cfg(not(feature = "page"))]
#[inline(always)]
pub fn who(_: u32, a: Addr) -> Holder { a }
#[cfg(not(feature = "page"))]
#[inline(always)]
fn stood(h: Holder) -> Addr { h }
#[cfg(feature = "page")]
pub type Holder = V;
#[cfg(feature = "page")]
#[inline(always)]
pub fn who(tag: u32, a: Addr) -> Holder { V::heap(tag, a) }
#[cfg(feature = "page")]
#[inline(always)]
fn stood(h: Holder) -> Addr { h.addr() }
/* on the Desk's page, where a render keeps its answers: what a pinned region made, and nothing holds, is given back too */
#[cfg(feature = "page")]
#[path = "sweep.rs"]
pub mod sweep;
/// The same for a function that does not go round itself but calls one that does: what that one left goes too. The page's alone, whose book grows by the year.
#[cfg(feature = "page")]
macro_rules! tidy_page { ($body:block) => { $crate::rt::tidy(|| -> $crate::rt::V { $body }) } }
#[cfg(not(feature = "page"))]
macro_rules! tidy_page { ($body:block) => { $body } }
pub(crate) use tidy_page;
#[cfg(feature = "page")]
macro_rules! region_page { () => { let _r = $crate::rt::Region::new(); } }
#[cfg(not(feature = "page"))]
macro_rules! region_page { () => {} }
pub(crate) use region_page;
