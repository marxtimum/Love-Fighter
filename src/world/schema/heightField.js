// Project Love Fighter v3.6.0 – Stage-3-Ready Elevation & Surface Normal Field
// Zero circular imports: callers pass blueprint explicitly or call setHeightFieldBlueprint(bp).

import {
  buildArcLengthTable,
  clamp,
  distanceToPolygonEdge,
  pointInPolygon,
  projectPointToPolyline,
  smoothstep,
} from '../spline/splineMath.js';

export const ELEVATION_LAND = 0.0;
export const ELEVATION_SIDEWALK = 0.14;
export const ELEVATION_BRIDGE_CROWN = 0.38;
export const ELEVATION_WATER_BED = -0.55;

let _cachedBlueprint = null;
let _cachedMeta = null;

function buildMeta(bp) {
  if (!bp) return null;
  const tileSize = bp.tileSize3D || 10;

  const bridges = (bp.roadSplines || [])
    .filter((r) => r.isBridge || r.style === 'bridge')
    .map((r) => {
      const table = r._table || buildArcLengthTable(r.controlPoints, { closed: !!r.closed, samplesPerSeg: 14 });
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      const pad = (r.halfWidth || 0.34) + (r.sidewalkWidth || 0.16) + 0.3;
      for (const p of table.points) {
        if (p.x - pad < minX) minX = p.x - pad;
        if (p.x + pad > maxX) maxX = p.x + pad;
        if (p.y - pad < minY) minY = p.y - pad;
        if (p.y + pad > maxY) maxY = p.y + pad;
      }
      return {
        id: r.id,
        table,
        halfWidth: r.halfWidth || 0.34,
        sidewalkWidth: r.sidewalkWidth || 0.16,
        crown: typeof r.bridgeCrown === 'number' ? r.bridgeCrown : ELEVATION_BRIDGE_CROWN,
        minX,
        maxX,
        minY,
        maxY,
      };
    });

  const waterPolys = [];
  if (bp.waterPolygons) {
    if (bp.waterPolygons.isar) waterPolys.push(bp.waterPolygons.isar);
    if (bp.waterPolygons.olympiasee) waterPolys.push(bp.waterPolygons.olympiasee);
    if (bp.waterPolygons.westparkPond) waterPolys.push(bp.waterPolygons.westparkPond);
    if (Array.isArray(bp.waterPolygons.straitAndSea)) {
      for (const poly of bp.waterPolygons.straitAndSea) waterPolys.push(poly);
    }
    if (bp.waterPolygons.sea) waterPolys.push(bp.waterPolygons.sea);
  }

  const islands = [];
  if (bp.waterPolygons?.museumsInsel) islands.push(bp.waterPolygons.museumsInsel);
  if (bp.waterPolygons?.westSandSpit) islands.push(bp.waterPolygons.westSandSpit);
  if (Array.isArray(bp.waterPolygons?.isarGravelBanks)) {
    for (const g of bp.waterPolygons.isarGravelBanks) islands.push(g);
  }

  const roads = (bp.roadSplines || []).map((r) => {
    const table = r._table || buildArcLengthTable(r.controlPoints, { closed: !!r.closed, samplesPerSeg: 12 });
    const pad = (r.halfWidth || 0.34) + (r.sidewalkWidth || 0.16) + 0.1;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of table.points) {
      if (p.x - pad < minX) minX = p.x - pad;
      if (p.x + pad > maxX) maxX = p.x + pad;
      if (p.y - pad < minY) minY = p.y - pad;
      if (p.y + pad > maxY) maxY = p.y + pad;
    }
    return {
      id: r.id,
      style: r.style,
      isBridge: !!(r.isBridge || r.style === 'bridge'),
      table,
      halfWidth: r.halfWidth || 0.34,
      sidewalkWidth: r.sidewalkWidth || 0.16,
      minX,
      maxX,
      minY,
      maxY,
    };
  });

  const plazas = (bp.plazas || []).filter(Boolean);

  return { tileSize, bridges, waterPolys, islands, roads, plazas };
}

/**
 * Register the active world blueprint lazily to avoid circular imports.
 */
export function setHeightFieldBlueprint(bp) {
  _cachedBlueprint = bp || null;
  _cachedMeta = buildMeta(_cachedBlueprint);
}

export function getHeightFieldBlueprint() {
  return _cachedBlueprint;
}

function resolveMeta(blueprint) {
  if (blueprint && blueprint !== _cachedBlueprint) {
    return buildMeta(blueprint);
  }
  if (!_cachedMeta && _cachedBlueprint) {
    _cachedMeta = buildMeta(_cachedBlueprint);
  }
  return _cachedMeta;
}

