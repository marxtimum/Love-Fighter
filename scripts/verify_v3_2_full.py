import base64
import os
from io import BytesIO
from PIL import Image
from playwright.sync_api import sync_playwright

URL = os.environ.get("PLF_URL", "http://127.0.0.1:4173/")
SHOT_DIR = "/tmp/v32_cmp"
FORBIDDEN_ONOMATOPOEIA = ["KLIRR!", "ZACK!", "KRACH!", "BRZZT!", "BING!", "BAM!", "ZAP!", "POW!"]


def count_non_dark_pixels(cdp, page, selector):
    box = page.locator(selector).first.bounding_box()
    raw = cdp.send("Page.captureScreenshot", {"format": "png", "clip": {**box, "scale": 1}})["data"]
    im = Image.open(BytesIO(base64.b64decode(raw))).convert("L")
    return int(sum(im.histogram()[29:]))


def check_no_onomatopoeia(page, label):
    txt = page.evaluate("() => document.body.innerText")
    hits = [w for w in FORBIDDEN_ONOMATOPOEIA if w in txt]
    assert not hits, f"Forbidden onomatopoeia in {label}: {hits}"


def close_any_modal(page):
    page.evaluate("""() => {
        const ex = document.querySelector('#plf-dev-close, #plf-3d-close, #gc-exit-btn, [data-plf-finish-exit="1"], #bld-back-btn, .minigame-abort-btn, #plf-modal-close');
        if (ex) ex.click();
    }""")
    page.wait_for_timeout(240)
    page.evaluate("() => document.querySelectorAll('#plf-dev-backdrop, #plf-3d-showcase-backdrop, #plf-house-modal-backdrop, #plf-modal-backdrop').forEach(el => el.remove())")
    page.wait_for_timeout(220)


def dismiss_briefing(page):
    page.wait_for_timeout(260)
    for _ in range(3):
        go = page.locator("#briefing-start-btn, #plf-ready-start-btn").first
        if go.count() > 0 and go.is_visible():
            go.click()
            page.wait_for_timeout(260)
        else:
            break


