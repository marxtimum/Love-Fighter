// Project Love Fighter v3.6.0 – Pre-Baked 152x96 Spatial Field, Colliders & Wall-Slide Physics

import {
  circleVsObbResolve,
  clamp,
  dist2D,
  obbContainsPoint,
  obbOverlap,
  pointInPolygon,
  projectPointToPolyline,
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

  // Precompute road AABBs for fast bake
  const roads = (bp.roadSplines || []).map((r) => {
    const pts = r._table?.points || r.controlPoints.map((p) => ({ x: p[0], y: p[1] }));
    const pad = (r.halfWidth || 0.3) + (r.sidewalkWidth || 0.16) + 0.35;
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
    return { ...r, pts, minX, maxX, minY, maxY };
  });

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

      // Roads, Sidewalks, Bridges
      for (let i = 0; i < roads.length; i++) {
        const rd = roads[i];
        if (wx < rd.minX || wx > rd.maxX || wy < rd.minY || wy > rd.maxY) continue;
        const proj = projectPointToPolyline(wx, wy, rd.pts);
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
  const allObbs = [...buildingObbs, ...landmarkObbs, ...houseObbs, ...rowHouseObbs];

  const treeCircles = (bp.trees || []).map((t) => ({
    id: t.id,
    x: t.x,
    y: t.y,
    r: t.radius || 0.14,
  }));
  const propCircles = (bp.streetFurniture || [])
    .filter((f) => f.solid)
    .map((f) => ({
      id: f.id,
      x: f.x,
      y: f.y,
      r: f.radius || 0.15,
    }));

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
    if (isOnBridge(wx, wy)) return false;
    // Also double-check bridge polyline directly for razor-sharp edge precision
    for (let i = 0; i < roads.length; i++) {
      const rd = roads[i];
      if (!rd.isBridge) continue;
      if (wx < rd.minX || wx > rd.maxX || wy < rd.minY || wy > rd.maxY) continue;
      const p = projectPointToPolyline(wx, wy, rd.pts);
      if (p.dist <= rd.halfWidth + rd.sidewalkWidth + 0.06) return false;
    }
    if (museumsInsel && pointInPolygon(wx, wy, museumsInsel)) return false;
    if (westSandSpit && pointInPolygon(wx, wy, westSandSpit)) return false;
    for (let i = 0; i < gravelBanks.length; i++) {
      if (pointInPolygon(wx, wy, gravelBanks[i])) return false;
    }
    if (wp.isar && pointInPolygon(wx, wy, wp.isar)) return true;
    if (wp.olympiasee && pointInPolygon(wx, wy, wp.olympiasee)) return true;
    if (wp.westparkPond && pointInPolygon(wx, wy, wp.westparkPond)) return true;
    if (Array.isArray(wp.straitAndSea)) {
      for (let i = 0; i < wp.straitAndSea.length; i++) {
        if (pointInPolygon(wx, wy, wp.straitAndSea[i])) return true;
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

    if (!allowWater && isWaterExact(wx, wy)) return false;

    // Check building / landmark / house / row-house OBBs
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
   * Move from (wx, wy) by (dx, dy) with substepping and iterative OBB/circle tangential slide.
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

    const maxStep = Math.max(0.06, radius * 0.65);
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

      // 3 iterations of depenetration for crisp corner wall-gliding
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

        if (!moved) break;
      }

      // Water guard with axis-sliding fallback
      if (!allowWater && isWaterExact(nx, ny)) {
        anyHit = true;
        hitId = 'water';
        hitKind = 'water';
        if (!isWaterExact(nx, y) && isPositionValid(nx, y, radius, opts)) {
          ny = y;
        } else if (!isWaterExact(x, ny) && isPositionValid(x, ny, radius, opts)) {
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
    allObbs,
    treeCircles,
    propCircles,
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
