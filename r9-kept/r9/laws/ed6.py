p="/tmp/claude-0/s/256147073536/scratchpad/r9/laws/laws.rs"
s=open(p,encoding="utf8").read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:90])
    s=s.replace(a,b)
r('''                if let Some(e) = it.paper.entry(d, what, &own) { it.books(&[e]); stood.push(was); }
''','''                if let Some(e) = it.paper.entry(d, what, &own) { it.books(&[e]); stood.push((what, was)); }
''')
r('''            while let Some((was, paper)) = stood.pop() {
''','''            while let Some((what, (was, paper))) = stood.pop() {
''')
i=s.index('''                same(&was, &it.book, &[k::customerRefunds], |was, now| {''')
j=s.index('''format!("by {back} on {stepped}"));''')
s=s[:i]+'''                same(&was, &it.book, &[k::customerRefunds], |was, now| if word(now.get(k::rid)) == rid {
                    for r in [was, now] { for key in [k::amend, k::r#mod] { objects::remove(r, key); } }
                    /* the day it was paid in full goes with the payment, though an older one stood there; the day goods last went out with the last of them, where a
                       handover is undone, and else it is left */
                    if now.get(k::paidOn).nil() { objects::remove(was, k::paidOn); }
                    assert!(what != Do::Out || now.get(k::deliveredQty).n() > 0.0 || now.get(k::deliveredOn).nil(), "nothing is out, and it went out on {}", said(now));
                    for r in [was, now] { objects::remove(r, k::deliveredOn); }
                }, '''+s[j:]
open(p,"w",encoding="utf8").write(s)
