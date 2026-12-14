"""VEXORA staging flows (isolated). Two backends, both without production data:

1. Demo backend built into app.js (localStorage) for whole-user journeys:
   referral -> signup -> onboarding -> admin approval -> gift (VIP) -> member unlocked.
2. Real supabase-js client against a local mock of the Supabase REST/Auth API, with a fake signed-in session,
   to exercise production code paths that the demo backend does not cover (broker card, session-gated RPCs).

No email, Telegram, payment or broker call leaves the machine.
"""
import base64, json, time
from test_vexora import Mock, open_page


def _demo_ctx(browser, w=1366, h=900):
    ctx = browser.new_context(viewport={"width": w, "height": h})
    ctx.route("**/*", Mock(block_supabase_js=True))
    pg = ctx.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    return ctx, pg, errs


def _db(pg):
    return pg.evaluate("JSON.parse(localStorage.getItem('gat-demo-db'))")


def _signup(pg, base, path, name, email, pw="12345678"):
    pg.goto(base + path)
    pg.wait_for_selector("#aName", state="visible")
    pg.fill("#aName", name); pg.fill("#aEmail", email); pg.fill("#aPass", pw)
    pg.click("#aSubmit")
    pg.wait_for_selector("#app:not([hidden])", timeout=10000)


def _signout(pg):
    pg.evaluate("document.querySelector('[data-out]').click()")
    pg.wait_for_selector("#gate:not([hidden])", timeout=10000)


def _signin(pg, base, email, pw="12345678"):
    pg.goto(base + "app.html")
    pg.wait_for_selector("#aEmail", state="visible")
    pg.fill("#aEmail", email); pg.fill("#aPass", pw)
    pg.click("#aSubmit")
    pg.wait_for_selector("#app:not([hidden])", timeout=10000)


def test_staging_full_member_journey(browser, base):
    ctx, pg, errs = _demo_ctx(browser)
    # owner (first account in the demo backend = admin)
    _signup(pg, base, "app.html#signup", "Owner Staging", "owner@staging.local")
    owner = [p for p in _db(pg)["profiles"].values() if p["email"] == "owner@staging.local"][0]
    assert owner["role"] == "admin"
    code = owner["ref_code"]
    _signout(pg)

    # visitor arrives through the academy link with referral + campaign, then signs up
    pg.goto(base + f"academy.html?ref={code}&c=gold-tg&utm_source=tg")
    pg.wait_for_timeout(800)
    assert f"ref={code}" in pg.url
    _signup(pg, base, "app.html#signup", "Member Staging", "member@staging.local")
    db = _db(pg)
    member = [p for p in db["profiles"].values() if p["email"] == "member@staging.local"][0]
    assert member["referred_by"] == code, member
    assert member["status"] == "new" and member["role"] == "member"
    assert any(n["user_id"] == owner["id"] for n in db.get("notifs", [])), "referrer was not notified"
    pg.wait_for_selector("#lockCard:not([hidden])")

    # onboarding: member completes profile -> pending
    pg.click("#lkEdit")
    pg.wait_for_selector("#obName", state="visible")
    pg.fill("#obTg", "@member_staging"); pg.fill("#obPhone", "07700000000")
    pg.select_option("#obCountry", index=1)
    pg.fill("#obAcc", "1234567")
    pg.check("#obAgree")
    pg.click("#obSubmit")
    pg.wait_for_timeout(1200)
    member = [p for p in _db(pg)["profiles"].values() if p["email"] == "member@staging.local"][0]
    assert member["status"] == "pending", member["status"]
    _signout(pg)

    # owner approves and gifts VIP for 30 days
    _signin(pg, base, "owner@staging.local")
    pg.goto(base + "app.html#admin"); pg.wait_for_selector("#admRows [data-act]", timeout=10000)
    pg.click(f"#admRows [data-act='approved'][data-id='{member['id']}']")
    pg.wait_for_timeout(1200)
    member = [p for p in _db(pg)["profiles"].values() if p["email"] == "member@staging.local"][0]
    assert member["status"] == "approved"
    pg.click("#admTabs [data-at='approved']")          # approved members move to the «المفعّلين» tab
    pg.wait_for_selector(f"[data-mgift='{member['id']}']", state="attached", timeout=8000)
    pg.evaluate(f"document.querySelector(`[data-mgift='{member['id']}']`).click()")
    pg.wait_for_selector("#mgForm", timeout=8000)
    pg.select_option("#mgW", "vip"); pg.select_option("#mgD", "30")
    pg.click("#mgForm button[type=submit]")
    pg.wait_for_function("document.getElementById('mgMsg').textContent.includes('انفتحت')", timeout=8000)
    grants = [g for g in _db(pg).get("grants", []) if g.get("uid") == member["id"]]
    assert grants and grants[0]["kind"] == "vip", _db(pg).get("grants")
    _signout(pg)

    # member logs in: platform unlocked
    _signin(pg, base, "member@staging.local")
    pg.wait_for_timeout(1500)
    assert pg.evaluate("document.getElementById('lockCard').hidden") is True
    # academy.js (index.html) throws SB_LOAD by design when supabase-js is blocked, as it is in demo mode
    assert not [e for e in errs if "SB_LOAD" not in e], errs
    ctx.close()


