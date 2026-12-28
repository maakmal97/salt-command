//! What the language itself answers to on a text, a list, a date, a figure, a Set, a Map and a function, beside what every object does. A row
//! whose `at` or `link` is asked for, where the row is no object but a text or a list, answers with a function of the language's own. This
//! engine holds none of those, so the call is refused as not carried (host::not_carried) and is never answered as if there were nothing there.

use super::*;

const TEXT: &str = "anchor at big blink bold charAt charCodeAt codePointAt concat endsWith fixed fontcolor fontsize includes indexOf isWellFormed italics lastIndexOf link localeCompare match matchAll normalize padEnd padStart repeat replace replaceAll search slice small split startsWith strike sub substr substring sup toLocaleLowerCase toLocaleUpperCase toLowerCase toUpperCase toWellFormed trim trimEnd trimLeft trimRight trimStart";
const LIST: &str = "at concat copyWithin entries every fill filter find findIndex findLast findLastIndex flat flatMap forEach includes indexOf join keys lastIndexOf map pop push reduce reduceRight reverse shift slice some sort splice toReversed toSorted toSpliced unshift values with";
const SET: &str = "add clear delete difference entries forEach has intersection isDisjointFrom isSubsetOf isSupersetOf keys symmetricDifference union values";
const MAP: &str = "clear delete entries forEach get getOrInsert getOrInsertComputed has keys set values";
const DATE: &str = "getDate getDay getFullYear getHours getMilliseconds getMinutes getMonth getSeconds getTime getTimezoneOffset getUTCDate getUTCDay getUTCFullYear getUTCHours getUTCMilliseconds getUTCMinutes getUTCMonth getUTCSeconds getYear setDate setFullYear setHours setMilliseconds setMinutes setMonth setSeconds setTime setUTCDate setUTCFullYear setUTCHours setUTCMilliseconds setUTCMinutes setUTCMonth setUTCSeconds setYear toDateString toGMTString toISOString toJSON toLocaleDateString toLocaleTimeString toTemporalInstant toTimeString toUTCString";
const FIGURE: &str = "toExponential toFixed toPrecision";
const FUNC: &str = "apply arguments bind call caller length name";

/// Whether the language answers to `k` on what `x` is.
#[inline(never)]
pub fn theirs(x: V, k: K) -> bool {
    let all = match x.tag() {
        T_ATOM | T_TEXT => TEXT,
        T_ARR => LIST,
        T_OBJ | T_WORD => return false,
        T_MORE => match x.kind() { sets::SET => SET, sets::MAP => MAP, dates::DATE => DATE, _ => FUNC },
        _ => FIGURE,
    };
    let k = atoms::bytes(k.0);
    all.as_bytes().split(|c| *c == b' ').any(|n| n == k)
}
