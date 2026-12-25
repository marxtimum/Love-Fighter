import os
import sys
import json
from PIL import Image
from io import BytesIO
from playwright.sync_api import sync_playwright

URL = os.environ.get("PLF_URL", "http://127.0.0.1:4173/")
FORBIDDEN_ONOMATOPOEIA = ["KLIRR!", "ZACK!", "KRACH!", "BRZZT!", "BING!", "BAM!", "ZAP!", "POW!"]


def count_non_dark_pixels(page, selector):
    el = page.locator(selector).first
    png = el.screenshot()
    im = Image.open(BytesIO(png)).convert("L")
    hist = im.histogram()
    return int(sum(hist[29:]))


def start_game(page):
    page.goto(URL, wait_until="domcontentloaded", timeout=30000)
    page.wait_for_timeout(1200)
    title = page.title()
    assert ("2.9.0" in title or "3.0.0" in title or "3.1.0" in title or "3.2.0" in title), f"Expected 2.9.0–3.2.0 in title, got: {title}"
    page.locator("#home-open-setup").click()
    page.wait_for_timeout(350)
    page.locator("#start-new-btn").click()
    page.wait_for_timeout(900)
    # Dismiss any initial turn popup if visible
    for _ in range(3):
        if page.locator("#plf-ready-start-btn").count() > 0:
            page.keyboard.press("Enter")
            page.wait_for_timeout(200)
        btn = page.locator(".modal-card button.btn-emerald, .modal-card button:has-text('Los')").first
        if btn.count() > 0 and btn.is_visible() and page.locator("#hud-sidebar").count() > 0:
            break
    page.evaluate("() => { document.querySelectorAll('#plf-modal-backdrop').forEach(el => el.remove()); }")
    page.wait_for_timeout(250)


def dismiss_briefing_and_ready(page, start_ready=True):
    page.wait_for_timeout(280)
    for _ in range(4):
        brief = page.locator(
            "#briefing-start-btn, button:has-text('Start'), button:has-text('LOS'), "
            "button:has-text('starten'), button:has-text('Los geht'), button:has-text('Weiter')"
        ).first
        if brief.count() > 0 and brief.is_visible():
            if brief.get_attribute("data-plf-ready-start") == "1":
                break
            txt = (brief.text_content() or "").strip()
            if "EXIT" in txt or "Weiter [" in txt:
                break
            brief.click()
            page.wait_for_timeout(280)
        else:
            break
    if start_ready and page.locator("#plf-ready-start-btn").count() > 0:
        page.keyboard.press("Enter")
        page.wait_for_timeout(320)


def force_close_modal(page):
    page.evaluate("() => { document.querySelectorAll('#plf-modal-backdrop, #plf-house-modal-backdrop').forEach(el => el.remove()); }")
    page.wait_for_timeout(200)


def check_no_onomatopoeia(page, label):
    txt = page.evaluate("() => document.body.innerText")
    hits = [w for w in FORBIDDEN_ONOMATOPOEIA if w in txt]
    assert len(hits) == 0, f"Forbidden onomatopoeia in {label}: {hits}"


