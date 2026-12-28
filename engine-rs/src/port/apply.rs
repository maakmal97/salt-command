//! apply: engine/apply.mjs, written in Rust by tools/rustgen.mjs. Edit the JavaScript, then `node tools/rustgen.mjs --sync`.

use super::{rules, expect, oneoff, rid, pricing, position, vault_check};
use crate::rt::{self as js, words::k, EMPTY, FALSE, NAN, NULL, TRUE, UNDEF, V};
use crate::{key, s};
use std::cell::Cell;

pub fn r2(v: f64) -> f64 {
    let _r = js::Region::new();
    js::fix(v, 2)
}

/* which entry made each of a plan's moves (a WeakMap, so the plan's own text is unchanged) */
static mut MOVE_OF__: V = UNDEF;
pub fn MOVE_OF() -> V { unsafe { if MOVE_OF__.is_undef() { MOVE_OF__ = js::stays(js::sets::new_map()); } MOVE_OF__ } }

static mut PLANNED__: V = UNDEF;
pub fn PLANNED() -> V { unsafe { if PLANNED__.is_undef() { PLANNED__ = js::stays(js::sets::new_set()); } PLANNED__ } }

/* a plan planBatch did not build (or a clone of one) has no attribution, so this throws rather than answer [] (applyInto reads it for every entry) */
pub fn movesOf(p: V, it: V) -> V { js::tidy(|| -> V {
    if !(js::sets::has(PLANNED(), p)) { js::host::throw(s!("movesOf: not a plan built by planBatch")); }
    return js::arrays::filter(p.get(k::moves), &|m: V, _: f64| -> bool { js::same(js::sets::map_get(MOVE_OF(), m), it.get(k::id)) });
}) }

/* a row the tap booked keeps the DRAFTER's cost; the notes' cost, which the model returns at the fold, does not move it, as for a new sale */
pub fn isBooked(src: V) -> bool { !(!((src.t() && src.get(k::row).t()) && !src.get(k::row).get(k::booked_seq).nil())) }

pub fn prodOf(row: V) -> V { return js::or(js::and(row, || row.get(k::product)), || s!("salt")); }

/* THE FIRST STEP OF A TRAIL IS THE ROW AS BOOKED, READ WITH THE ROW'S OWN RULER. txPaid and
   txDeliv read cash, settledRM, deliveredQty and settledKg and know nothing of a lot: on a lot
   paid in full with 12.5 unit received they read 0 and 0 unit, so its first Correction would
   open its trail with "as booked: nothing paid, nothing received". One helper, and the desk's
   ovSeed is its mirror. */
pub fn seedStep(row: V, dir: V) -> V {
    return js::objects::lit(&[k::date, k::kind, k::cash, k::kg, k::note], &[row.get(k::date), s!("Fulfilment"), if dir.is(s!("BUY")) { V::num(position::poCash(row)) } else { position::txPaid(row) }, if dir.is(s!("BUY")) { position::poRecvUnits(row) } else { position::txDeliv(row) }, js::cat(&[s!("as booked"), if row.get(k::date).t() { EMPTY } else { s!(", pending and undated") }])]);
}

