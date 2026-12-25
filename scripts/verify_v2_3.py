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


def dismiss_briefing_and_ready(page, timeout=260, click_ready=True):
    page.wait_for_timeout(timeout)
    for _ in range(3):
        go = page.locator(
            "#briefing-start-btn, #pb-start-btn, #ds-start-btn, #lf-start-btn, "
            "#mh-start-btn, #mb-start-btn, #as-start-btn, "
            "button:has-text('Start'), button:has-text('LOS'), "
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
        const ex = document.querySelector('#pb-exit-btn, #ds-exit-btn, #lf-exit-btn, #nt-exit-btn, #ah-abort-btn, #cf-abort-btn, #gc-exit-btn, #ws-exit-btn, #pokebox-close-btn, #endboss-exit-btn, #bld-back-btn');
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
        const step = 16; // sample every 4th pixel
        for (let i = 0; i < data.length; i += step) {
            const r = data[i], g = data[i+1], b = data[i+2];
            if (r > 32 || g > 38 || b > 48) count++;
        }
        return count;
    }""", canvas_selector)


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
            page.wait_for_timeout(420)
            clear_modal(page)
            assert page.evaluate("() => !!window.__PLF_API__.getState()"), "Game failed to start"
            title_txt = page.title()
            assert ("v2." in title_txt or "v3." in title_txt), f"Expected v2.x in title, got {title_txt}"
            print(f"OK Game started cleanly ({title_txt})")

            # =========================================================
            # 1. TOP-BAR MONEY & POKEBALL/BERRY HUD
            # =========================================================
            sb_text = page.locator("#top-scoreboard").inner_text()
            assert "€" in sb_text, f"Top scoreboard missing money €: {sb_text}"
            assert sb_text.count("€") >= 2, f"Expected money € for BOTH players in top bar: {sb_text}"
            poke_hud = page.locator("#top-poke-hud")
            assert poke_hud.count() == 1 and poke_hud.is_visible(), "Missing #top-poke-hud in top bar"
            ph_txt = poke_hud.inner_text()
            assert "🔴" in ph_txt and "🔵" in ph_txt and "🍓" not in ph_txt, f"Unexpected #top-poke-hud text: {ph_txt}"
            cockpit_poke = page.locator("#hud-open-pokebox").inner_text()
            assert "🔵" in cockpit_poke and "🍓" not in cockpit_poke, f"Cockpit pokebox pill unexpected: {cockpit_poke}"
            print(f"OK 1. Top-bar money & Pokéball HUD ({ph_txt} | {cockpit_poke})")

            # =========================================================
            # 2. SYMMETRICAL 7x2 POKEDEX IN OFFICIAL GEN-1 ORDER
            # =========================================================
            poke_hud.click()
            page.wait_for_timeout(320)
            dex_info = page.evaluate("""() => {
                const btns = [...document.querySelectorAll('[data-poke-toggle]')];
                const ids = btns.map(b => b.getAttribute('data-poke-toggle'));
                const grid = btns[0]?.parentElement;
                const cols = grid ? getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length : 0;
                const txt = document.querySelector('#plf-modal-backdrop')?.innerText || '';
                return { count: ids.length, first: ids[0], last: ids[ids.length - 1], cols, has001: txt.includes('#001'), has147: txt.includes('#147') };
            }""")
            assert dex_info["count"] == 21, f"Expected 21 pokemon in Pokédex, got {dex_info}"
            assert dex_info["first"] == "bisasam" and dex_info["last"] == "saskia", f"Wrong Pokédex order: {dex_info}"
            assert dex_info["has001"] and dex_info["has147"], f"Missing #001/#147 badges: {dex_info}"
            assert dex_info["cols"] == 7, f"Expected 7-column Pokédex grid, got {dex_info['cols']}"
            page.screenshot(path="/tmp/v23_pokedex.png")
            page.keyboard.press("Escape")
            page.wait_for_timeout(200)
            print(f"OK 2. Pokédex symmetrical 7×3 grid verified ({dex_info})")

            # =========================================================
            # 3. WALKING TOP-DOWN WILD POKÉMON + WALK-UP AUTO-ENCOUNTER
            # =========================================================
            wp0 = page.evaluate("() => window.__PLF_API__.getWildPokemonInfo()")
            assert wp0 and wp0["count"] >= 4, f"Too few wild Pokémon: {wp0}"
            for sp in wp0["spawns"]:
                assert sp["tile"] in (".", ",", "#"), f"Wild Pokémon spawned on invalid tile: {sp}"
            # Move player close to first wild Pokémon so it's visible on screen for screenshot
            first_wp = wp0["spawns"][0]
            page.evaluate("""(wp) => {
                const st = window.__PLF_API__.getState();
                const pl = st.players[st.activePlayerIndex];
                pl.x = Math.floor(wp.wx) - 1; pl.y = Math.floor(wp.wy);
                pl.wx = wp.wx - 1.5; pl.wy = wp.wy;
                pl.stepsLeft = 30;
                if (!pl.pokeballs) pl.pokeballs = { pokeball: 2, superball: 0, berry: 1 };
                pl.pokeballs.pokeball = Math.max(pl.pokeballs.pokeball, 2);
            }""", first_wp)
            page.wait_for_timeout(650)
            wp1 = page.evaluate("() => window.__PLF_API__.getWildPokemonInfo()")
            moved = 0
            for a in wp0["spawns"]:
                b = next((x for x in wp1["spawns"] if x["id"] == a["id"]), None)
                if b and ((a["wx"] - b["wx"])**2 + (a["wy"] - b["wy"])**2)**0.5 > 0.02:
                    moved += 1
            assert moved >= 1, f"Wild Pokémon did not walk/move over 650ms! wp0={wp0['spawns'][0]} wp1={wp1['spawns'][0]}"
            page.screenshot(path="/tmp/v23_overworld_poke.png")

            # Walk player directly onto the first wild Pokémon -> auto-encounter!
            target_wp = wp1["spawns"][0]
            page.evaluate("""(wp) => {
                const st = window.__PLF_API__.getState();
                const pl = st.players[st.activePlayerIndex];
                pl.wx = wp.wx - 0.6; pl.wy = wp.wy;
                pl.x = Math.floor(pl.wx); pl.y = Math.floor(pl.wy);
                pl.stepsLeft = 30;
            }""", target_wp)
            page.keyboard.down("ArrowRight")
            page.wait_for_timeout(550)
            page.keyboard.up("ArrowRight")
            page.wait_for_timeout(300)
            catch_open = page.evaluate("() => !!document.querySelector('#plf-modal-backdrop')")
            assert catch_open, "Walking onto wild Pokémon did not auto-open catch minigame!"
            force_close_modal(page)
            print(f"OK 3. Walking top-down wild Pokémon ({moved}/{wp0['count']} moved, valid tiles, auto-encounter OK)")

            # =========================================================
            # 4. MATH BLITZ BLACK-CANVAS FIX + READY OVERLAY
            # =========================================================
            page.evaluate("() => window.__PLF_API__.launchMathBlitzTest()")
            dismiss_briefing_and_ready(page, click_ready=False)
            assert page.locator("#plf-ready-start-btn").is_visible(), "Math Blitz missing transparent Ready Overlay"
            page.keyboard.press("Enter")
            page.wait_for_timeout(450)
            assert page.locator("#plf-ready-start-btn").count() == 0, "Enter did not dismiss Math Blitz Ready Overlay"
            mb_px = count_non_dark_pixels(page, "#mb-canvas")
            mb_clock = page.locator("#mb-clock").inner_text()
            assert mb_px > 1200, f"Math Blitz canvas appears black! nonDarkPixels={mb_px}"
            page.screenshot(path="/tmp/v23_mathblitz.png")
            force_close_modal(page)
            print(f"OK 4. Math Blitz fixed (nonDarkPixels={mb_px}, clock={mb_clock}, Ready Overlay OK)")

            # =========================================================
            # 5. REAL-PERSON NAMES CLEANED
            # =========================================================
            bad_hits = page.evaluate("""() => {
                const st = window.__PLF_API__.getState();
                const all = JSON.stringify({
                    logs: st.logs,
                    buildings: window.__PLF_API__.getBuildings().map(b => b.npcName + ' ' + b.name),
                });
                const bad = ['Quassel-Queen', 'Wingman Patrick', 'Mama Monika', 'Papa Albert', 'Gamer-Chris', 'Techno-Chris', 'DJ Jakl', 'Schmieriger Siggi', 'Bühnen-Host Soso'];
                return bad.filter(w => all.includes(w));
            }""")
            assert len(bad_hits) == 0, f"Old insulting/prefixed NPC names found: {bad_hits}"
            print("OK 5. Real-person display names cleaned (zero insulting nicknames)")

            # =========================================================
            # 6. AIRHOCKEY / PONG BEST OF 3 + READY OVERLAY
            # =========================================================
            page.evaluate("() => window.__PLF_API__.launchAirhockeyTest()")
            dismiss_briefing_and_ready(page, click_ready=False)
            assert page.locator("#plf-ready-start-btn").is_visible(), "Airhockey missing Ready Overlay"
            ah0 = page.evaluate("() => window.__PLF_AIRHOCKEY_STATE__()")
            assert ah0["winScore"] == 2 and ah0["maxRounds"] == 3 and ah0["readyWaiting"] is True, f"Unexpected Airhockey state: {ah0}"
            page.keyboard.press("Enter")
            page.wait_for_timeout(300)
            ah1 = page.evaluate("() => window.__PLF_AIRHOCKEY_STATE__()")
            assert ah1["readyWaiting"] is False, "Airhockey still waiting after Enter"
            ah_px = count_non_dark_pixels(page, "#ah-canvas")
            assert ah_px > 200, f"Airhockey canvas empty: {ah_px}"
            force_close_modal(page)
            print(f"OK 6. Airhockey/Pong Best-of-3 & Ready Overlay verified (winScore=2, maxRounds=3, px={ah_px})")

            # =========================================================
            # 7. CURVE FEVER: 3 ACTIVE AIs + 3 ROUNDS + READY OVERLAY
            # =========================================================
            page.evaluate("() => window.__PLF_API__.launchCurveFeverTest()")
            dismiss_briefing_and_ready(page, click_ready=False)
            assert page.locator("#plf-ready-start-btn").is_visible(), "Curve Fever missing Ready Overlay"
            cf0 = page.evaluate("() => window.__PLF_CURVE_STATE__()")
            assert cf0["maxRounds"] == 3 and cf0["aiActiveCount"] == 3 and cf0["readyWaiting"] is True, f"Unexpected Curve Fever state: {cf0}"
            page.screenshot(path="/tmp/v23_curve_ready.png")
            page.keyboard.press("Enter")
            page.wait_for_timeout(400)
            cf1 = page.evaluate("() => window.__PLF_CURVE_STATE__()")
            assert cf1["readyWaiting"] is False, "Curve Fever still waiting after Enter"
            cf_px = count_non_dark_pixels(page, "#cf-canvas")
            assert cf_px > 400, f"Curve Fever canvas empty: {cf_px}"
            force_close_modal(page)
            print(f"OK 7. Curve Fever 3 active AIs, 3 rounds & transparent GELB Ready Overlay verified (px={cf_px})")

            # =========================================================
            # 8. NEON RAVE TRIP V2 (26s, 9 stars, rewards, Pop-Art stage)
            # =========================================================
            page.evaluate("() => window.__PLF_API__.launchNeonTripTest()")
            page.wait_for_timeout(250)
            brief_txt = page.locator("#plf-modal-backdrop").inner_text()
            assert "260 €" in brief_txt and "Charme" in brief_txt and "235" in brief_txt, f"Neon Rave briefing missing clear rewards: {brief_txt[:300]}"
            dismiss_briefing_and_ready(page, click_ready=False)
            assert page.locator("#plf-ready-start-btn").is_visible(), "Neon Rave V2 missing Ready Overlay"
            nt0 = page.evaluate("() => window.__PLF_NEON_TRIP_STATE__()")
            assert nt0["duration"] == 26 and nt0["starGoal"] == 9 and nt0["readyWaiting"] is True, f"Unexpected Neon Rave state: {nt0}"
            page.keyboard.press("Enter")
            page.wait_for_timeout(480)
            nt1 = page.evaluate("() => window.__PLF_NEON_TRIP_STATE__()")
            assert nt1["readyWaiting"] is False and nt1["timeLeft"] < 26.0, f"Neon Rave timer did not start: {nt1}"
            nt_px = count_non_dark_pixels(page, "#nt-v2-canvas")
            assert nt_px > 1800, f"Neon Rave canvas looks empty/dark: {nt_px}"
            page.screenshot(path="/tmp/v23_neon_rave.png")
            force_close_modal(page)
            print(f"OK 8. Neon Rave Trip V2 verified (26s, 9 stars, rewards, px={nt_px})")

            # =========================================================
            # 9. SMOKE-CHECK READY OVERLAYS & NON-BLACK CANVASES
            # =========================================================
            for hook, sel, label in [
                ("launchDstroyTest()", "#ds-canvas", "Dstroy"),
                ("launchLittleFighterTest(false)", "#lf-canvas", "Little Fighter"),
                ("launchPinballTest('mediamarkt_8bit')", "#pb-canvas", "Pinball"),
                ("launchMoorhuhnTest()", "#mh-canvas", "Moorhuhn"),
                ("launchAutoscooterTest()", "#as-canvas", "Autoscooter"),
            ]:
                page.evaluate(f"() => window.__PLF_API__.{hook}")
                dismiss_briefing_and_ready(page, click_ready=True)
                px = count_non_dark_pixels(page, sel)
                assert px > 300, f"{label} canvas looks dark/empty: {px}"
                force_close_modal(page)
            print("OK 9. Ready overlays & non-black canvases verified across Dstroy, LF2, Pinball, Moorhuhn, Autoscooter")

            browser.close()
    finally:
        httpd.shutdown()

    if errors:
        print("\nERRORS FOUND:")
        for e in errors:
            print("  " + e)
        sys.exit(1)
    print("\nALL v2.3.0 PLAYWRIGHT CHECKS PASSED (0 console/page errors)!")


if __name__ == "__main__":
    run()
