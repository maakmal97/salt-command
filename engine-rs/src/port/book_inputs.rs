//! book-inputs: engine/book-inputs.mjs, written in Rust by tools/rustgen.mjs. Edit the JavaScript, then `node tools/rustgen.mjs --sync`.

use super::{rules, snapshot};
use crate::rt::{self as js, words::k, EMPTY, FALSE, NAN, NULL, TRUE, UNDEF, V};
use crate::{key, s};
use std::cell::Cell;

/* the master's `const DEFAULT_PROD='salt'` (not a book key): the book a row with no product belongs to. Left out, every salt row, which names no product, falls out of salt's walk. */
pub const DEFAULT_PROD: V = s!("salt");

pub fn loanLeft(l: V) -> f64 {
    let _r = js::Region::new();
    if !l.t() || l.get(k::status).is(s!("settled")) { 0.0 } else { js::fix(js::max(0.0, js::or0(l.get(k::valueKg).n()) - js::arrays::reduce_n(js::or(l.get(k::repaid), || js::arrays::new(0)), &|a: f64, x: V, _: f64| -> f64 { a + js::or0(x.get(k::kg).n()) }, 0.0)), 2) }
}

pub fn loanOutUnits(loans: V) -> f64 {
    let _r = js::Region::new();
    js::arrays::reduce_n(loans, &|a: f64, l: V, _: f64| -> f64 { a + (if l.get(k::preOpening).t() || l.get(k::direction).is(s!("in")) { 0.0 } else { loanLeft(l) }) }, 0.0)
}

pub fn loanInUnits(loans: V) -> f64 {
    let _r = js::Region::new();
    js::arrays::reduce_n(loans, &|a: f64, l: V, _: f64| -> f64 { a + (if l.get(k::direction).is(s!("in")) { loanLeft(l) } else { 0.0 }) }, 0.0)
}

/* * the context the engine's pricing() takes, from a book object (ledger/book.json's shape) */
pub fn inputsFromBook(book: V) -> V {
    let loans: V = if book.get(k::loans).is_arr() { book.get(k::loans) } else { js::arrays::new(0) };
    /* the page's render cache, fresh for each pricing: the engine keys every entry by product, customer, size and override, so one object serves all six books. Without it every card
         and every suggestion recomputes the whole cost stack (1.6 s on today's book, growing with customers times rows); with it about a third of that, the same figures.
         The cache is data, an object the engine reads and writes by key (a key always holds a "|", so none is a name an object inherits), never a function. */
    return js::objects::lit(&[k::memo, k::sales, k::purchases, k::opening, k::statedStockBy, k::statedStock, k::loanUnits, k::supplierReceivable, k::counts, k::selfUseLog, k::quotes, k::priceSet, k::costRule, k::defaultProd, k::refunds, k::roster, k::partners, k::tierOf, k::prodOrder, k::market, k::introductions], &[js::objects::new(0), js::or(book.get(k::sales), || js::arrays::new(0)), js::or(book.get(k::purchases), || js::arrays::new(0)), js::or(book.get(k::PROD_OPENING), || js::objects::new(0)), js::objects::new(0), book.get(k::STATED_STOCK), V::num(loanOutUnits(loans) - loanInUnits(loans)), if !book.get(k::supplierReceivable).is_undef() { book.get(k::supplierReceivable) } else { NULL }, js::or(book.get(k::COUNTS), || js::arrays::new(0)), js::or(book.get(k::selfUseLog), || js::arrays::new(0)), js::or(book.get(k::QUOTES), || js::objects::new(0)), if !book.get(k::PRICE_SET).is_undef() { book.get(k::PRICE_SET) } else { NULL }, js::or(book.get(k::COST_RULE), || js::objects::new(0)), DEFAULT_PROD, js::or(book.get(k::customerRefunds), || js::arrays::new(0)), js::or(book.get(k::roster), || js::arrays::new(0)), js::or(book.get(k::partners), || js::arrays::new(0)), js::or(book.get(k::TIER_OF), || js::objects::new(0)), js::or(book.get(k::PROD_ORDER), || js::arrays::new(0)), if book.get(k::MARKET).t() && js::is_object(book.get(k::MARKET)) { book.get(k::MARKET) } else { js::objects::new(0) }, if book.get(k::INTRODUCTIONS).is_arr() { book.get(k::INTRODUCTIONS) } else { js::arrays::new(0) }]);
}

