//! Text. JavaScript counts and cuts text in UTF-16 units; here it is held as UTF-8, a half of a pair standing alone as its own three
//! bytes (WTF-8), so nothing the language can hold is lost. Nearly all of the engine's text is ASCII, where a unit is a byte and every
//! operation is on the bytes as they stand; anything else goes through its UTF-16 units and back (`wide`, `narrow`).

use super::atoms;
use super::heap::{alloc, at};
use super::*;
use crate::jsnum;
use std::cmp::Ordering;

#[repr(C)]
struct Head { len8: u32, len16: u32, atom: u32, pad: u32 }
const HEAD: u32 = 16;

/// New text from its bytes.
pub fn new(b: &[u8]) -> V { new_with(b.len(), units_of(b), |to| lay(to, 0, b)) }
/* `b` written into `to` from `i`. Nearly every text is a code, a day or a word: a few bytes are moved in one or two pieces, which costs a
   fraction of what asking the runtime to move a block does */
#[inline(always)]
fn lay(to: &mut [u8], i: usize, b: &[u8]) {
    let (to, n) = (&mut to[i..i + b.len()], b.len());
    unsafe {
        let (d, s) = (to.as_mut_ptr(), b.as_ptr());
        macro_rules! ends { ($t:ty) => {{ let z = n - std::mem::size_of::<$t>(); (d as *mut $t).write_unaligned((s as *const $t).read_unaligned()); (d.add(z) as *mut $t).write_unaligned((s.add(z) as *const $t).read_unaligned()); }}; }
        if n > 16 { std::ptr::copy_nonoverlapping(s, d, n); } else if n >= 8 { ends!(u64) } else if n >= 4 { ends!(u32) } else if n >= 2 { ends!(u16) } else if n == 1 { *d = *s; }
    }
}
fn units_of(b: &[u8]) -> u32 { if b.is_ascii() { b.len() as u32 } else { atoms::units(b) } }
#[inline]
fn new_with(len8: usize, len16: u32, fill: impl FnOnce(&mut [u8])) -> V {
    if len8 == 0 { return EMPTY; }
    let a = alloc(HEAD + len8 as u32);
    unsafe {
        *at::<Head>(a) = Head { len8: len8 as u32, len16, atom: 0, pad: 0 };
        fill(std::slice::from_raw_parts_mut(at::<u8>(a + HEAD), len8));
    }
    V::heap(T_TEXT, a)
}
/// The bytes of a value known to be text.
#[inline]
pub fn bytes(v: V) -> &'static [u8] {
    if v.tag() == T_ATOM { atoms::bytes(v.addr()) } else { unsafe { let h = &*at::<Head>(v.addr()); std::slice::from_raw_parts(at::<u8>(v.addr() + HEAD), h.len8 as usize) } }
}
/// `s.length`
#[inline]
pub fn units(v: V) -> u32 { if v.tag() == T_ATOM { atoms::atom(v.addr()).len16 } else { unsafe { (*at::<Head>(v.addr())).len16 } } }
/// The bytes a text the call made stands in.
pub fn room(v: V) -> u32 { HEAD + bytes(v).len() as u32 }
#[inline]
fn plain(v: V) -> bool { bytes(v).len() == units(v) as usize }

/// The atom of a text: its number as a key, or as one of a set. A text made by the call keeps the answer beside it.
#[inline]
pub fn atom_of(v: V) -> u32 {
    if v.tag() == T_ATOM { return v.addr(); }
    unsafe {
        let h = at::<Head>(v.addr());
        if (*h).atom != 0 { return (*h).atom - 1; }
        let id = atoms::intern(bytes(v));
        if !host::kept(v.addr()) { (*h).atom = id + 1; }
        id
    }
}
pub fn eq(a: V, b: V) -> bool {
    if a.0 == b.0 { return true; }
    if a.tag() == T_ATOM && b.tag() == T_ATOM { return false; }
    bytes(a) == bytes(b)
}
/// The language's order of two texts, by UTF-16 unit. In UTF-8 the bytes order the same but for a pair against a unit above U+DFFF.
pub fn cmp(a: V, b: V) -> Ordering {
    let (x, y) = (bytes(a), bytes(b));
    if plain(a) || plain(b) { return x.cmp(y); }
    wide(x).cmp(&wide(y))
}

