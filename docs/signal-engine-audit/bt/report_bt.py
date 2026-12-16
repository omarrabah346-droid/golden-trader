import pandas as pd, numpy as np, json
B=pd.DataFrame(json.load(open('bt_signals.json')))
def met(r):
    r=np.array([x for x in r if x is not None and not np.isnan(x)])
    if len(r)==0: return dict(n=0)
    w=r[r>0];l=r[r<=0];eq=np.cumsum(r);dd=(np.maximum.accumulate(np.r_[0,eq])[1:]-eq).max()
    cl=mx=0
    for x in r: cl=cl+1 if x<=0 else 0; mx=max(mx,cl)
    return dict(n=len(r),win=round(len(w)/len(r)*100),exp=round(r.mean(),3),sumR=round(r.sum(),2),PF=round(w.sum()/abs(l.sum()),2) if l.sum()<0 else np.inf,maxDD=round(dd,2),maxL=mx)
rows=[]
for m in ['REC','A','B','C']:
    for net in (False,True):
        d=B[B[m].notna()]
        r=(d[m]-(d.costR if net else 0)).values
        rows.append(dict(model=m,net=net,**met(r)))
T=pd.DataFrame(rows);print(T.to_string())
print('\nexpired',B.expired.fillna(False).sum(),'of',len(B),'; REC open-credited',B.recOpen.fillna(False).sum())
# by dataset, model B net
B['Bnet']=B.B-B.costR; B['Anet']=B.A-B.costR; B['Cnet']=B.C-B.costR
print('\nby dataset (B net / A net / C net):')
for k,g in B.groupby('key'): print(f"{k:14}", met(g.Bnet.values), '| A', met(g.Anet.values).get('exp'),'| C',met(g.Cnet.values).get('exp'))
# variants, walk-forward
V={'V0 baseline':lambda d:d,'V1 market only':lambda d:d[d.type=='market'],'V2 with-trend':lambda d:d[d.withTrend],
   'V3 |score|>=40':lambda d:d[d.total.abs()>=40],'V4 risk>=5x spread':lambda d:d[d.costR<=0.2],'V5 market+trend':lambda d:d[(d.type=='market')&d.withTrend]}
print('\nWALK-FORWARD (dev = first 60% of each series, test = last 40%), model B net R per trade:')
for name,f in V.items():
    dv=f(B[B.split=='dev']);ts=f(B[B.split=='test'])
    print(f"{name:20} dev {met(dv.Bnet.values)}   test {met(ts.Bnet.values)}")
B.to_csv('bt_signals.csv',index=False)
