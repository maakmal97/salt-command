//! value: the book as the language holds it (R3). A JSON value whose objects keep the language's own key order (array-index keys
//! first, ascending, then the rest as first written, a repeated key keeping its first place and its last value), whose numbers are
//! the language's doubles, and whose text is printed by JSON.stringify's own rules. Nothing is dropped: every key is kept, null
//! apart from absent. The typed view of each collection is built over this (R3's next part); this is what makes the round trip of
//! every past book a test that can pass.

use crate::jsnum;

#[derive(Clone, Debug, PartialEq)]
pub enum Value { Null, Bool(bool), Num(f64), Str(String), Arr(Vec<Value>), Obj(Obj),
    /// R5: a JavaScript undefined that crossed the wire as a key's value or an array's element; parse never makes one
    Undef }

#[derive(Clone, Debug, PartialEq, Default)]
pub struct Obj(Vec<(String, Value)>);

/* an array index: "0", or a digit string with no leading zero, below 2^32 - 1 */
fn index_of(k: &str) -> Option<u32> {
    if k.is_empty() || k.len() > 10 || !k.bytes().all(|b| b.is_ascii_digit()) || (k.len() > 1 && k.starts_with('0')) { return None; }
    let v: u64 = k.parse().ok()?;
    if v < u32::MAX as u64 { Some(v as u32) } else { None }
}

impl Obj {
    pub fn new() -> Obj { Obj(Vec::new()) }
    pub fn entries(&self) -> &[(String, Value)] { &self.0 }
    pub fn get(&self, k: &str) -> Option<&Value> { self.0.iter().find(|(x, _)| x == k).map(|(_, v)| v) }
    /// obj[k] = v: an existing key keeps its place; a new one goes where the language puts it.
    pub fn set(&mut self, k: String, v: Value) {
        if let Some(slot) = self.0.iter_mut().find(|(x, _)| *x == k) { slot.1 = v; return; }
        match index_of(&k) {
            Some(n) => {
                let at = self.0.iter().position(|(x, _)| match index_of(x) { Some(m) => m > n, None => true }).unwrap_or(self.0.len());
                self.0.insert(at, (k, v));
            }
            None => self.0.push((k, v)),
        }
    }
    pub fn keys(&self) -> impl Iterator<Item = &str> { self.0.iter().map(|(k, _)| k.as_str()) }
    /// delete obj[k]
    pub fn remove(&mut self, k: &str) { self.0.retain(|(x, _)| x != k); }
    /// The value at k, taken out (R5's door takes its argument list, never copies it).
    pub fn take(&mut self, k: &str) -> Option<Value> { let i = self.0.iter().position(|(x, _)| x == k)?; Some(self.0.remove(i).1) }
}

