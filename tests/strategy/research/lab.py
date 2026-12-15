"""VEXORA · مختبر الاستراتيجيات (المرحلة 2). فرع التحقيق فقط، بدون أي اتصال بالإنتاج.

القواعد المسجّلة مسبقاً (ما تتغير بعد ما نشوف النتائج):
- القرار عند إغلاق الشمعة i فقط (شموع مكتملة)، والدخول بسعر افتتاح الشمعة i+1. ولا مؤشر يشوف المستقبل:
  الفريمات الأكبر تنقرأ بس بعد ما تسكر شمعتها، والقمم والقيعان (fractal) تنعتمد بعد ما تكتمل الشموع اللي بعدها.
- النتيجة بوحدة R بنفس طريقة engine-core track(): ثلث عند كل هدف (1R/2R/3R)، الوقف للدخول بعد الهدف 1، الوقف أولاً بنفس الشمعة،
  نص التكلفة بالدخول ونصها بالخروج. (مثبتة بالاختبار مقابل track() الحقيقي: check_track.mjs)
- الإدارة الديناميكية (trail): نفس الشي، بس بعد الهدف 1 الوقف يلحق السعر بمسافة 1.5×ATR (ما يرجع لورا أبداً)، والهدف الثالث ملغي (يطلع بالوقف المتحرك).
- التكلفة لكل صفقة = سبريد الشمعة الحقيقي من MT5 (الذهب) أو 25$ (البيتكوين) + انزلاق دخول وخروج + عمولة.
- صفقة وحدة بنفس الوقت لكل استراتيجية.
"""
import numpy as np, csv, datetime as dt

COST = {"XAU": dict(slip=0.10, comm=0.07, spread=None), "BTC": dict(slip=10.0, comm=0.0, spread=25.0)}

def load(path):
    a = np.array([[float(x) for x in r] for r in csv.reader(open(path))])
    d = dict(t=a[:, 0].astype(np.int64), o=a[:, 1], h=a[:, 2], l=a[:, 3], c=a[:, 4])
    d["sp"] = a[:, 5] if a.shape[1] > 5 else None
    return d

# ---------- مؤشرات (كلها سببية) ----------
def ema(x, n):
    out = np.empty_like(x); k = 2 / (n + 1); e = x[0]
    for i, v in enumerate(x): e = v * k + e * (1 - k); out[i] = e
    return out

def atr(d, n=14):
    h, l, c = d["h"], d["l"], d["c"]; pc = np.r_[c[0], c[:-1]]
    tr = np.maximum(h - l, np.maximum(abs(h - pc), abs(l - pc)))
    out = np.empty_like(tr); a = tr[0]
    for i, v in enumerate(tr): a = (a * (n - 1) + v) / n; out[i] = a
    return out

def adx(d, n=14):
    h, l, c = d["h"], d["l"], d["c"]; ph, pl, pc = np.r_[h[0], h[:-1]], np.r_[l[0], l[:-1]], np.r_[c[0], c[:-1]]
    up, dn = h - ph, pl - l
    pdm = np.where((up > dn) & (up > 0), up, 0.0); mdm = np.where((dn > up) & (dn > 0), dn, 0.0)
    tr = np.maximum(h - l, np.maximum(abs(h - pc), abs(l - pc)))
    def wild(x):
        o = np.empty_like(x); s = x[0]
        for i, v in enumerate(x): s = s - s / n + v; o[i] = s
        return o
    trs, p, m = wild(tr), wild(pdm), wild(mdm)
    pdi, mdi = 100 * p / np.maximum(trs, 1e-12), 100 * m / np.maximum(trs, 1e-12)
    dx = 100 * abs(pdi - mdi) / np.maximum(pdi + mdi, 1e-12)
    out = np.empty_like(dx); a = dx[0]
    for i, v in enumerate(dx): a = (a * (n - 1) + v) / n; out[i] = a
    return out

