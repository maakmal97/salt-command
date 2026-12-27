//! Group A of docs/plan-engine-rust.html (R5, 20 Dec 2026): engine/rid.mjs, engine/sort.mjs, engine/expect.mjs and engine/oneoff.mjs in
//! Rust, line for line, under the switch of engine/wasm.mjs. Each body answers what its JavaScript twin answers on the same arguments,
//! a TypeError included (its text is V8's), and the suite's "both" run compares the two on every call until the JavaScript retires (R9).
//! engine/pinned.mjs is pinned.rs (R0); engine/rules.mjs, tables and no code, is rules.json, written from it by tools/rulesync.mjs.

use crate::js::{self, V};
use crate::jsnum;
use crate::value::{Obj, Value};

type Out = Result<Value, String>;
fn obj(pairs: Vec<(&str, Option<Value>)>) -> Value {
    /* an object the JavaScript writes as a literal has every key, an undefined one too: it crosses back as undefined (the wire's {"\u0000u": 1}) */
    let mut o = Obj::new();
    for (k, v) in pairs { o.set(k.to_string(), v.unwrap_or(Value::Undef)); }
    Value::Obj(o)
}
fn s(t: &str) -> Value { Value::Str(t.to_string()) }
fn n(x: f64) -> Value { Value::Num(x) }

/* ---- engine/rid.mjs ------------------------------------------------------------------------------------------------------- */

/// The largest number a rid `<prefix><digits>` holds among the rows (nextRid's loop); the JavaScript makes the closure from it.
pub fn rid_max(rows: V, prefix: &str) -> Out {
    let list: &[Value] = match rows {
        Some(Value::Arr(a)) => a,
        Some(Value::Str(_)) => &[],   /* text is iterable, and no character carries a rid */
        _ => return Err("rows is not iterable".into()),
    };
    let mut max = 0.0f64;
    for r in list {
        let rid = match js::get(Some(r), "rid") { Some(Value::Str(x)) if js::truthy(Some(r)) => x, _ => continue };
        if !rid.starts_with(prefix) { continue; }
        let tail = &rid[prefix.len()..];
        if tail.is_empty() || tail.chars().any(|c| !c.is_ascii_digit()) { continue; }
        max = jsnum::max(max, jsnum::from_js_str(tail));
    }
    Ok(n(max))
}

/// reservedRids(staged): every text rid a staged approval's row already holds.
pub fn reserved_rids(staged: V) -> Out {
    let approved = if js::truthy(staged) { js::get(staged, "approved") } else { staged };
    let list: &[Value] = match js::or(approved, None) {
        None => &[],
        Some(Value::Arr(a)) => a,
        Some(_) => return Err("((staged && staged.approved) || []).flatMap is not a function".into()),
    };
    let mut out = Vec::new();
    for a in list {
        if !js::truthy(Some(a)) { continue; }
        let row = js::get(Some(a), "row");
        if !js::truthy(row) { continue; }
        if let Some(Value::Arr(rids)) = js::get(row, "rids") {
            for x in rids { if let Value::Str(_) = x { out.push(x.clone()); } }
        }
    }
    Ok(Value::Arr(out))
}

/* ---- engine/expect.mjs ---------------------------------------------------------------------------------------------------- */

/// recvOf(p): a lot's units received as the engine reads them.
pub fn recv_of(p: V) -> f64 {
    if !js::truthy(p) || js::truthy(js::get(p, "cancelled")) || js::truthy(js::get(p, "defaulted")) || js::truthy(js::get(p, "pending")) { return 0.0; }
    let qty_or0 = { let q = js::num(js::get(p, "qty")); if q.is_nan() || q == 0.0 { 0.0 } else { q } };
    match js::get(p, "receivedQty") {
        None | Some(Value::Null) => if js::truthy(js::get(p, "inTransit")) { 0.0 } else { qty_or0 },
        r => jsnum::max(0.0, jsnum::min(js::num(r), qty_or0)),
    }
}

