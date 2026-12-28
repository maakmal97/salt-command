//! snapshot: engine/snapshot.mjs, written in Rust by tools/rustgen.mjs. Edit the JavaScript, then `node tools/rustgen.mjs --sync`.

use super::{pricing, position};
use crate::rt::{self as js, words::k, EMPTY, FALSE, NAN, NULL, TRUE, UNDEF, V};
use crate::{key, s};
use std::cell::Cell;

pub fn pSales(B: V, p: V) -> V { js::tidy(|| -> V { js::arrays::filter(B.get(k::sales), &|r: V, _: f64| -> bool { js::same(js::or(js::and(r, || r.get(k::product)), || B.get(k::defaultProd)), p) }) }) }

pub fn pPurch(B: V, p: V) -> V { js::tidy(|| -> V { js::arrays::filter(B.get(k::purchases), &|r: V, _: f64| -> bool { js::same(js::or(js::and(r, || r.get(k::product)), || B.get(k::defaultProd)), p) }) }) }

pub fn openingFor(B: V, p: V) -> V { js::or(js::at(B.get(k::opening), p), || js::objects::lit(&[k::qty, k::costPerKg, k::stated, k::uncounted], &[V::num(0.0), NULL, NULL, TRUE])) }

pub fn dAge(C: V, d: V) -> f64 { position::dayAge(C.get(k::today).n(), d) }

pub fn byDate(a: V, b: V) -> f64 {
    let x: V = js::or(a.get(k::receivedOn), || a.get(k::date));
    let y: V = js::or(b.get(k::receivedOn), || b.get(k::date));
    if !x.t() || !y.t() { return if !x.t() && !y.t() { 0.0 } else { if !x.t() { 1.0 } else { -(1.0) } }; }
    return if js::lt(x, y) { -(1.0) } else { if js::gt(x, y) { 1.0 } else { 0.0 } };
}

pub fn countedFor(B: V, k: V) -> V {
    if !js::at(B.get(k::statedStockBy), k).nil() { return js::at(B.get(k::statedStockBy), k); }
    let o: V = openingFor(B, k);
    if o.t() && !o.get(k::stated).nil() { return o.get(k::stated); }
    return if js::same(k, B.get(k::defaultProd)) { B.get(k::statedStock) } else { NULL };
}

pub fn posInputs(C: V, P: V) -> V { js::tidy_page!({
    let B: V = C.get(k::B);
    let _isSalt: bool = js::same(P, B.get(k::defaultProd));
    return js::objects::lit(&[k::sales, k::purchases, k::opening, k::isSalt, k::loanUnits, k::counted, k::today, k::supplierReceivable, k::refunds, k::wavgBuyPrev], &[pSales(B, P), pPurch(B, P), openingFor(B, P), V::bool(_isSalt), if _isSalt { B.get(k::loanUnits) } else { V::num(0.0) }, countedFor(B, P), C.get(k::today), if _isSalt && !B.get(k::supplierReceivable).nil() { B.get(k::supplierReceivable) } else { NULL }, js::or(B.get(k::refunds), || js::arrays::new(0)), C.get(k::W).get(k::wavgBuy)]);
}) }

pub fn stockCost(C: V, p: V) -> V { js::tidy_page!({ return position::walk(posInputs(C, p)).get(k::stockCost); }) }

/* the sizes: the walk grid, the printed rungs, a book's own ladder and its stated prices */
pub fn hiddenFor(C: V, P: V) -> V { js::tidy(|| -> V {
    let e: V = if C.get(k::B).get(k::priceSet).t() { js::at(C.get(k::B).get(k::priceSet), P) } else { NULL };
    return if e.t() && e.get(k::hide).is_arr() { js::arrays::map(e.get(k::hide), &|a0: V, _: f64| -> V { V::num(a0.n()) }) } else { js::arrays::new(0) };
}) }

pub fn setPricesFor(C: V, P: V) -> V {
    let e: V = if C.get(k::B).get(k::priceSet).t() { js::at(C.get(k::B).get(k::priceSet), P) } else { NULL };
    return if e.t() && e.get(k::prices).t() { e.get(k::prices) } else { js::objects::new(0) };
}

pub fn sizesFor(C: V, P: V) -> V { js::tidy(|| -> V {
    let S: V = js::or(C.get(k::R).get(k::PRICE_ENGINE).get(k::sizesBy), || js::objects::new(0));
    let all: V = js::arrays::slice(js::or(js::or(js::at(S, P), || js::at(S, C.get(k::B).get(k::defaultProd))), || C.get(k::R).get(k::PRICE_ENGINE).get(k::sizes)), 0.0, f64::INFINITY);
    let hid: V = hiddenFor(C, P);
    let out: V = js::arrays::filter(all, &|q: V, _: f64| -> bool {
        let q: f64 = q.n();
        !(js::arrays::some(hid, &|h: V, _: f64| -> bool {
            let h: f64 = h.n();
            js::abs(h - q) < 0.009
        }))
    });
    return if js::t(js::arrays::length(out)) { out } else { all };
}) }

pub fn shownSizes(C: V, P: V) -> V { js::tidy(|| -> V {
    let B: V = js::at(js::or(C.get(k::R).get(k::PRICE_ENGINE).get(k::boardBy), || js::objects::new(0)), P);
    let all: V = sizesFor(C, P);
    if !B.is_arr() || !(B.get(k::length).t()) { return all; }
    let out: V = js::arrays::filter(all, &|q: V, _: f64| -> bool {
        let q: f64 = q.n();
        js::arrays::some(B, &|b: V, _: f64| -> bool {
            let b: f64 = b.n();
            js::abs(b - q) < 0.009
        })
    });
    return if js::t(js::arrays::length(out)) { out } else { all };
}) }

pub fn shSizes(C: V, P: V) -> V { js::tidy(|| -> V {
    let all: V = js::or(js::and(C.get(k::R).get(k::PRICE_ENGINE).get(k::sizesBy), || js::at(C.get(k::R).get(k::PRICE_ENGINE).get(k::sizesBy), P)), || C.get(k::R).get(k::PRICE_ENGINE).get(k::sizes));
    let B: V = js::at(js::or(C.get(k::R).get(k::PRICE_ENGINE).get(k::boardBy), || js::objects::new(0)), P);
    return if B.is_arr() && B.get(k::length).t() { js::arrays::filter(all, &|q: V, _: f64| -> bool {
        let q: f64 = q.n();
        js::arrays::some(B, &|b: V, _: f64| -> bool {
            let b: f64 = b.n();
            js::abs(b - q) < 0.009
        })
    }) } else { all };
}) }

pub fn ladderFor(C: V, P: V) -> V {
    let o: V = js::at(C.get(k::R).get(k::LADDER_BY), P);
    return if o.t() { { let t_1 = js::objects::copy(C.get(k::R).get(k::LADDER), 1); js::objects::assign(t_1, o); t_1 } } else { C.get(k::R).get(k::LADDER) };
}

/* the lots */
pub fn latestLot(C: V, p: V) -> V { js::tidy(|| -> V {
    /* a lot he was given (a quote of nought) is no purchase and is passed over, as latestCogs passes it */
    let ls: V = js::arrays::sort(js::arrays::filter(pPurch(C.get(k::B), p), &|x: V, _: f64| -> bool { ((position::poLive(x) && (x.get(k::qty).n() > 0.0)) && (x.get(k::total).n() > 0.0)) && (position::poRecvUnits(x).n() > 0.0) }), &|a0: V, a1: V| -> f64 { byDate(a0, a1) });
    let L: V = js::nth(ls, js::arrays::length(ls) - 1.0);
    return if L.t() { js::objects::lit(&[k::qty, k::total, k::rate, k::date, k::sup], &[L.get(k::qty), L.get(k::total), V::num(js::fix(L.get(k::total).n() / L.get(k::qty).n(), 4)), js::or(L.get(k::receivedOn), || L.get(k::date)), L.get(k::supplier)]) } else { NULL };
}) }

pub fn meanLotQty(C: V, p: V) -> V { js::tidy(|| -> V {
    let ls: V = js::arrays::filter(pPurch(C.get(k::B), p), &|x: V, _: f64| -> bool { position::poLive(x) && (x.get(k::qty).n() > 0.0) });
    if !(js::t(js::arrays::length(ls))) { return NULL; }
    return V::num(js::arrays::reduce(ls, &|a: V, x: V, _: f64| -> V { js::add(a, x.get(k::qty)) }, V::num(0.0)).n() / js::arrays::length(ls));
}) }

pub fn windowLots(C: V, p: V) -> V { js::tidy(|| -> V {
    return js::arrays::slice(js::arrays::sort(js::arrays::filter(pPurch(C.get(k::B), p), &|x: V, _: f64| -> bool {
        (((position::poLive(x) && (x.get(k::qty).n() > 0.0)) && (x.get(k::total).n() > 0.0)) && (x.get(k::receivedOn).t() || x.get(k::date).t())) && (position::poRecvUnits(x).n() > 0.0)
    }), &|a0: V, a1: V| -> f64 { byDate(a0, a1) }), -(3.0), f64::INFINITY);
}) }

pub fn priceLockState(C: V, p: V) -> V { js::tidy_page!({
    let L: V = js::at(C.get(k::R).get(k::PRICE_LOCK), p);
    let cur: V = latestLot(C, p);
    if !L.t() { return js::objects::lit(&[k::state, k::lock, k::cur], &[s!("none"), NULL, cur]); }
    if !cur.t() { return js::objects::lit(&[k::state, k::lock, k::cur, k::days], &[s!("locked"), L, NULL, V::num(dAge(C, L.get(k::lockedOn)))]); }
    let same: bool = (js::same(cur.get(k::date), L.get(k::lot).get(k::date)) && (js::abs(cur.get(k::rate).n() - L.get(k::lot).get(k::rate).n()) < 0.005)) && (js::abs(cur.get(k::qty).n() - L.get(k::lot).get(k::qty).n()) < 0.005);
    return js::objects::lit(&[k::state, k::lock, k::cur, k::days, k::sinceLot], &[if same { s!("locked") } else { s!("stale") }, L, cur, V::num(dAge(C, L.get(k::lockedOn))), V::num(dAge(C, L.get(k::lot).get(k::date)))]);
}) }

/* a reward unit (rewardOf) rides its order's drop, so it is not a delivery: it is out of the share and the mean size */
pub fn delShare(C: V, p: V) -> V { js::tidy(|| -> V {
    let rows: V = js::arrays::filter(pSales(C.get(k::B), p), &|s: V, _: f64| -> bool { (!(s.get(k::cancelled).t()) && !(s.get(k::rewardOf).t())) && (position::txPhys(s).n() > 0.009) });
    let said: V = js::arrays::filter(rows, &|s: V, _: f64| -> bool { s.get(k::handover).is(s!("delivered")) || s.get(k::handover).is(s!("collected")) });
    let del: V = js::arrays::filter(said, &|s: V, _: f64| -> bool { s.get(k::handover).is(s!("delivered")) });
    return if js::t(js::arrays::length(said)) { js::objects::lit(&[k::v, k::delivered, k::said, k::of, k::measured], &[V::num(js::arrays::length(del) / js::arrays::length(said)), V::num(js::arrays::length(del)), V::num(js::arrays::length(said)), V::num(js::arrays::length(rows)), TRUE]) } else { js::objects::lit(&[k::v, k::delivered, k::said, k::of, k::measured], &[C.get(k::R).get(k::COST_BASIS).get(k::deliveredShare).get(k::v), V::num(0.0), V::num(0.0), V::num(js::arrays::length(rows)), FALSE]) };
}) }

pub fn avgDelivery(C: V, p: V) -> V { js::tidy(|| -> V {
    let rows: V = js::arrays::filter(pSales(C.get(k::B), p), &|s: V, _: f64| -> bool { (!(s.get(k::cancelled).t()) && !(s.get(k::rewardOf).t())) && (position::txPhys(s).n() > 0.009) });
    let unitsSum: V = js::arrays::reduce(rows, &|a: V, s: V, _: f64| -> V { js::add(a, position::txPhys(s)) }, V::num(0.0));
    return if js::t(js::arrays::length(rows)) { js::objects::lit(&[k::n, k::kg, k::mean], &[V::num(js::arrays::length(rows)), V::num(js::fix(js::figure(unitsSum, k::toFixed), 2)), V::num(js::fix(unitsSum.n() / js::arrays::length(rows), 4))]) } else { js::objects::lit(&[k::n, k::kg, k::mean], &[V::num(0.0), V::num(0.0), NULL]) };
}) }

/* the rates the cost stack reads */
pub fn replRate(C: V, p: V) -> V { js::tidy(|| -> V {
    let ps: V = windowLots(C, p);
    let k: f64 = js::arrays::reduce(ps, &|a: V, x: V, _: f64| -> V { js::add(a, x.get(k::qty)) }, V::num(0.0)).n();
    if k > 0.0 { return V::num(js::fix(js::arrays::reduce(ps, &|a: V, x: V, _: f64| -> V { js::add(a, x.get(k::total)) }, V::num(0.0)).n() / k, 2)); }
    let L: V = latestLot(C, p);
    return if L.t() { V::num(js::fix(js::figure(L.get(k::rate), k::toFixed), 2)) } else { NULL };
}) }

pub fn replCost(C: V, p: V) -> f64 {
    let _r = js::Region::new();
    if js::or(js::at(js::or(C.get(k::B).get(k::costRule), || js::objects::new(0)), p), || js::objects::new(0)).get(k::kind).is(s!("latestCogs")) {
        let lc: V = position::latestCogs(pPurch(C.get(k::B), p), UNDEF);
        if lc.t() { return js::fix(js::figure(lc.get(k::rate), k::toFixed), 2); }
    }
    let r: V = replRate(C, p);
    if !r.nil() { return js::fix(js::figure(r, k::toFixed), 2); }
    let c: V = C.get(k::W).get(k::stockCost);
    return js::fix(js::figure(if !c.nil() { c } else { C.get(k::W).get(k::wavgBuy) }, k::toFixed), 2);
}

pub fn quoteRate(C: V, p: V) -> f64 {
    let _r = js::Region::new();
    let q: V = js::or(js::at(C.get(k::B).get(k::quotes), p), || NULL);
    if (!q.t() || !(q.get(k::tiers).t())) || !(q.get(k::tiers).get(k::length).t()) { return replCost(C, p); }
    return js::max_of(js::arrays::map(q.get(k::tiers), &|t: V, _: f64| -> V { V::num(t.get(k::total).n() / t.get(k::qty).n()) }));
}

pub fn freightRate(C: V, p: V) -> f64 {
    let _r = js::Region::new();
    let mut ps: V = js::arrays::filter(windowLots(C, p), &|x: V, _: f64| -> bool { !x.get(k::freight).nil() });
    if !(js::t(js::arrays::length(ps))) { ps = js::arrays::filter(pPurch(C.get(k::B), p), &|x: V, _: f64| -> bool { (position::poLive(x) && (x.get(k::qty).n() > 0.0)) && !x.get(k::freight).nil() }); }
    let k: f64 = js::arrays::reduce(ps, &|a: V, x: V, _: f64| -> V { js::add(a, x.get(k::qty)) }, V::num(0.0)).n();
    return if k > 0.0 { js::fix(js::arrays::reduce_n(ps, &|a: f64, x: V, _: f64| -> f64 { a + js::or0(x.get(k::freight).n()) }, 0.0) / k, 4) } else { 0.0 };
}

pub fn leakCharge(C: V, p: V) -> V { js::tidy(|| -> V {
    let cmp = move |a: V, b: V| -> f64 {
        let x: V = a.get(k::date);
        let y: V = b.get(k::date);
        if !x.t() || !y.t() { return if !x.t() && !y.t() { 0.0 } else { if !x.t() { 1.0 } else { -(1.0) } }; }
        return if js::lt(x, y) { -(1.0) } else { if js::gt(x, y) { 1.0 } else { 0.0 } };
    };
    let cs: V = js::arrays::sort(js::arrays::filter(C.get(k::B).get(k::counts), &|c: V, _: f64| -> bool { (js::same(js::or(c.get(k::product), || s!("salt")), p) && c.get(k::date).t()) && !c.get(k::drift).nil() }), &|a0: V, a1: V| -> f64 { cmp(a0, a1) });
    let last: V = js::arrays::slice(cs, -(3.0), f64::INFINITY);
    if !(js::t(js::arrays::length(last))) { return NULL; }
    let all: V = js::arrays::sort(js::arrays::filter(C.get(k::B).get(k::counts), &|c: V, _: f64| -> bool { js::same(js::or(c.get(k::product), || s!("salt")), p) && c.get(k::date).t() }), &|a0: V, a1: V| -> f64 { cmp(a0, a1) });
    let i: f64 = js::arrays::find_index(all, &|c: V, _: f64| -> bool { js::same(c.get(k::date), js::nth(last, 0.0).get(k::date)) });
    let start: V = if i > 0.0 { js::nth(all, i - 1.0).get(k::date) } else { NULL };
    let end: V = js::nth(last, js::arrays::length(last) - 1.0).get(k::date);
    let leak: f64 = js::max(0.0, -js::arrays::reduce_n(last, &|a: f64, c: V, _: f64| -> f64 { a + js::or0(c.get(k::drift).n()) }, 0.0));
    let inWin = move |d: V| -> bool { (!!d.t() && (start.nil() || js::gt(d, start))) && js::le(d, end) };
    let sold: f64 = js::arrays::reduce_n(js::arrays::filter(pSales(C.get(k::B), p), &|s: V, _: f64| -> bool { !(s.get(k::cancelled).t()) }), &|a: f64, s: V, _: f64| -> f64 {
        let got: &Cell<f64> = &Cell::new(0.0);
        let tr: &Cell<f64> = &Cell::new(0.0);
        js::arrays::for_each(js::or(s.get(k::amend), || js::arrays::new(0)), &|st: V, _: f64| {
            let k: f64 = js::or0(st.get(k::kg).n());
            if (!st.get(k::kind).is(s!("Fulfilment")) || st.get(k::undone).t()) || !(k > 0.0) { return; }
            tr.set(tr.get() + k);
            if inWin(js::or(st.get(k::date), || s.get(k::date))) { got.set(got.get() + k); }
        });
        let rest: f64 = js::or0(s.get(k::deliveredQty).n()) - tr.get();
        if (rest > 0.0) && inWin(js::or(s.get(k::deliveredOn), || s.get(k::date))) { got.set(got.get() + rest); }
        return a + got.get();
    }, 0.0);
    if !(sold > 0.0) { return NULL; }
    return js::objects::lit(&[k::ratio, k::leak, k::sold, k::cycles, k::from, k::to], &[V::num(js::fix(leak / sold, 4)), V::num(js::fix(leak, 2)), V::num(js::fix(sold, 2)), V::num(js::arrays::length(last)), start, end]);
}) }

pub fn sampleUnits(C: V, p: V) -> f64 {
    let _r = js::Region::new();
    return js::arrays::reduce_n(js::arrays::filter(C.get(k::B).get(k::selfUseLog), &|r: V, _: f64| -> bool { js::same(js::or(r.get(k::product), || C.get(k::B).get(k::defaultProd)), p) && r.get(k::why).is(s!("sample")) }), &|a: f64, r: V, _: f64| -> f64 { a + js::or0(r.get(k::kg).n()) }, 0.0);
}

pub fn shrinkRate(C: V, p: V) -> f64 {
    let _r = js::Region::new();
    let h: f64 = js::add(C.get(k::W).get(k::buyUnits), openingFor(C.get(k::B), p).get(k::qty)).n();
    return if h > 0.0 { js::max(0.0, C.get(k::W).get(k::selfUse).n() - sampleUnits(C, p)) / h } else { 0.0 };
}

/* HIS DECISION: THE NON-REVENUE SHARE A BOOK'S FLOOR CARRIES (RULES.nrsFloor names the book and which of his three
   categories count). Units that left and earned nothing: the count shortfall (the walk's selfUse, the promotion's sample inside it),
   gifts and rewards with reward cover, and written off. Over the units handed over and paid for; a unit settled in kind is paid for. Null where nothing reads: no rule, nothing lost, or nothing paid for.
   HIS ANSWER H: IT IS RE-MEASURED ONLY WHEN HE STATES THE SHELF OR THE COST, never by trading, so the Floor and a salt
   discount, which is a place between the Median and that Floor, stand still between those days. The anchor (`nrsAnchor`) is the
   latest day, today at the latest, of a count, a recorded loss or a landed lot, read off the book; a count still queued on the
   page (the overlay's statedStockBy, which moves the page's shortfall) is a count of today, so the page previews what the fold
   will make. Each row is read as it stood when that day began (`heldBefore`): what it handed over on or after the day is left
   out, what it took back or had undone on or after it is still in, and a write-off dated on or after it (writeOffDay) is still a
   sale. The shortfall is the walk's as it stands: the roll holds it still between counts, and a recorded loss, which moves it, is
   an anchor itself. Still live, said: a loan in kind (the walk's soldUnits carries it undated), reward cover put on an older
   row, a row, a count or a loss dated before the anchor and entered or corrected after it, a lot's units restated under what
   landed, and a loan settled with units left. A book with no count, loss or lot reads live, as it did.
   A WRITE-OFF WITH NO STAMP is dated here by the step that set the flag (writeOffDay asked `exact`, Fable's two reviews of H), not
   by the newest Correction the loyalty walk reads: no road stamps a sale's defaultedOn, and by the newest a later note on a
   written-off row would take the write-off out of the share until the next measure and bring it back, a Floor that bounces.
   Also said: a trail stating more units than the row holds, with a step on or after the day, under-reads that row (one such row
   on the book, cancelled and holding none), and a queued count typed for an earlier day previews as today's. */
