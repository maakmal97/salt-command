//! position: THE POSITION ENGINE.
//!
//! ONE DEFINITION of the transaction model and the ledger walk. The row helpers say what a row has paid, delivered, deferred, pending, its state and its
//! dates, what a lot has received and paid, and the ageing ladder. The walk reads a record the desk gathers in posInputs() and answers a record of its
//! figures. Cover, the commitments and the phone's row shape follow.
//!
//! The desk keeps every name as a one-line wrapper. How a place's name is read and what the names' vault keeps are engine/names.mjs, handed on beside
//! these by engine/position.mjs.

use super::{rules};
use crate::rt::{self as js, arrays, dates, funcs, host, objects, regex, sets, text, words::k, EMPTY, FALSE, NULL, TRUE, UNDEF, V};
use crate::{cat, list, obj, s, spread, take, val};
use std::cell::Cell;

pub fn stockCountEntry(args: V) -> V {
    take!(args, at, product, date, qty);
    obj! {
        at,
        r#type: "COUNT",
        party: "stock count",
        qty,
        total: NULL,
        status: "count",
        raw: cat!["Stock count: ", qty, " unit ", product, " on hand on ", date],
        payload: obj! {
            mode: "count",
            product,
            direction: NULL,
            party: NULL,
            date,
            qty,
            total: NULL,
            cash: NULL,
            kg: qty,
            assoc: NULL,
            downstream: NULL,
            kind: NULL,
            orderCode: NULL,
            linkTo: NULL,
            note: NULL,
        },
    }
}

pub fn rewardMargin(args: V) -> V {
    js::tidy(|| {
        take!(args, id, refs = list![], sales = list![], averageCost = 0.0);
        let mine = obj! { margin: 0.0, n: 0.0 };
        let intro = obj! { margin: 0.0, n: 0.0 };
        sales.for_each(&|s, _| {
            // the loyalty unit is its own gift, never charged against a reward
            if s.get(k::loyal).t() {
                return;
            }
            let st = txStat(s).get(k::order);
            if st.is(s!("Default")) || st.is(s!("Pending")) || st.is(s!("Cancelled")) || s.get(k::cancelled).t() {
                return;
            }
            let owner = ownerCode(s.get(k::customer));
            let part = if owner.same(id) {
                mine
            } else if refs.includes(owner) {
                intro
            } else {
                NULL
            };
            if !part.t() {
                return;
            }
            if s.get(k::goodwill).t() {
                if !s.get(k::rebate).t() {
                    part.set(k::margin, part.get(k::margin).n() - js::n_or0(s.get(k::qty)) * txUnitCost(s, averageCost).n());
                }
                return;
            }
            let mut rm: f64 = js::n_or0(s.get(k::total));
            let mut q: f64 = js::n_or0(s.get(k::qty));
            if s.get(k::rebate).t() {
                rm = js::max(0.0, rm - s.get(k::settledRM).n0());
                q = js::max(0.0, q - (if !s.get(k::rebateKg).nil() { s.get(k::rebateKg).n() } else { js::n_or0(s.get(k::qty)) }));
                if rm < 0.009 && q < 1e-9 {
                    return;
                }
            }
            part.set(k::margin, js::add(part.get(k::margin), rm - q * txUnitCost(s, averageCost).n()));
            part.set(k::n, part.get(k::n).n() + 1.0);
        });
        mine.set(k::margin, mine.get(k::margin).fix(2));
        intro.set(k::margin, intro.get(k::margin).fix(2));
        obj! { mine, intro, total: js::add(mine.get(k::margin), intro.get(k::margin)).fix(2) }
    })
}

pub fn rewardUnits(total: f64, unit: V) -> V {
    if unit.nil() {
        return obj! { earned: 0.0, toNext: NULL };
    }
    let earned: f64 = js::max(0.0, js::floor(total / unit.n()));
    obj! { earned, toNext: js::fix((earned + 1.0) * unit.n() - total, 2) }
}

/// THE ASSOCIATE REWARD STEPS WITH LANDED COST (salt only). From the switch, REWARD.stated.salt.associate
/// carries times (10) and since; an associate opens on a STATED position at the switch, REWARD_OPEN in the book (his answer to Ask 3:
/// nothing they hold or see moves), {earned, share, upTo, on, pend}: the units the old count had earned, the share of the next one,
/// the last sales rid the old count could read, the day it was taken, and any row of theirs that was Pending then (the old count
/// read none of those, so they count here once paid). From there a row counts when it is PAID IN FULL by any road (txDates.fullPaid,
/// on its pOn), in pOn then rid order, its margin the goods less its units at the row's own cost, the paid part of a row the reward
/// part settled; a gift's cost comes off on the day it is handed over in full; a redemption, a reward row and a written-off row count
/// nothing; the party's own code and -R account only (Ask 1: an introduction no longer counts). Each time progress reaches the step,
/// times the latestCogs rate ON THAT DAY, one unit is earned and the step comes off; a row stamped rwdStep at Accept is measured at
/// the lesser of that and the day's, so a lot landing after Accept never breaks the promise. With COGS fallen and nothing paid, next
/// holds at 1 and the next paid row earns. given is what their own price (listRM, the drafter's stamp) came to over the goods since
/// the last crossing: his information, never a price. null when the scheme states no step.
pub fn rewardRid(rid: V) -> f64 {
    let _r = js::Region::new();
    let m = regex::exec(r"(\d+)", "", (if rid.nil() { EMPTY } else { rid }).text());
    if m.t() {
        m.nth(1.0).n()
    } else {
        -1.0
    }
}

pub fn rewardScheme(book: V, product: V) -> V {
    let product = product.given(|| s!("salt"));
    let R = book.and(|| book.get(k::state)).or(|| obj! {}).get(k::REWARD);
    let S = R.and(|| R.get(k::stated)).and(|| R.get(k::stated).at(product));
    let A = S.and(|| S.get(k::associate)).or(|| obj! {});
    if A.get(k::times).n() > 0.0 && A.get(k::since).is_text() && regex::test(r"^\d{4}-\d{2}-\d{2}$", "", A.get(k::since)) {
        obj! { times: A.get(k::times).n(), since: A.get(k::since) }
    } else {
        NULL
    }
}

pub fn rewardStep(purchases: V, day: V, times: f64) -> V {
    js::tidy(|| {
        let lc = latestCogs(purchases, day.or(|| UNDEF));
        if lc.t() && lc.get(k::rate).n() > 0.0 {
            obj! { rate: lc.get(k::rate).n(), step: js::fix(lc.get(k::rate).n() * times, 2) }
        } else {
            NULL
        }
    })
}

/// the switch's rid: the newest the count read when the openings were taken (the least upTo of them, a later opening being a party who became an
/// associate since); null before the switch
pub fn rewardCut(book: V) -> V {
    js::tidy(|| {
        let ups = book
            .and(|| book.get(k::state))
            .or(|| obj! {})
            .get(k::REWARD_OPEN)
            .or(|| obj! {})
            .values()
            .map(&|o, _| if o.t() && o.get(k::upTo).is_text() { V::num(rewardRid(o.get(k::upTo))) } else { NULL })
            .filter(&|n, _| !n.nil() && n.n() >= 0.0);
        if js::t(ups.len()) {
            V::num(js::min_of(ups))
        } else {
            NULL
        }
    })
}

/// R3, THE FIRST WEEK (plan version 6): a referee's orders in the `days` (7) after their account opens
/// count toward their introducer's step, as the associate's own buying does, once paid in full. The link is an INTRODUCTIONS entry with a
/// window, {by, customer, since, days}, filed by the fold at an Add ID naming its introducer, `since` the day it booked (the account binds in
/// that run); an entry with no since is the declared network, read by the old count and the map alone. The first windowed entry naming a
/// customer is their one link (the fold files no second). A row is in the week by its own date (the Pending day, or his on-the-spot day).
pub const R3_DAYS: f64 = 7.0;

pub fn r3Link(state: V, code: V) -> V {
    js::tidy(|| {
        let owner = ownerCode(code);
        state
            .and(|| state.get(k::INTRODUCTIONS))
            .or(|| list![])
            .find(&|e, _| {
                e.t()
                    && e.get(k::by).is_text()
                    && e.get(k::customer).is_text()
                    && ownerCode(e.get(k::customer)).same(owner)
                    && !e.get(k::by).same(owner)
                    && e.get(k::since).is_text()
                    && regex::test(r"^\d{4}-\d{2}-\d{2}$", "", e.get(k::since))
                    && e.get(k::days).n() > 0.0
            })
            .or(|| NULL)
    })
}

/// the first day outside the week
pub fn r3Until(link: V) -> V {
    dates::to_iso(dates::new(js::date_parse(cat![link.get(k::since), "T00:00:00Z"]) + js::round(link.get(k::days).n()) * 86400000.0)).slice(0.0, 10.0)
}

pub fn r3In(link: V, day: V) -> bool {
    let _r = js::Region::new();
    link.t() && day.is_text() && day.ge(link.get(k::since)) && day.lt(r3Until(link))
}

/// the associate a row counts for in its referee's first week, or null: their introducer, an associate with an opening on the book (a departed
/// one keeps it, as their own rows wait on their return in rewardAccount)
pub fn r3Of(book: V, s: V) -> V {
    js::tidy(|| {
        let state = book.and(|| book.get(k::state)).or(|| obj! {});
        if !s.t() || !s.get(k::customer).is_text() {
            return NULL;
        }
        let link = r3Link(state, s.get(k::customer));
        if !link.t() || !r3In(link, s.get(k::date)) {
            return NULL;
        }
        if !(state.get(k::REWARD_OPEN).or(|| obj! {}).at(link.get(k::by)).t() && rewardIsAssociate(state, book.get(k::sales).or(|| list![]), link.get(k::by))) {
            return NULL;
        }
        // a row dated on or after its introducer's stand-down counts for nobody's step (standDown)
        let off = standDown(book.get(k::sales), link.get(k::by));
        if off.t() && s.get(k::date).ge(off) {
            NULL
        } else {
            link.get(k::by)
        }
    })
}

/// HIS DECISION: A PARTNER'S ROW COUNTS TOWARD HIS REWARD ONLY OVER THE DAY'S MEDIAN. From the scheme's partner.since (REWARD.stated.salt
/// .partner, a day), a row read for a partner (his own, his -R resale, or a referee's in its first week for him, on its own stamp) counts only when its
/// goods sit STRICTLY over the Median stamped on it at its own size (medRM, medQty: the drafter's stamp, the pricing engine's medianAt); at the Median
/// exactly it counts nothing. A row dated before the day stands, and so does an undated row, an old one; a row dated on or after it with no stamp, or a
/// stamp at another size, counts nothing (fail closed). partnerGate is null when the scheme names no day or the party is no partner, and overMedian
/// then passes every row.
/// HIS DECISION: A PARTNER'S ORDER FOR A FRIEND IS AT THE MEDIAN, AND COUNTS AT IT. From the scheme's partner.friend (a day, friendDay),
/// a row on his own -R account (friendRow: the bucket's owner is the partner himself, dated on or after that day) counts AT OR OVER the Median
/// stamped on it at its size; his own rows and a referee's stay strictly over it. With no friend day named, every row reads as before.
pub const DAY_RE: &str = r"^\d{4}-\d{2}-\d{2}$";

pub fn friendDay(state: V) -> V {
    let R = state.and(|| state.get(k::REWARD));
    let P = R.and(|| R.get(k::stated)).and(|| R.get(k::stated).get(k::salt)).and(|| R.get(k::stated).get(k::salt).get(k::partner));
    if P.t() && P.get(k::friend).is_text() && regex::test(DAY_RE, "", P.get(k::friend)) {
        P.get(k::friend)
    } else {
        NULL
    }
}

pub fn partnerGate(book: V, id: V) -> V {
    let state = book.and(|| book.get(k::state)).or(|| obj! {});
    let R = state.get(k::REWARD);
    let P = R.and(|| R.get(k::stated)).and(|| R.get(k::stated).get(k::salt)).and(|| R.get(k::stated).get(k::salt).get(k::partner));
    if !P.t() || !P.get(k::since).is_text() || !regex::test(DAY_RE, "", P.get(k::since)) {
        return NULL;
    }
    if state.get(k::partners).or(|| list![]).includes(id) {
        obj! { since: P.get(k::since), friend: friendDay(state), id }
    } else {
        NULL
    }
}

pub fn friendRow(gate: V, row: V) -> bool {
    let _r = js::Region::new();
    gate.t()
        && gate.get(k::friend).t()
        && row.t()
        && isBucket(row.get(k::customer))
        && ownerCode(row.get(k::customer)).same(gate.get(k::id))
        && row.get(k::date).is_text()
        && row.get(k::date).ge(gate.get(k::friend))
}

pub fn medStamped(row: V) -> bool {
    row.t() && row.get(k::medRM).n() > 0.0 && js::abs(row.get(k::medQty).n() - row.get(k::qty).n()) <= 0.0004
}

pub fn overMedian(gate: V, row: V) -> bool {
    if !gate.t() {
        return true;
    }
    if !row.t() || !row.get(k::date).is_text() || !row.get(k::date).t() || row.get(k::date).lt(gate.get(k::since)) {
        return true;
    }
    if friendRow(gate, row) {
        return medStamped(row) && row.get(k::total).n() >= row.get(k::medRM).n() - 0.005;
    }
    medStamped(row) && row.get(k::total).n() > row.get(k::medRM).n() + 0.005
}

pub fn rewardWalk(book: V, id: V, today: V) -> V {
    js::tidy(|| {
        let product = s!("salt");
        let state = book.and(|| book.get(k::state)).or(|| obj! {});
        let scheme = rewardScheme(book, product);
        if !scheme.t() {
            return NULL;
        }
        let open = state.get(k::REWARD_OPEN).or(|| obj! {}).at(id);
        if !open.t() || !open.get(k::earned).n().is_finite() || !open.get(k::share).n().is_finite() || !open.get(k::upTo).is_text() {
            return obj! { error: "This associate has no reward opening on the book." };
        }
        let purchases = book.get(k::purchases).or(|| list![]).filter(&|p, _| p.get(k::product).or(|| s!("salt")).same(product));
        let opening = state.get(k::PROD_OPENING).and(|| state.get(k::PROD_OPENING).at(product)).or(|| obj! { qty: 0.0, costPerKg: NULL });
        let lots = purchases.filter(&|p, _| !p.get(k::defaulted).t() && poRecvUnits(p).n() > 0.0001);
        let buyUnits = lots.reduce(&|n, p, _| js::add(n, poRecvUnits(p)), 0.0);
        let buyRM: f64 = lots.sum(&|n, p, _| n + poRecvUnits(p).n() * poRate(p), 0.0);
        let openUnits: f64 = if !opening.get(k::costPerKg).nil() { opening.get(k::qty).n0() } else { 0.0 };
        let averageCost: f64 =
            if js::add(buyUnits, openUnits).n() > 0.0 { (buyRM + openUnits * opening.get(k::costPerKg).n0()) / js::add(buyUnits, openUnits).n() } else { 0.0 };
        let upTo: f64 = rewardRid(open.get(k::upTo));
        let pend = sets::set_of(if open.get(k::pend).is_arr() { open.get(k::pend) } else { list![] });
        let on = open.get(k::on).or(|| scheme.get(k::since));
        // from an associate's stand-down (standDown) no row counts toward their step, so what they hold stands
        let off = standDown(book.get(k::sales), id);
        let rows = list![];
        let gate = partnerGate(book, id);
        let gated = list![];
        let unstamped = list![];
        let gatedFriend = list![];
        book.get(k::sales).or(|| list![]).for_each(&|mut s, _| {
            // R3: a referee's first-week order counts here as their own would, a priced order only, with no stamp of theirs: no promise was made to this
            // associate at its Accept, and what he gave under the referee's price is not netted off this associate's unit (Fable's review)
            let r3 = if s.t() && !ownerCode(s.get(k::customer)).same(id) && r3Of(book, s).same(id) { ownerCode(s.get(k::customer)) } else { NULL };
            if r3.t() {
                if !s.get(k::product).or(|| s!("salt")).same(product)
                    || s.get(k::rewardOf).t()
                    || s.get(k::loyal).t()
                    || s.get(k::goodwill).t()
                    || !(rewardRid(s.get(k::rid)) > upTo)
                    || s.get(k::cancelled).t()
                    || s.get(k::defaulted).t()
                {
                    return;
                }
                s = obj! { ..s, rwdStep: NULL, rwdRate: NULL, listRM: NULL };
            } else {
                if !s.t()
                    || !s.get(k::product).or(|| s!("salt")).same(product)
                    || !ownerCode(s.get(k::customer)).same(id)
                    || s.get(k::rewardOf).t()
                    || s.get(k::loyal).t()
                {
                    return;
                }
                if !(rewardRid(s.get(k::rid)) > upTo || sets::has(pend, s.get(k::rid))) || s.get(k::cancelled).t() || s.get(k::defaulted).t() {
                    return;
                }
                // their own row inside a first week of theirs counts for their introducer, once
                if r3Of(book, s).t() {
                    return;
                }
            }
            let d = txDates(s);
            let mut day = UNDEF;
            let mut margin = UNDEF;
            if s.get(k::goodwill).t() {
                if s.get(k::rebate).t() || !d.get(k::full).t() || !d.get(k::dOn).t() {
                    return;
                }
                day = d.get(k::dOn);
                margin = V::num(-s.get(k::qty).n0() * txUnitCost(s, V::num(averageCost)).n());
            } else {
                if !d.get(k::fullPaid).t() || !d.get(k::pOn).t() {
                    return;
                }
                let mut rm: f64 = s.get(k::total).n0();
                let mut q: f64 = s.get(k::qty).n0();
                // a partner's row counts only over the day's Median (partnerGate, overMedian); goodwill rows above are no price and stand
                if !overMedian(gate, s) {
                    (if medStamped(s) { gated } else { unstamped }).push(s.get(k::rid));
                    if medStamped(s) && friendRow(gate, s) {
                        gatedFriend.push(s.get(k::rid));
                    }
                    return;
                }
                if s.get(k::rebate).t() {
                    rm = js::max(0.0, rm - s.get(k::settledRM).n0());
                    q = js::max(0.0, q - (if !s.get(k::rebateKg).nil() { s.get(k::rebateKg).n() } else { q }));
                    if rm < 0.009 && q < 1e-9 {
                        return;
                    }
                }
                let uc = txUnitCost(s, V::num(averageCost));
                // the Accept-day rate a promise was made at (rwdRate)
                let held: f64 = if s.get(k::rwdRate).n() > 0.0 && s.get(k::rwdRate).n() < uc.n() { s.get(k::rwdRate).n() } else { uc.n() };
                day = d.get(k::pOn);
                margin = V::num(rm - q * held);
            }
            if off.t() && day.ge(off) {
                return;
            }
            // at the row's size, as loyaltyWalk
            rows.push(obj! {
                rid: s.get(k::rid),
                day,
                margin: margin.fix(2),
                rwdStep: if s.get(k::rwdStep).n() > 0.0 { V::num(s.get(k::rwdStep).n()) } else { NULL },
                ..if r3.t() { obj! { r3 } } else { obj! {} },
                given: if !s.get(k::listRM).nil() && !s.get(k::goodwill).t() {
                    V::num(js::max(
                        0.0,
                        js::fix(
                            (if s.get(k::listQty).n() > 0.0 {
                                s.get(k::listRM).n() * s.get(k::qty).n0() / s.get(k::listQty).n()
                            } else {
                                s.get(k::listRM).n()
                            }) - s.get(k::total).n0(),
                            2,
                        ),
                    ))
                } else {
                    val!(0.0)
                },
            });
        });
        rows.sort(&|a, b| {
            if a.get(k::day).lt(b.get(k::day)) {
                -1.0
            } else if a.get(k::day).gt(b.get(k::day)) {
                1.0
            } else {
                rewardRid(a.get(k::rid)) - rewardRid(b.get(k::rid))
            }
        });
        let first = rewardStep(purchases, on, scheme.get(k::times).n());
        let openRM: f64 = js::fix(open.get(k::share).n() * (if first.t() { first.get(k::step).n() } else { 0.0 }), 2);
        let progress = &Cell::new(openRM);
        let given = &Cell::new(0.0);
        let counted = &Cell::new(0.0);
        let crossings = list![];
        rows.for_each(&|r, _| {
            progress.set(js::add(progress.get(), r.get(k::margin)).fix(2));
            given.set(js::add(given.get(), r.get(k::given)).fix(2));
            counted.set(js::add(counted.get(), r.get(k::margin)).fix(2));
            let at = rewardStep(purchases, r.get(k::day), scheme.get(k::times).n());
            if !at.t() {
                return;
            }
            let step = if !r.get(k::rwdStep).nil() && r.get(k::rwdStep).lt(at.get(k::step)) { r.get(k::rwdStep) } else { at.get(k::step) };
            while step.n() > 0.0 && progress.get() >= step.n() - 0.005 {
                host::turn();
                progress.set(js::fix(progress.get() - step.n(), 2));
                crossings.push(obj! { rid: r.get(k::rid), day: r.get(k::day), step, rate: at.get(k::rate), given: given.get() });
                given.set(0.0);
            }
        });
        let now = rewardStep(purchases, today, scheme.get(k::times).n());
        obj! {
            earned: open.get(k::earned).n() + crossings.len(),
            open: obj! { earned: open.get(k::earned).n(), share: open.get(k::share).n(), upTo: open.get(k::upTo), on, rm: openRM },
            rows: rows.len(),
            counted: counted.get(),
            progress: progress.get(),
            times: scheme.get(k::times),
            step: if now.t() { now.get(k::step) } else { NULL },
            rate: if now.t() { now.get(k::rate) } else { NULL },
            next: if now.t() && now.get(k::step).n() > 0.0 {
                V::num(js::max(0.0, js::min(1.0, js::fix(progress.get() / now.get(k::step).n(), 4))))
            } else {
                NULL
            },
            crossings,
            given: given.get(),
            r3: obj! {
                rows: rows.filter(&|r, _| r.get(k::r3).t()).len(),
                by: rows.reduce(
                    &|m, r, _| {
                        if r.get(k::r3).t() {
                            m.put(r.get(k::r3), js::add(m.at(r.get(k::r3)).or(|| 0.0), 1.0));
                        }
                        m
                    },
                    obj! {},
                ),
            },
            ..if gate.t() { obj! { gated, unstamped, gatedFriend } } else { obj! {} },
        }
    })
}

/// what the count before the switch reads for a party, taken once and written
/// into REWARD_OPEN by tools/reward-open.mjs at the switch, and by the fold the day a customer becomes an associate. earned is the old
/// count's units (never what they hold: every unit taken stays netted at the reader), share its part of the next unit, never under
/// nought; upTo the newest sales rid the count read, on the day, and pend the party's salt rows Pending then, which the old count
/// read none of.
pub fn rewardOpening(book: V, id: V, on: V) -> V {
    js::tidy(|| {
        let a = rewardAccount(book, id, s!("salt"), obj! { old: TRUE });
        if a.get(k::error).t() && !a.get(k::departed).t() {
            return obj! { error: a.get(k::error) };
        }
        let toNext: f64 = js::add(a.get(k::earned), 1.0).n() * a.get(k::hurdle).n() - a.get(k::margin).n();
        let top: f64 = js::max_of(spread![0.0, ..book.get(k::sales).or(|| list![]).map(&|s, _| V::num(rewardRid(s.and(|| s.get(k::rid)))))]);
        let pend = book
            .get(k::sales)
            .or(|| list![])
            .filter(&|s, _| {
                s.t()
                    && s.get(k::rid).t()
                    && s.get(k::product).or(|| s!("salt")).is(s!("salt"))
                    && ownerCode(s.get(k::customer)).same(id)
                    && !s.get(k::cancelled).t()
                    && !s.get(k::rewardOf).t()
                    && txStat(s).get(k::order).is(s!("Pending"))
            })
            .map(&|s, _| s.get(k::rid));
        obj! {
            earned: a.get(k::earned),
            share: js::max(0.0, js::min(1.0, js::fix(1.0 - toNext / a.get(k::hurdle).n(), 4))),
            upTo: cat!["s", top],
            on,
            ..if js::t(pend.len()) { obj! { pend } } else { obj! {} },
        }
    })
}

pub fn rewardAccount(book: V, id: V, product: V, opts: V) -> V {
    js::tidy(|| {
        let product = product.given(|| s!("salt"));
        let opts = opts.given(|| obj! {});
        let state = book.get(k::state).or(|| obj! {});
        let scheme = state.get(k::REWARD).and(|| state.get(k::REWARD).get(k::stated)).and(|| state.get(k::REWARD).get(k::stated).at(product));
        let products = state.get(k::PRODUCTS).or(|| obj! {});
        let stated: bool = products.values().some(&|p, _| p.t() && p.get(k::reward).is_bool());
        if stated && !products.at(product).or(|| obj! {}).get(k::reward).t()
            || !scheme.t()
            || !scheme.get(k::margin).n().is_finite()
            || scheme.get(k::margin).n() <= 0.0
        {
            return obj! { error: "This book has no configured reward." };
        }
        let allSales = book.get(k::sales).or(|| list![]);
        let sales = allSales.filter(&|s, _| s.get(k::product).or(|| s!("salt")).same(product));
        let introductions = state.get(k::INTRODUCTIONS).or(|| list![]);
        let associate: bool = rewardIsAssociate(state, allSales, id);
        let refs = sets::new_set();
        if associate {
            allSales.for_each(&|s, _| {
                if s.get(k::r#ref).same(id) && s.get(k::customer).t() {
                    sets::add(refs, ownerCode(s.get(k::customer)));
                }
            });
            // R3's windowed entries count in the walk alone
            introductions.for_each(&|e, _| {
                if e.t() && e.get(k::by).same(id) && e.get(k::customer).t() && e.get(k::since).nil() {
                    sets::add(refs, ownerCode(e.get(k::customer)));
                }
            });
        }
        let opening = state.get(k::PROD_OPENING).and(|| state.get(k::PROD_OPENING).at(product)).or(|| obj! { qty: 0.0, costPerKg: NULL });
        let lots = book
            .get(k::purchases)
            .or(|| list![])
            .filter(&|p, _| p.get(k::product).or(|| s!("salt")).same(product) && !p.get(k::defaulted).t() && poRecvUnits(p).n() > 0.0001);
        let buyUnits = lots.reduce(&|n, p, _| js::add(n, poRecvUnits(p)), 0.0);
        let buyRM: f64 = lots.sum(&|n, p, _| n + poRecvUnits(p).n() * poRate(p), 0.0);
        let openUnits: f64 = if !opening.get(k::costPerKg).nil() { opening.get(k::qty).n0() } else { 0.0 };
        let averageCost: f64 =
            if js::add(buyUnits, openUnits).n() > 0.0 { (buyRM + openUnits * opening.get(k::costPerKg).n0()) / js::add(buyUnits, openUnits).n() } else { 0.0 };
        // from the switch a customer's count stands where it stood, read on the rows it read then
        let cut = if !associate && product.is(s!("salt")) && !opts.get(k::old).t() && rewardScheme(book, product).t() { rewardCut(book) } else { NULL };
        let margin = rewardMargin(obj! {
            id,
            refs: spread![..refs],
            sales: if cut.nil() { sales } else { sales.filter(&|s, _| rewardRid(s.get(k::rid)) <= cut.n()) },
            averageCost,
        });
        let hurdle: f64 = if associate {
            js::or_n(scheme.get(k::associate).or(|| obj! {}).get(k::margin).n(), || scheme.get(k::margin).n())
        } else {
            scheme.get(k::margin).n()
        };
        let mut pooled = V::num(
            (if associate {
                js::add(
                    margin.get(k::mine).get(k::margin),
                    margin.get(k::intro).get(k::margin).n() / js::or_n(scheme.get(k::associate).or(|| obj! {}).get(k::r3Hurdle).n(), || 1.0),
                )
            } else {
                margin.get(k::mine).get(k::margin)
            })
            .fix(2),
        );
        let t = rewardUnits(pooled.n(), V::num(hurdle));
        let mut earned = js::must(t, k::earned).get(k::earned);
        // from the switch an associate's units are the walk's, and a customer redeems nothing (kept by
        // his answer to the loyalty plan's Ask 4): what they hold stays as it stands, read by no spend
        let switched: bool = product.is(s!("salt")) && rewardScheme(book, product).t() && !opts.get(k::old).t();
        if switched && associate {
            let walk = rewardWalk(book, id, UNDEF);
            if walk.t() && walk.get(k::error).t() {
                return obj! { error: walk.get(k::error) };
            }
            if walk.t() {
                earned = walk.get(k::earned);
                pooled = walk.get(k::progress);
            }
        }
        let applied: f64 = js::fix(
            sales.sum(
                &|n, s, _| {
                    if ownerCode(s.get(k::customer)).same(id) {
                        n + (if s.get(k::rebate).t() {
                            if !s.get(k::rebateKg).nil() {
                                s.get(k::rebateKg).n()
                            } else {
                                s.get(k::qty).n0()
                            }
                        } else {
                            0.0
                        }) + js::max(0.0, s.get(k::coverUnits).n0())
                    } else {
                        n
                    }
                },
                0.0,
            ),
            2,
        );
        let balance = obj! {
            earned,
            applied,
            held: js::fix(earned.n() - applied, 2),
            associate,
            margin: pooled,
            redeemable: if associate { TRUE } else { V::bool(!switched) },
            ..if opts.get(k::old).t() { obj! { hurdle } } else { obj! {} },
        };
        if state.get(k::PEOPLE).or(|| obj! {}).get(k::departed).or(|| list![]).some(&|p, _| p.t() && p.get(k::id).same(id)) {
            obj! { ..balance, departed: TRUE, error: "A departed party's reward waits until they return." }
        } else {
            balance
        }
    })
}

