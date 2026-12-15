"""المرحلة 2: تشغيل كل المرشحات على سوق وحد. الاختيار من فترة التطوير بس؛ فترة 2026 محجوزة ما تنقرا إلا للمرشح المختار.
الاستعمال: python3 run.py XAU|BTC out.json"""
import sys, json, itertools, numpy as np, datetime as dt
import lab, strategies as S
MKT, OUT = sys.argv[1], sys.argv[2]
FILES = {"XAU": "/home/claude/data/csv/XAUMT5_{}.csv", "BTC": "/home/claude/data/csv/BTC_{}.csv"}
TFS = {"M15": 900, "H1": 3600}
HOLD = int(dt.datetime(2026, 1, 1, tzinfo=dt.timezone.utc).timestamp())
DEV0 = int(dt.datetime(2024 if MKT == "XAU" else 2025, 1, 1, tzinfo=dt.timezone.utc).timestamp())
FILTERS = ["none", "session", "session+regime", "session+regime+news"]
MGMT = ["thirds", "trail"]
C = lab.COST[MKT]
res = {}
for tf, sec in TFS.items():
    d = lab.load(FILES[MKT].format(tf)); P = S.prep(d, sec)
    for fam, fn in S.FAMILIES.items():
        sigs = fn(P)
        for flt, mg in itertools.product(FILTERS, MGMT):
            trades, busy = [], -1
            for i, side, sl in sigs:
                if i <= busy or d["t"][i] < DEV0: continue
                tc = int(d["t"][i]) + sec
                if flt != "none" and not S.in_session(d["t"][i], sec): continue
                if "regime" in flt:
                    ad = P["adx"][i]
                    if (fam in S.TREND_FAMS and ad < 20) or (fam not in S.TREND_FAMS and ad >= 25): continue
                    if not (0.2 <= P["atr_pct"][i] <= 0.9): continue
                if "news" in flt and S.near_news(tc): continue
                sp = d["sp"][i] if (d["sp"] is not None and C["spread"] is None) else C["spread"]
                cost = float(sp + 2 * C["slip"] + C["comm"])
                risk = abs(d["c"][i] - sl) if i + 1 < len(d["o"]) else 0   # قرار الفلتر بسعر الإغلاق المعروف لحظة القرار (تصحيح بعد التدقيق)
                if risk <= 0 or cost / risk > 0.25: continue          # نفس فلتر المحرك: التكلفة أكبر من ربع الوقف = رفض
                r = lab.simulate(d, i, side, sl, cost, mg, P["atr"])
                if r is None: continue
                trades.append((int(d["t"][i]), side, r[0], round(cost / risk, 4))); busy = r[1]
            res[f"{tf}|{fam}|{flt}|{mg}"] = trades
        print(tf, fam, len(sigs), "signals", file=sys.stderr)
json.dump(dict(market=MKT, hold=HOLD, dev0=DEV0, trades=res), open(OUT, "w"))
