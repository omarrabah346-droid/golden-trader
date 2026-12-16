"""VEXORA v2 · نماذج محلية (XGBoost / LightGBM / Random Forest) لتقييم جودة الفرصة، walk-forward سنوي:
التدريب على كل السنوات السابقة فقط، والاختبار على السنة التالية. الفلتر: نأخذ الفرص اللي احتمالها >= وسيط احتمالات التدريب.
لا يُعتمد أي نموذج إلا إذا حسّن النتيجة خارج التدريب بشكل ثابت (أغلب السنوات)."""
import sys, json, pickle, numpy as np, datetime as dt, collections, warnings
warnings.filterwarnings("ignore")
sys.path.insert(0, "/home/claude/golden-trader/tests/strategy/research")
import lab
from sklearn.ensemble import RandomForestClassifier
import xgboost as xgb, lightgbm as lgb
P = pickle.load(open("/home/claude/data/v2_rows.pkl", "rb"))["rows"]
ENG = ["intraday", "trend", "precision"]; yr = lambda t: dt.datetime.fromtimestamp(t, dt.timezone.utc).year
PARTS = ["trend", "structure", "liquidity", "sr", "momentum", "volatility", "rr", "news_cost"]
def X_of(r):
    g = r["reg"]; h = dt.datetime.fromtimestamp(r["t"], dt.timezone.utc).hour
    return [r["parts"][k] for k in PARTS] + [r["cost_R"], r["side"], h, g["trend"] == "up", g["trend"] == "down", g["vol"] == "high", g["vol"] == "low", g["liq"] == "thin", g["news"],
            ENG.index(r["engine"])]
rows = [r for e in ENG for r in P[e] if r.get("r_thirds") is not None]
X = np.array([X_of(r) for r in rows], float); y = np.array([r["r_thirds"] > 0 for r in rows], int); Y = np.array([yr(r["t"]) for r in rows]); RR = np.array([r["r_thirds"] for r in rows])
E = np.array([r["engine"] for r in rows])
models = {"xgboost": lambda: xgb.XGBClassifier(n_estimators=200, max_depth=3, learning_rate=0.05, subsample=0.8, colsample_bytree=0.8, verbosity=0, random_state=1),
          "lightgbm": lambda: lgb.LGBMClassifier(n_estimators=200, num_leaves=15, learning_rate=0.05, subsample=0.8, colsample_bytree=0.8, verbose=-1, random_state=1),
          "random_forest": lambda: RandomForestClassifier(n_estimators=300, max_depth=5, min_samples_leaf=20, random_state=1, n_jobs=2)}
out = {}
for name, mk in models.items():
    per = {}; kept_all = []; base_all = []
    for Yt in range(2020, 2027):
        tr, te = Y < Yt, Y == Yt
        if te.sum() == 0: continue
        m = mk(); m.fit(X[tr], y[tr]); thr = float(np.median(m.predict_proba(X[tr])[:, 1])); p = m.predict_proba(X[te])[:, 1]
        keep = p >= thr
        per[Yt] = dict(base=lab.metrics(RR[te]).get("exp"), base_n=int(te.sum()), kept=lab.metrics(RR[te][keep]).get("exp"), kept_n=int(keep.sum()),
                       kept_pf=lab.metrics(RR[te][keep]).get("pf"), base_pf=lab.metrics(RR[te]).get("pf"))
        kept_all += list(RR[te][keep]); base_all += list(RR[te])
    better = sum(1 for v in per.values() if v["kept"] is not None and v["base"] is not None and v["kept"] > v["base"])
    out[name] = dict(years=per, years_better=f"{better}/{len(per)}", oos_base=lab.metrics(base_all), oos_kept=lab.metrics(kept_all))
    print(name, "years better", out[name]["years_better"], "| OOS base exp", out[name]["oos_base"]["exp"], "pf", out[name]["oos_base"]["pf"], "| kept exp", out[name]["oos_kept"]["exp"], "pf", out[name]["oos_kept"]["pf"], "n", out[name]["oos_kept"]["n"])
# أهمية المتغيرات (XGBoost على كل البيانات، للتحليل فقط وليس للتقييم)
m = models["xgboost"](); m.fit(X, y); names = PARTS + ["cost_R", "side", "hour", "up", "down", "vol_high", "vol_low", "thin", "news", "engine"]
out["importance_xgb"] = dict(sorted(zip(names, map(float, m.feature_importances_)), key=lambda kv: -kv[1]))
# تحليل أسباب الخسائر: متوسط R حسب كل عامل لكل محرك
loss = {}
for e in ENG:
    sel = E == e; d = {}
    for j, nm in enumerate(names[:-1]):
        v = X[sel, j]
        if len(np.unique(v)) <= 6: d[nm] = {str(u): (int((v == u).sum()), round(float(RR[sel][v == u].mean()), 3)) for u in np.unique(v)}
    loss[e] = d
out["loss_factors"] = loss
json.dump(out, open("/home/claude/data/v2_ml.json", "w"), ensure_ascii=False, indent=1)
print(json.dumps(out["importance_xgb"]))
