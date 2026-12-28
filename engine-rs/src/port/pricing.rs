//! pricing: engine/pricing.mjs, written in Rust by tools/rustgen.mjs. Edit the JavaScript, then `node tools/rustgen.mjs --sync`.

use crate::rt::{self as js, words::k, EMPTY, FALSE, NAN, NULL, TRUE, UNDEF, V};
use crate::{key, s};
use std::cell::Cell;

/* ============ THE COST STACK ============
   What a unit costs to put in front of a customer, in four components, each tagged for IAS 2.
   1. replacement: the TRAILING 30-DAY QUANTITY-WEIGHTED AVERAGE purchase rate, per book,
      handed in as I.repl (the desk's pxInputs computes it; pxRecentBuyRate over lots received
      in the window, falling back to the most recent lot's rate when nothing was bought in 30
      days, never undefined). An average, so a single cheap lot does not drop the whole board
      the day it lands and a single costly one does not spike it; what it costs is that the
      board can sit under the latest lot for up to a month after a genuine rise. The latest
      lot's rate is the fallback when no I.repl is supplied, so the stack cannot go undefined;
   2. freight, spread over the AVERAGE lot this book has received rather than over whichever
      one arrived last: a trip is a recurring cost and the lots keep coming. Pinned to the last
      purchase, one 30-unit buy after two 50-unit ones moves oil's freight from 1.20 to 2.00 a
      unit, and every oil floor with it. The mean settles as the book grows; the latest lot is
      the fallback while a product has no history to average;
   3. the leak: the units that never reach a paying customer divide the cost rather than add to
      it, and SHRINK_ATTRIB says how much of the leak the price carries;
   4. delivery, a per-ORDER cost divided by what an average order actually carries, and
      weighted by the share of orders that are DELIVERED at all: four in five customers come
      and collect, so the blended figure in eff is a fifth of one delivery. delPerOrder stays
      the FULL cost of one delivery, because that is what a delivered order has to carry.
   THE LOCKED PATH COMES FIRST. When the board is frozen on the current lot the snapshot is
   returned verbatim and nothing below runs; a simulator override bypasses the lock because
   testing a hypothetical lot is the one time a fresh number is wanted. The lock is OFF
   (the cost moves live) and the path is kept so the desk can freeze again. */
pub fn costStack(I: V) -> V {
    let LK: V = js::or(I.get(k::lockState), || js::objects::lit(&[k::state, k::lock, k::days], &[s!("none"), NULL, NULL]));
    let LKb: V = js::or(I.get(k::lockBase), || NULL);
    let pxOver: V = js::or(I.get(k::over), || js::objects::lit(&[k::cost, k::shrink], &[NULL, NULL]));
    let SHRINK_ATTRIB: V = I.get(k::attrib);
    let COST_BASIS: V = I.get(k::costBasis);
    if ((I.get(k::lockOn).t() && LK.get(k::state).is(s!("locked"))) && pxOver.get(k::cost).nil()) && pxOver.get(k::shrink).nil() {
        let L: V = LK.get(k::lock);
        return js::objects::lit(&[k::repl, k::lot, k::freight, k::landed, k::inventoriable, k::shrink, k::shrinkRaw, k::attrib, k::sampleLoad, k::txn, k::avgDel, k::delN, k::lotQty, k::lotDate, k::absorbed, k::eff, k::effEx, k::delPerOrder, k::locked, k::lockedOn, k::lockAge], &[V::num(js::fix(js::figure(L.get(k::lot).get(k::rate), k::toFixed), 2)), L.get(k::lot).get(k::rate), L.get(k::freight), L.get(k::landed), L.get(k::landed), L.get(k::shrink), L.get(k::shrinkRaw), SHRINK_ATTRIB, L.get(k::sampleLoad), L.get(k::txn), L.get(k::avgDel), L.get(k::delN), L.get(k::lot).get(k::qty), L.get(k::lot).get(k::date), L.get(k::absorbed), L.get(k::eff), V::num(js::fix(L.get(k::landed).n() / js::max(0.01, 1.0 - L.get(k::shrink).n()), 6)), COST_BASIS.get(k::txnPerDelivery).get(k::rm), TRUE, L.get(k::lockedOn), LK.get(k::days)]);
    }
    /* 1. WHAT THE GOODS COST. Round 5: the trailing average where the desk supplies one
         (I.repl), else the rate on the latest lot, else the highest live quote. */
    let L: V = I.get(k::lot);
    /* HIS SETTLED RULE: COGS IS THE LATEST PURCHASE, on every book (COST_RULE kind `latestCogs`). I.latest is
         the position engine's latestCogs over the book's lots: the latest landed lot's quote plus its trip freight, over its
         units. It replaces the trailing rate and the averaged freight below, and the leak and the delivery share come out of
         the pricing basis (step 6). A book with no landed lot falls through to the roads below, with no leak either way. */
    let LC: V = if ((I.get(k::costRule).t() && I.get(k::costRule).get(k::kind).is(s!("latestCogs"))) && I.get(k::latest).t()) && (I.get(k::latest).get(k::units).n() > 0.0) { I.get(k::latest) } else { NULL };
    let lot: V = if !pxOver.get(k::cost).nil() { V::num(pxOver.get(k::cost).n()) } else { if LC.t() { V::num(LC.get(k::quote).n() / LC.get(k::units).n()) } else { if !I.get(k::repl).nil() { V::num(I.get(k::repl).n()) } else { if L.t() { L.get(k::rate) } else { I.get(k::quoteRate) } } } };
    /* 2. GETTING THEM HERE. Spread over the AVERAGE lot received, not the latest one.
         lotQty stays the latest lot because the rest of the stack reports on the lot in hand;
         only the freight divisor moves to the mean. A product with no averaged history falls
         back to the lot, so nothing is undefined on the first purchase of a new book. */
    let lotQty: V = if !pxOver.get(k::cost).nil() && L.t() { L.get(k::qty) } else { if L.t() { L.get(k::qty) } else { NULL } };
    let freightQty: V = if I.get(k::meanLot).n() > 0.0 { I.get(k::meanLot) } else { lotQty };
    /* AND THE LOCK SWITCH IS OBEYED HERE. lockBase is populated whether the lock is on or off, so
         LKb is truthy on both books: this line and the delivery one below must guard on I.lockOn,
         as the leak two steps down does. Guarded only on `LKb && an override`, any probe that sets
         a cost silently takes the lock's FROZEN freight and delivery while the leak stays live,
         with the lock switched OFF. */
    /* freight is TYPED ON EACH LOT. I.freightRate is the desk's
         reading of those figures per unit over the same window as the replacement rate, and it wins;
         the stated trip cost over the average lot is the fallback for a book with no typed freight. */
    let freight: V = if LC.t() { V::num(js::or0(LC.get(k::freight).n()) / LC.get(k::units).n()) } else { if (I.get(k::lockOn).t() && LKb.t()) && !pxOver.get(k::cost).nil() { LKb.get(k::freight) } else { if !I.get(k::freightRate).nil() { V::num(I.get(k::freightRate).n()) } else { if freightQty.t() { V::num(COST_BASIS.get(k::freightPerTrip).get(k::rm).n() / freightQty.n()) } else { V::num(0.0) } } } };
    let landed: V = js::add(lot, freight);
    /* 3. THE UNITS THAT NEVER REACH A PAYING CUSTOMER. It divides rather than adds: losing 8% of
         what you buy means the 92% that sells has to return the cost of 100%. When a lock exists and
         only the cost is being probed, the leak is held at the locked figure; off the locked
         path it reads live. */
    let raw: V = if !pxOver.get(k::shrink).nil() { V::num(pxOver.get(k::shrink).n() / 100.0) } else { if I.get(k::lockOn).t() && LKb.t() { LKb.get(k::shrinkRaw) } else { I.get(k::shrinkRate) } };
    /* THE LEAK IS CHARGED IN FULL FROM THE COUNTS. I.leak is
         the desk's reading of the last three count cycles: the units missing at each count, over the
         units sold in those cycles, as a ratio; every lost unit, whatever it was used for, priced at
         landed and carried by the units that sell. Where no cycle can be read the lifetime share
         and the attribution lever stand in, exactly as before. */
    let lc: V = if (pxOver.get(k::shrink).nil() && I.get(k::leak).t()) && !I.get(k::leak).get(k::ratio).nil() { V::num(I.get(k::leak).get(k::ratio).n()) } else { NULL };
    let sh: f64 = if !lc.nil() { lc.n() / js::add(V::num(1.0), lc).n() } else { raw.n() * SHRINK_ATTRIB.n() };
    let yielded: f64 = if !lc.nil() { landed.n() * js::add(V::num(1.0), lc).n() } else { landed.n() / js::max(0.01, 1.0 - sh) };
    /* 4. GETTING THEM TO THE CUSTOMER. Per order, so divided by what an average order carries. */
    let del: V = if (I.get(k::lockOn).t() && LKb.t()) && !pxOver.get(k::cost).nil() { js::objects::lit(&[k::n, k::mean], &[LKb.get(k::delN), LKb.get(k::avgDel)]) } else { I.get(k::avgDel) };
    let txn: f64 = if del.get(k::mean).t() { (COST_BASIS.get(k::deliveredShare).get(k::v).n() * COST_BASIS.get(k::txnPerDelivery).get(k::rm).n()) / del.get(k::mean).n() } else { 0.0 };
    let mut eff: f64 = yielded + txn;
    /* A FLAT MARKUP ON THE BUY RATE is a coarser number than a measured leak and an honest one
         while a book has one cycle to its name.
         IT MOVES THE PRICING BASIS AND NOTHING ELSE. `landed` is the IAS 2 inventoriable figure and
         stays the true cost; `shrink` and `sampleLoad` keep reporting the leak the counts actually
         read, so the desk can still show what it is measuring while pricing off something else. The
         rule is DATA, in COST_RULE on the book, so the percentage moves without touching this file,
         and `rule`/`rulePct` travel with the stack so every surface can say which basis it is on. */
    /* TWO PRODUCTS, TWO STATED BASES. Three kinds, and a product
         with no rule takes the stack, so nothing changes by omission:
           stack        the measured stack: replacement, freight, the leak, the delivery share. Salt's,
                        stated explicitly so the difference between the two books is written down rather
                        than being one of them merely lacking an entry.
           landed       purchase plus freight and NOTHING else. Oil's. He uses most of the oil himself,
                        so its leak is high by design and is never costed into a sale; it is still
                        measured and still reported, because that is a pricing decision and not a reason
                        to stop counting.
           buyPlusPct   a flat markup on the buy rate. Kept because the mechanism is sound and a book
                        may want it. */
    /* `latestCogs`, his settled basis for every book: purchase plus freight off the latest lot (step 1 and 2
         above) and NOTHING else, so it prices exactly as `landed` does from there. The leak is still measured and reported,
         and `afterLeak` below carries the stack's after-leak figure for a surface to print as information; nothing prices
         off it. */
    let CR: V = js::or(I.get(k::costRule), || NULL);
    /* HIS DECISION: SALT'S FLOOR CARRIES THE NON-REVENUE SALT. I.nrs is the snapshot's reading, as at its last measure (answer H), for a book RULES.nrsFloor
         names: the units that left and earned nothing (the count shortfall, gifts and rewards with reward cover, written off) over the
         units that left and were paid for (a unit settled in kind is paid for, his word). The paid-for units must return the cost of
         both, so the Floor's rate is the pricing basis times (1 + share): `floorEx`, read by floorTotal and by nothing that measures
         cost. effEx, costTotal and every COGS reader stay on the purchase and its freight. A book with no reading has no floorEx. */
    let nrs: f64 = if (I.get(k::nrs).t() && (I.get(k::nrs).get(k::share).n() > 0.0)) && I.get(k::nrs).get(k::share).n().is_finite() { I.get(k::nrs).get(k::share).n() } else { 0.0 };
    let ruled: bool = !(!((CR.t() && CR.get(k::kind).is(s!("buyPlusPct"))) && (CR.get(k::pct).n() >= 0.0)));
    let landedRule: bool = !(!(CR.t() && (CR.get(k::kind).is(s!("landed")) || CR.get(k::kind).is(s!("latestCogs")))));
    if ruled { eff = js::fix(lot.n() * (1.0 + (CR.get(k::pct).n() / 100.0)), 6); } else if landedRule { eff = js::fix(js::figure(landed, k::toFixed), 6); }
    let exRate: f64 = if ruled { js::fix(lot.n() * (1.0 + (CR.get(k::pct).n() / 100.0)), 6) } else { if landedRule { js::fix(js::figure(landed, k::toFixed), 6) } else { js::fix(yielded, 6) } };
    /* THE PROFIT ENGINE'S FLOOR (PROFIT_RULE): I.credit is money out on credit, a share of the PRICE (the snapshot's creditShare), so the
         Floor's rate is divided by one less it: the Floor is the price at which the supply cost, the shrink and the credit are all paid. A fixed
         shrink (I.nrs.fixed, oil and rice at 20%) rides as the measured one does and says so: `nrsFixed`. Neither moves effEx, costTotal or COGS. */
    let crd: f64 = if (I.get(k::credit).t() && (I.get(k::credit).get(k::share).n() > 0.0)) && I.get(k::credit).get(k::share).n().is_finite() { js::min(0.5, I.get(k::credit).get(k::share).n()) } else { 0.0 };
    /* HIS WORD: I.unsold is the cost of the unsold lots on the higher side of their average (the position engine's unsoldCogs), on a book
         RULES.unsoldFloor names. The Floor's rate is struck on it in place of COGS and nothing else is: effEx, landed and repl stay on the latest lot, so no
         price moves with it: `priceEx` keeps the rate the Floor had without it, and what holds a price up reads that (priceFloor). A cost he is trying on
         the page (pxOver.cost) is the Floor's too. `floorCost` carries it for the words. */
    let un: V = if (((LC.t() && pxOver.get(k::cost).nil()) && I.get(k::unsold).t()) && (I.get(k::unsold).get(k::rate).n() > 0.0)) && I.get(k::unsold).get(k::rate).n().is_finite() { I.get(k::unsold) } else { NULL };
    /* `nrsAt` and `nrsBy`, the day the share was last measured and what measured it (a count, a loss, a lot), for the words */
    let unEx: V = if un.t() { js::objects::lit(&[k::floorEx, k::priceEx, k::floorCost], &[V::num(js::fix((un.get(k::rate).n() * (1.0 + nrs)) / (1.0 - crd), 6)), V::num(js::fix((exRate * (1.0 + nrs)) / (1.0 - crd), 6)), js::objects::lit(&[k::rate, k::units, k::mean, k::lots], &[V::num(un.get(k::rate).n()), V::num(un.get(k::units).n()), V::num(un.get(k::mean).n()), js::or(un.get(k::lots), || js::arrays::new(0))])]) } else { js::objects::new(0) };
    return js::objects::assign_all(if (nrs > 0.0) || (crd > 0.0) { js::objects::assign_all(js::objects::lit(&[k::floorEx], &[V::num(js::fix((exRate * (1.0 + nrs)) / (1.0 - crd), 6))]), &[if nrs > 0.0 { js::objects::lit(&[k::nrs], &[V::num(nrs)]) } else { js::objects::new(0) }, if (nrs > 0.0) && I.get(k::nrs).get(k::fixed).t() { js::objects::lit(&[k::nrsFixed], &[TRUE]) } else { js::objects::new(0) }, if (nrs > 0.0) && I.get(k::nrs).get(k::at).t() { js::objects::lit(&[k::nrsAt, k::nrsBy], &[I.get(k::nrs).get(k::at).text(), js::or(I.get(k::nrs).get(k::by), || NULL)]) } else { js::objects::new(0) }, if crd > 0.0 { js::objects::lit(&[k::credit, k::creditDays], &[V::num(crd), V::num(js::or0(I.get(k::credit).get(k::days).n()))]) } else { js::objects::new(0) }]) } else { js::objects::new(0) }, &[unEx, js::objects::lit(&[k::rule, k::rulePct, k::rulePlaceholder, k::latest, k::afterLeak, k::repl, k::lot, k::freight, k::landed, k::inventoriable, k::shrink, k::shrinkRaw, k::attrib, k::sampleLoad, k::txn, k::avgDel, k::delN, k::lotQty, k::lotDate, k::absorbed, k::eff, k::effEx, k::delPerOrder, k::locked, k::lockedOn, k::lockAge, k::stale, k::sim], &[if CR.t() && CR.get(k::kind).t() { CR.get(k::kind) } else { NULL }, if ruled { V::num(CR.get(k::pct).n()) } else { NULL }, V::bool(!(!(ruled && CR.get(k::placeholder).t()))), if LC.t() { js::objects::assign_all(js::objects::lit(&[k::rid, k::date, k::quote, k::freight, k::units], &[js::or(LC.get(k::rid), || NULL), js::or(LC.get(k::date), || NULL), V::num(LC.get(k::quote).n()), V::num(js::or0(LC.get(k::freight).n())), V::num(LC.get(k::units).n())]), &[if LC.get(k::lots).is_arr() { js::objects::lit(&[k::lots], &[LC.get(k::lots)]) } else { js::objects::new(0) }]) } else { NULL }, V::num(js::fix(yielded, 4)), V::num(js::fix(js::figure(lot, k::toFixed), 2)), V::num(js::fix(js::figure(lot, k::toFixed), 4)), V::num(js::fix(js::figure(freight, k::toFixed), 4)), V::num(js::fix(js::figure(landed, k::toFixed), 4)), V::num(js::fix(js::figure(landed, k::toFixed), 4)), V::num(sh), raw, SHRINK_ATTRIB, V::num(js::fix(yielded - landed.n(), 4)), V::num(js::fix(txn, 4)), del.get(k::mean), del.get(k::n), lotQty, if L.t() { L.get(k::date) } else { NULL }, V::num(js::fix((landed.n() / js::max(0.01, 1.0 - raw.n())) - yielded, 4)), V::num(js::fix(eff, 4)), V::num(exRate), COST_BASIS.get(k::txnPerDelivery).get(k::rm), FALSE, NULL, NULL, js::and(I.get(k::lockOn), || V::bool(LK.get(k::state).is(s!("stale")))), if !pxOver.get(k::cost).nil() { TRUE } else { V::bool(!pxOver.get(k::shrink).nil()) }])]);
}

