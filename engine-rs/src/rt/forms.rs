//! What the engine is written in: an object, a list and a text as they are laid out in the code, and what the language asks of a value as that
//! value's own method. A figure or a yes/no goes in anywhere a value does (`ToV`), and a word in quotes is the word (`s!("paid")` elsewhere). Nothing here does anything of its own: each is one call of the
//! module that does it, and is gone once compiled.
//!
//!   obj! { kind: "paid", cash: 0.0, note }     an object; a key that is no name in quotes; `..x` for all of x's own; `[key]: v` for a key worked out
//!   list!["paid", day]   spread![..a, b]       a list; one with another's elements in it
//!   cat!["paid ", cash, " on ", day]           the parts one after another as text
//!   take!(x, date, note = NULL, from as was)   `let` for each named: x's own fields, one not there being what it says; `take!(x, [a, b])` a list's

use super::*;

/// One part of what is laid out: a word in quotes is the word, a figure the figure, anything else what it answers.
#[macro_export]
macro_rules! val {
    (NULL) => { $crate::rt::NULL };
    (UNDEF) => { $crate::rt::UNDEF };
    (TRUE) => { $crate::rt::TRUE };
    (FALSE) => { $crate::rt::FALSE };
    (EMPTY) => { $crate::rt::EMPTY };
    ($w:literal) => {{ const A: $crate::rt::V = $crate::rt::forms::Lit($w).v(); A }};
    ($x:expr) => { $crate::rt::ToV::v($x) };
}
/// What stands in the code as it is written: a word or a figure, worked out while it compiles.
#[doc(hidden)]
pub struct Lit<T>(pub T);
impl Lit<&'static str> { pub const fn v(self) -> V { V::atom(atoms::word(self.0)) } }
impl Lit<f64> { pub const fn v(self) -> V { V::num(self.0) } }

/// An object: its keys in the order they are written.
#[macro_export]
macro_rules! obj {
    /* names alone: the keys side by side, then what they hold */
    (@lit [$($k:ident)*] [$($v:expr,)*]) => { $crate::rt::objects::lit(&[$($crate::rt::words::k::$k),*], &[$($v),*]) };
    (@lit [$($k:ident)*] [$($v:expr,)*] $n:ident : $w:tt $(, $($r:tt)*)?) => { $crate::obj!(@lit [$($k)* $n] [$($v,)* $crate::val!($w),] $($($r)*)?) };
    (@lit [$($k:ident)*] [$($v:expr,)*] $n:ident : $x:expr $(, $($r:tt)*)?) => { $crate::obj!(@lit [$($k)* $n] [$($v,)* $crate::rt::ToV::v($x),] $($($r)*)?) };
    (@lit [$($k:ident)*] [$($v:expr,)*] $n:ident $(, $($r:tt)*)?) => { $crate::obj!(@lit [$($k)* $n] [$($v,)* $crate::rt::ToV::v($n),] $($($r)*)?) };
    /* anything else: one key after another */
    (@n) => { 0 };
    (@n .. $x:expr $(, $($r:tt)*)?) => { 1 + $crate::obj!(@n $($($r)*)?) };
    (@n $k:tt : $x:expr $(, $($r:tt)*)?) => { 1 + $crate::obj!(@n $($($r)*)?) };
    (@n $k:ident $(, $($r:tt)*)?) => { 1 + $crate::obj!(@n $($($r)*)?) };
    (@put $o:ident) => {};
    (@put $o:ident .. $x:expr $(, $($r:tt)*)?) => { $crate::rt::objects::assign($o, $x); $crate::obj!(@put $o $($($r)*)?); };
    (@put $o:ident $k:tt : $w:tt $(, $($r:tt)*)?) => { $crate::obj!(@one $o $k $crate::val!($w)); $crate::obj!(@put $o $($($r)*)?); };
    (@put $o:ident $k:tt : $x:expr $(, $($r:tt)*)?) => { $crate::obj!(@one $o $k $crate::rt::ToV::v($x)); $crate::obj!(@put $o $($($r)*)?); };
    (@put $o:ident $k:ident $(, $($r:tt)*)?) => { $crate::obj!(@one $o $k $crate::rt::ToV::v($k)); $crate::obj!(@put $o $($($r)*)?); };
    (@one $o:ident $k:ident $v:expr) => { $crate::rt::objects::set($o, $crate::rt::words::k::$k, $v); };
    (@one $o:ident $k:literal $v:expr) => { $crate::rt::objects::set($o, $crate::key!($k), $v); };
    (@one $o:ident [$k:expr] $v:expr) => { let c = $crate::rt::ToV::v($k).text(); $crate::rt::put($o, c, $v); };
    (@which [$($all:tt)*] $($k:ident $(: $v:expr)?),+ $(,)?) => { $crate::obj!(@lit [] [] $($all)*) };
    (@which [.. $x:expr $(, $($r:tt)*)?] $($any:tt)*) => {{ let o = $crate::rt::objects::copy($x, $crate::obj!(@n $($($r)*)?)); $crate::obj!(@put o $($($r)*)?); o }};
    (@which [$($all:tt)*] $($any:tt)*) => {{ let o = $crate::rt::objects::new($crate::obj!(@n $($all)*)); $crate::obj!(@put o $($all)*); o }};
    () => { $crate::rt::objects::new(0) };
    ($($r:tt)+) => { $crate::obj!(@which [$($r)+] $($r)+) };
}

