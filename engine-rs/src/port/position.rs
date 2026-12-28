//! position: engine/position.mjs, written in Rust by tools/rustgen.mjs. Edit the JavaScript, then `node tools/rustgen.mjs --sync`.

use super::{rules};
use crate::rt::{self as js, words::k, EMPTY, FALSE, NAN, NULL, TRUE, UNDEF, V};
use crate::{key, s};
use std::cell::Cell;

pub fn stockCountEntry(t_1: V) -> V {
    let at: V = js::must(t_1, k::at).get(k::at);
    let product: V = t_1.get(k::product);
    let date: V = t_1.get(k::date);
    let qty: V = t_1.get(k::qty);
    return js::objects::lit(&[k::at, k::r#type, k::party, k::qty, k::total, k::status, k::raw, k::payload], &[at, s!("COUNT"), s!("stock count"), qty, NULL, s!("count"), js::cat(&[s!("Stock count: "), qty, s!(" unit "), product, s!(" on hand on "), date]), js::objects::lit(&[k::mode, k::product, k::direction, k::party, k::date, k::qty, k::total, k::cash, k::kg, k::assoc, k::downstream, k::kind, k::orderCode, k::linkTo, k::note], &[s!("count"), product, NULL, NULL, date, qty, NULL, NULL, qty, NULL, NULL, NULL, NULL, NULL, NULL])]);
}

pub fn rewardMargin(t_2: V) -> V { js::tidy(|| -> V {
    let id: V = js::must(t_2, k::id).get(k::id);
    let refs: V = js::given(t_2.get(k::refs), || js::arrays::new(0));
    let sales: V = js::given(t_2.get(k::sales), || js::arrays::new(0));
    let averageCost: V = js::given(t_2.get(k::averageCost), || V::num(0.0));
    let mine: V = js::objects::lit(&[k::margin, k::n], &[V::num(0.0), V::num(0.0)]);
    let intro: V = js::objects::lit(&[k::margin, k::n], &[V::num(0.0), V::num(0.0)]);
    js::arrays::for_each(sales, &|s: V, _: f64| {
        if s.get(k::loyal).t() { return; }
        let st: V = txStat(s).get(k::order);
        if ((st.is(s!("Default")) || st.is(s!("Pending"))) || st.is(s!("Cancelled"))) || s.get(k::cancelled).t() { return; }
        let owner: V = ownerCode(s.get(k::customer));
        let part: V = if js::same(owner, id) { mine } else { if js::arrays::includes(refs, owner) { intro } else { NULL } };
        if !part.t() { return; }
        if s.get(k::goodwill).t() {
            if !(s.get(k::rebate).t()) { js::objects::set(part, k::margin, V::num(part.get(k::margin).n() - (js::n_or0(s.get(k::qty)) * txUnitCost(s, averageCost).n()))); }
            return;
        }
        let mut rm: f64 = js::n_or0(s.get(k::total));
        let mut q: f64 = js::n_or0(s.get(k::qty));
        if s.get(k::rebate).t() {
            rm = js::max(0.0, rm - js::or0(s.get(k::settledRM).n()));
            q = js::max(0.0, q - (if !s.get(k::rebateKg).nil() { s.get(k::rebateKg).n() } else { js::n_or0(s.get(k::qty)) }));
            if (rm < 0.009) && (q < 1e-9) { return; }
        }
        js::objects::set(part, k::margin, js::add(part.get(k::margin), V::num(rm - (q * txUnitCost(s, averageCost).n()))));
        js::objects::set(part, k::n, V::num(part.get(k::n).n() + 1.0));
    });
    js::objects::set(mine, k::margin, V::num(js::fix(js::figure(mine.get(k::margin), k::toFixed), 2)));
    js::objects::set(intro, k::margin, V::num(js::fix(js::figure(intro.get(k::margin), k::toFixed), 2)));
    return js::objects::lit(&[k::mine, k::intro, k::total], &[mine, intro, V::num(js::fix(js::figure(js::add(mine.get(k::margin), intro.get(k::margin)), k::toFixed), 2))]);
}) }

pub fn rewardUnits(total: f64, unit: V) -> V {
    if unit.nil() { return js::objects::lit(&[k::earned, k::toNext], &[V::num(0.0), NULL]); }
    let earned: f64 = js::max(0.0, js::floor(total / unit.n()));
    return js::objects::lit(&[k::earned, k::toNext], &[V::num(earned), V::num(js::fix(((earned + 1.0) * unit.n()) - total, 2))]);
}

/* THE ASSOCIATE REWARD STEPS WITH LANDED COST (salt only). From the switch, REWARD.stated.salt.associate
   carries times (10) and since; an associate opens on a STATED position at the switch, REWARD_OPEN in the book (his answer to Ask 3:
   nothing they hold or see moves), {earned, share, upTo, on, pend}: the units the old count had earned, the share of the next one,
   the last sales rid the old count could read, the day it was taken, and any row of theirs that was Pending then (the old count
   read none of those, so they count here once paid). From there a row counts when it is PAID IN FULL by any road (txDates.fullPaid,
   on its pOn), in pOn then rid order, its margin the goods less its units at the row's own cost, the paid part of a row the reward
   part settled; a gift's cost comes off on the day it is handed over in full; a redemption, a reward row and a written-off row count
   nothing; the party's own code and -R account only (Ask 1: an introduction no longer counts). Each time progress reaches the step,
   times the latestCogs rate ON THAT DAY, one unit is earned and the step comes off; a row stamped rwdStep at Accept is measured at
   the lesser of that and the day's, so a lot landing after Accept never breaks the promise. With COGS fallen and nothing paid, next
   holds at 1 and the next paid row earns. given is what their own price (listRM, the drafter's stamp) came to over the goods since
   the last crossing: his information, never a price. null when the scheme states no step. */
pub fn rewardRid(rid: V) -> f64 {
    let _r = js::Region::new();
    let m: V = js::regex::exec(r"(\d+)", "", (if rid.nil() { EMPTY } else { rid }).text());
    return if m.t() { js::nth(m, 1.0).n() } else { -(1.0) };
}

pub fn rewardScheme(book: V, product: V) -> V {
    let product: V = js::given(product, || s!("salt"));
    let R: V = js::or(js::and(book, || book.get(k::state)), || js::objects::new(0)).get(k::REWARD);
    let S: V = js::and(js::and(R, || R.get(k::stated)), || js::at(R.get(k::stated), product));
    let A: V = js::or(js::and(S, || S.get(k::associate)), || js::objects::new(0));
    return if ((A.get(k::times).n() > 0.0) && A.get(k::since).is_text()) && js::regex::test(r"^\d{4}-\d{2}-\d{2}$", "", A.get(k::since)) { js::objects::lit(&[k::times, k::since], &[V::num(A.get(k::times).n()), A.get(k::since)]) } else { NULL };
}

pub fn rewardStep(purchases: V, day: V, times: f64) -> V { js::tidy_page!({
    let lc: V = latestCogs(purchases, js::or(day, || UNDEF));
    return if lc.t() && (lc.get(k::rate).n() > 0.0) { js::objects::lit(&[k::rate, k::step], &[V::num(lc.get(k::rate).n()), V::num(js::fix(lc.get(k::rate).n() * times, 2))]) } else { NULL };
}) }

/* the switch's rid: the newest the count read when the openings were taken (the least upTo of them, a later opening being a party who became an
   associate since); null before the switch */
pub fn rewardCut(book: V) -> V { js::tidy(|| -> V {
    let ups: V = js::arrays::filter(js::arrays::map(js::objects::values_of(js::or(js::or(js::and(book, || book.get(k::state)), || js::objects::new(0)).get(k::REWARD_OPEN), || js::objects::new(0))), &|o: V, _: f64| -> V { if o.t() && o.get(k::upTo).is_text() { V::num(rewardRid(o.get(k::upTo))) } else { NULL } }), &|n: V, _: f64| -> bool { !n.nil() && (n.n() >= 0.0) });
    return if js::t(js::arrays::length(ups)) { V::num(js::min_of(ups)) } else { NULL };
}) }

/* R3, THE FIRST WEEK (plan version 6): a referee's orders in the `days` (7) after their account opens
   count toward their introducer's step, as the associate's own buying does, once paid in full. The link is an INTRODUCTIONS entry with a
   window, {by, customer, since, days}, filed by the fold at an Add ID naming its introducer, `since` the day it booked (the account binds in
   that run); an entry with no since is the declared network, read by the old count and the map alone. The first windowed entry naming a
   customer is their one link (the fold files no second). A row is in the week by its own date (the Pending day, or his on-the-spot day). */
pub const R3_DAYS: f64 = 7.0;

pub fn r3Link(state: V, code: V) -> V { js::tidy(|| -> V {
    let owner: V = ownerCode(code);
    return js::or(js::arrays::find(js::or(js::and(state, || state.get(k::INTRODUCTIONS)), || js::arrays::new(0)), &|e: V, _: f64| -> bool {
        ((((((e.t() && e.get(k::by).is_text()) && e.get(k::customer).is_text()) && js::same(ownerCode(e.get(k::customer)), owner)) && !js::same(e.get(k::by), owner)) && e.get(k::since).is_text()) && js::regex::test(r"^\d{4}-\d{2}-\d{2}$", "", e.get(k::since))) && (e.get(k::days).n() > 0.0)
    }), || NULL);
}) }

/* the first day outside the week */
pub fn r3Until(link: V) -> V {
    return js::arrays::slice(js::dates::to_iso(js::dates::new(js::date_parse(js::cat(&[link.get(k::since), s!("T00:00:00Z")])) + (js::round(link.get(k::days).n()) * 86400000.0))), 0.0, 10.0);
}

pub fn r3In(link: V, day: V) -> bool {
    let _r = js::Region::new();
    return ((!!link.t() && day.is_text()) && js::ge(day, link.get(k::since))) && js::lt(day, r3Until(link));
}

/* the associate a row counts for in its referee's first week, or null: their introducer, an associate with an opening on the book (a departed
   one keeps it, as their own rows wait on their return in rewardAccount) */
pub fn r3Of(book: V, s: V) -> V { js::tidy_page!({
    let state: V = js::or(js::and(book, || book.get(k::state)), || js::objects::new(0));
    if !s.t() || !s.get(k::customer).is_text() { return NULL; }
    let link: V = r3Link(state, s.get(k::customer));
    if !link.t() || !(r3In(link, s.get(k::date))) { return NULL; }
    if !(js::at(js::or(state.get(k::REWARD_OPEN), || js::objects::new(0)), link.get(k::by)).t() && rewardIsAssociate(state, js::or(book.get(k::sales), || js::arrays::new(0)), link.get(k::by))) { return NULL; }
    /* a row dated on or after its introducer's stand-down counts for nobody's step (standDown) */
    let off: V = standDown(book.get(k::sales), link.get(k::by));
    return if off.t() && js::ge(s.get(k::date), off) { NULL } else { link.get(k::by) };
}) }

pub fn friendDay(state: V) -> V {
    let R: V = js::and(state, || state.get(k::REWARD));
    let P: V = js::and(js::and(js::and(R, || R.get(k::stated)), || R.get(k::stated).get(k::salt)), || R.get(k::stated).get(k::salt).get(k::partner));
    return if (P.t() && P.get(k::friend).is_text()) && js::regex::test(r"^\d{4}-\d{2}-\d{2}$", "", P.get(k::friend)) { P.get(k::friend) } else { NULL };
}

pub fn partnerGate(book: V, id: V) -> V {
    let state: V = js::or(js::and(book, || book.get(k::state)), || js::objects::new(0));
    let R: V = state.get(k::REWARD);
    let P: V = js::and(js::and(js::and(R, || R.get(k::stated)), || R.get(k::stated).get(k::salt)), || R.get(k::stated).get(k::salt).get(k::partner));
    if (!P.t() || !P.get(k::since).is_text()) || !(js::regex::test(r"^\d{4}-\d{2}-\d{2}$", "", P.get(k::since))) { return NULL; }
    return if js::arrays::includes(js::or(state.get(k::partners), || js::arrays::new(0)), id) { js::objects::lit(&[k::since, k::friend, k::id], &[P.get(k::since), friendDay(state), id]) } else { NULL };
}

pub fn friendRow(gate: V, row: V) -> bool {
    let _r = js::Region::new();
    return (((((!!gate.t() && !(!(gate.get(k::friend).t()))) && !!row.t()) && isBucket(row.get(k::customer))) && js::same(ownerCode(row.get(k::customer)), gate.get(k::id))) && row.get(k::date).is_text()) && js::ge(row.get(k::date), gate.get(k::friend));
}

pub fn medStamped(row: V) -> bool { return (!!row.t() && (row.get(k::medRM).n() > 0.0)) && (js::abs(row.get(k::medQty).n() - row.get(k::qty).n()) <= 0.0004); }

pub fn overMedian(gate: V, row: V) -> bool {
    if !gate.t() { return true; }
    if ((!row.t() || !row.get(k::date).is_text()) || !(row.get(k::date).t())) || js::lt(row.get(k::date), gate.get(k::since)) { return true; }
    if friendRow(gate, row) { return medStamped(row) && (row.get(k::total).n() >= (row.get(k::medRM).n() - 0.005)); }
    return medStamped(row) && (row.get(k::total).n() > (row.get(k::medRM).n() + 0.005));
}

pub fn rewardWalk(book: V, id: V, today: V) -> V { js::tidy(|| -> V {
    let product: V = s!("salt");
    let state: V = js::or(js::and(book, || book.get(k::state)), || js::objects::new(0));
    let scheme: V = rewardScheme(book, product);
    if !scheme.t() { return NULL; }
    let open: V = js::at(js::or(state.get(k::REWARD_OPEN), || js::objects::new(0)), id);
    if ((!open.t() || !(open.get(k::earned).n().is_finite())) || !(open.get(k::share).n().is_finite())) || !open.get(k::upTo).is_text() { return js::objects::lit(&[k::error], &[s!("This associate has no reward opening on the book.")]); }
    let purchases: V = js::arrays::filter(js::or(book.get(k::purchases), || js::arrays::new(0)), &|p: V, _: f64| -> bool { js::same(js::or(p.get(k::product), || s!("salt")), product) });
    let opening: V = js::or(js::and(state.get(k::PROD_OPENING), || js::at(state.get(k::PROD_OPENING), product)), || js::objects::lit(&[k::qty, k::costPerKg], &[V::num(0.0), NULL]));
    let lots: V = js::arrays::filter(purchases, &|p: V, _: f64| -> bool { !(p.get(k::defaulted).t()) && (poRecvUnits(p).n() > 0.0001) });
    let buyUnits: V = js::arrays::reduce(lots, &|n: V, p: V, _: f64| -> V { js::add(n, poRecvUnits(p)) }, V::num(0.0));
    let buyRM: f64 = js::arrays::reduce_n(lots, &|n: f64, p: V, _: f64| -> f64 { n + (poRecvUnits(p).n() * poRate(p)) }, 0.0);
    let openUnits: f64 = if !opening.get(k::costPerKg).nil() { js::or0(opening.get(k::qty).n()) } else { 0.0 };
    let averageCost: f64 = if js::add(buyUnits, V::num(openUnits)).n() > 0.0 { (buyRM + (openUnits * js::or0(opening.get(k::costPerKg).n()))) / js::add(buyUnits, V::num(openUnits)).n() } else { 0.0 };
    let upTo: f64 = rewardRid(open.get(k::upTo));
    let pend: V = js::sets::set_of(if open.get(k::pend).is_arr() { open.get(k::pend) } else { js::arrays::new(0) });
    let on: V = js::or(open.get(k::on), || scheme.get(k::since));
    /* from an associate's stand-down (standDown) no row counts toward their step, so what they hold stands */
    let off: V = standDown(book.get(k::sales), id);
    let rows: V = js::arrays::new(0);
    let gate: V = partnerGate(book, id);
    let gated: V = js::arrays::new(0);
    let unstamped: V = js::arrays::new(0);
    let gatedFriend: V = js::arrays::new(0);
    js::arrays::for_each(js::or(book.get(k::sales), || js::arrays::new(0)), &|mut s: V, _: f64| {
        /* R3: a referee's first-week order counts here as their own would, a priced order only, with no stamp of theirs: no promise was made to this
               associate at its Accept, and what he gave under the referee's price is not netted off this associate's unit (Fable's review) */
        let r3: V = if (s.t() && !js::same(ownerCode(s.get(k::customer)), id)) && js::same(r3Of(book, s), id) { ownerCode(s.get(k::customer)) } else { NULL };
        if r3.t() {
            if (((((!js::same(js::or(s.get(k::product), || s!("salt")), product) || s.get(k::rewardOf).t()) || s.get(k::loyal).t()) || s.get(k::goodwill).t()) || !(rewardRid(s.get(k::rid)) > upTo)) || s.get(k::cancelled).t()) || s.get(k::defaulted).t() { return; }
            s = { let t_5 = js::objects::copy(s, 3); js::objects::set(t_5, k::rwdStep, NULL); js::objects::set(t_5, k::rwdRate, NULL); js::objects::set(t_5, k::listRM, NULL); t_5 };
        } else {
            if (((!s.t() || !js::same(js::or(s.get(k::product), || s!("salt")), product)) || !js::same(ownerCode(s.get(k::customer)), id)) || s.get(k::rewardOf).t()) || s.get(k::loyal).t() { return; }
            if (!((rewardRid(s.get(k::rid)) > upTo) || js::sets::has(pend, s.get(k::rid))) || s.get(k::cancelled).t()) || s.get(k::defaulted).t() { return; }
            if r3Of(book, s).t() { return; }
        }
        let d: V = txDates(s);
        let mut day: V = UNDEF;
        let mut margin: V = UNDEF;
        if s.get(k::goodwill).t() {
            if (s.get(k::rebate).t() || !(d.get(k::full).t())) || !(d.get(k::dOn).t()) { return; }
            day = d.get(k::dOn);
            margin = V::num((-js::or0(s.get(k::qty).n())) * txUnitCost(s, V::num(averageCost)).n());
        } else {
            if !(d.get(k::fullPaid).t()) || !(d.get(k::pOn).t()) { return; }
            let mut rm: f64 = js::or0(s.get(k::total).n());
            let mut q: f64 = js::or0(s.get(k::qty).n());
            /* a partner's row counts only over the day's Median (partnerGate, overMedian); goodwill rows above are no price and stand */
            if !overMedian(gate, s) {
                js::arrays::push_to(if medStamped(s) { gated } else { unstamped }, s.get(k::rid));
                if medStamped(s) && friendRow(gate, s) { js::arrays::push_to(gatedFriend, s.get(k::rid)); }
                return;
            }
            if s.get(k::rebate).t() {
                rm = js::max(0.0, rm - js::or0(s.get(k::settledRM).n()));
                q = js::max(0.0, q - (if !s.get(k::rebateKg).nil() { s.get(k::rebateKg).n() } else { q }));
                if (rm < 0.009) && (q < 1e-9) { return; }
            }
            let uc: V = txUnitCost(s, V::num(averageCost));
            let held: f64 = if (s.get(k::rwdRate).n() > 0.0) && (s.get(k::rwdRate).n() < uc.n()) { s.get(k::rwdRate).n() } else { uc.n() };
            day = d.get(k::pOn);
            margin = V::num(rm - (q * held));
        }
        if off.t() && js::ge(day, off) { return; }
        js::arrays::push_to(rows, { let t_6 = js::objects::new(6); js::objects::set(t_6, k::rid, s.get(k::rid)); js::objects::set(t_6, k::day, day); js::objects::set(t_6, k::margin, V::num(js::fix(js::figure(margin, k::toFixed), 2))); js::objects::set(t_6, k::rwdStep, if s.get(k::rwdStep).n() > 0.0 { V::num(s.get(k::rwdStep).n()) } else { NULL }); js::objects::assign(t_6, if r3.t() { js::objects::lit(&[k::r3], &[r3]) } else { js::objects::new(0) }); js::objects::set(t_6, k::given, if !s.get(k::listRM).nil() && !(s.get(k::goodwill).t()) { V::num(js::max(0.0, js::fix((if s.get(k::listQty).n() > 0.0 { (s.get(k::listRM).n() * js::or0(s.get(k::qty).n())) / s.get(k::listQty).n() } else { s.get(k::listRM).n() }) - js::or0(s.get(k::total).n()), 2))) } else { V::num(0.0) }); t_6 });
    });
    js::arrays::sort(rows, &|a: V, b: V| -> f64 {
        if js::lt(a.get(k::day), b.get(k::day)) { -(1.0) } else { if js::gt(a.get(k::day), b.get(k::day)) { 1.0 } else { rewardRid(a.get(k::rid)) - rewardRid(b.get(k::rid)) } }
    });
    let first: V = rewardStep(purchases, on, scheme.get(k::times).n());
    let openRM: f64 = js::fix(open.get(k::share).n() * (if first.t() { first.get(k::step).n() } else { 0.0 }), 2);
    let progress: &Cell<f64> = &Cell::new(openRM);
    let given: &Cell<f64> = &Cell::new(0.0);
    let counted: &Cell<f64> = &Cell::new(0.0);
    let crossings: V = js::arrays::new(0);
    js::arrays::for_each(rows, &|r: V, _: f64| {
        progress.set(js::fix(js::figure(js::add(V::num(progress.get()), r.get(k::margin)), k::toFixed), 2));
        given.set(js::fix(js::figure(js::add(V::num(given.get()), r.get(k::given)), k::toFixed), 2));
        counted.set(js::fix(js::figure(js::add(V::num(counted.get()), r.get(k::margin)), k::toFixed), 2));
        let at: V = rewardStep(purchases, r.get(k::day), scheme.get(k::times).n());
        if !at.t() { return; }
        let step: V = if !r.get(k::rwdStep).nil() && js::lt(r.get(k::rwdStep), at.get(k::step)) { r.get(k::rwdStep) } else { at.get(k::step) };
        while (step.n() > 0.0) && (progress.get() >= (step.n() - 0.005)) {
            js::host::turn();
            progress.set(js::fix(progress.get() - step.n(), 2));
            js::arrays::push_to(crossings, js::objects::lit(&[k::rid, k::day, k::step, k::rate, k::given], &[r.get(k::rid), r.get(k::day), step, at.get(k::rate), V::num(given.get())]));
            given.set(0.0);
        }
    });
    let now: V = rewardStep(purchases, today, scheme.get(k::times).n());
    return { let t_8 = js::objects::new(13); js::objects::set(t_8, k::earned, V::num(open.get(k::earned).n() + js::arrays::length(crossings))); js::objects::set(t_8, k::open, js::objects::lit(&[k::earned, k::share, k::upTo, k::on, k::rm], &[V::num(open.get(k::earned).n()), V::num(open.get(k::share).n()), open.get(k::upTo), on, V::num(openRM)])); js::objects::set(t_8, k::rows, V::num(js::arrays::length(rows))); js::objects::set(t_8, k::counted, V::num(counted.get())); js::objects::set(t_8, k::progress, V::num(progress.get())); js::objects::set(t_8, k::times, scheme.get(k::times)); js::objects::set(t_8, k::step, if now.t() { now.get(k::step) } else { NULL }); js::objects::set(t_8, k::rate, if now.t() { now.get(k::rate) } else { NULL }); js::objects::set(t_8, k::next, if now.t() && (now.get(k::step).n() > 0.0) { V::num(js::max(0.0, js::min(1.0, js::fix(progress.get() / now.get(k::step).n(), 4)))) } else { NULL }); js::objects::set(t_8, k::crossings, crossings); js::objects::set(t_8, k::given, V::num(given.get())); js::objects::set(t_8, k::r3, js::objects::lit(&[k::rows, k::by], &[V::num(js::arrays::length(js::arrays::filter(rows, &|r: V, _: f64| -> bool { r.get(k::r3).t() }))), js::arrays::reduce(rows, &|m: V, r: V, _: f64| -> V {
        if r.get(k::r3).t() { js::put(m, r.get(k::r3), js::add(js::or(js::at(m, r.get(k::r3)), || V::num(0.0)), V::num(1.0))); }
        return m;
    }, js::objects::new(0))])); js::objects::assign(t_8, if gate.t() { js::objects::lit(&[k::gated, k::unstamped, k::gatedFriend], &[gated, unstamped, gatedFriend]) } else { js::objects::new(0) }); t_8 };
}) }

/* what the count before the switch reads for a party, taken once and written
   into REWARD_OPEN by tools/reward-open.mjs at the switch, and by the fold the day a customer becomes an associate. earned is the old
   count's units (never what they hold: every unit taken stays netted at the reader), share its part of the next unit, never under
   nought; upTo the newest sales rid the count read, on the day, and pend the party's salt rows Pending then, which the old count
   read none of. */
pub fn rewardOpening(book: V, id: V, on: V) -> V { js::tidy(|| -> V {
    let a: V = rewardAccount(book, id, s!("salt"), js::objects::lit(&[k::old], &[TRUE]));
    if a.get(k::error).t() && !(a.get(k::departed).t()) { return js::objects::lit(&[k::error], &[a.get(k::error)]); }
    let toNext: f64 = (js::add(a.get(k::earned), V::num(1.0)).n() * a.get(k::hurdle).n()) - a.get(k::margin).n();
    let top: f64 = js::max_of({ let t_9 = js::arrays::new(2); js::arrays::push(t_9, V::num(0.0)); js::arrays::extend(t_9, js::arrays::map(js::or(book.get(k::sales), || js::arrays::new(0)), &|s: V, _: f64| -> V { V::num(rewardRid(js::and(s, || s.get(k::rid)))) })); t_9 });
    let pend: V = js::arrays::map(js::arrays::filter(js::or(book.get(k::sales), || js::arrays::new(0)), &|s: V, _: f64| -> bool {
        (((((s.t() && s.get(k::rid).t()) && js::or(s.get(k::product), || s!("salt")).is(s!("salt"))) && js::same(ownerCode(s.get(k::customer)), id)) && !(s.get(k::cancelled).t())) && !(s.get(k::rewardOf).t())) && txStat(s).get(k::order).is(s!("Pending"))
    }), &|s: V, _: f64| -> V { s.get(k::rid) });
    return { let t_10 = js::objects::new(5); js::objects::set(t_10, k::earned, a.get(k::earned)); js::objects::set(t_10, k::share, V::num(js::max(0.0, js::min(1.0, js::fix(1.0 - (toNext / a.get(k::hurdle).n()), 4))))); js::objects::set(t_10, k::upTo, js::cat(&[s!("s"), V::num(top)])); js::objects::set(t_10, k::on, on); js::objects::assign(t_10, if js::t(js::arrays::length(pend)) { js::objects::lit(&[k::pend], &[pend]) } else { js::objects::new(0) }); t_10 };
}) }

pub fn rewardAccount(book: V, id: V, product: V, opts: V) -> V { js::tidy(|| -> V {
    let product: V = js::given(product, || s!("salt"));
    let opts: V = js::given(opts, || js::objects::new(0));
    let state: V = js::or(book.get(k::state), || js::objects::new(0));
    let scheme: V = js::and(js::and(state.get(k::REWARD), || state.get(k::REWARD).get(k::stated)), || js::at(state.get(k::REWARD).get(k::stated), product));
    let products: V = js::or(state.get(k::PRODUCTS), || js::objects::new(0));
    let stated: bool = js::arrays::some(js::objects::values_of(products), &|p: V, _: f64| -> bool { p.t() && p.get(k::reward).is_bool() });
    if (((stated && !(js::or(js::at(products, product), || js::objects::new(0)).get(k::reward).t())) || !scheme.t()) || !(scheme.get(k::margin).n().is_finite())) || (scheme.get(k::margin).n() <= 0.0) { return js::objects::lit(&[k::error], &[s!("This book has no configured reward.")]); }
    let allSales: V = js::or(book.get(k::sales), || js::arrays::new(0));
    let sales: V = js::arrays::filter(allSales, &|s: V, _: f64| -> bool { js::same(js::or(s.get(k::product), || s!("salt")), product) });
    let introductions: V = js::or(state.get(k::INTRODUCTIONS), || js::arrays::new(0));
    let associate: bool = rewardIsAssociate(state, allSales, id);
    let refs: V = js::sets::new_set();
    if associate {
        js::arrays::for_each(allSales, &|s: V, _: f64| { if js::same(s.get(k::r#ref), id) && s.get(k::customer).t() { js::sets::add(refs, ownerCode(s.get(k::customer))); } });
        js::arrays::for_each(introductions, &|e: V, _: f64| { if ((e.t() && js::same(e.get(k::by), id)) && e.get(k::customer).t()) && e.get(k::since).nil() { js::sets::add(refs, ownerCode(e.get(k::customer))); } });
    }
    let opening: V = js::or(js::and(state.get(k::PROD_OPENING), || js::at(state.get(k::PROD_OPENING), product)), || js::objects::lit(&[k::qty, k::costPerKg], &[V::num(0.0), NULL]));
    let lots: V = js::arrays::filter(js::or(book.get(k::purchases), || js::arrays::new(0)), &|p: V, _: f64| -> bool { (js::same(js::or(p.get(k::product), || s!("salt")), product) && !(p.get(k::defaulted).t())) && (poRecvUnits(p).n() > 0.0001) });
    let buyUnits: V = js::arrays::reduce(lots, &|n: V, p: V, _: f64| -> V { js::add(n, poRecvUnits(p)) }, V::num(0.0));
    let buyRM: f64 = js::arrays::reduce_n(lots, &|n: f64, p: V, _: f64| -> f64 { n + (poRecvUnits(p).n() * poRate(p)) }, 0.0);
    let openUnits: f64 = if !opening.get(k::costPerKg).nil() { js::or0(opening.get(k::qty).n()) } else { 0.0 };
    let averageCost: f64 = if js::add(buyUnits, V::num(openUnits)).n() > 0.0 { (buyRM + (openUnits * js::or0(opening.get(k::costPerKg).n()))) / js::add(buyUnits, V::num(openUnits)).n() } else { 0.0 };
    /* from the switch a customer's count stands where it stood, read on the rows it read then */
    let cut: V = if ((!associate && product.is(s!("salt"))) && !(opts.get(k::old).t())) && rewardScheme(book, product).t() { rewardCut(book) } else { NULL };
    let margin: V = rewardMargin(js::objects::lit(&[k::id, k::refs, k::sales, k::averageCost], &[id, js::arrays::listed(refs), if cut.nil() { sales } else { js::arrays::filter(sales, &|s: V, _: f64| -> bool { rewardRid(s.get(k::rid)) <= cut.n() }) }, V::num(averageCost)]));
    let hurdle: f64 = if associate { js::or_n(js::or(scheme.get(k::associate), || js::objects::new(0)).get(k::margin).n(), || scheme.get(k::margin).n()) } else { scheme.get(k::margin).n() };
    let mut pooled: V = V::num(js::fix(js::figure(if associate { js::add(margin.get(k::mine).get(k::margin), V::num(margin.get(k::intro).get(k::margin).n() / js::or_n(js::or(scheme.get(k::associate), || js::objects::new(0)).get(k::r3Hurdle).n(), || 1.0))) } else { margin.get(k::mine).get(k::margin) }, k::toFixed), 2));
    let t_11 = rewardUnits(pooled.n(), V::num(hurdle));
    let mut earned: V = js::must(t_11, k::earned).get(k::earned);
    /* from the switch an associate's units are the walk's, and a customer redeems nothing (kept by
         his answer to the loyalty plan's Ask 4): what they hold stays as it stands, read by no spend */
    let switched: bool = (product.is(s!("salt")) && !(!(rewardScheme(book, product).t()))) && !(opts.get(k::old).t());
    if switched && associate {
        let walk: V = rewardWalk(book, id, UNDEF);
        if walk.t() && walk.get(k::error).t() { return js::objects::lit(&[k::error], &[walk.get(k::error)]); }
        if walk.t() {
            earned = walk.get(k::earned);
            pooled = walk.get(k::progress);
        }
    }
    let applied: f64 = js::fix(js::arrays::reduce_n(sales, &|n: f64, s: V, _: f64| -> f64 {
        if js::same(ownerCode(s.get(k::customer)), id) { (n + (if s.get(k::rebate).t() { if !s.get(k::rebateKg).nil() { s.get(k::rebateKg).n() } else { js::or0(s.get(k::qty).n()) } } else { 0.0 })) + js::max(0.0, js::or0(s.get(k::coverUnits).n())) } else { n }
    }, 0.0), 2);
    let balance: V = { let t_12 = js::objects::new(7); js::objects::set(t_12, k::earned, earned); js::objects::set(t_12, k::applied, V::num(applied)); js::objects::set(t_12, k::held, V::num(js::fix(earned.n() - applied, 2))); js::objects::set(t_12, k::associate, V::bool(associate)); js::objects::set(t_12, k::margin, pooled); js::objects::set(t_12, k::redeemable, if associate { TRUE } else { V::bool(!switched) }); js::objects::assign(t_12, if opts.get(k::old).t() { js::objects::lit(&[k::hurdle], &[V::num(hurdle)]) } else { js::objects::new(0) }); t_12 };
    return if js::arrays::some(js::or(js::or(state.get(k::PEOPLE), || js::objects::new(0)).get(k::departed), || js::arrays::new(0)), &|p: V, _: f64| -> bool { p.t() && js::same(p.get(k::id), id) }) { { let t_13 = js::objects::copy(balance, 2); js::objects::set(t_13, k::departed, TRUE); js::objects::set(t_13, k::error, s!("A departed party's reward waits until they return.")); t_13 } } else { balance };
}) }

/* who the reward reads as an associate: appointed, an R2 or a ref of theirs on a sale, an introduction, or the R0 reseller */
pub fn rewardIsAssociate(state: V, allSales: V, id: V) -> bool {
    let _r = js::Region::new();
    return ((js::arrays::includes(js::or(state.get(k::associates), || js::arrays::new(0)), id) || js::arrays::some(allSales, &|s: V, _: f64| -> bool { (s.get(k::rev).is(s!("R2")) && js::same(ownerCode(s.get(k::customer)), id)) || js::same(s.get(k::r#ref), id) })) || js::arrays::some(js::or(state.get(k::INTRODUCTIONS), || js::arrays::new(0)), &|e: V, _: f64| -> bool { e.t() && js::same(e.get(k::by), id) })) || !(!(state.get(k::R0_NETWORK).t() && js::same(state.get(k::R0_NETWORK).get(k::reseller), id)));
}

/* THE LOYALTY UNIT (salt only). From REWARD.stated.salt.loyal.since, a CUSTOMER earns one
   unit at cost for every `every` (20) salt units they buy AT OR ABOVE THEIR OWN PRICE, everyone starting at nought on since (Ask 7). A row
   counts its final qty, on its pOn, in pOn then rid order, when it is: (a) paid in full by any road (txDates.fullPaid); (b) at or above their
   price, its goods against listRM over listQty for its size (the drafter's stamp, re-stamped by the fold on an amendment), a row with no
   stamp counting nothing and a row under it counting none of its units (Ask 2); (c) not itself late, its own delay within the term; and (d)
   bought while they were not paused on pOn. Paused is a write-off of theirs dated on or before the day, for good (Ask 5), whether or not its
   goods went out, or the V5b2c rule over the delays as they stood that day: any late in the history and fewer than lateResetRepeat (3)
   payments on time since, a delay still open that day counting though it was settled later, a late on the same day pausing, and the row's
   own prompt payment counting in the run. A pause keeps progress and never resets it. A gift, a redemption, a reward or loyal row and a
   written-off row count nothing. Every `every` units crosses once; one big order may cross twice. An associate, a partner, a supplier and
   a -R bucket do not walk (Ask 1): they have the associate reward, or pay their partner price. Nothing prices from it. null before the switch. */
pub fn loyalScheme(book: V) -> V {
    let R: V = js::or(js::and(book, || book.get(k::state)), || js::objects::new(0)).get(k::REWARD);
    let L: V = js::or(js::and(js::and(js::and(R, || R.get(k::stated)), || R.get(k::stated).get(k::salt)), || R.get(k::stated).get(k::salt).get(k::loyal)), || js::objects::new(0));
    return if ((L.get(k::every).n() > 0.0) && L.get(k::since).is_text()) && js::regex::test(r"^\d{4}-\d{2}-\d{2}$", "", L.get(k::since)) { js::objects::lit(&[k::every, k::since], &[V::num(L.get(k::every).n()), L.get(k::since)]) } else { NULL };
}

pub fn loyalWho(book: V, id: V) -> V { js::tidy(|| -> V {
    let state: V = js::or(js::and(book, || book.get(k::state)), || js::objects::new(0));
    if !id.t() || isBucket(id) { return s!("bucket"); }
    if js::arrays::includes(js::or(state.get(k::partners), || js::arrays::new(0)), id) { return s!("partner"); }
    if js::arrays::some(js::or(book.get(k::purchases), || js::arrays::new(0)), &|p: V, _: f64| -> bool { (p.t() && p.get(k::supplier).t()) && js::same(ownerCode(p.get(k::supplier)), id) }) { return s!("supplier"); }
    if rewardIsAssociate(state, js::or(book.get(k::sales), || js::arrays::new(0)), id) { return s!("associate"); }
    return EMPTY;
}) }

/* THE DAY A ROW WAS WRITTEN OFF, read by the loyalty walk and the snapshot's nrsShare alike: the
   fold's stamp, else the newest Correction on the row from its first handover, else the first handover plus the lock (`lock`, the
   caller's lockDays: the walk's from TERMS, the share's from RULES; 4 where none is passed), the order's own date only with none of
   those. `exact` is how nrsShare asks: no road stamps a sale, and by the newest Correction a later
   note on a written-off row would re-date it, while by the oldest a site order, whose handover is itself a Correction, would be
   written off on its handover day. So: the newest Correction whose own `was` names `defaulted` (the fold has written what a
   Correction changed, and a row written off again after being revived reads the later one), else the oldest
   Correction that moved no units and is not an undo (rows written off before the fold wrote `was`), else the lock. */
pub fn writeOffDay(s: V, lock: V, exact: V) -> V { js::tidy(|| -> V {
    if s.get(k::defaultedOn).t() { return s.get(k::defaultedOn).text(); }
    let held: V = txHandSteps(s);
    let first: V = if js::t(js::arrays::length(held)) && js::nth(held, 0.0).get(k::d).t() { js::nth(held, 0.0).get(k::d).text() } else { NULL };
    let corr: V = js::arrays::filter(js::or(s.get(k::amend), || js::arrays::new(0)), &|a: V, _: f64| -> bool { (((a.t() && !(a.get(k::undone).t())) && a.get(k::kind).is(s!("Correction"))) && a.get(k::date).t()) && (!first.t() || js::ge(a.get(k::date).text(), first)) });
    let days = move |rows: V| -> V { js::tidy_page!({ js::arrays::sort_text(js::arrays::map(rows, &|a: V, _: f64| -> V { a.get(k::date).text() })) }) };
    if exact.t() {
        let set: V = days(js::arrays::filter(corr, &|a: V, _: f64| -> bool { a.get(k::was).t() && js::objects::has(a.get(k::was), k::defaulted) }));
        if js::t(js::arrays::length(set)) { return js::nth(set, js::arrays::length(set) - 1.0); }
        let plain: V = days(js::arrays::filter(corr, &|a: V, _: f64| -> bool { !(js::abs(js::or0(a.get(k::kg).n())) > 0.0001) && a.get(k::undoes).nil() }));
        if js::t(js::arrays::length(plain)) { return js::nth(plain, 0.0); }
    } else {
        let steps: V = days(corr);
        if js::t(js::arrays::length(steps)) { return js::nth(steps, js::arrays::length(steps) - 1.0); }
    }
    return if first.t() { dayIso(dayNo(first) + (if !lock.nil() { lock.n() } else { 4.0 })) } else { js::or(s.get(k::date), || EMPTY).text() };
}) }

/* THE STAND-DOWN (when CN3-WM and CR3-DAM were written off): an associate's standing ends on the day of
   their first written-off sale, on their own code or their resale account, the day writeOffDay reads exactly (the Correction whose `was`
   names `defaulted`); null while none is written off. Derived, never imported, so every later write-off of an associate stands them down
   the same way. From that day they are off the bench (the Desk's associateIds, Salt Admin's associateCodes), the associate credit cap and
   new resale, and their reward earns nothing (rewardWalk, r3Of); rewardIsAssociate still reads them as associates, so what they earned
   before the day is never counted again on the customer rule. */
pub fn standDown(sales: V, id: V) -> V { js::tidy(|| -> V {
    let first: &Cell<V> = &Cell::new(NULL);
    js::arrays::for_each(js::or(sales, || js::arrays::new(0)), &|s: V, _: f64| {
        if ((!s.t() || !(s.get(k::defaulted).t())) || !s.get(k::customer).is_text()) || !js::same(ownerCode(s.get(k::customer)), id) { return; }
        let d: V = writeOffDay(s, UNDEF, TRUE);
        if d.t() && (first.get().nil() || js::lt(d, first.get())) { first.set(d); }
    });
    return first.get();
}) }

pub fn loyaltyWalk(book: V, id: V, today: V) -> V { js::tidy(|| -> V {
    let sch: V = loyalScheme(book);
    if !sch.t() { return NULL; }
    let who: V = loyalWho(book, id);
    if who.t() { return js::objects::lit(&[k::walks, k::why], &[FALSE, who]); }
    let rules: V = js::or(js::or(book.get(k::state), || js::objects::new(0)).get(k::TERMS), || js::objects::new(0));
    let need: f64 = if !rules.get(k::lateResetRepeat).nil() { rules.get(k::lateResetRepeat).n() } else { 3.0 };
    let term: f64 = if !rules.get(k::holdDays).nil() { rules.get(k::holdDays).n() } else { 1.0 };
    let mine: V = js::arrays::filter(js::or(book.get(k::sales), || js::arrays::new(0)), &|s: V, _: f64| -> bool { s.t() && ownsCode(id, s.get(k::customer)) });
    /* the day of a write-off (Fable's review): the fold's stamp, else the newest Correction on the row from its first handover (the one that wrote it
         off, or one after it), else the first handover plus the lock, as payDelays dates one; the order's own date only with none of those */
    let lock: f64 = if !rules.get(k::lockDays).nil() { rules.get(k::lockDays).n() } else { 4.0 };
    let offDay = move |s: V| -> V { writeOffDay(s, V::num(lock), UNDEF) };
    let offs: V = js::arrays::sort_text(js::arrays::filter(js::arrays::map(js::arrays::filter(mine, &|s: V, _: f64| -> bool { s.get(k::defaulted).t() }), &|a0: V, _: f64| -> V { offDay(a0) }), &|a0: V, _: f64| -> bool { a0.t() }));
    /* why they are paused on a day: their delays as they stood that day, one settled later read as still open on it */
    let pausedOn = move |day: V| -> V { js::tidy_page!({
        if js::t(js::arrays::length(offs)) && js::le(js::nth(offs, 0.0), day) { return s!("writeoff"); }
        let ds: V = js::arrays::filter(js::arrays::map(payDelays(mine, id, day, rules), &|x: V, _: f64| -> V {
            if js::le(x.get(k::on).text(), day) { return x; }
            let late: f64 = dayNo(day) - dayNo(x.get(k::d));
            return if late > term { js::objects::merge(&[x, js::objects::lit(&[k::on, k::days, k::open], &[day, V::num(late), TRUE])]) } else { NULL };
        }), &|a0: V, _: f64| -> bool { a0.t() });
        let st: V = lateOffer(ds, rules);
        return if st.get(k::late).t() && (st.get(k::run).n() < need) { s!("late") } else { EMPTY };
    }) };
    let rows: V = js::arrays::new(0);
    js::arrays::for_each(mine, &|s: V, _: f64| {
        if ((((((!js::or(s.get(k::product), || s!("salt")).is(s!("salt")) || s.get(k::goodwill).t()) || s.get(k::rebate).t()) || (s.get(k::coverUnits).n() > 0.0)) || s.get(k::rewardOf).t()) || s.get(k::loyal).t()) || s.get(k::cancelled).t()) || s.get(k::defaulted).t() { return; }
        if !(s.get(k::date).t()) || js::lt(s.get(k::date), sch.get(k::since)) { return; }
        let d: V = txDates(s);
        if !(d.get(k::fullPaid).t()) || !(d.get(k::pOn).t()) { return; }
        js::arrays::push_to(rows, js::objects::lit(&[k::s, k::day], &[s, d.get(k::pOn)]));
    });
    js::arrays::sort(rows, &|a: V, b: V| -> f64 {
        if js::lt(a.get(k::day), b.get(k::day)) { -(1.0) } else { if js::gt(a.get(k::day), b.get(k::day)) { 1.0 } else { rewardRid(a.get(k::s).get(k::rid)) - rewardRid(b.get(k::s).get(k::rid)) } }
    });
    let units: &Cell<f64> = &Cell::new(0.0);
    let earned: &Cell<f64> = &Cell::new(0.0);
    let crossings: V = js::arrays::new(0);
    let read: V = js::arrays::new(0);
    js::arrays::for_each(rows, &|t_14: V, _: f64| {
        let s: V = js::must(t_14, k::s).get(k::s);
        let day: V = t_14.get(k::day);
        let q: f64 = js::or0(s.get(k::qty).n());
        let list: f64 = s.get(k::listRM).n();
        let lq: f64 = if s.get(k::listQty).n() > 0.0 { s.get(k::listQty).n() } else { q };
        let mut why: V = EMPTY;
        if !(list > 0.0) || !(q > 0.0) { why = s!("unstamped"); } else if txGoods(s) < (((list * q) / lq) - 0.005) { why = s!("under"); } else if js::arrays::some(txHandSteps(s), &|x: V, _: f64| -> bool { !(x.get(k::dated).t()) || !(x.get(k::d).t()) }) { why = s!("undated"); } else { why = pausedOn(day); }
        js::arrays::push_to(read, js::objects::lit(&[k::rid, k::day, k::qty, k::counts, k::why], &[s.get(k::rid), day, V::num(q), V::bool(!why.t()), js::or(why, || NULL)]));
        if why.t() { return; }
        units.set(js::fix(units.get() + q, 4));
        while units.get() >= (sch.get(k::every).n() - 1e-9) {
            js::host::turn();
            units.set(js::fix(units.get() - sch.get(k::every).n(), 4));
            earned.set(earned.get() + 1.0);
            js::arrays::push_to(crossings, js::objects::lit(&[k::rid, k::day], &[s.get(k::rid), day]));
        }
    });
    let on: V = js::or(today, || js::arrays::slice(js::dates::to_iso(js::dates::from(js::add(now(), V::num(8.0 * 3600000.0)))), 0.0, 10.0));
    let why: V = pausedOn(on);
    return js::objects::lit(&[k::walks, k::every, k::since, k::earned, k::units, k::next, k::paused, k::why, k::crossings, k::rows], &[TRUE, sch.get(k::every), sch.get(k::since), V::num(earned.get()), V::num(js::fix(units.get(), 2)), V::num(js::max(0.0, js::min(1.0, js::fix(units.get() / sch.get(k::every).n(), 4)))), V::bool(!!why.t()), js::or(why, || NULL), crossings, read]);
}) }

/* THE MEDIAN GAP BETWEEN ORDER DATES (the desk's custCadence, moved here for Salt Admin's This customer card): over the priced
   rows handed in (W.pricedSales), the party's own code, and with merge their -R bucket too; null under two dates */
pub fn cadenceOf(sales: V, id: V, merge: V) -> V { js::tidy(|| -> V {
    let ds: V = js::arrays::sort_text(js::arrays::listed(js::sets::set_of(js::arrays::map(js::arrays::filter(js::or(sales, || js::arrays::new(0)), &|s: V, _: f64| -> bool { ((s.t() && (if merge.t() { ownsCode(id, s.get(k::customer)) } else { js::same(s.get(k::customer), id) })) && !(s.get(k::cancelled).t())) && s.get(k::date).t() }), &|s: V, _: f64| -> V { s.get(k::date) }))));
    if js::arrays::length(ds) < 2.0 { return NULL; }
    let g: V = js::arrays::new(0);
    {
        let mut i: f64 = 1.0;
        while i < js::arrays::length(ds) {
            js::host::turn();
            js::arrays::push_to(g, V::num(js::round((js::dates::from(js::nth(ds, i)).n() - js::dates::from(js::nth(ds, i - 1.0)).n()) / 86400000.0)));
            i = i + 1.0;
        }
    }
    let sorted: V = js::arrays::sort(js::arrays::slice(g, 0.0, f64::INFINITY), &|a: V, b: V| -> f64 {
        let a: f64 = a.n();
        let b: f64 = b.n();
        a - b
    });
    return js::objects::lit(&[k::n, k::med, k::last, k::gaps], &[V::num(js::arrays::length(ds)), js::nth(sorted, js::floor(js::arrays::length(sorted) / 2.0)), js::nth(ds, js::arrays::length(ds) - 1.0), g]);
}) }

pub fn coverPlan(t_17: V) -> V {
    let qty: V = js::must(t_17, k::qty).get(k::qty);
    let free: V = t_17.get(k::free);
    let ask: V = t_17.get(k::ask);
    let goods: V = t_17.get(k::goods);
    let cost: V = t_17.get(k::cost);
    if (!(qty.n() > 0.0) || !(free.n() > 0.009)) || ask.nil() { return NULL; }
    let gap: f64 = js::fix(ask.n() - goods.n(), 2);
    if !(gap > 0.009) || !(cost.n() > 0.0) { return NULL; }
    let units: f64 = js::floor(js::min(free.n(), gap / cost.n()) * 100.0) / 100.0;
    return if units > 0.0 { js::objects::lit(&[k::free, k::ask, k::gap, k::cost, k::units, k::rm], &[free, ask, V::num(gap), cost, V::num(units), V::num(js::fix(units * cost.n(), 2))]) } else { NULL };
}

pub fn rewardReservation(entry: V, book: V) -> V { js::tidy(|| -> V {
    let p: V = js::and(entry, || entry.get(k::payload));
    if !p.t() { return NULL; }
    if p.get(k::mode).is(s!("redeem")) {
        return js::objects::lit(&[k::party, k::product, k::units], &[ownerCode(p.get(k::party)), js::or(p.get(k::product), || s!("salt")), V::num(js::or0(p.get(k::qty).n()))]);
    }
    if ((p.get(k::mode).is(s!("new")) && p.get(k::direction).is(s!("SELL"))) && p.get(k::more).t()) && (p.get(k::more).get(k::coverUnits).n() > 0.0) {
        return js::objects::lit(&[k::party, k::product, k::units], &[ownerCode(p.get(k::party)), js::or(p.get(k::product), || s!("salt")), V::num(p.get(k::more).get(k::coverUnits).n())]);
    }
    if ((p.get(k::mode).is(s!("amend")) && p.get(k::kind).is(s!("Correction"))) && !p.get(k::direction).is(s!("BUY"))) && p.get(k::fields).t() {
        let row: V = js::arrays::find(js::or(book.get(k::sales), || js::arrays::new(0)), &|s: V, _: f64| -> bool { if p.get(k::rid).t() { js::same(s.get(k::rid), p.get(k::rid)) } else { js::same(ovKey(s), p.get(k::orderKey)) } });
        if !row.t() || row.get(k::loyal).t() { return NULL; }
        let f: V = p.get(k::fields);
        let attribution: V = attributionOf(row, UNDEF);
        let terms: V = { let t_18 = js::objects::new(4); js::objects::set(t_18, k::party, if attribution.get(k::stream).is(s!("R2")) { js::or(attribution.get(k::downstream), || NULL) } else { row.get(k::customer) }); js::objects::set(t_18, k::assoc, attribution.get(k::assoc)); js::objects::set(t_18, k::stream, attribution.get(k::stream)); js::objects::assign(t_18, f); t_18 };
        let customer: V = if terms.get(k::stream).is(s!("R2")) && terms.get(k::assoc).t() { bookR2(js::objects::new(0), s!("customer"), terms.get(k::assoc), NULL).get(k::customer) } else { if row.get(k::rev).is(s!("R2")) && !(terms.get(k::assoc).t()) { js::or(terms.get(k::party), || ownerCode(row.get(k::customer))) } else { js::or(terms.get(k::party), || row.get(k::customer)) } };
        let after: V = { let t_19 = js::objects::copy(row, 2); js::objects::assign(t_19, f); js::objects::set(t_19, k::customer, customer); t_19 };
        let spent = move |s: V| -> f64 {
            (if s.get(k::rebate).t() { if !s.get(k::rebateKg).nil() { s.get(k::rebateKg).n() } else { js::or0(s.get(k::qty).n()) } } else { 0.0 }) + js::max(0.0, js::or0(s.get(k::coverUnits).n()))
        };
        let same: bool = js::same(ownerCode(after.get(k::customer)), ownerCode(row.get(k::customer))) && js::same(js::or(after.get(k::product), || s!("salt")), js::or(row.get(k::product), || s!("salt")));
        let units: f64 = js::max(0.0, spent(after) - (if same { spent(row) } else { 0.0 }));
        if units > 0.009 { return js::objects::lit(&[k::party, k::product, k::units], &[ownerCode(after.get(k::customer)), js::or(after.get(k::product), || s!("salt")), V::num(units)]); }
    }
    return NULL;
}) }

pub fn entryReservationFault(entry: V, pending: V, book: V) -> V { js::tidy(|| -> V {
    let p: V = js::and(entry, || entry.get(k::payload));
    if !p.t() { return EMPTY; }
    let entries: V = js::arrays::listed(js::sets::values(js::sets::map_of(js::arrays::map(js::arrays::filter(js::or(pending, || js::arrays::new(0)), &|e: V, _: f64| -> bool { e.t() && !js::same(e.get(k::at), entry.get(k::at)) }), &|e: V, _: f64| -> V { js::arrays::of(&[e.get(k::at), e]) }))));
    if p.get(k::mode).is(s!("repay")) {
        let loan: V = js::arrays::find(js::or(js::or(book.get(k::state), || js::objects::new(0)).get(k::loans), || js::arrays::new(0)), &|l: V, _: f64| -> bool { l.t() && js::same(l.get(k::rid), p.get(k::loan)) });
        if !loan.t() { return s!("The loan no longer exists."); }
        let cash: bool = loan.get(k::form).is(s!("cash"));
        let field: V = if cash { s!("rm") } else { s!("kg") };
        let paid: f64 = js::arrays::reduce_n(js::or(loan.get(k::repaid), || js::arrays::new(0)), &|n: f64, r: V, _: f64| -> f64 { n + js::or0(js::at(r, field).n()) }, 0.0);
        let reserved: f64 = js::arrays::reduce_n(entries, &|n: f64, e: V, _: f64| -> f64 {
            if (e.get(k::payload).t() && e.get(k::payload).get(k::mode).is(s!("repay"))) && js::same(e.get(k::payload).get(k::loan), p.get(k::loan)) { n + js::or0(js::at(e.get(k::payload), field).n()) } else { n }
        }, 0.0);
        let room: f64 = ((if cash { loan.get(k::valueRM).n() } else { loan.get(k::valueKg).n() }) - paid) - reserved;
        if (loan.get(k::status).is(s!("settled")) || !(js::at(p, field).n() > 0.0)) || (js::at(p, field).n() > (room + 0.005)) {
            return js::cat(&[s!("This repays "), V::num(js::or0(js::at(p, field).n())), s!(" against "), V::num(js::fix(room, 2)), s!(" still owing after payments already on their way.")]);
        }
        /* a clearing by their sales takes only the credit their margin has earned, less clearings already on their way */
        if !p.get(k::by).nil() && !p.get(k::by).is(s!("sales")) { return s!("A repayment is in cash or goods, or cleared by their sales."); }
        if p.get(k::by).is(s!("sales")) {
            let ls: V = if cash { loanSalesOf(book, p.get(k::loan)) } else { NULL };
            if !ls.t() { return s!("Only a cash loan to an associate or a partner is cleared by their sales."); }
            if p.get(k::date).is_text() && js::lt(p.get(k::date), ls.get(k::from)) { return js::cat(&[s!("A clearing by their sales is dated on or after "), ls.get(k::from), s!(", the day their sales start to count.")]); }
            let held: f64 = js::arrays::reduce_n(entries, &|n: f64, e: V, _: f64| -> f64 {
                if ((e.get(k::payload).t() && e.get(k::payload).get(k::mode).is(s!("repay"))) && js::same(e.get(k::payload).get(k::loan), p.get(k::loan))) && e.get(k::payload).get(k::by).is(s!("sales")) { n + js::or0(e.get(k::payload).get(k::rm).n()) } else { n }
            }, 0.0);
            let credit: f64 = js::max(0.0, ls.get(k::untaken).n() - held);
            if p.get(k::rm).n() > (credit + 0.005) {
                return js::cat(&[s!("This clears "), V::num(js::or0(p.get(k::rm).n())), s!(" against "), V::num(js::fix(credit, 2)), s!(" their sales have earned after clearings already on their way.")]);
            }
        }
    }
    let spend: V = rewardReservation(entry, book);
    if spend.t() {
        let claim: V = inputResource(entry, book);
        if claim.t() && claim.get(k::error).t() { return claim.get(k::error); }
        let balance: V = rewardAccount(book, spend.get(k::party), spend.get(k::product), UNDEF);
        if balance.get(k::error).t() { return balance.get(k::error); }
        let reserved: f64 = js::arrays::reduce(entries, &|n: V, e: V, _: f64| -> V {
            let held: V = rewardReservation(e, book);
            return if (held.t() && js::same(held.get(k::party), spend.get(k::party))) && js::same(held.get(k::product), spend.get(k::product)) { js::add(n, held.get(k::units)) } else { n };
        }, V::num(0.0)).n();
        if spend.get(k::units).n() > ((balance.get(k::held).n() - reserved) + 0.005) { return s!("The reward is already spent or reserved by another input awaiting its fold."); }
    }
    return EMPTY;
}) }

pub fn inputConsumesResource(entry: V) -> V { js::tidy(|| -> V {
    let p: V = js::and(entry, || entry.get(k::payload));
    return if !!p.t() { js::or(if p.get(k::mode).is(s!("repay")) || p.get(k::mode).is(s!("redeem")) { TRUE } else { js::and(if p.get(k::mode).is(s!("new")) { p.get(k::more) } else { FALSE }, || V::bool(p.get(k::more).get(k::coverUnits).n() > 0.0)) }, || js::and(if p.get(k::mode).is(s!("amend")) && p.get(k::kind).is(s!("Correction")) { p.get(k::fields) } else { FALSE }, || V::bool(js::arrays::some(js::arrays::of(&[s!("rebate"), s!("rebateKg"), s!("coverUnits"), s!("qty"), s!("party"), s!("product"), s!("assoc"), s!("stream"), s!("downstream")]), &|k: V, _: f64| -> bool { js::objects::has(p.get(k::fields), js::key_of(k)) })))) } else { FALSE };
}) }

pub fn inputResource(entry: V, book: V) -> V { js::tidy(|| -> V {
    let p: V = js::and(entry, || entry.get(k::payload));
    if !p.t() { return NULL; }
    if p.get(k::mode).is(s!("repay")) {
        let loan: V = js::arrays::find(js::or(js::or(book.get(k::state), || js::objects::new(0)).get(k::loans), || js::arrays::new(0)), &|l: V, _: f64| -> bool { l.t() && js::same(l.get(k::rid), p.get(k::loan)) });
        if !loan.t() || loan.get(k::status).is(s!("settled")) { return js::objects::lit(&[k::error], &[s!("Choose an open loan.")]); }
        let cash: bool = loan.get(k::form).is(s!("cash"));
        let field: V = if cash { s!("rm") } else { s!("kg") };
        let paid: f64 = js::arrays::reduce_n(js::or(loan.get(k::repaid), || js::arrays::new(0)), &|n: f64, r: V, _: f64| -> f64 { n + js::or0(js::at(r, field).n()) }, 0.0);
        return js::objects::lit(&[k::resource, k::amount, k::available], &[js::cat(&[s!("loan:"), loan.get(k::rid)]), V::num(js::or0(js::at(p, field).n())), V::num((if cash { loan.get(k::valueRM).n() } else { loan.get(k::valueKg).n() }) - paid)]);
    }
    let spend: V = rewardReservation(entry, book);
    if !spend.t() { return NULL; }
    let reward: V = rewardAccount(book, spend.get(k::party), spend.get(k::product), UNDEF);
    /* from the switch a customer redeems nothing, on every road: a redemption,
         a cover, an offset and a Correction putting reward on their row are all refused here, the one place admission and the reservation read */
    if !(reward.get(k::error).t()) && (reward.get(k::redeemable) == FALSE) { return js::objects::lit(&[k::error], &[s!("A customer's reward is not redeemed: only an associate's is.")]); }
    return if reward.get(k::error).t() { reward } else { js::objects::lit(&[k::resource, k::amount, k::available], &[js::cat(&[s!("reward:"), spend.get(k::product), s!(":"), spend.get(k::party)]), spend.get(k::units), reward.get(k::held)]) };
}) }

pub fn tradeEntry(t_20: V) -> V {
    let at: V = js::must(t_20, k::at).get(k::at);
    let product: V = t_20.get(k::product);
    let direction: V = t_20.get(k::direction);
    let party: V = t_20.get(k::party);
    let date: V = t_20.get(k::date);
    let qty: V = t_20.get(k::qty);
    let total: V = t_20.get(k::total);
    let cash: V = t_20.get(k::cash);
    let movedUnits: V = t_20.get(k::movedUnits);
    let delivery: V = js::given(t_20.get(k::delivery), || V::num(0.0));
    let freight: V = js::given(t_20.get(k::freight), || V::num(0.0));
    let handover: V = js::given(t_20.get(k::handover), || NULL);
    let assoc: V = js::given(t_20.get(k::assoc), || NULL);
    let stream: V = js::given(t_20.get(k::stream), || NULL);
    let downstream: V = js::given(t_20.get(k::downstream), || NULL);
    let note: V = js::given(t_20.get(k::note), || NULL);
    let second: V = js::given(t_20.get(k::second), || NULL);
    let more: V = js::given(t_20.get(k::more), || NULL);
    let coverFree: V = js::given(t_20.get(k::coverFree), || NULL);
    let trip: V = js::given(t_20.get(k::trip), || NULL);
    let expectedOn: V = js::given(t_20.get(k::expectedOn), || NULL);
    let raw: V = t_20.get(k::raw);
    let booking: V = js::objects::lit(&[k::customer], &[party]);
    if (direction.is(s!("SELL")) && assoc.t()) && stream.is(s!("R2")) { bookR2(booking, s!("customer"), assoc, downstream); }
    let state: V = txStat(js::objects::lit(&[k::total, k::qty, k::cash, k::delivery, k::deliveredQty], &[total, qty, cash, delivery, movedUnits]));
    let status: V = if state.get(k::pay).is(s!("Paid")) { s!("paid") } else { if state.get(k::pay).is(s!("Unpaid")) { s!("unpaid") } else { s!("partial") } };
    return js::objects::lit(&[k::at, k::r#type, k::party, k::qty, k::total, k::status, k::raw, k::payload], &[at, direction, booking.get(k::customer), qty, total, status, if raw.is_undef() { js::cat(&[if direction.is(s!("SELL")) { s!("Sell ") } else { s!("Buy ") }, qty, s!(" unit "), product, if direction.is(s!("SELL")) { s!(" to ") } else { s!(" from ") }, booking.get(k::customer), s!(" for "), total, s!(" on "), date, if delivery.n() > 0.009 { js::cat(&[s!(" plus "), delivery, s!(" delivery")]) } else { EMPTY }, if freight.n() > 0.009 { js::cat(&[s!(" plus "), freight, s!(" freight")]) } else { EMPTY }, if handover.t() { js::cat(&[s!(", "), handover]) } else { EMPTY }, if expectedOn.t() { js::cat(&[s!(", expected "), expectedOn]) } else { EMPTY }, s!(", "), cash, s!(" cash, "), movedUnits, s!(" unit moved → "), state.get(k::order), if assoc.t() { js::cat(&[if stream.is(s!("R2")) { s!(" (R2 via ") } else { s!(" (R3 referred by ") }, assoc, s!(")")]) } else { EMPTY }, if downstream.t() { js::cat(&[s!(", end buyer "), downstream]) } else { EMPTY }, if more.t() && (more.get(k::coverUnits).n() > 0.0) { js::cat(&[s!(", covered by "), more.get(k::coverUnits), s!(" unit reward, "), more.get(k::coverRM)]) } else { EMPTY }]) } else { raw }, { let t_21 = js::objects::new(25); js::objects::set(t_21, k::mode, s!("new")); js::objects::set(t_21, k::product, product); js::objects::set(t_21, k::direction, direction); js::objects::set(t_21, k::party, party); js::objects::set(t_21, k::newId, NULL); js::objects::set(t_21, k::date, date); js::objects::set(t_21, k::qty, qty); js::objects::set(t_21, k::total, total); js::objects::set(t_21, k::delivery, delivery); js::objects::set(t_21, k::freight, freight); js::objects::set(t_21, k::cash, cash); js::objects::set(t_21, k::kg, movedUnits); js::objects::set(t_21, k::assoc, assoc); js::objects::set(t_21, k::stream, stream); js::objects::set(t_21, k::downstream, downstream); js::objects::set(t_21, k::kind, NULL); js::objects::set(t_21, k::orderCode, NULL); js::objects::set(t_21, k::linkTo, NULL); js::objects::set(t_21, k::note, note); js::objects::set(t_21, k::handover, handover); js::objects::set(t_21, k::second, second); js::objects::set(t_21, k::more, more); js::objects::set(t_21, k::coverFree, coverFree); js::objects::assign(t_21, if trip.t() { js::objects::lit(&[k::trip], &[trip]) } else { js::objects::new(0) }); js::objects::assign(t_21, if expectedOn.t() { js::objects::lit(&[k::expectedOn], &[expectedOn]) } else { js::objects::new(0) }); t_21 }]);
}

/* WHAT A CUSTOMER'S ORDERS SAY OF THEIR TIER ("based on their most recent purchase, to the nearest tens, each customer
   can be assigned a tier"). `level` reads a size and its goods as a 1 unit price (the pricing engine's tierLevel). Their own orders of the book: dated,
   sized and priced, not cancelled (one written off since was still agreed at its price), no reward, goodwill or covered unit and no one-off he let stand. An order under `least`
   a unit is counted and read as no price. A resale account's orders are its associate's friends' and are not read. `last` is the newest, {date, qty, paid, level}, and `top` the highest they paid in full, the newest of equals,
   both null with none. It says and prices nothing: he places them (src/maker-inputs.js makerPlace). */
pub fn placeOf(t_22: V) -> V { js::tidy(|| -> V {
    let sales: V = js::must(t_22, k::sales).get(k::sales);
    let code: V = t_22.get(k::code);
    let product: V = t_22.get(k::product);
    let least: V = t_22.get(k::least);
    let level: V = t_22.get(k::level);
    let rows: V = js::arrays::sort(js::arrays::map(js::arrays::filter(js::or(sales, || js::arrays::new(0)), &|s: V, _: f64| -> bool {
        ((((((((((s.t() && js::same(js::or(s.get(k::product), || s!("salt")), product)) && js::same(s.get(k::customer), code)) && s.get(k::date).t()) && (s.get(k::total).n() > 0.0)) && (s.get(k::qty).n() > 0.0)) && !(s.get(k::rebate).t())) && !(s.get(k::goodwill).t())) && !(s.get(k::rewardOf).t())) && !(s.get(k::oneOff).t())) && !(s.get(k::coverUnits).n() > 0.0)) && !txStat(s).get(k::order).is(s!("Cancelled"))
    }), &|s: V, _: f64| -> V {
        js::objects::lit(&[k::date, k::qty, k::paid, k::level, k::full], &[js::arrays::slice(s.get(k::date).text(), 0.0, 10.0), V::num(s.get(k::qty).n()), V::num(js::fix(txGoods(s), 2)), V::num(js::fix(js::figure(js::funcs::call(level, &[V::num(s.get(k::qty).n()), V::num(txGoods(s))]), k::toFixed), 2)), V::bool(js::or0(s.get(k::cash).n()) >= (s.get(k::total).n() - 0.01))])
    }), &|a: V, b: V| -> f64 { if js::lt(a.get(k::date), b.get(k::date)) { -(1.0) } else { if js::gt(a.get(k::date), b.get(k::date)) { 1.0 } else { 0.0 } } });
    let read: V = js::arrays::filter(rows, &|r: V, _: f64| -> bool { js::ge(r.get(k::level), least) });
    let out = move |r: V| -> V { if r.t() { js::objects::lit(&[k::date, k::qty, k::paid, k::level], &[r.get(k::date), r.get(k::qty), r.get(k::paid), r.get(k::level)]) } else { NULL } };
    return js::objects::lit(&[k::orders, k::last, k::top], &[V::num(js::arrays::length(rows)), out(js::nth(read, js::arrays::length(read) - 1.0)), out(js::arrays::reduce(js::arrays::filter(read, &|r: V, _: f64| -> bool { r.get(k::full).t() }), &|m: V, r: V, _: f64| -> V { if !m.t() || js::ge(r.get(k::level), m.get(k::level)) { r } else { m } }, NULL))]);
}) }

pub fn tierSetEntry(t_23: V) -> V { js::tidy(|| -> V {
    let at: V = js::must(t_23, k::at).get(k::at);
    let tiers: V = t_23.get(k::tiers);
    let unit: V = js::given(t_23.get(k::unit), || NULL);
    let raw: V = t_23.get(k::raw);
    let codes: V = js::objects::keys_of(tiers);
    let copied: V = js::objects::new(0);
    js::arrays::for_each(codes, &|c: V, _: f64| {
        js::put(copied, c, js::objects::new(0));
        js::arrays::for_each(js::objects::keys_of(js::at(tiers, c)), &|p: V, _: f64| { js::put(js::at(copied, c), p, js::at(js::at(tiers, c), p)); });
    });
    let say = move |t: V| -> V { if t.nil() { s!("not set") } else { if t.is_num() { js::cat(&[V::num(js::fix(t.n() * 100.0, 2)), s!("% lift")]) } else { t.text() } } };
    return js::objects::lit(&[k::at, k::r#type, k::party, k::qty, k::total, k::status, k::raw, k::payload], &[at, s!("TIER"), if js::arrays::length(codes) == 1.0 { js::nth(codes, 0.0) } else { NULL }, NULL, NULL, s!("tierset"), if raw.is_undef() { js::cat(&[s!("Set "), js::arrays::join(js::arrays::map(codes, &|c: V, _: f64| -> V {
        js::cat(&[c, s!(": "), js::arrays::join(js::arrays::map(js::objects::keys_of(js::at(copied, c)), &|p: V, _: f64| -> V { js::cat(&[p, s!(" "), say(js::at(js::at(copied, c), p))]) }), s!(", "))])
    }), s!("; "))]) } else { raw }, { let t_24 = js::objects::new(3); js::objects::set(t_24, k::mode, s!("tierset")); js::objects::set(t_24, k::tiers, copied); js::objects::assign(t_24, if unit.t() { js::objects::lit(&[k::unit], &[unit]) } else { js::objects::new(0) }); t_24 }]);
}) }

pub fn loanEntry(t_25: V) -> V {
    let at: V = js::must(t_25, k::at).get(k::at);
    let product: V = t_25.get(k::product);
    let direction: V = t_25.get(k::direction);
    let party: V = t_25.get(k::party);
    let date: V = t_25.get(k::date);
    let form: V = t_25.get(k::form);
    let amount: V = t_25.get(k::amount);
    let note: V = js::given(t_25.get(k::note), || NULL);
    let raw: V = t_25.get(k::raw);
    let cash: bool = form.is(s!("cash"));
    let r#type: V = if direction.is(s!("in")) { s!("BORROW") } else { s!("LEND") };
    return js::objects::lit(&[k::at, k::r#type, k::party, k::qty, k::total, k::status, k::raw, k::payload], &[at, r#type, party, if cash { NULL } else { amount }, if cash { amount } else { NULL }, s!("open"), if raw.is_undef() { if cash { js::cat(&[if direction.is(s!("in")) { s!("Borrowed ") } else { s!("Lent ") }, amount, s!(" in cash "), if direction.is(s!("in")) { s!("from ") } else { s!("to ") }, party, s!(" on "), date]) } else { js::cat(&[if direction.is(s!("in")) { s!("Borrowed ") } else { s!("Lent ") }, amount, s!(" unit "), product, s!(" "), if direction.is(s!("in")) { s!("from ") } else { s!("to ") }, party, s!(" on "), date]) } } else { raw }, js::objects::lit(&[k::mode, k::form, k::product, k::direction, k::party, k::date, k::qty, k::total, k::cash, k::kg, k::rm, k::note], &[s!("loan"), form, if cash { NULL } else { product }, direction, party, date, if cash { NULL } else { amount }, if cash { amount } else { NULL }, NULL, if cash { NULL } else { amount }, if cash { amount } else { NULL }, note])]);
}

pub fn repaymentEntry(t_26: V) -> V {
    let at: V = js::must(t_26, k::at).get(k::at);
    let loan: V = t_26.get(k::loan);
    let party: V = t_26.get(k::party);
    let date: V = t_26.get(k::date);
    let form: V = t_26.get(k::form);
    let product: V = t_26.get(k::product);
    let amount: V = t_26.get(k::amount);
    let by: V = js::given(t_26.get(k::by), || NULL);
    let note: V = js::given(t_26.get(k::note), || NULL);
    let raw: V = t_26.get(k::raw);
    let cash: bool = form.is(s!("cash"));
    let bySales: bool = cash && by.is(s!("sales"));
    return js::objects::lit(&[k::at, k::r#type, k::party, k::qty, k::total, k::status, k::raw, k::payload], &[at, s!("REPAY"), party, if cash { NULL } else { amount }, if cash { amount } else { NULL }, s!("open"), if raw.is_undef() { if bySales { js::cat(&[s!("Cleared "), amount, s!(" of loan "), loan.get(k::rid), s!(" by the sales of "), party, s!(" on "), date]) } else { js::cat(&[s!("Repaid "), if cash { amount } else { js::cat(&[amount, s!(" unit "), product]) }, s!(" "), if loan.get(k::direction).is(s!("in")) { s!("to ") } else { s!("by ") }, party, s!(" against loan "), loan.get(k::rid), s!(" on "), date]) } } else { raw }, { let t_27 = js::objects::new(11); js::objects::set(t_27, k::mode, s!("repay")); js::objects::set(t_27, k::loan, loan.get(k::rid)); js::objects::set(t_27, k::party, loan.get(k::party)); js::objects::set(t_27, k::date, date); js::objects::set(t_27, k::kg, if cash { NULL } else { amount }); js::objects::set(t_27, k::rm, if cash { amount } else { NULL }); js::objects::set(t_27, k::qty, NULL); js::objects::set(t_27, k::total, NULL); js::objects::set(t_27, k::cash, NULL); js::objects::set(t_27, k::note, note); js::objects::assign(t_27, if bySales { js::objects::lit(&[k::by], &[s!("sales")]) } else { js::objects::new(0) }); t_27 }]);
}

/* HIS WORD: LOANS ARE FOR ASSOCIATES AND PARTNERS ONLY, AND A CASH LOAN TO ONE MAY BE CLEARED BY THEIR SALES ("Associates can pay
   them in cash or they can pay in terms of getting sales such that gross margin is triple the amount owed. They can track their progress").
   A loan in goods is repaid in goods, as before. A cash loan out to an associate or a partner (loanParty: a partner is an associate with a -R
   account) is repaid in cash, or cleared by the gross margin of their own orders and their -R friends' orders, every book, paid in full on or
   after the loan's day, and never before LOAN_SALES.since, the day the rule began: LOAN_SALES.times amount of margin clears one owed.
   A row's margin is what its goods were sold for less its own unit cost, a rebate's part taken off as the reward walk takes it (loanSaleRow); a
   cancelled, defaulted, goodwill, loyalty or reward row counts nothing, and a row with no cost on it counts nothing until it is costed (it is
   listed as uncosted). Each sale counts toward one loan: a party's loans take margin oldest first, each up to times what it can still clear
   (loanSales). What the margin has earned is credit; he takes it with a repayment marked by 'sales' (his tap on Salt Admin), which moves no
   cash: the amount cleared is a cost in the profit and loss, and stays out of the till in the cash flow (loanCashOut). */
static mut LOAN_SALES__: V = UNDEF;
pub fn LOAN_SALES() -> V { unsafe { LOAN_SALES__ } }

pub fn loanParty(state: V, code: V) -> bool {
    let _r = js::Region::new();
    if (!code.is_text() || !code.t()) || isBucket(code) { return false; }
    let st: V = js::or(state, || js::objects::new(0));
    return js::arrays::includes(js::or(st.get(k::associates), || js::arrays::new(0)), code) || js::arrays::includes(js::or(st.get(k::partners), || js::arrays::new(0)), code);
}

pub fn loanRepaid(l: V) -> V { js::tidy(|| -> V {
    let cash: &Cell<f64> = &Cell::new(0.0);
    let sales: &Cell<f64> = &Cell::new(0.0);
    js::arrays::for_each(js::or(js::and(l, || l.get(k::repaid)), || js::arrays::new(0)), &|x: V, _: f64| {
        if !x.t() || x.get(k::rm).nil() { return; }
        if x.get(k::by).is(s!("sales")) { sales.set(sales.get() + js::or0(x.get(k::rm).n())); } else { cash.set(cash.get() + js::or0(x.get(k::rm).n())); }
    });
    return js::objects::lit(&[k::cash, k::sales], &[V::num(js::fix(cash.get(), 2)), V::num(js::fix(sales.get(), 2))]);
}) }

/* what of a cash loan is out of the till: while open, what was lent less the cash back; once settled, only what their sales cleared */
pub fn loanCashOut(l: V) -> V { js::tidy_page!({
    if !l.t() || !l.get(k::form).is(s!("cash")) { return V::num(0.0); }
    let r: V = loanRepaid(l);
    return if l.get(k::status).is(s!("settled")) { r.get(k::sales) } else { V::num(js::fix(js::max(0.0, js::or0(l.get(k::valueRM).n()) - r.get(k::cash).n()), 2)) };
}) }

/* the day a cash loan's sales start to count, or null where the rule does not reach it */
pub fn loanSalesFrom(l: V, state: V) -> V {
    if (((!l.t() || !l.get(k::form).is(s!("cash"))) || l.get(k::direction).is(s!("in"))) || l.get(k::preOpening).t()) || !(loanParty(state, l.get(k::party))) { return NULL; }
    if !l.get(k::date).is_text() || !(js::regex::test(r"^\d{4}-\d{2}-\d{2}$", "", l.get(k::date))) { return NULL; }
    return if js::gt(l.get(k::date), LOAN_SALES().get(k::since)) { l.get(k::date) } else { LOAN_SALES().get(k::since) };
}

pub fn loanSaleRow(s: V, code: V) -> V { js::tidy_page!({
    if (!s.t() || !s.get(k::customer).is_text()) || !js::same(ownerCode(s.get(k::customer)), code) { return NULL; }
    if ((((s.get(k::cancelled).t() || s.get(k::defaulted).t()) || s.get(k::goodwill).t()) || s.get(k::loyal).t()) || s.get(k::rewardOf).t()) || s.get(k::total).nil() { return NULL; }
    let d: V = txDates(s);
    if !(d.get(k::fullPaid).t()) || !(d.get(k::pOn).t()) { return NULL; }
    let mut rm: f64 = js::or0(s.get(k::total).n());
    let mut q: f64 = js::or0(s.get(k::qty).n());
    if s.get(k::rebate).t() {
        rm = js::max(0.0, rm - js::or0(s.get(k::settledRM).n()));
        q = js::max(0.0, q - (if !s.get(k::rebateKg).nil() { s.get(k::rebateKg).n() } else { q }));
        if (rm < 0.009) && (q < 1e-9) { return NULL; }
    }
    let uc: V = txUnitCost(s, NULL);
    let row: V = js::objects::lit(&[k::rid, k::day, k::book], &[js::or(s.get(k::rid), || NULL), d.get(k::pOn), js::or(s.get(k::product), || s!("salt"))]);
    return if uc.nil() { { let t_28 = js::objects::copy(row, 1); js::objects::set(t_28, k::uncosted, TRUE); t_28 } } else { { let t_29 = js::objects::copy(row, 1); js::objects::set(t_29, k::margin, V::num(js::fix(rm - (q * uc.n()), 2))); t_29 } };
}) }

/* every cash loan the rule reaches, with what their sales have earned toward it; book is the engine's {state, sales} or the book itself */
pub fn loanSales(book: V) -> V { js::tidy(|| -> V {
    let st: V = js::or(js::or(js::and(book, || book.get(k::state)), || book), || js::objects::new(0));
    let loans: V = if st.get(k::loans).is_arr() { st.get(k::loans) } else { js::arrays::new(0) };
    let sales: V = if js::and(book, || book.get(k::sales)).is_arr() { book.get(k::sales) } else { if st.get(k::sales).is_arr() { st.get(k::sales) } else { js::arrays::new(0) } };
    let times: V = LOAN_SALES().get(k::times);
    let byParty: V = js::sets::new_map();
    let out: V = js::arrays::new(0);
    js::arrays::for_each(loans, &|l: V, _: f64| {
        let from: V = loanSalesFrom(l, st);
        if !from.t() { return; }
        let r: V = loanRepaid(l);
        let lent: f64 = js::fix(js::or0(l.get(k::valueRM).n()), 2);
        let settled: bool = l.get(k::status).is(s!("settled"));
        let owed: f64 = if settled { 0.0 } else { js::fix(js::max(0.0, (lent - r.get(k::cash).n()) - r.get(k::sales).n()), 2) };
        /* the margin it may take: times what is still to clear, and for a settled loan only what its sales already cleared */
        let cap: f64 = js::fix(times.n() * (if settled { r.get(k::sales).n() } else { js::max(0.0, lent - r.get(k::cash).n()) }), 2);
        let x: V = js::objects::lit(&[k::rid, k::party, k::date, k::from, k::times, k::lent, k::cash, k::taken, k::owed, k::settled, k::cap, k::margin, k::rows, k::uncosted], &[js::or(l.get(k::rid), || NULL), l.get(k::party), l.get(k::date), from, times, V::num(lent), r.get(k::cash), r.get(k::sales), V::num(owed), V::bool(settled), V::num(cap), V::num(0.0), js::arrays::new(0), js::arrays::new(0)]);
        js::arrays::push_to(js::or(js::sets::map_get(byParty, l.get(k::party)), || js::sets::map_get(js::sets::map_set(byParty, l.get(k::party), js::arrays::new(0)), l.get(k::party))), x);
        js::arrays::push_to(out, x);
    });
    js::sets::walk(byParty, &|list: V, code: V| {
        js::arrays::sort(list, &|a: V, b: V| -> f64 {
            if js::lt(a.get(k::from), b.get(k::from)) { -(1.0) } else { if js::gt(a.get(k::from), b.get(k::from)) { 1.0 } else { if js::lt(a.get(k::date), b.get(k::date)) { -(1.0) } else { if js::gt(a.get(k::date), b.get(k::date)) { 1.0 } else { rewardRid(a.get(k::rid)) - rewardRid(b.get(k::rid)) } } } }
        });
        let rows: V = js::arrays::sort(js::arrays::filter(js::arrays::map(sales, &|s: V, _: f64| -> V { loanSaleRow(s, code) }), &|a0: V, _: f64| -> bool { a0.t() }), &|a: V, b: V| -> f64 {
            if js::lt(a.get(k::day), b.get(k::day)) { -(1.0) } else { if js::gt(a.get(k::day), b.get(k::day)) { 1.0 } else { rewardRid(a.get(k::rid)) - rewardRid(b.get(k::rid)) } }
        });
        js::arrays::for_each(rows, &|r: V, _: f64| {
            if r.get(k::uncosted).t() {
                js::arrays::for_each(js::arrays::filter(list, &|x: V, _: f64| -> bool { js::le(x.get(k::from), r.get(k::day)) }), &|x: V, _: f64| { js::arrays::push_to(js::on(x.get(k::uncosted), k::push), r.get(k::rid)); });
            }
        });
        /* the oldest loan first takes the net margin of the paid orders from its own day on, in the order they were paid, until it holds its cap; the order
               that fills it passes what is over to the next loan, and an order paid before a loan's day counts for none from there on. So a loss after a loan is
               full comes off what was over, never off the loan, and a loan with nothing to clear takes nothing, a loss included */
        let costed: V = js::arrays::filter(rows, &|r: V, _: f64| -> bool { !(r.get(k::uncosted).t()) });
        let mut i: f64 = 0.0;
        let mut carry: V = NULL;
        for x in js::arrays::Iter::of(list) {
            let mut m: V = V::num(0.0);
            {
                'c31: loop {
                    js::host::turn();
                    'n31: {
                        let mut r: V = UNDEF;
                        if carry.t() {
                            r = carry;
                            carry = NULL;
                        } else if i < js::arrays::length(costed) {
                            let c: V = js::nth(costed, { let t_32 = i; i = t_32 + 1.0; t_32 });
                            r = js::objects::lit(&[k::day, k::rid, k::v], &[c.get(k::day), c.get(k::rid), c.get(k::margin)]);
                        } else { break 'c31; }
                        if js::lt(r.get(k::day), x.get(k::from)) { break 'n31; }
                        if m.n() >= (x.get(k::cap).n() - 0.005) {
                            carry = r;
                            break 'c31;
                        }
                        let room: f64 = js::fix(x.get(k::cap).n() - m.n(), 2);
                        if r.get(k::v).n() > room {
                            m = x.get(k::cap);
                            js::arrays::push_to(js::on(x.get(k::rows), k::push), r.get(k::rid));
                            carry = { let t_33 = js::objects::copy(r, 1); js::objects::set(t_33, k::v, V::num(js::fix(r.get(k::v).n() - room, 2))); t_33 };
                            break 'c31;
                        }
                        m = V::num(js::fix(js::figure(js::add(m, r.get(k::v)), k::toFixed), 2));
                        js::arrays::push_to(js::on(x.get(k::rows), k::push), r.get(k::rid));
                    }
                }
            }
            js::objects::set(x, k::margin, m);
        }
    });
    return js::arrays::map(out, &|x: V, _: f64| -> V {
        /* earned rounds down to the cent, so what is cleared never asks more margin than was made (review L8) */
        let earned: f64 = js::floor(((js::max(0.0, x.get(k::margin).n()) / x.get(k::times).n()) * 100.0) + 0.000001) / 100.0;
        let untaken: f64 = if x.get(k::settled).t() { 0.0 } else { js::fix(js::max(0.0, js::min(x.get(k::owed).n(), earned - x.get(k::taken).n())), 2) };
        let left: f64 = js::fix(js::max(0.0, x.get(k::owed).n() - untaken), 2);
        /* cleared: the part of what is still owed their sales already cover, a share of one (the Counter's bar) */
        return { let t_34 = js::objects::copy(x, 5); js::objects::set(t_34, k::earned, V::num(earned)); js::objects::set(t_34, k::untaken, V::num(untaken)); js::objects::set(t_34, k::left, V::num(left)); js::objects::set(t_34, k::need, V::num(js::fix(left * x.get(k::times).n(), 2))); js::objects::set(t_34, k::cleared, if x.get(k::owed).n() > 0.005 { V::num(js::max(0.0, js::min(1.0, js::fix(untaken / x.get(k::owed).n(), 4)))) } else { V::num(1.0) }); t_34 };
    });
}) }

pub fn loanSalesOf(book: V, rid: V) -> V { js::tidy(|| -> V { return js::or(js::arrays::find(loanSales(book), &|x: V, _: f64| -> bool { js::same(x.get(k::rid), rid) }), || NULL); }) }

pub fn giftEntry(t_35: V) -> V {
    let at: V = js::must(t_35, k::at).get(k::at);
    let product: V = t_35.get(k::product);
    let party: V = t_35.get(k::party);
    let date: V = t_35.get(k::date);
    let qty: V = t_35.get(k::qty);
    let movedUnits: V = js::given(t_35.get(k::movedUnits), || qty);
    let handover: V = js::given(t_35.get(k::handover), || NULL);
    let note: V = js::given(t_35.get(k::note), || NULL);
    let raw: V = t_35.get(k::raw);
    return js::objects::lit(&[k::at, k::r#type, k::party, k::qty, k::total, k::status, k::raw, k::payload], &[at, s!("GIFT"), party, qty, V::num(0.0), s!("inkind"), if raw.is_undef() { js::cat(&[s!("Give "), qty, s!(" unit "), product, s!(" free to "), party, s!(" on "), date]) } else { raw }, js::objects::lit(&[k::mode, k::product, k::party, k::qty, k::date, k::kg, k::handover, k::note], &[s!("gift"), product, party, qty, date, movedUnits, handover, note])]);
}

/* UNITS OUT WITH NO SALE, filed from Salt Admin: own use, a sample or a gift, spillage or damage,
   a delivery that came in short. One word, non-revenue (no reason is chosen); what it was goes in the note. It lands in selfUseLog by
   the drafter's loss mode; the fold's date gate (engine/apply.mjs) decides whether it draws the shelf or explains a count that already found it short. */
pub fn lossEntry(t_36: V) -> V {
    let at: V = js::must(t_36, k::at).get(k::at);
    let product: V = t_36.get(k::product);
    let date: V = t_36.get(k::date);
    let kg: V = t_36.get(k::kg);
    let note: V = js::given(t_36.get(k::note), || NULL);
    return js::objects::lit(&[k::at, k::r#type, k::party, k::qty, k::total, k::status, k::raw, k::payload], &[at, s!("LOSS"), s!("non-revenue"), kg, V::num(0.0), s!("nonrev"), js::cat(&[s!("Out with no sale: "), kg, s!(" unit "), product, s!(" on "), date]), js::objects::lit(&[k::mode, k::product, k::date, k::kg, k::why, k::note], &[s!("loss"), product, date, kg, s!("nonrev"), note])]);
}

pub fn redeemEntry(t_37: V) -> V {
    let at: V = js::must(t_37, k::at).get(k::at);
    let product: V = t_37.get(k::product);
    let party: V = t_37.get(k::party);
    let date: V = t_37.get(k::date);
    let qty: V = t_37.get(k::qty);
    let earned: V = t_37.get(k::earned);
    let applied: V = t_37.get(k::applied);
    let balance: V = t_37.get(k::balance);
    return js::objects::lit(&[k::at, k::r#type, k::party, k::qty, k::total, k::status, k::raw, k::payload], &[at, s!("REDEEM"), party, qty, V::num(0.0), s!("inkind"), js::cat(&[s!("Redeem "), qty, s!(" free unit "), product, s!(" for "), party, s!(" on "), date]), js::objects::lit(&[k::mode, k::product, k::party, k::qty, k::date, k::earned, k::applied, k::balance], &[s!("redeem"), product, party, qty, date, earned, applied, balance])]);
}

pub fn rebateOffsetEntry(t_38: V) -> V {
    let at: V = js::must(t_38, k::at).get(k::at);
    let party: V = t_38.get(k::party);
    let date: V = t_38.get(k::date);
    let sale: V = t_38.get(k::sale);
    let units: V = t_38.get(k::units);
    let rm: V = t_38.get(k::rm);
    let raw: V = t_38.get(k::raw);
    let auto: V = js::given(t_38.get(k::auto), || FALSE);
    return js::objects::lit(&[k::at, k::r#type, k::party, k::qty, k::total, k::status, k::raw, k::payload], &[at, s!("AMEND"), party, V::num(0.0), V::num(0.0), s!("inkind"), if raw.is_undef() { js::cat(&[s!("Rebate offset "), units, s!(" unit for "), party, s!(" against "), js::or(sale.get(k::date), || s!("undated")), s!(" order, "), rm, s!(" settled in kind")]) } else { raw }, { let t_39 = js::objects::copy(if auto.t() { js::objects::lit(&[k::auto], &[TRUE]) } else { js::objects::new(0) }, 8); js::objects::set(t_39, k::mode, s!("amend")); js::objects::set(t_39, k::kind, s!("Correction")); js::objects::set(t_39, k::direction, s!("SELL")); js::objects::set(t_39, k::party, party); js::objects::set(t_39, k::rid, js::or(sale.get(k::rid), || NULL)); js::objects::set(t_39, k::orderKey, ovKey(sale)); js::objects::set(t_39, k::date, date); js::objects::set(t_39, k::fields, js::objects::lit(&[k::settledRM, k::rebate, k::rebateKg], &[V::num(js::fix(js::figure(js::add(V::num(js::or0(sale.get(k::settledRM).n())), rm), k::toFixed), 2)), TRUE, V::num(js::fix(js::figure(js::add(V::num(js::or0(sale.get(k::rebateKg).n())), units), k::toFixed), 2))])); t_39 }]);
}

pub fn addIdEntry(t_40: V) -> V {
    let at: V = js::must(t_40, k::at).get(k::at);
    let code: V = t_40.get(k::code);
    let kind: V = t_40.get(k::kind);
    let parent: V = js::given(t_40.get(k::parent), || NULL);
    let rev: V = js::given(t_40.get(k::rev), || NULL);
    let geo: V = js::given(t_40.get(k::geo), || NULL);
    let tiers: V = js::given(t_40.get(k::tiers), || NULL);
    let unit: V = js::given(t_40.get(k::unit), || NULL);
    let note: V = js::given(t_40.get(k::note), || NULL);
    let introducer: V = js::given(t_40.get(k::introducer), || NULL);
    let raw: V = t_40.get(k::raw);
    return js::objects::lit(&[k::at, k::r#type, k::party, k::qty, k::total, k::status, k::raw, k::payload], &[at, s!("ADDID"), code, NULL, NULL, s!("addid"), if raw.is_undef() { js::cat(&[s!("Add "), code, s!(" to the roster as "), kind, if parent.t() { js::cat(&[s!(" under "), parent]) } else { EMPTY }]) } else { raw }, { let t_41 = js::objects::new(10); js::objects::set(t_41, k::mode, s!("addid")); js::objects::set(t_41, k::code, code); js::objects::set(t_41, k::kind, kind); js::objects::set(t_41, k::parent, parent); js::objects::set(t_41, k::rev, rev); js::objects::set(t_41, k::note, note); js::objects::set(t_41, k::geo, geo); js::objects::set(t_41, k::tiers, tiers); js::objects::assign(t_41, if unit.t() { js::objects::lit(&[k::unit], &[unit]) } else { js::objects::new(0) }); js::objects::assign(t_41, if introducer.t() { js::objects::lit(&[k::introducer], &[introducer]) } else { js::objects::new(0) }); t_41 }]);
}

/* A PARTNER IS AN ASSOCIATE ON HIS OWN PRICE (their partner price, their own schedule, never under COGS). One name-free entry naming a code already on the roster; the
   drafter makes it a roster row carrying partner:true, which the fold files in `partners` and, if they are no associate yet,
   appoints them on the R2 stream with their -R account, so every associate property comes with the standing. */
pub fn partnerEntry(t_42: V) -> V {
    let at: V = js::must(t_42, k::at).get(k::at);
    let code: V = t_42.get(k::code);
    let raw: V = t_42.get(k::raw);
    return js::objects::lit(&[k::at, k::r#type, k::party, k::qty, k::total, k::status, k::raw, k::payload], &[at, s!("PARTNER"), code, NULL, NULL, s!("partner"), if raw.is_undef() { js::cat(&[s!("Make "), code, s!(" a partner: pays their partner price, keeps every associate property")]) } else { raw }, js::objects::lit(&[k::mode, k::code], &[s!("partner"), code])]);
}

/* S5f-5 (Ask A): A HAND EDIT OF THE LEDGER HE APPROVES, for the two common ones the flip would otherwise leave to the laptop: a refund the book still owes marked paid (`refundPaid`, with the day it went back), and a stale
   refund taken off (`refundRemove`). A refund has no id of its own, so it is named by the three things it carries (party, since, amount) and must be the ONE open refund those name. It moves no stock and no sale. */
pub fn editEntry(t_43: V) -> V {
    let at: V = js::must(t_43, k::at).get(k::at);
    let kind: V = t_43.get(k::kind);
    let party: V = t_43.get(k::party);
    let since: V = t_43.get(k::since);
    let amount: V = t_43.get(k::amount);
    let paidOn: V = js::given(t_43.get(k::paidOn), || NULL);
    let note: V = js::given(t_43.get(k::note), || NULL);
    let raw: V = t_43.get(k::raw);
    let next: V = t_43.get(k::next);
    let lot: V = t_43.get(k::lot);
    let onTime: V = t_43.get(k::onTime);
    let quality: V = t_43.get(k::quality);
    let short: V = t_43.get(k::short);
    if js::arrays::includes(CONTACT_KINDS(), kind) {
        return contactEntry(js::objects::lit(&[k::at, k::kind, k::party, k::note, k::next, k::lot, k::onTime, k::quality, k::short, k::raw], &[at, kind, party, note, next, lot, onTime, quality, short, raw]));
    }
    return js::objects::lit(&[k::at, k::r#type, k::party, k::qty, k::total, k::status, k::raw, k::payload], &[at, s!("EDIT"), party, NULL, NULL, s!("edit"), if raw.is_undef() { if kind.is(s!("refundPaid")) { js::cat(&[s!("Mark paid: the "), amount, s!(" refund to "), party, s!(" of "), since, s!(", returned on "), paidOn]) } else { js::cat(&[s!("Remove the "), amount, s!(" refund to "), party, s!(" of "), since, s!(" from the book")]) } } else { raw }, { let t_44 = js::objects::new(7); js::objects::set(t_44, k::mode, s!("edit")); js::objects::set(t_44, k::kind, kind); js::objects::set(t_44, k::party, party); js::objects::set(t_44, k::since, since); js::objects::set(t_44, k::amount, amount); js::objects::assign(t_44, if paidOn.t() { js::objects::lit(&[k::paidOn], &[paidOn]) } else { js::objects::new(0) }); js::objects::assign(t_44, if note.t() { js::objects::lit(&[k::note], &[note]) } else { js::objects::new(0) }); t_44 }]);
}

/* THE PRICE BAND, HIS MARKET SWITCH AND A RE-ANCHORED MEDIAN POINT, an
   edit of the book's MARKET document. marketOff holds every price on the plain Median from the day it is asked for, marketOn lets the move climb
   again from nought, and anchor sets the Median's multiple at a size (the drafter strikes it off the price he typed and the COGS Floor there, so
   his yes answers the multiple; the walk holds the price he typed and the multiple is a record). A point outside the band carries his reason (`why`). It moves no stock, no sale and no cash. */
static mut MARKET_KINDS__: V = UNDEF;
pub fn MARKET_KINDS() -> V { unsafe { MARKET_KINDS__ } }

pub fn marketEditEntry(t_45: V) -> V {
    let at: V = js::must(t_45, k::at).get(k::at);
    let kind: V = t_45.get(k::kind);
    let product: V = js::given(t_45.get(k::product), || s!("salt"));
    let q: V = js::given(t_45.get(k::q), || NULL);
    let price: V = js::given(t_45.get(k::price), || NULL);
    let why: V = js::given(t_45.get(k::why), || NULL);
    let raw: V = t_45.get(k::raw);
    /* off stops demand and stock adding, and the base still follows lots; on adds them again at once */
    let say: V = if kind.is(s!("marketOff")) { js::cat(&[s!("Switch the market off: demand and stock add nothing to the "), product, s!(" Median, which still follows lot cost")]) } else { if kind.is(s!("marketOn")) { s!("Switch the market on: demand and stock add again from the next publish") } else { js::cat(&[s!("Re-anchor the Median: "), price, s!(" at "), q, s!(" unit"), if why.t() { js::cat(&[s!(", outside the band: "), why]) } else { EMPTY }]) } };
    return js::objects::lit(&[k::at, k::r#type, k::party, k::qty, k::total, k::status, k::raw, k::payload], &[at, s!("EDIT"), NULL, NULL, NULL, s!("edit"), if raw.is_undef() { say } else { raw }, js::objects::assign_all(js::objects::lit(&[k::mode, k::kind, k::product], &[s!("edit"), kind, product]), &[if kind.is(s!("anchor")) { js::objects::lit(&[k::q, k::price], &[V::num(q.n()), V::num(price.n())]) } else { js::objects::new(0) }, if why.t() { js::objects::lit(&[k::why], &[why.text()]) } else { js::objects::new(0) }])]);
}

/* the KL day of an entry's moment, the day a switch or a point takes effect from */
pub fn klDayOf(at: V) -> V {
    let t: f64 = js::date_parse(at);
    return if t.is_finite() { js::arrays::slice(js::dates::to_iso(js::dates::new(t + (8.0 * 3600000.0))), 0.0, 10.0) } else { NULL };
}

/* the open refunds an edit's three names pick out: exactly one is an edit that can be applied */
pub fn editRefunds(list: V, p: V) -> V { js::tidy(|| -> V {
    return js::arrays::filter(js::arrays::map(js::or(list, || js::arrays::new(0)), &|r: V, i: f64| -> V { js::arrays::of(&[r, V::num(i)]) }), &|t_46: V, _: f64| -> bool {
        let r: V = js::item(t_46, 0);
        (((r.t() && !(r.get(k::paidOn).t())) && js::same(r.get(k::party), p.get(k::party))) && js::same(r.get(k::since), p.get(k::since))) && (r.get(k::amount).n() == p.get(k::amount).n())
    });
}) }

/* THE CONTACT LOG: A NOTE on a party and a MARK on a lot's delivery, two more kinds of the `edit` entry, each appending ONE row to the
   Book's `contacts` and writing nothing else. A note is {date, party, how:'note', next, note, at}; a mark is {date, party, how:'delivery', lot, onTime, quality, short, note, at}, the keys he gave.
   A mark names its lot as `lot`, never `rid`: the Book keys any row that carries a rid by it across every list, so a mark holding p063 would stand in for p063 itself. They carry no cash, units, total or
   price. `null` is a key not given. contactFault is the ONE check: the Worker's makerEdit, the drafter and the fold's plan each call it over the book they hold, so the three cannot drift. The party is
   the owner code (never a resale account's -R), and a mark's lot must be a purchase whose vendor, by owner code, is that party (p062, sold by CM4-TO-R, is marked from CM4-TO). A row carries its `at`, so two
   like notes on one day stay two rows, and the fold files one `at` once. ctx = {roster, purchases}; purchases null means the lots were not read. */
static mut CONTACT_KINDS__: V = UNDEF;
pub fn CONTACT_KINDS() -> V { unsafe { CONTACT_KINDS__ } }

pub const CONTACT_WORDS: f64 = 300.0;

pub fn contactEntry(t_47: V) -> V {
    let at: V = js::must(t_47, k::at).get(k::at);
    let kind: V = t_47.get(k::kind);
    let party: V = t_47.get(k::party);
    let note: V = t_47.get(k::note);
    let next: V = t_47.get(k::next);
    let lot: V = t_47.get(k::lot);
    let onTime: V = t_47.get(k::onTime);
    let quality: V = t_47.get(k::quality);
    let short: V = t_47.get(k::short);
    let raw: V = t_47.get(k::raw);
    let mark: bool = kind.is(s!("lotMark"));
    let given = move |v: V| -> bool { !v.is_undef() && !v.is_null() };
    return js::objects::lit(&[k::at, k::r#type, k::party, k::qty, k::total, k::status, k::raw, k::payload], &[at, s!("EDIT"), party, NULL, NULL, s!("edit"), if raw.is_undef() { if mark { js::cat(&[s!("Delivery of "), lot, s!(" from "), party]) } else { js::cat(&[s!("Note on "), party]) } } else { raw }, js::objects::assign_all(js::objects::lit(&[k::mode, k::kind, k::party], &[s!("edit"), kind, party]), &[if mark && given(lot) { js::objects::lit(&[k::lot], &[lot]) } else { js::objects::new(0) }, if given(note) { js::objects::lit(&[k::note], &[if note.is_text() { js::text::trim(js::own(note, k::trim)) } else { note }]) } else { js::objects::new(0) }, if !mark && given(next) { js::objects::lit(&[k::next], &[next]) } else { js::objects::new(0) }, if mark && given(onTime) { js::objects::lit(&[k::onTime], &[onTime]) } else { js::objects::new(0) }, if mark && given(quality) { js::objects::lit(&[k::quality], &[quality]) } else { js::objects::new(0) }, if mark && given(short) { js::objects::lit(&[k::short], &[short]) } else { js::objects::new(0) }])]);
}

pub fn contactFault(p: V, ctx: V) -> V { js::tidy(|| -> V {
    let kind: V = js::and(p, || p.get(k::kind));
    let mark: bool = kind.is(s!("lotMark"));
    let word: V = if mark { s!("A delivery mark") } else { s!("A note") };
    let given = move |v: V| -> bool { !v.is_undef() && !v.is_null() };
    if !(js::arrays::includes(CONTACT_KINDS(), kind)) { return js::cat(&[kind.text(), s!(" is not a note or a delivery mark.")]); }
    let keys: V = js::arrays::filter(js::objects::keys_of(p), &|k: V, _: f64| -> bool { (!k.is(s!("mode")) && !k.is(s!("kind"))) && given(js::at(p, k)) });
    if js::arrays::includes(js::objects::keys_of(p), s!("rid")) { return js::cat(&[word, s!(" never carries a rid; a mark names its lot as lot.")]); }
    if js::arrays::some(keys, &|k: V, _: f64| -> bool {
        js::regex::test(r"^(cash|units?|qty|kg|total|price|rate|amount|rm|cost|freight|delivery|paid|paidOn|owed|settledRM|deliveredQty|movedUnits|receivedQty)$", "i", k)
    }) { return js::cat(&[word, s!(" carries no cash, units, total or price.")]); }
    let own: V = if mark { js::arrays::of(&[s!("party"), s!("lot"), s!("onTime"), s!("quality"), s!("short"), s!("note")]) } else { js::arrays::of(&[s!("party"), s!("next"), s!("note")]) };
    if js::arrays::some(keys, &|k: V, _: f64| -> bool { !js::arrays::includes(own, k) }) {
        return js::cat(&[word, s!(" carries only its party, its words and "), if mark { s!("its lot, on time, quality and units short") } else { s!("a follow-up day") }, s!(".")]);
    }
    let roster: V = js::or(js::and(ctx, || ctx.get(k::roster)), || js::arrays::new(0));
    if (!p.get(k::party).is_text() || !(js::arrays::includes(js::on(roster, k::includes), p.get(k::party)))) || isBucket(p.get(k::party)) { return s!("Choose a party on the roster, by its own code and not a resale account's."); }
    let words: V = if given(p.get(k::note)) { p.get(k::note) } else { EMPTY };
    if given(p.get(k::note)) && (!p.get(k::note).is_text() || (p.get(k::note).get(k::length).n() > CONTACT_WORDS)) { return js::cat(&[s!("A note is text of "), V::num(CONTACT_WORDS), s!(" characters at most.")]); }
    if !mark {
        if !(js::text::trim(js::own(words, k::trim)).t()) { return s!("A note needs its words."); }
        if given(p.get(k::next)) && !(((p.get(k::next).is_text() && js::regex::test(r"^[0-9]{4}-[0-9]{2}-[0-9]{2}$", "", p.get(k::next))) && js::date_parse(js::cat(&[p.get(k::next), s!("T00:00:00Z")])).is_finite()) && js::same(js::arrays::slice(js::dates::to_iso(js::dates::from(js::cat(&[p.get(k::next), s!("T00:00:00Z")]))), 0.0, 10.0), p.get(k::next))) { return s!("A follow-up day is a real date in YYYY-MM-DD."); }
    } else {
        let lots: V = js::and(ctx, || ctx.get(k::purchases));
        if !lots.is_arr() { return s!("The lots on the book could not be read, so the mark could not be checked."); }
        let lot: V = if p.get(k::lot).is_text() && p.get(k::lot).t() { js::arrays::find(lots, &|x: V, _: f64| -> bool { x.t() && js::same(x.get(k::rid), p.get(k::lot)) }) } else { NULL };
        if !lot.t() { return s!("Choose a purchase lot the book holds."); }
        if !js::same(ownerCode(lot.get(k::supplier)), p.get(k::party)) { return s!("That lot was bought from another vendor. Mark it from that vendor's page."); }
        if given(p.get(k::onTime)) && !p.get(k::onTime).is_bool() { return s!("On time is yes or no."); }
        if given(p.get(k::quality)) && !(((p.get(k::quality).is_num() && js::whole(p.get(k::quality))) && (p.get(k::quality).n() >= 1.0)) && (p.get(k::quality).n() <= 5.0)) { return s!("Quality is a whole number from 1 to 5."); }
        if given(p.get(k::short)) && !(((p.get(k::short).is_num() && js::finite(p.get(k::short))) && (p.get(k::short).n() >= 0.0)) && (p.get(k::short).n() <= js::or0(lot.get(k::qty).n()))) { return s!("Units short is a figure from nothing up to the lot's units."); }
        if ((!(given(p.get(k::onTime))) && !(given(p.get(k::quality)))) && !(given(p.get(k::short)))) && !(js::text::trim(js::own(words, k::trim)).t()) { return s!("A delivery mark says something: on time, quality, units short or a note."); }
    }
    return EMPTY;
}) }

/* the contacts row an entry files: the day is the Kuala Lumpur day of its moment, the keys only those he gave, never a rid and never the kind */
pub fn contactRow(p: V, at: V) -> V {
    let mark: bool = p.get(k::kind).is(s!("lotMark"));
    let words: V = if p.get(k::note).is_text() { js::text::trim(js::own(p.get(k::note), k::trim)) } else { EMPTY };
    let date: V = klDayOf(at);
    if !mark {
        return js::objects::lit(&[k::date, k::party, k::how, k::next, k::note, k::at], &[date, p.get(k::party), s!("note"), js::or(p.get(k::next), || NULL), words, at]);
    }
    let row: V = js::objects::lit(&[k::date, k::party, k::how, k::lot], &[date, p.get(k::party), s!("delivery"), p.get(k::lot)]);
    if p.get(k::onTime).is_bool() { js::objects::set(row, k::onTime, p.get(k::onTime)); }
    if !p.get(k::quality).nil() { js::objects::set(row, k::quality, p.get(k::quality)); }
    if !p.get(k::short).nil() { js::objects::set(row, k::short, p.get(k::short)); }
    js::objects::set(row, k::note, words);
    js::objects::set(row, k::at, at);
    return row;
}

/* the draft's row (the kind beside the contacts row, so the fold can tell which check to run); the fold files contactRow of it */
pub fn contactDraftRow(at: V, p: V) -> V { return js::objects::assign_all(js::objects::lit(&[k::kind], &[p.get(k::kind)]), &[contactRow(p, at)]); }

pub fn renameEntry(t_48: V) -> V {
    let at: V = js::must(t_48, k::at).get(k::at);
    let from: V = t_48.get(k::from);
    let to: V = t_48.get(k::to);
    let geo: V = js::given(t_48.get(k::geo), || NULL);
    let raw: V = t_48.get(k::raw);
    return js::objects::lit(&[k::at, k::r#type, k::party, k::qty, k::total, k::status, k::raw, k::payload], &[at, s!("RENAME"), from, NULL, NULL, s!("rename"), if raw.is_undef() { js::cat(&[s!("Amend ID: re-key "), from, s!(" to "), to, s!(" wherever the book names it")]) } else { raw }, js::objects::lit(&[k::mode, k::from, k::to, k::geo], &[s!("rename"), from, to, geo])]);
}

pub fn placeEntry(t_49: V) -> V {
    let at: V = js::must(t_49, k::at).get(k::at);
    let places: V = t_49.get(k::places);
    let party: V = js::given(t_49.get(k::party), || NULL);
    let raw: V = t_49.get(k::raw);
    let codes: V = js::objects::keys_of(places);
    return js::objects::lit(&[k::at, k::r#type, k::party, k::qty, k::total, k::status, k::raw, k::payload], &[at, s!("PLACE"), party, NULL, NULL, s!("place"), if raw.is_undef() { js::cat(&[s!("Place "), V::num(js::arrays::length(codes)), if js::arrays::length(codes) == 1.0 { s!(" party") } else { s!(" parties") }, s!(" on the map: "), js::arrays::join(codes, s!(", "))]) } else { raw }, js::objects::lit(&[k::mode, k::places], &[s!("place"), places])]);
}

pub fn ledgerAmendmentEntry(t_50: V) -> V {
    let at: V = js::must(t_50, k::at).get(k::at);
    let row: V = t_50.get(k::row);
    let direction: V = t_50.get(k::direction);
    let kind: V = t_50.get(k::kind);
    let date: V = t_50.get(k::date);
    let cash: V = js::given(t_50.get(k::cash), || V::num(0.0));
    let movedUnits: V = js::given(t_50.get(k::movedUnits), || V::num(0.0));
    let fields: V = t_50.get(k::fields);
    let party: V = js::given(t_50.get(k::party), || if direction.is(s!("BUY")) { row.get(k::supplier) } else { row.get(k::customer) });
    let note: V = js::given(t_50.get(k::note), || NULL);
    let raw: V = t_50.get(k::raw);
    let status: V = t_50.get(k::status);
    let orderCode: V = js::given(t_50.get(k::orderCode), || NULL);
    let sameDay: V = js::given(t_50.get(k::sameDay), || V::bool(js::same(date, row.get(k::date))));
    let undo: V = js::given(t_50.get(k::undo), || NULL);
    if !(js::arrays::includes(js::arrays::of(&[s!("Correction"), s!("Fulfilment"), s!("Cancellation"), s!("Modification"), s!("Default")]), kind)) && !(direction.is(s!("BUY")) && js::arrays::includes(js::arrays::of(&[s!("Payment"), s!("Receipt")]), kind)) { js::host::throw(s!("This amendment kind is retired or unsupported.")); }
    let correction: bool = kind.is(s!("Correction"));
    let cancel: bool = kind.is(s!("Cancellation"));
    let r#mod: bool = kind.is(s!("Modification"));
    return js::objects::lit(&[k::at, k::r#type, k::party, k::qty, k::total, k::status, k::raw, k::payload], &[at, s!("AMEND"), party, if cancel || r#mod { NULL } else { if correction { V::num(0.0) } else { movedUnits } }, if cancel || r#mod { NULL } else { if correction { V::num(0.0) } else { cash } }, js::or(status, || if cancel { s!("cancelled") } else { if correction { s!("corrected") } else { if r#mod { s!("modified") } else { if kind.is(s!("Default")) { s!("defaulted") } else { s!("partial") } } } }), if raw.is_undef() { js::cat(&[kind, s!(" against "), row.get(k::rid), s!(" for "), party, s!(" on "), date]) } else { raw }, { let t_51 = js::objects::new(15); js::objects::set(t_51, k::mode, s!("amend")); js::objects::set(t_51, k::direction, direction); js::objects::set(t_51, k::party, party); js::objects::set(t_51, k::product, js::or(row.get(k::product), || s!("salt"))); js::objects::set(t_51, k::rid, js::or(row.get(k::rid), || NULL)); js::objects::set(t_51, k::orderKey, ovKey(row)); js::objects::set(t_51, k::date, date); js::objects::set(t_51, k::kind, kind); js::objects::set(t_51, k::orderCode, orderCode); js::objects::set(t_51, k::linkTo, NULL); js::objects::set(t_51, k::assoc, NULL); js::objects::set(t_51, k::downstream, NULL); js::objects::set(t_51, k::sameDay, sameDay); js::objects::set(t_51, k::note, note); js::objects::assign(t_51, if correction { { let t_52 = js::objects::new(6); js::objects::set(t_52, k::fields, { let t_53 = js::objects::copy(fields, 0); t_53 }); js::objects::set(t_52, k::qty, V::num(0.0)); js::objects::set(t_52, k::total, V::num(0.0)); js::objects::set(t_52, k::cash, V::num(0.0)); js::objects::set(t_52, k::kg, V::num(0.0)); js::objects::assign(t_52, if !undo.nil() { js::objects::lit(&[k::undo], &[undo]) } else { js::objects::new(0) }); t_52 } } else { if r#mod { js::objects::lit(&[k::newTotal, k::newQty, k::wasTotal, k::wasQty, k::qty, k::total, k::cash, k::kg], &[cash, movedUnits, row.get(k::total), row.get(k::qty), NULL, NULL, NULL, NULL]) } else { if cancel { js::objects::lit(&[k::qty, k::total, k::cash, k::kg], &[NULL, NULL, NULL, NULL]) } else { js::objects::lit(&[k::qty, k::total, k::cash, k::kg], &[movedUnits, cash, cash, movedUnits]) } } }); t_51 }]);
}

/* ---- the row helpers, verbatim from the desk ---- */
/* ============ HIS INSTRUCTION: THE PRICE AND THE CARRIAGE ARE SEPARATE ============
   "Please completely separate sell price and delivery price, from the ledger, enter, statement,
   order. Do the same for buy price and freight."
   A SALE'S `total` IS THE GOODS ALONE NOW, and `delivery` sits BESIDE it, which is the convention a
   purchase has always had. Until today the two sides carried opposite conventions and both failure
   modes had just been seen on the live book within a day: p025 double-counted its freight because a
   purchase's sits beside the total and a person added it in as well, and s172 absorbed its carriage
   into the rate because a sale's had nowhere else to go, reading 52.50 a unit against 90.
   WHAT THEY OWE IS THE GOODS PLUS THE CARRIAGE, which is what txPrice answers and what every
   reading of what is owed, paid, advanced or deferred is struck on. The rate is txGoods over the
   quantity and is now the total itself, so the derivation that used to be written out in twelve
   places is written in none. */
pub fn txOwed(s: V) -> f64 { return js::or0(s.get(k::total).n()) + js::or0(s.get(k::delivery).n()); }

pub fn txPrice(s: V) -> f64 { return if s.get(k::qty).n() > 0.0 { txOwed(s) / s.get(k::qty).n() } else { 0.0 }; }

pub fn txPaid(s: V) -> V { return js::add(js::or(s.get(k::cash), || V::num(0.0)), js::or(s.get(k::settledRM), || V::num(0.0))); }

/* the goods half of an order; the rate a unit was sold at is this over the quantity.
   It IS the total too, the carriage standing beside it. Kept as a named
   function rather than inlined, because every reader that means "the goods" should say so: a
   bare `total` reads the same as what they owe, and the two differ the day the convention changes. */
pub fn txGoods(s: V) -> f64 { return js::n_or0(s.get(k::total)); }

/* S11 11.9: WHAT AN ORDER CLOSED SHORT COMES TO, the goods at the rate agreed pro rata to the units that went, to 2 places.
   The ONE copy: the desk's card shows it and the desk Worker sends it to the site as a stated figure, the site pricing
   nothing. Whether a short close charges this or their card at the size that went awaits his word. */
pub fn closeGoods(total: f64, qty: f64, n: f64) -> f64 {
    let _r = js::Region::new();
    return if qty > 0.0 { js::fix((js::or0(total) * n) / qty, 2) } else { 0.0 };
}

pub fn txDeliv(s: V) -> V { return js::add(js::or(s.get(k::deliveredQty), || V::num(0.0)), js::or(s.get(k::settledKg), || V::num(0.0))); }

/* ====== COST IS ABSOLUTE ================
   A sale's `cost` is the cost of the order, stored as a person states it, and the cost
   of a movement is stored on the step that moved it, `amend[i].cost`, also. It is never an
   amount per unit: readers would each multiply it by a quantity of their own choosing. The
   unit cost is DERIVED here, once, and nothing else divides. `fallback` is what a row with
   no stated cost is costed at, the caller's shelf figure, so the fallback stays the caller's
   and the derivation stays here. A row with no quantity has no unit cost. */
pub fn txCost(s: V) -> V { return if !s.get(k::cost).nil() { V::num(s.get(k::cost).n()) } else { NULL }; }

pub fn txUnitCost(s: V, fallback: V) -> V {
    return if !s.get(k::cost).nil() && (s.get(k::qty).n() > 0.0) { V::num(s.get(k::cost).n() / s.get(k::qty).n()) } else { if fallback.nil() { NULL } else { fallback } };
}

pub fn txPhys(s: V) -> V { return js::or(s.get(k::deliveredQty), || V::num(0.0)); }

pub fn txEffDeliv(s: V) -> V { return js::add(txDeliv(s), js::or(s.get(k::advanceUnits), || V::num(0.0))); }

/* A DEFAULTED SALE IS WRITTEN OFF, not carried: carried as gross owed, the desk would go on chasing it,
   counting it against the party's credit and offering the party more. What a defaulted sale still has out and unpaid
   is written off: txAdvance reads nothing owed on it, as poOwed reads nothing owed on a defaulted lot, and txWrittenOff carries the figure to every reading of what was LOST, so no loss leaves the book. */
pub fn txUnpaidOut(s: V) -> f64 {
    let _r = js::Region::new();
    return js::max(0.0, (js::n_or0(s.get(k::deliveredQty)) * txPrice(s)) - txPaid(s).n());
}

pub fn txAdvance(s: V) -> f64 { return if s.get(k::defaulted).t() { 0.0 } else { txUnpaidOut(s) }; }

/* here so the desk and the Worker share it: a reward priced on the goods rate, the units never over what was sold, the amount never over what is owed */
pub fn offsetFor(s: V, free: f64, cap: f64) -> V {
    let owe: f64 = txAdvance(s);
    let q: f64 = js::or0(s.get(k::qty).n());
    let rate: f64 = if q > 0.0 { txGoods(s) / q } else { 0.0 };
    let offUnits: f64 = js::fix(js::min(js::min(js::min(free, cap), q), if rate > 0.0 { owe / rate } else { 0.0 }), 2);
    return js::objects::lit(&[k::offUnits, k::offRM], &[V::num(offUnits), V::num(js::fix(js::min(owe, rate * offUnits), 2))]);
}

pub fn txWrittenOff(s: V) -> f64 { return if s.get(k::defaulted).t() { txUnpaidOut(s) } else { 0.0 }; }

/* OVERDUE IS COUNTED FROM THE DAY THE GOODS WERE COLLECTED OR DELIVERED. txUnpaidSince
   names that day for the goods still unpaid: the handovers walked in date order against the units the money covers,
   the day of the first handover that goes past them, so money paid for the first units starts no clock and a later
   handover restarts none. A unit step carries its own day: a Fulfilment moving units, or a Correction restating what
   moved, which the fold writes with the difference (a reversal's is negative). Units handed over
   with no step of their own (a Correction folded before 28 Sep 2026) go on deliveredOn, the last handover's day, else on
   the row's date. Null where nothing handed over is unpaid (txAdvance: a write-off or a cancelled row owes nothing),
   and where no day is known. */
pub fn txUnpaidSince(s: V) -> V { js::tidy(|| -> V {
    if (!s.t() || s.get(k::cancelled).t()) || !(txAdvance(s) > 0.009) { return NULL; }
    let p: f64 = txPrice(s);
    let paidU: f64 = if p > 0.0 { txPaid(s).n() / p } else { 0.0 };
    let mut cum: V = V::num(0.0);
    for x in js::arrays::Iter::of(txHandSteps(s)) {
        cum = js::add(cum, x.get(k::u));
        if cum.n() > (paidU + 0.0001) { return js::or(x.get(k::d), || NULL); }
    }
    return NULL;
}) }

pub fn now() -> V { V::num(js::host::now()) }

pub fn textOrder(a: V, b: V) -> f64 { return if js::lt(a, b) { -(1.0) } else { if js::gt(a, b) { 1.0 } else { 0.0 } }; }

pub fn txHandSteps(s: V) -> V { js::tidy(|| -> V {
    let phys: f64 = txPhys(s).n();
    let steps: V = js::arrays::map(js::arrays::filter(js::or(s.get(k::amend), || js::arrays::new(0)), &|a: V, _: f64| -> bool {
        ((a.t() && a.get(k::date).t()) && !(a.get(k::undone).t())) && ((a.get(k::kind).is(s!("Fulfilment")) && (a.get(k::kg).n() > 0.0001)) || (a.get(k::kind).is(s!("Correction")) && (js::abs(js::or0(a.get(k::kg).n())) > 0.0001)))
    }), &|a: V, _: f64| -> V { js::objects::lit(&[k::d, k::u, k::dated], &[a.get(k::date).text(), V::num(a.get(k::kg).n()), TRUE]) });
    let rest: f64 = phys - js::arrays::reduce(steps, &|t: V, x: V, _: f64| -> V { js::add(t, x.get(k::u)) }, V::num(0.0)).n();
    if rest > 0.0001 {
        js::arrays::push_to(steps, js::objects::lit(&[k::d, k::u, k::dated], &[js::or(js::or(s.get(k::deliveredOn), || s.get(k::date)), || EMPTY), V::num(rest), V::bool(!(!(s.get(k::deliveredOn).t())))]));
    }
    js::arrays::sort(steps, &|a: V, b: V| -> f64 { textOrder(a.get(k::d), b.get(k::d)) });
    let held: V = js::arrays::new(0);
    let drop = move |mut n: f64| {
        while (n > 0.0001) && js::t(js::arrays::length(held)) {
            js::host::turn();
            let x: V = js::nth(held, js::arrays::length(held) - 1.0);
            let t: f64 = js::min(n, x.get(k::u).n());
            js::objects::set(x, k::u, V::num(x.get(k::u).n() - t));
            n = n - t;
            if x.get(k::u).n() <= 0.0001 { js::arrays::pop(held); }
        }
    };
    for x in js::arrays::Iter::of(steps) {
        if x.get(k::u).n() > 0.0 { js::arrays::push_to(held, js::objects::lit(&[k::d, k::u, k::dated], &[x.get(k::d), x.get(k::u), x.get(k::dated)])); } else { drop(-x.get(k::u).n()); }
    }
    drop(js::arrays::reduce(held, &|t: V, x: V, _: f64| -> V { js::add(t, x.get(k::u)) }, V::num(0.0)).n() - phys);
    return held;
}) }

/* V5c: HOW LATE EACH ROW WAS PAID, in days from its handover. Every row the party owns
   (their bucket included), not cancelled and not a gift, whose every handover is dated. Paid in full: each stage of the
   handover is covered by the money in the order it came (the trail, what came with the row on its own date), and the
   row's delay is its latest-covered stage's; paid on a stated day with no trail, that day less the first handover.
   A row paid on a day only assumed counts neither way. Unpaid with goods out, the days since txUnpaidSince, listed
   only once past the term (`open`). A write-off is a delay of the lock, dated its first handover plus the lock. Paid
   ahead reads 0. Days are calendar dates. */
pub fn dayNo(d: V) -> f64 {
    let _r = js::Region::new();
    js::round(js::date_parse(js::cat(&[js::arrays::slice(d.text(), 0.0, 10.0), s!("T00:00:00Z")])) / 86400000.0)
}

pub fn dayIso(n: f64) -> V { js::arrays::slice(js::dates::to_iso(js::dates::new(n * 86400000.0)), 0.0, 10.0) }

pub fn payDelays(sales: V, party: V, today: V, rules: V) -> V { js::tidy(|| -> V {
    let R: V = js::or(rules, || js::objects::new(0));
    let term: f64 = if !R.get(k::holdDays).nil() { R.get(k::holdDays).n() } else { 1.0 };
    let lock: f64 = if !R.get(k::lockDays).nil() { R.get(k::lockDays).n() } else { 4.0 };
    let out: V = js::arrays::new(0);
    js::arrays::for_each(js::or(sales, || js::arrays::new(0)), &|s: V, _: f64| {
        if (((!s.t() || s.get(k::cancelled).t()) || s.get(k::goodwill).t()) || !(ownsCode(party, s.get(k::customer)))) || !(txOwed(s) > 0.0) { return; }
        let held: V = txHandSteps(s);
        if !(js::t(js::arrays::length(held))) || js::arrays::some(held, &|x: V, _: f64| -> bool { !(x.get(k::dated).t()) || !(x.get(k::d).t()) }) { return; }
        let first: V = js::nth(held, 0.0).get(k::d);
        let base: V = js::objects::lit(&[k::date, k::d], &[js::or(s.get(k::date), || NULL), first]);
        if s.get(k::defaulted).t() {
            js::arrays::push_to(out, js::objects::assign_all(base, &[js::objects::lit(&[k::on, k::days, k::open], &[dayIso(dayNo(first) + lock), V::num(lock), FALSE])]));
            return;
        }
        let t: V = txDates(s);
        if t.get(k::fullPaid).t() && t.get(k::pSrc).is(s!("stated")) {
            js::arrays::push_to(out, js::objects::assign_all(base, &[js::objects::lit(&[k::on, k::days, k::open], &[t.get(k::pOn), V::num(js::max(0.0, dayNo(t.get(k::pOn)) - dayNo(first))), FALSE])]));
            return;
        }
        if t.get(k::fullPaid).t() && t.get(k::pSrc).is(s!("trail")) {
            let p: f64 = txPrice(s);
            let steps: V = js::arrays::map(js::arrays::filter(js::or(s.get(k::amend), || js::arrays::new(0)), &|a: V, _: f64| -> bool { (a.t() && !(a.get(k::undone).t())) && (a.get(k::cash).n() > 0.0001) }), &|a: V, _: f64| -> V { js::objects::lit(&[k::d, k::rm], &[js::or(a.get(k::date), || s.get(k::date)).text(), V::num(a.get(k::cash).n())]) });
            let firstS_: f64 = txPaid(s).n() - js::arrays::reduce(steps, &|a: V, x: V, _: f64| -> V { js::add(a, x.get(k::rm)) }, V::num(0.0)).n();
            let pays: V = js::arrays::sort(js::arrays::concat(if firstS_ > 0.009 { js::arrays::of(&[js::objects::lit(&[k::d, k::rm], &[s.get(k::date).text(), V::num(firstS_)])]) } else { js::arrays::new(0) }, &[steps]), &|a: V, b: V| -> f64 { textOrder(a.get(k::d), b.get(k::d)) });
            let mut days: f64 = 0.0;
            let mut cum: f64 = 0.0;
            let mut paid: V = V::num(0.0);
            let mut i: f64 = 0.0;
            for x in js::arrays::Iter::of(held) {
                cum = cum + (x.get(k::u).n() * p);
                while (i < js::arrays::length(pays)) && (paid.n() < (cum - 0.009)) {
                    js::host::turn();
                    paid = js::add(paid, js::nth(pays, i).get(k::rm));
                    i = i + 1.0;
                }
                let by: V = if (paid.n() >= (cum - 0.009)) && (i > 0.0) { js::nth(pays, i - 1.0).get(k::d) } else { t.get(k::pOn) };
                days = js::max(days, dayNo(by) - dayNo(x.get(k::d)));
            }
            js::arrays::push_to(out, js::objects::assign_all(base, &[js::objects::lit(&[k::on, k::days, k::open], &[t.get(k::pOn), V::num(js::max(0.0, days)), FALSE])]));
            return;
        }
        if txAdvance(s) > 0.009 {
            let since: V = txUnpaidSince(s);
            if !since.t() { return; }
            let days: f64 = dayNo(today) - dayNo(since);
            if days > term {
                js::arrays::push_to(out, js::objects::assign_all(base, &[js::objects::lit(&[k::on, k::days, k::open], &[js::arrays::slice(today.text(), 0.0, 10.0), V::num(days), TRUE])]));
            }
        }
    });
    return out;
}) }

/* THE LATE PAYER'S OFFER, walked over those delays by the day each was settled (a delay before a prompt payment on the
   same day). On time is paid within the term (RULES.holdDays, his answer); a short delay is past it and under the lock
   (RULES.lockDays), a long one the lock or more. It turns on at one long delay, or at a second short delay within
   RULES.lateWindowDays of the one before; one payment on time turns it off. Within the window after that, any delay turns
   it on again, and then it takes RULES.lateResetRepeat payments on time in a row. It prices
   nothing; the suggested % reads it. `late` and `run` are V5b2c's reading of the same walk, for PREPAY after lateness:
   whether any delay is in the history, and how many payments on time follow the last. */
pub fn lateOffer(delays: V, rules: V) -> V { js::tidy(|| -> V {
    let R: V = js::or(rules, || js::objects::new(0));
    let term: f64 = if !R.get(k::holdDays).nil() { R.get(k::holdDays).n() } else { 1.0 };
    let lock: f64 = if !R.get(k::lockDays).nil() { R.get(k::lockDays).n() } else { 4.0 };
    let win: f64 = if !R.get(k::lateWindowDays).nil() { R.get(k::lateWindowDays).n() } else { 90.0 };
    let rep: f64 = if !R.get(k::lateResetRepeat).nil() { R.get(k::lateResetRepeat).n() } else { 3.0 };
    let kind = move |x: V| -> V { if x.get(k::days).n() <= term { s!("prompt") } else { if x.get(k::days).n() >= lock { s!("long") } else { s!("short") } } };
    let ev: V = js::arrays::sort(js::arrays::map(js::or(delays, || js::arrays::new(0)), &|x: V, _: f64| -> V { js::objects::assign_all(js::objects::lit(&[k::k], &[kind(x)]), &[x]) }), &|a: V, b: V| -> f64 {
        js::or_n(js::or_n(textOrder(a.get(k::on).text(), b.get(k::on).text()), || js::nb(a.get(k::k).is(s!("prompt"))) - js::nb(b.get(k::k).is(s!("prompt")))), || textOrder(a.get(k::d).text(), b.get(k::d).text()))
    });
    let mut on: bool = false;
    let mut need: f64 = 0.0;
    let mut streak: f64 = 0.0;
    let mut why: V = NULL;
    let mut last: V = NULL;
    let mut resetOn: V = NULL;
    let mut lastShort: V = NULL;
    let mut everLate: bool = false;
    let mut run: f64 = 0.0;
    'c60: for e in js::arrays::Iter::of(ev) {
        let n: f64 = dayNo(e.get(k::on));
        if e.get(k::k).is(s!("prompt")) { run = run + 1.0; } else {
            everLate = true;
            run = 0.0;
        }
        if on {
            if e.get(k::k).is(s!("prompt")) {
                if { let t_61 = streak + 1.0; streak = t_61; t_61 } >= need {
                    on = false;
                    resetOn = V::num(n);
                    lastShort = NULL;
                    streak = 0.0;
                }
            } else {
                streak = 0.0;
                last = e;
            }
            continue 'c60;
        }
        if e.get(k::k).is(s!("prompt")) { continue 'c60; }
        if !resetOn.nil() && ((n - resetOn.n()) <= win) {
            on = true;
            need = rep;
            why = s!("repeat");
        } else if e.get(k::k).is(s!("long")) {
            on = true;
            need = 1.0;
            why = s!("long");
        } else if !lastShort.nil() && ((n - lastShort.n()) <= win) {
            on = true;
            need = 1.0;
            why = s!("shorts");
        } else {
            lastShort = V::num(n);
            continue 'c60;
        }
        last = e;
        streak = 0.0;
        lastShort = NULL;
    }
    return if on { js::objects::lit(&[k::on, k::need, k::streak, k::why, k::days, k::open, k::since, k::late, k::run], &[TRUE, V::num(need), V::num(streak), why, last.get(k::days), V::bool(!(!(last.get(k::open).t()))), last.get(k::on), V::bool(everLate), V::num(run)]) } else { js::objects::lit(&[k::on, k::late, k::run], &[FALSE, V::bool(everLate), V::num(run)]) };
}) }

/* A CANCELLED ORDER OWES NO SALT, as txPendUnits, txPendUnitsRaw and txPendRM below also guard.
   txDeferUnits turns MONEY into a claim on the shelf: it asks how much salt has
   been paid for and not yet handed over, so without the guard a cancelled order paid in full would answer the
   whole quantity, the desk saying it owes that salt while txStat on the SAME ROW says `Refund due`,
   and the false claim would drive a purchase.
   THE PURCHASE SIDE TAKES THIS EXACT SHAPE: poRecvUnits and poOpenUnits,
   with poCash deliberately left unguarded because money that left the bank still left it. This
   is the sale-side mirror, and txPaid stays unguarded for the same reason: the cash is real, it
   is simply a refund due rather than salt owed.
   AND MONEY PAST THE ORDER IS NO SALT EITHER: 5 units for 455 paid 480 and all handed over
   would read 480/91 = 5.27 units paid for, so 0.27 unit owed out; the 25 is their credit
   (creditOf), never a claim on the shelf. The units paid for stop at the units ordered. */
pub fn txDeferUnits(s: V) -> f64 {
    let _r = js::Region::new();
    if s.get(k::cancelled).t() { return 0.0; }
    let p: f64 = txPrice(s);
    if !(p > 0.0) { return 0.0; }
    return js::max(0.0, js::min(js::or0(s.get(k::qty).n()), txPaid(s).n() / p) - txEffDeliv(s).n());
}

pub fn txPendUnits(s: V) -> f64 {
    let _r = js::Region::new();
    if s.get(k::cancelled).t() { return 0.0; }
    return js::max(0.0, js::fix((s.get(k::qty).n() - txEffDeliv(s).n()) - txDeferUnits(s), 2));
}

pub fn txPendUnitsRaw(s: V) -> f64 {
    let _r = js::Region::new();
    if s.get(k::cancelled).t() { return 0.0; }
    return js::max(0.0, (s.get(k::qty).n() - txEffDeliv(s).n()) - txDeferUnits(s));
}

pub fn txPendRM(s: V) -> f64 {
    let _r = js::Region::new();
    if s.get(k::cancelled).t() { return 0.0; }
    let p: f64 = txPrice(s);
    if !(p > 0.0) { return 0.0; }
    return js::fix(js::max(0.0, (s.get(k::qty).n() - txEffDeliv(s).n()) - txDeferUnits(s)) * p, 2);
}

pub fn txStat(t: V) -> V {
    /* THE SAME MONEY, SETTLED TWO WAYS, MUST READ THE SAME WAY. A cancelled row's money is
         cash plus settledRM, as for every other row (txPaid is the one rule for it). Measured on
         t.cash alone, a cancelled order the customer had settled in kind would report `Unpaid`, which
         says the business owes nothing, when it holds that customer's value and owes it back,
         while cash says `Refund due` on the identical figure.
         `deliv` STAYS HARDCODED and that is deliberate rather than an oversight: the fold refuses to
         record a movement against a cancelled row and refuses to cancel a row that has moved, so
         a cancelled row carrying delivery cannot be written.
         If those guards ever come off, this is the line that goes with them. */
    if t.get(k::cancelled).t() {
        return js::objects::lit(&[k::order, k::cls, k::pay, k::deliv], &[s!("Cancelled"), s!("def"), if txPaid(t).n() > 0.009 { s!("Refund due") } else { s!("Unpaid") }, s!("Undelivered")]);
    }
    let paid: f64 = js::add(js::or(t.get(k::cash), || V::num(0.0)), js::or(t.get(k::settledRM), || V::num(0.0))).n();
    let del: f64 = js::add(js::or(t.get(k::deliveredQty), || V::num(0.0)), js::or(t.get(k::settledKg), || V::num(0.0))).n();
    /* A ZERO-VALUE ROW IS PAID IN FULL BY DEFINITION. payFull required total>0, so the
         first free unit ever handed over read as Open - Advance: salt out, nothing in,
         therefore money owed. Nothing was owed. There is no price to meet, so the test is
         met. Without this a rebate redemption sits on the books for ever as a debt.
         AND A ZERO IS NOT ALWAYS THAT ZERO. An order can be agreed before its price is
         struck, and the rule above would read it as settled in full: Pending, Paid, nothing
         owed, on a row where the whole point is that the figure is not decided. `unpriced` says
         which of the two a zero is. It can never be paid, because there is nothing yet to pay,
         so payFull is false and the label says so. Everything downstream then behaves: undated
         with nothing moved it is Pending and counts nowhere, and if goods go out before a price
         is agreed it becomes Open - Advance, which is exactly what that would be. */
    let owedT: f64 = txOwed(t);
    let payFull: bool = if t.get(k::unpriced).t() { false } else { if owedT <= 0.009 { true } else { paid >= (owedT - 0.009) } };
    let payNone: bool = paid <= 0.009;
    let delFull: bool = (t.get(k::qty).n() > 0.0) && (del >= (t.get(k::qty).n() - 0.009));
    let delNone: bool = del <= 0.009;
    let pay: V = if t.get(k::unpriced).t() { s!("Unpriced") } else { if payFull { s!("Paid") } else { if payNone { s!("Unpaid") } else { s!("Partial") } } };
    let deliv: V = if delFull { s!("Delivered") } else { if delNone { s!("Undelivered") } else { s!("Partial") } };
    let mut order: V = if payFull && delFull { s!("Completed") } else { if payNone && delNone { s!("Pending") } else { s!("Open") } };
    if order.is(s!("Open")) {
        let paidFrac: f64 = if owedT > 0.0 { paid / owedT } else { 0.0 };
        let delivFrac: f64 = if t.get(k::qty).n() > 0.0 { del / t.get(k::qty).n() } else { 0.0 };
        if delivFrac > (paidFrac + 1e-9) { order = s!("Open · Advance"); } else if paidFrac > (delivFrac + 1e-9) { order = s!("Open · Deferred"); }
    }
    let mut cls: V = if order.is(s!("Completed")) { s!("paid") } else { if order.is(s!("Pending")) { s!("pendingt") } else { s!("open") } };
    if (((t.get(k::settle).is(s!("barter")) || t.get(k::waived).t()) || t.get(k::rebate).t()) && payFull) && delFull {
        order = s!("In-Kind");
        cls = s!("inkind");
    }
    /* A DEFAULTED SALE READS Default, AS A DEFAULTED LOT DOES IN poStat.
         Unread, the flag leaves the row at Open. Advance, the Ledger's Default filter matches
         nothing, and the Approve card paints a written-off debt in the design system's word for
         settled. pay and deliv are left as computed, because they are still true: unpaid, and
         delivered. Only the order word and its class change. It sits AFTER cancelled, which
         returns above and wins, and after In-Kind, which cannot coincide with it because In-Kind
         requires payFull. */
    if t.get(k::defaulted).t() {
        order = s!("Default");
        cls = s!("def");
    }
    return js::objects::lit(&[k::order, k::cls, k::pay, k::deliv], &[order, cls, pay, deliv]);
}

pub fn txDates(s: V) -> V { js::tidy(|| -> V {
    let am: V = js::arrays::filter(js::or(s.get(k::amend), || js::arrays::new(0)), &|a: V, _: f64| -> bool { a.t() && !(a.get(k::undone).t()) });
    let unitSteps: V = js::arrays::filter(am, &|a: V, _: f64| -> bool { a.get(k::kind).is(s!("Fulfilment")) && (a.get(k::kg).n() > 0.0001) });
    let cashSteps: V = js::arrays::filter(am, &|a: V, _: f64| -> bool { a.get(k::cash).n() > 0.0001 });
    let phys: f64 = txPhys(s).n();
    let eff: f64 = txEffDeliv(s).n();
    let paid: f64 = txPaid(s).n();
    let owedS: f64 = txOwed(s);
    let full: bool = (s.get(k::qty).n() > 0.0) && (eff >= (s.get(k::qty).n() - 0.01));
    let fullPaid: bool = (owedS > 0.0) && (paid >= (owedS - 0.01));
    let mut dOn: V = NULL;
    let mut dSrc: V = NULL;
    let mut pOn: V = NULL;
    let mut pSrc: V = NULL;
    if s.get(k::cancelled).t() { return js::objects::lit(&[k::dOn, k::dSrc, k::pOn, k::pSrc, k::full, k::fullPaid], &[NULL, s!("cancelled"), NULL, s!("cancelled"), FALSE, FALSE]); }
    if eff > 0.0001 {
        if !full { dSrc = s!("partial"); } else if js::t(js::arrays::length(unitSteps)) {
            dOn = js::or(js::nth(unitSteps, js::arrays::length(unitSteps) - 1.0).get(k::date), || s.get(k::date));
            dSrc = s!("trail");
        } else if s.get(k::deliveredOn).t() {
            dOn = s.get(k::deliveredOn);
            dSrc = s!("stated");
        } else if (phys > 0.0001) || (eff > 0.0001) {
            dOn = s.get(k::date);
            dSrc = s!("assumed");
        }
    } else { dSrc = s!("undelivered"); }
    if paid > 0.0001 {
        if !fullPaid { pSrc = s!("partial"); } else if js::t(js::arrays::length(cashSteps)) {
            pOn = js::or(js::nth(cashSteps, js::arrays::length(cashSteps) - 1.0).get(k::date), || s.get(k::date));
            pSrc = s!("trail");
        } else if s.get(k::paidOn).t() {
            pOn = s.get(k::paidOn);
            pSrc = s!("stated");
        } else {
            pOn = s.get(k::date);
            pSrc = s!("assumed");
        }
    } else { pSrc = s!("unpaid"); }
    return js::objects::lit(&[k::dOn, k::dSrc, k::pOn, k::pSrc, k::full, k::fullPaid], &[dOn, dSrc, pOn, pSrc, V::bool(full), V::bool(fullPaid)]);
}) }

pub fn poRecvUnits(p: V) -> V {
    /* A CANCELLED LOT IS NOT A LOT. Nothing here tested it, so a cancelled purchase kept its
         units in stock, its cost in the basis and its quantity in "still to arrive", while the control
         that cancelled it promised in its own hint that the row leaves every figure on the desk. The
         cancellation gate only lets a lot be cancelled when nothing has arrived, so on today's book
         this changes no figure; it is the state the gate ADMITS that this closes. */
    if p.get(k::cancelled).t() { return V::num(0.0); }
    if p.get(k::defaulted).t() { return V::num(0.0); }
    /* a PENDING lot is agreed and nothing more: no money has moved and no salt has landed,
         so it must not be read as received. Without this it defaults to fully received and
         silently walks into stock, the cost basis and therefore every margin on the desk. */
    if p.get(k::pending).t() { return V::num(0.0); }
    if !p.get(k::receivedQty).nil() { return V::num(js::max(0.0, js::min(p.get(k::receivedQty).n(), p.get(k::qty).n()))); }
    return if p.get(k::inTransit).t() { V::num(0.0) } else { p.get(k::qty) };
}

/* DELIBERATELY NO CANCELLED TEST, and this is the one of the four that must not have one.
   Money that left the bank still left it: the desk already states that rule beside outRM, "a
   defaulted lot was still paid for". A cancelled lot that was paid for is a REFUND DUE from the
   supplier, which is what the sale side calls it, and zeroing the payment here would erase the
   fact rather than record the claim. What a cancelled lot must not do is look like an unpaid
   BILL, and billsOut is where that is handled. */
pub fn poCash(p: V) -> f64 {
    if p.get(k::pending).t() { return 0.0; }
    if !p.get(k::cash).nil() { return p.get(k::cash).n(); }
    return if p.get(k::status).is(s!("paid")) { p.get(k::total).n() } else { 0.0 };
}

pub fn poLive(p: V) -> bool { return (!(p.get(k::pending).t()) && !(p.get(k::defaulted).t())) && !(p.get(k::cancelled).t()); }

/* ====== WHAT A LOT IS ====================================================
   The lot's status sits here beside the sale's (txStat), so the two answer the same
   questions alike; kept apart they drift. The desk's ledgerBuy is a one-line wrapper, as
   txStat is.
     CANCELLED: it needs its own branch. poCash is deliberately unguarded, because money
     that left the bank has left it, so without one a cancelled lot already paid for reads Paid
     and Undelivered and falls through to `Open - Deferred`, which on a purchase says the
     supplier owes you SALT on an order that is off. The supplier owes you the MONEY. Same
     words as on the sale. Three sites in the Ledger's own card render test for
     si.order==='Cancelled': ledFinal, `completed`, stateCls.
     UNPRICED: `paid>=total-0.009` on a total of nothing is `0>=-0.009`, which is true, so
     without the test a lot agreed before its price was struck reads Paid, and once the salt
     lands Completed: settled, nothing owed, on a row whose whole point is that the figure is
     not decided. txStat answers `Unpriced` here. Only the two pay predicates differ for it.
   `deliv` IS HARDCODED ON BOTH TERMINAL BRANCHES, deliberately, and on the same footing as
   txStat's: applyAmend refuses to cancel a lot that has received (it picks the ruler by
   direction) and correctionFaults refuses cancelled-and-moved on either side, so a
   cancelled lot carrying delivery cannot be written. If those guards come off, this goes
   with them.
   AND `pay` ON THE DEFAULT BRANCH IS MEASURED, not asserted: a flat 'Paid' is false the
   moment the flag is set on a lot that never paid. */
pub fn poStat(p: V) -> V {
    let paid: f64 = poCash(p);
    if p.get(k::defaulted).t() {
        return js::objects::lit(&[k::order, k::cls, k::pay, k::deliv], &[s!("Default"), s!("def"), if paid > 0.009 { s!("Paid") } else { s!("Unpaid") }, s!("Undelivered")]);
    }
    if p.get(k::cancelled).t() {
        return js::objects::lit(&[k::order, k::cls, k::pay, k::deliv], &[s!("Cancelled"), s!("def"), if paid > 0.009 { s!("Refund due") } else { s!("Unpaid") }, s!("Undelivered")]);
    }
    let payFull: bool = if p.get(k::unpriced).t() { false } else { paid >= (p.get(k::total).n() - 0.009) };
    let payNone: bool = paid <= 0.009;
    let pay: V = if p.get(k::unpriced).t() { s!("Unpriced") } else { if payFull { s!("Paid") } else { if payNone { s!("Unpaid") } else { s!("Partial") } } };
    let r: f64 = poRecvUnits(p).n();
    let deliv: V = if r <= 0.0001 { s!("Undelivered") } else { if r >= (p.get(k::qty).n() - 0.0001) { s!("Delivered") } else { s!("Partial") } };
    let order: V = if payFull && deliv.is(s!("Delivered")) { s!("Completed") } else { if payNone && deliv.is(s!("Undelivered")) { s!("Pending") } else { if deliv.is(s!("Delivered")) { s!("Open · Advance") } else { s!("Open · Deferred") } } };
    return js::objects::lit(&[k::order, k::cls, k::pay, k::deliv], &[order, if order.is(s!("Completed")) { s!("paid") } else { if js::regex::test(r"^Open", "", order) { s!("open") } else { s!("pendingt") } }, pay, deliv]);
}

pub fn poRate(p: V) -> f64 { return if p.get(k::qty).n() > 0.0 { p.get(k::total).n() / p.get(k::qty).n() } else { 0.0 }; }

/* ====== WHAT A LOT STILL OWES ITS SUPPLIER ===============================
   One answer for every reader: readers that each exclude a DIFFERENT subset of {pending,
   cancelled, defaulted} give the owner different figures for one question, and the
   difference stays hidden while they all read 0. poLive is the rule for whether a lot is
   live; what it owes is that rule and a subtraction, and it lives here.
   THE FLOOR AT ZERO IS PART OF THE RULE: without Math.max an overpaid lot subtracts from
   what the other lots owe and quietly reduces the total. */
pub fn poOwed(p: V) -> f64 {
    let _r = js::Region::new();
    return if poLive(p) { js::max(0.0, js::fix(p.get(k::total).n() - poCash(p), 2)) } else { 0.0 };
}

/* without the cancelled test this returns the WHOLE quantity as still to arrive, because
   poRecvUnits reads nothing received and the subtraction then has nothing to take away.
   A DEFAULTED LOT IS NOT STILL TO ARRIVE EITHER, for the same arithmetic and a plainer
   reason: the supplier took the money and sent nothing, which is the definition of the flag. A
   reader that does not filter defaulted by hand is not told it is coming. */
pub fn poOpenUnits(p: V) -> f64 {
    let _r = js::Region::new();
    return if p.get(k::cancelled).t() || p.get(k::defaulted).t() { 0.0 } else { js::fix(p.get(k::qty).n() - poRecvUnits(p).n(), 4) };
}

/* A SUPPLIER'S LOSS ON A LOT (written off at once, no
   ladder). The book's one supplierReceivable stays ONE object, SF6-KLC's: a list would make bookApply refuse a served
   book and change the Book's storage kind. Every other defaulted lot paid for is read off its own row instead, {rid, party, amount,
   since, writtenOffOn}: the cash that left (poCash), the lot's date and the day of its Default step. The lot the object speaks for (its
   party, on its since) is the object's and is never counted twice; a lot that paid nothing lost nothing. */
pub fn supplierLosses(purchases: V, sr: V) -> V { js::tidy(|| -> V {
    return js::arrays::map(js::arrays::filter(js::or(purchases, || js::arrays::new(0)), &|p: V, _: f64| -> bool {
        ((p.t() && p.get(k::defaulted).t()) && (poCash(p) > 0.009)) && !((sr.t() && js::same(p.get(k::supplier), sr.get(k::party))) && js::same(p.get(k::date), sr.get(k::since)))
    }), &|p: V, _: f64| -> V {
        js::objects::lit(&[k::rid, k::party, k::amount, k::since, k::writtenOffOn], &[js::or(p.get(k::rid), || NULL), js::or(p.get(k::supplier), || NULL), V::num(js::fix(poCash(p), 2)), js::or(p.get(k::date), || NULL), js::or(p.get(k::defaultedOn), || NULL)])
    });
}) }

pub fn provRate(days: f64) -> f64 { return if days >= 21.0 { 1.0 } else { if days >= 14.0 { 0.75 } else { if days >= 8.0 { 0.5 } else { if days >= 4.0 { 0.25 } else { 0.0 } } } }; }

/* A DECLARED DEFAULT PROVISIONS IN FULL. The ladder measures how likely money is to come
   by how long it has been out; a default is his statement that it will not come at all, and it
   beats the ladder the way the supplier write-off beats it four lines below in the walk. This is
   the ONE reader of that fact for the sale side. Every net-of-ladder figure on the desk goes
   through it. THE DEFAULT IS WRITTEN OFF: txAdvance reads
   nothing owed on a defaulted sale, so it reaches no receivable at all, and txWrittenOff carries
   the figure to what was lost (the P&L, the month's charge, the bad-debt rate, the party's quote).
   The rate still answers 1 for a caller that hands it the row. The supplier readers keep calling
   provRate directly: that side has its own rule and its own record. */
/* V5, HIS ANSWERS: A SALE'S LADDER IS ITS OWN AND COUNTS FROM THE HANDOVER. Nothing on the handover day,
   then 25%, 50% and 75% a day, and all of it from the fourth day, the day the Counter locks the account. The day is the
   one the goods still unpaid were collected or delivered (txUnpaidSince), the order date only for a row that names none.
   The supplier side keeps provRate above. */
pub const SALE_FULL_DAYS: f64 = 4.0;

pub fn saleLadder(days: f64) -> f64 { return if days >= SALE_FULL_DAYS { 1.0 } else { if days >= 3.0 { 0.75 } else { if days >= 2.0 { 0.5 } else { if days >= 1.0 { 0.25 } else { 0.0 } } } }; }

pub fn saleProvSince(s: V) -> V { js::tidy_page!({ return js::or(js::and(s, || js::or(txUnpaidSince(s), || s.get(k::date))), || NULL); }) }

pub fn saleProvRate(s: V, days: f64) -> f64 { return if s.t() && s.get(k::defaulted).t() { 1.0 } else { saleLadder(days) }; }

/* ============ WHAT THE INVENTORY IS CARRIED AT ============
   Every book's inventory rate is DERIVED here from the lots and nothing typed remains: a rate
   rolled by hand or by the fold, lot by lot, falls behind the book.
   THE METHOD: units leave oldest first (FIFO), so the
   units on hand are the NEWEST ones: the stock (counted where a count stands, else the walk, the
   walk's own currentStock) is allocated newest-first onto the book's received lots, and the rate is
   the units-weighted rate of those allocations. A lot is live and received (poLive, poRecvUnits):
   pending, defaulted, cancelled and in-transit units hold no stock. The rate is the GOODS rate,
   poRate, the total over the quantity bought; freight is left out because every reader adds it
   separately (Financials' "before freight in", freightPerUnit on the IAS 2 line). Stock beyond
   every lot sits on the opening at its costPerKg; where the opening has no cost those units are
   left out of the weighting rather than valued at nothing. At or under nought there is nothing to
   weigh, so the rate is the newest received lot's, else the opening's, else null (the caller's
   fallback). lotOutlook's allocation is this one: lotAlloc is what it walks. Rounded to 4 places,
   the precision the pricing snapshot carries. */
pub fn lotAlloc(purchases: V, stock: f64) -> V { js::tidy(|| -> V {
    let lots: V = js::arrays::sort(js::arrays::map(js::arrays::filter(js::or(purchases, || js::arrays::new(0)), &|p: V, _: f64| -> bool { poLive(p) && (poRecvUnits(p).n() > 0.0001) }), &|p: V, _: f64| -> V { js::objects::lit(&[k::p, k::recv, k::date], &[p, poRecvUnits(p), js::or(p.get(k::receivedOn), || p.get(k::date))]) }), &|a: V, b: V| -> f64 {
        let x: V = a.get(k::date);
        let y: V = b.get(k::date);
        if !x.t() || !y.t() { return if !x.t() && !y.t() { 0.0 } else { if !x.t() { 1.0 } else { -(1.0) } }; }
        return if js::lt(x, y) { -(1.0) } else { if js::gt(x, y) { 1.0 } else { 0.0 } };
    });
    let mut inv: f64 = js::or0(stock);
    {
        let mut i: f64 = js::arrays::length(lots) - 1.0;
        while i >= 0.0 {
            js::host::turn();
            {
                let left: f64 = js::fix(js::min(js::nth(lots, i).get(k::recv).n(), js::max(0.0, inv)), 2);
                inv = inv - left;
                js::objects::set(js::nth(lots, i), k::left, V::num(left));
            }
            i = i - 1.0;
        }
    }
    return js::objects::lit(&[k::lots, k::beyond], &[lots, V::num(js::max(0.0, js::fix(inv, 2)))]);
}) }

pub fn stockBasis(purchases: V, stock: f64, opening: V) -> V { js::tidy(|| -> V {
    let A: V = lotAlloc(purchases, stock);
    let op: V = js::or(opening, || js::objects::new(0));
    let opRate: V = if !op.get(k::costPerKg).nil() && op.get(k::costPerKg).n().is_finite() { V::num(op.get(k::costPerKg).n()) } else { NULL };
    let parts: V = js::arrays::map(js::arrays::filter(A.get(k::lots), &|l: V, _: f64| -> bool { l.get(k::left).n() > 0.0001 }), &|l: V, _: f64| -> V {
        js::objects::lit(&[k::rid, k::date, k::units, k::rate], &[js::or(l.get(k::p).get(k::rid), || NULL), l.get(k::date), l.get(k::left), V::num(poRate(l.get(k::p)))])
    });
    let units: &Cell<V> = &Cell::new(V::num(0.0));
    let rm: &Cell<f64> = &Cell::new(0.0);
    js::arrays::for_each(parts, &|x: V, _: f64| {
        units.set(js::add(units.get(), x.get(k::units)));
        rm.set(rm.get() + (x.get(k::units).n() * x.get(k::rate).n()));
    });
    if (A.get(k::beyond).n() > 0.0001) && !opRate.nil() {
        units.set(js::add(units.get(), A.get(k::beyond)));
        rm.set(rm.get() + (A.get(k::beyond).n() * opRate.n()));
    }
    let newest: V = if A.get(k::lots).get(k::length).t() { V::num(poRate(js::nth(A.get(k::lots), A.get(k::lots).get(k::length).n() - 1.0).get(k::p))) } else { NULL };
    let rate: V = if units.get().n() > 0.0001 { V::num(rm.get() / units.get().n()) } else { if !newest.nil() { newest } else { opRate } };
    return js::objects::lit(&[k::rate, k::parts, k::onOpening, k::openingRate, k::from], &[if rate.nil() { NULL } else { V::num(js::fix(js::figure(rate, k::toFixed), 4)) }, parts, A.get(k::beyond), opRate, if units.get().n() > 0.0001 { s!("lots") } else { if !newest.nil() { s!("newest lot") } else { if !opRate.nil() { s!("opening") } else { NULL } } }]);
}) }

/* COGS A UNIT, HIS SETTLED RULE (salt first; oil, candy and rice to follow): the LATEST purchase entry's
   quote total plus its trip freight, over its units. Not the shelf's weighted goods rate (stockBasis above, which is
   what the inventory is CARRIED at and leaves freight out), not a trailing average, and no leakage. The caller passes one
   book's lots. A lot counts once something of it has landed (poLive, poRecvUnits), on its receivedOn else its date; with
   `onOrBefore`, a lot landing after that day is not yet the latest. On one day the lot later in the list wins, so a lot
   appended after the book (a drafted one) is the newer. The row itself comes back as `p` for its caller to name.
   HIS ANSWERS: A SMALL LOT NO LONGER SETS THE FLOOR. The book's
   minimum is COST_MIN in the rules, read here by the newest lot's book (no product is salt), so no caller can forget it. When the
   newest lot holds that many units or more, the answer is that lot alone, exactly as before. Under it, the lots that may be read are
   taken newest first, each at its own quote and freight over its units received, the last only for the units still needed: cost is
   what the newest N units cost. Lots that together fall short are all taken whole. p, rid and date stay the newest lot's; quote,
   freight and units are the shares counted, rate their sum over the units; and `lots` ([{rid, date, units, rate, draft}], newest
   first) names each lot, the units taken from it and its own rate. `lots` is present only when a blend is in force.
   A LOT HE WAS GIVEN IS NO PURCHASE AND SETS NO COST. Its quote is nought, so it is passed over,
   whatever its trip cost, as the snapshot's windowLots always did: read as the latest lot it would put COGS and the Floor at 0, or at the trip alone.
   With no paid lot the book prices as one never bought. */
pub fn latestCogs(purchases: V, onOrBefore: V) -> V { js::tidy(|| -> V {
    let live: V = js::arrays::new(0);
    js::arrays::for_each_placed(js::or(purchases, || js::arrays::new(0)), &|p: V, i: f64| {
        if ((((!p.t() || !poLive(p)) || !(poRecvUnits(p).n() > 0.0001)) || !(p.get(k::qty).n() > 0.0)) || !(p.get(k::total).n() > 0.0)) || !(p.get(k::total).n().is_finite()) { return; }
        let d: V = js::or(js::or(p.get(k::receivedOn), || p.get(k::date)), || NULL);
        if (onOrBefore.t() && d.t()) && js::gt(d, onOrBefore) { return; }
        js::arrays::push_to(live, js::objects::lit(&[k::p, k::date, k::i], &[p, d, V::num(i)]));
    });
    if !(js::t(js::arrays::length(live))) { return NULL; }
    /* newest first: the later landed day, an undated lot the oldest, and on one day the later in the list */
    js::arrays::sort(live, &|a: V, b: V| -> f64 {
        let x: V = js::or(a.get(k::date), || EMPTY);
        let y: V = js::or(b.get(k::date), || EMPTY);
        return if js::lt(x, y) { 1.0 } else { if js::gt(x, y) { -(1.0) } else { b.get(k::i).n() - a.get(k::i).n() } };
    });
    /* a lot partly landed is costed over the units RECEIVED, the whole quote and freight on what is on the
         shelf, so the floor never rests on goods still on the road; a lot with nothing received is not landed and is passed over */
    let lotOf = move |x: V| -> V {
        let p: V = x.get(k::p);
        let fr: f64 = if p.get(k::freight).n().is_finite() { p.get(k::freight).n() } else { 0.0 };
        let u: f64 = js::min(p.get(k::qty).n(), poRecvUnits(p).n());
        return js::objects::lit(&[k::p, k::date, k::quote, k::freight, k::units, k::rate], &[p, x.get(k::date), V::num(p.get(k::total).n()), V::num(fr), V::num(u), V::num(js::fix((p.get(k::total).n() + fr) / u, 4))]);
    };
    let n: V = lotOf(js::nth(live, 0.0));
    let book: V = js::or(n.get(k::p).get(k::product), || s!("salt"));
    let min: f64 = js::or0(js::at(rules::COST_MIN(), book).n());
    if !(n.get(k::units).n() < (min - 0.0001)) {
        return js::objects::lit(&[k::p, k::rid, k::date, k::quote, k::freight, k::units, k::rate], &[n.get(k::p), js::or(n.get(k::p).get(k::rid), || NULL), n.get(k::date), n.get(k::quote), n.get(k::freight), n.get(k::units), n.get(k::rate)]);
    }
    let mut need: f64 = min;
    let mut quote: f64 = 0.0;
    let mut freight: f64 = 0.0;
    let mut units: f64 = 0.0;
    let lots: V = js::arrays::new(0);
    'c63: for x in js::arrays::Iter::of(live) {
        if !(need > 0.0001) { break 'c63; }
        if !js::same(js::or(x.get(k::p).get(k::product), || s!("salt")), book) { continue 'c63; }
        let L: V = lotOf(x);
        let take: f64 = js::min(L.get(k::units).n(), need);
        let f: f64 = take / L.get(k::units).n();
        quote = quote + (L.get(k::quote).n() * f);
        freight = freight + (L.get(k::freight).n() * f);
        units = units + take;
        need = need - take;
        js::arrays::push_to(lots, js::objects::lit(&[k::rid, k::date, k::units, k::rate, k::draft], &[js::or(L.get(k::p).get(k::rid), || NULL), L.get(k::date), V::num(js::fix(take, 4)), L.get(k::rate), js::or(L.get(k::p).get(k::_draft), || NULL)]));
    }
    return js::objects::lit(&[k::p, k::rid, k::date, k::quote, k::freight, k::units, k::rate, k::lots], &[n.get(k::p), js::or(n.get(k::p).get(k::rid), || NULL), n.get(k::date), V::num(js::fix(quote, 6)), V::num(js::fix(freight, 6)), V::num(js::fix(units, 4)), V::num(js::fix((quote + freight) / units, 4)), lots]);
}) }

/* HIS WORD: THE COST SALT'S FLOOR STANDS ON IS THE HIGHER SIDE OF THE UNSOLD LOTS. "It cannot be the latest lots as that may
   underprice existing lots. It cannot be average of lots too. It should be the higher side of the average price of the current unsold lots." So:
   the units still on the shelf by lot (lotAlloc, the oldest leaving first), their plain average weighed by units, and then the average of only the
   lots at that average or over it. A lot's rate is its quote and freight over the units it was ordered for: a lot part landed has its other units
   still to come, so what has landed is not charged with the whole bill. A lot he was given sets no cost, as in latestCogs. `lots` names each lot
   counted, the highest first; null with nothing unsold. It is the Floor's cost and nothing else's (RULES.unsoldFloor names the books): COGS, a sale's
   own cost, the partner's price, the Median, the associate's reward step and the loyalty unit stay on latestCogs, what a lot costs to replace. */
pub fn unsoldCogs(purchases: V, stock: f64) -> V { js::tidy(|| -> V {
    let left: V = js::arrays::map(js::arrays::filter(lotAlloc(js::arrays::filter(js::or(purchases, || js::arrays::new(0)), &|p: V, _: f64| -> bool { p.t() && (p.get(k::qty).n() > 0.0) }), stock).get(k::lots), &|l: V, _: f64| -> bool { ((l.get(k::left).n() > 0.0001) && (l.get(k::p).get(k::total).n() > 0.0)) && l.get(k::p).get(k::total).n().is_finite() }), &|l: V, _: f64| -> V {
        js::objects::lit(&[k::rid, k::date, k::units, k::rate], &[js::or(l.get(k::p).get(k::rid), || NULL), js::or(l.get(k::date), || NULL), l.get(k::left), V::num(js::fix((l.get(k::p).get(k::total).n() + (if l.get(k::p).get(k::freight).n().is_finite() { l.get(k::p).get(k::freight).n() } else { 0.0 })) / l.get(k::p).get(k::qty).n(), 4))])
    });
    let sum = move |L: V, f: &dyn Fn(V) -> V| -> V { js::arrays::reduce(L, &|a: V, l: V, _: f64| -> V { js::add(a, f(l)) }, V::num(0.0)) };
    let avg = move |L: V| -> f64 { sum(L, &|l: V| -> V { V::num(l.get(k::units).n() * l.get(k::rate).n()) }).n() / sum(L, &|l: V| -> V { l.get(k::units) }).n() };
    if !(js::t(js::arrays::length(left))) { return NULL; }
    let mean: f64 = avg(left);
    let high: V = js::arrays::sort(js::arrays::filter(left, &|l: V, _: f64| -> bool { l.get(k::rate).n() >= (mean - 0.00005) }), &|a: V, b: V| -> f64 { b.get(k::rate).n() - a.get(k::rate).n() });
    return js::objects::lit(&[k::rate, k::units, k::mean, k::lots], &[V::num(js::fix(avg(high), 4)), V::num(js::fix(js::figure(sum(high, &|l: V| -> V { l.get(k::units) }), k::toFixed), 4)), V::num(js::fix(mean, 4)), high]);
}) }

/* ============ A VENDOR'S FIGURES (the Vendors plan) ============
   ONE COPY, TWO DRAWINGS. The Desk's Sourcing tab (its supplierStats, now a one-line wrapper) and Salt Admin's Vendors
   readings both call these, so the two can never tell one vendor two ways. Everything is read off the lots and the day
   passed in, never a page's PROD or TODAY.
   A LOT'S OWN RATE is its quote and freight over the units it landed, the lot alone. Never latestCogs, which blends a
   small lot with the lots before it (COST_MIN): p057 reads its own 94 a unit while candy's cost reads 47.20. The
   vendor page shows each lot's own rate and says so; the book's cost a unit is the trade reading's. A lot that has
   landed nothing (pending, cancelled, defaulted, in transit) has no rate. */
pub fn lotRate(p: V) -> V {
    if (!p.t() || !poLive(p)) || !(p.get(k::total).n().is_finite()) { return NULL; }
    let u: f64 = js::min(p.get(k::qty).n(), poRecvUnits(p).n());
    if !(u > 0.0001) { return NULL; }
    let landed: f64 = p.get(k::total).n() + (if p.get(k::freight).n().is_finite() { p.get(k::freight).n() } else { 0.0 });
    return V::num(js::fix(landed / u, 4));
}

/* LEAD TIME: whole days from the day a lot was ordered (`date`) to the day its goods were received (`receivedOn`), once
   something has landed. Unknown (null) without both days, and when the goods read as landing before the order: that is a
   date moved by a correction (p057), not a lead time. */
pub fn lotLead(p: V) -> V {
    if ((!p.t() || !(poRecvUnits(p).n() > 0.0001)) || !(p.get(k::date).t())) || !(p.get(k::receivedOn).t()) { return NULL; }
    let n: f64 = dayNo(p.get(k::receivedOn)) - dayNo(p.get(k::date));
    return if n.is_finite() && (n >= 0.0) { V::num(n) } else { NULL };
}

/* A DELIVERY MARK is a contacts row {how:'delivery', lot, onTime, quality, short, note, at}, keyed by `lot`, never `rid`
   (the Book keys any row carrying a rid by it). The newest mark on a lot speaks for it: a later mark corrects an earlier. */
pub fn lotMark(marks: V, rid: V) -> V { js::tidy(|| -> V {
    let m: &Cell<V> = &Cell::new(NULL);
    if !rid.t() { return NULL; }
    js::arrays::for_each(js::or(marks, || js::arrays::new(0)), &|c: V, _: f64| {
        if ((c.t() && c.get(k::how).is(s!("delivery"))) && js::same(c.get(k::lot), rid)) && (!(m.get().t()) || js::ge(js::or(js::or(c.get(k::at), || c.get(k::date)), || EMPTY).text(), js::or(js::or(m.get().get(k::at), || m.get().get(k::date)), || EMPTY).text())) { m.set(c); }
    });
    return m.get();
}) }

/* UNITS SHORT: what the newest mark on a lot says never came, never more than was ordered; nought where no mark says so.
   Nothing on the lot itself keeps a shortfall (p057's missing units left no trace when its quantity was corrected). */
pub fn lotShort(p: V, marks: V) -> f64 {
    let _r = js::Region::new();
    let m: V = if p.t() { lotMark(marks, p.get(k::rid)) } else { NULL };
    let s: f64 = if m.t() { m.get(k::short).n() } else { 0.0 };
    return if s.is_finite() && (s > 0.0) { js::fix(js::min(s, js::or0(p.get(k::qty).n())), 4) } else { 0.0 };
}

/* ON TIME, once known: the goods-received day against the expected day (`expectedOn`) on a lot that has landed, else the newest
   mark's word; unknown (null) otherwise. THE DATES WIN: two days he set and the goods
   kept say more than a tap, so a mark speaks only where a day is missing. */
pub fn lotOnTime(p: V, marks: V) -> V { js::tidy_page!({
    if ((p.t() && (poRecvUnits(p).n() > 0.0001)) && p.get(k::expectedOn).t()) && p.get(k::receivedOn).t() { return V::bool(js::le(js::arrays::slice(p.get(k::receivedOn).text(), 0.0, 10.0), js::arrays::slice(p.get(k::expectedOn).text(), 0.0, 10.0))); }
    let m: V = if p.t() { lotMark(marks, p.get(k::rid)) } else { NULL };
    if m.t() && m.get(k::onTime).is_bool() { return m.get(k::onTime); }
    return NULL;
}) }

/* ONE ROW A VENDOR A BOOK. The Desk passes one book's lots (pPurch(PROD)) and gets its Sourcing rows exactly as before:
   one a supplier, every figure the one supplierStats worked out on the page. Salt Admin passes every book's lots and gets
   a row for each vendor in each book it sold, keyed by `opts.key` (the readings pass ownerCode, so a resale account's
   lots sit on its owner's row). Kept from the page's own comments:
     THE SHARES ARE PER BOOK, ALWAYS. One table across books would put an oil supplier at 7 a unit beside a salt supplier at
       50 and call one of them 81% of supply, counting units of oil against units of salt. Each book's rows share
       out that book's units alone, whatever the caller passes.
     A PENDING LOT IS NOT A LOT: agreed only, no money moved and nothing landed. Counted as agreed, never in the lots, the
       units, the rates or the days.
     THE RECENT WINDOW is the 30 days the pricing engine reads for the buy rate: all-time share flatters a book that has
       changed hands, so both are reported.
     THE NEWEST RATE IS THE NEWEST DATED LOT'S: an undated lot is not known to be last.
   Beside the Desk's figures each row carries what Salt Admin draws: `landed`, each landed lot's own rate ([{rid, date,
   units, rate}], newest landed first, an undated lot last, on one day the later in the list first), the newest of them
   (`rateNow`) and their range. */
pub fn vendorStats(lots: V, today: V, opts: V) -> V { js::tidy(|| -> V {
    let o: V = js::or(opts, || js::objects::new(0));
    let keyOf: V = if js::funcs::is(o.get(k::key)) { o.get(k::key) } else { js::funcs::new(Box::new(move |a: &[V]| -> V {
        let p = js::arg(a, 0);
        p.get(k::supplier)
    })) };
    let T: V = if js::dates::is(today) { today } else { js::dates::from(today) };
    let m: V = js::objects::new(0);
    let byBook: V = js::objects::new(0);
    js::arrays::for_each(js::or(lots, || js::arrays::new(0)), &|p: V, _: f64| {
        if !p.t() { return; }
        let id: V = js::funcs::call(keyOf, &[p]);
        let book: V = js::or(p.get(k::product), || s!("salt"));
        let k: V = js::cat(&[book, s!("|"), id]);
        js::arrays::push_to({ let (t_64, t_65) = (byBook, book); let t_66 = js::or(js::at(byBook, book), || js::arrays::new(0)); js::put(t_64, t_65, t_66); t_66 }, p);
        if !(js::at(m, k).t()) {
            js::put(m, k, js::objects::lit(&[k::id, k::book, k::lots, k::kg, k::rm, k::recvUnits, k::defaults, k::defaultRM, k::pending, k::pendingUnits, k::first, k::last, k::rates, k::_lots], &[id, book, V::num(0.0), V::num(0.0), V::num(0.0), V::num(0.0), V::num(0.0), V::num(0.0), V::num(0.0), V::num(0.0), p.get(k::date), p.get(k::date), js::arrays::new(0), js::arrays::new(0)]));
        }
        let r: V = js::at(m, k);
        js::arrays::push_to(r.get(k::_lots), p);
        if p.get(k::pending).t() {
            if !(p.get(k::cancelled).t()) {
                js::objects::set(r, k::pending, V::num(r.get(k::pending).n() + 1.0));
                js::objects::set(r, k::pendingUnits, js::add(r.get(k::pendingUnits), p.get(k::qty)));
            }
            return;
        }
        js::objects::set(r, k::lots, V::num(r.get(k::lots).n() + 1.0));
        js::objects::set(r, k::kg, js::add(r.get(k::kg), p.get(k::qty)));
        js::objects::set(r, k::rm, js::add(r.get(k::rm), p.get(k::total)));
        js::objects::set(r, k::recvUnits, js::add(r.get(k::recvUnits), poRecvUnits(p)));
        js::arrays::push_to(js::on(r.get(k::rates), k::push), js::objects::lit(&[k::r, k::d, k::kg], &[V::num(js::fix(p.get(k::total).n() / p.get(k::qty).n(), 2)), p.get(k::date), p.get(k::qty)]));
        if p.get(k::defaulted).t() {
            js::objects::set(r, k::defaults, V::num(r.get(k::defaults).n() + 1.0));
            js::objects::set(r, k::defaultRM, js::add(r.get(k::defaultRM), p.get(k::total)));
        }
        if js::lt(p.get(k::date), r.get(k::first)) { js::objects::set(r, k::first, p.get(k::date)); }
        if js::gt(p.get(k::date), r.get(k::last)) { js::objects::set(r, k::last, p.get(k::date)); }
    });
    let RECENT: f64 = 30.0;
    let from: V = js::dates::new(js::dates::get_time(T) - (RECENT * 86400000.0));
    let recentUnits = move |p: V| -> V { if !poLive(p) || js::lt(js::dates::from(js::or(p.get(k::receivedOn), || p.get(k::date))), from) { V::num(0.0) } else { p.get(k::qty) } };
    let tot: V = js::objects::new(0);
    let rtot: V = js::objects::new(0);
    js::arrays::for_each(js::objects::keys_of(byBook), &|b: V, _: f64| {
        js::put(tot, b, js::or(js::arrays::reduce(js::arrays::filter(js::objects::values_of(m), &|r: V, _: f64| -> bool { js::same(r.get(k::book), b) }), &|a: V, r: V, _: f64| -> V { js::add(a, r.get(k::kg)) }, V::num(0.0)), || V::num(1.0)));
        js::put(rtot, b, js::or(js::arrays::reduce(js::at(byBook, b), &|a: V, p: V, _: f64| -> V { js::add(a, recentUnits(p)) }, V::num(0.0)), || V::num(1.0)));
    });
    return js::arrays::sort(js::arrays::map(js::objects::values_of(m), &|r: V, _: f64| -> V {
        let L: V = r.get(k::_lots);
        js::drop_key(r, k::_lots);
        js::objects::set(r, k::recentUnits, V::num(js::fix(js::figure(js::arrays::reduce(L, &|a: V, p: V, _: f64| -> V { js::add(a, recentUnits(p)) }, V::num(0.0)), k::toFixed), 2)));
        let landed: V = js::arrays::map(js::arrays::sort(js::arrays::filter(js::arrays::map(L, &|p: V, i: f64| -> V { js::objects::lit(&[k::p, k::i, k::rate, k::date], &[p, V::num(i), lotRate(p), js::or(js::or(p.get(k::receivedOn), || p.get(k::date)), || NULL)]) }), &|x: V, _: f64| -> bool { !x.get(k::rate).nil() }), &|a: V, b: V| -> f64 {
            let da: V = js::or(a.get(k::date), || EMPTY);
            let db: V = js::or(b.get(k::date), || EMPTY);
            return if js::lt(da, db) { 1.0 } else { if js::gt(da, db) { -(1.0) } else { b.get(k::i).n() - a.get(k::i).n() } };
        }), &|x: V, _: f64| -> V {
            js::objects::lit(&[k::rid, k::date, k::units, k::rate], &[js::or(x.get(k::p).get(k::rid), || NULL), x.get(k::date), V::num(js::fix(js::min(x.get(k::p).get(k::qty).n(), poRecvUnits(x.get(k::p)).n()), 4)), x.get(k::rate)])
        });
        let own: V = js::arrays::map(landed, &|x: V, _: f64| -> V { x.get(k::rate) });
        return js::objects::assign_all(r, &[js::objects::lit(&[k::share, k::recentShare, k::recentDays, k::quiet, k::wavg, k::best, k::worst, k::fill, k::lastRate, k::landed, k::rateNow, k::rateLow, k::rateHigh], &[V::num(js::fix((r.get(k::kg).n() / js::at(tot, r.get(k::book)).n()) * 100.0, 1)), V::num(js::fix((r.get(k::recentUnits).n() / js::at(rtot, r.get(k::book)).n()) * 100.0, 1)), V::num(RECENT), V::num(dayAge(T.n(), r.get(k::last))), if r.get(k::kg).n() > 0.0 { V::num(js::fix(r.get(k::rm).n() / r.get(k::kg).n(), 2)) } else { NULL }, if r.get(k::rates).get(k::length).t() { V::num(js::min_of(js::arrays::map(r.get(k::rates), &|x: V, _: f64| -> V { x.get(k::r) }))) } else { NULL }, if r.get(k::rates).get(k::length).t() { V::num(js::max_of(js::arrays::map(r.get(k::rates), &|x: V, _: f64| -> V { x.get(k::r) }))) } else { NULL }, if r.get(k::kg).n() > 0.0 { V::num(js::fix((r.get(k::recvUnits).n() / r.get(k::kg).n()) * 100.0, 0)) } else { NULL }, if r.get(k::rates).get(k::length).t() { js::nth(js::arrays::sort(js::arrays::slice(r.get(k::rates), 0.0, f64::INFINITY), &|a: V, b: V| -> f64 {
            let x: V = js::or(a.get(k::d), || EMPTY);
            let y: V = js::or(b.get(k::d), || EMPTY);
            return if js::lt(x, y) { 1.0 } else { if js::gt(x, y) { -(1.0) } else { 0.0 } };
        }), 0.0).get(k::r) } else { NULL }, landed, if js::t(js::arrays::length(landed)) { js::nth(landed, 0.0).get(k::rate) } else { NULL }, if js::t(js::arrays::length(own)) { V::num(js::min_of(own)) } else { NULL }, if js::t(js::arrays::length(own)) { V::num(js::max_of(own)) } else { NULL }])]);
    }), &|a: V, b: V| -> f64 { b.get(k::kg).n() - a.get(k::kg).n() });
}) }

/* A VENDOR'S DELIVERIES across every book it sold, all time beside the last `opts.days` (90 unless asked), a lot in the
   window by the day it was ordered: lead time, the median of the lots' known lead times; on time, of the lots whose timing
   is known; units short over units ordered, on live lots; quality, the mean of the newest mark's 1 to 5 on each marked
   lot; and the lots cancelled and never delivered (defaulted) beside every lot, a pending one included. */
pub fn vendorDeliveries(lots: V, today: V, opts: V) -> V { js::tidy(|| -> V {
    let o: V = js::or(opts, || js::objects::new(0));
    let keyOf: V = if js::funcs::is(o.get(k::key)) { o.get(k::key) } else { js::funcs::new(Box::new(move |a: &[V]| -> V {
        let p = js::arg(a, 0);
        p.get(k::supplier)
    })) };
    let marks: V = js::or(o.get(k::marks), || js::arrays::new(0));
    let T: V = if js::dates::is(today) { today } else { js::dates::from(today) };
    let days: f64 = if !o.get(k::days).nil() { o.get(k::days).n() } else { 90.0 };
    let since: V = dayIso(dayNo(js::dates::to_iso(T)) - days);
    let tally = move |L: V| -> V { js::tidy_page!({
        let leads: V = js::arrays::sort(js::arrays::filter(js::arrays::map(L, &|a0: V, _: f64| -> V { lotLead(a0) }), &|n: V, _: f64| -> bool { !n.nil() }), &|a: V, b: V| -> f64 {
            let a: f64 = a.n();
            let b: f64 = b.n();
            a - b
        });
        let h: f64 = (js::int32(js::arrays::length(leads)) >> 1) as f64;
        let timed: V = js::arrays::filter(js::arrays::map(L, &|p: V, _: f64| -> V { lotOnTime(p, marks) }), &|x: V, _: f64| -> bool { !x.nil() });
        let live: V = js::arrays::filter(L, &|p: V, _: f64| -> bool { poLive(p) });
        let q: V = js::arrays::map(js::arrays::filter(js::arrays::map(L, &|p: V, _: f64| -> V { lotMark(marks, p.get(k::rid)) }), &|x: V, _: f64| -> bool { ((x.t() && x.get(k::quality).n().is_finite()) && (x.get(k::quality).n() >= 1.0)) && (x.get(k::quality).n() <= 5.0) }), &|x: V, _: f64| -> V { V::num(x.get(k::quality).n()) });
        return js::objects::lit(&[k::lots, k::lead, k::leadOf, k::onTime, k::timed, k::short, k::ordered, k::quality, k::marked, k::cancelled, k::never], &[L.get(k::length), if js::t(js::arrays::length(leads)) { if js::t(js::rem(js::arrays::length(leads), 2.0)) { js::nth(leads, h) } else { V::num(js::fix(js::add(js::nth(leads, h - 1.0), js::nth(leads, h)).n() / 2.0, 1)) } } else { NULL }, V::num(js::arrays::length(leads)), V::num(js::arrays::length(js::arrays::filter(timed, &|a0: V, _: f64| -> bool { a0.t() }))), V::num(js::arrays::length(timed)), V::num(js::fix(js::arrays::reduce_n(live, &|a: f64, p: V, _: f64| -> f64 { a + lotShort(p, marks) }, 0.0), 4)), V::num(js::fix(js::arrays::reduce_n(live, &|a: f64, p: V, _: f64| -> f64 { a + js::or0(p.get(k::qty).n()) }, 0.0), 4)), if js::t(js::arrays::length(q)) { V::num(js::fix(js::arrays::reduce(q, &|a: V, x: V, _: f64| -> V { js::add(a, x) }, V::num(0.0)).n() / js::arrays::length(q), 1)) } else { NULL }, V::num(js::arrays::length(q)), V::num(js::arrays::length(js::arrays::filter(L, &|p: V, _: f64| -> bool { p.get(k::cancelled).t() }))), V::num(js::arrays::length(js::arrays::filter(L, &|p: V, _: f64| -> bool { p.get(k::defaulted).t() && !(p.get(k::cancelled).t()) })))]);
    }) };
    let by: V = js::objects::new(0);
    js::arrays::for_each(js::or(lots, || js::arrays::new(0)), &|p: V, _: f64| {
        if !p.t() { return; }
        let id: V = js::funcs::call(keyOf, &[p]);
        js::arrays::push_to({ let (t_72, t_73) = (by, id); let t_74 = js::or(js::at(by, id), || js::arrays::new(0)); js::put(t_72, t_73, t_74); t_74 }, p);
    });
    return js::arrays::map(js::objects::keys_of(by), &|id: V, _: f64| -> V {
        js::objects::lit(&[k::id, k::days, k::all, k::recent], &[id, V::num(days), tally(js::at(by, id)), tally(js::arrays::filter(js::at(by, id), &|p: V, _: f64| -> bool { p.get(k::date).t() && js::ge(js::arrays::slice(p.get(k::date).text(), 0.0, 10.0), since) }))])
    });
}) }

/* ============ THE WALK (was recompute) ============
   Everything the desk's tabs read about a product is set by one pass over that product's
   rows: what arrived, what left, what the shelf carries, what is owed each way, and what the
   book earned. Ported verbatim; the globals it used to set are the fields of W, and the facts
   it used to read are the fields of I:
     sales, purchases   this product's rows only, or oil sold would eat salt off the shelf
     opening            {qty, costPerKg, stated, uncounted} for the product
     isSalt             loans and the supplier receivable are salt arrangements
     loanUnits             units drawn against loans, net: lent out less borrowed in (salt only; pre-opening loans are inside the opening count)
     counted            the hand count that beats the ledger, or null when this book was never counted
     supplierReceivable {amount, since, status} or null
     today              the as-of date, for ageing the receivables
     wavgBuyPrev        the weighted buying rate as it stood before this pass: goodwill is
                        valued with it, exactly as the desk always has, because that line runs
                        before the rate is recomputed */
pub fn daysBetween(today: f64, d: V) -> f64 {
    let _r = js::Region::new();
    return js::floor(((today - js::dates::from(d).n()) / 86400000.0) + 1e-9);
}

/* ONE RULE FOR AN AGE, AND ONE COPY OF IT: the desk's dAge is a one-line wrapper over it, since
   a second floor would drift.
   WHAT IT IS FOR. A date ahead of the clock is either a mistyped
   row or a clock stepped back; unfloored, the same money reads -16d on one surface and 0d out
   on another. AND AN ABSENT DATE IS NOT A DAY COUNT: dbet(undefined)
   is NaN, Math.max(0,NaN) is NaN, and NaN prints as NaNd ago and compares false against every
   threshold, so a party with an undated order falls out of the overdue tile rather than showing
   wrong. null is the trap and it is worse than undefined, because new Date(null) is the epoch and a
   finiteness test waves twenty thousand days straight through; an undated row on this book stores
   null, not undefined, so that is the case that actually occurs.
   It takes a date or a day count, because half the sites hold one and half the other. */
pub fn dayAge(today: f64, d: V) -> f64 {
    if (d.is_null() || d.is_undef()) || d.is(EMPTY) { return 0.0; }
    let n: V = if d.is_num() { d } else { V::num(daysBetween(today, d)) };
    return if js::finite(n) { js::max(0.0, n.n()) } else { 0.0 };
}

pub fn walk(I: V) -> V { js::tidy(|| -> V {
    let _S: V = js::or(I.get(k::sales), || js::arrays::new(0));
    let _B: V = js::or(I.get(k::purchases), || js::arrays::new(0));
    let today: f64 = if js::dates::is(I.get(k::today)) { I.get(k::today).n() } else { js::dates::from(I.get(k::today)).n() };
    let dage = move |d: V| -> f64 { dayAge(today, d) };
    let W: V = js::objects::new(0);
    js::objects::set(W, k::receivedPO, js::arrays::filter(_B, &|p: V, _: f64| -> bool { !(p.get(k::defaulted).t()) && (poRecvUnits(p).n() > 0.0001) }));
    js::objects::set(W, k::defaultPO, js::arrays::filter(_B, &|p: V, _: f64| -> bool { p.get(k::defaulted).t() }));
    /* goodwill is an EXPENSE, not a sale. The row stays in sales so the salt it
         moved still leaves the shelf; it is only kept out of the priced set. */
    js::objects::set(W, k::pricedSales, js::arrays::filter(_S, &|s: V, _: f64| -> bool {
        let o: V = txStat(s).get(k::order);
        return (!o.is(s!("Pending")) && !o.is(s!("Cancelled"))) && !(s.get(k::goodwill).t());
    }));
    js::objects::set(W, k::goodwillRM, V::num(js::fix(js::arrays::reduce_n(js::arrays::filter(_S, &|s: V, _: f64| -> bool { s.get(k::goodwill).t() }), &|a: f64, s: V, _: f64| -> f64 { a + (js::n_or0(s.get(k::qty)) * txUnitCost(s, I.get(k::wavgBuyPrev)).n()) }, 0.0), 2)));
    /* the cost basis follows the units ACTUALLY ON THE SHELF, valued at the rate of the lot they
         came off: a part-delivered lot enters as it lands, not whole on the first unit */
    js::objects::set(W, k::buyUnits, js::arrays::reduce(W.get(k::receivedPO), &|s: V, p: V, _: f64| -> V { js::add(s, poRecvUnits(p)) }, V::num(0.0)));
    js::objects::set(W, k::buyRM, V::num(js::arrays::reduce_n(W.get(k::receivedPO), &|s: f64, p: V, _: f64| -> f64 { s + (poRecvUnits(p).n() * poRate(p)) }, 0.0)));
    let _op: V = js::or(I.get(k::opening), || js::objects::lit(&[k::qty, k::costPerKg, k::stated, k::uncounted], &[V::num(0.0), NULL, NULL, TRUE]));
    let openInCost: bool = !_op.get(k::costPerKg).nil();
    let costUnits: f64 = js::add(W.get(k::buyUnits), if openInCost { _op.get(k::qty) } else { V::num(0.0) }).n();
    let costRM: f64 = js::add(W.get(k::buyRM), if openInCost { V::num(_op.get(k::qty).n() * _op.get(k::costPerKg).n()) } else { V::num(0.0) }).n();
    js::objects::set(W, k::wavgBuy, if costUnits > 0.0 { V::num(costRM / costUnits) } else { V::num(0.0) });
    let loanUnits: f64 = if I.get(k::isSalt).t() { js::or0(I.get(k::loanUnits).n()) } else { 0.0 };
    let drawnUnits: V = js::add(js::arrays::reduce(_S, &|a: V, s: V, _: f64| -> V { js::add(a, txPhys(s)) }, V::num(0.0)), V::num(loanUnits));
    js::objects::set(W, k::soldUnits, drawnUnits);
    js::objects::set(W, k::ledgerStock, V::num(js::fix(js::add(_op.get(k::qty), W.get(k::buyUnits)).n() - drawnUnits.n(), 2)));
    /* A COUNT AND A ZERO ARE DIFFERENT CLAIMS: a counted shelf beats the ledger; a book never
         counted falls back to what the ledger says rather than inventing a count. */
    let _cnt: V = I.get(k::counted);
    js::objects::set(W, k::stockCounted, V::bool(!_cnt.nil()));
    js::objects::set(W, k::currentStock, V::num(js::fix(js::figure(if !_cnt.nil() { _cnt } else { W.get(k::ledgerStock) }, k::toFixed), 2)));
    js::objects::set(W, k::selfUse, if W.get(k::stockCounted).t() { V::num(js::max(0.0, js::fix((js::add(_op.get(k::qty), W.get(k::buyUnits)).n() - drawnUnits.n()) - W.get(k::currentStock).n(), 2))) } else { V::num(0.0) });
    /* the same difference the other way: a count ABOVE the ledger is a surplus, not shrinkage,
         and flooring selfUse to zero hid it entirely (round six). The reconciliation prints it;
         nothing else reads it, so pricing and the P&L are untouched. */
    js::objects::set(W, k::surplus, if W.get(k::stockCounted).t() { V::num(js::max(0.0, js::fix(W.get(k::currentStock).n() - (js::add(_op.get(k::qty), W.get(k::buyUnits)).n() - drawnUnits.n()), 2))) } else { V::num(0.0) });
    /* what the inventory is carried at, derived from this book's lots and this stock. A book
         with no received lot and no opening cost has nothing to weigh, and takes the fallback the desk has
         always given it, this book's own weighted buying rate, which is 0 for such a book. */
    js::objects::set(W, k::stockBasis, stockBasis(_B, W.get(k::currentStock).n(), _op));
    js::objects::set(W, k::stockCost, if !W.get(k::stockBasis).get(k::rate).nil() { W.get(k::stockBasis).get(k::rate) } else { W.get(k::wavgBuy) });
    js::objects::set(W, k::revTotal, V::num(js::arrays::reduce_n(W.get(k::pricedSales), &|a: f64, s: V, _: f64| -> f64 { js::add(V::num(a), js::or(s.get(k::total), || V::num(0.0))).n() - txPendRM(s) }, 0.0)));
    js::objects::set(W, k::revCollected, V::num(js::arrays::reduce_n(_S, &|a: f64, s: V, _: f64| -> f64 { a + bookCash(s, I.get(k::refunds)) }, 0.0)));
    /* AR = advance only: pending unpaid-and-undelivered is not a receivable */
    js::objects::set(W, k::arList, js::arrays::filter(_S, &|s: V, _: f64| -> bool { txAdvance(s) > 0.009 }));
    js::objects::set(W, k::arGross, V::num(js::arrays::reduce_n(W.get(k::arList), &|a: f64, s: V, _: f64| -> f64 { a + txAdvance(s) }, 0.0)));
    js::objects::set(W, k::ar, V::num(js::max(0.0, js::fix(js::arrays::reduce_n(W.get(k::arList), &|a: f64, s: V, _: f64| -> f64 { a + (txAdvance(s) * (1.0 - saleProvRate(s, dage(saleProvSince(s))))) }, 0.0), 2))));
    js::objects::set(W, k::advTotal, W.get(k::arGross));
    js::objects::set(W, k::writtenOffRM, V::num(js::fix(js::arrays::reduce_n(_S, &|a: f64, s: V, _: f64| -> f64 { a + txWrittenOff(s) }, 0.0), 2)));
    js::objects::set(W, k::defUnits, V::num(js::fix(js::arrays::reduce_n(_S, &|a: f64, s: V, _: f64| -> f64 { a + txDeferUnits(s) }, 0.0), 2)));
    let _sr: V = if I.get(k::isSalt).t() { js::or(I.get(k::supplierReceivable), || NULL) } else { NULL };
    js::objects::set(W, k::supRecovGross, if _sr.t() { _sr.get(k::amount) } else { V::num(0.0) });
    let srDays: f64 = if _sr.t() { dage(_sr.get(k::since)) } else { 0.0 };
    js::objects::set(W, k::supRecovNet, if _sr.t() && _sr.get(k::status).is(s!("writtenOff")) { V::num(0.0) } else { V::num(js::fix(W.get(k::supRecovGross).n() * (1.0 - provRate(srDays)), 2)) });
    /* every other defaulted lot this book paid for, written off at once (supplierLosses); the object above keeps its own */
    js::objects::set(W, k::supLost, supplierLosses(_B, _sr));
    js::objects::set(W, k::supLostRM, V::num(js::fix(js::figure(js::arrays::reduce(W.get(k::supLost), &|a: V, l: V, _: f64| -> V { js::add(a, l.get(k::amount)) }, V::num(0.0)), k::toFixed), 2)));
    js::objects::set(W, k::cogs, V::num(js::arrays::reduce_n(W.get(k::pricedSales), &|a: f64, s: V, _: f64| -> f64 { a + ((s.get(k::qty).n() - txPendUnitsRaw(s)) * txUnitCost(s, W.get(k::wavgBuy)).n()) }, 0.0)));
    js::objects::set(W, k::grossMargin, V::num(W.get(k::revTotal).n() - W.get(k::cogs).n()));
    js::objects::set(W, k::marginPct, if W.get(k::revTotal).n() > 0.0 { V::num((W.get(k::grossMargin).n() / W.get(k::revTotal).n()) * 100.0) } else { V::num(0.0) });
    return W;
}) }

/* ============ COVER ============ how many days the free shelf lasts at the rate actually shipped */
pub fn coverStats(S: V) -> V { js::tidy(|| -> V {
    let MS: f64 = 86400000.0;
    let today: V = if js::dates::is(S.get(k::today)) { S.get(k::today) } else { js::dates::from(S.get(k::today)) };
    let rows: V = js::or(S.get(k::pricedSales), || js::arrays::new(0));
    let win = move |n: f64| -> f64 {
        js::region_page!();
        let from: V = js::dates::new(js::dates::get_time(today) - (n * MS));
        return js::fix(js::figure(js::arrays::reduce(js::arrays::filter(rows, &|s: V, _: f64| -> bool { js::ge(js::dates::from(s.get(k::date)), from) }), &|a: V, s: V, _: f64| -> V { js::add(a, txPhys(s)) }, V::num(0.0)), k::toFixed), 2);
    };
    let units14: f64 = win(14.0);
    let units28: f64 = win(28.0);
    let rate14: f64 = js::fix(units14 / 14.0, 3);
    let rate28: f64 = js::fix(units28 / 28.0, 3);
    let rate: f64 = if rate14 > 0.0 { rate14 } else { rate28 };
    let free: f64 = js::fix(S.get(k::currentStock).n() - S.get(k::defUnits).n(), 2);
    let usable: f64 = js::max(0.0, free);
    let days: V = if rate > 0.0 { V::num(js::fix(usable / rate, 1)) } else { NULL };
    let zero: V = if !days.nil() { js::dates::new(js::dates::get_time(today) + (days.n() * MS)) } else { NULL };
    return js::objects::lit(&[k::units14, k::units28, k::rate14, k::rate28, k::rate, k::free, k::days, k::zero, k::reorderAt, k::below, k::shortBy], &[V::num(units14), V::num(units28), V::num(rate14), V::num(rate28), V::num(rate), V::num(free), days, zero, S.get(k::reorderUnits), V::bool(free < S.get(k::reorderUnits).n()), V::num(js::fix(S.get(k::reorderUnits).n() - usable, 2))]);
}) }

/* ============ RESTOCK FROM MEASURED DEMAND ============
   "What is the typical buy size, so I can plan to restock properly, as inefficient inventory is also
   as costly." Then: coverage dynamic, every trend and forecast off measured data points, and the
   reorder point on the same footing, never more than two weeks and never less than four days.
   ONE BOOK AT A TIME, EVERY INPUT MEASURED, and the desk gathers them (restockFor in the master):
     rows      the book's demand rows {date, qty}: priced, not cancelled, not a reward
     today     the desk's clock; free is on hand less what is owed out, as coverStats reads it
     tiers     the supplier's quote [{qty, total}]; leakPct the book's measured leak per lot
     rhythm    {dow:[7], pay, mid}, the Whiteboard's factors, already shrunk; payWin its pay window
     dues      [{date, units}] a named customer's usual lot on the day their own cadence says
     holidays  iso -> name; holVerifiedTo where that table stops
     leadDays  order to receipt, median; reviewDays the median gap between his lots (null: not measured)
   THE FORECAST is base x trend x weekday x pay window for each day ahead. Base is the units a day,
   weighted by recency (half-life 14 days) over every calendar day of the book, silent ones included.
   Trend is the slope of weekly units over up to the last eight full weeks, pulled towards none by
   n/(n+8) and capped at 50% either way. A holiday in the window is flagged and moves nothing until
   one has been traded through, the Whiteboard's rule. Any window's demand is the run rate or what
   the named customers are due to take in it, whichever is more, and both are reported.
   THE REORDER POINT is lead days plus safety stock over the base rate, clamped to 4 and 14 days (his
   bound); safety is 1.65 sigma of the last 28 days' daily units, over the lead and review days.
   THE LOT is the cheapest to HOLD, not to buy: a tier's rate carries the leak for half the lot's cover,
   and a lot the forecast would not sell inside 28 days is overstock and is not offered.
   Every division is guarded to null, never NaN; a book with no demand returns {empty:true}. */
pub fn restockPlan(S: V) -> V { js::tidy(|| -> V {
    let MS: f64 = 86400000.0;
    let today: V = if js::dates::is(S.get(k::today)) { S.get(k::today) } else { js::dates::from(S.get(k::today)) };
    let rows: V = js::arrays::filter(js::or(S.get(k::rows), || js::arrays::new(0)), &|r: V, _: f64| -> bool { (r.t() && r.get(k::date).t()) && (r.get(k::qty).n() > 0.0) });
    if !(js::t(js::arrays::length(rows))) { return js::objects::lit(&[k::empty, k::n], &[TRUE, V::num(0.0)]); }
    let div = move |a: f64, b: V| -> V { if (b.t() && b.n().is_finite()) && a.is_finite() { V::num(a / b.n()) } else { NULL } };
    let r2 = move |v: V| -> V { if v.nil() { NULL } else { V::num(js::fix(js::figure(v, k::toFixed), 2)) } };
    let iso = move |d: V| -> V { js::arrays::slice(js::dates::to_iso(d), 0.0, 10.0) };
    let ageOf = move |d: V| -> f64 { js::round((today.n() - js::dates::from(d).n()) / MS) };
    let clamp = move |v: f64, lo: f64, hi: f64| -> f64 { js::min(hi, js::max(lo, v)) };
    /* ---- buy size: what one order looks like ---- */
    let qs: V = js::arrays::sort(js::arrays::map(rows, &|r: V, _: f64| -> V { V::num(r.get(k::qty).n()) }), &|a: V, b: V| -> f64 {
        let a: f64 = a.n();
        let b: f64 = b.n();
        a - b
    });
    let n: f64 = js::arrays::length(qs);
    let tot: V = js::arrays::reduce(qs, &|a: V, x: V, _: f64| -> V { js::add(a, x) }, V::num(0.0));
    let pct = move |p: f64| -> V {
        let k: f64 = (n - 1.0) * p;
        let lo: f64 = js::floor(k);
        let hi: f64 = js::ceil(k);
        return r2(js::add(js::nth(qs, lo), V::num((js::nth(qs, hi).n() - js::nth(qs, lo).n()) * (k - lo))));
    };
    let cnt: V = js::objects::new(0);
    js::arrays::for_each(qs, &|q: V, _: f64| { js::put(cnt, q, js::add(js::or(js::at(cnt, q), || V::num(0.0)), V::num(1.0))); });
    let common: V = js::arrays::slice(js::arrays::sort(js::arrays::map(js::objects::keys_of(cnt), &|q: V, _: f64| -> V { js::objects::lit(&[k::qty, k::n], &[V::num(q.n()), js::at(cnt, q)]) }), &|a: V, b: V| -> f64 { js::or_n(b.get(k::n).n() - a.get(k::n).n(), || a.get(k::qty).n() - b.get(k::qty).n()) }), 0.0, 3.0);
    let sUp: V = if !S.get(k::smallUpTo).nil() { S.get(k::smallUpTo) } else { V::num(1.0) };
    let bFrom: V = if !S.get(k::bigFrom).nil() { S.get(k::bigFrom) } else { V::num(3.0) };
    let bandOf = move |q: V| -> V { if js::le(q, js::add(sUp, V::num(0.0001))) { s!("small") } else { if q.n() >= (bFrom.n() - 0.0001) { s!("big") } else { s!("mid") } } };
    let bands: V = js::objects::lit(&[k::small, k::mid, k::big], &[js::objects::lit(&[k::orders, k::units], &[V::num(0.0), V::num(0.0)]), js::objects::lit(&[k::orders, k::units], &[V::num(0.0), V::num(0.0)]), js::objects::lit(&[k::orders, k::units], &[V::num(0.0), V::num(0.0)])]);
    js::arrays::for_each(qs, &|q: V, _: f64| {
        let b: V = js::at(bands, bandOf(q));
        js::objects::set(b, k::orders, V::num(b.get(k::orders).n() + 1.0));
        js::objects::set(b, k::units, js::add(b.get(k::units), q));
    });
    js::arrays::for_each(js::objects::keys_of(bands), &|k: V, _: f64| {
        let b: V = js::at(bands, k);
        js::objects::set(b, k::units, r2(b.get(k::units)));
        js::objects::set(b, k::orderShare, r2(div(b.get(k::orders).n(), V::num(n))));
        js::objects::set(b, k::unitShare, r2(div(b.get(k::units).n(), tot)));
    });
    let buy: V = js::objects::lit(&[k::n, k::conf, k::median, k::p25, k::p75, k::p90, k::mean, k::common, k::bands, k::smallUpTo, k::bigFrom], &[V::num(n), if n >= 40.0 { s!("measured") } else { s!("thin") }, pct(0.5), pct(0.25), pct(0.75), pct(0.9), r2(div(tot.n(), V::num(n))), common, bands, sUp, bFrom]);
    /* ---- base: units a day, recency weighted over every calendar day ----
         A BOOK YOUNGER THAN 28 DAYS IS READ OVER 28, the days before its first order counted silent. Two
         candy orders in three days read over three days forecast 174 unit a month and asked for 150 unit;
         no 28-day forecast stands on fewer than 28 days. The trend is read off the book's real weeks only. */
    let first: V = js::nth(js::arrays::sort_text(js::arrays::map(rows, &|r: V, _: f64| -> V { r.get(k::date) })), 0.0);
    let span: f64 = js::max(1.0, ageOf(first) + 1.0);
    let bSpan: f64 = js::max(span, 28.0);
    let byAge: V = js::arrays::filled(bSpan, V::num(0.0));
    js::arrays::for_each(rows, &|r: V, _: f64| {
        let a: f64 = ageOf(r.get(k::date));
        if (a >= 0.0) && (a < bSpan) { { let (t_76, t_77) = (byAge, V::num(a)); js::put(t_76, t_77, js::add(js::at(t_76, t_77), V::num(r.get(k::qty).n()))); } }
    });
    let wS: &Cell<f64> = &Cell::new(0.0);
    let uS: &Cell<f64> = &Cell::new(0.0);
    js::arrays::for_each_placed(byAge, &|u: V, a: f64| {
        let u: f64 = u.n();
        let w: f64 = js::pow(0.5, a / 14.0);
        wS.set(wS.get() + w);
        uS.set(uS.get() + (w * u));
    });
    let base: V = js::or(div(uS.get(), V::num(wS.get())), || V::num(0.0));
    /* ---- trend: weekly units over up to eight full weeks, today being part of none ---- */
    let nW: f64 = js::min(8.0, js::floor((span - 1.0) / 7.0));
    let wk: V = js::arrays::new(0);
    {
        let mut j: f64 = nW - 1.0;
        while j >= 0.0 {
            js::host::turn();
            {
                let mut s: V = V::num(0.0);
                {
                    let mut a: f64 = 1.0 + (7.0 * j);
                    while a <= (7.0 + (7.0 * j)) {
                        js::host::turn();
                        s = js::add(s, js::or(js::nth(byAge, a), || V::num(0.0)));
                        a = a + 1.0;
                    }
                }
                js::arrays::push_to(wk, s);
            }
            j = j - 1.0;
        }
    }
    let mut trendRaw: V = NULL;
    let mut trend: f64 = 0.0;
    if nW >= 2.0 {
        let mx: f64 = (nW - 1.0) / 2.0;
        let my: f64 = js::arrays::reduce(wk, &|a: V, x: V, _: f64| -> V { js::add(a, x) }, V::num(0.0)).n() / nW;
        let sxy: &Cell<f64> = &Cell::new(0.0);
        let sxx: &Cell<f64> = &Cell::new(0.0);
        js::arrays::for_each_placed(wk, &|y: V, x: f64| {
            let y: f64 = y.n();
            sxy.set(sxy.get() + ((x - mx) * (y - my)));
            sxx.set(sxx.get() + ((x - mx) * (x - mx)));
        });
        let rel: V = div(div(sxy.get(), V::num(sxx.get())).n(), V::num(my));
        if !rel.nil() {
            trendRaw = V::num(js::fix(js::figure(rel, k::toFixed), 4));
            trend = js::fix(clamp((rel.n() * nW) / (nW + 8.0), -(0.5), 0.5), 4);
        }
    }
    /* ---- volatility: daily units over the last 28 days ---- */
    let last: V = js::arrays::slice(byAge, 0.0, 28.0);
    let lm: f64 = js::arrays::reduce(last, &|a: V, x: V, _: f64| -> V { js::add(a, x) }, V::num(0.0)).n() / js::arrays::length(last);
    let sigma: f64 = if js::arrays::length(last) > 1.0 { js::sqrt(js::arrays::reduce_n(last, &|a: f64, x: V, _: f64| -> f64 {
        let x: f64 = x.n();
        a + ((x - lm) * (x - lm))
    }, 0.0) / (js::arrays::length(last) - 1.0)) } else { 0.0 };
    let lead: f64 = js::max(1.0, js::or0(S.get(k::leadDays).n()));
    let reviewMeasured: bool = !S.get(k::reviewDays).nil() && (S.get(k::reviewDays).n() > 0.0);
    let review: f64 = if reviewMeasured { S.get(k::reviewDays).n() } else { 14.0 };
    /* ---- the daily forecast ---- */
    let H: f64 = js::max(28.0, js::ceil(14.0 + review));
    let R: V = js::or(S.get(k::rhythm), || NULL);
    let pw: V = js::or(S.get(k::payWin), || js::funcs::new(Box::new(move |_: &[V]| -> V { FALSE })));
    let hol: V = js::or(S.get(k::holidays), || js::objects::new(0));
    let days: V = js::arrays::new(0);
    {
        let mut i: f64 = 1.0;
        while i <= H {
            js::host::turn();
            {
                let dt: V = js::dates::new(js::dates::get_time(today) + (i * MS));
                let d: V = iso(dt);
                let fD: f64 = if (R.t() && R.get(k::dow).t()) && !js::nth(R.get(k::dow), js::dates::day_of_week(dt)).nil() { js::nth(R.get(k::dow), js::dates::day_of_week(dt)).n() } else { 1.0 };
                let fP: f64 = if R.t() { if js::funcs::call(pw, &[dt]).t() { if !R.get(k::pay).nil() { R.get(k::pay).n() } else { 1.0 } } else { if !R.get(k::mid).nil() { R.get(k::mid).n() } else { 1.0 } } } else { 1.0 };
                let fT: f64 = clamp(1.0 + ((trend * i) / 7.0), 0.5, 1.5);
                js::arrays::push_to(days, js::objects::lit(&[k::iso, k::units, k::hol], &[d, V::num(((base.n() * fT) * fD) * fP), js::or(js::at(hol, d), || NULL)]));
            }
            i = i + 1.0;
        }
    }
    let dues: V = js::arrays::map(js::arrays::filter(js::or(S.get(k::dues), || js::arrays::new(0)), &|x: V, _: f64| -> bool { (x.t() && x.get(k::date).t()) && (x.get(k::units).n() > 0.0) }), &|x: V, _: f64| -> V {
        js::objects::lit(&[k::date, k::units, k::id, k::off], &[x.get(k::date), V::num(x.get(k::units).n()), js::or(x.get(k::id), || NULL), V::num(js::max(1.0, -ageOf(x.get(k::date))))])
    });
    let run = move |a: f64, b: f64| -> f64 {
        js::region_page!();
        js::arrays::reduce_n(days, &|s: f64, d: V, k: f64| -> f64 { s + (d.get(k::units).n() * js::max(0.0, js::min(k + 1.0, b) - js::max(k, a))) }, 0.0)
    };
    let named = move |a: f64, b: f64| -> V { js::tidy_page!({
        js::arrays::reduce(js::arrays::filter(dues, &|x: V, _: f64| -> bool { (x.get(k::off).n() > a) && (x.get(k::off).n() <= b) }), &|s: V, x: V, _: f64| -> V { js::add(s, x.get(k::units)) }, V::num(0.0))
    }) };
    let demand = move |a: f64, b: f64| -> V { js::tidy_page!({
        let r: f64 = run(a, b);
        let m: V = named(a, b);
        return js::objects::lit(&[k::run, k::named, k::r#use, k::by], &[r2(V::num(r)), r2(m), r2(V::num(js::max(r, m.n()))), if m.n() > r { s!("named") } else { s!("run") }]);
    }) };
    /* ---- the reorder point ---- */
    let safety: f64 = (1.65 * sigma) * js::sqrt(lead + review);
    let cover: V = div(safety, base);
    let rawDays: V = if cover.nil() { V::num(14.0) } else { js::add(V::num(lead), cover) };
    let rDays: f64 = js::fix(clamp(rawDays.n(), 4.0, 14.0), 1);
    let bound: V = if rawDays.n() < 4.0 { s!("floor") } else { if rawDays.n() > 14.0 { s!("ceiling") } else { NULL } };
    let reorderUnits: V = demand(0.0, rDays).get(k::r#use);
    let free: f64 = js::fix(js::or0(S.get(k::free).n()), 2);
    /* ---- when the free inventory reaches the reorder point, and when it runs out, on the run rate ---- */
    let reach = move |lvl: V| -> V { js::tidy_page!({
        if free <= js::add(lvl, V::num(1e-9)).n() { return V::num(0.0); }
        let mut c: V = V::num(0.0);
        {
            let mut k: f64 = 0.0;
            while k < js::arrays::length(days) {
                js::host::turn();
                {
                    let u: V = js::nth(days, k).get(k::units);
                    if (free - js::add(c, u).n()) <= js::add(lvl, V::num(1e-9)).n() { return V::num(js::fix(js::figure(js::add(V::num(k), div((free - lvl.n()) - c.n(), u)), k::toFixed), 1)); }
                    c = js::add(c, u);
                }
                k = k + 1.0;
            }
        }
        return NULL;
    }) };
    let reachD: V = reach(reorderUnits);
    let coverD: V = reach(V::num(0.0));
    let dayISO = move |d: V| -> V { if d.nil() { NULL } else { iso(js::dates::new(js::dates::get_time(today) + (js::ceil(d.n()) * MS))) } };
    /* ---- the lot ---- */
    let need: V = r2(V::num(js::max(0.0, js::add(reorderUnits, demand(rDays, rDays + review).get(k::r#use)).n() - free)));
    let d28: V = demand(0.0, 28.0);
    let perDay: V = div(d28.get(k::r#use).n(), V::num(28.0));
    let leakDay: f64 = js::n_or0(div(js::or0(S.get(k::leakPct).n()) / 100.0, V::num(review)));
    let price = move |q: f64, t: V| -> V {
        let rate: f64 = t.get(k::total).n() / t.get(k::qty).n();
        let cov: V = div(q, perDay);
        return js::objects::lit(&[k::qty, k::total, k::rate, k::lots, k::tier, k::cover, k::score], &[r2(V::num(q)), r2(V::num(rate * q)), r2(V::num(rate)), V::num(js::round(q / t.get(k::qty).n())), t.get(k::qty), if cov.nil() { NULL } else { V::num(js::fix(js::figure(cov, k::toFixed), 1)) }, V::num(js::fix(rate * (1.0 + (leakDay * (if cov.nil() { 0.0 } else { cov.n() / 2.0 }))), 4))]);
    };
    let tiers: V = js::arrays::sort(js::arrays::map(js::arrays::filter(js::or(S.get(k::tiers), || js::arrays::new(0)), &|t: V, _: f64| -> bool { (t.t() && (t.get(k::qty).n() > 0.0)) && (t.get(k::total).n() > 0.0) }), &|t: V, _: f64| -> V { js::objects::lit(&[k::qty, k::total], &[V::num(t.get(k::qty).n()), V::num(t.get(k::total).n())]) }), &|a: V, b: V| -> f64 { a.get(k::qty).n() - b.get(k::qty).n() });
    let cands: V = js::arrays::new(0);
    js::arrays::for_each(tiers, &|t: V, _: f64| {
        {
            let mut k: f64 = 1.0;
            'c83: while k <= 1000.0 {
                js::host::turn();
                {
                    let q: f64 = k * t.get(k::qty).n();
                    if q > js::add(d28.get(k::r#use), V::num(1e-9)).n() { break 'c83; }
                    if q >= (need.n() - 1e-9) { js::arrays::push_to(cands, price(q, t)); }
                }
                k = k + 1.0;
            }
        }
    });
    /* A LOT MAY MIX TIERS. Oil needed 53 unit under a 90 unit cap and was offered 6 x 10 unit for 600 when 50 + 10 is
         480: one tier's multiples were the only candidates. Every mix of two or more tiers inside the cap is scored the same way,
         at its blended rate; `mix` lists it, largest tier first, and `tier` is the largest. */
    if js::arrays::length(tiers) > 1.0 {
        let cnt: V = js::arrays::filled(js::arrays::length(tiers), V::num(0.0));
        let seen: &Cell<f64> = &Cell::new(0.0);
        fn walkMix<F1: Fn(f64, V) -> V + Copy, F2: Fn(V) -> V + Copy>(seen: &Cell<f64>, tiers: V, need: V, cnt: V, div: F1, perDay: V, cands: V, r2: F2, leakDay: f64, d28: V, i: f64, q: f64, tot: f64) {
            if { let t_84 = seen.get() + 1.0; seen.set(t_84); t_84 } > 50000.0 { return; }
            if i == js::arrays::length(tiers) {
                if (q >= (need.n() - 1e-9)) && (js::arrays::length(js::arrays::filter(cnt, &|n: V, _: f64| -> bool {
                    let n: f64 = n.n();
                    n > 0.0
                })) > 1.0) {
                    let cov: V = div(q, perDay);
                    let rate: f64 = tot / q;
                    js::arrays::push_to(cands, js::objects::lit(&[k::qty, k::total, k::rate, k::lots, k::tier, k::mix, k::cover, k::score], &[r2(V::num(q)), r2(V::num(tot)), r2(V::num(rate)), js::arrays::reduce(cnt, &|a: V, n: V, _: f64| -> V { js::add(a, n) }, V::num(0.0)), js::at(tiers, js::arrays::pop(js::arrays::filter(js::arrays::map(cnt, &|n: V, k: f64| -> V {
                        let n: f64 = n.n();
                        if n > 0.0 { V::num(k) } else { V::num(-(1.0)) }
                    }), &|k: V, _: f64| -> bool {
                        let k: f64 = k.n();
                        k >= 0.0
                    }))).get(k::qty), js::arrays::reverse(js::arrays::filter(js::arrays::map(tiers, &|t: V, k: f64| -> V { js::objects::lit(&[k::tier, k::n], &[t.get(k::qty), js::nth(cnt, k)]) }), &|x: V, _: f64| -> bool { x.get(k::n).n() > 0.0 })), if cov.nil() { NULL } else { V::num(js::fix(js::figure(cov, k::toFixed), 1)) }, V::num(js::fix(rate * (1.0 + (leakDay * (if cov.nil() { 0.0 } else { cov.n() / 2.0 }))), 4))]));
                }
                return;
            }
            {
                let mut n: f64 = 0.0;
                while (q + (n * js::nth(tiers, i).get(k::qty).n())) <= js::add(d28.get(k::r#use), V::num(1e-9)).n() {
                    js::host::turn();
                    js::put(cnt, V::num(i), V::num(n));
                    walkMix(seen, tiers, need, cnt, div, perDay, cands, r2, leakDay, d28, i + 1.0, q + (n * js::nth(tiers, i).get(k::qty).n()), tot + (n * js::nth(tiers, i).get(k::total).n()));
                    n = n + 1.0;
                }
            }
            js::put(cnt, V::num(i), V::num(0.0));
        }
        walkMix(seen, tiers, need, cnt, div, perDay, cands, r2, leakDay, d28, 0.0, 0.0, 0.0);
    }
    let best = move |l: V| -> V { js::tidy_page!({
        js::or(js::nth(js::arrays::sort(js::arrays::slice(l, 0.0, f64::INFINITY), &|a: V, b: V| -> f64 { js::or_n(a.get(k::score).n() - b.get(k::score).n(), || a.get(k::qty).n() - b.get(k::qty).n()) }), 0.0), || NULL)
    }) };
    let smallest = move |t: V| -> V { price(js::max(1.0, js::ceil((need.n() - 1e-9) / t.get(k::qty).n())) * t.get(k::qty).n(), t) };
    let mut lot: V = best(cands);
    /* nothing fits under the 28-day cap: the smallest lot that covers the need, marked as overstock */
    if !lot.t() && js::t(js::arrays::length(tiers)) {
        lot = js::nth(js::arrays::sort(js::arrays::map(tiers, &|a0: V, _: f64| -> V { smallest(a0) }), &|a: V, b: V| -> f64 { js::or_n(a.get(k::qty).n() - b.get(k::qty).n(), || a.get(k::rate).n() - b.get(k::rate).n()) }), 0.0);
        js::objects::set(lot, k::overstock, TRUE);
    }
    /* THE NEXT PRICE BREAK: a cheaper tier than the chosen lot's, and why it lost; or, where the lot is
         itself on a cheaper tier than the highest rate, the break it took and why it won */
    let mut next: V = NULL;
    if lot.t() {
        let cheaper: V = js::nth(js::arrays::sort(js::arrays::filter(tiers, &|t: V, _: f64| -> bool { (t.get(k::total).n() / t.get(k::qty).n()) < (lot.get(k::rate).n() - 0.005) }), &|a: V, b: V| -> f64 { (b.get(k::total).n() / b.get(k::qty).n()) - (a.get(k::total).n() / a.get(k::qty).n()) }), 0.0);
        if cheaper.t() {
            let alt: V = js::or(best(js::arrays::filter(cands, &|c: V, _: f64| -> bool { js::same(c.get(k::tier), cheaper.get(k::qty)) && !(c.get(k::mix).t()) })), || smallest(cheaper));
            next = js::objects::assign_all(alt, &[js::objects::lit(&[k::won, k::why], &[FALSE, if js::gt(alt.get(k::qty), js::add(d28.get(k::r#use), V::num(1e-9))) { s!("overstock") } else { s!("leak") }])]);
        } else {
            let pricier: V = js::nth(js::arrays::sort(js::arrays::filter(tiers, &|t: V, _: f64| -> bool { (t.get(k::total).n() / t.get(k::qty).n()) > js::add(lot.get(k::rate), V::num(0.005)).n() }), &|a: V, b: V| -> f64 { (a.get(k::total).n() / a.get(k::qty).n()) - (b.get(k::total).n() / b.get(k::qty).n()) }), 0.0);
            if pricier.t() {
                let alt: V = js::or(best(js::arrays::filter(cands, &|c: V, _: f64| -> bool { js::same(c.get(k::tier), pricier.get(k::qty)) && !(c.get(k::mix).t()) })), || smallest(pricier));
                next = js::objects::merge(&[lot, js::objects::lit(&[k::won, k::why, k::over], &[TRUE, s!("rate"), alt])]);
            }
        }
    }
    return js::objects::lit(&[k::empty, k::n, k::conf, k::buy, k::base, k::days, k::young, k::trend, k::trendRaw, k::weeks, k::sigma, k::lead, k::review, k::reviewMeasured, k::forecast, k::reorder, k::free, k::coverDays, k::coverDate, k::reachDays, k::reachDate, k::below, k::need, k::lot, k::next, k::leakPct, k::dues, k::hols, k::pastTable], &[FALSE, V::num(n), buy.get(k::conf), buy, r2(base), V::num(span), V::bool(span < 28.0), V::num(trend), trendRaw, V::num(nW), r2(V::num(sigma)), V::num(lead), V::num(review), V::bool(reviewMeasured), js::objects::lit(&[k::d7, k::d14, k::d28], &[demand(0.0, 7.0), demand(0.0, 14.0), d28]), js::objects::lit(&[k::days, k::rawDays, k::bound, k::units, k::safety, k::min, k::max], &[V::num(rDays), V::num(js::fix(js::figure(rawDays, k::toFixed), 1)), bound, reorderUnits, r2(V::num(safety)), V::num(4.0), V::num(14.0)]), V::num(free), coverD, dayISO(coverD), reachD, dayISO(reachD), V::bool(free <= js::add(reorderUnits, V::num(1e-9)).n()), need, lot, next, V::num(js::or0(S.get(k::leakPct).n())), js::arrays::filter(dues, &|x: V, _: f64| -> bool { x.get(k::off).n() <= H }), js::arrays::map(js::arrays::filter(days, &|d: V, _: f64| -> bool { d.get(k::hol).t() }), &|d: V, _: f64| -> V { js::objects::lit(&[k::iso, k::name], &[d.get(k::iso), d.get(k::hol)]) }), if S.get(k::holVerifiedTo).t() { V::bool(js::gt(iso(js::dates::new(js::dates::get_time(today) + (28.0 * MS))), S.get(k::holVerifiedTo))) } else { FALSE }]);
}) }

/* ============ COMMITMENTS ============ what is owed out (paid ahead of delivery) and promised
   (agreed, nothing moved), which is the part of the forecast the phone and the drafter read */
pub fn commitments(sales: V, currentStock: f64) -> V { js::tidy(|| -> V {
    let rows: V = js::or(sales, || js::arrays::new(0));
    let defRows: V = js::arrays::map(js::arrays::filter(rows, &|s: V, _: f64| -> bool { txDeferUnits(s) > 0.009 }), &|s: V, _: f64| -> V { js::objects::lit(&[k::id, k::kg, k::rm, k::why], &[s.get(k::customer), V::num(js::fix(txDeferUnits(s), 2)), V::num(0.0), s!("paid ahead of delivery")]) });
    let pendRows: V = js::arrays::map(js::arrays::filter(rows, &|s: V, _: f64| -> bool { txPendUnits(s) > 0.009 }), &|s: V, _: f64| -> V { js::objects::lit(&[k::id, k::kg, k::rm, k::why], &[s.get(k::customer), V::num(js::fix(txPendUnits(s), 2)), V::num(txPendRM(s)), s!("agreed, nothing moved")]) });
    let owedUnits: f64 = js::fix(js::figure(js::arrays::reduce(defRows, &|a: V, r: V, _: f64| -> V { js::add(a, r.get(k::kg)) }, V::num(0.0)), k::toFixed), 2);
    let promUnits: f64 = js::fix(js::figure(js::arrays::reduce(pendRows, &|a: V, r: V, _: f64| -> V { js::add(a, r.get(k::kg)) }, V::num(0.0)), k::toFixed), 2);
    let promRM: f64 = js::fix(js::figure(js::arrays::reduce(pendRows, &|a: V, r: V, _: f64| -> V { js::add(a, r.get(k::rm)) }, V::num(0.0)), k::toFixed), 2);
    let commitUnits: f64 = js::fix(owedUnits + promUnits, 2);
    return js::objects::lit(&[k::defRows, k::pendRows, k::owedUnits, k::promUnits, k::promRM, k::commitUnits, k::shortUnits, k::coverable], &[defRows, pendRows, V::num(owedUnits), V::num(promUnits), V::num(promRM), V::num(commitUnits), V::num(js::fix(js::max(0.0, commitUnits - currentStock), 2)), V::bool(currentStock >= commitUnits)]);
}) }

/* ============ THE RESTOCK LIGHT, FOUR STEPS ============ one colour a
   book, the worst step that holds. `commitUnits` is commitments().commitUnits, owed out (paid ahead) plus agreed with nothing moved;
   `demand.agreed` is the agreed part (commitments().promUnits). Free is the shelf less what is owed out; after is free less what is agreed.
   `demand` also carries the book's measured demand, restockPlan's own: `coverDays`, the days its free stock lasts at the forecast
   (null past the forecast or with no demand), and `usual`, its median order (buy.median).
     RED, Out of stock: nothing free, the shelf empty or every unit on it paid for ahead. An agreed order never makes a book red
       (a pending order showing Out of stock would deter people from ordering).
     AMBER, Low on stock: what is agreed takes it under one usual order or to nothing (the most an agreed order can do), or free
       lasting LIGHT_DAYS.low days or fewer.
     YELLOW, Selling fast: free lasting LIGHT_DAYS.fast days or fewer.
     GREEN, Available: otherwise, and on a book with no demand measured that still has stock free.
   The basis, replayed over every book's days with the engine's own forecast: cover of 7 days or fewer
   caught 88% of the times the shelf fell under one usual order within the week (62% of those lit came true); 3 days or fewer
   caught 65% of the times it did so within three days (71% came true). Half a hundredth is no unit, as everywhere.
   `by` is the day he expects the next lot (YYYY-MM-DD), shown only while the light is not green and the day is not past. */
static mut LIGHT_DAYS__: V = UNDEF;
pub fn LIGHT_DAYS() -> V { unsafe { LIGHT_DAYS__ } }

pub fn restockLight(shelf: f64, commitUnits: f64, demand: V) -> V {
    let d: V = js::or(demand, || js::objects::new(0));
    let agreed: f64 = js::max(0.0, js::or0(d.get(k::agreed).n()));
    let after: f64 = js::or0(shelf) - js::or0(commitUnits);
    let free: f64 = after + agreed;
    if free < 0.005 { return s!("red"); }
    let cover: V = if d.get(k::coverDays).nil() || !(d.get(k::coverDays).n().is_finite()) { NULL } else { V::num(d.get(k::coverDays).n()) };
    let usual: f64 = js::or0(d.get(k::usual).n());
    if ((after < 0.005) || ((usual > 0.0) && ((usual - after) > 0.005))) || (!cover.nil() && js::le(cover, LIGHT_DAYS().get(k::low))) { return s!("amber"); }
    if !cover.nil() && js::le(cover, LIGHT_DAYS().get(k::fast)) { return s!("yellow"); }
    return s!("green");
}

pub fn restockSupply(shelf: f64, commitUnits: f64, by: V, today: V, demand: V) -> V {
    let light: V = restockLight(shelf, commitUnits, demand);
    let ok: bool = (!light.is(s!("green")) && js::regex::test(r"^\d{4}-\d{2}-\d{2}$", "", js::or(by, || EMPTY).text())) && js::ge(by.text(), js::or(today, || EMPTY).text());
    return js::objects::lit(&[k::light, k::by], &[light, if ok { by.text() } else { NULL }]);
}

/* ============ A ROW AS THE PHONE SEES IT ============ the ledger and open-order shape of the
   payload: what was traded, what moved, what is still to be handed over each way, and a state
   word. No cost and no margin, because the phone is public. */
pub fn ledgerRow(t: V, dir: V, defaultProd: V) -> V { js::tidy(|| -> V {
    let q: f64 = js::or0(t.get(k::qty).n());
    let tot: f64 = js::or0(t.get(k::total).n());
    let buy: bool = dir.is(s!("B"));
    let paidRM: V = if buy { V::num(poCash(t)) } else { txPaid(t) };
    let mv: V = if buy { poRecvUnits(t) } else { txEffDeliv(t) };
    /* A CANCELLED ROW OWES NOTHING, EITHER WAY. txPendRM and txPendUnits have said so since
         they were written and txDeferUnits; this shape said a cancelled order still owed
         its whole total and its whole quantity, on all five cancelled sales on the book, beside a
         state that says canc. Money the customer had paid on a cancelled order is a refund, which is
         customerRefunds' shape, not a negative here. */
    let oweRM: f64 = if t.get(k::cancelled).t() { 0.0 } else { js::fix(js::max(0.0, (if buy { tot } else { txOwed(t) }) - paidRM.n()), 2) };
    let oweUnits: f64 = if t.get(k::cancelled).t() { 0.0 } else { js::fix(js::max(0.0, q - mv.n()), 2) };
    let mut st: V = UNDEF;
    if t.get(k::cancelled).t() { st = s!("canc"); } else if !(t.get(k::date).t()) || t.get(k::pending).t() { st = s!("pend"); } else if (oweRM < 0.005) && (oweUnits < 0.005) { st = s!("done"); } else if (oweUnits >= 0.005) && (oweRM >= 0.005) { st = s!("part"); } else if oweUnits >= 0.005 { st = if buy { s!("dueStock") } else { s!("oweStock") }; } else { st = if buy { s!("oweMoney") } else { s!("dueMoney") }; }
    let r: V = js::objects::lit(&[k::d, k::p, k::dir, k::q, k::t, k::cash, k::mv, k::st], &[js::or(t.get(k::date), || NULL), js::or(js::or(t.get(k::customer), || t.get(k::supplier)), || EMPTY), dir, V::num(q), V::num(tot), V::num(js::fix(js::figure(paidRM, k::toFixed), 2)), V::num(js::fix(js::figure(mv, k::toFixed), 2)), st]);
    if oweRM >= 0.005 { js::objects::set(r, k::oweRM, V::num(oweRM)); }
    if oweUnits >= 0.005 { js::objects::set(r, k::oweUnits, V::num(oweUnits)); }
    if !buy && (t.get(k::delivery).n() > 0.0) { js::objects::set(r, k::dv, V::num(js::fix(t.get(k::delivery).n(), 2))); }
    let pr: V = js::or(t.get(k::product), || defaultProd);
    if !js::same(pr, defaultProd) { js::objects::set(r, k::pr, pr); }
    /* THE ID AND THE ATTRIBUTION, so the phone can name a row and prefill an edit of it.
         Neither is a cost and neither is a margin, so neither trips the leak rule the rest of this
         shape obeys: a rid is opaque and an attribution is a code that is already on the roster the
         payload ships anyway. THE NOTE IS STILL NOT HERE, and that is the one field the phone
         editor cannot touch: the notes carry lot costs and margins in prose, and this app is
         public by decision. That is a policy line, not a size one. */
    if t.get(k::rid).t() { js::objects::set(r, k::rid, t.get(k::rid)); }
    /* THE RAW FIGURES, WHERE THEY DIFFER FROM THE DERIVED ONES. r.cash is txPaid and
         r.mv is txEffDeliv, which is right for READING a row (they are what the row has
         actually settled) and wrong for EDITING one: a correction writes the raw cash and
         deliveredQty fields, and on the thirteen rows carrying in-kind settlements the two
         part company. The phone's editor prefilled the derived figure into a box that writes
         the raw field, so retyping 100 over a shown 80 on a row whose raw cash was 0
         would have set effective paid to 180. Emitted only where they differ, which is
         what keeps this a few bytes rather than two fields on every row. */
    if !dir.is(s!("B")) {
        if js::abs(js::n_or0(t.get(k::cash)) - paidRM.n()) > 0.005 { js::objects::set(r, k::cashRaw, V::num(js::n_or0(t.get(k::cash)))); }
        if js::abs(js::n_or0(t.get(k::deliveredQty)) - mv.n()) > 0.005 { js::objects::set(r, k::delivRaw, V::num(js::n_or0(t.get(k::deliveredQty)))); }
    }
    let at: V = attributionOf(t, if dir.is(s!("B")) { s!("supplier") } else { s!("customer") });
    if at.get(k::assoc).t() {
        js::objects::set(r, k::r#as, at.get(k::assoc));
        js::objects::set(r, k::st2, at.get(k::stream));
        if at.get(k::downstream).t() { js::objects::set(r, k::dn, at.get(k::downstream)); }
    }
    /* EVERY REMAINING EDITABLE ATTRIBUTE, so the phone's editor can prefill a row rather
         than offering a blank box for a field that already has a value. Emitted only when present,
         which is why this costs 2 KB across 125 rows: most rows carry none of them.

         TWO ARE DELIBERATELY ABSENT AND MUST STAY ABSENT. `cost` is a per-unit cost, which is the
         one figure the phone app's leak gate banned outright. `note` is prose that quotes lot costs and
         margins in words, which is the same ban in a longer form. The phone therefore cannot edit
         those two, and its sheet says so rather than leaving it a mystery: it will not offer to
         replace a value it is not allowed to show you. */
    'c86: for k in js::arrays::Iter::of(js::arrays::concat(CORRECT_DATE(), &[CORRECT_TEXT(), CORRECT_BOOL(), js::arrays::of(&[s!("receivedQty"), s!("settledRM"), s!("settledKg"), s!("rebate"), s!("rebateKg"), s!("goodwill")])])) {
        if k.is(s!("date")) || k.is(s!("note")) { continue 'c86; }
        if !js::at(t, k).nil() && (js::at(t, k) != FALSE) { js::put(r, k, js::at(t, k)); }
    }
    return r;
}) }

pub fn openable(r: V) -> bool { return !r.get(k::st).is(s!("done")) && !r.get(k::st).is(s!("canc")); }

/* WHO THE ASSOCIATE IS, READ BACK OUT OF A ROW. An attribution is not stored the way it is
   typed: a row has no assoc field and no stream field, and the book never carried either.
   What it carries is the desk's translation of them, and the two streams translate
   differently.

     R2  the row books TO the associate. The counterparty field holds the associate, rev is
         'R2', and the actual buyer is kept beside it as downstream. The buyer is not the
         counterparty on that row and gets no statement from it.
     R3  the row books to the BUYER as normal, and the introduction is credited beside it:
         ref holds the associate, refKg the size.

   So the associate has to be DERIVED from a row rather than read off a field, and clearing
   an R2 has to put the buyer back from downstream or the counterparty is lost outright.
   It lives here, in the engine, because several places need the same answer: the fold's
   applyAmend, the desk's row editor and the phone payload below. A copy of their
   own in any of them is exactly the drift this file exists to stop. */
/* WHAT A CORRECTION MAY SET, grouped by how each field is checked. It lives in the engine
   for the same reason attributionOf does, one line above: the drafter decides whether to
   accept a correction and the fold's applyAmend alone applies it, and both
   have to agree about which fields exist and what kind each one is. A table in two
   places is a table that will differ.

   NOT HERE, and excluded rather than forgotten: rid (identity), amend and mod (the trail),
   rev/ref/refKg (derived from assoc + stream) and a purchase's status (derived from cash
   against total). Everything a person typed is editable; nothing the desk computes is. */
static mut CORRECT_NUM_POS__: V = UNDEF;
pub fn CORRECT_NUM_POS() -> V { unsafe { CORRECT_NUM_POS__ } }

/* rebate and goodwill are FLAGS, not amounts -- every row that carries either stores
   it as true, never a figure, and the real redemption size lives in the neighbouring
   rebateKg. Both sat here as numeric until an untouched Save on a rebate-settled phone row
   queued a boolean coerced into a blank number box back out as null, silently clearing the
   flag. Kept out of CORRECT_NUM_NN and into CORRECT_BOOL instead. */
/* `delivery` is the amount of an order's total that is the delivery charge, typed per order. It is INSIDE the total, so nothing that reads what is owed or
   paid changes; what changes is the rate, which is struck on the goods: txGoods below. */
static mut CORRECT_NUM_NN__: V = UNDEF;
pub fn CORRECT_NUM_NN() -> V { unsafe { CORRECT_NUM_NN__ } }

/* `expectedOn` is the day a purchase is expected, a lot's alone (correctionFaults refuses it on a sale, on a lot that would be
   wholly received and before the order's day). It is KEPT after the lot lands, so on time reads off the dates (lotOnTime); no cost reader names it. */
static mut CORRECT_DATE__: V = UNDEF;
pub fn CORRECT_DATE() -> V { unsafe { CORRECT_DATE__ } }

static mut CORRECT_BOOL__: V = UNDEF;
pub fn CORRECT_BOOL() -> V { unsafe { CORRECT_BOOL__ } }

static mut CORRECT_CODE__: V = UNDEF;
pub fn CORRECT_CODE() -> V { unsafe { CORRECT_CODE__ } }

/* handover says WHO MOVED THE GOODS, 'delivered' when he drove and 'collected' when
   they came. Absent is not a third answer, it is NO answer: the share of orders delivered
   is measured over the rows that say, so a row
   that has not been asked has to be distinguishable from one that has. It rides in
   CORRECT_TEXT because everything a text field does is what it needs, an empty box clearing
   the key included; the only thing it adds is a closed list of values, which the drafter
   checks and both editors render as a select rather than a box to mistype into. */
static mut HANDOVER__: V = UNDEF;
pub fn HANDOVER() -> V { unsafe { HANDOVER__ } }

/* `trip` joins, so a buyer's same-day rows entered apart can be made one
   order, a Correction each; Counter Admin's These are one order is the only road that sets it (src/maker-inputs.js makerTripJoin),
   and correctionFaults below holds it to the desk's own id on a sale. */
static mut CORRECT_TEXT__: V = UNDEF;
pub fn CORRECT_TEXT() -> V { unsafe { CORRECT_TEXT__ } }

static mut CORRECT_REQUIRED__: V = UNDEF;
pub fn CORRECT_REQUIRED() -> V { unsafe { CORRECT_REQUIRED__ } }

static mut CORRECTABLE__: V = UNDEF;
pub fn CORRECTABLE() -> V { unsafe { CORRECTABLE__ } }

/* AN R2 ROW BOOKS TO THE ASSOCIATE'S BUCKET, SO THE ASSOCIATE IS WHOEVER OWNS THE CODE IT SITS ON.
   A row filed on the plain code reads the same way, which is what lets a correction name
   the associate unchanged and still move the row into the bucket. The downstream is read as stored:
   an old row carrying its own bucket there is a leg a correction can clear. */
pub fn attributionOf(row: V, partyKey: V) -> V {
    let pk: V = js::or(partyKey, || if !row.get(k::supplier).nil() { s!("supplier") } else { s!("customer") });
    if row.get(k::rev).is(s!("R2")) { return js::objects::lit(&[k::assoc, k::stream, k::downstream], &[ownerCode(js::at(row, pk)), s!("R2"), js::or(row.get(k::downstream), || NULL)]); }
    if row.get(k::r#ref).t() { return js::objects::lit(&[k::assoc, k::stream, k::downstream], &[row.get(k::r#ref), s!("R3"), NULL]); }
    return js::objects::lit(&[k::assoc, k::stream, k::downstream], &[NULL, NULL, NULL]);
}

/* ====== ONE RULER FOR WHETHER A CORRECTION IS LEGAL ======================
   FOUR readers decide this and only two ever held a rule. The drafter refused at the gate,
   tools/fold.mjs refused again in --plan with a rule of its own, applyAmend wrote whatever it
   was handed, and the desk's ovAmend PREVIEWED whatever it was handed. So the row editor drew a
   cancelled-and-delivered order as done, and the queue then refused the very edit the desk had
   just shown the owner as applied. A desk and a fold that disagree about what an edit does is two
   books. The cross-field refusals live here now and every caller reads them from one place (three since the desk's ovAmend
   went).
   WHAT STAYS WITH THE DRAFTER: the per-field type and roster checks. It is the only reader taking
   untyped input off the wire; the other three are handed values the drafter has already typed. */
/* ====== THE SAME MONEY BY TWO ROADS =========================================
   A payment against the account and cash at the counter on the same order can both be drafted on
   the row at 0 paid, each saying it settles it: cash then reads 420 on 210, Completed, the second
   210 nowhere. This refuses a payment
   the drafter MEASURED BEFORE OTHER MONEY REACHED ITS ROW, which would now take the row past what it
   owes. `drafted` is the row's paid figure the draft was measured on (the drafted row's `cash`, which
   is ledgerRow's txPaid or poCash). A payment drafted on the row as it stands, flagged past what it
   owes and approved, is his decision and folds; with no `drafted` (a hand-written
   batch) it measures nothing. A ceiling, not a reader of what is owed: txAdvance stays that. A sale
   owes the goods and the delivery less what was paid, cash and in kind; a lot owes its total less
   poCash, a pending lot having paid nothing; an unpriced row has no figure to be past. ONE RULE, read
   by the fold's plan on the row as its batch leaves it and by applyAmend. */
pub fn payFault(row: V, cash: f64, isSale: V, drafted: V) -> V {
    let c: f64 = js::or0(cash);
    if (((!(c > 0.009) || !row.t()) || row.get(k::unpriced).t()) || drafted.nil()) || !(drafted.n().is_finite()) { return EMPTY; }
    let paid: V = if isSale.t() { txPaid(row) } else { V::num(poCash(row)) };
    let owed: f64 = if isSale.t() { txOwed(row) } else { js::or0(row.get(k::total).n()) };
    let since: f64 = js::fix(paid.n() - drafted.n(), 2);
    if !(since > 0.009) || (js::add(paid, V::num(c)).n() <= (owed + 0.009)) { return EMPTY; }
    return js::cat(&[V::num(since), s!(" reached this row after the payment was measured ("), V::num(js::fix(drafted.n(), 2)), s!(" paid then, "), V::num(js::fix(js::figure(paid, k::toFixed), 2)), s!(" now), so "), V::num(js::fix(c, 2)), s!(" more would take it "), V::num(js::fix(js::add(paid, V::num(c)).n() - owed, 2)), s!(" past the "), V::num(js::fix(owed, 2)), s!(" it owes: the same money booked by two roads is a judgement, left for a person")]);
}

pub fn correctionFaults(row: V, fields: V, isSale: V) -> V { js::tidy(|| -> V {
    let f: V = js::or(fields, || js::objects::new(0));
    let out: V = js::arrays::new(0);
    let partyKey: V = if isSale.t() { s!("customer") } else { s!("supplier") };
    let at: V = attributionOf(row, partyKey);
    let now: V = js::objects::merge(&[row, js::objects::lit(&[k::party, k::assoc, k::stream, k::downstream], &[if at.get(k::stream).is(s!("R2")) { js::or(at.get(k::downstream), || NULL) } else { js::or(js::at(row, partyKey), || NULL) }, at.get(k::assoc), at.get(k::stream), at.get(k::downstream)])]);
    let after: V = js::objects::merge(&[now]);
    js::arrays::for_each(js::objects::keys_of(f), &|k: V, _: f64| {
        if js::at(f, k).is_undef() { return; }
        if js::at(f, k).is_null() { js::drop_key(after, js::key_of(k)); } else { js::put(after, k, js::at(f, k)); }
    });
    /* THE CONTRADICTION, MEASURED WITH THE FLAG STRIPPED. poRecvUnits and txEffDeliv both answer
         nothing for a cancelled row, which is right, and the question here is what the row CARRIES
         regardless of the flag this correction is setting. Measuring the flag's own effect silently
         disarms the gate. */
    let bare: V = js::objects::merge(&[after]);
    js::drop_key(bare, k::cancelled);
    let moved: V = if isSale.t() { txEffDeliv(bare) } else { poRecvUnits(bare) };
    if (after.get(k::cancelled) == TRUE) && (moved.n() > 0.009) {
        js::arrays::push_to(out, js::cat(&[s!("the corrected row would be cancelled AND carry "), moved, s!(" unit already moved, which contradicts itself: restate qty by Modification for what moved, then cancel the remainder")]));
    }
    /* A CANCELLED-ON DATE NEEDS A CANCELLATION, AND CANNOT PRECEDE THE ORDER. cancelledOn is
         a correctable date and nothing here read it: a Correction could stamp one on a row that
         is not cancelled, or revive a cancelled row and leave the date behind, or date the
         cancellation before the order was agreed. refundOnCancel dates the refund from it and the
         statement prints it, so the row has to carry it consistently or not at all. */
    /* a trip is the desk's own id, and only a sale rides one */
    if !f.get(k::trip).nil() && (!isSale.t() || !(js::regex::test(r"^t[0-9]{6,16}$", "", f.get(k::trip).text()))) { js::arrays::push_to(out, js::cat(&[s!("a trip is the desk's own id on a sale, never "), f.get(k::trip)])); }
    /* THE EXPECTED DAY IS A LOT'S, SET WHILE IT IS STILL TO ARRIVE. A sale never carries one. A day is set or changed only on a lot
         that, as the correction leaves it, is not wholly received (a landed lot is never given a day ahead of it), and never before the order's day. Clearing one is
         always allowed, and a day the row already carries is no change, so a lot that has landed keeps its day through every other correction. */
    if !f.get(k::expectedOn).is_undef() && isSale.t() { js::arrays::push_to(out, s!("an expected day is a lot's, never a sale's")); } else if !isSale.t() {
        let setting: bool = (!f.get(k::expectedOn).is_undef() && !f.get(k::expectedOn).is_null()) && !js::same(f.get(k::expectedOn), row.get(k::expectedOn));
        if setting {
            if (after.get(k::qty).n() > 0.0) && (poRecvUnits(bare).n() >= (after.get(k::qty).n() - 0.0001)) { js::arrays::push_to(out, s!("the lot would be wholly received, so it has no expected day to set: an expected day is for a lot still to arrive")); }
            /* a lot the correction leaves cancelled or never delivered will not arrive, and the wholly-received test above strips the cancelled flag and sees a defaulted lot as nothing received */
            if after.get(k::cancelled) == TRUE { js::arrays::push_to(out, s!("the lot would be cancelled, so it has no expected day to set: an expected day is for a lot still to arrive")); }
            if after.get(k::defaulted) == TRUE { js::arrays::push_to(out, s!("the lot would be never delivered, so it has no expected day to set: an expected day is for a lot still to arrive")); }
        }
        /* the day the corrected row carries, set now or kept, is never before the order's day, so a correction moving the order's day past a day already there is refused as one setting a day before it is */
        if (((setting || !f.get(k::date).is_undef()) && after.get(k::expectedOn).t()) && after.get(k::date).t()) && js::lt(after.get(k::expectedOn).text(), after.get(k::date).text()) { js::arrays::push_to(out, js::cat(&[s!("the expected day, "), after.get(k::expectedOn), s!(", is before the order's day, "), after.get(k::date)])); }
    }
    if after.get(k::cancelledOn).t() && (after.get(k::cancelled) != TRUE) {
        js::arrays::push_to(out, js::cat(&[s!("the corrected row would carry a cancelled-on date of "), after.get(k::cancelledOn), s!(" without being cancelled: clear the date, or cancel the row with it")]));
    }
    if (((after.get(k::cancelled) == TRUE) && after.get(k::cancelledOn).t()) && after.get(k::date).t()) && js::lt(after.get(k::cancelledOn), after.get(k::date)) {
        js::arrays::push_to(out, js::cat(&[s!("the corrected row would be cancelled on "), after.get(k::cancelledOn), s!(", before it was agreed on "), after.get(k::date)]));
    }
    /* A DEFAULT IS AN ORDER WITH GOODS OUT AND MONEY OWED: a sale in Advance can be moved to
         Default from the editor, and the Defaulted tick follows the same rule on both sides:
         a sale that has handed nothing over is cancelled, not defaulted; a sale paid in full has
         nothing to default on; a lot that has received its salt cannot be defaulted on. It fires on
         a correction that SETS the flag, not on a row that already carries it, or a note edit on a
         defaulted lot would be refused. Measured with the flag stripped, as the
         cancellation rule above is: a defaulted lot answers nothing received by design, so measuring
         it with the flag on would pass every lot. A
         defaulted lot may still be cancelled. */
    if f.get(k::defaulted) == TRUE {
        let bareD: V = js::objects::merge(&[after]);
        js::drop_key(bareD, k::defaulted);
        if isSale.t() {
            if txEffDeliv(bareD).n() <= 0.009 { js::arrays::push_to(out, s!("a sale nothing has been handed over on cannot default: cancel it instead")); } else if !(after.get(k::unpriced).t()) && (txPaid(bareD).n() >= (txOwed(bareD) - 0.009)) { js::arrays::push_to(out, s!("a sale paid in full has nothing to default on")); }
        } else {
            let rcv: V = poRecvUnits(bareD);
            if rcv.n() > 0.009 { js::arrays::push_to(out, js::cat(&[s!("a lot that has received "), rcv, s!(" unit cannot be defaulted on")])); }
        }
    }
    /* AN UNDATED ROW READS AS PENDING EVERYWHERE, which a row with movement is not. Measured on the
         row as it stands, and only when the row actually HAS a date to clear. */
    if f.get(k::date).is_null() && row.get(k::date).t() {
        let eff: f64 = if isSale.t() { txPaid(row).n() } else { poCash(row) };
        let mvd: f64 = if isSale.t() { txEffDeliv(row).n() } else { poRecvUnits(row).n() };
        if (eff > 0.005) || (mvd > 0.005) {
            js::arrays::push_to(out, s!("the date cannot be cleared: money or stock has moved against this row, and an undated row reads as pending, which a row with movement is not"));
        }
    }
    /* AN ATTRIBUTION IS THREE FIELDS THAT ONLY MEAN ANYTHING TOGETHER: R2 books the row to the
         associate with the buyer behind it, R3 leaves the buyer on the row and credits the
         introduction. One leg without the others is how a downsell reaches a bucket owed by nobody. */
    /* READ THE LEGS THE WAY THE WRITER WRITES THEM. The fold's applyAmend takes `no associate`
         to mean no attribution at all: it deletes rev, ref, refKg and
         downstream outright. So a stream left over on the BEFORE state of a row whose associate is
         being cleared is not a contradiction, it is a leg about to be deleted. The drafter's
         wording, lifted literally, refuses every attribution clear (`clearing an attribution applies`
         in the fold's suite). What the rule is actually for is a leg being ASSERTED with nobody to
         credit. */
    let askd = move |k: V| -> bool { js::objects::has(f, js::key_of(k)) && !js::at(f, k).is_undef() };
    let effAssoc: V = if askd(s!("assoc")) { f.get(k::assoc) } else { now.get(k::assoc) };
    let effStream: V = if askd(s!("stream")) { f.get(k::stream) } else { if effAssoc.t() { now.get(k::stream) } else { NULL } };
    if effAssoc.t() && !effStream.t() { js::arrays::push_to(out, s!("an associate needs a stream, R2 or R3, to say how the credit reaches them")); }
    if !effAssoc.t() && ((askd(s!("stream")) && f.get(k::stream).t()) || (askd(s!("downstream")) && f.get(k::downstream).t())) { js::arrays::push_to(out, s!("a stream or a downstream without an associate credits nobody")); }
    return out;
}) }

/* ====== A CANCELLED ORDER THAT WAS PAID FOR IS A PAYABLE =====================
   It is recorded exactly like an overpayment, cash to be returned to the customer as soon as
   possible. customerRefunds IS that mechanism, so this writes the same shape rather than
   inventing a second one: {party, amount, since, note}, with paidOn absent until the money
   actually goes back. Six readers already understand it and none of them changes: refundsOut,
   the cash-flow walk, the Order book's open-refunds list, the forecast's day-0 cash out, the
   action list, and the statement's own stmtRefunds. Writing the row is what makes the payable
   appear in all six.
   THE AMOUNT IS txPaid, NOT row.cash, because what the customer put in is cash plus anything
   settled in kind, and txStat reads it that way. The note records the split when
   there is one, since returning a set-off is not the same act as handing back notes.
   IT IS IDEMPOTENT ON PURPOSE. The desk rebuilds its overlay on every recompute and the fold can
   be re-run, so a second call for the same row must add nothing. rid names the row; where a row
   predates rids, party, amount and since together do.
   THE CALLER OWNS THE LIST. The fold passes book.customerRefunds and the desk passes its own
   array, which is why this takes a list rather than reaching for one. */
pub fn refundOnCancel(list: V, row: V, date: V) -> V { js::tidy(|| -> V {
    if (!list.t() || !row.t()) || !(row.get(k::cancelled).t()) { return NULL; }
    /* THE THRESHOLD TESTS THE MONEY, NOT THE ROUNDED FIGURE. Rounding first turns 0.005 into
         0.01, which then clears 0.009 and books a one-cent payable out of a rounding crumb. Read the
         raw value, decide, then round for storage. */
    let raw: f64 = txPaid(row).n();
    if !(raw > 0.009) { return NULL; }
    let amt: f64 = js::fix(raw, 2);
    let party: V = js::or(row.get(k::customer), || NULL);
    if !party.t() { return NULL; }
    let since: V = js::or(js::or(js::or(date, || row.get(k::cancelledOn)), || row.get(k::date)), || NULL);
    let has: bool = js::arrays::some(list, &|r: V, _: f64| -> bool {
        r.t() && ((row.get(k::rid).t() && js::same(r.get(k::rid), row.get(k::rid))) || ((js::same(r.get(k::party), party) && (js::abs(js::or0(r.get(k::amount).n()) - amt) < 0.011)) && js::same(js::or(r.get(k::since), || NULL), since)))
    });
    if has { return NULL; }
    let inKind: f64 = js::fix(js::n_or0(row.get(k::settledRM)), 2);
    let rec: V = js::objects::lit(&[k::party, k::amount, k::since, k::note], &[party, V::num(amt), since, js::cat(&[s!("cancelled order"), if row.get(k::rid).t() { js::cat(&[s!(" "), row.get(k::rid)]) } else { EMPTY }, s!(": "), V::num(amt), s!(" payable back to the customer"), if inKind > 0.009 { js::cat(&[s!(", of which "), V::num(inKind), s!(" was settled in kind")]) } else { EMPTY }, s!(".")])]);
    if row.get(k::rid).t() { js::objects::set(rec, k::rid, row.get(k::rid)); }
    js::arrays::push_to(list, rec);
    return rec;
}) }

/* ====== A ROW PAID PAST WHAT IT COMES TO IS THE SAME PAYABLE =============
   A close at what was handed over, or an amendment of an agreed order, can take a row under what
   the customer has paid, and nothing booked the difference: the desk held such a close under
   Approve and refused such an amendment, "the book carries no refund for that". It carries one
   now, in the shape above, so the same six readers show it and the money he holds is Now from the
   day it is raised. IT ASKS THE ROW WHAT IT IS, as refundOnCancel does: what was paid less what
   the row comes to (nothing, on a cancelled row), less every refund already raised on the rid,
   open or paid, so a second lowering raises only the further difference, a cancellation after a
   partial refund raises the rest, and a re-run adds nothing. An unpriced row comes to nothing yet
   and books none; a row with no rid is refundOnCancel's and the hand's. */
pub fn refundOnOverpay(list: V, row: V, date: V) -> V { js::tidy(|| -> V {
    if ((!list.t() || !row.t()) || !(row.get(k::rid).t())) || row.get(k::unpriced).t() { return NULL; }
    let party: V = js::or(row.get(k::customer), || NULL);
    if !party.t() { return NULL; }
    let paid: f64 = txPaid(row).n();
    let owed: f64 = if row.get(k::cancelled).t() { 0.0 } else { txOwed(row) };
    let had: f64 = js::arrays::reduce_n(list, &|a: f64, r: V, _: f64| -> f64 { a + (if r.t() && js::same(r.get(k::rid), row.get(k::rid)) { js::or0(r.get(k::amount).n()) } else { 0.0 }) }, 0.0);
    let raw: f64 = (paid - owed) - had;
    if !(raw > 0.009) { return NULL; }
    let amt: f64 = js::fix(raw, 2);
    let rec: V = js::objects::lit(&[k::party, k::rid, k::amount, k::since, k::note], &[party, row.get(k::rid), V::num(amt), js::or(js::or(date, || row.get(k::date)), || NULL), js::cat(&[if row.get(k::cancelled).t() { s!("cancelled order ") } else { s!("order ") }, row.get(k::rid), s!(" paid "), V::num(js::fix(paid, 2)), s!(" against "), V::num(js::fix(owed, 2)), s!(" it comes to: "), V::num(amt), s!(" payable back to the customer.")])]);
    js::arrays::push_to(list, rec);
    return rec;
}) }

/* A REFUND THE BOOK NO LONGER OWES IS FLAGGED, NEVER WITHDRAWN (owner). A later correction can take the
   cash on a row down, or the row up, until what it was paid past is less than the refunds the rid carries. This answers
   how much of the OPEN ones (no paidOn) that is, 0 when none; the fold and the desk's overlay say it in a note, and he
   removes the row in ledger/book.json by hand. It writes nothing. */
/* AND A REFUND SET OFF AS CREDIT whose row was later paid less: the credit was given and is
   no longer owed, so it is flagged with the open ones, never withdrawn. One paid out in cash is the hand's, as before. */
pub fn refundStale(list: V, row: V) -> f64 {
    let _r = js::Region::new();
    if ((!list.t() || !row.t()) || !(row.get(k::rid).t())) || row.get(k::unpriced).t() { return 0.0; }
    let paid: f64 = txPaid(row).n();
    let owed: f64 = if row.get(k::cancelled).t() { 0.0 } else { txOwed(row) };
    let mut had: f64 = 0.0;
    let mut open: f64 = 0.0;
    for r in js::arrays::Iter::of(list) {
        if r.t() && js::same(r.get(k::rid), row.get(k::rid)) {
            let a: f64 = js::or0(r.get(k::amount).n());
            had = had + a;
            if !(r.get(k::paidOn).t()) || r.get(k::setOff).t() { open = open + a; }
        }
    }
    let x: f64 = js::min(open, had - (paid - owed));
    return if x > 0.009 { js::fix(x, 2) } else { 0.0 };
}

/* A REFUND IS NEVER THE BOOK'S MONEY. What a book received on a row is its cash
   less every refund raised on its rid, open, paid out or set off as credit, so s296's 480 reads 455 on salt and the 25 counts once,
   on the order it pays. Money received by book, the product summary, the P&L and the Collected cells read it; cash flow is the till and keeps
   raw cash, the refunds going out in refPaid (the s190 and s191 precedent). Never under nought: a cancelled row's refund may carry what was
   settled in kind, which was never cash. */
pub fn bookCash(row: V, refunds: V) -> f64 {
    let _r = js::Region::new();
    let c: f64 = js::or0(js::n_and(row, || row.get(k::cash).n()));
    if ((!row.t() || !(row.get(k::rid).t())) || !refunds.is_arr()) || !(refunds.get(k::length).t()) { return c; }
    let r: f64 = js::arrays::reduce_n(refunds, &|a: f64, x: V, _: f64| -> f64 { a + (if x.t() && js::same(x.get(k::rid), row.get(k::rid)) { js::or0(x.get(k::amount).n()) } else { 0.0 }) }, 0.0);
    return if r > 0.004 { js::max(0.0, js::fix(c - r, 2)) } else { c };
}

/* ====== A REFUND BECOMES THEIR CREDIT ======================================
   Every open refund of theirs (customerRefunds with no paidOn), on their own code or their -R bucket, overpays and cancelled orders alike, is
   their credit; it comes off their next order at his Accept, booked on its row as cash already paid (`credit` on the row says how much of the
   cash it is), and the order keeps its true price. creditOf is what is left to spend: the open refunds less the credit every unfolded Accept
   already carries (`onWay`, the Worker's read of the drafts on their way and the queue, a rejected one released). A bucket spends none: an
   associate's refunds pay their own orders only. The figure is never under nought. */
pub fn creditOf(refunds: V, party: V, onWay: V) -> f64 {
    let _r = js::Region::new();
    if !party.t() || isBucket(party) { return 0.0; }
    let owner: V = ownerCode(party);
    let open: f64 = js::arrays::reduce_n(js::or(refunds, || js::arrays::new(0)), &|a: f64, r: V, _: f64| -> f64 { a + (if ((r.t() && !(r.get(k::paidOn).t())) && ownsCode(owner, r.get(k::party))) && (r.get(k::amount).n() > 0.0) { r.get(k::amount).n() } else { 0.0 }) }, 0.0);
    let way: f64 = js::arrays::reduce_n(js::or(onWay, || js::arrays::new(0)), &|a: f64, e: V, _: f64| -> f64 { a + (if (e.t() && ownsCode(owner, e.get(k::party))) && (e.get(k::credit).n() > 0.0) { e.get(k::credit).n() } else { 0.0 }) }, 0.0);
    return js::max(0.0, js::fix(open - way, 2));
}

/* THE FOLD CLOSES WHAT IS SPENT: the open refunds of the row's party (their own code and bucket), oldest first by `since` then by place, up to
   the row's credit. One used whole takes paidOn, the row's day, and setOff, the row's rid. One used in part is SPLIT: the used part a copy beside
   it, closed and marked, and the rest left open, both keeping the rid, so refundOnOverpay's measure of what the rid carries never moves and the
   fold never raises the remainder again. What is already set off on this row counts first, so a replay changes nothing. Returns the parts spent
   and what no open refund covered (`short`), which the fold says; null when the row spends none. The caller owns the list. */
pub fn setOffCredit(list: V, row: V, date: V) -> V { js::tidy(|| -> V {
    let credit: f64 = js::or0(js::n_and(row, || row.get(k::credit).n()));
    if ((!list.t() || !row.t()) || !(row.get(k::rid).t())) || !(credit > 0.004) { return NULL; }
    let owner: V = ownerCode(row.get(k::customer));
    let done: f64 = js::arrays::reduce_n(list, &|a: f64, r: V, _: f64| -> f64 { a + (if r.t() && js::same(r.get(k::setOff), row.get(k::rid)) { js::or0(r.get(k::amount).n()) } else { 0.0 }) }, 0.0);
    let mut left: f64 = js::fix(credit - done, 2);
    let spent: V = js::arrays::new(0);
    if !(left > 0.004) { return js::objects::lit(&[k::spent, k::short, k::replay], &[spent, V::num(0.0), V::bool(done > 0.004)]); }
    let day: V = js::or(js::or(date, || row.get(k::date)), || NULL);
    if !day.t() { return js::objects::lit(&[k::spent, k::short, k::replay, k::undated], &[spent, V::num(left), FALSE, TRUE]); }
    let open: V = js::arrays::sort(js::arrays::filter(js::arrays::map(list, &|r: V, i: f64| -> V { js::objects::lit(&[k::r, k::i], &[r, V::num(i)]) }), &|x: V, _: f64| -> bool { ((x.get(k::r).t() && !(x.get(k::r).get(k::paidOn).t())) && ownsCode(owner, x.get(k::r).get(k::party))) && (x.get(k::r).get(k::amount).n() > 0.004) }), &|a: V, b: V| -> f64 {
        let p: V = js::or(a.get(k::r).get(k::since), || EMPTY).text();
        let q: V = js::or(b.get(k::r).get(k::since), || EMPTY).text();
        return if js::lt(p, q) { -(1.0) } else { if js::gt(p, q) { 1.0 } else { a.get(k::i).n() - b.get(k::i).n() } };
    });
    'c88: for t_89 in js::arrays::Iter::of(open) {
        let r: V = js::must(t_89, k::r).get(k::r);
        if !(left > 0.004) { break 'c88; }
        let a: f64 = r.get(k::amount).n();
        if a <= (left + 0.004) {
            js::objects::set(r, k::paidOn, day);
            js::objects::set(r, k::setOff, row.get(k::rid));
            js::objects::set(r, k::note, js::cat(&[js::text::trim(js::or(r.get(k::note), || EMPTY).text()), if r.get(k::note).t() { s!(" ") } else { EMPTY }, s!("Set off as credit on "), row.get(k::rid), s!(" on "), day, s!(".")]));
            js::arrays::push_to(spent, js::objects::lit(&[k::rid, k::amount, k::whole], &[js::or(r.get(k::rid), || NULL), V::num(js::fix(a, 2)), TRUE]));
            left = js::fix(left - a, 2);
        } else {
            let used: f64 = js::fix(left, 2);
            let rest: f64 = js::fix(a - used, 2);
            let part: V = js::objects::merge(&[r, js::objects::lit(&[k::amount, k::paidOn, k::setOff, k::note], &[V::num(used), day, row.get(k::rid), js::cat(&[V::num(used), s!(" of the refund"), if r.get(k::rid).t() { js::cat(&[s!(" on "), r.get(k::rid)]) } else { EMPTY }, s!(" raised "), js::or(r.get(k::since), || s!("undated")), s!(", set off as credit on "), row.get(k::rid), s!(" on "), day, s!("; "), V::num(rest), s!(" of it stays open.")])])]);
            js::objects::set(r, k::amount, V::num(rest));
            js::arrays::splice(js::on(list, k::splice), js::arrays::index_of(list, r) + 1.0, 0.0, &[part]);
            js::arrays::push_to(spent, js::objects::lit(&[k::rid, k::amount, k::whole], &[js::or(r.get(k::rid), || NULL), V::num(used), FALSE]));
            left = 0.0;
        }
    }
    return js::objects::lit(&[k::spent, k::short, k::replay], &[spent, if left > 0.004 { V::num(js::fix(left, 2)) } else { V::num(0.0) }, FALSE]);
}) }

/* ====== PLAN 4, EASY REVERT (the newest move only, and a site order's customer told by a banner) ======
   A ROW'S MOVES are the steps of its trail booked after the row itself (step 0 is the row as booked): a payment or a handover, which a
   Fulfilment carries, and a Correction, which since this version says what it replaced (`was`). An undo is itself a Correction, whose step
   names the step it undoes (`undoes`) and marks that step `undone`, which every reader of the trail then passes over; neither is a move.
   undoOf reads the NEWEST move and nothing else, so undos peel back in order, and says what undoing it sets, as the absolute figures a
   Correction carries: the drafter, the fold and Counter Admin's sheet each call it, and the fold refuses an undo whose figures differ.
   A payment: cash less it, and paidOn cleared once what remains is under what is owed. A handover: deliveredQty less its units, and
   deliveredOn and handover cleared at none. A Correction: the figures it replaced, read off its own step, and only cash, payment and
   handover dates, units, the order's terms and its cost; a payment in kind, a party, a trip or anything else is undone by hand, as is a
   step of a kind no undo reads (a Modification, a Cancellation, a link). A price is never written by an undo but a Correction's own
   `was`. A cancelled or defaulted row is undone by hand. */
static mut UNDO_FIELDS__: V = UNDEF;
pub fn UNDO_FIELDS() -> V { unsafe { UNDO_FIELDS__ } }

pub fn rowMoves(row: V) -> V { js::tidy(|| -> V {
    let am: V = js::or(js::and(row, || row.get(k::amend)), || js::arrays::new(0));
    let out: V = js::arrays::new(0);
    js::arrays::for_each_placed(am, &|a: V, i: f64| {
        if (!js::t(i) || !a.t()) || !a.get(k::undoes).nil() { return; }
        let c: f64 = js::or0(a.get(k::cash).n());
        let k: f64 = js::or0(a.get(k::kg).n());
        js::arrays::push_to(out, js::objects::lit(&[k::i, k::date, k::kind, k::cash, k::kg, k::was, k::undone], &[V::num(i), js::or(a.get(k::date), || NULL), a.get(k::kind), if c > 0.009 { V::num(js::fix(c, 2)) } else { V::num(0.0) }, if js::abs(k) > 0.0009 { V::num(js::fix(k, 4)) } else { V::num(0.0) }, if a.get(k::was).t() && js::is_object(a.get(k::was)) { js::objects::merge(&[a.get(k::was)]) } else { NULL }, V::bool(!(!(a.get(k::undone).t())))]));
    });
    return out;
}) }

pub fn undoOf(row: V, i: V) -> V { js::tidy(|| -> V {
    if !row.t() { return js::objects::lit(&[k::fault], &[s!("there is no such row")]); }
    if row.get(k::cancelled).t() { return js::objects::lit(&[k::fault], &[s!("a cancelled row is undone by hand")]); }
    if row.get(k::defaulted).t() { return js::objects::lit(&[k::fault], &[s!("a defaulted row is undone by hand")]); }
    let live: V = js::arrays::filter(rowMoves(row), &|m: V, _: f64| -> bool { !(m.get(k::undone).t()) });
    let m: V = js::nth(live, js::arrays::length(live) - 1.0);
    if !m.t() { return js::objects::lit(&[k::fault], &[s!("nothing has been booked on this row since it was entered")]); }
    if !i.nil() && !js::same(i, m.get(k::i)) { return js::objects::lit(&[k::fault], &[s!("only the newest move on a row is undone, and that is no longer the move asked for")]); }
    let f: V = js::objects::new(0);
    let r4 = move |v: f64| -> f64 { js::fix(v, 4) };
    let mut kind: V = UNDEF;
    if m.get(k::kind).is(s!("Fulfilment")) {
        if m.get(k::cash).t() {
            if js::or0(row.get(k::cash).n()) < (m.get(k::cash).n() - 0.009) { return js::objects::lit(&[k::i, k::r#move, k::fault], &[m.get(k::i), m, s!("the row no longer holds that payment")]); }
            js::objects::set(f, k::cash, V::num(js::fix(js::or0(row.get(k::cash).n()) - m.get(k::cash).n(), 2)));
        }
        if m.get(k::kg).n() > 0.0 {
            if js::or0(row.get(k::deliveredQty).n()) < (m.get(k::kg).n() - 0.0009) { return js::objects::lit(&[k::i, k::r#move, k::fault], &[m.get(k::i), m, s!("the row no longer holds that handover")]); }
            js::objects::set(f, k::deliveredQty, V::num(js::max(0.0, r4(js::or0(row.get(k::deliveredQty).n()) - m.get(k::kg).n()))));
            if f.get(k::deliveredQty).n() <= 0.0009 {
                if row.get(k::deliveredOn).t() { js::objects::set(f, k::deliveredOn, NULL); }
                if row.get(k::handover).t() { js::objects::set(f, k::handover, NULL); }
            }
        }
        if !(js::t(js::arrays::length(js::objects::keys_of(f)))) { return js::objects::lit(&[k::i, k::r#move, k::fault], &[m.get(k::i), m, s!("that step moved nothing")]); }
        if (!f.get(k::cash).nil() && row.get(k::paidOn).t()) && (txPaid(js::objects::merge(&[row, f])).n() < (txOwed(row) - 0.009)) { js::objects::set(f, k::paidOn, NULL); }
        kind = if m.get(k::cash).t() && (m.get(k::kg).n() > 0.0) { s!("payhand") } else { if m.get(k::cash).t() { s!("pay") } else { s!("hand") } };
    } else if m.get(k::kind).is(s!("Correction")) && m.get(k::was).t() {
        let keys: V = js::objects::keys_of(m.get(k::was));
        if !(js::t(js::arrays::length(keys))) || js::arrays::some(keys, &|k: V, _: f64| -> bool { !(js::arrays::includes(UNDO_FIELDS(), k)) }) { return js::objects::lit(&[k::i, k::r#move, k::fault], &[m.get(k::i), m, s!("that change is undone by hand")]); }
        js::arrays::for_each(keys, &|k: V, _: f64| { js::put(f, k, if js::at(m.get(k::was), k).is_undef() { NULL } else { js::at(m.get(k::was), k) }); });
        kind = if js::arrays::some(keys, &|k: V, _: f64| -> bool { js::arrays::includes(js::arrays::of(&[s!("qty"), s!("total"), s!("delivery")]), k) }) { s!("terms") } else { if js::arrays::some(keys, &|k: V, _: f64| -> bool { js::arrays::includes(js::arrays::of(&[s!("deliveredQty"), s!("deliveredOn"), s!("handover")]), k) }) { if js::arrays::includes(keys, s!("cash")) { s!("payhand") } else { s!("hand") } } else { if js::arrays::some(keys, &|k: V, _: f64| -> bool { js::arrays::includes(js::arrays::of(&[s!("cash"), s!("paidOn")]), k) }) { s!("pay") } else { s!("change") } } };
    } else {
        return js::objects::lit(&[k::i, k::r#move, k::fault], &[m.get(k::i), m, if m.get(k::kind).is(s!("Correction")) { s!("that change was booked before a change said what it replaced, so it is undone by hand") } else { js::cat(&[s!("a "), js::text::lower(js::or(m.get(k::kind), || s!("step")).text()), s!(" is undone by hand")]) }]);
    }
    return js::objects::lit(&[k::i, k::r#move, k::kind, k::fields], &[m.get(k::i), m, kind, f]);
}) }

/* the figures an undo carries are those undoOf gives, field for field, a figure to the ten-thousandth; a field cleared is null either way */
pub fn undoSame(a: V, b: V) -> bool {
    let _r = js::Region::new();
    let ka: V = js::arrays::sort_text(js::objects::keys_of(js::or(a, || js::objects::new(0))));
    let kb: V = js::arrays::sort_text(js::objects::keys_of(js::or(b, || js::objects::new(0))));
    if !js::same(js::arrays::join(ka, UNDEF), js::arrays::join(kb, UNDEF)) { return false; }
    return js::arrays::every(ka, &|k: V, _: f64| -> bool {
        let x: V = js::at(a, k);
        let y: V = js::at(b, k);
        if x.nil() || y.nil() { return x.nil() && y.nil(); }
        return if x.is_num() && y.is_num() { js::abs(x.n() - y.n()) < 0.00005 } else { js::same(x, y) };
    });
}

/* the key an amendment names a row by, shared with the phone and the drafter */
/* THE ORDER KEY IS WHAT THE CUSTOMER AGREED TO PAY, goods and carriage together, and it must stay
   so: a site order names a row by this to the character, written onto a LIVE order at
   acknowledgement, so a key that moves would orphan every order in flight. It is also what
   stops a collision: on the goods alone, two orders of one party on one day can share a key. */
/* AND IT NAMES THE PRODUCT, ON EVERY BOOK BUT SALT. A salt sale and a candy sale to one party on one
   day for one figure were one key (s190 and s191), and two lines of one order sheet acknowledged together would be too:
   findRow refuses a key that names two rows, so every later stage of both would stick. Salt's keys predate products, and
   a salt row carries no product while an order or an entry names salt, so salt takes no tail whether or not it is named:
   every salt key, on the book and on a live order, is what it was to the character, and any other product's key is that
   and `|product`. KEY_PLAIN is the one product this engine names, for this alone; a new book needs nothing here.
   keyTail is the one place the tail is spelt; ovRekey gives a key written before V4a its tail and changes nothing else. */
pub const KEY_PLAIN: V = s!("salt");

pub fn keyTail(product: V) -> V { return if product.t() && !product.is(s!("salt")) { js::cat(&[s!("|"), product]) } else { EMPTY }; }

pub fn ovKey(t: V) -> V {
    return js::cat(&[js::or(t.get(k::customer), || t.get(k::supplier)), s!("|"), t.get(k::date), s!("|"), V::num(js::or0(t.get(k::total).n()) + js::or0(t.get(k::delivery).n())), keyTail(t.get(k::product))]);
}

pub fn ovRekey(key: V, product: V) -> V { return if key.is_text() && (js::arrays::length(js::text::split(js::own(key, k::split), s!("|"))) == 3.0) { js::cat(&[key, keyTail(product)]) } else { key }; }

/* ====== WHICH Add ID KIND APPOINTS AN ASSOCIATE, AND WHICH STREAM IT IS FOR ========
   THREE READERS AND THEY HAVE TO AGREE, which is the same reason CORRECTABLE sits in this file:
   the drafter decides whether to accept the entry, the fold applies it, and the Add ID pane
   previews what the tap will do. A table in three places is a table that will differ.

   THE VALUE IS THE STREAM an appointment starts on. The other kinds -- customer, downstream,
   bucket, supplier -- register a code and confer no standing, which is why they are absent rather
   than listed as false.
   EVERY APPOINTMENT MINTS THE <CODE>-R ACCOUNT, whichever stream it
   starts on. An associate's own buying and their buying to sell on are one stream for the reward,
   and any associate may resell, so a referrer is appointed with one too. appointBucket
   below is the one answer the preview, the drafter and the fold all read. */
static mut ADDID_APPOINTS__: V = UNDEF;
pub fn ADDID_APPOINTS() -> V { unsafe { ADDID_APPOINTS__ } }

/* ====== THE BUCKET IS NOT ITS OWN PERSON ==========================
   An associate's <CODE>-R account holds the salt they buy to sell on. It is theirs: on their
   statement, their price list and the rate the order card calls usual, the code and the bucket
   read as one account, and the bucket has no statement, username or record of its own. One rule,
   stated here, because the statements tool, the price list and the desk all have to agree on it. */
pub const BUCKET_SFX: V = s!("-R");

pub fn isBucket(code: V) -> bool {
    let _r = js::Region::new();
    return (code.is_text() && (code.get(k::length).n() > js::text::length(BUCKET_SFX))) && js::arrays::slice(js::on(code, k::slice), -js::text::length(BUCKET_SFX), f64::INFINITY).is(s!("-R"));
}

pub fn ownerCode(code: V) -> V { return if isBucket(code) { js::arrays::slice(js::on(code, k::slice), 0.0, -js::text::length(BUCKET_SFX)) } else { code }; }

pub fn ownsCode(party: V, code: V) -> bool { return !!party.t() && (js::same(code, party) || js::is_cat(code, &[party, BUCKET_SFX])); }

/* V5b2: WHAT A PARTY OWES AT ONCE, across every book, their bucket included: each row's goods
   and delivery less what is paid. A gift, a write-off or a cancelled row owes nothing; everything else counts until it is
   paid, an order paid in advance included, and so does an agreed row dated ahead (a pending order). A row with no
   figure counts nought. Against RULES.creditCeilingRM it decides an order paid in advance. */
/* WHAT AN ACCOUNT STANDS AT, BY THE STATEMENT'S OWN ROW RULE (tools/make_statements.mjs
   stmtRows and accountTotals), so Salt Admin's card reads it live off the Book. partyOwedRM is not it: it counts an agreed order, the statement never does.
   A row: owed is goods and delivery less cash and settled in kind, over 0.01, nought for an agreed, cancelled, gift or written-off row; goods to hand
   over is units less handed over and settled in kind, to four places, not for an agreed or cancelled row (a gift or a write-off still counts); agreed is
   the goods total of an agreed row, a gift nought. The account: the code and its -R bucket, an agreed row whatever its date, any other dated after to left
   out (an undated row kept). The statement builder does not call this; a parity check pins the two equal on every book. */
pub fn standingRow(s: V) -> V {
    let st: V = txStat(s).get(k::order);
    let paid: f64 = js::n_or0(s.get(k::cash));
    let kind: f64 = js::n_or0(s.get(k::settledRM));
    let bal: f64 = js::fix((txOwed(s) - paid) - kind, 2);
    let owed: f64 = if s.get(k::defaulted).t() { 0.0 } else { bal };
    let gift: bool = !(!(s.get(k::goodwill).t())) || ((!(!(s.get(k::rebate).t())) && (paid <= 0.009)) && (owed <= 0.009));
    let pending: bool = st.is(s!("Pending"));
    let cancelled: bool = st.is(s!("Cancelled"));
    let toGet: f64 = js::fix((s.get(k::qty).n() - js::n_or0(s.get(k::deliveredQty))) - js::n_or0(s.get(k::settledKg)), 4);
    return js::objects::lit(&[k::owed, k::toGet, k::pend], &[if (pending || cancelled) || gift { V::num(0.0) } else { if owed > 0.009 { V::num(owed) } else { V::num(0.0) } }, if (!pending && !cancelled) && (toGet > 0.0) { V::num(toGet) } else { V::num(0.0) }, if pending && !gift { V::num(js::or0(s.get(k::total).n())) } else { V::num(0.0) }]);
}

pub fn accountStanding(sales: V, party: V, to: V) -> V { js::tidy(|| -> V {
    let end: V = if to.t() { js::dates::from(to) } else { NULL };
    let t: V = js::objects::lit(&[k::owed, k::toGet, k::pend], &[V::num(0.0), V::num(0.0), V::num(0.0)]);
    js::arrays::for_each(js::or(sales, || js::arrays::new(0)), &|s: V, _: f64| {
        if !s.t() || !(ownsCode(party, s.get(k::customer))) { return; }
        if (!txStat(s).get(k::order).is(s!("Pending")) && end.t()) && js::gt(js::dates::from(s.get(k::date)), end) { return; }
        let r: V = standingRow(s);
        js::objects::set(t, k::owed, js::add(t.get(k::owed), r.get(k::owed)));
        js::objects::set(t, k::toGet, js::add(t.get(k::toGet), r.get(k::toGet)));
        js::objects::set(t, k::pend, js::add(t.get(k::pend), r.get(k::pend)));
    });
    return js::objects::lit(&[k::owed, k::toGet, k::pend], &[V::num(js::fix(js::figure(t.get(k::owed), k::toFixed), 2)), V::num(js::fix(js::figure(t.get(k::toGet), k::toFixed), 4)), V::num(js::fix(js::figure(t.get(k::pend), k::toFixed), 2))]);
}) }

pub fn partyOwedRM(sales: V, party: V) -> f64 {
    let _r = js::Region::new();
    return js::fix(js::arrays::reduce_n(js::arrays::filter(js::or(sales, || js::arrays::new(0)), &|s: V, _: f64| -> bool { (((s.t() && ownsCode(party, s.get(k::customer))) && !(s.get(k::cancelled).t())) && !(s.get(k::goodwill).t())) && !(s.get(k::defaulted).t()) }), &|a: f64, s: V, _: f64| -> f64 { a + js::max(0.0, txOwed(s) - txPaid(s).n()) }, 0.0), 2);
}

/* S6 11.15: A PAYMENT AGAINST THE ACCOUNT, OLDEST FIRST. What a customer says they sent
   against the account settles the rows they owe on as the statement's To pay now lists them: every row of theirs or their
   bucket with goods out and money owed (txAdvance; a gift or a write-off owes nothing), by the order date, undated last.
   Each row takes what it owes or what is left of the figure; what no row owes is `left`. The desk draws this and nothing
   else, so the rows his one tap approves are the engine's.
   HIS INSTRUCTION (pay terms V2): AN ORDER AT READY IS DUE AT ONCE. `ready` names, by ovKey, the rows whose site
   orders he has made Ready. Such a row owes all that is left on it (the goods and the delivery less what was paid), not
   only the goods handed over: with goods out it takes its place among the rows with goods out, oldest first; with nothing
   handed over it comes after all of them, oldest first. A cancelled or written-off row is never Ready. Without `ready` the
   allocation is as it was, so the rows are settled as the statement's To pay now lists them. */
pub fn claimAlloc(sales: V, party: V, amount: f64, ready: V) -> V { js::tidy(|| -> V {
    let rd: V = js::sets::set_of(js::or(ready, || js::arrays::new(0)));
    let isRd = move |s: V| -> bool { (((js::sets::count(rd) > 0.0) && !(s.get(k::cancelled).t())) && !(s.get(k::defaulted).t())) && js::sets::has(rd, ovKey(s)) };
    let owes = move |s: V| -> f64 { if isRd(s) { js::max(0.0, txOwed(s) - txPaid(s).n()) } else { txAdvance(s) } };
    let out1 = move |s: V| -> bool { !isRd(s) || (js::n_or0(s.get(k::deliveredQty)) > 0.0001) };
    let byDate = move |a: V, b: V| -> f64 { textOrder(js::or(a.get(k::date), || s!("9999")).text(), js::or(b.get(k::date), || s!("9999")).text()) };
    let mine: V = js::arrays::filter(js::or(sales, || js::arrays::new(0)), &|s: V, _: f64| -> bool { ((s.t() && ownsCode(party, s.get(k::customer))) && !(s.get(k::goodwill).t())) && (owes(s) > 0.009) });
    let rows: V = js::arrays::concat(js::arrays::sort(js::arrays::filter(mine, &|a0: V, _: f64| -> bool { out1(a0) }), &|a0: V, a1: V| -> f64 { byDate(a0, a1) }), &[js::arrays::sort(js::arrays::filter(mine, &|s: V, _: f64| -> bool { !out1(s) }), &|a0: V, a1: V| -> f64 { byDate(a0, a1) })]);
    let mut left: f64 = js::fix(js::or0(amount), 2);
    let out: V = js::arrays::new(0);
    'c93: for s in js::arrays::Iter::of(rows) {
        if left <= 0.004 { break 'c93; }
        let owed: f64 = js::fix(owes(s), 2);
        let take: f64 = js::fix(js::min(left, owed), 2);
        js::arrays::push_to(out, js::objects::lit(&[k::key, k::rid, k::party, k::date, k::owed, k::rm], &[ovKey(s), js::or(s.get(k::rid), || NULL), s.get(k::customer), js::or(s.get(k::date), || NULL), V::num(owed), V::num(take)]));
        left = js::fix(left - take, 2);
    }
    return js::objects::lit(&[k::rows, k::left], &[out, V::num(js::max(0.0, left))]);
}) }

pub fn tripRows(sales: V, s: V) -> V { js::tidy(|| -> V {
    return if s.t() && s.get(k::trip).t() { js::arrays::filter(js::or(sales, || js::arrays::new(0)), &|x: V, _: f64| -> bool { (x.t() && js::same(x.get(k::trip), s.get(k::trip))) && !(x.get(k::cancelled).t()) }) } else { js::arrays::new(0) };
}) }

pub fn tripFault(rows: V) -> V { js::tidy(|| -> V {
    let R: V = js::arrays::filter(js::or(rows, || js::arrays::new(0)), &|x: V, _: f64| -> bool { (x.t() && x.get(k::trip).t()) && !(x.get(k::cancelled).t()) });
    if !(js::t(js::arrays::length(R))) { return NULL; }
    let id: V = js::nth(R, 0.0).get(k::trip);
    if js::arrays::some(R, &|x: V, _: f64| -> bool { !(js::regex::test(r"^t[0-9]{6,16}$", "", x.get(k::trip).text())) }) { return s!("the trip id is not one the desk mints"); }
    if js::arrays::some(R, &|x: V, _: f64| -> bool { !js::same(x.get(k::trip), id) }) { return s!("these rows name more than one trip"); }
    if js::sets::count(js::sets::set_of(js::arrays::map(R, &|x: V, _: f64| -> V { x.get(k::customer) }))) > 1.0 { return js::cat(&[s!("trip "), id, s!(" names more than one customer, and a trip is one customer's")]); }
    if js::sets::count(js::sets::set_of(js::arrays::map(R, &|x: V, _: f64| -> V { js::or(x.get(k::date), || NULL) }))) > 1.0 { return js::cat(&[s!("trip "), id, s!(" spans more than one date, and a trip is one day's")]); }
    if js::sets::count(js::sets::set_of(js::arrays::map(R, &|x: V, _: f64| -> V { js::or(x.get(k::product), || s!("salt")) }))) < js::arrays::length(R) { return js::cat(&[s!("trip "), id, s!(" names a book twice, and a trip carries one row a book")]); }
    let dv: f64 = js::arrays::length(js::arrays::filter(R, &|x: V, _: f64| -> bool { x.get(k::delivery).n() > 0.005 }));
    if dv > 1.0 { return js::cat(&[s!("trip "), id, s!(" carries a delivery on "), V::num(dv), s!(" rows: one trip, one delivery, on one row")]); }
    return NULL;
}) }

pub fn appointBucket(kind: V, code: V) -> V { return if js::at(ADDID_APPOINTS(), kind).t() && code.t() { js::cat(&[code, BUCKET_SFX]) } else { NULL }; }

pub fn addIdPlan(code: V, kind: V, roster: V, associates: V) -> V {
    let roster: V = js::given(roster, || js::arrays::new(0));
    let associates: V = js::given(associates, || js::arrays::new(0));
    let stream: V = js::or(js::at(ADDID_APPOINTS(), kind), || NULL);
    let known: bool = !!code.t() && (js::arrays::index_of(roster, code) >= 0.0);
    let resell: V = appointBucket(kind, code);
    return js::objects::lit(&[k::stream, k::known, k::elevate, k::already, k::resell], &[stream, V::bool(known), if !!stream.t() { V::bool(known) } else { FALSE }, if !!stream.t() && !!code.t() { V::bool(js::arrays::index_of(associates, code) >= 0.0) } else { FALSE }, if resell.t() && (js::arrays::index_of(roster, resell) < 0.0) { resell } else { NULL }]);
}

/* ====== AN R2 SALE BOOKS TO THE ASSOCIATE'S BUCKET ===============
   Whether or not the end buyer is named: R2 sales are parked under the -R account only, and a buyer
   whose name is known is noted on the row as downstream and credited nothing. The bucket is never a
   buyer, so it is never written as one. ONE WRITER for the four roads that book an R2: the drafter's
   entry, the fold's correction, and the desk's queue branch and correction preview, which disagreed
   about nothing only because each carried the same four lines by hand. */
pub fn bookR2(row: V, partyKey: V, assoc: V, buyer: V) -> V {
    let a: V = ownerCode(assoc);
    let b: V = js::cat(&[a, BUCKET_SFX]);
    js::put(row, partyKey, b);
    js::objects::set(row, k::rev, s!("R2"));
    if (buyer.t() && !js::same(buyer, a)) && !js::same(buyer, b) { js::objects::set(row, k::downstream, buyer); } else { js::drop_key(row, k::downstream); }
    return row;
}

/* ====== A RENAME IS A RE-KEY =========================
   A code is the party's one identifier, the string the ledger carries, so a new name or place that
   derives a new code moves the code wherever the book holds it: every whole value and every key that
   is the code. The codes built on it move with it, the -R account and an end buyer's
   <code>-<n>-<place>, because ownerCode reads the party back out of them. Prose is never touched: a
   note naming the old code says what was true when it was written. ONE WRITER for the drafter's
   count, the fold's apply and the phone's preview. */
pub fn renamePairs(roster: V, from: V, to: V) -> V { js::tidy(|| -> V {
    return js::arrays::map(js::arrays::filter(js::or(roster, || js::arrays::new(0)), &|c: V, _: f64| -> bool { js::same(c, from) || (js::arrays::index_of(js::on(c, k::indexOf), js::cat(&[from, s!("-")])) == 0.0) }), &|c: V, _: f64| -> V { js::arrays::of(&[c, js::add(to, js::arrays::slice(js::on(c, k::slice), from.get(k::length).n(), f64::INFINITY))]) });
}) }

/* ====== A PLACE AS IT IS TYPED, AND AS IT IS LOOKED UP =========================
   Add ID and Amend ID find a party's place on the map from what is typed, with no step of his. ONE SPELLING RULE for
   tools/gazfetch.mjs, which hashes the place list, and for the phone, which hashes what is typed: lower case, accents off,
   punctuation to spaces, and the abbreviations people write expanded. The candidates run from the whole place to its
   parts to runs of its words, longest first, so "Taman X, Town" tries itself, then X, then the town. */
static mut PLACE_ABBR__: V = UNDEF;
pub fn PLACE_ABBR() -> V { unsafe { PLACE_ABBR__ } }

static mut PLACE_GENERIC__: V = UNDEF;
pub fn PLACE_GENERIC() -> V { unsafe { PLACE_GENERIC__ } }

pub fn placeKey(s: V) -> V { js::tidy(|| -> V {
    return js::arrays::join(js::arrays::map(js::arrays::filter(js::text::split(js::text::trim(js::regex::replace(r"[^a-z0-9]+", "g", js::text::lower(js::regex::replace(r"[\u0300-\u036f]", "g", js::text::normalize((if s.nil() { EMPTY } else { s }).text(), s!("NFD")), EMPTY)), s!(" "))), s!(" ")), &|a0: V, _: f64| -> bool { a0.t() }), &|w: V, _: f64| -> V { js::or(js::at(PLACE_ABBR(), w), || w) }), s!(" "));
}) }

/* ONE SPELLING ON THE POINT.
   A locality typed by hand is filed in the spelling the lists carry: the first given spelling sharing its place key (his list,
   an area, a district, then one already filed), else its own words tidied: spaces closed, the short forms written for kampung,
   taman, bandar, jalan, sungai, bukit and batu spelled out, each word capitalised, a short word typed in capitals (KLCC, OUG) kept
   so, and a word holding a figure (SS2) in capitals. The place key is unchanged, so what the lists and the gazetteer accept is too. */
static mut PLACE_SPELL__: V = UNDEF;
pub fn PLACE_SPELL() -> V { unsafe { PLACE_SPELL__ } }

static mut PLACE_LOWER__: V = UNDEF;
pub fn PLACE_LOWER() -> V { unsafe { PLACE_LOWER__ } }

pub fn placeShape(s: V) -> V { js::tidy(|| -> V {
    return js::arrays::join(js::arrays::filter(js::arrays::map(js::arrays::filter(js::text::split(js::text::trim(js::regex::replace(r"\s+", "g", js::regex::replace(r"\.(?=[A-Za-z])", "g", js::text::normalize((if s.nil() { EMPTY } else { s }).text(), s!("NFC")), s!(" ")), s!(" "))), s!(" ")), &|a0: V, _: f64| -> bool { a0.t() }), &|w: V, i: f64| -> V {
        let bare: V = js::regex::replace(r"\.+$", "", js::own(js::on(w, k::replace), k::replace), EMPTY);
        let low: V = js::text::lower(bare);
        if js::at(PLACE_SPELL(), low).t() { return js::at(PLACE_SPELL(), low); }
        if js::regex::test(r"\d", "", bare) { return js::text::upper(bare); }
        if ((js::text::length(bare) <= 4.0) && js::regex::test(r"[A-Z]", "", bare)) && js::same(bare, js::text::upper(bare)) { return bare; }
        if (i > 0.0) && (js::arrays::index_of(PLACE_LOWER(), low) >= 0.0) { return low; }
        return js::cat(&[js::text::upper(js::text::char_at(low, 0.0)), js::arrays::slice(low, 1.0, f64::INFINITY)]);
    }), &|a0: V, _: f64| -> bool { a0.t() }), s!(" "));
}) }

pub fn placeCanon(s: V, names: V) -> V { js::tidy(|| -> V {
    let k: V = placeKey(s);
    if k.t() {
        for n in js::arrays::Iter::of(js::or(names, || js::arrays::new(0))) { if (n.is_text() && js::text::trim(js::own(n, k::trim)).t()) && js::same(placeKey(n), k) { return js::text::trim(js::own(n, k::trim)); } }
    }
    return placeShape(s);
}) }

pub fn placeBare(k: V) -> V { js::tidy(|| -> V {
    let w: V = js::text::split(js::own(k, k::split), s!(" "));
    while (js::arrays::length(w) > 1.0) && (js::arrays::index_of(PLACE_GENERIC(), js::nth(w, 0.0)) >= 0.0) {
        js::host::turn();
        js::arrays::shift(w);
    }
    return js::arrays::join(w, s!(" "));
}) }

pub fn placeCandidates(s: V) -> V { js::tidy(|| -> V {
    let out: V = js::arrays::new(0);
    let add = move |k: V| { if (k.t() && (js::text::length(k) >= 3.0)) && (js::arrays::index_of(out, k) < 0.0) { js::arrays::push_to(out, k); } };
    let whole: V = placeKey(s);
    add(whole);
    add(placeBare(whole));
    js::arrays::for_each(js::text::split((if s.nil() { EMPTY } else { s }).text(), s!(",")), &|p: V, _: f64| {
        let k: V = placeKey(p);
        add(k);
        add(placeBare(k));
    });
    let w: V = js::text::split(whole, s!(" "));
    {
        let mut len: f64 = js::min(4.0, js::arrays::length(w));
        while len >= 1.0 {
            js::host::turn();
            {
                let mut i: f64 = 0.0;
                while (i + len) <= js::arrays::length(w) {
                    js::host::turn();
                    {
                        let run: V = js::arrays::join(js::arrays::slice(w, i, i + len), s!(" "));
                        if ((len > 1.0) || (js::text::length(run) >= 6.0)) && js::arrays::some(js::text::split(run, s!(" ")), &|x: V, _: f64| -> bool { js::arrays::index_of(PLACE_GENERIC(), x) < 0.0 }) { add(run); }
                    }
                    i = i + 1.0;
                }
            }
            len = len - 1.0;
        }
    }
    return out;
}) }

pub fn vaultRekeyMap(map: V, from: V, to: V) -> V { js::tidy(|| -> V {
    if js::same(from, to) { return map; }
    let next: V = { let t_98 = js::objects::copy(map, 0); t_98 };
    js::arrays::for_each(js::arrays::filter(js::objects::keys_of(map), &|code: V, _: f64| -> bool { js::same(code, from) || js::text::starts(js::own(js::on(code, k::startsWith), k::startsWith), js::cat(&[from, s!("-")])) }), &|code: V, _: f64| {
        let target: V = js::add(to, js::arrays::slice(js::on(code, k::slice), from.get(k::length).n(), f64::INFINITY));
        if js::objects::has(map, js::key_of(target)) { js::host::throw(s!("The new code already holds a vault entry. Resolve it on Desk first.")); }
        js::put(next, target, js::at(map, code));
        js::drop_key(next, js::key_of(code));
    });
    return next;
}) }

pub fn vaultPendingOk(record: V, publicWord: V) -> V { js::tidy(|| -> V {
    let publicWord: V = js::given(publicWord, || js::funcs::new(Box::new(move |_: &[V]| -> V { FALSE })));
    let object = move |v: V| -> V { js::and(js::and(v, || V::bool(js::is_object(v))), || V::bool(!v.is_arr())) };
    let envelope = move |v: V| -> V { js::tidy_page!({
        js::and(js::and(js::and(object(v), || V::bool(js::arrays::every(js::objects::keys_of(v), &|k: V, _: f64| -> bool { js::arrays::includes(js::arrays::of(&[s!("v"), s!("salt"), s!("iv"), s!("ct"), s!("it")]), k) }))), || V::bool(js::is_n(v.get(k::v), 1.0))), || V::bool(js::arrays::every(js::arrays::of(&[s!("salt"), s!("iv"), s!("ct")]), &|k: V, _: f64| -> bool { js::at(v, k).is_text() && js::regex::test(r"^[A-Za-z0-9+/]+={0,2}$", "", js::at(v, k)) })))
    }) };
    let pair = move |v: V| -> V { js::tidy_page!({
        js::and(js::and(js::and(object(v), || V::bool(js::arrays::every(js::objects::keys_of(v), &|k: V, _: f64| -> bool { js::arrays::includes(js::arrays::of(&[s!("names"), s!("places")]), k) }))), || envelope(v.get(k::names))), || if v.get(k::places).is_null() { TRUE } else { envelope(v.get(k::places)) })
    }) };
    let fields: V = js::arrays::of(&[s!("at"), s!("expectedRevision"), s!("names"), s!("places"), s!("pair"), s!("code"), s!("kind"), s!("parent"), s!("geo"), s!("tiers"), s!("vault"), s!("addrVault"), s!("from"), s!("to"), s!("product"), s!("party"), s!("date"), s!("qty"), s!("total"), s!("cash"), s!("delivery"), s!("freight"), s!("hand"), s!("deliveredQty"), s!("receivedQty"), s!("stream"), s!("associate"), s!("assoc"), s!("downstream"), s!("trip"), s!("level"), s!("tier"), s!("unit"), s!("form"), s!("direction"), s!("amount"), s!("loan"), s!("rid"), s!("movedUnits"), s!("fields"), s!("sameDay"), s!("handover"), s!("cost"), s!("settledRM"), s!("settledKg"), s!("rebateKg"), s!("coverUnits"), s!("coverRM"), s!("agreedOn"), s!("paidOn"), s!("deliveredOn"), s!("receivedOn"), s!("id"), s!("until"), s!("cancelledOn"), s!("unpriced"), s!("cancelled"), s!("pending"), s!("inTransit"), s!("defaulted"), s!("rebate"), s!("goodwill"), s!("hide"), s!("orderCode"), s!("second"), s!("extras"), s!("cover"), s!("shares"), s!("rids"), s!("undo"), s!("introducer"), s!("expect"), s!("expectedOn"), s!("by")]);
    let enumWords: V = js::arrays::of(&[s!("customer"), s!("supplier"), s!("reseller"), s!("referral"), s!("downstream"), s!("bucket"), s!("cash"), s!("goods"), s!("in"), s!("out"), s!("SELL"), s!("BUY"), s!("Correction"), s!("Fulfilment"), s!("Cancellation"), s!("Payment"), s!("Receipt"), s!("Default"), s!("R1"), s!("R2"), s!("R3"), s!("salt"), s!("oil"), s!("candy"), s!("rice"), s!("ricejelly"), s!("gas"), s!("flour"), s!("delivered"), s!("collected"), s!("Ambassador"), s!("Titanium"), s!("Platinum"), s!("Gold"), s!("Silver"), s!("A"), s!("T1"), s!("T2"), s!("T3"), s!("T4"), s!("small"), s!("mid"), s!("big"), s!("pct"), s!("band"), s!("rm90"), s!("rm100"), s!("rm110"), s!("rm120"), s!("rm130"), s!("rm140"), s!("rm150")]);
    let house: V = js::and(js::and(object(record), || V::bool(record.get(k::path).is_text())), || V::bool(js::regex::test(r"\/house-sizes$", "", record.get(k::path))));
    let offset: V = js::and(js::and(object(record), || V::bool(record.get(k::path).is_text())), || V::bool(js::regex::test(r"^\/?all\/maker\/inputs\/offset$", "", record.get(k::path))));
    let appointment: V = js::and(js::and(object(record), || V::bool(record.get(k::path).is_text())), || V::bool(js::regex::test(r"^\/?all\/maker\/inputs\/appoint-existing$", "", record.get(k::path))));
    fn safe<F1: Fn(V) -> V + Copy, F2: Fn(V) -> V + Copy>(object: F1, record: V, envelope: F2, offset: V, enumWords: V, house: V, publicWord: V, fields: V, v: V, key: V) -> V {
        /* a repayment their sales clear (by 'sales', loanSales) is kept for a retry with that word, and by stands nowhere else */
        if key.is(s!("by")) {
            return js::and(js::and(js::and(object(record), || V::bool(record.get(k::path).is_text())), || V::bool(js::regex::test(r"^\/?all\/maker\/inputs\/repay$", "", record.get(k::path)))), || V::bool(v.is(s!("sales"))));
        }
        if v.is_null() || v.is_bool() { return TRUE; }
        if v.is_num() { return V::bool(js::finite(v)); }
        if js::arrays::includes(js::arrays::of(&[s!("vault"), s!("addrVault"), s!("names")]), key) { return envelope(v); }
        if key.is(s!("places")) && envelope(v).t() { return TRUE; }
        if v.is_text() {
            return js::or(js::or(js::or(js::or(js::or(js::or(js::or(js::and(js::and(offset, || V::bool(key.is(s!("rid")))), || V::bool(js::regex::test(r"^[A-Za-z0-9_-]{1,64}$", "", v))), || if js::arrays::includes(js::arrays::of(&[s!("rid"), s!("loan")]), key) { V::bool(js::regex::test(r"^[a-z][a-z0-9-]{0,60}$", "", v)) } else { FALSE }), || if key.is(s!("id")) { V::bool(js::regex::test(r"^[a-z]{2,8}(?::[A-Za-z0-9.-]{1,24}){1,5}$", "", v)) } else { FALSE }), || V::bool(js::arrays::includes(enumWords, v))), || V::bool(js::regex::test(r"^[CS][A-Z0-9]+-[A-Z0-9]+(?:-[A-Za-z0-9]+)*$", "", v))), || V::bool(js::regex::test(r"^\d{4}-\d\d-\d\d(?:T[\d:.]+Z)?$", "", v))), || V::bool(js::regex::test(r"^[a-z][0-9]+$", "", v))), || if key.is(s!("orderCode")) { V::bool(js::regex::test(r"^[A-Za-z0-9][A-Za-z0-9-]{0,15}$", "", v)) } else { FALSE });
        }
        if key.is(s!("hide")) {
            return js::and(js::and(js::and(house, || V::bool(v.is_arr())), || V::bool(v.get(k::length).n() <= 50.0)), || V::bool(js::arrays::every(v, &|n: V, _: f64| -> bool { (n.is_num() && js::finite(n)) && (n.n() > 0.0) })));
        }
        if key.is(s!("extras")) {
            return if ((js::regex::test(r"\/inputs\/(sale|purchase)$", "", record.get(k::path)) && v.is_arr()) && (v.get(k::length).n() > 0.0)) && (v.get(k::length).n() <= 19.0) { V::bool(js::arrays::every(v, &|n: V, _: f64| -> bool {
                (object(n).t() && js::arrays::every(js::objects::keys_of(n), &|k: V, _: f64| -> bool { js::arrays::includes(js::arrays::of(&[s!("product"), s!("qty"), s!("total"), s!("cash"), s!("movedUnits"), s!("second"), s!("cover"), s!("expectedOn")]), k) })) && safe(object, record, envelope, offset, enumWords, house, publicWord, fields, n, s!("trade")).t()
            })) } else { FALSE };
        }
        /* an order of several books, its payment kept with the split he read and its join with the rows it joins */
        if key.is(s!("shares")) {
            return if ((js::regex::test(r"\/inputs\/trip-pay$", "", record.get(k::path)) && v.is_arr()) && (v.get(k::length).n() > 0.0)) && (v.get(k::length).n() <= 20.0) { V::bool(js::arrays::every(v, &|n: V, _: f64| -> bool {
                (((object(n).t() && (js::arrays::length(js::objects::keys_of(n)) == 2.0)) && js::regex::test(r"^[a-z][a-z0-9-]{0,60}$", "", n.get(k::rid).text())) && n.get(k::rm).is_num()) && js::finite(n.get(k::rm))
            })) } else { FALSE };
        }
        if key.is(s!("rids")) {
            return if ((js::regex::test(r"\/inputs\/trip-join$", "", record.get(k::path)) && v.is_arr()) && (v.get(k::length).n() > 1.0)) && (v.get(k::length).n() <= 20.0) { V::bool(js::arrays::every(v, &|n: V, _: f64| -> bool { n.is_text() && js::regex::test(r"^[a-z][a-z0-9-]{0,60}$", "", n) })) } else { FALSE };
        }
        if v.is_arr() {
            return if v.get(k::length).n() <= 3.0 { V::bool(js::arrays::every(v, &|n: V, i: f64| -> bool { (n.is_num() && js::finite(n)) || (((i == 2.0) && n.is_text()) && js::funcs::call(publicWord, &[n]).t()) })) } else { FALSE };
        }
        return js::and(object(v), || V::bool(js::arrays::every(js::objects::entries_of(v), &|t_99: V, _: f64| -> bool {
            let k: V = js::item(t_99, 0);
            let n: V = js::item(t_99, 1);
            ((js::arrays::includes(fields, k) || js::arrays::includes(enumWords, k)) || js::regex::test(r"^[CS][A-Z0-9]+-[A-Z0-9]+(?:-[A-Za-z0-9]+)*$", "", k)) && safe(object, record, envelope, offset, enumWords, house, publicWord, fields, n, k).t()
        })));
    }
    /* his weekly target, kept for a retry in this exact shape alone: a book or all, a figure or null, its moment */
    if object(record).t() && record.get(k::path).is(s!("/all/maker/inputs/targets")) {
        return js::and(js::and(js::and(js::and(js::and(js::and(js::and(if js::arrays::every(js::objects::keys_of(record), &|k: V, _: f64| -> bool { js::arrays::includes(js::arrays::of(&[s!("path"), s!("body")]), k) }) { object(record.get(k::body)) } else { FALSE }, || V::bool(js::arrays::length(js::objects::keys_of(record.get(k::body))) == 3.0)), || V::bool(js::arrays::every(js::arrays::of(&[s!("at"), s!("book"), s!("marginRM")]), &|k: V, _: f64| -> bool { js::objects::has(record.get(k::body), js::key_of(k)) }))), || V::bool(record.get(k::body).get(k::at).is_text())), || V::bool(js::date_parse(record.get(k::body).get(k::at)).is_finite())), || V::bool(js::same(js::dates::to_iso(js::dates::from(record.get(k::body).get(k::at))), record.get(k::body).get(k::at)))), || if record.get(k::body).get(k::book).is(s!("all")) { TRUE } else { if js::arrays::includes(enumWords, record.get(k::body).get(k::book)) { V::bool(js::regex::test(r"^[a-z]+$", "", record.get(k::body).get(k::book))) } else { FALSE } }), || if record.get(k::body).get(k::marginRM).is_null() { TRUE } else { if record.get(k::body).get(k::marginRM).is_num() { V::bool(js::finite(record.get(k::body).get(k::marginRM))) } else { FALSE } });
    }
    /* his cash plan's figures, kept for a retry in this exact shape alone: cash and running costs each a figure or
         null, a cash loan's rid and its day each a value or null, its moment */
    if object(record).t() && record.get(k::path).is(s!("/all/maker/inputs/plan")) {
        return js::and(js::and(js::and(js::and(js::and(js::and(js::and(js::and(if js::arrays::every(js::objects::keys_of(record), &|k: V, _: f64| -> bool { js::arrays::includes(js::arrays::of(&[s!("path"), s!("body")]), k) }) { object(record.get(k::body)) } else { FALSE }, || V::bool(js::arrays::length(js::objects::keys_of(record.get(k::body))) == 5.0)), || V::bool(js::arrays::every(js::arrays::of(&[s!("at"), s!("cash"), s!("run"), s!("loan"), s!("loanDay")]), &|k: V, _: f64| -> bool { js::objects::has(record.get(k::body), js::key_of(k)) }))), || V::bool(record.get(k::body).get(k::at).is_text())), || V::bool(js::date_parse(record.get(k::body).get(k::at)).is_finite())), || V::bool(js::same(js::dates::to_iso(js::dates::from(record.get(k::body).get(k::at))), record.get(k::body).get(k::at)))), || V::bool(js::arrays::every(js::arrays::of(&[s!("cash"), s!("run")]), &|k: V, _: f64| -> bool { js::at(record.get(k::body), k).is_null() || (js::at(record.get(k::body), k).is_num() && js::finite(js::at(record.get(k::body), k))) }))), || if record.get(k::body).get(k::loan).is_null() { TRUE } else { if record.get(k::body).get(k::loan).is_text() { V::bool(js::regex::test(r"^l[0-9]{3,6}$", "", record.get(k::body).get(k::loan))) } else { FALSE } }), || if record.get(k::body).get(k::loanDay).is_null() { TRUE } else { if record.get(k::body).get(k::loanDay).is_text() { V::bool(js::regex::test(r"^[0-9]{4}-[0-9]{2}-[0-9]{2}$", "", record.get(k::body).get(k::loanDay))) } else { FALSE } });
    }
    /* units out with no sale, kept for a retry in this exact shape alone: an active book's word, a day, units over nought, a note of 300
         characters or none (the page has read it against the vault before it is kept), its moment */
    if object(record).t() && record.get(k::path).is(s!("/all/maker/inputs/nonrev")) {
        return js::and(js::and(js::and(js::and(js::and(js::and(js::and(js::and(js::and(js::and(js::and(js::and(js::and(js::and(if js::arrays::every(js::objects::keys_of(record), &|k: V, _: f64| -> bool { js::arrays::includes(js::arrays::of(&[s!("path"), s!("body")]), k) }) { object(record.get(k::body)) } else { FALSE }, || V::bool(js::arrays::length(js::objects::keys_of(record.get(k::body))) == 5.0)), || V::bool(js::arrays::every(js::arrays::of(&[s!("at"), s!("product"), s!("date"), s!("kg"), s!("note")]), &|k: V, _: f64| -> bool { js::objects::has(record.get(k::body), js::key_of(k)) }))), || V::bool(record.get(k::body).get(k::at).is_text())), || V::bool(js::date_parse(record.get(k::body).get(k::at)).is_finite())), || V::bool(js::same(js::dates::to_iso(js::dates::from(record.get(k::body).get(k::at))), record.get(k::body).get(k::at)))), || V::bool(record.get(k::body).get(k::product).is_text())), || V::bool(js::arrays::includes(enumWords, record.get(k::body).get(k::product)))), || V::bool(js::regex::test(r"^[a-z]+$", "", record.get(k::body).get(k::product)))), || V::bool(record.get(k::body).get(k::date).is_text())), || V::bool(js::regex::test(r"^[0-9]{4}-[0-9]{2}-[0-9]{2}$", "", record.get(k::body).get(k::date)))), || V::bool(record.get(k::body).get(k::kg).is_num())), || V::bool(js::finite(record.get(k::body).get(k::kg)))), || V::bool(record.get(k::body).get(k::kg).n() > 0.0)), || if record.get(k::body).get(k::note).is_null() { TRUE } else { if record.get(k::body).get(k::note).is_text() { V::bool(record.get(k::body).get(k::note).get(k::length).n() <= 300.0) } else { FALSE } });
    }
    if ((((!(object(record).t()) || js::arrays::some(js::objects::keys_of(record), &|k: V, _: f64| -> bool { !(js::arrays::includes(js::arrays::of(&[s!("path"), s!("body"), s!("base"), s!("desired"), s!("input")]), k)) })) || !record.get(k::path).is_text()) || !(js::regex::test(r"^\/?((all\/maker\/inputs|vault\/inputs)\/(add-id|appoint-existing|amend-id|place|stock-count|sale|purchase|tier-set|partner|house-sizes|hush|loan|repay|gift|redeem|ledger-amend)|all\/maker\/inputs\/(offset|trip-pay|trip-join)|vault\/pair)$", "", record.get(k::path)))) || !(object(record.get(k::body)).t())) || !(safe(object, record, envelope, offset, enumWords, house, publicWord, fields, record.get(k::body), s!("body")).t()) { return FALSE; }
    if appointment.t() && (((((((js::arrays::some(js::objects::keys_of(record), &|k: V, _: f64| -> bool { !(js::arrays::includes(js::arrays::of(&[s!("path"), s!("body")]), k)) }) || (js::arrays::length(js::objects::keys_of(record.get(k::body))) != 3.0)) || js::arrays::some(js::objects::keys_of(record.get(k::body)), &|k: V, _: f64| -> bool { !(js::arrays::includes(js::arrays::of(&[s!("at"), s!("code"), s!("kind")]), k)) })) || !record.get(k::body).get(k::at).is_text()) || !(js::date_parse(record.get(k::body).get(k::at)).is_finite())) || !js::same(js::dates::to_iso(js::dates::from(record.get(k::body).get(k::at))), record.get(k::body).get(k::at))) || !record.get(k::body).get(k::code).is_text()) || !(js::arrays::includes(js::arrays::of(&[s!("reseller"), s!("referral")]), record.get(k::body).get(k::kind)))) { return FALSE; }
    if js::regex::test(r"\/offset$", "", record.get(k::path)) && (((((((((((((js::arrays::some(js::objects::keys_of(record), &|k: V, _: f64| -> bool { !(js::arrays::includes(js::arrays::of(&[s!("path"), s!("body")]), k)) }) || (js::arrays::length(js::objects::keys_of(record.get(k::body))) != 4.0)) || js::arrays::some(js::objects::keys_of(record.get(k::body)), &|k: V, _: f64| -> bool { !(js::arrays::includes(js::arrays::of(&[s!("at"), s!("code"), s!("rid"), s!("date")]), k)) })) || !record.get(k::body).get(k::at).is_text()) || !(js::date_parse(record.get(k::body).get(k::at)).is_finite())) || !js::same(js::dates::to_iso(js::dates::from(record.get(k::body).get(k::at))), record.get(k::body).get(k::at))) || !record.get(k::body).get(k::code).is_text()) || !(js::regex::test(r"^C[A-Z0-9]+-[A-Z0-9]+(?:-[A-Za-z0-9]+)*$", "", record.get(k::body).get(k::code)))) || !record.get(k::body).get(k::rid).is_text()) || !(js::regex::test(r"^[A-Za-z0-9_-]{1,64}$", "", record.get(k::body).get(k::rid)))) || !record.get(k::body).get(k::date).is_text()) || !(js::regex::test(r"^\d{4}-\d\d-\d\d$", "", record.get(k::body).get(k::date)))) || !(js::date_parse(record.get(k::body).get(k::date)).is_finite())) || !js::same(js::arrays::slice(js::dates::to_iso(js::dates::from(record.get(k::body).get(k::date))), 0.0, 10.0), record.get(k::body).get(k::date))) { return FALSE; }
    if (!record.get(k::base).is_undef() && !(pair(record.get(k::base)).t())) || (!record.get(k::desired).is_undef() && !(pair(record.get(k::desired)).t())) { return FALSE; }
    if !record.get(k::input).nil() && (((!(object(record.get(k::input)).t()) || js::arrays::some(js::objects::keys_of(record.get(k::input)), &|k: V, _: f64| -> bool { !(js::arrays::includes(js::arrays::of(&[s!("operation"), s!("body")]), k)) })) || !(js::arrays::includes(js::arrays::of(&[s!("add-id"), s!("amend-id"), s!("place")]), record.get(k::input).get(k::operation)))) || !(safe(object, record, envelope, offset, enumWords, house, publicWord, fields, record.get(k::input).get(k::body), s!("body")).t())) { return FALSE; }
    return TRUE;
}) }

pub fn vaultMapMerge(base: V, intended: V, latest: V, reviewed: V) -> V { js::tidy(|| -> V {
    let reviewed: V = js::given(reviewed, || js::arrays::new(0));
    let clone = move |value: V| -> V { js::json::parse(js::json::stringify(value)) };
    fn stable(value: V) -> V {
        if value.is_arr() { return js::arrays::map(value, &|a0: V, _: f64| -> V { stable(a0) }); }
        if value.t() && js::is_object(value) {
            return js::objects::from_entries(js::arrays::map(js::arrays::sort_text(js::objects::keys_of(value)), &|key: V, _: f64| -> V { js::arrays::of(&[key, stable(js::at(value, key))]) }));
        }
        return value;
    }
    let same = move |left: V, right: V| -> bool {
        js::region_page!();
        js::same(js::json::stringify(stable(left)), js::json::stringify(stable(right)))
    };
    let result: V = clone(latest);
    let conflicts: V = js::arrays::new(0);
    let changed: V = js::arrays::filter(js::arrays::listed(js::sets::set_of({ let t_100 = js::arrays::new(2); js::arrays::extend(t_100, js::objects::keys_of(base)); js::arrays::extend(t_100, js::objects::keys_of(intended)); t_100 })), &|key: V, _: f64| -> bool { (js::objects::has(base, js::key_of(key)) != js::objects::has(intended, js::key_of(key))) || !(same(js::at(base, key), js::at(intended, key))) });
    'c101: for key in js::arrays::Iter::of(changed) {
        let localGone: bool = !(js::objects::has(intended, js::key_of(key)));
        let latestGone: bool = !(js::objects::has(latest, js::key_of(key)));
        let remoteChanged: bool = (js::objects::has(base, js::key_of(key)) != js::objects::has(latest, js::key_of(key))) || !(same(js::at(base, key), js::at(latest, key)));
        let alreadyDesired: bool = (localGone == latestGone) && same(js::at(intended, key), js::at(latest, key));
        if (remoteChanged && !alreadyDesired) && !js::arrays::includes(reviewed, key) {
            js::arrays::push_to(conflicts, key);
            continue 'c101;
        }
        if localGone { js::drop_key(result, js::key_of(key)); } else { { js::put(result, key, clone(js::at(intended, key))); UNDEF }; }
    }
    return js::objects::lit(&[k::map, k::conflicts, k::changed], &[result, conflicts, changed]);
}) }

/* THE ROAD A SALE OR A PURCHASE CAME BY, stamped on the row as it is booked and on the history once:
   site (a site order, the one stream), admin (a Salt Admin entry), desk (the Desk's form or the laptop queue), hand (a hand fold, no draft),
   fold (a unit the fold raised). A purchase (`buy`) is admin, desk or hand alone: no customer's order raises one, so an order's id on its entry is not read.
   It classifies and nothing reads it to price, book or owe. */
static mut ROADS__: V = UNDEF;
pub fn ROADS() -> V { unsafe { ROADS__ } }

pub fn roadOf(entry: V, buy: V) -> V {
    return if (!buy.t() && entry.t()) && entry.get(k::orderId).t() { s!("site") } else { if entry.t() && entry.get(k::makerRequest).t() { s!("admin") } else { s!("desk") } };
}

pub fn renameInBook(book: V, pairs: V) -> f64 {
    let _r = js::Region::new();
    let map: V = js::sets::map_of(pairs);
    let n: &Cell<f64> = &Cell::new(0.0);
    fn walk(map: V, n: &Cell<f64>, v: V) {
        if !v.t() || !js::is_object(v) { return; }
        for k in js::arrays::Iter::of(js::objects::keys_of(v)) {
            if js::at(v, k).is_text() && js::sets::has(map, js::at(v, k)) {
                js::put(v, k, js::sets::map_get(map, js::at(v, k)));
                n.set(n.get() + 1.0);
            } else { walk(map, n, js::at(v, k)); }
            if !v.is_arr() && js::sets::has(map, k) {
                js::put(v, js::sets::map_get(map, k), js::at(v, k));
                js::drop_key(v, js::key_of(k));
                n.set(n.get() + 1.0);
            }
        }
    }
    walk(map, n, book);
    return n.get();
}

/// What the module works out once, when the engine starts.
pub fn start() {
    unsafe { LOAN_SALES__ = js::objects::lit(&[k::times, k::since], &[V::num(3.0), s!("2026-12-21")]); }
    unsafe { MARKET_KINDS__ = js::arrays::of(&[s!("marketOff"), s!("marketOn"), s!("anchor")]); }
    unsafe { CONTACT_KINDS__ = js::arrays::of(&[s!("partyNote"), s!("lotMark")]); }
    unsafe { LIGHT_DAYS__ = js::objects::lit(&[k::fast, k::low], &[V::num(7.0), V::num(3.0)]); }
    unsafe { CORRECT_NUM_POS__ = js::arrays::of(&[s!("qty")]); }
    unsafe { CORRECT_NUM_NN__ = js::arrays::of(&[s!("total"), s!("cash"), s!("deliveredQty"), s!("receivedQty"), s!("cost"), s!("settledRM"), s!("settledKg"), s!("rebateKg"), s!("delivery"), s!("freight"), s!("coverUnits"), s!("coverRM")]); }
    unsafe { CORRECT_DATE__ = js::arrays::of(&[s!("date"), s!("agreedOn"), s!("paidOn"), s!("deliveredOn"), s!("receivedOn"), s!("cancelledOn"), s!("expectedOn")]); }
    unsafe { CORRECT_BOOL__ = js::arrays::of(&[s!("unpriced"), s!("cancelled"), s!("pending"), s!("inTransit"), s!("defaulted"), s!("rebate"), s!("goodwill")]); }
    unsafe { CORRECT_CODE__ = js::arrays::of(&[s!("party"), s!("assoc"), s!("downstream")]); }
    unsafe { HANDOVER__ = js::arrays::of(&[s!("delivered"), s!("collected")]); }
    unsafe { CORRECT_TEXT__ = js::arrays::of(&[s!("orderCode"), s!("settle"), s!("note"), s!("handover"), s!("trip")]); }
    unsafe { CORRECT_REQUIRED__ = js::arrays::of(&[s!("product"), s!("party"), s!("qty"), s!("total")]); }
    unsafe { CORRECTABLE__ = js::arrays::concat(js::arrays::of(&[s!("product"), s!("stream")]), &[CORRECT_NUM_POS(), CORRECT_NUM_NN(), CORRECT_DATE(), CORRECT_BOOL(), CORRECT_CODE(), CORRECT_TEXT()]); }
    unsafe { UNDO_FIELDS__ = js::arrays::of(&[s!("cash"), s!("paidOn"), s!("deliveredQty"), s!("deliveredOn"), s!("handover"), s!("qty"), s!("total"), s!("delivery"), s!("cost"), s!("unpriced")]); }
    unsafe { ADDID_APPOINTS__ = js::objects::lit(&[k::reseller, k::referral], &[s!("R2"), s!("R3")]); }
    unsafe { PLACE_ABBR__ = js::objects::lit(&[k::kg, k::kpg, k::tmn, k::bdr, k::jln, k::sg, k::sgi, k::bt, k::bkt, k::sri, k::pj, k::kl], &[s!("kampung"), s!("kampung"), s!("taman"), s!("bandar"), s!("jalan"), s!("sungai"), s!("sungai"), s!("batu"), s!("bukit"), s!("seri"), s!("petaling jaya"), s!("kuala lumpur")]); }
    unsafe { PLACE_GENERIC__ = js::arrays::of(&[s!("taman"), s!("kampung"), s!("bandar"), s!("jalan"), s!("pekan"), s!("mukim"), s!("seksyen"), s!("section"), s!("baru")]); }
    unsafe { PLACE_SPELL__ = js::objects::lit(&[k::kg, k::kpg, k::tmn, k::bdr, k::jln, k::sg, k::sgi, k::bkt, k::bt], &[s!("Kampung"), s!("Kampung"), s!("Taman"), s!("Bandar"), s!("Jalan"), s!("Sungai"), s!("Sungai"), s!("Bukit"), s!("Batu")]); }
    unsafe { PLACE_LOWER__ = js::arrays::of(&[s!("dan"), s!("di"), s!("de")]); }
    unsafe { ROADS__ = js::objects::lit(&[k::site, k::admin, k::desk, k::hand, k::fold], &[s!("Site order"), s!("Salt Admin entry"), s!("Desk entry"), s!("Hand fold"), s!("Fold-raised unit")]); }
}