/// expectFault(row, expect): "" when the row still holds what the Correction was measured on, else why not.
pub fn expect_fault(row: V, expect: V) -> Out {
    let e = match expect { None => return Ok(s("")), Some(x) => x };
    let shape = "it names the row's figures in a shape the desk does not make";
    let o = match e { Value::Obj(o) if !o.entries().is_empty() => o, _ => return Ok(s(shape)) };
    if o.entries().iter().any(|(k, v)| !["cash", "deliveredQty", "receivedQty"].contains(&k.as_str()) || js::finite_num(Some(v)).is_none()) { return Ok(s(shape)); }
    let pick = |k: &str| if js::truthy(row) { js::get(row, k) } else { row };
    let cash = js::num(js::or(pick("cash"), Some(&Value::Num(0.0))));
    let deliv = js::num(js::or(pick("deliveredQty"), Some(&Value::Num(0.0))));
    if let Some(Value::Num(rq)) = o.get("receivedQty") {
        let got = recv_of(row);
        if (got - rq).abs() > 0.0004 {
            return Ok(s(&format!("the lot's goods moved since it was measured ({} unit received, not {})",
                jsnum::to_js_string(js::fixed(got, 4)), jsnum::to_js_string(js::fixed(*rq, 4)))));
        }
    }
    if let Some(Value::Num(c)) = o.get("cash") {
        if (cash - c).abs() > 0.004 {
            return Ok(s(&format!("the row's money moved since it was measured ({}, not {})", jsnum::to_fixed(cash, 2), jsnum::to_fixed(*c, 2))));
        }
    }
    if let Some(Value::Num(d)) = o.get("deliveredQty") {
        if (deliv - d).abs() > 0.0004 {
            return Ok(s(&format!("the row's goods moved since it was measured ({} unit, not {})", jsnum::to_js_string(deliv), jsnum::to_js_string(*d))));
        }
    }
    Ok(s(""))
}

/* ---- engine/sort.mjs ------------------------------------------------------------------------------------------------------ */

/* the first "date" at depth 1 of a master line: "date":"YYYY-MM-DD or date:'YYYY-MM-DD */
fn date_in_line(line: &str) -> Option<String> {
    let b = line.as_bytes();
    let (mut depth, mut in_str, mut esc) = (0i64, false, false);
    let digits = |t: &[u8]| -> Option<String> {
        if t.len() >= 10 && t[..4].iter().all(u8::is_ascii_digit) && t[4] == b'-' && t[5..7].iter().all(u8::is_ascii_digit) && t[7] == b'-' && t[8..10].iter().all(u8::is_ascii_digit) {
            Some(String::from_utf8_lossy(&t[..10]).into_owned())
        } else { None }
    };
    for i in 0..b.len() {
        let c = b[i];
        if in_str {
            if esc { esc = false; } else if c == b'\\' { esc = true; } else if c == b'"' { in_str = false; }
            continue;
        }
        /* a quote opens a string before the date is looked for, so the JavaScript's "date":" form never matches; only date:' does */
        if c == b'"' { in_str = true; continue; }
        if c == b'{' || c == b'[' { depth += 1; continue; }
        if c == b'}' || c == b']' { depth -= 1; continue; }
        if depth == 1 && b[i..].starts_with(b"date:'") { if let Some(d) = digits(&b[i + 6..]) { return Some(d); } }
    }
    None
}

