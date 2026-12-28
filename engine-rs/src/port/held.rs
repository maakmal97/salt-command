//! held: WHAT A FIGURE IS HELD TO, AND THE BOOK AS A PENDING ROW WILL LEAVE IT.
//!
//! The Floor at a size (floorFor), the price band (bandFor), the least a card may be (leastFor), what a figure typed for an account is held to (heldFor,
//! partnerResale) and a later stage's book (withPending). Here and not in src/drafter.js, so that nothing of the engine imports from outside it;
//! src/drafter.js re-exports each under its old name, so every caller in src/ and test/ reads the one copy.
//!
//! PURE. No env, KV, D1, fetch or store: the book and the pricing snapshot it carries come in as arguments, and nothing handed in is changed. The one
//! read of the present (heldFor's day when none is named) is the engine's own clock.

use super::{pricing, position};
use crate::rt::{self as js, dates, host, objects, words::k, FALSE, NULL, TRUE, UNDEF, V};
use crate::{list, obj, s, val};

pub fn isNum(v: V) -> bool {
    v.is_num() && v.finite()
}

/// ---- what the desk would refuse ----------------------------------------------------
pub fn floorFor(book: V, product: V, qty: V) -> V {
    js::tidy(|| {
        let snap =
            book.get(k::pricing).and(|| book.get(k::pricing).get(k::byProduct)).and(|| book.get(k::pricing).get(k::byProduct).at(product.or(|| s!("salt"))));
        if !snap.t() || !snap.get(k::floors).t() {
            return NULL;
        }
        // WHAT THE FLOOR CHARGES FOR HIS TIME, READ OFF THE POLICY AND NEVER TYPED HERE. The
        // flag has to say what the floor is made of now that the markup leg is gone, and the one
        // figure in it that is a stated policy rather than a cost is timePerOrder. Computed on both
        // roads, since a snapshot without inputs still carries carded floors that mean the same
        // thing. Null on an older snapshot, and the flag then leaves the clause out rather than
        // guessing at 25.
        let time = if snap.get(k::inputs).t() && snap.get(k::inputs).get(k::policy).t() && isNum(snap.get(k::inputs).get(k::policy).get(k::timePerOrder)) {
            V::num(snap.get(k::inputs).get(k::policy).get(k::timePerOrder).n())
        } else {
            NULL
        };
        // THE ENGINE ANSWERS THE EXACT SIZE when the snapshot carries its inputs.
        // It is the same module the desk runs, fed the same inputs, so the figure is the
        // desk's figure at that size and not an interpolation of it. A snapshot without
        // inputs takes the carded-size road below.
        if snap.get(k::inputs).t() && snap.get(k::inputs).get(k::cost).t() && snap.get(k::inputs).get(k::policy).t() && isNum(qty) && qty.n() > 0.0 {
            let t = host::trying(|| -> V {
                let C = pricing::costStack(snap.get(k::inputs).get(k::cost));
                let x: f64 = pricing::floorTotal(qty, C, snap.get(k::inputs).get(k::policy), UNDEF, UNDEF);
                // the Floor is the cost rounded up to the next 5, so what the order costs is its own figure (costTotal), never the Floor
                let cost: f64 = pricing::costTotal(qty, C, snap.get(k::inputs).get(k::policy), UNDEF, UNDEF);
                // `nrs`, the non-revenue share the Floor carries over COGS where the stack has one (salt), so a flag can say what the Floor is made of
                // `newest`, the units a blended cost was read over (the stack's latest carries lots only then)
                if isNum(V::num(x)) {
                    return obj! {
                        floor: js::fix(x, 2),
                        cost: if isNum(V::num(cost)) { V::num(js::fix(cost, 2)) } else { NULL },
                        at: qty,
                        exact: TRUE,
                        time,
                        nrs: if isNum(C.get(k::nrs)) && C.get(k::nrs).n() > 0.0 { C.get(k::nrs) } else { NULL },
                        // what it adds to COGS, in words (the engine's floorAdds: the shrink, fixed or measured, and money on credit)
                        adds: pricing::floorAdds(C, UNDEF).or(|| NULL),
                        // what the Floor is struck on where it is not COGS (the engine's floorOn), else null; `priced`, the Floor a price is held over (the
                        // engine's priceFloor)
                        priced: js::fix(pricing::priceFloor(qty, C, snap.get(k::inputs).get(k::policy)), 2),
                        on: if C.get(k::floorCost).t() { pricing::floorOn(C) } else { NULL },
                        newest: if C.get(k::latest).t() && C.get(k::latest).get(k::lots).is_arr() && isNum(C.get(k::latest).get(k::units)) {
                            V::num(C.get(k::latest).get(k::units).n())
                        } else {
                            NULL
                        },
                    };
                }
                // fall through to the carded sizes
                UNDEF
            })
            .unwrap_or(UNDEF);
            if !t.is_undef() {
                return t;
            }
        }
        // the carded sizes are what the snapshot holds; an odd size takes the nearest carded one
        // BELOW it, because rounding up would report a floor the desk never quoted. One floor per
        // size; a snapshot carrying a collected/delivered pair is read by its
        // collected figure, which is what the floor is.
        let one = move |f: V| -> V {
            f.and(|| {
                if isNum(f.get(k::floor)) {
                    f.get(k::floor)
                } else if isNum(f.get(k::collected)) {
                    f.get(k::collected)
                } else {
                    NULL
                }
            })
        };
        let sizes = snap.get(k::floors).keys().map(&|a0, _| V::num(a0.n())).filter(&|n, _| n.finite()).sort(&|a, b| a.n() - b.n());
        if !js::t(sizes.len()) {
            return NULL;
        }
        let exact = one(snap.get(k::floors).at(qty.text()));
        if !exact.nil() {
            return obj! { floor: exact, at: qty, exact: TRUE, time };
        }
        let mut pick = sizes.nth(0.0);
        for s in sizes.iter() {
            if s.le(qty) {
                pick = s;
            }
        }
        let f = one(snap.get(k::floors).at(pick.text()));
        if !f.nil() {
            obj! { floor: f, at: pick, exact: FALSE, time }
        } else {
            NULL
        }
    })
}

