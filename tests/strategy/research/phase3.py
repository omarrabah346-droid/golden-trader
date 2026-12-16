"""المرحلة 3 (حسب PROTOCOL_PHASE3_AR.md): ثلاث استراتيجيات ذهب H1 منفردة + مدمجة + توقيت دخول M15.
المدخلات: نتائج المحرك لكل الإشارات (year_bt VX_ALL=1 VX_QF_MARKET_ONLY=1) + بيانات H1/M15 لـ 2018–2026.
الاستعمال: python3 phase3.py E_all.json out.json"""
import sys, json, math, numpy as np, datetime as dt, collections
import lab, strategies as S

E_JSON, OUT = sys.argv[1], sys.argv[2]
H = lab.load("/home/claude/data/csv/XAUALL_H1.csv"); M = lab.load("/home/claude/data/csv/XAUALL_M15.csv")
P = S.prep(H, 3600); aM = lab.atr(M)
VAL_END = int(dt.datetime(2024, 1, 1, tzinfo=dt.timezone.utc).timestamp())   # 2018–2023 تحقق مستقل، 2024+ تطوير
cost_of = lambda sp: float(sp + 2 * 0.10 + 0.07)

# ---------- تصنيف السوق على D1 (شموع مكتملة) ----------
D, iD = lab.htf_map(H, 86400, 3600); D["e50"] = lab.ema(D["c"], 50); D["adx"] = lab.adx(D)
def regime(i):
    k = iD[i]
    if k < 60: return "na"
    if D["adx"][k] < 20: return "range"
    if D["c"][k] > D["e50"][k] and D["e50"][k] > D["e50"][k - 20]: return "bull"
    if D["c"][k] < D["e50"][k] and D["e50"][k] < D["e50"][k - 20]: return "bear"
    return "range"
tidx = {int(t): i for i, t in enumerate(H["t"])}

# ---------- المرشحين ----------
def cand_py(name, sigs):
    out = []
    for i, side, sl in sigs:
        if i + 1 >= len(H["o"]): continue
        cost = cost_of(H["sp"][i]); risk = abs(H["c"][i] - sl)
        if risk <= 0 or cost / risk > 0.25: continue
        r = lab.simulate(H, i, side, sl, cost)
        if r is None: continue
        out.append(dict(s=name, t=int(H["t"][i]), side=side, sl=float(sl), r=r[0], x=int(H["t"][r[1]]), i=i, reg=regime(i)))
    return out
C = {"S": cand_py("S", S.supply_demand(P)), "B": cand_py("B", S.break_retest(P))}
E = json.load(open(E_JSON))["trades"]
C["E"] = [dict(s="E", t=int(x["t"]), side=1 if x["side"] == "buy" else -1, sl=x["sl"], r=x["r"], x=int(x["exitT"]), i=tidx.get(int(x["t"])), reg=regime(tidx[int(x["t"])]) if int(x["t"]) in tidx else "na")
          for x in E if x["r"] is not None and x.get("exitT")]

# ---------- محرك واحد أو مدمج: صفقة ذهب وحدة بنفس الوقت ----------
PRI = {"E": 0, "S": 1, "B": 2}
def portfolio(names, cands=C):
    allc = sorted((c for n in names for c in cands[n]), key=lambda c: (c["t"], PRI[c["s"]]))
    taken, busy, cur = [], -1, None; agree = conflict = 0
    for c in allc:
        if c["t"] <= busy:
            if cur is not None and c["s"] != cur["s"]:
                if c["side"] == cur["side"]: agree += 1
                else: conflict += 1
            continue
        taken.append(c); busy = c["x"]; cur = c
    return taken, dict(agree_skipped=agree, conflict_skipped=conflict)

# ---------- توقيت الدخول على M15 ----------
mpos = {int(t): j for j, t in enumerate(M["t"])}
def m15_timing(cands):
    out = []
    for c in cands:
        tc = c["t"] + 3600; j0 = int(np.searchsorted(M["t"], tc))
        hit = None
        for k in range(4):
            j = j0 + k
            if j < 1 or j + 1 >= len(M["t"]) or M["t"][j] >= tc + 3600: break
            if c["side"] > 0 and M["c"][j] > M["o"][j] and M["c"][j] > M["h"][j - 1]: hit = j; break
            if c["side"] < 0 and M["c"][j] < M["o"][j] and M["c"][j] < M["l"][j - 1]: hit = j; break
        if hit is None: continue
        cost = cost_of(M["sp"][hit]); risk = abs(M["c"][hit] - c["sl"])
        if risk <= 0 or cost / risk > 0.25: continue
        r = lab.simulate(M, hit, c["side"], c["sl"], cost, max_bars=8000)
        if r is None: continue
        out.append(dict(c, r=r[0], x=int(M["t"][r[1]]), t=c["t"]))
    return out
CM = {k + "15": m15_timing(v) for k, v in C.items()}

# ---------- مقاييس ----------
rng = np.random.default_rng(20261215)
def mc_p(rs):
    rs = np.asarray(rs)
    if len(rs) < 5: return None
    bm = np.array([rng.choice(rs, len(rs)).mean() for _ in range(4000)])
    dds = []
    for _ in range(1500):
        e = np.cumsum(rng.permutation(rs)); dds.append(float(np.max(np.maximum.accumulate(np.r_[0, e]) - np.r_[0, e])))
    return dict(p_le0=round(float((bm <= 0).mean()), 4), ci95=[round(float(np.quantile(bm, .025)), 3), round(float(np.quantile(bm, .975)), 3)], dd95=round(float(np.quantile(dds, .95)), 1))
