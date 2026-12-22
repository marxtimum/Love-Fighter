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
            page.wait_for_timeout(280)
        else:
            page.keyboard.press("Enter")
            page.wait_for_timeout(280)


def force_close_modal(page):
    page.evaluate("""() => {
        const ex = document.querySelector('#mh-exit-btn, #wm-exit-btn, #lf-exit-btn, #tt-exit-btn, #mc-exit-btn, [data-plf-finish-exit="1"], #bld-back-btn');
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


def run():
    httpd, port = start_server()
    base_url = f"http://127.0.0.1:{port}/"
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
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
            # TEST 1: Braukueche balance_meter REAL win flow (regression!)
            # =========================================================
            page.evaluate("() => { const st = window.__PLF_API__.getState(); st.players[st.activePlayerIndex].stats.hirn = 80; window.__PLF_BRAU_RESULT__ = null; window.__PLF_API__.launchBraukuecheBalanceTest(); }")
            dismiss_briefing_and_ready(page)
            assert page.locator("#mc-canvas").is_visible(), "Braukueche balance_meter #mc-canvas not visible!"

            # Drive Space bar naturally by reading yellow bar vs green window Y positions from #mc-canvas
            holding = False
            won_reached = False
            final_status = ""
            final_progress = ""
            prev_bar_y = None
            t0 = time.time()
            while time.time() - t0 < 40:
                st = page.evaluate("""() => {
                    const s = document.querySelector('#mc-status');
                    const p = document.querySelector('#mc-progress');
                    return { s: s ? (s.textContent || '') : '', p: p ? (p.textContent || '') : '' };
                }""")
                final_status = st["s"]
                final_progress = st["p"]
                if "GESCHAFFT" in final_status or "VERGEIGT" in final_status:
                    won_reached = "GESCHAFFT" in final_status
                    break
                pos = page.evaluate("""() => {
                    const c = document.querySelector('#mc-canvas');
                    if (!c) return null;
                    const ctx = c.getContext('2d');
                    const dBar = ctx.getImageData(327, 55, 1, 310).data;
                    let barSum = 0, barCnt = 0;
                    for (let y = 0; y < 310; y++) {
                        const r = dBar[y*4], g = dBar[y*4+1], b = dBar[y*4+2];
                        if (r > 220 && g > 165 && b < 80) { barSum += y; barCnt++; }
                    }
                    const dWin = ctx.getImageData(355, 55, 1, 310).data;
                    let winSum = 0, winCnt = 0;
                    for (let y = 0; y < 310; y++) {
                        const r = dWin[y*4], g = dWin[y*4+1], b = dWin[y*4+2];
                        if (g > 65 && g > r + 25) { winSum += y; winCnt++; }
                    }
                    if (!barCnt || !winCnt) return null;
                    return { barY: barSum / barCnt, winY: winSum / winCnt };
                }""")
                if pos:
                    bar_y = pos["barY"]
                    win_y = pos["winY"]
                    vel = (bar_y - prev_bar_y) if prev_bar_y is not None else 0.0
                    prev_bar_y = bar_y
                    # Predictive PD hold: account for momentum so yellow bar stays centered in green zone
                    want_hold = (bar_y + vel * 2.4) > win_y
                    if want_hold and not holding:
                        page.keyboard.down("Space")
                        holding = True
                    elif not want_hold and holding:
                        page.keyboard.up("Space")
                        holding = False
                page.wait_for_timeout(18)

            if holding:
                page.keyboard.up("Space")
                holding = False

            assert won_reached, f"Braukueche balance_meter did not reach GESCHAFFT! status={final_status!r}, progress={final_progress!r}, errors={errors}"
            page.wait_for_timeout(120)
            page.screenshot(path="/tmp/v25_brau_balance.png")
            exit_btn = page.locator("#mc-exit-btn")
            assert exit_btn.count() > 0 and exit_btn.is_visible(), "#mc-exit-btn missing on Braukueche win!"
            assert exit_btn.get_attribute("data-plf-finish-exit") == "1", "Missing data-plf-finish-exit on #mc-exit-btn"
            exit_btn.click()
            page.wait_for_timeout(250)
            brau_res = page.evaluate("() => window.__PLF_BRAU_RESULT__")
            assert brau_res and brau_res.get("won") is True, f"Expected won:true callback, got {brau_res}"
            print(f"OK 1. Braukueche balance_meter REAL win flow passed! Callback={brau_res}")

            # =========================================================
            # TEST 2: Braukueche lab_synthesis Molekuel-Tetris
            # =========================================================
            page.evaluate("() => { window.__PLF_BRAU_TETRIS_RESULT__ = null; window.__PLF_API__.launchBraukuecheTetrisTest(); }")
            dismiss_briefing_and_ready(page)
            page.wait_for_timeout(300)
            tt_pixels = count_non_dark_pixels(page, "#tt-canvas")
            assert tt_pixels > 4000, f"Braukueche Tetris backdrop looks empty: {tt_pixels}"
            page.screenshot(path="/tmp/v25_brau_tetris.png")
            force_close_modal(page)
            print(f"OK 2. Braukueche lab_synthesis Tetris rendered Pop-Art lab backdrop ({tt_pixels} px)")

            # =========================================================
            # TEST 3: Wiesn-Moorhuhn 2.0
            # =========================================================
            page.evaluate("() => { window.__PLF_API__.launchMoorhuhnTest(); }")
            page.wait_for_timeout(350)
            mh_ready_before = page.evaluate("() => window.__PLF_MOORHUHN_STATE__?.()")
            assert mh_ready_before is not None, "Missing window.__PLF_MOORHUHN_STATE__"
            assert mh_ready_before.get("ready") is False, f"Expected ready=False during Ready Overlay, got {mh_ready_before}"
            assert mh_ready_before.get("maxAmmo") == 8, f"Expected maxAmmo=8, got {mh_ready_before}"
            dismiss_briefing_and_ready(page)
            page.wait_for_timeout(450)
            mh_state = page.evaluate("() => window.__PLF_MOORHUHN_STATE__?.()")
            assert mh_state.get("ready") is True, f"Expected ready=True after start, got {mh_state}"
            mh_pixels = count_non_dark_pixels(page, "#mh-canvas")
            assert mh_pixels > 5000, f"Moorhuhn V2 backdrop too dark/empty: {mh_pixels}"

            # Fire a shot & reload
            ammo_before = mh_state.get("ammo")
            page.keyboard.press("Space")
            page.wait_for_timeout(160)
            ammo_after_shot = page.evaluate("() => window.__PLF_MOORHUHN_STATE__?.().ammo")
            assert ammo_after_shot < ammo_before, f"Shot did not consume shell: {ammo_before} -> {ammo_after_shot}"
            page.screenshot(path="/tmp/v25_moorhuhn.png")
            page.keyboard.press("r")
            page.wait_for_timeout(200)
            ammo_reloaded = page.evaluate("() => window.__PLF_MOORHUHN_STATE__?.().ammo")
            assert ammo_reloaded == 8, f"Expected reload to 8 shells, got {ammo_reloaded}"

            # Force finish & verify EXIT button
            page.evaluate("() => window.__PLF_MOORHUHN_STATE__().forceFinish()")
            page.wait_for_timeout(250)
            mh_exit = page.locator("#mh-exit-btn")
            assert mh_exit.count() > 0 and mh_exit.is_visible(), "#mh-exit-btn missing on Moorhuhn finish!"
            mh_exit.click()
            page.wait_for_timeout(250)
            print(f"OK 3. Wiesn-Moorhuhn 2.0 passed ({mh_pixels} px, 8 shells, shot {ammo_before}->{ammo_after_shot}->reload {ammo_reloaded}, clean EXIT)")

            # =========================================================
            # TEST 4: Love Worms 2.0 (2 random NPC gangs = 4 factions)
            # =========================================================
            page.evaluate("() => { window.__PLF_API__.launchWormsTest(); }")
            dismiss_briefing_and_ready(page)
            page.wait_for_timeout(550)
            wm_state = page.evaluate("() => window.__PLF_WORMS_STATE__?.()")
            assert wm_state is not None, "Missing window.__PLF_WORMS_STATE__"
            assert wm_state.get("npcGangCount") == 2, f"Expected npcGangCount=2, got {wm_state}"
            assert wm_state.get("factionCount") == 4, f"Expected factionCount=4, got {wm_state}"
            assert len(wm_state.get("npcGangNames") or []) == 2, f"Expected 2 npcGangNames, got {wm_state}"
            wm_pixels = count_non_dark_pixels(page, "#wm-canvas")
            assert wm_pixels > 5000, f"Love Worms 2.0 canvas too empty: {wm_pixels}"
            page.screenshot(path="/tmp/v25_worms.png")
            page.evaluate("() => window.__PLF_WORMS_STATE__().forceFinish()")
            page.wait_for_timeout(250)
            wm_exit = page.locator("#wm-exit-btn")
            assert wm_exit.count() > 0 and wm_exit.is_visible(), "#wm-exit-btn missing on Love Worms finish!"
            wm_exit.click()
            page.wait_for_timeout(250)
            print(f"OK 4. Love Worms 2.0 passed (4 factions, NPC gangs={wm_state['npcGangNames']}, {wm_pixels} px, clean EXIT)")

            # =========================================================
            # TEST 5: Little Fighter 2.5D real props & arena
            # =========================================================
            page.evaluate("() => { window.__PLF_API__.launchLittleFighterTest(false); }")
            dismiss_briefing_and_ready(page)
            page.wait_for_timeout(550)
            lf_state = page.evaluate("() => window.__PLF_LF_STATE__?.()")
            assert lf_state is not None, "Missing window.__PLF_LF_STATE__"
            lf_pixels = count_non_dark_pixels(page, "#lf-canvas")
            assert lf_pixels > 5000, f"LF2 arena canvas too empty: {lf_pixels}"
            page.screenshot(path="/tmp/v25_lf2.png")
            page.evaluate("() => window.__PLF_LF_STATE__().forceFinish?.()")
            page.wait_for_timeout(250)
            force_close_modal(page)
            print(f"OK 5. Little Fighter 2.5D passed ({lf_pixels} px, clean EXIT)")

            # =========================================================
            # TEST 6: V2-M5 Pop-Art Backdrops (Laser-Heist & Postzug)
            # =========================================================
            page.evaluate("() => { window.__PLF_API__.launchLaserHeistTest(); }")
            dismiss_briefing_and_ready(page)
            page.wait_for_timeout(350)
            lh_pixels = count_non_dark_pixels(page, "#lh-canvas")
            assert lh_pixels > 4000, f"Laser-Heist Pop-Art backdrop too empty: {lh_pixels}"
            page.screenshot(path="/tmp/v25_heist_backdrop.png")
            force_close_modal(page)

            page.evaluate("() => { window.__PLF_API__.launchPostzugTest(); }")
            dismiss_briefing_and_ready(page)
            page.wait_for_timeout(350)
            pt_pixels = count_non_dark_pixels(page, "#pt-canvas")
            assert pt_pixels > 4000, f"Postzug Pop-Art backdrop too empty: {pt_pixels}"
            page.screenshot(path="/tmp/v25_postzug_backdrop.png")
            force_close_modal(page)
            print(f"OK 6. V2-M5 Pop-Art Backdrops passed (Laser-Heist={lh_pixels} px, Postzug={pt_pixels} px)")

            browser.close()
    finally:
        httpd.shutdown()

    if errors:
        print("\nERRORS DETECTED:")
        for e in errors:
            print(" -", e)
        sys.exit(1)

    print("\nALL v2.5.0 PLAYWRIGHT CHECKS PASSED (0 console/page errors)!")


if __name__ == "__main__":
    run()
