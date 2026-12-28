//! rid: engine/rid.mjs, written in Rust by tools/rustgen.mjs. Edit the JavaScript, then `node tools/rustgen.mjs --sync`.
use crate::rt::{self as js, arrays, dates, funcs, host, json, objects, regex, sets, text, words::k, EMPTY, FALSE, NAN, NULL, TRUE, UNDEF, V};
use crate::{cat, key, list, obj, s, spread, take, val};
use std::cell::Cell;

/* Parsed rather than matched with a regex, deliberately. The first version built the pattern
   with a template literal, where a lone backslash-d is just "d", so it read as ^s(d+)$ and
   matched nothing: max stayed at zero and it handed out s001 every single time. It looked
   right in a diff, and the FIRST assignment was correct by luck, because that one counts up
   from zero anyway. The collision would only have shown up on the first fold after it, on a
   real row. A parse has no escaping to get wrong.

   Found by a test asserting a folded row gets an unused id, which is the only reason it was
   not shipped: nothing else on this road would have noticed until two rows shared a name. */

pub fn ridMax(rows: V, prefix: V) -> f64 {
    let _r = js::Region::new();
    let mut max: f64 = 0.0;
    for r in rows.iter() {
        if !r.t() || !r.get(k::rid).is_text() || !r.get(k::rid).starts(prefix) {
            continue;
        }
        let tail = r.get(k::rid).on(k::slice).slice(prefix.get(k::length).n(), f64::INFINITY);
        if !tail.get(k::length).t() || spread![..tail].some(&|c, _| c.lt(s!("0")) || c.gt(s!("9"))) {
            continue;
        }
        max = js::max(max, tail.n());
    }
    max
}

/* a rid by its number: three figures at the least */

pub fn ridOf(prefix: V, n: V) -> V {
    cat![prefix, text::pad_start(n.text(), 3.0, s!("0"))]
}

/* the closure is made here from the largest number the rows hold, so what crosses, and is compared, is a figure and a word (R5) */

pub fn nextRid(rows: V, prefix: V) -> V {
    let max: f64 = ridMax(rows, prefix);
    funcs::new(Box::new(move |a: &[V]| -> V {
        let n = js::arg(a, 0);
        ridOf(prefix, js::add(max, n))
    }))
}

/* S4b: THE RIDS A BATCH ALREADY HOLDS. A row the tap booked carries the rids it minted (row.rids) and the fold copies them; a row it did not book is minted by the
   fold. So the fold's mint counts every staged rid as taken, or an un-booked row beside a booked one (or a held batch) could be given a rid a booked row already holds. */

pub fn reservedRids(staged: V) -> V {
    js::tidy(|| {
        staged.and(|| staged.get(k::approved)).or(|| list![]).flat_map(&|a, _| if a.t() && a.get(k::row).t() && a.get(k::row).get(k::rids).is_arr() {
            a.get(k::row).get(k::rids)
        } else {
            list![]
        }).filter(&|x, _| x.is_text())
    })
}

pub fn nextRidReserving(mint: V, staged: V) -> V {
    js::tidy(|| {
        let held = reservedRids(staged).map(&|rid, _| obj! { rid });
        funcs::new(Box::new(move |a: &[V]| -> V {
            let rows = js::arg(a, 0);
            let prefix = js::arg(a, 1);
            mint.call(&[rows.or(|| list![]).concat(&[held]), prefix])
        }))
    })
}

/// What the module works out once, when the engine starts.
pub fn start() {}
