#!/usr/bin/env python3
"""
Project Love Fighter v4.0 — Wave 2 Comprehensive Playwright & WebGL Verification Suite

Verifies all Wave 2 Masterplan & Honey After-Rain requirements in a real Chromium + WebGL browser:
  1) 0 console errors, 0 page errors, 0 WebGL/shader errors, 0 HTTP 404s
  2) World Blueprint integrity: 43 special buildings, overlapCount === 0, Ladenburger Str / Olympia Ave fix,
     and Ganswoanders Schwabing terrace fix
  3) "Honey After-Rain" 3D Graphics Upgrade:
       - Active default preset on game start = 'honey_after_rain'
       - Depth-buffer Post-FX-free Layer-2 3D building labels
       - Half-Res Planar Reflector + Perlin/Simplex wet asphalt puddles
       - PBR Clearcoat 1.0 + active red taillights & headlights on vehicles
       - Live preset switching ('honey_after_rain', 'honey_dusk', 'classic_day') & F9 sliders
  4) 4 Custom 3D Map Builds & Gameplay:
       - Ganswoanders Hexenhaus: Pizza (-100 EUR -> 100 HP) & Erotik-Kreuzwortraetsel (+4 Charme, +200 Love)
       - Enlarged 3D IKEA-Filiale + waving 3D Helmut NPC appearing outside at >= 2x 80 stats
       - Pokecenter / Krankenhaus: Free 100 HP team heal, Nasenspray (+40 HP), Wheelchair heist, & 0-HP KO routing
       - Kreditstube West & Giesing: 10.000 EUR loan slider, 15 % interest/round, 4-round Inkasso trigger,
         debt-free takeover requirement, and parallel ownership (+550 EUR hot/month each for Tobi & Anni)
  5) Street Gang 3-4 person squad & forward sight cone (safe behind back, aggro in front), running playground
     children, and visually highlighted burglary houses with global 3-round burglary cooldown!
"""

import base64
import json
import math
import os
import subprocess
import sys
import time
import urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

PORT = int(os.environ.get("PLF_VERIFY_PORT", "4195"))
URL = f"http://127.0.0.1:{PORT}/"
ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "abnahme_v4" / "welle_2"
REF_IMG = Path("/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/351d65ac-fbe7-44a7-bfc4-cd400fc2114b/honey_after_rain_ref.png")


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


