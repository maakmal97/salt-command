//! JSON.parse and JSON.stringify, and the same two with the wire's marks in them (wire.rs).

use super::atoms::NOT;
use super::*;

/* ---- reading ---- */

/// What the reader does with a text that begins "\u{0}": the wire's marks, or nothing in particular.
pub type Marked<'a> = &'a dyn Fn(&[u8]) -> V;
pub struct Reader<'a> {
    b: &'a [u8], i: usize, marked: Option<Marked<'a>>,
    vals: Vec<V>, keys: Vec<K>, scratch: Vec<u8>,
    /// every object and list in the order each opens, for the wire: an argument's own number is its place here and one more
    pub met: bool,
    pub share: Option<&'a std::cell::RefCell<Vec<V>>>,
}
type R = Option<V>;
impl<'a> Reader<'a> {
    pub fn new(b: &'a [u8], marked: Option<Marked<'a>>) -> Self { Reader { b, i: 0, marked, vals: vec![], keys: vec![], scratch: vec![], met: false, share: None } }
    /// The one value of the text, or None where it is not JSON.
    pub fn whole(&mut self) -> R { self.ws(); let v = self.value()?; self.ws(); if self.i == self.b.len() { Some(v) } else { None } }
    #[inline(always)] fn peek(&self) -> u8 { if self.i < self.b.len() { self.b[self.i] } else { 0 } }
    #[inline(always)] fn ws(&mut self) { while matches!(self.peek(), b' ' | b'\n' | b'\r' | b'\t') { self.i += 1; } }
    fn lit(&mut self, w: &[u8], v: V) -> R { if self.b[self.i..].starts_with(w) { self.i += w.len(); Some(v) } else { None } }
    fn value(&mut self) -> R {
        match self.peek() {
            b'"' => self.string(),
            b'{' => self.object(),
            b'[' => self.array(),
            b't' => self.lit(b"true", TRUE),
            b'f' => self.lit(b"false", FALSE),
            b'n' => self.lit(b"null", NULL),
            _ => self.number(),
        }
    }
    fn number(&mut self) -> R {
        let b = self.b;
        let st = self.i;
        let mut i = st;
        let more = |i: usize| i < b.len() && b[i].is_ascii_digit();
        if i < b.len() && b[i] == b'-' { i += 1; }
        if !more(i) { return None; }
        if b[i] == b'0' { i += 1; } else { while more(i) { i += 1; } }
        if i < b.len() && b[i] == b'.' { i += 1; if !more(i) { return None; } while more(i) { i += 1; } }
        let plain = i;
        if i < b.len() && (b[i] | 32) == b'e' { i += 1; if i < b.len() && (b[i] == b'+' || b[i] == b'-') { i += 1; } if !more(i) { return None; } while more(i) { i += 1; } }
        self.i = i;
        if plain == i { if let Some(x) = text::digits(&b[st..i]) { return Some(V::num(x)); } }
        Some(V::num(std::str::from_utf8(&b[st..i]).ok()?.parse::<f64>().ok()?))
    }
    /* the characters between two quotes: as they stand where nothing is escaped, else in `scratch` */
    fn chars(&mut self) -> Option<Result<(usize, usize), ()>> {
        self.i += 1;
        let st = self.i;
        let b = self.b;
        let mut i = st;
        while i < b.len() && b[i] != b'"' && b[i] != b'\\' && b[i] >= 0x20 { i += 1; }
        if i >= b.len() { return None; }
        if b[i] == b'"' { self.i = i + 1; return Some(Ok((st, i))); }
        self.scratch.clear();
        self.scratch.extend_from_slice(&b[st..i]);
        let mut high = 0u32;
        loop {
            if i >= b.len() { return None; }
            let c = b[i];
            if c == b'"' { self.i = i + 1; return Some(Err(())); }
            if c < 0x20 { return None; }
            if c != b'\\' { self.scratch.push(c); i += 1; high = 0; if c >= 0x80 { self.halves(); } continue; }
            let e = *b.get(i + 1)?;
            i += 2;
            let was = high;
            high = 0;
            match e {
                b'"' | b'\\' | b'/' => self.scratch.push(e),
                b'b' => self.scratch.push(8), b'f' => self.scratch.push(12), b'n' => self.scratch.push(10), b'r' => self.scratch.push(13), b't' => self.scratch.push(9),
                b'u' => {
                    let h = b.get(i..i + 4)?;
                    if !h.iter().all(u8::is_ascii_hexdigit) { return None; }
                    let u = u32::from_str_radix(std::str::from_utf8(h).ok()?, 16).ok()?;
                    i += 4;
                    if (0xDC00..0xE000).contains(&u) && was != 0 {
                        let n = self.scratch.len() - 3;
                        self.scratch.truncate(n);
                        text::put_unit(&mut self.scratch, 0x10000 + ((was - 0xD800) << 10) + (u - 0xDC00));
                    } else { text::put_unit(&mut self.scratch, u); if (0xD800..0xDC00).contains(&u) { high = u; } else { self.halves(); } }
                }
                _ => return None,
            }
        }
    }
    /* two halves of one character side by side, one written raw and one escaped, are that character */
    fn halves(&mut self) {
        let n = self.scratch.len();
        if n < 6 { return; }
        if let [0xED, h @ 0xA0..=0xAF, hh, 0xED, l @ 0xB0..=0xBF, ll] = self.scratch[n - 6..] {
            let half = |a: u8, b: u8| 0xD000 | ((a as u32 & 0x3F) << 6) | (b as u32 & 0x3F);
            self.scratch.truncate(n - 6);
            text::put_unit(&mut self.scratch, 0x10000 + ((half(h, hh) - 0xD800) << 10) + (half(l, ll) - 0xDC00));
        }
    }
    fn string(&mut self) -> R {
        let got = self.chars()?;
        let b = match got { Ok((a, z)) => &self.b[a..z], Err(()) => &self.scratch[..] };
        if b.first() == Some(&0) { if let Some(f) = self.marked { return Some(f(b)); } }
        /* a short text is met again and again (a code, a day, a word), so it is one atom and compares as a number */
        Some(if b.len() <= 24 { V::atom(atoms::intern(b)) } else { text::new(b) })
    }
    fn key(&mut self) -> Option<K> {
        if self.peek() != b'"' { return None; }
        let got = self.chars()?;
        let b = match got { Ok((a, z)) => &self.b[a..z], Err(()) => &self.scratch[..] };
        Some(K(atoms::intern(b)))
    }
    /* the number of the object now opening, 0 where nobody counts */
    fn open(&mut self) -> usize { match self.share { Some(m) => { let mut m = m.borrow_mut(); m.push(UNDEF); m.len() } None => 0 } }
    fn close(&mut self, no: usize, v: V) { if let Some(m) = self.share { m.borrow_mut()[no - 1] = v; } }
    fn array(&mut self) -> R {
        let no = self.open();
        self.i += 1;
        let base = self.vals.len();
        self.ws();
        if self.peek() == b']' { self.i += 1; } else {
            loop {
                self.ws();
                let v = self.value()?;
                self.vals.push(v);
                self.ws();
                match self.peek() { b',' => self.i += 1, b']' => { self.i += 1; break; } _ => return None }
            }
        }
        let v = match self.vals.get(base) {
            Some(m) if *m == wire::SETS => { let v = sets::set_of(arrays::of(&self.vals[base + 1..])); if self.met { *sets::no(v) = no as u32; } v }
            Some(m) if *m == wire::MAPS => { let v = sets::new_map(); for p in self.vals[base + 1..].chunks_exact(2) { sets::map_set(v, p[0], p[1]); } if self.met { *sets::no(v) = no as u32; } v }
            _ => { let v = arrays::of(&self.vals[base..]); if self.met { arrays::arr(v).no = no as u32; } v }
        };
        self.vals.truncate(base);
        if no > 0 { self.close(no, v); }
        Some(v)
    }
    fn object(&mut self) -> R {
        let no = self.open();
        self.i += 1;
        let (base, kbase) = (self.vals.len(), self.keys.len());
        let (mut mask, mut odd) = (0u64, false);
        self.ws();
        if self.peek() == b'}' { self.i += 1; } else {
            loop {
                self.ws();
                let key = self.key()?;
                self.ws();
                if self.peek() != b':' { return None; }
                self.i += 1;
                self.ws();
                let v = self.value()?;
                /* a key met twice, or one that is an array index, is not simply next */
                let bit = 1u64 << (key.0 & 63);
                if (mask & bit != 0 && self.keys[kbase..].contains(&key)) || atoms::atom(key.0).index != NOT { odd = true; }
                mask |= bit;
                self.keys.push(key);
                self.vals.push(v);
                self.ws();
                match self.peek() { b',' => self.i += 1, b'}' => { self.i += 1; break; } _ => return None }
            }
        }
        let (ks, vs) = (&self.keys[kbase..], &self.vals[base..]);
        let v = if odd { let v = objects::new(ks.len() as u32); for (key, x) in ks.iter().zip(vs) { objects::define(v, *key, *x); } v } else { objects::lit(ks, vs) };
        self.keys.truncate(kbase);
        self.vals.truncate(base);
        if self.met { objects::obj(v).no = no as u32; }
        if no > 0 { self.close(no, v); }
        Some(v)
    }
}
/// `JSON.parse(s)`
pub fn parse(s: V) -> V {
    let s = s.text();
    /* the reader's text must not move while atoms are made: a text of the arena never does, an atom's own is copied */
    let held: Vec<u8>;
    let b = if s.tag() == T_ATOM { held = text::bytes(s).to_vec(); &held[..] } else { text::bytes(s) };
    match Reader::new(b, None).whole() { Some(v) => v, None => host::fail("\u{3}Unexpected token in JSON") }
}