/// dateOf(rec): a row's date (its own `date || null`), or the first top-level date of a master block's first line.
pub fn date_of(rec: V) -> Out {
    if let Some(Value::Obj(_)) = rec { let d = js::get(rec, "date"); return Ok(if js::truthy(d) { d.unwrap().clone() } else { Value::Null }); }
    /* const s = rec[0]; then s.length */
    let line: Option<String> = match rec {
        None | Some(Value::Null) | Some(Value::Undef) => { js::read(rec, "0")?; unreachable!() }
        Some(Value::Str(t)) => match t.encode_utf16().next() {
            Some(u) => Some(String::from_utf16_lossy(&[u])),
            None => return Err("Cannot read properties of undefined (reading 'length')".into()),
        },
        Some(Value::Arr(a)) => match a.first() {
            None => return Err("Cannot read properties of undefined (reading 'length')".into()),
            Some(Value::Null) => return Err("Cannot read properties of null (reading 'length')".into()),
            Some(Value::Undef) => return Err("Cannot read properties of undefined (reading 'length')".into()),
            Some(Value::Str(t)) => Some(t.clone()),
            Some(_) => None,   /* a number, a flag or an object has no length: the loop never runs */
        },
        Some(_) => return Err("Cannot read properties of undefined (reading 'length')".into()),
    };
    Ok(match line.and_then(|l| date_in_line(&l)) { Some(d) => Value::Str(d), None => Value::Null })
}

fn dates(recs: &[Value]) -> Result<Vec<Value>, String> { recs.iter().map(|r| date_of(Some(r))).collect() }
fn not_list(recs: V, method: &str) -> String {
    match recs {
        None => format!("Cannot read properties of undefined (reading '{}')", method),
        Some(Value::Null) => format!("Cannot read properties of null (reading '{}')", method),
        _ => format!("recs.{} is not a function", method),
    }
}

/* sortRecords' comparator, as V8's Array.prototype.sort calls it (crate::v8sort): a.d === b.d by index, null last, else a.d < b.d */
fn order(recs: &[Value], d: &[Value]) -> Vec<usize> {
    let cmp = |a: usize, b: usize| -> f64 {
        let (da, db) = (Some(&d[a]), Some(&d[b]));
        if js::strict_eq(da, db) { return a as f64 - b as f64; }
        if matches!(da, Some(Value::Null)) { return 1.0; }
        if matches!(db, Some(Value::Null)) { return -1.0; }
        if js::less(da, db) { -1.0 } else { 1.0 }
    };
    let idx: Vec<usize> = (0..recs.len()).collect();
    crate::v8sort::sort(&idx, &cmp)
}

fn indices(idx: Vec<usize>) -> Value { Value::Arr(idx.into_iter().map(|i| n(i as f64)).collect()) }
/// sortRecords(recs): the order, as each row's index in recs; engine/sort.mjs takes the caller's own rows in that order, so the rows
/// that come back are the ones handed in (Fable, 20 Dec 2026)
pub fn sort_records(recs: V) -> Out {
    let list = match recs { Some(Value::Arr(a)) => a, _ => return Err(not_list(recs, "map")) };
    let d = dates(list)?;
    Ok(indices(order(list, &d)))
}

fn out_of_order_list(list: &[Value]) -> Result<Vec<Value>, String> {
    let mut bad = Vec::new();
    let mut last: Value = Value::Null;
    let mut seen_undated = false;
    for (i, rec) in list.iter().enumerate() {
        let d = date_of(Some(rec))?;
        if let Value::Null = d { seen_undated = true; continue; }
        if seen_undated {
            bad.push(obj(vec![("i", Some(n(i as f64))), ("d", Some(d.clone())), ("why", Some(s("a dated row sits after an undated one")))]));
        } else if js::truthy(Some(&last)) && js::less(Some(&d), Some(&last)) {
            bad.push(obj(vec![("i", Some(n(i as f64))), ("d", Some(d.clone())), ("why", Some(s(&format!("{} sits after {}", js::string(Some(&d)), js::string(Some(&last))))))]));
        }
        if !seen_undated { last = d; }
    }
    Ok(bad)
}

/// outOfOrder(recs)
pub fn out_of_order(recs: V) -> Out {
    match recs { Some(Value::Arr(a)) => Ok(Value::Arr(out_of_order_list(a)?)), _ => Err(not_list(recs, "forEach")) }
}