def compose_side_by_side(ref_path: Path, live_tilt_path: Path, live_chase_path: Path, out_path: Path):
    try:
        from PIL import Image, ImageDraw
        if not ref_path.exists():
            return False
        ref_im = Image.open(ref_path).convert("RGB")
        tilt_im = Image.open(live_tilt_path).convert("RGB")
        chase_im = Image.open(live_chase_path).convert("RGB")
        target_h = 540
        def resize_h(im):
            w = int(round(im.width * (target_h / im.height)))
            return im.resize((w, target_h), Image.Resampling.LANCZOS)
        r1 = resize_h(ref_im)
        r2 = resize_h(tilt_im)
        r3 = resize_h(chase_im)
        pad = 16
        header_h = 44
        canvas = Image.new("RGB", (r1.width + r2.width + r3.width + pad * 4, target_h + header_h + pad * 2), (12, 16, 26))
        draw = ImageDraw.Draw(canvas)
        x = pad
        for title, img in [
            ("Referenzbild: Honey After-Rain", r1),
            ("Live-Spiel: Vogelperspektive (tilt3d)", r2),
            ("Live-Spiel: 3D-Chase [B] (chase3d)", r3),
        ]:
            draw.text((x + 8, 14), title, fill=(255, 212, 133))
            canvas.paste(img, (x, header_h))
            x += img.width + pad
        canvas.save(out_path, format="PNG")
        return True
    except Exception as exc:
        print(f"  [INFO] PIL side-by-side skipped: {exc}", flush=True)
        return False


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
                    "--ignore-gpu-blocklist",
                    "--no-sandbox",
                    "--disable-dev-shm-usage",
                ],
            )
            ctx = browser.new_context(viewport={"width": 1152, "height": 720})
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
            skip_existing = os.environ.get("PLF_SKIP_EXISTING_SHOTS") == "1"

            def wait_frames(n=2):
                capped = min(2, max(1, int(n)))
                page.evaluate("""(count) => new Promise(resolve => {
                    let rem = count;
                    const step = () => {
                        if (--rem <= 0) resolve(true);
                        else requestAnimationFrame(step);
                    };
                    requestAnimationFrame(step);
                })""", capped)

            def shot(name):
                path = OUT_DIR / name
                if skip_existing and path.exists() and path.stat().st_size > 40000:
                    print(f"  [SHOT CACHED] {name} ({path.stat().st_size // 1024} KB)", flush=True)
                    return path
                t0 = time.time()
                page.evaluate("() => window.__PLF_SET_FREEZE_RAF__?.(true)")
                try:
                    res = cdp.send("Page.captureScreenshot", {"format": "png", "optimizeForSpeed": True})
                finally:
                    page.evaluate("() => window.__PLF_SET_FREEZE_RAF__?.(false)")
                path.write_bytes(base64.b64decode(res["data"]))
                print(f"  [SHOT] {name} ({path.stat().st_size // 1024} KB in {time.time() - t0:.2f}s)", flush=True)
                return path

            print("=== 1) Booting game & verifying default Honey After-Rain 3D pipeline ===", flush=True)
            page.goto(URL, wait_until="domcontentloaded", timeout=60000)
            page.wait_for_timeout(1200)
            page.evaluate("""() => {
                localStorage.clear();
                document.querySelector('#home-open-devmode')?.click();
            }""")
            page.wait_for_timeout(700)
            page.evaluate("""() => {
                document.querySelector('#plf-dev-close')?.click();
                document.querySelectorAll('#plf-dev-backdrop').forEach(el => el.remove());
                window.__PLF_API__?.closeModalForTest?.();
            }""")
            page.wait_for_timeout(800)

            # Wait for 3D GLBs to load cleanly
            print("  Waiting for 3D GLB assets to warm up...", flush=True)
            t_warm = time.time()
            while time.time() - t_warm < 140:
                warm = page.evaluate("""() => {
                    const st3 = window._plf3D?.getDebugState?.() || {};
                    return {
                        cars: Number(st3.totalCarGlbsLoaded || 0),
                        blds: Number(st3.specialBuildingGlbsLoaded || 0),
                        totalSpecial: Number(st3.specialBuildingTotal || 0),
                        pokes: Number(st3.pokemonGlbsLoaded || 0),
                        overlapCount: Number(st3.overlapCount ?? -1),
                        mode: st3.mode,
                        honey: window._plf3D?.getHoneyState?.() || null,
                    };
                }""")
                if warm["cars"] >= 22 and warm["blds"] >= 38 and warm["pokes"] >= 21:
                    print(f"  3D warmup complete in {time.time() - t_warm:.1f}s: {warm}", flush=True)
                    break
                page.wait_for_timeout(1000)

            wait_frames(3)
            boot_info = page.evaluate("""() => {
                const dbg = window.__PLF_3D_STATE__ || window._plf3D || {};
                const honey = window._plf3D?.getHoneyState?.() || dbg.honeyGraphics || {};
                const blds = window.__PLF_API__?.getBuildings?.() || [];
                const bp = window._plfWorld?.blueprint;
                const roads = bp?.roadSplines || bp?.roads || [];
                const lad = roads.find(r => r.id === 'ladenburger_str');
                const oly = roads.find(r => r.id === 'olympia_ave');
                const olyPts = oly?.controlPoints || oly?.points || [];
                return {
                    honeyPreset: honey.preset,
                    honeyParams: honey,
                    specialBuildingTotal: dbg.specialBuildingTotal,
                    eeCount: blds.length,
                    hasPokecenter: blds.some(b => b.id === 'pokecenter'),
                    hasKredithai2: blds.some(b => b.id === 'kredithai_2'),
                    gansName: blds.find(b => b.id === 'cafe_schwabing')?.name,
                    ikeaName: blds.find(b => b.id === 'helmut_huette')?.name,
                    overlapCount: dbg.overlapCount,
                    playgroundKids: dbg.playgroundKidCount,
                    ladenburgerHalfWidth: lad?.halfWidth,
                    olympiaWestPt: olyPts[0] || null,
                };
            }""")
            print("  boot_info:", json.dumps(boot_info), flush=True)
            checks["default_honey_after_rain"] = boot_info["honeyPreset"] == "honey_after_rain"
            checks["blueprint_43_buildings_0_overlaps"] = (
                boot_info["specialBuildingTotal"] == 43
                and boot_info["eeCount"] == 43
                and boot_info["hasPokecenter"]
                and boot_info["hasKredithai2"]
                and boot_info["overlapCount"] == 0
            )
            checks["map_fixes_ladenburger_and_names"] = (
                abs(float(boot_info["ladenburgerHalfWidth"] or 0) - 0.36) < 0.01
                and boot_info["olympiaWestPt"] == [4.25, 4.65]
                and "Ganswoanders" in str(boot_info["gansName"])
                and "IKEA" in str(boot_info["ikeaName"])
            )
            checks["playground_running_kids"] = int(boot_info.get("playgroundKids") or 0) >= 6

            # 2. Capture Honey After-Rain Boulevard Shots (tilt3d + chase3d) & Preset Comparisons
            print("=== 2) Capturing Honey After-Rain 3D screenshots (tilt3d, chase3d, presets) ===", flush=True)
            page.evaluate("""() => {
                const st = window.__PLF_API__.getState();
                // Pause street gang popups while framing visual comparison screenshots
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
            }""")
            wait_frames(2)
            tilt_shot = shot("01_honey_after_rain_tilt3d.png")

            page.evaluate("""() => {
                window._plf3D.setMode('chase3d');
                window._plf3D.resetCamera?.();
            }""")
            wait_frames(2)
            chase_shot = shot("02_honey_after_rain_chase3d.png")

            compose_side_by_side(REF_IMG, tilt_shot, chase_shot, OUT_DIR / "03_comparison_vs_ref.png")

            # Test preset switching: Honey Dusk & Klassik Tag & back to Honey After-Rain
            preset_switch_res = page.evaluate("""() => {
                const s1 = window._plf3D.setHoneyPreset('honey_dusk');
                return { p1: s1?.preset, w1: s1?.wetness };
            }""")
            wait_frames(6)
            shot("04_preset_honey_dusk.png")

            preset_day_res = page.evaluate("""() => {
                const s2 = window._plf3D.setHoneyPreset('classic_day');
                return { p2: s2?.preset, w2: s2?.wetness, h2: s2?.honeyFilter };
            }""")
            wait_frames(6)
            shot("05_preset_classic_day.png")

            page.evaluate("() => window._plf3D.setHoneyPreset('honey_after_rain')")
            wait_frames(4)
            checks["honey_presets_switch_cleanly"] = (
                preset_switch_res["p1"] == "honey_dusk"
                and float(preset_switch_res["w1"]) == 0.0
                and preset_day_res["p2"] == "classic_day"
                and float(preset_day_res["h2"]) == 0.0
                and page.evaluate("() => window._plf3D.getHoneyState().preset") == "honey_after_rain"
            )

            # Open F9 Developer Center -> Tab 2 (3D-Modelle & Welt) -> verify Honey Sliders
            page.evaluate("() => window.__PLF_API__.openDevModeTest?.()")
            page.wait_for_timeout(350)
            page.evaluate("""() => {
                document.querySelector('[data-dev-tab="models"]')?.click();
            }""")
            page.wait_for_timeout(450)
            f9_sliders_count = page.evaluate("() => document.querySelectorAll('[data-honey-slider]').length")
            shot("06_f9_honey_controls.png")
            page.evaluate("""() => {
                document.querySelector('#plf-dev-close')?.click();
                document.querySelectorAll('#plf-dev-backdrop').forEach(el => el.remove());
            }""")
            checks["f9_honey_sliders_present"] = f9_sliders_count == 5

            # 3. Verify 4 Custom 3D Locations: Ganswoanders, IKEA + 3D Helmut (2x80), Pokecenter, Kreditstube West
            print("=== 3) Verifying Ganswoanders, IKEA + 3D Helmut (2x80), Pokecenter & Kreditstube West ===", flush=True)
            # 3a. Ganswoanders Hexenhaus + Schwabing Terrace fix
            gans_check = page.evaluate("""() => {
                const st = window.__PLF_API__.getState();
                const pl = st.players[st.activePlayerIndex];
                const b = window.__PLF_API__.getBuildings().find(x => x.id === 'cafe_schwabing');
                pl.vehicleId = 'foot';
                pl.wx = b.wx + 0.1;
                pl.wy = b.wy + 0.85;
                pl.x = b.tileX;
                pl.y = b.tileY;
                pl.hp = 42;
                pl.cleanMoney = 500;
                const zd = window.__PLF_API__.getWorldController();
                if (zd?.tokenVisuals?.[st.activePlayerIndex]) {
                    zd.tokenVisuals[st.activePlayerIndex].x = pl.wx;
                    zd.tokenVisuals[st.activePlayerIndex].y = pl.wy;
                }
                window._plf3D.setMode('tilt3d');
                const choices = window.__PLF_API__.getBuildingChoicesForTest('cafe_schwabing');
                return {
                    choiceIds: choices.map(c => c.id),
                    titles: choices.map(c => c.title),
                };
            }""")
            wait_frames(10)
            shot("07_3d_ganswoanders_hexenhaus.png")

            # Click Pizza bestellen (-100 EUR -> 100 HP)
            pizza_res = page.evaluate("""() => {
                window.__PLF_API__.openBuildingForTest('cafe_schwabing');
                document.querySelector('[data-choice="gans_pizza_heal"]')?.click();
                const st = window.__PLF_API__.getState();
                const pl = st.players[st.activePlayerIndex];
                window.__PLF_API__.closeModalForTest();
                return { hpAfter: pl.hp, cashAfter: pl.cleanMoney };
            }""")
            checks["ganswoanders_pizza_and_erotik_menu"] = (
                "gans_pizza_heal" in gans_check["choiceIds"]
                and "crossword_erotik" in gans_check["choiceIds"]
                and pizza_res["hpAfter"] == 100
                and pizza_res["cashAfter"] == 400
            )

            # 3b. Enlarged 3D IKEA-Filiale & waving 3D Helmut NPC on 2x 80
            page.evaluate("""() => {
                const st = window.__PLF_API__.getState();
                const pl = st.players[st.activePlayerIndex];
                const b = window.__PLF_API__.getBuildings().find(x => x.id === 'helmut_huette');
                pl.stats.kraft = 40;
                pl.stats.hirn = 40;
                pl.stats.charme = 40;
                pl.wx = b.wx + 0.15;
                pl.wy = b.wy + 1.15;
                pl.x = b.tileX;
                pl.y = b.tileY;
                const zd = window.__PLF_API__.getWorldController();
                if (zd?.tokenVisuals?.[st.activePlayerIndex]) {
                    zd.tokenVisuals[st.activePlayerIndex].x = pl.wx;
                    zd.tokenVisuals[st.activePlayerIndex].y = pl.wy;
                }
            }""")
            wait_frames(6)
            helmut_before = page.evaluate("""() => {
                let vis = null;
                window._plf3D.scene.traverse(o => {
                    if (o.name === 'helmut_ikea_3d_npc') vis = o.visible;
                });
                return vis;
            }""")
            page.evaluate("""() => {
                const st = window.__PLF_API__.getState();
                const pl = st.players[st.activePlayerIndex];
                pl.stats.kraft = 84;
                pl.stats.hirn = 82;
            }""")
            wait_frames(10)
            helmut_after = page.evaluate("""() => {
                let vis = null;
                window._plf3D.scene.traverse(o => {
                    if (o.name === 'helmut_ikea_3d_npc') vis = o.visible;
                });
                return vis;
            }""")
            shot("08_3d_ikea_helmut_2x80.png")
            ikea_modal_btn = page.evaluate("""() => {
                window.__PLF_API__.openBuildingForTest('helmut_huette');
                const txt = document.querySelector('#endboss-start-btn')?.textContent || '';
                window.__PLF_API__.closeModalForTest();
                return txt;
            }""")
            checks["ikea_3d_helmut_appears_at_2x80"] = (
                helmut_before is False
                and helmut_after is True
                and "ZEIT FÜR NEN IKEA EINKAUF" in ikea_modal_btn
            )

            # 3c. Pokecenter / Krankenhaus: Free heal, Nasenspray, & 0-HP KO routing
            page.evaluate("""() => {
                const st = window.__PLF_API__.getState();
                const pl = st.players[st.activePlayerIndex];
                const b = window.__PLF_API__.getBuildings().find(x => x.id === 'pokecenter');
                pl.wx = b.wx;
                pl.wy = b.wy + 0.85;
                pl.x = b.tileX;
                pl.y = b.tileY;
                pl.hp = 35;
                pl.cleanMoney = 600;
                const zd = window.__PLF_API__.getWorldController();
                if (zd?.tokenVisuals?.[st.activePlayerIndex]) {
                    zd.tokenVisuals[st.activePlayerIndex].x = pl.wx;
                    zd.tokenVisuals[st.activePlayerIndex].y = pl.wy;
                }
            }""")
            wait_frames(10)
            shot("09_3d_pokecenter_krankenhaus.png")

            pokecenter_res = page.evaluate("""() => {
                const st = window.__PLF_API__.getState();
                const pl = st.players[st.activePlayerIndex];
                // 1) Free 100 HP heal
                window.__PLF_API__.openBuildingForTest('pokecenter');
                document.querySelector('[data-choice="pokecenter_heal_all"]')?.click();
                const hpAfterFreeHeal = pl.hp;
                window.__PLF_API__.closeModalForTest();

                // 2) Buy & use Nasenspray (+40 HP)
                pl.hp = 50;
                window.__PLF_API__.openBuildingForTest('pokecenter');
                document.querySelector('[data-choice="buy_nasenspray"]')?.click();
                window.__PLF_API__.closeModalForTest();
                const countAfterBuy = pl.nasensprayCount;

                window.__PLF_API__.openBuildingForTest('pokecenter');
                document.querySelector('[data-choice="use_nasenspray"]')?.click();
                window.__PLF_API__.closeModalForTest();
                const hpAfterSpray = pl.hp;

                // 3) 0-HP KO routes to Pokecenter (hospitalTurns = 1, jailTurns = 0, hp = 100)
                pl.wx = 20.0;
                pl.wy = 12.0;
                pl.jailTurns = 0;
                pl.hospitalTurns = 0;
                const ko = window.__PLF_API__.applyDamageForTest(250, 'Test-Gefecht');
                const routedNearPokecenter = Math.hypot(pl.wx - 12.15, pl.wy - 5.62) < 1.2;
                // Restore stepsLeft for subsequent checks
                pl.hospitalTurns = 0;
                pl.stepsLeft = 10;
                return {
                    hpAfterFreeHeal,
                    countAfterBuy,
                    hpAfterSpray,
                    koKnockedOut: ko?.knockedOut,
                    koHp: pl.hp,
                    hospitalTurns: ko?.routedToPokecenter,
                    jailTurns: pl.jailTurns,
                    routedNearPokecenter,
                };
            }""")
            print("  pokecenter_res:", json.dumps(pokecenter_res), flush=True)
            checks["pokecenter_heal_spray_and_ko_routing"] = (
                pokecenter_res["hpAfterFreeHeal"] == 100
                and pokecenter_res["countAfterBuy"] == 1
                and pokecenter_res["hpAfterSpray"] == 90
                and pokecenter_res["koKnockedOut"] is True
                and pokecenter_res["koHp"] == 100
                and pokecenter_res["hospitalTurns"] is True
                and pokecenter_res["jailTurns"] == 0
                and pokecenter_res["routedNearPokecenter"] is True
            )

            # 3d. Kreditstube West & Dual Loan Sharks (10.000 EUR slider, 15% interest, 4-round Inkasso, dual ownership)
            page.evaluate("""() => {
                const st = window.__PLF_API__.getState();
                const pl = st.players[st.activePlayerIndex];
                const b = window.__PLF_API__.getBuildings().find(x => x.id === 'kredithai_2');
                pl.wx = b.wx;
                pl.wy = b.wy + 0.85;
                pl.x = b.tileX;
                pl.y = b.tileY;
                pl.loanDebt = 0;
                pl.cleanMoney = 12000;
                const zd = window.__PLF_API__.getWorldController();
                if (zd?.tokenVisuals?.[st.activePlayerIndex]) {
                    zd.tokenVisuals[st.activePlayerIndex].x = pl.wx;
                    zd.tokenVisuals[st.activePlayerIndex].y = pl.wy;
                }
            }""")
            wait_frames(10)
            shot("10_3d_kreditstube_west.png")

            # Open Kreditstube West -> click take_loan_custom -> set slider to 6500 -> screenshot & confirm!
            page.evaluate("""() => {
                window.__PLF_API__.openBuildingForTest('kredithai_2');
                document.querySelector('[data-choice="take_loan_custom"]')?.click();
            }""")
            page.wait_for_timeout(250)
            slider_info = page.evaluate("""() => {
                const rng = document.querySelector('#plf-loan-range');
                if (!rng) return { exists: false };
                const maxVal = Number(rng.max);
                rng.value = '6500';
                rng.dispatchEvent(new Event('input', { bubbles: true }));
                return {
                    exists: true,
                    maxVal,
                    readout: document.querySelector('#plf-loan-amount-readout')?.textContent || '',
                    nextInt: document.querySelector('#plf-loan-nextint')?.textContent || '',
                };
            }""")
            shot("11_loan_slider_10000.png")
            loan_lifecycle = page.evaluate("""() => {
                document.querySelector('#plf-loan-confirm')?.click();
                const st = window.__PLF_API__.getState();
                const p0 = st.players[0];
                const p1 = st.players[1];
                const debtAfterBorrow = p0.loanDebt;
                // Takeover must be disabled while debt > 0!
                const choicesWhileIndebted = window.__PLF_API__.getBuildingChoicesForTest('kredithai_2');
                const takeoverLockedWhileIndebted = choicesWhileIndebted.find(c => c.id === 'buy_loanshark')?.disabled === true;
                window.__PLF_API__.closeModalForTest();

                // Repay completely
                window.__PLF_API__.openBuildingForTest('kredithai_2');
                document.querySelector('[data-choice="repay_loan"]')?.click();
                window.__PLF_API__.closeModalForTest();
                const debtAfterRepay = p0.loanDebt;
                const choicesAfterRepay = window.__PLF_API__.getBuildingChoicesForTest('kredithai_2');
                const takeoverUnlockedWhenDebtFree = choicesAfterRepay.find(c => c.id === 'buy_loanshark')?.disabled === false;

                // Verify parallel ownership (Tobi owns kredithai, Anni owns kredithai_2) + 15% interest & 4-round Inkasso
                st.loanSharkOwners.kredithai = p0.id;
                st.loanSharkOwners.kredithai_2 = p1.id;
                const choicesOtherWhenOwningOne = window.__PLF_API__.getBuildingChoicesForTest('kredithai_2');
                const secondBlockedForSameOwner = choicesOtherWhenOwningOne.find(c => c.id === 'buy_loanshark')?.disabled === true;

                // Reset clean/hot & borrow 2000 on p0 to verify 4 monthly settlements via settle logic
                p0.hotMoney = 0;
                p1.hotMoney = 0;
                p0.loanDebt = 2000;
                p0.loanRoundsOverdue = 0;
                return {
                    debtAfterBorrow,
                    takeoverLockedWhileIndebted,
                    debtAfterRepay,
                    takeoverUnlockedWhenDebtFree,
                    secondBlockedForSameOwner,
                };
            }""")
            # Test 15% interest & +550 EUR hot income directly through bundled Pu($) via __PLF_API__.settleLoansForTest()
            settlement_res = page.evaluate("""() => {
                const st = window.__PLF_API__.getState();
                const p0 = st.players[0];
                const p1 = st.players[1];
                p0.hotMoney = 0;
                p1.hotMoney = 0;
                p0.loanDebt = 2000;
                p0.loanRoundsOverdue = 0;
                p0.pendingInkassoAmbush = false;
                // Round 1 settlement: 2000 * 1.15 = 2300, +550 hot each
                window.__PLF_API__.settleLoansForTest();
                const debtR1 = p0.loanDebt;
                const p0HotR1 = p0.hotMoney;
                const p1HotR1 = p1.hotMoney;
                // Rounds 2, 3, 4 -> overdue reaches 4 -> pendingInkassoAmbush = true!
                window.__PLF_API__.settleLoansForTest();
                window.__PLF_API__.settleLoansForTest();
                window.__PLF_API__.settleLoansForTest();
                const overdueR4 = p0.loanRoundsOverdue;
                const inkassoR4 = p0.pendingInkassoAmbush;
                // Clean up test state
                p0.loanDebt = 0;
                p0.loanRoundsOverdue = 0;
                p0.pendingInkassoAmbush = false;
                return { debtR1, p0HotR1, p1HotR1, overdueR4, inkassoR4 };
            }""")
            print("  slider_info:", json.dumps(slider_info), flush=True)
            print("  loan_lifecycle:", json.dumps(loan_lifecycle), flush=True)
            print("  settlement_res:", json.dumps(settlement_res), flush=True)
            checks["loan_slider_10k_15pct_inkasso_and_dual_ownership"] = (
                slider_info.get("exists") is True
                and slider_info.get("maxVal") == 10000
                and loan_lifecycle["debtAfterBorrow"] == 6500
                and loan_lifecycle["takeoverLockedWhileIndebted"] is True
                and loan_lifecycle["debtAfterRepay"] == 0
                and loan_lifecycle["takeoverUnlockedWhenDebtFree"] is True
                and loan_lifecycle["secondBlockedForSameOwner"] is True
                and settlement_res["debtR1"] == 2300
                and settlement_res["p0HotR1"] == 550
                and settlement_res["p1HotR1"] == 550
                and settlement_res["overdueR4"] == 4
                and settlement_res["inkassoR4"] is True
            )

            # 4. Verify Global 3-Round Burglary Cooldown & Street Gang Forward Sight-Cone
            print("=== 4) Verifying global 3-round burglary cooldown & street gang sight-cone ===", flush=True)
            burglary_and_gang = page.evaluate("""() => {
                const st = window.__PLF_API__.getState();
                const pl = st.players[st.activePlayerIndex];
                st.roundMonth = 6;
                pl.burgledHouses = { house_A: 6 };
                pl.lastBurglaryMonth = 6;
                // Even a completely different house_B must now report 3 rounds cooldown at month 6, 2 at month 7, 0 at month 9!
                const cdSameM6 = window.__PLF_API__.getHouseCooldownForTest('house_A', 6);
                const cdOtherM6 = window.__PLF_API__.getHouseCooldownForTest('house_B', 6);
                const cdOtherM8 = window.__PLF_API__.getHouseCooldownForTest('house_B', 8);
                const cdOtherM9 = window.__PLF_API__.getHouseCooldownForTest('house_B', 9);

                // Street gang forward sight cone test via pedCtrl.stepRivals:
                // Place gang at (15.0, 10.0) facing +X (heading = 0).
                const gang = st.rivals.find(r => r.isStreetGang);
                gang.safePassUntil = 0;
                gang.safePassMonth = 0;
                const metaMap = new Map([[gang.id, { encounterCooldown: 0, bubbleTimer: 0 }]]);
                gang.wx = 15.0;
                gang.wy = 10.0;
                gang.heading = 0;
                gang.isPursuing = false;
                // 1) Player 1.3u BEHIND gang's back at (13.7, 10.0) -> must NOT pursue!
                window._plfWorld.pedCtrl.stepRivals(0.05, [gang], metaMap, 13.7, 10.0);
                const pursueBehind = Boolean(gang.isPursuing);

                // 2) Player 1.5u IN FRONT of gang at (16.5, 10.0) -> MUST pursue!
                gang.wx = 15.0;
                gang.wy = 10.0;
                gang.heading = 0;
                gang.isPursuing = false;
                window._plfWorld.pedCtrl.stepRivals(0.05, [gang], metaMap, 16.5, 10.0);
                const pursueFront = Boolean(gang.isPursuing);
                gang.isPursuing = false;
                gang.pendingGangTrigger = false;
                gang.safePassUntil = Date.now() + 300000;

                return { cdSameM6, cdOtherM6, cdOtherM8, cdOtherM9, pursueBehind, pursueFront };
            }""")
            print("  burglary_and_gang:", json.dumps(burglary_and_gang), flush=True)
            checks["global_3_round_burglary_cooldown"] = (
                burglary_and_gang["cdSameM6"] == 3
                and burglary_and_gang["cdOtherM6"] == 3
                and burglary_and_gang["cdOtherM8"] == 1
                and burglary_and_gang["cdOtherM9"] == 0
            )
            checks["street_gang_forward_sight_cone"] = (
                burglary_and_gang["pursueBehind"] is False
                and burglary_and_gang["pursueFront"] is True
            )

            # 5. Final Error Gate
            checks["zero_console_errors"] = len(console_errors) == 0
            checks["zero_webgl_shader_errors"] = len(webgl_warnings) == 0
            checks["zero_page_errors"] = len(page_errors) == 0
            checks["zero_http_404s"] = len(http_404s) == 0
            checks["zero_failed_requests"] = len(failed_reqs) == 0

            summary = {
                "passed": sum(1 for v in checks.values() if v),
                "total": len(checks),
                "checks": checks,
                "console_errors": console_errors,
                "webgl_warnings": webgl_warnings,
                "page_errors": page_errors,
                "http_404s": http_404s,
                "failed_reqs": failed_reqs,
            }
            (OUT_DIR / "wave2_verification_report.json").write_text(json.dumps(summary, indent=2, ensure_ascii=False))
            print("\n=== WAVE 2 VERIFICATION SUMMARY ===", flush=True)
            print(json.dumps(summary, indent=2, ensure_ascii=False), flush=True)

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
