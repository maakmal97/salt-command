//! book_inputs: THE PRICING SNAPSHOT FROM A BOOK ALONE, PURE.
//!
//! The desk's PRICING is struck in jsdom over the master (tools/book.mjs pricingSnapshot) because `pricing()` (snapshot.rs) takes a context the PAGE
//! builds out of its globals (master `snapCtx`). Every one of those globals is a key of the book, or a one-line sum over one (the loans net, the counts
//! the queue overlay would add), so this builds the same context from a book and calls the same `pricing()`: what a Worker, the Book or a test can do with
//! no page. It is for the Worker to recompute PRICING, and dormant: nothing in the Worker calls it yet, and the chain's step
//! (tools/pricing-parity.mjs) proves each fold that it answers what the page answered.
//!
//! Reproduced from the master, line for line: `loanLeft`, `loanOutUnits`, `loanInUnits`, `loanDrawUnits` (master; here the figure `loanUnits`, data),
//! the empty `statedStockBy` (the page fills it only from a queued count; a book carries its counts in STATED_STOCK and COUNTS), `snapCtx`'s getters. Not
//! here: `obs` (the Whiteboard's observations, advice and no figure) and `profileOf` (how each customer buys: the price list and the drafter READ it, so a
//! Worker-made PRICING must keep it from the last load until it is lifted too): the page alone derives them, and a PRICING made here carries `byProduct` and
//! `sizes` only. No clock of its own: the moment is given. WHERE IT MUST NOT RUN: inside the Book's own request, where its synchronous third of a second to a
//! few seconds (customers times rows) would hold every tap, load and socket; a Worker request or an alarm.

use super::{rules, snapshot};
use crate::rt::{self as js, dates, json, sets, words::k, EMPTY, NULL, V};
use crate::{cat, list, obj, s, spread};

/// the master's `const DEFAULT_PROD='salt'` (not a book key): the book a row with no product belongs to. Left out, every salt row, which names no product,
/// falls out of salt's walk.
pub const DEFAULT_PROD: V = s!("salt");

pub fn loanLeft(l: V) -> f64 {
    let _r = js::Region::new();
    if !l.t() || l.get(k::status).is(s!("settled")) {
        0.0
    } else {
        js::fix(js::max(0.0, l.get(k::valueKg).n0() - l.get(k::repaid).or(|| list![]).sum(&|a, x, _| a + x.get(k::kg).n0(), 0.0)), 2)
    }
}

pub fn loanOutUnits(loans: V) -> f64 {
    let _r = js::Region::new();
    loans.sum(&|a, l, _| a + (if l.get(k::preOpening).t() || l.get(k::direction).is(s!("in")) { 0.0 } else { loanLeft(l) }), 0.0)
}

pub fn loanInUnits(loans: V) -> f64 {
    let _r = js::Region::new();
    loans.sum(&|a, l, _| a + (if l.get(k::direction).is(s!("in")) { loanLeft(l) } else { 0.0 }), 0.0)
}

/// the context the engine's pricing() takes, from a book object (ledger/book.json's shape)
pub fn inputsFromBook(book: V) -> V {
    let loans = if book.get(k::loans).is_arr() { book.get(k::loans) } else { list![] };
    // the page's render cache, fresh for each pricing: the engine keys every entry by product, customer, size and override, so one object serves all six books.
    // Without it every card and every suggestion recomputes the whole cost stack (1.6 s on today's book, growing with customers times rows); with it about a
    // third of that, the same figures. The cache is data, an object the engine reads and writes by key (a key always holds a "|", so none is a name an object
    // inherits), never a function.
    obj! {
        memo: obj! {},
        sales: book.get(k::sales).or(|| list![]),
        purchases: book.get(k::purchases).or(|| list![]),
        opening: book.get(k::PROD_OPENING).or(|| obj! {}),
        statedStockBy: obj! {},
        statedStock: book.get(k::STATED_STOCK),
        loanUnits: loanOutUnits(loans) - loanInUnits(loans),
        supplierReceivable: if !book.get(k::supplierReceivable).is_undef() { book.get(k::supplierReceivable) } else { NULL },
        counts: book.get(k::COUNTS).or(|| list![]),
        selfUseLog: book.get(k::selfUseLog).or(|| list![]),
        quotes: book.get(k::QUOTES).or(|| obj! {}),
        priceSet: if !book.get(k::PRICE_SET).is_undef() { book.get(k::PRICE_SET) } else { NULL },
        costRule: book.get(k::COST_RULE).or(|| obj! {}),
        defaultProd: DEFAULT_PROD,
        refunds: book.get(k::customerRefunds).or(|| list![]),
        roster: book.get(k::roster).or(|| list![]),
        partners: book.get(k::partners).or(|| list![]),
        tierOf: book.get(k::TIER_OF).or(|| obj! {}),
        prodOrder: book.get(k::PROD_ORDER).or(|| list![]),
        // his market switch and re-anchored points (the price band's version 2); absent is on, with none
        market: if book.get(k::MARKET).t() && book.get(k::MARKET).is_object() { book.get(k::MARKET) } else { obj! {} },
        // the associates' introductions, read by the new-buyer line (the price band's version 3)
        introductions: if book.get(k::INTRODUCTIONS).is_arr() { book.get(k::INTRODUCTIONS) } else { list![] },
    }
}

