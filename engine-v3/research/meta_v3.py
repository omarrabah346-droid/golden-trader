"""VEXORA V3 · Meta-Labeling + Ensemble حسب PROTOCOL_V3_AR.md (مثبت بـ commit 0db1b03 قبل النتائج).
الذكاء الاصطناعي ما يولّد إشارات؛ يقرر لكل إشارة V2: تنشر أو تنحجب. بعدها نعيد التشغيل بصفقة وحدة بنفس الوقت لكل نظام.
المخرج: /home/claude/data/v3_results.json"""
import sys, json, pickle, collections, warnings, numpy as np, datetime as dt
warnings.filterwarnings("ignore")
sys.path.insert(0, "/home/claude/golden-trader/engine-v2/research"); sys.path.insert(0, "/home/claude/golden-trader/tests/strategy/research")
import lab, features as F
from sklearn.ensemble import RandomForestClassifier
import xgboost as xgb, lightgbm as lgb

P = pickle.load(open("/home/claude/data/v2_rows.pkl", "rb")); R, ROB = P["rows"], P["rob"]
ENG = ["intraday", "trend", "precision"]; PRI = {"precision": 0, "trend": 1, "intraday": 2}
TFE = {"trend": 3600, "intraday": 900, "precision": 900}
CLEAN0 = int(dt.datetime(2025, 7, 1, tzinfo=dt.timezone.utc).timestamp())
yr = lambda t: dt.datetime.fromtimestamp(t, dt.timezone.utc).year
ym = lambda t: dt.datetime.fromtimestamp(t, dt.timezone.utc).strftime("%Y-%m")
rng = np.random.default_rng(20261216)
FMS = ["chronos3", "timesfm25", "kronos_mini"]
FM = {}
for m in FMS + ["kronos_small", "chronos3_mv"]:
    try: FM[m] = pickle.load(open(f"/home/claude/data/v3_fm_{m}.pkl", "rb"))
    except FileNotFoundError: FM[m] = {}
FMK = ["dir", "fav", "adv", "width", "dir1"]

# ---------- ميزات إضافية سببية ----------
S = {3600: F.Feat("/home/claude/data/csv/XAUALL_H1.csv", 3600), 900: F.Feat("/home/claude/data/csv/XAUALL_M15.csv", 900)}
PARTS = ["trend", "structure", "liquidity", "sr", "momentum", "volatility", "rr", "news_cost"]
def extra(r):
    F_ = S[TFE[r["engine"]]]; i = F_.idx(r["t"]); d = F_.d; a = max(float(F_.atr[i]), 1e-9); s = r["side"]
    k4 = F_.i4[i]; kd = F_.iD[i]
    h4 = 0 if k4 < 1 else (1 if F_.H4["c"][k4] > F_.H4["e50"][k4] else -1) * s
    d1 = 0 if kd < 1 else (1 if F_.D1["c"][kd] > F_.D1["e50"][kd] else -1) * s
    hi, lo = F_.hs[i][1], F_.ls[i][1]; c = d["c"][i]
    room = ((hi - c) if s > 0 else (c - lo)) / a if not (np.isnan(hi) or np.isnan(lo)) else 0.0
    return [abs(d["c"][i] - d["o"][i]) / a, (d["h"][i] - d["l"][i]) / a, h4, d1, d["sp"][i] / a, float(np.clip(room, -10, 10)), float(F_.adx[i]), float(F_.rsi[i]) * s]
EXN = ["body_atr", "range_atr", "h4_agree", "d1_agree", "spread_atr", "room_atr", "adx", "rsi_signed"]
def base_x(r):
    g = r["reg"]; h = dt.datetime.fromtimestamp(r["t"], dt.timezone.utc).hour
    return [r["parts"][k] for k in PARTS] + [r["cost_R"], r["side"], h, g["trend"] == "up", g["trend"] == "down", g["vol"] == "high", g["vol"] == "low", g["liq"] == "thin", g["news"], ENG.index(r["engine"])] + extra(r)
BXN = PARTS + ["cost_R", "side", "hour", "up", "down", "vol_high", "vol_low", "thin", "news", "engine"] + EXN
def fm_x(r, models=FMS):
    out = []
    for m in models:
        f = FM[m].get((r["engine"], r["t"]))
        out += [f[k] if f else np.nan for k in FMK]
    return out

