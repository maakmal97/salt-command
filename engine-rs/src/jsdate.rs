//! jsdate: Date.parse and Date.prototype.toISOString for the forms the census found (R3). Only the language's own date-time
//! string format is read here: YYYY, YYYY-MM, YYYY-MM-DD and ±YYYYYY years, then T (or t) HH:mm[:ss[.s...]] and Z or ±HH:mm. A
//! date alone is UTC; a date-time with no zone is local time, which the caller names as an offset in minutes (D3: the engine's one
//! clock, R2 (c)). Any other text is V8's legacy parser's, which this module does not copy: `parse` answers None, so a caller can
//! count it rather than guess.

const MS_DAY: f64 = 86_400_000.0;
const MAX_TIME: f64 = 8.64e15;

fn days_from_civil(y: i64, m: i64, d: i64) -> i64 {
    let y = if m <= 2 { y - 1 } else { y };
    let era = if y >= 0 { y } else { y - 399 } / 400;
    let yoe = y - era * 400;
    let mp = (m + 9) % 12;
    let doy = (153 * mp + 2) / 5 + d - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146_097 + doe - 719_468
}
fn civil_from_days(z: i64) -> (i64, i64, i64) {
    let z = z + 719_468;
    let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let y = yoe + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    (if m <= 2 { y + 1 } else { y }, m, d)
}

struct P<'a> { b: &'a [u8], i: usize }
impl<'a> P<'a> {
    fn digits(&mut self, n: usize) -> Option<i64> {
        if self.i + n > self.b.len() { return None; }
        let mut v = 0i64;
        for k in 0..n { let c = self.b[self.i + k]; if !c.is_ascii_digit() { return None; } v = v * 10 + (c - b'0') as i64; }
        self.i += n;
        Some(v)
    }
    fn eat(&mut self, c: u8) -> bool { if self.i < self.b.len() && self.b[self.i] == c { self.i += 1; true } else { false } }
    fn done(&self) -> bool { self.i == self.b.len() }
}

/// Date.parse(s) for the language's own format: Some(time value or NaN), or None for text only the legacy parser reads.
pub fn parse(s: &str, local_offset_min: i64) -> Option<f64> {
    let mut p = P { b: s.as_bytes(), i: 0 };
    let year = if p.eat(b'+') { p.digits(6)? } else if p.eat(b'-') { let y = p.digits(6)?; if y == 0 { return None; } -y } else { p.digits(4)? };
    let (mut month, mut day) = (1, 1);
    if p.eat(b'-') {
        month = p.digits(2)?;
        if p.eat(b'-') { day = p.digits(2)?; }
    }
    let (mut h, mut mi, mut sec, mut ms) = (0i64, 0i64, 0i64, 0i64);
    let mut offset: Option<i64> = Some(0);
    if p.eat(b'T') || p.eat(b't') {
        h = p.digits(2)?;
        if !p.eat(b':') { return None; }
        mi = p.digits(2)?;
        if p.eat(b':') {
            sec = p.digits(2)?;
            if p.eat(b'.') {
                let st = p.i;
                let mut frac = 0i64; let mut k = 0;
                while p.i < p.b.len() && p.b[p.i].is_ascii_digit() { if k < 3 { frac = frac * 10 + (p.b[p.i] - b'0') as i64; } k += 1; p.i += 1; }
                /* past nine digits a runtime has a rule of its own (V8 passes over the noughts in front): the host is asked */
                if p.i == st || k > 9 { return None; }
                while k < 3 { frac *= 10; k += 1; }
                ms = frac;
            }
        }
        offset = None;
        if p.eat(b'Z') || p.eat(b'z') { offset = Some(0); }
        else if p.i < p.b.len() && (p.b[p.i] == b'+' || p.b[p.i] == b'-') {
            let neg = p.b[p.i] == b'-'; p.i += 1;
            let oh = p.digits(2)?; if !p.eat(b':') { return None; } let om = p.digits(2)?;
            if oh > 23 || om > 59 { return Some(f64::NAN); }
            offset = Some(if neg { -(oh * 60 + om) } else { oh * 60 + om });
        }
    }
    if !p.done() { return None; }
    if !(1..=12).contains(&month) || !(1..=31).contains(&day) { return Some(f64::NAN); }
    if h > 24 || mi > 59 || sec > 59 || (h == 24 && (mi > 0 || sec > 0 || ms > 0)) { return Some(f64::NAN); }
    let days = days_from_civil(year, month, day);
    let mut t = days as f64 * MS_DAY + ((h * 60 + mi) * 60 + sec) as f64 * 1000.0 + ms as f64;
    t -= (offset.unwrap_or(local_offset_min)) as f64 * 60_000.0;
    if t.abs() > MAX_TIME { return Some(f64::NAN); }
    Some(t)
}

/// new Date(t).toISOString(): None where the language throws a RangeError (NaN or out of range).
pub fn to_iso(t: f64) -> Option<String> {
    if !t.is_finite() || t.abs() > MAX_TIME { return None; }
    let t = t.trunc() as i64;
    let days = t.div_euclid(86_400_000);
    let ms_of_day = t.rem_euclid(86_400_000);
    let (y, m, d) = civil_from_days(days);
    let (h, mi, s, ms) = (ms_of_day / 3_600_000, ms_of_day / 60_000 % 60, ms_of_day / 1000 % 60, ms_of_day % 1000);
    let mut out = String::with_capacity(27);
    let mut put = |sign: &str, x: i64, digits: u32, after: &str| { out.push_str(sign); for p in (0..digits).rev() { out.push((b'0' + (x / 10i64.pow(p) % 10) as u8) as char); } out.push_str(after); };
    if (0..=9999).contains(&y) { put("", y, 4, "-"); } else { put(if y < 0 { "-" } else { "+" }, y.abs(), 6, "-"); }
    for (x, digits, after) in [(m as i64, 2, "-"), (d as i64, 2, "T"), (h, 2, ":"), (mi, 2, ":"), (s, 2, "."), (ms, 3, "Z")] { put("", x, digits, after); }
    Some(out)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn the_forms() {
        assert_eq!(parse("2026-12-15", 0), Some(179_729_280_000_0.0));
        assert_eq!(parse("2026-02-30", 0), Some(177_240_960_000_0.0));
        assert_eq!(parse("2026-12-15T24:00:00Z", 0), Some(179_737_920_000_0.0));
        assert!(parse("2026-12-15T24:00:01Z", 0).unwrap().is_nan());
        assert_eq!(parse("2026-12-15T10:00", 480), Some(179_732_880_000_0.0 - 480.0 * 60000.0));
        assert_eq!(parse("Dec 15 2026", 0), None);
        assert_eq!(to_iso(179_732_880_012_3.0).unwrap(), "2026-12-15T10:00:00.123Z");
        assert_eq!(to_iso(-621_672_192_000_00.0 - 1.0).unwrap(), "-000001-12-31T23:59:59.999Z");
        assert_eq!(to_iso(f64::NAN), None);
    }
}
