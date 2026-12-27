//! The engine's patterns: a small backtracking matcher for the forms they use (classes, groups, alternatives, counted repeats, the two
//! anchors, one look ahead, and the flags g and i), over UTF-16 units as the language matches without the u flag. No crate is taken in
//! for it. A form it does not know stops the first use of the pattern, in the suite, never a wrong answer.

use super::*;

enum N { Unit(u16), Class(bool, Vec<(u16, u16)>), Start, End, Group(usize, Vec<Vec<N>>), Repeat(Box<N>, usize, usize), Ahead(Vec<Vec<N>>) }
struct Prog { source: &'static str, alts: Vec<Vec<N>>, groups: usize, fold: bool, global: bool, day: bool }
static mut PROGS: Vec<Box<Prog>> = Vec::new();

struct P<'a> { b: &'a [u8], i: usize, groups: usize }
impl P<'_> {
    fn peek(&self) -> u8 { *self.b.get(self.i).unwrap_or(&0) }
    fn more(&self) -> bool { self.i < self.b.len() }
    fn eat(&mut self, w: &[u8]) -> bool { if self.b[self.i..].starts_with(w) { self.i += w.len(); true } else { false } }
    fn alts(&mut self) -> Vec<Vec<N>> {
        let mut all = vec![vec![]];
        while self.more() && self.peek() != b')' {
            if self.eat(b"|") { all.push(vec![]); continue; }
            let a = self.atom();
            let a = self.repeat(a);
            all.last_mut().unwrap().push(a);
        }
        all
    }
    fn num(&mut self) -> usize { let mut n = 0; while self.peek().is_ascii_digit() { n = n * 10 + (self.peek() - b'0') as usize; self.i += 1; } n }
    fn repeat(&mut self, a: N) -> N {
        let (lo, hi) = match self.peek() {
            b'*' => { self.i += 1; (0, usize::MAX) }
            b'+' => { self.i += 1; (1, usize::MAX) }
            b'?' => { self.i += 1; (0, 1) }
            b'{' => { self.i += 1; let lo = self.num(); let hi = if self.eat(b",") { if self.peek() == b'}' { usize::MAX } else { self.num() } } else { lo }; if !self.eat(b"}") { bad(); } (lo, hi) }
            _ => return a,
        };
        if self.peek() == b'?' { bad(); }
        N::Repeat(Box::new(a), lo, hi)
    }
    fn atom(&mut self) -> N {
        let c = self.peek();
        match c {
            b'^' => { self.i += 1; N::Start }
            b'$' => { self.i += 1; N::End }
            b'(' => {
                self.i += 1;
                let n = if self.eat(b"?=") { N::Ahead(self.alts()) } else if self.eat(b"?:") { N::Group(0, self.alts()) } else { self.groups += 1; let g = self.groups; N::Group(g, self.alts()) };
                if !self.eat(b")") { bad(); }
                n
            }
            b'[' => {
                self.i += 1;
                let not = self.eat(b"^");
                let mut set = Vec::new();
                while self.peek() != b']' {
                    if !self.more() { bad(); }
                    let a = self.one(&mut set);
                    if let Some(a) = a {
                        if self.peek() == b'-' && self.b.get(self.i + 1) != Some(&b']') { self.i += 1; let Some(z) = self.one(&mut set) else { bad() }; set.push((a, z)); } else { set.push((a, a)); }
                    }
                }
                self.i += 1;
                N::Class(not, set)
            }
            b'*' | b'+' | b'?' | b'{' | b'}' | b'.' => bad(),
            _ => { let mut set = Vec::new(); match self.one(&mut set) { Some(u) => N::Unit(u), None => N::Class(false, set) } }
        }
    }
    /* one unit, or a named class put into `set` */
    fn one(&mut self, set: &mut Vec<(u16, u16)>) -> Option<u16> {
        let c = self.peek();
        self.i += 1;
        if c != b'\\' { if c >= 0x80 { bad(); } return Some(c as u16); }
        let c = self.peek();
        self.i += 1;
        match c {
            b'd' => { set.push((48, 57)); None }
            b's' => { set.extend_from_slice(&[(9, 13), (32, 32), (0xA0, 0xA0), (0x1680, 0x1680), (0x2000, 0x200A), (0x2028, 0x2029), (0x202F, 0x202F), (0x205F, 0x205F), (0x3000, 0x3000), (0xFEFF, 0xFEFF)]); None }
            b'u' => { let h = std::str::from_utf8(&self.b[self.i..self.i + 4]).unwrap(); self.i += 4; Some(u16::from_str_radix(h, 16).unwrap()) }
            c if c.is_ascii_alphanumeric() => bad(),
            _ => Some(c as u16),
        }
    }
}
fn bad() -> ! { host::fail("\u{4}engine: a pattern this matcher does not read") }

