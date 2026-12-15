"""مراجعة شاملة للأقسام (وضع تجريبي معزول، حساب مدير): كل مسار داخل المنصة + صفحات الموقع، على الهاتف والكمبيوتر.
الشرط: ما أكو أخطاء JavaScript، وما أكو تمرير أفقي، والقسم المطلوب ظاهر. الناسخ مستثنى من المراجعة حسب طلب المالك."""
import pytest
from test_staging import _demo_ctx, _signup

ROUTES = ["", "trades", "deep", "profile", "admin", "rewards", "chart", "settings", "record", "calendar", "inbox", "ai", "strategy",
          "scanner", "risk", "comp", "growth", "growth/marketing-ai", "news", "partners", "admin/news", "admin/partners", "broker-help",
          "journal", "radar", "winrate", "zones", "forecast", "brief", "path", "help", "crm", "ops", "bi", "compliance"]
# بالاختبار المعزول مكتبة supabase-js محجوبة عمداً، فرسائلها المتوقعة (SB_LOAD / createClient) ما تنحسب كأخطاء صفحة
EXPECTED = ("SB_LOAD", "reading 'createClient'")
PAGES = ["academy.html", "live.html", "clips.html", "challenge.html", "business.html", "growth.html", "free-tools.html",
         "learn-trading.html", "u.html", "broker-admin.html", "trading-stars/index.html"]

@pytest.mark.parametrize("w,h", [(390, 844), (1366, 900)])
def test_all_app_sections_and_pages(browser, base, w, h):
    ctx, pg, errs = _demo_ctx(browser, w=w, h=h)
    _signup(pg, base, "app.html#signup", "Owner Sweep", "owner@sweep.local")
    bad = []
    redirects = {}
    for r in ROUTES:
        n0 = len(errs)
        if "/app.html" not in pg.url:                       # قسم سابق ينقل لصفحة مستقلة (مثل partners.html): نرجع للمنصة
            pg.goto(base + "app.html"); pg.wait_for_selector("#app:not([hidden])", timeout=10000)
        pg.evaluate(f"location.hash = {r!r}")
        pg.wait_for_timeout(900)
        if "/app.html" not in pg.url:
            redirects[r] = pg.url.split("/")[-1]
            ovx = pg.evaluate("Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)-innerWidth")
            if ovx > 1 or len(errs) > n0: bad.append((f"#{r} → {redirects[r]}", ovx, errs[n0:][:2]))
            continue
        ovx = pg.evaluate("Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)-innerWidth")
        vis = pg.evaluate("[...document.querySelectorAll('#app [id$=View]')].filter(e=>!e.hidden&&e.offsetHeight>0).length")
        if ovx > 1 or len(errs) > n0 or vis == 0:
            bad.append((f"#{r}", ovx, vis, errs[n0:][:2]))
    for p in PAGES:
        n0 = len(errs)
        resp = pg.goto(base + p); pg.wait_for_timeout(900)
        ovx = pg.evaluate("Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)-innerWidth")
        new = [e for e in errs[n0:] if not any(x in e for x in EXPECTED)]
        if (resp and resp.status >= 400) or ovx > 1 or new:
            bad.append((p, resp.status if resp else None, ovx, errs[n0:][:2]))
    ctx.close()
    print('redirects', redirects)
    assert not bad, bad
