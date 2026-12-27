//! sort: engine/sort.mjs, written in Rust by tools/rustgen.mjs. Edit the JavaScript, then `node tools/rustgen.mjs --sync`.

use crate::rt::{self as js, words::k, EMPTY, FALSE, NAN, NULL, TRUE, UNDEF, V};
use crate::{key, s};
use std::cell::Cell;

static mut ARRAYS__: V = UNDEF;
pub fn ARRAYS() -> V { unsafe { ARRAYS__ } }

/* a record is an array of lines (the master's block) or a row object (the book) */
pub fn dateOf(rec: V) -> V { js::tidy(|| -> V {
    if (rec.t() && !rec.is_arr()) && js::is_object(rec) { return js::or(rec.get(k::date), || NULL); }
    /* A ROW'S OWN date CAN LAND ANYWHERE IN THE TEXT, not reliably before its amend or
         paidSplit array: applyAmend adds date to a row that has none, and `row.date = pay.date`
         runs AFTER the amend array is created in the same call, so it lands past it in the
         object's own key order. Searching "up to the first amend" would read the amendment
         step's own date as the row's where the row has none, and miss the row's real date
         where amend comes first in the text.
         So this reads the line structurally instead of by position: walk it tracking
         object/array depth, and take the first "date" key found at depth 1, the row's own top
         level, wherever in the line it falls. A date inside a nested amend or paidSplit entry
         sits at depth 2 or deeper and is skipped regardless of where it appears in the text. */
    let s: V = js::nth(rec, 0.0);
    let mut depth: f64 = 0.0;
    let mut inStr: bool = false;
    let mut esc: bool = false;
    {
        let mut i: f64 = 0.0;
        while i < s.get(k::length).n() {
            js::host::turn();
            'n1: {
                let c: V = js::nth(s, i);
                if inStr {
                    if esc { esc = false; } else if c.is(s!("\\")) { esc = true; } else if c.is(s!("\"")) { inStr = false; }
                    break 'n1;
                }
                if c.is(s!("\"")) {
                    inStr = true;
                    break 'n1;
                }
                if c.is(s!("{")) || c.is(s!("[")) {
                    depth = depth + 1.0;
                    break 'n1;
                }
                if c.is(s!("}")) || c.is(s!("]")) {
                    depth = depth - 1.0;
                    break 'n1;
                }
                if depth == 1.0 {
                    let m: V = js::regex::exec(r#"^(?:"date":"|date:')(\d{4}-\d{2}-\d{2})"#, "", js::arrays::slice(s, i, f64::INFINITY));
                    if m.t() { return js::nth(m, 1.0); }
                }
            }
            i = i + 1.0;
        }
    }
    return NULL;
}) }

pub fn sortRecords(recs: V) -> V { js::tidy(|| -> V {
    return js::arrays::map(js::arrays::sort(js::arrays::map(recs, &|rec: V, i: f64| -> V { js::objects::lit(&[k::rec, k::i, k::d], &[rec, V::num(i), dateOf(rec)]) }), &|a: V, b: V| -> f64 {
        if js::same(a.get(k::d), b.get(k::d)) { return a.get(k::i).n() - b.get(k::i).n(); }
        if a.get(k::d).is_null() { return 1.0; }
        if b.get(k::d).is_null() { return -(1.0); }
        return if js::lt(a.get(k::d), b.get(k::d)) { -(1.0) } else { 1.0 };
    }), &|x: V, _: f64| -> V { x.get(k::rec) });
}) }

pub fn outOfOrder(recs: V) -> V { js::tidy(|| -> V {
    let bad: V = js::arrays::new(0);
    let last: &Cell<V> = &Cell::new(NULL);
    let seenUndated: &Cell<bool> = &Cell::new(false);
    js::arrays::for_each_placed(recs, &|rec: V, i: f64| {
        let d: V = dateOf(rec);
        if d.is_null() {
            seenUndated.set(true);
            return;
        }
        if seenUndated.get() { js::arrays::push_to(bad, js::objects::lit(&[k::i, k::d, k::why], &[V::num(i), d, s!("a dated row sits after an undated one")])); } else if last.get().t() && js::lt(d, last.get()) { js::arrays::push_to(bad, js::objects::lit(&[k::i, k::d, k::why], &[V::num(i), d, js::cat(&[d, s!(" sits after "), last.get()])])); }
        if !seenUndated.get() { last.set(d); }
    });
    return bad;
}) }

pub fn sortBook(book: V) -> V { js::tidy(|| -> V {
    let mut changed: f64 = 0.0;
    let report: V = js::arrays::new(0);
    for name in js::arrays::Iter::of(ARRAYS()) {
        let rows: V = js::or(js::at(book, name), || js::arrays::new(0));
        let bad: V = outOfOrder(rows);
        let sorted: V = sortRecords(rows);
        let before: V = js::arrays::join(js::arrays::sort_text(js::arrays::map(rows, &|r: V, _: f64| -> V { js::json::stringify(r) })), s!("\n"));
        let after: V = js::arrays::join(js::arrays::sort_text(js::arrays::map(sorted, &|r: V, _: f64| -> V { js::json::stringify(r) })), s!("\n"));
        if !js::same(before, after) || !js::n_is(js::arrays::length(sorted), rows.get(k::length)) { js::host::throw(js::cat(&[name, s!(": the sort is not a permutation of its input")])); }
        let moved: f64 = js::arrays::length(js::arrays::filter(sorted, &|r: V, i: f64| -> bool { !js::same(r, js::nth(rows, i)) }));
        js::arrays::push_to(report, js::objects::lit(&[k::name, k::rows, k::moved, k::bad], &[name, rows.get(k::length), V::num(moved), bad]));
        if js::t(moved) {
            js::put(book, name, sorted);
            changed = changed + moved;
        }
    }
    return js::objects::lit(&[k::changed, k::report], &[V::num(changed), report]);
}) }

/// What the module works out once, when the engine starts.
pub fn start() { unsafe { ARRAYS__ = js::arrays::of(&[s!("purchases"), s!("sales")]); } }
