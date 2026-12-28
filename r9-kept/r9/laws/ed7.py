p="/tmp/claude-0/s/256147073536/scratchpad/r9/laws/laws.rs"
s=open(p,encoding="utf8").read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:90])
    s=s.replace(a,b)
r('''                let back = if off { met.insert("cancel".into()); r#""fields":{"cancelled":false,"cancelledOn":null}"#.into() } else {
                    let (kind, back) = told(|| {
                        let sales = read(&it.book).get(k::sales);
                        let u = engine::undoOf(*arrays::items(sales).iter().find(|x| word(x.get(k::rid)) == rid).unwrap(), NULL);
                        assert!(!u.get(k::fault).t(), "{} of {}", said(u), it.book);
                        (word(u.get(k::kind)), format!(r#""undo":{},"fields":{}"#, said(u.get(k::i)), said(u.get(k::fields))))
                    });
                    met.insert(kind);
                    back
                };
''','''                let (kind, back) = if off { ("cancel".into(), r#""fields":{"cancelled":false,"cancelledOn":null}"#.into()) } else {
                    told(|| {
                        let sales = read(&it.book).get(k::sales);
                        let u = engine::undoOf(*arrays::items(sales).iter().find(|x| word(x.get(k::rid)) == rid).unwrap(), NULL);
                        assert!(!u.get(k::fault).t(), "{} of {}", said(u), it.book);
                        (word(u.get(k::kind)), format!(r#""undo":{},"fields":{}"#, said(u.get(k::i)), said(u.get(k::fields))))
                    })
                };
''')
r('''assert!(what != Do::Out || now.get(k::deliveredQty).n() > 0.0 ||''','''assert!(what != Do::Out || kind == "pay" || now.get(k::deliveredQty).n() > 0.0 ||''')
r('''                }, format!("by {back} on {stepped}"));
''','''                }, format!("by {back} on {stepped}"));
                met.insert(kind);
''')
open(p,"w",encoding="utf8").write(s)
