//! oneoff: A PRICE HE TYPES OUTSIDE THE BAND IS ASKED ONCE, THEN STANDS AS A MARKED ONE-OFF. On a book whose pricing rule carries a band, a goods
//! total he types at Accept, in an offer or in an amendment of an agreed order that is under the Floor or over the Ceiling at its size is refused once, saying
//! by how much and what it means in figures; sent again with his reason it goes through as any Accept or amendment does, and the sale's ROW carries `oneOff:
//! {why, side, by}`, the mark the evidence readers leave out (their usual, the suggested %). EVERY BOOK takes the under side the same way, asked once and then
//! marked with his reason; only a book with a band has a Ceiling to ask about.
//!
//! The reason is HIS text about HIS order. It lives on the entry, the draft, the ledger row and his own roads; nothing here is sent to the site, and no
//! customer's view of an order or statement names it.
//!
//! PURE, and it calls on no other module, so the taps (stages.rs), the drafter (src/drafter.js) and the booking law (apply.rs, which must not reach the
//! drafter) read one copy. Nothing under stmt/ imports it. It prices nothing: the Floor and the Ceiling are handed in (floorFor and bandFor of held.rs).

use crate::rt::{self as js, objects, regex, text, words::k, EMPTY, FALSE, NULL, TRUE, UNDEF, V};
use crate::{cat, obj, s};

pub fn rm(n: f64) -> V {
    if js::abs(n - js::round(n)) < 0.005 {
        text::of_number(js::round(n))
    } else {
        js::fixed(n, 2)
    }
}

/// a reason is one line of his, 3 to 120 characters once trimmed; no < or > (a note on this book can be drawn as markup) and no control character
pub const ONE_OFF_BAD: V = s!("the reason is one line of 3 to 120 characters, with no < or >");

pub fn lineOk(t: V) -> bool {
    let _r = js::Region::new();
    t.is_text()
        && t.same(t.trim())
        && t.get(k::length).n() >= 3.0
        && t.get(k::length).n() <= 120.0
        && !regex::test(r"[<>\u0000-\u001f\u007f\u2028\u2029]", "", t)
}

/// The reason a request carries: { why: null } with none, { why } trimmed, or { error } for anything that is not one.
pub fn reasonOf(b: V) -> V {
    if !b.t() || b.get(k::oneOff).is_undef() || b.get(k::oneOff).is_null() {
        return obj! { why: NULL };
    }
    let t = if b.get(k::oneOff).is_text() { b.get(k::oneOff).trim() } else { NULL };
    if lineOk(t) {
        obj! { why: t }
    } else {
        obj! { error: ONE_OFF_BAD }
    }
}

/// Where a goods total sits against the band at its size: null inside it, or with no Floor known AT the size (`fl` is floorFor's answer); else
/// { side, by, floor, ceiling }, amount to 2 dp. A book with no band (`band` null) has a Floor and no Ceiling, so only its under side is asked.
pub fn outsideBand(total: V, fl: V, band: V) -> V {
    if !fl.t() || !fl.get(k::exact).t() || !total.is_num() || !total.finite() {
        return NULL;
    }
    let floor: f64 = js::fix(fl.get(k::floor).n(), 2);
    let ceiling =
        if band.t() && band.get(k::ceiling).n().is_finite() && band.get(k::ceiling).n() > 0.0 { V::num(js::fix(band.get(k::ceiling).n(), 2)) } else { NULL };
    if total.n() < floor - 0.005 {
        return obj! { side: "under", by: js::fix(floor - total.n(), 2), floor, ceiling };
    }
    if !ceiling.nil() && total.gt(js::add(ceiling, 0.005)) {
        return obj! { side: "over", by: js::fix(total.n() - ceiling.n(), 2), floor, ceiling };
    }
    NULL
}

