//! Date: a time value, and the few questions the engine asks one, all in UTC.

use super::heap::{alloc, at};
use super::*;
use crate::jsdate;

pub const DATE: u32 = 3;
pub const HEAD: u32 = 16;
#[repr(C)]
struct D { kind: u32, pad: u32, time: f64 }

/* TimeClip: whole milliseconds inside the language's range, or no time at all */
fn clip(t: f64) -> f64 { if t.is_finite() && t.abs() <= 8.64e15 { t.trunc() + 0.0 } else { f64::NAN } }
pub fn new(t: f64) -> V { let a = alloc(16); unsafe { *at::<D>(a) = D { kind: DATE, pad: 0, time: clip(t) }; } V::heap(T_MORE, a) }
/// `new Date(x)`: another date's time, text read as a date (a list or an object is its text here), or a time value
pub fn from(x: V) -> V { new(if x.on_heap() || x.is_text() { if is(x) { time(x) } else { ops::date_parse(x) } } else { x.n() }) }
pub fn is(x: V) -> bool { x.kind() == DATE }
pub fn time(x: V) -> f64 { unsafe { (*at::<D>(x.addr())).time } }
fn own(x: V, name: K) -> f64 { if !is(x) { ops::no_call(x, name); } time(x) }
use super::words::k;
/// `d.getTime()`
pub fn get_time(x: V) -> f64 { own(x, k::getTime) }
/// `new Date(t).toISOString()`
#[inline(never)]
pub fn iso(t: f64) -> V { match jsdate::to_iso(clip(t)) { Some(s) => text::new(s.as_bytes()), None => host::fail("\u{2}Invalid time value") } }
pub fn to_iso(x: V) -> V { iso(own(x, k::toISOString)) }
const DAY: f64 = 86_400_000.0;
/// `d.getUTCDay()`
pub fn day_of_week(x: V) -> f64 { let t = own(x, k::getUTCDay); if t != t { return t; } ((t / DAY).floor() + 4.0).rem_euclid(7.0) }
/// `d.getUTCDate()`
pub fn day_of_month(x: V) -> f64 { let t = own(x, k::getUTCDate); if t != t { return t; } let s = jsdate::to_iso(t).unwrap(); let i = s.len() - 16; s[i..i + 2].parse().unwrap() }
/// `d.setUTCDate(n)`
pub fn set_day_of_month(x: V, n: f64) -> f64 {
    let t = own(x, k::setUTCDate);
    let to = clip(t + (n.trunc() - day_of_month(x)) * DAY);
    unsafe { (*at::<D>(x.addr())).time = to; }
    to
}
/// `String(d)`: the runtime's own words, its zone's name in them.
pub fn said(x: V) -> V { host::date_said(time(x)) }
