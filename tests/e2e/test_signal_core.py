"""(8) الواجهة والمحرك نفس النواة: engine-core/vx-signal-core يتحمل بالمتصفح ويعطي نفس نتائج Node."""
import json, subprocess, pathlib
from test_vexora import open_page, ROOT

CASES = [
    {"plan": {"side": "buy", "order_type": "market", "entry": 100, "sl": 99, "tp1": 101, "tp2": 102, "tp3": 103, "sig_time": 0, "tfSec": 300},
     "cs": [[0,100,100,100,100],[300,100,101.2,99.9,101],[600,101,101,99.8,99.9]], "opts": {}},
    {"plan": {"side": "sell", "order_type": "market", "entry": 100, "sl": 101, "tp1": 99, "tp2": 98, "tp3": 97, "sig_time": 0, "tfSec": 3600},
     "cs": [[0,99.5,101.5,99.4,101],[3600,101,101.2,100.5,101]], "opts": {"publishTime": 960}},
    {"plan": {"side": "buy", "order_type": "limit", "entry": 99.5, "sl": 98.5, "tp1": 100.5, "tp2": 101.5, "tp3": 102.5, "sig_time": 0, "tfSec": 300},
     "cs": [[0,100,100,100,100],[300,100,100.2,99.4,100],[600,100,102.6,99.9,102.5]], "opts": {"spread": 0.05}},
]

def node_results():
    js = ("import * as C from %s; const K=%s; console.log(JSON.stringify(K.map(k=>{const cs=k.cs.map(b=>({time:b[0],open:b[1],high:b[2],low:b[3],close:b[4]}));"
          "const t=C.track(k.plan,cs,k.opts);return [t.state,t.best,t.r,C.classify(t).status]})))") % (
        json.dumps((pathlib.Path(ROOT) / "engine-core/vx-signal-core.mjs").as_uri()), json.dumps(CASES))
    return json.loads(subprocess.check_output(["node", "--input-type=module", "-e", js], text=True))

def test_browser_core_matches_node_and_files_identical(browser, base):
    a = (pathlib.Path(ROOT) / "engine-core/vx-signal-core.mjs").read_bytes()
    assert a == (pathlib.Path(ROOT) / "engine-core/vx-signal-core.js").read_bytes()
    assert a == (pathlib.Path(ROOT) / "supabase/functions/albasha-engine/vx-signal-core.mjs").read_bytes()
    ctx, pg, mock, errors = open_page(browser, base, "app.html", w=1366, h=900)
    pg.wait_for_function("window.VXCore && typeof window.VXCore.track === 'function'", timeout=10000)
    got = pg.evaluate("""K => K.map(k => { const cs = k.cs.map(b => ({time:b[0],open:b[1],high:b[2],low:b[3],close:b[4]}));
        const t = VXCore.track(k.plan, cs, k.opts); return [t.state, t.best, t.r, VXCore.classify(t).status]; })""", CASES)
    assert got == node_results()
    # ماسح الواجهة نفسه (داخل IIFE) مختبر بـ tests/unit/client_scanner.test.mjs على app.js الحقيقي
    assert not [e for e in errors if "VXCore" in e or "vx-signal-core" in e], errors
    ctx.close()
