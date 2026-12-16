"""VEXORA V3 · تحويل EURUSD و USDJPY (PrimaCapital، MT5) إلى H1/M15 بتوقيت UTC بنفس قواعد الذهب المصححة
(حذف سجلات منتصف الليل وسجلات التيك الضخمة، تحويل GMT+2/+3). يُستخدم كمؤشر دولار مركّب سببي لاختبار النماذج متعددة المتغيرات."""
import sys, struct, datetime as dt, collections
sys.path.insert(0, "/home/claude/golden-trader/tests/strategy/research")
import parse_hcc as PH
def parse(fn, lo, hi):
    b = open(fn, 'rb').read(); n = len(b); out = []; off = 0; drop = collections.Counter()
    while off < n - 60:
        t = struct.unpack_from('<q', b, off)[0]
        if 946684800 <= t <= 1893456000:
            op, h, l, c = struct.unpack_from('<4d', b, off + 8)
            if lo < op < hi and l <= op <= h and l <= c <= h and h - l < op * 0.05:
                tv = struct.unpack_from('<q', b, off + 40)[0]
                if t % 86400 == 0: drop["midnight"] += 1
                elif tv > 20000: drop["tickvol"] += 1
                else: out.append((t, op, h, l, c))
                off += 60; continue
        off += 1
    return out, drop
def nth_sun(y, m, k):
    x = dt.datetime(y, m, 1)
    while x.weekday() != 6: x += dt.timedelta(days=1)
    return x + dt.timedelta(weeks=k - 1)
def dst(ts):
    d = dt.datetime.fromtimestamp(ts, dt.UTC).replace(tzinfo=None); return nth_sun(d.year, 3, 2) <= d < nth_sun(d.year, 11, 1)
for sym, lo, hi in [("EURUSD", 0.5, 2.0), ("USDJPY", 60, 250)]:
    rows = []; drops = collections.Counter()
    for y in (2024, 2025, 2026):
        r, d = parse(f"/mnt/user-data/uploads/bases/PrimaCapital-Server/history/{sym}/{y}.hcc", lo, hi); rows += r; drops += d
    rows = sorted({r[0]: r for r in rows}.values())
    out = sorted((r[0] - (10800 if dst(r[0] - 7200) else 7200),) + tuple(r[1:]) for r in rows)
    wk = collections.Counter(dt.datetime.fromtimestamp(b[0], dt.UTC).hour for a, b in zip(out, out[1:]) if b[0] - a[0] > 36 * 3600)
    print(sym, len(out), dt.datetime.fromtimestamp(out[0][0], dt.UTC), dt.datetime.fromtimestamp(out[-1][0], dt.UTC), dict(drops), "week-open UTC hours", wk.most_common(3))
    for tf, s in [("M15", 900), ("H1", 3600)]:
        agg = {}
        for t, o, h, l, c in out:
            k = t - t % s; a = agg.get(k)
            if a is None: agg[k] = [o, h, l, c]
            else: a[1] = max(a[1], h); a[2] = min(a[2], l); a[3] = c
        with open(f"/home/claude/data/csv/FX_{sym}_{tf}.csv", "w") as f:
            for k in sorted(agg): f.write("%d,%.5f,%.5f,%.5f,%.5f,0\n" % (k, *agg[k]))
