//! stages: engine/stages.mjs, written in Rust by tools/rustgen.mjs. Edit the JavaScript, then `node tools/rustgen.mjs --sync`.

use super::{oneoff, position, held};
use crate::rt::{self as js, words::k, EMPTY, FALSE, NAN, NULL, TRUE, UNDEF, V};
use crate::{key, s};
use std::cell::Cell;

/* ---- WORDS AND FIGURES THE STAGES SHARE ------------------------------------------------------------------------------- */
pub fn rm(n: V) -> V { if js::abs(n.n() - js::round(n.n())) < 0.005 { js::text::of_number(js::round(n.n())) } else { js::fixed(js::figure(n, k::toFixed), 2) } }

pub fn chargeOf(b: V) -> V {
    if ((b.t() && b.get(k::delivery).is_num()) && js::finite(b.get(k::delivery))) && (b.get(k::delivery).n() >= 0.0) { V::num(js::fix(js::figure(b.get(k::delivery), k::toFixed), 2)) } else { NULL }
}

/* Step 2: THE PRICE HE SETS ON THIS ONE ORDER at its acknowledgement, the goods to 2 dp. Absent, the
   order's own total; present and not a figure above nothing, refused. The board, the tiers and the pricing state never move. */
pub fn priceOf(b: V) -> V {
    if (!b.t() || b.get(k::total).is_undef()) || b.get(k::total).is_null() { return js::objects::lit(&[k::price], &[NULL]); }
    let t: V = b.get(k::total);
    if ((!t.is_num() || !js::finite(t)) || !(t.n() > 0.0)) || (t.n() > 1000000.0) { return js::objects::lit(&[k::error], &[s!("the price has to be a figure above nothing")]); }
    return js::objects::lit(&[k::price], &[V::num(js::fix(js::figure(t, k::toFixed), 2))]);
}

/* WHAT THEY OWE AT ONCE WITH THIS ORDER: the book's rows (the engine's partyOwedRM), the owner's agreed site orders whose
   row is not on the book yet, then this order with its delivery. Everything counts until paid. A SHEET IS ONE VERDICT: its lines, placed or agreed and not yet on the book, count together at their goods, the
   sheet's charge left out, so every line reads the same figure whichever is accepted first. The orders are the list the
   order was found in (findOrder), never a second read. STEP 2: A PRICE HE SETS ON A LINE MOVES THE SHEET'S FIGURE: a line
   agreed at his price counts at it and a line still placed at what it was placed at, so lines he prices differently can
   read different figures, each at the money it is agreed for. Offered again, an order keeps the verdict it was agreed on, as it
   keeps its charge: it has no move left to carry a new one. A book with no TERMS decides nothing. */
static mut AGREED_ON_SITE__: V = UNDEF;
pub fn AGREED_ON_SITE() -> V { unsafe { AGREED_ON_SITE__ } }

pub fn lateHistory(book: V, owner: V, today: V, terms: V) -> V { js::tidy_page!({
    if !today.t() { return js::objects::lit(&[k::error], &[s!("the day was not read, so paid in advance after lateness cannot be decided: try again in a minute")]); }
    let st: V = position::lateOffer(position::payDelays(js::or(book.get(k::sales), || js::arrays::new(0)), owner, today, terms), terms);
    let need: V = if terms.get(k::lateResetRepeat).is_num() { terms.get(k::lateResetRepeat) } else { V::num(3.0) };
    return if st.get(k::late).t() && js::lt(st.get(k::run), need) { js::objects::lit(&[k::prepay, k::run, k::need], &[TRUE, st.get(k::run), need]) } else { js::objects::lit(&[k::prepay], &[FALSE]) };
}) }

/* THE ASSOCIATE REWARD AT AN ORDER. His reading, for Salt Admin behind Access only: the walk's progress, the
   step at today's landed cost, and for one order (a preview's figures, or a row by rid) its margin at landed cost and whether it takes
   them over: on top of the walk's PAID progress alone, so other unpaid orders are never counted ahead of it, at the lesser of today's
   step and the row's own promise (rwdStep). The unit's amount is its cost less what he gave under their own price since the last
   reward, never under nought. Nothing prices from it, and no figure of it travels to a customer: they are told one word (rwdOf). */
/* R3 (plan version 6): an associate's referees' first weeks, for his reading alone: the code, the last day of the week and the orders counted */
pub fn r3Weeks(book: V, owner: V, walk: V) -> V { js::tidy(|| -> V {
    let state: V = js::or(book.get(k::state), || js::objects::new(0));
    return { let t_1 = js::arrays::map(js::arrays::filter(js::or(state.get(k::INTRODUCTIONS), || js::arrays::new(0)), &|e: V, _: f64| -> bool { ((e.t() && js::same(e.get(k::by), owner)) && e.get(k::customer).is_text()) && js::same(position::r3Link(state, e.get(k::customer)), e) }), &|e: V, _: f64| -> V {
        let end: V = position::r3Until(e);
        let last: V = js::arrays::slice(js::dates::to_iso(js::dates::new(js::date_parse(js::cat(&[end, s!("T00:00:00Z")])) - 86400000.0)), 0.0, 10.0);
        return js::objects::lit(&[k::code, k::since, k::last, k::orders], &[position::ownerCode(e.get(k::customer)), e.get(k::since), last, js::or(js::and(js::and(js::and(walk, || walk.get(k::r3)), || walk.get(k::r3).get(k::by)), || js::at(walk.get(k::r3).get(k::by), position::ownerCode(e.get(k::customer)))), || V::num(0.0))]);
    }); js::arrays::filter(t_1, &|w: V, _i: f64| -> bool {
        let all = t_1;
        (w.get(k::orders).n() > 0.0) || js::same(w.get(k::since), js::arrays::reduce(all, &|m: V, x: V, _: f64| -> V { if js::gt(x.get(k::since), m) { x.get(k::since) } else { m } }, EMPTY))
    }) };
}) }

/* a referee's order: whose first week it counts in, for his card (codes, behind Access). Under a partner introducer,
   from the scheme's partner day, it counts only over the day's Median at its size (the engine's overMedian): a row on its own stamp, an order not
   yet rowed on its size, goods and the Median handed in (`order`) */
pub fn r3For(book: V, code: V, rid: V, day: V, order: V) -> V { js::tidy(|| -> V {
    let state: V = js::or(book.get(k::state), || js::objects::new(0));
    let link: V = position::r3Link(state, code);
    if !link.t() { return NULL; }
    let row: V = if rid.t() { js::arrays::find(js::or(book.get(k::sales), || js::arrays::new(0)), &|s: V, _: f64| -> bool { s.t() && js::same(s.get(k::rid), rid) }) } else { NULL };
    let end: V = position::r3Until(link);
    let last: V = js::arrays::slice(js::dates::to_iso(js::dates::new(js::date_parse(js::cat(&[end, s!("T00:00:00Z")])) - 86400000.0)), 0.0, 10.0);
    let probe: V = js::or(row, || if day.is_text() && js::regex::test(r"^\d{4}-\d{2}-\d{2}$", "", day) { js::objects::assign_all(js::objects::lit(&[k::customer, k::date], &[code, day]), &[js::or(order, || js::objects::new(0))]) } else { NULL });
    return js::objects::lit(&[k::by, k::since, k::last, k::counts], &[link.get(k::by), link.get(k::since), last, if probe.t() { if js::same(position::r3Of(book, probe), link.get(k::by)) { V::bool(position::overMedian(position::partnerGate(book, link.get(k::by)), probe)) } else { FALSE } } else { NULL }]);
}) }

/* the reward unit raised on an order of theirs, or null */
pub fn unitOn(book: V, owner: V, rid: V) -> V { js::tidy(|| -> V {
    let two = move |n: f64| -> f64 { js::fix(n, 2) };
    let unit: V = if rid.t() { js::arrays::find(js::or(book.get(k::sales), || js::arrays::new(0)), &|s: V, _: f64| -> bool {
        (((s.t() && s.get(k::rewardOf).t()) && js::same(s.get(k::rewardOf), rid)) && !(s.get(k::cancelled).t())) && js::same(position::ownerCode(s.get(k::customer)), owner)
    }) } else { NULL };
    return if unit.t() { js::objects::lit(&[k::rid, k::cost, k::given, k::net, k::delivered], &[unit.get(k::rid), V::num(two(unit.get(k::cost).n())), V::num(two(js::or0(unit.get(k::given).n()))), V::num(two(js::max(0.0, unit.get(k::cost).n() - js::or0(unit.get(k::given).n())))), V::bool(unit.get(k::deliveredQty).n() > 0.009)]) } else { NULL };
}) }

pub fn rewardReading(book: V, code: V, opts: V) -> V { js::tidy(|| -> V {
    let opts: V = js::given(opts, || js::objects::new(0));
    let owner: V = position::ownerCode(code);
    let acc: V = position::rewardAccount(book, owner, UNDEF, UNDEF);
    if !(acc.get(k::associate).t()) {
        return js::objects::lit(&[k::associate, k::r3For], &[FALSE, r3For(book, owner, js::or(opts.get(k::rid), || NULL), js::or(opts.get(k::day), || NULL), if (opts.get(k::qty).n() > 0.0) && opts.get(k::goods).n().is_finite() { js::objects::lit(&[k::qty, k::total, k::medRM, k::medQty], &[V::num(opts.get(k::qty).n()), V::num(opts.get(k::goods).n()), opts.get(k::med), V::num(opts.get(k::qty).n())]) } else { NULL })]);
    }
    /* a stood-down associate earns nothing more (the engine's standDown), so no order of theirs is
         read toward a unit or promised one at Accept (rewardCrossOf), and Salt Admin draws no meter for them */
    let off: V = position::standDown(book.get(k::sales), owner);
    /* a unit raised before that day still goes with its order (the fold hands it over), so the reading still names it */
    if off.t() {
        return js::objects::lit(&[k::associate, k::standDown, k::unit, k::error], &[TRUE, off, unitOn(book, owner, opts.get(k::rid)), js::cat(&[s!("This associate stood down on "), off, s!(", with their first written-off sale, and earns no more reward.")])]);
    }
    let walk: V = position::rewardWalk(book, owner, UNDEF);
    if (!walk.t() || walk.get(k::error).t()) || walk.get(k::step).nil() { return js::objects::lit(&[k::associate, k::error], &[TRUE, js::or(js::and(walk, || walk.get(k::error)), || s!("This book states no step."))]); }
    let two = move |n: f64| -> f64 { js::fix(n, 2) };
    let out: V = js::objects::lit(&[k::associate, k::departed, k::times, k::rate, k::step, k::progress, k::next, k::given, k::net, k::order, k::unit, k::r3], &[TRUE, V::bool(!(!(acc.get(k::departed).t()))), walk.get(k::times), walk.get(k::rate), walk.get(k::step), walk.get(k::progress), walk.get(k::next), walk.get(k::given), V::num(two(js::max(0.0, walk.get(k::rate).n() - walk.get(k::given).n()))), NULL, NULL, r3Weeks(book, owner, walk)]);
    let row: V = if opts.get(k::rid).t() { js::arrays::find(js::or(book.get(k::sales), || js::arrays::new(0)), &|s: V, _: f64| -> bool { s.t() && js::same(s.get(k::rid), opts.get(k::rid)) }) } else { NULL };
    js::objects::set(out, k::unit, if row.t() && row.get(k::rid).t() { unitOn(book, owner, row.get(k::rid)) } else { NULL });
    let qty: f64 = if row.t() { row.get(k::qty).n() } else { opts.get(k::qty).n() };
    let goods: f64 = if row.t() { position::txGoods(row) } else { opts.get(k::goods).n() };
    if (!(qty > 0.0) || !goods.is_finite()) || (row.t() && !js::or(row.get(k::product), || s!("salt")).is(s!("salt"))) { return out; }
    let paid: V = if !!row.t() { position::txDates(row).get(k::fullPaid) } else { FALSE };
    /* a partner's order counts only over the day's Median (the engine's overMedian): a row by rid on its own stamp, an order at
         Accept on the Median and the day handed in (opts.med, opts.day; with no day it is read as on the day, the safe side). Under it, it reaches nothing and
         adds no margin. An order for a friend, on his -R account from the scheme's friend day, counts at or over the Median
         (the engine's friendRow): the probe carries the account the order books to (opts.party, else the code read), and the order says it is one (friend) */
    let gate: V = position::partnerGate(book, owner);
    let probe: V = js::or(row, || js::objects::lit(&[k::customer, k::date, k::qty, k::total, k::medRM, k::medQty], &[if opts.get(k::party).is_text() && opts.get(k::party).t() { opts.get(k::party) } else { code }, if opts.get(k::day).is_text() && opts.get(k::day).t() { opts.get(k::day) } else { if gate.t() { gate.get(k::since) } else { NULL } }, V::num(qty), V::num(goods), opts.get(k::med), V::num(qty)]));
    let under: bool = !!gate.t() && !position::overMedian(gate, probe);
    let friend: bool = !!gate.t() && position::friendRow(gate, probe);
    let own: V = if (row.t() && !row.get(k::cost).nil()) && (row.get(k::qty).n() > 0.0) { position::txUnitCost(row, UNDEF) } else { NULL };
    let promised: V = if row.t() && (row.get(k::rwdRate).n() > 0.0) { V::num(row.get(k::rwdRate).n()) } else { NULL };
    /* a row stamped at Accept is measured at the lesser of its own cost and the rate the promise was made at, so a lot landing after Accept never clears it */
    let unitCost: f64 = if !own.nil() { if !promised.nil() && js::lt(promised, own) { promised.n() } else { own.n() } } else { if !promised.nil() { promised.n() } else { if opts.get(k::unitCost).n() > 0.0 { opts.get(k::unitCost).n() } else { walk.get(k::rate).n() } } };
    let margin: f64 = if under { 0.0 } else { two(goods - (qty * unitCost)) };
    let step: V = if row.t() && (row.get(k::rwdStep).n() > 0.0) { V::num(js::min(row.get(k::rwdStep).n(), walk.get(k::step).n())) } else { walk.get(k::step) };
    let before: V = walk.get(k::progress);
    let reaches: bool = !paid.t() && (js::add(before, V::num(margin)).n() >= (step.n() - 0.005));
    js::objects::set(out, k::order, js::objects::assign_all(js::objects::lit(&[k::rid, k::margin, k::paid, k::step, k::rate, k::reaches, k::short], &[if row.t() { row.get(k::rid) } else { NULL }, V::num(margin), paid, step, V::num(two(unitCost)), if reaches { V::bool(!under) } else { FALSE }, if paid.t() { V::num(0.0) } else { V::num(two(js::max(0.0, (step.n() - before.n()) - margin))) }]), &[if under { js::objects::lit(&[k::under], &[TRUE]) } else { js::objects::new(0) }, if friend { js::objects::lit(&[k::friend], &[TRUE]) } else { js::objects::new(0) }]));
    return out;
}) }

/* THE LOYALTY UNIT AT AN ORDER: a customer's walk (the engine's loyaltyWalk) and, for one
   order (a preview's size, goods and card, or a row by rid), whether it takes them to the next `every` units: on top of the walk's PAID units alone,
   at or above their own price for that size (the card at Accept, the row's listRM over listQty after), and only while they are not paused today.
   Nothing prices from it and no figure of it reaches a customer but the share of the next unit the publish seals. */
pub fn loyalReading(book: V, code: V, opts: V) -> V { js::tidy(|| -> V {
    let opts: V = js::given(opts, || js::objects::new(0));
    let owner: V = position::ownerCode(code);
    let walk: V = position::loyaltyWalk(book, owner, js::or(opts.get(k::today), || UNDEF));
    if !walk.t() || !(walk.get(k::walks).t()) { return js::objects::lit(&[k::walks, k::why], &[FALSE, if walk.t() { walk.get(k::why) } else { NULL }]); }
    let out: V = js::objects::lit(&[k::walks, k::every, k::since, k::earned, k::units, k::next, k::paused, k::why, k::order, k::unit], &[TRUE, walk.get(k::every), walk.get(k::since), walk.get(k::earned), walk.get(k::units), walk.get(k::next), walk.get(k::paused), walk.get(k::why), NULL, NULL]);
    let row: V = if opts.get(k::rid).t() { js::arrays::find(js::or(book.get(k::sales), || js::arrays::new(0)), &|s: V, _: f64| -> bool { s.t() && js::same(s.get(k::rid), opts.get(k::rid)) }) } else { NULL };
    let unit: V = if row.t() && row.get(k::rid).t() { js::arrays::find(js::or(book.get(k::sales), || js::arrays::new(0)), &|s: V, _: f64| -> bool { ((s.t() && js::same(s.get(k::rewardOf), row.get(k::rid))) && s.get(k::loyal).t()) && !(s.get(k::cancelled).t()) }) } else { NULL };
    if unit.t() {
        js::objects::set(out, k::unit, js::objects::lit(&[k::rid, k::cost, k::delivered], &[unit.get(k::rid), V::num(js::fix(unit.get(k::cost).n(), 2)), V::bool(unit.get(k::deliveredQty).n() > 0.009)]));
    }
    let qty: f64 = if row.t() { row.get(k::qty).n() } else { opts.get(k::qty).n() };
    let goods: f64 = if row.t() { position::txGoods(row) } else { opts.get(k::goods).n() };
    if (!(qty > 0.0) || !goods.is_finite()) || (row.t() && !js::or(row.get(k::product), || s!("salt")).is(s!("salt"))) { return out; }
    let list: V = if row.t() { if row.get(k::listRM).n() > 0.0 { V::num((row.get(k::listRM).n() * qty) / (if row.get(k::listQty).n() > 0.0 { row.get(k::listQty).n() } else { qty })) } else { NULL } } else { if opts.get(k::card).n() > 0.0 { V::num(opts.get(k::card).n()) } else { NULL } };
    let at: bool = !list.nil() && (goods >= (list.n() - 0.005));
    let paid: V = if !!row.t() { position::txDates(row).get(k::fullPaid) } else { FALSE };
    let reaches: bool = ((!paid.t() && at) && !(walk.get(k::paused).t())) && (js::add(walk.get(k::units), V::num(qty)).n() >= (walk.get(k::every).n() - 1e-9));
    js::objects::set(out, k::order, js::objects::lit(&[k::rid, k::qty, k::at, k::paid, k::reaches, k::short], &[if row.t() { row.get(k::rid) } else { NULL }, V::num(qty), V::bool(at), paid, V::bool(reaches), if paid.t() { V::num(0.0) } else { V::num(js::fix(js::max(0.0, (walk.get(k::every).n() - walk.get(k::units).n()) - qty), 2)) }]));
    return out;
}) }

/* the verdict at Accept: { cross, step, rate } for an associate, the step it is promised at; { cross, loyal } for a customer's loyalty unit
   (opts: their card at the size, and today, Kuala Lumpur's day) */
pub fn rewardCrossOf(book: V, code: V, qty: V, goods: V, unitCost: V, opts: V) -> V { js::tidy_page!({
    let opts: V = js::given(opts, || js::objects::new(0));
    let r: V = rewardReading(book, code, js::objects::lit(&[k::qty, k::goods, k::unitCost, k::med, k::day, k::party], &[qty, goods, unitCost, opts.get(k::med), opts.get(k::day), opts.get(k::party)]));
    if r.get(k::associate).t() {
        return if ((!(r.get(k::error).t()) && !(r.get(k::departed).t())) && r.get(k::order).t()) && r.get(k::order).get(k::reaches).t() { js::objects::lit(&[k::cross, k::step, k::rate], &[TRUE, r.get(k::order).get(k::step), r.get(k::order).get(k::rate)]) } else { js::objects::lit(&[k::cross], &[FALSE]) };
    }
    let l: V = loyalReading(book, code, js::objects::lit(&[k::qty, k::goods, k::card, k::today], &[qty, goods, opts.get(k::card), opts.get(k::today)]));
    return if (l.get(k::walks).t() && l.get(k::order).t()) && l.get(k::order).get(k::reaches).t() { js::objects::lit(&[k::cross, k::loyal], &[TRUE, TRUE]) } else { js::objects::lit(&[k::cross], &[FALSE]) };
}) }

/* THE ONE WORD THE ORDER CARRIES (CUSTOMER_FIELDS), from the book on the return leg: "given" once a reward row names the order's row (terminal),
   null to clear a "cross" that no longer holds (another order of theirs crossed first, or a payment of theirs was undone), else nothing to say.
   A new lot never clears it: the promise is the row's rwdStep. */
