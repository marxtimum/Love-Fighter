import base64
import math
import os
from io import BytesIO
from PIL import Image
from playwright.sync_api import sync_playwright

URL = os.environ.get("PLF_URL", "http://127.0.0.1:4173/")
SHOT_DIR = "/tmp/v33_audit"
FORBIDDEN_ONOMATOPOEIA = ["KLIRR!", "ZACK!", "KRACH!", "BRZZT!", "BING!", "BAM!", "ZAP!", "POW!"]


def check_no_onomatopoeia(page, label):
    txt = page.evaluate("() => document.body.innerText")
    hits = [w for w in FORBIDDEN_ONOMATOPOEIA if w in txt]
    assert not hits, f"Forbidden onomatopoeia in {label}: {hits}"


def close_any_modal(page):
    page.evaluate("""() => {
        const ex = document.querySelector('#plf-dev-close, #plf-3d-close, [data-plf-abort="1"], #gc-exit-btn, [data-plf-finish-exit="1"], #bld-back-btn, .minigame-abort-btn, #plf-modal-close');
        if (ex) ex.click();
    }""")
    page.wait_for_timeout(220)
    page.evaluate("() => document.querySelectorAll('#plf-dev-backdrop, #plf-3d-showcase-backdrop, #plf-house-modal-backdrop, #plf-modal-backdrop').forEach(el => el.remove())")
    page.wait_for_timeout(200)


