//! WHAT A FUNCTION MADE, GIVEN BACK OR KEPT, held to a plain picture of the same. Calls inside calls are drawn at random, each a region of its own as the
//! port's functions are. They make things, write into what is older, sort, cut, join, copy and walk, are handed to one another, and refuse in the middle.
//! When one returns, everything its caller holds is read whole and has to be what the picture says, and one object wherever the picture has one.
//!
//! It is run as the server's build has it and as the page's (`cargo test --features loud`, `--features page,loud`): built loud, what is given back is written
//! over, so that one thing left pointing there is read as rubbish at once, the arena begins with small chunks, and on the page what a function left is cleared
//! at every chance. `SEED=1 SEEDS=100000` draws from another place, or more.

use super::tests::alone;
use super::*;
use std::{cell::{Cell, RefCell}, collections::{BTreeSet, HashMap}, rc::Rc};

#[derive(Clone, Copy, PartialEq, Debug)]
enum Kind { List, Thing, Set, Map, Date, Function, Theirs }
#[derive(Clone)]
enum Is { Plain(V), Text(String), One(Rc<One>) }
/* `nos`: when each row of a Set or a Map was put there, which is what a walk goes by that is written to on its way */
struct One { kind: Kind, keys: RefCell<Vec<Is>>, vals: RefCell<Vec<Is>>, nos: RefCell<Vec<u64>> }
type Held = (V, Is);

