"""تقييم المرحلة 2 بالبروتوكول المسجّل:
1) الاختيار من فترة التطوير بس (الذهب 2024–2025، البيتكوين 2025): شرط 50 صفقة على الأقل، والترتيب بـ t للمتوسط.
2) تصحيح تعدد التجارب: Holm على قيم p، و White Reality Check (Bootstrap ثابت للسلاسل اليومية، 2000 مرة) لأفضل مرشح.
3) Walk-forward للإجراء نفسه (نختار من الماضي ونقيس على اللي بعده).
4) فترة 2026 المحجوزة: تنفتح بس للمرشح المختار (وأفضل 5 للشفافية). Monte Carlo: Bootstrap للمتوسط + خلط الترتيب للتراجع."""
import sys, json, math, numpy as np, datetime as dt
from lab import metrics
R = json.load(open(sys.argv[1])); HOLD, DEV0, mkt = R["hold"], R["dev0"], R["market"]; T = R["trades"]
rng = np.random.default_rng(20261215)
ts = lambda y, m: int(dt.datetime(y, m, 1, tzinfo=dt.timezone.utc).timestamp())
def part(tr, a, b): return [x[2] for x in tr if a <= x[0] < b]
def pval(rs):
    rs = np.asarray(rs); n = len(rs)
    if n < 3 or rs.std(ddof=1) == 0: return 1.0
    t = rs.mean() / (rs.std(ddof=1) / math.sqrt(n)); return 0.5 * math.erfc(t / math.sqrt(2))   # أحادي الطرف، تقريب طبيعي
dev = {k: part(v, DEV0, HOLD) for k, v in T.items()}
cand = {k: v for k, v in dev.items() if len(v) >= 50}
rank = sorted(cand, key=lambda k: -(metrics(cand[k])["t"] or -9))
K = len(T)
# Holm
ps = sorted((pval(cand[k]), k) for k in cand); holm = {}
for j, (p, k) in enumerate(ps): holm[k] = min(1.0, max(p * (len(ps) - j), holm.get(ps[j - 1][1], 0) if j else 0))
# Reality Check: سلاسل يومية لكل مرشح بفترة التطوير
days = np.arange(DEV0 // 86400, HOLD // 86400)
def daily(tr):
    s = np.zeros(len(days))
    for t, _, r, _ in tr:
        if DEV0 <= t < HOLD: s[t // 86400 - days[0]] += r
    return s
M = np.array([daily(T[k]) for k in cand]); names = list(cand)
mu = M.mean(1); sd = M.std(1, ddof=1) + 1e-12; stat = math.sqrt(M.shape[1]) * mu / sd
obs = stat.max(); Dm = M - mu[:, None]; n = M.shape[1]; cnt = 0; B = 2000
for _ in range(B):
    idx = []; i = rng.integers(n)
    while len(idx) < n:
        idx.append(i); i = rng.integers(n) if rng.random() < 1 / 5 else (i + 1) % n
    bs = Dm[:, idx]; bstat = math.sqrt(n) * bs.mean(1) / sd
    cnt += bstat.max() >= obs
rc_p = cnt / B
best = rank[0]
# Walk-forward للإجراء
if mkt == "XAU": wins = [((ts(2024, 1), ts(2025, 1)), (ts(2025, 1), ts(2025, 7))), ((ts(2024, 7), ts(2025, 7)), (ts(2025, 7), HOLD))]
else: wins = [((ts(2025, 1), ts(2025, 7)), (ts(2025, 7), HOLD))]
wf = []
for (a, b), (c, e) in wins:
    pool = {k: part(v, a, b) for k, v in T.items()}; pool = {k: v for k, v in pool.items() if len(v) >= 25}
    pick = max(pool, key=lambda k: metrics(pool[k])["t"] or -9)
    wf.append(dict(train=[dt.datetime.utcfromtimestamp(a).date().isoformat(), dt.datetime.utcfromtimestamp(b).date().isoformat()], pick=pick, train_m=metrics(pool[pick]), test_m=metrics(part(T[pick], c, e))))
wf_all = sum((part(T[w["pick"]], *((c, e))) for w, (_, (c, e)) in zip(wf, wins)), [])
# المحجوزة
def mc(rs):
    rs = np.asarray(rs)
    if len(rs) < 5: return None
    bm = np.array([rng.choice(rs, len(rs)).mean() for _ in range(5000)])
    dds = []
    for _ in range(2000):
        e = np.cumsum(rng.permutation(rs)); dds.append(float(np.max(np.maximum.accumulate(np.r_[0, e]) - np.r_[0, e])))
    return dict(p_mean_le0=round(float((bm <= 0).mean()), 3), ci95=[round(float(np.quantile(bm, .025)), 3), round(float(np.quantile(bm, .975)), 3)], dd95=round(float(np.quantile(dds, .95)), 1))
hold = {k: part(T[k], HOLD, 10**12) for k in rank[:5]}
out = dict(market=mkt, configs_tested=K, eligible=len(cand),
  top10_dev=[dict(cfg=k, dev=metrics(cand[k]), holm_p=round(holm[k], 4)) for k in rank[:10]],
  reality_check=dict(best=best, best_stat=round(float(obs), 2), p=rc_p),
  walk_forward=wf, walk_forward_combined=metrics(wf_all),
  holdout_2026=dict(selected=best, metrics=metrics(hold[best]), monte_carlo=mc(hold[best]), top5=[dict(cfg=k, m=metrics(hold[k])) for k in rank[:5]]),
  by_family_dev={f: metrics(sum((dev[k] for k in dev if k.split("|")[1] == f), [])) for f in sorted({k.split("|")[1] for k in dev})})
json.dump(out, open(sys.argv[2], "w"), indent=1, ensure_ascii=False)
print(json.dumps({k: out[k] for k in ["configs_tested", "eligible", "reality_check", "walk_forward_combined"]}, ensure_ascii=False))
for x in out["top10_dev"][:5]: print(x["cfg"], x["dev"], "holm", x["holm_p"])
print("HOLDOUT", out["holdout_2026"]["selected"], out["holdout_2026"]["metrics"], out["holdout_2026"]["monte_carlo"])
for x in out["holdout_2026"]["top5"]: print("  ", x["cfg"], x["m"])
print("WF", [(w["pick"], w["test_m"].get("n"), w["test_m"].get("total"), w["test_m"].get("pf")) for w in wf])
print("FAM", {f: (m.get("n"), m.get("exp"), m.get("pf")) for f, m in out["by_family_dev"].items()})
