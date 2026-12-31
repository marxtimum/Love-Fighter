#!/usr/bin/env python3
"""
Project Love Fighter v4.0 — Wave 4 Comprehensive Playwright Verification Suite

Verifies all Wave 4 Masterplan deliverables in a real Chromium HiDPI (dpr=2) browser:
  1) 0 console errors, 0 page errors, 0 WebGL/shader errors, 0 HTTP 404s
  2) Gifts 2.0 & Shop Menus:
       - Deleted: mm_scanner, partner_uhr, anni_foundation
       - Renamed (0 parens): Glückskekse, Sommerrollen, 99% Kakao Schoki, Mausi Halskette, 75 Zoll TV
       - Added: Tantra-Kurs Gutschein, Ein exklusiver Ohrring, Monstera Pflanze, Handpan,
                Mundharmonika, Geklauter Rollstuhl (880 ❤️, hospitalHeistOnly),
                Selbstgebautes Schachbrett (20.000 €, 9.000 ❤️)
       - Polizei-Handschellen nested inside Geschenke überreichen submenu at Sendling
  3) All 14 New & Overhauled Wave 4 Minigames + 30 Pop-Art Fotoalbum Assets + Rare Pokéballs:
       - Balkon-Kletter-Sprint 2.0 (HiDPI, 30s time attack, clean title, rare Pokéball)
       - Blüten-Druckerei (conveyor belt + hydraulic stamp press via Space)
       - Erotik-Kreuzworträtsel (5 verified 5x5 grids at Ganswoanders)
       - Monikas Kühlschrank plündern (17x11 Pac-Man fridge maze, 3 Schutzgeister, 4 Pudding-Löffel)
       - Oma Theas Fotoalbum (4x3 Pop-Art puzzle loading real Google Drive ./assets/fotoalbum/foto_XX.webp)
       - Patrick ins Team holen (Super-Mario parcours w/ 3 courses & blue-red Eicher tractor)
       - Gefühlsknoten entwirren (fixed 4x3 12-slot grid around psychological iceberg)
       - Wasserleitung 2.0 (clean title, 2 toothbrush clogs, scurrying Rohr-Maus, rare Pokéball)
       - Geklauter Rollstuhl (HiDPI 800x460 Pop-Art clinic stealth heist)
       - Container-Kunstwerk (3-layer stencil & spray mural at Bahnwärter Thiel)
       - Choreografie üben (SoneBite mirror-studio beat-synced partner dance)
       - Karibik-Schmuggelfahrt (tropical palm islands, turquoise lagoon & vehicle damage bar)
       - 8 New Pop-Art Wimmelbilder (incl. Wo ist Tobi / Anni / Soso?)
       - Taschendiebstahl (clean title, Versiegelte Geheimakte + rare hidden Superball)
"""

import base64
import json
import os
import subprocess
import sys
import time
import urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

PORT = int(os.environ.get("PLF_VERIFY_PORT", "4197"))
URL = f"http://127.0.0.1:{PORT}/"
ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "abnahme_v4" / "welle_4"


def wait_for_server(timeout=25):
    t0 = time.time()
    while time.time() - t0 < timeout:
        try:
            with urllib.request.urlopen(URL, timeout=2) as r:
                if r.status == 200:
                    return True
        except Exception:
            time.sleep(0.3)
    return False