pub fn applyAmend(row: V, pay: V, dir: V, note: V) {
    let _r = js::Region::new();
    /* A CORRECTION REWRITES WHAT THE ROW SAYS, and nothing else. It moves no cash and no stock,
         so cash, deliveredQty, receivedQty and the shelf are untouched by design: those move by
         fulfilment, and letting an editor set them directly would put two writers on one figure.

         WHAT IT DOES WRITE, besides the field, is a line in the trail saying what the value was
         before. The rate is the record: a row whose price changed without saying so is worse than
         no row at all, so every correction leaves its old value readable in `mod`. */
    /* A CORRECTION REWRITES WHAT THE ROW SAYS, and that is EVERY attribute a
         person states: what was traded, who it books to, when, what has actually moved, what was
         settled other than in cash, and the row's own flags. It still writes nothing the desk
         computes: rid is identity, amend and mod are the trail, rev/ref/refKg follow from the
         attribution, and a purchase's status is recomputed from cash against total below.

         WHAT IT ALWAYS WRITES, besides the fields, is a line saying what each was before. The rate
         is the record: a row whose price or party changed without saying so is worse than no row,
         so every correction leaves its old values readable in `mod`. */
    if pay.get(k::kind).is(s!("Correction")) {
        /* the SHELF follows a corrected deliveredQty or receivedQty through plan()'s moves; this applier
               still writes only the row. */
        /* CAPTURE THE PAYMENT BEFORE ANY FIELD IS WRITTEN. poCash reads status:"paid" as
               meaning the row's TOTAL, so calling it after a total correction returns the NEW total as
               the amount paid, and a 10 price fix would read as 10 already paid. Read once, at
               the top, off the row as it arrived. */
        let paidBefore: f64 = position::poCash(row);
        let f: V = js::or(pay.get(k::fields), || js::objects::new(0));
        /* and the WRITER refuses too, rather than trusting the plan above to have looked. A
               correction reaching applyAmend by any other road -- a hand-written _to_fold.json, the
               differential test, a future caller -- got no check at all before this line. */
        let faults: V = position::correctionFaults(row, f, V::bool(!dir.is(s!("BUY"))));
        if js::t(js::arrays::length(faults)) { js::host::throw(js::nth(faults, 0.0)); }
        /* plan 4: AN UNDO IS CHECKED AGAIN BY THE WRITER, on the row as it arrives: the newest move still, and the figures undoing it sets */
        let undo: V = if !pay.get(k::undo).nil() { position::undoOf(row, pay.get(k::undo)) } else { NULL };
        if undo.t() && undo.get(k::fault).t() { js::host::throw(js::cat(&[s!("the undo was refused: "), undo.get(k::fault)])); }
        if undo.t() && !(position::undoSame(undo.get(k::fields), f)) { js::host::throw(s!("the undo was refused: it does not set what undoing that move sets")); }
        /* a take-back names the row it was measured on, checked on the row as it arrives */
        let ex: V = expect::expectFault(row, pay.get(k::expect));
        if ex.t() { js::host::throw(js::cat(&[s!("the take-back was refused: "), ex])); }
        let partyKey: V = if dir.is(s!("BUY")) { s!("supplier") } else { s!("customer") };
        let attr: V = position::attributionOf(row, partyKey);
        let buyerNow: V = if attr.get(k::stream).is(s!("R2")) { js::or(attr.get(k::downstream), || NULL) } else { js::or(js::at(row, partyKey), || NULL) };
        let before: V = js::objects::merge(&[row, js::objects::lit(&[k::product, k::party, k::assoc, k::stream, k::downstream], &[js::or(row.get(k::product), || s!("salt")), buyerNow, attr.get(k::assoc), attr.get(k::stream), attr.get(k::downstream)])]);
        let asked = move |k: V| -> bool { js::objects::has(f, js::key_of(k)) && !js::at(f, k).is_undef() };
        /* `said` IS BUILT AT THE FOOT OF THIS BLOCK, FROM WHAT WAS WRITTEN, NOT FROM WHAT WAS
               ASKED. Built from Object.keys(f) while the writes walk CORRECTABLE, the two lists need
               not agree, and a correction naming `customer` would write nothing and claim a re-key
               anyway. The fold REFUSES an unknown field, and building the claim from the write makes
               the whole class impossible, because a field nothing wrote cannot be claimed.
               Reasons carry the one thing a diff cannot know: WHY a value the editor did not name
               moved. */
        let reasons: V = js::objects::new(0);
        let mut keptCash: bool = false;
        /* THE PLAIN FIELDS: set, or delete when cleared. Everything numeric, dated or textual goes
               through here, so adding a field to the drafter's table is all it takes to make it
               editable end to end. */
        let PLAIN: V = js::arrays::concat(js::arrays::new(0), &[position::CORRECT_NUM_POS(), position::CORRECT_NUM_NN(), position::CORRECT_DATE(), position::CORRECT_TEXT()]);
        'c1: for k in js::arrays::Iter::of(PLAIN) {
            if !asked(k) { continue 'c1; }
            if js::at(f, k).is_null() { js::drop_key(row, js::key_of(k)); } else { js::put(row, k, js::at(f, k)); }
        }
        /* THE COST FOLLOWS THE QUANTITY. `cost` is the order's absolute cost and a
               Modification rescales it; a Correction of qty wrote the quantity and left the cost, so 1 unit
               to 2 halved the unit cost and the margin read 78% for 56%. Scaled unless the correction set
               the cost itself. */
        if (((asked(s!("qty")) && !(asked(s!("cost")))) && !before.get(k::cost).nil()) && (before.get(k::qty).n() > 0.0)) && (row.get(k::qty).n() > 0.0) {
            js::objects::set(row, k::cost, V::num(js::fix((before.get(k::cost).n() / before.get(k::qty).n()) * row.get(k::qty).n(), 2)));
            js::objects::set(reasons, k::cost, s!("the order's cost follows its quantity"));
        }
        /* A FALSE FLAG IS AN ABSENT FLAG on this book. Every row that is not cancelled simply has
               no `cancelled` key, and writing cancelled:false would make the corrected row the only
               one shaped differently from its peers, which is the same reason product:"salt" is
               deleted rather than written. */
        'c2: for k in js::arrays::Iter::of(position::CORRECT_BOOL()) {
            if !asked(k) { continue 'c2; }
            if js::at(f, k) == TRUE { js::put(row, k, TRUE); } else { js::drop_key(row, js::key_of(k)); }
        }
        /* a lot revived from a default loses the date of the default with it */
        if asked(s!("defaulted")) && (f.get(k::defaulted) != TRUE) { js::drop_key(row, k::defaultedOn); }
        /* A ROW WITH AN AGREED FIGURE IS PRICED BY DEFINITION. Same behaviour as a Modification,
               which has cleared the flag; a correction that sets the total should not need
               a second tap to say so, and the trail records that it happened. */
        if ((!(asked(s!("unpriced"))) && asked(s!("total"))) && (f.get(k::total).n() > 0.005)) && row.get(k::unpriced).t() {
            js::drop_key(row, k::unpriced);
            js::objects::set(reasons, k::unpriced, s!("a real total was set"));
        }
        /* THE RECEIPT GUARD, on the correction road too. poRecvUnits reads an ABSENT receivedQty as
               fully received, which is how every settled historical lot is stored. So clearing
               `pending` alone would walk the whole lot into stock and the cost basis the moment a
               deposit is recorded; the receipt has to be stated explicitly: nothing has arrived, the
               lot is on order. ovAmend's fulfilment path does exactly this, for exactly this reason. */
        if ((dir.is(s!("BUY")) && asked(s!("pending"))) && (f.get(k::pending) != TRUE)) && row.get(k::receivedQty).nil() {
            js::objects::set(row, k::receivedQty, V::num(0.0));
            js::objects::set(row, k::inTransit, TRUE);
            js::objects::set(reasons, k::receivedQty, s!("the lot is on order and nothing has arrived"));
            js::objects::set(reasons, k::inTransit, s!("the lot is on order and nothing has arrived"));
        }
        if asked(s!("product")) { if f.get(k::product).is(s!("salt")) { js::drop_key(row, k::product); } else { js::objects::set(row, k::product, f.get(k::product)); } }
        /* THE ONE-OFF MARK, beside the fields and never among them (no correction form sets it): an amendment of an agreed
               order outside the price band carries the mark with his reason, and one that brings a marked row back inside the band carries null. A
               sale's alone, and only in the shape the tap makes; the writer refuses any other, as it refuses a fault. */
        if !dir.is(s!("BUY")) && !pay.get(k::oneOff).is_undef() {
            if pay.get(k::oneOff).is_null() { js::drop_key(row, k::oneOff); } else if !(oneoff::markOk(pay.get(k::oneOff))) { js::host::throw(s!("the one-off mark on this correction is not one the desk makes")); } else {
                js::objects::set(row, k::oneOff, js::objects::lit(&[k::why, k::side, k::by], &[pay.get(k::oneOff).get(k::why), pay.get(k::oneOff).get(k::side), pay.get(k::oneOff).get(k::by)]));
            }
        }
        /* THEN THE ATTRIBUTION, once, from the three fields read together. A per-field write would
               see them half-applied and book the row to a code that was only ever half-chosen. */
        let wantAssoc: V = if asked(s!("assoc")) { f.get(k::assoc) } else { attr.get(k::assoc) };
        let wantStream: V = if asked(s!("stream")) { f.get(k::stream) } else { attr.get(k::stream) };
        let mut wantBuyer: V = if asked(s!("party")) { f.get(k::party) } else { buyerNow };
        if asked(s!("downstream")) && !f.get(k::downstream).is_null() { wantBuyer = f.get(k::downstream); }
        js::drop_key(row, k::rev);
        js::drop_key(row, k::r#ref);
        js::drop_key(row, k::refKg);
        js::drop_key(row, k::downstream);
        if wantAssoc.t() && wantStream.is(s!("R3")) {
            js::put(row, partyKey, wantBuyer);
            js::objects::set(row, k::r#ref, wantAssoc);
            js::objects::set(row, k::refKg, row.get(k::qty));
        } else if wantAssoc.t() {
            /* into the associate's bucket, the one writer the drafter and the desk read too; a
                     named buyer is noted, and the bucket itself is never kept as a buyer */
            position::bookR2(row, partyKey, wantAssoc, wantBuyer);
        } else {
            /* CLEARING AN R2 PUTS THE BUYER BACK, or the row stays booked to the associate with
                     nothing left saying who actually bought it. With no buyer named, a row leaving a
                     bucket goes to the associate who owns it, never to the bucket as a buyer in its own right. */
            js::put(row, partyKey, js::or(wantBuyer, || position::ownerCode(js::at(row, partyKey))));
        }
        /* A PURCHASE'S status IS DERIVED, so it is recomputed rather than offered. ovAmend does
               exactly this after a payment, and a corrected cash or total has to leave the same answer. */
        /* ONLY WHEN A FIGURE IT DERIVES FROM WAS SET. An old lot stores its payment as
               status:"paid" with no cash field at all, so an unconditional recompute read paid as
               zero and flipped the lot to unpaid on ANY correction, a date fix included. Touch the
               status only when cash or total moved, and read what was asked rather than a raw field
               that is legitimately absent. */
        if dir.is(s!("BUY")) && (asked(s!("cash")) || asked(s!("total"))) {
            /* was a raw read, so a lot stored status:"paid" with no cash field read as nothing
                     paid and a price correction alone rewrote it to unpaid, inventing a payable for money
                     already handed over. Five lots on the book are stored that way, 5,450 of them. */
            let paid: f64 = if asked(s!("cash")) { if !row.get(k::cash).nil() { row.get(k::cash).n() } else { 0.0 } } else { paidBefore };
            let status: V = if paid >= (js::n_or0(row.get(k::total)) - 0.009) { s!("paid") } else { if paid <= 0.009 { s!("unpaid") } else { s!("partial") } };
            /* a lot stored paid
                     with NO cash figure reads its total as paid, so once the total moved it read the new total, or nothing once it went partial. What it held
                     paid is written as its cash, said in the trail but kept out of `was`, so an undo restores the total and the lot still reads paid. A lot
                     with its cash written holds that figure already, so nothing moves on it. */
            if (!(asked(s!("cash"))) && (paidBefore > 0.009)) && (js::abs(js::or0(row.get(k::total).n()) - js::or0(before.get(k::total).n())) > 0.004) {
                js::objects::set(row, k::cash, V::num(r2(paidBefore)));
                keptCash = true;
                js::objects::set(reasons, k::cash, s!("what was paid is kept as the price moves"));
            }
            js::objects::set(row, k::status, status);
        }
        /* NOW READ THE ROW BACK AND SAY WHAT ACTUALLY MOVED. attributionOf is the same function the
               desk, the payload and the fold all use to answer who a row books to, so the three stated
               attribution fields are compared the way they are READ rather than the way they were
               stored, which is the only comparison that can be trusted after the R2/R3 rewrite above. */
        let attrNow: V = position::attributionOf(row, partyKey);
        let after: V = js::objects::merge(&[row, js::objects::lit(&[k::product, k::party, k::assoc, k::stream, k::downstream], &[js::or(row.get(k::product), || s!("salt")), if attrNow.get(k::stream).is(s!("R2")) { js::or(attrNow.get(k::downstream), || NULL) } else { js::or(js::at(row, partyKey), || NULL) }, attrNow.get(k::assoc), attrNow.get(k::stream), attrNow.get(k::downstream)])]);
        let said: V = js::arrays::new(0);
        let was: V = js::objects::new(0);
        'c3: for k in js::arrays::Iter::of(position::CORRECTABLE()) {
            let was0: V = if js::at(before, k).is_undef() { NULL } else { js::at(before, k) };
            let now: V = if js::at(after, k).is_undef() { NULL } else { js::at(after, k) };
            if js::same(js::json::stringify(was0), js::json::stringify(now)) { continue 'c3; }
            let why: V = if js::at(reasons, k).t() { js::cat(&[s!(", "), js::at(reasons, k)]) } else { EMPTY };
            js::arrays::push_to(said, js::cat(&[k, s!(" "), if was0.nil() { s!("(unset)") } else { was0 }, s!(" to "), if now.nil() { s!("(cleared)") } else { now }, why]));
            if !(k.is(s!("cash")) && keptCash) { js::put(was, k, was0); }
        }
        if undo.t() && !(js::t(js::arrays::length(said))) { js::host::throw(s!("the undo was refused: the row already says what undoing that move sets")); }
        if js::t(js::arrays::length(said)) {
            let line: V = js::cat(&[s!("corrected"), if pay.get(k::date).t() { js::cat(&[s!(" on "), pay.get(k::date)]) } else { EMPTY }, s!(": "), js::arrays::join(said, s!("; "))]);
            js::objects::set(row, k::r#mod, if row.get(k::r#mod).t() { js::cat(&[row.get(k::r#mod), s!(", then "), line]) } else { line });
            if !(row.get(k::amend).t()) || !(row.get(k::amend).get(k::length).t()) {
                /* the undated suffix its two sibling seedings carry, and the desk's: a correction on an
                           undated row must seed a step that says the row is pending.
                           SEEDED FROM THE ROW AS IT ARRIVED (`before`), since the step says "as booked" and the
                           fields above are already written: a first handover folded as a Correction would seed its own units at the
                           booking date, and with the units on the Correction's step too they would count twice. */
                js::objects::set(row, k::amend, js::arrays::of(&[seedStep(before, dir)]));
            }
            /* His instruction that overdue counts from the handover: A CORRECTION THAT RESTATES WHAT MOVED
                     CARRIES THE UNITS IT MOVED on its step, the difference the shelf is rolled by, so the day each stage of a
                     site handover went survives on the row: deliveredOn is the last handover's, overwritten at every stage, and
                     the engine's txUnpaidSince walks the steps to date the goods still unpaid. A step moving nothing says 0. The
                     units are the engine's reading, never the raw field: a lot with no receivedQty has received the lot. */
            let units: V = if dir.is(s!("BUY")) { js::funcs::new(Box::new(move |a: &[V]| -> V { position::poRecvUnits(js::arg(a, 0)) })) } else { js::funcs::new(Box::new(move |a: &[V]| -> V { position::txPhys(js::arg(a, 0)) })) };
            let moved: f64 = js::fix(js::funcs::call(units, &[after]).n() - js::funcs::call(units, &[before]).n(), 3);
            /* plan 4: AND IT SAYS WHAT IT REPLACED (`was`), so the change can be undone from its own record. An undo's step names
                     the step it undoes and moves nothing on the walk (its units are the step's it undoes, now passed over), and that step is marked undone. */
            let step: V = js::objects::lit(&[k::date, k::kind, k::cash, k::kg, k::note, k::was], &[js::or(pay.get(k::date), || NULL), s!("Correction"), V::num(0.0), if undo.t() { V::num(0.0) } else { if js::abs(moved) > 0.0009 { V::num(moved) } else { V::num(0.0) } }, js::or(note, || line), was]);
            /* and the one-off mark it replaced or took off, so an undo of this step can put it back with the figures (engine/stages.mjs restateTap) */
            if (!dir.is(s!("BUY")) && !pay.get(k::oneOff).is_undef()) && before.get(k::oneOff).t() { js::objects::set(step, k::oneOffWas, before.get(k::oneOff)); }
            if undo.t() {
                js::objects::set(step, k::undoes, undo.get(k::i));
                /* what the undo took back, by the engine's readings, which the site order follows (src/orders.js tellSite) */
                let tookCash: f64 = js::fix(position::txPaid(before).n() - position::txPaid(after).n(), 2);
                let tookUnits: f64 = js::fix(position::txPhys(before).n() - position::txPhys(after).n(), 4);
                if !dir.is(s!("BUY")) && ((tookCash > 0.004) || (tookUnits > 0.0004)) {
                    js::objects::set(step, k::took, js::objects::merge(&[if tookCash > 0.004 { js::objects::lit(&[k::cash], &[V::num(tookCash)]) } else { js::objects::new(0) }, if tookUnits > 0.0004 { js::objects::lit(&[k::units], &[V::num(tookUnits)]) } else { js::objects::new(0) }]));
                }
            }
            js::objects::set(row, k::amend, js::arrays::concat(row.get(k::amend), &[js::arrays::of(&[step])]));
            if undo.t() {
                js::put(row.get(k::amend), undo.get(k::i), js::objects::merge(&[js::at(row.get(k::amend), undo.get(k::i)), js::objects::lit(&[k::undone], &[js::or(pay.get(k::date), || TRUE)])]));
            }
        }
        if note.t() && !(asked(s!("note"))) { js::objects::set(row, k::note, js::cat(&[note, s!(" "), js::or(row.get(k::note), || EMPTY)])); }
        return;
    }
    if pay.get(k::kind).is(s!("Modification")) {
        let wasQty: V = row.get(k::qty);
        let wasTotal: V = row.get(k::total);
        /* CAPTURE THE PAYMENT BEFORE ANY FIELD IS WRITTEN. poCash reads status:"paid" as
               meaning the row's TOTAL, so calling it after a total correction returns the NEW total as
               the amount paid, and a 10 price fix would read as 10 already paid. Read once, at
               the top, off the row as it arrived. */
        let paidBefore: f64 = position::poCash(row);
        let modLine: V = js::cat(&[s!("restated"), if pay.get(k::date).t() { js::cat(&[s!(" on "), pay.get(k::date)]) } else { EMPTY }, s!(" from "), wasQty, s!(" unit / "), wasTotal, s!(" to "), pay.get(k::newQty), s!(" unit / "), pay.get(k::newTotal)]);
        js::objects::set(row, k::r#mod, if row.get(k::r#mod).t() { js::cat(&[row.get(k::r#mod), s!(", then "), modLine]) } else { modLine });
        if dir.is(s!("BUY")) {
            /* A LOT KEEPS A TRAIL. This branch and the movement branch below returned before the seed
                     and the step, so a lot restated or fulfilled through the fold carried no trail at all, the one
                     lot with a step (p016) had it written by hand, and the Ledger had nothing to draw. The same
                     seed and the same step the SELL tail writes, in the same order: before the figures move. */
            if !(row.get(k::amend).t()) || !(row.get(k::amend).get(k::length).t()) { js::objects::set(row, k::amend, js::arrays::of(&[seedStep(row, dir)])); }
            {
                let step: V = js::objects::lit(&[k::date, k::kind, k::cash, k::kg], &[pay.get(k::date), s!("Modification"), V::num(0.0), V::num(0.0)]);
                if note.t() { js::objects::set(step, k::note, note); }
                js::objects::set(row, k::amend, js::arrays::concat(row.get(k::amend), &[js::arrays::of(&[step])]));
            }
            js::objects::set(row, k::qty, pay.get(k::newQty));
            js::objects::set(row, k::total, pay.get(k::newTotal));
            let paid: f64 = paidBefore;
            js::objects::set(row, k::status, if paid >= (row.get(k::total).n() - 0.009) { s!("paid") } else { if paid <= 0.009 { s!("unpaid") } else { s!("partial") } });
            /* as a Correction does (above), a lot with no cash figure keeps what it paid as its cash */
            if (row.get(k::cash).nil() && (paid > 0.009)) && (js::abs(js::or0(row.get(k::total).n()) - js::or0(wasTotal.n())) > 0.004) {
                js::objects::set(row, k::cash, V::num(r2(paid)));
                js::objects::set(row, k::r#mod, js::cat(&[row.get(k::r#mod), js::cat(&[s!("; cash (unset) to "), row.get(k::cash), s!(", what was paid is kept as the price moves")])]));
            }
            if note.t() { js::objects::set(row, k::note, js::cat(&[note, s!(" "), js::or(row.get(k::note), || EMPTY)])); }
            return;
        }
        /* SELL: qty and total are REPLACED, not added to, which is what "restate" means and what
               tells this apart from a Fulfilment. Nothing moves, so cash/deliveredQty are untouched. */
        if !(row.get(k::amend).t()) || !(row.get(k::amend).get(k::length).t()) { js::objects::set(row, k::amend, js::arrays::of(&[seedStep(row, dir)])); }
        let step: V = js::objects::lit(&[k::date, k::kind, k::cash, k::kg], &[pay.get(k::date), s!("Modification"), V::num(0.0), V::num(0.0)]);
        if note.t() { js::objects::set(step, k::note, note); }
        js::objects::set(row, k::amend, js::arrays::concat(row.get(k::amend), &[js::arrays::of(&[step])]));
        /* the order's cost is absolute and follows its quantity, so the unit cost it was costed at is kept. */
        if !row.get(k::cost).nil() && (row.get(k::qty).n() > 0.0) { js::objects::set(row, k::cost, V::num(js::fix(position::txUnitCost(row, UNDEF).n() * pay.get(k::newQty).n(), 2))); }
        js::objects::set(row, k::qty, pay.get(k::newQty));
        js::objects::set(row, k::total, pay.get(k::newTotal));
        if row.get(k::unpriced).t() && (pay.get(k::newTotal).n() > 0.0) { js::drop_key(row, k::unpriced); }
        return;
    }
    /* THE GATE MUST MEASURE THE ORDER OF THE BATCH, NOT ONLY THE ROW. Cancelling a row that
         has moved nothing is legitimate and passes; recording a movement on a row that is ALREADY
         cancelled is the same contradiction from the other side. Without this, two approved
         items against one row are each faultless alone and the outcome turns on which id sorts
         first: cancel-then-fulfil leaves {cancelled:true, cash:10, deliveredQty:1} with a unit off
         the shelf carrying neither revenue nor cost, while fulfil-then-cancel throws. Both orders
         refuse. A Correction, a Modification and a repeat
         Cancellation are still allowed on a cancelled row, because restating the record of one is not
         the same as moving goods against it. */
    if row.get(k::cancelled).t() && ((js::or0(pay.get(k::cash).n()) > 0.009) || (js::or0(pay.get(k::kg).n()) > 0.009)) {
        js::host::throw(js::cat(&[s!("this row is already cancelled, so "), if js::or0(pay.get(k::cash).n()) > 0.009 { js::cat(&[V::num(pay.get(k::cash).n()), s!(" ")]) } else { EMPTY }, if js::or0(pay.get(k::kg).n()) > 0.009 { js::cat(&[V::num(pay.get(k::kg).n()), s!(" unit ")]) } else { EMPTY }, s!("cannot be recorded against it: revive it by Correction first, or record the movement on the row that actually carries it")]));
    }
    /* a defaulted lot takes no money and no units, as a cancelled row takes none. */
    if row.get(k::defaulted).t() && ((js::or0(pay.get(k::cash).n()) > 0.009) || (js::or0(pay.get(k::kg).n()) > 0.009)) {
        js::host::throw(s!("this lot is already a supplier default, so it cannot take a payment or a receipt: restate it by Correction first if it was marked in error"));
    }
    /* the writer refuses it too, before it touches the row, rather than trusting plan() to have looked
         : a payment measured before other money reached the row, which would take it past what it owes */
    {
        let pf: V = position::payFault(row, pay.get(k::cash).n(), V::bool(!dir.is(s!("BUY"))), pay.get(k::drafted));
        if pf.t() { js::host::throw(pf); }
    }
    if dir.is(s!("BUY")) {
        /* A LOT THAT HAS ARRIVED CANNOT HAVE BEEN DEFAULTED ON. The flag means the supplier
             took the money and sent nothing, and poRecvUnits short-circuits on it, so setting it on a
             landed lot does not merely mislabel the row: it ERASES the goods. Defaulting p001 took its
             received quantity from 12.5 to 0, walking stock that is physically on the shelf out of the
             book. Seventeen lots were offerable. */
        if pay.get(k::kind).is(s!("Default")) {
            let arrived: V = position::poRecvUnits(row);
            if arrived.n() > 0.009 {
                js::host::throw(js::cat(&[s!("this lot has received "), arrived, s!(" unit, so it cannot be recorded as a supplier default: a default means nothing arrived. Restate the quantity by Modification for what did arrive, then default the remainder")]));
            }
            /* a default is dated and leaves its step in the lot's trail, as a cancellation does. */
            if !(row.get(k::amend).t()) || !(row.get(k::amend).get(k::length).t()) { js::objects::set(row, k::amend, js::arrays::of(&[seedStep(row, dir)])); }
            {
                let step: V = js::objects::lit(&[k::date, k::kind, k::cash, k::kg], &[pay.get(k::date), s!("Default"), V::num(0.0), V::num(0.0)]);
                if note.t() { js::objects::set(step, k::note, note); }
                js::objects::set(row, k::amend, js::arrays::concat(row.get(k::amend), &[js::arrays::of(&[step])]));
            }
            js::objects::set(row, k::defaulted, TRUE);
            if pay.get(k::date).t() { js::objects::set(row, k::defaultedOn, pay.get(k::date)); }
            js::drop_key(row, k::receivedOn);
            js::drop_key(row, k::pending);
            return;
        }
        /* this branch RETURNED before the Cancellation handler below, so
               cancelling a lot set nothing, fell through to the status recompute, and rewrote a lot stored
               status:"paid" to unpaid. One right-click and an approval, and the chip, the panel, the draft
               reasoning, plan(), apply() and the desk overlay all reported success. */
        /* the seed and the step, before anything moves; see the Modification branch. */
        if !(row.get(k::amend).t()) || !(row.get(k::amend).get(k::length).t()) { js::objects::set(row, k::amend, js::arrays::of(&[seedStep(row, dir)])); }
        {
            let step: V = js::objects::lit(&[k::date, k::kind, k::cash, k::kg], &[pay.get(k::date), pay.get(k::kind), V::num(js::or0(pay.get(k::cash).n())), V::num(js::or0(pay.get(k::kg).n()))]);
            if note.t() { js::objects::set(step, k::note, note); }
            js::objects::set(row, k::amend, js::arrays::concat(row.get(k::amend), &[js::arrays::of(&[step])]));
        }
        if pay.get(k::kind).is(s!("Cancellation")) {
            let movedB: V = position::poRecvUnits(row);
            if movedB.n() > 0.009 {
                js::host::throw(js::cat(&[s!("cancelling this lot would leave it carrying "), movedB, s!(" unit already received, which contradicts itself: restate qty by Modification for what arrived, then cancel the remainder")]));
            }
            js::objects::set(row, k::cancelled, TRUE);
            if pay.get(k::date).t() { js::objects::set(row, k::cancelledOn, pay.get(k::date)); }
            return;
        }
        let wasPending: bool = !(!(row.get(k::pending).t()));
        let wasPaid: bool = row.get(k::status).is(s!("paid"));
        if (js::or0(pay.get(k::cash).n()) > 0.009) || (js::or0(pay.get(k::kg).n()) > 0.009) {
            js::drop_key(row, k::pending);
            if wasPending && row.get(k::receivedQty).nil() {
                js::objects::set(row, k::receivedQty, V::num(0.0));
                js::objects::set(row, k::inTransit, TRUE);
            }
        }
        if js::or0(pay.get(k::cash).n()) > 0.009 {
            let before: V = if wasPending { V::num(0.0) } else { if !row.get(k::cash).nil() { row.get(k::cash) } else { if row.get(k::status).is(s!("paid")) { row.get(k::total) } else { V::num(0.0) } } };
            js::objects::set(row, k::cash, V::num(js::fix(js::figure(js::add(before, V::num(pay.get(k::cash).n())), k::toFixed), 2)));
        }
        if js::or0(pay.get(k::kg).n()) > 0.009 {
            js::objects::set(row, k::receivedOn, pay.get(k::date));
            let had: V = if !row.get(k::receivedQty).nil() { row.get(k::receivedQty) } else { if wasPending || row.get(k::inTransit).t() { V::num(0.0) } else { row.get(k::qty) } };
            js::objects::set(row, k::receivedQty, V::num(js::max(0.0, js::min(js::add(had, V::num(js::or0(pay.get(k::kg).n()))).n(), row.get(k::qty).n()))));
            if row.get(k::receivedQty).n() >= (row.get(k::qty).n() - 0.0001) { js::drop_key(row, k::inTransit); } else { js::objects::set(row, k::inTransit, TRUE); }
        }
        /* the accumulator nine lines above honours status:"paid" as meaning the total, and this
               did not, so ANY unit-only fulfilment on a settled lot rewrote it to unpaid and invented
               supplier bills that had been settled. One convention, read by both. */
        let paid: f64 = position::poCash(row);
        js::objects::set(row, k::status, if paid >= (row.get(k::total).n() - 0.009) { s!("paid") } else { if paid <= 0.009 { s!("unpaid") } else { s!("partial") } });
        if !(row.get(k::date).t()) { js::objects::set(row, k::date, pay.get(k::date)); }
        /* the payment that makes a lot paid in full is its paid day, over a day it kept from before its
               price was raised; a lot already paid keeps its day, and a lot whose raise is corrected back keeps the day it was paid */
        if (row.get(k::status).is(s!("paid")) && (js::or0(pay.get(k::cash).n()) > 0.009)) && (!(row.get(k::paidOn).t()) || !wasPaid) { js::objects::set(row, k::paidOn, pay.get(k::date)); }
        return;
    }
    if !(row.get(k::amend).t()) || !(row.get(k::amend).get(k::length).t()) { js::objects::set(row, k::amend, js::arrays::of(&[seedStep(row, dir)])); }
    let step: V = js::objects::lit(&[k::date, k::kind, k::cash, k::kg], &[pay.get(k::date), pay.get(k::kind), V::num(js::or0(pay.get(k::cash).n())), V::num(js::or0(pay.get(k::kg).n()))]);
    /* a movement carries the cost of what it moved,, from the row's own unit cost. A row
         the shelf costs below (it.target.cost filled from stockCost) has its cost by the time this runs. */
    if ((js::or0(pay.get(k::kg).n()) > 0.0001) && !row.get(k::cost).nil()) && (row.get(k::qty).n() > 0.0) { js::objects::set(step, k::cost, V::num(js::fix(position::txUnitCost(row, UNDEF).n() * pay.get(k::kg).n(), 2))); }
    if note.t() { js::objects::set(step, k::note, note); }
    js::objects::set(row, k::amend, js::arrays::concat(row.get(k::amend), &[js::arrays::of(&[step])]));
    /* this branch sets cancelled, so it must look at what has moved itself: an open row with a
         unit handed over, reachable on the normal approved road, would otherwise leave the unit off
         the shelf carrying neither revenue nor cost, with the money still chased. The fold is
         all or nothing by contract, so a contradictory row stops the batch rather than landing. */
    if pay.get(k::kind).is(s!("Cancellation")) {
        /* A SALE IS NOT MEASURED WITH THE LOT'S RULER. poRecvUnits
               falls through to "received in full" when receivedQty is absent, which is TRUE of a lot and
               true of EVERY SALE EVER WRITTEN, because a sale has no receivedQty at all, so it would refuse
               every sale cancellation, on the only road into one. The direction picks the ruler, as
               the walk itself does at position.mjs:195. */
        let moved: V = if dir.is(s!("BUY")) { position::poRecvUnits(row) } else { V::num(js::max(js::or0(row.get(k::deliveredQty).n()), position::txEffDeliv(row).n())) };
        if moved.n() > 0.009 {
            js::host::throw(js::cat(&[s!("cancelling this row would leave it carrying "), moved, s!(" unit already moved, which contradicts itself: restate qty by Modification for what moved, then cancel the remainder")]));
        }
        /* THE DATE IS STAMPED ON THE ROW AS WELL AS IN THE TRAIL. A row cancelled by a
               Correction carries cancelledOn and no Cancellation step; one cancelled here carried the step
               and no field, so the desk's "Cancelled on" cell and the refund's `since` read the field on
               three cancelled rows and nothing on four. Both kinds now carry both. */
        js::objects::set(row, k::cancelled, TRUE);
        if pay.get(k::date).t() { js::objects::set(row, k::cancelledOn, pay.get(k::date)); }
        return;
    }
    js::objects::set(row, k::cash, V::num(js::fix(js::figure(js::add(js::or(row.get(k::cash), || V::num(0.0)), V::num(js::or0(pay.get(k::cash).n()))), k::toFixed), 2)));
    js::objects::set(row, k::deliveredQty, V::num(js::fix(js::figure(js::add(js::or(row.get(k::deliveredQty), || V::num(0.0)), V::num(js::or0(pay.get(k::kg).n()))), k::toFixed), 2)));
    /* and the word for how the goods went, where the step says (a sale's handed over and paid, which the plan above carried; a lot returned above) */
    if (js::or0(pay.get(k::kg).n()) > 0.009) && js::arrays::includes(position::HANDOVER(), pay.get(k::handover)) { js::objects::set(row, k::handover, pay.get(k::handover)); }
    /* the dates the phone and the ledger read: the first movement dates an undated order, and a
         step that completes delivery or payment stamps the day it did */
    if !(row.get(k::date).t()) { js::objects::set(row, k::date, pay.get(k::date)); }
    if ((js::or0(pay.get(k::kg).n()) > 0.009) && (row.get(k::qty).n() > 0.0)) && (row.get(k::deliveredQty).n() >= (row.get(k::qty).n() - 0.0001)) { js::objects::set(row, k::deliveredOn, pay.get(k::date)); }
    if ((js::or0(pay.get(k::cash).n()) > 0.009) && (row.get(k::total).n() > 0.0)) && (row.get(k::cash).n() >= (position::txOwed(row) - 0.009)) { js::objects::set(row, k::paidOn, pay.get(k::date)); }
}

/* a held figure as words, so a refusal or a plan line never reads [object Object]: a % lift on the Set Price, or what was sent */
pub fn sayLift(v: V) -> V {
    if v.nil() { s!("not set") } else { if v.is_num() { if v.n() < 0.0 { js::cat(&[V::num(js::fix((-v.n()) * 100.0, 2)), s!("% off")]) } else { js::cat(&[V::num(js::fix(v.n() * 100.0, 2)), s!("% lift")]) } } else { if js::is_object(v) { js::json::stringify(v) } else { v.text() } } }
}

static mut STATEMENT_KINDS__: V = UNDEF;
pub fn STATEMENT_KINDS() -> V { unsafe { STATEMENT_KINDS__ } }

/* A SUPPLIER GETS A COUNTER ACCOUNT TOO, so Order for them
   reaches it and a sale to an S code is placed the way every sale is. Only the account: a supplier takes no starting % (STATEMENT_KINDS above
   still decides that), and its statement shows only what it bought. */
static mut ACCOUNT_KINDS__: V = UNDEF;
pub fn ACCOUNT_KINDS() -> V { unsafe { ACCOUNT_KINDS__ } }

pub fn describe(item: V) -> V { js::tidy(|| -> V {
    let r: V = js::or(item.get(k::row), || js::objects::new(0));
    if item.get(k::amends).t() {
        if item.get(k::amendKind).is(s!("Modification")) {
            return js::cat(&[s!("Modification on "), item.get(k::amends), s!(": to "), js::nn(r.get(k::newQty), || s!("?")), s!(" unit / "), js::nn(r.get(k::newTotal), || s!("?"))]);
        }
        if item.get(k::amendKind).is(s!("Correction")) {
            let f: V = js::or(js::and(js::and(item.get(k::entry), || item.get(k::entry).get(k::payload)), || item.get(k::entry).get(k::payload).get(k::fields)), || js::objects::new(0));
            return js::cat(&[s!("Correction on "), item.get(k::amends), s!(": "), js::or(js::arrays::join(js::objects::keys_of(f), s!(", ")), || s!("nothing"))]);
        }
        return js::cat(&[item.get(k::amendKind), s!(" on "), item.get(k::amends), s!(": cash "), if !r.get(k::cash).nil() { r.get(k::cash) } else { s!("?") }]);
    }
    {
        let t_7 = item.get(k::collection);
        if t_7.is(s!("sales")) {
            return js::cat(&[s!("SELL "), r.get(k::customer), s!(" "), r.get(k::qty), s!(" unit "), prodOf(r), s!(" "), r.get(k::total), if r.get(k::date).t() { js::cat(&[s!(" on "), r.get(k::date)]) } else { s!(" (pending, undated)") }]);
        }
        if t_7.is(s!("purchases")) {
            return js::cat(&[s!("BUY "), r.get(k::supplier), s!(" "), r.get(k::qty), s!(" unit "), prodOf(r), s!(" "), r.get(k::total), if r.get(k::pending).t() { s!(" (pending lot)") } else { EMPTY }]);
        }
        if t_7.is(s!("count")) {
            return js::cat(&[s!("COUNT "), r.get(k::product), s!(" "), r.get(k::qty), s!(" unit on "), r.get(k::date), s!(" (book said "), r.get(k::was), s!(", difference "), r.get(k::drift), s!(")")]);
        }
        if t_7.is(s!("loss")) { return js::cat(&[s!("LOSS "), r.get(k::kg), s!(" unit "), r.get(k::product), s!(" on "), r.get(k::date), s!(": "), r.get(k::why)]); }
        if t_7.is(s!("loan")) {
            return js::cat(&[if r.get(k::direction).is(s!("in")) { s!("BORROW") } else { s!("LEND") }, s!(" "), if r.get(k::form).is(s!("cash")) { js::cat(&[r.get(k::valueRM), s!(" in cash")]) } else { js::cat(&[r.get(k::valueKg), s!(" unit "), js::or(r.get(k::product), || s!("salt"))]) }, s!(" "), if r.get(k::direction).is(s!("in")) { s!("from") } else { s!("to") }, s!(" "), r.get(k::party), s!(" on "), r.get(k::date)]);
        }
        if t_7.is(s!("repayment")) {
            return js::cat(&[if r.get(k::by).is(s!("sales")) { s!("CLEAR BY SALES") } else { s!("REPAY") }, s!(" "), if r.get(k::form).is(s!("cash")) { r.get(k::rm) } else { js::cat(&[r.get(k::kg), s!(" unit "), js::or(r.get(k::product), || s!("salt"))]) }, s!(" "), if r.get(k::direction).is(s!("in")) { s!("to") } else { s!("from") }, s!(" "), r.get(k::party), s!(" on loan "), r.get(k::loan), s!(", "), r.get(k::date), if r.get(k::settles).t() { s!(", settling it") } else { EMPTY }]);
        }
        if t_7.is(s!("lostDemand")) {
            return js::cat(&[s!("LOST SALE "), r.get(k::kg), s!(" unit "), r.get(k::product), if r.get(k::party).t() { js::cat(&[s!(" to "), r.get(k::party)]) } else { EMPTY }, s!(" on "), r.get(k::date), s!(": "), r.get(k::why)]);
        }
        if t_7.is(s!("roster")) {
            if r.get(k::partner).t() { return js::cat(&[s!("PARTNER "), r.get(k::code), s!(": pays their partner price")]); }
            return js::cat(&[if js::at(position::ADDID_APPOINTS(), r.get(k::kind)).t() { s!("APPOINT") } else { s!("REGISTER") }, s!(" "), r.get(k::code), s!(" as "), r.get(k::kind), if r.get(k::parent).t() { js::cat(&[s!(" under "), r.get(k::parent)]) } else { EMPTY }, if r.get(k::tiers).t() { js::cat(&[s!(" at "), js::arrays::join(js::arrays::map(js::objects::entries_of(r.get(k::tiers)), &|t_8: V, _: f64| -> V {
                let p: V = js::item(t_8, 0);
                let t: V = js::item(t_8, 1);
                js::cat(&[p, s!(" "), t])
            }), s!(", "))]) } else { EMPTY }]);
        }
        if t_7.is(s!("rename")) { return js::cat(&[s!("RENAME "), r.get(k::from), s!(" to "), r.get(k::to)]); }
        if t_7.is(s!("edit")) {
            if js::arrays::includes(position::CONTACT_KINDS(), r.get(k::kind)) {
                return if r.get(k::kind).is(s!("lotMark")) { js::cat(&[s!("DELIVERY MARK on "), r.get(k::lot), s!(" from "), r.get(k::party)]) } else { js::cat(&[s!("NOTE on "), r.get(k::party)]) };
            }
            return if r.get(k::kind).is(s!("refundPaid")) { js::cat(&[s!("MARK PAID the "), r.get(k::amount), s!(" refund to "), r.get(k::party), s!(" of "), r.get(k::since), s!(", returned "), r.get(k::paidOn)]) } else { js::cat(&[s!("REMOVE the "), r.get(k::amount), s!(" refund to "), r.get(k::party), s!(" of "), r.get(k::since)]) };
        }
        if t_7.is(s!("place")) { return js::cat(&[s!("PLACE "), js::arrays::join(js::objects::keys_of(js::or(r.get(k::places), || js::objects::new(0))), s!(", ")), s!(" on the map")]); }
        if t_7.is(s!("tierset")) {
            return js::cat(&[s!("THEIR % "), js::arrays::join(js::arrays::map(js::objects::entries_of(js::or(r.get(k::tiers), || js::objects::new(0))), &|t_9: V, _: f64| -> V {
                let c: V = js::item(t_9, 0);
                let t: V = js::item(t_9, 1);
                js::cat(&[c, s!(" "), js::arrays::join(js::arrays::map(js::objects::entries_of(js::or(t, || js::objects::new(0))), &|t_10: V, _: f64| -> V {
                    let p: V = js::item(t_10, 0);
                    let v: V = js::item(t_10, 1);
                    js::cat(&[p, s!(" "), sayLift(v)])
                }), s!(" "))])
            }), s!(", "))]);
        }
        if t_7.is(s!("priceset")) {
            return js::cat(&[s!("SET THE BOARD for "), r.get(k::product), if js::t(js::arrays::length(js::objects::keys_of(js::or(r.get(k::prices), || js::objects::new(0))))) { js::cat(&[s!(": "), js::arrays::join(js::arrays::map(js::objects::entries_of(r.get(k::prices)), &|t_11: V, _: f64| -> V {
                let q: V = js::item(t_11, 0);
                let p: V = js::item(t_11, 1);
                js::cat(&[q, s!(" unit at "), p])
            }), s!(", "))]) } else { EMPTY }, if js::or(r.get(k::hide), || js::arrays::new(0)).get(k::length).t() { js::cat(&[s!(", hiding "), js::arrays::join(r.get(k::hide), s!(", ")), s!(" unit")]) } else { EMPTY }]);
        }
        { return js::cat(&[item.get(k::collection), s!(": "), js::arrays::slice(js::json::stringify(r), 0.0, 80.0)]); }
    }
    UNDEF
}) }

/* ---- the plan: what each item would do, and what is refused ----------------------------- */
pub fn planBatch(book: V, staged: V, _notes: V, ctx: V) -> V { js::tidy(|| -> V {
    /* what the fold read from disk and the clock comes in through ctx: { driftBooks, pinnedInMaster(code), today, reward } */
    let TODAY: V = ctx.get(k::today);
    let pinnedInMaster: V = ctx.get(k::pinnedInMaster);
    let driftBooks = move || -> V { ctx.get(k::driftBooks) };
    /* a figure of his is a % lift on a book that has a Set Price and nothing on any other: oil, candy and rice are fixed boards */
    /* the range is the book's own (salt's band runs -1 to +1, a stated board -0.3 to +0.3), read off its rule */
    let ruleOf = move |p: V| -> V { js::or(js::at(rules::TIER_RULE(), p), || js::objects::new(0)) };
    let tierOk = move |p: V, v: V| -> bool { js::arrays::includes(driftBooks(), p) && pricing::markOk(v, ruleOf(p)) };
    let notPct = move |p: V| -> V { js::cat(&[s!(" is not a % from "), pricing::rangeSay(ruleOf(p)).get(k::plain), s!(" ("), pricing::rangeSay(ruleOf(p)).get(k::num), s!(")")]) };
    /* HIS DECISION: A SALT FIGURE SET IN THE OLD UNIT (a drift, -1 to +1) IS DROPPED, NEVER READ AS A %:
         0.3 then meant 30% of the floor, now 30% on the Set Price, and everyone starts at 0%. The batch is not refused: the customer books on the Set Price with
         no figure held, and a note says the old figure was dropped. A tierset whose only content was such a figure folds as a no-op. A clear (null) carries no figure.
         THE UNIT IS THE GATE, THE STAMP IS THE SECOND NET. The new forms send unit "pct" with every salt figure (on the row: row.unit); a figure with
         none came from a page cached from before the deploy, whose `at` is the page's own clock and can be later than the switch. The stamp still drops one
         stamped before RULES.liftSince, whatever its unit. */
    let liftAt: f64 = js::date_parse(rules::RULES().get(k::liftSince));
    let oldWhy = move |it: V, p: V, v: V| -> V {
        if !((js::arrays::includes(driftBooks(), p) && !v.is_null()) && !v.is_undef()) { NULL } else { if !(pricing::unitOk(ruleOf(p), js::and(it.get(k::row), || it.get(k::row).get(k::unit)))) { if (ruleOf(p).get(k::band).t() && it.get(k::row).t()) && it.get(k::row).get(k::unit).is(s!("pct")) { s!("on the old scale") } else { s!("without the % unit") } } else { if js::date_parse(js::or(js::and(it.get(k::entry), || it.get(k::entry).get(k::at)), || it.get(k::id))) < liftAt { js::cat(&[s!("before "), rules::RULES().get(k::liftSince)]) } else { NULL } } }
    };
    let oldLift = move |it: V, p: V, v: V| -> bool { !oldWhy(it, p, v).is_null() };
    /* a customer already on the book KEEPS the figure they hold (a note saying 0% would be untrue of anyone holding one);
         a new one (Add ID, `fresh`) starts on the Median Price */
    let oldLiftNote = move |c: V, ps: V, why: V, fresh: V| -> V {
        js::cat(&[s!("dropped the old figure: "), c, s!("'s "), js::arrays::join(ps, s!(" and ")), s!(" figure was set "), why, s!(", in the old unit (-1 to +1), so "), c, s!(" "), if fresh.t() { s!("stays on the Median Price at 0%") } else { s!("keeps the figure it held") }])
    };
    let out: V = js::objects::lit(&[k::items, k::refused, k::moves], &[js::arrays::new(0), js::arrays::new(0), js::arrays::new(0)]);
    let mut tagged: f64 = 0.0;
    let mut rows: V = js::or(js::and(staged, || staged.get(k::approved)), || js::arrays::new(0));
    let registrations: V = js::arrays::flat_map(rows, &|item: V, _: f64| -> V {
        if !item.get(k::status).is(s!("approved")) { return js::arrays::new(0); }
        let proof: V = vault_check::verifiedVaultRegistration(item, item.get(k::vaultReceipt), item.get(k::vaultOutbox));
        return if proof.t() { js::arrays::of(&[js::objects::lit(&[k::item, k::proof], &[item, proof])]) } else { js::arrays::new(0) };
    });
    let registrationIds: V = js::sets::set_of(js::arrays::map(registrations, &|registration: V, _: f64| -> V { registration.get(k::item).get(k::id) }));
    let plannedRegistrations: V = js::sets::new_set();
    let registrationsByCode: V = js::sets::new_map();
    for registration in js::arrays::Iter::of(registrations) {
        let known: V = js::or(js::sets::map_get(registrationsByCode, registration.get(k::proof).get(k::code)), || js::arrays::new(0));
        js::arrays::push_to(known, registration);
        js::sets::map_set(registrationsByCode, registration.get(k::proof).get(k::code), known);
    }
    let dependencies: V = js::sets::new_map();
    let dependencyFaults: V = js::sets::new_map();
    'c13: for item in js::arrays::Iter::of(rows) {
        if (!(js::arrays::includes(js::arrays::of(&[s!("sales"), s!("purchases")]), item.get(k::collection))) || !({ let t_14 = { let t_15 = item.get(k::entry); if t_15.nil() { UNDEF } else { t_15.get(k::payload) } }; if t_14.nil() { UNDEF } else { t_14.get(k::mode) } }).is(s!("new"))) || !({ let t_16 = item.get(k::entry); if t_16.nil() { UNDEF } else { t_16.get(k::makerRequest) } }).t() { continue 'c13; }
        let payload: V = js::or(item.get(k::entry).get(k::payload), || js::objects::new(0));
        let partyCodes: V = js::arrays::listed(js::sets::set_of(js::arrays::filter(js::arrays::of(&[payload.get(k::party), payload.get(k::assoc), payload.get(k::downstream)]), &|value: V, _: f64| -> bool { value.is_text() && !(js::arrays::includes(js::or(book.get(k::roster), || js::arrays::new(0)), value)) })));
        if !(js::t(js::arrays::length(partyCodes))) { continue 'c13; }
        let stated: V = item.get(k::entry).get(k::registrationDependencies);
        if (!stated.is_arr() || !js::is_n(stated.get(k::length), js::arrays::length(partyCodes))) || js::arrays::some(stated, &|dependency: V, _: f64| -> bool {
            ((!dependency.t() || !js::arrays::join(js::arrays::sort_text(js::objects::keys_of(dependency)), s!(",")).is(s!("code,id"))) || !dependency.get(k::code).is_text()) || !dependency.get(k::id).is_text()
        }) {
            js::sets::map_set(dependencyFaults, item.get(k::id), s!("a Counter trade names a party not on the book and has no server-verified Add ID dependency"));
            continue 'c13;
        }
        let required: V = js::arrays::new(0);
        'c17: for code in js::arrays::Iter::of(partyCodes) {
            let matching: V = js::or(js::sets::map_get(registrationsByCode, code), || js::arrays::new(0));
            let declared: V = js::arrays::filter(stated, &|dependency: V, _: f64| -> bool { js::same(dependency.get(k::code), code) });
            let registration: V = js::arrays::find(matching, &|candidate: V, _: f64| -> bool { js::same(candidate.get(k::proof).get(k::id), { let t_18 = js::nth(declared, 0.0); if t_18.nil() { UNDEF } else { t_18.get(k::id) } }) });
            if ((((js::arrays::length(declared) != 1.0) || !js::is_n(matching.get(k::length), 1.0)) || !registration.t()) || !registration.get(k::item).get(k::status).is(s!("approved"))) || !js::same(registration.get(k::item).get(k::id), registration.get(k::proof).get(k::id)) {
                js::sets::map_set(dependencyFaults, item.get(k::id), js::cat(&[code, s!(" needs one approved, receipt- and outbox-matched Add ID in this batch")]));
                break 'c17;
            }
            js::arrays::push_to(required, registration.get(k::item).get(k::id));
        }
        if !(js::sets::has(dependencyFaults, item.get(k::id))) { js::sets::map_set(dependencies, item.get(k::id), required); }
    }
    let ordered: V = js::arrays::new(0);
    let waiting: V = js::arrays::slice(rows, 0.0, f64::INFINITY);
    let applied: V = js::sets::new_set();
    'c19: while waiting.get(k::length).t() {
        js::host::turn();
        let next: f64 = js::arrays::find_index(waiting, &|item: V, _: f64| -> bool { !(js::arrays::some(js::or(js::sets::map_get(dependencies, item.get(k::id)), || js::arrays::new(0)), &|id: V, _: f64| -> bool { !js::sets::has(applied, id) })) });
        if next < 0.0 { break 'c19; }
        let t_20 = js::arrays::splice(waiting, next, 1.0, &[]);
        let item: V = js::item(t_20, 0);
        js::arrays::push_to(ordered, item);
        js::sets::add(applied, item.get(k::id));
    }
    rows = js::arrays::concat(ordered, &[waiting]);
    /* WHAT EACH ROW HAS MOVED SO FAR IN THIS BATCH, keyed on the book row, so a second amendment on one row in
         one batch is struck from where the first left it and not from the book as it stood before the batch: a handover
         in two stages inside one hour stages two corrections, and the site's running total would have rolled twice. The
         baseline is the ENGINE's reading, not the raw field: a lot stored without receivedQty is read by poRecvUnits as
         received in full, and stating that figure must move nothing. */
    let movedSoFar: V = js::sets::new_map();
    /* the rows this batch joins to a trip, as they will stand, so a trip set across several corrections holds together */
    let tripJoins: V = js::sets::new_map();
    let movedOf = move |row: V, d: V| -> V {
        if js::sets::has(movedSoFar, row) { js::sets::map_get(movedSoFar, row) } else { if d.is(s!("BUY")) { position::poRecvUnits(row) } else { V::num(js::or0(row.get(k::deliveredQty).n())) } }
    };
    /* AND THE ROW AS THE BATCH LEAVES IT, for the payment rule. Two payments in one batch, or a
         correction of the total before a payment, are measured one after the other on a copy each accepted amendment is
         applied to, so the rule reads what the row will say when this item lands, not what it said before the batch. */
    let simSoFar: V = js::sets::new_map();
    let simOf = move |row: V| -> V { if js::sets::has(simSoFar, row) { js::sets::map_get(simSoFar, row) } else { js::json::parse(js::json::stringify(row)) } };
    let reservedEntries: V = js::arrays::new(0);
    let bookedRids: V = js::sets::new_set();
    let reservationState: V = if book.get(k::REWARD).t() { book } else { { let t_21 = js::objects::copy(book, 1); js::objects::set(t_21, k::REWARD, ctx.get(k::reward)); t_21 } };
    'c22: for it in js::arrays::Iter::of(rows) {
        let entry: V = js::objects::lit(&[k::id, k::what, k::does], &[it.get(k::id), describe(it), js::arrays::new(0)]);
        let r: V = js::or(it.get(k::row), || js::objects::new(0));
        if js::sets::has(dependencyFaults, it.get(k::id)) {
            js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::sets::map_get(dependencyFaults, it.get(k::id))]));
            continue 'c22;
        }
        let failedDependency: V = js::arrays::find(js::or(js::sets::map_get(dependencies, it.get(k::id)), || js::arrays::new(0)), &|id: V, _: f64| -> bool { !js::sets::has(plannedRegistrations, id) });
        if failedDependency.t() {
            js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::cat(&[s!("the approved Add ID "), failedDependency, s!(" was refused by the native fold plan; this trade remains staged until its registration can be applied")])]));
            continue 'c22;
        }
        let resourceEntry: V = if it.get(k::collection).is(s!("repayment")) { js::objects::lit(&[k::at, k::payload], &[it.get(k::id), { let t_23 = js::objects::new(5); js::objects::set(t_23, k::mode, s!("repay")); js::objects::set(t_23, k::loan, r.get(k::loan)); js::objects::set(t_23, k::kg, r.get(k::kg)); js::objects::set(t_23, k::rm, r.get(k::rm)); js::objects::assign(t_23, if r.get(k::by).is(s!("sales")) { js::objects::lit(&[k::by, k::date], &[s!("sales"), r.get(k::date)]) } else { js::objects::new(0) }); t_23 }]) } else { it.get(k::entry) };
        let reservationFault: V = position::entryReservationFault(resourceEntry, reservedEntries, js::objects::lit(&[k::state, k::sales, k::purchases], &[reservationState, js::or(book.get(k::sales), || js::arrays::new(0)), js::or(book.get(k::purchases), || js::arrays::new(0))]));
        if reservationFault.t() {
            js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), reservationFault]));
            continue 'c22;
        }
        /* S4b: A ROW THE TAP BOOKED CARRIES THE RIDS IT MINTED (row.rids). A rid already on the book, or named twice in this batch, is a replay: the same wording as the
               twin guard, so the replay check clears the handoff. The prefix names the list (s sales, p purchases, l loans). */
        if r.get(k::rids).is_arr() && r.get(k::rids).get(k::length).t() {
            let holder = move |rid: V| -> V { js::tidy_page!({
                for c in js::arrays::Iter::of(js::arrays::of(&[s!("sales"), s!("purchases"), s!("loans")])) {
                    let x: V = js::arrays::find(js::or(js::at(book, c), || js::arrays::new(0)), &|y: V, _: f64| -> bool { y.t() && js::same(y.get(k::rid), rid) });
                    if x.t() { return x; }
                }
                return NULL;
            }) };
            let held: V = js::arrays::find(r.get(k::rids), &|rid: V, _: f64| -> bool { holder(rid).t() });
            if held.t() {
                /* S4d: the rid is a replay only when the row under it IS this row (party, date, qty, total). Another row under it means the fold minted that rid
                           for a row the Book had not seen when it booked this one; this row's booking is stale, so it is booked afresh (the rids it carried are dropped) and the tap check
                           names the difference. Refusing it would hold the whole batch for ever. */
                let under: V = holder(held);
                let SAME: V = js::arrays::of(&[s!("customer"), s!("supplier"), s!("party"), s!("date"), s!("qty"), s!("total"), s!("kg"), s!("rm")]);
                /* an amendment's row is the change and not a row, and its forced rids are generated rows alone: it is never judged a replay by a rid (D1's word closes its entry) */
                let alike: V = js::and(if !(it.get(k::amends).t()) { under } else { FALSE }, || V::bool(js::arrays::every(SAME, &|k: V, _: f64| -> bool { js::at(r, k).is_undef() || js::same(js::json::stringify(js::at(r, k)), js::json::stringify(js::at(under, k))) })));
                if alike.t() {
                    js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::cat(&[s!("would be a replay: the rid "), held, s!(" this row was booked under is already on the book")])]));
                    continue 'c22;
                }
                js::drop_key(r, k::rids);
                js::drop_key(r, k::tap_fallback);
            }
        }
        if r.get(k::rids).is_arr() && r.get(k::rids).get(k::length).t() {
            /* two rows of one batch naming one rid is not a replay (the replay check commits those): it is a fault for a person */
            let dupe: V = js::arrays::find(r.get(k::rids), &|rid: V, _: f64| -> bool { js::sets::has(bookedRids, rid) });
            if dupe.t() {
                js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::cat(&[s!("the rid "), dupe, s!(" is named by another row of this batch: two rows cannot share one rid")])]));
                continue 'c22;
            }
            js::arrays::for_each(r.get(k::rids), &|rid: V, _: f64| { js::sets::add(bookedRids, rid); });
        }
        /* round six: the fold took row.product verbatim, so a row folded under an unregistered
               product shipped to the phone as a ledger line while every total excluded it. This is
               the third-product bootstrap path (the drafter refuses the first lot, so it is
               hand-folded, and hand-folding is where registration gets forgotten). */
        if !(it.get(k::amends).t()) && js::arrays::includes(js::arrays::of(&[s!("sales"), s!("purchases"), s!("count"), s!("loss"), s!("lostDemand"), s!("priceset")]), it.get(k::collection)) {
            let pr: V = prodOf(r);
            if !(js::at(js::or(book.get(k::PRODUCTS), || js::objects::new(0)), pr).t()) {
                js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::cat(&[pr, s!(" is not a product on this book: register it in PRODUCTS and PROD_ORDER (and give it a quote) before its rows fold")])]));
                continue 'c22;
            }
        }
        if it.get(k::amends).t() {
            let dir: V = js::or(js::and(js::and(it.get(k::entry), || it.get(k::entry).get(k::payload)), || it.get(k::entry).get(k::payload).get(k::direction)), || s!("SELL"));
            /* a lot's Payment, Receipt and Default fold; Linked and Rewarded stay a person's. */
            let buyKind: bool = js::arrays::includes(js::arrays::of(&[s!("Payment"), s!("Receipt"), s!("Default")]), it.get(k::amendKind)) && dir.is(s!("BUY"));
            if (((!buyKind && !it.get(k::amendKind).is(s!("Fulfilment"))) && !it.get(k::amendKind).is(s!("Cancellation"))) && !it.get(k::amendKind).is(s!("Modification"))) && !it.get(k::amendKind).is(s!("Correction")) {
                js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::cat(&[js::or(it.get(k::amendKind), || s!("nameless")), s!(" amendment: what changed is a judgement, left for a person")])]));
                continue 'c22;
            }
            let arr: V = if dir.is(s!("BUY")) { book.get(k::purchases) } else { book.get(k::sales) };
            /* BY rid FIRST. ovKey is party|date|total, which names a row only for as
                     long as none of those three changes. A correction changes exactly those, and two
                     SA5-BTR lots already share one key, so an id that survives an edit is the only thing
                     that can name a row for an editor. ovKey stays as the fallback, so anything queued
                     before rids existed still folds. */
            let byRid: V = js::arrays::filter(arr, &|x: V, _: f64| -> bool { (x.t() && x.get(k::rid).t()) && js::same(x.get(k::rid), it.get(k::amends)) });
            let hits: V = if js::t(js::arrays::length(byRid)) { byRid } else { js::arrays::filter(arr, &|x: V, _: f64| -> bool { js::same(position::ovKey(x), it.get(k::amends)) }) };
            if js::arrays::length(hits) != 1.0 {
                js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), if js::t(js::arrays::length(hits)) { js::cat(&[s!("key "), it.get(k::amends), s!(" matches "), V::num(js::arrays::length(hits)), s!(" rows")]) } else { js::cat(&[s!("no row on the book matches "), it.get(k::amends)]) }]));
                continue 'c22;
            }
            /* A CANCELLED ORDER IS NOT A TARGET. Matched by key alone, a fulfilment
                     queued against an order that has since been cancelled would fold straight onto it and
                     quietly bring it back: cash, units and a date on a row the book says did not happen.
                     Reviving a cancelled order is a judgement in any case, which is the same test
                     every other amendment here is measured by.

                     A CORRECTION IS EXCLUDED, because no undated row may stand on the ledger. The danger
                     is a movement: cash, units, a date that asserts the order happened. A Correction
                     carries none of those. It moves nothing, and the comment below says so in terms:
                     "A CORRECTION MOVES NOTHING, so it adds nothing to out.moves and needs no date to be
                     valid: what it changes is what the row SAYS about itself." Refusing it would buy no
                     safety and leave a cancelled undated row with no road to be dated.

                     applyAmend below refuses only cash or units on a cancelled row, and states the policy:
                     "A Correction, a Modification and a repeat Cancellation are still allowed on a
                     cancelled row, because restating the record of one is not the same as moving goods
                     against it." The suite asserts that at the apply layer, so this guard must not block
                     the call.

                     MODIFICATION AND REPEAT CANCELLATION STAY REFUSED HERE, which is narrower than that
                     policy, and deliberately so. A Modification restates qty and total, which is
                     a figure and not a record, and nothing on the book needs it. The gap between the
                     two guards is left rather than taken, because widening it further has no reason
                     behind it. */
            if js::nth(hits, 0.0).get(k::cancelled).t() && !it.get(k::amendKind).is(s!("Correction")) {
                js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::cat(&[s!("the row at "), it.get(k::amends), s!(" is cancelled; reviving it is a judgement, left for a person")])]));
                continue 'c22;
            }
            let pay: V = js::or(js::and(it.get(k::entry), || it.get(k::entry).get(k::payload)), || js::objects::new(0));
            js::objects::set(entry, k::target, js::nth(hits, 0.0));
            js::objects::set(entry, k::dir, dir);
            /* A MODIFICATION CARRIES newQty/newTotal, NOT cash/kg. It moves nothing, so it adds
                     nothing to out.moves, and it is described by what it restates the order TO rather than
                     by what moved. */
            if it.get(k::amendKind).is(s!("Correction")) {
                /* A CORRECTION MOVES NOTHING (except what it restates as moved, which rolls the shelf by the
                           difference, below), so it needs no date to be valid: what it changes is what the row SAYS about itself. The patch is read from the
                           ENTRY rather than from the drafted row, because the drafted row is a before-and-after
                           card built for the Approve screen and the entry is what was actually asked for. */
                let fields: V = if pay.get(k::fields).t() && js::is_object(pay.get(k::fields)) { pay.get(k::fields) } else { NULL };
                if !fields.t() || !(js::t(js::arrays::length(js::objects::keys_of(fields)))) {
                    js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::cat(&[s!("the correction on "), it.get(k::amends), s!(" carries no fields to set")])]));
                    continue 'c22;
                }
                /* A FIELD THIS BOOK CANNOT CORRECT IS REFUSED, NOT QUIETLY DROPPED. The apply
                           writes only what is in CORRECTABLE, so a `mod` line and trail note built from
                           whatever keys the caller supplied would disagree with it the moment a key was
                           wrong: a correction naming `customer` rather than `party` would record the change
                           in mod, extend the trail, and leave the party exactly as it was. A row asserting a
                           change it did not make is worse than a refusal, and it is the one thing a ledger
                           must never do. */
                let unknown: V = js::arrays::filter(js::objects::keys_of(fields), &|k: V, _: f64| -> bool { !(js::arrays::includes(position::CORRECTABLE(), k)) });
                if js::t(js::arrays::length(unknown)) {
                    js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::cat(&[s!("the correction on "), it.get(k::amends), s!(" names "), js::arrays::join(unknown, s!(", ")), s!(", which "), if js::arrays::length(unknown) > 1.0 { s!("are not correctable fields") } else { s!("is not a correctable field") }, s!(" (the party of a row is `party`, not `customer`)")])]));
                    continue 'c22;
                }
                /* round six: the cancelled/delivered PAIR is a contradiction the desk then chases as
                           money owed. Both fields are individually correctable, so the pair is checked here
                           on the state the correction would leave. The drafter refuses it too; this gate is
                           for a correction that reaches the fold another way. */
                /* ONE RULER. This gate had a rule of its own, the drafter had a second, and the two
                           readers BELOW -- applyAmend and the desk's ovAmend -- had none at all, so the row editor
                           previewed as applied the correction this line refuses. All four call the engine now. */
                let cf: V = position::correctionFaults(js::nth(hits, 0.0), fields, V::bool(!(!js::nth(hits, 0.0).get(k::supplier).is_undef() || it.get(k::collection).is(s!("purchases")))));
                if js::t(js::arrays::length(cf)) {
                    js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::cat(&[s!("the correction on "), it.get(k::amends), s!(" was refused: "), js::nth(cf, 0.0)])]));
                    continue 'c22;
                }
                /* the row as this batch leaves it (simOf), with this correction applied; a join, or a correction moving the delivery, buyer, day or
                           book of a row on a trip, holds the trip together with its rows on the book and those joined in this batch */
                let tripOn: V = if !fields.get(k::trip).is_undef() { fields.get(k::trip) } else { simOf(js::nth(hits, 0.0)).get(k::trip) };
                if (dir.is(s!("SELL")) && !tripOn.nil()) && (!fields.get(k::trip).nil() || js::arrays::some(js::arrays::of(&[s!("delivery"), s!("party"), s!("date"), s!("product"), s!("assoc"), s!("stream")]), &|k: V, _: f64| -> bool { js::is_in(k, fields) })) {
                    let joined: V = js::arrays::filter(js::or(js::sets::map_get(tripJoins, tripOn), || js::arrays::new(0)), &|x: V, _: f64| -> bool { !js::same(js::objects::hidden(x), js::nth(hits, 0.0)) });
                    let sim: V = simOf(js::nth(hits, 0.0));
                    let mut applies: bool = true;
                    let t_26 = js::host::attempt(|| {
                        applyAmend(sim, js::objects::lit(&[k::date, k::kind, k::cash, k::kg, k::fields], &[js::or(pay.get(k::date), || NULL), s!("Correction"), V::num(0.0), V::num(0.0), fields]), dir, NULL);
                    });
                    if !t_26 { applies = false; }
                    js::objects::set(sim, k::trip, tripOn);
                    let tf: V = position::tripFault(js::arrays::concat(js::arrays::filter(js::or(book.get(k::sales), || js::arrays::new(0)), &|x: V, _: f64| -> bool {
                        ((x.t() && !js::same(x, js::nth(hits, 0.0))) && js::same(x.get(k::trip), tripOn)) && !(js::arrays::some(joined, &|j: V, _: f64| -> bool { js::same(js::objects::hidden(j), x) }))
                    }), &[joined, js::arrays::of(&[sim])]));
                    if tf.t() {
                        js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::cat(&[s!("the correction on "), it.get(k::amends), s!(" was refused: "), tf])]));
                        continue 'c22;
                    }
                    js::objects::hide(sim, js::nth(hits, 0.0));
                    if applies {
                        js::arrays::push_to(joined, sim);
                        js::sets::map_set(tripJoins, tripOn, joined);
                    }
                }
                js::objects::set(entry, k::pay, js::objects::lit(&[k::date, k::kind, k::cash, k::kg, k::fields], &[js::or(pay.get(k::date), || NULL), s!("Correction"), V::num(0.0), V::num(0.0), fields]));
                /* the one-off mark an amendment sets (his reason, the side and the amount) or clears (null) rides with the patch */
                if dir.is(s!("SELL")) && !pay.get(k::oneOff).is_undef() {
                    if !pay.get(k::oneOff).is_null() && !(oneoff::markOk(pay.get(k::oneOff))) {
                        js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::cat(&[s!("the correction on "), it.get(k::amends), s!(" carries a one-off mark that is not one the desk makes")])]));
                        continue 'c22;
                    }
                    js::objects::set(entry.get(k::pay), k::oneOff, pay.get(k::oneOff));
                }
                /* plan 4: an undo names the step it undoes, and is refused unless that step is still the newest move on the row as this batch
                           leaves it and the figures are the ones undoing it sets: a move folded since, in this batch or before, refuses it */
                if !pay.get(k::undo).nil() {
                    let u: V = if js::whole(pay.get(k::undo)) { position::undoOf(simOf(js::nth(hits, 0.0)), pay.get(k::undo)) } else { js::objects::lit(&[k::fault], &[s!("it names no step")]) };
                    if u.get(k::fault).t() || !(position::undoSame(u.get(k::fields), fields)) {
                        js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::cat(&[s!("the undo on "), it.get(k::amends), s!(" was refused: "), js::or(u.get(k::fault), || s!("it does not set what undoing that move sets"))])]));
                        continue 'c22;
                    }
                    js::objects::set(entry.get(k::pay), k::undo, pay.get(k::undo));
                }
                /* a take-back is refused when the row as this batch leaves it no longer holds the
                           figures it was measured on, so a payment or handover folded first is never written over */
                if !pay.get(k::expect).is_undef() {
                    let ex: V = expect::expectFault(simOf(js::nth(hits, 0.0)), pay.get(k::expect));
                    if ex.t() {
                        js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::cat(&[s!("the take-back on "), it.get(k::amends), s!(" was refused: "), ex])]));
                        continue 'c22;
                    }
                    js::objects::set(entry.get(k::pay), k::expect, pay.get(k::expect));
                }
                /* A CORRECTION THAT RESTATES WHAT MOVED ROLLS THE SHELF BY THE DIFFERENCE. A Correction can
                           restate deliveredQty (what has actually moved is a thing a person states), and a site
                           handover arrives as one, so without this goods leave the shelf on the row and never
                           leave the stated figure. The row is the record of what moved, and the roll follows the
                           record in either direction, so a reversal puts the goods back. The date is the row's own moved-on date
                           where the correction states one, else the correction's day. */
                let qk: V = if dir.is(s!("BUY")) { s!("receivedQty") } else { s!("deliveredQty") };
                if !js::at(fields, qk).nil() && js::at(fields, qk).n().is_finite() {
                    let delta: f64 = js::fix(js::at(fields, qk).n() - movedOf(js::nth(hits, 0.0), dir).n(), 3);
                    js::sets::map_set(movedSoFar, js::nth(hits, 0.0), V::num(js::at(fields, qk).n()));
                    if js::abs(delta) > 0.009 {
                        let who: V = js::at(js::nth(hits, 0.0), if dir.is(s!("BUY")) { s!("supplier") } else { s!("customer") });
                        let when: V = js::or(js::or(js::or(js::at(fields, if dir.is(s!("BUY")) { s!("receivedOn") } else { s!("deliveredOn") }), || pay.get(k::date)), || js::nth(hits, 0.0).get(k::date)), || TODAY);
                        js::arrays::push_to(js::on(out.get(k::moves), k::push), js::objects::lit(&[k::product, k::kg, k::who, k::when, k::landed], &[prodOf(js::nth(hits, 0.0)), if dir.is(s!("BUY")) { V::num(delta) } else { V::num(-delta) }, who, when, V::bool(dir.is(s!("BUY")))]));
                        js::arrays::push_to(js::on(entry.get(k::does), k::push), js::cat(&[s!("roll the shelf by "), V::num(js::abs(delta)), s!(" unit, "), if delta > 0.0 { if dir.is(s!("BUY")) { s!("in from") } else { s!("out to") } } else { if dir.is(s!("BUY")) { s!("back to") } else { s!("back from") } }, s!(" "), who, s!(": the difference the correction states")]));
                    }
                }
                let words: V = js::arrays::map(js::objects::keys_of(fields), &|k: V, _: f64| -> V { js::cat(&[k, s!(" to "), if js::at(fields, k).is_null() { s!("(cleared)") } else { js::at(fields, k) }]) });
                js::arrays::push_to(js::on(entry.get(k::does), k::push), js::cat(&[s!("correct "), if dir.is(s!("BUY")) { s!("lot") } else { s!("order") }, s!(" "), it.get(k::amends), s!(": "), js::arrays::join(words, s!(", "))]));
                /* SAY WHEN THE ROW CHANGES ACCOUNT. An R2 books to the associate's bucket, so a correction can move a
                           row from the plain code into the bucket without naming either code, and the trail's field list reads the
                           buyer and would not say so. Measured by applying the patch to a copy, the one definition of a correction. */
                let t_28 = js::host::attempt(|| {
                    let pk: V = if dir.is(s!("BUY")) { s!("supplier") } else { s!("customer") };
                    let sim: V = js::json::parse(js::json::stringify(js::nth(hits, 0.0)));
                    applyAmend(sim, entry.get(k::pay), dir, NULL);
                    if !js::same(js::at(sim, pk), js::at(js::nth(hits, 0.0), pk)) {
                        js::arrays::push_to(js::on(entry.get(k::does), k::push), js::cat(&[s!("move "), it.get(k::amends), s!(" from "), js::at(js::nth(hits, 0.0), pk), s!(" to "), js::at(sim, pk), if position::isBucket(js::at(sim, pk)) { s!(", the associate's resale account, where an R2 books since v611") } else { EMPTY }]));
                    }
                });
                if !t_28 {  }
            } else if it.get(k::amendKind).is(s!("Modification")) {
                let newQty: f64 = pay.get(k::newQty).n();
                let newTotal: f64 = pay.get(k::newTotal).n();
                if !(newQty > 0.0) || !(newTotal >= 0.0) {
                    js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::cat(&[s!("the modification on "), it.get(k::amends), s!(" carries no valid new quantity and total")])]));
                    continue 'c22;
                }
                /* AN UNDATED AMENDMENT IS REFUSED, not dated to the order. The draft row carries
                           the target's own date, so `pay.date || r.date` stamped a fulfilment typed today with the day
                           the order was agreed. The drafter refuses a movement with no date; this gate now does too. */
                if !(pay.get(k::date).t()) {
                    js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::cat(&[s!("the modification on "), it.get(k::amends), s!(" carries no date; an amendment is dated the day it happened, not the day the order was agreed")])]));
                    continue 'c22;
                }
                js::objects::set(entry, k::pay, js::objects::lit(&[k::date, k::kind, k::cash, k::kg, k::newQty, k::newTotal], &[pay.get(k::date), s!("Modification"), V::num(0.0), V::num(0.0), V::num(newQty), V::num(newTotal)]));
                js::arrays::push_to(js::on(entry.get(k::does), k::push), js::cat(&[s!("restate "), if dir.is(s!("BUY")) { s!("lot") } else { s!("order") }, s!(" "), it.get(k::amends), s!(" to "), V::num(newQty), s!(" unit / "), V::num(newTotal), if pay.get(k::date).t() { js::cat(&[s!(" on "), pay.get(k::date)]) } else { EMPTY }]));
            } else {
                if !(pay.get(k::date).t()) {
                    js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::cat(&[s!("the "), js::text::lower(js::own(it.get(k::amendKind), k::toLowerCase)), s!(" on "), it.get(k::amends), s!(" carries no date; an amendment is dated the day it happened, not the day the order was agreed")])]));
                    continue 'c22;
                }
                js::objects::set(entry, k::pay, js::objects::lit(&[k::date, k::kind, k::cash, k::kg], &[pay.get(k::date), it.get(k::amendKind), V::num(js::or0(pay.get(k::cash).n())), V::num(js::or0(pay.get(k::kg).n()))]));
                /* a Fulfilment that hands goods over may say how, as a sale's
                           handover Correction does, so the row carries delivered or collected (applyAmend writes it on a sale; a lot's step keeps its four figures) */
                if (it.get(k::amendKind).is(s!("Fulfilment")) && (entry.get(k::pay).get(k::kg).n() > 0.009)) && js::arrays::includes(position::HANDOVER(), pay.get(k::handover)) { js::objects::set(entry.get(k::pay), k::handover, pay.get(k::handover)); }
                /* a payment measured before other money reached its row, which would now take the row past
                           what it owes, is refused here on the row as this batch leaves it. The drafted row's cash is what it was
                           measured on; it rides with the payment so applyAmend reads the same rule. */
                if !r.get(k::cash).nil() && r.get(k::cash).n().is_finite() { js::objects::set(entry.get(k::pay), k::drafted, V::num(r.get(k::cash).n())); }
                let pf: V = position::payFault(simOf(js::nth(hits, 0.0)), entry.get(k::pay).get(k::cash).n(), V::bool(!dir.is(s!("BUY"))), entry.get(k::pay).get(k::drafted));
                if pf.t() {
                    js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::cat(&[s!("the "), js::text::lower(js::own(it.get(k::amendKind), k::toLowerCase)), s!(" on "), it.get(k::amends), s!(" was refused: "), pf])]));
                    continue 'c22;
                }
                js::arrays::push_to(js::on(entry.get(k::does), k::push), js::cat(&[js::text::lower(js::own(it.get(k::amendKind), k::toLowerCase)), s!(" "), if entry.get(k::pay).get(k::cash).t() { js::cat(&[entry.get(k::pay).get(k::cash), s!(" ")]) } else { EMPTY }, if entry.get(k::pay).get(k::kg).t() { js::cat(&[entry.get(k::pay).get(k::kg), s!(" unit ")]) } else { EMPTY }, s!("on "), entry.get(k::pay).get(k::date), s!(" against "), if dir.is(s!("BUY")) { s!("lot") } else { s!("order") }, s!(" "), it.get(k::amends)]));
            }
            if !dir.is(s!("BUY")) && (entry.get(k::pay).get(k::kg).n() > 0.009) {
                js::arrays::push_to(js::on(out.get(k::moves), k::push), js::objects::lit(&[k::product, k::kg, k::who, k::when], &[prodOf(js::nth(hits, 0.0)), V::num(-entry.get(k::pay).get(k::kg).n()), js::nth(hits, 0.0).get(k::customer), entry.get(k::pay).get(k::date)]));
            }
            if dir.is(s!("BUY")) && (entry.get(k::pay).get(k::kg).n() > 0.009) {
                js::arrays::push_to(js::on(out.get(k::moves), k::push), js::objects::lit(&[k::product, k::kg, k::who, k::when, k::landed], &[prodOf(js::nth(hits, 0.0)), V::num(entry.get(k::pay).get(k::kg).n()), js::nth(hits, 0.0).get(k::supplier), entry.get(k::pay).get(k::date), TRUE]));
            }
            if entry.get(k::pay).get(k::kg).n() > 0.009 {
                js::sets::map_set(movedSoFar, js::nth(hits, 0.0), V::num(js::fix(js::figure(js::add(movedOf(js::nth(hits, 0.0), dir), entry.get(k::pay).get(k::kg)), k::toFixed), 3)));
            }
            {
                let s: V = simOf(js::nth(hits, 0.0));
                let t_30 = js::host::attempt(|| { applyAmend(s, entry.get(k::pay), dir, NULL); });
                if !t_30 {  }
                js::sets::map_set(simSoFar, js::nth(hits, 0.0), s);
            }
        } else if it.get(k::collection).is(s!("sales")) || it.get(k::collection).is(s!("purchases")) {
            let key: V = if it.get(k::collection).is(s!("sales")) { s!("customer") } else { s!("supplier") };
            /* EVERY ROW IS DATED, and a pending row is dated to the day it was agreed. A draft
                     may arrive undated; the entry it came from carries the date
                     the phone typed, and that is the row's date. With neither, the fold refuses rather than put
                     an undated row on the book for the gate to throw back.
                     THIS RUNS BEFORE THE REPLAY GUARD: after it, an undated draft would compare `null`
                     against the book's dates, match nothing, then be dated, and fold a twin beside the row
                     it replays. */
            if !(r.get(k::date).t()) {
                let typed: V = js::and(js::and(it.get(k::entry), || it.get(k::entry).get(k::payload)), || it.get(k::entry).get(k::payload).get(k::date));
                if !typed.t() {
                    js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), s!("the row carries no date and the entry typed none; every row on the ledger is dated (v487)")]));
                    continue 'c22;
                }
                js::objects::set(r, k::date, typed);
                js::arrays::push_to(js::on(entry.get(k::does), k::push), js::cat(&[s!("date the pending row "), typed, s!(", the day it was agreed, from the entry")]));
            }
            /* AND THE PRODUCT. Two lines of one order sheet, a salt and an oil at one size and one figure on
                     one day, are two orders; the second was refused here as a replay and left the batch staged. A replay is the
                     same entry twice, so the same product, as the phone's replayTwin has read it. */
            let twinOf = move |x: V| -> bool {
                (((js::same(js::at(x, key), js::at(r, key)) && js::same(js::or(x.get(k::product), || s!("salt")), js::or(r.get(k::product), || s!("salt")))) && js::same(js::or(x.get(k::date), || NULL), js::or(r.get(k::date), || NULL))) && (x.get(k::total).n() == r.get(k::total).n())) && (x.get(k::qty).n() == r.get(k::qty).n())
            };
            /* AND THE BATCH IS READ AS WELL AS THE BOOK. Two identical approved drafts, from
                     two devices or the laptop road, both matched nothing on the book and both folded. */
            let dup: V = js::or(js::arrays::find(js::or(js::at(book, it.get(k::collection)), || js::arrays::new(0)), &|a0: V, _: f64| -> bool { twinOf(a0) }), || js::or(js::arrays::find(out.get(k::items), &|e: V, _: f64| -> bool { (js::same(e.get(k::append), it.get(k::collection)) && e.get(k::row).t()) && twinOf(e.get(k::row)) }), || js::objects::new(0)).get(k::row));
            /* THE REPLAY QUESTION IS ASKED ON THE PHONE. An entry that matches a row on the book by
                     party, date, size and total is refused as a replay unless the phone asked and he said it is a
                     second order, which the entry then carries as `second`: two identical rows can both be real. */
            let second: bool = !(!((it.get(k::entry).t() && it.get(k::entry).get(k::payload).t()) && it.get(k::entry).get(k::payload).get(k::second).t()));
            if dup.t() && !second {
                js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::cat(&[s!("a row for "), js::at(r, key), s!(" with the same date, size and total is already on the book"), if dup.get(k::rid).t() { EMPTY } else { s!(" or in this batch") }, s!(", so this would be a replay")])]));
                continue 'c22;
            }
            if dup.t() && second {
                js::arrays::push_to(js::on(entry.get(k::does), k::push), js::cat(&[s!("a second order beside "), js::or(dup.get(k::rid), || s!("the row")), s!(" with the same party, date, size and total, marked so at entry on his word")]));
            }
            /* A TRIP HOLDS TOGETHER on the book it folds into: its rows there and in this batch, with this one */
            if it.get(k::collection).is(s!("sales")) && r.get(k::trip).t() {
                let tf: V = position::tripFault(js::arrays::concat(js::arrays::filter(js::or(book.get(k::sales), || js::arrays::new(0)), &|x: V, _: f64| -> bool { x.t() && js::same(x.get(k::trip), r.get(k::trip)) }), &[js::arrays::map(js::arrays::filter(out.get(k::items), &|e: V, _: f64| -> bool { (e.get(k::append).is(s!("sales")) && e.get(k::row).t()) && js::same(e.get(k::row).get(k::trip), r.get(k::trip)) }), &|e: V, _: f64| -> V { e.get(k::row) }), js::or(js::sets::map_get(tripJoins, r.get(k::trip)), || js::arrays::new(0)), js::arrays::of(&[r])]));
                if tf.t() {
                    js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), tf]));
                    continue 'c22;
                }
                js::arrays::push_to(js::on(entry.get(k::does), k::push), js::cat(&[s!("one row of trip "), r.get(k::trip), if r.get(k::delivery).n() > 0.005 { s!(", carrying its one delivery") } else { s!(", its delivery on another row") }]));
            }
            js::objects::set(entry, k::append, it.get(k::collection));
            js::objects::set(entry, k::row, r);
            js::arrays::push_to(js::on(entry.get(k::does), k::push), js::cat(&[s!("append to "), it.get(k::collection), s!(" with its note")]));
            let moved: f64 = if it.get(k::collection).is(s!("sales")) { js::or0(r.get(k::deliveredQty).n()) } else { if r.get(k::pending).t() || r.get(k::inTransit).t() { 0.0 } else { if !r.get(k::receivedQty).nil() { r.get(k::receivedQty).n() } else { js::or0(r.get(k::qty).n()) } } };
            if moved > 0.009 {
                js::arrays::push_to(js::on(out.get(k::moves), k::push), js::objects::assign_all(js::objects::lit(&[k::product, k::kg, k::who, k::when, k::landed], &[prodOf(r), if it.get(k::collection).is(s!("sales")) { V::num(-moved) } else { V::num(moved) }, js::at(r, key), js::or(r.get(k::date), || TODAY), V::bool(it.get(k::collection).is(s!("purchases")))]), &[if it.get(k::collection).is(s!("sales")) && r.get(k::trip).t() { js::objects::lit(&[k::trip], &[r.get(k::trip)]) } else { js::objects::new(0) }]));
            }
        } else if it.get(k::collection).is(s!("count")) {
            js::objects::set(entry, k::count, js::objects::lit(&[k::product, k::qty, k::date, k::was, k::drift], &[js::or(r.get(k::product), || s!("salt")), V::num(r.get(k::qty).n()), js::or(r.get(k::date), || TODAY), r.get(k::was), r.get(k::drift)]));
            js::arrays::push_to(js::on(entry.get(k::does), k::push), js::cat(&[s!("set the stated "), entry.get(k::count).get(k::product), s!(" inventory to "), entry.get(k::count).get(k::qty), s!(" and move COUNT_ON."), entry.get(k::count).get(k::product), s!(" to "), entry.get(k::count).get(k::date)]));
        } else if it.get(k::collection).is(s!("loss")) {
            /* Units out with no sale, filed from Salt Admin. A LOSS EXPLAINS A COUNT, IT NEVER
                     OVERRIDES ONE. A day on or before the count that stands when this entry applies (the last count of the book earlier in this batch, else
                     the book's COUNT_ON, since a count moves COUNT_ON to its own day even when that day is earlier) is already in what that count found: the
                     row joins selfUseLog and the stated figure stands, so the shortfall it explains does not grow by it. A day after the count, or a book never
                     counted, draws the stated figure as before. The same day as the count is before it, as the drafter's undo notes read. One batch and the
                     same entries tapped one at a time read the same count, so they land the same figure. */
            let lp: V = js::or(r.get(k::product), || s!("salt"));
            let lday: V = js::or(r.get(k::date), || TODAY);
            let batchCounts: V = js::arrays::filter(out.get(k::items), &|e: V, _: f64| -> bool { e.get(k::count).t() && js::same(e.get(k::count).get(k::product), lp) });
            let counted: V = if js::t(js::arrays::length(batchCounts)) { js::nth(batchCounts, js::arrays::length(batchCounts) - 1.0).get(k::count).get(k::date).text() } else { if js::at(js::or(book.get(k::COUNT_ON), || js::objects::new(0)), lp).t() { js::at(book.get(k::COUNT_ON), lp).text() } else { NULL } };
            let explains: bool = !!counted.t() && js::le(lday.text(), counted);
            js::objects::set(entry, k::append, s!("selfUseLog"));
            js::arrays::push_to(js::on(entry.get(k::does), k::push), if explains { js::cat(&[s!("append to selfUseLog; it is dated on or before the "), lp, s!(" count of "), counted, s!(", which already found it short, so the stated inventory stands")]) } else { s!("append to selfUseLog; it draws stock and books no revenue") });
            if !explains && (r.get(k::kg).n() > 0.009) {
                js::arrays::push_to(js::on(out.get(k::moves), k::push), js::objects::lit(&[k::product, k::kg, k::who, k::when], &[lp, V::num(-r.get(k::kg).n()), js::cat(&[s!("loss: "), r.get(k::why)]), lday]));
            }
        } else if it.get(k::collection).is(s!("loan")) {
            /* a loan is with an associate or a partner only (E.loanParty); the fold is the last check */
            if !(position::loanParty(book, r.get(k::party))) {
                js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::cat(&[r.get(k::party), s!(" is not an associate or a partner; loans are for associates and partners only")])]));
                continue 'c22;
            }
            /* a loan in lands on the inventory, a loan out leaves it; both are owed back in kind */
            js::objects::set(entry, k::append, s!("loans"));
            js::arrays::push_to(js::on(entry.get(k::does), k::push), if r.get(k::form).is(s!("cash")) { if r.get(k::direction).is(s!("in")) { s!("append to loans as cash borrowed in: it moves the cash flow, not the inventory, and is owed back in cash") } else { s!("append to loans as cash lent out: it moves the cash flow, not the inventory, and is owed back in cash") } } else { if r.get(k::direction).is(s!("in")) { s!("append to loans as borrowed in: it lands on the inventory and is owed back in kind") } else { s!("append to loans as lent out: it leaves the inventory and is owed back in kind") } });
            if r.get(k::valueKg).n() > 0.009 {
                js::arrays::push_to(js::on(out.get(k::moves), k::push), js::objects::lit(&[k::product, k::kg, k::who, k::when], &[js::or(r.get(k::product), || s!("salt")), if r.get(k::direction).is(s!("in")) { V::num(r.get(k::valueKg).n()) } else { V::num(-r.get(k::valueKg).n()) }, js::cat(&[if r.get(k::direction).is(s!("in")) { s!("borrowed from ") } else { s!("lent to ") }, r.get(k::party)]), js::or(r.get(k::date), || TODAY)]));
            }
        } else if it.get(k::collection).is(s!("lostDemand")) {
            js::objects::set(entry, k::append, s!("lostDemand"));
            js::arrays::push_to(entry.get(k::does), s!("append to lostDemand; touches no stock and no cash"));
        } else if it.get(k::collection).is(s!("roster")) {
            /* ====== THE KIND IS NOT DECORATION ==========================================
                     Add ID offers "Associate, resells for you (R2)", and an associate must reach
                     book.associates, which is the only thing associateIds() reads for an appointment.
                     Every consequence of standing hangs off that list: the Workbench's
                     associate picker, the network bench, the credit cap of 2 unit against retail's 1, and the
                     move off the customer reward table.

                     AN APPOINTMENT IS ALSO WHY A CODE ALREADY ON THE ROSTER IS NOT A DUPLICATE. A person is
                     registered when they first buy and appointed when he decides, which can be months apart.
                     So the already-on-the-roster refusal holds for a plain registration, which really would
                     list the party twice, and becomes the appointment's ordinary road. What it refuses
                     instead is appointing an associate twice, which is the duplicate that matters on this
                     collection.

                     THE -R ACCOUNT IS MINTED WITH THE APPOINTMENT, so an associate never has a second act to
                     remember before their first resale can book. EVERY appointment mints it, a referrer's
                     included. Their own buying and their buying to sell on
                     are one stream for the reward and any associate may resell; the engine's appointBucket is
                     the one answer this, the drafter and the Add ID preview all read. */
            let partner: bool = r.get(k::partner) == TRUE;
            if !r.get(k::partner).nil() && !partner {
                js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), s!("partner is true or absent")]));
                continue 'c22;
            }
            let appoints: bool = !(!(js::at(position::ADDID_APPOINTS(), r.get(k::kind)).t())) && !(partner && js::arrays::includes(js::on(js::or(book.get(k::associates), || js::arrays::new(0)), k::includes), r.get(k::code)));
            let onRoster: bool = js::arrays::includes(js::on(js::or(book.get(k::roster), || js::arrays::new(0)), k::includes), r.get(k::code));
            if partner && (!(js::at(position::ADDID_APPOINTS(), r.get(k::kind)).t()) || !onRoster) {
                js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::cat(&[r.get(k::code), s!(" must be on the roster and appointed on an associate kind to be made a partner")])]));
                continue 'c22;
            }
            if partner && js::arrays::includes(js::on(js::or(book.get(k::partners), || js::arrays::new(0)), k::includes), r.get(k::code)) {
                js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::cat(&[r.get(k::code), s!(" is already a partner")])]));
                continue 'c22;
            }
            if (onRoster && !appoints) && !partner {
                js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::cat(&[r.get(k::code), s!(" is already on the roster")])]));
                continue 'c22;
            }
            if appoints && js::arrays::includes(js::on(js::or(book.get(k::associates), || js::arrays::new(0)), k::includes), r.get(k::code)) {
                js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::cat(&[r.get(k::code), s!(" is already an associate")])]));
                continue 'c22;
            }
            let resell: V = position::appointBucket(r.get(k::kind), r.get(k::code));
            let rt: V = js::or(r.get(k::tiers), || js::objects::new(0));
            let rtOff: V = js::arrays::filter(js::objects::keys_of(rt), &|p: V, _: f64| -> bool { !(js::at(js::or(book.get(k::PRODUCTS), || js::objects::new(0)), p).t()) });
            let rtOld: V = js::arrays::filter(js::objects::keys_of(rt), &|p: V, _: f64| -> bool { oldLift(it, p, js::at(rt, p)) });
            let rtBad: V = js::arrays::filter(js::objects::keys_of(rt), &|p: V, _: f64| -> bool { !js::arrays::includes(rtOld, p) && !(tierOk(p, js::at(rt, p))) });
            if js::t(js::arrays::length(rtOff)) || js::t(js::arrays::length(rtBad)) {
                js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), if js::t(js::arrays::length(rtOff)) { js::cat(&[js::arrays::join(rtOff, s!(" and ")), s!(" is not a product on this book")]) } else { js::cat(&[js::arrays::join(js::arrays::map(rtBad, &|p: V, _: f64| -> V { js::cat(&[sayLift(js::at(rt, p)), if js::arrays::includes(driftBooks(), p) { notPct(p) } else { s!(" is not held per customer on this book") }]) }), s!(" and "))]) }]));
                continue 'c22;
            }
            let rtKept: V = js::objects::from_entries(js::arrays::filter(js::objects::entries_of(rt), &|t_31: V, _: f64| -> bool {
                let p: V = js::item(t_31, 0);
                !js::arrays::includes(rtOld, p)
            }));
            /* HIS WORD: "ALWAYS START A STRANGER AT +30%". A new ID that is a customer or an associate (a statement kind, never a partner or a
                     bucket) and names no figure on a band book starts at that book's `start` place (salt +30%); a figure he chose, nought included, stands */
            let fresh: bool = ((!onRoster && js::arrays::includes(STATEMENT_KINDS(), r.get(k::kind))) && !partner) && !(position::isBucket(r.get(k::code)));
            let started: V = js::arrays::new(0);
            if fresh {
                for p in js::arrays::Iter::of(driftBooks()) {
                    let st: V = js::and(ruleOf(p).get(k::band), || ruleOf(p).get(k::start));
                    let sf: V = ruleOf(p).get(k::startFrom);
                    if (st.is_num() && !js::is_in(p, rt)) && !(sf.t() && (js::date_parse(js::or(js::and(it.get(k::entry), || it.get(k::entry).get(k::at)), || it.get(k::id))) < js::date_parse(sf))) {
                        js::put(rtKept, p, st);
                        js::arrays::push_to(started, p);
                    }
                }
            }
            if js::t(js::arrays::length(started)) {
                js::arrays::push_to(js::on(entry.get(k::does), k::push), js::cat(&[s!("start "), r.get(k::code), s!(" at "), js::arrays::join(js::arrays::map(started, &|p: V, _: f64| -> V { js::cat(&[sayLift(js::at(rtKept, p)), s!(" on "), p]) }), s!(" and ")), s!(", where a new customer starts")]));
            }
            js::objects::set(entry, k::roster, js::objects::lit(&[k::code, k::register, k::appoint, k::resell, k::geo, k::tiers, k::partner], &[r.get(k::code), V::bool(!onRoster), V::bool(appoints), if resell.t() && !(js::arrays::includes(js::or(book.get(k::roster), || js::arrays::new(0)), resell)) { resell } else { NULL }, js::or(r.get(k::geo), || NULL), if js::t(js::arrays::length(js::objects::keys_of(rtKept))) { rtKept } else { NULL }, V::bool(partner)]));
            if partner {
                js::arrays::push_to(js::on(entry.get(k::does), k::push), js::cat(&[s!("make "), r.get(k::code), s!(" a partner: they pay their partner price, their own schedule and never under COGS, on every book; they keep every associate property")]));
            }
            if entry.get(k::roster).get(k::register).t() { js::arrays::push_to(js::on(entry.get(k::does), k::push), js::cat(&[s!("append "), r.get(k::code), s!(" to the roster (the directory is not touched)")])); }
            if r.get(k::geo).t() {
                js::arrays::push_to(js::on(entry.get(k::does), k::push), js::cat(&[s!("file "), r.get(k::code), s!(" as a point on the map, about a kilometre, where its place was found")]));
            }
            if js::arrays::includes(ACCOUNT_KINDS(), r.get(k::kind)) {
                js::arrays::push_to(js::on(entry.get(k::does), k::push), js::cat(&[s!("give "), r.get(k::code), s!(" a statement username if they have none, kept for life, on the next free spare account where there is one")]));
            }
            /* THE FIGURES ARE NOT RESTATED HERE. The reward hurdles and the credit caps are the
                     engine's (REWARD.hurdleMultiple, RULES.creditUnits), and a second copy in the fold's
                     prose is a second copy that will differ. What the line says is which rules start
                     reading them, which is the part that is true whatever the numbers are. */
            if appoints {
                js::arrays::push_to(js::on(entry.get(k::does), k::push), js::cat(&[s!("appoint "), r.get(k::code), s!(" an associate: R2 and R3 credit reaches them, their credit cap moves from the retail one to the associate one, their turnover hurdles to the associate hurdle, and they leave the customer reward table for the network bench")]));
            }
            if entry.get(k::roster).get(k::resell).t() {
                js::arrays::push_to(js::on(entry.get(k::does), k::push), js::cat(&[s!("append "), entry.get(k::roster).get(k::resell), s!(" to the roster as their resell account, which holds what they buy to sell on")]));
            }
            if js::t(js::arrays::length(rtOld)) {
                js::arrays::push_to(js::on(entry.get(k::does), k::push), oldLiftNote(r.get(k::code), rtOld, oldWhy(it, js::nth(rtOld, 0.0), js::at(rt, js::nth(rtOld, 0.0))), TRUE));
            }
            /* R3 (plan version 6, his answers R3 and E3): an Add ID that names its introducer files the referee's first week, from the day it books,
                     as an INTRODUCTIONS entry with a window. Never a refusal, which would hold the batch: an introduction that cannot be filed is said and the
                     registration stands. One link a customer, whoever names them second (Fable's review). */
            if !r.get(k::introducer).nil() {
                let by: V = r.get(k::introducer);
                let why: V = if !by.is_text() || !by.t() { s!("it names no code") } else { if !r.get(k::kind).is(s!("customer")) { s!("only a customer is brought in") } else { if !(entry.get(k::roster).get(k::register).t()) { js::cat(&[r.get(k::code), s!(" is already on the roster")]) } else { if !(js::arrays::includes(js::or(book.get(k::roster), || js::arrays::new(0)), by)) || position::isBucket(by) { js::cat(&[by, s!(" is not on the roster")]) } else { if !(js::at(js::or(book.get(k::REWARD_OPEN), || js::objects::new(0)), by).t()) || !(position::rewardIsAssociate(book, js::or(book.get(k::sales), || js::arrays::new(0)), by)) { js::cat(&[by, s!(" is not an associate with a reward opening")]) } else { if js::arrays::some(js::or(js::or(book.get(k::PEOPLE), || js::objects::new(0)).get(k::banned), || js::arrays::new(0)), &|x: V, _: f64| -> bool { (x.t() && js::same(x.get(k::id), by)) && !(x.get(k::lifted).t()) }) { js::cat(&[by, s!(" is banned")]) } else { if position::standDown(book.get(k::sales), by).t() { js::cat(&[by, s!(" stood down as an associate on "), position::standDown(book.get(k::sales), by)]) } else { if position::r3Link(book, r.get(k::code)).t() { js::cat(&[r.get(k::code), s!(" already has a first week filed")]) } else { if !(js::regex::test(r"^\d{4}-\d{2}-\d{2}$", "", js::or(TODAY, || EMPTY).text())) { s!("the fold has no day to start it") } else { NULL } } } } } } } } };
                if why.t() { js::arrays::push_to(js::on(entry.get(k::does), k::push), js::cat(&[s!("file no first week for "), r.get(k::code), s!(" under "), by, s!(": "), why])); } else {
                    js::objects::set(entry.get(k::roster), k::intro, js::objects::lit(&[k::by, k::since, k::days], &[by, TODAY, V::num(position::R3_DAYS)]));
                    js::arrays::push_to(js::on(entry.get(k::does), k::push), js::cat(&[s!("file "), r.get(k::code), s!("'s first week, "), V::num(position::R3_DAYS), s!(" days from "), TODAY, s!(", for "), by, s!("'s reward: their orders placed in it count toward "), by, s!("'s step once paid in full")]));
                }
            }
        } else if it.get(k::collection).is(s!("priceset")) {
            /* A PRICE EDIT MOVES NO STOCK AND NO CASH. It REPLACES that product's entry in
                     PRICE_SET rather than merging into it, so the form on the desk is the whole statement of
                     what he wants the board to be and a price he cleared is actually cleared. */
            let prod: V = js::or(r.get(k::product), || s!("salt"));
            if !(js::at(js::or(book.get(k::PRODUCTS), || js::objects::new(0)), prod).t()) {
                js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::cat(&[prod, s!(" is not a product on this book")])]));
                continue 'c22;
            }
            js::objects::set(entry, k::priceset, js::objects::lit(&[k::product, k::prices, k::hide], &[prod, js::or(r.get(k::prices), || js::objects::new(0)), js::or(r.get(k::hide), || js::arrays::new(0))]));
            let n: f64 = js::arrays::length(js::objects::keys_of(js::or(r.get(k::prices), || js::objects::new(0))));
            js::arrays::push_to(js::on(entry.get(k::does), k::push), js::cat(&[s!("set "), V::num(n), s!(" price"), if n == 1.0 { EMPTY } else { s!("s") }, s!(" on the "), prod, s!(" board"), if js::or(r.get(k::hide), || js::arrays::new(0)).get(k::length).t() { js::cat(&[s!(" and hide "), js::arrays::join(r.get(k::hide), s!(", ")), s!(" unit")]) } else { EMPTY }, s!("; it moves no stock and no cash")]));
        } else if it.get(k::collection).is(s!("repayment")) {
            /* A REPAYMENT IS WRITTEN ON ITS LOAN, named by rid, and the loan settles when nothing is left owing.
                     Earlier repayments of the same loan in this batch count, so two approvals cannot repay it twice. */
            let loan: V = js::arrays::find(js::or(book.get(k::loans), || js::arrays::new(0)), &|l: V, _: f64| -> bool { l.t() && js::same(l.get(k::rid), r.get(k::loan)) });
            if !loan.t() {
                js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::cat(&[s!("no loan "), r.get(k::loan), s!(" is on the book")])]));
                continue 'c22;
            }
            if loan.get(k::status).is(s!("settled")) {
                js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::cat(&[s!("loan "), r.get(k::loan), s!(" is already settled")])]));
                continue 'c22;
            }
            let cashL: bool = loan.get(k::form).is(s!("cash"));
            let amt: f64 = if cashL { r.get(k::rm).n() } else { r.get(k::kg).n() };
            let paid: f64 = js::arrays::reduce_n(js::or(loan.get(k::repaid), || js::arrays::new(0)), &|a: f64, x: V, _: f64| -> f64 { a + js::or0(if cashL { x.get(k::rm).n() } else { x.get(k::kg).n() }) }, 0.0) + js::arrays::reduce_n(js::arrays::filter(out.get(k::items), &|e: V, _: f64| -> bool { e.get(k::repay).t() && js::same(e.get(k::repay).get(k::rid), r.get(k::loan)) }), &|a: f64, e: V, _: f64| -> f64 { a + js::or0(if cashL { e.get(k::repay).get(k::rm).n() } else { e.get(k::repay).get(k::kg).n() }) }, 0.0);
            let owed: f64 = js::fix((if cashL { loan.get(k::valueRM).n() } else { loan.get(k::valueKg).n() }) - paid, 2);
            if !(amt > 0.0) || (amt > (owed + 0.005)) {
                js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::cat(&[s!("repays "), V::num(amt), s!(" against "), V::num(owed), s!(" still owing on "), r.get(k::loan)])]));
                continue 'c22;
            }
            /* cleared by their sales, it takes only the credit their margin has earned, less earlier clears of the batch: the reservation fault above
                     (E.entryReservationFault on the resource entry, which carries by "sales") is that check, on a cash loan to an associate or a partner alone. Here a
                     word that is neither is refused, since the resource entry carries no other word. */
            let bySales: bool = r.get(k::by).is(s!("sales"));
            if !r.get(k::by).nil() && !bySales {
                js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::cat(&[s!("a repayment is in cash or goods, or cleared by sales; "), r.get(k::by), s!(" is neither")])]));
                continue 'c22;
            }
            let settles: bool = (owed - amt) < 0.005;
            js::objects::set(entry, k::repay, { let t_33 = js::objects::new(6); js::objects::set(t_33, k::rid, r.get(k::loan)); js::objects::set(t_33, k::date, r.get(k::date)); js::objects::set(t_33, k::kg, if cashL { NULL } else { V::num(amt) }); js::objects::set(t_33, k::rm, if cashL { V::num(amt) } else { NULL }); js::objects::set(t_33, k::settles, V::bool(settles)); js::objects::assign(t_33, if bySales { js::objects::lit(&[k::by], &[s!("sales")]) } else { js::objects::new(0) }); t_33 });
            js::arrays::push_to(js::on(entry.get(k::does), k::push), js::cat(&[s!("record the "), if bySales { s!("clearing by their sales") } else { s!("repayment") }, s!(" on loan "), r.get(k::loan), if settles { s!(" and settle it") } else { js::cat(&[s!(", leaving "), V::num(js::fix(owed - amt, 2)), s!(" owing")]) }, if bySales { s!("; it moves no cash and is a cost of the loan") } else { EMPTY }]));
            if !cashL {
                js::arrays::push_to(js::on(out.get(k::moves), k::push), js::objects::lit(&[k::product, k::kg, k::who, k::when], &[js::or(loan.get(k::product), || s!("salt")), if loan.get(k::direction).is(s!("in")) { V::num(-amt) } else { V::num(amt) }, js::cat(&[if loan.get(k::direction).is(s!("in")) { s!("repaid to ") } else { s!("repaid by ") }, loan.get(k::party)]), js::or(r.get(k::date), || TODAY)]));
            }
        } else if it.get(k::collection).is(s!("place")) {
            /* where parties are on the map, as points; checked against the book it folds into */
            let codes: V = js::objects::keys_of(js::or(r.get(k::places), || js::objects::new(0)));
            let off: V = js::arrays::filter(codes, &|c: V, _: f64| -> bool { !(js::arrays::includes(js::or(book.get(k::roster), || js::arrays::new(0)), c)) });
            if !(js::t(js::arrays::length(codes))) || js::t(js::arrays::length(off)) {
                js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), if js::t(js::arrays::length(codes)) { js::cat(&[js::arrays::join(off, s!(" and ")), s!(" is not on the roster")]) } else { s!("a place entry names no party") }]));
                continue 'c22;
            }
            js::objects::set(entry, k::place, r.get(k::places));
            js::arrays::push_to(js::on(entry.get(k::does), k::push), js::cat(&[s!("file "), js::arrays::join(codes, s!(", ")), s!(" as "), if js::arrays::length(codes) == 1.0 { s!("a point") } else { s!("points") }, s!(" on the map, about a kilometre each")]));
        } else if it.get(k::collection).is(s!("tierset")) {
            /* a customer's held figure for each product, checked against the book it folds into; a null clears it */
            let codes: V = js::objects::keys_of(js::or(r.get(k::tiers), || js::objects::new(0)));
            let off: V = js::arrays::filter(codes, &|c: V, _: f64| -> bool { !(js::arrays::includes(js::or(book.get(k::roster), || js::arrays::new(0)), c)) || position::isBucket(c) });
            let pairs: V = js::arrays::flat_map(codes, &|c: V, _: f64| -> V {
                js::arrays::map(js::objects::entries_of(if js::at(r.get(k::tiers), c).t() && js::is_object(js::at(r.get(k::tiers), c)) { js::at(r.get(k::tiers), c) } else { js::objects::new(0) }), &|t_34: V, _: f64| -> V {
                    let p: V = js::item(t_34, 0);
                    let v: V = js::item(t_34, 1);
                    js::arrays::of(&[c, p, v])
                })
            });
            let noProd: V = js::arrays::filter(codes, &|c: V, _: f64| -> bool { !(js::arrays::some(pairs, &|x: V, _: f64| -> bool { js::same(js::nth(x, 0.0), c) })) });
            let offP: V = js::arrays::filter(pairs, &|x: V, _: f64| -> bool { !(js::at(js::or(book.get(k::PRODUCTS), || js::objects::new(0)), js::nth(x, 1.0)).t()) });
            let bad: V = js::arrays::filter(pairs, &|x: V, _: f64| -> bool { (!js::nth(x, 2.0).is_null() && !(oldLift(it, js::nth(x, 1.0), js::nth(x, 2.0)))) && !(tierOk(js::nth(x, 1.0), js::nth(x, 2.0))) });
            if (((!(js::t(js::arrays::length(codes))) || js::t(js::arrays::length(off))) || js::t(js::arrays::length(noProd))) || js::t(js::arrays::length(offP))) || js::t(js::arrays::length(bad)) {
                js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), if !(js::t(js::arrays::length(codes))) { s!("a % entry names no customer") } else { if js::t(js::arrays::length(off)) { js::cat(&[js::arrays::join(off, s!(" and ")), s!(" is not a customer on the roster")]) } else { if js::t(js::arrays::length(noProd)) { js::cat(&[s!("the % entry for "), js::arrays::join(noProd, s!(" and ")), s!(" names no product")]) } else { if js::t(js::arrays::length(offP)) { js::cat(&[js::arrays::join(js::arrays::map(offP, &|x: V, _: f64| -> V { js::nth(x, 1.0) }), s!(" and ")), s!(" is not a product on this book")]) } else { js::arrays::join(js::arrays::map(bad, &|x: V, _: f64| -> V {
                    js::cat(&[sayLift(js::nth(x, 2.0)), if js::arrays::includes(js::on(driftBooks(), k::includes), js::nth(x, 1.0)) { notPct(js::nth(x, 1.0)) } else { s!(" is not held per customer on this book") }])
                }), s!(" and ")) } } } }]));
                continue 'c22;
            }
            let oldTs: V = js::arrays::filter(pairs, &|x: V, _: f64| -> bool { oldLift(it, js::nth(x, 1.0), js::nth(x, 2.0)) });
            let keptTs: V = js::arrays::filter(pairs, &|x: V, _: f64| -> bool { !(oldLift(it, js::nth(x, 1.0), js::nth(x, 2.0))) });
            let keptTiers: V = js::objects::new(0);
            for t_36 in js::arrays::Iter::of(keptTs) {
                let c: V = js::item(t_36, 0);
                let p: V = js::item(t_36, 1);
                let v: V = js::item(t_36, 2);
                js::put({ let (t_37, t_38) = (keptTiers, c); let t_39 = js::or(js::at(keptTiers, c), || js::objects::new(0)); js::put(t_37, t_38, t_39); t_39 }, p, v);
            }
            js::objects::set(entry, k::tiers, if js::t(js::arrays::length(keptTs)) { keptTiers } else { js::objects::new(0) });
            if js::t(js::arrays::length(keptTs)) {
                js::arrays::push_to(js::on(entry.get(k::does), k::push), js::cat(&[s!("set "), js::arrays::join(js::arrays::map(keptTs, &|t_40: V, _: f64| -> V {
                    let c: V = js::item(t_40, 0);
                    let p: V = js::item(t_40, 1);
                    let v: V = js::item(t_40, 2);
                    js::cat(&[c, s!("'s "), p, s!(" figure to "), sayLift(v)])
                }), s!(", "))]));
            }
            for c in js::arrays::Iter::of(js::arrays::listed(js::sets::set_of(js::arrays::map(oldTs, &|x: V, _: f64| -> V { js::nth(x, 0.0) })))) {
                js::arrays::push_to(js::on(entry.get(k::does), k::push), oldLiftNote(c, js::arrays::map(js::arrays::filter(oldTs, &|x: V, _: f64| -> bool { js::same(js::nth(x, 0.0), c) }), &|x: V, _: f64| -> V { js::nth(x, 1.0) }), oldWhy(it, js::nth(js::arrays::find(oldTs, &|x: V, _: f64| -> bool { js::same(js::nth(x, 0.0), c) }), 1.0), js::nth(js::arrays::find(oldTs, &|x: V, _: f64| -> bool { js::same(js::nth(x, 0.0), c) }), 2.0)), UNDEF));
            }
        } else if it.get(k::collection).is(s!("edit")) && js::arrays::includes(position::MARKET_KINDS(), r.get(k::kind)) {
            /* his market switch or a re-anchored Median point, a MARKET document entry (the price band's version 2); a re-run finds it filed by its moment and does nothing */
            if (!r.get(k::product).is_text() || !(js::regex::test(r"^\d{4}-\d\d-\d\d$", "", js::or(r.get(k::from), || EMPTY).text()))) || !r.get(k::at).is_text() {
                js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), s!("a market edit names its book, its day and its moment")]));
                continue 'c22;
            }
            if r.get(k::kind).is(s!("anchor")) && !((((r.get(k::q).n() > 0.0) && (r.get(k::x).n() > 0.0)) && r.get(k::x).n().is_finite()) && (r.get(k::price).n() > 0.0)) {
                js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), s!("a Median point names its size, its price and its multiple")]));
                continue 'c22;
            }
            js::objects::set(entry, k::market, js::objects::assign_all(js::objects::lit(&[k::kind, k::product, k::from, k::at], &[r.get(k::kind), r.get(k::product), r.get(k::from), r.get(k::at)]), &[if r.get(k::kind).is(s!("anchor")) { js::objects::lit(&[k::q, k::x, k::price], &[V::num(r.get(k::q).n()), V::num(r.get(k::x).n()), V::num(r.get(k::price).n())]) } else { js::objects::new(0) }, if r.get(k::outside).t() { js::objects::lit(&[k::outside], &[r.get(k::outside)]) } else { js::objects::new(0) }]));
            js::arrays::push_to(js::on(entry.get(k::does), k::push), if r.get(k::kind).is(s!("anchor")) { js::cat(&[s!("re-anchor the "), r.get(k::product), s!(" Median at "), r.get(k::q), s!(" unit to "), r.get(k::price), s!(" ("), js::fixed(r.get(k::x).n(), 4), s!(" times the COGS Floor) from "), r.get(k::from)]) } else { js::cat(&[s!("switch the "), r.get(k::product), s!(" market move "), if r.get(k::kind).is(s!("marketOn")) { s!("on") } else { s!("off") }, s!(" from "), r.get(k::from)]) });
        } else if it.get(k::collection).is(s!("edit")) && js::arrays::includes(position::CONTACT_KINDS(), r.get(k::kind)) {
            /* a note on a party or a delivery mark on a lot, ONE row appended to `contacts`, nothing else moved. The same check the Worker and the drafter ran
                     (E.contactFault) is run again over the book it folds into, since a lot can be re-keyed or a code retired between the draft and the fold. The row's day is the day of its moment, and a rid
                     is refused whatever the row says. */
            let t_42 = r;
            let how: V = js::must(t_42, k::how).get(k::how);
            let date: V = t_42.get(k::date);
            let at: V = t_42.get(k::at);
            let rids: V = t_42.get(k::rids);
            let booked_seq: V = t_42.get(k::booked_seq);
            let tap_fallback: V = t_42.get(k::tap_fallback);
            let said: V = js::objects::without(t_42, &[k::how, k::date, k::at, k::rids, k::booked_seq, k::tap_fallback]);
            let fault: V = if !(position::klDayOf(at).t()) || !js::same(how, if r.get(k::kind).is(s!("lotMark")) { s!("delivery") } else { s!("note") }) { s!("A contact row carries its kind, its day and its moment.") } else { position::contactFault(said, js::objects::lit(&[k::roster, k::purchases], &[js::or(book.get(k::roster), || js::arrays::new(0)), js::or(book.get(k::purchases), || js::arrays::new(0))])) };
            if fault.t() {
                js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), fault]));
                continue 'c22;
            }
            js::objects::set(entry, k::contact, position::contactRow(said, at));
            js::arrays::push_to(js::on(entry.get(k::does), k::push), if r.get(k::kind).is(s!("lotMark")) { js::cat(&[s!("file a delivery mark on "), r.get(k::lot), s!(" from "), r.get(k::party), s!(" in the contact log")]) } else { js::cat(&[s!("file a note on "), r.get(k::party), s!(" in the contact log")]) });
        } else if it.get(k::collection).is(s!("edit")) {
            /* S5f-5: a hand edit of one open refund (Ask A). It is checked against the book it folds into, since the refund can be paid, removed or closed between the draft and the fold. */
            let hit: V = position::editRefunds(book.get(k::customerRefunds), r);
            if !(js::arrays::includes(js::arrays::of(&[s!("refundPaid"), s!("refundRemove")]), r.get(k::kind))) {
                js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::cat(&[r.get(k::kind), s!(" is not an edit this fold takes")])]));
                continue 'c22;
            }
            if js::arrays::length(hit) != 1.0 {
                js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), if js::t(js::arrays::length(hit)) { js::cat(&[V::num(js::arrays::length(hit)), s!(" open refunds of "), r.get(k::amount), s!(" to "), r.get(k::party), s!(" of "), r.get(k::since), s!(" match, so the edit does not say which")]) } else { js::cat(&[s!("no open refund of "), r.get(k::amount), s!(" to "), r.get(k::party), s!(" of "), r.get(k::since), s!(" is on the book")]) }]));
                continue 'c22;
            }
            if r.get(k::kind).is(s!("refundPaid")) && !(js::regex::test(r"^\d{4}-\d\d-\d\d$", "", js::or(r.get(k::paidOn), || EMPTY).text())) {
                js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), s!("a refund marked paid needs the day it went back (YYYY-MM-DD)")]));
                continue 'c22;
            }
            js::objects::set(entry, k::edit, js::objects::lit(&[k::kind, k::party, k::since, k::amount, k::paidOn, k::note], &[r.get(k::kind), r.get(k::party), r.get(k::since), V::num(r.get(k::amount).n()), js::or(r.get(k::paidOn), || NULL), js::or(r.get(k::note), || NULL)]));
            js::arrays::push_to(js::on(entry.get(k::does), k::push), if r.get(k::kind).is(s!("refundPaid")) { js::cat(&[s!("mark the "), r.get(k::amount), s!(" refund to "), r.get(k::party), s!(" of "), r.get(k::since), s!(" paid on "), r.get(k::paidOn)]) } else { js::cat(&[s!("remove the "), r.get(k::amount), s!(" refund to "), r.get(k::party), s!(" of "), r.get(k::since), s!(", which the book no longer owes")]) });
        } else if it.get(k::collection).is(s!("rename")) {
            /* checked again against the book it folds into, since a code can be taken or retired
                     between the draft and the fold. What moves is the engine's renamePairs, as on the card. */
            let roster: V = js::or(book.get(k::roster), || js::arrays::new(0));
            if !(js::arrays::includes(js::on(roster, k::includes), r.get(k::from))) {
                js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::cat(&[r.get(k::from), s!(" is not on the roster, so there is nothing to rename")])]));
                continue 'c22;
            }
            if (position::isBucket(r.get(k::from)) || !(r.get(k::to).t())) || js::same(r.get(k::to), r.get(k::from)) {
                js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::cat(&[r.get(k::from), s!(" to "), r.get(k::to), s!(" is not a rename this fold takes")])]));
                continue 'c22;
            }
            let pairs: V = position::renamePairs(roster, r.get(k::from), r.get(k::to));
            let taken: V = js::arrays::filter(js::arrays::map(pairs, &|x: V, _: f64| -> V { js::nth(x, 1.0) }), &|c: V, _: f64| -> bool { js::arrays::includes(roster, c) });
            if js::t(js::arrays::length(taken)) {
                js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::cat(&[js::arrays::join(taken, s!(" and ")), s!(" already belongs to another party")])]));
                continue 'c22;
            }
            let pinned: V = js::arrays::filter(js::arrays::map(pairs, &|x: V, _: f64| -> V { js::nth(x, 0.0) }), &|c: V, _: f64| -> bool { js::funcs::call(pinnedInMaster, &[c]).t() });
            if js::t(js::arrays::length(pinned)) {
                js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::cat(&[js::arrays::join(pinned, s!(" and ")), s!(" is written into the desk's own code, which a fold never edits, so this rename is left for a hand fold")])]));
                continue 'c22;
            }
            js::objects::set(entry, k::rename, js::objects::lit(&[k::from, k::to, k::pairs, k::geo], &[r.get(k::from), r.get(k::to), pairs, js::or(r.get(k::geo), || NULL)]));
            js::arrays::push_to(js::on(entry.get(k::does), k::push), js::cat(&[s!("re-key "), js::arrays::join(js::arrays::map(pairs, &|x: V, _: f64| -> V { js::cat(&[js::nth(x, 0.0), s!(" to "), js::nth(x, 1.0)]) }), s!(" and ")), s!(" wherever the book holds the code, after every other row in this batch; notes and history keep the old code")]));
            js::arrays::push_to(entry.get(k::does), s!("move the statement account to the new code, its username unchanged, with any place override and the suite's fixtures"));
        } else {
            js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[it.get(k::id), js::cat(&[s!("unknown collection "), it.get(k::collection)])]));
            continue 'c22;
        }
        {
            while tagged < out.get(k::moves).get(k::length).n() {
                js::host::turn();
                js::sets::map_set(MOVE_OF(), js::nth(out.get(k::moves), tagged), it.get(k::id));
                tagged = tagged + 1.0;
            }
        }
        js::arrays::push_to(out.get(k::items), entry);
        if it.get(k::collection).is(s!("roster")) && js::sets::has(registrationIds, it.get(k::id)) { js::sets::add(plannedRegistrations, it.get(k::id)); }
        if resourceEntry.t() { js::arrays::push_to(reservedEntries, resourceEntry); }
    }
    /* A TRIP IS STAGED TOGETHER. A refused row of a trip holds back its siblings in this batch, so the row that
         carries the delivery is never left behind while the others land with no charge. They stay staged with it. */
    let tripOf: V = js::sets::map_of(js::arrays::map(rows, &|it: V, _: f64| -> V { js::arrays::of(&[it.get(k::id), js::and(if it.get(k::collection).is(s!("sales")) { it.get(k::row) } else { FALSE }, || it.get(k::row).get(k::trip))]) }));
    let held: V = js::sets::set_of(js::arrays::filter(js::arrays::map(out.get(k::refused), &|x: V, _: f64| -> V { js::sets::map_get(tripOf, x.get(k::id)) }), &|a0: V, _: f64| -> bool { a0.t() }));
    if js::t(js::sets::count(held)) {
        js::objects::set(out, k::items, js::arrays::filter(out.get(k::items), &|e: V, _: f64| -> bool {
            let tr: V = js::and(if e.get(k::append).is(s!("sales")) { e.get(k::row) } else { FALSE }, || e.get(k::row).get(k::trip));
            if !tr.t() || !js::sets::has(held, tr) { return true; }
            js::arrays::push_to(js::on(out.get(k::refused), k::push), js::objects::lit(&[k::id, k::why], &[e.get(k::id), js::cat(&[s!("another row of trip "), tr, s!(" was refused, so this one waits with it")])]));
            return false;
        }));
        js::objects::set(out, k::moves, js::arrays::filter(out.get(k::moves), &|m: V, _: f64| -> bool { !(m.get(k::trip).t() && js::sets::has(held, m.get(k::trip))) }));
    }
    js::sets::add(PLANNED(), out);
    return out;
}) }