pub fn nrsAnchor(C: V, p: V) -> V { js::tidy(|| -> V {
    let dp: V = js::or(C.get(k::B).get(k::defaultProd), || s!("salt"));
    let now: V = if C.get(k::today).t() { todayISO(C) } else { NULL };
    let mine = move |r: V| -> V {
        js::and(js::and(js::and(r, || V::bool(js::same(js::or(r.get(k::product), || dp), p))), || r.get(k::date)), || if !now.t() { TRUE } else { V::bool(js::le(r.get(k::date).text(), now)) })
    };
    let last = move |rows: V| -> V { js::tidy_page!({
        js::or(js::arrays::pop(js::arrays::sort_text(js::arrays::map(js::arrays::filter(js::or(rows, || js::arrays::new(0)), &|a0: V, _: f64| -> bool { mine(a0).t() }), &|r: V, _: f64| -> V { r.get(k::date).text() }))), || NULL)
    }) };
    let lc: V = if C.get(k::B).get(k::purchases).t() { position::latestCogs(pPurch(C.get(k::B), p), now) } else { NULL };
    let queued: V = if (now.t() && C.get(k::B).get(k::statedStockBy).t()) && !js::at(C.get(k::B).get(k::statedStockBy), p).nil() { now } else { NULL };
    return js::arrays::reduce(js::arrays::of(&[js::arrays::of(&[s!("count"), js::or(queued, || last(C.get(k::B).get(k::counts)))]), js::arrays::of(&[s!("loss"), last(C.get(k::B).get(k::selfUseLog))]), js::arrays::of(&[s!("lot"), if lc.t() && lc.get(k::date).t() { lc.get(k::date).text() } else { NULL }])]), &|a: V, x: V, _: f64| -> V {
        if js::nth(x, 1.0).t() && (!a.t() || js::gt(js::nth(x, 1.0), a.get(k::at))) { js::objects::lit(&[k::at, k::by], &[js::nth(x, 1.0), js::nth(x, 0.0)]) } else { a }
    }, NULL);
}) }

/* the units a row had handed over when day `at` began: what it holds now, less every standing move dated on or after that day (a
   Correction that took units back among them, which adds them again), plus a move made before it and undone on or after it. With
   nothing on or after the day it is txPhys to the unit, whatever the trail says. */
pub fn heldBefore(s: V, at: V) -> V { js::tidy(|| -> V {
    let phys: V = position::txPhys(s);
    if !at.t() { return phys; }
    let moves: V = js::arrays::filter(js::or(s.get(k::amend), || js::arrays::new(0)), &|a: V, _: f64| -> bool {
        (a.t() && a.get(k::date).t()) && ((a.get(k::kind).is(s!("Fulfilment")) && (a.get(k::kg).n() > 0.0001)) || (a.get(k::kind).is(s!("Correction")) && (js::abs(js::or0(a.get(k::kg).n())) > 0.0001)))
    });
    let stand: V = js::arrays::filter(moves, &|a: V, _: f64| -> bool { !(a.get(k::undone).t()) });
    let rest: f64 = phys.n() - js::arrays::reduce_n(stand, &|t: f64, a: V, _: f64| -> f64 { t + a.get(k::kg).n() }, 0.0);
    let since: f64 = js::arrays::reduce_n(stand, &|t: f64, a: V, _: f64| -> f64 { t + (if js::ge(a.get(k::date).text(), at) { a.get(k::kg).n() } else { 0.0 }) }, 0.0) + (if (rest > 0.0001) && js::ge(js::or(js::or(s.get(k::deliveredOn), || s.get(k::date)), || EMPTY).text(), at) { rest } else { 0.0 });
    let undone: f64 = js::arrays::reduce_n(moves, &|t: f64, a: V, _: f64| -> f64 { t + (if (a.get(k::undone).is_text() && js::ge(a.get(k::undone), at)) && js::lt(a.get(k::date).text(), at) { a.get(k::kg).n() } else { 0.0 }) }, 0.0);
    return V::num(js::max(0.0, (phys.n() - since) + undone));
}) }

pub fn nrsShare(C: V, p: V) -> V { js::tidy(|| -> V {
    let K_: V = js::at(js::or(js::or(C.get(k::R).get(k::RULES), || js::objects::new(0)).get(k::nrsFloor), || js::objects::new(0)), p);
    if !K_.t() { return NULL; }
    let A: V = nrsAnchor(C, p);
    let at: V = if A.t() { A.get(k::at) } else { NULL };
    let lock: V = js::or(C.get(k::R).get(k::RULES), || js::objects::new(0)).get(k::lockDays);
    let gifts: &Cell<V> = &Cell::new(V::num(0.0));
    let off: &Cell<V> = &Cell::new(V::num(0.0));
    let later: &Cell<f64> = &Cell::new(0.0);
    js::arrays::for_each(pSales(C.get(k::B), p), &|s: V, _: f64| {
        let q: V = heldBefore(s, at);
        later.set(later.get() + (position::txPhys(s).n() - q.n()));
        if s.get(k::cancelled).t() { return; }
        if s.get(k::goodwill).t() {
            gifts.set(js::add(gifts.get(), q));
            return;
        }
        if s.get(k::defaulted).t() && !(at.t() && js::ge(position::writeOffDay(s, lock, TRUE), at)) {
            off.set(js::add(off.get(), q));
            return;
        }
        gifts.set(js::add(gifts.get(), V::num(js::min(q.n(), js::max(0.0, js::or0(s.get(k::coverUnits).n()))))));
    });
    let short: f64 = js::max(0.0, js::or0(C.get(k::W).get(k::selfUse).n()));
    let paid: f64 = ((js::or0(C.get(k::W).get(k::soldUnits).n()) - later.get()) - gifts.get().n()) - off.get().n();
    let lost: f64 = js::add(js::add(if K_.get(k::shortfall).t() { V::num(short) } else { V::num(0.0) }, if K_.get(k::gifts).t() { gifts.get() } else { V::num(0.0) }), if K_.get(k::writtenOff).t() { off.get() } else { V::num(0.0) }).n();
    if !(paid > 0.0) || !(lost > 0.0) { return NULL; }
    return js::objects::assign_all(js::objects::lit(&[k::share, k::shortfall, k::gifts, k::writtenOff, k::paid], &[V::num(js::fix(lost / paid, 6)), V::num(js::fix(short, 2)), V::num(js::fix(js::figure(gifts.get(), k::toFixed), 2)), V::num(js::fix(js::figure(off.get(), k::toFixed), 2)), V::num(js::fix(paid, 2))]), &[js::or(A, || js::objects::new(0))]);
}) }

/* THE PROFIT ENGINE'S FLOOR (PROFIT_RULE in engine/rules.mjs): what the book's demand cost holds. */
pub fn demandRule(C: V) -> V { return js::or(js::or(C.get(k::R).get(k::PROFIT_RULE), || js::objects::new(0)).get(k::demand), || NULL); }

/* the shrink a book's Floor carries: a share he states (`fixed`), else the measured share (nrsShare) where the rule names the book as measured, or
   where there is no PROFIT_RULE at all; null for a book carrying none */
pub fn floorShrink(C: V, p: V) -> V { js::tidy_page!({
    let D: V = demandRule(C);
    if !D.t() { return nrsShare(C, p); }
    let S: V = js::at(js::or(D.get(k::shrink), || js::objects::new(0)), p);
    if !S.t() { return NULL; }
    if (S.get(k::fixed).n() > 0.0) && S.get(k::fixed).n().is_finite() { return js::objects::lit(&[k::share, k::fixed], &[V::num(js::fix(S.get(k::fixed).n(), 6)), TRUE]); }
    return if S.get(k::measured).t() { nrsShare(C, p) } else { NULL };
}) }

/* MONEY ON CREDIT: the days from a row's first handover to the day it was paid in full, weighted by its goods, over the
   rows paid in full on a stated day or by the trail before the day the shrink is measured at (nrsAnchor; today where there is none), so it stands
   still between those days as the shrink does. Not counted: a row still unpaid, a gift, a reward, a write-off (the shrink's), a cancelled row, a
   row with an undated handover, and one paid on a day only assumed. Paid ahead reads nought. The share of the price is PRICE_ENGINE.moneyRate
   times the days over 365. Null with nothing to read or the rule off. */
pub fn creditShare(C: V, p: V) -> V { js::tidy(|| -> V {
    let D: V = demandRule(C);
    if (!D.t() || !(D.get(k::credit).t())) || !(C.get(k::today).t()) { return NULL; }
    let rate: f64 = js::or0(js::or(C.get(k::R).get(k::PRICE_ENGINE), || js::objects::new(0)).get(k::moneyRate).n());
    if !(rate > 0.0) { return NULL; }
    let A: V = nrsAnchor(C, p);
    let by: V = if A.t() { A.get(k::at) } else { todayISO(C) };
    let dn = move |d: V| -> f64 { js::round(js::dates::get_time(dayAt(js::arrays::slice(d.text(), 0.0, 10.0))) / 86400000.0) };
    let w: &Cell<f64> = &Cell::new(0.0);
    let wd: &Cell<f64> = &Cell::new(0.0);
    let n: &Cell<f64> = &Cell::new(0.0);
    js::arrays::for_each(pSales(C.get(k::B), p), &|s0: V, _: f64| {
        if (((!s0.t() || s0.get(k::cancelled).t()) || s0.get(k::goodwill).t()) || s0.get(k::rewardOf).t()) || s0.get(k::defaulted).t() { return; }
        let s: V = asAt(s0, by);
        let t: V = position::txDates(s);
        if (!(t.get(k::fullPaid).t()) || !(t.get(k::pOn).t())) || (!t.get(k::pSrc).is(s!("stated")) && !t.get(k::pSrc).is(s!("trail"))) { return; }
        if js::ge(t.get(k::pOn).text(), by) { return; }
        let held: V = position::txHandSteps(s);
        if !(js::t(js::arrays::length(held))) || js::arrays::some(held, &|x: V, _: f64| -> bool { (!(x.get(k::dated).t()) || !(x.get(k::d).t())) || js::ge(x.get(k::d).text(), by) }) { return; }
        let g: f64 = position::txGoods(s);
        if !(g > 0.0) { return; }
        w.set(w.get() + g);
        wd.set(wd.get() + (g * js::max(0.0, dn(t.get(k::pOn)) - dn(js::nth(held, 0.0).get(k::d)))));
        n.set(n.get() + 1.0);
    });
    if !(w.get() > 0.0) { return NULL; }
    let days: f64 = wd.get() / w.get();
    return js::objects::lit(&[k::share, k::days, k::rows, k::rate, k::by], &[V::num(js::fix((rate * days) / 365.0, 6)), V::num(js::fix(days, 2)), V::num(n.get()), V::num(rate), by]);
}) }

/* a row as it stood when day `by` began, for the credit: every trail step dated on or after it taken out, with the
   cash and the units it moved, so a later payment or handover waits for the next measure as the shrink's rows do. Said: a step undone later,
   and a stated paidOn or deliveredOn on or after the day (the row is then left out until the next measure). */
pub fn asAt(s: V, by: V) -> V { js::tidy(|| -> V {
    let am: V = js::or(s.get(k::amend), || js::arrays::new(0));
    let later: V = js::arrays::filter(am, &|a: V, _: f64| -> bool { ((a.t() && a.get(k::date).t()) && js::ge(a.get(k::date).text(), by)) && !(a.get(k::undone).t()) });
    if !(js::t(js::arrays::length(later))) { return s; }
    let cash: f64 = js::arrays::reduce_n(later, &|t: f64, a: V, _: f64| -> f64 { t + js::or0(a.get(k::cash).n()) }, 0.0);
    let kg: f64 = js::arrays::reduce_n(js::arrays::filter(later, &|a: V, _: f64| -> bool { a.get(k::kind).is(s!("Fulfilment")) || a.get(k::kind).is(s!("Correction")) }), &|t: f64, a: V, _: f64| -> f64 { t + js::or0(a.get(k::kg).n()) }, 0.0);
    return js::objects::merge(&[s, js::objects::lit(&[k::amend, k::cash, k::deliveredQty], &[js::arrays::filter(am, &|a: V, _: f64| -> bool { js::arrays::index_of(later, a) < 0.0 }), V::num(js::fix(js::or0(s.get(k::cash).n()) - cash, 2)), V::num(js::fix(js::or0(s.get(k::deliveredQty).n()) - kg, 4))])]);
}) }

/* DELIVERY AND HANDLING (ask 2): what an order carries, nought until he types a figure: handling, plus delivery times the delivered share */
pub fn demandPerOrder(C: V, p: V) -> f64 {
    let _r = js::Region::new();
    let D: V = demandRule(C);
    if !D.t() { return 0.0; }
    let del: f64 = js::or0(D.get(k::deliveryRM).n());
    let hand: f64 = js::or0(D.get(k::handlingRM).n());
    return js::fix(hand + (if del > 0.0 { del * delShare(C, p).get(k::v).n() } else { 0.0 }), 2);
}

/* what the Floor of a book RULES.unsoldFloor names stands on, over the stock the walk reads; null elsewhere and with nothing unsold */
pub fn unsoldFloor(C: V, p: V) -> V { js::tidy_page!({
    if js::at(js::or(js::or(C.get(k::R).get(k::RULES), || js::objects::new(0)).get(k::unsoldFloor), || js::objects::new(0)), p) != TRUE { return NULL; }
    return viaMemo(C, js::cat(&[s!("unsoldFloor|"), p]), &|| -> V { js::tidy_page!({ position::unsoldCogs(pPurch(C.get(k::B), p), position::walk(posInputs(C, p)).get(k::currentStock).n()) }) });
}) }

/* the records the pricing engine takes */
pub fn inputs(C: V, p: V) -> V { js::tidy_page!({
    let R: V = C.get(k::R);
    let o: V = js::or(C.get(k::over), || js::objects::lit(&[k::cost, k::shrink], &[NULL, NULL]));
    let nr: V = floorShrink(C, p);
    let cr: V = creditShare(C, p);
    let un: V = unsoldFloor(C, p);
    return js::objects::assign_all(if nr.t() { js::objects::lit(&[k::nrs], &[nr]) } else { js::objects::new(0) }, &[if cr.t() && (cr.get(k::share).n() > 0.0) { js::objects::lit(&[k::credit], &[cr]) } else { js::objects::new(0) }, js::objects::lit(&[k::prod, k::lockOn, k::lockState, k::lockBase, k::over, k::lot, k::meanLot, k::quoteRate, k::repl, k::freightRate, k::leak, k::costRule, k::latest, k::costBasis, k::attrib, k::shrinkRate, k::avgDel], &[p, R.get(k::PRICE_LOCK_ON), priceLockState(C, p), js::or(js::at(R.get(k::PRICE_LOCK), p), || NULL), js::objects::lit(&[k::cost, k::shrink], &[o.get(k::cost), o.get(k::shrink)]), latestLot(C, p), meanLotQty(C, p), V::num(quoteRate(C, p)), replRate(C, p), V::num(freightRate(C, p)), leakCharge(C, p), js::or(js::at(js::or(C.get(k::B).get(k::costRule), || js::objects::new(0)), p), || NULL), js::funcs::call(js::funcs::new(Box::new(move |a: &[V]| -> V {
        let x = js::arg(a, 0);
        js::and(x, || js::objects::assign_all(js::objects::lit(&[k::rid, k::date, k::quote, k::freight, k::units, k::rate], &[x.get(k::rid), x.get(k::date), x.get(k::quote), x.get(k::freight), x.get(k::units), x.get(k::rate)]), &[if x.get(k::lots).t() { js::objects::lit(&[k::lots], &[x.get(k::lots)]) } else { js::objects::new(0) }]))
    })), &[position::latestCogs(pPurch(C.get(k::B), p), UNDEF)]), js::objects::lit(&[k::freightPerTrip, k::txnPerDelivery, k::deliveredShare], &[js::objects::lit(&[k::rm], &[R.get(k::COST_BASIS).get(k::freightPerTrip).get(k::rm)]), js::objects::lit(&[k::rm], &[R.get(k::COST_BASIS).get(k::txnPerDelivery).get(k::rm)]), js::objects::lit(&[k::v], &[delShare(C, p).get(k::v)])]), R.get(k::SHRINK_ATTRIB), V::num(shrinkRate(C, p)), avgDelivery(C, p)]), if un.t() { js::objects::lit(&[k::unsold], &[un]) } else { js::objects::new(0) }]);
}) }

/* the policy carries the day's market move on a band book (marketOf) and his re-anchored points (ruleFor). `plain` leaves the move
   out: the evidence (a past sale's place, the 90-day reading) is read against the plain Median, never the day's move. */
/* from the rule's dynamic.since the policy carries the day's reading as `dynamic` (dynamicOf) in place of
   `market` and `test`, and the pricing engine scales the whole band by its f. `plain` carries none of the three: scale 1, the Median at 125. */
pub fn policy(C: V, p: V, plain: V) -> V { js::tidy_page!({
    let R: V = C.get(k::R);
    let pq: V = js::or(js::at(C.get(k::B).get(k::quotes), p), || NULL);
    let dy: V = if plain.t() { NULL } else { dynamicToday(C, p) };
    let mk: V = if plain.t() || dy.t() { NULL } else { marketK(C, p) };
    let tt: V = if plain.t() || dy.t() { NULL } else { testOf(C, p) };
    return js::objects::assign_all(js::objects::lit(&[k::LADDER, k::minPerUnit, k::timePerOrder, k::perOrder, k::floorTo, k::lotFloor, k::stated, k::tierRule, k::tiers, k::boardSizes], &[ladderFor(C, p), js::or(R.get(k::PRICE_ENGINE).get(k::minPerUnit), || V::num(0.0)), js::or(R.get(k::PRICE_ENGINE).get(k::timePerOrder), || V::num(0.0)), V::num(demandPerOrder(C, p)), js::or(js::and(R.get(k::RULES), || R.get(k::RULES).get(k::floorTo)), || V::num(0.0)), js::or(R.get(k::PRICE).get(k::lotFloor), || js::objects::new(0)), setPricesFor(C, p), ruleFor(C, p), if pq.t() && pq.get(k::tiers).t() { pq.get(k::tiers) } else { js::arrays::new(0) }, sizesFor(C, p)]), &[if mk.t() { js::objects::lit(&[k::market], &[mk]) } else { js::objects::new(0) }, if tt.t() { js::objects::lit(&[k::test], &[js::objects::lit(&[k::q, k::rm], &[tt.get(k::q), tt.get(k::rm)])]) } else { js::objects::new(0) }, if dy.t() { js::objects::lit(&[k::dynamic], &[dynamicCarried(dy)]) } else { js::objects::new(0) }]);
}) }

/* ============ THE MARKET ============
   Pure arithmetic on the book, no model and no state: the move on a day is a walk from the rule's `since`, a day at a time, so the Desk, the
   drafter's snapshot, the price lists and the replay of the past read one figure for one day. Each day is read off the book AS IT STOOD WHEN
   THE DAY BEGAN (rows dated before it), so trading through the day moves no price until the next. His switch and his points are the book's
   MARKET document ({[book]: {switch: [{on, from}], anchors: [{q, x, from, price}]}}), written only by entries he approves; an absent document
   is on, with no points of his. Said, not modelled: a loan in kind, a lot part received over several days (all on its receivedOn), a row
   dated earlier and entered later (the walk reads it as of its date, so a past day can read anew). */
pub fn isoOf(d: V) -> V { js::arrays::slice(js::dates::to_iso(d), 0.0, 10.0) }

pub fn dayAt(s: V) -> V { js::dates::from(js::cat(&[s.text(), s!("T00:00:00Z")])) }

pub fn addDays(s: V, n: f64) -> V { isoOf(js::dates::new(js::dates::get_time(dayAt(s)) + (n * 86400000.0))) }

pub fn clampN(v: f64, lo: f64, hi: f64) -> f64 { js::min(hi, js::max(lo, v)) }

pub fn marketDoc(C: V, p: V) -> V {
    let M: V = js::at(js::or(C.get(k::B).get(k::market), || js::objects::new(0)), p);
    return if M.t() && js::is_object(M) { M } else { js::objects::new(0) };
}

