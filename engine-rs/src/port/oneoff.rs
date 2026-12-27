//! oneoff: engine/oneoff.mjs, written in Rust by tools/rustgen.mjs. Edit the JavaScript, then `node tools/rustgen.mjs --sync`.

use crate::rt::{self as js, words::k, EMPTY, FALSE, NAN, NULL, TRUE, UNDEF, V};
use crate::{key, s};
use std::cell::Cell;

pub fn rm(n: f64) -> V { if js::abs(n - js::round(n)) < 0.005 { js::text::of_number(js::round(n)) } else { js::fixed(n, 2) } }

/* a reason is one line of his, 3 to 120 characters once trimmed; no < or > (a note on this book can be drawn as markup) and no control character */
pub const ONE_OFF_BAD: V = s!("the reason is one line of 3 to 120 characters, with no < or >");

pub fn lineOk(t: V) -> bool {
    let _r = js::Region::new();
    (((t.is_text() && js::same(t, js::text::trim(js::own(t, k::trim)))) && (t.get(k::length).n() >= 3.0)) && (t.get(k::length).n() <= 120.0)) && !js::regex::test(r"[<>\u0000-\u001f\u007f\u2028\u2029]", "", t)
}

/* * The reason a request carries: { why: null } with none, { why } trimmed, or { error } for anything that is not one. */
pub fn reasonOf(b: V) -> V {
    if (!b.t() || b.get(k::oneOff).is_undef()) || b.get(k::oneOff).is_null() { return js::objects::lit(&[k::why], &[NULL]); }
    let t: V = if b.get(k::oneOff).is_text() { js::text::trim(js::own(b.get(k::oneOff), k::trim)) } else { NULL };
    return if lineOk(t) { js::objects::lit(&[k::why], &[t]) } else { js::objects::lit(&[k::error], &[ONE_OFF_BAD]) };
}

/* * Where a goods total sits against the band at its size: null inside it, or with no Floor known AT the size (`fl` is floorFor's answer); else
 *  { side, by, floor, ceiling }, amount to 2 dp. A book with no band (`band` null) has a Floor and no Ceiling, so only its under side is asked. */
pub fn outsideBand(total: V, fl: V, band: V) -> V {
    if ((!fl.t() || !(fl.get(k::exact).t())) || !total.is_num()) || !js::finite(total) { return NULL; }
    let floor: f64 = js::fix(fl.get(k::floor).n(), 2);
    let ceiling: V = if (band.t() && band.get(k::ceiling).n().is_finite()) && (band.get(k::ceiling).n() > 0.0) { V::num(js::fix(band.get(k::ceiling).n(), 2)) } else { NULL };
    if total.n() < (floor - 0.005) { return js::objects::lit(&[k::side, k::by, k::floor, k::ceiling], &[s!("under"), V::num(js::fix(floor - total.n(), 2)), V::num(floor), ceiling]); }
    if !ceiling.nil() && js::gt(total, js::add(ceiling, V::num(0.005))) { return js::objects::lit(&[k::side, k::by, k::floor, k::ceiling], &[s!("over"), V::num(js::fix(total.n() - ceiling.n(), 2)), V::num(floor), ceiling]); }
    return NULL;
}

/* * The refusal that asks: by how much, and what it means in figures. `underFloor` stays on the under side, for the readers that knew it.
 *  A partner's own figure is held to his partner price at every size (the drafter's heldFor, `fl.held` "partner"),
 *  and the words name it. Under it is a loss only where the figure is also under what the order costs (`fl.cost`, COGS at the size, which at 12.5
 *  units is his price itself), and then the words say the loss. `floor` stays the Floor itself and his figure is `held`.
 *  A partner's order for a friend, on his -R account from the scheme's friend day, is held to the middle price
 *  (`fl.held` "friend", the Median Price at its size, a stated board's own price), named "their friend price" the same way. */