/// THE PRICE BAND AT A SIZE, on a book whose rule carries one (salt): the Ceiling the walk strikes there, the curve on the
/// supplier's price down to 5 and never under the Floor (the engine's driftAt, read and never worked out here). Null on a book with no band, on
/// a snapshot without its inputs and at a size the engine does not answer, so every road of such a book reads as it always did.
/// `code`, the account a figure is typed for. A customer on one of his tiers is held their price while the band moves with the day, so on a
/// soft day their own price may stand over that day's Ceiling, and on a high day under its -100% post: for them the Ceiling is never under their price, nor
/// `low` over it, so an order at the price he set them is neither asked about as over the band nor refused as under it. His -R account reads its owner's.
pub fn bandFor(book: V, product: V, qty: V, code: V) -> V {
    js::tidy(|| {
        let snap =
            book.get(k::pricing).and(|| book.get(k::pricing).get(k::byProduct)).and(|| book.get(k::pricing).get(k::byProduct).at(product.or(|| s!("salt"))));
        let I = snap.and(|| snap.get(k::inputs));
        let P = I.and(|| I.get(k::policy));
        if !P.t() || !P.get(k::tierRule).t() || !P.get(k::tierRule).get(k::band).t() || !I.get(k::cost).t() || !(isNum(qty) && qty.n() > 0.0) {
            return NULL;
        }
        let who = if code.is_text() { position::ownerCode(code) } else { NULL };
        host::trying(|| -> V {
            let w = pricing::driftAt(qty, pricing::costStack(I.get(k::cost)), P, val!(0.0));
            // and the -100% post where the rule has his three curves (the low curve, which may sit under the Floor)
            let own = if who.t() && snap.get(k::lift).t() && pricing::tierAt(P.get(k::tierRule), snap.get(k::lift).at(who)).t() {
                pricing::cardAt(book.get(k::pricing), who, product.or(|| s!("salt")), qty).get(k::card)
            } else {
                NULL
            };
            if w.t() && isNum(w.get(k::ceiling)) && w.get(k::ceiling).n() > 0.0 {
                objects::assign_all(
                    obj! { ceiling: js::fix(js::max(w.get(k::ceiling).n(), if isNum(own) { own.n() } else { 0.0 }), 2) },
                    &[if isNum(w.get(k::low)) {
                        obj! { low: js::fix(js::min(w.get(k::low).n(), if isNum(own) { own.n() } else { w.get(k::low).n() }), 2) }
                    } else {
                        obj! {}
                    }],
                )
            } else {
                NULL
            }
        })
        .unwrap_or(NULL)
    })
}