/* ============ THE SUPPLIER'S OWN ELASTICITY, FITTED RATHER THAN TYPED ============
   Least squares of ln(rate) on ln(qty) across every tier of the live quote. It returns the
   exponent and the r-squared, and the r-squared is reported rather than hidden: a ladder that
   does not actually follow a power law should not have one fitted to it silently. */
pub fn buyTaper(tiers: V) -> V { js::tidy(|| -> V {
    let q: V = if tiers.is_arr() { tiers } else { js::arrays::new(0) };
    let pts: V = js::arrays::map(js::arrays::filter(q, &|t: V, _: f64| -> bool { (t.t() && (t.get(k::qty).n() > 0.0)) && (t.get(k::total).n() > 0.0) }), &|t: V, _: f64| -> V { js::objects::lit(&[k::x, k::y], &[V::num(js::log(t.get(k::qty).n())), V::num(js::log(t.get(k::total).n() / t.get(k::qty).n()))]) });
    if js::arrays::length(pts) < 2.0 { return js::objects::lit(&[k::b, k::r2, k::n, k::why], &[NULL, NULL, V::num(js::arrays::length(pts)), s!("fewer than two quoted tiers")]); }
    let n: f64 = js::arrays::length(pts);
    let mx: f64 = js::arrays::reduce(pts, &|a: V, p: V, _: f64| -> V { js::add(a, p.get(k::x)) }, V::num(0.0)).n() / n;
    let my: f64 = js::arrays::reduce(pts, &|a: V, p: V, _: f64| -> V { js::add(a, p.get(k::y)) }, V::num(0.0)).n() / n;
    let num: &Cell<f64> = &Cell::new(0.0);
    let den: &Cell<f64> = &Cell::new(0.0);
    js::arrays::for_each(pts, &|p: V, _: f64| {
        num.set(num.get() + ((p.get(k::x).n() - mx) * (p.get(k::y).n() - my)));
        den.set(den.get() + ((p.get(k::x).n() - mx) * (p.get(k::x).n() - mx)));
    });
    if !(den.get() > 0.0) { return js::objects::lit(&[k::b, k::r2, k::n, k::why], &[NULL, NULL, V::num(n), s!("every tier is the same size")]); }
    let b: f64 = num.get() / den.get();
    let a: f64 = my - (b * mx);
    let ss: &Cell<f64> = &Cell::new(0.0);
    let sr: &Cell<f64> = &Cell::new(0.0);
    js::arrays::for_each(pts, &|p: V, _: f64| {
        ss.set(ss.get() + js::pow(p.get(k::y).n() - my, 2.0));
        sr.set(sr.get() + js::pow(p.get(k::y).n() - (a + (b * p.get(k::x).n())), 2.0));
    });
    return js::objects::lit(&[k::b, k::r2, k::n, k::why], &[V::num(js::fix(b, 5)), if ss.get() > 0.0 { V::num(js::fix(1.0 - (sr.get() / ss.get()), 4)) } else { NULL }, V::num(n), NULL]);
}) }

/* the markup this size is asked, sliding ceiling to floor in the log of size. Outside the two
   anchors it is clamped rather than extrapolated: a 25 unit lot is asked the 12.5 markup and not
   a markup the policy never stated. */
pub fn ladderMarkup(q: f64, P: V) -> f64 {
    let _r = js::Region::new();
    let LADDER: V = P.get(k::LADDER);
    let lo: V = LADDER.get(k::at).get(k::lo);
    let hi: f64 = LADDER.get(k::at).get(k::hi).n();
    let x: f64 = js::min(hi, js::max(lo.n(), js::or_n(q, || lo.n())));
    /* the ask per unit falls with size at the supplier's own exponent, pinned to one anchor. Written
         on the RATE rather than on the markup because that is the thing being made proportionate: a
         markup is a ratio to cost, and cost per unit does not move with the size of a SALE. */
    let T: V = if LADDER.get(k::taper).is_num() { js::objects::lit(&[k::b], &[LADDER.get(k::taper)]) } else { buyTaper(P.get(k::tiers)) };
    let b: f64 = if true && !T.get(k::b).nil() { T.get(k::b).n() } else { 0.0 };
    let rate: f64 = js::add(V::num(1.0), LADDER.get(k::anchorX)).n() * js::pow(x / LADDER.get(k::anchorQ).n(), b);
    return js::min(LADDER.get(k::ceiling).n(), js::max(LADDER.get(k::floor).n(), rate - 1.0));
}

/* COGS for a lot: the landed cost, which is the lot rate plus freight and nothing else. It is
   the IAS 2 inventoriable figure and deliberately NOT the pricing basis the old rungs used. */
pub fn ladderCogs(q: f64, C: V) -> f64 {
    let _r = js::Region::new();
    let per: f64 = if !C.get(k::landed).nil() { C.get(k::landed).n() } else { C.get(k::eff).n() };
    return js::fix(per * q, 4);
}

/* THE ASK IS A MARGIN ON THE FLOOR, one basis. The floor is
   what a size costs to take out; the margin on price slides with size on the same supplier taper
   the markup used, pinned at anchorG on anchorQ and clamped between gLo and gHi. A LADDER with
   no anchorG keeps the markup road. */
pub fn ladderMargin(q: f64, P: V) -> V { js::tidy_page!({
    let LADDER: V = P.get(k::LADDER);
    if LADDER.get(k::anchorG).nil() { return NULL; }
    let lo: V = LADDER.get(k::at).get(k::lo);
    let hi: f64 = LADDER.get(k::at).get(k::hi).n();
    let x: f64 = js::min(hi, js::max(lo.n(), js::or_n(q, || lo.n())));
    let T: V = if LADDER.get(k::taper).is_num() { js::objects::lit(&[k::b], &[LADDER.get(k::taper)]) } else { buyTaper(P.get(k::tiers)) };
    let b: f64 = if true && !T.get(k::b).nil() { T.get(k::b).n() } else { 0.0 };
    let g: f64 = LADDER.get(k::anchorG).n() * js::pow(x / LADDER.get(k::anchorQ).n(), b);
    return V::num(js::min(if !LADDER.get(k::gHi).nil() { LADDER.get(k::gHi).n() } else { 0.9 }, js::max(if !LADDER.get(k::gLo).nil() { LADDER.get(k::gLo).n() } else { 0.0 }, g)));
}) }

/* the house rounding, and it is UP. A floor is never rounded. */
pub fn ladderRound(v: f64, LADDER: V) -> f64 {
    let to: f64 = LADDER.get(k::round).get(k::to).n();
    return if LADDER.get(k::round).get(k::up).t() { js::ceil(v / to) * to } else { js::round(v / to) * to };
}

/* ============ THE RATE MAY NOT RISE WITH SIZE, AND ROUNDING UP IS WHAT BREAKS IT ============
   Nobody should pay more per unit for taking more. The markup curve cannot break that law on its
   own; ROUNDING UP TO THE TEN can, and on oil it did. THE REPAIR IS ONE GRID STEP DOWN, NEVER A
   DIFFERENT PRICE: where rounding up would lift the rate above the size below, the ask drops to
   the largest ten that holds the rate flat, and only if that still clears the floor. IT WALKS
   FORWARD because each answer depends on the one below it. */
pub fn ladderWalk(sizes: V, C: V, P: V) -> V { js::tidy(|| -> V {
    let LADDER: V = P.get(k::LADDER);
    let out: V = js::arrays::new(0);
    let prevRate: &Cell<f64> = &Cell::new(f64::INFINITY);
    js::arrays::for_each(sizes, &|q: V, _: f64| {
        let cogs: f64 = ladderCogs(q.n(), C);
        /* A PRICE HE HAS SET WINS OVER THE DERIVED ONE, and then obeys the same two laws.
               The board has been fully derived, which is right as a default and wrong as an
               absolute: he is the one who meets the customer. A stated price replaces the markup and
               nothing else, so the rate-may-not-rise walk below and the floor guard beneath it both
               still run on it. Setting one price therefore MOVES THE SIZES ABOVE IT, because a bigger
               lot may never cost more per unit, and that is the honest consequence rather than a fault.
               A stated price under its own floor is not honoured; the floor guard lifts it and says so. */
        let set: V = js::at(js::or(P.get(k::stated), || js::objects::new(0)), q.text());
        let fl: f64 = priceFloor(q, C, P);
        let g: V = ladderMargin(q.n(), P);
        let mut p: f64 = if !set.nil() && (set.n() > 0.0) { set.n() } else { if !g.nil() { ladderRound(fl / (1.0 - g.n()), LADDER) } else { ladderRound(cogs * (1.0 + ladderMarkup(q.n(), P)), LADDER) } };
        if ((q.n() > 0.0) && (prevRate.get() < f64::INFINITY)) && ((p / q.n()) > (prevRate.get() + 1e-9)) {
            let stepped: f64 = js::floor(((prevRate.get() * q.n()) + 1e-9) / LADDER.get(k::round).get(k::to).n()) * LADDER.get(k::round).get(k::to).n();
            let least: f64 = if !g.nil() { fl } else { cogs * js::add(V::num(1.0), LADDER.get(k::floor)).n() };
            /* NOR ONTO IT. `>=least-0.009` let the step land exactly on the floor, and the
                     floor guard below then had nothing to lift, against its own rule that an ask equal to its
                     refusal line is not an ask. Where no grid step holds the rate flat above the floor, the
                     floor wins over the rate law. */
            if (stepped > 0.0) && (stepped > (least + 0.009)) { p = stepped; }
        }
        /* AND NEVER UNDER THE FLOOR, WHICH IS THE HOUSE RULE: a price above its floor that breaks a
               rate taper is a decision the desk can defend, one below its floor is not. The markup ladder
               and the floor are struck on different bases, so nothing forces them to agree: with the
               whole leak charged, oil at its 10 unit minimum can ask 140 against a floor of 146.27.
               IT RAISES TO THE NEXT GRID STEP ABOVE THE FLOOR, never to the exact floor, because an ask
               equal to its refusal line leaves nothing and is not an ask. */
        /* A PRICE HE HAS STATED IS QUOTED, EVEN UNDER ITS FLOOR, by lowering margin. Only a
               DERIVED ask under the floor is lifted by the guard: the ladder and the floor are struck on
               different bases, nothing forces them to agree, and an ask the desk invented below break-even
               is a fault. A price HE set below break-even is not a fault, it is a decision, and the desk's
               job is to quote it and say what it costs rather than to overrule him at the counter.
               WHAT IT COSTS IS NAMED, NOT HIDDEN: `under` is the gap to break-even, and every surface that
               prints an ask reads it. */
        let mut under: f64 = 0.0;
        if fl > (p + 0.009) {
            if (!set.nil() && (set.n() > 0.0)) && (js::abs(p - set.n()) < 0.009) { under = js::fix(fl - p, 2); } else { p = js::ceil((fl + 0.009) / LADDER.get(k::round).get(k::to).n()) * LADDER.get(k::round).get(k::to).n(); }
        }
        js::arrays::push_to(out, js::objects::lit(&[k::q, k::p, k::under], &[q, V::num(p), V::num(under)]));
        if q.n() > 0.0 { prevRate.set(js::min(prevRate.get(), p / q.n())); }
    });
    return out;
}) }

/* the ask at ANY size, walked against the board sizes beneath it so an off-board quote is judged
   against prices the desk actually quotes rather than against a neighbour it invented. */
pub fn ladderAsk(q: V, C: V, P: V) -> V { js::tidy(|| -> V {
    let board: V = if P.get(k::boardSizes).is_arr() { P.get(k::boardSizes) } else { js::arrays::new(0) };
    let upTo: V = js::arrays::filter(board, &|s: V, _: f64| -> bool {
        let s: f64 = s.n();
        s < (q.n() - 1e-9)
    });
    js::arrays::push_to(upTo, q);
    let walked: V = ladderWalk(upTo, C, P);
    return js::nth(walked, js::arrays::length(walked) - 1.0).get(k::p);
}) }

/* The lot cost a price has to beat: the salt, after the leak. DELIVERY IS NOT IN IT: delivery is a figure typed on the order, not a cost the floor
   carries, and there is one floor per size, not a collected one and a delivered one. `opts` is
   still accepted so the desk's older callers run; it changes nothing. */
pub fn lotCost(q: f64, C: V, _opts: V) -> f64 {
    let _r = js::Region::new();
    let per: f64 = if !C.get(k::effEx).nil() { C.get(k::effEx).n() } else { C.get(k::eff).n() };
    return js::fix(per * q, 4);
}

/* ============ THE FLOOR IS BREAK-EVEN, AND HAS NOTHING ABOVE IT ============
   It is derived cost only, without margin: a refusal line with a margin inside it refuses trades
   that make money. It is what an order actually costs: the salt after the leak, one delivery
   unless he collects, his own time at timePerOrder, and minPerUnit where a policy sets one.
   SO THE FLOOR MEANS BREAK-EVEN AND AN ASK SITTING ON IT EARNS NOTHING. It is not "the least you
   should accept", and every surface printing the figure has to say so.
   ladderWalk's floor guard only ever RAISES an ask to clear the floor.
   LADDER.floor IS ALSO READ, by ladderWalk, as the line a rate-law step-down may not pass
   through. That is a different job from this one and it keeps the name.
   Built per LOT, so delivery is floored once per order and not once per unit. A named lot
   floor is kept as a mechanism and is empty as a policy. */
pub fn costTotal(q: V, C: V, P: V, eff: V, _opts: V) -> f64 {
    let _r = js::Region::new();
    let per: f64 = if !eff.nil() { eff.n() } else { if !C.get(k::effEx).nil() { C.get(k::effEx).n() } else { C.get(k::eff).n() } };
    let del: f64 = 0.0;
    /* AN ORDER COSTS HIM TIME AND THE FLOOR SAYS SO. Nothing in this stack had ever paid him
         for the work: the whole margin was doing it, undifferentiated from the return on his capital,
         so he could not tell profit from wages. timePerOrder is charged PER ORDER and not per unit,
         because that is how the work actually falls: a half unit and a twelve and a half take about
         the same handling. It sits beside delivery for the same reason, and like delivery it is a
         real cost that a small order struggles to carry. */
    let mut t: V = js::add(js::add(V::num((per * q.n()) + del), js::or(P.get(k::timePerOrder), || V::num(0.0))), V::num(js::n_or0(P.get(k::minPerUnit)) * q.n()));
    let named: V = js::at(js::or(P.get(k::lotFloor), || js::objects::new(0)), q.text());
    if !named.nil() && js::gt(named, t) { t = named; }
    return js::fix(js::figure(t, k::toFixed), 2);
}

/* HIS DECISION: THE FLOOR IS THE ORDER TOTAL ROUNDED UP TO THE NEXT 5 (P.floorTo, RULES.floorTo, 5; the one
   fallback below is for a hand-built policy that carries none). costTotal above is COGS times the size to 2 places and nothing
   else: it is what a COST reader measures (margin on cost, a break-even rate, a probe that must stay straight-line in the
   buying rate). floorTotal is what a PRICE reader refuses, lifts or boards against, and what a partner pays only on a book whose rule
   names no schedule (partnerTotal). A total a hair over a
   multiple of five by floating point (35.0000001) stays there, so the up-round never lifts an exact 35 to 40. */
pub const FLOOR_TO_FALLBACK: f64 = 5.0;

