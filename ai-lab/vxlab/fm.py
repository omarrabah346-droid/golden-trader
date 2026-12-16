"""تنبؤات النماذج الأساسية لإشارة وحدة — نفس fm_features.py (V3) حرفياً: سياق 512 شمعة مكتملة، أفق H1=8 / M15=16،
Chronos-3 بـ cross_learning=False (التسرّب المكتشف بـ V3)، Kronos-mini 5 عينات. النماذج تنحمّل مرة وحدة وتبقى بالذاكرة."""
import sys, time, hashlib, numpy as np
from .common import WEIGHTS, KRONOS
CTX = 512; HOR = {3600: 8, 900: 16}
def summarize(c0, atr, side, q10, q50, q90):
    s = side / max(atr, 1e-9)
    return dict(dir=float(s * (q50[-1] - c0)), fav=float(s * ((q90.max() if side > 0 else q10.min()) - c0)),
                adv=float(s * ((q10.min() if side > 0 else q90.max()) - c0)), width=float((q90[-1] - q10[-1]) / max(atr, 1e-9)), dir1=float(s * (q50[0] - c0)))
class FMRunner:
    def __init__(self, need=("chronos3", "timesfm25", "kronos_mini")):
        import torch; torch.set_num_threads(2); self.torch = torch; self.m = {}; self.load_sec = {}
        for name in need:
            t0 = time.time()
            if name == "chronos3":
                from chronos import Chronos3Pipeline
                self.m[name] = Chronos3Pipeline.from_pretrained(str(WEIGHTS / "amazon__chronos-3-small"), device_map="cpu")
            elif name == "timesfm25":
                import timesfm
                p = timesfm.TimesFM_2p5_200M_torch.from_pretrained(str(WEIGHTS / "google__timesfm-2.5-200m-pytorch"))
                p.compile(timesfm.ForecastConfig(max_context=CTX, max_horizon=128, normalize_inputs=True, use_continuous_quantile_head=True, fix_quantile_crossing=True)); self.m[name] = p
            elif name == "kronos_mini":
                if str(KRONOS) not in sys.path: sys.path.insert(0, str(KRONOS))
                from model import Kronos, KronosTokenizer, KronosPredictor
                self.m[name] = KronosPredictor(Kronos.from_pretrained(str(WEIGHTS / "NeoQuasar__Kronos-mini")), KronosTokenizer.from_pretrained(str(WEIGHTS / "NeoQuasar__Kronos-Tokenizer-2k")), device="cpu", max_context=CTX)
            self.load_sec[name] = round(time.time() - t0, 2)
    def forecast(self, bars, sec, side, atr, seed):
        """bars: (n,6) شموع مكتملة لحد لحظة القرار. يرجع {model: features} + الزمن لكل نموذج."""
        lo = max(0, len(bars) - CTX); c = bars[lo:, 4].astype(np.float32); c0 = float(bars[-1, 4]); H = HOR[sec]; out = {}; lat = {}
        for name, p in self.m.items():
            t0 = time.time()
            if name == "chronos3":
                q, _ = p.predict_quantiles([self.torch.tensor(c)], prediction_length=H, quantile_levels=[0.1, 0.5, 0.9], cross_learning=False)
                qq = q[0][0].numpy() if q[0].dim() == 3 else q[0].numpy(); out[name] = summarize(c0, atr, side, qq[:, 0], qq[:, 1], qq[:, 2])
            elif name == "timesfm25":
                _, qf = p.forecast(horizon=H, inputs=[c]); out[name] = summarize(c0, atr, side, qf[0, :, 1], qf[0, :, 5], qf[0, :, 9])
            elif name == "kronos_mini":
                import pandas as pd
                self.torch.manual_seed(seed); np.random.seed(seed % (2 ** 32))
                b = bars[lo:]; df = pd.DataFrame(dict(open=b[:, 1], high=b[:, 2], low=b[:, 3], close=b[:, 4], volume=0.0, amount=0.0))
                xt = pd.Series(pd.to_datetime(b[:, 0], unit="s")); yt = pd.Series(pd.date_range(xt.iloc[-1] + pd.Timedelta(seconds=sec), periods=H, freq=f"{sec}s"))
                S = np.array([p.predict_batch([df], [xt], [yt], pred_len=H, T=1.0, top_p=0.9, sample_count=1, verbose=False)[0].close.values for _ in range(5)])
                out[name] = summarize(c0, atr, side, S.min(0), np.median(S, 0), S.max(0))
            lat[name] = round(time.time() - t0, 3)
        return out, lat
def weights_fingerprint():
    """بصمة الأوزان المستخدمة (أول 64KB + الحجم لكل ملف) — تنحفظ مع كل قرار."""
    h = hashlib.sha256()
    for f in sorted(WEIGHTS.glob("*/model.safetensors")):
        h.update(f.parent.name.encode()); h.update(str(f.stat().st_size).encode())
        with open(f, "rb") as g: h.update(g.read(65536))
    return h.hexdigest()[:16]