pub fn wide(b: &[u8]) -> Vec<u16> {
    let mut out = Vec::with_capacity(b.len());
    let mut i = 0;
    while i < b.len() {
        let c = b[i] as u32;
        if c < 0x80 { out.push(c as u16); i += 1; }
        else if c < 0xE0 { out.push(((c & 0x1F) << 6 | (b[i + 1] as u32 & 0x3F)) as u16); i += 2; }
        else if c < 0xF0 { out.push(((c & 0x0F) << 12 | (b[i + 1] as u32 & 0x3F) << 6 | (b[i + 2] as u32 & 0x3F)) as u16); i += 3; }
        else {
            let p = ((c & 0x07) << 18 | (b[i + 1] as u32 & 0x3F) << 12 | (b[i + 2] as u32 & 0x3F) << 6 | (b[i + 3] as u32 & 0x3F)) - 0x10000;
            out.push(0xD800 + (p >> 10) as u16);
            out.push(0xDC00 + (p & 0x3FF) as u16);
            i += 4;
        }
    }
    out
}
pub fn put_unit(out: &mut Vec<u8>, p: u32) {
    if p < 0x80 { out.push(p as u8); }
    else if p < 0x800 { out.extend_from_slice(&[0xC0 | (p >> 6) as u8, 0x80 | (p & 0x3F) as u8]); }
    else if p < 0x10000 { out.extend_from_slice(&[0xE0 | (p >> 12) as u8, 0x80 | (p >> 6 & 0x3F) as u8, 0x80 | (p & 0x3F) as u8]); }
    else { out.extend_from_slice(&[0xF0 | (p >> 18) as u8, 0x80 | (p >> 12 & 0x3F) as u8, 0x80 | (p >> 6 & 0x3F) as u8, 0x80 | (p & 0x3F) as u8]); }
}
pub fn narrow(w: &[u16]) -> V {
    let mut out = Vec::with_capacity(w.len() * 3);
    let mut i = 0;
    while i < w.len() {
        let c = w[i] as u32;
        if (0xD800..0xDC00).contains(&c) && i + 1 < w.len() && (0xDC00..0xE000).contains(&(w[i + 1] as u32)) {
            put_unit(&mut out, 0x10000 + ((c - 0xD800) << 10) + (w[i + 1] as u32 - 0xDC00));
            i += 2;
        } else { put_unit(&mut out, c); i += 1; }
    }
    new(&out)
}

