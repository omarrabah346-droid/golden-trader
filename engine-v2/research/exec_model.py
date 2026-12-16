"""VEXORA v2 · نموذج التنفيذ (مستوحى من LEAN: نماذج تنفيذ/انزلاق/رسوم منفصلة، و MT5 «1 Minute OHLC»، و TradingView Bar Magnifier).

- الشموع أسعار Bid (مثل MT5). سعر Ask = Bid + السبريد (سبريد الدقيقة، بحد أدنى SPREAD_FLOOR لأن بعض الشموع القديمة سبريدها صفر).
- شراء بالسوق: Ask افتتاح أول دقيقة بعد القرار + انزلاق. بيع بالسوق: Bid افتتاح − انزلاق.
- خروج الشراء (بيع) على Bid، وخروج البيع (شراء) على Ask. الوقف = أمر Stop (انزلاق، وإذا الدقيقة فتحت ورا الوقف فالتنفيذ بالافتتاح).
  الهدف = أمر Limit (بدون انزلاق). العمولة مرة وحدة لكل صفقة كاملة.
- الأوامر المعلّقة (limit): تتفعّل لما Ask (للشراء) أو Bid (للبيع) يوصل السعر، وتدفع العمولة كاملة (إصلاح نقص التكلفة بالمحرك القديم).
- **مكبّر الشمعة:** المتابعة دقيقة بدقيقة على M1. إذا الوقف والهدف بنفس الدقيقة = الوقف أولاً (متحفظ).
- منع المخاطرة شبه الصفرية: المسافة من سعر التنفيذ الفعلي للوقف لازم >= max(0.3×ATR، 4× التكلفة الكاملة)، وإلا الصفقة ترفض.
- الإدارة: «thirds» ثلث عند 1R/2R/3R والوقف للدخول بعد الهدف 1 | «trail» نفس الشي بس بعد الهدف 1 الوقف يلحق بمسافة k×ATR بدل الهدف 3 |
  «fixed2R» صفقة كاملة هدف 2R بدون نقل وقف.
النتيجة بوحدة R = الربح ÷ مسافة الوقف عند الدخول (بعد كل التكاليف)."""
import numpy as np
from numba import njit

SLIP = 0.10; COMM = 0.07; SPREAD_FLOOR = 0.10

@njit(cache=True)
def _sim(t, o, h, l, sp, j0, side, sl, tp1, tp2, tp3, mode, trail_dist, limit_px, expiry_t, slip, comm, floor, max_j):
    """يرجّع (r, exit_index, fill_index, fill_price, status) ؛ status: 1 مسكّرة، 0 مفتوحة لآخر البيانات، -1 انتهت بدون تفعيل."""
    n = len(t)
    d = 1.0 if side > 0 else -1.0
    j = j0
    # ---- التعبئة ----
    if limit_px <= 0:
        s0 = max(sp[j], floor)
        entry = (o[j] + s0 + slip) if d > 0 else (o[j] - slip)
        jf = j
    else:
        jf = -1
        while j < n and j < max_j:
            if t[j] >= expiry_t: return (0.0, j, -1, 0.0, -1)
            s = max(sp[j], floor)
            if d > 0 and l[j] + s <= limit_px: jf = j; break
            if d < 0 and h[j] >= limit_px: jf = j; break
            j += 1
        if jf < 0: return (0.0, j, -1, 0.0, -1)
        entry = limit_px
    risk = abs(entry - sl)
    if risk <= 0 or d * (entry - sl) <= 0: return (-1.0, jf, jf, entry, 1)
    rem = 1.0; real = 0.0; best = 0; stop = sl
    tps = np.array([tp1, tp2, tp3])
    nt = 2 if mode == 1 else (1 if mode == 2 else 3)
    parts = np.array([1/3, 1/3, 1/3]) if mode != 2 else np.array([1.0, 0.0, 0.0])
    peak = entry
    j = jf
    first = True
    while j < n and j < max_j:
        s = max(sp[j], floor)
        # أسعار الخروج: الشراء يخرج على Bid، البيع يخرج على Ask
        lo = l[j] if d > 0 else l[j] + s
        hi = h[j] if d > 0 else h[j] + s
        op = o[j] if d > 0 else o[j] + s
        # الوقف أولاً
        hit_stop = (lo <= stop) if d > 0 else (hi >= stop)
        if hit_stop:
            gap = (op < stop) if d > 0 else (op > stop)
            px = (op if (gap and not first) else stop) - d * slip
            real += rem * d * (px - entry) / risk
            real -= comm / risk
            return (real, j, jf, entry, 1)
        if first and limit_px > 0:      # دقيقة تفعيل الأمر المعلّق: نفحص الوقف بس (ما نعرف المسار قبل التعبئة)
            first = False; j += 1; continue
        while best < nt and ((hi >= tps[best]) if d > 0 else (lo <= tps[best])):
            w = parts[best] if parts[best] < rem else rem
            real += w * d * (tps[best] - entry) / risk; rem -= w; best += 1
            if best >= 1 and d * (entry - stop) > 0: stop = entry
        if rem <= 1e-9:
            real -= comm / risk
            return (real, j, jf, entry, 1)
        if mode == 1 and best >= 1:
            c = (h[j] if d > 0 else l[j])
            if d * (c - peak) > 0: peak = c
            ns = peak - d * trail_dist
            if d * (ns - stop) > 0: stop = ns
        first = False
        j += 1
    return (real, j - 1, jf, entry, 0)

