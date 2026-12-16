"""المرشحات العشرة: كل دالة ترجّع قائمة (i, side, sl) تتقرر عند إغلاق الشمعة i بس، بدون أي نظر للمستقبل.
المعاملات ثابتة ومسجّلة هنا قبل التشغيل، وما تنضبط على النتائج."""
import numpy as np, datetime as dt
from lab import ema, atr, adx, htf_map, fractals

def prep(d, base_sec):
    P = dict(d=d, sec=base_sec, atr=atr(d), adx=adx(d), e20=ema(d["c"], 20), e50=ema(d["c"], 50))
    H4, i4 = htf_map(d, 14400, base_sec); H4["e50"] = ema(H4["c"], 50)
    H1, i1 = htf_map(d, 3600, base_sec); H1["e20"] = ema(H1["c"], 20)
    P.update(H4=H4, i4=i4, H1=H1, i1=i1)
    P["fh"], P["fl"] = fractals(d, 3)
    a = P["atr"]; P["atr_pct"] = np.array([np.mean(a[max(0, i - 500):i + 1] <= a[i]) for i in range(len(a))])
    return P

def h4_trend(P, i):
    k = P["i4"][i]
    if k < 51: return 0
    H = P["H4"]; return 1 if H["c"][k] > H["e50"][k] and H["e50"][k] > H["e50"][k - 3] else -1 if H["c"][k] < H["e50"][k] and H["e50"][k] < H["e50"][k - 3] else 0

# 1) اصطياد السيولة: الشمعة تكسر أدنى/أعلى 20 شمعة بذيل وتسكر راجعة داخل المدى → عكس الاتجاه
def sweep(P, N=20):
    d, a = P["d"], P["atr"]; o, h, l, c = d["o"], d["h"], d["l"], d["c"]; out = []
    for i in range(N + 1, len(c) - 1):
        lo, hi = l[i - N:i].min(), h[i - N:i].max()
        if l[i] < lo and c[i] > lo and c[i] > o[i]: out.append((i, 1, l[i] - 0.25 * a[i]))
        elif h[i] > hi and c[i] < hi and c[i] < o[i]: out.append((i, -1, h[i] + 0.25 * a[i]))
    return out

# 2) العرض والطلب: قاعدة (شمعة) قبل اندفاع قوي (> 2×ATR وجسم > 60%) = منطقة. أول رجوع للمنطقة مع رفض → دخول
def supply_demand(P, life=100):
    d, a = P["d"], P["atr"]; o, h, l, c = d["o"], d["h"], d["l"], d["c"]; out = []; zones = []
    for i in range(3, len(c) - 1):
        k = i - 1                                          # الاندفاع مكتمل عند i-1 (القاعدة k-1)، نسجّل المنطقة بس بعد اكتماله
        rng = h[k] - l[k]
        if rng > 2 * a[k - 1] and abs(c[k] - o[k]) > 0.6 * rng:
            zones.append([1 if c[k] > o[k] else -1, l[k - 1], h[k - 1], i, False])
        for z in zones:
            sd, zl, zh, born, used = z
            if used or i - born > life or i - born < 3: continue
            if sd > 0 and l[i] <= zh and c[i] > zh and c[i] > o[i]: out.append((i, 1, zl - 0.25 * a[i])); z[4] = True
            elif sd < 0 and h[i] >= zl and c[i] < zl and c[i] < o[i]: out.append((i, -1, zh + 0.25 * a[i])); z[4] = True
        zones = [z for z in zones if not z[4] and i - z[3] <= life]
    return out

# 3) هيكل السوق: BOS (استمرار) و CHoCH (انعكاس) على قمم/قيعان مؤكدة
def structure(P, mode="bos"):
    d, a = P["d"], P["atr"]; c = d["c"]; fh, fl = P["fh"], P["fl"]; out = []
    hs, ls = [], []
    for i in range(10, len(c) - 1):
        if not np.isnan(fh[i]) and (not hs or hs[-1] != fh[i]): hs.append(fh[i])
        if not np.isnan(fl[i]) and (not ls or ls[-1] != fl[i]): ls.append(fl[i])
        if len(hs) < 2 or len(ls) < 2: continue
        up = hs[-1] > hs[-2] and ls[-1] > ls[-2]; dn = hs[-1] < hs[-2] and ls[-1] < ls[-2]
        brk_up = c[i] > hs[-1] and c[i - 1] <= hs[-1]; brk_dn = c[i] < ls[-1] and c[i - 1] >= ls[-1]
        if mode == "bos":
            if up and brk_up: out.append((i, 1, ls[-1]))
            elif dn and brk_dn: out.append((i, -1, hs[-1]))
        else:
            if dn and brk_up: out.append((i, 1, ls[-1]))
            elif up and brk_dn: out.append((i, -1, hs[-1]))
    return [(i, s, sl) for i, s, sl in out if 0.3 * a[i] < abs(c[i] - sl) < 3 * a[i]]

