//! sort: THE BOOK'S ORDER, PURE (S4a of the Book plan), one for the Book's view and the fold (tools/sort-ledger.mjs hands every name on). No clock.

use crate::rt::{self as js, host, json, regex, words::k, NULL, V};
use crate::{cat, list, obj, s};
use std::cell::Cell;

pub static ARRAYS: js::Table = js::Table::of(|| list!["purchases", "sales"]);

/// a record is an array of lines (the master's block) or a row object (the book)
pub fn dateOf(rec: V) -> V {
    js::tidy(|| {
        if rec.t() && !rec.is_arr() && rec.is_object() {
            return rec.get(k::date).or(|| NULL);
        }
        // A ROW'S OWN date CAN LAND ANYWHERE IN THE TEXT, not reliably before its amend or
        // paidSplit array: applyAmend adds date to a row that has none, and `row.date = pay.date`
        // runs AFTER the amend array is created in the same call, so it lands past it in the
        // object's own key order. Searching "up to the first amend" would read the amendment
        // step's own date as the row's where the row has none, and miss the row's real date
        // where amend comes first in the text.
        // So this reads the line structurally instead of by position: walk it tracking
        // object/array depth, and take the first "date" key found at depth 1, the row's own top
        // level, wherever in the line it falls. A date inside a nested amend or paidSplit entry
        // sits at depth 2 or deeper and is skipped regardless of where it appears in the text.
        let s = rec.nth(0.0);
        let mut depth: f64 = 0.0;
        let mut inStr: bool = false;
        let mut esc: bool = false;
        {
            let mut i: f64 = 0.0;
            while i < s.get(k::length).n() {
                host::turn();
                'turn: {
                    let c = s.nth(i);
                    if inStr {
                        if esc {
                            esc = false;
                        } else if c.is(s!("\\")) {
                            esc = true;
                        } else if c.is(s!("\"")) {
                            inStr = false;
                        }
                        break 'turn;
                    }
                    if c.is(s!("\"")) {
                        inStr = true;
                        break 'turn;
                    }
                    if c.is(s!("{")) || c.is(s!("[")) {
                        depth += 1.0;
                        break 'turn;
                    }
                    if c.is(s!("}")) || c.is(s!("]")) {
                        depth -= 1.0;
                        break 'turn;
                    }
                    if depth == 1.0 {
                        let m = regex::exec(r#"^(?:"date":"|date:')(\d{4}-\d{2}-\d{2})"#, "", s.slice(i, f64::INFINITY));
                        if m.t() {
                            return m.nth(1.0);
                        }
                    }
                }
                i += 1.0;
            }
        }
        NULL
    })
}

pub fn sortRecords(recs: V) -> V {
    js::tidy(|| {
        recs.map(&|rec, i| obj! { rec, i, d: dateOf(rec) })
            .sort(&|a, b| {
                if a.get(k::d).same(b.get(k::d)) {
                    return a.get(k::i).n() - b.get(k::i).n();
                }
                if a.get(k::d).is_null() {
                    return 1.0;
                }
                if b.get(k::d).is_null() {
                    return -1.0;
                }
                if a.get(k::d).lt(b.get(k::d)) {
                    -1.0
                } else {
                    1.0
                }
            })
            .map(&|x, _| x.get(k::rec))
    })
}

pub fn outOfOrder(recs: V) -> V {
    js::tidy(|| {
        let bad = list![];
        let last = &Cell::new(NULL);
        let seenUndated = &Cell::new(false);
        recs.for_each_placed(&|rec, i| {
            let d = dateOf(rec);
            if d.is_null() {
                seenUndated.set(true);
                return;
            }
            if seenUndated.get() {
                bad.push(obj! { i, d, why: "a dated row sits after an undated one" });
            } else if last.get().t() && d.lt(last.get()) {
                bad.push(obj! { i, d, why: cat![d, " sits after ", last.get()] });
            }
            if !seenUndated.get() {
                last.set(d);
            }
        });
        bad
    })
}

pub fn sortBook(book: V) -> V {
    js::tidy(|| {
        let mut changed: f64 = 0.0;
        let report = list![];
        for name in ARRAYS.iter() {
            let rows = book.at(name).or(|| list![]);
            let bad = outOfOrder(rows);
            let sorted = sortRecords(rows);
            let before = rows.map(&|r, _| json::stringify(r)).sort_text().join(s!("\n"));
            let after = sorted.map(&|r, _| json::stringify(r)).sort_text().join(s!("\n"));
            if !before.same(after) || !js::n_is(sorted.len(), rows.get(k::length)) {
                host::throw(cat![name, ": the sort is not a permutation of its input"]);
            }
            let moved: f64 = sorted.filter(&|r, i| !r.same(rows.nth(i))).len();
            report.push(obj! { name, rows: rows.get(k::length), moved, bad });
            if js::t(moved) {
                book.put(name, sorted);
                changed += moved;
            }
        }
        obj! { changed, report }
    })
}

/// What the module works out once, when the engine starts.
pub fn start() {
    js::fill(&[&ARRAYS])
}
