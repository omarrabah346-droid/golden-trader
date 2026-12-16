"""VEXORA AI LAB — نقطة التشغيل.
  python run_lab.py live      تشغيل مباشر من MT5 + اللوحة على http://127.0.0.1:8787 (نسخة وحدة فقط)
  python run_lab.py replay --start 2026-10-01 --end 2026-12-09 [--outage 2026-11-03T08:00/2026-11-04T14:00] --db demo.db
  python run_lab.py verify [--db ...]   تحقق من سلسلة البصمات
  python run_lab.py serve  [--db ...]   اللوحة فقط
وضع تجريبي: ما يرسل شي لأي جهة، ولا يتصل بـ Supabase أو خادم البث، ولا ينفّذ صفقات."""
import argparse, sys, time, datetime as dt, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from vxlab.common import DATA
def ts(s): return int(dt.datetime.fromisoformat(s).replace(tzinfo=dt.timezone.utc).timestamp())
def main():
    ap = argparse.ArgumentParser(); ap.add_argument("cmd", choices=["live", "replay", "verify", "serve"]); ap.add_argument("--db"); ap.add_argument("--start"); ap.add_argument("--end")
    ap.add_argument("--outage", action="append", default=[]); ap.add_argument("--no-fm", action="store_true"); ap.add_argument("--port", type=int, default=8787)
    ap.add_argument("--symbol", default="XAUUSD"); ap.add_argument("--terminal"); ap.add_argument("--data-root", default="/home/claude/data")
    a = ap.parse_args(); db = pathlib.Path(a.db) if a.db else DATA / "lab.db"
    from vxlab.runner import load_rules
    if a.cmd == "verify":
        from vxlab.store import Store; print(Store(db).verify()); return
    if a.cmd == "serve":
        from vxlab.server import serve; R, _ = load_rules(False); serve(db, R, a.port); print(f"اللوحة: http://127.0.0.1:{a.port}"); 
        while True: time.sleep(3600)
    from vxlab.runner import Lab, run_forever
    from vxlab.fm import FMRunner
    if a.cmd == "live":
        from vxlab.server import serve; R, _ = load_rules(True)
        try: srv = serve(db, R, a.port)
        except OSError: sys.exit("نسخة ثانية شغّالة أصلاً (المنفذ محجوز) — خروج.")
        from vxlab.sources import MT5Source
        lab = Lab(MT5Source(a.symbol, a.terminal), db, fm=None if a.no_fm else FMRunner())
        lab.st.append("event", dict(type="runner_start", at=int(time.time()), mode="live"))
        print(f"VEXORA AI LAB شغّال · اللوحة: http://127.0.0.1:{a.port}"); run_forever(lab)
    if a.cmd == "replay":
        from vxlab.sources import ReplaySource, SourceDown
        outs = [tuple(ts(x) for x in o.split("/")) for o in a.outage]; t0, t1 = ts(a.start), ts(a.end)
        src = ReplaySource(f"{a.data_root}/csv/XAUALL_M15.csv", f"{a.data_root}/csv/XAUALL_H1.csv", f"{a.data_root}/m1_INF.npy", t0, outs)
        lab = Lab(src, db, fm=None if a.no_fm else FMRunner(), check_code=False)
        lab.st.append("event", dict(type="runner_start", at=int(time.time()), mode="replay", start=a.start, end=a.end, outages=a.outage))
        down = None; t = t0; t_start = time.time()
        while t <= t1:
            src.clock = t
            try:
                lab.step()
                if down is not None: lab.st.append("event", dict(type="source_up", down_from=down, up_at=t, simulated=True)); down = None
            except SourceDown as e:
                if down is None: down = t; lab.st.append("event", dict(type="source_down", at=t, why=str(e), simulated=True))
            t += 900
        print("replay done", round(time.time() - t_start), "s", lab.st.verify())
main()
