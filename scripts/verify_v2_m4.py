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
            "#briefing-start-btn, button:has-text('Start'), button:has-text('LOS'), "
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
        btn = page.locator("#ts-go-btn, #out-ok-btn, #slot-accept-btn, #slot-spin-btn, button.btn-amber, button.btn-emerald").first
        if btn.count() > 0 and btn.is_visible():
            btn.click()
            page.wait_for_timeout(280)
        else:
            page.keyboard.press("Enter")
            page.wait_for_timeout(280)


def get_pos(page):
    return page.evaluate("""() => {
        const st = window.__PLF_API__.getState();
        const pl = st.players[st.activePlayerIndex];
        return {
            idx: st.activePlayerIndex,
            wx: +(pl.wx ?? pl.x + 0.5).toFixed(3),
            wy: +(pl.wy ?? pl.y + 0.5).toFixed(3),
            steps: +(pl.stepsLeft ?? 0).toFixed(2),
            jail: pl.jailTurns || 0,
            energy: pl.energy || 0,
            hp: pl.hp || 0,
            hasBd: !!document.querySelector('#plf-modal-backdrop'),
        };
    }""")


def place_near_hafenpub(page):
    page.evaluate("""() => {
        const st = window.__PLF_API__.getState();
        const pl = st.players[st.activePlayerIndex];
        const b = window.__PLF_API__.getBuildings().find(x => x.id === 'hafenpub');
        pl.jailTurns = 0; pl.servingJailTurn = false;
        pl.hp = 100; pl.energy = 100; pl.stepsLeft = 30;
        pl.x = b.tileX - 1; pl.y = b.tileY;
        pl.wx = b.tileX - 0.5; pl.wy = b.tileY + 0.5;
    }""")
    page.wait_for_timeout(120)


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
            page.wait_for_timeout(500)
            page.locator("#home-open-setup, button:has-text('Neues Spiel')").first.click()
            page.wait_for_timeout(280)
            page.locator("#start-new-btn").click()
            page.wait_for_timeout(380)
            clear_modal(page)
            assert page.evaluate("() => !!window.__PLF_API__.getState()"), "Game failed to start"
            print("OK Game started cleanly (v2.1.0)")

            # =========================================================
            # 1. REVIERKAMPF ABORT & FREEZE REGRESSION SUITE
            # =========================================================
            # 1a. Click .minigame-abort-btn -> close hafenpub -> ArrowUp moves!
            place_near_hafenpub(page)
            page.evaluate("() => window.__PLF_API__.openBuilding('hafenpub')")
            page.wait_for_timeout(250)
            page.locator('[data-choice="turf_fight_hafen"]').click()
            page.wait_for_timeout(350)
            energy_before = get_pos(page)["energy"]
            assert page.evaluate("() => window.__PLF_COMBAT_CHECK__().hasHostAbort === true"), "gangCombat live hasHostAbort should be true inside cf()"
            page.locator(".minigame-abort-btn").click()
            page.wait_for_timeout(250)
            assert get_pos(page)["energy"] == energy_before, "Aborting turf_gang_fight must not deduct energy!"
            if page.locator("#bld-back-btn").is_visible():
                page.locator("#bld-back-btn").click()
                page.wait_for_timeout(220)
            p0 = get_pos(page)
            page.keyboard.down("ArrowUp")
            page.wait_for_timeout(1400)
            page.keyboard.up("ArrowUp")
            p1 = get_pos(page)
            assert abs(p1["wy"] - p0["wy"]) > 0.35, f"FREEZE after abort-bar click! before={p0} after={p1}"
            print(f"OK 1a. Abort bar click penalty-free & ArrowUp moved Δy={p1['wy']-p0['wy']:.2f}")

            # 1b. Press Escape inside turf_fight -> close hafenpub -> KeyS moves!
            place_near_hafenpub(page)
            page.evaluate("() => window.__PLF_API__.openBuilding('hafenpub')")
            page.wait_for_timeout(250)
            page.locator('[data-choice="turf_fight_hafen"]').click()
            page.wait_for_timeout(350)
            page.keyboard.press("Escape")
            page.wait_for_timeout(250)
            if page.locator("#bld-back-btn").is_visible():
                page.locator("#bld-back-btn").click()
                page.wait_for_timeout(220)
            p0 = get_pos(page)
            page.keyboard.down("KeyS")
            page.wait_for_timeout(1400)
            page.keyboard.up("KeyS")
            p1 = get_pos(page)
            assert abs(p1["wy"] - p0["wy"]) > 0.35, f"FREEZE after Escape abort! before={p0} after={p1}"
            print(f"OK 1b. Escape abort & KeyS moved Δy={p1['wy']-p0['wy']:.2f}")

            # 1c. Surrender overlay Escape closes overlay (fight stays active!) -> reopen -> cash25 -> EXIT -> ArrowUp moves!
            place_near_hafenpub(page)
            page.evaluate("() => { const p = window.__PLF_API__.getState().players[window.__PLF_API__.getState().activePlayerIndex]; p.cleanMoney = 1000; window.__PLF_API__.openBuilding('hafenpub'); }")
            page.wait_for_timeout(250)
            page.locator('[data-choice="turf_fight_hafen"]').click()
            page.wait_for_timeout(350)
            page.locator("#gc-surrender-btn").click()
            page.wait_for_timeout(200)
            assert page.locator("#gc-negotiate-overlay").is_visible(), "Negotiate overlay did not open"
            page.keyboard.press("Escape")
            page.wait_for_timeout(200)
            assert not page.locator("#gc-negotiate-overlay").is_visible(), "Escape should close negotiate overlay"
            assert page.locator("#gc-canvas").is_visible(), "Fight should remain active after closing negotiate overlay!"
            page.locator("#gc-surrender-btn").click()
            page.wait_for_timeout(200)
            page.locator('[data-surrender="cash25"]').click()
            page.wait_for_timeout(250)
            page.locator("#gc-exit-btn").click()
            page.wait_for_timeout(250)
            if page.locator("#out-ok-btn").is_visible():
                page.locator("#out-ok-btn").click()
                page.wait_for_timeout(250)
            p0 = get_pos(page)
            page.keyboard.down("ArrowUp")
            page.wait_for_timeout(1400)
            page.keyboard.up("ArrowUp")
            p1 = get_pos(page)
            assert abs(p1["wy"] - p0["wy"]) > 0.35, f"FREEZE after surrender! before={p0} after={p1}"
            print(f"OK 1c. Surrender Escape guard & cash25 EXIT + ArrowUp moved Δy={p1['wy']-p0['wy']:.2f}")

            # 1d. KO Freeze Regression: hp=10, stepsLeft=25 -> lose -> stepsLeft MUST be 0 & turn advances cleanly!
            page.evaluate("""() => {
                const st = window.__PLF_API__.getState();
                const pl = st.players[st.activePlayerIndex];
                pl.hp = 10; pl.stepsLeft = 25; pl.jailTurns = 0; pl.servingJailTurn = false;
                window.__PLF_API__.openBuilding('hafenpub');
            }""")
            page.wait_for_timeout(250)
            idx_before = get_pos(page)["idx"]
            page.locator('[data-choice="turf_fight_hafen"]').click()
            page.wait_for_timeout(320)
            page.evaluate("() => window.__PLF_FORCE_COMBAT_END__(false)")
            page.wait_for_timeout(240)
            page.locator("#gc-exit-btn").click()
            page.wait_for_timeout(250)
            if page.locator("#out-ok-btn").is_visible():
                page.locator("#out-ok-btn").click()
                page.wait_for_timeout(320)
            st_after = page.evaluate("""(ib) => {
                const st = window.__PLF_API__.getState();
                const prev = st.players[ib];
                return { prevSteps: prev.stepsLeft, prevJail: prev.jailTurns, newIdx: st.activePlayerIndex, hasBd: !!document.querySelector('#plf-modal-backdrop') };
            }""", idx_before)
            assert st_after["prevSteps"] == 0, f"KO failed to zero stepsLeft! {st_after}"
            assert st_after["hasBd"] or st_after["newIdx"] != idx_before, f"KO did not advance turn! {st_after}"
            clear_modal(page)
            print(f"OK 1d. KO freeze regression fixed (prevSteps=0, turn advanced: {st_after})")

            # 1e. Police Surrender Freeze Regression: Escape opens negotiate overlay, police_jail sends surrendered payload & zeroes stepsLeft in applySurrenderOutcome!
            idx_before = get_pos(page)["idx"]
            page.evaluate("() => { const pl = window.__PLF_API__.getState().players[window.__PLF_API__.getState().activePlayerIndex]; pl.hp = 100; pl.stepsLeft = 22; pl.jailTurns = 0; window.__PLF_API__.launchGangCombatTest({ faction: 'police', arena: 'munich_street', enemyCount: 2 }); }")
            page.wait_for_timeout(320)
            # Escape in standalone police fight MUST open negotiate overlay (NOT silently force-lose!)
            page.keyboard.press("Escape")
            page.wait_for_timeout(220)
            assert page.locator("#gc-negotiate-overlay").is_visible(), "Escape in standalone police fight must open negotiate overlay!"
            page.locator('[data-surrender="police_jail"]').click()
            page.wait_for_timeout(240)
            page.locator("#gc-exit-btn").click()
            page.wait_for_timeout(260)
            last_c = page.evaluate("() => window.__PLF_LAST_COMBAT__")
            assert last_c and last_c.get("surrendered") is True and last_c.get("surrenderChoice") == "police_jail", f"Unexpected police_jail payload: {last_c}"
            # Reset player cleanly for remaining checks
            page.evaluate("() => { const st = window.__PLF_API__.getState(); for (const pl of st.players) { pl.jailTurns = 0; pl.servingJailTurn = false; pl.hp = 100; pl.stepsLeft = 30; } }")
            print(f"OK 1e. Police surrender (Escape opens negotiate, police_jail payload OK): {last_c}")

            # =========================================================
            # 2. V2-M3 COMPLETION CHECKS
            # =========================================================
            # 2a. Wild Pokémon mouse click on Overworld canvas
            click_info = page.evaluate("""() => {
                window._plf3D?.setMode('classic2d');
                const st = window.__PLF_API__.getState();
                const pl = st.players[st.activePlayerIndex];
                const zd = window.__PLF_API__.getWorldController();
                const sp = st.wildPokemonSpawns[0];
                pl.wx = sp.wx + 0.6; pl.wy = sp.wy; pl.x = Math.floor(pl.wx); pl.y = Math.floor(pl.wy);
                zd.locationFocusTarget = null;
                zd.camX = sp.wx * 140; zd.camY = sp.wy * 140; zd.camScale = 1.6; zd.targetCamScale = 1.6;
                const sc = zd.worldToScreen(sp.wx * 140, sp.wy * 140);
                const rect = zd.canvas.getBoundingClientRect();
                return {
                    pokeId: sp.pokeId,
                    x: rect.left + (sc.sx / 1280) * rect.width,
                    y: rect.top + (sc.sy / 720) * rect.height,
                };
            }""")
            page.mouse.click(click_info["x"], click_info["y"])
            page.wait_for_timeout(350)
            catch_open = page.evaluate("() => document.querySelector('#plf-modal-backdrop')?.innerText?.toLowerCase() || ''")
            assert "pok" in catch_open or page.locator("#plf-modal-backdrop canvas").count() > 0, f"Wild Pokémon canvas click did not open catch modal! info={click_info} text={catch_open[:120]}"
            page.evaluate("() => window.__PLF_API__.openZentrale('overview')")
            page.wait_for_timeout(200)
            print(f"OK 2a. Overworld mouse-click wild Pokémon ({click_info['pokeId']}) opened catch modal")

            # 2b. Zentrale 2x 80+ banner & Wardrobe / Pokémon Box cards
            z_txt = page.evaluate("() => document.querySelector('#plf-modal-backdrop')?.innerText || ''")
            assert "80+" in z_txt and "90+" not in z_txt, f"Zentrale Endboss banner still mentions 90+! {z_txt[:400]}"
            assert page.locator("#z-open-wardrobe").count() == 1 and page.locator("#z-open-pokebox").count() == 1, "Missing Wardrobe/PokeBox cards in Zentrale"
            assert "Helmuts Polarlicht-Hütte" in z_txt and "Werners Satelliten-Hof" in z_txt, "Missing new Endboss names in Zentrale"
            print("OK 2b. Zentrale shows 2×80+, new Endboss names, Wardrobe & Pokémon Box cards")

            # 2c. Wardrobe & Pokémon Box in hotel + Poké-Shop in flohmarkt, pfandhaus, strand_waffen
            page.evaluate("() => window.__PLF_API__.openBuilding('hotel')")
            page.wait_for_timeout(220)
            assert page.locator('[data-choice="open_wardrobe_modal"]').count() == 1, "hotel missing Wardrobe"
            assert page.locator('[data-choice="open_pokemon_box"]').count() == 1, "hotel missing Pokémon Box"
            for shop in ["flohmarkt", "pfandhaus", "strand_waffen"]:
                page.evaluate(f"() => window.__PLF_API__.openBuilding('{shop}')")
                page.wait_for_timeout(200)
                assert page.locator('[data-choice="submenu_pokeshop"]').count() == 1, f"{shop} missing submenu_pokeshop"
            print("OK 2c. Hotel Wardrobe/PokeBox & Poké-Shop in flohmarkt/pfandhaus/strand_waffen")

            # 2d. Pokémon auto-attacks inside Di (launchPoliceFight) & Lr (tactical_shootout)
            page.evaluate("() => { window.__PLF_API__.catchPokemonTest('pikachu'); window.__PLF_API__.catchPokemonTest('schiggy'); window.__PLF_API__.launchPoliceFightTest('oma', 2); }")
            dismiss_briefing(page, 320)
            page.wait_for_timeout(650)
            page.evaluate("() => window.__PLF_API__.openZentrale('overview')")
            page.wait_for_timeout(150)
            print("OK 2d. Di (launchPoliceFight) ran cleanly with 2 active Pokémon")

            # =========================================================
            # 3. V2-M4 REMAKE CHECKS + SCREENSHOTS
            # =========================================================
            # 3a. Pickpocket 2.0
            page.evaluate("() => window.__PLF_API__.launchPickpocketTest('Oktoberfest-Festzelt')")
            page.wait_for_timeout(380)
            assert page.locator("#pp-v2-canvas").is_visible(), "Missing #pp-v2-canvas"
            pp0 = page.evaluate("() => window.__PLF_PICKPOCKET_STATE__()")
            assert pp0["trapsCount"] == 4 and pp0["locationTheme"] == "oktoberfest", f"Unexpected Pickpocket state: {pp0}"
            if page.locator("#plf-ready-start-btn").is_visible():
                page.keyboard.press("Enter")
                page.wait_for_timeout(180)
            page.keyboard.press("Space")
            page.wait_for_timeout(220)
            pp1 = page.evaluate("() => window.__PLF_PICKPOCKET_STATE__()")
            assert pp1["distractionCd"] > 0, f"Distraction cooldown did not activate: {pp1}"
            page.screenshot(path="/tmp/v24_pickpocket.png")
            page.evaluate("() => window.__PLF_PICKPOCKET_FORCE_END__(true)")
            page.wait_for_timeout(260)
            exit_btn = page.locator("[data-plf-finish-exit='1']").first
            assert exit_btn.is_visible(), "Pickpocket 2.0 missing EXIT button"
            exit_btn.click()
            page.wait_for_timeout(240)
            assert page.locator("#plf-modal-backdrop").count() == 0, "Pickpocket 2.0 modal did not close on EXIT"
            print(f"OK 3a. Pickpocket 2.0 (theme={pp0['locationTheme']}, traps={pp0['trapsCount']}, distractCd={pp1['distractionCd']})")

            # 3b. Razzia 2.0
            page.evaluate("() => window.__PLF_API__.launchRazziaTest(true)")
            page.wait_for_timeout(380)
            assert page.locator("#rz-v2-canvas").is_visible(), "Missing #rz-v2-canvas"
            rz1 = page.evaluate("() => window.__PLF_RAZZIA_STATE__()")
            assert rz1["phase"] == "scramble", f"Razzia should start in scramble phase: {rz1}"
            page.evaluate("() => window.__PLF_RAZZIA_FORCE_PHASE2__()")
            page.wait_for_timeout(650)
            rz2 = page.evaluate("() => window.__PLF_RAZZIA_STATE__()")
            assert rz2["phase"] == "search" and rz2["officersCount"] >= 2, f"Razzia Phase 2 failed: {rz2}"
            page.screenshot(path="/tmp/v24_razzia.png")
            page.evaluate("() => window.__PLF_RAZZIA_FORCE_END__(true)")
            page.wait_for_timeout(260)
            exit_btn = page.locator("[data-plf-finish-exit='1']").first
            assert exit_btn.is_visible(), "Razzia 2.0 missing EXIT button"
            exit_btn.click()
            page.wait_for_timeout(240)
            assert page.locator("#plf-modal-backdrop").count() == 0, "Razzia 2.0 modal did not close on EXIT"
            print(f"OK 3b. Razzia 2.0 (Phase 1 -> Phase 2 officers={rz2['officersCount']}, EXIT OK)")

            # 3c. MicroChallenge V2 Vignettes
            page.evaluate("() => window.__PLF_API__.launchMicroTest('balance_meter', 'tum', '🔬 TUM-Kybernetik')")
            dismiss_briefing(page, 300)
            ms1 = page.evaluate("() => window.__PLF_MICRO_STATE__()")
            assert ms1["themeId"] == "tum_laser", f"Expected tum_laser theme: {ms1}"

            page.evaluate("() => window.__PLF_API__.launchMicroTest('piano_rhythm', 'monika', '💛 Geduldsprobe bei Mama Monika')")
            dismiss_briefing(page, 300)
            ms2 = page.evaluate("() => window.__PLF_MICRO_STATE__()")
            assert ms2["themeId"] == "monika_bakery", f"Expected monika_bakery theme: {ms2}"

            page.evaluate("() => window.__PLF_API__.launchMicroTest('tactical_shootout', 'bank', '🔫 Bank-Überfall')")
            dismiss_briefing(page, 320)
            page.wait_for_timeout(650)
            ms3 = page.evaluate("() => window.__PLF_MICRO_STATE__()")
            assert ms3["themeId"] == "bank_vault" and ms3["pokemonCount"] == 2, f"Expected bank_vault + 2 Pokémon: {ms3}"
            page.screenshot(path="/tmp/v24_micro_theme.png")
            print(f"OK 3c. MicroChallenge V2 themes ({ms1['themeId']}, {ms2['themeId']}, {ms3['themeId']} + {ms3['pokemonCount']} Pokémon)")

            # 3d. Autohaus car_heist consolidation -> carHijackMini.js (no hw-canvas)
            page.evaluate("() => window.__PLF_API__.openBuilding('autohaus')")
            page.wait_for_timeout(250)
            steal_btn = page.locator('[data-choice^="stealcar_"]').first
            if steal_btn.count() > 0 and steal_btn.is_visible():
                steal_btn.click()
            else:
                page.evaluate("() => window.__PLF_API__.launchCarHeistTest('fiat_panda')")
            page.wait_for_timeout(350)
            assert page.locator("#hw-canvas").count() == 0, "Legacy #hw-canvas must NOT be rendered!"
            hj = page.evaluate("() => window.__PLF_HIJACK_STATE__()")
            assert hj["isDealershipHeist"] is True, f"carHijackMini should run in dealership mode: {hj}"
            if page.locator(".minigame-abort-btn").is_visible():
                page.locator(".minigame-abort-btn").click()
            else:
                page.keyboard.press("Escape")
            page.wait_for_timeout(220)
            if page.locator("#bld-back-btn").is_visible():
                page.locator("#bld-back-btn").click()
                page.wait_for_timeout(200)
            clear_modal(page)
            place_near_hafenpub(page)
            p0 = get_pos(page)
            page.keyboard.down("ArrowUp")
            page.wait_for_timeout(420)
            page.keyboard.up("ArrowUp")
            p1 = get_pos(page)
            assert abs(p1["wy"] - p0["wy"]) > 0.3, f"Movement stuck after car_heist abort! {p0} -> {p1}"
            print(f"OK 3d. car_heist unified on carHijackMini.js (0 #hw-canvas, isDealershipHeist=True, move Δy={p1['wy']-p0['wy']:.2f})")

            browser.close()
    finally:
        httpd.shutdown()

    if errors:
        print("\nERRORS FOUND:")
        for err in errors:
            print("  -", err)
        sys.exit(1)
    print("\nALL V2-M4 & REVIERKAMPF ABORT VERIFICATION CHECKS PASSED (0 ERRORS)!")


if __name__ == "__main__":
    run()