pub fn floorTotal(q: V, C: V, P: V, eff: V, opts: V) -> f64 {
    let _r = js::Region::new();
    /* the Floor's own rate where the stack carries one (floorEx, the non-revenue share on top); a rate a caller states wins */
    let per: V = if !eff.nil() { eff } else { if C.t() && !C.get(k::floorEx).nil() { C.get(k::floorEx) } else { NULL } };
    /* delivery and handling an order (P.perOrder, nought until he types them) on the Floor alone; a caller
         stating a rate (floorBase, the COGS Floor) leaves it out, so the Median, the Ceiling and COGS never carry it */
    let t: f64 = costTotal(q, C, P, per, opts) + (if (eff.nil() && P.t()) && (P.get(k::perOrder).n() > 0.0) { P.get(k::perOrder).n() } else { 0.0 });
    let to: f64 = if P.t() && (P.get(k::floorTo).n() > 0.0) { P.get(k::floorTo).n() } else { FLOOR_TO_FALLBACK };
    return js::fix(js::ceil((t / to) - 0.000001) * to, 2);
}

/* HIS ANSWER "FLOOR FIRST, SET AND CEILING TO BE DETERMINED": the COGS Floor, COGS times the size up to the next 5,
   as floorTotal was for every book until that day. The Set Price's multiples and the Ceiling are struck on THIS, so a Floor that
   carries the non-revenue share moves the Floor and no customer's price, except one it would leave under the Floor (a partner's
   price reads COGS and his schedule, never the share). Equal to floorTotal on a book whose stack has no floorEx. */
/* what the Floor adds to COGS, in his words, the one place they are made (the Desk's Pricing, the drafter,
   Salt Admin): "16.4% for the units that left unpaid and 0.14% for money on credit"; '' where it adds nothing. `when`, the Desk's words for
   the day a measured share was read, follows that share alone */
pub fn floorAdds(C: V, when: V) -> V {
    if !C.t() { return EMPTY; }
    let pc = move |v: f64| -> V { js::cat(&[V::num(js::fix(v * 100.0, 1)), s!("%")]) };
    let out: V = js::arrays::new(0);
    if C.get(k::nrs).n() > 0.0 {
        js::arrays::push_to(out, if C.get(k::nrsFixed).t() { js::cat(&[s!("a fixed "), pc(C.get(k::nrs).n()), s!(" shrink")]) } else { js::cat(&[pc(C.get(k::nrs).n()), s!(" for the units that left unpaid"), js::or(when, || EMPTY)]) });
    }
    if js::fix(C.get(k::credit).n() * 100.0, 2) > 0.0 { js::arrays::push_to(out, js::cat(&[V::num(js::fix(C.get(k::credit).n() * 100.0, 2)), s!("% for money on credit")])); }
    return js::arrays::join(out, s!(" and "));
}

/* the Floor a PRICE is held over. Where the Floor stands on the unsold lots it is what the Floor was without them, so one lot at a high
   cost lifts what he is warned and refused under and never what a customer is quoted; everywhere else it is the Floor itself. */
pub fn priceFloor(q: V, C: V, P: V) -> f64 {
    let _r = js::Region::new();
    return floorTotal(q, if C.t() && !C.get(k::priceEx).nil() { js::objects::merge(&[C, js::objects::lit(&[k::floorEx], &[C.get(k::priceEx)])]) } else { C }, P, UNDEF, UNDEF);
}

/* what the Floor is struck on, in words, the one place they are made: COGS, or the unsold lots' cost where the stack carries it */
pub fn floorOn(C: V) -> V {
    let F: V = js::and(C, || C.get(k::floorCost));
    if !F.t() { return s!("COGS"); }
    return js::cat(&[V::num(js::fix(F.get(k::rate).n(), 2)), s!(" a unit ("), if js::fix(F.get(k::units).n(), 2) == 1.0 { s!("the 1 unit") } else { js::cat(&[s!("the "), V::num(js::fix(F.get(k::units).n(), 2)), s!(" units")]) }, s!(" unsold"), if F.get(k::rate).n() > (F.get(k::mean).n() + 0.005) { s!(" at the higher cost") } else { EMPTY }, s!(")")]);
}

pub fn floorBase(q: V, C: V, P: V) -> f64 { return floorTotal(q, C, P, if !C.get(k::effEx).nil() { C.get(k::effEx) } else { C.get(k::eff) }, UNDEF); }

/* The reference prices at any size. The floor is exact, because rounding a floor down would put
   it under itself; the ask rounds UP to the ten, which is the house rule. MARGIN IS STRUCK ON THE
   LOT COST AND THE MARKUP ON COGS, and the two bases are meant to be different numbers. */
pub fn priceLadder(q: V, C: V, P: V, opts: V) -> V { js::tidy_page!({
    let LADDER: V = P.get(k::LADDER);
    let cogs: f64 = ladderCogs(q.n(), C);
    let lot: f64 = lotCost(q.n(), C, opts);
    let m: f64 = ladderMarkup(q.n(), P);
    let out: V = js::objects::lit(&[k::q, k::cogs, k::lot, k::perUnit, k::markupX], &[q, V::num(js::fix(cogs, 2)), V::num(js::fix(lot, 2)), V::num(js::fix(lot / q.n(), 2)), V::num(js::fix(m, 4))]);
    let at = move |mm: V, round: bool| -> V {
        let raw: f64 = cogs * js::add(V::num(1.0), mm).n();
        let p: f64 = if round { ladderRound(raw, LADDER) } else { js::fix(raw, 2) };
        return js::objects::lit(&[k::total, k::rate, k::markup, k::markupX, k::margin], &[V::num(p), V::num(js::fix(p / q.n(), 2)), V::num(js::fix(mm.n() * 100.0, 2)), V::num(js::fix(js::figure(mm, k::toFixed), 4)), V::num(js::fix(((p - lot) / p) * 100.0, 1))]);
    };
    /* THE FLOOR COMES FROM floorTotal AND IS NOT RECOMPUTED HERE. One function answers, and
         the markup shown beside it is derived back from the answer rather than assumed. */
    let fl: f64 = floorTotal(q, C, P, UNDEF, UNDEF);
    js::objects::set(out, k::floor, js::objects::lit(&[k::total, k::rate, k::markup, k::markupX, k::margin], &[V::num(js::fix(fl, 2)), V::num(js::fix(fl / q.n(), 2)), V::num(js::fix(((fl / cogs) - 1.0) * 100.0, 2)), V::num(js::fix((fl / cogs) - 1.0, 4)), V::num(js::fix(((fl - lot) / fl) * 100.0, 1))]));
    /* the ask is the floor at the size's margin, rounded up; the markup fields beside it are
         derived back from the answer, never assumed */
    let g: V = ladderMargin(q.n(), P);
    js::objects::set(out, k::marginX, if !g.nil() { V::num(js::fix(js::figure(g, k::toFixed), 4)) } else { NULL });
    if !g.nil() {
        let p: f64 = ladderRound(priceFloor(q, C, P) / (1.0 - g.n()), LADDER);
        js::objects::set(out, k::ask, js::objects::lit(&[k::total, k::rate, k::markup, k::markupX, k::margin], &[V::num(p), V::num(js::fix(p / q.n(), 2)), V::num(js::fix(((p / cogs) - 1.0) * 100.0, 2)), V::num(js::fix((p / cogs) - 1.0, 4)), V::num(js::fix(((p - lot) / p) * 100.0, 1))]));
    } else { js::objects::set(out, k::ask, at(V::num(m), true)); }
    /* the rounded figure above is what the curve alone asks; the walked one is what the board
         quotes, and they differ only where rounding up would have broken the rate law */
    {
        let walked: V = ladderAsk(q, C, P);
        if !walked.nil() && (js::abs(walked.n() - out.get(k::ask).get(k::total).n()) > 0.009) {
            js::objects::set(out, k::ask, js::objects::lit(&[k::total, k::rate, k::markup, k::markupX, k::margin, k::lawStepped], &[walked, V::num(js::fix(walked.n() / q.n(), 2)), V::num(js::fix(((walked.n() / cogs) - 1.0) * 100.0, 2)), V::num(js::fix((walked.n() / cogs) - 1.0, 4)), V::num(js::fix(((walked.n() - lot) / walked.n()) * 100.0, 1)), TRUE]));
        }
    }
    /* THE ASK AGAINST BREAK-EVEN, on whichever ask stands above. floorTotal IS the effective
         cost of the size, to the whole number and at every size on both books, so this one multiple is the
         margin the board is actually taking: over 1.00x earns, 1.00x earns nothing, under 1.00x is a
         price he has stated below break-even and `under` says by how much. */
    /* THE BOARD IS THE SET PRICE. A book with a tierRule, a stated
         board or the Set Price, quotes that board's price at the size, so the ask at every size is the board rather than a margin
         derived on the floor. Everything downstream reads this ask: ladderRow's row zero, the board, the printed card, the guest
         links, enginePrice and every margin struck on the board. The derived figure is kept beside it as `derived`, with its own
         floorX and under, because the Pricing page shows the two against each other. A book with NO tierRule keeps the derived ask. */
    {
        let t: V = if P.get(k::tierRule).t() { fiveTierAt(q, C, P) } else { NULL };
        let b: V = if (t.t() && t.get(k::prices).t()) && t.get(k::prices).get(k::length).t() { js::nth(t.get(k::prices), t.get(k::prices).get(k::length).n() - 1.0) } else { NULL };
        if !b.nil() && b.n().is_finite() {
            js::objects::set(out.get(k::ask), k::floorX, V::num(js::fix(out.get(k::ask).get(k::total).n() / js::max(0.01, fl), 3)));
            js::objects::set(out.get(k::ask), k::under, V::num(js::fix(js::max(0.0, fl - out.get(k::ask).get(k::total).n()), 2)));
            js::objects::set(out, k::derived, out.get(k::ask));
            js::objects::set(out, k::ask, js::objects::lit(&[k::total, k::rate, k::markup, k::markupX, k::margin, k::rung, k::fromLadder], &[b, V::num(js::fix(b.n() / q.n(), 2)), V::num(js::fix(((b.n() / cogs) - 1.0) * 100.0, 2)), V::num(js::fix((b.n() / cogs) - 1.0, 4)), V::num(js::fix(((b.n() - lot) / b.n()) * 100.0, 1)), t.get(k::rung), TRUE]));
        }
    }
    js::objects::set(out.get(k::ask), k::floorX, V::num(js::fix(out.get(k::ask).get(k::total).n() / js::max(0.01, fl), 3)));
    js::objects::set(out.get(k::ask), k::under, V::num(js::fix(js::max(0.0, fl - out.get(k::ask).get(k::total).n()), 2)));
    js::objects::set(out, k::ceiling, at(LADDER.get(k::ceiling), true));
    return out;
}) }

/* ============ ONE ROW: THE SET PRICE ============
   A book has the Floor, its Set Price and the Ceiling, and the board's one
   row is the Set Price, what a stranger is quoted. THE CODE STAYS 'T2' AND ROW ZERO STAYS LOAD BEARING: the phone, the D1 mirror,
   the Worker and the suite read [0] and choose by code, so renaming the code would break every one of them to say what the
   name already says. There is no second row. */
pub fn ladderRow(sizes: V, C: V, P: V) -> V { js::tidy(|| -> V {
    let col = move |k: V| -> V { js::tidy_page!({
        js::arrays::map(sizes, &|q: V, _: f64| -> V {
            let mut t_1: Option<V> = None;
            let t_2 = js::host::attempt(|| {
                let L: V = priceLadder(q, C, P, UNDEF);
                { t_1 = Some(if (true && js::at(L, k).t()) && !js::at(L, k).get(k::total).nil() { V::num(js::at(L, k).get(k::total).n()) } else { NULL }); return; }
            });
            if !t_2 { return NULL; }
            if let Some(v) = t_1 { return v; } else { unreachable!() }
        })
    }) };
    return js::arrays::of(&[js::objects::lit(&[k::code, k::name, k::dflt, k::who, k::prices], &[s!("T2"), s!("Median Price"), TRUE, s!("what a stranger is quoted, the least any customer but a partner pays"), col(s!("ask"))])]);
}) }

/* ============ HIS INSTRUCTION: A PRODUCT MAY HAVE ONE STATED PRICE ============
   "For oil, there will no longer be pricing tier since it is not the main product, just a single pricing
   tier. Start at 130 for 10 to 450 at 50. This is the only price for oil, fixed for all."
   A TIER_RULE carrying `fixed` is a board he has typed, one price a rung and the same for every customer.
   IT IS READ HERE AND NOWHERE ELSE, because fiveTiers is the one choke point every oil price passes: the
   guest boards call it directly, the desk's ask and cardQuote reach it through fiveTierAt, and the
   customer's page reads the snapshot's precomputed ladder. Stating the board anywhere else would have
   meant teaching five readers the same thing and watching them drift.
   THE FLOOR STILL BINDS. A stated price under its own floor is lifted clear of it exactly as a derived one
   is, because a price under break-even is not a price he can defend, and the lift says so.
   THERE IS NO RATE-MAY-NOT-RISE WALK on a stated board: he typed the rates and they fall by an amount a
   unit every ten, so a walk could only disagree with what he wrote. */
pub fn fiveTiers(sizes: V, C: V, P: V) -> V { js::tidy(|| -> V {
    let R: V = P.get(k::tierRule);
    if (((R.t() && R.get(k::fixed).t()) && js::is_object(R.get(k::fixed))) && R.get(k::rungs).is_arr()) && R.get(k::rungs).get(k::length).t() {
        let to: f64 = P.get(k::LADDER).get(k::round).get(k::to).n();
        let up = move |v: f64| -> f64 { js::ceil((v / to) - 1e-9) * to };
        let rungs: V = js::arrays::sort(js::arrays::map(R.get(k::rungs), &|a0: V, _: f64| -> V { V::num(a0.n()) }), &|a: V, b: V| -> f64 {
            let a: f64 = a.n();
            let b: f64 = b.n();
            a - b
        });
        return js::arrays::map(sizes, &|q: V, _: f64| -> V {
            let rung: &Cell<f64> = &Cell::new(0.0);
            js::arrays::for_each_placed(rungs, &|r: V, i: f64| { if js::le(r, js::add(q, V::num(0.009))) { rung.set(i); } });
            let fl: f64 = floorTotal(q, C, P, UNDEF, UNDEF);
            let cogs: f64 = js::round(ladderCogs(q.n(), C));
            /* the size's own stated price where it is a rung; between rungs the rung it falls in, pro rata on
                     that rung's own rate, so a size he has not typed is still quoted at the rate he typed for it.
                     ROUNDED DOWN, NEVER UP: the rate per unit may not rise as the order grows, which is one of the
                     engine's four laws and the one a customer can check by hand. Rounded up, 15 unit came out at
                     200, which is 13.33 a unit against the 13 he typed at 10. */
            let down = move |v: f64| -> f64 { js::floor((v / to) + 1e-9) * to };
            let exact: V = js::at(R.get(k::fixed), q.text());
            let base: V = js::at(R.get(k::fixed), js::nth(rungs, rung.get()).text());
            let mut p: V = if !exact.nil() && (exact.n() > 0.0) { V::num(exact.n()) } else { if (!base.nil() && (base.n() > 0.0)) && (js::nth(rungs, rung.get()).n() > 0.0) { V::num(down((base.n() * q.n()) / js::nth(rungs, rung.get()).n())) } else { NULL } };
            if p.nil() {
                return js::objects::lit(&[k::q, k::rung, k::cogs, k::floor, k::cols, k::prices, k::fixed], &[q, V::num(rung.get()), V::num(cogs), V::num(js::fix(fl, 2)), js::arrays::new(0), js::arrays::of(&[V::num(up(fl))]), TRUE]);
            }
            if p.n() < (fl - 0.009) { p = V::num(up(fl)); }
            /* HIS DECISION: AND A CEILING CAPS IT. A typed price over `ceilingX` times the floor comes down to the
                     book's grid at or under that line, never under the floor's own lift; a typed price inside the band does not move. */
            let capX: V = if R.get(k::ceilingX).n() > 0.0 { V::num(R.get(k::ceilingX).n()) } else { NULL };
            let cap: V = if !capX.nil() { V::num(js::max(down(capX.n() * fl), up(fl))) } else { NULL };
            let capped: bool = !cap.nil() && js::gt(p, js::add(cap, V::num(0.009)));
            if capped { p = cap; }
            return js::objects::lit(&[k::q, k::rung, k::cogs, k::floor, k::cols, k::prices, k::fixed, k::ceiling, k::capped], &[q, V::num(rung.get()), V::num(cogs), V::num(js::fix(fl, 2)), js::arrays::of(&[p]), js::arrays::of(&[V::num(up(fl)), p]), TRUE, cap, V::bool(capped)]);
        });
    }
    /* HIS DECISION: A BOOK WITH A `drift` RULE IS A SET PRICE, NOT A LADDER OF LEVELS (salt's Model B). Each
         size reads its floor, `up(floor)` in the first column as a stated board's does, and the Set Price, the last, which
         is what a stranger is quoted; a named customer is quoted the Set Price moved by their drift (driftAt below). */
    if ((R.t() && R.get(k::drift).t()) && R.get(k::rungs).is_arr()) && R.get(k::rungs).get(k::length).t() {
        let to: f64 = P.get(k::LADDER).get(k::round).get(k::to).n();
        let up = move |v: f64| -> f64 { js::ceil((v / to) - 1e-9) * to };
        let rungs: V = js::arrays::sort(js::arrays::map(R.get(k::rungs), &|a0: V, _: f64| -> V { V::num(a0.n()) }), &|a: V, b: V| -> f64 {
            let a: f64 = a.n();
            let b: f64 = b.n();
            a - b
        });
        /* HIS DECISION: THE WHOLE GRID IS WALKED. The sizes asked for are walked with every point of the book's
               grid beneath them (walkSizes), so the board reads exactly what any quantity is quoted at, and the rate never rises
               across the grid; then the sizes asked for are read off that one walk */
        let all: V = driftWalk(walkSizes(R, sizes), C, P, V::num(0.0));
        return js::arrays::map(js::arrays::map(sizes, &|q: V, _: f64| -> V {
            let q: f64 = q.n();
            js::arrays::find(all, &|x: V, _: f64| -> bool { js::abs(x.get(k::q).n() - q) < 0.009 })
        }), &|x: V, _: f64| -> V {
            let rung: &Cell<f64> = &Cell::new(0.0);
            js::arrays::for_each_placed(rungs, &|r: V, i: f64| { if js::le(r, js::add(x.get(k::q), V::num(0.009))) { rung.set(i); } });
            return js::objects::lit(&[k::q, k::rung, k::cogs, k::floor, k::cols, k::prices, k::set, k::ceiling, k::drift], &[x.get(k::q), V::num(rung.get()), V::num(js::round(ladderCogs(x.get(k::q).n(), C))), x.get(k::floor), js::arrays::of(&[x.get(k::set)]), js::arrays::of(&[V::num(up(x.get(k::floor).n())), x.get(k::set)]), x.get(k::set), x.get(k::ceiling), TRUE]);
        });
    }
    return NULL;
}) }

