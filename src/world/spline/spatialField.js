// Project Love Fighter v3.8.0 – Pre-Baked 152x96 Spatial Field, Barrier Segment Colliders & Wall-Slide Physics

import {
  buildArcLengthTable,
  circleVsObbResolve,
  clamp,
  createObb,
  dist2D,
  distanceToPolygonEdge,
  obbContainsPoint,
  obbOverlap,
  offsetPolyline,
  pointInPolygon,
  projectPointToPolyline,
  sampleByArcLength,
} from './splineMath.js';
import { getWorldBlueprint } from '../schema/worldBlueprint.js';

export const GRID_COLS = 152; // 38 * 4
export const GRID_ROWS = 96; // 24 * 4
export const CELL_SIZE = 0.25;

// Bitmask flags for fast typed-array lookup
export const FLAG_ROAD = 1 << 0;
export const FLAG_BRIDGE = 1 << 1;
export const FLAG_WATER = 1 << 2;
export const FLAG_BEACH = 1 << 3;
export const FLAG_PARK = 1 << 4;
export const FLAG_SIDEWALK = 1 << 5;
export const FLAG_PLAZA = 1 << 6;
export const FLAG_RAIL = 1 << 7;

export const REGION_CODES = Object.freeze({
  munich: 0,
  heidelberg: 1,
  deggendorf_wald: 2,
  algarve: 3,
});

const REGION_NAMES = ['munich', 'heidelberg', 'deggendorf_wald', 'algarve'];

/**
 * Closest point & squared distance from 2D point (px, py) to segment (x1, y1)-(x2, y2).
 */
export function pointToSegmentDist2D(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  const t = lenSq > 1e-12 ? clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1) : 0;
  const closestX = x1 + dx * t;
  const closestY = y1 + dy * t;
  const ex = px - closestX;
  const ey = py - closestY;
  return {
    distSq: ex * ex + ey * ey,
    closestX,
    closestY,
  };
}

function computePolylineNormals(pts) {
  const n = pts.length;
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(n - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    out[i] = { x: -dy / len, y: dx / len };
  }
  return out;
}

function getEffectiveBarrierRadius(radius) {
  return radius >= 0.135
    ? 0.25
    : radius >= 0.115
      ? 0.21
      : radius >= 0.098
        ? 0.15
        : Math.max(radius, 0.10);
}

