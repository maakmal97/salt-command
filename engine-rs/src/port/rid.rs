//! rid: engine/rid.mjs, written in Rust by tools/rustgen.mjs. Edit the JavaScript, then `node tools/rustgen.mjs --sync`.

use crate::rt::{self as js, words::k, EMPTY, FALSE, NAN, NULL, TRUE, UNDEF, V};
use crate::{key, s};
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
    'c1: for r in js::arrays::Iter::of(rows) {
        if (!r.t() || !r.get(k::rid).is_text()) || !(js::text::starts(js::own(r.get(k::rid), k::startsWith), prefix)) { continue 'c1; }
        let tail: V = js::arrays::slice(js::on(r.get(k::rid), k::slice), prefix.get(k::length).n(), f64::INFINITY);
        if !(tail.get(k::length).t()) || js::arrays::some(js::arrays::listed(tail), &|c: V, _: f64| -> bool { js::lt(c, s!("0")) || js::gt(c, s!("9")) }) { continue 'c1; }
        max = js::max(max, tail.n());
    }
    return max;
}

/* the closure is made here from the largest number the rows hold, so what crosses, and is compared, is a figure (R5) */
pub fn nextRid(rows: V, prefix: V) -> V {
    let max: f64 = ridMax(rows, prefix);
    return js::funcs::new(Box::new(move |a: &[V]| -> V {
        let n = js::arg(a, 0);
        js::cat(&[prefix, js::text::pad_start(js::add(V::num(max), n).text(), 3.0, s!("0"))])
    }));
}

/* S4b: THE RIDS A BATCH ALREADY HOLDS. A row the tap booked carries the rids it minted (row.rids) and the fold copies them; a row it did not book is minted by the
   fold. So the fold's mint counts every staged rid as taken, or an un-booked row beside a booked one (or a held batch) could be given a rid a booked row already holds. */
pub fn reservedRids(staged: V) -> V { js::tidy(|| -> V {
    return js::arrays::filter(js::arrays::flat_map(js::or(js::and(staged, || staged.get(k::approved)), || js::arrays::new(0)), &|a: V, _: f64| -> V { if (a.t() && a.get(k::row).t()) && a.get(k::row).get(k::rids).is_arr() { a.get(k::row).get(k::rids) } else { js::arrays::new(0) } }), &|x: V, _: f64| -> bool { x.is_text() });
}) }

pub fn nextRidReserving(mint: V, staged: V) -> V { js::tidy(|| -> V {
    let held: V = js::arrays::map(reservedRids(staged), &|rid: V, _: f64| -> V { js::objects::lit(&[k::rid], &[rid]) });
    return js::funcs::new(Box::new(move |a: &[V]| -> V {
        let rows = js::arg(a, 0);
        let prefix = js::arg(a, 1);
        js::funcs::call(mint, &[js::arrays::concat(js::or(rows, || js::arrays::new(0)), &[held]), prefix])
    }));
}) }

/// What the module works out once, when the engine starts.
pub fn start() { {} }
