#!/usr/bin/env python3
"""
Project Love Fighter v3.9 — Modul 0 Hard Architectural Verification Gate & 10-Screenshot Comparison Suite

Enforces ALL THREE Modul 0 hard geometric invariants (failing non-zero on any violation):
  1) roadCorridorClearance (roadBlockers === 0 across shorelines/quays, bridge parapets,
     fences/bastions, [U] portals, buildings/houses, and street/park/wayfinding props)
  2) danglingPathCheck (openPathEnds === 0 within <= 0.15 m = 0.015 u across parkPaths,
     forest/unpaved road splines, and buildingAprons, plus waterClippedPathSamples === 0)
  3) slopeLimitCheck (steepSmoothSegments === 0 with longitudinal grade <= 18% = 0.18 on all
     non-stairway roads, park paths, and aprons, plus stairways3D.length >= 3)
Plus baseline invariants (41 special GLBs, 10 landmark GLBs, overlapCount === 0,
roadComponents === 1, Christiane / Ladenburger Str. 80, Olympiasee blue pixels, 0 runtime errors)
and captures 10 1:1 before/after comparison screenshots (v39_shot01_... to v39_shot10_...).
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
from PIL import Image
from playwright.sync_api import sync_playwright

PORT = int(os.environ.get("PLF_VERIFY_PORT", "4189"))
URL = f"http://127.0.0.1:{PORT}/"
ROOT = Path("/home/antigravity/project-love-fighter")
ARTIFACT_DIR = Path(
    os.environ.get(
        "PLF_ARTIFACT_DIR",
        "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/e1e6baef-6149-4765-ae72-0aa57d30b9ed",
    )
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
    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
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

            def move_cam(
                wx,
                wy,
                heading,
                mode="chase3d",
                vehicle="foot",
                orbit_yaw=0.0,
                orbit_pitch=0.0,
                zoom=1.0,
                wait_ms=1050,
            ):
                page.evaluate(
                    """([wx, wy, h, mode, veh, oy, op, z]) => {
                        const a = window._plf3D;
                        if (!a) return;
                        if (a.exitMapView3D) a.exitMapView3D();
                        a.teleport(wx, wy, h, mode, veh);
                        if (a.setOrbit) a.setOrbit(oy, op);
                        if (a.setZoom) a.setZoom(z);
                        if (a.snapCamera) a.snapCamera();
                    }""",
                    [wx, wy, heading, mode, vehicle, orbit_yaw, orbit_pitch, zoom],
                )
                page.wait_for_timeout(wait_ms)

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

            print("=== 2) Waiting for 41 Special GLBs, 10 Landmark GLBs, Cars & Street Furniture ===", flush=True)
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
            print(
                f"  [OK] 3D Ready in {time.time() - t0:.1f}s: "
                f"specials={st.get('specialBuildingGlbsLoaded') if st else None}, "
                f"landmarks={st.get('landmarkGlbsLoaded') if st else None}, "
                f"overlaps={st.get('overlapCount') if st else None}",
                flush=True,
            )
            assert st and st["specialBuildingGlbsLoaded"] == 41, f"Expected 41 special GLBs, got: {st}"
            assert st["landmarkGlbsLoaded"] == 10, f"Expected 10 landmark GLBs, got: {st}"
            assert st["overlapCount"] == 0, f"Expected 0 3D overlaps, got: {st}"

            print("=== 3) Running Modul 0 Hard Architectural Invariants ===", flush=True)
            checks = page.evaluate("""() => {
                const w = window._plfWorld;
                const bp = w.blueprint;
                const sf = w.spatialField;
                const vc = w.validateBlueprintClearance();
                const rg = w.getRoadGraphConnectivity();
                const TILE_M = bp.tileSize3D || 10;

                const getGroundElev = (x, y) =>
                    typeof w.heightField?.getGroundElevation === 'function'
                        ? w.heightField.getGroundElevation(x, y, bp)
                        : typeof w.getGroundElevation === 'function'
                            ? w.getGroundElevation(x, y)
                            : 0;

                const getTerrainBaseElev = (x, y) =>
                    typeof w.heightField?.getTerrainBaseElevation === 'function'
                        ? w.heightField.getTerrainBaseElevation(x, y, bp)
                        : typeof w.getTerrainBaseElevation === 'function'
                            ? w.getTerrainBaseElevation(x, y)
                            : getGroundElev(x, y);

                const toPt = (p) => {
                    if (!p) return null;
                    if (Array.isArray(p)) return { x: Number(p[0]), y: Number(p[1]), z: p.length > 2 ? Number(p[2]) : null };
                    const x = p.x ?? p.wx;
                    const y = p.y ?? p.wy;
                    const z = p.z ?? p.elev ?? null;
                    return Number.isFinite(x) && Number.isFinite(y) ? { x: Number(x), y: Number(y), z } : null;
                };

                const extractPts = (raw, closed = false) => {
                    const arr = Array.isArray(raw) ? raw : [];
                    const pts = arr.map(toPt).filter(Boolean);
                    if (closed && pts.length >= 3) {
                        const a = pts[0], b = pts[pts.length - 1];
                        if (Math.hypot(a.x - b.x, a.y - b.y) > 1e-5) {
                            pts.push({ x: a.x, y: a.y, z: a.z });
                        }
                    }
                    return pts;
                };

                const getRoadPts = (r) => {
                    const raw = r?._table?.points?.length ? r._table.points : (r?.points?.length ? r.points : r?.controlPoints);
                    return extractPts(raw, Boolean(r?.closed));
                };

                const distToSegment = (px, py, ax, ay, bx, by) => {
                    const dx = bx - ax, dy = by - ay;
                    const lsq = dx * dx + dy * dy;
                    const t = lsq > 1e-12 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lsq)) : 0;
                    return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
                };

                const distToPolyline = (px, py, pts) => {
                    if (!pts || pts.length === 0) return Infinity;
                    if (pts.length === 1) return Math.hypot(px - pts[0].x, py - pts[0].y);
                    let best = Infinity;
                    for (let i = 0; i < pts.length - 1; i++) {
                        const d = distToSegment(px, py, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
                        if (d < best) best = d;
                    }
                    return best;
                };

                const pointInPoly = (px, py, pts) => {
                    if (!pts || pts.length < 3) return false;
                    let inside = false;
                    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
                        const xi = pts[i].x, yi = pts[i].y;
                        const xj = pts[j].x, yj = pts[j].y;
                        const intersect = ((yi > py) !== (yj > py)) &&
                            (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-12) + xi);
                        if (intersect) inside = !inside;
                    }
                    return inside;
                };

                const distToObbParams = (px, py, cx, cy, wSpan, dSpan, yaw = 0) => {
                    const hw = (wSpan || 0) * 0.5;
                    const hd = (dSpan || 0) * 0.5;
                    const c = Math.cos(yaw || 0);
                    const s = Math.sin(yaw || 0);
                    const dx = px - cx;
                    const dy = py - cy;
                    // World local basis synchronized with createObb (ux = cos(yaw), uy = -sin(yaw); vx = sin(yaw), vy = cos(yaw))
                    const lx = dx * c - dy * s;
                    const ly = dx * s + dy * c;
                    const ox = Math.max(0, Math.abs(lx) - hw);
                    const oy = Math.max(0, Math.abs(ly) - hd);
                    return Math.hypot(ox, oy);
                };

                const obbSamplePoints = (cx, cy, wSpan, dSpan, yaw = 0, includeCenter = true, includeMidpoints = true) => {
                    const hw = (wSpan || 0) * 0.5;
                    const hd = (dSpan || 0) * 0.5;
                    const c = Math.cos(yaw || 0);
                    const s = Math.sin(yaw || 0);
                    const toW = (u, v) => ({
                        x: cx + c * u + s * v,
                        y: cy - s * u + c * v,
                    });
                    const out = [
                        toW(-hw, -hd),
                        toW(hw, -hd),
                        toW(hw, hd),
                        toW(-hw, hd),
                    ];
                    if (includeMidpoints) {
                        out.push(toW(0, -hd), toW(hw, 0), toW(0, hd), toW(-hw, 0));
                    }
                    if (includeCenter) {
                        out.push({ x: cx, y: cy });
                    }
                    return out;
                };

                const distToZone = (px, py, z) => {
                    if (!z) return Infinity;
                    // 1) Polygon points
                    const rawPoly = Array.isArray(z)
                        ? z
                        : Array.isArray(z.points) && z.points.length >= 3
                            ? z.points
                            : Array.isArray(z.polygon?.points) && z.polygon.points.length >= 3
                                ? z.polygon.points
                                : Array.isArray(z.polygon) && z.polygon.length >= 3
                                    ? z.polygon
                                    : null;
                    if (rawPoly) {
                        const pts = extractPts(rawPoly, false);
                        if (pts.length >= 3) {
                            if (pointInPoly(px, py, pts)) return 0;
                            const closedPts = [...pts, pts[0]];
                            return distToPolyline(px, py, closedPts);
                        }
                    }
                    // 2) Circle (cul-de-sac, pergola plateau, roundabout)
                    if (Number.isFinite(z.radius)) {
                        const cx = z.cx ?? z.x ?? z.wx;
                        const cy = z.cy ?? z.y ?? z.wy;
                        if (Number.isFinite(cx) && Number.isFinite(cy)) {
                            const effR = z.radius + (z.sidewalkWidth || 0);
                            return Math.max(0, Math.hypot(px - cx, py - cy) - effR);
                        }
                    }
                    // 3) OBB
                    const obb = z.obb || null;
                    if (obb && Number.isFinite(obb.cx ?? obb.x)) {
                        return distToObbParams(
                            px,
                            py,
                            obb.cx ?? obb.x,
                            obb.cy ?? obb.y,
                            (obb.hw ? obb.hw * 2 : (obb.w ?? obb.width ?? 0)),
                            (obb.hd ? obb.hd * 2 : (obb.d ?? obb.depth ?? 0)),
                            obb.yaw || 0
                        );
                    }
                    if (
                        Number.isFinite(z.cx ?? z.x ?? z.wx) &&
                        Number.isFinite(z.w ?? z.width ?? z.footprintW) &&
                        Number.isFinite(z.d ?? z.depth ?? z.length ?? z.footprintD)
                    ) {
                        return distToObbParams(
                            px,
                            py,
                            z.cx ?? z.x ?? z.wx,
                            z.cy ?? z.y ?? z.wy,
                            z.w ?? z.width ?? z.footprintW,
                            z.d ?? z.depth ?? z.length ?? z.footprintD,
                            z.yaw || 0
                        );
                    }
                    // 4) AABB
                    if (
                        Number.isFinite(z.minX) &&
                        Number.isFinite(z.maxX) &&
                        Number.isFinite(z.minY) &&
                        Number.isFinite(z.maxY)
                    ) {
                        const dx = Math.max(0, z.minX - px, px - z.maxX);
                        const dy = Math.max(0, z.minY - py, py - z.maxY);
                        return Math.hypot(dx, dy);
                    }
                    return Infinity;
                };

                // Precompute active drivable/walkable road splines (skipping explicit stairways)
                const activeRoads = (bp.roadSplines || [])
                    .filter((r) => !r.isStairway && r.style !== 'stairway')
                    .map((r) => {
                        const pts = getRoadPts(r);
                        const hw = Number(r.halfWidth ?? 0.36);
                        const sw = Number(r.sidewalkWidth ?? 0);
                        const pad = hw + sw + 0.45;
                        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
                        for (const p of pts) {
                            if (p.x - pad < minX) minX = p.x - pad;
                            if (p.x + pad > maxX) maxX = p.x + pad;
                            if (p.y - pad < minY) minY = p.y - pad;
                            if (p.y + pad > maxY) maxY = p.y + pad;
                        }
                        return {
                            ...r,
                            pts,
                            hw,
                            sw,
                            isBridge: Boolean(r.isBridge || r.style === 'bridge'),
                            minX,
                            maxX,
                            minY,
                            maxY,
                        };
                    });

                // Collect all paved plazas/plateaus/bays/circles for plaza & connection checks
                const allPavedZones = [
                    ...(bp.plazas || []),
                    ...(bp.heidelbergCobblePlazas || []),
                    ...(bp.parkPergolaPlateaus || []),
                    ...(bp.parkOverlookBays || []),
                    ...(bp.subwayBays || []),
                    ...(bp.culDeSacCircles || []),
                    bp.cafeSchwabingTerrace,
                    bp.oktoberfestPlaza,
                    bp.schlossPlaza,
                    bp.allianzEsplanade,
                    bp.olympiaPlaza,
                ].filter(Boolean);

                // =========================================================================
                // MODUL 0 INVARIANT 1: roadCorridorClearance (roadBlockers === 0)
                // =========================================================================
                const blockerMap = new Map();
                let rawBlockerSampleCount = 0;

                const recordBlocker = (category, itemId, roadId, x, y, dist, limit, extra = {}) => {
                    rawBlockerSampleCount++;
                    const key = `${category}::${itemId}::${roadId}`;
                    const prev = blockerMap.get(key);
                    if (!prev || dist < prev.dist) {
                        blockerMap.set(key, {
                            category,
                            id: itemId,
                            roadId,
                            x: Number(x.toFixed(3)),
                            y: Number(y.toFixed(3)),
                            dist: Number(dist.toFixed(4)),
                            limit: Number(limit.toFixed(4)),
                            ...extra,
                        });
                    }
                };

                // 1A) Barrier segments (shoreline/quay, bridge_parapet, fence, bastion) sampled every 0.06 u
                const extraWallSegs = [
                    ...(bp.bastionWalls || []),
                    ...(bp.retainingWalls || []),
                ].map((wSeg, idx) => ({
                    id: wSeg.id || `bastion_wall_${idx}`,
                    kind: wSeg.kind || 'bastion',
                    x1: wSeg.x1 ?? wSeg.ax ?? wSeg.start?.[0],
                    y1: wSeg.y1 ?? wSeg.ay ?? wSeg.start?.[1],
                    x2: wSeg.x2 ?? wSeg.bx ?? wSeg.end?.[0],
                    y2: wSeg.y2 ?? wSeg.by ?? wSeg.end?.[1],
                    points: wSeg.points || wSeg.polyline || null,
                }));

                const expandedBarriers = [...(sf.barrierSegments || [])];
                for (const ew of extraWallSegs) {
                    if (Array.isArray(ew.points) && ew.points.length >= 2) {
                        const pts = extractPts(ew.points, false);
                        for (let i = 0; i < pts.length - 1; i++) {
                            expandedBarriers.push({
                                id: `${ew.id}_${i}`,
                                kind: ew.kind,
                                x1: pts[i].x,
                                y1: pts[i].y,
                                x2: pts[i + 1].x,
                                y2: pts[i + 1].y,
                            });
                        }
                    } else if (Number.isFinite(ew.x1) && Number.isFinite(ew.y1) && Number.isFinite(ew.x2) && Number.isFinite(ew.y2)) {
                        expandedBarriers.push(ew);
                    }
                }

                for (let si = 0; si < expandedBarriers.length; si++) {
                    const seg = expandedBarriers[si];
                    const ax = seg.x1 ?? seg.ax ?? seg.start?.[0];
                    const ay = seg.y1 ?? seg.ay ?? seg.start?.[1];
                    const bx = seg.x2 ?? seg.bx ?? seg.end?.[0];
                    const by = seg.y2 ?? seg.by ?? seg.end?.[1];
                    if (!Number.isFinite(ax) || !Number.isFinite(ay) || !Number.isFinite(bx) || !Number.isFinite(by)) continue;

                    const kind = String(seg.kind || '');
                    const segId = String(seg.id || `seg_${si}`);
                    const segLen = Math.hypot(bx - ax, by - ay);
                    const steps = Math.max(1, Math.ceil(segLen / 0.06));

                    const isShore = kind === 'shoreline' || kind.includes('quay');
                    const isParapet = kind === 'bridge_parapet';
                    const isFenceOrBastion =
                        kind.includes('fence') || kind.includes('bastion') || kind.includes('retaining');

                    if (!isShore && !isParapet && !isFenceOrBastion) continue;

                    for (let k = 0; k <= steps; k++) {
                        const t = k / steps;
                        const sx = ax + (bx - ax) * t;
                        const sy = ay + (by - ay) * t;

                        for (let ri = 0; ri < activeRoads.length; ri++) {
                            const r = activeRoads[ri];
                            if (sx < r.minX || sx > r.maxX || sy < r.minY || sy > r.maxY) continue;

                            if (isShore) {
                                const limit = r.hw + r.sw - 0.02;
                                const d = distToPolyline(sx, sy, r.pts);
                                if (d < limit) {
                                    recordBlocker('shoreline_in_corridor', segId, r.id, sx, sy, d, limit, { segKind: kind });
                                }
                            } else if (isParapet) {
                                const ownsBridge = seg.roadId === r.id || segId.startsWith(`${r.id}_`);
                                if (!r.isBridge && !ownsBridge) {
                                    const limit = r.hw + r.sw - 0.02;
                                    const d = distToPolyline(sx, sy, r.pts);
                                    if (d < limit) {
                                        recordBlocker('bridge_parapet_across_road', segId, r.id, sx, sy, d, limit, { segKind: kind });
                                    }
                                } else if (ownsBridge) {
                                    const limit = r.hw + r.sw - 0.03;
                                    const d = distToPolyline(sx, sy, r.pts);
                                    if (d < limit) {
                                        recordBlocker('bridge_parapet_inside_deck', segId, r.id, sx, sy, d, limit, { segKind: kind });
                                    }
                                }
                            } else if (isFenceOrBastion) {
                                const limit = r.hw + r.sw - 0.01;
                                const d = distToPolyline(sx, sy, r.pts);
                                if (d < limit) {
                                    recordBlocker('fence_or_bastion_in_corridor', segId, r.id, sx, sy, d, limit, { segKind: kind });
                                }
                            }
                        }
                    }
                }

                // 1B) [U] Subway Portals: 4 OBB corners + 4 midpoints + center must sit completely behind sidewalk!
                for (const u of (bp.subwayPortals || [])) {
                    const ux = u.x ?? u.wx;
                    const uy = u.y ?? u.wy;
                    if (!Number.isFinite(ux) || !Number.isFinite(uy)) continue;
                    const uw = u.footprintW || 0.54;
                    const ud = u.footprintD || 0.48;
                    const uyaw = u.yaw || 0;
                    const pts = obbSamplePoints(ux, uy, uw, ud, uyaw, true, true);
                    for (const pt of pts) {
                        for (const r of activeRoads) {
                            if (pt.x < r.minX || pt.x > r.maxX || pt.y < r.minY || pt.y > r.maxY) continue;
                            const limit = r.hw + r.sw - 0.01;
                            const d = distToPolyline(pt.x, pt.y, r.pts);
                            if (d < limit) {
                                recordBlocker('ubahn_portal_in_corridor', u.id || 'ubahn', r.id, pt.x, pt.y, d, limit);
                            }
                        }
                    }
                }

                // 1C) Buildings & Houses: OBB corners & edge midpoints against dist < r.halfWidth + r.sidewalkWidth - 0.02
                const allSolidBuildings = [
                    ...(bp.specialBuildings || []).map((b) => ({ ...b, _cat: 'special' })),
                    ...(bp.landmarks || [])
                        .filter((l) => !l.isPassThroughArch && !l.isOffshore)
                        .map((l) => ({ ...l, _cat: 'landmark' })),
                    ...(bp.residentialHouses || []).map((h) => ({ ...h, _cat: 'residential' })),
                    ...(bp.rowHouses || []).map((h) => ({ ...h, _cat: 'rowHouse' })),
                ];
                for (const b of allSolidBuildings) {
                    const bx = b.wx ?? b.cx ?? b.x;
                    const by = b.wy ?? b.cy ?? b.y;
                    if (!Number.isFinite(bx) || !Number.isFinite(by)) continue;
                    const bw = b.footprintW || b.colliderW || 0.9;
                    const bd = b.footprintD || b.colliderD || 0.7;
                    const byaw = b.yaw ?? b.explicitYaw ?? 0;
                    const pts = obbSamplePoints(bx, by, bw, bd, byaw, true, true);
                    for (const pt of pts) {
                        for (const r of activeRoads) {
                            if (pt.x < r.minX || pt.x > r.maxX || pt.y < r.minY || pt.y > r.maxY) continue;
                            const limit = r.hw + r.sw - 0.02;
                            const d = distToPolyline(pt.x, pt.y, r.pts);
                            if (d < limit) {
                                recordBlocker(`building_${b._cat}_in_corridor`, b.id || b.houseId || 'bldg', r.id, pt.x, pt.y, d, limit);
                            }
                        }
                    }
                }

                // 1D) Street furniture, park furniture & wayfinding signs
                const allProps = [
                    ...(bp.streetFurniture || []).map((p) => ({ ...p, _src: 'streetFurniture' })),
                    ...(bp.parkFurniture || []).map((p) => ({ ...p, _src: 'parkFurniture' })),
                    ...(bp.wayfindingSigns || window._plf3D?.wayfindingSigns || []).map((p) => ({ ...p, _src: 'wayfindingSign' })),
                ];
                for (let pi = 0; pi < allProps.length; pi++) {
                    const pr = allProps[pi];
                    const px = pr.x ?? pr.wx;
                    const py = pr.y ?? pr.wy;
                    if (!Number.isFinite(px) || !Number.isFinite(py)) continue;
                    const pid = pr.id || `${pr._src}_${pi}`;
                    const tag = `${pr.kind || ''} ${pr.modelKey || ''}`.toLowerCase();
                    const isSolidWalkObstacle =
                        /bench|planter|flowerbed|trash|pergola|fountain|bollard/.test(tag);
                    const isPlazaBollard =
                        /bollard/.test(tag) &&
                        (Boolean(pr.isPlazaBollard || pr.allowPlaza) ||
                            allPavedZones.some((z) => distToZone(px, py, z) <= 0.02));

                    for (const r of activeRoads) {
                        if (px < r.minX || px > r.maxX || py < r.minY || py > r.maxY) continue;
                        const d = distToPolyline(px, py, r.pts);
                        // Zero props on asphalt carriageway!
                        const asphaltLimit = r.hw + 0.02;
                        if (d < asphaltLimit) {
                            recordBlocker('prop_on_asphalt', pid, r.id, px, py, d, asphaltLimit, { propKind: tag.trim() });
                            continue;
                        }
                        // Solid sidewalk obstacles must not block inner 75% walkthrough width
                        if (isSolidWalkObstacle && !isPlazaBollard && r.sw > 0) {
                            const walkLimit = r.hw + r.sw * 0.75;
                            if (d < walkLimit) {
                                recordBlocker('solid_prop_blocks_sidewalk', pid, r.id, px, py, d, walkLimit, { propKind: tag.trim() });
                            }
                        }
                    }
                }

                const blockers = [...blockerMap.values()];

                // =========================================================================
                // MODUL 0 INVARIANT 2: danglingPathCheck (openPathEnds === 0, tol <= 0.015 u)
                // =========================================================================
                const TOL = 0.015; // 0.15 m
                const allDoors = [
                    ...(bp.specialBuildings || []),
                    ...(bp.landmarks || []),
                    ...(bp.residentialHouses || []),
                    ...(bp.rowHouses || []),
                ];
                const allPiers = bp.piers || [];
                const allParkPaths = (bp.parkPaths || []).map((pp) => ({
                    ...pp,
                    _pts: extractPts(pp.points || pp.splinePoints || pp.controlPoints, Boolean(pp.closed)),
                }));
                const allStairways = (bp.stairways3D || []).map((sw, idx) => {
                    const rawPts =
                        sw.points ||
                        sw.splinePoints ||
                        sw.polyline ||
                        sw.controlPoints ||
                        (sw.from && sw.to ? [sw.from, sw.to] : null) ||
                        (sw.bottom && sw.top ? [sw.bottom, sw.top] : null) ||
                        (Number.isFinite(sw.x1) && Number.isFinite(sw.x2) ? [[sw.x1, sw.y1], [sw.x2, sw.y2]] : null);
                    return {
                        ...sw,
                        id: sw.id || `stairway_${idx}`,
                        _pts: extractPts(rawPts, false),
                    };
                });

                const distToStairway = (px, py, sw) => {
                    let best = distToZone(px, py, sw);
                    if (sw._pts && sw._pts.length >= 2) {
                        const halfW = (sw.width || 0.24) * 0.5;
                        const dLine = Math.max(0, distToPolyline(px, py, sw._pts) - halfW);
                        if (dLine < best) best = dLine;
                    }
                    if (Array.isArray(sw.landings)) {
                        for (const ld of sw.landings) {
                            const dLd = distToZone(px, py, ld);
                            if (dLd < best) best = dLd;
                        }
                    }
                    return best;
                };

                const distToPier = (px, py, pier) => {
                    let best = distToZone(px, py, {
                        cx: pier.cx ?? pier.x,
                        cy: pier.cy ?? pier.y,
                        w: pier.width || 0.26,
                        d: pier.length || 0.78,
                        yaw: pier.yaw || 0,
                        obb: pier.obb,
                        polygon: pier.polygon,
                        points: pier.points,
                    });
                    for (const [kx, ky] of [['landX', 'landY'], ['entryX', 'entryY'], ['startX', 'startY']]) {
                        if (Number.isFinite(pier[kx]) && Number.isFinite(pier[ky])) {
                            const d = Math.hypot(px - pier[kx], py - pier[ky]);
                            if (d < best) best = d;
                        }
                    }
                    return best;
                };

                const isEndpointConnected = (px, py, itemKind, itemId, ownerBuildingId = null, glbDoor = null) => {
                    let nearestDiagnostic = { target: 'none', dist: Infinity };
                    const track = (label, gap) => {
                        if (gap < nearestDiagnostic.dist) {
                            nearestDiagnostic = { target: label, dist: Number(gap.toFixed(4)) };
                        }
                    };

                    // 1) Outer sidewalk edge / sidewalk band / country-or-junction carriageway edge
                    for (const r of (bp.roadSplines || [])) {
                        if (itemKind === 'unpaved_road' && r.id === itemId) continue;
                        const rPts = getRoadPts(r);
                        if (rPts.length < 2) continue;
                        const d = distToPolyline(px, py, rPts);
                        const hw = Number(r.halfWidth ?? 0.36);
                        const sw = Number(r.sidewalkWidth ?? 0);

                        if (itemKind === 'unpaved_road') {
                            const gap = Math.max(0, d - (hw + sw));
                            track(`road:${r.id}`, gap);
                            if (d <= hw + sw + TOL) return { ok: true, via: `road:${r.id}` };
                        } else if (sw > 0) {
                            const outerEdgeGap = Math.abs(d - (hw + sw));
                            track(`sidewalk_edge:${r.id}`, outerEdgeGap);
                            if (outerEdgeGap <= TOL || (d <= hw + sw + TOL && d >= hw - 0.02)) {
                                return { ok: true, via: `sidewalk:${r.id}` };
                            }
                        } else {
                            const gap = Math.max(0, d - hw);
                            track(`country_road:${r.id}`, gap);
                            if (d <= hw + TOL) {
                                return { ok: true, via: `country_road:${r.id}` };
                            }
                        }
                    }

                    // 2) Plazas, cobble plazas, pergola plateaus, overlook bays, subway bays, cul-de-sacs
                    for (let zi = 0; zi < allPavedZones.length; zi++) {
                        const z = allPavedZones[zi];
                        const dz = distToZone(px, py, z);
                        track(`plaza:${z.id || zi}`, dz);
                        if (dz <= TOL) return { ok: true, via: `plaza:${z.id || zi}` };
                    }

                    // 3) Piers (e.g. pier_olympiasee landward deck/footprint)
                    for (const pier of allPiers) {
                        const dp = distToPier(px, py, pier);
                        track(`pier:${pier.id}`, dp);
                        if (dp <= TOL) return { ok: true, via: `pier:${pier.id}` };
                    }

                    // 4) Another parkPath polyline or stairways3D polyline/landing (T-junction / network)
                    for (const other of allParkPaths) {
                        if (itemKind === 'park_path' && other.id === itemId) continue;
                        if (other._pts.length < 2) continue;
                        const dCenter = distToPolyline(px, py, other._pts);
                        const halfW = (other.width || 0) * 0.5;
                        const dEdge = Math.max(0, dCenter - halfW);
                        track(`parkPath:${other.id}`, dEdge);
                        if (dCenter <= TOL || dEdge <= TOL) {
                            return { ok: true, via: `parkPath:${other.id}` };
                        }
                    }
                    for (const sw of allStairways) {
                        const dSw = distToStairway(px, py, sw);
                        track(`stairway:${sw.id}`, dSw);
                        if (dSw <= TOL) return { ok: true, via: `stairway:${sw.id}` };
                    }

                    // 5a) House GLB driveways: start tucked under the modelled door stoop (apron doorX/doorY = stoop foot,
                    //     derived from HOUSE_GLB_DOOR_ANCHORS) -> must lie inside its own footprint OBB within 0.12 u of the stoop
                    if (itemKind === 'apron' && glbDoor && ownerBuildingId) {
                        const own = allDoors.find((b) => (b.id || b.houseId) === ownerBuildingId);
                        if (own) {
                            const dStoop = Math.hypot(px - glbDoor.x, py - glbDoor.y);
                            const dObbOwn = distToObbParams(
                                px, py, own.wx ?? own.cx ?? own.x, own.wy ?? own.cy ?? own.y,
                                own.footprintW || own.colliderW || 0.9, own.footprintD || own.colliderD || 0.7,
                                own.yaw ?? own.explicitYaw ?? 0
                            );
                            track(`glb_door:${ownerBuildingId}`, Math.max(0, dStoop - 0.12));
                            if (dStoop <= 0.12 && dObbOwn <= TOL) return { ok: true, via: `glb_door:${ownerBuildingId}` };
                        }
                    }

                    // 5) Building / house (doorX, doorY) within <= 0.015 u OR tucked <= 0.32 u inside footprint behind door
                    for (const b of allDoors) {
                        const bid = b.id || b.houseId;
                        if (ownerBuildingId && bid !== ownerBuildingId && itemKind === 'apron') {
                            // Apron building-end should match its own building, or another adjacent shared courtyard door
                        }
                        if (Number.isFinite(b.doorX) && Number.isFinite(b.doorY)) {
                            const dDoor = Math.hypot(px - b.doorX, py - b.doorY);
                            track(`door:${bid}`, dDoor);
                            if (dDoor <= TOL) return { ok: true, via: `door:${bid}` };
                            if (dDoor <= 0.32) {
                                const bx = b.wx ?? b.cx ?? b.x;
                                const by = b.wy ?? b.cy ?? b.y;
                                const bw = b.footprintW || b.colliderW || 0.9;
                                const bd = b.footprintD || b.colliderD || 0.7;
                                const byaw = b.yaw ?? b.explicitYaw ?? 0;
                                const dObb = distToObbParams(px, py, bx, by, bw, bd, byaw);
                                if (dObb <= TOL) {
                                    return { ok: true, via: `door_tucked:${bid}` };
                                }
                            }
                        }
                    }

                    return { ok: false, nearest: nearestDiagnostic };
                };

                const dangling = [];

                // 2a) Every path in bp.parkPaths
                for (const pp of allParkPaths) {
                    if (pp._pts.length < 2) continue;
                    if (pp.closed && Math.hypot(pp._pts[0].x - pp._pts[pp._pts.length - 1].x, pp._pts[0].y - pp._pts[pp._pts.length - 1].y) <= TOL) {
                        continue;
                    }
                    for (const [endTag, pt] of [['start', pp._pts[0]], ['end', pp._pts[pp._pts.length - 1]]]) {
                        const res = isEndpointConnected(pt.x, pt.y, 'park_path', pp.id);
                        if (!res.ok) {
                            dangling.push({
                                kind: 'park_path',
                                id: pp.id,
                                end: endTag,
                                x: Number(pt.x.toFixed(4)),
                                y: Number(pt.y.toFixed(4)),
                                nearest: res.nearest,
                            });
                        }
                    }
                }

                // 2b) Every forest/unpaved road spline (bav_forest, country, sand_road) not closed
                for (const r of (bp.roadSplines || [])) {
                    if (r.closed || r.isStairway) continue;
                    const isUnpaved =
                        r.id === 'bav_forest' ||
                        r.style === 'country' ||
                        r.style === 'sand_road' ||
                        r.style === 'gravel_road';
                    if (!isUnpaved) continue;
                    const pts = getRoadPts(r);
                    if (pts.length < 2) continue;
                    for (const [endTag, pt] of [['start', pts[0]], ['end', pts[pts.length - 1]]]) {
                        const res = isEndpointConnected(pt.x, pt.y, 'unpaved_road', r.id);
                        if (!res.ok) {
                            dangling.push({
                                kind: 'unpaved_road',
                                id: r.id,
                                end: endTag,
                                x: Number(pt.x.toFixed(4)),
                                y: Number(pt.y.toFixed(4)),
                                nearest: res.nearest,
                            });
                        }
                    }
                }

                // 2c) Every house/building spline driveway/walkway in bp.buildingAprons
                for (const ap of (bp.buildingAprons || [])) {
                    let pts = [];
                    if (Array.isArray(ap.splinePoints) && ap.splinePoints.length >= 2) {
                        pts = extractPts(ap.splinePoints, false);
                    } else if (Array.isArray(ap.points) && ap.points.length >= 2) {
                        pts = extractPts(ap.points, false);
                    } else {
                        const backPt = toPt([ap.backX ?? ap.doorX, ap.backY ?? ap.doorY]);
                        const frontPt = toPt([
                            ap.frontX ?? ap.curbX ?? ap.roadX,
                            ap.frontY ?? ap.curbY ?? ap.roadY,
                        ]);
                        if (backPt && frontPt) pts = [backPt, frontPt];
                    }
                    if (pts.length < 2) continue;
                    for (const [endTag, pt] of [['start', pts[0]], ['end', pts[pts.length - 1]]]) {
                        const res = isEndpointConnected(pt.x, pt.y, 'apron', ap.id, ap.buildingId, ap.glbDoorStoop ? { x: ap.doorX, y: ap.doorY } : null);
                        if (!res.ok) {
                            dangling.push({
                                kind: 'building_apron',
                                id: ap.id || `apron_${ap.buildingId}`,
                                buildingId: ap.buildingId,
                                end: endTag,
                                x: Number(pt.x.toFixed(4)),
                                y: Number(pt.y.toFixed(4)),
                                nearest: res.nearest,
                            });
                        }
                    }
                }

                // 2d) Check that NO parkPath has internal water-clipped gaps (sf.isWaterExact(x, y))
                const waterClipped = [];
                for (const pp of allParkPaths) {
                    if (pp.isBridge || pp._pts.length < 2) continue;
                    for (let i = 0; i < pp._pts.length - 1; i++) {
                        const a = pp._pts[i], b = pp._pts[i + 1];
                        const segLen = Math.hypot(b.x - a.x, b.y - a.y);
                        const steps = Math.max(1, Math.ceil(segLen / 0.04));
                        for (let k = 0; k <= steps; k++) {
                            if (i > 0 && k === 0) continue;
                            const sx = a.x + (b.x - a.x) * (k / steps);
                            const sy = a.y + (b.y - a.y) * (k / steps);
                            const onPier = allPiers.some((pier) => distToPier(sx, sy, pier) <= 0.02);
                            if (!onPier && sf.isWaterExact(sx, sy)) {
                                waterClipped.push({
                                    id: pp.id,
                                    x: Number(sx.toFixed(3)),
                                    y: Number(sy.toFixed(3)),
                                });
                            }
                        }
                    }
                }

                // =========================================================================
                // MODUL 0 INVARIANT 3: slopeLimitCheck (steepSmoothSegments === 0, <= 18%)
                // =========================================================================
                const MAX_GRADE = 0.18;
                const steep = [];
                let maxSmoothGrade = 0;

                const isCoveredByStairway = (ax, ay, bx, by, sMidUnits, item) => {
                    if (item?.isStairway || item?.style === 'stairway') return true;
                    if (Array.isArray(item?.stairIntervals)) {
                        for (const iv of item.stairIntervals) {
                            const s0 = Array.isArray(iv) ? iv[0] : (iv.s0 ?? iv.start ?? -1);
                            const s1 = Array.isArray(iv) ? iv[1] : (iv.s1 ?? iv.end ?? -1);
                            if (sMidUnits >= s0 - 0.05 && sMidUnits <= s1 + 0.05) return true;
                        }
                    }
                    const mx = (ax + bx) * 0.5;
                    const my = (ay + by) * 0.5;
                    for (const sw of allStairways) {
                        if (sw.pathId && item?.id && sw.pathId === item.id) {
                            if (distToStairway(mx, my, sw) <= 0.14) return true;
                        }
                        if (distToStairway(mx, my, sw) <= 0.09) return true;
                    }
                    return false;
                };

                const evaluatePolylineSlopes = (id, kind, pts, elevFn, item) => {
                    if (!pts || pts.length < 2) return;
                    // Build cumulative arc length in world units
                    const cum = [0];
                    for (let i = 1; i < pts.length; i++) {
                        cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
                    }
                    const totalU = cum[cum.length - 1];
                    const totalM = totalU * TILE_M;
                    if (totalM < 0.4) return;

                    const sampleAtU = (uTarget) => {
                        const u = Math.max(0, Math.min(totalU, uTarget));
                        let idx = 0;
                        while (idx < cum.length - 2 && cum[idx + 1] < u) idx++;
                        const segU = cum[idx + 1] - cum[idx];
                        const t = segU > 1e-9 ? (u - cum[idx]) / segU : 0;
                        const a = pts[idx], b = pts[idx + 1];
                        const x = a.x + (b.x - a.x) * t;
                        const y = a.y + (b.y - a.y) * t;
                        const z = (Number.isFinite(a.z) && Number.isFinite(b.z))
                            ? a.z + (b.z - a.z) * t
                            : elevFn(x, y);
                        return { x, y, z, u };
                    };

                    // Aggregate short sub-steps into ~1.0 m chord windows (step 0.5 m, chord >= 0.4 m)
                    const windowM = Math.min(1.0, totalM);
                    const stepM = Math.max(0.25, Math.min(0.5, windowM * 0.5));
                    for (let sM = 0; sM <= totalM - 0.399; sM += stepM) {
                        const eM = Math.min(totalM, sM + windowM);
                        if (eM - sM < 0.4) continue;
                        const pA = sampleAtU(sM / TILE_M);
                        const pB = sampleAtU(eM / TILE_M);
                        const horizM = Math.hypot(pB.x - pA.x, pB.y - pA.y) * TILE_M;
                        if (horizM < 0.4) continue;
                        const sMidU = ((sM + eM) * 0.5) / TILE_M;
                        if (isCoveredByStairway(pA.x, pA.y, pB.x, pB.y, sMidU, item)) continue;

                        const grade = Math.abs(pB.z - pA.z) / horizM;
                        if (grade > maxSmoothGrade) maxSmoothGrade = grade;
                        if (grade > MAX_GRADE) {
                            steep.push({
                                id,
                                kind,
                                x: Number(((pA.x + pB.x) * 0.5).toFixed(3)),
                                y: Number(((pA.y + pB.y) * 0.5).toFixed(3)),
                                elevA: Number(pA.z.toFixed(3)),
                                elevB: Number(pB.z.toFixed(3)),
                                horizMeters: Number(horizM.toFixed(3)),
                                grade: Number(grade.toFixed(4)),
                            });
                        }
                        if (eM >= totalM - 1e-6) break;
                    }
                };

                // 3a) Non-stairway road splines (evaluated via getGroundElev along centerline incl. bridge arches)
                for (const r of activeRoads) {
                    evaluatePolylineSlopes(r.id, 'road', r.pts, getGroundElev, r);
                }

                // 3b) Non-stairway park paths (evaluated via getTerrainBaseElev so binary 0.14m curb step doesn't false-trigger)
                for (const pp of allParkPaths) {
                    if (pp.isStairway || pp.style === 'stairway') continue;
                    evaluatePolylineSlopes(pp.id, 'park_path', pp._pts, getTerrainBaseElev, pp);
                }

                // 3c) Non-stairway building aprons
                for (const ap of (bp.buildingAprons || [])) {
                    if (ap.isStairway || ap.style === 'stairway') continue;
                    let pts = [];
                    if (Array.isArray(ap.splinePoints) && ap.splinePoints.length >= 2) {
                        pts = extractPts(ap.splinePoints, false);
                    } else if (Array.isArray(ap.points) && ap.points.length >= 2) {
                        pts = extractPts(ap.points, false);
                    } else {
                        const backPt = toPt([ap.backX ?? ap.doorX, ap.backY ?? ap.doorY]);
                        const frontPt = toPt([
                            ap.frontX ?? ap.curbX ?? ap.roadX,
                            ap.frontY ?? ap.curbY ?? ap.roadY,
                        ]);
                        if (backPt && frontPt) pts = [backPt, frontPt];
                    }
                    evaluatePolylineSlopes(ap.id || `apron_${ap.buildingId}`, 'building_apron', pts, getTerrainBaseElev, ap);
                }

                const christiane = (bp.specialBuildings || []).find((b) => b.id === 'christiane');

                return {
                    clearanceOk: vc.ok,
                    clearanceIssues: vc.issues || [],
                    overlapCount: vc.overlapCount,
                    roadComponents: rg.componentCount,
                    christiane: {
                        shortName: christiane?.shortName,
                        npcName: christiane?.npcName,
                        name: christiane?.name,
                    },
                    roadCorridorClearance: {
                        roadBlockers: blockers.length,
                        rawBlockerSamples: rawBlockerSampleCount,
                        blockerSamples: blockers.slice(0, 20),
                    },
                    danglingPathCheck: {
                        openPathEnds: dangling.length,
                        danglingSamples: dangling.slice(0, 20),
                        waterClippedPathSamples: waterClipped.length,
                        waterClippedSamples: waterClipped.slice(0, 20),
                    },
                    slopeLimitCheck: {
                        steepSmoothSegments: steep.length,
                        maxSmoothGrade: Number(maxSmoothGrade.toFixed(4)),
                        stairwayCount: allStairways.length,
                        steepSamples: steep.slice(0, 20),
                    },
                };
            }""")
            print("  [MODUL-0 CHECKS]", json.dumps(checks, indent=2), flush=True)

            print("=== 4) Capturing 10 Exact Comparison Screenshots (v39_shot01 .. v39_shot10) ===", flush=True)

            # Shot 01: 3D [V] Komplettkarte top-down view (matching ed_oben.png) + Olympiasee blue pixel assertion
            page.evaluate("""() => {
                const a = window._plf3D;
                if (a?.setMode) a.setMode('tilt3d');
                if (a?.setOrbit) a.setOrbit(0, 0);
                if (a?.enterMapView3D) a.enterMapView3D({ zoom: 0.185, x: 190, z: 120 });
                if (a?.setMapZoom) a.setMapZoom(0.185);
                if (a?.snapCamera) a.snapCamera();
            }""")
            page.wait_for_timeout(1600)
            p01 = cdp_shot("v39_shot01_komplettkarte_3d_topdown.png")
            page.evaluate("() => window._plf3D?.exitMapView3D?.()")
            page.wait_for_timeout(450)

            olympiasee_blue_pixels = 0
            if p01 and p01.exists():
                im = Image.open(p01).convert("RGB")
                w_im, h_im = im.size
                for py in range(int(h_im * 0.12), int(h_im * 0.32), 2):
                    for px in range(int(w_im * 0.15), int(w_im * 0.34), 2):
                        r_c, g_c, b_c = im.getpixel((px, py))
                        if b_c > 125 and b_c > r_c + 28 and g_c > 95:
                            olympiasee_blue_pixels += 1
                print(f"  [PIXEL-3D-MAP] Olympiasee blue/cyan pixels = {olympiasee_blue_pixels}", flush=True)

            # Shot 02: Chase camera at tivoli_bridge west junction N_ISAR_NW looking SE (matching straße_gebrochen.png)
            move_cam(19.25, 4.95, 0.96, "chase3d", "foot", orbit_yaw=0.0, orbit_pitch=0.04, zoom=1.0, wait_ms=1100)
            cdp_shot("v39_shot02_isar_bridge_intersection_normals.png")

            # Shot 03: Chase camera on bav_forest curve with fine gravel, dirt skirt & spline driveways (matching hässliche_wege.png)
            move_cam(31.55, 8.28, -0.24, "chase3d", "porsche_911", orbit_yaw=0.0, orbit_pitch=0.06, zoom=1.0, wait_ms=1100)
            cdp_shot("v39_shot03_bavarian_forest_road_and_driveways.png")

            # Shot 04: Chase camera at sendling_north / westpark [U] portal in Haltestellen-Bucht (matching uban_auf_der_straße.png)
            westpark_u = page.evaluate("""() => {
                const u = (window._plfWorld?.blueprint?.subwayPortals || []).find(p => p.id === 'westpark');
                return u ? [u.x ?? u.wx, u.y ?? u.wy] : [6.35, 6.56];
            }""")
            move_cam(
                westpark_u[0] + 0.22,
                min(westpark_u[1] - 0.56, 6.12),
                2.02,
                "chase3d",
                "foot",
                orbit_yaw=0.0,
                orbit_pitch=0.05,
                zoom=1.0,
                wait_ms=1100,
            )
            cdp_shot("v39_shot04_ubahn_westpark_station_bay.png")

            # Shot 05: Olympiapark campus overview: pier_olympiasee path, Olympiaberg stairs & Olympia-Zeltdach podium (matching weg_abgeschnitten,_komischer_hügel.png)
            move_cam(11.18, 2.24, -2.72, "chase3d", "foot", orbit_yaw=0.0, orbit_pitch=0.07, zoom=0.95, wait_ms=1150)
            cdp_shot("v39_shot05_olympiapark_campus_tent_and_hill_stairs.png")

            # Shot 06: Chase camera at N_OST_855 looking east into bav_forest mouth from ost_allee (matching weg_abgeschnitten.png)
            move_cam(27.42, 8.62, -0.28, "chase3d", "foot", orbit_yaw=0.0, orbit_pitch=0.05, zoom=1.0, wait_ms=1100)
            cdp_shot("v39_shot06_bav_forest_asphalt_junction.png")

            # Shot 07: Close-up of 3D +0.04m crowned & beveled spline driveway with 0.45m soft dirt skirt in Hunding / Bayerischer Wald (matching Am_Brunnenweg_2.png)
            hunding_pos = page.evaluate("""() => {
                const h = window._plfWorld?.getSpecialBuildingById?.('hunding');
                if (h && Number.isFinite(h.doorX) && Number.isFinite(h.doorY)) {
                    const dx = h.wx - h.doorX, dy = h.wy - h.doorY;
                    const l = Math.hypot(dx, dy) || 1;
                    return [h.doorX - (dx / l) * 0.65, h.doorY - (dy / l) * 0.65, Math.atan2(dy, dx)];
                }
                return [34.25, 7.52, -0.06];
            }""")
            move_cam(
                hunding_pos[0],
                hunding_pos[1],
                hunding_pos[2],
                "chase3d",
                "porsche_911",
                orbit_yaw=0.0,
                orbit_pitch=0.08,
                zoom=1.05,
                wait_ms=1100,
            )
            cdp_shot("v39_shot07_am_brunnenweg_3d_path_profile.png")

            # Shot 08: South bridgehead N_BR_SE looking across algarve_prom & east_coast_bridge (matching brücke_hinten.png)
            move_cam(26.85, 18.95, 0.02, "chase3d", "porsche_911", orbit_yaw=0.0, orbit_pitch=0.05, zoom=1.0, wait_ms=1100)
            cdp_shot("v39_shot08_south_bridge_algarve_head_clear.png")

            # Shot 09: North bridgehead N_OST_1425 looking south across east_coast_bridge & quay cutout (matching brücke_vorne.png)
            move_cam(27.72, 13.48, 1.88, "chase3d", "porsche_911", orbit_yaw=0.0, orbit_pitch=0.10, zoom=1.0, wait_ms=1100)
            cdp_shot("v39_shot09_south_bridge_north_head_clear.png")

            # Shot 10: Chase camera on ladenburger_str looking west at Schlosshügel Heidelberg bastion & 3D grand stairs (matching burg_heidelberg.png)
            move_cam(4.52, 3.62, -2.76, "chase3d", "foot", orbit_yaw=0.0, orbit_pitch=0.05, zoom=1.0, wait_ms=1150)
            cdp_shot("v39_shot10_heidelberg_bastion_and_3d_grand_stairs.png")

            print("=== 5) Enforcing All Hard Modul 0 & Runtime Assertions ===", flush=True)
            print(
                f"  console_errors={len(console_errors)}, page_errors={len(page_errors)}, failed_reqs={len(failed_reqs)}",
                flush=True,
            )
            if console_errors:
                print("  CONSOLE ERRORS:", console_errors[:10], flush=True)
            if page_errors:
                print("  PAGE ERRORS:", page_errors[:10], flush=True)
            if failed_reqs:
                print("  FAILED REQS:", failed_reqs[:10], flush=True)

            # Baseline & error assertions
            assert len(console_errors) == 0, f"Console errors: {console_errors}"
            assert len(page_errors) == 0, f"Page errors: {page_errors}"
            assert len(failed_reqs) == 0, f"Failed requests: {failed_reqs}"
            assert checks["overlapCount"] == 0, f"Building OBB overlaps: {checks}"
            assert checks["roadComponents"] == 1, f"Disconnected road graph components: {checks['roadComponents']}"
            assert checks["christiane"]["npcName"] == "Christiane", checks["christiane"]
            assert checks["christiane"]["shortName"] == "Ladenburger Str. 80", checks["christiane"]
            if p01 is not None:
                assert olympiasee_blue_pixels >= 25, (
                    f"Olympiasee not visibly blue in 3D Komplettkarte (shot 01)! blue_pixels={olympiasee_blue_pixels}"
                )

            # Hard Invariant 1: roadCorridorClearance
            assert checks["roadCorridorClearance"]["roadBlockers"] == 0, (
                f"MODUL 0 FAIL — roadCorridorClearance has {checks['roadCorridorClearance']['roadBlockers']} blockers: "
                f"{json.dumps(checks['roadCorridorClearance']['blockerSamples'], indent=2)}"
            )

            # Hard Invariant 2: danglingPathCheck
            assert (
                checks["danglingPathCheck"]["openPathEnds"] == 0
                and checks["danglingPathCheck"]["waterClippedPathSamples"] == 0
            ), (
                f"MODUL 0 FAIL — danglingPathCheck: openPathEnds={checks['danglingPathCheck']['openPathEnds']}, "
                f"waterClipped={checks['danglingPathCheck']['waterClippedPathSamples']}: "
                f"{json.dumps(checks['danglingPathCheck'], indent=2)}"
            )

            # Hard Invariant 3: slopeLimitCheck
            assert checks["slopeLimitCheck"]["stairwayCount"] >= 3, (
                f"MODUL 0 FAIL — expected >= 3 modeled 3D stairways (bp.stairways3D), got "
                f"{checks['slopeLimitCheck']['stairwayCount']}"
            )
            assert checks["slopeLimitCheck"]["steepSmoothSegments"] == 0, (
                f"MODUL 0 FAIL — slopeLimitCheck has {checks['slopeLimitCheck']['steepSmoothSegments']} smooth segments > 18% "
                f"(maxGrade={checks['slopeLimitCheck']['maxSmoothGrade']}): "
                f"{json.dumps(checks['slopeLimitCheck']['steepSamples'], indent=2)}"
            )

            print("=== ALL MODUL 0 HARD ARCHITECTURAL INVARIANTS & 10 SCREENSHOTS PASSED! ===", flush=True)
            browser.close()
    finally:
        server.terminate()
        try:
            server.wait(timeout=5)
        except Exception:
            server.kill()


if __name__ == "__main__":
    main()