/* ============ HIS DECISION: THE SET PRICE IS THE MINIMUM, AND A CUSTOMER'S FIGURE IS A % LIFT ON IT (salt) ============
   Per size three figures: the Floor (floorTotal, COGS times the size up to the next 5), the Ceiling (R.ceilingX times the
   floor, down to the grid) and the SET PRICE between them, the least any customer but a partner pays and what a stranger is quoted.
   The Set Price is the floor times a multiple (setMultiple) that slides in the log of size between R.points, [size, multiple]
   pairs, and is flat beyond the first and the last. THE WALK runs the grid smallest first and keeps one running rate r, EXACT
   and never compounded: r = the lesser of r and floor x multiple x (1 + pct) over the size; the price is r times the size down to
   the grid (5); then lifted, to the grid, so that its margin over the floor never falls under the largest margin of any
   smaller size already walked; then held between the floor and the ceiling. The quoted rate may therefore rise by under one grid step over the
   size between two quarters: the law is on the exact rate, his choice. The margin lift is path dependent, so the one walk
   answers driftAt, quoteGrid and the board alike, every grid point from the grid's least up to the size asked.
   pct is the customer's held %, -0.3 to +0.3 (driftOk, LIFT_MIN to LIFT_MAX; his decision, which was 0 to 2), applied inside
   the walk to the multiple at every size; 0 is the Set Price. A negative % is a discount on it, still never under the Floor.
   Nothing automatic sets it: autoDrift reads the record for the card and prices nothing, and suggestPct only suggests. */
/* his re-anchored Median points over a rule's own, [[size, multiple]], a point at a size he
   anchored replaced and one between two inserted; the one merge the snapshot (ruleFor) and the drafter's reading of a new point both read.
   HIS DECISION (the interim Hold): a point he typed carries his price as a third element, [size, multiple, price], kept through the
   merge on his points and the rule's own alike; a point with no price, or none above nought, stays [size, multiple]. */
pub fn pointOf(x: V) -> V {
    let p: V = js::arrays::of(&[V::num(js::nth(x, 0.0).n()), V::num(js::nth(x, 1.0).n())]);
    return if (js::nth(x, 2.0).n() > 0.0) && js::nth(x, 2.0).n().is_finite() { js::arrays::concat(p, &[js::arrays::of(&[V::num(js::nth(x, 2.0).n())])]) } else { p };
}

pub fn withPoints(R: V, list: V) -> V { js::tidy(|| -> V {
    let A: V = js::arrays::filter(js::arrays::map(js::or(list, || js::arrays::new(0)), &|a0: V, _: f64| -> V { pointOf(a0) }), &|x: V, _: f64| -> bool { ((js::nth(x, 0.0).n() > 0.0) && (js::nth(x, 1.0).n() > 0.0)) && js::nth(x, 1.0).n().is_finite() });
    if !R.t() || !(js::t(js::arrays::length(A))) { return R; }
    let by: V = js::objects::new(0);
    js::arrays::for_each(js::or(R.get(k::points), || js::arrays::new(0)), &|x: V, _: f64| { js::put(by, js::fixed(js::nth(x, 0.0).n(), 4), pointOf(x)); });
    js::arrays::for_each(A, &|x: V, _: f64| { js::put(by, js::fixed(js::figure(js::nth(x, 0.0), k::toFixed), 4), x); });
    return js::objects::merge(&[R, js::objects::lit(&[k::points], &[js::arrays::sort(js::arrays::map(js::objects::keys_of(by), &|k: V, _: f64| -> V { js::at(by, k) }), &|a: V, b: V| -> f64 { js::nth(a, 0.0).n() - js::nth(b, 0.0).n() })])]);
}) }

pub fn setMultiple(q: V, R: V) -> V { js::tidy(|| -> V {
    let pts: V = js::arrays::sort(js::arrays::filter(js::arrays::map(js::or(R.get(k::points), || js::arrays::new(0)), &|x: V, _: f64| -> V { js::arrays::of(&[V::num(js::nth(x, 0.0).n()), V::num(js::nth(x, 1.0).n())]) }), &|x: V, _: f64| -> bool { (js::nth(x, 0.0).n() > 0.0) && js::nth(x, 1.0).n().is_finite() }), &|a: V, b: V| -> f64 { js::nth(a, 0.0).n() - js::nth(b, 0.0).n() });
    if !(js::t(js::arrays::length(pts))) { return V::num(1.0); }
    if !(js::gt(q, js::nth(js::nth(pts, 0.0), 0.0))) { return js::nth(js::nth(pts, 0.0), 1.0); }
    let last: V = js::nth(pts, js::arrays::length(pts) - 1.0);
    if js::ge(q, js::nth(last, 0.0)) { return js::nth(last, 1.0); }
    {
        let mut i: f64 = 0.0;
        while i < (js::arrays::length(pts) - 1.0) {
            js::host::turn();
            if js::lt(q, js::nth(js::nth(pts, i + 1.0), 0.0)) {
                let a: V = js::nth(pts, i);
                let b: V = js::nth(pts, i + 1.0);
                return js::add(js::nth(a, 1.0), V::num(((js::nth(b, 1.0).n() - js::nth(a, 1.0).n()) * js::log(q.n() / js::nth(a, 0.0).n())) / js::log(js::nth(b, 0.0).n() / js::nth(a, 0.0).n())));
            }
            i = i + 1.0;
        }
    }
    return js::nth(last, 1.0);
}) }

/* a held % is a number from -0.3 to +0.3; anything else is not one */
pub const LIFT_MIN: f64 = -(0.3);

pub const LIFT_MAX: f64 = 0.3;

/* ============ HIS DECISION: ONE PRICE BAND FOR SALT (version 1) ============
   A rule carrying `band` runs Their % from -100% (the Floor) through 0% (the Median Price, the Set Price renamed in
   copy) to +100% (the Ceiling), in even percentage steps: bandTop below. Its Ceiling is a curve struck on a TYPED anchor, the supplier's
   price for a 12.5-unit lot a unit, never COGS: bandCeiling. A rule with no band keeps -30% to +30% and `ceilingX` times the Floor.
   liftRange is the one place the range is read. driftOk(v, R) asks whether v is a % on R's book; with NO rule it takes the widest
   range, so a reader that forgot its rule can never read a held salt figure as nought and move a price (a gate always hands its rule). */
pub const BAND_MIN: f64 = -(1.0);

pub const BAND_MAX: f64 = 1.0;

pub fn liftRange(R: V) -> V {
    return if R.t() && R.get(k::band).t() { js::objects::lit(&[k::min, k::max], &[V::num(BAND_MIN), V::num(BAND_MAX)]) } else { js::objects::lit(&[k::min, k::max], &[V::num(LIFT_MIN), V::num(LIFT_MAX)]) };
}

pub fn driftOk(v: V, R: V) -> bool {
    let _r = js::Region::new();
    let g: V = if R.t() { liftRange(R) } else { js::objects::lit(&[k::min, k::max], &[V::num(BAND_MIN), V::num(BAND_MAX)]) };
    return ((v.is_num() && v.n().is_finite()) && (v.n() >= (g.get(k::min).n() - 1e-9))) && js::le(v, js::add(g.get(k::max), V::num(1e-9)));
}

/* THE CEILING ON A BAND. C.supplier is the anchor he types, {units, total}: 700 for 12.5 units, 56 a unit. C.rates are the
   Ceiling's rate a unit at sizes, typed at an anchor of C.per (his two ends: 200 at half a unit, 100 at 12.5, then 83.93 at
   100), sliding in the log of size between them and flat beyond; the rate moves with the anchor in proportion. Unrounded here: the walk
   takes the ORDER TOTAL down to the grid and never under the Floor. Null for a rule with no such curve. */
/* HIS DECISION (the dynamic Median, rule S3b; docs/median-dynamic-question.md): THE DAY'S SCALE. P.dynamic.f is the day's
   1-unit price over 125 (the snapshot's dynamicOf), and it multiplies the whole band: the median curve with his points, the low curve and the
   Ceiling, so every size and every customer's % keeps its place. The Floor and a partner's schedule never read it. 1 where the policy carries none. */
pub fn dynF(P: V) -> f64 {
    let f: f64 = if P.t() && P.get(k::dynamic).t() { P.get(k::dynamic).get(k::f).n() } else { NAN };
    return if (f > 0.0) && f.is_finite() { f } else { 1.0 };
}

/* HIS WORD (the Median's limit: "+- 20", "the median price should be 120, while the min and max should be 100 and 140"):
   THE DAY'S LIMIT, arithmetic alone. L is the rule's dynamic.limit {rm, round}; centre his 1-unit point (dynCentre); raw the day's base, demand and
   stock summed to 2 places. The 1-unit price is raw to the nearest `round` (a half goes up), held within `rm` of the centre. `held` says which
   end held it, and only where the nearest step was past that end: a sum that rounds onto an end is not held. The snapshot's dynamicOf and the
   drafter's reading of a new 1-unit point both read this one function. */
pub fn dayLimit(L: V, centre: V, raw: f64) -> V {
    let rm: f64 = L.get(k::rm).n();
    let to: f64 = if L.get(k::round).n() > 0.0 { L.get(k::round).n() } else { 5.0 };
    let lo: f64 = js::fix(centre.n() - rm, 2);
    let hi: f64 = js::fix(js::figure(js::add(centre, V::num(rm)), k::toFixed), 2);
    let near: f64 = js::fix(js::round((raw / to) + 1e-9) * to, 2);
    return js::objects::lit(&[k::one, k::lo, k::hi, k::step, k::held], &[V::num(js::min(hi, js::max(lo, near))), V::num(lo), V::num(hi), V::num(to), if near > (hi + 1e-9) { s!("top") } else { if near < (lo - 1e-9) { s!("bottom") } else { NULL } }]);
}

/* HIS WORD ("the day's variance should be limited to 10"): THE LIMIT IN FORCE ON DAY t. L is the rule's dynamic.limit; each line of its
   `then` ({from, rm}, `round` too where it changes) replaces what it names from its own day, the latest day that has come winning. The first limit
   before any line's day, so a day already quoted keeps the limit it was quoted under. */
pub fn limitOn(L: V, t: V) -> V { js::tidy(|| -> V {
    let b: &Cell<V> = &Cell::new(L);
    js::arrays::for_each(js::or(js::and(L, || L.get(k::then)), || js::arrays::new(0)), &|s: V, _: f64| {
        if (s.t() && js::ge(t.text(), s.get(k::from).text())) && js::ge(s.get(k::from).text(), b.get().get(k::from).text()) { b.set(js::objects::merge(&[b.get(), s])); }
    });
    return b.get();
}) }

/* the limit's centre on a rule as the snapshot hands it (ruleFor: his points merged in, the newest a size): his priced point at 1 unit, else the
   dynamic rule's `one` (125) */
/* the day's base on a centre: the centre times the 28-day lot blend over the typed supplier's price, the centre itself with no lot in the window.
   The snapshot's dynamicOf and dayLimitOn below read this one line. */
pub fn dayBase(centre: V, blend: V, anchor: f64) -> V { return if !blend.nil() { V::num((centre.n() * blend.n()) / anchor) } else { centre }; }

/* THE DAY'S 1 UNIT STRUCK AGAIN ON ANOTHER CENTRE, from what a policy carries of the day (dynamicCarried: the blend, demand and stock, each as rounded
   there, so a sum on a half step can read a step apart from the day's own): the drafter's reading of a new point at 1 unit, which becomes the centre.
   R is the rule and t the day whose limit holds it (the point's own); null where it has no limit or the policy carries none of the three. */
pub fn dayLimitOn(R: V, centre: V, dy: V, t: V) -> V { js::tidy_page!({
    let L: V = limitOn(js::and(js::and(R, || R.get(k::dynamic)), || R.get(k::dynamic).get(k::limit)), t);
    if ((((!L.t() || !(L.get(k::rm).n() > 0.0)) || !dy.t()) || !dy.get(k::demand).is_num()) || !dy.get(k::stock).is_num()) || !(js::is_in(s!("blend"), dy)) { return NULL; }
    let sup: V = js::and(js::and(R.get(k::band), || R.get(k::band).get(k::ceiling)), || R.get(k::band).get(k::ceiling).get(k::supplier));
    let anchor: f64 = if sup.t() && (sup.get(k::total).n() > 0.0) { sup.get(k::total).n() } else { 700.0 };
    return dayLimit(L, centre, js::fix(js::figure(js::add(js::add(dayBase(centre, dy.get(k::blend), anchor), dy.get(k::demand)), dy.get(k::stock)), k::toFixed), 2));
}) }

pub fn dynCentre(R: V) -> f64 {
    let _r = js::Region::new();
    let pt: V = js::nth(js::arrays::filter(js::or(js::and(R, || R.get(k::points)), || js::arrays::new(0)), &|x: V, _: f64| -> bool { (js::fixed(js::nth(x, 0.0).n(), 4).is(s!("1.0000")) && (js::nth(x, 2.0).n() > 0.0)) && js::nth(x, 2.0).n().is_finite() }), 0.0);
    let one: f64 = js::or_n(js::n_and(js::and(R, || R.get(k::dynamic)), || R.get(k::dynamic).get(k::one).n()), || 125.0);
    return if pt.t() { js::nth(pt, 2.0).n() } else { one };
}

pub fn bandCeiling(q: V, R: V, f: f64) -> V { js::tidy_page!({
    let B: V = js::and(js::and(R, || R.get(k::band)), || R.get(k::band).get(k::ceiling));
    let s: f64 = bandScale(R) * (if (f > 0.0) && f.is_finite() { f } else { 1.0 });
    if (!B.t() || !(q.n() > 0.0)) || !(s > 0.0) { return NULL; }
    let r: V = curveRate(B.get(k::rates), q);
    return if r.nil() { NULL } else { V::num((r.n() * s) * q.n()) };
}) }

/* the typed supplier's price over `per`: what every reference curve on a band is scaled by (1 while he types 700 for 12.5 at 56) */
pub fn bandScale(R: V) -> f64 {
    let B: V = js::and(js::and(R, || R.get(k::band)), || R.get(k::band).get(k::ceiling));
    if !B.t() { return NAN; }
    let anchor: f64 = if B.get(k::supplier).t() && (B.get(k::supplier).get(k::units).n() > 0.0) { B.get(k::supplier).get(k::total).n() / B.get(k::supplier).get(k::units).n() } else { NAN };
    let per: f64 = B.get(k::per).n();
    return if (anchor > 0.0) && (per > 0.0) { anchor / per } else { NAN };
}

