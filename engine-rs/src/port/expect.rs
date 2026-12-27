//! expect: engine/expect.mjs, written in Rust by tools/rustgen.mjs. Edit the JavaScript, then `node tools/rustgen.mjs --sync`.

use crate::rt::{self as js, words::k, EMPTY, FALSE, NAN, NULL, TRUE, UNDEF, V};
use crate::{key, s};
use std::cell::Cell;

/* * A lot's units received as the engine reads them (poRecvUnits in engine/position.mjs), copied because this file imports no engine module; the suite holds
 *  the two equal over every state a lot takes. A lot stored with no receivedQty has received its whole qty unless it is in transit, so
 *  that is the figure such a lot was measured on, never 0. */
pub fn recvOf(p: V) -> f64 {
    if ((!p.t() || p.get(k::cancelled).t()) || p.get(k::defaulted).t()) || p.get(k::pending).t() { return 0.0; }
    if !p.get(k::receivedQty).nil() { return js::max(0.0, js::min(p.get(k::receivedQty).n(), js::or0(p.get(k::qty).n()))); }
    return if p.get(k::inTransit).t() { 0.0 } else { js::or0(p.get(k::qty).n()) };
}

/* * "" when the row still holds what the Correction was measured on (or it names nothing), else why not. */
pub fn expectFault(row: V, expect: V) -> V { js::tidy(|| -> V {
    if expect.is_undef() { return EMPTY; }
    if (((!expect.t() || !js::is_object(expect)) || expect.is_arr()) || !(js::t(js::arrays::length(js::objects::keys_of(expect))))) || js::arrays::some(js::objects::keys_of(expect), &|k: V, _: f64| -> bool {
        (!(js::arrays::includes(js::arrays::of(&[s!("cash"), s!("deliveredQty"), s!("receivedQty")]), k)) || !js::at(expect, k).is_num()) || !(js::finite(js::at(expect, k)))
    }) { return s!("it names the row's figures in a shape the desk does not make"); }
    let cash: f64 = js::n_or0(js::and(row, || row.get(k::cash)));
    let deliv: f64 = js::n_or0(js::and(row, || row.get(k::deliveredQty)));
    /* a lot's units received set on Correct a row, measured as the engine reads them, so a Receipt approved while it waits refuses it */
    if !expect.get(k::receivedQty).is_undef() && (js::abs(recvOf(row) - expect.get(k::receivedQty).n()) > 0.0004) {
        return js::cat(&[s!("the lot's goods moved since it was measured ("), V::num(js::fix(recvOf(row), 4)), s!(" unit received, not "), V::num(js::fix(js::figure(expect.get(k::receivedQty), k::toFixed), 4)), s!(")")]);
    }
    if !expect.get(k::cash).is_undef() && (js::abs(cash - expect.get(k::cash).n()) > 0.004) {
        return js::cat(&[s!("the row's money moved since it was measured ("), js::fixed(cash, 2), s!(", not "), js::fixed(js::figure(expect.get(k::cash), k::toFixed), 2), s!(")")]);
    }
    if !expect.get(k::deliveredQty).is_undef() && (js::abs(deliv - expect.get(k::deliveredQty).n()) > 0.0004) { return js::cat(&[s!("the row's goods moved since it was measured ("), V::num(deliv), s!(" unit, not "), expect.get(k::deliveredQty), s!(")")]); }
    return EMPTY;
}) }

/// What the module works out once, when the engine starts.
pub fn start() { {} }