def test_staging_login_wrong_password_and_reset(browser, base):
    ctx, pg, errs = _demo_ctx(browser)
    _signup(pg, base, "app.html#signup", "U", "u@staging.local")
    _signout(pg)
    pg.goto(base + "app.html"); pg.wait_for_selector("#aEmail", state="visible")
    pg.fill("#aEmail", "u@staging.local"); pg.fill("#aPass", "wrong-pass")
    pg.click("#aSubmit"); pg.wait_for_timeout(800)
    assert pg.is_visible("#gate") and pg.inner_text("#aMsg").strip() not in ("", "لحظة…")
    pg.click("#forgotBtn"); pg.wait_for_timeout(800)
    assert "أرسلنا" in pg.inner_text("#aMsg")
    _signin(pg, base, "u@staging.local")
    assert pg.inner_text("#aMsg").strip() == ""   # VX-24: no leftover «لحظة…»
    ctx.close()


def test_staging_video_editor_and_marketing_mount(browser, base):
    ctx, pg, mock, errs = open_page(browser, base, "app.html")
    pg.evaluate("vxLazy('marketing')")
    pg.wait_for_function("'VexoraEditor' in window && 'VexoraMarketing' in window")
    ok = pg.evaluate("""async()=>{const d=document.createElement('div');document.body.appendChild(d);
        await VexoraEditor.panel(d,{access:{owner:false,partner:true,scopes:[]},api:null});
        return {canvas:!!d.querySelector('canvas'),buttons:d.querySelectorAll('button').length,text:d.innerText.length}}""")
    assert ok["canvas"] and ok["buttons"] > 3, ok
    assert not [e for e in errs if "TypeError" in e or "ReferenceError" in e], errs
    ctx.close()


def _fake_session():
    now = int(time.time())
    def b64(o): return base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip("=")
    uid = "00000000-0000-0000-0000-0000000000b2"
    jwt = b64({"alg": "HS256", "typ": "JWT"}) + "." + b64({"sub": uid, "role": "authenticated", "exp": now + 86400, "aud": "authenticated"}) + ".sig"
    return uid, json.dumps({"access_token": jwt, "token_type": "bearer", "expires_in": 86400, "expires_at": now + 86400,
                            "refresh_token": "r", "user": {"id": uid, "email": "member@staging.local", "aud": "authenticated", "role": "authenticated"}})


def test_staging_broker_card_real_client(browser, base):
    """Production code path: supabase-js + multi-broker.js with a signed-in member and two brokers."""
    uid, sess = _fake_session()
    profile = {"id": uid, "email": "member@staging.local", "full_name": "Member", "telegram": "@m", "phone": "", "country": "IQ",
               "broker_account": "111", "avatar_url": "", "status": "approved", "role": "member", "note": "", "ref_code": "mem123",
               "referred_by": "", "created_at": "2026-01-01T00:00:00Z"}
    brokers = [{"code": "infinox", "name": "INFINOX", "referral_url": "https://myaccount.infinox.com/ar/links/go/9935360", "servers": []},
               {"code": "prima", "name": "Prima", "referral_url": "https://example.test/prima", "servers": [{"name": "Prima-Live"}]}]
    calls = []
    mock = Mock(rpc={"broker_list_public": lambda r: (calls.append("list") or 200, brokers),
                     "my_broker_accounts": lambda r: (calls.append("accs") or 200, [{"broker": "infinox", "account": "111", "status": "verified"}])})
    def route(r):
        u = r.request.url
        if "/rest/v1/profiles" in u and r.request.method == "GET":
            return r.fulfill(status=200, content_type="application/json", body=json.dumps(profile))
        if "/auth/v1/user" in u:
            return r.fulfill(status=200, content_type="application/json", body=json.dumps(json.loads(sess)["user"]))
        return mock(r)
    ctx = browser.new_context(viewport={"width": 1366, "height": 900})
    ctx.add_init_script(f"localStorage.setItem('sb-rczvkpzxkwxzoivyiblo-auth-token', {json.dumps(sess)})")
    ctx.route("**/*", route)
    pg = ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(base + "app.html#profile")
    pg.wait_for_selector("#pBrokers", timeout=12000)
    txt = pg.inner_text("#pBrokers")
    assert "INFINOX" in txt and "Prima" in txt, txt
    assert pg.get_attribute("#pBrokers a[href*='example.test/prima']", "target") == "_blank"
    assert calls.count("list") <= 2, calls          # cached, not re-fetched on every render
    assert not pg.evaluate("document.documentElement.classList.contains('vx-guest')")
    assert not errs, errs
    ctx.close()