/// One collection of sortBook (engine/sort.mjs asks for purchases, then sales): what is out of order and the order the sort gives.
/// engine/sort.mjs counts the moves and writes the book itself, by the caller's own rows, as the JavaScript does.
pub fn sort_part(rows: V) -> Out {
    let list = match rows { Some(Value::Arr(a)) => a, _ => return Err(not_list(rows, "forEach")) };
    let bad = out_of_order_list(list)?;
    let d = dates(list)?;
    Ok(obj(vec![("bad", Some(Value::Arr(bad))), ("order", Some(indices(order(list, &d))))]))
}

/* ---- engine/oneoff.mjs ---------------------------------------------------------------------------------------------------- */

fn rm(v: V) -> String {
    let x = js::num(v);
    let r = jsnum::round(x);
    if (x - r).abs() < 0.005 { jsnum::to_js_string(r) } else { jsnum::to_fixed(x, 2) }
}
pub const ONE_OFF_BAD: &str = "the reason is one line of 3 to 120 characters, with no < or >";
fn line_ok(t: V) -> bool {
    let t = match t { Some(Value::Str(t)) => t, _ => return false };
    let n16 = js::len16(t);
    t == js::trim(t) && (3..=120).contains(&n16)
        && !t.chars().any(|c| c == '<' || c == '>' || (c as u32) <= 0x1f || c == '\u{7f}' || c == '\u{2028}' || c == '\u{2029}')
}
/// reasonOf(b)
pub fn reason_of(b: V) -> Out {
    let o = if js::truthy(b) { js::get(b, "oneOff") } else { None };
    if !js::truthy(b) || matches!(o, None | Some(Value::Null)) { return Ok(obj(vec![("why", Some(Value::Null))])); }
    let t = match o { Some(Value::Str(x)) => Some(Value::Str(js::trim(x).to_string())), _ => None };
    Ok(if line_ok(t.as_ref()) { obj(vec![("why", t)]) } else { obj(vec![("error", Some(s(ONE_OFF_BAD)))]) })
}
/// outsideBand(total, fl, band)
pub fn outside_band(total: V, fl: V, band: V) -> Out {
    if !js::truthy(fl) || !js::truthy(js::get(fl, "exact")) { return Ok(Value::Null); }
    let total = match js::finite_num(total) { Some(t) => t, None => return Ok(Value::Null) };
    let floor = js::fixed(js::num(js::get(fl, "floor")), 2);
    let bc = js::num(js::get(band, "ceiling"));
    let ceiling = if js::truthy(band) && bc.is_finite() && bc > 0.0 { Some(js::fixed(bc, 2)) } else { None };
    let ceil_v = Some(ceiling.map(n).unwrap_or(Value::Null));
    if total < floor - 0.005 {
        return Ok(obj(vec![("side", Some(s("under"))), ("by", Some(n(js::fixed(floor - total, 2)))), ("floor", Some(n(floor))), ("ceiling", ceil_v)]));
    }
    if let Some(c) = ceiling {
        if total > c + 0.005 { return Ok(obj(vec![("side", Some(s("over"))), ("by", Some(n(js::fixed(total - c, 2)))), ("floor", Some(n(floor))), ("ceiling", ceil_v)])); }
    }
    Ok(Value::Null)
}
fn held_words_of(mark: V) -> Option<&'static str> {
    match mark { Some(Value::Str(m)) if m == "partner" => Some("their partner price"), Some(Value::Str(m)) if m == "friend" => Some("their friend price"), _ => None }
}
/// heldWords(mark)
pub fn held_words(mark: V) -> Out { Ok(held_words_of(mark).map(s).unwrap_or(Value::Null)) }
/// bandRefusal(out, fl, qty)
pub fn band_refusal(out: V, fl: V, qty: V) -> Out {
    let side = js::read(out, "side")?;
    let under = matches!(side, Some(Value::Str(x)) if x == "under");
    let fget = |k: &str| js::get(fl, k);
    let partner: V = if under && js::truthy(fl) && held_words_of(fget("held")).is_some() { fget("held") } else { None };
    let typed = js::fixed(js::num(js::get(out, "floor")) - js::num(js::get(out, "by")), 2);
    let cost = js::finite_num(fget("cost"));
    let loss = match (partner, cost) { (Some(_), Some(c)) if typed < c - 0.005 => Some(js::fixed(c - typed, 2)), _ => None };
    let at_q = format!(" at {} unit", js::string(qty));
    let error = if let Some(p) = partner {
        format!("{} under {} of {}{}{}. Give a reason and it stands as a one-off.", rm(js::get(out, "by")), held_words_of(Some(p)).unwrap(), rm(js::get(out, "floor")), at_q,
            loss.map(|l| format!(": a loss of {} on this order", rm(Some(&n(l))))).unwrap_or_default())
    } else if under {
        format!("{} under the Floor of {}{}: a loss of {} on this order. Give a reason and it stands as a one-off.", rm(js::get(out, "by")), rm(js::get(out, "floor")), at_q, rm(js::get(out, "by")))
    } else {
        format!("{} over the Ceiling of {}{}. Give a reason and it stands as a one-off.", rm(js::get(out, "by")), rm(js::get(out, "ceiling")), at_q)
    };
    let cl = |v: V| v.cloned();
    let mut r = Obj::new();
    r.set("ok".into(), Value::Bool(false));
    r.set("status".into(), n(409.0));
    let true_floor = match fget("trueFloor") { None | Some(Value::Null) => fget("floor"), t => t };
    if under {
        js::read(fl, "floor")?;
        r.set("underFloor".into(), Value::Bool(true));
        r.set("floor".into(), obj(vec![("rm", cl(fget("floor"))), ("at", cl(fget("at"))), ("exact", cl(fget("exact")))]));
    }
    if let Some(p) = partner {
        r.set("floor".into(), obj(vec![("rm", cl(true_floor)), ("at", cl(fget("at"))), ("exact", cl(fget("exact")))]));
        r.set("held".into(), obj(vec![("rm", cl(js::get(out, "floor"))), ("mark", Some(p.clone())), ("under", Some(Value::Bool(true)))]));
    }
    r.set("outside".into(), obj(vec![("side", cl(side)), ("by", cl(js::get(out, "by"))), ("floor", cl(js::get(out, "floor"))), ("ceiling", cl(js::get(out, "ceiling")))]));
    r.set("error".into(), s(&error));
    if partner.is_some() && !(typed < js::num(true_floor) - 0.005) { r.remove("underFloor"); }
    Ok(Value::Obj(r))
}
/// markOf(out, why)
pub fn mark_of(out: V, why: V) -> Out {
    let side = js::read(out, "side")?;
    Ok(obj(vec![("why", why.cloned()), ("side", side.cloned()), ("by", js::get(out, "by").cloned())]))
}
/// markOk(m)
pub fn mark_ok(m: V) -> Out {
    let o = match m { Some(Value::Obj(o)) => o, _ => return Ok(Value::Bool(false)) };
    let mut keys: Vec<&str> = o.keys().collect();
    keys.sort_by(|a, b| crate::jscmp::cmp_utf16(a, b));
    let ok = keys.join(",") == "by,side,why" && line_ok(o.get("why"))
        && matches!(o.get("side"), Some(Value::Str(x)) if x == "under" || x == "over")
        && matches!(js::finite_num(o.get("by")), Some(b) if b > 0.0 && b <= 1_000_000.0);
    Ok(Value::Bool(ok))
}
/// oneOffFlag(m, held)
pub fn one_off_flag(m: V, held: V) -> Out {
    let by = js::read(m, "by")?;
    let why = match js::get(m, "why") {
        Some(Value::Str(w)) => w.trim_end_matches('.').to_string(),
        None => return Err("Cannot read properties of undefined (reading 'replace')".into()),
        Some(Value::Null) => return Err("Cannot read properties of null (reading 'replace')".into()),
        Some(_) => return Err("m.why.replace is not a function".into()),
    };
    let under = matches!(js::get(m, "side"), Some(Value::Str(x)) if x == "under");
    let tail = if under { match held_words_of(held) { Some(w) => format!(" under {}", w), None => " under the Floor".into() } } else { " over the Ceiling".into() };
    Ok(s(&format!("One-off: {}{}, his reason: {}.", rm(by), tail, why)))
}