/// who the reward reads as an associate: appointed, an R2 or a ref of theirs on a sale, an introduction, or the R0 reseller
pub fn rewardIsAssociate(state: V, allSales: V, id: V) -> bool {
    let _r = js::Region::new();
    state.get(k::associates).or(|| list![]).includes(id)
        || allSales.some(&|s, _| s.get(k::rev).is(s!("R2")) && ownerCode(s.get(k::customer)).same(id) || s.get(k::r#ref).same(id))
        || state.get(k::INTRODUCTIONS).or(|| list![]).some(&|e, _| e.t() && e.get(k::by).same(id))
        || state.get(k::R0_NETWORK).t() && state.get(k::R0_NETWORK).get(k::reseller).same(id)
}

/// THE LOYALTY UNIT (salt only). From REWARD.stated.salt.loyal.since, a CUSTOMER earns one
/// unit at cost for every `every` (20) salt units they buy AT OR ABOVE THEIR OWN PRICE, everyone starting at nought on since (Ask 7). A row
/// counts its final qty, on its pOn, in pOn then rid order, when it is: (a) paid in full by any road (txDates.fullPaid); (b) at or above their
/// price, its goods against listRM over listQty for its size (the drafter's stamp, re-stamped by the fold on an amendment), a row with no
/// stamp counting nothing and a row under it counting none of its units (Ask 2); (c) not itself late, its own delay within the term; and (d)
/// bought while they were not paused on pOn. Paused is a write-off of theirs dated on or before the day, for good (Ask 5), whether or not its
/// goods went out, or the V5b2c rule over the delays as they stood that day: any late in the history and fewer than lateResetRepeat (3)
/// payments on time since, a delay still open that day counting though it was settled later, a late on the same day pausing, and the row's
/// own prompt payment counting in the run. A pause keeps progress and never resets it. A gift, a redemption, a reward or loyal row and a
/// written-off row count nothing. Every `every` units crosses once; one big order may cross twice. An associate, a partner, a supplier and
/// a -R bucket do not walk (Ask 1): they have the associate reward, or pay their partner price. Nothing prices from it. null before the switch.
pub fn loyalScheme(book: V) -> V {
    let R = book.and(|| book.get(k::state)).or(|| obj! {}).get(k::REWARD);
    let L = R.and(|| R.get(k::stated)).and(|| R.get(k::stated).get(k::salt)).and(|| R.get(k::stated).get(k::salt).get(k::loyal)).or(|| obj! {});
    if L.get(k::every).n() > 0.0 && L.get(k::since).is_text() && regex::test(r"^\d{4}-\d{2}-\d{2}$", "", L.get(k::since)) {
        obj! { every: L.get(k::every).n(), since: L.get(k::since) }
    } else {
        NULL
    }
}

pub fn loyalWho(book: V, id: V) -> V {
    js::tidy(|| {
        let state = book.and(|| book.get(k::state)).or(|| obj! {});
        if !id.t() || isBucket(id) {
            return s!("bucket");
        }
        if state.get(k::partners).or(|| list![]).includes(id) {
            return s!("partner");
        }
        if book.get(k::purchases).or(|| list![]).some(&|p, _| p.t() && p.get(k::supplier).t() && ownerCode(p.get(k::supplier)).same(id)) {
            return s!("supplier");
        }
        if rewardIsAssociate(state, book.get(k::sales).or(|| list![]), id) {
            return s!("associate");
        }
        EMPTY
    })
}

/// THE DAY A ROW WAS WRITTEN OFF, read by the loyalty walk and the snapshot's nrsShare alike: the
/// fold's stamp, else the newest Correction on the row from its first handover, else the first handover plus the lock (`lock`, the
/// caller's lockDays: the walk's from TERMS, the share's from RULES; 4 where none is passed), the order's own date only with none of
/// those. `exact` is how nrsShare asks: no road stamps a sale, and by the newest Correction a later
/// note on a written-off row would re-date it, while by the oldest a site order, whose handover is itself a Correction, would be
/// written off on its handover day. So: the newest Correction whose own `was` names `defaulted` (the fold has written what a
/// Correction changed, and a row written off again after being revived reads the later one), else the oldest
/// Correction that moved no units and is not an undo (rows written off before the fold wrote `was`), else the lock.
pub fn writeOffDay(s: V, lock: V, exact: V) -> V {
    js::tidy(|| {
        if s.get(k::defaultedOn).t() {
            return s.get(k::defaultedOn).text();
        }
        let held = txHandSteps(s);
        let first = if js::t(held.len()) && held.nth(0.0).get(k::d).t() { held.nth(0.0).get(k::d).text() } else { NULL };
        let corr = s.get(k::amend).or(|| list![]).filter(&|a, _| {
            a.t() && !a.get(k::undone).t() && a.get(k::kind).is(s!("Correction")) && a.get(k::date).t() && (!first.t() || a.get(k::date).text().ge(first))
        });
        let days = move |rows: V| -> V { js::tidy(|| rows.map(&|a, _| a.get(k::date).text()).sort_text()) };
        if exact.t() {
            let set = days(corr.filter(&|a, _| a.get(k::was).t() && a.get(k::was).has(k::defaulted)));
            if js::t(set.len()) {
                return set.nth(set.len() - 1.0);
            }
            let plain = days(corr.filter(&|a, _| !(js::abs(a.get(k::kg).n0()) > 0.0001) && a.get(k::undoes).nil()));
            if js::t(plain.len()) {
                return plain.nth(0.0);
            }
        } else {
            let steps = days(corr);
            if js::t(steps.len()) {
                return steps.nth(steps.len() - 1.0);
            }
        }
        if first.t() {
            dayIso(dayNo(first) + (if !lock.nil() { lock.n() } else { 4.0 }))
        } else {
            s.get(k::date).or(|| EMPTY).text()
        }
    })
}

/// THE STAND-DOWN (when CN3-WM and CR3-DAM were written off): an associate's standing ends on the day of
/// their first written-off sale, on their own code or their resale account, the day writeOffDay reads exactly (the Correction whose `was`
/// names `defaulted`); null while none is written off. Derived, never imported, so every later write-off of an associate stands them down
/// the same way. From that day they are off the bench (the Desk's associateIds, Salt Admin's associateCodes), the associate credit cap and
/// new resale, and their reward earns nothing (rewardWalk, r3Of); rewardIsAssociate still reads them as associates, so what they earned
/// before the day is never counted again on the customer rule.
pub fn standDown(sales: V, id: V) -> V {
    js::tidy(|| {
        let first = &Cell::new(NULL);
        sales.or(|| list![]).for_each(&|s, _| {
            if !s.t() || !s.get(k::defaulted).t() || !s.get(k::customer).is_text() || !ownerCode(s.get(k::customer)).same(id) {
                return;
            }
            let d = writeOffDay(s, UNDEF, TRUE);
            if d.t() && (first.get().nil() || d.lt(first.get())) {
                first.set(d);
            }
        });
        first.get()
    })
}

pub fn loyaltyWalk(book: V, id: V, today: V) -> V {
    js::tidy(|| {
        let sch = loyalScheme(book);
        if !sch.t() {
            return NULL;
        }
        let who = loyalWho(book, id);
        if who.t() {
            return obj! { walks: FALSE, why: who };
        }
        let rules = book.get(k::state).or(|| obj! {}).get(k::TERMS).or(|| obj! {});
        let need: f64 = if !rules.get(k::lateResetRepeat).nil() { rules.get(k::lateResetRepeat).n() } else { 3.0 };
        let term: f64 = if !rules.get(k::holdDays).nil() { rules.get(k::holdDays).n() } else { 1.0 };
        let mine = book.get(k::sales).or(|| list![]).filter(&|s, _| s.t() && ownsCode(id, s.get(k::customer)));
        // the day of a write-off (Fable's review): the fold's stamp, else the newest Correction on the row from its first handover (the one that wrote it
        // off, or one after it), else the first handover plus the lock, as payDelays dates one; the order's own date only with none of those
        let lock: f64 = if !rules.get(k::lockDays).nil() { rules.get(k::lockDays).n() } else { 4.0 };
        let offDay = move |s: V| -> V { writeOffDay(s, V::num(lock), UNDEF) };
        let offs = mine.filter(&|s, _| s.get(k::defaulted).t()).map(&|a0, _| offDay(a0)).filter(&|a0, _| a0.t()).sort_text();
        // why they are paused on a day: their delays as they stood that day, one settled later read as still open on it
        let pausedOn = move |day: V| -> V {
            js::tidy(|| {
                if js::t(offs.len()) && offs.nth(0.0).le(day) {
                    return s!("writeoff");
                }
                let ds = payDelays(mine, id, day, rules)
                    .map(&|x, _| {
                        if x.get(k::on).text().le(day) {
                            return x;
                        }
                        let late: f64 = dayNo(day) - dayNo(x.get(k::d));
                        if late > term {
                            objects::merge(&[x, obj! { on: day, days: late, open: TRUE }])
                        } else {
                            NULL
                        }
                    })
                    .filter(&|a0, _| a0.t());
                let st = lateOffer(ds, rules);
                if st.get(k::late).t() && st.get(k::run).n() < need {
                    s!("late")
                } else {
                    EMPTY
                }
            })
        };
        let rows = list![];
        mine.for_each(&|s, _| {
            if !s.get(k::product).or(|| s!("salt")).is(s!("salt"))
                || s.get(k::goodwill).t()
                || s.get(k::rebate).t()
                || s.get(k::coverUnits).n() > 0.0
                || s.get(k::rewardOf).t()
                || s.get(k::loyal).t()
                || s.get(k::cancelled).t()
                || s.get(k::defaulted).t()
            {
                return;
            }
            if !s.get(k::date).t() || s.get(k::date).lt(sch.get(k::since)) {
                return;
            }
            let d = txDates(s);
            if !d.get(k::fullPaid).t() || !d.get(k::pOn).t() {
                return;
            }
            rows.push(obj! { s, day: d.get(k::pOn) });
        });
        rows.sort(&|a, b| {
            if a.get(k::day).lt(b.get(k::day)) {
                -1.0
            } else if a.get(k::day).gt(b.get(k::day)) {
                1.0
            } else {
                rewardRid(a.get(k::s).get(k::rid)) - rewardRid(b.get(k::s).get(k::rid))
            }
        });
        let units = &Cell::new(0.0);
        let earned = &Cell::new(0.0);
        let crossings = list![];
        let read = list![];
        rows.for_each(&|one, _| {
            take!(one, s, day);
            let q: f64 = s.get(k::qty).n0();
            let list: f64 = s.get(k::listRM).n();
            let lq: f64 = if s.get(k::listQty).n() > 0.0 { s.get(k::listQty).n() } else { q };
            let mut why = EMPTY;
            // (c) and (d) at once: the row's own delay is among the day's, so a row paid late pauses itself
            if !(list > 0.0) || !(q > 0.0) {
                why = s!("unstamped");
            } else if txGoods(s) < list * q / lq - 0.005 {
                why = s!("under");
            } else if txHandSteps(s).some(&|x, _| !x.get(k::dated).t() || !x.get(k::d).t()) {
                why = s!("undated"); // Fable's review: its lateness cannot be read
            } else {
                why = pausedOn(day);
            }
            read.push(obj! { rid: s.get(k::rid), day, qty: q, counts: !why.t(), why: why.or(|| NULL) });
            if why.t() {
                return;
            }
            units.set(js::fix(units.get() + q, 4));
            while units.get() >= sch.get(k::every).n() - 1e-9 {
                host::turn();
                units.set(js::fix(units.get() - sch.get(k::every).n(), 4));
                earned.set(earned.get() + 1.0);
                crossings.push(obj! { rid: s.get(k::rid), day });
            }
        });
        let on = today.or(|| dates::to_iso(dates::from(js::add(now(), 8.0 * 3600000.0))).slice(0.0, 10.0));
        let why = pausedOn(on);
        obj! {
            walks: TRUE,
            every: sch.get(k::every),
            since: sch.get(k::since),
            earned: earned.get(),
            units: js::fix(units.get(), 2),
            next: js::max(0.0, js::min(1.0, js::fix(units.get() / sch.get(k::every).n(), 4))),
            paused: why.t(),
            why: why.or(|| NULL),
            crossings,
            rows: read,
        }
    })
}

/// THE MEDIAN GAP BETWEEN ORDER DATES (the desk's custCadence, moved here for Salt Admin's This customer card): over the priced
/// rows handed in (W.pricedSales), the party's own code, and with merge their -R bucket too; null under two dates
pub fn cadenceOf(sales: V, id: V, merge: V) -> V {
    js::tidy(|| {
        let ds = spread![..sets::set_of(
            sales
                .or(|| list![])
                .filter(&|s, _| {
                    s.t()
                        && (if merge.t() { ownsCode(id, s.get(k::customer)) } else { s.get(k::customer).same(id) })
                        && !s.get(k::cancelled).t()
                        && s.get(k::date).t()
                })
                .map(&|s, _| s.get(k::date)),
        )]
        .sort_text();
        if ds.len() < 2.0 {
            return NULL;
        }
        let g = list![];
        {
            let mut i: f64 = 1.0;
            while i < ds.len() {
                host::turn();
                g.push(js::round((dates::from(ds.nth(i)).n() - dates::from(ds.nth(i - 1.0)).n()) / 86400000.0));
                i += 1.0;
            }
        }
        let sorted = g.slice(0.0, f64::INFINITY).sort(&|a, b| a.n() - b.n());
        obj! { n: ds.len(), med: sorted.nth(js::floor(sorted.len() / 2.0)), last: ds.nth(ds.len() - 1.0), gaps: g }
    })
}

pub fn coverPlan(args: V) -> V {
    take!(args, qty, free, ask, goods, cost);
    if !(qty.n() > 0.0) || !(free.n() > 0.009) || ask.nil() {
        return NULL;
    }
    let gap: f64 = js::fix(ask.n() - goods.n(), 2);
    if !(gap > 0.009) || !(cost.n() > 0.0) {
        return NULL;
    }
    let units: f64 = js::floor(js::min(free.n(), gap / cost.n()) * 100.0) / 100.0;
    if units > 0.0 {
        obj! { free, ask, gap, cost, units, rm: js::fix(units * cost.n(), 2) }
    } else {
        NULL
    }
}

pub fn rewardReservation(entry: V, book: V) -> V {
    js::tidy(|| {
        let p = entry.and(|| entry.get(k::payload));
        if !p.t() {
            return NULL;
        }
        if p.get(k::mode).is(s!("redeem")) {
            return obj! { party: ownerCode(p.get(k::party)), product: p.get(k::product).or(|| s!("salt")), units: p.get(k::qty).n0() };
        }
        if p.get(k::mode).is(s!("new")) && p.get(k::direction).is(s!("SELL")) && p.get(k::more).t() && p.get(k::more).get(k::coverUnits).n() > 0.0 {
            return obj! { party: ownerCode(p.get(k::party)), product: p.get(k::product).or(|| s!("salt")), units: p.get(k::more).get(k::coverUnits).n() };
        }
        if p.get(k::mode).is(s!("amend")) && p.get(k::kind).is(s!("Correction")) && !p.get(k::direction).is(s!("BUY")) && p.get(k::fields).t() {
            let row = book.get(k::sales).or(|| list![]).find(&|s, _| {
                if p.get(k::rid).t() {
                    s.get(k::rid).same(p.get(k::rid))
                } else {
                    ovKey(s).same(p.get(k::orderKey))
                }
            });
            // a loyalty unit is never read as a spend
            if !row.t() || row.get(k::loyal).t() {
                return NULL;
            }
            let f = p.get(k::fields);
            let attribution = attributionOf(row, UNDEF);
            let terms = obj! {
                party: if attribution.get(k::stream).is(s!("R2")) { attribution.get(k::downstream).or(|| NULL) } else { row.get(k::customer) },
                assoc: attribution.get(k::assoc),
                stream: attribution.get(k::stream),
                ..f,
            };
            let customer = if terms.get(k::stream).is(s!("R2")) && terms.get(k::assoc).t() {
                bookR2(obj! {}, s!("customer"), terms.get(k::assoc), NULL).get(k::customer)
            } else if row.get(k::rev).is(s!("R2")) && !terms.get(k::assoc).t() {
                terms.get(k::party).or(|| ownerCode(row.get(k::customer)))
            } else {
                terms.get(k::party).or(|| row.get(k::customer))
            };
            let after = obj! { ..row, ..f, customer };
            let spent = move |s: V| -> f64 {
                (if s.get(k::rebate).t() {
                    if !s.get(k::rebateKg).nil() {
                        s.get(k::rebateKg).n()
                    } else {
                        s.get(k::qty).n0()
                    }
                } else {
                    0.0
                }) + js::max(0.0, s.get(k::coverUnits).n0())
            };
            let same: bool = ownerCode(after.get(k::customer)).same(ownerCode(row.get(k::customer)))
                && after.get(k::product).or(|| s!("salt")).same(row.get(k::product).or(|| s!("salt")));
            let units: f64 = js::max(0.0, spent(after) - (if same { spent(row) } else { 0.0 }));
            if units > 0.009 {
                return obj! { party: ownerCode(after.get(k::customer)), product: after.get(k::product).or(|| s!("salt")), units };
            }
        }
        NULL
    })
}

pub fn entryReservationFault(entry: V, pending: V, book: V) -> V {
    js::tidy(|| {
        let p = entry.and(|| entry.get(k::payload));
        if !p.t() {
            return EMPTY;
        }
        let entries = spread![..sets::values(sets::map_of(
            pending.or(|| list![]).filter(&|e, _| e.t() && !e.get(k::at).same(entry.get(k::at))).map(&|e, _| list![e.get(k::at), e]),
        ))];
        if p.get(k::mode).is(s!("repay")) {
            let loan = book.get(k::state).or(|| obj! {}).get(k::loans).or(|| list![]).find(&|l, _| l.t() && l.get(k::rid).same(p.get(k::loan)));
            if !loan.t() {
                return s!("The loan no longer exists.");
            }
            let cash: bool = loan.get(k::form).is(s!("cash"));
            let field = if cash { s!("rm") } else { s!("kg") };
            let paid: f64 = loan.get(k::repaid).or(|| list![]).sum(&|n, r, _| n + r.at(field).n0(), 0.0);
            let reserved: f64 = entries.sum(
                &|n, e, _| {
                    if e.get(k::payload).t() && e.get(k::payload).get(k::mode).is(s!("repay")) && e.get(k::payload).get(k::loan).same(p.get(k::loan)) {
                        n + e.get(k::payload).at(field).n0()
                    } else {
                        n
                    }
                },
                0.0,
            );
            let room: f64 = (if cash { loan.get(k::valueRM).n() } else { loan.get(k::valueKg).n() }) - paid - reserved;
            if loan.get(k::status).is(s!("settled")) || !(p.at(field).n() > 0.0) || p.at(field).n() > room + 0.005 {
                return cat!["This repays ", p.at(field).n0(), " against ", js::fix(room, 2), " still owing after payments already on their way."];
            }
            // a clearing by their sales takes only the credit their margin has earned, less clearings already on their way
            if !p.get(k::by).nil() && !p.get(k::by).is(s!("sales")) {
                return s!("A repayment is in cash or goods, or cleared by their sales.");
            }
            if p.get(k::by).is(s!("sales")) {
                let ls = if cash { loanSalesOf(book, p.get(k::loan)) } else { NULL };
                if !ls.t() {
                    return s!("Only a cash loan to an associate or a partner is cleared by their sales.");
                }
                if p.get(k::date).is_text() && p.get(k::date).lt(ls.get(k::from)) {
                    return cat!["A clearing by their sales is dated on or after ", ls.get(k::from), ", the day their sales start to count."];
                }
                let held: f64 = entries.sum(
                    &|n, e, _| {
                        if e.get(k::payload).t()
                            && e.get(k::payload).get(k::mode).is(s!("repay"))
                            && e.get(k::payload).get(k::loan).same(p.get(k::loan))
                            && e.get(k::payload).get(k::by).is(s!("sales"))
                        {
                            n + e.get(k::payload).get(k::rm).n0()
                        } else {
                            n
                        }
                    },
                    0.0,
                );
                let credit: f64 = js::max(0.0, ls.get(k::untaken).n() - held);
                if p.get(k::rm).n() > credit + 0.005 {
                    return cat![
                        "This clears ",
                        p.get(k::rm).n0(),
                        " against ",
                        js::fix(credit, 2),
                        " their sales have earned after clearings already on their way.",
                    ];
                }
            }
        }
        let spend = rewardReservation(entry, book);
        if spend.t() {
            let claim = inputResource(entry, book); // the one refusal, so a customer's spend is refused here as at admission
            if claim.t() && claim.get(k::error).t() {
                return claim.get(k::error);
            }
            let balance = rewardAccount(book, spend.get(k::party), spend.get(k::product), UNDEF);
            if balance.get(k::error).t() {
                return balance.get(k::error);
            }
            let reserved: f64 = entries
                .reduce(
                    &|n, e, _| {
                        let held = rewardReservation(e, book);
                        if held.t() && held.get(k::party).same(spend.get(k::party)) && held.get(k::product).same(spend.get(k::product)) {
                            js::add(n, held.get(k::units))
                        } else {
                            n
                        }
                    },
                    0.0,
                )
                .n();
            if spend.get(k::units).n() > balance.get(k::held).n() - reserved + 0.005 {
                return s!("The reward is already spent or reserved by another input awaiting its fold.");
            }
        }
        EMPTY
    })
}

pub fn inputConsumesResource(entry: V) -> V {
    js::tidy(|| {
        let p = entry.and(|| entry.get(k::payload));
        if p.t() {
            (if p.get(k::mode).is(s!("repay")) || p.get(k::mode).is(s!("redeem")) {
                TRUE
            } else {
                (if p.get(k::mode).is(s!("new")) { p.get(k::more) } else { FALSE }).and(|| p.get(k::more).get(k::coverUnits).n() > 0.0)
            })
            .or(|| {
                (if p.get(k::mode).is(s!("amend")) && p.get(k::kind).is(s!("Correction")) { p.get(k::fields) } else { FALSE }).and(|| {
                    list!["rebate", "rebateKg", "coverUnits", "qty", "party", "product", "assoc", "stream", "downstream"]
                        .some(&|k, _| p.get(k::fields).has(k.key()))
                })
            })
        } else {
            FALSE
        }
    })
}

pub fn inputResource(entry: V, book: V) -> V {
    js::tidy(|| {
        let p = entry.and(|| entry.get(k::payload));
        if !p.t() {
            return NULL;
        }
        if p.get(k::mode).is(s!("repay")) {
            let loan = book.get(k::state).or(|| obj! {}).get(k::loans).or(|| list![]).find(&|l, _| l.t() && l.get(k::rid).same(p.get(k::loan)));
            if !loan.t() || loan.get(k::status).is(s!("settled")) {
                return obj! { error: "Choose an open loan." };
            }
            let cash: bool = loan.get(k::form).is(s!("cash"));
            let field = if cash { s!("rm") } else { s!("kg") };
            let paid: f64 = loan.get(k::repaid).or(|| list![]).sum(&|n, r, _| n + r.at(field).n0(), 0.0);
            return obj! {
                resource: cat!["loan:", loan.get(k::rid)],
                amount: p.at(field).n0(),
                available: (if cash { loan.get(k::valueRM).n() } else { loan.get(k::valueKg).n() }) - paid,
            };
        }
        let spend = rewardReservation(entry, book);
        if !spend.t() {
            return NULL;
        }
        let reward = rewardAccount(book, spend.get(k::party), spend.get(k::product), UNDEF);
        // from the switch a customer redeems nothing, on every road: a redemption,
        // a cover, an offset and a Correction putting reward on their row are all refused here, the one place admission and the reservation read
        if !reward.get(k::error).t() && reward.get(k::redeemable) == FALSE {
            return obj! { error: "A customer's reward is not redeemed: only an associate's is." };
        }
        if reward.get(k::error).t() {
            reward
        } else {
            obj! { resource: cat!["reward:", spend.get(k::product), ":", spend.get(k::party)], amount: spend.get(k::units), available: reward.get(k::held) }
        }
    })
}

pub fn tradeEntry(args: V) -> V {
    take!(
        args,
        at,
        product,
        direction,
        party,
        date,
        qty,
        total,
        cash,
        movedUnits,
        delivery = 0.0,
        freight = 0.0,
        handover = NULL,
        assoc = NULL,
        stream = NULL,
        downstream = NULL,
        note = NULL,
        second = NULL,
        more = NULL,
        coverFree = NULL,
        trip = NULL,
        expectedOn = NULL,
        raw,
    );
    let booking = obj! { customer: party };
    if direction.is(s!("SELL")) && assoc.t() && stream.is(s!("R2")) {
        bookR2(booking, s!("customer"), assoc, downstream);
    }
    let state = txStat(obj! { total, qty, cash, delivery, deliveredQty: movedUnits });
    let status = if state.get(k::pay).is(s!("Paid")) {
        s!("paid")
    } else if state.get(k::pay).is(s!("Unpaid")) {
        s!("unpaid")
    } else {
        s!("partial")
    };
    obj! {
        at,
        r#type: direction,
        party: booking.get(k::customer),
        qty,
        total,
        status,
        raw: if raw.is_undef() {
            cat![
                if direction.is(s!("SELL")) { s!("Sell ") } else { s!("Buy ") },
                qty,
                " unit ",
                product,
                if direction.is(s!("SELL")) { s!(" to ") } else { s!(" from ") },
                booking.get(k::customer),
                " for ",
                total,
                " on ",
                date,
                if delivery.n() > 0.009 { cat![" plus ", delivery, " delivery"] } else { EMPTY },
                if freight.n() > 0.009 { cat![" plus ", freight, " freight"] } else { EMPTY },
                if handover.t() { cat![", ", handover] } else { EMPTY },
                if expectedOn.t() { cat![", expected ", expectedOn] } else { EMPTY },
                ", ",
                cash,
                " cash, ",
                movedUnits,
                " unit moved → ",
                state.get(k::order),
                if assoc.t() { cat![if stream.is(s!("R2")) { s!(" (R2 via ") } else { s!(" (R3 referred by ") }, assoc, ")"] } else { EMPTY },
                if downstream.t() { cat![", end buyer ", downstream] } else { EMPTY },
                if more.t() && more.get(k::coverUnits).n() > 0.0 {
                    cat![", covered by ", more.get(k::coverUnits), " unit reward, ", more.get(k::coverRM)]
                } else {
                    EMPTY
                },
            ]
        } else {
            raw
        },
        payload: obj! {
            mode: "new",
            product,
            direction,
            party,
            newId: NULL,
            date,
            qty,
            total,
            delivery,
            freight,
            cash,
            kg: movedUnits,
            assoc,
            stream,
            downstream,
            kind: NULL,
            orderCode: NULL,
            linkTo: NULL,
            note,
            handover,
            second,
            more,
            coverFree,
            ..if trip.t() { obj! { trip } } else { obj! {} },
            ..if expectedOn.t() { obj! { expectedOn } } else { obj! {} },
        },
    }
}

/// WHAT A CUSTOMER'S ORDERS SAY OF THEIR TIER ("based on their most recent purchase, to the nearest tens, each customer can be assigned a tier"). `level` reads
/// a size and its goods as a 1 unit price (the pricing engine's tierLevel). Their own orders of the book: dated, sized and priced, not cancelled (one written
/// off since was still agreed at its price), no reward, goodwill or covered unit and no one-off he let stand. An order under `least` a unit is counted and read
/// as no price. A resale account's orders are its associate's friends' and are not read. `last` is the newest, {date, qty, paid, level}, and `top` the highest
/// they paid in full, the newest of equals, both null with none. It says and prices nothing: he places them (src/maker-inputs.js makerPlace).
pub fn placeOf(args: V) -> V {
    js::tidy(|| {
        take!(args, sales, code, product, least, level);
        let rows = sales
            .or(|| list![])
            .filter(&|s, _| {
                s.t()
                    && s.get(k::product).or(|| s!("salt")).same(product)
                    && s.get(k::customer).same(code)
                    && s.get(k::date).t()
                    && s.get(k::total).n() > 0.0
                    && s.get(k::qty).n() > 0.0
                    && !s.get(k::rebate).t()
                    && !s.get(k::goodwill).t()
                    && !s.get(k::rewardOf).t()
                    && !s.get(k::oneOff).t()
                    && !(s.get(k::coverUnits).n() > 0.0)
                    && !txStat(s).get(k::order).is(s!("Cancelled"))
            })
            .map(&|s, _| obj! {
                date: s.get(k::date).text().slice(0.0, 10.0),
                qty: s.get(k::qty).n(),
                paid: js::fix(txGoods(s), 2),
                level: level.call(&[V::num(s.get(k::qty).n()), V::num(txGoods(s))]).fix(2),
                full: s.get(k::cash).n0() >= s.get(k::total).n() - 0.01,
            })
            .sort(&|a, b| {
                if a.get(k::date).lt(b.get(k::date)) {
                    -1.0
                } else if a.get(k::date).gt(b.get(k::date)) {
                    1.0
                } else {
                    0.0
                }
            });
        let read = rows.filter(&|r, _| r.get(k::level).ge(least));
        let out = move |r: V| -> V {
            if r.t() {
                obj! { date: r.get(k::date), qty: r.get(k::qty), paid: r.get(k::paid), level: r.get(k::level) }
            } else {
                NULL
            }
        };
        obj! {
            orders: rows.len(),
            last: out(read.nth(read.len() - 1.0)),
            top: out(read.filter(&|r, _| r.get(k::full).t()).reduce(&|m, r, _| if !m.t() || r.get(k::level).ge(m.get(k::level)) { r } else { m }, NULL)),
        }
    })
}

pub fn tierSetEntry(args: V) -> V {
    js::tidy(|| {
        take!(args, at, tiers, unit = NULL, raw);
        let codes = tiers.keys();
        let copied = obj! {};
        codes.for_each(&|c, _| {
            copied.put(c, obj! {});
            tiers.at(c).keys().for_each(&|p, _| {
                copied.at(c).put(p, tiers.at(c).at(p));
            });
        });
        let say = move |t: V| -> V {
            if t.nil() {
                s!("not set")
            } else if t.is_num() {
                cat![js::fix(t.n() * 100.0, 2), "% lift"]
            } else {
                t.text()
            }
        };
        obj! {
            at,
            r#type: "TIER",
            party: if codes.len() == 1.0 { codes.nth(0.0) } else { NULL },
            qty: NULL,
            total: NULL,
            status: "tierset",
            raw: if raw.is_undef() {
                cat![
                    "Set ",
                    codes.map(&|c, _| cat![c, ": ", copied.at(c).keys().map(&|p, _| cat![p, " ", say(copied.at(c).at(p))]).join(s!(", "))]).join(s!("; ")),
                ]
            } else {
                raw
            },
            payload: obj! { mode: "tierset", tiers: copied, ..if unit.t() { obj! { unit } } else { obj! {} } },
        }
    })
}

pub fn loanEntry(args: V) -> V {
    take!(args, at, product, direction, party, date, form, amount, note = NULL, raw);
    let cash: bool = form.is(s!("cash"));
    let r#type = if direction.is(s!("in")) { s!("BORROW") } else { s!("LEND") };
    obj! {
        at,
        r#type,
        party,
        qty: if cash { NULL } else { amount },
        total: if cash { amount } else { NULL },
        status: "open",
        raw: if raw.is_undef() {
            if cash {
                cat![
                    if direction.is(s!("in")) { s!("Borrowed ") } else { s!("Lent ") },
                    amount,
                    " in cash ",
                    if direction.is(s!("in")) { s!("from ") } else { s!("to ") },
                    party,
                    " on ",
                    date,
                ]
            } else {
                cat![
                    if direction.is(s!("in")) { s!("Borrowed ") } else { s!("Lent ") },
                    amount,
                    " unit ",
                    product,
                    " ",
                    if direction.is(s!("in")) { s!("from ") } else { s!("to ") },
                    party,
                    " on ",
                    date,
                ]
            }
        } else {
            raw
        },
        payload: obj! {
            mode: "loan",
            form,
            product: if cash { NULL } else { product },
            direction,
            party,
            date,
            qty: if cash { NULL } else { amount },
            total: if cash { amount } else { NULL },
            cash: NULL,
            kg: if cash { NULL } else { amount },
            rm: if cash { amount } else { NULL },
            note,
        },
    }
}

pub fn repaymentEntry(args: V) -> V {
    take!(args, at, loan, party, date, form, product, amount, by = NULL, note = NULL, raw);
    let cash: bool = form.is(s!("cash"));
    let bySales: bool = cash && by.is(s!("sales")); // a cash loan cleared by their sales (loanSales) moves no cash
    obj! {
        at,
        r#type: "REPAY",
        party,
        qty: if cash { NULL } else { amount },
        total: if cash { amount } else { NULL },
        status: "open",
        raw: if raw.is_undef() {
            if bySales {
                cat!["Cleared ", amount, " of loan ", loan.get(k::rid), " by the sales of ", party, " on ", date]
            } else {
                cat![
                    "Repaid ",
                    if cash { amount } else { cat![amount, " unit ", product] },
                    " ",
                    if loan.get(k::direction).is(s!("in")) { s!("to ") } else { s!("by ") },
                    party,
                    " against loan ",
                    loan.get(k::rid),
                    " on ",
                    date,
                ]
            }
        } else {
            raw
        },
        payload: obj! {
            mode: "repay",
            loan: loan.get(k::rid),
            party: loan.get(k::party),
            date,
            kg: if cash { NULL } else { amount },
            rm: if cash { amount } else { NULL },
            qty: NULL,
            total: NULL,
            cash: NULL,
            note,
            ..if bySales { obj! { by: "sales" } } else { obj! {} },
        },
    }
}

/// HIS WORD: LOANS ARE FOR ASSOCIATES AND PARTNERS ONLY, AND A CASH LOAN TO ONE MAY BE CLEARED BY THEIR SALES ("Associates can pay
/// them in cash or they can pay in terms of getting sales such that gross margin is triple the amount owed. They can track their progress").
/// A loan in goods is repaid in goods, as before. A cash loan out to an associate or a partner (loanParty: a partner is an associate with a -R
/// account) is repaid in cash, or cleared by the gross margin of their own orders and their -R friends' orders, every book, paid in full on or
/// after the loan's day, and never before LOAN_SALES.since, the day the rule began: LOAN_SALES.times amount of margin clears one owed.
/// A row's margin is what its goods were sold for less its own unit cost, a rebate's part taken off as the reward walk takes it (loanSaleRow); a
/// cancelled, defaulted, goodwill, loyalty or reward row counts nothing, and a row with no cost on it counts nothing until it is costed (it is
/// listed as uncosted). Each sale counts toward one loan: a party's loans take margin oldest first, each up to times what it can still clear
/// (loanSales). What the margin has earned is credit; he takes it with a repayment marked by 'sales' (his tap on Salt Admin), which moves no
/// cash: the amount cleared is a cost in the profit and loss, and stays out of the till in the cash flow (loanCashOut).
pub static LOAN_SALES: js::Table = js::Table::of(|| obj! { times: 3.0, since: "2026-12-21" });

pub fn loanParty(state: V, code: V) -> bool {
    let _r = js::Region::new();
    if !code.is_text() || !code.t() || isBucket(code) {
        return false;
    }
    let st = state.or(|| obj! {});
    st.get(k::associates).or(|| list![]).includes(code) || st.get(k::partners).or(|| list![]).includes(code)
}

pub fn loanRepaid(l: V) -> V {
    js::tidy(|| {
        let cash = &Cell::new(0.0);
        let sales = &Cell::new(0.0);
        l.and(|| l.get(k::repaid)).or(|| list![]).for_each(&|x, _| {
            if !x.t() || x.get(k::rm).nil() {
                return;
            }
            if x.get(k::by).is(s!("sales")) {
                sales.set(sales.get() + x.get(k::rm).n0());
            } else {
                cash.set(cash.get() + x.get(k::rm).n0());
            }
        });
        obj! { cash: js::fix(cash.get(), 2), sales: js::fix(sales.get(), 2) }
    })
}

/// what of a cash loan is out of the till: while open, what was lent less the cash back; once settled, only what their sales cleared
pub fn loanCashOut(l: V) -> V {
    js::tidy(|| {
        if !l.t() || !l.get(k::form).is(s!("cash")) {
            return val!(0.0);
        }
        let r = loanRepaid(l);
        if l.get(k::status).is(s!("settled")) {
            r.get(k::sales)
        } else {
            V::num(js::fix(js::max(0.0, l.get(k::valueRM).n0() - r.get(k::cash).n()), 2))
        }
    })
}

/// the day a cash loan's sales start to count, or null where the rule does not reach it
pub fn loanSalesFrom(l: V, state: V) -> V {
    if !l.t() || !l.get(k::form).is(s!("cash")) || l.get(k::direction).is(s!("in")) || l.get(k::preOpening).t() || !loanParty(state, l.get(k::party)) {
        return NULL;
    }
    if !l.get(k::date).is_text() || !regex::test(DAY_RE, "", l.get(k::date)) {
        return NULL;
    }
    if l.get(k::date).gt(LOAN_SALES.get(k::since)) {
        l.get(k::date)
    } else {
        LOAN_SALES.get(k::since)
    }
}

pub fn loanSaleRow(s: V, code: V) -> V {
    js::tidy(|| {
        if !s.t() || !s.get(k::customer).is_text() || !ownerCode(s.get(k::customer)).same(code) {
            return NULL;
        }
        if s.get(k::cancelled).t()
            || s.get(k::defaulted).t()
            || s.get(k::goodwill).t()
            || s.get(k::loyal).t()
            || s.get(k::rewardOf).t()
            || s.get(k::total).nil()
        {
            return NULL;
        }
        let d = txDates(s);
        if !d.get(k::fullPaid).t() || !d.get(k::pOn).t() {
            return NULL;
        }
        let mut rm: f64 = s.get(k::total).n0();
        let mut q: f64 = s.get(k::qty).n0();
        if s.get(k::rebate).t() {
            rm = js::max(0.0, rm - s.get(k::settledRM).n0());
            q = js::max(0.0, q - (if !s.get(k::rebateKg).nil() { s.get(k::rebateKg).n() } else { q }));
            if rm < 0.009 && q < 1e-9 {
                return NULL;
            }
        }
        let uc = txUnitCost(s, NULL);
        let row = obj! { rid: s.get(k::rid).or(|| NULL), day: d.get(k::pOn), book: s.get(k::product).or(|| s!("salt")) };
        if uc.nil() {
            obj! { ..row, uncosted: TRUE }
        } else {
            obj! { ..row, margin: js::fix(rm - q * uc.n(), 2) }
        }
    })
}

/// every cash loan the rule reaches, with what their sales have earned toward it; book is the engine's {state, sales} or the book itself
pub fn loanSales(book: V) -> V {
    js::tidy(|| {
        let st = book.and(|| book.get(k::state)).or(|| book).or(|| obj! {});
        let loans = if st.get(k::loans).is_arr() { st.get(k::loans) } else { list![] };
        let sales = if book.and(|| book.get(k::sales)).is_arr() {
            book.get(k::sales)
        } else if st.get(k::sales).is_arr() {
            st.get(k::sales)
        } else {
            list![]
        };
        let times = LOAN_SALES.get(k::times);
        let byParty = sets::new_map();
        let out = list![];
        loans.for_each(&|l, _| {
            let from = loanSalesFrom(l, st);
            if !from.t() {
                return;
            }
            let r = loanRepaid(l);
            let lent: f64 = js::fix(l.get(k::valueRM).n0(), 2);
            let settled: bool = l.get(k::status).is(s!("settled"));
            let owed: f64 = if settled { 0.0 } else { js::fix(js::max(0.0, lent - r.get(k::cash).n() - r.get(k::sales).n()), 2) };
            // the margin it may take: times what is still to clear, and for a settled loan only what its sales already cleared
            let cap: f64 = js::fix(times.n() * (if settled { r.get(k::sales).n() } else { js::max(0.0, lent - r.get(k::cash).n()) }), 2);
            let x = obj! {
                rid: l.get(k::rid).or(|| NULL),
                party: l.get(k::party),
                date: l.get(k::date),
                from,
                times,
                lent,
                cash: r.get(k::cash),
                taken: r.get(k::sales),
                owed,
                settled,
                cap,
                margin: 0.0,
                rows: list![],
                uncosted: list![],
            };
            sets::map_get(byParty, l.get(k::party)).or(|| sets::map_get(sets::map_set(byParty, l.get(k::party), list![]), l.get(k::party))).push(x);
            out.push(x);
        });
        sets::walk(byParty, &|list, code| {
            list.sort(&|a, b| {
                if a.get(k::from).lt(b.get(k::from)) {
                    -1.0
                } else if a.get(k::from).gt(b.get(k::from)) {
                    1.0
                } else if a.get(k::date).lt(b.get(k::date)) {
                    -1.0
                } else if a.get(k::date).gt(b.get(k::date)) {
                    1.0
                } else {
                    rewardRid(a.get(k::rid)) - rewardRid(b.get(k::rid))
                }
            });
            let rows = sales.map(&|s, _| loanSaleRow(s, code)).filter(&|a0, _| a0.t()).sort(&|a, b| {
                if a.get(k::day).lt(b.get(k::day)) {
                    -1.0
                } else if a.get(k::day).gt(b.get(k::day)) {
                    1.0
                } else {
                    rewardRid(a.get(k::rid)) - rewardRid(b.get(k::rid))
                }
            });
            rows.for_each(&|r, _| {
                if r.get(k::uncosted).t() {
                    list.filter(&|x, _| x.get(k::from).le(r.get(k::day))).for_each(&|x, _| {
                        x.get(k::uncosted).on(k::push).push(r.get(k::rid));
                    });
                }
            });
            // the oldest loan first takes the net margin of the paid orders from its own day on, in the order they were paid, until it holds its cap; the order
            // that fills it passes what is over to the next loan, and an order paid before a loan's day counts for none from there on. So a loss after a loan
            // is full comes off what was over, never off the loan, and a loan with nothing to clear takes nothing, a loss included
            let costed = rows.filter(&|r, _| !r.get(k::uncosted).t());
            let mut i: f64 = 0.0;
            let mut carry = NULL;
            for x in list.iter() {
                let mut m = val!(0.0);
                {
                    'each: loop {
                        host::turn();
                        'turn: {
                            let mut r = UNDEF;
                            if carry.t() {
                                r = carry;
                                carry = NULL;
                            } else if i < costed.len() {
                                let c = costed.nth({
                                    let t = i;
                                    i = t + 1.0;
                                    t
                                });
                                r = obj! { day: c.get(k::day), rid: c.get(k::rid), v: c.get(k::margin) };
                            } else {
                                break 'each;
                            }
                            if r.get(k::day).lt(x.get(k::from)) {
                                break 'turn;
                            }
                            if m.n() >= x.get(k::cap).n() - 0.005 {
                                carry = r;
                                break 'each;
                            }
                            let room: f64 = js::fix(x.get(k::cap).n() - m.n(), 2);
                            if r.get(k::v).n() > room {
                                m = x.get(k::cap);
                                x.get(k::rows).on(k::push).push(r.get(k::rid));
                                carry = obj! { ..r, v: js::fix(r.get(k::v).n() - room, 2) };
                                break 'each;
                            }
                            m = V::num(js::add(m, r.get(k::v)).fix(2));
                            x.get(k::rows).on(k::push).push(r.get(k::rid));
                        }
                    }
                }
                x.set(k::margin, m);
            }
        });
        out.map(&|x, _| {
            // earned rounds down to the cent, so what is cleared never asks more margin than was made (review L8)
            let earned: f64 = js::floor(js::max(0.0, x.get(k::margin).n()) / x.get(k::times).n() * 100.0 + 0.000001) / 100.0;
            let untaken: f64 = if x.get(k::settled).t() { 0.0 } else { js::fix(js::max(0.0, js::min(x.get(k::owed).n(), earned - x.get(k::taken).n())), 2) };
            let left: f64 = js::fix(js::max(0.0, x.get(k::owed).n() - untaken), 2);
            // cleared: the part of what is still owed their sales already cover, a share of one (the Counter's bar)
            obj! {
                ..x,
                earned,
                untaken,
                left,
                need: js::fix(left * x.get(k::times).n(), 2),
                cleared: if x.get(k::owed).n() > 0.005 { V::num(js::max(0.0, js::min(1.0, js::fix(untaken / x.get(k::owed).n(), 4)))) } else { val!(1.0) },
            }
        })
    })
}