/// A list.
#[macro_export]
macro_rules! list {
    (@ [$($d:expr,)*]) => { $crate::rt::arrays::of(&[$($d),*]) };
    (@ [$($d:expr,)*] $w:tt $(, $($r:tt)*)?) => { $crate::list!(@ [$($d,)* $crate::val!($w),] $($($r)*)?) };
    (@ [$($d:expr,)*] $x:expr $(, $($r:tt)*)?) => { $crate::list!(@ [$($d,)* $crate::rt::ToV::v($x),] $($($r)*)?) };
    () => { $crate::rt::arrays::new(0) };
    ($($r:tt)+) => { $crate::list!(@ [] $($r)+) };
}

/// A list with another's elements among its own: `spread![..a, b]`.
#[macro_export]
macro_rules! spread {
    (@n) => { 0 };
    (@n .. $x:expr $(, $($r:tt)*)?) => { 1 + $crate::spread!(@n $($($r)*)?) };
    (@n $x:expr $(, $($r:tt)*)?) => { 1 + $crate::spread!(@n $($($r)*)?) };
    (@put $a:ident) => {};
    (@put $a:ident .. $x:expr $(, $($r:tt)*)?) => { $crate::rt::arrays::extend($a, $x); $crate::spread!(@put $a $($($r)*)?); };
    (@put $a:ident $w:tt $(, $($r:tt)*)?) => { $crate::rt::arrays::push($a, $crate::val!($w)); $crate::spread!(@put $a $($($r)*)?); };
    (@put $a:ident $x:expr $(, $($r:tt)*)?) => { $crate::rt::arrays::push($a, $crate::rt::ToV::v($x)); $crate::spread!(@put $a $($($r)*)?); };
    (.. $x:expr $(,)?) => { $crate::rt::arrays::listed($x) };
    ($($r:tt)+) => {{ let a = $crate::rt::arrays::new($crate::spread!(@n $($r)+)); $crate::spread!(@put a $($r)+); a }};
}

/// The parts one after another as text.
#[macro_export]
macro_rules! cat {
    (@ [$($d:expr,)*]) => { $crate::rt::cat(&[$($d),*]) };
    (@ [$($d:expr,)*] $w:tt $(, $($r:tt)*)?) => { $crate::cat!(@ [$($d,)* $crate::val!($w),] $($($r)*)?) };
    (@ [$($d:expr,)*] $x:expr $(, $($r:tt)*)?) => { $crate::cat!(@ [$($d,)* $crate::rt::ToV::v($x),] $($($r)*)?) };
    ($($r:tt)+) => { $crate::cat!(@ [] $($r)+) };
}