/* what a planned batch does to a book (applyBatch: a clone of it, and the argument untouched): the rows in plan order, then the renames, then the roll (a count is its own row, a roll
   is for what physically moved). Returns { ok: true, book, plan, folded, newest, moves, renames }, or { ok: false, problems } when the plan refuses anything
   or a new row has no note; the arguments are untouched. */
pub fn applyBatch(book0: V, staged: V, notes: V, ctx: V) -> V { js::tidy(|| -> V {
    let book: V = js::objects::clone(book0);
    let st: V = js::objects::clone(staged);
    let p: V = planBatch(book, st, notes, ctx);
    /* all or nothing, as the fold has always been: a refusal, or a new row with no note, folds nothing */
    let problems: V = js::arrays::map(p.get(k::refused), &|x: V, _: f64| -> V { js::cat(&[x.get(k::id), s!(": "), x.get(k::why)]) });
    for it in js::arrays::Iter::of(p.get(k::items)) {
        let n: V = js::and(js::and(notes, || notes.get(k::rows)), || js::at(notes.get(k::rows), it.get(k::id)));
        if (it.get(k::append).is(s!("sales")) || it.get(k::append).is(s!("purchases"))) && (!n.t() || !(js::text::trim(js::or(n.get(k::note), || EMPTY).text()).t())) { js::arrays::push_to(problems, js::cat(&[it.get(k::id), s!(": a new row needs a note")])); }
    }
    if js::t(js::arrays::length(problems)) { return js::objects::lit(&[k::ok, k::problems], &[FALSE, problems]); }
    return js::objects::assign_all(js::objects::lit(&[k::ok], &[TRUE]), &[applyInto(book, p, st, notes, ctx)]);
}) }