pub fn loanSalesOf(book: V, rid: V) -> V {
    js::tidy(|| loanSales(book).find(&|x, _| x.get(k::rid).same(rid)).or(|| NULL))
}

pub fn giftEntry(args: V) -> V {
    take!(args, at, product, party, date, qty, movedUnits = qty, handover = NULL, note = NULL, raw);
    obj! {
        at,
        r#type: "GIFT",
        party,
        qty,
        total: 0.0,
        status: "inkind",
        raw: if raw.is_undef() { cat!["Give ", qty, " unit ", product, " free to ", party, " on ", date] } else { raw },
        payload: obj! { mode: "gift", product, party, qty, date, kg: movedUnits, handover, note },
    }
}

/// UNITS OUT WITH NO SALE, filed from Salt Admin: own use, a sample or a gift, spillage or damage,
/// a delivery that came in short. One word, non-revenue (no reason is chosen); what it was goes in the note. It lands in selfUseLog by
/// the drafter's loss mode; the fold's date gate (apply.rs) decides whether it draws the shelf or explains a count that already found it short.
pub fn lossEntry(args: V) -> V {
    take!(args, at, product, date, kg, note = NULL);
    obj! {
        at,
        r#type: "LOSS",
        party: "non-revenue",
        qty: kg,
        total: 0.0,
        status: "nonrev",
        raw: cat!["Out with no sale: ", kg, " unit ", product, " on ", date],
        payload: obj! { mode: "loss", product, date, kg, why: "nonrev", note },
    }
}

pub fn redeemEntry(args: V) -> V {
    take!(args, at, product, party, date, qty, earned, applied, balance);
    obj! {
        at,
        r#type: "REDEEM",
        party,
        qty,
        total: 0.0,
        status: "inkind",
        raw: cat!["Redeem ", qty, " free unit ", product, " for ", party, " on ", date],
        payload: obj! { mode: "redeem", product, party, qty, date, earned, applied, balance },
    }
}

pub fn rebateOffsetEntry(args: V) -> V {
    take!(args, at, party, date, sale, units, rm, raw, auto = FALSE);
    obj! {
        at,
        r#type: "AMEND",
        party,
        qty: 0.0,
        total: 0.0,
        status: "inkind",
        raw: if raw.is_undef() {
            cat!["Rebate offset ", units, " unit for ", party, " against ", sale.get(k::date).or(|| s!("undated")), " order, ", rm, " settled in kind"]
        } else {
            raw
        },
        payload: obj! {
            ..if auto.t() { obj! { auto: TRUE } } else { obj! {} },
            mode: "amend",
            kind: "Correction",
            direction: "SELL",
            party,
            rid: sale.get(k::rid).or(|| NULL),
            orderKey: ovKey(sale),
            date,
            fields: obj! {
                settledRM: js::add(sale.get(k::settledRM).n0(), rm).fix(2),
                rebate: TRUE,
                rebateKg: js::add(sale.get(k::rebateKg).n0(), units).fix(2),
            },
        },
    }
}

pub fn addIdEntry(args: V) -> V {
    take!(args, at, code, kind, parent = NULL, rev = NULL, geo = NULL, tiers = NULL, unit = NULL, note = NULL, introducer = NULL, raw);
    obj! {
        at,
        r#type: "ADDID",
        party: code,
        qty: NULL,
        total: NULL,
        status: "addid",
        raw: if raw.is_undef() { cat!["Add ", code, " to the roster as ", kind, if parent.t() { cat![" under ", parent] } else { EMPTY }] } else { raw },
        payload: obj! {
            mode: "addid",
            code,
            kind,
            parent,
            rev,
            note,
            geo,
            tiers,
            ..if unit.t() { obj! { unit } } else { obj! {} },
            ..if introducer.t() { obj! { introducer } } else { obj! {} },
        },
    }
}

/// A PARTNER IS AN ASSOCIATE ON HIS OWN PRICE (their partner price, their own schedule, never under COGS). One name-free entry naming a code already on the
/// roster; the drafter makes it a roster row carrying partner:true, which the fold files in `partners` and, if they are no associate yet, appoints them on the
/// R2 stream with their -R account, so every associate property comes with the standing.
pub fn partnerEntry(args: V) -> V {
    take!(args, at, code, raw);
    obj! {
        at,
        r#type: "PARTNER",
        party: code,
        qty: NULL,
        total: NULL,
        status: "partner",
        raw: if raw.is_undef() { cat!["Make ", code, " a partner: pays their partner price, keeps every associate property"] } else { raw },
        payload: obj! { mode: "partner", code },
    }
}

/// S5f-5 (Ask A): A HAND EDIT OF THE LEDGER HE APPROVES, for the two common ones the flip would otherwise leave to the laptop: a refund the book still owes
/// marked paid (`refundPaid`, with the day it went back), and a stale refund taken off (`refundRemove`). A refund has no id of its own, so it is named by the
/// three things it carries (party, since, amount) and must be the ONE open refund those name. It moves no stock and no sale.
pub fn editEntry(args: V) -> V {
    take!(args, at, kind, party, since, amount, paidOn = NULL, note = NULL, raw, next, lot, onTime, quality, short);
    if CONTACT_KINDS.includes(kind) {
        return contactEntry(obj! { at, kind, party, note, next, lot, onTime, quality, short, raw });
    }
    obj! {
        at,
        r#type: "EDIT",
        party,
        qty: NULL,
        total: NULL,
        status: "edit",
        raw: if raw.is_undef() {
            if kind.is(s!("refundPaid")) {
                cat!["Mark paid: the ", amount, " refund to ", party, " of ", since, ", returned on ", paidOn]
            } else {
                cat!["Remove the ", amount, " refund to ", party, " of ", since, " from the book"]
            }
        } else {
            raw
        },
        payload: obj! {
            mode: "edit",
            kind,
            party,
            since,
            amount,
            ..if paidOn.t() { obj! { paidOn } } else { obj! {} },
            ..if note.t() { obj! { note } } else { obj! {} },
        },
    }
}

/// THE PRICE BAND, HIS MARKET SWITCH AND A RE-ANCHORED MEDIAN POINT, an edit of the book's MARKET document. marketOff holds every price on the plain Median
/// from the day it is asked for, marketOn lets the move climb again from nought, and anchor sets the Median's multiple at a size (the drafter strikes it off
/// the price he typed and the COGS Floor there, so his yes answers the multiple; the walk holds the price he typed and the multiple is a record). A point
/// outside the band carries his reason (`why`). It moves no stock, no sale and no cash.
pub static MARKET_KINDS: js::Table = js::Table::of(|| list!["marketOff", "marketOn", "anchor"]);

pub fn marketEditEntry(args: V) -> V {
    take!(args, at, kind, product = "salt", q = NULL, price = NULL, why = NULL, raw);
    // off stops demand and stock adding, and the base still follows lots; on adds them again at once
    let say = if kind.is(s!("marketOff")) {
        cat!["Switch the market off: demand and stock add nothing to the ", product, " Median, which still follows lot cost"]
    } else if kind.is(s!("marketOn")) {
        s!("Switch the market on: demand and stock add again from the next publish")
    } else {
        cat!["Re-anchor the Median: ", price, " at ", q, " unit", if why.t() { cat![", outside the band: ", why] } else { EMPTY }]
    };
    obj! {
        at,
        r#type: "EDIT",
        party: NULL,
        qty: NULL,
        total: NULL,
        status: "edit",
        raw: if raw.is_undef() { say } else { raw },
        payload: objects::assign_all(
            obj! { mode: "edit", kind, product },
            &[if kind.is(s!("anchor")) { obj! { q: q.n(), price: price.n() } } else { obj! {} }, if why.t() { obj! { why: why.text() } } else { obj! {} }],
        ),
    }
}

/// the KL day of an entry's moment, the day a switch or a point takes effect from
pub fn klDayOf(at: V) -> V {
    let t: f64 = js::date_parse(at);
    if t.is_finite() {
        dates::to_iso(dates::new(t + 8.0 * 3600000.0)).slice(0.0, 10.0)
    } else {
        NULL
    }
}

/// the open refunds an edit's three names pick out: exactly one is an edit that can be applied
pub fn editRefunds(list: V, p: V) -> V {
    js::tidy(|| {
        list.or(|| list![]).map(&|r, i| list![r, i]).filter(&|pair, _| {
            take!(pair, [r]);
            r.t()
                && !r.get(k::paidOn).t()
                && r.get(k::party).same(p.get(k::party))
                && r.get(k::since).same(p.get(k::since))
                && r.get(k::amount).n() == p.get(k::amount).n()
        })
    })
}

/// THE CONTACT LOG: A NOTE on a party and a MARK on a lot's delivery, two more kinds of the `edit` entry, each appending ONE row to the Book's `contacts` and
/// writing nothing else. A note is {date, party, how:'note', next, note, at}; a mark is {date, party, how:'delivery', lot, onTime, quality, short, note, at},
/// the keys he gave. A mark names its lot as `lot`, never `rid`: the Book keys any row that carries a rid by it across every list, so a mark holding p063 would
/// stand in for p063 itself. They carry no cash, units, total or price. `null` is a key not given. contactFault is the ONE check: the Worker's makerEdit, the
/// drafter and the fold's plan each call it over the book they hold, so the three cannot drift. The party is the owner code (never a resale account's -R), and
/// a mark's lot must be a purchase whose vendor, by owner code, is that party (p062, sold by CM4-TO-R, is marked from CM4-TO). A row carries its `at`, so two
/// like notes on one day stay two rows, and the fold files one `at` once. ctx = {roster, purchases}; purchases null means the lots were not read.
pub static CONTACT_KINDS: js::Table = js::Table::of(|| list!["partyNote", "lotMark"]);

pub const CONTACT_WORDS: f64 = 300.0;
pub const CONTACT_MONEY: &str =
    r"^(cash|units?|qty|kg|total|price|rate|amount|rm|cost|freight|delivery|paid|paidOn|owed|settledRM|deliveredQty|movedUnits|receivedQty)$";

pub fn contactEntry(args: V) -> V {
    take!(args, at, kind, party, note, next, lot, onTime, quality, short, raw);
    let mark: bool = kind.is(s!("lotMark"));
    let given = move |v: V| -> bool { !v.is_undef() && !v.is_null() };
    obj! {
        at,
        r#type: "EDIT",
        party,
        qty: NULL,
        total: NULL,
        status: "edit",
        raw: if raw.is_undef() {
            if mark {
                cat!["Delivery of ", lot, " from ", party]
            } else {
                cat!["Note on ", party]
            }
        } else {
            raw
        },
        payload: objects::assign_all(
            obj! { mode: "edit", kind, party },
            &[
                if mark && given(lot) { obj! { lot } } else { obj! {} },
                if given(note) { obj! { note: if note.is_text() { note.trim() } else { note } } } else { obj! {} },
                if !mark && given(next) { obj! { next } } else { obj! {} },
                if mark && given(onTime) { obj! { onTime } } else { obj! {} },
                if mark && given(quality) { obj! { quality } } else { obj! {} },
                if mark && given(short) { obj! { short } } else { obj! {} },
            ],
        ),
    }
}

pub fn contactFault(p: V, ctx: V) -> V {
    js::tidy(|| {
        let kind = p.and(|| p.get(k::kind));
        let mark: bool = kind.is(s!("lotMark"));
        let word = if mark { s!("A delivery mark") } else { s!("A note") };
        let given = move |v: V| -> bool { !v.is_undef() && !v.is_null() };
        if !CONTACT_KINDS.includes(kind) {
            return cat![kind.text(), " is not a note or a delivery mark."];
        }
        let keys = p.keys().filter(&|k, _| !k.is(s!("mode")) && !k.is(s!("kind")) && given(p.at(k)));
        if p.keys().includes(s!("rid")) {
            return cat![word, " never carries a rid; a mark names its lot as lot."];
        }
        if keys.some(&|k, _| regex::test(CONTACT_MONEY, "i", k)) {
            return cat![word, " carries no cash, units, total or price."];
        }
        let own = if mark { list!["party", "lot", "onTime", "quality", "short", "note"] } else { list!["party", "next", "note"] };
        if keys.some(&|k, _| !own.includes(k)) {
            return cat![
                word,
                " carries only its party, its words and ",
                if mark { s!("its lot, on time, quality and units short") } else { s!("a follow-up day") },
                ".",
            ];
        }
        let roster = ctx.and(|| ctx.get(k::roster)).or(|| list![]);
        if !p.get(k::party).is_text() || !roster.on(k::includes).includes(p.get(k::party)) || isBucket(p.get(k::party)) {
            return s!("Choose a party on the roster, by its own code and not a resale account's.");
        }
        let words = if given(p.get(k::note)) { p.get(k::note) } else { EMPTY };
        if given(p.get(k::note)) && (!p.get(k::note).is_text() || p.get(k::note).get(k::length).n() > CONTACT_WORDS) {
            return cat!["A note is text of ", CONTACT_WORDS, " characters at most."];
        }
        if !mark {
            if !words.trim().t() {
                return s!("A note needs its words.");
            }
            if given(p.get(k::next))
                && !(p.get(k::next).is_text()
                    && regex::test(r"^[0-9]{4}-[0-9]{2}-[0-9]{2}$", "", p.get(k::next))
                    && js::date_parse(cat![p.get(k::next), "T00:00:00Z"]).is_finite()
                    && dates::to_iso(dates::from(cat![p.get(k::next), "T00:00:00Z"])).slice(0.0, 10.0).same(p.get(k::next)))
            {
                return s!("A follow-up day is a real date in YYYY-MM-DD.");
            }
        } else {
            let lots = ctx.and(|| ctx.get(k::purchases));
            if !lots.is_arr() {
                return s!("The lots on the book could not be read, so the mark could not be checked.");
            }
            let lot = if p.get(k::lot).is_text() && p.get(k::lot).t() { lots.find(&|x, _| x.t() && x.get(k::rid).same(p.get(k::lot))) } else { NULL };
            if !lot.t() {
                return s!("Choose a purchase lot the book holds.");
            }
            if !ownerCode(lot.get(k::supplier)).same(p.get(k::party)) {
                return s!("That lot was bought from another vendor. Mark it from that vendor's page.");
            }
            if given(p.get(k::onTime)) && !p.get(k::onTime).is_bool() {
                return s!("On time is yes or no.");
            }
            if given(p.get(k::quality))
                && !(p.get(k::quality).is_num() && js::whole(p.get(k::quality)) && p.get(k::quality).n() >= 1.0 && p.get(k::quality).n() <= 5.0)
            {
                return s!("Quality is a whole number from 1 to 5.");
            }
            if given(p.get(k::short))
                && !(p.get(k::short).is_num() && p.get(k::short).finite() && p.get(k::short).n() >= 0.0 && p.get(k::short).n() <= lot.get(k::qty).n0())
            {
                return s!("Units short is a figure from nothing up to the lot's units.");
            }
            if !given(p.get(k::onTime)) && !given(p.get(k::quality)) && !given(p.get(k::short)) && !words.trim().t() {
                return s!("A delivery mark says something: on time, quality, units short or a note.");
            }
        }
        EMPTY
    })
}

/// the contacts row an entry files: the day is the Kuala Lumpur day of its moment, the keys only those he gave, never a rid and never the kind
pub fn contactRow(p: V, at: V) -> V {
    let mark: bool = p.get(k::kind).is(s!("lotMark"));
    let words = if p.get(k::note).is_text() { p.get(k::note).trim() } else { EMPTY };
    let date = klDayOf(at);
    if !mark {
        return obj! { date, party: p.get(k::party), how: "note", next: p.get(k::next).or(|| NULL), note: words, at };
    }
    let row = obj! { date, party: p.get(k::party), how: "delivery", lot: p.get(k::lot) };
    if p.get(k::onTime).is_bool() {
        row.set(k::onTime, p.get(k::onTime));
    }
    if !p.get(k::quality).nil() {
        row.set(k::quality, p.get(k::quality));
    }
    if !p.get(k::short).nil() {
        row.set(k::short, p.get(k::short));
    }
    row.set(k::note, words);
    row.set(k::at, at);
    row
}

/// the draft's row (the kind beside the contacts row, so the fold can tell which check to run); the fold files contactRow of it
pub fn contactDraftRow(at: V, p: V) -> V {
    objects::assign_all(obj! { kind: p.get(k::kind) }, &[contactRow(p, at)])
}

pub fn renameEntry(args: V) -> V {
    take!(args, at, from, to, geo = NULL, raw);
    obj! {
        at,
        r#type: "RENAME",
        party: from,
        qty: NULL,
        total: NULL,
        status: "rename",
        raw: if raw.is_undef() { cat!["Amend ID: re-key ", from, " to ", to, " wherever the book names it"] } else { raw },
        payload: obj! { mode: "rename", from, to, geo },
    }
}

pub fn placeEntry(args: V) -> V {
    take!(args, at, places, party = NULL, raw);
    let codes = places.keys();
    obj! {
        at,
        r#type: "PLACE",
        party,
        qty: NULL,
        total: NULL,
        status: "place",
        raw: if raw.is_undef() {
            cat!["Place ", codes.len(), if codes.len() == 1.0 { s!(" party") } else { s!(" parties") }, " on the map: ", codes.join(s!(", "))]
        } else {
            raw
        },
        payload: obj! { mode: "place", places },
    }
}

pub fn ledgerAmendmentEntry(args: V) -> V {
    take!(
        args,
        at,
        row,
        direction,
        kind,
        date,
        cash = 0.0,
        movedUnits = 0.0,
        fields,
        party = if direction.is(s!("BUY")) { row.get(k::supplier) } else { row.get(k::customer) },
        note = NULL,
        raw,
        status,
        orderCode = NULL,
        sameDay = date.same(row.get(k::date)),
        undo = NULL,
    );
    if !list!["Correction", "Fulfilment", "Cancellation", "Modification", "Default"].includes(kind)
        && !(direction.is(s!("BUY")) && list!["Payment", "Receipt"].includes(kind))
    {
        host::throw(s!("This amendment kind is retired or unsupported."));
    }
    let correction: bool = kind.is(s!("Correction"));
    let cancel: bool = kind.is(s!("Cancellation"));
    let r#mod: bool = kind.is(s!("Modification"));
    obj! {
        at,
        r#type: "AMEND",
        party,
        qty: if cancel || r#mod {
            NULL
        } else if correction {
            val!(0.0)
        } else {
            movedUnits
        },
        total: if cancel || r#mod {
            NULL
        } else if correction {
            val!(0.0)
        } else {
            cash
        },
        status: status.or(|| {
            if cancel {
                s!("cancelled")
            } else if correction {
                s!("corrected")
            } else if r#mod {
                s!("modified")
            } else if kind.is(s!("Default")) {
                s!("defaulted")
            } else {
                s!("partial")
            }
        }),
        raw: if raw.is_undef() { cat![kind, " against ", row.get(k::rid), " for ", party, " on ", date] } else { raw },
        payload: obj! {
            mode: "amend",
            direction,
            party,
            product: row.get(k::product).or(|| s!("salt")),
            rid: row.get(k::rid).or(|| NULL),
            orderKey: ovKey(row),
            date,
            kind,
            orderCode,
            linkTo: NULL,
            assoc: NULL,
            downstream: NULL,
            sameDay,
            note,
            ..if correction {
                obj! { fields: obj! { ..fields }, qty: 0.0, total: 0.0, cash: 0.0, kg: 0.0, ..if !undo.nil() { obj! { undo } } else { obj! {} } }
            } else if r#mod {
                obj! { newTotal: cash, newQty: movedUnits, wasTotal: row.get(k::total), wasQty: row.get(k::qty), qty: NULL, total: NULL, cash: NULL, kg: NULL }
            } else if cancel {
                obj! { qty: NULL, total: NULL, cash: NULL, kg: NULL }
            } else {
                obj! { qty: movedUnits, total: cash, cash, kg: movedUnits }
            },
        },
    }
}

/// ---- the row helpers, verbatim from the desk ----
/// ============ HIS INSTRUCTION: THE PRICE AND THE CARRIAGE ARE SEPARATE ============
/// "Please completely separate sell price and delivery price, from the ledger, enter, statement,
/// order. Do the same for buy price and freight."
/// A SALE'S `total` IS THE GOODS ALONE NOW, and `delivery` sits BESIDE it, which is the convention a
/// purchase has always had. Until today the two sides carried opposite conventions and both failure
/// modes had just been seen on the live book within a day: p025 double-counted its freight because a
/// purchase's sits beside the total and a person added it in as well, and s172 absorbed its carriage
/// into the rate because a sale's had nowhere else to go, reading 52.50 a unit against 90.
/// WHAT THEY OWE IS THE GOODS PLUS THE CARRIAGE, which is what txPrice answers and what every
/// reading of what is owed, paid, advanced or deferred is struck on. The rate is txGoods over the
/// quantity and is now the total itself, so the derivation that used to be written out in twelve
/// places is written in none.
pub fn txOwed(s: V) -> f64 {
    s.get(k::total).n0() + s.get(k::delivery).n0()
}

pub fn txPrice(s: V) -> f64 {
    if s.get(k::qty).n() > 0.0 {
        txOwed(s) / s.get(k::qty).n()
    } else {
        0.0
    }
}

pub fn txPaid(s: V) -> V {
    js::add(s.get(k::cash).or(|| 0.0), s.get(k::settledRM).or(|| 0.0))
}

/// the goods half of an order; the rate a unit was sold at is this over the quantity.
/// It IS the total too, the carriage standing beside it. Kept as a named
/// function rather than inlined, because every reader that means "the goods" should say so: a
/// bare `total` reads the same as what they owe, and the two differ the day the convention changes.
pub fn txGoods(s: V) -> f64 {
    js::n_or0(s.get(k::total))
}

/// S11 11.9: WHAT AN ORDER CLOSED SHORT COMES TO, the goods at the rate agreed pro rata to the units that went, to 2 places.
/// The ONE copy: the desk's card shows it and the desk Worker sends it to the site as a stated figure, the site pricing
/// nothing. Whether a short close charges this or their card at the size that went awaits his word.
pub fn closeGoods(total: f64, qty: f64, n: f64) -> f64 {
    let _r = js::Region::new();
    if qty > 0.0 {
        js::fix(js::or0(total) * n / qty, 2)
    } else {
        0.0
    }
}

pub fn txDeliv(s: V) -> V {
    js::add(s.get(k::deliveredQty).or(|| 0.0), s.get(k::settledKg).or(|| 0.0))
}

/// ====== COST IS ABSOLUTE ================
/// A sale's `cost` is the cost of the order, stored as a person states it, and the cost
/// of a movement is stored on the step that moved it, `amend[i].cost`, also. It is never an
/// amount per unit: readers would each multiply it by a quantity of their own choosing. The
/// unit cost is DERIVED here, once, and nothing else divides. `fallback` is what a row with
/// no stated cost is costed at, the caller's shelf figure, so the fallback stays the caller's
/// and the derivation stays here. A row with no quantity has no unit cost.
pub fn txCost(s: V) -> V {
    if !s.get(k::cost).nil() {
        V::num(s.get(k::cost).n())
    } else {
        NULL
    }
}

pub fn txUnitCost(s: V, fallback: V) -> V {
    if !s.get(k::cost).nil() && s.get(k::qty).n() > 0.0 {
        V::num(s.get(k::cost).n() / s.get(k::qty).n())
    } else if fallback.nil() {
        NULL
    } else {
        fallback
    }
}

