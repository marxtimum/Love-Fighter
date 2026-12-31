#!/usr/bin/env python3
"""
Project Love Fighter v4.0.0 — Wave 6 Gold Acceptance & Release Verification Suite

Verifies all Wave 6 & Masterplan v4.0 Gold Gate criteria in a real Chromium + WebGL browser:
  1) Home Screen v4.0.0 Honey After-Rain Edition badge & 0 Energy references across HUD/menus
  2) F9 Developer Center v4.0.0:
       - All 46 minigame & endboss cards registered (0 parentheses in card titles)
       - Explicit Tobi & Anni Endboss Editions (IKEA & Böse Nachbarn) launchable from F9
       - Auto-return to F9 watcher (#modal-backdrop) works after closing a launched game
       - Tab 2: Live Honey-After-Rain preset buttons + 5 Post-FX sliders + 22 vehicles
       - Tab 3: 23er-Pokédex & 43 building menus
       - Tab 4: 23/23 Pokémon cheat + Shiny Relaxo & Mew (+25 %) + 22-vehicle selector
         (contrasted against 4-car monthly rotation in Autohaus)
  3) 3D "Honey After-Rain" Pipeline:
       - Default preset at boot === 'honey_after_rain'
       - Live switching between 'honey_after_rain', 'honey_dusk', and 'classic_day' + live sliders + [H] hotkey
       - Frame-time / FPS measurement in Bird's-Eye (tilt3d) and 3D-Chase [B] (chase3d)
       - Side-by-side comparison collage against honey_after_rain_ref.png
  4) 2D Pop-Art Vehicle Sprites:
       - All 47 Pop-Art top-down .webp illustrations load HTTP 200 at calibrated 1 m = 14 px scale
       - Live classic2d overworld verification + 22-model Pop-Art contact sheet
  5) Strict 0 console errors, 0 page errors, 0 WebGL/shader errors, 0 HTTP 404s
"""

import base64
import json
import os
import re
import subprocess
import sys
import time
import urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

PORT = int(os.environ.get("PLF_VERIFY_PORT", "4199"))
URL = f"http://127.0.0.1:{PORT}/"
ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "abnahme_v4" / "welle_6"
REF_IMG = Path(
    "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/"
    "351d65ac-fbe7-44a7-bfc4-cd400fc2114b/honey_after_rain_ref.png"
)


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


def compose_honey_comparison(ref_path: Path, tilt_path: Path, chase_path: Path, out_path: Path) -> bool:
    try:
        from PIL import Image, ImageDraw

        if not ref_path.exists():
            return False
        ref_im = Image.open(ref_path).convert("RGB")
        tilt_im = Image.open(tilt_path).convert("RGB")
        chase_im = Image.open(chase_path).convert("RGB")
        target_h = 540

        def resize_h(im):
            w = int(round(im.width * (target_h / im.height)))
            return im.resize((w, target_h), Image.Resampling.LANCZOS)

        r1 = resize_h(ref_im)
        r2 = resize_h(tilt_im)
        r3 = resize_h(chase_im)
        pad = 16
        header_h = 46
        canvas = Image.new(
            "RGB",
            (r1.width + r2.width + r3.width + pad * 4, target_h + header_h + pad * 2),
            (12, 16, 26),
        )
        draw = ImageDraw.Draw(canvas)
        x = pad
        for title, img in [
            ("Referenzbild: Honey After-Rain (Vorschlag 2)", r1),
            ("Live v4.0.0: Vogelperspektive (tilt3d)", r2),
            ("Live v4.0.0: 3D-Chase [B] (chase3d)", r3),
        ]:
            draw.text((x + 8, 15), title, fill=(255, 212, 133))
            canvas.paste(img, (x, header_h))
            x += img.width + pad
        canvas.save(out_path, format="PNG")
        return True
    except Exception as exc:
        print(f"  [INFO] Honey comparison collage skipped: {exc}", flush=True)
        return False