/// Names for what an object or a list holds, as the language's `const {a, b = 0} = x` gives them. The first asked for says so where x is nothing.
#[macro_export]
macro_rules! take {
    (@must $x:ident $k:ident) => { $crate::rt::must($x, $crate::rt::words::k::$k).get($crate::rt::words::k::$k) };
    (@get $x:ident $k:ident) => { $x.get($crate::rt::words::k::$k) };
    /* `@go x how [the keys named so far] what is left`; the first of them says so where x is nothing (`must`) */
    (@go $x:ident $m:ident [$($g:ident)*]) => {};
    (@go $x:ident $m:ident [$($g:ident)*] .. $rest:ident) => { let $rest = $crate::rt::objects::without($x, &[$($crate::rt::words::k::$g),*]); };
    (@go $x:ident $m:ident [$($g:ident)*] $k:ident as $w:ident = $d:tt $(, $($r:tt)*)?) => { let $w = $crate::rt::given($crate::take!(@$m $x $k), || $crate::val!($d)); $crate::take!(@go $x get [$($g)* $k] $($($r)*)?); };
    (@go $x:ident $m:ident [$($g:ident)*] $k:ident as $w:ident = $d:expr $(, $($r:tt)*)?) => { let $w = $crate::rt::given($crate::take!(@$m $x $k), || $crate::rt::ToV::v($d)); $crate::take!(@go $x get [$($g)* $k] $($($r)*)?); };
    (@go $x:ident $m:ident [$($g:ident)*] $k:ident as $w:ident $(, $($r:tt)*)?) => { let $w = $crate::take!(@$m $x $k); $crate::take!(@go $x get [$($g)* $k] $($($r)*)?); };
    (@go $x:ident $m:ident [$($g:ident)*] $k:ident $($r:tt)*) => { $crate::take!(@go $x $m [$($g)*] $k as $k $($r)*); };
    ($x:expr, [$a:ident]) => { let t = $x; let $a = $crate::rt::item(t, 0); };
    ($x:expr, [$a:ident, $b:ident]) => { let t = $x; let $a = $crate::rt::item(t, 0); let $b = $crate::rt::item(t, 1); };
    ($x:expr, [$a:ident, $b:ident, $c:ident]) => { let t = $x; let $a = $crate::rt::item(t, 0); let $b = $crate::rt::item(t, 1); let $c = $crate::rt::item(t, 2); };
    ($x:expr, [$a:ident, $b:ident, $c:ident, $d:ident]) => { let t = $x; let $a = $crate::rt::item(t, 0); let $b = $crate::rt::item(t, 1); let $c = $crate::rt::item(t, 2); let $d = $crate::rt::item(t, 3); };
    ($x:expr, $($r:tt)+) => { let t = $x; $crate::take!(@go t must [] $($r)+); };
}

