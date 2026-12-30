//! stages: THE ENTRY EACH ORDER STAGE MAKES (S1b of the Book plan): the Accept entry (the pending row, at the goods he set for that one order, its key, and
//! the floor no price goes under), the handover with its early redate (and the key given back when it is rejected), cash, Received (the claim's allocation
//! through the engine's claimAlloc), the close, the cancellation, the amendment, and the account claim's rows.
//!
//! PURE. No env, KV, D1, fetch or clock: the order, the book, the drafts the caller read and the moment all come in as arguments, and nothing it is handed is
//! changed. The Worker (src/orders.js) reads, calls these, and queues. The digest (stageDigest) and the drafter (draftRow) stay in src/drafter.js, and
//! withPending, heldFor and bandFor come from held.rs. Nothing under stmt/ may import it.

use super::{oneoff, position, held};
use crate::rt::{self as js, arrays, dates, funcs, host, json, objects, regex, sets, text, words::k, EMPTY, FALSE, NAN, NULL, TRUE, UNDEF, V};
use crate::{cat, list, obj, s, spread, take, val};

/// ---- WORDS AND FIGURES THE STAGES SHARE -------------------------------------------------------------------------------
pub fn rm(n: V) -> V {
    if js::abs(n.n() - js::round(n.n())) < 0.005 {
        text::of_number(js::round(n.n()))
    } else {
        n.fixed(2)
    }
}

pub fn chargeOf(b: V) -> V {
    if b.t() && b.get(k::delivery).is_num() && b.get(k::delivery).finite() && b.get(k::delivery).n() >= 0.0 {
        V::num(b.get(k::delivery).fix(2))
    } else {
        NULL
    }
}

/// Step 2: THE PRICE HE SETS ON THIS ONE ORDER at its acknowledgement, the goods to 2 dp. Absent, the
/// order's own total; present and not a figure above nothing, refused. The board, the tiers and the pricing state never move.
pub fn priceOf(b: V) -> V {
    if !b.t() || b.get(k::total).is_undef() || b.get(k::total).is_null() {
        return obj! { price: NULL };
    }
    let t = b.get(k::total);
    if !t.is_num() || !t.finite() || !(t.n() > 0.0) || t.n() > 1000000.0 {
        return obj! { error: "the price has to be a figure above nothing" };
    }
    obj! { price: t.fix(2) }
}

/// WHAT THEY OWE AT ONCE WITH THIS ORDER: the book's rows (the engine's partyOwedRM), the owner's agreed site orders whose row is not on the book yet, then
/// this order with its delivery. Everything counts until paid. A SHEET IS ONE VERDICT: its lines, placed or agreed and not yet on the book, count together at
/// their goods, the sheet's charge left out, so every line reads the same figure whichever is accepted first. The orders are the list the order was found in
/// (findOrder), never a second read. STEP 2: A PRICE HE SETS ON A LINE MOVES THE SHEET'S FIGURE: a line agreed at his price counts at it and a line still
/// placed at what it was placed at, so lines he prices differently can read different figures, each at the money it is agreed for. Offered again, an order
/// keeps the verdict it was agreed on, as it keeps its charge: it has no move left to carry a new one. A book with no TERMS decides nothing.
pub static AGREED_ON_SITE: js::Table = js::Table::of(|| list!["acknowledged", "ready"]);

pub fn lateHistory(book: V, owner: V, today: V, terms: V) -> V {
    js::tidy(|| {
        if !today.t() {
            return obj! { error: "the day was not read, so paid in advance after lateness cannot be decided: try again in a minute" };
        }
        let st = position::lateOffer(position::payDelays(book.get(k::sales).or(|| list![]), owner, today, terms), terms);
        let need = if terms.get(k::lateResetRepeat).is_num() { terms.get(k::lateResetRepeat) } else { val!(3.0) };
        if st.get(k::late).t() && st.get(k::run).lt(need) {
            obj! { prepay: TRUE, run: st.get(k::run), need }
        } else {
            obj! { prepay: FALSE }
        }
    })
}

/// THE ASSOCIATE REWARD AT AN ORDER. His reading, for Salt Admin behind Access only: the walk's progress, the
/// step at today's landed cost, and for one order (a preview's figures, or a row by rid) its margin at landed cost and whether it takes
/// them over: on top of the walk's PAID progress alone, so other unpaid orders are never counted ahead of it, at the lesser of today's
/// step and the row's own promise (rwdStep). The unit's amount is its cost less what he gave under their own price since the last
/// reward, never under nought. Nothing prices from it, and no figure of it travels to a customer: they are told one word (rwdOf).
/// R3 (plan version 6): an associate's referees' first weeks, for his reading alone: the code, the last day of the week and the orders counted
pub fn r3Weeks(book: V, owner: V, walk: V) -> V {
    js::tidy(|| {
        let state = book.get(k::state).or(|| obj! {});
        {
            let t = state
                .get(k::INTRODUCTIONS)
                .or(|| list![])
                .filter(&|e, _| e.t() && e.get(k::by).same(owner) && e.get(k::customer).is_text() && position::r3Link(state, e.get(k::customer)).same(e))
                .map(&|e, _| {
                    let end = position::r3Until(e);
                    let last = dates::to_iso(dates::new(js::date_parse(cat![end, "T00:00:00Z"]) - 86400000.0)).slice(0.0, 10.0);
                    obj! {
                        code: position::ownerCode(e.get(k::customer)),
                        since: e.get(k::since),
                        last,
                        orders: walk
                            .and(|| walk.get(k::r3))
                            .and(|| walk.get(k::r3).get(k::by))
                            .and(|| walk.get(k::r3).get(k::by).at(position::ownerCode(e.get(k::customer))))
                            .or(|| 0.0),
                    }
                });
            t.filter(&|w, _i| {
                let all = t;
                w.get(k::orders).n() > 0.0 || w.get(k::since).same(all.reduce(&|m, x, _| if x.get(k::since).gt(m) { x.get(k::since) } else { m }, EMPTY))
            })
        }
    })
}

/// a referee's order: whose first week it counts in, for his card (codes, behind Access). Under a partner introducer,
/// from the scheme's partner day, it counts only over the day's Median at its size (the engine's overMedian): a row on its own stamp, an order not
/// yet rowed on its size, goods and the Median handed in (`order`)
pub fn r3For(book: V, code: V, rid: V, day: V, order: V) -> V {
    js::tidy(|| {
        let state = book.get(k::state).or(|| obj! {});
        let link = position::r3Link(state, code);
        if !link.t() {
            return NULL;
        }
        let row = if rid.t() { book.get(k::sales).or(|| list![]).find(&|s, _| s.t() && s.get(k::rid).same(rid)) } else { NULL };
        let end = position::r3Until(link);
        let last = dates::to_iso(dates::new(js::date_parse(cat![end, "T00:00:00Z"]) - 86400000.0)).slice(0.0, 10.0);
        // an order not yet rowed: its Pending day
        let probe = row.or(|| {
            if day.is_text() && regex::test(r"^\d{4}-\d{2}-\d{2}$", "", day) {
                objects::assign_all(obj! { customer: code, date: day }, &[order.or(|| obj! {})])
            } else {
                NULL
            }
        });
        obj! {
            by: link.get(k::by),
            since: link.get(k::since),
            last,
            counts: if probe.t() {
                if position::r3Of(book, probe).same(link.get(k::by)) {
                    V::bool(position::overMedian(position::partnerGate(book, link.get(k::by)), probe))
                } else {
                    FALSE
                }
            } else {
                NULL
            },
        }
    })
}

/// the reward unit raised on an order of theirs, or null
pub fn unitOn(book: V, owner: V, rid: V) -> V {
    js::tidy(|| {
        let two = move |n: f64| -> f64 { js::fix(n, 2) };
        let unit = if rid.t() {
            book.get(k::sales).or(|| list![]).find(&|s, _| {
                s.t()
                    && s.get(k::rewardOf).t()
                    && s.get(k::rewardOf).same(rid)
                    && !s.get(k::cancelled).t()
                    && position::ownerCode(s.get(k::customer)).same(owner)
            })
        } else {
            NULL
        };
        if unit.t() {
            obj! {
                rid: unit.get(k::rid),
                cost: two(unit.get(k::cost).n()),
                given: two(unit.get(k::given).n0()),
                net: two(js::max(0.0, unit.get(k::cost).n() - unit.get(k::given).n0())),
                delivered: unit.get(k::deliveredQty).n() > 0.009,
            }
        } else {
            NULL
        }
    })
}

pub fn rewardReading(book: V, code: V, opts: V) -> V {
    js::tidy(|| {
        let opts = opts.given(|| obj! {});
        let owner = position::ownerCode(code);
        let acc = position::rewardAccount(book, owner, UNDEF, UNDEF);
        if !acc.get(k::associate).t() {
            return obj! {
                associate: FALSE,
                r3For: r3For(
                    book,
                    owner,
                    opts.get(k::rid).or(|| NULL),
                    opts.get(k::day).or(|| NULL),
                    if opts.get(k::qty).n() > 0.0 && opts.get(k::goods).n().is_finite() {
                        obj! { qty: opts.get(k::qty).n(), total: opts.get(k::goods).n(), medRM: opts.get(k::med), medQty: opts.get(k::qty).n() }
                    } else {
                        NULL
                    },
                ),
            };
        }
        // a stood-down associate earns nothing more (the engine's standDown), so no order of theirs is
        // read toward a unit or promised one at Accept (rewardCrossOf), and Salt Admin draws no meter for them
        let off = position::standDown(book.get(k::sales), owner);
        // a unit raised before that day still goes with its order (the fold hands it over), so the reading still names it
        if off.t() {
            return obj! {
                associate: TRUE,
                standDown: off,
                unit: unitOn(book, owner, opts.get(k::rid)),
                error: cat!["This associate stood down on ", off, ", with their first written-off sale, and earns no more reward."],
            };
        }
        let walk = position::rewardWalk(book, owner, UNDEF);
        if !walk.t() || walk.get(k::error).t() || walk.get(k::step).nil() {
            return obj! { associate: TRUE, error: walk.and(|| walk.get(k::error)).or(|| s!("This book states no step.")) };
        }
        let two = move |n: f64| -> f64 { js::fix(n, 2) };
        let out = obj! {
            associate: TRUE,
            departed: acc.get(k::departed).t(),
            times: walk.get(k::times),
            rate: walk.get(k::rate),
            step: walk.get(k::step),
            progress: walk.get(k::progress),
            next: walk.get(k::next),
            given: walk.get(k::given),
            net: two(js::max(0.0, walk.get(k::rate).n() - walk.get(k::given).n())),
            order: NULL,
            unit: NULL,
            r3: r3Weeks(book, owner, walk),
        };
        let row = if opts.get(k::rid).t() { book.get(k::sales).or(|| list![]).find(&|s, _| s.t() && s.get(k::rid).same(opts.get(k::rid))) } else { NULL };
        out.set(k::unit, if row.t() && row.get(k::rid).t() { unitOn(book, owner, row.get(k::rid)) } else { NULL });
        let qty: f64 = if row.t() { row.get(k::qty).n() } else { opts.get(k::qty).n() };
        let goods: f64 = if row.t() { position::txGoods(row) } else { opts.get(k::goods).n() };
        if !(qty > 0.0) || !goods.is_finite() || row.t() && !row.get(k::product).or(|| s!("salt")).is(s!("salt")) {
            return out;
        }
        let paid = if row.t() { position::txDates(row).get(k::fullPaid) } else { FALSE };
        // a partner's order counts only over the day's Median (the engine's overMedian): a row by rid on its own stamp, an order at Accept on the Median and
        // the day handed in (opts.med, opts.day; with no day it is read as on the day, the safe side). Under it, it reaches nothing and adds no margin. An
        // order for a friend, on his -R account from the scheme's friend day, counts at or over the Median (the engine's friendRow): the probe carries the
        // account the order books to (opts.party, else the code read), and the order says it is one (friend)
        let gate = position::partnerGate(book, owner);
        let probe = row.or(|| obj! {
            customer: if opts.get(k::party).is_text() && opts.get(k::party).t() { opts.get(k::party) } else { code },
            date: if opts.get(k::day).is_text() && opts.get(k::day).t() {
                opts.get(k::day)
            } else if gate.t() {
                gate.get(k::since)
            } else {
                NULL
            },
            qty,
            total: goods,
            medRM: opts.get(k::med),
            medQty: qty,
        });
        let under: bool = gate.t() && !position::overMedian(gate, probe);
        let friend: bool = gate.t() && position::friendRow(gate, probe);
        let own = if row.t() && !row.get(k::cost).nil() && row.get(k::qty).n() > 0.0 { position::txUnitCost(row, UNDEF) } else { NULL };
        let promised = if row.t() && row.get(k::rwdRate).n() > 0.0 { V::num(row.get(k::rwdRate).n()) } else { NULL };
        // a row stamped at Accept is measured at the lesser of its own cost and the rate the promise was made at, so a lot landing after Accept never clears it
        let unitCost: f64 = if !own.nil() {
            if !promised.nil() && promised.lt(own) {
                promised.n()
            } else {
                own.n()
            }
        } else if !promised.nil() {
            promised.n()
        } else if opts.get(k::unitCost).n() > 0.0 {
            opts.get(k::unitCost).n()
        } else {
            walk.get(k::rate).n()
        };
        let margin: f64 = if under { 0.0 } else { two(goods - qty * unitCost) };
        let step = if row.t() && row.get(k::rwdStep).n() > 0.0 { V::num(js::min(row.get(k::rwdStep).n(), walk.get(k::step).n())) } else { walk.get(k::step) };
        let before = walk.get(k::progress); // a paid row is in it already, so its margin is not added
        let reaches: bool = !paid.t() && js::add(before, margin).n() >= step.n() - 0.005;
        out.set(
            k::order,
            objects::assign_all(
                obj! {
                    rid: if row.t() { row.get(k::rid) } else { NULL },
                    margin,
                    paid,
                    step,
                    rate: two(unitCost),
                    reaches: if reaches { V::bool(!under) } else { FALSE },
                    short: if paid.t() { val!(0.0) } else { V::num(two(js::max(0.0, step.n() - before.n() - margin))) },
                },
                &[if under { obj! { under: TRUE } } else { obj! {} }, if friend { obj! { friend: TRUE } } else { obj! {} }],
            ),
        );
        out
    })
}

/// THE LOYALTY UNIT AT AN ORDER: a customer's walk (the engine's loyaltyWalk) and, for one
/// order (a preview's size, goods and card, or a row by rid), whether it takes them to the next `every` units: on top of the walk's PAID units alone,
/// at or above their own price for that size (the card at Accept, the row's listRM over listQty after), and only while they are not paused today.
/// Nothing prices from it and no figure of it reaches a customer but the share of the next unit the publish seals.
pub fn loyalReading(book: V, code: V, opts: V) -> V {
    js::tidy(|| {
        let opts = opts.given(|| obj! {});
        let owner = position::ownerCode(code);
        let walk = position::loyaltyWalk(book, owner, opts.get(k::today).or(|| UNDEF));
        if !walk.t() || !walk.get(k::walks).t() {
            return obj! { walks: FALSE, why: if walk.t() { walk.get(k::why) } else { NULL } };
        }
        let out = obj! {
            walks: TRUE,
            every: walk.get(k::every),
            since: walk.get(k::since),
            earned: walk.get(k::earned),
            units: walk.get(k::units),
            next: walk.get(k::next),
            paused: walk.get(k::paused),
            why: walk.get(k::why),
            order: NULL,
            unit: NULL,
        };
        let row = if opts.get(k::rid).t() { book.get(k::sales).or(|| list![]).find(&|s, _| s.t() && s.get(k::rid).same(opts.get(k::rid))) } else { NULL };
        let unit = if row.t() && row.get(k::rid).t() {
            book.get(k::sales).or(|| list![]).find(&|s, _| s.t() && s.get(k::rewardOf).same(row.get(k::rid)) && s.get(k::loyal).t() && !s.get(k::cancelled).t())
        } else {
            NULL
        };
        if unit.t() {
            out.set(k::unit, obj! { rid: unit.get(k::rid), cost: js::fix(unit.get(k::cost).n(), 2), delivered: unit.get(k::deliveredQty).n() > 0.009 });
        }
        let qty: f64 = if row.t() { row.get(k::qty).n() } else { opts.get(k::qty).n() };
        let goods: f64 = if row.t() { position::txGoods(row) } else { opts.get(k::goods).n() };
        if !(qty > 0.0) || !goods.is_finite() || row.t() && !row.get(k::product).or(|| s!("salt")).is(s!("salt")) {
            return out;
        }
        let list = if row.t() {
            if row.get(k::listRM).n() > 0.0 {
                V::num(row.get(k::listRM).n() * qty / (if row.get(k::listQty).n() > 0.0 { row.get(k::listQty).n() } else { qty }))
            } else {
                NULL
            }
        } else if opts.get(k::card).n() > 0.0 {
            V::num(opts.get(k::card).n())
        } else {
            NULL
        };
        let at: bool = !list.nil() && goods >= list.n() - 0.005;
        let paid = if row.t() { position::txDates(row).get(k::fullPaid) } else { FALSE };
        let reaches: bool = !paid.t() && at && !walk.get(k::paused).t() && js::add(walk.get(k::units), qty).n() >= walk.get(k::every).n() - 1e-9;
        out.set(
            k::order,
            obj! {
                rid: if row.t() { row.get(k::rid) } else { NULL },
                qty,
                at,
                paid,
                reaches,
                short: if paid.t() { val!(0.0) } else { V::num(js::fix(js::max(0.0, walk.get(k::every).n() - walk.get(k::units).n() - qty), 2)) },
            },
        );
        out
    })
}

/// the verdict at Accept: { cross, step, rate } for an associate, the step it is promised at; { cross, loyal } for a customer's loyalty unit
/// (opts: their card at the size, and today, Kuala Lumpur's day)
pub fn rewardCrossOf(book: V, code: V, qty: V, goods: V, unitCost: V, opts: V) -> V {
    js::tidy(|| {
        let opts = opts.given(|| obj! {});
        let r = rewardReading(book, code, obj! { qty, goods, unitCost, med: opts.get(k::med), day: opts.get(k::day), party: opts.get(k::party) });
        if r.get(k::associate).t() {
            return if !r.get(k::error).t() && !r.get(k::departed).t() && r.get(k::order).t() && r.get(k::order).get(k::reaches).t() {
                obj! { cross: TRUE, step: r.get(k::order).get(k::step), rate: r.get(k::order).get(k::rate) }
            } else {
                obj! { cross: FALSE }
            };
        }
        let l = loyalReading(book, code, obj! { qty, goods, card: opts.get(k::card), today: opts.get(k::today) });
        if l.get(k::walks).t() && l.get(k::order).t() && l.get(k::order).get(k::reaches).t() {
            obj! { cross: TRUE, loyal: TRUE }
        } else {
            obj! { cross: FALSE }
        }
    })
}

