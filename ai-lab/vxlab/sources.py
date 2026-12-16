"""مصادر الشموع. كلها ترجع مصفوفات (n,6): t(بداية الشمعة UTC), o, h, l, c, spread(بالسعر). شموع مكتملة فقط.
- MT5Source: من منصة MetaTrader 5 على جهاز المالك (حزمة MetaTrader5 المجانية؛ ويندوز). بدون Twelve Data، بدون أي خدمة مدفوعة.
- ReplaySource: إعادة تشغيل تاريخية بساعة مصطنعة (للاختبار والعرض)، مع محاكاة انقطاع."""
import time, datetime as dt, numpy as np
class SourceDown(Exception): pass
def _nth_sun(y, m, k):
    x = dt.datetime(y, m, 1)
    while x.weekday() != 6: x += dt.timedelta(days=1)
    return x + dt.timedelta(weeks=k - 1)
def us_dst(ts):
    d = dt.datetime.fromtimestamp(ts, dt.timezone.utc).replace(tzinfo=None); return _nth_sun(d.year, 3, 2) <= d < _nth_sun(d.year, 11, 1)
def server_to_utc(ts):
    """سيرفرات INFINOX / PrimaCapital / VT: GMT+2 شتاءً و GMT+3 مع التوقيت الصيفي الأمريكي (نفس تحويل بيانات V2/V3)."""
    return ts - (10800 if us_dst(ts - 7200) else 7200)

class ReplaySource:
    def __init__(self, m15_csv, h1_csv, m1_npy, start, outages=()):
        self.A = {900: np.loadtxt(m15_csv, delimiter=","), 3600: np.loadtxt(h1_csv, delimiter=",")}
        self.M1 = np.load(m1_npy); self.clock = start; self.outages = list(outages)
    def now(self): return self.clock
    def _chk(self):
        for a, b in self.outages:
            if a <= self.clock < b: raise SourceDown(f"محاكاة انقطاع {a}→{b}")
    def bars(self, sec, until, n):
        self._chk(); A = self.A[sec]; k = int(np.searchsorted(A[:, 0] + sec, min(until, self.clock), side="right")); return A[max(0, k - n):k]
    def m1(self, t_from, t_to):
        self._chk(); t = self.M1[:, 0]; a = int(np.searchsorted(t, t_from)); b = int(np.searchsorted(t + 60, min(t_to, self.clock), side="right")); return self.M1[a:b]
    def health(self): return dict(kind="replay", clock=self.clock)

class MT5Source:
    def __init__(self, symbol="XAUUSD", terminal_path=None):
        import MetaTrader5 as mt5; self.mt5 = mt5; self.symbol = symbol; self.path = terminal_path; self.ok = False
    def _ensure(self):
        if self.ok and self.mt5.terminal_info() is not None: return
        self.ok = bool(self.mt5.initialize(self.path) if self.path else self.mt5.initialize())
        if not self.ok: raise SourceDown(f"MT5 غير متاح: {self.mt5.last_error()}")
        if not self.mt5.symbol_select(self.symbol, True): raise SourceDown(f"الرمز {self.symbol} غير متاح")
    def now(self): return int(time.time())
    def _conv(self, r, sec):
        if r is None or len(r) == 0: return np.zeros((0, 6))
        t = np.array([server_to_utc(int(x)) for x in r["time"]], np.int64)
        a = np.column_stack([t, r["open"], r["high"], r["low"], r["close"], r["spread"] * 0.01]).astype(float)
        return a[a[:, 0] + sec <= self.now()]            # المكتملة فقط
    def bars(self, sec, until, n):
        self._ensure(); tf = {900: self.mt5.TIMEFRAME_M15, 3600: self.mt5.TIMEFRAME_H1}[sec]
        a = self._conv(self.mt5.copy_rates_from_pos(self.symbol, tf, 0, n + 5), sec)
        if not len(a): raise SourceDown("ما وصلت شموع من MT5")
        a = a[a[:, 0] + sec <= until]; return a[-n:]
    def m1(self, t_from, t_to):
        self._ensure()
        # نطلب بتوقيت السيرفر (هامش 4 ساعات للتحويل) ثم نقص بالـ UTC
        r = self.mt5.copy_rates_range(self.symbol, self.mt5.TIMEFRAME_M1, dt.datetime.fromtimestamp(t_from - 14400, dt.timezone.utc), dt.datetime.fromtimestamp(t_to + 14400, dt.timezone.utc))
        a = self._conv(r, 60); return a[(a[:, 0] >= t_from) & (a[:, 0] + 60 <= t_to)]
    def health(self):
        try:
            self._ensure(); tk = self.mt5.symbol_info_tick(self.symbol); ti = self.mt5.terminal_info()
            return dict(kind="mt5", connected=bool(ti and ti.connected), last_tick_utc=server_to_utc(int(tk.time)) if tk else None, symbol=self.symbol)
        except Exception as e: return dict(kind="mt5", connected=False, error=str(e))
