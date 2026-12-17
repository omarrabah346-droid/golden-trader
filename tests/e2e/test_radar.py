"""رادار السوق (vx-radar.js): 12 تبويب فوق القسم الموجود، «حالة السوق» نفسها بدون تغيير، لوحة المالك للمدير بس. وضع تجريبي معزول."""
import pytest
from test_staging import _demo_ctx, _signup

def _close_popups(pg):
    for _ in range(3):
        pg.evaluate("[...document.querySelectorAll('button')].filter(b=>/^(لاحقاً|إغلاق)$/.test(b.innerText.trim())&&b.offsetParent).forEach(b=>b.click())"); pg.wait_for_timeout(300)

@pytest.mark.parametrize("w,h", [(390, 844), (1366, 900)])
def test_radar_tabs(browser, base, w, h):
    ctx, pg, errs = _demo_ctx(browser, w=w, h=h)
    _signup(pg, base, "app.html#signup", "Owner Radar", f"owner{w}@radar.local"); _close_popups(pg)
    pg.evaluate("location.hash='radar'"); pg.wait_for_selector("#vxrTabs button", timeout=10000)
    assert pg.evaluate("document.querySelectorAll('#vxrTabs button').length") == 12
    pg.wait_for_selector("#v9RdSum", timeout=10000)                       # القسم الأصلي (حالة السوق) شغّال كأول تبويب
    assert pg.evaluate("!document.getElementById('v9RdBody').hidden && document.getElementById('vxrPane').hidden")
    for k in ["breaking", "world", "trump", "gold", "ru_analysts", "global_analysts", "whales", "central_banks", "ranking", "ai_analysis", "calendar", "status"]:
        pg.evaluate(f"document.querySelector('#vxrTabs [data-k={k}]').click()"); pg.wait_for_timeout(500)
        assert pg.evaluate(f"document.querySelector('#vxrTabs [data-k={k}]').getAttribute('aria-selected')") == "true"
        ovx = pg.evaluate("Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)-innerWidth")
        assert ovx <= 1, (k, ovx)
    pg.evaluate("document.querySelector('#vxrTabs [data-k=breaking]').click()"); pg.wait_for_selector("#vxrAdm", timeout=5000)
    assert pg.evaluate("document.querySelectorAll('#vxrPane .vxr-it').length") >= 2
    assert "عاجل جداً" in pg.inner_text("#vxrPane")
    assert not errs, errs
    ctx.close()

def test_radar_no_owner_panel_for_member(browser, base):
    ctx, pg, errs = _demo_ctx(browser)
    _signup(pg, base, "app.html#signup", "Owner", "own@r.local"); _close_popups(pg)
    pg.evaluate("window.VXR_BRIDGE.isAdminUser=()=>false; location.hash='radar'"); pg.wait_for_selector("#vxrTabs button", timeout=10000)
    pg.evaluate("document.querySelector('#vxrTabs [data-k=breaking]').click()"); pg.wait_for_timeout(800)
    assert pg.evaluate("document.querySelectorAll('#vxrPane .vxr-it').length") >= 2
    assert not pg.evaluate("!!document.getElementById('vxrAdm')")
    assert not errs, errs
    ctx.close()
