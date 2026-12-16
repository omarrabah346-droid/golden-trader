# يطلّع قيم التقييم وحالة السوق من نسخة Python لعينات، حتى نقارنها ويا نسخة JS
import sys, json, numpy as np
sys.path.insert(0, "/home/claude/golden-trader/engine-v2/research")
import features as F
f = F.Feat(sys.argv[1], 3600); rng = np.random.default_rng(3); out = []
for i in rng.integers(1000, len(f.t) - 1, 300):
    i = int(i); side = 1 if rng.random() < .5 else -1; e = float(f.d["c"][i]); sl = e - side * 2 * float(f.atr[i]); tp2 = e + side * 4 * float(f.atr[i])
    s, parts, why = f.score(i, side, e, sl, tp2); out.append(dict(i=i, side=side, e=e, sl=sl, tp2=tp2, score=s, parts=parts, regime=f.regime(i), atr=float(f.atr[i])))
json.dump(out, open(sys.argv[2], "w"))
