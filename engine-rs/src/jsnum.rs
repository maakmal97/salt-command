//! jsnum: JavaScript's arithmetic and printing, exactly (D2 and R3 of docs/plan-engine-rust.html).
//!
//! The port keeps amount as the same 64-bit float JavaScript holds, so "equal to the old engine, byte for byte" is a test that can
//! pass. Where Rust's own library differs from the language, this module is the language: `to_fixed` takes an exact tie away from
//! zero (Number.prototype.toFixed), `round` takes a half up (Math.round, so -2.5 is -2), `to_js_string` prints a whole number with
//! no ".0" and switches to an exponent where JavaScript does, `from_js_str` is unary plus on text (whitespace, hex, octal, binary,
//! "Infinity", and the empty string as 0), and `max`/`min` carry NaN and order -0 below +0. `pow` and `log` are the routines the
//! compiled engine uses; tools/jsnum-fuzz.mjs compares every one of these with Node on ten million values.

use std::fmt::Write;

/// Number.prototype.toFixed(digits), digits 0 to 100.
pub fn to_fixed(x: f64, digits: u32) -> String {
    if x.is_nan() { return "NaN".into(); }
    if x.abs() >= 1e21 || x.is_infinite() { return to_js_string(x); }
    let neg = x < 0.0;
    let a = x.abs();
    let mut s = format!("{:.*}", digits as usize, a);
    /* Rust rounds the exact binary value to nearest, an exact tie to the even digit; the language takes the larger n. Only an
       exact tie can differ, so only a tie is redone, from the exact expansion of the value. */
    if is_exact_tie(a, digits) {
        /* the tie terminates at the next digit, so one more digit is exact and ends in 5: drop it and take the larger */
        let t = format!("{:.*}", digits as usize + 1, a);
        let base = &t[..t.len() - 1];
        s = bump_last(if digits == 0 { base.trim_end_matches('.') } else { base });
    }
    /* the sign is the value's, as the language writes it: x < 0 prints "-" even when the digits round to zero; -0 prints none */
    if neg { format!("-{}", s) } else { s }
}

/* is a exactly halfway between two numbers with `digits` decimals? a = m * 2^e exactly; the tie is a*10^(digits+1) an integer
   ending in 5, which needs e >= -(digits+1) once m is odd */
fn is_exact_tie(a: f64, digits: u32) -> bool {
    if a == 0.0 { return false; }
    let bits = a.to_bits();
    let exp_bits = ((bits >> 52) & 0x7ff) as i32;
    let frac = bits & ((1u64 << 52) - 1);
    let (mut m, mut e) = if exp_bits == 0 { (frac, -1074) } else { (frac | (1u64 << 52), exp_bits - 1075) };
    if e >= 0 { return false; }
    while m & 1 == 0 { m >>= 1; e += 1; if e >= 0 { return false; } }
    let p = digits as i32 + 1;
    if e < -p { return false; }
    /* N = m * 5^p * 2^(p+e); its last digit is 5 iff p+e == 0 (a factor 2 makes it even) and m*5^p ends in 5, which an odd m does */
    p + e == 0
}
fn bump_last(s: &str) -> String {
    /* one unit up in the last digit of a plain decimal, carrying */
    let mut chars: Vec<u8> = s.bytes().collect();
    let mut i = chars.len();
    loop {
        if i == 0 { chars.insert(0, b'1'); break; }
        i -= 1;
        if chars[i] == b'.' { continue; }
        if chars[i] == b'9' { chars[i] = b'0'; continue; }
        chars[i] += 1;
        break;
    }
    String::from_utf8(chars).unwrap()
}

/// toFixed by the exact expansion, the slow road, kept for the fuzz to check the fast one against.
pub fn to_fixed_exact(x: f64, digits: u32) -> String {
    if x.is_nan() { return "NaN".into(); }
    if x.abs() >= 1e21 || x.is_infinite() { return to_js_string(x); }
    let neg = x < 0.0;
    let full = format!("{:.1100}", x.abs());
    let dot = full.find('.').unwrap();
    let int_part = &full[..dot];
    let frac = &full[dot + 1..];
    let keep = &frac[..digits as usize];
    let rest = &frac[digits as usize..];
    let up = match rest.as_bytes().first() { Some(b) if *b > b'5' => true, Some(b'5') => true, _ => false };
    let mut base = String::from(int_part);
    if digits > 0 { base.push('.'); base.push_str(keep); }
    let s = if up { bump_last(&base) } else { base };
    if neg { format!("-{}", s) } else { s }
}

