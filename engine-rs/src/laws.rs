//! WHAT MUST ALWAYS HOLD OF A BOOKING (docs/plan-engine-rust.html, R9), asked of books and entries drawn at random. Each book is kept beside the engine's as a
//! person would keep it on paper, in whole hundredths, and is booked by the fold's own door, a batch at a time with nothing but text between two calls. After
//! every one the two say the same of each shelf and each row, and:
//!
//!   the shelf   what stands on it is what stood there and came in, less what went out: never less than nothing while nobody hands over what is not there (the
//!               engine refuses no such handover: the drafter says it, and he decides). The rows and what is left of each lot say the same, and a batch leaves the
//!               book its entries leave one at a time
//!   the undo    an order cancelled and opened again, and a payment, a handover or new terms undone by what the engine says undoes them, the newest first, leave
//!               the book as it was, but for its trail and for a refund it raised, which he closes by hand
//!   the room    a payment is booked whole, or refused whole where money that reached its row after it was measured has left no room for it; and what a sale is
//!               paid past what it comes to is owed back to the customer, to the hundredth and once
//!
//! `SEED=1 SEEDS=100000` draws from another place, or more.

use crate::hand;
use crate::port::position as engine;
use crate::rt::hold::{salt_level, tests::{alone, call}};
use crate::rt::{arrays, host, json, objects, text, words::k, K, NULL, V};
use std::collections::BTreeSet;

/* ---- the engine, asked ---- */

fn read(t: &str) -> V { json::parse(text::new(t.as_bytes())) }
fn word(v: V) -> String { String::from_utf8(text::bytes(v).to_vec()).unwrap() }
fn said(v: V) -> String { word(json::stringify(v)) }
/* one call, and nothing of it stands after it. What the engine refused it with, where it did */
fn asked<T>(f: impl FnOnce() -> T) -> Result<T, String> {
    let (mut out, mut end, mut f) = (None, host::End::Ran, Some(f));
    call(|| end = host::tried(|| out = Some(f.take().unwrap()())));
    let why = String::from_utf8_lossy(host::thrown()).into_owned();
    assert!(end == host::End::Ran || end == host::End::Threw && why.bytes().next().is_some_and(|c| c > 4), "a fault, or the language's own: {why}");
    out.ok_or(why)
}
fn told<T>(f: impl FnOnce() -> T) -> T { asked(f).unwrap_or_else(|why| panic!("{why}")) }
/* a figure in hundredths: one the engine holds beside a whole hundredth is as wrong as one a hundredth out */
fn cents(x: f64) -> i64 { let c = (x * 100.0).round(); assert!((x * 100.0 - c).abs() < 1e-6, "{x} is no whole hundredth"); c as i64 }
fn figure(n: i64) -> String { format!("{}{}.{:02}", if n < 0 { "-" } else { "" }, n.abs() / 100, n.abs() % 100) }

