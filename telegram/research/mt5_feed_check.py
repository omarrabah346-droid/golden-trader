"""هل يصلح MT5 كمصدر أسعار لرسائل القناة؟ نقارن ثلاث بروكرات MT5 (INFINOX / PrimaCapital / VT) دقيقة بدقيقة 2024–2026،
وعلى نتيجة نفس إشارات المحرك (M15 و H1): هل تتطابق الأحداث (TP/SL/التعادل) وتوقيتها؟ نموذج التنفيذ = be_bt.sim (Bid/Ask حقيقي من سبريد كل بروكر)."""
import sys, json, numpy as np; sys.path.insert(0, "/home/claude/golden-trader/telegram/research"); sys.path.insert(0, "/home/claude/rlib")
import be_bt as B
D = "/home/claude/data/"; M = {b: B.load_m1(D + f"m1_{b}.npy") for b in ("INF", "PRI", "VT")}
out = {}
# 1) فرق الأسعار دقيقة بدقيقة (الإغلاق Bid) على الدقائق المشتركة 2024+
t0 = 1704067200
for b in ("PRI", "VT"):
    ta, ca = M["INF"][0], M["INF"][4 - 0]
    A = np.load(D + "m1_INF.npy"); Bb = np.load(D + f"m1_{b}.npy")
    A = A[A[:, 0] >= t0]; Bb = Bb[Bb[:, 0] >= t0]
    common, ia, ib = np.intersect1d(A[:, 0], Bb[:, 0], return_indices=True)
    dc = np.abs(A[ia, 4] - Bb[ib, 4]); dh = np.abs(A[ia, 2] - Bb[ib, 2]); dl = np.abs(A[ia, 3] - Bb[ib, 3]); sp = (A[ia, 5], Bb[ib, 5])
    out[f"INF_vs_{b}_minutes"] = dict(n=int(len(common)), close_median=round(float(np.median(dc)), 3), close_p95=round(float(np.quantile(dc, .95)), 3), close_p99=round(float(np.quantile(dc, .99)), 3),
                                     high_p95=round(float(np.quantile(dh, .95)), 3), low_p95=round(float(np.quantile(dl, .95)), 3), spread_median=[round(float(np.median(sp[0])), 3), round(float(np.median(sp[1])), 3)])
# 2) نتيجة نفس الإشارات على كل بروكر (بدون تأمين مبكر)
for tf, (p, sec, csv) in {"M15": (D + "E15m_all.json", 900, D + "csv/XAUALL_M15.csv"), "H1": (D + "E_all.json", 3600, D + "csv/XAUALL_H1.csv")}.items():
    C = [c for c in B.cands(p, sec) if c["t"] >= 1735689600]; ATR = B.atr_at(csv, sec)          # 2025+ (الثلاثة عندهم بيانات)
    R = {b: {x["t"]: x for x in B.run_all(M[b], C, ATR, delay=2)["classic"]} for b in M}
    for b in ("PRI", "VT"):
        ks = sorted(set(R["INF"]) & set(R[b])); same_res = same_best = same_sign = 0; dt_exit = []
        for k in ks:
            a, c = R["INF"][k], R[b][k]
            same_best += a["best"] == c["best"]; same_sign += np.sign(a["r"]) == np.sign(c["r"]); same_res += (a["best"] == c["best"] and np.sign(a["r"]) == np.sign(c["r"]))
            if a["best"] == c["best"]: dt_exit.append(abs(a["x"] - c["x"]) / 60)
        out[f"{tf}_INF_vs_{b}_signals"] = dict(n=len(ks), same_targets=round(same_best / len(ks), 3), same_win_loss=round(same_sign / len(ks), 3), same_outcome=round(same_res / len(ks), 3),
                                               exit_time_diff_min_median=round(float(np.median(dt_exit)), 1) if dt_exit else None, exit_time_diff_min_p90=round(float(np.quantile(dt_exit, .9)), 1) if dt_exit else None)
json.dump(out, open(D + "mt5_feed_check.json", "w"), indent=1); print(json.dumps(out, indent=1, ensure_ascii=False))
