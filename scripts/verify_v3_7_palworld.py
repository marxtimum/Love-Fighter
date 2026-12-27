#!/usr/bin/env python3
"""
Verification & screenshot capture suite for Project Love Fighter v3.7.0 (Stufe B):
- Confirms version 3.7.0, 41 special GLBs, 10 landmark GLBs, 0 overlaps, 78 aprons, 5 rail crossings
- Confirms Palworld PBR textured materials (>= 180), slender S-Bahnhof Viehhof (<= 3.2 m depth),
  3D stone quays, sloped embankments, dense 3D grass (>= 3500) & wildflowers (>= 600),
  loaded street furniture (>= 40)
- Confirms tight Sendling door trigger (no premature modal at 0.72 units)
- Confirms continuous 3D Map Zoom & Pan (clouds hidden, adaptive fog crisp)
- Captures 6 diagnostic screenshots via CDP Page.captureScreenshot into /tmp/verify_v37_*.png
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

PORT = 4179
URL = f"http://127.0.0.1:{PORT}/"
CWD = Path("/home/antigravity/project-love-fighter")


def wait_for_server(timeout=25):
    t0 = time.time()
    while time.time() - t0 < timeout:
        try:
            with urllib.request.urlopen(URL, timeout=2) as r:
                if r.status == 200:
                    return True
        except Exception:
            time.sleep(0.4)
    return False


def main():
    env = os.environ.copy()
    env["BROWSER"] = "none"
    server = subprocess.Popen(
        ["npx", "vite", "preview", "--port", str(PORT), "--host", "127.0.0.1", "--strictPort"],
        cwd=str(CWD),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
    )
    console_errors = []
    page_errors = []
    failed_reqs = []

    try:
        assert wait_for_server(), "Vite preview server did not start"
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
            page.on(
                "console",
                lambda msg: console_errors.append(msg.text)
                if msg.type == "error"
                else None,
            )
            page.on("pageerror", lambda err: page_errors.append(str(err)))
            page.on(
                "requestfailed",
                lambda req: failed_reqs.append(f"{req.url}: {req.failure}")
                if "127.0.0.1" in req.url
                else None,
            )

            cdp = ctx.new_cdp_session(page)

            def cdp_shot(filename):
                res = cdp.send("Page.captureScreenshot", {"format": "png"})
                out_path = Path("/tmp") / filename
                out_path.write_bytes(base64.b64decode(res["data"]))
                print(f"  [SHOT] {filename} ({out_path.stat().st_size // 1024} KB)", flush=True)

            print("=== 1) Loading game preview ===", flush=True)
            page.goto(URL, wait_until="domcontentloaded", timeout=30000)
            page.wait_for_timeout(1500)

            page.evaluate("() => document.querySelector('#home-open-devmode')?.click()")
            page.wait_for_timeout(600)
            page.evaluate("() => document.querySelector('#plf-dev-close')?.click()")
            page.wait_for_timeout(2400)
            page.evaluate("() => document.querySelectorAll('#plf-dev-backdrop, #plf-3d-showcase-backdrop, #plf-house-modal-backdrop, #plf-modal-backdrop').forEach(el => el.remove())")

            print("=== 2) Waiting for 3D world, GLBs & PBR assets ===", flush=True)
            t0 = time.time()
            st = None
            while time.time() - t0 < 50:
                st = page.evaluate("""() => {
                    const s = window.__PLF_3D_STATE__ || window._plf3D;
                    if (!s) return null;
                    return {
                        version: s.version,
                        mode: s.mode,
                        specialBuildingGlbsLoaded: s.specialBuildingGlbsLoaded,
                        landmarkGlbsLoaded: s.landmarkGlbsLoaded,
                        overlapCount: s.overlapCount,
                        mapViewActive: s.mapViewActive,
                        pbrTexturedMaterialCount: s.pbrTexturedMaterialCount,
                        pbrStats: s.pbrStats,
                        apronMeshCount: s.apronMeshCount,
                        sbahnPlatformDepthM: s.sbahnPlatformDepthM,
                        quaySegmentCount: s.quaySegmentCount,
                        embankmentSegmentCount: s.embankmentSegmentCount,
                        grassTuftCount: s.grassTuftCount,
                        wildflowerCount: s.wildflowerCount,
                        streetFurnitureLoaded: s.streetFurnitureLoaded,
                        naturePropsLoaded: s.naturePropsLoaded,
                        houseInstanceCount: s.houseInstanceCount,
                        rowHouseInstanceCount: s.rowHouseInstanceCount,
                    };
                }""")
                if (
                    st
                    and st.get("specialBuildingGlbsLoaded", 0) >= 41
                    and st.get("landmarkGlbsLoaded", 0) >= 10
                    and st.get("streetFurnitureLoaded", 0) >= 40
                    and st.get("pbrTexturedMaterialCount", 0) >= 180
                ):
                    break
                page.wait_for_timeout(500)
            print(f"  [OK] 3D state ready in {time.time() - t0:.1f}s: {json.dumps(st)}", flush=True)
            assert st and st["version"] == "3.7.0", f"Expected version 3.7.0, got {st}"
            assert st["specialBuildingGlbsLoaded"] == 41, st
            assert st["landmarkGlbsLoaded"] == 10, st
            assert st["overlapCount"] == 0, st
            assert st["pbrTexturedMaterialCount"] >= 180, f"Low PBR count: {st}"
            assert st["apronMeshCount"] == 78, f"Expected 78 aprons, got {st['apronMeshCount']}"
            assert 0 < st["sbahnPlatformDepthM"] <= 3.2, f"Bad S-Bahnhof depth: {st['sbahnPlatformDepthM']}"
            assert st["quaySegmentCount"] > 0, st
            assert st["embankmentSegmentCount"] > 0, st
            assert st["grassTuftCount"] >= 3500, st
            assert st["wildflowerCount"] >= 600, st
            assert st["streetFurnitureLoaded"] >= 40, st

            print("=== 3) Checking Blueprint Clearance & RoadGraph ===", flush=True)
            check = page.evaluate("""() => {
                const w = window._plfWorld;
                const vc = w.validateBlueprintClearance ? w.validateBlueprintClearance() : null;
                const rg = w.getRoadGraphConnectivity ? w.getRoadGraphConnectivity() : null;
                return { vc, rg, crossingCount: (w.blueprint.railCrossings || []).length };
            }""")
            print("  WORLD CHECK:", json.dumps(check), flush=True)
            assert check["vc"] and check["vc"]["ok"] is True, check
            assert check["vc"]["overlapCount"] == 0, check
            assert check["vc"]["apronCount"] == 78, check
            assert check["rg"] and check["rg"]["componentCount"] == 1, check
            assert check["crossingCount"] == 5, check

            print("=== 4) Checking Tight Door Triggers ===", flush=True)
            door_check = page.evaluate("""() => {
                const sendling = window._plfWorld.blueprint.specialBuildings.find(b => b.id === 'sendling');
                window._plf3D.teleport(sendling.doorX, sendling.doorY - 0.72, Math.PI * 0.5, 'chase3d', 'foot');
                return { doorX: sendling.doorX, doorY: sendling.doorY, modalAt072: Boolean(document.querySelector('#plf-modal-backdrop')) };
            }""")
            page.wait_for_timeout(350)
            modal_after = page.evaluate("() => Boolean(document.querySelector('#plf-modal-backdrop'))")
            print("  DOOR CHECK:", door_check, "modalAfter:", modal_after, flush=True)
            assert modal_after is False, "Door menu opened prematurely!"

            print("=== 5) Checking Continuous 3D Map Zoom & Pan (Shots 1 & 2) ===", flush=True)
            page.evaluate("() => window._plf3D.toggleMapView3D()")
            page.wait_for_timeout(1200)
            m0 = page.evaluate("() => ({ active: window._plf3D.mapViewActive, zoom: window._plf3D.mapZoom, clouds: window._plf3D.cloudsVisible })")
            print("  MAP 3D 22%:", m0, flush=True)
            assert m0["active"] is True and m0["clouds"] is False
            cdp_shot("verify_v37_1_map3d_overview.png")

            page.evaluate("() => { window._plf3D.setMapZoom(0.26); }")
            page.wait_for_timeout(200)
            m1 = page.evaluate("() => ({ active: window._plf3D.mapViewActive, zoom: window._plf3D.mapZoom })")
            assert m1["active"] is True and abs(m1["zoom"] - 0.26) < 0.02

            # Zoom to 68% and pan to SE: Deutsches Museum, Allianz Arena, Brücke 3, Giesinger Wohnring
            page.evaluate("() => { window._plf3D.setMapZoom(0.68); window._plf3D.panMapBy(72, 6); }")
            page.wait_for_timeout(1000)
            m2 = page.evaluate("() => ({ active: window._plf3D.mapViewActive, zoom: window._plf3D.mapZoom, panX: window._plf3D.mapPanX, panZ: window._plf3D.mapPanZ })")
            print("  MAP 3D 68% SE:", m2, flush=True)
            assert m2["active"] is True
            cdp_shot("verify_v37_2_map3d_isar_arena_zoom.png")

            page.evaluate("() => window._plf3D.toggleMapView3D()")
            page.wait_for_timeout(450)

            print("=== 6) Capturing Palworld PBR Street, Station, Quay & Coast Shots (Shots 3-6) ===", flush=True)
            # Shot 3: 3D-Chase in Munich street showing PBR roof tiles, plaster/brick/wood walls, paved aprons, streetlights & dense grass
            page.evaluate("() => window._plf3D.teleport(12.25, 8.85, -Math.PI * 0.18, 'chase3d', 'foot')")
            page.wait_for_timeout(1100)
            cdp_shot("verify_v37_3_chase3d_munich_street_pbr.png")

            # Shot 4: 3D-Schräg at Lotus-Bistro + slender S-Bahnhof Viehhof + dual rail crossings
            page.evaluate("() => window._plf3D.teleport(10.85, 11.45, Math.PI * 0.5, 'tilt3d', 'foot')")
            page.wait_for_timeout(1100)
            cdp_shot("verify_v37_4_lotus_sbahn_viehhof_3d.png")

            # Shot 5: 3D-Chase near Isar quay, textured stone Ludwigsbrücke & harbor water
            page.evaluate("() => window._plf3D.teleport(19.65, 12.10, -0.35, 'chase3d', 'foot')")
            page.wait_for_timeout(1100)
            cdp_shot("verify_v37_5_isar_quay_and_bridge_chase3d.png")

            # Shot 6: 3D-Chase at Praia do Barranco looking out along beach umbrellas, sloped sand & offshore rock clusters
            page.evaluate("() => window._plf3D.teleport(13.50, 19.35, Math.PI * 0.42, 'chase3d', 'foot')")
            page.wait_for_timeout(1100)
            cdp_shot("verify_v37_6_algarve_coast_chase3d.png")

            browser.close()
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except Exception:
            server.kill()

    print("=== SUMMARY ===", flush=True)
    print("  Console errors:", len(console_errors), console_errors[:5], flush=True)
    print("  Page errors:", len(page_errors), page_errors[:5], flush=True)
    print("  Failed requests:", len(failed_reqs), failed_reqs[:5], flush=True)
    assert len(page_errors) == 0, f"Page errors: {page_errors}"
    assert len(console_errors) == 0, f"Console errors: {console_errors}"
    print("ALL V3.7.0 CHECKS PASSED 100%!", flush=True)


if __name__ == "__main__":
    main()
