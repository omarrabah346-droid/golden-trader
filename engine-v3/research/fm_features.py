"""VEXORA V3 · ميزات النماذج الأساسية (Foundation Models) لكل إشارة من إشارات V2.
سببية بالكامل: السياق = آخر 512 شمعة مكتملة لحد لحظة القرار (نفس Feat.idx المستخدمة بـ V2)، والتنبؤ للأمام فقط.
النماذج: chronos3 (amazon/chronos-3-small), timesfm25 (google/timesfm-2.5-200m-pytorch),
kronos_mini (NeoQuasar/Kronos-mini + Tokenizer-2k), kronos_small (NeoQuasar/Kronos-small + Tokenizer-base).
المخرج: /home/claude/data/v3_fm_<model>.pkl = {(engine,t): dict(ميزات)} + زمن التحليل لكل إشارة.
تشغيل: python3 fm_features.py <model> [from_ts]"""
import sys, os, time, pickle, json, resource, numpy as np, torch
sys.path.insert(0, "/home/claude/golden-trader/engine-v2/research"); sys.path.insert(0, "/home/claude/golden-trader/tests/strategy/research")
torch.set_num_threads(2)
W = "/home/claude/weights"; CTX = 512
HOR = {3600: 8, 900: 16}        # H1: 8 ساعات، M15: 4 ساعات للأمام

def load_signals():
    P = pickle.load(open("/home/claude/data/v2_rows.pkl", "rb"))["rows"]
    out = []
    for e, rows in P.items():
        for r in rows:
            if r.get("r_thirds") is None: continue
            out.append((e, int(r["t"]), int(r["side"]), float(r["atr"])))
    return out

def series():
    import features as F
    return {3600: F.Feat("/home/claude/data/csv/XAUALL_H1.csv", 3600), 900: F.Feat("/home/claude/data/csv/XAUALL_M15.csv", 900)}

TFE = {"trend": 3600, "intraday": 900, "precision": 900}

def feats_from_quantiles(c0, atr, side, q10, q50, q90):
    """q* = مسارات (H,) للكميات. كل شي مقسوم على ATR ومضروب بالاتجاه (موجب = لصالح الإشارة)."""
    s = side / max(atr, 1e-9)
    return dict(dir=float(s * (q50[-1] - c0)), fav=float(s * ((q90.max() if side > 0 else q10.min()) - c0)),
                adv=float(s * ((q10.min() if side > 0 else q90.max()) - c0)), width=float((q90[-1] - q10[-1]) / max(atr, 1e-9)),
                dir1=float(s * (q50[0] - c0)))

