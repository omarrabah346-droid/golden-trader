"""فحص واقعية: الإشارة من H1، بس الدخول بعد 5 دقائق (سعر افتتاح ثاني شمعة M5 بعد الإغلاق)، والمتابعة على شموع M5 (دقة أعلى داخل الساعة)."""
import json, numpy as np, lab, strategies as S, sys
d1 = lab.load("/home/claude/data/csv/XAUMT5_H1.csv"); P = S.prep(d1, 3600)
d5 = lab.load("/home/claude/data/csv/XAUMT5_M5.csv"); a5 = lab.atr(d5)
out = {}
for fam, kw in (("break_retest", {}), ("supply_demand", {}), ("sweep", {})):
    for delay_bars in (0, 1, 3):          # 0 = أول شمعة M5 بعد الإغلاق، 1 = بعد 5 دقائق، 3 = بعد 15 دقيقة
        tr, busy_t = [], -1
        for i, side, sl in S.FAMILIES[fam](P):
            tc = int(d1["t"][i]) + 3600
            if tc <= busy_t: continue
            j = int(np.searchsorted(d5["t"], tc)) - 1 + delay_bars     # simulate يدخل بافتتاح j+1
            if j + 1 >= len(d5["t"]): continue
            cost = float(d1["sp"][i] + 0.27); risk = abs(d5["o"][j + 1] - sl)
            if risk <= 0 or cost / risk > 0.25: continue
            r = lab.simulate(d5, j, side, sl, cost, "thirds", a5, max_bars=24000)
            if r is None: continue
            tr.append(r[0]); busy_t = int(d5["t"][r[1]])
        out[f"{fam}|delay={delay_bars*5}m"] = lab.metrics(tr)
        print(fam, delay_bars * 5, "min", out[f"{fam}|delay={delay_bars*5}m"])
json.dump(out, open(sys.argv[1], "w"), indent=1)
