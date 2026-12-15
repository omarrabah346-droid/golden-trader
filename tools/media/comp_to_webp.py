#!/usr/bin/env python3
"""VEXORA · ضغط صور المسابقات إلى WebP (أقل من 400KB لكل صورة) مع الاحتفاظ بالأصول.
الاستخدام: python3 tools/media/comp_to_webp.py media/comp-*.jpg [--max-kb 400] [--max-w 1600]
- يكتب <الاسم>.webp جنب الأصل، وما يحذف ولا يعدّل الأصل أبداً.
- يبدأ بجودة 82 وينزل خطوة 4 لحد 50، وإذا بعده أكبر يصغّر العرض 10% ويعيد.
- يطبع JSON بالأحجام والأبعاد وبصمة SHA-256 للأصل والناتج."""
import sys, os, io, json, hashlib, argparse
from PIL import Image

def sha(b): return hashlib.sha256(b).hexdigest()[:16]

def encode(im, max_kb, max_w):
    w = min(im.width, max_w)
    while w >= 400:
        cur = im if w == im.width else im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
        for q in range(82, 49, -4):
            buf = io.BytesIO(); cur.save(buf, "WEBP", quality=q, method=6)
            if buf.tell() <= max_kb * 1024: return buf.getvalue(), q, cur.size
        w = int(w * 0.9)
    raise SystemExit("ما گدرت أوصل للحجم المطلوب")

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("files", nargs="+"); ap.add_argument("--max-kb", type=int, default=400); ap.add_argument("--max-w", type=int, default=1600)
    a = ap.parse_args(); out = []
    for f in a.files:
        raw = open(f, "rb").read(); im = Image.open(io.BytesIO(raw)); im.load()
        im = im.convert("RGBA") if im.mode in ("RGBA", "LA", "P") and "transparency" in im.info or im.mode in ("RGBA", "LA") else im.convert("RGB")
        data, q, size = encode(im, a.max_kb, a.max_w)
        dst = os.path.splitext(f)[0] + ".webp"
        if os.path.abspath(dst) == os.path.abspath(f): raise SystemExit("الناتج راح يكتب فوق الأصل: " + f)
        open(dst, "wb").write(data)
        assert open(f, "rb").read() == raw, "الأصل تغيّر!"
        out.append({"src": f, "src_kb": round(len(raw) / 1024), "src_sha": sha(raw), "dst": dst, "dst_kb": round(len(data) / 1024),
                    "dst_sha": sha(data), "quality": q, "size": list(size), "saved_pct": round(100 - 100 * len(data) / len(raw))})
    print(json.dumps(out, ensure_ascii=False, indent=1))

if __name__ == "__main__": main()
