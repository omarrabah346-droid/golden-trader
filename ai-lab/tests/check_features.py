"""تطابق ميزات التشغيل (نافذة 20000 M15 / 8000 H1) مع ميزات التدريب (كل التاريخ): نقارن احتمالات XGB و LGBM لنفس الإشارات."""
import sys, json, pickle, numpy as np, warnings; warnings.filterwarnings("ignore"); sys.path.insert(0, '.')
from vxlab.common import LAB
from vxlab import feats as FT
from vxlab.store import Store
import features as F, xgboost as xgb, lightgbm as lgb
meta = json.load(open(LAB / "models/models_meta.json")); X = xgb.XGBClassifier(); X.load_model(str(LAB / "models/xgb_intraday.json")); L = lgb.Booster(model_file=str(LAB / "models/lgbm_router.txt"))
S = {3600: F.Feat("/home/claude/data/csv/XAUALL_H1.csv", 3600), 900: F.Feat("/home/claude/data/csv/XAUALL_M15.csv", 900)}
V = pickle.load(open('/home/claude/data/v2_rows.pkl', 'rb'))['rows']; v2 = {(e, int(r['t'])): r for e, rs in V.items() for r in rs}
FM = {m: pickle.load(open(f"/home/claude/data/v3_fm_{m}.pkl", "rb")) for m in FT.FMS}
px, pl, agree_x, agree_l, fmd = [], [], 0, 0, []
for d in Store(sys.argv[1]).rows('decision'):
    k = (d['engine'], d['decision_ts']); r = v2[k]
    if d['track'] == 'intraday_xgb' and 'xgb_p' in d['model']:
        x = np.nan_to_num(np.array([FT.base_x(r, S) + FT.fm_x({m: FM[m][k] for m in FT.FMS})]), nan=0.0); p = float(X.predict_proba(x)[0, 1])
        px.append(abs(p - d['model']['xgb_p'])); agree_x += (p >= meta['xgb_intraday']['threshold']) == (d['decision'] == 'publish')
        fmd.append(abs(FM['chronos3'][k]['dir'] - d['model']['chronos3_dir']))
    if d['track'] == 'router_lgbm' and 'lgbm_p' in d['model']:
        p = float(L.predict(np.nan_to_num(np.array([FT.base_x(r, S)]), nan=0.0))[0]); pl.append(abs(p - d['model']['lgbm_p'])); agree_l += (p >= meta['lgbm_router']['threshold']) == (d['decision'] == 'publish')
print("XGB n", len(px), "median |Δp|", round(float(np.median(px)), 4), "max", round(float(np.max(px)), 4), "same decision", agree_x, "/", len(px), "| chronos dir median |Δ|", round(float(np.median(fmd)), 4))
print("LGBM n", len(pl), "median |Δp|", round(float(np.median(pl)), 4), "max", round(float(np.max(pl)), 4), "same decision", agree_l, "/", len(pl))