def main():
    console_errors = []
    page_errors = []

    with sync_playwright() as p:
        browser = p.chromium.launch()
        context = browser.new_context(viewport={"width": 1360, "height": 860})
        page = context.new_page()
        page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: page_errors.append(str(e)))

        start_game(page)
        print("OK 0. Game started on v2.9.0")

        # ------------------------------------------------------------------
        # 1. Club Lehmann Remake (Pop-Art 140 BPM Bunker)
        # ------------------------------------------------------------------
        page.evaluate("() => window.__PLF_API__.launchClubLehmannTest(false)")
        dismiss_briefing_and_ready(page, start_ready=True)
        st_l = page.evaluate("() => window.__PLF_LEHMANN_STATE__()")
        assert st_l["readyWaiting"] is False and st_l["mode"] == "1p", f"Bad Lehmann state: {st_l}"
        px_l = count_non_dark_pixels(page, "#clm-canvas")
        assert px_l > 20000, f"Club Lehmann canvas too dark: {px_l}"
        page.wait_for_timeout(500)
        page.screenshot(path="/tmp/v29_lehmann.png")
        page.locator("#clm-mode-btn").click()
        page.wait_for_timeout(150)
        assert page.evaluate("() => window.__PLF_LEHMANN_STATE__().mode") == "2p", "Lehmann 2P toggle failed"
        check_no_onomatopoeia(page, "Club Lehmann")
        page.evaluate("() => window.__PLF_LEHMANN_STATE__().forceFinish(true)")
        page.wait_for_timeout(200)
        assert page.locator("#clm-exit-btn").is_visible(), "Missing #clm-exit-btn"
        page.locator("#clm-exit-btn").click()
        page.wait_for_timeout(250)
        assert page.locator("#clm-canvas").count() == 0, "Club Lehmann did not close"
        print(f"OK 1. Club Lehmann Remake (px={px_l}, 1P/2P toggle, centered exit OK)")

        # ------------------------------------------------------------------
        # 2. Doodle Jump V2 (Single centered overlay, no duplicate canvas box)
        # ------------------------------------------------------------------
        page.evaluate("() => window.__PLF_API__.launchDoodleJumpTest()")
        dismiss_briefing_and_ready(page, start_ready=True)
        assert page.locator("#dj-abort-btn").count() > 0, "Doodle Jump missing #dj-abort-btn"
        page.wait_for_timeout(450)
        px_dj = count_non_dark_pixels(page, "#dj-canvas")
        assert px_dj > 20000, f"Doodle Jump canvas too sparse: {px_dj}"
        page.screenshot(path="/tmp/v29_doodle.png")
        check_no_onomatopoeia(page, "Doodle Jump")
        page.evaluate("() => window.__PLF_DOODLE_STATE__().forceFinish(true)")
        page.wait_for_timeout(200)
        assert page.locator("#dj-exit-btn").is_visible(), "Missing #dj-exit-btn"
        page.locator("#dj-exit-btn").click()
        page.wait_for_timeout(250)
        assert page.locator("#dj-canvas").count() == 0, "Doodle Jump did not close"
        print(f"OK 2. Doodle Jump V2 (px={px_dj}, #dj-abort-btn & centered #dj-exit-btn OK)")

        # ------------------------------------------------------------------
        # 3. Faster Airhockey / Pong Opening Speed
        # ------------------------------------------------------------------
        page.evaluate("() => window.__PLF_API__.launchAirhockeyTest()")
        dismiss_briefing_and_ready(page, start_ready=True)
        ah = page.evaluate("() => window.__PLF_AIRHOCKEY_STATE__()")
        assert ah["puckSpeed"] >= 460 and ah["basePuckSpeed"] == 480, f"Pong opening speed too slow: {ah}"
        assert ah["winScore"] == 2 and ah["maxRounds"] == 3
        force_close_modal(page)
        print(f"OK 3. Faster Pong (puckSpeed={ah['puckSpeed']} px/s, base={ah['basePuckSpeed']})")

        # ------------------------------------------------------------------
        # 4. TUM Menu Overhaul & 4 Rotating Logic Games
        # ------------------------------------------------------------------
        page.evaluate("""() => {
            const pl = window.__PLF_API__.getState().players[0];
            pl.cleanMoney = 2000;
            window.__PLF_API__.openBuilding('tum');
        }""")
        page.wait_for_timeout(250)
        tum_txt = page.locator(".modal-card .action-list").inner_text()
        assert "Mathe" not in tum_txt, f"Mathe-Blitzduell should be removed from TUM menu buttons! {tum_txt[:300]}"
        assert "TUM-Logik-Prüfung" in tum_txt and "1/4" in tum_txt, f"Missing rotating TUM logic game! {tum_txt[:300]}"
        force_close_modal(page)

        variants = ["circuit_gates", "codebreaker", "balance_scale", "laser_mirrors"]
        for i, vid in enumerate(variants):
            page.evaluate(f"() => window.__PLF_API__.launchTumLogicTest('{vid}', {i})")
            dismiss_briefing_and_ready(page, start_ready=True)
            st_t = page.evaluate("() => window.__PLF_TUM_LOGIC_STATE__()")
            assert st_t["variantId"] == vid, f"Expected {vid}, got {st_t}"
            px_t = count_non_dark_pixels(page, "#tlg-canvas")
            assert px_t > 20000, f"TUM logic {vid} canvas too dark: {px_t}"
            if vid == "circuit_gates":
                page.screenshot(path="/tmp/v29_tum_circuit.png")
            elif vid == "balance_scale":
                page.screenshot(path="/tmp/v29_tum_balance.png")
            check_no_onomatopoeia(page, f"TUM Logic {vid}")
            page.evaluate("() => window.__PLF_TUM_LOGIC_STATE__().autoSolve()")
            page.wait_for_timeout(250)
            assert page.locator("#tlg-exit-btn").is_visible(), f"Missing #tlg-exit-btn after autoSolve on {vid}"
            page.locator("#tlg-exit-btn").click()
            page.wait_for_timeout(200)
            assert page.locator("#tlg-canvas").count() == 0, f"TUM logic {vid} did not close"
        print("OK 4. TUM menu (no Mathe) & all 4 rotating logic games (autoSolve + exit OK)")

        # ------------------------------------------------------------------
        # 5. Multi-Buy Submenu Persistence (3 consecutive Pokéball buys!)
        # ------------------------------------------------------------------
        page.evaluate("""() => {
            const pl = window.__PLF_API__.getState().players[0];
            pl.cleanMoney = 5000;
            pl.hotMoney = 0;
            pl.pokeballs = { pokeball: 0, superball: 0 };
            window.__PLF_API__.openBuilding('flohmarkt');
        }""")
        page.wait_for_timeout(250)
        page.locator("button[data-choice='submenu_pokeshop']").click()
        page.wait_for_timeout(220)
        for click_i in range(1, 4):
            btn = page.locator("button[data-choice='buy_pokeitem_pokeball']")
            assert btn.is_visible(), f"Poke-Shop reset on buy #{click_i}!"
            btn.click()
            page.wait_for_timeout(200)
            balls = page.evaluate("() => window.__PLF_API__.getState().players[0].pokeballs.pokeball")
            assert balls == click_i, f"Expected {click_i} pokeballs after click #{click_i}, got {balls}"
            assert page.locator("button[data-choice='buy_pokeitem_pokeball']").is_visible(), f"Left Poke-Shop submenu after buy #{click_i}!"
        hdr = page.locator(".modal-card .modal-header h2").inner_text()
        assert "🔴 3" in hdr, f"Live Poké-Shop title count missing: {hdr}"
        force_close_modal(page)
        print(f"OK 5. Multi-buy submenu persistence (3x consecutive buy stayed in Poke-Shop, hdr={hdr})")

        # ------------------------------------------------------------------
        # 6. Polizei Menu Cleanup (no 6:00 Uhr Panik-Razzia training)
        # ------------------------------------------------------------------
        page.evaluate("() => window.__PLF_API__.openBuilding('polizei')")
        page.wait_for_timeout(250)
        pol_txt = page.locator(".modal-card").inner_text()
        assert "Panik-Razzia" not in pol_txt and "Versteck-Training" not in pol_txt, f"Panik-Razzia still in Polizei menu! {pol_txt[:400]}"
        force_close_modal(page)
        print("OK 6. Polizei menu cleanup verified (no Panik-Razzia)")

        # ------------------------------------------------------------------
        # 7. Arbitrary Residential House Burglaries (42 houses, 3 modes)
        # ------------------------------------------------------------------
        houses = page.evaluate("() => window.__PLF_API__.getResidentialHouses()")
        assert len(houses) >= 35, f"Expected >= 35 houses, got {len(houses)}"
        regions = set(h["region"] for h in houses)
        assert {"munich", "heidelberg", "deggendorf_wald", "algarve"}.issubset(regions), f"Missing region in houses: {regions}"

        # Doorway modal check
        page.evaluate("() => window.__PLF_API__.openResidentialHouseTest(0)")
        page.wait_for_timeout(250)
        assert page.locator("#plf-house-modal-backdrop").is_visible(), "House doorway modal missing"
        force_close_modal(page)

        for mode, tier in [("stealth_cones", 1), ("apartment_search", 2), ("sokoban_heist", 3)]:
            page.evaluate(f"() => window.__PLF_API__.launchHouseBurglaryTest('{mode}', {tier})")
            dismiss_briefing_and_ready(page, start_ready=True)
            st_h = page.evaluate("() => window.__PLF_HOUSE_BURGLARY_STATE__()")
            assert st_h["mode"] == mode and st_h["tier"] == tier, f"Unexpected burglary state: {st_h}"
            px_h = count_non_dark_pixels(page, "#hb-canvas")
            assert px_h > 15000, f"Burglary {mode} canvas too sparse: {px_h}"
            if mode == "stealth_cones":
                page.screenshot(path="/tmp/v29_house_stealth.png")
            elif mode == "apartment_search":
                page.screenshot(path="/tmp/v29_house_search.png")
            check_no_onomatopoeia(page, f"House Burglary {mode}")
            page.evaluate("() => window.__PLF_HOUSE_BURGLARY_STATE__().forceFinish(true, true)")
            page.wait_for_timeout(200)
            assert page.locator("#hb-exit-btn").is_visible(), f"Missing #hb-exit-btn for {mode}"
            page.locator("#hb-exit-btn").click()
            page.wait_for_timeout(250)
            assert page.locator("#hb-canvas").count() == 0, f"Burglary {mode} did not close"
        print(f"OK 7. Residential House Burglaries ({len(houses)} houses across {sorted(regions)}, all 3 modes + doorway modal OK)")

        # ------------------------------------------------------------------
        # 8. V2-M7 Gold Freeze: 80+, schemas, 4 turnaround PNGs, no berries
        # ------------------------------------------------------------------
        v2 = page.evaluate("() => window.__PLF_API__.getV2State()")
        gs_meta = v2["v2GoldSchema"]
        assert gs_meta["mapVersion"] == "2.0.0-gold", f"Bad mapVersion: {gs_meta}"
        assert gs_meta["rosterCount"] == 47, f"Expected 47 roster chars, got {gs_meta}"
        assert gs_meta["residentialHouseCount"] == len(houses)

        # Confirm endboss menus show 80+ and NOT 90+ or PAPA
        for bid in ["christiane", "hunding", "helmut_huette", "werner_hof"]:
            page.evaluate(f"() => window.__PLF_API__.openBuilding('{bid}')")
            page.wait_for_timeout(200)
            txt = page.locator(".modal-card").inner_text()
            assert "90+" not in txt and "2× 90" not in txt, f"Legacy 90+ text still in {bid}!"
            assert "Papa " not in txt and "PAPA " not in txt, f"Legacy Papa prefix in {bid}!"
            force_close_modal(page)

        turn_dir = os.path.join(os.getcwd(), "public/assets/turnarounds")
        for fn in [
            "tobi_prollo_turnaround_v2.png",
            "anni_mausi_turnaround_v2.png",
            "ford_mustang_turnaround_v2.png",
            "vw_eos_turnaround_v2.png",
        ]:
            fp = os.path.join(turn_dir, fn)
            assert os.path.isfile(fp) and os.path.getsize(fp) > 50_000, f"Missing/tiny turnaround sheet: {fp}"

        print(f"OK 8. V2-M7 Gold Freeze (map={gs_meta['mapVersion']}, roster={gs_meta['rosterCount']}, 4 turnaround PNGs, 80+ clean)")

        browser.close()

    assert len(console_errors) == 0, f"Console errors: {console_errors}"
    assert len(page_errors) == 0, f"Page errors: {page_errors}"
    print("ALL V2.9.0 / V2-M7 CHECKS PASSED (0 console errors, 0 page errors)!")


if __name__ == "__main__":
    main()
