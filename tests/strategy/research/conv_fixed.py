import sys,datetime as dt,collections
sys.path.insert(0,'.'); from parse_hcc import parse
def nth_sun(y,m,n):
    x=dt.datetime(y,m,1)
    while x.weekday()!=6: x+=dt.timedelta(days=1)
    return x+dt.timedelta(weeks=n-1)
C={}
def dst(ts):
    d=dt.datetime.fromtimestamp(ts,dt.UTC).replace(tzinfo=None); y=d.year
    if y not in C: C[y]=(nth_sun(y,3,2),nth_sun(y,11,1))
    return C[y][0]<=d<C[y][1]
import parse_hcc as PH
name,files=sys.argv[1],sys.argv[2:]
rows=[];[rows.extend(parse(f)) for f in files]; rows=sorted({r[0]:r for r in rows}.values())
out=[(r[0]-(10800 if dst(r[0]-7200) else 7200),)+tuple(r[1:5])+(r[5]*0.01,) for r in rows]; out.sort()
# فحص المنطقة الزمنية: ساعة أول شمعة بعد فجوة نهاية الأسبوع (لازم 22 صيفاً أو 23 شتاءً UTC)
wk=collections.Counter()
for a,b in zip(out,out[1:]):
    if b[0]-a[0]>36*3600: wk[(dt.datetime.fromtimestamp(b[0],dt.UTC).hour,'summer' if dst(b[0]) else 'winter')]+=1
print(name,"dropped",PH.DROPPED,len(out),dt.datetime.fromtimestamp(out[0][0],dt.UTC),dt.datetime.fromtimestamp(out[-1][0],dt.UTC),'week-open hours',wk.most_common(6))
for tf,s in [('M5',300),('M15',900),('H1',3600)]:
    agg={}
    for t,o,h,l,c,sp in out:
        k=t-t%s;a=agg.get(k)
        if a is None: agg[k]=[o,h,l,c,sp]
        else: a[1]=max(a[1],h);a[2]=min(a[2],l);a[3]=c;a[4]=sp
    with open(f'/home/claude/data/csv/{name}_{tf}.csv','w') as f:
        for k in sorted(agg): a=agg[k]; f.write(f"{k},{a[0]},{a[1]},{a[2]},{a[3]},{a[4]:.2f}\n")
