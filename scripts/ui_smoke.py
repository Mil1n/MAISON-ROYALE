"""Run after npm run build. Requires Python Playwright and Chromium."""
from pathlib import Path
from shutil import which
from threading import Thread
from http.server import BaseHTTPRequestHandler, HTTPServer
from playwright.sync_api import sync_playwright

HTML = (Path(__file__).resolve().parents[1] / "index.html").read_bytes()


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


def check(browser, url):
    errors = []
    page = browser.new_page(viewport={"width": 390, "height": 844}, reduced_motion="reduce")
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("dialog", lambda dialog: dialog.accept())
    page.set_default_timeout(4000)
    page.goto(url)
    page.context.set_offline(True)

    def save():
        return page.evaluate("JSON.parse(localStorage.getItem('maison-royale-v1')).profiles[0].save")

    def enter(game):
        page.click(f'[data-table="{game}"]')
        page.wait_for_selector(f"#{game}-panel")
        assert page.evaluate("document.body.scrollWidth <= innerWidth"), game

    def close():
        page.click(".modal-close")
        page.wait_for_selector(".modal", state="detached")

    def reload():
        page.context.set_offline(False)
        page.reload()
        page.context.set_offline(True)

    assert page.locator(".lobby-card").count() == 16
    page.get_by_text("Начать игру").first.wait_for()
    page.locator(".lobby-star").first.click()
    page.get_by_text("Избранное", exact=True).click()
    assert page.locator(".lobby-card").count() == 1
    page.get_by_text("Все", exact=True).click()
    for game in ["racing", "fortune", "duel", "yacht", "hilo", "heist", "roulette", "slots", "plinko",
                 "blackjack", "baccarat", "videopoker", "holdem", "dice", "safe", "treasure"]:
        enter(game)
        if page.locator(".arcade").count():
            before = save()
            if game == "racing":
                page.locator(".lane").nth(2).click()
            page.click(".mini-table .spin-button")
            if game == "yacht":
                page.locator(".dice-tray button").first.click()
                page.get_by_text("Перебросить", exact=False).first.click()
                assert save()["arcade"]["hand"]["moves"] == [1]
                reload()
                page.get_by_text("Завершить", exact=True).click()
            elif game == "hilo":
                page.locator(".arc-row button:enabled").first.click()
                if save()["arcade"]["hand"]:
                    page.click(".arc-collect")
            elif game == "heist":
                draws = save()["arcade"]["hand"]["draws"]
                page.fill('input[aria-label="Код банка"]', str(draws[0] + 10))
                page.click(".arc-stage form button")
                page.get_by_text("Скрыть и повторить").click()
                for n in draws[1:5]:
                    page.locator(".signals button").nth(n).click()
                page.locator(".lockers button").nth((draws[5] + 1) % 3).click()
                assert "bank" in save()["club"]["earned"]
            after = save()
            assert after["arcade"]["hand"] is None
            result = after["arcade"]["rounds"][0]
            assert result["game"] == game
            assert int(after["balance"]) == int(before["balance"]) + int(result["net"])
            assert after["club"]["count"] == before["club"]["count"] + 1
        if game == "roulette":
            pos = page.locator("#roulette-panel .stake-controls").bounding_box()
            assert pos["y"] + pos["height"] <= 845
            page.click(".auto-switch")
            original = save()
            page.evaluate("""() => {
                window.originalSetItem = Storage.prototype.setItem
                Storage.prototype.setItem = () => { throw new DOMException('Full', 'QuotaExceededError') }
            }""")
            page.click(".bet-cell.red")
            page.locator(".storage-warning").wait_for()
            assert page.locator(".placed-chip").count() == 0
            assert save() == original
            page.evaluate("() => { Storage.prototype.setItem = window.originalSetItem }")
            for count in range(1, 4):
                page.click(".bet-cell.red")
                assert page.locator(".placed-chip").get_attribute("data-stack") == str(count)
            page.locator(".storage-warning").wait_for(state="detached")
            page.click(".bet-tools button")
            assert len(save()["bets"]) == 2
            page.locator(".bet-tools button").nth(1).click()
            assert save()["balance"] == original["balance"]
        page.click(".lobby-back")
    page.get_by_text("Продолжить").first.wait_for()
    page.locator(".lounge-actions button").nth(1).click()
    balance = int(save()["balance"])
    page.click("[data-item=crown] button")
    assert int(save()["balance"]) == balance - 500
    assert "crown" in save()["club"]["equipped"]
    close()
    page.click(".profile-trigger")
    assert page.locator(".profile-row [data-avatar=crown]").count() == 1
    close()
    page.locator(".lounge-actions button").nth(2).click()
    page.locator(".tourney-form select").first.select_option("fortune")
    page.click(".tourney-form button[type=submit]")
    for n in range(6):
        if n == 2:
            reload()
            page.locator(".lounge-actions button").nth(2).click()
        if n:
            page.get_by_text("Передать ход", exact=False).first.click()
        page.click(".contest .spin-button")
    page.get_by_text("Финал", exact=False).first.wait_for()
    assert len(save()["club"]["tournament"]["rounds"]) == 6
    assert int(save()["balance"]) == balance - 500
    close()
    page.locator("#finances select").first.select_option("racing")
    assert page.locator("#finances .club-facts b").first.inner_text() == "1"
    with page.expect_download() as downloaded:
        page.get_by_text("Все профили", exact=True).click()
    backup = downloaded.value.path()
    page.locator(".lobby-star").first.click()
    assert not save()["club"]["favorites"]
    page.locator('input[type=file]').set_input_files(backup)
    page.wait_for_function("JSON.parse(localStorage.getItem('maison-royale-v1')).profiles[0].save.club.favorites.length === 1")
    assert save()["club"]["favorites"] == ["racing"]
    page.set_viewport_size({"width": 1366, "height": 940})
    enter("fortune")
    page.click(".switch-table")
    page.locator(".table-menu").get_by_role("button", name="Скачки").click()
    page.wait_for_selector("#racing-panel")
    page.emulate_media(reduced_motion="no-preference")
    page.wait_for_selector(".modal", state="detached")
    page.click(".arcade .spin-button")
    assert page.locator(".lobby-back").is_disabled()
    race = save()["arcade"]["rounds"][0]
    assert race["game"] == "racing"
    reload()
    page.wait_for_selector("#racing-panel")
    assert save()["arcade"]["rounds"][0] == race
    assert page.locator(".lobby-back").is_enabled()
    page.click(".lobby-back")
    for width in [360, 390, 768, 1366]:
        page.set_viewport_size({"width": width, "height": 840})
        assert page.evaluate("document.body.scrollWidth <= innerWidth"), width
    page.evaluate("localStorage.setItem('maison-royale-v1', '{broken')")
    reload()
    page.get_by_text("Скачать оригинал", exact=True).wait_for()
    page.locator(".lobby-star").first.click()
    assert page.evaluate("localStorage.getItem('maison-royale-v1')") == "{broken"
    page.locator("input[type=file]").set_input_files(backup)
    page.locator(".storage-warning").wait_for(state="detached")
    assert save()["club"]["favorites"] == ["racing"]
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    with HTTPServer(("127.0.0.1", 0), Standalone) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        chromium = pw.chromium.launch(executable_path=which("chromium"))
        try:
            check(chromium, f"http://127.0.0.1:{server.server_port}/")
            print("Passed: 16 tables, 6 games, tournament, wallet, shop, backup and mobile layout")
        finally:
            chromium.close()
            server.shutdown()
