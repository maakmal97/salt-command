p="/tmp/claude-0/s/256147073536/scratchpad/r9/laws/laws.rs"
s=open(p,encoding="utf8").read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:90])
    s=s.replace(a,b)
r('''            let was = it.book.clone();
            let batch = it.batch(d, &ALL, 5);
''','''            /* now and then counts and losses alone: which count a loss is held against is a thing of the two */
            let (was, of) = (it.book.clone(), if d.up_to(4) > 0 { &ALL[..] } else { &[Do::Count, Do::Loss] });
            let batch = it.batch(d, of, 5);
''')
open(p,"w",encoding="utf8").write(s)
p="/tmp/claude-0/s/256147073536/scratchpad/r9/laws/breaks.mjs"
s=open(p,encoding="utf8").read()
r('''the shelf: a loss earlier in the batch is not seen by a count's day''','''the shelf: a loss is held against the first count of its batch, not the last before it''')
open(p,"w",encoding="utf8").write(s)
