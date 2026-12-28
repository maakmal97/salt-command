p="/tmp/claude-0/s/256147073536/scratchpad/r9/laws/laws.rs"
s=open(p,encoding="utf8").read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:90])
    s=s.replace(a,b)
r('''/* a book but for what each fold says of itself, and these */
fn bare(book: &str, not: &[K], row: impl Fn(V)) -> String {
    told(|| {
        let b = read(book);
        for list in [k::sales, k::purchases] { arrays::items(b.get(list)).iter().for_each(|r| row(*r)); }
        for key in [k::NOTES, k::QUEUE_COMMITTED].iter().chain(not) { objects::remove(b, *key); }
        said(b)
    })
}
''','''/* two books are one, but for what each fold says of itself, for these, and for what is taken out of a row of each */
fn same(was: &str, now: &str, not: &[K], row: impl Fn(V, V), why: impl std::fmt::Display) {
    told(|| {
        let (a, b) = (read(was), read(now));
        for list in [k::sales, k::purchases] { for (x, y) in arrays::items(a.get(list)).iter().zip(arrays::items(b.get(list))) { row(*x, *y); } }
        for (x, key) in [a, b].iter().flat_map(|x| [k::NOTES, k::QUEUE_COMMITTED].iter().chain(not).map(move |key| (x, key))) { objects::remove(*x, *key); }
        assert_eq!(said(b), said(a), "{why}");
    });
}
''')
r('''assert_eq!(bare(&one, &[], |_| ()), bare(&it.book, &[], |_| ()), "one at a time, of {batch:#?}");''','''same(&one, &it.book, &[], |_, _| (), format!("one at a time, of {batch:#?}"));''')
r('''            /* the day of the last handover is taken back with the last of the goods */
            let bare = |book: &str| bare(book, &[k::customerRefunds], |r| {
                for key in [k::amend, k::r#mod] { objects::remove(r, key); }
                if r.get(k::deliveredQty).n() > 0.0 { objects::remove(r, k::deliveredOn); }
            });
''','')
r('''let (was, what) = ((bare(&it.book), it.paper.clone()), if off''','''let (was, what) = ((it.book.clone(), it.paper.clone()), if off''')
r('''assert_eq!(bare(&it.book), was, "by {back} on {stepped}");''','''same(&was, &it.book, &[k::customerRefunds], |was, now| {
                    for key in [k::amend, k::r#mod] { objects::remove(was, key); objects::remove(now, key); }
                    /* the day it was paid goes with the payment, though it had been paid in full on an older one; the day of the handover with the last of the goods */
                    if now.get(k::paidOn).nil() { objects::remove(was, k::paidOn); }
                    if now.get(k::deliveredQty).n() > 0.0 { objects::remove(was, k::deliveredOn); objects::remove(now, k::deliveredOn); }
                }, format!("by {back} on {stepped}"));''')
r('''fn drawn(or: u64, all: &[&str], mut one: impl FnMut(u64, &mut Draw, &mut BTreeSet<String>)) {
''','''fn drawn(or: u64, all: &[&str], mut one: impl FnMut(u64, &mut Draw, &mut BTreeSet<String>)) {
    let was = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |i| if !i.payload().is::<()>() { was(i) }));
''')
r('''                    let (mut paper, mut why, mut batch) = (it.paper.clone(), None, vec![]);
''','''                    let (mut paper, mut why, mut batch) = (it.paper.clone(), vec![], vec![]);
''')
r('''                        if why.is_some() { continue; }
                        if own.off { why = Some("cancelled"); continue; }
                        if own.paid > r.paid && own.paid + cash > own.owed() { why = Some("reached this row after the payment was measured"); continue; }
                        own.paid += cash;
                        own.owe();
                        met.insert(if own.paid > own.owed() { "past it by his word" } else { "booked" }.into());
                    }
                    match why {
                        None => { it.paper = paper; it.books(&batch); }
                        Some(why) => { let e = fold(&it.book, &batch).expect_err("a payment with no room is booked"); assert!(e.contains(why), "{e}, where {why}"); met.insert(why.into()); }
                    }
''','''                        if own.off { why.push("cancelled"); continue; }
                        if own.paid > r.paid && own.paid + cash > own.owed() { why.push("reached this row after the payment was measured"); continue; }
                        own.paid += cash;
                        own.owe();
                        met.insert(if own.paid > own.owed() { "past it by his word" } else { "booked" }.into());
                    }
                    if why.is_empty() { it.paper = paper; it.books(&batch); continue; }
                    /* one with no room, and none of the batch is booked */
                    let e = fold(&it.book, &batch).expect_err("a payment with no room is booked");
                    let why = why.iter().find(|why| e.contains(**why)).unwrap_or_else(|| panic!("{e}, where {why:?}"));
                    met.insert((*why).into());
''')
open(p,"w",encoding="utf8").write(s)
