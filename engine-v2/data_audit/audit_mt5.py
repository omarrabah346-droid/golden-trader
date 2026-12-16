"""VEXORA v2 · إعادة تدقيق بيانات MT5 بالكامل (بعد خطأ المرحلة 2).
يفحص كل ملف H1/M15 مبني من M1: التكرار، الترتيب، ساعة فتح الأسبوع، الفجوات بأيام العمل، الشموع الشاذة،
توزيع السبريد، شموع «افتتاحها = افتتاح اللي بعدها» (علامة سجلات الملخص)، وتطابق البروكرات على نفس الساعات."""
import csv, json, sys, datetime as dt, numpy as np
D = "/home/claude/data/csv/"
def load(n): return np.array([[float(x) for x in r] for r in csv.reader(open(D + n + ".csv"))])
def audit(name):
    a = load(name); t = a[:, 0].astype(np.int64); o, h, l, c, sp = a[:, 1], a[:, 2], a[:, 3], a[:, 4], a[:, 5]
    step = int(np.median(np.diff(t))); rng = h - l; med = float(np.median(rng))
    gaps = np.diff(t); wd_gaps = [(int(t[i]), int(g)) for i, g in enumerate(gaps)
            if g > 6 * 3600 and dt.datetime.fromtimestamp(int(t[i]), dt.timezone.utc).weekday() < 4]
    wk = {}
    for i, g in enumerate(gaps):
        if g > 36 * 3600:
            hr = dt.datetime.fromtimestamp(int(t[i + 1]), dt.timezone.utc).hour; wk[hr] = wk.get(hr, 0) + 1
    bad_ohlc = int(((h < np.maximum(o, c)) | (l > np.minimum(o, c))).sum())
    return dict(bars=len(t), start=str(dt.datetime.fromtimestamp(int(t[0]), dt.timezone.utc)), end=str(dt.datetime.fromtimestamp(int(t[-1]), dt.timezone.utc)),
                step_sec=step, duplicates=int(len(t) - len(set(t.tolist()))), non_monotonic=int((gaps <= 0).sum()), bad_ohlc=bad_ohlc,
                week_open_hours_utc=wk, weekday_gaps_over_6h=len(wd_gaps), weekday_gap_examples=[str(dt.datetime.fromtimestamp(x, dt.timezone.utc)) + f" +{g/3600:.0f}h" for x, g in wd_gaps[:5]],
                open_eq_next_open=int((o[:-1] == o[1:]).sum()), bars_range_gt_15x_median=int((rng > 15 * med).sum()), median_range=round(med, 3),
                spread_median=round(float(np.median(sp)), 3), spread_p99=round(float(np.percentile(sp, 99)), 3), spread_zero_share=round(float((sp <= 0).mean()), 4))
def agree(a_name, b_name):
    A = {int(r[0]): (float(r[4]), float(r[2]), float(r[3])) for r in csv.reader(open(D + a_name + ".csv"))}
    B = {int(r[0]): (float(r[4]), float(r[2]), float(r[3])) for r in csv.reader(open(D + b_name + ".csv"))}
    ks = [k for k in A if k in B]
    dc = np.array([abs(A[k][0] - B[k][0]) for k in ks]); dr = np.array([(A[k][1] - A[k][2]) - (B[k][1] - B[k][2]) for k in ks])
    return dict(common_bars=len(ks), close_absdiff_median=round(float(np.median(dc)), 3), close_absdiff_p99=round(float(np.percentile(dc, 99)), 3), range_diff_median=round(float(np.median(dr)), 3))
out = {n: audit(n) for n in ["XAUOLD_H1", "XAUNEW_H1", "XAUOLD_M15", "XAUNEW_M15", "XAUPRIMA_H1", "XAUPRIMAOLD_H1", "XAUVT_H1"]}
out["agreement"] = {"INFINOX~Prima 2024-26": agree("XAUNEW_H1", "XAUPRIMA_H1"), "INFINOX~Prima 2020-23": agree("XAUOLD_H1", "XAUPRIMAOLD_H1"), "INFINOX~VT 2024-26": agree("XAUNEW_H1", "XAUVT_H1")}
json.dump(out, open(sys.argv[1], "w"), indent=1)
for k, v in out.items(): print(k, v)