function isInWaterPolys(wx, wy, meta) {
  if (!meta) return false;
  for (let i = 0; i < meta.islands.length; i++) {
    if (pointInPolygon(wx, wy, meta.islands[i])) return false;
  }
  for (let i = 0; i < meta.waterPolys.length; i++) {
    if (pointInPolygon(wx, wy, meta.waterPolys[i])) return true;
  }
  return false;
}

/**
 * Returns ground elevation in meters at world coordinates (wx, wy).
 *   0.00 m : standard land / road surface
 *  +0.14 m : raised sidewalk / urban plaza
 *  +0.38 m : peak arched crown on bridges crossing Isar / Algarve Strait
 *  -0.55 m : riverbed / sea floor
 */
export function getGroundElevation(wx, wy, blueprint) {
  const meta = resolveMeta(blueprint);
  if (!meta) return ELEVATION_LAND;

  // 1) Check bridge decks first (bridges ride above water & arch smoothly)
  let bestBridgeElev = -Infinity;
  for (let i = 0; i < meta.bridges.length; i++) {
    const b = meta.bridges[i];
    if (wx < b.minX || wx > b.maxX || wy < b.minY || wy > b.maxY) continue;
    const totalHalf = b.halfWidth + b.sidewalkWidth;
    const proj = projectPointToPolyline(wx, wy, b.table.points);
    if (proj.dist <= totalHalf + 0.08) {
      const lenAt =
        b.table.lengths[proj.segIndex] +
        proj.t * ((b.table.lengths[proj.segIndex + 1] ?? b.table.totalLength) - b.table.lengths[proj.segIndex]);
      const frac = b.table.totalLength > 1e-6 ? clamp(lenAt / b.table.totalLength, 0, 1) : 0.5;
      const arch = Math.sin(Math.PI * frac);
      const curbBoost = proj.dist > b.halfWidth ? 0.06 : 0;
      const edgeBlend = 1 - smoothstep(totalHalf - 0.02, totalHalf + 0.08, proj.dist);
      const elev = (b.crown * arch + curbBoost) * edgeBlend;
      if (elev > bestBridgeElev) bestBridgeElev = elev;
    }
  }
  if (bestBridgeElev > -Infinity) return bestBridgeElev;

  // 2) Water bodies (rivers, lakes, Algarve sea)
  if (isInWaterPolys(wx, wy, meta)) {
    let minEdge = Infinity;
    for (let i = 0; i < meta.waterPolys.length; i++) {
      const poly = meta.waterPolys[i];
      if (pointInPolygon(wx, wy, poly)) {
        const d = distanceToPolygonEdge(wx, wy, poly);
        if (d < minEdge) minEdge = d;
      }
    }
    const shoreBlend = smoothstep(0.0, 0.35, minEdge);
    return ELEVATION_WATER_BED * shoreBlend;
  }

  // 3) Named raised stone plazas
  for (let i = 0; i < meta.plazas.length; i++) {
    if (pointInPolygon(wx, wy, meta.plazas[i])) {
      return ELEVATION_SIDEWALK;
    }
  }

  // 4) Roadways (0.0m asphalt) vs raised sidewalks (+0.14m)
  let onAsphalt = false;
  let onSidewalk = false;
  for (let i = 0; i < meta.roads.length; i++) {
    const r = meta.roads[i];
    if (r.isBridge) continue;
    if (wx < r.minX || wx > r.maxX || wy < r.minY || wy > r.maxY) continue;
    const proj = projectPointToPolyline(wx, wy, r.table.points);
    if (proj.dist <= r.halfWidth) {
      onAsphalt = true;
      break;
    }
    if (
      r.style !== 'country' &&
      r.style !== 'promenade' &&
      r.style !== 'sand_road' &&
      proj.dist <= r.halfWidth + r.sidewalkWidth
    ) {
      onSidewalk = true;
    }
  }
  if (onAsphalt) return ELEVATION_LAND;
  if (onSidewalk) return ELEVATION_SIDEWALK;

  return ELEVATION_LAND;
}

/**
 * Compute finite-difference surface normal { x, y, z } in Three.js Y-up coordinates
 * at world position (wx, wy).
 */
export function getSurfaceNormal(wx, wy, blueprint) {
  const meta = resolveMeta(blueprint);
  const tileSize = meta?.tileSize || 10;
  const epsW = 0.08; // world units (0.8 m)
  const hL = getGroundElevation(wx - epsW, wy, blueprint);
  const hR = getGroundElevation(wx + epsW, wy, blueprint);
  const hN = getGroundElevation(wx, wy - epsW, blueprint);
  const hS = getGroundElevation(wx, wy + epsW, blueprint);
  const dx = 2 * epsW * tileSize;
  const nx = -(hR - hL) / dx;
  const nz = -(hS - hN) / dx;
  const ny = 1;
  const len = Math.hypot(nx, ny, nz) || 1;
  return { x: nx / len, y: ny / len, z: nz / len };
}
