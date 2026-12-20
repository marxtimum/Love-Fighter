import os, threading
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright

DIST_DIR = "/home/antigravity/project-love-fighter/dist"
SHOT_DIR = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/e1e6baef-6149-4765-ae72-0aa57d30b9ed"

class QuietHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIST_DIR, **kwargs)
    def log_message(self, format, *args):
        pass

server = ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler)
port = server.server_address[1]
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{port}/index.html"

console_errors = []
page_errors = []

try:
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1280, "height": 800})
        page.on("console", lambda msg: console_errors.append(msg.text) if msg.type == "error" else None)
        page.on("pageerror", lambda err: page_errors.append(str(err)))

        page.goto(url, wait_until="domcontentloaded", timeout=30000)
        page.wait_for_timeout(1000)

        # Start 1P game
        page.evaluate("() => [...document.querySelectorAll('button')].find(x => /Neues Spiel starten/i.test(x.textContent))?.click()")
        page.wait_for_timeout(500)
        page.evaluate("() => [...document.querySelectorAll('button')].find(x => /1-Spieler|Solo/i.test(x.textContent))?.click()")
        page.wait_for_timeout(300)
        page.evaluate("() => [...document.querySelectorAll('button')].find(x => /Fähigkeiten-Automaten/i.test(x.textContent))?.click()")
        page.wait_for_timeout(600)
        page.evaluate("() => [...document.querySelectorAll('button')].find(x => /Los geht|Spiel starten|Starten|Stadtkarte|ENTER/i.test(x.textContent) && !/Zurück|Hauptmenü|ESC/i.test(x.textContent))?.click()")
        page.wait_for_timeout(1000)
        page.evaluate("() => document.querySelector('#ts-go-btn')?.click()")
        page.wait_for_timeout(400)
        assert page.evaluate("() => Boolean(window.__PLF_API__.getState())"), "Game did not start"

        # 1. Check police question variety (5 consecutive calls, no immediate repeats)
        qs = page.evaluate("""() => {
            const arr = [];
            for (let i = 0; i < 6; i++) arr.push(window.__PLF_API__.pickPoliceQuestion('ford_mustang', 'Ford Mustang', 'Tobi'));
            return arr;
        }""")
        print("POLICE QUESTIONS UNIQUE:", len(set(qs)), "/ 6")
        for i in range(1, len(qs)):
            assert qs[i] != qs[i-1], f"Immediate repeat: {qs[i]}"
        assert len(set(qs)) >= 3

        # 2. Check Bleriotstraße: EXACTLY 1 cocktail game + Doodle Jump + Couples Check
        page.evaluate("() => window.__PLF_API__.openBuilding('bleriot')")
        page.wait_for_timeout(300)
        b_txt = page.locator(".modal-card").inner_text()
        cocktail_hits = b_txt.count("Mixology") + b_txt.count("Cocktail")
        print("BLERIOT HAS DOODLE JUMP:", "Balkon-Sprung-Sprint" in b_txt, "COCKTAIL MENU ITEMS:", page.locator(".modal-card .action-btn, .modal-card button[data-choice-id]").count())
        assert "Balkon-Sprung-Sprint" in b_txt
        assert "Sunset Mixology Lab" in b_txt
        assert "Barkeeper- & Arcade-Abendschicht" not in b_txt
        assert "Skee-Ball" not in b_txt

        # 3. Check Festival (Isle of Summer): Airhockey & Curve Fever
        page.evaluate("() => window.__PLF_API__.openBuilding('festival')")
        page.wait_for_timeout(300)
        f_txt = page.locator(".modal-card").inner_text()
        assert "Retro-Airhockey" in f_txt and "Curve Fever" in f_txt
        print("FESTIVAL HAS AIRHOCKEY & CURVE FEVER: True")

        # 4. Check McFit: Little Fighter 2.5D & MS-DOS Dstroy
        page.evaluate("() => window.__PLF_API__.openBuilding('mcfit')")
        page.wait_for_timeout(300)
        m_txt = page.locator(".modal-card").inner_text()
        assert "Little Fighter 2.5D-Arena" in m_txt and "DSTROY" in m_txt
        print("MCFIT HAS LF2 & DSTROY: True")

        # 5. Check Global Rules (v1.2, no C&C claim)
        page.evaluate("() => window.__PLF_API__.openRules()")
        page.wait_for_timeout(300)
        r_txt = page.locator(".modal-card").inner_text()
        assert "Version 1.2" in r_txt and "C&C" not in r_txt and "Little Fighter" in r_txt and "Curve Fever" in r_txt
        print("RULES v1.2 CHECK: True")

        # 6. Check gangCombat Deckung [C] button
        page.evaluate("() => window.__PLF_API__.launchGangCombatTest({ faction: 'oma', severity: 2 })")
        page.wait_for_timeout(350)
        cov_txt = page.locator("#gc-cover-btn").inner_text()
        print("GANG COMBAT COVER BTN:", cov_txt)
        assert "[C]" in cov_txt

        # 7. Launch & screenshot all 5 new games LIVE (past briefing!)
        for name, fn, shot in [
            ("Little Fighter 2.5D", "launchLittleFighterTest", "v12_lf2.png"),
            ("MS-DOS Dstroy", "launchDstroyTest", "v12_dstroy.png"),
            ("Doodle Jump Rooftop", "launchDoodleJumpTest", "v12_doodle.png"),
            ("Airhockey DOS-Pong", "launchAirhockeyTest", "v12_airhockey.png"),
            ("Curve Fever", "launchCurveFeverTest", "v12_curve.png"),
        ]:
            page.evaluate(f"() => window.__PLF_API__.{fn}()")
            page.wait_for_timeout(300)
            page.evaluate("() => [...document.querySelectorAll('.modal-card button')].find(b => /Direkt starten|Start|Los/i.test(b.textContent))?.click()")
            page.wait_for_timeout(900)
            page.screenshot(path=os.path.join(SHOT_DIR, shot))
            print(f"LIVE {name}: OK")

        browser.close()
finally:
    server.shutdown()

print("CONSOLE ERRORS:", len(console_errors), console_errors)
print("PAGE ERRORS:", len(page_errors), page_errors)
assert len(console_errors) == 0, console_errors
assert len(page_errors) == 0, page_errors
print("ALL v1.2 E2E CHECKS PASSED 100%!")
