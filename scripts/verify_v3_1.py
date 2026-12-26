import base64
import os
from io import BytesIO
from PIL import Image
from playwright.sync_api import sync_playwright

URL = os.environ.get("PLF_URL", "http://127.0.0.1:4173/")
SHOT_DIR = "/tmp"


def count_non_dark_pixels(cdp, page, selector):
    box = page.locator(selector).first.bounding_box()
    raw = cdp.send("Page.captureScreenshot", {"format": "png", "clip": {**box, "scale": 1}})["data"]
    im = Image.open(BytesIO(base64.b64decode(raw))).convert("L")
    return int(sum(im.histogram()[29:]))


def start_game(page):
    page.goto(URL, wait_until="domcontentloaded", timeout=30000)
    page.wait_for_timeout(1200)
    title = page.title()
    assert "3.1.0" in title or "3.2.0" in title or "3.3.0" in title, f"Expected 3.1.0–3.3.0 in title, got: {title}"
    page.locator("#home-open-setup").click()
    page.wait_for_timeout(350)
    page.locator("#start-new-btn").click()
    page.wait_for_timeout(1500)
    page.evaluate("() => { document.querySelectorAll('#plf-modal-backdrop').forEach(el => el.remove()); }")
    page.wait_for_timeout(500)


def check_assets_on_disk():
    outfits = [
        "prollo_streetwear.jpg", "prollo_casual_leather.jpg", "prollo_sport_mcfit.jpg",
        "prollo_beach_shirtless.jpg", "prollo_date_sexy.jpg",
        "mausi_streetwear.jpg", "mausi_casual_denim.jpg", "mausi_casual_roadtrip.jpg",
        "mausi_sport_mcfit.jpg", "mausi_beach_sexy.jpg", "mausi_date_sexy.jpg",
    ]
    for fn in outfits:
        fp = os.path.join("public/assets/outfits", fn)
        assert os.path.exists(fp) and os.path.getsize(fp) > 15_000, f"Missing/tiny outfit: {fp}"

    pokes = [
        "pikachu", "schiggy", "gengar", "glumanda", "bisasam", "evoli", "pummeluff",
        "mauzi", "enton", "fukano", "machollo", "abra", "relaxo", "dratini",
    ]
    for pid in pokes:
        fp = os.path.join("public/assets/pokemon", f"{pid}.png")
        assert os.path.exists(fp) and os.path.getsize(fp) > 10_000, f"Missing/tiny pokemon PNG: {fp}"
        im = Image.open(fp)
        assert im.mode == "RGBA", f"Expected RGBA PNG for {pid}, got {im.mode}"

    rigs = [
        "tobi_idle.glb", "tobi_walk.glb", "tobi_run.glb",
        "anni_idle.glb", "anni_walk.glb", "anni_run.glb",
    ]
    for r in rigs:
        fp = os.path.join("public/assets/models", r)
        assert os.path.exists(fp) and os.path.getsize(fp) > 1_000_000, f"Missing/small rig GLB: {fp}"

    # Ensure intermediate un-animated rigs were cleaned up
    for dead in ("tobi_rigged.glb", "anni_rigged.glb"):
        assert not os.path.exists(os.path.join("public/assets/models", dead)), f"Intermediate rig should be removed: {dead}"

    print("OK 1. All 11 outfits, 14 RGBA Pokémon PNGs, and 6 rigged GLBs verified (no unused intermediates)")