/// WHAT A PRICE THE APP ITSELF QUOTED, OR A SALE ALREADY MADE AND PUT RIGHT, IS HELD TO: the figure heldFor answers with, except where the
/// Floor stands on the unsold lots, whose cost no price reads: there it is the Floor without them (`priced`). A figure he types today is asked under
/// the Floor itself.
pub fn quotedFloor(fl: V) -> V {
    if fl.t() && !fl.get(k::held).t() && isNum(fl.get(k::priced)) {
        fl.get(k::priced)
    } else if fl.t() {
        fl.get(k::floor)
    } else {
        NULL
    }
}

/// the least a customer's own card may be at a size, the lower of the Floor and the band's -100% post: on salt's three curves a deep discount sits under the
/// Floor, while under about 5 units the low curve sits over it, and a partner's card is his own schedule, never under COGS. `code` is the account, whose tier's
/// price is never over it (bandFor)
pub fn leastFor(book: V, product: V, qty: V, code: V) -> V {
    js::tidy(|| {
        let fl = floorFor(book, product, qty);
        let b = bandFor(book, product, qty, code);
        if !fl.t() {
            return NULL;
        }
        if b.t() && isNum(b.get(k::low)) {
            V::num(js::min(b.get(k::low).n(), fl.get(k::floor).n()))
        } else {
            fl.get(k::floor)
        }
    })
}

/// WHAT A FIGURE TYPED FOR THIS ACCOUNT IS HELD TO AT A SIZE. floorFor's answer, the Floor, except a partner's own
/// account, held to his card at EVERY size, over the Floor as well as under it (Fable's review: a figure under his own price is asked, in his
/// words): his price is his schedule, never under COGS (the engine's partnerTotal, read off the snapshot as his card through cardAt, which off the
/// board and past its last size quotes his schedule as it stands, flat beyond it), so the hold never falls under cost. `floor` is the figure held
/// to, marked `held: "partner"`, and `trueFloor` the Floor itself. His -R account keeps the Floor (a resale is to an end buyer), and so does
/// everyone else; so does he where the pricing snapshot, which trails the book, does not name him a partner too, or his card cannot be read.
/// HIS DECISION: A PARTNER'S ORDER FOR A FRIEND IS AT THE MIDDLE PRICE. His -R account, on a row dated from the scheme's friend day
/// (POSITION_ENGINE.friendDay; `day` the row's date, today in Kuala Lumpur when none is given, and null for a row with no date, an old row, which
/// keeps the Floor as friendRow reads it), is held to the middle price at its size (the pricing engine's
/// friendAt: the Median Price on salt, a stated board's own price), never under the Floor, marked `held: "friend"`, `trueFloor` the Floor itself;
/// a partner is one the book or the snapshot names (partnerResale, the higher side). Before the day, with no day named, or where the price cannot be
/// read, his -R keeps the Floor.
/// today in Kuala Lumpur off the engine's one clock (POSITION_ENGINE.now), the wall clock unless a test fixes it
pub fn klToday() -> V {
    dates::to_iso(dates::from(js::add(position::now(), 8.0 * 3600000.0))).slice(0.0, 10.0)
}

