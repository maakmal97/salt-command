//! snapshot: THE COST GLUE THE PRICING SNAPSHOT NEEDS, PURE.
//! These readers take everything explicitly, so a Worker can build PRICING without the master's globals, and the master's functions of the same names are
//! one-line delegations.
//!
//! C is the context every reader takes: { B, R, today, W, over, memo }, all of it data: no reader calls a function its caller hands in.
//!   B  the book: sales, purchases, opening (by book), statedStockBy, statedStock, loanUnits (salt's loans net, a number: only salt reads it),
//!      supplierReceivable, counts, selfUseLog, quotes, priceSet, costRule, defaultProd
//!   R  the rules, all in engine/rules.mjs: COST_BASIS, SHRINK_ATTRIB, PRICE_LOCK, PRICE_ENGINE, LADDER_BY, TIER_RULE, LADDER, PRICE and PRICE_LOCK_ON
//!   today  a Date, the page-load clock in the desk
//!   W  what the walk of the book in view gave: buyUnits, selfUse, wavgBuy, stockCost. In the desk these are its globals, read as they
//!      stand (recompute() has run for that book); here figures() walks the book itself
//!   over  { cost, shrink }, the desk's pxOver; null reads as no override
//!   memo  the render's cache, an object keyed by text that the readers fill and read (viaMemo), or nothing: every figure made fresh
//! No module-level state and no cache of its own: the master keeps stockCostFor's, and the render's memo is the object it hands in.
//!
//! ORDERING, reproduced: the desk's recompute() walks a book with wavgBuyPrev = the wavgBuy of the book walked BEFORE it. That value
//! only prices goodwillRM, which nothing here reads, so figures() walks with 0 and every figure is the same (the section proves it).

use super::{pricing, position};
use crate::rt::{self as js, arrays, dates, funcs, host, objects, sets, text, words::k, EMPTY, FALSE, NULL, TRUE, UNDEF, V};
use crate::{cat, list, obj, s, spread, val};
use std::cell::Cell;

pub fn pSales(B: V, p: V) -> V {
    js::tidy(|| B.get(k::sales).filter(&|r, _| r.and(|| r.get(k::product)).or(|| B.get(k::defaultProd)).same(p)))
}

pub fn pPurch(B: V, p: V) -> V {
    js::tidy(|| B.get(k::purchases).filter(&|r, _| r.and(|| r.get(k::product)).or(|| B.get(k::defaultProd)).same(p)))
}

pub fn openingFor(B: V, p: V) -> V {
    B.get(k::opening).at(p).or(|| obj! { qty: 0.0, costPerKg: NULL, stated: NULL, uncounted: TRUE })
}

pub fn dAge(C: V, d: V) -> f64 {
    position::dayAge(C.get(k::today).n(), d)
}

pub fn byDate(a: V, b: V) -> f64 {
    let x = a.get(k::receivedOn).or(|| a.get(k::date));
    let y = b.get(k::receivedOn).or(|| b.get(k::date));
    if !x.t() || !y.t() {
        return if !x.t() && !y.t() {
            0.0
        } else if !x.t() {
            1.0
        } else {
            -1.0
        };
    }
    if x.lt(y) {
        -1.0
    } else if x.gt(y) {
        1.0
    } else {
        0.0
    }
}

pub fn countedFor(B: V, k: V) -> V {
    if !B.get(k::statedStockBy).at(k).nil() {
        return B.get(k::statedStockBy).at(k);
    }
    let o = openingFor(B, k);
    if o.t() && !o.get(k::stated).nil() {
        return o.get(k::stated);
    }
    if k.same(B.get(k::defaultProd)) {
        B.get(k::statedStock)
    } else {
        NULL
    }
}

pub fn posInputs(C: V, P: V) -> V {
    js::tidy(|| {
        let B = C.get(k::B);
        let _isSalt: bool = P.same(B.get(k::defaultProd));
        obj! {
            sales: pSales(B, P),
            purchases: pPurch(B, P),
            opening: openingFor(B, P),
            isSalt: _isSalt,
            loanUnits: if _isSalt { B.get(k::loanUnits) } else { val!(0.0) },
            counted: countedFor(B, P),
            today: C.get(k::today),
            supplierReceivable: if _isSalt && !B.get(k::supplierReceivable).nil() { B.get(k::supplierReceivable) } else { NULL },
            refunds: B.get(k::refunds).or(|| list![]), // money received by book is cash less the refunds on the row (bookCash)
            wavgBuyPrev: C.get(k::W).get(k::wavgBuy),
        }
    })
}

pub fn stockCost(C: V, p: V) -> V {
    js::tidy(|| position::walk(posInputs(C, p)).get(k::stockCost))
}

/// the sizes: the walk grid, the printed rungs, a book's own ladder and its stated prices
pub fn hiddenFor(C: V, P: V) -> V {
    js::tidy(|| {
        let e = if C.get(k::B).get(k::priceSet).t() { C.get(k::B).get(k::priceSet).at(P) } else { NULL };
        if e.t() && e.get(k::hide).is_arr() {
            e.get(k::hide).map(&|a0, _| V::num(a0.n()))
        } else {
            list![]
        }
    })
}

pub fn setPricesFor(C: V, P: V) -> V {
    let e = if C.get(k::B).get(k::priceSet).t() { C.get(k::B).get(k::priceSet).at(P) } else { NULL };
    if e.t() && e.get(k::prices).t() {
        e.get(k::prices)
    } else {
        obj! {}
    }
}

pub fn sizesFor(C: V, P: V) -> V {
    js::tidy(|| {
        let S = C.get(k::R).get(k::PRICE_ENGINE).get(k::sizesBy).or(|| obj! {});
        let all = S.at(P).or(|| S.at(C.get(k::B).get(k::defaultProd))).or(|| C.get(k::R).get(k::PRICE_ENGINE).get(k::sizes)).slice(0.0, f64::INFINITY);
        let hid = hiddenFor(C, P);
        let out = all.filter(&|q, _| {
            let q: f64 = q.n();
            !hid.some(&|h, _| js::abs(h.n() - q) < 0.009)
        });
        if js::t(out.len()) {
            out
        } else {
            all // hiding every size would leave no board at all
        }
    })
}

pub fn shownSizes(C: V, P: V) -> V {
    js::tidy(|| {
        let B = C.get(k::R).get(k::PRICE_ENGINE).get(k::boardBy).or(|| obj! {}).at(P);
        let all = sizesFor(C, P);
        if !B.is_arr() || !B.get(k::length).t() {
            return all;
        }
        let out = all.filter(&|q, _| {
            let q: f64 = q.n();
            B.some(&|b, _| js::abs(b.n() - q) < 0.009)
        });
        if js::t(out.len()) {
            out
        } else {
            all
        }
    })
}

pub fn shSizes(C: V, P: V) -> V {
    js::tidy(|| {
        let all = C
            .get(k::R)
            .get(k::PRICE_ENGINE)
            .get(k::sizesBy)
            .and(|| C.get(k::R).get(k::PRICE_ENGINE).get(k::sizesBy).at(P))
            .or(|| C.get(k::R).get(k::PRICE_ENGINE).get(k::sizes));
        let B = C.get(k::R).get(k::PRICE_ENGINE).get(k::boardBy).or(|| obj! {}).at(P);
        if B.is_arr() && B.get(k::length).t() {
            all.filter(&|q, _| {
                let q: f64 = q.n();
                B.some(&|b, _| js::abs(b.n() - q) < 0.009)
            })
        } else {
            all
        }
    })
}

pub fn ladderFor(C: V, P: V) -> V {
    let o = C.get(k::R).get(k::LADDER_BY).at(P);
    if o.t() {
        obj! { ..C.get(k::R).get(k::LADDER), ..o }
    } else {
        C.get(k::R).get(k::LADDER)
    }
}

/// the lots
pub fn latestLot(C: V, p: V) -> V {
    js::tidy(|| {
        // a lot he was given (a quote of nought) is no purchase and is passed over, as latestCogs passes it
        let ls = pPurch(C.get(k::B), p)
            .filter(&|x, _| position::poLive(x) && x.get(k::qty).n() > 0.0 && x.get(k::total).n() > 0.0 && position::poRecvUnits(x).n() > 0.0)
            .sort(&|a0, a1| byDate(a0, a1));
        let L = ls.nth(ls.len() - 1.0);
        if L.t() {
            obj! {
                qty: L.get(k::qty),
                total: L.get(k::total),
                rate: js::fix(L.get(k::total).n() / L.get(k::qty).n(), 4),
                date: L.get(k::receivedOn).or(|| L.get(k::date)),
                sup: L.get(k::supplier),
            }
        } else {
            NULL
        }
    })
}

pub fn meanLotQty(C: V, p: V) -> V {
    js::tidy(|| {
        let ls = pPurch(C.get(k::B), p).filter(&|x, _| position::poLive(x) && x.get(k::qty).n() > 0.0);
        if !js::t(ls.len()) {
            return NULL;
        }
        V::num(ls.reduce(&|a, x, _| js::add(a, x.get(k::qty)), 0.0).n() / ls.len())
    })
}

pub fn windowLots(C: V, p: V) -> V {
    js::tidy(|| {
        pPurch(C.get(k::B), p)
            .filter(&|x, _| {
                position::poLive(x)
                    && x.get(k::qty).n() > 0.0
                    && x.get(k::total).n() > 0.0
                    && (x.get(k::receivedOn).t() || x.get(k::date).t())
                    && position::poRecvUnits(x).n() > 0.0
            })
            .sort(&|a0, a1| byDate(a0, a1))
            .slice(-3.0, f64::INFINITY)
    })
}

pub fn priceLockState(C: V, p: V) -> V {
    js::tidy(|| {
        let L = C.get(k::R).get(k::PRICE_LOCK).at(p);
        let cur = latestLot(C, p);
        if !L.t() {
            return obj! { state: "none", lock: NULL, cur };
        }
        if !cur.t() {
            return obj! { state: "locked", lock: L, cur: NULL, days: dAge(C, L.get(k::lockedOn)) };
        }
        let same: bool = cur.get(k::date).same(L.get(k::lot).get(k::date))
            && js::abs(cur.get(k::rate).n() - L.get(k::lot).get(k::rate).n()) < 0.005
            && js::abs(cur.get(k::qty).n() - L.get(k::lot).get(k::qty).n()) < 0.005;
        obj! {
            state: if same { s!("locked") } else { s!("stale") },
            lock: L,
            cur,
            days: dAge(C, L.get(k::lockedOn)),
            sinceLot: dAge(C, L.get(k::lot).get(k::date)),
        }
    })
}

/// a reward unit (rewardOf) rides its order's drop, so it is not a delivery: it is out of the share and the mean size
pub fn delShare(C: V, p: V) -> V {
    js::tidy(|| {
        let rows = pSales(C.get(k::B), p).filter(&|s, _| !s.get(k::cancelled).t() && !s.get(k::rewardOf).t() && position::txPhys(s).n() > 0.009);
        let said = rows.filter(&|s, _| s.get(k::handover).is(s!("delivered")) || s.get(k::handover).is(s!("collected")));
        let del = said.filter(&|s, _| s.get(k::handover).is(s!("delivered")));
        if js::t(said.len()) {
            obj! { v: del.len() / said.len(), delivered: del.len(), said: said.len(), of: rows.len(), measured: TRUE }
        } else {
            obj! { v: C.get(k::R).get(k::COST_BASIS).get(k::deliveredShare).get(k::v), delivered: 0.0, said: 0.0, of: rows.len(), measured: FALSE }
        }
    })
}

pub fn avgDelivery(C: V, p: V) -> V {
    js::tidy(|| {
        let rows = pSales(C.get(k::B), p).filter(&|s, _| !s.get(k::cancelled).t() && !s.get(k::rewardOf).t() && position::txPhys(s).n() > 0.009);
        let unitsSum = rows.reduce(&|a, s, _| js::add(a, position::txPhys(s)), 0.0);
        if js::t(rows.len()) {
            obj! { n: rows.len(), kg: unitsSum.fix(2), mean: js::fix(unitsSum.n() / rows.len(), 4) }
        } else {
            obj! { n: 0.0, kg: 0.0, mean: NULL }
        }
    })
}

/// the rates the cost stack reads
pub fn replRate(C: V, p: V) -> V {
    js::tidy(|| {
        let ps = windowLots(C, p);
        let k: f64 = ps.reduce(&|a, x, _| js::add(a, x.get(k::qty)), 0.0).n();
        if k > 0.0 {
            return V::num(js::fix(ps.reduce(&|a, x, _| js::add(a, x.get(k::total)), 0.0).n() / k, 2));
        }
        let L = latestLot(C, p);
        if L.t() {
            V::num(L.get(k::rate).fix(2))
        } else {
            NULL
        }
    })
}

pub fn replCost(C: V, p: V) -> f64 {
    let _r = js::Region::new();
    if C.get(k::B).get(k::costRule).or(|| obj! {}).at(p).or(|| obj! {}).get(k::kind).is(s!("latestCogs")) {
        let lc = position::latestCogs(pPurch(C.get(k::B), p), UNDEF);
        if lc.t() {
            return lc.get(k::rate).fix(2);
        }
    }
    let r = replRate(C, p);
    if !r.nil() {
        return r.fix(2);
    }
    let c = C.get(k::W).get(k::stockCost);
    (if !c.nil() { c } else { C.get(k::W).get(k::wavgBuy) }).fix(2)
}

pub fn quoteRate(C: V, p: V) -> f64 {
    let _r = js::Region::new();
    let q = C.get(k::B).get(k::quotes).at(p).or(|| NULL);
    if !q.t() || !q.get(k::tiers).t() || !q.get(k::tiers).get(k::length).t() {
        return replCost(C, p);
    }
    js::max_of(q.get(k::tiers).map(&|t, _| V::num(t.get(k::total).n() / t.get(k::qty).n())))
}

pub fn freightRate(C: V, p: V) -> f64 {
    let _r = js::Region::new();
    let mut ps = windowLots(C, p).filter(&|x, _| !x.get(k::freight).nil());
    if !js::t(ps.len()) {
        ps = pPurch(C.get(k::B), p).filter(&|x, _| position::poLive(x) && x.get(k::qty).n() > 0.0 && !x.get(k::freight).nil());
    }
    let k: f64 = ps.reduce(&|a, x, _| js::add(a, x.get(k::qty)), 0.0).n();
    if k > 0.0 {
        js::fix(ps.sum(&|a, x, _| a + x.get(k::freight).n0(), 0.0) / k, 4)
    } else {
        0.0
    }
}

pub fn leakCharge(C: V, p: V) -> V {
    js::tidy(|| {
        let cmp = move |a: V, b: V| -> f64 {
            let x = a.get(k::date);
            let y = b.get(k::date);
            if !x.t() || !y.t() {
                return if !x.t() && !y.t() {
                    0.0
                } else if !x.t() {
                    1.0
                } else {
                    -1.0
                };
            }
            if x.lt(y) {
                -1.0
            } else if x.gt(y) {
                1.0
            } else {
                0.0
            }
        };
        let cs = C
            .get(k::B)
            .get(k::counts)
            .filter(&|c, _| c.get(k::product).or(|| s!("salt")).same(p) && c.get(k::date).t() && !c.get(k::drift).nil())
            .sort(&|a0, a1| cmp(a0, a1));
        let last = cs.slice(-3.0, f64::INFINITY);
        if !js::t(last.len()) {
            return NULL;
        }
        let all = C.get(k::B).get(k::counts).filter(&|c, _| c.get(k::product).or(|| s!("salt")).same(p) && c.get(k::date).t()).sort(&|a0, a1| cmp(a0, a1));
        let i: f64 = all.find_index(&|c, _| c.get(k::date).same(last.nth(0.0).get(k::date)));
        let start = if i > 0.0 { all.nth(i - 1.0).get(k::date) } else { NULL };
        let end = last.nth(last.len() - 1.0).get(k::date);
        let leak: f64 = js::max(0.0, -last.sum(&|a, c, _| a + c.get(k::drift).n0(), 0.0));
        let inWin = move |d: V| -> bool { d.t() && (start.nil() || d.gt(start)) && d.le(end) };
        let sold: f64 = pSales(C.get(k::B), p).filter(&|s, _| !s.get(k::cancelled).t()).sum(
            &|a, s, _| {
                let got = &Cell::new(0.0);
                let tr = &Cell::new(0.0);
                s.get(k::amend).or(|| list![]).for_each(&|st, _| {
                    let k: f64 = st.get(k::kg).n0();
                    if !st.get(k::kind).is(s!("Fulfilment")) || st.get(k::undone).t() || !(k > 0.0) {
                        return;
                    }
                    tr.set(tr.get() + k);
                    if inWin(st.get(k::date).or(|| s.get(k::date))) {
                        got.set(got.get() + k);
                    }
                });
                let rest: f64 = s.get(k::deliveredQty).n0() - tr.get();
                if rest > 0.0 && inWin(s.get(k::deliveredOn).or(|| s.get(k::date))) {
                    got.set(got.get() + rest);
                }
                a + got.get()
            },
            0.0,
        );
        if !(sold > 0.0) {
            return NULL;
        }
        obj! { ratio: js::fix(leak / sold, 4), leak: js::fix(leak, 2), sold: js::fix(sold, 2), cycles: last.len(), from: start, to: end }
    })
}

pub fn sampleUnits(C: V, p: V) -> f64 {
    let _r = js::Region::new();
    C.get(k::B)
        .get(k::selfUseLog)
        .filter(&|r, _| r.get(k::product).or(|| C.get(k::B).get(k::defaultProd)).same(p) && r.get(k::why).is(s!("sample")))
        .sum(&|a, r, _| a + r.get(k::kg).n0(), 0.0)
}

pub fn shrinkRate(C: V, p: V) -> f64 {
    let _r = js::Region::new();
    let h: f64 = js::add(C.get(k::W).get(k::buyUnits), openingFor(C.get(k::B), p).get(k::qty)).n();
    if h > 0.0 {
        js::max(0.0, C.get(k::W).get(k::selfUse).n() - sampleUnits(C, p)) / h
    } else {
        0.0
    }
}

