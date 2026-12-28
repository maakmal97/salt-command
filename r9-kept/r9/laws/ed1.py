p="/tmp/claude-0/s/256147073536/scratchpad/r9/laws/laws.rs"
s=open(p,encoding="utf8").read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:90])
    s=s.replace(a,b)
r('''if sale || d.up_to(2) == 0 { "Fulfilment" } else if kg > 0 { "Receipt" } else { "Payment" }''','''if sale || kg > 0 && cash > 0 || d.up_to(2) == 0 { "Fulfilment" } else if kg > 0 { "Receipt" } else { "Payment" }''')
r('''if d.up_to(2) == 0 { "Fulfilment" } else { "Payment" }, Some(r.paid)''','''if r.sale || d.up_to(2) == 0 { "Fulfilment" } else { "Payment" }, Some(r.paid)''')
r('''/* a book without these of its own, and without what was done to each row and when */
fn bare(book: &str, not: &[K]) -> String {
    told(|| {
        let b = read(book);
        for l in [k::sales, k::purchases] { for r in arrays::items(b.get(l)) { for key in [k::amend, k::r#mod] { objects::remove(*r, key); } } }
        for key in not { objects::remove(b, *key); }
        said(b)
    })
}
''','''/* a book but for what each fold says of itself, and these */
fn bare(book: &str, not: &[K], row: impl Fn(V)) -> String {
    told(|| {
        let b = read(book);
        for list in [k::sales, k::purchases] { arrays::items(b.get(list)).iter().for_each(|r| row(*r)); }
        for key in [k::NOTES, k::QUEUE_COMMITTED].iter().chain(not) { objects::remove(b, *key); }
        said(b)
    })
}
''')
r('''assert_eq!(bare(&one, &[k::NOTES]), bare(&it.book, &[k::NOTES]), "one at a time, of {batch:#?}");''','''assert_eq!(bare(&one, &[], |_| ()), bare(&it.book, &[], |_| ()), "one at a time, of {batch:#?}");''')
r('''            let trail = [k::NOTES, k::QUEUE_COMMITTED, k::customerRefunds];
''','''            /* the day of the last handover is taken back with the last of the goods */
            let bare = |book: &str| bare(book, &[k::customerRefunds], |r| {
                for key in [k::amend, k::r#mod] { objects::remove(r, key); }
                if r.get(k::deliveredQty).n() > 0.0 { objects::remove(r, k::deliveredOn); }
            });
''')
r('''(bare(&it.book, &trail), it.paper.clone())''','''(bare(&it.book), it.paper.clone())''')
r('''assert_eq!(bare(&it.book, &trail), was, "by {back} on {stepped}");''','''assert_eq!(bare(&it.book), was, "by {back} on {stepped}");''')
open(p,"w",encoding="utf8").write(s)
