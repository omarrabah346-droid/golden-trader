import pandas as pd, numpy as np, json
S=pd.read_pickle('S.pkl'); E=pd.read_pickle('E.pkl')
pip={'XAU/USD':0.1,'BTC/USD':1,'EUR/USD':0.0001,'GBP/USD':0.0001,'USD/JPY':0.01}
S['risk']=(S.entry-S.sl).abs(); S['pipv']=S.sym.map(pip)
S['R']=S.pips*S.pipv/S.risk
S['dir']=np.where(S.side=='buy',1,-1)
for k in (1,2,3): S[f'tp{k}R']=(S[f'tp{k}']-S.entry)*S.dir/S.risk
S['lag_min']=(S.created_at-S.sig_time).dt.total_seconds()/60
h=S.sig_time.dt.hour
S['session']=np.select([h<7,h<12,h<16,h<21],['Asia (00-07 UTC)','London (07-12)','London/NY overlap (12-16)','New York (16-21)'],'Late/rollover (21-24)')
S['regime_state']=S.regime.apply(lambda r: (r or {}).get('state') if isinstance(r,dict) else None)
S['regime_trend']=S.regime.apply(lambda r: (r or {}).get('trend') if isinstance(r,dict) else None)
S['regime_vol']=S.regime.apply(lambda r: (r or {}).get('vol') if isinstance(r,dict) else None)
S['would_block']=S.regime.apply(lambda r: (r or {}).get('would_block') if isinstance(r,dict) else None)
def qp(x,name):
    try:
        for a in x:
            if a[0]==name: return a[1]
    except Exception: pass
    return None
S['q_news']=S.qparts.apply(lambda x:qp(x,'بعيدة عن الأخبار'))
S['q_vol']=S.qparts.apply(lambda x:qp(x,'هدوء التذبذب'))
S['with_trend']=np.where(S.regime_trend.isin(['up','down']), np.where(((S.regime_trend=='up')&(S.dir==1))|((S.regime_trend=='down')&(S.dir==-1)),'with trend','counter trend'),'sideways/none')
S.to_pickle('S2.pkl')
