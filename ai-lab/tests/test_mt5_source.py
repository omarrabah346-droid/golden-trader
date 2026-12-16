"""MT5Source بمنصة وهمية: تحويل توقيت السيرفر (GMT+2/+3) إلى UTC، السبريد بالنقاط ×0.01، واستبعاد الشمعة غير المكتملة."""
import sys, types, time, numpy as np, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
now = int(time.time()); now -= now % 900
dtp = [("time", "i8"), ("open", "f8"), ("high", "f8"), ("low", "f8"), ("close", "f8"), ("tick_volume", "i8"), ("spread", "i4"), ("real_volume", "i8")]
from vxlab.sources import us_dst
off = 10800 if us_dst(now) else 7200
def rates(n, sec):   # آخر شمعة = الحالية (غير مكتملة)
    ts = [now - k * sec + off for k in range(n - 1, -1, -1)]
    return np.array([(t, 4000, 4001, 3999, 4000.5, 100, 25, 0) for t in ts], dtype=dtp)
fake = types.SimpleNamespace(TIMEFRAME_M15=15, TIMEFRAME_H1=16385, TIMEFRAME_M1=1, initialize=lambda *a: True, terminal_info=lambda: types.SimpleNamespace(connected=True),
    symbol_select=lambda s, b: True, last_error=lambda: (0, ""), copy_rates_from_pos=lambda s, tf, a, n: rates(n, 900 if tf == 15 else 3600),
    symbol_info_tick=lambda s: types.SimpleNamespace(time=now + off))
sys.modules["MetaTrader5"] = fake
from vxlab.sources import MT5Source
s = MT5Source(); b = s.bars(900, now, 10)
assert b[-1, 0] + 900 <= time.time(), "شمعة غير مكتملة دخلت"
assert b[-1, 0] == now - 900, (b[-1, 0], now - 900)
assert abs(b[-1, 5] - 0.25) < 1e-9
print("test_mt5_source OK", s.health())