/* ---- writing ---- */

pub fn quote(b: &[u8], out: &mut Vec<u8>) {
    out.push(b'"');
    let mut i = 0;
    let mut from = 0;
    while i < b.len() {
        let c = b[i];
        /* a half of a pair standing alone is written as its escape, as JSON.stringify writes it */
        let half = c == 0xED && i + 2 < b.len() && b[i + 1] >= 0xA0;
        if c >= 0x20 && c != b'"' && c != b'\\' && !half { i += 1; continue; }
        out.extend_from_slice(&b[from..i]);
        if half {
            let u = 0xD000 | ((b[i + 1] as u32 & 0x3F) << 6) | (b[i + 2] as u32 & 0x3F);
            out.extend_from_slice(format!("\\u{:04x}", u).as_bytes());
            i += 3;
        } else {
            match c { b'"' => out.extend_from_slice(b"\\\""), b'\\' => out.extend_from_slice(b"\\\\"), 8 => out.extend_from_slice(b"\\b"), 12 => out.extend_from_slice(b"\\f"), 10 => out.extend_from_slice(b"\\n"), 13 => out.extend_from_slice(b"\\r"), 9 => out.extend_from_slice(b"\\t"),
                _ => out.extend_from_slice(format!("\\u{:04x}", c).as_bytes()) }
            i += 1;
        }
        from = i;
    }
    out.extend_from_slice(&b[from..]);
    out.push(b'"');
}
pub fn put_number(x: f64, out: &mut Vec<u8>) { let mut r = [0u8; 32]; let i = text::number(x, &mut r); out.extend_from_slice(&r[i..]); }