/// What a module works out once, when the engine starts (`fill`, each module's own list in the order one needs another), and reads from then on
/// as the value it is: `RULES.get(k::creditDays)`, and `*RULES` where it is handed on.
pub struct Table { made: fn() -> V, at: std::cell::UnsafeCell<V> }
/* the engine runs on one thread */
unsafe impl Sync for Table {}
impl Table { pub const fn of(made: fn() -> V) -> Table { Table { made, at: std::cell::UnsafeCell::new(UNDEF) } } }
impl std::ops::Deref for Table { type Target = V; #[inline(always)] fn deref(&self) -> &V { unsafe { &*self.at.get() } } }
pub fn fill(tables: &[&Table]) { for t in tables { let v = (t.made)(); unsafe { *t.at.get() = v; } } }

impl V {
    /* ---- what an object holds ---- */
    /// `x.k = v`
    #[inline(always)] pub fn set(self, k: K, v: impl ToV) { objects::set(self, k, v.v()) }
    /// `x[key]`
    #[inline(always)] pub fn at(self, key: V) -> V { ops::at(self, key) }
    /// `x[i]`, `i` a figure
    #[inline(always)] pub fn nth(self, i: f64) -> V { ops::nth(self, i) }
    /// `x[key] = v`
    #[inline(always)] pub fn put(self, key: V, v: impl ToV) { ops::put(self, key, v.v()) }
    /// `delete x.k`
    #[inline(always)] pub fn delete(self, k: K) { ops::drop_key(self, k) }
    /// `Object.hasOwn(x, k)`
    #[inline(always)] pub fn has(self, k: K) -> bool { objects::has(self, k) }
    /// `Object.keys(x)`
    #[inline(always)] pub fn keys(self) -> V { objects::keys_of(self) }
    /// `Object.values(x)`
    #[inline(always)] pub fn values(self) -> V { objects::values_of(self) }
    /// `Object.entries(x)`
    #[inline(always)] pub fn entries(self) -> V { objects::entries_of(self) }
    /// The key a value names, for `has` and `delete`.
    #[inline(always)] pub fn key(self) -> K { ops::key_of(self) }

    /* ---- one value or another ---- */
    /// `x || y`
    #[inline(always)] pub fn or<T: ToV>(self, y: impl FnOnce() -> T) -> V { if self.t() { self } else { y().v() } }
    /// `x && y`
    #[inline(always)] pub fn and<T: ToV>(self, y: impl FnOnce() -> T) -> V { if self.t() { y().v() } else { self } }
    /// `x ?? y`
    #[inline(always)] pub fn nn<T: ToV>(self, y: impl FnOnce() -> T) -> V { if self.nil() { y().v() } else { self } }
    /// `x`, or `y` where it was not given
    #[inline(always)] pub fn given<T: ToV>(self, y: impl FnOnce() -> T) -> V { if self.is_undef() { y().v() } else { self } }

    /* ---- one value beside another ---- */
    /// `x === y`
    #[inline(always)] pub fn same(self, y: impl ToV) -> bool { ops::same(self, y.v()) }
    /// `x === n`
    #[inline(always)] pub fn is_n(self, n: f64) -> bool { ops::is_n(self, n) }
    /// `x < y`, as the language orders two values: two texts by their letters, anything else by its figure
    #[inline(always)] pub fn lt(self, y: impl ToV) -> bool { ops::lt(self, y.v()) }
    /// `x > y`
    #[inline(always)] pub fn gt(self, y: impl ToV) -> bool { ops::gt(self, y.v()) }
    /// `x <= y`
    #[inline(always)] pub fn le(self, y: impl ToV) -> bool { ops::le(self, y.v()) }
    /// `x >= y`
    #[inline(always)] pub fn ge(self, y: impl ToV) -> bool { ops::ge(self, y.v()) }

    /* ---- as a figure ---- */
    /// `+x || 0`
    #[inline(always)] pub fn n0(self) -> f64 { ops::or0(self.n()) }
    /// `+x.toFixed(d)`
    #[inline(always)] pub fn fix(self, d: usize) -> f64 { text::fix(ops::figure(self, words::k::toFixed), d) }
    /// `x.toFixed(d)`
    #[inline(always)] pub fn fixed(self, d: usize) -> V { text::fixed(ops::figure(self, words::k::toFixed), d) }
    /// `Number.isFinite(x)`
    #[inline(always)] pub fn finite(self) -> bool { ops::finite(self) }
    /// `typeof x === "object"`: null too
    #[inline(always)] pub fn is_object(self) -> bool { ops::is_object(self) }

