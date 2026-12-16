"""فحوص المتانة للذهب (بعد الاختيار، ما تغيّر الاختيار): بيانات بروكرات ثانية، تكاليف مضاعفة، كل سنة بروحها، ومعاملات مجاورة."""
import sys, json, datetime as dt, numpy as np
import lab, strategies as S
def run(d, P, sigs, fam, flt, mg, mult=1.0, slip=0.10, comm=0.07):
    tr, busy = [], -1
    for i, side, sl in sigs:
        if i <= busy: continue
        if flt != "none" and not S.in_session(d["t"][i], P["sec"]): continue
        cost = float((d["sp"][i] + 2 * slip + comm) * mult)
        risk = abs(d["c"][i] - sl) if i + 1 < len(d["o"]) else 0   # قرار الفلتر بسعر الإغلاق المعروف لحظة القرار (تصحيح بعد التدقيق)
        if risk <= 0 or cost / risk > 0.25 * mult: continue
        r = lab.simulate(d, i, side, sl, cost, mg, P["atr"])
        if r is None: continue
        tr.append((int(d["t"][i]), side, r[0])); busy = r[1]
    return tr
Y = lambda y: int(dt.datetime(y, 1, 1, tzinfo=dt.timezone.utc).timestamp())
def summ(tr):
    m = lab.metrics([x[2] for x in tr]); per = {str(y): lab.metrics([x[2] for x in tr if Y(y) <= x[0] < Y(y + 1)]) for y in (2024, 2025, 2026)}
    return dict(all={k: m.get(k) for k in ("n", "rate", "exp", "pf", "maxDD", "t")}, years={y: (v.get("n"), v.get("exp"), v.get("pf")) for y, v in per.items()})
CFG = [("supply_demand", "none", "trail"), ("break_retest", "none", "thirds"), ("supply_demand", "none", "thirds"), ("sweep", "none", "trail")]
out = {}
for src in ("XAUMT5", "XAUPRIMA", "XAUVT"):
    d = lab.load(f"/home/claude/data/csv/{src}_H1.csv"); P = S.prep(d, 3600)
    for fam, flt, mg in CFG:
        sigs = S.FAMILIES[fam](P)
        for mult in ((1.0, 2.0, 3.0) if src == "XAUMT5" else (1.0,)):
            out[f"{src}|{fam}|{mg}|cost×{mult}"] = summ(run(d, P, sigs, fam, flt, mg, mult))
    if src == "XAUMT5":
        for life in (50, 150): out[f"{src}|supply_demand(life={life})|trail"] = summ(run(d, P, S.supply_demand(P, life=life), "supply_demand", "none", "trail"))
        for N, w in ((15, 10), (30, 10), (20, 5), (20, 15)): out[f"{src}|break_retest(N={N},within={w})|thirds"] = summ(run(d, P, S.break_retest(P, N=N, within=w), "break_retest", "none", "thirds"))
        for N in (10, 30): out[f"{src}|sweep(N={N})|trail"] = summ(run(d, P, S.sweep(P, N=N), "sweep", "none", "trail"))
json.dump(out, open(sys.argv[1], "w"), indent=1)
for k, v in out.items(): print(k, v["all"], v["years"])
