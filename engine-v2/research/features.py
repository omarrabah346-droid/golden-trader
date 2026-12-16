"""VEXORA v2 · حالة السوق + تقييم جودة الفرصة (100 درجة). كلها سببية: تنحسب من شموع مكتملة لحد شمعة القرار.
الدرجة **مو** نسبة نجاح متوقعة. هي ترتيب نسبي للفرص، وفائدتها تنقاس بالاختبار فقط."""
import sys, numpy as np, datetime as dt
sys.path.insert(0, "/home/claude/golden-trader/tests/strategy/research")
import lab, strategies as S

def rsi(c, n=14):
    d = np.diff(c, prepend=c[0]); up = np.where(d > 0, d, 0.0); dn = np.where(d < 0, -d, 0.0)
    au = np.empty_like(c); ad = np.empty_like(c); a = b = 1e-9
    for i in range(len(c)): a = (a * (n - 1) + up[i]) / n; b = (b * (n - 1) + dn[i]) / n; au[i] = a; ad[i] = b
    return 100 - 100 / (1 + au / ad)

class Feat:
    def __init__(self, csv_path, sec):
        d = lab.load(csv_path); self.d, self.sec = d, sec
        self.t = d["t"]; c = d["c"]
        self.atr = lab.atr(d); self.adx = lab.adx(d); self.rsi = rsi(c)
        e12, e26 = lab.ema(c, 12), lab.ema(c, 26); macd = e12 - e26; self.mh = macd - lab.ema(macd, 9)
        self.e50 = lab.ema(c, 50)
        a = self.atr; self.atr_pct = np.array([np.mean(a[max(0, i - 500):i + 1] <= a[i]) for i in range(len(a))])
        sp = d["sp"]; self.sp_pct = np.array([np.mean(sp[max(0, i - 500):i + 1] <= sp[i]) for i in range(len(sp))])
        self.fh, self.fl = lab.fractals(d, 3)
        H4, self.i4 = lab.htf_map(d, 14400, sec); H4["e50"] = lab.ema(H4["c"], 50); self.H4 = H4
        D1, self.iD = lab.htf_map(d, 86400, sec); D1["e50"] = lab.ema(D1["c"], 50); D1["adx"] = lab.adx(D1); D1["atr"] = lab.atr(D1); self.D1 = D1
        # آخر قمتين وقاعين مؤكدين لكل شمعة
        hs, ls = [np.nan, np.nan], [np.nan, np.nan]; self.hs = np.full((len(c), 2), np.nan); self.ls = np.full((len(c), 2), np.nan)
        for i in range(len(c)):
            if not np.isnan(self.fh[i]) and self.fh[i] != hs[1]: hs = [hs[1], self.fh[i]]
            if not np.isnan(self.fl[i]) and self.fl[i] != ls[1]: ls = [ls[1], self.fl[i]]
            self.hs[i] = hs; self.ls[i] = ls
    def idx(self, decision_ts):
        """شمعة القرار = آخر شمعة نهايتها <= لحظة القرار."""
        return int(np.searchsorted(self.t + self.sec, decision_ts, side="right") - 1)
    def _tr(self, H, k, look):
        if k < look + 50: return 0
        up = H["c"][k] > H["e50"][k] and H["e50"][k] > H["e50"][k - look]; dn = H["c"][k] < H["e50"][k] and H["e50"][k] < H["e50"][k - look]
        return 1 if up else -1 if dn else 0
    def regime(self, i):
        """تصنيفات متعددة بنفس الوقت (الشمعة ممكن تكون اتجاه صاعد + تذبذب مرتفع مثلاً)."""
        k = self.iD[i]; tr = self._tr(self.D1, k, 20) if k >= 0 else 0
        dadx = self.D1["adx"][k] if k >= 0 else 0
        trend = "up" if tr > 0 and dadx >= 20 else "down" if tr < 0 and dadx >= 20 else "range"
        vol = "high" if self.atr_pct[i] >= 0.8 else "low" if self.atr_pct[i] <= 0.2 else "normal"
        tc = int(self.t[i]) + self.sec; h = dt.datetime.fromtimestamp(tc, dt.timezone.utc).hour
        liq = "thin" if (h >= 20 or h < 1) or self.sp_pct[i] >= 0.95 else "ok"
        news = S.near_news(tc)
        return dict(trend=trend, vol=vol, liq=liq, news=bool(news))
    def score(self, i, side, entry, sl, tp2):
        """التقييم التجريبي (الأوزان الأولية من طلب المالك). يرجّع الدرجة والمكوّنات والأسباب."""
        c = self.d["c"]; a = self.atr[i]; parts = {}; why = []
        k4, kD = self.i4[i], self.iD[i]
        t4 = self._tr(self.H4, k4, 3) if k4 >= 0 else 0; tD = self._tr(self.D1, kD, 20) if kD >= 0 else 0
        parts["trend"] = 10 * (t4 == side) + 10 * (tD == side)
        if t4 == side: why.append("اتجاه H4 موافق")
        if tD == side: why.append("اتجاه D1 موافق")
        h1, h2 = self.hs[i]; l1, l2 = self.ls[i]
        st = 0
        if not np.isnan(h1 + h2 + l1 + l2):
            upst = h2 > h1 and l2 > l1; dnst = h2 < h1 and l2 < l1
            st = 15 if (upst and side > 0) or (dnst and side < 0) else 0 if (upst and side < 0) or (dnst and side > 0) else 7
        parts["structure"] = st
        if st == 15: why.append("هيكل السوق موافق (قمم وقيعان)")
        tc = int(self.t[i]) + self.sec; hr = dt.datetime.fromtimestamp(tc, dt.timezone.utc).hour
        sess = 15 if 12 <= hr < 16 else 10 if (7 <= hr < 12 or 16 <= hr < 20) else 5 if 1 <= hr < 7 else 0
        if self.sp_pct[i] >= 0.9: sess = max(0, sess - 5)
        parts["liquidity"] = sess
        room = (h2 - entry) if side > 0 else (entry - l2)
        rr = room / a if (a > 0 and not np.isnan(room)) else 0
        parts["sr"] = 15 if (np.isnan(room) or room <= 0 or rr >= 2) else 8 if rr >= 1 else 0
        if parts["sr"] == 15: why.append("مساحة كافية قبل المقاومة/الدعم")
        mom = int(self.rsi[i] > 50) + int(self.mh[i] > 0) if side > 0 else int(self.rsi[i] < 50) + int(self.mh[i] < 0)   # int: جمع bool بـ numpy = «أو» (اكتُشف باختبار التطابق ويا JS)
        parts["momentum"] = 5 * int(mom)
        parts["volatility"] = 10 if 0.3 <= self.atr_pct[i] <= 0.85 else 3
        risk = abs(entry - sl); r2 = abs(tp2 - entry) / risk if risk > 0 else 0
        parts["rr"] = 10 if r2 >= 2 else 6 if r2 >= 1.5 else 0
        cost = max(self.d["sp"][i], 0.10) + 0.27
        parts["news_cost"] = 5 if (not S.near_news(tc) and risk > 0 and cost / risk < 0.05) else 0
        return int(sum(parts.values())), parts, why