rows = [dict(r) for e in ENG for r in R[e] if r.get("r_thirds") is not None]
for r in rows: r["pri"] = PRI[r["engine"]]; r["key"] = (r["engine"], r["t"])
XB = np.array([base_x(r) for r in rows], float)
T = np.array([r["t"] for r in rows]); Y = np.array([yr(t) for t in T]); RR = np.array([r["r_thirds"] for r in rows]); y = (RR > 0).astype(int)
E = np.array([r["engine"] for r in rows]); KEY = [r["key"] for r in rows]

# ---------- التشغيل والمقاييس ----------
def run(rs, keep=None, mode="thirds"):
    out, busy = [], -1
    for r in sorted(rs, key=lambda r: (r["t"], r.get("pri", 0))):
        if r.get(f"r_{mode}") is None or r.get(f"x_{mode}") is None: continue
        if keep is not None and r["key"] not in keep: continue
        if r["t"] <= busy: continue
        out.append(dict(t=r["t"], r=r[f"r_{mode}"], key=r["key"], e=r["engine"])); busy = r[f"x_{mode}"]
    return out
def streak(rs):
    best = cur = 0
    for x in rs: cur = cur + 1 if x < 0 else 0; best = max(best, cur)
    return best
def stats(tr):
    rs = [x["r"] for x in tr]
    if not rs: return dict(n=0)
    eq = np.cumsum(rs); dd = float(np.max(np.maximum.accumulate(np.r_[0, eq]) - np.r_[0, eq]))
    w = sum(1 for x in rs if x > 0); gl = -sum(x for x in rs if x < 0); gp = sum(x for x in rs if x > 0)
    yrs = collections.defaultdict(list); mos = collections.defaultdict(list)
    for x in tr: yrs[yr(x["t"])].append(x["r"]); mos[ym(x["t"])].append(x["r"])
    return dict(n=len(rs), wr=round(w / len(rs), 3), pf=round(gp / gl, 3) if gl > 0 else None, net=round(sum(rs), 2), exp=round(float(np.mean(rs)), 3),
                maxdd=round(dd, 2), max_loss_streak=streak(rs), years={k: [len(v), round(sum(v), 2)] for k, v in sorted(yrs.items())},
                months={k: [len(v), round(sum(v), 2)] for k, v in sorted(mos.items())})
def compare(pool, keep, label, n_perm=2000):
    """pool = إشارات النظام بالفترة. keep = مجموعة المفاتيح المنشورة."""
    base = run(pool); kept = run(pool, keep)
    bl = sum(1 for x in base if x["key"] not in keep and x["r"] < 0); bw = sum(1 for x in base if x["key"] not in keep and x["r"] > 0)
    keys = [r["key"] for r in pool]; frac = len([k for k in keys if k in keep]) / max(len(keys), 1)
    act = np.mean([x["r"] for x in kept]) if kept else np.nan
    perm = []
    for _ in range(n_perm):
        rk = {k for k in keys if rng.random() < frac}; t_ = run(pool, rk)
        if t_: perm.append(np.mean([x["r"] for x in t_]))
    p = float((np.sum(np.array(perm) >= act) + 1) / (len(perm) + 1)) if kept else 1.0
    return dict(label=label, base=stats(base), kept=stats(kept), share_published=round(frac, 3), losers_blocked=bl, winners_excluded=bw,
                base_losers=sum(1 for x in base if x["r"] < 0), base_winners=sum(1 for x in base if x["r"] > 0), p_perm=round(p, 4))

def pool_of(eng, lo=0, hi=2 ** 40, src=None):
    src = src or rows
    if eng == "portfolio": return [r for r in src if lo <= r["t"] < hi]
    if eng == "router": return [r for r in src if lo <= r["t"] < hi and ROUTER.get(yr(r["t"]), {}).get(r["reg"]["trend"]) == r["engine"]]
    return [r for r in src if r["engine"] == eng and lo <= r["t"] < hi]

# الموجّه (نفس منطق V2: لكل سنة المحرك الأفضل لكل اتجاه سوق من السنوات السابقة، PF > 1)
ROUTER = {}
for Yt in range(2020, 2027):
    ch = {}
    for reg in ("up", "down", "range"):
        best = None
        for e in ENG:
            tr = [x for x in run([r for r in rows if r["engine"] == e and r["reg"]["trend"] == reg]) if yr(x["t"]) < Yt]
            if len(tr) < 20: continue
            pf = lab.metrics([x["r"] for x in tr]).get("pf") or 0
            if best is None or pf > best[0]: best = (pf, e)
        ch[reg] = best[1] if best and best[0] > 1.0 else None
    ROUTER[Yt] = ch

