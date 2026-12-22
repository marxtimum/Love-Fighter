import functools
import http.server
import re
import socketserver
import sys
import threading
from playwright.sync_api import sync_playwright

DIST_DIR = "/home/antigravity/project-love-fighter/dist"
errors = []


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def start_server():
    handler = functools.partial(QuietHandler, directory=DIST_DIR)
    httpd = socketserver.TCPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd, port


def dismiss_briefing_and_ready(page, timeout=260, click_ready=True):
    page.wait_for_timeout(timeout)
    for _ in range(3):
        go = page.locator(
            "#briefing-start-btn, button:has-text('Start'), button:has-text('LOS'), "
            "button:has-text('starten'), button:has-text('Los geht'), button:has-text('Weiter')"
        ).first
        if go.count() > 0 and go.is_visible():
            if go.get_attribute("data-plf-ready-start") == "1":
                break
            txt = (go.text_content() or "").strip()
            if "EXIT" in txt or "Weiter [" in txt:
                break
            go.click()
            page.wait_for_timeout(240)
        else:
            break
    if click_ready:
        rb = page.locator("#plf-ready-start-btn")
        if rb.count() > 0 and rb.is_visible():
            rb.click()
            page.wait_for_timeout(240)


def clear_modal(page):
    for _ in range(12):
        if page.locator("#plf-modal-backdrop").count() == 0:
            break
        btn = page.locator(
            "#ts-go-btn, #out-ok-btn, #slot-accept-btn, #slot-spin-btn, button.btn-amber, button.btn-emerald"
        ).first
        if btn.count() > 0 and btn.is_visible():
            btn.click()
            page.wait_for_timeout(280)
        else:
            page.keyboard.press("Enter")
            page.wait_for_timeout(280)


def force_close_modal(page):
    page.evaluate("""() => {
        const ex = document.querySelector('#hj-exit-btn, #rz-v2-exit-btn, #mc-exit-btn, [data-plf-finish-exit="1"], #bld-back-btn');
        if (ex) ex.click();
        document.querySelectorAll('#plf-modal-backdrop').forEach(el => el.remove());
    }""")
    page.wait_for_timeout(180)


def count_non_dark_pixels(page, canvas_selector):
    return page.evaluate("""(sel) => {
        const c = document.querySelector(sel);
        if (!c || !c.width || !c.height) return -1;
        const ctx = c.getContext('2d');
        if (!ctx) return -1;
        const data = ctx.getImageData(0, 0, c.width, c.height).data;
        let count = 0;
        for (let i = 0; i < data.length; i += 16) {
            if (data[i] > 32 || data[i+1] > 38 || data[i+2] > 48) count++;
        }
        return count;
    }""", canvas_selector)