/// The parts one after another, each as the language prints it.
pub fn cat(parts: &[V]) -> V {
    match parts.len() { n @ 0..=4 => joined(parts, &mut [EMPTY; 4][..n]), n @ 5..=24 => joined(parts, &mut [EMPTY; 24][..n]), n => joined(parts, &mut vec![EMPTY; n]) }
}
/* a list joined is as many parts as it has rows: they stand in one place whatever their number, so no text is copied twice */
#[inline(never)]
fn joined(parts: &[V], own: &mut [V]) -> V {
    let (mut n8, mut n16, mut last) = (0usize, 0u32, EMPTY);
    for (i, p) in parts.iter().enumerate() {
        let t = p.text();
        own[i] = t;
        let u = units(t);
        if u != 0 { last = if n16 == 0 { t } else { EMPTY }; }
        n8 += bytes(t).len();
        n16 += u;
    }
    if last.0 != EMPTY.0 { return last; }
    let own = &*own;
    let v = new_with(n8, n16, |to| { let mut i = 0; for t in own { let b = bytes(*t); lay(to, i, b); i += b.len(); } });
    /* a high half ending one part and a low half beginning the next are one character from here on */
    if n8 != n16 as usize && own.iter().any(|t| low_first(bytes(*t))) { return narrow(&wide(bytes(v))); }
    v
}
#[inline(always)]
fn low_first(b: &[u8]) -> bool { matches!(b, [0xED, 0xB0..=0xBF, ..]) }
/// `x === a + b` where that is text: whether `x` is the parts one after another, told without making them one.
#[inline(never)]
pub fn is_cat(x: V, parts: &[V]) -> bool {
    let b = if x.is_text() { bytes(x) } else { &[] };
    let (mut i, mut same, mut low) = (0, x.is_text(), false);
    for p in parts {
        /* every part is worked out, the text parted from already or not: one may refuse to be a text */
        let t = bytes(p.text());
        low |= low_first(t);
        same = same && b.len() - i >= t.len() && b[i..i + t.len()] == *t;
        if same { i += t.len(); }
    }
    if low { return x.is_text() && eq(x, cat(parts)); }
    same && i == b.len()
}
/// The units from `a` up to `b`, both already within the text.
pub fn cut(v: V, a: u32, b: u32) -> V {
    if a >= b { return EMPTY; }
    if a == 0 && b == units(v) { return v; }
    if plain(v) { let s = &bytes(v)[a as usize..b as usize]; return new_with(s.len(), s.len() as u32, |to| lay(to, 0, s)); }
    narrow(&wide(bytes(v))[a as usize..b as usize])
}
/// The unit at `i`, as `charCodeAt` reads it.
pub fn unit(v: V, i: u32) -> Option<u16> {
    if i >= units(v) { return None; }
    if plain(v) { Some(bytes(v)[i as usize] as u16) } else { Some(wide(bytes(v))[i as usize]) }
}
pub fn find(v: V, what: V, from: u32) -> Option<u32> {
    let (h, n) = (bytes(v), bytes(what));
    if plain(v) {
        if n.is_empty() { return Some(from.min(units(v))); }
        if n.len() > h.len() { return None; }
        return (from as usize..=h.len() - n.len()).find(|i| &h[*i..*i + n.len()] == n).map(|i| i as u32);
    }
    let (h, n) = (wide(h), wide(n));
    if n.is_empty() { return Some(from.min(h.len() as u32)); }
    if n.len() > h.len() { return None; }
    (from as usize..=h.len() - n.len()).find(|i| h[*i..*i + n.len()] == n[..]).map(|i| i as u32)
}
/// `s.length` of what is known to be text
#[inline(always)] pub fn length(v: V) -> f64 { if v.is_text() { units(v) as f64 } else { v.get(words::k::length).n() } }
/* `what` may end, or begin, with half of a character this text holds whole: by bytes the two are not alike, by units they are */
pub fn starts(v: V, what: V) -> bool {
    let w = what.text();
    let (b, n) = (bytes(w), units(w));
    bytes(v).starts_with(b) || (matches!(b, [.., 0xED, 0xA0..=0xAF, _]) && n <= units(v) && eq(cut(v, 0, n), w))
}
pub fn ends(v: V, what: V) -> bool {
    let w = what.text();
    let (n, all) = (units(w), units(v));
    bytes(v).ends_with(bytes(w)) || (low_first(bytes(w)) && n <= all && eq(cut(v, all - n, all), w))
}
/// `s.charAt(i)`
pub fn char_at(v: V, i: f64) -> V { let i = if i != i { 0.0 } else { i.trunc() }; if i < 0.0 || i >= units(v) as f64 { EMPTY } else { cut(v, i as u32, i as u32 + 1) } }
/// `s.charCodeAt(i)`
pub fn code_at(v: V, i: f64) -> f64 { let i = if i != i { 0.0 } else { i.trunc() }; if i < 0.0 { return f64::NAN; } if i >= units(v) as f64 { return f64::NAN; } unit(v, i as u32).map_or(f64::NAN, |c| c as f64) }
pub fn trim(v: V) -> V {
    let b = bytes(v);
    if plain(v) {
        let space = |c: &u8| matches!(*c, 9..=13 | 32);
        let from = b.iter().position(|c| !space(c)).unwrap_or(b.len());
        let to = b.iter().rposition(|c| !space(c)).map_or(from, |i| i + 1);
        return cut(v, from as u32, to as u32);
    }
    let w = wide(b);
    let space = |c: &u16| char::from_u32(*c as u32).is_some_and(jsnum::js_space);
    let from = w.iter().position(|c| !space(c)).unwrap_or(w.len());
    let to = w.iter().rposition(|c| !space(c)).map_or(from, |i| i + 1);
    cut(v, from as u32, to as u32)
}
/* What the host alone knows of a text's letters. Half of a character written in two (an emoji's first unit, taken by itself) has no other case
   and no other form, and would not cross as it stands: the host is asked about what is between. */