/// HIS DECISION: THE NON-REVENUE SHARE A BOOK'S FLOOR CARRIES (RULES.nrsFloor names the book and which of his three categories count). Units that left and
/// earned nothing: the count shortfall (the walk's selfUse, the promotion's sample inside it), gifts and rewards with reward cover, and written off. Over the
/// units handed over and paid for; a unit settled in kind is paid for. Null where nothing reads: no rule, nothing lost, or nothing paid for. HIS ANSWER H: IT
/// IS RE-MEASURED ONLY WHEN HE STATES THE SHELF OR THE COST, never by trading, so the Floor and a salt discount, which is a place between the Median and that
/// Floor, stand still between those days. The anchor (`nrsAnchor`) is the latest day, today at the latest, of a count, a recorded loss or a landed lot, read
/// off the book; a count still queued on the page (the overlay's statedStockBy, which moves the page's shortfall) is a count of today, so the page previews
/// what the fold will make. Each row is read as it stood when that day began (`heldBefore`): what it handed over on or after the day is left out, what it took
/// back or had undone on or after it is still in, and a write-off dated on or after it (writeOffDay) is still a sale. The shortfall is the walk's as it stands:
/// the roll holds it still between counts, and a recorded loss, which moves it, is an anchor itself. Still live, said: a loan in kind (the walk's soldUnits
/// carries it undated), reward cover put on an older row, a row, a count or a loss dated before the anchor and entered or corrected after it, a lot's units
/// restated under what landed, and a loan settled with units left. A book with no count, loss or lot reads live, as it did. A WRITE-OFF WITH NO STAMP is dated
/// here by the step that set the flag (writeOffDay asked `exact`, Fable's two reviews of H), not by the newest Correction the loyalty walk reads: no road
/// stamps a sale's defaultedOn, and by the newest a later note on a written-off row would take the write-off out of the share until the next measure and bring
/// it back, a Floor that bounces. Also said: a trail stating more units than the row holds, with a step on or after the day, under-reads that row (one such row
/// on the book, cancelled and holding none), and a queued count typed for an earlier day previews as today's.
pub fn nrsAnchor(C: V, p: V) -> V {
    js::tidy(|| {
        let dp = C.get(k::B).get(k::defaultProd).or(|| s!("salt"));
        let now = if C.get(k::today).t() { todayISO(C) } else { NULL };
        let mine = move |r: V| -> V {
            r.and(|| r.get(k::product).or(|| dp).same(p)).and(|| r.get(k::date)).and(|| if !now.t() { TRUE } else { V::bool(r.get(k::date).text().le(now)) })
        };
        let last = move |rows: V| -> V {
            js::tidy(|| arrays::pop(rows.or(|| list![]).filter(&|a0, _| mine(a0).t()).map(&|r, _| r.get(k::date).text()).sort_text()).or(|| NULL))
        };
        let lc = if C.get(k::B).get(k::purchases).t() { position::latestCogs(pPurch(C.get(k::B), p), now) } else { NULL };
        let queued = if now.t() && C.get(k::B).get(k::statedStockBy).t() && !C.get(k::B).get(k::statedStockBy).at(p).nil() { now } else { NULL };
        list![
            list!["count", queued.or(|| last(C.get(k::B).get(k::counts)))],
            list!["loss", last(C.get(k::B).get(k::selfUseLog))],
            list!["lot", if lc.t() && lc.get(k::date).t() { lc.get(k::date).text() } else { NULL }],
        ]
        .reduce(&|a, x, _| if x.nth(1.0).t() && (!a.t() || x.nth(1.0).gt(a.get(k::at))) { obj! { at: x.nth(1.0), by: x.nth(0.0) } } else { a }, NULL)
    })
}

/// the units a row had handed over when day `at` began: what it holds now, less every standing move dated on or after that day (a
/// Correction that took units back among them, which adds them again), plus a move made before it and undone on or after it. With
/// nothing on or after the day it is txPhys to the unit, whatever the trail says.
pub fn heldBefore(s: V, at: V) -> V {
    js::tidy(|| {
        let phys = position::txPhys(s);
        if !at.t() {
            return phys;
        }
        let moves = s.get(k::amend).or(|| list![]).filter(&|a, _| {
            a.t()
                && a.get(k::date).t()
                && (a.get(k::kind).is(s!("Fulfilment")) && a.get(k::kg).n() > 0.0001
                    || a.get(k::kind).is(s!("Correction")) && js::abs(a.get(k::kg).n0()) > 0.0001)
        });
        let stand = moves.filter(&|a, _| !a.get(k::undone).t());
        let rest: f64 = phys.n() - stand.sum(&|t, a, _| t + a.get(k::kg).n(), 0.0);
        let since: f64 = stand.sum(&|t, a, _| t + (if a.get(k::date).text().ge(at) { a.get(k::kg).n() } else { 0.0 }), 0.0)
            + (if rest > 0.0001 && s.get(k::deliveredOn).or(|| s.get(k::date)).or(|| EMPTY).text().ge(at) { rest } else { 0.0 });
        let undone: f64 = moves.sum(
            &|t, a, _| t + (if a.get(k::undone).is_text() && a.get(k::undone).ge(at) && a.get(k::date).text().lt(at) { a.get(k::kg).n() } else { 0.0 }),
            0.0,
        );
        V::num(js::max(0.0, phys.n() - since + undone))
    })
}

pub fn nrsShare(C: V, p: V) -> V {
    js::tidy(|| {
        let K_ = C.get(k::R).get(k::RULES).or(|| obj! {}).get(k::nrsFloor).or(|| obj! {}).at(p);
        if !K_.t() {
            return NULL;
        }
        let A = nrsAnchor(C, p);
        let at = if A.t() { A.get(k::at) } else { NULL };
        let lock = C.get(k::R).get(k::RULES).or(|| obj! {}).get(k::lockDays);
        let gifts = &Cell::new(val!(0.0));
        let off = &Cell::new(val!(0.0));
        let later = &Cell::new(0.0);
        pSales(C.get(k::B), p).for_each(&|s, _| {
            let q = heldBefore(s, at);
            later.set(later.get() + (position::txPhys(s).n() - q.n())); // off the walk's soldUnits, which counts a cancelled row's units too
            if s.get(k::cancelled).t() {
                return;
            }
            if s.get(k::goodwill).t() {
                gifts.set(js::add(gifts.get(), q));
                return;
            }
            if s.get(k::defaulted).t() && !(at.t() && position::writeOffDay(s, lock, TRUE).ge(at)) {
                off.set(js::add(off.get(), q));
                return;
            }
            gifts.set(js::add(gifts.get(), js::min(q.n(), js::max(0.0, s.get(k::coverUnits).n0()))));
        });
        let short: f64 = js::max(0.0, C.get(k::W).get(k::selfUse).n0());
        let paid: f64 = C.get(k::W).get(k::soldUnits).n0() - later.get() - gifts.get().n() - off.get().n();
        let lost: f64 = js::add(
            js::add(if K_.get(k::shortfall).t() { V::num(short) } else { val!(0.0) }, if K_.get(k::gifts).t() { gifts.get() } else { val!(0.0) }),
            if K_.get(k::writtenOff).t() { off.get() } else { val!(0.0) },
        )
        .n();
        if !(paid > 0.0) || !(lost > 0.0) {
            return NULL;
        }
        objects::assign_all(
            obj! {
                share: js::fix(lost / paid, 6),
                shortfall: js::fix(short, 2),
                gifts: gifts.get().fix(2),
                writtenOff: off.get().fix(2),
                paid: js::fix(paid, 2),
            },
            &[A.or(|| obj! {})],
        )
    })
}

/// THE PROFIT ENGINE'S FLOOR (PROFIT_RULE in engine/rules.mjs): what the book's demand cost holds.
pub fn demandRule(C: V) -> V {
    C.get(k::R).get(k::PROFIT_RULE).or(|| obj! {}).get(k::demand).or(|| NULL)
}

/// the shrink a book's Floor carries: a share he states (`fixed`), else the measured share (nrsShare) where the rule names the book as measured, or
/// where there is no PROFIT_RULE at all; null for a book carrying none
pub fn floorShrink(C: V, p: V) -> V {
    js::tidy(|| {
        let D = demandRule(C);
        if !D.t() {
            return nrsShare(C, p);
        }
        let S = D.get(k::shrink).or(|| obj! {}).at(p);
        if !S.t() {
            return NULL;
        }
        if S.get(k::fixed).n() > 0.0 && S.get(k::fixed).n().is_finite() {
            return obj! { share: js::fix(S.get(k::fixed).n(), 6), fixed: TRUE };
        }
        if S.get(k::measured).t() {
            nrsShare(C, p)
        } else {
            NULL
        }
    })
}

/// MONEY ON CREDIT: the days from a row's first handover to the day it was paid in full, weighted by its goods, over the
/// rows paid in full on a stated day or by the trail before the day the shrink is measured at (nrsAnchor; today where there is none), so it stands
/// still between those days as the shrink does. Not counted: a row still unpaid, a gift, a reward, a write-off (the shrink's), a cancelled row, a
/// row with an undated handover, and one paid on a day only assumed. Paid ahead reads nought. The share of the price is PRICE_ENGINE.moneyRate
/// times the days over 365. Null with nothing to read or the rule off.
pub fn creditShare(C: V, p: V) -> V {
    js::tidy(|| {
        let D = demandRule(C);
        if !D.t() || !D.get(k::credit).t() || !C.get(k::today).t() {
            return NULL;
        }
        let rate: f64 = C.get(k::R).get(k::PRICE_ENGINE).or(|| obj! {}).get(k::moneyRate).n0();
        if !(rate > 0.0) {
            return NULL;
        }
        let A = nrsAnchor(C, p);
        let by = if A.t() { A.get(k::at) } else { todayISO(C) };
        let dn = move |d: V| -> f64 { js::round(dates::get_time(dayAt(d.text().slice(0.0, 10.0))) / 86400000.0) };
        let w = &Cell::new(0.0);
        let wd = &Cell::new(0.0);
        let n = &Cell::new(0.0);
        pSales(C.get(k::B), p).for_each(&|s0, _| {
            if !s0.t() || s0.get(k::cancelled).t() || s0.get(k::goodwill).t() || s0.get(k::rewardOf).t() || s0.get(k::defaulted).t() {
                return;
            }
            let s = asAt(s0, by);
            let t = position::txDates(s);
            if !t.get(k::fullPaid).t() || !t.get(k::pOn).t() || !t.get(k::pSrc).is(s!("stated")) && !t.get(k::pSrc).is(s!("trail")) {
                return;
            }
            if t.get(k::pOn).text().ge(by) {
                return;
            }
            let held = position::txHandSteps(s);
            if !js::t(held.len()) || held.some(&|x, _| !x.get(k::dated).t() || !x.get(k::d).t() || x.get(k::d).text().ge(by)) {
                return;
            }
            let g: f64 = position::txGoods(s);
            if !(g > 0.0) {
                return;
            }
            w.set(w.get() + g);
            wd.set(wd.get() + g * js::max(0.0, dn(t.get(k::pOn)) - dn(held.nth(0.0).get(k::d))));
            n.set(n.get() + 1.0);
        });
        if !(w.get() > 0.0) {
            return NULL;
        }
        let days: f64 = wd.get() / w.get();
        obj! { share: js::fix(rate * days / 365.0, 6), days: js::fix(days, 2), rows: n.get(), rate, by }
    })
}

/// a row as it stood when day `by` began, for the credit: every trail step dated on or after it taken out, with the
/// cash and the units it moved, so a later payment or handover waits for the next measure as the shrink's rows do. Said: a step undone later,
/// and a stated paidOn or deliveredOn on or after the day (the row is then left out until the next measure).
pub fn asAt(s: V, by: V) -> V {
    js::tidy(|| {
        let am = s.get(k::amend).or(|| list![]);
        let later = am.filter(&|a, _| a.t() && a.get(k::date).t() && a.get(k::date).text().ge(by) && !a.get(k::undone).t());
        if !js::t(later.len()) {
            return s;
        }
        let cash: f64 = later.sum(&|t, a, _| t + a.get(k::cash).n0(), 0.0);
        let kg: f64 =
            later.filter(&|a, _| a.get(k::kind).is(s!("Fulfilment")) || a.get(k::kind).is(s!("Correction"))).sum(&|t, a, _| t + a.get(k::kg).n0(), 0.0);
        objects::merge(&[
            s,
            obj! {
                amend: am.filter(&|a, _| later.index_of(a) < 0.0),
                cash: js::fix(s.get(k::cash).n0() - cash, 2),
                deliveredQty: js::fix(s.get(k::deliveredQty).n0() - kg, 4),
            },
        ])
    })
}

/// DELIVERY AND HANDLING (ask 2): what an order carries, nought until he types a figure: handling, plus delivery times the delivered share
pub fn demandPerOrder(C: V, p: V) -> f64 {
    let _r = js::Region::new();
    let D = demandRule(C);
    if !D.t() {
        return 0.0;
    }
    let del: f64 = D.get(k::deliveryRM).n0();
    let hand: f64 = D.get(k::handlingRM).n0();
    js::fix(hand + (if del > 0.0 { del * delShare(C, p).get(k::v).n() } else { 0.0 }), 2)
}

/// what the Floor of a book RULES.unsoldFloor names stands on, over the stock the walk reads; null elsewhere and with nothing unsold
pub fn unsoldFloor(C: V, p: V) -> V {
    js::tidy(|| {
        if C.get(k::R).get(k::RULES).or(|| obj! {}).get(k::unsoldFloor).or(|| obj! {}).at(p) != TRUE {
            return NULL;
        }
        viaMemo(C, cat!["unsoldFloor|", p], &|| {
            js::tidy(|| position::unsoldCogs(pPurch(C.get(k::B), p), position::walk(posInputs(C, p)).get(k::currentStock).n()))
        })
    })
}

/// the records the pricing engine takes
pub fn inputs(C: V, p: V) -> V {
    js::tidy(|| {
        let R = C.get(k::R);
        let o = C.get(k::over).or(|| obj! { cost: NULL, shrink: NULL });
        let nr = floorShrink(C, p);
        let cr = creditShare(C, p);
        let un = unsoldFloor(C, p);
        objects::assign_all(
            if nr.t() { obj! { nrs: nr } } else { obj! {} },
            &[
                if cr.t() && cr.get(k::share).n() > 0.0 { obj! { credit: cr } } else { obj! {} },
                obj! {
                    prod: p,
                    lockOn: R.get(k::PRICE_LOCK_ON),
                    lockState: priceLockState(C, p),
                    lockBase: R.get(k::PRICE_LOCK).at(p).or(|| NULL),
                    over: obj! { cost: o.get(k::cost), shrink: o.get(k::shrink) },
                    lot: latestLot(C, p),
                    meanLot: meanLotQty(C, p),
                    quoteRate: quoteRate(C, p),
                    repl: replRate(C, p),
                    freightRate: freightRate(C, p),
                    leak: leakCharge(C, p),
                    costRule: C.get(k::B).get(k::costRule).or(|| obj! {}).at(p).or(|| NULL),
                    // `lots` rides beside the rest only when a small lot is blended (latestCogs), so a book with none reads as before
                    latest: funcs::new(Box::new(move |a: &[V]| -> V {
                        let x = js::arg(a, 0);
                        x.and(|| {
                            objects::assign_all(
                                obj! {
                                    rid: x.get(k::rid),
                                    date: x.get(k::date),
                                    quote: x.get(k::quote),
                                    freight: x.get(k::freight),
                                    units: x.get(k::units),
                                    rate: x.get(k::rate),
                                },
                                &[if x.get(k::lots).t() { obj! { lots: x.get(k::lots) } } else { obj! {} }],
                            )
                        })
                    }))
                    .call(&[position::latestCogs(pPurch(C.get(k::B), p), UNDEF)]),
                    costBasis: obj! {
                        freightPerTrip: obj! { rm: R.get(k::COST_BASIS).get(k::freightPerTrip).get(k::rm) },
                        txnPerDelivery: obj! { rm: R.get(k::COST_BASIS).get(k::txnPerDelivery).get(k::rm) },
                        deliveredShare: obj! { v: delShare(C, p).get(k::v) },
                    },
                    attrib: R.get(k::SHRINK_ATTRIB),
                    shrinkRate: shrinkRate(C, p),
                    avgDel: avgDelivery(C, p),
                },
                if un.t() { obj! { unsold: un } } else { obj! {} },
            ],
        )
    })
}

/// the policy carries the day's market move on a band book (marketOf) and his re-anchored points (ruleFor). `plain` leaves the move
/// out: the evidence (a past sale's place, the 90-day reading) is read against the plain Median, never the day's move.
/// from the rule's dynamic.since the policy carries the day's reading as `dynamic` (dynamicOf) in place of
/// `market` and `test`, and the pricing engine scales the whole band by its f. `plain` carries none of the three: scale 1, the Median at 125.
pub fn policy(C: V, p: V, plain: V) -> V {
    js::tidy(|| {
        let R = C.get(k::R);
        let pq = C.get(k::B).get(k::quotes).at(p).or(|| NULL);
        let dy = if plain.t() { NULL } else { dynamicToday(C, p) };
        let mk = if plain.t() || dy.t() { NULL } else { marketK(C, p) };
        let tt = if plain.t() || dy.t() { NULL } else { testOf(C, p) };
        objects::assign_all(
            obj! {
                LADDER: ladderFor(C, p),
                minPerUnit: R.get(k::PRICE_ENGINE).get(k::minPerUnit).or(|| 0.0),
                timePerOrder: R.get(k::PRICE_ENGINE).get(k::timePerOrder).or(|| 0.0),
                perOrder: demandPerOrder(C, p),
                floorTo: R.get(k::RULES).and(|| R.get(k::RULES).get(k::floorTo)).or(|| 0.0),
                lotFloor: R.get(k::PRICE).get(k::lotFloor).or(|| obj! {}),
                stated: setPricesFor(C, p),
                tierRule: ruleFor(C, p),
                tiers: if pq.t() && pq.get(k::tiers).t() { pq.get(k::tiers) } else { list![] },
                boardSizes: sizesFor(C, p),
            },
            &[
                if mk.t() { obj! { market: mk } } else { obj! {} },
                if tt.t() { obj! { test: obj! { q: tt.get(k::q), rm: tt.get(k::rm) } } } else { obj! {} },
                if dy.t() { obj! { dynamic: dynamicCarried(dy) } } else { obj! {} },
            ],
        )
    })
}

/// ============ THE MARKET ============
/// Pure arithmetic on the book, no model and no state: the move on a day is a walk from the rule's `since`, a day at a time, so the Desk, the
/// drafter's snapshot, the price lists and the replay of the past read one figure for one day. Each day is read off the book AS IT STOOD WHEN
/// THE DAY BEGAN (rows dated before it), so trading through the day moves no price until the next. His switch and his points are the book's
/// MARKET document ({[book]: {switch: [{on, from}], anchors: [{q, x, from, price}]}}), written only by entries he approves; an absent document
/// is on, with no points of his. Said, not modelled: a loan in kind, a lot part received over several days (all on its receivedOn), a row
/// dated earlier and entered later (the walk reads it as of its date, so a past day can read anew).
pub fn isoOf(d: V) -> V {
    dates::to_iso(d).slice(0.0, 10.0)
}