export function createSpatialField(bp = getWorldBlueprint()) {
  const width = bp.width || 38;
  const height = bp.height || 24;
  const cols = GRID_COLS;
  const rows = GRID_ROWS;
  const cellW = width / cols;
  const cellH = height / rows;
  const totalCells = cols * rows;

  const mask = new Uint8Array(totalCells);
  const regionId = new Uint8Array(totalCells);
  const biomeCode = new Uint8Array(totalCells);
  const BIOMES = ['urban', 'meadow', 'forest', 'river', 'beach', 'urban_park', 'mystic', 'water'];

  const wp = bp.waterPolygons || {};
  const gravelBanks = wp.isarGravelBanks || [];
  const museumsInsel = wp.museumsInsel || null;
  const westSandSpit = wp.westSandSpit || null;

  // Precompute road AABBs, points & normals for fast bake and barrier construction
  const roads = (bp.roadSplines || []).map((r) => {
    const table =
      r._table ||
      buildArcLengthTable(r.controlPoints || [], {
        closed: !!r.closed,
        samplesPerSeg: r.samplesPerSeg || 14,
      });
    const pts = table.points.length
      ? table.points
      : (r.controlPoints || []).map((p) => ({ x: p[0] ?? p.x, y: p[1] ?? p.y }));
    const normals =
      table.normals && table.normals.length === pts.length
        ? table.normals
        : computePolylineNormals(pts);
    const pad = (r.halfWidth || 0.36) + (r.sidewalkWidth || 0.18) + 0.35;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of pts) {
      if (p.x - pad < minX) minX = p.x - pad;
      if (p.x + pad > maxX) maxX = p.x + pad;
      if (p.y - pad < minY) minY = p.y - pad;
      if (p.y + pad > maxY) maxY = p.y + pad;
    }
    return { ...r, table, pts, normals, minX, maxX, minY, maxY };
  });

  const bridgeRoads = roads.filter((r) => r.isBridge);
  const nonBridgeRoads = roads.filter((r) => !r.isBridge);

  const railPts = bp.railSpline?._table?.points || [];

  for (let r = 0; r < rows; r++) {
    const wy = (r + 0.5) * cellH;
    for (let c = 0; c < cols; c++) {
      const wx = (c + 0.5) * cellW;
      const idx = r * cols + c;
      let f = 0;

      // Region ID
      let reg = 0;
      if ((wp.algarveLand && pointInPolygon(wx, wy, wp.algarveLand)) || wy >= 17.5) {
        reg = REGION_CODES.algarve;
      } else if (wx <= 6.8 && wy <= 4.9) {
        reg = REGION_CODES.heidelberg;
      } else if (wx >= 27.6 && wy <= 10.9) {
        reg = REGION_CODES.deggendorf_wald;
      }
      regionId[idx] = reg;

      // Water check (excluding Museumsinsel, West Sand Spit & gravel banks)
      const onIsland =
        (museumsInsel && pointInPolygon(wx, wy, museumsInsel)) ||
        (westSandSpit && pointInPolygon(wx, wy, westSandSpit)) ||
        gravelBanks.some((g) => pointInPolygon(wx, wy, g));
      if (!onIsland) {
        const inIsar = wp.isar && pointInPolygon(wx, wy, wp.isar);
        const inOly = wp.olympiasee && pointInPolygon(wx, wy, wp.olympiasee);
        const inWest = wp.westparkPond && pointInPolygon(wx, wy, wp.westparkPond);
        const inSea =
          Array.isArray(wp.straitAndSea) && wp.straitAndSea.some((poly) => pointInPolygon(wx, wy, poly));
        if (inIsar || inOly || inWest || inSea) f |= FLAG_WATER;
      }

      // Beach (crescent beach + dry West Palm sand spit)
      const onBeach =
        (wp.crescentBeach && pointInPolygon(wx, wy, wp.crescentBeach)) ||
        (westSandSpit && pointInPolygon(wx, wy, westSandSpit));
      if (onBeach && !(f & FLAG_WATER)) {
        f |= FLAG_BEACH;
      }

      // Parks & Plazas
      let bIdx = reg === REGION_CODES.algarve ? 4 : reg === REGION_CODES.deggendorf_wald ? 2 : 0;
      for (let i = 0; i < (bp.parkZones || []).length; i++) {
        const pz = bp.parkZones[i];
        if (pointInPolygon(wx, wy, pz.polygon)) {
          f |= FLAG_PARK;
          const bi = BIOMES.indexOf(pz.biome);
          if (bi >= 0) bIdx = bi;
          break;
        }
      }
      for (let i = 0; i < (bp.plazas || []).length; i++) {
        if (pointInPolygon(wx, wy, bp.plazas[i])) {
          f |= FLAG_PLAZA;
          break;
        }
      }

      // Roads, Sidewalks, Bridges (stairways / pedestrian-only walkways bake as FLAG_SIDEWALK, never FLAG_ROAD)
      for (let i = 0; i < roads.length; i++) {
        const rd = roads[i];
        if (wx < rd.minX || wx > rd.maxX || wy < rd.minY || wy > rd.maxY) continue;
        const proj = projectPointToPolyline(wx, wy, rd.pts);
        if (rd.isStairway || rd.pedestrianOnly) {
          if (proj.dist <= rd.halfWidth + (rd.sidewalkWidth || 0)) {
            f |= FLAG_SIDEWALK;
          }
          continue;
        }
        if (proj.dist <= rd.halfWidth) {
          f |= FLAG_ROAD;
          if (rd.isBridge) f |= FLAG_BRIDGE;
          continue;
        }
        if (rd.isBridge && proj.dist <= rd.halfWidth + rd.sidewalkWidth + 0.08) {
          f |= FLAG_BRIDGE | FLAG_SIDEWALK;
        } else if (rd.sidewalkWidth > 0 && proj.dist <= rd.halfWidth + rd.sidewalkWidth) {
          f |= FLAG_SIDEWALK;
        }
      }

      // Rail
      if (railPts.length > 1) {
        const rp = projectPointToPolyline(wx, wy, railPts);
        if (rp.dist <= 0.16) f |= FLAG_RAIL;
      }

      // Override biome for water / beach
      if ((f & FLAG_WATER) && !(f & FLAG_BRIDGE)) bIdx = 7;
      else if (f & FLAG_BEACH) bIdx = 4;

      mask[idx] = f;
      biomeCode[idx] = bIdx;
    }
  }

  // Solid colliders (pass-through arches like Siegestor do not block driving straight along ludwig_blvd)
  const buildingObbs = (bp.specialBuildings || []).map((b) => b.obb);
  const landmarkObbs = (bp.landmarks || [])
    .filter((l) => !l.isOffshore && !l.isPassThroughArch)
    .map((l) => l.obb);
  const houseObbs = (bp.residentialHouses || []).map((h) => h.obb);
  const rowHouseObbs = (bp.rowHouses || []).map((r) => r.obb);
  const subwayPortalObbs = (bp.subwayPortals || [])
    .filter((p) => Number.isFinite(p?.x) && Number.isFinite(p?.y))
    .map(
      (p) =>
        p.obb ||
        createObb(
          p.x,
          p.y,
          p.colliderW || p.footprintW || 0.54,
          p.colliderD || p.footprintD || 0.48,
          p.yaw || 0,
          { id: `subway_${p.id}`, kind: 'subwayPortal' }
        )
    );
  const allObbs = [
    ...buildingObbs,
    ...landmarkObbs,
    ...houseObbs,
    ...rowHouseObbs,
    ...subwayPortalObbs,
  ];

  const treeCircles = (bp.trees || []).map((t) => ({
    id: t.id,
    x: t.x,
    y: t.y,
    r: t.radius || 0.14,
  }));
  const propCircles = [...(bp.streetFurniture || []), ...(bp.parkFurniture || [])]
    .filter((f) => f.solid)
    .map((f) => ({
      id: f.id,
      x: f.x,
      y: f.y,
      r: f.radius || 0.15,
    }));

  // ---------------------------------------------------------------------------
  // Phase 2.1 & 4.1: Watertight Bridge Parapet, Rail Girder, Guardrail,
  // Shoreline, Bastion & Property Fence Segment Colliders + O(1) 38x24 Spatial Hash Grid
  // ---------------------------------------------------------------------------
  function isRawWaterPolygonPoint(px, py) {
    if (museumsInsel && pointInPolygon(px, py, museumsInsel)) return false;
    if (westSandSpit && pointInPolygon(px, py, westSandSpit)) return false;
    for (let i = 0; i < gravelBanks.length; i++) {
      if (pointInPolygon(px, py, gravelBanks[i])) return false;
    }
    if (wp.isar && pointInPolygon(px, py, wp.isar)) return true;
    if (wp.olympiasee && pointInPolygon(px, py, wp.olympiasee)) return true;
    if (wp.westparkPond && pointInPolygon(px, py, wp.westparkPond)) return true;
    if (Array.isArray(wp.straitAndSea)) {
      for (let i = 0; i < wp.straitAndSea.length; i++) {
        if (pointInPolygon(px, py, wp.straitAndSea[i])) return true;
      }
    }
    if (wp.sea && pointInPolygon(px, py, wp.sea)) return true;
    return false;
  }

  const nonStairNonBridgeRoads = nonBridgeRoads.filter((r) => !r.isStairway && !r.pedestrianOnly);
  const allCorridorRoads = roads.filter((r) => !r.isStairway && !r.pedestrianOnly);

  function isPointClearOfRoadList(px, py, roadList, extraMargin = 0.04) {
    for (let j = 0; j < roadList.length; j++) {
      const other = roadList[j];
      if (px < other.minX || px > other.maxX || py < other.minY || py > other.maxY) continue;
      const proj = projectPointToPolyline(px, py, other.pts);
      const clearW = (other.halfWidth || 0.36) + (other.sidewalkWidth || 0) + extraMargin;
      if (proj.dist < clearW) return false;
    }
    return true;
  }

  function clipSubSegmentOutsideRoadList(ax, ay, bx, by, roadList, extraMargin = 0.04) {
    const okA = isPointClearOfRoadList(ax, ay, roadList, extraMargin);
    const okB = isPointClearOfRoadList(bx, by, roadList, extraMargin);
    const mx = (ax + bx) * 0.5;
    const my = (ay + by) * 0.5;
    const okM = isPointClearOfRoadList(mx, my, roadList, extraMargin);
    if (okA && okB && okM) return { x1: ax, y1: ay, x2: bx, y2: by };
    if (!okA && !okB) return null;

    let lo = 0;
    let hi = 1;
    if (okA && !okB) {
      for (let it = 0; it < 7; it++) {
        const mid = (lo + hi) * 0.5;
        const tx = ax + (bx - ax) * mid;
        const ty = ay + (by - ay) * mid;
        if (isPointClearOfRoadList(tx, ty, roadList, extraMargin)) lo = mid;
        else hi = mid;
      }
      if (lo <= 1e-4) return null;
      const nx2 = ax + (bx - ax) * lo;
      const ny2 = ay + (by - ay) * lo;
      if (!isPointClearOfRoadList((ax + nx2) * 0.5, (ay + ny2) * 0.5, roadList, extraMargin - 1e-4)) {
        return null;
      }
      return { x1: ax, y1: ay, x2: nx2, y2: ny2 };
    }
    if (!okA && okB) {
      for (let it = 0; it < 7; it++) {
        const mid = (lo + hi) * 0.5;
        const tx = ax + (bx - ax) * mid;
        const ty = ay + (by - ay) * mid;
        if (isPointClearOfRoadList(tx, ty, roadList, extraMargin)) hi = mid;
        else lo = mid;
      }
      if (hi >= 1 - 1e-4) return null;
      const nx1 = ax + (bx - ax) * hi;
      const ny1 = ay + (by - ay) * hi;
      if (!isPointClearOfRoadList((nx1 + bx) * 0.5, (ny1 + by) * 0.5, roadList, extraMargin - 1e-4)) {
        return null;
      }
      return { x1: nx1, y1: ny1, x2: bx, y2: by };
    }
    return null;
  }

  const barrierSegments = [];
  let bridgeParapetSegments = 0;
  let railBridgeSegments = 0;
  let guardrailSegments = 0;
  let shorelineSegments = 0;
  let propertyFenceSegments = 0;
  let bastionSegments = 0;
  let stairwayBalustradeSegments = 0;

  function pushBarrierSegment(x1, y1, x2, y2, kind, id) {
    if (Math.hypot(x2 - x1, y2 - y1) < 1e-5) return;
    if (
      Math.max(x1, x2) < -0.5 ||
      Math.min(x1, x2) > width + 0.5 ||
      Math.max(y1, y2) < -0.5 ||
      Math.min(y1, y2) > height + 0.5
    ) {
      return;
    }
    barrierSegments.push({ x1, y1, x2, y2, kind, id });
    if (kind === 'bridge_parapet') bridgeParapetSegments++;
    else if (kind === 'rail_bridge') railBridgeSegments++;
    else if (kind === 'guardrail') guardrailSegments++;
    else if (kind === 'shoreline') shorelineSegments++;
    else if (kind === 'property_fence') propertyFenceSegments++;
    else if (kind === 'bastion') bastionSegments++;
    else if (kind === 'stairway_balustrade') stairwayBalustradeSegments++;
  }

  // A. Bridge Parapet Walls (kind: 'bridge_parapet')
  // Placed cleanly outside bridge sidewalk (+0.045u) and trimmed outside otherRoad.halfWidth + otherRoad.sidewalkWidth + 0.04
  // at all bridgeheads while remaining 100% solid over water and across shoreline quay walls!
  for (let i = 0; i < bridgeRoads.length; i++) {
    const rd = bridgeRoads[i];
    if (rd.pts.length < 2) continue;
    const wallOff = (rd.halfWidth || 0.36) + (rd.sidewalkWidth || 0.18) + 0.045;
    for (const side of [1, -1]) {
      const sideTag = side > 0 ? 'r' : 'l';
      const wallPts = offsetPolyline(rd.pts, rd.normals, side * wallOff);
      for (let k = 0; k < wallPts.length - 1; k++) {
        const pA = wallPts[k];
        const pB = wallPts[k + 1];
        const segLen = Math.hypot(pB.x - pA.x, pB.y - pA.y);
        if (segLen < 1e-6) continue;
        const subCount = Math.max(1, Math.ceil(segLen / 0.08));
        for (let s = 0; s < subCount; s++) {
          const sx1 = pA.x + ((pB.x - pA.x) * s) / subCount;
          const sy1 = pA.y + ((pB.y - pA.y) * s) / subCount;
          const sx2 = pA.x + ((pB.x - pA.x) * (s + 1)) / subCount;
          const sy2 = pA.y + ((pB.y - pA.y) * (s + 1)) / subCount;
          const smx = (sx1 + sx2) * 0.5;
          const smy = (sy1 + sy2) * 0.5;

          if (isRawWaterPolygonPoint(smx, smy)) {
            pushBarrierSegment(
              sx1,
              sy1,
              sx2,
              sy2,
              'bridge_parapet',
              `${rd.id}_parapet_${sideTag}_${k}_${s}`
            );
            continue;
          }

          const clipped = clipSubSegmentOutsideRoadList(
            sx1,
            sy1,
            sx2,
            sy2,
            nonStairNonBridgeRoads,
            0.042
          );
          if (!clipped) continue;
          pushBarrierSegment(
            clipped.x1,
            clipped.y1,
            clipped.x2,
            clipped.y2,
            'bridge_parapet',
            `${rd.id}_parapet_${sideTag}_${k}_${s}`
          );
        }
      }
    }
  }

  // B. Railway Bridge Girders (kind: 'rail_bridge')
  const railSpans = Array.isArray(bp.railBridgeSpan)
    ? bp.railBridgeSpan
    : bp.railBridgeSpan
      ? [bp.railBridgeSpan]
      : [];
  for (let si = 0; si < railSpans.length; si++) {
    const span = railSpans[si];
    const rawPts = span?.points || [];
    if (rawPts.length <= 1) continue;
    const rbPts = rawPts.map((p) => (Array.isArray(p) ? { x: p[0], y: p[1] } : { x: p.x, y: p.y }));
    const rbNorms =
      Array.isArray(span.normals) && span.normals.length === rbPts.length
        ? span.normals
        : computePolylineNormals(rbPts);
    for (const side of [1, -1]) {
      const sideTag = side > 0 ? 'r' : 'l';
      const girderPts = offsetPolyline(rbPts, rbNorms, side * 0.30);
      for (let k = 0; k < girderPts.length - 1; k++) {
        pushBarrierSegment(
          girderPts[k].x,
          girderPts[k].y,
          girderPts[k + 1].x,
          girderPts[k + 1].y,
          'rail_bridge',
          `rail_bridge_${si}_${sideTag}_${k}`
        );
      }
    }
  }

  // C. Trimmed Sand-Road Guardrails (kind: 'guardrail')
  const nonSandNodeIds = new Set();
  const nonSandRoads = [];
  for (let i = 0; i < roads.length; i++) {
    const rd = roads[i];
    if (rd.style !== 'sand_road' && !rd.isStairway && !rd.pedestrianOnly) {
      nonSandRoads.push(rd);
      for (const nid of rd.nodes || []) nonSandNodeIds.add(nid);
    }
  }

  function touchesNonSandJunction(pt, nodeId) {
    if (nodeId && nonSandNodeIds.has(nodeId)) return true;
    for (let i = 0; i < nonSandRoads.length; i++) {
      const other = nonSandRoads[i];
      if (pt.x < other.minX || pt.x > other.maxX || pt.y < other.minY || pt.y > other.maxY) continue;
      const proj = projectPointToPolyline(pt.x, pt.y, other.pts);
      if (proj.dist <= (other.halfWidth || 0.36) + (other.sidewalkWidth || 0.16) + 0.16) {
        return true;
      }
    }
    return false;
  }

  for (let i = 0; i < roads.length; i++) {
    const rd = roads[i];
    if (rd.style !== 'sand_road' || rd.pts.length < 2) continue;
    const totalLen = rd.table.totalLength;
    if (totalLen <= 0.1) continue;

    const rNodes = rd.nodes || [];
    const firstNode = rNodes.length > 0 ? rNodes[0] : null;
    const lastNode = rNodes.length > 0 ? rNodes[rNodes.length - 1] : null;
    const trimStart = touchesNonSandJunction(rd.pts[0], firstNode) ? 0.72 : 0;
    const trimEnd = touchesNonSandJunction(rd.pts[rd.pts.length - 1], lastNode) ? 0.72 : 0;

    const s0 = trimStart;
    const s1 = totalLen - trimEnd;
    if (s1 - s0 <= 0.08) continue;

    const sampleCount = Math.max(2, Math.ceil((s1 - s0) / 0.25));
    const sampledPts = [];
    const sampledNorms = [];
    for (let k = 0; k <= sampleCount; k++) {
      const sp = sampleByArcLength(rd.table, s0 + ((s1 - s0) * k) / sampleCount);
      sampledPts.push({ x: sp.x, y: sp.y });
      sampledNorms.push({ x: sp.nx, y: sp.ny });
    }

    const guardOff = (rd.halfWidth || 0.3) + (rd.sidewalkWidth || 0) + 0.028;
    for (const side of [1, -1]) {
      const sideTag = side > 0 ? 'r' : 'l';
      const railPtsSide = offsetPolyline(sampledPts, sampledNorms, side * guardOff);
      for (let k = 0; k < railPtsSide.length - 1; k++) {
        const clipped = clipSubSegmentOutsideRoadList(
          railPtsSide[k].x,
          railPtsSide[k].y,
          railPtsSide[k + 1].x,
          railPtsSide[k + 1].y,
          nonSandRoads,
          0.04
        );
        if (!clipped) continue;
        pushBarrierSegment(
          clipped.x1,
          clipped.y1,
          clipped.x2,
          clipped.y2,
          'guardrail',
          `${rd.id}_guardrail_${sideTag}_${k}`
        );
      }
    }
  }

  // D. Continuous Waterline / Stone Quay / Lake & Sea Shoreline Segments (kind: 'shoreline')
  // Clips out full bridge.halfWidth + (bridge.sidewalkWidth || 0) + 0.032 across ALL bridges & ALL water polygons!
  function clipSegmentOutsideBridges(ax, ay, bx, by) {
    return clipSubSegmentOutsideRoadList(ax, ay, bx, by, bridgeRoads, 0.032);
  }

  function addPolyEdges(poly, idPrefix, mode = 'default', selfPoly = null) {
    const raw = Array.isArray(poly) ? poly : poly?.points || [];
    if (raw.length < 3) return;
    const pts = raw.map((p) => (Array.isArray(p) ? { x: p[0], y: p[1] } : { x: p.x, y: p.y }));
    const n = pts.length;

    for (let i = 0; i < n; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % n];
      const edgeLen = Math.hypot(b.x - a.x, b.y - a.y);
      if (edgeLen < 1e-6) continue;

      // Subdivide each polygon edge into fine sub-segments <= 0.12 for crisp bridge & throat clipping
      const subCount = Math.max(1, Math.ceil(edgeLen / 0.12));
      for (let s = 0; s < subCount; s++) {
        const x1 = a.x + ((b.x - a.x) * s) / subCount;
        const y1 = a.y + ((b.y - a.y) * s) / subCount;
        const x2 = a.x + ((b.x - a.x) * (s + 1)) / subCount;
        const y2 = a.y + ((b.y - a.y) * (s + 1)) / subCount;
        const mx = (x1 + x2) * 0.5;
        const my = (y1 + y2) * 0.5;

        // 2) For straitAndSea edges: skip inside westSandSpit (+0.04 tolerance on north/south throats)
        if (mode === 'strait' && westSandSpit) {
          if (
            pointInPolygon(mx, my, westSandSpit) ||
            distanceToPolygonEdge(mx, my, westSandSpit) <= 0.04
          ) {
            continue;
          }
        }

        // 3) For westSandSpit edges: skip north/south land throats, keeping wet east & west lagoon flanks
        if (mode === 'spit') {
          if (my <= 15.38 || my >= 17.42) continue;
        }

        // 4) For isar edges: skip inside museumsInsel & route around wet side of isarGravelBanks
        if (mode === 'isar') {
          if (museumsInsel && pointInPolygon(mx, my, museumsInsel)) continue;
          if (gravelBanks.some((g) => pointInPolygon(mx, my, g))) continue;
        }

        if (mode === 'gravel') {
          if (!wp.isar || !pointInPolygon(mx, my, wp.isar)) continue;
          if (gravelBanks.some((g) => g !== selfPoly && pointInPolygon(mx, my, g))) continue;
        }

        // 1) Bridge clear-deck opening across ALL bridges (+0.032u outside bridge outer sidewalk)
        const clipped = clipSegmentOutsideBridges(x1, y1, x2, y2);
        if (!clipped) continue;

        pushBarrierSegment(
          clipped.x1,
          clipped.y1,
          clipped.x2,
          clipped.y2,
          'shoreline',
          `${idPrefix}_${i}_${s}`
        );
      }
    }
  }

  if (wp.isar) addPolyEdges(wp.isar, 'shore_isar', 'isar');
  for (let gi = 0; gi < gravelBanks.length; gi++) {
    addPolyEdges(gravelBanks[gi], `shore_gravel_${gi}`, 'gravel', gravelBanks[gi]);
  }
  if (museumsInsel) addPolyEdges(museumsInsel, 'shore_museumsinsel', 'island');
  if (wp.olympiasee) addPolyEdges(wp.olympiasee, 'shore_olympiasee', 'lake');
  if (wp.westparkPond) addPolyEdges(wp.westparkPond, 'shore_westpark', 'lake');
  if (Array.isArray(wp.straitAndSea)) {
    for (let si = 0; si < wp.straitAndSea.length; si++) {
      addPolyEdges(wp.straitAndSea[si], `shore_sea_${si}`, 'strait');
    }
  }
  if (wp.sea) addPolyEdges(wp.sea, 'shore_sea_main', 'strait');
  if (westSandSpit) addPolyEdges(westSandSpit, 'shore_spit', 'spit');

  // E. Wooden Garden Property Fences (kind: 'property_fence')
  for (let fi = 0; fi < (bp.propertyFences || []).length; fi++) {
    const pf = bp.propertyFences[fi];
    if (pf.kind && pf.kind !== 'picket_fence') continue;
    const fx1 = pf.x1 ?? pf.start?.[0];
    const fy1 = pf.y1 ?? pf.start?.[1];
    const fx2 = pf.x2 ?? pf.end?.[0];
    const fy2 = pf.y2 ?? pf.end?.[1];
    if (
      !Number.isFinite(fx1) ||
      !Number.isFinite(fy1) ||
      !Number.isFinite(fx2) ||
      !Number.isFinite(fy2)
    ) {
      continue;
    }
    const clipped = clipSubSegmentOutsideRoadList(fx1, fy1, fx2, fy2, allCorridorRoads, 0.04);
    if (!clipped) continue;
    pushBarrierSegment(
      clipped.x1,
      clipped.y1,
      clipped.x2,
      clipped.y2,
      'property_fence',
      pf.id || `property_fence_${fi + 1}`
    );
  }

  // F. Heidelberg Natural-Stone Retaining Bastion Walls (kind: 'bastion')
  for (let bi = 0; bi < (bp.heidelbergBastionWalls || []).length; bi++) {
    const bw = bp.heidelbergBastionWalls[bi];
    const rawPts = bw?.points || bw?.controlPoints || [];
    if (rawPts.length < 2) continue;
    const bPts = rawPts.map((p) => (Array.isArray(p) ? { x: p[0], y: p[1] } : { x: p.x, y: p.y }));
    for (let k = 0; k < bPts.length - 1; k++) {
      const clipped = clipSubSegmentOutsideRoadList(
        bPts[k].x,
        bPts[k].y,
        bPts[k + 1].x,
        bPts[k + 1].y,
        allCorridorRoads,
        0.05
      );
      if (!clipped) continue;
      pushBarrierSegment(
        clipped.x1,
        clipped.y1,
        clipped.x2,
        clipped.y2,
        'bastion',
        `${bw.id || `bastion_${bi + 1}`}_${k}`
      );
    }
  }

  // G. 3D Grand Stairway Stone Cheek Balustrades (kind: 'stairway_balustrade')
  for (let si = 0; si < (bp.stairways3D || []).length; si++) {
    const st = bp.stairways3D[si];
    if (!st?.hasBalustrade) continue;
    const rawPts = st.points || st.controlPoints || [];
    if (rawPts.length < 2) continue;
    const sPts = rawPts.map((p) => (Array.isArray(p) ? { x: p[0], y: p[1] } : { x: p.x, y: p.y }));
    const sNorms =
      Array.isArray(st.normals) && st.normals.length === sPts.length
        ? st.normals
        : computePolylineNormals(sPts);
    const balOff = (st.width || 0.40) * 0.5 + 0.095;
    for (const side of [1, -1]) {
      const sideTag = side > 0 ? 'r' : 'l';
      const cheekPts = offsetPolyline(sPts, sNorms, side * balOff);
      for (let k = 0; k < cheekPts.length - 1; k++) {
        const clipped = clipSubSegmentOutsideRoadList(
          cheekPts[k].x,
          cheekPts[k].y,
          cheekPts[k + 1].x,
          cheekPts[k + 1].y,
          allCorridorRoads,
          0.05
        );
        if (!clipped) continue;
        pushBarrierSegment(
          clipped.x1,
          clipped.y1,
          clipped.x2,
          clipped.y2,
          'stairway_balustrade',
          `${st.id || `stair_${si + 1}`}_bal_${sideTag}_${k}`
        );
      }
    }
  }

  // 38 x 24 integer tile bucket spatial hash grid (AABB expanded by 0.45)
  const tileCols = Math.max(1, Math.ceil(width));
  const tileRows = Math.max(1, Math.ceil(height));
  const barrierBuckets = Array.from({ length: tileCols * tileRows }, () => []);
  const BUCKET_EXPAND = 0.45;

  for (let i = 0; i < barrierSegments.length; i++) {
    const seg = barrierSegments[i];
    const minTx = clamp(Math.floor(Math.min(seg.x1, seg.x2) - BUCKET_EXPAND), 0, tileCols - 1);
    const maxTx = clamp(Math.floor(Math.max(seg.x1, seg.x2) + BUCKET_EXPAND), 0, tileCols - 1);
    const minTy = clamp(Math.floor(Math.min(seg.y1, seg.y2) - BUCKET_EXPAND), 0, tileRows - 1);
    const maxTy = clamp(Math.floor(Math.max(seg.y1, seg.y2) + BUCKET_EXPAND), 0, tileRows - 1);
    for (let ty = minTy; ty <= maxTy; ty++) {
      const rowOff = ty * tileCols;
      for (let tx = minTx; tx <= maxTx; tx++) {
        barrierBuckets[rowOff + tx].push(seg);
      }
    }
  }

  function getBarrierBucket(wx, wy) {
    const tx = clamp(Math.floor(wx), 0, tileCols - 1);
    const ty = clamp(Math.floor(wy), 0, tileRows - 1);
    return barrierBuckets[ty * tileCols + tx];
  }

  const barrierStats = Object.freeze({
    bridgeParapetSegments,
    railBridgeSegments,
    shorelineSegments,
    guardrailSegments,
    propertyFenceSegments,
    bastionSegments,
    stairwayBalustradeSegments,
    totalBarrierSegments: barrierSegments.length,
  });

  function getBarrierStats() {
    return barrierStats;
  }

  // Spatial helper
  const cellIndex = (wx, wy) => {
    const c = clamp(Math.floor(wx / cellW), 0, cols - 1);
    const r = clamp(Math.floor(wy / cellH), 0, rows - 1);
    return r * cols + c;
  };

  function getFlags(wx, wy) {
    if (wx < 0 || wy < 0 || wx >= width || wy >= height) return FLAG_WATER;
    return mask[cellIndex(wx, wy)];
  }

  function isOnBridge(wx, wy) {
    return (getFlags(wx, wy) & FLAG_BRIDGE) !== 0;
  }

  function isOnBridgeExact(wx, wy) {
    if (isOnBridge(wx, wy)) return true;
    for (let i = 0; i < bridgeRoads.length; i++) {
      const rd = bridgeRoads[i];
      if (wx < rd.minX || wx > rd.maxX || wy < rd.minY || wy > rd.maxY) continue;
      const p = projectPointToPolyline(wx, wy, rd.pts);
      if (p.dist <= (rd.halfWidth || 0.36) + (rd.sidewalkWidth || 0.18) + 0.06) return true;
    }
    return false;
  }

  function isOnRoad(wx, wy) {
    return (getFlags(wx, wy) & FLAG_ROAD) !== 0;
  }

  function isSidewalk(wx, wy) {
    return (getFlags(wx, wy) & (FLAG_SIDEWALK | FLAG_PLAZA)) !== 0;
  }

  function isWater(wx, wy) {
    const f = getFlags(wx, wy);
    if (f & FLAG_BRIDGE) return false;
    return (f & FLAG_WATER) !== 0;
  }

  function isBeach(wx, wy) {
    return (getFlags(wx, wy) & FLAG_BEACH) !== 0;
  }

  function isPark(wx, wy) {
    return (getFlags(wx, wy) & FLAG_PARK) !== 0;
  }

  function getRegionAt(wx, wy) {
    if (wx < 0 || wy < 0 || wx >= width || wy >= height) return 'munich';
    return REGION_NAMES[regionId[cellIndex(wx, wy)]] || 'munich';
  }

  function getBiomeAt(wx, wy) {
    if (wx < 0 || wy < 0 || wx >= width || wy >= height) return 'water';
    return BIOMES[biomeCode[cellIndex(wx, wy)]] || 'urban';
  }

  function getTileCharCompat(tx, ty) {
    const wx = Math.floor(tx) + 0.5;
    const wy = Math.floor(ty) + 0.5;
    if (wx < 0 || wy < 0 || wx >= width || wy >= height) return '~';
    for (const p of bp.subwayPortals || []) {
      if (Math.floor(p.x) === Math.floor(tx) && Math.floor(p.y) === Math.floor(ty)) return 'U';
    }
    for (const b of bp.specialBuildings || []) {
      if (b.category === 'airport' && b.tileX === Math.floor(tx) && b.tileY === Math.floor(ty)) return 'A';
    }
    const f = getFlags(wx, wy);
    if (f & FLAG_BRIDGE) return '=';
    if (f & FLAG_WATER) return '~';
    if (f & FLAG_ROAD) {
      return wx >= 11 && wx <= 21 && wy >= 3 && wy <= 12 ? 'H' : '#';
    }
    if (f & FLAG_BEACH) return ',';
    return '.';
  }

  // Exact polygon water check (finer than 0.25 grid cell)
  function isWaterExact(wx, wy) {
    // Bridges always override water!
    if (isOnBridgeExact(wx, wy)) return false;
    return isRawWaterPolygonPoint(wx, wy);
  }

  // 5-point hull ring water check (center + cardinal/diagonal offsets at barrierRadius * 0.75 when off-bridge)
  function isHullInWater(wx, wy, barrierRadius) {
    if (isWaterExact(wx, wy)) return true;
    if (!isOnBridgeExact(wx, wy)) {
      const ringR = barrierRadius * 0.75;
      const diagR = ringR * Math.SQRT1_2;
      if (
        isWaterExact(wx + ringR, wy) ||
        isWaterExact(wx - ringR, wy) ||
        isWaterExact(wx, wy + ringR) ||
        isWaterExact(wx, wy - ringR) ||
        isWaterExact(wx + diagR, wy + diagR) ||
        isWaterExact(wx - diagR, wy + diagR) ||
        isWaterExact(wx + diagR, wy - diagR) ||
        isWaterExact(wx - diagR, wy - diagR)
      ) {
        return true;
      }
    }
    return false;
  }

  function isPositionValid(wx, wy, radius = 0.09, opts = {}) {
    const {
      ignoreTrees = false,
      ignoreProps = false,
      allowWater = false,
      margin = 0.22,
    } = opts;

    if (!Number.isFinite(wx) || !Number.isFinite(wy)) return false;
    if (wx < margin || wy < margin || wx > width - margin || wy > height - margin) return false;

    const barrierRadius = getEffectiveBarrierRadius(radius);

    if (!allowWater && isHullInWater(wx, wy, barrierRadius)) return false;

    // Check O(1) cell-bucketed barrier segments (bridge parapets, rail girders, guardrails, shorelines)
    const bRadSq = barrierRadius * barrierRadius;
    const bucket = getBarrierBucket(wx, wy);
    for (let i = 0; i < bucket.length; i++) {
      const seg = bucket[i];
      if (allowWater && seg.kind === 'shoreline') continue;
      const d = pointToSegmentDist2D(wx, wy, seg.x1, seg.y1, seg.x2, seg.y2);
      if (d.distSq < bRadSq) return false;
    }

    // Check building / landmark / house / row-house OBBs (using raw radius so doors & alleys stay nimble)
    for (let i = 0; i < allObbs.length; i++) {
      const res = circleVsObbResolve(wx, wy, radius, allObbs[i]);
      if (res.hit) return false;
    }

    if (!ignoreTrees) {
      for (let i = 0; i < treeCircles.length; i++) {
        const t = treeCircles[i];
        const minR = radius + t.r;
        const dx = wx - t.x;
        const dy = wy - t.y;
        if (dx * dx + dy * dy < minR * minR) return false;
      }
    }

    if (!ignoreProps) {
      for (let i = 0; i < propCircles.length; i++) {
        const p = propCircles[i];
        const minR = radius + p.r;
        const dx = wx - p.x;
        const dy = wy - p.y;
        if (dx * dx + dy * dy < minR * minR) return false;
      }
    }

    return true;
  }

  /**
   * Move from (wx, wy) by (dx, dy) with substepping and iterative OBB/circle/barrier-segment tangential slide.
   * Returns { x, y, hit, hitId, hitKind, normalX, normalY }.
   */
  function resolveMovementWithSlide(wx, wy, dx, dy, radius = 0.09, opts = {}) {
    const {
      ignoreTrees = false,
      ignoreProps = false,
      allowWater = false,
      margin = 0.22,
    } = opts;

    const totalMove = Math.hypot(dx, dy);
    if (totalMove < 1e-8) {
      return { x: wx, y: wy, hit: false, hitId: null, hitKind: null, normalX: 0, normalY: 0 };
    }

    const barrierRadius = getEffectiveBarrierRadius(radius);
    const bRadSq = barrierRadius * barrierRadius;

    const maxStep = Math.min(barrierRadius * 0.55, Math.max(0.05, radius * 0.65));
    const steps = Math.max(1, Math.ceil(totalMove / maxStep));
    const sx = dx / steps;
    const sy = dy / steps;

    let x = wx;
    let y = wy;
    let anyHit = false;
    let hitId = null;
    let hitKind = null;
    let normalX = 0;
    let normalY = 0;

    for (let s = 0; s < steps; s++) {
      let nx = clamp(x + sx, margin, width - margin);
      let ny = clamp(y + sy, margin, height - margin);
      if (nx !== x + sx || ny !== y + sy) {
        anyHit = true;
        hitKind = 'boundary';
      }

      // 3 iterations of depenetration for crisp corner & parapet wall-gliding
      for (let iter = 0; iter < 3; iter++) {
        let moved = false;

        for (let i = 0; i < allObbs.length; i++) {
          const obb = allObbs[i];
          const res = circleVsObbResolve(nx, ny, radius, obb);
          if (res.hit) {
            nx += res.pushX;
            ny += res.pushY;
            anyHit = true;
            hitId = obb.id || null;
            hitKind = obb.kind || 'obb';
            normalX = res.nx;
            normalY = res.ny;
            moved = true;
          }
        }

        if (!ignoreTrees) {
          for (let i = 0; i < treeCircles.length; i++) {
            const t = treeCircles[i];
            const ddx = nx - t.x;
            const ddy = ny - t.y;
            const minR = radius + t.r;
            const dSq = ddx * ddx + ddy * ddy;
            if (dSq < minR * minR) {
              const d = Math.sqrt(dSq) || 1e-4;
              const pen = minR - d;
              const ux = ddx / d;
              const uy = ddy / d;
              nx += ux * pen;
              ny += uy * pen;
              anyHit = true;
              hitId = t.id;
              hitKind = 'tree';
              normalX = ux;
              normalY = uy;
              moved = true;
            }
          }
        }

        if (!ignoreProps) {
          for (let i = 0; i < propCircles.length; i++) {
            const p = propCircles[i];
            const ddx = nx - p.x;
            const ddy = ny - p.y;
            const minR = radius + p.r;
            const dSq = ddx * ddx + ddy * ddy;
            if (dSq < minR * minR) {
              const d = Math.sqrt(dSq) || 1e-4;
              const pen = minR - d;
              const ux = ddx / d;
              const uy = ddy / d;
              nx += ux * pen;
              ny += uy * pen;
              anyHit = true;
              hitId = p.id;
              hitKind = 'prop';
              normalX = ux;
              normalY = uy;
              moved = true;
            }
          }
        }

        // Closest-first capsule-vs-segment barrier resolution (eliminates ghost-vertex snagging on polyline joins)
        for (let sub = 0; sub < 3; sub++) {
          const bucket = getBarrierBucket(nx, ny);
          let bestSeg = null;
          let bestDistSq = bRadSq;
          let bestClosestX = 0;
          let bestClosestY = 0;
          for (let i = 0; i < bucket.length; i++) {
            const seg = bucket[i];
            if (allowWater && seg.kind === 'shoreline') continue;
            const res = pointToSegmentDist2D(nx, ny, seg.x1, seg.y1, seg.x2, seg.y2);
            if (res.distSq < bestDistSq) {
              bestDistSq = res.distSq;
              bestSeg = seg;
              bestClosestX = res.closestX;
              bestClosestY = res.closestY;
            }
          }
          if (!bestSeg) break;

          let ux = 0;
          let uy = 0;
          let pen = 0;
          if (bestDistSq > 1e-10) {
            const d = Math.sqrt(bestDistSq);
            ux = (nx - bestClosestX) / d;
            uy = (ny - bestClosestY) / d;
            pen = barrierRadius - d;
          } else {
            const sdx = bestSeg.x2 - bestSeg.x1;
            const sdy = bestSeg.y2 - bestSeg.y1;
            const sLen = Math.hypot(sdx, sdy) || 1;
            const pnx = -sdy / sLen;
            const pny = sdx / sLen;
            const sideSign = (x - bestClosestX) * pnx + (y - bestClosestY) * pny >= 0 ? 1 : -1;
            ux = pnx * sideSign;
            uy = pny * sideSign;
            pen = barrierRadius;
          }

          nx += ux * pen;
          ny += uy * pen;
          anyHit = true;
          hitId = bestSeg.id;
          hitKind = bestSeg.kind;
          normalX = ux;
          normalY = uy;
          moved = true;
        }

        if (!moved) break;
      }

      // 5-point hull ring water guard with axis-sliding fallback
      if (!allowWater && isHullInWater(nx, ny, barrierRadius)) {
        anyHit = true;
        if (!hitId) hitId = 'water';
        if (!hitKind) hitKind = 'water';
        if (!isHullInWater(nx, y, barrierRadius) && isPositionValid(nx, y, radius, opts)) {
          ny = y;
        } else if (!isHullInWater(x, ny, barrierRadius) && isPositionValid(x, ny, radius, opts)) {
          nx = x;
        } else {
          nx = x;
          ny = y;
        }
      }

      x = clamp(nx, margin, width - margin);
      y = clamp(ny, margin, height - margin);
    }

    return {
      x: Number(x.toFixed(4)),
      y: Number(y.toFixed(4)),
      hit: anyHit,
      hitId,
      hitKind,
      normalX,
      normalY,
    };
  }

  function findNearestWalkable(wx, wy, radius = 0.09, opts = {}) {
    if (isPositionValid(wx, wy, radius, opts)) {
      return { x: wx, y: wy, moved: false, dist: 0 };
    }
    const maxR = 6.5;
    for (let r = 0.16; r <= maxR; r += 0.18) {
      const steps = Math.max(12, Math.round(r * 16));
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const tx = wx + Math.cos(a) * r;
        const ty = wy + Math.sin(a) * r;
        if (isPositionValid(tx, ty, radius, opts)) {
          return {
            x: Number(tx.toFixed(3)),
            y: Number(ty.toFixed(3)),
            moved: true,
            dist: Number(r.toFixed(3)),
          };
        }
      }
    }
    // Ultimate fallback: Sendling door
    const sendling = bp.specialBuildings.find((b) => b.id === 'sendling');
    const fx = sendling ? sendling.doorX : 8.5;
    const fy = sendling ? sendling.doorY : 6.4;
    return { x: fx, y: fy, moved: true, dist: dist2D(wx, wy, fx, fy) };
  }

  function getOverlapReport() {
    const overlaps = [];
    for (let i = 0; i < allObbs.length; i++) {
      for (let j = i + 1; j < allObbs.length; j++) {
        if (obbOverlap(allObbs[i], allObbs[j], 0)) {
          overlaps.push({
            a: allObbs[i].id,
            aKind: allObbs[i].kind,
            b: allObbs[j].id,
            bKind: allObbs[j].kind,
          });
        }
      }
    }
    return {
      overlapCount: overlaps.length,
      totalObbs: allObbs.length,
      overlaps,
    };
  }

  return {
    cols,
    rows,
    cellW,
    cellH,
    mask,
    regionId,
    biomeCode,
    buildingObbs,
    landmarkObbs,
    houseObbs,
    rowHouseObbs,
    subwayPortalObbs,
    allObbs,
    treeCircles,
    propCircles,
    barrierSegments,
    getBarrierStats,
    getFlags,
    isOnRoad,
    isOnBridge,
    isSidewalk,
    isWater,
    isWaterExact,
    isBeach,
    isPark,
    getBiomeAt,
    getRegionAt,
    getTileCharCompat,
    isPositionValid,
    resolveMovementWithSlide,
    findNearestWalkable,
    getOverlapReport,
    containsAnyBuilding: (wx, wy, pad = 0) => allObbs.some((o) => obbContainsPoint(o, wx, wy, pad)),
  };
}

let _defaultField = null;
export function getSpatialField(bp) {
  if (bp && bp !== getWorldBlueprint()) return createSpatialField(bp);
  if (!_defaultField) _defaultField = createSpatialField(getWorldBlueprint());
  return _defaultField;
}