fn by_host(what: u32, v: V) -> V {
    let b = bytes(v);
    let half = |i: &usize| b[*i] == 0xED && b.get(*i + 1).is_some_and(|c| *c >= 0xA0);
    if !(0..b.len()).any(|i| half(&i)) { return host::text(what, v); }
    let (mut out, mut from) = (Vec::with_capacity(b.len()), 0);
    for i in (0..b.len()).filter(half) {
        if i > from { out.extend_from_slice(bytes(host::text(what, new(&b[from..i])))); }
        out.extend_from_slice(&b[i..i + 3]);
        from = i + 3;
    }
    if from < b.len() { out.extend_from_slice(bytes(host::text(what, new(&b[from..])))); }
    new(&out)
}
pub fn lower(v: V) -> V { if plain(v) { if bytes(v).iter().any(|c| c.is_ascii_uppercase()) { new(&bytes(v).to_ascii_lowercase()) } else { v } } else { by_host(host::LOWER, v) } }
pub fn upper(v: V) -> V { if plain(v) { if bytes(v).iter().any(|c| c.is_ascii_lowercase()) { new(&bytes(v).to_ascii_uppercase()) } else { v } } else { by_host(host::UPPER, v) } }
/// `s.normalize(form)`: ASCII is itself in every form; anything else is the runtime's own tables, which the crate does not carry.
pub fn normalize(v: V, form: V) -> V { if plain(v) { v } else { by_host(if bytes(form) == b"NFD" { host::NFD } else { host::NFC }, v) } }
pub fn split(v: V, by: V) -> V {
    let out = arrays::new(0);
    if by.is_undef() { arrays::push(out, v); return out; }
    let by = by.text();
    if units(by) == 0 { for i in 0..units(v) { arrays::push(out, cut(v, i, i + 1)); } return out; }
    let mut from = 0;
    while let Some(i) = find(v, by, from) { arrays::push(out, cut(v, from, i)); from = i + units(by); }
    arrays::push(out, cut(v, from, units(v)));
    out
}
pub fn pad_start(v: V, to: f64, with: V) -> V {
    let (n, want) = (units(v), if to > 0.0 { to as u32 } else { 0 });
    let w = units(with);
    if want <= n || w == 0 { return v; }
    let mut parts = Vec::new();
    let mut left = want - n;
    while left > 0 { let k = left.min(w); parts.push(cut(with, 0, k)); left -= k; }
    parts.push(v);
    cat(&parts)
}

/* ---- numbers as text ---- */

pub const POW10: [f64; 23] = [1e0, 1e1, 1e2, 1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9, 1e10, 1e11, 1e12, 1e13, 1e14, 1e15, 1e16, 1e17, 1e18, 1e19, 1e20, 1e21, 1e22];
/// Room for any number the language prints.
pub type Room = [u8; 32];

fn put_int(to: &mut Room, mut end: usize, mut n: u64) -> usize { loop { end -= 1; to[end] = b'0' + (n % 10) as u8; n /= 10; if n == 0 { return end; } } }
/* `n` written with `d` decimals, ending at the room's end; the answer is where it begins */
fn put_dec(to: &mut Room, n: u64, d: usize, neg: bool) -> usize {
    let mut i = to.len();
    if d > 0 {
        let p = POW10[d] as u64;
        let (whole, mut part) = (n / p, n % p);
        for _ in 0..d { i -= 1; to[i] = b'0' + (part % 10) as u8; part /= 10; }
        i -= 1;
        to[i] = b'.';
        i = put_int(to, i, whole);
    } else { i = put_int(to, i, n); }
    if neg { i -= 1; to[i] = b'-'; }
    i
}
/// `String(x)` for a number, into `to`: the bytes from the answer to the end. A whole number under 1e15, and a number that is some whole
/// number over 10 to 10^6 with at most fifteen digits, print those digits: fifteen digits or fewer name one double and one only, so the
/// fewest decimals that give the number back are the language's shortest. Anything else is jsnum's.
pub fn number(x: f64, to: &mut Room) -> usize {
    let a = x.abs();
    if a < 1e15 {
        if a == a.trunc() { return put_dec(to, a as u64, 0, x < 0.0); }
        let mut d = 1;
        while d <= 6 {
            let n = (a * POW10[d]).round();
            if n >= 1e15 { break; }
            if n / POW10[d] == a { return put_dec(to, n as u64, d, x < 0.0); }
            d += 1;
        }
    }
    let s = jsnum::to_js_string(x);
    let i = to.len() - s.len();
    to[i..].copy_from_slice(s.as_bytes());
    i
}
pub fn of_number(x: f64) -> V {
    let mut r: Room = [0; 32];
    let i = number(x, &mut r);
    let s = &r[i..];
    new_with(s.len(), s.len() as u32, |to| lay(to, 0, s))
}