#[derive(Debug, PartialEq)]
pub enum ParseError { At(usize, &'static str), LoneSurrogate(usize) }

/// JSON.parse, strict as the language's: no trailing comma, no comment, white space only of the four JSON allows.
pub fn parse(text: &str) -> Result<Value, ParseError> {
    let mut p = Parser { b: text.as_bytes(), s: text, i: 0 };
    p.ws();
    let v = p.value()?;
    p.ws();
    if p.i != p.b.len() { return Err(ParseError::At(p.i, "text after the value")); }
    Ok(v)
}
struct Parser<'a> { b: &'a [u8], s: &'a str, i: usize }
impl<'a> Parser<'a> {
    fn ws(&mut self) { while self.i < self.b.len() && matches!(self.b[self.i], b' ' | b'\t' | b'\n' | b'\r') { self.i += 1; } }
    fn lit(&mut self, w: &str, v: Value) -> Result<Value, ParseError> {
        if self.s[self.i..].starts_with(w) { self.i += w.len(); Ok(v) } else { Err(ParseError::At(self.i, "not a value")) }
    }
    fn value(&mut self) -> Result<Value, ParseError> {
        match self.b.get(self.i) {
            Some(b'{') => self.object(),
            Some(b'[') => self.array(),
            Some(b'"') => Ok(Value::Str(self.string()?)),
            Some(b't') => self.lit("true", Value::Bool(true)),
            Some(b'f') => self.lit("false", Value::Bool(false)),
            Some(b'n') => self.lit("null", Value::Null),
            Some(c) if *c == b'-' || c.is_ascii_digit() => self.number(),
            _ => Err(ParseError::At(self.i, "not a value")),
        }
    }
    fn number(&mut self) -> Result<Value, ParseError> {
        let st = self.i;
        let b = self.b;
        if b[self.i] == b'-' { self.i += 1; }
        match b.get(self.i) {
            Some(b'0') => { self.i += 1; }
            Some(c) if c.is_ascii_digit() => { while self.i < b.len() && b[self.i].is_ascii_digit() { self.i += 1; } }
            _ => return Err(ParseError::At(self.i, "a number needs a digit")),
        }
        if b.get(self.i) == Some(&b'.') {
            self.i += 1;
            let d = self.i;
            while self.i < b.len() && b[self.i].is_ascii_digit() { self.i += 1; }
            if d == self.i { return Err(ParseError::At(self.i, "a fraction needs a digit")); }
        }
        if matches!(b.get(self.i), Some(b'e') | Some(b'E')) {
            self.i += 1;
            if matches!(b.get(self.i), Some(b'+') | Some(b'-')) { self.i += 1; }
            let d = self.i;
            while self.i < b.len() && b[self.i].is_ascii_digit() { self.i += 1; }
            if d == self.i { return Err(ParseError::At(self.i, "an exponent needs a digit")); }
        }
        Ok(Value::Num(self.s[st..self.i].parse::<f64>().map_err(|_| ParseError::At(st, "not a number"))?))
    }
    fn hex4(&mut self) -> Result<u32, ParseError> {
        let h = self.s.get(self.i..self.i + 4).ok_or(ParseError::At(self.i, "a short escape"))?;
        let v = u32::from_str_radix(h, 16).map_err(|_| ParseError::At(self.i, "a bad escape"))?;
        if !h.bytes().all(|c| c.is_ascii_hexdigit()) { return Err(ParseError::At(self.i, "a bad escape")); }
        self.i += 4;
        Ok(v)
    }
    fn string(&mut self) -> Result<String, ParseError> {
        self.i += 1;
        let mut out = String::new();
        loop {
            let st = self.i;
            while self.i < self.b.len() && self.b[self.i] != b'"' && self.b[self.i] != b'\\' && self.b[self.i] >= 0x20 { self.i += 1; }
            out.push_str(&self.s[st..self.i]);
            match self.b.get(self.i) {
                Some(b'"') => { self.i += 1; return Ok(out); }
                Some(b'\\') => {
                    self.i += 1;
                    let c = *self.b.get(self.i).ok_or(ParseError::At(self.i, "an unfinished escape"))?;
                    self.i += 1;
                    match c {
                        b'"' => out.push('"'), b'\\' => out.push('\\'), b'/' => out.push('/'),
                        b'b' => out.push('\u{8}'), b'f' => out.push('\u{C}'), b'n' => out.push('\n'), b'r' => out.push('\r'), b't' => out.push('\t'),
                        b'u' => {
                            let at = self.i;
                            let u = self.hex4()?;
                            if (0xD800..0xDC00).contains(&u) {
                                if self.s[self.i..].starts_with("\\u") {
                                    self.i += 2;
                                    let l = self.hex4()?;
                                    if !(0xDC00..0xE000).contains(&l) { return Err(ParseError::LoneSurrogate(at)); }
                                    out.push(char::from_u32(0x10000 + ((u - 0xD800) << 10) + (l - 0xDC00)).unwrap());
                                } else { return Err(ParseError::LoneSurrogate(at)); }
                            } else if (0xDC00..0xE000).contains(&u) { return Err(ParseError::LoneSurrogate(at)); }
                            else { out.push(char::from_u32(u).unwrap()); }
                        }
                        _ => return Err(ParseError::At(self.i - 1, "a bad escape")),
                    }
                }
                _ => return Err(ParseError::At(self.i, "an unfinished string")),
            }
        }
    }
    fn array(&mut self) -> Result<Value, ParseError> {
        self.i += 1;
        let mut v = Vec::new();
        self.ws();
        if self.b.get(self.i) == Some(&b']') { self.i += 1; return Ok(Value::Arr(v)); }
        loop {
            self.ws();
            v.push(self.value()?);
            self.ws();
            match self.b.get(self.i) { Some(b',') => self.i += 1, Some(b']') => { self.i += 1; return Ok(Value::Arr(v)); } _ => return Err(ParseError::At(self.i, "an array needs , or ]")) }
        }
    }
    fn object(&mut self) -> Result<Value, ParseError> {
        self.i += 1;
        let mut o = Obj::new();
        self.ws();
        if self.b.get(self.i) == Some(&b'}') { self.i += 1; return Ok(Value::Obj(o)); }
        loop {
            self.ws();
            if self.b.get(self.i) != Some(&b'"') { return Err(ParseError::At(self.i, "a key must be text")); }
            let k = self.string()?;
            self.ws();
            if self.b.get(self.i) != Some(&b':') { return Err(ParseError::At(self.i, "a key needs :")); }
            self.i += 1;
            self.ws();
            let v = self.value()?;
            o.set(k, v);
            self.ws();
            match self.b.get(self.i) { Some(b',') => self.i += 1, Some(b'}') => { self.i += 1; return Ok(Value::Obj(o)); } _ => return Err(ParseError::At(self.i, "an object needs , or }")) }
        }
    }
}

/// QuoteJSONString.
pub fn quote(s: &str, out: &mut String) {
    out.push('"');
    for c in s.chars() {
        match c {
            '"' => out.push_str("\\\""), '\\' => out.push_str("\\\\"),
            '\u{8}' => out.push_str("\\b"), '\u{C}' => out.push_str("\\f"), '\n' => out.push_str("\\n"), '\r' => out.push_str("\\r"), '\t' => out.push_str("\\t"),
            c if (c as u32) < 0x20 => { out.push_str(&format!("\\u{:04x}", c as u32)); }
            c => out.push(c),
        }
    }
    out.push('"');
}

/// JSON.stringify(v, null, gap) for a gap of spaces (0 for none).
pub fn stringify(v: &Value, gap: usize) -> String { let mut o = String::new(); write(v, gap, 0, &mut o); o }
fn write(v: &Value, gap: usize, depth: usize, out: &mut String) {
    match v {
        Value::Null => out.push_str("null"),
        Value::Bool(b) => out.push_str(if *b { "true" } else { "false" }),
        Value::Num(n) => if n.is_finite() { out.push_str(&jsnum::to_js_string(*n)) } else { out.push_str("null") },
        Value::Undef => out.push_str("null"),   /* as JSON.stringify writes an array's undefined; an object's is left out below */
        Value::Str(s) => quote(s, out),
        Value::Arr(a) => {
            if a.is_empty() { out.push_str("[]"); return; }
            out.push('[');
            for (i, x) in a.iter().enumerate() {
                if i > 0 { out.push(','); }
                if gap > 0 { out.push('\n'); out.push_str(&" ".repeat(gap * (depth + 1))); }
                write(x, gap, depth + 1, out);
            }
            if gap > 0 { out.push('\n'); out.push_str(&" ".repeat(gap * depth)); }
            out.push(']');
        }
        Value::Obj(o) => {
            if o.0.iter().all(|(_, x)| *x == Value::Undef) { out.push_str("{}"); return; }
            out.push('{');
            for (i, (k, x)) in o.0.iter().filter(|(_, x)| *x != Value::Undef).enumerate() {
                if i > 0 { out.push(','); }
                if gap > 0 { out.push('\n'); out.push_str(&" ".repeat(gap * (depth + 1))); }
                quote(k, out);
                out.push(':');
                if gap > 0 { out.push(' '); }
                write(x, gap, depth + 1, out);
            }
            if gap > 0 { out.push('\n'); out.push_str(&" ".repeat(gap * depth)); }
            out.push('}');
        }
    }
}

/// tools/booksync.mjs renderBook: the file's canonical layout, one record a line inside a collection of records.
pub fn render_book(book: &Value) -> Option<String> {
    let o = match book { Value::Obj(o) => o, _ => return None };
    let mut lines = vec![String::from("{")];
    let n = o.0.len();
    for (i, (k, v)) in o.0.iter().enumerate() {
        let body = match v {
            Value::Arr(a) if !a.is_empty() && a.iter().all(|x| matches!(x, Value::Obj(_))) => {
                let rows: Vec<String> = a.iter().map(|x| format!("    {}", stringify(x, 0))).collect();
                format!("[\n{}\n  ]", rows.join(",\n"))
            }
            _ => stringify(v, 2).split('\n').enumerate().map(|(j, l)| if j > 0 { format!("  {}", l) } else { l.to_string() }).collect::<Vec<_>>().join("\n"),
        };
        let mut key = String::new();
        quote(k, &mut key);
        lines.push(format!("  {}: {}{}", key, body, if i + 1 == n { "" } else { "," }));
    }
    lines.push("}".into());
    Some(lines.join("\n") + "\n")
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn key_order_and_numbers() {
        let v = parse(r#"{"b":1,"10":2,"a":1.50,"2":3,"b":4,"x":[1e21,-0,0.1]}"#).unwrap();
        assert_eq!(stringify(&v, 0), r#"{"2":3,"10":2,"b":4,"a":1.5,"x":[1e+21,0,0.1]}"#);
        assert_eq!(parse(r#""\ud800""#), Err(ParseError::LoneSurrogate(3)));
        assert_eq!(stringify(&parse(r#""a\u0001 ""#).unwrap(), 0), "\"a\\u0001\u{2028}\"");
    }
}

/* R5's wire (engine/wasm.mjs callRust): JSON has no NaN, Infinity or -0, so each crosses as {"\u0000n": its text}, both ways; and no
   undefined, which crosses as {"\u0000u": 1}, both ways, a key's value or an array's element (an object of the JavaScript's own whose key starts
   with "\u0000" is never carried: engine/wasm.mjs answers it in JavaScript) */
const WIRE: &str = "\u{0}n";
const UNDEF: &str = "\u{0}u";
/// The value with every wire figure read back as the number it names.
pub fn from_wire(v: Value) -> Value {
    match v {
        Value::Obj(o) => {
            if let [(k, Value::Num(_))] = o.entries() { if k == UNDEF { return Value::Undef; } }
            if let [(k, Value::Str(t))] = o.entries() {
                if k == WIRE { return Value::Num(match t.as_str() { "NaN" => f64::NAN, "Infinity" => f64::INFINITY, "-Infinity" => f64::NEG_INFINITY, "-0" => -0.0, _ => f64::NAN }); }
            }
            let mut out = Obj::new();
            for (k, x) in o.0 { out.0.push((k, from_wire(x))); }
            Value::Obj(out)
        }
        Value::Arr(a) => Value::Arr(a.into_iter().map(from_wire).collect()),
        x => x,
    }
}
/// The value with every NaN, Infinity and -0 written as a wire figure.
pub fn to_wire(v: Value) -> Value {
    match v {
        Value::Num(n) if !n.is_finite() || (n == 0.0 && n.is_sign_negative()) => {
            let t = if n.is_nan() { "NaN" } else if n == f64::INFINITY { "Infinity" } else if n == f64::NEG_INFINITY { "-Infinity" } else { "-0" };
            let mut o = Obj::new(); o.0.push((WIRE.to_string(), Value::Str(t.into()))); Value::Obj(o)
        }
        Value::Undef => { let mut o = Obj::new(); o.0.push((UNDEF.to_string(), Value::Num(1.0))); Value::Obj(o) }
        Value::Obj(o) => { let mut out = Obj::new(); for (k, x) in o.0 { out.0.push((k, to_wire(x))); } Value::Obj(out) }
        Value::Arr(a) => Value::Arr(a.into_iter().map(to_wire).collect()),
        x => x,
    }
}
