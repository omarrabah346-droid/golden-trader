"""السلسلة: الإضافة فقط، التعديل والحذف ممنوعان، والتلاعب الخارجي ينكشف."""
import sys, tempfile, pathlib; sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from vxlab.store import Store
p = tempfile.mktemp(suffix=".db"); s = Store(p)
for i in range(5): s.append("decision", {"i": i})
assert s.verify()["ok"] and s.verify()["n"] == 5
for q in ("UPDATE chain SET body='{}' WHERE seq=2", "DELETE FROM chain WHERE seq=3"):
    try: s.db.execute(q); raise SystemExit("FAIL: " + q)
    except Exception as e: assert "append-only" in str(e)
s.db.execute("DROP TRIGGER chain_no_delete"); s.db.execute("DELETE FROM chain WHERE seq=5"); assert s.verify()["ok"]   # حذف الأخير ما ينكشف بالسلسلة وحدها...
s2 = Store(p); assert s2.head()[0] == 4                                                                                     # ...لهذا ملف رأس السلسلة اليومي (head-*.txt) يثبت الطول
s.db.execute("DROP TRIGGER chain_no_update"); s.db.execute("UPDATE chain SET body='{\"i\":9}' WHERE seq=2"); assert not s.verify()["ok"]
print("test_store OK")