pub fn dayAt(s: V) -> V {
    dates::from(cat![s.text(), "T00:00:00Z"])
}

pub fn addDays(s: V, n: f64) -> V {
    isoOf(dates::new(dates::get_time(dayAt(s)) + n * 86400000.0))
}

pub fn clampN(v: f64, lo: f64, hi: f64) -> f64 {
    js::min(hi, js::max(lo, v))
}

pub fn marketDoc(C: V, p: V) -> V {
    let M = C.get(k::B).get(k::market).or(|| obj! {}).at(p);
    if M.t() && M.is_object() {
        M
    } else {
        obj! {}
    }
}

pub fn marketRule(C: V, p: V) -> V {
    let R = C.get(k::R).get(k::TIER_RULE).at(p);
    if R.t() && R.get(k::band).t() && R.get(k::market).t() && R.get(k::market).get(k::since).t() {
        R.get(k::market)
    } else {
        NULL
    }
}

/// his re-anchored points over the rule's own, each from its day, the newest at a size winning; a band book alone
/// the same reading as of any day, and with `before` his points as they stood when that day began (a point dated the day itself
/// left out, since one typed in the afternoon was not there for the morning's order)
pub fn ruleFor(C: V, p: V) -> V {
    ruleOn(C, p, if C.get(k::today).t() { todayISO(C) } else { NULL }, FALSE)
}

pub fn ruleOn(C: V, p: V, day: V, before: V) -> V {
    js::tidy(|| {
        let R = C.get(k::R).get(k::TIER_RULE).at(p);
        if !R.t() || !R.get(k::band).t() {
            return R.or(|| NULL);
        }
        viaMemo(C, cat!["rule|", p, "|", day, if before.t() { s!("|before") } else { EMPTY }], &|| {
            js::tidy(|| {
                // the newest point at each size alone, by its day and then its stamp, so a superseded point is
                // never read again; withPoints kept the last one too, in the document's own order
                let by = obj! {};
                marketDoc(C, p)
                    .get(k::anchors)
                    .or(|| list![])
                    .filter(&|a, _| {
                        a.t()
                            && a.get(k::q).n() > 0.0
                            && a.get(k::x).n() > 0.0
                            && a.get(k::x).n().is_finite()
                            && (!day.t() || !a.get(k::from).t() || a.get(k::from).text().le(day))
                    })
                    .filter(&|a, _| !before.t() || !a.get(k::from).t() || a.get(k::from).text().lt(day.text()))
                    .map(&|a, i| obj! { a, i })
                    .sort(&|x, y| {
                        if x.get(k::a).get(k::from).or(|| EMPTY).text().lt(y.get(k::a).get(k::from).or(|| EMPTY).text()) {
                            -1.0
                        } else if x.get(k::a).get(k::from).or(|| EMPTY).text().gt(y.get(k::a).get(k::from).or(|| EMPTY).text()) {
                            1.0
                        } else if x.get(k::a).get(k::at).or(|| EMPTY).text().lt(y.get(k::a).get(k::at).or(|| EMPTY).text()) {
                            -1.0
                        } else if x.get(k::a).get(k::at).or(|| EMPTY).text().gt(y.get(k::a).get(k::at).or(|| EMPTY).text()) {
                            1.0
                        } else {
                            x.get(k::i).n() - y.get(k::i).n()
                        }
                    })
                    .for_each(&|o, _| {
                        by.put(js::fixed(o.get(k::a).get(k::q).n(), 4), o.get(k::a));
                    });
                let A = by.keys().map(&|k, _| by.at(k));
                // each point carries the price he typed; withPoints keeps it only above nought. That price is his on a day
                // when 1 unit is 125, and the day's scale moves it with the band (the pricing engine's bandCurves)
                if js::t(A.len()) {
                    pricing::withPoints(R, A.map(&|a, _| list![a.get(k::q), a.get(k::x), a.get(k::price)]))
                } else {
                    R
                }
            })
        })
    })
}

pub fn switchOn(C: V, p: V, t: V) -> bool {
    let _r = js::Region::new();
    let on = &Cell::new(true);
    marketDoc(C, p).get(k::switch).or(|| list![]).for_each(&|s, _| {
        if s.t() && s.get(k::from).t() && s.get(k::from).text().le(t) {
            on.set(s.get(k::on) != FALSE);
        }
    });
    on.get()
}

/// the units a row handed over on the days `inWin` passes, its trail read as heldBefore reads it
pub fn movedIn(s: V, inWin: &dyn Fn(V) -> bool) -> f64 {
    let moves = s.get(k::amend).or(|| list![]).filter(&|a, _| {
        a.t()
            && a.get(k::date).t()
            && !a.get(k::undone).t()
            && (a.get(k::kind).is(s!("Fulfilment")) && a.get(k::kg).n() > 0.0001 || a.get(k::kind).is(s!("Correction")) && js::abs(a.get(k::kg).n0()) > 0.0001)
    });
    let rest: f64 = position::txPhys(s).n() - moves.sum(&|t, a, _| t + a.get(k::kg).n(), 0.0);
    moves.sum(&|t, a, _| t + (if inWin(a.get(k::date)) { a.get(k::kg).n() } else { 0.0 }), 0.0)
        + (if rest > 0.0001 && inWin(s.get(k::deliveredOn).or(|| s.get(k::date))) { rest } else { 0.0 })
}

/// WHEN A LOT'S UNITS LANDED, the Desk's lotLandings to the letter: a Fulfilment step a part,
/// the rest on receivedOn, else the lot's date; one step for the whole lot dated before a stated receivedOn lands on receivedOn; steps past what was
/// received land the lot whole on its day. A lot received by a Fulfilment days after its order no longer reads as stock on the day it was ordered.
pub fn landingsOf(lot: V) -> V {
    js::tidy(|| {
        let all = position::poRecvUnits(lot);
        let day = lot.get(k::receivedOn).or(|| lot.get(k::date)).or(|| EMPTY).text();
        let out = list![];
        let got = &Cell::new(0.0);
        lot.get(k::amend).or(|| list![]).for_each(&|st, _| {
            if st.t() && st.get(k::kind).is(s!("Fulfilment")) && !st.get(k::undone).t() && st.get(k::kg).n() > 0.0001 && st.get(k::date).t() {
                out.push(list![st.get(k::date).text(), st.get(k::kg).n()]);
                got.set(got.get() + st.get(k::kg).n());
            }
        });
        if lot.get(k::receivedOn).t()
            && out.len() == 1.0
            && js::abs(out.nth(0.0).nth(1.0).n() - all.n()) < 0.0001
            && out.nth(0.0).nth(0.0).lt(lot.get(k::receivedOn).text())
        {
            return list![list![lot.get(k::receivedOn).text(), all]];
        }
        if got.get() > js::add(all, 0.0001).n() {
            return if all.n() > 0.0001 { list![list![day, all]] } else { list![] };
        }
        let left: f64 = js::fix(all.n() - got.get(), 4);
        if js::abs(left) > 0.0001 {
            out.push(list![day, left]);
        }
        out
    })
}

/// THE SHELF AT THE START OF DAY t (one plain cover): the last count dated before it (its qty), else the opening; plus the units of
/// each live lot received since, less every handover and recorded loss since. An estimate: a count is taken as the day's end.
pub fn shelfAt(C: V, p: V, t: V) -> V {
    js::tidy(|| {
        let dp = C.get(k::B).get(k::defaultProd).or(|| s!("salt"));
        let cs = C
            .get(k::B)
            .get(k::counts)
            .or(|| list![])
            .filter(&|c, _| {
                c.t()
                    && c.get(k::product).or(|| dp).same(p)
                    && c.get(k::date).t()
                    && c.get(k::date).text().lt(t)
                    && !c.get(k::qty).nil()
                    && c.get(k::qty).n().is_finite()
            })
            .sort(&|a, b| {
                if a.get(k::date).text().lt(b.get(k::date).text()) {
                    -1.0
                } else if a.get(k::date).text().gt(b.get(k::date).text()) {
                    1.0
                } else {
                    0.0
                }
            });
        let last = cs.nth(cs.len() - 1.0);
        let from = if last.t() { last.get(k::date).text() } else { NULL };
        let inWin = move |d: V| -> bool { d.t() && d.text().lt(t) && (from.nil() || d.text().gt(from)) };
        let shelf = &Cell::new(if last.t() { V::num(last.get(k::qty).n()) } else { V::num(js::n_or0(openingFor(C.get(k::B), p).get(k::qty))) });
        pPurch(C.get(k::B), p).for_each(&|x, _| {
            if !position::poLive(x) {
                return;
            }
            landingsOf(x).for_each(&|l, _| {
                if inWin(l.nth(0.0)) {
                    shelf.set(js::add(shelf.get(), l.nth(1.0)));
                }
            });
        });
        pSales(C.get(k::B), p).for_each(&|s, _| {
            shelf.set(V::num(shelf.get().n() - movedIn(s, &|a0| inWin(a0))));
        });
        C.get(k::B).get(k::selfUseLog).or(|| list![]).for_each(&|r, _| {
            if r.t() && r.get(k::product).or(|| dp).same(p) && inWin(r.get(k::date)) {
                shelf.set(V::num(shelf.get().n() - r.get(k::kg).n0()));
            }
        });
        shelf.get()
    })
}

pub fn demandBefore(C: V, p: V, t: V) -> V {
    js::tidy(|| {
        pSales(C.get(k::B), p)
            .filter(&|s, _| {
                pbPriced(s)
                    && !s.get(k::rewardOf).t()
                    && !s.get(k::goodwill).t()
                    && s.get(k::date).t()
                    && s.get(k::date).text().lt(t)
                    && s.get(k::qty).n() > 0.0
            })
            .map(&|s, _| obj! { date: s.get(k::date).text(), qty: s.get(k::qty).n() })
    })
}

/// the cover on day t: the engine's restockPlan over the demand before it and the shelf at its start, no rhythm, dues or holidays. days is
/// Infinity past the forecast; none, no demand measured
pub fn marketCover(C: V, p: V, t: V) -> V {
    js::tidy(|| {
        let rows = demandBefore(C, p, t);
        let free: f64 = js::fix(js::max(0.0, shelfAt(C, p, t).n()), 2);
        let plan = position::restockPlan(obj! { rows, today: dayAt(t), free, leadDays: 1.0 });
        if plan.get(k::empty).t() {
            return obj! { free, days: NULL, none: TRUE };
        }
        obj! { free, days: if plan.get(k::coverDays).nil() { V::num(f64::INFINITY) } else { V::num(plan.get(k::coverDays).n()) } }
    })
}

pub fn supplyPts(cv: V, M: V) -> f64 {
    let _r = js::Region::new();
    if !cv.t() || cv.get(k::none).t() || cv.get(k::days).nil() {
        return 0.0;
    }
    for s in M.get(k::supply).or(|| list![]).iter() {
        if cv.get(k::days).n() <= s.nth(0.0).n() + 1e-9 {
            return s.nth(1.0).n();
        }
    }
    M.get(k::long).n0()
}

pub fn marketPace(C: V, p: V, t: V, M: V) -> V {
    js::tidy(|| {
        let P = M.get(k::pace).or(|| obj! {});
        let rows = demandBefore(C, p, t);
        let u = move |n: f64| -> V { js::tidy(|| rows.filter(&|r, _| r.get(k::date).ge(addDays(t, -n))).reduce(&|a, r, _| js::add(a, r.get(k::qty)), 0.0)) };
        let l: f64 = u(js::or_n(P.get(k::long).n(), || 56.0)).n() / js::or_n(P.get(k::long).n(), || 56.0);
        let s: f64 = u(js::or_n(P.get(k::short).n(), || 14.0)).n() / js::or_n(P.get(k::short).n(), || 14.0);
        if !(l > 0.0) {
            return obj! { ratio: NULL, pts: 0.0 };
        }
        let ratio: f64 = js::fix(s / l, 4);
        obj! {
            ratio,
            pts: if ratio >= js::or_n(P.get(k::fast).n(), || 1.25) - 1e-9 {
                V::num(P.get(k::k).n0())
            } else if ratio <= js::or_n(P.get(k::slow).n(), || 0.75) + 1e-9 {
                V::num(-P.get(k::k).n0())
            } else {
                val!(0.0)
            },
        }
    })
}

/// margin a day over [a, b): the goods less the row's own cost, priced sales with a cost; a row with none is left out
pub fn marginDay(C: V, p: V, a: V, b: V) -> f64 {
    let _r = js::Region::new();
    let rows = pSales(C.get(k::B), p).filter(&|s, _| {
        pbPriced(s)
            && !s.get(k::goodwill).t()
            && !s.get(k::rewardOf).t()
            && s.get(k::date).t()
            && s.get(k::date).text().ge(a)
            && s.get(k::date).text().lt(b)
            && s.get(k::cost).is_num()
            && s.get(k::cost).n().is_finite()
    });
    let days: f64 = js::max(1.0, js::round((dayAt(b).n() - dayAt(a).n()) / 86400000.0));
    rows.sum(&|t, s, _| t + position::txGoods(s) - s.get(k::cost).n(), 0.0) / days
}

/// margin a day fell `n` weeks running, the newest full week (the seven days before t) under the one before, and so on
pub fn fellRunning(C: V, p: V, t: V, n: f64) -> bool {
    let _r = js::Region::new();
    let w = list![];
    {
        let mut i: f64 = 0.0;
        while i <= n {
            host::turn();
            w.push(marginDay(C, p, addDays(t, -7.0 * (i + 1.0)), addDays(t, -7.0 * i)));
            i += 1.0;
        }
    }
    {
        let mut i: f64 = 0.0;
        while i < n {
            host::turn();
            if !(w.nth(i).n() < w.nth(i + 1.0).n() - 0.005) {
                return false;
            }
            i += 1.0;
        }
    }
    true
}

/// THE WALK OF THE MOVE from `from` (the rule's since) to `day`, inclusive: each day's target is the supply's points (and the pace's, only once it
/// acts), held between min and max, capped at nought while stood down; the move goes at most `step` towards it. Switched off, the move is nought
/// that day, and on again it climbs from nought. Answers the last day's entry with the whole log, or null for a book with no market rule.
pub fn marketWalk(C: V, p: V, day: V, from: V) -> V {
    js::tidy(|| {
        let M = marketRule(C, p);
        if !M.t() {
            return NULL;
        }
        let start = from.or(|| M.get(k::since));
        if !day.t() || day.text().lt(start.text()) {
            return obj! { day, k: 0.0, on: FALSE, before: TRUE, since: start, log: list![] };
        }
        let step: f64 = js::or_n(M.get(k::step).n(), || 0.05);
        let lo: f64 = M.get(k::min).n();
        let hi: f64 = M.get(k::max).n();
        let st = M.get(k::stand).or(|| obj! {});
        let log = list![];
        let mut k: f64 = 0.0;
        let mut downTo = NULL;
        {
            let mut t = start.text();
            while t.le(day.text()) {
                host::turn();
                'turn: {
                    if !switchOn(C, p, t) {
                        k = 0.0;
                        downTo = NULL;
                        log.push(obj! { day: t, k: 0.0, on: FALSE });
                        break 'turn;
                    }
                    let cv = marketCover(C, p, t);
                    let sp: f64 = supplyPts(cv, M);
                    let pc = marketPace(C, p, t, M);
                    let acts: bool = M.get(k::pace).t() && M.get(k::pace).get(k::acts).t();
                    let mut target: f64 = clampN(js::add(sp, if acts { pc.get(k::pts) } else { val!(0.0) }).n(), lo, hi);
                    let mut stood: bool = false;
                    if downTo.t() && t.le(downTo) {
                        stood = true;
                    } else {
                        downTo = NULL;
                        if k > 1e-9 && st.get(k::weeks).n() > 0.0 && fellRunning(C, p, t, st.get(k::weeks).n()) {
                            downTo = addDays(t, js::or_n(st.get(k::hold).n(), || 7.0) - 1.0);
                            stood = true;
                        }
                    }
                    if stood {
                        target = js::min(target, 0.0);
                    }
                    k = js::fix(k + clampN(target - k, -step, step), 4);
                    log.push(obj! {
                        day: t,
                        k,
                        on: TRUE,
                        target: js::fix(target, 4),
                        cover: if cv.get(k::days).is_n(f64::INFINITY) { NULL } else { cv.get(k::days) },
                        long: cv.get(k::days).is_n(f64::INFINITY),
                        none: cv.get(k::none).t(),
                        free: cv.get(k::free),
                        supply: sp,
                        pace: pc.get(k::ratio),
                        pacePts: pc.get(k::pts),
                        paceActs: acts,
                        stood,
                    });
                }
                t = addDays(t, 1.0);
            }
        }
        objects::merge(&[log.nth(log.len() - 1.0), obj! { since: start, log }])
    })
}

/// the day's move for a book, null off a band book or before the rule's since; marketK the number the walk reads
/// from dynamic.since the day's entry is the day's reading, not the walk. It keeps the walk's shape (day, k nought, on,
/// since) so every reader stands; `supply` is the old step off the day's cover, which marketHeat reads for itself; `dynamic` is dynamicOf's reading and `quote`
/// the Median at 1 unit as quoted on the day's policy.
pub fn marketOf(C: V, p: V) -> V {
    js::tidy(|| {
        if !marketRule(C, p).t() || !C.get(k::today).t() {
            return NULL;
        }
        let d = todayISO(C);
        viaMemo(C, cat!["market|", p, "|", d], &|| {
            js::tidy(|| {
                if !dynamicOn(C, p, d) {
                    return marketWalk(C, p, d, UNDEF);
                }
                let dy = dynamicOf(C, p, d);
                let M = marketRule(C, p);
                let q1 = pricing::quoteAt(val!(1.0), cost(C, p), objects::merge(&[policy(C, p, TRUE), obj! { dynamic: obj! { f: dy.get(k::f) } }]), val!(0.0));
                objects::assign_all(
                    obj! {
                        day: d,
                        k: 0.0,
                        on: dy.get(k::on),
                        since: dynamicRule(C, p).get(k::since),
                        dynamic: dy,
                        quote: if !q1.nil() && q1.n().is_finite() { q1 } else { NULL },
                    },
                    &[if dy.get(k::on).t() { obj! { supply: supplyPts(coverOn(C, p, d), M) } } else { obj! {} }],
                )
            })
        })
    })
}

