p="/tmp/claude-0/s/256147073536/scratchpad/r9/laws/laws.rs"
s=open(p,encoding="utf8").read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:90])
    s=s.replace(a,b)
r('''                    /* the day it was paid goes with the payment, though it had been paid in full on an older one; the day of the handover with the last of the goods */
                    if now.get(k::paidOn).nil() { objects::remove(was, k::paidOn); }
                    if now.get(k::deliveredQty).n() > 0.0 { objects::remove(was, k::deliveredOn); objects::remove(now, k::deliveredOn); }
''','''                    /* a day goes with what it is the day of, and an older one it stands over is not brought back: of the payment that filled the row, of the last handover
                       once none of the goods are out */
                    if now.get(k::paidOn).nil() { objects::remove(was, k::paidOn); }
                    if now.get(k::deliveredOn).nil() || now.get(k::deliveredQty).n() > 0.0 { objects::remove(was, k::deliveredOn); objects::remove(now, k::deliveredOn); }
''')
open(p,"w",encoding="utf8").write(s)
