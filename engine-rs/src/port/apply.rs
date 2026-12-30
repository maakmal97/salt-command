//! apply: THE BOOKING LAW. How an amendment is written on a row (applyAmend), and what a planned batch does to a book (applyBatch): the rows, the cost
//! stamps, the rids, the counts, the roll and the renames, in one order for the fold (tools/fold.mjs) and for the Book's own tap (src/book.js) alike.
//!
//! PURE. No file, no clock, no reading of the master. What a caller reads from disk or the clock comes in through `ctx`: { driftBooks,
//! pinnedInMaster(code), today, reward } for the plan, and { nextRid, sortBook } for the booking. applyBatch works on a clone of the book and answers it;
//! applyEntry and applyInto write in the book they are handed. Its exports cross through hand.rs, and engine/apply.mjs is the other half. Nothing under
//! stmt/ may import it.

use super::{rules, expect, oneoff, rid, pricing, position, vault_check};
use crate::rt::{self as js, arrays, dates, funcs, host, json, objects, regex, sets, words::k, EMPTY, FALSE, NULL, TRUE, UNDEF, V};
use crate::{cat, list, obj, s, spread, take, val};

pub fn r2(v: f64) -> f64 {
    let _r = js::Region::new();
    js::fix(v, 2)
}

/// which entry made each of a plan's moves (a WeakMap, so the plan's own text is unchanged)
static mut MOVE_OF__: V = UNDEF;

pub fn MOVE_OF() -> V {
    unsafe {
        if MOVE_OF__.is_undef() {
            MOVE_OF__ = js::stays(sets::new_map());
        }
        MOVE_OF__
    }
}

static mut PLANNED__: V = UNDEF;

pub fn PLANNED() -> V {
    unsafe {
        if PLANNED__.is_undef() {
            PLANNED__ = js::stays(sets::new_set());
        }
        PLANNED__
    }
}

/// a plan planBatch did not build (or a clone of one) has no attribution, so this throws rather than answer [] (applyInto reads it for every entry)
pub fn movesOf(p: V, it: V) -> V {
    js::tidy(|| {
        if !sets::has(PLANNED(), p) {
            host::throw(s!("movesOf: not a plan built by planBatch"));
        }
        p.get(k::moves).filter(&|m, _| sets::map_get(MOVE_OF(), m).same(it.get(k::id)))
    })
}

/// a row the tap booked keeps the DRAFTER's cost; the notes' cost, which the model returns at the fold, does not move it, as for a new sale
pub fn isBooked(src: V) -> bool {
    src.t() && src.get(k::row).t() && !src.get(k::row).get(k::booked_seq).nil()
}

/// a change of way as the desk writes it on a Correction (stages amendEntry): from one of the two ways to the other
pub fn wayOk(w: V) -> bool {
    w.t()
        && (w.get(k::was).is(s!("collect")) && w.get(k::to).is(s!("deliver")) || w.get(k::was).is(s!("deliver")) && w.get(k::to).is(s!("collect")))
}

pub fn prodOf(row: V) -> V {
    row.and(|| row.get(k::product)).or(|| s!("salt"))
}

/// The attribution rule lives in position.rs, because the desk, the fold and the
/// phone payload all need the same answer to "who is the associate on this row". A copy here
/// or in the master is exactly the drift the engine exists to stop.
/// THE FIRST STEP OF A TRAIL IS THE ROW AS BOOKED, READ WITH THE ROW'S OWN RULER. txPaid and
/// txDeliv read cash, settledRM, deliveredQty and settledKg and know nothing of a lot: on a lot
/// paid in full with 12.5 unit received they read 0 and 0 unit, so its first Correction would
/// open its trail with "as booked: nothing paid, nothing received". One helper, and the desk's
/// ovSeed is its mirror.
pub fn seedStep(row: V, dir: V) -> V {
    obj! {
        date: row.get(k::date),
        kind: "Fulfilment",
        cash: if dir.is(s!("BUY")) { V::num(position::poCash(row)) } else { position::txPaid(row) },
        kg: if dir.is(s!("BUY")) { position::poRecvUnits(row) } else { position::txDeliv(row) },
        note: cat!["as booked", if row.get(k::date).t() { EMPTY } else { s!(", pending and undated") }],
    }
}

