import functools
import http.server
import socketserver
import sys
import threading
from playwright.sync_api import sync_playwright

DIST_DIR = "/home/antigravity/project-love-fighter/dist"
TMP_DIR = "/tmp"
errors = []


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def start_server():
    handler = functools.partial(QuietHandler, directory=DIST_DIR)
    httpd = socketserver.ThreadingTCPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd, port


def dismiss_briefing(page, timeout=220):
    page.wait_for_timeout(timeout)
    for _ in range(3):
        go = page.locator(
            "#briefing-start-btn, button:has-text('Start'), button:has-text('LOS'), "
            "button:has-text('starten'), button:has-text('Los geht'), button:has-text('Weiter')"
        ).first
        if go.count() > 0 and go.is_visible():
            txt = (go.text_content() or "").strip()
            if "EXIT" in txt or "Weiter [" in txt:
                break
            go.click()
            page.wait_for_timeout(220)
        else:
            break


def run():
    httpd, port = start_server()
    base_url = f"http://127.0.0.1:{port}/"
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            page = browser.new_page(viewport={"width": 1280, "height": 820})
            page.on("console", lambda m: errors.append(f"CONSOLE {m.type}: {m.text}") if m.type == "error" else None)
            page.on("pageerror", lambda e: errors.append(f"PAGEERROR: {e}"))

            page.goto(base_url, wait_until="load")
            page.wait_for_timeout(700)

            # 1. Check Setup Screen V2 Presets (4.000 / 9.000 / 18.000 + requireFinale toggle)
            setup_btn = page.locator("#home-open-setup, button:has-text('Neues Spiel')").first
            assert setup_btn.count() > 0 and setup_btn.is_visible(), "Setup button missing"
            setup_btn.click()
            page.wait_for_timeout(320)
            setup_txt = page.evaluate("() => document.body.innerText")
            assert "4.000" in setup_txt and "9.000" in setup_txt and "18.000" in setup_txt, f"Missing V2 presets in setup: {setup_txt[:400]}"
            assert page.locator("#setup-toggle-finale").count() > 0, "Missing #setup-toggle-finale toggle"
            print("OK V2 Setup presets (4.000 / 9.000 / 18.000) & requireFinale toggle")

            # Start game
            page.locator("#start-new-btn").click()
            page.wait_for_timeout(400)
            for _ in range(5):
                if page.evaluate("() => !!(window.__PLF_API__ && window.__PLF_API__.getState())"):
                    break
                go = page.locator("button:has-text('Start'), button:has-text('Los geht'), button:has-text('STARTEN'), .btn-amber").first
                if go.count() > 0 and go.is_visible():
                    go.click()
                    page.wait_for_timeout(300)
            assert page.evaluate("() => !!window.__PLF_API__.getState()"), "Game failed to start!"
            for _ in range(2):
                page.keyboard.press("Escape")
                page.wait_for_timeout(160)
            page.evaluate("() => { const b = document.querySelector('#plf-modal-backdrop'); if (b) b.remove(); }")
            page.wait_for_timeout(350)
            print("OK Game started cleanly via HTTP dist/")

            # 2. V2-M1: Assets loaded, real pedestrians, zero inline base64 monsters
            v2 = page.evaluate("() => window.__PLF_API__.getV2State()")
            print("V2_STATE:", {k: v2[k] for k in ["targetScore", "requireFinale", "wildPokemonCount", "hp", "realPedestrianCount", "hasComicStageShell", "hasInputManager", "modelPathSample"]})
            assert v2["targetScore"] == 9000 and v2["requireFinale"] is True, f"Wrong default V2 preset: {v2}"
            assert v2["realPedestrianCount"] >= 20, f"Expected real known pedestrians, got {v2['realPedestrianCount']}"
            assert v2["firstPedestrian"]["isRealCharacter"] is True, f"First pedestrian is not a real char: {v2['firstPedestrian']}"
            assert v2["hasComicStageShell"] and v2["hasInputManager"], "Core M1 modules missing"
            assert v2["modelPathSample"].endswith("tobi.glb"), f"Bad resolveModelPath: {v2['modelPathSample']}"

            broken_imgs = page.evaluate("""() => Array.from(document.querySelectorAll('img')).filter(i => !i.complete || i.naturalWidth === 0).map(i => i.src)""")
            assert len(broken_imgs) == 0, f"Broken images on HUD: {broken_imgs}"
            print("OK V2-M1: Assets, 28 real NPC pedestrians & Core modules verified")

            # Verify HUD shows Gesundheit (NOT Energie)
            hud_txt = page.evaluate("() => document.body.innerText")
            assert "Gesundheit" in hud_txt, "Cockpit HUD missing Gesundheit bar!"
            assert "Energie" not in page.evaluate("() => document.querySelector('.cockpit-stats-card')?.innerText || ''"), "Old Energie bar still inside cockpit stats card!"

            # Save overworld screenshot (wild Pokémon + real NPCs + Gesundheit HUD + Tobi portrait!)
            page.screenshot(path=f"{TMP_DIR}/v2_overworld.png")
            print("OK V2-M2: Gesundheit HUD verified & screenshot saved")

            # 3. V2-M2: Endboss map nodes (helmut_huette & werner_hof, NO Papa/Onkel, 2x80!)
            page.evaluate("() => window.__PLF_API__.openEndbossTest('helmut_huette')")
            page.wait_for_timeout(300)
            helmut_txt = page.evaluate("() => document.querySelector('#plf-modal-backdrop')?.innerText || ''")
            assert "Helmut" in helmut_txt and "80" in helmut_txt, f"Bad Helmut modal: {helmut_txt[:300]}"
            assert "Papa" not in helmut_txt, f"Found forbidden 'Papa' in Helmut modal: {helmut_txt}"
            page.screenshot(path=f"{TMP_DIR}/v2_endboss.png")
            page.keyboard.press("Escape")
            page.wait_for_timeout(160)
            page.evaluate("() => { const b = document.querySelector('#plf-modal-backdrop'); if (b) b.remove(); }")

            page.evaluate("() => window.__PLF_API__.openEndbossTest('werner_hof')")
            page.wait_for_timeout(300)
            werner_txt = page.evaluate("() => document.querySelector('#plf-modal-backdrop')?.innerText || ''")
            assert "Werner" in werner_txt and "80" in werner_txt, f"Bad Werner modal: {werner_txt[:300]}"
            assert "Onkel" not in werner_txt, f"Found forbidden 'Onkel' in Werner modal: {werner_txt}"
            page.keyboard.press("Escape")
            page.wait_for_timeout(160)
            page.evaluate("() => { const b = document.querySelector('#plf-modal-backdrop'); if (b) b.remove(); }")
            print("OK V2-M2: Dedicated Endboss map nodes (Helmut & Werner, 2x80, zero Papa/Onkel)")

            # 4. V2-M2: Strict clean-only payment check & HP/KO/Medikit/Handcuffs
            clean_check = page.evaluate("""() => {
                const st = window.__PLF_API__.getState();
                const pl = st.players[st.activePlayerIndex];
                pl.cleanMoney = 50;
                pl.hotMoney = 5000;
                pl.hotMultiplier = 2.5;
                window.__PLF_API__.openBuilding('tum');
                return { clean: pl.cleanMoney, hot: pl.hotMoney };
            }""")
            page.wait_for_timeout(280)
            logic_disabled = page.locator("button:has-text('Logik')").first.is_disabled()
            assert logic_disabled, "TUM Logic Game should be disabled when cleanMoney < cost even with 5000 hotMoney!"
            page.evaluate("() => { const b = document.querySelector('#plf-modal-backdrop'); if (b) b.remove(); }")

            dmg = page.evaluate("() => window.__PLF_API__.applyDamageTest(40)")
            assert dmg["newHp"] == 60 and dmg["knockedOut"] is False, f"Damage failed: {dmg}"
            assert page.locator("#hud-medikit-btn").count() > 0, "Medikit quick button missing when injured!"
            page.locator("#hud-medikit-btn").click()
            page.wait_for_timeout(200)
            assert page.evaluate("() => window.__PLF_API__.getV2State().hp") == 100, "Medikit did not heal to 100 HP!"

            # Handcuffs trophy check inside Sendling
            page.evaluate("() => { window.__PLF_API__.giveTrophyTest('police_handcuffs'); window.__PLF_API__.openBuilding('sendling'); }")
            page.wait_for_timeout(280)
            sendling_txt = page.evaluate("() => document.body.innerText")
            assert "Handschellen" in sendling_txt and "Kleiderschrank" in sendling_txt and "Pokémon-Box" in sendling_txt, "Sendling missing V2 entries!"
            page.evaluate("() => { const b = document.querySelector('#plf-modal-backdrop'); if (b) b.remove(); }")
            print("OK V2-M2: Clean-only economy gate, HP/Medikit & Handcuffs trophy in Sendling")

            # 5. V2-M3: Wild Pokémon spawns, Catch minigame, Box (max 2 active), Combat grid, Assist, Duel
            assert v2["wildPokemonCount"] >= 4, f"Too few wild Pokémon spawns: {v2['wildPokemonCount']}"
            page.evaluate("() => window.__PLF_API__.launchPokemonCatchTest('pikachu')")
            page.wait_for_timeout(300)
            page.evaluate("() => window.__PLF_POKE_CATCH_STATE__().forceCatch(true)")
            page.wait_for_timeout(220)
            catch_exit = page.locator("[data-plf-finish-exit='1']").first
            assert catch_exit.count() > 0 and catch_exit.is_visible(), "Catch minigame EXIT missing"
            catch_exit.click()
            page.wait_for_timeout(240)
            page.evaluate("() => { const b = document.querySelector('#plf-modal-backdrop'); if (b) b.remove(); }")

            # Catch Schiggy + Abra (3rd goes to Box, max 2 active!)
            page.evaluate("() => { window.__PLF_API__.catchPokemonTest('schiggy'); window.__PLF_API__.catchPokemonTest('abra'); }")
            pstate = page.evaluate("() => window.__PLF_API__.getV2State()")
            assert len(pstate["activePokemon"]) == 2 and len(pstate["pokemonBox"]) == 3, f"Max 2 active violated: {pstate}"
            print("OK V2-M3: Pokémon Catch minigame & Box limit (2 active, 3 in Box)")

            # Open Pokémon Box
            page.evaluate("() => window.__PLF_API__.openPokemonBoxTest()")
            page.wait_for_timeout(260)
            box_txt = page.evaluate("() => document.querySelector('#plf-modal-backdrop')?.innerText || ''")
            assert "3 / 14" in box_txt or "3/14" in box_txt, f"Pokédex count wrong: {box_txt[:200]}"
            page.locator("[data-plf-finish-exit='1']").first.click()
            page.wait_for_timeout(200)

            # Gang Combat with 2 active Pokémon + Surrender button
            page.evaluate("() => { window.__PLF_API__.hireForTest('harley_quinn'); window.__PLF_API__.launchGangCombatTest({ faction: 'bloods_gang', arena: 'beach_barranco', enemyCount: 3 }); }")
            dismiss_briefing(page, 400)
            cc = page.evaluate("() => window.__PLF_COMBAT_CHECK__()")
            print("COMBAT_POKE_CHECK:", {"pokemonUnitsCount": cc.get("pokemonUnitsCount"), "hasSurrenderBtn": cc.get("hasSurrenderBtn")})
            assert cc.get("pokemonUnitsCount") == 2, f"Expected 2 Pokémon units on combat grid: {cc}"
            assert cc.get("hasSurrenderBtn") is True, "Missing surrender/negotiate button in gangCombat!"
            page.screenshot(path=f"{TMP_DIR}/v2_combat_poke.png")
            # Test surrender overlay opens cleanly
            page.locator("#gc-surrender-btn").click()
            page.wait_for_timeout(200)
            assert page.locator(".plf-negotiate-overlay").count() > 0, "Negotiation overlay did not open"
            page.locator("#gc-negotiate-cancel").click()
            page.wait_for_timeout(160)
            page.evaluate("() => window.__PLF_FORCE_COMBAT_END__(true)")
            page.wait_for_timeout(220)
            page.locator("#gc-exit-btn").click()
            page.wait_for_timeout(220)
            print("OK V2-M3: Gang Combat renders 2 Pokémon companions & Surrender negotiation")

            # 2v2 Pokémon Duel
            page.evaluate("() => window.__PLF_API__.launchPokemonDuelTest()")
            page.wait_for_timeout(300)
            page.evaluate("() => window.__PLF_POKE_DUEL_STATE__().forceFinish(true)")
            page.wait_for_timeout(220)
            page.locator("[data-plf-finish-exit='1']").first.click()
            page.wait_for_timeout(200)
            page.evaluate("() => { const b = document.querySelector('#plf-modal-backdrop'); if (b) b.remove(); }")
            print("OK V2-M3: 2v2 Pokémon Duel EXIT verified")

            # Little Fighter & Love Worms Pokémon Assist present
            page.evaluate("() => window.__PLF_API__.launchLittleFighterTest(false)")
            dismiss_briefing(page, 300)
            lf_st = page.evaluate("() => window.__PLF_LF_STATE__()")
            assert lf_st.get("hasPokeAssist") is True, f"LF missing Pokémon Assist: {lf_st}"
            page.evaluate("() => window.__PLF_LF_STATE__().forceFinish(true)")
            page.wait_for_timeout(200)
            page.locator("#lf-exit-btn").click()
            page.wait_for_timeout(200)

            page.evaluate("() => window.__PLF_API__.launchWormsTest()")
            dismiss_briefing(page, 300)
            wm_st = page.evaluate("() => window.__PLF_WORMS_STATE__()")
            assert wm_st.get("hasPokeAssist") is True, f"Worms missing Pokémon Assist: {wm_st}"
            page.evaluate("() => window.__PLF_WORMS_STATE__().forceFinish(true)")
            page.wait_for_timeout(200)
            page.locator("#wm-exit-btn").click()
            page.wait_for_timeout(200)
            print("OK V2-M3: Pokémon Assist active in Little Fighter & Love Worms")

            # Wardrobe modal -> switch Tobi to beach_shirtless (oberkörperfrei!)
            page.evaluate("() => window.__PLF_API__.openWardrobeTest()")
            page.wait_for_timeout(300)
            page.screenshot(path=f"{TMP_DIR}/v2_wardrobe.png")
            shirtless_btn = page.locator("button:has-text('Oberkörperfrei'), [data-outfit='beach_shirtless']").first
            assert shirtless_btn.count() > 0, "beach_shirtless outfit card missing!"
            shirtless_btn.click()
            page.wait_for_timeout(200)
            assert page.evaluate("() => window.__PLF_API__.getV2State().outfitId") == "beach_shirtless", "Outfit did not switch to beach_shirtless"
            page.locator("[data-plf-finish-exit='1']").first.click()
            page.wait_for_timeout(200)
            print("OK V2-M3: Wardrobe switches Tobi to Oberkörperfrei & screenshot saved")

            browser.close()
    finally:
        httpd.shutdown()

    if errors:
        print("\nERRORS FOUND:")
        for e in errors:
            print(" ", e)
        sys.exit(1)
    print("\nALL V2 M1-M3 PLAYWRIGHT CHECKS PASSED WITH 0 ERRORS!")


if __name__ == "__main__":
    run()