def htf_map(d, sec, base_sec):
    """لكل شمعة أساسية: مؤشر آخر شمعة فريم أكبر **مسكّرة** لحظة إغلاق الشمعة الأساسية + سلسلة الفريم الأكبر."""
    t = d["t"]; keys = t - t % sec
    uk, first = np.unique(keys, return_index=True)
    last = np.r_[first[1:] - 1, len(t) - 1]
    H = dict(t=uk, o=d["o"][first], h=np.maximum.reduceat(d["h"], first), l=np.minimum.reduceat(d["l"], first), c=d["c"][last])
    close_time = t + base_sec                                  # وقت إغلاق الشمعة الأساسية
    idx = np.searchsorted(uk + sec, close_time, side="right") - 1   # آخر شمعة كبيرة نهايتها <= إغلاق الشمعة الأساسية
    return H, idx

def fractals(d, k=3):
    """قمم/قيعان مؤكدة: الشمعة j قمة إذا أعلى من k قبلها و k بعدها. تنعرف بس عند الشمعة j+k."""
    h, l = d["h"], d["l"]; n = len(h)
    hi = np.full(n, np.nan); lo = np.full(n, np.nan)   # آخر قمة/قاع مؤكدة متاحة عند الشمعة i
    lh = ll = np.nan
    for i in range(2 * k, n):
        j = i - k
        if h[j] == h[j - k:j + k + 1].max(): lh = h[j]
        if l[j] == l[j - k:j + k + 1].min(): ll = l[j]
        hi[i], lo[i] = lh, ll
    return hi, lo

# ---------- محاكاة الصفقة (مطابقة track() لإدارة الأثلاث) ----------
def simulate(d, i_sig, side, sl, cost, mgmt="thirds", atr_arr=None, max_bars=2000):
    """الدخول بافتتاح i_sig+1. يرجّع (r, exit_index) أو None إذا ما سكرت ضمن البيانات."""
    o, h, l, c = d["o"], d["h"], d["l"], d["c"]; n = len(o); j0 = i_sig + 1
    if j0 >= n: return None
    dd = 1 if side > 0 else -1
    raw = o[j0]; entry = raw + dd * cost / 2                       # الخطة على سعر الافتتاح، والتعبئة بعد نص التكلفة (مثل track)
    if dd * (raw - sl) <= 0: return (round(-1 - cost / max(abs(raw - sl), 1e-12), 3), j0)
    risk = abs(entry - sl); r0 = abs(raw - sl)
    tps = [raw + dd * r0 * k for k in (1, 2, 3)]
    legR = lambda px: dd * (px - entry) / risk - (cost / 2) / risk
    rem, real, best, stop = 1.0, 0.0, 0, sl
    for j in range(j0, min(n, j0 + max_bars)):
        if (dd > 0 and l[j] <= stop) or (dd < 0 and h[j] >= stop):
            px = stop if j == j0 or not ((dd > 0 and o[j] < stop) or (dd < 0 and o[j] > stop)) else o[j]   # فجوة: الشمعة فتحت ورا الوقف = التنفيذ بسعر الافتتاح (تصحيح بعد التدقيق)
            real += rem * legR(px); return (round(real, 3), j)
        while best < (2 if mgmt == "trail" else 3) and ((dd > 0 and h[j] >= tps[best]) or (dd < 0 and l[j] <= tps[best])):
            w = min(1 / 3, rem); real += w * legR(tps[best]); rem -= w; best += 1
            if best >= 1 and stop != entry and dd * (entry - stop) > 0: stop = entry
        if rem <= 1e-9: return (round(real, 3), j)
        if mgmt == "trail" and best >= 1:
            ns = c[j] - dd * 1.5 * atr_arr[j]
            if dd * (ns - stop) > 0: stop = ns
    return None

def metrics(rs):
    rs = np.asarray(rs, float); n = len(rs)
    if n == 0: return dict(n=0)
    w, ls = rs[rs > 0], rs[rs < 0]
    eq = np.cumsum(rs); dd = float(np.max(np.maximum.accumulate(np.r_[0, eq]) - np.r_[0, eq]))
    run = mx = 0
    for x in rs:
        run = run + 1 if x < 0 else 0; mx = max(mx, run)
    sd = float(rs.std(ddof=1)) if n > 1 else 0.0
    return dict(n=n, rate=round(100 * len(w) / n, 1), total=round(float(rs.sum()), 2), exp=round(float(rs.mean()), 4),
                pf=round(float(w.sum() / -ls.sum()), 3) if len(ls) and ls.sum() < 0 else None,
                maxDD=round(dd, 2), maxLossRun=mx, t=round(float(rs.mean() / (sd / np.sqrt(n))), 2) if sd > 0 else None)
