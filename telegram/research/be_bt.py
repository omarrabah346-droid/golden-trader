"""VEXORA · اختبار التأمين المبكر (Smart Breakeven) تاريخياً — نفس إشارات المحرك (M15 و H1، أوامر سوق)، نموذج تنفيذ V2 على M1
(Bid/Ask، سبريد حد أدنى 0.10، انزلاق 0.10 لكل جهة، عمولة 0.07، الوقف أولاً بنفس الدقيقة، فجوة = سعر الافتتاح).
الإدارة الأساسية بكل المتغيرات: ثلث عند كل هدف (TP1/2/3 من المحرك) والوقف للدخول بعد TP1 (التقليدي).
المتغيرات: + تأمين مبكر عند 0.20/0.30/0.40/0.50R أو ديناميكي 0.5×ATR (محصور 0.2–0.6R).
واقعية التنبيه: يكتشف المراقب اللمس بدقة دقيقة، والمشترك يحرّك الوقف بعد «delay» دقيقة. إذا السعر رجع للدخول أو أسوأ قبلها = التنبيه ما ينرسل (متأخر) والوقف يبقى الأصلي.
عند ضرب وقف التأمين: الخروج على الدخول (Bid للشراء/Ask للبيع) − انزلاق − عمولة = خسارة صغيرة حقيقية، مو صفر."""
import sys, json, numpy as np, numba, datetime as dt, collections
sys.path.insert(0, "/home/claude/rlib")   # lab.py من فرع التحقيق (للأدوات الإحصائية فقط)
import lab
SLIP, COMM, FLOOR = 0.10, 0.07, 0.10
@numba.njit(cache=True)
def sim(t, o, h, l, sp, j0, d, sl, tp1, tp2, tp3, trig, delay, slip, comm, floor, cm, max_j):
    """يرجّع r, exit_j, be_alert(0/1), be_exit(0/1), best, late(0/1)"""
    n = len(t); s0 = max(sp[j0] * cm, floor * cm)
    entry = (o[j0] + s0 + slip * cm) if d > 0 else (o[j0] - slip * cm)
    risk = abs(entry - sl)
    if risk <= 0 or d * (entry - sl) <= 0: return -1.0, j0, 0, 0, 0, 0
    tps = np.array([tp1, tp2, tp3]); rem = 1.0; real = 0.0; best = 0; stop = sl
    trig_j = -1; alert = 0; late = 0; be_set = 0
    j = j0; first = True
    while j < n and j < max_j:
        s = max(sp[j] * cm, floor * cm)
        lo = l[j] if d > 0 else l[j] + s; hi = h[j] if d > 0 else h[j] + s; op = o[j] if d > 0 else o[j] + s
        # تفعيل التأمين المبكر عند بداية هذي الدقيقة إذا حان وقته
        if trig_j >= 0 and alert == 0 and late == 0 and j >= trig_j + delay:
            if (d > 0 and op <= entry) or (d < 0 and op >= entry): late = 1
            else:
                alert = 1
                if d * (entry - stop) > 0: stop = entry; be_set = 1
        hit = (lo <= stop) if d > 0 else (hi >= stop)
        if hit:
            gap = (op < stop) if d > 0 else (op > stop)
            px = (op if (gap and not first) else stop) - d * slip * cm
            real += rem * d * (px - entry) / risk - comm * cm / risk
            is_be = 1 if (stop == entry and best == 0 and be_set == 1) else 0
            return real, j, alert, is_be, best, late
        while best < 3 and ((hi >= tps[best]) if d > 0 else (lo <= tps[best])):
            real += (1.0 / 3.0) * d * (tps[best] - entry) / risk; rem -= 1.0 / 3.0; best += 1
            if d * (entry - stop) > 0: stop = entry
        if rem <= 1e-9:
            return real - comm * cm / risk, j, alert, 0, best, late
        if trig > 0 and trig_j < 0 and best == 0:
            fav = (hi - entry) if d > 0 else (entry - lo)
            if fav >= trig: trig_j = j
        first = False; j += 1
    return 99.0, j - 1, alert, 0, best, late
def load_m1(p):
    a = np.load(p); return a[:, 0].astype(np.int64), a[:, 1].copy(), a[:, 2].copy(), a[:, 3].copy(), a[:, 5].copy()
def cands(path, tfsec):
    return [dict(t=int(x["t"]) + tfsec, side=1 if x["side"] == "buy" else -1, sl=float(x["sl"]), tps=[float(v) for v in x["tps"]]) for x in json.load(open(path))["trades"]]
def atr_at(csv, tfsec):
    d = lab.load(csv); a = lab.atr(d); return d["t"] + tfsec, a