pub fn marketK(C: V, p: V) -> V {
    js::tidy(|| {
        if C.get(k::today).t() && dynamicOn(C, p, todayISO(C)) {
            return NULL;
        }
        let m = marketOf(C, p);
        if m.t() && m.get(k::on).t() && js::abs(m.get(k::k).n()) > 1e-9 {
            m.get(k::k)
        } else {
            NULL
        }
    })
}

/// ============ HIS DECISION: THE DYNAMIC MEDIAN (rule S3b) ============
/// docs/median-dynamic-question.md. Each day, read off the book as it stood when the day began (rows dated before it, as the move above), 1 unit is
/// the base, the 28-day lot blend over the typed supplier's price times `one` (125), plus demand and stock, each up to 15 and each only on an
/// unusual day; at once, with no step from the day before and no stand-down. f, that 1-unit price over `one`, scales the whole band in the pricing
/// engine (dynF). His switch off sets demand and stock to nought; the base still follows the lots. No state: every day can be read again.
pub fn dynamicRule(C: V, p: V) -> V {
    let R = C.get(k::R).get(k::TIER_RULE).at(p);
    if R.t() && R.get(k::band).t() && R.get(k::dynamic).t() && R.get(k::dynamic).get(k::since).t() {
        R.get(k::dynamic)
    } else {
        NULL
    }
}

pub fn dynamicOn(C: V, p: V, t: V) -> bool {
    let _r = js::Region::new();
    let D = dynamicRule(C, p);
    D.t() && t.t() && t.text().ge(D.get(k::since).text())
}

pub fn dynamicToday(C: V, p: V) -> V {
    js::tidy(|| if C.get(k::today).t() && dynamicOn(C, p, todayISO(C)) { dynamicOf(C, p, todayISO(C)) } else { NULL })
}

/// a policy as it stood on day t: the plain policy P scaled by that day's f from the rule's since, P itself before it. A past sale is read on its own
/// day's band, never today's
/// its own day's SCALE, on his points as they stand today, as the replay says of itself ("on today's cost and
/// posts"). So a point he types later moves the band a past day is read on at that size; at 1 unit it is also the limit's centre from its day on,
/// and never moves a past day's own reading (dynamicCentre is as of the day). test/median-limit.mjs L15 holds both.
pub fn policyOnDay(C: V, p: V, P: V, t: V) -> V {
    js::tidy(|| if dynamicOn(C, p, t) { objects::merge(&[P, obj! { dynamic: obj! { f: dynamicOf(C, p, t).get(k::f) } }]) } else { P })
}

/// what the policy carries: the figures, to 2 places, and f to six places
pub fn dynamicCarried(d: V) -> V {
    objects::assign_all(
        obj! {
            day: d.get(k::day),
            on: d.get(k::on),
            one: d.get(k::one),
            f: d.get(k::f),
            blend: d.get(k::blend),
            n: d.get(k::n),
            base: d.get(k::base),
            pace: d.get(k::pace),
            demand: d.get(k::demand),
            cover: d.get(k::cover),
            usual: d.get(k::usual),
            stock: d.get(k::stock),
        },
        &[if !d.get(k::lo).nil() {
            obj! { raw: d.get(k::raw), centre: d.get(k::centre), lo: d.get(k::lo), hi: d.get(k::hi), held: d.get(k::held), step: d.get(k::step) }
        } else {
            obj! {}
        }],
    )
}

/// what a reader of the day's market is told of it (Salt Admin's catalogue, the laptop's extract): the 1 unit and the scale, and on a day of the limit
/// its centre and its two ends
pub fn dynamicSaid(d: V) -> V {
    objects::assign_all(
        obj! { one: d.get(k::one), f: d.get(k::f) },
        &[if !d.get(k::lo).nil() { obj! { centre: d.get(k::centre), lo: d.get(k::lo), hi: d.get(k::hi) } } else { obj! {} }],
    )
}

/// the Median's limit (the rule's dynamic.limit) on day t, null before its `from`, and THE CENTRE it is struck on: his newest priced
/// point at 1 unit as of that day (the MARKET document's, by its day, then its stamp, then its place, as ruleFor reads them), else the
/// rule's `one`. As of the day, never today, so a past day reads the centre it was quoted on; and the limit in force that day
/// (limitOn).
pub fn dynamicLimit(C: V, p: V, t: V) -> V {
    js::tidy(|| {
        let D = dynamicRule(C, p);
        let L = D.and(|| pricing::limitOn(D.get(k::limit), t));
        if L.t() && L.get(k::from).t() && L.get(k::rm).n() > 0.0 && dynamicOn(C, p, t) && t.text().ge(L.get(k::from).text()) {
            L
        } else {
            NULL
        }
    })
}

pub fn dynamicCentre(C: V, p: V, t: V) -> f64 {
    let _r = js::Region::new();
    let D = dynamicRule(C, p).or(|| obj! {});
    let best = &Cell::new(NULL);
    marketDoc(C, p).get(k::anchors).or(|| list![]).for_each(&|a, _| {
        if !a.t()
            || !js::fixed(a.get(k::q).n(), 4).is(s!("1.0000"))
            || !(a.get(k::x).n() > 0.0)
            || !a.get(k::x).n().is_finite()
            || a.get(k::from).t() && a.get(k::from).text().gt(t.text())
        {
            return;
        }
        let k = list![a.get(k::from).or(|| EMPTY).text(), a.get(k::at).or(|| EMPTY).text()];
        if !best.get().t()
            || k.nth(0.0).gt(best.get().get(k::k).nth(0.0))
            || k.nth(0.0).same(best.get().get(k::k).nth(0.0)) && k.nth(1.0).ge(best.get().get(k::k).nth(1.0))
        {
            best.set(obj! { a, k });
        }
    });
    if best.get().t() && best.get().get(k::a).get(k::price).n() > 0.0 && best.get().get(k::a).get(k::price).n().is_finite() {
        best.get().get(k::a).get(k::price).n()
    } else {
        js::or_n(D.get(k::one).n(), || 125.0)
    }
}

/// THE BLEND (his 10/60/30): the lots landed (receivedOn, else the lot's date) in the `days` before t, each at its price a unit, freight out (its quote,
/// total over qty, as latestLot), ranked cheapest first; the lot of rank i of n sits in the first band whose share reaches i/n; each band's plain mean
/// takes its weight. A band with no lot (under four lots) gives its weight to the others in proportion. amount for the supplier's units (12.5), unrounded;
/// null with no lot.
pub fn lotBlend(C: V, p: V, t: V) -> V {
    js::tidy(|| {
        let D = dynamicRule(C, p).or(|| obj! {});
        let R = C.get(k::R).get(k::TIER_RULE).at(p);
        let units: f64 = js::or_n(
            js::n_and(R.and(|| R.get(k::band)).and(|| R.get(k::band).get(k::ceiling)).and(|| R.get(k::band).get(k::ceiling).get(k::supplier)), || {
                R.get(k::band).get(k::ceiling).get(k::supplier).get(k::units).n()
            }),
            || 12.5,
        );
        let a = addDays(t, -js::or_n(D.get(k::days).n(), || 28.0));
        let W = D.get(k::weights).or(|| list![list![0.5, 0.1], list![0.75, 0.6], list![1.0, 0.3]]).map(&|w, _| list![w.nth(0.0).n(), w.nth(1.0).n()]);
        let ls = pPurch(C.get(k::B), p)
            .filter(&|x, _| {
                position::poLive(x)
                    && position::poRecvUnits(x).n() > 0.0001
                    && x.get(k::qty).n() > 0.0
                    && x.get(k::total).n() > 0.0
                    && (x.get(k::receivedOn).t() || x.get(k::date).t())
            })
            .map(&|x, _| obj! { rid: x.get(k::rid), day: x.get(k::receivedOn).or(|| x.get(k::date)).text(), rate: x.get(k::total).n() / x.get(k::qty).n() })
            .filter(&|x, _| x.get(k::day).ge(a) && x.get(k::day).lt(t.text()))
            .sort(&|x, y| x.get(k::rate).n() - y.get(k::rate).n());
        let n: f64 = ls.len();
        if !js::t(n) {
            return obj! { n: 0.0, blend: NULL, lots: list![], per: units };
        }
        let sums = W.map(&|_, _| obj! { t: 0.0, c: 0.0 });
        ls.for_each_placed(&|x, i| {
            let pc: f64 = (i + 1.0) / n;
            let mut j: f64 = W.find_index(&|w, _| pc <= js::add(w.nth(0.0), 1e-9).n());
            if j < 0.0 {
                j = W.len() - 1.0;
            }
            {
                let t2 = sums.nth(j);
                t2.set(k::t, js::add(t2.get(k::t), x.get(k::rate)));
            }
            {
                let t3 = sums.nth(j);
                t3.set(k::c, t3.get(k::c).n() + 1.0);
            }
        });
        let num = &Cell::new(0.0);
        let den = &Cell::new(val!(0.0));
        sums.for_each_placed(&|b, j| {
            if b.get(k::c).t() {
                num.set(num.get() + W.nth(j).nth(1.0).n() * b.get(k::t).n() / b.get(k::c).n());
                den.set(js::add(den.get(), W.nth(j).nth(1.0)));
            }
        });
        obj! { n, blend: if den.get().n() > 0.0 { V::num(num.get() / den.get().n() * units) } else { NULL }, lots: ls.map(&|x, _| x.get(k::rid)), per: units }
    })
}

/// the cover on day t once a context: the 56 days before each day are read by the next day too
pub fn coverOn(C: V, p: V, t: V) -> V {
    js::tidy(|| viaMemo(C, cat!["cover|", p, "|", t], &|| js::tidy(|| marketCover(C, p, t))))
}

/// the usual cover before t: the median over the `days` before it of each day's cover, a day with no demand measured left out (Infinity counts);
/// null on fewer than `least` measured days
pub fn coverUsual(C: V, p: V, t: V, S: V) -> V {
    js::tidy(|| {
        let ds = list![];
        {
            let mut i: f64 = 1.0;
            while i <= js::or_n(S.get(k::days).n(), || 56.0) {
                host::turn();
                {
                    let c = coverOn(C, p, addDays(t, -i));
                    if !c.get(k::none).t() && !c.get(k::days).nil() {
                        ds.push(c.get(k::days));
                    }
                }
                i += 1.0;
            }
        }
        if ds.len() < js::or_n(S.get(k::least).n(), || 14.0) {
            return NULL;
        }
        ds.sort(&|x, y| x.n() - y.n());
        let m: f64 = js::floor(ds.len() / 2.0);
        if js::t(js::rem(ds.len(), 2.0)) {
            ds.nth(m)
        } else {
            V::num(js::add(ds.nth(m - 1.0), ds.nth(m)).n() / 2.0)
        }
    })
}

/// a straight line from nought at `from` to `rm` at `full`, held between; either way round
pub fn rampRM(v: V, A: V) -> f64 {
    let a: f64 = A.get(k::from).n();
    let b: f64 = A.get(k::full).n();
    let r: f64 = A.get(k::rm).n0();
    if v.nil() || !v.n().is_finite() || !(js::abs(b - a) > 1e-12) {
        return 0.0;
    }
    r * clampN((v.n() - a) / (b - a), 0.0, 1.0)
}

pub fn dynamicOf(C: V, p: V, t: V) -> V {
    js::tidy(|| {
        let D = dynamicRule(C, p);
        if !D.t() || !t.t() {
            return NULL;
        }
        viaMemo(C, cat!["dyn|", p, "|", t], &|| {
            js::tidy(|| {
                let R = C.get(k::R).get(k::TIER_RULE).at(p);
                let sup = R.get(k::band).get(k::ceiling).and(|| R.get(k::band).get(k::ceiling).get(k::supplier));
                let anchor: f64 = if sup.t() && sup.get(k::total).n() > 0.0 { sup.get(k::total).n() } else { 700.0 };
                // from its day `one` is the limit's centre, his point at 1 unit, and the base is struck on it
                let L = dynamicLimit(C, p, t);
                let one: f64 = if L.t() { dynamicCentre(C, p, t) } else { js::or_n(D.get(k::one).n(), || 125.0) };
                let lb = lotBlend(C, p, t);
                let base = pricing::dayBase(V::num(one), lb.get(k::blend), anchor);
                let on: bool = !marketRule(C, p).t() || switchOn(C, p, t);
                let Dm = D.get(k::demand).or(|| obj! {});
                let Sk = D.get(k::stock).or(|| obj! {});
                // switched off, neither adder is read: no pace, no cover and no usual (57 restock plans), so a day off costs the blend alone
                let pc = if on {
                    marketPace(C, p, t, obj! { pace: obj! { short: js::or_n(Dm.get(k::short).n(), || 14.0), long: js::or_n(Dm.get(k::long).n(), || 56.0) } })
                } else {
                    obj! { ratio: NULL }
                };
                let demand: f64 = if on { rampRM(pc.get(k::ratio), Dm) } else { 0.0 };
                let cv = if on { coverOn(C, p, t) } else { obj! { none: TRUE, days: NULL } };
                let usual = if on { coverUsual(C, p, t, Sk) } else { NULL };
                let rel = if !cv.get(k::none).t()
                    && !cv.get(k::days).nil()
                    && cv.get(k::days).n().is_finite()
                    && !usual.nil()
                    && usual.n() > 0.0
                    && usual.n().is_finite()
                {
                    V::num(cv.get(k::days).n() / usual.n())
                } else {
                    NULL
                };
                let stock: f64 = if on && !rel.nil() { rampRM(rel, Sk) } else { 0.0 };
                let v: f64 = js::add(js::add(base, demand), stock).fix(2);
                // the sum to the nearest 5, held within the limit's amount of the centre, is the day's 1 unit, and f is that price over the centre;
                // `raw` keeps the sum, and `held` says which end held it
                let lim = if L.t() { pricing::dayLimit(L, V::num(one), v) } else { NULL };
                objects::assign_all(
                    obj! {
                        day: t.text(),
                        on,
                        one: v,
                        f: js::fix(v / one, 6),
                        blend: if !lb.get(k::blend).nil() { V::num(lb.get(k::blend).fix(2)) } else { NULL },
                        n: lb.get(k::n),
                        per: lb.get(k::per),
                        days: js::or_n(D.get(k::days).n(), || 28.0),
                        base: base.fix(2),
                        pace: pc.get(k::ratio),
                        demand: js::fix(demand, 2),
                        cover: if cv.get(k::none).t() || cv.get(k::days).nil() {
                            NULL
                        } else if cv.get(k::days).is_n(f64::INFINITY) {
                            NULL
                        } else {
                            cv.get(k::days)
                        },
                        long: cv.get(k::days).is_n(f64::INFINITY),
                        usual: if !usual.nil() && usual.n().is_finite() { V::num(usual.fix(4)) } else { NULL },
                        stock: js::fix(stock, 2),
                        lots: lb.get(k::lots),
                    },
                    &[if lim.t() {
                        obj! {
                            one: lim.get(k::one),
                            f: js::fix(lim.get(k::one).n() / one, 6),
                            raw: v,
                            centre: one,
                            lo: lim.get(k::lo),
                            hi: lim.get(k::hi),
                            held: lim.get(k::held),
                            step: lim.get(k::step),
                        }
                    } else {
                        obj! {}
                    }],
                )
            })
        })
    })
}

/// THE HEAT, the colour a staff screen takes (Dusk tight, Flare before; Lagoon otherwise), read off the day's SUPPLY STEP and never off the move itself, which
/// walks 5 points a day towards its target and so lags a lot that lands. Tight while supply's step is up (7 days of cover or under), soft while it is down
/// (past 14 days), neutral between. A day switched off, a day before the rule's since and a book with no market carry no supply step, and no demand measured is
/// a step of nought: each reads neutral. A reading only: nothing prices from it.
/// the day's supply step as one word. It strikes no cost: the Desk asks salt's while another book is in view, and a cost struck there is on that book's walk,
/// and the render's cache kept it for whoever asked salt's own after it. So a dynamic day reads its switch and its cover alone
pub fn marketHeat(C: V, p: V) -> V {
    js::tidy(|| {
        let M = marketRule(C, p);
        let d = if M.t() && C.get(k::today).t() { todayISO(C) } else { NULL };
        let s: f64 = if !d.t() {
            0.0
        } else if !dynamicOn(C, p, d) {
            marketOf(C, p).or(|| obj! {}).get(k::supply).n0()
        } else if switchOn(C, p, d) {
            supplyPts(coverOn(C, p, d), M)
        } else {
            0.0
        };
        if s > 1e-9 {
            s!("tight")
        } else if s < -1e-9 {
            s!("soft")
        } else {
            s!("neutral")
        }
    })
}

/// THE REASON, in his words, the one place they are made (the Desk's Pricing and Salt Admin both show it): "Median +5: 4.2 days of cover"
pub fn marketWhy(e: V) -> V {
    if !e.t() {
        return EMPTY;
    }
    if e.get(k::dynamic).t() {
        return dynamicWhy(e);
    }
    let pts = move |v: f64| -> V {
        cat![
            if v > 0.0 {
                s!("+")
            } else if v < 0.0 {
                s!("-")
            } else {
                EMPTY
            },
            js::round(js::abs(v) * 100.0),
        ]
    };
    if e.get(k::before).t() {
        return cat!["The market move starts on ", e.get(k::since), "."];
    }
    if e.get(k::on) == FALSE {
        return s!("Switched off: every price is on the plain Median.");
    }
    let cov = if e.get(k::none).t() {
        s!("no demand measured")
    } else if e.get(k::long).t() {
        s!("over 14 days of cover")
    } else {
        cat![js::fixed(e.get(k::cover).n(), 1), " days of cover"]
    };
    let mut w = cat!["Median ", if js::abs(e.get(k::k).n()) < 1e-9 { s!("0") } else { pts(e.get(k::k).n()) }, ": ", cov];
    if e.get(k::stood).t() {
        w = cat![w, ", held at nought or under: margin a day fell two weeks running while the move was up"];
    } else if js::abs(e.get(k::target).n() - e.get(k::k).n()) > 1e-9 {
        w = cat![w, cat![", moving 5 a day towards ", pts(e.get(k::target).n())]];
    }
    if !e.get(k::pace).nil() && e.get(k::pacePts).t() && !e.get(k::paceActs).t() {
        w = cat![
            w,
            cat![
                "; pace ",
                js::round(js::abs(e.get(k::pace).n() - 1.0) * 100.0),
                "% ",
                if e.get(k::pace).n() > 1.0 { s!("above") } else { s!("below") },
                " normal, said and not priced",
            ],
        ];
    }
    cat![w, "."]
}

