import sys, json, numpy as np; sys.path.insert(0, sys.argv[1])
from vxlab.signals import SignalWorker
tf, sec, csv, ref, t0 = sys.argv[2], int(sys.argv[3]), sys.argv[4], sys.argv[5], int(sys.argv[6])
a = np.loadtxt(csv, delimiter=","); W = SignalWorker()
R = {int(x["t"]) for x in json.load(open(ref))["trades"] if int(x["t"]) >= t0}
got = set(); i0 = int(np.searchsorted(a[:, 0], t0))
for i in range(i0, len(a)):
    for s in W.signals(tf, a[i, 0] + sec, a[max(0, i - 999):i + 1]):
        if s["ok"]: got.add(int(s["time"]))
W.close(); last = a[-1, 0]
R = {t for t in R if t <= last}
print(tf, "ref", len(R), "got", len(got), "match", len(R & got), "missing", sorted(R - got)[:5], "extra", sorted(got - R)[:5])