fn prog(source: &'static str, flags: &str) -> &'static Prog {
    let all: &'static mut Vec<Box<Prog>> = unsafe { &mut *std::ptr::addr_of_mut!(PROGS) };
    let (fold, global) = (flags.contains('i'), flags.contains('g'));
    /* the same text at two sites may stand in one place with different flags */
    if let Some(i) = all.iter().position(|p| std::ptr::eq(p.source, source) && p.fold == fold && p.global == global) { return &all[i]; }
    let mut p = P { b: source.as_bytes(), i: 0, groups: 0 };
    let alts = p.alts();
    if p.more() { bad(); }
    let day = matches!(source, r"^\d{4}-\d{2}-\d{2}$" | r"^\d{4}-\d\d-\d\d$" | "^[0-9]{4}-[0-9]{2}-[0-9]{2}$");
    all.push(Box::new(Prog { source, alts, groups: p.groups, fold, global, day }));
    all.last().unwrap()
}

struct M<'a> { s: &'a [u16], fold: bool, got: Vec<Option<(usize, usize)>> }
fn up(c: u16) -> u16 { if (97..=122).contains(&c) { c - 32 } else { c } }
impl M<'_> {
    fn fits(&self, n: &N, c: u16) -> bool {
        match n {
            N::Unit(u) => *u == c || (self.fold && up(*u) == up(c)),
            N::Class(not, set) => {
                let within = |c: u16| set.iter().any(|(a, z)| *a <= c && c <= *z);
                (within(c) || (self.fold && c < 128 && (within(up(c)) || within((up(c) as u8).to_ascii_lowercase() as u16)))) != *not
            }
            _ => false,
        }
    }
    /* the nodes of `seq` from `k`, then whatever follows them */
    fn seq(&mut self, seq: &[N], k: usize, i: usize, then: &mut dyn FnMut(&mut Self, usize) -> bool) -> bool {
        let Some(n) = seq.get(k) else { return then(self, i) };
        match n {
            N::Start => i == 0 && self.seq(seq, k + 1, i, then),
            N::End => i == self.s.len() && self.seq(seq, k + 1, i, then),
            N::Unit(_) | N::Class(..) => i < self.s.len() && self.fits(n, self.s[i]) && self.seq(seq, k + 1, i + 1, then),
            N::Group(g, alts) => self.group(*g, alts, i, &mut |m, j| m.seq(seq, k + 1, j, then)),
            N::Ahead(alts) => alts.iter().any(|a| self.seq(a, 0, i, &mut |_, _| true)) && self.seq(seq, k + 1, i, then),
            N::Repeat(x, lo, hi) => self.many(x, *lo, *hi, i, &mut |m, j| m.seq(seq, k + 1, j, then)),
        }
    }
    fn group(&mut self, g: usize, alts: &[Vec<N>], i: usize, then: &mut dyn FnMut(&mut Self, usize) -> bool) -> bool {
        for a in alts {
            let was = self.got[g];
            if self.seq(a, 0, i, &mut |m, j| { let was = m.got[g]; m.got[g] = Some((i, j)); if then(m, j) { true } else { m.got[g] = was; false } }) { return true; }
            self.got[g] = was;
        }
        false
    }
    fn many(&mut self, x: &N, lo: usize, hi: usize, i: usize, then: &mut dyn FnMut(&mut Self, usize) -> bool) -> bool {
        if let N::Unit(_) | N::Class(..) = x {
            let mut j = i;
            while j < self.s.len() && j - i < hi && self.fits(x, self.s[j]) { j += 1; }
            loop { if j - i < lo { return false; } if then(self, j) { return true; } if j == i { return false; } j -= 1; }
        }
        let N::Group(g, alts) = x else { bad() };
        if hi > 0 && self.group(*g, alts, i, &mut |m, j| (j != i || lo > 0) && m.many(x, lo.saturating_sub(1), if hi == usize::MAX { hi } else { hi - 1 }, j, then)) { return true; }
        lo == 0 && then(self, i)
    }
    /* the first match at or after `from`: where it begins and ends */
    fn run(&mut self, p: &Prog, from: usize) -> Option<(usize, usize)> {
        for i in from..=self.s.len() {
            for g in &mut self.got { *g = None; }
            let mut end = 0;
            if p.alts.iter().any(|a| self.seq(a, 0, i, &mut |_, j| { end = j; true })) { return Some((i, end)); }
            if matches!(p.alts[..], [ref a] if matches!(a.first(), Some(N::Start))) { return None; }
        }
        None
    }
}
fn is_day(b: &[u8]) -> bool { b.len() == 10 && b.iter().enumerate().all(|(i, c)| if i == 4 || i == 7 { *c == b'-' } else { c.is_ascii_digit() }) }