/// THE ONE WORD THE ORDER CARRIES (CUSTOMER_FIELDS), from the book on the return leg: "given" once a reward row names the order's row (terminal),
/// null to clear a "cross" that no longer holds (another order of theirs crossed first, or a payment of theirs was undone), else nothing to say.
/// A new lot never clears it: the promise is the row's rwdStep.
pub fn rwdOf(book: V, row: V, now: V, today: V) -> V {
    js::tidy(|| {
        if !row.t() || !row.get(k::product).or(|| s!("salt")).is(s!("salt")) {
            return UNDEF;
        }
        if !row.get(k::rid).t() {
            return UNDEF;
        }
        let own = position::ownerCode(row.get(k::customer)); // R3: the associate's unit raised on a referee's order is never the referee's word
        let units = book.get(k::sales).or(|| list![]).filter(&|s, _| {
            s.t()
                && s.get(k::rewardOf).t()
                && s.get(k::rewardOf).same(row.get(k::rid))
                && !s.get(k::cancelled).t()
                && position::ownerCode(s.get(k::customer)).same(own)
        });
        if units.some(&|s, _| s.get(k::deliveredQty).n() > 0.009) {
            return if now.is(s!("given")) {
                UNDEF
            } else {
                s!("given") // given once the unit is handed over (Fable's review)
            };
        }
        // raised and waiting for its handover: the word stands
        if js::t(units.len()) {
            return UNDEF;
        }
        if !now.is(s!("cross")) {
            return UNDEF;
        }
        if position::txDates(row).get(k::fullPaid).t() {
            return NULL;
        }
        // a loyalty unit's cross (rwdLoyal on the row) holds while it is at their price, they are not paused, and no other order crossed first
        let r = if row.get(k::rwdLoyal).t() {
            loyalReading(book, row.get(k::customer), obj! { rid: row.get(k::rid), today })
        } else {
            rewardReading(book, row.get(k::customer), obj! { rid: row.get(k::rid) })
        };
        if r.get(k::order).t() && r.get(k::order).get(k::reaches).t() {
            UNDEF
        } else {
            NULL
        }
    })
}

pub fn advanceOf(book: V, o: V, code: V, delivery: f64, ctx: V) -> V {
    js::tidy(|| {
        if ctx.get(k::again).t() {
            return obj! { prepay: o.get(k::prepay).t(), owedWith: NULL, ceiling: NULL };
        }
        let terms = book.get(k::state).and(|| book.get(k::state).get(k::TERMS)).or(|| obj! {});
        let ceiling = if terms.get(k::ceiling).is_num() && terms.get(k::ceiling).finite() { terms.get(k::ceiling) } else { NULL };
        if ceiling.nil() {
            return obj! { prepay: FALSE, owedWith: NULL, ceiling: NULL };
        }
        if !ctx.get(k::orders).is_arr() {
            return obj! { error: "the site's orders were not read, so paid in advance cannot be decided: try again in a minute" };
        }
        let owner = position::ownerCode(code);
        let keys = sets::set_of(book.get(k::sales).or(|| list![]).map(&|s, _| position::ovKey(s)));
        let onBook = move |k: V, p: V| -> bool { k.t() && (sets::has(keys, k) || sets::has(keys, position::ovRekey(k, p))) };
        let onSheet = move |x: V| -> bool { o.get(k::sheet).t() && x.get(k::sheet).same(o.get(k::sheet)) && x.get(k::u).same(o.get(k::u)) };
        let mineToo = ctx.get(k::orders).filter(&|x, _| !x.get(k::id).same(o.get(k::id)) && x.get(k::code).t() && position::ownsCode(owner, x.get(k::code)));
        let agreed: f64 = mineToo
            .filter(&|x, _| !onSheet(x) && AGREED_ON_SITE.includes(x.get(k::status)) && !onBook(x.get(k::ledgerKey), x.get(k::product)))
            .sum(&|a, x, _| a + js::max(0.0, x.get(k::total).n0() + x.get(k::delivery).n0() - x.get(k::paid).n0() - x.get(k::credit).n0()), 0.0);
        let sheet = mineToo.filter(&|x, _| {
            onSheet(x) && (x.get(k::status).is(s!("placed")) || AGREED_ON_SITE.includes(x.get(k::status)) && !onBook(x.get(k::ledgerKey), x.get(k::product)))
        });
        let lines: f64 = sheet.sum(&|a, x, _| a + js::max(0.0, x.get(k::total).n0() - x.get(k::paid).n0() - x.get(k::credit).n0()), 0.0);
        // judged on what is left after their credit (ctx.credit), which is paid already
        let mine: f64 = js::max(0.0, o.get(k::total).n0() + (if js::t(sheet.len()) { 0.0 } else { js::or0(delivery) }) - ctx.get(k::credit).n0());
        let owedWith: f64 = js::fix(position::partyOwedRM(book.get(k::sales), owner) + agreed + lines + mine, 2);
        // V5b2c: a customer who has EVER paid late pays in advance until three payments
        // in a row are on time. It reads the engine's lateOffer, the one state machine, over payDelays on the book's rows: on time is
        // within the term, a paid-in-advance order counts once handed over, an amount open past the term is late today.
        let late = lateHistory(book, owner, ctx.get(k::today), terms);
        if late.get(k::error).t() {
            return late;
        }
        obj! {
            prepay: if owedWith > js::add(ceiling, 0.004).n() { TRUE } else { late.get(k::prepay) },
            owedWith,
            ceiling,
            late: if late.get(k::prepay).t() { late } else { NULL },
        }
    })
}

/// the refusal a tap gives when its payment would take the row past what it can still take. A claim of
/// theirs is also told how it is answered: Received, on the book already, which the site takes only once its order has
/// heard of the money (the return leg, in the minute after the mirror is re-seeded), or Not found
pub fn pastRoom(room: V, o: V, entry: V, word: V, claim: V, overOk: V) -> V {
    let r = if room.t() { room.call(&[ledgerKeyOf(o), entry]) } else { NULL };
    let rm: f64 = entry.and(|| entry.get(k::payload)).or(|| obj! {}).get(k::cash).n0();
    if !r.t() || !(rm > js::add(r.get(k::left), 0.004).n()) {
        return NULL;
    }
    let due: f64 = js::fix(o.get(k::total).n() + o.get(k::delivery).n0() - o.get(k::paid).n0() - o.get(k::credit).n0(), 2);
    // cash past what the row owes is a refund the fold raises, so it passes while nothing else is on its way to the row
    // and the row owes what the order does, so the refund he is told is the one the fold raises
    if overOk.t() && !(r.get(k::on).n() > 0.004) && js::abs(r.get(k::left).n() - due) < 0.005 {
        return NULL;
    }
    obj! {
        status: 409.0,
        error: cat![
            "the row owes ",
            r.get(k::owes).fixed(2),
            if r.get(k::on).n() > 0.004 {
                cat![", and ", r.get(k::on).fixed(2), " of it is on its way already, received or waiting under Approve and not folded yet"]
            } else {
                EMPTY
            },
            ", so ",
            js::fixed(rm, 2),
            " ",
            word,
            " would pay it past what it owes",
            if r.get(k::left).n() > 0.004 { cat![": ", r.get(k::left).fixed(2), " is what it can still take"] } else { EMPTY },
            if claim.t() {
                cat![
                    ". ",
                    if r.get(k::on).n() > 0.004 {
                        s!("Once that is folded, answer")
                    } else if rm > due + 0.004 {
                        s!("Answer")
                    } else {
                        s!("Within the minute its order hears of the book: then answer")
                    },
                    " it Received, on the book already, if you recorded it, or Not found",
                ]
            } else {
                EMPTY
            },
        ],
    }
}

pub fn claimOrderFlight(sales: V, orders: V, u: V, by: V, off: V) -> V {
    js::tidy(|| {
        let by = by.given(|| obj! {});
        let off = off.given(|| sets::new_set());
        let cash = obj! {};
        let ready = list![];
        let add = move |k: V, mut rm: f64| {
            rm = js::fix(rm, 2);
            if k.t() && rm > 0.004 {
                by.put(k, js::add(by.at(k).or(|| 0.0), rm).fix(2));
            }
        };
        let done = sets::set_of(orders.filter(&|o, _| o.get(k::u).same(u) && o.get(k::status).is(s!("done"))).map(&|o, _| o.get(k::id)));
        let byRid = sets::new_map();
        for s in sales.iter() {
            let k = position::ovKey(s);
            cash.put(k, js::add(cash.at(k).or(|| 0.0), s.get(k::cash).n0()));
            if s.t() && s.get(k::rid).t() {
                sets::map_set(byRid, s.get(k::rid), s);
            }
        }
        for o in orders.iter() {
            if !o.get(k::u).same(u)
                || !o.get(k::ledgerKey).t()
                || sets::has(off.on(k::has), o.get(k::id))
                || list!["cancelled", "declined"].includes(o.get(k::status))
            {
                continue;
            }
            // V4a: the row's key as the book names it, whether or not the pass has reached the order; item 3A: by its rid first
            let lk = rowKeyFor(o, obj! { byRid });
            if o.get(k::status).is(s!("ready")) {
                ready.push(lk);
            }
            // the row's cash holds their credit too (Fable)
            add(
                lk,
                if sets::has(done, o.get(k::id)) {
                    o.get(k::paid).n0() - o.get(k::queued).or(|| obj! {}).get(k::paid).n0()
                } else {
                    o.get(k::paid).n0() + o.get(k::credit).n0() + o.get(k::claimed).n0() - js::n_or0(cash.at(lk))
                },
            );
        }
        obj! { by, ready }
    })
}

pub fn claimRows(book: V, c: V, fl: V) -> V {
    js::tidy(|| {
        let sales = book.get(k::sales).or(|| list![]).map(&|s, _| {
            let on = fl.and(|| fl.get(k::by).at(position::ovKey(s)));
            if on.t() {
                objects::merge(&[s, obj! { cash: js::add(s.get(k::cash).n0(), on).fix(2) }])
            } else {
                s
            }
        });
        let alloc = position::claimAlloc(sales, c.get(k::code), c.get(k::amount).n(), fl.and(|| fl.get(k::ready)));
        let date = klDate(dates::from(c.get(k::at)));
        let method = cat![c.get(k::method), if c.get(k::account).t() { cat![" via ", c.get(k::account)] } else { EMPTY }];
        let entries = alloc.get(k::rows).map(&|r, i| obj! {
            at: dates::to_iso(dates::new(js::date_parse(c.get(k::at)) + i)),
            r#type: "SELL",
            party: r.get(k::party),
            qty: 0.0,
            total: r.get(k::rm),
            status: "Payment",
            by: "customer",
            claim: TRUE,
            claimId: c.get(k::id),
            raw: cat!["Payment of ", r.get(k::rm), " on ", r.get(k::party), ", against the account (claim ", c.get(k::id), "), by ", method],
            payload: obj! {
                mode: "amend",
                kind: "Fulfilment",
                direction: "SELL",
                party: r.get(k::party),
                rid: r.get(k::rid).or(|| NULL),
                orderKey: r.get(k::key),
                orderCode: NULL,
                linkTo: NULL,
                assoc: NULL,
                downstream: NULL,
                date,
                qty: 0.0,
                total: 0.0,
                cash: r.get(k::rm),
                kg: 0.0,
                note: cat!["Paid on the statements site against the account, by ", method, "."],
            },
        });
        obj! { alloc, entries }
    })
}

/// The amendment as a Correction restating the row's size, the goods' price and the delivery charge.
pub fn amendEntry(order: V, code: V, figs: V, was: V, now: V, mode: V) -> V {
    js::tidy(|| {
        let at = atOf(now);
        let books = partyOnBook(order, code);
        let said = list!["qty", "total", "delivery"].filter(&|k, _| js::abs(figs.at(k).n() - was.at(k).n()) > 0.0004).map(&|k, _| {
            cat![
                if k.is(s!("qty")) {
                    s!("size ")
                } else if k.is(s!("total")) {
                    s!("goods ")
                } else {
                    s!("delivery ")
                },
                was.at(k),
                " to ",
                figs.at(k),
            ]
        });
        // a change of way; on goods already out it restates the row's handover, before any it is the order's alone
        let way = if mode.is(s!("deliver")) {
            s!("delivered")
        } else if mode.is(s!("collect")) {
            s!("collected")
        } else {
            NULL
        };
        if way.t() {
            said.push(cat!["way ", if order.get(k::mode).is(s!("deliver")) { s!("delivered") } else { s!("collected") }, " to ", way]);
        }
        let fields = obj! { qty: figs.get(k::qty), total: figs.get(k::total), delivery: figs.get(k::delivery) };
        if way.t() && order.get(k::moved).n0() > 0.0004 {
            fields.set(k::handover, way);
        }
        let entry = obj! {
            at: dates::to_iso(at),
            r#type: "SELL",
            party: books,
            qty: figs.get(k::qty),
            total: figs.get(k::total),
            status: "Amendment",
            raw: cat!["Amended ", books, ", order ", order.get(k::id), ": ", said.join(s!(", "))],
            payload: obj! {
                mode: "amend",
                kind: "Correction",
                direction: "SELL",
                party: books,
                rid: ridFor(order),
                orderKey: ledgerKeyOf(order),
                orderCode: NULL,
                linkTo: NULL,
                assoc: NULL,
                downstream: NULL,
                date: klDate(at),
                qty: 0.0,
                total: 0.0,
                cash: 0.0,
                kg: 0.0,
                fields,
                note: cat!["Amended after Accept for order ", order.get(k::id), ": ", said.join(s!(", ")), "."],
            },
        };
        // THE CHANGE OF WAY IS KEPT ON THE CORRECTION ITSELF, beside its fields: a row says no way until goods go out, so an undo, a rejection or the
        // same change sent again could not say which way the order goes back to, or on to
        if way.t() {
            let was = if order.get(k::mode).is(s!("deliver")) { s!("deliver") } else { s!("collect") };
            entry.get(k::payload).set(k::way, obj! { was, to: mode });
        }
        entry
    })
}

/// IT IS THE ENGINE'S ovKey AND NOTHING ELSE: `${party}|${date}|${total}`, the total as the row
/// carries it. It was written here with toFixed(2) and every amendment missed its row by the two
/// noughts, which is the sort of thing that only shows when the chain is driven end to end.
/// AND ovKey BUILDS IT, from the goods, the carriage and the product the row will carry, so the key
/// and the row cannot part: `party|date|amount` on salt, as it always was, and `|product` after it on any other book.
pub fn orderKeyFor(code: V, date: V, total: V, product: V, delivery: V) -> V {
    position::ovKey(obj! { customer: code, date, total, delivery, product })
}

/// the instant a stage is dated: the caller's own (a Date, or what new Date reads), else the engine's one clock
pub fn atOf(now: V) -> V {
    if dates::is(now) {
        now
    } else {
        dates::from(now.or(|| position::now()))
    }
}

/// the Kuala Lumpur day, as the eight-hour shift the engine uses elsewhere: right on every instant from 1982 to the year 9999 (Malaysia has kept UTC+8
/// since 01 Jan 1982 and has no summer time). An instant that is no date reads "Invalid Date"
pub fn klDate(now: V) -> V {
    let t: f64 = dates::get_time(atOf(now));
    if t.is_nan() {
        s!("Invalid Date")
    } else {
        dates::to_iso(dates::new(t + 8.0 * 3600000.0)).slice(0.0, 10.0)
    }
}

/// ---- THE DAY OF THE SALE (plan version 4, part 3c, Fable's F2) -----------------------------------------------------------
/// His stall sale may be dated the day it happened, on his road alone and only with Handed over and paid now, so one day rides
/// every stage: the pending row, the handover (here and on the Counter, movedOn) and the payment, and nothing reads late. Bounded:
/// not after today, at most ON_DAYS back, not before ON_SINCE (the reward and loyalty walks' start), and not before the book's
/// newest lot of it, so the Floor and the cost are the day's as they are today's. `newest` is that lot's day, or null.
pub const ON_SINCE: V = s!("2026-10-21");

pub const ON_DAYS: f64 = 30.0;

pub fn isDay(v: V) -> bool {
    let _r = js::Region::new();
    regex::test(r"^[0-9]{4}-[0-9]{2}-[0-9]{2}$", "", v.or(|| EMPTY).text())
        && !js::date_parse(cat![v, "T00:00:00Z"]).is_nan()
        && dates::to_iso(dates::from(cat![v, "T00:00:00Z"])).slice(0.0, 10.0).same(v)
}

pub fn dayBack(today: V, n: f64) -> V {
    let d = dates::from(cat![today, "T00:00:00Z"]);
    dates::set_day_of_month(d, dates::day_of_month(d) - n);
    dates::to_iso(d).slice(0.0, 10.0)
}

pub fn onFault(on: V, today: V, newest: V, theirs: V) -> V {
    if !isDay(on) {
        return s!("the day of the sale is a date");
    }
    if on.gt(today) {
        return s!("the day of the sale cannot be after today");
    }
    if on.lt(dayBack(today, ON_DAYS)) {
        return cat!["a sale is dated at most ", ON_DAYS, " days back"];
    }
    if on.lt(ON_SINCE) {
        return s!("a sale is dated 21 Oct 2026 or after");
    }
    if isDay(newest) && on.lt(newest) {
        return cat!["the newest lot of it came in on ", newest, ", so the sale is dated that day or after"];
    }
    // Fable's review: and not before their own newest salt row (`theirs`), since the reward and loyalty walks read their rows in the order paid
    if isDay(theirs) && on.lt(theirs) {
        return cat!["their newest salt sale is dated ", theirs, ", so this one is dated that day or after"];
    }
    EMPTY
}

/// Fable's review: HIS DAY HOLDS ONLY ON THE DAY HE PLACED IT, where Handed over and paid now runs; an order left Placed and agreed later, or
/// paid and handed over on a later day, is dated as that day, so nothing is recorded as done on a day it was not
pub fn onLive(order: V, at: V) -> bool {
    let _r = js::Region::new();
    order.t() && isDay(order.get(k::on)) && order.get(k::at).t() && klDate(at).same(klDate(dates::from(order.get(k::at))))
}

