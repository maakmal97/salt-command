import sys,re,json
t=open(sys.argv[1],encoding="utf8",errors="replace").read()
for m in re.finditer(r"panicked at ([^\n]*)\n([^\n]*)\n(?:  left: (\".*?\")\n right: (\".*?\")\n)?",t):
    print(m.group(1), m.group(2)[:int(sys.argv[2]) if len(sys.argv)>2 else 300])
    if m.group(3):
        try: a=json.loads(json.loads(m.group(3))); b=json.loads(json.loads(m.group(4)))
        except Exception as e: print("unread",e); continue
        def d(x,y,p=""):
            if type(x)!=type(y): print(p,x,y); return
            if isinstance(x,dict):
                for k in sorted(set(x)|set(y)):
                    if k not in x: print(p+"."+k,"now absent; was",y[k])
                    elif k not in y: print(p+"."+k,"now",x[k],"; was absent")
                    else: d(x[k],y[k],p+"."+k)
            elif isinstance(x,list):
                if len(x)!=len(y): print(p,"length",len(x),len(y))
                for n,(u,v) in enumerate(zip(x,y)): d(u,v,p+"["+str(n)+"]")
            elif x!=y: print(p,"now",x,"; was",y)
        d(a,b)