# 4) فجوة القيمة العادلة FVG (+ شمعة الاندفاع كـ Order Block): رجوع للفجوة وإغلاق باتجاهها
def fvg(P, life=60):
    d, a = P["d"], P["atr"]; o, h, l, c = d["o"], d["h"], d["l"], d["c"]; out = []; gaps = []
    for i in range(3, len(c) - 1):
        k = i - 1
        if l[k] > h[k - 2] and (h[k - 1] - l[k - 1]) > 1.5 * a[k - 1]: gaps.append([1, h[k - 2], l[k], l[k - 1], i, False])
        if h[k] < l[k - 2] and (h[k - 1] - l[k - 1]) > 1.5 * a[k - 1]: gaps.append([-1, h[k], l[k - 2], h[k - 1], i, False])
        for g in gaps:
            sd, zl, zh, ob, born, used = g
            if used or i - born > life or i == born: continue
            if sd > 0 and l[i] <= zh and c[i] > zh: out.append((i, 1, min(zl, ob) - 0.25 * a[i])); g[5] = True
            elif sd < 0 and h[i] >= zl and c[i] < zl: out.append((i, -1, max(zh, ob) + 0.25 * a[i])); g[5] = True
        gaps = [g for g in gaps if not g[5] and i - g[4] <= life]
    return out

# 5) اختراق ثم إعادة اختبار المستوى
def break_retest(P, N=20, within=10):
    d, a = P["d"], P["atr"]; h, l, c = d["h"], d["l"], d["c"]; out = []; pend = []
    for i in range(N + 1, len(c) - 1):
        hi, lo = h[i - N:i].max(), l[i - N:i].min()
        if c[i] > hi: pend.append([1, hi, i])
        if c[i] < lo: pend.append([-1, lo, i])
        keep = []
        for sd, lv, born in pend:
            if i == born: keep.append([sd, lv, born]); continue
            if i - born > within: continue
            if sd > 0 and l[i] <= lv + 0.1 * a[i] and c[i] > lv: out.append((i, 1, min(l[i], lv) - 0.5 * a[i])); continue
            if sd < 0 and h[i] >= lv - 0.1 * a[i] and c[i] < lv: out.append((i, -1, max(h[i], lv) + 0.5 * a[i])); continue
            keep.append([sd, lv, born])
        pend = keep
    return out

# 6) متعدد الفريمات: اتجاه H4 + تصحيح H1 لـ EMA20 + زناد على الفريم الأساسي (إغلاق فوق/تحت أعلى/أدنى الشمعة السابقة)
def mtf(P):
    d, a = P["d"], P["atr"]; h, l, c = d["h"], d["l"], d["c"]; H1, i1 = P["H1"], P["i1"]; out = []
    for i in range(60, len(c) - 1):
        tr = h4_trend(P, i)
        if not tr: continue
        k = i1[i]
        if k < 25: continue
        pulled = any((H1["l"][j] <= H1["e20"][j]) if tr > 0 else (H1["h"][j] >= H1["e20"][j]) for j in range(k - 4, k + 1))
        if not pulled: continue
        if tr > 0 and c[i] > h[i - 1]: out.append((i, 1, c[i] - 1.5 * a[i]))
        elif tr < 0 and c[i] < l[i - 1]: out.append((i, -1, c[i] + 1.5 * a[i]))
    return out

FAMILIES = {"sweep": sweep, "supply_demand": supply_demand, "bos": lambda P: structure(P, "bos"), "choch": lambda P: structure(P, "choch"),
            "fvg_ob": fvg, "break_retest": break_retest, "mtf": mtf}
TREND_FAMS = {"bos", "break_retest", "mtf"}           # فلتر ADX: >= 20 للعائلات الاتجاهية، < 25 للعائلات العكسية

# 8) الجلسات: لندن ونيويورك 07:00–20:00 UTC
def in_session(t, sec): h = dt.datetime.fromtimestamp(int(t) + sec, dt.timezone.utc).hour; return 7 <= h < 20

# 9) الأخبار القوية (جزئي، بدون مصدر تقويم تاريخي مجاني): NFP أول جمعة 08:30 نيويورك، وقرارات الفيدرالي 14:00 نيويورك
FOMC = ["2024-01-31", "2024-03-20", "2024-05-01", "2024-06-12", "2024-07-31", "2024-09-18", "2024-11-07", "2024-12-18",
        "2025-01-29", "2025-03-19", "2025-05-07", "2025-06-18", "2025-07-30", "2025-09-17", "2025-10-29", "2025-12-10",
        "2026-01-28", "2026-03-18", "2026-04-29", "2026-06-17", "2026-07-29", "2026-09-16", "2026-10-28", "2026-12-09"]
def _ny_to_utc(day, hh, mm):
    y, m, dd = map(int, day.split("-")); d0 = dt.datetime(y, m, dd)
    def nth_sun(mo, n):
        x = dt.datetime(y, mo, 1)
        while x.weekday() != 6: x += dt.timedelta(days=1)
        return x + dt.timedelta(weeks=n - 1)
    off = 4 if nth_sun(3, 2) <= d0 < nth_sun(11, 1) else 5
    return int(dt.datetime(y, m, dd, hh, mm, tzinfo=dt.timezone.utc).timestamp()) + off * 3600
def news_times():
    ev = [_ny_to_utc(x, 14, 0) for x in FOMC]
    for y in (2024, 2025, 2026):
        for m in range(1, 13):
            x = dt.date(y, m, 1)
            while x.weekday() != 4: x += dt.timedelta(days=1)
            ev.append(_ny_to_utc(x.isoformat(), 8, 30))
    return np.array(sorted(ev))
NEWS = news_times()
def near_news(t_close): j = np.searchsorted(NEWS, t_close); return any(0 <= k < len(NEWS) and -1800 <= t_close - NEWS[k] <= 3600 for k in (j - 1, j))
