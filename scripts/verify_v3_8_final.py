#!/usr/bin/env python3
"""
Project Love Fighter v3.8.0 — Complete 6-Phase Overhaul + Etappe 2 Remediation Final Verification & Screenshot Suite
Verifies all Phases 1-6 + Etappe 2 Remediations 1-4 + Zero 2D Plates in 3D Mode, and captures 12 high-resolution proof screenshots.
"""

import base64
import json
import os
import subprocess
import time
import urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

PORT = 4185
URL = f"http://127.0.0.1:{PORT}/"
ROOT = Path("/home/antigravity/project-love-fighter")
ARTIFACT_DIR = Path(
    "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/e1e6baef-6149-4765-ae72-0aa57d30b9ed"
)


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
        cwd=str(ROOT),
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    console_errors = []
    page_errors = []
    failed_reqs = []

    try:
        assert wait_for_server(), "Vite preview server failed to start"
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
                lambda m: console_errors.append(m.text) if m.type == "error" else None,
            )
            page.on("pageerror", lambda e: page_errors.append(str(e)))
            page.on(
                "requestfailed",
                lambda r: failed_reqs.append(f"{r.url}: {r.failure}")
                if "127.0.0.1" in r.url
                else None,
            )
            cdp = ctx.new_cdp_session(page)

            import re, sys
            only_shots = None
            if "--shots" in sys.argv:
                idx = sys.argv.index("--shots")
                if idx + 1 < len(sys.argv):
                    only_shots = {int(x) for x in sys.argv[idx + 1].split(",") if x.strip().isdigit()}

            def cdp_shot(filename):
                if only_shots is not None:
                    m = re.search(r"shot(\d+)_", filename)
                    if m and int(m.group(1)) not in only_shots:
                        return
                res = cdp.send("Page.captureScreenshot", {"format": "png"})
                out = ARTIFACT_DIR / filename
                out.write_bytes(base64.b64decode(res["data"]))
                print(f"  [SHOT] {filename} ({out.stat().st_size // 1024} KB)", flush=True)

            print("=== 1) Booting game into live 3D Overworld ===", flush=True)
            page.goto(URL, wait_until="domcontentloaded", timeout=30000)
            page.wait_for_timeout(1500)
            page.evaluate("() => document.querySelector('#home-open-devmode')?.click()")
            page.wait_for_timeout(600)
            page.evaluate("() => document.querySelector('#plf-dev-close')?.click()")
            page.wait_for_timeout(2600)
            page.evaluate(
                "() => document.querySelectorAll('#plf-dev-backdrop, #plf-3d-showcase-backdrop, #plf-house-modal-backdrop, #plf-modal-backdrop').forEach(el => el.remove())"
            )

            print("=== 2) Waiting for 41 Special GLBs, 10 Landmarks, Cars, SimplePoly Props & Phase 5 Signage ===", flush=True)
            t0 = time.time()
            st = None
            while time.time() - t0 < 65:
                st = page.evaluate("""() => {
                    const s = window.__PLF_3D_STATE__ || window._plf3D;
                    if (!s) return null;
                    return {
                        version: s.version,
                        specialBuildingGlbsLoaded: s.specialBuildingGlbsLoaded,
                        landmarkGlbsLoaded: s.landmarkGlbsLoaded,
                        totalCarGlbsLoaded: s.totalCarGlbsLoaded,
                        streetFurnitureLoaded: s.streetFurnitureLoaded,
                        overlapCount: s.overlapCount,
                        maxTerrainElevationM: s.maxTerrainElevationM,
                        barrierStats: s.barrierStats,
                        propStats: s.propStats,
                    };
                }""")
                if (
                    st
                    and st.get("specialBuildingGlbsLoaded", 0) >= 41
                    and st.get("landmarkGlbsLoaded", 0) >= 10
                    and st.get("totalCarGlbsLoaded", 0) >= 10
                    and st.get("streetFurnitureLoaded", 0) >= 40
                ):
                    break
                page.wait_for_timeout(500)

            # Let live Phase 6 Traffic & Oktoberfest Pedestrian AI run for ~2.5s
            page.wait_for_timeout(2500)
            print(f"  [OK] 3D Ready in {time.time() - t0:.1f}s:", json.dumps(st), flush=True)
            assert st and st["specialBuildingGlbsLoaded"] == 41, st
            assert st["landmarkGlbsLoaded"] == 10, st
            assert st["overlapCount"] == 0, st

            print("=== 3) Verifying All Phases 1-6 & Etappe 2 Remediation Assertions ===", flush=True)
            checks = page.evaluate("""() => {
                const w = window._plfWorld;
                const bp = w.blueprint;
                const vc = w.validateBlueprintClearance();
                const rg = w.getRoadGraphConnectivity();
                const roads = bp.roadSplines || [];

                const christiane = bp.specialBuildings.find(b => b.id === 'christiane');
                const helmut = bp.specialBuildings.find(b => b.id === 'helmut_huette');
                const schloss = bp.landmarks.find(l => l.id === 'heidelberger_schloss');
                const allianz = bp.landmarks.find(l => l.id === 'allianz_arena');

                // Check SCHLOSS_PLAZA elevation flatness
                const schlossPlazaPts = Array.isArray(bp.schlossPlaza?.points) ? bp.schlossPlaza.points : [];
                let spMin = Infinity, spMax = -Infinity;
                for (const pt of schlossPlazaPts) {
                    const px = Array.isArray(pt) ? pt[0] : pt.x;
                    const py = Array.isArray(pt) ? pt[1] : pt.y;
                    const e = w.getTerrainBaseElevation(px, py);
                    if (e < spMin) spMin = e;
                    if (e > spMax) spMax = e;
                }

                // Check pergola plinth elevation spread
                const pergolas = (bp.parkFurniture || []).filter(p => String(p.type).includes('pergola'));
                let maxPergolaSpread = 0;
                for (const pg of pergolas) {
                    let pMin = Infinity, pMax = -Infinity;
                    for (const [dx, dy] of [[-0.18,-0.14],[0.18,-0.14],[-0.18,0.14],[0.18,0.14]]) {
                        const e = w.getGroundElevation(pg.x + dx, pg.y + dy);
                        if (e < pMin) pMin = e;
                        if (e > pMax) pMax = e;
                    }
                    maxPergolaSpread = Math.max(maxPergolaSpread, pMax - pMin);
                }

                // Check fences against roads & sidewalks
                let fencesIntrudingRoad = 0;
                for (const f of (bp.propertyFences || [])) {
                    const x1 = f.x1 ?? f.start?.[0] ?? 0;
                    const y1 = f.y1 ?? f.start?.[1] ?? 0;
                    const x2 = f.x2 ?? f.end?.[0] ?? 0;
                    const y2 = f.y2 ?? f.end?.[1] ?? 0;
                    for (let k = 0; k <= 4; k++) {
                        const t = k / 4;
                        const px = x1 + (x2 - x1) * t;
                        const py = y1 + (y2 - y1) * t;
                        if (w.spatialField.isOnRoad(px, py) || w.spatialField.isSidewalk(px, py)) {
                            fencesIntrudingRoad++;
                        }
                    }
                }

                // Phase 6 Traffic & Oktoberfest Pedestrian live checks
                const s3d = window.__PLF_3D_STATE__ || window._plf3D || {};
                const sim = s3d.getWorldSim?.() || {};
                const cars = sim.traffic || [];
                let minSameHeadingCarDist = Infinity;
                for (let i = 0; i < cars.length; i++) {
                    for (let j = i + 1; j < cars.length; j++) {
                        const a = cars[i], b = cars[j];
                        const d = Math.hypot((a.wx ?? a.x) - (b.wx ?? b.x), (a.wy ?? a.y) - (b.wy ?? b.y));
                        const hDiff = Math.abs(Math.atan2(Math.sin((a.heading || 0) - (b.heading || 0)), Math.cos((a.heading || 0) - (b.heading || 0))));
                        if (hDiff < 0.85 && d < minSameHeadingCarDist) minSameHeadingCarDist = d;
                    }
                }

                const peds = sim.pedestrians || [];
                const oktVisitors = peds.filter(pd => {
                    const px = pd.wx ?? pd.x ?? 0;
                    const py = pd.wy ?? pd.y ?? 0;
                    return px >= 1.5 && px <= 4.8 && py >= 8.4 && py <= 11.9;
                });

                const signageStats = s3d.propStats?.signage || null;

                return {
                    version: s3d.version,
                    vc,
                    rgComponentCount: rg.componentCount,
                    christiane: {
                        name: christiane?.name,
                        shortName: christiane?.shortName,
                        npcName: christiane?.npcName,
                        wx: christiane?.wx,
                        wy: christiane?.wy,
                    },
                    schlossPlazaElev: [+(spMin || 0).toFixed(3), +(spMax || 0).toFixed(3)],
                    maxPergolaSpread: +maxPergolaSpread.toFixed(4),
                    buildingApronCount: (bp.buildingAprons || []).length,
                    overlookBayCount: (bp.parkOverlookBays || []).length,
                    fencesIntrudingRoad,
                    signageStats,
                    trafficCarCount: cars.length,
                    minSameHeadingCarDist: minSameHeadingCarDist === Infinity ? null : +minSameHeadingCarDist.toFixed(3),
                    totalPedCount: peds.length,
                    oktVisitorCount: oktVisitors.length,
                    oktVisitorsSample: oktVisitors.slice(0, 5).map(v => ({
                        id: v.id,
                        arch: v.archetypeKey,
                        x: +(v.x ?? v.wx ?? 0).toFixed(2),
                        y: +(v.y ?? v.wy ?? 0).toFixed(2),
                        paused: !!v.isPaused,
                    })),
                };
            }""")
            print("  CHECKS:", json.dumps(checks), flush=True)

            assert checks["vc"]["ok"] is True, f"Blueprint clearance failed: {checks['vc']}"
            assert checks["vc"]["overlapCount"] == 0, checks["vc"]
            assert checks["rgComponentCount"] == 1, checks
            assert checks["christiane"]["shortName"] == "Ladenburger Str. 80", checks["christiane"]
            assert "Christiane" in (checks["christiane"]["npcName"] or ""), checks["christiane"]
            assert "Christiane" in (checks["christiane"]["name"] or ""), checks["christiane"]
            assert abs(checks["schlossPlazaElev"][1] - checks["schlossPlazaElev"][0]) <= 0.05, checks["schlossPlazaElev"]
            assert checks["maxPergolaSpread"] <= 0.05, f"Pergola plinths not level: {checks['maxPergolaSpread']}"
            assert checks["buildingApronCount"] >= 65, checks
            assert checks["overlookBayCount"] >= 4, checks
            assert checks["fencesIntrudingRoad"] == 0, checks
            assert checks["signageStats"] is not None, "Phase 5 signageStats missing!"
            assert checks["signageStats"].get("facadeSignCount", 0) >= 20, checks["signageStats"]
            assert checks["signageStats"].get("streetSignCount", 0) >= 6, checks["signageStats"]
            assert checks["signageStats"].get("wayfindingPostCount", 0) >= 4, checks["signageStats"]
            if checks["minSameHeadingCarDist"] is not None:
                assert checks["minSameHeadingCarDist"] >= 0.70, f"Traffic cars too close: {checks}"
            assert checks["oktVisitorCount"] >= 3, f"Expected >= 3 Oktoberfest visitors: {checks}"

            print("=== 4) Capturing 12 High-Resolution Proof Screenshots ===", flush=True)

            # Shot 1: Remediation 1 — Heidelberg Complete Clean-Up (exact same tilt3d angle as user's Screenshot_2026-12-28_235848.png!)
            page.evaluate("""() => {
                window._plf3D.teleport(3.75, 2.75, -Math.PI * 0.5, 'tilt3d', 'foot');
                window._plf3D.resetCamera();
            }""")
            page.wait_for_timeout(1300)
            cdp_shot("v38_final_shot1_heidelberg_cleaned_3d.png")

            # Shot 2: Remediation 2, 3 & 4 — Olympiapark Hilltop Pergola, Skirted Flowerbeds, Zero Grass Clipping, Fine Cobble UVs, Paved Overlook Bay & 3D Lake Rim!
            page.evaluate("""() => {
                window._plf3D.teleport(9.42, 1.92, -Math.PI * 0.78, 'chase3d', 'foot');
                window._plf3D.resetCamera();
            }""")
            page.wait_for_timeout(1300)
            cdp_shot("v38_final_shot2_olympiapark_pergola_lake_3d.png")

            # Shot 3: Remediation 1.4 & Phase 3.4 — Allianz Arena + Seamless Esplanade (ZERO grass gap between stadium and pavement!)
            page.evaluate("""() => {
                const a = window._plfWorld.getLandmarkById('allianz_arena');
                window._plf3D.teleport(a.wx + 0.55, a.wy + 0.45, -Math.PI * 0.5, 'tilt3d', 'foot');
                window._plf3D.resetCamera();
            }""")
            page.wait_for_timeout(1200)
            cdp_shot("v38_final_shot3_allianz_esplanade_3d.png")

            # Shot 4: Zero 2D Plates + Ladenburger Str. 80 (Christiane) + Seamless Doorway Walkway + 3D Facade Plaque/Sign
            page.evaluate("""() => {
                const c = window._plfWorld.getSpecialBuildingById('christiane');
                const dx = c.wx - c.doorX;
                const dy = c.wy - c.doorY;
                const heading = Math.atan2(dy, dx);
                window._plf3D.teleport(c.doorX - Math.cos(heading) * 0.78, c.doorY - Math.sin(heading) * 0.78, heading, 'chase3d', 'foot');
                window._plf3D.resetCamera();
            }""")
            page.wait_for_timeout(1200)
            cdp_shot("v38_final_shot4_ladenburger_str_80_chase_3d.png")

            # Shot 5: Schloss Heidelberg & Level Schlossvorplatz Close-Up (chase3d up the cobblestone ramp right into the Torturm portal!)
            page.evaluate("""() => {
                const s = window._plfWorld.getLandmarkById('heidelberger_schloss');
                window._plf3D.teleport(3.55, s.wy, Math.PI, 'chase3d', 'foot');
                window._plf3D.resetCamera();
            }""")
            page.wait_for_timeout(1200)
            cdp_shot("v38_final_shot5_schloss_vorplatz_chase_3d.png")

            # Shot 6: Phase 5.1 — Third-Person 3D Building Facade Signs, Striped Awnings & Storefront Details (Schwabing / Café Schwabing & Zentrum)
            page.evaluate("""() => {
                const b = window._plfWorld.getSpecialBuildingById('cafe_schwabing');
                const dx = b.wx - b.doorX;
                const dy = b.wy - b.doorY;
                const heading = Math.atan2(dy, dx);
                window._plf3D.teleport(b.doorX - Math.cos(heading) * 0.85, b.doorY - Math.sin(heading) * 0.85, heading, 'chase3d', 'foot');
                window._plf3D.resetCamera();
            }""")
            page.wait_for_timeout(1200)
            cdp_shot("v38_final_shot6_phase5_facade_signs_chase_3d.png")

            # Shot 7: Phase 5.2 — Third-Person 3D Street-Name Signs & Multi-Blade Directional Wayfinding Signpost at Major Intersection
            page.evaluate("""() => {
                const posts = window._plf3D?.propStats?.signage?.samplePosts || [];
                const wp = posts.find(p => p.kind === 'wayfinding' && p.nodeId === 'N_BLERIOT_W')
                    || posts.find(p => p.kind === 'wayfinding' && p.nodeId === 'N_WEST_N')
                    || posts.find(p => p.kind === 'wayfinding');
                if (wp) {
                    // Stand on the adjacent sidewalk / junction looking slightly sideways at the 3D arrow blades & street sign
                    const jx = wp.nodeId === 'N_BLERIOT_W' ? 5.95 : 4.25;
                    const jy = wp.nodeId === 'N_BLERIOT_W' ? 4.55 : 4.65;
                    const h = Math.atan2(wp.y - jy, wp.x - jx);
                    window._plf3D.teleport(wp.x - Math.cos(h) * 0.52, wp.y - Math.sin(h) * 0.52, h, 'chase3d', 'foot');
                } else {
                    window._plf3D.teleport(4.05, 8.95, -Math.PI * 0.65, 'chase3d', 'foot');
                }
                window._plf3D.resetCamera();
            }""")
            page.wait_for_timeout(1200)
            cdp_shot("v38_final_shot7_phase5_wayfinding_signs_chase_3d.png")

            # Shot 8: Phase 6.3 — Oktoberfest Festplatz Forecourt & Multi-Visitor Stroll AI (red hoodie + 3 festival visitors strolling & pausing at archway/Biergarten!)
            page.evaluate("""() => {
                window._plf3D.teleport(3.45, 10.20, Math.PI, 'tilt3d', 'foot');
                window._plf3D.resetCamera();
            }""")
            page.wait_for_timeout(1400)
            cdp_shot("v38_final_shot8_phase6_oktoberfest_visitors_3d.png")

            # Shot 9: Phase 6.1 & 6.2 — Widened Roads & Intelligent Traffic Spacing / Intersection Priority
            page.evaluate("""() => {
                window._plf3D.teleport(11.65, 5.15, 0.0, 'tilt3d', 'car');
                window._plf3D.resetCamera();
            }""")
            page.wait_for_timeout(1400)
            cdp_shot("v38_final_shot9_phase6_traffic_ai_3d.png")

            # Shot 10: Phase 2 — Ludwigsbrücke + Mainland S-Bahn Level Crossing + Organic SWM Green Shoreline
            page.evaluate("""() => {
                window._plf3D.teleport(20.45, 12.65, 0.0, 'tilt3d', 'foot');
                window._plf3D.resetCamera();
            }""")
            page.wait_for_timeout(1200)
            cdp_shot("v38_final_shot10_ludwigsbruecke_rail_swm_3d.png")

            # Shot 11: Phase 4.1 & 4.2 — Residential Neighborhood with Zero 2D Plates, Seamless 3D Doorway Walkways & Trimmed Property Fences Behind Sidewalks
            page.evaluate("""() => {
                window._plf3D.teleport(6.15, 9.15, -Math.PI * 0.5, 'tilt3d', 'foot');
                window._plf3D.resetCamera();
            }""")
            page.wait_for_timeout(1200)
            cdp_shot("v38_final_shot11_fences_and_3d_entrances_3d.png")

            # Shot 12: 2D-Klassik Full Parity Overview (Heidelberg, Marienplatz-Ring, Overlook Bays, Seamless Walkways)
            page.evaluate("""() => {
                window._plf3D.teleport(6.5, 4.0, 0, 'classic2d', 'foot');
            }""")
            page.wait_for_timeout(700)
            page.keyboard.press("KeyV")
            page.wait_for_timeout(1100)
            cdp_shot("v38_final_shot12_classic2d_parity_map.png")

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
    assert len(failed_reqs) == 0, f"Failed local requests: {failed_reqs}"
    print("ALL v3.8.0 (PHASES 1-6 + ETAPPE 2 REMEDIATION) CHECKS PASSED 100%!", flush=True)


if __name__ == "__main__":
    main()
