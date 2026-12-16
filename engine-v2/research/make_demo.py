"""يولّد بيانات صفحة العرض التجريبية (v2-lab.html) من الاختبار التاريخي: ملخص كل محرك + آخر الصفقات بمستوياتها + نص تيليجرام."""
import sys, json, collections, datetime as dt, subprocess
import run_v2 as RV, lab
res = json.load(open("/home/claude/data/v2_results.json"))
out = {"generated": dt.datetime.now(dt.timezone.utc).isoformat()[:19] + "Z", "note": "بيانات اختبار تاريخي بوضع تجريبي (paper). ليست توصيات حقيقية.", "engines": {}}
for e in ("intraday", "trend", "precision"):
    F_ = RV.FH if RV.TF[e] == 3600 else RV.FM; trades = []; busy = -1
    for c in sorted(RV.CAND[e], key=lambda c: c["t"]):
        dec = c["t"] + RV.TF[e]
        if dec <= busy or dec < 1764547200: continue                           # آخر سنة تقريباً (من 2025-12)
        i = F_.idx(dec); r = RV.M["INF"].trade(dec, c["side"], c["sl"], tps=c["tps"], atr=float(F_.atr[i]))
        if not r or "r" not in r: continue
        risk = r["risk"]; tps = c["tps"] or [r["fill"] + c["side"] * risk * k for k in (1, 2, 3)]
        sc, parts, why = F_.score(i, c["side"], r["fill"], c["sl"], tps[1]); busy = r["exit_t"]
        trades.append(dict(t=dec, side=c["side"], entry=round(r["fill"], 2), sl=round(c["sl"], 2), tps=[round(x, 2) for x in tps], r=r["r"], exit_t=r["exit_t"], score=sc, parts=parts, why=why, regime=F_.regime(i)))
    s = res[f"{e}|thirds|thr0"]
    out["engines"][e] = dict(summary=s["m"], freq=s["freq"], years=s["years"], months={k: v for k, v in s["months"].items() if k >= "2024-01"}, regimes=s["regimes"], last=trades[-25:])
p = res["portfolio|thirds|thr0"]; out["portfolio"] = dict(summary=p["m"], freq=p["freq"], years=p["years"])
json.dump(out, open("/home/claude/golden-trader/engine-v2/demo/v2_demo.json", "w"), ensure_ascii=False)
print({e: len(v["last"]) for e, v in out["engines"].items()})