def test_guest_static_landing_paints_without_js(browser, base):
    """LCP fix: the landing hero is in the HTML and the gate is visible before app.js runs."""
    ctx = browser.new_context(viewport={"width": 390, "height": 780}, java_script_enabled=True)
    m = Mock()
    ctx.route("**/*", lambda r: r.fulfill(status=200, body="", content_type="text/javascript")
              if r.request.url.split("?")[0].endswith(("/app.js", "/vx-supabase.js")) else m(r))
    pg = ctx.new_page(); pg.goto(base + "app.html"); pg.wait_for_timeout(800)
    assert pg.evaluate("document.documentElement.classList.contains('vx-guest')")
    assert pg.is_visible("#gate .vxs-hero h1")
    assert pg.is_visible("#aEmail")
    ctx.close()


def test_logged_in_user_does_not_see_guest_landing(browser, base):
    uid, sess = _fake_session()
    ctx = browser.new_context(viewport={"width": 390, "height": 780})
    ctx.add_init_script(f"localStorage.setItem('sb-rczvkpzxkwxzoivyiblo-auth-token', {json.dumps(sess)})")
    m = Mock()
    ctx.route("**/*", lambda r: r.fulfill(status=200, body="", content_type="text/javascript")
              if r.request.url.split("?")[0].endswith(("/app.js",)) else m(r))
    pg = ctx.new_page(); pg.goto(base + "app.html"); pg.wait_for_timeout(800)
    assert not pg.evaluate("document.documentElement.classList.contains('vx-guest')")
    assert not pg.is_visible("#gate")
    ctx.close()


def test_demo_code_not_loaded_in_production_mode(browser, base):
    """Serve the checkout as https://albashafx.com (routed locally): app-demo.js and the chart library must not load."""
    import os, mimetypes
    from test_vexora import ROOT
    ctx = browser.new_context(viewport={"width": 390, "height": 780})
    m = Mock(); fetched = []
    def route(r):
        u = r.request.url
        if u.startswith("https://albashafx.com/"):
            path = u.split("https://albashafx.com/", 1)[1].split("?")[0].split("#")[0] or "index.html"
            fetched.append(path); f = os.path.join(ROOT, path)
            if os.path.isfile(f):
                return r.fulfill(status=200, body=open(f, "rb").read(), content_type=mimetypes.guess_type(f)[0] or "text/plain")
            return r.fulfill(status=404, body="")
        return m(r)
    ctx.route("**/*", route)
    pg = ctx.new_page(); pg.goto("https://albashafx.com/app.html"); pg.wait_for_timeout(1500)
    assert "app-demo.js" not in fetched and "vx-lwc.js" not in fetched, fetched
    assert pg.evaluate("typeof window.__VXDEMO") == "undefined"
    assert pg.evaluate("typeof window.LightweightCharts") == "undefined"
    assert pg.is_visible("#aEmail")
    ctx.close()


def test_legacy_media_news_redirect(browser, base):
    ctx, pg, mock, errs = open_page(browser, base, "media/news/app.html?ref=abc#signup")
    pg.wait_for_timeout(800)
    assert pg.url.endswith("/app.html?ref=abc#signup") or "/app.html?ref=abc" in pg.url, pg.url
    ctx.close()


def test_news_stocks_images_exist(base):
    import urllib.request
    for f in ["stocks.jpg", "stocks-u.jpg", "gold.jpg", "news.jpg"]:
        assert urllib.request.urlopen(base + "media/news/" + f).status == 200
