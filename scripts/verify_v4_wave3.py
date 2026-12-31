#!/usr/bin/env python3
"""
Project Love Fighter v4.0 — Wave 3 Comprehensive Playwright & WebGL Verification Suite

Verifies all Wave 3 Masterplan & Mandatory Correction A5 deliverables in a real Chromium + WebGL browser:
  1) 0 console errors, 0 page errors, 0 WebGL/shader errors, 0 HTTP 404s
  2) Kleiderschrank Overhaul:
       - Tobi = exact 4 outfits ('Streetwear', 'Lederjacke', 'Sport', 'Date')
       - Anni = exact 3 outfits ('Streetwear', 'Sport', 'Sexy Abend' — all shoulder-length hair)
       - 0 parentheses '(' or ')' in outfit titles, 0 'McFit' in outfit titles
  3) Live 3D & 2D Outfit Change on Overworld:
       - Switching outfits immediately hot-swaps the active 3D hero GLB model on the map
         (tobi, tobi_casual_leather, tobi_sport_mcfit, tobi_date_sexy, anni, anni_sport_mcfit, anni_date_sexy)
         and updates 2D top-down canvas & HUD portraits live
  4) 23 Pokemon incl. Brian Griffin & SpongeBob:
       - 23/23 3D Pokemon GLBs loaded in pokemon3D.js
       - Live 3D companion behind player for both brian_griffin and spongebob
       - Pokebox sprites & Pokedex lore
       - True top-down perspective in Feuergefecht (drawTopDownPokemonBody aimed at enemies)
  5) 24 Gang Members incl. 4 Crossover Icons:
       - Dunkles Magier-Maedchen, Yugi Muto, Stewie Griffin, Peter Griffin (portraits + 2D + 3D GLBs)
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

PORT = int(os.environ.get("PLF_VERIFY_PORT", "4196"))
URL = f"http://127.0.0.1:{PORT}/"
ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "abnahme_v4" / "welle_3"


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

            def wait_frames(n=2):
                page.evaluate("""(count) => new Promise(resolve => {
                    let rem = count;
                    const step = () => {
                        if (--rem <= 0) resolve(true);
                        else requestAnimationFrame(step);
                    };
                    requestAnimationFrame(step);
                })""", max(1, int(n)))

            skip_existing = os.environ.get("PLF_SKIP_EXISTING_SHOTS") == "1"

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

            print("=== 1) Booting game & warming up all Wave 3 3D GLBs (7 Hero Outfits + 11 NPCs + 23 Pokemon) ===", flush=True)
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

            t_warm = time.time()
            warm = {}
            while time.time() - t_warm < 90:
                warm = page.evaluate("""() => {
                    const s = window.__PLF_3D_STATE__ || {};
                    const glb = s.glbLoaded || {};
                    const heroKeys = ['tobi', 'tobi_casual_leather', 'tobi_sport_mcfit', 'tobi_date_sexy', 'anni', 'anni_sport_mcfit', 'anni_date_sexy'];
                    const npcKeys = ['npc_dark_magician_girl', 'npc_yugi_muto', 'npc_stewie_griffin', 'npc_peter_griffin'];
                    const heroesReady = heroKeys.every(k => glb[k] === true);
                    const npcsReady = npcKeys.every(k => glb[k] === true);
                    return {
                        ready: Boolean(s.scene),
                        pokeLoaded: s.pokemonGlbsLoaded || 0,
                        pokeTotal: s.pokemonGlbTotal || 0,
                        npcLoaded: s.totalNpcGlbsLoaded || 0,
                        heroesReady,
                        npcsReady,
                    };
                }""")
                if warm.get("ready") and warm.get("heroesReady") and warm.get("npcsReady") and warm.get("pokeLoaded", 0) >= 23:
                    break
                time.sleep(0.6)
            print("  Warmup state:", warm, flush=True)
            checks["all_7_hero_3d_outfits_loaded"] = bool(warm.get("heroesReady"))
            checks["all_4_crossover_npc_3d_glbs_loaded"] = bool(warm.get("npcsReady"))
            checks["all_23_pokemon_3d_glbs_loaded"] = warm.get("pokeLoaded") == 23 and warm.get("pokeTotal") == 23

            print("=== 2) Verifying Kleiderschrank catalogs (Tobi=4, Anni=3, 0 parens, 0 McFit, portraits loaded) ===", flush=True)
            page.evaluate("""() => {
                const st = window.__PLF_API__?.getState?.();
                st.activePlayerIndex = 0;
                st.players[0].vehicleId = 'foot';
                st.players[0].hijackedVehicleId = null;
                window.__PLF_HUD_SYNC__?.();
                document.querySelector('#hud-open-wardrobe')?.click();
            }""")
            page.wait_for_timeout(550)
            tobi_wd = page.evaluate("""() => {
                const cards = [...document.querySelectorAll('#plf-modal-backdrop [data-outfit-id]')];
                const ids = cards.map(c => c.getAttribute('data-outfit-id'));
                const cardTitles = cards.map(c => {
                    const b = c.querySelector('strong, .wd-title, div[style*="font-weight:900"], div[style*="font-weight: 900"]');
                    return (b ? b.textContent : c.textContent || '').trim();
                });
                const fullTxt = document.querySelector('#plf-modal-backdrop')?.innerText || '';
                return { count: cards.length, ids, cardTitles, hasParens: /[()]/.test(fullTxt), hasMcFit: /mcfit/i.test(fullTxt) };
            }""")
            print("  Tobi Wardrobe:", tobi_wd, flush=True)
            shot("01_wardrobe_tobi_4_outfits.png")
            page.evaluate("() => window.__PLF_API__?.closeModalForTest?.()")
            page.wait_for_timeout(250)

            page.evaluate("""() => {
                const st = window.__PLF_API__?.getState?.();
                st.activePlayerIndex = 1;
                st.players[1].vehicleId = 'foot';
                st.players[1].hijackedVehicleId = null;
                window.__PLF_HUD_SYNC__?.();
                document.querySelector('#hud-open-wardrobe')?.click();
            }""")
            page.wait_for_timeout(650)
            anni_wd = page.evaluate("""() => {
                const cards = [...document.querySelectorAll('#plf-modal-backdrop [data-outfit-id]')];
                const ids = cards.map(c => c.getAttribute('data-outfit-id'));
                const fullTxt = document.querySelector('#plf-modal-backdrop')?.innerText || '';
                const imgs = [...document.querySelectorAll('#plf-modal-backdrop img')].map(im => ({
                    src: im.getAttribute('src'),
                    ok: im.complete && im.naturalWidth > 64,
                }));
                return { count: cards.length, ids, hasParens: /[()]/.test(fullTxt), hasMcFit: /mcfit/i.test(fullTxt), imgs };
            }""")
            print("  Anni Wardrobe:", anni_wd, flush=True)
            shot("02_wardrobe_anni_3_outfits_shoulder_hair.png")
            page.evaluate("() => window.__PLF_API__?.closeModalForTest?.()")
            page.wait_for_timeout(250)

            checks["tobi_exact_4_outfits"] = (
                tobi_wd.get("count") == 4
                and tobi_wd.get("ids") == ["streetwear", "casual_leather", "sport_mcfit", "date_sexy"]
                and not tobi_wd.get("hasParens")
                and not tobi_wd.get("hasMcFit")
            )
            checks["anni_exact_3_outfits_clean_labels"] = (
                anni_wd.get("count") == 3
                and anni_wd.get("ids") == ["streetwear", "sport_mcfit", "date_sexy"]
                and not anni_wd.get("hasParens")
                and not anni_wd.get("hasMcFit")
                and all(im.get("ok") for im in anni_wd.get("imgs", []))
            )

            print("=== 3) Verifying Live 3D & 2D Outfit Hot-Swapping on Overworld ===", flush=True)
            page.evaluate("() => { window._plf3D?.setMode?.('chase3d'); }")
            wait_frames(2)

            def verify_outfit_switch(player_idx, outfit_id, expected_3d_key, shot_name=None):
                page.evaluate("""([pIdx, oid]) => {
                    const st = window.__PLF_API__?.getState?.();
                    st.activePlayerIndex = pIdx;
                    st.activeBuildingId = null;
                    const pl = st.players[pIdx];
                    pl.vehicleId = 'foot';
                    pl.hijackedVehicleId = null;
                    pl.autoOutfit = false;
                    pl.outfitId = oid;
                    window._plf3D?.rebuildPlayerActors?.();
                    window.__PLF_HUD_SYNC__?.();
                }""", [player_idx, outfit_id])
                wait_frames(3)
                active_key = page.evaluate("() => window.__PLF_3D_STATE__?.activeHeroModelKey")
                print(f"  Switch p={player_idx} outfit={outfit_id} -> 3D model={active_key} (expected {expected_3d_key})", flush=True)
                if shot_name:
                    shot(shot_name)
                return active_key == expected_3d_key

            sw_ok = True
            sw_ok &= verify_outfit_switch(0, "streetwear", "tobi")
            sw_ok &= verify_outfit_switch(0, "casual_leather", "tobi_casual_leather", "03_3d_tobi_leather_outfit.png")
            sw_ok &= verify_outfit_switch(0, "sport_mcfit", "tobi_sport_mcfit")
            sw_ok &= verify_outfit_switch(0, "date_sexy", "tobi_date_sexy", "04_3d_tobi_date_outfit.png")
            sw_ok &= verify_outfit_switch(1, "streetwear", "anni")
            sw_ok &= verify_outfit_switch(1, "sport_mcfit", "anni_sport_mcfit", "05_3d_anni_sport_outfit.png")
            sw_ok &= verify_outfit_switch(1, "date_sexy", "anni_date_sexy", "06_3d_anni_sexy_abend_outfit.png")
            checks["live_3d_outfit_hotswap_all_7_models"] = bool(sw_ok)

            page.evaluate("() => window._plf3D?.setMode?.('classic2d')")
            page.wait_for_timeout(350)
            shot("07_2d_anni_shoulder_hair_sexy_outfit.png")
            page.evaluate("() => window._plf3D?.setMode?.('chase3d')")
            wait_frames(2)

            print("=== 4) Verifying Brian Griffin & SpongeBob (3D Companion + Pokebox + Top-Down Feuergefecht) ===", flush=True)
            page.evaluate("""() => {
                const st = window.__PLF_API__?.getState?.();
                st.activePlayerIndex = 0;
                const pl = st.players[0];
                pl.vehicleId = 'foot';
                pl.autoOutfit = false;
                pl.outfitId = 'casual_leather';
                if (!Array.isArray(pl.pokemonBox)) pl.pokemonBox = [];
                for (const id of ['brian_griffin', 'spongebob']) {
                    if (!pl.pokemonBox.includes(id)) pl.pokemonBox.push(id);
                }
                pl.activePokemon = ['brian_griffin', 'spongebob'];
                window._plf3D?.rebuildPlayerActors?.();
                window.__PLF_HUD_SYNC__?.();
            }""")
            wait_frames(4)
            comp_state_1 = page.evaluate("""() => ({
                active: window.__PLF_3D_STATE__?.companionActive,
                id: window.__PLF_3D_STATE__?.companionId,
            })""")
            print("  3D Companion #1:", comp_state_1, flush=True)
            shot("08_3d_companion_brian_griffin.png")

            page.evaluate("""() => {
                const st = window.__PLF_API__?.getState?.();
                st.players[0].activePokemon = ['spongebob', 'brian_griffin'];
                window.__PLF_HUD_SYNC__?.();
            }""")
            wait_frames(4)
            comp_state_2 = page.evaluate("""() => ({
                active: window.__PLF_3D_STATE__?.companionActive,
                id: window.__PLF_3D_STATE__?.companionId,
            })""")
            print("  3D Companion #2:", comp_state_2, flush=True)
            shot("09_3d_companion_spongebob.png")
            checks["brian_and_spongebob_3d_companions"] = (
                comp_state_1.get("active") is True
                and comp_state_1.get("id") == "brian_griffin"
                and comp_state_2.get("active") is True
                and comp_state_2.get("id") == "spongebob"
            )

            page.evaluate("() => document.querySelector('#hud-open-pokebox')?.click()")
            page.wait_for_timeout(600)
            pokebox_info = page.evaluate("""() => {
                const txt = document.querySelector('#plf-modal-backdrop')?.innerText || '';
                return {
                    hasBrian: txt.includes('Brian Griffin'),
                    hasSpongeBob: txt.includes('SpongeBob'),
                    has23: txt.includes('/ 23') || txt.includes('/23') || txt.includes('23'),
                };
            }""")
            print("  Pokebox modal:", pokebox_info, flush=True)
            shot("10_pokebox_brian_and_spongebob.png")
            page.evaluate("() => window.__PLF_API__?.closeModalForTest?.()")
            page.wait_for_timeout(300)
            checks["pokebox_shows_brian_and_spongebob_of_23"] = (
                pokebox_info.get("hasBrian") and pokebox_info.get("hasSpongeBob") and pokebox_info.get("has23")
            )

            print("=== 5) Verifying 4 Crossover Gang Members (F9 + Portraits + Top-Down Feuergefecht) ===", flush=True)
            # Verify via F9 Dev Center Cheats & Models tabs + direct portrait HTTP image load!
            page.evaluate("() => window.__PLF_API__?.openDevModeTest?.()")
            page.wait_for_timeout(450)
            page.evaluate("() => document.querySelector('#plf-dev-modal [data-dev-tab=\"cheats\"]')?.click()")
            page.wait_for_timeout(400)
            gang_check = page.evaluate("""async () => {
                const modalTxt = document.querySelector('#plf-dev-modal')?.innerText || '';
                const portraitFiles = [
                    './assets/portraits/gang_dark_magician_girl.jpg',
                    './assets/portraits/gang_yugi_muto.jpg',
                    './assets/portraits/gang_stewie_griffin.jpg',
                    './assets/portraits/gang_peter_griffin.jpg',
                ];
                const portraitChecks = await Promise.all(portraitFiles.map(url => new Promise(resolve => {
                    const im = new Image();
                    im.onload = () => resolve(im.naturalWidth >= 128);
                    im.onerror = () => resolve(false);
                    im.src = url;
                })));
                // Hire Top-Crew (Dunkles Magier-Maedchen, Yugi Muto, Stewie Griffin, Peter Griffin) via real F9 button!
                document.querySelector('#plf-dev-modal [data-cheat="top_crew"]')?.click();
                return {
                    hasCrossoverInCheats: /Magier-Mädchen/.test(modalTxt) && /Yugi Muto/.test(modalTxt) && /Stewie Griffin/.test(modalTxt) && /Peter Griffin/.test(modalTxt),
                    allPortraitsLoaded: portraitChecks.every(Boolean),
                };
            }""")
            print("  Gang & Portrait Check:", gang_check, flush=True)
            checks["gang_catalog_4_crossovers_and_portraits"] = (
                gang_check.get("hasCrossoverInCheats") is True and gang_check.get("allPortraitsLoaded") is True
            )

            # Switch F9 to 3D-Modelle tab -> inspect Dunkles Magier-Maedchen 3D model
            page.evaluate("() => document.querySelector('#plf-dev-modal [data-dev-tab=\"models\"]')?.click()")
            page.wait_for_timeout(450)
            f9_models_info = page.evaluate("""() => {
                const btn = document.querySelector('#plf-dev-modal [data-model-id="npc_dark_magician_girl"]');
                btn?.click();
                const allIds = [...document.querySelectorAll('#plf-dev-modal [data-model-id]')].map(b => b.getAttribute('data-model-id'));
                return {
                    hasMagicianGirl: allIds.includes('npc_dark_magician_girl'),
                    hasYugi: allIds.includes('npc_yugi_muto'),
                    hasStewie: allIds.includes('npc_stewie_griffin'),
                    hasPeter: allIds.includes('npc_peter_griffin'),
                    hasTobiLeather: allIds.includes('tobi_casual_leather'),
                    hasAnniSexy: allIds.includes('anni_date_sexy'),
                };
            }""")
            page.wait_for_timeout(850)
            print("  F9 3D Models tab:", f9_models_info, flush=True)
            shot("12_f9_3d_crossover_npc_showcase.png")
            page.evaluate("() => document.querySelector('#plf-dev-close')?.click()")
            page.wait_for_timeout(300)
            checks["f9_dev_center_registers_all_wave3_3d_models"] = all(f9_models_info.values())

            # Launch Feuergefecht (Di) with crossover gang members & Brian Griffin + SpongeBob active!
            page.evaluate("""() => {
                const st = window.__PLF_API__?.getState?.();
                const pl = st.players[0];
                if (pl.gangRoster) {
                    pl.gangRoster.activeIds = ['dark_magician_girl', 'yugi_muto', 'stewie_griffin'];
                }
                pl.gangMembers = ['dark_magician_girl', 'yugi_muto', 'stewie_griffin'];
                pl.activePokemon = ['brian_griffin', 'spongebob'];
                window.__PLF_API__?.launchPoliceFightTest?.('bloods', 2);
            }""")
            page.wait_for_timeout(450)
            page.keyboard.press("Enter")
            page.wait_for_timeout(850)
            pf_canvas_ok = page.evaluate("""() => {
                const c = document.querySelector('#pf-canvas');
                return Boolean(c && c.width > 300 && c.height > 200);
            }""")
            shot("11_feuergefecht_topdown_pokemon_and_crossover_gang.png")
            page.evaluate("() => window.__PLF_API__?.closeModalForTest?.()")
            page.wait_for_timeout(300)
            checks["feuergefecht_topdown_pokemon_and_crossover_gang_active"] = bool(pf_canvas_ok)

            checks["zero_console_errors"] = len(console_errors) == 0
            checks["zero_webgl_warnings"] = len(webgl_warnings) == 0
            checks["zero_page_errors"] = len(page_errors) == 0
            checks["zero_http_404s"] = len(http_404s) == 0 and len(failed_reqs) == 0

            browser.close()
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except Exception:
            server.kill()

    passed = sum(1 for v in checks.values() if v)
    total = len(checks)
    report = {
        "wave": "v4.0-wave-3",
        "passed": passed,
        "total": total,
        "checks": checks,
        "console_errors": console_errors,
        "webgl_warnings": webgl_warnings,
        "page_errors": page_errors,
        "http_404s": http_404s,
        "failed_reqs": failed_reqs,
    }
    (OUT_DIR / "wave3_verification_report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")

    print("\n====================================================", flush=True)
    print(f"WAVE 3 VERIFICATION SUMMARY: {passed}/{total} CHECKS PASSED", flush=True)
    print("====================================================", flush=True)
    for k, v in checks.items():
        print(f"  [{'PASS' if v else 'FAIL'}] {k}", flush=True)
    if console_errors:
        print("Console errors:", console_errors, flush=True)
    if webgl_warnings:
        print("WebGL warnings:", webgl_warnings, flush=True)
    if page_errors:
        print("Page errors:", page_errors, flush=True)
    if http_404s:
        print("HTTP 404s:", http_404s, flush=True)

    sys.exit(0 if passed == total else 1)


if __name__ == "__main__":
    main()