pub fn marketRule(C: V, p: V) -> V {
    let R: V = js::at(C.get(k::R).get(k::TIER_RULE), p);
    return if ((R.t() && R.get(k::band).t()) && R.get(k::market).t()) && R.get(k::market).get(k::since).t() { R.get(k::market) } else { NULL };
}

/* his re-anchored points over the rule's own, each from its day, the newest at a size winning; a band book alone */
/* the same reading as of any day, and with `before` his points as they stood when that day began (a point dated the day itself
   left out, since one typed in the afternoon was not there for the morning's order) */
pub fn ruleFor(C: V, p: V) -> V { return ruleOn(C, p, if C.get(k::today).t() { todayISO(C) } else { NULL }, FALSE); }

pub fn ruleOn(C: V, p: V, day: V, before: V) -> V { js::tidy(|| -> V {
    let R: V = js::at(C.get(k::R).get(k::TIER_RULE), p);
    if !R.t() || !(R.get(k::band).t()) { return js::or(R, || NULL); }
    return viaMemo(C, js::cat(&[s!("rule|"), p, s!("|"), day, if before.t() { s!("|before") } else { EMPTY }]), &|| -> V { js::tidy_page!({
        /* the newest point at each size alone, by its day and then its stamp, so a superseded point is
               never read again; withPoints kept the last one too, in the document's own order */
        let by: V = js::objects::new(0);
        js::arrays::for_each(js::arrays::sort(js::arrays::map(js::arrays::filter(js::arrays::filter(js::or(marketDoc(C, p).get(k::anchors), || js::arrays::new(0)), &|a: V, _: f64| -> bool {
            (((a.t() && (a.get(k::q).n() > 0.0)) && (a.get(k::x).n() > 0.0)) && a.get(k::x).n().is_finite()) && ((!day.t() || !(a.get(k::from).t())) || js::le(a.get(k::from).text(), day))
        }), &|a: V, _: f64| -> bool { (!before.t() || !(a.get(k::from).t())) || js::lt(a.get(k::from).text(), day.text()) }), &|a: V, i: f64| -> V { js::objects::lit(&[k::a, k::i], &[a, V::num(i)]) }), &|x: V, y: V| -> f64 {
            if js::lt(js::or(x.get(k::a).get(k::from), || EMPTY).text(), js::or(y.get(k::a).get(k::from), || EMPTY).text()) { -(1.0) } else { if js::gt(js::or(x.get(k::a).get(k::from), || EMPTY).text(), js::or(y.get(k::a).get(k::from), || EMPTY).text()) { 1.0 } else { if js::lt(js::or(x.get(k::a).get(k::at), || EMPTY).text(), js::or(y.get(k::a).get(k::at), || EMPTY).text()) { -(1.0) } else { if js::gt(js::or(x.get(k::a).get(k::at), || EMPTY).text(), js::or(y.get(k::a).get(k::at), || EMPTY).text()) { 1.0 } else { x.get(k::i).n() - y.get(k::i).n() } } } }
        }), &|o: V, _: f64| { js::put(by, js::fixed(o.get(k::a).get(k::q).n(), 4), o.get(k::a)); });
        let A: V = js::arrays::map(js::objects::keys_of(by), &|k: V, _: f64| -> V { js::at(by, k) });
        /* each point carries the price he typed; withPoints keeps it only above nought. That price is his on a day
               when 1 unit is 125, and the day's scale moves it with the band (the pricing engine's bandCurves) */
        return if js::t(js::arrays::length(A)) { pricing::withPoints(R, js::arrays::map(A, &|a: V, _: f64| -> V { js::arrays::of(&[a.get(k::q), a.get(k::x), a.get(k::price)]) })) } else { R };
    }) });
}) }

pub fn switchOn(C: V, p: V, t: V) -> bool {
    let _r = js::Region::new();
    let on: &Cell<bool> = &Cell::new(true);
    js::arrays::for_each(js::or(marketDoc(C, p).get(k::switch), || js::arrays::new(0)), &|s: V, _: f64| { if (s.t() && s.get(k::from).t()) && js::le(s.get(k::from).text(), t) { on.set(s.get(k::on) != FALSE); } });
    return on.get();
}

/* the units a row handed over on the days `inWin` passes, its trail read as heldBefore reads it */
pub fn movedIn(s: V, inWin: &dyn Fn(V) -> bool) -> f64 {
    let moves: V = js::arrays::filter(js::or(s.get(k::amend), || js::arrays::new(0)), &|a: V, _: f64| -> bool {
        ((a.t() && a.get(k::date).t()) && !(a.get(k::undone).t())) && ((a.get(k::kind).is(s!("Fulfilment")) && (a.get(k::kg).n() > 0.0001)) || (a.get(k::kind).is(s!("Correction")) && (js::abs(js::or0(a.get(k::kg).n())) > 0.0001)))
    });
    let rest: f64 = position::txPhys(s).n() - js::arrays::reduce_n(moves, &|t: f64, a: V, _: f64| -> f64 { t + a.get(k::kg).n() }, 0.0);
    return js::arrays::reduce_n(moves, &|t: f64, a: V, _: f64| -> f64 { t + (if inWin(a.get(k::date)) { a.get(k::kg).n() } else { 0.0 }) }, 0.0) + (if (rest > 0.0001) && inWin(js::or(s.get(k::deliveredOn), || s.get(k::date))) { rest } else { 0.0 });
}

/* WHEN A LOT'S UNITS LANDED, the Desk's lotLandings to the letter: a Fulfilment step a part,
   the rest on receivedOn, else the lot's date; one step for the whole lot dated before a stated receivedOn lands on receivedOn; steps past what was
   received land the lot whole on its day. A lot received by a Fulfilment days after its order no longer reads as stock on the day it was ordered. */
pub fn landingsOf(lot: V) -> V { js::tidy(|| -> V {
    let all: V = position::poRecvUnits(lot);
    let day: V = js::or(js::or(lot.get(k::receivedOn), || lot.get(k::date)), || EMPTY).text();
    let out: V = js::arrays::new(0);
    let got: &Cell<f64> = &Cell::new(0.0);
    js::arrays::for_each(js::or(lot.get(k::amend), || js::arrays::new(0)), &|st: V, _: f64| {
        if (((st.t() && st.get(k::kind).is(s!("Fulfilment"))) && !(st.get(k::undone).t())) && (st.get(k::kg).n() > 0.0001)) && st.get(k::date).t() {
            js::arrays::push_to(out, js::arrays::of(&[st.get(k::date).text(), V::num(st.get(k::kg).n())]));
            got.set(got.get() + st.get(k::kg).n());
        }
    });
    if ((lot.get(k::receivedOn).t() && (js::arrays::length(out) == 1.0)) && (js::abs(js::nth(js::nth(out, 0.0), 1.0).n() - all.n()) < 0.0001)) && js::lt(js::nth(js::nth(out, 0.0), 0.0), lot.get(k::receivedOn).text()) { return js::arrays::of(&[js::arrays::of(&[lot.get(k::receivedOn).text(), all])]); }
    if got.get() > js::add(all, V::num(0.0001)).n() { return if all.n() > 0.0001 { js::arrays::of(&[js::arrays::of(&[day, all])]) } else { js::arrays::new(0) }; }
    let left: f64 = js::fix(all.n() - got.get(), 4);
    if js::abs(left) > 0.0001 { js::arrays::push_to(out, js::arrays::of(&[day, V::num(left)])); }
    return out;
}) }

/* THE SHELF AT THE START OF DAY t (one plain cover): the last count dated before it (its qty), else the opening; plus the units of
   each live lot received since, less every handover and recorded loss since. An estimate: a count is taken as the day's end. */
pub fn shelfAt(C: V, p: V, t: V) -> V { js::tidy(|| -> V {
    let dp: V = js::or(C.get(k::B).get(k::defaultProd), || s!("salt"));
    let cs: V = js::arrays::sort(js::arrays::filter(js::or(C.get(k::B).get(k::counts), || js::arrays::new(0)), &|c: V, _: f64| -> bool {
        ((((c.t() && js::same(js::or(c.get(k::product), || dp), p)) && c.get(k::date).t()) && js::lt(c.get(k::date).text(), t)) && !c.get(k::qty).nil()) && c.get(k::qty).n().is_finite()
    }), &|a: V, b: V| -> f64 { if js::lt(a.get(k::date).text(), b.get(k::date).text()) { -(1.0) } else { if js::gt(a.get(k::date).text(), b.get(k::date).text()) { 1.0 } else { 0.0 } } });
    let last: V = js::nth(cs, js::arrays::length(cs) - 1.0);
    let from: V = if last.t() { last.get(k::date).text() } else { NULL };
    let inWin = move |d: V| -> bool { (!!d.t() && js::lt(d.text(), t)) && (from.nil() || js::gt(d.text(), from)) };
    let shelf: &Cell<V> = &Cell::new(if last.t() { V::num(last.get(k::qty).n()) } else { V::num(js::n_or0(openingFor(C.get(k::B), p).get(k::qty))) });
    js::arrays::for_each(pPurch(C.get(k::B), p), &|x: V, _: f64| {
        if !position::poLive(x) { return; }
        js::arrays::for_each(landingsOf(x), &|l: V, _: f64| { if inWin(js::nth(l, 0.0)) { shelf.set(js::add(shelf.get(), js::nth(l, 1.0))); } });
    });
    js::arrays::for_each(pSales(C.get(k::B), p), &|s: V, _: f64| { shelf.set(V::num(shelf.get().n() - movedIn(s, &|a0: V| -> bool { inWin(a0) }))); });
    js::arrays::for_each(js::or(C.get(k::B).get(k::selfUseLog), || js::arrays::new(0)), &|r: V, _: f64| { if (r.t() && js::same(js::or(r.get(k::product), || dp), p)) && inWin(r.get(k::date)) { shelf.set(V::num(shelf.get().n() - js::or0(r.get(k::kg).n()))); } });
    return shelf.get();
}) }

pub fn demandBefore(C: V, p: V, t: V) -> V { js::tidy(|| -> V {
    return js::arrays::map(js::arrays::filter(pSales(C.get(k::B), p), &|s: V, _: f64| -> bool {
        ((((pbPriced(s) && !(s.get(k::rewardOf).t())) && !(s.get(k::goodwill).t())) && s.get(k::date).t()) && js::lt(s.get(k::date).text(), t)) && (s.get(k::qty).n() > 0.0)
    }), &|s: V, _: f64| -> V { js::objects::lit(&[k::date, k::qty], &[s.get(k::date).text(), V::num(s.get(k::qty).n())]) });
}) }

/* the cover on day t: the engine's restockPlan over the demand before it and the shelf at its start, no rhythm, dues or holidays. days is
   Infinity past the forecast; none, no demand measured */
pub fn marketCover(C: V, p: V, t: V) -> V { js::tidy_page!({
    let rows: V = demandBefore(C, p, t);
    let free: f64 = js::fix(js::max(0.0, shelfAt(C, p, t).n()), 2);
    let plan: V = position::restockPlan(js::objects::lit(&[k::rows, k::today, k::free, k::leadDays], &[rows, dayAt(t), V::num(free), V::num(1.0)]));
    if plan.get(k::empty).t() { return js::objects::lit(&[k::free, k::days, k::none], &[V::num(free), NULL, TRUE]); }
    return js::objects::lit(&[k::free, k::days], &[V::num(free), if plan.get(k::coverDays).nil() { V::num(f64::INFINITY) } else { V::num(plan.get(k::coverDays).n()) }]);
}) }

pub fn supplyPts(cv: V, M: V) -> f64 {
    let _r = js::Region::new();
    if (!cv.t() || cv.get(k::none).t()) || cv.get(k::days).nil() { return 0.0; }
    for s in js::arrays::Iter::of(js::or(M.get(k::supply), || js::arrays::new(0))) { if cv.get(k::days).n() <= (js::nth(s, 0.0).n() + 1e-9) { return js::nth(s, 1.0).n(); } }
    return js::or0(M.get(k::long).n());
}

pub fn marketPace(C: V, p: V, t: V, M: V) -> V { js::tidy(|| -> V {
    let P: V = js::or(M.get(k::pace), || js::objects::new(0));
    let rows: V = demandBefore(C, p, t);
    let u = move |n: f64| -> V { js::tidy_page!({
        js::arrays::reduce(js::arrays::filter(rows, &|r: V, _: f64| -> bool { js::ge(r.get(k::date), addDays(t, -n)) }), &|a: V, r: V, _: f64| -> V { js::add(a, r.get(k::qty)) }, V::num(0.0))
    }) };
    let l: f64 = u(js::or_n(P.get(k::long).n(), || 56.0)).n() / js::or_n(P.get(k::long).n(), || 56.0);
    let s: f64 = u(js::or_n(P.get(k::short).n(), || 14.0)).n() / js::or_n(P.get(k::short).n(), || 14.0);
    if !(l > 0.0) { return js::objects::lit(&[k::ratio, k::pts], &[NULL, V::num(0.0)]); }
    let ratio: f64 = js::fix(s / l, 4);
    return js::objects::lit(&[k::ratio, k::pts], &[V::num(ratio), if ratio >= (js::or_n(P.get(k::fast).n(), || 1.25) - 1e-9) { V::num(js::or0(P.get(k::k).n())) } else { if ratio <= (js::or_n(P.get(k::slow).n(), || 0.75) + 1e-9) { V::num(-js::or0(P.get(k::k).n())) } else { V::num(0.0) } }]);
}) }

/* margin a day over [a, b): the goods less the row's own cost, priced sales with a cost; a row with none is left out */
pub fn marginDay(C: V, p: V, a: V, b: V) -> f64 {
    let _r = js::Region::new();
    let rows: V = js::arrays::filter(pSales(C.get(k::B), p), &|s: V, _: f64| -> bool {
        ((((((pbPriced(s) && !(s.get(k::goodwill).t())) && !(s.get(k::rewardOf).t())) && s.get(k::date).t()) && js::ge(s.get(k::date).text(), a)) && js::lt(s.get(k::date).text(), b)) && s.get(k::cost).is_num()) && s.get(k::cost).n().is_finite()
    });
    let days: f64 = js::max(1.0, js::round((dayAt(b).n() - dayAt(a).n()) / 86400000.0));
    return js::arrays::reduce_n(rows, &|t: f64, s: V, _: f64| -> f64 { (t + position::txGoods(s)) - s.get(k::cost).n() }, 0.0) / days;
}

/* margin a day fell `n` weeks running, the newest full week (the seven days before t) under the one before, and so on */
pub fn fellRunning(C: V, p: V, t: V, n: f64) -> bool {
    let _r = js::Region::new();
    let w: V = js::arrays::new(0);
    {
        let mut i: f64 = 0.0;
        while i <= n {
            js::host::turn();
            js::arrays::push_to(w, V::num(marginDay(C, p, addDays(t, (-(7.0)) * (i + 1.0)), addDays(t, (-(7.0)) * i))));
            i = i + 1.0;
        }
    }
    {
        let mut i: f64 = 0.0;
        while i < n {
            js::host::turn();
            if !(js::nth(w, i).n() < (js::nth(w, i + 1.0).n() - 0.005)) { return false; }
            i = i + 1.0;
        }
    }
    return true;
}

/* THE WALK OF THE MOVE from `from` (the rule's since) to `day`, inclusive: each day's target is the supply's points (and the pace's, only once it
   acts), held between min and max, capped at nought while stood down; the move goes at most `step` towards it. Switched off, the move is nought
   that day, and on again it climbs from nought. Answers the last day's entry with the whole log, or null for a book with no market rule. */
pub fn marketWalk(C: V, p: V, day: V, from: V) -> V { js::tidy(|| -> V {
    let M: V = marketRule(C, p);
    if !M.t() { return NULL; }
    let start: V = js::or(from, || M.get(k::since));
    if !day.t() || js::lt(day.text(), start.text()) { return js::objects::lit(&[k::day, k::k, k::on, k::before, k::since, k::log], &[day, V::num(0.0), FALSE, TRUE, start, js::arrays::new(0)]); }
    let step: f64 = js::or_n(M.get(k::step).n(), || 0.05);
    let lo: f64 = M.get(k::min).n();
    let hi: f64 = M.get(k::max).n();
    let st: V = js::or(M.get(k::stand), || js::objects::new(0));
    let log: V = js::arrays::new(0);
    let mut k: f64 = 0.0;
    let mut downTo: V = NULL;
    {
        let mut t: V = start.text();
        while js::le(t, day.text()) {
            js::host::turn();
            'n5: {
                if !switchOn(C, p, t) {
                    k = 0.0;
                    downTo = NULL;
                    js::arrays::push_to(log, js::objects::lit(&[k::day, k::k, k::on], &[t, V::num(0.0), FALSE]));
                    break 'n5;
                }
                let cv: V = marketCover(C, p, t);
                let sp: f64 = supplyPts(cv, M);
                let pc: V = marketPace(C, p, t, M);
                let acts: bool = !(!(M.get(k::pace).t() && M.get(k::pace).get(k::acts).t()));
                let mut target: f64 = clampN(js::add(V::num(sp), if acts { pc.get(k::pts) } else { V::num(0.0) }).n(), lo, hi);
                let mut stood: bool = false;
                if downTo.t() && js::le(t, downTo) { stood = true; } else {
                    downTo = NULL;
                    if ((k > 1e-9) && (st.get(k::weeks).n() > 0.0)) && fellRunning(C, p, t, st.get(k::weeks).n()) {
                        downTo = addDays(t, js::or_n(st.get(k::hold).n(), || 7.0) - 1.0);
                        stood = true;
                    }
                }
                if stood { target = js::min(target, 0.0); }
                k = js::fix(k + clampN(target - k, -step, step), 4);
                js::arrays::push_to(log, js::objects::lit(&[k::day, k::k, k::on, k::target, k::cover, k::long, k::none, k::free, k::supply, k::pace, k::pacePts, k::paceActs, k::stood], &[t, V::num(k), TRUE, V::num(js::fix(target, 4)), if js::is_n(cv.get(k::days), f64::INFINITY) { NULL } else { cv.get(k::days) }, V::bool(js::is_n(cv.get(k::days), f64::INFINITY)), V::bool(!(!(cv.get(k::none).t()))), cv.get(k::free), V::num(sp), pc.get(k::ratio), pc.get(k::pts), V::bool(acts), V::bool(stood)]));
            }
            t = addDays(t, 1.0);
        }
    }
    return js::objects::merge(&[js::nth(log, js::arrays::length(log) - 1.0), js::objects::lit(&[k::since, k::log], &[start, log])]);
}) }

/* the day's move for a book, null off a band book or before the rule's since; marketK the number the walk reads */
/* from dynamic.since the day's entry is the day's reading, not the walk. It keeps the walk's shape (day, k nought, on,
   since) so every reader stands; `supply` is the old step off the day's cover, which marketHeat reads for itself; `dynamic` is dynamicOf's reading and `quote`
   the Median at 1 unit as quoted on the day's policy. */
pub fn marketOf(C: V, p: V) -> V { js::tidy_page!({
    if !(marketRule(C, p).t()) || !(C.get(k::today).t()) { return NULL; }
    let d: V = todayISO(C);
    return viaMemo(C, js::cat(&[s!("market|"), p, s!("|"), d]), &|| -> V { js::tidy_page!({
        if !dynamicOn(C, p, d) { return marketWalk(C, p, d, UNDEF); }
        let dy: V = dynamicOf(C, p, d);
        let M: V = marketRule(C, p);
        let q1: V = pricing::quoteAt(V::num(1.0), cost(C, p), js::objects::merge(&[policy(C, p, TRUE), js::objects::lit(&[k::dynamic], &[js::objects::lit(&[k::f], &[dy.get(k::f)])])]), V::num(0.0));
        return js::objects::assign_all(js::objects::lit(&[k::day, k::k, k::on, k::since, k::dynamic, k::quote], &[d, V::num(0.0), dy.get(k::on), dynamicRule(C, p).get(k::since), dy, if !q1.nil() && q1.n().is_finite() { q1 } else { NULL }]), &[if dy.get(k::on).t() { js::objects::lit(&[k::supply], &[V::num(supplyPts(coverOn(C, p, d), M))]) } else { js::objects::new(0) }]);
    }) });
}) }

pub fn marketK(C: V, p: V) -> V { js::tidy_page!({
    if C.get(k::today).t() && dynamicOn(C, p, todayISO(C)) { return NULL; }
    let m: V = marketOf(C, p);
    return if (m.t() && m.get(k::on).t()) && (js::abs(m.get(k::k).n()) > 1e-9) { m.get(k::k) } else { NULL };
}) }

/* ============ HIS DECISION: THE DYNAMIC MEDIAN (rule S3b) ============
   docs/median-dynamic-question.md. Each day, read off the book as it stood when the day began (rows dated before it, as the move above), 1 unit is
   the base, the 28-day lot blend over the typed supplier's price times `one` (125), plus demand and stock, each up to 15 and each only on an
   unusual day; at once, with no step from the day before and no stand-down. f, that 1-unit price over `one`, scales the whole band in the pricing
   engine (dynF). His switch off sets demand and stock to nought; the base still follows the lots. No state: every day can be read again. */