pub fn txPhys(s: V) -> V {
    s.get(k::deliveredQty).or(|| 0.0)
}

pub fn txEffDeliv(s: V) -> V {
    js::add(txDeliv(s), s.get(k::advanceUnits).or(|| 0.0))
}

/// A DEFAULTED SALE IS WRITTEN OFF, not carried: carried as gross owed, the desk would go on chasing it, counting it against the party's credit and offering
/// the party more. What a defaulted sale still has out and unpaid is written off: txAdvance reads nothing owed on it, as poOwed reads nothing owed on a
/// defaulted lot, and txWrittenOff carries the figure to every reading of what was LOST, so no loss leaves the book.
pub fn txUnpaidOut(s: V) -> f64 {
    let _r = js::Region::new();
    js::max(0.0, js::n_or0(s.get(k::deliveredQty)) * txPrice(s) - txPaid(s).n())
}

pub fn txAdvance(s: V) -> f64 {
    if s.get(k::defaulted).t() {
        0.0
    } else {
        txUnpaidOut(s)
    }
}

/// here so the desk and the Worker share it: a reward priced on the goods rate, the units never over what was sold, the amount never over what is owed
pub fn offsetFor(s: V, free: f64, cap: f64) -> V {
    let owe: f64 = txAdvance(s);
    let q: f64 = s.get(k::qty).n0();
    let rate: f64 = if q > 0.0 { txGoods(s) / q } else { 0.0 };
    let offUnits: f64 = js::fix(js::min(js::min(js::min(free, cap), q), if rate > 0.0 { owe / rate } else { 0.0 }), 2);
    obj! { offUnits, offRM: js::fix(js::min(owe, rate * offUnits), 2) }
}

pub fn txWrittenOff(s: V) -> f64 {
    if s.get(k::defaulted).t() {
        txUnpaidOut(s)
    } else {
        0.0
    }
}

/// OVERDUE IS COUNTED FROM THE DAY THE GOODS WERE COLLECTED OR DELIVERED. txUnpaidSince
/// names that day for the goods still unpaid: the handovers walked in date order against the units the money covers,
/// the day of the first handover that goes past them, so money paid for the first units starts no clock and a later
/// handover restarts none. A unit step carries its own day: a Fulfilment moving units, or a Correction restating what
/// moved, which the fold writes with the difference (a reversal's is negative). Units handed over
/// with no step of their own (a Correction folded before 28 Sep 2026) go on deliveredOn, the last handover's day, else on
/// the row's date. Null where nothing handed over is unpaid (txAdvance: a write-off or a cancelled row owes nothing),
/// and where no day is known.
pub fn txUnpaidSince(s: V) -> V {
    js::tidy(|| {
        if !s.t() || s.get(k::cancelled).t() || !(txAdvance(s) > 0.009) {
            return NULL;
        }
        let p: f64 = txPrice(s);
        let paidU: f64 = if p > 0.0 { txPaid(s).n() / p } else { 0.0 };
        let mut cum = val!(0.0);
        for x in txHandSteps(s).iter() {
            cum = js::add(cum, x.get(k::u));
            if cum.n() > paidU + 0.0001 {
                return x.get(k::d).or(|| NULL);
            }
        }
        NULL
    })
}

/// THE UNITS A ROW HAS HANDED OVER, oldest first, each with its day (txUnpaidSince walks
/// them): the units they hold, units handed back leaving the latest handover first, and a trail stating more than
/// deliveredQty cut from the latest too, so what is walked is what they hold. `dated` is false where the day is only the
/// row's own date, no step or deliveredOn naming one.
/// NO LANGUAGE TABLES. The engine's sorts of text compare it by its UTF-16 code units, as < does, never by
/// localeCompare, which reads the runtime's language tables (ICU) and so could not be carried into the compiled engine without them. Every
/// value these sorts meet is an ISO day or an order id (digits, lower-case letters and dashes at fixed places), on which the two agree: the
/// suite proves it on every such value in the book's history and the fixtures ("Rust R2 (b)").
/// RUST R2 (c): ONE CLOCK. Every read of the present inside the engine goes through now(), the wall clock's milliseconds unless setNow has fixed it (a number
/// of milliseconds, a Date or an ISO instant with its zone, since one without is read in the host's; null gives the wall clock back; a figure past the last day
/// a Date can hold is refused). Nothing but a test sets it: in a Worker one isolate serves many requests, so a set clock would hold for all of them (the R2 (c)
/// section refuses a setNow( outside engine/ and test/, but in the tools that hold two engines to one instant). The engine keeps no clock of its own: its host
/// hands it this one figure. A caller that passes its own instant is read as before.
pub fn now() -> V {
    V::num(host::now())
}

pub fn textOrder(a: V, b: V) -> f64 {
    if a.lt(b) {
        -1.0
    } else if a.gt(b) {
        1.0
    } else {
        0.0
    }
}

pub fn txHandSteps(s: V) -> V {
    js::tidy(|| {
        let phys: f64 = txPhys(s).n();
        let steps = s
            .get(k::amend)
            .or(|| list![])
            .filter(&|a, _| {
                a.t()
                    && a.get(k::date).t()
                    && !a.get(k::undone).t()
                    && (a.get(k::kind).is(s!("Fulfilment")) && a.get(k::kg).n() > 0.0001
                        || a.get(k::kind).is(s!("Correction")) && js::abs(a.get(k::kg).n0()) > 0.0001)
            })
            .map(&|a, _| obj! { d: a.get(k::date).text(), u: a.get(k::kg).n(), dated: TRUE });
        let rest: f64 = phys - steps.reduce(&|t, x, _| js::add(t, x.get(k::u)), 0.0).n();
        if rest > 0.0001 {
            steps.push(obj! { d: s.get(k::deliveredOn).or(|| s.get(k::date)).or(|| EMPTY), u: rest, dated: s.get(k::deliveredOn).t() });
        }
        steps.sort(&|a, b| textOrder(a.get(k::d), b.get(k::d)));
        let held = list![];
        let drop = move |mut n: f64| {
            while n > 0.0001 && js::t(held.len()) {
                host::turn();
                let x = held.nth(held.len() - 1.0);
                let t: f64 = js::min(n, x.get(k::u).n());
                x.set(k::u, x.get(k::u).n() - t);
                n -= t;
                if x.get(k::u).n() <= 0.0001 {
                    arrays::pop(held);
                }
            }
        };
        for x in steps.iter() {
            if x.get(k::u).n() > 0.0 {
                held.push(obj! { d: x.get(k::d), u: x.get(k::u), dated: x.get(k::dated) });
            } else {
                drop(-x.get(k::u).n());
            }
        }
        drop(held.reduce(&|t, x, _| js::add(t, x.get(k::u)), 0.0).n() - phys);
        held
    })
}

/// V5c: HOW LATE EACH ROW WAS PAID, in days from its handover. Every row the party owns
/// (their bucket included), not cancelled and not a gift, whose every handover is dated. Paid in full: each stage of the
/// handover is covered by the money in the order it came (the trail, what came with the row on its own date), and the
/// row's delay is its latest-covered stage's; paid on a stated day with no trail, that day less the first handover.
/// A row paid on a day only assumed counts neither way. Unpaid with goods out, the days since txUnpaidSince, listed
/// only once past the term (`open`). A write-off is a delay of the lock, dated its first handover plus the lock. Paid
/// ahead reads 0. Days are calendar dates.
pub fn dayNo(d: V) -> f64 {
    let _r = js::Region::new();
    js::round(js::date_parse(cat![d.text().slice(0.0, 10.0), "T00:00:00Z"]) / 86400000.0)
}

pub fn dayIso(n: f64) -> V {
    dates::to_iso(dates::new(n * 86400000.0)).slice(0.0, 10.0)
}

pub fn payDelays(sales: V, party: V, today: V, rules: V) -> V {
    js::tidy(|| {
        let R = rules.or(|| obj! {});
        let term: f64 = if !R.get(k::holdDays).nil() { R.get(k::holdDays).n() } else { 1.0 };
        let lock: f64 = if !R.get(k::lockDays).nil() { R.get(k::lockDays).n() } else { 4.0 };
        let out = list![];
        sales.or(|| list![]).for_each(&|s, _| {
            if !s.t() || s.get(k::cancelled).t() || s.get(k::goodwill).t() || !ownsCode(party, s.get(k::customer)) || !(txOwed(s) > 0.0) {
                return;
            }
            let held = txHandSteps(s);
            // an undated handover is skipped, a defaulted one too: it counts in no walk
            if !js::t(held.len()) || held.some(&|x, _| !x.get(k::dated).t() || !x.get(k::d).t()) {
                return;
            }
            let first = held.nth(0.0).get(k::d);
            let base = obj! { date: s.get(k::date).or(|| NULL), d: first };
            if s.get(k::defaulted).t() {
                out.push(objects::assign_all(base, &[obj! { on: dayIso(dayNo(first) + lock), days: lock, open: FALSE }]));
                return;
            }
            let t = txDates(s);
            if t.get(k::fullPaid).t() && t.get(k::pSrc).is(s!("stated")) {
                out.push(objects::assign_all(base, &[obj! { on: t.get(k::pOn), days: js::max(0.0, dayNo(t.get(k::pOn)) - dayNo(first)), open: FALSE }]));
                return;
            }
            if t.get(k::fullPaid).t() && t.get(k::pSrc).is(s!("trail")) {
                let p: f64 = txPrice(s);
                let steps = s
                    .get(k::amend)
                    .or(|| list![])
                    .filter(&|a, _| a.t() && !a.get(k::undone).t() && a.get(k::cash).n() > 0.0001)
                    .map(&|a, _| obj! { d: a.get(k::date).or(|| s.get(k::date)).text(), rm: a.get(k::cash).n() });
                let firstS_: f64 = txPaid(s).n() - steps.reduce(&|a, x, _| js::add(a, x.get(k::rm)), 0.0).n();
                let pays = (if firstS_ > 0.009 { list![obj! { d: s.get(k::date).text(), rm: firstS_ }] } else { list![] })
                    .concat(&[steps])
                    .sort(&|a, b| textOrder(a.get(k::d), b.get(k::d)));
                let mut days: f64 = 0.0;
                let mut cum: f64 = 0.0;
                let mut paid = val!(0.0);
                let mut i: f64 = 0.0;
                for x in held.iter() {
                    cum += x.get(k::u).n() * p;
                    while i < pays.len() && paid.n() < cum - 0.009 {
                        host::turn();
                        paid = js::add(paid, pays.nth(i).get(k::rm));
                        i += 1.0;
                    }
                    let by = if paid.n() >= cum - 0.009 && i > 0.0 { pays.nth(i - 1.0).get(k::d) } else { t.get(k::pOn) };
                    days = js::max(days, dayNo(by) - dayNo(x.get(k::d)));
                }
                out.push(objects::assign_all(base, &[obj! { on: t.get(k::pOn), days: js::max(0.0, days), open: FALSE }]));
                return;
            }
            if txAdvance(s) > 0.009 {
                let since = txUnpaidSince(s);
                if !since.t() {
                    return;
                }
                let days: f64 = dayNo(today) - dayNo(since);
                if days > term {
                    out.push(objects::assign_all(base, &[obj! { on: today.text().slice(0.0, 10.0), days, open: TRUE }]));
                }
            }
        });
        out
    })
}

/// THE LATE PAYER'S OFFER, walked over those delays by the day each was settled (a delay before a prompt payment on the
/// same day). On time is paid within the term (RULES.holdDays, his answer); a short delay is past it and under the lock
/// (RULES.lockDays), a long one the lock or more. It turns on at one long delay, or at a second short delay within
/// RULES.lateWindowDays of the one before; one payment on time turns it off. Within the window after that, any delay turns
/// it on again, and then it takes RULES.lateResetRepeat payments on time in a row. It prices
/// nothing; the suggested % reads it. `late` and `run` are V5b2c's reading of the same walk, for PREPAY after lateness:
/// whether any delay is in the history, and how many payments on time follow the last.
pub fn lateOffer(delays: V, rules: V) -> V {
    js::tidy(|| {
        let R = rules.or(|| obj! {});
        let term: f64 = if !R.get(k::holdDays).nil() { R.get(k::holdDays).n() } else { 1.0 };
        let lock: f64 = if !R.get(k::lockDays).nil() { R.get(k::lockDays).n() } else { 4.0 };
        let win: f64 = if !R.get(k::lateWindowDays).nil() { R.get(k::lateWindowDays).n() } else { 90.0 };
        let rep: f64 = if !R.get(k::lateResetRepeat).nil() { R.get(k::lateResetRepeat).n() } else { 3.0 };
        let kind = move |x: V| -> V {
            if x.get(k::days).n() <= term {
                s!("prompt")
            } else if x.get(k::days).n() >= lock {
                s!("long")
            } else {
                s!("short")
            }
        };
        let ev = delays.or(|| list![]).map(&|x, _| objects::assign_all(obj! { k: kind(x) }, &[x])).sort(&|a, b| {
            js::or_n(
                js::or_n(textOrder(a.get(k::on).text(), b.get(k::on).text()), || js::nb(a.get(k::k).is(s!("prompt"))) - js::nb(b.get(k::k).is(s!("prompt")))),
                || textOrder(a.get(k::d).text(), b.get(k::d).text()),
            )
        });
        let mut on: bool = false;
        let mut need: f64 = 0.0;
        let mut streak: f64 = 0.0;
        let mut why = NULL;
        let mut last = NULL;
        let mut resetOn = NULL;
        let mut lastShort = NULL;
        let mut everLate: bool = false;
        let mut run: f64 = 0.0;
        for e in ev.iter() {
            let n: f64 = dayNo(e.get(k::on));
            if e.get(k::k).is(s!("prompt")) {
                run += 1.0;
            } else {
                everLate = true;
                run = 0.0;
            }
            if on {
                if e.get(k::k).is(s!("prompt")) {
                    if ({
                        let t = streak + 1.0;
                        streak = t;
                        t
                    }) >= need
                    {
                        on = false;
                        resetOn = V::num(n);
                        lastShort = NULL;
                        streak = 0.0;
                    }
                } else {
                    streak = 0.0;
                    last = e;
                }
                continue;
            }
            if e.get(k::k).is(s!("prompt")) {
                continue;
            }
            if !resetOn.nil() && n - resetOn.n() <= win {
                on = true;
                need = rep;
                why = s!("repeat");
            } else if e.get(k::k).is(s!("long")) {
                on = true;
                need = 1.0;
                why = s!("long");
            } else if !lastShort.nil() && n - lastShort.n() <= win {
                on = true;
                need = 1.0;
                why = s!("shorts");
            } else {
                lastShort = V::num(n);
                continue;
            }
            last = e;
            streak = 0.0;
            lastShort = NULL;
        }
        if on {
            obj! { on: TRUE, need, streak, why, days: last.get(k::days), open: last.get(k::open).t(), since: last.get(k::on), late: everLate, run }
        } else {
            obj! { on: FALSE, late: everLate, run }
        }
    })
}

/// A CANCELLED ORDER OWES NO SALT, as txPendUnits, txPendUnitsRaw and txPendRM below also guard.
/// txDeferUnits turns MONEY into a claim on the shelf: it asks how much salt has
/// been paid for and not yet handed over, so without the guard a cancelled order paid in full would answer the
/// whole quantity, the desk saying it owes that salt while txStat on the SAME ROW says `Refund due`,
/// and the false claim would drive a purchase.
/// THE PURCHASE SIDE TAKES THIS EXACT SHAPE: poRecvUnits and poOpenUnits,
/// with poCash deliberately left unguarded because money that left the bank still left it. This
/// is the sale-side mirror, and txPaid stays unguarded for the same reason: the cash is real, it
/// is simply a refund due rather than salt owed.
/// AND MONEY PAST THE ORDER IS NO SALT EITHER: 5 units for 455 paid 480 and all handed over
/// would read 480/91 = 5.27 units paid for, so 0.27 unit owed out; the 25 is their credit
/// (creditOf), never a claim on the shelf. The units paid for stop at the units ordered.
pub fn txDeferUnits(s: V) -> f64 {
    let _r = js::Region::new();
    if s.get(k::cancelled).t() {
        return 0.0;
    }
    let p: f64 = txPrice(s);
    if !(p > 0.0) {
        return 0.0;
    }
    js::max(0.0, js::min(s.get(k::qty).n0(), txPaid(s).n() / p) - txEffDeliv(s).n())
}

pub fn txPendUnits(s: V) -> f64 {
    let _r = js::Region::new();
    if s.get(k::cancelled).t() {
        return 0.0;
    }
    js::max(0.0, js::fix(s.get(k::qty).n() - txEffDeliv(s).n() - txDeferUnits(s), 2))
}

pub fn txPendUnitsRaw(s: V) -> f64 {
    let _r = js::Region::new();
    if s.get(k::cancelled).t() {
        return 0.0;
    }
    js::max(0.0, s.get(k::qty).n() - txEffDeliv(s).n() - txDeferUnits(s))
}

pub fn txPendRM(s: V) -> f64 {
    let _r = js::Region::new();
    if s.get(k::cancelled).t() {
        return 0.0;
    }
    let p: f64 = txPrice(s);
    if !(p > 0.0) {
        return 0.0;
    }
    js::fix(js::max(0.0, s.get(k::qty).n() - txEffDeliv(s).n() - txDeferUnits(s)) * p, 2)
}

pub fn txStat(t: V) -> V {
    // THE SAME MONEY, SETTLED TWO WAYS, MUST READ THE SAME WAY. A cancelled row's money is
    // cash plus settledRM, as for every other row (txPaid is the one rule for it). Measured on
    // t.cash alone, a cancelled order the customer had settled in kind would report `Unpaid`, which
    // says the business owes nothing, when it holds that customer's value and owes it back,
    // while cash says `Refund due` on the identical figure.
    // `deliv` STAYS HARDCODED and that is deliberate rather than an oversight: the fold refuses to
    // record a movement against a cancelled row and refuses to cancel a row that has moved, so
    // a cancelled row carrying delivery cannot be written.
    // If those guards ever come off, this is the line that goes with them.
    if t.get(k::cancelled).t() {
        return obj! { order: "Cancelled", cls: "def", pay: if txPaid(t).n() > 0.009 { s!("Refund due") } else { s!("Unpaid") }, deliv: "Undelivered" };
    }
    let paid: f64 = js::add(t.get(k::cash).or(|| 0.0), t.get(k::settledRM).or(|| 0.0)).n();
    let del: f64 = js::add(t.get(k::deliveredQty).or(|| 0.0), t.get(k::settledKg).or(|| 0.0)).n();
    // A ZERO-VALUE ROW IS PAID IN FULL BY DEFINITION. payFull required total>0, so the
    // first free unit ever handed over read as Open - Advance: salt out, nothing in,
    // therefore money owed. Nothing was owed. There is no price to meet, so the test is
    // met. Without this a rebate redemption sits on the books for ever as a debt.
    // AND A ZERO IS NOT ALWAYS THAT ZERO. An order can be agreed before its price is
    // struck, and the rule above would read it as settled in full: Pending, Paid, nothing
    // owed, on a row where the whole point is that the figure is not decided. `unpriced` says
    // which of the two a zero is. It can never be paid, because there is nothing yet to pay,
    // so payFull is false and the label says so. Everything downstream then behaves: undated
    // with nothing moved it is Pending and counts nowhere, and if goods go out before a price
    // is agreed it becomes Open - Advance, which is exactly what that would be.
    let owedT: f64 = txOwed(t); // the goods and the delivery together, as ledgerRow has read
    let payFull: bool = if t.get(k::unpriced).t() {
        false
    } else if owedT <= 0.009 {
        true
    } else {
        paid >= owedT - 0.009
    };
    let payNone: bool = paid <= 0.009;
    let delFull: bool = t.get(k::qty).n() > 0.0 && del >= t.get(k::qty).n() - 0.009;
    let delNone: bool = del <= 0.009;
    let pay = if t.get(k::unpriced).t() {
        s!("Unpriced")
    } else if payFull {
        s!("Paid")
    } else if payNone {
        s!("Unpaid")
    } else {
        s!("Partial")
    };
    let deliv = if delFull {
        s!("Delivered")
    } else if delNone {
        s!("Undelivered")
    } else {
        s!("Partial")
    };
    let mut order = if payFull && delFull {
        s!("Completed")
    } else if payNone && delNone {
        s!("Pending")
    } else {
        s!("Open")
    };
    if order.is(s!("Open")) {
        // split Open the same way the replay does
        let paidFrac: f64 = if owedT > 0.0 { paid / owedT } else { 0.0 };
        let delivFrac: f64 = if t.get(k::qty).n() > 0.0 { del / t.get(k::qty).n() } else { 0.0 };
        // paid ahead, you owe salt
        if delivFrac > paidFrac + 1e-9 {
            order = s!("Open · Advance"); // delivered ahead, they owe cash
        } else if paidFrac > delivFrac + 1e-9 {
            order = s!("Open · Deferred");
        }
    }
    let mut cls = if order.is(s!("Completed")) {
        s!("paid")
    } else if order.is(s!("Pending")) {
        s!("pendingt")
    } else {
        s!("open")
    };
    if (t.get(k::settle).is(s!("barter")) || t.get(k::waived).t() || t.get(k::rebate).t()) && payFull && delFull {
        order = s!("In-Kind");
        cls = s!("inkind");
    }
    // A DEFAULTED SALE READS Default, AS A DEFAULTED LOT DOES IN poStat.
    // Unread, the flag leaves the row at Open. Advance, the Ledger's Default filter matches
    // nothing, and the Approve card paints a written-off debt in the design system's word for
    // settled. pay and deliv are left as computed, because they are still true: unpaid, and
    // delivered. Only the order word and its class change. It sits AFTER cancelled, which
    // returns above and wins, and after In-Kind, which cannot coincide with it because In-Kind
    // requires payFull.
    if t.get(k::defaulted).t() {
        order = s!("Default");
        cls = s!("def");
    }
    obj! { order, cls, pay, deliv }
}

pub fn txDates(s: V) -> V {
    js::tidy(|| {
        let am = s.get(k::amend).or(|| list![]).filter(&|a, _| a.t() && !a.get(k::undone).t()); // plan 4: a step undone moved nothing
        let unitSteps = am.filter(&|a, _| a.get(k::kind).is(s!("Fulfilment")) && a.get(k::kg).n() > 0.0001);
        let cashSteps = am.filter(&|a, _| a.get(k::cash).n() > 0.0001);
        let phys: f64 = txPhys(s).n();
        let eff: f64 = txEffDeliv(s).n();
        let paid: f64 = txPaid(s).n();
        let owedS: f64 = txOwed(s); // paid in full is the goods and the delivery
        let full: bool = s.get(k::qty).n() > 0.0 && eff >= s.get(k::qty).n() - 0.01;
        let fullPaid: bool = owedS > 0.0 && paid >= owedS - 0.01;
        let mut dOn = NULL;
        let mut dSrc = NULL;
        let mut pOn = NULL;
        let mut pSrc = NULL;
        if s.get(k::cancelled).t() {
            return obj! { dOn: NULL, dSrc: "cancelled", pOn: NULL, pSrc: "cancelled", full: FALSE, fullPaid: FALSE };
        }
        if eff > 0.0001 {
            if !full {
                dSrc = s!("partial");
            } else if js::t(unitSteps.len()) {
                dOn = unitSteps.nth(unitSteps.len() - 1.0).get(k::date).or(|| s.get(k::date));
                dSrc = s!("trail");
            } else if s.get(k::deliveredOn).t() {
                dOn = s.get(k::deliveredOn);
                dSrc = s!("stated");
            } else if phys > 0.0001 || eff > 0.0001 {
                dOn = s.get(k::date);
                dSrc = s!("assumed");
            }
        } else {
            dSrc = s!("undelivered");
        }
        if paid > 0.0001 {
            if !fullPaid {
                pSrc = s!("partial");
            } else if js::t(cashSteps.len()) {
                pOn = cashSteps.nth(cashSteps.len() - 1.0).get(k::date).or(|| s.get(k::date));
                pSrc = s!("trail");
            } else if s.get(k::paidOn).t() {
                pOn = s.get(k::paidOn);
                pSrc = s!("stated");
            } else {
                pOn = s.get(k::date);
                pSrc = s!("assumed");
            }
        } else {
            pSrc = s!("unpaid");
        }
        obj! { dOn, dSrc, pOn, pSrc, full, fullPaid }
    })
}

pub fn poRecvUnits(p: V) -> V {
    // A CANCELLED LOT IS NOT A LOT. Nothing here tested it, so a cancelled purchase kept its
    // units in stock, its cost in the basis and its quantity in "still to arrive", while the control
    // that cancelled it promised in its own hint that the row leaves every figure on the desk. The
    // cancellation gate only lets a lot be cancelled when nothing has arrived, so on today's book
    // this changes no figure; it is the state the gate ADMITS that this closes.
    if p.get(k::cancelled).t() {
        return val!(0.0);
    }
    if p.get(k::defaulted).t() {
        return val!(0.0);
    }
    // a PENDING lot is agreed and nothing more: no money has moved and no salt has landed,
    // so it must not be read as received. Without this it defaults to fully received and
    // silently walks into stock, the cost basis and therefore every margin on the desk.
    if p.get(k::pending).t() {
        return val!(0.0);
    }
    if !p.get(k::receivedQty).nil() {
        return V::num(js::max(0.0, js::min(p.get(k::receivedQty).n(), p.get(k::qty).n())));
    }
    if p.get(k::inTransit).t() {
        val!(0.0)
    } else {
        p.get(k::qty)
    }
}

/// DELIBERATELY NO CANCELLED TEST, and this is the one of the four that must not have one.
/// Money that left the bank still left it: the desk already states that rule beside outRM, "a
/// defaulted lot was still paid for". A cancelled lot that was paid for is a REFUND DUE from the
/// supplier, which is what the sale side calls it, and zeroing the payment here would erase the
/// fact rather than record the claim. What a cancelled lot must not do is look like an unpaid
/// BILL, and billsOut is where that is handled.
pub fn poCash(p: V) -> f64 {
    // agreed only: no money has moved
    if p.get(k::pending).t() {
        return 0.0;
    }
    // an explicit figure always wins
    if !p.get(k::cash).nil() {
        return p.get(k::cash).n();
    }
    if p.get(k::status).is(s!("paid")) {
        p.get(k::total).n()
    } else {
        0.0 // only a row that SAYS paid is assumed paid
    }
}

pub fn poLive(p: V) -> bool {
    !p.get(k::pending).t() && !p.get(k::defaulted).t() && !p.get(k::cancelled).t()
}

/// ====== WHAT A LOT IS ====================================================
/// The lot's status sits here beside the sale's (txStat), so the two answer the same
/// questions alike; kept apart they drift. The desk's ledgerBuy is a one-line wrapper, as
/// txStat is.
///   CANCELLED: it needs its own branch. poCash is deliberately unguarded, because money
///   that left the bank has left it, so without one a cancelled lot already paid for reads Paid
///   and Undelivered and falls through to `Open - Deferred`, which on a purchase says the
///   supplier owes you SALT on an order that is off. The supplier owes you the MONEY. Same
///   words as on the sale. Three sites in the Ledger's own card render test for
///   si.order==='Cancelled': ledFinal, `completed`, stateCls.
///   UNPRICED: `paid>=total-0.009` on a total of nothing is `0>=-0.009`, which is true, so
///   without the test a lot agreed before its price was struck reads Paid, and once the salt
///   lands Completed: settled, nothing owed, on a row whose whole point is that the figure is
///   not decided. txStat answers `Unpriced` here. Only the two pay predicates differ for it.
/// `deliv` IS HARDCODED ON BOTH TERMINAL BRANCHES, deliberately, and on the same footing as
/// txStat's: applyAmend refuses to cancel a lot that has received (it picks the ruler by
/// direction) and correctionFaults refuses cancelled-and-moved on either side, so a
/// cancelled lot carrying delivery cannot be written. If those guards come off, this goes
/// with them.
/// AND `pay` ON THE DEFAULT BRANCH IS MEASURED, not asserted: a flat 'Paid' is false the
/// moment the flag is set on a lot that never paid.
pub fn poStat(p: V) -> V {
    let paid: f64 = poCash(p);
    if p.get(k::defaulted).t() {
        return obj! { order: "Default", cls: "def", pay: if paid > 0.009 { s!("Paid") } else { s!("Unpaid") }, deliv: "Undelivered" };
    }
    if p.get(k::cancelled).t() {
        return obj! { order: "Cancelled", cls: "def", pay: if paid > 0.009 { s!("Refund due") } else { s!("Unpaid") }, deliv: "Undelivered" };
    }
    let payFull: bool = if p.get(k::unpriced).t() { false } else { paid >= p.get(k::total).n() - 0.009 };
    let payNone: bool = paid <= 0.009;
    let pay = if p.get(k::unpriced).t() {
        s!("Unpriced")
    } else if payFull {
        s!("Paid")
    } else if payNone {
        s!("Unpaid")
    } else {
        s!("Partial")
    };
    let r: f64 = poRecvUnits(p).n();
    let deliv = if r <= 0.0001 {
        s!("Undelivered")
    } else if r >= p.get(k::qty).n() - 0.0001 {
        s!("Delivered")
    } else {
        s!("Partial")
    };
    let order = if payFull && deliv.is(s!("Delivered")) {
        s!("Completed")
    } else if payNone && deliv.is(s!("Undelivered")) {
        s!("Pending")
    } else if deliv.is(s!("Delivered")) {
        s!("Open · Advance")
    } else {
        s!("Open · Deferred")
    };
    obj! {
        order,
        cls: if order.is(s!("Completed")) {
            s!("paid")
        } else if regex::test(r"^Open", "", order) {
            s!("open")
        } else {
            s!("pendingt")
        },
        pay,
        deliv,
    }
}

pub fn poRate(p: V) -> f64 {
    if p.get(k::qty).n() > 0.0 {
        p.get(k::total).n() / p.get(k::qty).n()
    } else {
        0.0
    }
}

/// ====== WHAT A LOT STILL OWES ITS SUPPLIER ===============================
/// One answer for every reader: readers that each exclude a DIFFERENT subset of {pending,
/// cancelled, defaulted} give the owner different figures for one question, and the
/// difference stays hidden while they all read 0. poLive is the rule for whether a lot is
/// live; what it owes is that rule and a subtraction, and it lives here.
/// THE FLOOR AT ZERO IS PART OF THE RULE: without Math.max an overpaid lot subtracts from
/// what the other lots owe and quietly reduces the total.
pub fn poOwed(p: V) -> f64 {
    let _r = js::Region::new();
    if poLive(p) {
        js::max(0.0, js::fix(p.get(k::total).n() - poCash(p), 2))
    } else {
        0.0
    }
}

/// without the cancelled test this returns the WHOLE quantity as still to arrive, because
/// poRecvUnits reads nothing received and the subtraction then has nothing to take away.
/// A DEFAULTED LOT IS NOT STILL TO ARRIVE EITHER, for the same arithmetic and a plainer
/// reason: the supplier took the money and sent nothing, which is the definition of the flag. A
/// reader that does not filter defaulted by hand is not told it is coming.
pub fn poOpenUnits(p: V) -> f64 {
    let _r = js::Region::new();
    if p.get(k::cancelled).t() || p.get(k::defaulted).t() {
        0.0
    } else {
        js::fix(p.get(k::qty).n() - poRecvUnits(p).n(), 4)
    }
}

/// A SUPPLIER'S LOSS ON A LOT (written off at once, no
/// ladder). The book's one supplierReceivable stays ONE object, SF6-KLC's: a list would make bookApply refuse a served
/// book and change the Book's storage kind. Every other defaulted lot paid for is read off its own row instead, {rid, party, amount,
/// since, writtenOffOn}: the cash that left (poCash), the lot's date and the day of its Default step. The lot the object speaks for (its
/// party, on its since) is the object's and is never counted twice; a lot that paid nothing lost nothing.
pub fn supplierLosses(purchases: V, sr: V) -> V {
    js::tidy(|| {
        purchases
            .or(|| list![])
            .filter(&|p, _| {
                p.t()
                    && p.get(k::defaulted).t()
                    && poCash(p) > 0.009
                    && !(sr.t() && p.get(k::supplier).same(sr.get(k::party)) && p.get(k::date).same(sr.get(k::since)))
            })
            .map(&|p, _| obj! {
                rid: p.get(k::rid).or(|| NULL),
                party: p.get(k::supplier).or(|| NULL),
                amount: js::fix(poCash(p), 2),
                since: p.get(k::date).or(|| NULL),
                writtenOffOn: p.get(k::defaultedOn).or(|| NULL),
            })
    })
}

