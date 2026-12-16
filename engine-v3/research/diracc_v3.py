"""VEXORA V3 · دقة الاتجاه لكل نموذج أساسي عند لحظات إشارات V2: هل إشارة (الوسيط بنهاية الأفق − السعر) تتطابق مع الحركة الفعلية؟
الفترة النظيفة 2025-07 → (الحكم)، وما قبلها للمرجع فقط (ممكن ملوّثة بالتدريب المسبق)."""
import sys, json, pickle, math, numpy as np, datetime as dt
sys.path.insert(0, "/home/claude/golden-trader/engine-v2/research"); sys.path.insert(0, "/home/claude/golden-trader/tests/strategy/research")
import features as F
CLEAN0 = int(dt.datetime(2025, 7, 1, tzinfo=dt.timezone.utc).timestamp())
S = {3600: F.Feat("/home/claude/data/csv/XAUALL_H1.csv", 3600), 900: F.Feat("/home/claude/data/csv/XAUALL_M15.csv", 900)}
TFE = {"trend": 3600, "intraday": 900, "precision": 900}; HOR = {3600: 8, 900: 16}
P = pickle.load(open("/home/claude/data/v2_rows.pkl", "rb"))["rows"]
side = {(e, int(r["t"])): r["side"] for e, rs in P.items() for r in rs}
out = {}
for m in ("chronos3", "timesfm25", "kronos_mini", "kronos_small", "chronos3_mv"):
    try: D = pickle.load(open(f"/home/claude/data/v3_fm_{m}.pkl", "rb"))
    except FileNotFoundError: continue
    res = {}
    for per, cond in (("clean_2025H2_2026", lambda t: t >= CLEAN0), ("before_clean_ref", lambda t: t < CLEAN0)):
        hit = n = 0; sig_hit = sig_n = 0
        for (e, t), f in D.items():
            if not cond(t): continue
            F_ = S[TFE[e]]; i = F_.idx(t); H = HOR[TFE[e]]
            if i + H >= len(F_.d["c"]): continue
            mv = F_.d["c"][i + H] - F_.d["c"][i]; s = side[(e, t)]
            if mv == 0 or f["dir"] == 0: continue
            n += 1; hit += (np.sign(f["dir"] * s) == np.sign(mv))        # dir مضروب بالاتجاه؛ نرجعه لاتجاه السعر
            sig_n += 1; sig_hit += (np.sign(mv) == s)                     # مرجع: دقة اتجاه إشارة V2 نفسها
        if n:
            p = hit / n; se = math.sqrt(p * (1 - p) / n)
            res[per] = dict(n=n, acc=round(p, 4), ci95=[round(p - 1.96 * se, 4), round(p + 1.96 * se, 4)], v2_signal_dir_acc=round(sig_hit / sig_n, 4))
    out[m] = res; print(m, res, file=sys.stderr)
json.dump(out, open("/home/claude/data/v3_diracc.json", "w"), indent=1)
