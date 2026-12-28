p="/tmp/claude-0/s/256147073536/scratchpad/r9/laws/laws.rs"
s=open(p,encoding="utf8").read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:90])
    s=s.replace(a,b)
r('''                let now = least + d.part(most - least);
''','''                let now = least + d.part(most - least);
                if now == r.moved { return None; }
''')
r('''&["already cancelled", "booked", "past it by his word", "reached this row after the payment was measured"]''','''&["booked", "cancelled", "past it by his word", "reached this row after the payment was measured"]''')
r('''                        let i = d.up_to(waiting.len() as i64) as usize;
''','''                        if !fair && d.up_to(8) == 0 { batch.extend(paper.entry(d, Do::Cancel, &it.rids)); continue; }
                        let i = d.up_to(waiting.len() as i64) as usize;
''')
r('''if own.off { why = Some("already cancelled"); continue; }''','''if own.off { why = Some("cancelled"); continue; }''')
open(p,"w",encoding="utf8").write(s)
