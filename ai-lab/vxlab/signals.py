"""توليد الإشارات: عامل Node دائم يشغّل دوال المحرك نفسه (newSignals + qualityCheck)، وزناد Precision بنفس منطق V2 (run_v2.precision)."""
import json, subprocess, threading, numpy as np
from .common import LAB, NODE
class SignalWorker:
    def __init__(self):
        self.p = subprocess.Popen([NODE, str(LAB / "lab_signals.mjs")], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding="utf-8", bufsize=1)
        first = json.loads(self.p.stdout.readline());  assert first.get("ready"), first
        self.lock = threading.Lock()
    def signals(self, tf, close_ts, bars):
        """bars: مصفوفة (n,6) t,o,h,l,c,sp — آخر صف = الشمعة اللي سكرت عند close_ts."""
        req = json.dumps({"tf": tf, "close_ts": int(close_ts), "bars": [[int(r[0]), float(r[1]), float(r[2]), float(r[3]), float(r[4]), float(r[5])] for r in bars[-1000:]]})
        with self.lock:
            self.p.stdin.write(req + "\n"); self.p.stdin.flush(); out = json.loads(self.p.stdout.readline())
        if not out["ok"]: raise RuntimeError(out["error"])
        return out["signals"]
    def close(self):
        try: self.p.stdin.close(); self.p.wait(5)
        except Exception: self.p.kill()

def precision_trigger(m15, h1_close, side):
    """أول شمعة M15 خلال الساعة بعد إغلاق H1 تسكر باتجاه الإشارة وتتجاوز أعلى/أدنى السابقة (حد أقصى 4 شموع). يرجع فهرس الشمعة أو None."""
    t = m15[:, 0]; j0 = int(np.searchsorted(t, h1_close))
    for k in range(4):
        j = j0 + k
        if j < 1 or j >= len(t) or t[j] >= h1_close + 3600: return None
        o, h, l, c = m15[j, 1:5]
        up = c > o and c > m15[j - 1, 2]; dn = c < o and c < m15[j - 1, 3]
        if (side > 0 and up) or (side < 0 and dn): return j
    return None
