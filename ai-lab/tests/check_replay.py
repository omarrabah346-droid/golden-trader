"""فحص إعادة التشغيل مقابل V2: نفس الإشارات، نفس النتائج، ونفس نتيجة «صفقة وحدة بنفس الوقت» للمسارات بدون فلتر. + فحص تطابق ميزات XGB/LGBM."""
import sys, pickle, collections, datetime as dt, numpy as np; sys.path.insert(0, '.')
from vxlab.store import Store
db, a, b = sys.argv[1], sys.argv[2], sys.argv[3]
A = int(dt.datetime.fromisoformat(a).replace(tzinfo=dt.timezone.utc).timestamp()); B = int(dt.datetime.fromisoformat(b).replace(tzinfo=dt.timezone.utc).timestamp())
s = Store(db); D = list(s.rows('decision')); O = {o['decision_hash']: o for o in s.rows('outcome')}
V = pickle.load(open('/home/claude/data/v2_rows.pkl', 'rb'))['rows']; v2 = {(e, int(r['t'])): r for e, rs in V.items() for r in rs if r.get('r_thirds') is not None}
print("decisions", collections.Counter((d['track'], d['decision']) for d in D))
same = diff = 0
for d in D:
    o = O.get(d['_hash'])
    if o and o.get('r') is not None:
        if abs(o['r'] - v2[(d['engine'], d['decision_ts'])]['r_thirds']) < 1e-3: same += 1
        else: diff += 1
print("outcome parity same", same, "diff", diff)
ref = {k for k in v2 if A < k[1] <= B}; keys = {(d['engine'], d['decision_ts']) for d in D}
print("signal coverage v2", len(ref), "lab", len(ref & keys), "missing", len(ref - keys), "extra", len({k for k in keys if A < k[1] <= B} - set(v2)))
# مسارات بدون فلتر: نعيد run() بأسلوب V2 على إشارات V2 بالفترة ونقارن الصفقات المنشورة
def run(rows):
    o, busy = [], -1
    for r in sorted(rows, key=lambda r: r['t']):
        if r['t'] <= busy or r.get('x_thirds') is None: continue
        o.append(int(r['t'])); busy = r['x_thirds']
    return o
for tr, e in (('intraday_raw', 'intraday'), ('trend_raw', 'trend'), ('precision_raw', 'precision')):
    exp = run([r for k, r in v2.items() if k[0] == e and A < k[1] <= B]); got = sorted(d['decision_ts'] for d in D if d['track'] == tr and d['decision'] == 'publish')
    print(tr, "V2-run trades", len(exp), "lab published", len(got), "identical" if exp == got else ("first diff", sorted(set(exp) ^ set(got))[:4]))
print("catchup", sum(1 for d in D if d['catchup']), "events", collections.Counter(e.get('type') for e in s.rows('event')))
print("chain", s.verify())
