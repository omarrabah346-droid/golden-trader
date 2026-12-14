"""Shared fixtures: one local static server and one Playwright browser per session."""
import functools, socketserver, threading
import pytest
from playwright.sync_api import sync_playwright
from test_vexora import ROOT, BROWSERS, _Quiet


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