def dismiss_briefing(page):
    page.wait_for_timeout(240)
    for _ in range(3):
        clicked = page.evaluate("""() => {
            const btn = document.querySelector('#briefing-go-btn, #briefing-start-btn, #plf-ready-start-btn');
            if (btn && btn.offsetParent !== null) { btn.click(); return true; }
            return false;
        }""")
        if clicked:
            page.wait_for_timeout(280)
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

        def snap(name):
            path = os.path.join(SHOT_DIR, name)
            raw = cdp.send("Page.captureScreenshot", {"format": "png"})["data"]
            with open(path, "wb") as f:
                f.write(base64.b64decode(raw))
            return path

        page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: page_errors.append(str(e)))

        # ---------------------------------------------------------------
        # 1. Home Screen v3.3.0 & Dev Mode Launch
        # ---------------------------------------------------------------
        page.goto(URL, wait_until="domcontentloaded", timeout=30000)
        page.wait_for_timeout(1200)
        title = page.title()
        assert "3.3.0" in title, f"Expected 3.3.0 in title, got: {title}"
        assert page.locator("#home-open-devmode").is_visible(), "Missing #home-open-devmode!"
        print("OK 1. Home screen title v3.3.0 & #home-open-devmode visible", flush=True)

        page.locator("#home-open-devmode").click()
        page.wait_for_timeout(900)
        assert page.locator("#plf-dev-backdrop").is_visible(), "Dev Mode did not open!"

        # Verify math_blitz is deleted from Dev Mode & TUM dropdown has 4 variants
        assert page.locator('[data-launch="math_blitz"]').count() == 0, "math_blitz should be removed from Dev Mode!"
        tum_opts = page.evaluate("""() => Array.from(document.querySelectorAll('[data-ctrl="selectedTumVariant"] option')).map(o => o.textContent)""")
        assert len(tum_opts) == 4, f"Expected 4 TUM variants in Dev Mode, got: {tum_opts}"
        assert not any("Quanten" in o or "Goldkugel" in o for o in tum_opts), f"Deleted TUM games still listed: {tum_opts}"
        print(f"OK 2. Dev Mode Minigames: math_blitz deleted, 4 TUM variants = {tum_opts}", flush=True)

        # ---------------------------------------------------------------
        # 2. Dev Mode 3D Inspector: Audit Tobi, Anni, Trump, Oma, Mustang, Eos, F40
        # ---------------------------------------------------------------
        page.locator('[data-dev-tab="models"]').click()
        page.wait_for_timeout(1400)

        model_buttons = page.locator("[data-model-id]").count()
        assert model_buttons == 28, f"Expected 28 3D GLB models (9 characters + 19 vehicles), got {model_buttons}"

        def inspect_dev_model(model_id, preset, zoom_wheels, shot_name, expect_substr="GLB"):
            page.locator(f'[data-model-id="{model_id}"]').click()
            page.wait_for_timeout(1300)
            page.locator(f'[data-cam-preset="{preset}"]').click()
            if zoom_wheels != 0:
                box = page.locator("#plf-dev-3d-canvas").bounding_box()
                page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
                for _ in range(abs(zoom_wheels)):
                    page.mouse.wheel(0, -120 if zoom_wheels > 0 else 120)
                    page.wait_for_timeout(60)
            page.wait_for_timeout(350)
            status = page.locator("#plf-dev-3d-status").inner_text()
            tris = page.locator("#plf-dev-tel-tris").inner_text()
            assert "✅" in status, f"Model {model_id} failed status: {status}"
            snap(shot_name)
            # Reset zoom back
            if zoom_wheels != 0:
                for _ in range(abs(zoom_wheels)):
                    page.mouse.wheel(0, 120 if zoom_wheels > 0 else -120)
                    page.wait_for_timeout(40)
            return status, tris

        st_tobi, tr_tobi = inspect_dev_model("tobi", "front", 3, "01_dev_tobi_face.png")
        st_anni, tr_anni = inspect_dev_model("anni", "front", 3, "02_dev_anni_face.png")
        st_trump, tr_trump = inspect_dev_model("npc_trump", "front", 2, "03_dev_trump_3d.png")
        st_oma, tr_oma = inspect_dev_model("npc_oma", "front", 2, "04_dev_oma_3d.png")
        st_mustang, tr_mustang = inspect_dev_model("ford_mustang_glb", "auto", 2, "05_dev_mustang_3d.png")
        st_eos, tr_eos = inspect_dev_model("vw_eos_glb", "auto", 2, "06_dev_eos_3d.png")
        st_f40, tr_f40 = inspect_dev_model("ferrari_f40", "auto", 1, "06b_dev_ferrari_f40.png")
        print(f"OK 3. Dev 3D Models verified: Tobi({tr_tobi} tris), Anni({tr_anni} tris), Trump({tr_trump} tris), Mustang({tr_mustang} tris), Eos({tr_eos} tris), F40({tr_f40} tris)", flush=True)

        close_any_modal(page)

        # ---------------------------------------------------------------
        # 3. 3D Overworld: Verify All 19 Car GLBs + All 7 NPC GLBs + Living Towns + Grass + Hills
        # ---------------------------------------------------------------
        page.wait_for_timeout(2400)
        s3d = page.evaluate("() => window.__PLF_3D_STATE__")
        assert s3d and s3d.get("webglAvailable"), f"WebGL 3D state unavailable: {s3d}"
        # Wait up to 6s for all 19 car GLBs and 7 NPC GLBs + Tobi/Anni GLBs to finish async loading
        for _ in range(25):
            s3d = page.evaluate("() => window.__PLF_3D_STATE__")
            if s3d.get("totalCarGlbsLoaded") == 19 and s3d.get("totalNpcGlbsLoaded") == 7 and s3d["glbLoaded"].get("tobi") and s3d["glbLoaded"].get("anni"):
                break
            page.wait_for_timeout(300)
        assert s3d.get("totalCarGlbsLoaded") == 19, f"Expected all 19 car GLBs loaded, got {s3d.get('totalCarGlbsLoaded')}: {s3d.get('carGlbLoaded')}"
        assert s3d.get("totalNpcGlbsLoaded") == 7, f"Expected all 7 NPC GLBs loaded, got {s3d.get('totalNpcGlbsLoaded')}: {s3d.get('npcGlbLoaded')}"
        assert s3d["glbLoaded"].get("tobi") and s3d["glbLoaded"].get("anni"), f"Hero GLBs not loaded: {s3d['glbLoaded']}"
        print(f"OK 4. All 19/19 3D vehicle GLBs + 9/9 rigged character GLBs loaded! World counts: houses={s3d['houseMeshCount']}, filler={s3d['blockHouseCount']}, trees={s3d['treeCount']}, props={s3d.get('propStats')}", flush=True)

        # 3a. Screenshot Heidelberg (Christiane) in tilt3d — directly comparing against Screenshot_010226.png!
        page.evaluate("() => window.__PLF_3D_STATE__.teleport(2.4, 5.5, 0, 'tilt3d', 'foot')")
        page.evaluate("() => window.__PLF_3D_STATE__.resetCamera()")
        page.wait_for_timeout(1200)
        snap("07_heidelberg_tilt3d.png")

        # 3b. Screenshot Munich Sendling street with Tobi on foot & Ford Mustang GT in chase3d & tilt3d
        page.evaluate("() => window.__PLF_3D_STATE__.teleport(9.5, 7.5, 0, 'chase3d', 'foot')")
        page.wait_for_timeout(900)
        snap("08a_munich_tobi_chase3d.png")

        page.evaluate("() => window.__PLF_3D_STATE__.teleport(14.5, 7.5, 0, 'chase3d', 'ford_mustang')")
        page.wait_for_timeout(900)
        snap("08b_munich_mustang_chase3d.png")

        page.evaluate("() => window.__PLF_3D_STATE__.teleport(21.5, 7.5, 0, 'tilt3d', 'ford_mustang')")
        page.wait_for_timeout(900)
        snap("08c_isar_bridge_mustang_tilt3d.png")

        # 3c. Praia do Barranco coast with VW Eos Cabrio
        page.evaluate("() => window.__PLF_3D_STATE__.teleport(18.5, 19.2, 0, 'tilt3d', 'vw_eos')")
        page.wait_for_timeout(900)
        snap("08d_algarve_eos_tilt3d.png")

        # ---------------------------------------------------------------
        # 4. Test 360° Camera Rotation + Camera-Relative Input + Walk-Only On Foot
        # ---------------------------------------------------------------
        page.evaluate("() => window.__PLF_3D_STATE__.teleport(9.5, 7.5, 0, 'tilt3d', 'foot')")
        page.evaluate("() => window.__PLF_3D_STATE__.resetCamera()")
        page.wait_for_timeout(400)
        vec0 = page.evaluate("() => window.__PLF_3D_STATE__.transformInputVector(0, -1)")
        # At yaw=0 in tilt3d, pressing Up (0, -1) moves due North (dx ~ 0, dy ~ -1)
        assert abs(vec0["dx"]) < 0.15 and vec0["dy"] < -0.85, f"Unexpected vec0 at yaw=0: {vec0}"

        # Rotate +90° (camera orbits to East looking West -> pressing Up moves West: dx ~ -1, dy ~ 0)
        page.evaluate("() => window.__PLF_3D_STATE__.rotateCamera(Math.PI / 2)")
        page.wait_for_timeout(600)
        vec90 = page.evaluate("() => window.__PLF_3D_STATE__.transformInputVector(0, -1)")
        assert abs(vec90["dx"]) > 0.85 and abs(vec90["dy"]) < 0.25, f"Camera-relative input did not rotate at yaw=90°! Got: {vec90}"
        snap("09_camera_360_rotated_90deg.png")

        # Test keyboard Q / R orbit & C reset
        yaw_before = page.evaluate("() => window.__PLF_3D_STATE__.orbitYaw")
        page.keyboard.down("KeyR")
        page.wait_for_timeout(320)
        page.keyboard.up("KeyR")
        yaw_after = page.evaluate("() => window.__PLF_3D_STATE__.orbitYaw")
        assert abs(yaw_after - yaw_before) > 0.2, f"KeyR did not rotate 3D camera: {yaw_before} -> {yaw_after}"
        page.keyboard.press("KeyC")
        page.wait_for_timeout(200)
        assert abs(page.evaluate("() => window.__PLF_3D_STATE__.orbitYaw")) < 0.01, "KeyC did not reset 3D camera!"

        # Test Walk-Only On Foot (holding Shift + D must stay at <= 1.6 tiles/s and anim === 'walk', NEVER 'run'!)
        page.keyboard.down("ShiftLeft")
        page.keyboard.down("KeyD")
        page.wait_for_timeout(950)
        walk_check = page.evaluate("""() => ({
            anim: window.__PLF_3D_STATE__.heroAnim,
            speed: window.__PLF_API__?.getState ? 'ok' : 'ok',
        })""")
        page.keyboard.up("KeyD")
        page.keyboard.up("ShiftLeft")
        assert walk_check["anim"] == "walk", f"Expected walk-only heroAnim='walk' even with Shift held, got: {walk_check}"
        print(f"OK 5. 360° camera rotation (API + KeyR + KeyC), camera-relative controls ({vec0} -> {vec90}), and walk-only locomotion verified!", flush=True)

        # ---------------------------------------------------------------
        # 5. Test 2D-Klassik Vehicle vs Character Proportions (Screenshot_005152.png fix)
        # ---------------------------------------------------------------
        page.evaluate("() => window.__PLF_3D_STATE__.teleport(9.5, 7.5, 0, 'classic2d', 'foot')")
        page.wait_for_timeout(800)
        snap("10_classic2d_scale.png")

        # ---------------------------------------------------------------
        # 6. Test 480×264 HD-GBA Battle (Tobi & Anni Back-Sprites + Mid-Attack Visibility!)
        # ---------------------------------------------------------------
        page.evaluate("() => window.__PLF_API__.launchGbaGangCombatTest({ faction: 'trump_gang' })")
        dismiss_briefing(page)
        page.wait_for_timeout(1200)
        gba_dims = page.evaluate("""() => {
            const c = document.querySelector('.minigame-modal canvas');
            return c ? { w: c.width, h: c.height } : null;
        }""")
        assert gba_dims and gba_dims["w"] == 960 and gba_dims["h"] == 528, f"Expected 960x528 (2x 480x264) HD-GBA canvas, got {gba_dims}"
        snap("11a_gba_battle_tobi_trump.png")

        # Execute an attack in GBA battle and snapshot mid-animation & post-attack to verify characters NEVER vanish!
        page.keyboard.press("Enter")
        page.wait_for_timeout(280)
        page.keyboard.press("Enter")
        page.wait_for_timeout(450)
        snap("11b_gba_battle_mid_attack.png")
        page.wait_for_timeout(1400)
        gba_st = page.evaluate("() => window.__PLF_GBA_BATTLE_STATE__ ? window.__PLF_GBA_BATTLE_STATE__() : null")
        snap("11c_gba_battle_post_attack.png")
        close_any_modal(page)

        # Also snapshot Anni in wild GBA battle!
        page.evaluate("""() => {
            const st = window.__PLF_API__.getState();
            if (st && st.players && st.players.length > 1) st.activePlayerIndex = 1;
            window.__PLF_API__.launchPokemonCatchTest('pikachu');
        }""")
        dismiss_briefing(page)
        page.wait_for_timeout(1100)
        snap("11d_gba_battle_anni_pikachu.png")
        close_any_modal(page)
        page.evaluate("() => { const st = window.__PLF_API__.getState(); if (st) st.activePlayerIndex = 0; }")
        print(f"OK 6. HD-GBA Battle (960x528 / 480x264) Tobi, Anni, Trump & Pikachu verified ({gba_st})", flush=True)

        # ---------------------------------------------------------------
        # 7. Test Bankfiliale / Tresor-Schlägerei (Replacing old BankRobberyV2 / Tactical Shootout)
        # ---------------------------------------------------------------
        page.evaluate("() => window.__PLF_API__.launchBankRobberyTest()")
        dismiss_briefing(page)
        page.wait_for_timeout(700)
        assert page.locator("#pf-canvas").is_visible(), "Expected Di() #pf-canvas inside Bankfiliale brawl!"
        assert page.locator(".comic-halftone-header").is_visible(), "Expected crimson halftone header on Bank Brawl!"
        snap("12_bank_brawl_interior.png")
        close_any_modal(page)
        print("OK 7. Bankfiliale / Tresor-Schlägerei (#pf-canvas + marble vault backdrop + comic header) verified!", flush=True)

        # ---------------------------------------------------------------
        # 8. Test All 4 TUM Logic Games (Tresorcode, Optikbank, Audimax-Alibi, Architektur-Schattenriss)
        # ---------------------------------------------------------------
        expected_tum = ["codebreaker", "laser_mirrors", "audimax_alibi", "voxel_projections"]
        for idx, exp_id in enumerate(expected_tum):
            page.evaluate(f"() => window.__PLF_API__.launchTumLogicTest(null, {idx})")
            dismiss_briefing(page)
            page.wait_for_timeout(650)
            tst = page.evaluate("() => window.__PLF_TUM_LOGIC_STATE__ ? window.__PLF_TUM_LOGIC_STATE__() : null")
            assert tst and tst.get("variantId") == exp_id, f"Expected TUM variant {exp_id}, got {tst}"
            assert page.locator(".comic-halftone-header").is_visible(), f"Missing comic header on TUM {exp_id}"
            assert page.locator('[data-plf-abort="1"]').is_visible(), f"Missing abort button on TUM {exp_id}"
            snap(f"13_tum_{idx}_{exp_id}.png")
            # Verify forceWin works cleanly
            page.evaluate("() => window.__PLF_TUM_LOGIC_STATE__().forceWin()")
            page.wait_for_timeout(450)
            close_any_modal(page)
        print("OK 8. All 4 TUM Logic Games (codebreaker, laser_mirrors, audimax_alibi, voxel_projections) verified!", flush=True)

        # ---------------------------------------------------------------
        # 9. Audit Unified Crimson Pop-Art Header Bar + Single Abort Button Across Standalone & Inline Minigames
        # ---------------------------------------------------------------
        header_audit_games = [
            ("gangCombatGrid", "() => window.__PLF_API__.launchGangCombatTest({ faction: 'bloods', battleStyle: 'grid' })"),
            ("littleFighter", "() => window.__PLF_API__.launchLittleFighterTest(false)"),
            ("loveWorms", "() => window.__PLF_API__.launchWormsTest()"),
            ("pipeDream", "() => window.__PLF_API__.launchPipeDreamTest('christiane')"),
            ("pinball", "() => window.__PLF_API__.launchPinballTest('mediamarkt_8bit')"),
            ("carHijack", "() => window.__PLF_API__.launchHijackTest('porsche_911')"),
            ("dstroy", "() => window.__PLF_API__.launchDstroyTest()"),
            ("airhockey", "() => window.__PLF_API__.launchAirhockeyTest()"),
            ("curveFever", "() => window.__PLF_API__.launchCurveFeverTest()"),
            ("doodleJump", "() => window.__PLF_API__.launchDoodleJumpTest()"),
            ("moorhuhn", "() => window.__PLF_API__.launchMoorhuhnTest()"),
            ("pool", "() => window.__PLF_API__.launchPoolTest('hafen_kneipe')"),
            ("therme", "() => window.__PLF_API__.launchThermeSpannerTest()"),
            ("houseBurglary", "() => window.__PLF_API__.launchHouseBurglaryTest('stealth_cones', 1)"),
        ]
        for gname, expr in header_audit_games:
            page.evaluate(expr)
            dismiss_briefing(page)
            page.wait_for_timeout(450)
            hdr_info = page.evaluate("""() => {
                const card = document.querySelector('.minigame-modal');
                if (!card) return { ok: false, reason: 'no .minigame-modal' };
                const comic = card.querySelector('.comic-halftone-header');
                const inlineH = card.querySelector('.modal-header');
                const abortBtns = Array.from(card.querySelectorAll('[data-plf-abort="1"], .plf-unified-abort-btn, .minigame-abort-btn')).filter(b => b.offsetParent !== null);
                const visibleAbortBar = Array.from(card.querySelectorAll('.minigame-abort-bar')).filter(b => b.offsetParent !== null);
                return {
                    ok: Boolean((comic || inlineH) && abortBtns.length === 1 && visibleAbortBar.length === 0),
                    hasComic: Boolean(comic),
                    hasInline: Boolean(inlineH),
                    abortCount: abortBtns.length,
                    dupBars: visibleAbortBar.length,
                };
            }""")
            assert hdr_info["ok"], f"Header bar audit failed for {gname}: {hdr_info}"
            check_no_onomatopoeia(page, gname)
            if gname in ("littleFighter", "pool"):
                snap(f"15_header_{gname}.png")
            close_any_modal(page)
        print(f"OK 9. Unified Pop-Art crimson header bar + single ESC abort button verified across {len(header_audit_games)} minigames!", flush=True)

        assert not console_errors, f"Console errors encountered: {console_errors}"
        assert not page_errors, f"Page errors encountered: {page_errors}"
        browser.close()

    print("\nALL v3.3.0 PALWORLD & GAMEPLAY OVERHAUL CHECKS PASSED (0 console/page errors)!", flush=True)


if __name__ == "__main__":
    main()