/* |x| to `d` decimals as the whole number of its last place, by the language's rule: the nearest, an exact tie to the larger. `y` is
   the product rounded, `e` what the rounding lost (Dekker's product, exact here), so the tie is told from its neighbours exactly. None
   where the product is past the whole numbers a double holds one by one. */
#[inline]
fn places(a: f64, d: usize) -> Option<f64> {
    let p = POW10[d];
    let y = a * p;
    if y >= 4_503_599_627_370_496.0 { return None; }
    let f = y.floor();
    let r = (y - f) - 0.5;
    if r > 1e-3 { return Some(f + 1.0); }
    if r < -1e-3 { return Some(f); }
    const S: f64 = 134_217_729.0;
    let (ca, cp) = (S * a, S * p);
    let (ah, ph) = (ca - (ca - a), cp - (cp - p));
    let (al, pl) = (a - ah, p - ph);
    let e = ((ah * ph - y) + ah * pl + al * ph) + al * pl;
    Some(if r + e >= 0.0 { f + 1.0 } else { f })
}
/// `+x.toFixed(d)`: no text is made. The whole number of the last place over a power of ten, both exact, divides to the double its
/// decimal text reads as.
#[inline]
pub fn fix(x: f64, d: usize) -> f64 {
    if x != x { return x; }
    let a = x.abs();
    if d < POW10.len() { if let Some(n) = places(a, d) { let q = n / POW10[d]; return if x < 0.0 { -q } else { q }; } }
    fix_far(x, d)
}
#[cold]
#[inline(never)]
fn fix_far(x: f64, d: usize) -> f64 { jsnum::from_js_str(&jsnum::to_fixed(x, d as u32)) }
/// `x.toFixed(d)`
pub fn fixed(x: f64, d: usize) -> V {
    if x == x && d <= 15 {
        if let Some(n) = places(x.abs(), d) {
            let mut r: Room = [0; 32];
            let i = put_dec(&mut r, n as u64, d, x < 0.0);
            let s = &r[i..];
            return new_with(s.len(), s.len() as u32, |to| to.copy_from_slice(s));
        }
    }
    new(jsnum::to_fixed(x, d as u32).as_bytes())
}
/// `+s` for text: plain digits with at most one point and fifteen of them are read at once (both parts exact), anything else by jsnum.
pub fn to_number(v: V) -> f64 {
    let b = bytes(v);
    if let Some(x) = digits(b) { return x; }
    match std::str::from_utf8(b) { Ok(s) => jsnum::from_js_str(s), Err(_) => f64::NAN }
}
pub fn digits(b: &[u8]) -> Option<f64> {
    let (neg, b) = match b.first() { Some(b'-') => (true, &b[1..]), _ => (false, b) };
    if b.is_empty() || b.len() > 16 { return None; }
    let (mut n, mut point, mut seen) = (0u64, None, 0);
    for (i, c) in b.iter().enumerate() {
        if *c == b'.' { if point.is_some() { return None; } point = Some(b.len() - 1 - i); }
        else if c.is_ascii_digit() { n = n * 10 + (*c - b'0') as u64; seen += 1; }
        else { return None; }
    }
    if seen == 0 || seen > 15 { return None; }
    let x = n as f64 / POW10[point.unwrap_or(0)];
    Some(if neg { -x } else { x })
}