MK = {"xgboost": lambda: xgb.XGBClassifier(n_estimators=200, max_depth=3, learning_rate=0.05, subsample=0.8, colsample_bytree=0.8, verbosity=0, random_state=1),
      "lightgbm": lambda: lgb.LGBMClassifier(n_estimators=200, num_leaves=15, learning_rate=0.05, subsample=0.8, colsample_bytree=0.8, verbose=-1, random_state=1),
      "random_forest": lambda: RandomForestClassifier(n_estimators=300, max_depth=5, min_samples_leaf=20, random_state=1, n_jobs=2)}
def fitpred(name, Xtr, ytr, Xte, q=0.5):
    m = MK[name](); Xtr = np.nan_to_num(Xtr, nan=0.0); Xte = np.nan_to_num(Xte, nan=0.0)
    m.fit(Xtr, ytr); ptr = m.predict_proba(Xtr)[:, 1]; return m.predict_proba(Xte)[:, 1], float(np.quantile(ptr, q))

OUT = dict(protocol_commit="0db1b03", router=ROUTER)
SYSTEMS = ["intraday", "trend", "precision", "router", "portfolio"]

# ===== A) ML بميزات V2+الإضافية: walk-forward سنوي 2020→2026 =====
A = {}
for name in MK:
    for q in (0.5, 0.3):
        keep = set()
        for Yt in range(2020, 2027):
            tr, te = Y < Yt, Y == Yt
            p, thr = fitpred(name, XB[tr], y[tr], XB[te], q)
            keep |= {KEY[j] for j, ok in zip(np.where(te)[0], p >= thr) if ok}
        keep |= {KEY[j] for j in np.where(Y < 2020)[0]}       # قبل 2020 ما في اختبار، نتركها خارج المقارنة
        lo = int(dt.datetime(2020, 1, 1, tzinfo=dt.timezone.utc).timestamp())
        for s in SYSTEMS:
            c = compare(pool_of(s, lo), keep, f"WF {name} q{q} {s}", n_perm=500)
            yb = c["base"]["years"]; yk = c["kept"]["years"]
            c["years_better"] = sum(1 for k in yb if k in yk and yk[k][0] and (yk[k][1] / yk[k][0]) > (yb[k][1] / yb[k][0]))
            c["years_total"] = len(yb); A[f"{name}|q{q}|{s}"] = c
        print("A", name, q, file=sys.stderr, flush=True)
OUT["A_wf_ml_basefeatures"] = A

# ===== B) الفترة النظيفة 2025-07 → 2026-12 =====
T2023 = int(dt.datetime(2023, 1, 1, tzinfo=dt.timezone.utc).timestamp())
tr_mask, te_mask = (T >= T2023) & (T < CLEAN0), T >= CLEAN0   # انحراف موثّق: Kronos-mini محسوب من 2023 فقط (زمن CPU)، فكل نماذج B تتدرب على 2023→2025-06
XF = np.array([fm_x(r) for r in rows], float)
cov = {m: round(float(np.mean([KEY[j] in FM[m] for j in np.where(te_mask)[0]])), 3) for m in FM}
OUT["fm_coverage_clean"] = cov
B = {}
KEEPS = {}
def addB(label, keep_te, systems=SYSTEMS):
    keep = set(keep_te); KEEPS[label] = keep
    for s in systems: B[f"{label}|{s}"] = compare(pool_of(s, CLEAN0), keep, f"{label} {s}")
te_idx = np.where(te_mask)[0]
B_keep_all = {KEY[j] for j in te_idx}
# B0 بدون فلتر (للمرجع) — compare مع الكل منشور
addB("none", B_keep_all)
# B1 فلتر نموذج أساسي منفرد: dir > 0
for m in FMS + ["kronos_small", "chronos3_mv"]:
    if not FM[m]: continue
    addB(f"FM {m} dir>0", {KEY[j] for j in te_idx if FM[m].get(KEY[j], {}).get("dir", -1) > 0})
