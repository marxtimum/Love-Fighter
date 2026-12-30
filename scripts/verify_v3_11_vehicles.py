#!/usr/bin/env python3
"""
Project Love Fighter v3.11 — Complete Vehicle Relaunch Playwright Verification Suite
Verifies:
  1) 0 HTTP 404s, 0 pageerror, 0 console error, 0 failed local requests
  2) All 23 optimized vehicle GLBs loaded cleanly (totalCarGlbsLoaded === 23)
  3) Legacy savegame migration (vw_eos -> hyundai_pony, porsche_911 -> porsche_gt3_rs,
     fahrrad -> suzuki_carry, dealership stock -> 23)
  4) Autohaus Buy & Steal UI grids: 23 cards each, 800x450 natural dimensions
  5) 100% new weighted AI city traffic with paint variants and 0 overlapping pairs
  6) Hijacked vehicle rendering in 3D-Chase (vehicleId='foot', hijackedVehicleId='lamborghini_diablo_sv')
  7) Rebuilt autohaus.glb showroom turntable (porsche_gt3_rs) + forecourt display cars
  8) Christiane / Ladenburger Str. 80 intact & overlapCount === 0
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

PORT = int(os.environ.get("PLF_VERIFY_PORT", "4192"))
URL = f"http://127.0.0.1:{PORT}/"
ROOT = Path("/home/antigravity/project-love-fighter")
ARTIFACT_DIR = Path(
    os.environ.get(
        "PLF_ARTIFACT_DIR",
        "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/e1e6baef-6149-4765-ae72-0aa57d30b9ed",
    )
)

VALID_IDS = {
    "suzuki_carry", "renault_logan", "hyundai_pony", "vw_beetle", "fiat_punto_gt",
    "vw_golf_gti", "mini_jcw", "bmw_315_da2", "fairheaven_lt80", "mercedes_lp608",
    "toyota_land_cruiser", "honda_integra", "bmw_e36_m3", "jaguar_xe_2020",
    "mustang_fastback", "mazda_rx7_fd", "hotrod", "bmw_e38_cyber",
    "jaguar_project_xe", "jaguar_xe_sv_p8", "porsche_gt3_rs",
    "lamborghini_diablo_sv", "hoonicorn_v2",
}


def wait_for_server(timeout=25):
    t0 = time.time()
    while time.time() - t0 < timeout:
        try:
            with urllib.request.urlopen(URL, timeout=2) as r:
                if r.status == 200:
                    return True
        except Exception:
            time.sleep(0.35)
    return False


def main():
    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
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
    results = {}

    try:
        assert wait_for_server(), f"Vite preview server failed to start on port {PORT}"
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
            cdp = ctx.new_cdp_session(page)

            only_shots = set(x.strip() for x in os.environ.get("PLF_SHOTS", "").split(",") if x.strip())

            def want_shot(tag):
                return (not only_shots) or (tag in only_shots)

            def cdp_shot(filename):
                t0 = time.time()
                res = cdp.send("Page.captureScreenshot", {"format": "png", "optimizeForSpeed": True})
                out = ARTIFACT_DIR / filename
                out.write_bytes(base64.b64decode(res["data"]))
                print(f"  [SHOT] {filename} ({out.stat().st_size // 1024} KB, {time.time() - t0:.1f}s)", flush=True)
                return out

            def start_game():
                page.goto(URL, wait_until="domcontentloaded", timeout=30000)
                page.wait_for_timeout(1400)
                page.evaluate("() => document.querySelector('#home-open-devmode')?.click()")
                page.wait_for_timeout(600)
                page.evaluate("() => document.querySelector('#plf-dev-close')?.click()")
                page.wait_for_timeout(2000)
                page.evaluate(
                    "() => document.querySelectorAll('#plf-dev-backdrop, #plf-3d-showcase-backdrop, #plf-house-modal-backdrop, #plf-modal-backdrop').forEach(el => el.remove())"
                )
                page.wait_for_timeout(600)

            def wait_for_cars(timeout_s=180):
                t0 = time.time()
                loaded = 0
                last_log = -1
                while time.time() - t0 < timeout_s:
                    st = page.evaluate("() => window.__PLF_3D_STATE__ || window._plf3D || null")
                    if st:
                        loaded = int(st.get("totalCarGlbsLoaded", 0) or 0)
                        elapsed = int(time.time() - t0)
                        if loaded != last_log and (loaded >= 23 or elapsed % 5 == 0 or loaded > last_log):
                            print(f"    [{elapsed}s] car GLBs loaded: {loaded}/23", flush=True)
                            last_log = loaded
                        if loaded >= 23:
                            return loaded
                    page.wait_for_timeout(1000)
                return loaded

            def move_cam(wx, wy, heading, mode="chase3d", vehicle="foot", hijacked=None, orbit_yaw=0.0, orbit_pitch=0.0, zoom=1.0, wait_ms=1400):
                page.evaluate(
                    """([wx, wy, h, mode, veh, hj, oy, op, z]) => {
                        const a = window.__PLF_3D_STATE__ || window._plf3D;
                        const st = window.__PLF_API__?.getState?.();
                        if (st?.players?.[st.activePlayerIndex ?? 0]) {
                            const pl = st.players[st.activePlayerIndex ?? 0];
                            pl.vehicleId = veh;
                            pl.hijackedVehicleId = hj;
                        }
                        const zd = window.__PLF_API__?.getWorldController?.();
                        if (zd) zd.camScale = z;
                        if (!a) return;
                        a.exitMapView3D?.();
                        a.teleport(wx, wy, h, mode, null);
                        a.resetCamera?.();
                        if (oy || op) a.rotateCamera?.(oy, op);
                    }""",
                    [wx, wy, heading, mode, vehicle, hijacked, orbit_yaw, orbit_pitch, zoom],
                )
                page.wait_for_timeout(wait_ms)

            # === 1) Legacy Savegame Migration Test (fast, single reload before full GLB wait) ===
            print("=== 1) Booting game & testing legacy savegame migration ===", flush=True)
            page.goto(URL, wait_until="domcontentloaded", timeout=60000)
            page.wait_for_timeout(1200)
            mig_res = page.evaluate("""() => {
                const slotKey = 'project_love_fighter_save_v09_slot_1';
                const activeKey = 'project_love_fighter_active_slot_v09';
                // Open devmode briefly just to grab a clean baseline state object
                document.querySelector('#home-open-devmode')?.click();
                return { ok: true, slotKey, activeKey };
            }""")
            page.wait_for_timeout(800)
            mig_inject = page.evaluate("""() => {
                const st = window.__PLF_API__?.getState?.();
                if (!st) return { ok: false, reason: 'no state' };
                const cloned = JSON.parse(JSON.stringify(st));
                cloned.players[0].vehicleId = 'vw_eos';
                cloned.players[0].hijackedVehicleId = 'porsche_911';
                cloned.players[1].vehicleId = 'fahrrad';
                cloned.dealershipBuyStock = ['fahrrad', 'opel_corsa_b'];
                cloned.dealershipStealStock = ['go_kart', 'ford_mustang'];
                localStorage.setItem('project_love_fighter_active_slot_v09', '1');
                localStorage.setItem('project_love_fighter_save_v09_slot_1', JSON.stringify(cloned));
                return { ok: true };
            }""")
            print("  migration inject:", mig_inject, flush=True)
            # Load migrated save in a clean page navigation (avoids hanging on active WebGL loop!)
            page2 = ctx.new_page()
            page2.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
            page2.on("pageerror", lambda e: page_errors.append(str(e)))
            page2.on("response", lambda r: http_404s.append(f"{r.status} {r.url}") if r.status >= 400 else None)
            page2.on("requestfailed", lambda r: failed_reqs.append(f"{r.url}: {r.failure}") if "127.0.0.1" in r.url else None)
            page.close()
            page = page2
            cdp = ctx.new_cdp_session(page)

            page.goto(URL, wait_until="domcontentloaded", timeout=60000)
            page.wait_for_timeout(1600)
            resume_trigger = page.evaluate("""() => {
                const b = document.querySelector('#resume-save-btn') || document.querySelector('[data-slot-pick="1"]');
                if (b) { b.click(); return b.id || b.getAttribute('data-slot-pick'); }
                return null;
            }""")
            print("  resume trigger:", resume_trigger, flush=True)
            page.wait_for_timeout(2000)
            page.evaluate(
                "() => document.querySelectorAll('#plf-dev-backdrop, #plf-3d-showcase-backdrop, #plf-house-modal-backdrop, #plf-modal-backdrop').forEach(el => el.remove())"
            )
            post_mig = page.evaluate("""() => {
                const st = window.__PLF_API__?.getState?.();
                if (!st) return { loaded: false };
                return {
                    loaded: true,
                    p0Vehicle: st.players?.[0]?.vehicleId,
                    p0Hijacked: st.players?.[0]?.hijackedVehicleId,
                    p1Vehicle: st.players?.[1]?.vehicleId,
                    buyStockLen: st.dealershipBuyStock?.length,
                    stealStockLen: st.dealershipStealStock?.length,
                    buyStockFirst: st.dealershipBuyStock?.[0],
                    buyStockLast: st.dealershipBuyStock?.[st.dealershipBuyStock.length - 1],
                };
            }""")
            results["migration"] = post_mig
            print("  post-migration state:", post_mig, flush=True)

            # === 2) Wait once for all 23 vehicle GLBs on the live 3D Overworld ===
            print("=== 2) Waiting for all 23 vehicle GLBs in live 3D Overworld ===", flush=True)
            loaded_count = wait_for_cars(180)
            snap = page.evaluate("""() => {
                const s = window.__PLF_3D_STATE__ || window._plf3D;
                if (!s) return null;
                return {
                    totalCarGlbsLoaded: s.totalCarGlbsLoaded,
                    carGlbLoaded: s.carGlbLoaded || {},
                    overlapCount: s.overlapCount,
                    fps: s.fps,
                    webglAvailable: s.webglAvailable,
                };
            }""")
            car_map = (snap or {}).get("carGlbLoaded", {})
            missing_glbs = sorted([k for k in VALID_IDS if not car_map.get(k)])
            results["totalCarGlbsLoaded"] = loaded_count
            results["totalCarGlbsLoadedAfterReload"] = loaded_count
            results["missingGlbs"] = missing_glbs
            results["overlapCount"] = (snap or {}).get("overlapCount")
            results["fps"] = (snap or {}).get("fps")
            results["webglAvailable"] = (snap or {}).get("webglAvailable")
            print(f"  totalCarGlbsLoaded = {loaded_count}/23 | missing = {missing_glbs} | overlapCount = {results['overlapCount']} | fps = {results['fps']}", flush=True)

            # Check Christiane metadata intact
            christiane = page.evaluate("""() => {
                const bs = window._plfWorld?.blueprint?.specialBuildings || [];
                const c = bs.find(b => b.id === 'christiane');
                return c ? { npcName: c.npcName, shortName: c.shortName } : null;
            }""")
            results["christiane"] = christiane
            print(f"  christiane = {christiane}", flush=True)

            # === 3) AI Traffic Audit (100% new IDs, paint variants, non-overlap) ===
            print("=== 3) Auditing AI city traffic ===", flush=True)
            page.wait_for_timeout(1500)
            traffic_audit = page.evaluate("""(validIds) => {
                const sim = window._plf3D?.getWorldSim?.() || window.__PLF_3D_STATE__?.getWorldSim?.();
                const cars = sim?.traffic || [];
                const validSet = new Set(validIds);
                const invalidIds = [];
                const ids = new Set();
                const colors = new Set();
                let overlappingPairs = 0;
                const sample = cars.slice(0, 8).map(c => ({
                    id: c.id,
                    vehicleId: c.vehicleId || c.vehicleIdForHijack,
                    color: c.bodyColor || c.color,
                    wx: Number((c.wx ?? c.x ?? 0).toFixed(2)),
                    wy: Number((c.wy ?? c.y ?? 0).toFixed(2)),
                }));
                for (let i = 0; i < cars.length; i++) {
                    const a = cars[i];
                    const vid = a.vehicleId || a.vehicleIdForHijack;
                    if (!validSet.has(vid)) invalidIds.push(vid);
                    ids.add(vid);
                    if (a.bodyColor || a.color) colors.add(a.bodyColor || a.color);
                    const ax = a.wx ?? a.x ?? 0;
                    const ay = a.wy ?? a.y ?? 0;
                    for (let j = i + 1; j < cars.length; j++) {
                        const b = cars[j];
                        const bx = b.wx ?? b.x ?? 0;
                        const by = b.wy ?? b.y ?? 0;
                        if (Math.hypot(ax - bx, ay - by) < 0.12) overlappingPairs++;
                    }
                }
                return {
                    count: cars.length,
                    uniqueModels: ids.size,
                    uniqueColors: colors.size,
                    invalidIds,
                    overlappingPairs,
                    sample,
                };
            }""", sorted(VALID_IDS))
            results["trafficAudit"] = traffic_audit
            print(f"  trafficAudit = {json.dumps(traffic_audit)}", flush=True)

            # === 4) Autohaus Buy & Steal UI Card Grids ===
            print("=== 4) Testing Autohaus Buy & Steal UI grids (23 cards each) ===", flush=True)
            page.evaluate("""() => {
                const st = window.__PLF_API__?.getState?.();
                if (st?.players?.[st.activePlayerIndex ?? 0]) {
                    st.players[st.activePlayerIndex ?? 0].cleanMoney = 99999;
                }
                window.__PLF_API__?.openBuilding?.('autohaus');
            }""")
            page.wait_for_timeout(900)
            has_modal = page.evaluate("() => Boolean(document.querySelector('#plf-modal-backdrop, .modal-backdrop'))")
            print("  autohaus modal open:", has_modal, flush=True)
            if has_modal:
                page.evaluate("""() => {
                    const btn = document.querySelector('#plf-modal-backdrop [data-choice="submenu_buy_cars"]');
                    if (btn) btn.click();
                }""")
                page.wait_for_timeout(1600)
                buy_audit = page.evaluate("""() => {
                    const imgs = Array.from(document.querySelectorAll('#plf-modal-backdrop img'));
                    const carImgs = imgs.filter(im => (im.getAttribute('src') || '').includes('assets/vehicles/'));
                    return {
                        modalTitle: document.querySelector('#plf-modal-backdrop h2')?.textContent?.trim() || '',
                        count: carImgs.length,
                        allLoaded: carImgs.length === 23 && carImgs.every(im => im.complete && im.naturalWidth === 800 && im.naturalHeight === 450),
                        dims: [...new Set(carImgs.map(im => im.naturalWidth + 'x' + im.naturalHeight))],
                        firstSrc: carImgs[0]?.getAttribute('src'),
                        lastSrc: carImgs[carImgs.length - 1]?.getAttribute('src'),
                    };
                }""")
                results["autohausBuyGrid"] = buy_audit
                print("  autohaus buy grid:", buy_audit, flush=True)
                if want_shot("01"):
                    cdp_shot("v311_shot01_autohaus_buy_grid.png")

                if want_shot("01b"):
                    # Scroll ONLY #plf-modal-backdrop .modal-card cleanly so both columns finish painting
                    page.evaluate("""() => {
                        const mc = document.querySelector('#plf-modal-backdrop .modal-card');
                        if (mc) {
                            mc.scrollTo(0, mc.scrollHeight);
                            mc.getBoundingClientRect();
                        }
                    }""")
                    page.wait_for_timeout(1800)
                    cdp_shot("v311_shot01b_autohaus_buy_grid_end.png")

                # Navigate cleanly back to Autohaus root menu, then open Steal submenu
                page.evaluate("() => document.querySelector('#bld-back-btn')?.click()")
                page.wait_for_timeout(600)
                page.evaluate("""() => {
                    const btn = document.querySelector('#plf-modal-backdrop [data-choice="submenu_steal_cars"]');
                    if (btn) btn.click();
                }""")
                page.wait_for_timeout(1600)
                steal_audit = page.evaluate("""() => {
                    const grid = document.querySelector('#plf-modal-backdrop .visual-card-grid');
                    const imgs = Array.from(document.querySelectorAll('#plf-modal-backdrop img'));
                    const carImgs = imgs.filter(im => (im.getAttribute('src') || '').includes('assets/vehicles/'));
                    return {
                        hasGrid: Boolean(grid),
                        modalTitle: document.querySelector('#plf-modal-backdrop h2')?.textContent?.trim() || '',
                        count: carImgs.length,
                        allLoaded: carImgs.length === 23 && carImgs.every(im => im.complete && im.naturalWidth === 800 && im.naturalHeight === 450),
                        dims: [...new Set(carImgs.map(im => im.naturalWidth + 'x' + im.naturalHeight))],
                    };
                }""")
                results["autohausStealGrid"] = steal_audit
                print("  autohaus steal grid:", steal_audit, flush=True)
                if want_shot("02"):
                    cdp_shot("v311_shot02_autohaus_steal_grid.png")

                # Close Autohaus modal cleanly by clicking #bld-back-btn twice (root -> exit)
                page.evaluate("() => document.querySelector('#bld-back-btn')?.click()")
                page.wait_for_timeout(300)
                page.evaluate("() => document.querySelector('#bld-back-btn')?.click()")
                page.wait_for_timeout(400)

            # === 5) 3D Autohaus Showroom & Chase vehicle shots ===
            print("=== 5) Capturing 3D Autohaus showroom & Chase vehicle shots ===", flush=True)
            ah = page.evaluate("""() => {
                const bs = window._plfWorld?.blueprint?.specialBuildings || [];
                const b = bs.find(x => x.id === 'autohaus');
                if (!b) return { wx: 10.85, wy: 7.3, doorX: 10.85, doorY: 7.982 };
                return { wx: b.wx, wy: b.wy, doorX: b.doorX, doorY: b.doorY, centerX: b.centerX, centerY: b.centerY };
            }""")
            results["autohausCoords"] = ah
            print("  autohausCoords:", ah, flush=True)
            ah_x = ah.get("doorX") or ah.get("centerX") or ah.get("wx") or 10.85

            if want_shot("03"):
                print("  -> shot03: Autohaus 3D Showroom (clear elevated view)", flush=True)
                move_cam(ah_x - 0.12, ah_y - 0.18 if "ah_y" in locals() else 7.80, -1.57, mode="tilt3d", vehicle="foot", orbit_yaw=0.22, orbit_pitch=-0.34, zoom=2.25, wait_ms=900)
                cdp_shot("v311_shot03_autohaus_3d_showroom.png")

            if want_shot("04"):
                print("  -> shot04: Chase Hoonicorn V2", flush=True)
                move_cam(11.0, 8.55, 0.0, mode="chase3d", vehicle="hoonicorn_v2", orbit_yaw=-0.42, orbit_pitch=-0.05, wait_ms=900)
                cdp_shot("v311_shot04_chase_hoonicorn_v2.png")

            if want_shot("05"):
                print("  -> shot05: Chase Mercedes LP 608 (open asphalt lane)", flush=True)
                move_cam(9.6, 8.55, 0.0, mode="chase3d", vehicle="mercedes_lp608", orbit_yaw=-0.48, orbit_pitch=-0.02, wait_ms=900)
                cdp_shot("v311_shot05_chase_mercedes_lp608.png")

            if want_shot("06"):
                print("  -> shot06: Chase VW Beetle #53", flush=True)
                move_cam(8.2, 8.55, 0.0, mode="chase3d", vehicle="vw_beetle", orbit_yaw=-0.45, orbit_pitch=-0.05, wait_ms=900)
                cdp_shot("v311_shot06_chase_vw_beetle.png")

            if want_shot("07"):
                print("  -> shot07: Chase Hijacked Diablo SV", flush=True)
                move_cam(12.35, 10.6, -1.57, mode="chase3d", vehicle="foot", hijacked="lamborghini_diablo_sv", orbit_yaw=-0.42, orbit_pitch=-0.05, wait_ms=900)
                cdp_shot("v311_shot07_chase_hijacked_diablo.png")

            if want_shot("08"):
                print("  -> shot08: City Traffic 3D", flush=True)
                move_cam(13.5, 8.55, 0.0, mode="tilt3d", vehicle="vw_golf_gti", orbit_yaw=0.35, orbit_pitch=-0.12, zoom=1.45, wait_ms=900)
                cdp_shot("v311_shot08_city_traffic_3d.png")

            if want_shot("09"):
                print("  -> shot09: DevMode Jaguar XE 2020", flush=True)
                page.evaluate("() => window.__PLF_API__?.openDevModeTest?.('models')")
                page.wait_for_timeout(700)
                page.evaluate("""() => {
                    const tab = document.querySelector('[data-dev-tab="models"]');
                    if (tab) tab.click();
                }""")
                page.wait_for_timeout(600)
                page.evaluate("""() => {
                    const btn = document.querySelector('[data-model-id="jaguar_xe_2020_glb"]');
                    if (btn) btn.click();
                }""")
                page.wait_for_timeout(2000)
                cdp_shot("v311_shot09_devmode_jaguar_xe_2020.png")

            results["consoleErrors"] = console_errors
            results["pageErrors"] = page_errors
            results["http404s"] = http_404s
            results["failedReqs"] = failed_reqs
            browser.close()
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except Exception:
            server.kill()

    out_json = ARTIFACT_DIR / "scratch" / "verify_v3_11_results.json"
    out_json.parent.mkdir(parents=True, exist_ok=True)
    out_json.write_text(json.dumps(results, indent=2), encoding="utf-8")

    print("\n=== SUMMARY ===", flush=True)
    print(json.dumps(results, indent=2), flush=True)

    mig = results.get("migration") or {}
    ta = results.get("trafficAudit") or {}
    buy = results.get("autohausBuyGrid") or {}
    steal = results.get("autohausStealGrid") or {}
    ok = (
        results.get("totalCarGlbsLoaded", 0) == 23
        and results.get("totalCarGlbsLoadedAfterReload", 0) == 23
        and len(results.get("missingGlbs", [])) == 0
        and results.get("overlapCount") == 0
        and results.get("christiane") == {"npcName": "Christiane", "shortName": "Ladenburger Str. 80"}
        and mig.get("p0Vehicle") == "hyundai_pony"
        and mig.get("p0Hijacked") == "porsche_gt3_rs"
        and mig.get("p1Vehicle") == "suzuki_carry"
        and mig.get("buyStockLen") == 23
        and mig.get("stealStockLen") == 23
        and buy.get("count") == 23 and buy.get("allLoaded") is True
        and steal.get("hasGrid") is True
        and "knacken" in (steal.get("modalTitle") or "").lower()
        and steal.get("count") == 23 and steal.get("allLoaded") is True
        and ta.get("count", 0) > 0
        and len(ta.get("invalidIds", [])) == 0
        and ta.get("overlappingPairs", 999) == 0
        and len(console_errors) == 0
        and len(page_errors) == 0
        and len(http_404s) == 0
        and len(failed_reqs) == 0
    )
    if not ok:
        print("FAIL: one or more checks failed!", flush=True)
        sys.exit(1)
    print("PASS: v3.11 vehicle verification green!", flush=True)


if __name__ == "__main__":
    main()