pub fn dynamicRule(C: V, p: V) -> V {
    let R: V = js::at(C.get(k::R).get(k::TIER_RULE), p);
    return if ((R.t() && R.get(k::band).t()) && R.get(k::dynamic).t()) && R.get(k::dynamic).get(k::since).t() { R.get(k::dynamic) } else { NULL };
}

pub fn dynamicOn(C: V, p: V, t: V) -> bool {
    let _r = js::Region::new();
    let D: V = dynamicRule(C, p);
    return !(!((D.t() && t.t()) && js::ge(t.text(), D.get(k::since).text())));
}

pub fn dynamicToday(C: V, p: V) -> V { js::tidy_page!({ return if C.get(k::today).t() && dynamicOn(C, p, todayISO(C)) { dynamicOf(C, p, todayISO(C)) } else { NULL }; }) }

/* a policy as it stood on day t: the plain policy P scaled by that day's f from the rule's since, P itself before it. A past sale is read on its own
   day's band, never today's */
/* its own day's SCALE, on his points as they stand today, as the replay says of itself ("on today's cost and
   posts"). So a point he types later moves the band a past day is read on at that size; at 1 unit it is also the limit's centre from its day on,
   and never moves a past day's own reading (dynamicCentre is as of the day). test/median-limit.mjs L15 holds both. */
pub fn policyOnDay(C: V, p: V, P: V, t: V) -> V { js::tidy_page!({
    return if dynamicOn(C, p, t) { js::objects::merge(&[P, js::objects::lit(&[k::dynamic], &[js::objects::lit(&[k::f], &[dynamicOf(C, p, t).get(k::f)])])]) } else { P };
}) }

/* what the policy carries: the figures, to 2 places, and f to six places */
pub fn dynamicCarried(d: V) -> V {
    return js::objects::assign_all(js::objects::lit(&[k::day, k::on, k::one, k::f, k::blend, k::n, k::base, k::pace, k::demand, k::cover, k::usual, k::stock], &[d.get(k::day), d.get(k::on), d.get(k::one), d.get(k::f), d.get(k::blend), d.get(k::n), d.get(k::base), d.get(k::pace), d.get(k::demand), d.get(k::cover), d.get(k::usual), d.get(k::stock)]), &[if !d.get(k::lo).nil() { js::objects::lit(&[k::raw, k::centre, k::lo, k::hi, k::held, k::step], &[d.get(k::raw), d.get(k::centre), d.get(k::lo), d.get(k::hi), d.get(k::held), d.get(k::step)]) } else { js::objects::new(0) }]);
}

/* what a reader of the day's market is told of it (Salt Admin's catalogue, the laptop's extract): the 1 unit and the scale, and on a day of the limit
   its centre and its two ends */
pub fn dynamicSaid(d: V) -> V {
    return js::objects::assign_all(js::objects::lit(&[k::one, k::f], &[d.get(k::one), d.get(k::f)]), &[if !d.get(k::lo).nil() { js::objects::lit(&[k::centre, k::lo, k::hi], &[d.get(k::centre), d.get(k::lo), d.get(k::hi)]) } else { js::objects::new(0) }]);
}

/* the Median's limit (the rule's dynamic.limit) on day t, null before its `from`, and THE CENTRE it is struck on: his newest priced
   point at 1 unit as of that day (the MARKET document's, by its day, then its stamp, then its place, as ruleFor reads them), else the
   rule's `one`. As of the day, never today, so a past day reads the centre it was quoted on; and the limit in force that day
   (limitOn). */
pub fn dynamicLimit(C: V, p: V, t: V) -> V { js::tidy_page!({
    let D: V = dynamicRule(C, p);
    let L: V = js::and(D, || pricing::limitOn(D.get(k::limit), t));
    return if (((L.t() && L.get(k::from).t()) && (L.get(k::rm).n() > 0.0)) && dynamicOn(C, p, t)) && js::ge(t.text(), L.get(k::from).text()) { L } else { NULL };
}) }

pub fn dynamicCentre(C: V, p: V, t: V) -> f64 {
    let _r = js::Region::new();
    let D: V = js::or(dynamicRule(C, p), || js::objects::new(0));
    let best: &Cell<V> = &Cell::new(NULL);
    js::arrays::for_each(js::or(marketDoc(C, p).get(k::anchors), || js::arrays::new(0)), &|a: V, _: f64| {
        if (((!a.t() || !js::fixed(a.get(k::q).n(), 4).is(s!("1.0000"))) || !(a.get(k::x).n() > 0.0)) || !(a.get(k::x).n().is_finite())) || (a.get(k::from).t() && js::gt(a.get(k::from).text(), t.text())) { return; }
        let k: V = js::arrays::of(&[js::or(a.get(k::from), || EMPTY).text(), js::or(a.get(k::at), || EMPTY).text()]);
        if (!(best.get().t()) || js::gt(js::nth(k, 0.0), js::nth(best.get().get(k::k), 0.0))) || (js::same(js::nth(k, 0.0), js::nth(best.get().get(k::k), 0.0)) && js::ge(js::nth(k, 1.0), js::nth(best.get().get(k::k), 1.0))) { best.set(js::objects::lit(&[k::a, k::k], &[a, k])); }
    });
    return if (best.get().t() && (best.get().get(k::a).get(k::price).n() > 0.0)) && best.get().get(k::a).get(k::price).n().is_finite() { best.get().get(k::a).get(k::price).n() } else { js::or_n(D.get(k::one).n(), || 125.0) };
}

/* THE BLEND (his 10/60/30): the lots landed (receivedOn, else the lot's date) in the `days` before t, each at its price a unit, freight out (its quote,
   total over qty, as latestLot), ranked cheapest first; the lot of rank i of n sits in the first band whose share reaches i/n; each band's plain mean
   takes its weight. A band with no lot (under four lots) gives its weight to the others in proportion. amount for the supplier's units (12.5), unrounded;
   null with no lot. */
pub fn lotBlend(C: V, p: V, t: V) -> V { js::tidy(|| -> V {
    let D: V = js::or(dynamicRule(C, p), || js::objects::new(0));
    let R: V = js::at(C.get(k::R).get(k::TIER_RULE), p);
    let units: f64 = js::or_n(js::n_and(js::and(js::and(js::and(R, || R.get(k::band)), || R.get(k::band).get(k::ceiling)), || R.get(k::band).get(k::ceiling).get(k::supplier)), || R.get(k::band).get(k::ceiling).get(k::supplier).get(k::units).n()), || 12.5);
    let a: V = addDays(t, -js::or_n(D.get(k::days).n(), || 28.0));
    let W: V = js::arrays::map(js::or(D.get(k::weights), || js::arrays::of(&[js::arrays::of(&[V::num(0.5), V::num(0.1)]), js::arrays::of(&[V::num(0.75), V::num(0.6)]), js::arrays::of(&[V::num(1.0), V::num(0.3)])])), &|w: V, _: f64| -> V { js::arrays::of(&[V::num(js::nth(w, 0.0).n()), V::num(js::nth(w, 1.0).n())]) });
    let ls: V = js::arrays::sort(js::arrays::filter(js::arrays::map(js::arrays::filter(pPurch(C.get(k::B), p), &|x: V, _: f64| -> bool {
        (((position::poLive(x) && (position::poRecvUnits(x).n() > 0.0001)) && (x.get(k::qty).n() > 0.0)) && (x.get(k::total).n() > 0.0)) && (x.get(k::receivedOn).t() || x.get(k::date).t())
    }), &|x: V, _: f64| -> V {
        js::objects::lit(&[k::rid, k::day, k::rate], &[x.get(k::rid), js::or(x.get(k::receivedOn), || x.get(k::date)).text(), V::num(x.get(k::total).n() / x.get(k::qty).n())])
    }), &|x: V, _: f64| -> bool { js::ge(x.get(k::day), a) && js::lt(x.get(k::day), t.text()) }), &|x: V, y: V| -> f64 { x.get(k::rate).n() - y.get(k::rate).n() });
    let n: f64 = js::arrays::length(ls);
    if !js::t(n) { return js::objects::lit(&[k::n, k::blend, k::lots, k::per], &[V::num(0.0), NULL, js::arrays::new(0), V::num(units)]); }
    let sums: V = js::arrays::map(W, &|_: V, _: f64| -> V { js::objects::lit(&[k::t, k::c], &[V::num(0.0), V::num(0.0)]) });
    js::arrays::for_each_placed(ls, &|x: V, i: f64| {
        let pc: f64 = (i + 1.0) / n;
        let mut j: f64 = js::arrays::find_index(W, &|w: V, _: f64| -> bool { pc <= js::add(js::nth(w, 0.0), V::num(1e-9)).n() });
        if j < 0.0 { j = js::arrays::length(W) - 1.0; }
        { let t_6 = js::nth(sums, j); js::objects::set(t_6, k::t, js::add(t_6.get(k::t), x.get(k::rate))); }
        { let t_8 = js::nth(sums, j); js::objects::set(t_8, k::c, V::num(t_8.get(k::c).n() + 1.0)); }
    });
    let num: &Cell<f64> = &Cell::new(0.0);
    let den: &Cell<V> = &Cell::new(V::num(0.0));
    js::arrays::for_each_placed(sums, &|b: V, j: f64| {
        if b.get(k::c).t() {
            num.set(num.get() + ((js::nth(js::nth(W, j), 1.0).n() * b.get(k::t).n()) / b.get(k::c).n()));
            den.set(js::add(den.get(), js::nth(js::nth(W, j), 1.0)));
        }
    });
    return js::objects::lit(&[k::n, k::blend, k::lots, k::per], &[V::num(n), if den.get().n() > 0.0 { V::num((num.get() / den.get().n()) * units) } else { NULL }, js::arrays::map(ls, &|x: V, _: f64| -> V { x.get(k::rid) }), V::num(units)]);
}) }

/* the cover on day t once a context: the 56 days before each day are read by the next day too */
pub fn coverOn(C: V, p: V, t: V) -> V { js::tidy_page!({ return viaMemo(C, js::cat(&[s!("cover|"), p, s!("|"), t]), &|| -> V { js::tidy_page!({ marketCover(C, p, t) }) }); }) }

/* the usual cover before t: the median over the `days` before it of each day's cover, a day with no demand measured left out (Infinity counts);
   null on fewer than `least` measured days */
pub fn coverUsual(C: V, p: V, t: V, S: V) -> V { js::tidy(|| -> V {
    let ds: V = js::arrays::new(0);
    {
        let mut i: f64 = 1.0;
        while i <= js::or_n(S.get(k::days).n(), || 56.0) {
            js::host::turn();
            {
                let c: V = coverOn(C, p, addDays(t, -i));
                if !(c.get(k::none).t()) && !c.get(k::days).nil() { js::arrays::push_to(ds, c.get(k::days)); }
            }
            i = i + 1.0;
        }
    }
    if js::arrays::length(ds) < js::or_n(S.get(k::least).n(), || 14.0) { return NULL; }
    js::arrays::sort(ds, &|x: V, y: V| -> f64 {
        let x: f64 = x.n();
        let y: f64 = y.n();
        x - y
    });
    let m: f64 = js::floor(js::arrays::length(ds) / 2.0);
    return if js::t(js::rem(js::arrays::length(ds), 2.0)) { js::nth(ds, m) } else { V::num(js::add(js::nth(ds, m - 1.0), js::nth(ds, m)).n() / 2.0) };
}) }

/* a straight line from nought at `from` to `rm` at `full`, held between; either way round */
pub fn rampRM(v: V, A: V) -> f64 {
    let a: f64 = A.get(k::from).n();
    let b: f64 = A.get(k::full).n();
    let r: f64 = js::or0(A.get(k::rm).n());
    if (v.nil() || !(v.n().is_finite())) || !(js::abs(b - a) > 1e-12) { return 0.0; }
    return r * clampN((v.n() - a) / (b - a), 0.0, 1.0);
}

pub fn dynamicOf(C: V, p: V, t: V) -> V { js::tidy_page!({
    let D: V = dynamicRule(C, p);
    if !D.t() || !t.t() { return NULL; }
    return viaMemo(C, js::cat(&[s!("dyn|"), p, s!("|"), t]), &|| -> V { js::tidy_page!({
        let R: V = js::at(C.get(k::R).get(k::TIER_RULE), p);
        let sup: V = js::and(R.get(k::band).get(k::ceiling), || R.get(k::band).get(k::ceiling).get(k::supplier));
        let anchor: f64 = if sup.t() && (sup.get(k::total).n() > 0.0) { sup.get(k::total).n() } else { 700.0 };
        /* from its day `one` is the limit's centre, his point at 1 unit, and the base is struck on it */
        let L: V = dynamicLimit(C, p, t);
        let one: f64 = if L.t() { dynamicCentre(C, p, t) } else { js::or_n(D.get(k::one).n(), || 125.0) };
        let lb: V = lotBlend(C, p, t);
        let base: V = pricing::dayBase(V::num(one), lb.get(k::blend), anchor);
        let on: bool = !(marketRule(C, p).t()) || switchOn(C, p, t);
        let Dm: V = js::or(D.get(k::demand), || js::objects::new(0));
        let Sk: V = js::or(D.get(k::stock), || js::objects::new(0));
        /* switched off, neither adder is read: no pace, no cover and no usual (57 restock plans), so a day off costs the blend alone */
        let pc: V = if on { marketPace(C, p, t, js::objects::lit(&[k::pace], &[js::objects::lit(&[k::short, k::long], &[V::num(js::or_n(Dm.get(k::short).n(), || 14.0)), V::num(js::or_n(Dm.get(k::long).n(), || 56.0))])])) } else { js::objects::lit(&[k::ratio], &[NULL]) };
        let demand: f64 = if on { rampRM(pc.get(k::ratio), Dm) } else { 0.0 };
        let cv: V = if on { coverOn(C, p, t) } else { js::objects::lit(&[k::none, k::days], &[TRUE, NULL]) };
        let usual: V = if on { coverUsual(C, p, t, Sk) } else { NULL };
        let rel: V = if ((((!(cv.get(k::none).t()) && !cv.get(k::days).nil()) && cv.get(k::days).n().is_finite()) && !usual.nil()) && (usual.n() > 0.0)) && usual.n().is_finite() { V::num(cv.get(k::days).n() / usual.n()) } else { NULL };
        let stock: f64 = if on && !rel.nil() { rampRM(rel, Sk) } else { 0.0 };
        let v: f64 = js::fix(js::figure(js::add(js::add(base, V::num(demand)), V::num(stock)), k::toFixed), 2);
        /* the sum to the nearest 5, held within the limit's amount of the centre, is the day's 1 unit, and f is that price over the centre;
               `raw` keeps the sum, and `held` says which end held it */
        let lim: V = if L.t() { pricing::dayLimit(L, V::num(one), v) } else { NULL };
        return js::objects::assign_all(js::objects::lit(&[k::day, k::on, k::one, k::f, k::blend, k::n, k::per, k::days, k::base, k::pace, k::demand, k::cover, k::long, k::usual, k::stock, k::lots], &[t.text(), V::bool(on), V::num(v), V::num(js::fix(v / one, 6)), if !lb.get(k::blend).nil() { V::num(js::fix(js::figure(lb.get(k::blend), k::toFixed), 2)) } else { NULL }, lb.get(k::n), lb.get(k::per), V::num(js::or_n(D.get(k::days).n(), || 28.0)), V::num(js::fix(js::figure(base, k::toFixed), 2)), pc.get(k::ratio), V::num(js::fix(demand, 2)), if cv.get(k::none).t() || cv.get(k::days).nil() { NULL } else { if js::is_n(cv.get(k::days), f64::INFINITY) { NULL } else { cv.get(k::days) } }, V::bool(js::is_n(cv.get(k::days), f64::INFINITY)), if !usual.nil() && usual.n().is_finite() { V::num(js::fix(js::figure(usual, k::toFixed), 4)) } else { NULL }, V::num(js::fix(stock, 2)), lb.get(k::lots)]), &[if lim.t() { js::objects::lit(&[k::one, k::f, k::raw, k::centre, k::lo, k::hi, k::held, k::step], &[lim.get(k::one), V::num(js::fix(lim.get(k::one).n() / one, 6)), V::num(v), V::num(one), lim.get(k::lo), lim.get(k::hi), lim.get(k::held), lim.get(k::step)]) } else { js::objects::new(0) }]);
    }) });
}) }

/* THE HEAT, the colour a staff screen takes (Dusk
   tight, Flare before; Lagoon otherwise), read off the day's SUPPLY STEP and never off the move itself, which walks 5 points a day towards its target and so lags
   a lot that lands. Tight while supply's step is up (7 days of cover or under), soft while it is down (past 14 days), neutral between. A day
   switched off, a day before the rule's since and a book with no market carry no supply step, and no demand measured is a step of nought:
   each reads neutral. A reading only: nothing prices from it. */
/* the day's supply step as one word. It strikes no cost: the Desk asks salt's while another book is in view, and a cost struck there is on that book's walk, and the
   render's cache kept it for whoever asked salt's own after it. So a dynamic day reads its switch and its cover alone */
pub fn marketHeat(C: V, p: V) -> V { js::tidy_page!({
    let M: V = marketRule(C, p);
    let d: V = if M.t() && C.get(k::today).t() { todayISO(C) } else { NULL };
    let s: f64 = if !d.t() { 0.0 } else { if !dynamicOn(C, p, d) { js::or0(js::or(marketOf(C, p), || js::objects::new(0)).get(k::supply).n()) } else { if switchOn(C, p, d) { supplyPts(coverOn(C, p, d), M) } else { 0.0 } } };
    return if s > 1e-9 { s!("tight") } else { if s < (-(1e-9)) { s!("soft") } else { s!("neutral") } };
}) }

/* THE REASON, in his words, the one place they are made (the Desk's Pricing and Salt Admin both show it): "Median +5: 4.2 days of cover" */
pub fn marketWhy(e: V) -> V {
    if !e.t() { return EMPTY; }
    if e.get(k::dynamic).t() { return dynamicWhy(e); }
    let pts = move |v: f64| -> V { js::cat(&[if v > 0.0 { s!("+") } else { if v < 0.0 { s!("-") } else { EMPTY } }, V::num(js::round(js::abs(v) * 100.0))]) };
    if e.get(k::before).t() { return js::cat(&[s!("The market move starts on "), e.get(k::since), s!(".")]); }
    if e.get(k::on) == FALSE { return s!("Switched off: every price is on the plain Median."); }
    let cov: V = if e.get(k::none).t() { s!("no demand measured") } else { if e.get(k::long).t() { s!("over 14 days of cover") } else { js::cat(&[js::fixed(e.get(k::cover).n(), 1), s!(" days of cover")]) } };
    let mut w: V = js::cat(&[s!("Median "), if js::abs(e.get(k::k).n()) < 1e-9 { s!("0") } else { pts(e.get(k::k).n()) }, s!(": "), cov]);
    if e.get(k::stood).t() { w = js::cat(&[w, s!(", held at nought or under: margin a day fell two weeks running while the move was up")]); } else if js::abs(e.get(k::target).n() - e.get(k::k).n()) > 1e-9 { w = js::cat(&[w, js::cat(&[s!(", moving 5 a day towards "), pts(e.get(k::target).n())])]); }
    if (!e.get(k::pace).nil() && e.get(k::pacePts).t()) && !(e.get(k::paceActs).t()) {
        w = js::cat(&[w, js::cat(&[s!("; pace "), V::num(js::round(js::abs(e.get(k::pace).n() - 1.0) * 100.0)), s!("% "), if e.get(k::pace).n() > 1.0 { s!("above") } else { s!("below") }, s!(" normal, said and not priced")])]);
    }
    return js::cat(&[w, s!(".")]);
}

/* THE DYNAMIC MEDIAN IN HIS WORDS, the one place they are made (marketWhy hands a dynamic day here): "Median 140 at 1 unit: base
   123.88 (lots 693.75 for 12.5 units), demand +7.57 (sales 40% above usual), stock +8.18 (0.2 days of cover, usual 0.55 days)." An adder
   at nought is left out. */
