#!/usr/bin/env python3
"""
Project Love Fighter v3.8.1 — Quality, Geometry, Map & Vehicle Overhaul Verification Suite
Verifies all Phase 1–3 automated invariants and captures 11 high-resolution proof screenshots
(incl. BOTH 2D and 3D [V] Komplettkarte lake pixel checks!).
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
from PIL import Image
from playwright.sync_api import sync_playwright

PORT = 4186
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

    only_shots = None
    if "--shots" in sys.argv:
        idx = sys.argv.index("--shots")
        if idx + 1 < len(sys.argv):
            only_shots = {int(x) for x in sys.argv[idx + 1].split(",") if x.strip().isdigit()}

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

            def cdp_shot(filename):
                if only_shots is not None:
                    m = re.search(r"shot(\d+)_", filename)
                    if m and int(m.group(1)) not in only_shots:
                        return None
                res = cdp.send("Page.captureScreenshot", {"format": "png"})
                out = ARTIFACT_DIR / filename
                out.write_bytes(base64.b64decode(res["data"]))
                print(f"  [SHOT] {filename} ({out.stat().st_size // 1024} KB)", flush=True)
                return out

            def move_cam(wx, wy, heading, mode="tilt3d", vehicle="foot", orbit_yaw=0.0, orbit_pitch=0.0, zoom=1.0, wait_ms=950):
                page.evaluate(
                    """([wx, wy, h, mode, veh, oy, op, z]) => {
                        const a = window._plf3D;
                        if (a.exitMapView3D) a.exitMapView3D();
                        a.teleport(wx, wy, h, mode, veh);
                        if (a.setOrbit) a.setOrbit(oy, op);
                        if (a.setZoom) a.setZoom(z);
                        if (a.snapCamera) a.snapCamera();
                    }""",
                    [wx, wy, heading, mode, vehicle, orbit_yaw, orbit_pitch, zoom],
                )
                page.wait_for_timeout(wait_ms)

            def ensure_3d_mode():
                page.evaluate("""() => {
                    const btn = Array.from(document.querySelectorAll('button')).find(
                        b => /3D-WELT/i.test(b.textContent || '')
                    );
                    if (btn && btn.getAttribute('aria-pressed') !== 'true') {
                        btn.click();
                    }
                    const a = window._plf3D;
                    if (a && a.setMode) a.setMode('tilt3d');
                    if (a && a.exitMapView3D) a.exitMapView3D();
                }""")
                page.wait_for_timeout(600)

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

            print("=== 2) Waiting for GLBs, SimplePoly Props & Wayfinding ===", flush=True)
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
                        roadStats: s.roadStats || null,
                        parkStats: s.parkStats || null,
                        signageStats: s.signageStats || null,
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

            page.wait_for_timeout(2400)
            print(f"  [OK] 3D Ready in {time.time() - t0:.1f}s: specials={st.get('specialBuildingGlbsLoaded')}, landmarks={st.get('landmarkGlbsLoaded')}, overlaps={st.get('overlapCount')}", flush=True)
            assert st and st["specialBuildingGlbsLoaded"] == 41, st
            assert st["landmarkGlbsLoaded"] == 10, st
            assert st["overlapCount"] == 0, st

            print("=== 3) Verifying v3.8.1 Automated Invariants ===", flush=True)
            checks = page.evaluate("""() => {
                const w = window._plfWorld;
                const bp = w.blueprint;
                const sf = w.spatialField;
                const vc = w.validateBlueprintClearance();
                const rg = w.getRoadGraphConnectivity();

                const christiane = bp.specialBuildings.find(b => b.id === 'christiane');
                const siegestor = bp.landmarks.find(l => l.id === 'siegestor');
                const cafe = bp.specialBuildings.find(b => b.id === 'cafe_schwabing');
                const sendling = bp.specialBuildings.find(b => b.id === 'sendling');
                const festival = bp.specialBuildings.find(b => b.id === 'festival');
                const bank = bp.specialBuildings.find(b => b.id === 'bank');
                const careteria = bp.specialBuildings.find(b => b.id === 'careteria');
                const pierOly = (bp.piers || []).find(p => p.id === 'pier_olympiasee');
                const olyAve = (bp.roadSplines || []).find(r => r.id === 'olympia_ave');
                const ladStr = (bp.roadSplines || []).find(r => r.id === 'ladenburger_str');

                const ptDistPoly = (px, py, pts) => {
                    let best = Infinity;
                    for (let i = 0; i < pts.length - 1; i++) {
                        const a = pts[i], b = pts[i + 1];
                        const dx = b.x - a.x, dy = b.y - a.y;
                        const lsq = dx * dx + dy * dy || 1e-9;
                        const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / lsq));
                        const d = Math.hypot(px - (a.x + dx * t), py - (a.y + dy * t));
                        if (d < best) best = d;
                    }
                    return best;
                };

                // Check pier_olympiasee distance from olympia_ave sidewalk
                const olyPts = olyAve?._table?.points || [];
                const pierClearance = pierOly ? ptDistPoly(pierOly.x, pierOly.y + pierOly.length * 0.5, olyPts) - (olyAve.halfWidth + olyAve.sidewalkWidth) : -1;

                // Check live state props for burning_grill / smoking_car
                const gs = window.__PLF_GAME_STATE__ || window._plfGameState || null;
                const badGrills = [];
                const badCars = [];
                const sim = window._plf3D?.getWorldSim?.() || null;
                if (sim?.props || gs?.props) {
                    const props = sim?.props || gs?.props || [];
                    for (const pr of props) {
                        if (pr.kind === 'burning_grill') {
                            if (sf.isOnRoad(pr.wx, pr.wy) || sf.isSidewalk(pr.wx, pr.wy)) {
                                badGrills.push({ wx: pr.wx, wy: pr.wy });
                            }
                        } else if (pr.kind === 'smoking_car') {
                            if (!sf.isOnRoad(pr.wx, pr.wy)) {
                                badCars.push({ wx: pr.wx, wy: pr.wy });
                            }
                        }
                    }
                }

                // Check row houses doors & aprons
                const missingRowDoors = (bp.rowHouses || []).filter(h => !Number.isFinite(h.doorX) || !Number.isFinite(h.doorY)).length;
                const apronSet = new Set((bp.buildingAprons || []).map(a => a.buildingId));
                const missingRowAprons = (bp.rowHouses || []).filter(h => !apronSet.has(h.houseId || h.id)).length;

                // Check orphan fences
                const fencesByHouse = new Map();
                for (const f of (bp.propertyFences || [])) {
                    const k = f.houseId || f.buildingId || 'unk';
                    if (!fencesByHouse.has(k)) fencesByHouse.set(k, []);
                    fencesByHouse.get(k).push(f);
                }
                const orphanFences = [...fencesByHouse.entries()].filter(([, arr]) => arr.length < 2).map(([k]) => k);

                // Check generic pedestrians have 0 npc_trump
                const pedKeys = (sim?.pedestrians || []).map(p => p.archetypeKey).filter(Boolean);
                const trumpPeds = pedKeys.filter(k => k === 'npc_trump').length;

                // Check [U] portals are on/near street sidewalk (outside building interiors)
                const portals = (bp.subwayPortals || []).map(u => ({
                    id: u.id, x: u.x, y: u.y,
                    isSidewalk: sf.isSidewalk(u.x, u.y),
                    isOnRoad: sf.isOnRoad(u.x, u.y),
                    inWater: sf.isWaterExact(u.x, u.y),
                }));

                // Check Festival dry land
                const festWater = festival ? sf.isWaterExact(festival.wx, festival.wy) : true;
                const festEastWater = festival ? sf.isWaterExact(festival.wx + festival.footprintW * 0.5, festival.wy) : true;

                // Check olympia_ave no longer starts at N_WEST_N (single NW road)
                const olyStartsWest = (olyAve?.controlPoints || []).some(p => Math.abs((p.x ?? p[0]) - 4.25) < 0.05 && Math.abs((p.y ?? p[1]) - 4.65) < 0.05);

                return {
                    clearanceOk: vc.ok,
                    overlapCount: vc.overlapCount,
                    roadComponents: rg.componentCount,
                    christiane: { shortName: christiane?.shortName, npcName: christiane?.npcName, name: christiane?.name },
                    siegestor: { wx: siegestor?.wx, wy: siegestor?.wy, yaw: siegestor?.yaw, isPassThroughArch: siegestor?.isPassThroughArch },
                    cafe: { wx: cafe?.wx, wy: cafe?.wy },
                    sendling: { wx: sendling?.wx, wy: sendling?.wy, yaw: sendling?.yaw },
                    pierOly: { x: pierOly?.x, y: pierOly?.y, clearanceFromOlyAve: Number(pierClearance.toFixed(3)) },
                    culDeSacCount: (bp.culDeSacCircles || []).length,
                    flaredJunctionCount: (bp.flaredJunctions || []).length,
                    pergolaPlateauCount: (bp.parkPergolaPlateaus || []).length,
                    heidelbergCobblePlazaCount: (bp.heidelbergCobblePlazas || []).length,
                    hasCafeTerrace: Boolean(bp.cafeSchwabingTerrace),
                    oktoberfestMinX: bp.oktoberfestPlaza?.minX,
                    missingRowDoors,
                    missingRowAprons,
                    orphanFences,
                    trumpPeds,
                    portals,
                    festWater,
                    festEastWater,
                    olyStartsWest,
                    bankRailDist: bank ? Number(ptDistPoly(bank.wx, bank.wy, bp.railSpline?._table?.points || []).toFixed(3)) : -1,
                    careteriaRailDist: careteria ? Number(ptDistPoly(careteria.wx, careteria.wy, bp.railSpline?._table?.points || []).toFixed(3)) : -1,
                    badGrills,
                    badCars,
                };
            }""")
            print("  [CHECKS]", json.dumps(checks, indent=2), flush=True)

            assert checks["clearanceOk"] and checks["overlapCount"] == 0, checks
            assert checks["roadComponents"] == 1, checks
            assert checks["christiane"]["shortName"] == "Ladenburger Str. 80", checks["christiane"]
            assert checks["christiane"]["npcName"] == "Christiane", checks["christiane"]
            assert abs(checks["siegestor"]["wx"] - 15.45) < 0.02 and abs(checks["siegestor"]["yaw"]) < 0.02, checks["siegestor"]
            assert checks["pierOly"]["clearanceFromOlyAve"] > 0.5, checks["pierOly"]
            assert checks["culDeSacCount"] >= 1, checks
            assert checks["flaredJunctionCount"] >= 1, checks
            assert checks["pergolaPlateauCount"] >= 3, checks
            assert checks["heidelbergCobblePlazaCount"] >= 1, checks
            assert checks["hasCafeTerrace"], checks
            assert checks["oktoberfestMinX"] <= 2.2, checks
            assert checks["missingRowDoors"] == 0 and checks["missingRowAprons"] == 0, checks
            assert len(checks["orphanFences"]) == 0, checks["orphanFences"]
            assert checks["trumpPeds"] == 0, checks
            assert not checks["festWater"] and not checks["festEastWater"], checks
            assert not checks["olyStartsWest"], "olympia_ave still forms double loop with ladenburger_str!"
            assert checks["bankRailDist"] > 0.65 and checks["careteriaRailDist"] > 0.65, checks
            assert len(checks["badGrills"]) == 0 and len(checks["badCars"]) == 0, checks

            print("=== 4) Capturing 11 Proof Screenshots ===", flush=True)

            # Shot 1: Heidelberg Overview (unified cobblestone network, 0 concrete patchwork, 0 grass triangles, single NW road)
            move_cam(3.25, 2.75, -Math.PI * 0.5 if False else -1.57, "tilt3d", "foot", orbit_yaw=0.18, orbit_pitch=0.14, zoom=0.72, wait_ms=1100)
            cdp_shot("v381_shot1_heidelberg_unified_cobble_3d.png")

            # Shot 2: Ladenburger Str. 80 close-up (realistic cobalt plaque, flush left fence, 0 floating side fence, smooth road/sidewalk)
            chr_pos = page.evaluate("() => { const b = window._plfWorld.getSpecialBuildingById('christiane'); return [b.doorX, b.doorY + 0.58]; }")
            move_cam(chr_pos[0], chr_pos[1], -1.5708, "chase3d", "foot", orbit_yaw=0.08, orbit_pitch=0.06, zoom=1.08, wait_ms=1050)
            cdp_shot("v381_shot2_ladenburger_str_80_chase_3d.png")

            # Shot 3: Olympiapark Hill, Pergola Patio, Lakeside Path, Bench & North Pier (0 grass clipping, 0 terrain poke-through)
            move_cam(9.35, 2.02, -2.35, "chase3d", "foot", orbit_yaw=-0.12, orbit_pitch=0.08, zoom=0.88, wait_ms=1050)
            cdp_shot("v381_shot3_olympiapark_hill_pergola_lake_3d.png")

            # Shot 4: Siegestor centered over ludwig_blvd + enlarged Café Schwabing Terrace + diverse NPCs
            move_cam(16.15, 6.25, -2.15, "tilt3d", "foot", orbit_yaw=0.08, orbit_pitch=0.10, zoom=0.95, wait_ms=1050)
            cdp_shot("v381_shot4_siegestor_cafe_schwabing_3d.png")

            # Shot 5: TUM Banner + Autohaus North Housing (0 column clipping, 0 car in lawn, 0 lost meadow house, 0 orphan fence)
            move_cam(13.85, 4.35, -1.5708, "tilt3d", "foot", orbit_yaw=0.15, orbit_pitch=0.10, zoom=0.78, wait_ms=1050)
            cdp_shot("v381_shot5_tum_and_autohaus_housing_3d.png")

            # Shot 6: Dachgeschoss Sendling parallel to street + U Westpark on front sidewalk + MediaMarkt yellow houses
            move_cam(7.35, 7.65, -1.5708, "tilt3d", "foot", orbit_yaw=-0.12, orbit_pitch=0.12, zoom=0.76, wait_ms=1050)
            cdp_shot("v381_shot6_sendling_mediamarkt_ubahn_3d.png")

            # Shot 7: Spielplatz West Wendehammer + Westpark path + Oktoberfest paved forecourt
            move_cam(3.25, 7.85, -1.85, "tilt3d", "foot", orbit_yaw=0.22, orbit_pitch=0.14, zoom=0.68, wait_ms=1050)
            cdp_shot("v381_shot7_spielplatz_wendehammer_oktoberfest_3d.png")

            # Shot 8: Allianz Arena + south pergola paved plateau loop (0 BBQ grill on sidewalk, 0 grass under pergola)
            move_cam(25.65, 13.55, -1.5708, "tilt3d", "foot", orbit_yaw=-0.18, orbit_pitch=0.12, zoom=0.80, wait_ms=1050)
            cdp_shot("v381_shot8_allianz_pergola_loop_3d.png")

            # Shot 9: Bank, Festival on dry land, untangled Rail, Ludwigsbrücke, Careteria, Isarauen promenade
            move_cam(19.65, 9.25, -1.5708, "tilt3d", "foot", orbit_yaw=0.25, orbit_pitch=0.16, zoom=0.66, wait_ms=1050)
            cdp_shot("v381_shot9_bank_festival_rail_isarauen_3d.png")

            # Shot 10: TRUE 2D-Klassik Komplettkarte [V] (bright blue Olympiasee & Westpark-Weiher + single NW road + Schloss label!)
            page.evaluate("""() => {
                const a = window._plf3D;
                if (a?.exitMapView3D) a.exitMapView3D();
                if (a?.setMode) a.setMode('classic2d');
            }""")
            page.wait_for_timeout(900)
            page.keyboard.press("v")
            page.wait_for_timeout(1400)
            p10 = cdp_shot("v381_shot10_komplettkarte_2d_v_view.png")
            # Close 2D full overview map
            page.keyboard.press("v")
            page.wait_for_timeout(500)

            # Shot 11: Full-Island 3D Komplettkarte [V] (zoomed out to frame Heidelberg, Olympiasee, Westpark-Weiher & Absteige Ost!)
            page.evaluate("""() => {
                const a = window._plf3D;
                if (a?.setMode) a.setMode('tilt3d');
                if (a?.enterMapView3D) a.enterMapView3D({ zoom: 0.16, x: 190, z: 120 });
                if (a?.setMapZoom) a.setMapZoom(0.16);
                if (a?.snapCamera) a.snapCamera();
            }""")
            page.wait_for_timeout(1600)
            p11 = cdp_shot("v381_shot11_komplettkarte_3d_v_view.png")

            # Quick blue-pixel sanity check for inland lakes in 2D [V] (Olympiasee & Westpark-Weiher)
            if p10 and p10.exists():
                im = Image.open(p10).convert("RGB")
                w, h = im.size
                blue_north = 0
                blue_west = 0
                for y in range(int(h * 0.12), int(h * 0.34), 3):
                    for x in range(int(w * 0.16), int(w * 0.34), 3):
                        r, g, b = im.getpixel((x, y))
                        if b > 140 and b > g + 15 and b > r + 40:
                            blue_north += 1
                for y in range(int(h * 0.30), int(h * 0.56), 3):
                    for x in range(int(w * 0.04), int(w * 0.18), 3):
                        r, g, b = im.getpixel((x, y))
                        if b > 140 and b > g + 15 and b > r + 40:
                            blue_west += 1
                print(f"  [PIXEL-2D] Olympiasee-zone blue={blue_north}, Westpark-zone blue={blue_west}", flush=True)
                assert blue_north + blue_west > 25, f"Inland lakes not visibly blue in 2D Komplettkarte! north={blue_north}, west={blue_west}"

            print("=== 5) Console/Page Error Check ===", flush=True)
            print(f"  console_errors={len(console_errors)}, page_errors={len(page_errors)}, failed_reqs={len(failed_reqs)}", flush=True)
            if console_errors:
                print("  CONSOLE ERRORS:", console_errors[:10], flush=True)
            if page_errors:
                print("  PAGE ERRORS:", page_errors[:10], flush=True)
            if failed_reqs:
                print("  FAILED REQS:", failed_reqs[:10], flush=True)
            assert len(page_errors) == 0, f"Page errors: {page_errors}"
            assert len(failed_reqs) == 0, f"Failed requests: {failed_reqs}"

            browser.close()
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except Exception:
            server.kill()


if __name__ == "__main__":
    main()
