import pandas as pd, numpy as np
S=pd.read_pickle('S2.pkl')
def met(d):
    d=d.sort_values('sig_time'); r=d.R.values; n=len(r)
    if n==0: return pd.Series(dict(n=0))
    w=r[r>0]; l=r[r<=0]
    eq=np.cumsum(r); dd=(np.maximum.accumulate(np.r_[0,eq])[1:]-eq).max() if n else 0
    cl=0;mx=0
    for x in r:
        cl=cl+1 if x<=0 else 0; mx=max(mx,cl)
    return pd.Series(dict(n=n,win_rate=round(len(w)/n*100,1),sum_R=round(r.sum(),2),expectancy_R=round(r.mean(),3),
        PF=round(w.sum()/abs(l.sum()),2) if len(l) and l.sum()!=0 else np.inf,avg_win_R=round(w.mean(),2) if len(w) else 0,
        avg_loss_R=round(l.mean(),2) if len(l) else 0,maxDD_R=round(dd,2),max_consec_losses=mx))
pub=S[(S.tg_sent==1)&S.status.isin(['win','loss'])].copy()
allc=S[S.status.isin(['win','loss'])].copy()
out={}
now=S.sig_time.max()
for days in (30,90,180,365):
    out[f'published_last_{days}d']=met(pub[pub.sig_time>now-pd.Timedelta(days=days)])
out['all_generated_closed']=met(allc)
T=pd.DataFrame(out).T; print(T.to_string())
for col in ['sym','tf','side','session','regime_state','with_trend','regime_vol','order_type','would_block']:
    g=pub.groupby([pub.sym+' '+pub.tf if col=='tf' else pub[col]]).apply(met)
    print('\n== by',col); print(g.to_string())
pub['qband']=pd.cut(pub.qscore,[0,59,64,69,100],labels=['<60','60-64','65-69','70+'])
print('\n== by qscore'); print(pub.groupby('qband').apply(met).to_string())
pub['riskR_spread']=0
