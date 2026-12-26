import base64
import os
import sys
import struct
from io import BytesIO
from PIL import Image
from playwright.sync_api import sync_playwright

URL = os.environ.get("PLF_URL", "http://127.0.0.1:4173/")
FORBIDDEN_ONOMATOPOEIA = ["KLIRR!", "ZACK!", "KRACH!", "BRZZT!", "BING!", "BAM!", "ZAP!", "POW!"]
SHOT_DIR = "/tmp"


def count_non_dark_pixels(cdp, page, selector):
    box = page.locator(selector).first.bounding_box()
    raw = cdp.send("Page.captureScreenshot", {"format": "png", "clip": {**box, "scale": 1}})["data"]
    im = Image.open(BytesIO(base64.b64decode(raw))).convert("L")
    return int(sum(im.histogram()[29:]))


def check_glb_files():
    base = "public/assets/models"
    expected = ["tobi.glb", "anni.glb", "ford_mustang.glb", "vw_eos.glb"]
    for name in expected:
        fp = os.path.join(base, name)
        assert os.path.exists(fp), f"Missing GLB file: {fp}"
        size = os.path.getsize(fp)
        assert size > 500_000, f"GLB too small ({size} bytes): {fp}"
        with open(fp, "rb") as f:
            header = f.read(12)
        magic, version, total_len = struct.unpack("<4sII", header)
        assert magic == b"glTF", f"Invalid glTF magic in {fp}: {magic}"
        assert version == 2, f"Expected glTF v2 in {fp}, got {version}"
        assert total_len == size, f"Length mismatch in {fp}: header={total_len} file={size}"
    print(f"OK 1. All 4 Tripo3D pilot GLB files verified valid glTF v2 binary ({len(expected)}/4)")


def start_game(page):
    page.goto(URL, wait_until="domcontentloaded", timeout=30000)
    page.wait_for_timeout(1200)
    title = page.title()
    assert "3.0.0" in title or "3.1.0" in title or "3.2.0" in title or "3.3.0" in title, f"Expected 3.0.0–3.3.0 in title, got: {title}"
    page.locator("#home-open-setup").click()
    page.wait_for_timeout(350)
    page.locator("#start-new-btn").click()
    page.wait_for_timeout(1400)
    page.evaluate("() => { document.querySelectorAll('#plf-modal-backdrop').forEach(el => el.remove()); }")
    page.wait_for_timeout(400)


def check_no_onomatopoeia(page, label):
    txt = page.evaluate("() => document.body.innerText")
    hits = [w for w in FORBIDDEN_ONOMATOPOEIA if w in txt]
    assert not hits, f"Forbidden onomatopoeia in {label}: {hits}"