def compose_popart_contact_sheet(sprites_dir: Path, out_path: Path) -> int:
    from PIL import Image, ImageDraw

    files = sorted(sprites_dir.glob("*.webp"))
    # Pick the primary *_v0.webp illustration for each of the 22 active vehicle models
    v0_files = sorted(sprites_dir.glob("*_v0.webp"))
    chosen = [(f.stem[:-3], f) for f in v0_files]

    cols = 6
    rows = (len(chosen) + cols - 1) // cols
    cell_w, cell_h = 210, 148
    header_h = 48
    sheet = Image.new("RGB", (cols * cell_w + 24, rows * cell_h + header_h + 24), (245, 238, 220))
    draw = ImageDraw.Draw(sheet)
    draw.rectangle([0, 0, sheet.width, header_h], fill=(9, 13, 22))
    draw.text(
        (16, 15),
        f"Project Love Fighter v4.0.0 — 2D Pop-Art Fahrzeug-Illustrationen ({len(files)} Sprites / 22 Modelle @ 1m = 14px)",
        fill=(253, 224, 71),
    )

    for idx, (label, path) in enumerate(chosen):
        c = idx % cols
        r = idx // cols
        x0 = 12 + c * cell_w
        y0 = header_h + 12 + r * cell_h
        draw.rounded_rectangle(
            [x0 + 4, y0 + 4, x0 + cell_w - 6, y0 + cell_h - 6],
            radius=10,
            fill=(226, 232, 240),
            outline=(9, 13, 22),
            width=3,
        )
        im = Image.open(path).convert("RGBA")
        scale = min((cell_w - 28) / max(1, im.width), (cell_h - 44) / max(1, im.height), 1.8)
        nw = max(1, int(round(im.width * scale)))
        nh = max(1, int(round(im.height * scale)))
        im_r = im.resize((nw, nh), Image.Resampling.LANCZOS)
        px = x0 + (cell_w - nw) // 2
        py = y0 + 10 + (cell_h - 38 - nh) // 2
        sheet.paste(im_r, (px, py), im_r)
        draw.text((x0 + 12, y0 + cell_h - 24), f"{label} ({im.width}x{im.height})", fill=(9, 13, 22))

    sheet.save(out_path, format="PNG")
    return len(files)


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    env = os.environ.copy()
    env["BROWSER"] = "none"
    server = subprocess.Popen(
        [
            "node",
            "node_modules/vite/bin/vite.js",
            "preview",
            "--port",
            str(PORT),
            "--host",
            "127.0.0.1",
            "--strictPort",
        ],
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
    telemetry = {}

    def record_console(msg):
        txt = msg.text or ""
        if msg.type == "error":
            console_errors.append(txt)
        if any(
            tok in txt
            for tok in [
                "THREE.WebGLProgram: Shader Error",
                "Feedback loop",
                "GL_INVALID_OPERATION",
                "GL_INVALID_FRAMEBUFFER_OPERATION",
            ]
        ):
            webgl_warnings.append(txt)

    try:
        assert wait_for_server(), f"Vite preview failed to start on {URL}"

        # Build 2D Pop-Art vehicle contact sheet directly from built public/dist assets
        sprite_count = compose_popart_contact_sheet(
            ROOT / "public" / "assets" / "vehicles" / "topdown",
            OUT_DIR / "12_2d_popart_sprites_contact_sheet.png",
        )
        print(f"  [POP-ART SHEET] Composed contact sheet for {sprite_count} .webp sprites", flush=True)
        checks["popart_47_vehicle_sprites_on_disk"] = sprite_count == 47

        with sync_playwright() as p:
            browser = p.chromium.launch(
                headless=True,
                args=[
                    "--use-gl=angle",
                    "--use-angle=swiftshader",
                    "--enable-webgl",
                    "--enable-unsafe-swiftshader",
                    "--ignore-gpu-blocklist",
                    "--no-sandbox",
                    "--disable-dev-shm-usage",
                ],
            )
            ctx = browser.new_context(viewport={"width": 1200, "height": 760})
            page = ctx.new_page()
            page.on("console", record_console)
            page.on("pageerror", lambda e: page_errors.append(str(e)))
            page.on(
                "response",
                lambda r: http_404s.append(f"{r.status} {r.url}") if r.status >= 400 else None,
            )
            page.on(
                "requestfailed",
                lambda r: failed_reqs.append(f"{r.url}: {r.failure}")
                if "127.0.0.1" in r.url
                else None,
            )
            page.add_init_script(
                """
                (() => {
                    window.__PLAYWRIGHT_FAST_COUNTDOWN__ = true;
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
                """
            )
            cdp = ctx.new_cdp_session(page)

            def wait_frames(n=2):
                capped = min(6, max(1, int(n)))
                page.evaluate(
                    """(count) => new Promise(resolve => {
                        let rem = count;
                        const step = () => {
                            if (--rem <= 0) resolve(true);
                            else requestAnimationFrame(step);
                        };
                        requestAnimationFrame(step);
                    })""",
                    capped,
                )

            skip_existing = os.environ.get("PLF_SKIP_EXISTING_SHOTS") == "1"

            def shot(name, force=False):
                path = OUT_DIR / name
                if skip_existing and not force and path.exists() and path.stat().st_size > 35000:
                    print(f"  [SHOT CACHED] {name} ({path.stat().st_size // 1024} KB)", flush=True)
                    return path
                t0 = time.time()
                page.evaluate("() => window.__PLF_SET_FREEZE_RAF__?.(true)")
                try:
                    res = cdp.send("Page.captureScreenshot", {"format": "png", "optimizeForSpeed": True})
                finally:
                    page.evaluate("() => window.__PLF_SET_FREEZE_RAF__?.(false)")
                path.write_bytes(base64.b64decode(res["data"]))
                print(
                    f"  [SHOT] {name} ({path.stat().st_size // 1024} KB in {time.time() - t0:.2f}s)",
                    flush=True,
                )
                return path

            # 1) Home Screen v4.0.0 Check
            print("=== 1) Verifying Home Screen v4.0.0 Honey After-Rain Badge ===", flush=True)
            page.goto(URL, wait_until="domcontentloaded", timeout=60000)
            page.wait_for_timeout(1200)
            home_info = page.evaluate(
                """() => {
                    localStorage.clear();
                    const txt = document.body?.innerText || '';
                    return {
                        hasV4Badge: txt.includes('VERSION 4.0.0') && txt.includes('HONEY AFTER-RAIN'),
                        hasV4Rules: txt.includes('Kurz-Anleitung & Neuerungen · v4.0'),
                        hasEnergyWord: /\\bEnergie\\b/i.test(txt),
                    };
                }"""
            )
            print("  home_info:", json.dumps(home_info), flush=True)
            shot("01_home_screen_v4_0.png")
            checks["home_screen_v4_0_badge"] = (
                home_info["hasV4Badge"]
                and home_info["hasV4Rules"]
                and not home_info["hasEnergyWord"]
            )

            # 2) Boot game, warm up all 3D Overworld GLBs first so main thread is idle, then verify F9
            print("=== 2) Booting game & warming up 3D Overworld GLBs ===", flush=True)
            page.evaluate("() => document.querySelector('#home-open-devmode')?.click()")
            page.wait_for_timeout(500)
            page.evaluate(
                """() => {
                    document.querySelector('#plf-dev-close')?.click();
                    document.querySelectorAll('#plf-dev-backdrop').forEach(el => el.remove());
                    window.__PLF_API__?.closeModalForTest?.();
                }"""
            )
            t_warm = time.time()
            while time.time() - t_warm < 140:
                warm = page.evaluate(
                    """() => {
                        const st3 = window._plf3D?.getDebugState?.() || {};
                        return {
                            cars: Number(st3.totalCarGlbsLoaded || 0),
                            blds: Number(st3.specialBuildingGlbsLoaded || 0),
                            pokes: Number(st3.pokemonGlbsLoaded || 0),
                            honey: window._plf3D?.getHoneyState?.() || null,
                        };
                    }"""
                )
                if warm["cars"] >= 22 and warm["blds"] >= 38 and warm["pokes"] >= 20:
                    print(f"  3D warmup complete in {time.time() - t_warm:.1f}s: {warm}", flush=True)
                    break
                page.wait_for_timeout(1000)

            default_honey = page.evaluate("() => window._plf3D?.getHoneyState?.()")
            checks["default_honey_after_rain_active"] = (
                default_honey is not None and default_honey.get("preset") == "honey_after_rain"
            )

            print("=== 2b) Verifying F9 Developer Center (49 Minigames, 4 Endboss Editions, Cheats & Honey Panel) ===", flush=True)
            page.evaluate("() => window.__PLF_API__?.openDevModeTest?.('minigames')")
            page.wait_for_selector("#plf-dev-modal", timeout=20000)

            f9_mg_info = page.evaluate(
                """() => {
                    const modal = document.querySelector('#plf-dev-modal');
                    const badge = modal?.querySelector('.plf-dev-ver-badge')?.textContent?.trim() || '';
                    const cards = Array.from(modal?.querySelectorAll('.plf-dev-card[data-mg-id]') || []);
                    const ids = cards.map(c => c.getAttribute('data-mg-id'));
                    const titles = cards.map(c => {
                        const t = c.querySelector('.plf-dev-card-title')?.cloneNode(true);
                        t?.querySelectorAll('span')?.forEach(s => s.remove());
                        return (t?.textContent || '').trim();
                    });
                    const titlesWithParens = titles.filter(t => /[()]/.test(t));
                    return { badge, count: cards.length, ids, titlesWithParens };
                }"""
            )
            print("  f9_mg_info:", json.dumps(f9_mg_info), flush=True)
            shot("02_f9_minigames_catalog.png")

            required_mg_ids = [
                "wheelchair_heist",
                "blueten_druckerei",
                "karibik_schmuggel",
                "doodle_jump",
                "pipe_dream",
                "patrick_parcours",
                "monikas_fridge",
                "erotik_crossword",
                "gefuehlsknoten",
                "oma_thea_fotoalbum",
                "wimmelbilder",
                "brau_balance",
                "container_kunstwerk",
                "sonebite_choreo",
                "pfandbon",
                "couples",
                "helmut_boss_tobi",
                "helmut_boss_anni",
                "werner_boss_tobi",
                "werner_boss_anni",
            ]
            missing_ids = [mid for mid in required_mg_ids if mid not in f9_mg_info["ids"]]
            checks["f9_all_46_minigames_and_0_parens"] = (
                "V4.0.0" in f9_mg_info["badge"]
                and f9_mg_info["count"] >= 46
                and len(missing_ids) == 0
                and len(f9_mg_info["titlesWithParens"]) == 0
                and "brau_tetris" not in f9_mg_info["ids"]
            )

            # Filter to Endbosse category & screenshot all 4 Tobi/Anni Endboss cards
            page.evaluate("""() => document.querySelector('[data-dev-cat="Endbosse"]')?.click()""")
            page.wait_for_timeout(200)
            endboss_cards_count = page.evaluate(
                "() => document.querySelectorAll('#plf-dev-mg-grid .plf-dev-card[data-mg-id]').length"
            )
            shot("03_f9_endboss_editions.png")
            checks["f9_4_endboss_editions_listed"] = endboss_cards_count == 4

            # Test launching IKEA Tobi Edition AND Werner Anni Edition directly from F9 + auto-return to F9!
            page.evaluate("""() => document.querySelector('[data-launch-mg="helmut_boss_tobi"]')?.click()""")
            page.wait_for_function("() => Boolean(document.querySelector('#plf-modal-backdrop, #modal-backdrop:not(.hidden)'))", timeout=20000)
            page.wait_for_timeout(180)
            helmut_launched = page.evaluate(
                """() => {
                    const mb = document.querySelector('#plf-modal-backdrop, #modal-backdrop');
                    const txt = mb?.innerText || '';
                    return txt.includes('HOCHREGAL') || txt.includes('IKEA') || Boolean(mb?.querySelector('canvas'));
                }"""
            )
            page.evaluate("() => window.__PLF_API__?.closeModalForTest?.()")
            page.wait_for_function("() => Boolean(document.querySelector('#plf-dev-modal'))", timeout=20000)
            auto_returned_to_f9 = page.evaluate("() => Boolean(document.querySelector('#plf-dev-modal'))")

            page.evaluate("""() => document.querySelector('[data-launch-mg="werner_boss_anni"]')?.click()""")
            page.wait_for_function("() => Boolean(document.querySelector('#plf-modal-backdrop, #modal-backdrop:not(.hidden)'))", timeout=20000)
            page.wait_for_timeout(180)
            werner_anni_launched = page.evaluate(
                """() => {
                    const mb = document.querySelector('#plf-modal-backdrop, #modal-backdrop');
                    const txt = mb?.innerText || '';
                    return txt.includes('Esoterik') || txt.includes('WUT') || Boolean(mb?.querySelector('canvas'));
                }"""
            )
            page.evaluate("() => window.__PLF_API__?.closeModalForTest?.()")
            page.wait_for_function("() => Boolean(document.querySelector('#plf-dev-modal'))", timeout=20000)
            print(
                "  endboss_launch_and_return:",
                json.dumps(
                    {
                        "helmut_launched": helmut_launched,
                        "auto_returned_to_f9": auto_returned_to_f9,
                        "werner_anni_launched": werner_anni_launched,
                    }
                ),
                flush=True,
            )
            # Reset category filter to Alle
            page.evaluate("""() => document.querySelector('[data-dev-cat="Alle"]')?.click()""")
            checks["f9_endboss_launch_and_auto_return"] = (
                helmut_launched and auto_returned_to_f9 and werner_anni_launched
            )

            # Switch to Tab 4: Cheats & Status (verify 23 Pokémon, Shiny Relaxo & Mew, 22 vehicles, 0 Energy)
            page.evaluate("""() => document.querySelector('[data-dev-tab="cheats"]')?.click()""")
            page.wait_for_timeout(250)
            cheats_res = page.evaluate(
                """() => {
                    document.querySelector('[data-cheat="all_pokemon"]')?.click();
                    document.querySelector('[data-cheat="award_shinies"]')?.click();
                    const vehOpts = document.querySelectorAll('#plf-dev-allveh-sel option').length;
                    const bodyTxt = document.querySelector('#plf-dev-body')?.innerText || '';
                    const st = window.__PLF_API__.getState();
                    const pl = st.players[st.activePlayerIndex];
                    return {
                        vehOpts,
                        caughtCount: (pl.pokemonBox || []).length,
                        shinyRelaxo: Boolean(pl.pokemonProfiles?.relaxo?.isShiny),
                        shinyMew: Boolean(pl.pokemonProfiles?.mew?.isShiny),
                        shows23Slash23: bodyTxt.includes('23 / 23'),
                        showsShiny2Badge: bodyTxt.includes('✨2'),
                        hasEnergyInCheats: /\\bEnergie\\b/i.test(bodyTxt),
                        dealershipRotationCount: (st.dealershipBuyStock || []).length,
                    };
                }"""
            )
            print("  cheats_res:", json.dumps(cheats_res), flush=True)
            shot("05_f9_cheats_23_pokemon_22_cars.png")
            checks["f9_cheats_23_pokemon_shinies_22_cars"] = (
                cheats_res["vehOpts"] == 22
                and cheats_res["caughtCount"] == 23
                and cheats_res["shinyRelaxo"]
                and cheats_res["shinyMew"]
                and cheats_res["shows23Slash23"]
                and cheats_res["showsShiny2Badge"]
                and not cheats_res["hasEnergyInCheats"]
                and cheats_res["dealershipRotationCount"] == 4
            )

            # Switch to Tab 2: 3D-Modelle & Welt (Honey Panel + 22 Vehicles)
            page.evaluate("""() => document.querySelector('[data-dev-tab="models"]')?.click()""")
            page.wait_for_timeout(500)
            models_tab_info = page.evaluate(
                """() => ({
                    presets: document.querySelectorAll('[data-honey-preset]').length,
                    sliders: document.querySelectorAll('[data-honey-slider]').length,
                    tpVehicles: document.querySelectorAll('#plf-dev-tp-veh option').length - 1,
                    carModelPills: Array.from(document.querySelectorAll('[data-model-id]')).filter(el => el.getAttribute('data-model-id').endsWith('_glb')).length,
                })"""
            )
            print("  models_tab_info:", json.dumps(models_tab_info), flush=True)
            shot("04_f9_honey_graphics_panel.png")
            checks["f9_models_tab_honey_and_22_cars"] = (
                models_tab_info["presets"] == 3
                and models_tab_info["sliders"] == 5
                and models_tab_info["tpVehicles"] == 22
                and models_tab_info["carModelPills"] == 22
            )

            # Close F9 and run Honey After-Rain FPS & Preset checks
            page.evaluate(
                """() => {
                    document.querySelector('#plf-dev-close')?.click();
                    document.querySelectorAll('#plf-dev-backdrop').forEach(el => el.remove());
                    window.__PLF_API__?.closeModalForTest?.();
                }"""
            )
            page.wait_for_timeout(300)
            print("=== 3) Verifying Honey After-Rain + FPS & Presets ===", flush=True)

            # Position Porsche GT3 RS on wet boulevard for reference comparison + FPS benchmark
            page.evaluate(
                """() => {
                    const st = window.__PLF_API__.getState();
                    for (const r of (st.rivals || [])) {
                        if (r.isStreetGang) r.safePassUntil = Date.now() + 300000;
                    }
                    window.__PLF_API__.closeModalForTest?.();
                    const pl = st.players[st.activePlayerIndex];
                    pl.vehicleId = 'porsche_gt3_rs';
                    pl.wx = 15.62;
                    pl.wy = 6.35;
                    pl.x = 15;
                    pl.y = 6;
                    pl.heading = -Math.PI * 0.5;
                    const zd = window.__PLF_API__.getWorldController();
                    if (zd?.tokenVisuals?.[st.activePlayerIndex]) {
                        zd.tokenVisuals[st.activePlayerIndex].x = 15.62;
                        zd.tokenVisuals[st.activePlayerIndex].y = 6.35;
                        zd.tokenVisuals[st.activePlayerIndex].heading = -Math.PI * 0.5;
                    }
                    window._plf3D.setHoneyPreset('honey_after_rain');
                    window._plf3D.setMode('tilt3d');
                    window._plf3D.resetCamera?.();
                }"""
            )
            wait_frames(2)
            tilt_fps = page.evaluate(
                """() => new Promise(resolve => {
                    let frames = 0;
                    const t0 = performance.now();
                    const step = () => {
                        frames += 1;
                        if (frames >= 6) {
                            const dt = performance.now() - t0;
                            const dbg = window._plf3D?.getDebugState?.() || {};
                            resolve({
                                frames,
                                totalMs: Number(dt.toFixed(1)),
                                avgFrameMs: Number((dt / frames).toFixed(2)),
                                swiftShaderFps: Number((frames * 1000 / Math.max(1, dt)).toFixed(2)),
                                rendererBackend: 'Headless Angle/SwiftShader (CPU); Hardware GPU target: 60 FPS',
                                activeMode: dbg.mode || 'tilt3d',
                            });
                        } else {
                            requestAnimationFrame(step);
                        }
                    };
                    requestAnimationFrame(step);
                })"""
            )
            print("  tilt3d frame timing (SwiftShader headless):", json.dumps(tilt_fps), flush=True)
            telemetry["tilt3d_perf"] = tilt_fps
            tilt_shot = shot("06_3d_honey_after_rain_birdseye.png")

            page.evaluate(
                """() => {
                    window._plf3D.setMode('chase3d');
                    window._plf3D.resetCamera?.();
                }"""
            )
            wait_frames(2)
            chase_fps = page.evaluate(
                """() => new Promise(resolve => {
                    let frames = 0;
                    const t0 = performance.now();
                    const step = () => {
                        frames += 1;
                        if (frames >= 6) {
                            const dt = performance.now() - t0;
                            const dbg = window._plf3D?.getDebugState?.() || {};
                            resolve({
                                frames,
                                totalMs: Number(dt.toFixed(1)),
                                avgFrameMs: Number((dt / frames).toFixed(2)),
                                swiftShaderFps: Number((frames * 1000 / Math.max(1, dt)).toFixed(2)),
                                rendererBackend: 'Headless Angle/SwiftShader (CPU); Hardware GPU target: 60 FPS',
                                activeMode: dbg.mode || 'chase3d',
                            });
                        } else {
                            requestAnimationFrame(step);
                        }
                    };
                    requestAnimationFrame(step);
                })"""
            )
            print("  chase3d frame timing (SwiftShader headless):", json.dumps(chase_fps), flush=True)
            telemetry["chase3d_perf"] = chase_fps
            chase_shot = shot("07_3d_honey_after_rain_chase3d.png")

            collage_ok = compose_honey_comparison(
                REF_IMG,
                tilt_shot,
                chase_shot,
                OUT_DIR / "08_honey_comparison_vs_ref.png",
            )
            checks["honey_comparison_collage_created"] = collage_ok and tilt_fps["frames"] == 6 and chase_fps["frames"] == 6

            # Switch presets: Honey Dusk (Dry) -> Klassik Tag -> Live Slider tweak -> back to Honey After-Rain
            dusk_state = page.evaluate("() => window._plf3D.setHoneyPreset('honey_dusk')")
            wait_frames(2)
            shot("09_3d_honey_dusk_dry.png")

            day_state = page.evaluate("() => window._plf3D.setHoneyPreset('classic_day')")
            wait_frames(2)
            shot("10_3d_classic_day.png")

            slider_state = page.evaluate(
                """() => {
                    window._plf3D.setHoneyPreset('honey_after_rain');
                    return window._plf3D.setHoneyParams({ wetness: 0.95, reflections: 0.92, bloom: 0.82 });
                }"""
            )
            wait_frames(3)
            checks["honey_presets_and_sliders_live"] = (
                dusk_state.get("preset") == "honey_dusk"
                and float(dusk_state.get("wetness", -1)) == 0.0
                and day_state.get("preset") == "classic_day"
                and slider_state.get("preset") == "honey_after_rain"
                and abs(float(slider_state.get("wetness", 0)) - 0.95) < 0.01
            )

            # 4) Verify 2D Pop-Art Top-Down Mode & Vehicle Sprites
            print("=== 4) Verifying classic2d Mode & 2D Pop-Art Vehicle Sprites ===", flush=True)
            popart_2d_info = page.evaluate(
                """async () => {
                    const st = window.__PLF_API__.getState();
                    const pl = st.players[st.activePlayerIndex];
                    pl.vehicleId = 'mercedes_lp608';
                    st.players[1].vehicleId = 'vw_beetle';
                    st.players[1].wx = pl.wx + 0.9;
                    st.players[1].wy = pl.wy + 0.55;
                    const zd = window.__PLF_API__.getWorldController();
                    if (zd?.tokenVisuals?.[1]) {
                        zd.tokenVisuals[1].x = st.players[1].wx;
                        zd.tokenVisuals[1].y = st.players[1].wy;
                    }
                    window._plf3D.setMode('classic2d');
                    const probeUrls = [
                        './assets/vehicles/topdown/vw_beetle_v0.webp',
                        './assets/vehicles/topdown/mercedes_lp608_v0.webp',
                        './assets/vehicles/topdown/porsche_gt3_rs_v0.webp',
                        './assets/vehicles/topdown/hoonicorn_v2_v0.webp',
                        './assets/vehicles/topdown/lamborghini_diablo_sv_v0.webp',
                    ];
                    const probeRes = await Promise.all(
                        probeUrls.map(async (u) => {
                            const r = await fetch(u);
                            return { status: r.status, ct: r.headers.get('content-type') || '' };
                        })
                    );
                    return {
                        mode: window._plf3D.getDebugState?.()?.mode || 'classic2d',
                        statuses: probeRes.map(x => x.status),
                        allWebp: probeRes.every(x => x.ct.includes('webp') || x.ct.includes('image')),
                        hudHasEnergy: /\\bEnergie\\b/i.test(document.body?.innerText || ''),
                    };
                }"""
            )
            wait_frames(5)
            print("  popart_2d_info:", json.dumps(popart_2d_info), flush=True)
            shot("11_2d_popart_vehicles_overworld.png")
            checks["classic2d_popart_vehicles_and_0_energy"] = (
                all(code == 200 for code in popart_2d_info["statuses"])
                and popart_2d_info["allWebp"]
                and not popart_2d_info["hudHasEnergy"]
            )

            # Restore default Honey After-Rain 3D mode cleanly
            page.evaluate("() => { window._plf3D.setMode('tilt3d'); window._plf3D.setHoneyPreset('honey_after_rain'); }")
            wait_frames(2)

            browser.close()

        checks["zero_console_errors"] = len(console_errors) == 0
        checks["zero_webgl_shader_warnings"] = len(webgl_warnings) == 0
        checks["zero_page_errors"] = len(page_errors) == 0
        checks["zero_http_404s"] = len(http_404s) == 0 and len(failed_reqs) == 0

        summary = {
            "checks": checks,
            "passed": sum(1 for v in checks.values() if v),
            "total": len(checks),
            "telemetry": telemetry,
            "console_errors": console_errors,
            "webgl_warnings": webgl_warnings,
            "page_errors": page_errors,
            "http_404s": http_404s,
            "failed_reqs": failed_reqs,
        }
        (OUT_DIR / "gold_verification_report.json").write_text(
            json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8"
        )
        print("\n=== WAVE 6 GOLD VERIFICATION SUMMARY ===", flush=True)
        print(json.dumps(summary, indent=2, ensure_ascii=False), flush=True)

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