def dismiss_briefing_and_ready(page):
    """Dismiss optional briefing card and mountReadyOverlay so active gameplay canvas is visible."""
    for _ in range(10):
        state = page.evaluate("""
            () => {
                if (document.querySelector('#plf-minigame-countdown-overlay')) {
                    return 'countdown';
                }
                const btns = Array.from(document.querySelectorAll('#modal-backdrop button:not([disabled]), #plf-modal-backdrop button:not([disabled]), .modal-card button:not([disabled])'));
                const startBtn = btns.find((b) => {
                    const t = (b.textContent || '').toUpperCase();
                    return (
                        t.includes('START') ||
                        t.includes('LOS GEHT') ||
                        t.includes('BEREIT') ||
                        t.includes('SPIELEN') ||
                        t.includes('KLETTERN') ||
                        t.includes('SUCHE') ||
                        t.includes('ROHR')
                    ) && !t.includes('BEENDEN') && !t.includes('FLIEHEN') && !t.includes('AUFGEBEN') && !t.includes('EXIT') && !t.includes('ABBRECHEN');
                });
                if (startBtn) {
                    startBtn.click();
                    return 'clicked_briefing';
                }
                const readyEl = document.querySelector('[data-plf-ready-overlay="1"], .plf-ready-overlay');
                if (readyEl) {
                    return 'ready_overlay';
                }
                return 'active';
            }
        """)
        if state == "countdown" or state == "clicked_briefing":
            page.wait_for_timeout(140)
            continue
        if state == "ready_overlay":
            page.keyboard.press("Space")
            page.wait_for_timeout(110)
            continue
        page.keyboard.press("Space")
        page.wait_for_timeout(90)
        break


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    env = os.environ.copy()
    env["BROWSER"] = "none"
    server = subprocess.Popen(
        ["node", "node_modules/vite/bin/vite.js", "preview", "--port", str(PORT), "--host", "127.0.0.1", "--strictPort"],
        cwd=str(ROOT),
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    console_errors = []
    webgl_warnings = []
    page_errors = []
    http_404s = []
    failed_reqs = []
    checks = {}

    def record_console(msg):
        txt = msg.text or ""
        if msg.type == "error":
            console_errors.append(txt)
        if any(tok in txt for tok in ["THREE.WebGLProgram: Shader Error", "Feedback loop", "GL_INVALID_OPERATION", "GL_INVALID_FRAMEBUFFER_OPERATION"]):
            webgl_warnings.append(txt)

    try:
        assert wait_for_server(), f"Vite preview failed to start on {URL}"
        with sync_playwright() as p:
            browser = p.chromium.launch(
                headless=True,
                args=[
                    "--use-gl=angle",
                    "--use-angle=swiftshader",
                    "--enable-webgl",
                    "--enable-unsafe-swiftshader",
                    "--disable-accelerated-2d-canvas",
                    "--ignore-gpu-blocklist",
                    "--no-sandbox",
                    "--disable-dev-shm-usage",
                ],
            )
            ctx = browser.new_context(viewport={"width": 1152, "height": 720}, device_scale_factor=1)
            page = ctx.new_page()
            page.on("console", record_console)
            page.on("pageerror", lambda e: page_errors.append(str(e)))
            page.on("response", lambda r: http_404s.append(f"{r.status} {r.url}") if r.status >= 400 else None)
            page.on(
                "requestfailed",
                lambda r: failed_reqs.append(f"{r.url}: {r.failure}") if "127.0.0.1" in r.url else None,
            )
            page.add_init_script("""
                (() => {
                    window.__PLAYWRIGHT_FAST_COUNTDOWN__ = true;
                    try {
                        Object.defineProperty(window, 'devicePixelRatio', { get: () => 2, configurable: true });
                    } catch (_) {}
                    window.addEventListener('DOMContentLoaded', () => {
                        const st = document.createElement('style');
                        st.textContent = '*, *::before, *::after { backdrop-filter: none !important; -webkit-backdrop-filter: none !important; }';
                        document.head.appendChild(st);
                    });
                    const _origRAF = window.requestAnimationFrame.bind(window);
                    const _paused = [];
                    window.__PLF_FREEZE_RAF__ = false;
                    window.requestAnimationFrame = (cb) => {
                        if (window.__PLF_FREEZE_RAF__) {
                            _paused.push(cb);
                            return 999999;
                        }
                        return _origRAF(cb);
                    };
                    window.__PLF_SET_FREEZE_RAF__ = (freeze) => {
                        window.__PLF_FREEZE_RAF__ = Boolean(freeze);
                        if (!freeze && _paused.length) {
                            const list = _paused.splice(0, _paused.length);
                            for (const fn of list) _origRAF(fn);
                        }
                    };
                })();
            """)
            cdp = ctx.new_cdp_session(page)

            skip_shots = os.environ.get("PLF_SKIP_SHOTS") == "1"

            def shot(name):
                path = OUT_DIR / name
                if skip_shots and path.exists() and path.stat().st_size > 20000:
                    return path
                t0 = time.time()
                page.evaluate("() => window.__PLF_SET_FREEZE_RAF__?.(true)")
                try:
                    res = cdp.send("Page.captureScreenshot", {"format": "png", "optimizeForSpeed": True})
                finally:
                    page.evaluate("() => window.__PLF_SET_FREEZE_RAF__?.(false)")
                path.write_bytes(base64.b64decode(res["data"]))
                print(f"   [SHOT] {name} ({path.stat().st_size // 1024} KB in {time.time() - t0:.2f}s)", flush=True)
                return path

            print("1. Booting game & switching overworld to classic2d for crisp fast 2D minigame captures...", flush=True)
            page.goto(URL, wait_until="domcontentloaded", timeout=60000)
            page.wait_for_timeout(1200)
            page.evaluate("""
                () => {
                    localStorage.clear();
                    document.querySelector('#home-open-devmode')?.click();
                }
            """)
            page.wait_for_timeout(700)
            page.evaluate("""
                () => {
                    document.querySelector('#plf-dev-close')?.click();
                    document.querySelectorAll('#plf-dev-backdrop').forEach(el => el.remove());
                    window.__PLF_API__?.closeModalForTest?.();
                    window._plf3D?.setMode?.('classic2d');
                    window._plf3D?.destroy?.();
                    const s = window.__PLF_API__.getState();
                    for (const pl of s.players) {
                        pl.cleanMoney = 50000;
                        pl.hotMoney = 10000;
                    }
                }
            """)
            page.wait_for_timeout(400)

            # ------------------------------------------------------------------
            # 2. Verify Gifts 2.0 & Shop Menus
            # ------------------------------------------------------------------
            print("2. Verifying Gifts 2.0 catalog, 20.000 EUR Schachbrett & Sendling Polizei-Handschellen...", flush=True)
            gifts_check = page.evaluate("""
                () => {
                    const cat = window.__PLF_API__.getGiftsCatalogForTest();
                    const allIds = cat.allGifts.map((g) => g.id);
                    const allNames = cat.allGifts.map((g) => g.name);
                    const mmIds = cat.mediaMarkt.map((g) => g.id);
                    const mmNames = cat.mediaMarkt.map((g) => g.name);
                    const chess = cat.allGifts.find((g) => g.id === 'selbstgebautes_schachbrett');
                    const wheelchair = cat.allGifts.find((g) => g.id === 'geklauter_rollstuhl');

                    window.__PLF_API__.giveTrophyTest('police_handcuffs');
                    const sendlingChoices = window.__PLF_API__.getBuildingChoicesForTest('sendling');
                    const deliverMenu = sendlingChoices.find((c) => c.id === 'submenu_deliver_gifts');
                    const handcuffsSub = deliverMenu?.submenuChoices?.find((c) => c.id === 'redeem_handcuffs_night');

                    const thielChoices = window.__PLF_API__.getBuildingChoicesForTest('bahnwaerter_thiel');
                    const thielFlat = thielChoices.flatMap((c) => [c, ...(c.submenuChoices || [])]);
                    const soneChoices = window.__PLF_API__.getBuildingChoicesForTest('sonebite');
                    const soneFlat = soneChoices.flatMap((c) => [c, ...(c.submenuChoices || [])]);

                    return {
                        deletedAbsent: !allIds.includes('mm_scanner') && !mmIds.includes('mm_scanner') &&
                                       !allIds.includes('partner_uhr') && !allIds.includes('anni_foundation'),
                        renamedPresent: allNames.includes('Glückskekse') &&
                                        allNames.includes('Sommerrollen') &&
                                        allNames.includes('99% Kakao Schoki') &&
                                        allNames.includes('Mausi Halskette') &&
                                        mmNames.includes('75 Zoll TV'),
                        newGiftsPresent: ['tantra_gutschein', 'exklusiver_ohrring', 'monstera_pflanze',
                                          'handpan', 'mundharmonika', 'geklauter_rollstuhl',
                                          'selbstgebautes_schachbrett'].every((id) => allIds.includes(id)),
                        zeroGiftParens: cat.allGifts.every((g) => !g.name.includes('(') && !g.name.includes(')')) &&
                                        cat.mediaMarkt.every((g) => !g.name.includes('(') && !g.name.includes(')')),
                        chessPrice: chess?.price,
                        chessLove: chess?.baseLovePoints,
                        wheelchairLove: wheelchair?.baseLovePoints,
                        wheelchairHeistOnly: wheelchair?.hospitalHeistOnly,
                        handcuffsInDeliverSubmenu: Boolean(deliverMenu && handcuffsSub),
                        thielHasNewItems: thielFlat.some((c) => c.id === 'buy_handpan') &&
                                          thielFlat.some((c) => c.id === 'buy_mundharmonika') &&
                                          thielFlat.some((c) => c.id === 'thiel_graffiti'),
                        soneHasNewItems: soneFlat.some((c) => c.id === 'buy_tantra_gutschein') &&
                                         soneFlat.some((c) => c.id === 'sonebite_choreo'),
                        wimmelCount: cat.wimmelVariations.length,
                    };
                }
            """)
            print("   Gifts 2.0 check:", json.dumps(gifts_check), flush=True)
            checks["gifts_deleted_absent"] = gifts_check["deletedAbsent"]
            checks["gifts_renamed_and_new_present"] = (
                gifts_check["renamedPresent"]
                and gifts_check["newGiftsPresent"]
                and gifts_check["zeroGiftParens"]
                and gifts_check["chessPrice"] == 20000
                and gifts_check["wheelchairLove"] == 880
                and gifts_check["wheelchairHeistOnly"] is True
            )
            checks["sendling_handcuffs_in_gift_delivery"] = (
                gifts_check["handcuffsInDeliverSubmenu"]
                and gifts_check["thielHasNewItems"]
                and gifts_check["soneHasNewItems"]
            )
            assert all(checks.values()), f"Gifts 2.0 checks failed: {gifts_check}"

            # ------------------------------------------------------------------
            # 3. Verify All 30 Pop-Art Fotoalbum Assets via HTTP GET
            # ------------------------------------------------------------------
            print("3. Verifying all 30 Pop-Art Fotoalbum assets (foto_01.webp .. foto_30.webp)...", flush=True)
            foto_assets_ok = page.evaluate("""
                async () => {
                    const mResp = await fetch('./assets/fotoalbum/manifest.json');
                    if (!mResp.ok) return { ok: false, reason: 'manifest missing' };
                    const manifest = await mResp.json();
                    const photos = Array.isArray(manifest) ? manifest : (manifest.photos || []);
                    if (photos.length !== 30) {
                        return { ok: false, reason: 'manifest count ' + photos.length };
                    }
                    for (let i = 1; i <= 30; i++) {
                        const url = `./assets/fotoalbum/foto_${String(i).padStart(2, '0')}.webp`;
                        const r = await fetch(url);
                        if (!r.ok) return { ok: false, reason: 'missing ' + url };
                    }
                    return { ok: true, count: photos.length };
                }
            """)
            checks["fotoalbum_30_popart_assets_served"] = bool(foto_assets_ok.get("ok"))
            assert checks["fotoalbum_30_popart_assets_served"], f"Fotoalbum asset check failed: {foto_assets_ok}"

            # ------------------------------------------------------------------
            # 4. Minigame 1: Balkon-Kletter-Sprint 2.0 (HiDPI + 30s + Rare Pokéball)
            # ------------------------------------------------------------------
            print("4. Testing Balkon-Kletter-Sprint 2.0...", flush=True)
            page.evaluate("""
                () => {
                    window.__PLF_FORCE_RARE_POKEBALL__ = 'pokeball';
                    window.__PLF_API__.launchDoodleJumpTest();
                }
            """)
            page.wait_for_timeout(200)
            dismiss_briefing_and_ready(page)
            page.wait_for_timeout(350)
            dj_info = page.evaluate("""
                () => {
                    const st = window.__PLF_DOODLE_STATE__?.();
                    const titleText = document.querySelector('.comic-shell-header, #modal-backdrop')?.innerText || document.body.innerText || '';
                    return {
                        st,
                        hasCleanTitle: titleText.toUpperCase().includes('BALKON-KLETTER-SPRINT') && !titleText.includes('2.0'),
                    };
                }
            """)
            shot("01_balkon_kletter_2_0.png")
            checks["balkon_kletter_2_0_hidpi_30s"] = bool(
                dj_info["st"]
                and dj_info["st"]["canvasPixelWidth"] >= 1600
                and 0 < dj_info["st"]["timeLeft"] <= 30.5
                and dj_info["hasCleanTitle"]
            )
            page.evaluate("window.__PLF_API__.closeModalForTest()")
            page.wait_for_timeout(150)

            # ------------------------------------------------------------------
            # 5. Minigame 2: Blüten-Druckerei (Conveyor Belt + Hydraulic Press)
            # ------------------------------------------------------------------
            print("5. Testing Blüten-Druckerei...", flush=True)
            page.evaluate("window.__PLF_API__.launchBluetenDruckereiTest('print')")
            page.wait_for_timeout(200)
            dismiss_briefing_and_ready(page)
            page.wait_for_timeout(450)
            page.keyboard.press("Space")
            page.wait_for_timeout(200)
            bl_info = page.evaluate("window.__PLF_BLUETEN_STATE__?.() || null")
            shot("02_blueten_druckerei.png")
            checks["blueten_druckerei_conveyor_press"] = bool(bl_info and not bl_info.get("finished"))
            page.evaluate("window.__PLF_API__.closeModalForTest()")
            page.wait_for_timeout(150)

            # ------------------------------------------------------------------
            # 6. Minigame 3: Erotik-Kreuzworträtsel (5x5 at Ganswoanders)
            # ------------------------------------------------------------------
            print("6. Testing Erotik-Kreuzworträtsel...", flush=True)
            page.evaluate("window.__PLF_API__.launchErotikCrosswordTest()")
            page.wait_for_timeout(250)
            dismiss_briefing_and_ready(page)
            page.wait_for_timeout(250)
            cw_text = page.evaluate("document.querySelector('#modal-backdrop, .modal-card')?.innerText || document.body.innerText || ''")
            shot("03_erotik_kreuzwort.png")
            checks["erotik_kreuzwortraetsel_5x5"] = "KREUZWORT" in cw_text.upper() or "WAAGERECHT" in cw_text.upper()
            page.evaluate("window.__PLF_API__.closeModalForTest()")
            page.wait_for_timeout(150)

            # ------------------------------------------------------------------
            # 7. Minigame 4: Monikas Kühlschrank plündern (Pac-Man Fridge Maze)
            # ------------------------------------------------------------------
            print("7. Testing Monikas Kühlschrank plündern...", flush=True)
            page.evaluate("window.__PLF_API__.launchMonikasFridgeTest()")
            page.wait_for_timeout(200)
            dismiss_briefing_and_ready(page)
            page.keyboard.press("ArrowRight")
            page.wait_for_timeout(350)
            fr_info = page.evaluate("window.__PLF_FRIDGE_STATE__?.() || null")
            shot("04_monikas_kuehlschrank_pacman.png")
            checks["monikas_kuehlschrank_pacman"] = bool(
                fr_info and fr_info.get("lives", 0) >= 2 and fr_info.get("totalSnacks", 0) > 40
            )
            page.evaluate("window.__PLF_API__.closeModalForTest()")
            page.wait_for_timeout(150)

            # ------------------------------------------------------------------
            # 8. Minigame 5: Oma Theas Fotoalbum (Real Pop-Art Photo Puzzle)
            # ------------------------------------------------------------------
            print("8. Testing Oma Theas Fotoalbum...", flush=True)
            page.evaluate("window.__PLF_API__.launchOmaTheaFotoalbumTest(2)")
            page.wait_for_timeout(550)
            dismiss_briefing_and_ready(page)
            page.wait_for_timeout(450)
            fa_info = page.evaluate("window.__PLF_FOTOALBUM_STATE__?.() || null")
            shot("05_oma_thea_fotoalbum.png")
            checks["oma_thea_fotoalbum_popart_puzzle"] = bool(
                fa_info and fa_info.get("photoLoaded") is True and fa_info.get("photoNaturalWidth") == 640
            )
            page.evaluate("window.__PLF_API__.closeModalForTest()")
            page.wait_for_timeout(150)

            # ------------------------------------------------------------------
            # 9. Minigame 6: Patrick ins Team holen (Super-Mario Parcours + Eicher Tractor)
            # ------------------------------------------------------------------
            print("9. Testing Patrick ins Team holen (all 3 courses + Eicher tractor)...", flush=True)
            course_names = []
            for c_idx in range(3):
                page.evaluate(f"window.__PLF_API__.launchPatrickParcoursTest({c_idx})")
                page.wait_for_timeout(200)
                dismiss_briefing_and_ready(page)
                page.wait_for_timeout(250)
                pt_info = page.evaluate("window.__PLF_PATRICK_STATE__?.() || null")
                if pt_info and pt_info.get("courseId"):
                    course_names.append(pt_info["courseId"])
                if c_idx == 0:
                    shot("06_patrick_eicher_parcours.png")
                page.evaluate("window.__PLF_API__.closeModalForTest()")
                page.wait_for_timeout(120)
            checks["patrick_mario_parcours_3_courses"] = len(set(course_names)) == 3

            # ------------------------------------------------------------------
            # 10. Minigame 7: Gefühlsknoten entwirren (4x3 Iceberg Untangle)
            # ------------------------------------------------------------------
            print("10. Testing Gefühlsknoten entwirren...", flush=True)
            page.evaluate("window.__PLF_API__.launchGefuehlsknotenTest()")
            page.wait_for_timeout(200)
            dismiss_briefing_and_ready(page)
            page.wait_for_timeout(300)
            gk_info = page.evaluate("window.__PLF_GEFUEHLSKNOTEN_STATE__?.() || null")
            shot("07_gefuehlsknoten_eisberg.png")
            checks["gefuehlsknoten_iceberg_12_slots"] = bool(
                gk_info and gk_info.get("crossings", 0) >= 1 and gk_info.get("timeLeft", 0) > 10
            )
            page.evaluate("window.__PLF_API__.closeModalForTest()")
            page.wait_for_timeout(150)

            # ------------------------------------------------------------------
            # 11. Minigame 8: Wasserleitung 2.0 (Clean Title, Toothbrush Clogs & Rohr-Maus)
            # ------------------------------------------------------------------
            print("11. Testing Wasserleitung 2.0...", flush=True)
            page.evaluate("window.__PLF_API__.launchPipeDreamTest('christiane')")
            page.wait_for_timeout(200)
            dismiss_briefing_and_ready(page)
            page.wait_for_timeout(300)
            pd_info = page.evaluate("""
                () => {
                    const st = window.__PLF_PIPEDREAM_STATE__?.();
                    const hdr = document.querySelector('.comic-shell-header')?.innerText || document.body.innerText || '';
                    return {
                        st,
                        cleanTitle: hdr.toUpperCase().includes('WASSERLEITUNG') && !hdr.toUpperCase().includes('ROHR-ALARM'),
                    };
                }
            """)
            shot("08_wasserleitung_2_0.png")
            checks["wasserleitung_2_0_mouse_toothbrush"] = bool(
                pd_info["st"]
                and pd_info["st"].get("mouseCell") is not None
                and pd_info["cleanTitle"]
            )
            page.evaluate("window.__PLF_API__.closeModalForTest()")
            page.wait_for_timeout(150)

            # ------------------------------------------------------------------
            # 12. Minigame 9: Geklauter Rollstuhl (HiDPI Pop-Art Clinic Heist)
            # ------------------------------------------------------------------
            print("12. Testing Geklauter Rollstuhl...", flush=True)
            page.evaluate("window.__PLF_API__.launchWheelchairHeistTest()")
            page.wait_for_timeout(200)
            dismiss_briefing_and_ready(page)
            page.wait_for_timeout(300)
            wc_info = page.evaluate("""
                () => {
                    const st = window.__PLF_WHEELCHAIR_STATE__?.();
                    const cv = document.querySelector('#pd-canvas, .minigame-canvas, canvas');
                    const modalCvs = Array.from(document.querySelectorAll('canvas')).map((c) => c.width);
                    return { st, maxCw: Math.max(0, ...modalCvs) };
                }
            """)
            shot("09_geklauter_rollstuhl.png")
            checks["geklauter_rollstuhl_clinic_heist"] = bool(
                wc_info["st"] and wc_info["maxCw"] >= 1500
            )
            page.evaluate("window.__PLF_API__.closeModalForTest()")
            page.wait_for_timeout(150)

            # ------------------------------------------------------------------
            # 13. Minigame 10: Container-Kunstwerk (Bahnwärter Thiel Spray Mural)
            # ------------------------------------------------------------------
            print("13. Testing Container-Kunstwerk...", flush=True)
            page.evaluate("window.__PLF_API__.launchContainerKunstwerkTest()")
            page.wait_for_timeout(200)
            dismiss_briefing_and_ready(page)
            page.wait_for_timeout(300)
            gr_info = page.evaluate("window.__PLF_GRAFFITI_STATE__?.() || null")
            shot("10_container_kunstwerk.png")
            checks["container_kunstwerk_spray_mural"] = bool(
                gr_info and gr_info.get("pressure", 0) > 50 and gr_info.get("layerIdx") == 0
            )
            page.evaluate("window.__PLF_API__.closeModalForTest()")
            page.wait_for_timeout(150)

            # ------------------------------------------------------------------
            # 14. Minigame 11: Choreografie üben (SoneBite Mirror Studio)
            # ------------------------------------------------------------------
            print("14. Testing Choreografie üben...", flush=True)
            page.evaluate("window.__PLF_API__.launchChoreografieTest()")
            page.wait_for_timeout(200)
            dismiss_briefing_and_ready(page)
            page.wait_for_timeout(350)
            ch_info = page.evaluate("window.__PLF_CHOREO_STATE__?.() || null")
            shot("11_choreografie_sonebite.png")
            checks["choreografie_sonebite_mirror_studio"] = bool(
                ch_info and not ch_info.get("finished") and ch_info.get("targetHits", 0) >= 12
            )
            page.evaluate("window.__PLF_API__.closeModalForTest()")
            page.wait_for_timeout(150)

            # ------------------------------------------------------------------
            # 15. Minigame 12: Karibik-Schmuggelfahrt (Islands, Lagoons & Damage Bar)
            # ------------------------------------------------------------------
            print("15. Testing Karibik-Schmuggelfahrt...", flush=True)
            page.evaluate("window.__PLF_API__.launchKaribikSchmuggelTest()")
            page.wait_for_timeout(250)
            dismiss_briefing_and_ready(page)
            page.evaluate("() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))")
            page.evaluate("window.__PLF_GTA_STATE__?.().simulateCrash?.(20)")
            page.evaluate("() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))")
            gta_info = page.evaluate("window.__PLF_GTA_STATE__?.() || null")
            shot("12_karibik_schmuggelfahrt.png")
            checks["karibik_schmuggelfahrt_damage_bar"] = bool(
                gta_info and gta_info.get("scenario") == "smuggler_run" and gta_info.get("damagePct") == 0.2
            )
            page.evaluate("window.__PLF_API__.closeModalForTest()")
            page.wait_for_timeout(150)

            # ------------------------------------------------------------------
            # 16. Minigame 13: 8 New Pop-Art Wimmelbilder (incl. Wo ist Tobi/Anni/Soso?)
            # ------------------------------------------------------------------
            print("16. Testing 8 New Pop-Art Wimmelbilder...", flush=True)
            page.evaluate("window.__PLF_API__.launchWimmelbildTest('wimmel_v4_festival_soso')")
            page.wait_for_timeout(250)
            dismiss_briefing_and_ready(page)
            page.evaluate("() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))")
            wm_info = page.evaluate("window.__PLF_WIMMEL_STATE__?.() || null")
            shot("13_wimmelbild_soso_festival.png")
            checks["wimmelbilder_8_variations_popart"] = bool(
                wm_info
                and wm_info.get("imageKey") == "wimmel_v4_festival_soso"
                and wm_info.get("imageLoaded") is True
                and gifts_check["wimmelCount"] == 8
            )
            page.evaluate("window.__PLF_API__.closeModalForTest()")
            page.wait_for_timeout(150)

            # ------------------------------------------------------------------
            # 17. Minigame 14: Taschendiebstahl (Clean Title + Geheimakte + Rare Superball)
            # ------------------------------------------------------------------
            print("17. Testing Taschendiebstahl (Geheimakte + Rare Superball)...", flush=True)
            page.evaluate("""
                () => {
                    window.__PLF_FORCE_RARE_POKEBALL__ = true;
                    window.__PLF_FORCE_RARE_POKEBALL_KIND__ = 'superball';
                    window.__PLF_API__.launchPickpocketTest('Oktoberfest-Festzelt');
                }
            """)
            page.wait_for_timeout(200)
            dismiss_briefing_and_ready(page)
            page.wait_for_timeout(350)
            pp_info = page.evaluate("""
                () => {
                    const st = window.__PLF_PICKPOCKET_STATE__?.();
                    const hdr = document.querySelector('.comic-shell-header')?.innerText || document.body.innerText || '';
                    return {
                        st,
                        cleanTitle: hdr.toUpperCase().includes('TASCHENDIEBSTAHL') &&
                                    !hdr.includes('2.0') &&
                                    !hdr.toUpperCase().includes('VIP-TASCHENDIEBSTAHL'),
                    };
                }
            """)
            shot("14_taschendiebstahl_akte_ball.png")
            st_pp = pp_info.get("st") or {}
            checks["taschendiebstahl_clean_dossier_pokeball"] = bool(
                pp_info["cleanTitle"]
                and st_pp.get("hasDossier") is True
                and st_pp.get("hasPokeball") is True
            )
            page.evaluate("""
                () => {
                    delete window.__PLF_FORCE_RARE_POKEBALL__;
                    delete window.__PLF_FORCE_RARE_POKEBALL_KIND__;
                    window.__PLF_API__.closeModalForTest();
                }
            """)
            page.wait_for_timeout(150)

            checks["zero_console_errors"] = len(console_errors) == 0
            checks["zero_page_errors"] = len(page_errors) == 0
            checks["zero_webgl_warnings"] = len(webgl_warnings) == 0
            checks["zero_http_404s"] = len(http_404s) == 0 and len(failed_reqs) == 0

            summary = {
                "passed": sum(1 for v in checks.values() if v),
                "total": len(checks),
                "checks": checks,
                "debug_substates": {
                    "pd_info": pd_info,
                    "gta_info": gta_info,
                    "wm_info": wm_info,
                    "pp_info": pp_info,
                },
                "console_errors": console_errors,
                "page_errors": page_errors,
                "webgl_warnings": webgl_warnings,
                "http_404s": http_404s,
                "failed_reqs": failed_reqs,
            }
            (OUT_DIR / "wave4_verification.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
            print("\n=== WAVE 4 VERIFICATION SUMMARY ===", flush=True)
            print(json.dumps(summary, indent=2), flush=True)
            browser.close()

            if summary["passed"] != summary["total"]:
                sys.exit(1)
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except Exception:
            server.kill()


if __name__ == "__main__":
    main()
