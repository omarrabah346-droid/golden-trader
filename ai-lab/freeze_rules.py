"""يثبّت قواعد VEXORA AI LAB (نسخة v1): تعريف المسارات الستة + بصمات كل الملفات اللي تأثر على القرار والنتيجة.
المشغّل يرفض الاشتغال إذا تغيّر أي ملف منها. أي تعديل لاحق = lab_rules.v2.json ومقطع سلسلة جديد، والسجلات القديمة تبقى بنسختها."""
import json, hashlib, datetime as dt, pathlib
LAB = pathlib.Path(__file__).resolve().parent; ROOT = LAB.parent
meta = json.load(open(LAB / "models" / "models_meta.json", encoding="utf-8"))
FILES = ["ai-lab/run_lab.py", "ai-lab/lab_signals.mjs", "ai-lab/vxlab/__init__.py", "ai-lab/vxlab/common.py", "ai-lab/vxlab/feats.py", "ai-lab/vxlab/fm.py", "ai-lab/vxlab/runner.py",
         "ai-lab/vxlab/signals.py", "ai-lab/vxlab/sources.py", "ai-lab/vxlab/store.py", "ai-lab/models/xgb_intraday.json", "ai-lab/models/lgbm_router.txt", "ai-lab/models/models_meta.json",
         "ai-lab/vendor/kronos/model/__init__.py", "ai-lab/vendor/kronos/model/kronos.py", "ai-lab/vendor/kronos/model/module.py",
         "ai-lab/vendor/engine/index.ts", "ai-lab/vendor/engine/vx-signal-core.mjs", "engine-v2/research/features.py", "engine-v2/research/exec_model.py",
         "tests/strategy/research/lab.py", "tests/strategy/research/strategies.py"]
R = dict(version="v2", supersedes="v1 (ما اشتغل مباشرة أبداً؛ نفس القواعد، المحرك صار نسخة مجمّدة داخل ai-lab/vendor/engine حتى تعديلات محرك الإنتاج ما توقف المختبر)", frozen_at=dt.datetime.now(dt.timezone.utc).isoformat()[:19] + "Z", mode="paper",
    tracks=[dict(id="intraday_raw", name="Intraday M15 بدون فلتر", engine="intraday", filter="none"),
            dict(id="intraday_xgb", name="Intraday M15 + XGBoost", engine="intraday", filter="xgboost", rule=meta["xgb_intraday"]["rule"], threshold=meta["xgb_intraday"]["threshold"]),
            dict(id="intraday_chronos", name="Intraday M15 + Chronos", engine="intraday", filter="chronos", rule="publish if Chronos-3 median forecast at horizon (16 M15 bars) is in the signal direction (dir > 0)"),
            dict(id="trend_raw", name="Trend H1 بدون فلتر", engine="trend", filter="none"),
            dict(id="precision_raw", name="Precision H1→M15 بدون فلتر", engine="precision", filter="none"),
            dict(id="router_lgbm", name="Router + LightGBM", engine="router", filter="lightgbm", rule=meta["lgbm_router"]["rule"], threshold=meta["lgbm_router"]["threshold"])],
    router_picks=meta["router_picks"],
    execution=dict(model="V2 exec_model (Bid/Ask, spread floor 0.10, slippage 0.10/side, commission 0.07, M1 bar magnifier, stop first)", management="thirds: TP 1R/2R/3R (engine targets for trend/intraday; 1/2/3R for precision), stop to entry after TP1",
                   one_position_per_track=True, blocked_signals="tracked as shadow trades for comparison, never published", catchup="decisions made after an outage are flagged catchup=1 and reported separately"),
    data=dict(source="MetaTrader 5 terminal on the owner's PC (XAUUSD, INFINOX demo by default), converted to UTC (GMT+2/+3 US-DST)", no_paid_services=True, no_external_messages=True),
    acceptance_note="لا يُفعّل أي فلتر للمشتركين قبل 12–18 شهر من البيانات المستقبلية ومراجعة المالك. النتائج تُقارن بالمسار بدون فلتر لنفس الفترة.",
    frozen_files={f: hashlib.sha256(open(ROOT / f, "rb").read().replace(b"\r\n", b"\n")).hexdigest() for f in FILES})
p = LAB / "rules" / "lab_rules.v2.json"; json.dump(R, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
(LAB / "rules" / "lab_rules.v2.sha256").write_text(hashlib.sha256(open(p, "rb").read()).hexdigest() + "  lab_rules.v2.json\n")
print("frozen", len(FILES), "files", (LAB / "rules" / "lab_rules.v2.sha256").read_text())