pub fn provRate(days: f64) -> f64 {
    if days >= 21.0 {
        1.0
    } else if days >= 14.0 {
        0.75
    } else if days >= 8.0 {
        0.5
    } else if days >= 4.0 {
        0.25
    } else {
        0.0
    }
}

/// A DECLARED DEFAULT PROVISIONS IN FULL. The ladder measures how likely money is to come
/// by how long it has been out; a default is his statement that it will not come at all, and it
/// beats the ladder the way the supplier write-off beats it four lines below in the walk. This is
/// the ONE reader of that fact for the sale side. Every net-of-ladder figure on the desk goes
/// through it. THE DEFAULT IS WRITTEN OFF: txAdvance reads
/// nothing owed on a defaulted sale, so it reaches no receivable at all, and txWrittenOff carries
/// the figure to what was lost (the P&L, the month's charge, the bad-debt rate, the party's quote).
/// The rate still answers 1 for a caller that hands it the row. The supplier readers keep calling
/// provRate directly: that side has its own rule and its own record.
/// V5, HIS ANSWERS: A SALE'S LADDER IS ITS OWN AND COUNTS FROM THE HANDOVER. Nothing on the handover day,
/// then 25%, 50% and 75% a day, and all of it from the fourth day, the day the Counter locks the account. The day is the
/// one the goods still unpaid were collected or delivered (txUnpaidSince), the order date only for a row that names none.
/// The supplier side keeps provRate above.
pub const SALE_FULL_DAYS: f64 = 4.0;

pub fn saleLadder(days: f64) -> f64 {
    if days >= SALE_FULL_DAYS {
        1.0
    } else if days >= 3.0 {
        0.75
    } else if days >= 2.0 {
        0.5
    } else if days >= 1.0 {
        0.25
    } else {
        0.0
    }
}

pub fn saleProvSince(s: V) -> V {
    js::tidy(|| s.and(|| txUnpaidSince(s).or(|| s.get(k::date))).or(|| NULL))
}

pub fn saleProvRate(s: V, days: f64) -> f64 {
    if s.t() && s.get(k::defaulted).t() {
        1.0
    } else {
        saleLadder(days)
    }
}

/// ============ WHAT THE INVENTORY IS CARRIED AT ============
/// Every book's inventory rate is DERIVED here from the lots and nothing typed remains: a rate
/// rolled by hand or by the fold, lot by lot, falls behind the book.
/// THE METHOD: units leave oldest first (FIFO), so the
/// units on hand are the NEWEST ones: the stock (counted where a count stands, else the walk, the
/// walk's own currentStock) is allocated newest-first onto the book's received lots, and the rate is
/// the units-weighted rate of those allocations. A lot is live and received (poLive, poRecvUnits):
/// pending, defaulted, cancelled and in-transit units hold no stock. The rate is the GOODS rate,
/// poRate, the total over the quantity bought; freight is left out because every reader adds it
/// separately (Financials' "before freight in", freightPerUnit on the IAS 2 line). Stock beyond
/// every lot sits on the opening at its costPerKg; where the opening has no cost those units are
/// left out of the weighting rather than valued at nothing. At or under nought there is nothing to
/// weigh, so the rate is the newest received lot's, else the opening's, else null (the caller's
/// fallback). lotOutlook's allocation is this one: lotAlloc is what it walks. Rounded to 4 places,
/// the precision the pricing snapshot carries.
pub fn lotAlloc(purchases: V, stock: f64) -> V {
    js::tidy(|| {
        let lots = purchases
            .or(|| list![])
            .filter(&|p, _| poLive(p) && poRecvUnits(p).n() > 0.0001)
            .map(&|p, _| obj! { p, recv: poRecvUnits(p), date: p.get(k::receivedOn).or(|| p.get(k::date)) })
            .sort(&|a, b| {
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
            });
        let mut inv: f64 = js::or0(stock);
        {
            let mut i: f64 = lots.len() - 1.0;
            while i >= 0.0 {
                host::turn();
                {
                    let left: f64 = js::fix(js::min(lots.nth(i).get(k::recv).n(), js::max(0.0, inv)), 2);
                    inv -= left;
                    lots.nth(i).set(k::left, left);
                }
                i -= 1.0;
            }
        }
        obj! { lots, beyond: js::max(0.0, js::fix(inv, 2)) }
    })
}

pub fn stockBasis(purchases: V, stock: f64, opening: V) -> V {
    js::tidy(|| {
        let A = lotAlloc(purchases, stock);
        let op = opening.or(|| obj! {});
        let opRate = if !op.get(k::costPerKg).nil() && op.get(k::costPerKg).n().is_finite() { V::num(op.get(k::costPerKg).n()) } else { NULL };
        let parts = A.get(k::lots).filter(&|l, _| l.get(k::left).n() > 0.0001).map(&|l, _| obj! {
            rid: l.get(k::p).get(k::rid).or(|| NULL),
            date: l.get(k::date),
            units: l.get(k::left),
            rate: poRate(l.get(k::p)),
        });
        let units = &Cell::new(val!(0.0));
        let rm = &Cell::new(0.0);
        parts.for_each(&|x, _| {
            units.set(js::add(units.get(), x.get(k::units)));
            rm.set(rm.get() + x.get(k::units).n() * x.get(k::rate).n());
        });
        if A.get(k::beyond).n() > 0.0001 && !opRate.nil() {
            units.set(js::add(units.get(), A.get(k::beyond)));
            rm.set(rm.get() + A.get(k::beyond).n() * opRate.n());
        }
        let newest =
            if A.get(k::lots).get(k::length).t() { V::num(poRate(A.get(k::lots).nth(A.get(k::lots).get(k::length).n() - 1.0).get(k::p))) } else { NULL };
        let rate = if units.get().n() > 0.0001 {
            V::num(rm.get() / units.get().n())
        } else if !newest.nil() {
            newest
        } else {
            opRate
        };
        obj! {
            rate: if rate.nil() { NULL } else { V::num(rate.fix(4)) },
            parts,
            onOpening: A.get(k::beyond),
            openingRate: opRate,
            from: if units.get().n() > 0.0001 {
                s!("lots")
            } else if !newest.nil() {
                s!("newest lot")
            } else if !opRate.nil() {
                s!("opening")
            } else {
                NULL
            },
        }
    })
}

/// COGS A UNIT, HIS SETTLED RULE (salt first; oil, candy and rice to follow): the LATEST purchase entry's
/// quote total plus its trip freight, over the units it was ordered for (his word of 01 Jan 2027: a lot part landed is not charged with the whole
/// bill). Not the shelf's weighted goods rate (stockBasis above, which is
/// what the inventory is CARRIED at and leaves freight out), not a trailing average, and no leakage. The caller passes one
/// book's lots. A lot counts once something of it has landed (poLive, poRecvUnits), on its receivedOn else its date; with
/// `onOrBefore`, a lot landing after that day is not yet the latest. On one day the lot later in the list wins, so a lot
/// appended after the book (a drafted one) is the newer. The row itself comes back as `p` for its caller to name.
/// HIS ANSWERS: A SMALL LOT NO LONGER SETS THE FLOOR. The book's
/// minimum is COST_MIN in the rules, read here by the newest lot's book (no product is salt), so no caller can forget it. When the
/// newest lot holds that many units or more, the answer is that lot alone, exactly as before. Under it, the lots that may be read are
/// taken newest first, each at its own rate and only the units it has received, the last only for the units still needed: cost is
/// what the newest N units cost. Lots that together fall short are all taken whole. p, rid and date stay the newest lot's; quote,
/// freight and units are the shares counted, rate their sum over the units; and `lots` ([{rid, date, units, rate, draft}], newest
/// first) names each lot, the units taken from it and its own rate. `lots` is present only when a blend is in force.
/// A LOT HE WAS GIVEN IS NO PURCHASE AND SETS NO COST. Its quote is nought, so it is passed over,
/// whatever its trip cost, as the snapshot's windowLots always did: read as the latest lot it would put COGS and the Floor at 0, or at the trip alone.
/// With no paid lot the book prices as one never bought.
pub fn latestCogs(purchases: V, onOrBefore: V) -> V {
    js::tidy(|| {
        let live = list![];
        purchases.or(|| list![]).for_each_placed(&|p, i| {
            if !p.t()
                || !poLive(p)
                || !(poRecvUnits(p).n() > 0.0001)
                || !(p.get(k::qty).n() > 0.0)
                || !(p.get(k::total).n() > 0.0)
                || !p.get(k::total).n().is_finite()
            {
                return;
            }
            let d = p.get(k::receivedOn).or(|| p.get(k::date)).or(|| NULL);
            if onOrBefore.t() && d.t() && d.gt(onOrBefore) {
                return;
            }
            live.push(obj! { p, date: d, i });
        });
        if !js::t(live.len()) {
            return NULL;
        }
        // newest first: the later landed day, an undated lot the oldest, and on one day the later in the list
        live.sort(&|a, b| {
            let x = a.get(k::date).or(|| EMPTY);
            let y = b.get(k::date).or(|| EMPTY);
            if x.lt(y) {
                1.0
            } else if x.gt(y) {
                -1.0
            } else {
                b.get(k::i).n() - a.get(k::i).n()
            }
        });
        // a lot partly landed is costed over the units ORDERED (poRate and unsoldCogs read it the same way): the units still on the road carry
        // their own share of the bill. It counts for the units received, with that share of its quote and freight; a lot with nothing received is
        // not landed and is passed over
        let lotOf = move |x: V| -> V {
            let p = x.get(k::p);
            let fr: f64 = if p.get(k::freight).n().is_finite() { p.get(k::freight).n() } else { 0.0 };
            let q: f64 = p.get(k::qty).n();
            let u: f64 = js::min(q, poRecvUnits(p).n());
            let share: f64 = u / q;
            obj! { p, date: x.get(k::date), quote: p.get(k::total).n() * share, freight: fr * share, units: u, rate: js::fix((p.get(k::total).n() + fr) / q, 4) }
        };
        let n = lotOf(live.nth(0.0));
        let book = n.get(k::p).get(k::product).or(|| s!("salt"));
        let min: f64 = rules::COST_MIN.at(book).n0();
        if !(n.get(k::units).n() < min - 0.0001) {
            return obj! {
                p: n.get(k::p),
                rid: n.get(k::p).get(k::rid).or(|| NULL),
                date: n.get(k::date),
                quote: n.get(k::quote),
                freight: n.get(k::freight),
                units: n.get(k::units),
                rate: n.get(k::rate),
            };
        }
        let mut need: f64 = min;
        let mut quote: f64 = 0.0;
        let mut freight: f64 = 0.0;
        let mut units: f64 = 0.0;
        let lots = list![];
        for x in live.iter() {
            if !(need > 0.0001) {
                break;
            }
            if !x.get(k::p).get(k::product).or(|| s!("salt")).same(book) {
                continue;
            }
            let L = lotOf(x);
            let take: f64 = js::min(L.get(k::units).n(), need);
            let f: f64 = take / L.get(k::units).n();
            quote += L.get(k::quote).n() * f;
            freight += L.get(k::freight).n() * f;
            units += take;
            need -= take;
            lots.push(obj! {
                rid: L.get(k::p).get(k::rid).or(|| NULL),
                date: L.get(k::date),
                units: js::fix(take, 4),
                rate: L.get(k::rate),
                draft: L.get(k::p).get(k::_draft).or(|| NULL),
            });
        }
        obj! {
            p: n.get(k::p),
            rid: n.get(k::p).get(k::rid).or(|| NULL),
            date: n.get(k::date),
            quote: js::fix(quote, 6),
            freight: js::fix(freight, 6),
            units: js::fix(units, 4),
            rate: js::fix((quote + freight) / units, 4),
            lots,
        }
    })
}

/// HIS WORD: THE COST SALT'S FLOOR STANDS ON IS THE HIGHER SIDE OF THE UNSOLD LOTS. "It cannot be the latest lots as that may
/// underprice existing lots. It cannot be average of lots too. It should be the higher side of the average price of the current unsold lots." So:
/// the units still on the shelf by lot (lotAlloc, the oldest leaving first), their plain average weighed by units, and then the average of only the
/// lots at that average or over it. A lot's rate is its quote and freight over the units it was ordered for: a lot part landed has its other units
/// still to come, so what has landed is not charged with the whole bill. A lot he was given sets no cost, as in latestCogs. `lots` names each lot
/// counted, the highest first; null with nothing unsold. It is the Floor's cost and nothing else's (RULES.unsoldFloor names the books): COGS, a sale's
/// own cost, the partner's price, the Median, the associate's reward step and the loyalty unit stay on latestCogs, what a lot costs to replace.
pub fn unsoldCogs(purchases: V, stock: f64) -> V {
    js::tidy(|| {
        let left = lotAlloc(purchases.or(|| list![]).filter(&|p, _| p.t() && p.get(k::qty).n() > 0.0), stock)
            .get(k::lots)
            .filter(&|l, _| l.get(k::left).n() > 0.0001 && l.get(k::p).get(k::total).n() > 0.0 && l.get(k::p).get(k::total).n().is_finite())
            .map(&|l, _| obj! {
                rid: l.get(k::p).get(k::rid).or(|| NULL),
                date: l.get(k::date).or(|| NULL),
                units: l.get(k::left),
                rate: js::fix(
                    (l.get(k::p).get(k::total).n() + (if l.get(k::p).get(k::freight).n().is_finite() { l.get(k::p).get(k::freight).n() } else { 0.0 }))
                        / l.get(k::p).get(k::qty).n(),
                    4,
                ),
            });
        let sum = move |L: V, f: &dyn Fn(V) -> V| -> V { L.reduce(&|a, l, _| js::add(a, f(l)), 0.0) };
        let avg = move |L: V| -> f64 { sum(L, &|l| V::num(l.get(k::units).n() * l.get(k::rate).n())).n() / sum(L, &|l| l.get(k::units)).n() };
        if !js::t(left.len()) {
            return NULL;
        }
        let mean: f64 = avg(left);
        let high = left.filter(&|l, _| l.get(k::rate).n() >= mean - 0.00005).sort(&|a, b| b.get(k::rate).n() - a.get(k::rate).n());
        obj! { rate: js::fix(avg(high), 4), units: sum(high, &|l| l.get(k::units)).fix(4), mean: js::fix(mean, 4), lots: high }
    })
}

/// ============ A VENDOR'S FIGURES (the Vendors plan) ============
/// ONE COPY, TWO DRAWINGS. The Desk's Sourcing tab (its supplierStats, now a one-line wrapper) and Salt Admin's Vendors
/// readings both call these, so the two can never tell one vendor two ways. Everything is read off the lots and the day
/// passed in, never a page's PROD or TODAY.
/// A LOT'S OWN RATE is its quote and freight over the units it was ordered for, the lot alone, as latestCogs reads it. Never latestCogs, which blends a
/// small lot with the lots before it (COST_MIN): p057 reads its own 94 a unit while candy's cost reads 47.20. The
/// vendor page shows each lot's own rate and says so; the book's cost a unit is the trade reading's. A lot that has
/// landed nothing (pending, cancelled, defaulted, in transit) has no rate.
pub fn lotRate(p: V) -> V {
    if !p.t() || !poLive(p) || !p.get(k::total).n().is_finite() {
        return NULL;
    }
    if !(js::min(p.get(k::qty).n(), poRecvUnits(p).n()) > 0.0001) {
        return NULL;
    }
    let landed: f64 = p.get(k::total).n() + (if p.get(k::freight).n().is_finite() { p.get(k::freight).n() } else { 0.0 });
    V::num(js::fix(landed / p.get(k::qty).n(), 4))
}

/// LEAD TIME: whole days from the day a lot was ordered (`date`) to the day its goods were received (`receivedOn`), once
/// something has landed. Unknown (null) without both days, and when the goods read as landing before the order: that is a
/// date moved by a correction (p057), not a lead time.
pub fn lotLead(p: V) -> V {
    if !p.t() || !(poRecvUnits(p).n() > 0.0001) || !p.get(k::date).t() || !p.get(k::receivedOn).t() {
        return NULL;
    }
    let n: f64 = dayNo(p.get(k::receivedOn)) - dayNo(p.get(k::date));
    if n.is_finite() && n >= 0.0 {
        V::num(n)
    } else {
        NULL
    }
}

/// A DELIVERY MARK is a contacts row {how:'delivery', lot, onTime, quality, short, note, at}, keyed by `lot`, never `rid`
/// (the Book keys any row carrying a rid by it). The newest mark on a lot speaks for it: a later mark corrects an earlier.
pub fn lotMark(marks: V, rid: V) -> V {
    js::tidy(|| {
        let m = &Cell::new(NULL);
        if !rid.t() {
            return NULL;
        }
        marks.or(|| list![]).for_each(&|c, _| {
            if c.t()
                && c.get(k::how).is(s!("delivery"))
                && c.get(k::lot).same(rid)
                && (!m.get().t()
                    || c.get(k::at).or(|| c.get(k::date)).or(|| EMPTY).text().ge(m.get().get(k::at).or(|| m.get().get(k::date)).or(|| EMPTY).text()))
            {
                m.set(c);
            }
        });
        m.get()
    })
}

/// UNITS SHORT: what the newest mark on a lot says never came, never more than was ordered; nought where no mark says so.
/// Nothing on the lot itself keeps a shortfall (p057's missing units left no trace when its quantity was corrected).
pub fn lotShort(p: V, marks: V) -> f64 {
    let _r = js::Region::new();
    let m = if p.t() { lotMark(marks, p.get(k::rid)) } else { NULL };
    let s: f64 = if m.t() { m.get(k::short).n() } else { 0.0 };
    if s.is_finite() && s > 0.0 {
        js::fix(js::min(s, p.get(k::qty).n0()), 4)
    } else {
        0.0
    }
}

/// ON TIME, once known: the goods-received day against the expected day (`expectedOn`) on a lot that has landed, else the newest
/// mark's word; unknown (null) otherwise. THE DATES WIN: two days he set and the goods
/// kept say more than a tap, so a mark speaks only where a day is missing.
pub fn lotOnTime(p: V, marks: V) -> V {
    js::tidy(|| {
        if p.t() && poRecvUnits(p).n() > 0.0001 && p.get(k::expectedOn).t() && p.get(k::receivedOn).t() {
            return V::bool(p.get(k::receivedOn).text().slice(0.0, 10.0).le(p.get(k::expectedOn).text().slice(0.0, 10.0)));
        }
        let m = if p.t() { lotMark(marks, p.get(k::rid)) } else { NULL };
        if m.t() && m.get(k::onTime).is_bool() {
            return m.get(k::onTime);
        }
        NULL
    })
}

/// ONE ROW A VENDOR A BOOK. The Desk passes one book's lots (pPurch(PROD)) and gets its Sourcing rows exactly as before:
/// one a supplier, every figure the one supplierStats worked out on the page. Salt Admin passes every book's lots and gets
/// a row for each vendor in each book it sold, keyed by `opts.key` (the readings pass ownerCode, so a resale account's
/// lots sit on its owner's row). Kept from the page's own comments:
///   THE SHARES ARE PER BOOK, ALWAYS. One table across books would put an oil supplier at 7 a unit beside a salt supplier at
///     50 and call one of them 81% of supply, counting units of oil against units of salt. Each book's rows share
///     out that book's units alone, whatever the caller passes.
///   A PENDING LOT IS NOT A LOT: agreed only, no money moved and nothing landed. Counted as agreed, never in the lots, the
///     units, the rates or the days.
///   THE RECENT WINDOW is the 30 days the pricing engine reads for the buy rate: all-time share flatters a book that has
///     changed hands, so both are reported.
///   THE NEWEST RATE IS THE NEWEST DATED LOT'S: an undated lot is not known to be last.
/// Beside the Desk's figures each row carries what Salt Admin draws: `landed`, each landed lot's own rate ([{rid, date,
/// units, rate}], newest landed first, an undated lot last, on one day the later in the list first), the newest of them
/// (`rateNow`) and their range.
pub fn vendorStats(lots: V, today: V, opts: V) -> V {
    js::tidy(|| {
        let o = opts.or(|| obj! {});
        let keyOf = if funcs::is(o.get(k::key)) {
            o.get(k::key)
        } else {
            funcs::new(Box::new(move |a: &[V]| -> V {
                let p = js::arg(a, 0);
                p.get(k::supplier)
            }))
        };
        let T = if dates::is(today) { today } else { dates::from(today) };
        let m = obj! {};
        let byBook = obj! {};
        lots.or(|| list![]).for_each(&|p, _| {
            if !p.t() {
                return;
            }
            let id = keyOf.call(&[p]);
            let book = p.get(k::product).or(|| s!("salt"));
            let k = cat![book, "|", id];
            ({
                let (t, t2) = (byBook, book);
                let t3 = byBook.at(book).or(|| list![]);
                t.put(t2, t3);
                t3
            })
            .push(p);
            if !m.at(k).t() {
                m.put(
                    k,
                    obj! {
                        id,
                        book,
                        lots: 0.0,
                        kg: 0.0,
                        rm: 0.0,
                        recvUnits: 0.0,
                        defaults: 0.0,
                        defaultRM: 0.0,
                        pending: 0.0,
                        pendingUnits: 0.0,
                        first: p.get(k::date),
                        last: p.get(k::date),
                        rates: list![],
                        _lots: list![],
                    },
                );
            }
            let r = m.at(k);
            r.get(k::_lots).push(p);
            if p.get(k::pending).t() {
                if !p.get(k::cancelled).t() {
                    r.set(k::pending, r.get(k::pending).n() + 1.0);
                    r.set(k::pendingUnits, js::add(r.get(k::pendingUnits), p.get(k::qty)));
                }
                return;
            }
            r.set(k::lots, r.get(k::lots).n() + 1.0);
            r.set(k::kg, js::add(r.get(k::kg), p.get(k::qty)));
            r.set(k::rm, js::add(r.get(k::rm), p.get(k::total)));
            r.set(k::recvUnits, js::add(r.get(k::recvUnits), poRecvUnits(p)));
            r.get(k::rates).on(k::push).push(obj! { r: js::fix(p.get(k::total).n() / p.get(k::qty).n(), 2), d: p.get(k::date), kg: p.get(k::qty) });
            if p.get(k::defaulted).t() {
                r.set(k::defaults, r.get(k::defaults).n() + 1.0);
                r.set(k::defaultRM, js::add(r.get(k::defaultRM), p.get(k::total)));
            }
            if p.get(k::date).lt(r.get(k::first)) {
                r.set(k::first, p.get(k::date));
            }
            if p.get(k::date).gt(r.get(k::last)) {
                r.set(k::last, p.get(k::date));
            }
        });
        let RECENT: f64 = 30.0;
        let from = dates::new(dates::get_time(T) - RECENT * 86400000.0);
        let recentUnits = move |p: V| -> V {
            if !poLive(p) || dates::from(p.get(k::receivedOn).or(|| p.get(k::date))).lt(from) {
                val!(0.0)
            } else {
                p.get(k::qty)
            }
        };
        let tot = obj! {};
        let rtot = obj! {};
        byBook.keys().for_each(&|b, _| {
            tot.put(b, m.values().filter(&|r, _| r.get(k::book).same(b)).reduce(&|a, r, _| js::add(a, r.get(k::kg)), 0.0).or(|| 1.0));
            rtot.put(b, byBook.at(b).reduce(&|a, p, _| js::add(a, recentUnits(p)), 0.0).or(|| 1.0));
        });
        m.values()
            .map(&|r, _| {
                let L = r.get(k::_lots);
                r.delete(k::_lots);
                r.set(k::recentUnits, L.reduce(&|a, p, _| js::add(a, recentUnits(p)), 0.0).fix(2));
                let landed = L
                    .map(&|p, i| obj! { p, i, rate: lotRate(p), date: p.get(k::receivedOn).or(|| p.get(k::date)).or(|| NULL) })
                    .filter(&|x, _| !x.get(k::rate).nil())
                    .sort(&|a, b| {
                        let da = a.get(k::date).or(|| EMPTY);
                        let db = b.get(k::date).or(|| EMPTY);
                        if da.lt(db) {
                            1.0
                        } else if da.gt(db) {
                            -1.0
                        } else {
                            b.get(k::i).n() - a.get(k::i).n()
                        }
                    })
                    .map(&|x, _| obj! {
                        rid: x.get(k::p).get(k::rid).or(|| NULL),
                        date: x.get(k::date),
                        units: js::fix(js::min(x.get(k::p).get(k::qty).n(), poRecvUnits(x.get(k::p)).n()), 4),
                        rate: x.get(k::rate),
                    });
                let own = landed.map(&|x, _| x.get(k::rate));
                objects::assign_all(
                    r,
                    &[obj! {
                        share: js::fix(r.get(k::kg).n() / tot.at(r.get(k::book)).n() * 100.0, 1),
                        recentShare: js::fix(r.get(k::recentUnits).n() / rtot.at(r.get(k::book)).n() * 100.0, 1),
                        recentDays: RECENT,
                        quiet: dayAge(T.n(), r.get(k::last)),
                        wavg: if r.get(k::kg).n() > 0.0 { V::num(js::fix(r.get(k::rm).n() / r.get(k::kg).n(), 2)) } else { NULL },
                        best: if r.get(k::rates).get(k::length).t() { V::num(js::min_of(r.get(k::rates).map(&|x, _| x.get(k::r)))) } else { NULL },
                        worst: if r.get(k::rates).get(k::length).t() { V::num(js::max_of(r.get(k::rates).map(&|x, _| x.get(k::r)))) } else { NULL },
                        fill: if r.get(k::kg).n() > 0.0 { V::num(js::fix(r.get(k::recvUnits).n() / r.get(k::kg).n() * 100.0, 0)) } else { NULL },
                        lastRate: if r.get(k::rates).get(k::length).t() {
                            r.get(k::rates)
                                .slice(0.0, f64::INFINITY)
                                .sort(&|a, b| {
                                    let x = a.get(k::d).or(|| EMPTY);
                                    let y = b.get(k::d).or(|| EMPTY);
                                    if x.lt(y) {
                                        1.0
                                    } else if x.gt(y) {
                                        -1.0
                                    } else {
                                        0.0
                                    }
                                })
                                .nth(0.0)
                                .get(k::r)
                        } else {
                            NULL
                        },
                        landed,
                        rateNow: if js::t(landed.len()) { landed.nth(0.0).get(k::rate) } else { NULL },
                        rateLow: if js::t(own.len()) { V::num(js::min_of(own)) } else { NULL },
                        rateHigh: if js::t(own.len()) { V::num(js::max_of(own)) } else { NULL },
                    }],
                )
            })
            .sort(&|a, b| b.get(k::kg).n() - a.get(k::kg).n())
    })
}

/// A VENDOR'S DELIVERIES across every book it sold, all time beside the last `opts.days` (90 unless asked), a lot in the
/// window by the day it was ordered: lead time, the median of the lots' known lead times; on time, of the lots whose timing
/// is known; units short over units ordered, on live lots; quality, the mean of the newest mark's 1 to 5 on each marked
/// lot; and the lots cancelled and never delivered (defaulted) beside every lot, a pending one included.
pub fn vendorDeliveries(lots: V, today: V, opts: V) -> V {
    js::tidy(|| {
        let o = opts.or(|| obj! {});
        let keyOf = if funcs::is(o.get(k::key)) {
            o.get(k::key)
        } else {
            funcs::new(Box::new(move |a: &[V]| -> V {
                let p = js::arg(a, 0);
                p.get(k::supplier)
            }))
        };
        let marks = o.get(k::marks).or(|| list![]);
        let T = if dates::is(today) { today } else { dates::from(today) };
        let days: f64 = if !o.get(k::days).nil() { o.get(k::days).n() } else { 90.0 };
        let since = dayIso(dayNo(dates::to_iso(T)) - days);
        let tally = move |L: V| -> V {
            js::tidy(|| {
                let leads = L.map(&|a0, _| lotLead(a0)).filter(&|n, _| !n.nil()).sort(&|a, b| a.n() - b.n());
                let h: f64 = (js::int32(leads.len()) >> 1) as f64;
                let timed = L.map(&|p, _| lotOnTime(p, marks)).filter(&|x, _| !x.nil());
                let live = L.filter(&|p, _| poLive(p));
                let q = L
                    .map(&|p, _| lotMark(marks, p.get(k::rid)))
                    .filter(&|x, _| x.t() && x.get(k::quality).n().is_finite() && x.get(k::quality).n() >= 1.0 && x.get(k::quality).n() <= 5.0)
                    .map(&|x, _| V::num(x.get(k::quality).n()));
                obj! {
                    lots: L.get(k::length),
                    lead: if js::t(leads.len()) {
                        if js::t(js::rem(leads.len(), 2.0)) {
                            leads.nth(h)
                        } else {
                            V::num(js::fix(js::add(leads.nth(h - 1.0), leads.nth(h)).n() / 2.0, 1))
                        }
                    } else {
                        NULL
                    },
                    leadOf: leads.len(),
                    onTime: timed.filter(&|a0, _| a0.t()).len(),
                    timed: timed.len(),
                    short: js::fix(live.sum(&|a, p, _| a + lotShort(p, marks), 0.0), 4),
                    ordered: js::fix(live.sum(&|a, p, _| a + p.get(k::qty).n0(), 0.0), 4),
                    quality: if js::t(q.len()) { V::num(js::fix(q.reduce(&|a, x, _| js::add(a, x), 0.0).n() / q.len(), 1)) } else { NULL },
                    marked: q.len(),
                    cancelled: L.filter(&|p, _| p.get(k::cancelled).t()).len(),
                    never: L.filter(&|p, _| p.get(k::defaulted).t() && !p.get(k::cancelled).t()).len(),
                }
            })
        };
        let by = obj! {};
        lots.or(|| list![]).for_each(&|p, _| {
            if !p.t() {
                return;
            }
            let id = keyOf.call(&[p]);
            ({
                let (t, t2) = (by, id);
                let t3 = by.at(id).or(|| list![]);
                t.put(t2, t3);
                t3
            })
            .push(p);
        });
        by.keys().map(&|id, _| obj! {
            id,
            days,
            all: tally(by.at(id)),
            recent: tally(by.at(id).filter(&|p, _| p.get(k::date).t() && p.get(k::date).text().slice(0.0, 10.0).ge(since))),
        })
    })
}

/// ============ THE WALK (was recompute) ============
/// Everything the desk's tabs read about a product is set by one pass over that product's
/// rows: what arrived, what left, what the shelf carries, what is owed each way, and what the
/// book earned. Ported verbatim; the globals it used to set are the fields of W, and the facts
/// it used to read are the fields of I:
///   sales, purchases   this product's rows only, or oil sold would eat salt off the shelf
///   opening            {qty, costPerKg, stated, uncounted} for the product
///   isSalt             loans and the supplier receivable are salt arrangements
///   loanUnits             units drawn against loans, net: lent out less borrowed in (salt only; pre-opening loans are inside the opening count)
///   counted            the hand count that beats the ledger, or null when this book was never counted
///   supplierReceivable {amount, since, status} or null
///   today              the as-of date, for ageing the receivables
///   wavgBuyPrev        the weighted buying rate as it stood before this pass: goodwill is
///                      valued with it, exactly as the desk always has, because that line runs
///                      before the rate is recomputed
pub fn daysBetween(today: f64, d: V) -> f64 {
    let _r = js::Region::new();
    js::floor((today - dates::from(d).n()) / 86400000.0 + 1e-9)
}

/// ONE RULE FOR AN AGE, AND ONE COPY OF IT: the desk's dAge is a one-line wrapper over it, since
/// a second floor would drift.
/// WHAT IT IS FOR. A date ahead of the clock is either a mistyped
/// row or a clock stepped back; unfloored, the same money reads -16d on one surface and 0d out
/// on another. AND AN ABSENT DATE IS NOT A DAY COUNT: dbet(undefined)
/// is NaN, Math.max(0,NaN) is NaN, and NaN prints as NaNd ago and compares false against every
/// threshold, so a party with an undated order falls out of the overdue tile rather than showing
/// wrong. null is the trap and it is worse than undefined, because new Date(null) is the epoch and a
/// finiteness test waves twenty thousand days straight through; an undated row on this book stores
/// null, not undefined, so that is the case that actually occurs.
/// It takes a date or a day count, because half the sites hold one and half the other.
pub fn dayAge(today: f64, d: V) -> f64 {
    if d.is_null() || d.is_undef() || d.is(EMPTY) {
        return 0.0;
    }
    let n = if d.is_num() { d } else { V::num(daysBetween(today, d)) };
    if n.finite() {
        js::max(0.0, n.n())
    } else {
        0.0
    }
}

