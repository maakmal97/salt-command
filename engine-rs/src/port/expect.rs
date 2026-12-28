//! expect: engine/expect.mjs, written in Rust by tools/rustgen.mjs. Edit the JavaScript, then `node tools/rustgen.mjs --sync`.
use crate::rt::{self as js, arrays, dates, funcs, host, json, objects, regex, sets, text, words::k, EMPTY, FALSE, NAN, NULL, TRUE, UNDEF, V};
use crate::{cat, key, list, obj, s, spread, take, val};
use std::cell::Cell;

/* * A lot's units received as the engine reads them (poRecvUnits in engine/position.mjs), copied because this file imports no engine module; the suite holds
 *  the two equal over every state a lot takes. A lot stored with no receivedQty has received its whole qty unless it is in transit, so
 *  that is the figure such a lot was measured on, never 0. */

pub fn recvOf(p: V) -> f64 {
    if !p.t() || p.get(k::cancelled).t() || p.get(k::defaulted).t() || p.get(k::pending).t() {
        return 0.0;
    }
    if !p.get(k::receivedQty).nil() {
        return js::max(0.0, js::min(p.get(k::receivedQty).n(), p.get(k::qty).n0()));
    }
    if p.get(k::inTransit).t() {
        0.0
    } else {
        p.get(k::qty).n0()
    }
}

/* * "" when the row still holds what the Correction was measured on (or it names nothing), else why not. */

pub fn expectFault(row: V, expect: V) -> V {
    js::tidy(|| {
        if expect.is_undef() {
            return EMPTY;
        }
        if !expect.t() || !expect.is_object() || expect.is_arr() || !js::t(expect.keys().len()) || expect.keys().some(&|k, _| !list!["cash", "deliveredQty", "receivedQty"].includes(k) || !expect.at(k).is_num() || !expect.at(k).finite()) {
            return s!("it names the row's figures in a shape the desk does not make");
        }
        let cash: f64 = js::n_or0(row.and(|| row.get(k::cash)));
        let deliv: f64 = js::n_or0(row.and(|| row.get(k::deliveredQty)));
        /* a lot's units received set on Correct a row, measured as the engine reads them, so a Receipt approved while it waits refuses it */
        if !expect.get(k::receivedQty).is_undef() && js::abs(recvOf(row) - expect.get(k::receivedQty).n()) > 0.0004 {
            return cat!["the lot's goods moved since it was measured (", js::fix(recvOf(row), 4), " unit received, not ", expect.get(k::receivedQty).fix(4), ")"];
        }
        if !expect.get(k::cash).is_undef() && js::abs(cash - expect.get(k::cash).n()) > 0.004 {
            return cat!["the row's money moved since it was measured (", js::fixed(cash, 2), ", not ", expect.get(k::cash).fixed(2), ")"];
        }
        if !expect.get(k::deliveredQty).is_undef() && js::abs(deliv - expect.get(k::deliveredQty).n()) > 0.0004 {
            return cat!["the row's goods moved since it was measured (", deliv, " unit, not ", expect.get(k::deliveredQty), ")"];
        }
        EMPTY
    })
}

/// What the module works out once, when the engine starts.
pub fn start() {}