ym = lambda t: dt.datetime.fromtimestamp(t, dt.timezone.utc).strftime("%Y-%m")
def freq(tr, a, b):
    ts = sorted(c["t"] for c in tr if a <= c["t"] < b)
    days = (b - a) / 86400; weeks = days / 7
    months = collections.Counter(ym(t) for t in ts)
    allm = sorted({ym(t) for t in range(a, b, 86400 * 28)} | set(months))
    gaps = np.diff([a] + ts + [b]) / 86400 if ts else [days]
    wk = collections.Counter(dt.datetime.fromtimestamp(t, dt.timezone.utc).strftime("%G-%V") for t in ts)
    return dict(n=len(ts), per_day=round(len(ts) / days, 2), per_week=round(len(ts) / weeks, 2), per_month=round(len(ts) / (days / 30.44), 2),
                months_zero=sum(1 for m in allm if months.get(m, 0) == 0), months=len(allm), max_per_month=max(months.values()) if months else 0,
                weeks_zero_share=round(1 - len(wk) / weeks, 2), longest_gap_days=round(float(max(gaps)), 1))
def block(tr, a, b):
    rs = [c["r"] for c in tr if a <= c["t"] < b]; m = lab.metrics(rs)
    yrs = collections.defaultdict(list)
    for c in tr:
        if a <= c["t"] < b: yrs[ym(c["t"])[:4]].append(c["r"])
    reg = collections.defaultdict(list)
    for c in tr:
        if a <= c["t"] < b: reg[c["reg"]].append(c["r"])
    return dict(m=m, mc=mc_p(rs), years={y: (len(v), round(sum(v), 1), lab.metrics(v).get("pf")) for y, v in sorted(yrs.items())},
                regimes={k: (len(v), round(float(np.mean(v)), 3), lab.metrics(v).get("pf")) for k, v in reg.items()}, freq=freq(tr, a, b))
T0 = int(H["t"][0]); TEND = int(H["t"][-1]) + 3600
systems = {"E": portfolio(["E"]), "S": portfolio(["S"]), "B": portfolio(["B"]), "E+S+B": portfolio(["E", "S", "B"])}
CMall = {**C, **CM}
systems_m15 = {k + "15": portfolio([k + "15"], CMall) for k in ("E", "S", "B")}
systems_m15["E+S+B15"] = portfolio(["E15", "S15", "B15"], CMall)
res = {}
for name, (tr, st) in {**systems, **systems_m15}.items():
    res[name] = dict(dev_2024_2026=block(tr, VAL_END, TEND), validation_2018_2023=block(tr, T0, VAL_END), merge=st,
                     monthly={m: (len(v), round(sum(v), 2)) for m, v in sorted(collections.defaultdict(list, {}).items())})
    mon = collections.defaultdict(list)
    for c in tr: mon[ym(c["t"])].append(c["r"])
    res[name]["monthly"] = {m: (len(v), round(sum(v), 2)) for m, v in sorted(mon.items())}
# ---------- ترابط الخسائر (كل استراتيجية منفردة) ----------
days = np.arange(T0 // 86400, TEND // 86400 + 1)
def daily(tr):
    s = np.zeros(len(days))
    for c in tr: s[c["t"] // 86400 - days[0]] += c["r"]
    return s
DY = {k: daily(systems[k][0]) for k in ("E", "S", "B")}
corr = {}
for a, b in (("E", "S"), ("E", "B"), ("S", "B")):
    x, y = DY[a], DY[b]; both = (x != 0) & (y != 0)
    la, lb = x < 0, y < 0
    corr[f"{a}-{b}"] = dict(daily_corr=round(float(np.corrcoef(x, y)[0, 1]), 3), days_both_trading=int(both.sum()),
                            p_loss_b_given_loss_a_same_day=round(float((la & lb).sum() / max(1, (la & (y != 0)).sum())), 3),
                            p_loss_b_any_day_traded=round(float((lb).sum() / max(1, (y != 0).sum())), 3))
# تداخل الإشارات: نفس الشمعة أو خلال صفقة مفتوحة للثانية
over = {}
for a, b in (("E", "S"), ("E", "B"), ("S", "B")):
    sb = {(c["t"], c["side"]) for c in C[b]}; sbo = {(c["t"], -c["side"]) for c in C[b]}
    over[f"{a}-{b}"] = dict(same_bar_same_side=sum((c["t"], c["side"]) in sb for c in C[a]), same_bar_opposite=sum((c["t"], c["side"]) in sbo for c in C[a]), a_total=len(C[a]))
res["loss_correlation"] = corr; res["signal_overlap"] = over
res["candidates"] = {k: len(v) for k, v in {**C, **CM}.items()}
json.dump(res, open(OUT, "w"), indent=1, ensure_ascii=False)
for k in list(systems) + list(systems_m15):
    for per in ("dev_2024_2026", "validation_2018_2023"):
        b = res[k][per]; m = b["m"]
        print(f"{k:8} {per:22} n={m.get('n')} rate={m.get('rate')} exp={m.get('exp')} pf={m.get('pf')} R={m.get('total')} dd={m.get('maxDD')} run={m.get('maxLossRun')} mc={b['mc']} perMonth={b['freq']['per_month']} gap={b['freq']['longest_gap_days']}d")
print(json.dumps(corr)); print(json.dumps(over)); print({k: res[k]["merge"] for k in ("E+S+B", "E+S+B15")})