/* a reference rate at q off [[size, a unit]] nodes, linear in the log of size between them and flat beyond; null with none */
pub fn curveRate(rates: V, q: V) -> V { js::tidy(|| -> V {
    let pts: V = js::arrays::sort(js::arrays::filter(js::arrays::map(js::or(rates, || js::arrays::new(0)), &|x: V, _: f64| -> V { js::arrays::of(&[V::num(js::nth(x, 0.0).n()), V::num(js::nth(x, 1.0).n())]) }), &|x: V, _: f64| -> bool { ((js::nth(x, 0.0).n() > 0.0) && (js::nth(x, 1.0).n() > 0.0)) && js::nth(x, 1.0).n().is_finite() }), &|a: V, b: V| -> f64 { js::nth(a, 0.0).n() - js::nth(b, 0.0).n() });
    if !(js::t(js::arrays::length(pts))) || !(q.n() > 0.0) { return NULL; }
    if !(js::gt(q, js::nth(js::nth(pts, 0.0), 0.0))) { return js::nth(js::nth(pts, 0.0), 1.0); }
    {
        let mut i: f64 = 0.0;
        while i < (js::arrays::length(pts) - 1.0) {
            js::host::turn();
            if js::lt(q, js::nth(js::nth(pts, i + 1.0), 0.0)) {
                let a: V = js::nth(pts, i);
                let b: V = js::nth(pts, i + 1.0);
                return js::add(js::nth(a, 1.0), V::num(((js::nth(b, 1.0).n() - js::nth(a, 1.0).n()) * js::log(q.n() / js::nth(a, 0.0).n())) / js::log(js::nth(b, 0.0).n() / js::nth(a, 0.0).n())));
            }
            i = i + 1.0;
        }
    }
    return js::nth(js::nth(pts, js::arrays::length(pts) - 1.0), 1.0);
}) }

/* HIS DECISION: THREE REFERENCE CURVES. On a band carrying `median` and `low` beside `ceiling`, each is a unit at sizes at
   the same `per` and scaled by the same typed supplier's price: the Median Price is the median curve (0%), -100% the low curve and +100% the
   Ceiling. His re-anchored points (R.points, [size, multiple of the COGS Floor there], the MARKET document's) are struck into the median
   curve as nodes at their sizes, so a point still pins the Median where he put it. Null where the rule has no such curve.
   HIS DECISION (the interim Hold, until the dynamic Median he asked to have simulated first): A POINT HE TYPED HOLDS HIS PRICE
   WHATEVER A LOT COSTS. Its node is his price over the size and the scale, so the Median there is his price: a cheap lot no longer cuts it
   (p079, 50.00 a unit, took 70 at half a unit to 55, and 125 at 1 unit to 105), nor does a costlier one lift it. The lot
   still reads in two places: the Floor, which holds the Median where it rises over a point, and the walk's margin lift over the smaller
   sizes, which can lift a point above half a unit (his one point is at half a unit, the smallest, so nothing lifts it). Retyping the
   supplier's price moves the curves but not his points. A point with no price (a rule's own, none on salt) keeps its multiple of the
   COGS Floor. */
/* the curves are scaled by the day's f (dynF) beside the typed supplier's price, and a point he typed is his
   price on a day when 1 unit is 125 (scale 1), so its node is struck on the typed scale alone and moves with the band like every other node. */
pub fn bandCurves(R: V, C: V, P: V) -> V { js::tidy(|| -> V {
    let B: V = js::and(R, || R.get(k::band));
    let s0: f64 = bandScale(R);
    let s: f64 = s0 * dynF(P);
    if ((!B.t() || !(B.get(k::median).t())) || !(B.get(k::low).t())) || !(s > 0.0) { return NULL; }
    let by: V = js::objects::new(0);
    js::arrays::for_each(js::or(B.get(k::median).get(k::rates), || js::arrays::new(0)), &|x: V, _: f64| { js::put(by, js::fixed(js::nth(x, 0.0).n(), 4), js::arrays::of(&[V::num(js::nth(x, 0.0).n()), V::num(js::nth(x, 1.0).n())])); });
    js::arrays::for_each(js::or(R.get(k::points), || js::arrays::new(0)), &|x: V, _: f64| {
        let q: f64 = js::nth(x, 0.0).n();
        let m: f64 = js::nth(x, 1.0).n();
        let pr: f64 = js::nth(x, 2.0).n();
        if ((q > 0.0) && (pr > 0.0)) && pr.is_finite() { js::put(by, js::fixed(q, 4), js::arrays::of(&[V::num(q), V::num((pr / q) / s0)])); } else if ((q > 0.0) && (m > 0.0)) && m.is_finite() { js::put(by, js::fixed(q, 4), js::arrays::of(&[V::num(q), V::num(((m * floorBase(V::num(q), C, P)) / q) / s)])); }
    });
    return js::objects::lit(&[k::s, k::median, k::low], &[V::num(s), js::arrays::map(js::objects::keys_of(by), &|k: V, _: f64| -> V { js::at(by, k) }), B.get(k::low).get(k::rates)]);
}) }

/* A PLACE ON THE BAND. k is the %, -1 to +1; M the Median Price at the size as quoted, lo the Floor and hi the Ceiling there. Above
   nought the price is M times (hi/M) to the power k, below it M times (lo/M) to the power -k: every 10 points is the same percentage
   step at that size, -100% is the Floor and +100% the Ceiling. The walk then takes it down to the grid and holds it. */
pub fn bandTop(M: V, lo: V, hi: V, k: V) -> V {
    if !(M.n() > 0.0) || !k.t() { return M; }
    let end: f64 = if k.n() < 0.0 { lo.n() } else { hi.n() };
    let t: f64 = js::min(1.0, js::abs(k.n()));
    return if end > 0.0 { V::num(M.n() * js::pow(end / M.n(), t)) } else { M };
}

/* the place on the band a price sits at: bandTop read backwards, held -1 to +1; nought where the posts leave no room */
pub fn bandPct(price: V, lo: V, M: V, hi: V) -> f64 {
    if !(price.n() > 0.0) || !(M.n() > 0.0) { return 0.0; }
    let end: f64 = if js::lt(price, M) { lo.n() } else { hi.n() };
    if !(end > 0.0) || (js::abs(js::log(end / M.n())) < 1e-12) { return 0.0; }
    let t: f64 = js::log(price.n() / M.n()) / js::log(end / M.n());
    return (if js::lt(price, M) { -(1.0) } else { 1.0 }) * js::min(1.0, js::max(0.0, t));
}

/* THE RANGE IN WORDS, for a refusal, and THE UNIT A FIGURE TRAVELS WITH: a band book's figure is sent as "band", so a
   page cached from before that unit, which still sends "pct" meaning the old -30% to +30% curve, is told apart by unit and never by time. */
pub fn rangeSay(R: V) -> V {
    let g: V = liftRange(R);
    let a: f64 = js::round(g.get(k::min).n() * 100.0);
    let b: f64 = js::round(g.get(k::max).n() * 100.0);
    return js::objects::lit(&[k::pct, k::plain, k::num], &[js::cat(&[V::num(a), s!("% to +"), V::num(b), s!("%")]), js::cat(&[V::num(a), s!(" to +"), V::num(b)]), js::cat(&[g.get(k::min), s!(" to "), g.get(k::max)])]);
}

pub fn unitOf(R: V) -> V { return if R.t() && R.get(k::band).t() { s!("band") } else { s!("pct") }; }

pub fn unitOk(R: V, u: V) -> bool { return if R.t() && R.get(k::band).t() { u.is(s!("band")) } else { u.is(s!("pct")) || u.is(s!("band")) }; }

/* ============ HIS DECISION: THEIR % RUNS ON HIS CURVE, ON EVERY BOOK ============
   A book takes Their % when its rule is a Set Price (`drift`) or carries `pct` (a stated board, oil, candy and rice): pctBook.
   On a Set Price, `ends` {low:[at the first point, at the last], high:[...]} are the multiples of the Floor he set for -30% and
   +30%; each end curve keeps the Set Price's own shape (the share s of the way the Set Price sits between its first and last
   multiples, the same share between the end's two), and a % is that share of the way from the Set Price to its end, so every
   5% step is an equal step at every size. A rule with no `ends` keeps the multiple times (1 + %).
   On a stated board, `shares` {low:[at the smallest rung, at the largest], high:[...]} are what -30% and +30% make of his typed
   board, sliding in the log of size between the two rungs and flat beyond them, and a % is that share of the way from the board. */
pub fn pctBook(R: V) -> bool { return !(!(R.t() && (R.get(k::drift).t() || R.get(k::pct).t()))); }

/* ============ THE TIERS (his pick "Hold, and show me how low I can go"; the rule's `tiers`) ============
   A customer's figure on a band is a % (driftOk) or, once he places them, a tier's key. tierAt(R, v) is that tier or null; markOk asks whether v is
   either; markPct is the % it stands for (the tier's own place on the band), null for neither. */
pub fn tierAt(R: V, v: V) -> V { js::tidy(|| -> V {
    let T: V = js::and(js::and(R, || R.get(k::band)), || R.get(k::tiers));
    return if ((T.t() && T.get(k::card).t()) && T.get(k::list).is_arr()) && v.is_text() { js::or(js::arrays::find(T.get(k::list), &|t: V, _: f64| -> bool { (t.t() && js::same(t.get(k::k), v)) && (t.get(k::over).n() > 0.0) }), || NULL) } else { NULL };
}) }

pub fn markOk(v: V, R: V) -> bool {
    let _r = js::Region::new();
    return driftOk(v, R) || !(!(tierAt(R, v).t()));
}

pub fn markPct(v: V, R: V) -> V { js::tidy_page!({
    if driftOk(v, R) { return V::num(v.n()); }
    let t: V = tierAt(R, v);
    return if t.t() { t.get(k::pct) } else { NULL };
}) }

/* what a customer at card.at a unit pays for q: a straight line in size between the card's sizes, the end sizes' rates beyond them */
pub fn tierCard(R: V, q: V) -> V { js::tidy(|| -> V {
    let S: V = R.get(k::tiers).get(k::card).get(k::sizes);
    let n: f64 = S.get(k::length).n() - 1.0;
    if js::le(q, js::nth(js::nth(S, 0.0), 0.0)) { return V::num((js::nth(js::nth(S, 0.0), 1.0).n() * q.n()) / js::nth(js::nth(S, 0.0), 0.0).n()); }
    {
        let mut i: f64 = 1.0;
        while i <= n {
            js::host::turn();
            if js::le(q, js::add(js::nth(js::nth(S, i), 0.0), V::num(1e-9))) {
                return js::add(js::nth(js::nth(S, i - 1.0), 1.0), V::num(((js::nth(js::nth(S, i), 1.0).n() - js::nth(js::nth(S, i - 1.0), 1.0).n()) * (q.n() - js::nth(js::nth(S, i - 1.0), 0.0).n())) / (js::nth(js::nth(S, i), 0.0).n() - js::nth(js::nth(S, i - 1.0), 0.0).n())));
            }
            i = i + 1.0;
        }
    }
    return V::num((js::nth(js::nth(S, n), 1.0).n() * q.n()) / js::nth(js::nth(S, n), 0.0).n());
}) }

/* A TIER'S TOTAL AT q OVER A LOT AT `lot` A UNIT, to the nearest of the book's steps: over the rule's own lot it is the price held, and every amount a
   lot costs less comes off once a unit. */
pub fn heldTotal(q: V, P: V, t: V, lot: f64) -> f64 {
    let _r = js::Region::new();
    let T: V = P.get(k::tierRule).get(k::tiers);
    let to: f64 = P.get(k::LADDER).get(k::round).get(k::to).n();
    return js::round(((((tierCard(P.get(k::tierRule), q).n() * js::add(T.get(k::lot), t.get(k::over)).n()) / T.get(k::card).get(k::at).n()) - ((T.get(k::lot).n() - lot) * q.n())) / to) + 1e-9) * to;
}

/* the 1 unit price an order of q for `goods` reads as, and the tier nearest it, the ends taking what is past them */
pub fn tierLevel(R: V, q: V, goods: f64) -> f64 {
    let _r = js::Region::new();
    return (goods / tierCard(R, q).n()) * R.get(k::tiers).get(k::card).get(k::at).n();
}

pub fn tierNear(R: V, level: f64) -> V { js::tidy(|| -> V {
    let L: V = js::arrays::sort(js::arrays::slice(R.get(k::tiers).get(k::list), 0.0, f64::INFINITY), &|a: V, b: V| -> f64 { a.get(k::over).n() - b.get(k::over).n() });
    let at = move |t: V| -> V { js::add(R.get(k::tiers).get(k::lot), t.get(k::over)) };
    return js::arrays::reduce(L, &|m: V, t: V, _: f64| -> V { if js::abs(at(t).n() - level) <= (js::abs(at(m).n() - level) + 1e-9) { t } else { m } }, js::nth(L, 0.0));
}) }

/* what a lot costs him now, for the tiers: the unsold lots he strikes the Floor on, else the latest lot */
pub fn tierLot(C: V) -> f64 { return if C.get(k::floorCost).t() { C.get(k::floorCost).get(k::rate).n() } else { C.get(k::landed).n() }; }

/* HOW LOW HE CAN GO at q for a customer on t: the same tier over what the unsold lots cost now, never under the Floor and never over the price held.
   His alone to see, and no quote reads it. */
pub fn tierLow(q: V, C: V, P: V, k: V) -> V { js::tidy_page!({
    let t: V = tierAt(js::and(P, || P.get(k::tierRule)), k);
    if !t.t() || !(q.n() > 0.0) { return NULL; }
    let to: f64 = P.get(k::LADDER).get(k::round).get(k::to).n();
    let held: V = quoteAt(q, C, P, k);
    let lot: f64 = tierLot(C);
    if held.nil() || !lot.is_finite() { return NULL; }
    return V::num(js::fix(js::min(held.n(), js::max(heldTotal(q, P, t, lot), js::ceil((floorTotal(q, C, P, UNDEF, UNDEF) / to) - 1e-9) * to)), 2));
}) }

/* THE GUARD, on order totals at one size: from the partner's price up, each tier is its own price or `gap` over the tier under it, whichever is
   higher. `own` is each tier's own price, lowest first; null where any is unpriced. */
pub fn tierGuard(partner: V, own: V, gap: V) -> V { js::tidy(|| -> V {
    let mut p: V = partner;
    for v in js::arrays::Iter::of(own) {
        if ((p.nil() || !(p.n().is_finite())) || v.nil()) || !(v.n().is_finite()) { return NULL; }
        p = V::num(js::max(v.n(), js::add(p, gap).n()));
    }
    return if p.nil() || !(p.n().is_finite()) { NULL } else { V::num(js::fix(js::figure(p, k::toFixed), 2)) };
}) }

pub fn pctPos(pct: V, R: V) -> V {
    let g: V = liftRange(R);
    let k: f64 = if driftOk(pct, js::or(R, || js::objects::new(0))) { js::max(g.get(k::min).n(), js::min(g.get(k::max).n(), pct.n())) } else { 0.0 };
    return js::objects::lit(&[k::k, k::t], &[V::num(k), if k < 0.0 { V::num(k / g.get(k::min).n()) } else { if k > 0.0 { V::num(k / g.get(k::max).n()) } else { V::num(0.0) } }]);
}

pub fn endPair(e: V) -> V { js::tidy(|| -> V {
    return if (e.is_arr() && js::is_n(e.get(k::length), 2.0)) && js::arrays::every(e, &|v: V, _: f64| -> bool { (v.is_num() && v.n().is_finite()) && (v.n() > 0.0) }) { e } else { NULL };
}) }

pub fn driftMultiple(q: V, R: V, pct: V) -> V { js::tidy(|| -> V {
    let m: V = setMultiple(q, R);
    let x: V = pctPos(pct, R);
    if !R.t() || !(R.get(k::ends).t()) { return V::num(m.n() * js::add(V::num(1.0), x.get(k::k)).n()); }
    if !(x.get(k::t).t()) { return m; }
    let end: V = endPair(if x.get(k::k).n() < 0.0 { R.get(k::ends).get(k::low) } else { R.get(k::ends).get(k::high) });
    if !end.t() { return m; }
    let pts: V = js::arrays::sort(js::arrays::filter(js::arrays::map(js::or(R.get(k::points), || js::arrays::new(0)), &|v: V, _: f64| -> V { js::arrays::of(&[V::num(js::nth(v, 0.0).n()), V::num(js::nth(v, 1.0).n())]) }), &|v: V, _: f64| -> bool { (js::nth(v, 0.0).n() > 0.0) && js::nth(v, 1.0).n().is_finite() }), &|a: V, b: V| -> f64 { js::nth(a, 0.0).n() - js::nth(b, 0.0).n() });
    let mA: f64 = if js::t(js::arrays::length(pts)) { js::nth(js::nth(pts, 0.0), 1.0).n() } else { m.n() };
    let mB: f64 = if js::t(js::arrays::length(pts)) { js::nth(js::nth(pts, js::arrays::length(pts) - 1.0), 1.0).n() } else { m.n() };
    let s: f64 = if js::abs(mA - mB) < 1e-9 { 0.0 } else { (m.n() - mB) / (mA - mB) };
    return js::add(m, V::num(x.get(k::t).n() * (js::add(js::nth(end, 1.0), V::num(s * (js::nth(end, 0.0).n() - js::nth(end, 1.0).n()))).n() - m.n())));
}) }

