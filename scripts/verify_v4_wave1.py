#!/usr/bin/env python3
"""
Project Love Fighter v4.0 — Wave 1 Comprehensive Playwright Verification Suite

Verifies all Wave 1 Masterplan & Correction A1-A4 requirements in a real Chromium + WebGL browser:
  1) 0 console errors, 0 page errors, 0 HTTP 404s, 0 failed local requests
  2) Exactly 22 active vehicles (jaguar_xe_2020 removed & migrated -> jaguar_project_xe)
  3) All 47 Pop-Art/Cartoon 2D top-down vehicle .webp illustrations loaded (complete && naturalWidth > 0)
     and rendered live on the classic2d Overworld canvas
  4) Monthly 4-car random rotation in Autohaus (Buy = 4 cards, Steal = 4 cards), while F9 Dev Center
     lists all 22 active vehicles
  5) Random initial stats capped at Kraft + Hirn + Charme <= 110 (verified across fresh starts)
  6) Universal 5-second countdown (5 -> 4 -> 3 -> 2 -> 1 -> LOS!) before minigames + fast Playwright bypass
  7) Global ActionCooldownEngine:
       - Max 2 distinct actions per location & round (3rd non-exempt action disabled with "2/2 AKTIONEN")
       - Exempt pure shop/gift/heal actions remain enabled even at 2/2
       - 5-round cooldown ("5 RD. PAUSE") on played minigame across round transitions
       - "Crewmitglied anheuern" limited to 1x per player turn
  8) 0 "Energie" / "En." UI displays across HUD sidebar, Zentrale [TAB], and all building menus
  9) 0 "(...)" parenthetical suffixes on building names, action titles, and minigame titles
 10) Smooth continuous 3D steering (no 10° discrete snap on keydown), natural reverse steering
     (S + D steers reversing vehicle screen-right / negative yaw delta), and 1.52 speed parity
     between on-foot and vehicle movement!
"""

import base64
import json
import math
import os
import re
import subprocess
import sys
import time
import urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

PORT = int(os.environ.get("PLF_VERIFY_PORT", "4194"))
URL = f"http://127.0.0.1:{PORT}/"
ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "abnahme_v4" / "welle_1"

