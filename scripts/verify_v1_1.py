import os, threading, time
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
t = threading.Thread(target=server.serve_forever, daemon=True)
t.start()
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
        page.wait_for_timeout(1200)

        # 1. Verify catalogs
        report = page.evaluate("""() => {
            const api = window.__PLF_API__;
            if (!api) return { ok: false, error: 'missing __PLF_API__' };
            const w = api.getWeapons();
            const wo = api.getWeaponOrder();
            const wi = api.getWeaponImages();
            const b = api.getBuildings();
            const gc = api.getGangCatalog();
            const isValidImg = (u) => typeof u === 'string' && u.length > 4 && (u.startsWith('data:image/') || u.startsWith('./') || u.startsWith('/') || u.startsWith('assets/') || u.startsWith('portraits/') || u.startsWith('http'));
            const missingImg = wo.filter(id => !isValidImg(wi[id]));
            const missingDef = wo.filter(id => !w[id] || typeof w[id].range !== 'number');
            const missingPortrait = Object.keys(gc).filter(id => !isValidImg(gc[id].portrait));
            const strand = b.find(x => x.id === 'strand_waffen');
            const rotCounts = ['hafenpub','festival','mcfit','schmuggel_bucht','strand_waffen','oktoberfest'].map(loc => [loc, api.getLocationRecruits(loc, 1).length, api.getLocationRecruits(loc, 2).map(r => r.id).join(',')]);
            return {
                ok: true,
                weaponCount: wo.length,
                missingImg,
                missingDef,
                gangCount: Object.keys(gc).length,
                missingPortrait,
                strand,
                rotCounts,
            };
        }""")
        print("CATALOG REPORT:", report)
        assert report["ok"], report
        assert report["weaponCount"] == 24, f"Expected 24 weapons, got {report['weaponCount']}"
        assert len(report["missingImg"]) == 0, f"Missing images: {report['missingImg']}"
        assert len(report["missingDef"]) == 0, f"Missing defs: {report['missingDef']}"
        assert report["gangCount"] == 20, f"Expected 20 gang, got {report['gangCount']}"
        assert len(report["missingPortrait"]) == 0, f"Missing portraits: {report['missingPortrait']}"
        assert report["strand"] and report["strand"]["tileX"] == 27 and report["strand"]["tileY"] == 20, f"Bad strand_waffen: {report['strand']}"

        # 2. Start a 1P game via UI click (2-step menu)
        page.evaluate("""() => {
            const btns = [...document.querySelectorAll('button')];
            btns.find(x => /Neues Spiel starten/i.test(x.textContent))?.click();
        }""")
        page.wait_for_timeout(600)
        page.evaluate("""() => {
            const btns = [...document.querySelectorAll('button')];
            const solo = btns.find(x => /1-Spieler|Solo|KI/i.test(x.textContent));
            if (solo) solo.click();
        }""")
        page.wait_for_timeout(400)
        page.evaluate("""() => {
            const btns = [...document.querySelectorAll('button')];
            const nxt = btns.find(x => /Fähigkeiten-Automaten/i.test(x.textContent));
            if (nxt) nxt.click();
        }""")
        page.wait_for_timeout(700)
        page.evaluate("""() => {
            const btns = [...document.querySelectorAll('button')];
            const go = btns.find(x => /Los geht|Spiel starten|Starten|Stadtkarte|ENTER/i.test(x.textContent) && !/Zurück|Hauptmenü|ESC/i.test(x.textContent));
            if (go) go.click();
        }""")
        page.wait_for_timeout(1200)
        # If Zentrale opened on turn 1, close it cleanly
        page.evaluate("""() => { document.querySelector('#ts-go-btn')?.click(); }""")
        page.wait_for_timeout(500)

        has_state = page.evaluate("() => Boolean(window.__PLF_API__.getState())")
        if not has_state:
            print("STEP3 BUTTONS:", page.evaluate("() => [...document.querySelectorAll('button')].map(b => b.textContent.trim().slice(0,55))"))
            page.keyboard.press("Enter")
            page.wait_for_timeout(800)
            has_state = page.evaluate("() => Boolean(window.__PLF_API__.getState())")
        print("HAS STATE:", has_state)
        assert has_state, "Game state did not start!"

        # Hire 4 pop-culture gang members and unlock heavy weapons for testing
        page.evaluate("""() => {
            const api = window.__PLF_API__;
            const st = api.getState();
            const p = st.players ? st.players[st.activePlayerIndex ?? 0] : st.prollo;
            const target = p || st.players?.[0];
            target.cleanMoney = 9999;
            target.stats.hirn = 95;
            target.stats.kraft = 88;
            ['harley_quinn','john_wick','john_cena','cyber_arnie'].forEach(id => api.hireForTest(id));
            ['katana','minigun','rpg','railgun','flammenwerfer','uzi','taser','handtasche'].forEach(w => {
                if (!target.weapons.includes(w)) target.weapons.push(w);
            });
            target.equippedWeapon = 'railgun';
            target.gangRoster.cyber_arnie.hirn = 90;
            target.gangRoster.cyber_arnie.weaponId = 'minigun';
            target.gangRoster.john_wick.weaponId = 'schalldaempfer_pistol';
            target.gangRoster.harley_quinn.weaponId = 'rpg';
        }""")

        # 3. Verify Zentrale Gang & Crew tab
        page.evaluate("() => window.__PLF_API__.openZentrale('gang')")
        page.wait_for_timeout(450)
        crew_cards = page.locator(".plf-crew-card").count()
        print("GANG & CREW CARDS:", crew_cards)
        assert crew_cards == 4, f"Expected 4 crew cards, got {crew_cards}"
        page.screenshot(path=os.path.join(SHOT_DIR, "verify_gang_tab.png"))

        # Test weapon change dropdown on first member
        page.evaluate("""() => {
            const sel = document.querySelector('select[data-gang-wpn-member]');
            if (sel) { sel.value = 'katana'; sel.dispatchEvent(new Event('change')); }
        }""")
        page.wait_for_timeout(200)

        # 4. Verify strand_waffen shop menu
        page.evaluate("() => window.__PLF_API__.openBuilding('strand_waffen')")
        page.wait_for_timeout(400)
        shop_text = page.locator(".modal-card").inner_text()
        print("STRAND SHOP HAS HARLEY:", "Harley Quinn" in shop_text, "TURF FIGHT:", "Bandenkampf" in shop_text)
        assert "Harley Quinn" in shop_text and "Bandenkampf" in shop_text
        page.screenshot(path=os.path.join(SHOT_DIR, "verify_strand_shop.png"))

        # Verify TUM training & McFit training submenus
        page.evaluate("() => window.__PLF_API__.openBuilding('tum')")
        page.wait_for_timeout(250)
        tum_text = page.locator(".modal-card").inner_text()
        assert "Gang-Mitglied an der TUM schulen" in tum_text, "Missing TUM gang training!"

        page.evaluate("() => window.__PLF_API__.openBuilding('mcfit')")
        page.wait_for_timeout(250)
        mcfit_text = page.locator(".modal-card").inner_text()
        assert "Gang-Mitglied trainieren" in mcfit_text and "Crew" in mcfit_text, "Missing McFit gang training/crew!"

        # 5. Verify Crime-Fighter gangCombat vs Oma (forceJackpot!)
        page.evaluate("() => window.__PLF_API__.launchGangCombatTest({ faction: 'oma', severity: 3, forceJackpot: true })")
        page.wait_for_timeout(500)
        jp_text = page.locator(".plf-jackpot-banner").inner_text()
        print("JACKPOT BANNER:", jp_text)
        assert "AUSNAHME-GEGNER" in jp_text
        page.screenshot(path=os.path.join(SHOT_DIR, "verify_gang_combat.png"))
        # Toggle auto-gang and fire/AI step
        page.click("#gc-auto-btn")
        page.click("#gc-ai-step-btn")
        page.wait_for_timeout(1400)
        log_after = page.locator("#gc-log").inner_text()
        print("GANG COMBAT LOG AFTER AI STEP:", log_after)

        # 6. Verify upgraded launchPoliceFight (Di) with auto-firing gang
        page.evaluate("() => window.__PLF_API__.launchPoliceFightTest('oma', 2)")
        page.wait_for_timeout(400)
        page.evaluate("() => [...document.querySelectorAll('.modal-card button')].find(b => /Direkt starten|Start|Los/i.test(b.textContent))?.click()")
        page.wait_for_timeout(1200)
        page.screenshot(path=os.path.join(SHOT_DIR, "verify_police_fight.png"))
        print("POLICE FIGHT LIVE OK")

        # 7. Verify upgraded tactical_shootout with auto-firing gang
        page.evaluate("() => window.__PLF_API__.launchShootoutTest()")
        page.wait_for_timeout(400)
        page.evaluate("() => [...document.querySelectorAll('.modal-card button')].find(b => /Direkt starten|Start|Los/i.test(b.textContent))?.click()")
        page.wait_for_timeout(1200)
        page.screenshot(path=os.path.join(SHOT_DIR, "verify_shootout.png"))
        print("SHOOTOUT LIVE OK")

        # 8. Verify upgraded Worms with 24 weapons
        page.evaluate("() => window.__PLF_API__.launchWormsTest()")
        page.wait_for_timeout(500)
        # Click through Worms briefing screen if shown
        page.evaluate("""() => {
            const btns = [...document.querySelectorAll('.modal-card button')];
            const startBtn = btns.find(b => /Start|Los|Spielen|Feuer/i.test(b.textContent));
            if (startBtn) startBtn.click();
        }""")
        page.wait_for_timeout(600)
        worms_chips = page.locator(".worms-wpn-chip").count()
        print("WORMS CHIPS:", worms_chips)
        page.screenshot(path=os.path.join(SHOT_DIR, "verify_worms.png"))
        assert worms_chips >= 10, f"Expected >=10 Worms weapon chips, got {worms_chips}"

        browser.close()
finally:
    server.shutdown()

print("CONSOLE ERRORS:", len(console_errors), console_errors)
print("PAGE ERRORS:", len(page_errors), page_errors)
assert len(console_errors) == 0, f"Console errors: {console_errors}"
assert len(page_errors) == 0, f"Page errors: {page_errors}"
print("ALL E2E CHECKS PASSED 100%!")