/* what JSON leaves out of an object, and writes as null in a list */
fn unsaid(v: V) -> bool { v.is_undef() || v.kind() == funcs::FUNC }
type Swap<'a> = Option<&'a dyn Fn(V, V) -> V>;
fn write(v: V, swap: Swap, out: &mut Vec<u8>) {
    match v.tag() {
        T_WORD => out.extend_from_slice(text::bytes(if v.is_undef() { s!("null") } else { v.text() })),
        T_ATOM | T_TEXT => quote(text::bytes(v), out),
        T_ARR => {
            out.push(b'[');
            for i in 0..arrays::len(v) {
                if i > 0 { out.push(b','); }
                let x = asked(V::num(i as f64), arrays::at(v, i), swap);
                if unsaid(x) { out.extend_from_slice(b"null"); } else { write(x, swap, out); }
            }
            out.push(b']');
        }
        T_OBJ => {
            out.push(b'{');
            let mut any = false;
            for i in 0..objects::len(v) {
                let key = V::atom(objects::key_at(v, i).0);
                let x = asked(key, objects::val_at(v, i), swap);
                if unsaid(x) { continue; }
                if any { out.push(b','); }
                any = true;
                quote(text::bytes(key), out);
                out.push(b':');
                write(x, swap, out);
            }
            out.push(b'}');
        }
        T_MORE => out.extend_from_slice(b"{}"),
        _ => { let x = v.f(); if x.is_finite() { put_number(x, out) } else { out.extend_from_slice(b"null") } }
    }
}
/* a Date says itself in its own form before anyone is asked, and then the caller's function may answer in its place */
fn asked(key: V, v: V, swap: Swap) -> V {
    let v = if v.kind() == dates::DATE { if dates::time(v).is_nan() { NULL } else { dates::to_iso(v) } } else { v };
    match swap { Some(f) => f(key.text(), v), None => v }
}
fn said(v: V, swap: Swap) -> V {
    let v = asked(EMPTY, v, swap);
    if unsaid(v) { return UNDEF; }
    let mut out = Vec::new();
    write(v, swap, &mut out);
    text::new(&out)
}
/// `JSON.stringify(v)`
pub fn stringify(v: V) -> V { said(v, None) }
/// `JSON.stringify(v, (k, x) => ...)`
pub fn stringify_with(v: V, f: &dyn Fn(V, V) -> V) -> V { said(v, Some(f)) }

/// A figure as the language spells it: at `both` the two engines' answers are compared as text.
pub use put_number as put_figure;
