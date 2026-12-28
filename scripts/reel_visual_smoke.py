"""Visual reliability smoke, isolated virtual balances only, sound unavailable/offline.
Run after npm run build; CHROMIUM_PATH=/path/to/chromium python scripts/reel_visual_smoke.py.
"""
import os
from pathlib import Path
from threading import Thread
from http.server import BaseHTTPRequestHandler, HTTPServer
from playwright.sync_api import sync_playwright

HTML = Path(__file__).resolve().parents[1] / "index.html"
if os.getenv("HTML_PATH"):
    HTML = Path(os.environ["HTML_PATH"])
class Standalone(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path != "/apps/maison/":
            self.send_response(404);self.end_headers();return
        self.send_response(200);self.send_header("Content-Type","text/html; charset=utf-8");self.end_headers();self.wfile.write(HTML.read_bytes())
    def log_message(self,*args):pass

def current_symbols(page):
    # Inspect the actual cell centered in each clip viewport, not merely CSS
    # class presence or the ARIA result label.
    return page.locator(".slots-reel").evaluate_all("""reels => reels.map(reel=>{
      const y=reel.getBoundingClientRect().top+reel.getBoundingClientRect().height/2;
      const cells=[...reel.querySelectorAll('.slots-reel-cell')];
      const cell=cells.find(c=>{const r=c.getBoundingClientRect();return r.top<=y&&r.bottom>y});
      return cell?.querySelector('.slots-symbol').className.split('--')[1]||null;
    })""")

def check(browser,reduced,cancel_animation=False):
    page=browser.new_page(viewport={"width":1536,"height":864},device_scale_factor=1.25,reduced_motion="reduce" if reduced else "no-preference")
    page.add_init_script("window.AudioContext=class {constructor(){throw Error('audio disabled by test')}}")
    # Disallow nonlocal requests, even if a future app version adds one.
    external=[];errors=[]
    page.route("**/*",lambda route:route.continue_() if route.request.url==url else (external.append(route.request.url),route.abort()))
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.goto(url)
    page.context.set_offline(True)
    page.locator('[data-table="slots"]').click()
    page.locator("#slots-panel").wait_for()
    # Test at effective 1536x864 logical viewport with 125% pixel ratio.
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    cdp=page.context.new_cdp_session(page)
    cdp.send("Emulation.setCPUThrottlingRate",{"rate":4})
    spin=page.locator(".slots-spin")
    spin.focus()
    before=page.evaluate("JSON.parse(localStorage.getItem('maison-royale-v1')).profiles[0].save.slots.rounds.length")
    spin.press("Enter")
    saved=page.evaluate("JSON.parse(localStorage.getItem('maison-royale-v1')).profiles[0].save.slots.rounds")
    assert len(saved)==before+1
    strip=['cherry','lemon','bell','cherry','diamond','lemon','cherry','bell','lemon','cherry','crown','lemon','diamond','cherry','bell']
    expected=[strip[n] for n in saved[0]["stops"]]
    if not reduced:
        assert page.locator(".slots-reels").get_attribute("aria-busy")=="true"
        assert spin.get_attribute("aria-disabled")=="true"
        if cancel_animation:
            page.add_style_tag(content=".slots-strip--spinning{animation:none!important}")
            page.locator(".slots-strip--spinning").first.wait_for()
            assert current_symbols(page)==expected,("static final pose without CSS animation",current_symbols(page),expected)
        else:
            assert page.locator(".slots-strip--spinning").first.evaluate("n=>getComputedStyle(n).animationName")!="none"
        # Resume-style events must not prematurely or duplicately settle.
        page.evaluate("window.dispatchEvent(new Event('pageshow')); document.dispatchEvent(new Event('visibilitychange'))")
        if cancel_animation:
            # Simulate wall-clock elapsed while a background tab's timer was
            # suspended; the visibility handler must recover the saved round.
            page.evaluate("""() => {
              const realNow=Date.now;
              try { Date.now=()=>realNow()+5000;document.dispatchEvent(new Event('visibilitychange')); }
              finally { Date.now=realNow; }
            }""")
    page.locator('.slots-spin[aria-disabled=false]').wait_for(timeout=7000)
    assert current_symbols(page)==expected
    assert page.locator(".slots-reels").get_attribute("aria-busy")=="false"
    assert page.locator(".slots-strip--spinning").count()==0
    assert page.evaluate("JSON.parse(localStorage.getItem('maison-royale-v1')).profiles[0].save.slots.rounds.length")==before+1
    assert not errors,errors
    assert not external,external
    page.context.close()
    print(f"125% / CPU x4 / reduced={reduced} / animation canceled={cancel_animation}: final pose and exactly one durable result OK")

server=HTTPServer(("127.0.0.1",0),Standalone)
Thread(target=server.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{server.server_port}/apps/maison/"
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH") or None,args=['--no-sandbox','--mute-audio','--disable-dev-shm-usage'])
        check(browser,False,True)
        check(browser,False)
        check(browser,True)
        browser.close()
finally:
    server.shutdown()