class Market:
    def __init__(self, path):
        a = np.load(path)
        self.t = a[:, 0].astype(np.int64); self.o = a[:, 1].copy(); self.h = a[:, 2].copy(); self.l = a[:, 3].copy(); self.c = a[:, 4].copy(); self.sp = a[:, 5].copy()
    def idx_at(self, ts):
        """أول دقيقة وقتها >= ts (أول سعر متاح بعد لحظة القرار)."""
        return int(np.searchsorted(self.t, ts, side="left"))
    def trade(self, decision_ts, side, sl, tps=None, r_mult=(1, 2, 3), mode="thirds", atr=0.0, trail_k=1.5,
              limit_px=0.0, expiry_sec=0, delay_min=0, cost_mult=1.0, max_minutes=60 * 24 * 90):
        j0 = self.idx_at(decision_ts) + delay_min
        if decision_ts < self.t[0] or j0 >= len(self.t): return None          # خارج فترة بيانات هذا البروكر
        if self.t[j0] - decision_ts > 4 * 86400: return None                # فجوة بيانات طويلة: ما نخمّن
        s0 = max(self.sp[j0], SPREAD_FLOOR)
        slip, comm, floor = SLIP * cost_mult, COMM * cost_mult, SPREAD_FLOOR * cost_mult
        sp = self.sp * cost_mult if cost_mult != 1.0 else self.sp
        d = 1 if side > 0 else -1
        # سعر التنفيذ المتوقع لحساب الأهداف (الخطة على Bid الافتتاح للبيع، Ask للشراء)
        ref = (self.o[j0] + s0 * cost_mult + slip) if d > 0 else (self.o[j0] - slip)
        if limit_px > 0: ref = limit_px
        risk = abs(ref - sl)
        full_cost = s0 * cost_mult + 2 * slip + comm
        if risk <= 0 or d * (ref - sl) <= 0: return dict(rejected="stop_beyond_entry")
        if risk < max(0.3 * atr, 4 * full_cost): return dict(rejected="near_zero_risk")
        if tps is None: tps = [ref + d * risk * k for k in r_mult]
        m = {"thirds": 0, "trail": 1, "fixed2R": 2}[mode]
        if m == 2: tps = [ref + d * risk * 2, 0.0, 0.0]
        r, jx, jf, fill, st = _sim(self.t, self.o, self.h, self.l, sp, j0, d, float(sl), float(tps[0]), float(tps[1]), float(tps[2]), m,
                                   float(trail_k * atr), float(limit_px), int(decision_ts + expiry_sec) if expiry_sec else 2**62, slip, comm, floor, j0 + max_minutes)
        if st == -1: return dict(expired=True)
        if st == 0: return None
        return dict(r=round(float(r), 4), exit_t=int(self.t[jx]), fill_t=int(self.t[jf]), fill=float(fill), risk=float(risk), cost_R=round(full_cost / risk, 4))