/// ---- ONE SHEET, ONE TRIP (one delivery for a trip of several books) ----------------
/// The delivered lines of one sheet of theirs are one trip: the Desk names it from the sheet (the same id for every line, nothing stored on the order),
/// its one delivery rides the sheet's first line still standing (by id), and a line joins it only on the day its siblings' rows are dated, since a
/// trip is one day's (the engine's tripFault). `orders` is every order the site handed over.
pub fn tripOf(o: V) -> V {
    js::tidy(|| {
        if !o.t() || !o.get(k::mode).is(s!("deliver")) || !o.get(k::sheet).is_text() || !o.get(k::sheet).t() {
            return NULL;
        }
        let h = crate::hand::trip_name(o.get(k::sheet));
        h
    })
}

pub fn tripLines(o: V, orders: V) -> V {
    js::tidy(|| {
        if tripOf(o).t() {
            list![o]
                .concat(&[orders.or(|| list![]).filter(&|x, _| {
                    x.t()
                        && !x.get(k::id).same(o.get(k::id))
                        && x.get(k::u).same(o.get(k::u))
                        && x.get(k::sheet).same(o.get(k::sheet))
                        && x.get(k::mode).is(s!("deliver"))
                        && !list!["cancelled", "declined"].includes(x.get(k::status))
                })])
                .sort(&|a, b| position::textOrder(a.get(k::id).text(), b.get(k::id).text()))
        } else {
            list![o]
        }
    })
}

pub fn tripCarrier(o: V, orders: V) -> V {
    js::tidy(|| tripLines(o, orders).nth(0.0))
}

/// the day an order's stages are dated: its own day of the sale, on the day he placed it, else the day of the stage
pub fn dayOf(order: V, at: V) -> V {
    if onLive(order, at) {
        order.get(k::on)
    } else {
        klDate(at)
    }
}

/// ---- ON BEHALF OF A FRIEND ----------------------------
/// An associate's own order and one placed for somebody else are no longer told apart by what they
/// buy; they tick it, and a ticked order books to their `<CODE>-R` bucket exactly as a phone-entered
/// downsell does. NOTHING HERE DOES THE BOOKING: the entry carries `stream: "R2"` and `assoc`, which
/// is the shape the drafter already takes, and the drafter calls the engine's own bookR2. A second
/// copy of that rule would be a second kind of downsell in the book.
///
/// THE KEY NAMES THE ROW AS IT WILL STAND, so it is built on the BUCKET, because that is the party
/// the fold will write. Built on the associate's own code, every later amendment would miss its row.
pub fn bucketFor(code: V) -> V {
    position::bookR2(obj! {}, s!("customer"), code, NULL).get(k::customer)
}

pub fn partyOnBook(order: V, code: V) -> V {
    if order.t() && order.get(k::forFriend).t() {
        bucketFor(code)
    } else {
        code
    }
}

/// THE KEY AN ORDER NAMES ITS ROW BY, for every stage it builds and every road here that looks the row up: its own
/// ledgerKey, given the product's tail where it lacks one, so an order still holding the old shape never
/// names a salt twin's row by the old shape
pub fn ledgerKeyOf(order: V) -> V {
    position::ovRekey(order.and(|| order.get(k::ledgerKey)), order.and(|| order.get(k::product))).or(|| NULL)
}

/// EVERY ORDER FOLLOWS ITS ROW BY RID. The one reader of an order's row: the row its
/// `rid` names, while that row is live and of the order's own book, and its key the row's key AS IT STANDS, so a Correction that moved the key moves no
/// order off its row; else, as before, the row its key names (`byKey`, rowIndex's). A rid naming a cancelled row falls back to the key, so a row he
/// cancelled and booked again reads as it always did (Opus's M1: a rid moves only by a mark naming the old and the new). `idx` is { byKey, byRid }
/// (Maps); `tally`, when given, is a Map of reader to the ids of the orders read by key that should have named their row by rid (accepted, not a
/// test, not ended, their row on the book), which the seven days before version B count. ADDITIVE: an order with no rid reads exactly as before.
pub fn ridLive(o: V, idx: V) -> V {
    let r = if o.t() && o.get(k::rid).is_text() && o.get(k::rid).t() && idx.t() && idx.get(k::byRid).t() {
        sets::map_get(idx.get(k::byRid).on(k::get), o.get(k::rid))
    } else {
        NULL
    };
    // Fable's M1: and of the order's own account, its code or their bucket: a row moved to another party never takes this order's moves
    if r.t()
        && !r.get(k::cancelled).t()
        && r.get(k::product).or(|| s!("salt")).same(o.and(|| o.get(k::product)).or(|| s!("salt")))
        && o.get(k::code).t()
        && position::ownerCode(r.get(k::customer)).same(o.get(k::code))
    {
        r
    } else {
        NULL
    }
}

pub fn rowFor(o: V, idx: V, tally: V, reader: V) -> V {
    let r = ridLive(o, idx);
    if r.t() {
        return obj! { row: r, k: position::ovKey(r), by: "rid" };
    }
    let k = ledgerKeyOf(o);
    let row = if k.t() && idx.t() && idx.get(k::byKey).t() { sets::map_get(idx.get(k::byKey), k).or(|| NULL) } else { NULL };
    if tally.t() && row.t() && o.t() && !o.get(k::test).t() && !list!["cancelled", "declined", "placed"].includes(o.get(k::status)) {
        let l = sets::map_get(tally.on(k::get), reader.or(|| s!("?"))).or(|| sets::new_set());
        sets::map_set(tally.on(k::set), reader.or(|| s!("?")), sets::add(l.on(k::add), o.get(k::id)));
    }
    obj! { row, k, by: "key" }
}

/// the key an order's row is read by, for a reader that holds key-indexed figures (the open rows, money on its way): the rid's row's key when live, else its
/// own
pub fn rowKeyFor(o: V, idx: V) -> V {
    rowFor(o, idx, UNDEF, UNDEF).get(k::k)
}

/// the one live row a tap reads for an order: its rid's, else the first live row its key names, as before
pub fn orderRow(book: V, o: V) -> V {
    js::tidy(|| {
        let sales = book.and(|| book.get(k::sales)).or(|| list![]);
        let byRid = sets::new_map();
        if o.t() && o.get(k::rid).t() {
            for s in sales.iter() {
                if s.t() && s.get(k::rid).same(o.get(k::rid)) {
                    sets::map_set(byRid, s.get(k::rid), s);
                }
            }
        }
        let r = ridLive(o, obj! { byRid });
        if r.t() {
            return r;
        }
        let k = ledgerKeyOf(o);
        sales.find(&|s, _| s.t() && !s.get(k::cancelled).t() && position::ovKey(s).same(k))
    })
}

/// rowRoom reads a row by the rid an entry names: a tap with no entry of its own names the order's
pub fn ridOwn(o: V) -> V {
    if ridFor(o).t() {
        obj! { at: EMPTY, payload: obj! { rid: ridFor(o) } }
    } else {
        NULL
    }
}

/// the rid a stage entry carries, so the drafter finds the row by rid first (findRow), as the fold does
pub fn ridFor(o: V) -> V {
    if o.t() && o.get(k::rid).is_text() && regex::test(r"^[a-z]\d{1,6}$", "i", o.get(k::rid)) {
        o.get(k::rid)
    } else {
        NULL
    }
}

/// A ROW'S NEW NAME IS NEVER ANOTHER ROW'S. An amendment, a close or an early
/// handover's redate moves the key its row is named by (party, day, goods and delivery, book), and the book names one row a key: where the
/// moved key is already another row's (live or ended, as Accept reads a twin), both rows stick, every later stage of both is refused and
/// the tie-out names neither. The row that already carries `key`; null when the key does not move, or no other row carries it.
pub fn keyClash(book: V, o: V, key: V) -> V {
    js::tidy(|| {
        let own = ledgerKeyOf(o);
        if !key.t() || !own.t() || key.same(own) {
            return NULL;
        }
        // item 3A (Fable's L6): the order's own row, named by its rid, is never its own twin
        book.and(|| book.get(k::sales))
            .or(|| list![])
            .find(&|s, _| s.t() && position::ovKey(s).same(key) && !(o.get(k::rid).t() && s.get(k::rid).same(o.get(k::rid))))
            .or(|| NULL)
    })
}

pub fn clashError(row: V, what: V) -> V {
    obj! {
        status: 409.0,
        twin: TRUE,
        error: cat![
            "a sale of theirs on the book",
            if row.get(k::rid).t() { cat![", ", row.get(k::rid), ","] } else { EMPTY },
            " is on that day at that figure, and the book keeps one row of it a day: ",
            what,
        ],
    }
}

/// The pending row an acknowledged order becomes: agreed, nothing paid, nothing moved.
pub fn pendingEntry(order: V, code: V, now: V) -> V {
    let at = atOf(now);
    let date = dayOf(order, at); // plan version 4: the day of the sale he set, else the acknowledgement's
    let delivery: f64 = js::n_or0(order.get(k::delivery));
    // THE ROW TAKES THE GOODS AND THE CARRIAGE APART, and the KEY keeps them together.
    // The site has always kept them apart (stmt/page.js prints "x for the goods and amount y delivery")
    // and this is where they were folded back into one figure on the way to the book. The row now
    // carries what the site sent; the order key is still what the customer agreed to pay, which is the
    // two together, because that key is written onto a LIVE order and a key that moved would orphan
    // every order in flight.
    let goods: f64 = js::fix(order.get(k::total).n(), 2);
    let owed: f64 = js::add(order.get(k::total), delivery).fix(2);
    let friend: bool = order.get(k::forFriend).t();
    let books = partyOnBook(order, code);
    // the general location the customer typed stays on the site, on his card: a note reaches the
    // committed book, and free text a customer typed is the one thing here that could carry a street
    let note = cat![
        "Ordered on the statements site, order ",
        order.get(k::id),
        ", acknowledged",
        if friend {
            cat![", on behalf of a friend", if order.get(k::buyer).t() { cat![", their customer ", order.get(k::buyer)] } else { EMPTY }]
        } else {
            EMPTY
        },
        if order.get(k::mode).is(s!("deliver")) { s!(", to be delivered") } else { s!(", to collect") },
        if delivery > 0.0 { cat![", delivery ", delivery] } else { EMPTY },
        // a price he set on this order at its acknowledgement, and what they placed at. Never of an order past the list, which
        // was asked for and placed at no figure: the row of his offer on one would read "placed at 0", and a take's row is his offer's
        if order.get(k::asked).is_num() && order.get(k::asked).n() > 0.004 && js::abs(order.get(k::asked).n() - goods) > 0.004 {
            cat![", priced at ", goods, " on this order, placed at ", order.get(k::asked)]
        } else {
            EMPTY
        },
        // the day they asked for rides as fixed words, never their text; the row stays dated at the acknowledgement
        if regex::test(r"^[0-9]{4}-[0-9]{2}-[0-9]{2}$", "", order.get(k::wantBy).or(|| EMPTY)) { cat![", wanted by ", order.get(k::wantBy)] } else { EMPTY },
        ". Nothing paid and nothing handed over yet.",
    ];
    let raw = cat![
        "SELL ",
        books,
        " ",
        order.get(k::qty),
        " ",
        order.get(k::product).or(|| s!("salt")),
        " ",
        owed,
        ", nothing paid, nothing moved (order ",
        order.get(k::id),
        ")",
    ];
    obj! {
        at: dates::to_iso(at),
        r#type: "SELL",
        party: books,
        qty: order.get(k::qty),
        total: goods,
        status: "Pending",
        raw,
        orderKey: orderKeyFor(books, date, V::num(goods), order.get(k::product).or(|| s!("salt")), V::num(delivery)),
        payload: obj! {
            mode: "new",
            product: order.get(k::product).or(|| s!("salt")),
            direction: "SELL",
            party: code,
            newId: NULL,
            date,
            qty: order.get(k::qty),
            total: goods,
            delivery,
            cash: 0.0,
            kg: 0.0,
            // plan version 4, part 3e: the end buyer he named on an associate's order for a friend, noted on the row and credited nothing (bookR2)
            assoc: if friend { code } else { NULL },
            stream: if friend { s!("R2") } else { NULL },
            downstream: if friend && order.get(k::buyer).t() { order.get(k::buyer) } else { NULL },
            kind: NULL,
            orderCode: NULL,
            linkTo: NULL,
            note,
            handover: NULL,
            second: NULL,
        },
    }
}

/// What a customer paid, as a Fulfilment against the row the acknowledgement made. `cash`: money he took at the
/// handover and recorded on the card (S11 11.8, 11.12), the one payment the site did not hear first: the desk's own
/// entry, said as his and marked `by: "desk"`, so the desk never reads it as a payment of theirs waiting on him.
pub fn payEntry(order: V, code: V, amount: f64, now: V, cash: V) -> V {
    let at = atOf(now);
    let date = dayOf(order, at); // plan version 4: an order dated the day of the sale is paid that day
    let rm: f64 = js::fix(amount, 2);
    let books = partyOnBook(order, code);
    let method = if cash.t() {
        s!("cash at the counter")
    } else if order.get(k::method).t() {
        cat![order.get(k::method), if order.get(k::account).t() { cat![" via ", order.get(k::account)] } else { EMPTY }]
    } else {
        s!("not stated")
    };
    obj! {
        at: dates::to_iso(at),
        r#type: "SELL",
        party: books,
        qty: 0.0,
        total: rm,
        status: "Payment",
        by: if cash.t() { s!("desk") } else { s!("customer") },
        raw: cat!["Payment of ", rm, " on ", books, ", order ", order.get(k::id), ", by ", method],
        payload: obj! {
            mode: "amend",
            kind: "Fulfilment",
            direction: "SELL",
            party: books,
            rid: ridFor(order),
            orderKey: ledgerKeyOf(order),
            orderCode: NULL,
            linkTo: NULL,
            assoc: NULL,
            downstream: NULL,
            date,
            qty: 0.0,
            total: 0.0,
            cash: rm,
            kg: 0.0,
            note: cat![
                if cash.t() {
                    cat!["Cash received at the handover, recorded on the desk, order ", order.get(k::id)]
                } else {
                    cat!["Paid on the statements site, order ", order.get(k::id), ", by ", method]
                },
                ".",
            ],
        },
    }
}

/// S6 6.5: a claim's own Fulfilment, flagged as a claim for his check and stamped with the claim's moment, the one
/// builder for the reconcile that queues it and the Received that answers it before it is queued.
pub fn claimEntry(order: V, p: V) -> V {
    let e = payEntry(
        objects::merge(&[order, obj! { method: p.get(k::method).or(|| NULL), account: p.get(k::account).or(|| NULL) }]),
        order.get(k::code),
        p.get(k::amount).n(),
        dates::from(p.get(k::at)),
        UNDEF,
    );
    e.set(k::orderId, order.get(k::id));
    e.set(k::claim, TRUE);
    e.set(k::claimOf, p.get(k::at));
    e
}

/// What was handed over, as a Correction: the running total, the day, and who moved it.
pub fn handoverEntry(order: V, code: V, units: f64, now: V) -> V {
    js::tidy(|| {
        let at = atOf(now);
        // the day HE typed it on the site: movedOn is that moment's Kuala Lumpur day, so the Correction
        // and the order agree even when this runs after midnight; a record from before movedOn falls back
        let date = order.get(k::movedOn).or(|| klDate(at));
        let moved: f64 = js::fix(units, 2);
        let books = partyOnBook(order, code);
        let how = if order.get(k::mode).is(s!("deliver")) { s!("delivered") } else { s!("collected") };
        let was = if moved > 0.0 { redateFrom(order, date) } else { EMPTY };
        objects::assign_all(
            obj! {
                at: dates::to_iso(at),
                r#type: "SELL",
                party: books,
                qty: moved,
                total: 0.0,
                status: "Handover",
                raw: cat![moved, " unit ", how, " to ", books, ", order ", order.get(k::id), ", on ", date],
                payload: obj! {
                    mode: "amend",
                    kind: "Correction",
                    direction: "SELL",
                    party: books,
                    rid: ridFor(order),
                    orderKey: ledgerKeyOf(order),
                    orderCode: NULL,
                    linkTo: NULL,
                    assoc: NULL,
                    downstream: NULL,
                    date,
                    qty: 0.0,
                    total: 0.0,
                    cash: 0.0,
                    kg: 0.0,
                    fields: objects::assign_all(
                        obj! { deliveredQty: moved, deliveredOn: date, handover: how },
                        &[if was.t() { obj! { date } } else { obj! {} }],
                    ),
                    note: cat![moved, " unit ", how, " for order ", order.get(k::id), redateWords(was, date), "."],
                },
            },
            &[if was.t() { obj! { redate: TRUE } } else { obj! {} }],
        )
    })
}

/// The first later handover moves a wanted-day order from its acknowledgement's date.
pub fn redateFrom(order: V, date: V) -> V {
    js::tidy(|| {
        if !order.t() || !regex::test(r"^[0-9]{4}-[0-9]{2}-[0-9]{2}$", "", order.get(k::wantBy).or(|| EMPTY)) {
            return EMPTY;
        }
        if order.get(k::queued).or(|| obj! {}).get(k::moved).n() > 0.0 {
            return EMPTY;
        }
        let rowOn = order.get(k::ledgerKey).or(|| EMPTY).text().split(s!("|")).nth(1.0).or(|| EMPTY);
        let h = order.get(k::history).or(|| list![]);
        let mut ack = NULL;
        {
            let mut i: f64 = h.get(k::length).n() - 1.0;
            while i >= 0.0 && !ack.t() {
                host::turn();
                if h.nth(i).t() && h.nth(i).get(k::status).is(s!("acknowledged")) && h.nth(i).get(k::by).is(s!("desk")) && !h.nth(i).get(k::note).t() {
                    ack = h.nth(i).get(k::at);
                }
                i -= 1.0;
            }
        }
        if !ack.t() || js::date_parse(ack).is_nan() || !rowOn.same(klDate(dates::from(ack))) {
            return EMPTY;
        }
        if regex::test(r"^[0-9]{4}-[0-9]{2}-[0-9]{2}$", "", date.or(|| EMPTY)) && date.gt(rowOn) {
            rowOn
        } else {
            EMPTY
        }
    })
}

pub fn redateWords(was: V, date: V) -> V {
    if was.t() {
        cat![", its first handover, so the row moves from ", was, " to ", date]
    } else {
        EMPTY
    }
}

pub fn keyAfter(order: V, e: V) -> V {
    if e.get(k::status).is(s!("Close")) || e.get(k::redate).t() {
        closedKey(order, if e.get(k::redate).t() { e.get(k::payload).get(k::fields).get(k::date) } else { UNDEF })
    } else {
        ledgerKeyOf(order)
    }
}