pub fn bandRefusal(out: V, fl: V, qty: V) -> V {
    let partner: V = if (out.get(k::side).is(s!("under")) && !!fl.t()) && !(!(heldWords(fl.get(k::held)).t())) { fl.get(k::held) } else { NULL };
    let typed: f64 = js::fix(out.get(k::floor).n() - out.get(k::by).n(), 2);
    let loss: V = if ((partner.t() && fl.get(k::cost).is_num()) && js::finite(fl.get(k::cost))) && (typed < (fl.get(k::cost).n() - 0.005)) { V::num(js::fix(fl.get(k::cost).n() - typed, 2)) } else { NULL };
    let error: V = if partner.t() { js::cat(&[rm(out.get(k::by).n()), s!(" under "), heldWords(partner), s!(" of "), rm(out.get(k::floor).n()), s!(" at "), qty, s!(" unit"), if !loss.nil() { js::cat(&[s!(": a loss of "), rm(loss.n()), s!(" on this order")]) } else { EMPTY }, s!(". Give a reason and it stands as a one-off.")]) } else { if out.get(k::side).is(s!("under")) { js::cat(&[rm(out.get(k::by).n()), s!(" under the Floor of "), rm(out.get(k::floor).n()), s!(" at "), qty, s!(" unit"), if fl.t() && fl.get(k::on).t() { js::cat(&[s!(", which stands on "), fl.get(k::on)]) } else { js::cat(&[s!(": a loss of "), rm(out.get(k::by).n()), s!(" on this order")]) }, s!(". Give a reason and it stands as a one-off.")]) } else { js::cat(&[rm(out.get(k::by).n()), s!(" over the Ceiling of "), rm(out.get(k::ceiling).n()), s!(" at "), qty, s!(" unit. Give a reason and it stands as a one-off.")]) } };
    let r: V = js::objects::assign_all(js::objects::lit(&[k::ok, k::status], &[FALSE, V::num(409.0)]), &[if out.get(k::side).is(s!("under")) { js::objects::lit(&[k::underFloor, k::floor], &[TRUE, js::objects::lit(&[k::rm, k::at, k::exact], &[fl.get(k::floor), fl.get(k::at), fl.get(k::exact)])]) } else { js::objects::new(0) }, if partner.t() { js::objects::lit(&[k::floor, k::held], &[js::objects::lit(&[k::rm, k::at, k::exact], &[if !fl.get(k::trueFloor).nil() { fl.get(k::trueFloor) } else { fl.get(k::floor) }, fl.get(k::at), fl.get(k::exact)]), js::objects::lit(&[k::rm, k::mark, k::under], &[out.get(k::floor), partner, TRUE])]) } else { js::objects::new(0) }, js::objects::lit(&[k::outside, k::error], &[js::objects::lit(&[k::side, k::by, k::floor, k::ceiling], &[out.get(k::side), out.get(k::by), out.get(k::floor), out.get(k::ceiling)]), error])]);
    /* Fable's re-check: `underFloor` rides only on an ask under the Floor itself, never on one under his partner price and over the Floor */
    if partner.t() && !(typed < ((if !fl.get(k::trueFloor).nil() { fl.get(k::trueFloor).n() } else { fl.get(k::floor).n() }) - 0.005)) { js::drop_key(r, k::underFloor); }
    return r;
}

/* * The mark a row carries, and whether a value is one: exactly why, side and by. */
pub fn markOf(out: V, why: V) -> V { js::objects::lit(&[k::why, k::side, k::by], &[why, out.get(k::side), out.get(k::by)]) }

pub fn markOk(m: V) -> bool {
    let _r = js::Region::new();
    ((((((((!!m.t() && js::is_object(m)) && !m.is_arr()) && js::arrays::join(js::arrays::sort_text(js::objects::keys_of(m)), UNDEF).is(s!("by,side,why"))) && lineOk(m.get(k::why))) && (m.get(k::side).is(s!("under")) || m.get(k::side).is(s!("over")))) && m.get(k::by).is_num()) && js::finite(m.get(k::by))) && (m.get(k::by).n() > 0.0)) && (m.get(k::by).n() <= 1000000.0)
}

/* * The words a held mark names: "partner" his partner price, "friend" the middle price a partner's order for a friend is held to; null for the Floor itself. The one copy the refusals and the one-off line read. */
pub fn heldWords(mark: V) -> V { if mark.is(s!("partner")) { s!("their partner price") } else { if mark.is(s!("friend")) { s!("their friend price") } else { NULL } } }

/* * The line the Approve card and his yes's digest carry beside the row. `held` is the drafter's heldFor mark for the row's account at its size:
 *  "partner" names his partner price on the under side, "friend" the friend price. */
pub fn oneOffFlag(m: V, held: V) -> V {
    js::cat(&[s!("One-off: "), rm(m.get(k::by).n()), if m.get(k::side).is(s!("under")) { if heldWords(held).t() { js::cat(&[s!(" under "), heldWords(held)]) } else { s!(" under the Floor") } } else { s!(" over the Ceiling") }, s!(", his reason: "), js::regex::replace(r"[.]+$", "", js::own(js::on(m.get(k::why), k::replace), k::replace), EMPTY), s!(".")])
}

pub const ONE_OFF_CLEARED: V = s!("No longer outside its price, so the one-off mark comes off this row.");

/// What the module works out once, when the engine starts.
pub fn start() { {} }