VARIANTS = [("classic", None), ("be0.20R", 0.20), ("be0.30R", 0.30), ("be0.40R", 0.40), ("be0.50R", 0.50), ("atr0.5", "atr")]
def run_all(M, C, ATR, delay=2, cm=1.0):
    t, o, h, l, sp = M; out = {}
    for name, k in VARIANTS:
        res = []
        for c in C:
            j0 = int(np.searchsorted(t, c["t"]))
            if j0 >= len(t) or c["t"] < t[0] or t[j0] - c["t"] > 4 * 86400: continue
            d = c["side"]; s0 = max(sp[j0] * cm, FLOOR * cm); entry = (o[j0] + s0 + SLIP * cm) if d > 0 else (o[j0] - SLIP * cm); risk = abs(entry - c["sl"])
            full = s0 + 2 * SLIP * cm + COMM * cm; ia = int(np.searchsorted(ATR[0], c["t"], side="right") - 1); atr = float(ATR[1][ia])
            if risk <= 0 or d * (entry - c["sl"]) <= 0 or risk < max(0.3 * atr, 4 * full): continue      # نفس حارس V2
            trig = 0.0 if k is None else (min(0.6, max(0.2, 0.5 * atr / risk)) * risk if k == "atr" else k * risk)
            r, jx, al, be, best, late = sim(t, o, h, l, sp, j0, d, c["sl"], c["tps"][0], c["tps"][1], c["tps"][2], trig, delay, SLIP, COMM, FLOOR, cm, j0 + 60 * 24 * 90)
            if r == 99.0: continue
            res.append(dict(t=c["t"], x=int(t[jx]), r=float(r), alert=al, be=be, best=best, late=late))
        out[name] = res
    return out
def one_at_a_time(rs):
    o, busy = [], -1
    for x in sorted(rs, key=lambda x: x["t"]):
        if x["t"] <= busy: continue
        o.append(x); busy = x["x"]
    return o
def stats(rs):
    r = [x["r"] for x in rs]; m = lab.metrics(r); eq = np.cumsum(r) if r else np.zeros(1)
    m["maxdd"] = round(float(np.max(np.maximum.accumulate(np.r_[0, eq]) - np.r_[0, eq])), 2)
    m["be_exits"] = sum(x["be"] for x in rs); m["alerts"] = sum(x["alert"] for x in rs); m["late_skipped"] = sum(x["late"] for x in rs); return m
def pairwise(base, var):
    """لكل إشارة (بدون قيد صفقة وحدة): خسائر منعها التأمين وأرباح فقدناها بسببه."""
    B = {x["t"]: x for x in base}; saved = lost = 0.0; n_saved = n_lost = 0
    for x in var:
        b = B.get(x["t"])
        if not b or abs(b["r"] - x["r"]) < 1e-9: continue
        if x["r"] > b["r"]: saved += x["r"] - b["r"]; n_saved += 1
        else: lost += b["r"] - x["r"]; n_lost += 1
    return dict(losses_prevented_R=round(saved, 2), n_prevented=n_saved, profits_lost_R=round(lost, 2), n_lost=n_lost, net_effect_R=round(saved - lost, 2))
if __name__ == "__main__":
    D = "/home/claude/data/"; OUT = {}
    ENG = {"M15": (D + "E15m_all.json", 900, D + "csv/XAUALL_M15.csv"), "H1": (D + "E_all.json", 3600, D + "csv/XAUALL_H1.csv")}
    MK = {b: load_m1(D + f"m1_{b}.npy") for b in ("INF", "PRI", "VT")}
    for tf, (p, sec, csv) in ENG.items():
        C = cands(p, sec); ATR = atr_at(csv, sec); OUT[tf] = {}
        for label, M, delay, cm in [("INF_d2", MK["INF"], 2, 1.0), ("INF_d1", MK["INF"], 1, 1.0), ("INF_d5", MK["INF"], 5, 1.0), ("INF_cost2", MK["INF"], 2, 2.0), ("PRI_d2", MK["PRI"], 2, 1.0), ("VT_d2", MK["VT"], 2, 1.0)]:
            R = run_all(M, C, ATR, delay, cm); res = {}
            for name in R:
                s1 = stats(one_at_a_time(R[name])); sa = stats(R[name])
                yrs = collections.defaultdict(list)
                for x in one_at_a_time(R[name]): yrs[dt.datetime.fromtimestamp(x["t"], dt.timezone.utc).year].append(x["r"])
                res[name] = dict(portfolio=s1, all_signals=sa, pair=pairwise(R["classic"], R[name]) if name != "classic" else None, years={y: round(sum(v), 2) for y, v in sorted(yrs.items())})
            OUT[tf][label] = res
            print(tf, label, {k: (v["portfolio"]["n"], v["portfolio"]["pf"], v["portfolio"]["total"], v["portfolio"]["maxdd"]) for k, v in res.items()}, file=sys.stderr, flush=True)
    json.dump(OUT, open(D + "be_results.json", "w"), indent=1, default=float)