def main(model, from_ts=0):
    S = series(); sig = [x for x in load_signals() if x[1] >= from_ts]
    if os.environ.get("VX_ENGINES"): sig = [x for x in sig if x[0] in os.environ["VX_ENGINES"].split(",")]   # Kronos-small: trend,precision فقط (زمن CPU)
    outp = f"/home/claude/data/v3_fm_{model}.pkl"
    done = pickle.load(open(outp, "rb")) if os.path.exists(outp) else {}
    todo = [x for x in sig if (x[0], x[1]) not in done]
    print(model, "signals", len(sig), "todo", len(todo), file=sys.stderr)
    def ctx(e, t):
        F_ = S[TFE[e]]; i = F_.idx(t); d = F_.d
        lo = max(0, i - CTX + 1)
        return F_, i, d, lo
    t_load = time.time()
    if model == "chronos3_mv":
        from chronos import Chronos3Pipeline
        pipe = Chronos3Pipeline.from_pretrained(f"{W}/amazon__chronos-3-small", device_map="cpu")
        FX = {}
        for sym in ("EURUSD", "USDJPY"):
            for sec in (900, 3600):
                a = np.loadtxt(f"/home/claude/data/csv/FX_{sym}_{'M15' if sec == 900 else 'H1'}.csv", delimiter=",")
                FX[(sym, sec)] = (a[:, 0], a[:, 4])
        fx_end = min(FX[(s_, 900)][0][-1] for s_ in ("EURUSD", "USDJPY"))
        todo = [x for x in todo if x[1] <= fx_end]
    elif model == "chronos3":
        from chronos import Chronos3Pipeline
        pipe = Chronos3Pipeline.from_pretrained(f"{W}/amazon__chronos-3-small", device_map="cpu")
    elif model == "timesfm25":
        import timesfm
        pipe = timesfm.TimesFM_2p5_200M_torch.from_pretrained(f"{W}/google__timesfm-2.5-200m-pytorch")
        pipe.compile(timesfm.ForecastConfig(max_context=CTX, max_horizon=128, normalize_inputs=True, use_continuous_quantile_head=True, fix_quantile_crossing=True))
    else:
        sys.path.insert(0, "/home/claude/kronos"); import pandas as pd
        from model import Kronos, KronosTokenizer, KronosPredictor
        name, tok = {"kronos_mini": ("Kronos-mini", "Kronos-Tokenizer-2k"), "kronos_small": ("Kronos-small", "Kronos-Tokenizer-base")}[model]
        torch.manual_seed(7); np.random.seed(7)
        pipe = KronosPredictor(Kronos.from_pretrained(f"{W}/NeoQuasar__{name}"), KronosTokenizer.from_pretrained(f"{W}/NeoQuasar__{tok}"), device="cpu", max_context=CTX)
    t_load = time.time() - t_load
    B = 16 if model in ("chronos3", "timesfm25", "chronos3_mv") else 8
    lat = []
    for b0 in range(0, len(todo), B):
        batch = todo[b0:b0 + B]; t0 = time.time()
        # كل الدفعة لازم نفس الأفق
        groups = {}
        for x in batch: groups.setdefault(TFE[x[0]], []).append(x)
        for sec, xs in groups.items():
            H = HOR[sec]; cs = []; meta = []
            for (e, t, side, atr) in xs:
                F_, i, d, lo = ctx(e, t); cs.append(d["c"][lo:i + 1].astype(np.float32)); meta.append((e, t, side, float(F_.atr[i]), float(d["c"][i]), F_, i, lo))
            if model == "chronos3_mv":
                inp = []
                for c_, m_ in zip(cs, meta):
                    F_, i, lo = m_[5], m_[6], m_[7]; gt = F_.d["t"][lo:i + 1] + sec      # زمن إغلاق كل شمعة ذهب
                    cov = {}
                    for sym in ("EURUSD", "USDJPY"):
                        ft, fc = FX[(sym, sec)]; k = np.searchsorted(ft + sec, gt, side="right") - 1   # آخر شمعة FX مكتملة لحد إغلاق شمعة الذهب
                        v = np.where(k >= 0, fc[np.clip(k, 0, None)], np.nan).astype(np.float32); cov[sym] = v
                    inp.append(dict(target=c_, past_covariates=cov))
                q, _ = pipe.predict_quantiles(inp, prediction_length=H, quantile_levels=[0.1, 0.5, 0.9], cross_learning=False)  # مهم: True يخلّي الدفعة تتشارك المعلومات = تسرّب من إشارات لاحقة
                Q = [qq[0].numpy() if qq.dim() == 3 else qq.numpy() for qq in q]
                for m_, qq in zip(meta, Q): done[(m_[0], m_[1])] = feats_from_quantiles(m_[4], m_[3], m_[2], qq[:, 0], qq[:, 1], qq[:, 2])
            elif model == "chronos3":
                q, _ = pipe.predict_quantiles([torch.tensor(c) for c in cs], prediction_length=H, quantile_levels=[0.1, 0.5, 0.9], cross_learning=False)  # مهم: True يخلّي الدفعة تتشارك المعلومات = تسرّب من إشارات لاحقة
                Q = [qq[0].numpy() if qq.dim() == 3 else qq.numpy() for qq in q]
                for m_, qq in zip(meta, Q): done[(m_[0], m_[1])] = feats_from_quantiles(m_[4], m_[3], m_[2], qq[:, 0], qq[:, 1], qq[:, 2])
            elif model == "timesfm25":
                pf, qf = pipe.forecast(horizon=H, inputs=cs)          # qf[..., 0]=mean, 1..9 = q0.1..q0.9
                for k, m_ in enumerate(meta): done[(m_[0], m_[1])] = feats_from_quantiles(m_[4], m_[3], m_[2], qf[k, :, 1], qf[k, :, 5], qf[k, :, 9])
            else:
                import pandas as pd
                dfs, xts, yts = [], [], []
                for m_ in meta:
                    F_, i, lo = m_[5], m_[6], m_[7]; d = F_.d
                    df = pd.DataFrame(dict(open=d["o"][lo:i + 1], high=d["h"][lo:i + 1], low=d["l"][lo:i + 1], close=d["c"][lo:i + 1]))
                    df["volume"] = 0.0; df["amount"] = 0.0
                    ts = pd.Series(pd.to_datetime(d["t"][lo:i + 1], unit="s"))
                    dfs.append(df); xts.append(ts); yts.append(pd.Series(pd.date_range(ts.iloc[-1] + pd.Timedelta(seconds=sec), periods=H, freq=f"{sec}s")))
                # 5 عينات مستقلة لكل إشارة → كميات تقريبية
                samp = []
                for s_ in range(5):
                    outs = pipe.predict_batch(dfs, xts, yts, pred_len=H, T=1.0, top_p=0.9, sample_count=1, verbose=False)
                    samp.append([o.close.values for o in outs])
                samp = np.array(samp)                       # (5, n, H)
                for k, m_ in enumerate(meta):
                    p = samp[:, k, :]
                    done[(m_[0], m_[1])] = feats_from_quantiles(m_[4], m_[3], m_[2], p.min(0), np.median(p, 0), p.max(0))
        dt_ = (time.time() - t0) / len(batch); lat.append(dt_)
        if (b0 // B) % 20 == 0:
            pickle.dump(done, open(outp, "wb")); print(model, b0 + len(batch), "/", len(todo), f"{dt_:.2f}s/signal", file=sys.stderr, flush=True)
    pickle.dump(done, open(outp, "wb"))
    res = dict(model=model, n=len(done), load_sec=round(t_load, 2), sec_per_signal_median=round(float(np.median(lat)), 3) if lat else None,
               peak_rss_mb=round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024), threads=2, device="cpu (2 vCPU, no GPU)")
    json.dump(res, open(f"/home/claude/data/v3_fm_{model}_res.json", "w")); print(res, file=sys.stderr)

if __name__ == "__main__":
    main(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 0)