/// THE DYNAMIC MEDIAN IN HIS WORDS, the one place they are made (marketWhy hands a dynamic day here): "Median 140 at 1 unit: base
/// 123.88 (lots 693.75 for 12.5 units), demand +7.57 (sales 40% above usual), stock +8.18 (0.2 days of cover, usual 0.55 days)." An adder
/// at nought is left out.
pub fn dynamicWhy(e: V) -> V {
    js::tidy(|| {
        let d = e.get(k::dynamic);
        let two = move |v: f64| -> V { js::fixed(v, 2) };
        let grp = move |v: f64| -> V {
            js::tidy(|| {
                let x = text::of_number(js::round(v));
                let mut o = EMPTY;
                {
                    let mut i: f64 = 0.0;
                    while i < text::length(x) {
                        host::turn();
                        if js::t(i) && js::rem(text::length(x) - i, 3.0) == 0.0 {
                            o = cat![o, ","];
                        }
                        o = cat![o, x.nth(i)];
                        i += 1.0;
                    }
                }
                o
            })
        };
        let q = if !e.get(k::quote).nil() { grp(e.get(k::quote).n()) } else { two(d.get(k::one).n()) };
        let per: f64 = if d.get(k::per).n() > 0.0 { d.get(k::per).n() } else { 12.5 };
        let base = cat![
            "base ",
            two(d.get(k::base).n()),
            if d.get(k::n).t() { cat![" (lots ", two(d.get(k::blend).n()), " for ", per, " units)"] } else { cat![" (no lot in ", d.get(k::days), " days)"] },
        ];
        // on a day of the limit the reason ends on how the sum became the 1 unit: "147.43 in all, held
        // at the limit of 140." where an end held it, "132.43 in all, 130 to the nearest 5." where it was only rounded; nothing where the sum
        // is the price. With no adder the base is the sum, so it is not said twice.
        let lim = move |n: bool| -> V {
            js::tidy(|| {
                if d.get(k::lo).nil() {
                    EMPTY
                } else if d.get(k::held).t() {
                    cat![" ", if n { cat![two(d.get(k::raw).n()), " in all, held"] } else { s!("Held") }, " at the limit of ", grp(d.get(k::one).n()), "."]
                } else if js::abs(d.get(k::raw).n() - d.get(k::one).n()) > 0.004 {
                    cat![
                        " ",
                        if n { cat![two(d.get(k::raw).n()), " in all, "] } else { EMPTY },
                        grp(d.get(k::one).n()),
                        " to the nearest ",
                        js::or_n(d.get(k::step).n(), || 5.0),
                        ".",
                    ]
                } else {
                    EMPTY
                }
            })
        };
        if !d.get(k::on).t() {
            return cat!["Switched off: demand and stock add nothing. Median ", q, " at 1 unit, ", base, ".", lim(false)];
        }
        let parts = list![base];
        if d.get(k::demand).n() > 0.004 {
            parts.push(cat!["demand +", two(d.get(k::demand).n()), " (sales ", js::round((d.get(k::pace).n() - 1.0) * 100.0), "% above usual)"]);
        }
        if d.get(k::stock).n() > 0.004 {
            parts.push(cat![
                "stock +",
                two(d.get(k::stock).n()),
                " (",
                js::fixed(d.get(k::cover).n(), 1),
                " days of cover, usual ",
                js::fixed(d.get(k::usual).n(), 2),
                " days)",
            ]);
        }
        cat![
            "Median ",
            q,
            " at 1 unit: ",
            parts.join(s!(", ")),
            if parts.len() == 1.0 { s!(". Demand and stock add nothing.") } else { s!(".") },
            lim(parts.len() > 1.0),
        ]
    })
}

/// THE REPLAY OF THE PAST ("proved on the past before it runs"): the walk from the book's first priced day to today, each day's move and what it
/// would have quoted at q on TODAY's posts (today's cost and Median: the move is what is replayed), beside the median goods paid that day at q
pub fn marketReplay(C: V, p: V, q: V) -> V {
    js::tidy(|| {
        let M = marketRule(C, p);
        if !M.t() || !C.get(k::today).t() {
            return NULL;
        }
        let rows = pSales(C.get(k::B), p)
            .filter(&|s, _| pbPriced(s) && !s.get(k::goodwill).t() && !s.get(k::rewardOf).t() && s.get(k::date).t() && s.get(k::qty).n() > 0.0);
        let first = rows.map(&|s, _| s.get(k::date).text()).sort_text().nth(0.0);
        if !first.t() {
            return NULL;
        }
        let K_ = cost(C, p);
        let P0 = policy(C, p, TRUE);
        let med = move |a: V| -> V {
            js::tidy(|| {
                let s = a.slice(0.0, f64::INFINITY).sort(&|x, y| x.n() - y.n());
                let m: f64 = js::floor(s.len() / 2.0);
                if js::t(s.len()) {
                    if js::t(js::rem(s.len(), 2.0)) {
                        s.nth(m)
                    } else {
                        V::num(js::add(s.nth(m - 1.0), s.nth(m)).n() / 2.0)
                    }
                } else {
                    NULL
                }
            })
        };
        // once the dynamic Median runs (today on or after its since) the replay is its reading of each day from the first priced day (the rule
        // replayed on the past, before its since too), quoted at q on today's cost; before it, and on a book without it, the walk's replay stands
        if dynamicOn(C, p, todayISO(C)) {
            let out = list![];
            let memo = obj! {};
            let to = todayISO(C);
            {
                let mut t = first;
                while t.le(to) {
                    host::turn();
                    {
                        let d = dynamicOf(C, p, t);
                        let key = d.get(k::f).fixed(6);
                        if !js::is_in(key, memo) {
                            let x = pricing::driftAt(q, K_, objects::merge(&[P0, obj! { dynamic: obj! { f: d.get(k::f) } }]), val!(0.0));
                            memo.put(key, if x.t() { x.get(k::p) } else { NULL });
                        }
                        let paid = rows
                            .filter(&|s, _| s.get(k::date).text().same(t) && js::abs(s.get(k::qty).n() - q.n()) < 0.009 && !s.get(k::oneOff).t())
                            .map(&|s, _| V::num(position::txGoods(s)));
                        out.push(obj! {
                            day: t,
                            k: 0.0,
                            on: d.get(k::on),
                            one: d.get(k::one),
                            f: d.get(k::f),
                            quote: memo.at(key),
                            paid: med(paid),
                            n: paid.len(),
                        });
                    }
                    t = addDays(t, 1.0);
                }
            }
            return out;
        }
        let w = marketWalk(C, p, todayISO(C), first);
        if !w.t() {
            return NULL;
        }
        let at = move |k: V| -> V {
            js::tidy(|| {
                let x = pricing::driftAt(q, K_, objects::merge(&[P0, if k.t() { obj! { market: k } } else { obj! {} }]), val!(0.0));
                if x.t() {
                    x.get(k::p)
                } else {
                    NULL
                }
            })
        };
        let memo = obj! {};
        w.get(k::log).map(&|e, _| {
            let key = e.get(k::k).fixed(4);
            if !js::is_in(key, memo) {
                memo.put(key, at(e.get(k::k)));
            }
            let paid = rows
                .filter(&|s, _| s.get(k::date).text().same(e.get(k::day)) && js::abs(s.get(k::qty).n() - q.n()) < 0.009 && !s.get(k::oneOff).t())
                .map(&|s, _| V::num(position::txGoods(s)));
            obj! { day: e.get(k::day), k: e.get(k::k), on: e.get(k::on), quote: memo.at(key), paid: med(paid), n: paid.len() }
        })
    })
}

/// THE 90-DAY READING (Step 4): at each size with sales in the window, the usual goods paid, the profit-best price and the plain Median, with the count behind
/// each. The profit-best is the price among those paid that earns the most per buyer seen, (price less exact cost) times the share who would take it: those who
/// paid it or more, and those who cancelled at a higher price (a cancelled order is a buyer who declined at its price, the plan's losses, and would have taken
/// a lower one); a one-off, a gift or a reward is left out. Only prices that sold are in the book, so it is a floor on the true answer. A re-anchor is
/// SUGGESTED, never made, where the profit-best and the Median differ by 5 or more at a size with 10 or more sales; his tap makes it. `smaller` counts, as said
/// and not priced, the sales over 8% above the usual whose buyer's next order was smaller.
pub fn priceReading(C: V, p: V, days: V) -> V {
    js::tidy(|| {
        let R = C.get(k::R).get(k::TIER_RULE).at(p);
        if !R.t() || !R.get(k::band).t() || !C.get(k::today).t() {
            return NULL;
        }
        let to = todayISO(C);
        let from = addDays(to, -js::n_or(days, || 90.0));
        let K_ = cost(C, p);
        let P0 = policy(C, p, TRUE);
        // a sale from the rule's since paid its day's scale, so it is read at scale 1, what it paid
        // over that day's f, to 2 places: the frame the Median here and his points are in. The margin a price would earn is at today's scale, and a
        // point the Use link offers is the profit-best on his 5 steps, one the maker takes
        let fOn = move |t: V| -> V { js::tidy(|| if dynamicOn(C, p, t) { dynamicOf(C, p, t).get(k::f) } else { val!(1.0) }) };
        let fT: f64 = fOn(to).n();
        let g = move |s: V| -> f64 {
            let _r = js::Region::new();
            let v: f64 = position::txGoods(s);
            let f = fOn(s.get(k::date).text());
            if f.is_n(1.0) {
                v
            } else {
                js::fix(v / f.n(), 2)
            }
        };
        let all = pSales(C.get(k::B), p).filter(&|s, _| {
            s.get(k::date).t()
                && s.get(k::date).text().ge(from)
                && s.get(k::date).text().lt(to)
                && !s.get(k::goodwill).t()
                && !s.get(k::rewardOf).t()
                && !s.get(k::oneOff).t()
                && s.get(k::qty).n() > 0.0
                && position::txGoods(s) > 0.0
        });
        let cancelled = move |s: V| -> bool { position::txStat(s).get(k::order).is(s!("Cancelled")) };
        let sizes = spread![..sets::set_of(all.map(&|s, _| V::num(js::fix(s.get(k::qty).n(), 4))))].sort(&|a, b| a.n() - b.n());
        let med = move |a: V| -> V {
            js::tidy(|| {
                let s = a.slice(0.0, f64::INFINITY).sort(&|x, y| x.n() - y.n());
                let m: f64 = js::floor(s.len() / 2.0);
                if js::t(s.len()) {
                    if js::t(js::rem(s.len(), 2.0)) {
                        s.nth(m)
                    } else {
                        V::num(js::add(s.nth(m - 1.0), s.nth(m)).n() / 2.0)
                    }
                } else {
                    NULL
                }
            })
        };
        let allP = pSales(C.get(k::B), p)
            .filter(&|s, _| s.get(k::date).t() && s.get(k::qty).n() > 0.0 && !s.get(k::goodwill).t() && !s.get(k::rewardOf).t())
            .sort(&|a, b| if a.get(k::date).text().lt(b.get(k::date).text()) { -1.0 } else { 1.0 });
        sizes.map(&|q, _| {
            let rows = all.filter(&|s, _| js::abs(s.get(k::qty).n() - q.n()) < 0.009);
            let sold = rows.filter(&|s, _| !cancelled(s) && pbPriced(s));
            let dec = rows.filter(&|a0, _| cancelled(a0));
            let prices = sold.map(&|a0, _| V::num(g(a0)));
            let usual = med(prices);
            let c: f64 = pricing::costTotal(q, K_, P0, UNDEF, UNDEF);
            let seen: f64 = sold.len() + dec.len();
            let scaled: bool = rows.some(&|s, _| !fOn(s.get(k::date).text()).is_n(1.0));
            let best = &Cell::new(NULL);
            let bestM = &Cell::new(-f64::INFINITY);
            spread![..sets::set_of(prices)].sort(&|a, b| a.n() - b.n()).for_each(&|x, _| {
                let m: f64 =
                    (x.n() * fT - c) * (prices.filter(&|v, _| v.n() >= x.n() - 0.009).len() + dec.filter(&|s, _| g(s) > js::add(x, 0.009).n()).len()) / seen;
                if m > bestM.get() + 1e-9 {
                    bestM.set(m);
                    best.set(x);
                }
            });
            // the profit-best is said as read, and the point the link offers is it on his 5 steps; the suggestion is decided on the best as read
            // (Fable's re-check: a Median sale at half a unit reads up to 2.5 over f off the grid, and its step down offered a point under the Median
            // every sale paid)
            let point = if scaled && !best.get().nil() { V::num(js::max(5.0, js::round(best.get().n() / 5.0) * 5.0)) } else { best.get() };
            let mq = pricing::quoteAt(q, K_, P0, val!(0.0));
            let smaller: f64 = if usual.nil() {
                0.0
            } else {
                sold.filter(&|s, _| {
                    if !(g(s) > usual.n() * 1.08) {
                        return false;
                    }
                    let nx = allP.find(&|x, _| {
                        position::ownsCode(ownerOf(s.get(k::customer)).or(|| s.get(k::customer)), x.get(k::customer))
                            && x.get(k::date).text().gt(s.get(k::date).text())
                    });
                    nx.t() && nx.get(k::qty).n() < s.get(k::qty).n() - 0.009
                })
                .len()
            };
            let suggest: bool = !best.get().nil() && !mq.nil() && sold.len() >= 10.0 && js::abs(best.get().n() - mq.n()) >= 5.0 - 1e-9;
            objects::assign_all(
                obj! { q, sales: sold.len(), declined: dec.len(), usual, best: best.get(), median: mq, cost: js::fix(c, 2), smaller, suggest },
                &[if scaled { obj! { scaled: TRUE, point } } else { obj! {} }],
            )
        })
    })
}

/// THE WEEKLY SCORECARD (Dependable): the seven days before today against the eight weeks before them. Margin a day, orders, new buyers (a first
/// salt order), regulars won back (four orders or more before, this one after more than one and a half times their own usual gap), and what
/// the move added or cost: each sale of the week priced again at its customer's held place with the day's move and with none (an estimate,
/// since an order is priced when agreed and their place can have changed since).
pub fn marketScore(C: V, p: V) -> V {
    js::tidy(|| {
        let M = marketRule(C, p);
        if !M.t() || !C.get(k::today).t() {
            return NULL;
        }
        let to = todayISO(C);
        let a = addDays(to, -7.0);
        let rows = pSales(C.get(k::B), p)
            .filter(&|s, _| pbPriced(s) && !s.get(k::goodwill).t() && !s.get(k::rewardOf).t() && s.get(k::date).t() && s.get(k::qty).n() > 0.0);
        let inW = move |s: V, x: V, y: V| -> bool { s.get(k::date).text().ge(x) && s.get(k::date).text().lt(y) };
        let prior = list![];
        {
            let mut i: f64 = 1.0;
            while i <= 8.0 {
                host::turn();
                prior.push(marginDay(C, p, addDays(a, -7.0 * i), addDays(a, -7.0 * (i - 1.0))));
                i += 1.0;
            }
        }
        let week = rows.filter(&|s, _| inW(s, a, to));
        let firstOf = obj! {};
        rows.slice(0.0, f64::INFINITY).sort(&|x, y| if x.get(k::date).text().lt(y.get(k::date).text()) { -1.0 } else { 1.0 }).for_each(&|s, _| {
            let o = ownerOf(s.get(k::customer)).or(|| s.get(k::customer));
            if !js::is_in(o, firstOf) {
                firstOf.put(o, s.get(k::date).text());
            }
        });
        let newB: f64 =
            spread![..sets::set_of(week.map(&|s, _| ownerOf(s.get(k::customer)).or(|| s.get(k::customer))))].filter(&|o, _| firstOf.at(o).ge(a)).len();
        let back = &Cell::new(0.0);
        spread![..sets::set_of(week.map(&|s, _| ownerOf(s.get(k::customer)).or(|| s.get(k::customer))))].for_each(&|o, _| {
            let ds = spread![..sets::set_of(rows.filter(&|s, _| position::ownsCode(o, s.get(k::customer))).map(&|s, _| s.get(k::date).text()))].sort_text();
            let i: f64 = ds.find_index(&|d, _| d.ge(a));
            if i < 4.0 {
                return;
            }
            let gaps = list![];
            {
                let mut j: f64 = 1.0;
                while j < i {
                    host::turn();
                    gaps.push((dayAt(ds.nth(j)).n() - dayAt(ds.nth(j - 1.0)).n()) / 86400000.0);
                    j += 1.0;
                }
            }
            let g: f64 = gaps.slice(0.0, f64::INFINITY).sort(&|x, y| x.n() - y.n()).nth(js::floor(gaps.len() / 2.0)).n();
            if g > 0.0 && (dayAt(ds.nth(i)).n() - dayAt(ds.nth(i - 1.0)).n()) / 86400000.0 > 1.5 * g {
                back.set(back.get() + 1.0);
            }
        });
        let w = marketWalk(C, p, addDays(to, -1.0), UNDEF);
        let byDay = obj! {};
        w.and(|| w.get(k::log)).or(|| list![]).for_each(&|e, _| {
            byDay.put(e.get(k::day), e.get(k::k));
        });
        let K_ = cost(C, p);
        let P0 = policy(C, p, TRUE);
        let added = &Cell::new(0.0);
        // from the dynamic Median's since a day's lift is its scale, not the walk's move: what the scale added against the Median at 125
        let lift = move |day: V| -> V {
            js::tidy(|| {
                if dynamicOn(C, p, day) {
                    funcs::new(Box::new(move |a: &[V]| -> V {
                        let f = js::arg(a, 0);
                        if js::abs(f.n() - 1.0) > 1e-9 {
                            obj! { dynamic: obj! { f } }
                        } else {
                            NULL
                        }
                    }))
                    .call(&[dynamicOf(C, p, day).get(k::f)])
                } else {
                    funcs::new(Box::new(move |a: &[V]| -> V {
                        let k = js::arg(a, 0);
                        if k.t() {
                            obj! { market: k }
                        } else {
                            NULL
                        }
                    }))
                    .call(&[byDay.at(day).or(|| 0.0)])
                }
            })
        };
        week.for_each(&|s, _| {
            let L = lift(s.get(k::date).text());
            if !L.t() || isPartner(C, s.get(k::customer)) {
                return;
            }
            let pc = markOf(driftOf(C, p, s.get(k::customer))); // a tier is held, so the scale adds nothing to it
            let x = pricing::quoteAt(V::num(s.get(k::qty).n()), K_, objects::merge(&[P0, L]), pc);
            let y = pricing::quoteAt(V::num(s.get(k::qty).n()), K_, P0, pc);
            if !x.nil() && !y.nil() {
                added.set(added.get() + (x.n() - y.n()));
            }
        });
        let mean: f64 = prior.reduce(&|t, v, _| js::add(t, v), 0.0).n() / prior.len();
        obj! {
            from: a,
            to,
            margin: js::fix(marginDay(C, p, a, to), 2),
            prior: js::fix(mean, 2),
            orders: week.len(),
            newBuyers: newB,
            wonBack: back.get(),
            added: js::fix(added.get(), 2),
        }
    })
}

