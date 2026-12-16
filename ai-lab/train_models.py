"""يبني النماذج المجمّدة لـ VEXORA AI LAB من بيانات التطوير (2018 → 2026-12-09) حسب قاعدة البروتوكول «التدريب على كل شي قبل فترة الاختبار».
- XGBoost (مسار Intraday + XGBoost): ميزات V2+الإضافية+النماذج الأساسية، تدريب 2023-01 → 2026-12-09 على إشارات المحركات الثلاثة (نفس V3-B)، العتبة = وسيط احتمالات التدريب.
- LightGBM (مسار Router + LightGBM): ميزات V2+الإضافية، تدريب 2018 → 2026-12-09 على إشارات المحركات الثلاثة (نفس V3-A)، العتبة = الشريحة 30% من احتمالات التدريب.
- اختيارات الموجّه لـ 2027 (والأيام الباقية من 2026): أفضل محرك لكل اتجاه سوق من كل البيانات السابقة، PF > 1، ≥20 صفقة.
يشتغل مرة وحدة بالحاوية؛ النماذج تنحفظ بالمستودع مع بصماتها. ما يحتاج إعادة تشغيل على جهاز المالك."""
import sys, json, pickle, hashlib, datetime as dt, numpy as np, warnings
warnings.filterwarnings("ignore")
sys.path.insert(0, str(__import__("pathlib").Path(__file__).resolve().parent))
from vxlab.common import LAB
from vxlab import feats as FT
import features as F, lab as L
import xgboost as xgb, lightgbm as lgb
P = pickle.load(open("/home/claude/data/v2_rows.pkl", "rb"))["rows"]
S = {3600: F.Feat("/home/claude/data/csv/XAUALL_H1.csv", 3600), 900: F.Feat("/home/claude/data/csv/XAUALL_M15.csv", 900)}
FM = {m: pickle.load(open(f"/home/claude/data/v3_fm_{m}.pkl", "rb")) for m in FT.FMS}
rows = [dict(r) for e in FT.ENG for r in P[e] if r.get("r_thirds") is not None]
T = np.array([r["t"] for r in rows]); y = np.array([r["r_thirds"] > 0 for r in rows], int)
XB = np.array([FT.base_x(r, S) for r in rows], float)
XF = np.array([FT.fm_x({m: FM[m].get((r["engine"], r["t"]), {}) for m in FT.FMS}) for r in rows], float)
T2023 = int(dt.datetime(2023, 1, 1, tzinfo=dt.timezone.utc).timestamp())
END = int(T.max())
out = {}
# XGBoost
m1 = T >= T2023; X1 = np.nan_to_num(np.hstack([XB, XF])[m1], nan=0.0)
xg = xgb.XGBClassifier(n_estimators=200, max_depth=3, learning_rate=0.05, subsample=0.8, colsample_bytree=0.8, verbosity=0, random_state=1).fit(X1, y[m1])
thr1 = float(np.median(xg.predict_proba(X1)[:, 1])); xg.save_model(str(LAB / "models" / "xgb_intraday.json"))
out["xgb_intraday"] = dict(file="xgb_intraday.json", features=FT.BXN + FT.FXN, threshold=thr1, rule="publish if p >= threshold (median of training p)", train_from="2023-01-01", train_to=dt.datetime.fromtimestamp(END, dt.timezone.utc).isoformat()[:10], n_train=int(m1.sum()))
# LightGBM
X2 = np.nan_to_num(XB, nan=0.0)
lg = lgb.LGBMClassifier(n_estimators=200, num_leaves=15, learning_rate=0.05, subsample=0.8, colsample_bytree=0.8, verbose=-1, random_state=1).fit(X2, y)
thr2 = float(np.quantile(lg.predict_proba(X2)[:, 1], 0.3)); lg.booster_.save_model(str(LAB / "models" / "lgbm_router.txt"))
out["lgbm_router"] = dict(file="lgbm_router.txt", features=FT.BXN, threshold=thr2, rule="publish if p >= threshold (30th percentile of training p)", train_from="2018-03-19", train_to=out["xgb_intraday"]["train_to"], n_train=len(y))
# اختيارات الموجّه
def run(rs):
    o, busy = [], -1
    for r in sorted(rs, key=lambda r: r["t"]):
        if r["t"] <= busy or r.get("x_thirds") is None: continue
        o.append(r["r_thirds"]); busy = r["x_thirds"]
    return o
picks = {}
for reg in ("up", "down", "range"):
    best = None
    for e in FT.ENG:
        tr = run([r for r in rows if r["engine"] == e and r["reg"]["trend"] == reg])
        if len(tr) < 20: continue
        pf = L.metrics(tr).get("pf") or 0
        if best is None or pf > best[0]: best = (pf, e)
    picks[reg] = best[1] if best and best[0] > 1.0 else None
out["router_picks"] = picks
for k in ("xgb_intraday", "lgbm_router"):
    out[k]["sha256"] = hashlib.sha256(open(LAB / "models" / out[k]["file"], "rb").read()).hexdigest()
json.dump(out, open(LAB / "models" / "models_meta.json", "w"), indent=1, ensure_ascii=False)
print(json.dumps({k: (v if not isinstance(v, dict) else {kk: vv for kk, vv in v.items() if kk != "features"}) for k, v in out.items()}, indent=1))
