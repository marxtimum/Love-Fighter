import os
import sys
from playwright.sync_api import sync_playwright

HTML_PATH = "/home/antigravity/project-love-fighter/Project_Love_Fighter_v1_3.html"
ART_DIR = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/e1e6baef-6149-4765-ae72-0aa57d30b9ed"

errors = []

def run():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1280, "height": 800})
        page.on("console", lambda m: errors.append(f"CONSOLE {m.type}: {m.text}") if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(f"PAGEERROR: {e}"))

        page.goto(f"file://{HTML_PATH}", wait_until="load")
        page.wait_for_timeout(500)

        # 1. Gamepad hook initialized
        gp = page.evaluate("() => window.__PLF_API__.getGamepadStatus()")
        assert gp is not None, "Gamepad status not initialized!"
        print("OK Gamepad:", gp)

        # 2. Rules version 1.3 check
        page.evaluate("() => window.__PLF_API__.openRules()")
        page.wait_for_timeout(200)
        rules_h2 = page.locator(".modal-header h2").first.inner_text()
        assert "1.3" in rules_h2, f"Expected Version 1.3 in rules header, got: {rules_h2}"
        print("OK Rules header:", rules_h2)
        page.keyboard.press("Escape")
        page.wait_for_timeout(200)

        # 3. Start a new game (click quick start or main start button)
        start_btn = page.locator("#home-new-btn, #btn-quick-start, button:has-text('Neues Spiel'), button:has-text('Spiel starten')").first
        if start_btn.count() > 0:
            start_btn.click()
            page.wait_for_timeout(400)
        # If setup modal appeared, start immediately
        for _ in range(3):
            if page.evaluate("() => !!window.__PLF_API__.getState()"):
                break
            go = page.locator("button:has-text('Start'), button:has-text('Los geht'), button:has-text('STARTEN'), #setup-start-btn, .btn-amber").first
            if go.count() > 0 and go.is_visible():
                go.click()
                page.wait_for_timeout(350)
        assert page.evaluate("() => !!window.__PLF_API__.getState()"), "Game state did not initialize!"
        print("OK Game started")

        # 4. Zentrale fast arrow navigation check
        page.evaluate("() => window.__PLF_API__.openZentrale('overview')")
        page.wait_for_timeout(300)
        tab_strip_count = page.locator(".zentrale-tab-strip").count()
        assert tab_strip_count == 0, f"Expected 0 .zentrale-tab-strip elements, got {tab_strip_count}"
        corner = page.locator("#ts-corner-settings")
        assert corner.count() == 1, "Missing #ts-corner-settings button!"
        assert corner.get_attribute("data-skip-arrow") == "1", "#ts-corner-settings missing data-skip-arrow=1"
        card6 = page.locator('.pop-nav-card[data-hotkey="6"]')
        assert card6.count() == 1 and "Gang & Crew" in card6.inner_text(), f"Unexpected card [6]: {card6.inner_text() if card6.count() else 'MISSING'}"

        # Arrow navigation must NEVER focus #ts-corner-settings
        focused_ids = []
        for _ in range(12):
            page.keyboard.press("ArrowDown")
            page.wait_for_timeout(40)
            fid = page.evaluate("() => document.querySelector('.kb-focus')?.id || ''")
            focused_ids.append(fid)
        assert "ts-corner-settings" not in focused_ids, f"Arrow nav focused corner options! {focused_ids}"
        page.screenshot(path=os.path.join(ART_DIR, "v13_zentrale.png"))
        print("OK Zentrale fast menu (no tab strip, corner [O], card [6] Gang & Crew, arrow keys skip corner)")

        # Pressing 'o' jumps straight to settings tab
        page.keyboard.press("o")
        page.wait_for_timeout(250)
        assert page.locator("#ts-toggle-music").count() > 0 or page.locator("text=Speicher").count() > 0, "Pressing 'o' did not open settings tab!"
        print("OK Hotkey [O] opens settings tab")

        # 5. Hire Zoran & test Car Hijack Mini-Challenge
        page.evaluate("() => window.__PLF_API__.hireForTest('fluchtfahrer')")
        page.evaluate("() => window.__PLF_API__.launchHijackTest('porsche_911')")
        page.wait_for_timeout(350)
        hj_text = page.locator(".modal-card").inner_text()
        assert "LUXUS" in hj_text or "3 Timing-Ringe" in hj_text, f"Unexpected hijack modal text: {hj_text}"
        assert "Zoran" in hj_text, f"Expected Zoran bonus text in hijack modal: {hj_text}"
        page.screenshot(path=os.path.join(ART_DIR, "v13_hijack.png"))
        print("OK Car hijack mini-challenge (3 rings + Zoran bonus)")
        page.keyboard.press("Escape")
        page.wait_for_timeout(200)

        # 6. Papa Helmut Finale Stage 1 (IKEA maze, no letter, no countdown)
        page.evaluate("() => window.__PLF_API__.launchHelmutTest()")
        page.wait_for_timeout(250)
        brief_btn = page.locator("button:has-text('Start'), button:has-text('LOS'), button:has-text('starten')").first
        if brief_btn.count() > 0 and brief_btn.is_visible():
            brief_btn.click()
            page.wait_for_timeout(350)
        helmut_text = page.locator(".modal-card").inner_text()
        assert "IKEA" in helmut_text, f"Expected IKEA in Helmut Stage 1: {helmut_text}"
        assert "Kein Zeitdruck" in helmut_text, f"Expected no time pressure badge in Helmut Stage 1: {helmut_text}"
        page.screenshot(path=os.path.join(ART_DIR, "v13_helmut_ikea.png"))
        print("OK Papa Helmut Stage 1 (IKEA showroom, no letter, no time pressure)")

        # 7. Werner Finale Stage 3 (custom message typed by Anni)
        page.evaluate("() => window.__PLF_API__.launchWernerTest(3)")
        page.wait_for_timeout(300)
        canvas = page.locator("#wf-s3-canvas")
        assert canvas.count() == 1, "Missing #wf-s3-canvas"
        canvas.click()
        page.wait_for_timeout(300)
        msg_input = page.locator("#wf-custom-msg")
        assert msg_input.is_visible(), "Expected #wf-custom-msg to appear after walking to Klein-Tobi"
        custom_msg = "Du schaffst alles, kleiner Tobi! ❤️"
        msg_input.fill(custom_msg)
        page.locator("#wf-save-msg").click()
        page.wait_for_timeout(300)
        cert_text = page.locator("#wf-cert-text").inner_text()
        assert custom_msg in cert_text, f"Custom message missing from cert: {cert_text}"
        saved_msg = page.evaluate("""() => {
            const st = window.__PLF_API__.getState();
            return st.players[st.activePlayerIndex].kleinTobiMessage;
        }""")
        assert saved_msg == custom_msg, f"Saved message mismatch: {saved_msg}"
        page.screenshot(path=os.path.join(ART_DIR, "v13_werner_stage3.png"))
        print("OK Werner Stage 3 (custom Klein-Tobi message typed, shown & saved)")

        browser.close()

    if errors:
        print("ERRORS FOUND:")
        for e in errors:
            print(" ", e)
        sys.exit(1)
    print("\nALL V1.3 VERIFICATION CHECKS PASSED WITH 0 ERRORS!")

if __name__ == "__main__":
    run()
