"""VEXORA V3 · مقيّم ظلّي (Shadow) محلي — نسخة تجريبية للمراجعة فقط.
يأخذ إشارة V2 (المحرك، لحظة القرار، الاتجاه) + ملف شموع CSV (t,o,h,l,c,spread بتوقيت UTC، t = بداية الشمعة)،
ويشغّل النماذج الأساسية على الشموع المكتملة فقط لحد لحظة القرار، ويطبع رأي كل نموذج + زمن التحليل.
**لا يحجب ولا ينشر ولا يرسل أي شي.** القرار دائماً "shadow": يُسجَّل للمقارنة لاحقاً مع النتيجة الفعلية.
لا يشتغل على خادم البث؛ مخصص لجهاز محلي (CPU يكفي). الأوزان محلية بـ VX_WEIGHTS.
مثال:
  python3 v3_shadow.py --csv XAU_H1.csv --sec 3600 --t 1765000800 --side 1 --models chronos3,timesfm25"""
import argparse, json, os, sys, time, numpy as np, torch
torch.set_num_threads(int(os.environ.get("VX_THREADS", "2")))
W = os.environ.get("VX_WEIGHTS", "/home/claude/weights"); CTX = 512; HOR = {3600: 8, 900: 16}

def atr(h, l, c, n=14):
    tr = np.maximum(h[1:] - l[1:], np.maximum(abs(h[1:] - c[:-1]), abs(l[1:] - c[:-1]))); a = np.empty(len(c)); a[0] = h[0] - l[0]
    for i in range(1, len(c)): a[i] = (a[i - 1] * (n - 1) + tr[i - 1]) / n
    return a

def summarize(c0, a, side, q10, q50, q90):
    s = side / max(a, 1e-9)
    return dict(dir=round(float(s * (q50[-1] - c0)), 3), agrees=bool(s * (q50[-1] - c0) > 0), width_atr=round(float((q90[-1] - q10[-1]) / max(a, 1e-9)), 3),
                q10=round(float(q10[-1]), 2), q50=round(float(q50[-1]), 2), q90=round(float(q90[-1]), 2))

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--csv", required=True); ap.add_argument("--sec", type=int, default=3600)
    ap.add_argument("--t", type=int, required=True, help="لحظة القرار (UTC epoch) = إغلاق آخر شمعة مكتملة"); ap.add_argument("--side", type=int, choices=[1, -1], required=True)
    ap.add_argument("--models", default="chronos3,timesfm25,kronos_mini"); a_ = ap.parse_args()
    d = np.loadtxt(a_.csv, delimiter=","); t, o, h, l, c = d[:, 0], d[:, 1], d[:, 2], d[:, 3], d[:, 4]
    i = int(np.searchsorted(t + a_.sec, a_.t, side="right") - 1)      # آخر شمعة مكتملة لحد القرار — بدون أي شمعة لاحقة
    if i < 60: sys.exit("سياق غير كافٍ")
    lo = max(0, i - CTX + 1); A = float(atr(h[:i + 1], l[:i + 1], c[:i + 1])[-1]); H = HOR[a_.sec]; out = dict(decision="shadow", models={})
    for m in a_.models.split(","):
        t0 = time.time()
        if m == "chronos3":
            from chronos import Chronos3Pipeline
            p = Chronos3Pipeline.from_pretrained(f"{W}/amazon__chronos-3-small", device_map="cpu"); t1 = time.time()
            q, _ = p.predict_quantiles([torch.tensor(c[lo:i + 1], dtype=torch.float32)], prediction_length=H, quantile_levels=[0.1, 0.5, 0.9], cross_learning=False)
            qq = q[0][0].numpy() if q[0].dim() == 3 else q[0].numpy(); r = summarize(c[i], A, a_.side, qq[:, 0], qq[:, 1], qq[:, 2])
        elif m == "timesfm25":
            import timesfm
            p = timesfm.TimesFM_2p5_200M_torch.from_pretrained(f"{W}/google__timesfm-2.5-200m-pytorch")
            p.compile(timesfm.ForecastConfig(max_context=CTX, max_horizon=128, normalize_inputs=True, use_continuous_quantile_head=True, fix_quantile_crossing=True)); t1 = time.time()
            _, qf = p.forecast(horizon=H, inputs=[c[lo:i + 1].astype(np.float32)]); r = summarize(c[i], A, a_.side, qf[0, :, 1], qf[0, :, 5], qf[0, :, 9])
        elif m in ("kronos_mini", "kronos_small"):
            sys.path.insert(0, os.environ.get("VX_KRONOS", "/home/claude/kronos")); import pandas as pd
            from model import Kronos, KronosTokenizer, KronosPredictor
            nm, tk = {"kronos_mini": ("Kronos-mini", "Kronos-Tokenizer-2k"), "kronos_small": ("Kronos-small", "Kronos-Tokenizer-base")}[m]
            p = KronosPredictor(Kronos.from_pretrained(f"{W}/NeoQuasar__{nm}"), KronosTokenizer.from_pretrained(f"{W}/NeoQuasar__{tk}"), device="cpu", max_context=CTX); t1 = time.time()
            df = pd.DataFrame(dict(open=o[lo:i + 1], high=h[lo:i + 1], low=l[lo:i + 1], close=c[lo:i + 1], volume=0.0, amount=0.0))
            xt = pd.Series(pd.to_datetime(t[lo:i + 1], unit="s")); yt = pd.Series(pd.date_range(xt.iloc[-1] + pd.Timedelta(seconds=a_.sec), periods=H, freq=f"{a_.sec}s"))
            S = np.array([p.predict(df=df, x_timestamp=xt, y_timestamp=yt, pred_len=H, T=1.0, top_p=0.9, sample_count=1, verbose=False).close.values for _ in range(5)])
            r = summarize(c[i], A, a_.side, S.min(0), np.median(S, 0), S.max(0))
        else: continue
        r["load_sec"] = round(t1 - t0, 2); r["infer_sec"] = round(time.time() - t1, 2); out["models"][m] = r
    out["note"] = "اختبار V3 (2025-07 → 2026-12): ولا نموذج حسّن النتائج بشكل موثوق. هذا الرأي للمراقبة فقط ولا يغيّر أي إشارة."
    print(json.dumps(out, ensure_ascii=False, indent=1))

if __name__ == "__main__":
    main()