# E1/E2 تصويت
def agree(j, m): return FM[m].get(KEY[j], {}).get("dir", -1) > 0
addB("E1 vote2of3", {KEY[j] for j in te_idx if sum(agree(j, m) for m in FMS) >= 2})
addB("E2 all3", {KEY[j] for j in te_idx if all(agree(j, m) for m in FMS)})
# ML: بدون/مع ميزات النماذج الأساسية، تدريب قبل 2025-07
probs = {}
for name in MK:
    for tag, Xall in (("base", XB), ("base+fm", np.hstack([XB, XF]))):
        p, thr = fitpred(name, Xall[tr_mask], y[tr_mask], Xall[te_mask]); probs[(name, tag)] = (p, thr)
        addB(f"ML {name} {tag}", {KEY[j] for j, ok in zip(te_idx, p >= thr) if ok})
# E3..E5 = ML base+fm أعلاه. E6 = متوسط الثلاثة
def avgkeep(tag):
    ps = [probs[(n, tag)] for n in MK]; p = np.mean([x[0] for x in ps], 0); thr = np.mean([x[1] for x in ps]); return {KEY[j] for j, ok in zip(te_idx, p >= thr) if ok}
addB("E6 avg3 base+fm", avgkeep("base+fm")); addB("E6 avg3 base", avgkeep("base"))
# القيمة المضافة: E6 مع حذف نموذج أساسي واحد
for drop in FMS:
    keepm = [m for m in FMS if m != drop]; Xd = np.hstack([XB, np.array([fm_x(r, keepm) for r in rows], float)]); ps = []
    for name in MK: ps.append(fitpred(name, Xd[tr_mask], y[tr_mask], Xd[te_mask]))
    p = np.mean([x[0] for x in ps], 0); thr = np.mean([x[1] for x in ps])
    addB(f"E6 minus {drop}", {KEY[j] for j, ok in zip(te_idx, p >= thr) if ok})
print("B done", file=sys.stderr, flush=True)
OUT["B_clean"] = B

# ===== C) Holm عبر كل متغيرات الفترة النظيفة (باستثناء none) + متغيرات WF =====
tests = [(k, v["p_perm"]) for k, v in B.items() if not k.startswith("none")] + [(k, v["p_perm"]) for k, v in A.items()]
tests.sort(key=lambda kv: kv[1]); m_ = len(tests); holm = {}; run_max = 0
for i, (k, p) in enumerate(tests):
    adj = min(1.0, (m_ - i) * p); run_max = max(run_max, adj); holm[k] = round(run_max, 4)
OUT["holm"] = holm; OUT["n_tests"] = m_

# ===== D) معيار القبول + المتانة للمرشحين =====
def accept(v):
    b, k = v["base"], v["kept"]
    if k.get("n", 0) < 30 or not b.get("pf") or not k.get("pf"): return False
    return k["pf"] > b["pf"] and k["net"] >= b["net"] - 0.1 * abs(b["net"])
cands = {k: v for k, v in B.items() if not k.startswith("none") and accept(v)}
OUT["passed_step1_clean"] = sorted(cands)
OUT["passed_all_with_holm"] = sorted(k for k in cands if holm.get(k, 1) < 0.05)
# متانة لكل مرشح اجتاز الخطوة 1: نفس قرار النشر (نفس الإشارات) على بروكرات/تكاليف/تأخير، للمحركات الثلاثة
def robrows(e, var):
    return [dict(r, pri=PRI[e], key=(e, r["t"])) for r in ROB.get((e, var), []) if r.get("r_thirds") is not None and r["t"] >= CLEAN0]
ROBV = {}
for k in cands:
    lab_, sysn = k.rsplit("|", 1)
    if sysn not in ENG: continue
    keep = KEEPS[lab_]; res = {}
    for var in ("PRI", "VT", "cost2", "delay1", "delay5"):
        pool = robrows(sysn, var); b = stats(run(pool)); kk = stats(run(pool, keep))
        res[var] = dict(base_pf=b.get("pf"), kept_pf=kk.get("pf"), base_net=b.get("net"), kept_net=kk.get("net"), n=kk.get("n"),
                        holds=bool(b.get("pf") and kk.get("pf") and kk["pf"] > b["pf"]))
    ROBV[k] = res
OUT["robustness"] = ROBV
json.dump(OUT, open("/home/claude/data/v3_results.json", "w"), ensure_ascii=False, indent=1, default=str)
print("saved", "passed step1:", OUT["passed_step1_clean"], "passed holm:", OUT["passed_all_with_holm"], file=sys.stderr)
