// Project Love Fighter v3.8.0 – 3D Hill Topography, Elevation & Surface Normal Field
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

// C²-continuous quintic smoothstep: 6t^5 - 15t^4 + 10t^3 (zero 1st & 2nd derivatives at endpoints)
function quinticSmoothstep(edge0, edge1, x) {
  if (edge0 === edge1) return x >= edge1 ? 1 : 0;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export const HILL_ZONES = [
  {
    id: 'schlosshuegel_heidelberg',
    name: 'Schlosshügel Heidelberg',
    cx: 1.62,
    cy: 3.35,
    rx: 1.72,
    ry: 1.32,
    peakMeters: 3.15,
    plateauBounds: [0.48, 3.22, 2.52, 4.18],
    rampFrom: [3.22, 3.35],
    rampTo: [3.76, 3.35],
  },
  {
    id: 'polarlicht_anhoehe',
    name: 'Polarlicht-Anhöhe',
    cx: 2.26,
    cy: 1.34,
    rx: 1.42,
    ry: 0.98,
    peakMeters: 1.85,
    terraceRadius: 0.98,
    rampFrom: [3.02, 1.66],
    rampTo: [3.98, 2.29],
  },
  {
    id: 'olympiaberg',
    name: 'Olympiaberg',
    cx: 8.72,
    cy: 1.04,
    rx: 1.92,
    ry: 0.84,
    peakMeters: 2.05,
  },
  {
    id: 'bayerischer_wald_ostkamm',
    name: 'Bayerischer Wald Ostkamm',
    cx: 35.8,
    cy: 5.2,
    rx: 3.4,
    ry: 4.6,
    peakMeters: 2.75,
    secondaryPeakMeters: 1.85,
  },
  {
    id: 'algarve_duenenruecken',
    name: 'Algarve Dünenrücken',
    cx: 18.75,
    cy: 19.96,
    rx: 12.75,
    ry: 0.34,
    peakMeters: 0.30,
  },
];

export const DEFAULT_MICRO_PLATEAUS = [
  {
    id: 'mp_olympiasee_overlook',
    kind: 'overlook_bay',
    x: 8.95,
    y: 1.72,
    flatRadius: 0.30,
    falloffRadius: 0.72,
    targetElev: 0.14,
  },
  {
    id: 'mp_olympiaberg_shoulder_w',
    kind: 'planter_shoulder',
    x: 8.08,
    y: 1.04,
    flatRadius: 0.24,
    falloffRadius: 0.58,
    targetElev: 2.02,
  },
  {
    id: 'mp_olympiaberg_shoulder_e',
    kind: 'planter_shoulder',
    x: 9.36,
    y: 1.04,
    flatRadius: 0.24,
    falloffRadius: 0.58,
    targetElev: 2.02,
  },
  {
    id: 'mp_olympiaberg_pergola',
    kind: 'pergola',
    x: 8.72,
    y: 1.04,
    flatRadius: 0.38,
    falloffRadius: 0.78,
    targetElev: 2.02,
  },
  {
    id: 'mp_westpark_pergola',
    kind: 'pergola',
    x: 0.85,
    y: 7.05,
    flatRadius: 0.34,
    falloffRadius: 0.68,
    targetElev: 0.0,
  },
  {
    id: 'mp_allianz_pergola',
    kind: 'pergola',
    x: 25.55,
    y: 13.72,
    flatRadius: 0.36,
    falloffRadius: 0.82,
    targetElev: 0.0,
  },
  {
    id: 'mp_schlossgarten_pergola',
    kind: 'pergola',
    x: 1.25,
    y: 0.78,
    flatRadius: 0.36,
    falloffRadius: 0.72,
    targetElev: 1.85,
  },
];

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
      const pad = (r.halfWidth || 0.36) + (r.sidewalkWidth || 0.19) + 0.3;
      for (const p of table.points) {
        if (p.x - pad < minX) minX = p.x - pad;
        if (p.x + pad > maxX) maxX = p.x + pad;
        if (p.y - pad < minY) minY = p.y - pad;
        if (p.y + pad > maxY) maxY = p.y + pad;
      }
      return {
        id: r.id,
        table,
        halfWidth: r.halfWidth || 0.36,
        sidewalkWidth: r.sidewalkWidth || 0.19,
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
    const pad = (r.halfWidth || 0.36) + (r.sidewalkWidth || 0.19) + 0.45;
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
      halfWidth: r.halfWidth ?? 0.36,
      sidewalkWidth: r.sidewalkWidth ?? 0.19,
      minX,
      maxX,
      minY,
      maxY,
    };
  });

  let rail = null;
  if (bp.railSpline) {
    const rTable =
      bp.railSpline._table ||
      (Array.isArray(bp.railSpline.controlPoints)
        ? buildArcLengthTable(bp.railSpline.controlPoints, { closed: false, samplesPerSeg: 14 })
        : null);
    if (rTable && Array.isArray(rTable.points) && rTable.points.length > 1) {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      const pad = 0.85;
      for (const p of rTable.points) {
        if (p.x - pad < minX) minX = p.x - pad;
        if (p.x + pad > maxX) maxX = p.x + pad;
        if (p.y - pad < minY) minY = p.y - pad;
        if (p.y + pad > maxY) maxY = p.y + pad;
      }
      rail = { points: rTable.points, minX, maxX, minY, maxY };
    }
  }

  const plazas = [...(bp.plazas || [])];
  for (const hcp of bp.heidelbergCobblePlazas || []) {
    const p = hcp?.polygon || hcp;
    if (p && !plazas.includes(p)) plazas.push(p);
  }
  const microPlateaus = buildResolvedMicroPlateaus(bp);

  return { tileSize, bridges, waterPolys, islands, roads, rail, plazas: plazas.filter(Boolean), microPlateaus };
}