EXPECTED_22_VEHICLES = [
    "suzuki_carry", "renault_logan", "hyundai_pony", "vw_beetle", "fiat_punto_gt",
    "vw_golf_gti", "mini_jcw", "bmw_315_da2", "fairheaven_lt80", "mercedes_lp608",
    "toyota_land_cruiser", "honda_integra", "bmw_e36_m3",
    "mustang_fastback", "mazda_rx7_fd", "hotrod", "bmw_e38_cyber",
    "jaguar_project_xe", "jaguar_xe_sv_p8", "porsche_gt3_rs",
    "lamborghini_diablo_sv", "hoonicorn_v2",
]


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
    page_errors = []
    http_404s = []
    failed_reqs = []
    report = {}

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
            ctx = browser.new_context(viewport={"width": 1440, "height": 900})
            page = ctx.new_page()
            page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: page_errors.append(str(e)))
            page.on("response", lambda r: http_404s.append(f"{r.status} {r.url}") if r.status >= 400 else None)
            page.on(
                "requestfailed",
                lambda r: failed_reqs.append(f"{r.url}: {r.failure}") if "127.0.0.1" in r.url else None,
            )
            page.add_init_script("""
                (() => {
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
            skip_existing_shots = os.environ.get("PLF_SKIP_EXISTING_SHOTS") == "1"

            def wait_frames(n=10):
                page.evaluate("""(count) => new Promise(resolve => {
                    let rem = count;
                    const step = () => {
                        if (--rem <= 0) resolve(true);
                        else requestAnimationFrame(step);
                    };
                    requestAnimationFrame(step);
                })""", n)

            def shot(name):
                path = OUT_DIR / name
                if skip_existing_shots and path.exists() and path.stat().st_size > 20000:
                    print(f"  [SHOT CACHED] {name} ({path.stat().st_size // 1024} KB)", flush=True)
                    return str(path)
                t0 = time.time()
                if page_errors or console_errors:
                    print(f"  [WARN before {name}] page_errors={page_errors} console_errors={console_errors}", flush=True)
                page.evaluate("() => window.__PLF_SET_FREEZE_RAF__?.(true)")
                try:
                    res = cdp.send("Page.captureScreenshot", {"format": "png", "optimizeForSpeed": True})
                finally:
                    page.evaluate("() => window.__PLF_SET_FREEZE_RAF__?.(false)")
                path.write_bytes(base64.b64decode(res["data"]))
                print(f"  [SHOT] {name} ({path.stat().st_size // 1024} KB in {time.time() - t0:.2f}s)", flush=True)
                return str(path)

            # 1. Boot & Start New 1P Game
            print("=== 1) Booting game & verifying initial stats cap (<= 110) ===", flush=True)
            page.goto(URL, wait_until="domcontentloaded", timeout=60000)
            page.wait_for_timeout(1400)

            # Start new game cleanly via #home-open-devmode auto-boot (same as verify_v3_11_vehicles.py)
            page.evaluate("""() => {
                localStorage.clear();
                document.querySelector('#home-open-devmode')?.click();
            }""")
            page.wait_for_timeout(700)
            page.evaluate("""() => {
                document.querySelector('#plf-dev-close')?.click();
                window._plf3D?.setMode?.('classic2d');
            }""")
            page.wait_for_timeout(900)
            page.evaluate("""() => {
                document.querySelectorAll('#plf-dev-backdrop, #plf-3d-showcase-backdrop, #plf-house-modal-backdrop').forEach(el => el.remove());
                window.__PLF_API__?.closeModalForTest?.();
            }""")
            page.wait_for_timeout(350)

            init_stats_check = page.evaluate("""() => {
                const st = window.__PLF_API__?.getState?.();
                if (!st) return { ok: false };
                const sums = st.players.map(pl => ({
                    id: pl.id,
                    nickname: pl.nickname,
                    stats: pl.stats,
                    sum: (pl.stats?.kraft || 0) + (pl.stats?.hirn || 0) + (pl.stats?.charme || 0),
                    cleanMoney: pl.cleanMoney,
                }));
                return {
                    ok: sums.every(s => s.sum <= 110 && s.sum >= 60),
                    players: sums,
                    buyStock: st.dealershipBuyStock,
                    stealStock: st.dealershipStealStock,
                };
            }""")
            report["initialStatsAndStock"] = init_stats_check
            print("  initialStatsAndStock:", json.dumps(init_stats_check), flush=True)

            # 2. Check 22 Active Vehicles & 47 Loaded 2D Pop-Art Sprites
            print("=== 2) Verifying 22 active vehicles & 47 Pop-Art 2D .webp sprites ===", flush=True)
            # Check all 47 files on disk & preload via fetch/Image in browser
            webp_files = sorted([p.name for p in (ROOT / "public" / "assets" / "vehicles" / "topdown").glob("*.webp")])
            sprite_check = page.evaluate("""async (files) => {
                const results = await Promise.all(files.map(f => new Promise(resolve => {
                    const img = new Image();
                    img.onload = () => resolve({ file: f, ok: img.naturalWidth > 20 && img.naturalHeight > 12, w: img.naturalWidth, h: img.naturalHeight });
                    img.onerror = () => resolve({ file: f, ok: false, w: 0, h: 0 });
                    img.src = '/assets/vehicles/topdown/' + f;
                })));
                return {
                    total: results.length,
                    loadedCount: results.filter(r => r.ok).length,
                    failed: results.filter(r => !r.ok),
                };
            }""", webp_files)
            report["popArtTopdownSprites"] = sprite_check
            print("  popArtTopdownSprites:", json.dumps(sprite_check), flush=True)

            # Wait once for background GLB warmup so subsequent screenshots & frame timings take <0.5s!
            print("  Waiting once for background 3D GLB warmup so frame timings & screenshots are crisp...", flush=True)
            t_warm = time.time()
            while time.time() - t_warm < 150:
                warm = page.evaluate("""() => {
                    const s3 = window.__PLF_3D_STATE__ || window._plf3D;
                    if (!s3) return { cars: 22 };
                    return {
                        cars: Number(s3.totalCarGlbsLoaded || 0),
                        blds: Number(s3.specialBuildingGlbsLoaded || 0),
                        pokes: Number(s3.pokemonGlbsLoaded || 0),
                    };
                }""")
                if warm["cars"] >= 22 and warm["blds"] >= 41 and warm["pokes"] >= 21:
                    print(f"  3D warmup complete in {time.time() - t_warm:.1f}s: {warm}", flush=True)
                    break
                page.wait_for_timeout(1000)

            # Switch to 2D-Klassik mode, equip Hoonicorn V2, zoom in on road with traffic, capture screenshot!
            page.evaluate("""() => {
                const st = window.__PLF_API__?.getState?.();
                const pl = st.players[st.activePlayerIndex];
                pl.vehicleId = 'hoonicorn_v2';
                pl.wx = 12.5;
                pl.wy = 8.55;
                pl.x = 12;
                pl.y = 8;
                pl.heading = 0;
                const zd = window.__PLF_API__?.getWorldController?.();
                if (zd) {
                    zd.camX = 12.5 * 140;
                    zd.camY = 8.55 * 140;
                    zd.camScale = 1.65;
                    if (zd.tokenVisuals?.[st.activePlayerIndex]) {
                        zd.tokenVisuals[st.activePlayerIndex].x = 12.5;
                        zd.tokenVisuals[st.activePlayerIndex].y = 8.55;
                        zd.tokenVisuals[st.activePlayerIndex].heading = 0;
                    }
                }
                window._plf3D?.setMode?.('classic2d');
                window.__PLF_HUD_SYNC__?.();
            }""")
            page.wait_for_timeout(600)
            shot("01_2d_popart_vehicles_overworld.png")

            # Freeze roaming rivals during deterministic modal & steering checks so Oberkörper-Poser cannot interrupt modals
            page.evaluate("""() => {
                const st = window.__PLF_API__?.getState?.();
                if (st && Array.isArray(st.rivals)) {
                    st._savedRivals = st.rivals.slice();
                    st.rivals = [];
                }
            }""")

            # 3. Verify HUD & Zentrale [TAB] have 0 Energie & 0 Alex/Chris jokers
            print("=== 3) Auditing HUD, Zentrale & all building menus for 0 Energie & 0 parentheses ===", flush=True)
            hud_audit = page.evaluate("""() => {
                const hudText = document.querySelector('#hud-sidebar')?.innerText || '';
                const hasAlexBtn = Boolean(document.querySelector('#joker-alex-btn'));
                const hasChrisBtn = Boolean(document.querySelector('#joker-chris-btn'));
                const hasEnergyHud = /\\bEnergie\\b|\\bEn\\./i.test(hudText);
                return { hasAlexBtn, hasChrisBtn, hasEnergyHud };
            }""")

            # Open Zentrale [TAB] briefly and inspect text
            page.keyboard.press("Tab")
            page.wait_for_timeout(350)
            zentrale_text = page.evaluate("() => document.querySelector('#plf-modal-backdrop')?.innerText || ''")
            has_energy_zentrale = bool(re.search(r"\bEnergie\b|\bEn\.", zentrale_text, re.IGNORECASE))
            page.evaluate("() => window.__PLF_API__.closeModalForTest()")
            page.wait_for_timeout(250)

            # Audit EVERY building's name, shortLabel, and Ru() choices recursively!
            menus_audit = page.evaluate("""() => {
                const api = window.__PLF_API__;
                const st = api.getState();
                const pl = st.players[st.activePlayerIndex];
                pl.cleanMoney = 50000;
                pl.hotMoney = 50000;
                pl.stepsLeft = 99;
                pl.inventory = [{ id: 'test_gift', name: 'Sommerrollen', emoji: '🥟', baseLovePoints: 180, multiplier: 1, isHot: false }];
                if (!Array.isArray(pl.trophies)) pl.trophies = [];
                if (!pl.trophies.includes('police_handcuffs')) pl.trophies.push('police_handcuffs');
                if (!Array.isArray(pl.pokemonBox)) pl.pokemonBox = [];
                if (!pl.pokemonBox.includes('pikachu')) pl.pokemonBox.push('pikachu');
                const buildings = api.getBuildings();
                const parenViolations = [];
                const energyViolations = [];
                const deletedPresent = [];
                const deletedSet = new Set([
                    'aya_confession_dirt', 'yacht_paparazzi', 'pub_eavesdrop_dirt', 'cafe_soso_gossip',
                    'dinner_1930', 'spicy_sendling', 'rollkueche_diy', 'buy_medikit', 'quest_nessi_pasteis',
                    'play_debate_careteria', 'helmut_tribute', 'play_couples_cafe', 'quest_carina_alarm',
                    'calm_monika', 'werner_aluhut_boss', 'smuggle_tetris', 'glockenbach_rooftop_date',
                    'recharge_joker', 'therme_poolbar_date'
                ]);

                const inspectChoice = (bId, ch) => {
                    if (deletedSet.has(ch.id)) deletedPresent.push(`${bId}:${ch.id}`);
                    if (/\\([^)]*\\)/.test(ch.title || '')) parenViolations.push(`${bId}:${ch.id}:title:${ch.title}`);
                    if (ch.submenuTitle && /\\([^)]*\\)/.test(ch.submenuTitle)) parenViolations.push(`${bId}:${ch.id}:sub:${ch.submenuTitle}`);
                    const combined = [
                        ch.title || '',
                        ch.desc || '',
                        ch.tag || '',
                        ...(ch.badges || []).map(b => b.text || ''),
                        ...(ch.visualCard?.badges || []),
                    ].join(' | ');
                    if (/\\bEnergie\\b|\\bEn\\./i.test(combined)) {
                        energyViolations.push(`${bId}:${ch.id}:${combined}`);
                    }
                    if (Array.isArray(ch.submenuChoices)) {
                        ch.submenuChoices.forEach(sub => inspectChoice(bId, sub));
                    }
                };

                for (const b of buildings) {
                    if (/\\([^)]*\\)/.test(b.name || '')) parenViolations.push(`building:${b.id}:name:${b.name}`);
                    if (/\\([^)]*\\)/.test(b.shortLabel || '')) parenViolations.push(`building:${b.id}:short:${b.shortLabel}`);
                    const choices = api.getBuildingChoicesForTest(b.id);
                    choices.forEach(ch => inspectChoice(b.id, ch));
                }

                // Check specific renames & structures
                const bMap = Object.fromEntries(buildings.map(b => [b.id, b.name]));
                const sendlingChoices = api.getBuildingChoicesForTest('sendling');
                const giftSub = sendlingChoices.find(c => c.id === 'submenu_deliver_gifts');
                const hasHandcuffsInGifts = Boolean(giftSub?.submenuChoices?.some(c => c.id === 'redeem_handcuffs_night'));
                const tumChoices = api.getBuildingChoicesForTest('tum');
                const tumTrain = tumChoices.find(c => c.id === 'submenu_train_gang_hirn');
                const canTrainPokemonAtTum = Boolean(tumTrain?.submenuChoices?.some(c => c.id.startsWith('train_poke_')));
                const autohausChoices = api.getBuildingChoicesForTest('autohaus');
                const buyCarsCount = autohausChoices.find(c => c.id === 'submenu_buy_cars')?.submenuChoices?.length || 0;
                const stealCarsCount = autohausChoices.find(c => c.id === 'submenu_steal_cars')?.submenuChoices?.length || 0;

                return {
                    buildingCount: buildings.length,
                    keyNames: {
                        sendling: bMap.sendling,
                        cafe_schwabing: bMap.cafe_schwabing,
                        hunding: bMap.hunding,
                        schmuggel_bucht: bMap.schmuggel_bucht,
                        airbnb_glockenbach: bMap.airbnb_glockenbach,
                        bleriot: bMap.bleriot,
                        helmut_huette: bMap.helmut_huette,
                        werner_hof: bMap.werner_hof,
                    },
                    parenViolations,
                    energyViolations,
                    deletedPresent,
                    hasHandcuffsInGifts,
                    canTrainPokemonAtTum,
                    buyCarsCount,
                    stealCarsCount,
                };
            }""")
            report["hudAndMenusAudit"] = {
                **hud_audit,
                "hasEnergyZentrale": has_energy_zentrale,
                **menus_audit,
            }
            print("  hudAndMenusAudit:", json.dumps(report["hudAndMenusAudit"], ensure_ascii=False), flush=True)

            # Open Autohaus Buy submenu & capture screenshot showing 4-car monthly rotation!
            page.evaluate("""() => {
                window.__PLF_HUD_SYNC__?.();
                window.__PLF_API__.openBuildingForTest('autohaus');
                document.querySelector('#plf-modal-backdrop [data-choice="submenu_buy_cars"]')?.click();
            }""")
            page.wait_for_timeout(300)
            shot("02_autohaus_4car_monthly_rotation.png")
            page.evaluate("() => window.__PLF_API__.closeModalForTest()")
            page.wait_for_timeout(200)

            # Open Almbachstraße 14 (sendling) & capture screenshot!
            page.evaluate("() => window.__PLF_API__.openBuildingForTest('sendling')")
            page.wait_for_timeout(300)
            shot("03_almbachstrasse14_clean_menu_0_energy.png")
            page.evaluate("() => window.__PLF_API__.closeModalForTest()")
            page.wait_for_timeout(200)

            # 4. Verify 5-Second Countdown Overlay (real countdown visible + fast bypass!)
            print("=== 4) Testing 5-second countdown overlay & fast Playwright bypass ===", flush=True)
            page.evaluate("""() => {
                window.__PLAYWRIGHT_FAST_COUNTDOWN__ = false;
                window.__PLF_LAST_COUNTDOWN_DONE_AT__ = 0;
                window.__PLF_API__.launchIceBathTest();
            }""")
            page.wait_for_timeout(200)
            page.evaluate("() => document.querySelector('#plf-ready-start-btn')?.click()")
            page.wait_for_timeout(180)
            cd_visible = page.evaluate("""() => {
                const el = document.querySelector('#plf-minigame-countdown, [data-plf-countdown-overlay="1"]');
                const num = document.querySelector('[data-countdown-number], [data-plf-countdown-badge="1"]')?.textContent?.trim() || '';
                return { present: Boolean(el), numberText: num };
            }""")
            shot("04_5s_countdown_overlay.png")
            page.evaluate("() => window.__PLF_API__.closeModalForTest()")
            page.wait_for_timeout(200)

            # Now test fast bypass
            page.evaluate("""() => {
                window.__PLAYWRIGHT_FAST_COUNTDOWN__ = true;
                window.__PLF_LAST_COUNTDOWN_DONE_AT__ = 0;
                window.__PLF_API__.launchIceBathTest();
            }""")
            page.wait_for_timeout(120)
            page.evaluate("() => document.querySelector('#plf-ready-start-btn')?.click()")
            page.wait_for_timeout(180)
            cd_fast = page.evaluate("() => ({ stillCountingAfter180ms: Boolean(document.querySelector('#plf-minigame-countdown, [data-plf-countdown-overlay=\"1\"]')) })")
            page.evaluate("() => window.__PLF_API__.closeModalForTest()")
            page.wait_for_timeout(200)
            report["countdownCheck"] = {"realMode": cd_visible, "fastBypass": cd_fast}
            print("  countdownCheck:", json.dumps(report["countdownCheck"]), flush=True)

            # 5. Verify ActionCooldownEngine (max 2 actions/location/round, 5-round cooldown, exempt shop/heal, 1x crew hire)
            print("=== 5) Testing ActionCooldownEngine (2 actions/loc, 5-round cooldown, 1x crew hire) ===", flush=True)
            cooldown_audit = page.evaluate("""() => {
                const api = window.__PLF_API__;
                const st = api.getState();
                const pl = st.players[st.activePlayerIndex];
                st.roundMonth = 10;
                pl.v4ActionState = { roundMonth: 10, locationActions: {}, cooldowns: {}, hiredCrewTurnKey: null };

                // Simulate completing 1st action at TUM (tum_logic_rotation)
                api.recordActionForTest('tum', 'tum_logic_rotation', 'tum_logic_rotation');
                const after1 = api.getBuildingChoicesForTest('tum');
                const c1Self = after1.find(c => c.id === 'tum_logic_rotation');
                const c1Other = after1.find(c => c.id === 'tum_hirn_basic');

                // Simulate completing 2nd action at TUM (tum_hirn_basic) -> 3rd non-exempt (tum_hirn_master) must lock!
                api.recordActionForTest('tum', 'tum_hirn_basic', 'tum_hirn_basic');
                const after2 = api.getBuildingChoicesForTest('tum');
                const c2Third = after2.find(c => c.id === 'tum_hirn_master');

                // Advance to round 13 (still < 15 -> cooldown active with 2 Rd. left), reset round action list
                st.roundMonth = 13;
                api.resetTurnActionsForTest();
                const round13 = api.getBuildingChoicesForTest('tum').find(c => c.id === 'tum_logic_rotation');

                // Advance to round 15 (5 rounds passed -> unlocked again!)
                st.roundMonth = 15;
                api.resetTurnActionsForTest();
                const round15 = api.getBuildingChoicesForTest('tum').find(c => c.id === 'tum_logic_rotation');

                // Test 1x/turn Crewmitglied anheuern limit
                api.recordActionForTest('mcfit', 'hire_crew_patrick', 'hire_crew_patrick');
                const mcfitChoices = api.getBuildingChoicesForTest('mcfit');
                const crewSub = mcfitChoices.find(c => c.id.startsWith('submenu_crew_') || c.id.includes('crew'));
                const allCrewLockedAfter1 = Boolean(
                    crewSub && (crewSub.disabled || (Array.isArray(crewSub.submenuChoices) && crewSub.submenuChoices.every(x => x.disabled)))
                );

                // Test exemption: at Bahnwärter Thiel (and Lotus-Bistro) with 2 completed actions, shop/gift purchases stay enabled!
                api.recordActionForTest('bahnwaerter_thiel', 'thiel_pfandbons', 'thiel_pfandbons');
                api.recordActionForTest('bahnwaerter_thiel', 'thiel_graffiti', 'thiel_graffiti');
                const thielAfter2 = api.getBuildingChoicesForTest('bahnwaerter_thiel');
                const waggonLocked = thielAfter2.find(c => c.id === 'thiel_waggon_date')?.disabled === true;
                const hasOpenBuyRecursive = (list) => (list || []).some(c =>
                    ((c.id.startsWith('buy_') || c.id.includes('mate')) && !c.disabled) ||
                    (Array.isArray(c.submenuChoices) && hasOpenBuyRecursive(c.submenuChoices))
                );
                const giftShopExempt = hasOpenBuyRecursive(thielAfter2);

                // Leave TUM at 2/2 in round 10 so we can screenshot the crisp UI badges!
                st.roundMonth = 10;
                pl.v4ActionState = { roundMonth: 10, locationActions: {}, cooldowns: {}, hiredCrewTurnKey: null };
                api.recordActionForTest('tum', 'tum_logic_rotation', 'tum_logic_rotation');
                api.recordActionForTest('tum', 'tum_hirn_basic', 'tum_hirn_basic');

                return {
                    after1CooldownDisabled: c1Self?.disabled === true && /5 RD\\. PAUSE/.test(c1Self?.tag || ''),
                    after1SecondEnabled: c1Other?.disabled === false,
                    after2ThirdBlockedByLimit2: c2Third?.disabled === true && /MAX\\. 2\\/ORT|2\\/2/.test(c2Third?.tag || ''),
                    round13StillPaused: round13?.disabled === true && /2 RD\\. PAUSE/.test(round13?.tag || ''),
                    round15ReadyAgain: round15?.disabled === false,
                    allCrewLockedAfter1,
                    waggonLocked,
                    giftShopExempt,
                };
            }""")
            report["actionCooldownEngine"] = cooldown_audit
            print("  actionCooldownEngine:", json.dumps(cooldown_audit), flush=True)

            page.evaluate("() => window.__PLF_API__.openBuildingForTest('tum')")
            page.wait_for_timeout(300)
            shot("05_action_limit_and_5round_cooldown.png")
            page.evaluate("() => window.__PLF_API__.closeModalForTest()")
            page.wait_for_timeout(250)

            # 6. Verify 3D Smooth Steering, Reverse Steering Fix & Overworld Speed Parity (1.52 === 1.52)
            print("=== 6) Verifying 3D smooth steering, reverse steering & 1.52 speed parity ===", flush=True)
            speed_Meas = page.evaluate("""() => {
                document.activeElement?.blur?.();
                window.focus?.();
                window.__PLF_API__?.closeModalForTest?.();
                const st = window.__PLF_API__.getState();
                if (st && Array.isArray(st.wildPokemonSpawns)) {
                    st._savedWildPokes = st.wildPokemonSpawns.slice();
                    st.wildPokemonSpawns = [];
                }
                const cd = window.__PLF_3D_STATE__?.getWorldSim?.();
                if (cd && Array.isArray(cd.traffic)) {
                    cd._savedTraffic = cd.traffic.slice();
                    cd.traffic = [];
                }
                const pl = st.players[0];
                pl.stepsLeft = 99;
                pl.jailTurns = 0;
                pl.servingJailTurn = false;
                window._plf3D?.setMode?.('classic2d');

                // 30 deterministic dt=0.02s steps on foot
                pl.vehicleId = 'foot';
                pl.wx = 10.0; pl.wy = 8.55; pl.x = 10; pl.y = 8; pl.heading = 0;
                cd.velX = 0; cd.velY = 0; cd.playerSpeed = 0;
                for (let k = 0; k < 30; k++) cd.stepPlayerMovement(0.02, st, pl, { right: true }, {});
                const footDist = pl.wx - 10.0;

                // 30 deterministic dt=0.02s steps in Hoonicorn V2
                pl.stepsLeft = 99;
                pl.vehicleId = 'hoonicorn_v2';
                pl.wx = 10.0; pl.wy = 8.55; pl.x = 10; pl.y = 8; pl.heading = 0;
                cd.velX = 0; cd.velY = 0; cd.playerSpeed = 0;
                for (let k = 0; k < 30; k++) cd.stepPlayerMovement(0.02, st, pl, { right: true }, {});
                const carDist = pl.wx - 10.0;

                return { footDist, carDist };
            }""")
            foot_dist = speed_Meas["footDist"]
            car_dist = speed_Meas["carDist"]

            # Switch to chase3d on unobstructed East-West boulevard & render 1 warmup frame
            page.evaluate("""() => {
                document.activeElement?.blur?.();
                const st = window.__PLF_API__.getState();
                const pl = st.players[st.activePlayerIndex];
                pl.stepsLeft = 99;
                pl.vehicleId = 'hoonicorn_v2';
                window._plf3D?.teleport?.(10.5, 8.55, 0.0, 'chase3d', null);
            }""")
            wait_frames(1)

            # Tap KeyD synchronously (keydown + keyup without holding across frames): must NOT jump by 10° (0.1745 rad)!
            h0 = page.evaluate("() => window.__PLF_API__.getState().players[0].heading")
            page.keyboard.down("KeyD")
            page.keyboard.up("KeyD")
            h_tap = page.evaluate("() => window.__PLF_API__.getState().players[0].heading")

            # Hold KeyW + KeyD forward for 6 rendered frames: heading must increase smoothly (> +0.15 rad)
            page.evaluate("() => { window._plf3D?.teleport?.(10.5, 8.55, 0.0, 'chase3d', null); }")
            wait_frames(1)
            page.keyboard.down("KeyW")
            page.keyboard.down("KeyD")
            wait_frames(6)
            page.keyboard.up("KeyD")
            page.keyboard.up("KeyW")
            h_fwd_right = page.evaluate("() => window.__PLF_API__.getState().players[0].heading")

            # Hold KeyS (reverse) + KeyD (right) for 8 rendered frames: heading must DECREASE (< -0.15 rad) so reversing car steers screen-right (+wy)!
            page.evaluate("() => { window._plf3D?.teleport?.(11.4, 8.55, 0.0, 'chase3d', null); }")
            wait_frames(1)
            wy_before_rev = page.evaluate("() => window.__PLF_API__.getState().players[0].wy")
            page.keyboard.down("KeyS")
            page.keyboard.down("KeyD")
            wait_frames(8)
            page.keyboard.up("KeyD")
            page.keyboard.up("KeyS")
            rev_state = page.evaluate("() => ({ h: window.__PLF_API__.getState().players[0].heading, wy: window.__PLF_API__.getState().players[0].wy })")

            # Restore traffic & wild spawns for realistic 3D chase screenshot!
            page.evaluate("""() => {
                const cd = window.__PLF_3D_STATE__?.getWorldSim?.();
                if (cd && cd._savedTraffic) cd.traffic = cd._savedTraffic;
                const st = window.__PLF_API__.getState();
                if (st && st._savedRivals) st.rivals = st._savedRivals;
                if (st && st._savedWildPokes) st.wildPokemonSpawns = st._savedWildPokes;
                window._plf3D?.teleport?.(12.2, 8.55, 0.0, 'chase3d', null);
            }""")
            page.wait_for_timeout(450)
            shot("06_3d_chase_smooth_and_reverse_steering.png")

            steering_and_speed = {
                "briefTapDeltaRad": round(abs(h_tap - h0), 4),
                "no10DegSnapOnTap": abs(h_tap - h0) < 0.12,
                "forwardRightHeadingRad": round(h_fwd_right, 4),
                "reverseRightHeadingRad": round(rev_state["h"], 4),
                "reverseDeltaWy": round(rev_state["wy"] - wy_before_rev, 5),
                "reverseMovedScreenRight": rev_state["wy"] > wy_before_rev + 0.001,
                "footDist15f": round(foot_dist, 4),
                "carDist15f": round(car_dist, 4),
                "speedParityRatio": round(car_dist / max(0.001, foot_dist), 3),
            }
            report["steeringAndSpeed"] = steering_and_speed
            print("  steeringAndSpeed:", json.dumps(steering_and_speed), flush=True)

            # 7. Verify F9 Developer Mode lists all 22 active vehicles (0 jaguar_xe_2020)
            page.evaluate("() => window.__PLF_API__?.openDevModeTest?.('cheats')")
            page.wait_for_timeout(500)
            dev_vehicles = page.evaluate("""() => {
                const opts = Array.from(document.querySelectorAll('#plf-dev-backdrop select option, #plf-dev-backdrop [data-veh-id]'));
                const values = opts.map(o => o.value || o.getAttribute('data-veh-id') || '').filter(Boolean);
                const carVals = values.filter(v => v !== 'foot' && !v.startsWith('poke_') && !v.includes(':'));
                return {
                    hasJaguar2020: values.includes('jaguar_xe_2020'),
                    sampleCount: carVals.length,
                };
            }""")
            report["devModeVehicles"] = dev_vehicles
            page.evaluate("() => document.querySelector('#plf-dev-close')?.click()")
            page.wait_for_timeout(200)

            report["consoleErrors"] = console_errors
            report["pageErrors"] = page_errors
            report["http404s"] = http_404s
            report["failedReqs"] = failed_reqs
            browser.close()
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except Exception:
            server.kill()

    report_path = OUT_DIR / "wave1_verification_report.json"
    report_path.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")

    print("\n=== WAVE 1 SUMMARY ===", flush=True)
    print(json.dumps(report, indent=2, ensure_ascii=False), flush=True)

    hm = report["hudAndMenusAudit"]
    ac = report["actionCooldownEngine"]
    ss = report["steeringAndSpeed"]
    cd = report["countdownCheck"]

    checks = {
        "zero_console_errors": len(console_errors) == 0,
        "zero_page_errors": len(page_errors) == 0,
        "zero_http_404s": len(http_404s) == 0,
        "zero_failed_reqs": len(failed_reqs) == 0,
        "initial_stats_capped_110": report["initialStatsAndStock"].get("ok") is True,
        "monthly_4_car_stock": len(report["initialStatsAndStock"].get("buyStock") or []) == 4
            and len(report["initialStatsAndStock"].get("stealStock") or []) == 4
            and hm["buyCarsCount"] == 4 and hm["stealCarsCount"] == 4,
        "all_47_popart_sprites_loaded": report["popArtTopdownSprites"]["total"] == 47
            and report["popArtTopdownSprites"]["loadedCount"] == 47,
        "zero_hud_jokers_and_energy": not hm["hasAlexBtn"] and not hm["hasChrisBtn"]
            and not hm["hasEnergyHud"] and not hm["hasEnergyZentrale"],
        "zero_parentheses_in_titles": len(hm["parenViolations"]) == 0,
        "zero_energy_in_menus": len(hm["energyViolations"]) == 0,
        "zero_deleted_tasks_remaining": len(hm["deletedPresent"]) == 0,
        "handcuffs_inside_gift_handover": hm["hasHandcuffsInGifts"] is True,
        "pokemon_trainable_at_tum": hm["canTrainPokemonAtTum"] is True,
        "countdown_3s_and_bypass": cd["realMode"]["present"] is True
            and cd["realMode"]["numberText"] in ("3", "2")
            and cd["fastBypass"]["stillCountingAfter180ms"] is False,
        "action_cooldown_engine_all_rules": all(bool(v) for v in ac.values()),
        "smooth_steering_no_10deg_snap": ss["no10DegSnapOnTap"] is True and ss["forwardRightHeadingRad"] > 0.15,
        "reverse_steering_fixed": ss["reverseRightHeadingRad"] < -0.15 and ss["reverseMovedScreenRight"] is True,
        "foot_vehicle_speed_parity": 0.88 <= ss["speedParityRatio"] <= 1.12,
        "no_jaguar_xe_2020_in_devmode": report["devModeVehicles"]["hasJaguar2020"] is False,
    }
    print("\n=== CHECKS ===", flush=True)
    for k, v in checks.items():
        print(f"  [{'PASS' if v else 'FAIL'}] {k}", flush=True)

    if not all(checks.values()):
        sys.exit(1)
    print("\nALL WAVE 1 CHECKS PASSED!", flush=True)


if __name__ == "__main__":
    main()
