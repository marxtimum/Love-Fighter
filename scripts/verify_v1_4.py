import os
import sys
from playwright.sync_api import sync_playwright

HTML_PATH = "/home/antigravity/project-love-fighter/Project_Love_Fighter_v1_4.html"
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

        # 1. Start game
        start_btn = page.locator("#home-new-btn, #btn-quick-start, button:has-text('Neues Spiel'), button:has-text('Spiel starten')").first
        if start_btn.count() > 0:
            start_btn.click()
            page.wait_for_timeout(350)
        for _ in range(3):
            if page.evaluate("() => !!window.__PLF_API__.getState()"):
                break
            go = page.locator("button:has-text('Start'), button:has-text('Los geht'), button:has-text('STARTEN'), .btn-amber").first
            if go.count() > 0 and go.is_visible():
                go.click()
                page.wait_for_timeout(300)
        assert page.evaluate("() => !!window.__PLF_API__.getState()"), "Game failed to start!"
        print("OK Game started")

        # 2. Verify ALL 20 gang portraits are real Retro Pop-Art JPEGs (NO SVG placeholders left!)
        portrait_check = page.evaluate("""() => {
            const cat = window.__PLF_API__.getGangCatalog();
            const bad = [];
            for (const id of Object.keys(cat)) {
                const src = window.__PLF_API__.getGangPortrait(id);
                if (!src || !src.startsWith('data:image/jpeg;base64,')) {
                    bad.push({ id, prefix: (src || '').slice(0, 40) });
                }
            }
            return { total: Object.keys(cat).length, bad };
        }""")
        assert portrait_check["total"] == 20, f"Expected 20 gang members, got {portrait_check['total']}"
        assert len(portrait_check["bad"]) == 0, f"Non-JPEG portraits found: {portrait_check['bad']}"
        print("OK All 20/20 gang portraits are real JPEG Retro Pop-Art images!")

        # Hire 4 varied members and screenshot Gang & Crew tab
        for gid in ["harley_quinn", "john_wick", "cyber_arnie", "wade"]:
            page.evaluate(f"() => window.__PLF_API__.hireForTest('{gid}')")
        page.evaluate("() => window.__PLF_API__.openZentrale('gang')")
        page.wait_for_timeout(350)
        page.screenshot(path=os.path.join(ART_DIR, "v14_gang_portraits.png"))
        print("OK Captured v14_gang_portraits.png")

        # 3. Verify Little Fighter default keybindings (P1: 8456 + - . , m | P2: tfgh + q a y e)
        lf_kb = page.evaluate("() => window.__PLF_API__.getKeybindings('little_fighter')")
        assert lf_kb["p1"] == {"up": "8", "left": "4", "down": "5", "right": "6", "attack": "-", "jump": ".", "block": ",", "special": "m"}, f"Wrong LF P1 defaults: {lf_kb['p1']}"
        assert lf_kb["p2"] == {"up": "t", "left": "f", "down": "g", "right": "h", "attack": "q", "jump": "a", "block": "y", "special": "e"}, f"Wrong LF P2 defaults: {lf_kb['p2']}"
        print("OK Little Fighter exact defaults verified:", lf_kb)

        # Open Little Fighter & verify Steuerung modal + rebind + persist + reset
        page.evaluate("() => window.__PLF_API__.launchLittleFighterTest(true)")
        page.wait_for_timeout(200)
        b_btn = page.locator("button:has-text('Start'), button:has-text('LOS'), button:has-text('starten')").first
        if b_btn.count() > 0 and b_btn.is_visible():
            b_btn.click()
            page.wait_for_timeout(250)
        assert page.locator("#lf-keys-btn").count() == 1, "Missing #lf-keys-btn"
        # Press P1 movement/attack keys
        page.keyboard.down("6"); page.wait_for_timeout(120); page.keyboard.up("6")
        page.keyboard.press("-")
        page.wait_for_timeout(120)
        page.screenshot(path=os.path.join(ART_DIR, "v14_little_fighter.png"))
        page.locator("#lf-keys-btn").click()
        page.wait_for_timeout(200)
        assert page.locator("#plf-keybind-overlay").is_visible(), "Keybindings modal did not open!"
        # Rebind P1 special to 'z'
        page.locator('[data-kb-bind="p1:special"]').click()
        page.wait_for_timeout(100)
        page.keyboard.press("z")
        page.wait_for_timeout(150)
        rebound = page.evaluate("() => window.__PLF_API__.getKeybindings('little_fighter').p1.special")
        assert rebound == "z", f"Expected rebound key 'z', got '{rebound}'"
        saved_ls = page.evaluate("() => JSON.parse(localStorage.getItem('plf_keybindings_v1')).little_fighter.p1.special")
        assert saved_ls == "z", f"Expected localStorage saved 'z', got '{saved_ls}'"
        page.screenshot(path=os.path.join(ART_DIR, "v14_keybindings.png"))
        # Reset back to default
        page.locator("#kb-reset-game").click()
        page.wait_for_timeout(100)
        restored = page.evaluate("() => window.__PLF_API__.getKeybindings('little_fighter').p1.special")
        assert restored == "m", f"Expected reset key 'm', got '{restored}'"
        page.locator("#kb-done-btn").click()
        page.wait_for_timeout(150)
        print("OK Keybindings modal, rebind, localStorage save & reset verified")

        # 4. Verify Steuerung button in Dstroy, Airhockey, Curve Fever, Zentrale Settings
        for fn, btn_id, name in [
            ("launchDstroyTest()", "#ds-keys-btn", "Dstroy"),
            ("launchAirhockeyTest()", "#ah-keys-btn", "Airhockey"),
            ("launchCurveFeverTest()", "#cf-keys-btn", "Curve Fever"),
        ]:
            page.evaluate(f"() => window.__PLF_API__.{fn}")
            page.wait_for_timeout(180)
            go = page.locator("button:has-text('Start'), button:has-text('LOS'), button:has-text('starten')").first
            if go.count() > 0 and go.is_visible():
                go.click()
                page.wait_for_timeout(200)
            assert page.locator(btn_id).count() == 1, f"Missing {btn_id} in {name}"
            print(f"OK {name} has {btn_id}")

        page.evaluate("() => window.__PLF_API__.openZentrale('settings')")
        page.wait_for_timeout(200)
        assert page.locator("#ts-open-keybindings").count() == 1, "Missing #ts-open-keybindings in Zentrale Settings"
        print("OK Zentrale Settings has #ts-open-keybindings")

        # 5. Verify Love Worms 2.5 (1280x600 map, jumping, melee-only fists = 0 projectiles, sky weapon drops!)
        page.evaluate("() => window.__PLF_API__.launchWormsUnarmedTest()")
        page.wait_for_timeout(250)
        go = page.locator("button:has-text('Start'), button:has-text('LOS'), button:has-text('starten')").first
        if go.count() > 0 and go.is_visible():
            go.click()
            page.wait_for_timeout(350)
        w0 = page.evaluate("() => window.__PLF_WORMS_STATE__()")
        assert w0["worldW"] == 1280 and w0["worldH"] == 600, f"Unexpected Worms world size: {w0}"
        assert w0["weaponCrates"] >= 1, f"Expected sky weapon crates when unarmed, got: {w0}"
        assert w0["selectedWpn"] == "faust", f"Expected fists selected, got {w0['selectedWpn']}"

        # Jump!
        y_before = w0["fighters"][0]["y"]
        page.keyboard.press("e")
        page.wait_for_timeout(160)
        w_air = page.evaluate("() => window.__PLF_WORMS_STATE__()")
        assert w_air["fighters"][0]["y"] < y_before or not w_air["fighters"][0]["onGround"], f"Jump did not lift fighter! before={y_before}, after={w_air['fighters'][0]}"
        print(f"OK Love Worms jumping works (y: {y_before} -> {w_air['fighters'][0]['y']})")

        # Screenshot Love Worms (overview toggle for big-map view!)
        page.locator("#wm-overview-btn").click()
        page.wait_for_timeout(180)
        page.screenshot(path=os.path.join(ART_DIR, "v14_love_worms.png"))

        # Wait to land then fire fists from far away -> MUST spawn 0 projectiles!
        page.wait_for_timeout(900)
        page.keyboard.press(" ")
        page.wait_for_timeout(120)
        w_fire = page.evaluate("() => window.__PLF_WORMS_STATE__()")
        assert w_fire["projectiles"] == 0, f"Fists must NOT shoot projectiles! got {w_fire['projectiles']}"
        print(f"OK Love Worms fists are melee-only (0 projectiles, crates={w_fire['weaponCrates']}, msg='{w_fire['statusMsg']}')")

        # 6. Rules header v1.4
        page.evaluate("() => window.__PLF_API__.openRules()")
        page.wait_for_timeout(200)
        rh = page.locator(".modal-header h2").first.inner_text()
        assert "1.4" in rh, f"Expected Version 1.4 in rules, got {rh}"
        print("OK Rules header:", rh)

        browser.close()

    if errors:
        print("ERRORS FOUND:")
        for e in errors:
            print(" ", e)
        sys.exit(1)
    print("\nALL V1.4 VERIFICATION CHECKS PASSED WITH 0 ERRORS!")

if __name__ == "__main__":
    run()
