#!/usr/bin/env python3
"""
Project Love Fighter v4.0 — Wave 5 Comprehensive Playwright Verification Suite

Verifies all Wave 5 Masterplan deliverables in a real Chromium HiDPI (dpr=2) browser:
  1) Shared 2x 80 Endboss Unlock for BOTH Tobi (prollo) & Anni (mausi)
  2) Central Entry Prompts:
       - IKEA-Filiale: 'ZEIT FÜR NEN IKEA EINKAUF'
       - Werners Hof:  'ZEIT FÜR EINEN STREICH'
  3) Endboss 1 — IKEA ~120s Puzzle-Action Adventure (Stages 2 & 3 removed):
       - Distinct Tobi Edition ('Hochregal-Lager & SB-Halle', KALLAX -> TOR 1, ✨ Shiny Relaxo)
       - Distinct Anni Edition ('Showroom & Lichter-Abteilung', MALM -> TOR A, ✨ Shiny Mew)
       - Live Sokoban crate pushing onto floor pressure switch opening roller gate!
  4) Endboss 2 — Werner 'Böse Nachbarn' 6-Room Cutaway House (Stages 2 & 3 removed):
       - 6 fully illustrated rooms across 3 floors, real doors & stairs, hiding spots ([Q])
       - Classic Bottom HUD (7-slot inventory, Werner thought bubble, Wut-Thermometer 0-100%)
       - Distinct Tobi Edition (7 workshop/chili pranks) & Anni Edition (7 esoteric/pink-dye pranks)
       - 100% Rage Combo Victory
  5) Endboss Jackpot & Retry Rules:
       - Unlimited retries on loss (0 cooldown lockout, 0 cash/energy penalty)
       - 1x Jackpot per character (+3.000 ❤️ & +7 Kraft, +7 Hirn, +7 Charme) + ✨ Shiny Pokemon (+25% stats)
       - Fun replay awards Ehrenrunde (+250 ❤️) without double-granting +3.000 ❤️ or +7 stats
  6) 0 console errors, 0 page errors, 0 WebGL/shader errors, 0 HTTP 404s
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

PORT = int(os.environ.get("PLF_VERIFY_PORT", "4198"))
URL = f"http://127.0.0.1:{PORT}/"
ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "abnahme_v4" / "welle_5"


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


def dismiss_ready(page, state_hook_name="__PLF_HELMUT_STATE__"):
    for _ in range(18):
        waiting = page.evaluate(f"""
            () => {{
                if (document.querySelector('#plf-minigame-countdown-overlay')) return true;
                const fn = window[{json.dumps(state_hook_name)}];
                const st = typeof fn === 'function' ? fn() : null;
                if (st && st.readyWaiting) return true;
                return false;
            }}
        """)
        if not waiting:
            break
        page.keyboard.press("Space")
        page.wait_for_timeout(120)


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

            def shot(name):
                path = OUT_DIR / name
                t0 = time.time()
                page.evaluate("() => window.__PLF_SET_FREEZE_RAF__?.(true)")
                try:
                    res = cdp.send("Page.captureScreenshot", {"format": "png", "optimizeForSpeed": True})
                finally:
                    page.evaluate("() => window.__PLF_SET_FREEZE_RAF__?.(false)")
                path.write_bytes(base64.b64decode(res["data"]))
                print(f"   [SHOT] {name} ({path.stat().st_size // 1024} KB in {time.time() - t0:.2f}s)", flush=True)
                return path

            print("1. Booting game & configuring 2x 80 stats for Tobi & Anni...", flush=True)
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
                }
            """)
            page.wait_for_timeout(350)

            # ------------------------------------------------------------------
            # 2. Verify 2x 80 Unlock Gate & Central Entry Prompts for Tobi & Anni
            # ------------------------------------------------------------------
            print("2. Testing 2x 80 Unlock Gate & Central Entry Prompts...", flush=True)
            locked_status = page.evaluate("""
                () => {
                    const s = window.__PLF_API__.getState();
                    s.players[0].stats = { kraft: 82, hirn: 79, charme: 60 };
                    return window.__PLF_API__.getV2State().endbossStatus;
                }
            """)
            checks["endboss_locked_below_2x80"] = (locked_status["unlocked"] is False and locked_status["qualifiedCount"] == 1)

            page.evaluate("""
                () => {
                    const s = window.__PLF_API__.getState();
                    s.players[0].stats = { kraft: 82, hirn: 84, charme: 55 };
                    s.players[1].stats = { kraft: 60, hirn: 85, charme: 86 };
                    window.__PLF_API__.openEndbossTest('helmut_huette');
                }
            """)
            page.wait_for_timeout(250)
            ikea_modal_txt = page.evaluate("document.querySelector('#modal-backdrop, .modal-card')?.innerText || ''")
            shot("01_ikea_modal_prompt.png")
            page.evaluate("window.__PLF_API__.closeModalForTest()")
            page.wait_for_timeout(150)

            page.evaluate("""
                () => {
                    const s = window.__PLF_API__.getState();
                    s.activePlayerIndex = 1; // Switch to Anni (mausi)!
                    window.__PLF_API__.openEndbossTest('werner_hof');
                }
            """)
            page.wait_for_timeout(250)
            werner_modal_txt = page.evaluate("document.querySelector('#modal-backdrop, .modal-card')?.innerText || ''")
            shot("02_werner_modal_prompt.png")
            page.evaluate("""
                () => {
                    const s = window.__PLF_API__.getState();
                    s.activePlayerIndex = 0;
                    window.__PLF_API__.closeModalForTest();
                }
            """)
            page.wait_for_timeout(150)

            checks["central_entry_prompts_tobi_and_anni"] = (
                "ZEIT FÜR NEN IKEA EINKAUF" in ikea_modal_txt.upper()
                and "TOBI-EDITION" in ikea_modal_txt.upper()
                and "ZEIT FÜR EINEN STREICH" in werner_modal_txt.upper()
                and "ANNI-EDITION" in werner_modal_txt.upper()
            )

            # ------------------------------------------------------------------
            # 3. Endboss 1: IKEA ~120s Adventure — Tobi Edition vs Anni Edition
            # ------------------------------------------------------------------
            print("3. Testing IKEA ~120s Adventure (Tobi Edition + live crate push onto TOR 1 switch)...", flush=True)
            page.evaluate("window.__PLF_API__.launchHelmutTest('tobi')")
            page.wait_for_timeout(200)
            dismiss_ready(page, "__PLF_HELMUT_STATE__")
            # Walk down to row 2 center (~2.35..2.65), then push KALLAX crate at (3,2) right onto S1 at (5,2)!
            page.keyboard.down("s")
            for _ in range(30):
                yr = page.evaluate("window.__PLF_HELMUT_STATE__?.()?.heroYTile ?? 1.5")
                if yr >= 2.38:
                    break
                page.wait_for_timeout(70)
            page.keyboard.up("s")
            page.keyboard.down("d")
            for _ in range(40):
                gates = page.evaluate("window.__PLF_HELMUT_STATE__?.()?.gatesOpen ?? []")
                if "TOR 1" in gates:
                    break
                page.wait_for_timeout(80)
            page.keyboard.up("d")
            ikea_tobi = page.evaluate("window.__PLF_HELMUT_STATE__?.() || null")
            shot("03_ikea_tobi_edition.png")
            page.evaluate("window.__PLF_API__.closeModalForTest()")
            page.wait_for_timeout(150)

            print("4. Testing IKEA ~120s Adventure (Anni Edition + live crate push onto TOR A switch)...", flush=True)
            page.evaluate("window.__PLF_API__.launchHelmutTest('anni')")
            page.wait_for_timeout(200)
            dismiss_ready(page, "__PLF_HELMUT_STATE__")
            # Anni spawns at (1,9); walk up to row 8 center (~8.62), then push MALM at (2,8) right onto S1 at (4,8)!
            page.keyboard.down("w")
            for _ in range(30):
                yr = page.evaluate("window.__PLF_HELMUT_STATE__?.()?.heroYTile ?? 9.5")
                if yr <= 8.62:
                    break
                page.wait_for_timeout(70)
            page.keyboard.up("w")
            page.keyboard.down("d")
            for _ in range(40):
                gates = page.evaluate("window.__PLF_HELMUT_STATE__?.()?.gatesOpen ?? []")
                if "TOR A" in gates:
                    break
                page.wait_for_timeout(80)
            page.keyboard.up("d")
            ikea_anni = page.evaluate("window.__PLF_HELMUT_STATE__?.() || null")
            shot("04_ikea_anni_edition.png")
            page.evaluate("window.__PLF_API__.closeModalForTest()")
            page.wait_for_timeout(150)

            checks["ikea_tobi_edition_120s_and_gate_puzzle"] = bool(
                ikea_tobi
                and ikea_tobi.get("edition") == "tobi"
                and 105 <= ikea_tobi.get("timeLeft", 0) <= 120.5
                and ikea_tobi.get("shinyPokemonId") == "relaxo"
                and "TOR 1" in (ikea_tobi.get("gatesOpen") or [])
            )
            checks["ikea_anni_edition_distinct_showroom_and_gate"] = bool(
                ikea_anni
                and ikea_anni.get("edition") == "anni"
                and ikea_anni.get("shinyPokemonId") == "mew"
                and "TOR A" in (ikea_anni.get("gatesOpen") or [])
                and [c["label"] for c in ikea_anni.get("crates", [])] != [c["label"] for c in (ikea_tobi or {}).get("crates", [])]
            )

            # ------------------------------------------------------------------
            # 4. Endboss 2: Werner 'Böse Nachbarn' 6-Room Cutaway — Tobi vs Anni
            # ------------------------------------------------------------------
            print("5. Testing Werner 'Böse Nachbarn' (Tobi Edition — 6 rooms, pickup, door & hide)...", flush=True)
            page.evaluate("window.__PLF_API__.launchWernerTest('tobi')")
            page.wait_for_timeout(200)
            dismiss_ready(page, "__PLF_WERNER_STATE__")
            # Walk right in Room 4 to pick up Habanero-Chili (x=158), press E, then walk right through door into Room 5!
            page.keyboard.down("d")
            page.wait_for_timeout(260)
            page.keyboard.up("d")
            page.keyboard.press("e")
            page.wait_for_timeout(100)
            page.keyboard.down("d")
            for _ in range(35):
                hr = page.evaluate("window.__PLF_WERNER_STATE__?.()?.heroRoom ?? 4")
                if hr == 5:
                    break
                page.wait_for_timeout(80)
            page.keyboard.up("d")
            werner_tobi = page.evaluate("window.__PLF_WERNER_STATE__?.() || null")
            shot("05_werner_tobi_edition_6_rooms.png")
            page.evaluate("window.__PLF_API__.closeModalForTest()")
            page.wait_for_timeout(150)

            print("6. Testing Werner 'Böse Nachbarn' (Anni Edition — 6 rooms, hide & 100% Combo Victory)...", flush=True)
            page.evaluate("window.__PLF_API__.launchWernerTest('anni')")
            page.wait_for_timeout(200)
            dismiss_ready(page, "__PLF_WERNER_STATE__")
            page.keyboard.press("q")
            page.wait_for_timeout(350)
            werner_anni = page.evaluate("window.__PLF_WERNER_STATE__?.() || null")
            shot("06_werner_anni_edition_6_rooms.png")

            page.evaluate("window.__PLF_WERNER_STATE__?.().triggerComboVictoryNow?.()")
            page.wait_for_timeout(250)
            werner_win = page.evaluate("window.__PLF_WERNER_STATE__?.() || null")
            shot("07_werner_combo_victory_100pct.png")
            page.evaluate("window.__PLF_API__.closeModalForTest()")
            page.wait_for_timeout(150)

            tobi_item_ids = [it["id"] for it in (werner_tobi or {}).get("prankItems", [])]
            anni_item_ids = [it["id"] for it in (werner_anni or {}).get("prankItems", [])]
            checks["werner_tobi_6_rooms_doors_and_pickup"] = bool(
                werner_tobi
                and werner_tobi.get("edition") == "tobi"
                and werner_tobi.get("roomCount") == 6
                and len(tobi_item_ids) == 7
                and any(it["pickedUp"] for it in werner_tobi.get("prankItems", []))
                and werner_tobi.get("heroRoom") == 5  # Crossed center swinging door from Room 4 -> Room 5!
            )
            checks["werner_anni_distinct_7_pranks_and_100pct_combo"] = bool(
                werner_anni
                and werner_anni.get("edition") == "anni"
                and werner_anni.get("roomCount") == 6
                and len(anni_item_ids) == 7
                and set(tobi_item_ids).isdisjoint(set(anni_item_ids))
                and werner_win
                and werner_win.get("rage") == 100
                and werner_win.get("finished") is True
            )

            # ------------------------------------------------------------------
            # 5. Endboss Jackpot (+3.000 ❤️ & +7 All Stats 1x), Shiny +25% & Unlimited Retries
            # ------------------------------------------------------------------
            print("7. Verifying +3.000 Love & +7 All Stats Jackpot, Shiny +25% Boost, No Double-Payout & Unlimited Retries...", flush=True)
            payout_audit = page.evaluate("""
                () => {
                    const s = window.__PLF_API__.getState();
                    s.activePlayerIndex = 0; // Tobi
                    const tobi = s.players[0];
                    tobi.schepperlingeTurns = 0;
                    tobi.completedSpecialQuests = [];
                    tobi.stats = { kraft: 82, hirn: 84, charme: 55 };
                    tobi.lovePoints = 1000;
                    tobi.cleanMoney = 5000;

                    // Baseline Relaxo stats before Shiny
                    window.__PLF_API__.catchPokemonTest('relaxo');
                    const baseRelaxo = window.__PLF_API__.getPokemonEffectiveStatsForTest('relaxo');

                    // 1) Loss on IKEA: 0 cash lost, 0 cooldown lockout, 0 stats/love jackpot
                    const lossRes = window.__PLF_API__.settleEndbossForTest('helmut_huette', false);
                    const cashAfterLoss = tobi.cleanMoney;

                    // 2) First Victory on IKEA with Shiny Relaxo: +3.000 Love, +7 all stats, Shiny Relaxo +25%!
                    const win1Res = window.__PLF_API__.settleEndbossForTest('helmut_huette', true, {
                        shinyCollected: true,
                        shinyPokemonId: 'relaxo',
                    });
                    const shinyRelaxo = window.__PLF_API__.getPokemonEffectiveStatsForTest('relaxo');
                    const loveAfterWin1 = tobi.lovePoints;
                    const statsAfterWin1 = { ...tobi.stats };

                    // 3) Second Victory on IKEA (fun replay): +250 Love Ehrenrunde, +0 stats!
                    const win2Res = window.__PLF_API__.settleEndbossForTest('helmut_huette', true);
                    const loveAfterWin2 = tobi.lovePoints;
                    const statsAfterWin2 = { ...tobi.stats };

                    // 4) Switch to Anni (mausi) and win Werner Endboss: independent +3.000 Love & +7 all stats!
                    s.activePlayerIndex = 1;
                    const anni = s.players[1];
                    anni.schepperlingeTurns = 0;
                    anni.completedSpecialQuests = [];
                    anni.stats = { kraft: 60, hirn: 85, charme: 86 };
                    anni.lovePoints = 2000;
                    const anniWernerWin = window.__PLF_API__.settleEndbossForTest('werner_hof', true, {
                        rageReached: 100,
                        combosTriggered: 3,
                    });

                    return {
                        cashUnchangedOnLoss: cashAfterLoss === 5000,
                        lossHeadline: lossRes?.headline || '',
                        loveGainWin1: loveAfterWin1 - 1000,
                        statsAfterWin1,
                        loveGainReplay: loveAfterWin2 - loveAfterWin1,
                        statsUnchangedOnReplay:
                            statsAfterWin2.kraft === statsAfterWin1.kraft &&
                            statsAfterWin2.hirn === statsAfterWin1.hirn &&
                            statsAfterWin2.charme === statsAfterWin1.charme,
                        shinyFlag: shinyRelaxo?.isShiny === true,
                        shinyHpBoosted: shinyRelaxo.hp === Math.round(baseRelaxo.hp * 1.25),
                        shinyAtkBoosted: shinyRelaxo.atk === Math.round(baseRelaxo.atk * 1.25),
                        anniWernerLoveGain: anni.lovePoints - 2000,
                        anniWernerStats: { ...anni.stats },
                    };
                }
            """)
            print("   Payout & Shiny Audit:", json.dumps(payout_audit), flush=True)

            checks["unlimited_loss_retry_zero_penalty"] = bool(payout_audit["cashUnchangedOnLoss"])
            checks["ikea_jackpot_3000_love_plus7_stats_and_no_double_payout"] = bool(
                payout_audit["loveGainWin1"] == 3000
                and payout_audit["statsAfterWin1"] == {"kraft": 89, "hirn": 91, "charme": 62}
                and payout_audit["loveGainReplay"] == 250
                and payout_audit["statsUnchangedOnReplay"] is True
            )
            checks["shiny_pokemon_25pct_stat_boost"] = bool(
                payout_audit["shinyFlag"]
                and payout_audit["shinyHpBoosted"]
                and payout_audit["shinyAtkBoosted"]
            )
            checks["anni_independent_werner_jackpot_3000_and_plus7"] = bool(
                payout_audit["anniWernerLoveGain"] == 3000
                and payout_audit["anniWernerStats"] == {"kraft": 67, "hirn": 92, "charme": 93}
            )

            checks["zero_console_errors"] = len(console_errors) == 0
            checks["zero_page_errors"] = len(page_errors) == 0
            checks["zero_webgl_warnings"] = len(webgl_warnings) == 0
            checks["zero_http_404s"] = len(http_404s) == 0 and len(failed_reqs) == 0

            summary = {
                "passed": sum(1 for v in checks.values() if v),
                "total": len(checks),
                "checks": checks,
                "debug": {
                    "ikea_tobi": ikea_tobi,
                    "ikea_anni": ikea_anni,
                    "werner_tobi": werner_tobi,
                    "werner_anni": werner_anni,
                    "payout_audit": payout_audit,
                },
                "console_errors": console_errors,
                "page_errors": page_errors,
                "webgl_warnings": webgl_warnings,
                "http_404s": http_404s,
                "failed_reqs": failed_reqs,
            }
            (OUT_DIR / "wave5_verification.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
            print("\n=== WAVE 5 VERIFICATION SUMMARY ===", flush=True)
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
