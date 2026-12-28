//! What only the runtime can answer. A module built for wasm asks its host for these eight and nothing else; a native build (cargo test)
//! answers them itself, near enough for a test.
//!
//!   pow      Math.pow, and
//!   log      Math.log: the language leaves the last digit of either to the runtime, and Cloudflare's rounds one logarithm in ten otherwise
//!            than Node does (27 Dec 2026). So the host's own is asked, and the figure is the one its JavaScript gives
//!   now      Date.now
//!   date     Date.parse of text that is not a day or a UTC instant: a zone-less time, a legacy form
//!   text     Unicode's tables: a normal form, the case of a letter outside ASCII
//!   said     a date as String says it
//!   attempt  try/catch: the host calls back `salt_step` inside its own try, and answers whether it came through
//!   outside  a function the caller handed in

use super::heap::Addr;
use super::*;

pub const NFD: u32 = 0;
pub const NFC: u32 = 1;
pub const LOWER: u32 = 2;
pub const UPPER: u32 = 3;

#[cfg(target_arch = "wasm32")]
mod out {
    #[link(wasm_import_module = "host")]
    extern "C" {
        pub fn pow(x: f64, y: f64) -> f64;
        pub fn log(x: f64) -> f64;
        pub fn now() -> f64;
        pub fn date(ptr: *const u8, len: usize) -> f64;
        /* each leaves its text in the buffer `salt_room` gives and answers its length */
        pub fn text(what: u32, ptr: *const u8, len: usize) -> usize;
        pub fn said(t: f64) -> usize;
        pub fn attempt(step: *const u8) -> i32;
        pub fn outside(no: u32, ptr: *const u8, len: usize) -> usize;
    }
}
#[cfg(not(target_arch = "wasm32"))]
mod out {
    pub unsafe fn pow(x: f64, y: f64) -> f64 { x.powf(y) }
    pub unsafe fn log(x: f64) -> f64 { x.ln() }
    pub unsafe fn now() -> f64 { 1.8e12 }
    pub unsafe fn date(_: *const u8, _: usize) -> f64 { f64::NAN }
    pub unsafe fn text(_: u32, p: *const u8, n: usize) -> usize { let b = std::slice::from_raw_parts(p, n); super::room(n).copy_from_slice(b); n }
    pub unsafe fn said(_: f64) -> usize { 0 }
    pub unsafe fn attempt(step: *const u8) -> i32 {
        std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| (*(step as *mut super::Step))())).is_err() as i32
    }
    pub unsafe fn outside(_: u32, _: *const u8, _: usize) -> usize { 0 }
}

/* the host's texts come back through one buffer */
static mut ROOM: Vec<u8> = Vec::new();
fn room(n: usize) -> &'static mut [u8] { unsafe { ROOM.clear(); ROOM.resize(n, 0); &mut ROOM[..] } }
/// Room for `n` bytes of the host's answer.
#[no_mangle]
pub extern "C" fn salt_room(n: usize) -> *mut u8 { room(n).as_mut_ptr() }
pub fn answer(n: usize) -> &'static [u8] { unsafe { &ROOM[..n] } }

/* a figure of the runtime's own making: what is no figure there may carry any bits, and some of them are other values here */
#[inline(always)] pub fn figure(x: f64) -> f64 { if x.to_bits() << 1 > 0xFFE0_0000_0000_0000 { f64::from_bits(super::NOT_A_NUMBER.0) } else { x } }
#[inline(always)] pub fn pow(x: f64, y: f64) -> f64 { figure(unsafe { out::pow(x, y) }) }
#[inline(always)] pub fn log(x: f64) -> f64 { figure(unsafe { out::log(x) }) }
pub fn now() -> f64 { unsafe { out::now() } }
pub fn date_parse(v: V) -> f64 { let b = text::bytes(v); figure(unsafe { out::date(b.as_ptr(), b.len()) }) }
pub fn text(what: u32, v: V) -> V { let b = text::bytes(v); let n = unsafe { out::text(what, b.as_ptr(), b.len()) }; text::new(answer(n)) }
pub fn date_said(t: f64) -> V { let n = unsafe { out::said(t) }; text::new(answer(n)) }
pub fn outside(no: u32, args: &[u8]) -> &'static [u8] { let n = unsafe { out::outside(no, args.as_ptr(), args.len()) }; answer(n) }

/* ---- throw and catch ---- */

/* the text of what was thrown: "\u{1}" first for a TypeError, "\u{2}" for a RangeError, "\u{3}" for a SyntaxError, "\u{4}" where the call
   cannot be carried, nothing for an Error */
static mut THROWN: Vec<u8> = Vec::new();
/* whether the machine stopped because the engine threw. Where it stopped for anything else (a fault of the port's own, the stack's end)
   nothing of the engine's may catch it: it goes out to the host, which answers with the JavaScript */
