import pandas as pd, numpy as np
S=pd.read_pickle('S2.pkl')
exec(open('stats.py').read().split("pub=S[")[0])  # import met()
S['spreadR']=S.sym.map({"BTC/USD":25,"EUR/USD":0.00012,"GBP/USD":0.00016,"USD/JPY":0.016,"XAU/USD":0.27})/S.risk
def outcome(r):
    L=r.status_label
    if r.status=='loss': return 'SL'
    if 'الهدف 3' in L: return 'TP3'
    if 'الهدف 2' in L and 'ثم الوقف' in L: return 'TP2>SL'
    if 'الهدف 1' in L and 'ثم الوقف' in L: return 'TP1>SL'
    if 'مفتوحة' in L: return 'OPEN_after_TP%d'%r.best
    return 'other'
S['outcome']=S.apply(outcome,axis=1)
def model(r,m):
    o=r.outcome; t1,t2,t3=r.tp1R,r.tp2R,r.tp3R
    if o=='SL': return -1.0
    if o.startswith('OPEN'): return np.nan
    if m=='recorded': return r.R
    if m=='A_all_at_TP1': return t1
    if m=='B_thirds_BE': 
        return {'TP3':(t1+t2+t3)/3,'TP2>SL':(t1+t2)/3,'TP1>SL':t1/3}[o]
    if m=='C_hold_TP3': return t3 if o=='TP3' else -1.0
S.to_pickle('S3.pkl')
pub=S[(S.tg_sent==1)&S.status.isin(['win','loss'])].copy()
print(pub.outcome.value_counts().to_dict())
rows={}
for m in ['recorded','A_all_at_TP1','B_thirds_BE','C_hold_TP3']:
    d=pub.copy(); d['R']=d.apply(lambda r:model(r,m),axis=1)
    if m!='recorded': d=d[d.R.notna()]
    rows[m+' (gross)']=met(d)
    d2=d.copy(); d2['R']=d2.R-d2.spreadR; rows[m+' (after spread)']=met(d2)
    for sym in ['XAU/USD']:
        x=d2[(d2.sym==sym)&(d2.tf=='M5')]; rows[m+' after spread · XAU M5']=met(x)
print(pd.DataFrame(rows).T.to_string())