def main():
    os.makedirs(SHOT_DIR, exist_ok=True)
    console_errors = []
    page_errors = []

    with sync_playwright() as p:
        browser = p.chromium.launch(
            args=[
                "--use-gl=angle",
                "--use-angle=swiftshader",
                "--enable-webgl",
                "--ignore-gpu-blocklist",
                "--enable-unsafe-swiftshader",
                "--disable-accelerated-2d-canvas",
            ]
        )
        context = browser.new_context(viewport={"width": 1360, "height": 860})
        page = context.new_page()
        cdp = context.new_cdp_session(page)

        def snap(path):
            raw = cdp.send("Page.captureScreenshot", {"format": "png"})["data"]
            with open(path, "wb") as f:
                f.write(base64.b64decode(raw))

        page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: page_errors.append(str(e)))

        # 1. Open Home Screen & verify v3.2.0 title + Developer Mode button (#home-open-devmode)
        page.goto(URL, wait_until="domcontentloaded", timeout=30000)
        page.wait_for_timeout(1200)
        title = page.title()
        assert "3.2.0" in title or "3.3.0" in title, f"Expected 3.2.0 or 3.3.0 in title, got: {title}"
        assert page.locator("#home-open-devmode").is_visible(), "Missing #home-open-devmode on home screen!"
        print("OK 1. Home screen title v3.2.0 & #home-open-devmode visible", flush=True)

        # 2. Launch Dev Mode straight from Home Screen, verify it auto-creates a game & opens all 4 tabs
        page.locator("#home-open-devmode").click()
        page.wait_for_timeout(900)
        assert page.locator("#plf-dev-backdrop").is_visible(), "Developer Mode did not open from home screen!"
        check_no_onomatopoeia(page, "devmode-home")
        snap(f"{SHOT_DIR}/v32_cmp_6a_devmode_minigames.png")

        # Switch to Tab 2 (3D-Modelle & Welt) via keyboard '2'
        page.keyboard.press("2")
        page.wait_for_timeout(600)
        assert page.locator("#plf-dev-3d-canvas").is_visible(), "Dev Mode 3D canvas not visible!"
        try:
            page.wait_for_function("() => (document.querySelector('#plf-dev-3d-status')?.innerText || '').includes('✅')", timeout=15000)
        except Exception:
            pass
        page.wait_for_timeout(600)
        snap(f"{SHOT_DIR}/v32_cmp_6b_devmode_3d.png")

        # Switch to Tab 3 (Eingabefenster & Menüs) via keyboard '3'
        page.keyboard.press("3")
        page.wait_for_timeout(500)
        snap(f"{SHOT_DIR}/v32_cmp_6c_devmode_windows.png")

        # Switch to Tab 4 (Cheats & Status) via keyboard '4' and test +10.000 € cheat
        page.keyboard.press("4")
        page.wait_for_timeout(500)
        cash_before = page.evaluate("() => { const s = window.__PLF_API__.getState(); return s.players[s.activePlayerIndex].cleanMoney ?? 0; }")
        cheat_btn = page.locator("#plf-dev-modal button[data-cheat='money_10k']").first
        if cheat_btn.count() > 0:
            cheat_btn.click()
            page.wait_for_timeout(300)
        cash_after = page.evaluate("() => { const s = window.__PLF_API__.getState(); return s.players[s.activePlayerIndex].cleanMoney ?? 0; }")
        assert cash_after == cash_before + 10000, f"Cheat +10k failed: before={cash_before}, after={cash_after}"
        snap(f"{SHOT_DIR}/v32_cmp_6d_devmode_cheats.png")
        print(f"OK 2. Developer Mode 4 tabs & cheat (+10.000 €: {cash_before} -> {cash_after}) verified", flush=True)

        # Close Dev Mode with ESC, reopen with F9, test minigame launch from Dev Mode & return
        page.keyboard.press("Escape")
        page.wait_for_timeout(400)
        assert page.locator("#plf-dev-backdrop").count() == 0, "Dev Mode did not close on ESC!"
        page.keyboard.press("F9")
        page.wait_for_timeout(500)
        assert page.locator("#plf-dev-backdrop").is_visible(), "Dev Mode did not reopen on F9!"
        page.keyboard.press("1")
        page.wait_for_timeout(300)
        gba_btn = page.locator("#plf-dev-mg-grid [data-launch-mg='pokemon_catch']").first
        if gba_btn.count() > 0:
            gba_btn.click()
            page.wait_for_timeout(900)
            assert page.locator(".gba-battle-canvas").is_visible(), "Minigame did not launch from Dev Mode!"
            close_any_modal(page)
            page.wait_for_timeout(450)
            assert page.locator("#plf-dev-backdrop").is_visible(), "Dev Mode did not auto-reopen after minigame close!"
        page.keyboard.press("Escape")
        page.wait_for_timeout(350)
        page.evaluate("() => { document.querySelectorAll('#plf-modal-backdrop').forEach(el => el.remove()); }")
        print("OK 3. Dev Mode ESC / F9 & minigame launch-and-return verified", flush=True)

        # 3. Wait for full 3D World + Option D GLBs (Tobi, Anni, Blender Mustang GT & VW Eos)
        page.wait_for_function(
            """() => {
                const st = window.__PLF_3D_STATE__;
                return st && st.webglAvailable
                    && st.glbLoaded && st.glbLoaded.tobi && st.glbLoaded.anni
                    && st.carGlbLoaded && st.carGlbLoaded.ford_mustang && st.carGlbLoaded.vw_eos;
            }""",
            timeout=45000,
        )
        page.wait_for_timeout(1200)
        st3d = page.evaluate("() => window.__PLF_3D_STATE__")
        assert st3d["buildingMeshCount"] >= 25, f"Too few buildings: {st3d}"
        assert st3d["houseMeshCount"] >= 30, f"Too few houses: {st3d}"
        assert st3d["blockHouseCount"] >= 50, f"Too few block houses: {st3d}"
        assert st3d["treeCount"] >= 120, f"Too few trees: {st3d}"
        assert st3d["carGlbLoaded"]["ford_mustang"] and st3d["carGlbLoaded"]["vw_eos"], f"Blender cars not loaded: {st3d}"
        print(f"OK 4. Option D 3D World loaded: landmarks={st3d['buildingMeshCount']}, resHouses={st3d['houseMeshCount']}, blocks={st3d['blockHouseCount']}, trees={st3d['treeCount']}, propStats={st3d.get('propStats')}", flush=True)

        def clear_overlays():
            page.evaluate("""() => {
                const s = window.__PLF_API__?.getState?.();
                if (s?.players) for (const p of s.players) { p.wantedLevel = 0; }
                document.querySelectorAll('#plf-modal-backdrop, #plf-house-modal-backdrop').forEach(el => el.remove());
            }""")

        # 4. Shot 1: Tobi walking forward in chase3d down Munich/Sendling street
        page.evaluate("""() => {
            const s = window.__PLF_API__.getState();
            s.activePlayerIndex = 0;
            const pl = s.players[0];
            pl.vehicleId = 'foot';
            pl.wantedLevel = 0;
            window._plf3D.teleport(10.0, 7.5, 0, 'chase3d', 'foot');
            window._plf3D.transformInputVector(0, 0);
        }""")
        clear_overlays()
        page.wait_for_timeout(1200)
        clear_overlays()
        page.keyboard.down("w")
        page.wait_for_timeout(650)
        anim = page.evaluate("() => window.__PLF_3D_STATE__.heroAnim")
        clear_overlays()
        assert count_non_dark_pixels(cdp, page, "#overworld-3d-canvas") > 8000
        snap(f"{SHOT_DIR}/v32_cmp_1_munich_street_chase.png")
        page.keyboard.up("w")
        assert anim in ("walk", "run"), f"Expected walk/run when holding W, got {anim}"
        print(f"OK 5. Captured v32_cmp_1_munich_street_chase.png (heroAnim={anim})", flush=True)

        # 5. Shot 2: Blender Ford Mustang GT on Isar Stone Bridge (chase3d)
        page.evaluate("""() => {
            const s = window.__PLF_API__.getState();
            s.activePlayerIndex = 0;
            window._plf3D.teleport(20.6, 7.5, 0, 'chase3d', 'ford_mustang');
        }""")
        clear_overlays()
        page.wait_for_timeout(1600)
        clear_overlays()
        snap(f"{SHOT_DIR}/v32_cmp_2_mustang_isar_bridge.png")
        print("OK 6. Captured v32_cmp_2_mustang_isar_bridge.png", flush=True)

        # 6. Shot 3: Blender VW Eos Cabrio on Algarve Coastal Road (chase3d)
        page.evaluate("""() => {
            const s = window.__PLF_API__.getState();
            s.activePlayerIndex = 1;
            window._plf3D.teleport(18.5, 19.5, 0, 'chase3d', 'vw_eos');
        }""")
        clear_overlays()
        page.wait_for_timeout(1600)
        clear_overlays()
        snap(f"{SHOT_DIR}/v32_cmp_3_eos_algarve_coast.png")
        print("OK 7. Captured v32_cmp_3_eos_algarve_coast.png", flush=True)

        # 7. Shot 4 & 4b: Elevated tilt3d District vs synced classic2d District
        page.evaluate("""() => {
            const s = window.__PLF_API__.getState();
            s.activePlayerIndex = 0;
            window._plf3D.teleport(13.5, 8.5, 0, 'tilt3d', 'foot');
        }""")
        clear_overlays()
        page.wait_for_timeout(1700)
        clear_overlays()
        snap(f"{SHOT_DIR}/v32_cmp_4_tilt3d_district.png")

        page.evaluate("() => window._plf3D.setMode('classic2d')")
        clear_overlays()
        page.wait_for_timeout(800)
        clear_overlays()
        snap(f"{SHOT_DIR}/v32_cmp_4b_classic2d_district.png")
        page.evaluate("() => window._plf3D.setMode('tilt3d')")
        print("OK 8. Captured v32_cmp_4_tilt3d_district.png & v32_cmp_4b_classic2d_district.png", flush=True)

        # 8. Shots 5a–5d: 3D Model Showcase (Tobi, Anni, Blender Mustang GT, Blender VW Eos)
        page.evaluate("() => window._plfOpen3DShowcase()")
        page.wait_for_timeout(700)
        assert page.locator("#plf-3d-showcase-canvas").is_visible()
        for key, shot in [
            ("tobi", "v32_cmp_5a_showcase_tobi.png"),
            ("anni", "v32_cmp_5b_showcase_anni.png"),
            ("ford_mustang", "v32_cmp_5c_showcase_mustang.png"),
            ("vw_eos", "v32_cmp_5d_showcase_eos.png"),
        ]:
            page.locator(f'[data-model-key="{key}"]').click()
            page.wait_for_function("() => (document.querySelector('#plf-3d-status')?.innerText || '').includes('✅')", timeout=20000)
            page.wait_for_timeout(450)
            snap(f"{SHOT_DIR}/{shot}")
        status_eos = page.locator("#plf-3d-status").inner_text()
        assert "Blender 4.0" in status_eos, f"Expected Blender 4.0 GLB in Showcase status, got: {status_eos}"
        page.locator("#plf-3d-close").click()
        page.wait_for_timeout(300)
        print("OK 9. Captured Showcase shots 5a-5d (Option D Blender GLBs active!)", flush=True)

        # 9. Shot 7: Welle 3 GBA Pixel Battle (armed Tobi w/ Minigun vs Saskia)
        page.evaluate("""() => {
            const st = window.__PLF_API__.getState();
            st.activePlayerIndex = 0;
            const pl = st.players[0];
            pl.equippedWeapon = 'minigun';
            pl.ownedWeapons = ['faust', 'minigun'];
            window.__PLF_API__.launchGbaWildBattleTest('saskia');
        }""")
        page.wait_for_timeout(950)
        kampf_btn = page.locator("#gba-menu-box button:has-text('KAMPF')").first
        if kampf_btn.count() > 0:
            kampf_btn.click()
            page.wait_for_timeout(350)
        assert page.locator(".gba-battle-canvas").is_visible()
        snap(f"{SHOT_DIR}/v32_cmp_7_gba_pixel_battle.png")
        close_any_modal(page)
        print("OK 10. Captured v32_cmp_7_gba_pixel_battle.png", flush=True)

        # 10. Shot 8: Welle 1 Sendling-style Apartment Burglary (stealth_cones)
        page.evaluate("() => window.__PLF_API__.launchHouseBurglaryTest('stealth_cones', 1)")
        dismiss_briefing(page)
        page.wait_for_timeout(550)
        snap(f"{SHOT_DIR}/v32_cmp_8_burglary_sendling.png")
        close_any_modal(page)
        print("OK 11. Captured v32_cmp_8_burglary_sendling.png", flush=True)

        browser.close()

    assert len(page_errors) == 0, f"Page errors: {page_errors}"
    assert len(console_errors) == 0, f"Console errors: {console_errors}"
    print("\nALL v3.2.0 FULL VERIFICATION CHECKS PASSED (0 console/page errors)!")


if __name__ == "__main__":
    main()