/* ---- the one door: a call by name, its arguments as JSON ------------------------------------------------------------------ */

/// Calls `name` on `args` (undefined where the caller gave none). Answers {"r": result} or {"t": the TypeError's text}.
pub fn call(name: &str, mut args: Vec<Option<Value>>) -> Value {
    while args.len() < 3 { args.push(None); }
    let a = |i: usize| args[i].as_ref();
    let text = |v: V| match v { Some(Value::Str(x)) => Some(x.clone()), _ => None };
    let r: Out = match name {
        "rid.ridMax" => match text(a(1)) { Some(p) => rid_max(a(0), &p), None => Err("engine: the prefix is not text".into()) },
        "rid.reservedRids" => reserved_rids(a(0)),
        "expect.recvOf" => Ok(n(recv_of(a(0)))),
        "expect.expectFault" => expect_fault(a(0), a(1)),
        "sort.dateOf" => date_of(a(0)),
        "sort.sortRecords" => sort_records(a(0)),
        "sort.outOfOrder" => out_of_order(a(0)),
        "sort.sortPart" => sort_part(a(0)),
        "oneoff.reasonOf" => reason_of(a(0)),
        "oneoff.outsideBand" => outside_band(a(0), a(1), a(2)),
        "oneoff.bandRefusal" => band_refusal(a(0), a(1), a(2)),
        "oneoff.markOf" => mark_of(a(0), a(1)),
        "oneoff.markOk" => mark_ok(a(0)),
        "oneoff.heldWords" => held_words(a(0)),
        "oneoff.oneOffFlag" => one_off_flag(a(0), a(1)),
        _ => Err(format!("engine: no export {}", name)),
    };
    match r { Ok(v) => obj(vec![("r", Some(v))]), Err(t) => obj(vec![("t", Some(s(&t)))]) }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::value::parse;
    fn p(t: &str) -> Value { parse(t).unwrap() }
    #[test]
    fn rids() {
        assert_eq!(rid_max(Some(&p(r#"[{"rid":"s009"},{"rid":"s10"},{"rid":"sx1"},{"rid":"p99"},null]"#)), "s").unwrap(), n(10.0));
        assert!(rid_max(Some(&Value::Null), "s").is_err());
    }
    #[test]
    fn dates_in_lines() {
        assert_eq!(date_in_line(r#"{"amend":[{"date":"2026-01-01"}],"date":"2026-02-03"}"#), None);
        assert_eq!(date_in_line(r#"{amend:[{date:'2026-01-01'}],date:'2026-02-03'}"#), Some("2026-02-03".into()));
        assert_eq!(date_in_line(r#"{rid:'s1',date:'2026-02-03'}"#), Some("2026-02-03".into()));
        assert_eq!(date_in_line(r#"{"note":"date:'2026-02-03'"}"#), None);
    }
    #[test]
    fn a_flag() {
        let m = p(r#"{"why":"a friend.","side":"under","by":12.5}"#);
        assert_eq!(one_off_flag(Some(&m), Some(&s("partner"))).unwrap(), s("One-off: 12.50 under their partner price, his reason: a friend."));
    }
}