pub fn walk(I: V) -> V {
    js::tidy(|| {
        let _S = I.get(k::sales).or(|| list![]);
        let _B = I.get(k::purchases).or(|| list![]);
        let today: f64 = if dates::is(I.get(k::today)) { I.get(k::today).n() } else { dates::from(I.get(k::today)).n() };
        let dage = move |d: V| -> f64 { dayAge(today, d) }; // FLOORED: for how long ago, which is what a ladder eats
        let W = obj! {};
        W.set(k::receivedPO, _B.filter(&|p, _| !p.get(k::defaulted).t() && poRecvUnits(p).n() > 0.0001));
        W.set(k::defaultPO, _B.filter(&|p, _| p.get(k::defaulted).t()));
        // goodwill is an EXPENSE, not a sale. The row stays in sales so the salt it
        // moved still leaves the shelf; it is only kept out of the priced set.
        W.set(
            k::pricedSales,
            _S.filter(&|s, _| {
                let o = txStat(s).get(k::order);
                !o.is(s!("Pending")) && !o.is(s!("Cancelled")) && !s.get(k::goodwill).t()
            }),
        );
        W.set(
            k::goodwillRM,
            js::fix(_S.filter(&|s, _| s.get(k::goodwill).t()).sum(&|a, s, _| a + js::n_or0(s.get(k::qty)) * txUnitCost(s, I.get(k::wavgBuyPrev)).n(), 0.0), 2),
        );
        // the cost basis follows the units ACTUALLY ON THE SHELF, valued at the rate of the lot they
        // came off: a part-delivered lot enters as it lands, not whole on the first unit
        W.set(k::buyUnits, W.get(k::receivedPO).reduce(&|s, p, _| js::add(s, poRecvUnits(p)), 0.0));
        W.set(k::buyRM, W.get(k::receivedPO).sum(&|s, p, _| s + poRecvUnits(p).n() * poRate(p), 0.0));
        let _op = I.get(k::opening).or(|| obj! { qty: 0.0, costPerKg: NULL, stated: NULL, uncounted: TRUE });
        let openInCost: bool = !_op.get(k::costPerKg).nil();
        let costUnits: f64 = js::add(W.get(k::buyUnits), if openInCost { _op.get(k::qty) } else { val!(0.0) }).n();
        let costRM: f64 = js::add(W.get(k::buyRM), if openInCost { V::num(_op.get(k::qty).n() * _op.get(k::costPerKg).n()) } else { val!(0.0) }).n();
        W.set(
            k::wavgBuy,
            if costUnits > 0.0 {
                V::num(costRM / costUnits)
            } else {
                val!(0.0) // no lots yet is not a division by nothing
            },
        );
        let loanUnits: f64 = if I.get(k::isSalt).t() { I.get(k::loanUnits).n0() } else { 0.0 };
        let drawnUnits = js::add(_S.reduce(&|a, s, _| js::add(a, txPhys(s)), 0.0), loanUnits);
        W.set(k::soldUnits, drawnUnits);
        W.set(k::ledgerStock, js::fix(js::add(_op.get(k::qty), W.get(k::buyUnits)).n() - drawnUnits.n(), 2));
        // A COUNT AND A ZERO ARE DIFFERENT CLAIMS: a counted shelf beats the ledger; a book never
        // counted falls back to what the ledger says rather than inventing a count.
        let _cnt = I.get(k::counted);
        W.set(k::stockCounted, !_cnt.nil());
        W.set(k::currentStock, (if !_cnt.nil() { _cnt } else { W.get(k::ledgerStock) }).fix(2));
        W.set(
            k::selfUse,
            if W.get(k::stockCounted).t() {
                V::num(js::max(0.0, js::fix(js::add(_op.get(k::qty), W.get(k::buyUnits)).n() - drawnUnits.n() - W.get(k::currentStock).n(), 2)))
            } else {
                val!(0.0)
            },
        );
        // the same difference the other way: a count ABOVE the ledger is a surplus, not shrinkage,
        // and flooring selfUse to zero hid it entirely (round six). The reconciliation prints it;
        // nothing else reads it, so pricing and the P&L are untouched.
        W.set(
            k::surplus,
            if W.get(k::stockCounted).t() {
                V::num(js::max(0.0, js::fix(W.get(k::currentStock).n() - (js::add(_op.get(k::qty), W.get(k::buyUnits)).n() - drawnUnits.n()), 2)))
            } else {
                val!(0.0)
            },
        );
        // what the inventory is carried at, derived from this book's lots and this stock. A book
        // with no received lot and no opening cost has nothing to weigh, and takes the fallback the desk has
        // always given it, this book's own weighted buying rate, which is 0 for such a book.
        W.set(k::stockBasis, stockBasis(_B, W.get(k::currentStock).n(), _op));
        W.set(k::stockCost, if !W.get(k::stockBasis).get(k::rate).nil() { W.get(k::stockBasis).get(k::rate) } else { W.get(k::wavgBuy) });
        // net of any pending tail on a part-moved order
        W.set(k::revTotal, W.get(k::pricedSales).sum(&|a, s, _| js::add(a, s.get(k::total).or(|| 0.0)).n() - txPendRM(s), 0.0));
        // less the refunds raised on each row (bookCash)
        W.set(k::revCollected, _S.sum(&|a, s, _| a + bookCash(s, I.get(k::refunds)), 0.0));
        // AR = advance only: pending unpaid-and-undelivered is not a receivable
        W.set(k::arList, _S.filter(&|s, _| txAdvance(s) > 0.009));
        W.set(k::arGross, W.get(k::arList).sum(&|a, s, _| a + txAdvance(s), 0.0));
        // net of provisioning, aged from the handover (V5); a written-off default is not on the list
        W.set(k::ar, js::max(0.0, js::fix(W.get(k::arList).sum(&|a, s, _| a + txAdvance(s) * (1.0 - saleProvRate(s, dage(saleProvSince(s)))), 0.0), 2)));
        W.set(k::advTotal, W.get(k::arGross));
        W.set(k::writtenOffRM, js::fix(_S.sum(&|a, s, _| a + txWrittenOff(s), 0.0), 2)); // off the receivables, still a loss
        W.set(k::defUnits, js::fix(_S.sum(&|a, s, _| a + txDeferUnits(s), 0.0), 2));
        let _sr = if I.get(k::isSalt).t() { I.get(k::supplierReceivable).or(|| NULL) } else { NULL };
        W.set(k::supRecovGross, if _sr.t() { _sr.get(k::amount) } else { val!(0.0) });
        let srDays: f64 = if _sr.t() { dage(_sr.get(k::since)) } else { 0.0 };
        W.set(
            k::supRecovNet,
            if _sr.t() && _sr.get(k::status).is(s!("writtenOff")) {
                val!(0.0)
            } else {
                V::num(js::fix(W.get(k::supRecovGross).n() * (1.0 - provRate(srDays)), 2))
            },
        );
        // every other defaulted lot this book paid for, written off at once (supplierLosses); the object above keeps its own
        W.set(k::supLost, supplierLosses(_B, _sr));
        W.set(k::supLostRM, W.get(k::supLost).reduce(&|a, l, _| js::add(a, l.get(k::amount)), 0.0).fix(2));
        // no cost against salt not yet moved
        W.set(k::cogs, W.get(k::pricedSales).sum(&|a, s, _| a + (s.get(k::qty).n() - txPendUnitsRaw(s)) * txUnitCost(s, W.get(k::wavgBuy)).n(), 0.0));
        W.set(k::grossMargin, W.get(k::revTotal).n() - W.get(k::cogs).n());
        W.set(k::marginPct, if W.get(k::revTotal).n() > 0.0 { V::num(W.get(k::grossMargin).n() / W.get(k::revTotal).n() * 100.0) } else { val!(0.0) });
        W
    })
}

/// ============ COVER ============ how many days the free shelf lasts at the rate actually shipped
pub fn coverStats(S: V) -> V {
    js::tidy(|| {
        let MS: f64 = 86400000.0;
        let today = if dates::is(S.get(k::today)) { S.get(k::today) } else { dates::from(S.get(k::today)) };
        let rows = S.get(k::pricedSales).or(|| list![]);
        let win = move |n: f64| -> f64 {
            let _r = js::Region::new();
            let from = dates::new(dates::get_time(today) - n * MS);
            rows.filter(&|s, _| dates::from(s.get(k::date)).ge(from)).reduce(&|a, s, _| js::add(a, txPhys(s)), 0.0).fix(2)
        };
        let units14: f64 = win(14.0);
        let units28: f64 = win(28.0);
        let rate14: f64 = js::fix(units14 / 14.0, 3);
        let rate28: f64 = js::fix(units28 / 28.0, 3);
        let rate: f64 = if rate14 > 0.0 { rate14 } else { rate28 };
        let free: f64 = js::fix(S.get(k::currentStock).n() - S.get(k::defUnits).n(), 2);
        let usable: f64 = js::max(0.0, free);
        let days = if rate > 0.0 { V::num(js::fix(usable / rate, 1)) } else { NULL };
        let zero = if !days.nil() { dates::new(dates::get_time(today) + days.n() * MS) } else { NULL };
        obj! {
            units14,
            units28,
            rate14,
            rate28,
            rate,
            free,
            days,
            zero,
            reorderAt: S.get(k::reorderUnits),
            below: free < S.get(k::reorderUnits).n(),
            shortBy: js::fix(S.get(k::reorderUnits).n() - usable, 2),
        }
    })
}

