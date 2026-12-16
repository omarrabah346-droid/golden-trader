"""VEXORA v2 · التحليل: المحركات الثلاثة منفردة + المحفظة + التقييم + حالة السوق + walk-forward + Monte Carlo + تعدد التجارب + ML.
كل 2018–2026 بيانات تطوير. الأرقام «خارج العينة» هنا = walk-forward سنوي (الاختيار من السنوات السابقة فقط)."""
import sys, json, pickle, math, collections, numpy as np, datetime as dt
sys.path.insert(0, "/home/claude/golden-trader/tests/strategy/research")
import lab
P = pickle.load(open("/home/claude/data/v2_rows.pkl", "rb")); R = P["rows"]; ROB = P["rob"]
rng = np.random.default_rng(20261216)
MODES = ["thirds", "trail", "fixed2R"]; ENG = ["intraday", "trend", "precision"]
yr = lambda t: dt.datetime.fromtimestamp(t, dt.timezone.utc).year
ym = lambda t: dt.datetime.fromtimestamp(t, dt.timezone.utc).strftime("%Y-%m")
valid = {e: [r for r in R[e] if r.get("r_thirds") is not None] for e in ENG}

def run(rows, mode="thirds", thr=0, keep=None):
    """صفقة وحدة بنفس الوقت لكل نظام. rows مرتبة زمنياً."""
    out, busy = [], -1
    for r in sorted(rows, key=lambda r: (r["t"], r.get("pri", 0))):
        if r.get(f"r_{mode}") is None or r.get(f"x_{mode}") is None: continue
        if r["score"] < thr or (keep and not keep(r)): continue
        if r["t"] <= busy: continue
        out.append(dict(t=r["t"], r=r[f"r_{mode}"], x=r[f"x_{mode}"], e=r["engine"], reg=r["reg"], score=r["score"], side=r["side"])); busy = r[f"x_{mode}"]
    return out
def mc(rs):
    rs = np.asarray(rs)
    if len(rs) < 10: return None
    bm = np.array([rng.choice(rs, len(rs)).mean() for _ in range(3000)]); dds = []
    for _ in range(1500):
        e = np.cumsum(rng.permutation(rs)); dds.append(float(np.max(np.maximum.accumulate(np.r_[0, e]) - np.r_[0, e])))
    return dict(p_le0=round(float((bm <= 0).mean()), 4), ci95=[round(float(np.quantile(bm, .025)), 3), round(float(np.quantile(bm, .975)), 3)], dd95=round(float(np.quantile(dds, .95)), 1))
T0 = int(dt.datetime(2018, 3, 19, tzinfo=dt.timezone.utc).timestamp()); T1 = int(dt.datetime(2026, 12, 9, tzinfo=dt.timezone.utc).timestamp())
def freq(tr):
    ts = sorted(x["t"] for x in tr); days = (T1 - T0) / 86400
    mon = collections.Counter(ym(t) for t in ts); allm = sorted({ym(t) for t in range(T0, T1, 86400 * 27)})
    wk = {dt.datetime.fromtimestamp(t, dt.timezone.utc).strftime("%G-%V") for t in ts}
    gaps = np.diff([T0] + ts + [T1]) / 86400
    return dict(per_day=round(len(ts) / days, 3), per_week=round(7 * len(ts) / days, 2), per_month=round(30.44 * len(ts) / days, 2),
                months_zero=sum(1 for m in allm if mon.get(m, 0) == 0), months=len(allm), weeks_zero_share=round(1 - len(wk) / (days / 7), 2), longest_gap_days=round(float(gaps.max()), 1))
