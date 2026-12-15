//! engine/pinned.mjs in Rust: the codes the Desk's own logic quotes. The list is the JavaScript module's, word for word; the
//! suite's "both" run compares the two on every call until the JavaScript body retires (R9).

pub const PINNED_CODES: [&str; 4] = ["CJ4-OKR", "SA5-BTR", "SP7-PUD", "CM6-HCM"];

/// A code is pinned when it is one of the list, or sits under one (`<code>-...`). The JavaScript asks `typeof code === "string"`
/// first; the loader answers false for anything else without crossing, so only text reaches here.
pub fn is_pinned(code: &str) -> bool {
    PINNED_CODES.iter().any(|p| code == *p || (code.len() > p.len() && code.starts_with(p) && code.as_bytes()[p.len()] == b'-'))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn the_list_and_what_sits_under_it() {
        assert!(is_pinned("CJ4-OKR"));
        assert!(is_pinned("CJ4-OKR-R"));
        assert!(is_pinned("SA5-BTR-2-XYZ"));
        assert!(!is_pinned("CJ4-OKRX"));
        assert!(!is_pinned("CJ4"));
        assert!(!is_pinned(""));
        assert!(!is_pinned("cj4-okr"));
    }
}