/// Math.round: the nearest whole number, a half toward +Infinity, -0 kept for -0.5 <= x < 0.
pub fn round(x: f64) -> f64 {
    if !x.is_finite() || x == 0.0 { return x; }
    let f = x.floor();
    let r = if x - f >= 0.5 { f + 1.0 } else { f };
    if r == 0.0 && x < 0.0 { -0.0 } else { r }
}

/// Math.max over two: NaN if either is NaN, +0 above -0.
pub fn max(a: f64, b: f64) -> f64 {
    if a.is_nan() || b.is_nan() { return f64::NAN; }
    if a == 0.0 && b == 0.0 { return if a.is_sign_negative() && b.is_sign_negative() { -0.0 } else { 0.0 }; }
    if a > b { a } else { b }
}
/// Math.min over two: NaN if either is NaN, -0 below +0.
pub fn min(a: f64, b: f64) -> f64 {
    if a.is_nan() || b.is_nan() { return f64::NAN; }
    if a == 0.0 && b == 0.0 { return if a.is_sign_negative() || b.is_sign_negative() { -0.0 } else { 0.0 }; }
    if a < b { a } else { b }
}

/// Math.pow: fdlibm's, as V8's; the language's own cases first (NaN for 1 ** ±Infinity and for 1 ** NaN).
pub fn pow(x: f64, y: f64) -> f64 {
    if y.is_nan() { return f64::NAN; }
    if y == 0.0 { return 1.0; }
    if (x == 1.0 || x == -1.0) && y.is_infinite() { return f64::NAN; }
    crate::fdlibm::pow(x, y)
}
/// Math.log: fdlibm's, as V8's.
pub fn log(x: f64) -> f64 { crate::fdlibm::log(x) }

/* the one tie found where V8 keeps the upper digit (see to_js_string) */
const V8_GRISU_UPPER_AT_TIE: f64 = 5.960_464_477_539_062_5e-8; // 2^-24

/// Number::toString(x), radix 10: the shortest digits that read back as x, in the language's layout.
pub fn to_js_string(x: f64) -> String {
    if x.is_nan() { return "NaN".into(); }
    if x == 0.0 { return "0".into(); }
    if x.is_infinite() { return if x > 0.0 { "Infinity".into() } else { "-Infinity".into() }; }
    let mut out = String::new();
    if x < 0.0 { out.push('-'); }
    /* Rust's {:e} is the shortest round-trip digits: d.ddddde<exp> */
    let e = format!("{:e}", x.abs());
    let (mant, exp) = e.split_once('e').unwrap();
    let exp: i32 = exp.parse().unwrap();
    let mut digits: String = mant.chars().filter(|c| *c != '.').collect();
    let mut n = exp + 1; // the decimal point sits after n digits
    /* V8's tie: when x is exactly halfway between two shortest candidates, V8's bignum road takes the even last digit where
       Rust's shortest takes the half up. Only an exact midpoint can differ, read from the exact expansion. V8's Grisu3 road
       answers first and, at a power of two's lopsided interval, can keep the upper one: in a sweep of 1,490,940 values dense in
       ties (odd m below 2^14 times 2^-90 to 2^90, and every power of two with its next three neighbours) exactly one did so,
       2^-24, which is listed rather than guessed at. A port of V8's double-conversion would remove the list (docs/engine-port/r3.md). */
    if x.abs() != V8_GRISU_UPPER_AT_TIE { if let Some((d, m)) = even_at_tie(x.abs(), &digits, n) { digits = d; n = m; } }
    let k = digits.len() as i32;
    if k <= n && n <= 21 {
        out.push_str(&digits);
        for _ in 0..(n - k) { out.push('0'); }
    } else if 0 < n && n <= 21 {
        out.push_str(&digits[..n as usize]);
        out.push('.');
        out.push_str(&digits[n as usize..]);
    } else if -6 < n && n <= 0 {
        out.push_str("0.");
        for _ in 0..(-n) { out.push('0'); }
        out.push_str(&digits);
    } else {
        out.push_str(&digits[..1]);
        if k > 1 { out.push('.'); out.push_str(&digits[1..]); }
        out.push('e');
        let _ = write!(out, "{}{}", if n - 1 >= 0 { "+" } else { "-" }, (n - 1).abs());
    }
    out
}

