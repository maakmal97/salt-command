p="/tmp/claude-0/s/256147073536/scratchpad/r9/laws/laws.rs"
s=open(p,encoding="utf8").read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:90])
    s=s.replace(a,b)
r('''                        let own = paper.row(&r.code);
                        if own.off { why.push("cancelled"); continue; }
                        if own.paid > r.paid && own.paid + cash > own.owed() { why.push("reached this row after the payment was measured"); continue; }
''','''                        let (own, n) = (paper.row(&r.code), why.len());
                        if own.off { why.push("cancelled"); }
                        if own.paid > r.paid && own.paid + cash > own.total + own.delivery { why.push("reached this row after the payment was measured"); }
                        if why.len() > n { continue; }
''')
open(p,"w",encoding="utf8").write(s)
