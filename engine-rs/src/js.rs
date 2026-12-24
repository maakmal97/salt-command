//! The language's own reading of a value, for the ported modules (R5): what `+x`, `String(x)`, truthiness, a property read and `<`
//! give on a value as the JavaScript engine holds it. `None` stands for `undefined` (an absent key, or an argument not given).

use crate::jsnum;
use crate::value::Value;
use std::cmp::Ordering;

pub type V<'a> = Option<&'a Value>;
/// An undefined that crossed the wire as a value (Value::Undef) read as the absent one: every reader below starts here.
pub fn d(v: V) -> V { match v { Some(Value::Undef) => None, x => x } }

/// `x[k]` on any value: a key of an object, an index of an array or of text (one UTF-16 unit), else undefined. A read on null or
/// undefined is the caller's TypeError (`read`).
pub fn get<'a>(v: V<'a>, k: &str) -> V<'a> {
    d(match d(v) {
        Some(Value::Obj(o)) => o.get(k),
        Some(Value::Arr(a)) => k.parse::<usize>().ok().filter(|i| k == i.to_string()).and_then(|i| a.get(i)),
        _ => None,
    })
}
/// `x.k` where x may be null or undefined: V8's TypeError text when it is.
pub fn read<'a>(v: V<'a>, k: &str) -> Result<V<'a>, String> {
    match d(v) {
        None => Err(format!("Cannot read properties of undefined (reading '{}')", k)),
        Some(Value::Null) => Err(format!("Cannot read properties of null (reading '{}')", k)),
        _ => Ok(get(v, k)),
    }
}
pub fn truthy(v: V) -> bool {
    match d(v) {
        None | Some(Value::Null) => false,
        Some(Value::Bool(b)) => *b,
        Some(Value::Num(n)) => !(n.is_nan() || *n == 0.0),
        Some(Value::Str(s)) => !s.is_empty(),
        Some(_) => true,
    }
}
/// `a || b`
pub fn or<'a>(a: V<'a>, b: V<'a>) -> V<'a> { if truthy(a) { a } else { b } }
/// `String(x)`
pub fn string(v: V) -> String {
    match d(v) {
        None => "undefined".into(),
        Some(Value::Null) => "null".into(),
        Some(Value::Bool(b)) => if *b { "true".into() } else { "false".into() },
        Some(Value::Num(n)) => jsnum::to_js_string(*n),
        Some(Value::Str(s)) => s.clone(),
        Some(Value::Arr(a)) => a.iter().map(|x| match x { Value::Null | Value::Undef => String::new(), _ => string(Some(x)) }).collect::<Vec<_>>().join(","),
        Some(Value::Obj(_)) => "[object Object]".into(),
        Some(Value::Undef) => unreachable!(),
    }
}
/// `+x`
pub fn num(v: V) -> f64 {
    match d(v) {
        None => f64::NAN,
        Some(Value::Null) => 0.0,
        Some(Value::Bool(b)) => if *b { 1.0 } else { 0.0 },
        Some(Value::Num(n)) => *n,
        Some(Value::Str(s)) => jsnum::from_js_str(s),
        Some(Value::Arr(_)) => jsnum::from_js_str(&string(v)),
        Some(Value::Obj(_)) | Some(Value::Undef) => f64::NAN,
    }
}
pub fn is_num(v: V) -> bool { matches!(v, Some(Value::Num(_))) }
pub fn finite_num(v: V) -> Option<f64> { match v { Some(Value::Num(n)) if n.is_finite() => Some(*n), _ => None } }
/// `a < b` on two values (the abstract relational comparison): text against text by UTF-16 unit, anything else as numbers.
pub fn less(a: V, b: V) -> bool {
    let prim = |v: V| -> Value { match v { Some(Value::Arr(_)) | Some(Value::Obj(_)) => Value::Str(string(v)), Some(x) => x.clone(), None => Value::Num(f64::NAN) } };
    let (pa, pb) = (prim(d(a)), prim(d(b)));
    if let (Value::Str(x), Value::Str(y)) = (&pa, &pb) { return crate::jscmp::cmp_utf16(x, y) == Ordering::Less; }
    let (x, y) = (num(Some(&pa)), num(Some(&pb)));
    x < y
}
/// `a === b` on two values that came from JSON (an object or array is never === another)
pub fn strict_eq(a: V, b: V) -> bool {
    match (d(a), d(b)) {
        (None, None) => true,
        (Some(Value::Null), Some(Value::Null)) => true,
        (Some(Value::Bool(x)), Some(Value::Bool(y))) => x == y,
        (Some(Value::Num(x)), Some(Value::Num(y))) => x == y,
        (Some(Value::Str(x)), Some(Value::Str(y))) => x == y,
        _ => false,
    }
}
/// `(+x).toFixed(d)` then unary plus: the figure to d places as a number
pub fn fixed(x: f64, d: u32) -> f64 { jsnum::from_js_str(&jsnum::to_fixed(x, d)) }
/// `t.length` in UTF-16 units
pub fn len16(s: &str) -> usize { s.encode_utf16().count() }
/// `s.trim()`
pub fn trim(s: &str) -> &str { s.trim_matches(jsnum::js_space) }