pub fn dynamicWhy(e: V) -> V { js::tidy(|| -> V {
    let d: V = e.get(k::dynamic);
    let two = move |v: f64| -> V { js::fixed(v, 2) };
    let grp = move |v: f64| -> V { js::tidy_page!({
        let x: V = js::text::of_number(js::round(v));
        let mut o: V = EMPTY;
        {
            let mut i: f64 = 0.0;
            while i < js::text::length(x) {
                js::host::turn();
                if js::t(i) && (js::rem(js::text::length(x) - i, 3.0) == 0.0) { o = js::cat(&[o, s!(",")]); }
                o = js::cat(&[o, js::nth(x, i)]);
                i = i + 1.0;
            }
        }
        return o;
    }) };
    let q: V = if !e.get(k::quote).nil() { grp(e.get(k::quote).n()) } else { two(d.get(k::one).n()) };
    let per: f64 = if d.get(k::per).n() > 0.0 { d.get(k::per).n() } else { 12.5 };
    let base: V = js::cat(&[s!("base "), two(d.get(k::base).n()), if d.get(k::n).t() { js::cat(&[s!(" (lots "), two(d.get(k::blend).n()), s!(" for "), V::num(per), s!(" units)")]) } else { js::cat(&[s!(" (no lot in "), d.get(k::days), s!(" days)")]) }]);
    /* on a day of the limit the reason ends on how the sum became the 1 unit: "147.43 in all, held
         at the limit of 140." where an end held it, "132.43 in all, 130 to the nearest 5." where it was only rounded; nothing where the sum
         is the price. With no adder the base is the sum, so it is not said twice. */
    let lim = move |n: bool| -> V { js::tidy_page!({
        if d.get(k::lo).nil() { EMPTY } else { if d.get(k::held).t() { js::cat(&[s!(" "), if n { js::cat(&[two(d.get(k::raw).n()), s!(" in all, held")]) } else { s!("Held") }, s!(" at the limit of "), grp(d.get(k::one).n()), s!(".")]) } else { if js::abs(d.get(k::raw).n() - d.get(k::one).n()) > 0.004 { js::cat(&[s!(" "), if n { js::cat(&[two(d.get(k::raw).n()), s!(" in all, ")]) } else { EMPTY }, grp(d.get(k::one).n()), s!(" to the nearest "), V::num(js::or_n(d.get(k::step).n(), || 5.0)), s!(".")]) } else { EMPTY } } }
    }) };
    if !(d.get(k::on).t()) { return js::cat(&[s!("Switched off: demand and stock add nothing. Median "), q, s!(" at 1 unit, "), base, s!("."), lim(false)]); }
    let parts: V = js::arrays::of(&[base]);
    if d.get(k::demand).n() > 0.004 {
        js::arrays::push_to(parts, js::cat(&[s!("demand +"), two(d.get(k::demand).n()), s!(" (sales "), V::num(js::round((d.get(k::pace).n() - 1.0) * 100.0)), s!("% above usual)")]));
    }
    if d.get(k::stock).n() > 0.004 {
        js::arrays::push_to(parts, js::cat(&[s!("stock +"), two(d.get(k::stock).n()), s!(" ("), js::fixed(d.get(k::cover).n(), 1), s!(" days of cover, usual "), js::fixed(d.get(k::usual).n(), 2), s!(" days)")]));
    }
    return js::cat(&[s!("Median "), q, s!(" at 1 unit: "), js::arrays::join(parts, s!(", ")), if js::arrays::length(parts) == 1.0 { s!(". Demand and stock add nothing.") } else { s!(".") }, lim(js::arrays::length(parts) > 1.0)]);
}) }

/* THE REPLAY OF THE PAST ("proved on the past before it runs"): the walk from the book's first priced day to today, each day's move and what it
   would have quoted at q on TODAY's posts (today's cost and Median: the move is what is replayed), beside the median goods paid that day at q */
pub fn marketReplay(C: V, p: V, q: V) -> V { js::tidy(|| -> V {
    let M: V = marketRule(C, p);
    if !M.t() || !(C.get(k::today).t()) { return NULL; }
    let rows: V = js::arrays::filter(pSales(C.get(k::B), p), &|s: V, _: f64| -> bool { (((pbPriced(s) && !(s.get(k::goodwill).t())) && !(s.get(k::rewardOf).t())) && s.get(k::date).t()) && (s.get(k::qty).n() > 0.0) });
    let first: V = js::nth(js::arrays::sort_text(js::arrays::map(rows, &|s: V, _: f64| -> V { s.get(k::date).text() })), 0.0);
    if !first.t() { return NULL; }
    let K_: V = cost(C, p);
    let P0: V = policy(C, p, TRUE);
    let med = move |a: V| -> V { js::tidy_page!({
        let s: V = js::arrays::sort(js::arrays::slice(a, 0.0, f64::INFINITY), &|x: V, y: V| -> f64 {
            let x: f64 = x.n();
            let y: f64 = y.n();
            x - y
        });
        let m: f64 = js::floor(js::arrays::length(s) / 2.0);
        return if js::t(js::arrays::length(s)) { if js::t(js::rem(js::arrays::length(s), 2.0)) { js::nth(s, m) } else { V::num(js::add(js::nth(s, m - 1.0), js::nth(s, m)).n() / 2.0) } } else { NULL };
    }) };
    /* once the dynamic Median runs (today on or after its since) the replay is its reading of each day from the first priced day (the rule
         replayed on the past, before its since too), quoted at q on today's cost; before it, and on a book without it, the walk's replay stands */
    if dynamicOn(C, p, todayISO(C)) {
        let out: V = js::arrays::new(0);
        let memo: V = js::objects::new(0);
        let to: V = todayISO(C);
        {
            let mut t: V = first;
            while js::le(t, to) {
                js::host::turn();
                {
                    let d: V = dynamicOf(C, p, t);
                    let key: V = js::fixed(js::figure(d.get(k::f), k::toFixed), 6);
                    if !js::is_in(key, memo) {
                        let x: V = pricing::driftAt(q, K_, js::objects::merge(&[P0, js::objects::lit(&[k::dynamic], &[js::objects::lit(&[k::f], &[d.get(k::f)])])]), V::num(0.0));
                        js::put(memo, key, if x.t() { x.get(k::p) } else { NULL });
                    }
                    let paid: V = js::arrays::map(js::arrays::filter(rows, &|s: V, _: f64| -> bool { (js::same(s.get(k::date).text(), t) && (js::abs(s.get(k::qty).n() - q.n()) < 0.009)) && !(s.get(k::oneOff).t()) }), &|s: V, _: f64| -> V { V::num(position::txGoods(s)) });
                    js::arrays::push_to(out, js::objects::lit(&[k::day, k::k, k::on, k::one, k::f, k::quote, k::paid, k::n], &[t, V::num(0.0), d.get(k::on), d.get(k::one), d.get(k::f), js::at(memo, key), med(paid), V::num(js::arrays::length(paid))]));
                }
                t = addDays(t, 1.0);
            }
        }
        return out;
    }
    let w: V = marketWalk(C, p, todayISO(C), first);
    if !w.t() { return NULL; }
    let at = move |k: V| -> V { js::tidy_page!({
        let x: V = pricing::driftAt(q, K_, js::objects::merge(&[P0, if k.t() { js::objects::lit(&[k::market], &[k]) } else { js::objects::new(0) }]), V::num(0.0));
        return if x.t() { x.get(k::p) } else { NULL };
    }) };
    let memo: V = js::objects::new(0);
    return js::arrays::map(w.get(k::log), &|e: V, _: f64| -> V {
        let key: V = js::fixed(js::figure(e.get(k::k), k::toFixed), 4);
        if !js::is_in(key, memo) { js::put(memo, key, at(e.get(k::k))); }
        let paid: V = js::arrays::map(js::arrays::filter(rows, &|s: V, _: f64| -> bool { (js::same(s.get(k::date).text(), e.get(k::day)) && (js::abs(s.get(k::qty).n() - q.n()) < 0.009)) && !(s.get(k::oneOff).t()) }), &|s: V, _: f64| -> V { V::num(position::txGoods(s)) });
        return js::objects::lit(&[k::day, k::k, k::on, k::quote, k::paid, k::n], &[e.get(k::day), e.get(k::k), e.get(k::on), js::at(memo, key), med(paid), V::num(js::arrays::length(paid))]);
    });
}) }

/* THE 90-DAY READING (Step 4): at each size with sales in the window, the usual goods paid, the profit-best price and the plain Median, with the
   count behind each. The profit-best is the price among those paid that earns the most per buyer seen, (price less exact cost) times the share
   who would take it: those who paid it or more, and those who cancelled at a higher price (a cancelled order is a buyer who declined at its
   price, the plan's losses, and would have taken a lower one); a one-off, a gift or a reward is left out. Only prices that sold are in the book, so it is a floor on the true answer. A re-anchor is SUGGESTED, never made, where the
   profit-best and the Median differ by 5 or more at a size with 10 or more sales; his tap makes it. `smaller` counts, as said and not
   priced, the sales over 8% above the usual whose buyer's next order was smaller. */
pub fn priceReading(C: V, p: V, days: V) -> V { js::tidy(|| -> V {
    let R: V = js::at(C.get(k::R).get(k::TIER_RULE), p);
    if (!R.t() || !(R.get(k::band).t())) || !(C.get(k::today).t()) { return NULL; }
    let to: V = todayISO(C);
    let from: V = addDays(to, -js::n_or(days, || 90.0));
    let K_: V = cost(C, p);
    let P0: V = policy(C, p, TRUE);
    /* a sale from the rule's since paid its day's scale, so it is read at scale 1, what it paid
         over that day's f, to 2 places: the frame the Median here and his points are in. The margin a price would earn is at today's scale, and a
         point the Use link offers is the profit-best on his 5 steps, one the maker takes */
    let fOn = move |t: V| -> V { js::tidy_page!({ if dynamicOn(C, p, t) { dynamicOf(C, p, t).get(k::f) } else { V::num(1.0) } }) };
    let fT: f64 = fOn(to).n();
    let g = move |s: V| -> f64 {
        js::region_page!();
        let v: f64 = position::txGoods(s);
        let f: V = fOn(s.get(k::date).text());
        return if js::is_n(f, 1.0) { v } else { js::fix(v / f.n(), 2) };
    };
    let all: V = js::arrays::filter(pSales(C.get(k::B), p), &|s: V, _: f64| -> bool {
        ((((((s.get(k::date).t() && js::ge(s.get(k::date).text(), from)) && js::lt(s.get(k::date).text(), to)) && !(s.get(k::goodwill).t())) && !(s.get(k::rewardOf).t())) && !(s.get(k::oneOff).t())) && (s.get(k::qty).n() > 0.0)) && (position::txGoods(s) > 0.0)
    });
    let cancelled = move |s: V| -> bool { position::txStat(s).get(k::order).is(s!("Cancelled")) };
    let sizes: V = js::arrays::sort(js::arrays::listed(js::sets::set_of(js::arrays::map(all, &|s: V, _: f64| -> V { V::num(js::fix(s.get(k::qty).n(), 4)) }))), &|a: V, b: V| -> f64 {
        let a: f64 = a.n();
        let b: f64 = b.n();
        a - b
    });
    let med = move |a: V| -> V { js::tidy_page!({
        let s: V = js::arrays::sort(js::arrays::slice(a, 0.0, f64::INFINITY), &|x: V, y: V| -> f64 {
            let x: f64 = x.n();
            let y: f64 = y.n();
            x - y
        });
        let m: f64 = js::floor(js::arrays::length(s) / 2.0);
        return if js::t(js::arrays::length(s)) { if js::t(js::rem(js::arrays::length(s), 2.0)) { js::nth(s, m) } else { V::num(js::add(js::nth(s, m - 1.0), js::nth(s, m)).n() / 2.0) } } else { NULL };
    }) };
    let allP: V = js::arrays::sort(js::arrays::filter(pSales(C.get(k::B), p), &|s: V, _: f64| -> bool { ((s.get(k::date).t() && (s.get(k::qty).n() > 0.0)) && !(s.get(k::goodwill).t())) && !(s.get(k::rewardOf).t()) }), &|a: V, b: V| -> f64 { if js::lt(a.get(k::date).text(), b.get(k::date).text()) { -(1.0) } else { 1.0 } });
    return js::arrays::map(sizes, &|q: V, _: f64| -> V {
        let rows: V = js::arrays::filter(all, &|s: V, _: f64| -> bool { js::abs(s.get(k::qty).n() - q.n()) < 0.009 });
        let sold: V = js::arrays::filter(rows, &|s: V, _: f64| -> bool { !cancelled(s) && pbPriced(s) });
        let dec: V = js::arrays::filter(rows, &|a0: V, _: f64| -> bool { cancelled(a0) });
        let prices: V = js::arrays::map(sold, &|a0: V, _: f64| -> V { V::num(g(a0)) });
        let usual: V = med(prices);
        let c: f64 = pricing::costTotal(q, K_, P0, UNDEF, UNDEF);
        let seen: f64 = js::arrays::length(sold) + js::arrays::length(dec);
        let scaled: bool = js::arrays::some(rows, &|s: V, _: f64| -> bool { !js::is_n(fOn(s.get(k::date).text()), 1.0) });
        let best: &Cell<V> = &Cell::new(NULL);
        let bestM: &Cell<f64> = &Cell::new(-f64::INFINITY);
        js::arrays::for_each(js::arrays::sort(js::arrays::listed(js::sets::set_of(prices)), &|a: V, b: V| -> f64 {
            let a: f64 = a.n();
            let b: f64 = b.n();
            a - b
        }), &|x: V, _: f64| {
            let m: f64 = (((x.n() * fT) - c) * (js::arrays::length(js::arrays::filter(prices, &|v: V, _: f64| -> bool {
                let v: f64 = v.n();
                v >= (x.n() - 0.009)
            })) + js::arrays::length(js::arrays::filter(dec, &|s: V, _: f64| -> bool { g(s) > js::add(x, V::num(0.009)).n() })))) / seen;
            if m > (bestM.get() + 1e-9) {
                bestM.set(m);
                best.set(x);
            }
        });
        /* the profit-best is said as read, and the point the link offers is it on his 5 steps; the suggestion is decided on the best as read
               (Fable's re-check: a Median sale at half a unit reads up to 2.5 over f off the grid, and its step down offered a point under the Median
               every sale paid) */
        let point: V = if scaled && !best.get().nil() { V::num(js::max(5.0, js::round(best.get().n() / 5.0) * 5.0)) } else { best.get() };
        let mq: V = pricing::quoteAt(q, K_, P0, V::num(0.0));
        let smaller: f64 = if usual.nil() { 0.0 } else { js::arrays::length(js::arrays::filter(sold, &|s: V, _: f64| -> bool {
            if !(g(s) > (usual.n() * 1.08)) { return false; }
            let nx: V = js::arrays::find(allP, &|x: V, _: f64| -> bool { position::ownsCode(js::or(ownerOf(s.get(k::customer)), || s.get(k::customer)), x.get(k::customer)) && js::gt(x.get(k::date).text(), s.get(k::date).text()) });
            return !!nx.t() && (nx.get(k::qty).n() < (s.get(k::qty).n() - 0.009));
        })) };
        let suggest: bool = ((!best.get().nil() && !mq.nil()) && (js::arrays::length(sold) >= 10.0)) && (js::abs(best.get().n() - mq.n()) >= (5.0 - 1e-9));
        return js::objects::assign_all(js::objects::lit(&[k::q, k::sales, k::declined, k::usual, k::best, k::median, k::cost, k::smaller, k::suggest], &[q, V::num(js::arrays::length(sold)), V::num(js::arrays::length(dec)), usual, best.get(), mq, V::num(js::fix(c, 2)), V::num(smaller), V::bool(suggest)]), &[if scaled { js::objects::lit(&[k::scaled, k::point], &[TRUE, point]) } else { js::objects::new(0) }]);
    });
}) }

/* THE WEEKLY SCORECARD (Dependable): the seven days before today against the eight weeks before them. Margin a day, orders, new buyers (a first
   salt order), regulars won back (four orders or more before, this one after more than one and a half times their own usual gap), and what
   the move added or cost: each sale of the week priced again at its customer's held place with the day's move and with none (an estimate,
   since an order is priced when agreed and their place can have changed since). */
pub fn marketScore(C: V, p: V) -> V { js::tidy(|| -> V {
    let M: V = marketRule(C, p);
    if !M.t() || !(C.get(k::today).t()) { return NULL; }
    let to: V = todayISO(C);
    let a: V = addDays(to, -(7.0));
    let rows: V = js::arrays::filter(pSales(C.get(k::B), p), &|s: V, _: f64| -> bool { (((pbPriced(s) && !(s.get(k::goodwill).t())) && !(s.get(k::rewardOf).t())) && s.get(k::date).t()) && (s.get(k::qty).n() > 0.0) });
    let inW = move |s: V, x: V, y: V| -> bool { js::ge(s.get(k::date).text(), x) && js::lt(s.get(k::date).text(), y) };
    let prior: V = js::arrays::new(0);
    {
        let mut i: f64 = 1.0;
        while i <= 8.0 {
            js::host::turn();
            js::arrays::push_to(prior, V::num(marginDay(C, p, addDays(a, (-(7.0)) * i), addDays(a, (-(7.0)) * (i - 1.0)))));
            i = i + 1.0;
        }
    }
    let week: V = js::arrays::filter(rows, &|s: V, _: f64| -> bool { inW(s, a, to) });
    let firstOf: V = js::objects::new(0);
    js::arrays::for_each(js::arrays::sort(js::arrays::slice(rows, 0.0, f64::INFINITY), &|x: V, y: V| -> f64 { if js::lt(x.get(k::date).text(), y.get(k::date).text()) { -(1.0) } else { 1.0 } }), &|s: V, _: f64| {
        let o: V = js::or(ownerOf(s.get(k::customer)), || s.get(k::customer));
        if !js::is_in(o, firstOf) { js::put(firstOf, o, s.get(k::date).text()); }
    });
    let newB: f64 = js::arrays::length(js::arrays::filter(js::arrays::listed(js::sets::set_of(js::arrays::map(week, &|s: V, _: f64| -> V { js::or(ownerOf(s.get(k::customer)), || s.get(k::customer)) }))), &|o: V, _: f64| -> bool { js::ge(js::at(firstOf, o), a) }));
    let back: &Cell<f64> = &Cell::new(0.0);
    js::arrays::for_each(js::arrays::listed(js::sets::set_of(js::arrays::map(week, &|s: V, _: f64| -> V { js::or(ownerOf(s.get(k::customer)), || s.get(k::customer)) }))), &|o: V, _: f64| {
        let ds: V = js::arrays::sort_text(js::arrays::listed(js::sets::set_of(js::arrays::map(js::arrays::filter(rows, &|s: V, _: f64| -> bool { position::ownsCode(o, s.get(k::customer)) }), &|s: V, _: f64| -> V { s.get(k::date).text() }))));
        let i: f64 = js::arrays::find_index(ds, &|d: V, _: f64| -> bool { js::ge(d, a) });
        if i < 4.0 { return; }
        let gaps: V = js::arrays::new(0);
        {
            let mut j: f64 = 1.0;
            while j < i {
                js::host::turn();
                js::arrays::push_to(gaps, V::num((dayAt(js::nth(ds, j)).n() - dayAt(js::nth(ds, j - 1.0)).n()) / 86400000.0));
                j = j + 1.0;
            }
        }
        let g: f64 = js::nth(js::arrays::sort(js::arrays::slice(gaps, 0.0, f64::INFINITY), &|x: V, y: V| -> f64 {
            let x: f64 = x.n();
            let y: f64 = y.n();
            x - y
        }), js::floor(js::arrays::length(gaps) / 2.0)).n();
        if (g > 0.0) && (((dayAt(js::nth(ds, i)).n() - dayAt(js::nth(ds, i - 1.0)).n()) / 86400000.0) > (1.5 * g)) { back.set(back.get() + 1.0); }
    });
    let w: V = marketWalk(C, p, addDays(to, -(1.0)), UNDEF);
    let byDay: V = js::objects::new(0);
    js::arrays::for_each(js::or(js::and(w, || w.get(k::log)), || js::arrays::new(0)), &|e: V, _: f64| { js::put(byDay, e.get(k::day), e.get(k::k)); });
    let K_: V = cost(C, p);
    let P0: V = policy(C, p, TRUE);
    let added: &Cell<f64> = &Cell::new(0.0);
    /* from the dynamic Median's since a day's lift is its scale, not the walk's move: what the scale added against the Median at 125 */
    let lift = move |day: V| -> V { js::tidy_page!({
        if dynamicOn(C, p, day) { js::funcs::call(js::funcs::new(Box::new(move |a: &[V]| -> V {
            let f = js::arg(a, 0);
            if js::abs(f.n() - 1.0) > 1e-9 { js::objects::lit(&[k::dynamic], &[js::objects::lit(&[k::f], &[f])]) } else { NULL }
        })), &[dynamicOf(C, p, day).get(k::f)]) } else { js::funcs::call(js::funcs::new(Box::new(move |a: &[V]| -> V {
            let k = js::arg(a, 0);
            if k.t() { js::objects::lit(&[k::market], &[k]) } else { NULL }
        })), &[js::or(js::at(byDay, day), || V::num(0.0))]) }
    }) };
    js::arrays::for_each(week, &|s: V, _: f64| {
        let L: V = lift(s.get(k::date).text());
        if !L.t() || isPartner(C, s.get(k::customer)) { return; }
        let pc: V = markOf(driftOf(C, p, s.get(k::customer)));
        let x: V = pricing::quoteAt(V::num(s.get(k::qty).n()), K_, js::objects::merge(&[P0, L]), pc);
        let y: V = pricing::quoteAt(V::num(s.get(k::qty).n()), K_, P0, pc);
        if !x.nil() && !y.nil() { added.set(added.get() + (x.n() - y.n())); }
    });
    let mean: f64 = js::arrays::reduce(prior, &|t: V, v: V, _: f64| -> V { js::add(t, v) }, V::num(0.0)).n() / js::arrays::length(prior);
    return js::objects::lit(&[k::from, k::to, k::margin, k::prior, k::orders, k::newBuyers, k::wonBack, k::added], &[a, to, V::num(js::fix(marginDay(C, p, a, to), 2)), V::num(js::fix(mean, 2)), V::num(js::arrays::length(week)), V::num(newB), V::num(back.get()), V::num(js::fix(added.get(), 2))]);
}) }