pub fn shareAt(q: V, R: V, pct: V) -> f64 {
    let _r = js::Region::new();
    let x: V = pctPos(pct, R);
    if ((!(x.get(k::t).t()) || !R.t()) || !(R.get(k::shares).t())) || !(q.n() > 0.0) { return 1.0; }
    let end: V = endPair(if x.get(k::k).n() < 0.0 { R.get(k::shares).get(k::low) } else { R.get(k::shares).get(k::high) });
    if !end.t() { return 1.0; }
    let rungs: V = js::arrays::sort(js::arrays::filter(js::arrays::map(js::or(R.get(k::rungs), || js::arrays::new(0)), &|a0: V, _: f64| -> V { V::num(a0.n()) }), &|v: V, _: f64| -> bool {
        let v: f64 = v.n();
        v > 0.0
    }), &|a: V, b: V| -> f64 {
        let a: f64 = a.n();
        let b: f64 = b.n();
        a - b
    });
    if !(js::t(js::arrays::length(rungs))) { return 1.0; }
    let a: V = js::nth(rungs, 0.0);
    let b: V = js::nth(rungs, js::arrays::length(rungs) - 1.0);
    let u: f64 = if js::le(q, a) || js::le(b, a) { 0.0 } else { if js::ge(q, b) { 1.0 } else { js::log(q.n() / a.n()) / js::log(b.n() / a.n()) } };
    return 1.0 + (x.get(k::t).n() * (js::add(js::nth(end, 0.0), V::num((js::nth(end, 1.0).n() - js::nth(end, 0.0).n()) * u)).n() - 1.0));
}

pub fn driftWalk(sizes: V, C: V, P: V, pct: V) -> V { js::tidy(|| -> V {
    let R: V = js::or(P.get(k::tierRule), || js::objects::new(0));
    let to: f64 = P.get(k::LADDER).get(k::round).get(k::to).n();
    let up = move |v: f64| -> f64 { js::ceil((v / to) - 1e-9) * to };
    let down = move |v: f64| -> f64 { js::floor((v / to) + 1e-9) * to };
    let cx: f64 = if R.get(k::ceilingX).n() > 0.0 { R.get(k::ceilingX).n() } else { 3.0 };
    let band: bool = !(!(R.get(k::band).t()));
    let k: V = pctPos(pct, R).get(k::k);
    /* THE PRICE BAND'S VERSION 2, THE MARKET MOVE: P.market is the day's move in points of the scale
         (the snapshot's marketOf, -0.15 to +0.2), read on a band alone. The Median moves to that place between the Floor and the Ceiling, walked by the
         same laws on a path of its own; a customer's % is then a place between the Floor, the MOVED Median and the Ceiling (their % rides
         on it), so -100% stays the Floor and +100% the Ceiling, and a partner, quoted his own schedule apart from this walk (partnerTotal), never moves. */
    let mk: f64 = if (band && P.get(k::market).is_num()) && P.get(k::market).n().is_finite() { js::max(BAND_MIN, js::min(BAND_MAX, P.get(k::market).n())) } else { 0.0 };
    /* THE PRICE BAND'S VERSION 3, THE PRICE TEST (5): P.test {q, rm} moves the
         Median at that one size by rm, riding on the day's move; the walk's running state is left as it was untested, so no other size moves, and their % rides on the tested Median there */
    let tq: V = if (((band && P.get(k::test).t()) && P.get(k::test).get(k::rm).is_num()) && P.get(k::test).get(k::rm).n().is_finite()) && (P.get(k::test).get(k::q).n() > 0.0) { V::num(P.get(k::test).get(k::q).n()) } else { NULL };
    let tk: f64 = if !tq.nil() { js::max(-(50.0), js::min(50.0, P.get(k::test).get(k::rm).n())) } else { 0.0 };
    let rS: &Cell<f64> = &Cell::new(f64::INFINITY);
    let rP: &Cell<f64> = &Cell::new(f64::INFINITY);
    let mS: &Cell<V> = &Cell::new(V::num(-f64::INFINITY));
    let mP: &Cell<V> = &Cell::new(V::num(-f64::INFINITY));
    let rM: &Cell<f64> = &Cell::new(f64::INFINITY);
    let mM: &Cell<V> = &Cell::new(V::num(-f64::INFINITY));
    let cv: V = if band { bandCurves(R, C, P) } else { NULL };
    return js::arrays::map(sizes, &|q: V, _: f64| -> V {
        /* fb is the COGS Floor the multiples, the margin lift and the Ceiling are struck on; fl is the Floor the price is held over */
        /* on a band the Ceiling is the curve on the supplier's price (bandCeiling), else ceilingX times the COGS Floor; either way down to the grid, never under the Floor */
        let fl: f64 = floorTotal(q, C, P, UNDEF, UNDEF);
        let fb: f64 = floorBase(q, C, P);
        let bc: V = if band { bandCeiling(q, R, dynF(P)) } else { NULL };
        let ceil: f64 = js::fix(js::figure(if !bc.nil() { bc } else { V::num(cx * fb) }, k::toFixed), 4);
        let lo: f64 = up(priceFloor(q, C, P));
        let hi: f64 = js::max(down(ceil), lo);
        let m: f64 = setMultiple(q, R).n();
        /* on his three curves the Median's target is the median curve's total, and -100% is the low curve's, down to the grid. The low
               end may sit under the Floor (-100% is the low curve); the Median and the Ceiling are still held over the Floor. */
        let medTop: f64 = if cv.t() { (curveRate(cv.get(k::median), q).n() * cv.get(k::s).n()) * q.n() } else { fb * m };
        let loB: f64 = if cv.t() { down(js::fix((curveRate(cv.get(k::low), q).n() * cv.get(k::s).n()) * q.n(), 2)) } else { lo };
        /* top is the floor times the multiple at this %: on his ends the engine's driftMultiple, else fl*m*(1+k) in that order, as it always was */
        let step = move |r: f64, mg: V, top: f64, least: V| -> V {
            let rate: f64 = js::min(r, top / q.n());
            /* to 2 places before rounding down, so a point stored to six places (70 at 0.5 unit is x 2.333333 on a 30 base,
                     69.99999) quotes his 70 and not 65 */
            let mut p: f64 = down(js::fix(rate * q.n(), 2));
            if mg.n() > (-f64::INFINITY) { p = js::max(p, up(js::fix(js::figure(js::add(V::num(fb), mg), k::toFixed), 2))); }
            let capped: bool = p > (hi + 1e-9);
            p = js::min(js::max(p, if !least.nil() { least.n() } else { lo }), hi);
            /* where the Ceiling holds the price, the running rate follows it down to the Ceiling's own, so the next size is held to it: the
                     Ceiling's rate rises with the Floor's round-up (3 times a step), and without this a high % could be quoted more a unit on more units */
            return js::objects::lit(&[k::rate, k::p, k::mg], &[if capped { V::num(js::min(rate, hi / q.n())) } else { V::num(rate) }, V::num(p), V::num(js::max(mg.n(), p - fb))]);
        };
        let s0: V = step(rS.get(), mS.get(), medTop, UNDEF);
        rS.set(s0.get(k::rate).n());
        mS.set(s0.get(k::mg));
        /* the band's -100% post at this size: the low curve (never over the Median as walked), else the Floor */
        let loP: f64 = if cv.t() { js::min(loB, s0.get(k::p).n()) } else { lo };
        /* the moved Median: a place mk on the band over the plain one, held on its own side of it (a rise never under it, a fall never over it) */
        let mut s: V = s0;
        if js::abs(mk) > 1e-9 {
            let z: V = step(rM.get(), mM.get(), bandTop(s0.get(k::p), V::num(loP), V::num(hi), V::num(mk)).n(), UNDEF);
            rM.set(z.get(k::rate).n());
            mM.set(z.get(k::mg));
            s = js::objects::lit(&[k::rate, k::mg, k::p], &[z.get(k::rate), z.get(k::mg), if mk > 0.0 { V::num(js::max(z.get(k::p).n(), s0.get(k::p).n())) } else { V::num(js::min(z.get(k::p).n(), s0.get(k::p).n())) }]);
        }
        /* the tested Median at its size alone: the day's Median and tk, held between the Floor and the Ceiling and on its own side */
        let tested: bool = (!tq.nil() && (js::abs(q.n() - tq.n()) < 1e-9)) && (js::abs(tk) > 1e-9);
        if tested {
            let t: f64 = js::min(js::max(js::add(s.get(k::p), V::num(tk)).n(), lo), hi);
            s = js::objects::lit(&[k::rate, k::mg, k::p, k::untested], &[s.get(k::rate), s.get(k::mg), if tk > 0.0 { V::num(js::max(t, s.get(k::p).n())) } else { V::num(js::min(t, s.get(k::p).n())) }, s.get(k::p)]);
        }
        let mut p: V = s.get(k::p);
        /* on a band their % is a place between the three posts as quoted at this size (bandTop over the walked Median, the Floor and the Ceiling) */
        if js::abs(k.n()) > 1e-9 {
            let lw: f64 = if cv.t() { js::min(loB, s.get(k::p).n()) } else { lo };
            let x: V = step(rP.get(), mP.get(), if band { bandTop(s.get(k::p), V::num(lw), V::num(hi), k).n() } else { if R.get(k::ends).t() { fb * driftMultiple(q, R, k).n() } else { (fb * m) * js::add(V::num(1.0), k).n() } }, V::num(lw));
            /* at the tested size the % path's state is the one the untested Median gives, so the next size never feels the test */
            if tested {
                let lu: f64 = if cv.t() { js::min(loB, s.get(k::untested).n()) } else { lo };
                let u: V = step(rP.get(), mP.get(), bandTop(s.get(k::untested), V::num(lu), V::num(hi), k).n(), V::num(lu));
                rP.set(u.get(k::rate).n());
                mP.set(u.get(k::mg));
            } else {
                rP.set(x.get(k::rate).n());
                mP.set(x.get(k::mg));
            }
            p = x.get(k::p);
            /* THE % NEVER CROSSES THE MEDIAN, AND -100% IS THE FLOOR ITSELF. The place is struck on the Median as quoted, which is rounded, so
                     the % path's running rate can sit a hair under the Median's own where the Ceiling holds the Median: a lift is then held at the Median or over
                     it, size by size (a discount cannot pass it: its target, its rate and its margin are each the Median's or less). And the margin lift is not the Floor's business: at -100% the price is the Floor,
                     on any cost; on his three curves it is the low curve, which may sit under the Floor. */
            if band { p = if k.n() <= (BAND_MIN + 1e-9) { V::num(lw) } else { if k.n() > 0.0 { V::num(js::max(p.n(), s.get(k::p).n())) } else { p } }; }
        }
        return js::objects::assign_all(js::objects::lit(&[k::q, k::floor, k::ceiling, k::set, k::p, k::d], &[q, V::num(js::fix(fl, 2)), V::num(js::fix(if band { hi } else { ceil }, 2)), s.get(k::p), p, k]), &[if cv.t() { js::objects::lit(&[k::low], &[V::num(js::min(loB, s.get(k::p).n()))]) } else { js::objects::new(0) }, if (js::abs(mk) > 1e-9) || tested { js::objects::lit(&[k::plain], &[s0.get(k::p)]) } else { js::objects::new(0) }, if js::abs(mk) > 1e-9 { js::objects::lit(&[k::market], &[V::num(mk)]) } else { js::objects::new(0) }, if tested { js::objects::lit(&[k::test], &[V::num(tk)]) } else { js::objects::new(0) }, if band && (js::abs(dynF(P) - 1.0) > 1e-9) { js::objects::lit(&[k::scale], &[V::num(dynF(P))]) } else { js::objects::new(0) }]);
    });
}) }

/* ============ HIS DECISION: ANY QUANTITY AT AN AUTOMATIC PRICE ============
   A book's TIER_RULE may carry `grid`, {min, step, max}: every size from min to max in steps of step is a quantity a
   customer may type on the Counter and be quoted at once. Above max the only way in is Negotiate. The grid is read
   here and nowhere else: gridOf checks it, gridSizes lists it, onGrid says whether a size is one of its points. */
pub fn gridOf(R: V) -> V { js::tidy(|| -> V {
    let G: V = js::and(R, || R.get(k::grid));
    if !G.t() || !js::is_object(G) { return NULL; }
    let min: f64 = G.get(k::min).n();
    let step: f64 = G.get(k::step).n();
    let max: f64 = G.get(k::max).n();
    if ((!(min > 0.0) || !(step > 0.0)) || !(max >= min)) || !max.is_finite() { return NULL; }
    /* `multiples` narrows the grid to sizes that are a whole number of any one of them (12 or 30
         pills, N times either). The grid still runs min to max in steps so every point is priced and p[i] stays at min+i*step;
         only the sizes a customer may ORDER are cut (sizeOk), by the Worker, the page and onGrid. */
    let mul: V = if G.get(k::multiples).is_arr() { js::arrays::filter(js::arrays::map(G.get(k::multiples), &|a0: V, _: f64| -> V { V::num(a0.n()) }), &|x: V, _: f64| -> bool {
        let x: f64 = x.n();
        (x > 0.0) && x.is_finite()
    }) } else { js::arrays::new(0) };
    /* `only` (salt, his list: halves to 5, then 6.25 and 12.5, nothing 25 and over) is the sizes that may be ordered up to max: the grid
         keeps its quarter step so the walk keeps its resolution and every point is priced, and the same cut applies. Past max Negotiate
         takes any point of the step. */
    let only: V = if G.get(k::only).is_arr() { js::arrays::filter(js::arrays::map(G.get(k::only), &|a0: V, _: f64| -> V { V::num(a0.n()) }), &|x: V, _: f64| -> bool {
        let x: f64 = x.n();
        (x > 0.0) && x.is_finite()
    }) } else { js::arrays::new(0) };
    let out: V = js::objects::lit(&[k::min, k::step, k::max], &[V::num(min), V::num(step), V::num(max)]);
    if js::t(js::arrays::length(mul)) { js::objects::set(out, k::multiples, mul); }
    if js::t(js::arrays::length(only)) { js::objects::set(out, k::only, only); }
    return out;
}) }

pub fn sizeOk(q: V, G: V) -> bool {
    let _r = js::Region::new();
    if !G.t() { return true; }
    if ((G.get(k::only).t() && G.get(k::only).get(k::length).t()) && js::le(q, js::add(G.get(k::max), V::num(1e-9)))) && !(js::arrays::some(G.get(k::only), &|x: V, _: f64| -> bool {
        let x: f64 = x.n();
        js::abs(x - q.n()) < 0.000001
    })) { return false; }
    return !(G.get(k::multiples).t()) || js::arrays::some(G.get(k::multiples), &|m: V, _: f64| -> bool {
        let m: f64 = m.n();
        js::abs((q.n() / m) - js::round(q.n() / m)) < 0.000001
    });
}

pub fn gridSizes(G: V) -> V { js::tidy(|| -> V {
    if !G.t() { return js::arrays::new(0); }
    let n: f64 = js::round((G.get(k::max).n() - G.get(k::min).n()) / G.get(k::step).n());
    let out: V = js::arrays::new(0);
    {
        let mut i: f64 = 0.0;
        while i <= n {
            js::host::turn();
            js::arrays::push_to(out, V::num(js::fix(js::figure(js::add(G.get(k::min), V::num(i * G.get(k::step).n())), k::toFixed), 6)));
            i = i + 1.0;
        }
    }
    return out;
}) }

pub fn onGrid(q: V, G: V) -> bool {
    let _r = js::Region::new();
    if (!G.t() || !q.is_num()) || !(q.n() > 0.0) { return false; }
    let k: f64 = (q.n() - G.get(k::min).n()) / G.get(k::step).n();
    return (((q.n() >= (G.get(k::min).n() - 1e-9)) && js::le(q, js::add(G.get(k::max), V::num(1e-9)))) && (js::abs(k - js::round(k)) < 0.000001)) && sizeOk(q, G);
}

/* the sizes a drift walk takes up to and including the largest asked for: the rungs and every grid point beneath it, with
   the sizes asked for, smallest first and each once. HIS DECISION: THE WHOLE GRID IS WALKED, so the rate per unit never
   rises from one grid point to the next, and a rung reads what the walk through every point beneath it leaves. */
