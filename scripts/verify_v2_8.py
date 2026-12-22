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
        const ex = document.querySelector('#gc-exit-btn, [data-plf-finish-exit="1"], #bld-back-btn');
        if (ex) ex.click();
        document.querySelectorAll('#plf-modal-backdrop').forEach(el => el.remove());
    }""")
    page.wait_for_timeout(200)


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
            assert ("v2." in title_txt or "v3." in title_txt), f"Expected v2.x in title, got {title_txt}"
            print(f"OK 0. Game started cleanly ({title_txt})")

            # =========================================================
            # TEST 1: Random Bandenkampf style distribution (streak <= 2)
            # =========================================================
            rolls = page.evaluate("() => window.__PLF_API__.sampleRandomBandenkampfStyles(24)")
            assert "gba" in rolls and "grid" in rolls, f"Expected both gba & grid styles, got {rolls}"
            max_run = 1
            cur_run = 1
            for i in range(1, len(rolls)):
                if rolls[i] == rolls[i - 1]:
                    cur_run += 1
                    max_run = max(max_run, cur_run)
                else:
                    cur_run = 1
            assert max_run <= 2, f"Streak protection failed! max_run={max_run}, rolls={rolls}"
            print(f"OK 1. Random Bandenkampf router OK (gba={rolls.count('gba')}, grid={rolls.count('grid')}, maxRun={max_run})")

            # =========================================================
            # TEST 2: GBA Bandenkampf vs. Trump Gang + Pokeball Gag + Harley Switch
            # =========================================================
            page.evaluate("""() => {
                const st = window.__PLF_API__.getState();
                st.activePlayerIndex = 0;
                const pl = st.players[0];
                pl.pokeballs = { pokeball: 3, superball: 1 };
                window.__PLF_API__.hireForTest('harley_quinn');
                window.__PLF_API__.hireForTest('bud_spencer');
                window.__PLF_API__.catchPokemonTest('pikachu');
                window.__PLF_API__.launchGbaGangCombatTest({ faction: 'trump_gang', severity: 3 });
            }""")
            page.wait_for_timeout(450)
            px_t = count_non_dark_pixels(page, "#gc-canvas")
            assert px_t > 5000, f"Trump GBA Bandenkampf canvas too empty: {px_t}"
            gs = page.evaluate("() => window.__PLF_GBA_BATTLE_STATE__()")
            assert gs["mode"] == "gang_battle" and gs["battleStyle"] == "gba_pokemon" and gs["faction"] == "trump_gang", f"Bad state: {gs}"
            assert page.locator("#gc-surrender-btn").is_visible(), "Missing #gc-surrender-btn in GBA gang battle!"

            # Pokéball bounce-off gag (MUST NOT consume ball!)
            page.evaluate("() => window.__PLF_GBA_BATTLE_STATE__().tryPokeballGag('pokeball')")
            page.wait_for_timeout(200)
            assert page.evaluate("() => window.__PLF_GBA_BATTLE_STATE__().lastAnim") == "pokeball_bounce", "Expected pokeball_bounce anim!"
            page.wait_for_timeout(550)
            balls_now = page.evaluate("() => window.__PLF_API__.getState().players[0].pokeballs.pokeball")
            assert balls_now == 3, f"Pokéball gag wrongly consumed a ball! 3 -> {balls_now}"
            gag_msg = page.locator("#gba-msg-box").inner_text()
            assert len(gag_msg) > 10, f"Missing Pokéball gag message: {gag_msg!r}"

            # Switch to Harley Quinn
            h_idx = page.evaluate("() => window.__PLF_GBA_BATTLE_STATE__().team.findIndex(f => f.id === 'harley_quinn')")
            assert h_idx >= 1, "Harley Quinn missing from GBA gang battle party!"
            page.evaluate(f"() => window.__PLF_GBA_BATTLE_STATE__().forceSwitch({h_idx})")
            page.wait_for_timeout(750)
            page.screenshot(path="/tmp/v28_gba_trump_gang.png")

            page.evaluate("() => window.__PLF_FORCE_COMBAT_END__(true)")
            page.wait_for_timeout(220)
            page.locator("#gc-exit-btn").click()
            page.wait_for_timeout(220)
            res_t = page.evaluate("() => window.__PLF_LAST_COMBAT__")
            assert res_t and res_t.get("wonFight") is True and res_t.get("battleStyle") == "gba_pokemon" and res_t.get("faction") == "trump_gang", f"Bad Trump result: {res_t}"
            print(f"OK 2. GBA Bandenkampf vs. Trump Gang passed (px={px_t}, gag ball 3->3, Harley switch, EXIT)")

            # =========================================================
            # TEST 3: Jackpot Boss (MINIGUN-OMA!) in GBA Bandenkampf
            # =========================================================
            page.evaluate("() => window.__PLF_API__.launchGbaGangCombatTest({ faction: 'oma', severity: 3, forceJackpot: true })")
            page.wait_for_timeout(450)
            jp_txt = page.locator(".plf-jackpot-banner").inner_text()
            assert "AUSNAHME-GEGNER" in jp_txt, f"Missing jackpot banner: {jp_txt}"
            page.screenshot(path="/tmp/v28_gba_minigun_oma.png")
            page.evaluate("() => window.__PLF_FORCE_COMBAT_END__(true)")
            page.wait_for_timeout(220)
            page.locator("#gc-exit-btn").click()
            page.wait_for_timeout(220)
            res_o = page.evaluate("() => window.__PLF_LAST_COMBAT__")
            assert res_o and res_o.get("jackpotKills", 0) >= 1 and res_o.get("bonusCash", 0) > 0, f"Jackpot loot missing: {res_o}"
            print(f"OK 3. Jackpot Boss Oma passed (banner OK, kills={res_o['jackpotKills']}, bonusCash={res_o['bonusCash']})")

            # =========================================================
            # TEST 4: Surrender / Police-Jail Negotiation ([R] / Escape) in GBA Bandenkampf
            # =========================================================
            page.evaluate("() => window.__PLF_API__.launchGbaGangCombatTest({ faction: 'police', severity: 2 })")
            page.wait_for_timeout(350)
            page.keyboard.press("r")
            page.wait_for_timeout(200)
            assert page.locator("#gc-negotiate-overlay").is_visible(), "[R] did not open #gc-negotiate-overlay!"
            page.keyboard.press("Escape")
            page.wait_for_timeout(200)
            assert not page.locator("#gc-negotiate-overlay").is_visible(), "Escape should close negotiate overlay!"
            assert page.locator("#gc-canvas").is_visible(), "Battle should stay active after Escape!"
            page.locator("#gc-surrender-btn").click()
            page.wait_for_timeout(200)
            page.screenshot(path="/tmp/v28_gba_surrender.png")
            page.locator('[data-surrender="police_jail"]').click()
            page.wait_for_timeout(220)
            page.locator("#gc-exit-btn").click()
            page.wait_for_timeout(220)
            res_p = page.evaluate("() => window.__PLF_LAST_COMBAT__")
            assert res_p and res_p.get("surrendered") is True and res_p.get("surrenderChoice") == "police_jail" and res_p.get("wonFight") is False, f"Bad police surrender payload: {res_p}"
            print(f"OK 4. GBA Police Surrender verified ([R]/Escape/police_jail): {res_p['surrenderChoice']}")

            # =========================================================
            # TEST 5: Real Street Gang Encounter Compatibility
            # =========================================================
            page.evaluate("() => { const st = window.__PLF_API__.getState(); for (const pl of st.players) { pl.jailTurns = 0; pl.servingJailTurn = false; pl.hp = 100; pl.stepsLeft = 20; } window.__PLF_TRIGGER_STREET_GANG__({ id: 'sg_v28', faction: 'bloods_gang', wx: 10, wy: 10 }); }")
            page.wait_for_timeout(300)
            fight_btn = page.locator("#sg-fight-btn, button:has-text('Kämpfen'), button:has-text('Angreifen'), button:has-text('Bandenkampf'), button:has-text('Stellen')").first
            assert fight_btn.count() > 0 and fight_btn.is_visible(), "Street gang fight button missing"
            fight_btn.click()
            page.wait_for_timeout(420)
            assert page.evaluate("() => typeof window.__PLF_FORCE_COMBAT_END__ === 'function'"), "Street gang did not launch combat!"
            page.evaluate("() => window.__PLF_FORCE_COMBAT_END__(true)")
            page.wait_for_timeout(220)
            page.locator("#gc-exit-btn").click()
            page.wait_for_timeout(260)
            out_ok = page.locator("#out-ok-btn")
            assert out_ok.count() > 0 and out_ok.is_visible(), "Street gang Ff() reward modal missing after EXIT!"
            out_ok.click()
            page.wait_for_timeout(200)
            print("OK 5. Real Street Gang encounter & reward modal verified")

            browser.close()
    finally:
        httpd.shutdown()

    if errors:
        print("\nERRORS DETECTED:")
        for e in errors:
            print(" -", e)
        sys.exit(1)

    print("\nALL v2.8.0 PLAYWRIGHT CHECKS PASSED (0 console/page errors)!")


if __name__ == "__main__":
    run()
