//! jscmp: the language's string order (R3). `<`, `>` and a sort with no comparator order text by UTF-16 code unit, not by
//! Unicode scalar as Rust's own `Ord` for str does; the two differ only above U+FFFF against U+E000..U+FFFF, and this is the
//! language's. Rust's `sort_by` is stable, as Array.prototype.sort has been since 2019.

use std::cmp::Ordering;

/// a < b as the language reads it for two strings.
pub fn cmp_utf16(a: &str, b: &str) -> Ordering { a.encode_utf16().cmp(b.encode_utf16()) }

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn code_units_not_scalars() {
        assert_eq!(cmp_utf16("\u{FF61}", "\u{1F600}"), Ordering::Greater);
        assert_eq!("\u{FF61}".cmp("\u{1F600}"), Ordering::Less);
        assert_eq!(cmp_utf16("a", "b"), Ordering::Less);
        assert_eq!(cmp_utf16("ab", "a"), Ordering::Greater);
    }
}