/// S11 11.9: an order closed at what was handed over, as a Correction restating the row: its size and the
/// goods' total at what went, what was handed over and when. The cost follows the size in the fold.
pub fn closeEntry(order: V, code: V, now: V) -> V {
    js::tidy(|| {
        let at = atOf(now);
        let date = order.get(k::movedOn).or(|| klDate(at));
        let books = partyOnBook(order, code);
        let how = if order.get(k::mode).is(s!("deliver")) { s!("delivered") } else { s!("collected") };
        let qty: f64 = js::fix(order.get(k::qty).n(), 3);
        let goods: f64 = js::fix(order.get(k::total).n(), 2);
        let was = order.get(k::closed).and(|| order.get(k::closed).get(k::qty)).or(|| qty);
        let from = if order.get(k::moved).n() > 0.0 { redateFrom(order, date) } else { EMPTY };
        objects::assign_all(
            obj! {
                at: dates::to_iso(at),
                r#type: "SELL",
                party: books,
                qty,
                total: goods,
                status: "Close",
                raw: cat!["Closed at ", qty, " unit ", how, " to ", books, " for ", goods, ", order ", order.get(k::id), ", of ", was, " ordered"],
                payload: obj! {
                    mode: "amend",
                    kind: "Correction",
                    direction: "SELL",
                    party: books,
                    rid: ridFor(order),
                    orderKey: ledgerKeyOf(order),
                    orderCode: NULL,
                    linkTo: NULL,
                    assoc: NULL,
                    downstream: NULL,
                    date,
                    qty: 0.0,
                    total: 0.0,
                    cash: 0.0,
                    kg: 0.0,
                    fields: objects::assign_all(
                        obj! { qty, total: goods, deliveredQty: js::fix(order.get(k::moved).n0(), 3), deliveredOn: date, handover: how },
                        &[if from.t() { obj! { date } } else { obj! {} }],
                    ),
                    note: cat!["Closed at ", qty, " unit ", how, " for order ", order.get(k::id), ", of the ", was, " ordered", redateWords(from, date), "."],
                },
            },
            &[if from.t() { obj! { redate: TRUE } } else { obj! {} }],
        )
    })
}

/// THE ROW'S NAME MOVES WITH ITS TOTAL: the engine's ovKey of the row as the close leaves it, the party and the
/// day kept from the key the acknowledgement wrote. Later stages then wait for the close to fold, as a first
/// stage waits for its pending row, and the return leg finds the row by the name it will carry.
/// V4a: and the product the order carries, so a close keeps a row's tail. `date` is a day a stage restates in place of
/// the key's own: Step 2's early handover redates the row, and its key moves here as a close's does.
pub fn closedKey(order: V, date: V) -> V {
    take!(order.get(k::ledgerKey).or(|| EMPTY).text().split(s!("|")), [party, was]);
    position::ovKey(obj! {
        customer: party,
        date: date.or(|| was),
        total: js::fix(order.get(k::total).n(), 2),
        delivery: order.get(k::delivery).n0(),
        product: order.get(k::product),
    })
}

/// Either side withdrew it: the row is cancelled, and the fold raises any refund itself.
pub fn cancelEntry(order: V, code: V, why: V, now: V) -> V {
    let at = atOf(now);
    let date = klDate(at);
    let books = partyOnBook(order, code);
    obj! {
        at: dates::to_iso(at),
        r#type: "SELL",
        party: books,
        qty: 0.0,
        total: 0.0,
        status: "Cancellation",
        raw: cat!["Cancellation on ", books, ", order ", order.get(k::id), ", recorded ", date],
        payload: obj! {
            mode: "amend",
            kind: "Cancellation",
            direction: "SELL",
            party: books,
            rid: ridFor(order),
            orderKey: ledgerKeyOf(order),
            orderCode: NULL,
            linkTo: NULL,
            assoc: NULL,
            downstream: NULL,
            date,
            qty: 0.0,
            total: 0.0,
            cash: 0.0,
            kg: 0.0,
            note: cat![
                "Withdrawn on the statements site by ",
                if why.is(s!("desk")) { s!("the desk") } else { s!("the customer") },
                ", order ",
                order.get(k::id),
                ".",
            ],
        },
    }
}

/// ---- THE STAGE'S OWN MOMENT -----------------------------------------------------
/// A draft's id IS the entry's `at`, so entries stamped with one pass's clock collapse to ONE draft in the drafter's byAt map,
/// and a row is never made. An entry is stamped with the moment its stage
/// happened on the site instead: the acknowledgement's history event, the last payment, the handover
/// (movedAt), the withdrawal. Two stages are two moments, so two ids; a stage queued again after a
/// failed mark lands on the same id, which the drafter's INSERT OR IGNORE collapses; and the pending
/// row is dated the day he agreed it rather than the day the cron noticed (acknowledged at 23:59 and
/// reconciled at 00:00 it would be dated tomorrow, inside its own key). Where a record carries
/// no movedAt, the handover's own history note stands in, and the pass's clock is the last resort.
pub fn stageAt(order: V, job: V, now: V) -> V {
    js::tidy(|| {
        let h = order.and(|| order.get(k::history)).or(|| list![]);
        let last = move |test: &dyn Fn(V) -> bool| -> V {
            {
                let mut i: f64 = h.get(k::length).n() - 1.0;
                while i >= 0.0 {
                    host::turn();
                    if h.nth(i).t() && test(h.nth(i)) {
                        return h.nth(i).get(k::at);
                    }
                    i -= 1.0;
                }
            }
            NULL
        };
        let mut at = NULL;
        // a claim is stamped by its own moment (S6)
        if job.is(s!("ack")) {
            at = last(&|x| x.get(k::status).is(s!("acknowledged")) && x.get(k::by).is(s!("desk")));
        } else if job.is(s!("pay")) {
            let p = order.and(|| order.get(k::payments)).or(|| list![]).filter(&|x, _| x.t() && !x.get(k::claim).t());
            at = if js::t(p.len()) { p.nth(p.len() - 1.0).get(k::at) } else { NULL };
        } else if job.is(s!("move")) {
            at = order.and(|| order.get(k::movedAt)).or(|| {
                last(&|x| {
                    let _r = js::Region::new();
                    x.get(k::by).is(s!("desk")) && regex::test(r" unit (delivered|collected)$", "", x.get(k::note).or(|| EMPTY).text())
                })
            });
        } else if job.is(s!("cancel")) {
            at = last(&|x| x.get(k::status).is(s!("cancelled")) || x.get(k::status).is(s!("declined")));
        } else if job.is(s!("close")) {
            at = order.and(|| order.get(k::closed)).and(|| order.get(k::closed).get(k::at)).or(|| NULL);
        }
        let d = if at.t() { dates::from(at) } else { NULL };
        if d.t() && !dates::get_time(d).is_nan() {
            d
        } else {
            atOf(now)
        }
    })
}

/// ---- ACCEPT: THE PENDING ROW AT THE GOODS HE SET, AND THE ONE LINE NO PRICE GOES UNDER (rule 5) ---------------------------
/// The order as it is agreed: the charge the site decides (typed for a delivery, nought for a collection) and, when he sets a
/// price on this one order, the goods at it with what they placed it at kept beside it as `asked`. The entry, its key and its
/// note are all built on the agreed order, so the row, its key and the digest are drafted on what he set.
/// plan version 3: AN EQUAL ORDER ROWED TODAY. Two tests, as the book has them. A row is NAMED by its key: party, day,
/// goods and delivery together, and book (the engine's ovKey, no size and no order in it), and a key naming two rows sticks every later stage of
/// both (findRow refuses it, a payment by key lands on the first): so another order whose row would carry this one's key is refused at the
/// preview, and so at Accept, with the way on (refuse it, say why). The fold's REPLAY test is party, book, day, size and goods (the
/// delivery not in it): an order equal to another there but keyed apart (another delivery charge) is two rows that never stick, and is marked
/// `second` so the fold takes it. Both read ANOTHER order of the SAME ACCOUNT AND ROW (findOrder hands over every order on the site; for a friend
/// books to the associate's -R bucket, another party): `twinCandidates` names them, and the desk finds each one's pending row (queued, or waiting
/// under Approve after a yes of his) and the day that row is dated (src/orders.js previewAck), so `siteTwins` reads rows as `{order, day}`.
pub fn twinCandidates(agreed: V, others: V) -> V {
    js::tidy(|| {
        // Fable's re-check: only an order whose own figures could be a twin is a candidate, so the desk reads D1 for those alone, normally none
        let d: f64 = js::fix(agreed.get(k::delivery).n0(), 2);
        let g: f64 = js::fix(agreed.get(k::total).n0(), 2);
        let may = move |x: V| -> bool {
            let xg: f64 = js::fix(x.get(k::total).n0(), 2);
            let xd: f64 = js::fix(x.get(k::delivery).n0(), 2);
            js::abs(xg + xd - (g + d)) < 0.005 || x.get(k::qty).n() == agreed.get(k::qty).n() && js::abs(xg - g) < 0.005
        };
        others.or(|| list![]).filter(&|x, _| {
            x.t()
                && !x.get(k::id).same(agreed.get(k::id))
                && x.get(k::u).same(agreed.get(k::u))
                && x.get(k::forFriend).t() == agreed.get(k::forFriend).t()
                && x.get(k::product).or(|| s!("salt")).same(agreed.get(k::product).or(|| s!("salt")))
                && may(x)
        })
    })
}

pub fn siteTwins(agreed: V, rows: V, today: V) -> V {
    js::tidy(|| {
        let d: f64 = js::fix(agreed.get(k::delivery).n0(), 2);
        let g: f64 = js::fix(agreed.get(k::total).n0(), 2);
        let out = obj! { key: list![], fold: list![] };
        for r in rows.or(|| list![]).iter() {
            let x = r.and(|| r.get(k::order));
            if !x.t() || !r.get(k::day).same(today) {
                continue;
            }
            let xg: f64 = js::fix(x.get(k::total).n0(), 2);
            let xd: f64 = js::fix(x.get(k::delivery).n0(), 2);
            if js::abs(xg + xd - (g + d)) < 0.005 {
                out.get(k::key).push(x);
            } else if x.get(k::qty).n() == agreed.get(k::qty).n() && js::abs(xg - g) < 0.005 {
                out.get(k::fold).push(x);
            }
        }
        out
    })
}

pub fn acceptEntry(o: V, code: V, delivery: V, price: V, now: V) -> V {
    let agreed = objects::merge(&[
        o,
        obj! { delivery: if o.get(k::mode).is(s!("deliver")) { delivery.or(|| 0.0) } else { val!(0.0) } },
        if !price.nil() { obj! { total: price, asked: js::fix(o.get(k::total).n(), 2) } } else { obj! {} },
    ]);
    let entry = pendingEntry(agreed, code, now);
    entry.set(k::orderId, o.get(k::id));
    obj! { agreed, entry }
}