def summary(tr):
    rs = [x["r"] for x in tr]; m = lab.metrics(rs)
    m["wins"] = sum(1 for x in rs if x > 0); m["losses"] = sum(1 for x in rs if x < 0)
    years = collections.defaultdict(list); months = collections.defaultdict(list); regs = collections.defaultdict(list)
    for x in tr:
        years[yr(x["t"])].append(x["r"]); months[ym(x["t"])].append(x["r"]); regs[x["reg"]["trend"]].append(x["r"]); regs["vol_" + x["reg"]["vol"]].append(x["r"])
        regs["liq_" + x["reg"]["liq"]].append(x["r"]); regs["news" if x["reg"]["news"] else "no_news"].append(x["r"])
    return dict(m=m, mc=mc(rs), freq=freq(tr) if tr else None,
                years={y: (len(v), round(sum(v), 2), lab.metrics(v).get("pf")) for y, v in sorted(years.items())},
                months={k: (len(v), round(sum(v), 2)) for k, v in sorted(months.items())},
                regimes={k: (len(v), round(float(np.mean(v)), 3), lab.metrics(v).get("pf")) for k, v in sorted(regs.items())})
out = {}
# 1) كل محرك منفرد × إدارة (بدون تقييم)
for e in ENG:
    for md in MODES: out[f"{e}|{md}|thr0"] = summary(run(valid[e], md))
# 2) المحرك القديم للمقارنة: نفس محرك VEXORA على M5؟ غير متوفر بنفس النموذج — نستخدم نتائج المرحلة 3 بالتقرير.
# 3) المحفظة: المحركات الثلاثة، صفقة ذهب وحدة، أولوية Precision ثم Trend ثم Intraday بنفس الدقيقة
PRI = {"precision": 0, "trend": 1, "intraday": 2}
allc = [dict(r, pri=PRI[r["engine"]]) for e in ENG for r in valid[e]]
for md in MODES: out[f"portfolio|{md}|thr0"] = summary(run(allc, md))
# 4) عتبات التقييم (ثابتة) — للشفافية وتعدد التجارب
for e in ENG + ["portfolio"]:
    for thr in (50, 60, 70):
        rows = allc if e == "portfolio" else valid[e]; out[f"{e}|thirds|thr{thr}"] = summary(run(rows, "thirds", thr))
# 5) Walk-forward سنوي: لكل سنة نختار (الإدارة، العتبة) الأفضل من السنوات قبلها (معامل الربح، 30 صفقة على الأقل) ونطبقها
def wf(rows_fn, label):
    test_tr = []; picks = {}
    for Y in range(2020, 2027):
        best = None
        for md in MODES:
            for thr in (0, 50, 60, 70):
                tr = [x for x in run(rows_fn(), md, thr) if yr(x["t"]) < Y]
                if len(tr) < 30: continue
                pf = lab.metrics([x["r"] for x in tr]).get("pf") or 0
                if best is None or pf > best[0]: best = (pf, md, thr)
        if not best: continue
        picks[Y] = best[1:]; test_tr += [x for x in run(rows_fn(), best[1], best[2]) if yr(x["t"]) == Y]
    out[f"WF|{label}"] = dict(picks=picks, **summary(test_tr))
for e in ENG: wf(lambda e=e: valid[e], e)
wf(lambda: allc, "portfolio")
# 6) موجّه حالة السوق: لكل اتجاه سوق (صاعد/هابط/عرضي) نختار المحرك الأفضل من السنوات السابقة
def router():
    test_tr = []; picks = {}
    for Y in range(2020, 2027):
        choice = {}
        for reg in ("up", "down", "range"):
            best = None
            for e in ENG:
                tr = [x for x in run(valid[e], "thirds") if yr(x["t"]) < Y and x["reg"]["trend"] == reg]
                if len(tr) < 20: continue
                pf = lab.metrics([x["r"] for x in tr]).get("pf") or 0
                if best is None or pf > best[0]: best = (pf, e)
            choice[reg] = best[1] if best and best[0] > 1.0 else None
        picks[Y] = choice
        rows = [dict(r, pri=PRI[r["engine"]]) for e in ENG for r in valid[e] if choice.get(r["reg"]["trend"]) == e]
        test_tr += [x for x in run(rows, "thirds") if yr(x["t"]) == Y]
    out["WF|regime_router"] = dict(picks=picks, **summary(test_tr))
