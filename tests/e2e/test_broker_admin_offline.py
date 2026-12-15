"""broker-admin.html: إذا مكتبة Supabase ما تحمّلت، الصفحة تبين رسالة واضحة وزر إعادة محاولة بدل ما تنكسر بصمت."""

def _open(browser, base, block):
    ctx = browser.new_context(); pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    def route(r):
        u = r.request.url
        if block and u.endswith("vx-supabase.js"): return r.abort()
        if "supabase.co" in u: return r.fulfill(status=200, content_type="application/json", body="{}")
        return r.continue_()
    pg.route("**/*", route)
    pg.goto(base + "/broker-admin.html"); pg.wait_for_timeout(800)
    return ctx, pg, errs

def test_library_blocked_shows_message(browser, base):
    ctx, pg, errs = _open(browser, base, True)
    assert "تعذّر تحميل مكتبة الاتصال" in pg.inner_text("#root")
    assert pg.locator("#root button", has_text="إعادة المحاولة").count() == 1
    assert errs == [], errs
    ctx.close()

def test_library_ok_unchanged(browser, base):
    ctx, pg, errs = _open(browser, base, False)
    assert "سجّل دخولك" in pg.inner_text("#root")
    assert errs == [], errs
    ctx.close()