/// HIS ACCEPT SPENDS THEIR CREDIT. The order keeps its true price, the Floor, the Set
/// Price and their % untouched, and up to what it comes to, goods and delivery together, the credit is booked on its pending row as cash already
/// paid (`cash`, with `credit` saying how much of it is credit), the way s190 and s191's set-off was booked by hand; the fold closes the refunds
/// it spends (the engine's setOffCredit). The caller reads the figure (src/credit.js creditFor) and gives none on an order for a friend.
pub fn withCredit(entry: V, credit: f64) -> V {
    let p = entry.and(|| entry.get(k::payload));
    let c: f64 = js::fix(js::or0(credit), 2);
    if !p.t() || !(c > 0.004) {
        return entry;
    }
    let r#use: f64 = js::fix(js::min(c, p.get(k::total).n0() + p.get(k::delivery).n0()), 2);
    if !(r#use > 0.004) {
        return entry;
    }
    p.set(k::cash, r#use);
    p.set(k::credit, r#use);
    p.set(
        k::note,
        cat![
            p.get(k::note).or(|| EMPTY).text().replace(r"\. Nothing paid and nothing handed over yet\.$", "", EMPTY),
            ". ",
            r#use,
            " of it paid by their credit, the refunds of theirs the fold closes; nothing handed over yet.",
        ],
    );
    entry.set(
        k::raw,
        regex::replace_text(
            entry.get(k::raw).or(|| EMPTY).text(),
            s!(", nothing paid, nothing moved"),
            cat![", ", r#use, " paid by their credit, nothing moved"],
        ),
    );
    entry
}

/// what the row says the order paid, less the credit the order carries apart from `paid`: the return leg, a settled order's restatement
/// and the tie-out read it, so the credit is never told to the order as a payment of theirs
pub fn rowPaidFor(o: V, row: V) -> f64 {
    let _r = js::Region::new();
    js::fix(js::max(0.0, position::txPaid(row).n() - js::or0(js::n_and(o, || o.get(k::credit).n()))), 2)
}

/// never under the floor at this size: the one line no price he sets goes under (rule 5). A price is set only against the
/// floor AT this size: none known, or only a carded size below it (an older snapshot), and no price can be set on it. `fl` is
/// the drafter's floorFor answer, or its heldFor answer (a partner's own figure is held to his partner price at every size,
/// `held` "partner", and the words name it, the refusal's `floor` staying the Floor itself and his figure `held` beside it;
/// and a partner's order for a friend to the middle price, `held` "friend", "their friend price", oneoff.rs's heldWords);
/// null when no price is set, or the price holds.
pub fn floorRefusal(price: V, fl: V, qty: V) -> V {
    if !price.nil() && (!fl.t() || !fl.get(k::exact).t()) {
        return obj! {
            ok: FALSE,
            status: 409.0,
            underFloor: TRUE,
            floor: if fl.t() { obj! { rm: fl.get(k::floor), at: fl.get(k::at), exact: FALSE } } else { NULL },
            error: cat!["no floor is known at ", qty, " unit, so no price can be set on it: accept it at theirs"],
        };
    }
    if !price.nil() && price.n() < fl.get(k::floor).n() - 0.005 {
        let r = objects::assign_all(
            obj! {
                ok: FALSE,
                status: 409.0,
                underFloor: TRUE,
                floor: obj! { rm: fl.get(k::floor), at: fl.get(k::at), exact: fl.get(k::exact) },
                error: cat![
                    rm(price),
                    " is under ",
                    oneoff::heldWords(fl.get(k::held)).or(|| s!("the floor")),
                    " of ",
                    rm(fl.get(k::floor)),
                    " at ",
                    qty,
                    " unit, so it cannot be set",
                ],
            },
            &[if oneoff::heldWords(fl.get(k::held)).t() {
                obj! {
                    floor: obj! {
                        rm: if !fl.get(k::trueFloor).nil() { fl.get(k::trueFloor) } else { fl.get(k::floor) },
                        at: fl.get(k::at),
                        exact: fl.get(k::exact),
                    },
                    held: obj! { rm: fl.get(k::floor), mark: fl.get(k::held), under: TRUE },
                }
            } else {
                obj! {}
            }],
        );
        // Fable's re-check: `underFloor` rides only on a refusal under the Floor itself, never on one under his partner or friend price and over the Floor
        if oneoff::heldWords(fl.get(k::held)).t()
            && !(price.n() < (if !fl.get(k::trueFloor).nil() { fl.get(k::trueFloor).n() } else { fl.get(k::floor).n() }) - 0.005)
        {
            r.delete(k::underFloor);
        }
        return r;
    }
    NULL
}

/// ---- THE BOOK A STAGE'S ENTRY IS DRAFTED AGAINST --------------------------------------------------------------------------
/// Not on the book yet, the pending row as it was drafted is what will land, and an early handover's redate stands in the
/// row it moves. `rd` is the redate entry's draft ({entry, status}) or null and `ackRow` the pending row's draft ({row, status})
/// or null, both read by the caller (ackRowWanted says whether the second is needed). Returns { ok, against, waits } or the
/// refusal. The book is never changed.
pub fn NO_ROW(r: V, imported: V) -> V {
    if imported.t() {
        obj! { ok: FALSE, status: 409.0, error: "an older sale's order changes on the book, not here" }
    } else {
        obj! {
            ok: FALSE,
            status: 409.0,
            error: cat!["its pending row ", if r.t() { s!("was rejected") } else { s!("is not drafted yet") }, ", so there is no row for this to amend"],
        }
    }
}

/// A ROW IS ON THE BOOK WHEN THE BOOK'S SALES HOLD IT, not only
/// when the OPEN snapshot lists it. OPEN is derived (the Desk's open rows at the Book's derived revision): it lags a row the tap booked into the
/// Book at once, and it never lists a row paid and handed over in full. Read alone, it would draft a stage against the book with its Accept row
/// added a second time, and the drafter refuses the twin. A live sale under the key is the row; a cancelled one is not.
pub fn keyOnBook(book: V, key: V) -> bool {
    let _r = js::Region::new();
    if !key.t() {
        return false;
    }
    let open = book.and(|| book.get(k::state)).and(|| book.get(k::state).get(k::OPEN)).and(|| book.get(k::state).get(k::OPEN).get(k::byKey)).or(|| obj! {});
    open.at(key).t() || book.and(|| book.get(k::sales)).or(|| list![]).some(&|s, _| s.t() && !s.get(k::cancelled).t() && position::ovKey(s).same(key))
}

/// whether a stage's preview reads the order's early-handover redate: only while its row is not on the book under the stage's key (Fable's re-check:
/// a redate already booked, read again, rebuilt the redated row beside itself and the drafter refused the twin)
pub fn redateWanted(book: V, entry: V, o: V) -> bool {
    !keyOnBook(book, entry.get(k::payload).get(k::orderKey)) && (o.t() && o.get(k::queued).t() && o.get(k::queued).get(k::redate).t())
}

pub fn ackRowWanted(book: V, entry: V, rd: V) -> bool {
    let _r = js::Region::new();
    if rd.t() && !rd.get(k::status).is(s!("rejected")) {
        !keyOnBook(book, json::parse(rd.get(k::entry)).get(k::payload).get(k::orderKey))
    } else {
        !keyOnBook(book, entry.get(k::payload).get(k::orderKey))
    }
}

pub fn stageAgainst(book: V, entry: V, rd: V, ackRow: V, imported: V) -> V {
    js::tidy(|| {
        if rd.t() && !rd.get(k::status).is(s!("rejected")) {
            let re = json::parse(rd.get(k::entry));
            let was = re.get(k::payload).get(k::orderKey);
            let day = re.get(k::payload).get(k::fields).get(k::date);
            let mut base = book;
            if !keyOnBook(book, was) {
                if !ackRow.t() || ackRow.get(k::status).is(s!("rejected")) {
                    return NO_ROW(ackRow, imported);
                }
                base = held::withPending(book, json::parse(ackRow.get(k::row)));
            }
            let row = base.get(k::sales).or(|| list![]).find(&|s, _| position::ovKey(s).same(was));
            if !row.t() {
                return obj! { ok: FALSE, status: 409.0, error: "the row its first handover redates is not on the book, so there is no row for this to amend" };
            }
            let sales = base.get(k::sales).filter(&|s, _| !s.same(row));
            let st = objects::merge(&[base.get(k::state).or(|| obj! {})]);
            let op = objects::merge(&[st.get(k::OPEN).or(|| obj! {})]);
            op.set(k::byKey, objects::merge(&[op.get(k::byKey).or(|| obj! {})]));
            op.get(k::byKey).delete(was.key());
            st.set(k::OPEN, op);
            return obj! {
                ok: TRUE,
                waits: TRUE,
                against: held::withPending(objects::merge(&[base, obj! { sales, state: st }]), objects::merge(&[row, obj! { date: day }])),
            };
        }
        if !keyOnBook(book, entry.get(k::payload).get(k::orderKey)) {
            if !ackRow.t() || ackRow.get(k::status).is(s!("rejected")) {
                return NO_ROW(ackRow, imported);
            }
            return obj! { ok: TRUE, waits: TRUE, against: held::withPending(book, json::parse(ackRow.get(k::row))) };
        }
        obj! { ok: TRUE, waits: FALSE, against: book }
    })
}

/// ---- THE ENTRY A JOB OF THE RECONCILE MAKES, stamped with its stage's own moment (stageAt) -------------------------------
/// `told` is the payment a pay job carries; null for a job this does not make. WHO ENDED IT is read off the event that ended
/// it: a cancellation of his own was noted in the committed row as the customer's.
pub fn jobEntry(job: V, order: V, code: V, told: f64, now: V) -> V {
    js::tidy(|| {
        if job.is(s!("ack")) {
            return pendingEntry(order, code, stageAt(order, job, now));
        }
        if job.is(s!("pay")) {
            return payEntry(order, code, told, stageAt(order, job, now), UNDEF);
        }
        if job.is(s!("move")) {
            return handoverEntry(order, code, order.get(k::moved).n0(), stageAt(order, job, now));
        }
        if job.is(s!("close")) {
            return closeEntry(order, code, stageAt(order, job, now));
        }
        if job.is(s!("cancel")) {
            let ended = arrays::reverse(spread![..order.get(k::history).or(|| list![])])
                .find(&|x, _| x.t() && (x.get(k::status).is(s!("cancelled")) || x.get(k::status).is(s!("declined"))));
            return cancelEntry(order, code, if ended.t() && ended.get(k::by).is(s!("desk")) { s!("desk") } else { s!("customer") }, stageAt(order, job, now));
        }
        NULL
    })
}

/// a move he rejected, offered again: the same entry under a fresh moment, its key in the shape the row key has now (V4a)
pub fn againEntry(rejected: V, o: V, at: V) -> V {
    let entry = objects::merge(&[rejected, obj! { at: dates::to_iso(at) }]);
    if entry.get(k::payload).t() && entry.get(k::payload).get(k::orderKey).t() {
        entry.set(
            k::payload,
            objects::merge(&[entry.get(k::payload), obj! { orderKey: position::ovRekey(entry.get(k::payload).get(k::orderKey), o.get(k::product)) }]),
        );
    }
    entry
}

/// A CLOSE OR REDATE HE REJECTS NEVER LANDS, so the row keeps the name it had: the key the order is given back, or null
pub fn keyGivenBack(entry: V, o: V) -> V {
    if (entry.get(k::status).is(s!("Close")) || entry.get(k::redate).t()) && entry.get(k::payload).t() && entry.get(k::payload).get(k::orderKey).t() {
        position::ovRekey(entry.get(k::payload).get(k::orderKey), o.get(k::product))
    } else {
        NULL
    }
}

/// ---- THE TAPS: what each queues, from the order and what the caller read ------------------------------------------------
/// Each answers as stageTap's build does: { error, status } | { again: stage } | { entry, site, shown, ... }. None reads a store.
/// Collected or Delivered: the running total handed over, or a close at what was. `rej` is the newest rejected move, if any.
pub fn handoverTap(o: V, body: V, at: V, rej: V, book: V) -> V {
    js::tidy(|| {
        let qty = body.and(|| body.get(k::qty));
        if !qty.is_num() || !qty.finite() || qty.n() < 0.0 || qty.n() > o.get(k::qty).n() + 0.004 {
            return obj! { error: cat!["the units handed over have to be a figure from zero to the ", o.get(k::qty), " ordered"] };
        }
        // S11 11.9: CLOSE AT WHAT WAS HANDED OVER is a close only under the size, as the site decides it; its row is the
        // one Correction restating size and total (closeEntry), so that is the row his yes is the digest of, and a close
        // at what is already out is a tap of its own, never "that is what the order already says"
        let closing: bool = body.get(k::close) == TRUE && qty.n() < o.get(k::qty).n() - 0.004;
        if closing && !(qty.n() > 0.0) {
            return obj! { error: "nothing was handed over, so there is nothing to close at: cancel it instead" };
        }
        if !closing && js::abs(qty.n() - o.get(k::moved).n0()) < 0.0004 {
            if rej.t() && js::abs(qty.n() - rej.get(k::entry).get(k::payload).get(k::fields).or(|| obj! {}).get(k::deliveredQty).n0()) < 0.0004 {
                return obj! { again: "move" };
            }
            return obj! { status: 409.0, error: "that is what the order already says was handed over" };
        }
        // stamped as the site stamps it: the Kuala Lumpur day of the tap, the handover's own day
        // a close at what is already out moves nothing, so the handover keeps its own day; Cancel the rest restamped it
        let still = if closing && js::abs(qty.n() - o.get(k::moved).n0()) < 0.0004 { o.get(k::movedOn) } else { FALSE };
        // plan version 4: or the day of the sale
        let handed = objects::merge(&[o, obj! { movedOn: if still.t() { o.get(k::movedOn) } else { dayOf(o, at) }, moved: qty }]);
        let entry = if closing {
            closeEntry(
                objects::assign_all(
                    handed,
                    &[obj! {
                        qty,
                        total: position::closeGoods(o.get(k::total).n(), o.get(k::qty).n(), qty.n()),
                        closed: obj! { at: dates::to_iso(at), qty: o.get(k::qty), total: o.get(k::total) },
                    }],
                ),
                o.get(k::code),
                at,
            )
        } else {
            handoverEntry(handed, o.get(k::code), qty.n(), at)
        };
        entry.set(k::orderId, o.get(k::id));
        // a close restates the goods and an early handover the day, so the row's name moves with either: never onto another row's (keyClash)
        if book.t() && (closing || entry.get(k::redate).t()) {
            let twin = keyClash(book, o, keyAfter(handed, entry));
            if twin.t() {
                return clashError(
                    twin,
                    if closing {
                        s!("record the handover without closing, or amend the order to another figure first")
                    } else {
                        s!("amend the order to another figure first")
                    },
                );
            }
        }
        let handover = obj! { units: qty, mode: o.get(k::mode) };
        // a staff tap's measure, held by the order book (stmt/orders.js MOVED_SAYS)
        if body.t() && body.get(k::from).is_num() {
            handover.set(k::from, body.get(k::from));
        }
        // stated, the site pricing nothing
        if closing {
            handover.set(k::close, TRUE);
            handover.set(k::total, entry.get(k::total));
        }
        // A CLOSE UNDER WHAT THEY HAVE PAID leaves money he holds that is theirs: the fold raises a customerRefunds row for the
        // difference as its Correction lands (the engine's refundOnOverpay), so the tap files his yes like any close, and the
        // answer and the drafter's flag say what opens
        let over: f64 = if closing {
            js::fix(o.get(k::paid).n0() + o.get(k::credit).n0() - (entry.get(k::total).n() + o.get(k::delivery).n0()), 2)
        } else {
            0.0 // and their credit, paid on the row
        };
        let shown = obj! { units: qty, how: if o.get(k::mode).is(s!("deliver")) { s!("delivered") } else { s!("collected") }, close: closing };
        if over > 0.004 {
            shown.set(k::refund, over);
        }
        objects::assign_all(obj! { entry, site: obj! { handover }, shown }, &[if over > 0.004 { obj! { refund: over } } else { obj! {} }])
    })
}

/// Received: their payment, or a claim of theirs, in his bank. ctx: { queued: their pending Payment entries, shut: ids of claims
/// filed not found, onRows: money on its way by row key, rej: the newest rejected payment, room: rowRoom's reader or null }.
pub fn receivedTap(o: V, at: V, body: V, ctx: V) -> V {
    js::tidy(|| {
        take!(ctx, queued, shut, onRows, rej, room);
        let b = funcs::new(Box::new(move |_: &[V]| -> V {
            let amount = body.and(|| body.get(k::amount));
            if !amount.is_num() || !amount.finite() || amount.n() <= 0.0 {
                return obj! { error: "say how much was received" };
            }
            // S6 6.5 (D7): A CLAIM OF THEIRS, named by its moment (the oldest waiting when the tap names none). His yes is to
            // the claim's own entry, drafted or still to be, and the site hears it as one verdict: it becomes paid there
            let waiting = o.get(k::payments).or(|| list![]).filter(&|p, _| p.t() && p.get(k::claim).is(s!("waiting")));
            if js::t(waiting.len()) {
                let p = if body.get(k::claim).t() { waiting.find(&|x, _| x.get(k::at).same(body.get(k::claim))) } else { waiting.nth(0.0) };
                if !p.t() {
                    return obj! { status: 409.0, error: "that claim of theirs is not waiting any more: look again" };
                }
                if js::abs(p.get(k::amount).n() - amount.n()) > 0.004 {
                    return obj! {
                        status: 409.0,
                        error: cat![p.get(k::amount).fixed(2), " they say they sent is waiting to be received here, not ", amount.fixed(2)],
                    };
                }
                if sets::has(shut.on(k::has), p.get(k::queued).or(|| EMPTY)) || sets::has(shut.on(k::has), p.get(k::at)) {
                    return obj! { status: 409.0, error: "that claim was filed not found, and its row with it: it cannot be received now" };
                }
                // S6 fix: money sent against the account, booked on this order's row and not folded yet, may be this very money
                let onRow = onRows.at(ctx.get(k::rowKey).or(|| funcs::new(Box::new(move |a: &[V]| -> V { ledgerKeyOf(js::arg(a, 0)) }))).call(&[o])).or(|| 0.0);
                let due: f64 = js::fix(o.get(k::total).n() + o.get(k::delivery).n0() - o.get(k::paid).n0() - o.get(k::credit).n0(), 2);
                if onRow.n() > 0.004 && p.get(k::amount).n() > due - onRow.n() + 0.004 {
                    return obj! {
status: 409.0,
error: cat![
onRow.fixed(2),
" sent against their account is booked on this order's row and not folded yet, so this claim would pay it twice: answer it once the fold lands",
],
};
                }
                let site = obj! { verdict: obj! { kind: "received", claim: p.get(k::at), amount: p.get(k::amount) } };
                let shown = obj! { amount: p.get(k::amount), claim: p.get(k::at) };
                let own = objects::merge(&[queued.find(&|e, _| e.get(k::at).same(p.get(k::queued))).or(|| claimEntry(o, p))]);
                if p.get(k::queued).t() {
                    own.set(k::at, p.get(k::queued));
                    return obj! { entry: own, pin: p.get(k::queued), site, shown };
                }
                return obj! { entry: own, site, shown };
            }
            let drafted = queued.find(&|e, _| js::abs(e.get(k::payload).get(k::cash).n() - amount.n()) < 0.005 && !e.get(k::claim).t());
            if drafted.t() {
                return obj! { entry: drafted, pin: drafted.get(k::at), shown: obj! { amount: drafted.get(k::payload).get(k::cash).n() } };
            }
            // a claim he received and not yet queued is told by its own entry, as the site's paidUntold reads it
            let own: f64 = o
                .get(k::payments)
                .or(|| list![])
                .filter(&|p, _| p.t() && p.get(k::claim).is(s!("received")) && !p.get(k::queued).t())
                .sum(&|n, p, _| n + p.get(k::amount).n0(), 0.0);
            let inc: f64 = js::fix(o.get(k::paid).n0() - own - o.get(k::queued).or(|| obj! {}).get(k::paid).n0(), 2);
            if !(inc > 0.004) && rej.t() && js::abs(rej.get(k::entry).get(k::payload).get(k::cash).n() - amount.n()) < 0.005 {
                return obj! { again: "pay" };
            }
            if !(inc > 0.004) {
                return obj! { status: 409.0, error: "nothing they recorded is waiting to be received here" };
            }
            if js::abs(inc - amount.n()) > 0.004 {
                return obj! { status: 409.0, error: cat![js::fixed(inc, 2), " they recorded is waiting to be received, not ", amount.fixed(2)] };
            }
            // the Fulfilment the reconcile will queue for it: the increment, stamped with their last payment
            let entry = payEntry(o, o.get(k::code), inc, stageAt(o, s!("pay"), at), UNDEF);
            entry.set(k::orderId, o.get(k::id));
            obj! { entry, shown: obj! { amount: inc } }
        }))
        .call(&[]);
        // whichever entry his yes answers, it answers to what the row can still take
        b.get(k::entry).and(|| pastRoom(room, o, b.get(k::entry), s!("received"), V::bool(b.get(k::site).t()), UNDEF)).or(|| b)
    })
}

/// Cash received: cash taken at the counter. ctx: { rej: the newest rejected cash entry, room: rowRoom's reader or null }.
/// a cash offered again is measured on the order as it stood before it, since the site's paid already counts it
pub fn againRoomOrder(o: V, rej: V, stage: V) -> V {
    if stage.is(s!("cash")) {
        objects::merge(&[
            o,
            obj! {
                paid: js::fix(
                    o.get(k::paid).n0() - rej.and(|| rej.get(k::entry)).and(|| rej.get(k::entry).get(k::payload)).or(|| obj! {}).get(k::cash).n0(),
                    2,
                ),
            },
        ])
    } else {
        o
    }
}

pub const OWED_MOVED: V = s!("what they owe moved since this cash was taken: nothing was recorded");

pub fn cashTap(o: V, at: V, body: V, ctx: V) -> V {
    js::tidy(|| {
        take!(ctx, rej, room);
        let amount = body.and(|| body.get(k::amount));
        if !amount.is_num() || !amount.finite() || amount.n() <= 0.0 {
            return obj! { error: "say how much cash was taken" };
        }
        // the order already counts that cash: raising it again would count it twice
        if rej.t() && js::abs(rej.get(k::entry).get(k::payload).get(k::cash).n() - amount.n()) < 0.005 {
            return obj! { again: "cash" };
        }
        // S6: less what they say they sent; P3: and their credit
        let due: f64 = js::fix(o.get(k::total).n() + o.get(k::delivery).n0() - o.get(k::paid).n0() - o.get(k::credit).n0() - o.get(k::claimed).n0(), 2);
        // CASH PAST WHAT THE ORDER OWES IS TAKEN, goods plus delivery the measure, and the excess is the refund the fold raises
        // (refundOnOverpay). Beside a claim of theirs, or on an order owing nothing, it is still refused: whether that money is the same is a judgement.
        // and his tap names what he saw owed. The same cash recorded from another device, or by staff, while an
        // earlier tap of his was still not confirmed, moved what is owed, so the earlier one lands on nothing: here, and in the order book, which is asked last
        if body.get(k::due).is_num() && (o.get(k::claimed).n0() > 0.004 || js::abs(due - body.get(k::due).n()) >= 0.005) {
            return obj! { status: 409.0, code: "moved", error: OWED_MOVED };
        }
        if amount.n() > due + 0.004 && (o.get(k::claimed).n0() > 0.004 || due <= 0.004) {
            return obj! {
                error: cat![
                    "that is more than the ",
                    js::fixed(due, 2),
                    " still owed on this order",
                    if o.get(k::claimed).n0() > 0.004 { s!(" beside what they say they sent") } else { EMPTY },
                ],
            };
        }
        let over: f64 = if amount.n() > due + 0.004 { js::fix(amount.n() - due, 2) } else { 0.0 };
        // a payment of theirs not yet queued would be swallowed by the mark the cash moves (orderWork reads paid against it)
        // S6: a claim he received and not yet queued is told by its own entry, so it is left out, as the site's paidUntold leaves it
        let own: f64 = o
            .get(k::payments)
            .or(|| list![])
            .filter(&|p, _| p.t() && p.get(k::claim).is(s!("received")) && !p.get(k::queued).t())
            .sum(&|n, p, _| n + p.get(k::amount).n0(), 0.0);
        if o.get(k::paid).n0() - own > o.get(k::queued).or(|| obj! {}).get(k::paid).n0() + 0.004 {
            return obj! { status: 409.0, error: "a payment they recorded is still waiting for its row: receive that first" };
        }
        let entry = payEntry(o, o.get(k::code), amount.n(), at, TRUE);
        entry.set(k::orderId, o.get(k::id));
        // the desk's own, which a Received never answers
        entry.set(k::counter, TRUE);
        // AND WHAT THE ROW CAN STILL TAKE, asked of every road the money can come by
        let past = pastRoom(room, o, entry, s!("cash"), FALSE, V::bool(over > 0.0));
        if past.t() {
            return past;
        }
        // the site's own cash event (S11 11.8): paid at once, kept as his in cash, and the ledger's mark of the money moved
        // by the same figure, because this Fulfilment is the desk's own and the reconcile must not queue it again
        objects::assign_all(
            obj! {
                entry,
                queueIt: TRUE,
                site: obj! {
                    cash: objects::assign_all(
                        obj! { amount: amount.fix(2) },
                        &[if body.get(k::owed).is_num() {
                            obj! { owed: body.get(k::owed) }
                        } else if body.get(k::due).is_num() {
                            obj! { owed: body.get(k::due) }
                        } else {
                            obj! {}
                        }],
                    ),
                },
                shown: objects::assign_all(obj! { amount: amount.fix(2), cash: TRUE }, &[if js::t(over) { obj! { refund: over } } else { obj! {} }]),
            },
            &[if js::t(over) { obj! { refund: over } } else { obj! {} }],
        )
    })
}

/// HANDED OVER AND PAID, IN ONE TAP. An order whose goods go out with
/// their cash taken in the same moment was two taps, Handed over then Paid, two rows under one order, and the handover's row was drafted first, so it
/// said "an ADVANCE: N unit goes out with X unpaid" of goods that were paid a minute later (74 of the 130 handovers he made). Now it is one entry:
/// ONE FULFILMENT CARRYING THE CASH AND THE UNITS, as the fold has always taken it (applyAmend adds both and stamps the day each completes), with the
/// handover's word, so the drafter says it settles the order and nothing else. The site hears both in one step (decideDesk's handed over and paid),
/// and the ledger's marks of the money and the goods move with it, because this entry is the desk's own (queueIt), as Cash received's is.
/// Only where it is exactly that: nothing handed over yet, told or not, and none on the row, so every unit goes out now,
/// and exactly what the order owes paid in cash, no claim of theirs waiting, no payment of theirs still on its way to the book, and no first handover
/// that would move the row's day (redateFrom: that is a Correction's to make, so such an order keeps the two taps). Any other figure is the two taps,
/// each with its own checks. body: { amount, qty }, qty the order's whole size. ctx: { room: rowRoom's reader or null, rid: Salt Admin's request id,
/// carried to the site, rej and rejMove: the newest cash and handover drafts he rejected on the order, or null }.
pub fn handPaidTap(o: V, at: V, body: V, ctx: V) -> V {
    js::tidy(|| {
        take!(ctx, room, rid, rej, rejMove);
        let amount = body.and(|| body.get(k::amount));
        let qty = body.and(|| body.get(k::qty));
        if !qty.is_num() || !qty.finite() || js::abs(qty.n() - o.get(k::qty).n()) > 0.0004 {
            return obj! { error: cat!["handed over and paid hands over the whole order, ", o.get(k::qty), " unit"] };
        }
        if !amount.is_num() || !amount.finite() || amount.n() <= 0.0 {
            return obj! { error: "say how much cash was taken" };
        }
        // what Salt Admin's offer already leaves out is refused at the Desk too, since a tap can come by another road
        if o.get(k::writtenOff).t() || o.get(k::test).t() || o.get(k::imported) == TRUE {
            return obj! {
                status: 409.0,
                error: if o.get(k::writtenOff).t() {
                    s!("this order is written off: nothing is handed over or paid on it")
                } else if o.get(k::test).t() {
                    s!("a practice order is handed over and paid on the Counter alone")
                } else {
                    s!("an older sale's order changes on the book, not here: record the handover and the cash apart")
                },
            };
        }
        // the same tap again after he rejected its row is that row offered again (the site holds it already); any other step
        // he rejected is settled first, since this one would be measured beside it
        if rej.t()
            && rej.get(k::entry).get(k::payload).get(k::kg).n0() > 0.009
            && js::abs(rej.get(k::entry).get(k::payload).get(k::cash).n() - amount.n()) < 0.005
        {
            return obj! { again: "cash" };
        }
        if rej.t() || rejMove.t() {
            return obj! {
                status: 409.0,
                error: if rej.t() {
                    s!("a rejected cash payment waits on this order: offer it again first")
                } else {
                    s!("a rejected handover waits on this order: offer it again, or mark it Not needed, first")
                },
            };
        }
        let q = o.get(k::queued).or(|| obj! {});
        let left: f64 = js::fix(o.get(k::qty).n() - o.get(k::moved).n0(), 3);
        if o.get(k::closed).t() || !(left > 0.0004) {
            return obj! { status: 409.0, error: "every unit is handed over already: record the cash with Paid" };
        }
        // ONLY BEFORE ANY UNIT IS HANDED OVER. The entry adds its units to the row (a Fulfilment adds), where a handover's
        // Correction states them, so an earlier handover still under Approve, or rejected there, would be counted beside it or stranded under it: an order part
        // handed over, told or not, keeps the two taps
        if o.get(k::moved).n0() > 0.0004 || q.get(k::moved).n0() > 0.0004 {
            return obj! { status: 409.0, error: "part of this order is handed over already: record the rest as Handed over, then Paid" };
        }
        if o.get(k::claimed).n0() > 0.004 || o.get(k::payments).or(|| list![]).some(&|p, _| p.t() && p.get(k::claim).is(s!("waiting"))) {
            return obj! { status: 409.0, error: "a payment they say they sent waits on this order: answer it first" };
        }
        let own: f64 = o
            .get(k::payments)
            .or(|| list![])
            .filter(&|p, _| p.t() && p.get(k::claim).is(s!("received")) && !p.get(k::queued).t())
            .sum(&|n, p, _| n + p.get(k::amount).n0(), 0.0);
        if o.get(k::paid).n0() - own > q.get(k::paid).n0() + 0.004 {
            return obj! { status: 409.0, error: "a payment they recorded is still waiting for its row: receive that first" };
        }
        let due: f64 = js::fix(o.get(k::total).n() + o.get(k::delivery).n0() - o.get(k::paid).n0() - o.get(k::credit).n0(), 2);
        if !(due > 0.004) {
            return obj! { status: 409.0, error: "nothing is owed on this order: record the handover alone" };
        }
        if js::abs(amount.n() - due) > 0.004 {
            return obj! {
                status: 409.0,
                error: cat!["handed over and paid takes the ", js::fixed(due, 2), " owed, no other figure: record the handover and the cash apart"],
            };
        }
        let day = dayOf(o, at);
        if redateFrom(objects::merge(&[o, obj! { movedOn: day, moved: o.get(k::qty).n() }]), day).t() {
            return obj! { status: 409.0, code: "redate", error: cat!["its first handover moves its row to ", day, ": record the handover, then the cash"] };
        }
        let entry = payEntry(o, o.get(k::code), due, at, TRUE);
        let how = if o.get(k::mode).is(s!("deliver")) { s!("delivered") } else { s!("collected") };
        let books = entry.get(k::party);
        let rm: f64 = entry.get(k::payload).get(k::cash).n();
        entry.set(k::qty, left);
        entry.set(
            k::raw,
            cat![left, " unit ", how, " to ", books, " and ", rm, " paid in cash, order ", o.get(k::id), ", on ", entry.get(k::payload).get(k::date)],
        );
        entry.get(k::payload).set(k::kg, left);
        entry.get(k::payload).set(k::handover, how);
        entry.get(k::payload).set(
            k::note,
            cat![left, " unit ", how, " and ", js::fixed(rm, 2), " received in cash at the handover, recorded on the desk, order ", o.get(k::id), "."],
        );
        entry.set(k::orderId, o.get(k::id));
        entry.set(k::counter, TRUE); // the desk's own, which a Received never answers
        let past = pastRoom(room, o, entry, s!("handed over and paid"), FALSE, FALSE);
        if past.t() {
            return past;
        }
        // and units the row already shows out that the Counter never heard of (a hand step on the row), which this entry would count again
        let r = if room.t() { room.call(&[ledgerKeyOf(o), entry]) } else { NULL };
        if r.t() && r.get(k::out).n0() > 0.0004 {
            return obj! {
                status: 409.0,
                error: cat!["its row already shows ", r.get(k::out), " unit handed over that this order never said: record the handover and the cash apart"],
            };
        }
        // the site hears it under Salt Admin's request id, which the order book keeps, so a step whose answer was lost is
        // asked again and answered once (stageTap, handPaidOrder)
        obj! {
            entry,
            queueIt: TRUE,
            site: objects::assign_all(
                obj! { handover: obj! { units: o.get(k::qty).n(), mode: o.get(k::mode) }, cash: obj! { amount: rm } },
                &[if rid.t() { obj! { rid } } else { obj! {} }],
            ),
            shown: obj! { amount: rm, cash: TRUE, units: left, how },
        }
    })
}

/// A CASH HOLD IS STALE, and the one device that keeps it may forget it, only when its order is closed (done, cancelled, declined or written off; a declined
/// order since his answer) and no money is on its way to it by any road: none on its way to its row (rowRoom's `on` for the row its rid names, else its key,
/// with the key the order names if that is another, as Cash received reads it; a row not on the book reads as nought), none on its way that names the order by
/// its id, whatever row it finds (rowRoom reads a live row's alone, so a cancelled row or none found read as nought), no claim of theirs waiting or claimed, no
/// yes of his live at pay or cash, and the hold's own request not mid-record. ctx: { room: rowRoom's reader, named: a payment on its way names the order, live:
/// a yes at pay or cash waiting or differing, request: the hold's own request record ({ response }) or null }. No room read refuses, never stale. Read only:
/// nothing is booked, un-booked or moved, whatever the answer. THE PRACTICE COPY: stmt/maker.js exampleAction judges a practice order's hold by the closed and
/// claim tests below, written out by hand since the Counter imports nothing from engine/: a change to them is made in both places.
pub fn holdStale(o: V, ctx: V) -> V {
    js::tidy(|| {
        if !(o.get(k::writtenOff).t() || o.get(k::status).is(s!("done")) || o.get(k::status).is(s!("cancelled")) || o.get(k::status).is(s!("declined"))) {
            return obj! { status: 409.0, code: "open", error: "the order is still open, so its cash hold stands" };
        }
        if !ctx.get(k::room).t() {
            return obj! { status: 503.0, code: "unread", error: "the book could not be read, so the cash hold stands: try again in a minute" };
        }
        let r = ctx.get(k::room).call(&[ledgerKeyOf(o), ridOwn(o)]);
        let claim: bool = o.get(k::payments).or(|| list![]).some(&|p, _| p.t() && p.get(k::claim).is(s!("waiting"))) || o.get(k::claimed).n0() > 0.004;
        if r.t() && r.get(k::on).n() > 0.004 || claim || ctx.get(k::live).t() || ctx.get(k::named).t() {
            return obj! { status: 409.0, code: "onWay", error: "money is on its way to this order, so its cash hold stands" };
        }
        if ctx.get(k::request).t() && ctx.get(k::request).get(k::response).nil() {
            return obj! { status: 409.0, code: "recording", error: "the cash is still being recorded: try again in a minute" };
        }
        obj! { stale: TRUE, recorded: ctx.get(k::request).t() }
    })
}

/// AN AGREED ORDER STATES
/// WHAT ITS ROW STATES. The size, the goods and the delivery the return leg restates the order to, or null when they already
/// agree or the order cannot take them now (not agreed, a claim of theirs waiting, a size under what is out, a charge on a
/// collection, a closed order's size). A row on a trip carries the trip's one delivery or none, so the order keeps its own. `moved` is what the order
/// will hold once the same pass has carried the handovers back.
/// what the row has out, as its order can hold it. An offset settled in units (settledKg) counts as
/// handed over beside the goods collected, so a row can read more out than its size; that excess an order never holds. Goods collected past
/// the size are another matter (a hand fold, or a Correction cutting the size under what is out): they are read whole, so the order is never
/// shrunk to hide them and the tie-out still shows them (Fable's review).
pub fn rowOut(row: V) -> f64 {
    let _r = js::Region::new();
    let all: f64 = position::txEffDeliv(row).n0();
    let qty: f64 = js::or0(js::n_and(row, || row.get(k::qty).n()));
    let goods: f64 = js::or0(js::n_and(row, || row.get(k::deliveredQty).n())) + js::or0(js::n_and(row, || row.get(k::advanceUnits).n()));
    js::fix(if goods > qty + 0.0004 { all } else { js::min(qty, all) }, 3)
}

/// the way a row says its order has, ONLY where the row and the order contradict each other: a charge on a
/// collect order is a delivery, and goods collected with no charge on a deliver order a collection. Else null, so the order keeps its own way. It heals
/// a change of way the site took at the tap and he then rejected under Approve; a trip row leaves the order its way, as it leaves its delivery.
pub fn rowWay(o: V, row: V, delivery: f64) -> V {
    if !o.t() || !row.t() || row.get(k::trip).t() {
        return NULL;
    }
    if delivery > 0.004 && !o.get(k::mode).is(s!("deliver")) {
        return s!("deliver");
    }
    if !(delivery > 0.004) && row.get(k::handover).is(s!("collected")) && rowOut(row) > 0.0004 && o.get(k::mode).is(s!("deliver")) {
        return s!("collect");
    }
    NULL
}

pub fn termsFromRow(o: V, row: V, moved: f64) -> V {
    js::tidy(|| {
        if !o.t() || !row.t() || !AGREED_ON_SITE.includes(o.get(k::status)) {
            return NULL;
        }
        if o.get(k::payments).or(|| list![]).some(&|p, _| p.t() && p.get(k::claim).is(s!("waiting"))) {
            return NULL;
        }
        let qty: f64 = js::fix(row.get(k::qty).n(), 3);
        let total: f64 = js::fix(row.get(k::total).n(), 2);
        let delivery: f64 = if row.get(k::trip).t() { js::fix(js::n_or0(o.get(k::delivery)), 2) } else { js::fix(js::n_or0(row.get(k::delivery)), 2) };
        // the site's own bounds
        if !(qty > 0.0) || !(total > 0.0) || !(delivery >= 0.0) || qty > 1000000.0 || total > 1000000.0 || delivery > 1000000.0 {
            return NULL;
        }
        // closed at what was handed over, its size stays, as restateTap holds it
        if o.get(k::closed).t() && js::abs(qty - o.get(k::qty).n()) > 0.0004 {
            return NULL;
        }
        let way = rowWay(o, row, delivery);
        if qty < js::max(o.get(k::moved).n0(), js::or0(moved)) - 0.0004 {
            return NULL;
        }
        if !way.t()
            && js::abs(qty - o.get(k::qty).n()) < 0.0004
            && js::abs(total - o.get(k::total).n()) < 0.004
            && js::abs(delivery - o.get(k::delivery).n0()) < 0.004
        {
            return NULL;
        }
        objects::assign_all(obj! { qty, total, delivery }, &[if way.t() { obj! { mode: way } } else { obj! {} }])
    })
}

/// A SETTLED ORDER STATES WHAT ITS ROW STATES TOO, money and goods included, since a Correction of a settled row moves them
/// as well (s223 cut to 260 with 260 paid while its order said 310 paid; s258 made 2 units for 16 while its order said 1 for 8). The row's
/// size, goods, delivery, paid and handed over, or null when they agree or the order cannot take them now: not settled, a claim of theirs waiting, a
/// move on the site the book has not heard, past the site's bounds, a charge on a collection or a closed order's size. A trip row leaves the order
/// its delivery, as for an agreed order.
pub fn settledFromRow(o: V, row: V) -> V {
    js::tidy(|| {
        if !o.t() || !row.t() || !o.get(k::status).is(s!("done")) {
            return NULL;
        }
        if o.get(k::payments).or(|| list![]).some(&|p, _| p.t() && p.get(k::claim).is(s!("waiting"))) {
            return NULL;
        }
        let told = o.get(k::queued).or(|| obj! {});
        if o.get(k::paid).n0() > told.get(k::paid).n0() + 0.004 || o.get(k::moved).n0() > told.get(k::moved).n0() + 0.0004 {
            return NULL;
        }
        let qty: f64 = js::fix(row.get(k::qty).n(), 3);
        let total: f64 = js::fix(row.get(k::total).n(), 2);
        let delivery: f64 = if row.get(k::trip).t() { js::fix(js::n_or0(o.get(k::delivery)), 2) } else { js::fix(js::n_or0(row.get(k::delivery)), 2) };
        let paid: f64 = rowPaidFor(o, row);
        let moved: f64 = rowOut(row);
        if !(qty > 0.0) || !(total > 0.0) || !(delivery >= 0.0) || !(paid >= 0.0) || !(moved >= 0.0) {
            return NULL;
        }
        if qty > 1000000.0 || total > 1000000.0 || delivery > 1000000.0 || paid > 1000000.0 || moved > qty + 0.0004 {
            return NULL;
        }
        let way = rowWay(o, row, delivery);
        if o.get(k::closed).t() && js::abs(qty - o.get(k::qty).n()) > 0.0004 {
            return NULL;
        }
        if !way.t()
            && js::abs(qty - o.get(k::qty).n()) < 0.0004
            && js::abs(total - o.get(k::total).n()) < 0.004
            && js::abs(delivery - o.get(k::delivery).n0()) < 0.004
            && js::abs(paid - o.get(k::paid).n0()) < 0.004
            && js::abs(moved - o.get(k::moved).n0()) < 0.0004
        {
            return NULL;
        }
        objects::assign_all(obj! { qty, total, delivery, paid, moved }, &[if way.t() { obj! { mode: way } } else { obj! {} }])
    })
}

/// AN EARLIER AMENDMENT HOLDS A CHANGE ONLY WHILE THE BOOK THE TAP READ
/// DOES NOT CARRY IT. Pending holds, always (a tap may book an entry a moment before D1 says approved, and voids it if D1 never does). Approved holds
/// until it is on the book: folded (committed_at, which since the Book became the source only the day's compaction sets), or held open in the Book's
/// view the tap read, named in that book's `booked` from the same read as its figures (src/book.js viewOf: an entry the view could not replay is left
/// out of `booked`, so it still holds). Committed counts only by the book's own bound where it carries one (`at`, as src/way.js landedBy; the compaction
/// clamps each mark to the Book's moment, so a compacted one is never held), plainly where it does not (a book from the mirror, the rule as before).
/// A rejected draft the book still names (a void that has not run yet) holds too: the book carries figures nobody approved (Fable's review). Item 3B's
/// gate asks the same question of an order's Accept and could take `onTheBook` against the tie-out's own book; it still reads committed_at.
pub fn heldOpen(book: V, id: V) -> bool {
    book.t() && book.get(k::booked).is_arr() && id.is_text() && book.get(k::booked).includes(id)
}

pub fn committedBy(d: V, book: V) -> bool {
    let _r = js::Region::new();
    if !d.get(k::committed_at).t() {
        return false;
    }
    let at: f64 = if book.t() && book.get(k::at).is_text() { js::date_parse(book.get(k::at)) } else { NAN };
    if !at.is_finite() {
        return true;
    }
    let c: f64 = js::date_parse(d.get(k::committed_at));
    c.is_finite() && c <= at
}

pub fn onTheBook(d: V, book: V) -> bool {
    d.t() && d.get(k::status).is(s!("approved")) && (committedBy(d, book) || heldOpen(book, d.get(k::id)))
}

pub fn amendHolds(d: V, book: V) -> bool {
    d.t()
        && (d.get(k::status).is(s!("pending"))
            || d.get(k::status).is(s!("rejected")) && heldOpen(book, d.get(k::id))
            || d.get(k::status).is(s!("approved")) && !onTheBook(d, book))
}

/// only open in the Book's view (not folded): the row's key has moved in the view, and the order follows it at the next pass of the return leg
pub fn openOnly(d: V, book: V) -> bool {
    d.t() && d.get(k::status).is(s!("approved")) && !committedBy(d, book) && heldOpen(book, d.get(k::id))
}

/// one Correction restating size, goods and delivery. ctx: { book, room, earlier: the order's
/// Amendment drafts ({id, status, committed_at}, read by amendHolds against this book), live: a yes waiting on an amendment or null }.
/// the moment an order was agreed (Opus's re-check): the site keeps it on the order's `queued.ack`, the mark his yes writes
pub fn ackOf(o: V) -> V {
    o.and(|| o.get(k::queued))
        .and(|| o.get(k::queued).get(k::ack).is_text())
        .and(|| o.get(k::queued).get(k::ack))
        .or(|| o.and(|| o.get(k::ack).is_text()).and(|| o.get(k::ack)))
        .or(|| NULL)
}

pub fn restateTap(o: V, at: V, body: V, ctx: V) -> V {
    js::tidy(|| {
        take!(ctx, book, room, earlier, live);
        // his answer: a completed order keeps Amend; figures that leave it owing open it again on the site
        if !AGREED_ON_SITE.includes(o.get(k::status)) && !o.get(k::status).is(s!("done")) {
            return obj! { status: 409.0, error: cat!["this order is ", o.get(k::status), ", so its figures are not amended"] };
        }
        let num = move |v: V| -> bool { v.is_num() && v.finite() };
        let qty = if body.t() && !body.get(k::qty).is_undef() { body.get(k::qty) } else { V::num(o.get(k::qty).n()) };
        let total = if body.t() && !body.get(k::total).is_undef() { body.get(k::total) } else { V::num(o.get(k::total).n()) };
        let delivery = if body.t() && !body.get(k::delivery).is_undef() { body.get(k::delivery) } else { V::num(js::n_or0(o.get(k::delivery))) };
        if !num(qty) || !(qty.n() > 0.0) || qty.n() > 1000000.0 {
            return obj! { error: "the size has to be a figure above nothing" };
        }
        if !num(total) || !(total.n() > 0.0) || total.n() > 1000000.0 {
            return obj! { error: "the goods' price has to be a figure above nothing" };
        }
        if !num(delivery) || delivery.n() < 0.0 || delivery.n() > 1000000.0 {
            return obj! { error: "the delivery charge has to be a figure from nothing" };
        }
        // THE WAY IS AMENDABLE TOO, collect to deliver or back, on the same Correction as the charge, so the
        // order's mode and the row's handover move together; the charge is held to the way the order will have
        if body.t() && !body.get(k::mode).is_undef() && !list!["collect", "deliver"].includes(body.get(k::mode)) {
            return obj! { error: "the way is collect or deliver" };
        }
        // AN UNDO PUTS THE WAY BACK WITH THE FIGURES: the way the undone change replaced, kept on its step, while the order still goes the way that
        // change made it; a step from before the way was kept says none, and a charge put back is a delivery's all the same
        let undoRow =
            if body.t() && !body.get(k::undo).is_undef() && body.get(k::mode).is_undef() { orderRow(book, o) } else { NULL };
        let undoWay =
            if undoRow.t() && js::whole(body.get(k::undo)) && undoRow.get(k::amend).t() && undoRow.get(k::amend).at(body.get(k::undo)).t() {
                undoRow.get(k::amend).at(body.get(k::undo)).get(k::way)
            } else {
                NULL
            };
        let mode = if body.t() && !body.get(k::mode).is_undef() {
            body.get(k::mode)
        } else if undoWay.t() && undoWay.get(k::to).same(o.get(k::mode)) {
            undoWay.get(k::was)
        } else if undoRow.t() && delivery.n() > 0.0 {
            s!("deliver")
        } else {
            o.get(k::mode)
        };
        if delivery.n() > 0.0 && !mode.is(s!("deliver")) {
            return obj! { error: "a collection carries no delivery charge" };
        }
        let ro = oneoff::reasonOf(body); // his reason for a figure outside the band, one line
        if ro.get(k::error).t() {
            return obj! { error: ro.get(k::error) };
        }
        let figs = obj! { qty: qty.fix(3), total: total.fix(2), delivery: delivery.fix(2) };
        let was = obj! { qty: o.get(k::qty).n(), total: js::fix(o.get(k::total).n(), 2), delivery: js::fix(js::n_or0(o.get(k::delivery)), 2) };
        let wayMoves: bool = !mode.same(o.get(k::mode));
        if js::abs(figs.get(k::qty).n() - was.get(k::qty).n()) < 0.0004
            && figs.get(k::total).same(was.get(k::total))
            && figs.get(k::delivery).same(was.get(k::delivery))
            && !wayMoves
        {
            return obj! { status: 409.0, error: "that is what the order already says" };
        }
        if figs.get(k::qty).n() < o.get(k::moved).n0() - 0.0004 {
            return obj! { error: cat!["the size cannot go under the ", o.get(k::moved), " already handed over"] };
        }
        if o.get(k::closed).t() && js::abs(figs.get(k::qty).n() - was.get(k::qty).n()) > 0.0004 {
            return obj! { status: 409.0, error: "the order was closed at what was handed over, so its size stays; amend the price or the delivery" };
        }
        if o.get(k::payments).or(|| list![]).some(&|p, _| p.t() && p.get(k::claim).is(s!("waiting"))) {
            return obj! { status: 409.0, error: "a payment they say they sent waits on this order: answer it first, Received or Not found" };
        }
        let owed: f64 = js::add(figs.get(k::total), figs.get(k::delivery)).fix(2);
        // under what they paid is no longer refused; the fold raises a refund for the difference (refundOnOverpay)
        let over: f64 = js::fix(o.get(k::paid).n0() + o.get(k::credit).n0() - owed, 2); // their credit is paid on the row too
        if !book.t() || book.get(k::version).nil() {
            return obj! { status: 503.0, error: "the mirror is being seeded: try again in a minute" };
        }
        // goods and delivery are in the row's name, so a change of them never names another row of theirs (keyClash)
        if !figs.get(k::total).same(was.get(k::total)) || !figs.get(k::delivery).same(was.get(k::delivery)) {
            let twin = keyClash(book, o, closedKey(objects::merge(&[o, obj! { total: figs.get(k::total), delivery: figs.get(k::delivery) }]), UNDEF));
            if twin.t() {
                return clashError(twin, s!("change it to another figure, or change that sale instead"));
            }
        }
        // never under the floor at the size, and the board is never repriced: what changes is this one order's figure
        // ON A BOOK WITH A PRICE BAND a goods total under the Floor or over the Ceiling at the size is asked once (409, `outside`)
        // and, sent again with his reason, stands as a one-off: the Correction carries the mark beside its fields, and one that brings a marked row back
        // inside the band carries null, which takes the mark off. An undo is never asked (it puts back figures already agreed) and puts back the mark the
        // step it undoes replaced. A book with no band is asked the same way under its Floor, and knows no Ceiling.
        let mut out = NULL;
        let mut mark = UNDEF; // mark undefined: the row's one-off mark is left as it is
        let undoing: bool = body.t() && !body.get(k::undo).is_undef();
        if !figs.get(k::qty).same(was.get(k::qty)) || !figs.get(k::total).same(was.get(k::total)) {
            // a partner's own order is held to his partner price at every size (the drafter's heldFor), read on the row's
            // own account where the book holds the row (a row moved to his -R account or to another party is held as it stands), else on
            // the order's: one for a friend books to his -R account and keeps the Floor. His -R row dated from the scheme's
            // friend day is held to the middle price (heldFor's "friend"), read on the row's own date; a row not on the book yet on the day its Accept
            // dated it, and an undated row as an old one
            let onRow = orderRow(book, o);
            let fl = held::heldFor(
                book,
                o.get(k::product).or(|| s!("salt")),
                figs.get(k::qty),
                if onRow.t() { onRow.get(k::customer) } else { partyOnBook(o, o.get(k::code)) },
                if onRow.t() { onRow.get(k::date).or(|| NULL) } else { dayOf(o, if ackOf(o).t() { dates::from(ackOf(o)) } else { at }) },
            );
            if !fl.t() || !fl.get(k::exact).t() {
                return obj! { status: 409.0, error: cat!["no floor is known at ", figs.get(k::qty), " unit, so no price can be set on it"] };
            }
            let band = held::bandFor(
                book,
                o.get(k::product).or(|| s!("salt")),
                figs.get(k::qty),
                if onRow.t() { onRow.get(k::customer) } else { partyOnBook(o, o.get(k::code)) },
            );
            out = oneoff::outsideBand(figs.get(k::total), fl, band);
            if out.t() && !ro.get(k::why).t() && !undoing {
                let r = oneoff::bandRefusal(out, fl, figs.get(k::qty));
                return objects::assign_all(
                    obj! { status: r.get(k::status), error: r.get(k::error), outside: r.get(k::outside) },
                    &[if r.get(k::underFloor).t() { obj! { underFloor: TRUE } } else { obj! {} }],
                );
            }
            {
                let marked = orderRow(book, o);
                // a row not on the book yet (its pending row still on its way) may carry a mark this read cannot see, so it is cleared all the same
                mark = if out.t() {
                    if ro.get(k::why).t() {
                        oneoff::markOf(out, ro.get(k::why))
                    } else {
                        UNDEF
                    }
                } else if !marked.t() || marked.get(k::oneOff).t() {
                    NULL
                } else {
                    UNDEF
                };
            }
        }
        // money on its way to the row (a claim against the account, cash, a payment typed on the desk) is measured once it lands:
        // the refund is read off the row as it stands when each entry folds, so the figure waits for that money
        let r = if room.t() { room.call(&[ledgerKeyOf(o), ridOwn(o)]) } else { NULL };
        if r.t() && r.get(k::on).n() > 0.004 {
            let paidRow: f64 = js::fix(js::add(was.get(k::total), was.get(k::delivery)).n() - r.get(k::owes).n(), 2);
            if owed < js::add(paidRow, r.get(k::on)).n() - 0.004 {
                return obj! {
                    status: 409.0,
                    error: cat![
                        "the row has ",
                        rm(V::num(paidRow)),
                        " paid and ",
                        rm(r.get(k::on)),
                        " more on its way, so it cannot come to ",
                        rm(V::num(owed)),
                        " until that lands",
                    ],
                };
            }
        }
        if earlier.some(&|x, _| amendHolds(x, book)) {
            return obj! { status: 409.0, error: "an earlier amendment of this order is not on the book yet: wait for it to land" };
        }
        // AN EARLIER AMENDMENT ONLY OPEN IN THE BOOK has moved its row's key in the view, and the order keeps the old key until
        // the return leg follows it (about a minute): until then the order must still find its row at the figures it says, or this change would be measured
        // on no row, or on another sale of theirs, so it waits as the earlier one did
        if earlier.some(&|x, _| openOnly(x, book)) {
            let own = orderRow(book, o);
            if !own.t()
                || js::abs(own.get(k::qty).n() - was.get(k::qty).n()) > 0.0004
                || js::abs(own.get(k::total).n() - was.get(k::total).n()) > 0.004
                || !own.get(k::trip).t() && js::abs(own.get(k::delivery).n0() - was.get(k::delivery).n()) > 0.004
            {
                return obj! { status: 409.0, error: "an earlier amendment of this order is not on the book yet: wait for it to land" };
            }
        }
        if live.t() && live.get(k::status).is(s!("waiting")) {
            return obj! { status: 409.0, error: "an earlier amendment of this order is waiting to be drafted" };
        }
        // A CHANGE OF WAY ALONE, WITH NOTHING HANDED OVER, is the order's alone: the row holds no way
        // until a handover (its `handover`), and the delivery it carries is already the one asked, so a Correction would change nothing and the drafter refuses
        // it. The site takes it at the tap, told as changed, and no row is queued
        if wayMoves && !(body.t() && !body.get(k::undo).is_undef()) && !(o.get(k::moved).n0() > 0.0004) {
            let row = orderRow(book, o);
            if row.t()
                && js::abs(row.get(k::qty).n() - figs.get(k::qty).n()) < 0.0004
                && js::abs(row.get(k::total).n() - figs.get(k::total).n()) < 0.004
                && js::abs(row.get(k::delivery).n0() - figs.get(k::delivery).n()) < 0.004
                && !(row.get(k::handover).t() && rowOut(row) > 0.0004)
                && !row.get(k::trip).t()
            {
                return obj! {
                    siteOnly: TRUE,
                    site: obj! { restate: objects::merge(&[figs, obj! { mode, tell: TRUE }]) },
                    shown: obj! { was: objects::assign_all(obj! { mode: o.get(k::mode).or(|| NULL) }, &[was]), mode },
                };
            }
        }
        let entry = amendEntry(o, o.get(k::code), figs, was, at, if wayMoves { mode } else { UNDEF });
        entry.set(k::orderId, o.get(k::id));
        if !mark.is_undef() {
            entry.get(k::payload).set(k::oneOff, mark);
        }
        // plan 4: AN UNDO OF THE ORDER'S NEWEST CHANGE OF TERMS comes this road, so the order keeps its row: the change must still be
        // the newest move on the row, nothing on its way to it, and these figures the ones it replaced; the Correction then carries exactly what
        // undoing it sets, which the drafter and the fold check again, and the site's restate says it is an undo, which tells the customer
        let mut undone = NULL;
        if body.t() && !body.get(k::undo).is_undef() {
            if !body.get(k::mode).is_undef() && wayMoves {
                return obj! { status: 409.0, error: "an undo puts back figures, never the way" };
            }
            let row = book.and(|| orderRow(book, o));
            let u = if !js::whole(body.get(k::undo)) {
                obj! { fault: "it names no step" }
            } else if row.t() {
                position::undoOf(row, body.get(k::undo))
            } else {
                obj! { fault: "the order's row is not on the book" }
            };
            if u.get(k::fault).t() {
                return obj! { status: 409.0, error: cat!["the undo was refused: ", u.get(k::fault)] };
            }
            if !u.get(k::kind).is(s!("terms")) || u.get(k::fields).keys().some(&|k, _| !list!["qty", "total", "delivery", "cost", "unpriced"].includes(k)) {
                return obj! { status: 409.0, error: "that change on a site order is undone by hand" };
            }
            if r.t() && r.get(k::on).n() > 0.004 {
                return obj! { status: 409.0, error: "money is already on its way to this row: decide it before undoing a move" };
            }
            if o.get(k::paid).n0() - o.get(k::queued).or(|| obj! {}).get(k::paid).n0() > 0.004 {
                return obj! { status: 409.0, error: "the order has a payment the book has not heard yet: wait for it to land" };
            }
            let back = objects::merge(&[row]);
            for one in u.get(k::fields).entries().iter() {
                let k = js::item(one, 0);
                let v = js::item(one, 1);
                if v.is_null() {
                    back.delete(k.key());
                } else {
                    back.put(k, v);
                }
            }
            if js::abs(figs.get(k::qty).n() - back.get(k::qty).n()) > 0.0004
                || js::abs(figs.get(k::total).n() - back.get(k::total).n()) > 0.004
                || js::abs(figs.get(k::delivery).n() - back.get(k::delivery).n0()) > 0.004
            {
                return obj! { status: 409.0, error: "the undo changed since it was read: read the order again" };
            }
            entry.get(k::payload).set(k::fields, objects::merge(&[u.get(k::fields)]));
            entry.get(k::payload).set(k::undo, u.get(k::i));
            // the figures put back sit outside the band: the mark the undone step replaced (the fold keeps it on the step, oneOffWas) comes back with them
            let kept = if out.t() && row.get(k::amend).t() && row.get(k::amend).at(u.get(k::i)).t() {
                row.get(k::amend).at(u.get(k::i)).get(k::oneOffWas)
            } else {
                NULL
            };
            if oneoff::markOk(kept) {
                entry.get(k::payload).set(k::oneOff, obj! { why: kept.get(k::why), side: kept.get(k::side), by: kept.get(k::by) });
            }
            undone = u.get(k::i);
        }
        let shown = objects::assign_all(obj! { was }, &[figs]);
        if wayMoves {
            shown.set(k::mode, mode);
            shown.get(k::was).set(k::mode, o.get(k::mode).or(|| NULL));
        }
        if over > 0.004 {
            shown.set(k::refund, over);
        }
        if !undone.nil() {
            shown.set(k::undo, undone);
        }
        objects::assign_all(
            obj! {
                entry,
                queueIt: TRUE,
                site: obj! {
                    restate: objects::merge(&[
                        figs,
                        if wayMoves { obj! { mode } } else { obj! {} },
                        if !undone.nil() { obj! { undo: TRUE } } else { obj! { tell: TRUE } },
                    ]),
                },
                shown,
            },
            &[if over > 0.004 { obj! { refund: over } } else { obj! {} }],
        )
    })
}

/// LOWER WHAT IS PAID OR HANDED OVER, from Salt Admin's Change sheet, with his reason.
/// Body { paid?, moved?, why }: the NEW figures on the order, each under what it holds now, and his one line (3 to 120 characters), which reaches
/// the ledger note only and never the customer. One Correction of the order's row, an Amendment for Approve like a restate, setting the row's
/// `cash` and `deliveredQty` lower by the same differences, clearing `paidOn` once it is paid under what it comes to and `deliveredOn` once nothing
/// is out, and carrying `expect` (expect.rs): the row's figures it was measured on, which the drafter and the fold check again, so a payment
/// or handover that folds first refuses it rather than being overwritten (Fable's review). The site lowers the order at the tap, told as changed.
/// Measured on the row only where row and order already tie (the return leg's own readings, rowPaidFor and rowOut), so their credit, an offset and
/// an advance are never what comes down; a lower of paid that would leave a refund already raised on the row unowed is refused: the refund is
/// marked paid instead (Fable's review). ctx: { book (with its refunds), room, earlier, live }, as restateTap's.
pub fn lowerTap(o: V, at: V, body: V, ctx: V) -> V {
    js::tidy(|| {
        take!(ctx, book, room, earlier, live);
        if !AGREED_ON_SITE.includes(o.get(k::status)) && !o.get(k::status).is(s!("done")) {
            return obj! { status: 409.0, error: cat!["this order is ", o.get(k::status), ", so nothing on it is taken back"] };
        }
        let num = move |v: V| -> bool { v.is_num() && v.finite() };
        let has = obj! {
            paid: if body.t() { V::bool(!body.get(k::paid).is_undef()) } else { FALSE },
            moved: if body.t() { V::bool(!body.get(k::moved).is_undef()) } else { FALSE },
        };
        if !has.get(k::paid).t() && !has.get(k::moved).t() {
            return obj! { error: "say what is lowered: what is paid, what is handed over, or both" };
        }
        let ro = oneoff::reasonOf(obj! { oneOff: body.get(k::why) });
        if ro.get(k::error).t() || !ro.get(k::why).t() {
            return obj! { error: "say why, in one line of 3 to 120 characters, with no < or >" };
        }
        let nowPaid: f64 = js::fix(o.get(k::paid).n0(), 2);
        let nowMoved: f64 = js::fix(o.get(k::moved).n0(), 3);
        let paid = if has.get(k::paid).t() { body.get(k::paid) } else { V::num(nowPaid) };
        let moved = if has.get(k::moved).t() { body.get(k::moved) } else { V::num(nowMoved) };
        if !num(paid) || paid.n() < 0.0 || !num(moved) || moved.n() < 0.0 {
            return obj! { error: "what is paid and what is handed over are figures from nothing" };
        }
        let dPaid: f64 = js::fix(nowPaid - paid.n(), 2);
        let dMoved: f64 = js::fix(nowMoved - moved.n(), 3);
        if dPaid < -0.004 || dMoved < -0.0004 {
            return obj! { error: "this only takes back: a payment or a handover is recorded as it arrives" };
        }
        if !(dPaid > 0.004) && !(dMoved > 0.0004) {
            return obj! { status: 409.0, error: "that is what the order already holds" };
        }
        if o.get(k::payments).or(|| list![]).some(&|p, _| p.t() && p.get(k::claim).is(s!("waiting"))) {
            return obj! { status: 409.0, error: "a payment they say they sent waits on this order: answer it first, Received or Not found" };
        }
        let told = o.get(k::queued).or(|| obj! {});
        if nowPaid > told.get(k::paid).n0() + 0.004 || nowMoved > told.get(k::moved).n0() + 0.0004 {
            return obj! { status: 409.0, error: "the order has a move the book has not heard yet: wait for it to land" };
        }
        if !book.t() || book.get(k::version).nil() {
            return obj! { status: 503.0, error: "the mirror is being seeded: try again in a minute" };
        }
        let row = orderRow(book, o);
        if !row.t() {
            return obj! { status: 409.0, error: "the order's row is not on the book yet: wait for it to land" };
        }
        if js::abs(rowPaidFor(o, row) - nowPaid) > 0.004 || js::abs(rowOut(row) - nowMoved) > 0.0004 {
            return obj! { status: 409.0, error: "the order and its row do not agree yet: wait for the Desk to catch up, then try again" };
        }
        let r = if room.t() { room.call(&[ledgerKeyOf(o), ridOwn(o)]) } else { NULL };
        if r.t() && r.get(k::on).n() > 0.004 {
            return obj! { status: 409.0, error: "money is already on its way to this row: decide it before taking any back" };
        }
        if earlier.some(&|x, _| amendHolds(x, book)) {
            return obj! { status: 409.0, error: "an earlier amendment of this order is not on the book yet: wait for it to land" };
        }
        if live.t() && live.get(k::status).is(s!("waiting")) {
            return obj! { status: 409.0, error: "an earlier amendment of this order is waiting to be drafted" };
        }
        let cash: f64 = js::fix(row.get(k::cash).n0(), 2);
        let deliv: f64 = js::fix(row.get(k::deliveredQty).n0(), 3);
        if dPaid > cash + 0.004 {
            return obj! { status: 409.0, error: cat!["the row holds only ", rm(V::num(cash)), " paid in money, so no more of it is taken back here"] };
        }
        if dMoved > deliv + 0.0004 {
            return obj! { status: 409.0, error: cat!["the row holds only ", deliv, " unit handed over as goods, so no more is taken back here"] };
        }
        let newCash: f64 = js::fix(cash - dPaid, 2);
        let newDeliv: f64 = js::fix(deliv - dMoved, 3);
        // their credit is paid on the row as cash; an offset (settledRM) beside it can leave the cash under the credit, so it is held (Fable's review)
        if dPaid > 0.004 && newCash < row.get(k::credit).n0() - 0.004 {
            return obj! { status: 409.0, error: "their credit is paid on this row and is not taken back here" };
        }
        let owed: f64 = position::txOwed(row);
        let after: f64 = position::txPaid(row).n() - dPaid;
        let had: f64 = book
            .get(k::customerRefunds)
            .or(|| list![])
            .sum(&|a, x, _| a + (if x.t() && x.get(k::rid).same(row.get(k::rid)) { x.get(k::amount).n0() } else { 0.0 }), 0.0);
        if dPaid > 0.004 && had > 0.004 && after - owed < had - 0.004 {
            return obj! {
                status: 409.0,
                error: cat![rm(V::num(js::fix(js::min(dPaid, had), 2))), " of this is already their refund on this order: mark the refund paid instead"],
            };
        }
        let fields = obj! {};
        let expect = obj! {};
        let said = list![];
        if dPaid > 0.004 {
            fields.set(k::cash, newCash);
            expect.set(k::cash, cash);
            said.push(cat!["paid ", rm(V::num(nowPaid)), " to ", rm(paid)]);
            if row.get(k::paidOn).t() && after < owed - 0.004 {
                fields.set(k::paidOn, NULL);
            }
        }
        if dMoved > 0.0004 {
            fields.set(k::deliveredQty, newDeliv);
            expect.set(k::deliveredQty, deliv);
            said.push(cat!["handed over ", nowMoved, " to ", moved, " unit"]);
            if !(newDeliv + row.get(k::advanceUnits).n0() + row.get(k::settledKg).n0() > 0.0004) {
                if row.get(k::deliveredOn).t() {
                    fields.set(k::deliveredOn, NULL);
                }
                // nothing is out, so the row says no way: goods going out later say their own
                if row.get(k::handover).t() {
                    fields.set(k::handover, NULL);
                }
            }
        }
        let atD = if dates::is(at) { at } else { dates::from(at) };
        let books = partyOnBook(o, o.get(k::code));
        let entry = obj! {
            at: dates::to_iso(atD),
            r#type: "SELL",
            party: books,
            qty: o.get(k::qty).n(),
            total: o.get(k::total).n(),
            status: "Amendment",
            raw: cat!["Lowered ", books, ", order ", o.get(k::id), ": ", said.join(s!(", "))],
            payload: obj! {
                mode: "amend",
                kind: "Correction",
                direction: "SELL",
                party: books,
                rid: ridFor(o),
                orderKey: ledgerKeyOf(o),
                orderCode: NULL,
                linkTo: NULL,
                assoc: NULL,
                downstream: NULL,
                date: klDate(atD),
                qty: 0.0,
                total: 0.0,
                cash: 0.0,
                kg: 0.0,
                fields,
                expect,
                note: cat!["Taken back after Accept for order ", o.get(k::id), ": ", said.join(s!(", ")), ". His reason: ", ro.get(k::why), "."],
            },
            orderId: o.get(k::id),
        };
        // the figures it was measured on ride along, so the order book takes it only from them (Fable's review): a move landing between is a refusal, never a
        // wipe
        let site = obj! {
            lower: objects::assign_all(
                obj! { tell: TRUE },
                &[
                    if dPaid > 0.004 { obj! { paid: paid.fix(2), wasPaid: nowPaid } } else { obj! {} },
                    if dMoved > 0.0004 { obj! { moved: moved.fix(3), wasMoved: nowMoved } } else { obj! {} },
                ],
            ),
        };
        let shown = objects::assign_all(
            obj! { was: obj! { paid: nowPaid, moved: nowMoved } },
            &[if dPaid > 0.004 { obj! { paid: paid.fix(2) } } else { obj! {} }, if dMoved > 0.0004 { obj! { moved: moved.fix(3) } } else { obj! {} }],
        );
        obj! { entry, queueIt: TRUE, site, shown }
    })
}

/// ---- THE ORDER IMPORT: an older sale's site order, BORN TOLD ---------------------------------
/// PURE. importOf reads one sales row and what the site and the book already say about it, and answers `{ order }` (a done order whose `queued`
/// already states the row, so orderWork owes the book nothing) or `{ refused }` with a plain reason. importPlan runs it over every row, a trip
/// whole (one order a line under one sheet, the carrying line first) or not at all, and refuses a key two live rows share.
/// ctx: { users: {code: username} (a -R bucket's row under its associate's username), orders: every site order of any status,
///        onWay: Set of rids and keys with money, a Correction or a yes on its way, test: Set of test usernames, keys: Map key -> live rows (importPlan) }.
/// The history entry carries `status`, the shape every other entry has (stageAt reads it), and `by: "import"`. `rwd` is left to the pass: rwdOf
/// needs the whole book, which a row alone does not give.
pub fn klDay(iso: V) -> V {
    dates::to_iso(dates::new(dates::get_time(dates::from(iso)) + 8.0 * 3600000.0)).slice(0.0, 10.0)
}

pub fn importOf(row: V, ctx: V) -> V {
    js::tidy(|| {
        let c = ctx.or(|| obj! {});
        let no = move |why: V| -> V { obj! { refused: why } };
        if !row.t() || !row.is_object() {
            return no(s!("not a sale"));
        }
        if row.get(k::supplier).t() && !row.get(k::customer).t() {
            return no(s!("a purchase"));
        }
        let code = row.get(k::customer);
        if !code.t() {
            return no(s!("a sale with no customer"));
        }
        if row.get(k::road).is(s!("fold")) || row.get(k::goodwill).t() || row.get(k::rewardOf).t() || row.get(k::loyal).t() {
            return no(s!("a reward or loyalty unit the fold raised"));
        }
        if row.get(k::cancelled).t() {
            return no(s!("cancelled"));
        }
        if row.get(k::defaulted).t() {
            return no(s!("written off"));
        }
        let qty: f64 = row.get(k::qty).n();
        let total: f64 = row.get(k::total).n();
        let own: f64 = row.get(k::delivery).n0();
        if !(qty > 0.0) || !(total > 0.0) {
            return no(s!("no size or goods to carry"));
        }
        if !isDay(row.get(k::date)) {
            return no(s!("no date"));
        }
        if !regex::test(r"[0-9]", "", row.get(k::rid).or(|| EMPTY).text()) {
            return no(s!("no rid"));
        }
        let out: f64 = rowOut(row);
        if position::txAdvance(row) > 0.004 || out < qty - 0.0004 {
            return no(s!("still owing money or goods"));
        }
        let u = c.get(k::users).or(|| obj! {}).at(code);
        if !u.t() {
            return no(s!("the account has no username"));
        }
        if c.get(k::test).t() && sets::has(c.get(k::test), u) {
            return no(s!("a test account"));
        }
        let key = position::ovKey(row);
        let live = c.get(k::keys).and(|| sets::map_get(c.get(k::keys), key)).or(|| list![]);
        let other = live.filter(&|s, _| !s.same(row));
        if js::t(other.len()) {
            return no(if other.some(&|s, _| !s.get(k::cancelled).t()) {
                s!("another live sale shares its key")
            } else {
                s!("another sale, cancelled, shares its key")
            });
        }
        let orders = c.get(k::orders).or(|| list![]);
        let named =
            orders.find(&|o, _| o.t() && (o.get(k::rid).t() && o.get(k::rid).same(row.get(k::rid)) || o.get(k::ledgerKey).t() && ledgerKeyOf(o).same(key)));
        if named.t() {
            return no(cat!["an order already names it (", named.get(k::id), ")"]);
        }
        let at = dates::to_iso(dates::from(cat![row.get(k::date), "T00:00:00+08:00"]));
        let ended = list!["cancelled", "declined"]; // a done order with no key is a bar too: its row is unknown
        let loose = orders.find(&|o, _| {
            o.t()
                && o.get(k::u).same(u)
                && !ended.includes(o.get(k::status))
                && !o.get(k::ledgerKey).t()
                && !o.get(k::rid).t()
                && (if isDay(o.get(k::on)) { o.get(k::on) } else { klDay(o.get(k::at)) }).same(row.get(k::date))
        });
        if loose.t() {
            return no(cat!["their order that day (", loose.get(k::id), ") names no row"]);
        }
        let way = c.get(k::onWay).or(|| sets::new_set());
        if sets::has(way.on(k::has), row.get(k::rid)) || sets::has(way, key) {
            return no(s!("money, a Correction or a yes is on its way to it"));
        }
        let trip = if row.get(k::trip).t() { row.get(k::trip).text() } else { EMPTY };
        let carrier: bool = !trip.t() || own > 0.004;
        let delivery: f64 = if trip.t() && !carrier { 0.0 } else { js::fix(own, 2) };
        let mode = if trip.t() || own > 0.004 || row.get(k::handover).is(s!("delivered")) { s!("deliver") } else { s!("collect") };
        let digits = row.get(k::rid).text().replace(r"[^0-9]", "g", EMPTY).slice(-7.0, f64::INFINITY);
        let credit: f64 = row.get(k::credit).n0();
        let o = obj! {
            id: cat![row.get(k::date).on(k::replace).replace(r"-", "g", EMPTY), "0000", if trip.t() && !carrier { s!("01") } else { s!("00") }, "-i", digits],
            u,
            status: "done",
            product: row.get(k::product).or(|| s!("salt")),
            qty,
            total,
            delivery,
            mode,
            forFriend: position::isBucket(code),
            credit,
            movedOn: row.get(k::deliveredOn).or(|| row.get(k::date)),
            at,
            imported: TRUE,
            rid: row.get(k::rid),
            ledgerKey: key,
            rateAsk: at,
            payments: list![],
            msgs: list![],
            claimed: 0.0,
            history: list![obj! { at, status: "done", by: "import" }],
        };
        if trip.t() {
            o.set(k::sheet, cat!["imp-", trip]);
        }
        o.set(k::paid, rowPaidFor(o, row));
        o.set(k::moved, out);
        o.set(k::queued, obj! { ack: at, paid: o.get(k::paid), moved: o.get(k::moved) });
        obj! { order: o }
    })
}

pub fn importPlan(book: V, ctx: V) -> V {
    js::tidy(|| {
        let sales = book.and(|| book.get(k::sales)).or(|| list![]).filter(&|s, _| s.t() && s.get(k::customer).t());
        let keys = sets::new_map();
        for s in sales.iter() {
            let k = position::ovKey(s);
            sets::map_get(keys, k).or(|| sets::map_get(sets::map_set(keys, k, list![]), k)).push(s);
        }
        let c = objects::merge(&[ctx, obj! { keys }]);
        let orders = list![];
        let refused = list![];
        let done = sets::new_set();
        let trips = sets::new_map();
        for s in sales.iter() {
            if s.get(k::trip).t() && !s.get(k::cancelled).t() {
                sets::map_get(trips, s.get(k::trip)).or(|| sets::map_get(sets::map_set(trips, s.get(k::trip), list![]), s.get(k::trip))).push(s);
            }
        }
        for s in sales.iter() {
            if sets::has(done, s) {
                continue;
            }
            let lines = if s.get(k::trip).t() && !s.get(k::cancelled).t() { sets::map_get(trips, s.get(k::trip)) } else { list![s] };
            lines.for_each(&|x, _| {
                sets::add(done, x);
            });
            let fault = if s.get(k::trip).t() && !s.get(k::cancelled).t() { position::tripFault(lines) } else { NULL };
            let got = lines.map(&|x, _| if fault.t() { obj! { refused: fault } } else { importOf(x, c) });
            let bad = got.find(&|g, _| g.get(k::refused).t());
            if bad.t() {
                lines.for_each_placed(&|x, i| {
                    refused.push(obj! { rid: x.get(k::rid).or(|| NULL), why: got.nth(i).get(k::refused).or(|| cat!["its trip's ", bad.get(k::refused)]) });
                });
                continue;
            }
            got.for_each(&|g, _| {
                orders.push(g.get(k::order));
            });
        }
        orders.sort(&|a, b| position::textOrder(a.get(k::id).text(), b.get(k::id).text()));
        obj! { orders, refused }
    })
}

/// ---- EVERY SALE HAS ITS ORDER (item 2 of docs/plan-ledger-simplify.html; the roads: docs/DESK.md "Every road that mints a sale") ------
/// PURE. A live customer row is named when a live order (not cancelled or declined, not a test account's) carries its rid, or names its key and the
/// row is that key's row as the tie-out's rowIndex reads it (`idx.byKey`: the one live site row at a key whose twins are cancelled, s395's shape);
/// several orders naming one row are a shared group, whose sums the tie-out checks. A row importOf refuses for a reason in ORDER_NOT_NEEDED needs no
/// order; ORDERLESS_KNOWN names the rows known to have none yet, each with its reason (in code, beside the rule). The rest is
/// returned, rows as they stand: a reading for the Ledger check, never a fault, so the import that cures one is never blocked.
pub static ORDER_NOT_NEEDED: js::Table = js::Table::of(|| {
    list!["a purchase", "a sale with no customer", "a reward or loyalty unit the fold raised", "cancelled", "written off", "no size or goods to carry"]
});

/// s182, s235 and s236 (CN3-WM, still owing) left the list when he wrote them off; a written-off row needs no order
pub static ORDERLESS_KNOWN: js::Table = js::Table::of(|| obj! {
    s053: "two live sales of one day and figure, which no order can tell apart (with s208)",
    s208: "two live sales of one day and figure, which no order can tell apart (with s053)",
    s234: "a line of a trip whose other line an order already names",
});

pub fn orderlessSales(book: V, orders: V, idx: V) -> V {
    js::tidy(|| {
        let live = orders.or(|| list![]).filter(&|o, _| o.t() && !o.get(k::test).t() && !list!["cancelled", "declined"].includes(o.get(k::status)));
        let rids = sets::set_of(live.filter(&|o, _| o.get(k::rid).t()).map(&|o, _| o.get(k::rid).text()));
        let keys = sets::set_of(live.filter(&|o, _| o.get(k::ledgerKey).t()).map(&|a0, _| ledgerKeyOf(a0)));
        let byKey = idx.and(|| idx.get(k::byKey)).or(|| sets::new_map());
        let out = list![];
        // a key's one live row is its row whatever cancelled twin sits beside it (a hand row with a cancelled twin after it is byKey's no more)
        let liveAt = sets::new_map();
        for s in book.and(|| book.get(k::sales)).or(|| list![]).iter() {
            if s.t() && s.is_object() && !s.get(k::cancelled).t() {
                let k = position::ovKey(s);
                sets::map_set(liveAt, k, js::add(sets::map_get(liveAt, k).or(|| 0.0), 1.0));
            }
        }
        for s in book.and(|| book.get(k::sales)).or(|| list![]).iter() {
            if !s.t() || !s.is_object() {
                continue;
            }
            let why = importOf(s, obj! {}).get(k::refused);
            if why.t() && ORDER_NOT_NEEDED.includes(why) {
                continue;
            }
            if s.get(k::rid).t() && sets::has(rids, s.get(k::rid).text()) {
                continue;
            }
            let k = position::ovKey(s);
            if sets::has(keys, k) && (sets::map_get(byKey, k).same(s) || sets::map_get(liveAt, k).is_n(1.0)) {
                continue;
            }
            if s.get(k::rid).t() && ORDERLESS_KNOWN.has(s.get(k::rid).key()) {
                continue;
            }
            out.push(s);
        }
        out
    })
}

/// What the module works out once, when the engine starts.
pub fn start() {
    js::fill(&[&AGREED_ON_SITE, &ORDER_NOT_NEEDED, &ORDERLESS_KNOWN])
}