pub fn rwdOf(book: V, row: V, now: V, today: V) -> V { js::tidy(|| -> V {
    if !row.t() || !js::or(row.get(k::product), || s!("salt")).is(s!("salt")) { return UNDEF; }
    if !(row.get(k::rid).t()) { return UNDEF; }
    let own: V = position::ownerCode(row.get(k::customer));
    let units: V = js::arrays::filter(js::or(book.get(k::sales), || js::arrays::new(0)), &|s: V, _: f64| -> bool {
        (((s.t() && s.get(k::rewardOf).t()) && js::same(s.get(k::rewardOf), row.get(k::rid))) && !(s.get(k::cancelled).t())) && js::same(position::ownerCode(s.get(k::customer)), own)
    });
    if js::arrays::some(units, &|s: V, _: f64| -> bool { s.get(k::deliveredQty).n() > 0.009 }) { return if now.is(s!("given")) { UNDEF } else { s!("given") }; }
    if js::t(js::arrays::length(units)) { return UNDEF; }
    if !now.is(s!("cross")) { return UNDEF; }
    if position::txDates(row).get(k::fullPaid).t() { return NULL; }
    /* a loyalty unit's cross (rwdLoyal on the row) holds while it is at their price, they are not paused, and no other order crossed first */
    let r: V = if row.get(k::rwdLoyal).t() { loyalReading(book, row.get(k::customer), js::objects::lit(&[k::rid, k::today], &[row.get(k::rid), today])) } else { rewardReading(book, row.get(k::customer), js::objects::lit(&[k::rid], &[row.get(k::rid)])) };
    return if r.get(k::order).t() && r.get(k::order).get(k::reaches).t() { UNDEF } else { NULL };
}) }

pub fn advanceOf(book: V, o: V, code: V, delivery: f64, ctx: V) -> V { js::tidy(|| -> V {
    if ctx.get(k::again).t() { return js::objects::lit(&[k::prepay, k::owedWith, k::ceiling], &[V::bool(!(!(o.get(k::prepay).t()))), NULL, NULL]); }
    let terms: V = js::or(js::and(book.get(k::state), || book.get(k::state).get(k::TERMS)), || js::objects::new(0));
    let ceiling: V = if terms.get(k::ceiling).is_num() && js::finite(terms.get(k::ceiling)) { terms.get(k::ceiling) } else { NULL };
    if ceiling.nil() { return js::objects::lit(&[k::prepay, k::owedWith, k::ceiling], &[FALSE, NULL, NULL]); }
    if !(ctx.get(k::orders).is_arr()) { return js::objects::lit(&[k::error], &[s!("the site's orders were not read, so paid in advance cannot be decided: try again in a minute")]); }
    let owner: V = position::ownerCode(code);
    let keys: V = js::sets::set_of(js::arrays::map(js::or(book.get(k::sales), || js::arrays::new(0)), &|s: V, _: f64| -> V { position::ovKey(s) }));
    let onBook = move |k: V, p: V| -> bool { !!k.t() && (js::sets::has(keys, k) || js::sets::has(keys, position::ovRekey(k, p))) };
    let onSheet = move |x: V| -> bool { (!(!(o.get(k::sheet).t())) && js::same(x.get(k::sheet), o.get(k::sheet))) && js::same(x.get(k::u), o.get(k::u)) };
    let mineToo: V = js::arrays::filter(ctx.get(k::orders), &|x: V, _: f64| -> bool { (!js::same(x.get(k::id), o.get(k::id)) && x.get(k::code).t()) && position::ownsCode(owner, x.get(k::code)) });
    let agreed: f64 = js::arrays::reduce_n(js::arrays::filter(mineToo, &|x: V, _: f64| -> bool { (!onSheet(x) && js::arrays::includes(AGREED_ON_SITE(), x.get(k::status))) && !(onBook(x.get(k::ledgerKey), x.get(k::product))) }), &|a: f64, x: V, _: f64| -> f64 { a + js::max(0.0, ((js::or0(x.get(k::total).n()) + js::or0(x.get(k::delivery).n())) - js::or0(x.get(k::paid).n())) - js::or0(x.get(k::credit).n())) }, 0.0);
    let sheet: V = js::arrays::filter(mineToo, &|x: V, _: f64| -> bool {
        onSheet(x) && (x.get(k::status).is(s!("placed")) || (js::arrays::includes(AGREED_ON_SITE(), x.get(k::status)) && !(onBook(x.get(k::ledgerKey), x.get(k::product)))))
    });
    let lines: f64 = js::arrays::reduce_n(sheet, &|a: f64, x: V, _: f64| -> f64 { a + js::max(0.0, (js::or0(x.get(k::total).n()) - js::or0(x.get(k::paid).n())) - js::or0(x.get(k::credit).n())) }, 0.0);
    /* judged on what is left after their credit (ctx.credit), which is paid already */
    let mine: f64 = js::max(0.0, (js::or0(o.get(k::total).n()) + (if js::t(js::arrays::length(sheet)) { 0.0 } else { js::or0(delivery) })) - js::or0(ctx.get(k::credit).n()));
    let owedWith: f64 = js::fix(((position::partyOwedRM(book.get(k::sales), owner) + agreed) + lines) + mine, 2);
    /* V5b2c: a customer who has EVER paid late pays in advance until three payments
         in a row are on time. It reads the engine's lateOffer, the one state machine, over payDelays on the book's rows: on time is
         within the term, a paid-in-advance order counts once handed over, an amount open past the term is late today. */
    let late: V = lateHistory(book, owner, ctx.get(k::today), terms);
    if late.get(k::error).t() { return late; }
    return js::objects::lit(&[k::prepay, k::owedWith, k::ceiling, k::late], &[if owedWith > js::add(ceiling, V::num(0.004)).n() { TRUE } else { late.get(k::prepay) }, V::num(owedWith), ceiling, if late.get(k::prepay).t() { late } else { NULL }]);
}) }

/* the refusal a tap gives when its payment would take the row past what it can still take. A claim of
   theirs is also told how it is answered: Received, on the book already, which the site takes only once its order has
   heard of the money (the return leg, in the minute after the mirror is re-seeded), or Not found */
pub fn pastRoom(room: V, o: V, entry: V, word: V, claim: V, overOk: V) -> V {
    let r: V = if room.t() { js::funcs::call(room, &[ledgerKeyOf(o), entry]) } else { NULL };
    let rm: f64 = js::or0(js::or(js::and(entry, || entry.get(k::payload)), || js::objects::new(0)).get(k::cash).n());
    if !r.t() || !(rm > js::add(r.get(k::left), V::num(0.004)).n()) { return NULL; }
    let due: f64 = js::fix(((o.get(k::total).n() + js::or0(o.get(k::delivery).n())) - js::or0(o.get(k::paid).n())) - js::or0(o.get(k::credit).n()), 2);
    /* cash past what the row owes is a refund the fold raises, so it passes while nothing else is on its way to the row
         and the row owes what the order does, so the refund he is told is the one the fold raises */
    if (overOk.t() && !(r.get(k::on).n() > 0.004)) && (js::abs(r.get(k::left).n() - due) < 0.005) { return NULL; }
    return js::objects::lit(&[k::status, k::error], &[V::num(409.0), js::cat(&[s!("the row owes "), js::fixed(js::figure(r.get(k::owes), k::toFixed), 2), if r.get(k::on).n() > 0.004 { js::cat(&[s!(", and "), js::fixed(js::figure(r.get(k::on), k::toFixed), 2), s!(" of it is on its way already, received or waiting under Approve and not folded yet")]) } else { EMPTY }, s!(", so "), js::fixed(rm, 2), s!(" "), word, s!(" would pay it past what it owes"), if r.get(k::left).n() > 0.004 { js::cat(&[s!(": "), js::fixed(js::figure(r.get(k::left), k::toFixed), 2), s!(" is what it can still take")]) } else { EMPTY }, if claim.t() { js::cat(&[s!(". "), if r.get(k::on).n() > 0.004 { s!("Once that is folded, answer") } else { if rm > (due + 0.004) { s!("Answer") } else { s!("Within the minute its order hears of the book: then answer") } }, s!(" it Received, on the book already, if you recorded it, or Not found")]) } else { EMPTY }])]);
}

pub fn claimOrderFlight(sales: V, orders: V, u: V, by: V, off: V) -> V { js::tidy(|| -> V {
    let by: V = js::given(by, || js::objects::new(0));
    let off: V = js::given(off, || js::sets::new_set());
    let cash: V = js::objects::new(0);
    let ready: V = js::arrays::new(0);
    let add = move |k: V, mut rm: f64| {
        rm = js::fix(rm, 2);
        if k.t() && (rm > 0.004) { js::put(by, k, V::num(js::fix(js::figure(js::add(js::or(js::at(by, k), || V::num(0.0)), V::num(rm)), k::toFixed), 2))); }
    };
    let done: V = js::sets::set_of(js::arrays::map(js::arrays::filter(orders, &|o: V, _: f64| -> bool { js::same(o.get(k::u), u) && o.get(k::status).is(s!("done")) }), &|o: V, _: f64| -> V { o.get(k::id) }));
    let byRid: V = js::sets::new_map();
    for s in js::arrays::Iter::of(sales) {
        let k: V = position::ovKey(s);
        js::put(cash, k, js::add(js::or(js::at(cash, k), || V::num(0.0)), V::num(js::or0(s.get(k::cash).n()))));
        if s.t() && s.get(k::rid).t() { js::sets::map_set(byRid, s.get(k::rid), s); }
    }
    'c3: for o in js::arrays::Iter::of(orders) {
        if ((!js::same(o.get(k::u), u) || !(o.get(k::ledgerKey).t())) || js::sets::has(js::on(off, k::has), o.get(k::id))) || js::arrays::includes(js::arrays::of(&[s!("cancelled"), s!("declined")]), o.get(k::status)) { continue 'c3; }
        let lk: V = rowKeyFor(o, js::objects::lit(&[k::byRid], &[byRid]));
        if o.get(k::status).is(s!("ready")) { js::arrays::push_to(ready, lk); }
        add(lk, if js::sets::has(done, o.get(k::id)) { js::or0(o.get(k::paid).n()) - js::or0(js::or(o.get(k::queued), || js::objects::new(0)).get(k::paid).n()) } else { ((js::or0(o.get(k::paid).n()) + js::or0(o.get(k::credit).n())) + js::or0(o.get(k::claimed).n())) - js::n_or0(js::at(cash, lk)) });
    }
    return js::objects::lit(&[k::by, k::ready], &[by, ready]);
}) }

