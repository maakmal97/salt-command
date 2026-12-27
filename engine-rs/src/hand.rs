//! The few places of the engine written by hand in Rust, each named in tools/rustgen.mjs beside the JavaScript it answers for.

use crate::port::{apply, rid, sort};
use crate::rt::{self as js, arrays, funcs, objects, sets, text, words::k, NULL, V};
use crate::{key, s};

/// A sheet's own trip (`tripOf` in engine/stages.mjs): sixteen digits off the sheet's id, read as one hexadecimal number where it is
/// one, and as its characters folded otherwise. The JavaScript counts in BigInt; every step here is a remainder of the same whole
/// number, so a hundred and twenty-eight bits hold it.
pub fn trip_name(sheet: V) -> V {
    const LAST: u128 = 10_000_000_000_000_000;
    let b = text::bytes(sheet);
    let n = if b.iter().all(|c| c.is_ascii_hexdigit()) {
        b.iter().fold(0u128, |n, c| (n * 16 + (*c as char).to_digit(16).unwrap() as u128) % LAST)
    } else {
        let mut n = 0u128;
        for c in arrays::Iter::of(sheet) { n = (n * 131 + text::unit(c, 0).unwrap_or(0) as u128) % (LAST * 100); }
        n % LAST
    };
    text::new(format!("t{n:016}").as_bytes())
}

/* ---- THE BOOKING LAW'S EXPORTS (engine/apply.mjs), AS THEY CROSS. Two things a call of it needs are not in its arguments' own text: which
   entry made each of a plan's moves (the weak tables MOVE_OF and PLANNED), which goes beside the plan as a list in the order of its moves,
   or null for what is no plan; and the caller's own nextRid and sortBook, named "engine" where they are the engine's. The other half is the
   last lines of engine/apply.mjs. ---- */

/// A plan handed in, with the entry of each of its moves.
fn tagged(plan: V, by: V) {
    if !by.is_arr() { return; }
    sets::add(apply::PLANNED(), plan);
    let moves = plan.get(k::moves);
    for i in 0..arrays::len(by) { sets::map_set(apply::MOVE_OF(), js::nth(moves, i as f64), arrays::at(by, i)); }
}
/// The same, handed out.
fn tags(plan: V) -> V {
    if !plan.is_plain() || !sets::has(apply::PLANNED(), plan) { return NULL; }
    arrays::map(plan.get(k::moves), &|m: V, _: f64| -> V { sets::map_get(apply::MOVE_OF(), m) })
}
/// What the law reads beside the book. A caller's own nextRid reads each row's rid and nothing else, so that is what it is sent.
fn beside(ctx: V) -> V {
    if !ctx.is_plain() { return ctx; }
    /* a copy: what is put in it is not the caller's to have back */
    let ctx = objects::assign_all(objects::new(12), &[ctx]);
    let mint = ctx.get(k::nextRid);
    if mint.is(s!("engine")) { objects::set(ctx, k::nextRid, funcs::new(Box::new(|a: &[V]| rid::nextRid(js::arg(a, 0), js::arg(a, 1))))); }
    else if funcs::is(mint) {
        objects::set(ctx, k::nextRid, funcs::new(Box::new(move |a: &[V]| {
            let rows = js::arg(a, 0);
            let rids = if rows.is_arr() { arrays::map(rows, &|r: V, _: f64| -> V { if r.is_plain() { objects::lit(&[k::rid], &[r.get(k::rid)]) } else { r } }) } else { rows };
            funcs::call(mint, &[rids, js::arg(a, 1)])
        })));
    }
    let order = ctx.get(k::sortBook);
    if order.is(s!("engine")) { objects::set(ctx, k::sortBook, funcs::new(Box::new(|a: &[V]| sort::sortBook(js::arg(a, 0))))); }
    else if funcs::is(order) { js::host::fail("\u{4}a sort of the caller's own"); }
    ctx
}
pub fn moves_of(a: &[V]) -> V { tagged(js::arg(a, 0), js::arg(a, 2)); apply::movesOf(js::arg(a, 0), js::arg(a, 1)) }
pub fn plan_batch(a: &[V]) -> V {
    let p = apply::planBatch(js::arg(a, 0), js::arg(a, 1), js::arg(a, 2), beside(js::arg(a, 3)));
    objects::lit(&[key!("answer"), key!("by")], &[p, tags(p)])
}
pub fn apply_batch(a: &[V]) -> V {
    let r = apply::applyBatch(js::arg(a, 0), js::arg(a, 1), js::arg(a, 2), beside(js::arg(a, 3)));
    objects::lit(&[key!("answer"), key!("by")], &[r, tags(r.get(k::plan))])
}
pub fn apply_entry(a: &[V]) -> V { apply::applyEntry(js::arg(a, 0), js::arg(a, 1), beside(js::arg(a, 2))) }
pub fn apply_into(a: &[V]) -> V {
    tagged(js::arg(a, 1), js::arg(a, 5));
    apply::applyInto(js::arg(a, 0), js::arg(a, 1), js::arg(a, 2), js::arg(a, 3), beside(js::arg(a, 4)))
}