/// ============ THE CUSTOMERS ============
/// Readings on the book, no model and no state. Nothing here prices but the price test, which the policy carries as `test` and the walk reads at its
/// one size alone. A regular is a buyer with `habit.regular` order days or more in the window; their gap is the median gap between those days, their
/// usual the median size; early, due (past one gap), late (past `late` gaps) or lapsed (past `lapse` gaps or `lapseDays`, whichever is longer).
/// A partner, a bucket's own account and an order of goodwill or a reward are not habits.
pub fn habitRule(C: V, p: V) -> V {
    let R = C.get(k::R).get(k::TIER_RULE).at(p);
    if R.t() && R.get(k::band).t() && R.get(k::habit).t() {
        R.get(k::habit)
    } else {
        NULL
    }
}

pub fn medOf(a: V) -> V {
    js::tidy(|| {
        let s = a.slice(0.0, f64::INFINITY).sort(&|x, y| x.n() - y.n());
        let m: f64 = js::floor(s.len() / 2.0);
        if js::t(s.len()) {
            if js::t(js::rem(s.len(), 2.0)) {
                s.nth(m)
            } else {
                V::num(js::add(s.nth(m - 1.0), s.nth(m)).n() / 2.0)
            }
        } else {
            NULL
        }
    })
}

pub fn habitOf(C: V, p: V, code: V) -> V {
    js::tidy(|| {
        let H = habitRule(C, p);
        if !H.t() || !C.get(k::today).t() || !code.t() {
            return NULL;
        }
        let who = ownerOf(code).or(|| code);
        if isPartner(C, who) {
            return NULL;
        }
        viaMemo(C, cat!["habit|", p, "|", who, "|", todayISO(C)], &|| {
            js::tidy(|| {
                let to = todayISO(C);
                let from = addDays(to, -H.get(k::window).n());
                let rows = pSales(C.get(k::B), p).filter(&|s, _| {
                    position::ownsCode(who, s.get(k::customer))
                        && pbPriced(s)
                        && !s.get(k::goodwill).t()
                        && !s.get(k::rewardOf).t()
                        && s.get(k::date).t()
                        && s.get(k::qty).n() > 0.0
                        && s.get(k::date).text().ge(from)
                        && s.get(k::date).text().le(to)
                });
                let days = spread![..sets::set_of(rows.map(&|s, _| s.get(k::date).text()))].sort_text();
                if days.len() < H.get(k::regular).n() {
                    return obj! { code: who, regular: FALSE, orders: days.len() };
                }
                let gaps = list![];
                {
                    let mut i: f64 = 1.0;
                    while i < days.len() {
                        host::turn();
                        gaps.push((dayAt(days.nth(i)).n() - dayAt(days.nth(i - 1.0)).n()) / 86400000.0);
                        i += 1.0;
                    }
                }
                let gap: f64 = js::max(1.0, medOf(gaps).n());
                let last = days.nth(days.len() - 1.0);
                let since: f64 = js::round((dayAt(to).n() - dayAt(last).n()) / 86400000.0);
                let usual = medOf(rows.map(&|s, _| V::num(s.get(k::qty).n())));
                // a party with a write-off is not approached (the Desk's approachable), so no win-back and no reminder reads them as a habit to answer
                let writtenOff: bool =
                    C.get(k::B).get(k::sales).filter(&|s, _| position::ownsCode(who, s.get(k::customer))).sum(&|t, s, _| t + position::txWrittenOff(s), 0.0)
                        > 0.004;
                let state = if since > js::max(H.get(k::lapse).n() * gap, H.get(k::lapseDays).n()) {
                    s!("lapsed")
                } else if since > H.get(k::late).n() * gap {
                    s!("late")
                } else if since >= gap {
                    s!("due")
                } else {
                    s!("early")
                };
                let span: f64 = js::max(30.0, (dayAt(to).n() - dayAt(days.nth(0.0)).n()) / 86400000.0);
                let m: f64 = rows
                    .filter(&|s, _| s.get(k::cost).is_num() && s.get(k::cost).n().is_finite())
                    .sum(&|t, s, _| t + position::txGoods(s) - s.get(k::cost).n(), 0.0);
                let units: f64 = rows.sum(&|t, s, _| t + s.get(k::qty).n(), 0.0);
                obj! {
                    code: who,
                    regular: TRUE,
                    orders: days.len(),
                    gap: js::fix(gap, 1),
                    usual: usual.fix(2),
                    last,
                    since,
                    state,
                    margin30: js::fix(m * 30.0 / span, 2),
                    units30: js::fix(units * 30.0 / span, 2),
                    owes: js::fix(position::partyOwedRM(C.get(k::B).get(k::sales), who), 2),
                    next: addDays(last, js::round(gap)),
                    writeOff: writtenOff,
                }
            })
        })
    })
}

/// the snapshot's shape of the habits, by code, each with its size warning (shown on This customer, never priced)
pub fn habitMap(hs: V, C: V, p: V) -> V {
    js::tidy(|| {
        let o = obj! {};
        hs.for_each(&|h, _| {
            let w = if C.t() && p.t() { sizeWarn(C, p, h.get(k::code)) } else { NULL };
            o.put(
                h.get(k::code),
                objects::assign_all(
                    obj! {
                        state: h.get(k::state),
                        gap: h.get(k::gap),
                        usual: h.get(k::usual),
                        last: h.get(k::last),
                        since: h.get(k::since),
                        next: h.get(k::next),
                        margin30: h.get(k::margin30),
                        owes: h.get(k::owes),
                    },
                    &[
                        if h.get(k::writeOff).t() { obj! { writeOff: TRUE } } else { obj! {} },
                        if w.t() {
                            obj! { warn: obj! { perUnit: w.get(k::perUnit), units30: w.get(k::units30), bigger: w.get(k::bigger), tenOff: w.get(k::tenOff) } }
                        } else {
                            obj! {}
                        },
                    ],
                ),
            );
        });
        o
    })
}

/// every regular on the book, those who need a word first (lapsed, late, due), then the largest margin a month
pub fn habits(C: V, p: V) -> V {
    js::tidy(|| {
        if !habitRule(C, p).t() || !C.get(k::today).t() {
            return list![];
        }
        let RANK = obj! { lapsed: 0.0, late: 1.0, due: 2.0, early: 3.0 };
        let who = spread![..sets::set_of(pSales(C.get(k::B), p).map(&|s, _| ownerOf(s.get(k::customer)).or(|| s.get(k::customer))).filter(&|a0, _| a0.t()))];
        who.map(&|c, _| habitOf(C, p, c)).filter(&|h, _| h.t() && h.get(k::regular).t()).sort(&|a, b| {
            js::or_n(js::or_n(RANK.at(a.get(k::state)).n() - RANK.at(b.get(k::state)).n(), || b.get(k::margin30).n() - a.get(k::margin30).n()), || {
                if a.get(k::code).lt(b.get(k::code)) {
                    -1.0
                } else {
                    1.0
                }
            })
        })
    })
}

/// THE SIZE WARNING (shown on the customer's card, never priced): what a bigger lot or ten points off would do to what they earn him a month, at
/// their own units a month. A bigger lot is the smallest ordered size at three times their usual or more, at their own place on the band.
pub fn sizeWarn(C: V, p: V, code: V) -> V {
    js::tidy(|| {
        let h = habitOf(C, p, code);
        if !h.t() || !h.get(k::regular).t() {
            return NULL;
        }
        let K_ = cost(C, p);
        let P0 = policy(C, p, TRUE);
        if !K_.t() || false {
            return NULL;
        }
        let d = driftOf(C, p, h.get(k::code));
        let pc = markOf(d);
        let at = move |q: V, k: V| -> V {
            js::tidy(|| {
                let x = pricing::quoteAt(q, K_, P0, k);
                if x.nil() {
                    NULL
                } else {
                    V::num((x.n() - pricing::costTotal(q, K_, P0, UNDEF, UNDEF)) / q.n())
                }
            })
        };
        let now = at(h.get(k::usual), pc);
        if now.nil() {
            return NULL;
        }
        let big = shownSizes(C, p).filter(&|q, _| q.n() >= 3.0 * h.get(k::usual).n() - 1e-9).sort(&|a, b| a.n() - b.n()).nth(0.0);
        let bigU = if !big.nil() { at(big, pc) } else { NULL };
        let off = if pc.is_num() {
            at(h.get(k::usual), V::num(js::max(-1.0, pc.n() - 0.1)))
        } else {
            NULL // ten points off means nothing on a tier
        };
        obj! {
            usual: h.get(k::usual),
            perUnit: now.fix(2),
            units30: h.get(k::units30),
            bigger: if !bigU.nil() { obj! { q: big, perUnit: bigU.fix(2), less30: js::fix((now.n() - bigU.n()) * h.get(k::units30).n(), 2) } } else { NULL },
            tenOff: if !off.nil() { obj! { less30: js::fix((now.n() - off.n()) * h.get(k::units30).n(), 2) } } else { NULL },
        }
    })
}

/// THE WIN-BACK: at his Accept of a lapsed regular's order, a place ten points under their own, never
/// under `winBackFloor`, so the order still earns; a suggestion he takes or leaves, their card never changed
pub fn winBack(C: V, p: V, code: V) -> V {
    js::tidy(|| {
        let H = habitRule(C, p);
        let h = habitOf(C, p, code);
        if !H.t() || !h.t() || !h.get(k::regular).t() || !h.get(k::state).is(s!("lapsed")) || h.get(k::writeOff).t() {
            return NULL;
        }
        let d = driftOf(C, p, h.get(k::code));
        let pc = if d.t() && d.get(k::d).is_num() { d.get(k::d) } else { val!(0.0) };
        let k: f64 = js::max(H.get(k::winBackFloor).n(), js::fix(pc.n() - H.get(k::winBack).n(), 4));
        if k < pc.n() - 1e-9 {
            obj! { from: pc, to: k, since: h.get(k::since), gap: h.get(k::gap) }
        } else {
            NULL
        }
    })
}

/// NEW BUYERS (the plan's "New buyers"): first orders by week over eight weeks, each by its road (an introduction of an associate's, or their own),
/// how many came back, and thin when the newest two weeks each run under half the eight weeks' mean
pub fn newBuyers(C: V, p: V) -> V {
    js::tidy(|| {
        if !habitRule(C, p).t() || !C.get(k::today).t() {
            return NULL;
        }
        let to = todayISO(C);
        let rows = pSales(C.get(k::B), p)
            .filter(&|s, _| pbPriced(s) && !s.get(k::goodwill).t() && !s.get(k::rewardOf).t() && s.get(k::date).t() && s.get(k::qty).n() > 0.0)
            .sort(&|a, b| if a.get(k::date).text().lt(b.get(k::date).text()) { -1.0 } else { 1.0 });
        // came back counts distinct order days up to today (Fable: a two-line first sheet is one day)
        let first = obj! {};
        let days = obj! {};
        rows.filter(&|s, _| s.get(k::date).text().le(to)).for_each(&|s, _| {
            let o = ownerOf(s.get(k::customer)).or(|| s.get(k::customer));
            sets::add(
                ({
                    let (t2, t3) = (days, o);
                    let t4 = days.at(o).or(|| sets::new_set());
                    t2.put(t3, t4);
                    t4
                })
                .on(k::add),
                s.get(k::date).text(),
            );
            if !js::is_in(o, first) {
                first.put(o, s.get(k::date).text());
            }
        });
        let n = obj! {};
        days.keys().for_each(&|o, _| {
            n.put(o, days.at(o).get(k::size));
        });
        let intro = obj! {};
        C.get(k::B).get(k::introductions).or(|| list![]).for_each(&|x, _| {
            if x.t() && x.get(k::customer).t() {
                intro.put(x.get(k::customer), x.get(k::by));
            }
        });
        let weeks = list![];
        {
            let mut i: f64 = 7.0;
            while i >= 0.0 {
                host::turn();
                {
                    let a = addDays(to, -7.0 * (i + 1.0));
                    let b = addDays(to, -7.0 * i);
                    let who = first.keys().filter(&|o, _| first.at(o).ge(a) && first.at(o).lt(b) && !isPartner(C, o));
                    weeks.push(obj! {
                        from: a,
                        to: b,
                        count: who.len(),
                        introduced: who.filter(&|o, _| intro.at(o).t()).len(),
                        back: who.filter(&|o, _| n.at(o).n() > 1.0).len(),
                    });
                }
                i -= 1.0;
            }
        }
        let mean: f64 = weeks.reduce(&|t, w, _| js::add(t, w.get(k::count)), 0.0).n() / weeks.len();
        obj! {
            weeks,
            mean: js::fix(mean, 2),
            thin: if mean > 0.0 { V::bool(weeks.slice(-2.0, f64::INFINITY).every(&|w, _| w.get(k::count).n() < mean / 2.0)) } else { FALSE },
        }
    })
}

/// THE PRICE TEST (5 his answer): at `test.q` alone, from the rule's `from` (a Monday) for `weeks`
/// weeks, `rm` amount up in the even weeks and down in the odd, riding on the day's Median; nought before and after, and while his switch is off
/// THE TEST ENDS where the dynamic Median starts, or after its weeks, whichever is first: one date for every reader of it
pub fn testEnd(C: V, p: V) -> V {
    let R = C.get(k::R).get(k::TIER_RULE).at(p);
    let T = R.and(|| R.get(k::band)).and(|| R.get(k::test));
    if !T.t() || !T.get(k::from).t() {
        return NULL;
    }
    let end = addDays(T.get(k::from), 7.0 * T.get(k::weeks).n());
    let D = dynamicRule(C, p);
    if D.t() && D.get(k::since).text().lt(end) {
        D.get(k::since).text()
    } else {
        end
    }
}

pub fn testOf(C: V, p: V) -> V {
    js::tidy(|| if C.get(k::today).t() { testOn(C, p, todayISO(C)) } else { NULL })
}

/// the price test as it stood on any day
pub fn testOn(C: V, p: V, d: V) -> V {
    let R = C.get(k::R).get(k::TIER_RULE).at(p);
    let T = R.and(|| R.get(k::band)).and(|| R.get(k::test));
    if !T.t() || !T.get(k::from).t() || !d.t() {
        return NULL;
    }
    if d.lt(T.get(k::from)) || d.ge(testEnd(C, p)) {
        return NULL;
    }
    let w: f64 = js::floor((dayAt(d).n() - dayAt(T.get(k::from)).n()) / (7.0 * 86400000.0));
    if w >= T.get(k::weeks).n() {
        return NULL;
    }
    if marketRule(C, p).t() && !switchOn(C, p, d) {
        return NULL;
    }
    obj! {
        q: T.get(k::q).n(),
        rm: if js::rem(w, 2.0) == 0.0 { V::num(T.get(k::rm).n()) } else { V::num(-T.get(k::rm).n()) },
        week: w + 1.0,
        weeks: T.get(k::weeks),
        from: T.get(k::from),
    }
}

/// what the test measured: orders and margin a day at its size, the up weeks against the down weeks
pub fn testReading(C: V, p: V) -> V {
    js::tidy(|| {
        let R = C.get(k::R).get(k::TIER_RULE).at(p);
        let T = R.and(|| R.get(k::band)).and(|| R.get(k::test));
        if !T.t() || !T.get(k::from).t() || !C.get(k::today).t() {
            return NULL;
        }
        let to = todayISO(C);
        let end = testEnd(C, p);
        let q: f64 = T.get(k::q).n();
        let acc = obj! { up: obj! { days: 0.0, orders: 0.0, margin: 0.0 }, down: obj! { days: 0.0, orders: 0.0, margin: 0.0 } };
        let rows = pSales(C.get(k::B), p).filter(&|s, _| {
            pbPriced(s)
                && !s.get(k::goodwill).t()
                && !s.get(k::rewardOf).t()
                && !s.get(k::oneOff).t()
                && s.get(k::date).t()
                && js::abs(s.get(k::qty).n() - q) < 0.009
                && !isPartner(C, s.get(k::customer))
        });
        {
            let mut d = T.get(k::from);
            let mut i: f64 = 0.0;
            while d.lt(to) && d.lt(end) && i < T.get(k::weeks).n() * 7.0 {
                host::turn();
                'turn: {
                    if marketRule(C, p).t() && !switchOn(C, p, d) {
                        break 'turn;
                    }
                    let side = if js::rem(js::floor(i / 7.0), 2.0) == 0.0 { s!("up") } else { s!("down") };
                    let x = acc.at(side);
                    x.set(k::days, x.get(k::days).n() + 1.0);
                    rows.filter(&|s, _| s.get(k::date).text().same(d)).for_each(&|s, _| {
                        x.set(k::orders, x.get(k::orders).n() + 1.0);
                        if s.get(k::cost).is_num() && s.get(k::cost).n().is_finite() {
                            x.set(k::margin, js::add(x.get(k::margin), position::txGoods(s) - s.get(k::cost).n()));
                        }
                    });
                }
                d = addDays(d, 1.0);
                i += 1.0;
            }
        }
        let per = move |x: V| -> V {
            obj! {
                days: x.get(k::days),
                orders: x.get(k::orders),
                ordersDay: if x.get(k::days).t() { V::num(js::fix(x.get(k::orders).n() / x.get(k::days).n(), 2)) } else { NULL },
                marginDay: if x.get(k::days).t() { V::num(js::fix(x.get(k::margin).n() / x.get(k::days).n(), 2)) } else { NULL },
            }
        };
        obj! { q, from: T.get(k::from), weeks: T.get(k::weeks), up: per(acc.get(k::up)), down: per(acc.get(k::down)) }
    })
}

