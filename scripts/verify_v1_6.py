import sys
from playwright.sync_api import sync_playwright

HTML_PATH = "/home/antigravity/project-love-fighter/dist/index.html"
TMP_DIR = "/tmp"

errors = []


def dismiss_briefing(page):
    page.wait_for_timeout(200)
    go = page.locator("button:has-text('Start'), button:has-text('LOS'), button:has-text('starten'), button:has-text('Los geht')").first
    if go.count() > 0 and go.is_visible():
        go.click()
        page.wait_for_timeout(260)


def close_modal(page, times=1):
    for _ in range(times):
        page.keyboard.press("Escape")
        page.wait_for_timeout(160)
    # Force-remove if a non-escape modal remained open
    page.evaluate("() => { const b = document.querySelector('#plf-modal-backdrop'); if (b) b.remove(); }")
    page.wait_for_timeout(120)


def run():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1280, "height": 820})
        page.on("console", lambda m: errors.append(f"CONSOLE {m.type}: {m.text}") if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(f"PAGEERROR: {e}"))

        page.goto(f"file://{HTML_PATH}", wait_until="load")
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
        print("OK Game started")

        # 2. World Map Geometry & Mipmaps
        map_info = page.evaluate("""() => {
            const H = window.__PLF_API__.getMapGrid();
            const wc = window.__PLF_API__.getWorldController();
            return {
                rows: H.length,
                cols: H[0].length,
                eastTop: H[0][36],
                eastMid: H[10][36],
                bridge14: H[14][25],
                bridge15: H[15][25],
                bridge16: H[16][25],
                bridge17: H[17][25],
                bridge18: H[18][25],
                row18HasGrass: H[18].includes('.'),
                row18HasCliff: H[18].includes('^'),
                row22HasCliff: H[22].includes('^'),
                halfW: wc?.staticWorldHalfCanvas?.width || 0,
                quarterW: wc?.staticWorldQuarterCanvas?.width || 0,
            };
        }""")
        print("MAP_INFO:", map_info)
        assert map_info["rows"] == 24 and map_info["cols"] == 38, f"Bad grid size: {map_info}"
        assert map_info["eastTop"] == "~" and map_info["eastMid"] == "~", f"Eastern bay missing: {map_info}"
        assert (map_info["bridge14"], map_info["bridge15"], map_info["bridge16"], map_info["bridge17"], map_info["bridge18"]) == ("#", "=", "=", "=", "#"), f"2nd bridge wrong: {map_info}"
        assert not map_info["row18HasGrass"] and not map_info["row18HasCliff"] and not map_info["row22HasCliff"], f"Island grass/cliffs remain: {map_info}"
        assert map_info["halfW"] == 2660 and map_info["quarterW"] == 1330, f"Mipmap canvases missing/wrong: {map_info}"

        # Close opening turn/Zentrale modal so the world map is visible
        close_modal(page, times=2)
        page.wait_for_timeout(250)

        # Capture full map zoom & city view
        full_btn = page.locator("#btn-fullmap")
        if full_btn.count() > 0:
            full_btn.click()
            page.wait_for_timeout(450)
        page.evaluate("() => { const wc = window.__PLF_API__.getWorldController(); if (wc) { wc.gpsOverlayOpen = false; wc.camScale = 0.22; wc.camX = 19 * 140; wc.camY = 12 * 140; } }")
        page.wait_for_timeout(400)
        page.screenshot(path=f"{TMP_DIR}/v16_worldmap_full.png")
        page.evaluate("() => { const wc = window.__PLF_API__.getWorldController(); if (wc) { wc.camScale = 0.85; wc.camX = 16 * 140; wc.camY = 8 * 140; } }")
        page.wait_for_timeout(400)
        page.screenshot(path=f"{TMP_DIR}/v16_worldmap_city.png")
        print("OK World map geometry, mipmaps & screenshots")

        # 3. Hafen-Pub Gang Portraits & Rebalanced Prices
        prices = page.evaluate("""() => {
            const c = window.__PLF_API__.getGangCatalog();
            return {
                kneipenschlaeger: c.kneipenschlaeger?.price,
                tuersteher: c.tuersteher?.price,
                fluchtfahrer: c.fluchtfahrer?.price,
                soso: c.soso?.price,
                danny_chris: c.danny_chris?.price,
                chuck_norris: c.chuck_norris?.price,
            };
        }""")
        print("PRICES:", prices)
        assert prices == {
            "kneipenschlaeger": 590,
            "tuersteher": 980,
            "fluchtfahrer": 1080,
            "soso": 640,
            "danny_chris": 540,
            "chuck_norris": 2450,
        }, f"Unexpected gang prices: {prices}"

        page.evaluate("() => { window.__PLF_API__.openBuilding('hafenpub'); }")
        page.wait_for_timeout(300)
        page.locator("button:has-text('Gang-Verstärkung')").first.click()
        page.wait_for_timeout(350)
        imgs = page.evaluate("""() => Array.from(document.querySelectorAll('.visual-card-grid .visual-choice-card img')).map(el => ({
            prefix: (el.getAttribute('src') || '').slice(0, 24),
            w: el.naturalWidth,
            h: el.naturalHeight,
        }))""")
        print("HAFENPUB_IMGS:", imgs)
        assert len(imgs) == 3, f"Expected 3 Hafen-Pub gang portrait cards, got {len(imgs)}"
        assert all(i["prefix"].startswith("data:image/") and i["w"] > 100 for i in imgs), f"Invalid portrait img: {imgs}"
        page.screenshot(path=f"{TMP_DIR}/v16_hafenpub_gang.png")
        close_modal(page, times=2)
        print("OK Hafen-Pub portraits & prices")

        # 4. Word/Riddle games — zero visible solution buttons + working progressive Tip buttons
        page.evaluate("() => { window.__PLF_API__.openBribeTest('bank'); }")
        page.wait_for_timeout(300)
        bribe_before = page.evaluate("""() => ({
            opts: document.querySelectorAll('.bribe-opt-btn').length,
            masked: document.querySelector('#bribe-masked-word')?.textContent || '',
            meta: document.querySelector('#bribe-tip-meta')?.textContent || '',
        })""")
        assert bribe_before["opts"] == 0, f"Bribe leaked option buttons: {bribe_before}"
        assert "_" in bribe_before["masked"], f"Bribe word not masked: {bribe_before}"
        page.locator("#bribe-tip-btn").click()
        page.wait_for_timeout(200)
        bribe_after = page.evaluate("() => document.querySelector('#bribe-tip-meta')?.textContent || ''")
        print("BRIBE:", bribe_before["meta"], "->", bribe_after)
        assert "1/3 Tipps" in bribe_after, f"Bribe tip did not update: {bribe_after}"
        close_modal(page)

        page.evaluate("() => { window.__PLF_API__.openAiRiddleTest(); }")
        page.wait_for_timeout(250)
        dismiss_briefing(page)
        page.wait_for_timeout(250)
        riddle_before = page.evaluate("""() => ({
            opts: document.querySelectorAll('.riddle-opt-btn').length,
            meta: document.querySelector('#riddle-reward-meta')?.textContent || '',
        })""")
        assert riddle_before["opts"] == 0, f"AI riddle leaked option buttons: {riddle_before}"
        assert "100 %" in riddle_before["meta"], f"AI riddle reward meta wrong: {riddle_before}"
        page.locator("#riddle-tip-btn").click()
        page.wait_for_timeout(200)
        riddle_after = page.evaluate("""() => ({
            meta: document.querySelector('#riddle-reward-meta')?.textContent || '',
            tip: document.querySelector('#riddle-extra-tip')?.textContent || '',
        })""")
        print("AI_RIDDLE:", riddle_before["meta"], "->", riddle_after)
        assert "80 %" in riddle_after["meta"] and "1/3 Tipps" in riddle_after["meta"] and len(riddle_after["tip"].strip()) > 0, f"AI riddle tip failed: {riddle_after}"
        close_modal(page)

        page.evaluate("""() => {
            const orig = Math.random;
            Math.random = () => 0.92;
            try { window.__PLF_API__.openPhoneRiddleTest(); } finally { Math.random = orig; }
        }""")
        page.wait_for_timeout(250)
        ans_btn = page.locator("#phone-answer-btn")
        if ans_btn.count() > 0 and ans_btn.is_visible():
            ans_btn.click()
            page.wait_for_timeout(300)
        phone_before = page.evaluate("""() => ({
            opts: document.querySelectorAll('.phone-opt-btn').length,
            meta: document.querySelector('#phone-tip-meta')?.textContent || '',
        })""")
        assert phone_before["opts"] == 0, f"Phone riddle leaked option buttons: {phone_before}"
        page.locator("#phone-tip-btn").click()
        page.wait_for_timeout(200)
        phone_after = page.evaluate("() => document.querySelector('#phone-tip-meta')?.textContent || ''")
        print("PHONE_RIDDLE:", phone_before["meta"], "->", phone_after)
        assert "75 %" in phone_after and "1/2 Tipps" in phone_after, f"Phone riddle tip failed: {phone_after}"
        close_modal(page)
        print("OK Word/Riddle hidden solutions & tip penalties")

        # 5. Hotel Mechanics: Gang-Lazarett & Moral-Buff + Undercover-Kostümwechsel
        page.evaluate("""() => {
            const st = window.__PLF_API__.getState();
            const pl = st.players[st.activePlayerIndex];
            pl.cleanMoney = 5000;
            pl.rentedAccommodations = ['hotel'];
            window.__PLF_API__.openBuilding('hotel');
        }""")
        page.wait_for_timeout(320)
        hotel_text = page.evaluate("() => document.body.innerText")
        assert "Gang-Lazarett & Moral-Buff" in hotel_text and "Undercover-Kostümwechsel" in hotel_text, "Hotel extra choices missing!"
        page.locator("button:has-text('Gang-Lazarett')").first.click()
        page.wait_for_timeout(300)
        close_modal(page)

        page.evaluate("() => { window.__PLF_API__.openBuilding('hotel'); }")
        page.wait_for_timeout(280)
        page.locator("button:has-text('Undercover-Kostümwechsel')").first.click()
        page.wait_for_timeout(280)
        page.locator("button:has-text('Bauarbeiter-Warnweste')").first.click()
        page.wait_for_timeout(300)
        hotel_state = page.evaluate("""() => {
            const st = window.__PLF_API__.getState();
            const pl = st.players[st.activePlayerIndex];
            return { morale: pl.gangMoraleBuffTurns, disguise: pl.activeDisguise, disguiseTurns: pl.disguiseTurns };
        }""")
        print("HOTEL_STATE:", hotel_state)
        assert hotel_state["morale"] == 3 and hotel_state["disguise"] == "bauarbeiter", f"Hotel buffs failed: {hotel_state}"
        close_modal(page)
        print("OK Hotel Lazarett/Moral-Buff & Undercover Disguise")

        # 6. 3-Stage Complex Car Hijack
        page.evaluate("() => { window.__PLF_API__.launchHijackTest('porsche_911'); }")
        page.wait_for_timeout(400)
        hijack_state = page.evaluate("() => window.__PLF_HIJACK_STATE__ && window.__PLF_HIJACK_STATE__()")
        print("HIJACK_STATE:", hijack_state)
        assert hijack_state and hijack_state["phase"] == 1 and hijack_state["pinsTotal"] == 5 and hijack_state["wiresTotal"] == 5 and hijack_state["pulsesTotal"] == 2, f"Bad hijack state: {hijack_state}"
        page.screenshot(path=f"{TMP_DIR}/v16_hijack.png")
        close_modal(page)
        print("OK 3-Stage Car Hijack")

        # 7. 11x6 Location-Themed Gang Combat + Forward-Only Shooting + Hotel Buff
        page.evaluate("""() => {
            window.__PLF_API__.hireForTest('harley_quinn');
            window.__PLF_API__.hireForTest('john_wick');
            window.__PLF_API__.launchGangCombatTest({ faction: 'bloods_gang', arena: 'beach_barranco', enemyCount: 4 });
        }""")
        page.wait_for_timeout(450)
        cc = page.evaluate("() => window.__PLF_COMBAT_CHECK__ && window.__PLF_COMBAT_CHECK__()")
        print("COMBAT_CHECK:", cc)
        assert cc and cc["cols"] == 11 and cc["rows"] == 6 and cc["arenaKey"] == "beach_barranco" and cc["faction"] == "bloods_gang", f"Combat check failed: {cc}"
        assert cc["hotelBuff"] is not None, f"Hotel buff not active in combat: {cc}"
        active = cc["active"]
        for t in cc["validTargets"]:
            assert t["row"] == active["row"] and t["col"] > active["col"], f"Non-forward target allowed: {t} vs {active}"
        page.screenshot(path=f"{TMP_DIR}/v16_gang_combat_beach.png")
        close_modal(page)
        print("OK 11x6 Gang Combat beach arena & forward-only rule")

        # 8. 4 Roaming Street Gangs & Encounter Modal
        rival_ids = page.evaluate("() => (window.__PLF_API__.getState().rivals || []).map(r => r.id)")
        print("RIVALS:", rival_ids)
        for gid in ("street_afd", "street_nazi", "street_trump", "street_bloods"):
            assert gid in rival_ids, f"Missing roaming street gang: {gid}"

        page.evaluate("() => { window.__PLF_API__.triggerStreetGangTest('street_trump'); }")
        page.wait_for_timeout(350)
        sg = page.evaluate("""() => {
            const img = document.querySelector('#plf-modal-backdrop img');
            return {
                hasImg: !!img,
                prefix: img ? (img.getAttribute('src') || '').slice(0, 26) : '',
                w: img ? img.naturalWidth : 0,
                hasFightBtn: !!document.querySelector('#sg-fight-btn'),
            };
        }""")
        print("STREET_GANG_MODAL:", sg)
        assert sg["hasImg"] and sg["prefix"].startswith("data:image/jpeg") and sg["w"] > 200 and sg["hasFightBtn"], f"Street gang modal invalid: {sg}"
        page.screenshot(path=f"{TMP_DIR}/v16_street_gang.png")
        close_modal(page)
        print("OK 4 Roaming Street Gangs & Encounter Modal")

        browser.close()

    if errors:
        print("ERRORS FOUND:")
        for e in errors:
            print("  ", e)
        sys.exit(1)
    print("ALL_V16_PLAYWRIGHT_CHECKS_PASSED_ZERO_ERRORS")


if __name__ == "__main__":
    run()
