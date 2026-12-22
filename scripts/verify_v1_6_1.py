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


def dismiss_briefing(page, timeout=220):
    page.wait_for_timeout(timeout)
    for _ in range(3):
        go = page.locator(
            "#briefing-start-btn, button:has-text('Start'), button:has-text('LOS'), "
            "button:has-text('starten'), button:has-text('Los geht'), button:has-text('Weiter')"
        ).first
        if go.count() > 0 and go.is_visible():
            # Don't accidentally click an EXIT button
            txt = (go.text_content() or "").strip()
            if "EXIT" in txt:
                break
            go.click()
            page.wait_for_timeout(240)
        else:
            break
    rb = page.locator("#plf-ready-start-btn")
    if rb.count() > 0 and rb.is_visible():
        rb.click()
        page.wait_for_timeout(200)


def modal_open(page):
    return page.evaluate("() => !!document.querySelector('#plf-modal-backdrop')")


def close_modal_force(page):
    page.evaluate("() => { const b = document.querySelector('#plf-modal-backdrop'); if (b) b.remove(); }")
    page.wait_for_timeout(120)


def check_finish_exit(page, name, force_js, exit_selector="[data-plf-finish-exit='1']", use_escape=False):
    page.evaluate(force_js)
    page.wait_for_timeout(220)
    btn = page.locator(exit_selector).first
    assert btn.count() > 0 and btn.is_visible(), f"[{name}] finish EXIT button not visible ({exit_selector})"
    if use_escape:
        page.keyboard.press("Escape")
    else:
        btn.click()
    page.wait_for_timeout(240)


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
        page.wait_for_timeout(600)

        # 1. Start game
        start_btn = page.locator("#home-new-btn, #btn-quick-start, button:has-text('Neues Spiel'), button:has-text('Spiel starten')").first
        if start_btn.count() > 0:
            start_btn.click()
            page.wait_for_timeout(380)
        for _ in range(4):
            if page.evaluate("() => !!(window.__PLF_API__ && window.__PLF_API__.getState())"):
                break
            go = page.locator("button:has-text('Start'), button:has-text('Los geht'), button:has-text('STARTEN'), .btn-amber").first
            if go.count() > 0 and go.is_visible():
                go.click()
                page.wait_for_timeout(320)
        assert page.evaluate("() => !!window.__PLF_API__.getState()"), "Game failed to start!"
        # Close opening Zentrale / turn modal
        for _ in range(2):
            page.keyboard.press("Escape")
            page.wait_for_timeout(160)
        close_modal_force(page)
        print("OK Game started")

        # 2. Gang Combat standalone WIN & LOSS
        page.evaluate("() => { window.__PLF_API__.hireForTest('harley_quinn'); window.__PLF_API__.launchGangCombatTest({ faction: 'bloods_gang', arena: 'beach_barranco', enemyCount: 3 }); }")
        dismiss_briefing(page, 350)
        assert page.locator("#gc-surrender-btn").count() > 0, "Standalone Gang Combat missing #gc-surrender-btn"
        check_finish_exit(page, "gangCombat win", "() => window.__PLF_FORCE_COMBAT_END__(true)", "#gc-exit-btn")
        assert not modal_open(page), "gangCombat win modal did not close!"
        assert page.evaluate("() => window.__PLF_LAST_COMBAT__?.wonFight === true"), "gangCombat win payload wrong"

        page.evaluate("() => { window.__PLF_API__.launchGangCombatTest({ faction: 'polizei', arena: 'harbor', enemyCount: 3 }); }")
        dismiss_briefing(page, 350)
        check_finish_exit(page, "gangCombat loss", "() => window.__PLF_FORCE_COMBAT_END__(false)", "#gc-exit-btn")
        assert not modal_open(page), "gangCombat loss modal did not close!"
        assert page.evaluate("() => window.__PLF_LAST_COMBAT__?.wonFight === false"), "gangCombat loss payload wrong"
        print("OK Gang Combat standalone WIN & LOSS EXIT")

        # 3. Street Gang encounter -> fight -> win -> EXIT -> Ff() result modal -> close
        page.evaluate("() => window.__PLF_API__.triggerStreetGangTest('street_trump')")
        page.wait_for_timeout(300)
        fight_btn = page.locator("#sg-fight-btn, button:has-text('Kämpfen'), button:has-text('Angreifen'), button:has-text('Bandenkampf'), button:has-text('Stellen')").first
        assert fight_btn.count() > 0 and fight_btn.is_visible(), "Street gang fight button missing"
        fight_btn.click()
        dismiss_briefing(page, 380)
        assert page.evaluate("() => !!window.__PLF_FORCE_COMBAT_END__"), "Street gang did not launch Gang Combat"
        check_finish_exit(page, "streetGang win", "() => window.__PLF_FORCE_COMBAT_END__(true)", "#gc-exit-btn")
        out_ok = page.locator("#out-ok-btn")
        assert out_ok.count() > 0 and out_ok.is_visible(), "Street gang Ff() result modal (#out-ok-btn) missing after EXIT!"
        out_ok.click()
        page.wait_for_timeout(200)
        assert not modal_open(page), "Street gang result modal did not close"
        print("OK Street Gang encounter -> Gang Combat -> Ff() result modal")

        # 4. cf()-wrapped turf_gang_fight via hafenpub -> force win -> Escape routes to win (NOT aborted!)
        page.evaluate("() => { const p = window.__PLF_API__.getState().players[0]; p.energy = 100; window.__PLF_API__.openBuilding('hafenpub'); }")
        page.wait_for_timeout(300)
        turf_btn = page.locator("button:has-text('Revier-Bandenkampf')").first
        assert turf_btn.count() > 0 and turf_btn.is_visible(), "hafenpub turf_gang_fight button missing"
        turf_btn.click()
        dismiss_briefing(page, 400)
        assert page.evaluate("() => !!window.__PLF_FORCE_COMBAT_END__"), "turf_gang_fight did not start"
        check_finish_exit(page, "cf turf_gang_fight ESC", "() => window.__PLF_FORCE_COMBAT_END__(true)", "#gc-exit-btn", use_escape=True)
        page.wait_for_timeout(220)
        body_txt = page.evaluate("() => document.body.innerText")
        assert "Spiel abgebrochen" not in body_txt, "cf() Escape wrongly aborted finished turf_gang_fight!"
        out_ok = page.locator("#out-ok-btn")
        assert out_ok.count() > 0 and out_ok.is_visible(), "turf_gang_fight win Ff() modal missing after Escape!"
        out_ok.click()
        page.wait_for_timeout(200)
        close_modal_force(page)
        print("OK cf()-wrapped turf_gang_fight Escape awards win cleanly")

        # 5. All 11 Minigames EXIT verification
        # 5a. Little Fighter Arena
        page.evaluate("() => window.__PLF_API__.launchLittleFighterTest(false)")
        dismiss_briefing(page, 300)
        assert page.locator("#lf-abort-btn").count() > 0, "LF missing #lf-abort-btn"
        check_finish_exit(page, "littleFighterArena", "() => window.__PLF_LF_STATE__().forceFinish(true)", "#lf-exit-btn")
        assert not modal_open(page), "littleFighterArena modal did not close"
        print("OK littleFighterArena")

        # 5b. Dstroy Arena + 1P <-> 2P toggle check
        page.evaluate("() => window.__PLF_API__.launchDstroyTest()")
        dismiss_briefing(page, 300)
        assert page.locator("#ds-abort-btn").count() > 0, "Dstroy missing #ds-abort-btn"
        s0 = page.evaluate("() => window.__PLF_DSTROY_STATE__()")
        assert s0["playerCount"] == 1 and s0["twoPlayer"] is False, f"Dstroy initial mode wrong: {s0}"
        page.locator("#ds-mode-btn").click()
        page.wait_for_timeout(160)
        s1 = page.evaluate("() => window.__PLF_DSTROY_STATE__()")
        assert s1["playerCount"] == 2 and s1["twoPlayer"] is True, f"Dstroy 1P->2P click toggle failed: {s1}"
        page.keyboard.press("m")
        page.wait_for_timeout(160)
        s2 = page.evaluate("() => window.__PLF_DSTROY_STATE__()")
        assert s2["playerCount"] == 1 and s2["twoPlayer"] is False, f"Dstroy 2P->1P [M] toggle failed: {s2}"
        page.keyboard.press("m")
        page.wait_for_timeout(160)
        s3 = page.evaluate("() => window.__PLF_DSTROY_STATE__()")
        assert s3["playerCount"] == 2 and s3["twoPlayer"] is True, f"Dstroy 1P->2P [M] toggle failed: {s3}"
        check_finish_exit(page, "dstroyArena", "() => window.__PLF_DSTROY_STATE__().forceFinish(true)", "#ds-exit-btn")
        assert not modal_open(page), "dstroyArena modal did not close"
        print("OK dstroyArena (1P<->2P toggle & EXIT)")

        # 5c. Doodle Jump Rooftop
        page.evaluate("() => window.__PLF_API__.launchDoodleJumpTest()")
        dismiss_briefing(page, 300)
        assert page.locator("#dj-abort-btn").count() > 0, "DoodleJump missing #dj-abort-btn"
        check_finish_exit(page, "doodleJumpRooftop", "() => window.__PLF_DOODLE_STATE__().forceFinish(true)", "#dj-exit-btn")
        assert not modal_open(page), "doodleJumpRooftop modal did not close"
        print("OK doodleJumpRooftop")

        # 5d. Airhockey Pong
        page.evaluate("() => window.__PLF_API__.launchAirhockeyTest()")
        dismiss_briefing(page, 300)
        assert page.locator("#ah-abort-btn").count() > 0, "Airhockey missing #ah-abort-btn"
        check_finish_exit(page, "airhockeyPong", "() => window.__PLF_AIRHOCKEY_STATE__().forceFinish(true)", "#ah-exit-btn")
        assert not modal_open(page), "airhockeyPong modal did not close"
        print("OK airhockeyPong")

        # 5e. Curve Fever
        page.evaluate("() => window.__PLF_API__.launchCurveFeverTest()")
        dismiss_briefing(page, 300)
        assert page.locator("#cf-abort-btn").count() > 0, "CurveFever missing #cf-abort-btn"
        check_finish_exit(page, "curveFever", "() => window.__PLF_CURVE_STATE__().forceFinish(true)", "#cf-exit-btn")
        assert not modal_open(page), "curveFever modal did not close"
        print("OK curveFever")

        # 5f. Retro Pinball
        page.evaluate("() => window.__PLF_API__.launchPinballTest()")
        dismiss_briefing(page, 300)
        check_finish_exit(page, "retroPinball", "() => window.__PLF_PINBALL_STATE__().forceFinish(true)", "#pb-exit-btn")
        assert not modal_open(page), "retroPinball modal did not close"
        print("OK retroPinball")

        # 5g. Pipe Dream
        page.evaluate("() => window.__PLF_API__.launchPipeDreamTest()")
        dismiss_briefing(page, 300)
        check_finish_exit(page, "pipeDream", "() => window.__PLF_PIPEDREAM_STATE__().forceFinish(true)", "#pd-exit-btn")
        assert not modal_open(page), "pipeDream modal did not close"
        print("OK pipeDream")

        # 5h. Love Worms
        page.evaluate("() => window.__PLF_API__.launchWormsTest()")
        dismiss_briefing(page, 300)
        assert page.locator("#wm-abort-btn").count() > 0, "Worms missing #wm-abort-btn"
        check_finish_exit(page, "loveWorms", "() => window.__PLF_WORMS_STATE__().forceFinish(true)", "#wm-exit-btn")
        assert not modal_open(page), "loveWorms modal did not close"
        print("OK loveWorms")

        # 5i. Car Hijack Mini
        page.evaluate("() => window.__PLF_API__.launchHijackTest('porsche_911')")
        dismiss_briefing(page, 300)
        check_finish_exit(page, "carHijackMini", "() => window.__PLF_HIJACK_STATE__().forceFinish(true)", "#hj-exit-btn")
        assert not modal_open(page), "carHijackMini modal did not close"
        print("OK carHijackMini")

        # 5j. Helmut Finale (Stage 3)
        page.evaluate("() => window.__PLF_API__.launchHelmutTest()")
        dismiss_briefing(page, 300)
        page.evaluate("() => window.__PLF_HELMUT_STATE__().jumpToStage3()")
        page.wait_for_timeout(260)
        page.locator("#hl-open-btn").click()
        page.wait_for_timeout(280)
        hl_done = page.locator("#hl-done-btn")
        assert hl_done.count() > 0 and hl_done.is_visible(), "Helmut Stage 3 #hl-done-btn not visible!"
        hl_done.click()
        page.wait_for_timeout(240)
        assert not modal_open(page), "helmutFinale modal did not close"
        print("OK helmutFinale")

        # 5k. Werner Finale (Stage 3)
        page.evaluate("() => window.__PLF_API__.launchWernerTest(3)")
        dismiss_briefing(page, 300)
        canvas = page.locator("#wf-s3-canvas")
        assert canvas.count() > 0 and canvas.is_visible(), "Werner Stage 3 #wf-s3-canvas missing"
        canvas.click()
        page.wait_for_timeout(300)
        ta = page.locator("#wf-custom-msg")
        assert ta.count() > 0 and ta.is_visible(), "Werner Stage 3 #wf-custom-msg missing"
        ta.fill("Für dich, Klein-Tobi – danke für alles!")
        ta.press("Enter")
        page.wait_for_timeout(280)
        wf_done = page.locator("#wf-finish-btn")
        assert wf_done.count() > 0 and wf_done.is_visible(), "Werner Stage 3 #wf-finish-btn not visible after Enter!"
        wf_done.click()
        page.wait_for_timeout(240)
        assert not modal_open(page), "wernerFinale modal did not close"
        print("OK wernerFinale")

        # 6. Keybindings modal ESC trap inside cf()-wrapped Little Fighter (from mcfit)
        page.evaluate("() => { const p = window.__PLF_API__.getState().players[0]; p.energy = 100; window.__PLF_API__.openBuilding('mcfit'); }")
        page.wait_for_timeout(300)
        lf_btn = page.locator("button:has-text('Roidrage-Pumper')").first
        assert lf_btn.count() > 0 and lf_btn.is_visible(), "mcfit Little Fighter button missing"
        lf_btn.click()
        dismiss_briefing(page, 350)
        assert page.locator("#lf-canvas").count() > 0, "LF canvas missing from mcfit launch"
        page.locator("#lf-keys-btn").click()
        page.wait_for_timeout(220)
        assert page.locator("#plf-keybind-overlay").count() > 0, "Keybind overlay did not open in LF"
        bind_btn = page.locator("#plf-keybind-overlay button[data-kb-action], #plf-keybind-overlay button[data-action], #plf-keybind-overlay .kb-bind-btn").first
        if bind_btn.count() > 0:
            bind_btn.click()
            page.wait_for_timeout(120)
            page.keyboard.press("Escape")
            page.wait_for_timeout(180)
            assert page.locator("#plf-keybind-overlay").count() > 0, "1st Escape closed overlay instead of cancelling rebind!"
            assert page.locator("#lf-canvas").count() > 0, "1st Escape aborted LF behind keybind overlay!"
        page.keyboard.press("Escape")
        page.wait_for_timeout(180)
        assert page.locator("#plf-keybind-overlay").count() == 0, "2nd Escape did not close keybind overlay!"
        assert page.locator("#lf-canvas").count() > 0, "2nd Escape wrongly aborted LF behind keybind overlay!"
        # Now Escape should cleanly exit cf()-wrapped LF
        page.keyboard.press("Escape")
        page.wait_for_timeout(220)
        close_modal_force(page)
        print("OK Keybindings ESC trap inside cf()-wrapped Little Fighter")

        # 7. Keybindings modal ESC trap & top EXIT inside Zentrale
        page.evaluate("() => window.__PLF_API__.openZentrale('settings')")
        page.wait_for_timeout(280)
        kb_open = page.locator("#ts-open-keybindings")
        assert kb_open.count() > 0 and kb_open.is_visible(), "Zentrale #ts-open-keybindings missing"
        kb_open.click()
        page.wait_for_timeout(220)
        assert page.locator("#plf-keybind-overlay").count() > 0, "Keybind overlay did not open in Zentrale"
        page.keyboard.press("1")
        page.wait_for_timeout(120)
        page.keyboard.press("Escape")
        page.wait_for_timeout(200)
        assert page.locator("#plf-keybind-overlay").count() == 0, "Keybind overlay did not close on Escape in Zentrale"
        assert page.locator("#ts-top-exit-btn").count() > 0, "Zentrale closed behind keybind overlay!"
        # Switch to gang tab and click #ts-top-exit-btn
        page.evaluate("() => window.__PLF_API__.openZentrale('gang')")
        page.wait_for_timeout(260)
        top_exit = page.locator("#ts-top-exit-btn")
        assert top_exit.count() > 0 and top_exit.is_visible(), "Zentrale #ts-top-exit-btn missing on gang tab"
        top_exit.click()
        page.wait_for_timeout(240)
        assert not modal_open(page), "Zentrale did not close on #ts-top-exit-btn click!"
        print("OK Zentrale Keybindings ESC trap & #ts-top-exit-btn")

        browser.close()
    finally:
        httpd.shutdown()

    if errors:
        print("\nERRORS FOUND:")
        for e in errors:
            print(" ", e)
        sys.exit(1)
    print("\nALL v1.6.1 VERIFICATION CHECKS PASSED WITH 0 ERRORS!")


if __name__ == "__main__":
    run()