pub fn claimRows(book: V, c: V, fl: V) -> V { js::tidy(|| -> V {
    let sales: V = js::arrays::map(js::or(book.get(k::sales), || js::arrays::new(0)), &|s: V, _: f64| -> V {
        let on: V = js::and(fl, || js::at(fl.get(k::by), position::ovKey(s)));
        return if on.t() { js::objects::merge(&[s, js::objects::lit(&[k::cash], &[V::num(js::fix(js::figure(js::add(V::num(js::or0(s.get(k::cash).n())), on), k::toFixed), 2))])]) } else { s };
    });
    let alloc: V = position::claimAlloc(sales, c.get(k::code), c.get(k::amount).n(), js::and(fl, || fl.get(k::ready)));
    let date: V = klDate(js::dates::from(c.get(k::at)));
    let method: V = js::cat(&[c.get(k::method), if c.get(k::account).t() { js::cat(&[s!(" via "), c.get(k::account)]) } else { EMPTY }]);
    let entries: V = js::arrays::map(alloc.get(k::rows), &|r: V, i: f64| -> V {
        js::objects::lit(&[k::at, k::r#type, k::party, k::qty, k::total, k::status, k::by, k::claim, k::claimId, k::raw, k::payload], &[js::dates::to_iso(js::dates::new(js::date_parse(c.get(k::at)) + i)), s!("SELL"), r.get(k::party), V::num(0.0), r.get(k::rm), s!("Payment"), s!("customer"), TRUE, c.get(k::id), js::cat(&[s!("Payment of "), r.get(k::rm), s!(" on "), r.get(k::party), s!(", against the account (claim "), c.get(k::id), s!("), by "), method]), js::objects::lit(&[k::mode, k::kind, k::direction, k::party, k::rid, k::orderKey, k::orderCode, k::linkTo, k::assoc, k::downstream, k::date, k::qty, k::total, k::cash, k::kg, k::note], &[s!("amend"), s!("Fulfilment"), s!("SELL"), r.get(k::party), js::or(r.get(k::rid), || NULL), r.get(k::key), NULL, NULL, NULL, NULL, date, V::num(0.0), V::num(0.0), r.get(k::rm), V::num(0.0), js::cat(&[s!("Paid on the statements site against the account, by "), method, s!(".")])])])
    });
    return js::objects::lit(&[k::alloc, k::entries], &[alloc, entries]);
}) }

/* * The amendment as a Correction restating the row's size, the goods' price and the delivery charge. */
pub fn amendEntry(order: V, code: V, figs: V, was: V, now: V, mode: V) -> V { js::tidy(|| -> V {
    let at: V = atOf(now);
    let books: V = partyOnBook(order, code);
    let said: V = js::arrays::map(js::arrays::filter(js::arrays::of(&[s!("qty"), s!("total"), s!("delivery")]), &|k: V, _: f64| -> bool { js::abs(js::at(figs, k).n() - js::at(was, k).n()) > 0.0004 }), &|k: V, _: f64| -> V {
        js::cat(&[if k.is(s!("qty")) { s!("size ") } else { if k.is(s!("total")) { s!("goods ") } else { s!("delivery ") } }, js::at(was, k), s!(" to "), js::at(figs, k)])
    });
    /* a change of way; on goods already out it restates the row's handover, before any it is the order's alone */
    let way: V = if mode.is(s!("deliver")) { s!("delivered") } else { if mode.is(s!("collect")) { s!("collected") } else { NULL } };
    if way.t() { js::arrays::push_to(said, js::cat(&[s!("way "), if order.get(k::mode).is(s!("deliver")) { s!("delivered") } else { s!("collected") }, s!(" to "), way])); }
    let fields: V = js::objects::lit(&[k::qty, k::total, k::delivery], &[figs.get(k::qty), figs.get(k::total), figs.get(k::delivery)]);
    if way.t() && (js::or0(order.get(k::moved).n()) > 0.0004) { js::objects::set(fields, k::handover, way); }
    return js::objects::lit(&[k::at, k::r#type, k::party, k::qty, k::total, k::status, k::raw, k::payload], &[js::dates::to_iso(at), s!("SELL"), books, figs.get(k::qty), figs.get(k::total), s!("Amendment"), js::cat(&[s!("Amended "), books, s!(", order "), order.get(k::id), s!(": "), js::arrays::join(said, s!(", "))]), js::objects::lit(&[k::mode, k::kind, k::direction, k::party, k::rid, k::orderKey, k::orderCode, k::linkTo, k::assoc, k::downstream, k::date, k::qty, k::total, k::cash, k::kg, k::fields, k::note], &[s!("amend"), s!("Correction"), s!("SELL"), books, ridFor(order), ledgerKeyOf(order), NULL, NULL, NULL, NULL, klDate(at), V::num(0.0), V::num(0.0), V::num(0.0), V::num(0.0), fields, js::cat(&[s!("Amended after Accept for order "), order.get(k::id), s!(": "), js::arrays::join(said, s!(", ")), s!(".")])])]);
}) }

/* IT IS THE ENGINE'S ovKey AND NOTHING ELSE: `${party}|${date}|${total}`, the total as the row
   carries it. It was written here with toFixed(2) and every amendment missed its row by the two
   noughts, which is the sort of thing that only shows when the chain is driven end to end. */
/* AND ovKey BUILDS IT, from the goods, the carriage and the product the row will carry, so the key
   and the row cannot part: `party|date|amount` on salt, as it always was, and `|product` after it on any other book. */
pub fn orderKeyFor(code: V, date: V, total: V, product: V, delivery: V) -> V { position::ovKey(js::objects::lit(&[k::customer, k::date, k::total, k::delivery, k::product], &[code, date, total, delivery, product])) }

/* the Kuala Lumpur day as the eight-hour shift the engine uses elsewhere, not toLocaleDateString's language
   and zone tables. Equal on every instant from 1982 to the year 9999 (Malaysia has kept UTC+8 since 01 Jan 1982 and has no summer time); an instant
   that is no date reads "Invalid Date", as toLocaleDateString's did. */
/* the instant a stage is dated: the caller's own (a Date, or what new Date reads), else the engine's one clock */
pub fn atOf(now: V) -> V { if js::dates::is(now) { now } else { js::dates::from(js::or(now, || position::now())) } }

pub fn klDate(now: V) -> V {
    let t: f64 = js::dates::get_time(atOf(now));
    return if t.is_nan() { s!("Invalid Date") } else { js::arrays::slice(js::dates::to_iso(js::dates::new(t + (8.0 * 3600000.0))), 0.0, 10.0) };
}

/* ---- THE DAY OF THE SALE (plan version 4, part 3c, Fable's F2) -----------------------------------------------------------
 * His stall sale may be dated the day it happened, on his road alone and only with Handed over and paid now, so one day rides
 * every stage: the pending row, the handover (here and on the Counter, movedOn) and the payment, and nothing reads late. Bounded:
 * not after today, at most ON_DAYS back, not before ON_SINCE (the reward and loyalty walks' start), and not before the book's
 * newest lot of it, so the Floor and the cost are the day's as they are today's. `newest` is that lot's day, or null. */
pub const ON_SINCE: V = s!("2026-10-21");

pub const ON_DAYS: f64 = 30.0;

pub fn isDay(v: V) -> bool {
    let _r = js::Region::new();
    (js::regex::test(r"^[0-9]{4}-[0-9]{2}-[0-9]{2}$", "", js::or(v, || EMPTY).text()) && !(js::date_parse(js::cat(&[v, s!("T00:00:00Z")])).is_nan())) && js::same(js::arrays::slice(js::dates::to_iso(js::dates::from(js::cat(&[v, s!("T00:00:00Z")]))), 0.0, 10.0), v)
}

pub fn dayBack(today: V, n: f64) -> V {
    let d: V = js::dates::from(js::cat(&[today, s!("T00:00:00Z")]));
    js::dates::set_day_of_month(d, js::dates::day_of_month(d) - n);
    return js::arrays::slice(js::dates::to_iso(d), 0.0, 10.0);
}

pub fn onFault(on: V, today: V, newest: V, theirs: V) -> V {
    if !isDay(on) { return s!("the day of the sale is a date"); }
    if js::gt(on, today) { return s!("the day of the sale cannot be after today"); }
    if js::lt(on, dayBack(today, ON_DAYS)) { return js::cat(&[s!("a sale is dated at most "), V::num(ON_DAYS), s!(" days back")]); }
    if js::lt(on, ON_SINCE) { return s!("a sale is dated 21 Oct 2026 or after"); }
    if isDay(newest) && js::lt(on, newest) { return js::cat(&[s!("the newest lot of it came in on "), newest, s!(", so the sale is dated that day or after")]); }
    /* Fable's review: and not before their own newest salt row (`theirs`), since the reward and loyalty walks read their rows in the order paid */
    if isDay(theirs) && js::lt(on, theirs) { return js::cat(&[s!("their newest salt sale is dated "), theirs, s!(", so this one is dated that day or after")]); }
    return EMPTY;
}

/* Fable's review: HIS DAY HOLDS ONLY ON THE DAY HE PLACED IT, where Handed over and paid now runs; an order left Placed and agreed later, or
   paid and handed over on a later day, is dated as that day, so nothing is recorded as done on a day it was not */
pub fn onLive(order: V, at: V) -> bool {
    let _r = js::Region::new();
    ((!!order.t() && isDay(order.get(k::on))) && !(!(order.get(k::at).t()))) && js::same(klDate(at), klDate(js::dates::from(order.get(k::at))))
}

/* ---- ONE SHEET, ONE TRIP (one delivery for a trip of several books) ----------------
 * The delivered lines of one sheet of theirs are one trip: the Desk names it from the sheet (the same id for every line, nothing stored on the order),
 * its one delivery rides the sheet's first line still standing (by id), and a line joins it only on the day its siblings' rows are dated, since a
 * trip is one day's (the engine's tripFault). `orders` is every order the site handed over. */
pub fn tripOf(o: V) -> V { js::tidy(|| -> V {
    if ((!o.t() || !o.get(k::mode).is(s!("deliver"))) || !o.get(k::sheet).is_text()) || !(o.get(k::sheet).t()) { return NULL; }
    let h: V = crate::hand::trip_name(o.get(k::sheet));
    return h;
}) }

pub fn tripLines(o: V, orders: V) -> V { js::tidy(|| -> V {
    if tripOf(o).t() { js::arrays::sort(js::arrays::concat(js::arrays::of(&[o]), &[js::arrays::filter(js::or(orders, || js::arrays::new(0)), &|x: V, _: f64| -> bool {
        ((((x.t() && !js::same(x.get(k::id), o.get(k::id))) && js::same(x.get(k::u), o.get(k::u))) && js::same(x.get(k::sheet), o.get(k::sheet))) && x.get(k::mode).is(s!("deliver"))) && !(js::arrays::includes(js::arrays::of(&[s!("cancelled"), s!("declined")]), x.get(k::status)))
    })]), &|a: V, b: V| -> f64 { position::textOrder(a.get(k::id).text(), b.get(k::id).text()) }) } else { js::arrays::of(&[o]) }
}) }

pub fn tripCarrier(o: V, orders: V) -> V { js::tidy_page!({ js::nth(tripLines(o, orders), 0.0) }) }

/* the day an order's stages are dated: its own day of the sale, on the day he placed it, else the day of the stage */
pub fn dayOf(order: V, at: V) -> V { if onLive(order, at) { order.get(k::on) } else { klDate(at) } }

/* ---- ON BEHALF OF A FRIEND ----------------------------
 * An associate's own order and one placed for somebody else are no longer told apart by what they
 * buy; they tick it, and a ticked order books to their `<CODE>-R` bucket exactly as a phone-entered
 * downsell does. NOTHING HERE DOES THE BOOKING: the entry carries `stream: "R2"` and `assoc`, which
 * is the shape the drafter already takes, and the drafter calls the engine's own bookR2. A second
 * copy of that rule would be a second kind of downsell in the book.
 *
 * THE KEY NAMES THE ROW AS IT WILL STAND, so it is built on the BUCKET, because that is the party
 * the fold will write. Built on the associate's own code, every later amendment would miss its row. */
pub fn bucketFor(code: V) -> V { position::bookR2(js::objects::new(0), s!("customer"), code, NULL).get(k::customer) }

pub fn partyOnBook(order: V, code: V) -> V { if order.t() && order.get(k::forFriend).t() { bucketFor(code) } else { code } }

/* THE KEY AN ORDER NAMES ITS ROW BY, for every stage it builds and every road here that looks the row up: its own
   ledgerKey, given the product's tail where it lacks one, so an order still holding the old shape never
   names a salt twin's row by the old shape */
pub fn ledgerKeyOf(order: V) -> V { js::or(position::ovRekey(js::and(order, || order.get(k::ledgerKey)), js::and(order, || order.get(k::product))), || NULL) }

/* EVERY ORDER FOLLOWS ITS ROW BY RID. The one reader of an order's row: the row its
   `rid` names, while that row is live and of the order's own book, and its key the row's key AS IT STANDS, so a Correction that moved the key moves no
   order off its row; else, as before, the row its key names (`byKey`, rowIndex's). A rid naming a cancelled row falls back to the key, so a row he
   cancelled and booked again reads as it always did (Opus's M1: a rid moves only by a mark naming the old and the new). `idx` is { byKey, byRid }
   (Maps); `tally`, when given, is a Map of reader to the ids of the orders read by key that should have named their row by rid (accepted, not a
   test, not ended, their row on the book), which the seven days before version B count. ADDITIVE: an order with no rid reads exactly as before. */
pub fn ridLive(o: V, idx: V) -> V {
    let r: V = if (((o.t() && o.get(k::rid).is_text()) && o.get(k::rid).t()) && idx.t()) && idx.get(k::byRid).t() { js::sets::map_get(js::on(idx.get(k::byRid), k::get), o.get(k::rid)) } else { NULL };
    /* Fable's M1: and of the order's own account, its code or their bucket: a row moved to another party never takes this order's moves */
    return if (((r.t() && !(r.get(k::cancelled).t())) && js::same(js::or(r.get(k::product), || s!("salt")), js::or(js::and(o, || o.get(k::product)), || s!("salt")))) && !(!(o.get(k::code).t()))) && js::same(position::ownerCode(r.get(k::customer)), o.get(k::code)) { r } else { NULL };
}

pub fn rowFor(o: V, idx: V, tally: V, reader: V) -> V {
    let r: V = ridLive(o, idx);
    if r.t() { return js::objects::lit(&[k::row, k::k, k::by], &[r, position::ovKey(r), s!("rid")]); }
    let k: V = ledgerKeyOf(o);
    let row: V = if (k.t() && idx.t()) && idx.get(k::byKey).t() { js::or(js::sets::map_get(idx.get(k::byKey), k), || NULL) } else { NULL };
    if (((tally.t() && row.t()) && o.t()) && !(o.get(k::test).t())) && !(js::arrays::includes(js::arrays::of(&[s!("cancelled"), s!("declined"), s!("placed")]), o.get(k::status))) {
        let l: V = js::or(js::sets::map_get(js::on(tally, k::get), js::or(reader, || s!("?"))), || js::sets::new_set());
        js::sets::map_set(js::on(tally, k::set), js::or(reader, || s!("?")), js::sets::add(js::on(l, k::add), o.get(k::id)));
    }
    return js::objects::lit(&[k::row, k::k, k::by], &[row, k, s!("key")]);
}

/* the key an order's row is read by, for a reader that holds key-indexed figures (the open rows, money on its way): the rid's row's key when live, else its own */
pub fn rowKeyFor(o: V, idx: V) -> V { rowFor(o, idx, UNDEF, UNDEF).get(k::k) }

/* the one live row a tap reads for an order: its rid's, else the first live row its key names, as before */
pub fn orderRow(book: V, o: V) -> V { js::tidy(|| -> V {
    let sales: V = js::or(js::and(book, || book.get(k::sales)), || js::arrays::new(0));
    let byRid: V = js::sets::new_map();
    if o.t() && o.get(k::rid).t() { for s in js::arrays::Iter::of(sales) { if s.t() && js::same(s.get(k::rid), o.get(k::rid)) { js::sets::map_set(byRid, s.get(k::rid), s); } } }
    let r: V = ridLive(o, js::objects::lit(&[k::byRid], &[byRid]));
    if r.t() { return r; }
    let k: V = ledgerKeyOf(o);
    return js::arrays::find(sales, &|s: V, _: f64| -> bool { (s.t() && !(s.get(k::cancelled).t())) && js::same(position::ovKey(s), k) });
}) }

/* rowRoom reads a row by the rid an entry names: a tap with no entry of its own names the order's */
pub fn ridOwn(o: V) -> V { if ridFor(o).t() { js::objects::lit(&[k::at, k::payload], &[EMPTY, js::objects::lit(&[k::rid], &[ridFor(o)])]) } else { NULL } }

/* the rid a stage entry carries, so the drafter finds the row by rid first (findRow), as the fold does */
pub fn ridFor(o: V) -> V { if (o.t() && o.get(k::rid).is_text()) && js::regex::test(r"^[a-z]\d{1,6}$", "i", o.get(k::rid)) { o.get(k::rid) } else { NULL } }

/* A ROW'S NEW NAME IS NEVER ANOTHER ROW'S. An amendment, a close or an early
   handover's redate moves the key its row is named by (party, day, goods and delivery, book), and the book names one row a key: where the
   moved key is already another row's (live or ended, as Accept reads a twin), both rows stick, every later stage of both is refused and
   the tie-out names neither. The row that already carries `key`; null when the key does not move, or no other row carries it. */
pub fn keyClash(book: V, o: V, key: V) -> V { js::tidy(|| -> V {
    let own: V = ledgerKeyOf(o);
    if (!key.t() || !own.t()) || js::same(key, own) { return NULL; }
    /* item 3A (Fable's L6): the order's own row, named by its rid, is never its own twin */
    return js::or(js::arrays::find(js::or(js::and(book, || book.get(k::sales)), || js::arrays::new(0)), &|s: V, _: f64| -> bool { (s.t() && js::same(position::ovKey(s), key)) && !(o.get(k::rid).t() && js::same(s.get(k::rid), o.get(k::rid))) }), || NULL);
}) }

pub fn clashError(row: V, what: V) -> V {
    js::objects::lit(&[k::status, k::twin, k::error], &[V::num(409.0), TRUE, js::cat(&[s!("a sale of theirs on the book"), if row.get(k::rid).t() { js::cat(&[s!(", "), row.get(k::rid), s!(",")]) } else { EMPTY }, s!(" is on that day at that figure, and the book keeps one row of it a day: "), what])])
}

/* * The pending row an acknowledged order becomes: agreed, nothing paid, nothing moved. */
pub fn pendingEntry(order: V, code: V, now: V) -> V {
    let at: V = atOf(now);
    let date: V = dayOf(order, at);
    let delivery: f64 = js::n_or0(order.get(k::delivery));
    /* THE ROW TAKES THE GOODS AND THE CARRIAGE APART, and the KEY keeps them together.
         The site has always kept them apart (stmt/page.js prints "x for the goods and amount y delivery")
         and this is where they were folded back into one figure on the way to the book. The row now
         carries what the site sent; the order key is still what the customer agreed to pay, which is the
         two together, because that key is written onto a LIVE order and a key that moved would orphan
         every order in flight. */
    let goods: f64 = js::fix(order.get(k::total).n(), 2);
    let owed: f64 = js::fix(js::figure(js::add(order.get(k::total), V::num(delivery)), k::toFixed), 2);
    let friend: bool = !(!(order.get(k::forFriend).t()));
    let books: V = partyOnBook(order, code);
    /* the general location the customer typed stays on the site, on his card: a note reaches the
         committed book, and free text a customer typed is the one thing here that could carry a street */
    let note: V = js::cat(&[s!("Ordered on the statements site, order "), order.get(k::id), s!(", acknowledged"), if friend { js::cat(&[s!(", on behalf of a friend"), if order.get(k::buyer).t() { js::cat(&[s!(", their customer "), order.get(k::buyer)]) } else { EMPTY }]) } else { EMPTY }, if order.get(k::mode).is(s!("deliver")) { s!(", to be delivered") } else { s!(", to collect") }, if delivery > 0.0 { js::cat(&[s!(", delivery "), V::num(delivery)]) } else { EMPTY }, if (order.get(k::asked).is_num() && (order.get(k::asked).n() > 0.004)) && (js::abs(order.get(k::asked).n() - goods) > 0.004) { js::cat(&[s!(", priced at "), V::num(goods), s!(" on this order, placed at "), order.get(k::asked)]) } else { EMPTY }, if js::regex::test(r"^[0-9]{4}-[0-9]{2}-[0-9]{2}$", "", js::or(order.get(k::wantBy), || EMPTY)) { js::cat(&[s!(", wanted by "), order.get(k::wantBy)]) } else { EMPTY }, s!(". Nothing paid and nothing handed over yet.")]);
    let raw: V = js::cat(&[s!("SELL "), books, s!(" "), order.get(k::qty), s!(" "), js::or(order.get(k::product), || s!("salt")), s!(" "), V::num(owed), s!(", nothing paid, nothing moved (order "), order.get(k::id), s!(")")]);
    return js::objects::lit(&[k::at, k::r#type, k::party, k::qty, k::total, k::status, k::raw, k::orderKey, k::payload], &[js::dates::to_iso(at), s!("SELL"), books, order.get(k::qty), V::num(goods), s!("Pending"), raw, orderKeyFor(books, date, V::num(goods), js::or(order.get(k::product), || s!("salt")), V::num(delivery)), js::objects::lit(&[k::mode, k::product, k::direction, k::party, k::newId, k::date, k::qty, k::total, k::delivery, k::cash, k::kg, k::assoc, k::stream, k::downstream, k::kind, k::orderCode, k::linkTo, k::note, k::handover, k::second], &[s!("new"), js::or(order.get(k::product), || s!("salt")), s!("SELL"), code, NULL, date, order.get(k::qty), V::num(goods), V::num(delivery), V::num(0.0), V::num(0.0), if friend { code } else { NULL }, if friend { s!("R2") } else { NULL }, if friend && order.get(k::buyer).t() { order.get(k::buyer) } else { NULL }, NULL, NULL, NULL, note, NULL, NULL])]);
}

/* * What a customer paid, as a Fulfilment against the row the acknowledgement made. `cash`: money he took at the
 *  handover and recorded on the card (S11 11.8, 11.12), the one payment the site did not hear first: the desk's own
 *  entry, said as his and marked `by: "desk"`, so the desk never reads it as a payment of theirs waiting on him. */
pub fn payEntry(order: V, code: V, amount: f64, now: V, cash: V) -> V {
    let at: V = atOf(now);
    let date: V = dayOf(order, at);
    let rm: f64 = js::fix(amount, 2);
    let books: V = partyOnBook(order, code);
    let method: V = if cash.t() { s!("cash at the counter") } else { if order.get(k::method).t() { js::cat(&[order.get(k::method), if order.get(k::account).t() { js::cat(&[s!(" via "), order.get(k::account)]) } else { EMPTY }]) } else { s!("not stated") } };
    return js::objects::lit(&[k::at, k::r#type, k::party, k::qty, k::total, k::status, k::by, k::raw, k::payload], &[js::dates::to_iso(at), s!("SELL"), books, V::num(0.0), V::num(rm), s!("Payment"), if cash.t() { s!("desk") } else { s!("customer") }, js::cat(&[s!("Payment of "), V::num(rm), s!(" on "), books, s!(", order "), order.get(k::id), s!(", by "), method]), js::objects::lit(&[k::mode, k::kind, k::direction, k::party, k::rid, k::orderKey, k::orderCode, k::linkTo, k::assoc, k::downstream, k::date, k::qty, k::total, k::cash, k::kg, k::note], &[s!("amend"), s!("Fulfilment"), s!("SELL"), books, ridFor(order), ledgerKeyOf(order), NULL, NULL, NULL, NULL, date, V::num(0.0), V::num(0.0), V::num(rm), V::num(0.0), js::cat(&[if cash.t() { js::cat(&[s!("Cash received at the handover, recorded on the desk, order "), order.get(k::id)]) } else { js::cat(&[s!("Paid on the statements site, order "), order.get(k::id), s!(", by "), method]) }, s!(".")])])]);
}

/* * S6 6.5: a claim's own Fulfilment, flagged as a claim for his check and stamped with the claim's moment, the one
 *  builder for the reconcile that queues it and the Received that answers it before it is queued. */
pub fn claimEntry(order: V, p: V) -> V {
    let e: V = payEntry(js::objects::merge(&[order, js::objects::lit(&[k::method, k::account], &[js::or(p.get(k::method), || NULL), js::or(p.get(k::account), || NULL)])]), order.get(k::code), p.get(k::amount).n(), js::dates::from(p.get(k::at)), UNDEF);
    js::objects::set(e, k::orderId, order.get(k::id));
    js::objects::set(e, k::claim, TRUE);
    js::objects::set(e, k::claimOf, p.get(k::at));
    return e;
}

/* * What was handed over, as a Correction: the running total, the day, and who moved it. */
pub fn handoverEntry(order: V, code: V, units: f64, now: V) -> V { js::tidy_page!({
    let at: V = atOf(now);
    /* the day HE typed it on the site: movedOn is that moment's Kuala Lumpur day, so the Correction
         and the order agree even when this runs after midnight; a record from before movedOn falls back */
    let date: V = js::or(order.get(k::movedOn), || klDate(at));
    let moved: f64 = js::fix(units, 2);
    let books: V = partyOnBook(order, code);
    let how: V = if order.get(k::mode).is(s!("deliver")) { s!("delivered") } else { s!("collected") };
    let was: V = if moved > 0.0 { redateFrom(order, date) } else { EMPTY };
    return js::objects::assign_all(js::objects::lit(&[k::at, k::r#type, k::party, k::qty, k::total, k::status, k::raw, k::payload], &[js::dates::to_iso(at), s!("SELL"), books, V::num(moved), V::num(0.0), s!("Handover"), js::cat(&[V::num(moved), s!(" unit "), how, s!(" to "), books, s!(", order "), order.get(k::id), s!(", on "), date]), js::objects::lit(&[k::mode, k::kind, k::direction, k::party, k::rid, k::orderKey, k::orderCode, k::linkTo, k::assoc, k::downstream, k::date, k::qty, k::total, k::cash, k::kg, k::fields, k::note], &[s!("amend"), s!("Correction"), s!("SELL"), books, ridFor(order), ledgerKeyOf(order), NULL, NULL, NULL, NULL, date, V::num(0.0), V::num(0.0), V::num(0.0), V::num(0.0), js::objects::assign_all(js::objects::lit(&[k::deliveredQty, k::deliveredOn, k::handover], &[V::num(moved), date, how]), &[if was.t() { js::objects::lit(&[k::date], &[date]) } else { js::objects::new(0) }]), js::cat(&[V::num(moved), s!(" unit "), how, s!(" for order "), order.get(k::id), redateWords(was, date), s!(".")])])]), &[if was.t() { js::objects::lit(&[k::redate], &[TRUE]) } else { js::objects::new(0) }]);
}) }

/* The first later handover moves a wanted-day order from its acknowledgement's date. */
pub fn redateFrom(order: V, date: V) -> V { js::tidy(|| -> V {
    if !order.t() || !(js::regex::test(r"^[0-9]{4}-[0-9]{2}-[0-9]{2}$", "", js::or(order.get(k::wantBy), || EMPTY))) { return EMPTY; }
    if js::or(order.get(k::queued), || js::objects::new(0)).get(k::moved).n() > 0.0 { return EMPTY; }
    let rowOn: V = js::or(js::nth(js::text::split(js::or(order.get(k::ledgerKey), || EMPTY).text(), s!("|")), 1.0), || EMPTY);
    let h: V = js::or(order.get(k::history), || js::arrays::new(0));
    let mut ack: V = NULL;
    {
        let mut i: f64 = h.get(k::length).n() - 1.0;
        while (i >= 0.0) && !ack.t() {
            js::host::turn();
            if ((js::nth(h, i).t() && js::nth(h, i).get(k::status).is(s!("acknowledged"))) && js::nth(h, i).get(k::by).is(s!("desk"))) && !(js::nth(h, i).get(k::note).t()) { ack = js::nth(h, i).get(k::at); }
            i = i - 1.0;
        }
    }
    if (!ack.t() || js::date_parse(ack).is_nan()) || !js::same(rowOn, klDate(js::dates::from(ack))) { return EMPTY; }
    return if js::regex::test(r"^[0-9]{4}-[0-9]{2}-[0-9]{2}$", "", js::or(date, || EMPTY)) && js::gt(date, rowOn) { rowOn } else { EMPTY };
}) }

pub fn redateWords(was: V, date: V) -> V { if was.t() { js::cat(&[s!(", its first handover, so the row moves from "), was, s!(" to "), date]) } else { EMPTY } }

pub fn keyAfter(order: V, e: V) -> V {
    if e.get(k::status).is(s!("Close")) || e.get(k::redate).t() { closedKey(order, if e.get(k::redate).t() { e.get(k::payload).get(k::fields).get(k::date) } else { UNDEF }) } else { ledgerKeyOf(order) }
}

/* * S11 11.9: an order closed at what was handed over, as a Correction restating the row: its size and the
 *  goods' total at what went, what was handed over and when. The cost follows the size in the fold. */
pub fn closeEntry(order: V, code: V, now: V) -> V { js::tidy_page!({
    let at: V = atOf(now);
    let date: V = js::or(order.get(k::movedOn), || klDate(at));
    let books: V = partyOnBook(order, code);
    let how: V = if order.get(k::mode).is(s!("deliver")) { s!("delivered") } else { s!("collected") };
    let qty: f64 = js::fix(order.get(k::qty).n(), 3);
    let goods: f64 = js::fix(order.get(k::total).n(), 2);
    let was: V = js::or(js::and(order.get(k::closed), || order.get(k::closed).get(k::qty)), || V::num(qty));
    let from: V = if order.get(k::moved).n() > 0.0 { redateFrom(order, date) } else { EMPTY };
    return js::objects::assign_all(js::objects::lit(&[k::at, k::r#type, k::party, k::qty, k::total, k::status, k::raw, k::payload], &[js::dates::to_iso(at), s!("SELL"), books, V::num(qty), V::num(goods), s!("Close"), js::cat(&[s!("Closed at "), V::num(qty), s!(" unit "), how, s!(" to "), books, s!(" for "), V::num(goods), s!(", order "), order.get(k::id), s!(", of "), was, s!(" ordered")]), js::objects::lit(&[k::mode, k::kind, k::direction, k::party, k::rid, k::orderKey, k::orderCode, k::linkTo, k::assoc, k::downstream, k::date, k::qty, k::total, k::cash, k::kg, k::fields, k::note], &[s!("amend"), s!("Correction"), s!("SELL"), books, ridFor(order), ledgerKeyOf(order), NULL, NULL, NULL, NULL, date, V::num(0.0), V::num(0.0), V::num(0.0), V::num(0.0), js::objects::assign_all(js::objects::lit(&[k::qty, k::total, k::deliveredQty, k::deliveredOn, k::handover], &[V::num(qty), V::num(goods), V::num(js::fix(js::or0(order.get(k::moved).n()), 3)), date, how]), &[if from.t() { js::objects::lit(&[k::date], &[date]) } else { js::objects::new(0) }]), js::cat(&[s!("Closed at "), V::num(qty), s!(" unit "), how, s!(" for order "), order.get(k::id), s!(", of the "), was, s!(" ordered"), redateWords(from, date), s!(".")])])]), &[if from.t() { js::objects::lit(&[k::redate], &[TRUE]) } else { js::objects::new(0) }]);
}) }

/* THE ROW'S NAME MOVES WITH ITS TOTAL: the engine's ovKey of the row as the close leaves it, the party and the
   day kept from the key the acknowledgement wrote. Later stages then wait for the close to fold, as a first
   stage waits for its pending row, and the return leg finds the row by the name it will carry. */
/* V4a: and the product the order carries, so a close keeps a row's tail. `date` is a day a stage restates in place of
   the key's own: Step 2's early handover redates the row, and its key moves here as a close's does. */
pub fn closedKey(order: V, date: V) -> V {
    let t_6 = js::text::split(js::or(order.get(k::ledgerKey), || EMPTY).text(), s!("|"));
    let party: V = js::item(t_6, 0);
    let was: V = js::item(t_6, 1);
    return position::ovKey(js::objects::lit(&[k::customer, k::date, k::total, k::delivery, k::product], &[party, js::or(date, || was), V::num(js::fix(order.get(k::total).n(), 2)), V::num(js::or0(order.get(k::delivery).n())), order.get(k::product)]));
}

/* * Either side withdrew it: the row is cancelled, and the fold raises any refund itself. */
pub fn cancelEntry(order: V, code: V, why: V, now: V) -> V {
    let at: V = atOf(now);
    let date: V = klDate(at);
    let books: V = partyOnBook(order, code);
    return js::objects::lit(&[k::at, k::r#type, k::party, k::qty, k::total, k::status, k::raw, k::payload], &[js::dates::to_iso(at), s!("SELL"), books, V::num(0.0), V::num(0.0), s!("Cancellation"), js::cat(&[s!("Cancellation on "), books, s!(", order "), order.get(k::id), s!(", recorded "), date]), js::objects::lit(&[k::mode, k::kind, k::direction, k::party, k::rid, k::orderKey, k::orderCode, k::linkTo, k::assoc, k::downstream, k::date, k::qty, k::total, k::cash, k::kg, k::note], &[s!("amend"), s!("Cancellation"), s!("SELL"), books, ridFor(order), ledgerKeyOf(order), NULL, NULL, NULL, NULL, date, V::num(0.0), V::num(0.0), V::num(0.0), V::num(0.0), js::cat(&[s!("Withdrawn on the statements site by "), if why.is(s!("desk")) { s!("the desk") } else { s!("the customer") }, s!(", order "), order.get(k::id), s!(".")])])]);
}

/* ---- THE STAGE'S OWN MOMENT -----------------------------------------------------
 * A draft's id IS the entry's `at`, so entries stamped with one pass's clock collapse to ONE draft in the drafter's byAt map,
 * and a row is never made. An entry is stamped with the moment its stage
 * happened on the site instead: the acknowledgement's history event, the last payment, the handover
 * (movedAt), the withdrawal. Two stages are two moments, so two ids; a stage queued again after a
 * failed mark lands on the same id, which the drafter's INSERT OR IGNORE collapses; and the pending
 * row is dated the day he agreed it rather than the day the cron noticed (acknowledged at 23:59 and
 * reconciled at 00:00 it would be dated tomorrow, inside its own key). Where a record carries
 * no movedAt, the handover's own history note stands in, and the pass's clock is the last resort. */
pub fn stageAt(order: V, job: V, now: V) -> V { js::tidy(|| -> V {
    let h: V = js::or(js::and(order, || order.get(k::history)), || js::arrays::new(0));
    let last = move |test: &dyn Fn(V) -> bool| -> V {
        {
            let mut i: f64 = h.get(k::length).n() - 1.0;
            while i >= 0.0 {
                js::host::turn();
                if js::nth(h, i).t() && test(js::nth(h, i)) { return js::nth(h, i).get(k::at); }
                i = i - 1.0;
            }
        }
        return NULL;
    };
    let mut at: V = NULL;
    if job.is(s!("ack")) { at = last(&|x: V| -> bool { x.get(k::status).is(s!("acknowledged")) && x.get(k::by).is(s!("desk")) }); } else if job.is(s!("pay")) {
        let p: V = js::arrays::filter(js::or(js::and(order, || order.get(k::payments)), || js::arrays::new(0)), &|x: V, _: f64| -> bool { x.t() && !(x.get(k::claim).t()) });
        at = if js::t(js::arrays::length(p)) { js::nth(p, js::arrays::length(p) - 1.0).get(k::at) } else { NULL };
    } else if job.is(s!("move")) {
        at = js::or(js::and(order, || order.get(k::movedAt)), || last(&|x: V| -> bool {
            js::region_page!();
            x.get(k::by).is(s!("desk")) && js::regex::test(r" unit (delivered|collected)$", "", js::or(x.get(k::note), || EMPTY).text())
        }));
    } else if job.is(s!("cancel")) { at = last(&|x: V| -> bool { x.get(k::status).is(s!("cancelled")) || x.get(k::status).is(s!("declined")) }); } else if job.is(s!("close")) { at = js::or(js::and(js::and(order, || order.get(k::closed)), || order.get(k::closed).get(k::at)), || NULL); }
    let d: V = if at.t() { js::dates::from(at) } else { NULL };
    return if d.t() && !(js::dates::get_time(d).is_nan()) { d } else { atOf(now) };
}) }

/* ---- ACCEPT: THE PENDING ROW AT THE GOODS HE SET, AND THE ONE LINE NO PRICE GOES UNDER (rule 5) ---------------------------
   The order as it is agreed: the charge the site decides (typed for a delivery, nought for a collection) and, when he sets a
   price on this one order, the goods at it with what they placed it at kept beside it as `asked`. The entry, its key and its
   note are all built on the agreed order, so the row, its key and the digest are drafted on what he set. */
/* plan version 3: AN EQUAL ORDER ROWED TODAY. Two tests, as the book has them. A row is NAMED by its key: party, day,
   goods and delivery together, and book (the engine's ovKey, no size and no order in it), and a key naming two rows sticks every later stage of
   both (findRow refuses it, a payment by key lands on the first): so another order whose row would carry this one's key is refused at the
   preview, and so at Accept, with the way on (refuse it, say why). The fold's REPLAY test is party, book, day, size and goods (the
   delivery not in it): an order equal to another there but keyed apart (another delivery charge) is two rows that never stick, and is marked
   `second` so the fold takes it. Both read ANOTHER order of the SAME ACCOUNT AND ROW (findOrder hands over every order on the site; for a friend
   books to the associate's -R bucket, another party): `twinCandidates` names them, and the desk finds each one's pending row (queued, or waiting
   under Approve after a yes of his) and the day that row is dated (src/orders.js previewAck), so `siteTwins` reads rows as `{order, day}`. */
pub fn twinCandidates(agreed: V, others: V) -> V { js::tidy(|| -> V {
    /* Fable's re-check: only an order whose own figures could be a twin is a candidate, so the desk reads D1 for those alone, normally none */
    let d: f64 = js::fix(js::or0(agreed.get(k::delivery).n()), 2);
    let g: f64 = js::fix(js::or0(agreed.get(k::total).n()), 2);
    let may = move |x: V| -> bool {
        let xg: f64 = js::fix(js::or0(x.get(k::total).n()), 2);
        let xd: f64 = js::fix(js::or0(x.get(k::delivery).n()), 2);
        return (js::abs((xg + xd) - (g + d)) < 0.005) || ((x.get(k::qty).n() == agreed.get(k::qty).n()) && (js::abs(xg - g) < 0.005));
    };
    return js::arrays::filter(js::or(others, || js::arrays::new(0)), &|x: V, _: f64| -> bool {
        ((((x.t() && !js::same(x.get(k::id), agreed.get(k::id))) && js::same(x.get(k::u), agreed.get(k::u))) && (!(!(x.get(k::forFriend).t())) == !(!(agreed.get(k::forFriend).t())))) && js::same(js::or(x.get(k::product), || s!("salt")), js::or(agreed.get(k::product), || s!("salt")))) && may(x)
    });
}) }

pub fn siteTwins(agreed: V, rows: V, today: V) -> V { js::tidy(|| -> V {
    let d: f64 = js::fix(js::or0(agreed.get(k::delivery).n()), 2);
    let g: f64 = js::fix(js::or0(agreed.get(k::total).n()), 2);
    let out: V = js::objects::lit(&[k::key, k::fold], &[js::arrays::new(0), js::arrays::new(0)]);
    'c8: for r in js::arrays::Iter::of(js::or(rows, || js::arrays::new(0))) {
        let x: V = js::and(r, || r.get(k::order));
        if !x.t() || !js::same(r.get(k::day), today) { continue 'c8; }
        let xg: f64 = js::fix(js::or0(x.get(k::total).n()), 2);
        let xd: f64 = js::fix(js::or0(x.get(k::delivery).n()), 2);
        if js::abs((xg + xd) - (g + d)) < 0.005 { js::arrays::push_to(out.get(k::key), x); } else if (x.get(k::qty).n() == agreed.get(k::qty).n()) && (js::abs(xg - g) < 0.005) { js::arrays::push_to(out.get(k::fold), x); }
    }
    return out;
}) }

pub fn acceptEntry(o: V, code: V, delivery: V, price: V, now: V) -> V {
    let agreed: V = js::objects::merge(&[o, js::objects::lit(&[k::delivery], &[if o.get(k::mode).is(s!("deliver")) { js::or(delivery, || V::num(0.0)) } else { V::num(0.0) }]), if !price.nil() { js::objects::lit(&[k::total, k::asked], &[price, V::num(js::fix(o.get(k::total).n(), 2))]) } else { js::objects::new(0) }]);
    let entry: V = pendingEntry(agreed, code, now);
    js::objects::set(entry, k::orderId, o.get(k::id));
    return js::objects::lit(&[k::agreed, k::entry], &[agreed, entry]);
}

/* HIS ACCEPT SPENDS THEIR CREDIT. The order keeps its true price, the Floor, the Set
   Price and their % untouched, and up to what it comes to, goods and delivery together, the credit is booked on its pending row as cash already
   paid (`cash`, with `credit` saying how much of it is credit), the way s190 and s191's set-off was booked by hand; the fold closes the refunds
   it spends (the engine's setOffCredit). The caller reads the figure (src/credit.js creditFor) and gives none on an order for a friend. */
pub fn withCredit(entry: V, credit: f64) -> V {
    let p: V = js::and(entry, || entry.get(k::payload));
    let c: f64 = js::fix(js::or0(credit), 2);
    if !p.t() || !(c > 0.004) { return entry; }
    let r#use: f64 = js::fix(js::min(c, js::or0(p.get(k::total).n()) + js::or0(p.get(k::delivery).n())), 2);
    if !(r#use > 0.004) { return entry; }
    js::objects::set(p, k::cash, V::num(r#use));
    js::objects::set(p, k::credit, V::num(r#use));
    js::objects::set(p, k::note, js::cat(&[js::regex::replace(r"\. Nothing paid and nothing handed over yet\.$", "", js::or(p.get(k::note), || EMPTY).text(), EMPTY), s!(". "), V::num(r#use), s!(" of it paid by their credit, the refunds of theirs the fold closes; nothing handed over yet.")]));
    js::objects::set(entry, k::raw, js::regex::replace_text(js::or(entry.get(k::raw), || EMPTY).text(), s!(", nothing paid, nothing moved"), js::cat(&[s!(", "), V::num(r#use), s!(" paid by their credit, nothing moved")])));
    return entry;
}

/* what the row says the order paid, less the credit the order carries apart from `paid`: the return leg, a settled order's restatement
   and the tie-out read it, so the credit is never told to the order as a payment of theirs */
pub fn rowPaidFor(o: V, row: V) -> f64 {
    let _r = js::Region::new();
    js::fix(js::max(0.0, position::txPaid(row).n() - js::or0(js::n_and(o, || o.get(k::credit).n()))), 2)
}

/* never under the floor at this size: the one line no price he sets goes under (rule 5). A price is set only against the
   floor AT this size: none known, or only a carded size below it (an older snapshot), and no price can be set on it. `fl` is
   the drafter's floorFor answer, or its heldFor answer (a partner's own figure is held to his partner price at every size,
   `held` "partner", and the words name it, the refusal's `floor` staying the Floor itself and his figure `held` beside it;
   and a partner's order for a friend to the middle price, `held` "friend", "their friend price", oneoff.mjs's heldWords);
   null when no price is set, or the price holds. */
pub fn floorRefusal(price: V, fl: V, qty: V) -> V {
    if !price.nil() && (!fl.t() || !(fl.get(k::exact).t())) {
        return js::objects::lit(&[k::ok, k::status, k::underFloor, k::floor, k::error], &[FALSE, V::num(409.0), TRUE, if fl.t() { js::objects::lit(&[k::rm, k::at, k::exact], &[fl.get(k::floor), fl.get(k::at), FALSE]) } else { NULL }, js::cat(&[s!("no floor is known at "), qty, s!(" unit, so no price can be set on it: accept it at theirs")])]);
    }
    if !price.nil() && (price.n() < (fl.get(k::floor).n() - 0.005)) {
        let r: V = js::objects::assign_all(js::objects::lit(&[k::ok, k::status, k::underFloor, k::floor, k::error], &[FALSE, V::num(409.0), TRUE, js::objects::lit(&[k::rm, k::at, k::exact], &[fl.get(k::floor), fl.get(k::at), fl.get(k::exact)]), js::cat(&[rm(price), s!(" is under "), js::or(oneoff::heldWords(fl.get(k::held)), || s!("the floor")), s!(" of "), rm(fl.get(k::floor)), s!(" at "), qty, s!(" unit, so it cannot be set")])]), &[if oneoff::heldWords(fl.get(k::held)).t() { js::objects::lit(&[k::floor, k::held], &[js::objects::lit(&[k::rm, k::at, k::exact], &[if !fl.get(k::trueFloor).nil() { fl.get(k::trueFloor) } else { fl.get(k::floor) }, fl.get(k::at), fl.get(k::exact)]), js::objects::lit(&[k::rm, k::mark, k::under], &[fl.get(k::floor), fl.get(k::held), TRUE])]) } else { js::objects::new(0) }]);
        /* Fable's re-check: `underFloor` rides only on a refusal under the Floor itself, never on one under his partner or friend price and over the Floor */
        if oneoff::heldWords(fl.get(k::held)).t() && !(price.n() < ((if !fl.get(k::trueFloor).nil() { fl.get(k::trueFloor).n() } else { fl.get(k::floor).n() }) - 0.005)) { js::drop_key(r, k::underFloor); }
        return r;
    }
    return NULL;
}

/* ---- THE BOOK A STAGE'S ENTRY IS DRAFTED AGAINST --------------------------------------------------------------------------
   Not on the book yet, the pending row as it was drafted is what will land, and an early handover's redate stands in the
   row it moves. `rd` is the redate entry's draft ({entry, status}) or null and `ackRow` the pending row's draft ({row, status})
   or null, both read by the caller (ackRowWanted says whether the second is needed). Returns { ok, against, waits } or the
   refusal. The book is never changed. */
pub fn NO_ROW(r: V, imported: V) -> V {
    if imported.t() { js::objects::lit(&[k::ok, k::status, k::error], &[FALSE, V::num(409.0), s!("an older sale's order changes on the book, not here")]) } else { js::objects::lit(&[k::ok, k::status, k::error], &[FALSE, V::num(409.0), js::cat(&[s!("its pending row "), if r.t() { s!("was rejected") } else { s!("is not drafted yet") }, s!(", so there is no row for this to amend")])]) }
}

/* A ROW IS ON THE BOOK WHEN THE BOOK'S SALES HOLD IT, not only
   when the OPEN snapshot lists it. OPEN is derived (the Desk's open rows at the Book's derived revision): it lags a row the tap booked into the
   Book at once, and it never lists a row paid and handed over in full. Read alone, it would draft a stage against the book with its Accept row
   added a second time, and the drafter refuses the twin. A live sale under the key is the row; a cancelled one is not. */
pub fn keyOnBook(book: V, key: V) -> bool {
    let _r = js::Region::new();
    if !key.t() { return false; }
    let open: V = js::or(js::and(js::and(js::and(book, || book.get(k::state)), || book.get(k::state).get(k::OPEN)), || book.get(k::state).get(k::OPEN).get(k::byKey)), || js::objects::new(0));
    return !(!(js::at(open, key).t())) || js::arrays::some(js::or(js::and(book, || book.get(k::sales)), || js::arrays::new(0)), &|s: V, _: f64| -> bool { (s.t() && !(s.get(k::cancelled).t())) && js::same(position::ovKey(s), key) });
}

/* whether a stage's preview reads the order's early-handover redate: only while its row is not on the book under the stage's key (Fable's re-check:
   a redate already booked, read again, rebuilt the redated row beside itself and the drafter refused the twin) */
pub fn redateWanted(book: V, entry: V, o: V) -> bool { !(keyOnBook(book, entry.get(k::payload).get(k::orderKey))) && !(!((o.t() && o.get(k::queued).t()) && o.get(k::queued).get(k::redate).t())) }

pub fn ackRowWanted(book: V, entry: V, rd: V) -> bool {
    let _r = js::Region::new();
    if rd.t() && !rd.get(k::status).is(s!("rejected")) { !(keyOnBook(book, js::json::parse(rd.get(k::entry)).get(k::payload).get(k::orderKey))) } else { !(keyOnBook(book, entry.get(k::payload).get(k::orderKey))) }
}

pub fn stageAgainst(book: V, entry: V, rd: V, ackRow: V, imported: V) -> V { js::tidy(|| -> V {
    if rd.t() && !rd.get(k::status).is(s!("rejected")) {
        let re: V = js::json::parse(rd.get(k::entry));
        let was: V = re.get(k::payload).get(k::orderKey);
        let day: V = re.get(k::payload).get(k::fields).get(k::date);
        let mut base: V = book;
        if !keyOnBook(book, was) {
            if !ackRow.t() || ackRow.get(k::status).is(s!("rejected")) { return NO_ROW(ackRow, imported); }
            base = held::withPending(book, js::json::parse(ackRow.get(k::row)));
        }
        let row: V = js::arrays::find(js::or(base.get(k::sales), || js::arrays::new(0)), &|s: V, _: f64| -> bool { js::same(position::ovKey(s), was) });
        if !row.t() {
            return js::objects::lit(&[k::ok, k::status, k::error], &[FALSE, V::num(409.0), s!("the row its first handover redates is not on the book, so there is no row for this to amend")]);
        }
        let sales: V = js::arrays::filter(base.get(k::sales), &|s: V, _: f64| -> bool { !js::same(s, row) });
        let st: V = js::objects::merge(&[js::or(base.get(k::state), || js::objects::new(0))]);
        let op: V = js::objects::merge(&[js::or(st.get(k::OPEN), || js::objects::new(0))]);
        js::objects::set(op, k::byKey, js::objects::merge(&[js::or(op.get(k::byKey), || js::objects::new(0))]));
        js::drop_key(op.get(k::byKey), js::key_of(was));
        js::objects::set(st, k::OPEN, op);
        return js::objects::lit(&[k::ok, k::waits, k::against], &[TRUE, TRUE, held::withPending(js::objects::merge(&[base, js::objects::lit(&[k::sales, k::state], &[sales, st])]), js::objects::merge(&[row, js::objects::lit(&[k::date], &[day])]))]);
    }
    if !(keyOnBook(book, entry.get(k::payload).get(k::orderKey))) {
        if !ackRow.t() || ackRow.get(k::status).is(s!("rejected")) { return NO_ROW(ackRow, imported); }
        return js::objects::lit(&[k::ok, k::waits, k::against], &[TRUE, TRUE, held::withPending(book, js::json::parse(ackRow.get(k::row)))]);
    }
    return js::objects::lit(&[k::ok, k::waits, k::against], &[TRUE, FALSE, book]);
}) }

/* ---- THE ENTRY A JOB OF THE RECONCILE MAKES, stamped with its stage's own moment (stageAt) -------------------------------
   `told` is the payment a pay job carries; null for a job this does not make. WHO ENDED IT is read off the event that ended
   it: a cancellation of his own was noted in the committed row as the customer's. */
pub fn jobEntry(job: V, order: V, code: V, told: f64, now: V) -> V { js::tidy(|| -> V {
    if job.is(s!("ack")) { return pendingEntry(order, code, stageAt(order, job, now)); }
    if job.is(s!("pay")) { return payEntry(order, code, told, stageAt(order, job, now), UNDEF); }
    if job.is(s!("move")) { return handoverEntry(order, code, js::or0(order.get(k::moved).n()), stageAt(order, job, now)); }
    if job.is(s!("close")) { return closeEntry(order, code, stageAt(order, job, now)); }
    if job.is(s!("cancel")) {
        let ended: V = js::arrays::find(js::arrays::reverse(js::arrays::listed(js::or(order.get(k::history), || js::arrays::new(0)))), &|x: V, _: f64| -> bool { x.t() && (x.get(k::status).is(s!("cancelled")) || x.get(k::status).is(s!("declined"))) });
        return cancelEntry(order, code, if ended.t() && ended.get(k::by).is(s!("desk")) { s!("desk") } else { s!("customer") }, stageAt(order, job, now));
    }
    return NULL;
}) }

/* a move he rejected, offered again: the same entry under a fresh moment, its key in the shape the row key has now (V4a) */
pub fn againEntry(rejected: V, o: V, at: V) -> V {
    let entry: V = js::objects::merge(&[rejected, js::objects::lit(&[k::at], &[js::dates::to_iso(at)])]);
    if entry.get(k::payload).t() && entry.get(k::payload).get(k::orderKey).t() {
        js::objects::set(entry, k::payload, js::objects::merge(&[entry.get(k::payload), js::objects::lit(&[k::orderKey], &[position::ovRekey(entry.get(k::payload).get(k::orderKey), o.get(k::product))])]));
    }
    return entry;
}

/* A CLOSE OR REDATE HE REJECTS NEVER LANDS, so the row keeps the name it had: the key the order is given back, or null */
pub fn keyGivenBack(entry: V, o: V) -> V {
    if ((entry.get(k::status).is(s!("Close")) || entry.get(k::redate).t()) && entry.get(k::payload).t()) && entry.get(k::payload).get(k::orderKey).t() { position::ovRekey(entry.get(k::payload).get(k::orderKey), o.get(k::product)) } else { NULL }
}

/* ---- THE TAPS: what each queues, from the order and what the caller read ------------------------------------------------
   Each answers as stageTap's build does: { error, status } | { again: stage } | { entry, site, shown, ... }. None reads a store. */
/* * Collected or Delivered: the running total handed over, or a close at what was. `rej` is the newest rejected move, if any. */
pub fn handoverTap(o: V, body: V, at: V, rej: V, book: V) -> V { js::tidy_page!({
    let qty: V = js::and(body, || body.get(k::qty));
    if ((!qty.is_num() || !js::finite(qty)) || (qty.n() < 0.0)) || (qty.n() > (o.get(k::qty).n() + 0.004)) { return js::objects::lit(&[k::error], &[js::cat(&[s!("the units handed over have to be a figure from zero to the "), o.get(k::qty), s!(" ordered")])]); }
    /* S11 11.9: CLOSE AT WHAT WAS HANDED OVER is a close only under the size, as the site decides it; its row is the
         one Correction restating size and total (closeEntry), so that is the row his yes is the digest of, and a close
         at what is already out is a tap of its own, never "that is what the order already says" */
    let closing: bool = (body.get(k::close) == TRUE) && (qty.n() < (o.get(k::qty).n() - 0.004));
    if closing && !(qty.n() > 0.0) { return js::objects::lit(&[k::error], &[s!("nothing was handed over, so there is nothing to close at: cancel it instead")]); }
    if !closing && (js::abs(qty.n() - js::or0(o.get(k::moved).n())) < 0.0004) {
        if rej.t() && (js::abs(qty.n() - js::or0(js::or(rej.get(k::entry).get(k::payload).get(k::fields), || js::objects::new(0)).get(k::deliveredQty).n())) < 0.0004) { return js::objects::lit(&[k::again], &[s!("move")]); }
        return js::objects::lit(&[k::status, k::error], &[V::num(409.0), s!("that is what the order already says was handed over")]);
    }
    /* stamped as the site stamps it: the Kuala Lumpur day of the tap, the handover's own day */
    /* a close at what is already out moves nothing, so the handover keeps its own day; Cancel the rest restamped it */
    let still: V = if closing && (js::abs(qty.n() - js::or0(o.get(k::moved).n())) < 0.0004) { o.get(k::movedOn) } else { FALSE };
    let handed: V = js::objects::merge(&[o, js::objects::lit(&[k::movedOn, k::moved], &[if still.t() { o.get(k::movedOn) } else { dayOf(o, at) }, qty])]);
    let entry: V = if closing { closeEntry(js::objects::assign_all(handed, &[js::objects::lit(&[k::qty, k::total, k::closed], &[qty, V::num(position::closeGoods(o.get(k::total).n(), o.get(k::qty).n(), qty.n())), js::objects::lit(&[k::at, k::qty, k::total], &[js::dates::to_iso(at), o.get(k::qty), o.get(k::total)])])]), o.get(k::code), at) } else { handoverEntry(handed, o.get(k::code), qty.n(), at) };
    js::objects::set(entry, k::orderId, o.get(k::id));
    /* a close restates the goods and an early handover the day, so the row's name moves with either: never onto another row's (keyClash) */
    if book.t() && (closing || entry.get(k::redate).t()) {
        let twin: V = keyClash(book, o, keyAfter(handed, entry));
        if twin.t() {
            return clashError(twin, if closing { s!("record the handover without closing, or amend the order to another figure first") } else { s!("amend the order to another figure first") });
        }
    }
    let handover: V = js::objects::lit(&[k::units, k::mode], &[qty, o.get(k::mode)]);
    if body.t() && body.get(k::from).is_num() { js::objects::set(handover, k::from, body.get(k::from)); }
    if closing {
        js::objects::set(handover, k::close, TRUE);
        js::objects::set(handover, k::total, entry.get(k::total));
    }
    /* A CLOSE UNDER WHAT THEY HAVE PAID leaves money he holds that is theirs: the fold raises a customerRefunds row for the
         difference as its Correction lands (the engine's refundOnOverpay), so the tap files his yes like any close, and the
         answer and the drafter's flag say what opens */
    let over: f64 = if closing { js::fix((js::or0(o.get(k::paid).n()) + js::or0(o.get(k::credit).n())) - (entry.get(k::total).n() + js::or0(o.get(k::delivery).n())), 2) } else { 0.0 };
    let shown: V = js::objects::lit(&[k::units, k::how, k::close], &[qty, if o.get(k::mode).is(s!("deliver")) { s!("delivered") } else { s!("collected") }, V::bool(closing)]);
    if over > 0.004 { js::objects::set(shown, k::refund, V::num(over)); }
    return js::objects::assign_all(js::objects::lit(&[k::entry, k::site, k::shown], &[entry, js::objects::lit(&[k::handover], &[handover]), shown]), &[if over > 0.004 { js::objects::lit(&[k::refund], &[V::num(over)]) } else { js::objects::new(0) }]);
}) }

/* * Received: their payment, or a claim of theirs, in his bank. ctx: { queued: their pending Payment entries, shut: ids of claims
 *  filed not found, onRows: money on its way by row key, rej: the newest rejected payment, room: rowRoom's reader or null }. */
pub fn receivedTap(o: V, at: V, body: V, ctx: V) -> V { js::tidy(|| -> V {
    let t_9 = ctx;
    let queued: V = js::must(t_9, k::queued).get(k::queued);
    let shut: V = t_9.get(k::shut);
    let onRows: V = t_9.get(k::onRows);
    let rej: V = t_9.get(k::rej);
    let room: V = t_9.get(k::room);
    let b: V = js::funcs::call(js::funcs::new(Box::new(move |_: &[V]| -> V {
        let amount: V = js::and(body, || body.get(k::amount));
        if (!amount.is_num() || !js::finite(amount)) || (amount.n() <= 0.0) { return js::objects::lit(&[k::error], &[s!("say how much was received")]); }
        /* S6 6.5 (D7): A CLAIM OF THEIRS, named by its moment (the oldest waiting when the tap names none). His yes is to
               the claim's own entry, drafted or still to be, and the site hears it as one verdict: it becomes paid there */
        let waiting: V = js::arrays::filter(js::or(o.get(k::payments), || js::arrays::new(0)), &|p: V, _: f64| -> bool { p.t() && p.get(k::claim).is(s!("waiting")) });
        if js::t(js::arrays::length(waiting)) {
            let p: V = if body.get(k::claim).t() { js::arrays::find(waiting, &|x: V, _: f64| -> bool { js::same(x.get(k::at), body.get(k::claim)) }) } else { js::nth(waiting, 0.0) };
            if !p.t() { return js::objects::lit(&[k::status, k::error], &[V::num(409.0), s!("that claim of theirs is not waiting any more: look again")]); }
            if js::abs(p.get(k::amount).n() - amount.n()) > 0.004 {
                return js::objects::lit(&[k::status, k::error], &[V::num(409.0), js::cat(&[js::fixed(js::figure(p.get(k::amount), k::toFixed), 2), s!(" they say they sent is waiting to be received here, not "), js::fixed(js::figure(amount, k::toFixed), 2)])]);
            }
            if js::sets::has(js::on(shut, k::has), js::or(p.get(k::queued), || EMPTY)) || js::sets::has(js::on(shut, k::has), p.get(k::at)) { return js::objects::lit(&[k::status, k::error], &[V::num(409.0), s!("that claim was filed not found, and its row with it: it cannot be received now")]); }
            /* S6 fix: money sent against the account, booked on this order's row and not folded yet, may be this very money */
            let onRow: V = js::or(js::at(onRows, js::funcs::call(js::or(ctx.get(k::rowKey), || js::funcs::new(Box::new(move |a: &[V]| -> V { ledgerKeyOf(js::arg(a, 0)) }))), &[o])), || V::num(0.0));
            let due: f64 = js::fix(((o.get(k::total).n() + js::or0(o.get(k::delivery).n())) - js::or0(o.get(k::paid).n())) - js::or0(o.get(k::credit).n()), 2);
            if (onRow.n() > 0.004) && (p.get(k::amount).n() > ((due - onRow.n()) + 0.004)) {
                return js::objects::lit(&[k::status, k::error], &[V::num(409.0), js::cat(&[js::fixed(js::figure(onRow, k::toFixed), 2), s!(" sent against their account is booked on this order's row and not folded yet, so this claim would pay it twice: answer it once the fold lands")])]);
            }
            let site: V = js::objects::lit(&[k::verdict], &[js::objects::lit(&[k::kind, k::claim, k::amount], &[s!("received"), p.get(k::at), p.get(k::amount)])]);
            let shown: V = js::objects::lit(&[k::amount, k::claim], &[p.get(k::amount), p.get(k::at)]);
            let own: V = js::objects::merge(&[js::or(js::arrays::find(queued, &|e: V, _: f64| -> bool { js::same(e.get(k::at), p.get(k::queued)) }), || claimEntry(o, p))]);
            if p.get(k::queued).t() {
                js::objects::set(own, k::at, p.get(k::queued));
                return js::objects::lit(&[k::entry, k::pin, k::site, k::shown], &[own, p.get(k::queued), site, shown]);
            }
            return js::objects::lit(&[k::entry, k::site, k::shown], &[own, site, shown]);
        }
        let drafted: V = js::arrays::find(queued, &|e: V, _: f64| -> bool { (js::abs(e.get(k::payload).get(k::cash).n() - amount.n()) < 0.005) && !(e.get(k::claim).t()) });
        if drafted.t() {
            return js::objects::lit(&[k::entry, k::pin, k::shown], &[drafted, drafted.get(k::at), js::objects::lit(&[k::amount], &[V::num(drafted.get(k::payload).get(k::cash).n())])]);
        }
        /* a claim he received and not yet queued is told by its own entry, as the site's paidUntold reads it */
        let own: f64 = js::arrays::reduce_n(js::arrays::filter(js::or(o.get(k::payments), || js::arrays::new(0)), &|p: V, _: f64| -> bool { (p.t() && p.get(k::claim).is(s!("received"))) && !(p.get(k::queued).t()) }), &|n: f64, p: V, _: f64| -> f64 { n + js::or0(p.get(k::amount).n()) }, 0.0);
        let inc: f64 = js::fix((js::or0(o.get(k::paid).n()) - own) - js::or0(js::or(o.get(k::queued), || js::objects::new(0)).get(k::paid).n()), 2);
        if (!(inc > 0.004) && rej.t()) && (js::abs(rej.get(k::entry).get(k::payload).get(k::cash).n() - amount.n()) < 0.005) { return js::objects::lit(&[k::again], &[s!("pay")]); }
        if !(inc > 0.004) { return js::objects::lit(&[k::status, k::error], &[V::num(409.0), s!("nothing they recorded is waiting to be received here")]); }
        if js::abs(inc - amount.n()) > 0.004 {
            return js::objects::lit(&[k::status, k::error], &[V::num(409.0), js::cat(&[js::fixed(inc, 2), s!(" they recorded is waiting to be received, not "), js::fixed(js::figure(amount, k::toFixed), 2)])]);
        }
        /* the Fulfilment the reconcile will queue for it: the increment, stamped with their last payment */
        let entry: V = payEntry(o, o.get(k::code), inc, stageAt(o, s!("pay"), at), UNDEF);
        js::objects::set(entry, k::orderId, o.get(k::id));
        return js::objects::lit(&[k::entry, k::shown], &[entry, js::objects::lit(&[k::amount], &[V::num(inc)])]);
    })), &[]);
    /* whichever entry his yes answers, it answers to what the row can still take */
    return js::or(js::and(b.get(k::entry), || pastRoom(room, o, b.get(k::entry), s!("received"), V::bool(!(!(b.get(k::site).t()))), UNDEF)), || b);
}) }

/* * Cash received: cash taken at the counter. ctx: { rej: the newest rejected cash entry, room: rowRoom's reader or null }. */
/* * a cash offered again is measured on the order as it stood before it, since the site's paid already counts it */
pub fn againRoomOrder(o: V, rej: V, stage: V) -> V {
    return if stage.is(s!("cash")) { js::objects::merge(&[o, js::objects::lit(&[k::paid], &[V::num(js::fix(js::or0(o.get(k::paid).n()) - js::or0(js::or(js::and(js::and(rej, || rej.get(k::entry)), || rej.get(k::entry).get(k::payload)), || js::objects::new(0)).get(k::cash).n()), 2))])]) } else { o };
}

pub const OWED_MOVED: V = s!("what they owe moved since this cash was taken: nothing was recorded");

pub fn cashTap(o: V, at: V, body: V, ctx: V) -> V { js::tidy(|| -> V {
    let t_10 = ctx;
    let rej: V = js::must(t_10, k::rej).get(k::rej);
    let room: V = t_10.get(k::room);
    let amount: V = js::and(body, || body.get(k::amount));
    if (!amount.is_num() || !js::finite(amount)) || (amount.n() <= 0.0) { return js::objects::lit(&[k::error], &[s!("say how much cash was taken")]); }
    /* the order already counts that cash: raising it again would count it twice */
    if rej.t() && (js::abs(rej.get(k::entry).get(k::payload).get(k::cash).n() - amount.n()) < 0.005) { return js::objects::lit(&[k::again], &[s!("cash")]); }
    let due: f64 = js::fix((((o.get(k::total).n() + js::or0(o.get(k::delivery).n())) - js::or0(o.get(k::paid).n())) - js::or0(o.get(k::credit).n())) - js::or0(o.get(k::claimed).n()), 2);
    /* CASH PAST WHAT THE ORDER OWES IS TAKEN, goods plus delivery the measure, and the excess is the refund the fold raises
         (refundOnOverpay). Beside a claim of theirs, or on an order owing nothing, it is still refused: whether that money is the same is a judgement. */
    /* and his tap names what he saw owed. The same cash recorded from another device, or by staff, while an
         earlier tap of his was still not confirmed, moved what is owed, so the earlier one lands on nothing: here, and in the order book, which is asked last */
    if body.get(k::due).is_num() && ((js::or0(o.get(k::claimed).n()) > 0.004) || (js::abs(due - body.get(k::due).n()) >= 0.005)) { return js::objects::lit(&[k::status, k::code, k::error], &[V::num(409.0), s!("moved"), OWED_MOVED]); }
    if (amount.n() > (due + 0.004)) && ((js::or0(o.get(k::claimed).n()) > 0.004) || (due <= 0.004)) {
        return js::objects::lit(&[k::error], &[js::cat(&[s!("that is more than the "), js::fixed(due, 2), s!(" still owed on this order"), if js::or0(o.get(k::claimed).n()) > 0.004 { s!(" beside what they say they sent") } else { EMPTY }])]);
    }
    let over: f64 = if amount.n() > (due + 0.004) { js::fix(amount.n() - due, 2) } else { 0.0 };
    /* a payment of theirs not yet queued would be swallowed by the mark the cash moves (orderWork reads paid against it) */
    /* S6: a claim he received and not yet queued is told by its own entry, so it is left out, as the site's paidUntold leaves it */
    let own: f64 = js::arrays::reduce_n(js::arrays::filter(js::or(o.get(k::payments), || js::arrays::new(0)), &|p: V, _: f64| -> bool { (p.t() && p.get(k::claim).is(s!("received"))) && !(p.get(k::queued).t()) }), &|n: f64, p: V, _: f64| -> f64 { n + js::or0(p.get(k::amount).n()) }, 0.0);
    if (js::or0(o.get(k::paid).n()) - own) > (js::or0(js::or(o.get(k::queued), || js::objects::new(0)).get(k::paid).n()) + 0.004) { return js::objects::lit(&[k::status, k::error], &[V::num(409.0), s!("a payment they recorded is still waiting for its row: receive that first")]); }
    let entry: V = payEntry(o, o.get(k::code), amount.n(), at, TRUE);
    js::objects::set(entry, k::orderId, o.get(k::id));
    js::objects::set(entry, k::counter, TRUE);
    /* AND WHAT THE ROW CAN STILL TAKE, asked of every road the money can come by */
    let past: V = pastRoom(room, o, entry, s!("cash"), FALSE, V::bool(over > 0.0));
    if past.t() { return past; }
    /* the site's own cash event (S11 11.8): paid at once, kept as his in cash, and the ledger's mark of the money moved
         by the same figure, because this Fulfilment is the desk's own and the reconcile must not queue it again */
    return js::objects::assign_all(js::objects::lit(&[k::entry, k::queueIt, k::site, k::shown], &[entry, TRUE, js::objects::lit(&[k::cash], &[js::objects::assign_all(js::objects::lit(&[k::amount], &[V::num(js::fix(js::figure(amount, k::toFixed), 2))]), &[if body.get(k::owed).is_num() { js::objects::lit(&[k::owed], &[body.get(k::owed)]) } else { if body.get(k::due).is_num() { js::objects::lit(&[k::owed], &[body.get(k::due)]) } else { js::objects::new(0) } }])]), js::objects::assign_all(js::objects::lit(&[k::amount, k::cash], &[V::num(js::fix(js::figure(amount, k::toFixed), 2)), TRUE]), &[if js::t(over) { js::objects::lit(&[k::refund], &[V::num(over)]) } else { js::objects::new(0) }])]), &[if js::t(over) { js::objects::lit(&[k::refund], &[V::num(over)]) } else { js::objects::new(0) }]);
}) }

/* * HANDED OVER AND PAID, IN ONE TAP. An order whose goods go out with
 *  their cash taken in the same moment was two taps, Handed over then Paid, two rows under one order, and the handover's row was drafted first, so it
 *  said "an ADVANCE: N unit goes out with X unpaid" of goods that were paid a minute later (74 of the 130 handovers he made). Now it is one entry:
 *  ONE FULFILMENT CARRYING THE CASH AND THE UNITS, as the fold has always taken it (applyAmend adds both and stamps the day each completes), with the
 *  handover's word, so the drafter says it settles the order and nothing else. The site hears both in one step (decideDesk's handed over and paid),
 *  and the ledger's marks of the money and the goods move with it, because this entry is the desk's own (queueIt), as Cash received's is.
 *  Only where it is exactly that: nothing handed over yet, told or not, and none on the row, so every unit goes out now,
 *  and exactly what the order owes paid in cash, no claim of theirs waiting, no payment of theirs still on its way to the book, and no first handover
 *  that would move the row's day (redateFrom: that is a Correction's to make, so such an order keeps the two taps). Any other figure is the two taps,
 *  each with its own checks. body: { amount, qty }, qty the order's whole size. ctx: { room: rowRoom's reader or null, rid: Salt Admin's request id,
 *  carried to the site, rej and rejMove: the newest cash and handover drafts he rejected on the order, or null }. */
pub fn handPaidTap(o: V, at: V, body: V, ctx: V) -> V { js::tidy(|| -> V {
    let t_11 = ctx;
    let room: V = js::must(t_11, k::room).get(k::room);
    let rid: V = t_11.get(k::rid);
    let rej: V = t_11.get(k::rej);
    let rejMove: V = t_11.get(k::rejMove);
    let amount: V = js::and(body, || body.get(k::amount));
    let qty: V = js::and(body, || body.get(k::qty));
    if (!qty.is_num() || !js::finite(qty)) || (js::abs(qty.n() - o.get(k::qty).n()) > 0.0004) { return js::objects::lit(&[k::error], &[js::cat(&[s!("handed over and paid hands over the whole order, "), o.get(k::qty), s!(" unit")])]); }
    if (!amount.is_num() || !js::finite(amount)) || (amount.n() <= 0.0) { return js::objects::lit(&[k::error], &[s!("say how much cash was taken")]); }
    /* what Salt Admin's offer already leaves out is refused at the Desk too, since a tap can come by another road */
    if (o.get(k::writtenOff).t() || o.get(k::test).t()) || (o.get(k::imported) == TRUE) {
        return js::objects::lit(&[k::status, k::error], &[V::num(409.0), if o.get(k::writtenOff).t() { s!("this order is written off: nothing is handed over or paid on it") } else { if o.get(k::test).t() { s!("a practice order is handed over and paid on the Counter alone") } else { s!("an older sale's order changes on the book, not here: record the handover and the cash apart") } }]);
    }
    /* the same tap again after he rejected its row is that row offered again (the site holds it already); any other step
         he rejected is settled first, since this one would be measured beside it */
    if (rej.t() && (js::or0(rej.get(k::entry).get(k::payload).get(k::kg).n()) > 0.009)) && (js::abs(rej.get(k::entry).get(k::payload).get(k::cash).n() - amount.n()) < 0.005) { return js::objects::lit(&[k::again], &[s!("cash")]); }
    if rej.t() || rejMove.t() {
        return js::objects::lit(&[k::status, k::error], &[V::num(409.0), if rej.t() { s!("a rejected cash payment waits on this order: offer it again first") } else { s!("a rejected handover waits on this order: offer it again, or mark it Not needed, first") }]);
    }
    let q: V = js::or(o.get(k::queued), || js::objects::new(0));
    let left: f64 = js::fix(o.get(k::qty).n() - js::or0(o.get(k::moved).n()), 3);
    if o.get(k::closed).t() || !(left > 0.0004) { return js::objects::lit(&[k::status, k::error], &[V::num(409.0), s!("every unit is handed over already: record the cash with Paid")]); }
    /* ONLY BEFORE ANY UNIT IS HANDED OVER. The entry adds its units to the row (a Fulfilment adds), where a handover's
         Correction states them, so an earlier handover still under Approve, or rejected there, would be counted beside it or stranded under it: an order part
         handed over, told or not, keeps the two taps */
    if (js::or0(o.get(k::moved).n()) > 0.0004) || (js::or0(q.get(k::moved).n()) > 0.0004) { return js::objects::lit(&[k::status, k::error], &[V::num(409.0), s!("part of this order is handed over already: record the rest as Handed over, then Paid")]); }
    if (js::or0(o.get(k::claimed).n()) > 0.004) || js::arrays::some(js::or(o.get(k::payments), || js::arrays::new(0)), &|p: V, _: f64| -> bool { p.t() && p.get(k::claim).is(s!("waiting")) }) { return js::objects::lit(&[k::status, k::error], &[V::num(409.0), s!("a payment they say they sent waits on this order: answer it first")]); }
    let own: f64 = js::arrays::reduce_n(js::arrays::filter(js::or(o.get(k::payments), || js::arrays::new(0)), &|p: V, _: f64| -> bool { (p.t() && p.get(k::claim).is(s!("received"))) && !(p.get(k::queued).t()) }), &|n: f64, p: V, _: f64| -> f64 { n + js::or0(p.get(k::amount).n()) }, 0.0);
    if (js::or0(o.get(k::paid).n()) - own) > (js::or0(q.get(k::paid).n()) + 0.004) { return js::objects::lit(&[k::status, k::error], &[V::num(409.0), s!("a payment they recorded is still waiting for its row: receive that first")]); }
    let due: f64 = js::fix(((o.get(k::total).n() + js::or0(o.get(k::delivery).n())) - js::or0(o.get(k::paid).n())) - js::or0(o.get(k::credit).n()), 2);
    if !(due > 0.004) { return js::objects::lit(&[k::status, k::error], &[V::num(409.0), s!("nothing is owed on this order: record the handover alone")]); }
    if js::abs(amount.n() - due) > 0.004 {
        return js::objects::lit(&[k::status, k::error], &[V::num(409.0), js::cat(&[s!("handed over and paid takes the "), js::fixed(due, 2), s!(" owed, no other figure: record the handover and the cash apart")])]);
    }
    let day: V = dayOf(o, at);
    if redateFrom(js::objects::merge(&[o, js::objects::lit(&[k::movedOn, k::moved], &[day, V::num(o.get(k::qty).n())])]), day).t() {
        return js::objects::lit(&[k::status, k::code, k::error], &[V::num(409.0), s!("redate"), js::cat(&[s!("its first handover moves its row to "), day, s!(": record the handover, then the cash")])]);
    }
    let entry: V = payEntry(o, o.get(k::code), due, at, TRUE);
    let how: V = if o.get(k::mode).is(s!("deliver")) { s!("delivered") } else { s!("collected") };
    let books: V = entry.get(k::party);
    let rm: f64 = entry.get(k::payload).get(k::cash).n();
    js::objects::set(entry, k::qty, V::num(left));
    js::objects::set(entry, k::raw, js::cat(&[V::num(left), s!(" unit "), how, s!(" to "), books, s!(" and "), V::num(rm), s!(" paid in cash, order "), o.get(k::id), s!(", on "), entry.get(k::payload).get(k::date)]));
    js::objects::set(entry.get(k::payload), k::kg, V::num(left));
    js::objects::set(entry.get(k::payload), k::handover, how);
    js::objects::set(entry.get(k::payload), k::note, js::cat(&[V::num(left), s!(" unit "), how, s!(" and "), js::fixed(rm, 2), s!(" received in cash at the handover, recorded on the desk, order "), o.get(k::id), s!(".")]));
    js::objects::set(entry, k::orderId, o.get(k::id));
    js::objects::set(entry, k::counter, TRUE);
    let past: V = pastRoom(room, o, entry, s!("handed over and paid"), FALSE, FALSE);
    if past.t() { return past; }
    /* and units the row already shows out that the Counter never heard of (a hand step on the row), which this entry would count again */
    let r: V = if room.t() { js::funcs::call(room, &[ledgerKeyOf(o), entry]) } else { NULL };
    if r.t() && (js::or0(r.get(k::out).n()) > 0.0004) {
        return js::objects::lit(&[k::status, k::error], &[V::num(409.0), js::cat(&[s!("its row already shows "), r.get(k::out), s!(" unit handed over that this order never said: record the handover and the cash apart")])]);
    }
    /* the site hears it under Salt Admin's request id, which the order book keeps, so a step whose answer was lost is
         asked again and answered once (stageTap, handPaidOrder) */
    return js::objects::lit(&[k::entry, k::queueIt, k::site, k::shown], &[entry, TRUE, js::objects::assign_all(js::objects::lit(&[k::handover, k::cash], &[js::objects::lit(&[k::units, k::mode], &[V::num(o.get(k::qty).n()), o.get(k::mode)]), js::objects::lit(&[k::amount], &[V::num(rm)])]), &[if rid.t() { js::objects::lit(&[k::rid], &[rid]) } else { js::objects::new(0) }]), js::objects::lit(&[k::amount, k::cash, k::units, k::how], &[V::num(rm), TRUE, V::num(left), how])]);
}) }

/* * A CASH HOLD IS STALE, and the one device that keeps it may forget it, only when its
 *  order is closed (done, cancelled, declined or written off; a declined order since his answer) and no money is on its way to it by any
 *  road: none on its way to its row (rowRoom's `on` for the row its rid names, else its key, with the key the order names if that is another, as Cash
 *  received reads it; a row not on the book reads as nought), none on its way that names the order by its id, whatever row it finds (rowRoom reads a live row's alone, so a cancelled row or none found read as nought), no claim of theirs waiting or claimed, no yes of his
 *  live at pay or cash, and the hold's own request not mid-record. ctx: { room: rowRoom's reader, named: a payment on its way names the order, live: a
 *  yes at pay or cash waiting or differing, request: the hold's own request record ({ response }) or null }. No room read refuses, never stale. Read
 *  only: nothing is booked, un-booked or moved, whatever the answer. THE PRACTICE COPY: stmt/maker.js exampleAction judges a practice order's hold by
 *  the closed and claim tests below, written out by hand since the Counter imports nothing from engine/: a change to them is made in both places. */
pub fn holdStale(o: V, ctx: V) -> V { js::tidy(|| -> V {
    if !(((o.get(k::writtenOff).t() || o.get(k::status).is(s!("done"))) || o.get(k::status).is(s!("cancelled"))) || o.get(k::status).is(s!("declined"))) { return js::objects::lit(&[k::status, k::code, k::error], &[V::num(409.0), s!("open"), s!("the order is still open, so its cash hold stands")]); }
    if !(ctx.get(k::room).t()) {
        return js::objects::lit(&[k::status, k::code, k::error], &[V::num(503.0), s!("unread"), s!("the book could not be read, so the cash hold stands: try again in a minute")]);
    }
    let r: V = js::funcs::call(ctx.get(k::room), &[ledgerKeyOf(o), ridOwn(o)]);
    let claim: bool = js::arrays::some(js::or(o.get(k::payments), || js::arrays::new(0)), &|p: V, _: f64| -> bool { p.t() && p.get(k::claim).is(s!("waiting")) }) || (js::or0(o.get(k::claimed).n()) > 0.004);
    if (((r.t() && (r.get(k::on).n() > 0.004)) || claim) || ctx.get(k::live).t()) || ctx.get(k::named).t() { return js::objects::lit(&[k::status, k::code, k::error], &[V::num(409.0), s!("onWay"), s!("money is on its way to this order, so its cash hold stands")]); }
    if ctx.get(k::request).t() && ctx.get(k::request).get(k::response).nil() { return js::objects::lit(&[k::status, k::code, k::error], &[V::num(409.0), s!("recording"), s!("the cash is still being recorded: try again in a minute")]); }
    return js::objects::lit(&[k::stale, k::recorded], &[TRUE, V::bool(!(!(ctx.get(k::request).t())))]);
}) }

/* * AN AGREED ORDER STATES
 *  WHAT ITS ROW STATES. The size, the goods and the delivery the return leg restates the order to, or null when they already
 *  agree or the order cannot take them now (not agreed, a claim of theirs waiting, a size under what is out, a charge on a
 *  collection, a closed order's size). A row on a trip carries the trip's one delivery or none, so the order keeps its own. `moved` is what the order
 *  will hold once the same pass has carried the handovers back. */
/* * what the row has out, as its order can hold it. An offset settled in units (settledKg) counts as
 *  handed over beside the goods collected, so a row can read more out than its size; that excess an order never holds. Goods collected past
 *  the size are another matter (a hand fold, or a Correction cutting the size under what is out): they are read whole, so the order is never
 *  shrunk to hide them and the tie-out still shows them (Fable's review). */
pub fn rowOut(row: V) -> f64 {
    let _r = js::Region::new();
    let all: f64 = js::or0(position::txEffDeliv(row).n());
    let qty: f64 = js::or0(js::n_and(row, || row.get(k::qty).n()));
    let goods: f64 = js::or0(js::n_and(row, || row.get(k::deliveredQty).n())) + js::or0(js::n_and(row, || row.get(k::advanceUnits).n()));
    return js::fix(if goods > (qty + 0.0004) { all } else { js::min(qty, all) }, 3);
}

/* * the way a row says its order has, ONLY where the row and the order contradict each other: a charge on a
 *  collect order is a delivery, and goods collected with no charge on a deliver order a collection. Else null, so the order keeps its own way. It heals
 *  a change of way the site took at the tap and he then rejected under Approve; a trip row leaves the order its way, as it leaves its delivery. */
pub fn rowWay(o: V, row: V, delivery: f64) -> V {
    if (!o.t() || !row.t()) || row.get(k::trip).t() { return NULL; }
    if (delivery > 0.004) && !o.get(k::mode).is(s!("deliver")) { return s!("deliver"); }
    if (!(delivery > 0.004) && row.get(k::handover).is(s!("collected"))) && o.get(k::mode).is(s!("deliver")) { return s!("collect"); }
    return NULL;
}

pub fn termsFromRow(o: V, row: V, moved: f64) -> V { js::tidy(|| -> V {
    if (!o.t() || !row.t()) || !(js::arrays::includes(AGREED_ON_SITE(), o.get(k::status))) { return NULL; }
    if js::arrays::some(js::or(o.get(k::payments), || js::arrays::new(0)), &|p: V, _: f64| -> bool { p.t() && p.get(k::claim).is(s!("waiting")) }) { return NULL; }
    let qty: f64 = js::fix(row.get(k::qty).n(), 3);
    let total: f64 = js::fix(row.get(k::total).n(), 2);
    let delivery: f64 = if row.get(k::trip).t() { js::fix(js::n_or0(o.get(k::delivery)), 2) } else { js::fix(js::n_or0(row.get(k::delivery)), 2) };
    if ((((!(qty > 0.0) || !(total > 0.0)) || !(delivery >= 0.0)) || (qty > 1000000.0)) || (total > 1000000.0)) || (delivery > 1000000.0) { return NULL; }
    if o.get(k::closed).t() && (js::abs(qty - o.get(k::qty).n()) > 0.0004) { return NULL; }
    let way: V = rowWay(o, row, delivery);
    if qty < (js::max(js::or0(o.get(k::moved).n()), js::or0(moved)) - 0.0004) { return NULL; }
    if ((!way.t() && (js::abs(qty - o.get(k::qty).n()) < 0.0004)) && (js::abs(total - o.get(k::total).n()) < 0.004)) && (js::abs(delivery - js::or0(o.get(k::delivery).n())) < 0.004) { return NULL; }
    return js::objects::assign_all(js::objects::lit(&[k::qty, k::total, k::delivery], &[V::num(qty), V::num(total), V::num(delivery)]), &[if way.t() { js::objects::lit(&[k::mode], &[way]) } else { js::objects::new(0) }]);
}) }

/* * A SETTLED ORDER STATES WHAT ITS ROW STATES TOO, money and goods included, since a Correction of a settled row moves them
 *  as well (s223 cut to 260 with 260 paid while its order said 310 paid; s258 made 2 units for 16 while its order said 1 for 8). The row's
 *  size, goods, delivery, paid and handed over, or null when they agree or the order cannot take them now: not settled, a claim of theirs waiting, a
 *  move on the site the book has not heard, past the site's bounds, a charge on a collection or a closed order's size. A trip row leaves the order
 *  its delivery, as for an agreed order. */
pub fn settledFromRow(o: V, row: V) -> V { js::tidy(|| -> V {
    if (!o.t() || !row.t()) || !o.get(k::status).is(s!("done")) { return NULL; }
    if js::arrays::some(js::or(o.get(k::payments), || js::arrays::new(0)), &|p: V, _: f64| -> bool { p.t() && p.get(k::claim).is(s!("waiting")) }) { return NULL; }
    let told: V = js::or(o.get(k::queued), || js::objects::new(0));
    if (js::or0(o.get(k::paid).n()) > (js::or0(told.get(k::paid).n()) + 0.004)) || (js::or0(o.get(k::moved).n()) > (js::or0(told.get(k::moved).n()) + 0.0004)) { return NULL; }
    let qty: f64 = js::fix(row.get(k::qty).n(), 3);
    let total: f64 = js::fix(row.get(k::total).n(), 2);
    let delivery: f64 = if row.get(k::trip).t() { js::fix(js::n_or0(o.get(k::delivery)), 2) } else { js::fix(js::n_or0(row.get(k::delivery)), 2) };
    let paid: f64 = rowPaidFor(o, row);
    let moved: f64 = rowOut(row);
    if (((!(qty > 0.0) || !(total > 0.0)) || !(delivery >= 0.0)) || !(paid >= 0.0)) || !(moved >= 0.0) { return NULL; }
    if ((((qty > 1000000.0) || (total > 1000000.0)) || (delivery > 1000000.0)) || (paid > 1000000.0)) || (moved > (qty + 0.0004)) { return NULL; }
    let way: V = rowWay(o, row, delivery);
    if o.get(k::closed).t() && (js::abs(qty - o.get(k::qty).n()) > 0.0004) { return NULL; }
    if ((((!way.t() && (js::abs(qty - o.get(k::qty).n()) < 0.0004)) && (js::abs(total - o.get(k::total).n()) < 0.004)) && (js::abs(delivery - js::or0(o.get(k::delivery).n())) < 0.004)) && (js::abs(paid - js::or0(o.get(k::paid).n())) < 0.004)) && (js::abs(moved - js::or0(o.get(k::moved).n())) < 0.0004) { return NULL; }
    return js::objects::assign_all(js::objects::lit(&[k::qty, k::total, k::delivery, k::paid, k::moved], &[V::num(qty), V::num(total), V::num(delivery), V::num(paid), V::num(moved)]), &[if way.t() { js::objects::lit(&[k::mode], &[way]) } else { js::objects::new(0) }]);
}) }

/* AN EARLIER AMENDMENT HOLDS A CHANGE ONLY WHILE THE BOOK THE TAP READ
   DOES NOT CARRY IT. Pending holds, always (a tap may book an entry a moment before D1 says approved, and voids it if D1 never does). Approved holds
   until it is on the book: folded (committed_at, which since the Book became the source only the day's compaction sets), or held open in the Book's
   view the tap read, named in that book's `booked` from the same read as its figures (src/book.js viewOf: an entry the view could not replay is left
   out of `booked`, so it still holds). Committed counts only by the book's own bound where it carries one (`at`, as src/way.js landedBy; the compaction
   clamps each mark to the Book's moment, so a compacted one is never held), plainly where it does not (a book from the mirror, the rule as before).
   A rejected draft the book still names (a void that has not run yet) holds too: the book carries figures nobody approved (Fable's review). Item 3B's
   gate asks the same question of an order's Accept and could take `onTheBook` against the tie-out's own book; it still reads committed_at. */
pub fn heldOpen(book: V, id: V) -> bool { ((!!book.t() && book.get(k::booked).is_arr()) && id.is_text()) && js::arrays::includes(book.get(k::booked), id) }

pub fn committedBy(d: V, book: V) -> bool {
    let _r = js::Region::new();
    if !(d.get(k::committed_at).t()) { return false; }
    let at: f64 = if book.t() && book.get(k::at).is_text() { js::date_parse(book.get(k::at)) } else { NAN };
    if !at.is_finite() { return true; }
    let c: f64 = js::date_parse(d.get(k::committed_at));
    return c.is_finite() && (c <= at);
}

pub fn onTheBook(d: V, book: V) -> bool { (!!d.t() && d.get(k::status).is(s!("approved"))) && (committedBy(d, book) || heldOpen(book, d.get(k::id))) }

pub fn amendHolds(d: V, book: V) -> bool {
    !!d.t() && ((d.get(k::status).is(s!("pending")) || (d.get(k::status).is(s!("rejected")) && heldOpen(book, d.get(k::id)))) || (d.get(k::status).is(s!("approved")) && !onTheBook(d, book)))
}

/* only open in the Book's view (not folded): the row's key has moved in the view, and the order follows it at the next pass of the return leg */
pub fn openOnly(d: V, book: V) -> bool { ((!!d.t() && d.get(k::status).is(s!("approved"))) && !committedBy(d, book)) && heldOpen(book, d.get(k::id)) }

/* * one Correction restating size, goods and delivery. ctx: { book, room, earlier: the order's
 *  Amendment drafts ({id, status, committed_at}, read by amendHolds against this book), live: a yes waiting on an amendment or null }. */
/* the moment an order was agreed (Opus's re-check): the site keeps it on the order's `queued.ack`, the mark his yes writes */
pub fn ackOf(o: V) -> V {
    js::or(js::or(js::and(js::and(js::and(o, || o.get(k::queued)), || V::bool(o.get(k::queued).get(k::ack).is_text())), || o.get(k::queued).get(k::ack)), || js::and(js::and(o, || V::bool(o.get(k::ack).is_text())), || o.get(k::ack))), || NULL)
}

pub fn restateTap(o: V, at: V, body: V, ctx: V) -> V { js::tidy(|| -> V {
    let t_12 = ctx;
    let book: V = js::must(t_12, k::book).get(k::book);
    let room: V = t_12.get(k::room);
    let earlier: V = t_12.get(k::earlier);
    let live: V = t_12.get(k::live);
    /* his answer: a completed order keeps Amend; figures that leave it owing open it again on the site */
    if !(js::arrays::includes(AGREED_ON_SITE(), o.get(k::status))) && !o.get(k::status).is(s!("done")) { return js::objects::lit(&[k::status, k::error], &[V::num(409.0), js::cat(&[s!("this order is "), o.get(k::status), s!(", so its figures are not amended")])]); }
    let num = move |v: V| -> bool { v.is_num() && js::finite(v) };
    let qty: V = if body.t() && !body.get(k::qty).is_undef() { body.get(k::qty) } else { V::num(o.get(k::qty).n()) };
    let total: V = if body.t() && !body.get(k::total).is_undef() { body.get(k::total) } else { V::num(o.get(k::total).n()) };
    let delivery: V = if body.t() && !body.get(k::delivery).is_undef() { body.get(k::delivery) } else { V::num(js::n_or0(o.get(k::delivery))) };
    if (!num(qty) || !(qty.n() > 0.0)) || (qty.n() > 1000000.0) { return js::objects::lit(&[k::error], &[s!("the size has to be a figure above nothing")]); }
    if (!num(total) || !(total.n() > 0.0)) || (total.n() > 1000000.0) { return js::objects::lit(&[k::error], &[s!("the goods' price has to be a figure above nothing")]); }
    if (!num(delivery) || (delivery.n() < 0.0)) || (delivery.n() > 1000000.0) { return js::objects::lit(&[k::error], &[s!("the delivery charge has to be a figure from nothing")]); }
    /* THE WAY IS AMENDABLE TOO, collect to deliver or back, on the same Correction as the charge, so the
         order's mode and the row's handover move together; the charge is held to the way the order will have */
    if (body.t() && !body.get(k::mode).is_undef()) && !(js::arrays::includes(js::arrays::of(&[s!("collect"), s!("deliver")]), body.get(k::mode))) { return js::objects::lit(&[k::error], &[s!("the way is collect or deliver")]); }
    let mode: V = if body.t() && !body.get(k::mode).is_undef() { body.get(k::mode) } else { o.get(k::mode) };
    if (delivery.n() > 0.0) && !mode.is(s!("deliver")) { return js::objects::lit(&[k::error], &[s!("a collection carries no delivery charge")]); }
    let ro: V = oneoff::reasonOf(body);
    if ro.get(k::error).t() { return js::objects::lit(&[k::error], &[ro.get(k::error)]); }
    let figs: V = js::objects::lit(&[k::qty, k::total, k::delivery], &[V::num(js::fix(js::figure(qty, k::toFixed), 3)), V::num(js::fix(js::figure(total, k::toFixed), 2)), V::num(js::fix(js::figure(delivery, k::toFixed), 2))]);
    let was: V = js::objects::lit(&[k::qty, k::total, k::delivery], &[V::num(o.get(k::qty).n()), V::num(js::fix(o.get(k::total).n(), 2)), V::num(js::fix(js::n_or0(o.get(k::delivery)), 2))]);
    let wayMoves: bool = !js::same(mode, o.get(k::mode));
    if (((js::abs(figs.get(k::qty).n() - was.get(k::qty).n()) < 0.0004) && js::same(figs.get(k::total), was.get(k::total))) && js::same(figs.get(k::delivery), was.get(k::delivery))) && !wayMoves { return js::objects::lit(&[k::status, k::error], &[V::num(409.0), s!("that is what the order already says")]); }
    if figs.get(k::qty).n() < (js::or0(o.get(k::moved).n()) - 0.0004) { return js::objects::lit(&[k::error], &[js::cat(&[s!("the size cannot go under the "), o.get(k::moved), s!(" already handed over")])]); }
    if o.get(k::closed).t() && (js::abs(figs.get(k::qty).n() - was.get(k::qty).n()) > 0.0004) {
        return js::objects::lit(&[k::status, k::error], &[V::num(409.0), s!("the order was closed at what was handed over, so its size stays; amend the price or the delivery")]);
    }
    if js::arrays::some(js::or(o.get(k::payments), || js::arrays::new(0)), &|p: V, _: f64| -> bool { p.t() && p.get(k::claim).is(s!("waiting")) }) {
        return js::objects::lit(&[k::status, k::error], &[V::num(409.0), s!("a payment they say they sent waits on this order: answer it first, Received or Not found")]);
    }
    let owed: f64 = js::fix(js::figure(js::add(figs.get(k::total), figs.get(k::delivery)), k::toFixed), 2);
    /* under what they paid is no longer refused; the fold raises a refund for the difference (refundOnOverpay) */
    let over: f64 = js::fix((js::or0(o.get(k::paid).n()) + js::or0(o.get(k::credit).n())) - owed, 2);
    if !book.t() || book.get(k::version).nil() { return js::objects::lit(&[k::status, k::error], &[V::num(503.0), s!("the mirror is being seeded: try again in a minute")]); }
    /* goods and delivery are in the row's name, so a change of them never names another row of theirs (keyClash) */
    if !js::same(figs.get(k::total), was.get(k::total)) || !js::same(figs.get(k::delivery), was.get(k::delivery)) {
        let twin: V = keyClash(book, o, closedKey(js::objects::merge(&[o, js::objects::lit(&[k::total, k::delivery], &[figs.get(k::total), figs.get(k::delivery)])]), UNDEF));
        if twin.t() { return clashError(twin, s!("change it to another figure, or change that sale instead")); }
    }
    /* never under the floor at the size, and the board is never repriced: what changes is this one order's figure */
    /* ON A BOOK WITH A PRICE BAND a goods total under the Floor or over the Ceiling at the size is asked once (409, `outside`)
         and, sent again with his reason, stands as a one-off: the Correction carries the mark beside its fields, and one that brings a marked row back
         inside the band carries null, which takes the mark off. An undo is never asked (it puts back figures already agreed) and puts back the mark the
         step it undoes replaced. A book with no band is asked the same way under its Floor, and knows no Ceiling. */
    let mut out: V = NULL;
    let mut mark: V = UNDEF;
    let undoing: bool = !!body.t() && !body.get(k::undo).is_undef();
    if !js::same(figs.get(k::qty), was.get(k::qty)) || !js::same(figs.get(k::total), was.get(k::total)) {
        /* a partner's own order is held to his partner price at every size (the drafter's heldFor), read on the row's
               own account where the book holds the row (a row moved to his -R account or to another party is held as it stands), else on
               the order's: one for a friend books to his -R account and keeps the Floor. His -R row dated from the scheme's
               friend day is held to the middle price (heldFor's "friend"), read on the row's own date; a row not on the book yet on the day its Accept
               dated it, and an undated row as an old one */
        let onRow: V = orderRow(book, o);
        let fl: V = held::heldFor(book, js::or(o.get(k::product), || s!("salt")), figs.get(k::qty), if onRow.t() { onRow.get(k::customer) } else { partyOnBook(o, o.get(k::code)) }, if onRow.t() { js::or(onRow.get(k::date), || NULL) } else { dayOf(o, if ackOf(o).t() { js::dates::from(ackOf(o)) } else { at }) });
        if !fl.t() || !(fl.get(k::exact).t()) {
            return js::objects::lit(&[k::status, k::error], &[V::num(409.0), js::cat(&[s!("no floor is known at "), figs.get(k::qty), s!(" unit, so no price can be set on it")])]);
        }
        let band: V = held::bandFor(book, js::or(o.get(k::product), || s!("salt")), figs.get(k::qty), if onRow.t() { onRow.get(k::customer) } else { partyOnBook(o, o.get(k::code)) });
        out = oneoff::outsideBand(figs.get(k::total), fl, band);
        if (out.t() && !(ro.get(k::why).t())) && !undoing {
            let r: V = oneoff::bandRefusal(out, fl, figs.get(k::qty));
            return js::objects::assign_all(js::objects::lit(&[k::status, k::error, k::outside], &[r.get(k::status), r.get(k::error), r.get(k::outside)]), &[if r.get(k::underFloor).t() { js::objects::lit(&[k::underFloor], &[TRUE]) } else { js::objects::new(0) }]);
        }
        {
            let marked: V = orderRow(book, o);
            /* a row not on the book yet (its pending row still on its way) may carry a mark this read cannot see, so it is cleared all the same */
            mark = if out.t() { if ro.get(k::why).t() { oneoff::markOf(out, ro.get(k::why)) } else { UNDEF } } else { if !marked.t() || marked.get(k::oneOff).t() { NULL } else { UNDEF } };
        }
    }
    /* money on its way to the row (a claim against the account, cash, a payment typed on the desk) is measured once it lands:
         the refund is read off the row as it stands when each entry folds, so the figure waits for that money */
    let r: V = if room.t() { js::funcs::call(room, &[ledgerKeyOf(o), ridOwn(o)]) } else { NULL };
    if r.t() && (r.get(k::on).n() > 0.004) {
        let paidRow: f64 = js::fix(js::add(was.get(k::total), was.get(k::delivery)).n() - r.get(k::owes).n(), 2);
        if owed < (js::add(V::num(paidRow), r.get(k::on)).n() - 0.004) {
            return js::objects::lit(&[k::status, k::error], &[V::num(409.0), js::cat(&[s!("the row has "), rm(V::num(paidRow)), s!(" paid and "), rm(r.get(k::on)), s!(" more on its way, so it cannot come to "), rm(V::num(owed)), s!(" until that lands")])]);
        }
    }
    if js::arrays::some(earlier, &|x: V, _: f64| -> bool { amendHolds(x, book) }) { return js::objects::lit(&[k::status, k::error], &[V::num(409.0), s!("an earlier amendment of this order is not on the book yet: wait for it to land")]); }
    /* AN EARLIER AMENDMENT ONLY OPEN IN THE BOOK has moved its row's key in the view, and the order keeps the old key until
         the return leg follows it (about a minute): until then the order must still find its row at the figures it says, or this change would be measured
         on no row, or on another sale of theirs, so it waits as the earlier one did */
    if js::arrays::some(earlier, &|x: V, _: f64| -> bool { openOnly(x, book) }) {
        let own: V = orderRow(book, o);
        if ((!own.t() || (js::abs(own.get(k::qty).n() - was.get(k::qty).n()) > 0.0004)) || (js::abs(own.get(k::total).n() - was.get(k::total).n()) > 0.004)) || (!(own.get(k::trip).t()) && (js::abs(js::or0(own.get(k::delivery).n()) - was.get(k::delivery).n()) > 0.004)) { return js::objects::lit(&[k::status, k::error], &[V::num(409.0), s!("an earlier amendment of this order is not on the book yet: wait for it to land")]); }
    }
    if live.t() && live.get(k::status).is(s!("waiting")) { return js::objects::lit(&[k::status, k::error], &[V::num(409.0), s!("an earlier amendment of this order is waiting to be drafted")]); }
    /* A CHANGE OF WAY ALONE, WITH NOTHING HANDED OVER, is the order's alone: the row holds no way
         until a handover (its `handover`), and the delivery it carries is already the one asked, so a Correction would change nothing and the drafter refuses
         it. The site takes it at the tap, told as changed, and no row is queued */
    if (wayMoves && !(body.t() && !body.get(k::undo).is_undef())) && !(js::or0(o.get(k::moved).n()) > 0.0004) {
        let row: V = orderRow(book, o);
        if ((((row.t() && (js::abs(row.get(k::qty).n() - figs.get(k::qty).n()) < 0.0004)) && (js::abs(row.get(k::total).n() - figs.get(k::total).n()) < 0.004)) && (js::abs(js::or0(row.get(k::delivery).n()) - figs.get(k::delivery).n()) < 0.004)) && !(row.get(k::handover).t())) && !(row.get(k::trip).t()) {
            return js::objects::lit(&[k::siteOnly, k::site, k::shown], &[TRUE, js::objects::lit(&[k::restate], &[js::objects::merge(&[figs, js::objects::lit(&[k::mode, k::tell], &[mode, TRUE])])]), js::objects::lit(&[k::was, k::mode], &[js::objects::assign_all(js::objects::lit(&[k::mode], &[js::or(o.get(k::mode), || NULL)]), &[was]), mode])]);
        }
    }
    let entry: V = amendEntry(o, o.get(k::code), figs, was, at, if wayMoves { mode } else { UNDEF });
    js::objects::set(entry, k::orderId, o.get(k::id));
    if !mark.is_undef() { js::objects::set(entry.get(k::payload), k::oneOff, mark); }
    /* plan 4: AN UNDO OF THE ORDER'S NEWEST CHANGE OF TERMS comes this road, so the order keeps its row: the change must still be
         the newest move on the row, nothing on its way to it, and these figures the ones it replaced; the Correction then carries exactly what
         undoing it sets, which the drafter and the fold check again, and the site's restate says it is an undo, which tells the customer */
    let mut undone: V = NULL;
    if body.t() && !body.get(k::undo).is_undef() {
        if wayMoves { return js::objects::lit(&[k::status, k::error], &[V::num(409.0), s!("an undo puts back figures, never the way")]); }
        let row: V = js::and(book, || orderRow(book, o));
        let u: V = if !(js::whole(body.get(k::undo))) { js::objects::lit(&[k::fault], &[s!("it names no step")]) } else { if row.t() { position::undoOf(row, body.get(k::undo)) } else { js::objects::lit(&[k::fault], &[s!("the order's row is not on the book")]) } };
        if u.get(k::fault).t() { return js::objects::lit(&[k::status, k::error], &[V::num(409.0), js::cat(&[s!("the undo was refused: "), u.get(k::fault)])]); }
        if !u.get(k::kind).is(s!("terms")) || js::arrays::some(js::objects::keys_of(u.get(k::fields)), &|k: V, _: f64| -> bool { !(js::arrays::includes(js::arrays::of(&[s!("qty"), s!("total"), s!("delivery"), s!("cost"), s!("unpriced")]), k)) }) { return js::objects::lit(&[k::status, k::error], &[V::num(409.0), s!("that change on a site order is undone by hand")]); }
        if r.t() && (r.get(k::on).n() > 0.004) { return js::objects::lit(&[k::status, k::error], &[V::num(409.0), s!("money is already on its way to this row: decide it before undoing a move")]); }
        if (js::or0(o.get(k::paid).n()) - js::or0(js::or(o.get(k::queued), || js::objects::new(0)).get(k::paid).n())) > 0.004 { return js::objects::lit(&[k::status, k::error], &[V::num(409.0), s!("the order has a payment the book has not heard yet: wait for it to land")]); }
        let back: V = js::objects::merge(&[row]);
        for t_14 in js::arrays::Iter::of(js::objects::entries_of(u.get(k::fields))) {
            let k: V = js::item(t_14, 0);
            let v: V = js::item(t_14, 1);
            if v.is_null() { js::drop_key(back, js::key_of(k)); } else { js::put(back, k, v); }
        }
        if ((js::abs(figs.get(k::qty).n() - back.get(k::qty).n()) > 0.0004) || (js::abs(figs.get(k::total).n() - back.get(k::total).n()) > 0.004)) || (js::abs(figs.get(k::delivery).n() - js::or0(back.get(k::delivery).n())) > 0.004) { return js::objects::lit(&[k::status, k::error], &[V::num(409.0), s!("the undo changed since it was read: read the order again")]); }
        js::objects::set(entry.get(k::payload), k::fields, js::objects::merge(&[u.get(k::fields)]));
        js::objects::set(entry.get(k::payload), k::undo, u.get(k::i));
        /* the figures put back sit outside the band: the mark the undone step replaced (the fold keeps it on the step, oneOffWas) comes back with them */
        let kept: V = if (out.t() && row.get(k::amend).t()) && js::at(row.get(k::amend), u.get(k::i)).t() { js::at(row.get(k::amend), u.get(k::i)).get(k::oneOffWas) } else { NULL };
        if oneoff::markOk(kept) { js::objects::set(entry.get(k::payload), k::oneOff, js::objects::lit(&[k::why, k::side, k::by], &[kept.get(k::why), kept.get(k::side), kept.get(k::by)])); }
        undone = u.get(k::i);
    }
    let shown: V = js::objects::assign_all(js::objects::lit(&[k::was], &[was]), &[figs]);
    if wayMoves {
        js::objects::set(shown, k::mode, mode);
        js::objects::set(shown.get(k::was), k::mode, js::or(o.get(k::mode), || NULL));
    }
    if over > 0.004 { js::objects::set(shown, k::refund, V::num(over)); }
    if !undone.nil() { js::objects::set(shown, k::undo, undone); }
    return js::objects::assign_all(js::objects::lit(&[k::entry, k::queueIt, k::site, k::shown], &[entry, TRUE, js::objects::lit(&[k::restate], &[js::objects::merge(&[figs, if wayMoves { js::objects::lit(&[k::mode], &[mode]) } else { js::objects::new(0) }, if !undone.nil() { js::objects::lit(&[k::undo], &[TRUE]) } else { js::objects::lit(&[k::tell], &[TRUE]) }])]), shown]), &[if over > 0.004 { js::objects::lit(&[k::refund], &[V::num(over)]) } else { js::objects::new(0) }]);
}) }

/* * LOWER WHAT IS PAID OR HANDED OVER, from Salt Admin's Change sheet, with his reason.
 *  Body { paid?, moved?, why }: the NEW figures on the order, each under what it holds now, and his one line (3 to 120 characters), which reaches
 *  the ledger note only and never the customer. One Correction of the order's row, an Amendment for Approve like a restate, setting the row's
 *  `cash` and `deliveredQty` lower by the same differences, clearing `paidOn` once it is paid under what it comes to and `deliveredOn` once nothing
 *  is out, and carrying `expect` (engine/expect.mjs): the row's figures it was measured on, which the drafter and the fold check again, so a payment
 *  or handover that folds first refuses it rather than being overwritten (Fable's review). The site lowers the order at the tap, told as changed.
 *  Measured on the row only where row and order already tie (the return leg's own readings, rowPaidFor and rowOut), so their credit, an offset and
 *  an advance are never what comes down; a lower of paid that would leave a refund already raised on the row unowed is refused: the refund is
 *  marked paid instead (Fable's review). ctx: { book (with its refunds), room, earlier, live }, as restateTap's. */
pub fn lowerTap(o: V, at: V, body: V, ctx: V) -> V { js::tidy(|| -> V {
    let t_15 = ctx;
    let book: V = js::must(t_15, k::book).get(k::book);
    let room: V = t_15.get(k::room);
    let earlier: V = t_15.get(k::earlier);
    let live: V = t_15.get(k::live);
    if !(js::arrays::includes(AGREED_ON_SITE(), o.get(k::status))) && !o.get(k::status).is(s!("done")) { return js::objects::lit(&[k::status, k::error], &[V::num(409.0), js::cat(&[s!("this order is "), o.get(k::status), s!(", so nothing on it is taken back")])]); }
    let num = move |v: V| -> bool { v.is_num() && js::finite(v) };
    let has: V = js::objects::lit(&[k::paid, k::moved], &[if !!body.t() { V::bool(!body.get(k::paid).is_undef()) } else { FALSE }, if !!body.t() { V::bool(!body.get(k::moved).is_undef()) } else { FALSE }]);
    if !(has.get(k::paid).t()) && !(has.get(k::moved).t()) { return js::objects::lit(&[k::error], &[s!("say what is lowered: what is paid, what is handed over, or both")]); }
    let ro: V = oneoff::reasonOf(js::objects::lit(&[k::oneOff], &[body.get(k::why)]));
    if ro.get(k::error).t() || !(ro.get(k::why).t()) { return js::objects::lit(&[k::error], &[s!("say why, in one line of 3 to 120 characters, with no < or >")]); }
    let nowPaid: f64 = js::fix(js::or0(o.get(k::paid).n()), 2);
    let nowMoved: f64 = js::fix(js::or0(o.get(k::moved).n()), 3);
    let paid: V = if has.get(k::paid).t() { body.get(k::paid) } else { V::num(nowPaid) };
    let moved: V = if has.get(k::moved).t() { body.get(k::moved) } else { V::num(nowMoved) };
    if ((!num(paid) || (paid.n() < 0.0)) || !num(moved)) || (moved.n() < 0.0) { return js::objects::lit(&[k::error], &[s!("what is paid and what is handed over are figures from nothing")]); }
    let dPaid: f64 = js::fix(nowPaid - paid.n(), 2);
    let dMoved: f64 = js::fix(nowMoved - moved.n(), 3);
    if (dPaid < (-(0.004))) || (dMoved < (-(0.0004))) { return js::objects::lit(&[k::error], &[s!("this only takes back: a payment or a handover is recorded as it arrives")]); }
    if !(dPaid > 0.004) && !(dMoved > 0.0004) { return js::objects::lit(&[k::status, k::error], &[V::num(409.0), s!("that is what the order already holds")]); }
    if js::arrays::some(js::or(o.get(k::payments), || js::arrays::new(0)), &|p: V, _: f64| -> bool { p.t() && p.get(k::claim).is(s!("waiting")) }) {
        return js::objects::lit(&[k::status, k::error], &[V::num(409.0), s!("a payment they say they sent waits on this order: answer it first, Received or Not found")]);
    }
    let told: V = js::or(o.get(k::queued), || js::objects::new(0));
    if (nowPaid > (js::or0(told.get(k::paid).n()) + 0.004)) || (nowMoved > (js::or0(told.get(k::moved).n()) + 0.0004)) { return js::objects::lit(&[k::status, k::error], &[V::num(409.0), s!("the order has a move the book has not heard yet: wait for it to land")]); }
    if !book.t() || book.get(k::version).nil() { return js::objects::lit(&[k::status, k::error], &[V::num(503.0), s!("the mirror is being seeded: try again in a minute")]); }
    let row: V = orderRow(book, o);
    if !row.t() { return js::objects::lit(&[k::status, k::error], &[V::num(409.0), s!("the order's row is not on the book yet: wait for it to land")]); }
    if (js::abs(rowPaidFor(o, row) - nowPaid) > 0.004) || (js::abs(rowOut(row) - nowMoved) > 0.0004) { return js::objects::lit(&[k::status, k::error], &[V::num(409.0), s!("the order and its row do not agree yet: wait for the Desk to catch up, then try again")]); }
    let r: V = if room.t() { js::funcs::call(room, &[ledgerKeyOf(o), ridOwn(o)]) } else { NULL };
    if r.t() && (r.get(k::on).n() > 0.004) { return js::objects::lit(&[k::status, k::error], &[V::num(409.0), s!("money is already on its way to this row: decide it before taking any back")]); }
    if js::arrays::some(earlier, &|x: V, _: f64| -> bool { amendHolds(x, book) }) { return js::objects::lit(&[k::status, k::error], &[V::num(409.0), s!("an earlier amendment of this order is not on the book yet: wait for it to land")]); }
    if live.t() && live.get(k::status).is(s!("waiting")) { return js::objects::lit(&[k::status, k::error], &[V::num(409.0), s!("an earlier amendment of this order is waiting to be drafted")]); }
    let cash: f64 = js::fix(js::or0(row.get(k::cash).n()), 2);
    let deliv: f64 = js::fix(js::or0(row.get(k::deliveredQty).n()), 3);
    if dPaid > (cash + 0.004) {
        return js::objects::lit(&[k::status, k::error], &[V::num(409.0), js::cat(&[s!("the row holds only "), rm(V::num(cash)), s!(" paid in money, so no more of it is taken back here")])]);
    }
    if dMoved > (deliv + 0.0004) {
        return js::objects::lit(&[k::status, k::error], &[V::num(409.0), js::cat(&[s!("the row holds only "), V::num(deliv), s!(" unit handed over as goods, so no more is taken back here")])]);
    }
    let newCash: f64 = js::fix(cash - dPaid, 2);
    let newDeliv: f64 = js::fix(deliv - dMoved, 3);
    /* their credit is paid on the row as cash; an offset (settledRM) beside it can leave the cash under the credit, so it is held (Fable's review) */
    if (dPaid > 0.004) && (newCash < (js::or0(row.get(k::credit).n()) - 0.004)) { return js::objects::lit(&[k::status, k::error], &[V::num(409.0), s!("their credit is paid on this row and is not taken back here")]); }
    let owed: f64 = position::txOwed(row);
    let after: f64 = position::txPaid(row).n() - dPaid;
    let had: f64 = js::arrays::reduce_n(js::or(book.get(k::customerRefunds), || js::arrays::new(0)), &|a: f64, x: V, _: f64| -> f64 { a + (if x.t() && js::same(x.get(k::rid), row.get(k::rid)) { js::or0(x.get(k::amount).n()) } else { 0.0 }) }, 0.0);
    if ((dPaid > 0.004) && (had > 0.004)) && ((after - owed) < (had - 0.004)) {
        return js::objects::lit(&[k::status, k::error], &[V::num(409.0), js::cat(&[rm(V::num(js::fix(js::min(dPaid, had), 2))), s!(" of this is already their refund on this order: mark the refund paid instead")])]);
    }
    let fields: V = js::objects::new(0);
    let expect: V = js::objects::new(0);
    let said: V = js::arrays::new(0);
    if dPaid > 0.004 {
        js::objects::set(fields, k::cash, V::num(newCash));
        js::objects::set(expect, k::cash, V::num(cash));
        js::arrays::push_to(said, js::cat(&[s!("paid "), rm(V::num(nowPaid)), s!(" to "), rm(paid)]));
        if row.get(k::paidOn).t() && (after < (owed - 0.004)) { js::objects::set(fields, k::paidOn, NULL); }
    }
    if dMoved > 0.0004 {
        js::objects::set(fields, k::deliveredQty, V::num(newDeliv));
        js::objects::set(expect, k::deliveredQty, V::num(deliv));
        js::arrays::push_to(said, js::cat(&[s!("handed over "), V::num(nowMoved), s!(" to "), moved, s!(" unit")]));
        if row.get(k::deliveredOn).t() && !(((newDeliv + js::or0(row.get(k::advanceUnits).n())) + js::or0(row.get(k::settledKg).n())) > 0.0004) { js::objects::set(fields, k::deliveredOn, NULL); }
    }
    let atD: V = if js::dates::is(at) { at } else { js::dates::from(at) };
    let books: V = partyOnBook(o, o.get(k::code));
    let entry: V = js::objects::lit(&[k::at, k::r#type, k::party, k::qty, k::total, k::status, k::raw, k::payload, k::orderId], &[js::dates::to_iso(atD), s!("SELL"), books, V::num(o.get(k::qty).n()), V::num(o.get(k::total).n()), s!("Amendment"), js::cat(&[s!("Lowered "), books, s!(", order "), o.get(k::id), s!(": "), js::arrays::join(said, s!(", "))]), js::objects::lit(&[k::mode, k::kind, k::direction, k::party, k::rid, k::orderKey, k::orderCode, k::linkTo, k::assoc, k::downstream, k::date, k::qty, k::total, k::cash, k::kg, k::fields, k::expect, k::note], &[s!("amend"), s!("Correction"), s!("SELL"), books, ridFor(o), ledgerKeyOf(o), NULL, NULL, NULL, NULL, klDate(atD), V::num(0.0), V::num(0.0), V::num(0.0), V::num(0.0), fields, expect, js::cat(&[s!("Taken back after Accept for order "), o.get(k::id), s!(": "), js::arrays::join(said, s!(", ")), s!(". His reason: "), ro.get(k::why), s!(".")])]), o.get(k::id)]);
    /* the figures it was measured on ride along, so the order book takes it only from them (Fable's review): a move landing between is a refusal, never a wipe */
    let site: V = js::objects::lit(&[k::lower], &[js::objects::assign_all(js::objects::lit(&[k::tell], &[TRUE]), &[if dPaid > 0.004 { js::objects::lit(&[k::paid, k::wasPaid], &[V::num(js::fix(js::figure(paid, k::toFixed), 2)), V::num(nowPaid)]) } else { js::objects::new(0) }, if dMoved > 0.0004 { js::objects::lit(&[k::moved, k::wasMoved], &[V::num(js::fix(js::figure(moved, k::toFixed), 3)), V::num(nowMoved)]) } else { js::objects::new(0) }])]);
    let shown: V = js::objects::assign_all(js::objects::lit(&[k::was], &[js::objects::lit(&[k::paid, k::moved], &[V::num(nowPaid), V::num(nowMoved)])]), &[if dPaid > 0.004 { js::objects::lit(&[k::paid], &[V::num(js::fix(js::figure(paid, k::toFixed), 2))]) } else { js::objects::new(0) }, if dMoved > 0.0004 { js::objects::lit(&[k::moved], &[V::num(js::fix(js::figure(moved, k::toFixed), 3))]) } else { js::objects::new(0) }]);
    return js::objects::lit(&[k::entry, k::queueIt, k::site, k::shown], &[entry, TRUE, site, shown]);
}) }

/* ---- THE ORDER IMPORT: an older sale's site order, BORN TOLD ---------------------------------
 * PURE. importOf reads one sales row and what the site and the book already say about it, and answers `{ order }` (a done order whose `queued`
 * already states the row, so orderWork owes the book nothing) or `{ refused }` with a plain reason. importPlan runs it over every row, a trip
 * whole (one order a line under one sheet, the carrying line first) or not at all, and refuses a key two live rows share.
 * ctx: { users: {code: username} (a -R bucket's row under its associate's username), orders: every site order of any status,
 *        onWay: Set of rids and keys with money, a Correction or a yes on its way, test: Set of test usernames, keys: Map key -> live rows (importPlan) }.
 * The history entry carries `status`, the shape every other entry has (stageAt reads it), and `by: "import"`. `rwd` is left to the pass: rwdOf
 * needs the whole book, which a row alone does not give. */
pub fn klDay(iso: V) -> V { js::arrays::slice(js::dates::to_iso(js::dates::new(js::dates::get_time(js::dates::from(iso)) + (8.0 * 3600000.0))), 0.0, 10.0) }

pub fn importOf(row: V, ctx: V) -> V { js::tidy(|| -> V {
    let c: V = js::or(ctx, || js::objects::new(0));
    let no = move |why: V| -> V { js::objects::lit(&[k::refused], &[why]) };
    if !row.t() || !js::is_object(row) { return no(s!("not a sale")); }
    if row.get(k::supplier).t() && !(row.get(k::customer).t()) { return no(s!("a purchase")); }
    let code: V = row.get(k::customer);
    if !code.t() { return no(s!("a sale with no customer")); }
    if ((row.get(k::road).is(s!("fold")) || row.get(k::goodwill).t()) || row.get(k::rewardOf).t()) || row.get(k::loyal).t() { return no(s!("a reward or loyalty unit the fold raised")); }
    if row.get(k::cancelled).t() { return no(s!("cancelled")); }
    if row.get(k::defaulted).t() { return no(s!("written off")); }
    let qty: f64 = row.get(k::qty).n();
    let total: f64 = row.get(k::total).n();
    let own: f64 = js::or0(row.get(k::delivery).n());
    if !(qty > 0.0) || !(total > 0.0) { return no(s!("no size or goods to carry")); }
    if !(isDay(row.get(k::date))) { return no(s!("no date")); }
    if !(js::regex::test(r"[0-9]", "", js::or(row.get(k::rid), || EMPTY).text())) { return no(s!("no rid")); }
    let out: f64 = rowOut(row);
    if (position::txAdvance(row) > 0.004) || (out < (qty - 0.0004)) { return no(s!("still owing money or goods")); }
    let u: V = js::at(js::or(c.get(k::users), || js::objects::new(0)), code);
    if !u.t() { return no(s!("the account has no username")); }
    if c.get(k::test).t() && js::sets::has(c.get(k::test), u) { return no(s!("a test account")); }
    let key: V = position::ovKey(row);
    let live: V = js::or(js::and(c.get(k::keys), || js::sets::map_get(c.get(k::keys), key)), || js::arrays::new(0));
    let other: V = js::arrays::filter(live, &|s: V, _: f64| -> bool { !js::same(s, row) });
    if js::t(js::arrays::length(other)) {
        return no(if js::arrays::some(other, &|s: V, _: f64| -> bool { !(s.get(k::cancelled).t()) }) { s!("another live sale shares its key") } else { s!("another sale, cancelled, shares its key") });
    }
    let orders: V = js::or(c.get(k::orders), || js::arrays::new(0));
    let named: V = js::arrays::find(orders, &|o: V, _: f64| -> bool { o.t() && ((o.get(k::rid).t() && js::same(o.get(k::rid), row.get(k::rid))) || (o.get(k::ledgerKey).t() && js::same(ledgerKeyOf(o), key))) });
    if named.t() { return no(js::cat(&[s!("an order already names it ("), named.get(k::id), s!(")")])); }
    let at: V = js::dates::to_iso(js::dates::from(js::cat(&[row.get(k::date), s!("T00:00:00+08:00")])));
    let ended: V = js::arrays::of(&[s!("cancelled"), s!("declined")]);
    let loose: V = js::arrays::find(orders, &|o: V, _: f64| -> bool {
        ((((o.t() && js::same(o.get(k::u), u)) && !(js::arrays::includes(ended, o.get(k::status)))) && !(o.get(k::ledgerKey).t())) && !(o.get(k::rid).t())) && js::same(if isDay(o.get(k::on)) { o.get(k::on) } else { klDay(o.get(k::at)) }, row.get(k::date))
    });
    if loose.t() { return no(js::cat(&[s!("their order that day ("), loose.get(k::id), s!(") names no row")])); }
    let way: V = js::or(c.get(k::onWay), || js::sets::new_set());
    if js::sets::has(js::on(way, k::has), row.get(k::rid)) || js::sets::has(way, key) { return no(s!("money, a Correction or a yes is on its way to it")); }
    let trip: V = if row.get(k::trip).t() { row.get(k::trip).text() } else { EMPTY };
    let carrier: bool = !trip.t() || (own > 0.004);
    let delivery: f64 = if trip.t() && !carrier { 0.0 } else { js::fix(own, 2) };
    let mode: V = if (trip.t() || (own > 0.004)) || row.get(k::handover).is(s!("delivered")) { s!("deliver") } else { s!("collect") };
    let digits: V = js::arrays::slice(js::regex::replace(r"[^0-9]", "g", row.get(k::rid).text(), EMPTY), -(7.0), f64::INFINITY);
    let credit: f64 = js::or0(row.get(k::credit).n());
    let o: V = js::objects::lit(&[k::id, k::u, k::status, k::product, k::qty, k::total, k::delivery, k::mode, k::forFriend, k::credit, k::movedOn, k::at, k::imported, k::rid, k::ledgerKey, k::rateAsk, k::payments, k::msgs, k::claimed, k::history], &[js::cat(&[js::regex::replace(r"-", "g", js::own(js::on(row.get(k::date), k::replace), k::replace), EMPTY), s!("0000"), if trip.t() && !carrier { s!("01") } else { s!("00") }, s!("-i"), digits]), u, s!("done"), js::or(row.get(k::product), || s!("salt")), V::num(qty), V::num(total), V::num(delivery), mode, V::bool(position::isBucket(code)), V::num(credit), js::or(row.get(k::deliveredOn), || row.get(k::date)), at, TRUE, row.get(k::rid), key, at, js::arrays::new(0), js::arrays::new(0), V::num(0.0), js::arrays::of(&[js::objects::lit(&[k::at, k::status, k::by], &[at, s!("done"), s!("import")])])]);
    if trip.t() { js::objects::set(o, k::sheet, js::cat(&[s!("imp-"), trip])); }
    js::objects::set(o, k::paid, V::num(rowPaidFor(o, row)));
    js::objects::set(o, k::moved, V::num(out));
    js::objects::set(o, k::queued, js::objects::lit(&[k::ack, k::paid, k::moved], &[at, o.get(k::paid), o.get(k::moved)]));
    return js::objects::lit(&[k::order], &[o]);
}) }

pub fn importPlan(book: V, ctx: V) -> V { js::tidy(|| -> V {
    let sales: V = js::arrays::filter(js::or(js::and(book, || book.get(k::sales)), || js::arrays::new(0)), &|s: V, _: f64| -> bool { s.t() && s.get(k::customer).t() });
    let keys: V = js::sets::new_map();
    for s in js::arrays::Iter::of(sales) {
        let k: V = position::ovKey(s);
        js::arrays::push_to(js::or(js::sets::map_get(keys, k), || js::sets::map_get(js::sets::map_set(keys, k, js::arrays::new(0)), k)), s);
    }
    let c: V = js::objects::merge(&[ctx, js::objects::lit(&[k::keys], &[keys])]);
    let orders: V = js::arrays::new(0);
    let refused: V = js::arrays::new(0);
    let done: V = js::sets::new_set();
    let trips: V = js::sets::new_map();
    for s in js::arrays::Iter::of(sales) {
        if s.get(k::trip).t() && !(s.get(k::cancelled).t()) {
            js::arrays::push_to(js::or(js::sets::map_get(trips, s.get(k::trip)), || js::sets::map_get(js::sets::map_set(trips, s.get(k::trip), js::arrays::new(0)), s.get(k::trip))), s);
        }
    }
    'c18: for s in js::arrays::Iter::of(sales) {
        if js::sets::has(done, s) { continue 'c18; }
        let lines: V = if s.get(k::trip).t() && !(s.get(k::cancelled).t()) { js::sets::map_get(trips, s.get(k::trip)) } else { js::arrays::of(&[s]) };
        js::arrays::for_each(lines, &|x: V, _: f64| { js::sets::add(done, x); });
        let fault: V = if s.get(k::trip).t() && !(s.get(k::cancelled).t()) { position::tripFault(lines) } else { NULL };
        let got: V = js::arrays::map(lines, &|x: V, _: f64| -> V { if fault.t() { js::objects::lit(&[k::refused], &[fault]) } else { importOf(x, c) } });
        let bad: V = js::arrays::find(got, &|g: V, _: f64| -> bool { g.get(k::refused).t() });
        if bad.t() {
            js::arrays::for_each_placed(lines, &|x: V, i: f64| {
                js::arrays::push_to(refused, js::objects::lit(&[k::rid, k::why], &[js::or(x.get(k::rid), || NULL), js::or(js::nth(got, i).get(k::refused), || js::cat(&[s!("its trip's "), bad.get(k::refused)]))]));
            });
            continue 'c18;
        }
        js::arrays::for_each(got, &|g: V, _: f64| { js::arrays::push_to(orders, g.get(k::order)); });
    }
    js::arrays::sort(orders, &|a: V, b: V| -> f64 { position::textOrder(a.get(k::id).text(), b.get(k::id).text()) });
    return js::objects::lit(&[k::orders, k::refused], &[orders, refused]);
}) }

/* ---- EVERY SALE HAS ITS ORDER (item 2 of docs/plan-ledger-simplify.html; the roads: docs/DESK.md "Every road that mints a sale") ------
 * PURE. A live customer row is named when a live order (not cancelled or declined, not a test account's) carries its rid, or names its key and the
 * row is that key's row as the tie-out's rowIndex reads it (`idx.byKey`: the one live site row at a key whose twins are cancelled, s395's shape);
 * several orders naming one row are a shared group, whose sums the tie-out checks. A row importOf refuses for a reason in ORDER_NOT_NEEDED needs no
 * order; ORDERLESS_KNOWN names the rows known to have none yet, each with its reason (in code, beside the rule). The rest is
 * returned, rows as they stand: a reading for the Ledger check, never a fault, so the import that cures one is never blocked. */
static mut ORDER_NOT_NEEDED__: V = UNDEF;
pub fn ORDER_NOT_NEEDED() -> V { unsafe { ORDER_NOT_NEEDED__ } }

static mut ORDERLESS_KNOWN__: V = UNDEF;
pub fn ORDERLESS_KNOWN() -> V { unsafe { ORDERLESS_KNOWN__ } }

pub fn orderlessSales(book: V, orders: V, idx: V) -> V { js::tidy(|| -> V {
    let live: V = js::arrays::filter(js::or(orders, || js::arrays::new(0)), &|o: V, _: f64| -> bool { (o.t() && !(o.get(k::test).t())) && !(js::arrays::includes(js::arrays::of(&[s!("cancelled"), s!("declined")]), o.get(k::status))) });
    let rids: V = js::sets::set_of(js::arrays::map(js::arrays::filter(live, &|o: V, _: f64| -> bool { o.get(k::rid).t() }), &|o: V, _: f64| -> V { o.get(k::rid).text() }));
    let keys: V = js::sets::set_of(js::arrays::map(js::arrays::filter(live, &|o: V, _: f64| -> bool { o.get(k::ledgerKey).t() }), &|a0: V, _: f64| -> V { ledgerKeyOf(a0) }));
    let byKey: V = js::or(js::and(idx, || idx.get(k::byKey)), || js::sets::new_map());
    let out: V = js::arrays::new(0);
    /* a key's one live row is its row whatever cancelled twin sits beside it (a hand row with a cancelled twin after it is byKey's no more) */
    let liveAt: V = js::sets::new_map();
    for s in js::arrays::Iter::of(js::or(js::and(book, || book.get(k::sales)), || js::arrays::new(0))) {
        if (s.t() && js::is_object(s)) && !(s.get(k::cancelled).t()) {
            let k: V = position::ovKey(s);
            js::sets::map_set(liveAt, k, js::add(js::or(js::sets::map_get(liveAt, k), || V::num(0.0)), V::num(1.0)));
        }
    }
    'c20: for s in js::arrays::Iter::of(js::or(js::and(book, || book.get(k::sales)), || js::arrays::new(0))) {
        if !s.t() || !js::is_object(s) { continue 'c20; }
        let why: V = importOf(s, js::objects::new(0)).get(k::refused);
        if why.t() && js::arrays::includes(ORDER_NOT_NEEDED(), why) { continue 'c20; }
        if s.get(k::rid).t() && js::sets::has(rids, s.get(k::rid).text()) { continue 'c20; }
        let k: V = position::ovKey(s);
        if js::sets::has(keys, k) && (js::same(js::sets::map_get(byKey, k), s) || js::is_n(js::sets::map_get(liveAt, k), 1.0)) { continue 'c20; }
        if s.get(k::rid).t() && js::objects::has(ORDERLESS_KNOWN(), js::key_of(s.get(k::rid))) { continue 'c20; }
        js::arrays::push_to(out, s);
    }
    return out;
}) }

/// What the module works out once, when the engine starts.
pub fn start() {
    unsafe { AGREED_ON_SITE__ = js::arrays::of(&[s!("acknowledged"), s!("ready")]); }
    unsafe { ORDER_NOT_NEEDED__ = js::arrays::of(&[s!("a purchase"), s!("a sale with no customer"), s!("a reward or loyalty unit the fold raised"), s!("cancelled"), s!("written off"), s!("no size or goods to carry")]); }
    unsafe { ORDERLESS_KNOWN__ = js::objects::lit(&[k::s053, k::s208, k::s234], &[s!("two live sales of one day and figure, which no order can tell apart (with s208)"), s!("two live sales of one day and figure, which no order can tell apart (with s053)"), s!("a line of a trip whose other line an order already names")]); }
}
