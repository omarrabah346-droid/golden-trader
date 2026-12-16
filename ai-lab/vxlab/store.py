"""تخزين دائم محلي (SQLite) بسلسلة بصمات: كل قرار ونتيجة يحملان بصمة السابق. التعديل والحذف ممنوعان بمشغّلات (triggers)،
وأي تلاعب بالملف من خارج البرنامج يكسر السلسلة ويظهر بالتحقق. القرار ينكتب **قبل** حساب نتيجته؛ النتيجة سجل منفصل لاحق."""
import sqlite3, json, hashlib, time, shutil, datetime as dt, pathlib
SCHEMA = """
PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;
CREATE TABLE IF NOT EXISTS chain(seq INTEGER PRIMARY KEY, kind TEXT NOT NULL, body TEXT NOT NULL, created_at INTEGER NOT NULL, prev_hash TEXT NOT NULL, hash TEXT NOT NULL UNIQUE);
CREATE TRIGGER IF NOT EXISTS chain_no_update BEFORE UPDATE ON chain BEGIN SELECT RAISE(ABORT, 'chain is append-only'); END;
CREATE TRIGGER IF NOT EXISTS chain_no_delete BEFORE DELETE ON chain BEGIN SELECT RAISE(ABORT, 'chain is append-only'); END;
CREATE TABLE IF NOT EXISTS state(k TEXT PRIMARY KEY, v TEXT);
CREATE INDEX IF NOT EXISTS chain_kind ON chain(kind);
"""
GENESIS = "0" * 64
def canon(o): return json.dumps(o, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
def h(prev, kind, body_s, created): return hashlib.sha256(f"{prev}|{kind}|{created}|{body_s}".encode()).hexdigest()
class Store:
    def __init__(self, path):
        self.path = pathlib.Path(path); self.path.parent.mkdir(parents=True, exist_ok=True)
        self.db = sqlite3.connect(str(self.path), timeout=30, isolation_level=None, check_same_thread=False); self.db.executescript(SCHEMA)
    def head(self):
        r = self.db.execute("SELECT seq, hash FROM chain ORDER BY seq DESC LIMIT 1").fetchone(); return r or (0, GENESIS)
    def append(self, kind, body):
        """kind: genesis | decision | outcome | event"""
        self.db.execute("BEGIN IMMEDIATE")
        try:
            seq, prev = self.head(); s = canon(body); now = int(time.time()); hx = h(prev, kind, s, now)
            self.db.execute("INSERT INTO chain(seq, kind, body, created_at, prev_hash, hash) VALUES (?,?,?,?,?,?)", (seq + 1, kind, s, now, prev, hx))
            self.db.execute("COMMIT"); return hx
        except Exception:
            self.db.execute("ROLLBACK"); raise
    def rows(self, kind=None, since_seq=0):
        q = "SELECT seq, kind, body, created_at, hash FROM chain WHERE seq > ?" + (" AND kind = ?" if kind else "") + " ORDER BY seq"
        for seq, k, b, c, hx in self.db.execute(q, (since_seq, kind) if kind else (since_seq,)):
            d = json.loads(b); d["_seq"] = seq; d["_kind"] = k; d["_at"] = c; d["_hash"] = hx; yield d
    def verify(self):
        prev = GENESIS; n = 0
        for seq, k, b, c, p, hx in self.db.execute("SELECT seq, kind, body, created_at, prev_hash, hash FROM chain ORDER BY seq"):
            n += 1
            if seq != n or p != prev or h(prev, k, b, c) != hx: return dict(ok=False, broken_at=seq, n=n)
            prev = hx
        return dict(ok=True, n=n, head=prev)
    def get(self, k, default=None):
        r = self.db.execute("SELECT v FROM state WHERE k=?", (k,)).fetchone(); return json.loads(r[0]) if r else default
    def set(self, k, v): self.db.execute("INSERT INTO state(k, v) VALUES(?, ?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", (k, json.dumps(v)))
    def daily_backup(self, folder, keep=30):
        """نسخة يومية من القاعدة + ملف رأس السلسلة (للتثبيت الخارجي إذا تحب: تقدر تحفظه بأي مكان)."""
        folder = pathlib.Path(folder); folder.mkdir(parents=True, exist_ok=True); day = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d")
        dst = folder / f"lab-{day}.db"
        if not dst.exists():
            b = sqlite3.connect(str(dst)); self.db.backup(b); b.close()
            seq, hx = self.head(); (folder / f"head-{day}.txt").write_text(f"{day} seq={seq} head={hx}\n", encoding="utf-8")
            for old in sorted(folder.glob("lab-*.db"))[:-keep]: old.unlink()
            return str(dst)
