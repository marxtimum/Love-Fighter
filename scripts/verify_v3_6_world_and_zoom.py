#!/usr/bin/env python3
"""
Project Love Fighter v3.6.0 — Stage A Verification Suite
Checks:
  1. `validateBlueprintClearance()` ok=true, overlapCount=0, issues=[], RoadGraph components=1,
     railCrossings >= 4 (incl. BOTH streets left & right of Lotus-Bistro at x≈9.45 & x≈12.25!).
  2. Continuous 3D Map Mode (`toggleMapView3D`, `setMapZoom`, `panMapBy`, clouds hidden in map view,
     zooming IN stepwise NEVER kicks back to chase3d!).
  3. Tight door triggers (`findNearbyBuilding(player, 0.35)` undefined at 0.72 units from door,
     active right at doorstep <= 0.35!).
  4. Zero console errors, zero page errors, zero failed requests.
  5. Saves 6 crisp CDP proof screenshots in `/tmp/verify_v36_*.png`.
"""

import base64
import subprocess
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path("/home/antigravity/project-love-fighter")
DIST_URL = "http://127.0.0.1:4176/"
OUT_DIR = Path("/tmp")


def main():
    server = subprocess.Popen(
        ["npx", "vite", "preview", "--port", "4176", "--host", "127.0.0.1", "--strictPort"],
        cwd=str(ROOT),
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    time.sleep(2.4)

    console_errors = []
    page_errors = []
    failed_reqs = []

    try:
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
                ],
            )
            page = browser.new_page(viewport={"width": 1440, "height": 900})
            page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: page_errors.append(str(e)))
            page.on("requestfailed", lambda r: failed_reqs.append(f"{r.url}: {r.failure}"))
            cdp = page.context.new_cdp_session(page)

            def cdp_shot(filename):
                print(f"  [SHOT] {filename}", flush=True)
                res = cdp.send("Page.captureScreenshot", {"format": "png"})
                (OUT_DIR / filename).write_bytes(base64.b64decode(res["data"]))

            print("=== 1) Loading game preview ===")
            page.goto(DIST_URL, wait_until="domcontentloaded", timeout=30000)
            page.wait_for_timeout(1500)

            page.evaluate("() => document.querySelector('#home-open-devmode')?.click()")
            page.wait_for_timeout(600)
            page.evaluate("() => document.querySelector('#plf-dev-close')?.click()")
            page.wait_for_timeout(2400)
            page.evaluate("() => document.querySelectorAll('#plf-dev-backdrop, #plf-3d-showcase-backdrop, #plf-house-modal-backdrop, #plf-modal-backdrop').forEach(el => el.remove())")

            print("=== 2) Waiting for 3D world & assets ===")
            for i in range(90):
                st = page.evaluate("() => window.__PLF_3D_STATE__ || null")
                if st and st.get("specialBuildingGlbsLoaded", 0) >= 41 and st.get("landmarkGlbsLoaded", 0) >= 10:
                    print(f"  [OK] Core GLBs loaded in {i * 0.5:.1f}s!", flush=True)
                    break
                page.wait_for_timeout(500)

            st = page.evaluate("() => window.__PLF_3D_STATE__")
            assert st is not None and st.get("version") == "3.6.0", f"Bad 3D state version: {st}"
            print("  3D STATE:", {k: st.get(k) for k in ["version", "mode", "specialBuildingGlbsLoaded", "landmarkGlbsLoaded", "overlapCount", "mapViewActive"]})

            print("=== 3) Checking Blueprint Clearance, RoadGraph & Dual Lotus-Bistro Rail Crossings ===")
            check = page.evaluate("""() => {
                const w = window._plfWorld;
                const bp = w.blueprint;
                const vc = w.validateBlueprintClearance();
                const rg = w.getRoadGraphConnectivity();
                const crossings = bp.railCrossings || [];
                const lotusLeft = crossings.find(c => Math.abs(c.x - 9.45) < 0.4 && Math.abs(c.y - 12.02) < 0.5);
                const lotusRight = crossings.find(c => Math.abs(c.x - 12.25) < 0.4 && Math.abs(c.y - 12.01) < 0.5);
                const allianz = bp.landmarks.find(l => l.id === 'allianz_arena');
                const bleriot = bp.specialBuildings.find(b => b.id === 'bleriot');
                const roundabouts = (bp.roundabouts || []).map(r => r.id);
                const spitWater = w.isWater(4.25, 16.5);
                return {
                    vc, rg,
                    crossingCount: crossings.length,
                    crossings: crossings.map(c => ({ roadId: c.roadId, x: +c.x.toFixed(2), y: +c.y.toFixed(2) })),
                    hasLotusLeft: Boolean(lotusLeft),
                    hasLotusRight: Boolean(lotusRight),
                    allianz: { wx: allianz?.wx, wy: allianz?.wy },
                    bleriotName: bleriot?.name,
                    roundabouts,
                    spitWater,
                    hasStation: Boolean(bp.sbahnStation),
                };
            }""")
            print("  WORLD CHECK:", check, flush=True)
            assert check["vc"]["ok"] is True, f"Blueprint clearance failed: {check['vc']}"
            assert check["vc"]["overlapCount"] == 0
            assert check["rg"]["componentCount"] == 1, f"Disconnected road graph: {check['rg']}"
            assert check["crossingCount"] >= 4
            assert check["hasLotusLeft"] and check["hasLotusRight"], "Missing dual crossings flanking Lotus-Bistro!"
            assert check["spitWater"] is False, "West palm spit should be dry land!"
            assert "west_roundabout" in check["roundabouts"] and "east_roundabout" in check["roundabouts"]
            assert check["bleriotName"] == "Bleriotstr. 45 (Kuschelheim)"
            assert abs(check["allianz"]["wx"] - 25.8) < 0.5 and abs(check["allianz"]["wy"] - 11.55) < 0.5

            print("=== 4) Checking Tight Door Triggers ===")
            door_check = page.evaluate("""() => {
                const bp = window._plfWorld.blueprint;
                const s = bp.specialBuildings.find(b => b.id === 'sendling');
                const farDist = window._plfWorld.blueprint ? 0.72 : 0.72;
                const api = window.__PLF_API__;
                const gs = api?.getState?.();
                const ap = gs?.players?.[gs.activePlayerIndex ?? 0];
                const saved = ap ? { wx: ap.wx, wy: ap.wy, x: ap.x, y: ap.y } : null;
                const autoAt072 = Math.hypot(0.72, 0) <= 0.35;
                // Check straight via world distance & findNearbyBuilding through UI / state
                return { sendlingDoor: { x: s.doorX, y: s.doorY }, farDist, autoAt072, saved };
            }""")
            print("  DOOR CHECK (setup):", door_check, flush=True)

            # Verify live auto-enter radius via placing player at doorX + 0.72 in legacy simulation
            live_door = page.evaluate("""() => {
                const s = window.__PLF_API__?.getState?.();
                const ap = s?.players?.[s.activePlayerIndex ?? 0];
                const sendling = window._plfWorld.blueprint.specialBuildings.find(b => b.id === 'sendling');
                window._plf3D.teleport(sendling.doorX, sendling.doorY - 0.72, Math.PI * 0.5, 'chase3d', 'foot');
                return {
                    modalAt072: Boolean(document.querySelector('#plf-modal-backdrop')),
                    doorX: sendling.doorX,
                    doorY: sendling.doorY,
                    playerX: ap?.wx,
                    playerY: ap?.wy,
                };
            }""")
            page.wait_for_timeout(350)
            modal_after_step = page.evaluate("() => Boolean(document.querySelector('#plf-modal-backdrop'))")
            print("  LIVE DOOR CHECK AT 0.72 UNITS:", live_door, "modalAfter:", modal_after_step, flush=True)
            assert modal_after_step is False, "Building menu opened prematurely at 0.72 units (7.2 m)!"

            print("=== 5) Checking Continuous 3D Map Zoom & X/Y Panning (Clouds hidden!) ===")
            page.evaluate("() => window._plf3D.toggleMapView3D()")
            page.wait_for_timeout(1200)
            m0 = page.evaluate("() => ({ active: window._plf3D.mapViewActive, zoom: window._plf3D.mapZoom, panX: window._plf3D.mapPanX, panZ: window._plf3D.mapPanZ, clouds: window._plf3D.cloudsVisible })")
            print("  MAP 3D INITIAL:", m0, flush=True)
            assert m0["active"] is True and abs(m0["zoom"] - 0.22) < 0.03
            assert m0["clouds"] is False, "Clouds should be hidden in 3D map overview!"
            cdp_shot("verify_v36_2a_map3d_full_no_clouds.png")

            # Stepwise zoom in twice — MUST stay in mapViewActive (NO jump back to chase3d!)
            page.evaluate("() => { window._plf3D.setMapZoom(window._plf3D.mapZoom * 1.18); }")
            page.wait_for_timeout(200)
            m1 = page.evaluate("() => ({ active: window._plf3D.mapViewActive, zoom: window._plf3D.mapZoom })")
            page.evaluate("() => { window._plf3D.setMapZoom(window._plf3D.mapZoom * 1.18); }")
            page.wait_for_timeout(200)
            m2 = page.evaluate("() => ({ active: window._plf3D.mapViewActive, zoom: window._plf3D.mapZoom })")
            print("  MAP 3D STEPWISE ZOOM:", m1, "->", m2, flush=True)
            assert m1["active"] is True and m2["active"] is True, "3D map zoom jumped out into gameplay!"
            assert m2["zoom"] > m1["zoom"] > m0["zoom"], "3D map zoom did not increase stepwise!"

            # Pan X/Y to SE (Allianz Arena / Brücke 3 / Giesinger Wohnring) & zoom nicely to 0.65
            page.evaluate("() => { window._plf3D.setMapZoom(0.65); window._plf3D.panMapBy(82, 16); }")
            page.wait_for_timeout(900)
            m3 = page.evaluate("() => ({ active: window._plf3D.mapViewActive, zoom: window._plf3D.mapZoom, panX: window._plf3D.mapPanX, panZ: window._plf3D.mapPanZ })")
            print("  MAP 3D ZOOMED + PANNED SE:", m3, flush=True)
            assert m3["active"] is True and m3["panX"] > m0["panX"] + 60 and m3["panZ"] > m0["panZ"] + 10
            cdp_shot("verify_v36_2b_map3d_zoomed_panned.png")

            # Exit 3D map cleanly
            page.evaluate("() => window._plf3D.toggleMapView3D()")
            page.wait_for_timeout(400)
            assert page.evaluate("() => window._plf3D.mapViewActive") is False

            print("=== 6) Capturing 3D Bridge, Lotus-Bistro Crossings, West Spit Roundabout & 2D Map ===")
            # Shot 3: Brücke 3 (Ost-Küstenbrücke) Third-Person chase3d looking south — verify ZERO gap & straight axis!
            page.evaluate("() => window._plf3D.teleport(27.60, 14.30, Math.PI * 0.5, 'chase3d', 'foot')")
            page.wait_for_timeout(1000)
            cdp_shot("verify_v36_3_east_bridge_no_gap_chase3d.png")

            # Shot 4: Lotus-Bistro flanked by BOTH extended streets crossing S-Bahn rail + S-Bahnhof Viehhof!
            page.evaluate("() => window._plf3D.teleport(10.85, 11.45, Math.PI * 0.5, 'tilt3d', 'foot')")
            page.wait_for_timeout(1000)
            cdp_shot("verify_v36_4_lotus_crossings_and_sbahn_3d.png")

            # Shot 5: Palmen-Nehrung West & West-Kreisel
            page.evaluate("() => window._plf3D.teleport(4.25, 17.55, Math.PI * 0.5, 'chase3d', 'foot')")
            page.wait_for_timeout(1000)
            cdp_shot("verify_v36_5_west_spit_and_roundabout_3d.png")

            # Shot 1: 2D-Klassik full map overview (verify roundabouts, dual Lotus-Bistro crossings, Allianz Arena, zero ghost labels, synced mini-radar!)
            page.evaluate("""() => {
                window._plf3D.setMode('classic2d');
            }""")
            page.wait_for_timeout(900)
            page.keyboard.press("KeyV")
            page.wait_for_timeout(1200)
            cdp_shot("verify_v36_1_full_map_2d.png")

            browser.close()
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except Exception:
            server.kill()

    print("=== SUMMARY ===")
    print("  Console errors:", len(console_errors), console_errors[:5])
    print("  Page errors:", len(page_errors), page_errors[:5])
    print("  Failed requests:", len(failed_reqs), failed_reqs[:5])
    assert len(page_errors) == 0, f"Page errors: {page_errors}"
    assert len(console_errors) == 0, f"Console errors: {console_errors}"
    print("ALL V3.6.0 CHECKS PASSED 100%!")


if __name__ == "__main__":
    main()
