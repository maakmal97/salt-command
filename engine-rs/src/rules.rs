//! engine/rules.mjs in Rust: the pricing rule tables, which hold no code. engine-rs/src/rules.json is the module's default export as
//! JSON.stringify writes it, written by tools/rulesync.mjs; the suite fails while it differs. Group B and C (R6 to R8) read the tables
//! from here.

use crate::value::{self, Value};

pub const RULES_JSON: &str = include_str!("rules.json");

/// The tables, read once per call.
pub fn tables() -> Value { value::parse(RULES_JSON.trim_end()).expect("rules.json is JSON") }

#[cfg(test)]
mod tests {
    #[test]
    fn the_tables_read() {
        let t = super::tables();
        let o = match &t { crate::value::Value::Obj(o) => o, _ => panic!("not an object") };
        for k in ["RULES", "PRICE_ENGINE", "TIER_RULE", "COST_MIN", "PROFIT_RULE"] { assert!(o.get(k).is_some(), "{}", k); }
    }
}