/* the decimal 0.<digits> x 10^n as canonical text, no sign: "123.45", "0.001", "500" */
fn place(digits: &str, n: i32) -> String {
    let k = digits.len() as i32;
    let mut s = if n <= 0 { format!("0.{}{}", "0".repeat((-n) as usize), digits) }
        else if n >= k { format!("{}{}", digits, "0".repeat((n - k) as usize)) }
        else { format!("{}.{}", &digits[..n as usize], &digits[n as usize..]) };
    if s.contains('.') { while s.ends_with('0') { s.pop(); } if s.ends_with('.') { s.pop(); } }
    s
}
fn even_at_tie(a: f64, digits: &str, n: i32) -> Option<(String, i32)> {
    let last = *digits.as_bytes().last()? - b'0';
    if last % 2 == 0 { return None; }
    let mut exact = format!("{:.1100}", a);
    while exact.ends_with('0') { exact.pop(); }
    if exact.ends_with('.') { exact.pop(); }
    let head = &digits[..digits.len() - 1];
    /* x halfway below: between last-1 and last, Rust took last */
    let below = format!("{}{}5", head, last - 1);
    if place(&below, n) == exact {
        let mut d = format!("{}{}", head, last - 1);
        while d.len() > 1 && d.ends_with('0') { d.pop(); }
        return Some((d, n));
    }
    /* x halfway above: between last and last+1, Rust took last; the even one is last+1, carried */
    let above = format!("{}{}5", head, last);
    if place(&above, n) == exact {
        let bumped = bump_last(digits);
        let (mut d, m) = if bumped.len() > digits.len() { (bumped, n + 1) } else { (bumped, n) };
        while d.len() > 1 && d.ends_with('0') { d.pop(); }
        return Some((d, m));
    }
    None
}

/* the language's white space and line terminators, which unary plus trims from both ends */
pub fn js_space(c: char) -> bool {
    matches!(c, '\u{9}' | '\u{B}' | '\u{C}' | ' ' | '\u{A0}' | '\u{FEFF}' | '\u{A}' | '\u{D}' | '\u{2028}' | '\u{2029}')
        || (c != '\u{FEFF}' && c != '\u{180E}' && is_zs(c))
}
fn is_zs(c: char) -> bool {
    matches!(c, '\u{20}' | '\u{A0}' | '\u{1680}' | '\u{2000}'..='\u{200A}' | '\u{202F}' | '\u{205F}' | '\u{3000}')
}

