"""VEXORA regression + end-to-end tests (isolated: no production Supabase, no external hosts).

Run:  pip install pytest playwright && python -m playwright install chromium
      python -m pytest tests/e2e -q
Optional: VX_BROWSERS=chromium,firefox,webkit  (default chromium)

Every request to *.supabase.co is answered by a local mock. Anonymous calls to
my_broker_accounts / broker_list_public get 401, as production does.
"Demo mode" tests block vx-supabase.js so app.js falls back to its built-in localStorage demo backend.
"""
import functools, http.server, json, os, re, socketserver, threading
from urllib.parse import urlparse
import pytest
from playwright.sync_api import sync_playwright

ROOT = os.environ.get("VX_ROOT") or os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
BROWSERS = os.environ.get("VX_BROWSERS", "chromium").split(",")
AUTH_ONLY = {"my_broker_accounts", "broker_list_public", "my_ib"}


class _Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


@pytest.fixture(scope="session")
def base():
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(_Quiet, directory=ROOT))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{srv.server_address[1]}/"
    srv.shutdown()


@pytest.fixture(scope="session", params=BROWSERS)
def browser(request):
    with sync_playwright() as p:
        b = getattr(p, request.param).launch()
        yield b
        b.close()


class Mock:
    """Supabase + third-party mock. rpc: dict name -> (status, json) or callable(req)->(status,json)."""
    def __init__(self, rpc=None, block_supabase_js=False):
        self.rpc = rpc or {}
        self.calls = []
        self.block = block_supabase_js

    def __call__(self, route):
        req = route.request
        u = urlparse(req.url)
        if u.hostname == "127.0.0.1":
            if self.block and u.path.endswith("/vx-supabase.js"):
                return route.fulfill(status=200, content_type="text/javascript", body="")
            return route.continue_()
        if u.hostname and u.hostname.endswith("supabase.co"):
            self.calls.append((req.method, u.path))
            if "/rest/v1/rpc/" in u.path:
                name = u.path.rsplit("/", 1)[-1]
                authed = "eyJ" in (req.headers.get("authorization") or "")
                if name in self.rpc:
                    r = self.rpc[name]
                    st, body = r(req) if callable(r) else r
                    if st == "abort":
                        return route.abort()
                    return route.fulfill(status=st, content_type="application/json", body=json.dumps(body))
                if name in AUTH_ONLY and not authed:
                    return route.fulfill(status=401, content_type="application/json",
                                         body='{"code":"42501","message":"permission denied"}')
                return route.fulfill(status=200, content_type="application/json", body="null")
            if "/auth/v1/" in u.path:
                return route.fulfill(status=200, content_type="application/json", body="{}")
            return route.fulfill(status=200, content_type="application/json", body="[]")
        if u.hostname and "fonts.g" in u.hostname:
            return route.fulfill(status=200, content_type="text/css", body="")
        return route.fulfill(status=204, body="")

    def rpcs(self):
        return [p.rsplit("/", 1)[-1] for m, p in self.calls if "/rest/v1/rpc/" in p]


def open_page(browser, base, path, mock=None, w=390, h=780, init=None, locale="ar-IQ"):
    ctx = browser.new_context(viewport={"width": w, "height": h}, locale=locale)
    mock = mock or Mock()
    ctx.route("**/*", mock)
    if init:
        ctx.add_init_script(init)
    pg = ctx.new_page()
    errors = []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    pg.goto(base + path, wait_until="load")
    return ctx, pg, mock, errors


# ---------------------------------------------------------------- P0/P1 regressions

def test_visitor_no_401_and_no_console_errors(browser, base):
    ctx, pg, mock, errors = open_page(browser, base, "app.html")
    pg.wait_for_timeout(3000)
    assert "my_broker_accounts" not in mock.rpcs()
    assert "broker_list_public" not in mock.rpcs()
    assert not [e for e in errors if "401" in e], errors
    ctx.close()


def test_app_standards_mode(browser, base):
    ctx, pg, *_ = open_page(browser, base, "app.html")
    assert pg.evaluate("document.compatMode") == "CSS1Compat"
    ctx.close()


