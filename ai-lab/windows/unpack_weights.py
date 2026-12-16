"""يفك حزم الأوزان (vxm_bundle_part1..4.bin) اللي نزلت بمجلد التنزيلات إلى مجلد الأوزان، ويتحقق من الأحجام.
الأوزان من Hugging Face (Apache-2.0 / MIT): Chronos-3 small، TimesFM 2.5، Kronos-mini/small + tokenizers."""
import json, struct, os, sys, shutil, pathlib
src = pathlib.Path(sys.argv[1]); out = pathlib.Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True); got = {}
for k in range(1, 5):
    p = src / f"vxm_bundle_part{k}.bin"
    if not p.exists(): sys.exit(f"ناقص: {p}")
    with open(p, "rb") as f:
        n = struct.unpack("<Q", f.read(8))[0]; man = json.loads(f.read(n))
        for s in man:
            d = out / s["repo"].replace("/", "__"); d.mkdir(exist_ok=True); q = d / s["file"]
            with open(q, "r+b" if q.exists() else "wb") as g: g.seek(s["off"]); g.write(f.read(s["len"]))
            got[q] = s["size"]
bad = [str(q) for q, sz in got.items() if q.stat().st_size != sz]
shutil.copy(pathlib.Path(__file__).resolve().parents[1] / "models" / "chronos3_config.json", out / "amazon__chronos-3-small" / "config.json")
print("ملفات:", len(got), "| أخطاء الحجم:", bad or "لا شيء")
sys.exit(1 if bad else 0)
