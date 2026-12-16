"""ميزات القرار — نفس تعريفات meta_v3.py حرفياً (التدريب والتشغيل يستخدمون هذا الملف نفسه). كلها سببية."""
import datetime as dt, numpy as np
ENG = ["intraday", "trend", "precision"]
PARTS = ["trend", "structure", "liquidity", "sr", "momentum", "volatility", "rr", "news_cost"]
EXN = ["body_atr", "range_atr", "h4_agree", "d1_agree", "spread_atr", "room_atr", "adx", "rsi_signed"]
BXN = PARTS + ["cost_R", "side", "hour", "up", "down", "vol_high", "vol_low", "thin", "news", "engine"] + EXN
FMS = ["chronos3", "timesfm25", "kronos_mini"]; FMK = ["dir", "fav", "adv", "width", "dir1"]
FXN = [f"{m}_{k}" for m in FMS for k in FMK]
TFE = {"trend": 3600, "intraday": 900, "precision": 900}
def extra(r, F_):
    i = F_.idx(r["t"]); d = F_.d; a = max(float(F_.atr[i]), 1e-9); s = r["side"]
    k4 = F_.i4[i]; kd = F_.iD[i]
    h4 = 0 if k4 < 1 else (1 if F_.H4["c"][k4] > F_.H4["e50"][k4] else -1) * s
    d1 = 0 if kd < 1 else (1 if F_.D1["c"][kd] > F_.D1["e50"][kd] else -1) * s
    hi, lo = F_.hs[i][1], F_.ls[i][1]; c = d["c"][i]
    room = ((hi - c) if s > 0 else (c - lo)) / a if not (np.isnan(hi) or np.isnan(lo)) else 0.0
    return [abs(d["c"][i] - d["o"][i]) / a, (d["h"][i] - d["l"][i]) / a, h4, d1, d["sp"][i] / a, float(np.clip(room, -10, 10)), float(F_.adx[i]), float(F_.rsi[i]) * s]
def base_x(r, S):
    g = r["reg"]; h = dt.datetime.fromtimestamp(r["t"], dt.timezone.utc).hour
    return [r["parts"][k] for k in PARTS] + [r["cost_R"], r["side"], h, g["trend"] == "up", g["trend"] == "down", g["vol"] == "high", g["vol"] == "low", g["liq"] == "thin", g["news"], ENG.index(r["engine"])] + extra(r, S[TFE[r["engine"]]])
def fm_x(fm):
    """fm = {model: {dir,fav,adv,width,dir1}}"""
    return [fm.get(m, {}).get(k, np.nan) for m in FMS for k in FMK]
