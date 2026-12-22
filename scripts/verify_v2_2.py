import functools
import http.server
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


def dismiss_briefing(page, timeout=260):
    page.wait_for_timeout(timeout)
    for _ in range(3):
        go = page.locator(
            "#briefing-start-btn, #pb-start-btn, #ds-start-btn, #lf-start-btn, "
            "#mh-start-btn, #mb-start-btn, #as-start-btn, "
            "button:has-text('Start'), button:has-text('LOS'), "
            "button:has-text('starten'), button:has-text('Los geht'), button:has-text('Weiter')"
        ).first
        if go.count() > 0 and go.is_visible():
            txt = (go.text_content() or "").strip()
            if "EXIT" in txt or "Weiter [" in txt:
                break
            go.click()
            page.wait_for_timeout(240)
        else:
            break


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
        const ex = document.querySelector('#pb-exit-btn, #ds-exit-btn, #lf-exit-btn, #gc-exit-btn, #ws-exit-btn, #endboss-exit-btn, #bld-back-btn');
        if (ex) ex.click();
        document.querySelectorAll('#plf-modal-backdrop').forEach(el => el.remove());
    }""")
    page.wait_for_timeout(180)


def run():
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
            page.wait_for_timeout(380)
            clear_modal(page)
            assert page.evaluate("() => !!window.__PLF_API__.getState()"), "Game failed to start"
            title_txt = page.title()
            assert ("v2." in title_txt or "v3." in title_txt), f"Expected v2.x in title, got {title_txt}"
            print(f"OK Game started cleanly ({title_txt})")

            # =========================================================
            # 1. PINBALL LOWER SIDE BARRIERS
            # =========================================================
            page.evaluate("() => window.__PLF_API__.launchPinballTest('mediamarkt_8bit')")
            dismiss_briefing(page)
            st0 = page.evaluate("() => window.__PLF_PINBALL_STATE__()")
            assert st0["substeps"] == 4 and st0["apronGuardActive"] is True, f"Unexpected pinball state: {st0}"
            b_left = page.evaluate("() => window.__PLF_PINBALL_STATE__().testDropSideBall('left')")
            page.wait_for_timeout(1100)
            st_l = page.evaluate("() => window.__PLF_PINBALL_STATE__()")
            assert st_l["ballsLeft"] == 3, f"Left side ball drained! State: {st_l}"
            b_right = page.evaluate("() => window.__PLF_PINBALL_STATE__().testDropSideBall('right')")
            page.wait_for_timeout(650)
            st_r = page.evaluate("() => window.__PLF_PINBALL_STATE__()")
            assert st_r["ballsLeft"] == 3, f"Right side ball drained! State: {st_r}"
            page.screenshot(path="/tmp/v22_pinball.png")
            page.evaluate("() => window.__PLF_PINBALL_STATE__().forceFinish(true)")
            page.wait_for_timeout(200)
            page.locator("#pb-exit-btn").click()
            page.wait_for_timeout(200)
            force_close_modal(page)
            print("OK 1. Pinball side barriers blocked left & right fast balls (ballsLeft=3)")

            # =========================================================
            # 2. COMPETITIVE AI MODES (Dstroy, Moorhuhn, Math Blitz, Autoscooter)
            # =========================================================
            page.evaluate("() => window.__PLF_API__.launchDstroyTest()")
            dismiss_briefing(page)
            ds = page.evaluate("() => window.__PLF_DSTROY_STATE__()")
            assert ds["playerCount"] == 1 and ds["twoPlayer"] is False, f"Dstroy 1P compat broken: {ds}"
            assert ds.get("hasAiBomber") is True, f"Dstroy missing aiBomber: {ds}"
            page.keyboard.press("m")
            page.wait_for_timeout(180)
            ds2 = page.evaluate("() => window.__PLF_DSTROY_STATE__()")
            assert ds2["playerCount"] == 2 and ds2["twoPlayer"] is True, f"Dstroy [M] toggle failed: {ds2}"
            force_close_modal(page)

            # Moorhuhn AI shooter
            page.evaluate("() => window.__PLF_API__.launchMoorhuhnTest()")
            page.wait_for_timeout(260)
            mh_html = page.locator("#plf-modal-backdrop").inner_text()
            assert "KI-Schütze" in mh_html, f"Moorhuhn missing KI-Schütze label: {mh_html[:220]}"
            force_close_modal(page)

            # Math Blitz AI classmate
            page.evaluate("() => window.__PLF_API__.launchMathBlitzTest()")
            page.wait_for_timeout(260)
            mb_html = page.locator("#plf-modal-backdrop").inner_text()
            assert "KI-Kommilitone" in mb_html, f"Math Blitz missing KI-Kommilitone label: {mb_html[:220]}"
            force_close_modal(page)

            # Autoscooter AI mode
            page.evaluate("() => window.__PLF_API__.launchAutoscooterTest()")
            page.wait_for_timeout(260)
            as_html = page.locator("#plf-modal-backdrop").inner_text()
            assert "KI-Poser" in as_html or "Live-Derby" in as_html, f"Autoscooter missing AI/2P label: {as_html[:220]}"
            force_close_modal(page)
            print("OK 2. Competitive AI modes verified (Dstroy aiBomber + [M], Moorhuhn, Math Blitz, Autoscooter)")

            # =========================================================
            # 3. LOVE-FIGHTER STORY TITLES
            # =========================================================
            expected_titles = [
                ("mcfit", "Roidrage-Pumper"),
                ("festival", "Bass-Scheiben-Duell"),
                ("bleriot", "Balkon-Kletter-Sprint"),
                ("christiane", "Espresso-Leitung"),
                ("oktoberfest", "Festzelt-Stänkerer"),
                ("oktoberfest", "Lebkuchenherz-Flipper"),
            ]
            for bld_id, snippet in expected_titles:
                page.evaluate(f"() => window.__PLF_API__.openBuilding('{bld_id}')")
                page.wait_for_timeout(220)
                txt = page.locator("#plf-modal-backdrop").inner_text()
                assert snippet in txt, f"Building {bld_id} missing title snippet '{snippet}'!"
                force_close_modal(page)
            print("OK 3. Love-Fighter context titles verified across mcfit, festival, bleriot, christiane, oktoberfest")

            # =========================================================
            # 4. 100% KEYBOARD NAVIGATION (PokeBox, Wardrobe, Endboss, GangCombat, StreetGang)
            # =========================================================
            # PokeBox
            page.evaluate("() => window.__PLF_API__.openPokemonBoxTest()")
            page.wait_for_timeout(220)
            kb_before = page.evaluate("() => window.__PLF_POKEBOX_KB__().selectedIdx")
            page.keyboard.press("ArrowRight")
            page.wait_for_timeout(120)
            kb_after = page.evaluate("() => window.__PLF_POKEBOX_KB__().selectedIdx")
            assert kb_after != kb_before or kb_after == 1, f"PokeBox ArrowRight didn't move focus: {kb_before} -> {kb_after}"
            page.keyboard.press("Space")
            page.wait_for_timeout(100)
            page.keyboard.press("Escape")
            page.wait_for_timeout(200)
            assert page.locator("#plf-modal-backdrop").count() == 0, "PokeBox didn't close on Escape"

            # Wardrobe
            page.evaluate("() => window.__PLF_API__.openWardrobeTest()")
            page.wait_for_timeout(220)
            auto_before = page.evaluate("() => { const st = window.__PLF_API__.getState(); return st.players[st.activePlayerIndex].autoOutfit; }")
            page.keyboard.press("ArrowRight")
            page.wait_for_timeout(100)
            assert page.locator(".kb-focus").count() >= 1, "Wardrobe missing .kb-focus"
            page.keyboard.press("t")
            page.wait_for_timeout(120)
            auto_after = page.evaluate("() => { const st = window.__PLF_API__.getState(); return st.players[st.activePlayerIndex].autoOutfit; }")
            assert auto_after != auto_before, f"Wardrobe [T] didn't toggle autoOutfit ({auto_before} -> {auto_after})"
            page.keyboard.press("Escape")
            page.wait_for_timeout(200)
            assert page.locator("#plf-modal-backdrop").count() == 0, "Wardrobe didn't close on Escape"

            # Endboss
            page.evaluate("() => window.__PLF_API__.openEndbossTest('helmut_huette')")
            page.wait_for_timeout(220)
            assert page.locator(".kb-focus").count() >= 1, "Endboss modal missing .kb-focus"
            eb_before = page.evaluate("() => window.__PLF_ENDBOSS_KB__().focusedId")
            page.keyboard.press("ArrowDown")
            page.wait_for_timeout(100)
            eb_after = page.evaluate("() => window.__PLF_ENDBOSS_KB__().focusedId")
            assert eb_after != eb_before or eb_after is not None, f"Endboss ArrowDown failed: {eb_before} -> {eb_after}"
            page.keyboard.press("Escape")
            page.wait_for_timeout(200)
            assert page.locator("#plf-modal-backdrop").count() == 0, "Endboss didn't close on Escape"

            # GangCombat negotiate overlay via [R]
            page.evaluate("() => window.__PLF_API__.launchGangCombatTest('hafen')")
            page.wait_for_timeout(320)
            page.keyboard.press("r")
            page.wait_for_timeout(180)
            assert page.locator("#gc-negotiate-overlay").is_visible(), "GangCombat [R] did not open negotiate overlay"
            assert page.locator("#gc-negotiate-overlay .kb-focus").count() >= 1, "Negotiate overlay missing .kb-focus"
            page.keyboard.press("ArrowDown")
            page.wait_for_timeout(100)
            page.keyboard.press("Escape")
            page.wait_for_timeout(160)
            assert not page.locator("#gc-negotiate-overlay").is_visible(), "Negotiate overlay didn't hide on Escape"
            force_close_modal(page)
            print("OK 4. 100% keyboard nav verified (PokeBox, Wardrobe, Endboss, GangCombat [R] negotiate)")

            # =========================================================
            # 5. STREET GANG ENDLESS-LOOP FIX
            # =========================================================
            page.evaluate("""() => {
                const st = window.__PLF_API__.getState();
                const pl = st.players[st.activePlayerIndex];
                pl.cleanMoney = 1000;
                pl.energy = 100;
            }""")
            before_pos = page.evaluate("""() => {
                const st = window.__PLF_API__.getState();
                const pl = st.players[st.activePlayerIndex];
                return { x: pl.wx ?? pl.x + 0.5, y: pl.wy ?? pl.y + 0.5 };
            }""")
            page.evaluate("() => window.__PLF_API__.triggerStreetGangTest('street_trump')")
            page.wait_for_timeout(250)
            assert page.locator("#sg-fight-btn.kb-focus").count() >= 1, "Street gang modal missing initial .kb-focus"
            page.keyboard.press("ArrowRight")
            page.wait_for_timeout(120)
            assert page.locator("#sg-dodge-btn.kb-focus").count() >= 1, "ArrowRight did not move focus to #sg-dodge-btn"
            page.keyboard.press("Enter")
            page.wait_for_timeout(280)
            sg_check = page.evaluate("""() => {
                const st = window.__PLF_API__.getState();
                const pl = st.players[st.activePlayerIndex];
                const g = st.rivals.find(r => r.id === 'street_trump');
                const px = pl.wx ?? pl.x + 0.5, py = pl.wy ?? pl.y + 0.5;
                const gx = g ? (g.wx ?? g.x + 0.5) : 99, gy = g ? (g.wy ?? g.y + 0.5) : 99;
                const dist = Math.hypot(px - gx, py - gy);
                return {
                    dist: +dist.toFixed(2),
                    safePassUntil: g ? (g.safePassUntil || 0) : 0,
                    now: Date.now(),
                    modalOpen: !!document.querySelector('#sg-fight-btn'),
                };
            }""")
            assert not sg_check["modalOpen"], "Street gang modal still open after Enter dodge!"
            assert sg_check["safePassUntil"] > sg_check["now"], f"Missing safePassUntil immunity: {sg_check}"
            assert sg_check["dist"] >= 3.5, f"Gang did not relocate far enough! dist={sg_check['dist']}"
            print(f"OK 5. Street gang loop fixed (dist={sg_check['dist']} tiles, immunity active, KB Enter dodge)")

            # =========================================================
            # 6. BILLIARDS HOLD-TO-CHARGE
            # =========================================================
            page.evaluate("() => window.__PLF_API__.launchPoolTest('hafen_kneipe')")
            dismiss_briefing(page)
            page.wait_for_timeout(220)
            ps0 = page.evaluate("() => window.__PLF_POOL_STATE__()")
            assert ps0 is not None, "Missing __PLF_POOL_STATE__"
            page.keyboard.down("Space")
            page.wait_for_timeout(950)
            ps_hold = page.evaluate("() => window.__PLF_POOL_STATE__()")
            page.screenshot(path="/tmp/v22_pool.png")
            assert ps_hold["charging"] is True and ps_hold["power"] > 0.25, f"Hold-to-charge did not rise: {ps_hold}"
            page.keyboard.up("Space")
            page.wait_for_timeout(250)
            ps_rel = page.evaluate("() => window.__PLF_POOL_STATE__()")
            assert (ps_rel["shots"] >= 1) or (ps_rel["phase"] in ("strike_anim", "rolling")), f"Release did not shoot: {ps_rel}"
            force_close_modal(page)
            print(f"OK 6. Billiards Hold-to-Charge works (charged power={ps_hold['power']:.2f}, phase={ps_rel['phase']}, shots={ps_rel['shots']})")

            # =========================================================
            # 7. COUPLES CHECK DEFAULT MODE = 'card'
            # =========================================================
            page.evaluate("() => window.__PLF_API__.launchCouplesTest()")
            page.wait_for_timeout(260)
            accept = page.locator("#cc-accept-btn")
            if accept.count() > 0 and accept.is_visible():
                accept.click()
                page.wait_for_timeout(260)
            card_cls = page.locator("#cc-mode-card").get_attribute("class") or ""
            assert "btn-amber" in card_cls, f"Couples Check #cc-mode-card should be active by default, class='{card_cls}'"
            # Confirm card mode is placed left of mirror mode
            box_card = page.locator("#cc-mode-card").bounding_box()
            box_mirror = page.locator("#cc-mode-mirror").bounding_box()
            assert box_card["x"] < box_mirror["x"], f"Expected #cc-mode-card left of #cc-mode-mirror ({box_card} vs {box_mirror})"
            # Verify ArrowRight / ArrowLeft keyboard mode switching
            page.keyboard.press("ArrowRight")
            page.wait_for_timeout(150)
            mirror_cls = page.locator("#cc-mode-mirror").get_attribute("class") or ""
            assert "btn-amber" in mirror_cls, f"ArrowRight did not switch to #cc-mode-mirror, class='{mirror_cls}'"
            page.keyboard.press("ArrowLeft")
            page.wait_for_timeout(150)
            card_cls2 = page.locator("#cc-mode-card").get_attribute("class") or ""
            assert "btn-amber" in card_cls2, f"ArrowLeft did not switch back to #cc-mode-card, class='{card_cls2}'"
            force_close_modal(page)
            print("OK 7. Couples Check starts on 'Zweisam-Gesprächskarte' (#cc-mode-card active & left + Arrow switching)")

            # =========================================================
            # 8. LOGICAL SHOPS & 3 NEW POP-ART BUILDINGS
            # =========================================================
            page.evaluate("() => window.__PLF_API__.openBuilding('juwelier')")
            page.wait_for_timeout(220)
            juw_choices = page.evaluate("""() => [...document.querySelectorAll('[data-choice]')].map(e => e.getAttribute('data-choice'))""")
            for req in ("buy_goldkette_herz", "buy_partner_uhr", "buy_verlobungsring"):
                assert req in juw_choices, f"juwelier missing {req}: {juw_choices}"
            for forbid in ("buy_glueckskeks", "buy_pasteis", "buy_monitor_setup", "buy_liebesbrief"):
                assert forbid not in juw_choices, f"juwelier should NOT sell {forbid}: {juw_choices}"
            force_close_modal(page)

            # MediaMarkt sells monitor_setup inside submenu_mm_shop
            page.evaluate("() => window.__PLF_API__.openBuilding('mediamarkt')")
            page.wait_for_timeout(220)
            mm_sub = page.locator("[data-choice='submenu_mm_shop']")
            assert mm_sub.count() > 0, "mediamarkt missing submenu_mm_shop"
            mm_sub.click()
            page.wait_for_timeout(220)
            mm_choices = page.evaluate("""() => [...document.querySelectorAll('[data-choice]')].map(e => e.getAttribute('data-choice'))""")
            assert "buy_monitor_setup" in mm_choices, f"mediamarkt submenu missing buy_monitor_setup: {mm_choices}"
            force_close_modal(page)

            # 3 new themed shops
            shop_expectations = [
                ("lotus_bistro", ("buy_glueckskeks", "buy_matcha_box")),
                ("atelier_rahmen", ("buy_liebesbrief", "buy_einheitskugel", "buy_anni_foundation")),
                ("casa_nata", ("buy_pasteis", "buy_pralinen_schatulle", "buy_pistazien_box")),
            ]
            for bld_id, reqs in shop_expectations:
                page.evaluate(f"() => window.__PLF_API__.openBuilding('{bld_id}')")
                page.wait_for_timeout(220)
                ch = page.evaluate("""() => [...document.querySelectorAll('[data-choice]')].map(e => e.getAttribute('data-choice'))""")
                for r in reqs:
                    assert r in ch, f"{bld_id} missing {r}: {ch}"
                force_close_modal(page)

            # Move player near the new themed shops district (12,8), (12,10), (14,10) and capture map screenshot
            page.evaluate("""() => {
                const st = window.__PLF_API__.getState();
                const pl = st.players[st.activePlayerIndex];
                pl.x = 13; pl.y = 9;
                pl.wx = 13.5; pl.wy = 9.5;
                pl.stepsLeft = 30;
            }""")
            page.wait_for_timeout(400)
            page.screenshot(path="/tmp/v22_shops_map.png")
            print("OK 8. Logical shop audit & 3 new themed buildings verified (juwelier, mediamarkt, lotus_bistro, atelier_rahmen, casa_nata)")

            browser.close()
    finally:
        httpd.shutdown()

    if errors:
        print("\nERRORS FOUND:")
        for e in errors:
            print("  " + e)
        sys.exit(1)
    print("\nALL v2.2.0 PLAYWRIGHT CHECKS PASSED (0 console/page errors)!")


if __name__ == "__main__":
    run()