/* the salt fallback rate (see applyInto): the engine's stockBasis on the book as it stands, null with no salt count stated */
pub fn stockCostOf(book: V) -> V { js::tidy(|| -> V {
    let saltOpening: V = js::or(js::or(book.get(k::PROD_OPENING), || js::objects::new(0)).get(k::salt), || NULL);
    let saltCount: V = if saltOpening.t() && !saltOpening.get(k::stated).nil() { saltOpening.get(k::stated) } else { book.get(k::STATED_STOCK) };
    return if !saltCount.nil() { position::stockBasis(js::arrays::filter(js::or(book.get(k::purchases), || js::arrays::new(0)), &|r: V, _: f64| -> bool { prodOf(r).is(s!("salt")) }), saltCount.n(), saltOpening).get(k::rate) } else { NULL };
}) }

/* THE ASSOCIATE REWARD UNIT, RAISED BY THE FOLD. Once the switch is taken (REWARD names times and since, and
   the book states REWARD_OPEN), after every entry:
   - a party the engine now reads as an associate with no opening (an appointment, a ref or an R2 on a sale, an introduction) opens
     that day on what the count before the switch reads for them, so no lump is raised on their next payment;
   - for the party a salt sale entry touched, due is the walk's crossings less every reward row already on the book for them
     (rewardOf, cancelled ones included, so a re-run adds nothing and a row he cancels is not raised again), and each due unit is
     appended as its own row, at the crossing day's landed cost (Ask 9): goodwill and rebate, settled by the reward, so no price
     reader counts it. rewardOf is the row that crossed, never recomputed. A departed associate gets none until they return;
   - a reward row the walk no longer earns (an undone payment) is flagged STALE in the moves, never withdrawn: he removes it from
     the Book by hand, never cancels it, since a cancelled reward row still counts;
   - when this entry hands salt over to them, each reward row waiting whose own order is now handed over in full goes with it
     (deliveredQty 1, its day and handover), and its unit leaves the shelf through unitMoves, which applyEntry adds to the roll: a
     reward raised after its order went out rides on their next salt handover (Ask 4). */