/* the fold's door: a batch booked whole, or why none of it is. The book it is handed is never written in */
fn fold(book: &str, batch: &[String]) -> Result<String, String> {
    asked(|| {
        let staged = read(&format!(r#"{{"approved":[{}]}}"#, batch.join(",")));
        let new: Vec<String> = arrays::items(staged.get(k::approved)).iter().filter(|e| e.get(k::amends).nil()).map(|e| format!(r#""{}":{{"note":"drawn"}}"#, word(e.get(k::id)))).collect();
        let notes = read(&format!(r#"{{"version":"v1","rows":{{{}}}}}"#, new.join(",")));
        let was = read(book);
        let r = hand::apply_batch(&[was, staged, notes, read(r#"{"today":"2031-02-01","driftBooks":["salt"],"reward":null,"pricing":null,"nextRid":"engine","sortBook":"engine"}"#)]).get(k::answer);
        assert!(said(was) == book, "the book it was handed is written in");
        if r.get(k::ok).t() { Ok(said(r.get(k::book))) } else { Err(said(r.get(k::problems))) }
    })?
}

/* ---- the book on paper ---- */

const GOODS: [&str; 2] = ["salt", "oil"];
const BOOK: &str = r#"{"PRODUCTS":{"salt":{"id":"salt","name":"Salt","unit":"unit"},"oil":{"id":"oil","name":"Oil","unit":"unit"}},"PROD_ORDER":["salt","oil"],
    "roster":["ZZ1-AAA","ZZ2-BBB","SQ1-SSS"],"associates":["ZZ1-AAA"],"partners":[],"sales":[],"purchases":[],"loans":[],"selfUseLog":[],"customerRefunds":[],
    "STATED_STOCK":7,"PROD_OPENING":{"salt":{"qty":7,"costPerKg":60},"oil":{"qty":3,"costPerKg":20,"stated":3}},"COUNT_ON":{"salt":"2031-01-01","oil":"2031-01-01"},"NOTES":{}}"#;

/* `code`: the paper's own name for a row, which the row carries as its order code; `back`: what is owed back on it */
#[derive(Clone, Debug, PartialEq)]
struct Row { code: String, sale: bool, goods: usize, qty: i64, moved: i64, total: i64, delivery: i64, paid: i64, back: i64, off: bool }
impl Row {
    fn owed(&self) -> i64 { if self.off { 0 } else { self.total + self.delivery } }
    /* once it is owed back it stays so, until he closes it */
    fn owe(&mut self) { if self.sale { self.back = self.back.max(self.paid - self.owed()); } }
}
/* `gone`: how much less than the rows say a shelf holds, by its counts and losses; `counted`: the day of its last count; `lent`: what is lent out less what is borrowed */
#[derive(Clone)]
struct Paper { shelf: [i64; 2], gone: [i64; 2], counted: [i64; 2], lent: i64, rows: Vec<Row> }

struct Draw { n: u64, no: i64 }
impl Draw {
    fn new(seed: u64) -> Draw { Draw { n: 0x9e37_79b9_7f4a_7c15u64.wrapping_mul(seed), no: 0 } }
    fn up_to(&mut self, n: i64) -> i64 { self.n ^= self.n << 13; self.n ^= self.n >> 7; self.n ^= self.n << 17; ((self.n >> 32) % n.max(1) as u64) as i64 }
    /* from nought to `n`, and often one end of it */
    fn part(&mut self, n: i64) -> i64 { match self.up_to(6) { 0 => 0, 1 | 2 => n, _ => self.up_to(n + 1) } }
    fn one_of<T: Clone>(&mut self, of: &[T]) -> Option<T> { let i = self.up_to(of.len() as i64) as usize; of.get(i).cloned() }
    /* the next entry's moment, which is its name, and its day: five hours after the last */
    fn next(&mut self) -> (String, i64) { self.no += 1; let h = 19 + 5 * self.no; assert!(h < 31 * 24); (format!("{}T{:02}:00:00.000Z", day(1 + h / 24), h % 24), 1 + h / 24) }
}
fn day(n: i64) -> String { format!("2031-01-{n:02}") }

/* an entry as it is staged: a new row, or what is done to one (`rid`, the engine's own name for it). `held`: what the row had been paid when a payment was measured */
fn new_row(id: &str, list: &str, on: i64, row: &str) -> String {
    format!(r#"{{"id":"{id}","status":"approved","collection":"{list}","row":{{"date":"{0}",{row}}},"entry":{{"at":"{id}","payload":{{"mode":"new","date":"{0}"}}}}}}"#, day(on))
}
fn done_to(id: &str, on: i64, r: &Row, rid: &str, kind: &str, held: Option<i64>, more: &str) -> String {
    let (list, way, held) = (if r.sale { "sales" } else { "purchases" }, if r.sale { "SELL" } else { "BUY" }, held.map_or(String::new(), |c| format!(r#""cash":{}"#, figure(c))));
    format!(r#"{{"id":"{id}","status":"approved","collection":"{list}","amends":"{rid}","amendKind":"{kind}","row":{{{held}}},"entry":{{"at":"{id}","payload":{{"direction":"{way}","date":"{}",{more}}}}}}}"#, day(on))
}

#[derive(Clone, Copy, PartialEq)]
enum Do { Sale, Lot, Out, In, Pay, Restate, Terms, Loss, Loan, Count, Cancel }
const ALL: [Do; 15] = [Do::Sale, Do::Sale, Do::Lot, Do::Out, Do::Out, Do::In, Do::In, Do::Pay, Do::Restate, Do::Restate, Do::Terms, Do::Loss, Do::Loan, Do::Count, Do::Cancel];
type Named = Vec<(String, String)>;

impl Paper {
    fn row(&mut self, code: &str) -> &mut Row { self.rows.iter_mut().find(|r| r.code == code).unwrap() }
    /* a row that is on, of those an entry can name: the ones the book held when the batch was made */
    fn some(&self, d: &mut Draw, rids: &Named, is: impl Fn(&Row) -> bool) -> Option<(Row, String)> {
        let of: Vec<_> = self.rows.iter().filter(|r| !r.off && is(r)).filter_map(|r| rids.iter().find(|x| x.0 == r.code).map(|x| (r.clone(), x.1.clone()))).collect();
        d.one_of(&of)
    }
    /* one entry drawn, and the paper as it leaves it; none where there is nothing to do it to */
    fn entry(&mut self, d: &mut Draw, what: Do, rids: &Named) -> Option<String> {
        let ((id, on), g) = (d.next(), d.up_to(2) as usize);
        let (shelf, sale) = (self.shelf[g], what != Do::Lot);
        Some(match what {
            Do::Sale | Do::Lot => {
                let (qty, total) = (1 + d.up_to(400), 100 * d.up_to(600) + d.no);
                let mut r = Row { code: format!("o{}", d.no), sale, goods: g, qty, moved: d.part(if sale { qty.min(shelf) } else { qty }), total, delivery: if sale && d.up_to(3) == 0 { 1 + d.up_to(3000) } else { 0 }, paid: 0, back: 0, off: false };
                r.paid = d.part(r.owed());
                self.shelf[g] += if sale { -r.moved } else { r.moved };
                let own = if sale { format!(r#""customer":"{}","cost":{},"deliveredQty":{},"delivery":{}"#, ["ZZ1-AAA", "ZZ2-BBB"][d.up_to(2) as usize], figure(total / 2), figure(r.moved), figure(r.delivery)) }
                    else { format!(r#""supplier":"SQ1-SSS","receivedQty":{}{}"#, figure(r.moved), if r.moved == 0 { r#","inTransit":true"# } else { "" }) };
                let row = format!(r#""orderCode":"{}","product":"{}","qty":{},"total":{},"cash":{},{own}"#, r.code, GOODS[g], figure(qty), figure(total), figure(r.paid));
                self.rows.push(r);
                new_row(&id, if sale { "sales" } else { "purchases" }, on, &row)
            }
            /* goods with money or without, or money alone */
            Do::Out | Do::In | Do::Pay => {
                let sale = what == Do::Out || what == Do::Pay && d.up_to(3) > 0;
                let (r, rid) = self.some(d, rids, |r| r.sale == sale && if what == Do::Pay { r.paid < r.owed() } else { r.moved < r.qty })?;
                let kg = if what == Do::Pay { 0 } else { d.part((r.qty - r.moved).min(if sale { self.shelf[r.goods] } else { r.qty })) };
                let cash = if what == Do::Pay || d.up_to(2) == 0 { d.part((r.owed() - r.paid).max(0)) } else { 0 };
                if kg + cash == 0 { return None; }
                self.shelf[r.goods] += if sale { -kg } else { kg };
                let own = self.row(&r.code);
                own.moved += kg;
                own.paid += cash;
                done_to(&id, on, &r, &rid, if sale || kg > 0 && cash > 0 || d.up_to(2) == 0 { "Fulfilment" } else if kg > 0 { "Receipt" } else { "Payment" }, Some(r.paid), &format!(r#""cash":{},"kg":{}"#, figure(cash), figure(kg)))
            }
            /* what has moved, said anew: no more than there is of it, on the row and on the shelf */
            Do::Restate => {
                let (r, rid) = self.some(d, rids, |_| true)?;
                let shelf = &mut self.shelf[r.goods];
                let (least, most) = if r.sale { (0, r.qty.min(r.moved + *shelf)) } else { ((r.moved - *shelf).max(0), r.qty) };
                let now = least + d.part(most - least);
                if now == r.moved { return None; }
                *shelf += if r.sale { r.moved - now } else { now - r.moved };
                self.row(&r.code).moved = now;
                done_to(&id, on, &r, &rid, "Correction", None, &format!(r#""fields":{{"{}":{}}}"#, if r.sale { "deliveredQty" } else { "receivedQty" }, figure(now)))
            }
            Do::Terms => {
                let (r, rid) = self.some(d, rids, |_| true)?;
                let (now, own) = (100 * d.up_to(r.total / 50 + 1) + d.no, self.row(&r.code));
                own.total = now;
                own.owe();
                done_to(&id, on, &r, &rid, "Correction", None, &format!(r#""fields":{{"total":{}}}"#, figure(now)))
            }
            /* one dated after the last count draws the shelf; one dated on it or before says what that count found short */
            Do::Loss => {
                let on = if d.up_to(3) == 0 { 1 + d.up_to(on) } else { on };
                let draws = on > self.counted[g];
                let kg = d.part(if draws { shelf } else { 500 });
                if kg == 0 { return None; }
                if draws { self.shelf[g] -= kg; self.gone[g] += kg; }
                new_row(&id, "loss", on, &format!(r#""product":"{}","kg":{},"why":"drawn""#, GOODS[g], figure(kg)))
            }
            Do::Loan => {
                let out = d.up_to(2) == 0;
                let kg = d.part(if out { self.shelf[0] } else { 500 });
                if kg == 0 { return None; }
                let kg = if out { kg } else { -kg };
                self.shelf[0] -= kg;
                self.lent += kg;
                new_row(&id, "loan", on, &format!(r#""direction":"{}","party":"ZZ1-AAA","form":"kg","valueKg":{}"#, if out { "out" } else { "in" }, figure(kg.abs())))
            }
            Do::Count => {
                let (now, on) = (d.part(900), if d.up_to(3) == 0 { 1 + d.up_to(on) } else { on });
                self.gone[g] += shelf - now;
                (self.shelf[g], self.counted[g]) = (now, on);
                new_row(&id, "count", on, &format!(r#""product":"{}","qty":{}"#, GOODS[g], figure(now)))
            }
            Do::Cancel => {
                let (r, rid) = self.some(d, rids, |r| r.moved == 0)?;
                let own = self.row(&r.code);
                own.off = true;
                own.owe();
                done_to(&id, on, &r, &rid, "Cancellation", None, r#""cash":0"#)
            }
        })
    }
}

/* a book beside its paper, and the engine's name for each row of it */
struct Kept { book: String, paper: Paper, rids: Named }
impl Kept {
    fn new() -> Kept { Kept { book: told(|| said(read(BOOK))), paper: Paper { shelf: [700, 300], gone: [0, 0], counted: [1, 1], lent: 0, rows: vec![] }, rids: vec![] } }
    fn batch(&mut self, d: &mut Draw, of: &[Do], most: i64) -> Vec<String> {
        let batch: Vec<_> = (0..1 + d.up_to(most)).filter_map(|_| { let what = d.one_of(of).unwrap(); self.paper.entry(d, what, &self.rids) }).collect();
        self.books(&batch);
        batch
    }
    /* booked: and then the book says what the paper says, of each shelf and of each row */
    fn books(&mut self, batch: &[String]) {
        self.book = fold(&self.book, batch).unwrap_or_else(|why| panic!("{why}, of {batch:#?}"));
        let paper = &self.paper;
        self.rids = told(|| {
            let (b, mut rids) = (read(&self.book), vec![]);
            let stated = [b.get(k::STATED_STOCK), b.get(k::PROD_OPENING).get(k::oil).get(k::stated)].map(|v| cents(v.n()));
            assert!(stated == paper.shelf && stated.iter().all(|x| *x >= 0), "the shelves hold {stated:?} where the paper has {:?}", paper.shelf);
            for (list, sale) in [(k::sales, true), (k::purchases, false)] {
                for x in arrays::items(b.get(list)) {
                    let (rid, code) = (word(x.get(k::rid)), word(x.get(k::orderCode)));
                    let back = arrays::items(b.get(k::customerRefunds)).iter().filter(|r| word(r.get(k::rid)) == rid).map(|r| cents(r.get(k::amount).n())).sum();
                    let (moved, paid, owed) = if sale { (engine::txPhys(*x), engine::txPaid(*x).n(), engine::txOwed(*x)) } else { (engine::poRecvUnits(*x), engine::poCash(*x), x.get(k::total).n()) };
                    let row = Row { code, sale, goods: (word(x.get(k::product)) == GOODS[1]) as usize, qty: cents(x.get(k::qty).n()), moved: cents(moved.n()), total: cents(x.get(k::total).n()),
                        delivery: if sale { cents(x.get(k::delivery).n()) } else { 0 }, paid: cents(paid), back, off: x.get(k::cancelled).t() };
                    assert_eq!(Some(&row), paper.rows.iter().find(|r| r.code == row.code));
                    assert!(row.off || cents(owed) == row.owed(), "{rid} comes to {owed} and not {}", row.owed());
                    rids.push((row.code, rid));
                }
            }
            assert_eq!(rids.len(), paper.rows.len());
            rids
        });
    }
}
/* two books are one, but for what each fold says of itself, for these, and for what is taken out of a row of each */
fn same(was: &str, now: &str, not: &[K], row: impl Fn(V, V), why: impl std::fmt::Display) {
    told(|| {
        let (a, b) = (read(was), read(now));
        for list in [k::sales, k::purchases] { for (x, y) in arrays::items(a.get(list)).iter().zip(arrays::items(b.get(list))) { row(*x, *y); } }
        for (x, key) in [a, b].iter().flat_map(|x| [k::NOTES, k::QUEUE_COMMITTED].iter().chain(not).map(move |key| (x, key))) { objects::remove(*x, *key); }
        assert_eq!(said(b), said(a), "{why}");
    });
}

/* which draw went wrong */
struct Seed(u64);
impl Drop for Seed { fn drop(&mut self) { if std::thread::panicking() { eprintln!("drawn from seed {}", self.0); } } }
/* and what was drawn of what the law is about: a law nothing was asked of holds nothing */
fn drawn(or: u64, all: &[&str], mut one: impl FnMut(u64, &mut Draw, &mut BTreeSet<String>)) {
    let was = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |i| if !i.payload().is::<()>() { was(i) }));
    let (n, mut met) = (|k: &str, or: u64| std::env::var(k).map_or(or, |n| n.parse().unwrap()), BTreeSet::new());
    let (from, many) = (n("SEED", 1), n("SEEDS", or));
    for seed in from..from + many { let _seed = Seed(seed); one(seed, &mut Draw::new(seed), &mut met); }
    if many >= or { assert_eq!(met.iter().map(String::as_str).collect::<Vec<_>>(), all, "all of this was to be drawn, and this alone"); }
}

/* ---- the laws ---- */

#[test]
fn what_stands_on_a_shelf_is_what_came_in_less_what_went_out() {
    let _one = alone();
    salt_level();
    drawn(300, &[], |_, d, _| {
        let mut it = Kept::new();
        for _ in 0..10 {
            /* now and then counts and losses alone: which count a loss is held against is a thing of the two */
            let (was, of) = (it.book.clone(), if d.up_to(4) > 0 { &ALL[..] } else { &[Do::Count, Do::Loss] });
            let batch = it.batch(d, of, 5);
            let one = batch.iter().fold(was, |b, e| fold(&b, std::slice::from_ref(e)).unwrap_or_else(|why| panic!("{why}, alone")));
            same(&one, &it.book, &[], |_, _| (), format!("one at a time, of {batch:#?}"));
            let held = [-1 - d.up_to(500), d.up_to(5000)];
            told(|| {
                let (b, p) = (read(&it.book), &it.paper);
                for (g, name) in GOODS.iter().enumerate() {
                    let of = |list: K| arrays::filter(b.get(list), &|r: V, _: f64| -> bool { word(r.get(k::product)) == *name });
                    let lots = of(k::purchases);
                    /* the rows alone, and how far the shelf is from them */
                    let i = read(&format!(r#"{{"isSalt":{},"loanUnits":{},"counted":{},"today":"2031-02-01"}}"#, g == 0, figure(p.lent), figure(p.shelf[g])));
                    for (key, v) in [(k::opening, b.get(k::PROD_OPENING).get([k::salt, k::oil][g])), (k::sales, of(k::sales)), (k::purchases, lots)] { objects::set(i, key, v); }
                    let w = engine::walk(i);
                    assert_eq!([k::ledgerStock, k::selfUse, k::surplus].map(|key| cents(w.get(key).n())), [p.shelf[g] + p.gone[g], p.gone[g].max(0), (-p.gone[g]).max(0)], "the rows of {name}");
                    /* what is left of a lot is part of it, and all of them with what lies beyond them are the shelf, whatever that is said to hold */
                    for held in [p.shelf[g], held[0], held[1]] {
                        let a = engine::lotAlloc(lots, held as f64 / 100.0);
                        let left = arrays::items(a.get(k::lots)).iter().map(|l| { let (n, of) = (cents(l.get(k::left).n()), cents(l.get(k::recv).n())); assert!((0..=of).contains(&n), "{n} is left of a lot of {of}"); n });
                        assert_eq!(left.sum::<i64>() + cents(a.get(k::beyond).n()), held.max(0), "what is left of the lots of {name}");
                    }
                }
            });
        }
    });
}

#[test]
fn an_undo_gives_the_same_book_back() {
    let _one = alone();
    salt_level();
    drawn(300, &["cancel", "hand", "pay", "payhand", "terms"], |_, d, met| {
        let mut it = Kept::new();
        for _ in 0..5 {
            it.batch(d, &ALL, 4);
            /* some of it done to one order; then what stood before each step stands again when it is undone, the newest first */
            let off = d.up_to(4) == 0;
            let Some((r, rid)) = it.paper.some(d, &it.rids, |r| if off { r.moved == 0 } else { r.sale }) else { continue };
            let (own, mut stood) = (vec![(r.code.clone(), rid.clone())], vec![]);
            for _ in 0..if off { 1 } else { 1 + d.up_to(3) } {
                let (was, what) = ((it.book.clone(), it.paper.clone()), if off { Do::Cancel } else { d.one_of(&[Do::Out, Do::Pay, Do::Restate, Do::Terms]).unwrap() });
                if let Some(e) = it.paper.entry(d, what, &own) { it.books(&[e]); stood.push((what, was)); }
            }
            while let Some((what, (was, paper))) = stood.pop() {
                let (kind, back) = if off { ("cancel".into(), r#""fields":{"cancelled":false,"cancelledOn":null}"#.into()) } else {
                    told(|| {
                        let sales = read(&it.book).get(k::sales);
                        let u = engine::undoOf(*arrays::items(sales).iter().find(|x| word(x.get(k::rid)) == rid).unwrap(), NULL);
                        assert!(!u.get(k::fault).t(), "{} of {}", said(u), it.book);
                        (word(u.get(k::kind)), format!(r#""undo":{},"fields":{}"#, said(u.get(k::i)), said(u.get(k::fields))))
                    })
                };
                let owed = it.paper.row(&r.code).back;
                it.paper = paper;
                it.paper.row(&r.code).back = owed;
                let (id, on) = d.next();
                let stepped = it.book.clone();
                it.books(&[done_to(&id, on, &r, &rid, "Correction", None, &back)]);
                same(&was, &it.book, &[k::customerRefunds], |was, now| if word(now.get(k::rid)) == rid {
                    for r in [was, now] { for key in [k::amend, k::r#mod] { objects::remove(r, key); } }
                    /* the day it was paid in full goes with the payment, though an older one stood there; the day goods last went out with the last of them, where a
                       handover is undone, and else it is left */
                    if now.get(k::paidOn).nil() { objects::remove(was, k::paidOn); }
                    assert!(what != Do::Out || kind == "pay" || now.get(k::deliveredQty).n() > 0.0 || now.get(k::deliveredOn).nil(), "nothing is out, and it went out on {}", said(now));
                    for r in [was, now] { objects::remove(r, k::deliveredOn); }
                }, format!("by {back} on {stepped}"));
                met.insert(kind);
            }
        }
    });
}

#[test]
fn a_payment_goes_no_further_than_its_row_has_room() {
    let _one = alone();
    salt_level();
    drawn(300, &["booked", "cancelled", "past it by his word", "reached this row after the payment was measured"], |seed, d, met| {
        /* on a fair draw every payment fits its row when it is measured, and no terms change: then no row is ever paid past what it comes to */
        let (mut it, mut waiting, fair) = (Kept::new(), vec![], seed % 2 == 0);
        for _ in 0..30 {
            match d.up_to(8) {
                0 => { it.batch(d, if fair { &[Do::Sale, Do::Lot] } else { &[Do::Sale, Do::Lot, Do::Terms, Do::Cancel] }, 3); }
                1..=4 => if let Some((r, rid)) = it.paper.some(d, &it.rids, |r| !fair || r.paid < r.owed()) {
                    let room = (r.owed() - r.paid).max(0);
                    let past = if fair || d.up_to(6) > 0 { 0 } else { 1 + d.up_to(5000) };
                    let cash = if past > 0 { room + past } else { d.part(room) };
                    if cash > 0 { waiting.push((r, rid, cash)); }
                },
                /* some of those that wait are booked at once, in any order */
                _ => {
                    let (mut paper, mut why, mut batch) = (it.paper.clone(), vec![], vec![]);
                    for _ in 0..(1 + d.up_to(3)).min(waiting.len() as i64) {
                        if !fair && d.up_to(8) == 0 { batch.extend(paper.entry(d, Do::Cancel, &it.rids)); continue; }
                        let i = d.up_to(waiting.len() as i64) as usize;
                        let ((r, rid, cash), (id, on)) = (waiting.swap_remove(i), d.next());
                        batch.push(done_to(&id, on, &r, &rid, if r.sale || d.up_to(2) == 0 { "Fulfilment" } else { "Payment" }, Some(r.paid), &format!(r#""cash":{},"kg":0"#, figure(cash))));
                        let (own, n) = (paper.row(&r.code), why.len());
                        if own.off { why.push("cancelled"); }
                        if own.paid > r.paid && own.paid + cash > own.total + own.delivery { why.push("reached this row after the payment was measured"); }
                        if why.len() > n { continue; }
                        own.paid += cash;
                        own.owe();
                        met.insert(if own.paid > own.owed() { "past it by his word" } else { "booked" }.into());
                    }
                    if why.is_empty() { it.paper = paper; it.books(&batch); continue; }
                    /* one with no room, and none of the batch is booked */
                    let e = fold(&it.book, &batch).expect_err("a payment with no room is booked");
                    let why = why.iter().find(|why| e.contains(**why)).unwrap_or_else(|| panic!("{e}, where {why:?}"));
                    met.insert((*why).into());
                }
            }
            assert!(!fair || it.paper.rows.iter().all(|r| r.paid <= r.owed() && r.back == 0));
        }
    });
}