/// The refusal that asks: by how much, and what it means in figures. `underFloor` stays on the under side, for the readers that knew it.
/// A partner's own figure is held to his partner price at every size (the drafter's heldFor, `fl.held` "partner"),
/// and the words name it. Under it is a loss only where the figure is also under what the order costs (`fl.cost`, COGS at the size, which at 12.5
/// units is his price itself), and then the words say the loss. `floor` stays the Floor itself and his figure is `held`.
/// A partner's order for a friend, on his -R account from the scheme's friend day, is held to the middle price
/// (`fl.held` "friend", the Median Price at its size, a stated board's own price), named "their friend price" the same way.
pub fn bandRefusal(out: V, fl: V, qty: V) -> V {
    let partner = if out.get(k::side).is(s!("under")) && fl.t() && heldWords(fl.get(k::held)).t() { fl.get(k::held) } else { NULL };
    let typed: f64 = js::fix(out.get(k::floor).n() - out.get(k::by).n(), 2);
    let loss = if partner.t() && fl.get(k::cost).is_num() && fl.get(k::cost).finite() && typed < fl.get(k::cost).n() - 0.005 {
        V::num(js::fix(fl.get(k::cost).n() - typed, 2))
    } else {
        NULL
    };
    let error = if partner.t() {
        cat![
            rm(out.get(k::by).n()),
            " under ",
            heldWords(partner),
            " of ",
            rm(out.get(k::floor).n()),
            " at ",
            qty,
            " unit",
            if !loss.nil() { cat![": a loss of ", rm(loss.n()), " on this order"] } else { EMPTY },
            ". Give a reason and it stands as a one-off.",
        ]
    } else if out.get(k::side).is(s!("under")) {
        cat![
            rm(out.get(k::by).n()),
            " under the Floor of ",
            rm(out.get(k::floor).n()),
            " at ",
            qty,
            " unit",
            if fl.t() && fl.get(k::on).t() {
                cat![", which stands on ", fl.get(k::on)]
            } else {
                cat![": a loss of ", rm(out.get(k::by).n()), " on this order"]
            },
            ". Give a reason and it stands as a one-off.",
        ]
    } else {
        cat![rm(out.get(k::by).n()), " over the Ceiling of ", rm(out.get(k::ceiling).n()), " at ", qty, " unit. Give a reason and it stands as a one-off."]
    };
    let r = objects::assign_all(
        obj! { ok: FALSE, status: 409.0 },
        &[
            if out.get(k::side).is(s!("under")) {
                obj! { underFloor: TRUE, floor: obj! { rm: fl.get(k::floor), at: fl.get(k::at), exact: fl.get(k::exact) } }
            } else {
                obj! {}
            },
            if partner.t() {
                obj! {
                    floor: obj! {
                        rm: if !fl.get(k::trueFloor).nil() { fl.get(k::trueFloor) } else { fl.get(k::floor) },
                        at: fl.get(k::at),
                        exact: fl.get(k::exact),
                    },
                    held: obj! { rm: out.get(k::floor), mark: partner, under: TRUE },
                }
            } else {
                obj! {}
            },
            obj! { outside: obj! { side: out.get(k::side), by: out.get(k::by), floor: out.get(k::floor), ceiling: out.get(k::ceiling) }, error },
        ],
    );
    // Fable's re-check: `underFloor` rides only on an ask under the Floor itself, never on one under his partner price and over the Floor
    if partner.t() && !(typed < (if !fl.get(k::trueFloor).nil() { fl.get(k::trueFloor).n() } else { fl.get(k::floor).n() }) - 0.005) {
        r.delete(k::underFloor);
    }
    r
}

/// The mark a row carries, and whether a value is one: exactly why, side and by.
pub fn markOf(out: V, why: V) -> V {
    obj! { why, side: out.get(k::side), by: out.get(k::by) }
}

pub fn markOk(m: V) -> bool {
    let _r = js::Region::new();
    m.t()
        && m.is_object()
        && !m.is_arr()
        && m.keys().sort_text().join(UNDEF).is(s!("by,side,why"))
        && lineOk(m.get(k::why))
        && (m.get(k::side).is(s!("under")) || m.get(k::side).is(s!("over")))
        && m.get(k::by).is_num()
        && m.get(k::by).finite()
        && m.get(k::by).n() > 0.0
        && m.get(k::by).n() <= 1000000.0
}

/// The words a held mark names: "partner" his partner price, "friend" the middle price a partner's order for a friend is held to; null for the Floor itself.
/// The one copy the refusals and the one-off line read.
pub fn heldWords(mark: V) -> V {
    if mark.is(s!("partner")) {
        s!("their partner price")
    } else if mark.is(s!("friend")) {
        s!("their friend price")
    } else {
        NULL
    }
}

/// The line the Approve card and his yes's digest carry beside the row. `held` is the drafter's heldFor mark for the row's account at its size:
/// "partner" names his partner price on the under side, "friend" the friend price.
pub fn oneOffFlag(m: V, held: V) -> V {
    cat![
        "One-off: ",
        rm(m.get(k::by).n()),
        if m.get(k::side).is(s!("under")) {
            if heldWords(held).t() {
                cat![" under ", heldWords(held)]
            } else {
                s!(" under the Floor")
            }
        } else {
            s!(" over the Ceiling")
        },
        ", his reason: ",
        m.get(k::why).on(k::replace).replace(r"[.]+$", "", EMPTY),
        ".",
    ]
}

pub const ONE_OFF_CLEARED: V = s!("No longer outside its price, so the one-off mark comes off this row.");

/// What the module works out once, when the engine starts.
pub fn start() {}
