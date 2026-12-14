"""VEXORA · نسخة Preview محلية (بدون أي تعديل على الإنتاج).

  python tools/preview/serve.py            # http://localhost:8080/app.html  — وضع Demo (بدون Supabase)
  python tools/preview/serve.py --live     # يستخدم Supabase الحقيقي (قراءة/كتابة ببيانات الإنتاج!) — للتجربة بحذر فقط

وضع Demo (الافتراضي): الخادم يرجّع vx-supabase.js فارغاً، فيشتغل الـ backend التجريبي المدمج
(app-demo.js) ويحفظ كل شي في متصفحك فقط (localStorage). أول حساب تسويه = المالك/المدير.
لا يرسل بريد ولا تيليجرام ولا أي طلب لـ Supabase.
"""
import functools, http.server, os, socketserver, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
LIVE = "--live" in sys.argv
PORT = next((int(a) for a in sys.argv[1:] if a.isdigit()), 8080)


class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_GET(self):
        if not LIVE and self.path.split("?")[0].endswith("/vx-supabase.js"):
            body = b"/* preview: supabase disabled -> demo backend */"
            self.send_response(200); self.send_header("Content-Type", "text/javascript")
            self.send_header("Content-Length", str(len(body))); self.end_headers(); self.wfile.write(body); return
        return super().do_GET()

    def log_message(self, *a):
        pass


socketserver.TCPServer.allow_reuse_address = True
with socketserver.ThreadingTCPServer(("127.0.0.1", PORT), functools.partial(H, directory=ROOT)) as s:
    print(f"VEXORA preview ({'LIVE Supabase' if LIVE else 'DEMO, isolated'}): http://localhost:{PORT}/app.html")
    print("Ctrl+C للإيقاف")
    s.serve_forever()