/* THE LOYALTY UNIT, RAISED BY THE SAME FOLD. For a customer the walk is the engine's
   loyaltyWalk, a unit at every 20 salt units bought at or above their price, and the unit is a GIFT (goodwill, total nought, no rebate), so
   no reader takes it for a redemption against what they hold, and it is an expense at the crossing day's landed cost, as a gift is. The
   due, the hand-cancelled row, the STALE flag and the delivery with the order are the associate's, on rows marked loyal: each count reads
   its own rows (rewardOf and loyal, or rewardOf and not), so neither due reads the other's. A departed customer gets none until they return. */
pub fn rewardEngineBook(book: V, scheme: V) -> V {
    return js::objects::lit(&[k::sales, k::purchases, k::state], &[js::or(book.get(k::sales), || js::arrays::new(0)), js::or(book.get(k::purchases), || js::arrays::new(0)), { let t_45 = js::objects::copy(book, 2); js::objects::set(t_45, k::REWARD, scheme); js::objects::assign(t_45, if scheme.get(k::terms).t() { js::objects::lit(&[k::TERMS], &[scheme.get(k::terms)]) } else { js::objects::new(0) }); t_45 }]);
}

pub fn rewardFold(book: V, it: V, c: V, unitMoves: V) {
    let _r = js::Region::new();
    let scheme: V = c.get(k::reward);
    if !scheme.t() { return; }
    let eb: V = rewardEngineBook(book, scheme);
    let assoc: bool = !(!(book.get(k::REWARD_OPEN).t())) && !(!(position::rewardScheme(eb, UNDEF).t()));
    if !assoc && !(position::loyalScheme(eb).t()) { return; }
    let day: V = js::or(js::or(js::or(js::or(js::and(it.get(k::pay), || it.get(k::pay).get(k::date)), || js::and(c.get(k::appended), || c.get(k::appended).get(k::date))), || js::and(js::and(c.get(k::src), || c.get(k::src).get(k::row)), || c.get(k::src).get(k::row).get(k::date))), || c.get(k::today)), || NULL);
    if assoc {
        'c46: for code in js::arrays::Iter::of(js::arrays::listed(js::sets::set_of(js::arrays::filter(js::or(book.get(k::roster), || js::arrays::new(0)), &|x: V, _: f64| -> bool { x.is_text() && !position::isBucket(x) })))) {
            /* who is an associate is asked by itself. The whole account (every sale and lot) was worked for each code with no opening (67 of 83 on the live book) only to read that
                   one word of it, for every entry, and a view replays this for each open entry; a book with no configured reward is still refused by the opening's own error below */
            if js::at(book.get(k::REWARD_OPEN), code).t() || !(position::rewardIsAssociate(eb.get(k::state), eb.get(k::sales), code)) { continue 'c46; }
            let o: V = position::rewardOpening(eb, code, day);
            if o.get(k::error).t() { continue 'c46; }
            js::put(book.get(k::REWARD_OPEN), code, o);
            js::arrays::push_to(js::on(c.get(k::moves), k::push), js::cat(&[s!("reward opening: "), code, s!(" opens on "), o.get(k::earned), s!(" unit earned and "), V::num(js::round(o.get(k::share).n() * 100.0)), s!("% of the next, "), day]));
        }
    }
    let touched: V = if it.get(k::target).t() && !it.get(k::dir).is(s!("BUY")) { it.get(k::target) } else { if it.get(k::append).is(s!("sales")) { c.get(k::appended) } else { NULL } };
    if !touched.t() || !prodOf(touched).is(s!("salt")) { return; }
    let code: V = position::ownerCode(touched.get(k::customer));
    /* R3 (plan version 6): a referee's row in their first week runs their introducer's walk too, and so does a row a live unit of another's
         names, so a redate out of the week, an undo or a cancellation is flagged STALE at once (Fable's review) */
    let others: V = if assoc { js::arrays::listed(js::sets::set_of(js::arrays::filter(js::arrays::concat(js::arrays::of(&[position::r3Of(eb, touched)]), &[js::arrays::map(js::arrays::filter(book.get(k::sales), &|s: V, _: f64| -> bool { (((s.t() && touched.get(k::rid).t()) && js::same(s.get(k::rewardOf), touched.get(k::rid))) && !(s.get(k::loyal).t())) && !(s.get(k::cancelled).t()) }), &|s: V, _: f64| -> V { position::ownerCode(s.get(k::customer)) })]), &|x: V, _: f64| -> bool { x.t() && !js::same(x, code) }))) } else { js::arrays::new(0) };
    let link: V = if assoc { position::r3Link(eb.get(k::state), code) } else { NULL };
    let near: V = js::and(js::and(link, || V::bool(touched.get(k::date).is_text())), || V::bool(js::lt(touched.get(k::date), js::arrays::slice(js::dates::to_iso(js::dates::new(js::date_parse(js::cat(&[position::r3Until(link), s!("T00:00:00Z")])) + (30.0 * 86400000.0))), 0.0, 10.0))));
    if (link.t() && near.t()) && !(position::r3In(link, touched.get(k::date))) {
        js::arrays::push_to(js::on(c.get(k::moves), k::push), js::cat(&[s!("R3: "), js::or(touched.get(k::rid), || s!("this order")), s!(" of "), code, s!(" is dated "), js::or(touched.get(k::date), || s!("nowhere")), s!(", outside their first week from "), link.get(k::since), s!(", so it counts nothing for "), link.get(k::by)]));
    } else if link.t() && js::arrays::includes(others, link.get(k::by)) {
        /* under a partner introducer, from the scheme's partner day, a first-week row counts only over the day's Median
               stamped on it at its size (the engine's overMedian), and the line says so */
        let nil: bool = !(position::overMedian(position::partnerGate(eb, link.get(k::by)), touched));
        js::arrays::push_to(js::on(c.get(k::moves), k::push), if nil { js::cat(&[s!("R3: "), js::or(touched.get(k::rid), || s!("this order")), s!(" of "), code, s!(" is in their first week from "), link.get(k::since), s!(", but "), if stampedAt(touched) { s!("at or under the day's Median at its size") } else { s!("with no Median stamp at its size") }, s!(" it counts nothing toward "), link.get(k::by), s!("'s step")]) } else { js::cat(&[s!("R3: "), js::or(touched.get(k::rid), || s!("this order")), s!(" of "), code, s!(" is in their first week from "), link.get(k::since), s!(", so it counts toward "), link.get(k::by), s!("'s step once paid in full")]) });
    }
    if !assoc || !(position::rewardIsAssociate(eb.get(k::state), eb.get(k::sales), code)) {
        loyalFold(book, eb, code, day, touched, c, unitMoves);
        for by in js::arrays::Iter::of(others) { assocFold(book, eb, by, day, touched, c, unitMoves); }
        return;
    }
    assocFold(book, eb, code, day, touched, c, unitMoves);
    for by in js::arrays::Iter::of(others) { assocFold(book, eb, by, day, touched, c, unitMoves); }
}

pub fn assocFold(book: V, eb: V, code: V, day: V, touched: V, c: V, unitMoves: V) {
    let _r = js::Region::new();
    let acc: V = position::rewardAccount(eb, code, UNDEF, UNDEF);
    if acc.get(k::error).t() || !(acc.get(k::associate).t()) { return; }
    let walk: V = position::rewardWalk(eb, code, UNDEF);
    if !walk.t() || walk.get(k::error).t() { return; }
    let mine = move |s: V| -> bool { !(!(((s.t() && s.get(k::rewardOf).t()) && !(s.get(k::loyal).t())) && js::same(position::ownerCode(s.get(k::customer)), code))) };
    let seen: V = js::objects::new(0);
    'c49: for cr in js::arrays::Iter::of(walk.get(k::crossings)) {
        js::put(seen, cr.get(k::rid), js::add(js::or(js::at(seen, cr.get(k::rid)), || V::num(0.0)), V::num(1.0)));
        if js::arrays::length(js::arrays::filter(book.get(k::sales), &|s: V, _: f64| -> bool { mine(s) && js::same(s.get(k::rewardOf), cr.get(k::rid)) })) >= js::at(seen, cr.get(k::rid)).n() { continue 'c49; }
        let cost: f64 = js::fix(cr.get(k::rate).n(), 2);
        let of: V = js::arrays::find(book.get(k::sales), &|s: V, _: f64| -> bool { s.t() && js::same(s.get(k::rid), cr.get(k::rid)) });
        let r3: V = if of.t() && !js::same(position::ownerCode(of.get(k::customer)), code) { position::ownerCode(of.get(k::customer)) } else { NULL };
        let row: V = js::objects::lit(&[k::customer, k::product, k::qty, k::total, k::cost, k::cash, k::settledRM, k::rebate, k::rebateKg, k::goodwill, k::deliveredQty, k::date, k::rewardOf, k::auto, k::given, k::road, k::note], &[code, s!("salt"), V::num(1.0), V::num(cost), V::num(cost), V::num(0.0), V::num(cost), TRUE, V::num(1.0), TRUE, V::num(0.0), day, cr.get(k::rid), TRUE, cr.get(k::given), s!("fold"), js::cat(&[s!("<b>REWARD UNIT: 1 UNIT OF SALT TO "), code, s!(" AT COST, NO CHARGE.</b> Their margin on their own buying and resale reached the step of "), cr.get(k::step), s!(" ("), walk.get(k::times), s!(" units at "), cr.get(k::rate), s!(" landed on "), cr.get(k::day), s!(") with "), cr.get(k::rid), if r3.t() { js::cat(&[s!(", an order of "), r3, s!(" in their first week (R3)")]) } else { EMPTY }, s!(", paid in full. Raised by the fold at "), V::num(cost), s!(" and settled by the reward, so it is cost and not revenue; it goes with "), if r3.t() { js::cat(&[s!("their next salt handover once "), cr.get(k::rid), s!(" is handed over in full")]) } else { js::cat(&[cr.get(k::rid), s!("'s delivery, or with their next salt order where that has gone")]) }, s!(". "), cr.get(k::given), s!(" was given under their own price since the last reward (his information only).")])]);
        js::objects::set(row, k::rid, js::funcs::call(js::funcs::call(c.get(k::nextRid), &[book.get(k::sales), s!("s")]), &[V::num(1.0)]));
        js::arrays::push_to(book.get(k::sales), row);
        js::arrays::push_to(js::on(c.get(k::moves), k::push), js::cat(&[s!("reward unit: "), row.get(k::rid), s!(", 1 unit to "), code, s!(" at "), V::num(cost), s!(", for "), cr.get(k::rid)]));
    }
    /* a partner's row on or after the day with no Median stamp at its size counts nothing, and the fold says so from
         its mint, paid or not (Fable's review): his own, his -R resale, or a referee's in its first week for him */
    let gate: V = position::partnerGate(eb, code);
    if ((gate.t() && touched.t()) && touched.get(k::rid).t()) && unstampedFor(eb, gate, code, touched) {
        js::arrays::push_to(js::on(c.get(k::moves), k::push), js::cat(&[s!("partner: "), touched.get(k::rid), s!(" of "), position::ownerCode(touched.get(k::customer)), s!(" carries no Median stamp at its size, so it counts nothing toward "), code, s!("'s reward")]));
    }
    /* and a unit whose order the gate now leaves out says why (Fable's review), never that its payment was undone */
    rewardFollow(book, code, walk.get(k::crossings), &|a0: V| -> bool { mine(a0) }, touched, day, c, unitMoves, s!("reward"), Some(&|rid: V, ord: V| -> V { js::tidy_page!({
        let ord: f64 = ord.n();
        if js::arrays::includes(js::or(walk.get(k::gatedFriend), || js::arrays::new(0)), rid) { s!("its order sits under the day's Median, which counts nothing for a partner's order for a friend") } else { if js::arrays::includes(js::or(walk.get(k::gated), || js::arrays::new(0)), rid) { s!("its order sits at or under the day's Median, which counts nothing for a partner") } else { if js::arrays::includes(js::or(walk.get(k::unstamped), || js::arrays::new(0)), rid) { s!("its order carries no Median stamp at its size, which counts nothing for a partner") } else { if (js::or(walk.get(k::gated), || js::arrays::new(0)).get(k::length).t() || js::or(walk.get(k::unstamped), || js::arrays::new(0)).get(k::length).t()) && (crossesUngated(eb, code, rid) >= ord) { s!("an earlier order of theirs now counts nothing at or under the day's Median, so this one no longer reaches the step") } else { s!("its payment was undone, or its order was changed or cancelled") } } } }
    }) }));
    /* a loyalty unit raised while they were a customer still goes with its order (Fable's review): the delivery alone, no walk to flag it by */
    rewardFollow(book, code, NULL, &|s: V| -> bool {
        js::region_page!();
        !(!(((s.t() && s.get(k::rewardOf).t()) && s.get(k::loyal).t()) && js::same(position::ownerCode(s.get(k::customer)), code)))
    }, touched, day, c, unitMoves, s!("loyalty"), None);
}

/* a row carries the day's Median at its own size (medRM, medQty; the drafter's stamp) */
pub fn stampedAt(s: V) -> bool { (!!s.t() && (s.get(k::medRM).n() > 0.0)) && (js::abs(s.get(k::medQty).n() - s.get(k::qty).n()) <= 0.0004) }

/* Fable's re-check: how many times the walk with the gate off (no party named a partner) still crosses on this order (0 when the walk errs), read
   only when a STALE line is said */
pub fn crossesUngated(eb: V, code: V, rid: V) -> f64 {
    let _r = js::Region::new();
    let off: V = js::objects::merge(&[eb, js::objects::lit(&[k::state], &[js::objects::merge(&[eb.get(k::state), js::objects::lit(&[k::partners], &[js::arrays::new(0)])])])]);
    let w: V = position::rewardWalk(off, code, UNDEF);
    return if !w.t() || w.get(k::error).t() { 0.0 } else { js::arrays::length(js::arrays::filter(js::or(w.get(k::crossings), || js::arrays::new(0)), &|x: V, _: f64| -> bool { js::same(x.get(k::rid), rid) })) };
}

/* Fable's review: a row read for a partner's walk (his own, his -R resale, a referee's in its first week for him), priced, dated on or after the
   scheme's partner day, with no Median stamp at its size: what the walk lists as `unstamped` once paid, said here from the row's mint */
pub fn unstampedFor(eb: V, gate: V, code: V, s: V) -> bool {
    let _r = js::Region::new();
    if ((((!s.t() || !prodOf(s).is(s!("salt"))) || s.get(k::rewardOf).t()) || s.get(k::loyal).t()) || s.get(k::goodwill).t()) || s.get(k::cancelled).t() { return false; }
    if ((!s.get(k::date).is_text() || !(s.get(k::date).t())) || js::lt(s.get(k::date), gate.get(k::since))) || stampedAt(s) { return false; }
    return js::same(position::ownerCode(s.get(k::customer)), code) || js::same(position::r3Of(eb, s), code);
}

pub fn loyalFold(book: V, eb: V, code: V, day: V, touched: V, c: V, unitMoves: V) {
    let _r = js::Region::new();
    if js::arrays::some(js::or(js::or(book.get(k::PEOPLE), || js::objects::new(0)).get(k::departed), || js::arrays::new(0)), &|p: V, _: f64| -> bool { p.t() && js::same(p.get(k::id), code) }) { return; }
    let walk: V = position::loyaltyWalk(eb, code, js::or(js::or(c.get(k::today), || day), || UNDEF));
    if !walk.t() || !(walk.get(k::walks).t()) { return; }
    let mine = move |s: V| -> bool { !(!(((s.t() && s.get(k::rewardOf).t()) && s.get(k::loyal).t()) && js::same(position::ownerCode(s.get(k::customer)), code))) };
    let lots: V = js::arrays::filter(js::or(book.get(k::purchases), || js::arrays::new(0)), &|p: V, _: f64| -> bool { prodOf(p).is(s!("salt")) });
    let seen: V = js::objects::new(0);
    'c50: for cr in js::arrays::Iter::of(walk.get(k::crossings)) {
        js::put(seen, cr.get(k::rid), js::add(V::num(1.0), js::or(js::at(seen, cr.get(k::rid)), || V::num(0.0))));
        let had: f64 = js::arrays::length(js::arrays::filter(book.get(k::sales), &|s: V, _: f64| -> bool { mine(s) && js::same(s.get(k::rewardOf), cr.get(k::rid)) }));
        if had >= js::at(seen, cr.get(k::rid)).n() { continue 'c50; }
        let lc: V = position::latestCogs(lots, cr.get(k::day));
        let rate: f64 = if lc.t() && (lc.get(k::rate).n() > 0.0) { lc.get(k::rate).n() } else { 0.0 };
        if !(rate > 0.0) {
            js::arrays::push_to(js::on(c.get(k::moves), k::push), js::cat(&[s!("loyalty unit for "), cr.get(k::rid), s!(" not raised: no landed cost of salt on "), cr.get(k::day)]));
            continue 'c50;
        }
        let cost: f64 = js::fix(rate, 2);
        let row: V = js::objects::lit(&[k::customer, k::product, k::qty, k::total, k::cost, k::cash, k::goodwill, k::deliveredQty, k::date, k::rewardOf, k::auto, k::loyal, k::road, k::note], &[code, s!("salt"), V::num(1.0), V::num(0.0), V::num(cost), V::num(0.0), TRUE, V::num(0.0), day, cr.get(k::rid), TRUE, TRUE, s!("fold"), js::cat(&[s!("<b>LOYALTY UNIT: 1 UNIT OF SALT TO "), code, s!(" AT COST, NO CHARGE.</b> Their salt bought at or above their own price, paid in full, reached "), walk.get(k::every), s!(" units with "), cr.get(k::rid), s!(" on "), cr.get(k::day), s!(". Raised by the fold at "), V::num(cost), s!(", the landed cost that day, as a gift, so it is cost and not revenue; it goes with "), cr.get(k::rid), s!("'s delivery, or with their next salt order where that has gone.")])]);
        js::objects::set(row, k::rid, js::funcs::call(js::funcs::call(c.get(k::nextRid), &[book.get(k::sales), s!("s")]), &[V::num(1.0)]));
        js::arrays::push_to(book.get(k::sales), row);
        js::arrays::push_to(js::on(c.get(k::moves), k::push), js::cat(&[s!("loyalty unit: "), row.get(k::rid), s!(", 1 unit to "), code, s!(" at "), V::num(cost), s!(", for "), cr.get(k::rid)]));
    }
    let why = move |rid: V| -> V { js::tidy_page!({
        let r: V = js::arrays::find(walk.get(k::rows), &|x: V, _: f64| -> bool { js::same(x.get(k::rid), rid) });
        return if !r.t() { s!("its payment was undone or the order cancelled") } else { if r.get(k::why).is(s!("under")) { s!("the order is now under their price") } else { if r.get(k::why).t() { js::cat(&[s!("they were paused that day ("), r.get(k::why), s!(")")]) } else { s!("it counts once more") } } };
    }) };
    rewardFollow(book, code, walk.get(k::crossings), &|a0: V| -> bool { mine(a0) }, touched, day, c, unitMoves, s!("loyalty"), Some(&|a0: V, _: V| -> V { why(a0) }));
}

/* what both units share once raised: a live row past what its walk earns on its order is flagged STALE, per order, never withdrawn; and the
   handover that takes salt to them delivers each unit waiting whose own order is handed over in full, its unit off the shelf through unitMoves */
pub fn rewardFollow(book: V, code: V, crossings: V, mine: &dyn Fn(V) -> bool, touched: V, day: V, c: V, unitMoves: V, what: V, whyOf: Option<&dyn Fn(V, V) -> V>) {
    let live: V = js::arrays::filter(book.get(k::sales), &|s: V, _: f64| -> bool { mine(s) && !(s.get(k::cancelled).t()) });
    let per: V = js::objects::new(0);
    if crossings.t() { for x in js::arrays::Iter::of(crossings) { js::put(per, x.get(k::rid), js::add(js::or(js::at(per, x.get(k::rid)), || V::num(0.0)), V::num(1.0))); } }
    /* the line says the two counts the fold compared, what the walk earns on the order and every live unit naming it
         (taken once, not the running place), the reason, and the action; the unit's place goes to the reason */
    let held: V = js::objects::new(0);
    let stand: V = js::objects::new(0);
    for s in js::arrays::Iter::of(live) { js::put(stand, s.get(k::rewardOf), js::add(js::or(js::at(stand, s.get(k::rewardOf)), || V::num(0.0)), V::num(1.0))); }
    let units = move |k: V| -> V { if js::is_n(k, 1.0) { s!("1 unit") } else { js::cat(&[k, s!(" units")]) } };
    let stands = move |k: V| -> V { if js::is_n(k, 1.0) { s!("1 stands") } else { js::cat(&[k, s!(" stand")]) } };
    if crossings.t() {
        for s in js::arrays::Iter::of(live) {
            js::put(held, s.get(k::rewardOf), js::add(js::or(js::at(held, s.get(k::rewardOf)), || V::num(0.0)), V::num(1.0)));
            if js::gt(js::at(held, s.get(k::rewardOf)), js::or(js::at(per, s.get(k::rewardOf)), || V::num(0.0))) {
                js::arrays::push_to(js::on(c.get(k::moves), k::push), js::cat(&[s!("STALE "), what, s!(" on "), s.get(k::rid), s!(": "), s.get(k::rewardOf), s!(" now earns "), units(js::or(js::at(per, s.get(k::rewardOf)), || V::num(0.0))), s!(" and "), stands(js::at(stand, s.get(k::rewardOf))), s!(" on it, because "), js::called(whyOf)(s.get(k::rewardOf), js::at(held, s.get(k::rewardOf))), s!("; remove "), s.get(k::rid), s!(" from the Book by hand, never cancel it")]));
            }
        }
    }
    if js::arrays::some(js::or(c.get(k::entryMoves), || js::arrays::new(0)), &|m: V, _: f64| -> bool { ((m.t() && m.get(k::product).is(s!("salt"))) && (m.get(k::kg).n() < 0.0)) && js::same(position::ownerCode(m.get(k::who)), code) }) {
        'c54: for s in js::arrays::Iter::of(js::arrays::filter(book.get(k::sales), &|x: V, _: f64| -> bool { (mine(x) && !(x.get(k::cancelled).t())) && !(x.get(k::deliveredQty).n() > 0.009) })) {
            let of: V = js::arrays::find(book.get(k::sales), &|x: V, _: f64| -> bool { x.t() && js::same(x.get(k::rid), s.get(k::rewardOf)) });
            if !of.t() || (position::txDeliv(of).n() < (js::or0(of.get(k::qty).n()) - 0.009)) { continue 'c54; }
            js::objects::set(s, k::deliveredQty, V::num(1.0));
            js::objects::set(s, k::deliveredOn, day);
            if touched.get(k::handover).t() { js::objects::set(s, k::handover, touched.get(k::handover)); }
            js::arrays::push_to(unitMoves, js::objects::lit(&[k::product, k::kg, k::who, k::when], &[s!("salt"), V::num(-(1.0)), code, day]));
            js::arrays::push_to(js::on(c.get(k::moves), k::push), js::cat(&[what, s!(" unit "), s.get(k::rid), s!(" handed over to "), code, s!(" with "), js::or(touched.get(k::rid), || s!("this order"))]));
        }
    }
}

/* ONE PLANNED ITEM BOOKED INTO THE BOOK: the body of the fold's loop, shared by applyInto (a batch) and applyEntry (one entry). c = { src, n, notes, stockCost, nextRid, moves, renames }:
   the staged item, its notes row, the batch notes, the salt fallback rate, the rid minter, and the two lists it adds to (refund words; renames, applied last by the caller). */
pub fn bookItem(book: V, it: V, c: V) {
    let _r = js::Region::new();
    let t_55 = c;
    let src: V = js::must(t_55, k::src).get(k::src);
    let n: V = t_55.get(k::n);
    let notes: V = t_55.get(k::notes);
    let stockCost: V = t_55.get(k::stockCost);
    let nextRid: V = t_55.get(k::nextRid);
    let moves: V = t_55.get(k::moves);
    let renames: V = t_55.get(k::renames);
    if it.get(k::target).t() {
        let whose: V = if !it.get(k::dir).is(s!("BUY")) { position::ownerCode(it.get(k::target).get(k::customer)) } else { NULL };
        applyAmend(it.get(k::target), it.get(k::pay), it.get(k::dir), js::or(js::text::trim(js::or(n.get(k::note), || EMPTY).text()), || UNDEF));
        /* a cancelled order that was paid for is a payable, recorded exactly
                 like an overpayment. This sits after applyAmend rather than inside it because applyAmend
                 is handed a ROW and the payable belongs to the BOOK, and it covers BOTH roads to a
                 cancelled sale, the Cancellation kind and a Correction setting the flag, because it asks
                 the row what it is rather than asking the amendment what it was called. */
        if !it.get(k::dir).is(s!("BUY")) {
            js::objects::set(book, k::customerRefunds, js::or(book.get(k::customerRefunds), || js::arrays::new(0)));
            let rec: V = position::refundOnCancel(book.get(k::customerRefunds), it.get(k::target), js::or(js::and(it.get(k::pay), || it.get(k::pay).get(k::date)), || NULL));
            if rec.t() { js::arrays::push_to(js::on(moves, k::push), js::cat(&[s!("refund payable: "), rec.get(k::party), s!(" "), rec.get(k::amount)])); }
            /* AND A ROW PAID PAST WHAT IT COMES TO, by the same rule asked of the row: a close at what was
                       handed over or an amendment of an agreed order under what they paid, which the desk held or refused until
                       now, and a payment over the row. The engine measures it against every refund the rid already carries. */
            let over: V = position::refundOnOverpay(book.get(k::customerRefunds), it.get(k::target), js::or(js::and(it.get(k::pay), || it.get(k::pay).get(k::date)), || NULL));
            if over.t() {
                js::arrays::push_to(js::on(moves, k::push), js::cat(&[s!("refund payable: "), over.get(k::party), s!(" "), over.get(k::amount), s!(", paid past what the row comes to")]));
            }
            /* and a refund the row no longer owes is flagged, never withdrawn: he removes it in ledger/book.json */
            let stale: f64 = position::refundStale(book.get(k::customerRefunds), it.get(k::target));
            if js::t(stale) {
                js::arrays::push_to(js::on(moves, k::push), js::cat(&[s!("STALE refund on "), it.get(k::target).get(k::rid), s!(": "), V::num(stale), s!(" of its open refunds is no longer owed; remove it in ledger/book.json")]));
            }
        }
        /* the shelf's figure is an amount per unit; the order's cost is absolute, so it is the shelf times the order's units. */
        /* A PENDING ORDER ALSO GOES OUT BY A CORRECTION, which raises deliveredQty and moves no kg,
                 and s183 and s196 went live that way with no cost, blanking the gross margin. Goods out is the test. */
        /* A SALE IS COSTED AT COGS OFF THE LATEST PURCHASE, the engine's latestCogs over that
                 book's lots landed on or before the movement, as the drafter costs one; the shelf's rate stays for a gift or a
                 reward, and for salt where no lot has landed. */
        if (!it.get(k::dir).is(s!("BUY")) && ((it.get(k::pay).get(k::kg).n() > 0.009) || (js::or0(it.get(k::target).get(k::deliveredQty).n()) > 0.009))) && it.get(k::target).get(k::cost).nil() {
            let gift: bool = !(!(it.get(k::target).get(k::goodwill).t() || it.get(k::target).get(k::rebate).t()));
            let lc: V = if gift { NULL } else { position::latestCogs(js::arrays::filter(js::or(book.get(k::purchases), || js::arrays::new(0)), &|r: V, _: f64| -> bool { js::same(prodOf(r), prodOf(it.get(k::target))) }), js::or(js::or(js::and(it.get(k::pay), || it.get(k::pay).get(k::date)), || it.get(k::target).get(k::date)), || NULL)) };
            if lc.t() { js::objects::set(it.get(k::target), k::cost, V::num(js::fix(lc.get(k::rate).n() * it.get(k::target).get(k::qty).n(), 2))); } else if prodOf(it.get(k::target)).is(s!("salt")) && !stockCost.nil() { js::objects::set(it.get(k::target), k::cost, V::num(js::fix(stockCost.n() * it.get(k::target).get(k::qty).n(), 2))); } else if !gift && js::arrays::some(js::or(book.get(k::purchases), || js::arrays::new(0)), &|r: V, _: f64| -> bool {
                (((js::same(prodOf(r), prodOf(it.get(k::target))) && position::poLive(r)) && (position::poRecvUnits(r).n() > 0.0001)) && js::is_n(r.get(k::total), 0.0)) && !(js::gt(js::or(js::or(r.get(k::receivedOn), || r.get(k::date)), || EMPTY), js::or(js::or(js::and(it.get(k::pay), || it.get(k::pay).get(k::date)), || it.get(k::target).get(k::date)), || s!("9999"))))
            }) { js::objects::set(it.get(k::target), k::cost, V::num(0.0)); }
        }
        /* A COST THE CORRECTION SETS STANDS: the notes may not move it back to the shelf rate */
        if (!n.get(k::cost).nil() && !((it.get(k::pay).t() && it.get(k::pay).get(k::fields).t()) && !it.get(k::pay).get(k::fields).get(k::cost).nil())) && !isBooked(src) { js::objects::set(it.get(k::target), k::cost, V::num(n.get(k::cost).n())); }
        /* the step was written inside applyAmend before either fill above, so a movement on a row the
                 shelf costs, or one the notes recost, takes its cost here, from the order's unit cost as it now stands. */
        {
            let last: V = js::and(it.get(k::target).get(k::amend), || js::nth(it.get(k::target).get(k::amend), it.get(k::target).get(k::amend).get(k::length).n() - 1.0));
            if ((last.t() && (js::or0(last.get(k::kg).n()) > 0.0001)) && !it.get(k::target).get(k::cost).nil()) && (it.get(k::target).get(k::qty).n() > 0.0) { js::objects::set(last, k::cost, V::num(js::fix(position::txUnitCost(it.get(k::target), UNDEF).n() * last.get(k::kg).n(), 2))); }
        }
        if n.get(k::rowNote).t() { js::objects::set(it.get(k::target), k::note, js::cat(&[n.get(k::rowNote).text(), s!(" "), js::or(it.get(k::target).get(k::note), || EMPTY)])); }
        /* a restated size or goods takes their own price again, for the new size, off the
                 pricing snapshot the drafter read (the extract's PRICING); nothing prices from it. By a Modification too,
                 which restates the size and the total as newQty and newTotal and carries no fields, as the Median stamp below reads it */
        let f: V = js::and(it.get(k::pay), || it.get(k::pay).get(k::fields));
        let r#mod: bool = !(!(it.get(k::pay).t())) && it.get(k::pay).get(k::kind).is(s!("Modification"));
        /* A ROW MOVED TO SOMEBODY ELSE, by its party or its associate, takes the new owner's price and never the first one's (the laptop's finding of
                 12 Dec 2026: the lower of the two stood). A move is undone by hand (the engine's undoOf), so a row moved back takes that owner's card again */
        let moved: bool = !it.get(k::dir).is(s!("BUY")) && !js::same(position::ownerCode(it.get(k::target).get(k::customer)), whose);
        if (!it.get(k::dir).is(s!("BUY")) && (moved || (c.get(k::pricing).t() && ((f.t() && (((!f.get(k::qty).nil() || !f.get(k::total).nil()) || !f.get(k::product).nil()) || !f.get(k::party).nil())) || r#mod)))) && !it.get(k::target).get(k::listRM).nil() {
            let card: V = pricing::cardAt(c.get(k::pricing), position::ownerCode(it.get(k::target).get(k::customer)), prodOf(it.get(k::target)), V::num(it.get(k::target).get(k::qty).n())).get(k::card);
            /* at the same size their price stands at what it was, the lower of that and the card today, so a market
                       move since Accept never reads an amended order as under their price; a new size takes the card today, as before */
            let was: V = if (!moved && (it.get(k::target).get(k::listQty).n() == it.get(k::target).get(k::qty).n())) && (it.get(k::target).get(k::listRM).n() > 0.0) { V::num(it.get(k::target).get(k::listRM).n()) } else { NULL };
            if ((prodOf(it.get(k::target)).is(s!("salt")) && !card.nil()) && card.n().is_finite()) && (card.n() > 0.0) {
                js::objects::set(it.get(k::target), k::listRM, V::num(js::fix(if !was.nil() { js::min(card.n(), was.n()) } else { card.n() }, 2)));
                js::objects::set(it.get(k::target), k::listQty, V::num(it.get(k::target).get(k::qty).n()));
            } else if !prodOf(it.get(k::target)).is(s!("salt")) || moved {
                js::drop_key(it.get(k::target), k::listRM);
                js::drop_key(it.get(k::target), k::listQty);
            }
        }
        /* and the day's Median it was stamped with (medRM, medQty): a restated size takes the Median for the new size off
                 the same snapshot, by a Correction or a Modification (Fable's review: newQty is a restated size too); at the same size, on a restated party,
                 or on a restated total alone, it stands; a row no longer salt loses it. A row with no stamp stays without. The step that moved it keeps what
                 it replaced (medWas, beside `was` as the one-off mark's oneOffWas is), so an undo of that step puts the stamp it had back (Fable's review) */
        let had: V = js::objects::lit(&[k::medRM, k::medQty], &[it.get(k::target).get(k::medRM), it.get(k::target).get(k::medQty)]);
        let last: V = js::and(it.get(k::target).get(k::amend), || js::nth(it.get(k::target).get(k::amend), it.get(k::target).get(k::amend).get(k::length).n() - 1.0));
        /* an undo of the step that moved the stamp puts back the one it replaced, whether or not the row holds a stamp now or a snapshot is to hand (Fable's re-check) */
        let back: V = if ((!it.get(k::dir).is(s!("BUY")) && f.t()) && js::whole(it.get(k::pay).get(k::undo))) && it.get(k::target).get(k::amend).t() { js::or(js::at(it.get(k::target).get(k::amend), it.get(k::pay).get(k::undo)), || js::objects::new(0)).get(k::medWas) } else { NULL };
        if ((back.t() && prodOf(it.get(k::target)).is(s!("salt"))) && (back.get(k::medRM).n() > 0.0)) && (js::abs(back.get(k::medQty).n() - it.get(k::target).get(k::qty).n()) <= 0.0004) {
            js::objects::set(it.get(k::target), k::medRM, V::num(back.get(k::medRM).n()));
            js::objects::set(it.get(k::target), k::medQty, V::num(back.get(k::medQty).n()));
            /* only a stamp the row held is kept (Fable's re-check): a row with none would write keys holding undefined, which the Book's canon reads as
                       null and JSON drops, so its tap check and a strict load would part */
            if ((last.t() && last.get(k::kind).is(s!("Correction"))) && !had.get(k::medRM).nil()) && (!js::same(it.get(k::target).get(k::medRM), had.get(k::medRM)) || !js::same(it.get(k::target).get(k::medQty), had.get(k::medQty))) { js::objects::set(last, k::medWas, had); }
        } else if ((!it.get(k::dir).is(s!("BUY")) && ((f.t() && ((!f.get(k::qty).nil() || !f.get(k::product).nil()) || !f.get(k::party).nil())) || r#mod)) && !it.get(k::target).get(k::medRM).nil()) && c.get(k::pricing).t() {
            if !prodOf(it.get(k::target)).is(s!("salt")) {
                js::drop_key(it.get(k::target), k::medRM);
                js::drop_key(it.get(k::target), k::medQty);
            } else if !(js::abs(it.get(k::target).get(k::medQty).n() - it.get(k::target).get(k::qty).n()) <= 0.0004) {
                let med: V = pricing::medianAt(c.get(k::pricing), s!("salt"), V::num(it.get(k::target).get(k::qty).n()));
                if (!med.nil() && med.n().is_finite()) && (med.n() > 0.0) {
                    js::objects::set(it.get(k::target), k::medRM, V::num(js::fix(med.n(), 2)));
                    js::objects::set(it.get(k::target), k::medQty, V::num(it.get(k::target).get(k::qty).n()));
                } else {
                    js::drop_key(it.get(k::target), k::medRM);
                    js::drop_key(it.get(k::target), k::medQty);
                }
            }
            if (last.t() && last.get(k::kind).is(s!("Correction"))) && (!js::same(it.get(k::target).get(k::medRM), had.get(k::medRM)) || !js::same(it.get(k::target).get(k::medQty), had.get(k::medQty))) { js::objects::set(last, k::medWas, had); }
        }
    } else if it.get(k::append).is(s!("sales")) || it.get(k::append).is(s!("purchases")) {
        let row: V = { let t_56 = js::objects::copy(src.get(k::row), 0); t_56 };
        /* A NEW SALE KEEPS THE DRAFTER'S COST. The drafter costs a sale at COGS off the latest purchase on or
                 before its date (cogsFor); the notes' cost moved the CE5-SA-R salt row of trip t1791145053619 back to the
                 shelf's 60 a unit from p035's 64. A notes cost is taken only where the draft carried none, or on a lot. */
        if (!n.get(k::cost).nil() && !(it.get(k::append).is(s!("sales")) && !src.get(k::row).get(k::cost).nil())) && !isBooked(src) { js::objects::set(row, k::cost, V::num(n.get(k::cost).n())); }
        js::objects::set(row, k::note, js::text::trim(n.get(k::note).text()));
        js::drop_key(row, k::rids);
        js::drop_key(row, k::booked_seq);
        js::drop_key(row, k::tap_fallback);
        js::objects::set(row, k::road, position::roadOf(src.get(k::entry), V::bool(it.get(k::append).is(s!("purchases")))));
        /* EVERY ROW GETS AN ID ON THE WAY IN. A row with no rid cannot be named by
                 the editor, so a fold that appended one without would put a row on the book that could
                 never be corrected. Minted by the same function tools/rid.mjs uses, so the two cannot
                 disagree about the shape, and never reused: it reads the highest already on the book. */
        js::objects::set(row, k::rid, js::funcs::call(js::funcs::call(nextRid, &[js::or(js::at(book, it.get(k::append)), || js::arrays::new(0)), if it.get(k::append).is(s!("sales")) { s!("s") } else { s!("p") }]), &[V::num(1.0)]));
        js::arrays::push_to(js::at(book, it.get(k::append)), row);
        js::objects::set(c, k::appended, row);
        /* AN ACCEPT THAT SPENT THEIR CREDIT closes the refunds it spent, oldest first, a part split
                 keeping its rid (the engine's setOffCredit); what no open refund covers is said, never booked */
        if it.get(k::append).is(s!("sales")) && (row.get(k::credit).n() > 0.004) {
            js::objects::set(book, k::customerRefunds, js::or(book.get(k::customerRefunds), || js::arrays::new(0)));
            let so: V = position::setOffCredit(book.get(k::customerRefunds), row, js::or(row.get(k::date), || NULL));
            if so.t() {
                for s in js::arrays::Iter::of(so.get(k::spent)) {
                    js::arrays::push_to(js::on(moves, k::push), js::cat(&[s!("credit set off: "), row.get(k::customer), s!(" "), s.get(k::amount), s!(" of the refund"), if s.get(k::rid).t() { js::cat(&[s!(" on "), s.get(k::rid)]) } else { EMPTY }, s!(", on "), row.get(k::rid), if s.get(k::whole).t() { EMPTY } else { s!(", the rest left open") }]));
                }
            }
            /* credit no open refund covers (a refund paid out by hand between the Accept and the fold) was never theirs to spend,
                       so it comes off the row's cash and credit, and the fold says so */
            if so.t() && so.get(k::short).t() {
                js::objects::set(row, k::credit, V::num(js::fix(row.get(k::credit).n() - so.get(k::short).n(), 2)));
                js::objects::set(row, k::cash, V::num(js::fix(js::max(0.0, js::or0(row.get(k::cash).n()) - so.get(k::short).n()), 2)));
                if !(row.get(k::credit).n() > 0.004) { js::drop_key(row, k::credit); }
                if row.get(k::paidOn).t() && (row.get(k::cash).n() < ((js::or0(row.get(k::total).n()) + js::or0(row.get(k::delivery).n())) - 0.005)) { js::drop_key(row, k::paidOn); }
                js::arrays::push_to(js::on(moves, k::push), js::cat(&[s!("CREDIT SHORT on "), row.get(k::rid), s!(": "), so.get(k::short), s!(" of its credit found no open refund of "), row.get(k::customer), s!(", so it comes off the row's cash; the order owes it")]));
            }
        }
    } else if it.get(k::count).t() {
        let c: V = it.get(k::count);
        if c.get(k::product).is(s!("salt")) { js::objects::set(book, k::STATED_STOCK, c.get(k::qty)); } else {
            js::put(book.get(k::PROD_OPENING), c.get(k::product), js::or(js::at(book.get(k::PROD_OPENING), c.get(k::product)), || js::objects::lit(&[k::qty, k::costPerKg, k::stated], &[V::num(0.0), NULL, NULL])));
            js::objects::set(js::at(book.get(k::PROD_OPENING), c.get(k::product)), k::stated, c.get(k::qty));
        }
        js::put(book.get(k::COUNT_ON), c.get(k::product), c.get(k::date));
        /* every count is kept; the leak is charged from the drift of the last three */
        js::objects::set(book, k::COUNTS, js::or(book.get(k::COUNTS), || js::arrays::new(0)));
        js::arrays::push_to(js::on(book.get(k::COUNTS), k::push), js::objects::lit(&[k::product, k::date, k::qty, k::was, k::drift], &[c.get(k::product), c.get(k::date), c.get(k::qty), if !c.get(k::was).nil() { c.get(k::was) } else { NULL }, if !c.get(k::drift).nil() { c.get(k::drift) } else { NULL }]));
        let sentence: V = js::cat(&[js::cat(&[s!("COUNTED AT "), notes.get(k::version), s!(" on "), c.get(k::date), s!(": the "), c.get(k::product), s!(" inventory held "), c.get(k::qty), s!(" against "), if !c.get(k::was).nil() { c.get(k::was) } else { s!("?") }, s!(" on the roll, a difference of "), if !c.get(k::drift).nil() { c.get(k::drift) } else { s!("?") }, s!(". A COUNT AND NOT A ROLL, so COUNT_ON."), c.get(k::product), s!(" moves to "), c.get(k::date), s!(".")]), if n.get(k::note).t() { js::cat(&[s!(" "), js::text::trim(n.get(k::note).text())]) } else { EMPTY }]);
        let key: V = if c.get(k::product).is(s!("salt")) { s!("STATED_STOCK") } else { s!("PROD_OPENING") };
        js::objects::set(book, k::NOTES, js::or(book.get(k::NOTES), || js::objects::new(0)));
        js::put(book.get(k::NOTES), key, js::arrays::concat(js::arrays::of(&[sentence]), &[js::or(js::at(book.get(k::NOTES), key), || js::arrays::new(0))]));
    } else if (it.get(k::append).is(s!("selfUseLog")) || it.get(k::append).is(s!("lostDemand"))) || it.get(k::append).is(s!("loans")) {
        let row: V = { let t_58 = js::objects::copy(src.get(k::row), 0); t_58 };
        if n.get(k::note).t() { js::objects::set(row, k::note, js::text::trim(n.get(k::note).text())); }
        js::drop_key(row, k::rids);
        js::drop_key(row, k::booked_seq);
        if it.get(k::append).is(s!("loans")) && !(row.get(k::rid).t()) { js::objects::set(row, k::rid, js::funcs::call(js::funcs::call(nextRid, &[js::or(book.get(k::loans), || js::arrays::new(0)), s!("l")]), &[V::num(1.0)])); }
        js::put(book, it.get(k::append), js::or(js::at(book, it.get(k::append)), || js::arrays::new(0)));
        js::arrays::push_to(js::at(book, it.get(k::append)), row);
    } else if it.get(k::repay).t() {
        /* the repayment is written on its loan, which settles when it is paid off */
        let rp: V = it.get(k::repay);
        let loan: V = js::arrays::find(js::or(book.get(k::loans), || js::arrays::new(0)), &|l: V, _: f64| -> bool { l.t() && js::same(l.get(k::rid), rp.get(k::rid)) });
        js::objects::set(loan, k::repaid, js::arrays::concat(js::on(js::or(loan.get(k::repaid), || js::arrays::new(0)), k::concat), &[js::arrays::of(&[if !rp.get(k::kg).nil() { js::objects::lit(&[k::date, k::kg], &[rp.get(k::date), rp.get(k::kg)]) } else { { let t_59 = js::objects::new(3); js::objects::set(t_59, k::date, rp.get(k::date)); js::objects::set(t_59, k::rm, rp.get(k::rm)); js::objects::assign(t_59, if rp.get(k::by).is(s!("sales")) { js::objects::lit(&[k::by], &[s!("sales")]) } else { js::objects::new(0) }); t_59 } }])]));
        if rp.get(k::settles).t() {
            js::objects::set(loan, k::status, s!("settled"));
            js::objects::set(loan, k::settledOn, rp.get(k::date));
        }
    } else if it.get(k::roster).t() {
        /* three writes, each guarded, because a re-run of a fold must add nothing twice.
                 The plan has already refused the duplicate cases; these guards are what makes the
                 apply itself idempotent, as refundOnCancel is. */
        let rr: V = it.get(k::roster);
        if rr.get(k::register).t() && !(js::arrays::includes(js::on(book.get(k::roster), k::includes), rr.get(k::code))) { js::arrays::push_to(js::on(book.get(k::roster), k::push), rr.get(k::code)); }
        if rr.get(k::geo).t() {
            js::objects::set(book, k::PLACED, js::or(book.get(k::PLACED), || js::objects::new(0)));
            js::put(book.get(k::PLACED), rr.get(k::code), rr.get(k::geo));
        }
        if rr.get(k::tiers).t() {
            js::objects::set(book, k::TIER_OF, js::or(book.get(k::TIER_OF), || js::objects::new(0)));
            js::put(book.get(k::TIER_OF), rr.get(k::code), js::objects::merge(&[js::at(book.get(k::TIER_OF), rr.get(k::code)), rr.get(k::tiers)]));
        }
        if rr.get(k::resell).t() && !(js::arrays::includes(js::on(book.get(k::roster), k::includes), rr.get(k::resell))) { js::arrays::push_to(js::on(book.get(k::roster), k::push), rr.get(k::resell)); }
        if rr.get(k::appoint).t() {
            js::objects::set(book, k::associates, js::or(book.get(k::associates), || js::arrays::new(0)));
            if !(js::arrays::includes(js::on(book.get(k::associates), k::includes), rr.get(k::code))) { js::arrays::push_to(js::on(book.get(k::associates), k::push), rr.get(k::code)); }
        }
        if rr.get(k::intro).t() {
            js::objects::set(book, k::INTRODUCTIONS, js::or(book.get(k::INTRODUCTIONS), || js::arrays::new(0)));
            if !(js::arrays::some(book.get(k::INTRODUCTIONS), &|e: V, _: f64| -> bool { (e.t() && js::same(e.get(k::by), rr.get(k::intro).get(k::by))) && js::same(e.get(k::customer), rr.get(k::code)) })) {
                js::arrays::push_to(js::on(book.get(k::INTRODUCTIONS), k::push), js::objects::lit(&[k::by, k::customer, k::since, k::days, k::note], &[rr.get(k::intro).get(k::by), rr.get(k::code), rr.get(k::intro).get(k::since), rr.get(k::intro).get(k::days), js::cat(&[s!("R3 by join link: "), rr.get(k::code), s!("'s orders placed in the "), rr.get(k::intro).get(k::days), s!(" days from "), rr.get(k::intro).get(k::since), s!(" count toward "), rr.get(k::intro).get(k::by), s!("'s reward step once paid in full.")])]));
            }
        }
        if rr.get(k::partner).t() {
            js::objects::set(book, k::partners, js::or(book.get(k::partners), || js::arrays::new(0)));
            if !(js::arrays::includes(js::on(book.get(k::partners), k::includes), rr.get(k::code))) { js::arrays::push_to(js::on(book.get(k::partners), k::push), rr.get(k::code)); }
        }
    } else if it.get(k::priceset).t() {
        let ps: V = it.get(k::priceset);
        js::objects::set(book, k::PRICE_SET, js::or(book.get(k::PRICE_SET), || js::objects::new(0)));
        js::put(book.get(k::PRICE_SET), ps.get(k::product), js::objects::lit(&[k::prices, k::hide], &[ps.get(k::prices), ps.get(k::hide)]));
        if n.t() && js::text::trim(js::or(n.get(k::note), || EMPTY).text()).t() {
            js::objects::set(book, k::NOTES, js::or(book.get(k::NOTES), || js::objects::new(0)));
            js::objects::set(book.get(k::NOTES), k::PRICE_SET, js::arrays::concat(js::arrays::of(&[js::text::trim(n.get(k::note).text())]), &[js::or(book.get(k::NOTES).get(k::PRICE_SET), || js::arrays::new(0))]));
        }
    } else if it.get(k::place).t() {
        js::objects::set(book, k::PLACED, js::or(book.get(k::PLACED), || js::objects::new(0)));
        js::objects::assign_all(book.get(k::PLACED), &[it.get(k::place)]);
    } else if it.get(k::tiers).t() {
        js::objects::set(book, k::TIER_OF, js::or(book.get(k::TIER_OF), || js::objects::new(0)));
        for t_61 in js::arrays::Iter::of(js::objects::entries_of(it.get(k::tiers))) {
            let c: V = js::item(t_61, 0);
            let t: V = js::item(t_61, 1);
            let now: V = js::objects::merge(&[js::at(book.get(k::TIER_OF), c), t]);
            js::arrays::for_each(js::objects::keys_of(now), &|p: V, _: f64| { if js::at(now, p).nil() { js::drop_key(now, js::key_of(p)); } });
            if js::t(js::arrays::length(js::objects::keys_of(now))) { js::put(book.get(k::TIER_OF), c, now); } else { js::drop_key(book.get(k::TIER_OF), js::key_of(c)); }
        }
    } else if it.get(k::market).t() {
        let mk: V = it.get(k::market);
        let doc: V = { let t_62 = if book.get(k::MARKET).t() && js::is_object(book.get(k::MARKET)) { book.get(k::MARKET) } else { js::objects::new(0) }; js::objects::set(book, k::MARKET, t_62); t_62 };
        let M: V = { let (t_63, t_64) = (doc, mk.get(k::product)); let t_65 = js::or(js::at(doc, mk.get(k::product)), || js::objects::new(0)); js::put(t_63, t_64, t_65); t_65 };
        let list: V = if mk.get(k::kind).is(s!("anchor")) { { let t_66 = js::or(M.get(k::anchors), || js::arrays::new(0)); js::objects::set(M, k::anchors, t_66); t_66 } } else { { let t_67 = js::or(M.get(k::switch), || js::arrays::new(0)); js::objects::set(M, k::switch, t_67); t_67 } };
        if !(js::arrays::some(list, &|x: V, _: f64| -> bool { x.t() && js::same(x.get(k::at), mk.get(k::at)) })) {
            js::arrays::push_to(js::on(list, k::push), if mk.get(k::kind).is(s!("anchor")) { js::objects::assign_all(js::objects::lit(&[k::q, k::x, k::price, k::from, k::at], &[mk.get(k::q), mk.get(k::x), mk.get(k::price), mk.get(k::from), mk.get(k::at)]), &[if mk.get(k::outside).t() { js::objects::lit(&[k::outside], &[mk.get(k::outside)]) } else { js::objects::new(0) }]) } else { js::objects::lit(&[k::on, k::from, k::at], &[V::bool(mk.get(k::kind).is(s!("marketOn"))), mk.get(k::from), mk.get(k::at)]) });
        }
    } else if it.get(k::contact).t() {
        let cr: V = it.get(k::contact);
        js::objects::set(book, k::contacts, js::or(book.get(k::contacts), || js::arrays::new(0)));
        if !(js::arrays::some(book.get(k::contacts), &|x: V, _: f64| -> bool { ((x.t() && js::same(x.get(k::at), cr.get(k::at))) && js::same(x.get(k::how), cr.get(k::how))) && js::same(x.get(k::party), cr.get(k::party)) })) { js::arrays::push_to(js::on(book.get(k::contacts), k::push), { let t_68 = js::objects::copy(cr, 0); t_68 }); }
    } else if it.get(k::edit).t() {
        let ed: V = it.get(k::edit);
        let hit: V = position::editRefunds(book.get(k::customerRefunds), ed);
        if js::arrays::length(hit) == 1.0 {
            if ed.get(k::kind).is(s!("refundPaid")) {
                js::objects::set(js::nth(js::nth(hit, 0.0), 0.0), k::paidOn, ed.get(k::paidOn));
                if ed.get(k::note).t() {
                    js::objects::set(js::nth(js::nth(hit, 0.0), 0.0), k::note, js::cat(&[if js::nth(js::nth(hit, 0.0), 0.0).get(k::note).t() { js::cat(&[js::nth(js::nth(hit, 0.0), 0.0).get(k::note), s!(" ")]) } else { EMPTY }, ed.get(k::note)]));
                }
            } else { js::arrays::splice(js::on(book.get(k::customerRefunds), k::splice), js::nth(js::nth(hit, 0.0), 1.0).n(), 1.0, &[]); }
        }
    } else if it.get(k::rename).t() { js::arrays::push_to(js::on(renames, k::push), it.get(k::rename)); }
}

/* S1d: ONE ENTRY BOOKED AT A TIME, the step applyInto folds over a batch. ctx = { nextRid, staged, notes, moves }, moves being this entry's own
   (movesOf(plan, it)). It books the item, then rolls the stated figure of each product the entry moved, at once: a count sets the figure, a move after it adds or
   takes off what stands, and a move before a count is overwritten by it. The salt fallback rate is read on the book before THIS entry. It writes no ROLLED sentence, renames
   nothing and sets neither QUEUE_COMMITTED nor the order of the rows: a wrapper does those once for a batch, from what this returns,
   { id, newest, moves (refund words), renames, rolls: [{ product, out, inn, from, to, uncounted }], entryMoves }.
   The order of the entries decides: a count and a move on one product give 10.5 for a sale then a count of 10.5, and 8.5 for the count then a sale of 2. */
pub fn applyEntry(book: V, it: V, ctx: V) -> V { js::tidy(|| -> V {
    let src: V = js::arrays::find(ctx.get(k::staged).get(k::approved), &|x: V, _: f64| -> bool { js::same(x.get(k::id), it.get(k::id)) });
    let n: V = js::or(js::and(ctx.get(k::notes).get(k::rows), || js::at(ctx.get(k::notes).get(k::rows), it.get(k::id))), || js::objects::new(0));
    let moves: V = js::arrays::new(0);
    let renames: V = js::arrays::new(0);
    let unitMoves: V = js::arrays::new(0);
    /* S4b: an entry the tap booked has its rids already (row.rids, in the order it minted them): the booking takes them in that order and mints only what it did not */
    let forced: V = if (src.t() && src.get(k::row).t()) && src.get(k::row).get(k::rids).is_arr() { js::arrays::slice(src.get(k::row).get(k::rids), 0.0, f64::INFINITY) } else { NULL };
    let nextRidFor: V = if forced.t() { js::funcs::new(Box::new(move |a: &[V]| -> V {
        let rows = js::arg(a, 0);
        let prefix = js::arg(a, 1);
        let f: V = js::funcs::call(ctx.get(k::nextRid), &[rows, prefix]);
        return js::funcs::new(Box::new(move |a: &[V]| -> V {
            let n = js::arg(a, 0);
            if forced.get(k::length).t() { js::arrays::shift(forced) } else { js::funcs::call(f, &[n]) }
        }));
    })) } else { ctx.get(k::nextRid) };
    let c: V = js::objects::lit(&[k::src, k::n, k::notes, k::stockCost, k::nextRid, k::moves, k::renames, k::reward, k::today, k::pricing, k::entryMoves], &[src, n, ctx.get(k::notes), stockCostOf(book), nextRidFor, moves, renames, js::or(ctx.get(k::reward), || NULL), js::or(ctx.get(k::today), || NULL), js::or(ctx.get(k::pricing), || NULL), js::or(ctx.get(k::moves), || js::arrays::new(0))]);
    bookItem(book, it, c);
    rewardFold(book, it, c, unitMoves);
    let entryMoves: V = js::arrays::concat(js::or(ctx.get(k::moves), || js::arrays::new(0)), &[unitMoves]);
    let rolls: V = js::arrays::new(0);
    for prod in js::arrays::Iter::of(js::arrays::listed(js::sets::set_of(js::arrays::map(entryMoves, &|m: V, _: f64| -> V { m.get(k::product) })))) {
        let ms: V = js::arrays::filter(entryMoves, &|m: V, _: f64| -> bool { js::same(m.get(k::product), prod) });
        let out: f64 = js::arrays::reduce_n(js::arrays::filter(ms, &|m: V, _: f64| -> bool { m.get(k::kg).n() < 0.0 }), &|a: f64, m: V, _: f64| -> f64 { a - m.get(k::kg).n() }, 0.0);
        let inn: V = js::arrays::reduce(js::arrays::filter(ms, &|m: V, _: f64| -> bool { m.get(k::kg).n() > 0.0 }), &|a: V, m: V, _: f64| -> V { js::add(a, m.get(k::kg)) }, V::num(0.0));
        let o: V = if prod.is(s!("salt")) { NULL } else { js::at(js::or(book.get(k::PROD_OPENING), || js::objects::new(0)), prod) };
        if prod.is(s!("salt")) {
            let from: V = book.get(k::STATED_STOCK);
            let to: f64 = r2(js::add(V::num(from.n() - out), inn).n());
            js::objects::set(book, k::STATED_STOCK, V::num(to));
            js::arrays::push_to(rolls, js::objects::lit(&[k::product, k::from, k::out, k::inn, k::to], &[prod, from, V::num(out), inn, V::num(to)]));
        } else if o.t() && !o.get(k::stated).nil() {
            let from: V = o.get(k::stated);
            let to: f64 = r2(js::add(V::num(from.n() - out), inn).n());
            js::objects::set(o, k::stated, V::num(to));
            js::arrays::push_to(rolls, js::objects::lit(&[k::product, k::from, k::out, k::inn, k::to], &[prod, from, V::num(out), inn, V::num(to)]));
        } else { js::arrays::push_to(rolls, js::objects::lit(&[k::product, k::from, k::out, k::inn, k::to, k::uncounted], &[prod, NULL, V::num(out), inn, NULL, TRUE])); }
    }
    return js::objects::lit(&[k::id, k::newest, k::moves, k::renames, k::rolls, k::entryMoves], &[it.get(k::id), it.get(k::id), moves, renames, rolls, entryMoves]);
}) }

/* S5 (the roster road): A RENAME ENTRY'S RE-KEY, the one place the fold's batch (applyInto) and the Book's tap run it. PLACED is a map keyed by code, so a point
   filed earlier moves with the code, and a new place moves it on. */
pub fn applyRename(book: V, rn: V) {
    let _r = js::Region::new();
    position::renameInBook(book, rn.get(k::pairs));
    if rn.get(k::geo).t() {
        js::objects::set(book, k::PLACED, js::or(book.get(k::PLACED), || js::objects::new(0)));
        js::put(book.get(k::PLACED), rn.get(k::to), rn.get(k::geo));
    }
}

/* S1d-ii: A BATCH IS ITS ENTRIES BOOKED IN EVENT ORDER, one applyEntry after another, on the book the caller owns and wants folded IN PLACE
   (tools/fold.mjs's apply, whose callers hold the book and its rows by identity): `book` is the caller's own working copy and `p` the plan made against it. Everything else goes
   through applyBatch. Each entry rolls the stated figure of what it moved at once, so a count stands and only the moves after it change it (sale then count 10.5, count then sale
   8.5); a rename applies where it stands, and an Add ID has booked before the trade that names it (the plan orders them). What is written once for the batch is the ROLLED
   sentence, the sum of every roll of a product, QUEUE_COMMITTED and the sort. */
pub fn applyInto(book: V, p: V, staged: V, notes: V, ctx: V) -> V { js::tidy(|| -> V {
    /* S4b: the rids the batch's booked rows carry count as taken for every rid minted here */
    let nextRid: V = rid::nextRidReserving(ctx.get(k::nextRid), staged);
    let sortBook: V = ctx.get(k::sortBook);
    let moves: V = js::arrays::new(0);
    let rolls: V = js::arrays::new(0);
    let entryMoves: V = js::arrays::new(0);
    let mut newest: V = js::or(book.get(k::QUEUE_COMMITTED), || EMPTY);
    let folded: V = js::arrays::new(0);
    let renames: V = js::arrays::new(0);
    for it in js::arrays::Iter::of(p.get(k::items)) {
        let r: V = applyEntry(book, it, js::objects::lit(&[k::nextRid, k::staged, k::notes, k::moves, k::reward, k::today, k::pricing], &[nextRid, staged, notes, movesOf(p, it), js::or(ctx.get(k::reward), || NULL), js::or(ctx.get(k::today), || NULL), js::or(ctx.get(k::pricing), || NULL)]));
        js::arrays::push_from(moves, r.get(k::moves));
        js::arrays::push_from(rolls, r.get(k::rolls));
        js::arrays::push_from(entryMoves, r.get(k::entryMoves));
        for rn in js::arrays::Iter::of(renames) { position::renameInBook(book, rn.get(k::pairs)); }
        for rn in js::arrays::Iter::of(r.get(k::renames)) {
            applyRename(book, rn);
            js::arrays::push_to(renames, rn);
        }
        if js::gt(r.get(k::newest), newest) { newest = r.get(k::newest); }
        js::arrays::push_to(folded, it.get(k::id));
    }
    /* THE ROLL NOTE: one sentence a product for the batch, the entries' rolls summed (from the first, to the last) */
    let byProd: V = js::objects::new(0);
    for m in js::arrays::Iter::of(entryMoves) {
        js::put(byProd, m.get(k::product), js::or(js::at(byProd, m.get(k::product)), || js::arrays::new(0)));
        js::arrays::push_to(js::at(byProd, m.get(k::product)), m);
    }
    'c74: for prod in js::arrays::Iter::of(js::objects::keys_of(byProd)) {
        let ms: V = js::at(byProd, prod);
        let rs: V = js::arrays::filter(rolls, &|x: V, _: f64| -> bool { js::same(x.get(k::product), prod) && !(x.get(k::uncounted).t()) });
        let out: f64 = js::arrays::reduce_n(js::arrays::filter(ms, &|m: V, _: f64| -> bool { m.get(k::kg).n() < 0.0 }), &|a: f64, m: V, _: f64| -> f64 { a - m.get(k::kg).n() }, 0.0);
        let inn: V = js::arrays::reduce(js::arrays::filter(ms, &|m: V, _: f64| -> bool { m.get(k::kg).n() > 0.0 }), &|a: V, m: V, _: f64| -> V { js::add(a, m.get(k::kg)) }, V::num(0.0));
        if !(js::t(js::arrays::length(rs))) {
            js::arrays::push_to(moves, js::objects::lit(&[k::product, k::from, k::out, k::inn, k::to, k::uncounted], &[prod, NULL, V::num(out), inn, NULL, TRUE]));
            continue 'c74;
        }
        let desc: V = js::arrays::join(js::arrays::map(ms, &|m: V, _: f64| -> V {
            js::cat(&[V::num(js::abs(m.get(k::kg).n())), s!(" unit "), if m.get(k::kg).n() < 0.0 { s!("to") } else { s!("from") }, s!(" "), m.get(k::who), s!(" on "), m.get(k::when)])
        }), s!(", "));
        let from: V = js::nth(rs, 0.0).get(k::from);
        let counted: bool = js::arrays::some(p.get(k::items), &|it: V, _: f64| -> bool { it.get(k::count).t() && js::same(it.get(k::count).get(k::product), prod) });
        /* a count of this product in the batch stands whatever came before it, so the note names the figure that stands, not the last roll's */
        let to: V = if counted { if prod.is(s!("salt")) { book.get(k::STATED_STOCK) } else { js::at(js::or(book.get(k::PROD_OPENING), || js::objects::new(0)), prod).get(k::stated) } } else { js::nth(rs, js::arrays::length(rs) - 1.0).get(k::to) };
        let sums: V = js::cat(&[from, if js::t(out) { js::cat(&[s!(" less "), V::num(r2(out))]) } else { EMPTY }, if inn.t() { js::cat(&[s!(" plus "), V::num(r2(inn.n()))]) } else { EMPTY }]);
        let sentence: V = js::cat(&[js::cat(&[s!("ROLLED AT "), notes.get(k::version), if prod.is(s!("salt")) { EMPTY } else { js::cat(&[s!(" ("), prod, s!(")")]) }, s!(": "), desc, s!(", ")]), if counted { js::cat(&[s!("from "), from, s!("; a count of this product came in this batch and stands, so the figure that now stands is "), to, s!(".")]) } else { js::cat(&[s!("so "), sums, s!(" is "), to, s!(".")]) }, s!(" A ROLL AND NOT A COUNT; COUNT_ON is untouched."), if prod.is(s!("salt")) && notes.get(k::stockNote).t() { js::cat(&[s!(" "), js::text::trim(notes.get(k::stockNote).text())]) } else { EMPTY }]);
        let key: V = if prod.is(s!("salt")) { s!("STATED_STOCK") } else { s!("PROD_OPENING") };
        js::objects::set(book, k::NOTES, js::or(book.get(k::NOTES), || js::objects::new(0)));
        js::put(book.get(k::NOTES), key, js::arrays::concat(js::arrays::of(&[sentence]), &[js::or(js::at(book.get(k::NOTES), key), || js::arrays::new(0))]));
        js::arrays::push_to(moves, js::objects::lit(&[k::product, k::from, k::out, k::inn, k::to], &[prod, from, V::num(out), inn, to]));
    }
    if newest.t() && js::gt(newest, js::or(book.get(k::QUEUE_COMMITTED), || EMPTY)) { js::objects::set(book, k::QUEUE_COMMITTED, newest); }
    js::funcs::call(sortBook, &[book]);
    return js::objects::lit(&[k::book, k::plan, k::folded, k::newest, k::moves, k::renames], &[book, p, folded, newest, moves, renames]);
}) }

/// What the module works out once, when the engine starts.
pub fn start() {
    unsafe { STATEMENT_KINDS__ = js::arrays::of(&[s!("customer"), s!("reseller"), s!("referral")]); }
    unsafe { ACCOUNT_KINDS__ = { let t_5 = js::arrays::new(2); js::arrays::extend(t_5, STATEMENT_KINDS()); js::arrays::push(t_5, s!("supplier")); t_5 }; }
}
/// What it keeps for one call alone: `v` in its place, and what stood there answered.
pub fn own(v: [V; 2]) -> [V; 2] { unsafe { [std::mem::replace(&mut MOVE_OF__, v[0]), std::mem::replace(&mut PLANNED__, v[1])] } }