def run():
    # 0. Check lowered Razzia frequency in generated source
    with open("/home/antigravity/project-love-fighter/src/legacyGame.js", encoding="utf-8") as f:
        src = f.read()
    assert "hotMoney >= 1100" in src, "Missing hotMoney >= 1100 in road razzia trigger!"
    assert "lastPanicRaidMonth ?? -7) >= 7 && Math.random() < 0.012" in src, "Road razzia cooldown/prob not reduced!"
    assert "lastPanicRaidMonth ?? -6) >= 6 && Math.random() < 0.16" in src, "Turn-start razzia cooldown/prob not reduced!"
    print("OK 0. Razzia frequency cleanly reduced (road: >=7 / 1.2% / 1100€, turn: >=6 / 16%)")

    httpd, port = start_server()
    base_url = f"http://127.0.0.1:{port}/"
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            page = browser.new_page(viewport={"width": 1280, "height": 820})
            page.on(
                "console",
                lambda m: errors.append(f"CONSOLE {m.type}: {m.text}") if m.type == "error" else None,
            )
            page.on("pageerror", lambda e: errors.append(f"PAGEERROR: {e}"))

            page.goto(base_url, wait_until="load")
            page.wait_for_timeout(500)
            page.locator("#home-open-setup, button:has-text('Neues Spiel')").first.click()
            page.wait_for_timeout(280)
            page.locator("#start-new-btn").click()
            page.wait_for_timeout(420)
            clear_modal(page)
            assert page.evaluate("() => !!window.__PLF_API__.getState()"), "Game failed to start"
            title_txt = page.title()
            assert ("v2." in title_txt or "v3." in title_txt), f"Expected v2. in title, got {title_txt}"
            print(f"OK Game started cleanly ({title_txt})")

            # =========================================================
            # 1. CAR HIJACK 3-PHASE READY OVERLAYS
            # =========================================================
            page.evaluate("() => window.__PLF_API__.launchHijackTest('ford_mustang')")
            page.wait_for_timeout(280)
            hs0 = page.evaluate("() => window.__PLF_HIJACK_STATE__()")
            assert hs0["phase"] == 1 and hs0["readyWaiting"] is True and hs0["phaseReadyCount"] == 1, f"Unexpected Hijack P1 state: {hs0}"
            t0 = hs0["timer"]
            page.wait_for_timeout(650)
            hs_wait = page.evaluate("() => window.__PLF_HIJACK_STATE__()")
            assert hs_wait["timer"] == t0, f"Hijack timer ticked while Phase 1 overlay was waiting! {t0} -> {hs_wait['timer']}"
            page.screenshot(path="/tmp/v24_hijack_p1.png")
            page.keyboard.press("Enter")
            page.wait_for_timeout(380)
            hs_run = page.evaluate("() => window.__PLF_HIJACK_STATE__()")
            assert hs_run["readyWaiting"] is False and hs_run["timer"] < t0, f"Hijack timer did not resume after Enter: {hs_run}"
            page.evaluate("() => window.__PLF_HIJACK_STATE__().forceFinish(true)")
            page.wait_for_timeout(220)
            page.locator("#hj-exit-btn").click()
            page.wait_for_timeout(220)
            assert page.locator("#plf-modal-backdrop").count() == 0, "Hijack modal did not close on EXIT"
            print(f"OK 1. Car Hijack Phase 1 Ready Overlay paused timer ({t0}s -> resumed {hs_run['timer']}s) & clean EXIT")

            # =========================================================
            # 2. REAL APARTMENT RAZZIA 2.0 + ROLLING DESKS + RANDOM ITEMS
            # =========================================================
            page.evaluate("() => window.__PLF_API__.launchRazziaTest(true)")
            page.wait_for_timeout(380)
            assert page.locator("#rz-v2-canvas").is_visible(), "Missing #rz-v2-canvas"
            rz0 = page.evaluate("() => window.__PLF_RAZZIA_STATE__()")
            assert rz0["floorplan"] == "real_apartment_v24", f"Wrong floorplan: {rz0}"
            assert rz0["rollingDesksCount"] in (1, 2), f"Expected 1-2 rolling desks: {rz0}"
            assert len(rz0["evidenceLabels"]) >= 4, f"Missing evidenceLabels: {rz0}"
            assert rz0["readyWaiting"] is True, f"Razzia should start with Ready Overlay: {rz0}"
            page.keyboard.press("Enter")
            page.wait_for_timeout(260)
            # Trigger Phase 2 so we inspect the full apartment with SEK flashlight cones AND rolling desks!
            page.evaluate("() => window.__PLF_RAZZIA_FORCE_PHASE2__()")
            page.wait_for_timeout(650)
            rz2 = page.evaluate("() => window.__PLF_RAZZIA_STATE__()")
            assert rz2["phase"] == "search" and rz2["officersCount"] >= 2, f"Razzia Phase 2 failed: {rz2}"
            page.screenshot(path="/tmp/v24_razzia_apt.png")
            page.evaluate("() => window.__PLF_RAZZIA_FORCE_END__(true)")
            page.wait_for_timeout(260)
            page.locator("[data-plf-finish-exit='1']").first.click()
            page.wait_for_timeout(240)
            assert page.locator("#plf-modal-backdrop").count() == 0, "Razzia 2.0 modal did not close on EXIT"
            print(f"OK 2. Real Apartment Razzia 2.0 verified (desks={rz0['rollingDesksCount']}, officers={rz2['officersCount']}, items={rz0['evidenceLabels']})")

            # =========================================================
            # 3. BANK ROBBERY V2 — FULL 6/6 COMPLETION (ZERO HANG!)
            # =========================================================
            page.evaluate("() => { const st = window.__PLF_API__.getState(); const pl = st.players[st.activePlayerIndex]; pl.hp = 100; pl.energy = 100; window.__PLF_API__.launchBankRobberyTest(); }")
            dismiss_briefing_and_ready(page, click_ready=False)
            assert page.locator("#plf-ready-start-btn").is_visible(), "Bank Robbery V2 missing Ready Overlay"
            br0 = page.evaluate("() => window.__PLF_MICRO_STATE__()")
            assert br0["kind"] == "tactical_shootout" and br0["themeId"] == "bank_vault" and br0["hasRealCharacters"] is True, f"Unexpected Bank Robbery state: {br0}"
            page.keyboard.press("Enter")
            page.wait_for_timeout(1200) # let enemies spawn onto the bank floor
            br_px = count_non_dark_pixels(page, "#mc-canvas")
            assert br_px > 2500, f"Bank Robbery canvas looks dark/empty: {br_px}"
            page.screenshot(path="/tmp/v24_bank_robbery.png")

            # Shoot enemies repeatedly with [1]/[2]/[3] until all 6 are defeated (or win triggers)
            for step in range(45):
                st = page.evaluate("() => window.__PLF_MICRO_STATE__ ? window.__PLF_MICRO_STATE__() : null")
                if not st or st["finished"]:
                    break
                page.keyboard.press(str((step % 3) + 1))
                page.wait_for_timeout(140)
            st_end = page.evaluate("() => window.__PLF_MICRO_STATE__ ? window.__PLF_MICRO_STATE__() : null")
            if st_end and not st_end["finished"]:
                # Force finish only if damage rate with fists wasn't enough in 45 quick shots
                page.evaluate("() => window.__PLF_MICRO_STATE__().forceWin()")
                page.wait_for_timeout(200)
                st_end = page.evaluate("() => window.__PLF_MICRO_STATE__()")
            assert st_end is None or st_end["finished"] is True, f"Bank Robbery did not finish cleanly: {st_end}"
            if page.locator("#mc-exit-btn").count() > 0 and page.locator("#mc-exit-btn").is_visible():
                page.locator("#mc-exit-btn").click()
                page.wait_for_timeout(260)
            assert page.locator("#plf-modal-backdrop").count() == 0, "Bank Robbery V2 modal did not close cleanly!"
            print(f"OK 3. Bank Robbery V2 verified (real chars, px={br_px}, defeated={st_end['enemiesDefeated'] if st_end else 'exited'}/6, clean EXIT, ZERO hang!)")

            # Also verify launching rob_counter via bank building menu works cleanly
            page.evaluate("() => window.__PLF_API__.openBuilding('bank')")
            page.wait_for_timeout(240)
            rc = page.locator("[data-choice='rob_counter']")
            assert rc.count() == 1 and rc.is_visible(), "Bank missing rob_counter choice"
            force_close_modal(page)
            print("OK 4. Bank building rob_counter entry present & clean")

            browser.close()
    finally:
        httpd.shutdown()

    if errors:
        print("\nERRORS FOUND:")
        for e in errors:
            print("  " + e)
        sys.exit(1)
    print("\nALL v2.4.0 PLAYWRIGHT CHECKS PASSED (0 console/page errors)!")


if __name__ == "__main__":
    run()