function normalizeSingleMicroPlateau(mp, idx = 0) {
  const x = Number(mp?.x ?? mp?.cx ?? mp?.wx);
  const y = Number(mp?.y ?? mp?.cy ?? mp?.wy);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  const flatRadius = Math.max(0.05, Number(mp?.flatRadius ?? 0.36));
  const falloffRadius = Math.max(flatRadius + 0.08, Number(mp?.falloffRadius ?? 0.82));
  const targetElev =
    typeof mp?.targetElev === 'number' && Number.isFinite(mp.targetElev)
      ? mp.targetElev
      : evalRawHillZones(x, y);
  return {
    id: mp?.id || `mp_${idx + 1}`,
    kind: mp?.kind || 'pergola',
    x,
    y,
    flatRadius,
    falloffRadius,
    targetElev,
    minX: x - falloffRadius,
    maxX: x + falloffRadius,
    minY: y - falloffRadius,
    maxY: y + falloffRadius,
  };
}

function buildResolvedMicroPlateaus(bp) {
  const rawList =
    Array.isArray(bp?.microPlateaus) && bp.microPlateaus.length > 0
      ? bp.microPlateaus
      : DEFAULT_MICRO_PLATEAUS;
  const out = [];
  for (let i = 0; i < rawList.length; i++) {
    const norm = normalizeSingleMicroPlateau(rawList[i], i);
    if (norm) out.push(norm);
  }
  for (const pf of bp?.parkFurniture || []) {
    const k = String(pf?.kind || pf?.modelKey || '').toLowerCase();
    if (!k.includes('pergola') && !k.includes('gazebo')) continue;
    const px = Number(pf?.x ?? pf?.wx ?? pf?.cx);
    const py = Number(pf?.y ?? pf?.wy ?? pf?.cy);
    if (!Number.isFinite(px) || !Number.isFinite(py)) continue;
    if (out.some((m) => Math.hypot(m.x - px, m.y - py) < 0.16)) continue;
    const norm = normalizeSingleMicroPlateau(
      {
        id: `mp_${pf.id || `pergola_${out.length + 1}`}`,
        kind: 'pergola',
        x: px,
        y: py,
        flatRadius: 0.36,
        falloffRadius: 0.82,
      },
      out.length
    );
    if (norm) out.push(norm);
  }
  const rank = (k) => (k === 'overlook_bay' ? 2 : k === 'pergola' ? 1 : 0);
  out.sort((a, b) => rank(a.kind) - rank(b.kind));
  return out;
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

function evalRawHillZones(wx, wy) {
  let elev = 0.0;

  // 1 & 2) NW Complex: Schlosshügel Heidelberg (+3.15 m dead-level summit & Schlossvorplatz plateau + bastion toe)
  //        and Polarlicht-Anhöhe (+1.85 m dead-level terrace + monotonic stairway corridor)
  if (wx < 4.50 && wy < 5.65) {
    let wSchloss = 0.0;
    if (wy > 1.72 && wy < 5.58) {
      // Dead-level +3.15 m summit plateau covering entire Schloss Heidelberg footprint (x ∈ [0.83, 2.41], y ∈ [2.20, 4.50])
      // AND SCHLOSS_PLAZA (x ∈ [2.32, 3.24], y ∈ [2.68, 4.02])
      const castleWing = 1 - quinticSmoothstep(2.05, 2.52, wx);
      const yMinCore = 2.64 - 0.44 * castleWing;
      const yMaxCore = 4.06 + 0.44 * castleWing;
      const qx = wx < 0.50 ? (0.50 - wx) * 0.68 : wx > 3.22 ? (wx - 3.22) * 1.15 : 0.0;
      const qyRaw =
        wy < yMinCore
          ? (yMinCore - wy) * 1.28
          : wy > yMaxCore
            ? (wy - yMaxCore) * 0.52
            : 0.0;
      const dBox = Math.hypot(qx, qyRaw);
      const theta = Math.atan2(wy - 3.35, wx - 1.62);
      const bluffRipples =
        0.012 *
        Math.sin(4 * theta + 0.55) *
        quinticSmoothstep(0.18, 0.34, dBox) *
        (1 - quinticSmoothstep(0.50, 0.66, dBox));
      const wBluff = 1 - quinticSmoothstep(0.06, 0.78, dBox + bluffRipples);

      // Monotonic east stairway embankment along schloss_auffahrt (x = 3.22 -> 3.92) tapering cleanly before ladenburger_str sidewalk
      let wRamp = 0.0;
      if (wx > 2.65 && wx < 4.02 && wy > 2.55 && wy < 4.15) {
        const dyRamp = Math.abs(wy - 3.35);
        const latMask = 1 - quinticSmoothstep(0.28, 0.64, dyRamp);
        const longMask =
          wx < 3.05
            ? quinticSmoothstep(2.65, 3.05, wx)
            : wx <= 3.22
              ? 1.0
              : 1 - quinticSmoothstep(3.22, 3.92, wx);
        wRamp = longMask * latMask;
      }

      wSchloss = 1 - (1 - wBluff) * (1 - wRamp);
    }

    let hHelmut = 0.0;
    if (wx < 4.45 && wy < 3.05) {
      // v3.10: Dead-level +1.08 m Polarlicht-Anhöhe terrace under helmut_huette + HELMUT_PLAZA
      // Smooth 12.6 m cobblestone driveway ramp from (2.86, 1.58) down to (3.92, 2.26) -> max ~10.5% grade (<= 18%!)
      const rH = Math.hypot((wx - 2.08) * 0.92, (wy - 1.22) * 1.08);
      const wHelmutBluff = 1 - quinticSmoothstep(0.68, 1.16, rH);

      let wPolarRamp = 0.0;
      if (wx > 1.95 && wx < 4.10 && wy > 0.95 && wy < 2.55) {
        const ax = 2.86;
        const ay = 1.58;
        const abx = 3.92 - ax;
        const aby = 2.26 - ay;
        const abLenSq = abx * abx + aby * aby;
        const tP = clamp(((wx - ax) * abx + (wy - ay) * aby) / abLenSq, 0, 1);
        const px = ax + tP * abx;
        const py = ay + tP * aby;
        const dPerp = Math.hypot(wx - px, wy - py);
        const latP = 1 - quinticSmoothstep(0.34, 0.74, dPerp);
        const easeT = 0.75 * (1 - tP) + 0.25 * (1 - quinticSmoothstep(0, 1, tP));
        const longP = (wx < 2.40 ? quinticSmoothstep(1.95, 2.40, wx) : 1.0) * easeT;
        wPolarRamp = longP * latP;
      }

      const wHelmut = Math.max(wHelmutBluff, wPolarRamp);
      hHelmut = 1.08 * wHelmut;
    }

    // C² smooth union preserving dead-level +3.15 m Schlosshügel summit & dead-level +1.08 m Polarlicht terrace
    elev += 3.15 * (1 - (1 - wSchloss) * (1 - hHelmut / 3.15));
  }

  // 3) Olympiaberg (+2.05 m broader gentler organic park hill centered at 8.72, 1.04; dead-level 0.00 m east of x = 10.02 for Olympia Campus)
  if (wx > 6.65 && wx < 10.02 && wy < 1.92) {
    const dxO = wx <= 8.72 ? (wx - 8.72) / 1.92 : (wx - 8.72) / 1.24;
    const dyO = (wy - 1.04) / 0.84;
    const rO = Math.sqrt(dxO * dxO + dyO * dyO + 0.0036);
    elev += 2.05 * (1 - quinticSmoothstep(0.06, 1.02, rO));
  }

  // 4) Bayerischer Wald Ostkamm (+2.75 m near Werner, +1.85 m near Hunding, 0.00 m by x = 31.6)
  if (wx > 31.6 && wy > 0.2 && wy < 9.8) {
    const yNorm = (wy - 5.2) / 4.6;
    const xToe = 31.6 + 1.1 * yNorm * yNorm;
    if (wx > xToe) {
      const ew =
        wx < 35.6
          ? quinticSmoothstep(xToe, 35.6, wx)
          : wx <= 36.15
            ? 1.0
            : 1.0 - 0.16 * quinticSmoothstep(36.15, 38.2, wx);
      let ns = 0.0;
      if (wy < 3.25) {
        ns = 2.75 * quinticSmoothstep(0.2, 3.25, wy);
      } else if (wy < 5.65) {
        ns = 2.75 + (1.55 - 2.75) * quinticSmoothstep(3.25, 5.65, wy);
      } else if (wy < 7.45) {
        ns = 1.55 + (1.85 - 1.55) * quinticSmoothstep(5.65, 7.45, wy);
      } else {
        ns = 1.85 * (1 - quinticSmoothstep(7.45, 9.8, wy));
      }
      elev += ew * ns;
    }
  }

  // 5) Algarve Dünenrücken (gentle +0.30 m sand dune swell along y = 19.50..20.48, x = 5.4..32.0)
  if (wx > 5.4 && wx < 32.0 && wy > 19.50 && wy < 20.48) {
    const xMask = quinticSmoothstep(5.4, 7.2, wx) * (1 - quinticSmoothstep(29.8, 32.0, wx));
    const yMask =
      wy < 19.94 ? quinticSmoothstep(19.50, 19.94, wy) : 1 - quinticSmoothstep(20.00, 20.48, wy);
    elev += 0.30 * xMask * yMask;
  }

  return elev;
}

const RESOLVED_DEFAULT_MICRO_PLATEAUS = buildResolvedMicroPlateaus(null);

function applyMicroPlateaus(rawElev, wx, wy, microPlateaus) {
  let elev = rawElev;
  const list = microPlateaus || RESOLVED_DEFAULT_MICRO_PLATEAUS;
  for (let i = 0; i < list.length; i++) {
    const mp = list[i];
    if (wx < mp.minX || wx > mp.maxX || wy < mp.minY || wy > mp.maxY) continue;
    const r = Math.hypot(wx - mp.x, wy - mp.y);
    if (r >= mp.falloffRadius) continue;
    const mask = r <= mp.flatRadius ? 1.0 : 1.0 - quinticSmoothstep(mp.flatRadius, mp.falloffRadius, r);
    elev = elev + (mp.targetElev - elev) * mask;
  }
  return elev;
}

/**
 * Returns smooth C² quintic-smoothstepped 3D terrain base elevation in meters at (wx, wy).
 * Flat 0.0 m on city streets/intersections, water bodies & shorelines, and the S-Bahn rail corridor.
 */
export function getTerrainBaseElevation(wx, wy, blueprint) {
  const meta = resolveMeta(blueprint);
  const rawElev = applyMicroPlateaus(
    evalRawHillZones(wx, wy),
    wx,
    wy,
    meta?.microPlateaus || RESOLVED_DEFAULT_MICRO_PLATEAUS
  );
  if (rawElev <= 1e-6) return 0.0;

  if (!meta) return rawElev;

  // 1) Inside any water body (excluding islands westSandSpit & museumsInsel): flat 0.0 m
  if (isInWaterPolys(wx, wy, meta)) return 0.0;

  // 2) Smooth shoreline attenuation within 0.55..0.65 world units of any water polygon boundary
  let minWaterEdgeDist = Infinity;
  const wPad = 0.7;
  for (let i = 0; i < meta.waterPolys.length; i++) {
    const poly = meta.waterPolys[i];
    if (
      typeof poly.minX === 'number' &&
      (wx < poly.minX - wPad || wx > poly.maxX + wPad || wy < poly.minY - wPad || wy > poly.maxY + wPad)
    ) {
      continue;
    }
    const d = distanceToPolygonEdge(wx, wy, poly);
    if (d < minWaterEdgeDist) minWaterEdgeDist = d;
  }
  for (let i = 0; i < meta.islands.length; i++) {
    const isl = meta.islands[i];
    if (pointInPolygon(wx, wy, isl)) {
      const d = distanceToPolygonEdge(wx, wy, isl);
      if (d < minWaterEdgeDist) minWaterEdgeDist = d;
    }
  }
  const shoreMask = minWaterEdgeDist < 0.65 ? quinticSmoothstep(0.12, 0.65, minWaterEdgeDist) : 1.0;
  if (shoreMask <= 0) return 0.0;

  // 3) Smooth S-Bahn railway corridor attenuation within 0.65..0.72 world units of railSpline
  let railMask = 1.0;
  if (
    meta.rail &&
    wx >= meta.rail.minX &&
    wx <= meta.rail.maxX &&
    wy >= meta.rail.minY &&
    wy <= meta.rail.maxY
  ) {
    const railDist = projectPointToPolyline(wx, wy, meta.rail.points).dist;
    if (railDist < 0.72) {
      railMask = quinticSmoothstep(0.22, 0.72, railDist);
      if (railMask <= 0) return 0.0;
    }
  }

  // 4) Smooth paved-asphalt road corridor attenuation so roads & sidewalks stay dead-flat at 0.000 m
  //    while cobblestone ramps (schloss_auffahrt, polarlicht_weg) climb smoothly up hillsides.
  let polarCorridorBlend = 0.0;
  if (wx > 2.75 && wx < 4.10 && wy > 1.45 && wy < 2.45) {
    const ax = 2.86;
    const ay = 1.58;
    const abx = 3.92 - ax;
    const aby = 2.26 - ay;
    const tP = clamp(((wx - ax) * abx + (wy - ay) * aby) / (abx * abx + aby * aby), 0, 1);
    const dPerp = Math.hypot(wx - (ax + tP * abx), wy - (ay + tP * aby));
    polarCorridorBlend = 1 - quinticSmoothstep(0.28, 0.56, dPerp);
  }
  let roadMask = 1.0;
  for (let i = 0; i < meta.roads.length; i++) {
    const r = meta.roads[i];
    if (r.isBridge || r.style === 'cobble_street' || r.style === 'country' || r.style === 'sand_road') continue;
    if (wx < r.minX || wx > r.maxX || wy < r.minY || wy > r.maxY) continue;
    const dRoad = projectPointToPolyline(wx, wy, r.table.points).dist;
    const innerFlat = r.halfWidth + r.sidewalkWidth + 0.02;
    const fadeSpan = 0.38 - 0.32 * polarCorridorBlend; // 0.06 u right at ramp toe where rawElev is already ~0
    const outerFade = innerFlat + fadeSpan;
    if (dRoad < outerFade) {
      const m = quinticSmoothstep(innerFlat, outerFade, dRoad);
      if (m < roadMask) roadMask = m;
      if (roadMask <= 0) return 0.0;
    }
  }

  return rawElev * shoreMask * railMask * roadMask;
}

/**
 * Returns terrain mesh elevation in meters at (wx, wy), depressing water bodies
 * smoothly to ELEVATION_WATER_BED (-0.55 m) while keeping islands raised.
 */
export function getTerrainMeshElevation(wx, wy, blueprint) {
  const meta = resolveMeta(blueprint);
  if (meta && isInWaterPolys(wx, wy, meta)) {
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
  return getTerrainBaseElevation(wx, wy, blueprint);
}

/**
 * Returns ground elevation in meters at world coordinates (wx, wy).
 *   baseTerrain          : 3D terrain / road surface (0.00 m on flat city streets, up to +4.40 m on hills)
 *   baseTerrain + 0.14 m : raised sidewalk / urban plaza
 *   +0.38 m              : peak arched crown on bridges crossing Isar / Algarve Strait
 *   -0.55 m              : riverbed / sea floor
 */
export function getGroundElevation(wx, wy, blueprint) {
  const meta = resolveMeta(blueprint);
  if (!meta) return ELEVATION_LAND;

  const baseTerrain = getTerrainBaseElevation(wx, wy, blueprint);

  // 1) Check bridge decks first (coplanar 0.000 m across dry bridgehead throats frac ∈ [0, 0.18] & [0.82, 1.0])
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
      const spanT = clamp((frac - 0.18) / 0.64, 0, 1);
      const arch = Math.pow(Math.sin(Math.PI * spanT), 2);
      const curbBoost = 0;
      const edgeBlend = 1 - smoothstep(totalHalf - 0.02, totalHalf + 0.08, proj.dist);
      const elev = Math.max(0, baseTerrain) + (b.crown * arch + curbBoost) * edgeBlend;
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

  // 3) Roadways (baseTerrain asphalt) vs raised plazas & sidewalks (baseTerrain + 0.14m)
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
  if (onAsphalt) return baseTerrain;

  // 4) Named raised stone plazas
  for (let i = 0; i < meta.plazas.length; i++) {
    if (pointInPolygon(wx, wy, meta.plazas[i])) {
      return baseTerrain + ELEVATION_SIDEWALK;
    }
  }

  if (onSidewalk) return baseTerrain + ELEVATION_SIDEWALK;

  return baseTerrain;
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