pub fn heldFor(book: V, product: V, qty: V, code: V, day: V) -> V {
    js::tidy(|| {
        let fl = floorFor(book, product, qty);
        if !fl.t() || !code.is_text() {
            return fl;
        }
        let owner = position::ownerCode(code);
        if position::isBucket(code) {
            let fd = position::friendDay(book.and(|| book.get(k::state)));
            let on = if day.is_undef() { klToday() } else { day };
            if !fd.t() || !on.is_text() || !on.t() || on.lt(fd) || !partnerResale(book, product, code) {
                return fl;
            }
            let mid = pricing::friendAt(book.get(k::pricing), product.or(|| s!("salt")), qty);
            return if isNum(mid) && mid.n() > 0.0 {
                objects::merge(&[
                    fl,
                    obj! {
                        floor: js::fix(js::max(mid.n(), if isNum(fl.get(k::priced)) { fl.get(k::priced).n() } else { fl.get(k::floor).n() }), 2),
                        held: "friend",
                        trueFloor: fl.get(k::floor),
                    },
                ])
            } else {
                fl
            };
        }
        if !book.get(k::state).and(|| book.get(k::state).get(k::partners)).or(|| list![]).includes(owner) {
            return fl;
        }
        let snap =
            book.get(k::pricing).and(|| book.get(k::pricing).get(k::byProduct)).and(|| book.get(k::pricing).get(k::byProduct).at(product.or(|| s!("salt"))));
        if !snap.and(|| snap.get(k::partners)).or(|| list![]).includes(owner) {
            return fl;
        }
        let card = pricing::cardAt(book.get(k::pricing), owner, product.or(|| s!("salt")), qty).get(k::card);
        if isNum(card) && card.n() > 0.0 {
            objects::merge(&[fl, obj! { floor: js::fix(card.n(), 2), held: "partner", trueFloor: fl.get(k::floor) }])
        } else {
            fl
        }
    })
}

/// A PARTNER'S -R ACCOUNT KEEPS THE FLOOR, so nothing books under it unasked. One sealed list
/// serves his own orders and his orders for a friend, and from about 6 units his card, his partner price, is under the Floor. True where `code` is a
/// -R account whose owner the book or the pricing snapshot, which trails it, names a partner: either one, the safe side
pub fn partnerResale(book: V, product: V, code: V) -> bool {
    let _r = js::Region::new();
    if !code.is_text() || !position::isBucket(code) {
        return false;
    }
    let owner = position::ownerCode(code);
    let snap = book
        .and(|| book.get(k::pricing))
        .and(|| book.get(k::pricing).get(k::byProduct))
        .and(|| book.get(k::pricing).get(k::byProduct).at(product.or(|| s!("salt"))));
    book.and(|| book.get(k::state)).and(|| book.get(k::state).get(k::partners)).or(|| list![]).includes(owner)
        || snap.and(|| snap.get(k::partners)).or(|| list![]).includes(owner)
}

/// A LATER STAGE BEFORE ITS ROW HAS LANDED (S11 11.12) is previewed against the book as it will stand when it does:
/// the pending row appended, and the open-order snapshot carrying it in the engine's own ledgerRow shape, which is
/// what that snapshot's entries are. Nothing else is guessed at: whatever else moves before it lands shows as a
/// difference, and the row waits under Approve.
pub fn withPending(book: V, row: V) -> V {
    js::tidy(|| {
        let key = position::ovKey(row);
        let state = objects::merge(&[book.get(k::state).or(|| obj! {})]);
        let open = objects::merge(&[state.get(k::OPEN).or(|| obj! {})]);
        open.set(
            k::byKey,
            objects::merge(&[
                open.get(k::byKey).or(|| obj! {}),
                obj! { [key]: objects::assign_all(position::ledgerRow(row, s!("S"), s!("salt")), &[obj! { key }]) },
            ]),
        );
        state.set(k::OPEN, open);
        objects::merge(&[book, obj! { sales: book.get(k::sales).or(|| list![]).concat(&[list![row]]), state }])
    })
}

/// What the module works out once, when the engine starts.
pub fn start() {}