/// ============ RESTOCK FROM MEASURED DEMAND ============
/// "What is the typical buy size, so I can plan to restock properly, as inefficient inventory is also
/// as costly." Then: coverage dynamic, every trend and forecast off measured data points, and the
/// reorder point on the same footing, never more than two weeks and never less than four days.
/// ONE BOOK AT A TIME, EVERY INPUT MEASURED, and the desk gathers them (restockFor in the master):
///   rows      the book's demand rows {date, qty}: priced, not cancelled, not a reward
///   today     the desk's clock; free is on hand less what is owed out, as coverStats reads it
///   tiers     the supplier's quote [{qty, total}]; leakPct the book's measured leak per lot
///   rhythm    {dow:[7], pay, mid}, the Whiteboard's factors, already shrunk; payWin its pay window
///   dues      [{date, units}] a named customer's usual lot on the day their own cadence says
///   holidays  iso -> name; holVerifiedTo where that table stops
///   leadDays  order to receipt, median; reviewDays the median gap between his lots (null: not measured)
/// THE FORECAST is base x trend x weekday x pay window for each day ahead. Base is the units a day,
/// weighted by recency (half-life 14 days) over every calendar day of the book, silent ones included.
/// Trend is the slope of weekly units over up to the last eight full weeks, pulled towards none by
/// n/(n+8) and capped at 50% either way. A holiday in the window is flagged and moves nothing until
/// one has been traded through, the Whiteboard's rule. Any window's demand is the run rate or what
/// the named customers are due to take in it, whichever is more, and both are reported.
/// THE REORDER POINT is lead days plus safety stock over the base rate, clamped to 4 and 14 days (his
/// bound); safety is 1.65 sigma of the last 28 days' daily units, over the lead and review days.
/// THE LOT is the cheapest to HOLD, not to buy: a tier's rate carries the leak for half the lot's cover,
/// and a lot the forecast would not sell inside 28 days is overstock and is not offered.
/// Every division is guarded to null, never NaN; a book with no demand returns {empty:true}.
pub fn restockPlan(S: V) -> V {
    js::tidy(|| {
        let MS: f64 = 86400000.0;
        let today = if dates::is(S.get(k::today)) { S.get(k::today) } else { dates::from(S.get(k::today)) };
        let rows = S.get(k::rows).or(|| list![]).filter(&|r, _| r.t() && r.get(k::date).t() && r.get(k::qty).n() > 0.0);
        if !js::t(rows.len()) {
            return obj! { empty: TRUE, n: 0.0 };
        }
        let div = move |a: f64, b: V| -> V {
            if b.t() && b.n().is_finite() && a.is_finite() {
                V::num(a / b.n())
            } else {
                NULL
            }
        };
        let r2 = move |v: V| -> V {
            if v.nil() {
                NULL
            } else {
                V::num(v.fix(2))
            }
        };
        let iso = move |d: V| -> V { dates::to_iso(d).slice(0.0, 10.0) };
        let ageOf = move |d: V| -> f64 { js::round((today.n() - dates::from(d).n()) / MS) };
        let clamp = move |v: f64, lo: f64, hi: f64| -> f64 { js::min(hi, js::max(lo, v)) };
        // ---- buy size: what one order looks like ----
        let qs = rows.map(&|r, _| V::num(r.get(k::qty).n())).sort(&|a, b| a.n() - b.n());
        let n: f64 = qs.len();
        let tot = qs.reduce(&|a, x, _| js::add(a, x), 0.0);
        let pct = move |p: f64| -> V {
            let k: f64 = (n - 1.0) * p;
            let lo: f64 = js::floor(k);
            let hi: f64 = js::ceil(k);
            r2(js::add(qs.nth(lo), (qs.nth(hi).n() - qs.nth(lo).n()) * (k - lo)))
        };
        let cnt = obj! {};
        qs.for_each(&|q, _| {
            cnt.put(q, js::add(cnt.at(q).or(|| 0.0), 1.0));
        });
        let common = cnt
            .keys()
            .map(&|q, _| obj! { qty: q.n(), n: cnt.at(q) })
            .sort(&|a, b| js::or_n(b.get(k::n).n() - a.get(k::n).n(), || a.get(k::qty).n() - b.get(k::qty).n()))
            .slice(0.0, 3.0);
        let sUp = if !S.get(k::smallUpTo).nil() { S.get(k::smallUpTo) } else { val!(1.0) };
        let bFrom = if !S.get(k::bigFrom).nil() { S.get(k::bigFrom) } else { val!(3.0) };
        let bandOf = move |q: V| -> V {
            if q.le(js::add(sUp, 0.0001)) {
                s!("small")
            } else if q.n() >= bFrom.n() - 0.0001 {
                s!("big")
            } else {
                s!("mid")
            }
        };
        let bands = obj! { small: obj! { orders: 0.0, units: 0.0 }, mid: obj! { orders: 0.0, units: 0.0 }, big: obj! { orders: 0.0, units: 0.0 } };
        qs.for_each(&|q, _| {
            let b = bands.at(bandOf(q));
            b.set(k::orders, b.get(k::orders).n() + 1.0);
            b.set(k::units, js::add(b.get(k::units), q));
        });
        bands.keys().for_each(&|k, _| {
            let b = bands.at(k);
            b.set(k::units, r2(b.get(k::units)));
            b.set(k::orderShare, r2(div(b.get(k::orders).n(), V::num(n))));
            b.set(k::unitShare, r2(div(b.get(k::units).n(), tot)));
        });
        let buy = obj! {
            n,
            conf: if n >= 40.0 { s!("measured") } else { s!("thin") },
            median: pct(0.5),
            p25: pct(0.25),
            p75: pct(0.75),
            p90: pct(0.9),
            mean: r2(div(tot.n(), V::num(n))),
            common,
            bands,
            smallUpTo: sUp,
            bigFrom: bFrom,
        };
        // ---- base: units a day, recency weighted over every calendar day ----
        // A BOOK YOUNGER THAN 28 DAYS IS READ OVER 28, the days before its first order counted silent. Two
        // candy orders in three days read over three days forecast 174 unit a month and asked for 150 unit;
        // no 28-day forecast stands on fewer than 28 days. The trend is read off the book's real weeks only.
        let first = rows.map(&|r, _| r.get(k::date)).sort_text().nth(0.0);
        let span: f64 = js::max(1.0, ageOf(first) + 1.0);
        let bSpan: f64 = js::max(span, 28.0);
        let byAge = arrays::filled(bSpan, val!(0.0));
        rows.for_each(&|r, _| {
            let a: f64 = ageOf(r.get(k::date));
            if a >= 0.0 && a < bSpan {
                {
                    let (t2, t3) = (byAge, V::num(a));
                    t2.put(t3, js::add(t2.at(t3), r.get(k::qty).n()));
                }
            }
        });
        let wS = &Cell::new(0.0);
        let uS = &Cell::new(0.0);
        byAge.for_each_placed(&|u, a| {
            let w: f64 = js::pow(0.5, a / 14.0);
            wS.set(wS.get() + w);
            uS.set(uS.get() + w * u.n());
        });
        let base = div(uS.get(), V::num(wS.get())).or(|| 0.0);
        // ---- trend: weekly units over up to eight full weeks, today being part of none ----
        let nW: f64 = js::min(8.0, js::floor((span - 1.0) / 7.0));
        let wk = list![];
        {
            let mut j: f64 = nW - 1.0;
            while j >= 0.0 {
                host::turn();
                {
                    let mut s = val!(0.0);
                    {
                        let mut a: f64 = 1.0 + 7.0 * j;
                        while a <= 7.0 + 7.0 * j {
                            host::turn();
                            s = js::add(s, byAge.nth(a).or(|| 0.0));
                            a += 1.0;
                        }
                    }
                    wk.push(s);
                }
                j -= 1.0;
            }
        }
        let mut trendRaw = NULL;
        let mut trend: f64 = 0.0;
        if nW >= 2.0 {
            let mx: f64 = (nW - 1.0) / 2.0;
            let my: f64 = wk.reduce(&|a, x, _| js::add(a, x), 0.0).n() / nW;
            let sxy = &Cell::new(0.0);
            let sxx = &Cell::new(0.0);
            wk.for_each_placed(&|y, x| {
                sxy.set(sxy.get() + (x - mx) * (y.n() - my));
                sxx.set(sxx.get() + (x - mx) * (x - mx));
            });
            let rel = div(div(sxy.get(), V::num(sxx.get())).n(), V::num(my));
            if !rel.nil() {
                trendRaw = V::num(rel.fix(4));
                trend = js::fix(clamp(rel.n() * nW / (nW + 8.0), -0.5, 0.5), 4);
            }
        }
        // ---- volatility: daily units over the last 28 days ----
        let last = byAge.slice(0.0, 28.0);
        let lm: f64 = last.reduce(&|a, x, _| js::add(a, x), 0.0).n() / last.len();
        let sigma: f64 = if last.len() > 1.0 {
            js::sqrt(
                last.sum(
                    &|a, x, _| {
                        let x: f64 = x.n();
                        a + (x - lm) * (x - lm)
                    },
                    0.0,
                ) / (last.len() - 1.0),
            )
        } else {
            0.0
        };
        let lead: f64 = js::max(1.0, S.get(k::leadDays).n0());
        let reviewMeasured: bool = !S.get(k::reviewDays).nil() && S.get(k::reviewDays).n() > 0.0;
        let review: f64 = if reviewMeasured { S.get(k::reviewDays).n() } else { 14.0 };
        // ---- the daily forecast ----
        let H: f64 = js::max(28.0, js::ceil(14.0 + review));
        let R = S.get(k::rhythm).or(|| NULL);
        let pw = S.get(k::payWin).or(|| funcs::new(Box::new(move |_: &[V]| -> V { FALSE })));
        let hol = S.get(k::holidays).or(|| obj! {});
        let days = list![];
        {
            let mut i: f64 = 1.0;
            while i <= H {
                host::turn();
                {
                    let dt = dates::new(dates::get_time(today) + i * MS);
                    let d = iso(dt);
                    let fD: f64 = if R.t() && R.get(k::dow).t() && !R.get(k::dow).nth(dates::day_of_week(dt)).nil() {
                        R.get(k::dow).nth(dates::day_of_week(dt)).n()
                    } else {
                        1.0
                    };
                    let fP: f64 = if R.t() {
                        if pw.call(&[dt]).t() {
                            if !R.get(k::pay).nil() {
                                R.get(k::pay).n()
                            } else {
                                1.0
                            }
                        } else if !R.get(k::mid).nil() {
                            R.get(k::mid).n()
                        } else {
                            1.0
                        }
                    } else {
                        1.0
                    };
                    let fT: f64 = clamp(1.0 + trend * i / 7.0, 0.5, 1.5);
                    days.push(obj! { iso: d, units: base.n() * fT * fD * fP, hol: hol.at(d).or(|| NULL) });
                }
                i += 1.0;
            }
        }
        let dues = S.get(k::dues).or(|| list![]).filter(&|x, _| x.t() && x.get(k::date).t() && x.get(k::units).n() > 0.0).map(&|x, _| obj! {
            date: x.get(k::date),
            units: x.get(k::units).n(),
            id: x.get(k::id).or(|| NULL),
            off: js::max(1.0, -ageOf(x.get(k::date))),
        });
        let run = move |a: f64, b: f64| -> f64 {
            let _r = js::Region::new();
            days.sum(&|s, d, k| s + d.get(k::units).n() * js::max(0.0, js::min(k + 1.0, b) - js::max(k, a)), 0.0)
        };
        let named = move |a: f64, b: f64| -> V {
            js::tidy(|| dues.filter(&|x, _| x.get(k::off).n() > a && x.get(k::off).n() <= b).reduce(&|s, x, _| js::add(s, x.get(k::units)), 0.0))
        };
        let demand = move |a: f64, b: f64| -> V {
            js::tidy(|| {
                let r: f64 = run(a, b);
                let m = named(a, b);
                obj! { run: r2(V::num(r)), named: r2(m), r#use: r2(V::num(js::max(r, m.n()))), by: if m.n() > r { s!("named") } else { s!("run") } }
            })
        };
        // ---- the reorder point ----
        let safety: f64 = 1.65 * sigma * js::sqrt(lead + review);
        let cover = div(safety, base);
        let rawDays = if cover.nil() { val!(14.0) } else { js::add(lead, cover) };
        let rDays: f64 = js::fix(clamp(rawDays.n(), 4.0, 14.0), 1);
        let bound = if rawDays.n() < 4.0 {
            s!("floor")
        } else if rawDays.n() > 14.0 {
            s!("ceiling")
        } else {
            NULL
        };
        let reorderUnits = demand(0.0, rDays).get(k::r#use);
        let free: f64 = js::fix(S.get(k::free).n0(), 2);
        // ---- when the free inventory reaches the reorder point, and when it runs out, on the run rate ----
        let reach = move |lvl: V| -> V {
            js::tidy(|| {
                if free <= js::add(lvl, 1e-9).n() {
                    return val!(0.0);
                }
                let mut c = val!(0.0);
                {
                    let mut k: f64 = 0.0;
                    while k < days.len() {
                        host::turn();
                        {
                            let u = days.nth(k).get(k::units);
                            if free - js::add(c, u).n() <= js::add(lvl, 1e-9).n() {
                                return V::num(js::add(k, div(free - lvl.n() - c.n(), u)).fix(1));
                            }
                            c = js::add(c, u);
                        }
                        k += 1.0;
                    }
                }
                NULL
            })
        };
        let reachD = reach(reorderUnits);
        let coverD = reach(val!(0.0));
        let dayISO = move |d: V| -> V {
            if d.nil() {
                NULL
            } else {
                iso(dates::new(dates::get_time(today) + js::ceil(d.n()) * MS))
            }
        };
        // ---- the lot ----
        let need = r2(V::num(js::max(0.0, js::add(reorderUnits, demand(rDays, rDays + review).get(k::r#use)).n() - free)));
        let d28 = demand(0.0, 28.0);
        let perDay = div(d28.get(k::r#use).n(), val!(28.0));
        let leakDay: f64 = js::n_or0(div(S.get(k::leakPct).n0() / 100.0, V::num(review)));
        let price = move |q: f64, t: V| -> V {
            let rate: f64 = t.get(k::total).n() / t.get(k::qty).n();
            let cov = div(q, perDay);
            obj! {
                qty: r2(V::num(q)),
                total: r2(V::num(rate * q)),
                rate: r2(V::num(rate)),
                lots: js::round(q / t.get(k::qty).n()),
                tier: t.get(k::qty),
                cover: if cov.nil() { NULL } else { V::num(cov.fix(1)) },
                score: js::fix(rate * (1.0 + leakDay * (if cov.nil() { 0.0 } else { cov.n() / 2.0 })), 4),
            }
        };
        let tiers = S
            .get(k::tiers)
            .or(|| list![])
            .filter(&|t, _| t.t() && t.get(k::qty).n() > 0.0 && t.get(k::total).n() > 0.0)
            .map(&|t, _| obj! { qty: t.get(k::qty).n(), total: t.get(k::total).n() })
            .sort(&|a, b| a.get(k::qty).n() - b.get(k::qty).n());
        let cands = list![];
        tiers.for_each(&|t, _| {
            let mut k: f64 = 1.0;
            while k <= 1000.0 {
                host::turn();
                {
                    let q: f64 = k * t.get(k::qty).n();
                    if q > js::add(d28.get(k::r#use), 1e-9).n() {
                        break;
                    }
                    if q >= need.n() - 1e-9 {
                        cands.push(price(q, t));
                    }
                }
                k += 1.0;
            }
        });
        // A LOT MAY MIX TIERS. Oil needed 53 unit under a 90 unit cap and was offered 6 x 10 unit for 600 when 50 + 10 is
        // 480: one tier's multiples were the only candidates. Every mix of two or more tiers inside the cap is scored the same way,
        // at its blended rate; `mix` lists it, largest tier first, and `tier` is the largest.
        if tiers.len() > 1.0 {
            let cnt = arrays::filled(tiers.len(), val!(0.0));
            let seen = &Cell::new(0.0);
            fn walkMix<F1: Fn(f64, V) -> V + Copy, F2: Fn(V) -> V + Copy>(
                seen: &Cell<f64>,
                tiers: V,
                need: V,
                cnt: V,
                div: F1,
                perDay: V,
                cands: V,
                r2: F2,
                leakDay: f64,
                d28: V,
                i: f64,
                q: f64,
                tot: f64,
            ) {
                if ({
                    let t4 = seen.get() + 1.0;
                    seen.set(t4);
                    t4
                }) > 50000.0
                {
                    return;
                }
                if i == tiers.len() {
                    if q >= need.n() - 1e-9 && cnt.filter(&|n, _| n.n() > 0.0).len() > 1.0 {
                        let cov = div(q, perDay);
                        let rate: f64 = tot / q;
                        cands.push(obj! {
                            qty: r2(V::num(q)),
                            total: r2(V::num(tot)),
                            rate: r2(V::num(rate)),
                            lots: cnt.reduce(&|a, n, _| js::add(a, n), 0.0),
                            tier: tiers
                                .at(arrays::pop(cnt.map(&|n, k| if n.n() > 0.0 { V::num(k) } else { V::num(-1.0) }).filter(&|k, _| k.n() >= 0.0)))
                                .get(k::qty),
                            mix: arrays::reverse(tiers.map(&|t, k| obj! { tier: t.get(k::qty), n: cnt.nth(k) }).filter(&|x, _| x.get(k::n).n() > 0.0)),
                            cover: if cov.nil() { NULL } else { V::num(cov.fix(1)) },
                            score: js::fix(rate * (1.0 + leakDay * (if cov.nil() { 0.0 } else { cov.n() / 2.0 })), 4),
                        });
                    }
                    return;
                }
                {
                    let mut n: f64 = 0.0;
                    while q + n * tiers.nth(i).get(k::qty).n() <= js::add(d28.get(k::r#use), 1e-9).n() {
                        host::turn();
                        cnt.put(V::num(i), n);
                        walkMix(
                            seen,
                            tiers,
                            need,
                            cnt,
                            div,
                            perDay,
                            cands,
                            r2,
                            leakDay,
                            d28,
                            i + 1.0,
                            q + n * tiers.nth(i).get(k::qty).n(),
                            tot + n * tiers.nth(i).get(k::total).n(),
                        );
                        n += 1.0;
                    }
                }
                cnt.put(V::num(i), 0.0);
            }
            walkMix(seen, tiers, need, cnt, div, perDay, cands, r2, leakDay, d28, 0.0, 0.0, 0.0);
        }
        let best = move |l: V| -> V {
            js::tidy(|| {
                l.slice(0.0, f64::INFINITY)
                    .sort(&|a, b| js::or_n(a.get(k::score).n() - b.get(k::score).n(), || a.get(k::qty).n() - b.get(k::qty).n()))
                    .nth(0.0)
                    .or(|| NULL)
            })
        };
        let smallest = move |t: V| -> V { price(js::max(1.0, js::ceil((need.n() - 1e-9) / t.get(k::qty).n())) * t.get(k::qty).n(), t) };
        let mut lot = best(cands);
        // nothing fits under the 28-day cap: the smallest lot that covers the need, marked as overstock
        if !lot.t() && js::t(tiers.len()) {
            lot = tiers
                .map(&|a0, _| smallest(a0))
                .sort(&|a, b| js::or_n(a.get(k::qty).n() - b.get(k::qty).n(), || a.get(k::rate).n() - b.get(k::rate).n()))
                .nth(0.0);
            lot.set(k::overstock, TRUE);
        }
        // THE NEXT PRICE BREAK: a cheaper tier than the chosen lot's, and why it lost; or, where the lot is
        // itself on a cheaper tier than the highest rate, the break it took and why it won
        let mut next = NULL;
        if lot.t() {
            let cheaper = tiers
                .filter(&|t, _| t.get(k::total).n() / t.get(k::qty).n() < lot.get(k::rate).n() - 0.005)
                .sort(&|a, b| b.get(k::total).n() / b.get(k::qty).n() - a.get(k::total).n() / a.get(k::qty).n())
                .nth(0.0);
            if cheaper.t() {
                let alt = best(cands.filter(&|c, _| c.get(k::tier).same(cheaper.get(k::qty)) && !c.get(k::mix).t())).or(|| smallest(cheaper));
                next = objects::assign_all(
                    alt,
                    &[obj! { won: FALSE, why: if alt.get(k::qty).gt(js::add(d28.get(k::r#use), 1e-9)) { s!("overstock") } else { s!("leak") } }],
                );
            } else {
                let pricier = tiers
                    .filter(&|t, _| t.get(k::total).n() / t.get(k::qty).n() > js::add(lot.get(k::rate), 0.005).n())
                    .sort(&|a, b| a.get(k::total).n() / a.get(k::qty).n() - b.get(k::total).n() / b.get(k::qty).n())
                    .nth(0.0);
                if pricier.t() {
                    let alt = best(cands.filter(&|c, _| c.get(k::tier).same(pricier.get(k::qty)) && !c.get(k::mix).t())).or(|| smallest(pricier));
                    next = objects::merge(&[lot, obj! { won: TRUE, why: "rate", over: alt }]);
                }
            }
        }
        obj! {
            empty: FALSE,
            n,
            conf: buy.get(k::conf),
            buy,
            base: r2(base),
            days: span,
            young: span < 28.0,
            trend,
            trendRaw,
            weeks: nW,
            sigma: r2(V::num(sigma)),
            lead,
            review,
            reviewMeasured,
            forecast: obj! { d7: demand(0.0, 7.0), d14: demand(0.0, 14.0), d28 },
            reorder: obj! { days: rDays, rawDays: rawDays.fix(1), bound, units: reorderUnits, safety: r2(V::num(safety)), min: 4.0, max: 14.0 },
            free,
            coverDays: coverD,
            coverDate: dayISO(coverD),
            reachDays: reachD,
            reachDate: dayISO(reachD),
            below: free <= js::add(reorderUnits, 1e-9).n(),
            need,
            lot,
            next,
            leakPct: S.get(k::leakPct).n0(),
            dues: dues.filter(&|x, _| x.get(k::off).n() <= H),
            hols: days.filter(&|d, _| d.get(k::hol).t()).map(&|d, _| obj! { iso: d.get(k::iso), name: d.get(k::hol) }),
            pastTable: if S.get(k::holVerifiedTo).t() {
                V::bool(iso(dates::new(dates::get_time(today) + 28.0 * MS)).gt(S.get(k::holVerifiedTo)))
            } else {
                FALSE
            },
        }
    })
}

/// ============ COMMITMENTS ============ what is owed out (paid ahead of delivery) and promised
/// (agreed, nothing moved), which is the part of the forecast the phone and the drafter read
pub fn commitments(sales: V, currentStock: f64) -> V {
    js::tidy(|| {
        let rows = sales.or(|| list![]);
        let defRows = rows.filter(&|s, _| txDeferUnits(s) > 0.009).map(&|s, _| obj! {
            id: s.get(k::customer),
            kg: js::fix(txDeferUnits(s), 2),
            rm: 0.0,
            why: "paid ahead of delivery",
        });
        let pendRows = rows.filter(&|s, _| txPendUnits(s) > 0.009).map(&|s, _| obj! {
            id: s.get(k::customer),
            kg: js::fix(txPendUnits(s), 2),
            rm: txPendRM(s),
            why: "agreed, nothing moved",
        });
        let owedUnits: f64 = defRows.reduce(&|a, r, _| js::add(a, r.get(k::kg)), 0.0).fix(2);
        let promUnits: f64 = pendRows.reduce(&|a, r, _| js::add(a, r.get(k::kg)), 0.0).fix(2);
        let promRM: f64 = pendRows.reduce(&|a, r, _| js::add(a, r.get(k::rm)), 0.0).fix(2);
        let commitUnits: f64 = js::fix(owedUnits + promUnits, 2);
        obj! {
            defRows,
            pendRows,
            owedUnits,
            promUnits,
            promRM,
            commitUnits,
            shortUnits: js::fix(js::max(0.0, commitUnits - currentStock), 2),
            coverable: currentStock >= commitUnits,
        }
    })
}

/// ============ THE RESTOCK LIGHT, FOUR STEPS ============ one colour a
/// book, the worst step that holds. `commitUnits` is commitments().commitUnits, owed out (paid ahead) plus agreed with nothing moved;
/// `demand.agreed` is the agreed part (commitments().promUnits). Free is the shelf less what is owed out; after is free less what is agreed.
/// `demand` also carries the book's measured demand, restockPlan's own: `coverDays`, the days its free stock lasts at the forecast
/// (null past the forecast or with no demand), and `usual`, its median order (buy.median).
///   RED, Out of stock: nothing free, the shelf empty or every unit on it paid for ahead. An agreed order never makes a book red
///     (a pending order showing Out of stock would deter people from ordering).
///   AMBER, Low on stock: what is agreed takes it under one usual order or to nothing (the most an agreed order can do), or free
///     lasting LIGHT_DAYS.low days or fewer.
///   YELLOW, Selling fast: free lasting LIGHT_DAYS.fast days or fewer.
///   GREEN, Available: otherwise, and on a book with no demand measured that still has stock free.
/// The basis, replayed over every book's days with the engine's own forecast: cover of 7 days or fewer
/// caught 88% of the times the shelf fell under one usual order within the week (62% of those lit came true); 3 days or fewer
/// caught 65% of the times it did so within three days (71% came true). Half a hundredth is no unit, as everywhere.
/// `by` is the day he expects the next lot (YYYY-MM-DD), shown only while the light is not green and the day is not past.
pub static LIGHT_DAYS: js::Table = js::Table::of(|| obj! { fast: 7.0, low: 3.0 });

pub fn restockLight(shelf: f64, commitUnits: f64, demand: V) -> V {
    let d = demand.or(|| obj! {});
    let agreed: f64 = js::max(0.0, d.get(k::agreed).n0());
    let after: f64 = js::or0(shelf) - js::or0(commitUnits);
    let free: f64 = after + agreed;
    if free < 0.005 {
        return s!("red");
    }
    let cover = if d.get(k::coverDays).nil() || !d.get(k::coverDays).n().is_finite() { NULL } else { V::num(d.get(k::coverDays).n()) };
    let usual: f64 = d.get(k::usual).n0();
    if after < 0.005 || usual > 0.0 && usual - after > 0.005 || !cover.nil() && cover.le(LIGHT_DAYS.get(k::low)) {
        return s!("amber");
    }
    if !cover.nil() && cover.le(LIGHT_DAYS.get(k::fast)) {
        return s!("yellow");
    }
    s!("green")
}

pub fn restockSupply(shelf: f64, commitUnits: f64, by: V, today: V, demand: V) -> V {
    let light = restockLight(shelf, commitUnits, demand);
    let ok: bool = !light.is(s!("green")) && regex::test(r"^\d{4}-\d{2}-\d{2}$", "", by.or(|| EMPTY).text()) && by.text().ge(today.or(|| EMPTY).text());
    obj! { light, by: if ok { by.text() } else { NULL } }
}

/// ============ A ROW AS THE PHONE SEES IT ============ the ledger and open-order shape of the
/// payload: what was traded, what moved, what is still to be handed over each way, and a state
/// word. No cost and no margin, because the phone is public.
pub fn ledgerRow(t: V, dir: V, defaultProd: V) -> V {
    js::tidy(|| {
        let q: f64 = t.get(k::qty).n0();
        let tot: f64 = t.get(k::total).n0();
        let buy: bool = dir.is(s!("B"));
        let paidRM = if buy { V::num(poCash(t)) } else { txPaid(t) };
        let mv = if buy { poRecvUnits(t) } else { txEffDeliv(t) };
        // A CANCELLED ROW OWES NOTHING, EITHER WAY. txPendRM and txPendUnits have said so since
        // they were written and txDeferUnits; this shape said a cancelled order still owed
        // its whole total and its whole quantity, on all five cancelled sales on the book, beside a
        // state that says canc. Money the customer had paid on a cancelled order is a refund, which is
        // customerRefunds' shape, not a negative here.
        let oweRM: f64 = if t.get(k::cancelled).t() {
            0.0
        } else {
            js::fix(js::max(0.0, (if buy { tot } else { txOwed(t) }) - paidRM.n()), 2)
            // money still to be handed over: on a sale the goods and the delivery together
        };
        let oweUnits: f64 = if t.get(k::cancelled).t() {
            0.0
        } else {
            js::fix(js::max(0.0, q - mv.n()), 2) // goods still to be handed over
        };
        let mut st = UNDEF;
        if t.get(k::cancelled).t() {
            st = s!("canc");
        } else if !t.get(k::date).t() || t.get(k::pending).t() {
            st = s!("pend");
        } else if oweRM < 0.005 && oweUnits < 0.005 {
            st = s!("done");
        } else if oweUnits >= 0.005 && oweRM >= 0.005 {
            st = s!("part");
        } else if oweUnits >= 0.005 {
            st = if buy { s!("dueStock") } else { s!("oweStock") };
        } else {
            st = if buy { s!("oweMoney") } else { s!("dueMoney") };
        }
        let r = obj! {
            d: t.get(k::date).or(|| NULL),
            p: t.get(k::customer).or(|| t.get(k::supplier)).or(|| EMPTY),
            dir,
            q,
            t: tot,
            cash: paidRM.fix(2),
            mv: mv.fix(2),
            st,
        };
        if oweRM >= 0.005 {
            r.set(k::oweRM, oweRM);
        }
        if oweUnits >= 0.005 {
            r.set(k::oweUnits, oweUnits);
        }
        // the delivery beside the goods, so the phone can say what is owed
        if !buy && t.get(k::delivery).n() > 0.0 {
            r.set(k::dv, js::fix(t.get(k::delivery).n(), 2));
        }
        let pr = t.get(k::product).or(|| defaultProd);
        if !pr.same(defaultProd) {
            r.set(k::pr, pr);
        }
        // THE ID AND THE ATTRIBUTION, so the phone can name a row and prefill an edit of it.
        // Neither is a cost and neither is a margin, so neither trips the leak rule the rest of this
        // shape obeys: a rid is opaque and an attribution is a code that is already on the roster the
        // payload ships anyway. THE NOTE IS STILL NOT HERE, and that is the one field the phone
        // editor cannot touch: the notes carry lot costs and margins in prose, and this app is
        // public by decision. That is a policy line, not a size one.
        if t.get(k::rid).t() {
            r.set(k::rid, t.get(k::rid));
        }
        // THE RAW FIGURES, WHERE THEY DIFFER FROM THE DERIVED ONES. r.cash is txPaid and
        // r.mv is txEffDeliv, which is right for READING a row (they are what the row has
        // actually settled) and wrong for EDITING one: a correction writes the raw cash and
        // deliveredQty fields, and on the thirteen rows carrying in-kind settlements the two
        // part company. The phone's editor prefilled the derived figure into a box that writes
        // the raw field, so retyping 100 over a shown 80 on a row whose raw cash was 0
        // would have set effective paid to 180. Emitted only where they differ, which is
        // what keeps this a few bytes rather than two fields on every row.
        if !dir.is(s!("B")) {
            if js::abs(js::n_or0(t.get(k::cash)) - paidRM.n()) > 0.005 {
                r.set(k::cashRaw, js::n_or0(t.get(k::cash)));
            }
            if js::abs(js::n_or0(t.get(k::deliveredQty)) - mv.n()) > 0.005 {
                r.set(k::delivRaw, js::n_or0(t.get(k::deliveredQty)));
            }
        }
        let at = attributionOf(t, if dir.is(s!("B")) { s!("supplier") } else { s!("customer") });
        if at.get(k::assoc).t() {
            r.set(k::r#as, at.get(k::assoc));
            r.set(k::st2, at.get(k::stream));
            if at.get(k::downstream).t() {
                r.set(k::dn, at.get(k::downstream));
            }
        }
        // EVERY REMAINING EDITABLE ATTRIBUTE, so the phone's editor can prefill a row rather
        // than offering a blank box for a field that already has a value. Emitted only when present,
        // which is why this costs 2 KB across 125 rows: most rows carry none of them.
        //
        // TWO ARE DELIBERATELY ABSENT AND MUST STAY ABSENT. `cost` is a per-unit cost, which is the
        // one figure the phone app's leak gate banned outright. `note` is prose that quotes lot costs and
        // margins in words, which is the same ban in a longer form. The phone therefore cannot edit
        // those two, and its sheet says so rather than leaving it a mystery: it will not offer to
        // replace a value it is not allowed to show you.
        for k in CORRECT_DATE.concat(&[*CORRECT_TEXT, *CORRECT_BOOL, list!["receivedQty", "settledRM", "settledKg", "rebate", "rebateKg", "goodwill"]]).iter() {
            // date is already `d`; note never travels
            if k.is(s!("date")) || k.is(s!("note")) {
                continue;
            }
            if !t.at(k).nil() && t.at(k) != FALSE {
                r.put(k, t.at(k));
            }
        }
        r
    })
}

pub fn openable(r: V) -> bool {
    !r.get(k::st).is(s!("done")) && !r.get(k::st).is(s!("canc"))
}

/// WHO THE ASSOCIATE IS, READ BACK OUT OF A ROW. An attribution is not stored the way it is
/// typed: a row has no assoc field and no stream field, and the book never carried either.
/// What it carries is the desk's translation of them, and the two streams translate
/// differently.
///
///   R2  the row books TO the associate. The counterparty field holds the associate, rev is
///       'R2', and the actual buyer is kept beside it as downstream. The buyer is not the
///       counterparty on that row and gets no statement from it.
///   R3  the row books to the BUYER as normal, and the introduction is credited beside it:
///       ref holds the associate, refKg the size.
///
/// So the associate has to be DERIVED from a row rather than read off a field, and clearing
/// an R2 has to put the buyer back from downstream or the counterparty is lost outright.
/// It lives here, in the engine, because several places need the same answer: the fold's
/// applyAmend, the desk's row editor and the phone payload below. A copy of their
/// own in any of them is exactly the drift this module exists to stop.
/// WHAT A CORRECTION MAY SET, grouped by how each field is checked. It lives in the engine
/// for the same reason attributionOf does, one line above: the drafter decides whether to
/// accept a correction and the fold's applyAmend alone applies it, and both
/// have to agree about which fields exist and what kind each one is. A table in two
/// places is a table that will differ.
///
/// NOT HERE, and excluded rather than forgotten: rid (identity), amend and mod (the trail),
/// rev/ref/refKg (derived from assoc + stream) and a purchase's status (derived from cash
/// against total). Everything a person typed is editable; nothing the desk computes is.
pub static CORRECT_NUM_POS: js::Table = js::Table::of(|| list!["qty"]);

/// rebate and goodwill are FLAGS, not amounts -- every row that carries either stores
/// it as true, never a figure, and the real redemption size lives in the neighbouring
/// rebateKg. Both sat here as numeric until an untouched Save on a rebate-settled phone row
/// queued a boolean coerced into a blank number box back out as null, silently clearing the
/// flag. Kept out of CORRECT_NUM_NN and into CORRECT_BOOL instead.
/// `delivery` is the amount of an order's total that is the delivery charge, typed per order. It is INSIDE the total, so nothing that reads what is owed or
/// paid changes; what changes is the rate, which is struck on the goods: txGoods below.
/// reward spent covering a lower margin on a sale he marks, units and the amount they cover at cost
pub static CORRECT_NUM_NN: js::Table = js::Table::of(|| {
    list![
        "total",
        "cash",
        "deliveredQty",
        "receivedQty",
        "cost",
        "settledRM",
        "settledKg",
        "rebateKg",
        "delivery",
        "freight", // the trip for a lot, typed per purchase, beside the total
        "coverUnits",
        "coverRM",
    ]
});

/// `expectedOn` is the day a purchase is expected, a lot's alone (correctionFaults refuses it on a sale, on a lot that would be
/// wholly received and before the order's day). It is KEPT after the lot lands, so on time reads off the dates (lotOnTime); no cost reader names it.
pub static CORRECT_DATE: js::Table = js::Table::of(|| list!["date", "agreedOn", "paidOn", "deliveredOn", "receivedOn", "cancelledOn", "expectedOn"]);

pub static CORRECT_BOOL: js::Table = js::Table::of(|| list!["unpriced", "cancelled", "pending", "inTransit", "defaulted", "rebate", "goodwill"]);
pub static CORRECT_CODE: js::Table = js::Table::of(|| list!["party", "assoc", "downstream"]);

/// handover says WHO MOVED THE GOODS, 'delivered' when he drove and 'collected' when
/// they came. Absent is not a third answer, it is NO answer: the share of orders delivered
/// is measured over the rows that say, so a row
/// that has not been asked has to be distinguishable from one that has. It rides in
/// CORRECT_TEXT because everything a text field does is what it needs, an empty box clearing
/// the key included; the only thing it adds is a closed list of values, which the drafter
/// checks and both editors render as a select rather than a box to mistype into.
pub static HANDOVER: js::Table = js::Table::of(|| list!["delivered", "collected"]);

/// `trip` joins, so a buyer's same-day rows entered apart can be made one
/// order, a Correction each; Counter Admin's These are one order is the only road that sets it (src/maker-inputs.js makerTripJoin),
/// and correctionFaults below holds it to the desk's own id on a sale.
pub static CORRECT_TEXT: js::Table = js::Table::of(|| list!["orderCode", "settle", "note", "handover", "trip"]);

pub static CORRECT_REQUIRED: js::Table = js::Table::of(|| list!["product", "party", "qty", "total"]);
pub static CORRECTABLE: js::Table =
    js::Table::of(|| list!["product", "stream"].concat(&[*CORRECT_NUM_POS, *CORRECT_NUM_NN, *CORRECT_DATE, *CORRECT_BOOL, *CORRECT_CODE, *CORRECT_TEXT]));

/// AN R2 ROW BOOKS TO THE ASSOCIATE'S BUCKET, SO THE ASSOCIATE IS WHOEVER OWNS THE CODE IT SITS ON.
/// A row filed on the plain code reads the same way, which is what lets a correction name
/// the associate unchanged and still move the row into the bucket. The downstream is read as stored:
/// an old row carrying its own bucket there is a leg a correction can clear.
pub fn attributionOf(row: V, partyKey: V) -> V {
    let pk = partyKey.or(|| if !row.get(k::supplier).nil() { s!("supplier") } else { s!("customer") });
    if row.get(k::rev).is(s!("R2")) {
        return obj! { assoc: ownerCode(row.at(pk)), stream: "R2", downstream: row.get(k::downstream).or(|| NULL) };
    }
    if row.get(k::r#ref).t() {
        return obj! { assoc: row.get(k::r#ref), stream: "R3", downstream: NULL };
    }
    obj! { assoc: NULL, stream: NULL, downstream: NULL }
}

/// ====== ONE RULER FOR WHETHER A CORRECTION IS LEGAL ======================
/// FOUR readers decide this and only two ever held a rule. The drafter refused at the gate,
/// tools/fold.mjs refused again in --plan with a rule of its own, applyAmend wrote whatever it
/// was handed, and the desk's ovAmend PREVIEWED whatever it was handed. So the row editor drew a
/// cancelled-and-delivered order as done, and the queue then refused the very edit the desk had
/// just shown the owner as applied. A desk and a fold that disagree about what an edit does is two
/// books. The cross-field refusals live here now and every caller reads them from one place (three since the desk's ovAmend
/// went).
/// WHAT STAYS WITH THE DRAFTER: the per-field type and roster checks. It is the only reader taking
/// untyped input off the wire; the other three are handed values the drafter has already typed.
/// ====== THE SAME MONEY BY TWO ROADS =========================================
/// A payment against the account and cash at the counter on the same order can both be drafted on
/// the row at 0 paid, each saying it settles it: cash then reads 420 on 210, Completed, the second
/// 210 nowhere. This refuses a payment
/// the drafter MEASURED BEFORE OTHER MONEY REACHED ITS ROW, which would now take the row past what it
/// owes. `drafted` is the row's paid figure the draft was measured on (the drafted row's `cash`, which
/// is ledgerRow's txPaid or poCash). A payment drafted on the row as it stands, flagged past what it
/// owes and approved, is his decision and folds; with no `drafted` (a hand-written
/// batch) it measures nothing. A ceiling, not a reader of what is owed: txAdvance stays that. A sale
/// owes the goods and the delivery less what was paid, cash and in kind; a lot owes its total less
/// poCash, a pending lot having paid nothing; an unpriced row has no figure to be past. ONE RULE, read
/// by the fold's plan on the row as its batch leaves it and by applyAmend.
pub fn payFault(row: V, cash: f64, isSale: V, drafted: V) -> V {
    let c: f64 = js::or0(cash);
    if !(c > 0.009) || !row.t() || row.get(k::unpriced).t() || drafted.nil() || !drafted.n().is_finite() {
        return EMPTY;
    }
    let paid = if isSale.t() { txPaid(row) } else { V::num(poCash(row)) };
    let owed: f64 = if isSale.t() { txOwed(row) } else { row.get(k::total).n0() };
    let since: f64 = js::fix(paid.n() - drafted.n(), 2);
    if !(since > 0.009) || js::add(paid, c).n() <= owed + 0.009 {
        return EMPTY;
    }
    cat![
        since,
        " reached this row after the payment was measured (",
        js::fix(drafted.n(), 2),
        " paid then, ",
        paid.fix(2),
        " now), so ",
        js::fix(c, 2),
        " more would take it ",
        js::fix(js::add(paid, c).n() - owed, 2),
        " past the ",
        js::fix(owed, 2),
        " it owes: the same money booked by two roads is a judgement, left for a person",
    ]
}

pub fn correctionFaults(row: V, fields: V, isSale: V) -> V {
    js::tidy(|| {
        let f = fields.or(|| obj! {});
        let out = list![];
        let partyKey = if isSale.t() { s!("customer") } else { s!("supplier") };
        let at = attributionOf(row, partyKey);
        let now = objects::merge(&[
            row,
            obj! {
                party: if at.get(k::stream).is(s!("R2")) { at.get(k::downstream).or(|| NULL) } else { row.at(partyKey).or(|| NULL) },
                assoc: at.get(k::assoc),
                stream: at.get(k::stream),
                downstream: at.get(k::downstream),
            },
        ]);
        let after = objects::merge(&[now]);
        f.keys().for_each(&|k, _| {
            if f.at(k).is_undef() {
                return;
            }
            if f.at(k).is_null() {
                after.delete(k.key());
            } else {
                after.put(k, f.at(k));
            }
        });
        // THE CONTRADICTION, MEASURED WITH THE FLAG STRIPPED. poRecvUnits and txEffDeliv both answer
        // nothing for a cancelled row, which is right, and the question here is what the row CARRIES
        // regardless of the flag this correction is setting. Measuring the flag's own effect silently
        // disarms the gate.
        let bare = objects::merge(&[after]);
        bare.delete(k::cancelled);
        let moved = if isSale.t() { txEffDeliv(bare) } else { poRecvUnits(bare) };
        if after.get(k::cancelled) == TRUE && moved.n() > 0.009 {
            out.push(cat![
                "the corrected row would be cancelled AND carry ",
                moved,
                " unit already moved, which contradicts itself: restate qty by Modification for what moved, then cancel the remainder",
            ]);
        }
        // A CANCELLED-ON DATE NEEDS A CANCELLATION, AND CANNOT PRECEDE THE ORDER. cancelledOn is
        // a correctable date and nothing here read it: a Correction could stamp one on a row that
        // is not cancelled, or revive a cancelled row and leave the date behind, or date the
        // cancellation before the order was agreed. refundOnCancel dates the refund from it and the
        // statement prints it, so the row has to carry it consistently or not at all.
        // a trip is the desk's own id, and only a sale rides one
        if !f.get(k::trip).nil() && (!isSale.t() || !regex::test(TRIP_RE, "", f.get(k::trip).text())) {
            out.push(cat!["a trip is the desk's own id on a sale, never ", f.get(k::trip)]);
        }
        // THE EXPECTED DAY IS A LOT'S, SET WHILE IT IS STILL TO ARRIVE. A sale never carries one. A day is set or changed only on a lot that, as the correction
        // leaves it, is not wholly received (a landed lot is never given a day ahead of it), and never before the order's day. Clearing one is always allowed,
        // and a day the row already carries is no change, so a lot that has landed keeps its day through every other correction.
        if !f.get(k::expectedOn).is_undef() && isSale.t() {
            out.push(s!("an expected day is a lot's, never a sale's"));
        } else if !isSale.t() {
            let setting: bool = !f.get(k::expectedOn).is_undef() && !f.get(k::expectedOn).is_null() && !f.get(k::expectedOn).same(row.get(k::expectedOn));
            if setting {
                if after.get(k::qty).n() > 0.0 && poRecvUnits(bare).n() >= after.get(k::qty).n() - 0.0001 {
                    out.push(s!("the lot would be wholly received, so it has no expected day to set: an expected day is for a lot still to arrive"));
                }
                // a lot the correction leaves cancelled or never delivered will not arrive, and the wholly-received test above strips the cancelled flag and
                // sees a defaulted lot as nothing received
                if after.get(k::cancelled) == TRUE {
                    out.push(s!("the lot would be cancelled, so it has no expected day to set: an expected day is for a lot still to arrive"));
                }
                if after.get(k::defaulted) == TRUE {
                    out.push(s!("the lot would be never delivered, so it has no expected day to set: an expected day is for a lot still to arrive"));
                }
            }
            // the day the corrected row carries, set now or kept, is never before the order's day, so a correction moving the order's day past a day already
            // there is refused as one setting a day before it is
            if (setting || !f.get(k::date).is_undef())
                && after.get(k::expectedOn).t()
                && after.get(k::date).t()
                && after.get(k::expectedOn).text().lt(after.get(k::date).text())
            {
                out.push(cat!["the expected day, ", after.get(k::expectedOn), ", is before the order's day, ", after.get(k::date)]);
            }
        }
        if after.get(k::cancelledOn).t() && after.get(k::cancelled) != TRUE {
            out.push(cat![
                "the corrected row would carry a cancelled-on date of ",
                after.get(k::cancelledOn),
                " without being cancelled: clear the date, or cancel the row with it",
            ]);
        }
        if after.get(k::cancelled) == TRUE && after.get(k::cancelledOn).t() && after.get(k::date).t() && after.get(k::cancelledOn).lt(after.get(k::date)) {
            out.push(cat!["the corrected row would be cancelled on ", after.get(k::cancelledOn), ", before it was agreed on ", after.get(k::date)]);
        }
        // A DEFAULT IS AN ORDER WITH GOODS OUT AND MONEY OWED: a sale in Advance can be moved to
        // Default from the editor, and the Defaulted tick follows the same rule on both sides:
        // a sale that has handed nothing over is cancelled, not defaulted; a sale paid in full has
        // nothing to default on; a lot that has received its salt cannot be defaulted on. It fires on
        // a correction that SETS the flag, not on a row that already carries it, or a note edit on a
        // defaulted lot would be refused. Measured with the flag stripped, as the
        // cancellation rule above is: a defaulted lot answers nothing received by design, so measuring
        // it with the flag on would pass every lot. A
        // defaulted lot may still be cancelled.
        if f.get(k::defaulted) == TRUE {
            let bareD = objects::merge(&[after]);
            bareD.delete(k::defaulted);
            if isSale.t() {
                if txEffDeliv(bareD).n() <= 0.009 {
                    out.push(s!("a sale nothing has been handed over on cannot default: cancel it instead"));
                } else if !after.get(k::unpriced).t() && txPaid(bareD).n() >= txOwed(bareD) - 0.009 {
                    // paid in full is the goods AND the delivery (txOwed), as txStat and txAdvance have read it. On the
                    // goods alone a delivered order whose charge was never paid read as paid in full, so the amount it still owed could not be
                    // written off: txAdvance said money owed and this line said nothing to default on.
                    out.push(s!("a sale paid in full has nothing to default on"));
                }
            } else {
                let rcv = poRecvUnits(bareD);
                if rcv.n() > 0.009 {
                    out.push(cat!["a lot that has received ", rcv, " unit cannot be defaulted on"]);
                }
            }
        }
        // AN UNDATED ROW READS AS PENDING EVERYWHERE, which a row with movement is not. Measured on the
        // row as it stands, and only when the row actually HAS a date to clear.
        if f.get(k::date).is_null() && row.get(k::date).t() {
            let eff: f64 = if isSale.t() { txPaid(row).n() } else { poCash(row) };
            let mvd: f64 = if isSale.t() { txEffDeliv(row).n() } else { poRecvUnits(row).n() };
            if eff > 0.005 || mvd > 0.005 {
                out.push(s!("the date cannot be cleared: money or stock has moved against this row, and an undated row reads as pending, which a row with movement is not"));
            }
        }
        // AN ATTRIBUTION IS THREE FIELDS THAT ONLY MEAN ANYTHING TOGETHER: R2 books the row to the
        // associate with the buyer behind it, R3 leaves the buyer on the row and credits the
        // introduction. One leg without the others is how a downsell reaches a bucket owed by nobody.
        // READ THE LEGS THE WAY THE WRITER WRITES THEM. The fold's applyAmend takes `no associate`
        // to mean no attribution at all: it deletes rev, ref, refKg and
        // downstream outright. So a stream left over on the BEFORE state of a row whose associate is
        // being cleared is not a contradiction, it is a leg about to be deleted. The drafter's
        // wording, lifted literally, refuses every attribution clear (`clearing an attribution applies`
        // in the fold's suite). What the rule is actually for is a leg being ASSERTED with nobody to
        // credit.
        let askd = move |k: V| -> bool { f.has(k.key()) && !f.at(k).is_undef() };
        let effAssoc = if askd(s!("assoc")) { f.get(k::assoc) } else { now.get(k::assoc) };
        let effStream = if askd(s!("stream")) {
            f.get(k::stream)
        } else if effAssoc.t() {
            now.get(k::stream)
        } else {
            NULL
        };
        if effAssoc.t() && !effStream.t() {
            out.push(s!("an associate needs a stream, R2 or R3, to say how the credit reaches them"));
        }
        if !effAssoc.t() && (askd(s!("stream")) && f.get(k::stream).t() || askd(s!("downstream")) && f.get(k::downstream).t()) {
            out.push(s!("a stream or a downstream without an associate credits nobody"));
        }
        out
    })
}

/// ====== A CANCELLED ORDER THAT WAS PAID FOR IS A PAYABLE =====================
/// It is recorded exactly like an overpayment, cash to be returned to the customer as soon as
/// possible. customerRefunds IS that mechanism, so this writes the same shape rather than
/// inventing a second one: {party, amount, since, note}, with paidOn absent until the money
/// actually goes back. Six readers already understand it and none of them changes: refundsOut,
/// the cash-flow walk, the Order book's open-refunds list, the forecast's day-0 cash out, the
/// action list, and the statement's own stmtRefunds. Writing the row is what makes the payable
/// appear in all six.
/// THE AMOUNT IS txPaid, NOT row.cash, because what the customer put in is cash plus anything
/// settled in kind, and txStat reads it that way. The note records the split when
/// there is one, since returning a set-off is not the same act as handing back notes.
/// IT IS IDEMPOTENT ON PURPOSE. The desk rebuilds its overlay on every recompute and the fold can
/// be re-run, so a second call for the same row must add nothing. rid names the row; where a row
/// predates rids, party, amount and since together do.
/// THE CALLER OWNS THE LIST. The fold passes book.customerRefunds and the desk passes its own
/// array, which is why this takes a list rather than reaching for one.
pub fn refundOnCancel(list: V, row: V, date: V) -> V {
    js::tidy(|| {
        if !list.t() || !row.t() || !row.get(k::cancelled).t() {
            return NULL;
        }
        // THE THRESHOLD TESTS THE MONEY, NOT THE ROUNDED FIGURE. Rounding first turns 0.005 into
        // 0.01, which then clears 0.009 and books a one-cent payable out of a rounding crumb. Read the
        // raw value, decide, then round for storage.
        let raw: f64 = txPaid(row).n();
        if !(raw > 0.009) {
            return NULL;
        }
        let amt: f64 = js::fix(raw, 2);
        let party = row.get(k::customer).or(|| NULL);
        if !party.t() {
            return NULL;
        }
        let since = date.or(|| row.get(k::cancelledOn)).or(|| row.get(k::date)).or(|| NULL);
        let has: bool = list.some(&|r, _| {
            r.t()
                && (row.get(k::rid).t() && r.get(k::rid).same(row.get(k::rid))
                    || r.get(k::party).same(party) && js::abs(r.get(k::amount).n0() - amt) < 0.011 && r.get(k::since).or(|| NULL).same(since))
        });
        if has {
            return NULL;
        }
        let inKind: f64 = js::fix(js::n_or0(row.get(k::settledRM)), 2);
        let rec = obj! {
            party,
            amount: amt,
            since,
            note: cat![
                "cancelled order",
                if row.get(k::rid).t() { cat![" ", row.get(k::rid)] } else { EMPTY },
                ": ",
                amt,
                " payable back to the customer",
                if inKind > 0.009 { cat![", of which ", inKind, " was settled in kind"] } else { EMPTY },
                ".",
            ],
        };
        if row.get(k::rid).t() {
            rec.set(k::rid, row.get(k::rid));
        }
        list.push(rec);
        rec
    })
}

/// ====== A ROW PAID PAST WHAT IT COMES TO IS THE SAME PAYABLE =============
/// A close at what was handed over, or an amendment of an agreed order, can take a row under what
/// the customer has paid, and nothing booked the difference: the desk held such a close under
/// Approve and refused such an amendment, "the book carries no refund for that". It carries one
/// now, in the shape above, so the same six readers show it and the money he holds is Now from the
/// day it is raised. IT ASKS THE ROW WHAT IT IS, as refundOnCancel does: what was paid less what
/// the row comes to (nothing, on a cancelled row), less every refund already raised on the rid,
/// open or paid, so a second lowering raises only the further difference, a cancellation after a
/// partial refund raises the rest, and a re-run adds nothing. An unpriced row comes to nothing yet
/// and books none; a row with no rid is refundOnCancel's and the hand's.
pub fn refundOnOverpay(list: V, row: V, date: V) -> V {
    js::tidy(|| {
        if !list.t() || !row.t() || !row.get(k::rid).t() || row.get(k::unpriced).t() {
            return NULL;
        }
        let party = row.get(k::customer).or(|| NULL);
        if !party.t() {
            return NULL;
        }
        let paid: f64 = txPaid(row).n();
        let owed: f64 = if row.get(k::cancelled).t() { 0.0 } else { txOwed(row) };
        let had: f64 = list.sum(&|a, r, _| a + (if r.t() && r.get(k::rid).same(row.get(k::rid)) { r.get(k::amount).n0() } else { 0.0 }), 0.0);
        let raw: f64 = paid - owed - had;
        if !(raw > 0.009) {
            return NULL;
        }
        let amt: f64 = js::fix(raw, 2);
        let rec = obj! {
            party,
            rid: row.get(k::rid),
            amount: amt,
            since: date.or(|| row.get(k::date)).or(|| NULL),
            note: cat![
                if row.get(k::cancelled).t() { s!("cancelled order ") } else { s!("order ") },
                row.get(k::rid),
                " paid ",
                js::fix(paid, 2),
                " against ",
                js::fix(owed, 2),
                " it comes to: ",
                amt,
                " payable back to the customer.",
            ],
        };
        list.push(rec);
        rec
    })
}

/// A REFUND THE BOOK NO LONGER OWES IS FLAGGED, NEVER WITHDRAWN (owner). A later correction can take the
/// cash on a row down, or the row up, until what it was paid past is less than the refunds the rid carries. This answers
/// how much of the OPEN ones (no paidOn) that is, 0 when none; the fold and the desk's overlay say it in a note, and he
/// removes the row in ledger/book.json by hand. It writes nothing.
/// AND A REFUND SET OFF AS CREDIT whose row was later paid less: the credit was given and is
/// no longer owed, so it is flagged with the open ones, never withdrawn. One paid out in cash is the hand's, as before.
pub fn refundStale(list: V, row: V) -> f64 {
    let _r = js::Region::new();
    if !list.t() || !row.t() || !row.get(k::rid).t() || row.get(k::unpriced).t() {
        return 0.0;
    }
    let paid: f64 = txPaid(row).n();
    let owed: f64 = if row.get(k::cancelled).t() { 0.0 } else { txOwed(row) };
    let mut had: f64 = 0.0;
    let mut open: f64 = 0.0;
    for r in list.iter() {
        if r.t() && r.get(k::rid).same(row.get(k::rid)) {
            let a: f64 = r.get(k::amount).n0();
            had += a;
            if !r.get(k::paidOn).t() || r.get(k::setOff).t() {
                open += a;
            }
        }
    }
    let x: f64 = js::min(open, had - (paid - owed));
    if x > 0.009 {
        js::fix(x, 2)
    } else {
        0.0
    }
}

/// A REFUND IS NEVER THE BOOK'S MONEY. What a book received on a row is its cash
/// less every refund raised on its rid, open, paid out or set off as credit, so s296's 480 reads 455 on salt and the 25 counts once,
/// on the order it pays. Money received by book, the product summary, the P&L and the Collected cells read it; cash flow is the till and keeps
/// raw cash, the refunds going out in refPaid (the s190 and s191 precedent). Never under nought: a cancelled row's refund may carry what was
/// settled in kind, which was never cash.
pub fn bookCash(row: V, refunds: V) -> f64 {
    let _r = js::Region::new();
    let c: f64 = js::or0(js::n_and(row, || row.get(k::cash).n()));
    if !row.t() || !row.get(k::rid).t() || !refunds.is_arr() || !refunds.get(k::length).t() {
        return c;
    }
    let r: f64 = refunds.sum(&|a, x, _| a + (if x.t() && x.get(k::rid).same(row.get(k::rid)) { x.get(k::amount).n0() } else { 0.0 }), 0.0);
    if r > 0.004 {
        js::max(0.0, js::fix(c - r, 2))
    } else {
        c
    }
}

/// ====== A REFUND BECOMES THEIR CREDIT ======================================
/// Every open refund of theirs (customerRefunds with no paidOn), on their own code or their -R bucket, overpays and cancelled orders alike, is
/// their credit; it comes off their next order at his Accept, booked on its row as cash already paid (`credit` on the row says how much of the
/// cash it is), and the order keeps its true price. creditOf is what is left to spend: the open refunds less the credit every unfolded Accept
/// already carries (`onWay`, the Worker's read of the drafts on their way and the queue, a rejected one released). A bucket spends none: an
/// associate's refunds pay their own orders only. The figure is never under nought.
pub fn creditOf(refunds: V, party: V, onWay: V) -> f64 {
    let _r = js::Region::new();
    if !party.t() || isBucket(party) {
        return 0.0;
    }
    let owner = ownerCode(party);
    let open: f64 = refunds.or(|| list![]).sum(
        &|a, r, _| {
            a + (if r.t() && !r.get(k::paidOn).t() && ownsCode(owner, r.get(k::party)) && r.get(k::amount).n() > 0.0 { r.get(k::amount).n() } else { 0.0 })
        },
        0.0,
    );
    let way: f64 = onWay
        .or(|| list![])
        .sum(&|a, e, _| a + (if e.t() && ownsCode(owner, e.get(k::party)) && e.get(k::credit).n() > 0.0 { e.get(k::credit).n() } else { 0.0 }), 0.0);
    js::max(0.0, js::fix(open - way, 2))
}

/// THE FOLD CLOSES WHAT IS SPENT: the open refunds of the row's party (their own code and bucket), oldest first by `since` then by place, up to
/// the row's credit. One used whole takes paidOn, the row's day, and setOff, the row's rid. One used in part is SPLIT: the used part a copy beside
/// it, closed and marked, and the rest left open, both keeping the rid, so refundOnOverpay's measure of what the rid carries never moves and the
/// fold never raises the remainder again. What is already set off on this row counts first, so a replay changes nothing. Returns the parts spent
/// and what no open refund covered (`short`), which the fold says; null when the row spends none. The caller owns the list.
pub fn setOffCredit(list: V, row: V, date: V) -> V {
    js::tidy(|| {
        let credit: f64 = js::or0(js::n_and(row, || row.get(k::credit).n()));
        if !list.t() || !row.t() || !row.get(k::rid).t() || !(credit > 0.004) {
            return NULL;
        }
        let owner = ownerCode(row.get(k::customer));
        let done: f64 = list.sum(&|a, r, _| a + (if r.t() && r.get(k::setOff).same(row.get(k::rid)) { r.get(k::amount).n0() } else { 0.0 }), 0.0);
        let mut left: f64 = js::fix(credit - done, 2);
        let spent = list![];
        if !(left > 0.004) {
            return obj! { spent, short: 0.0, replay: done > 0.004 };
        }
        let day = date.or(|| row.get(k::date)).or(|| NULL);
        // never closed undated: an undated paidOn would leave it spendable (Fable)
        if !day.t() {
            return obj! { spent, short: left, replay: FALSE, undated: TRUE };
        }
        let open = list
            .map(&|r, i| obj! { r, i })
            .filter(&|x, _| {
                x.get(k::r).t() && !x.get(k::r).get(k::paidOn).t() && ownsCode(owner, x.get(k::r).get(k::party)) && x.get(k::r).get(k::amount).n() > 0.004
            })
            .sort(&|a, b| {
                let p = a.get(k::r).get(k::since).or(|| EMPTY).text();
                let q = b.get(k::r).get(k::since).or(|| EMPTY).text();
                if p.lt(q) {
                    -1.0
                } else if p.gt(q) {
                    1.0
                } else {
                    a.get(k::i).n() - b.get(k::i).n()
                }
            });
        for one in open.iter() {
            let r = js::must(one, k::r).get(k::r);
            if !(left > 0.004) {
                break;
            }
            let a: f64 = r.get(k::amount).n();
            if a <= left + 0.004 {
                r.set(k::paidOn, day);
                r.set(k::setOff, row.get(k::rid));
                r.set(
                    k::note,
                    cat![
                        r.get(k::note).or(|| EMPTY).text().trim(),
                        if r.get(k::note).t() { s!(" ") } else { EMPTY },
                        "Set off as credit on ",
                        row.get(k::rid),
                        " on ",
                        day,
                        ".",
                    ],
                );
                spent.push(obj! { rid: r.get(k::rid).or(|| NULL), amount: js::fix(a, 2), whole: TRUE });
                left = js::fix(left - a, 2);
            } else {
                let used: f64 = js::fix(left, 2);
                let rest: f64 = js::fix(a - used, 2);
                let part = objects::merge(&[
                    r,
                    obj! {
                        amount: used,
                        paidOn: day,
                        setOff: row.get(k::rid),
                        note: cat![
                            used,
                            " of the refund",
                            if r.get(k::rid).t() { cat![" on ", r.get(k::rid)] } else { EMPTY },
                            " raised ",
                            r.get(k::since).or(|| s!("undated")),
                            ", set off as credit on ",
                            row.get(k::rid),
                            " on ",
                            day,
                            "; ",
                            rest,
                            " of it stays open.",
                        ],
                    },
                ]);
                r.set(k::amount, rest);
                arrays::splice(list.on(k::splice), list.index_of(r) + 1.0, 0.0, &[part]);
                spent.push(obj! { rid: r.get(k::rid).or(|| NULL), amount: used, whole: FALSE });
                left = 0.0;
            }
        }
        obj! { spent, short: if left > 0.004 { V::num(js::fix(left, 2)) } else { val!(0.0) }, replay: FALSE }
    })
}

/// ====== PLAN 4, EASY REVERT (the newest move only, and a site order's customer told by a banner) ======
/// A ROW'S MOVES are the steps of its trail booked after the row itself (step 0 is the row as booked): a payment or a handover, which a
/// Fulfilment carries, and a Correction, which since this version says what it replaced (`was`). An undo is itself a Correction, whose step
/// names the step it undoes (`undoes`) and marks that step `undone`, which every reader of the trail then passes over; neither is a move.
/// undoOf reads the NEWEST move and nothing else, so undos peel back in order, and says what undoing it sets, as the absolute figures a
/// Correction carries: the drafter, the fold and Counter Admin's sheet each call it, and the fold refuses an undo whose figures differ.
/// A payment: cash less it, and paidOn cleared once what remains is under what is owed. A handover: deliveredQty less its units, and
/// deliveredOn and handover cleared at none. A Correction: the figures it replaced, read off its own step, and only cash, payment and
/// handover dates, units, the order's terms and its cost; a payment in kind, a party, a trip or anything else is undone by hand, as is a
/// step of a kind no undo reads (a Modification, a Cancellation, a link). A price is never written by an undo but a Correction's own
/// `was`. A cancelled or defaulted row is undone by hand.
pub static UNDO_FIELDS: js::Table =
    js::Table::of(|| list!["cash", "paidOn", "deliveredQty", "deliveredOn", "handover", "qty", "total", "delivery", "cost", "unpriced"]);

pub fn rowMoves(row: V) -> V {
    js::tidy(|| {
        let am = row.and(|| row.get(k::amend)).or(|| list![]);
        let out = list![];
        am.for_each_placed(&|a, i| {
            if !js::t(i) || !a.t() || !a.get(k::undoes).nil() {
                return;
            }
            let c: f64 = a.get(k::cash).n0();
            let k: f64 = a.get(k::kg).n0();
            out.push(obj! {
                i,
                date: a.get(k::date).or(|| NULL),
                kind: a.get(k::kind),
                cash: if c > 0.009 { V::num(js::fix(c, 2)) } else { val!(0.0) },
                kg: if js::abs(k) > 0.0009 { V::num(js::fix(k, 4)) } else { val!(0.0) },
                was: if a.get(k::was).t() && a.get(k::was).is_object() { objects::merge(&[a.get(k::was)]) } else { NULL },
                undone: a.get(k::undone).t(),
            });
        });
        out
    })
}

pub fn undoOf(row: V, i: V) -> V {
    js::tidy(|| {
        if !row.t() {
            return obj! { fault: "there is no such row" };
        }
        if row.get(k::cancelled).t() {
            return obj! { fault: "a cancelled row is undone by hand" };
        }
        if row.get(k::defaulted).t() {
            return obj! { fault: "a defaulted row is undone by hand" };
        }
        let live = rowMoves(row).filter(&|m, _| !m.get(k::undone).t());
        let m = live.nth(live.len() - 1.0);
        if !m.t() {
            return obj! { fault: "nothing has been booked on this row since it was entered" };
        }
        if !i.nil() && !i.same(m.get(k::i)) {
            return obj! { fault: "only the newest move on a row is undone, and that is no longer the move asked for" };
        }
        let f = obj! {};
        let r4 = move |v: f64| -> f64 { js::fix(v, 4) };
        let mut kind = UNDEF;
        if m.get(k::kind).is(s!("Fulfilment")) {
            if m.get(k::cash).t() {
                if row.get(k::cash).n0() < m.get(k::cash).n() - 0.009 {
                    return obj! { i: m.get(k::i), r#move: m, fault: "the row no longer holds that payment" };
                }
                f.set(k::cash, js::fix(row.get(k::cash).n0() - m.get(k::cash).n(), 2));
            }
            if m.get(k::kg).n() > 0.0 {
                if row.get(k::deliveredQty).n0() < m.get(k::kg).n() - 0.0009 {
                    return obj! { i: m.get(k::i), r#move: m, fault: "the row no longer holds that handover" };
                }
                f.set(k::deliveredQty, js::max(0.0, r4(row.get(k::deliveredQty).n0() - m.get(k::kg).n())));
                if f.get(k::deliveredQty).n() <= 0.0009 {
                    if row.get(k::deliveredOn).t() {
                        f.set(k::deliveredOn, NULL);
                    }
                    if row.get(k::handover).t() {
                        f.set(k::handover, NULL);
                    }
                }
            }
            if !js::t(f.keys().len()) {
                return obj! { i: m.get(k::i), r#move: m, fault: "that step moved nothing" };
            }
            if !f.get(k::cash).nil() && row.get(k::paidOn).t() && txPaid(objects::merge(&[row, f])).n() < txOwed(row) - 0.009 {
                f.set(k::paidOn, NULL);
            }
            kind = if m.get(k::cash).t() && m.get(k::kg).n() > 0.0 {
                s!("payhand")
            } else if m.get(k::cash).t() {
                s!("pay")
            } else {
                s!("hand")
            };
        } else if m.get(k::kind).is(s!("Correction")) && m.get(k::was).t() {
            let keys = m.get(k::was).keys();
            if !js::t(keys.len()) || keys.some(&|k, _| !UNDO_FIELDS.includes(k)) {
                return obj! { i: m.get(k::i), r#move: m, fault: "that change is undone by hand" };
            }
            keys.for_each(&|k, _| {
                f.put(k, if m.get(k::was).at(k).is_undef() { NULL } else { m.get(k::was).at(k) });
            });
            kind = if keys.some(&|k, _| list!["qty", "total", "delivery"].includes(k)) {
                s!("terms")
            } else if keys.some(&|k, _| list!["deliveredQty", "deliveredOn", "handover"].includes(k)) {
                if keys.includes(s!("cash")) {
                    s!("payhand")
                } else {
                    s!("hand")
                }
            } else if keys.some(&|k, _| list!["cash", "paidOn"].includes(k)) {
                s!("pay")
            } else {
                s!("change")
            };
        } else {
            return obj! {
                i: m.get(k::i),
                r#move: m,
                fault: if m.get(k::kind).is(s!("Correction")) {
                    s!("that change was booked before a change said what it replaced, so it is undone by hand")
                } else {
                    cat!["a ", m.get(k::kind).or(|| s!("step")).text().lower(), " is undone by hand"]
                },
            };
        }
        obj! { i: m.get(k::i), r#move: m, kind, fields: f }
    })
}

/// the figures an undo carries are those undoOf gives, field for field, a figure to the ten-thousandth; a field cleared is null either way
pub fn undoSame(a: V, b: V) -> bool {
    let _r = js::Region::new();
    let ka = a.or(|| obj! {}).keys().sort_text();
    let kb = b.or(|| obj! {}).keys().sort_text();
    if !ka.join(UNDEF).same(kb.join(UNDEF)) {
        return false;
    }
    ka.every(&|k, _| {
        let x = a.at(k);
        let y = b.at(k);
        if x.nil() || y.nil() {
            return x.nil() && y.nil();
        }
        if x.is_num() && y.is_num() {
            js::abs(x.n() - y.n()) < 0.00005
        } else {
            x.same(y)
        }
    })
}

/// the key an amendment names a row by, shared with the phone and the drafter
/// THE ORDER KEY IS WHAT THE CUSTOMER AGREED TO PAY, goods and carriage together, and it must stay
/// so: a site order names a row by this to the character, written onto a LIVE order at
/// acknowledgement, so a key that moves would orphan every order in flight. It is also what
/// stops a collision: on the goods alone, two orders of one party on one day can share a key.
/// AND IT NAMES THE PRODUCT, ON EVERY BOOK BUT SALT. A salt sale and a candy sale to one party on one
/// day for one figure were one key (s190 and s191), and two lines of one order sheet acknowledged together would be too:
/// findRow refuses a key that names two rows, so every later stage of both would stick. Salt's keys predate products, and
/// a salt row carries no product while an order or an entry names salt, so salt takes no tail whether or not it is named:
/// every salt key, on the book and on a live order, is what it was to the character, and any other product's key is that
/// and `|product`. KEY_PLAIN is the one product this engine names, for this alone; a new book needs nothing here.
/// keyTail is the one place the tail is spelt; ovRekey gives a key written before V4a its tail and changes nothing else.
pub const KEY_PLAIN: V = s!("salt");

pub fn keyTail(product: V) -> V {
    if product.t() && !product.is(KEY_PLAIN) {
        cat!["|", product]
    } else {
        EMPTY
    }
}

pub fn ovKey(t: V) -> V {
    cat![t.get(k::customer).or(|| t.get(k::supplier)), "|", t.get(k::date), "|", t.get(k::total).n0() + t.get(k::delivery).n0(), keyTail(t.get(k::product))]
}

pub fn ovRekey(key: V, product: V) -> V {
    if key.is_text() && key.split(s!("|")).len() == 3.0 {
        cat![key, keyTail(product)]
    } else {
        key
    }
}

/// ====== WHICH Add ID KIND APPOINTS AN ASSOCIATE, AND WHICH STREAM IT IS FOR ========
/// THREE READERS AND THEY HAVE TO AGREE, which is the same reason CORRECTABLE sits here:
/// the drafter decides whether to accept the entry, the fold applies it, and the Add ID pane
/// previews what the tap will do. A table in three places is a table that will differ.
///
/// THE VALUE IS THE STREAM an appointment starts on. The other kinds -- customer, downstream,
/// bucket, supplier -- register a code and confer no standing, which is why they are absent rather
/// than listed as false.
/// EVERY APPOINTMENT MINTS THE <CODE>-R ACCOUNT, whichever stream it
/// starts on. An associate's own buying and their buying to sell on are one stream for the reward,
/// and any associate may resell, so a referrer is appointed with one too. appointBucket
/// below is the one answer the preview, the drafter and the fold all read.
pub static ADDID_APPOINTS: js::Table = js::Table::of(|| obj! { reseller: "R2", referral: "R3" });

/// ====== THE BUCKET IS NOT ITS OWN PERSON ==========================
/// An associate's <CODE>-R account holds the salt they buy to sell on. It is theirs: on their
/// statement, their price list and the rate the order card calls usual, the code and the bucket
/// read as one account, and the bucket has no statement, username or record of its own. One rule,
/// stated here, because the statements tool, the price list and the desk all have to agree on it.
pub const BUCKET_SFX: V = s!("-R");

pub fn isBucket(code: V) -> bool {
    let _r = js::Region::new();
    code.is_text() && code.get(k::length).n() > text::length(BUCKET_SFX) && code.on(k::slice).slice(-text::length(BUCKET_SFX), f64::INFINITY).is(BUCKET_SFX)
}

pub fn ownerCode(code: V) -> V {
    if isBucket(code) {
        code.on(k::slice).slice(0.0, -text::length(BUCKET_SFX))
    } else {
        code
    }
}

pub fn ownsCode(party: V, code: V) -> bool {
    party.t() && (code.same(party) || js::is_cat(code, &[party, BUCKET_SFX]))
}

/// V5b2: WHAT A PARTY OWES AT ONCE, across every book, their bucket included: each row's goods
/// and delivery less what is paid. A gift, a write-off or a cancelled row owes nothing; everything else counts until it is
/// paid, an order paid in advance included, and so does an agreed row dated ahead (a pending order). A row with no
/// figure counts nought. Against RULES.creditCeilingRM it decides an order paid in advance.
/// WHAT AN ACCOUNT STANDS AT, BY THE STATEMENT'S OWN ROW RULE (tools/make_statements.mjs
/// stmtRows and accountTotals), so Salt Admin's card reads it live off the Book. partyOwedRM is not it: it counts an agreed order, the statement never does.
/// A row: owed is goods and delivery less cash and settled in kind, over 0.01, nought for an agreed, cancelled, gift or written-off row; goods to hand
/// over is units less handed over and settled in kind, to four places, not for an agreed or cancelled row (a gift or a write-off still counts); agreed is
/// the goods total of an agreed row, a gift nought. The account: the code and its -R bucket, an agreed row whatever its date, any other dated after to left
/// out (an undated row kept). The statement builder does not call this; a parity check pins the two equal on every book.
pub fn standingRow(s: V) -> V {
    let st = txStat(s).get(k::order);
    let paid: f64 = js::n_or0(s.get(k::cash));
    let kind: f64 = js::n_or0(s.get(k::settledRM));
    let bal: f64 = js::fix(txOwed(s) - paid - kind, 2);
    let owed: f64 = if s.get(k::defaulted).t() { 0.0 } else { bal };
    let gift: bool = s.get(k::goodwill).t() || s.get(k::rebate).t() && paid <= 0.009 && owed <= 0.009;
    let pending: bool = st.is(s!("Pending"));
    let cancelled: bool = st.is(s!("Cancelled"));
    let toGet: f64 = js::fix(s.get(k::qty).n() - js::n_or0(s.get(k::deliveredQty)) - js::n_or0(s.get(k::settledKg)), 4);
    obj! {
        owed: if pending || cancelled || gift {
            val!(0.0)
        } else if owed > 0.009 {
            V::num(owed)
        } else {
            val!(0.0)
        },
        toGet: if !pending && !cancelled && toGet > 0.0 { V::num(toGet) } else { val!(0.0) },
        pend: if pending && !gift { V::num(s.get(k::total).n0()) } else { val!(0.0) },
    }
}

pub fn accountStanding(sales: V, party: V, to: V) -> V {
    js::tidy(|| {
        let end = if to.t() { dates::from(to) } else { NULL };
        let t = obj! { owed: 0.0, toGet: 0.0, pend: 0.0 };
        sales.or(|| list![]).for_each(&|s, _| {
            if !s.t() || !ownsCode(party, s.get(k::customer)) {
                return;
            }
            if !txStat(s).get(k::order).is(s!("Pending")) && end.t() && dates::from(s.get(k::date)).gt(end) {
                return;
            }
            let r = standingRow(s);
            t.set(k::owed, js::add(t.get(k::owed), r.get(k::owed)));
            t.set(k::toGet, js::add(t.get(k::toGet), r.get(k::toGet)));
            t.set(k::pend, js::add(t.get(k::pend), r.get(k::pend)));
        });
        obj! { owed: t.get(k::owed).fix(2), toGet: t.get(k::toGet).fix(4), pend: t.get(k::pend).fix(2) }
    })
}

pub fn partyOwedRM(sales: V, party: V) -> f64 {
    let _r = js::Region::new();
    js::fix(
        sales
            .or(|| list![])
            .filter(&|s, _| s.t() && ownsCode(party, s.get(k::customer)) && !s.get(k::cancelled).t() && !s.get(k::goodwill).t() && !s.get(k::defaulted).t())
            .sum(&|a, s, _| a + js::max(0.0, txOwed(s) - txPaid(s).n()), 0.0),
        2,
    )
}

/// S6 11.15: A PAYMENT AGAINST THE ACCOUNT, OLDEST FIRST. What a customer says they sent
/// against the account settles the rows they owe on as the statement's To pay now lists them: every row of theirs or their
/// bucket with goods out and money owed (txAdvance; a gift or a write-off owes nothing), by the order date, undated last.
/// Each row takes what it owes or what is left of the figure; what no row owes is `left`. The desk draws this and nothing
/// else, so the rows his one tap approves are the engine's.
/// HIS INSTRUCTION (pay terms V2): AN ORDER AT READY IS DUE AT ONCE. `ready` names, by ovKey, the rows whose site
/// orders he has made Ready. Such a row owes all that is left on it (the goods and the delivery less what was paid), not
/// only the goods handed over: with goods out it takes its place among the rows with goods out, oldest first; with nothing
/// handed over it comes after all of them, oldest first. A cancelled or written-off row is never Ready. Without `ready` the
/// allocation is as it was, so the rows are settled as the statement's To pay now lists them.
pub fn claimAlloc(sales: V, party: V, amount: f64, ready: V) -> V {
    js::tidy(|| {
        let rd = sets::set_of(ready.or(|| list![]));
        let isRd = move |s: V| -> bool { sets::count(rd) > 0.0 && !s.get(k::cancelled).t() && !s.get(k::defaulted).t() && sets::has(rd, ovKey(s)) };
        let owes = move |s: V| -> f64 {
            if isRd(s) {
                js::max(0.0, txOwed(s) - txPaid(s).n())
            } else {
                txAdvance(s)
            }
        };
        let out1 = move |s: V| -> bool { !isRd(s) || js::n_or0(s.get(k::deliveredQty)) > 0.0001 };
        let byDate = move |a: V, b: V| -> f64 { textOrder(a.get(k::date).or(|| s!("9999")).text(), b.get(k::date).or(|| s!("9999")).text()) };
        let mine = sales.or(|| list![]).filter(&|s, _| s.t() && ownsCode(party, s.get(k::customer)) && !s.get(k::goodwill).t() && owes(s) > 0.009);
        let rows = mine.filter(&|a0, _| out1(a0)).sort(&|a0, a1| byDate(a0, a1)).concat(&[mine.filter(&|s, _| !out1(s)).sort(&|a0, a1| byDate(a0, a1))]);
        let mut left: f64 = js::fix(js::or0(amount), 2);
        let out = list![];
        for s in rows.iter() {
            if left <= 0.004 {
                break;
            }
            let owed: f64 = js::fix(owes(s), 2);
            let take: f64 = js::fix(js::min(left, owed), 2);
            out.push(obj! { key: ovKey(s), rid: s.get(k::rid).or(|| NULL), party: s.get(k::customer), date: s.get(k::date).or(|| NULL), owed, rm: take });
            left = js::fix(left - take, 2);
        }
        obj! { rows: out, left: js::max(0.0, left) }
    })
}

/// HIS DESIGN: ONE DELIVERY FOR A TRIP OF SEVERAL BOOKS. The rows one trip carries to one customer on one day
/// share `trip`, an id the desk mints at entry; the delivery stays on ONE of them, so txOwed, every reading of what is owed
/// and every statement read the charge once, as they did when the four earlier trips were folded by hand. A trip refuses a
/// second delivery, a second customer, a second date and a book twice. A lone row of a trip is no fault: it is today's
/// convention, and its siblings may still be waiting.
pub const TRIP_RE: &str = r"^t[0-9]{6,16}$";

pub fn tripRows(sales: V, s: V) -> V {
    js::tidy(|| {
        if s.t() && s.get(k::trip).t() {
            sales.or(|| list![]).filter(&|x, _| x.t() && x.get(k::trip).same(s.get(k::trip)) && !x.get(k::cancelled).t())
        } else {
            list![]
        }
    })
}

pub fn tripFault(rows: V) -> V {
    js::tidy(|| {
        let R = rows.or(|| list![]).filter(&|x, _| x.t() && x.get(k::trip).t() && !x.get(k::cancelled).t());
        if !js::t(R.len()) {
            return NULL;
        }
        let id = R.nth(0.0).get(k::trip);
        if R.some(&|x, _| !regex::test(TRIP_RE, "", x.get(k::trip).text())) {
            return s!("the trip id is not one the desk mints");
        }
        if R.some(&|x, _| !x.get(k::trip).same(id)) {
            return s!("these rows name more than one trip");
        }
        if sets::count(sets::set_of(R.map(&|x, _| x.get(k::customer)))) > 1.0 {
            return cat!["trip ", id, " names more than one customer, and a trip is one customer's"];
        }
        if sets::count(sets::set_of(R.map(&|x, _| x.get(k::date).or(|| NULL)))) > 1.0 {
            return cat!["trip ", id, " spans more than one date, and a trip is one day's"];
        }
        if sets::count(sets::set_of(R.map(&|x, _| x.get(k::product).or(|| s!("salt"))))) < R.len() {
            return cat!["trip ", id, " names a book twice, and a trip carries one row a book"];
        }
        let dv: f64 = R.filter(&|x, _| x.get(k::delivery).n() > 0.005).len();
        if dv > 1.0 {
            return cat!["trip ", id, " carries a delivery on ", dv, " rows: one trip, one delivery, on one row"];
        }
        NULL
    })
}

pub fn appointBucket(kind: V, code: V) -> V {
    if ADDID_APPOINTS.at(kind).t() && code.t() {
        cat![code, BUCKET_SFX]
    } else {
        NULL
    }
}

pub fn addIdPlan(code: V, kind: V, roster: V, associates: V) -> V {
    let roster = roster.given(|| list![]);
    let associates = associates.given(|| list![]);
    let stream = ADDID_APPOINTS.at(kind).or(|| NULL);
    let known: bool = code.t() && roster.index_of(code) >= 0.0;
    let resell = appointBucket(kind, code);
    obj! {
        stream,
        known,
        elevate: if stream.t() { V::bool(known) } else { FALSE },
        already: if stream.t() && code.t() { V::bool(associates.index_of(code) >= 0.0) } else { FALSE },
        resell: if resell.t() && roster.index_of(resell) < 0.0 { resell } else { NULL },
    }
}

/// ====== AN R2 SALE BOOKS TO THE ASSOCIATE'S BUCKET ===============
/// Whether or not the end buyer is named: R2 sales are parked under the -R account only, and a buyer
/// whose name is known is noted on the row as downstream and credited nothing. The bucket is never a
/// buyer, so it is never written as one. ONE WRITER for the four roads that book an R2: the drafter's
/// entry, the fold's correction, and the desk's queue branch and correction preview, which disagreed
/// about nothing only because each carried the same four lines by hand.
pub fn bookR2(row: V, partyKey: V, assoc: V, buyer: V) -> V {
    let a = ownerCode(assoc);
    let b = cat![a, BUCKET_SFX];
    row.put(partyKey, b);
    row.set(k::rev, s!("R2"));
    if buyer.t() && !buyer.same(a) && !buyer.same(b) {
        row.set(k::downstream, buyer);
    } else {
        row.delete(k::downstream);
    }
    row
}

/// ====== A RENAME IS A RE-KEY =========================
/// A code is the party's one identifier, the string the ledger carries, so a new name or place that
/// derives a new code moves the code wherever the book holds it: every whole value and every key that
/// is the code. The codes built on it move with it, the -R account and an end buyer's
/// <code>-<n>-<place>, because ownerCode reads the party back out of them. Prose is never touched: a
/// note naming the old code says what was true when it was written. ONE WRITER for the drafter's
/// count, the fold's apply and the phone's preview.
pub fn renamePairs(roster: V, from: V, to: V) -> V {
    js::tidy(|| {
        roster
            .or(|| list![])
            .filter(&|c, _| c.same(from) || c.on(k::indexOf).index_of(cat![from, "-"]) == 0.0)
            .map(&|c, _| list![c, js::add(to, c.on(k::slice).slice(from.get(k::length).n(), f64::INFINITY))])
    })
}

/// THE ROAD A SALE OR A PURCHASE CAME BY, stamped on the row as it is booked and on the history once:
/// site (a site order, the one stream), admin (a Salt Admin entry), desk (the Desk's form or the laptop queue), hand (a hand fold, no draft),
/// fold (a unit the fold raised). A purchase (`buy`) is admin, desk or hand alone: no customer's order raises one, so an order's id on its entry is not read.
/// It classifies and nothing reads it to price, book or owe.
pub static ROADS: js::Table =
    js::Table::of(|| obj! { site: "Site order", admin: "Salt Admin entry", desk: "Desk entry", hand: "Hand fold", fold: "Fold-raised unit" });

pub fn roadOf(entry: V, buy: V) -> V {
    if !buy.t() && entry.t() && entry.get(k::orderId).t() {
        s!("site")
    } else if entry.t() && entry.get(k::makerRequest).t() {
        s!("admin")
    } else {
        s!("desk")
    }
}

pub fn renameInBook(book: V, pairs: V) -> f64 {
    let _r = js::Region::new();
    let map = sets::map_of(pairs);
    let n = &Cell::new(0.0);
    fn walk(map: V, n: &Cell<f64>, v: V) {
        if !v.t() || !v.is_object() {
            return;
        }
        for k in v.keys().iter() {
            if v.at(k).is_text() && sets::has(map, v.at(k)) {
                v.put(k, sets::map_get(map, v.at(k)));
                n.set(n.get() + 1.0);
            } else {
                walk(map, n, v.at(k));
            }
            if !v.is_arr() && sets::has(map, k) {
                v.put(sets::map_get(map, k), v.at(k));
                v.delete(k.key());
                n.set(n.get() + 1.0);
            }
        }
    }
    walk(map, n, book);
    n.get()
}

/// What the module works out once, when the engine starts.
pub fn start() {
    js::fill(&[
        &LOAN_SALES,
        &MARKET_KINDS,
        &CONTACT_KINDS,
        &LIGHT_DAYS,
        &CORRECT_NUM_POS,
        &CORRECT_NUM_NN,
        &CORRECT_DATE,
        &CORRECT_BOOL,
        &CORRECT_CODE,
        &HANDOVER,
        &CORRECT_TEXT,
        &CORRECT_REQUIRED,
        &CORRECTABLE,
        &UNDO_FIELDS,
        &ADDID_APPOINTS,
        &ROADS,
    ])
}
