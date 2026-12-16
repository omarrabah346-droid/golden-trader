#!/usr/bin/env python3
"""يتحقق إن GitHub Pages ما راح ينشر ملفات SQL أو النسخ الاحتياطية أو تقارير/اختبارات، وإن صفحات الموقع باقية.
يحاكي قاعدة exclude بتاع Jekyll على ملفات المستودع (git ls-files + الملفات الجديدة).
الاستخدام: python3 tests/pages/check_pages_exclude.py            (فحص محلي)
          python3 tests/pages/check_pages_exclude.py --urls     (يطبع روابط للفحص بعد النشر: لازم ترجع 404)"""
import subprocess, sys, fnmatch, re, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[2]
cfg = (ROOT / "_config.yml").read_text(encoding="utf-8")
EX = [l.strip()[2:].strip() for l in cfg.splitlines() if l.strip().startswith("- ")]
files = subprocess.check_output(["git", "ls-files", "--cached", "--others", "--exclude-standard"], cwd=ROOT, text=True).split()
def excluded(p):
    parts = p.split("/")
    if any(x.startswith((".", "_")) for x in parts): return True      # افتراضي Jekyll
    return any(p == e or p.startswith(e.rstrip("/") + "/") or fnmatch.fnmatch(p, e) for e in EX)
pub = [f for f in files if not excluded(f)]
BAD = re.compile(r"\.(sql|sql\.gz|dump|bak|py|pyc|ps1|md|csv|ts)$|(^|/)(backup|backups|migrations|migrations_pending|results)(/|$)", re.I)
leak = [f for f in pub if BAD.search(f)]
MUST = ["index.html", "app.html", "app.js", "app.css", "broker-admin.html", "academy.html", "arena.html", "tools/index.html",
        "engine-core/vx-core-loader.js", "engine-core/vx-signal-core.js", "vx-supabase.js", "CNAME", "sw.js", "manifest.webmanifest",
        "media/comp-8itxaj.jpg", "media/comp-8itxaj.webp", "learn/index.html", "partners/index.html", "go/index.html"]
gone = [m for m in MUST if m in files and m not in pub]
if "--urls" in sys.argv:
    for f in [x for x in files if excluded(x) and not x.startswith((".", "_"))][:400]: print("https://albashafx.com/" + f)
    sys.exit(0)
print(f"ملفات المستودع: {len(files)} · تنشر: {len(pub)} · مستثناة: {len(files) - len(pub)}")
print("تسريب:", leak or "لا شيء"); print("صفحات أساسية انشالت بالغلط:", gone or "لا شيء")
if "--list" in sys.argv: print("\n".join(f for f in pub if not re.search(r"\.(html|js|css|jpg|png|webp|ico|mp4|webmanifest|txt|xml|svg|woff2?)$", f)))
sys.exit(1 if leak or gone else 0)