router()
# 7) أوزان التقييم: هل تميّز؟ مقارنة متوسط R حسب شرائح الدرجة + ارتباط كل مكوّن بالنتيجة (Spearman تقريبي)
def ranks(a): a = np.asarray(a, float); o = a.argsort(); r = np.empty(len(a)); r[o] = np.arange(len(a)); return r
weights = {}
for e in ENG:
    rs = np.array([r["r_thirds"] for r in valid[e]]); comp = {}
    for k in valid[e][0]["parts"]:
        v = np.array([r["parts"][k] for r in valid[e]]); comp[k] = round(float(np.corrcoef(ranks(v), ranks(rs))[0, 1]), 3) if v.std() > 0 else None
    sc = np.array([r["score"] for r in valid[e]]); bins = {}
    for lo, hi in ((0, 50), (50, 60), (60, 70), (70, 101)):
        sel = rs[(sc >= lo) & (sc < hi)]; bins[f"{lo}-{hi-1}"] = (len(sel), round(float(sel.mean()), 3) if len(sel) else None)
    weights[e] = dict(component_rank_corr=comp, score_rank_corr=round(float(np.corrcoef(ranks(sc), ranks(rs))[0, 1]), 3), by_score_bin=bins)
out["score_analysis"] = weights
# 8) المتانة: تكاليف ×2، تأخير، بروكرات
rob = {}
for (e, k), rows in ROB.items():
    v = [r for r in rows if r.get("r_thirds") is not None]
    rob[f"{e}|{k}"] = dict(m=lab.metrics([x["r"] for x in run(v, "thirds")]))
out["robustness"] = rob
# 9) تعدد التجارب: Reality Check على كل المتغيرات الثابتة (السلاسل اليومية)
names = [k for k in out if k.count("|") == 2 and isinstance(out[k], dict) and "m" in out[k]]
days = np.arange(T0 // 86400, T1 // 86400 + 1)
def daily(key):
    e, md, thr = key.split("|"); rows = allc if e == "portfolio" else valid[e]; s = np.zeros(len(days))
    for x in run(rows, md, int(thr[3:])):
        k = x["t"] // 86400 - days[0]
        if 0 <= k < len(s): s[k] += x["r"]
    return s
Mx = np.array([daily(k) for k in names]); mu = Mx.mean(1); sd = Mx.std(1, ddof=1) + 1e-12; n = Mx.shape[1]; stat = math.sqrt(n) * mu / sd
obs = stat.max(); Dm = Mx - mu[:, None]; cnt = 0
for _ in range(1000):
    idx = []; i = int(rng.integers(n))
    while len(idx) < n: idx.append(i); i = int(rng.integers(n)) if rng.random() < 0.2 else (i + 1) % n
    cnt += (math.sqrt(n) * Dm[:, idx].mean(1) / sd).max() >= obs
out["reality_check"] = dict(variants=len(names), best=names[int(stat.argmax())], best_stat=round(float(obs), 2), p=cnt / 1000)
json.dump(out, open("/home/claude/data/v2_results.json", "w"), ensure_ascii=False, indent=1, default=str)
def line(k):
    v = out[k]; m = v["m"]; f = v.get("freq") or {}
    return f"{k:28} n={m.get('n')} W/L={m.get('wins')}/{m.get('losses')} rate={m.get('rate')} pf={m.get('pf')} R={m.get('total')} exp={m.get('exp')} dd={m.get('maxDD')} run={m.get('maxLossRun')} p0={(v.get('mc') or {}).get('p_le0')} /mo={f.get('per_month')} gap={f.get('longest_gap_days')}"
for k in out:
    if isinstance(out[k], dict) and "m" in out[k] and not k.startswith(("intraday|thirds|thr", "trend|thirds|thr", "precision|thirds|thr", "portfolio|thirds|thr")) or k.endswith("thr0") or k.startswith("WF"):
        if isinstance(out[k], dict) and "m" in out[k]: print(line(k))
for k in ("intraday", "trend", "precision", "portfolio"):
    for thr in (50, 60, 70): print(line(f"{k}|thirds|thr{thr}"))
print(json.dumps(out["reality_check"])); print(json.dumps(out["score_analysis"], ensure_ascii=False))
print(json.dumps({k: v["m"].get("pf") for k, v in rob.items()}))
for k in out:
    if k.startswith("WF"): print(k, out[k]["picks"])