static mut SAID: bool = false;
pub fn thrown() -> &'static mut Vec<u8> { unsafe { &mut *std::ptr::addr_of_mut!(THROWN) } }
/// `throw new Error(text)`: the text is left for whoever catches it, and the machine stops here.
#[cold]
#[inline(never)]
pub fn fail(text: &str) -> ! { leave(text.as_bytes()) }
/// `throw new Error(v)`
#[cold]
#[inline(never)]
pub fn throw(v: V) -> ! { leave(text::bytes(v.text())) }
fn leave(text: &[u8]) -> ! {
    let t = thrown();
    t.clear();
    t.extend_from_slice(text);
    unsafe { SAID = true; }
    stop()
}
#[cfg(target_arch = "wasm32")]
fn stop() -> ! { core::arch::wasm32::unreachable() }
#[cfg(not(target_arch = "wasm32"))]
fn stop() -> ! { std::panic::panic_any(()) }

type Step<'a> = &'a mut dyn FnMut();
/// The host's way back in: runs the step `attempt` was given.
///
/// # Safety
/// `step` is the pointer `attempt` handed the host, within that same call.
#[no_mangle]
pub unsafe extern "C" fn salt_step(step: *const u8) { let f = &mut *(step as *mut Step); f() }
/// What came of a step: it ran, the engine threw, or the port itself failed.
#[derive(PartialEq, Clone, Copy)]
pub enum End { Ran, Threw, Fault }
#[inline(never)]
pub fn tried(mut body: impl FnMut()) -> End {
    let deep = heap::depth();
    let mut step: Step = &mut body;
    let bad = unsafe { out::attempt(&mut step as *mut Step as *const u8) };
    if bad == 0 { return End::Ran; }
    heap::set_depth(deep);
    unsafe { if SAID { SAID = false; End::Threw } else { End::Fault } }
}
/// `try { ... }`: whether the body came through. What it made and changed before it threw stands, as in the language. What the engine does not
/// carry is no error of the language's, so no `catch` of the engine's hears of it: it goes on out to the host, and the JavaScript answers.
pub fn attempt(body: impl FnMut()) -> bool {
    match tried(body) {
        End::Ran => true,
        End::Threw if thrown().first() != Some(&4) => false,
        End::Threw => { unsafe { SAID = true; } stop() }
        End::Fault => stop(),
    }
}
/// The call asks for something of the language this engine does not hold: it is said, never guessed at, and the JavaScript answers.
#[cold]
#[inline(never)]
pub fn not_carried(parts: &[&str]) -> ! { fail(&(String::from("\u{4}") + &parts.concat())) }

/* ---- a loop that does not end ---- */

/// The turns one call's `while` and `for (;;)` loops may take between them, seventeen million. Pricing the whole book took 323,000 of them on 27 Dec 2026,
/// a booking 200. A call past it is not carried, so a loop this engine would never leave ends in seconds and the JavaScript answers.
pub const TURNS: u32 = 1 << 24;
static mut LEFT: u32 = TURNS;
/// One turn of such a loop: the first line of its body.
#[inline(always)]
pub fn turn() { unsafe { if LEFT == 0 { not_carried(&["a loop past its last turn"]) } LEFT -= 1; } }
/// Gives a call its turns, and answers what was left of the last one's.
pub fn turns(n: u32) -> u32 { unsafe { std::mem::replace(&mut LEFT, n) } }

/* ---- what stands between calls ---- */

static mut FIXED: Addr = 0;
static mut KEPT: Addr = 0;
/// Everything made up to now stays, and is never written to: the modules' own constants.
pub fn fix() { unsafe { FIXED = heap::top(); KEPT = FIXED; } }
/// Everything made up to now stands until it is let go of: what the caller holds here (rt/hold.rs).
pub fn keep() { unsafe { KEPT = heap::top(); } }
/// Whether what is at `a` outlives the call. Its text never remembers an atom's number, which the call's end may give to another.
#[inline(always)]
pub fn kept(a: Addr) -> bool { unsafe { a < KEPT } }
/// The first address above what stands.
pub fn kept_to() -> Addr { unsafe { KEPT } }
/// Whether it is one of the engine's own constants.
#[inline(always)]
pub fn fixed(a: Addr) -> bool { unsafe { a < FIXED } }

/* WHAT IS THE CALLER'S, AND WHAT IS NOT WRITTEN INTO UNSEEN. In a Worker one mark says both. On the page a question asked inside another raises KEPT over all the outer
   one has made, so that a write there is told; but none of that is the caller's to know by its address, so HIS stays, and KEPT goes back when the question ends */
#[cfg(not(feature = "page"))]
pub use self::{kept as his, kept_to as his_to};
#[cfg(feature = "page")]
static mut HIS: Addr = 0;
#[cfg(feature = "page")]
pub fn his_now() { unsafe { HIS = KEPT; } }
#[cfg(feature = "page")]
pub fn his(a: Addr) -> bool { unsafe { a < HIS } }
#[cfg(feature = "page")]
pub fn his_to() -> Addr { unsafe { HIS } }
#[cfg(feature = "page")]
pub fn keep_to(a: Addr) { unsafe { KEPT = a; } }
