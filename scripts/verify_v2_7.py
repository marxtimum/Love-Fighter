import functools
import http.server
import socketserver
import sys
import threading
import time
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
            page.wait_for_timeout(260)
        else:
            page.keyboard.press("Enter")
            page.wait_for_timeout(260)


def force_close_modal(page):
    page.evaluate("""() => {
        const ex = document.querySelector('[data-plf-finish-exit="1"], #bld-back-btn');
        if (ex) ex.click();
        document.querySelectorAll('#plf-modal-backdrop').forEach(el => el.remove());
    }""")
    page.wait_for_timeout(220)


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


def assert_centered_exit(page, stage_sel, btn_sel, label):
    metrics = page.evaluate("""([stageSel, btnSel]) => {
        const stage = document.querySelector(stageSel);
        const btn = document.querySelector(btnSel);
        if (!stage || !btn) return null;
        const sr = stage.getBoundingClientRect();
        const br = btn.getBoundingClientRect();
        return {
            stageCenterX: sr.left + sr.width / 2,
            stageCenterY: sr.top + sr.height / 2,
            btnCenterX: br.left + br.width / 2,
            btnCenterY: br.top + br.height / 2,
            stageH: sr.height,
        };
    }""", [stage_sel, btn_sel])
    assert metrics is not None, f"{label}: missing stage ({stage_sel}) or button ({btn_sel})"
    dy = abs(metrics["btnCenterY"] - metrics["stageCenterY"])
    dx = abs(metrics["btnCenterX"] - metrics["stageCenterX"])
    assert dy < 155 and dx < 160, f"{label}: exit button NOT centered! dx={dx:.1f}, dy={dy:.1f}, metrics={metrics}"
    return metrics