/* * the page's TODAY (master: `const TODAY=new Date(new Date(Date.now()+8*36e5).toISOString().slice(0,10))`): the Kuala Lumpur calendar day at midnight UTC. Lock ages, drift signals and profiles read it. */
pub fn klToday(now: f64) -> V { js::dates::from(js::arrays::slice(js::dates::to_iso(js::dates::new(now + (8.0 * 3600000.0))), 0.0, 10.0)) }

/* * PRICING's money part for a book at a moment (an instant, a Date or a number): { sizes, byProduct }. \`over\` is the desk's pxOver (null reads as none). */
pub fn pricingFromBook(book: V, now: f64, over: V) -> V { js::tidy_page!({
    let over: V = js::given(over, || NULL);
    let B: V = inputsFromBook(book);
    let byProduct: V = snapshot::pricing(B, rules::whole(), klToday(now), over);
    let first: V = js::or(js::at(byProduct, B.get(k::defaultProd)), || js::at(byProduct, js::nth(js::or(B.get(k::prodOrder), || js::arrays::new(0)), 0.0)));
    return js::objects::lit(&[k::sizes, k::byProduct], &[if first.t() { first.get(k::sizes) } else { NULL }, byProduct]);
}) }

/* * the figures that decide money, named by product and key, between two PRICING.byProduct objects (rounded to 8 places as the suite compares them): [] when equal.
 *  A customer-keyed map (cards, lift, suggest, and align) names the codes that differ, five at most; every other key names itself. */
pub fn pricingDiffer(a: V, b: V) -> V { js::tidy(|| -> V {
    let r8 = move |v: V| -> V { js::json::stringify_with(v, &|_k: V, x: V| -> V { if x.is_num() { V::num(js::round(x.n() * 100000000.0) / 100000000.0) } else { x } }) };
    let out: V = js::arrays::new(0);
    'c2: for p in js::arrays::Iter::of(js::arrays::sort_text(js::arrays::listed(js::sets::set_of({ let t_1 = js::arrays::new(2); js::arrays::extend(t_1, js::objects::keys_of(js::or(a, || js::objects::new(0)))); js::arrays::extend(t_1, js::objects::keys_of(js::or(b, || js::objects::new(0)))); t_1 })))) {
        let x: V = js::at(js::or(a, || js::objects::new(0)), p);
        let y: V = js::at(js::or(b, || js::objects::new(0)), p);
        if !x.t() || !y.t() {
            js::arrays::push_to(out, js::cat(&[p, s!(" (missing on one side)")]));
            continue 'c2;
        }
        'c4: for k in js::arrays::Iter::of(js::arrays::sort_text(js::arrays::listed(js::sets::set_of({ let t_3 = js::arrays::new(2); js::arrays::extend(t_3, js::objects::keys_of(x)); js::arrays::extend(t_3, js::objects::keys_of(y)); t_3 })))) {
            if js::same(r8(js::at(x, k)), r8(js::at(y, k))) { continue 'c4; }
            if (((js::arrays::includes(js::arrays::of(&[s!("cards"), s!("lift"), s!("suggest"), s!("align")]), k) && js::at(x, k).t()) && js::at(y, k).t()) && js::is_object(js::at(x, k))) && js::is_object(js::at(y, k)) {
                let codes: V = js::arrays::sort_text(js::arrays::filter(js::arrays::listed(js::sets::set_of({ let t_5 = js::arrays::new(2); js::arrays::extend(t_5, js::objects::keys_of(js::at(x, k))); js::arrays::extend(t_5, js::objects::keys_of(js::at(y, k))); t_5 })), &|c: V, _: f64| -> bool { !js::same(r8(js::at(js::at(x, k), c)), r8(js::at(js::at(y, k), c))) }));
                js::arrays::push_to(out, js::cat(&[p, s!("."), k, s!(" ("), V::num(js::arrays::length(codes)), s!(": "), js::arrays::join(js::arrays::slice(codes, 0.0, 5.0), s!(", ")), if js::arrays::length(codes) > 5.0 { s!(", ...") } else { EMPTY }, s!(")")]));
            } else { js::arrays::push_to(out, js::cat(&[p, s!("."), k])); }
        }
    }
    return out;
}) }

/// What the module works out once, when the engine starts.
pub fn start() { {} }
