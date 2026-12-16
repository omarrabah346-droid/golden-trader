"""VEXORA · مصدر أسعار MT5 المحلي لمتابعة رسائل التليجرام (اختياري، مجاني).
يقرأ شموع M1 للذهب من MetaTrader 5 على جهازك (قراءة فقط) ويرسلها للمحرك كل بضع ثواني **بس لما أكو صفقة منشورة مفتوحة**،
حتى تنرسل رسائل التأمين والأهداف خلال ثواني بدل انتظار دقيقتين. ما يفتح ولا يعدّل ولا يسكر أي صفقة: ما يستخدم أي دالة تداول من MT5 أصلاً.

الوضع الافتراضي = تجريبي (dry-run): يطبع اللي راح يرسله وما يتصل بالمحرك. الإرسال الفعلي يحتاج --send بعد موافقة المالك،
ومفتاح tg_feed_key (منفصل عن سر المحرك) بمتغير البيئة VX_FEED_KEY، و tg_feed_on = 1 بالإعدادات.
  python telegram/mt5_relay.py                 # تجريبي
  python telegram/mt5_relay.py --send          # فعلي (بعد الموافقة)
"""
import argparse, json, os, sys, time, datetime as dt, urllib.request, urllib.error
ENGINE = "https://rczvkpzxkwxzoivyiblo.supabase.co/functions/v1/albasha-engine"
FORBIDDEN = ("order_send", "order_check", "positions_get", "Buy", "Sell")      # فحص ذاتي: ممنوع أي دالة تداول بهذا الملف

def _nth_sun(y, m, k):
    x = dt.datetime(y, m, 1)
    while x.weekday() != 6: x += dt.timedelta(days=1)
    return x + dt.timedelta(weeks=k - 1)
def server_to_utc(ts):
    d = dt.datetime.fromtimestamp(ts - 7200, dt.timezone.utc).replace(tzinfo=None)
    return ts - (10800 if _nth_sun(d.year, 3, 2) <= d < _nth_sun(d.year, 11, 1) else 7200)

class MT5:
    def __init__(self, symbol, path=None):
        import MetaTrader5 as mt5; self.mt5, self.symbol, self.path = mt5, symbol, path
    def bars(self, n):
        m = self.mt5
        if m.terminal_info() is None and not (m.initialize(self.path) if self.path else m.initialize()): raise ConnectionError(f"MT5 غير متاح: {m.last_error()}")
        if not m.symbol_select(self.symbol, True): raise ConnectionError(f"الرمز {self.symbol} غير متاح")
        r = m.copy_rates_from_pos(self.symbol, m.TIMEFRAME_M1, 0, n)       # بضمنها الشمعة الحالية (لمساتها صارت فعلاً)
        if r is None or len(r) == 0: raise ConnectionError("ما وصلت شموع")
        return [[server_to_utc(int(x["time"])), float(x["open"]), float(x["high"]), float(x["low"]), float(x["close"]), round(float(x["spread"]) * 0.01, 3)] for x in r]

def post(body, key, timeout=15):
    req = urllib.request.Request(ENGINE, data=json.dumps(body).encode(), headers={"Content-Type": "application/json", "x-feed-key": key}, method="POST")
    with urllib.request.urlopen(req, timeout=timeout) as r: return json.loads(r.read().decode())

def run(src, send, key, poll=5, idle=60, log=print, max_loops=None, sleep=time.sleep, now=time.time):
    """open_from = بداية أقدم صفقة منشورة مفتوحة (من رد المحرك). بدون صفقات: فحص خفيف كل دقيقة."""
    open_from, loops, back = None, 0, poll
    while max_loops is None or loops < max_loops:
        loops += 1
        try:
            n = 30 if open_from is None else min(5000, int((now() - open_from) / 60) + 10)
            bars = src.bars(n)
            body = {"sym": "XAU/USD", "bars": bars}
            if not send:
                log(f"[تجريبي] {len(bars)} شمعة · آخرها {dt.datetime.fromtimestamp(bars[-1][0], dt.timezone.utc):%H:%M} UTC · Bid {bars[-1][4]} · سبريد {bars[-1][5]} — ما انرسل شي")
                sleep(idle); continue
            r = post(body, key)
            opens = r.get("open") or []
            open_from = min((o["from"] for o in opens), default=None)
            if r.get("sent"): log(f"انرسلت {r['sent']} رسالة عبر المحرك")
            back = poll; sleep(poll if opens else idle)
        except (ConnectionError, urllib.error.URLError, TimeoutError, OSError) as e:
            log(f"انقطاع ({e}) — إعادة المحاولة بعد {back} ث"); sleep(back); back = min(back * 2, 120)

def self_check():
    src = open(__file__, encoding="utf-8").read().split("FORBIDDEN = ")[1].split("\n", 1)[1]
    bad = [w for w in ("order_send", "order_check", "positions_get") if w in src]
    if bad: sys.exit("ممنوع: دوال تداول موجودة بالملف: " + ", ".join(bad))

if __name__ == "__main__":
    self_check()
    ap = argparse.ArgumentParser(); ap.add_argument("--send", action="store_true"); ap.add_argument("--symbol", default="XAUUSD"); ap.add_argument("--terminal")
    a = ap.parse_args(); key = os.environ.get("VX_FEED_KEY", "")
    if a.send and not key: sys.exit("لازم VX_FEED_KEY للإرسال الفعلي")
    run(MT5(a.symbol, a.terminal), a.send, key)