    /* ---- a list's ---- */
    /// Its elements, one after another: `for (const y of x)`
    #[inline(always)] pub fn iter(self) -> arrays::Iter { arrays::Iter::of(self) }
    #[inline(always)] pub fn len(self) -> f64 { arrays::length(self) }
    #[inline(always)] pub fn push(self, v: impl ToV) -> f64 { arrays::push_to(self, v.v()) }
    #[inline(always)] pub fn map(self, f: &dyn Fn(V, f64) -> V) -> V { arrays::map(self, f) }
    #[inline(always)] pub fn filter(self, f: &dyn Fn(V, f64) -> bool) -> V { arrays::filter(self, f) }
    #[inline(always)] pub fn some(self, f: &dyn Fn(V, f64) -> bool) -> bool { arrays::some(self, f) }
    #[inline(always)] pub fn every(self, f: &dyn Fn(V, f64) -> bool) -> bool { arrays::every(self, f) }
    #[inline(always)] pub fn find(self, f: &dyn Fn(V, f64) -> bool) -> V { arrays::find(self, f) }
    #[inline(always)] pub fn find_index(self, f: &dyn Fn(V, f64) -> bool) -> f64 { arrays::find_index(self, f) }
    #[inline(always)] pub fn for_each(self, f: &dyn Fn(V, f64)) { arrays::for_each(self, f) }
    #[inline(always)] pub fn for_each_placed(self, f: &dyn Fn(V, f64)) { arrays::for_each_placed(self, f) }
    #[inline(always)] pub fn reduce(self, f: &dyn Fn(V, V, f64) -> V, from: impl ToV) -> V { arrays::reduce(self, f, from.v()) }
    /// `reduce` where what is carried is a figure
    #[inline(always)] pub fn sum(self, f: &dyn Fn(f64, V, f64) -> f64, from: f64) -> f64 { arrays::reduce_n(self, f, from) }
    #[inline(always)] pub fn flat_map(self, f: &dyn Fn(V, f64) -> V) -> V { arrays::flat_map(self, f) }
    #[inline(always)] pub fn sort(self, f: &dyn Fn(V, V) -> f64) -> V { arrays::sort(self, f) }
    /// `sort()`, as text
    #[inline(always)] pub fn sort_text(self) -> V { arrays::sort_text(self) }
    #[inline(always)] pub fn join(self, by: V) -> V { arrays::join(self, by) }
    /// `slice(a, b)` of a list or a text; `f64::INFINITY` is its end
    #[inline(always)] pub fn slice(self, a: f64, b: f64) -> V { arrays::slice(self, a, b) }
    #[inline(always)] pub fn concat(self, more: &[V]) -> V { arrays::concat(self, more) }
    #[inline(always)] pub fn includes(self, v: impl ToV) -> bool { arrays::includes(self, v.v()) }
    #[inline(always)] pub fn index_of(self, v: impl ToV) -> f64 { arrays::index_of(self, v.v()) }
    /// What a method is asked of, where what it is given has still to be worked out: nothing has no methods, and says so first.
    #[inline(always)] pub fn on(self, k: K) -> V { ops::on(self, k) }

    /* ---- a text's ---- */
    #[inline(always)] pub fn trim(self) -> V { text::trim(ops::own(self, words::k::trim)) }
    #[inline(always)] pub fn split(self, by: V) -> V { text::split(ops::own(self, words::k::split), by) }
    #[inline(always)] pub fn lower(self) -> V { text::lower(ops::own(self, words::k::toLowerCase)) }
    #[inline(always)] pub fn starts(self, with: V) -> bool { text::starts(ops::own(self, words::k::startsWith), with) }
    /// `x.replace(/source/flags, to)`; `to` holds no `$`
    #[inline(always)] pub fn replace(self, source: &'static str, flags: &str, to: V) -> V { regex::replace(source, flags, ops::own(self, words::k::replace), to) }

    /* ---- a function's ---- */
    #[inline(always)] pub fn call(self, args: &[V]) -> V { funcs::call(self, args) }
}

/// `a + b`: two figures' sum, or a text where either is one
#[inline(always)]
pub fn add(a: impl ToV, b: impl ToV) -> V { ops::add(a.v(), b.v()) }