def test_heavy_studio_scripts_lazy(browser, base):
    ctx, pg, *_ = open_page(browser, base, "app.html")
    pg.wait_for_timeout(800)
    heavy = ["VexoraEditor", "VexoraStudio", "VexoraMarketing", "VexoraViral", "VexoraVideoStudio"]
    assert pg.evaluate("k=>k.filter(x=>x in window)", heavy) == []
    pg.evaluate("vxLazy('marketing')")
    pg.wait_for_function("'VexoraMarketing' in window && 'VexoraStudio' in window && 'VexoraEditor' in window && 'VexoraVideoStudio' in window")
    pg.evaluate("vxLazy('viral')")
    pg.wait_for_function("'VexoraViral' in window")
    # loading twice must not re-inject
    n = pg.evaluate("vxLazy('marketing').then(()=>document.querySelectorAll('script[src*=\"video-editor.js\"]').length)")
    assert n == 1
    ctx.close()


def test_academy_redirect_keeps_query_and_hash(browser, base):
    q = "?ref=omo_rabah&p=ABCD12&c=gold-tg&t=TEAM01&i=INV1&lang=ar&utm_source=fb&utm_campaign=x"
    ctx, pg, *_ = open_page(browser, base, "academy.html" + q + "#join")
    pg.wait_for_timeout(600)
    url = pg.url
    for part in ["ref=omo_rabah", "p=ABCD12", "c=gold-tg", "t=TEAM01", "i=INV1", "lang=ar", "utm_source=fb", "utm_campaign=x"]:
        assert part in url, url
    assert url.endswith("#join"), url
    assert pg.evaluate("localStorage.getItem('albasha_ref')") == "omo_rabah"
    assert pg.evaluate("sessionStorage.getItem('vx_t')") == "TEAM01"
    ctx.close()


def test_ref_survives_home_to_signup(browser, base):
    ctx, pg, *_ = open_page(browser, base, "index.html?ref=omo_rabah")
    pg.goto(base + "app.html#signup")
    pg.wait_for_timeout(800)
    assert pg.evaluate("localStorage.getItem('albasha_ref')") == "omo_rabah"
    ctx.close()


def test_signup_hash_keeps_query_and_shows_form(browser, base):
    ctx, pg, *_ = open_page(browser, base, "app.html?ref=abc&utm_source=tg#signup", w=390, h=780)
    pg.wait_for_timeout(1500)
    assert "?ref=abc&utm_source=tg" in pg.url
    assert pg.get_attribute("#tabUp", "aria-selected") == "true"
    assert pg.is_visible("#aName")
    top = pg.evaluate("document.getElementById('vAuth').getBoundingClientRect().top")
    assert -5 <= top < 780, top  # the form is on screen, not below the landing hero
    ctx.close()


def test_join_now_button_inside_app_opens_signup(browser, base):
    ctx, pg, *_ = open_page(browser, base, "app.html", w=1440, h=900)
    pg.wait_for_selector(".vxs-btn[href='#signup']", timeout=8000)
    pg.click(".vxs-btn[href='#signup']")
    pg.wait_for_timeout(1200)
    assert pg.get_attribute("#tabUp", "aria-selected") == "true"
    top = pg.evaluate("document.getElementById('vAuth').getBoundingClientRect().top")
    assert -5 <= top < 900, top
    ctx.close()


def test_signup_validation_and_no_double_submit(browser, base):
    hits = []
    mock = Mock()
    ctx = browser.new_context(viewport={"width": 390, "height": 780})
    def r(route):
        if "/auth/v1/signup" in route.request.url:
            hits.append(1)
            return route.fulfill(status=200, content_type="application/json",
                                 body=json.dumps({"id": "u1", "email": "a@b.co", "identities": [{}]}))
        return mock(route)
    ctx.route("**/*", r)
    pg = ctx.new_page()
    pg.goto(base + "app.html#signup")
    pg.wait_for_selector("#aName", state="visible")
    pg.fill("#aName", "Test User"); pg.fill("#aEmail", "bad-email"); pg.fill("#aPass", "123456")
    pg.click("#aSubmit")
    assert "إيميل صحيح" in pg.inner_text("#aMsg")
    pg.fill("#aEmail", "a@b.co"); pg.fill("#aPass", "123")
    pg.click("#aSubmit")
    assert "6 أحرف" in pg.inner_text("#aMsg")
    pg.fill("#aPass", "12345678")
    pg.evaluate("()=>{const b=document.getElementById('aSubmit');b.click();b.click();b.click()}")
    pg.wait_for_timeout(1500)
    assert len(hits) == 1, hits
    ctx.close()


