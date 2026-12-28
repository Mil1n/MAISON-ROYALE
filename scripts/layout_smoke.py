"""Check the landing and independent logic lounge, without entering table games.

Run after npm run build. Requires Python Playwright and Chromium. Use
CHROMIUM_PATH to select a browser; optional --screenshots DIR saves real
viewport captures of the initial page on synthetic, isolated profiles.
"""
import argparse
import os
import re
from pathlib import Path
from shutil import which
from threading import Thread
from http.server import BaseHTTPRequestHandler, HTTPServer
from playwright.sync_api import sync_playwright

HTML = (Path(__file__).resolve().parents[1] / "index.html").read_bytes()
SIZES = ((1536, 700), (1280, 600), (390, 844))


class Standalone(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path != "/":
            self.send_response(404)
            self.end_headers()
            return
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.end_headers()
        self.wfile.write(HTML)

    def log_message(self, _format, *_args):
        pass


def check(browser, url, width, height, screenshot_dir=None):
    page = browser.new_page(viewport={"width": width, "height": height}, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.set_default_timeout(6000)
    try:
        page.goto(url)
        page.locator(".game-lobby .lobby-hero").wait_for()
        page.evaluate("document.fonts.ready")
        page.context.set_offline(True)

        # The whole page may naturally scroll vertically, but no horizontal
        # clipping is acceptable in the landing or its skill-lounge entries.
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (width, "page width")
        dimensions = page.evaluate("""
          () => {
            const header = document.querySelector('.header').getBoundingClientRect();
            const hero = document.querySelector('.lobby-hero').getBoundingClientRect();
            const logic = document.querySelector('.logic-lobby').getBoundingClientRect();
            const cards = document.querySelector('.logic-lobby-grid').getBoundingClientRect();
            return {header: Math.round(header.height), hero: Math.round(hero.height),
              loungeBottom: Math.round(logic.bottom), cardsBottom: Math.round(cards.bottom)};
          }
        """)
        if width >= 1000:
            assert dimensions["hero"] <= 275, dimensions
            assert dimensions["header"] <= 82, dimensions
            assert dimensions["loungeBottom"] <= height + 1, dimensions
        else:
            assert dimensions["hero"] <= 280, dimensions

        cards = page.locator(".logic-lobby-grid > button")
        assert cards.count() == 6
        for card in cards.all():
            bounds = card.bounding_box()
            assert bounds and bounds["x"] >= 0 and bounds["x"] + bounds["width"] <= width + 1, bounds
            assert bounds["height"] >= 44, bounds
            assert card.evaluate("n => n.scrollWidth <= n.clientWidth + 1"), card.inner_text()

        if screenshot_dir:
            screenshot_dir.mkdir(parents=True, exist_ok=True)
            page.screenshot(path=str(screenshot_dir / f"compact-{width}x{height}.jpg"),
                            type="jpeg", quality=86, animations="disabled")

        # Page scrolling remains available. Activate only the independent
        # logic-lounge overview via keyboard, then exit with Escape.
        page.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)")
        assert page.evaluate("scrollY > 0"), (width, "vertical scroll")
        logic_button = page.get_by_role("button", name=re.compile("Логический зал"))
        logic_button.focus()
        assert logic_button.evaluate("n => document.activeElement === n")
        logic_button.press("Enter")
        dialog = page.get_by_role("dialog")
        dialog.wait_for()
        assert dialog.locator(".royal-hall").is_visible()
        assert dialog.evaluate("n => n.scrollWidth <= n.clientWidth + 1"), (width, "modal width")
        page.keyboard.press("Escape")
        dialog.wait_for(state="detached")
        assert logic_button.evaluate("n => document.activeElement === n"), (width, "focus restoration")
        assert page.locator(".game-lobby").is_visible()
        assert not errors, errors
        print(f"{width}x{height}: header={dimensions['header']} hero={dimensions['hero']} "
              f"logic cards bottom={dimensions['cardsBottom']}, scroll/keyboard OK")
    finally:
        page.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--screenshots", type=Path)
    args = parser.parse_args()
    with HTTPServer(("127.0.0.1", 0), Standalone) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        chromium = pw.chromium.launch(
            executable_path=os.environ.get("CHROMIUM_PATH") or which("chromium"),
            args=["--mute-audio", "--no-sandbox"],
        )
        try:
            for width, height in SIZES:
                check(chromium, f"http://127.0.0.1:{server.server_port}/", width, height, args.screenshots)
            print("Passed: three responsive landing viewports and non-wager logic-lounge navigation")
        finally:
            chromium.close()
            server.shutdown()
