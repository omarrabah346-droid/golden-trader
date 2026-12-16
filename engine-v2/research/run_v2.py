"""VEXORA v2 · تشغيل المحركات الثلاثة للذهب ومقارنتها، بنموذج التنفيذ الجديد (Bid/Ask + مكبّر M1).
كل البيانات 2018–2026 تُعتبر بيانات تطوير (استُخدمت سابقاً). الاختيار (عتبة التقييم، الإدارة) يتم بـ walk-forward سنوي.
المخرجات: v2_trades.pkl (كل المرشحين ونتائجهم بكل المتغيرات) + v2_results.json."""
import sys, json, pickle, collections, numpy as np, datetime as dt
sys.path.insert(0, "/home/claude/golden-trader/tests/strategy/research")
import exec_model as X, features as F, lab

M = {"INF": X.Market("/home/claude/data/m1_INF.npy")}
FH = F.Feat("/home/claude/data/csv/XAUALL_H1.csv", 3600)
FM = F.Feat("/home/claude/data/csv/XAUALL_M15.csv", 900)
def load_engine(path):
    out = []
    for x in json.load(open(path))["trades"]:
        out.append(dict(t=int(x["t"]), side=1 if x["side"] == "buy" else -1, sl=float(x["sl"]), tps=[float(v) for v in x["tps"]], entry=float(x["entryPlan"])))
    return out
TF = {"trend": 3600, "intraday": 900}
CAND = {"trend": load_engine("/home/claude/data/E_all.json"), "intraday": load_engine("/home/claude/data/E15m_all.json")}

# Precision: إشارة H1 + زناد M15 خلال ساعة (أول شمعة M15 تسكر باتجاه الإشارة وتتجاوز أعلى/أدنى السابقة). الوقف من H1، الأهداف 1/2/3R من التنفيذ.
def precision(cands):
    out = []; d = FM.d
    for c in cands:
        tc = c["t"] + 3600; j0 = int(np.searchsorted(d["t"], tc))
        for k in range(4):
            j = j0 + k
            if j < 1 or j >= len(d["t"]) or d["t"][j] >= tc + 3600: break
            up = d["c"][j] > d["o"][j] and d["c"][j] > d["h"][j - 1]; dn = d["c"][j] < d["o"][j] and d["c"][j] < d["l"][j - 1]
            if (c["side"] > 0 and up) or (c["side"] < 0 and dn):
                out.append(dict(c, t=int(d["t"][j]), tps=None, h1_t=c["t"])); break
    return out
CAND["precision"] = precision(CAND["trend"]); TF["precision"] = 900
MODES = ["thirds", "trail", "fixed2R"]

def evaluate(engine, mk="INF", cost_mult=1.0, delay=0, modes=MODES):
    F_ = FH if TF[engine] == 3600 else FM; rows = []
    for c in CAND[engine]:
        dec = c["t"] + TF[engine]; i = F_.idx(dec)
        if i < 60: continue
        atr = float(F_.atr[i]); reg = F_.regime(i)
        res = {}
        for md in modes:
            tps = c["tps"] if (c["tps"] is not None and md == "thirds") else None
            r = M[mk].trade(dec, c["side"], c["sl"], tps=tps, mode=md, atr=atr, cost_mult=cost_mult, delay_min=delay)
            res[md] = r
        base = res[modes[0]]
        if base is None or "r" not in base: rows.append(dict(engine=engine, t=dec, side=c["side"], rej=(base or {}).get("rejected", "open_or_none"))); continue
        tp2 = c["tps"][1] if c["tps"] is not None else base["fill"] + c["side"] * 2 * base["risk"]
        sc, parts, why = F_.score(i, c["side"], base["fill"], c["sl"], tp2)
        rows.append(dict(engine=engine, t=dec, side=c["side"], reg=reg, score=sc, parts=parts, why=why, atr=atr,
                         **{f"r_{m}": (res[m] or {}).get("r") for m in modes}, **{f"x_{m}": (res[m] or {}).get("exit_t") for m in modes}, cost_R=base["cost_R"]))
    return rows

if __name__ == "__main__":
    allrows = {}
    for e in ("trend", "intraday", "precision"):
        allrows[e] = evaluate(e); print(e, len(CAND[e]), "candidates", sum(1 for r in allrows[e] if "r_thirds" in r), "valid", file=sys.stderr)
    # متانة: تكاليف ×2، تأخير 1 و 5 دقائق (الإدارة الأساسية)
    rob = {}
    for e in ("trend", "intraday", "precision"):
        rob[(e, "cost2")] = evaluate(e, cost_mult=2.0, modes=["thirds"])
        rob[(e, "delay1")] = evaluate(e, delay=1, modes=["thirds"])
        rob[(e, "delay5")] = evaluate(e, delay=5, modes=["thirds"])
    # بروكرات ثانية (نفس الإشارات، تنفيذ على أسعار البروكر الثاني)
    M["PRI"] = X.Market("/home/claude/data/m1_PRI.npy"); M["VT"] = X.Market("/home/claude/data/m1_VT.npy")
    for e in ("trend", "intraday", "precision"):
        rob[(e, "PRI")] = evaluate(e, mk="PRI", modes=["thirds"]); rob[(e, "VT")] = evaluate(e, mk="VT", modes=["thirds"])
    pickle.dump(dict(rows=allrows, rob=rob), open("/home/claude/data/v2_rows.pkl", "wb"))
    print("saved", file=sys.stderr)