def test_forgot_password_single_request(browser, base):
    hits = []
    mock = Mock()
    ctx = browser.new_context(viewport={"width": 390, "height": 780})
    def r(route):
        if "/auth/v1/recover" in route.request.url:
            hits.append(1)
            return route.fulfill(status=200, content_type="application/json", body="{}")
        return mock(route)
    ctx.route("**/*", r)
    pg = ctx.new_page()
    pg.goto(base + "app.html")
    pg.wait_for_selector("#aEmail", state="visible")
    pg.fill("#aEmail", "a@b.co")
    pg.evaluate("()=>{const b=document.getElementById('forgotBtn');b.click();b.click();b.click()}")
    pg.wait_for_timeout(1200)
    assert len(hits) == 1
    assert "أرسلنا" in pg.inner_text("#aMsg")
    ctx.close()


# ---------------------------------------------------------------- verify.html

def _verify(browser, base, q, rpc):
    ctx, pg, mock, errors = open_page(browser, base, "verify.html" + q, Mock(rpc=rpc))
    pg.wait_for_selector("#view h1", timeout=8000)
    t = pg.inner_text("#view")
    ctx.close()
    return t


def test_verify_initial_state_not_invalid(browser, base):
    t = _verify(browser, base, "", {})
    assert "غير صالح" not in t and "التحقق من الشهادات" in t


def test_verify_bad_format(browser, base):
    assert "صيغة الرمز" in _verify(browser, base, "?c=hello", {})


def test_verify_valid_badge(browser, base):
    rpc = {"vg_verify_badge": (200, {"valid": True, "title_ar": "وسام", "title_en": "Badge", "holder": "Omar", "at": "2026-01-01"})}
    assert "وسام صالح" in _verify(browser, base, "?c=B-ABCD1234", rpc)


def test_verify_valid_cert_vx_and_ab(browser, base):
    rpc = {"verify_certificate": (200, {"code": "VX-1011", "full_name": "Omar", "course_title": "Gold", "issued_at": "2026-01-01"})}
    assert "شهادة صالحة" in _verify(browser, base, "?c=VX-1011", rpc)
    assert "شهادة صالحة" in _verify(browser, base, "?c=AB-000001", rpc)


def test_verify_not_found(browser, base):
    assert "غير صالح" in _verify(browser, base, "?c=B-NOPE0000", {"vg_verify_badge": (200, {"valid": False})})


def test_verify_network_error(browser, base):
    rpc = {"vg_verify_badge": lambda r: ("abort", None), "verify_certificate": lambda r: ("abort", None)}
    assert "تعذر التحقق" in _verify(browser, base, "?c=B-ABCD1234", rpc)


def test_verify_revoked_and_expired(browser, base):
    rv = {"verify_certificate": (200, {"code": "AB-1", "full_name": "x", "course_title": "y", "revoked": True})}
    assert "ملغى" in _verify(browser, base, "?c=AB-000001", rv)
    ex = {"verify_certificate": (200, {"code": "AB-1", "full_name": "x", "course_title": "y", "expires_at": "2020-01-01"})}
    assert "منتهي" in _verify(browser, base, "?c=AB-000001", ex)


def test_verify_holder_only_minimal_data(browser, base):
    rpc = {"verify_certificate": (200, {"code": "AB-1", "full_name": "Omar", "course_title": "Gold", "email": "x@y.z", "phone": "777"})}
    t = _verify(browser, base, "?c=AB-000001", rpc)
    assert "x@y.z" not in t and "777" not in t


# ---------------------------------------------------------------- language

def test_sponsors_respects_platform_arabic(browser, base):
    init = "try{localStorage.setItem('albasha_lang','ar');localStorage.setItem('vxb_lang','en')}catch(e){}"
    ctx, pg, *_ = open_page(browser, base, "sponsors.html", init=init, locale="en-US")
    pg.wait_for_function("document.documentElement.lang==='ar'")
    assert pg.evaluate("document.documentElement.dir") == "rtl"
    pg.click("#lang")
    assert pg.evaluate("localStorage.getItem('albasha_lang')") == "en"
    ctx.close()


def test_sponsors_default_arabic_even_with_english_browser(browser, base):
    ctx, pg, *_ = open_page(browser, base, "sponsors.html", locale="en-US")
    pg.wait_for_function("document.documentElement.lang==='ar'")
    ctx.close()


# ---------------------------------------------------------------- consent

