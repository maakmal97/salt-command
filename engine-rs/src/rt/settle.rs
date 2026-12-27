//! A function's answer, moved down to where the function began, so that everything it made on the way can be given back. A price walk makes
//! a list of steps and answers with the last one: without this each walk's steps would stand until the call's end, and one pricing of the
//! book would hold ninety megabytes of them.
//!
//! Nothing but the answer can point at what the function made: a variable of the caller's is only written by a closure the caller handed in,
//! and a function that takes one is not written this way (tools/rustgen.mjs); an object older than the function that was made to point at
//! something newer has pinned the region (heap::barrier), and then nothing is moved.

use super::heap::{at as ptr, Addr};
use super::*;

/* what is moved: a header, or what a grown list or object holds apart from its header. `kind`: 1 a list's header, 2 an object's */
#[derive(Clone, Copy)]
struct Block { from: Addr, size: u32, to: Addr, kind: u8 }
/* an answer of more pieces than this stays where it is, and what was made beside it with it */
const FEW: usize = 64;
static mut LIVE: Vec<Block> = Vec::new();

struct Move { low: Addr, room: u32, size: u32 }
impl Move {
    fn live(&self) -> &'static mut Vec<Block> { unsafe { &mut *std::ptr::addr_of_mut!(LIVE) } }
    fn one(&mut self, from: Addr, size: u32, kind: u8) -> bool {
        let size = (size + 7) & !7;
        self.size += size;
        self.live().push(Block { from, size, to: 0, kind });
        self.live().len() <= FEW && self.size <= self.room
    }
    /* everything of the answer's that the function made; false where it is too much, or holds what cannot be moved (a Set, a function) */
    fn gather(&mut self, v: V) -> bool {
        let a = v.addr();
        if !v.on_heap() || a < self.low || self.live().iter().any(|b| b.from == a) { return true; }
        match v.tag() {
            T_TEXT => self.one(a, text::room(v), 0),
            T_ARR => {
                let (data, cap, inside) = arrays::laid(v);
                if !(if inside { self.one(a, arrays::HEAD + cap * 8, 1) } else { self.one(a, arrays::HEAD, 1) && self.one(data, cap * 8, 0) }) { return false; }
                arrays::items(v).iter().all(|x| self.gather(*x))
            }
            T_OBJ => {
                let (slots, cap, inside) = objects::laid(v);
                if !(if inside { self.one(a, objects::HEAD + cap * 12, 2) } else { self.one(a, objects::HEAD, 2) && self.one(slots, cap * 12, 0) }) { return false; }
                (0..objects::len(v)).all(|i| self.gather(objects::val_at(v, i)))
            }
            _ => v.kind() == dates::DATE && self.one(a, 16, 0),
        }
    }
    fn to(&self, a: Addr) -> Addr { let l = self.live(); l[l.binary_search_by_key(&a, |b| b.from).unwrap_or_else(|_| host::fail("\u{4}engine: an answer moved in part"))].to }
    fn moved(&self, v: V) -> V { if v.on_heap() && v.addr() >= self.low { V::heap(v.tag(), self.to(v.addr())) } else { v } }
}

/// `v` moved down to `low`, with all that it holds from `low` up: the answer where it now stands and the first place free after it. None
/// where it is more than `room` bytes, or more pieces than are worth the moving, and then nothing has been touched.
pub fn down(v: V, low: Addr, room: u32) -> Option<(V, Addr)> {
    let mut m = Move { low, room, size: 0 };
    m.live().clear();
    if !m.gather(v) { return None; }
    let live = m.live();
    live.sort_unstable_by_key(|b| b.from);
    let mut to = low;
    for b in live.iter_mut() { b.to = to; to += b.size; }
    /* first every pointer, while all still stands where it was, then the bytes, lowest first: none lands on one not yet moved */
    for b in live.iter() {
        match b.kind {
            1 => arrays::settle(V::heap(T_ARR, b.from), &|x| m.moved(x), &|data| if data == b.from + arrays::HEAD { b.to + arrays::HEAD } else { m.to(data) }),
            2 => objects::settle(V::heap(T_OBJ, b.from), &|x| m.moved(x), &|slots| if slots == b.from + objects::HEAD { b.to + objects::HEAD } else { m.to(slots) }),
            _ => {}
        }
    }
    let v = m.moved(v);
    for b in live.iter() { unsafe { std::ptr::copy(ptr::<u8>(b.from), ptr::<u8>(b.to), b.size as usize); } }
    Some((v, to))
}