/// THE CALENDAR (marks stand at once, removable): each mark {name, from, to} his on Salt Admin (Counter KV `calendar`, not the
/// book). The lift is the book's units a day inside the mark against the 28 days before it; a name that has passed twice is suggested stock to hold
/// and a move of +5, his tap
pub fn calendarLift(C: V, p: V, marks: V) -> V {
    js::tidy(|| {
        if !C.get(k::today).t() || !marks.is_arr() {
            return list![];
        }
        let to = todayISO(C);
        let rows = pSales(C.get(k::B), p).filter(&|s, _| pbPriced(s) && !s.get(k::goodwill).t() && s.get(k::date).t() && s.get(k::qty).n() > 0.0);
        let units = move |a: V, b: V| -> f64 {
            let _r = js::Region::new();
            rows.filter(&|s, _| s.get(k::date).text().ge(a) && s.get(k::date).text().lt(b)).sum(&|t, s, _| t + s.get(k::qty).n(), 0.0)
        };
        let out = marks
            .filter(&|m, _| m.t() && m.get(k::name).t() && m.get(k::from).t() && m.get(k::to).t() && m.get(k::to).text().ge(m.get(k::from).text()))
            .map(&|m, _| {
                let end = addDays(m.get(k::to), 1.0);
                let n: f64 = js::round((dayAt(end).n() - dayAt(m.get(k::from)).n()) / 86400000.0);
                let passed: bool = end.le(to);
                let before: f64 = units(addDays(m.get(k::from), -28.0), m.get(k::from)) / 28.0;
                let inside = if passed { V::num(units(m.get(k::from), end) / n) } else { NULL };
                obj! {
                    name: m.get(k::name),
                    from: m.get(k::from),
                    to: m.get(k::to),
                    passed,
                    lift: if passed && before > 0.0 { V::num(js::fix(inside.n() / before - 1.0, 3)) } else { NULL },
                    perDay: if inside.nil() { NULL } else { V::num(inside.fix(2)) },
                }
            });
        let byName = obj! {};
        out.filter(&|x, _| !x.get(k::lift).nil()).for_each(&|x, _| {
            ({
                let (t2, t3) = (byName, x.get(k::name));
                let t4 = byName.at(x.get(k::name)).or(|| list![]);
                t2.put(t3, t4);
                t4
            })
            .push(x);
        });
        out.for_each(&|x, _| {
            let past = byName.at(x.get(k::name)).or(|| list![]);
            x.set(k::measured, past.get(k::length));
            if !x.get(k::passed).t() && past.get(k::length).n() >= 2.0 {
                let l = medOf(past.map(&|y, _| y.get(k::lift)));
                let pd: f64 = medOf(past.map(&|y, _| y.get(k::perDay))).n();
                let n: f64 = js::round((dayAt(addDays(x.get(k::to), 1.0)).n() - dayAt(x.get(k::from)).n()) / 86400000.0);
                x.set(k::suggest, obj! { hold: js::fix(pd * n, 1), r#move: if l.n() > 0.0 { val!(0.05) } else { val!(0.0) }, lift: l });
            }
        });
        out
    })
}

/// the board for a book, on its own rungs (its stated prices, or its floor, Set Price and Ceiling); null for a book with no rule. `K` is the cost stack
/// when the caller holds it (figuresOf), else the book's own cost(C,p), made only when there is a rule (R2 (d): the desk handed in its pxCost, a function)
pub fn fiveTiers(C: V, p: V, K_: V) -> V {
    js::tidy(|| {
        let R = C.get(k::R).get(k::TIER_RULE).at(p);
        let sizes = if R.t() {
            R.get(k::rungs)
                .on(k::concat)
                .concat(&[sizesFor(C, p).filter(&|q, _| {
                    let q: f64 = q.n();
                    !R.get(k::rungs).some(&|r, _| js::abs(r.n() - q) < 0.009)
                })])
                .sort(&|a, b| a.n() - b.n())
        } else {
            NULL
        };
        if R.t() {
            pricing::fiveTiers(sizes, K_.or(|| cost(C, p)), policy(C, p, UNDEF))
        } else {
            NULL
        }
    })
}

/// THE CARDS AND THE DRIFT. Whose account a code is, who is a person, who is a partner, and what each customer is quoted.
/// Added to C: B.roster, B.partners, B.tierOf (the held % lifts, TIER_OF), B.prodOrder; R.RULES and R.PROFILE_RULE; and C.memo, the render's cache,
/// which the desk fills (its RENDER_MEMO) and a Worker may leave out (none: made fresh). The cache is the object itself, read and
/// written here as the desk's renderMemo reads and writes it, never a function of the caller's that runs the reader for it.
pub fn viaMemo(C: V, k: V, f: &dyn Fn() -> V) -> V {
    let m = C.get(k::memo);
    if !m.t() {
        return f();
    }
    if js::is_in(k, m) {
        m.at(k)
    } else {
        {
            let (t, t2) = (m, k);
            let t3 = f();
            t.put(t2, t3);
            t3
        }
    }
}

pub fn isResellAcct(id: V) -> bool {
    let _r = js::Region::new();
    id.is_text() && id.slice(-2.0, f64::INFINITY).is(s!("-R"))
}

pub fn ownerOf(id: V) -> V {
    if isResellAcct(id) {
        id.slice(0.0, -2.0)
    } else {
        id // the desk's isBucket has been always false
    }
}

pub fn isPerson(id: V) -> bool {
    id.t()
}

pub fn todayISO(C: V) -> V {
    dates::to_iso(C.get(k::today)).slice(0.0, 10.0)
}

pub fn pbPriced(s: V) -> bool {
    let _r = js::Region::new();
    let st = position::txStat(s).get(k::order);
    if st.is(s!("Pending")) || st.is(s!("Cancelled")) || st.is(s!("Default")) {
        return false;
    }
    if (s.get(k::rebate).t() || s.get(k::goodwill).t()) && !(s.get(k::cash).n0() > 0.009) {
        return false;
    }
    true
}

pub fn isPartner(C: V, code: V) -> bool {
    let _r = js::Region::new();
    C.get(k::B).get(k::partners).on(k::includes).includes(ownerOf(code).or(|| code))
}

pub fn lateOf(C: V, code: V) -> V {
    js::tidy(|| {
        position::lateOffer(
            position::payDelays(C.get(k::B).get(k::sales), ownerOf(code).or(|| code), todayISO(C), C.get(k::R).get(k::RULES)),
            C.get(k::R).get(k::RULES),
        )
    })
}

pub fn buyerProfile(C: V, prod: V, code: V) -> V {
    js::tidy(|| {
        let R = C.get(k::R).get(k::PROFILE_RULE);
        let DAY: f64 = 86400000.0;
        let now: f64 = dates::get_time(C.get(k::today));
        let rows = pSales(C.get(k::B), prod).filter(&|s, _| {
            position::ownsCode(code, s.get(k::customer)) && pbPriced(s) && s.get(k::date).t() && s.get(k::total).n() > 0.0 && s.get(k::qty).n() > 0.0
        });
        if !js::t(rows.len()) {
            return NULL;
        }
        let times = rows.map(&|s, _| V::num(dates::get_time(dates::from(s.get(k::date))))).sort(&|a, b| a.n() - b.n());
        let tenure: f64 = (now - times.nth(0.0).n()) / DAY;
        let sinceLast: f64 = (now - times.nth(times.len() - 1.0).n()) / DAY;
        let perMonth: f64 = rows.len() / (js::max(tenure, R.get(k::spanFloorDays).n()) / 30.44);
        // the drift's volume signal
        let unitsPerMonth: f64 = rows.reduce(&|a, s, _| js::add(a, s.get(k::qty)), 0.0).n() / (js::max(tenure, R.get(k::spanFloorDays).n()) / 30.44);
        let smallShare: f64 = rows.filter(&|s, _| s.get(k::qty).le(js::add(R.get(k::smallUpTo), 0.0001))).len() / rows.len();
        let bigShare: f64 = rows.filter(&|s, _| s.get(k::qty).n() >= R.get(k::bigFrom).n() - 0.0001).len() / rows.len();
        let frequent: bool = perMonth >= R.get(k::frequentPerMonth).n();
        let small: bool = smallShare >= R.get(k::smallShare).n();
        let bigger: bool = bigShare >= R.get(k::biggerShare).n();
        let loyal: bool = rows.len() >= R.get(k::loyalOrders).n() && sinceLast <= R.get(k::loyalWithinDays).n();
        let rare: bool = perMonth < R.get(k::rarePerMonth).n() || sinceLast > R.get(k::rareAfterDays).n();
        let name = if rows.len() == 1.0 {
            s!("one-off")
        } else if small {
            if frequent {
                s!("small and often")
            } else {
                s!("small and rare")
            }
        } else if bigger {
            if frequent {
                s!("large and regular")
            } else {
                s!("rare and large")
            }
        } else if frequent {
            s!("consistent mid")
        } else {
            s!("occasional mid")
        };
        obj! {
            name,
            orders: rows.len(),
            tenureDays: js::round(tenure),
            sinceLastDays: js::round(sinceLast),
            perMonth: js::fix(perMonth, 2),
            unitsPerMonth: js::fix(unitsPerMonth, 2),
            smallShare: js::fix(smallShare, 2),
            bigShare: js::fix(bigShare, 2),
            frequent,
            small,
            bigger,
            loyal,
            rare,
        }
    })
}

pub fn driftBook(C: V, p: V) -> bool {
    let R = C.get(k::R).get(k::TIER_RULE).at(p);
    R.t() && R.get(k::drift).t()
}

/// a book that takes Their %, a Set Price or a stated board carrying `pct` (the engine's pctBook)
pub fn pctBook(C: V, p: V) -> bool {
    pricing::pctBook(C.get(k::R).get(k::TIER_RULE).at(p))
}

pub fn driftSignals(C: V, prod: V, code: V) -> V {
    js::tidy(|| {
        let who = ownerOf(code).or(|| code);
        let pf = buyerProfile(C, prod, who);
        let RU = C.get(k::R).get(k::RULES);
        let dl = position::payDelays(C.get(k::B).get(k::sales), who, todayISO(C), RU);
        let settled = dl.filter(&|x, _| !x.get(k::open).t());
        let open = dl.filter(&|x, _| x.get(k::open).t());
        let lt = lateOf(C, who);
        let wo: f64 = C.get(k::B).get(k::sales).filter(&|s, _| position::ownsCode(who, s.get(k::customer))).sum(&|a, s, _| a + position::txWrittenOff(s), 0.0);
        obj! {
            settled: settled.len(),
            onTime: settled.filter(&|x, _| x.get(k::days).le(RU.get(k::holdDays))).len(),
            perMonth: if pf.t() { pf.get(k::perMonth) } else { val!(0.0) },
            unitsPerMonth: if pf.t() { pf.get(k::unitsPerMonth) } else { val!(0.0) },
            orders: if pf.t() { pf.get(k::orders) } else { val!(0.0) },
            sinceLastDays: if pf.t() { pf.get(k::sinceLastDays) } else { NULL },
            late: lt.get(k::on).t(),
            lateLong: lt.get(k::on).t() && lt.get(k::why).is(s!("long")),
            writtenOff: js::fix(wo, 2),
            overdueDays: open.sum(&|m, x, _| js::max(m, x.get(k::days).n() - RU.get(k::holdDays).n()), 0.0),
        }
    })
}

/// HIS DECISION: THE FIGURE THAT PRICES IS THE % LIFT HE HOLDS, OR NOUGHT. `d` is that figure (-0.3 to +0.3) and nothing automatic reaches it:
/// `auto`, `G` and `B` are the record's reading (autoDrift) kept for the card, and the suggestion is suggestOf below.
pub fn driftOfNow(C: V, p: V, code: V) -> V {
    js::tidy(|| {
        let R = C.get(k::R).get(k::TIER_RULE).at(p);
        if !pricing::pctBook(R) {
            return NULL;
        }
        // the held figure is judged on this book's own range (read as it stands, the switch's carry-over booked and gone)
        let who = ownerOf(code).or(|| code);
        let h = C.get(k::B).get(k::tierOf).at(who).or(|| obj! {}).at(p);
        let tier = pricing::tierAt(R, h);
        let hand = pricing::markPct(h, R); // a tier he placed them on reads as its own %, and `tier` names it
        let sig = driftSignals(C, p, who);
        let a = pricing::autoDrift(sig, R.get(k::auto));
        objects::merge(&[
            a,
            obj! { auto: a.get(k::d), hand, d: if !hand.nil() { hand } else { val!(0.0) }, sig },
            if tier.t() { obj! { tier: tier.get(k::k) } } else { obj! {} },
        ])
    })
}

/// what the price is struck on: the tier where he placed them on one, so the guard between the tiers holds, else their %
pub fn markOf(dr: V) -> V {
    if dr.t() {
        dr.get(k::tier).or(|| dr.get(k::d))
    } else {
        val!(0.0)
    }
}

pub fn driftOf(C: V, p: V, code: V) -> V {
    js::tidy(|| viaMemo(C, cat!["drift|", ownerOf(code).or(|| code), "|", p], &|| js::tidy(|| driftOfNow(C, p, code))))
}

/// THE SUGGESTED % LIFT: the engine's suggestPct over the record's signals and the rate each of the customer's
/// last S.recent salt sales paid over the Set Price rate at that sale's size (today's Set Price, the cost being today's). Prices nothing.
pub fn suggestOf(C: V, p: V, code: V) -> V {
    js::tidy(|| {
        let R = C.get(k::R).get(k::TIER_RULE).at(p);
        // a customer on a tier is suggested no %
        if !R.t() || !R.get(k::drift).t() || driftOf(C, p, code).or(|| obj! {}).get(k::tier).t() {
            return NULL;
        }
        viaMemo(C, cat!["suggest|", ownerOf(code).or(|| code), "|", p], &|| {
            js::tidy(|| {
                let who = ownerOf(code).or(|| code);
                let S = R.get(k::suggest).or(|| obj! {});
                let K_ = cost(C, p);
                // the plain Median, his points in, the day's move out
                let P = policy(C, p, TRUE);
                // a sale he let stand outside the band as a one-off (row.oneOff) is left out of the evidence
                // a sale at the price test's size inside its weeks paid the test, not their place, so the evidence leaves it out
                let T = if R.get(k::band).t() && R.get(k::test).t() && R.get(k::test).get(k::from).t() { R.get(k::test) } else { NULL };
                let tEnd = if T.t() { testEnd(C, p) } else { NULL };
                let inTest = move |x: V| -> V {
                    T.and(|| js::abs(x.get(k::qty).n() - T.get(k::q).n()) < 0.009)
                        .and(|| x.get(k::date).text().ge(T.get(k::from)))
                        .and(|| x.get(k::date).text().lt(tEnd))
                };
                let rows = pSales(C.get(k::B), p)
                    .filter(&|x, _| {
                        position::ownsCode(who, x.get(k::customer))
                            && pbPriced(x)
                            && !x.get(k::oneOff).t()
                            && x.get(k::date).t()
                            && x.get(k::total).n() > 0.0
                            && x.get(k::qty).n() > 0.0
                            && !inTest(x).t()
                    })
                    .sort(&|a, b| {
                        if a.get(k::date).lt(b.get(k::date)) {
                            -1.0
                        } else if a.get(k::date).gt(b.get(k::date)) {
                            1.0
                        } else {
                            0.0
                        }
                    })
                    .slice(-js::or_n(S.get(k::recent).n(), || 5.0), f64::INFINITY);
                // each sale against its own day's Set Price and band, so a sale that paid the dynamic Median's scale reads at its place
                let ratios = rows
                    .map(&|x, _| {
                        let set: f64 = pricing::quoteAt(x.get(k::qty), K_, policyOnDay(C, p, P, x.get(k::date).text()), val!(0.0)).n();
                        if set > 0.0 {
                            V::num(position::txGoods(x) / x.get(k::qty).n() / (set / x.get(k::qty).n()))
                        } else {
                            NULL
                        }
                    })
                    .filter(&|v, _| !v.nil());
                // on a band each of those sales is also placed on it at its own size (the engine's bandPct between today's -100% post, Median and
                // Ceiling; the -100% post is the low curve on his three curves, else the Floor)
                let places = if R.get(k::band).t() {
                    rows.map(&|x, _| {
                        let w = pricing::driftAt(x.get(k::qty), K_, policyOnDay(C, p, P, x.get(k::date).text()), val!(0.0));
                        if w.t() && w.get(k::set).n() > 0.0 {
                            V::num(pricing::bandPct(
                                V::num(position::txGoods(x)),
                                if !w.get(k::low).nil() { w.get(k::low) } else { w.get(k::floor) },
                                w.get(k::set),
                                w.get(k::ceiling),
                            ))
                        } else {
                            NULL
                        }
                    })
                    .filter(&|v, _| !v.nil())
                } else {
                    NULL
                };
                pricing::suggestPct(
                    driftSignals(C, p, who),
                    ratios,
                    S,
                    R.get(k::auto),
                    objects::merge(&[pricing::liftRange(R), if places.t() { obj! { places } } else { obj! {} }]),
                )
            })
        })
    })
}

/// ============ HIS WORD: ALIGN THEIR % TO THE LAST PURCHASE ("Then, align their % back into each Customers"; his pick of
/// the plan the same day, "Build both as planned") ============
/// A customer's reading is the place on the band that gives what they paid for their newest normally priced order, at that order's size, on his
/// points as they stand today, at the level of the order's own day (levelOn). Nothing here sets a %: Salt Admin lists the readings, he ticks
/// customers, and one tierset entry he approves carries them (src/maker-inputs.js makerAlign).
/// the level a day stood at: from the dynamic's since that day's scale; before it, from the market's since, that day's move and that day's price
/// test; before both, none. One walk to the dynamic's eve serves every day before it.
pub fn levelOn(C: V, p: V, t: V) -> V {
    js::tidy(|| {
        viaMemo(C, cat!["level|", p, "|", t], &|| {
            js::tidy(|| {
                if dynamicOn(C, p, t) {
                    return obj! { dynamic: obj! { f: dynamicOf(C, p, t).get(k::f) } };
                }
                let D = dynamicRule(C, p);
                let end = if D.t() {
                    addDays(D.get(k::since), -1.0)
                } else if C.get(k::today).t() {
                    todayISO(C)
                } else {
                    t
                };
                let w = if marketRule(C, p).t() { viaMemo(C, cat!["walkTo|", p, "|", end], &|| js::tidy(|| marketWalk(C, p, end, UNDEF))) } else { NULL };
                let e = w.and(|| w.get(k::log).or(|| list![]).filter(&|x, _| x.get(k::day).same(t)).nth(0.0));
                let k = if e.t() && e.get(k::on).t() && js::abs(e.get(k::k).n()) > 1e-9 { e.get(k::k) } else { NULL };
                let tt = testOn(C, p, t);
                objects::merge(&[
                    if !k.nil() { obj! { market: k } } else { obj! {} },
                    if tt.t() { obj! { test: obj! { q: tt.get(k::q), rm: tt.get(k::rm) } } } else { obj! {} },
                ])
            })
        })
    })
}

/// ONE CUSTOMER'S READING, null for a partner, a customer with no such order and a book with no align rule. `fits` is the run of whole % that give the paid
/// price, its two ends, and `to` the % offered: their own where it is in the run, else the nearest in it, a multiple of 5 where the run holds one. `state`:
/// 'keep' (their % gives it already, or the % offered stands a point from it), 'move', 'none' (no % gives it: paid under the band's lowest, over its Ceiling,
/// or a sum that falls between two steps of the %), and 'look', where the order's own stamps say the day cannot be read back, so nothing is offered: `why`
/// 'median' when the Median stamped on the order (medRM) is not the day's on his points as they stood that day or as it began; 'card' when they paid the card
/// stamped on the order (listRM) and their % today does not give that card on the day's own curve, so either their % is newer than the order or the day does
/// not rebuild. `old` marks an order dated before the rule's `from`, his reset of every Their %.
pub fn alignOf(C: V, p: V, code: V) -> V {
    js::tidy(|| {
        let R = C.get(k::R).get(k::TIER_RULE).at(p);
        let A = R.and(|| R.get(k::band)).and(|| R.get(k::align));
        if !A.t() || !A.get(k::from).t() || !pricing::pctBook(R) {
            return NULL;
        }
        let who = ownerOf(code).or(|| code);
        viaMemo(C, cat!["align|", who, "|", p], &|| {
            js::tidy(|| {
                // a customer on a tier is not read back to a %
                if isPartner(C, who) || driftOf(C, p, who).or(|| obj! {}).get(k::tier).t() {
                    return NULL;
                }
                // the evidence is suggestOf's: a booked order priced the normal way, a one-off he let stand outside the band left out; the newest by its date,
                // the later row of a day. One more is left out here (Fable's review L2): a sale a reward covered (coverUnits), which paid a lower margin he
                // marked for that sale alone, never their place
                let s = arrays::pop(
                    pSales(C.get(k::B), p)
                        .filter(&|x, _| {
                            position::ownsCode(who, x.get(k::customer))
                                && pbPriced(x)
                                && !x.get(k::oneOff).t()
                                && !(x.get(k::coverUnits).n() > 0.0)
                                && x.get(k::date).t()
                                && x.get(k::total).n() > 0.0
                                && x.get(k::qty).n() > 0.0
                        })
                        .sort(&|a, b| {
                            if a.get(k::date).lt(b.get(k::date)) {
                                -1.0
                            } else if a.get(k::date).gt(b.get(k::date)) {
                                1.0
                            } else {
                                0.0
                            }
                        }),
                );
                if !s.t() {
                    return NULL;
                }
                let d = s.get(k::date).text();
                let q: f64 = s.get(k::qty).n();
                let paid: f64 = position::txGoods(s);
                let K_ = cost(C, p);
                let P = policy(C, p, TRUE);
                let L = levelOn(C, p, d);
                let g = pricing::liftRange(R);
                let dr = driftOf(C, p, who);
                let cur: f64 = js::round((if dr.t() && dr.get(k::d).is_num() && dr.get(k::d).n().is_finite() { dr.get(k::d).n() } else { 0.0 }) * 100.0);
                let quote = move |Pol: V, i: f64| -> V {
                    js::tidy(|| {
                        let v = pricing::quoteAt(V::num(q), K_, Pol, V::num(i / 100.0));
                        if !v.nil() && v.n().is_finite() {
                            v
                        } else {
                            NULL
                        }
                    })
                };
                let gives = move |Pol: V, i: f64| -> bool {
                    let _r = js::Region::new();
                    let v = quote(Pol, i);
                    !v.nil() && js::abs(v.n() - paid) < 0.01
                };
                // a quote never falls as the % rises (test/align.mjs A2 holds it across the band), so the run is found by halving, about sixteen quotes a
                // customer where a walk of the whole band took 201: the first % that reaches the paid price, and the first % past it
                let Pt = objects::merge(&[P, L]);
                let lo0: f64 = js::round(g.get(k::min).n() * 100.0);
                let hi0: f64 = js::round(g.get(k::max).n() * 100.0);
                let firstAt = move |ok: &dyn Fn(V) -> bool| -> f64 {
                    let mut a: f64 = lo0;
                    let mut b: f64 = hi0 + 1.0;
                    while a < b {
                        host::turn();
                        let m: f64 = js::floor((a + b) / 2.0);
                        let v = quote(Pt, m);
                        if !v.nil() && ok(v) {
                            b = m;
                        } else {
                            a = m + 1.0;
                        }
                    }
                    a
                };
                let from: f64 = firstAt(&|v| v.n() > paid - 0.01);
                let past: f64 = firstAt(&|v| v.n() >= paid + 0.01);
                let fits = if from < past { list![from, past - 1.0] } else { NULL };
                let inFit: bool = fits.t() && cur >= fits.nth(0.0).n() && cur <= fits.nth(1.0).n();
                let f0: f64 = if fits.t() { js::ceil(fits.nth(0.0).n() / 5.0) * 5.0 + 0.0 } else { 0.0 };
                let f1: f64 = if fits.t() { js::floor(fits.nth(1.0).n() / 5.0) * 5.0 + 0.0 } else { 0.0 };
                let to = if !fits.t() {
                    NULL
                } else if inFit {
                    V::num(cur)
                } else if cur < fits.nth(0.0).n() {
                    if f0 <= f1 {
                        V::num(f0)
                    } else {
                        fits.nth(0.0)
                    }
                } else if f0 <= f1 {
                    V::num(f1)
                } else {
                    fits.nth(1.0)
                };
                // the order's own stamps, where it carries them at this size: the Median then (medRM) and their card then (listRM), the drafter's
                let stamp = move |v: f64, sq: f64| -> V {
                    if v > 0.0 && v.is_finite() && js::abs(sq - q) <= 0.0004 {
                        V::num(v)
                    } else {
                        NULL
                    }
                };
                let med = stamp(s.get(k::medRM).n(), s.get(k::medQty).n());
                let list = stamp(s.get(k::listRM).n(), if s.get(k::listQty).n() > 0.0 { s.get(k::listQty).n() } else { q });
                // the day's own curves: his points as of the day, and as the day began (the same curve where no point is dated the day itself)
                let own = list![FALSE, TRUE].map(&|b, _| objects::merge(&[P, obj! { tierRule: ruleOn(C, p, d, b) }, L]));
                let setAt = move |Pol: V| -> V {
                    js::tidy(|| {
                        let w = pricing::driftAt(V::num(q), K_, Pol, val!(0.0));
                        if w.t() {
                            w.get(k::set)
                        } else {
                            NULL
                        }
                    })
                };
                let then = if med.nil() { own.nth(0.0) } else { own.filter(&|Pol, _| js::abs(setAt(Pol).n() - med.n()) < 0.01).nth(0.0).or(|| NULL) };
                let paidCard: bool = !list.nil() && js::abs(list.n() - paid) < 0.01;
                // kept where the % offered stands a point from theirs: a move of one point is no entry worth his Approve. It is measured to the % offered,
                // never to the run's near end (Fable's review L1 asked which): beside a run that holds a multiple of 5 further in, a customer a point outside
                // it is offered that multiple, a move that makes their % give what they paid
                let state = if !fits.t() {
                    s!("none")
                } else if inFit || js::abs(to.n() - cur) <= 1.0 {
                    s!("keep")
                } else if !then.t() || paidCard && !gives(then, cur) {
                    s!("look")
                } else {
                    s!("move")
                };
                objects::assign_all(
                    obj! { state, cur, to, fits, rid: s.get(k::rid).or(|| NULL), date: d, qty: q, paid: js::fix(paid, 2), old: d.lt(A.get(k::from).text()) },
                    &[
                        if !list.nil() { obj! { list } } else { obj! {} },
                        if state.is(s!("look")) { obj! { why: if !then.t() { s!("median") } else { s!("card") } } } else { obj! {} },
                        if !s.get(k::customer).same(who) { obj! { on: s.get(k::customer) } } else { obj! {} },
                    ],
                )
            })
        })
    })
}

/// every customer's reading on a book that aligns, by code; null on any other book
pub fn alignMap(C: V, p: V, ids: V) -> V {
    js::tidy(|| {
        let R = C.get(k::R).get(k::TIER_RULE).at(p);
        if !R.t() || !R.get(k::band).t() || !R.get(k::align).t() || !R.get(k::align).get(k::from).t() || !pricing::pctBook(R) {
            return NULL;
        }
        let out = obj! {};
        ids.or(|| tierCustomers(C)).for_each(&|id, _| {
            let a = alignOf(C, p, id);
            if a.t() {
                out.put(id, a);
            }
        });
        out
    })
}

pub fn tierCustomers(C: V) -> V {
    js::tidy(|| {
        let rev = obj! {};
        // a reward unit (rewardOf) is not revenue, so it moves no customer up the list the cards are drawn in
        C.get(k::B).get(k::sales).for_each(&|s, _| {
            let o = ownerOf(s.get(k::customer));
            if !o.t() || !isPerson(o) || s.get(k::rewardOf).t() || !(s.get(k::total).n() > 0.0) || position::txStat(s).get(k::order).is(s!("Cancelled")) {
                return;
            }
            rev.put(o, js::add(rev.at(o).or(|| 0.0), s.get(k::total)));
        });
        // a supplier is carded too, so Order for them prices salt for it
        let rest = {
            let t = C.get(k::B).get(k::roster).map(&|a0, _| ownerOf(a0));
            t.filter(&|id, i| {
                let a = t;
                a.index_of(id) == i && isPerson(id) && !js::is_in(id, rev)
            })
        };
        rev.keys().sort(&|a, b| rev.at(b).n() - rev.at(a).n()).concat(&[rest])
    })
}

pub fn cost(C: V, p: V) -> V {
    js::tidy(|| {
        let o = C.get(k::over).or(|| obj! { cost: NULL, shrink: NULL });
        viaMemo(C, cat!["pxCost|", p, "|", o.get(k::cost), "|", o.get(k::shrink)], &|| js::tidy(|| pricing::costStack(inputs(C, p))))
    })
}

/// a named customer's price at any size: a partner his own schedule, never under COGS; a stated board the board; a drift book the Set Price moved by their
/// drift
pub fn cardQuote(C: V, p: V, code: V, q: V) -> V {
    js::tidy(|| {
        if !(q.n() > 0.0) {
            return NULL;
        }
        let o = C.get(k::over).or(|| obj! { cost: NULL, shrink: NULL });
        let K_ = cost(C, p);
        // the policy's rule is his points over the rule's, and it carries the day's move
        let P = policy(C, p, UNDEF);
        // a partner pays his schedule, never under COGS (the engine's partnerTotal); the Floor before
        if isPartner(C, code) {
            return pricing::quoteAt(q, K_, P, s!("partner"));
        }
        let row = viaMemo(C, cat!["tierAt|", p, "|", q, "|", o.get(k::cost), "|", o.get(k::shrink)], &|| js::tidy(|| pricing::fiveTierAt(q, K_, P)));
        if row.t() && row.get(k::fixed).t() {
            let dr = if pctBook(C, p) { driftOf(C, p, code) } else { NULL };
            return pricing::quoteAt(q, K_, P, markOf(dr));
        }
        if row.t() && row.get(k::drift).t() {
            let dr = driftOf(C, p, code);
            return pricing::quoteAt(q, K_, P, markOf(dr));
        }
        NULL
    })
}

/// a partner's order for a friend at any size, the middle price: quoteAt at nought, the Median Price on a drift book and
/// the board's own price on a stated board (the pricing engine's friendAt reads the same off the snapshot)
pub fn friendQuote(C: V, p: V, q: V) -> V {
    js::tidy(|| {
        if !(q.n() > 0.0) {
            return NULL;
        }
        let v = pricing::quoteAt(q, cost(C, p), policy(C, p, UNDEF), val!(0.0));
        if !v.nil() && v.n().is_finite() && v.n() > 0.0 {
            v
        } else {
            NULL
        }
    })
}

/// a book's moved figures, the Worker's road: the walk is made here, and nothing else is read
pub fn ctxFor(B: V, R: V, prod: V, today: V, over: V) -> V {
    js::tidy(|| {
        // S5b: B.memo, when a caller gives one (book_inputs.rs), is the render's cache of the page
        let C0 = obj! { B, R, today, over, memo: B.get(k::memo), W: obj! { buyUnits: 0.0, selfUse: 0.0, wavgBuy: 0.0, stockCost: NULL } };
        obj! { ..C0, W: position::walk(posInputs(C0, prod)) }
    })
}

pub fn figuresOf(C: V, prod: V) -> V {
    js::tidy(|| {
        let W = C.get(k::W);
        let cost = pricing::costStack(inputs(C, prod));
        let P = policy(C, prod, UNDEF);
        let sizes = sizesFor(C, prod);
        let floors = obj! {};
        sizes.for_each(&|q, _| {
            floors.put(q, obj! { floor: pricing::floorTotal(q, cost, P, UNDEF, UNDEF) });
        });
        obj! {
            stockCost: W.get(k::stockCost),
            replCost: replCost(C, prod),
            inputs: obj! { cost: inputs(C, prod), policy: P },
            sizes,
            floors,
            rungs: shSizes(C, prod),
            ladder: fiveTiers(C, prod, cost),
        }
    })
}

pub fn figures(B: V, R: V, prod: V, today: V, over: V) -> V {
    js::tidy(|| {
        let over = over.given(|| NULL);
        figuresOf(ctxFor(B, R, prod, today, over), prod)
    })
}

/// the snapshot's pricing part for every book, as tools/book.mjs pricingSnapshot() reads it off the page: figures to four places,
/// the ladder as the price list carries it, every customer's card at the shown sizes, and on a drift book each one's drift
pub fn pricing(B: V, R: V, today: V, over: V) -> V {
    js::tidy(|| {
        let over = over.given(|| NULL);
        let r4 = move |v: V| -> V {
            if v.is_num() && v.finite() {
                V::num(v.fix(4))
            } else {
                NULL
            }
        };
        let out = obj! {};
        for p in B.get(k::prodOrder).iter() {
            let C = ctxFor(B, R, p, today, over);
            let f = figuresOf(C, p);
            let ids = tierCustomers(C);
            let floors = obj! {};
            f.get(k::floors).keys().for_each(&|q, _| {
                floors.put(q, obj! { floor: r4(f.get(k::floors).at(q).get(k::floor)) });
            });
            let cards = obj! {};
            ids.for_each(&|id, _| {
                let r = list![];
                shownSizes(C, p).for_each(&|q, _| {
                    let x = cardQuote(C, p, id, q);
                    if !x.nil() && x.n().is_finite() {
                        r.push(list![q, x]);
                    }
                });
                if js::t(r.len()) {
                    cards.put(id, r);
                }
            });
            let mut lift = NULL;
            let mut suggest = NULL;
            if pctBook(C, p) {
                lift = obj! {};
                suggest = if driftBook(C, p) { obj! {} } else { NULL };
                ids.for_each(&|id, _| {
                    if isPartner(C, id) {
                        lift.put(id, s!("partner"));
                        return;
                    }
                    let d = driftOf(C, p, id);
                    if d.t() && d.get(k::d).is_num() && d.get(k::d).n().is_finite() {
                        lift.put(id, markOf(d));
                    }
                    let g = suggestOf(C, p, id);
                    if g.t() && suggest.t() {
                        suggest.put(id, obj! { pct: g.get(k::pct), why: pricing::suggestWhy(g).join(s!(", ")) });
                    }
                });
            }
            out.put(
                p,
                objects::assign_all(
                    obj! {
                        stockCost: r4(f.get(k::stockCost)),
                        replCost: r4(f.get(k::replCost)),
                        floors,
                        inputs: f.get(k::inputs),
                        sizes: f.get(k::sizes),
                        rungs: f.get(k::rungs),
                        ladder: f.get(k::ladder).or(|| list![]).map(&|r, _| {
                            objects::assign_all(
                                obj! { q: r.get(k::q), prices: r.get(k::prices), fixed: r.get(k::fixed).t() },
                                &[if r.get(k::drift).t() { obj! { drift: TRUE } } else { obj! {} }],
                            )
                        }),
                        cards,
                        partners: B.get(k::partners).slice(0.0, f64::INFINITY),
                    },
                    &[
                        if lift.t() { obj! { lift, suggest } } else { obj! {} },
                        funcs::new(Box::new(move |a: &[V]| -> V {
                            let m = js::arg(a, 0);
                            // the day's market move, its reason and his switch, for the drafter, Salt Admin and the price list's reader
                            // from its since the day's 1 unit and the scale every size takes ride with it, for Salt Admin
                            if m.t() {
                                obj! {
                                    market: objects::assign_all(
                                        obj! {
                                            day: m.get(k::day),
                                            k: m.get(k::k),
                                            on: if m.get(k::on) != FALSE { V::bool(!m.get(k::before).t()) } else { FALSE },
                                            why: marketWhy(m),
                                        },
                                        &[if m.get(k::dynamic).t() { obj! { dynamic: dynamicSaid(m.get(k::dynamic)) } } else { obj! {} }],
                                    ),
                                }
                            } else {
                                obj! {}
                            }
                        }))
                        .call(&[marketOf(C, p)]),
                        funcs::new(Box::new(move |a: &[V]| -> V {
                            let hs = js::arg(a, 0);
                            // every regular's habit (the price band's version 3), for Accept's win-back and the publish's reminder; nothing prices from it
                            if hs.get(k::length).t() {
                                obj! { habits: habitMap(hs, C, p) }
                            } else {
                                obj! {}
                            }
                        }))
                        .call(&[habits(C, p)]),
                        funcs::new(Box::new(move |a: &[V]| -> V {
                            let al = js::arg(a, 0);
                            // each customer's reading off their newest order, for Salt Admin's list; nothing prices from it
                            if al.t() {
                                obj! { align: al }
                            } else {
                                obj! {}
                            }
                        }))
                        .call(&[alignMap(C, p, ids)]),
                        funcs::new(Box::new(move |a: &[V]| -> V {
                            let t = js::arg(a, 0);
                            // the day's price test, said beside the market move wherever a reader prints it (Fable)
                            if t.t() {
                                obj! { test: obj! { q: t.get(k::q), rm: t.get(k::rm), week: t.get(k::week), weeks: t.get(k::weeks), from: t.get(k::from) } }
                            } else {
                                obj! {}
                            }
                        }))
                        .call(&[testOf(C, p)]),
                        funcs::new(Box::new(move |a: &[V]| -> V {
                            let nb = js::arg(a, 0);
                            // and the new-buyer line, eight weeks by road
                            if nb.t() {
                                obj! { buyers: nb }
                            } else {
                                obj! {}
                            }
                        }))
                        .call(&[newBuyers(C, p)]),
                    ],
                ),
            );
        }
        out
    })
}

/// What the module works out once, when the engine starts.
pub fn start() {}
