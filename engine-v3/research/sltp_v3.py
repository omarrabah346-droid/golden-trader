"""VEXORA V3 · هل يحسّن Chronos-3 وضع الوقف/الأهداف؟ (مسجّل مسبقاً في PROTOCOL_V3_AR.md §5)
الفترة النظيفة فقط (2025-07 →). القاعدة: الوقف الجديد = الأبعد بين الوقف الأصلي وأبعد كمية عكسية متوقعة (q10 للشراء، q90 للبيع) ضمن الأفق،
والأهداف 1R/2R/3R من المخاطرة الجديدة (نفس الإدارة thirds). نفس الإشارات، نفس نموذج التنفيذ."""
import sys, json, pickle, numpy as np, datetime as dt
sys.path.insert(0, "/home/claude/golden-trader/engine-v2/research"); sys.path.insert(0, "/home/claude/golden-trader/tests/strategy/research")
import run_v2 as V, lab
CLEAN0 = int(dt.datetime(2025, 7, 1, tzinfo=dt.timezone.utc).timestamp())
FM = pickle.load(open("/home/claude/data/v3_fm_chronos3.pkl", "rb"))
out = {}
for e in ("trend", "intraday", "precision"):
    F_ = V.FH if V.TF[e] == 3600 else V.FM; a, b, cc = [], [], []
    # ضابط (إضافة بعد البروتوكول، للتفسير فقط): توسيع ثابت بـ ATR بنفس الوسيط، ثابت محسوب من إشارات ما قبل الفترة النظيفة
    K = float(np.median([-v["adv"] for (ee, tt), v in FM.items() if ee == e and tt < CLEAN0]))
    for c in V.CAND[e]:
        dec = c["t"] + V.TF[e]
        if dec < CLEAN0: continue
        f = FM.get((e, dec)); i = F_.idx(dec)
        if f is None: continue
        atr = float(F_.atr[i]); c0 = float(F_.d["c"][i]); s = c["side"]
        adv_px = c0 + f["adv"] * atr * s            # adv = s*(adverse-c0)/atr  →  adverse = c0 + adv*atr/s  (s=±1)
        sl2 = min(c["sl"], adv_px) if s > 0 else max(c["sl"], adv_px)
        r0 = V.M["INF"].trade(dec, s, c["sl"], tps=None, mode="thirds", atr=atr)
        r1 = V.M["INF"].trade(dec, s, sl2, tps=None, mode="thirds", atr=atr)
        ctl = c0 - s * K * atr; sl3 = min(c["sl"], ctl) if s > 0 else max(c["sl"], ctl)
        r2 = V.M["INF"].trade(dec, s, sl3, tps=None, mode="thirds", atr=atr)
        if r2 and "r" in r2 and r0 and "r" in r0 and r1 and "r" in r1: cc.append(dict(t=dec, r=r2["r"], x=r2["exit_t"], risk=r2["risk"]))
        if r0 and "r" in r0 and r1 and "r" in r1:
            a.append(dict(t=dec, r=r0["r"], x=r0["exit_t"], risk=r0["risk"])); b.append(dict(t=dec, r=r1["r"], x=r1["exit_t"], risk=r1["risk"], wider=sl2 != c["sl"]))
    def one(tr):
        o, busy = [], -1
        for x in sorted(tr, key=lambda x: x["t"]):
            if x["t"] <= busy: continue
            o.append(x["r"]); busy = x["x"]
        m = lab.metrics(o); eq = np.cumsum(o) if o else np.array([0])
        m["maxdd"] = round(float(np.max(np.maximum.accumulate(np.r_[0, eq]) - np.r_[0, eq])), 2); return m
    out[e] = dict(original=one(a), chronos_sl=one(b), control_atr_k=round(K, 3), control_fixed_atr_sl=one(cc), share_widened=round(float(np.mean([x["wider"] for x in b])), 3) if b else None,
                  median_risk_ratio=round(float(np.median([y["risk"] / x["risk"] for x, y in zip(a, b)])), 3) if b else None)
    print(e, out[e], file=sys.stderr)
json.dump(out, open("/home/claude/data/v3_sltp.json", "w"), indent=1, default=float)
