"""صفحة مختبر v2: تفتح بدون أخطاء، الشريط التجريبي ظاهر، المحركات والسجل الإجمالي يشتغلون، ومعاينة تيليجرام تجريبية."""
def test_v2_lab(browser, base):
    ctx = browser.new_context(); pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("**/*", lambda r: r.fulfill(status=200, content_type="application/json", body="{}") if "supabase.co" in r.request.url else r.continue_())
    pg.goto(base + "/v2-lab.html"); pg.wait_for_timeout(1500)
    body = pg.inner_text("body")
    assert "وضع تجريبي" in body and "مو نسبة نجاح" in body
    assert "VEXORA Precision" in body and "معامل الربح" in body
    assert "توصية تجريبية" in pg.inner_text(".tg")
    for label in ("Trend · H1", "Intraday · M15", "السجل الإجمالي"):
        pg.get_by_role("button", name=label).click(); pg.wait_for_timeout(200)
        assert "معامل الربح" in pg.inner_text("#root")
    assert errs == [], errs
    ctx.close()