pub fn applyAmend(row: V, pay: V, dir: V, note: V) {
    let _r = js::Region::new();
    // exported so the suite can FOLD a cancellation rather than grep the source for one
    // A CORRECTION REWRITES WHAT THE ROW SAYS, and nothing else. It moves no cash and no stock,
    // so cash, deliveredQty, receivedQty and the shelf are untouched by design: those move by
    // fulfilment, and letting an editor set them directly would put two writers on one figure.
    //
    // WHAT IT DOES WRITE, besides the field, is a line in the trail saying what the value was
    // before. The rate is the record: a row whose price changed without saying so is worse than
    // no row at all, so every correction leaves its old value readable in `mod`.
    // A CORRECTION REWRITES WHAT THE ROW SAYS, and that is EVERY attribute a
    // person states: what was traded, who it books to, when, what has actually moved, what was
    // settled other than in cash, and the row's own flags. It still writes nothing the desk
    // computes: rid is identity, amend and mod are the trail, rev/ref/refKg follow from the
    // attribution, and a purchase's status is recomputed from cash against total below.
    //
    // WHAT IT ALWAYS WRITES, besides the fields, is a line saying what each was before. The rate
    // is the record: a row whose price or party changed without saying so is worse than no row,
    // so every correction leaves its old values readable in `mod`.
    if pay.get(k::kind).is(s!("Correction")) {
        // the SHELF follows a corrected deliveredQty or receivedQty through plan()'s moves; this applier
        // still writes only the row.
        // CAPTURE THE PAYMENT BEFORE ANY FIELD IS WRITTEN. poCash reads status:"paid" as
        // meaning the row's TOTAL, so calling it after a total correction returns the NEW total as
        // the amount paid, and a 10 price fix would read as 10 already paid. Read once, at
        // the top, off the row as it arrived.
        let paidBefore: f64 = position::poCash(row);
        let f = pay.get(k::fields).or(|| obj! {});
        // and the WRITER refuses too, rather than trusting the plan above to have looked. A
        // correction reaching applyAmend by any other road -- a hand-written _to_fold.json, the
        // differential test, a future caller -- got no check at all before this line.
        let faults = position::correctionFaults(row, f, V::bool(!dir.is(s!("BUY"))));
        if js::t(faults.len()) {
            host::throw(faults.nth(0.0));
        }
        // plan 4: AN UNDO IS CHECKED AGAIN BY THE WRITER, on the row as it arrives: the newest move still, and the figures undoing it sets
        let undo = if !pay.get(k::undo).nil() { position::undoOf(row, pay.get(k::undo)) } else { NULL };
        if undo.t() && undo.get(k::fault).t() {
            host::throw(cat!["the undo was refused: ", undo.get(k::fault)]);
        }
        if undo.t() && !position::undoSame(undo.get(k::fields), f) {
            host::throw(s!("the undo was refused: it does not set what undoing that move sets"));
        }
        // a take-back names the row it was measured on, checked on the row as it arrives
        let ex = expect::expectFault(row, pay.get(k::expect));
        if ex.t() {
            host::throw(cat!["the take-back was refused: ", ex]);
        }
        let partyKey = if dir.is(s!("BUY")) { s!("supplier") } else { s!("customer") };
        let attr = position::attributionOf(row, partyKey);
        let buyerNow = if attr.get(k::stream).is(s!("R2")) { attr.get(k::downstream).or(|| NULL) } else { row.at(partyKey).or(|| NULL) };
        let before = objects::merge(&[
            row,
            obj! {
                product: row.get(k::product).or(|| s!("salt")),
                party: buyerNow,
                assoc: attr.get(k::assoc),
                stream: attr.get(k::stream),
                downstream: attr.get(k::downstream),
            },
        ]);
        let asked = move |k: V| -> bool { f.has(k.key()) && !f.at(k).is_undef() };
        // `said` IS BUILT AT THE FOOT OF THIS BLOCK, FROM WHAT WAS WRITTEN, NOT FROM WHAT WAS
        // ASKED. Built from Object.keys(f) while the writes walk CORRECTABLE, the two lists need
        // not agree, and a correction naming `customer` would write nothing and claim a re-key
        // anyway. The fold REFUSES an unknown field, and building the claim from the write makes
        // the whole class impossible, because a field nothing wrote cannot be claimed.
        // Reasons carry the one thing a diff cannot know: WHY a value the editor did not name
        // moved.
        let reasons = obj! {};
        let mut keptCash: bool = false; // a lot's paid figure written as its cash when its total moved (below)

        // THE PLAIN FIELDS: set, or delete when cleared. Everything numeric, dated or textual goes
        // through here, so adding a field to the drafter's table is all it takes to make it
        // editable end to end.
        let PLAIN = list![].concat(&[*position::CORRECT_NUM_POS, *position::CORRECT_NUM_NN, *position::CORRECT_DATE, *position::CORRECT_TEXT]);
        for k in PLAIN.iter() {
            if !asked(k) {
                continue;
            }
            if f.at(k).is_null() {
                row.delete(k.key());
            } else {
                row.put(k, f.at(k));
            }
        }
        // THE COST FOLLOWS THE QUANTITY. `cost` is the order's absolute cost and a
        // Modification rescales it; a Correction of qty wrote the quantity and left the cost, so 1 unit
        // to 2 halved the unit cost and the margin read 78% for 56%. Scaled unless the correction set
        // the cost itself.
        if asked(s!("qty")) && !asked(s!("cost")) && !before.get(k::cost).nil() && before.get(k::qty).n() > 0.0 && row.get(k::qty).n() > 0.0 {
            row.set(k::cost, js::fix(before.get(k::cost).n() / before.get(k::qty).n() * row.get(k::qty).n(), 2));
            reasons.set(k::cost, s!("the order's cost follows its quantity"));
        }
        // A FALSE FLAG IS AN ABSENT FLAG on this book. Every row that is not cancelled simply has
        // no `cancelled` key, and writing cancelled:false would make the corrected row the only
        // one shaped differently from its peers, which is the same reason product:"salt" is
        // deleted rather than written.
        for k in position::CORRECT_BOOL.iter() {
            if !asked(k) {
                continue;
            }
            if f.at(k) == TRUE {
                row.put(k, TRUE);
            } else {
                row.delete(k.key());
            }
        }
        // a lot revived from a default loses the date of the default with it
        if asked(s!("defaulted")) && f.get(k::defaulted) != TRUE {
            row.delete(k::defaultedOn);
        }
        // A ROW WITH AN AGREED FIGURE IS PRICED BY DEFINITION. Same behaviour as a Modification,
        // which has cleared the flag; a correction that sets the total should not need
        // a second tap to say so, and the trail records that it happened.
        if !asked(s!("unpriced")) && asked(s!("total")) && f.get(k::total).n() > 0.005 && row.get(k::unpriced).t() {
            row.delete(k::unpriced);
            reasons.set(k::unpriced, s!("a real total was set"));
        }
        // THE RECEIPT GUARD, on the correction road too. poRecvUnits reads an ABSENT receivedQty as
        // fully received, which is how every settled historical lot is stored. So clearing
        // `pending` alone would walk the whole lot into stock and the cost basis the moment a
        // deposit is recorded; the receipt has to be stated explicitly: nothing has arrived, the
        // lot is on order. ovAmend's fulfilment path does exactly this, for exactly this reason.
        if dir.is(s!("BUY")) && asked(s!("pending")) && f.get(k::pending) != TRUE && row.get(k::receivedQty).nil() {
            row.set(k::receivedQty, 0.0);
            row.set(k::inTransit, TRUE);
            reasons.set(k::receivedQty, s!("the lot is on order and nothing has arrived"));
            reasons.set(k::inTransit, s!("the lot is on order and nothing has arrived"));
        }
        if asked(s!("product")) {
            if f.get(k::product).is(s!("salt")) {
                row.delete(k::product);
            } else {
                row.set(k::product, f.get(k::product));
            }
        }
        // THE ONE-OFF MARK, beside the fields and never among them (no correction form sets it): an amendment of an agreed
        // order outside the price band carries the mark with his reason, and one that brings a marked row back inside the band carries null. A
        // sale's alone, and only in the shape the tap makes; the writer refuses any other, as it refuses a fault.
        if !dir.is(s!("BUY")) && !pay.get(k::oneOff).is_undef() {
            if pay.get(k::oneOff).is_null() {
                row.delete(k::oneOff);
            } else if !oneoff::markOk(pay.get(k::oneOff)) {
                host::throw(s!("the one-off mark on this correction is not one the desk makes"));
            } else {
                row.set(k::oneOff, obj! { why: pay.get(k::oneOff).get(k::why), side: pay.get(k::oneOff).get(k::side), by: pay.get(k::oneOff).get(k::by) });
            }
        }

        // THEN THE ATTRIBUTION, once, from the three fields read together. A per-field write would
        // see them half-applied and book the row to a code that was only ever half-chosen.
        let wantAssoc = if asked(s!("assoc")) { f.get(k::assoc) } else { attr.get(k::assoc) };
        let wantStream = if asked(s!("stream")) { f.get(k::stream) } else { attr.get(k::stream) };
        let mut wantBuyer = if asked(s!("party")) { f.get(k::party) } else { buyerNow };
        if asked(s!("downstream")) && !f.get(k::downstream).is_null() {
            wantBuyer = f.get(k::downstream);
        }
        row.delete(k::rev);
        row.delete(k::r#ref);
        row.delete(k::refKg);
        row.delete(k::downstream);
        if wantAssoc.t() && wantStream.is(s!("R3")) {
            row.put(partyKey, wantBuyer);
            row.set(k::r#ref, wantAssoc);
            row.set(k::refKg, row.get(k::qty));
        } else if wantAssoc.t() {
            // into the associate's bucket, the one writer the drafter and the desk read too; a
            // named buyer is noted, and the bucket itself is never kept as a buyer
            position::bookR2(row, partyKey, wantAssoc, wantBuyer);
        } else {
            // CLEARING AN R2 PUTS THE BUYER BACK, or the row stays booked to the associate with
            // nothing left saying who actually bought it. With no buyer named, a row leaving a
            // bucket goes to the associate who owns it, never to the bucket as a buyer in its own right.
            row.put(partyKey, wantBuyer.or(|| position::ownerCode(row.at(partyKey))));
        }

        // A PURCHASE'S status IS DERIVED, so it is recomputed rather than offered. ovAmend does
        // exactly this after a payment, and a corrected cash or total has to leave the same answer.
        // ONLY WHEN A FIGURE IT DERIVES FROM WAS SET. An old lot stores its payment as
        // status:"paid" with no cash field at all, so an unconditional recompute read paid as
        // zero and flipped the lot to unpaid on ANY correction, a date fix included. Touch the
        // status only when cash or total moved, and read what was asked rather than a raw field
        // that is legitimately absent.
        if dir.is(s!("BUY")) && (asked(s!("cash")) || asked(s!("total"))) {
            // was a raw read, so a lot stored status:"paid" with no cash field read as nothing
            // paid and a price correction alone rewrote it to unpaid, inventing a payable for money
            // already handed over. Five lots on the book are stored that way, 5,450 of them.
            let paid: f64 = if asked(s!("cash")) {
                if !row.get(k::cash).nil() {
                    row.get(k::cash).n()
                } else {
                    0.0
                }
            } else {
                paidBefore
            };
            let status = if paid >= js::n_or0(row.get(k::total)) - 0.009 {
                s!("paid")
            } else if paid <= 0.009 {
                s!("unpaid")
            } else {
                s!("partial")
            };
            // a lot stored paid
            // with NO cash figure reads its total as paid, so once the total moved it read the new total, or nothing once it went partial. What it held
            // paid is written as its cash, said in the trail but kept out of `was`, so an undo restores the total and the lot still reads paid. A lot
            // with its cash written holds that figure already, so nothing moves on it.
            if !asked(s!("cash")) && paidBefore > 0.009 && js::abs(row.get(k::total).n0() - before.get(k::total).n0()) > 0.004 {
                row.set(k::cash, r2(paidBefore));
                keptCash = true;
                reasons.set(k::cash, s!("what was paid is kept as the price moves"));
            }
            row.set(k::status, status);
        }

        // NOW READ THE ROW BACK AND SAY WHAT ACTUALLY MOVED. attributionOf is the same function the
        // desk, the payload and the fold all use to answer who a row books to, so the three stated
        // attribution fields are compared the way they are READ rather than the way they were
        // stored, which is the only comparison that can be trusted after the R2/R3 rewrite above.
        let attrNow = position::attributionOf(row, partyKey);
        let after = objects::merge(&[
            row,
            obj! {
                product: row.get(k::product).or(|| s!("salt")),
                party: if attrNow.get(k::stream).is(s!("R2")) { attrNow.get(k::downstream).or(|| NULL) } else { row.at(partyKey).or(|| NULL) },
                assoc: attrNow.get(k::assoc),
                stream: attrNow.get(k::stream),
                downstream: attrNow.get(k::downstream),
            },
        ]);
        let said = list![];
        let was = obj! {};
        for k in position::CORRECTABLE.iter() {
            let was0 = if before.at(k).is_undef() { NULL } else { before.at(k) };
            let now = if after.at(k).is_undef() { NULL } else { after.at(k) };
            if json::stringify(was0).same(json::stringify(now)) {
                continue;
            }
            let why = if reasons.at(k).t() { cat![", ", reasons.at(k)] } else { EMPTY };
            said.push(cat![k, " ", if was0.nil() { s!("(unset)") } else { was0 }, " to ", if now.nil() { s!("(cleared)") } else { now }, why]);
            if !(k.is(s!("cash")) && keptCash) {
                was.put(k, was0);
            }
        }
        if undo.t() && !js::t(said.len()) {
            host::throw(s!("the undo was refused: the row already says what undoing that move sets"));
        }

        if js::t(said.len()) {
            let line = cat!["corrected", if pay.get(k::date).t() { cat![" on ", pay.get(k::date)] } else { EMPTY }, ": ", said.join(s!("; "))];
            row.set(k::r#mod, if row.get(k::r#mod).t() { cat![row.get(k::r#mod), ", then ", line] } else { line });
            if !row.get(k::amend).t() || !row.get(k::amend).get(k::length).t() {
                // the undated suffix its two sibling seedings carry, and the desk's: a correction on an
                // undated row must seed a step that says the row is pending.
                // SEEDED FROM THE ROW AS IT ARRIVED (`before`), since the step says "as booked" and the
                // fields above are already written: a first handover folded as a Correction would seed its own units at the
                // booking date, and with the units on the Correction's step too they would count twice.
                row.set(k::amend, list![seedStep(before, dir)]);
            }
            // His instruction that overdue counts from the handover: A CORRECTION THAT RESTATES WHAT MOVED
            // CARRIES THE UNITS IT MOVED on its step, the difference the shelf is rolled by, so the day each stage of a
            // site handover went survives on the row: deliveredOn is the last handover's, overwritten at every stage, and
            // the engine's txUnpaidSince walks the steps to date the goods still unpaid. A step moving nothing says 0. The
            // units are the engine's reading, never the raw field: a lot with no receivedQty has received the lot.
            let units = if dir.is(s!("BUY")) {
                funcs::new(Box::new(move |a: &[V]| -> V { position::poRecvUnits(js::arg(a, 0)) }))
            } else {
                funcs::new(Box::new(move |a: &[V]| -> V { position::txPhys(js::arg(a, 0)) }))
            };
            let moved: f64 = js::fix(units.call(&[after]).n() - units.call(&[before]).n(), 3);
            // plan 4: AND IT SAYS WHAT IT REPLACED (`was`), so the change can be undone from its own record. An undo's step names
            // the step it undoes and moves nothing on the walk (its units are the step's it undoes, now passed over), and that step is marked undone.
            let step = obj! {
                date: pay.get(k::date).or(|| NULL),
                kind: "Correction",
                cash: 0.0,
                kg: if undo.t() {
                    val!(0.0)
                } else if js::abs(moved) > 0.0009 {
                    V::num(moved)
                } else {
                    val!(0.0)
                },
                note: note.or(|| line),
                was,
            };
            // and the one-off mark it replaced or took off, so an undo of this step can put it back with the figures (restateTap in stages.rs)
            if !dir.is(s!("BUY")) && !pay.get(k::oneOff).is_undef() && before.get(k::oneOff).t() {
                step.set(k::oneOffWas, before.get(k::oneOff));
            }
            // and the change of way it carried, which the row itself does not say until goods go out, so an undo of this step puts the way back
            if !dir.is(s!("BUY")) && !undo.t() && wayOk(pay.get(k::way)) {
                step.set(k::way, obj! { was: pay.get(k::way).get(k::was), to: pay.get(k::way).get(k::to) });
            }
            if undo.t() {
                step.set(k::undoes, undo.get(k::i));
                // what the undo took back, by the engine's readings, which the site order follows (src/orders.js tellSite)
                let tookCash: f64 = js::fix(position::txPaid(before).n() - position::txPaid(after).n(), 2);
                let tookUnits: f64 = js::fix(position::txPhys(before).n() - position::txPhys(after).n(), 4);
                if !dir.is(s!("BUY")) && (tookCash > 0.004 || tookUnits > 0.0004) {
                    step.set(
                        k::took,
                        objects::merge(&[
                            if tookCash > 0.004 { obj! { cash: tookCash } } else { obj! {} },
                            if tookUnits > 0.0004 { obj! { units: tookUnits } } else { obj! {} },
                        ]),
                    );
                }
            }
            row.set(k::amend, row.get(k::amend).concat(&[list![step]]));
            if undo.t() {
                row.get(k::amend).put(undo.get(k::i), objects::merge(&[row.get(k::amend).at(undo.get(k::i)), obj! { undone: pay.get(k::date).or(|| TRUE) }]));
            }
        }
        if note.t() && !asked(s!("note")) {
            row.set(k::note, cat![note, " ", row.get(k::note).or(|| EMPTY)]);
        }
        return;
    }
    if pay.get(k::kind).is(s!("Modification")) {
        let wasQty = row.get(k::qty);
        let wasTotal = row.get(k::total);
        // CAPTURE THE PAYMENT BEFORE ANY FIELD IS WRITTEN. poCash reads status:"paid" as
        // meaning the row's TOTAL, so calling it after a total correction returns the NEW total as
        // the amount paid, and a 10 price fix would read as 10 already paid. Read once, at
        // the top, off the row as it arrived.
        let paidBefore: f64 = position::poCash(row);
        let modLine = cat![
            "restated",
            if pay.get(k::date).t() { cat![" on ", pay.get(k::date)] } else { EMPTY },
            " from ",
            wasQty,
            " unit / ",
            wasTotal,
            " to ",
            pay.get(k::newQty),
            " unit / ",
            pay.get(k::newTotal),
        ];
        row.set(k::r#mod, if row.get(k::r#mod).t() { cat![row.get(k::r#mod), ", then ", modLine] } else { modLine });
        if dir.is(s!("BUY")) {
            // A LOT KEEPS A TRAIL. This branch and the movement branch below returned before the seed
            // and the step, so a lot restated or fulfilled through the fold carried no trail at all, the one
            // lot with a step (p016) had it written by hand, and the Ledger had nothing to draw. The same
            // seed and the same step the SELL tail writes, in the same order: before the figures move.
            if !row.get(k::amend).t() || !row.get(k::amend).get(k::length).t() {
                row.set(k::amend, list![seedStep(row, dir)]);
            }
            {
                let step = obj! { date: pay.get(k::date), kind: "Modification", cash: 0.0, kg: 0.0 };
                if note.t() {
                    step.set(k::note, note);
                }
                row.set(k::amend, row.get(k::amend).concat(&[list![step]]));
            }
            row.set(k::qty, pay.get(k::newQty));
            row.set(k::total, pay.get(k::newTotal));
            let paid: f64 = paidBefore; // what was paid, not what is now owed
            row.set(
                k::status,
                if paid >= row.get(k::total).n() - 0.009 {
                    s!("paid")
                } else if paid <= 0.009 {
                    s!("unpaid")
                } else {
                    s!("partial")
                },
            );
            // as a Correction does (above), a lot with no cash figure keeps what it paid as its cash
            if row.get(k::cash).nil() && paid > 0.009 && js::abs(row.get(k::total).n0() - wasTotal.n0()) > 0.004 {
                row.set(k::cash, r2(paid));
                row.set(k::r#mod, cat![row.get(k::r#mod), cat!["; cash (unset) to ", row.get(k::cash), ", what was paid is kept as the price moves"]]);
            }
            if note.t() {
                row.set(k::note, cat![note, " ", row.get(k::note).or(|| EMPTY)]);
            }
            return;
        }
        // SELL: qty and total are REPLACED, not added to, which is what "restate" means and what
        // tells this apart from a Fulfilment. Nothing moves, so cash/deliveredQty are untouched.
        if !row.get(k::amend).t() || !row.get(k::amend).get(k::length).t() {
            row.set(k::amend, list![seedStep(row, dir)]);
        }
        let step = obj! { date: pay.get(k::date), kind: "Modification", cash: 0.0, kg: 0.0 };
        if note.t() {
            step.set(k::note, note);
        }
        row.set(k::amend, row.get(k::amend).concat(&[list![step]]));
        // the order's cost is absolute and follows its quantity, so the unit cost it was costed at is kept.
        if !row.get(k::cost).nil() && row.get(k::qty).n() > 0.0 {
            row.set(k::cost, js::fix(position::txUnitCost(row, UNDEF).n() * pay.get(k::newQty).n(), 2));
        }
        row.set(k::qty, pay.get(k::newQty));
        row.set(k::total, pay.get(k::newTotal));
        if row.get(k::unpriced).t() && pay.get(k::newTotal).n() > 0.0 {
            row.delete(k::unpriced);
        }
        return;
    }
    // THE GATE MUST MEASURE THE ORDER OF THE BATCH, NOT ONLY THE ROW. Cancelling a row that
    // has moved nothing is legitimate and passes; recording a movement on a row that is ALREADY
    // cancelled is the same contradiction from the other side. Without this, two approved
    // items against one row are each faultless alone and the outcome turns on which id sorts
    // first: cancel-then-fulfil leaves {cancelled:true, cash:10, deliveredQty:1} with a unit off
    // the shelf carrying neither revenue nor cost, while fulfil-then-cancel throws. Both orders
    // refuse. A Correction, a Modification and a repeat
    // Cancellation are still allowed on a cancelled row, because restating the record of one is not
    // the same as moving goods against it.
    if row.get(k::cancelled).t() && (pay.get(k::cash).n0() > 0.009 || pay.get(k::kg).n0() > 0.009) {
        host::throw(cat![
            "this row is already cancelled, so ",
            if pay.get(k::cash).n0() > 0.009 { cat![pay.get(k::cash).n(), " "] } else { EMPTY },
            if pay.get(k::kg).n0() > 0.009 { cat![pay.get(k::kg).n(), " unit "] } else { EMPTY },
            "cannot be recorded against it: revive it by Correction first, or record the movement on the row that actually carries it",
        ]);
    }
    // a defaulted lot takes no money and no units, as a cancelled row takes none.
    if row.get(k::defaulted).t() && (pay.get(k::cash).n0() > 0.009 || pay.get(k::kg).n0() > 0.009) {
        host::throw(s!(
            "this lot is already a supplier default, so it cannot take a payment or a receipt: restate it by Correction first if it was marked in error"
        ));
    }
    // the writer refuses it too, before it touches the row, rather than trusting plan() to have looked
    // : a payment measured before other money reached the row, which would take it past what it owes
    {
        let pf = position::payFault(row, pay.get(k::cash).n(), V::bool(!dir.is(s!("BUY"))), pay.get(k::drafted));
        if pf.t() {
            host::throw(pf);
        }
    }
    if dir.is(s!("BUY")) {
        // A LOT THAT HAS ARRIVED CANNOT HAVE BEEN DEFAULTED ON. The flag means the supplier
        // took the money and sent nothing, and poRecvUnits short-circuits on it, so setting it on a
        // landed lot does not merely mislabel the row: it ERASES the goods. Defaulting p001 took its
        // received quantity from 12.5 to 0, walking stock that is physically on the shelf out of the
        // book. Seventeen lots were offerable.
        if pay.get(k::kind).is(s!("Default")) {
            let arrived = position::poRecvUnits(row);
            if arrived.n() > 0.009 {
                host::throw(cat![
"this lot has received ",
arrived,
" unit, so it cannot be recorded as a supplier default: a default means nothing arrived. Restate the quantity by Modification for what did arrive, then default the remainder",
]);
            }
            // a default is dated and leaves its step in the lot's trail, as a cancellation does.
            if !row.get(k::amend).t() || !row.get(k::amend).get(k::length).t() {
                row.set(k::amend, list![seedStep(row, dir)]);
            }
            {
                let step = obj! { date: pay.get(k::date), kind: "Default", cash: 0.0, kg: 0.0 };
                if note.t() {
                    step.set(k::note, note);
                }
                row.set(k::amend, row.get(k::amend).concat(&[list![step]]));
            }
            row.set(k::defaulted, TRUE);
            if pay.get(k::date).t() {
                row.set(k::defaultedOn, pay.get(k::date));
            }
            row.delete(k::receivedOn);
            row.delete(k::pending);
            return;
        }
        // this branch RETURNED before the Cancellation handler below, so
        // cancelling a lot set nothing, fell through to the status recompute, and rewrote a lot stored
        // status:"paid" to unpaid. One right-click and an approval, and the chip, the panel, the draft
        // reasoning, plan(), apply() and the desk overlay all reported success.
        // the seed and the step, before anything moves; see the Modification branch.
        if !row.get(k::amend).t() || !row.get(k::amend).get(k::length).t() {
            row.set(k::amend, list![seedStep(row, dir)]);
        }
        {
            let step = obj! { date: pay.get(k::date), kind: pay.get(k::kind), cash: pay.get(k::cash).n0(), kg: pay.get(k::kg).n0() };
            if note.t() {
                step.set(k::note, note);
            }
            row.set(k::amend, row.get(k::amend).concat(&[list![step]]));
        }
        if pay.get(k::kind).is(s!("Cancellation")) {
            let movedB = position::poRecvUnits(row);
            if movedB.n() > 0.009 {
                host::throw(cat![
                    "cancelling this lot would leave it carrying ",
                    movedB,
                    " unit already received, which contradicts itself: restate qty by Modification for what arrived, then cancel the remainder",
                ]);
            }
            row.set(k::cancelled, TRUE);
            if pay.get(k::date).t() {
                row.set(k::cancelledOn, pay.get(k::date));
            }
            return;
        }
        let wasPending: bool = row.get(k::pending).t();
        let wasPaid: bool = row.get(k::status).is(s!("paid"));
        if pay.get(k::cash).n0() > 0.009 || pay.get(k::kg).n0() > 0.009 {
            row.delete(k::pending);
            if wasPending && row.get(k::receivedQty).nil() {
                row.set(k::receivedQty, 0.0);
                row.set(k::inTransit, TRUE);
            }
        }
        if pay.get(k::cash).n0() > 0.009 {
            let before = if wasPending {
                val!(0.0)
            } else if !row.get(k::cash).nil() {
                row.get(k::cash)
            } else if row.get(k::status).is(s!("paid")) {
                row.get(k::total)
            } else {
                val!(0.0)
            };
            row.set(k::cash, js::add(before, pay.get(k::cash).n()).fix(2));
        }
        if pay.get(k::kg).n0() > 0.009 {
            row.set(k::receivedOn, pay.get(k::date));
            let had = if !row.get(k::receivedQty).nil() {
                row.get(k::receivedQty)
            } else if wasPending || row.get(k::inTransit).t() {
                val!(0.0)
            } else {
                row.get(k::qty)
            };
            row.set(k::receivedQty, js::max(0.0, js::min(js::add(had, pay.get(k::kg).n0()).n(), row.get(k::qty).n())));
            if row.get(k::receivedQty).n() >= row.get(k::qty).n() - 0.0001 {
                row.delete(k::inTransit);
            } else {
                row.set(k::inTransit, TRUE);
            }
        }
        // the accumulator nine lines above honours status:"paid" as meaning the total, and this
        // did not, so ANY unit-only fulfilment on a settled lot rewrote it to unpaid and invented
        // supplier bills that had been settled. One convention, read by both.
        let paid: f64 = position::poCash(row);
        row.set(
            k::status,
            if paid >= row.get(k::total).n() - 0.009 {
                s!("paid")
            } else if paid <= 0.009 {
                s!("unpaid")
            } else {
                s!("partial")
            },
        );
        if !row.get(k::date).t() {
            row.set(k::date, pay.get(k::date));
        }
        // the payment that makes a lot paid in full is its paid day, over a day it kept from before its
        // price was raised; a lot already paid keeps its day, and a lot whose raise is corrected back keeps the day it was paid
        if row.get(k::status).is(s!("paid")) && pay.get(k::cash).n0() > 0.009 && (!row.get(k::paidOn).t() || !wasPaid) {
            row.set(k::paidOn, pay.get(k::date));
        }
        return;
    }
    if !row.get(k::amend).t() || !row.get(k::amend).get(k::length).t() {
        row.set(k::amend, list![seedStep(row, dir)]);
    }
    let step = obj! { date: pay.get(k::date), kind: pay.get(k::kind), cash: pay.get(k::cash).n0(), kg: pay.get(k::kg).n0() };
    // a movement carries the cost of what it moved,, from the row's own unit cost. A row
    // the shelf costs below (it.target.cost filled from stockCost) has its cost by the time this runs.
    if pay.get(k::kg).n0() > 0.0001 && !row.get(k::cost).nil() && row.get(k::qty).n() > 0.0 {
        step.set(k::cost, js::fix(position::txUnitCost(row, UNDEF).n() * pay.get(k::kg).n(), 2));
    }
    if note.t() {
        step.set(k::note, note);
    }
    row.set(k::amend, row.get(k::amend).concat(&[list![step]]));
    // this branch sets cancelled, so it must look at what has moved itself: an open row with a
    // unit handed over, reachable on the normal approved road, would otherwise leave the unit off
    // the shelf carrying neither revenue nor cost, with the money still chased. The fold is
    // all or nothing by contract, so a contradictory row stops the batch rather than landing.
    if pay.get(k::kind).is(s!("Cancellation")) {
        // A SALE IS NOT MEASURED WITH THE LOT'S RULER. poRecvUnits
        // falls through to "received in full" when receivedQty is absent, which is TRUE of a lot and
        // true of EVERY SALE EVER WRITTEN, because a sale has no receivedQty at all, so it would refuse
        // every sale cancellation, on the only road into one. The direction picks the ruler, as
        // the walk itself does (position.rs).
        let moved = if dir.is(s!("BUY")) { position::poRecvUnits(row) } else { V::num(js::max(row.get(k::deliveredQty).n0(), position::txEffDeliv(row).n())) };
        if moved.n() > 0.009 {
            host::throw(cat![
                "cancelling this row would leave it carrying ",
                moved,
                " unit already moved, which contradicts itself: restate qty by Modification for what moved, then cancel the remainder",
            ]);
        }
        // THE DATE IS STAMPED ON THE ROW AS WELL AS IN THE TRAIL. A row cancelled by a
        // Correction carries cancelledOn and no Cancellation step; one cancelled here carried the step
        // and no field, so the desk's "Cancelled on" cell and the refund's `since` read the field on
        // three cancelled rows and nothing on four. Both kinds now carry both.
        row.set(k::cancelled, TRUE);
        if pay.get(k::date).t() {
            row.set(k::cancelledOn, pay.get(k::date));
        }
        return;
    }
    row.set(k::cash, js::add(row.get(k::cash).or(|| 0.0), pay.get(k::cash).n0()).fix(2));
    row.set(k::deliveredQty, js::add(row.get(k::deliveredQty).or(|| 0.0), pay.get(k::kg).n0()).fix(2));
    // and the word for how the goods went, where the step says (a sale's handed over and paid, which the plan above carried; a lot returned above)
    if pay.get(k::kg).n0() > 0.009 && position::HANDOVER.includes(pay.get(k::handover)) {
        row.set(k::handover, pay.get(k::handover));
    }
    // the dates the phone and the ledger read: the first movement dates an undated order, and a
    // step that completes delivery or payment stamps the day it did
    if !row.get(k::date).t() {
        row.set(k::date, pay.get(k::date));
    }
    if pay.get(k::kg).n0() > 0.009 && row.get(k::qty).n() > 0.0 && row.get(k::deliveredQty).n() >= row.get(k::qty).n() - 0.0001 {
        row.set(k::deliveredOn, pay.get(k::date));
    }
    // paid in full is the goods and the delivery
    if pay.get(k::cash).n0() > 0.009 && row.get(k::total).n() > 0.0 && row.get(k::cash).n() >= position::txOwed(row) - 0.009 {
        row.set(k::paidOn, pay.get(k::date));
    }
}

/// a held figure as words, so a refusal or a plan line never reads [object Object]: a % lift on the Set Price, or what was sent
pub fn sayLift(v: V) -> V {
    if v.nil() {
        s!("not set")
    } else if v.is_num() {
        if v.n() < 0.0 {
            cat![js::fix(-v.n() * 100.0, 2), "% off"]
        } else {
            cat![js::fix(v.n() * 100.0, 2), "% lift"]
        }
    } else if v.is_object() {
        json::stringify(v)
    } else {
        v.text()
    }
}

pub static STATEMENT_KINDS: js::Table = js::Table::of(|| list!["customer", "reseller", "referral"]);

/// A SUPPLIER GETS A COUNTER ACCOUNT TOO, so Order for them
/// reaches it and a sale to an S code is placed the way every sale is. Only the account: a supplier takes no starting % (STATEMENT_KINDS above
/// still decides that), and its statement shows only what it bought.
pub static ACCOUNT_KINDS: js::Table = js::Table::of(|| spread![..*STATEMENT_KINDS, "supplier"]);

pub fn describe(item: V) -> V {
    js::tidy(|| {
        let r = item.get(k::row).or(|| obj! {});
        if item.get(k::amends).t() {
            if item.get(k::amendKind).is(s!("Modification")) {
                return cat!["Modification on ", item.get(k::amends), ": to ", r.get(k::newQty).nn(|| s!("?")), " unit / ", r.get(k::newTotal).nn(|| s!("?"))];
            }
            if item.get(k::amendKind).is(s!("Correction")) {
                let f = item.get(k::entry).and(|| item.get(k::entry).get(k::payload)).and(|| item.get(k::entry).get(k::payload).get(k::fields)).or(|| obj! {});
                return cat!["Correction on ", item.get(k::amends), ": ", f.keys().join(s!(", ")).or(|| s!("nothing"))];
            }
            return cat![item.get(k::amendKind), " on ", item.get(k::amends), ": cash ", if !r.get(k::cash).nil() { r.get(k::cash) } else { s!("?") }];
        }
        {
            let t2 = item.get(k::collection);
            if t2.is(s!("sales")) {
                return cat![
                    "SELL ",
                    r.get(k::customer),
                    " ",
                    r.get(k::qty),
                    " unit ",
                    prodOf(r),
                    " ",
                    r.get(k::total),
                    if r.get(k::date).t() { cat![" on ", r.get(k::date)] } else { s!(" (pending, undated)") },
                ];
            }
            if t2.is(s!("purchases")) {
                return cat![
                    "BUY ",
                    r.get(k::supplier),
                    " ",
                    r.get(k::qty),
                    " unit ",
                    prodOf(r),
                    " ",
                    r.get(k::total),
                    if r.get(k::pending).t() { s!(" (pending lot)") } else { EMPTY },
                ];
            }
            if t2.is(s!("count")) {
                return cat![
                    "COUNT ",
                    r.get(k::product),
                    " ",
                    r.get(k::qty),
                    " unit on ",
                    r.get(k::date),
                    " (book said ",
                    r.get(k::was),
                    ", difference ",
                    r.get(k::drift),
                    ")",
                ];
            }
            if t2.is(s!("loss")) {
                return cat!["LOSS ", r.get(k::kg), " unit ", r.get(k::product), " on ", r.get(k::date), ": ", r.get(k::why)];
            }
            if t2.is(s!("loan")) {
                return cat![
                    if r.get(k::direction).is(s!("in")) { s!("BORROW") } else { s!("LEND") },
                    " ",
                    if r.get(k::form).is(s!("cash")) {
                        cat![r.get(k::valueRM), " in cash"]
                    } else {
                        cat![r.get(k::valueKg), " unit ", r.get(k::product).or(|| s!("salt"))]
                    },
                    " ",
                    if r.get(k::direction).is(s!("in")) { s!("from") } else { s!("to") },
                    " ",
                    r.get(k::party),
                    " on ",
                    r.get(k::date),
                ];
            }
            if t2.is(s!("repayment")) {
                return cat![
                    if r.get(k::by).is(s!("sales")) { s!("CLEAR BY SALES") } else { s!("REPAY") },
                    " ",
                    if r.get(k::form).is(s!("cash")) { r.get(k::rm) } else { cat![r.get(k::kg), " unit ", r.get(k::product).or(|| s!("salt"))] },
                    " ",
                    if r.get(k::direction).is(s!("in")) { s!("to") } else { s!("from") },
                    " ",
                    r.get(k::party),
                    " on loan ",
                    r.get(k::loan),
                    ", ",
                    r.get(k::date),
                    if r.get(k::settles).t() { s!(", settling it") } else { EMPTY },
                ];
            }
            if t2.is(s!("lostDemand")) {
                return cat![
                    "LOST SALE ",
                    r.get(k::kg),
                    " unit ",
                    r.get(k::product),
                    if r.get(k::party).t() { cat![" to ", r.get(k::party)] } else { EMPTY },
                    " on ",
                    r.get(k::date),
                    ": ",
                    r.get(k::why),
                ];
            }
            if t2.is(s!("roster")) {
                if r.get(k::partner).t() {
                    return cat!["PARTNER ", r.get(k::code), ": pays their partner price"];
                }
                return cat![
                    if position::ADDID_APPOINTS.at(r.get(k::kind)).t() { s!("APPOINT") } else { s!("REGISTER") },
                    " ",
                    r.get(k::code),
                    " as ",
                    r.get(k::kind),
                    if r.get(k::parent).t() { cat![" under ", r.get(k::parent)] } else { EMPTY },
                    if r.get(k::tiers).t() {
                        cat![
                            " at ",
                            r.get(k::tiers)
                                .entries()
                                .map(&|pair, _| {
                                    take!(pair, [p, t]);
                                    cat![p, " ", t]
                                })
                                .join(s!(", ")),
                        ]
                    } else {
                        EMPTY
                    },
                ];
            }
            if t2.is(s!("rename")) {
                return cat!["RENAME ", r.get(k::from), " to ", r.get(k::to)];
            }
            if t2.is(s!("edit")) {
                if position::CONTACT_KINDS.includes(r.get(k::kind)) {
                    return if r.get(k::kind).is(s!("lotMark")) {
                        cat!["DELIVERY MARK on ", r.get(k::lot), " from ", r.get(k::party)]
                    } else {
                        cat!["NOTE on ", r.get(k::party)] // no words of the note, they stay in the row
                    };
                }
                return if r.get(k::kind).is(s!("refundPaid")) {
                    cat!["MARK PAID the ", r.get(k::amount), " refund to ", r.get(k::party), " of ", r.get(k::since), ", returned ", r.get(k::paidOn)]
                } else {
                    cat!["REMOVE the ", r.get(k::amount), " refund to ", r.get(k::party), " of ", r.get(k::since)]
                };
            }
            if t2.is(s!("place")) {
                return cat!["PLACE ", r.get(k::places).or(|| obj! {}).keys().join(s!(", ")), " on the map"];
            }
            if t2.is(s!("tierset")) {
                return cat![
                    "THEIR % ",
                    r.get(k::tiers)
                        .or(|| obj! {})
                        .entries()
                        .map(&|e, _| {
                            take!(e, [c, t]);
                            cat![
                                c,
                                " ",
                                t.or(|| obj! {})
                                    .entries()
                                    .map(&|e2, _| {
                                        take!(e2, [p, v]);
                                        cat![p, " ", sayLift(v)]
                                    })
                                    .join(s!(" ")),
                            ]
                        })
                        .join(s!(", ")),
                ];
            }
            if t2.is(s!("priceset")) {
                return cat![
                    "SET THE BOARD for ",
                    r.get(k::product),
                    if js::t(r.get(k::prices).or(|| obj! {}).keys().len()) {
                        cat![
                            ": ",
                            r.get(k::prices)
                                .entries()
                                .map(&|e3, _| {
                                    take!(e3, [q, p]);
                                    cat![q, " unit at ", p]
                                })
                                .join(s!(", ")),
                        ]
                    } else {
                        EMPTY
                    },
                    if r.get(k::hide).or(|| list![]).get(k::length).t() { cat![", hiding ", r.get(k::hide).join(s!(", ")), " unit"] } else { EMPTY },
                ];
            }
            {
                return cat![item.get(k::collection), ": ", json::stringify(r).slice(0.0, 80.0)];
            }
        }
        UNDEF
    })
}

/// ---- the plan: what each item would do, and what is refused -----------------------------
pub fn planBatch(book: V, staged: V, _notes: V, ctx: V) -> V {
    js::tidy(|| {
        // what the fold read from disk and the clock comes in through ctx: { driftBooks, pinnedInMaster(code), today, reward }
        let TODAY = ctx.get(k::today);
        let pinnedInMaster = ctx.get(k::pinnedInMaster);
        let driftBooks = move || -> V { ctx.get(k::driftBooks) };
        // a figure of his is a % lift on a book that has a Set Price and nothing on any other: oil, candy and rice are fixed boards
        // the range is the book's own (salt's band runs -1 to +1, a stated board -0.3 to +0.3), read off its rule
        let ruleOf = move |p: V| -> V { rules::TIER_RULE.at(p).or(|| obj! {}) };
        let tierOk = move |p: V, v: V| -> bool {
            driftBooks().includes(p) && pricing::markOk(v, ruleOf(p)) // a % or one of his tiers
        };
        let notPct =
            move |p: V| -> V { cat![" is not a % from ", pricing::rangeSay(ruleOf(p)).get(k::plain), " (", pricing::rangeSay(ruleOf(p)).get(k::num), ")"] };
        // HIS DECISION: A SALT FIGURE SET IN THE OLD UNIT (a drift, -1 to +1) IS DROPPED, NEVER READ AS A %: 0.3 then meant 30% of the floor, now 30% on the
        // Set Price, and everyone starts at 0%. The batch is not refused: the customer books on the Set Price with no figure held, and a note says the old
        // figure was dropped. A tierset whose only content was such a figure folds as a no-op. A clear (null) carries no figure. THE UNIT IS THE GATE, THE
        // STAMP IS THE SECOND NET. The new forms send unit "pct" with every salt figure (on the row: row.unit); a figure with none came from a page cached from
        // before the deploy, whose `at` is the page's own clock and can be later than the switch. The stamp still drops one stamped before RULES.liftSince,
        // whatever its unit.
        let liftAt: f64 = js::date_parse(rules::RULES.get(k::liftSince));
        let oldWhy = move |it: V, p: V, v: V| -> V {
            if !(driftBooks().includes(p) && !v.is_null() && !v.is_undef()) {
                NULL
            } else if !pricing::unitOk(ruleOf(p), it.get(k::row).and(|| it.get(k::row).get(k::unit))) {
                if ruleOf(p).get(k::band).t() && it.get(k::row).t() && it.get(k::row).get(k::unit).is(s!("pct")) {
                    s!("on the old scale")
                } else {
                    s!("without the % unit")
                }
            } else if js::date_parse(it.get(k::entry).and(|| it.get(k::entry).get(k::at)).or(|| it.get(k::id))) < liftAt {
                cat!["before ", rules::RULES.get(k::liftSince)]
            } else {
                NULL
            }
        };
        let oldLift = move |it: V, p: V, v: V| -> bool { !oldWhy(it, p, v).is_null() };
        // a customer already on the book KEEPS the figure they hold (a note saying 0% would be untrue of anyone holding one);
        // a new one (Add ID, `fresh`) starts on the Median Price
        let oldLiftNote = move |c: V, ps: V, why: V, fresh: V| -> V {
            cat![
                "dropped the old figure: ",
                c,
                "'s ",
                ps.join(s!(" and ")),
                " figure was set ",
                why,
                ", in the old unit (-1 to +1), so ",
                c,
                " ",
                if fresh.t() { s!("stays on the Median Price at 0%") } else { s!("keeps the figure it held") },
            ]
        };
        let out = obj! { items: list![], refused: list![], moves: list![] };
        let mut tagged: f64 = 0.0;
        let mut rows = staged.and(|| staged.get(k::approved)).or(|| list![]);
        let registrations = rows.flat_map(&|item, _| {
            if !item.get(k::status).is(s!("approved")) {
                return list![];
            }
            let proof = vault_check::verifiedVaultRegistration(item, item.get(k::vaultReceipt), item.get(k::vaultOutbox));
            if proof.t() {
                list![obj! { item, proof }]
            } else {
                list![]
            }
        });
        let registrationIds = sets::set_of(registrations.map(&|registration, _| registration.get(k::item).get(k::id)));
        let plannedRegistrations = sets::new_set();
        let registrationsByCode = sets::new_map();
        for registration in registrations.iter() {
            let known = sets::map_get(registrationsByCode, registration.get(k::proof).get(k::code)).or(|| list![]);
            known.push(registration);
            sets::map_set(registrationsByCode, registration.get(k::proof).get(k::code), known);
        }
        let dependencies = sets::new_map();
        let dependencyFaults = sets::new_map();
        for item in rows.iter() {
            if !list!["sales", "purchases"].includes(item.get(k::collection))
                || !({
                    let t = {
                        let t2 = item.get(k::entry);
                        if t2.nil() {
                            UNDEF
                        } else {
                            t2.get(k::payload)
                        }
                    };
                    if t.nil() {
                        UNDEF
                    } else {
                        t.get(k::mode)
                    }
                })
                .is(s!("new"))
                || !({
                    let t3 = item.get(k::entry);
                    if t3.nil() {
                        UNDEF
                    } else {
                        t3.get(k::makerRequest)
                    }
                })
                .t()
            {
                continue;
            }
            let payload = item.get(k::entry).get(k::payload).or(|| obj! {});
            let partyCodes = spread![..sets::set_of(
                list![payload.get(k::party), payload.get(k::assoc), payload.get(k::downstream)]
                    .filter(&|value, _| value.is_text() && !book.get(k::roster).or(|| list![]).includes(value)),
            )];
            if !js::t(partyCodes.len()) {
                continue;
            }
            let stated = item.get(k::entry).get(k::registrationDependencies);
            if !stated.is_arr()
                || !stated.get(k::length).is_n(partyCodes.len())
                || stated.some(&|dependency, _| {
                    !dependency.t()
                        || !dependency.keys().sort_text().join(s!(",")).is(s!("code,id"))
                        || !dependency.get(k::code).is_text()
                        || !dependency.get(k::id).is_text()
                })
            {
                sets::map_set(
                    dependencyFaults,
                    item.get(k::id),
                    s!("a Counter trade names a party not on the book and has no server-verified Add ID dependency"),
                );
                continue;
            }
            let required = list![];
            for code in partyCodes.iter() {
                let matching = sets::map_get(registrationsByCode, code).or(|| list![]);
                let declared = stated.filter(&|dependency, _| dependency.get(k::code).same(code));
                let registration = matching.find(&|candidate, _| {
                    candidate.get(k::proof).get(k::id).same({
                        let t4 = declared.nth(0.0);
                        if t4.nil() {
                            UNDEF
                        } else {
                            t4.get(k::id)
                        }
                    })
                });
                if declared.len() != 1.0
                    || !matching.get(k::length).is_n(1.0)
                    || !registration.t()
                    || !registration.get(k::item).get(k::status).is(s!("approved"))
                    || !registration.get(k::item).get(k::id).same(registration.get(k::proof).get(k::id))
                {
                    sets::map_set(dependencyFaults, item.get(k::id), cat![code, " needs one approved, receipt- and outbox-matched Add ID in this batch"]);
                    break;
                }
                required.push(registration.get(k::item).get(k::id));
            }
            if !sets::has(dependencyFaults, item.get(k::id)) {
                sets::map_set(dependencies, item.get(k::id), required);
            }
        }
        let ordered = list![];
        let waiting = rows.slice(0.0, f64::INFINITY);
        let applied = sets::new_set();
        while waiting.get(k::length).t() {
            host::turn();
            let next: f64 = waiting.find_index(&|item, _| !sets::map_get(dependencies, item.get(k::id)).or(|| list![]).some(&|id, _| !sets::has(applied, id)));
            if next < 0.0 {
                break;
            }
            take!(arrays::splice(waiting, next, 1.0, &[]), [item]);
            ordered.push(item);
            sets::add(applied, item.get(k::id));
        }
        rows = ordered.concat(&[waiting]);
        // WHAT EACH ROW HAS MOVED SO FAR IN THIS BATCH, keyed on the book row, so a second amendment on one row in
        // one batch is struck from where the first left it and not from the book as it stood before the batch: a handover
        // in two stages inside one hour stages two corrections, and the site's running total would have rolled twice. The
        // baseline is the ENGINE's reading, not the raw field: a lot stored without receivedQty is read by poRecvUnits as
        // received in full, and stating that figure must move nothing.
        let movedSoFar = sets::new_map();
        // the rows this batch joins to a trip, as they will stand, so a trip set across several corrections holds together
        let tripJoins = sets::new_map();
        let movedOf = move |row: V, d: V| -> V {
            if sets::has(movedSoFar, row) {
                sets::map_get(movedSoFar, row)
            } else if d.is(s!("BUY")) {
                position::poRecvUnits(row)
            } else {
                V::num(row.get(k::deliveredQty).n0())
            }
        };
        // AND THE ROW AS THE BATCH LEAVES IT, for the payment rule. Two payments in one batch, or a
        // correction of the total before a payment, are measured one after the other on a copy each accepted amendment is
        // applied to, so the rule reads what the row will say when this item lands, not what it said before the batch.
        let simSoFar = sets::new_map();
        let simOf = move |row: V| -> V {
            if sets::has(simSoFar, row) {
                sets::map_get(simSoFar, row)
            } else {
                json::parse(json::stringify(row))
            }
        };
        let reservedEntries = list![];
        let bookedRids = sets::new_set();
        let reservationState = if book.get(k::REWARD).t() { book } else { obj! { ..book, REWARD: ctx.get(k::reward) } };
        for it in rows.iter() {
            let entry = obj! { id: it.get(k::id), what: describe(it), does: list![] };
            let r = it.get(k::row).or(|| obj! {});
            if sets::has(dependencyFaults, it.get(k::id)) {
                out.get(k::refused).on(k::push).push(obj! { id: it.get(k::id), why: sets::map_get(dependencyFaults, it.get(k::id)) });
                continue;
            }
            let failedDependency = sets::map_get(dependencies, it.get(k::id)).or(|| list![]).find(&|id, _| !sets::has(plannedRegistrations, id));
            if failedDependency.t() {
                out.get(k::refused).on(k::push).push(obj! {
                    id: it.get(k::id),
                    why: cat![
                        "the approved Add ID ",
                        failedDependency,
                        " was refused by the native fold plan; this trade remains staged until its registration can be applied",
                    ],
                });
                continue;
            }
            let resourceEntry = if it.get(k::collection).is(s!("repayment")) {
                obj! {
                    at: it.get(k::id),
                    payload: obj! {
                        mode: "repay",
                        loan: r.get(k::loan),
                        kg: r.get(k::kg),
                        rm: r.get(k::rm),
                        ..if r.get(k::by).is(s!("sales")) { obj! { by: "sales", date: r.get(k::date) } } else { obj! {} },
                    },
                }
            } else {
                it.get(k::entry) // a clearing's day, so one before its sales count is refused (review L3)
            };
            let reservationFault = position::entryReservationFault(
                resourceEntry,
                reservedEntries,
                obj! { state: reservationState, sales: book.get(k::sales).or(|| list![]), purchases: book.get(k::purchases).or(|| list![]) },
            );
            if reservationFault.t() {
                out.get(k::refused).on(k::push).push(obj! { id: it.get(k::id), why: reservationFault });
                continue;
            }
            // S4b: A ROW THE TAP BOOKED CARRIES THE RIDS IT MINTED (row.rids). A rid already on the book, or named twice in this batch, is a replay: the same
            // wording as the twin guard, so the replay check clears the handoff. The prefix names the list (s sales, p purchases, l loans).
            if r.get(k::rids).is_arr() && r.get(k::rids).get(k::length).t() {
                let holder = move |rid: V| -> V {
                    js::tidy(|| {
                        for c in list!["sales", "purchases", "loans"].iter() {
                            let x = book.at(c).or(|| list![]).find(&|y, _| y.t() && y.get(k::rid).same(rid));
                            if x.t() {
                                return x;
                            }
                        }
                        NULL
                    })
                };
                let held = r.get(k::rids).find(&|rid, _| holder(rid).t());
                if held.t() {
                    // S4d: the rid is a replay only when the row under it IS this row (party, date, qty, total). Another row under it means the fold minted
                    // that rid for a row the Book had not seen when it booked this one; this row's booking is stale, so it is booked afresh (the rids it
                    // carried are dropped) and the tap check names the difference. Refusing it would hold the whole batch for ever.
                    let under = holder(held);
                    let SAME = list!["customer", "supplier", "party", "date", "qty", "total", "kg", "rm"];
                    // an amendment's row is the change and not a row, and its forced rids are generated rows alone: it is never judged a replay by a rid (D1's
                    // word closes its entry)
                    let alike = (if !it.get(k::amends).t() { under } else { FALSE })
                        .and(|| SAME.every(&|k, _| r.at(k).is_undef() || json::stringify(r.at(k)).same(json::stringify(under.at(k)))));
                    if alike.t() {
                        out.get(k::refused).on(k::push).push(obj! {
                            id: it.get(k::id),
                            why: cat!["would be a replay: the rid ", held, " this row was booked under is already on the book"],
                        });
                        continue;
                    }
                    r.delete(k::rids);
                    // booked_seq stays: it is what keeps the drafter's cost standing for a row that was booked, and the fold strips it from the row it writes
                    r.delete(k::tap_fallback);
                }
            }
            if r.get(k::rids).is_arr() && r.get(k::rids).get(k::length).t() {
                // two rows of one batch naming one rid is not a replay (the replay check commits those): it is a fault for a person
                let dupe = r.get(k::rids).find(&|rid, _| sets::has(bookedRids, rid));
                if dupe.t() {
                    out.get(k::refused)
                        .on(k::push)
                        .push(obj! { id: it.get(k::id), why: cat!["the rid ", dupe, " is named by another row of this batch: two rows cannot share one rid"] });
                    continue;
                }
                r.get(k::rids).for_each(&|rid, _| {
                    sets::add(bookedRids, rid);
                });
            }
            // round six: the fold took row.product verbatim, so a row folded under an unregistered
            // product shipped to the phone as a ledger line while every total excluded it. This is
            // the third-product bootstrap path (the drafter refuses the first lot, so it is
            // hand-folded, and hand-folding is where registration gets forgotten).
            if !it.get(k::amends).t() && list!["sales", "purchases", "count", "loss", "lostDemand", "priceset"].includes(it.get(k::collection)) {
                let pr = prodOf(r);
                if !book.get(k::PRODUCTS).or(|| obj! {}).at(pr).t() {
                    out.get(k::refused).on(k::push).push(obj! {
                        id: it.get(k::id),
                        why: cat![pr, " is not a product on this book: register it in PRODUCTS and PROD_ORDER (and give it a quote) before its rows fold"],
                    });
                    continue;
                }
            }
            if it.get(k::amends).t() {
                let dir =
                    it.get(k::entry).and(|| it.get(k::entry).get(k::payload)).and(|| it.get(k::entry).get(k::payload).get(k::direction)).or(|| s!("SELL"));
                // a lot's Payment, Receipt and Default fold; Linked and Rewarded stay a person's.
                let buyKind: bool = list!["Payment", "Receipt", "Default"].includes(it.get(k::amendKind)) && dir.is(s!("BUY"));
                if !buyKind
                    && !it.get(k::amendKind).is(s!("Fulfilment"))
                    && !it.get(k::amendKind).is(s!("Cancellation"))
                    && !it.get(k::amendKind).is(s!("Modification"))
                    && !it.get(k::amendKind).is(s!("Correction"))
                {
                    out.get(k::refused).on(k::push).push(obj! {
                        id: it.get(k::id),
                        why: cat![it.get(k::amendKind).or(|| s!("nameless")), " amendment: what changed is a judgement, left for a person"],
                    });
                    continue;
                }
                let arr = if dir.is(s!("BUY")) { book.get(k::purchases) } else { book.get(k::sales) };
                // BY rid FIRST. ovKey is party|date|total, which names a row only for as
                // long as none of those three changes. A correction changes exactly those, and two
                // SA5-BTR lots already share one key, so an id that survives an edit is the only thing
                // that can name a row for an editor. ovKey stays as the fallback, so anything queued
                // before rids existed still folds.
                let byRid = arr.filter(&|x, _| x.t() && x.get(k::rid).t() && x.get(k::rid).same(it.get(k::amends)));
                let hits = if js::t(byRid.len()) { byRid } else { arr.filter(&|x, _| position::ovKey(x).same(it.get(k::amends))) };
                if hits.len() != 1.0 {
                    out.get(k::refused).on(k::push).push(obj! {
                        id: it.get(k::id),
                        why: if js::t(hits.len()) {
                            cat!["key ", it.get(k::amends), " matches ", hits.len(), " rows"]
                        } else {
                            cat!["no row on the book matches ", it.get(k::amends)]
                        },
                    });
                    continue;
                }
                // A CANCELLED ORDER IS NOT A TARGET. Matched by key alone, a fulfilment
                // queued against an order that has since been cancelled would fold straight onto it and
                // quietly bring it back: cash, units and a date on a row the book says did not happen.
                // Reviving a cancelled order is a judgement in any case, which is the same test
                // every other amendment here is measured by.
                //
                // A CORRECTION IS EXCLUDED, because no undated row may stand on the ledger. The danger
                // is a movement: cash, units, a date that asserts the order happened. A Correction
                // carries none of those. It moves nothing, and the comment below says so in terms:
                // "A CORRECTION MOVES NOTHING, so it adds nothing to out.moves and needs no date to be
                // valid: what it changes is what the row SAYS about itself." Refusing it would buy no
                // safety and leave a cancelled undated row with no road to be dated.
                //
                // applyAmend below refuses only cash or units on a cancelled row, and states the policy:
                // "A Correction, a Modification and a repeat Cancellation are still allowed on a
                // cancelled row, because restating the record of one is not the same as moving goods
                // against it." The suite asserts that at the apply layer, so this guard must not block
                // the call.
                //
                // MODIFICATION AND REPEAT CANCELLATION STAY REFUSED HERE, which is narrower than that
                // policy, and deliberately so. A Modification restates qty and total, which is
                // a figure and not a record, and nothing on the book needs it. The gap between the
                // two guards is left rather than taken, because widening it further has no reason
                // behind it.
                if hits.nth(0.0).get(k::cancelled).t() && !it.get(k::amendKind).is(s!("Correction")) {
                    out.get(k::refused).on(k::push).push(obj! {
                        id: it.get(k::id),
                        why: cat!["the row at ", it.get(k::amends), " is cancelled; reviving it is a judgement, left for a person"],
                    });
                    continue;
                }
                let pay = it.get(k::entry).and(|| it.get(k::entry).get(k::payload)).or(|| obj! {});
                entry.set(k::target, hits.nth(0.0));
                entry.set(k::dir, dir);
                // A MODIFICATION CARRIES newQty/newTotal, NOT cash/kg. It moves nothing, so it adds
                // nothing to out.moves, and it is described by what it restates the order TO rather than
                // by what moved.
                if it.get(k::amendKind).is(s!("Correction")) {
                    // A CORRECTION MOVES NOTHING (except what it restates as moved, which rolls the shelf by the
                    // difference, below), so it needs no date to be valid: what it changes is what the row SAYS about itself. The patch is read from the
                    // ENTRY rather than from the drafted row, because the drafted row is a before-and-after
                    // card built for the Approve screen and the entry is what was actually asked for.
                    let fields = if pay.get(k::fields).t() && pay.get(k::fields).is_object() { pay.get(k::fields) } else { NULL };
                    if !fields.t() || !js::t(fields.keys().len()) {
                        out.get(k::refused)
                            .on(k::push)
                            .push(obj! { id: it.get(k::id), why: cat!["the correction on ", it.get(k::amends), " carries no fields to set"] });
                        continue;
                    }
                    // A FIELD THIS BOOK CANNOT CORRECT IS REFUSED, NOT QUIETLY DROPPED. The apply
                    // writes only what is in CORRECTABLE, so a `mod` line and trail note built from
                    // whatever keys the caller supplied would disagree with it the moment a key was
                    // wrong: a correction naming `customer` rather than `party` would record the change
                    // in mod, extend the trail, and leave the party exactly as it was. A row asserting a
                    // change it did not make is worse than a refusal, and it is the one thing a ledger
                    // must never do.
                    let unknown = fields.keys().filter(&|k, _| !position::CORRECTABLE.includes(k));
                    if js::t(unknown.len()) {
                        out.get(k::refused).on(k::push).push(obj! {
                            id: it.get(k::id),
                            why: cat![
                                "the correction on ",
                                it.get(k::amends),
                                " names ",
                                unknown.join(s!(", ")),
                                ", which ",
                                if unknown.len() > 1.0 { s!("are not correctable fields") } else { s!("is not a correctable field") },
                                " (the party of a row is `party`, not `customer`)",
                            ],
                        });
                        continue;
                    }
                    // round six: the cancelled/delivered PAIR is a contradiction the desk then chases as
                    // money owed. Both fields are individually correctable, so the pair is checked here
                    // on the state the correction would leave. The drafter refuses it too; this gate is
                    // for a correction that reaches the fold another way.
                    // ONE RULER. This gate had a rule of its own, the drafter had a second, and the two
                    // readers BELOW -- applyAmend and the desk's ovAmend -- had none at all, so the row editor
                    // previewed as applied the correction this line refuses. All four call the engine now.
                    let cf = position::correctionFaults(
                        hits.nth(0.0),
                        fields,
                        V::bool(!(!hits.nth(0.0).get(k::supplier).is_undef() || it.get(k::collection).is(s!("purchases")))),
                    );
                    if js::t(cf.len()) {
                        out.get(k::refused)
                            .on(k::push)
                            .push(obj! { id: it.get(k::id), why: cat!["the correction on ", it.get(k::amends), " was refused: ", cf.nth(0.0)] });
                        continue;
                    }
                    // the row as this batch leaves it (simOf), with this correction applied; a join, or a correction moving the delivery, buyer, day or
                    // book of a row on a trip, holds the trip together with its rows on the book and those joined in this batch
                    let tripOn = if !fields.get(k::trip).is_undef() { fields.get(k::trip) } else { simOf(hits.nth(0.0)).get(k::trip) };
                    if dir.is(s!("SELL"))
                        && !tripOn.nil()
                        && (!fields.get(k::trip).nil() || list!["delivery", "party", "date", "product", "assoc", "stream"].some(&|k, _| js::is_in(k, fields)))
                    {
                        let joined = sets::map_get(tripJoins, tripOn).or(|| list![]).filter(&|x, _| !objects::hidden(x).same(hits.nth(0.0)));
                        let sim = simOf(hits.nth(0.0));
                        let mut applies: bool = true;
                        // the apply refuses it below, with its own reason
                        let ok = host::attempt(|| {
                            applyAmend(sim, obj! { date: pay.get(k::date).or(|| NULL), kind: "Correction", cash: 0.0, kg: 0.0, fields }, dir, NULL);
                        });
                        if !ok {
                            applies = false;
                        }
                        sim.set(k::trip, tripOn);
                        let tf = position::tripFault(
                            book.get(k::sales)
                                .or(|| list![])
                                .filter(&|x, _| {
                                    x.t() && !x.same(hits.nth(0.0)) && x.get(k::trip).same(tripOn) && !joined.some(&|j, _| objects::hidden(j).same(x))
                                })
                                .concat(&[joined, list![sim]]),
                        );
                        if tf.t() {
                            out.get(k::refused)
                                .on(k::push)
                                .push(obj! { id: it.get(k::id), why: cat!["the correction on ", it.get(k::amends), " was refused: ", tf] });
                            continue;
                        }
                        objects::hide(sim, hits.nth(0.0));
                        // a trip-mate only if the correction itself applies (Fable's re-check)
                        if applies {
                            joined.push(sim);
                            sets::map_set(tripJoins, tripOn, joined);
                        }
                    }
                    entry.set(k::pay, obj! { date: pay.get(k::date).or(|| NULL), kind: "Correction", cash: 0.0, kg: 0.0, fields });
                    // the one-off mark an amendment sets (his reason, the side and the amount) or clears (null) rides with the patch
                    if dir.is(s!("SELL")) && !pay.get(k::oneOff).is_undef() {
                        if !pay.get(k::oneOff).is_null() && !oneoff::markOk(pay.get(k::oneOff)) {
                            out.get(k::refused).on(k::push).push(obj! {
                                id: it.get(k::id),
                                why: cat!["the correction on ", it.get(k::amends), " carries a one-off mark that is not one the desk makes"],
                            });
                            continue;
                        }
                        entry.get(k::pay).set(k::oneOff, pay.get(k::oneOff));
                    }
                    // and the change of way it carries, for its step alone: it moves nothing on the row
                    if dir.is(s!("SELL")) && wayOk(pay.get(k::way)) {
                        entry.get(k::pay).set(k::way, obj! { was: pay.get(k::way).get(k::was), to: pay.get(k::way).get(k::to) });
                    }
                    // plan 4: an undo names the step it undoes, and is refused unless that step is still the newest move on the row as this batch
                    // leaves it and the figures are the ones undoing it sets: a move folded since, in this batch or before, refuses it
                    if !pay.get(k::undo).nil() {
                        let u = if js::whole(pay.get(k::undo)) {
                            position::undoOf(simOf(hits.nth(0.0)), pay.get(k::undo))
                        } else {
                            obj! { fault: "it names no step" }
                        };
                        if u.get(k::fault).t() || !position::undoSame(u.get(k::fields), fields) {
                            out.get(k::refused).on(k::push).push(obj! {
                                id: it.get(k::id),
                                why: cat![
                                    "the undo on ",
                                    it.get(k::amends),
                                    " was refused: ",
                                    u.get(k::fault).or(|| s!("it does not set what undoing that move sets")),
                                ],
                            });
                            continue;
                        }
                        entry.get(k::pay).set(k::undo, pay.get(k::undo));
                    }
                    // a take-back is refused when the row as this batch leaves it no longer holds the
                    // figures it was measured on, so a payment or handover folded first is never written over
                    if !pay.get(k::expect).is_undef() {
                        let ex = expect::expectFault(simOf(hits.nth(0.0)), pay.get(k::expect));
                        if ex.t() {
                            out.get(k::refused)
                                .on(k::push)
                                .push(obj! { id: it.get(k::id), why: cat!["the take-back on ", it.get(k::amends), " was refused: ", ex] });
                            continue;
                        }
                        entry.get(k::pay).set(k::expect, pay.get(k::expect));
                    }
                    // A CORRECTION THAT RESTATES WHAT MOVED ROLLS THE SHELF BY THE DIFFERENCE. A Correction can
                    // restate deliveredQty (what has actually moved is a thing a person states), and a site
                    // handover arrives as one, so without this goods leave the shelf on the row and never
                    // leave the stated figure. The row is the record of what moved, and the roll follows the
                    // record in either direction, so a reversal puts the goods back. The date is the row's own moved-on date
                    // where the correction states one, else the correction's day.
                    let qk = if dir.is(s!("BUY")) { s!("receivedQty") } else { s!("deliveredQty") };
                    if !fields.at(qk).nil() && fields.at(qk).n().is_finite() {
                        let delta: f64 = js::fix(fields.at(qk).n() - movedOf(hits.nth(0.0), dir).n(), 3); // against the batch's running figure
                        sets::map_set(movedSoFar, hits.nth(0.0), V::num(fields.at(qk).n()));
                        if js::abs(delta) > 0.009 {
                            let who = hits.nth(0.0).at(if dir.is(s!("BUY")) { s!("supplier") } else { s!("customer") });
                            let when = fields
                                .at(if dir.is(s!("BUY")) { s!("receivedOn") } else { s!("deliveredOn") })
                                .or(|| pay.get(k::date))
                                .or(|| hits.nth(0.0).get(k::date))
                                .or(|| TODAY);
                            out.get(k::moves).on(k::push).push(obj! {
                                product: prodOf(hits.nth(0.0)),
                                kg: if dir.is(s!("BUY")) { V::num(delta) } else { V::num(-delta) },
                                who,
                                when,
                                landed: dir.is(s!("BUY")),
                            });
                            entry.get(k::does).on(k::push).push(cat![
                                "roll the shelf by ",
                                js::abs(delta),
                                " unit, ",
                                if delta > 0.0 {
                                    if dir.is(s!("BUY")) {
                                        s!("in from")
                                    } else {
                                        s!("out to")
                                    }
                                } else if dir.is(s!("BUY")) {
                                    s!("back to")
                                } else {
                                    s!("back from")
                                },
                                " ",
                                who,
                                ": the difference the correction states",
                            ]);
                        }
                    }
                    let words = fields.keys().map(&|k, _| cat![k, " to ", if fields.at(k).is_null() { s!("(cleared)") } else { fields.at(k) }]);
                    entry.get(k::does).on(k::push).push(cat![
                        "correct ",
                        if dir.is(s!("BUY")) { s!("lot") } else { s!("order") },
                        " ",
                        it.get(k::amends),
                        ": ",
                        words.join(s!(", ")),
                    ]);
                    // SAY WHEN THE ROW CHANGES ACCOUNT. An R2 books to the associate's bucket, so a correction can move a
                    // row from the plain code into the bucket without naming either code, and the trail's field list reads the
                    // buyer and would not say so. Measured by applying the patch to a copy, the one definition of a correction.
                    // the apply refuses it below, with its own reason
                    host::attempt(|| {
                        let pk = if dir.is(s!("BUY")) { s!("supplier") } else { s!("customer") };
                        let sim = json::parse(json::stringify(hits.nth(0.0)));
                        applyAmend(sim, entry.get(k::pay), dir, NULL);
                        if !sim.at(pk).same(hits.nth(0.0).at(pk)) {
                            entry.get(k::does).on(k::push).push(cat![
                                "move ",
                                it.get(k::amends),
                                " from ",
                                hits.nth(0.0).at(pk),
                                " to ",
                                sim.at(pk),
                                if position::isBucket(sim.at(pk)) { s!(", the associate's resale account, where an R2 books since v611") } else { EMPTY },
                            ]);
                        }
                    });
                } else if it.get(k::amendKind).is(s!("Modification")) {
                    let newQty: f64 = pay.get(k::newQty).n();
                    let newTotal: f64 = pay.get(k::newTotal).n();
                    if !(newQty > 0.0) || !(newTotal >= 0.0) {
                        out.get(k::refused)
                            .on(k::push)
                            .push(obj! { id: it.get(k::id), why: cat!["the modification on ", it.get(k::amends), " carries no valid new quantity and total"] });
                        continue;
                    }
                    // AN UNDATED AMENDMENT IS REFUSED, not dated to the order. The draft row carries
                    // the target's own date, so `pay.date || r.date` stamped a fulfilment typed today with the day
                    // the order was agreed. The drafter refuses a movement with no date; this gate now does too.
                    if !pay.get(k::date).t() {
                        out.get(k::refused).on(k::push).push(obj! {
                            id: it.get(k::id),
                            why: cat![
                                "the modification on ",
                                it.get(k::amends),
                                " carries no date; an amendment is dated the day it happened, not the day the order was agreed",
                            ],
                        });
                        continue;
                    }
                    entry.set(k::pay, obj! { date: pay.get(k::date), kind: "Modification", cash: 0.0, kg: 0.0, newQty, newTotal });
                    entry.get(k::does).on(k::push).push(cat![
                        "restate ",
                        if dir.is(s!("BUY")) { s!("lot") } else { s!("order") },
                        " ",
                        it.get(k::amends),
                        " to ",
                        newQty,
                        " unit / ",
                        newTotal,
                        if pay.get(k::date).t() { cat![" on ", pay.get(k::date)] } else { EMPTY },
                    ]);
                } else {
                    if !pay.get(k::date).t() {
                        out.get(k::refused).on(k::push).push(obj! {
                            id: it.get(k::id),
                            why: cat![
                                "the ",
                                it.get(k::amendKind).lower(),
                                " on ",
                                it.get(k::amends),
                                " carries no date; an amendment is dated the day it happened, not the day the order was agreed",
                            ],
                        });
                        continue;
                    }
                    entry.set(k::pay, obj! { date: pay.get(k::date), kind: it.get(k::amendKind), cash: pay.get(k::cash).n0(), kg: pay.get(k::kg).n0() });
                    // a Fulfilment that hands goods over may say how, as a sale's
                    // handover Correction does, so the row carries delivered or collected (applyAmend writes it on a sale; a lot's step keeps its four figures)
                    if it.get(k::amendKind).is(s!("Fulfilment"))
                        && entry.get(k::pay).get(k::kg).n() > 0.009
                        && position::HANDOVER.includes(pay.get(k::handover))
                    {
                        entry.get(k::pay).set(k::handover, pay.get(k::handover));
                    }
                    // a payment measured before other money reached its row, which would now take the row past
                    // what it owes, is refused here on the row as this batch leaves it. The drafted row's cash is what it was
                    // measured on; it rides with the payment so applyAmend reads the same rule.
                    if !r.get(k::cash).nil() && r.get(k::cash).n().is_finite() {
                        entry.get(k::pay).set(k::drafted, r.get(k::cash).n());
                    }
                    let pf = position::payFault(
                        simOf(hits.nth(0.0)),
                        entry.get(k::pay).get(k::cash).n(),
                        V::bool(!dir.is(s!("BUY"))),
                        entry.get(k::pay).get(k::drafted),
                    );
                    if pf.t() {
                        out.get(k::refused)
                            .on(k::push)
                            .push(obj! { id: it.get(k::id), why: cat!["the ", it.get(k::amendKind).lower(), " on ", it.get(k::amends), " was refused: ", pf] });
                        continue;
                    }
                    entry.get(k::does).on(k::push).push(cat![
                        it.get(k::amendKind).lower(),
                        " ",
                        if entry.get(k::pay).get(k::cash).t() { cat![entry.get(k::pay).get(k::cash), " "] } else { EMPTY },
                        if entry.get(k::pay).get(k::kg).t() { cat![entry.get(k::pay).get(k::kg), " unit "] } else { EMPTY },
                        "on ",
                        entry.get(k::pay).get(k::date),
                        " against ",
                        if dir.is(s!("BUY")) { s!("lot") } else { s!("order") },
                        " ",
                        it.get(k::amends),
                    ]);
                }
                if !dir.is(s!("BUY")) && entry.get(k::pay).get(k::kg).n() > 0.009 {
                    out.get(k::moves).on(k::push).push(obj! {
                        product: prodOf(hits.nth(0.0)),
                        kg: -entry.get(k::pay).get(k::kg).n(),
                        who: hits.nth(0.0).get(k::customer),
                        when: entry.get(k::pay).get(k::date),
                    });
                }
                if dir.is(s!("BUY")) && entry.get(k::pay).get(k::kg).n() > 0.009 {
                    out.get(k::moves).on(k::push).push(obj! {
                        product: prodOf(hits.nth(0.0)),
                        kg: entry.get(k::pay).get(k::kg).n(),
                        who: hits.nth(0.0).get(k::supplier),
                        when: entry.get(k::pay).get(k::date),
                        landed: TRUE,
                    });
                }
                // the batch's running figure follows a fulfilment too
                if entry.get(k::pay).get(k::kg).n() > 0.009 {
                    sets::map_set(movedSoFar, hits.nth(0.0), V::num(js::add(movedOf(hits.nth(0.0), dir), entry.get(k::pay).get(k::kg)).fix(3)));
                }
                {
                    let s = simOf(hits.nth(0.0));
                    // the apply refuses it below, with its own reason
                    host::attempt(|| {
                        applyAmend(s, entry.get(k::pay), dir, NULL);
                    });
                    sets::map_set(simSoFar, hits.nth(0.0), s);
                }
            } else if it.get(k::collection).is(s!("sales")) || it.get(k::collection).is(s!("purchases")) {
                let key = if it.get(k::collection).is(s!("sales")) { s!("customer") } else { s!("supplier") };
                // EVERY ROW IS DATED, and a pending row is dated to the day it was agreed. A draft
                // may arrive undated; the entry it came from carries the date
                // the phone typed, and that is the row's date. With neither, the fold refuses rather than put
                // an undated row on the book for the gate to throw back.
                // THIS RUNS BEFORE THE REPLAY GUARD: after it, an undated draft would compare `null`
                // against the book's dates, match nothing, then be dated, and fold a twin beside the row
                // it replays.
                if !r.get(k::date).t() {
                    let typed = it.get(k::entry).and(|| it.get(k::entry).get(k::payload)).and(|| it.get(k::entry).get(k::payload).get(k::date));
                    if !typed.t() {
                        out.get(k::refused)
                            .on(k::push)
                            .push(obj! { id: it.get(k::id), why: "the row carries no date and the entry typed none; every row on the ledger is dated (v487)" });
                        continue;
                    }
                    r.set(k::date, typed);
                    entry.get(k::does).on(k::push).push(cat!["date the pending row ", typed, ", the day it was agreed, from the entry"]);
                }
                // AND THE PRODUCT. Two lines of one order sheet, a salt and an oil at one size and one figure on
                // one day, are two orders; the second was refused here as a replay and left the batch staged. A replay is the
                // same entry twice, so the same product, as the phone's replayTwin has read it.
                let twinOf = move |x: V| -> bool {
                    x.at(key).same(r.at(key))
                        && x.get(k::product).or(|| s!("salt")).same(r.get(k::product).or(|| s!("salt")))
                        && x.get(k::date).or(|| NULL).same(r.get(k::date).or(|| NULL))
                        && x.get(k::total).n() == r.get(k::total).n()
                        && x.get(k::qty).n() == r.get(k::qty).n()
                };
                // AND THE BATCH IS READ AS WELL AS THE BOOK. Two identical approved drafts, from
                // two devices or the laptop road, both matched nothing on the book and both folded.
                let dup = book.at(it.get(k::collection)).or(|| list![]).find(&|a0, _| twinOf(a0)).or(|| {
                    out.get(k::items)
                        .find(&|e, _| e.get(k::append).same(it.get(k::collection)) && e.get(k::row).t() && twinOf(e.get(k::row)))
                        .or(|| obj! {})
                        .get(k::row)
                });
                // THE REPLAY QUESTION IS ASKED ON THE PHONE. An entry that matches a row on the book by
                // party, date, size and total is refused as a replay unless the phone asked and he said it is a
                // second order, which the entry then carries as `second`: two identical rows can both be real.
                let second: bool = it.get(k::entry).t() && it.get(k::entry).get(k::payload).t() && it.get(k::entry).get(k::payload).get(k::second).t();
                if dup.t() && !second {
                    out.get(k::refused).on(k::push).push(obj! {
                        id: it.get(k::id),
                        why: cat![
                            "a row for ",
                            r.at(key),
                            " with the same date, size and total is already on the book",
                            if dup.get(k::rid).t() { EMPTY } else { s!(" or in this batch") },
                            ", so this would be a replay",
                        ],
                    });
                    continue;
                }
                if dup.t() && second {
                    entry.get(k::does).on(k::push).push(cat![
                        "a second order beside ",
                        dup.get(k::rid).or(|| s!("the row")),
                        " with the same party, date, size and total, marked so at entry on his word",
                    ]);
                }
                // A TRIP HOLDS TOGETHER on the book it folds into: its rows there and in this batch, with this one
                if it.get(k::collection).is(s!("sales")) && r.get(k::trip).t() {
                    let tf = position::tripFault(
                        book.get(k::sales).or(|| list![]).filter(&|x, _| x.t() && x.get(k::trip).same(r.get(k::trip))).concat(&[
                            out.get(k::items)
                                .filter(&|e, _| e.get(k::append).is(s!("sales")) && e.get(k::row).t() && e.get(k::row).get(k::trip).same(r.get(k::trip)))
                                .map(&|e, _| e.get(k::row)),
                            sets::map_get(tripJoins, r.get(k::trip)).or(|| list![]),
                            list![r],
                        ]),
                    );
                    if tf.t() {
                        out.get(k::refused).on(k::push).push(obj! { id: it.get(k::id), why: tf });
                        continue;
                    }
                    entry.get(k::does).on(k::push).push(cat![
                        "one row of trip ",
                        r.get(k::trip),
                        if r.get(k::delivery).n() > 0.005 { s!(", carrying its one delivery") } else { s!(", its delivery on another row") },
                    ]);
                }
                entry.set(k::append, it.get(k::collection));
                entry.set(k::row, r); // the row, so a later item in this batch can see it
                entry.get(k::does).on(k::push).push(cat!["append to ", it.get(k::collection), " with its note"]);
                let moved: f64 = if it.get(k::collection).is(s!("sales")) {
                    r.get(k::deliveredQty).n0()
                } else if r.get(k::pending).t() || r.get(k::inTransit).t() {
                    0.0
                } else if !r.get(k::receivedQty).nil() {
                    r.get(k::receivedQty).n()
                } else {
                    r.get(k::qty).n0()
                };
                if moved > 0.009 {
                    out.get(k::moves).on(k::push).push(objects::assign_all(
                        obj! {
                            product: prodOf(r),
                            kg: if it.get(k::collection).is(s!("sales")) { V::num(-moved) } else { V::num(moved) },
                            who: r.at(key),
                            when: r.get(k::date).or(|| TODAY),
                            landed: it.get(k::collection).is(s!("purchases")),
                        },
                        &[if it.get(k::collection).is(s!("sales")) && r.get(k::trip).t() { obj! { trip: r.get(k::trip) } } else { obj! {} }],
                    ));
                }
            } else if it.get(k::collection).is(s!("count")) {
                entry.set(
                    k::count,
                    obj! {
                        product: r.get(k::product).or(|| s!("salt")),
                        qty: r.get(k::qty).n(),
                        date: r.get(k::date).or(|| TODAY),
                        was: r.get(k::was),
                        drift: r.get(k::drift),
                    },
                );
                entry.get(k::does).on(k::push).push(cat![
                    "set the stated ",
                    entry.get(k::count).get(k::product),
                    " inventory to ",
                    entry.get(k::count).get(k::qty),
                    " and move COUNT_ON.",
                    entry.get(k::count).get(k::product),
                    " to ",
                    entry.get(k::count).get(k::date),
                ]);
            } else if it.get(k::collection).is(s!("loss")) {
                // Units out with no sale, filed from Salt Admin. A LOSS EXPLAINS A COUNT, IT NEVER
                // OVERRIDES ONE. A day on or before the count that stands when this entry applies (the last count of the book earlier in this batch, else
                // the book's COUNT_ON, since a count moves COUNT_ON to its own day even when that day is earlier) is already in what that count found: the
                // row joins selfUseLog and the stated figure stands, so the shortfall it explains does not grow by it. A day after the count, or a book never
                // counted, draws the stated figure as before. The same day as the count is before it, as the drafter's undo notes read. One batch and the
                // same entries tapped one at a time read the same count, so they land the same figure.
                let lp = r.get(k::product).or(|| s!("salt"));
                let lday = r.get(k::date).or(|| TODAY);
                let batchCounts = out.get(k::items).filter(&|e, _| e.get(k::count).t() && e.get(k::count).get(k::product).same(lp));
                let counted = if js::t(batchCounts.len()) {
                    batchCounts.nth(batchCounts.len() - 1.0).get(k::count).get(k::date).text()
                } else if book.get(k::COUNT_ON).or(|| obj! {}).at(lp).t() {
                    book.get(k::COUNT_ON).at(lp).text()
                } else {
                    NULL
                };
                let explains: bool = counted.t() && lday.text().le(counted);
                entry.set(k::append, s!("selfUseLog"));
                entry.get(k::does).on(k::push).push(if explains {
                    cat![
                        "append to selfUseLog; it is dated on or before the ",
                        lp,
                        " count of ",
                        counted,
                        ", which already found it short, so the stated inventory stands",
                    ]
                } else {
                    s!("append to selfUseLog; it draws stock and books no revenue")
                });
                if !explains && r.get(k::kg).n() > 0.009 {
                    out.get(k::moves).on(k::push).push(obj! { product: lp, kg: -r.get(k::kg).n(), who: cat!["loss: ", r.get(k::why)], when: lday });
                }
            } else if it.get(k::collection).is(s!("loan")) {
                // a loan is with an associate or a partner only (E.loanParty); the fold is the last check
                if !position::loanParty(book, r.get(k::party)) {
                    out.get(k::refused).on(k::push).push(obj! {
                        id: it.get(k::id),
                        why: cat![r.get(k::party), " is not an associate or a partner; loans are for associates and partners only"],
                    });
                    continue;
                }
                // a loan in lands on the inventory, a loan out leaves it; both are owed back in kind
                entry.set(k::append, s!("loans"));
                // the move below is guarded on valueKg, so a cash loan moves no inventory
                entry.get(k::does).on(k::push).push(if r.get(k::form).is(s!("cash")) {
                    if r.get(k::direction).is(s!("in")) {
                        s!("append to loans as cash borrowed in: it moves the cash flow, not the inventory, and is owed back in cash")
                    } else {
                        s!("append to loans as cash lent out: it moves the cash flow, not the inventory, and is owed back in cash")
                    }
                } else if r.get(k::direction).is(s!("in")) {
                    s!("append to loans as borrowed in: it lands on the inventory and is owed back in kind")
                } else {
                    s!("append to loans as lent out: it leaves the inventory and is owed back in kind")
                });
                if r.get(k::valueKg).n() > 0.009 {
                    out.get(k::moves).on(k::push).push(obj! {
                        product: r.get(k::product).or(|| s!("salt")),
                        kg: if r.get(k::direction).is(s!("in")) { V::num(r.get(k::valueKg).n()) } else { V::num(-r.get(k::valueKg).n()) },
                        who: cat![if r.get(k::direction).is(s!("in")) { s!("borrowed from ") } else { s!("lent to ") }, r.get(k::party)],
                        when: r.get(k::date).or(|| TODAY),
                    });
                }
            } else if it.get(k::collection).is(s!("lostDemand")) {
                entry.set(k::append, s!("lostDemand"));
                entry.get(k::does).push(s!("append to lostDemand; touches no stock and no cash"));
            } else if it.get(k::collection).is(s!("roster")) {
                // ====== THE KIND IS NOT DECORATION ==========================================
                // Add ID offers "Associate, resells for you (R2)", and an associate must reach
                // book.associates, which is the only thing associateIds() reads for an appointment.
                // Every consequence of standing hangs off that list: the Workbench's
                // associate picker, the network bench, the credit cap of 2 unit against retail's 1, and the
                // move off the customer reward table.
                //
                // AN APPOINTMENT IS ALSO WHY A CODE ALREADY ON THE ROSTER IS NOT A DUPLICATE. A person is
                // registered when they first buy and appointed when he decides, which can be months apart.
                // So the already-on-the-roster refusal holds for a plain registration, which really would
                // list the party twice, and becomes the appointment's ordinary road. What it refuses
                // instead is appointing an associate twice, which is the duplicate that matters on this
                // collection.
                //
                // THE -R ACCOUNT IS MINTED WITH THE APPOINTMENT, so an associate never has a second act to
                // remember before their first resale can book. EVERY appointment mints it, a referrer's
                // included. Their own buying and their buying to sell on
                // are one stream for the reward and any associate may resell; the engine's appointBucket is
                // the one answer this, the drafter and the Add ID preview all read.
                let partner: bool = r.get(k::partner) == TRUE;
                if !r.get(k::partner).nil() && !partner {
                    out.get(k::refused).on(k::push).push(obj! { id: it.get(k::id), why: "partner is true or absent" });
                    continue;
                }
                // a partner already appointed is not appointed twice
                let appoints: bool = position::ADDID_APPOINTS.at(r.get(k::kind)).t()
                    && !(partner && book.get(k::associates).or(|| list![]).on(k::includes).includes(r.get(k::code)));
                let onRoster: bool = book.get(k::roster).or(|| list![]).on(k::includes).includes(r.get(k::code));
                if partner && (!position::ADDID_APPOINTS.at(r.get(k::kind)).t() || !onRoster) {
                    out.get(k::refused).on(k::push).push(obj! {
                        id: it.get(k::id),
                        why: cat![r.get(k::code), " must be on the roster and appointed on an associate kind to be made a partner"],
                    });
                    continue;
                }
                if partner && book.get(k::partners).or(|| list![]).on(k::includes).includes(r.get(k::code)) {
                    out.get(k::refused).on(k::push).push(obj! { id: it.get(k::id), why: cat![r.get(k::code), " is already a partner"] });
                    continue;
                }
                if onRoster && !appoints && !partner {
                    out.get(k::refused).on(k::push).push(obj! { id: it.get(k::id), why: cat![r.get(k::code), " is already on the roster"] });
                    continue;
                }
                if appoints && book.get(k::associates).or(|| list![]).on(k::includes).includes(r.get(k::code)) {
                    out.get(k::refused).on(k::push).push(obj! { id: it.get(k::id), why: cat![r.get(k::code), " is already an associate"] });
                    continue;
                }
                let resell = position::appointBucket(r.get(k::kind), r.get(k::code));
                let rt = r.get(k::tiers).or(|| obj! {});
                let rtOff = rt.keys().filter(&|p, _| !book.get(k::PRODUCTS).or(|| obj! {}).at(p).t());
                let rtOld = rt.keys().filter(&|p, _| oldLift(it, p, rt.at(p)));
                let rtBad = rt.keys().filter(&|p, _| !rtOld.includes(p) && !tierOk(p, rt.at(p))); // a % lift on a book with a Set Price, nothing on any other
                if js::t(rtOff.len()) || js::t(rtBad.len()) {
                    out.get(k::refused).on(k::push).push(obj! {
                        id: it.get(k::id),
                        why: if js::t(rtOff.len()) {
                            cat![rtOff.join(s!(" and ")), " is not a product on this book"]
                        } else {
                            cat![rtBad
                                .map(&|p, _| {
                                    cat![sayLift(rt.at(p)), if driftBooks().includes(p) { notPct(p) } else { s!(" is not held per customer on this book") }]
                                })
                                .join(s!(" and "))]
                        },
                    });
                    continue;
                }
                let rtKept = objects::from_entries(rt.entries().filter(&|pair, _| {
                    take!(pair, [p]);
                    !rtOld.includes(p)
                }));
                // HIS WORD: "ALWAYS START A STRANGER AT +30%". A new ID that is a customer or an associate (a statement kind, never a partner or a
                // bucket) and names no figure on a band book starts at that book's `start` place (salt +30%); a figure he chose, nought included, stands
                let fresh: bool = !onRoster && STATEMENT_KINDS.includes(r.get(k::kind)) && !partner && !position::isBucket(r.get(k::code));
                let started = list![];
                if fresh {
                    for p in driftBooks().iter() {
                        let st = ruleOf(p).get(k::band).and(|| ruleOf(p).get(k::start));
                        let sf = ruleOf(p).get(k::startFrom);
                        if st.is_num()
                            && !js::is_in(p, rt)
                            && !(sf.t() && js::date_parse(it.get(k::entry).and(|| it.get(k::entry).get(k::at)).or(|| it.get(k::id))) < js::date_parse(sf))
                        {
                            rtKept.put(p, st);
                            started.push(p);
                        }
                    }
                }
                if js::t(started.len()) {
                    entry.get(k::does).on(k::push).push(cat![
                        "start ",
                        r.get(k::code),
                        " at ",
                        started.map(&|p, _| cat![sayLift(rtKept.at(p)), " on ", p]).join(s!(" and ")),
                        ", where a new customer starts",
                    ]);
                }
                entry.set(
                    k::roster,
                    obj! {
                        code: r.get(k::code),
                        register: !onRoster,
                        appoint: appoints,
                        resell: if resell.t() && !book.get(k::roster).or(|| list![]).includes(resell) { resell } else { NULL },
                        geo: r.get(k::geo).or(|| NULL),
                        tiers: if js::t(rtKept.keys().len()) { rtKept } else { NULL },
                        partner,
                    },
                );
                if partner {
                    entry.get(k::does).on(k::push).push(cat![
                        "make ",
                        r.get(k::code),
                        " a partner: they pay their partner price, their own schedule and never under COGS, on every book; they keep every associate property",
                    ]);
                }
                if entry.get(k::roster).get(k::register).t() {
                    entry.get(k::does).on(k::push).push(cat!["append ", r.get(k::code), " to the roster (the directory is not touched)"]);
                }
                if r.get(k::geo).t() {
                    entry.get(k::does).on(k::push).push(cat!["file ", r.get(k::code), " as a point on the map, about a kilometre, where its place was found"]);
                }
                if ACCOUNT_KINDS.includes(r.get(k::kind)) {
                    entry.get(k::does).on(k::push).push(cat![
                        "give ",
                        r.get(k::code),
                        " a statement username if they have none, kept for life, on the next free spare account where there is one",
                    ]);
                }
                // THE FIGURES ARE NOT RESTATED HERE. The reward hurdles and the credit caps are the
                // engine's (REWARD.hurdleMultiple, RULES.creditUnits), and a second copy in the fold's
                // prose is a second copy that will differ. What the line says is which rules start
                // reading them, which is the part that is true whatever the numbers are.
                if appoints {
                    entry.get(k::does).on(k::push).push(cat![
"appoint ",
r.get(k::code),
" an associate: R2 and R3 credit reaches them, their credit cap moves from the retail one to the associate one, their turnover hurdles to the associate hurdle, and they leave the customer reward table for the network bench",
]);
                }
                if entry.get(k::roster).get(k::resell).t() {
                    entry.get(k::does).on(k::push).push(cat![
                        "append ",
                        entry.get(k::roster).get(k::resell),
                        " to the roster as their resell account, which holds what they buy to sell on",
                    ]);
                }
                if js::t(rtOld.len()) {
                    entry.get(k::does).on(k::push).push(oldLiftNote(r.get(k::code), rtOld, oldWhy(it, rtOld.nth(0.0), rt.at(rtOld.nth(0.0))), TRUE));
                }
                // R3 (plan version 6, his answers R3 and E3): an Add ID that names its introducer files the referee's first week, from the day it books,
                // as an INTRODUCTIONS entry with a window. Never a refusal, which would hold the batch: an introduction that cannot be filed is said and the
                // registration stands. One link a customer, whoever names them second (Fable's review).
                if !r.get(k::introducer).nil() {
                    let by = r.get(k::introducer);
                    let why = if !by.is_text() || !by.t() {
                        s!("it names no code")
                    } else if !r.get(k::kind).is(s!("customer")) {
                        s!("only a customer is brought in")
                    } else if !entry.get(k::roster).get(k::register).t() {
                        cat![r.get(k::code), " is already on the roster"]
                    } else if !book.get(k::roster).or(|| list![]).includes(by) || position::isBucket(by) {
                        cat![by, " is not on the roster"]
                    } else if !book.get(k::REWARD_OPEN).or(|| obj! {}).at(by).t() || !position::rewardIsAssociate(book, book.get(k::sales).or(|| list![]), by) {
                        cat![by, " is not an associate with a reward opening"]
                    } else if book
                        .get(k::PEOPLE)
                        .or(|| obj! {})
                        .get(k::banned)
                        .or(|| list![])
                        .some(&|x, _| x.t() && x.get(k::id).same(by) && !x.get(k::lifted).t())
                    {
                        cat![by, " is banned"]
                    } else if position::standDown(book.get(k::sales), by).t() {
                        cat![by, " stood down as an associate on ", position::standDown(book.get(k::sales), by)]
                    } else if position::r3Link(book, r.get(k::code)).t() {
                        cat![r.get(k::code), " already has a first week filed"]
                    } else if !regex::test(r"^\d{4}-\d{2}-\d{2}$", "", TODAY.or(|| EMPTY).text()) {
                        s!("the fold has no day to start it")
                    } else {
                        NULL
                    };
                    if why.t() {
                        entry.get(k::does).on(k::push).push(cat!["file no first week for ", r.get(k::code), " under ", by, ": ", why]);
                    } else {
                        entry.get(k::roster).set(k::intro, obj! { by, since: TODAY, days: position::R3_DAYS });
                        entry.get(k::does).on(k::push).push(cat![
                            "file ",
                            r.get(k::code),
                            "'s first week, ",
                            position::R3_DAYS,
                            " days from ",
                            TODAY,
                            ", for ",
                            by,
                            "'s reward: their orders placed in it count toward ",
                            by,
                            "'s step once paid in full",
                        ]);
                    }
                }
            } else if it.get(k::collection).is(s!("priceset")) {
                // A PRICE EDIT MOVES NO STOCK AND NO CASH. It REPLACES that product's entry in
                // PRICE_SET rather than merging into it, so the form on the desk is the whole statement of
                // what he wants the board to be and a price he cleared is actually cleared.
                let prod = r.get(k::product).or(|| s!("salt"));
                if !book.get(k::PRODUCTS).or(|| obj! {}).at(prod).t() {
                    out.get(k::refused).on(k::push).push(obj! { id: it.get(k::id), why: cat![prod, " is not a product on this book"] });
                    continue;
                }
                entry.set(k::priceset, obj! { product: prod, prices: r.get(k::prices).or(|| obj! {}), hide: r.get(k::hide).or(|| list![]) });
                let n: f64 = r.get(k::prices).or(|| obj! {}).keys().len();
                entry.get(k::does).on(k::push).push(cat![
                    "set ",
                    n,
                    " price",
                    if n == 1.0 { EMPTY } else { s!("s") },
                    " on the ",
                    prod,
                    " board",
                    if r.get(k::hide).or(|| list![]).get(k::length).t() { cat![" and hide ", r.get(k::hide).join(s!(", ")), " unit"] } else { EMPTY },
                    "; it moves no stock and no cash",
                ]);
            } else if it.get(k::collection).is(s!("repayment")) {
                // A REPAYMENT IS WRITTEN ON ITS LOAN, named by rid, and the loan settles when nothing is left owing.
                // Earlier repayments of the same loan in this batch count, so two approvals cannot repay it twice.
                let loan = book.get(k::loans).or(|| list![]).find(&|l, _| l.t() && l.get(k::rid).same(r.get(k::loan)));
                if !loan.t() {
                    out.get(k::refused).on(k::push).push(obj! { id: it.get(k::id), why: cat!["no loan ", r.get(k::loan), " is on the book"] });
                    continue;
                }
                if loan.get(k::status).is(s!("settled")) {
                    out.get(k::refused).on(k::push).push(obj! { id: it.get(k::id), why: cat!["loan ", r.get(k::loan), " is already settled"] });
                    continue;
                }
                let cashL: bool = loan.get(k::form).is(s!("cash"));
                let amt: f64 = if cashL { r.get(k::rm).n() } else { r.get(k::kg).n() };
                let paid: f64 = loan.get(k::repaid).or(|| list![]).sum(&|a, x, _| a + js::or0(if cashL { x.get(k::rm).n() } else { x.get(k::kg).n() }), 0.0)
                    + out
                        .get(k::items)
                        .filter(&|e, _| e.get(k::repay).t() && e.get(k::repay).get(k::rid).same(r.get(k::loan)))
                        .sum(&|a, e, _| a + js::or0(if cashL { e.get(k::repay).get(k::rm).n() } else { e.get(k::repay).get(k::kg).n() }), 0.0);
                let owed: f64 = js::fix((if cashL { loan.get(k::valueRM).n() } else { loan.get(k::valueKg).n() }) - paid, 2);
                if !(amt > 0.0) || amt > owed + 0.005 {
                    out.get(k::refused)
                        .on(k::push)
                        .push(obj! { id: it.get(k::id), why: cat!["repays ", amt, " against ", owed, " still owing on ", r.get(k::loan)] });
                    continue;
                }
                // cleared by their sales, it takes only the credit their margin has earned, less earlier clears of the batch: the reservation fault above
                // (E.entryReservationFault on the resource entry, which carries by "sales") is that check, on a cash loan to an associate or a partner alone.
                // Here a word that is neither is refused, since the resource entry carries no other word.
                let bySales: bool = r.get(k::by).is(s!("sales"));
                if !r.get(k::by).nil() && !bySales {
                    out.get(k::refused)
                        .on(k::push)
                        .push(obj! { id: it.get(k::id), why: cat!["a repayment is in cash or goods, or cleared by sales; ", r.get(k::by), " is neither"] });
                    continue;
                }
                let settles: bool = owed - amt < 0.005;
                entry.set(
                    k::repay,
                    obj! {
                        rid: r.get(k::loan),
                        date: r.get(k::date),
                        kg: if cashL { NULL } else { V::num(amt) },
                        rm: if cashL { V::num(amt) } else { NULL },
                        settles,
                        ..if bySales { obj! { by: "sales" } } else { obj! {} },
                    },
                );
                entry.get(k::does).on(k::push).push(cat![
                    "record the ",
                    if bySales { s!("clearing by their sales") } else { s!("repayment") },
                    " on loan ",
                    r.get(k::loan),
                    if settles { s!(" and settle it") } else { cat![", leaving ", js::fix(owed - amt, 2), " owing"] },
                    if bySales { s!("; it moves no cash and is a cost of the loan") } else { EMPTY },
                ]);
                if !cashL {
                    out.get(k::moves).on(k::push).push(obj! {
                        product: loan.get(k::product).or(|| s!("salt")),
                        kg: if loan.get(k::direction).is(s!("in")) { V::num(-amt) } else { V::num(amt) },
                        who: cat![if loan.get(k::direction).is(s!("in")) { s!("repaid to ") } else { s!("repaid by ") }, loan.get(k::party)],
                        when: r.get(k::date).or(|| TODAY),
                    });
                }
            } else if it.get(k::collection).is(s!("place")) {
                // where parties are on the map, as points; checked against the book it folds into
                let codes = r.get(k::places).or(|| obj! {}).keys();
                let off = codes.filter(&|c, _| !book.get(k::roster).or(|| list![]).includes(c));
                if !js::t(codes.len()) || js::t(off.len()) {
                    out.get(k::refused).on(k::push).push(obj! {
                        id: it.get(k::id),
                        why: if js::t(codes.len()) { cat![off.join(s!(" and ")), " is not on the roster"] } else { s!("a place entry names no party") },
                    });
                    continue;
                }
                entry.set(k::place, r.get(k::places));
                entry.get(k::does).on(k::push).push(cat![
                    "file ",
                    codes.join(s!(", ")),
                    " as ",
                    if codes.len() == 1.0 { s!("a point") } else { s!("points") },
                    " on the map, about a kilometre each",
                ]);
            } else if it.get(k::collection).is(s!("tierset")) {
                // a customer's held figure for each product, checked against the book it folds into; a null clears it
                let codes = r.get(k::tiers).or(|| obj! {}).keys();
                let off = codes.filter(&|c, _| !book.get(k::roster).or(|| list![]).includes(c) || position::isBucket(c));
                let pairs = codes.flat_map(&|c, _| {
                    (if r.get(k::tiers).at(c).t() && r.get(k::tiers).at(c).is_object() { r.get(k::tiers).at(c) } else { obj! {} }).entries().map(&|e2, _| {
                        take!(e2, [p, v]);
                        list![c, p, v]
                    })
                });
                let noProd = codes.filter(&|c, _| !pairs.some(&|x, _| x.nth(0.0).same(c)));
                let offP = pairs.filter(&|x, _| !book.get(k::PRODUCTS).or(|| obj! {}).at(x.nth(1.0)).t());
                // a figure of his on a drift book (a % lift, -0.3 to +0.3), held as a tier is; none on any other
                let bad = pairs.filter(&|x, _| !x.nth(2.0).is_null() && !oldLift(it, x.nth(1.0), x.nth(2.0)) && !tierOk(x.nth(1.0), x.nth(2.0)));
                if !js::t(codes.len()) || js::t(off.len()) || js::t(noProd.len()) || js::t(offP.len()) || js::t(bad.len()) {
                    out.get(k::refused).on(k::push).push(obj! {
                        id: it.get(k::id),
                        why: if !js::t(codes.len()) {
                            s!("a % entry names no customer")
                        } else if js::t(off.len()) {
                            cat![off.join(s!(" and ")), " is not a customer on the roster"]
                        } else if js::t(noProd.len()) {
                            cat!["the % entry for ", noProd.join(s!(" and ")), " names no product"]
                        } else if js::t(offP.len()) {
                            cat![offP.map(&|x, _| x.nth(1.0)).join(s!(" and ")), " is not a product on this book"]
                        } else {
                            bad.map(&|x, _| {
                                cat![
                                    sayLift(x.nth(2.0)),
                                    if driftBooks().on(k::includes).includes(x.nth(1.0)) {
                                        notPct(x.nth(1.0))
                                    } else {
                                        s!(" is not held per customer on this book")
                                    },
                                ]
                            })
                            .join(s!(" and "))
                        },
                    });
                    continue;
                }
                let oldTs = pairs.filter(&|x, _| oldLift(it, x.nth(1.0), x.nth(2.0)));
                let keptTs = pairs.filter(&|x, _| !oldLift(it, x.nth(1.0), x.nth(2.0)));
                let keptTiers = obj! {};
                for one in keptTs.iter() {
                    let c = js::item(one, 0);
                    let p = js::item(one, 1);
                    let v = js::item(one, 2);
                    ({
                        let (t5, t6) = (keptTiers, c);
                        let t7 = keptTiers.at(c).or(|| obj! {});
                        t5.put(t6, t7);
                        t7
                    })
                    .put(p, v);
                }
                entry.set(
                    k::tiers,
                    if js::t(keptTs.len()) {
                        keptTiers
                    } else {
                        obj! {} // a tierset of old figures alone folds as a no-op: the item is filed, the book unchanged
                    },
                );
                if js::t(keptTs.len()) {
                    entry.get(k::does).on(k::push).push(cat![
                        "set ",
                        keptTs
                            .map(&|e3, _| {
                                take!(e3, [c, p, v]);
                                cat![c, "'s ", p, " figure to ", sayLift(v)]
                            })
                            .join(s!(", ")),
                    ]);
                }
                for c in spread![..sets::set_of(oldTs.map(&|x, _| x.nth(0.0)))].iter() {
                    entry.get(k::does).on(k::push).push(oldLiftNote(
                        c,
                        oldTs.filter(&|x, _| x.nth(0.0).same(c)).map(&|x, _| x.nth(1.0)),
                        oldWhy(it, oldTs.find(&|x, _| x.nth(0.0).same(c)).nth(1.0), oldTs.find(&|x, _| x.nth(0.0).same(c)).nth(2.0)),
                        UNDEF,
                    ));
                }
            } else if it.get(k::collection).is(s!("edit")) && position::MARKET_KINDS.includes(r.get(k::kind)) {
                // his market switch or a re-anchored Median point, a MARKET document entry (the price band's version 2); a re-run finds it filed by its moment
                // and does nothing
                if !r.get(k::product).is_text() || !regex::test(r"^\d{4}-\d\d-\d\d$", "", r.get(k::from).or(|| EMPTY).text()) || !r.get(k::at).is_text() {
                    out.get(k::refused).on(k::push).push(obj! { id: it.get(k::id), why: "a market edit names its book, its day and its moment" });
                    continue;
                }
                if r.get(k::kind).is(s!("anchor"))
                    && !(r.get(k::q).n() > 0.0 && r.get(k::x).n() > 0.0 && r.get(k::x).n().is_finite() && r.get(k::price).n() > 0.0)
                {
                    out.get(k::refused).on(k::push).push(obj! { id: it.get(k::id), why: "a Median point names its size, its price and its multiple" });
                    continue;
                }
                entry.set(
                    k::market,
                    objects::assign_all(
                        obj! { kind: r.get(k::kind), product: r.get(k::product), from: r.get(k::from), at: r.get(k::at) },
                        &[
                            if r.get(k::kind).is(s!("anchor")) { obj! { q: r.get(k::q).n(), x: r.get(k::x).n(), price: r.get(k::price).n() } } else { obj! {} },
                            if r.get(k::outside).t() { obj! { outside: r.get(k::outside) } } else { obj! {} },
                        ],
                    ),
                );
                entry.get(k::does).on(k::push).push(if r.get(k::kind).is(s!("anchor")) {
                    cat![
                        "re-anchor the ",
                        r.get(k::product),
                        " Median at ",
                        r.get(k::q),
                        " unit to ",
                        r.get(k::price),
                        " (",
                        js::fixed(r.get(k::x).n(), 4),
                        " times the COGS Floor) from ",
                        r.get(k::from),
                    ]
                } else {
                    cat![
                        "switch the ",
                        r.get(k::product),
                        " market move ",
                        if r.get(k::kind).is(s!("marketOn")) { s!("on") } else { s!("off") },
                        " from ",
                        r.get(k::from),
                    ]
                });
            } else if it.get(k::collection).is(s!("edit")) && position::CONTACT_KINDS.includes(r.get(k::kind)) {
                // a note on a party or a delivery mark on a lot, ONE row appended to `contacts`, nothing else moved. The same check the Worker and the drafter
                // ran (E.contactFault) is run again over the book it folds into, since a lot can be re-keyed or a code retired between the draft and the fold.
                // The row's day is the day of its moment, and a rid is refused whatever the row says.
                // the tap's own bookkeeping (rids, booked_seq, tap_fallback, written on the draft by src/book-tap.js) is no field of the row and files nowhere;
                // a rid stays refused
                take!(r, how, date, at, rids, booked_seq, tap_fallback, ..said);
                let fault = if !position::klDayOf(at).t() || !how.same(if r.get(k::kind).is(s!("lotMark")) { s!("delivery") } else { s!("note") }) {
                    s!("A contact row carries its kind, its day and its moment.")
                } else {
                    position::contactFault(said, obj! { roster: book.get(k::roster).or(|| list![]), purchases: book.get(k::purchases).or(|| list![]) })
                };
                if fault.t() {
                    out.get(k::refused).on(k::push).push(obj! { id: it.get(k::id), why: fault });
                    continue;
                }
                entry.set(k::contact, position::contactRow(said, at));
                entry.get(k::does).on(k::push).push(if r.get(k::kind).is(s!("lotMark")) {
                    cat!["file a delivery mark on ", r.get(k::lot), " from ", r.get(k::party), " in the contact log"]
                } else {
                    cat!["file a note on ", r.get(k::party), " in the contact log"]
                });
            } else if it.get(k::collection).is(s!("edit")) {
                // S5f-5: a hand edit of one open refund (Ask A). It is checked against the book it folds into, since the refund can be paid, removed or closed
                // between the draft and the fold.
                let hit = position::editRefunds(book.get(k::customerRefunds), r);
                if !list!["refundPaid", "refundRemove"].includes(r.get(k::kind)) {
                    out.get(k::refused).on(k::push).push(obj! { id: it.get(k::id), why: cat![r.get(k::kind), " is not an edit this fold takes"] });
                    continue;
                }
                if hit.len() != 1.0 {
                    out.get(k::refused).on(k::push).push(obj! {
                        id: it.get(k::id),
                        why: if js::t(hit.len()) {
                            cat![
                                hit.len(),
                                " open refunds of ",
                                r.get(k::amount),
                                " to ",
                                r.get(k::party),
                                " of ",
                                r.get(k::since),
                                " match, so the edit does not say which",
                            ]
                        } else {
                            cat!["no open refund of ", r.get(k::amount), " to ", r.get(k::party), " of ", r.get(k::since), " is on the book"]
                        },
                    });
                    continue;
                }
                if r.get(k::kind).is(s!("refundPaid")) && !regex::test(r"^\d{4}-\d\d-\d\d$", "", r.get(k::paidOn).or(|| EMPTY).text()) {
                    out.get(k::refused).on(k::push).push(obj! { id: it.get(k::id), why: "a refund marked paid needs the day it went back (YYYY-MM-DD)" });
                    continue;
                }
                entry.set(
                    k::edit,
                    obj! {
                        kind: r.get(k::kind),
                        party: r.get(k::party),
                        since: r.get(k::since),
                        amount: r.get(k::amount).n(),
                        paidOn: r.get(k::paidOn).or(|| NULL),
                        note: r.get(k::note).or(|| NULL),
                    },
                );
                entry.get(k::does).on(k::push).push(if r.get(k::kind).is(s!("refundPaid")) {
                    cat!["mark the ", r.get(k::amount), " refund to ", r.get(k::party), " of ", r.get(k::since), " paid on ", r.get(k::paidOn)]
                } else {
                    cat!["remove the ", r.get(k::amount), " refund to ", r.get(k::party), " of ", r.get(k::since), ", which the book no longer owes"]
                });
            } else if it.get(k::collection).is(s!("rename")) {
                // checked again against the book it folds into, since a code can be taken or retired
                // between the draft and the fold. What moves is the engine's renamePairs, as on the card.
                let roster = book.get(k::roster).or(|| list![]);
                if !roster.on(k::includes).includes(r.get(k::from)) {
                    out.get(k::refused)
                        .on(k::push)
                        .push(obj! { id: it.get(k::id), why: cat![r.get(k::from), " is not on the roster, so there is nothing to rename"] });
                    continue;
                }
                if position::isBucket(r.get(k::from)) || !r.get(k::to).t() || r.get(k::to).same(r.get(k::from)) {
                    out.get(k::refused)
                        .on(k::push)
                        .push(obj! { id: it.get(k::id), why: cat![r.get(k::from), " to ", r.get(k::to), " is not a rename this fold takes"] });
                    continue;
                }
                let pairs = position::renamePairs(roster, r.get(k::from), r.get(k::to));
                let taken = pairs.map(&|x, _| x.nth(1.0)).filter(&|c, _| roster.includes(c));
                if js::t(taken.len()) {
                    out.get(k::refused).on(k::push).push(obj! { id: it.get(k::id), why: cat![taken.join(s!(" and ")), " already belongs to another party"] });
                    continue;
                }
                let pinned = pairs.map(&|x, _| x.nth(0.0)).filter(&|c, _| pinnedInMaster.call(&[c]).t());
                if js::t(pinned.len()) {
                    out.get(k::refused).on(k::push).push(obj! {
                        id: it.get(k::id),
                        why: cat![
                            pinned.join(s!(" and ")),
                            " is written into the desk's own code, which a fold never edits, so this rename is left for a hand fold",
                        ],
                    });
                    continue;
                }
                entry.set(k::rename, obj! { from: r.get(k::from), to: r.get(k::to), pairs, geo: r.get(k::geo).or(|| NULL) });
                entry.get(k::does).on(k::push).push(cat![
                    "re-key ",
                    pairs.map(&|x, _| cat![x.nth(0.0), " to ", x.nth(1.0)]).join(s!(" and ")),
                    " wherever the book holds the code, after every other row in this batch; notes and history keep the old code",
                ]);
                entry
                    .get(k::does)
                    .push(s!("move the statement account to the new code, its username unchanged, with any place override and the suite's fixtures"));
            } else {
                out.get(k::refused).on(k::push).push(obj! { id: it.get(k::id), why: cat!["unknown collection ", it.get(k::collection)] });
                continue;
            }
            // every refusal (continue) in this iteration came before this line, so the moves made since the last entry are this entry's alone
            {
                while tagged < out.get(k::moves).get(k::length).n() {
                    host::turn();
                    sets::map_set(MOVE_OF(), out.get(k::moves).nth(tagged), it.get(k::id));
                    tagged += 1.0;
                }
            }
            out.get(k::items).push(entry);
            if it.get(k::collection).is(s!("roster")) && sets::has(registrationIds, it.get(k::id)) {
                sets::add(plannedRegistrations, it.get(k::id));
            }
            if resourceEntry.t() {
                reservedEntries.push(resourceEntry);
            }
        }
        // A TRIP IS STAGED TOGETHER. A refused row of a trip holds back its siblings in this batch, so the row that
        // carries the delivery is never left behind while the others land with no charge. They stay staged with it.
        let tripOf = sets::map_of(rows.map(&|it, _| {
            list![it.get(k::id), (if it.get(k::collection).is(s!("sales")) { it.get(k::row) } else { FALSE }).and(|| it.get(k::row).get(k::trip))]
        }));
        let held = sets::set_of(out.get(k::refused).map(&|x, _| sets::map_get(tripOf, x.get(k::id))).filter(&|a0, _| a0.t()));
        if js::t(sets::count(held)) {
            out.set(
                k::items,
                out.get(k::items).filter(&|e, _| {
                    let tr = (if e.get(k::append).is(s!("sales")) { e.get(k::row) } else { FALSE }).and(|| e.get(k::row).get(k::trip));
                    if !tr.t() || !sets::has(held, tr) {
                        return true;
                    }
                    out.get(k::refused)
                        .on(k::push)
                        .push(obj! { id: e.get(k::id), why: cat!["another row of trip ", tr, " was refused, so this one waits with it"] });
                    false
                }),
            );
            out.set(k::moves, out.get(k::moves).filter(&|m, _| !(m.get(k::trip).t() && sets::has(held, m.get(k::trip)))));
        }
        sets::add(PLANNED(), out);
        out
    })
}

/// what a planned batch does to a book (applyBatch: a clone of it, and the argument untouched): the rows in plan order, then the renames, then the roll (a
/// count is its own row, a roll is for what physically moved). Returns { ok: true, book, plan, folded, newest, moves, renames }, or { ok: false, problems }
/// when the plan refuses anything or a new row has no note; the arguments are untouched.
pub fn applyBatch(book0: V, staged: V, notes: V, ctx: V) -> V {
    js::tidy(|| {
        let book = objects::clone(book0);
        let st = objects::clone(staged); // neither argument is aliased by the result
        let p = planBatch(book, st, notes, ctx);
        // all or nothing, as the fold has always been: a refusal, or a new row with no note, folds nothing
        let problems = p.get(k::refused).map(&|x, _| cat![x.get(k::id), ": ", x.get(k::why)]);
        for it in p.get(k::items).iter() {
            let n = notes.and(|| notes.get(k::rows)).and(|| notes.get(k::rows).at(it.get(k::id)));
            if (it.get(k::append).is(s!("sales")) || it.get(k::append).is(s!("purchases"))) && (!n.t() || !n.get(k::note).or(|| EMPTY).text().trim().t()) {
                problems.push(cat![it.get(k::id), ": a new row needs a note"]);
            }
        }
        if js::t(problems.len()) {
            return obj! { ok: FALSE, problems };
        }
        objects::assign_all(obj! { ok: TRUE }, &[applyInto(book, p, st, notes, ctx)])
    })
}

/// the salt fallback rate (see applyInto): the engine's stockBasis on the book as it stands, null with no salt count stated
pub fn stockCostOf(book: V) -> V {
    js::tidy(|| {
        let saltOpening = book.get(k::PROD_OPENING).or(|| obj! {}).get(k::salt).or(|| NULL);
        let saltCount = if saltOpening.t() && !saltOpening.get(k::stated).nil() { saltOpening.get(k::stated) } else { book.get(k::STATED_STOCK) };
        if !saltCount.nil() {
            position::stockBasis(book.get(k::purchases).or(|| list![]).filter(&|r, _| prodOf(r).is(s!("salt"))), saltCount.n(), saltOpening).get(k::rate)
        } else {
            NULL
        }
    })
}

/// THE ASSOCIATE REWARD UNIT, RAISED BY THE FOLD. Once the switch is taken (REWARD names times and since, and
/// the book states REWARD_OPEN), after every entry:
/// - a party the engine now reads as an associate with no opening (an appointment, a ref or an R2 on a sale, an introduction) opens
///   that day on what the count before the switch reads for them, so no lump is raised on their next payment;
/// - for the party a salt sale entry touched, due is the walk's crossings less every reward row already on the book for them
///   (rewardOf, cancelled ones included, so a re-run adds nothing and a row he cancels is not raised again), and each due unit is
///   appended as its own row, at the crossing day's landed cost (Ask 9): goodwill and rebate, settled by the reward, so no price
///   reader counts it. rewardOf is the row that crossed, never recomputed. A departed associate gets none until they return;
/// - a reward row the walk no longer earns (an undone payment) is flagged STALE in the moves, never withdrawn: he removes it from
///   the Book by hand, never cancels it, since a cancelled reward row still counts;
/// - when this entry hands salt over to them, each reward row waiting whose own order is now handed over in full goes with it
///   (deliveredQty 1, its day and handover), and its unit leaves the shelf through unitMoves, which applyEntry adds to the roll: a
///   reward raised after its order went out rides on their next salt handover (Ask 4).
/// THE LOYALTY UNIT, RAISED BY THE SAME FOLD. For a customer the walk is the engine's
/// loyaltyWalk, a unit at every 20 salt units bought at or above their price, and the unit is a GIFT (goodwill, total nought, no rebate), so
/// no reader takes it for a redemption against what they hold, and it is an expense at the crossing day's landed cost, as a gift is. The
/// due, the hand-cancelled row, the STALE flag and the delivery with the order are the associate's, on rows marked loyal: each count reads
/// its own rows (rewardOf and loyal, or rewardOf and not), so neither due reads the other's. A departed customer gets none until they return.
pub fn rewardEngineBook(book: V, scheme: V) -> V {
    obj! {
        sales: book.get(k::sales).or(|| list![]),
        purchases: book.get(k::purchases).or(|| list![]),
        state: obj! { ..book, REWARD: scheme, ..if scheme.get(k::terms).t() { obj! { TERMS: scheme.get(k::terms) } } else { obj! {} } },
    }
}

pub fn rewardFold(book: V, it: V, c: V, unitMoves: V) {
    let _r = js::Region::new();
    let scheme = c.get(k::reward);
    if !scheme.t() {
        return;
    }
    let eb = rewardEngineBook(book, scheme);
    let assoc: bool = book.get(k::REWARD_OPEN).t() && position::rewardScheme(eb, UNDEF).t();
    if !assoc && !position::loyalScheme(eb).t() {
        return;
    }
    let day = it
        .get(k::pay)
        .and(|| it.get(k::pay).get(k::date))
        .or(|| c.get(k::appended).and(|| c.get(k::appended).get(k::date)))
        .or(|| c.get(k::src).and(|| c.get(k::src).get(k::row)).and(|| c.get(k::src).get(k::row).get(k::date)))
        .or(|| c.get(k::today))
        .or(|| NULL);
    if assoc {
        for code in spread![..sets::set_of(book.get(k::roster).or(|| list![]).filter(&|x, _| x.is_text() && !position::isBucket(x)))].iter() {
            // who is an associate is asked by itself. The whole account (every sale and lot) was worked for each code with no opening (67 of 83 on the live
            // book) only to read that one word of it, for every entry, and a view replays this for each open entry; a book with no configured reward is still
            // refused by the opening's own error below
            if book.get(k::REWARD_OPEN).at(code).t() || !position::rewardIsAssociate(eb.get(k::state), eb.get(k::sales), code) {
                continue;
            }
            let o = position::rewardOpening(eb, code, day);
            if o.get(k::error).t() {
                continue;
            }
            book.get(k::REWARD_OPEN).put(code, o);
            c.get(k::moves).on(k::push).push(cat![
                "reward opening: ",
                code,
                " opens on ",
                o.get(k::earned),
                " unit earned and ",
                js::round(o.get(k::share).n() * 100.0),
                "% of the next, ",
                day,
            ]);
        }
    }
    let touched = if it.get(k::target).t() && !it.get(k::dir).is(s!("BUY")) {
        it.get(k::target)
    } else if it.get(k::append).is(s!("sales")) {
        c.get(k::appended)
    } else {
        NULL
    };
    if !touched.t() || !prodOf(touched).is(s!("salt")) {
        return;
    }
    let code = position::ownerCode(touched.get(k::customer));
    // R3 (plan version 6): a referee's row in their first week runs their introducer's walk too, and so does a row a live unit of another's
    // names, so a redate out of the week, an undo or a cancellation is flagged STALE at once (Fable's review)
    let others = if assoc {
        spread![..sets::set_of(
            list![position::r3Of(eb, touched)]
                .concat(&[book
                    .get(k::sales)
                    .filter(&|s, _| {
                        s.t() && touched.get(k::rid).t() && s.get(k::rewardOf).same(touched.get(k::rid)) && !s.get(k::loyal).t() && !s.get(k::cancelled).t()
                    })
                    .map(&|s, _| position::ownerCode(s.get(k::customer)))])
                .filter(&|x, _| x.t() && !x.same(code)),
        )]
    } else {
        list![]
    };
    let link = if assoc { position::r3Link(eb.get(k::state), code) } else { NULL };
    let near = link.and(|| touched.get(k::date).is_text()).and(|| {
        touched.get(k::date).lt(dates::to_iso(dates::new(js::date_parse(cat![position::r3Until(link), "T00:00:00Z"]) + 30.0 * 86400000.0)).slice(0.0, 10.0))
    });
    if link.t() && near.t() && !position::r3In(link, touched.get(k::date)) {
        c.get(k::moves).on(k::push).push(cat![
            "R3: ",
            touched.get(k::rid).or(|| s!("this order")),
            " of ",
            code,
            " is dated ",
            touched.get(k::date).or(|| s!("nowhere")),
            ", outside their first week from ",
            link.get(k::since),
            ", so it counts nothing for ",
            link.get(k::by),
        ]);
    } else if link.t() && others.includes(link.get(k::by)) {
        // under a partner introducer, from the scheme's partner day, a first-week row counts only over the day's Median
        // stamped on it at its size (the engine's overMedian), and the line says so
        let nil: bool = !position::overMedian(position::partnerGate(eb, link.get(k::by)), touched);
        c.get(k::moves).on(k::push).push(if nil {
            cat![
                "R3: ",
                touched.get(k::rid).or(|| s!("this order")),
                " of ",
                code,
                " is in their first week from ",
                link.get(k::since),
                ", but ",
                if stampedAt(touched) { s!("at or under the day's Median at its size") } else { s!("with no Median stamp at its size") },
                " it counts nothing toward ",
                link.get(k::by),
                "'s step",
            ]
        } else {
            cat![
                "R3: ",
                touched.get(k::rid).or(|| s!("this order")),
                " of ",
                code,
                " is in their first week from ",
                link.get(k::since),
                ", so it counts toward ",
                link.get(k::by),
                "'s step once paid in full",
            ]
        });
    }
    if !assoc || !position::rewardIsAssociate(eb.get(k::state), eb.get(k::sales), code) {
        loyalFold(book, eb, code, day, touched, c, unitMoves);
        for by in others.iter() {
            assocFold(book, eb, by, day, touched, c, unitMoves);
        }
        return;
    }
    assocFold(book, eb, code, day, touched, c, unitMoves);
    for by in others.iter() {
        assocFold(book, eb, by, day, touched, c, unitMoves);
    }
}

pub fn assocFold(book: V, eb: V, code: V, day: V, touched: V, c: V, unitMoves: V) {
    let _r = js::Region::new();
    let acc = position::rewardAccount(eb, code, UNDEF, UNDEF);
    if acc.get(k::error).t() || !acc.get(k::associate).t() {
        return;
    }
    let walk = position::rewardWalk(eb, code, UNDEF);
    if !walk.t() || walk.get(k::error).t() {
        return;
    }
    let mine = move |s: V| -> bool { s.t() && s.get(k::rewardOf).t() && !s.get(k::loyal).t() && position::ownerCode(s.get(k::customer)).same(code) };
    let seen = obj! {}; // per crossing order: the n-th crossing on a row is raised once that row names n units (cancelled ones included)
    for cr in walk.get(k::crossings).iter() {
        seen.put(cr.get(k::rid), js::add(seen.at(cr.get(k::rid)).or(|| 0.0), 1.0));
        if book.get(k::sales).filter(&|s, _| mine(s) && s.get(k::rewardOf).same(cr.get(k::rid))).len() >= seen.at(cr.get(k::rid)).n() {
            continue;
        }
        let cost: f64 = js::fix(cr.get(k::rate).n(), 2);
        let of = book.get(k::sales).find(&|s, _| s.t() && s.get(k::rid).same(cr.get(k::rid)));
        let r3 = if of.t() && !position::ownerCode(of.get(k::customer)).same(code) { position::ownerCode(of.get(k::customer)) } else { NULL };
        let row = obj! {
            customer: code,
            product: "salt",
            qty: 1.0,
            total: cost,
            cost,
            cash: 0.0,
            settledRM: cost,
            rebate: TRUE,
            rebateKg: 1.0,
            goodwill: TRUE,
            deliveredQty: 0.0,
            date: day,
            rewardOf: cr.get(k::rid),
            auto: TRUE,
            given: cr.get(k::given),
            road: "fold",
            note: cat![
                "<b>REWARD UNIT: 1 UNIT OF SALT TO ",
                code,
                " AT COST, NO CHARGE.</b> Their margin on their own buying and resale reached the step of ",
                cr.get(k::step),
                " (",
                walk.get(k::times),
                " units at ",
                cr.get(k::rate),
                " landed on ",
                cr.get(k::day),
                ") with ",
                cr.get(k::rid),
                if r3.t() { cat![", an order of ", r3, " in their first week (R3)"] } else { EMPTY },
                ", paid in full. Raised by the fold at ",
                cost,
                " and settled by the reward, so it is cost and not revenue; it goes with ",
                if r3.t() {
                    cat!["their next salt handover once ", cr.get(k::rid), " is handed over in full"]
                } else {
                    cat![cr.get(k::rid), "'s delivery, or with their next salt order where that has gone"]
                },
                ". ",
                cr.get(k::given),
                " was given under their own price since the last reward (his information only).",
            ],
        };
        row.set(k::rid, c.get(k::nextRid).call(&[book.get(k::sales), s!("s")]).call(&[val!(1.0)]));
        book.get(k::sales).push(row);
        c.get(k::moves).on(k::push).push(cat!["reward unit: ", row.get(k::rid), ", 1 unit to ", code, " at ", cost, ", for ", cr.get(k::rid)]);
    }
    // a partner's row on or after the day with no Median stamp at its size counts nothing, and the fold says so from
    // its mint, paid or not (Fable's review): his own, his -R resale, or a referee's in its first week for him
    let gate = position::partnerGate(eb, code);
    if gate.t() && touched.t() && touched.get(k::rid).t() && unstampedFor(eb, gate, code, touched) {
        c.get(k::moves).on(k::push).push(cat![
            "partner: ",
            touched.get(k::rid),
            " of ",
            position::ownerCode(touched.get(k::customer)),
            " carries no Median stamp at its size, so it counts nothing toward ",
            code,
            "'s reward",
        ]);
    }
    // and a unit whose order the gate now leaves out says why (Fable's review), never that its payment was undone
    rewardFollow(
        book,
        code,
        walk.get(k::crossings),
        &|a0| mine(a0),
        touched,
        day,
        c,
        unitMoves,
        s!("reward"),
        Some(&|rid, ord| {
            js::tidy(|| {
                let ord: f64 = ord.n();
                // an order for a friend, from the friend day, counts at or over the Median, so only one under it falls
                if walk.get(k::gatedFriend).or(|| list![]).includes(rid) {
                    s!("its order sits under the day's Median, which counts nothing for a partner's order for a friend")
                } else if walk.get(k::gated).or(|| list![]).includes(rid) {
                    s!("its order sits at or under the day's Median, which counts nothing for a partner")
                } else if walk.get(k::unstamped).or(|| list![]).includes(rid) {
                    s!("its order carries no Median stamp at its size, which counts nothing for a partner")
                } else if (walk.get(k::gated).or(|| list![]).get(k::length).t() || walk.get(k::unstamped).or(|| list![]).get(k::length).t())
                    && crossesUngated(eb, code, rid) >= ord
                {
                    // an earlier order of theirs fell to the gate, so this one's crossing went with it, said only where the walk with the gate off
                    // still crosses on this order (every order at his partner price is gated, so a gated row alone says nothing of why this one stopped);
                    // it counts, so the gate is the reason only where the ungated walk crosses on this order at least as often as this unit's place
                    s!("an earlier order of theirs now counts nothing at or under the day's Median, so this one no longer reaches the step")
                } else {
                    s!("its payment was undone, or its order was changed or cancelled")
                }
            })
        }),
    );
    // a loyalty unit raised while they were a customer still goes with its order (Fable's review): the delivery alone, no walk to flag it by
    rewardFollow(
        book,
        code,
        NULL,
        &|s| {
            let _r = js::Region::new();
            s.t() && s.get(k::rewardOf).t() && s.get(k::loyal).t() && position::ownerCode(s.get(k::customer)).same(code)
        },
        touched,
        day,
        c,
        unitMoves,
        s!("loyalty"),
        None,
    );
}

/// a row carries the day's Median at its own size (medRM, medQty; the drafter's stamp)
pub fn stampedAt(s: V) -> bool {
    s.t() && s.get(k::medRM).n() > 0.0 && js::abs(s.get(k::medQty).n() - s.get(k::qty).n()) <= 0.0004
}

/// Fable's re-check: how many times the walk with the gate off (no party named a partner) still crosses on this order (0 when the walk errs), read
/// only when a STALE line is said
pub fn crossesUngated(eb: V, code: V, rid: V) -> f64 {
    let _r = js::Region::new();
    let off = objects::merge(&[eb, obj! { state: objects::merge(&[eb.get(k::state), obj! { partners: list![] }]) }]);
    let w = position::rewardWalk(off, code, UNDEF);
    if !w.t() || w.get(k::error).t() {
        0.0
    } else {
        w.get(k::crossings).or(|| list![]).filter(&|x, _| x.get(k::rid).same(rid)).len()
    }
}

/// Fable's review: a row read for a partner's walk (his own, his -R resale, a referee's in its first week for him), priced, dated on or after the
/// scheme's partner day, with no Median stamp at its size: what the walk lists as `unstamped` once paid, said here from the row's mint
pub fn unstampedFor(eb: V, gate: V, code: V, s: V) -> bool {
    let _r = js::Region::new();
    if !s.t() || !prodOf(s).is(s!("salt")) || s.get(k::rewardOf).t() || s.get(k::loyal).t() || s.get(k::goodwill).t() || s.get(k::cancelled).t() {
        return false;
    }
    if !s.get(k::date).is_text() || !s.get(k::date).t() || s.get(k::date).lt(gate.get(k::since)) || stampedAt(s) {
        return false;
    }
    position::ownerCode(s.get(k::customer)).same(code) || position::r3Of(eb, s).same(code)
}

pub fn loyalFold(book: V, eb: V, code: V, day: V, touched: V, c: V, unitMoves: V) {
    let _r = js::Region::new();
    if book.get(k::PEOPLE).or(|| obj! {}).get(k::departed).or(|| list![]).some(&|p, _| p.t() && p.get(k::id).same(code)) {
        return;
    }
    let walk = position::loyaltyWalk(eb, code, c.get(k::today).or(|| day).or(|| UNDEF));
    if !walk.t() || !walk.get(k::walks).t() {
        return;
    }
    let mine = move |s: V| -> bool { s.t() && s.get(k::rewardOf).t() && s.get(k::loyal).t() && position::ownerCode(s.get(k::customer)).same(code) };
    let lots = book.get(k::purchases).or(|| list![]).filter(&|p, _| prodOf(p).is(s!("salt")));
    let seen = obj! {};
    for cr in walk.get(k::crossings).iter() {
        seen.put(cr.get(k::rid), js::add(1.0, seen.at(cr.get(k::rid)).or(|| 0.0)));
        let had: f64 = book.get(k::sales).filter(&|s, _| mine(s) && s.get(k::rewardOf).same(cr.get(k::rid))).len(); // cancelled ones included
        if had >= seen.at(cr.get(k::rid)).n() {
            continue;
        }
        let lc = position::latestCogs(lots, cr.get(k::day));
        let rate: f64 = if lc.t() && lc.get(k::rate).n() > 0.0 { lc.get(k::rate).n() } else { 0.0 }; // no lot landed by then, none raised, as the associate's
        if !(rate > 0.0) {
            c.get(k::moves).on(k::push).push(cat!["loyalty unit for ", cr.get(k::rid), " not raised: no landed cost of salt on ", cr.get(k::day)]);
            continue;
        }
        let cost: f64 = js::fix(rate, 2);
        let row = obj! {
            customer: code,
            product: "salt",
            qty: 1.0,
            total: 0.0,
            cost,
            cash: 0.0,
            goodwill: TRUE,
            deliveredQty: 0.0,
            date: day,
            rewardOf: cr.get(k::rid),
            auto: TRUE,
            loyal: TRUE,
            road: "fold",
            note: cat![
                "<b>LOYALTY UNIT: 1 UNIT OF SALT TO ",
                code,
                " AT COST, NO CHARGE.</b> Their salt bought at or above their own price, paid in full, reached ",
                walk.get(k::every),
                " units with ",
                cr.get(k::rid),
                " on ",
                cr.get(k::day),
                ". Raised by the fold at ",
                cost,
                ", the landed cost that day, as a gift, so it is cost and not revenue; it goes with ",
                cr.get(k::rid),
                "'s delivery, or with their next salt order where that has gone.",
            ],
        };
        row.set(k::rid, c.get(k::nextRid).call(&[book.get(k::sales), s!("s")]).call(&[val!(1.0)]));
        book.get(k::sales).push(row);
        c.get(k::moves).on(k::push).push(cat!["loyalty unit: ", row.get(k::rid), ", 1 unit to ", code, " at ", cost, ", for ", cr.get(k::rid)]);
    }
    let why = move |rid: V| -> V {
        js::tidy(|| {
            let r = walk.get(k::rows).find(&|x, _| x.get(k::rid).same(rid));
            if !r.t() {
                s!("its payment was undone or the order cancelled")
            } else if r.get(k::why).is(s!("under")) {
                s!("the order is now under their price")
            } else if r.get(k::why).t() {
                cat!["they were paused that day (", r.get(k::why), ")"]
            } else {
                s!("it counts once more")
            }
        })
    };
    rewardFollow(book, code, walk.get(k::crossings), &|a0| mine(a0), touched, day, c, unitMoves, s!("loyalty"), Some(&|a0, _| why(a0)));
}

/// what both units share once raised: a live row past what its walk earns on its order is flagged STALE, per order, never withdrawn; and the
/// handover that takes salt to them delivers each unit waiting whose own order is handed over in full, its unit off the shelf through unitMoves
pub fn rewardFollow(
    book: V,
    code: V,
    crossings: V,
    mine: &dyn Fn(V) -> bool,
    touched: V,
    day: V,
    c: V,
    unitMoves: V,
    what: V,
    whyOf: Option<&dyn Fn(V, V) -> V>,
) {
    let live = book.get(k::sales).filter(&|s, _| mine(s) && !s.get(k::cancelled).t());
    let per = obj! {};
    if crossings.t() {
        for x in crossings.iter() {
            per.put(x.get(k::rid), js::add(per.at(x.get(k::rid)).or(|| 0.0), 1.0));
        }
    }
    // the line says the two counts the fold compared, what the walk earns on the order and every live unit naming it
    // (taken once, not the running place), the reason, and the action; the unit's place goes to the reason
    let held = obj! {};
    let stand = obj! {};
    for s in live.iter() {
        stand.put(s.get(k::rewardOf), js::add(stand.at(s.get(k::rewardOf)).or(|| 0.0), 1.0));
    }
    let units = move |k: V| -> V {
        if k.is_n(1.0) {
            s!("1 unit")
        } else {
            cat![k, " units"]
        }
    };
    let stands = move |k: V| -> V {
        if k.is_n(1.0) {
            s!("1 stands")
        } else {
            cat![k, " stand"]
        }
    };
    if crossings.t() {
        for s in live.iter() {
            held.put(s.get(k::rewardOf), js::add(held.at(s.get(k::rewardOf)).or(|| 0.0), 1.0));
            if held.at(s.get(k::rewardOf)).gt(per.at(s.get(k::rewardOf)).or(|| 0.0)) {
                c.get(k::moves).on(k::push).push(cat![
                    "STALE ",
                    what,
                    " on ",
                    s.get(k::rid),
                    ": ",
                    s.get(k::rewardOf),
                    " now earns ",
                    units(per.at(s.get(k::rewardOf)).or(|| 0.0)),
                    " and ",
                    stands(stand.at(s.get(k::rewardOf))),
                    " on it, because ",
                    js::called(whyOf)(s.get(k::rewardOf), held.at(s.get(k::rewardOf))),
                    "; remove ",
                    s.get(k::rid),
                    " from the Book by hand, never cancel it",
                ]);
            }
        }
    }
    if c.get(k::entryMoves)
        .or(|| list![])
        .some(&|m, _| m.t() && m.get(k::product).is(s!("salt")) && m.get(k::kg).n() < 0.0 && position::ownerCode(m.get(k::who)).same(code))
    {
        for s in book.get(k::sales).filter(&|x, _| mine(x) && !x.get(k::cancelled).t() && !(x.get(k::deliveredQty).n() > 0.009)).iter() {
            let of = book.get(k::sales).find(&|x, _| x.t() && x.get(k::rid).same(s.get(k::rewardOf)));
            if !of.t() || position::txDeliv(of).n() < of.get(k::qty).n0() - 0.009 {
                continue;
            }
            s.set(k::deliveredQty, 1.0);
            s.set(k::deliveredOn, day);
            if touched.get(k::handover).t() {
                s.set(k::handover, touched.get(k::handover));
            }
            unitMoves.push(obj! { product: "salt", kg: -1.0, who: code, when: day });
            c.get(k::moves).on(k::push).push(cat![
                what,
                " unit ",
                s.get(k::rid),
                " handed over to ",
                code,
                " with ",
                touched.get(k::rid).or(|| s!("this order")),
            ]);
        }
    }
}

/// ONE PLANNED ITEM BOOKED INTO THE BOOK: the body of the fold's loop, shared by applyInto (a batch) and applyEntry (one entry). c = { src, n, notes,
/// stockCost, nextRid, moves, renames }: the staged item, its notes row, the batch notes, the salt fallback rate, the rid minter, and the two lists it adds to
/// (refund words; renames, applied last by the caller).
pub fn bookItem(book: V, it: V, c: V) {
    let _r = js::Region::new();
    take!(c, src, n, notes, stockCost, nextRid, moves, renames);
    if it.get(k::target).t() {
        let whose = if !it.get(k::dir).is(s!("BUY")) {
            position::ownerCode(it.get(k::target).get(k::customer))
        } else {
            NULL // whose price the row's stamp is, before the step can move it
        };
        applyAmend(it.get(k::target), it.get(k::pay), it.get(k::dir), n.get(k::note).or(|| EMPTY).text().trim().or(|| UNDEF));
        // a cancelled order that was paid for is a payable, recorded exactly
        // like an overpayment. This sits after applyAmend rather than inside it because applyAmend
        // is handed a ROW and the payable belongs to the BOOK, and it covers BOTH roads to a
        // cancelled sale, the Cancellation kind and a Correction setting the flag, because it asks
        // the row what it is rather than asking the amendment what it was called.
        if !it.get(k::dir).is(s!("BUY")) {
            book.set(k::customerRefunds, book.get(k::customerRefunds).or(|| list![]));
            let rec = position::refundOnCancel(book.get(k::customerRefunds), it.get(k::target), it.get(k::pay).and(|| it.get(k::pay).get(k::date)).or(|| NULL));
            if rec.t() {
                moves.on(k::push).push(cat!["refund payable: ", rec.get(k::party), " ", rec.get(k::amount)]);
            }
            // AND A ROW PAID PAST WHAT IT COMES TO, by the same rule asked of the row: a close at what was
            // handed over or an amendment of an agreed order under what they paid, which the desk held or refused until
            // now, and a payment over the row. The engine measures it against every refund the rid already carries.
            let over =
                position::refundOnOverpay(book.get(k::customerRefunds), it.get(k::target), it.get(k::pay).and(|| it.get(k::pay).get(k::date)).or(|| NULL));
            if over.t() {
                moves.on(k::push).push(cat!["refund payable: ", over.get(k::party), " ", over.get(k::amount), ", paid past what the row comes to"]);
            }
            // and a refund the row no longer owes is flagged, never withdrawn: he removes it in ledger/book.json
            let stale: f64 = position::refundStale(book.get(k::customerRefunds), it.get(k::target));
            if js::t(stale) {
                moves.on(k::push).push(cat![
                    "STALE refund on ",
                    it.get(k::target).get(k::rid),
                    ": ",
                    stale,
                    " of its open refunds is no longer owed; remove it in ledger/book.json",
                ]);
            }
        }
        // the shelf's figure is an amount per unit; the order's cost is absolute, so it is the shelf times the order's units.
        // A PENDING ORDER ALSO GOES OUT BY A CORRECTION, which raises deliveredQty and moves no kg,
        // and s183 and s196 went live that way with no cost, blanking the gross margin. Goods out is the test.
        // A SALE IS COSTED AT COGS OFF THE LATEST PURCHASE, the engine's latestCogs over that
        // book's lots landed on or before the movement, as the drafter costs one; the shelf's rate stays for a gift or a
        // reward, and for salt where no lot has landed.
        if !it.get(k::dir).is(s!("BUY"))
            && (it.get(k::pay).get(k::kg).n() > 0.009 || it.get(k::target).get(k::deliveredQty).n0() > 0.009)
            && it.get(k::target).get(k::cost).nil()
        {
            let gift: bool = it.get(k::target).get(k::goodwill).t() || it.get(k::target).get(k::rebate).t();
            let lc = if gift {
                NULL
            } else {
                position::latestCogs(
                    book.get(k::purchases).or(|| list![]).filter(&|r, _| prodOf(r).same(prodOf(it.get(k::target)))),
                    it.get(k::pay).and(|| it.get(k::pay).get(k::date)).or(|| it.get(k::target).get(k::date)).or(|| NULL),
                )
            };
            if lc.t() {
                it.get(k::target).set(k::cost, js::fix(lc.get(k::rate).n() * it.get(k::target).get(k::qty).n(), 2));
            } else if prodOf(it.get(k::target)).is(s!("salt")) && !stockCost.nil() {
                it.get(k::target).set(k::cost, js::fix(stockCost.n() * it.get(k::target).get(k::qty).n(), 2));
            } else if !gift
                && book.get(k::purchases).or(|| list![]).some(&|r, _| {
                    prodOf(r).same(prodOf(it.get(k::target)))
                        && position::poLive(r)
                        && position::poRecvUnits(r).n() > 0.0001
                        && r.get(k::total).is_n(0.0)
                        && !r.get(k::receivedOn).or(|| r.get(k::date)).or(|| EMPTY).gt(it
                            .get(k::pay)
                            .and(|| it.get(k::pay).get(k::date))
                            .or(|| it.get(k::target).get(k::date))
                            .or(|| s!("9999")))
                })
            {
                // goods off a lot he was given, landed by the movement's day with no paid lot landed by then, cost nothing: a nought, never a blank,
                // which would blank the book's margin
                it.get(k::target).set(k::cost, 0.0);
            }
        }
        // A COST THE CORRECTION SETS STANDS: the notes may not move it back to the shelf rate
        if !n.get(k::cost).nil()
            && !(it.get(k::pay).t() && it.get(k::pay).get(k::fields).t() && !it.get(k::pay).get(k::fields).get(k::cost).nil())
            && !isBooked(src)
        {
            it.get(k::target).set(k::cost, n.get(k::cost).n());
        }
        // the step was written inside applyAmend before either fill above, so a movement on a row the
        // shelf costs, or one the notes recost, takes its cost here, from the order's unit cost as it now stands.
        {
            let last = it.get(k::target).get(k::amend).and(|| it.get(k::target).get(k::amend).nth(it.get(k::target).get(k::amend).get(k::length).n() - 1.0));
            if last.t() && last.get(k::kg).n0() > 0.0001 && !it.get(k::target).get(k::cost).nil() && it.get(k::target).get(k::qty).n() > 0.0 {
                last.set(k::cost, js::fix(position::txUnitCost(it.get(k::target), UNDEF).n() * last.get(k::kg).n(), 2));
            }
        }
        if n.get(k::rowNote).t() {
            it.get(k::target).set(k::note, cat![n.get(k::rowNote).text(), " ", it.get(k::target).get(k::note).or(|| EMPTY)]);
        }
        // a restated size or goods takes their own price again, for the new size, off the
        // pricing snapshot the drafter read (the extract's PRICING); nothing prices from it. By a Modification too,
        // which restates the size and the total as newQty and newTotal and carries no fields, as the Median stamp below reads it
        let f = it.get(k::pay).and(|| it.get(k::pay).get(k::fields));
        let r#mod: bool = it.get(k::pay).t() && it.get(k::pay).get(k::kind).is(s!("Modification"));
        // A ROW MOVED TO SOMEBODY ELSE, by its party or its associate, takes the new owner's price and never the first one's (the laptop's finding of
        // 12 Dec 2026: the lower of the two stood). A move is undone by hand (the engine's undoOf), so a row moved back takes that owner's card again
        let moved: bool = !it.get(k::dir).is(s!("BUY")) && !position::ownerCode(it.get(k::target).get(k::customer)).same(whose);
        if !it.get(k::dir).is(s!("BUY"))
            && (moved
                || c.get(k::pricing).t()
                    && (f.t() && (!f.get(k::qty).nil() || !f.get(k::total).nil() || !f.get(k::product).nil() || !f.get(k::party).nil()) || r#mod))
            && !it.get(k::target).get(k::listRM).nil()
        {
            let card = pricing::cardAt(
                c.get(k::pricing),
                position::ownerCode(it.get(k::target).get(k::customer)),
                prodOf(it.get(k::target)),
                V::num(it.get(k::target).get(k::qty).n()),
            )
            .get(k::card);
            // at the same size their price stands at what it was, the lower of that and the card today, so a market
            // move since Accept never reads an amended order as under their price; a new size takes the card today, as before
            let was = if !moved && it.get(k::target).get(k::listQty).n() == it.get(k::target).get(k::qty).n() && it.get(k::target).get(k::listRM).n() > 0.0 {
                V::num(it.get(k::target).get(k::listRM).n())
            } else {
                NULL
            };
            if prodOf(it.get(k::target)).is(s!("salt")) && !card.nil() && card.n().is_finite() && card.n() > 0.0 {
                it.get(k::target).set(k::listRM, js::fix(if !was.nil() { js::min(card.n(), was.n()) } else { card.n() }, 2));
                it.get(k::target).set(k::listQty, it.get(k::target).get(k::qty).n());
            } else if !prodOf(it.get(k::target)).is(s!("salt")) || moved {
                // no price can be read for the new size: the stamp stands with the size it was taken at (listQty), and each reader scales it to the row's.
                // It goes only where the row is no longer salt, or is now somebody else's, whose price it never was
                it.get(k::target).delete(k::listRM);
                it.get(k::target).delete(k::listQty);
            }
        }
        // and the day's Median it was stamped with (medRM, medQty): a restated size takes the Median for the new size off
        // the same snapshot, by a Correction or a Modification (Fable's review: newQty is a restated size too); at the same size, on a restated party,
        // or on a restated total alone, it stands; a row no longer salt loses it. A row with no stamp stays without. The step that moved it keeps what
        // it replaced (medWas, beside `was` as the one-off mark's oneOffWas is), so an undo of that step puts the stamp it had back (Fable's review)
        let had = obj! { medRM: it.get(k::target).get(k::medRM), medQty: it.get(k::target).get(k::medQty) };
        let last = it.get(k::target).get(k::amend).and(|| it.get(k::target).get(k::amend).nth(it.get(k::target).get(k::amend).get(k::length).n() - 1.0));
        // an undo of the step that moved the stamp puts back the one it replaced, whether or not the row holds a stamp now or a snapshot is to hand (Fable's
        // re-check)
        let back = if !it.get(k::dir).is(s!("BUY")) && f.t() && js::whole(it.get(k::pay).get(k::undo)) && it.get(k::target).get(k::amend).t() {
            it.get(k::target).get(k::amend).at(it.get(k::pay).get(k::undo)).or(|| obj! {}).get(k::medWas)
        } else {
            NULL
        };
        if back.t()
            && prodOf(it.get(k::target)).is(s!("salt"))
            && back.get(k::medRM).n() > 0.0
            && js::abs(back.get(k::medQty).n() - it.get(k::target).get(k::qty).n()) <= 0.0004
        {
            it.get(k::target).set(k::medRM, back.get(k::medRM).n());
            it.get(k::target).set(k::medQty, back.get(k::medQty).n());
            // only a stamp the row held is kept (Fable's re-check): a row with none would write keys holding undefined, which the Book's canon reads as
            // null and JSON drops, so its tap check and a strict load would part
            if last.t()
                && last.get(k::kind).is(s!("Correction"))
                && !had.get(k::medRM).nil()
                && (!it.get(k::target).get(k::medRM).same(had.get(k::medRM)) || !it.get(k::target).get(k::medQty).same(had.get(k::medQty)))
            {
                last.set(k::medWas, had);
            }
        } else if !it.get(k::dir).is(s!("BUY"))
            && (f.t() && (!f.get(k::qty).nil() || !f.get(k::product).nil() || !f.get(k::party).nil()) || r#mod)
            && !it.get(k::target).get(k::medRM).nil()
            && c.get(k::pricing).t()
        {
            if !prodOf(it.get(k::target)).is(s!("salt")) {
                it.get(k::target).delete(k::medRM);
                it.get(k::target).delete(k::medQty);
            } else if !(js::abs(it.get(k::target).get(k::medQty).n() - it.get(k::target).get(k::qty).n()) <= 0.0004) {
                let med = pricing::medianAt(c.get(k::pricing), s!("salt"), V::num(it.get(k::target).get(k::qty).n()));
                if !med.nil() && med.n().is_finite() && med.n() > 0.0 {
                    it.get(k::target).set(k::medRM, js::fix(med.n(), 2));
                    it.get(k::target).set(k::medQty, it.get(k::target).get(k::qty).n());
                } else {
                    it.get(k::target).delete(k::medRM);
                    it.get(k::target).delete(k::medQty);
                }
            }
            if last.t()
                && last.get(k::kind).is(s!("Correction"))
                && (!it.get(k::target).get(k::medRM).same(had.get(k::medRM)) || !it.get(k::target).get(k::medQty).same(had.get(k::medQty)))
            {
                last.set(k::medWas, had);
            }
        }
    } else if it.get(k::append).is(s!("sales")) || it.get(k::append).is(s!("purchases")) {
        let row = obj! { ..src.get(k::row) };
        // A NEW SALE KEEPS THE DRAFTER'S COST. The drafter costs a sale at COGS off the latest purchase on or
        // before its date (cogsFor); the notes' cost moved the CE5-SA-R salt row of trip t1791145053619 back to the
        // shelf's 60 a unit from p035's 64. A notes cost is taken only where the draft carried none, or on a lot.
        if !n.get(k::cost).nil() && !(it.get(k::append).is(s!("sales")) && !src.get(k::row).get(k::cost).nil()) && !isBooked(src) {
            row.set(k::cost, n.get(k::cost).n());
        }
        row.set(k::note, n.get(k::note).text().trim());
        row.delete(k::rids);
        row.delete(k::booked_seq);
        // the tap's bookkeeping, not part of the row
        row.delete(k::tap_fallback);
        // the road it came by (the fold and the tap alike)
        row.set(k::road, position::roadOf(src.get(k::entry), V::bool(it.get(k::append).is(s!("purchases")))));
        // EVERY ROW GETS AN ID ON THE WAY IN. A row with no rid cannot be named by
        // the editor, so a fold that appended one without would put a row on the book that could
        // never be corrected. Minted by the one function there is (rid.rs), so no two callers can
        // disagree about the shape, and never reused: it reads the highest already on the book.
        row.set(
            k::rid,
            nextRid.call(&[book.at(it.get(k::append)).or(|| list![]), if it.get(k::append).is(s!("sales")) { s!("s") } else { s!("p") }]).call(&[val!(1.0)]),
        );
        book.at(it.get(k::append)).push(row);
        c.set(k::appended, row);
        // AN ACCEPT THAT SPENT THEIR CREDIT closes the refunds it spent, oldest first, a part split
        // keeping its rid (the engine's setOffCredit); what no open refund covers is said, never booked
        if it.get(k::append).is(s!("sales")) && row.get(k::credit).n() > 0.004 {
            book.set(k::customerRefunds, book.get(k::customerRefunds).or(|| list![]));
            let so = position::setOffCredit(book.get(k::customerRefunds), row, row.get(k::date).or(|| NULL));
            if so.t() {
                for s in so.get(k::spent).iter() {
                    moves.on(k::push).push(cat![
                        "credit set off: ",
                        row.get(k::customer),
                        " ",
                        s.get(k::amount),
                        " of the refund",
                        if s.get(k::rid).t() { cat![" on ", s.get(k::rid)] } else { EMPTY },
                        ", on ",
                        row.get(k::rid),
                        if s.get(k::whole).t() { EMPTY } else { s!(", the rest left open") },
                    ]);
                }
            }
            // credit no open refund covers (a refund paid out by hand between the Accept and the fold) was never theirs to spend,
            // so it comes off the row's cash and credit, and the fold says so
            if so.t() && so.get(k::short).t() {
                row.set(k::credit, js::fix(row.get(k::credit).n() - so.get(k::short).n(), 2));
                row.set(k::cash, js::fix(js::max(0.0, row.get(k::cash).n0() - so.get(k::short).n()), 2));
                if !(row.get(k::credit).n() > 0.004) {
                    row.delete(k::credit);
                }
                if row.get(k::paidOn).t() && row.get(k::cash).n() < row.get(k::total).n0() + row.get(k::delivery).n0() - 0.005 {
                    row.delete(k::paidOn);
                }
                moves.on(k::push).push(cat![
                    "CREDIT SHORT on ",
                    row.get(k::rid),
                    ": ",
                    so.get(k::short),
                    " of its credit found no open refund of ",
                    row.get(k::customer),
                    ", so it comes off the row's cash; the order owes it",
                ]);
            }
        }
    } else if it.get(k::count).t() {
        let c = it.get(k::count);
        if c.get(k::product).is(s!("salt")) {
            book.set(k::STATED_STOCK, c.get(k::qty));
        } else {
            book.get(k::PROD_OPENING)
                .put(c.get(k::product), book.get(k::PROD_OPENING).at(c.get(k::product)).or(|| obj! { qty: 0.0, costPerKg: NULL, stated: NULL }));
            book.get(k::PROD_OPENING).at(c.get(k::product)).set(k::stated, c.get(k::qty));
        }
        book.get(k::COUNT_ON).put(c.get(k::product), c.get(k::date));
        // every count is kept; the leak is charged from the drift of the last three
        book.set(k::COUNTS, book.get(k::COUNTS).or(|| list![]));
        book.get(k::COUNTS).on(k::push).push(obj! {
            product: c.get(k::product),
            date: c.get(k::date),
            qty: c.get(k::qty),
            was: if !c.get(k::was).nil() { c.get(k::was) } else { NULL },
            drift: if !c.get(k::drift).nil() { c.get(k::drift) } else { NULL },
        });
        let sentence = cat![
            cat![
                "COUNTED AT ",
                notes.get(k::version),
                " on ",
                c.get(k::date),
                ": the ",
                c.get(k::product),
                " inventory held ",
                c.get(k::qty),
                " against ",
                if !c.get(k::was).nil() { c.get(k::was) } else { s!("?") },
                " on the roll, a difference of ",
                if !c.get(k::drift).nil() { c.get(k::drift) } else { s!("?") },
                ". A COUNT AND NOT A ROLL, so COUNT_ON.",
                c.get(k::product),
                " moves to ",
                c.get(k::date),
                ".",
            ],
            if n.get(k::note).t() { cat![" ", n.get(k::note).text().trim()] } else { EMPTY },
        ];
        let key = if c.get(k::product).is(s!("salt")) { s!("STATED_STOCK") } else { s!("PROD_OPENING") };
        book.set(k::NOTES, book.get(k::NOTES).or(|| obj! {}));
        book.get(k::NOTES).put(key, list![sentence].concat(&[book.get(k::NOTES).at(key).or(|| list![])]));
    } else if it.get(k::append).is(s!("selfUseLog")) || it.get(k::append).is(s!("lostDemand")) || it.get(k::append).is(s!("loans")) {
        let row = obj! { ..src.get(k::row) };
        if n.get(k::note).t() {
            row.set(k::note, n.get(k::note).text().trim());
        }
        row.delete(k::rids);
        row.delete(k::booked_seq);
        // a loan is named by its repayments
        if it.get(k::append).is(s!("loans")) && !row.get(k::rid).t() {
            row.set(k::rid, nextRid.call(&[book.get(k::loans).or(|| list![]), s!("l")]).call(&[val!(1.0)]));
        }
        book.put(it.get(k::append), book.at(it.get(k::append)).or(|| list![]));
        book.at(it.get(k::append)).push(row);
    } else if it.get(k::repay).t() {
        // the repayment is written on its loan, which settles when it is paid off
        let rp = it.get(k::repay);
        let loan = book.get(k::loans).or(|| list![]).find(&|l, _| l.t() && l.get(k::rid).same(rp.get(k::rid)));
        loan.set(
            k::repaid,
            loan.get(k::repaid).or(|| list![]).on(k::concat).concat(&[list![if !rp.get(k::kg).nil() {
                obj! { date: rp.get(k::date), kg: rp.get(k::kg) }
            } else {
                obj! { date: rp.get(k::date), rm: rp.get(k::rm), ..if rp.get(k::by).is(s!("sales")) { obj! { by: "sales" } } else { obj! {} } }
            }]]),
        );
        if rp.get(k::settles).t() {
            loan.set(k::status, s!("settled"));
            loan.set(k::settledOn, rp.get(k::date));
        }
    } else if it.get(k::roster).t() {
        // three writes, each guarded, because a re-run of a fold must add nothing twice.
        // The plan has already refused the duplicate cases; these guards are what makes the
        // apply itself idempotent, as refundOnCancel is.
        let rr = it.get(k::roster);
        if rr.get(k::register).t() && !book.get(k::roster).on(k::includes).includes(rr.get(k::code)) {
            book.get(k::roster).on(k::push).push(rr.get(k::code));
        }
        // the place found at Add ID
        if rr.get(k::geo).t() {
            book.set(k::PLACED, book.get(k::PLACED).or(|| obj! {}));
            book.get(k::PLACED).put(rr.get(k::code), rr.get(k::geo));
        }
        // the starting tiers chosen at Add ID
        if rr.get(k::tiers).t() {
            book.set(k::TIER_OF, book.get(k::TIER_OF).or(|| obj! {}));
            book.get(k::TIER_OF).put(rr.get(k::code), objects::merge(&[book.get(k::TIER_OF).at(rr.get(k::code)), rr.get(k::tiers)]));
        }
        if rr.get(k::resell).t() && !book.get(k::roster).on(k::includes).includes(rr.get(k::resell)) {
            book.get(k::roster).on(k::push).push(rr.get(k::resell));
        }
        if rr.get(k::appoint).t() {
            book.set(k::associates, book.get(k::associates).or(|| list![]));
            if !book.get(k::associates).on(k::includes).includes(rr.get(k::code)) {
                book.get(k::associates).on(k::push).push(rr.get(k::code));
            }
        }
        if rr.get(k::intro).t() {
            // R3 (plan version 6): the referee's first week
            book.set(k::INTRODUCTIONS, book.get(k::INTRODUCTIONS).or(|| list![]));
            if !book.get(k::INTRODUCTIONS).some(&|e, _| e.t() && e.get(k::by).same(rr.get(k::intro).get(k::by)) && e.get(k::customer).same(rr.get(k::code))) {
                book.get(k::INTRODUCTIONS).on(k::push).push(obj! {
                    by: rr.get(k::intro).get(k::by),
                    customer: rr.get(k::code),
                    since: rr.get(k::intro).get(k::since),
                    days: rr.get(k::intro).get(k::days),
                    note: cat![
                        "R3 by join link: ",
                        rr.get(k::code),
                        "'s orders placed in the ",
                        rr.get(k::intro).get(k::days),
                        " days from ",
                        rr.get(k::intro).get(k::since),
                        " count toward ",
                        rr.get(k::intro).get(k::by),
                        "'s reward step once paid in full.",
                    ],
                });
            }
        }
        if rr.get(k::partner).t() {
            // a partner, who pays their partner price (their own schedule, never under COGS)
            book.set(k::partners, book.get(k::partners).or(|| list![]));
            if !book.get(k::partners).on(k::includes).includes(rr.get(k::code)) {
                book.get(k::partners).on(k::push).push(rr.get(k::code));
            }
        }
    } else if it.get(k::priceset).t() {
        let ps = it.get(k::priceset);
        book.set(k::PRICE_SET, book.get(k::PRICE_SET).or(|| obj! {}));
        book.get(k::PRICE_SET).put(ps.get(k::product), obj! { prices: ps.get(k::prices), hide: ps.get(k::hide) });
        if n.t() && n.get(k::note).or(|| EMPTY).text().trim().t() {
            book.set(k::NOTES, book.get(k::NOTES).or(|| obj! {}));
            book.get(k::NOTES).set(k::PRICE_SET, list![n.get(k::note).text().trim()].concat(&[book.get(k::NOTES).get(k::PRICE_SET).or(|| list![])]));
        }
    } else if it.get(k::place).t() {
        book.set(k::PLACED, book.get(k::PLACED).or(|| obj! {}));
        objects::assign_all(book.get(k::PLACED), &[it.get(k::place)]);
    } else if it.get(k::tiers).t() {
        // a null clears that product, and a customer left with none leaves TIER_OF
        book.set(k::TIER_OF, book.get(k::TIER_OF).or(|| obj! {}));
        for one in it.get(k::tiers).entries().iter() {
            let c = js::item(one, 0);
            let t = js::item(one, 1);
            let now = objects::merge(&[book.get(k::TIER_OF).at(c), t]);
            now.keys().for_each(&|p, _| {
                if now.at(p).nil() {
                    now.delete(p.key());
                }
            });
            if js::t(now.keys().len()) {
                book.get(k::TIER_OF).put(c, now);
            } else {
                book.get(k::TIER_OF).delete(c.key());
            }
        }
    } else if it.get(k::market).t() {
        // the MARKET document, filed once by the entry's moment
        let mk = it.get(k::market);
        let doc = {
            let t2 = if book.get(k::MARKET).t() && book.get(k::MARKET).is_object() { book.get(k::MARKET) } else { obj! {} };
            book.set(k::MARKET, t2);
            t2
        };
        let M = {
            let (t3, t4) = (doc, mk.get(k::product));
            let t5 = doc.at(mk.get(k::product)).or(|| obj! {});
            t3.put(t4, t5);
            t5
        };
        let list = if mk.get(k::kind).is(s!("anchor")) {
            {
                let t6 = M.get(k::anchors).or(|| list![]);
                M.set(k::anchors, t6);
                t6
            }
        } else {
            {
                let t7 = M.get(k::switch).or(|| list![]);
                M.set(k::switch, t7);
                t7
            }
        };
        if !list.some(&|x, _| x.t() && x.get(k::at).same(mk.get(k::at))) {
            list.on(k::push).push(if mk.get(k::kind).is(s!("anchor")) {
                objects::assign_all(
                    obj! { q: mk.get(k::q), x: mk.get(k::x), price: mk.get(k::price), from: mk.get(k::from), at: mk.get(k::at) },
                    &[if mk.get(k::outside).t() { obj! { outside: mk.get(k::outside) } } else { obj! {} }],
                )
            } else {
                obj! { on: mk.get(k::kind).is(s!("marketOn")), from: mk.get(k::from), at: mk.get(k::at) }
            });
        }
    } else if it.get(k::contact).t() {
        // one row of the contact log, filed once by its moment; a re-run finds it filed and does nothing
        let cr = it.get(k::contact);
        book.set(k::contacts, book.get(k::contacts).or(|| list![]));
        if !book
            .get(k::contacts)
            .some(&|x, _| x.t() && x.get(k::at).same(cr.get(k::at)) && x.get(k::how).same(cr.get(k::how)) && x.get(k::party).same(cr.get(k::party)))
        {
            book.get(k::contacts).on(k::push).push(obj! { ..cr });
        }
    } else if it.get(k::edit).t() {
        // S5f-5: one open refund, named by party, since and amount; a re-run finds it paid or gone and does nothing
        let ed = it.get(k::edit);
        let hit = position::editRefunds(book.get(k::customerRefunds), ed);
        if hit.len() == 1.0 {
            if ed.get(k::kind).is(s!("refundPaid")) {
                hit.nth(0.0).nth(0.0).set(k::paidOn, ed.get(k::paidOn));
                if ed.get(k::note).t() {
                    hit.nth(0.0).nth(0.0).set(
                        k::note,
                        cat![if hit.nth(0.0).nth(0.0).get(k::note).t() { cat![hit.nth(0.0).nth(0.0).get(k::note), " "] } else { EMPTY }, ed.get(k::note)],
                    );
                }
            } else {
                arrays::splice(book.get(k::customerRefunds).on(k::splice), hit.nth(0.0).nth(1.0).n(), 1.0, &[]);
            }
        }
    } else if it.get(k::rename).t() {
        renames.on(k::push).push(it.get(k::rename));
    }
}

/// S1d: ONE ENTRY BOOKED AT A TIME, the step applyInto folds over a batch. ctx = { nextRid, staged, notes, moves }, moves being this entry's own (movesOf(plan,
/// it)). It books the item, then rolls the stated figure of each product the entry moved, at once: a count sets the figure, a move after it adds or takes off
/// what stands, and a move before a count is overwritten by it. The salt fallback rate is read on the book before THIS entry. It writes no ROLLED sentence,
/// renames nothing and sets neither QUEUE_COMMITTED nor the order of the rows: a wrapper does those once for a batch, from what this returns, { id, newest,
/// moves (refund words), renames, rolls: [{ product, out, inn, from, to, uncounted }], entryMoves }. The order of the entries decides: a count and a move on
/// one product give 10.5 for a sale then a count of 10.5, and 8.5 for the count then a sale of 2.
pub fn applyEntry(book: V, it: V, ctx: V) -> V {
    js::tidy(|| {
        let src = ctx.get(k::staged).get(k::approved).find(&|x, _| x.get(k::id).same(it.get(k::id)));
        let n = ctx.get(k::notes).get(k::rows).and(|| ctx.get(k::notes).get(k::rows).at(it.get(k::id))).or(|| obj! {});
        let moves = list![];
        let renames = list![];
        let unitMoves = list![];
        // S4b: an entry the tap booked has its rids already (row.rids, in the order it minted them): the booking takes them in that order and mints only what
        // it did not
        let forced =
            if src.t() && src.get(k::row).t() && src.get(k::row).get(k::rids).is_arr() { src.get(k::row).get(k::rids).slice(0.0, f64::INFINITY) } else { NULL };
        let nextRidFor = if forced.t() {
            funcs::new(Box::new(move |a: &[V]| -> V {
                let rows = js::arg(a, 0);
                let prefix = js::arg(a, 1);
                let f = ctx.get(k::nextRid).call(&[rows, prefix]);
                funcs::new(Box::new(move |a: &[V]| -> V {
                    let n = js::arg(a, 0);
                    if forced.get(k::length).t() {
                        arrays::shift(forced)
                    } else {
                        f.call(&[n])
                    }
                }))
            }))
        } else {
            ctx.get(k::nextRid)
        };
        let c = obj! {
            src,
            n,
            notes: ctx.get(k::notes),
            stockCost: stockCostOf(book),
            nextRid: nextRidFor,
            moves,
            renames,
            reward: ctx.get(k::reward).or(|| NULL),
            today: ctx.get(k::today).or(|| NULL),
            pricing: ctx.get(k::pricing).or(|| NULL),
            entryMoves: ctx.get(k::moves).or(|| list![]),
        };
        bookItem(book, it, c);
        rewardFold(book, it, c, unitMoves); // the associate reward's unit, and its unit off the shelf with the handover
        let entryMoves = ctx.get(k::moves).or(|| list![]).concat(&[unitMoves]);
        let rolls = list![];
        for prod in spread![..sets::set_of(entryMoves.map(&|m, _| m.get(k::product)))].iter() {
            let ms = entryMoves.filter(&|m, _| m.get(k::product).same(prod));
            let out: f64 = ms.filter(&|m, _| m.get(k::kg).n() < 0.0).sum(&|a, m, _| a - m.get(k::kg).n(), 0.0);
            let inn = ms.filter(&|m, _| m.get(k::kg).n() > 0.0).reduce(&|a, m, _| js::add(a, m.get(k::kg)), 0.0);
            let o = if prod.is(s!("salt")) { NULL } else { book.get(k::PROD_OPENING).or(|| obj! {}).at(prod) };
            if prod.is(s!("salt")) {
                let from = book.get(k::STATED_STOCK);
                let to: f64 = r2(js::add(from.n() - out, inn).n());
                book.set(k::STATED_STOCK, to);
                rolls.push(obj! { product: prod, from, out, inn, to });
            } else if o.t() && !o.get(k::stated).nil() {
                let from = o.get(k::stated);
                let to: f64 = r2(js::add(from.n() - out, inn).n());
                o.set(k::stated, to);
                rolls.push(obj! { product: prod, from, out, inn, to });
            } else {
                rolls.push(obj! { product: prod, from: NULL, out, inn, to: NULL, uncounted: TRUE });
            }
        }
        obj! { id: it.get(k::id), newest: it.get(k::id), moves, renames, rolls, entryMoves }
    })
}

/// S5 (the roster road): A RENAME ENTRY'S RE-KEY, the one place the fold's batch (applyInto) and the Book's tap run it. PLACED is a map keyed by code, so a
/// point filed earlier moves with the code, and a new place moves it on.
pub fn applyRename(book: V, rn: V) {
    let _r = js::Region::new();
    position::renameInBook(book, rn.get(k::pairs));
    if rn.get(k::geo).t() {
        book.set(k::PLACED, book.get(k::PLACED).or(|| obj! {}));
        book.get(k::PLACED).put(rn.get(k::to), rn.get(k::geo));
    }
}

/// S1d-ii: A BATCH IS ITS ENTRIES BOOKED IN EVENT ORDER, one applyEntry after another, on the book the caller owns and wants folded IN PLACE (tools/fold.mjs's
/// apply, whose callers hold the book and its rows by identity): `book` is the caller's own working copy and `p` the plan made against it. Everything else goes
/// through applyBatch. Each entry rolls the stated figure of what it moved at once, so a count stands and only the moves after it change it (sale then count
/// 10.5, count then sale 8.5); a rename applies where it stands, and an Add ID has booked before the trade that names it (the plan orders them). What is
/// written once for the batch is the ROLLED sentence, the sum of every roll of a product, QUEUE_COMMITTED and the sort.
pub fn applyInto(book: V, p: V, staged: V, notes: V, ctx: V) -> V {
    js::tidy(|| {
        // S4b: the rids the batch's booked rows carry count as taken for every rid minted here
        let nextRid = rid::nextRidReserving(ctx.get(k::nextRid), staged);
        let sortBook = ctx.get(k::sortBook);
        let moves = list![];
        let rolls = list![];
        let entryMoves = list![];
        let mut newest = book.get(k::QUEUE_COMMITTED).or(|| EMPTY);
        let folded = list![];
        let renames = list![];
        for it in p.get(k::items).iter() {
            let r = applyEntry(
                book,
                it,
                obj! {
                    nextRid,
                    staged,
                    notes,
                    moves: movesOf(p, it),
                    reward: ctx.get(k::reward).or(|| NULL),
                    today: ctx.get(k::today).or(|| NULL),
                    pricing: ctx.get(k::pricing).or(|| NULL),
                },
            );
            arrays::push_from(moves, r.get(k::moves)); // refund words, in entry order
            arrays::push_from(rolls, r.get(k::rolls));
            arrays::push_from(entryMoves, r.get(k::entryMoves));
            // a rename already applied carries a row booked after it under the old code, as the fold's last-of-all rename always did
            for rn in renames.iter() {
                position::renameInBook(book, rn.get(k::pairs));
            }
            for rn in r.get(k::renames).iter() {
                // the rename applies when its entry does
                applyRename(book, rn);
                renames.push(rn);
            }
            if r.get(k::newest).gt(newest) {
                newest = r.get(k::newest);
            }
            folded.push(it.get(k::id));
        }
        // THE ROLL NOTE: one sentence a product for the batch, the entries' rolls summed (from the first, to the last)
        let byProd = obj! {};
        for m in entryMoves.iter() {
            byProd.put(m.get(k::product), byProd.at(m.get(k::product)).or(|| list![]));
            byProd.at(m.get(k::product)).push(m);
        }
        for prod in byProd.keys().iter() {
            let ms = byProd.at(prod);
            let rs = rolls.filter(&|x, _| x.get(k::product).same(prod) && !x.get(k::uncounted).t());
            let out: f64 = ms.filter(&|m, _| m.get(k::kg).n() < 0.0).sum(&|a, m, _| a - m.get(k::kg).n(), 0.0);
            let inn = ms.filter(&|m, _| m.get(k::kg).n() > 0.0).reduce(&|a, m, _| js::add(a, m.get(k::kg)), 0.0);
            if !js::t(rs.len()) {
                moves.push(obj! { product: prod, from: NULL, out, inn, to: NULL, uncounted: TRUE });
                continue;
            }
            let desc = ms
                .map(&|m, _| {
                    cat![
                        js::abs(m.get(k::kg).n()),
                        " unit ",
                        if m.get(k::kg).n() < 0.0 { s!("to") } else { s!("from") },
                        " ",
                        m.get(k::who),
                        " on ",
                        m.get(k::when),
                    ]
                })
                .join(s!(", "));
            let from = rs.nth(0.0).get(k::from);
            let counted: bool = p.get(k::items).some(&|it, _| it.get(k::count).t() && it.get(k::count).get(k::product).same(prod));
            // a count of this product in the batch stands whatever came before it, so the note names the figure that stands, not the last roll's
            let to = if counted {
                if prod.is(s!("salt")) {
                    book.get(k::STATED_STOCK)
                } else {
                    book.get(k::PROD_OPENING).or(|| obj! {}).at(prod).get(k::stated)
                }
            } else {
                rs.nth(rs.len() - 1.0).get(k::to)
            };
            let sums = cat![from, if js::t(out) { cat![" less ", r2(out)] } else { EMPTY }, if inn.t() { cat![" plus ", r2(inn.n())] } else { EMPTY }];
            let sentence = cat![
                cat!["ROLLED AT ", notes.get(k::version), if prod.is(s!("salt")) { EMPTY } else { cat![" (", prod, ")"] }, ": ", desc, ", "],
                if counted {
                    cat!["from ", from, "; a count of this product came in this batch and stands, so the figure that now stands is ", to, "."]
                } else {
                    cat!["so ", sums, " is ", to, "."]
                },
                " A ROLL AND NOT A COUNT; COUNT_ON is untouched.",
                if prod.is(s!("salt")) && notes.get(k::stockNote).t() { cat![" ", notes.get(k::stockNote).text().trim()] } else { EMPTY },
            ];
            let key = if prod.is(s!("salt")) { s!("STATED_STOCK") } else { s!("PROD_OPENING") };
            book.set(k::NOTES, book.get(k::NOTES).or(|| obj! {}));
            book.get(k::NOTES).put(key, list![sentence].concat(&[book.get(k::NOTES).at(key).or(|| list![])]));
            moves.push(obj! { product: prod, from, out, inn, to });
        }
        if newest.t() && newest.gt(book.get(k::QUEUE_COMMITTED).or(|| EMPTY)) {
            book.set(k::QUEUE_COMMITTED, newest);
        }
        sortBook.call(&[book]);
        obj! { book, plan: p, folded, newest, moves, renames }
    })
}

/// What the module works out once, when the engine starts.
pub fn start() {
    js::fill(&[&STATEMENT_KINDS, &ACCOUNT_KINDS])
}

/// What it keeps for one call alone: `v` in its place, and what stood there answered.
pub fn own(v: [V; 2]) -> [V; 2] {
    unsafe { [std::mem::replace(&mut MOVE_OF__, v[0]), std::mem::replace(&mut PLANNED__, v[1])] }
}
