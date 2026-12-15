import sys,csv,datetime as dt,numpy as np
sys.path.insert(0,'.'); from parse_hcc import parse
def nth_sun(y,m,n):
    x=dt.datetime(y,m,1)
    while x.weekday()!=6: x+=dt.timedelta(days=1)
    return x+dt.timedelta(weeks=n-1)
C={}
def dst(ts):
    d=dt.datetime.utcfromtimestamp(ts); y=d.year
    if y not in C: C[y]=(nth_sun(y,3,2),nth_sun(y,11,1))
    return C[y][0]<=d<C[y][1]
name,files=sys.argv[1],sys.argv[2:]
rows=[];[rows.extend(parse(f)) for f in files]; rows=sorted({r[0]:r for r in rows}.values())
ref={int(r[0]):float(r[4]) for r in csv.reader(open('/home/claude/data/csv/XAUMT5_H1.csv'))}
best=None
for base in (0,1,2,3):
  for usd in (0,1):
    agg={}
    for r in rows[::1]:
        off=(base+(1 if usd and dst(r[0]-base*3600) else 0))*3600; t=r[0]-off; k=t-t%3600; agg[k]=r[4]
    dif=[abs(agg[k]-v) for k,v in ref.items() if k in agg]
    med=float(np.median(dif)) if dif else 9e9
    if best is None or med<best[0]: best=(med,base,usd)
print(name,'tz match median diff',best)
_,base,usd=best
out=[]
for r in rows:
    off=(base+(1 if usd and dst(r[0]-base*3600) else 0))*3600; out.append((r[0]-off,)+tuple(r[1:5])+(r[5]*0.01,))
out.sort()
for tf,s in [('M15',900),('H1',3600)]:
    agg={}
    for t,o,h,l,c,sp in out:
        k=t-t%s;a=agg.get(k)
        if a is None: agg[k]=[o,h,l,c,sp]
        else: a[1]=max(a[1],h);a[2]=min(a[2],l);a[3]=c;a[4]=sp
    with open(f'/home/claude/data/csv/{name}_{tf}.csv','w') as f:
        for k in sorted(agg): a=agg[k]; f.write(f"{k},{a[0]},{a[1]},{a[2]},{a[3]},{a[4]:.2f}\n")
print(name,len(out),dt.datetime.utcfromtimestamp(out[0][0]),dt.datetime.utcfromtimestamp(out[-1][0]))