/* ============ THE CUSTOMERS ============
   Readings on the book, no model and no state. Nothing here prices but the price test, which the policy carries as `test` and the walk reads at its
   one size alone. A regular is a buyer with `habit.regular` order days or more in the window; their gap is the median gap between those days, their
   usual the median size; early, due (past one gap), late (past `late` gaps) or lapsed (past `lapse` gaps or `lapseDays`, whichever is longer).
   A partner, a bucket's own account and an order of goodwill or a reward are not habits. */
pub fn habitRule(C: V, p: V) -> V {
    let R: V = js::at(C.get(k::R).get(k::TIER_RULE), p);
    return if (R.t() && R.get(k::band).t()) && R.get(k::habit).t() { R.get(k::habit) } else { NULL };
}

pub fn medOf(a: V) -> V { js::tidy(|| -> V {
    let s: V = js::arrays::sort(js::arrays::slice(a, 0.0, f64::INFINITY), &|x: V, y: V| -> f64 {
        let x: f64 = x.n();
        let y: f64 = y.n();
        x - y
    });
    let m: f64 = js::floor(js::arrays::length(s) / 2.0);
    return if js::t(js::arrays::length(s)) { if js::t(js::rem(js::arrays::length(s), 2.0)) { js::nth(s, m) } else { V::num(js::add(js::nth(s, m - 1.0), js::nth(s, m)).n() / 2.0) } } else { NULL };
}) }

pub fn habitOf(C: V, p: V, code: V) -> V { js::tidy(|| -> V {
    let H: V = habitRule(C, p);
    if (!H.t() || !(C.get(k::today).t())) || !code.t() { return NULL; }
    let who: V = js::or(ownerOf(code), || code);
    if isPartner(C, who) { return NULL; }
    return viaMemo(C, js::cat(&[s!("habit|"), p, s!("|"), who, s!("|"), todayISO(C)]), &|| -> V { js::tidy_page!({
        let to: V = todayISO(C);
        let from: V = addDays(to, -H.get(k::window).n());
        let rows: V = js::arrays::filter(pSales(C.get(k::B), p), &|s: V, _: f64| -> bool {
            ((((((position::ownsCode(who, s.get(k::customer)) && pbPriced(s)) && !(s.get(k::goodwill).t())) && !(s.get(k::rewardOf).t())) && s.get(k::date).t()) && (s.get(k::qty).n() > 0.0)) && js::ge(s.get(k::date).text(), from)) && js::le(s.get(k::date).text(), to)
        });
        let days: V = js::arrays::sort_text(js::arrays::listed(js::sets::set_of(js::arrays::map(rows, &|s: V, _: f64| -> V { s.get(k::date).text() }))));
        if js::arrays::length(days) < H.get(k::regular).n() { return js::objects::lit(&[k::code, k::regular, k::orders], &[who, FALSE, V::num(js::arrays::length(days))]); }
        let gaps: V = js::arrays::new(0);
        {
            let mut i: f64 = 1.0;
            while i < js::arrays::length(days) {
                js::host::turn();
                js::arrays::push_to(gaps, V::num((dayAt(js::nth(days, i)).n() - dayAt(js::nth(days, i - 1.0)).n()) / 86400000.0));
                i = i + 1.0;
            }
        }
        let gap: f64 = js::max(1.0, medOf(gaps).n());
        let last: V = js::nth(days, js::arrays::length(days) - 1.0);
        let since: f64 = js::round((dayAt(to).n() - dayAt(last).n()) / 86400000.0);
        let usual: V = medOf(js::arrays::map(rows, &|s: V, _: f64| -> V { V::num(s.get(k::qty).n()) }));
        /* a party with a write-off is not approached (the Desk's approachable), so no win-back and no reminder reads them as a habit to answer */
        let writtenOff: bool = js::arrays::reduce_n(js::arrays::filter(C.get(k::B).get(k::sales), &|s: V, _: f64| -> bool { position::ownsCode(who, s.get(k::customer)) }), &|t: f64, s: V, _: f64| -> f64 { t + position::txWrittenOff(s) }, 0.0) > 0.004;
        let state: V = if since > js::max(H.get(k::lapse).n() * gap, H.get(k::lapseDays).n()) { s!("lapsed") } else { if since > (H.get(k::late).n() * gap) { s!("late") } else { if since >= gap { s!("due") } else { s!("early") } } };
        let span: f64 = js::max(30.0, (dayAt(to).n() - dayAt(js::nth(days, 0.0)).n()) / 86400000.0);
        let m: f64 = js::arrays::reduce_n(js::arrays::filter(rows, &|s: V, _: f64| -> bool { s.get(k::cost).is_num() && s.get(k::cost).n().is_finite() }), &|t: f64, s: V, _: f64| -> f64 { (t + position::txGoods(s)) - s.get(k::cost).n() }, 0.0);
        let units: f64 = js::arrays::reduce_n(rows, &|t: f64, s: V, _: f64| -> f64 { t + s.get(k::qty).n() }, 0.0);
        return js::objects::lit(&[k::code, k::regular, k::orders, k::gap, k::usual, k::last, k::since, k::state, k::margin30, k::units30, k::owes, k::next, k::writeOff], &[who, TRUE, V::num(js::arrays::length(days)), V::num(js::fix(gap, 1)), V::num(js::fix(js::figure(usual, k::toFixed), 2)), last, V::num(since), state, V::num(js::fix((m * 30.0) / span, 2)), V::num(js::fix((units * 30.0) / span, 2)), V::num(js::fix(position::partyOwedRM(C.get(k::B).get(k::sales), who), 2)), addDays(last, js::round(gap)), V::bool(writtenOff)]);
    }) });
}) }

/* the snapshot's shape of the habits, by code, each with its size warning (shown on This customer, never priced) */
pub fn habitMap(hs: V, C: V, p: V) -> V { js::tidy(|| -> V {
    let o: V = js::objects::new(0);
    js::arrays::for_each(hs, &|h: V, _: f64| {
        let w: V = if C.t() && p.t() { sizeWarn(C, p, h.get(k::code)) } else { NULL };
        js::put(o, h.get(k::code), js::objects::assign_all(js::objects::lit(&[k::state, k::gap, k::usual, k::last, k::since, k::next, k::margin30, k::owes], &[h.get(k::state), h.get(k::gap), h.get(k::usual), h.get(k::last), h.get(k::since), h.get(k::next), h.get(k::margin30), h.get(k::owes)]), &[if h.get(k::writeOff).t() { js::objects::lit(&[k::writeOff], &[TRUE]) } else { js::objects::new(0) }, if w.t() { js::objects::lit(&[k::warn], &[js::objects::lit(&[k::perUnit, k::units30, k::bigger, k::tenOff], &[w.get(k::perUnit), w.get(k::units30), w.get(k::bigger), w.get(k::tenOff)])]) } else { js::objects::new(0) }]));
    });
    return o;
}) }

/* every regular on the book, those who need a word first (lapsed, late, due), then the largest margin a month */
pub fn habits(C: V, p: V) -> V { js::tidy(|| -> V {
    if !(habitRule(C, p).t()) || !(C.get(k::today).t()) { return js::arrays::new(0); }
    let RANK: V = js::objects::lit(&[k::lapsed, k::late, k::due, k::early], &[V::num(0.0), V::num(1.0), V::num(2.0), V::num(3.0)]);
    let who: V = js::arrays::listed(js::sets::set_of(js::arrays::filter(js::arrays::map(pSales(C.get(k::B), p), &|s: V, _: f64| -> V { js::or(ownerOf(s.get(k::customer)), || s.get(k::customer)) }), &|a0: V, _: f64| -> bool { a0.t() })));
    return js::arrays::sort(js::arrays::filter(js::arrays::map(who, &|c: V, _: f64| -> V { habitOf(C, p, c) }), &|h: V, _: f64| -> bool { h.t() && h.get(k::regular).t() }), &|a: V, b: V| -> f64 {
        js::or_n(js::or_n(js::at(RANK, a.get(k::state)).n() - js::at(RANK, b.get(k::state)).n(), || b.get(k::margin30).n() - a.get(k::margin30).n()), || if js::lt(a.get(k::code), b.get(k::code)) { -(1.0) } else { 1.0 })
    });
}) }

/* THE SIZE WARNING (shown on the customer's card, never priced): what a bigger lot or ten points off would do to what they earn him a month, at
   their own units a month. A bigger lot is the smallest ordered size at three times their usual or more, at their own place on the band. */
pub fn sizeWarn(C: V, p: V, code: V) -> V { js::tidy(|| -> V {
    let h: V = habitOf(C, p, code);
    if !h.t() || !(h.get(k::regular).t()) { return NULL; }
    let K_: V = cost(C, p);
    let P0: V = policy(C, p, TRUE);
    if !K_.t() || false { return NULL; }
    let d: V = driftOf(C, p, h.get(k::code));
    let pc: V = markOf(d);
    let at = move |q: V, k: V| -> V { js::tidy_page!({
        let x: V = pricing::quoteAt(q, K_, P0, k);
        return if x.nil() { NULL } else { V::num((x.n() - pricing::costTotal(q, K_, P0, UNDEF, UNDEF)) / q.n()) };
    }) };
    let now: V = at(h.get(k::usual), pc);
    if now.nil() { return NULL; }
    let big: V = js::nth(js::arrays::sort(js::arrays::filter(shownSizes(C, p), &|q: V, _: f64| -> bool {
        let q: f64 = q.n();
        q >= ((3.0 * h.get(k::usual).n()) - 1e-9)
    }), &|a: V, b: V| -> f64 {
        let a: f64 = a.n();
        let b: f64 = b.n();
        a - b
    }), 0.0);
    let bigU: V = if !big.nil() { at(big, pc) } else { NULL };
    let off: V = if pc.is_num() { at(h.get(k::usual), V::num(js::max(-(1.0), pc.n() - 0.1))) } else { NULL };
    return js::objects::lit(&[k::usual, k::perUnit, k::units30, k::bigger, k::tenOff], &[h.get(k::usual), V::num(js::fix(js::figure(now, k::toFixed), 2)), h.get(k::units30), if !bigU.nil() { js::objects::lit(&[k::q, k::perUnit, k::less30], &[big, V::num(js::fix(js::figure(bigU, k::toFixed), 2)), V::num(js::fix((now.n() - bigU.n()) * h.get(k::units30).n(), 2))]) } else { NULL }, if !off.nil() { js::objects::lit(&[k::less30], &[V::num(js::fix((now.n() - off.n()) * h.get(k::units30).n(), 2))]) } else { NULL }]);
}) }

/* THE WIN-BACK: at his Accept of a lapsed regular's order, a place ten points under their own, never
   under `winBackFloor`, so the order still earns; a suggestion he takes or leaves, their card never changed */
pub fn winBack(C: V, p: V, code: V) -> V { js::tidy_page!({
    let H: V = habitRule(C, p);
    let h: V = habitOf(C, p, code);
    if (((!H.t() || !h.t()) || !(h.get(k::regular).t())) || !h.get(k::state).is(s!("lapsed"))) || h.get(k::writeOff).t() { return NULL; }
    let d: V = driftOf(C, p, h.get(k::code));
    let pc: V = if d.t() && d.get(k::d).is_num() { d.get(k::d) } else { V::num(0.0) };
    let k: f64 = js::max(H.get(k::winBackFloor).n(), js::fix(pc.n() - H.get(k::winBack).n(), 4));
    return if k < (pc.n() - 1e-9) { js::objects::lit(&[k::from, k::to, k::since, k::gap], &[pc, V::num(k), h.get(k::since), h.get(k::gap)]) } else { NULL };
}) }

/* NEW BUYERS (the plan's "New buyers"): first orders by week over eight weeks, each by its road (an introduction of an associate's, or their own),
   how many came back, and thin when the newest two weeks each run under half the eight weeks' mean */
pub fn newBuyers(C: V, p: V) -> V { js::tidy(|| -> V {
    if !(habitRule(C, p).t()) || !(C.get(k::today).t()) { return NULL; }
    let to: V = todayISO(C);
    let rows: V = js::arrays::sort(js::arrays::filter(pSales(C.get(k::B), p), &|s: V, _: f64| -> bool { (((pbPriced(s) && !(s.get(k::goodwill).t())) && !(s.get(k::rewardOf).t())) && s.get(k::date).t()) && (s.get(k::qty).n() > 0.0) }), &|a: V, b: V| -> f64 { if js::lt(a.get(k::date).text(), b.get(k::date).text()) { -(1.0) } else { 1.0 } });
    /* came back counts distinct order days up to today (Fable: a two-line first sheet is one day) */
    let first: V = js::objects::new(0);
    let days: V = js::objects::new(0);
    js::arrays::for_each(js::arrays::filter(rows, &|s: V, _: f64| -> bool { js::le(s.get(k::date).text(), to) }), &|s: V, _: f64| {
        let o: V = js::or(ownerOf(s.get(k::customer)), || s.get(k::customer));
        js::sets::add(js::on({ let (t_15, t_16) = (days, o); let t_17 = js::or(js::at(days, o), || js::sets::new_set()); js::put(t_15, t_16, t_17); t_17 }, k::add), s.get(k::date).text());
        if !js::is_in(o, first) { js::put(first, o, s.get(k::date).text()); }
    });
    let n: V = js::objects::new(0);
    js::arrays::for_each(js::objects::keys_of(days), &|o: V, _: f64| { js::put(n, o, js::at(days, o).get(k::size)); });
    let intro: V = js::objects::new(0);
    js::arrays::for_each(js::or(C.get(k::B).get(k::introductions), || js::arrays::new(0)), &|x: V, _: f64| { if x.t() && x.get(k::customer).t() { js::put(intro, x.get(k::customer), x.get(k::by)); } });
    let weeks: V = js::arrays::new(0);
    {
        let mut i: f64 = 7.0;
        while i >= 0.0 {
            js::host::turn();
            {
                let a: V = addDays(to, (-(7.0)) * (i + 1.0));
                let b: V = addDays(to, (-(7.0)) * i);
                let who: V = js::arrays::filter(js::objects::keys_of(first), &|o: V, _: f64| -> bool { (js::ge(js::at(first, o), a) && js::lt(js::at(first, o), b)) && !isPartner(C, o) });
                js::arrays::push_to(weeks, js::objects::lit(&[k::from, k::to, k::count, k::introduced, k::back], &[a, b, V::num(js::arrays::length(who)), V::num(js::arrays::length(js::arrays::filter(who, &|o: V, _: f64| -> bool { js::at(intro, o).t() }))), V::num(js::arrays::length(js::arrays::filter(who, &|o: V, _: f64| -> bool { js::at(n, o).n() > 1.0 })))]));
            }
            i = i - 1.0;
        }
    }
    let mean: f64 = js::arrays::reduce(weeks, &|t: V, w: V, _: f64| -> V { js::add(t, w.get(k::count)) }, V::num(0.0)).n() / js::arrays::length(weeks);
    return js::objects::lit(&[k::weeks, k::mean, k::thin], &[weeks, V::num(js::fix(mean, 2)), if mean > 0.0 { V::bool(js::arrays::every(js::arrays::slice(weeks, -(2.0), f64::INFINITY), &|w: V, _: f64| -> bool { w.get(k::count).n() < (mean / 2.0) })) } else { FALSE }]);
}) }

/* THE PRICE TEST (5 his answer): at `test.q` alone, from the rule's `from` (a Monday) for `weeks`
   weeks, `rm` amount up in the even weeks and down in the odd, riding on the day's Median; nought before and after, and while his switch is off */
/* THE TEST ENDS where the dynamic Median starts, or after its weeks, whichever is first: one date for every reader of it */
pub fn testEnd(C: V, p: V) -> V {
    let R: V = js::at(C.get(k::R).get(k::TIER_RULE), p);
    let T: V = js::and(js::and(R, || R.get(k::band)), || R.get(k::test));
    if !T.t() || !(T.get(k::from).t()) { return NULL; }
    let end: V = addDays(T.get(k::from), 7.0 * T.get(k::weeks).n());
    let D: V = dynamicRule(C, p);
    return if D.t() && js::lt(D.get(k::since).text(), end) { D.get(k::since).text() } else { end };
}

pub fn testOf(C: V, p: V) -> V { js::tidy_page!({ return if C.get(k::today).t() { testOn(C, p, todayISO(C)) } else { NULL }; }) }

/* the price test as it stood on any day */
pub fn testOn(C: V, p: V, d: V) -> V {
    let R: V = js::at(C.get(k::R).get(k::TIER_RULE), p);
    let T: V = js::and(js::and(R, || R.get(k::band)), || R.get(k::test));
    if (!T.t() || !(T.get(k::from).t())) || !d.t() { return NULL; }
    if js::lt(d, T.get(k::from)) || js::ge(d, testEnd(C, p)) { return NULL; }
    let w: f64 = js::floor((dayAt(d).n() - dayAt(T.get(k::from)).n()) / (7.0 * 86400000.0));
    if w >= T.get(k::weeks).n() { return NULL; }
    if marketRule(C, p).t() && !switchOn(C, p, d) { return NULL; }
    return js::objects::lit(&[k::q, k::rm, k::week, k::weeks, k::from], &[V::num(T.get(k::q).n()), if js::rem(w, 2.0) == 0.0 { V::num(T.get(k::rm).n()) } else { V::num(-T.get(k::rm).n()) }, V::num(w + 1.0), T.get(k::weeks), T.get(k::from)]);
}

/* what the test measured: orders and margin a day at its size, the up weeks against the down weeks */
pub fn testReading(C: V, p: V) -> V { js::tidy(|| -> V {
    let R: V = js::at(C.get(k::R).get(k::TIER_RULE), p);
    let T: V = js::and(js::and(R, || R.get(k::band)), || R.get(k::test));
    if (!T.t() || !(T.get(k::from).t())) || !(C.get(k::today).t()) { return NULL; }
    let to: V = todayISO(C);
    let end: V = testEnd(C, p);
    let q: f64 = T.get(k::q).n();
    let acc: V = js::objects::lit(&[k::up, k::down], &[js::objects::lit(&[k::days, k::orders, k::margin], &[V::num(0.0), V::num(0.0), V::num(0.0)]), js::objects::lit(&[k::days, k::orders, k::margin], &[V::num(0.0), V::num(0.0), V::num(0.0)])]);
    let rows: V = js::arrays::filter(pSales(C.get(k::B), p), &|s: V, _: f64| -> bool {
        (((((pbPriced(s) && !(s.get(k::goodwill).t())) && !(s.get(k::rewardOf).t())) && !(s.get(k::oneOff).t())) && s.get(k::date).t()) && (js::abs(s.get(k::qty).n() - q) < 0.009)) && !(isPartner(C, s.get(k::customer)))
    });
    {
        let mut d: V = T.get(k::from);
        let mut i: f64 = 0.0;
        while (js::lt(d, to) && js::lt(d, end)) && (i < (T.get(k::weeks).n() * 7.0)) {
            js::host::turn();
            'n19: {
                if marketRule(C, p).t() && !switchOn(C, p, d) { break 'n19; }
                let side: V = if js::rem(js::floor(i / 7.0), 2.0) == 0.0 { s!("up") } else { s!("down") };
                let x: V = js::at(acc, side);
                js::objects::set(x, k::days, V::num(x.get(k::days).n() + 1.0));
                js::arrays::for_each(js::arrays::filter(rows, &|s: V, _: f64| -> bool { js::same(s.get(k::date).text(), d) }), &|s: V, _: f64| {
                    js::objects::set(x, k::orders, V::num(x.get(k::orders).n() + 1.0));
                    if s.get(k::cost).is_num() && s.get(k::cost).n().is_finite() { js::objects::set(x, k::margin, js::add(x.get(k::margin), V::num(position::txGoods(s) - s.get(k::cost).n()))); }
                });
            }
            d = addDays(d, 1.0); i = i + 1.0;
        }
    }
    let per = move |x: V| -> V {
        js::objects::lit(&[k::days, k::orders, k::ordersDay, k::marginDay], &[x.get(k::days), x.get(k::orders), if x.get(k::days).t() { V::num(js::fix(x.get(k::orders).n() / x.get(k::days).n(), 2)) } else { NULL }, if x.get(k::days).t() { V::num(js::fix(x.get(k::margin).n() / x.get(k::days).n(), 2)) } else { NULL }])
    };
    return js::objects::lit(&[k::q, k::from, k::weeks, k::up, k::down], &[V::num(q), T.get(k::from), T.get(k::weeks), per(acc.get(k::up)), per(acc.get(k::down))]);
}) }

