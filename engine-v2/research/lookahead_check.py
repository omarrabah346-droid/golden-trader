"""VEXORA v2 · كشف تسرب المستقبل (على طريقة Freqtrade lookahead-analysis):
1) القطع: نبني المؤشرات والتقييم وحالة السوق على بيانات مقطوعة عند نقطة، ونقارن بالبيانات الكاملة لكل شمعة قبل النقطة.
2) التشويش: نستبدل كل الشموع بعد النقطة ببيانات عشوائية، ولازم ما يتغير شي قبلها."""
import numpy as np, tempfile, os, sys, csv
import features as F
SRC = "/home/claude/data/csv/XAUALL_H1.csv"
rows = [r for r in csv.reader(open(SRC))]
full = F.Feat(SRC, 3600); rng = np.random.default_rng(7); bad = 0; checked = 0
def write(rs):
    f = tempfile.mktemp(suffix=".csv"); open(f, "w").write("\n".join(",".join(r) for r in rs)); return f
for trial in range(3):
    cut = int(rng.integers(5000, len(rows) - 2000))
    trunc = write(rows[:cut + 1])
    pert = rows[:cut + 1] + [[r[0]] + [f"{float(x) * (1 + rng.normal(0, 0.01)):.3f}" for x in r[1:5]] + [r[5]] for r in rows[cut + 1:]]
    for r in pert[cut + 1:]:
        o, h, l, c = map(float, r[1:5]); r[2] = f"{max(o, h, l, c):.3f}"; r[3] = f"{min(o, h, l, c):.3f}"
    pf = write(pert)
    for name, path in (("truncate", trunc), ("perturb", pf)):
        G = F.Feat(path, 3600); os.remove(path)
        for i in rng.integers(300, cut + 1, 400):
            i = int(i); side = 1 if rng.random() < .5 else -1; e = float(full.d["c"][i]); sl = e - side * 2 * full.atr[i]; tp2 = e + side * 4 * full.atr[i]
            a = full.score(i, side, e, sl, tp2)[:2]; b = G.score(i, side, e, sl, tp2)[:2]
            ra, rb = full.regime(i), G.regime(i); checked += 1
            if a != b or ra != rb or abs(full.atr[i] - G.atr[i]) > 1e-9: bad += 1
        print(name, "cut", cut, "ok so far, mismatches:", bad)
print("checked", checked, "mismatches", bad)
sys.exit(1 if bad else 0)