def run():
    httpd, port = start_server()
    base_url = f"http://127.0.0.1:{port}/"
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            page = browser.new_page(viewport={"width": 1440, "height": 900})
            page.on(
                "console",
                lambda msg: errors.append(f"CONSOLE {msg.type}: {msg.text}")
                if msg.type == "error"
                else None,
            )
            page.on("pageerror", lambda err: errors.append(f"PAGEERROR: {err}"))

            page.goto(base_url, wait_until="load", timeout=15000)
            page.wait_for_timeout(500)
            page.locator("#home-open-setup, button:has-text('Neues Spiel')").first.click()
            page.wait_for_timeout(280)
            page.locator("#start-new-btn").click()
            page.wait_for_timeout(450)
            clear_modal(page)
            assert page.evaluate("() => !!window.__PLF_API__.getState()"), "Game failed to start"
            title_txt = page.title()
            assert ("v2." in title_txt or "v3." in title_txt), f"Expected v2. in title, got {title_txt}"
            print(f"OK 0. Game started cleanly ({title_txt})")

            # =========================================================
            # TEST 1: Pipe Dream AKTIV preview sync + Centered Result Window
            # =========================================================
            page.evaluate("() => window.__PLF_API__.launchPipeDreamTest('christiane')")
            dismiss_briefing_and_ready(page)
            page.wait_for_timeout(320)
            pd0 = page.evaluate("() => window.__PLF_PIPEDREAM_STATE__()")
            assert pd0["previewPipe"] == pd0["activePipe"], f"Preview mismatch: {pd0}"
            # Move cursor to a clean empty cell and screenshot live ghost preview
            page.keyboard.press("ArrowRight")
            page.wait_for_timeout(200)
            page.screenshot(path="/tmp/v27_pipedream_fix.png")
            # Force finish & verify centered result card (NO auto-close after 2.7s!)
            page.evaluate("() => window.__PLF_PIPEDREAM_STATE__().forceFinish(true)")
            page.wait_for_timeout(220)
            m_pd = assert_centered_exit(page, "#pd-stage", "#pd-exit-btn", "PipeDream")
            page.screenshot(path="/tmp/v27_centered_result.png")
            page.wait_for_timeout(2700)
            assert page.locator("#pd-exit-btn").is_visible(), "PipeDream result auto-closed unexpectedly!"
            page.locator("#pd-exit-btn").click()
            page.wait_for_timeout(220)
            print(f"OK 1. Pipe Dream AKTIV preview matches cursor & centered result persists (dy={abs(m_pd['btnCenterY']-m_pd['stageCenterY']):.1f}px)")

            # =========================================================
            # TEST 2: Centered Result Modal on Love Worms & Braukueche Lr()
            # =========================================================
            page.evaluate("() => window.__PLF_API__.launchWormsTest()")
            dismiss_briefing_and_ready(page)
            page.wait_for_timeout(350)
            page.evaluate("() => window.__PLF_WORMS_STATE__().forceFinish(true)")
            page.wait_for_timeout(220)
            m_wm = assert_centered_exit(page, "#wm-stage", "#wm-exit-btn", "LoveWorms")
            page.locator("#wm-exit-btn").click()
            page.wait_for_timeout(220)

            page.evaluate("() => { window.__PLF_API__.launchMicroTest('balance_meter', 'sendling', '🪛 Rollküche'); }")
            dismiss_briefing_and_ready(page)
            page.wait_for_timeout(220)
            page.evaluate("() => { /* let it end naturally or check canvas exists */ }")
            assert page.locator("#mc-canvas").is_visible(), "MicroChallenge canvas missing"
            force_close_modal(page)
            print(f"OK 2. Centered result verified on Love Worms (dy={abs(m_wm['btnCenterY']-m_wm['stageCenterY']):.1f}px) & MicroChallenge OK")

            # =========================================================
            # TEST 3: Compressed Algarve Coast, Ayahuasca off-road & 3 New Buildings
            # =========================================================
            mi = page.evaluate("() => window.__PLF_API__.getMapInfo()")
            assert mi["ayahuasca"]["tileX"] == 29 and mi["ayahuasca"]["tileY"] == 18, f"Ayahuasca wrong coords: {mi['ayahuasca']}"
            assert mi["gridRows"][18][29] == ",", f"Ayahuasca not off-road on ',': {mi['gridRows'][18][29]}"
            assert mi["gridRows"][19][29] == "#", f"Ayahuasca not adjacent to road: {mi['gridRows'][19][29]}"
            assert mi["airport_sued"]["tileX"] == 23 and mi["airport_sued"]["tileY"] == 20, f"airport_sued wrong coords: {mi['airport_sued']}"
            assert "~" in mi["gridRows"][22] and mi["gridRows"][22].strip("~") == "", f"Row 22 should be ocean: {mi['gridRows'][22]}"
            assert mi["gridRows"][23].strip("~") == "", f"Row 23 should be ocean: {mi['gridRows'][23]}"
            for bkey, ex, ey in [("bahnwaerter_thiel", 10, 12), ("sonebite", 18, 4), ("therme_erding", 29, 4)]:
                b = mi[bkey]
                assert b and b["tileX"] == ex and b["tileY"] == ey, f"{bkey} mismatch: {b}"
                assert mi["gridRows"][ey][ex] == ".", f"{bkey} not on walkable '.': {mi['gridRows'][ey][ex]}"

            # Capture compressed Algarve coast screenshot
            page.evaluate("""() => {
                const zd = window.__PLF_API__.getWorldController();
                if (zd) { zd.locationFocusTarget = null; zd.camX = 20 * 140; zd.camY = 20 * 140; zd.camScale = 0.62; zd.targetCamScale = 0.62; }
            }""")
            page.wait_for_timeout(450)
            page.screenshot(path="/tmp/v27_coast_compressed.png")

            # Capture Therme Erding + SoneBite overworld view
            page.evaluate("""() => {
                const zd = window.__PLF_API__.getWorldController();
                if (zd) { zd.locationFocusTarget = null; zd.camX = 23 * 140; zd.camY = 5 * 140; zd.camScale = 0.85; zd.targetCamScale = 0.85; }
            }""")
            page.wait_for_timeout(400)
            page.screenshot(path="/tmp/v27_new_buildings.png")

            # Check each new building opens cleanly
            for bkey in ["bahnwaerter_thiel", "sonebite", "therme_erding", "ayahuasca"]:
                page.evaluate(f"() => window.__PLF_API__.openBuilding('{bkey}')")
                page.wait_for_timeout(200)
                txt = page.locator("#plf-modal-backdrop").inner_text()
                assert "🍓" not in txt and "Himmih" not in txt, f"Berry leaked in {bkey}: {txt[:200]}"
                if bkey == "ayahuasca":
                    assert "Eisbad" in txt and "Krieger-Prüfung" not in txt, f"Ayahuasca still has Krieger-Prüfung: {txt[:300]}"
                force_close_modal(page)
            print("OK 3. Compressed Algarve coast, Ayahuasca (29,18) off-road, airport_sued (23,20) & 3 new buildings verified")

            # =========================================================
            # TEST 4: All 4 New Pop-Art Minigames
            # =========================================================
            new_games = [
                ("launchIceBathTest", "#ib-canvas", "__PLF_ICEBATH_STATE__", "/tmp/v27_icebath.png"),
                ("launchPfandbonTest", "#pf-thiel-canvas", "__PLF_PFANDBON_STATE__", "/tmp/v27_pfandbon.png"),
                ("launchHandstandTest", "#hs-canvas", "__PLF_HANDSTAND_STATE__", "/tmp/v27_handstand.png"),
                ("launchThermeSpannerTest", "#te-canvas", "__PLF_THERME_STATE__", "/tmp/v27_therme.png"),
            ]
            for hook, canvas_sel, state_fn, shot_path in new_games:
                page.evaluate(f"() => window.__PLF_API__.{hook}()")
                dismiss_briefing_and_ready(page)
                page.wait_for_timeout(450)
                px = count_non_dark_pixels(page, canvas_sel)
                assert px > 5000, f"{hook} canvas too dark/empty: {px}"
                page.screenshot(path=shot_path)
                page.evaluate(f"() => (typeof window.{state_fn} === 'function' ? window.{state_fn}() : window.{state_fn}).forceFinish(true)")
                page.wait_for_timeout(220)
                assert_centered_exit(page, ".comic-shell", "[data-plf-finish-exit='1']", hook)
                page.locator("[data-plf-finish-exit='1']").first.click()
                page.wait_for_timeout(220)
                print(f"OK 4. {hook} passed ({px} px, centered result & EXIT)")

            # =========================================================
            # TEST 5: Berry Removed + GBA Pokémon Battle Engine
            # =========================================================
            hud_top = page.locator("#top-poke-hud").inner_text()
            hud_box = page.locator("#hud-open-pokebox").inner_text()
            assert "🍓" not in hud_top and "🍓" not in hud_box, f"Berry emoji still in HUD! top={hud_top} box={hud_box}"
            for shop in ["flohmarkt", "pfandhaus", "strand_waffen"]:
                page.evaluate(f"() => window.__PLF_API__.openBuilding('{shop}')")
                page.wait_for_timeout(160)
                txt = page.locator("#plf-modal-backdrop").inner_text()
                assert "🍓" not in txt and "Himmih" not in txt, f"Berry still in shop {shop}!"
                force_close_modal(page)

            # Setup Tobi with Bud Spencer + 3 Pokeballs + 1 Superball
            page.evaluate("""() => {
                const st = window.__PLF_API__.getState();
                st.activePlayerIndex = 0;
                const pl = st.players[0];
                pl.pokeballs = { pokeball: 3, superball: 1 };
                window.__PLF_API__.hireForTest('bud_spencer');
                window.__PLF_API__.launchGbaWildBattleTest('pikachu');
            }""")
            page.wait_for_timeout(420)
            gba0 = page.evaluate("() => window.__PLF_GBA_BATTLE_STATE__()")
            tobi_moves = [m["name"] for m in gba0["activeFighter"]["moves"]]
            assert tobi_moves == ["Hantel-Schleuder", "Schwitzkasten", "Einschüchtern", "Freistoß"], f"Wrong Tobi moves: {tobi_moves}"
            chance_full = gba0["catchChancePokeball"]
            page.screenshot(path="/tmp/v27_gba_battle.png")

            # Execute Schwitzkasten animation
            page.evaluate("() => window.__PLF_GBA_BATTLE_STATE__().forceAttack(1)")
            page.wait_for_timeout(280)
            last_anim = page.evaluate("() => window.__PLF_GBA_BATTLE_STATE__().lastAnim")
            assert last_anim == "headlock", f"Expected headlock animation, got {last_anim}"
            page.wait_for_timeout(650)

            # Switch to Bud Spencer
            bud_idx = page.evaluate("""() => {
                const st = window.__PLF_GBA_BATTLE_STATE__();
                return st.team.findIndex(f => f.kind === 'gang');
            }""")
            assert bud_idx >= 1, f"Gang member missing from GBA battle team! {bud_idx}"
            page.evaluate(f"() => window.__PLF_GBA_BATTLE_STATE__().forceSwitch({bud_idx})")
            page.wait_for_timeout(750)
            gba_sw = page.evaluate("() => window.__PLF_GBA_BATTLE_STATE__()")
            assert gba_sw["activeFighter"]["kind"] == "gang", f"Did not switch to gang member: {gba_sw['activeFighter']}"
            assert len(gba_sw["activeFighter"]["moves"]) == 4, "Gang member missing 4 moves!"
            page.screenshot(path="/tmp/v27_gba_gang_fighter.png")

            # Weaken enemy to 1 HP -> verify catch chance > 2.0x full!
            page.evaluate("() => window.__PLF_GBA_BATTLE_STATE__().forceSetEnemyHp(1)")
            page.wait_for_timeout(160)
            chance_weak = page.evaluate("() => window.__PLF_GBA_BATTLE_STATE__().catchChancePokeball")
            assert chance_weak > chance_full * 2.0, f"Weak HP did not boost catch chance strongly! full={chance_full} weak={chance_weak}"

            # Throw Pokeball -> verify immediate inventory decrement 3 -> 2 + top HUD update!
            page.evaluate("() => window.__PLF_GBA_BATTLE_STATE__().forceThrowBall('pokeball')")
            page.wait_for_timeout(180)
            balls_after = page.evaluate("() => window.__PLF_API__.getState().players[0].pokeballs.pokeball")
            assert balls_after == 2, f"Expected immediate Pokéball decrement 3->2, got {balls_after}"
            top_after = page.locator("#top-poke-hud").inner_text()
            assert "🔴 2" in top_after, f"Top HUD did not update immediately: {top_after}"
            page.wait_for_timeout(1400)
            force_close_modal(page)

            # Check Anni's exact 4 moves + 0-ball entry works cleanly
            page.evaluate("""() => {
                const st = window.__PLF_API__.getState();
                st.activePlayerIndex = 1;
                st.players[1].pokeballs = { pokeball: 0, superball: 0 };
                window.__PLF_API__.launchGbaWildBattleTest('gengar');
            }""")
            page.wait_for_timeout(350)
            gba_a = page.evaluate("() => window.__PLF_GBA_BATTLE_STATE__()")
            anni_moves = [m["name"] for m in gba_a["activeFighter"]["moves"]]
            assert anni_moves == ["Pole-Speerstoß", "Hyperfokus", "Roundhouse Kick", "Frisbee-Wurf"], f"Wrong Anni moves: {anni_moves}"
            page.evaluate("() => window.__PLF_GBA_BATTLE_STATE__().forceAttack(0)")
            page.wait_for_timeout(260)
            assert page.evaluate("() => window.__PLF_GBA_BATTLE_STATE__().lastAnim") == "pole_spear", "Expected pole_spear anim!"
            page.evaluate("() => window.__PLF_GBA_BATTLE_STATE__().forceCatch(true)")
            page.wait_for_timeout(220)
            assert_centered_exit(page, ".comic-shell", "[data-plf-finish-exit='1']", "GBA Wild Battle")
            page.locator("[data-plf-finish-exit='1']").first.click()
            page.wait_for_timeout(200)
            print(f"OK 5. GBA Battle verified (Tobi/Anni exact moves, gang swap={gba_sw['activeFighter']['name']}, catch {chance_full:.2f}->{chance_weak:.2f}, ball 3->2, 0-ball OK, zero berries!)")

            browser.close()
    finally:
        httpd.shutdown()

    if errors:
        print("\nERRORS DETECTED:")
        for e in errors:
            print(" -", e)
        sys.exit(1)

    print("\nALL v2.7.0 PLAYWRIGHT CHECKS PASSED (0 console/page errors)!")


if __name__ == "__main__":
    run()