/// `/source/flags.test(s)`
#[inline(never)]
pub fn test(source: &'static str, flags: &str, s: V) -> bool {
    let p = prog(source, flags);
    let s = s.text();
    if p.day { return is_day(text::bytes(s)); }
    let w = text::wide(text::bytes(s));
    M { s: &w, fold: p.fold, got: vec![None; p.groups + 1] }.run(p, 0).is_some()
}
/// `/source/flags.exec(s)`: the match and its groups, or null
pub fn exec(source: &'static str, flags: &str, s: V) -> V {
    let p = prog(source, flags);
    let w = text::wide(text::bytes(s.text()));
    let mut m = M { s: &w, fold: p.fold, got: vec![None; p.groups + 1] };
    let Some((a, b)) = m.run(p, 0) else { return NULL };
    let out = arrays::of(&[text::narrow(&w[a..b])]);
    for g in &m.got[1..] { arrays::push(out, match g { Some((a, b)) => text::narrow(&w[*a..*b]), None => UNDEF }); }
    out
}
/// `s.replace(/source/flags, with)`; `with` holds no `$`
#[inline(never)]
pub fn replace(source: &'static str, flags: &str, s: V, with: V) -> V {
    let p = prog(source, flags);
    let s = s.text();
    let w = text::wide(text::bytes(s));
    let to = text::wide(text::bytes(with.text()));
    let mut m = M { s: &w, fold: p.fold, got: vec![None; p.groups + 1] };
    let (mut out, mut last, mut from, mut any) = (Vec::new(), 0, 0, false);
    while let Some((a, b)) = m.run(p, from) {
        any = true;
        out.extend_from_slice(&w[last..a]);
        out.extend_from_slice(&to);
        last = b;
        from = if b == a { b + 1 } else { b };
        if !p.global || from > w.len() { break; }
    }
    if !any { return s; }
    out.extend_from_slice(&w[last..]);
    text::narrow(&out)
}
/// `s.replace("what", with)`: the first place it stands
pub fn replace_text(s: V, what: V, with: V) -> V {
    let (s, what) = (s.text(), what.text());
    match text::find(s, what, 0) { Some(i) => text::cat(&[text::cut(s, 0, i), with.text(), text::cut(s, i + text::units(what), text::units(s))]), None => s }
}
