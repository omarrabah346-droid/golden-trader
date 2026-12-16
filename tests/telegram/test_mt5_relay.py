"""mt5_relay: صيغة الشموع (UTC + سبريد بالسعر)، التجريبي ما يتصل، الإرسال كل 5 ثواني مع صفقة مفتوحة وكل دقيقة بدونها، والتعافي من الانقطاع. بدون MT5 حقيقي وبدون شبكة."""
import sys, types, pathlib, time
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[2] / "telegram"))
import mt5_relay as R
mt5_relay_src = (pathlib.Path(__file__).resolve().parents[2] / "telegram" / "mt5_relay.py").read_text(encoding="utf-8")
assert "order_send(" not in mt5_relay_src and "positions_get(" not in mt5_relay_src
R.self_check()
now = 1797436800; off = 7200 if not R._nth_sun(2026, 3, 2) <= R.dt.datetime(2026, 12, 16) < R._nth_sun(2026, 11, 1) else 10800
dtp = [("time", "i8"), ("open", "f8"), ("high", "f8"), ("low", "f8"), ("close", "f8"), ("tick_volume", "i8"), ("spread", "i4"), ("real_volume", "i8")]
import numpy as np
fake = types.SimpleNamespace(TIMEFRAME_M1=1, terminal_info=lambda: object(), initialize=lambda *a: True, symbol_select=lambda s, b: True, last_error=lambda: (0, ""),
    copy_rates_from_pos=lambda s, tf, a, n: np.array([(now - (n - 1 - k) * 60 + off, 3300, 3300.5, 3299.5, 3300.2, 10, 17, 0) for k in range(n)], dtype=dtp))
sys.modules["MetaTrader5"] = fake
src = R.MT5("XAUUSD"); b = src.bars(3)
assert b[-1][0] == now, (b[-1][0], now); assert b[-1][5] == 0.17
# تجريبي: ما يتصل بالمحرك أبداً
calls = []; R.post = lambda body, key, timeout=15: calls.append(body) or {"open": []}
logs = []; R.run(src, False, "", log=logs.append, max_loops=3, sleep=lambda s: None, now=lambda: now)
assert calls == [] and all("تجريبي" in l for l in logs)
# فعلي: بدون صفقة = نوم 60، مع صفقة = 5 ثواني ويطلب شموع من بداية الصفقة
seq = iter([{"open": []}, {"open": [{"id": "x", "from": now - 3600}], "sent": 1}, {"open": [{"id": "x", "from": now - 3600}]}])
sleeps = []; ns = []
def fpost(body, key, timeout=15): ns.append(len(body["bars"])); return next(seq)
R.post = fpost; R.run(src, True, "K", log=lambda *_: None, max_loops=3, sleep=sleeps.append, now=lambda: now)
assert sleeps == [60, 5, 5], sleeps; assert ns[0] == 30 and ns[2] == 70, ns
# انقطاع MT5 ثم رجوعه: إعادة محاولة بتباطؤ، بدون انهيار
state = {"k": 0}
class Flaky:
    def bars(self, n):
        state["k"] += 1
        if state["k"] <= 2: raise ConnectionError("MT5 مسكّر")
        return b
sleeps = []; R.post = lambda body, key, timeout=15: {"open": []}
R.run(Flaky(), True, "K", log=lambda *_: None, max_loops=3, sleep=sleeps.append, now=lambda: now)
assert sleeps == [5, 10, 60], sleeps
print("test_mt5_relay OK")