@pytest.mark.parametrize("w,h", [(320, 568), (360, 640), (390, 844)])
def test_consent_fits_small_phones(browser, base, w, h):
    ctx, pg, *_ = open_page(browser, base, "index.html", w=w, h=h)
    pg.wait_for_selector("#vxc", timeout=8000)
    pg.wait_for_timeout(700)  # entry animation (translateY 16px) must finish
    box = pg.evaluate("(()=>{const r=document.getElementById('vxc').getBoundingClientRect();return [r.top,r.bottom,innerHeight]})()")
    assert box[0] >= 0 and box[1] <= box[2], box
    for b in pg.query_selector_all("#vxc .b button"):
        assert b.is_visible()
    pg.click("#vxcc")  # customise
    pg.wait_for_timeout(300)
    box = pg.evaluate("(()=>{const r=document.getElementById('vxc').getBoundingClientRect();return [r.top,r.bottom,innerHeight]})()")
    assert box[0] >= 0 and box[1] <= box[2] + 1, box
    pg.query_selector("#vxcs").scroll_into_view_if_needed()
    assert pg.is_visible("#vxcs")
    ctx.close()


def test_consent_reject_is_respected(browser, base):
    ctx, pg, *_ = open_page(browser, base, "index.html")
    pg.wait_for_selector("#vxc")
    btns = pg.query_selector_all("#vxc .b button")
    reject = [b for b in btns if "رفض" in b.inner_text()][0]
    reject.click()
    pg.wait_for_timeout(300)
    assert not pg.query_selector("#vxc")
    pg.reload(); pg.wait_for_timeout(1200)
    assert not pg.query_selector("#vxc")  # choice remembered
    ctx.close()


# ---------------------------------------------------------------- misc pages

def test_clips_empty_list_no_crash(browser, base):
    ctx, pg, mock, errors = open_page(browser, base, "clips.html")
    pg.wait_for_timeout(1500)
    assert "Cannot read" not in pg.inner_text("#view")
    ctx.close()


@pytest.mark.parametrize("path", ["index.html", "app.html", "verify.html", "sponsors.html", "privacy.html", "terms.html",
                                  "arena.html", "quiz.html", "partners.html", "live.html", "tools/index.html", "learn/index.html"])
@pytest.mark.parametrize("w", [320, 390, 768, 1440])
def test_no_horizontal_scroll_and_no_js_errors(browser, base, path, w):
    ctx, pg, mock, errors = open_page(browser, base, path, w=w, h=800)
    pg.wait_for_timeout(1200)
    ovx = pg.evaluate("Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)-innerWidth")
    assert ovx <= 1, f"{path}@{w} overflowX={ovx}"
    assert not [e for e in errors if "401" in e or "TypeError" in e or "ReferenceError" in e], errors
    ctx.close()


# ---------------------------------------------------------------- demo-mode roles (built-in localStorage backend)

def test_demo_signup_first_user_admin_then_member_pending(browser, base):
    ctx = browser.new_context(viewport={"width": 1366, "height": 900})
    ctx.route("**/*", Mock(block_supabase_js=True))
    pg = ctx.new_page()
    pg.goto(base + "app.html?ref=xyz#signup")
    pg.wait_for_selector("#aName", state="visible")
    pg.fill("#aName", "Owner Test"); pg.fill("#aEmail", "owner@test.local"); pg.fill("#aPass", "12345678")
    pg.click("#aSubmit")
    pg.wait_for_selector("#app:not([hidden])", timeout=10000)
    # second user (fresh session in same demo DB) → member, goes to onboarding
    assert pg.evaluate("JSON.parse(localStorage.getItem('gat-demo-db')).profiles") is not None
    pg.evaluate("document.querySelector('[data-out]').click()")   # real sign-out path
    pg.wait_for_selector("#gate:not([hidden])", timeout=10000)
    pg.goto(base + "app.html#signup"); pg.wait_for_selector("#aName", state="visible")
    pg.fill("#aName", "Member Test"); pg.fill("#aEmail", "member@test.local"); pg.fill("#aPass", "12345678")
    pg.click("#aSubmit")
    pg.wait_for_selector("#lockCard:not([hidden])", timeout=10000)   # new member: platform locked until broker account is verified
    roles = pg.evaluate("Object.values(JSON.parse(localStorage.getItem('gat-demo-db')).profiles).filter(p=>!p.example).map(p=>[p.email,p.role,p.status])")
    assert ["owner@test.local", "admin", "approved"] in roles and ["member@test.local", "member", "new"] in roles, roles
    ctx.close()