thread_local! {
    static NO: Cell<u64> = const { Cell::new(0) };
    static DID: RefCell<BTreeSet<&'static str>> = const { RefCell::new(BTreeSet::new()) };
}
fn did(what: &'static str) { DID.with(|d| d.borrow_mut().insert(what)); }
/* whether it came through. What it refuses with is what was drawn: a refusal of the engine's own is as bad as a fault */
const REFUSED: &str = "so it was refused";
fn through(f: impl FnMut()) -> bool {
    let end = host::tried(f);
    assert!(end == host::End::Ran || end == host::End::Threw && host::thrown() == REFUSED.as_bytes(), "a fault, or the engine's own: {}", String::from_utf8_lossy(host::thrown()));
    end == host::End::Ran
}

fn empty(kind: Kind) -> One { One { kind, keys: RefCell::default(), vals: RefCell::default(), nos: RefCell::default() } }
fn one(v: V, kind: Kind, vals: Vec<Is>) -> Held { (v, Is::One(Rc::new(One { vals: RefCell::new(vals), ..empty(kind) }))) }
fn list(v: V, vals: Vec<Is>) -> Held { one(v, Kind::List, vals) }
fn of(v: V, o: One) -> Held { (v, Is::One(Rc::new(o))) }
/* one key, or one member of a Set, is another */
fn alike(a: &Is, b: &Is) -> bool { match (a, b) { (Is::Plain(x), Is::Plain(y)) => x == y, (Is::Text(x), Is::Text(y)) => x == y, (Is::One(x), Is::One(y)) => Rc::ptr_eq(x, y), _ => false } }
fn undef(p: &Is) -> bool { matches!(p, Is::Plain(v) if v.is_undef()) }
/* the key a thing holds something by, and the same as a text of its own */
fn word(k: &Is) -> V { let Is::Plain(k) = k else { unreachable!() }; *k }
fn as_text(k: &Is) -> Is { Is::Text(String::from_utf8(text::bytes(word(k)).to_vec()).unwrap()) }
fn key(t: &str) -> V { V::atom(atoms::intern(t.as_bytes())) }

impl One {
    /* a key of a thing: an array index before every other, in order */
    fn put(&self, k: V, p: Is) {
        let (mut keys, mut vals, no) = (self.keys.borrow_mut(), self.vals.borrow_mut(), |k: V| atoms::atom(k.addr()).index);
        if let Some(i) = keys.iter().position(|y| word(y) == k) { vals[i] = p; return; }
        let at = if no(k) == atoms::NOT { keys.len() } else { keys.iter().position(|y| no(word(y)) == atoms::NOT || no(word(y)) > no(k)).unwrap_or(keys.len()) };
        keys.insert(at, Is::Plain(k));
        vals.insert(at, p);
    }
    /* a member of a Set, a row of a Map */
    fn member(&self, k: Is, p: Is) {
        let (mut keys, mut vals) = (self.keys.borrow_mut(), self.vals.borrow_mut());
        if let Some(i) = keys.iter().position(|y| alike(y, &k)) { vals[i] = p; return; }
        keys.push(k);
        vals.push(p);
        self.nos.borrow_mut().push(NO.with(|n| { n.set(n.get() + 1); n.get() }));
    }
    fn gone(&self, i: usize) { self.keys.borrow_mut().remove(i); self.vals.borrow_mut().remove(i); if self.kind != Kind::Thing { self.nos.borrow_mut().remove(i); } }
    fn pairs(&self) -> Vec<(Is, Is)> { self.keys.borrow().iter().cloned().zip(self.vals.borrow().iter().cloned()).collect() }
    fn all(&self) -> Vec<Is> { self.vals.borrow().clone() }
    /* a thing with the keys of these, one after another */
    fn thing(of: &[&Rc<One>]) -> One { let c = empty(Kind::Thing); for o in of { for (k, p) in o.pairs() { c.put(word(&k), p); } } c }
}

/* one with no room has its place straight after itself, never where another thing begins: settle.rs knows a part by where it begins */
fn beside((_, room, inside): (Addr, u32, bool)) { assert!(room > 0 || inside, "an empty one's place is another's"); }

/* what is read beside its picture: which object is which, both ways, so that a ring ends and one object is never two. `still`: by where each value stands and not by
   its key, since a thing of many keys is given an index as it is read */
#[derive(Default)]
struct Read { of: HashMap<*const One, V>, at: HashMap<u64, *const One>, still: bool }
impl Read {
    fn same(&mut self, v: V, is: &Is) {
        let o = match is {
            Is::Plain(p) => return assert!(v == *p, "{:x} where {:x} stood", v.0, p.0),
            Is::Text(t) => return assert!(v.is_text() && text::bytes(v) == t.as_bytes(), "{:.40}, read as {:x}", t, v.0),
            Is::One(o) => o,
        };
        let me = Rc::as_ptr(o);
        match (self.of.insert(me, v), self.at.insert(v.0, me)) { (None, None) => {} (a, b) => return assert!(a == Some(v) && b == Some(me), "one object is two") }
        let (keys, vals) = (o.keys.borrow(), o.vals.borrow());
        match o.kind {
            Kind::List => { assert!(v.is_arr()); beside(arrays::laid(v)); assert_eq!(arrays::len(v) as usize, vals.len()); for (i, p) in vals.iter().enumerate() { self.same(arrays::at(v, i as u32), p); } }
            Kind::Thing => {
                assert!(v.is_plain());
                beside(objects::laid(v));
                assert_eq!(objects::len(v) as usize, keys.len());
                for (i, (k, p)) in keys.iter().zip(vals.iter()).enumerate() {
                    let (k, i) = (K(word(k).addr()), i as u32);
                    assert!(objects::key_at(v, i).0 == k.0 && (self.still || objects::get(v, k) == objects::val_at(v, i)), "a key is not where it stood");
                    self.same(objects::val_at(v, i), p);
                }
            }
            Kind::Set | Kind::Map => {
                let rows = RefCell::new(vec![]);
                sets::each(v, &|k, x| { assert!(sets::has(v, k) && (o.kind == Kind::Set || sets::map_get(v, k) == x), "a key is not found"); rows.borrow_mut().push((k, x)); });
                assert_eq!((v.kind() == sets::MAP, sets::size(v) as usize, rows.borrow().len()), (o.kind == Kind::Map, keys.len(), keys.len()));
                for ((k, x), (a, b)) in rows.into_inner().into_iter().zip(keys.iter().zip(vals.iter())) { self.same(k, a); if o.kind == Kind::Map { self.same(x, b); } }
            }
            Kind::Date => assert!(dates::is(v) && dates::time(v) == word(&vals[0]).f()),
            Kind::Function => self.same(funcs::call(v, &[]), &vals[0]),
            Kind::Theirs => assert!(funcs::is(v) && unsafe { *heap::at::<[u32; 2]>(v.addr() + 4) } == [word(&vals[0]).f() as u32, 1], "another's function"),
        }
    }
}

/* `kept`: what is held outside the arena while a call runs; `hid`: what is hidden with what, for as long; `gave`: what the caller handed over; `his`: what a call told
   it stands; `busy`: what is being sorted, which nothing writes to; `turns`: how many steps to a refusal, where one is coming */
struct Draw { n: u64, kept: Vec<Held>, hid: Vec<(Held, Held)>, gave: Vec<V>, his: Vec<Held>, busy: Vec<*const One>, turns: u32 }
impl Draw {
    fn give(&mut self, v: V) { stand(v); self.gave.push(v); }
    fn up_to(&mut self, n: u32) -> u32 { self.n ^= self.n << 13; self.n ^= self.n >> 7; self.n ^= self.n << 17; ((self.n >> 32) % n.max(1) as u64) as u32 }
    fn any(&mut self, of: &[Held]) -> Held { let i = self.up_to(of.len() as u32) as usize; of[i].clone() }
    /* one of a kind, where a few looks find one */
    fn some(&mut self, of: &[Held], is: &dyn Fn(Kind) -> bool) -> Option<(V, Rc<One>)> { (0..6).find_map(|_| match self.any(of) { (v, Is::One(o)) if is(o.kind) => Some((v, o)), _ => None }) }
    fn free(&self, o: &Rc<One>) -> bool { !self.busy.contains(&Rc::as_ptr(o)) }
    fn key(&mut self) -> V { let n = self.up_to(40); key(&if self.up_to(5) == 0 { format!("{n}") } else { format!("key {n}") }) }
    /* what lies between things and nothing holds: mostly a little, now and then past a chunk's end */
    fn waste(&mut self) { let n = [0, 0, 0, 0, 9, 9, 9, 300, 300, 3000, 90_000][self.up_to(11) as usize]; if n > 0 { arrays::new(self.up_to(n)); } }
    fn step(&mut self) { if self.turns > 0 { self.turns -= 1; if self.turns == 0 { host::fail(REFUSED); } } }
    fn make(&mut self, of: &[Held]) -> Held {
        let room = self.up_to(4);
        match self.up_to(12) {
            0 | 1 => list(arrays::new(room), vec![]),
            2 | 3 => one(objects::new(room), Kind::Thing, vec![]),
            4 => one(sets::new_set(), Kind::Set, vec![]),
            5 => one(sets::new_map(), Kind::Map, vec![]),
            6 => { let t = V::num(self.up_to(1 << 30) as f64); one(dates::new(t.f()), Kind::Date, vec![Is::Plain(t)]) }
            7 if self.up_to(6) == 0 => { did("a function of the engine's"); let (v, p) = self.any(of); one(funcs::new(Box::new(move |_| v)), Kind::Function, vec![p]) }
            8 => { let v = V::num(self.up_to(9) as f64); (v, Is::Plain(v)) }
            9 if self.up_to(12) == 0 => { let t = "much ".repeat(20_000 + self.up_to(60_000) as usize); (text::new(t.as_bytes()), Is::Text(t)) }
            10 => { did("a function of the caller's"); let n = self.up_to(99); one(funcs::outside(n), Kind::Theirs, vec![Is::Plain(V::num(n as f64))]) }
            11 => { let v = [UNDEF, NULL, TRUE][self.up_to(3) as usize]; (v, Is::Plain(v)) }
            _ => { let t = format!("a text of the call's own, no. {}", self.up_to(30)); (text::new(t.as_bytes()), Is::Text(t)) }
        }
    }
    /* something is put into `to`, or taken out: into a Map by a key, which is any other thing */
    fn write(&mut self, to: &Held, what: &Held, by: &Held) {
        let ((x, Is::One(o)), (v, p)) = (to, what) else { return };
        if !self.free(o) { return; }
        let (n, out) = (o.vals.borrow().len(), self.up_to(6) == 0);
        match o.kind {
            Kind::List if out => { let was = arrays::pop(*x); assert_eq!(was.is_undef(), o.vals.borrow_mut().pop().is_none_or(|p| undef(&p))); }
            Kind::List if n > 0 && self.up_to(3) == 0 => { let i = self.up_to(n as u32); arrays::set(*x, i, *v); o.vals.borrow_mut()[i as usize] = p.clone(); }
            Kind::List => { arrays::push(*x, *v); o.vals.borrow_mut().push(p.clone()); }
            Kind::Thing => {
                let k = self.key();
                if out { objects::remove(*x, K(k.addr())); let at = o.keys.borrow().iter().position(|y| word(y) == k); if let Some(i) = at { o.gone(i); } return; }
                objects::set(*x, K(k.addr()), *v);
                o.put(k, p.clone());
            }
            Kind::Set | Kind::Map => {
                let (k, q) = if o.kind == Kind::Set { what } else { by };
                if undef(q) { return; }
                let at = o.keys.borrow().iter().position(|y| alike(y, q));
                if out { assert_eq!(sets::delete(*x, *k), at.is_some()); if let Some(i) = at { o.gone(i); } return; }
                if o.kind == Kind::Set { sets::add(*x, *k); } else { sets::map_set(*x, *k, *v); }
                o.member(q.clone(), p.clone());
            }
            _ => {}
        }
    }
    /* what one that is handed to another does beside answering: it makes, writes into another thing, asks a third */
    fn aside(&mut self, deep: u32, mine: &[Held]) {
        self.step();
        match self.up_to(4) {
            0 => { let _r = Region::new(); self.waste(); let x = self.make(mine); let to = self.any(mine); if self.up_to(2) == 0 { self.write(&to, &x, &x); } }
            1 if deep > 0 => { let args = [self.any(mine), self.any(mine)]; self.ask(deep - 1, &args); }
            2 => { let x = self.make(mine); let to = self.any(mine); self.write(&to, &x, &x); }
            _ => self.waste(),
        }
    }
    /* everything else a function does to what it holds, and what comes of it */
    fn does(&mut self, deep: u32, mine: &[Held]) -> Vec<Held> {
        let Some((x, o)) = self.some(mine, &|_| true) else { return vec![] };
        match o.kind {
            Kind::List => self.with_list(deep, mine, x, &o),
            Kind::Thing => self.with_thing(mine, x, &o),
            Kind::Set | Kind::Map => self.with_rows(deep, mine, x, &o),
            Kind::Date => { did("a date set"); let d = 1 + self.up_to(28); dates::set_day_of_month(x, d as f64); o.vals.borrow_mut()[0] = Is::Plain(V::num(dates::time(x))); vec![] }
            _ => vec![],
        }
    }
    fn with_list(&mut self, deep: u32, mine: &[Held], x: V, o: &Rc<One>) -> Vec<Held> {
        let (n, free, few) = (arrays::len(x), self.free(o), deep.min(1));
        let at = |i: f64| o.vals.borrow()[i as usize].clone();
        match self.up_to(17) {
            0 if free => {
                did("sort");
                let ranks: HashMap<u64, u32> = arrays::items(x).iter().map(|v| (v.0, self.up_to(5))).collect();
                let (mut real, undefs): (Vec<_>, Vec<_>) = arrays::items(x).iter().copied().zip(o.all()).partition(|(v, _)| !v.is_undef());
                self.busy.push(Rc::as_ptr(o));
                { let me = RefCell::new(&mut *self); arrays::sort(x, &|a, b| { if n < 12 { me.borrow_mut().aside(few, mine); } ranks[&a.0] as f64 - ranks[&b.0] as f64 }); }
                self.busy.pop();
                real.sort_by_key(|(v, _)| ranks[&v.0]);
                *o.vals.borrow_mut() = real.into_iter().chain(undefs).map(|h| h.1).collect();
                vec![]
            }
            1 if free => { did("reverse"); arrays::reverse(x); o.vals.borrow_mut().reverse(); vec![] }
            2 | 3 if free => {
                did("splice");
                let (a, k, put) = (self.up_to(n + 1), self.up_to(3), (0..self.up_to(4)).map(|_| self.any(mine)).collect::<Vec<_>>());
                let gone = arrays::splice(x, a as f64, k as f64, &put.iter().map(|h| h.0).collect::<Vec<_>>());
                let out = o.vals.borrow_mut().splice(a as usize..(a + k).min(n) as usize, put.into_iter().map(|h| h.1)).collect();
                vec![list(gone, out)]
            }
            4 if free && n > 0 => { did("shift"); vec![(arrays::shift(x), o.vals.borrow_mut().remove(0))] }
            5 if free => { did("truncate"); let k = self.up_to(n + 1); arrays::truncate(x, k as f64); o.vals.borrow_mut().truncate(k as usize); vec![] }
            6 if n < 200 => {
                did("concat");
                let (y, z) = (self.any(mine), self.any(mine));
                let v = arrays::concat(x, &[y.0, z.0]);
                let mut all = o.all();
                for w in [y.1, z.1] { match &w { Is::One(q) if q.kind == Kind::List => all.extend(q.all()), _ => all.push(w) } }
                if all.len() > 400 { vec![] } else { vec![list(v, all)] }
            }
            7 => { did("slice"); let (a, b) = (self.up_to(n + 1), self.up_to(n + 1)); vec![list(arrays::slice(x, a as f64, b as f64), if a < b { o.all()[a as usize..b as usize].to_vec() } else { vec![] })] }
            8 if n < 200 => { did("listed"); vec![list(arrays::listed(x), o.all())] }
            9 | 10 if free && n < 100 => {
                did("push from");
                let Some((y, q)) = self.some(mine, &|k| matches!(k, Kind::List | Kind::Set | Kind::Map)) else { return vec![] };
                if q.vals.borrow().len() > 100 { return vec![]; }
                let more: Vec<Is> = match q.kind { Kind::List => q.all(), Kind::Set => q.keys.borrow().clone(), _ => q.pairs().into_iter().map(|(a, b)| list(UNDEF, vec![a, b]).1).collect() };
                arrays::push_from(x, y);
                o.vals.borrow_mut().extend(more);
                vec![]
            }
            11 => { did("filled"); let (h, k) = (self.any(mine), self.up_to(40)); vec![list(arrays::filled(k as f64, h.0), vec![h.1; k as usize])] }
            /* each is handed to another function, which does what it does beside answering; the first in a region of its own, as the port writes them */
            12 if n < 30 => {
                did("map");
                let (me, out) = (RefCell::new(&mut *self), RefCell::new(vec![Is::Plain(UNDEF); n as usize]));
                let v = arrays::map(x, &|v, i| {
                    let (mut me, q, mut is) = (me.borrow_mut(), at(i), Is::Plain(UNDEF));
                    Read::default().same(v, &q);
                    let r = tidy(|| {
                        me.aside(few, mine);
                        let h = list(arrays::of(&[v, V::num(i)]), vec![q.clone(), Is::Plain(V::num(i))]);
                        if me.up_to(3) == 0 { let to = me.any(mine); me.write(&to, &h, &h); }
                        me.waste();
                        is = h.1;
                        h.0
                    });
                    out.borrow_mut()[i as usize] = is;
                    r
                });
                vec![list(v, out.into_inner())]
            }
            13 if n < 60 => {
                did("filter");
                let (me, out) = (RefCell::new(&mut *self), RefCell::new(vec![]));
                let v = arrays::filter(x, &|v, i| {
                    let (mut me, q) = (me.borrow_mut(), at(i));
                    Read::default().same(v, &q);
                    me.aside(few, mine);
                    if me.up_to(2) == 0 { out.borrow_mut().push(q); true } else { false }
                });
                vec![list(v, out.into_inner())]
            }
            14 if n < 20 => {
                did("flat map");
                let (me, out) = (RefCell::new(&mut *self), RefCell::new(vec![]));
                let v = arrays::flat_map(x, &|v, i| {
                    let (mut me, q, mut out) = (me.borrow_mut(), at(i), out.borrow_mut());
                    me.aside(0, mine);
                    if me.up_to(2) == 0 { out.extend([q.clone(), q]); return arrays::of(&[v, v]); }
                    match &q { Is::One(l) if l.kind == Kind::List => out.extend(l.all()), _ => out.push(q) }
                    v
                });
                if out.borrow().len() > 400 { vec![] } else { vec![list(v, out.into_inner())] }
            }
            _ => {
                did("a list walked and written to");
                let (me, mut it, mut i, most, mut out) = ((x, Is::One(o.clone())), arrays::Iter::of(x), 0, 1 + self.up_to(6), vec![]);
                while let Some(v) = it.step() {
                    let h = (v, at(i as f64));
                    Read::default().same(v, &h.1);
                    i += 1;
                    if i > most { return out; }
                    if deep > 0 { let args = [me.clone(), h.clone(), self.any(mine)]; let r = self.ask(deep - 1, &args); out.extend(r); } else { self.aside(0, mine); }
                    self.write(&me, &h, &h);
                    out.push(h);
                }
                assert!(i as usize >= o.vals.borrow().len(), "a walk ends early");
                out
            }
        }
    }
    fn with_thing(&mut self, mine: &[Held], x: V, o: &Rc<One>) -> Vec<Held> {
        let (n, free) = (objects::len(x), self.free(o));
        match self.up_to(15) {
            0 => { did("copy"); vec![of(objects::copy(x, self.up_to(5)), One::thing(&[o]))] }
            1 | 2 => {
                did("merge");
                let more: Vec<_> = (0..self.up_to(3)).filter_map(|_| self.some(mine, &|k| k == Kind::Thing)).collect();
                let v = objects::merge(&[x].into_iter().chain(more.iter().map(|h| h.0)).collect::<Vec<_>>());
                vec![of(v, One::thing(&[o].into_iter().chain(more.iter().map(|h| &h.1)).collect::<Vec<_>>()))]
            }
            3 | 4 if free => {
                did("assign");
                let Some((y, q)) = self.some(mine, &|k| matches!(k, Kind::Thing | Kind::List)) else { return vec![] };
                if q.vals.borrow().len() > 40 { return vec![]; }
                objects::assign(x, y);
                if q.kind == Kind::Thing { for (k, p) in q.pairs() { o.put(word(&k), p); } } else { for (i, p) in q.all().into_iter().enumerate() { o.put(key(&i.to_string()), p); } }
                vec![]
            }
            5 => {
                did("without");
                let (a, b, c) = (self.key(), self.key(), empty(Kind::Thing));
                for (k, p) in o.pairs() { if word(&k) != a && word(&k) != b { c.put(word(&k), p); } }
                vec![of(objects::without(x, &[K(a.addr()), K(b.addr())]), c)]
            }
            6 | 7 => {
                did("entries, and from entries");
                let v = objects::entries_of(x);
                let e = list(v, o.pairs().iter().map(|(k, p)| list(UNDEF, vec![as_text(k), p.clone()]).1).collect());
                self.waste();
                vec![e, of(objects::from_entries(v), One::thing(&[o]))]
            }
            8 => { did("keys"); vec![list(objects::keys_of(x), o.keys.borrow().iter().map(as_text).collect())] }
            9 => { did("values"); vec![list(objects::values_of(x), o.all())] }
            /* so many that it is given an index as it is read */
            10 | 11 if free && n < 60 => {
                did("many keys");
                for i in 0..12 + self.up_to(20) { let h = if self.up_to(3) == 0 { self.make(mine) } else { self.any(mine) }; let k = key(&format!("k{}", i + 40 * (n > 20) as u32)); objects::define(x, K(k.addr()), h.0); o.put(k, h.1); }
                for _ in 0..40 { let k = self.key(); objects::has(x, K(k.addr())); }
                vec![]
            }
            12 => { did("hide"); let h = self.any(mine); objects::hide(x, h.0); self.hid.retain(|(a, _)| a.0 != x); self.hid.push(((x, Is::One(o.clone())), h)); vec![] }
            _ => cloned(x, &Is::One(o.clone())),
        }
    }
    fn with_rows(&mut self, deep: u32, mine: &[Held], x: V, o: &Rc<One>) -> Vec<Held> {
        let set = o.kind == Kind::Set;
        match self.up_to(9) {
            0 => { did("keys of a Set or a Map"); vec![list(sets::keys(x), o.keys.borrow().clone())] }
            1 => { did("values of a Set or a Map"); vec![list(sets::values(x), if set { o.keys.borrow().clone() } else { o.all() })] }
            2 | 3 => {
                did("pairs of one, and a Map of pairs");
                let (v, all, c) = (sets::pairs(x), o.pairs().into_iter().map(|(k, p)| (k.clone(), if set { k } else { p })), empty(Kind::Map));
                let e = list(v, all.clone().map(|(k, p)| list(UNDEF, vec![k, p]).1).collect());
                self.waste();
                for (k, p) in all { c.member(k, p); }
                vec![e, of(sets::map_of(v), c)]
            }
            4 => {
                did("a Set of a list");
                let Some((y, q)) = self.some(mine, &|k| k == Kind::List) else { return vec![] };
                let c = empty(Kind::Set);
                if q.all().iter().any(undef) { return vec![]; }
                for k in q.all() { if !c.keys.borrow().iter().any(|z| alike(z, &k)) { c.member(k.clone(), k); } }
                vec![of(sets::set_of(y), c)]
            }
            5 => cloned(x, &Is::One(o.clone())),
            _ => {
                did("a Set or a Map walked and written to");
                let (me, mut it, mut seen, mut most, mut out) = ((x, Is::One(o.clone())), arrays::Iter::of(x), 0, 1 + self.up_to(8), vec![]);
                loop {
                    let next = { let (keys, vals, nos) = (o.keys.borrow(), o.vals.borrow(), o.nos.borrow()); nos.iter().position(|n| *n > seen).map(|i| (keys[i].clone(), vals[i].clone(), nos[i])) };
                    let v = it.step();
                    assert_eq!(v.is_some(), next.is_some(), "a walk ends elsewhere");
                    let (Some(v), Some((k, p, no))) = (v, next) else { return out };
                    let h = if set { (v, k) } else { list(v, vec![k, p]) };
                    seen = no;
                    Read::default().same(h.0, &h.1);
                    most -= 1;
                    if most == 0 { return out; }
                    if deep > 0 { let args = [me.clone(), h.clone(), self.any(mine)]; let r = self.ask(deep - 1, &args); out.extend(r); } else { self.aside(0, mine); }
                    let (a, b) = (self.any(mine), self.any(mine));
                    self.write(&me, &a, &b);
                    Read::default().same(h.0, &h.1);
                    out.push(h);
                }
            }
        }
    }
    /* a function's own body: it knows what it was handed, makes, writes, asks others, and answers with one of all those */
    fn body(&mut self, deep: u32, known: &[Held]) -> Held {
        let mut mine = known.to_vec();
        for _ in 0..self.up_to(14) {
            self.step();
            self.waste();
            match self.up_to(if deep > 0 { 17 } else { 12 }) {
                0..=2 => { let x = self.make(&mine); mine.push(x); }
                3..=5 => { let (to, what, by) = (self.any(&mine), self.any(&mine), self.any(&mine)); self.write(&to, &what, &by); }
                /* one of many keys is given an index as it is read, by whoever reads it often enough */
                6 => { let (x, p) = self.any(&mine); for _ in 0..30 { Read::default().same(x, &p); } }
                7..=11 => { let more = self.does(deep, &mine); mine.extend(more); }
                12..=14 => { let args: Vec<Held> = (0..1 + self.up_to(4)).map(|_| self.any(&mine)).collect(); let x = self.ask(deep - 1, &args); mine.extend(x); }
                /* the caller is asked in the middle of it, and asks a question of its own: of what it hands over then, which stands until it lets go, or of what
                   stands already and what was put there since. In a Worker no such question writes into what the one it is asked in has made */
                _ if cfg!(feature = "page") && self.up_to(3) == 0 => { let x = self.any(&mine); self.call(deep - 1, &[x]); }
                _ if self.up_to(2) == 0 => {
                    let x = self.make(&known[..1]);
                    if x.0.on_heap() { self.give(x.0); self.call(deep - 1, std::slice::from_ref(&x)); }
                    self.kept.push(x.clone());
                    mine.push(x);
                }
                _ => {}
            }
            self.read(&mine, false);
        }
        self.any(&mine)
    }
    fn read(&self, mine: &[Held], still: bool) {
        let mut r = Read { still, ..Read::default() };
        for (v, p) in mine.iter().chain(&self.kept).chain(&self.his) { r.same(*v, p); }
        for ((x, p), (v, q)) in &self.hid { r.same(*x, p); assert!(objects::hidden(*x) == *v, "what was hidden is another's"); r.same(*v, q); }
    }
    /* the commonest there is: it writes to nothing older, makes one thing after another and puts those it has into the next, and answers with one of them */
    fn maker(&mut self, known: &[Held]) -> Held {
        let mut mine: Vec<Held> = vec![];
        for _ in 0..2 + self.up_to(8) {
            self.waste();
            let x = self.make(known);
            for _ in 0..self.up_to(5) { let of = if mine.is_empty() || self.up_to(4) == 0 { known } else { &mine }; let (a, b) = (self.any(of), self.any(of)); self.write(&x, &a, &b); }
            mine.push(x);
        }
        self.waste();
        self.any(&mine)
    }
    /* another function, in each of the ways one is written */
    fn ask(&mut self, deep: u32, args: &[Held]) -> Option<Held> {
        let mut out = None;
        match self.up_to(12) {
            0..=4 => self.tidied(deep, args, &mut out),
            10 | 11 => { let mut is = None; let v = tidy(|| { let (v, p) = self.maker(args); is = Some(p); v }); out = Some((v, is.unwrap())); }
            5 => { let n = V::num({ let _r = Region::new(); self.body(deep, args); self.up_to(9) as f64 }); out = Some((n, Is::Plain(n))); }
            /* it refuses in the middle, wherever that falls, and that is caught: the regions it had open are left as they were */
            6..=8 => {
                let (turns, busy) = (self.turns, self.busy.len());
                self.turns = 1 + self.up_to(12);
                let whole = through(|| self.tidied(deep, args, &mut out));
                self.turns = turns;
                self.busy.truncate(busy);
                if !whole { did("a refusal caught"); return None; }
            }
            /* what it answers is kept outside the arena, as a module's own table is */
            _ => { self.tidied(deep, args, &mut out); let x = out.clone().unwrap(); heap::stays(x.0); self.kept.push(x); }
        }
        out
    }
    fn tidied(&mut self, deep: u32, args: &[Held], out: &mut Option<Held>) { let mut is = None; let v = tidy(|| { let (v, p) = self.body(deep, args); is = Some(p); v }); *out = Some((v, is.unwrap())); }
    /* a whole call, as salt_ask makes one: what it answers is read before what it made is given back */
    fn call(&mut self, deep: u32, args: &[Held]) {
        let (kept, hid, turns, busy) = (self.kept.len(), std::mem::take(&mut self.hid), self.turns, self.busy.len());
        #[cfg(feature = "page")]
        let stood = host::kept_to();
        begin();
        self.turns = if self.up_to(4) == 0 { 1 + self.up_to(40) } else { 0 };
        let mut out = None;
        through(|| out = Some(self.body(deep, args)));
        self.turns = turns;
        self.busy.truncate(busy);
        let (v, p) = out.unwrap_or((UNDEF, Is::Plain(UNDEF)));
        #[cfg(feature = "page")]
        let v = heap::sweep::end(v);
        super::kept();
        #[cfg(feature = "page")]
        assert!(heap::stands() == ALL || host::kept_to() == stood, "the mark stays raised");
        Read { still: true, ..Read::default() }.same(v, &p);
        self.read(args, true);
        /* what a module kept for the call goes with it, unless all of it stands: then the caller may keep the answer too */
        let his = v.on_heap() && host::his(v.addr());
        if heap::stands() == ALL { did("a call that stands"); self.kept.push((v, p.clone())); } else { self.kept.truncate(kept); }
        unsafe { salt_asked(); }
        self.hid = hid;
        /* and an answer that does not lie in what the call made stands: the caller knows it by its address from here on, and as its own where it handed it over */
        assert!(his || !self.gave.contains(&v), "the caller's own is answered as a stranger");
        assert!(host::his_to() <= host::kept_to() && host::kept_to() <= heap::top(), "what stands goes further than anything does");
        if his { self.his.push((v, p)); }
        self.read(args, false);
    }
}
/* structuredClone, where it is small and holds no function */
fn cloned(x: V, p: &Is) -> Vec<Held> {
    fn small(p: &Is, met: &mut Vec<*const One>) -> bool {
        let Is::One(o) = p else { return true };
        if met.contains(&Rc::as_ptr(o)) { return true; }
        met.push(Rc::as_ptr(o));
        if met.len() > 40 || matches!(o.kind, Kind::Function | Kind::Theirs) || o.vals.borrow().len() > 60 { return false; }
        o.all().iter().all(|q| small(q, met)) && (o.kind == Kind::Thing || o.keys.borrow().iter().all(|q| small(q, met)))
    }
    fn go(p: &Is, met: &mut HashMap<*const One, Rc<One>>) -> Is {
        let Is::One(o) = p else { return p.clone() };
        if let Some(c) = met.get(&Rc::as_ptr(o)) { return Is::One(c.clone()); }
        let c = Rc::new(empty(o.kind));
        met.insert(Rc::as_ptr(o), c.clone());
        match o.kind {
            Kind::Thing => for (k, q) in o.pairs() { let q = go(&q, met); c.put(word(&k), q); },
            Kind::Set | Kind::Map => for (k, q) in o.pairs() { let k = go(&k, met); let q = if o.kind == Kind::Set { k.clone() } else { go(&q, met) }; c.member(k, q); },
            _ => for q in o.all() { let q = go(&q, met); c.vals.borrow_mut().push(q); },
        }
        Is::One(c)
    }
    if !small(p, &mut vec![]) { return vec![]; }
    did("clone");
    vec![(objects::clone(x), go(p, &mut HashMap::new()))]
}

/* which draw went wrong */
struct Seed(u64);
impl Drop for Seed { fn drop(&mut self) { if std::thread::panicking() { eprintln!("drawn from seed {}", self.0); } } }
#[test]
fn what_is_given_back_was_held_by_nothing() {
    let _one = alone();
    let (was, said) = (std::panic::take_hook(), |k: &str, or: u64| std::env::var(k).map_or(or, |n| n.parse().unwrap()));
    std::panic::set_hook(Box::new(move |i| if !i.payload().is::<()>() { was(i) }));
    salt_level();
    let from = said("SEED", 1);
    for seed in from..from + said("SEEDS", if cfg!(debug_assertions) { 400 } else { 4000 }) {
        let _seed = Seed(seed);
        assert_eq!((salt_let_go(0), salt_level()), (1, 1));
        let mut d = Draw { n: 0x9e37_79b9_7f4a_7c15u64.wrapping_mul(seed), kept: vec![], hid: vec![], gave: vec![], his: vec![], busy: vec![], turns: 0 };
        /* what the caller holds here, the last of it often empty and with nothing behind it */
        let mut book: Vec<Held> = vec![];
        for _ in 0..4 + d.up_to(5) { let x = if book.is_empty() { list(arrays::new(0), vec![]) } else { d.make(&book[..1]) }; if book.len() > 2 { let (y, z) = (d.any(&book), d.any(&book)); d.write(&x, &y, &z); } if x.0.on_heap() { d.give(x.0); } book.push(x); }
        let last = if d.up_to(2) == 0 { one(objects::new(0), Kind::Thing, vec![]) } else { list(arrays::new(0), vec![]) };
        d.give(last.0);
        book.push(last);
        for _ in 0..1 + d.up_to(6) { d.call(3, &book); d.read(&book, false); }
    }
    DID.with(|d| assert_eq!(d.borrow().len(), 34, "each thing a function does was to be drawn, and only these were: {:?}", d.borrow()));
}

/* a call begun and ended as salt_ask does it, and what it answers let go */
#[cfg(feature = "page")]
fn a_call(f: impl FnOnce()) { begin(); f(); heap::sweep::end(UNDEF); super::kept(); unsafe { salt_asked(); } }

/* what was moved and has no room knows no place but the one beside it, wherever it ends: here where nothing after it is looked at */
#[cfg(feature = "page")]
#[test]
fn an_empty_one_moved_has_its_place_beside_it() {
    let _one = alone();
    salt_level();
    assert_eq!((salt_let_go(0), salt_level()), (1, 1));
    let cache = arrays::new(0);
    stand(cache);
    let last = |bytes: u32, make: fn() -> V| tidy(|| { arrays::push(cache, arrays::new(3)); arrays::new(9); while !(heap::top() + bytes).is_multiple_of(512) { heap::alloc(8); } make() });
    a_call(|| {
        let (list, thing) = (last(arrays::HEAD, || arrays::new(0)), last(objects::HEAD, || objects::new(0)));
        beside(arrays::laid(list));
        beside(objects::laid(thing));
    });
}

/* a function that writes into more older things than are held before one held twice is looked for: each still holds what it was given */
#[cfg(feature = "page")]
#[test]
fn of_many_older_things_written_to_none_is_forgotten() {
    let _one = alone();
    salt_level();
    for n in [5000usize, 20_000] {
        assert_eq!((salt_let_go(0), salt_level()), (1, 1));
        let olds: Vec<V> = (0..n).map(|_| { let x = arrays::new(4); stand(x); x }).collect();
        let said = |i: usize| format!("a text of its own, no. {i}, too long to be a word");
        let whole = || for (i, o) in olds.iter().enumerate() { assert!(arrays::len(*o) == 1 && arrays::at(*o, 0).is_text() && text::bytes(arrays::at(*o, 0)) == said(i).as_bytes(), "no. {i} of {n} holds another"); };
        a_call(|| {
            tidy(|| { for (i, o) in olds.iter().enumerate() { arrays::new(20); arrays::push(*o, text::new(said(i).as_bytes())); } UNDEF });
            whole();
        });
        whole();
    }
}

/* a question that asks many functions, each of which makes much, leaves little and keeps a word of it with the page, a customer at a time. Whatever way each is
   written, what they made on the way does not stand to the question's end, nor what the question itself made past it */
#[cfg(all(feature = "page", not(feature = "loud")))]
#[test]
fn what_many_small_functions_make_does_not_stand_to_the_end() {
    let _one = alone();
    salt_level();
    let scraps = |n: usize| { let mut x = NULL; for _ in 0..2000 { x = arrays::of(&[V::num(n as f64); 14]); } x };
    let long = |n: usize| tidy(|| { let l = arrays::new(0); for _ in 0..20000 { arrays::push(l, V::num(n as f64)); } l });
    type Way<'a> = (&'a str, usize, u32, &'a dyn Fn(V, usize));
    let ways: [Way; 6] = [
        ("one that keeps a word of its scraps", 300, 24, &|cache, n| { tidy(|| { arrays::push(cache, scraps(n)); UNDEF }); }),
        ("one that lets go of a long list another answered", 300, 24, &|cache, n| { tidy(|| { arrays::push(cache, arrays::of(&[arrays::items(long(n))[19999]])); UNDEF }); }),
        ("one that answers a figure", 300, 24, &|cache, n| { let _r = Region::new(); arrays::push(cache, scraps(n)); }),
        ("one that answers more than is squeezed", 300, 24, &|cache, n| { let much = tidy(|| { scraps(n); let l = arrays::new(0); for _ in 0..100 { arrays::push(l, arrays::of(&[V::num(n as f64)])); } l }); if n == 299 { arrays::push(cache, much); } }),
        ("the question itself", 300, 80, &|cache, n| { let x = scraps(n); arrays::push(cache, x); }),
        ("a short question", 1, 1, &|cache, n| { let x = scraps(n); arrays::push(cache, x); }),
    ];
    for (what, times, most, f) in ways {
        assert_eq!((salt_let_go(0), salt_level()), (1, 1));
        let cache = arrays::new(0);
        stand(cache);
        let (from, mut full) = (heap::top(), 0);
        a_call(|| for n in 0..times { f(cache, n); full = full.max(heap::top() - from); });
        assert!(full < most << 20, "{what}: {full} bytes stood at once");
        assert!(heap::top() - from < 1 << 17, "{what}: {} bytes stand after it", heap::top() - from);
        let left = arrays::items(cache);
        assert!(left.iter().enumerate().all(|(i, x)| arrays::items(*x)[0] == if left.len() == 1 { arrays::at(*x, 0) } else { V::num(i as f64) }), "{what}: what was left there is as it was");
    }
}
