"""خادم اللوحة المحلي (للقراءة فقط) على 127.0.0.1 — ما يستقبل أي أمر ولا يعدّل شي.
يقدّم ai-lab.html و /api/state. يسمح بالقراءة من صفحة لوحة المالك (albashafx.com) على نفس الجهاز فقط."""
import json, time, datetime as dt, collections, threading, http.server, socketserver
from .common import ROOT
from .store import Store
ALLOWED_ORIGINS = {"https://albashafx.com", "https://www.albashafx.com", "http://127.0.0.1:8787", "http://localhost:8787"}
TRACK_SIBLING = {"intraday_xgb": "intraday_raw", "intraday_chronos": "intraday_raw"}
def _d(t): return dt.datetime.fromtimestamp(t, dt.timezone.utc)
def agg(rs):
    if not rs: return dict(n=0)
    w = sum(1 for x in rs if x > 0); gp = sum(x for x in rs if x > 0); gl = -sum(x for x in rs if x < 0)
    eq = 0; pk = 0; dd = 0; ls = cur = 0
    for x in rs:
        eq += x; pk = max(pk, eq); dd = max(dd, pk - eq); cur = cur + 1 if x < 0 else 0; ls = max(ls, cur)
    return dict(n=len(rs), wins=w, losses=sum(1 for x in rs if x < 0), wr=round(w / len(rs), 3), net=round(sum(rs), 2), pf=round(gp / gl, 2) if gl > 0 else None, maxdd=round(dd, 2), max_loss_streak=ls)
def state(db_path, rules):
    st = Store(db_path); dec, out, ev, gen = [], {}, [], []
    for r in st.rows():
        k = r["_kind"]
        if k == "decision": dec.append(r)
        elif k == "outcome": out[r["decision_hash"]] = r
        elif k == "event": ev.append(r)
        elif k == "genesis": gen.append(r)
    tracks = {}
    for t in rules["tracks"]:
        D = [d for d in dec if d["track"] == t["id"]]
        pub = [d for d in D if d["decision"] == "publish"]; blk = [d for d in D if d["decision"] == "block"]
        closed = sorted([(d, out[d["_hash"]]) for d in pub if d["_hash"] in out and out[d["_hash"]].get("r") is not None], key=lambda x: x[1]["exit_t"])
        live_only = [(d, o) for d, o in closed if not d.get("catchup")]
        per = {"day": collections.defaultdict(list), "week": collections.defaultdict(list), "month": collections.defaultdict(list)}
        for d, o in closed:
            x = _d(o["exit_t"]); per["day"][x.strftime("%Y-%m-%d")].append(o["r"]); per["week"][x.strftime("%G-W%V")].append(o["r"]); per["month"][x.strftime("%Y-%m")].append(o["r"])
        bc = [(d, out[d["_hash"]]) for d in blk if d["_hash"] in out and out[d["_hash"]].get("r") is not None]
        sib = TRACK_SIBLING.get(t["id"]); subs = []
        if sib:
            sibmap = {d["signal_key"]: d["decision"] for d in dec if d["track"] == sib}
            subs = [d for d in pub if sibmap.get(d["signal_key"]) == "skip_busy"]
        sub_closed = [out[d["_hash"]]["r"] for d in subs if d["_hash"] in out and out[d["_hash"]].get("r") is not None]
        tracks[t["id"]] = dict(name=t["name"], engine=t["engine"], filter=t["filter"], summary=agg([o["r"] for _, o in closed]), summary_live_only=agg([o["r"] for _, o in live_only]),
            periods={k: {p: agg(v) for p, v in sorted(m.items())} for k, m in per.items()},
            counts=dict(signals=len(D), published=len(pub), blocked=len(blk), skip_busy=sum(1 for d in D if d["decision"] == "skip_busy"), skip_risk=sum(1 for d in D if d["decision"] == "skip_risk"), errors=sum(1 for d in D if d["decision"] == "error"), catchup=sum(1 for d in D if d.get("catchup"))),
            open=[dict(key=d["signal_key"], side=d["side"], decision_ts=d["decision_ts"], entry_ref=d["entry_ref"], sl=d["sl"], tps=d["tps"], reasons=d["reasons"]) for d in pub if d["_hash"] not in out],
            blocked=dict(closed=len(bc), losers_blocked=sum(1 for _, o in bc if o["r"] < 0), winners_excluded=sum(1 for _, o in bc if o["r"] > 0), shadow_net=round(sum(o["r"] for _, o in bc), 2), pending=len(blk) - len(bc)),
            substitutes=dict(n=len(subs), closed=len(sub_closed), net=round(sum(sub_closed), 2)))
    recent = []
    for d in dec[-300:][::-1]:
        o = out.get(d["_hash"])
        recent.append(dict(seq=d["_seq"], track=d["track"], engine=d["engine"], key=d["signal_key"], decision_ts=d["decision_ts"], decided_at=d["decided_at"], side=d["side"], entry_ref=d["entry_ref"], sl=d["sl"], tps=d["tps"],
                           decision=d["decision"], reasons=d["reasons"], model=d["model"], catchup=d.get("catchup"), hash=d["_hash"][:12], r=o.get("r") if o else None, exit_t=o.get("exit_t") if o else None, outcome_status=o.get("status") if o else None))
    return dict(generated=int(time.time()), rules=dict(version=rules["version"], frozen_at=rules["frozen_at"], hash=gen[-1]["rules_hash"] if gen else None), chain=st.verify(),
                heartbeat=st.get("heartbeat"), last_close=st.get("last_close"), tracks=tracks, recent=recent,
                events=[dict(seq=e["_seq"], **{k: v for k, v in e.items() if not k.startswith("_") and k != "tb"}) for e in ev if e.get("type") != "precision_armed"][-60:][::-1],
                note="وضع تجريبي (paper). ما تنرسل أي توصية للمشتركين ولا تُنفّذ أي صفقة.")
def serve(db_path, rules, port=8787, host="127.0.0.1"):
    page = (ROOT / "ai-lab.html").read_bytes(); cache = {"t": 0, "body": b""}; lock = threading.Lock()
    class H(http.server.BaseHTTPRequestHandler):
        def log_message(self, *a): pass
        def _cors(self):
            o = self.headers.get("Origin")
            if o in ALLOWED_ORIGINS: self.send_header("Access-Control-Allow-Origin", o); self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Private-Network", "true")
        def do_OPTIONS(self):
            self.send_response(204); self._cors(); self.send_header("Access-Control-Allow-Methods", "GET"); self.end_headers()
        def do_GET(self):
            if self.path in ("/", "/ai-lab.html"):
                self.send_response(200); self.send_header("Content-Type", "text/html; charset=utf-8"); self.end_headers(); self.wfile.write(page); return
            if self.path.startswith("/api/state"):
                with lock:
                    if time.time() - cache["t"] > 5:
                        try: cache["body"] = json.dumps(state(db_path, rules), ensure_ascii=False).encode(); cache["t"] = time.time()
                        except Exception as e: cache["body"] = json.dumps({"error": str(e)}).encode()
                self.send_response(200); self._cors(); self.send_header("Content-Type", "application/json; charset=utf-8"); self.send_header("Cache-Control", "no-store"); self.end_headers(); self.wfile.write(cache["body"]); return
            self.send_response(404); self.end_headers()
    class S(socketserver.ThreadingMixIn, http.server.HTTPServer): daemon_threads = True; allow_reuse_address = True
    srv = S((host, port), H); t = threading.Thread(target=srv.serve_forever, daemon=True); t.start(); return srv
