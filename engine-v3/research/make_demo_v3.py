"""يولّد بيانات صفحة المراجعة v3-lab.html من نتائج V3 (بدون أي بيانات حساسة)."""
import json, datetime as dt
D = "/home/claude/data/"
res = json.load(open(D + "v3_results.json")); acc = json.load(open(D + "v3_diracc.json")); sl = json.load(open(D + "v3_sltp.json"))
rsrc = {}
for m in ("chronos3", "timesfm25", "kronos_mini", "kronos_small", "chronos3_mv"):
    try: rsrc[m] = json.load(open(D + f"v3_fm_{m}_res.json"))
    except FileNotFoundError: pass
def slim(v):
    b, k = v["base"], v["kept"]
    return dict(base=dict(n=b.get("n"), wr=b.get("wr"), pf=b.get("pf"), net=b.get("net"), maxdd=b.get("maxdd"), mls=b.get("max_loss_streak")),
                kept=dict(n=k.get("n"), wr=k.get("wr"), pf=k.get("pf"), net=k.get("net"), maxdd=k.get("maxdd"), mls=k.get("max_loss_streak")),
                share=v["share_published"], lb=v["losers_blocked"], we=v["winners_excluded"], p=v["p_perm"], months=k.get("months", {}), base_months=b.get("months", {}))
out = dict(generated=dt.datetime.now(dt.timezone.utc).isoformat()[:19] + "Z", protocol_commit=res["protocol_commit"],
           clean={k: dict(slim(v), holm=res["holm"].get(k)) for k, v in res["B_clean"].items()},
           wf={k: dict(slim(v), holm=res["holm"].get(k), yb=v.get("years_better"), yt=v.get("years_total")) for k, v in res["A_wf_ml_basefeatures"].items()},
           passed_step1=res["passed_step1_clean"], passed_all=res["passed_all_with_holm"], robustness=res.get("robustness", {}),
           diracc=acc, sltp=sl, resources=rsrc, coverage=res["fm_coverage_clean"], n_tests=res["n_tests"])
json.dump(out, open("/home/claude/golden-trader/engine-v3/demo/v3_demo.json", "w"), ensure_ascii=False)
print(len(out["clean"]), len(out["wf"]))