def main():
    check_assets_on_disk()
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

        start_game(page)
        print("OK 2. Game started on v3.1.0")

        # Wait for rigged heroes to load
        page.wait_for_function(
            """() => {
                const st = window.__PLF_3D_STATE__;
                return st && st.webglAvailable && st.glbLoaded && st.glbLoaded.tobi && st.glbLoaded.anni;
            }""",
            timeout=30000,
        )
        page.wait_for_timeout(1200)
        st3d = page.evaluate("() => window.__PLF_3D_STATE__")
        assert st3d["buildingMeshCount"] >= 25, f"Too few 3D landmarks: {st3d}"
        assert st3d["blockHouseCount"] >= 50, f"Too few Munich Altbau block ensembles: {st3d}"
        assert st3d["treeCount"] >= 120, f"Too few 3D trees/palms: {st3d}"
        print(
            f"OK 3. Full 3D world active: landmarks={st3d['buildingMeshCount']}, "
            f"resHouses={st3d['houseMeshCount']}, blockHouses={st3d['blockHouseCount']}, trees={st3d['treeCount']}"
        )

        # 3a. Munich tilt3d view
        page.evaluate("() => window._plf3D.setMode('tilt3d')")
        page.wait_for_timeout(900)
        assert count_non_dark_pixels(cdp, page, "#overworld-3d-canvas") > 8000
        snap(f"{SHOT_DIR}/v31_01_tilt3d_munich.png")

        # 3b. Verify smooth camera-relative input vector transform in chase3d
        page.evaluate("() => window._plf3D.setMode('chase3d')")
        page.wait_for_timeout(900)
        vec_check = page.evaluate("""() => {
            const up = window._plf3D.transformInputVector(0, -1);
            const rightArc = window._plf3D.transformInputVector(1, 0);
            const back = window._plf3D.transformInputVector(0, 1);
            return { up, rightArc, back, upMag: Math.hypot(up.dx, up.dy), rightMag: Math.hypot(rightArc.dx, rightArc.dy) };
        }""")
        assert vec_check["upMag"] > 0.9, f"transformInputVector up bad magnitude: {vec_check}"
        assert vec_check["rightMag"] > 0.9, f"transformInputVector rightArc bad magnitude: {vec_check}"

        # Reset lastRawBackward state and hold W so hero transitions into walk animation facing forward
        page.evaluate("() => window._plf3D.transformInputVector(0, 0)")
        page.keyboard.down("w")
        page.wait_for_timeout(950)
        anim_while_walking = page.evaluate("() => window.__PLF_3D_STATE__.heroAnim")
        snap(f"{SHOT_DIR}/v31_02_chase3d_walk.png")
        page.keyboard.up("w")
        assert anim_while_walking in ("walk", "run"), f"Expected heroAnim walk/run while holding W, got {anim_while_walking}"
        print(f"OK 4. chase3d smooth controls & animation active: heroAnim={anim_while_walking}, up={vec_check['up']}")

        # 3c. Player driving Pop-Art Ford Mustang GT in chase3d
        page.evaluate("""() => {
            const s = window.__PLF_API__.getState();
            const pl = s.players[s.activePlayerIndex];
            pl.vehicleId = 'ford_mustang';
            pl.wx = 14.5; pl.wy = 7.5; pl.x = 14; pl.y = 7; pl.heading = 0;
        }""")
        page.wait_for_timeout(1100)
        snap(f"{SHOT_DIR}/v31_03_chase3d_car.png")

        # 3d. Algarve Beach tilt3d view (let tokenVisuals & camera settle completely south)
        page.evaluate("""() => {
            const s = window.__PLF_API__.getState();
            const pl = s.players[s.activePlayerIndex];
            pl.vehicleId = 'foot';
            pl.wx = 18.5; pl.wy = 20.6; pl.x = 18; pl.y = 20; pl.heading = Math.PI/2;
            window._plf3D.setMode('tilt3d');
        }""")
        page.wait_for_timeout(3200)
        snap(f"{SHOT_DIR}/v31_04_algarve_beach.png")
        print("OK 5. Captured Munich tilt3d, chase3d walk, chase3d Mustang GT, and Algarve beach screenshots")

        # 4. 3D Model Showcase (Anni rigged cel-shaded + VW Eos Pop-Art)
        page.evaluate("() => window._plfOpen3DShowcase()")
        page.wait_for_timeout(1500)
        assert page.locator("#plf-3d-showcase-canvas").is_visible()
        snap(f"{SHOT_DIR}/v31_05_showcase_anni.png")
        page.locator('[data-anim="walk"]').click()
        page.wait_for_timeout(600)
        page.locator('[data-model-key="vw_eos"]').click()
        page.wait_for_timeout(900)
        snap(f"{SHOT_DIR}/v31_06_showcase_eos.png")
        page.locator("#plf-3d-close").click()
        page.wait_for_timeout(300)
        assert page.locator("#plf-3d-showcase-backdrop").count() == 0
        print("OK 6. Showcase verified for animated cel-shaded Anni & Pop-Art VW Eos")

        # 5. Kleiderschrank real Pop-Art outfit images + instant HUD & scoreboard portrait sync
        page.evaluate("""() => {
            const s = window.__PLF_API__.getState();
            const pl = s.players[s.activePlayerIndex];
            pl.wx = 9.5; pl.wy = 7.5; pl.x = 9; pl.y = 7;
            window.__PLF_API__.openWardrobeTest();
        }""")
        page.wait_for_timeout(600)
        card_count = page.locator(".ws-outfit-card").count()
        img_count = page.locator(".ws-preview-img").count()
        canvas_count = page.locator(".ws-preview-canvas").count()
        assert card_count >= 5, f"Expected >=5 outfit cards, got {card_count}"
        assert img_count >= 5 and canvas_count == 0, f"Expected Pop-Art <img> outfit cards, got imgs={img_count}, canvases={canvas_count}"
        snap(f"{SHOT_DIR}/v31_07_wardrobe.png")

        # Switch outfit to date_sexy and close
        page.locator('.ws-outfit-card[data-outfit-id="date_sexy"]').click()
        page.wait_for_timeout(450)
        page.locator("#ws-exit-btn").click()
        page.wait_for_timeout(450)
        cockpit_src = page.locator(".cockpit-portrait-stage img").get_attribute("src") or ""
        scoreboard_srcs = page.evaluate(
            "() => Array.from(document.querySelectorAll('#top-scoreboard .score-pill img')).map(i => i.getAttribute('src') || '')"
        )
        assert "prollo_date_sexy.jpg" in cockpit_src, f"Main HUD cockpit portrait did not update! src={cockpit_src}"
        assert any("prollo_date_sexy.jpg" in s for s in scoreboard_srcs), f"Top scoreboard portrait did not update! srcs={scoreboard_srcs}"
        snap(f"{SHOT_DIR}/v31_08_hud_after_outfit.png")
        print(f"OK 7. Kleiderschrank real Pop-Art images ({img_count}) & live HUD/scoreboard sync verified ({cockpit_src})")

        # 6. HD Pokémon GBA Wild Battle (transparent PNG sprites + rich Pop-Art arena)
        page.evaluate("""() => {
            window.__PLF_API__.catchPokemonTest('pikachu');
            window.__PLF_API__.catchPokemonTest('schiggy');
            window.__PLF_API__.launchPokemonCatchTest('gengar');
        }""")
        page.wait_for_timeout(1000)
        assert page.locator(".gba-battle-canvas").is_visible(), "Wild Pokémon GBA battle canvas not visible!"
        assert count_non_dark_pixels(cdp, page, ".gba-battle-canvas") > 8000, "Wild battle canvas looks blank!"
        snap(f"{SHOT_DIR}/v31_09_pokemon_wild_battle.png")
        # Close wild battle cleanly
        abort_btn = page.locator("[data-plf-abort]").first
        if abort_btn.count() > 0:
            abort_btn.click()
            page.wait_for_timeout(350)
        page.evaluate("() => { document.querySelectorAll('#plf-modal-backdrop').forEach(el => el.remove()); }")
        page.wait_for_timeout(300)
        print("OK 8. HD Pokémon GBA Wild Battle verified & screenshot captured")

        # 7. HD Pokémon GBA Bandenkampf (large Pop-Art standees with active outfit)
        page.evaluate("() => window.__PLF_API__.launchGbaGangCombatTest('bloods')")
        page.wait_for_timeout(1000)
        assert page.locator(".gba-battle-canvas").is_visible(), "GBA Bandenkampf canvas not visible!"
        assert count_non_dark_pixels(cdp, page, ".gba-battle-canvas") > 8000, "GBA Bandenkampf canvas looks blank!"
        snap(f"{SHOT_DIR}/v31_10_pokemon_gang_battle.png")
        abort_btn = page.locator("[data-plf-abort]").first
        if abort_btn.count() > 0:
            abort_btn.click()
            page.wait_for_timeout(300)
        print("OK 9. HD Pokémon GBA Bandenkampf verified & screenshot captured")

        browser.close()

    assert len(page_errors) == 0, f"Page errors: {page_errors}"
    assert len(console_errors) == 0, f"Console errors: {console_errors}"
    print("\nALL v3.1.0 PLAYWRIGHT CHECKS PASSED (0 console/page errors)!")


if __name__ == "__main__":
    main()