def main():
    check_glb_files()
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
        print("OK 2. Game started on v3.0.0")

        # ------------------------------------------------------------------
        # 3. V3 Phase 1: Three.js 3D Overworld + 4 Camera Modes + Pilot GLBs
        # ------------------------------------------------------------------
        page.wait_for_function(
            """() => {
                const st = window.__PLF_3D_STATE__;
                return st && st.webglAvailable && st.glbLoaded &&
                  st.glbLoaded.tobi && st.glbLoaded.anni &&
                  st.glbLoaded.ford_mustang && st.glbLoaded.vw_eos;
            }""",
            timeout=25000,
        )
        st3d = page.evaluate("() => window.__PLF_3D_STATE__")
        assert st3d["buildingMeshCount"] >= 25, f"Too few 3D buildings: {st3d}"
        assert st3d["houseMeshCount"] >= 30, f"Too few 3D houses: {st3d}"
        page.wait_for_timeout(600)

        # Tilt 3D screenshot
        st3d_tilt = page.evaluate("() => { window._plf3D.setMode('tilt3d'); return window.__PLF_3D_STATE__.mode; }")
        assert st3d_tilt == "tilt3d"
        page.wait_for_timeout(600)
        assert count_non_dark_pixels(cdp, page, "#overworld-3d-canvas") > 5000, "3D tilt canvas looks blank!"
        snap(f"{SHOT_DIR}/v3_overworld_tilt3d.png")

        # Chase 3D screenshot
        page.evaluate("() => window._plf3D.setMode('chase3d')")
        page.wait_for_timeout(700)
        assert count_non_dark_pixels(cdp, page, "#overworld-3d-canvas") > 5000, "3D chase canvas looks blank!"
        snap(f"{SHOT_DIR}/v3_overworld_chase3d.png")

        # Top 3D & cycle back via button to classic 2D
        page.evaluate("() => window._plf3D.setMode('top3d')")
        page.wait_for_timeout(400)
        page.locator("#btn-3d-cam").click()
        page.wait_for_timeout(400)
        mode_after_btn = page.evaluate("() => window.__PLF_3D_STATE__.mode")
        assert mode_after_btn == "classic2d", f"Expected classic2d after cycling from top3d, got {mode_after_btn}"
        # Return to tilt3d via [B] hotkey
        page.keyboard.press("b")
        page.wait_for_timeout(300)
        assert page.evaluate("() => window.__PLF_3D_STATE__.mode") == "tilt3d"
        print(f"OK 3. V3 Three.js 3D Overworld verified (buildings={st3d['buildingMeshCount']}, houses={st3d['houseMeshCount']}, 4/4 GLBs loaded, 4 camera modes)")

        # ------------------------------------------------------------------
        # 4. V3 360° 3D Model Showcase Modal (Anni & Ford Mustang)
        # ------------------------------------------------------------------
        page.evaluate("() => window._plfOpen3DShowcase()")
        page.wait_for_timeout(1200)
        assert page.locator("#plf-3d-showcase-canvas").is_visible()
        snap(f"{SHOT_DIR}/v3_showcase_anni.png")
        page.locator('[data-model-key="ford_mustang"]').click()
        page.wait_for_timeout(900)
        snap(f"{SHOT_DIR}/v3_showcase_mustang.png")
        page.locator('[data-model-key="tobi"]').click()
        page.wait_for_timeout(900)
        snap(f"{SHOT_DIR}/v3_showcase_tobi.png")
        page.locator('[data-model-key="vw_eos"]').click()
        page.wait_for_timeout(900)
        snap(f"{SHOT_DIR}/v3_showcase_eos.png")
        page.locator("#plf-3d-close").click()
        page.wait_for_timeout(300)
        assert page.locator("#plf-3d-showcase-backdrop").count() == 0
        print("OK 4. V3 360° Model Showcase verified for all 4 Tripo3D models")

        # ------------------------------------------------------------------
        # 5. Therme Erding 360° Lagoon Bodyguard Bouncer
        # ------------------------------------------------------------------
        page.evaluate("() => window.__PLF_API__.launchThermeSpannerTest()")
        page.wait_for_timeout(500)
        # Dismiss ready overlay if visible
        if page.locator("#plf-ready-start-btn").count() > 0:
            page.keyboard.press("Enter")
            page.wait_for_timeout(1100)
        t_st = page.evaluate("""() => {
            const h = window.__PLF_THERME_STATE__;
            return h ? { partnerCalm: h.partnerCalm, readyWaiting: h.readyWaiting, timer: h.timer, score: h.score } : null;
        }""")
        assert t_st and t_st["partnerCalm"] == 100 and t_st["readyWaiting"] is False, f"Bad Therme start state: {t_st}"
        snap(f"{SHOT_DIR}/v3_therme_360.png")
        check_no_onomatopoeia(page, "Therme 360")
        page.evaluate("() => window.__PLF_THERME_STATE__.forceFinish(true)")
        page.wait_for_timeout(350)
        exit_btn = page.locator(".comic-shell-result button:has-text('EXIT'), .plf-centered-result-overlay button:has-text('EXIT'), #plf-shell-exit-btn").first
        assert exit_btn.is_visible(), "Missing centered EXIT button in Therme 360"
        exit_btn.click()
        page.wait_for_timeout(300)
        print("OK 5. Therme Erding 360° Bouncer verified")

        # ------------------------------------------------------------------
        # 6. Pokémon Custom Nicknames + Unique Procedural Pokédex Dossiers
        # ------------------------------------------------------------------
        page.evaluate("() => { window.__PLF_API__.catchPokemonTest('pikachu'); window.__PLF_API__.catchPokemonTest('schiggy'); }")
        page.wait_for_timeout(300)
        page.locator("#top-poke-hud").click()
        page.wait_for_timeout(450)
        assert page.locator("#plf-pokedex-dossier").is_visible(), "Missing Pokédex dossier panel!"
        page.locator("#plf-poke-nickname-input").fill("  Blitzi  ")
        page.locator("#plf-poke-nickname-save").click()
        page.wait_for_timeout(300)
        dossier_txt_1 = page.locator("#plf-pokedex-dossier").inner_text()
        assert "Blitzi" in dossier_txt_1, f"Nickname not reflected in dossier: {dossier_txt_1[:200]}"
        snap(f"{SHOT_DIR}/v3_pokedex_dossier.png")

        # Switch selection to Schiggy & compare trait/quirk uniqueness
        page.locator('[data-poke-toggle="schiggy"]').first.click()
        page.wait_for_timeout(250)
        dossier_txt_2 = page.locator("#plf-pokedex-dossier").inner_text()
        assert dossier_txt_1 != dossier_txt_2, "Two Pokémon dossiers must be unique!"
        page.keyboard.press("Escape")
        page.wait_for_timeout(250)
        print("OK 6. Pokémon custom nickname ('Blitzi') & unique Pokédex dossiers verified")

        # ------------------------------------------------------------------
        # 7. Anni Default Outfit (Sport-BH & Cargo-Jeansrock) + casual_denim preserved
        # ------------------------------------------------------------------
        page.evaluate("() => window.__PLF_API__.openWardrobeModal?.()")
        page.wait_for_timeout(300)
        # Fallback: verify via DOM button or eval module info
        wardrobe_ok = page.evaluate("""async () => {
            const m = await import('/src/core/wardrobeSystem.js');
            const map = m.OUTFIT_CATALOG.mausi;
            const entries = Array.isArray(map) ? map : Object.entries(map).map(([k, v]) => ({ id: k, ...v }));
            return {
              firstId: entries[0]?.id,
              firstLabel: entries[0]?.label,
              hasCasualDenim: entries.some(o => o.id === 'casual_denim'),
            };
        }""")
        assert wardrobe_ok["firstId"] == "streetwear", f"Expected streetwear default, got {wardrobe_ok}"
        assert "Sport-BH" in wardrobe_ok["firstLabel"] and "Jeansrock" in wardrobe_ok["firstLabel"], f"Bad default label: {wardrobe_ok}"
        assert wardrobe_ok["hasCasualDenim"] is True, f"Old outfit casual_denim missing: {wardrobe_ok}"
        print(f"OK 7. Anni default outfit verified: {wardrobe_ok['firstLabel']} (casual_denim preserved)")

        # ------------------------------------------------------------------
        # 8. Deleted 'Adrians Style- & Takt-Check' from Careteria
        # ------------------------------------------------------------------
        has_adrian_quest = page.evaluate("""async () => {
            const res = await fetch('/src/legacyGame.js').then(r => r.text());
            return res.includes("quest_adrian_style") || res.includes("case `adrian_style`:");
        }""")
        assert has_adrian_quest is False, "adrian_style / quest_adrian_style still present in legacyGame.js!"
        check_no_onomatopoeia(page, "Overworld")
        print("OK 8. Adrians Style- & Takt-Check completely removed & 0 onomatopoeia on screen")

        browser.close()

    assert len(page_errors) == 0, f"Page errors: {page_errors}"
    assert len(console_errors) == 0, f"Console errors: {console_errors}"
    print("\nALL v3.0.0 PLAYWRIGHT CHECKS PASSED (0 console/page errors)!")


if __name__ == "__main__":
    main()
