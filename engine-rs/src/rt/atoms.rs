//! Interned text. Every key of an object, and every word the engine's own code names, is an atom: a number that stands for one text and
//! for no other, so a key is found and two words are told apart by comparing numbers.
//!
//! The words of the code itself (words.rs, written by tools/rustgen.mjs) have fixed numbers known while compiling; `k::qty` is a key and
//! `s!("salt")` a word, and a name the code does not know does not compile. Text met while running is given the next number, and those
//! numbers are taken back when the call ends.

use super::words::WORDS;

/// A key: an atom's number.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
#[repr(transparent)]
pub struct K(pub u32);

#[repr(C)]
pub struct Atom { pub ptr: *const u8, pub len8: u32, pub len16: u32, hash: u32, next: u32, /* the array index this text writes ("0", "12"), or NOT */ pub index: u32 }
pub const NOT: u32 = u32::MAX;
const BUCKETS: usize = 8192;
static mut HEADS: [u32; BUCKETS] = [0; BUCKETS];
static mut ATOMS: Vec<Atom> = Vec::new();
/* the text of atoms met while running: blocks of its own, so a region's end never takes an atom's text with it */
static mut BLOCKS: Vec<Vec<u8>> = Vec::new();

#[inline(always)]
pub fn atoms() -> &'static mut Vec<Atom> { unsafe { &mut *std::ptr::addr_of_mut!(ATOMS) } }
#[inline(always)]
pub fn atom(id: u32) -> &'static Atom { unsafe { atoms().get_unchecked(id as usize) } }
#[inline(always)]
pub fn bytes(id: u32) -> &'static [u8] { let a = atom(id); unsafe { std::slice::from_raw_parts(a.ptr, a.len8 as usize) } }

pub fn hash(b: &[u8]) -> u32 {
    let mut h: u64 = 0xcbf2_9ce4_8422_2325 ^ b.len() as u64;
    let mut c = b.chunks_exact(8);
    for w in &mut c { h = (h ^ u64::from_le_bytes(w.try_into().unwrap())).wrapping_mul(0x9e37_79b9_7f4a_7c15); h ^= h >> 29; }
    for x in c.remainder() { h = (h ^ *x as u64).wrapping_mul(0x0000_0100_0000_01b3); }
    h = h.wrapping_mul(0x9e37_79b9_7f4a_7c15);
    (h >> 32) as u32
}
/// UTF-16 units of text held as (generalised) UTF-8: a four-byte form is two.
pub fn units(b: &[u8]) -> u32 { let mut n = 0u32; for x in b { n += ((*x & 0xC0) != 0x80) as u32 + (*x >= 0xF0) as u32; } n }
fn index_of(b: &[u8]) -> u32 {
    if b.is_empty() || b.len() > 10 || (b[0] == b'0' && b.len() > 1) { return NOT; }
    let mut n = 0u64;
    for c in b { if !c.is_ascii_digit() { return NOT; } n = n * 10 + (c - b'0') as u64; }
    if n >= NOT as u64 { NOT } else { n as u32 }
}
fn add(ptr: *const u8, b: &[u8], h: u32) -> u32 {
    let id = atoms().len() as u32;
    let slot = h as usize & (BUCKETS - 1);
    unsafe {
        atoms().push(Atom { ptr, len8: b.len() as u32, len16: units(b), hash: h, next: HEADS[slot], index: index_of(b) });
        HEADS[slot] = id + 1;
    }
    id
}
/// The code's own words, at the module's first use.
pub fn start() {
    if !atoms().is_empty() { return; }
    atoms().reserve(WORDS.len() + 4096);
    for w in WORDS.iter() { add(w.as_ptr(), w.as_bytes(), hash(w.as_bytes())); }
}
/// The number of this text, if it has one.
pub fn find(b: &[u8], h: u32) -> Option<u32> {
    let mut i = unsafe { HEADS[h as usize & (BUCKETS - 1)] };
    while i != 0 {
        let a = atom(i - 1);
        if a.hash == h && a.len8 as usize == b.len() && bytes(i - 1) == b { return Some(i - 1); }
        i = a.next;
    }
    None
}
/// The number of this text, given one now if it has none.
pub fn intern(b: &[u8]) -> u32 {
    let h = hash(b);
    if let Some(i) = find(b, h) { return i; }
    let blocks = unsafe { &mut *std::ptr::addr_of_mut!(BLOCKS) };
    if blocks.last().is_none_or(|x| x.capacity() - x.len() < b.len()) { blocks.push(Vec::with_capacity(b.len().max(1 << 16))); }
    let block = blocks.last_mut().unwrap();
    let from = block.len();
    block.extend_from_slice(b);
    let ptr = unsafe { block.as_ptr().add(from) };
    add(ptr, b, h)
}
/// Where the list stands, and back to there: the call's end takes back what the call named, and its text.
#[derive(Clone, Copy)]
pub struct Mark { atoms: usize, blocks: usize, used: usize }
pub fn mark() -> Mark { let b = unsafe { &*std::ptr::addr_of!(BLOCKS) }; Mark { atoms: atoms().len(), blocks: b.len(), used: b.last().map_or(0, |x| x.len()) } }
pub fn reset(m: Mark) {
    let all = atoms();
    while all.len() > m.atoms {
        let a = all.pop().unwrap();
        unsafe { HEADS[a.hash as usize & (BUCKETS - 1)] = a.next; }
    }
    let blocks = unsafe { &mut *std::ptr::addr_of_mut!(BLOCKS) };
    /* one block is kept for the next call to write in */
    blocks.truncate(m.blocks.max(1));
    if let Some(b) = blocks.last_mut() { b.truncate(if m.blocks == 0 { 0 } else { m.used }); }
}

/// The number of a word of the code, found while compiling: one that is not in words.rs does not compile.
pub const fn word(w: &str) -> u32 {
    let b = w.as_bytes();
    let order = &super::words::ORDER;
    let (mut lo, mut hi) = (0usize, order.len());
    while lo < hi {
        let mid = (lo + hi) / 2;
        let x = WORDS[order[mid] as usize].as_bytes();
        let mut i = 0;
        while i < x.len() && i < b.len() && x[i] == b[i] { i += 1; }
        let less = if i == b.len() { false } else if i == x.len() { true } else { x[i] < b[i] };
        if less { lo = mid + 1; } else { hi = mid; }
    }
    if lo < order.len() {
        let x = WORDS[order[lo] as usize].as_bytes();
        if x.len() == b.len() { let mut i = 0; while i < x.len() && x[i] == b[i] { i += 1; } if i == x.len() { return order[lo] as u32; } }
    }
    panic!("this word is not in rt/words.rs: node tools/rustgen.mjs --sync writes it")
}