/// the page's TODAY (master: `const TODAY=new Date(new Date(Date.now()+8*36e5).toISOString().slice(0,10))`): the Kuala Lumpur calendar day at midnight UTC.
/// Lock ages, drift signals and profiles read it.
pub fn klToday(now: f64) -> V {
    dates::from(dates::to_iso(dates::new(now + 8.0 * 3600000.0)).slice(0.0, 10.0))
}

/// PRICING's money part for a book at a moment (an instant, a Date or a number): { sizes, byProduct }. \`over\` is the desk's pxOver (null reads as none).
pub fn pricingFromBook(book: V, now: f64, over: V) -> V {
    js::tidy(|| {
        let over = over.given(|| NULL);
        let B = inputsFromBook(book);
        let byProduct = snapshot::pricing(B, *rules::whole, klToday(now), over);
        let first = byProduct.at(B.get(k::defaultProd)).or(|| byProduct.at(B.get(k::prodOrder).or(|| list![]).nth(0.0)));
        obj! { sizes: if first.t() { first.get(k::sizes) } else { NULL }, byProduct }
    })
}

/// the figures that decide money, named by product and key, between two PRICING.byProduct objects (rounded to 8 places as the suite compares them): [] when
/// equal. A customer-keyed map (cards, lift, suggest, and align) names the codes that differ, five at most; every other key names itself.
pub fn pricingDiffer(a: V, b: V) -> V {
    js::tidy(|| {
        let r8 = move |v: V| -> V { json::stringify_with(v, &|_k, x| if x.is_num() { V::num(js::round(x.n() * 100000000.0) / 100000000.0) } else { x }) };
        let out = list![];
        for p in spread![..sets::set_of(spread![..a.or(|| obj! {}).keys(), ..b.or(|| obj! {}).keys()])].sort_text().iter() {
            let x = a.or(|| obj! {}).at(p);
            let y = b.or(|| obj! {}).at(p);
            if !x.t() || !y.t() {
                out.push(cat![p, " (missing on one side)"]);
                continue;
            }
            for k in spread![..sets::set_of(spread![..x.keys(), ..y.keys()])].sort_text().iter() {
                if r8(x.at(k)).same(r8(y.at(k))) {
                    continue;
                }
                if list!["cards", "lift", "suggest", "align"].includes(k) && x.at(k).t() && y.at(k).t() && x.at(k).is_object() && y.at(k).is_object() {
                    let codes = spread![..sets::set_of(spread![..x.at(k).keys(), ..y.at(k).keys()])]
                        .filter(&|c, _| !r8(x.at(k).at(c)).same(r8(y.at(k).at(c))))
                        .sort_text();
                    out.push(cat![
                        p,
                        ".",
                        k,
                        " (",
                        codes.len(),
                        ": ",
                        codes.slice(0.0, 5.0).join(s!(", ")),
                        if codes.len() > 5.0 { s!(", ...") } else { EMPTY },
                        ")",
                    ]);
                } else {
                    out.push(cat![p, ".", k]);
                }
            }
        }
        out
    })
}

/// What the module works out once, when the engine starts.
pub fn start() {}