/* THE CALENDAR (marks stand at once, removable): each mark {name, from, to} his on Salt Admin (Counter KV `calendar`, not the
   book). The lift is the book's units a day inside the mark against the 28 days before it; a name that has passed twice is suggested stock to hold
   and a move of +5, his tap */
pub fn calendarLift(C: V, p: V, marks: V) -> V { js::tidy(|| -> V {
    if !(C.get(k::today).t()) || !marks.is_arr() { return js::arrays::new(0); }
    let to: V = todayISO(C);
    let rows: V = js::arrays::filter(pSales(C.get(k::B), p), &|s: V, _: f64| -> bool { ((pbPriced(s) && !(s.get(k::goodwill).t())) && s.get(k::date).t()) && (s.get(k::qty).n() > 0.0) });
    let units = move |a: V, b: V| -> f64 {
        js::region_page!();
        js::arrays::reduce_n(js::arrays::filter(rows, &|s: V, _: f64| -> bool { js::ge(s.get(k::date).text(), a) && js::lt(s.get(k::date).text(), b) }), &|t: f64, s: V, _: f64| -> f64 { t + s.get(k::qty).n() }, 0.0)
    };
    let out: V = js::arrays::map(js::arrays::filter(marks, &|m: V, _: f64| -> bool { (((m.t() && m.get(k::name).t()) && m.get(k::from).t()) && m.get(k::to).t()) && js::ge(m.get(k::to).text(), m.get(k::from).text()) }), &|m: V, _: f64| -> V {
        let end: V = addDays(m.get(k::to), 1.0);
        let n: f64 = js::round((dayAt(end).n() - dayAt(m.get(k::from)).n()) / 86400000.0);
        let passed: bool = js::le(end, to);
        let before: f64 = units(addDays(m.get(k::from), -(28.0)), m.get(k::from)) / 28.0;
        let inside: V = if passed { V::num(units(m.get(k::from), end) / n) } else { NULL };
        return js::objects::lit(&[k::name, k::from, k::to, k::passed, k::lift, k::perDay], &[m.get(k::name), m.get(k::from), m.get(k::to), V::bool(passed), if passed && (before > 0.0) { V::num(js::fix((inside.n() / before) - 1.0, 3)) } else { NULL }, if inside.nil() { NULL } else { V::num(js::fix(js::figure(inside, k::toFixed), 2)) }]);
    });
    let byName: V = js::objects::new(0);
    js::arrays::for_each(js::arrays::filter(out, &|x: V, _: f64| -> bool { !x.get(k::lift).nil() }), &|x: V, _: f64| {
        js::arrays::push_to({ let (t_21, t_22) = (byName, x.get(k::name)); let t_23 = js::or(js::at(byName, x.get(k::name)), || js::arrays::new(0)); js::put(t_21, t_22, t_23); t_23 }, x);
    });
    js::arrays::for_each(out, &|x: V, _: f64| {
        let past: V = js::or(js::at(byName, x.get(k::name)), || js::arrays::new(0));
        js::objects::set(x, k::measured, past.get(k::length));
        if !(x.get(k::passed).t()) && (past.get(k::length).n() >= 2.0) {
            let l: V = medOf(js::arrays::map(past, &|y: V, _: f64| -> V { y.get(k::lift) }));
            let pd: f64 = medOf(js::arrays::map(past, &|y: V, _: f64| -> V { y.get(k::perDay) })).n();
            let n: f64 = js::round((dayAt(addDays(x.get(k::to), 1.0)).n() - dayAt(x.get(k::from)).n()) / 86400000.0);
            js::objects::set(x, k::suggest, js::objects::lit(&[k::hold, k::r#move, k::lift], &[V::num(js::fix(pd * n, 1)), if l.n() > 0.0 { V::num(0.05) } else { V::num(0.0) }, l]));
        }
    });
    return out;
}) }

/* the board for a book, on its own rungs (its stated prices, or its floor, Set Price and Ceiling); null for a book with no rule. `K` is the cost stack
   when the caller holds it (figuresOf), else the book's own cost(C,p), made only when there is a rule (R2 (d): the desk handed in its pxCost, a function) */
pub fn fiveTiers(C: V, p: V, K_: V) -> V { js::tidy(|| -> V {
    let R: V = js::at(C.get(k::R).get(k::TIER_RULE), p);
    let sizes: V = if R.t() { js::arrays::sort(js::arrays::concat(js::on(R.get(k::rungs), k::concat), &[js::arrays::filter(sizesFor(C, p), &|q: V, _: f64| -> bool {
        let q: f64 = q.n();
        !(js::arrays::some(R.get(k::rungs), &|r: V, _: f64| -> bool {
            let r: f64 = r.n();
            js::abs(r - q) < 0.009
        }))
    })]), &|a: V, b: V| -> f64 {
        let a: f64 = a.n();
        let b: f64 = b.n();
        a - b
    }) } else { NULL };
    return if R.t() { pricing::fiveTiers(sizes, js::or(K_, || cost(C, p)), policy(C, p, UNDEF)) } else { NULL };
}) }

/* THE CARDS AND THE DRIFT. Whose account a code is, who is a person, who is a partner, and what each customer is quoted.
   Added to C: B.roster, B.partners, B.tierOf (the held % lifts, TIER_OF), B.prodOrder; R.RULES and R.PROFILE_RULE; and C.memo, the render's cache,
   which the desk fills (its RENDER_MEMO) and a Worker may leave out (none: made fresh). The cache is the object itself, read and
   written here as the desk's renderMemo reads and writes it, never a function of the caller's that runs the reader for it. */
pub fn viaMemo(C: V, k: V, f: &dyn Fn() -> V) -> V {
    let m: V = C.get(k::memo);
    if !m.t() { return f(); }
    return if js::is_in(k, m) { js::at(m, k) } else { { let (t_24, t_25) = (m, k); let t_26 = f(); js::put(t_24, t_25, t_26); t_26 } };
}

pub fn isResellAcct(id: V) -> bool {
    let _r = js::Region::new();
    id.is_text() && js::arrays::slice(id, -(2.0), f64::INFINITY).is(s!("-R"))
}

pub fn ownerOf(id: V) -> V { if isResellAcct(id) { js::arrays::slice(id, 0.0, -(2.0)) } else { id } }

pub fn isPerson(id: V) -> bool { !!id.t() }

pub fn todayISO(C: V) -> V { js::arrays::slice(js::dates::to_iso(C.get(k::today)), 0.0, 10.0) }

pub fn pbPriced(s: V) -> bool {
    let _r = js::Region::new();
    let st: V = position::txStat(s).get(k::order);
    if (st.is(s!("Pending")) || st.is(s!("Cancelled"))) || st.is(s!("Default")) { return false; }
    if (s.get(k::rebate).t() || s.get(k::goodwill).t()) && !(js::or0(s.get(k::cash).n()) > 0.009) { return false; }
    return true;
}

pub fn isPartner(C: V, code: V) -> bool {
    let _r = js::Region::new();
    return js::arrays::includes(js::on(C.get(k::B).get(k::partners), k::includes), js::or(ownerOf(code), || code));
}

pub fn lateOf(C: V, code: V) -> V { js::tidy_page!({
    return position::lateOffer(position::payDelays(C.get(k::B).get(k::sales), js::or(ownerOf(code), || code), todayISO(C), C.get(k::R).get(k::RULES)), C.get(k::R).get(k::RULES));
}) }

pub fn buyerProfile(C: V, prod: V, code: V) -> V { js::tidy(|| -> V {
    let R: V = C.get(k::R).get(k::PROFILE_RULE);
    let DAY: f64 = 86400000.0;
    let now: f64 = js::dates::get_time(C.get(k::today));
    let rows: V = js::arrays::filter(pSales(C.get(k::B), prod), &|s: V, _: f64| -> bool { (((position::ownsCode(code, s.get(k::customer)) && pbPriced(s)) && s.get(k::date).t()) && (s.get(k::total).n() > 0.0)) && (s.get(k::qty).n() > 0.0) });
    if !(js::t(js::arrays::length(rows))) { return NULL; }
    let times: V = js::arrays::sort(js::arrays::map(rows, &|s: V, _: f64| -> V { V::num(js::dates::get_time(js::dates::from(s.get(k::date)))) }), &|a: V, b: V| -> f64 {
        let a: f64 = a.n();
        let b: f64 = b.n();
        a - b
    });
    let tenure: f64 = (now - js::nth(times, 0.0).n()) / DAY;
    let sinceLast: f64 = (now - js::nth(times, js::arrays::length(times) - 1.0).n()) / DAY;
    let perMonth: f64 = js::arrays::length(rows) / (js::max(tenure, R.get(k::spanFloorDays).n()) / 30.44);
    let unitsPerMonth: f64 = js::arrays::reduce(rows, &|a: V, s: V, _: f64| -> V { js::add(a, s.get(k::qty)) }, V::num(0.0)).n() / (js::max(tenure, R.get(k::spanFloorDays).n()) / 30.44);
    let smallShare: f64 = js::arrays::length(js::arrays::filter(rows, &|s: V, _: f64| -> bool { js::le(s.get(k::qty), js::add(R.get(k::smallUpTo), V::num(0.0001))) })) / js::arrays::length(rows);
    let bigShare: f64 = js::arrays::length(js::arrays::filter(rows, &|s: V, _: f64| -> bool { s.get(k::qty).n() >= (R.get(k::bigFrom).n() - 0.0001) })) / js::arrays::length(rows);
    let frequent: bool = perMonth >= R.get(k::frequentPerMonth).n();
    let small: bool = smallShare >= R.get(k::smallShare).n();
    let bigger: bool = bigShare >= R.get(k::biggerShare).n();
    let loyal: bool = (js::arrays::length(rows) >= R.get(k::loyalOrders).n()) && (sinceLast <= R.get(k::loyalWithinDays).n());
    let rare: bool = (perMonth < R.get(k::rarePerMonth).n()) || (sinceLast > R.get(k::rareAfterDays).n());
    let name: V = if js::arrays::length(rows) == 1.0 { s!("one-off") } else { if small { if frequent { s!("small and often") } else { s!("small and rare") } } else { if bigger { if frequent { s!("large and regular") } else { s!("rare and large") } } else { if frequent { s!("consistent mid") } else { s!("occasional mid") } } } };
    return js::objects::lit(&[k::name, k::orders, k::tenureDays, k::sinceLastDays, k::perMonth, k::unitsPerMonth, k::smallShare, k::bigShare, k::frequent, k::small, k::bigger, k::loyal, k::rare], &[name, V::num(js::arrays::length(rows)), V::num(js::round(tenure)), V::num(js::round(sinceLast)), V::num(js::fix(perMonth, 2)), V::num(js::fix(unitsPerMonth, 2)), V::num(js::fix(smallShare, 2)), V::num(js::fix(bigShare, 2)), V::bool(frequent), V::bool(small), V::bool(bigger), V::bool(loyal), V::bool(rare)]);
}) }

pub fn driftBook(C: V, p: V) -> bool {
    let R: V = js::at(C.get(k::R).get(k::TIER_RULE), p);
    return !(!(R.t() && R.get(k::drift).t()));
}

/* a book that takes Their %, a Set Price or a stated board carrying `pct` (the engine's pctBook) */
pub fn pctBook(C: V, p: V) -> bool { return pricing::pctBook(js::at(C.get(k::R).get(k::TIER_RULE), p)); }

pub fn driftSignals(C: V, prod: V, code: V) -> V { js::tidy(|| -> V {
    let who: V = js::or(ownerOf(code), || code);
    let pf: V = buyerProfile(C, prod, who);
    let RU: V = C.get(k::R).get(k::RULES);
    let dl: V = position::payDelays(C.get(k::B).get(k::sales), who, todayISO(C), RU);
    let settled: V = js::arrays::filter(dl, &|x: V, _: f64| -> bool { !(x.get(k::open).t()) });
    let open: V = js::arrays::filter(dl, &|x: V, _: f64| -> bool { x.get(k::open).t() });
    let lt: V = lateOf(C, who);
    let wo: f64 = js::arrays::reduce_n(js::arrays::filter(C.get(k::B).get(k::sales), &|s: V, _: f64| -> bool { position::ownsCode(who, s.get(k::customer)) }), &|a: f64, s: V, _: f64| -> f64 { a + position::txWrittenOff(s) }, 0.0);
    return js::objects::lit(&[k::settled, k::onTime, k::perMonth, k::unitsPerMonth, k::orders, k::sinceLastDays, k::late, k::lateLong, k::writtenOff, k::overdueDays], &[V::num(js::arrays::length(settled)), V::num(js::arrays::length(js::arrays::filter(settled, &|x: V, _: f64| -> bool { js::le(x.get(k::days), RU.get(k::holdDays)) }))), if pf.t() { pf.get(k::perMonth) } else { V::num(0.0) }, if pf.t() { pf.get(k::unitsPerMonth) } else { V::num(0.0) }, if pf.t() { pf.get(k::orders) } else { V::num(0.0) }, if pf.t() { pf.get(k::sinceLastDays) } else { NULL }, V::bool(!(!(lt.get(k::on).t()))), V::bool(!(!(lt.get(k::on).t() && lt.get(k::why).is(s!("long"))))), V::num(js::fix(wo, 2)), V::num(js::arrays::reduce_n(open, &|m: f64, x: V, _: f64| -> f64 { js::max(m, x.get(k::days).n() - RU.get(k::holdDays).n()) }, 0.0))]);
}) }

/* HIS DECISION: THE FIGURE THAT PRICES IS THE % LIFT HE HOLDS, OR NOUGHT. `d` is that figure (-0.3 to +0.3) and nothing automatic reaches it:
   `auto`, `G` and `B` are the record's reading (autoDrift) kept for the card, and the suggestion is suggestOf below. */
pub fn driftOfNow(C: V, p: V, code: V) -> V { js::tidy_page!({
    let R: V = js::at(C.get(k::R).get(k::TIER_RULE), p);
    if !pricing::pctBook(R) { return NULL; }
    /* the held figure is judged on this book's own range (read as it stands, the switch's carry-over booked and gone) */
    let who: V = js::or(ownerOf(code), || code);
    let h: V = js::at(js::or(js::at(C.get(k::B).get(k::tierOf), who), || js::objects::new(0)), p);
    let tier: V = pricing::tierAt(R, h);
    let hand: V = pricing::markPct(h, R);
    let sig: V = driftSignals(C, p, who);
    let a: V = pricing::autoDrift(sig, R.get(k::auto));
    return js::objects::merge(&[a, js::objects::lit(&[k::auto, k::hand, k::d, k::sig], &[a.get(k::d), hand, if !hand.nil() { hand } else { V::num(0.0) }, sig]), if tier.t() { js::objects::lit(&[k::tier], &[tier.get(k::k)]) } else { js::objects::new(0) }]);
}) }

/* what the price is struck on: the tier where he placed them on one, so the guard between the tiers holds, else their % */
pub fn markOf(dr: V) -> V { return if dr.t() { js::or(dr.get(k::tier), || dr.get(k::d)) } else { V::num(0.0) }; }

pub fn driftOf(C: V, p: V, code: V) -> V { js::tidy_page!({ return viaMemo(C, js::cat(&[s!("drift|"), js::or(ownerOf(code), || code), s!("|"), p]), &|| -> V { js::tidy_page!({ driftOfNow(C, p, code) }) }); }) }

/* THE SUGGESTED % LIFT: the engine's suggestPct over the record's signals and the rate each of the customer's
   last S.recent salt sales paid over the Set Price rate at that sale's size (today's Set Price, the cost being today's). Prices nothing. */
pub fn suggestOf(C: V, p: V, code: V) -> V { js::tidy(|| -> V {
    let R: V = js::at(C.get(k::R).get(k::TIER_RULE), p);
    if (!R.t() || !(R.get(k::drift).t())) || js::or(driftOf(C, p, code), || js::objects::new(0)).get(k::tier).t() { return NULL; }
    return viaMemo(C, js::cat(&[s!("suggest|"), js::or(ownerOf(code), || code), s!("|"), p]), &|| -> V { js::tidy_page!({
        let who: V = js::or(ownerOf(code), || code);
        let S: V = js::or(R.get(k::suggest), || js::objects::new(0));
        let K_: V = cost(C, p);
        let P: V = policy(C, p, TRUE);
        /* a sale he let stand outside the band as a one-off (row.oneOff) is left out of the evidence */
        /* a sale at the price test's size inside its weeks paid the test, not their place, so the evidence leaves it out */
        let T: V = if (R.get(k::band).t() && R.get(k::test).t()) && R.get(k::test).get(k::from).t() { R.get(k::test) } else { NULL };
        let tEnd: V = if T.t() { testEnd(C, p) } else { NULL };
        let inTest = move |x: V| -> V {
            js::and(js::and(js::and(T, || V::bool(js::abs(x.get(k::qty).n() - T.get(k::q).n()) < 0.009)), || V::bool(js::ge(x.get(k::date).text(), T.get(k::from)))), || V::bool(js::lt(x.get(k::date).text(), tEnd)))
        };
        let rows: V = js::arrays::slice(js::arrays::sort(js::arrays::filter(pSales(C.get(k::B), p), &|x: V, _: f64| -> bool {
            (((((position::ownsCode(who, x.get(k::customer)) && pbPriced(x)) && !(x.get(k::oneOff).t())) && x.get(k::date).t()) && (x.get(k::total).n() > 0.0)) && (x.get(k::qty).n() > 0.0)) && !(inTest(x).t())
        }), &|a: V, b: V| -> f64 { if js::lt(a.get(k::date), b.get(k::date)) { -(1.0) } else { if js::gt(a.get(k::date), b.get(k::date)) { 1.0 } else { 0.0 } } }), -js::or_n(S.get(k::recent).n(), || 5.0), f64::INFINITY);
        /* each sale against its own day's Set Price and band, so a sale that paid the dynamic Median's scale reads at its place */
        let ratios: V = js::arrays::filter(js::arrays::map(rows, &|x: V, _: f64| -> V {
            let set: f64 = pricing::quoteAt(x.get(k::qty), K_, policyOnDay(C, p, P, x.get(k::date).text()), V::num(0.0)).n();
            return if set > 0.0 { V::num((position::txGoods(x) / x.get(k::qty).n()) / (set / x.get(k::qty).n())) } else { NULL };
        }), &|v: V, _: f64| -> bool { !v.nil() });
        /* on a band each of those sales is also placed on it at its own size (the engine's bandPct between today's -100% post, Median and
               Ceiling; the -100% post is the low curve on his three curves, else the Floor) */
        let places: V = if R.get(k::band).t() { js::arrays::filter(js::arrays::map(rows, &|x: V, _: f64| -> V {
            let w: V = pricing::driftAt(x.get(k::qty), K_, policyOnDay(C, p, P, x.get(k::date).text()), V::num(0.0));
            return if w.t() && (w.get(k::set).n() > 0.0) { V::num(pricing::bandPct(V::num(position::txGoods(x)), if !w.get(k::low).nil() { w.get(k::low) } else { w.get(k::floor) }, w.get(k::set), w.get(k::ceiling))) } else { NULL };
        }), &|v: V, _: f64| -> bool { !v.nil() }) } else { NULL };
        return pricing::suggestPct(driftSignals(C, p, who), ratios, S, R.get(k::auto), js::objects::merge(&[pricing::liftRange(R), if places.t() { js::objects::lit(&[k::places], &[places]) } else { js::objects::new(0) }]));
    }) });
}) }

/* ============ HIS WORD: ALIGN THEIR % TO THE LAST PURCHASE ("Then, align their % back into each Customers"; his pick of
   the plan the same day, "Build both as planned") ============
   A customer's reading is the place on the band that gives what they paid for their newest normally priced order, at that order's size, on his
   points as they stand today, at the level of the order's own day (levelOn). Nothing here sets a %: Salt Admin lists the readings, he ticks
   customers, and one tierset entry he approves carries them (src/maker-inputs.js makerAlign). */
/* the level a day stood at: from the dynamic's since that day's scale; before it, from the market's since, that day's move and that day's price
   test; before both, none. One walk to the dynamic's eve serves every day before it. */
pub fn levelOn(C: V, p: V, t: V) -> V { js::tidy(|| -> V {
    return viaMemo(C, js::cat(&[s!("level|"), p, s!("|"), t]), &|| -> V { js::tidy_page!({
        if dynamicOn(C, p, t) { return js::objects::lit(&[k::dynamic], &[js::objects::lit(&[k::f], &[dynamicOf(C, p, t).get(k::f)])]); }
        let D: V = dynamicRule(C, p);
        let end: V = if D.t() { addDays(D.get(k::since), -(1.0)) } else { if C.get(k::today).t() { todayISO(C) } else { t } };
        let w: V = if marketRule(C, p).t() { viaMemo(C, js::cat(&[s!("walkTo|"), p, s!("|"), end]), &|| -> V { js::tidy_page!({ marketWalk(C, p, end, UNDEF) }) }) } else { NULL };
        let e: V = js::and(w, || js::nth(js::arrays::filter(js::or(w.get(k::log), || js::arrays::new(0)), &|x: V, _: f64| -> bool { js::same(x.get(k::day), t) }), 0.0));
        let k: V = if (e.t() && e.get(k::on).t()) && (js::abs(e.get(k::k).n()) > 1e-9) { e.get(k::k) } else { NULL };
        let tt: V = testOn(C, p, t);
        return js::objects::merge(&[if !k.nil() { js::objects::lit(&[k::market], &[k]) } else { js::objects::new(0) }, if tt.t() { js::objects::lit(&[k::test], &[js::objects::lit(&[k::q, k::rm], &[tt.get(k::q), tt.get(k::rm)])]) } else { js::objects::new(0) }]);
    }) });
}) }

/* ONE CUSTOMER'S READING, null for a partner, a customer with no such order and a book with no align rule.
   `fits` is the run of whole % that give the paid price, its two ends, and `to` the % offered: their own where it is in the run, else the nearest in
   it, a multiple of 5 where the run holds one. `state`: 'keep' (their % gives it already, or the % offered stands a point from it), 'move', 'none' (no % gives it: paid
   under the band's lowest, over its Ceiling, or a sum that falls between two steps of the %), and 'look', where the order's own stamps say the day cannot be read back, so nothing is offered:
   `why` 'median' when the Median stamped on the order (medRM) is not the day's on his points as they stood that day or as it began; 'card' when
   they paid the card stamped on the order (listRM) and their % today does not give that card on the day's own curve, so either their % is newer
   than the order or the day does not rebuild. `old` marks an order dated before the rule's `from`, his reset of every Their %. */
pub fn alignOf(C: V, p: V, code: V) -> V { js::tidy(|| -> V {
    let R: V = js::at(C.get(k::R).get(k::TIER_RULE), p);
    let A: V = js::and(js::and(R, || R.get(k::band)), || R.get(k::align));
    if (!A.t() || !(A.get(k::from).t())) || !pricing::pctBook(R) { return NULL; }
    let who: V = js::or(ownerOf(code), || code);
    return viaMemo(C, js::cat(&[s!("align|"), who, s!("|"), p]), &|| -> V { js::tidy_page!({
        if isPartner(C, who) || js::or(driftOf(C, p, who), || js::objects::new(0)).get(k::tier).t() { return NULL; }
        /* the evidence is suggestOf's: a booked order priced the normal way, a one-off he let stand outside the band left out; the newest by its date,
               the later row of a day. One more is left out here (Fable's review L2): a sale a reward covered (coverUnits), which paid a lower margin he
               marked for that sale alone, never their place */
        let s: V = js::arrays::pop(js::arrays::sort(js::arrays::filter(pSales(C.get(k::B), p), &|x: V, _: f64| -> bool {
            (((((position::ownsCode(who, x.get(k::customer)) && pbPriced(x)) && !(x.get(k::oneOff).t())) && !(x.get(k::coverUnits).n() > 0.0)) && x.get(k::date).t()) && (x.get(k::total).n() > 0.0)) && (x.get(k::qty).n() > 0.0)
        }), &|a: V, b: V| -> f64 { if js::lt(a.get(k::date), b.get(k::date)) { -(1.0) } else { if js::gt(a.get(k::date), b.get(k::date)) { 1.0 } else { 0.0 } } }));
        if !s.t() { return NULL; }
        let d: V = s.get(k::date).text();
        let q: f64 = s.get(k::qty).n();
        let paid: f64 = position::txGoods(s);
        let K_: V = cost(C, p);
        let P: V = policy(C, p, TRUE);
        let L: V = levelOn(C, p, d);
        let g: V = pricing::liftRange(R);
        let dr: V = driftOf(C, p, who);
        let cur: f64 = js::round((if (dr.t() && dr.get(k::d).is_num()) && dr.get(k::d).n().is_finite() { dr.get(k::d).n() } else { 0.0 }) * 100.0);
        let quote = move |Pol: V, i: f64| -> V { js::tidy_page!({
            let v: V = pricing::quoteAt(V::num(q), K_, Pol, V::num(i / 100.0));
            return if !v.nil() && v.n().is_finite() { v } else { NULL };
        }) };
        let gives = move |Pol: V, i: f64| -> bool {
            js::region_page!();
            let v: V = quote(Pol, i);
            return !v.nil() && (js::abs(v.n() - paid) < 0.01);
        };
        /* a quote never falls as the % rises (test/align.mjs A2 holds it across the band), so the run is found by halving, about sixteen quotes a
               customer where a walk of the whole band took 201: the first % that reaches the paid price, and the first % past it */
        let Pt: V = js::objects::merge(&[P, L]);
        let lo0: f64 = js::round(g.get(k::min).n() * 100.0);
        let hi0: f64 = js::round(g.get(k::max).n() * 100.0);
        let firstAt = move |ok: &dyn Fn(V) -> bool| -> f64 {
            let mut a: f64 = lo0;
            let mut b: f64 = hi0 + 1.0;
            while a < b {
                js::host::turn();
                let m: f64 = js::floor((a + b) / 2.0);
                let v: V = quote(Pt, m);
                if !v.nil() && ok(v) { b = m; } else { a = m + 1.0; }
            }
            return a;
        };
        let from: f64 = firstAt(&|v: V| -> bool {
            let v: f64 = v.n();
            v > (paid - 0.01)
        });
        let past: f64 = firstAt(&|v: V| -> bool {
            let v: f64 = v.n();
            v >= (paid + 0.01)
        });
        let fits: V = if from < past { js::arrays::of(&[V::num(from), V::num(past - 1.0)]) } else { NULL };
        let inFit: bool = (!!fits.t() && (cur >= js::nth(fits, 0.0).n())) && (cur <= js::nth(fits, 1.0).n());
        let f0: f64 = if fits.t() { (js::ceil(js::nth(fits, 0.0).n() / 5.0) * 5.0) + 0.0 } else { 0.0 };
        let f1: f64 = if fits.t() { (js::floor(js::nth(fits, 1.0).n() / 5.0) * 5.0) + 0.0 } else { 0.0 };
        let to: V = if !fits.t() { NULL } else { if inFit { V::num(cur) } else { if cur < js::nth(fits, 0.0).n() { if f0 <= f1 { V::num(f0) } else { js::nth(fits, 0.0) } } else { if f0 <= f1 { V::num(f1) } else { js::nth(fits, 1.0) } } } };
        /* the order's own stamps, where it carries them at this size: the Median then (medRM) and their card then (listRM), the drafter's */
        let stamp = move |v: f64, sq: f64| -> V { if ((v > 0.0) && v.is_finite()) && (js::abs(sq - q) <= 0.0004) { V::num(v) } else { NULL } };
        let med: V = stamp(s.get(k::medRM).n(), s.get(k::medQty).n());
        let list: V = stamp(s.get(k::listRM).n(), if s.get(k::listQty).n() > 0.0 { s.get(k::listQty).n() } else { q });
        /* the day's own curves: his points as of the day, and as the day began (the same curve where no point is dated the day itself) */
        let own: V = js::arrays::map(js::arrays::of(&[FALSE, TRUE]), &|b: V, _: f64| -> V { js::objects::merge(&[P, js::objects::lit(&[k::tierRule], &[ruleOn(C, p, d, b)]), L]) });
        let setAt = move |Pol: V| -> V { js::tidy_page!({
            let w: V = pricing::driftAt(V::num(q), K_, Pol, V::num(0.0));
            return if w.t() { w.get(k::set) } else { NULL };
        }) };
        let then: V = if med.nil() { js::nth(own, 0.0) } else { js::or(js::nth(js::arrays::filter(own, &|Pol: V, _: f64| -> bool { js::abs(setAt(Pol).n() - med.n()) < 0.01 }), 0.0), || NULL) };
        let paidCard: bool = !list.nil() && (js::abs(list.n() - paid) < 0.01);
        /* kept where the % offered stands a point from theirs: a move of one point is no entry worth his Approve. It is measured to the % offered, never
               to the run's near end (Fable's review L1 asked which): beside a run that holds a multiple of 5 further in, a customer a point outside it is
               offered that multiple, a move that makes their % give what they paid */
        let state: V = if !fits.t() { s!("none") } else { if inFit || (js::abs(to.n() - cur) <= 1.0) { s!("keep") } else { if !then.t() || (paidCard && !gives(then, cur)) { s!("look") } else { s!("move") } } };
        return js::objects::assign_all(js::objects::lit(&[k::state, k::cur, k::to, k::fits, k::rid, k::date, k::qty, k::paid, k::old], &[state, V::num(cur), to, fits, js::or(s.get(k::rid), || NULL), d, V::num(q), V::num(js::fix(paid, 2)), V::bool(js::lt(d, A.get(k::from).text()))]), &[if !list.nil() { js::objects::lit(&[k::list], &[list]) } else { js::objects::new(0) }, if state.is(s!("look")) { js::objects::lit(&[k::why], &[if !then.t() { s!("median") } else { s!("card") }]) } else { js::objects::new(0) }, if !js::same(s.get(k::customer), who) { js::objects::lit(&[k::on], &[s.get(k::customer)]) } else { js::objects::new(0) }]);
    }) });
}) }

/* every customer's reading on a book that aligns, by code; null on any other book */
pub fn alignMap(C: V, p: V, ids: V) -> V { js::tidy(|| -> V {
    let R: V = js::at(C.get(k::R).get(k::TIER_RULE), p);
    if (((!R.t() || !(R.get(k::band).t())) || !(R.get(k::align).t())) || !(R.get(k::align).get(k::from).t())) || !pricing::pctBook(R) { return NULL; }
    let out: V = js::objects::new(0);
    js::arrays::for_each(js::or(ids, || tierCustomers(C)), &|id: V, _: f64| {
        let a: V = alignOf(C, p, id);
        if a.t() { js::put(out, id, a); }
    });
    return out;
}) }

pub fn tierCustomers(C: V) -> V { js::tidy(|| -> V {
    let rev: V = js::objects::new(0);
    /* a reward unit (rewardOf) is not revenue, so it moves no customer up the list the cards are drawn in */
    js::arrays::for_each(C.get(k::B).get(k::sales), &|s: V, _: f64| {
        let o: V = ownerOf(s.get(k::customer));
        if (((!o.t() || !isPerson(o)) || s.get(k::rewardOf).t()) || !(s.get(k::total).n() > 0.0)) || position::txStat(s).get(k::order).is(s!("Cancelled")) { return; }
        js::put(rev, o, js::add(js::or(js::at(rev, o), || V::num(0.0)), s.get(k::total)));
    });
    let rest: V = { let t_28 = js::arrays::map(C.get(k::B).get(k::roster), &|a0: V, _: f64| -> V { ownerOf(a0) }); js::arrays::filter(t_28, &|id: V, i: f64| -> bool {
        let a = t_28;
        ((js::arrays::index_of(a, id) == i) && isPerson(id)) && !js::is_in(id, rev)
    }) };
    return js::arrays::concat(js::arrays::sort(js::objects::keys_of(rev), &|a: V, b: V| -> f64 { js::at(rev, b).n() - js::at(rev, a).n() }), &[rest]);
}) }

pub fn cost(C: V, p: V) -> V { js::tidy_page!({
    let o: V = js::or(C.get(k::over), || js::objects::lit(&[k::cost, k::shrink], &[NULL, NULL]));
    return viaMemo(C, js::cat(&[s!("pxCost|"), p, s!("|"), o.get(k::cost), s!("|"), o.get(k::shrink)]), &|| -> V { js::tidy_page!({ pricing::costStack(inputs(C, p)) }) });
}) }

/* a named customer's price at any size: a partner his own schedule, never under COGS; a stated board the board; a drift book the Set Price moved by their drift */
pub fn cardQuote(C: V, p: V, code: V, q: V) -> V { js::tidy_page!({
    if !(q.n() > 0.0) { return NULL; }
    let o: V = js::or(C.get(k::over), || js::objects::lit(&[k::cost, k::shrink], &[NULL, NULL]));
    let K_: V = cost(C, p);
    let P: V = policy(C, p, UNDEF);
    if isPartner(C, code) { return pricing::quoteAt(q, K_, P, s!("partner")); }
    let row: V = viaMemo(C, js::cat(&[s!("tierAt|"), p, s!("|"), q, s!("|"), o.get(k::cost), s!("|"), o.get(k::shrink)]), &|| -> V { js::tidy_page!({ pricing::fiveTierAt(q, K_, P) }) });
    if row.t() && row.get(k::fixed).t() {
        let dr: V = if pctBook(C, p) { driftOf(C, p, code) } else { NULL };
        return pricing::quoteAt(q, K_, P, markOf(dr));
    }
    if row.t() && row.get(k::drift).t() {
        let dr: V = driftOf(C, p, code);
        return pricing::quoteAt(q, K_, P, markOf(dr));
    }
    return NULL;
}) }

/* a partner's order for a friend at any size, the middle price: quoteAt at nought, the Median Price on a drift book and
   the board's own price on a stated board (the pricing engine's friendAt reads the same off the snapshot) */
pub fn friendQuote(C: V, p: V, q: V) -> V { js::tidy_page!({
    if !(q.n() > 0.0) { return NULL; }
    let v: V = pricing::quoteAt(q, cost(C, p), policy(C, p, UNDEF), V::num(0.0));
    return if (!v.nil() && v.n().is_finite()) && (v.n() > 0.0) { v } else { NULL };
}) }

/* a book's moved figures, the Worker's road: the walk is made here, and nothing else is read */
pub fn ctxFor(B: V, R: V, prod: V, today: V, over: V) -> V { js::tidy_page!({
    let C0: V = js::objects::lit(&[k::B, k::R, k::today, k::over, k::memo, k::W], &[B, R, today, over, B.get(k::memo), js::objects::lit(&[k::buyUnits, k::selfUse, k::wavgBuy, k::stockCost], &[V::num(0.0), V::num(0.0), V::num(0.0), NULL])]);
    return { let t_29 = js::objects::copy(C0, 1); js::objects::set(t_29, k::W, position::walk(posInputs(C0, prod))); t_29 };
}) }

pub fn figuresOf(C: V, prod: V) -> V { js::tidy(|| -> V {
    let W: V = C.get(k::W);
    let cost: V = pricing::costStack(inputs(C, prod));
    let P: V = policy(C, prod, UNDEF);
    let sizes: V = sizesFor(C, prod);
    let floors: V = js::objects::new(0);
    js::arrays::for_each(sizes, &|q: V, _: f64| { js::put(floors, q, js::objects::lit(&[k::floor], &[V::num(pricing::floorTotal(q, cost, P, UNDEF, UNDEF))])); });
    return js::objects::lit(&[k::stockCost, k::replCost, k::inputs, k::sizes, k::floors, k::rungs, k::ladder], &[W.get(k::stockCost), V::num(replCost(C, prod)), js::objects::lit(&[k::cost, k::policy], &[inputs(C, prod), P]), sizes, floors, shSizes(C, prod), fiveTiers(C, prod, cost)]);
}) }

pub fn figures(B: V, R: V, prod: V, today: V, over: V) -> V { js::tidy_page!({
    let over: V = js::given(over, || NULL);
    return figuresOf(ctxFor(B, R, prod, today, over), prod);
}) }

/* the snapshot's pricing part for every book, as tools/book.mjs pricingSnapshot() reads it off the page: figures to four places,
   the ladder as the price list carries it, every customer's card at the shown sizes, and on a drift book each one's drift */
pub fn pricing(B: V, R: V, today: V, over: V) -> V { js::tidy(|| -> V {
    let over: V = js::given(over, || NULL);
    let r4 = move |v: V| -> V { if v.is_num() && js::finite(v) { V::num(js::fix(js::figure(v, k::toFixed), 4)) } else { NULL } };
    let out: V = js::objects::new(0);
    for p in js::arrays::Iter::of(B.get(k::prodOrder)) {
        let C: V = ctxFor(B, R, p, today, over);
        let f: V = figuresOf(C, p);
        let ids: V = tierCustomers(C);
        let floors: V = js::objects::new(0);
        js::arrays::for_each(js::objects::keys_of(f.get(k::floors)), &|q: V, _: f64| { js::put(floors, q, js::objects::lit(&[k::floor], &[r4(js::at(f.get(k::floors), q).get(k::floor))])); });
        let cards: V = js::objects::new(0);
        js::arrays::for_each(ids, &|id: V, _: f64| {
            let r: V = js::arrays::new(0);
            js::arrays::for_each(shownSizes(C, p), &|q: V, _: f64| {
                let x: V = cardQuote(C, p, id, q);
                if !x.nil() && x.n().is_finite() { js::arrays::push_to(r, js::arrays::of(&[q, x])); }
            });
            if js::t(js::arrays::length(r)) { js::put(cards, id, r); }
        });
        let mut lift: V = NULL;
        let mut suggest: V = NULL;
        if pctBook(C, p) {
            lift = js::objects::new(0);
            suggest = if driftBook(C, p) { js::objects::new(0) } else { NULL };
            js::arrays::for_each(ids, &|id: V, _: f64| {
                if isPartner(C, id) {
                    js::put(lift, id, s!("partner"));
                    return;
                }
                let d: V = driftOf(C, p, id);
                if (d.t() && d.get(k::d).is_num()) && d.get(k::d).n().is_finite() { js::put(lift, id, markOf(d)); }
                let g: V = suggestOf(C, p, id);
                if g.t() && suggest.t() { js::put(suggest, id, js::objects::lit(&[k::pct, k::why], &[g.get(k::pct), js::arrays::join(pricing::suggestWhy(g), s!(", "))])); }
            });
        }
        js::put(out, p, js::objects::assign_all(js::objects::lit(&[k::stockCost, k::replCost, k::floors, k::inputs, k::sizes, k::rungs, k::ladder, k::cards, k::partners], &[r4(f.get(k::stockCost)), r4(f.get(k::replCost)), floors, f.get(k::inputs), f.get(k::sizes), f.get(k::rungs), js::arrays::map(js::or(f.get(k::ladder), || js::arrays::new(0)), &|r: V, _: f64| -> V {
            js::objects::assign_all(js::objects::lit(&[k::q, k::prices, k::fixed], &[r.get(k::q), r.get(k::prices), V::bool(!(!(r.get(k::fixed).t())))]), &[if r.get(k::drift).t() { js::objects::lit(&[k::drift], &[TRUE]) } else { js::objects::new(0) }])
        }), cards, js::arrays::slice(B.get(k::partners), 0.0, f64::INFINITY)]), &[if lift.t() { js::objects::lit(&[k::lift, k::suggest], &[lift, suggest]) } else { js::objects::new(0) }, js::funcs::call(js::funcs::new(Box::new(move |a: &[V]| -> V {
            let m = js::arg(a, 0);
            if m.t() { js::objects::lit(&[k::market], &[js::objects::assign_all(js::objects::lit(&[k::day, k::k, k::on, k::why], &[m.get(k::day), m.get(k::k), if m.get(k::on) != FALSE { V::bool(!(m.get(k::before).t())) } else { FALSE }, marketWhy(m)]), &[if m.get(k::dynamic).t() { js::objects::lit(&[k::dynamic], &[dynamicSaid(m.get(k::dynamic))]) } else { js::objects::new(0) }])]) } else { js::objects::new(0) }
        })), &[marketOf(C, p)]), js::funcs::call(js::funcs::new(Box::new(move |a: &[V]| -> V {
            let hs = js::arg(a, 0);
            if hs.get(k::length).t() { js::objects::lit(&[k::habits], &[habitMap(hs, C, p)]) } else { js::objects::new(0) }
        })), &[habits(C, p)]), js::funcs::call(js::funcs::new(Box::new(move |a: &[V]| -> V {
            let al = js::arg(a, 0);
            if al.t() { js::objects::lit(&[k::align], &[al]) } else { js::objects::new(0) }
        })), &[alignMap(C, p, ids)]), js::funcs::call(js::funcs::new(Box::new(move |a: &[V]| -> V {
            let t = js::arg(a, 0);
            if t.t() { js::objects::lit(&[k::test], &[js::objects::lit(&[k::q, k::rm, k::week, k::weeks, k::from], &[t.get(k::q), t.get(k::rm), t.get(k::week), t.get(k::weeks), t.get(k::from)])]) } else { js::objects::new(0) }
        })), &[testOf(C, p)]), js::funcs::call(js::funcs::new(Box::new(move |a: &[V]| -> V {
            let nb = js::arg(a, 0);
            if nb.t() { js::objects::lit(&[k::buyers], &[nb]) } else { js::objects::new(0) }
        })), &[newBuyers(C, p)])]));
    }
    return out;
}) }

/// What the module works out once, when the engine starts.
pub fn start() { {} }