pub fn walkSizes(R: V, sizes: V) -> V { js::tidy(|| -> V {
    let top: f64 = js::max_of(js::arrays::concat(js::arrays::map(sizes, &|a0: V, _: f64| -> V { V::num(a0.n()) }), &[js::arrays::of(&[V::num(0.0)])]));
    let all: V = js::arrays::sort(js::arrays::concat(js::arrays::filter(js::arrays::concat(js::arrays::map(js::or(R.get(k::rungs), || js::arrays::new(0)), &|a0: V, _: f64| -> V { V::num(a0.n()) }), &[gridSizes(gridOf(R))]), &|x: V, _: f64| -> bool {
        let x: f64 = x.n();
        x <= (top + 0.009)
    }), &[js::arrays::map(sizes, &|a0: V, _: f64| -> V { V::num(a0.n()) })]), &|a: V, b: V| -> f64 {
        let a: f64 = a.n();
        let b: f64 = b.n();
        a - b
    });
    let out: V = js::arrays::new(0);
    js::arrays::for_each(all, &|x: V, _: f64| { if !(js::t(js::arrays::length(out))) || (js::abs(js::nth(out, js::arrays::length(out) - 1.0).n() - x.n()) >= 0.009) { js::arrays::push_to(out, x); } });
    return out;
}) }

/* the drift price at ANY size, walked against every rung and grid point beneath it (walkSizes), as fiveTierAt walks a rung */
pub fn driftAt(q: V, C: V, P: V, d: V) -> V { js::tidy(|| -> V {
    let R: V = P.get(k::tierRule);
    if (!R.t() || !(R.get(k::drift).t())) || !(q.n() > 0.0) { return NULL; }
    let sizes: V = js::arrays::concat(js::arrays::filter(walkSizes(R, js::arrays::of(&[q])), &|r: V, _: f64| -> bool {
        let r: f64 = r.n();
        r < (q.n() - 0.009)
    }), &[js::arrays::of(&[q])]);
    let w: V = driftWalk(sizes, C, P, d);
    return js::nth(w, js::arrays::length(w) - 1.0);
}) }

/* THE AUTOMATIC DRIFT, from a customer's record. IT PRICES NOTHING NOW. The card reads
   its good and bad, and the figure that prices is the % lift he holds or nought. The caller reads the record off the book with
   the desk's own readers (buyerProfile, payDelays, lateOffer, txWrittenOff) and hands the signals in; A is the rule's
   weights. Good, 0 to 1: paid on time (a share of settlements within the term, read only from A.minSettled of them), how
   often, how much, and how many orders, nought when the last is over A.staleDays old. Bad, 0 to 1: the late flag (a half,
   or all of it when the late is a long one), anything written off, and the oldest open overdue over A.overdueDays. The
   drift is A.U times bad less A.D times good times what bad leaves, held within A.cap either way: a late payer is priced up,
   a good record down. */
pub fn autoDrift(s: V, A: V) -> V {
    let a: V = js::or(A, || js::objects::new(0));
    let c1 = move |v: f64| -> f64 { js::min(1.0, js::max(0.0, js::or0(v))) };
    let n = move |k: V, v: f64| -> f64 { if !js::at(a, k).nil() { js::at(a, k).n() } else { v } };
    let x: V = js::or(s, || js::objects::new(0));
    let P: f64 = if js::or0(x.get(k::settled).n()) >= n(s!("minSettled"), 3.0) { c1(js::or0(x.get(k::onTime).n()) / x.get(k::settled).n()) } else { 0.0 };
    let Fq: f64 = c1(js::or0(x.get(k::perMonth).n()) / n(s!("perMonth"), 4.0));
    let V_: f64 = c1(js::or0(x.get(k::unitsPerMonth).n()) / n(s!("unitsPerMonth"), 10.0));
    let T: f64 = if !x.get(k::sinceLastDays).nil() && (x.get(k::sinceLastDays).n() > n(s!("staleDays"), 60.0)) { 0.0 } else { c1(js::or0(x.get(k::orders).n()) / n(s!("orders"), 12.0)) };
    let G: f64 = (((n(s!("wP"), 0.35) * P) + (n(s!("wF"), 0.25) * Fq)) + (n(s!("wV"), 0.2) * V_)) + (n(s!("wT"), 0.2) * T);
    let B: f64 = js::max(js::max(if x.get(k::late).t() { if x.get(k::lateLong).t() { 1.0 } else { 0.5 } } else { 0.0 }, if js::or0(x.get(k::writtenOff).n()) > 0.009 { 1.0 } else { 0.0 }), c1(js::or0(x.get(k::overdueDays).n()) / n(s!("overdueDays"), 14.0)));
    let cap: f64 = n(s!("cap"), 0.5);
    let d: f64 = js::min(cap, js::max(-cap, (n(s!("U"), 0.5) * B) - ((n(s!("D"), 0.5) * G) * (1.0 - B))));
    let r4 = move |v: f64| -> f64 { js::fix(v, 4) };
    return js::objects::lit(&[k::d, k::G, k::B, k::P, k::Fq, k::V, k::T], &[V::num(r4(d)), V::num(r4(G)), V::num(r4(B)), V::num(r4(P)), V::num(r4(Fq)), V::num(r4(V_)), V::num(r4(T))]);
}

/* ============ HIS DECISION: THE ENGINE SUGGESTS A % LIFT AND NEVER SETS ONE ============
   sig is driftSignals (late, lateLong, writtenOff, overdueDays, settled); ratios are the rate each of the customer's recent salt sales
   paid over the Set Price rate at that sale's size, oldest first; S is the rule's suggest block. paidOver is the median of the last
   S.recent ratios less one, nought if below; risk is S.writtenOff for anything written off, else S.longLate for a long late or an open
   overdue past S.overdueDays, else S.late for a late; HIS DECISION: A GOOD RECORD EARNS A DISCOUNT, good, S.good (0.3) times the
   record's good score (autoDrift's G over A, the rule's auto weights), taken off only while its bad (B) is nought: nothing late, overdue or
   written off. The suggestion is paidOver plus risk less good to the nearest S.step, held LIFT_MIN to LIFT_MAX, and nought for a customer
   with fewer than S.minSettled settled rows. Returns {pct, paidOver, risk, good}. Prices nothing: the desk and Counter Admin show it, and
   his tap sets it (a tierset), like any figure of his. */
pub fn suggestPct(sig: V, ratios: V, S: V, A: V, O: V) -> V { js::tidy(|| -> V {
    let s: V = js::or(S, || js::objects::new(0));
    let x: V = js::or(sig, || js::objects::new(0));
    let n = move |k: V, v: f64| -> f64 { if !js::at(s, k).nil() { js::at(s, k).n() } else { v } };
    let o: V = js::or(O, || js::objects::new(0));
    let lim: V = js::objects::lit(&[k::min, k::max], &[if !o.get(k::min).nil() { V::num(o.get(k::min).n()) } else { V::num(LIFT_MIN) }, if !o.get(k::max).nil() { V::num(o.get(k::max).n()) } else { V::num(LIFT_MAX) }]);
    let medOf = move |l: V| -> V { js::tidy_page!({
        let r: V = js::arrays::sort(js::arrays::slice(js::arrays::filter(js::or(l, || js::arrays::new(0)), &|v: V, _: f64| -> bool { v.is_num() && v.n().is_finite() }), -n(s!("recent"), 5.0), f64::INFINITY), &|a: V, b: V| -> f64 {
            let a: f64 = a.n();
            let b: f64 = b.n();
            a - b
        });
        return if js::t(js::arrays::length(r)) { if js::t(js::rem(js::arrays::length(r), 2.0)) { js::nth(r, (js::arrays::length(r) - 1.0) / 2.0) } else { V::num(js::add(js::nth(r, (js::arrays::length(r) / 2.0) - 1.0), js::nth(r, js::arrays::length(r) / 2.0)).n() / 2.0) } } else { NULL };
    }) };
    if js::or0(x.get(k::settled).n()) < n(s!("minSettled"), 3.0) { return js::objects::lit(&[k::pct, k::paidOver, k::risk, k::good], &[V::num(0.0), V::num(0.0), V::num(0.0), V::num(0.0)]); }
    let rs: V = js::arrays::sort(js::arrays::slice(js::arrays::filter(js::or(ratios, || js::arrays::new(0)), &|v: V, _: f64| -> bool { (v.is_num() && v.n().is_finite()) && (v.n() > 0.0) }), -n(s!("recent"), 5.0), f64::INFINITY), &|a: V, b: V| -> f64 {
        let a: f64 = a.n();
        let b: f64 = b.n();
        a - b
    });
    let med: f64 = if js::t(js::arrays::length(rs)) { if js::t(js::rem(js::arrays::length(rs), 2.0)) { js::nth(rs, (js::arrays::length(rs) - 1.0) / 2.0).n() } else { js::add(js::nth(rs, (js::arrays::length(rs) / 2.0) - 1.0), js::nth(rs, js::arrays::length(rs) / 2.0)).n() / 2.0 } } else { 1.0 };
    let paidOver: f64 = js::max(0.0, med - 1.0);
    let risk: f64 = if js::or0(x.get(k::writtenOff).n()) > 0.009 { n(s!("writtenOff"), 0.3) } else { if x.get(k::lateLong).t() || (js::or0(x.get(k::overdueDays).n()) > n(s!("overdueDays"), 14.0)) { n(s!("longLate"), 0.2) } else { if x.get(k::late).t() { n(s!("late"), 0.1) } else { 0.0 } } };
    let rec: V = autoDrift(x, A);
    let good: f64 = if rec.get(k::B).n() > 0.0 { 0.0 } else { js::fix(n(s!("good"), 0.3) * rec.get(k::G).n(), 4) };
    /* on a band the snapshot hands in o.places, where each of those sales sat on the band (bandPct at the sale's own size), and the
         suggestion starts from their median place, not under nought, in place of the ratio; paidOver stays the ratio, for the words */
    let pm: V = if o.get(k::places).is_arr() { medOf(o.get(k::places)) } else { NULL };
    let base: f64 = if !pm.nil() { js::max(0.0, pm.n()) } else { paidOver };
    let step: f64 = n(s!("step"), 0.05);
    let pct: f64 = js::min(lim.get(k::max).n(), js::max(lim.get(k::min).n(), js::round((((base + risk) - good) / step) + 1e-9) * step));
    return js::objects::lit(&[k::pct, k::paidOver, k::risk, k::good], &[V::num(js::or0(js::fix(pct, 2))), V::num(js::fix(paidOver, 4)), V::num(risk), V::num(good)]);
}) }

/* THE SUGGESTION'S REASON, in a few words, from what suggestPct returned: 'paid 10% over', 'written off', 'paid very late', 'paid late', or
   'good record' (a discount earned), joined by a comma.
   The one place the words are made: the Desk's card and Counter Admin's Their % form both show it. It names no one and no margin. */
pub fn suggestWhy(sg: V) -> V {
    let w: V = js::arrays::new(0);
    let x: V = js::or(sg, || js::objects::new(0));
    if js::or0(x.get(k::paidOver).n()) >= 0.0249 { js::arrays::push_to(w, js::cat(&[s!("paid "), V::num(js::round(x.get(k::paidOver).n() * 100.0)), s!("% over")])); }
    if js::or0(x.get(k::risk).n()) >= 0.3 { js::arrays::push_to(w, s!("written off")); } else if js::or0(x.get(k::risk).n()) >= 0.2 { js::arrays::push_to(w, s!("paid very late")); } else if js::or0(x.get(k::risk).n()) > 0.0 { js::arrays::push_to(w, s!("paid late")); } else if js::or0(x.get(k::good).n()) >= 0.025 { js::arrays::push_to(w, s!("good record")); }
    return w;
}

/* A card is the board's own price for the size, the same function for a stated board and the Set Price: what a customer paid before
   never lowers it, and the floor still lifts it, to the first ten above, the only thing that can
   move a card off its board. R and fixed stay in the signature so no caller breaks, and nothing here reads them. */
pub fn cardPrice(_R: V, F: f64, T: V, _fixed: V) -> V { return if !T.nil() && (T.n() < (F - 0.009)) { V::num(js::ceil((F - 0.009) / 10.0) * 10.0) } else { T }; }

/* THE BOARD AT ANY SIZE. The rungs with the size among them, walked as fiveTiers walks them, and that size's row: at a
   rung it is the ladder's own row, and between rungs the rate law has walked every smaller size first. */
pub fn fiveTierAt(q: V, C: V, P: V) -> V { js::tidy(|| -> V {
    let R: V = P.get(k::tierRule);
    if !R.t() || !(q.n() > 0.0) { return NULL; }
    let sizes: V = js::arrays::sort(js::arrays::concat(js::arrays::filter(js::arrays::map(R.get(k::rungs), &|a0: V, _: f64| -> V { V::num(a0.n()) }), &|r: V, _: f64| -> bool {
        let r: f64 = r.n();
        js::abs(r - q.n()) > 0.009
    }), &[js::arrays::of(&[q])]), &|a: V, b: V| -> f64 {
        let a: f64 = a.n();
        let b: f64 = b.n();
        a - b
    });
    return js::arrays::find(js::or(fiveTiers(sizes, C, P), || js::arrays::new(0)), &|r: V, _: f64| -> bool { js::abs(r.get(k::q).n() - q.n()) < 0.009 });
}) }

/* ============ HIS DECISION: A NAMED CUSTOMER'S PRICE AT ANY SIZE, ONE RULE ============
   What the desk's cardQuote answered on a drift book and a stated board, moved here so the desk, the Counter's sealed
   grid and the desk Worker's card read one function. A stated board: the size's own row, pro rata on its rung's rate and
   rounded down, between the floor and the ceiling, the same for everybody. A drift book: the Set Price moved by the
   customer's drift d, walked through every grid point beneath the size. Either way never under the floor, through the
   one cardPrice. A book with neither a drift nor a board is not this function's: null. */
/* A STATED BOARD OVER ITS GRID (his rule that the rate never rises across the grid). A size between rungs is
   its rung's rate times the size, rounded down to the whole number: down to the book's ten, oil's rate rose within a band (13 unit
   160, 14 unit 180), and walking that flat pushed the band under his next typed rung. The floor's ten and the ceiling
   hold it as fiveTiers holds a rung, and a typed rung is his price, never moved. A rate that still rises (a floor lift) steps
   down to the whole number that holds it, never under the floor's ten. */
pub fn fixedWalk(sizes: V, C: V, P: V, d: V) -> V { js::tidy(|| -> V {
    let R: V = P.get(k::tierRule);
    let to: f64 = P.get(k::LADDER).get(k::round).get(k::to).n();
    let up = move |v: f64| -> f64 { js::ceil((v / to) - 1e-9) * to };
    let down = move |v: f64| -> f64 { js::floor((v / to) + 1e-9) * to };
    let rungs: V = js::arrays::sort(js::arrays::map(R.get(k::rungs), &|a0: V, _: f64| -> V { V::num(a0.n()) }), &|a: V, b: V| -> f64 {
        let a: f64 = a.n();
        let b: f64 = b.n();
        a - b
    });
    let k: V = if R.get(k::pct).t() && d.is_num() { pctPos(d, R).get(k::k) } else { V::num(0.0) };
    let prev: &Cell<f64> = &Cell::new(f64::INFINITY);
    let prevD: &Cell<f64> = &Cell::new(f64::INFINITY);
    return js::arrays::map(fiveTiers(sizes, C, P), &|r: V, _: f64| -> V {
        let mut p: V = if r.get(k::prices).t() && r.get(k::prices).get(k::length).t() { js::nth(r.get(k::prices), r.get(k::prices).get(k::length).n() - 1.0) } else { NULL };
        let typed: bool = !js::at(R.get(k::fixed), r.get(k::q).text()).nil();
        let base: f64 = js::at(R.get(k::fixed), js::at(rungs, r.get(k::rung)).text()).n();
        let lift: f64 = up(r.get(k::floor).n());
        if ((!typed && !p.nil()) && (base > 0.0)) && (js::at(rungs, r.get(k::rung)).n() > 0.0) {
            p = V::num(js::floor(((base * r.get(k::q).n()) / js::at(rungs, r.get(k::rung)).n()) + 1e-9));
            if p.n() < (r.get(k::floor).n() - 0.009) { p = V::num(lift); }
            if !r.get(k::ceiling).nil() && js::gt(p, js::add(r.get(k::ceiling), V::num(0.009))) { p = r.get(k::ceiling); }
            if (prev.get() < f64::INFINITY) && ((p.n() / r.get(k::q).n()) > (prev.get() + 1e-9)) {
                let st: f64 = js::floor((prev.get() * r.get(k::q).n()) + 1e-9);
                p = if st >= (lift - 0.009) { V::num(st) } else { V::num(js::min(p.n(), lift)) };
            }
        }
        if (!p.nil() && p.n().is_finite()) && (r.get(k::q).n() > 0.0) { prev.set(js::min(prev.get(), p.n() / r.get(k::q).n())); }
        /* Their % on a stated board, his share of the board at this size, down to the book's step, held between the Floor and
               the Ceiling, and walked so the rate never rises with size, as the board's own is */
        if ((k.t() && !p.nil()) && p.n().is_finite()) && (r.get(k::q).n() > 0.0) {
            let mut x: f64 = down(p.n() * shareAt(r.get(k::q), R, k));
            let lo: f64 = up(r.get(k::floor).n());
            if x < lo { x = lo; }
            if !r.get(k::ceiling).nil() && (x > js::add(r.get(k::ceiling), V::num(0.009)).n()) { x = js::max(lo, down(r.get(k::ceiling).n())); }
            if (prevD.get() < f64::INFINITY) && ((x / r.get(k::q).n()) > (prevD.get() + 1e-9)) { x = js::max(lo, js::min(x, down(prevD.get() * r.get(k::q).n()))); }
            prevD.set(js::min(prevD.get(), x / r.get(k::q).n()));
            p = V::num(x);
        }
        return js::objects::lit(&[k::q, k::p], &[r.get(k::q), p]);
    });
}) }