/// Unary plus on text (StringToNumber).
pub fn from_js_str(s: &str) -> f64 {
    let t = s.trim_matches(js_space);
    if t.is_empty() { return 0.0; }
    let b = t.as_bytes();
    if b.len() > 2 && b[0] == b'0' {
        let radix = match b[1] { b'x' | b'X' => 16, b'o' | b'O' => 8, b'b' | b'B' => 2, _ => 0 };
        if radix != 0 { return radix_value(&t[2..], radix); }
    }
    let (sign, body) = match b[0] { b'+' => (1.0, &t[1..]), b'-' => (-1.0, &t[1..]), _ => (1.0, t) };
    if body == "Infinity" { return sign * f64::INFINITY; }
    if !decimal_literal(body) { return f64::NAN; }
    match body.parse::<f64>() { Ok(v) => sign * v, Err(_) => f64::NAN }
}
/* StrUnsignedDecimalLiteral: digits [. digits] [e[+-]digits], or . digits [exponent]; at least one digit before the exponent */
fn decimal_literal(s: &str) -> bool {
    let b = s.as_bytes();
    let mut i = 0;
    let mut seen = false;
    while i < b.len() && b[i].is_ascii_digit() { i += 1; seen = true; }
    if i < b.len() && b[i] == b'.' { i += 1; while i < b.len() && b[i].is_ascii_digit() { i += 1; seen = true; } }
    if !seen { return false; }
    if i < b.len() && (b[i] == b'e' || b[i] == b'E') {
        i += 1;
        if i < b.len() && (b[i] == b'+' || b[i] == b'-') { i += 1; }
        let st = i;
        while i < b.len() && b[i].is_ascii_digit() { i += 1; }
        if i == st { return false; }
    }
    i == b.len()
}
/* a hex, octal or binary literal of any length, rounded to the nearest double, a tie to even, as the language's mathematical value is */
fn radix_value(s: &str, radix: u32) -> f64 {
    if s.is_empty() { return f64::NAN; }
    let bits_per = match radix { 16 => 4, 8 => 3, _ => 1 };
    let mut bits: Vec<u8> = Vec::with_capacity(s.len() * 4);
    for c in s.chars() {
        let d = match c.to_digit(radix) { Some(d) => d, None => return f64::NAN };
        for k in (0..bits_per).rev() { bits.push(((d >> k) & 1) as u8); }
    }
    let first = match bits.iter().position(|b| *b == 1) { Some(p) => p, None => return 0.0 };
    let bits = &bits[first..];
    let n = bits.len();
    if n <= 53 { let mut v: u64 = 0; for b in bits { v = (v << 1) | *b as u64; } return v as f64; }
    let mut m: u64 = 0;
    for b in &bits[..53] { m = (m << 1) | *b as u64; }
    let half = bits[53] == 1;
    let sticky = bits[54..].iter().any(|b| *b == 1);
    if half && (sticky || m & 1 == 1) { m += 1; }
    let exp = (n - 53) as i32;
    if exp + 53 > 1024 || (m == 1u64 << 53 && exp + 54 > 1024) { return f64::INFINITY; }
    (m as f64) * 2f64.powi(exp)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn the_language_not_rust() {
        assert_eq!(to_fixed(2.5, 0), "3");
        assert_eq!(to_fixed(0.5, 0), "1");
        assert_eq!(to_fixed(-2.5, 0), "-3");
        assert_eq!(to_fixed(1.005, 2), "1.00");
        assert_eq!(to_fixed(0.125, 2), "0.13");
        assert_eq!(to_fixed(-0.0, 2), "0.00");
        assert_eq!(to_fixed(-0.001, 2), "-0.00");
        assert_eq!(round(-2.5), -2.0);
        assert_eq!(round(2.5), 3.0);
        assert!(round(-0.4).is_sign_negative());
        assert_eq!(to_js_string(5.0), "5");
        assert_eq!(to_js_string(1e21), "1e+21");
        assert_eq!(to_js_string(1.5e-7), "1.5e-7");
        assert_eq!(to_js_string(0.000001), "0.000001");
        assert_eq!(to_js_string(123_456_789_012_345_680_000.0_f64), concat!("123456789", "012345", "680000"));
        assert_eq!(to_js_string(224_438_820_717_731_7.25), concat!("22443882", "07177317.2"));
        assert_eq!(to_js_string(5.960_464_477_539_062_5e-7), concat!("5.9604644", "77539062e-7"));
        assert_eq!(to_js_string(2f64.powi(-24)), concat!("5.9604644", "77539063e-8"));
        assert_eq!(from_js_str(" 12 "), 12.0);
        assert_eq!(from_js_str(""), 0.0);
        assert_eq!(from_js_str("0x1F"), 31.0);
        assert!(from_js_str("-0x1F").is_nan());
        assert!(from_js_str("inf").is_nan());
        assert!(from_js_str("1e").is_nan());
        assert_eq!(from_js_str(".5"), 0.5);
        assert_eq!(from_js_str("5."), 5.0);
        assert_eq!(from_js_str("-Infinity"), f64::NEG_INFINITY);
    }
}