/* ============ HIS DECISION: A PARTNER PAYS HIS OWN SCHEDULE, NEVER UNDER COGS ============
   R.partner.rates is his schedule on a book, [[size, a unit]], typed in TIER_RULE. partnerRate is the rate at q: a STRAIGHT LINE IN
   SIZE between two points (not the log of size the band's curves take), flat beyond the first and the last, and one point flat
   everywhere, so salt's 80 at 1 unit and 60 at 12.5 make half a unit 40 and 2.5 units 77.39 a unit. Null where the rule
   names no schedule, or a point is not a positive size with a positive rate. */
pub fn partnerRate(R: V, q: V) -> V { js::tidy(|| -> V {
    let S: V = js::and(R, || R.get(k::partner));
    if ((!S.t() || !(S.get(k::rates).is_arr())) || !(S.get(k::rates).get(k::length).t())) || !(q.n() > 0.0) { return NULL; }
    let pts: V = js::arrays::map(S.get(k::rates), &|x: V, _: f64| -> V { if x.is_arr() { js::arrays::of(&[V::num(js::nth(x, 0.0).n()), V::num(js::nth(x, 1.0).n())]) } else { js::arrays::of(&[V::num(NAN), V::num(NAN)]) } });
    if js::arrays::some(pts, &|x: V, _: f64| -> bool { !((js::nth(x, 0.0).n() > 0.0) && js::nth(x, 0.0).n().is_finite()) || !((js::nth(x, 1.0).n() > 0.0) && js::nth(x, 1.0).n().is_finite()) }) { return NULL; }
    js::arrays::sort(pts, &|a: V, b: V| -> f64 { js::nth(a, 0.0).n() - js::nth(b, 0.0).n() });
    if js::le(q, js::nth(js::nth(pts, 0.0), 0.0)) { return js::nth(js::nth(pts, 0.0), 1.0); }
    {
        let mut i: f64 = 0.0;
        while i < (js::arrays::length(pts) - 1.0) {
            js::host::turn();
            if js::lt(q, js::nth(js::nth(pts, i + 1.0), 0.0)) {
                let a: V = js::nth(pts, i);
                let b: V = js::nth(pts, i + 1.0);
                return js::add(js::nth(a, 1.0), V::num(((js::nth(b, 1.0).n() - js::nth(a, 1.0).n()) * (q.n() - js::nth(a, 0.0).n())) / (js::nth(b, 0.0).n() - js::nth(a, 0.0).n())));
            }
            i = i + 1.0;
        }
    }
    return js::nth(js::nth(pts, js::arrays::length(pts) - 1.0), 1.0);
}) }

/* what a partner pays for q: the higher of his schedule (partnerRate times the size) and COGS there (costTotal: the purchase and its
   freight, never the Floor's unpaid share), each rounded UP to the book's own grid, P.LADDER.round.to (salt's 5, oil's 10, the
   amount on candy, rice and gas). A rule with no schedule keeps the Floor, floorTotal. */
pub fn partnerTotal(q: V, C: V, P: V) -> f64 {
    let _r = js::Region::new();
    let r: V = partnerRate(js::and(P, || P.get(k::tierRule)), q);
    if r.nil() { return js::fix(priceFloor(q, C, P), 2); }
    let to: f64 = P.get(k::LADDER).get(k::round).get(k::to).n();
    let up = move |v: f64| -> f64 { js::ceil((v / to) - 1e-9) * to };
    return js::fix(js::max(up(r.n() * q.n()), up(costTotal(q, C, P, UNDEF, UNDEF))), 2);
}

/* A PARTNER PAYS HIS SCHEDULE. d is 'partner' for a party the book names in `partners`, and the price at
   every size on every book is partnerTotal: his schedule, never under COGS, on the book's grid, and the Floor where the rule names no
   schedule. It is NOT recomputed anywhere else, so
   quoteGrid, the snapshot's cards, cardAt and the Counter's sealed list all read it. */
pub fn quoteAt(q: V, C: V, P: V, d: V) -> V { js::tidy(|| -> V {
    let R: V = P.get(k::tierRule);
    if !R.t() || !(q.n() > 0.0) { return NULL; }
    let F: f64 = priceFloor(q, C, P);
    if d.is(s!("partner")) { return V::num(partnerTotal(q, C, P)); }
    /* a tier's price, over the rule's own lot and nothing of the day's, held over the tier under it */
    let tr: V = tierAt(R, d);
    if tr.t() {
        return tierGuard(V::num(partnerTotal(q, C, P)), js::arrays::map(js::arrays::sort(js::arrays::filter(R.get(k::tiers).get(k::list), &|t: V, _: f64| -> bool { js::le(t.get(k::over), tr.get(k::over)) }), &|a: V, b: V| -> f64 { a.get(k::over).n() - b.get(k::over).n() }), &|t: V, _: f64| -> V { V::num(heldTotal(q, P, t, R.get(k::tiers).get(k::lot).n())) }), V::num(js::or0(R.get(k::tiers).get(k::gap).n())));
    }
    if R.get(k::fixed).t() {
        let w: V = fixedWalk(walkSizes(R, js::arrays::of(&[q])), C, P, d);
        let x: V = js::arrays::find(w, &|r: V, _: f64| -> bool { js::abs(r.get(k::q).n() - q.n()) < 0.009 });
        let t: V = if x.t() { x.get(k::p) } else { NULL };
        return if t.nil() || !(t.n().is_finite()) { NULL } else { V::num(js::fix(js::figure(cardPrice(NULL, F, t, TRUE), k::toFixed), 2)) };
    }
    /* on his three curves a discount may sit under the Floor (down to the low curve), so the walk's price stands unlifted there */
    if R.get(k::drift).t() {
        let x: V = driftAt(q, C, P, d);
        return if x.t() && x.get(k::p).n().is_finite() { V::num(js::fix(js::figure(if !x.get(k::low).nil() { x.get(k::p) } else { cardPrice(NULL, F, x.get(k::p), UNDEF) }, k::toFixed), 2)) } else { NULL };
    }
    return NULL;
}) }

/* THE GRID A CUSTOMER'S LIST CARRIES: quoteAt at every point of the book's grid, {min, step, max, p}, one walk a book, so
   p[i] is exactly quoteAt(min + i*step). Null for a book with no grid, or one any point of which is unpriced. */
pub fn quoteGrid(C: V, P: V, d: V) -> V { js::tidy(|| -> V {
    let R: V = P.get(k::tierRule);
    let G: V = gridOf(R);
    if !G.t() { return NULL; }
    let qs: V = gridSizes(G);
    let mut ps: V = UNDEF;
    let read = move |w: V, fixed: bool| -> V { js::tidy_page!({
        js::arrays::map(qs, &|q: V, _: f64| -> V {
            let x: V = js::arrays::find(w, &|r: V, _: f64| -> bool { js::abs(r.get(k::q).n() - q.n()) < 0.009 });
            return if (x.t() && !x.get(k::p).nil()) && x.get(k::p).n().is_finite() { V::num(js::fix(js::figure(if !x.get(k::low).nil() { x.get(k::p) } else { cardPrice(NULL, priceFloor(q, C, P), x.get(k::p), V::bool(fixed)) }, k::toFixed), 2)) } else { NULL };
        })
    }) };
    if d.is(s!("partner")) { ps = js::arrays::map(qs, &|q: V, _: f64| -> V { quoteAt(q, C, P, d) }); } else if tierAt(R, d).t() { ps = js::arrays::map(qs, &|q: V, _: f64| -> V { quoteAt(q, C, P, d) }); } else if R.get(k::drift).t() { ps = read(driftWalk(walkSizes(R, qs), C, P, d), false); } else if R.get(k::fixed).t() { ps = read(fixedWalk(walkSizes(R, qs), C, P, d), true); } else { ps = js::arrays::map(qs, &|q: V, _: f64| -> V { quoteAt(q, C, P, d) }); }
    if !(ps.get(k::length).t()) || js::arrays::some(ps, &|p: V, _: f64| -> bool { (p.nil() || !(p.n().is_finite())) || !(p.n() > 0.0) }) { return NULL; }
    let g: V = js::objects::lit(&[k::min, k::step, k::max, k::p], &[G.get(k::min), G.get(k::step), G.get(k::max), ps]);
    if G.get(k::multiples).t() { js::objects::set(g, k::multiples, G.get(k::multiples)); }
    if G.get(k::only).t() { js::objects::set(g, k::only, G.get(k::only)); }
    return g;
}) }

/* THE BOARD AND THE FLOORS, for quoting at the point of sale: what the phone receives. */
/* THE CARD IS A COLLECTION PRICE AND DELIVERY IS QUOTED ON TOP, PER ORDER.
   Four orders in five are collected, and pricing all of them as if they were delivered would
   make the collectors pay for the deliveries.
   SO THE BOARD IS ONE PRICE AND ONE CHARGE. `collected` is the floor the ask must clear and the
   basis the ask is struck on. `delivered` is that plus one delivery, which is what to quote when
   he is driving. `deliveryCharge` states the figure once so nothing has to derive it. There is no
   per-size deliverable flag or collectOnly list: its answer would never vary. */
/* ONE FLOOR PER SIZE. The collected/delivered pair and deliveryCharge are gone with the
   delivery cost: a floor is the goods after the leak, and what an order carries for delivery is
   typed on the order. `floors[q].floor` is the one figure. */
pub fn board(sizes: V, C: V, P: V) -> V { js::tidy(|| -> V {
    let f: V = js::objects::new(0);
    let asks: V = ladderRow(sizes, C, P);
    js::arrays::for_each(sizes, &|q: V, _: f64| {
        let t_10 = js::host::attempt(|| {
            let x: f64 = floorTotal(q, C, P, UNDEF, UNDEF);
            js::put(f, q, js::objects::lit(&[k::floor], &[if true { V::num(js::fix(x, 2)) } else { NULL }]));
        });
        if !t_10 { js::put(f, q, NULL); }
    });
    return js::objects::lit(&[k::floors, k::sizes, k::tiers, k::timePerOrder], &[f, js::arrays::slice(sizes, 0.0, f64::INFINITY), asks, V::num(js::fix(js::figure(js::or(P.get(k::timePerOrder), || V::num(0.0)), k::toFixed), 2))]);
}) }

/* THEIR CARD AT A SIZE, READ OFF THE PRICING SNAPSHOT (tools/book.mjs pricingSnapshot): the desk's own cardQuote, carried and never
   worked out; a size off the board is quoteAt on the snapshot's own inputs and their lift, which their sealed grid was struck from.
   Here so the drafter's stamp of their price (listRM) and the fold's re-stamp on an amendment
   read the one copy the Worker reads. */
pub fn cardAt(pricing: V, code: V, product: V, qty: V) -> V { js::tidy(|| -> V {
    let snap: V = js::and(js::and(pricing, || pricing.get(k::byProduct)), || js::at(pricing.get(k::byProduct), product));
    if !snap.t() || !(snap.get(k::cards).t()) { return js::objects::lit(&[k::card, k::cardNote], &[NULL, s!("the pricing snapshot carries no cards yet: the next re-seed brings them")]); }
    let hit: V = js::arrays::find(js::or(js::at(snap.get(k::cards), code), || js::arrays::new(0)), &|x: V, _: f64| -> bool { js::abs(js::nth(x, 0.0).n() - qty.n()) < 0.009 });
    /* every customer is separate, so the note names their price and never describes it */
    if hit.t() { return js::objects::lit(&[k::card, k::cardNote], &[js::nth(hit, 1.0), js::cat(&[s!("their price at "), qty, s!(" unit")])]); }
    if !(js::at(snap.get(k::cards), code).t()) { return js::objects::lit(&[k::card, k::cardNote], &[NULL, js::cat(&[s!("no tier is held or proposed for them on "), product, s!(", so there is no card")])]); }
    let at: V = quoteOff(snap, code, qty);
    if !at.nil() { return js::objects::lit(&[k::card, k::cardNote], &[at, js::cat(&[s!("their price at "), qty, s!(" unit")])]); }
    return js::objects::lit(&[k::card, k::cardNote], &[NULL, js::cat(&[qty, s!(" unit is not a size on their board, so there is no card at it")])]);
}) }

pub fn quoteOff(snap: V, code: V, qty: V) -> V { js::tidy_page!({
    let I: V = js::and(snap, || snap.get(k::inputs));
    if ((!I.t() || !(I.get(k::cost).t())) || !(I.get(k::policy).t())) || !(qty.n() > 0.0) { return NULL; }
    let R: V = js::or(I.get(k::policy).get(k::tierRule), || NULL);
    let mk: V = if snap.get(k::lift).t() { js::at(snap.get(k::lift), code) } else { NULL };
    let held: V = if mk.is_num() || tierAt(R, mk).t() { mk } else { NULL };
    let d: V = if js::arrays::includes(js::or(snap.get(k::partners), || js::arrays::new(0)), code) { s!("partner") } else { if R.t() && R.get(k::drift).t() { held } else { if (R.t() && R.get(k::pct).t()) && !held.nil() { held } else { V::num(0.0) } } };
    if d.nil() { return NULL; }
    let mut t_11: Option<V> = None;
    let t_12 = js::host::attempt(|| {
        let v: V = quoteAt(qty, costStack(I.get(k::cost)), I.get(k::policy), d);
        { t_11 = Some(if (!v.nil() && v.n().is_finite()) && (v.n() > 0.0) { v } else { NULL }); return; }
    });
    if !t_12 { return NULL; }
    if let Some(v) = t_11 { return v; } else { unreachable!() }
}) }

/* HIS DECISION: THE DAY'S MEDIAN AT A SIZE, READ OFF THE PRICING SNAPSHOT: quoteAt at nought on the snapshot's own inputs, its policy
   carrying the day's market move and price test, on a book whose rule is a Set Price (`drift`, salt); null otherwise. The drafter stamps it on every
   salt sale (medRM, medQty, as it stamps listRM), and a partner's row counts toward his reward only over it (the position engine's overMedian). */
pub fn medianAt(pricing: V, product: V, qty: V) -> V { js::tidy_page!({
    let snap: V = js::and(js::and(pricing, || pricing.get(k::byProduct)), || js::at(pricing.get(k::byProduct), product));
    let I: V = js::and(snap, || snap.get(k::inputs));
    if ((((!I.t() || !(I.get(k::cost).t())) || !(I.get(k::policy).t())) || !(I.get(k::policy).get(k::tierRule).t())) || !(I.get(k::policy).get(k::tierRule).get(k::drift).t())) || !(qty.n() > 0.0) { return NULL; }
    let mut t_13: Option<V> = None;
    let t_14 = js::host::attempt(|| {
        let v: V = quoteAt(qty, costStack(I.get(k::cost)), I.get(k::policy), V::num(0.0));
        { t_13 = Some(if (!v.nil() && v.n().is_finite()) && (v.n() > 0.0) { v } else { NULL }); return; }
    });
    if !t_14 { return NULL; }
    if let Some(v) = t_13 { return v; } else { unreachable!() }
}) }

/* HIS DECISION: A PARTNER'S ORDER FOR A FRIEND IS AT THE MIDDLE PRICE. quoteAt at nought on the snapshot's own inputs on any book with a
   tier rule: on salt, a Set Price book, the day's Median (medianAt's figure); on a stated board (oil, candy, rice, gas), which has no Median, the
   board's own price at nought. null where the book cannot be priced. The drafter holds a partner's -R row to it from the scheme's friend day. */
pub fn friendAt(pricing: V, product: V, qty: V) -> V { js::tidy_page!({
    let snap: V = js::and(js::and(pricing, || pricing.get(k::byProduct)), || js::at(pricing.get(k::byProduct), product));
    let I: V = js::and(snap, || snap.get(k::inputs));
    if (((!I.t() || !(I.get(k::cost).t())) || !(I.get(k::policy).t())) || !(I.get(k::policy).get(k::tierRule).t())) || !(qty.n() > 0.0) { return NULL; }
    let mut v: V = NULL;
    let t_16 = js::host::attempt(|| { v = quoteAt(qty, costStack(I.get(k::cost)), I.get(k::policy), V::num(0.0)); });
    if !t_16 { return NULL; }
    return if (!v.nil() && v.n().is_finite()) && (v.n() > 0.0) { v } else { NULL };
}) }

/// What the module works out once, when the engine starts.
pub fn start() { {} }
