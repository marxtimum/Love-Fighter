// Project Love Fighter v3.8.0 – Single Source of Truth World Blueprint
// Organic spline road network, curved Isar & Algarve crescent beach, West Palm sand spit,
// 2 island roundabouts + SWM cul-de-sac, 3 real road bridges, S-Bahn crossings,
// rebuilt Heidelberg Altstadt & Schlosshügel, enlarged Schloss & Allianz Arena,
// all 41 special buildings, 10 landmarks, residential houses, property fences, entrances & parks.

import {
  buildArcLengthTable,
  clamp,
  createObb,
  createPolygon,
  dist2D,
  evalCubicBezier2D,
  makeSeededRng,
  obbContainsPoint,
  obbCorners,
  obbOverlap,
  offsetPolyline,
  pointInPolygon,
  projectPointToPolyline,
  distanceToPolygonEdge,
  segmentIntersection2D,
  yawFacingPoint,
} from '../spline/splineMath.js';
import {
  DEFAULT_MICRO_PLATEAUS,
  ELEVATION_SIDEWALK,
  getTerrainBaseElevation,
  setHeightFieldBlueprint,
} from './heightField.js';

export const WORLD_UNITS_W = 38;
export const WORLD_UNITS_H = 24;
export const TILE_SIZE_3D = 10;
export const TILE_PX_2D = 140;

export const BLUEPRINT_VERSION = '3.8.0';

// ---------------------------------------------------------------------------
// Helpers to build smooth closed organic polygons & dense 20-point perimeters
// ---------------------------------------------------------------------------
function smoothClosedPoly(ctrlPts, samplesPerSeg = 6) {
  const table = buildArcLengthTable(ctrlPts, { closed: true, samplesPerSeg });
  // Drop duplicate last closing vertex
  const pts = table.points.slice(0, Math.max(3, table.points.length - 1));
  return createPolygon(pts);
}

function makeDenseRectPolygon(minX, maxX, minY, maxY, segsPerSide = 5) {
  const pts = [];
  for (let i = 0; i < segsPerSide; i++) {
    const t = i / segsPerSide;
    pts.push([Number((minX + (maxX - minX) * t).toFixed(4)), Number(minY.toFixed(4))]);
  }
  for (let i = 0; i < segsPerSide; i++) {
    const t = i / segsPerSide;
    pts.push([Number(maxX.toFixed(4)), Number((minY + (maxY - minY) * t).toFixed(4))]);
  }
  for (let i = 0; i < segsPerSide; i++) {
    const t = i / segsPerSide;
    pts.push([Number((maxX - (maxX - minX) * t).toFixed(4)), Number(maxY.toFixed(4))]);
  }
  for (let i = 0; i < segsPerSide; i++) {
    const t = i / segsPerSide;
    pts.push([Number(minX.toFixed(4)), Number((maxY - (maxY - minY) * t).toFixed(4))]);
  }
  return createPolygon(pts);
}

function makeDenseObbPolygon(cx, cy, w, d, yaw = 0, segsPerSide = 5) {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const hw = w * 0.5;
  const hd = d * 0.5;
  const toWorld = (lu, lv) => [
    Number((cx + cos * lu + sin * lv).toFixed(4)),
    Number((cy - sin * lu + cos * lv).toFixed(4)),
  ];
  const corners = [
    toWorld(-hw, -hd),
    toWorld(hw, -hd),
    toWorld(hw, hd),
    toWorld(-hw, hd),
  ];
  const pts = [];
  for (let edge = 0; edge < 4; edge++) {
    const a = corners[edge];
    const b = corners[(edge + 1) % 4];
    for (let i = 0; i < segsPerSide; i++) {
      const t = i / segsPerSide;
      pts.push([
        Number((a[0] + (b[0] - a[0]) * t).toFixed(4)),
        Number((a[1] + (b[1] - a[1]) * t).toFixed(4)),
      ]);
    }
  }
  return createPolygon(pts);
}

function makeRegularPolygon(cx, cy, radius, sides = 12) {
  const pts = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    pts.push([
      Number((cx + Math.cos(a) * radius).toFixed(4)),
      Number((cy + Math.sin(a) * radius).toFixed(4)),
    ]);
  }
  return createPolygon(pts);
}

function projectExactOuterRoadEdge(wx, wy, road, offsetDelta = 0) {
  const targetDist = (road.halfWidth || 0) + (road.sidewalkWidth || 0) + offsetDelta;
  let px = wx;
  let py = wy;
  for (let it = 0; it < 4; it++) {
    const pr = projectPointToPolyline(px, py, road._table.points);
    let edx = px - pr.x;
    let edy = py - pr.y;
    let eLen = Math.hypot(edx, edy);
    if (eLen < 1e-6) {
      const n = road._table.normals?.[pr.segIndex] || { x: 0, y: -1 };
      edx = n.x;
      edy = n.y;
      eLen = Math.hypot(edx, edy) || 1;
    }
    px = pr.x + (edx / eLen) * targetDist;
    py = pr.y + (edy / eLen) * targetDist;
  }
  return [Number(px.toFixed(4)), Number(py.toFixed(4))];
}

// ---------------------------------------------------------------------------
// Water & Coast Polygons (Hole-free smooth curves)
// ---------------------------------------------------------------------------
const ISAR_CTRL = [
  [21.1, -1.0],
  [21.3, 1.8],
  [20.6, 4.9],
  [20.45, 7.6],
  [20.45, 10.4],
  [20.18, 12.95],
  [19.68, 14.5],
  [19.15, 15.8],
  [24.15, 15.8],
  [24.45, 13.1],
  [24.74, 10.5],
  [24.74, 7.7],
  [23.95, 4.9],
  [24.45, 1.8],
  [24.25, -1.0],
];

const OLYMPIASEE_CTRL = [
  [8.38, 2.58],
  [8.78, 2.02],
  [9.85, 1.96],
  [10.85, 2.28],
  [11.05, 3.05],
  [10.3, 3.55],
  [9.2, 3.45],
  [8.50, 3.25],
];

const WESTPARK_POND_CTRL = [
  [1.45, 7.45],
  [1.95, 7.18],
  [2.85, 7.20],
  [3.35, 7.48],
  [3.05, 8.05],
  [2.15, 8.2],
  [1.55, 7.9],
];

// Enlarged Museumsinsel nestled inside the shifted middle Isar channel (cx ≈ 22.58, cy ≈ 9.72)
const MUSEUMS_INSEL_CTRL = [
  [21.38, 8.76],
  [22.58, 8.48],
  [23.76, 8.76],
  [23.86, 9.42],
  [23.66, 10.6],
  [22.63, 11.08],
  [21.56, 10.7],
  [21.28, 9.62],
  [21.32, 9.05],
];

// Smooth natural dry sandy dune spit across the SW lagoon (x ≈ 3.05..5.45, y ≈ 14.80..18.42)
const WEST_SAND_SPIT_CTRL = [
  [3.18, 14.82],
  [4.25, 14.76],
  [5.34, 14.85],
  [5.48, 15.75],
  [5.34, 16.75],
  [5.45, 17.65],
  [5.35, 18.38],
  [4.25, 18.44],
  [3.14, 18.34],
  [3.04, 17.45],
  [3.2, 16.45],
  [3.06, 15.55],
];

const ISAR_GRAVEL_BANKS = [
  createPolygon([
    [20.55, 6.1],
    [21.06, 6.25],
    [20.98, 7.15],
    [20.46, 7.15],
  ]),
  createPolygon([
    [23.75, 2.95],
    [24.3, 3.0],
    [24.35, 4.1],
    [23.8, 4.05],
  ]),
];

// Smooth Algarve Strait + west/east ocean wraps + crescent ocean south of Praia do Barranco
// Northern Algarve shoreline lifted to y ≈ 17.36..17.42 so widened algarve_prom, roundabouts & villas sit cleanly on dry land.
const STRAIT_AND_FLANKS_POLY = createPolygon([
  [-1.0, 15.32],
  [3.0, 15.22],
  [5.5, 15.16],
  [9.5, 15.26],
  [13.5, 15.36],
  [17.5, 15.26],
  [21.5, 15.18],
  [25.5, 15.16],
  [29.5, 15.28],
  [33.5, 15.35],
  [39.0, 15.22],
  [39.0, 25.0],
  [35.65, 25.0],
  [35.7, 20.55],
  [35.68, 19.25],
  [35.48, 18.12],
  [34.75, 17.42],
  [30.5, 17.38],
  [25.5, 17.36],
  [21.0, 17.4],
  [16.5, 17.42],
  [11.5, 17.38],
  [6.5, 17.36],
  [3.05, 17.42],
  [2.28, 18.15],
  [2.12, 19.35],
  [2.05, 20.55],
  [2.1, 25.0],
  [-1.0, 25.0],
]);

// Smooth half-moon crescent south sea shoreline strictly below Praia do Barranco
const SOUTH_SEA_POLY = createPolygon([
  [-1.0, 20.55],
  [2.05, 20.55],
  [4.4, 20.78],
  [7.2, 21.0],
  [10.8, 21.22],
  [14.8, 21.42],
  [18.5, 21.52],
  [22.4, 21.42],
  [26.2, 21.22],
  [29.8, 21.0],
  [32.8, 20.78],
  [35.7, 20.55],
  [39.0, 20.55],
  [39.0, 25.0],
  [-1.0, 25.0],
]);

// Wide golden crescent sandy beach polygon (Praia do Barranco) south of algarve_prom (y = 18.95)
const CRESCENT_BEACH_POLY = smoothClosedPoly(
  [
    [2.35, 19.75],
    [4.25, 19.75],
    [7.5, 19.6],
    [12.0, 19.64],
    [18.5, 19.7],
    [25.0, 19.64],
    [29.8, 19.6],
    [33.8, 19.72],
    [35.35, 19.85],
    [35.35, 20.5],
    [31.5, 20.86],
    [26.2, 21.2],
    [18.5, 21.48],
    [10.8, 21.2],
    [5.8, 20.86],
    [2.3, 20.48],
  ],
  4
);

// Algarve landmass polygon for region classification & coastal sand strips
const ALGARVE_LAND_POLY = smoothClosedPoly(
  [
    [2.28, 18.15],
    [3.25, 17.42],
    [7.5, 17.36],
    [13.5, 17.4],
    [19.5, 17.4],
    [25.5, 17.36],
    [31.0, 17.38],
    [34.75, 17.42],
    [35.48, 18.18],
    [35.62, 20.5],
    [31.2, 20.9],
    [25.8, 21.25],
    [18.5, 21.5],
    [11.0, 21.25],
    [5.6, 20.9],
    [2.15, 20.5],
  ],
  4
);

const WEST_SAND_SPIT_POLY = smoothClosedPoly(WEST_SAND_SPIT_CTRL, 5);

// Offshore sea-arch & rock islets STRICTLY in deep water (wy >= 22.0 or wx <= 2.0 or wx >= 35.8)
const OFFSHORE_ROCKS = [
  { id: 'rock_arch_west', x: 6.2, y: 22.45, rx: 1.05, ry: 0.58, height: 11.5, kind: 'sea_arch' },
  { id: 'rock_stack_w2', x: 3.1, y: 22.55, rx: 0.62, ry: 0.45, height: 7.5, kind: 'stack' },
  { id: 'rock_islet_mid_w', x: 13.7, y: 22.7, rx: 0.85, ry: 0.48, height: 6.2, kind: 'islet' },
  { id: 'rock_islet_mid_e', x: 24.4, y: 22.65, rx: 0.9, ry: 0.52, height: 7.0, kind: 'islet' },
  { id: 'rock_stack_east', x: 32.2, y: 22.35, rx: 0.82, ry: 0.5, height: 9.2, kind: 'stack' },
  { id: 'rock_flank_east', x: 36.8, y: 19.65, rx: 0.68, ry: 0.52, height: 6.8, kind: 'islet' },
  { id: 'rock_flank_west', x: 1.15, y: 19.55, rx: 0.65, ry: 0.5, height: 6.5, kind: 'islet' },
];

export const WATER_POLYGONS = {
  isar: smoothClosedPoly(ISAR_CTRL, 6),
  olympiasee: smoothClosedPoly(OLYMPIASEE_CTRL, 6),
  westparkPond: smoothClosedPoly(WESTPARK_POND_CTRL, 6),
  museumsInsel: smoothClosedPoly(MUSEUMS_INSEL_CTRL, 5),
  westSandSpit: WEST_SAND_SPIT_POLY,
  isarGravelBanks: ISAR_GRAVEL_BANKS,
  straitAndSea: [STRAIT_AND_FLANKS_POLY, SOUTH_SEA_POLY],
  crescentBeach: CRESCENT_BEACH_POLY,
  algarveLand: ALGARVE_LAND_POLY,
  offshoreRocks: OFFSHORE_ROCKS,
};

// ---------------------------------------------------------------------------
// Shared Road Junction Nodes (Guarantees seamless single-component graph)
// ---------------------------------------------------------------------------
export const ROAD_NODES = {
  // NW / Heidelberg / Olympia / Schwabing
  N_HD_SCHLOSS_JCT: [4.25, 3.35],
  N_HD_N: [4.42, 2.58],
  N_BLERIOT_W: [6.00, 4.55],
  N_SCHLOSS_HOF: [2.52, 3.35],
  N_POLARLICHT: [2.72, 1.50],
  N_WEST_N: [4.25, 4.65],
  N_OLYMPIA_S: [9.45, 4.35],
  N_TUM: [12.35, 3.9],
  N_SCHWAB_N: [15.45, 3.85],
  N_SIEGESTOR: [15.45, 5.55],

  // Clean Marienplatz oval (cx = 15.45, cy = 8.55, rx = 1.95, ry = 1.45) + dedicated perpendicular NW junction
  N_MARIEN_N: [15.45, 7.1],
  N_MARIEN_E: [17.4, 8.55],
  N_MARIEN_S: [15.45, 10.0],
  N_MARIEN_W: [13.5, 8.55],
  N_MARIEN_NW: [14.071, 7.525],

  // West Spine, Sendling & Lotus-Bistro dual north-south streets
  N_WEST_605: [4.25, 6.05],
  N_SPUR_SP_W: [2.75, 6.05],
  N_WEST_MID: [4.25, 8.55],
  N_WEST_SH: [4.25, 13.75],

  N_SEND_N_W: [9.45, 6.05],
  N_SEND_N_E: [12.25, 6.18],
  N_MEDIA_MID: [9.45, 8.55],
  N_SEND_MID: [12.25, 8.55],

  // South Harbor (y = 12.95) + SWM mini cul-de-sac
  N_SH_76: [7.6, 12.95],
  N_SH_MEDIA: [9.45, 12.95],
  N_SH_SEND: [12.25, 12.95],
  N_SH_E: [16.4, 12.95],
  N_SWM_CD_W: [18.2, 12.95],
  N_SWM_CD_E: [19.0, 12.95],

  // Brücke 1: Tivoli Bridge
  N_ISAR_NW: [19.6, 5.1],
  N_ISAR_NE: [24.9, 5.1],

  // Brücke 2: Split Ludwigsbrücke across dry Museumsinsel
  N_ISAR_MW: [20.4, 9.42],
  N_MI_W: [21.42, 9.42],
  N_MI_E: [23.72, 9.42],
  N_ISAR_ME: [24.85, 9.42],

  // Straight unbroken East Axis (x = 27.60)
  N_OST_510: [27.6, 5.1],
  N_OST_855: [27.6, 8.55],
  N_OST_942: [27.6, 9.42],
  N_OST_1065: [27.6, 10.65],
  N_OST_1425: [27.6, 14.25],

  // Giesinger Wohnring (SE)
  N_GIESING_E: [34.5, 12.85],

  // Bavarian Forest Loop (NE)
  N_THERME: [29.3, 4.35],
  N_AIRPORT_OST: [32.1, 3.85],
  N_WERNER: [34.35, 4.65],
  N_HUNDING: [33.55, 7.75],

  // Algarve Promenade (y = 18.95) + 2 island roundabouts + Brücke 3
  N_ALG_RB_W_N: [4.25, 18.19],
  N_ALG_RB_W_E: [5.01, 18.95],
  N_BR_SE: [27.6, 18.95],
  N_ALG_RB_E_W: [31.59, 18.95],
  N_ALG_RB_E_E: [33.11, 18.95],
  N_SPUR_AYAHUASCA: [33.62, 18.95],
};

// ---------------------------------------------------------------------------
// Roundabouts, Cul-de-sac Specs & Flared Junctions
// ---------------------------------------------------------------------------
export const ROUNDABOUTS = [
  {
    id: 'west_roundabout',
    name: 'West-Kreisel',
    cx: 4.25,
    cy: 18.95,
    radius: 0.76,
    islandRadius: 0.33,
    halfWidth: 0.32,
    sidewalkWidth: 0.16,
    isSwmCuldesac: false,
  },
  {
    id: 'east_roundabout',
    name: 'Ost-Kreisel',
    cx: 32.35,
    cy: 18.95,
    radius: 0.76,
    islandRadius: 0.33,
    halfWidth: 0.32,
    sidewalkWidth: 0.16,
    isSwmCuldesac: false,
  },
  {
    id: 'swm_culdesac',
    name: 'SWM-Wendehammer',
    cx: 18.6,
    cy: 12.95,
    radius: 0.4,
    islandRadius: 0.16,
    halfWidth: 0.25,
    sidewalkWidth: 0.14,
    isSwmCuldesac: true,
  },
];

export const CUL_DE_SAC_CIRCLES = [
  {
    id: 'wendehammer_spielplatz_west',
    name: 'Wendehammer Spielplatz West',
    cx: 2.75,
    cy: 6.05,
    radius: 0.52,
    roadId: 'spur_spielplatz_w',
    sidewalkWidth: 0.16,
  },
];

export const FLARED_JUNCTIONS = [
  {
    id: 'flare_bav_forest_n_ost_510',
    nodeId: 'N_OST_510',
    roadId: 'bav_forest',
    x: 27.6,
    y: 5.1,
    radius: 0.72,
    isFlaredJunction: true,
  },
  {
    id: 'flare_bav_forest_n_ost_855',
    nodeId: 'N_OST_855',
    roadId: 'bav_forest',
    x: 27.6,
    y: 8.55,
    radius: 0.72,
    isFlaredJunction: true,
  },
];

function makeCircleControlPoints(cx, cy, radius, count = 8) {
  const pts = [];
  for (let i = 0; i < count; i++) {
    const a = -Math.PI * 0.5 + (i / count) * Math.PI * 2;
    pts.push([Number((cx + Math.cos(a) * radius).toFixed(4)), Number((cy + Math.sin(a) * radius).toFixed(4))]);
  }
  return pts;
}

// ---------------------------------------------------------------------------
// Curved & Straight Spline Road Network
// ---------------------------------------------------------------------------
function makeRoad(spec) {
  const table = buildArcLengthTable(spec.controlPoints, {
    closed: !!spec.closed,
    samplesPerSeg: spec.samplesPerSeg || 14,
  });
  return {
    ...spec,
    sidewalkWidth:
      typeof spec.sidewalkWidth === 'number'
        ? spec.sidewalkWidth
        : spec.style === 'country'
          ? 0.0
          : spec.style === 'sand_road'
            ? 0.08
            : spec.style === 'cobble_street'
              ? 0.14
              : spec.style === 'promenade' || spec.style === 'boulevard'
                ? 0.2
                : 0.19,
    lanes: spec.lanes || 2,
    speedLimit:
      spec.speedLimit ||
      (spec.style === 'boulevard'
        ? 55
        : spec.style === 'country'
          ? 60
          : spec.style === 'sand_road' || spec.style === 'cobble_street'
            ? 30
            : 40),
    isBridge: !!(spec.isBridge || spec.style === 'bridge'),
    isStairway: !!spec.isStairway,
    pedestrianOnly: !!(spec.pedestrianOnly || spec.isStairway),
    _table: table,
  };
}

const RAW_ROAD_SPECS = [
  // Algarve Promenade (straight y = 18.95) connecting west_roundabout <-> east_coast_bridge <-> east_roundabout
  {
    id: 'algarve_prom',
    name: 'Algarve-Promenade Praia do Barranco',
    style: 'promenade',
    halfWidth: 0.42,
    sidewalkWidth: 0.2,
    speedLimit: 35,
    nodes: ['N_ALG_RB_W_E', 'N_BR_SE', 'N_ALG_RB_E_W'],
    controlPoints: [
      ROAD_NODES.N_ALG_RB_W_E,
      [10.8, 18.95],
      [15.6, 18.95],
      [21.6, 18.95],
      ROAD_NODES.N_BR_SE,
      [29.6, 18.95],
      ROAD_NODES.N_ALG_RB_E_W,
    ],
  },
  // Roundabout 1: West-Kreisel
  {
    id: 'west_roundabout',
    name: 'West-Kreisel (Algarve)',
    style: 'street',
    isRoundabout: true,
    roundaboutId: 'west_roundabout',
    closed: true,
    halfWidth: 0.32,
    sidewalkWidth: 0.16,
    speedLimit: 25,
    nodes: ['N_ALG_RB_W_N', 'N_ALG_RB_W_E'],
    controlPoints: makeCircleControlPoints(4.25, 18.95, 0.76, 8),
    samplesPerSeg: 10,
  },
  // Roundabout 2: Ost-Kreisel
  {
    id: 'east_roundabout',
    name: 'Ost-Kreisel (Algarve)',
    style: 'street',
    isRoundabout: true,
    roundaboutId: 'east_roundabout',
    closed: true,
    halfWidth: 0.32,
    sidewalkWidth: 0.16,
    speedLimit: 25,
    nodes: ['N_ALG_RB_E_W', 'N_ALG_RB_E_E'],
    controlPoints: makeCircleControlPoints(32.35, 18.95, 0.76, 8),
    samplesPerSeg: 10,
  },
  // SWM Mini Cul-de-sac
  {
    id: 'swm_culdesac',
    name: 'SWM-Wendehammer',
    style: 'street',
    isRoundabout: true,
    isSwmCuldesac: true,
    roundaboutId: 'swm_culdesac',
    closed: true,
    halfWidth: 0.25,
    sidewalkWidth: 0.14,
    speedLimit: 20,
    nodes: ['N_SWM_CD_W', 'N_SWM_CD_E'],
    controlPoints: makeCircleControlPoints(18.6, 12.95, 0.4, 8),
    samplesPerSeg: 10,
  },
  // Natural West Spit Sand Road (NOT a bridge!)
  {
    id: 'west_spit_road',
    name: 'West-Palmen-Dünenweg',
    style: 'sand_road',
    isBridge: false,
    halfWidth: 0.32,
    sidewalkWidth: 0.1,
    speedLimit: 30,
    nodes: ['N_WEST_SH', 'N_ALG_RB_W_N'],
    controlPoints: [
      ROAD_NODES.N_WEST_SH,
      [4.25, 15.25],
      [4.25, 16.75],
      ROAD_NODES.N_ALG_RB_W_N,
    ],
  },
  // Straight unbroken East Axis (x = 27.60)
  {
    id: 'ost_allee',
    name: 'Ost-Allee',
    style: 'boulevard',
    halfWidth: 0.42,
    sidewalkWidth: 0.2,
    speedLimit: 50,
    nodes: ['N_OST_510', 'N_OST_855', 'N_OST_942', 'N_OST_1065', 'N_OST_1425'],
    controlPoints: [
      ROAD_NODES.N_OST_510,
      ROAD_NODES.N_OST_855,
      ROAD_NODES.N_OST_942,
      ROAD_NODES.N_OST_1065,
      [27.6, 11.75],
      [27.6, 12.85],
      ROAD_NODES.N_OST_1425,
    ],
  },
  // Brücke 3: Straight East Coast Strait Bridge (90° T-junction into algarve_prom!)
  {
    id: 'east_coast_bridge',
    name: 'Ost-Brücke (Algarve-Brücke)',
    style: 'bridge',
    isBridge: true,
    bridgeCrown: 0.38,
    halfWidth: 0.36,
    sidewalkWidth: 0.19,
    speedLimit: 55,
    nodes: ['N_OST_1425', 'N_BR_SE'],
    controlPoints: [ROAD_NODES.N_OST_1425, [27.6, 15.85], [27.6, 17.4], ROAD_NODES.N_BR_SE],
  },
  // Brücke 1: Tivoli Bridge (North Isar)
  {
    id: 'tivoli_bridge',
    name: 'Isar-Brücke Nord (Tivoli)',
    style: 'bridge',
    isBridge: true,
    bridgeCrown: 0.36,
    halfWidth: 0.36,
    sidewalkWidth: 0.19,
    speedLimit: 45,
    nodes: ['N_ISAR_NW', 'N_ISAR_NE'],
    controlPoints: [ROAD_NODES.N_ISAR_NW, [22.25, 5.1], ROAD_NODES.N_ISAR_NE],
  },
  {
    id: 'tivoli_west_ave',
    name: 'Tivolistraße West',
    style: 'street',
    halfWidth: 0.36,
    sidewalkWidth: 0.19,
    speedLimit: 45,
    nodes: ['N_SCHWAB_N', 'N_ISAR_NW'],
    controlPoints: [
      ROAD_NODES.N_SCHWAB_N,
      [16.68, 4.18],
      [17.85, 4.86],
      [18.72, 5.10],
      [19.20, 5.10],
      ROAD_NODES.N_ISAR_NW,
    ],
  },
  {
    id: 'tivoli_east_link',
    name: 'Tivolistraße Ost',
    style: 'street',
    halfWidth: 0.36,
    sidewalkWidth: 0.19,
    speedLimit: 45,
    nodes: ['N_ISAR_NE', 'N_OST_510'],
    controlPoints: [ROAD_NODES.N_ISAR_NE, [26.25, 5.1], ROAD_NODES.N_OST_510],
  },
  // Brücke 2: Split Ludwigsbrücke across dry Museumsinsel (clean mainland separation from S-Bahn crossing!)
  {
    id: 'marien_ludwigs_link',
    name: 'Tal & Zweibrückenstraße',
    style: 'street',
    halfWidth: 0.36,
    sidewalkWidth: 0.19,
    speedLimit: 40,
    nodes: ['N_MARIEN_E', 'N_ISAR_MW'],
    controlPoints: [
      ROAD_NODES.N_MARIEN_E,
      [18.02, 9.28],
      [18.52, 9.42],
      [19.55, 9.42],
      ROAD_NODES.N_ISAR_MW,
    ],
  },
  {
    id: 'ludwigs_bridge_west',
    name: 'Ludwigsbrücke West',
    style: 'bridge',
    isBridge: true,
    bridgeCrown: 0.28,
    halfWidth: 0.36,
    sidewalkWidth: 0.19,
    speedLimit: 40,
    nodes: ['N_ISAR_MW', 'N_MI_W'],
    controlPoints: [ROAD_NODES.N_ISAR_MW, [20.91, 9.42], ROAD_NODES.N_MI_W],
  },
  {
    id: 'museumsinsel_ave',
    name: 'Museumsinsel-Allee',
    style: 'street',
    isBridge: false,
    halfWidth: 0.34,
    sidewalkWidth: 0.15,
    speedLimit: 30,
    nodes: ['N_MI_W', 'N_MI_E'],
    controlPoints: [ROAD_NODES.N_MI_W, [22.57, 9.42], ROAD_NODES.N_MI_E],
  },
  {
    id: 'ludwigs_bridge_east',
    name: 'Ludwigsbrücke Ost',
    style: 'bridge',
    isBridge: true,
    bridgeCrown: 0.28,
    halfWidth: 0.36,
    sidewalkWidth: 0.19,
    speedLimit: 40,
    nodes: ['N_MI_E', 'N_ISAR_ME'],
    controlPoints: [ROAD_NODES.N_MI_E, [24.28, 9.42], ROAD_NODES.N_ISAR_ME],
  },
  {
    id: 'ludwigs_ost_link',
    name: 'Rosenheimer Straße West',
    style: 'street',
    halfWidth: 0.36,
    sidewalkWidth: 0.19,
    speedLimit: 40,
    nodes: ['N_ISAR_ME', 'N_OST_942'],
    controlPoints: [ROAD_NODES.N_ISAR_ME, [26.25, 9.42], ROAD_NODES.N_OST_942],
  },
  // Clean Marienplatz oval (centered at 15.45, 8.55; Frauenkirche inside; tagged isTrafficRing: true!)
  {
    id: 'marien_ring',
    name: 'Altstadt- & Marienplatz-Ring',
    style: 'street',
    isTrafficRing: true,
    closed: true,
    halfWidth: 0.36,
    sidewalkWidth: 0.19,
    speedLimit: 35,
    nodes: ['N_MARIEN_N', 'N_MARIEN_E', 'N_MARIEN_S', 'N_MARIEN_W', 'N_MARIEN_NW'],
    controlPoints: [
      ROAD_NODES.N_MARIEN_N,
      [16.829, 7.525],
      ROAD_NODES.N_MARIEN_E,
      [16.829, 9.575],
      ROAD_NODES.N_MARIEN_S,
      [14.071, 9.575],
      ROAD_NODES.N_MARIEN_W,
      ROAD_NODES.N_MARIEN_NW,
    ],
    samplesPerSeg: 12,
  },
  // Straight Ludwigstraße through Siegestor arch
  {
    id: 'ludwig_blvd',
    name: 'Ludwig- & Leopoldstraße',
    style: 'boulevard',
    halfWidth: 0.42,
    sidewalkWidth: 0.2,
    speedLimit: 50,
    nodes: ['N_MARIEN_N', 'N_SIEGESTOR', 'N_SCHWAB_N'],
    controlPoints: [ROAD_NODES.N_MARIEN_N, ROAD_NODES.N_SIEGESTOR, ROAD_NODES.N_SCHWAB_N],
  },
  // Straight Sendling mid-link across y = 8.55 (NO messy V-junction!)
  {
    id: 'sendling_mid_link',
    name: 'Sendlinger Querspange',
    style: 'street',
    halfWidth: 0.36,
    sidewalkWidth: 0.19,
    speedLimit: 40,
    nodes: ['N_WEST_MID', 'N_MEDIA_MID', 'N_SEND_MID', 'N_MARIEN_W'],
    controlPoints: [
      ROAD_NODES.N_WEST_MID,
      [6.85, 8.55],
      ROAD_NODES.N_MEDIA_MID,
      [10.85, 8.55],
      ROAD_NODES.N_SEND_MID,
      ROAD_NODES.N_MARIEN_W,
    ],
  },
  // Left street beside Lotus-Bistro extended north to N_OLYMPIA_S & south across S-Bahn rail tracks to south_harbor!
  {
    id: 'media_west_ns',
    name: 'Westliche Viehhofstraße',
    style: 'street',
    halfWidth: 0.36,
    sidewalkWidth: 0.19,
    speedLimit: 40,
    nodes: ['N_OLYMPIA_S', 'N_SEND_N_W', 'N_MEDIA_MID', 'N_SH_MEDIA'],
    controlPoints: [
      ROAD_NODES.N_OLYMPIA_S,
      ROAD_NODES.N_SEND_N_W,
      [9.45, 7.3],
      ROAD_NODES.N_MEDIA_MID,
      [9.45, 10.2],
      [9.45, 11.7],
      ROAD_NODES.N_SH_MEDIA,
    ],
  },
  // Right street beside Lotus-Bistro extended south across S-Bahn rail tracks to south_harbor!
  {
    id: 'sendling_tor_str',
    name: 'Sendlinger-Tor-Straße',
    style: 'street',
    halfWidth: 0.36,
    sidewalkWidth: 0.19,
    speedLimit: 40,
    nodes: ['N_SEND_N_E', 'N_SEND_MID', 'N_SH_SEND'],
    controlPoints: [
      ROAD_NODES.N_SEND_N_E,
      [12.25, 7.4],
      ROAD_NODES.N_SEND_MID,
      [12.25, 10.2],
      [12.25, 11.7],
      ROAD_NODES.N_SH_SEND,
    ],
  },
  // South Harbor road running straight at y = 12.95 to SWM cul-de-sac
  {
    id: 'south_harbor',
    name: 'Südhafen- & Schlachthofstraße',
    style: 'street',
    halfWidth: 0.36,
    sidewalkWidth: 0.19,
    speedLimit: 45,
    nodes: ['N_WEST_SH', 'N_SH_76', 'N_SH_MEDIA', 'N_SH_SEND', 'N_SH_E', 'N_SWM_CD_W'],
    controlPoints: [
      ROAD_NODES.N_WEST_SH,
      [5.75, 13.15],
      ROAD_NODES.N_SH_76,
      ROAD_NODES.N_SH_MEDIA,
      [10.85, 12.95],
      ROAD_NODES.N_SH_SEND,
      [14.3, 12.95],
      ROAD_NODES.N_SH_E,
      ROAD_NODES.N_SWM_CD_W,
    ],
  },
  // Straight West Spine (x = 4.25) lining up into west_spit_road
  {
    id: 'west_spine',
    name: 'Westpark- & Theresien-Allee',
    style: 'street',
    halfWidth: 0.36,
    sidewalkWidth: 0.19,
    speedLimit: 40,
    nodes: ['N_WEST_N', 'N_WEST_605', 'N_WEST_MID', 'N_WEST_SH'],
    controlPoints: [
      ROAD_NODES.N_WEST_N,
      ROAD_NODES.N_WEST_605,
      ROAD_NODES.N_WEST_MID,
      [4.25, 11.15],
      ROAD_NODES.N_WEST_SH,
    ],
  },
  // Sendling North connecting cleanly at 90° radial outward normal into N_MARIEN_NW (zero acute pinch with ludwig_blvd!)
  {
    id: 'sendling_north',
    name: 'Landsberger Straße',
    style: 'street',
    halfWidth: 0.36,
    sidewalkWidth: 0.19,
    speedLimit: 45,
    nodes: ['N_WEST_605', 'N_SEND_N_W', 'N_SEND_N_E', 'N_MARIEN_NW'],
    controlPoints: [
      ROAD_NODES.N_WEST_605,
      [6.85, 6.08],
      ROAD_NODES.N_SEND_N_W,
      ROAD_NODES.N_SEND_N_E,
      [13.42, 6.65],
      ROAD_NODES.N_MARIEN_NW,
    ],
  },
  // Bleriot- & Olympia-Allee Boulevard continuous from N_WEST_N [4.25, 4.65] -> N_BLERIOT_W [6.00, 4.55] -> N_SCHWAB_N
  // Gives both legs of ladenburger_str clean 90° perpendicular junctions with zero curb offset!
  {
    id: 'olympia_ave',
    name: 'Bleriot- & Olympia-Allee',
    style: 'boulevard',
    halfWidth: 0.42,
    sidewalkWidth: 0.2,
    speedLimit: 50,
    nodes: ['N_WEST_N', 'N_BLERIOT_W', 'N_OLYMPIA_S', 'N_TUM', 'N_SCHWAB_N'],
    controlPoints: [
      ROAD_NODES.N_WEST_N,
      [5.12, 4.60],
      ROAD_NODES.N_BLERIOT_W,
      [7.72, 4.45],
      ROAD_NODES.N_OLYMPIA_S,
      [11.0, 4.1],
      ROAD_NODES.N_TUM,
      [13.9, 3.85],
      ROAD_NODES.N_SCHWAB_N,
    ],
  },
  // Northwest Street: Ladenburger Straße matching west_spine 1:1 (halfWidth 0.36, sidewalkWidth 0.19)
  // with vertical tangents into N_WEST_N [4.25, 4.65] and N_BLERIOT_W [6.00, 4.55] for crisp 90° T-junctions!
  {
    id: 'ladenburger_str',
    name: 'Ladenburger Straße',
    style: 'street',
    halfWidth: 0.36,
    sidewalkWidth: 0.19,
    speedLimit: 35,
    samplesPerSeg: 18,
    nodes: ['N_WEST_N', 'N_HD_SCHLOSS_JCT', 'N_HD_N', 'N_BLERIOT_W'],
    controlPoints: [
      ROAD_NODES.N_WEST_N,
      [4.25, 4.02],
      ROAD_NODES.N_HD_SCHLOSS_JCT,
      ROAD_NODES.N_HD_N,
      [5.18, 2.22],
      [5.78, 2.46],
      [5.98, 3.55],
      ROAD_NODES.N_BLERIOT_W,
    ],
  },
  // Grand Sandstone Staircase up Schlosshügel from Ladenburger Str. west sidewalk across SCHLOSS_PLAZA to Torturm portal [2.52, 3.35]
  {
    id: 'schloss_auffahrt',
    name: 'Schlossberg-Freitreppe',
    style: 'cobble_street',
    isStairway: true,
    pedestrianOnly: true,
    halfWidth: 0.22,
    sidewalkWidth: 0.06,
    speedLimit: 15,
    samplesPerSeg: 18,
    nodes: ['N_HD_SCHLOSS_JCT', 'N_SCHLOSS_HOF'],
    controlPoints: [
      ROAD_NODES.N_HD_SCHLOSS_JCT,
      [3.74, 3.35],
      [3.22, 3.35],
      ROAD_NODES.N_SCHLOSS_HOF,
    ],
  },
  // Car-drivable Cobblestone Driveway (4.4 m clear width, low border curbs) up Polarlicht-Anhöhe into HELMUT_PLAZA
  {
    id: 'polarlicht_weg',
    name: 'Polarlicht-Zufahrt',
    style: 'cobble_street',
    isStairway: false,
    pedestrianOnly: false,
    noAiTraffic: true,
    lanes: 1,
    halfWidth: 0.22,
    sidewalkWidth: 0.045,
    hasSidewalks: true,
    speedLimit: 20,
    samplesPerSeg: 18,
    nodes: ['N_HD_N', 'N_POLARLICHT'],
    controlPoints: [
      ROAD_NODES.N_HD_N,
      [3.98, 2.29],
      [3.50, 1.98],
      [3.00, 1.65],
      ROAD_NODES.N_POLARLICHT,
    ],
  },
  // Bavarian Forest Loop (NE) with smooth flared entries at both N_OST_510 & N_OST_855
  {
    id: 'bav_forest',
    name: 'Bayerwald-Panorama-Landstraße',
    style: 'country',
    halfWidth: 0.33,
    sidewalkWidth: 0.0,
    speedLimit: 60,
    nodes: ['N_OST_510', 'N_THERME', 'N_AIRPORT_OST', 'N_WERNER', 'N_HUNDING', 'N_OST_855'],
    controlPoints: [
      ROAD_NODES.N_OST_510,
      ROAD_NODES.N_THERME,
      [30.7, 4.05],
      ROAD_NODES.N_AIRPORT_OST,
      [33.35, 4.0],
      ROAD_NODES.N_WERNER,
      [34.38, 6.2],
      ROAD_NODES.N_HUNDING,
      [31.1, 8.35],
      [29.15, 8.53],
      ROAD_NODES.N_OST_855,
    ],
  },
  // Giesinger Wohnring (SE)
  {
    id: 'giesinger_ring',
    name: 'Giesinger Wohnring',
    style: 'street',
    halfWidth: 0.36,
    sidewalkWidth: 0.19,
    speedLimit: 35,
    nodes: ['N_OST_1065', 'N_GIESING_E', 'N_OST_1425'],
    controlPoints: [
      ROAD_NODES.N_OST_1065,
      [31.4, 10.8],
      [33.85, 11.45],
      ROAD_NODES.N_GIESING_E,
      [32.85, 14.15],
      [30.1, 14.25],
      ROAD_NODES.N_OST_1425,
    ],
  },
  // Short clean access spurs (spur_oktoberfest, spur_helmut & spur_allianz removed in favor of continuous plazas & streets!)
  {
    id: 'spur_spielplatz_w',
    name: 'Westpark-Spielplatz-Weg',
    style: 'street',
    halfWidth: 0.28,
    sidewalkWidth: 0.16,
    speedLimit: 20,
    nodes: ['N_WEST_605', 'N_SPUR_SP_W'],
    controlPoints: [ROAD_NODES.N_WEST_605, [3.45, 6.05], ROAD_NODES.N_SPUR_SP_W],
  },
  {
    id: 'spur_ayahuasca',
    name: 'Retreat-Zufahrt Barranco',
    style: 'sand_road',
    halfWidth: 0.24,
    sidewalkWidth: 0.08,
    speedLimit: 25,
    nodes: ['N_ALG_RB_E_E', 'N_SPUR_AYAHUASCA'],
    controlPoints: [ROAD_NODES.N_ALG_RB_E_E, ROAD_NODES.N_SPUR_AYAHUASCA],
  },
];

export const ROAD_SPLINES = RAW_ROAD_SPECS.map(makeRoad);
const ROAD_BY_ID = new Map(ROAD_SPLINES.map((r) => [r.id, r]));
const roadById = (id) => ROAD_BY_ID.get(id);

// ---------------------------------------------------------------------------
// Dedicated 100% Building-Free Curved Munich S-Bahn Rail Spline
// Untangled east of Bank & Careteria so it crosses marien_ludwigs_link cleanly on flat mainland asphalt at (19.38, 9.42),
// well west of ludwigs_bridge_west abutment (20.40) and east of Careteria/Bank!
// ---------------------------------------------------------------------------
const RAIL_CTRL_POINTS = [
  [26.55, -0.5],
  [26.4, 2.2],
  [26.15, 3.85],
  [25.35, 6.2],
  [22.65, 7.08],
  [20.22, 7.98],
  [19.38, 9.42],
  [19.08, 10.72],
  [18.45, 11.72],
  [14.55, 11.98],
  [10.85, 12.01],
  [6.4, 12.02],
  [-0.4, 11.92],
];

const RAIL_TABLE = buildArcLengthTable(RAIL_CTRL_POINTS, { closed: false, samplesPerSeg: 14 });

export const RAIL_SPLINE = {
  id: 'sbahn_munich_arc',
  name: 'Münchner S-Bahn-Bogen',
  controlPoints: RAIL_CTRL_POINTS,
  _table: RAIL_TABLE,
};

// Rail bridge span covering the Isar crossing (x = 20.4..24.7, y = 6.2..8.1)
function computeRailBridgeSpan(table) {
  let fromS = Infinity;
  let toS = -Infinity;
  const pts = [];
  for (let i = 0; i < table.points.length; i++) {
    const p = table.points[i];
    const inBox = p.x >= 20.4 && p.x <= 24.65 && p.y >= 6.2 && p.y <= 8.1;
    const inRiver = pointInPolygon(p.x, p.y, WATER_POLYGONS.isar);
    if (inBox || (inRiver && p.y >= 5.5 && p.y <= 8.5)) {
      const s = table.lengths[i];
      if (s < fromS) fromS = s;
      if (s > toS) toS = s;
      pts.push({ x: Number(p.x.toFixed(3)), y: Number(p.y.toFixed(3)) });
    }
  }
  if (!Number.isFinite(fromS)) {
    return { fromS: 0, toS: 0, points: [] };
  }
  return {
    fromS: Number(fromS.toFixed(3)),
    toS: Number(toS.toFixed(3)),
    points: pts,
  };
}

export const RAIL_BRIDGE_SPAN = computeRailBridgeSpan(RAIL_TABLE);

// Auto-compute ALL level/grade crossings between ROAD_SPLINES and RAIL_SPLINE (deduped within 0.65)
function computeRailCrossings(roads, rail) {
  const rPts = rail._table.points;
  const crossings = [];
  for (const road of roads) {
    if (road.isRoundabout || road.isStairway || road.pedestrianOnly) continue;
    const pts = road._table.points;
    for (let i = 0; i < pts.length - 1; i++) {
      const p1 = pts[i];
      const p2 = pts[i + 1];
      for (let j = 0; j < rPts.length - 1; j++) {
        const p3 = rPts[j];
        const p4 = rPts[j + 1];
        const hit = segmentIntersection2D(p1, p2, p3, p4);
        if (!hit) continue;
        if (crossings.some((c) => dist2D(c.x, c.y, hit.x, hit.y) < 0.65)) continue;
        const roadAngle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
        const railAngle = Math.atan2(p4.y - p3.y, p4.x - p3.x);
        crossings.push({
          id: `xing_${road.id}_${crossings.length + 1}`,
          roadId: road.id,
          x: Number(hit.x.toFixed(3)),
          y: Number(hit.y.toFixed(3)),
          roadAngle: Number(roadAngle.toFixed(4)),
          railAngle: Number(railAngle.toFixed(4)),
          roadHalfWidth: road.halfWidth,
          roadSidewalkWidth: road.sidewalkWidth,
        });
      }
    }
  }
  return crossings;
}

export const RAIL_CROSSINGS = computeRailCrossings(ROAD_SPLINES, RAIL_SPLINE);

// S-Bahnhof Viehhof centered neatly between x = 9.45 (media_west_ns) and x = 12.25 (sendling_tor_str)
export const SBAHN_STATION = {
  id: 'viehhof',
  name: 'S-Bahnhof Viehhof',
  x: 10.85,
  y: 12.28,
  length: 1.36,
  width: 1.36,
  depth: 0.26,
  yaw: 0,
};

// ---------------------------------------------------------------------------
// Modul 3.2: [U] Subway Portals in Dedicated Paved Station Bays Off Roadway
// ubahn_portal.glb @ 0.85 scale: footprintW = 0.54u, footprintD = 0.48u (+Z open front entrance)
// Placed at centerDist = hw + sw + 0.285 (+0.45 m clear behind outer sidewalk edge!)
// ---------------------------------------------------------------------------
function buildSubwayPortalAndBay(spec) {
  const road = roadById(spec.roadId);
  const footprintW = 0.54;
  const footprintD = 0.48;
  const swEdge = (road.halfWidth || 0.36) + (road.sidewalkWidth || 0.19);
  const extraBehindSw = footprintD * 0.5 + 0.045; // +0.285u beyond outer sidewalk edge
  const [px, py] = projectExactOuterRoadEdge(spec.targetX, spec.targetY, road, extraBehindSw);
  const proj = projectPointToPolyline(px, py, road._table.points);
  const toRoadLen = Math.hypot(proj.x - px, proj.y - py) || 1;
  const toRoadDx = (proj.x - px) / toRoadLen;
  const toRoadDy = (proj.y - py) / toRoadLen;
  const yaw = Number(Math.atan2(toRoadDx, toRoadDy).toFixed(4));

  // Walkable arrival point cleanly on outer sidewalk / station bay threshold in front of +Z entrance
  const arrivalX = Number((px + toRoadDx * (footprintD * 0.5 + 0.10)).toFixed(4));
  const arrivalY = Number((py + toRoadDy * (footprintD * 0.5 + 0.10)).toFixed(4));

  const obb = createObb(px, py, footprintW, footprintD, yaw, {
    id: `subway_${spec.id}`,
    kind: 'subwayPortal',
  });

  // 0.68u wide paved Haltestellen-Bucht bridging from swEdge - 0.02u (tucked 0.20 m under outer sidewalk curb)
  // all the way back under the entire [U] portal base (swEdge + 0.545u)
  const bayFrontDist = swEdge - 0.02;
  const bayBackDist = swEdge + footprintD + 0.065;
  const bayDepth = Number((bayBackDist - bayFrontDist).toFixed(4));
  const bayCenterDist = (bayFrontDist + bayBackDist) * 0.5;
  const bayCx = Number((proj.x - toRoadDx * bayCenterDist).toFixed(4));
  const bayCy = Number((proj.y - toRoadDy * bayCenterDist).toFixed(4));
  const bayPoly = makeDenseObbPolygon(bayCx, bayCy, 0.68, bayDepth, yaw, 5);
  bayPoly.surface = 'subway_bay';

  const portal = {
    id: spec.id,
    name: spec.name,
    shortLabel: spec.shortLabel,
    roadId: spec.roadId,
    x: Number(px.toFixed(4)),
    y: Number(py.toFixed(4)),
    wx: Number(px.toFixed(4)),
    wy: Number(py.toFixed(4)),
    yaw,
    scale: 0.85,
    footprintW,
    footprintD,
    colliderW: footprintW,
    colliderD: footprintD,
    arrivalX,
    arrivalY,
    tileX: spec.tileX,
    tileY: spec.tileY,
    bayId: `subway_bay_${spec.id}`,
    obb,
  };

  const bay = {
    id: `subway_bay_${spec.id}`,
    portalId: spec.id,
    roadId: spec.roadId,
    name: `${spec.name} Haltestellen-Bucht`,
    surface: 'subway_bay',
    cx: bayCx,
    cy: bayCy,
    x: bayCx,
    y: bayCy,
    w: 0.68,
    d: 0.40,
    fullDepth: bayDepth,
    width: 0.68,
    depth: bayDepth,
    yaw,
    obb: createObb(bayCx, bayCy, 0.68, bayDepth, yaw, { id: `subway_bay_${spec.id}`, kind: 'subwayBay' }),
    polygon: bayPoly,
    points: bayPoly.points,
  };

  return { portal, bay };
}

const BUILT_SUBWAYS = [
  buildSubwayPortalAndBay({
    id: 'westpark',
    name: 'U-Bahn Westpark',
    shortLabel: 'U Westpark',
    roadId: 'sendling_north',
    targetX: 6.35,
    targetY: 6.90,
    tileX: 6,
    tileY: 6,
  }),
  buildSubwayPortalAndBay({
    id: 'sendlinger_tor',
    name: 'U-Bahn Sendlinger Tor',
    shortLabel: 'U Sendlinger Tor',
    roadId: 'marien_ring',
    targetX: 14.92,
    targetY: 10.78,
    tileX: 14,
    tileY: 10,
  }),
];

export const SUBWAY_PORTALS = BUILT_SUBWAYS.map((s) => s.portal);
export const SUBWAY_BAYS = BUILT_SUBWAYS.map((s) => s.bay);

// Docks & Piers (defined early so park paths & shoreline exclusions align with exact landward thresholds)
export const PIERS = [
  { id: 'pier_olympiasee', name: 'Olympiasee-Steg', x: 9.32, y: 2.13, length: 0.78, width: 0.26, yaw: 0, thresholdX: 9.32, thresholdY: 1.74 },
  { id: 'pier_westpark', name: 'Westpark-Holzsteg', x: 3.04, y: 7.45, length: 0.62, width: 0.24, yaw: -Math.PI / 2, thresholdX: 3.35, thresholdY: 7.45 },
  { id: 'pier_barranco_west', name: 'Algarve-Steg West', x: 10.2, y: 21.1, length: 1.4, width: 0.36, yaw: Math.PI, thresholdX: 10.2, thresholdY: 20.4 },
  { id: 'pier_barranco_east', name: 'Algarve-Steg Ost', x: 25.4, y: 21.1, length: 1.4, width: 0.36, yaw: Math.PI, thresholdX: 25.4, thresholdY: 20.4 },
];

// ---------------------------------------------------------------------------
// Parks, Plazas, Campus Forecourts, 3D Stairways, Bastions & Pokémon Habitats
// ---------------------------------------------------------------------------
export const PARK_ZONES = [
  {
    id: 'olympiapark',
    name: 'Olympiapark',
    biome: 'urban_park',
    region: 'munich',
    polygon: smoothClosedPoly([
      [7.1, 0.4],
      [13.4, 0.45],
      [13.4, 3.2],
      [10.2, 3.9],
      [7.2, 3.8],
    ]),
  },
  {
    id: 'isarauen_west',
    name: 'Isarauen West',
    biome: 'river',
    region: 'munich',
    polygon: smoothClosedPoly([
      [18.4, 5.7],
      [20.2, 5.8],
      [19.7, 13.8],
      [17.8, 13.6],
    ]),
  },
  {
    id: 'isarauen_east',
    name: 'Isarauen Ost',
    biome: 'river',
    region: 'munich',
    polygon: smoothClosedPoly([
      [24.4, 1.0],
      [26.4, 1.1],
      [26.2, 7.6],
      [24.6, 7.5],
    ]),
  },
  {
    id: 'westpark',
    name: 'Westpark',
    biome: 'urban_park',
    region: 'munich',
    polygon: smoothClosedPoly([
      [0.45, 5.8],
      [4.1, 5.9],
      [4.15, 8.95],
      [0.5, 8.95],
    ]),
  },
  {
    id: 'theresienwiese',
    name: 'Theresienwiese',
    biome: 'meadow',
    region: 'munich',
    polygon: smoothClosedPoly([
      [1.2, 9.2],
      [4.2, 9.2],
      [4.2, 12.1],
      [1.1, 12.1],
    ]),
  },
  {
    id: 'heidelberg_garden',
    name: 'Schlossgarten Heidelberg',
    biome: 'forest',
    region: 'heidelberg',
    polygon: smoothClosedPoly([
      [0.4, 0.4],
      [6.4, 0.45],
      [6.2, 4.3],
      [0.4, 4.9],
    ]),
  },
  {
    id: 'allianz_stadionpark',
    name: 'Allianz-Stadionpark',
    biome: 'urban_park',
    region: 'munich',
    polygon: smoothClosedPoly([
      [24.65, 10.15],
      [26.92, 10.15],
      [26.92, 14.75],
      [24.45, 14.75],
    ]),
  },
  {
    id: 'bavarian_forest_north',
    name: 'Bayerischer Wald Nord',
    biome: 'forest',
    region: 'deggendorf_wald',
    polygon: smoothClosedPoly([
      [27.2, 0.3],
      [37.4, 0.3],
      [37.4, 4.5],
      [27.0, 4.2],
    ]),
  },
  {
    id: 'bavarian_forest_east',
    name: 'Bayerischer Wald Ost',
    biome: 'forest',
    region: 'deggendorf_wald',
    polygon: smoothClosedPoly([
      [31.5, 4.8],
      [37.5, 4.8],
      [37.5, 11.4],
      [31.2, 11.1],
    ]),
  },
  {
    id: 'barranco_dunes',
    name: 'Dünen von Praia do Barranco',
    biome: 'beach',
    region: 'algarve',
    polygon: smoothClosedPoly([
      [2.6, 18.2],
      [10.0, 18.15],
      [10.2, 19.3],
      [2.5, 19.3],
    ]),
  },
  {
    id: 'bleriot_courtyard',
    name: 'Bleriot-Gartenhof',
    biome: 'urban_park',
    region: 'munich',
    polygon: smoothClosedPoly([
      [6.45, 3.3],
      [8.05, 3.35],
      [8.05, 4.8],
      [6.45, 4.8],
    ]),
  },
  {
    id: 'sendling_garden',
    name: 'Sendlinger Nachbarschaftsgarten',
    biome: 'meadow',
    region: 'munich',
    polygon: smoothClosedPoly([
      [7.1, 6.2],
      [9.1, 6.2],
      [9.1, 8.2],
      [7.1, 8.2],
    ]),
  },
];

// Structured pergola plateau definitions shared across 3D terrain/pads & 2D map
export const PARK_PERGOLA_PLATEAUS = [
  {
    id: 'pergola_olympiapark',
    parkId: 'olympiapark',
    name: 'Olympiaberg-Pergola',
    cx: 8.72,
    cy: 1.04,
    x: 8.72,
    y: 1.04,
    radius: 0.34,
  },
  {
    id: 'pergola_westpark',
    parkId: 'westpark',
    name: 'Westpark-Pergola',
    cx: 0.85,
    cy: 7.05,
    x: 0.85,
    y: 7.05,
    radius: 0.32,
  },
  {
    id: 'pergola_allianz',
    parkId: 'allianz_stadionpark',
    name: 'Allianz-Park-Pergola',
    cx: 25.55,
    cy: 13.72,
    x: 25.55,
    y: 13.72,
    radius: 0.32,
  },
];

// ---------------------------------------------------------------------------
// Modul 2.3, 4.1 & 5.2: Cohesive Architectural Plazas (strictly off water & off asphalt carriageways!)
// ---------------------------------------------------------------------------

// 1) Marienplatz Altstadt Oval Plaza hugging marien_ring's inner sidewalk edge 360° (strictly off carriageway!)
function buildMarienplatzOvalPlaza() {
  const mr = roadById('marien_ring');
  const inOff = mr.halfWidth + mr.sidewalkWidth - 0.02;
  const candPos = offsetPolyline(mr._table.points, mr._table.normals, inOff);
  const candNeg = offsetPolyline(mr._table.points, mr._table.normals, -inOff);
  const dPos = dist2D(candPos[0].x, candPos[0].y, 15.45, 8.55);
  const dNeg = dist2D(candNeg[0].x, candNeg[0].y, 15.45, 8.55);
  const inner = (dPos < dNeg ? candPos : candNeg).slice(0, -1);
  const step = Math.max(1, Math.floor(inner.length / 28));
  const pts = [];
  for (let i = 0; i < inner.length; i += step) {
    pts.push([Number(inner[i].x.toFixed(4)), Number(inner[i].y.toFixed(4))]);
  }
  return createPolygon(pts);
}
const MARIENPLATZ_PLAZA_POLY = buildMarienplatzOvalPlaza();

// 2) Siegestor West Forecourt (strictly outside ludwig_blvd asphalt carriageway x = 15.03..15.87!)
const SIEGESTOR_WEST_PLAZA_POLY = makeDenseRectPolygon(14.52, 14.85, 5.12, 6.02, 5);

// 3) Ganswoanders (cafe_schwabing) & Siegestor East Terrace:
//    - West edge sits cleanly outside ludwig_blvd east curb (16.10) and notches at 16.23 around Siegestor's east pillar (y = 5.20..5.90)
//    - North edge follows curved tivoli_west_ave south outer sidewalk flush (zero green grass triangle!)
function buildGanswoandersTerracePoly() {
  const tiv = roadById('tivoli_west_ave');
  const northPts = [];
  const xStart = 16.10;
  const xEnd = 17.78;
  for (let i = 0; i <= 10; i++) {
    const x = xStart + ((xEnd - xStart) * i) / 10;
    const [px, py] = projectExactOuterRoadEdge(x, 5.15, tiv, -0.012);
    northPts.push([Number(Math.max(xStart, px).toFixed(4)), Number(py.toFixed(4))]);
  }
  return createPolygon([
    ...northPts,
    [17.78, 5.65],
    [17.78, 6.48],
    [16.95, 6.48],
    [16.10, 6.48],
    [16.10, 5.92],
    [16.23, 5.88],
    [16.23, 5.22],
    [16.10, 5.18],
  ]);
}
const CAFE_SCHWABING_TERRACE_POLY = buildGanswoandersTerracePoly();
CAFE_SCHWABING_TERRACE_POLY.surface = 'cafe_terrace';

export const CAFE_SCHWABING_TERRACE = {
  id: 'cafe_schwabing_terrace',
  name: 'Ganswoanders Hexenhaus-Terrasse',
  surface: 'cafe_terrace',
  minX: 16.10,
  maxX: 17.78,
  minY: 4.62,
  maxY: 6.48,
  cx: 17.02,
  cy: 5.72,
  width: 1.68,
  depth: 1.86,
  curbX: 16.23,
  polygon: CAFE_SCHWABING_TERRACE_POLY,
  points: CAFE_SCHWABING_TERRACE_POLY.points,
};

// 4) Oktoberfest Theresienwiese Festplatz flush with west_spine west outer sidewalk (3.70, strictly off 3.89 asphalt!)
const OKTOBERFEST_PLAZA_POLY = makeDenseRectPolygon(1.42, 3.72, 9.25, 11.05, 5);

export const OKTOBERFEST_PLAZA = {
  id: 'oktoberfest_plaza',
  name: 'Theresienwiese Festplatz',
  minX: 1.42,
  maxX: 3.72,
  minY: 9.25,
  maxY: 11.05,
  cx: 2.57,
  cy: 10.15,
  width: 2.30,
  depth: 1.80,
  archX: 3.56,
  archY: 10.15,
  curbX: 3.70,
  polygon: OKTOBERFEST_PLAZA_POLY,
  points: OKTOBERFEST_PLAZA_POLY.points,
};

// 5) Heidelberg Schlosshof-Vorplatz (+3.15 m summit) + Enlarged IKEA-Filiale Forecourt (+1.85 m) + Altstadt Cobble Forecourt (0.00 m)
const SCHLOSS_PLAZA_POLY = makeDenseRectPolygon(2.32, 3.24, 2.68, 4.02, 5);
SCHLOSS_PLAZA_POLY.surface = 'heidelberg_cobble';

export const SCHLOSS_PLAZA = {
  id: 'schloss_plaza',
  name: 'Heidelberger Schlosshof-Vorplatz',
  surface: 'heidelberg_cobble',
  minX: 2.32,
  maxX: 3.24,
  minY: 2.68,
  maxY: 4.02,
  cx: 2.78,
  cy: 3.35,
  width: 0.92,
  depth: 1.34,
  polygon: SCHLOSS_PLAZA_POLY,
  points: SCHLOSS_PLAZA_POLY.points,
};

const HELMUT_PLAZA_POLY = createPolygon([
  [1.22, 0.58],
  [2.86, 0.58],
  [3.20, 1.28],
  [3.22, 1.70],
  [3.04, 1.98],
  [1.32, 1.96],
  [1.18, 1.28],
]);
HELMUT_PLAZA_POLY.surface = 'heidelberg_cobble';

export const HELMUT_PLAZA = {
  id: 'helmut_plaza',
  name: 'IKEA-Filiale Vorplatz',
  surface: 'heidelberg_cobble',
  minX: 1.18,
  maxX: 3.22,
  minY: 0.58,
  maxY: 1.98,
  cx: 2.22,
  cy: 1.32,
  width: 2.04,
  depth: 1.40,
  polygon: HELMUT_PLAZA_POLY,
  points: HELMUT_PLAZA_POLY.points,
};

function buildHeidelbergAltstadtPlazaPoly() {
  const lad = roadById('ladenburger_str');
  const southEdge = [];
  for (let i = 0; i <= 8; i++) {
    const x = 4.22 + ((5.74 - 4.22) * i) / 8;
    southEdge.push(projectExactOuterRoadEdge(x, 1.75, lad, -0.015));
  }
  return createPolygon([
    [4.04, 1.18],
    [4.95, 1.14],
    [5.86, 1.14],
    [5.86, 1.66],
    ...southEdge.reverse(),
    [4.04, 1.76],
  ]);
}
const HEIDELBERG_ALTSTADT_PLAZA_POLY = buildHeidelbergAltstadtPlazaPoly();
HEIDELBERG_ALTSTADT_PLAZA_POLY.surface = 'heidelberg_cobble';

export const HEIDELBERG_ALTSTADT_PLAZA = {
  id: 'heidelberg_altstadt_plaza',
  name: 'Altstadt-Pflasterhof Ladenburger Straße',
  surface: 'heidelberg_cobble',
  cx: 4.95,
  cy: 1.52,
  polygon: HEIDELBERG_ALTSTADT_PLAZA_POLY,
  points: HEIDELBERG_ALTSTADT_PLAZA_POLY.points,
};

export const HEIDELBERG_COBBLE_PLAZAS = [
  SCHLOSS_PLAZA,
  HELMUT_PLAZA,
  HEIDELBERG_ALTSTADT_PLAZA,
];

// 6) Allianz Arena Esplanade — sculpted softly rounded contour flush with ost_allee west outer sidewalk (27.05) & clear of crosswalk corner
const ALLIANZ_ESPLANADE_POLY = smoothClosedPoly(
  [
    [26.18, 10.62],
    [26.68, 10.60],
    [27.00, 10.90],
    [27.02, 11.75],
    [27.00, 12.64],
    [26.86, 13.06],
    [26.58, 13.10],
    [26.18, 12.92],
  ],
  4
);

export const ALLIANZ_ESPLANADE = {
  id: 'allianz_esplanade',
  name: 'Allianz-Arena-Esplanade',
  minX: 26.18,
  maxX: 27.02,
  minY: 10.60,
  maxY: 13.10,
  cx: 26.62,
  cy: 11.84,
  width: 0.84,
  depth: 2.50,
  curbX: 27.00,
  polygon: ALLIANZ_ESPLANADE_POLY,
  points: ALLIANZ_ESPLANADE_POLY.points,
};

// 7) Modul 2.3: Cohesive Olympia Campus Plaza (Olympiaturm + BMW-Vierzylinder, dead-level 0.00 m) & Zeltdach Grass Exclusion
const OLYMPIA_CAMPUS_PLAZA_POLY = smoothClosedPoly(
  [
    [10.22, 0.56],
    [11.62, 0.54],
    [13.06, 0.56],
    [13.24, 0.82],
    [13.24, 1.44],
    [13.04, 1.68],
    [11.65, 1.70],
    [10.24, 1.68],
    [10.06, 1.42],
    [10.06, 0.82],
  ],
  4
);

export const OLYMPIA_CAMPUS_PLAZA = {
  id: 'olympia_campus_plaza',
  name: 'Olympia- & BMW-Campus-Esplanade',
  buildingIds: ['olympiaturm', 'bmw_tower'],
  minX: 10.06,
  maxX: 13.24,
  minY: 0.54,
  maxY: 1.70,
  cx: 11.65,
  cy: 1.12,
  width: 3.18,
  depth: 1.16,
  polygon: OLYMPIA_CAMPUS_PLAZA_POLY,
  points: OLYMPIA_CAMPUS_PLAZA_POLY.points,
};

export const OLYMPIA_TENT_EXCLUSION_POLY = makeRegularPolygon(10.65, 1.05, 0.72, 12);

// 8) Modul 5.2: Museumsinsel Courtyard Plaza (Deutsches Museum) flush with museumsinsel_ave south sidewalk (y = 9.91)
const MUSEUMS_INSEL_PLAZA_POLY = createPolygon([
  [21.74, 9.89],
  [22.58, 9.89],
  [23.42, 9.89],
  [23.48, 10.28],
  [23.36, 10.66],
  [22.58, 10.82],
  [21.80, 10.66],
  [21.68, 10.28],
]);

export const MUSEUMS_INSEL_PLAZA = {
  id: 'museums_insel_plaza',
  name: 'Museumsinsel-Ehrenhof (Deutsches Museum)',
  buildingIds: ['deutsches_museum'],
  cx: 22.58,
  cy: 10.35,
  polygon: MUSEUMS_INSEL_PLAZA_POLY,
  points: MUSEUMS_INSEL_PLAZA_POLY.points,
};

// 9) SWM Heizkraftwerk Industrial Forecourt connected flush to south_harbor (y = 13.50) & swm_culdesac sidewalk
const SWM_FORECOURT_PLAZA_POLY = createPolygon([
  [16.72, 13.48],
  [17.92, 13.48],
  [18.14, 13.62],
  [18.28, 13.92],
  [18.28, 14.62],
  [16.72, 14.62],
]);

export const SWM_FORECOURT_PLAZA = {
  id: 'swm_forecourt_plaza',
  name: 'SWM-Kraftwerkshof',
  buildingIds: ['swm_heizkraftwerk'],
  cx: 17.50,
  cy: 14.05,
  polygon: SWM_FORECOURT_PLAZA_POLY,
  points: SWM_FORECOURT_PLAZA_POLY.points,
};

// 10) Eastern Civic Block: Rathaus Deggendorf & Polizeirevier connected flush to ost_allee east outer sidewalk (28.22)
const POLIZEI_FORECOURT_PLAZA_POLY = makeDenseRectPolygon(28.20, 30.16, 6.38, 7.58, 5);
const DEGGENDORF_RATHAUS_PLAZA_POLY = makeDenseRectPolygon(30.14, 32.22, 5.34, 6.92, 5);

export const DEGGENDORF_RATHAUS_PLAZA = {
  id: 'deggendorf_rathaus_plaza',
  name: 'Deggendorfer Rathausplatz & Bürgerforum',
  buildingIds: ['rathaus_deggendorf', 'polizei'],
  cx: 31.18,
  cy: 6.13,
  polygon: DEGGENDORF_RATHAUS_PLAZA_POLY,
  points: DEGGENDORF_RATHAUS_PLAZA_POLY.points,
};

// 11) Therme Erding & Flugplatz Deggendorf Forecourts connected flush to bav_forest north shoulder (dist = 0.34 > 0.33)
function buildBavForestNorthPlazaPoly(minX, maxX, minY) {
  const bf = roadById('bav_forest');
  const southPts = [];
  for (let i = 0; i <= 6; i++) {
    const x = minX + ((maxX - minX) * i) / 6;
    southPts.push(projectExactOuterRoadEdge(x, minY + 0.5, bf, 0.012));
  }
  return createPolygon([
    [minX, minY],
    [(minX + maxX) * 0.5, minY],
    [maxX, minY],
    ...southPts.reverse(),
  ]);
}

const THERME_ERDING_PLAZA_POLY = buildBavForestNorthPlazaPoly(28.18, 29.82, 1.98);
export const THERME_ERDING_PLAZA = {
  id: 'therme_erding_plaza',
  name: 'Therme-Erding-Palmenvorplatz',
  buildingIds: ['therme_erding'],
  cx: 29.00,
  cy: 2.95,
  polygon: THERME_ERDING_PLAZA_POLY,
  points: THERME_ERDING_PLAZA_POLY.points,
};

const FLUGPLATZ_DEGGENDORF_PLAZA_POLY = buildBavForestNorthPlazaPoly(31.26, 33.02, 1.70);
export const FLUGPLATZ_DEGGENDORF_PLAZA = {
  id: 'flugplatz_deggendorf_plaza',
  name: 'Flugplatz-Vorfeld Deggendorf',
  buildingIds: ['airport_ost'],
  cx: 32.15,
  cy: 2.60,
  polygon: FLUGPLATZ_DEGGENDORF_PLAZA_POLY,
  points: FLUGPLATZ_DEGGENDORF_PLAZA_POLY.points,
};

// 12) Southern Algarve Warm Coastal Sandstone Forecourt Terraces flush with algarve_prom outer sidewalks (18.33 / 19.57)
function makeCoastalPlaza(id, name, buildingId, minX, maxX, minY, maxY) {
  const poly = makeDenseRectPolygon(minX, maxX, minY, maxY, 5);
  poly.surface = 'coastal_sandstone';
  return {
    id,
    name,
    buildingIds: [buildingId],
    surface: 'coastal_sandstone',
    minX,
    maxX,
    minY,
    maxY,
    cx: Number(((minX + maxX) * 0.5).toFixed(3)),
    cy: Number(((minY + maxY) * 0.5).toFixed(3)),
    polygon: poly,
    points: poly.points,
  };
}

export const QUINTA_BARRANCO_PLAZA = makeCoastalPlaza(
  'quinta_barranco_plaza',
  'Quinta do Barranco Klippenterrasse',
  'airbnb_sued',
  7.06,
  8.54,
  17.56,
  18.35
);
export const SCHMUGGEL_BUCHT_PLAZA = makeCoastalPlaza(
  'schmuggel_bucht_plaza',
  'Schmuggel-Bucht Esplanade',
  'schmuggel_bucht',
  11.36,
  12.94,
  19.55,
  20.62
);
export const SPIELPLATZ_SUED_PLAZA = makeCoastalPlaza(
  'spielplatz_sued_plaza',
  'Strand-Spielplatz Sonnenterrasse',
  'spielplatz_sued',
  17.46,
  18.94,
  19.55,
  20.62
);
export const FLUGPLATZ_BARRANCO_PLAZA = makeCoastalPlaza(
  'flugplatz_barranco_plaza',
  'Küsten-Flugplatz Barranco Vorfeld',
  'airport_sued',
  22.04,
  23.76,
  19.55,
  20.62
);
export const STRAND_WAFFEN_PLAZA = makeCoastalPlaza(
  'strand_waffen_plaza',
  'Barranco-Arsenal Strandterrasse',
  'strand_waffen',
  27.66,
  29.14,
  19.55,
  20.60
);
export const AYAHUASCA_RETREAT_PLAZA = makeCoastalPlaza(
  'ayahuasca_retreat_plaza',
  'Retreat-Hof über den Klippen',
  'ayahuasca',
  33.615,
  35.04,
  18.32,
  19.58
);

// 13) Isarauen Ost Scenic River Overlook Rotunda (terminates isarauen_east_path cleanly)
const ISARAUEN_OVERLOOK_PLAZA_POLY = makeRegularPolygon(25.18, 1.44, 0.30, 12);
export const ISARAUEN_OVERLOOK_PLAZA = {
  id: 'isarauen_overlook_plaza',
  name: 'Isarauen-Aussichtsrotunde Nord',
  buildingIds: [],
  cx: 25.18,
  cy: 1.44,
  polygon: ISARAUEN_OVERLOOK_PLAZA_POLY,
  points: ISARAUEN_OVERLOOK_PLAZA_POLY.points,
};

export const LANDMARK_PLAZAS = [
  {
    id: 'marienplatz_plaza',
    name: 'Marienplatz Altstadt-Oval',
    buildingIds: ['frauenkirche'],
    cx: 15.45,
    cy: 8.55,
    polygon: MARIENPLATZ_PLAZA_POLY,
    points: MARIENPLATZ_PLAZA_POLY.points,
  },
  {
    id: 'siegestor_west_plaza',
    name: 'Siegestor-Vorplatz West',
    buildingIds: ['siegestor'],
    cx: 14.685,
    cy: 5.57,
    polygon: SIEGESTOR_WEST_PLAZA_POLY,
    points: SIEGESTOR_WEST_PLAZA_POLY.points,
  },
  CAFE_SCHWABING_TERRACE,
  OKTOBERFEST_PLAZA,
  SCHLOSS_PLAZA,
  HELMUT_PLAZA,
  HEIDELBERG_ALTSTADT_PLAZA,
  ALLIANZ_ESPLANADE,
  OLYMPIA_CAMPUS_PLAZA,
  MUSEUMS_INSEL_PLAZA,
  SWM_FORECOURT_PLAZA,
  DEGGENDORF_RATHAUS_PLAZA,
  {
    id: 'polizei_forecourt_plaza',
    name: 'Polizeipräsidium-Vorplatz Ost',
    buildingIds: ['polizei'],
    cx: 29.18,
    cy: 6.98,
    polygon: POLIZEI_FORECOURT_PLAZA_POLY,
    points: POLIZEI_FORECOURT_PLAZA_POLY.points,
  },
  THERME_ERDING_PLAZA,
  FLUGPLATZ_DEGGENDORF_PLAZA,
  QUINTA_BARRANCO_PLAZA,
  SCHMUGGEL_BUCHT_PLAZA,
  SPIELPLATZ_SUED_PLAZA,
  FLUGPLATZ_BARRANCO_PLAZA,
  STRAND_WAFFEN_PLAZA,
  AYAHUASCA_RETREAT_PLAZA,
  ISARAUEN_OVERLOOK_PLAZA,
];

export const MICRO_PLATEAUS = DEFAULT_MICRO_PLATEAUS.map((mp) => ({ ...mp }));

// Raised stone plazas (Heidelberg cobble & coastal sandstone surfaces tagged cleanly)
export const PLAZAS = [
  MARIENPLATZ_PLAZA_POLY,
  SIEGESTOR_WEST_PLAZA_POLY,
  CAFE_SCHWABING_TERRACE_POLY,
  OKTOBERFEST_PLAZA_POLY,
  SCHLOSS_PLAZA_POLY,
  HELMUT_PLAZA_POLY,
  HEIDELBERG_ALTSTADT_PLAZA_POLY,
  ALLIANZ_ESPLANADE_POLY,
  OLYMPIA_CAMPUS_PLAZA_POLY,
  MUSEUMS_INSEL_PLAZA_POLY,
  SWM_FORECOURT_PLAZA_POLY,
  POLIZEI_FORECOURT_PLAZA_POLY,
  DEGGENDORF_RATHAUS_PLAZA_POLY,
  THERME_ERDING_PLAZA_POLY,
  FLUGPLATZ_DEGGENDORF_PLAZA_POLY,
  QUINTA_BARRANCO_PLAZA.polygon,
  SCHMUGGEL_BUCHT_PLAZA.polygon,
  SPIELPLATZ_SUED_PLAZA.polygon,
  FLUGPLATZ_BARRANCO_PLAZA.polygon,
  STRAND_WAFFEN_PLAZA.polygon,
  AYAHUASCA_RETREAT_PLAZA.polygon,
  ISARAUEN_OVERLOOK_PLAZA_POLY,
  ...SUBWAY_BAYS.map((b) => b.polygon),
];

// ---------------------------------------------------------------------------
// Modul 2.3, 3.1 & 5.1: Fully Connected Scenic Curved Park Walkways
// (Every endpoint <= 0.005u flush to outer sidewalk, plaza, cul-de-sac, pier or path; 0 water hits!)
// ---------------------------------------------------------------------------
export const PARK_PATHS = [
  {
    id: 'olympia_path',
    name: 'Olympiapark-Uferpromenade',
    parkId: 'olympiapark',
    style: 'park_gravel',
    width: 0.18,
    points: buildArcLengthTable(
      [
        projectExactOuterRoadEdge(8.08, 3.80, roadById('olympia_ave')),
        [8.14, 3.25],
        [8.16, 2.58],
        [8.38, 1.98],
        [8.95, 1.74],
        [9.32, 1.74], // exact landward threshold of pier_olympiasee!
        [9.88, 1.74],
        [10.45, 1.78],
        [11.16, 2.04],
        [11.38, 2.68],
        projectExactOuterRoadEdge(11.45, 3.38, roadById('olympia_ave')),
      ],
      { samplesPerSeg: 12 }
    ).points,
  },
  {
    id: 'olympia_campus_west_link',
    name: 'Olympiaturm-Uferweg',
    parkId: 'olympiapark',
    style: 'paved_walk',
    width: 0.18,
    points: buildArcLengthTable(
      [
        [10.52, 1.67],
        [10.49, 1.725],
        [10.45, 1.78],
      ],
      { samplesPerSeg: 8 }
    ).points,
  },
  {
    id: 'olympia_campus_south_link',
    name: 'BMW- & TUM-Campus-Allee',
    parkId: 'olympiapark',
    style: 'paved_walk',
    width: 0.18,
    points: buildArcLengthTable(
      [
        [12.60, 1.68],
        [12.02, 1.82],
        [11.64, 2.22],
        [11.64, 2.82],
        projectExactOuterRoadEdge(11.74, 3.35, roadById('olympia_ave')),
      ],
      { samplesPerSeg: 10 }
    ).points,
  },
  {
    id: 'westpark_path',
    name: 'Westpark-Seerundweg',
    parkId: 'westpark',
    style: 'park_gravel',
    width: 0.17,
    points: buildArcLengthTable(
      [
        [2.75, 6.73],
        [2.42, 6.82],
        [1.34, 6.94],
        [1.14, 7.45],
        [1.38, 8.40],
        [2.45, 8.54],
        projectExactOuterRoadEdge(3.70, 8.40, roadById('west_spine')),
      ],
      { samplesPerSeg: 12 }
    ).points,
  },
  {
    id: 'isarauen_east_path',
    name: 'Isarauen-Uferweg Ost',
    parkId: 'isarauen_east',
    style: 'park_gravel',
    width: 0.16,
    points: buildArcLengthTable(
      [
        projectExactOuterRoadEdge(25.08, 4.55, roadById('tivoli_east_link')),
        [25.04, 3.55],
        [25.18, 2.55],
        [25.18, 1.72],
      ],
      { samplesPerSeg: 12 }
    ).points,
  },
  {
    id: 'isarauen_sw_path',
    name: 'Isarauen-Auenweg West',
    parkId: 'isarauen_west',
    style: 'park_gravel',
    width: 0.15,
    points: buildArcLengthTable(
      [
        projectExactOuterRoadEdge(19.92, 9.97, roadById('marien_ludwigs_link')),
        [19.90, 10.65],
        [19.84, 11.38],
        [19.56, 11.98],
        projectExactOuterRoadEdge(19.08, 12.32, roadById('swm_culdesac')),
      ],
      { samplesPerSeg: 10 }
    ).points,
  },
  // v3.10: Dead V-stub removed — connects pergola_allianz east at 90° into ost_allee west outer sidewalk!
  {
    id: 'allianz_park_path',
    name: 'Allianz-Stadionpark-Promenade',
    parkId: 'allianz_stadionpark',
    style: 'paved_walk',
    width: 0.18,
    points: buildArcLengthTable(
      [
        [25.82, 13.72],
        [26.26, 13.66],
        [26.68, 13.62],
        projectExactOuterRoadEdge(27.05, 13.62, roadById('ost_allee')),
      ],
      { samplesPerSeg: 10 }
    ).points,
  },
  // v3.10: Curved promenade outside allianz_arena OBB (x>26.61 or y>12.99) connecting pergola_allianz flush to ALLIANZ_ESPLANADE!
  {
    id: 'allianz_esplanade_link',
    name: 'Allianz-Arena-Vorplatzweg',
    parkId: 'allianz_stadionpark',
    style: 'paved_walk',
    width: 0.18,
    points: buildArcLengthTable(
      [
        [25.76, 13.52],
        [26.26, 13.38],
        [26.68, 13.20],
        [26.76, 12.96],
      ],
      { samplesPerSeg: 10 }
    ).points,
  },
  {
    id: 'deggendorf_rathaus_walk',
    name: 'Deggendorfer Rathaus-Allee',
    parkId: 'bavarian_forest_north',
    style: 'paved_walk',
    width: 0.18,
    points: buildArcLengthTable(
      [
        [31.66, 5.35],
        [31.67, 4.78],
        projectExactOuterRoadEdge(31.68, 4.25, roadById('bav_forest')),
      ],
      { samplesPerSeg: 8 }
    ).points,
  },
  {
    id: 'barranco_dunes_path',
    name: 'Barranco-Dünensteg',
    parkId: 'barranco_dunes',
    style: 'sand_boardwalk',
    width: 0.16,
    points: buildArcLengthTable(
      [
        projectExactOuterRoadEdge(5.48, 19.57, roadById('algarve_prom')),
        [6.85, 20.08],
        [8.55, 20.28],
        [10.20, 20.40], // exact landward north threshold of pier_barranco_west!
      ],
      { samplesPerSeg: 10 }
    ).points,
  },
];

// v3.10: Unified Flush Park Bench Overlook Bays (`0.0 m` grass gap, tucked 0.05u under sidewalk/path,
// open +Z front mouth facing path/sidewalk/water; backrest at rear -Z per verified sp_park_bench.glb geometry!)
function findNearestPolylineTangent(px, py, pts) {
  let best = { x: pts[0].x, y: pts[0].y, tx: 1, ty: 0, dist: Infinity };
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    const t = lenSq > 1e-8 ? clamp(((px - a.x) * dx + (py - a.y) * dy) / lenSq, 0, 1) : 0;
    const cx = a.x + dx * t;
    const cy = a.y + dy * t;
    const d = Math.hypot(px - cx, py - cy);
    if (d < best.dist) {
      const len = Math.sqrt(lenSq) || 1;
      best = { x: cx, y: cy, tx: dx / len, ty: dy / len, dist: d };
    }
  }
  return best;
}

function nearestPolyPointDist(px, py, poly) {
  const pts = poly?.points || poly;
  if (!Array.isArray(pts) || pts.length < 2) return Infinity;
  let minD = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const pt = pts[i];
    const x = Array.isArray(pt) ? pt[0] : pt.x;
    const y = Array.isArray(pt) ? pt[1] : pt.y;
    const d = Math.hypot(px - x, py - y);
    if (d < minD) minD = d;
  }
  return minD;
}

function buildFlushBenchBay(spec) {
  const pathObj = spec.pathId ? PARK_PATHS.find((p) => p.id === spec.pathId) : null;
  const culObj = spec.culDeSacId ? CUL_DE_SAC_CIRCLES.find((c) => c.id === spec.culDeSacId) : null;
  const roadObj = spec.roadId ? roadById(spec.roadId) : null;
  const pts = pathObj ? pathObj.points : roadObj ? roadObj._table.points : null;
  if (!culObj && (!pts || pts.length < 2)) {
    throw new Error(`buildFlushBenchBay: missing anchor for ${spec.id}`);
  }
  let anchorHw;
  let proj;
  let outN;
  if (culObj) {
    anchorHw = (culObj.radius || 0.52) + (culObj.sidewalkWidth || 0.16);
    const rdx = spec.nearX - culObj.cx;
    const rdy = spec.nearY - culObj.cy;
    const rLen = Math.hypot(rdx, rdy) || 1;
    outN = { x: rdx / rLen, y: rdy / rLen };
    proj = { x: culObj.cx, y: culObj.cy };
  } else {
    anchorHw = pathObj
      ? (pathObj.width || 0.16) * 0.5
      : (roadObj.halfWidth || 0.30) + (roadObj.sidewalkWidth || 0.14);
    proj = findNearestPolylineTangent(spec.nearX, spec.nearY, pts);
    const nA = { x: proj.ty, y: -proj.tx };
    const nB = { x: -proj.ty, y: proj.tx };

    outN = nA;
    if (spec.lakeKey && WATER_POLYGONS[spec.lakeKey]) {
      const waterPoly = WATER_POLYGONS[spec.lakeKey];
      const dA = nearestPolyPointDist(proj.x + nA.x * 0.35, proj.y + nA.y * 0.35, waterPoly);
      const dB = nearestPolyPointDist(proj.x + nB.x * 0.35, proj.y + nB.y * 0.35, waterPoly);
      outN = dA >= dB ? nA : nB; // Landward side AWAY from water!
    } else if (Array.isArray(spec.preferNormal)) {
      const dotA = nA.x * spec.preferNormal[0] + nA.y * spec.preferNormal[1];
      const dotB = nB.x * spec.preferNormal[0] + nB.y * spec.preferNormal[1];
      outN = dotA >= dotB ? nA : nB;
    }
  }

  const width = spec.width ?? 0.44;
  const visibleDepth = spec.visibleDepth ?? 0.17;
  const tuck = spec.tuck ?? 0.05;
  const totalDepth = visibleDepth + tuck;
  // Local +Z faces (-outN) directly across path/sidewalk (and onto water on lakeside bays!)
  const frontYaw = Math.atan2(-outN.x, -outN.y);
  const fx = Math.sin(frontYaw);
  const fy = Math.cos(frontYaw);
  const rx = Math.cos(frontYaw);
  const ry = -Math.sin(frontYaw);

  const centerOff = anchorHw + (visibleDepth - tuck) * 0.5;
  const cx = proj.x + outN.x * centerOff;
  const cy = proj.y + outN.y * centerOff;
  const polygon = makeDenseObbPolygon(cx, cy, width, totalDepth, frontYaw, 5);
  const obb = createObb(cx, cy, width, totalDepth, frontYaw, { id: spec.id, kind: 'overlookBay' });

  const localToWorld = (lx, lz) => ({
    x: Number((cx + rx * lx + fx * lz).toFixed(3)),
    y: Number((cy + ry * lx + fy * lz).toFixed(3)),
  });

  const benchPos = localToWorld(0, -0.045);
  const binPos = localToWorld(0.155, -0.025);
  const lampPos = localToWorld(-0.160, -0.030);
  const ensemble = [
    {
      modelKey: 'sp_park_bench',
      role: 'bench',
      x: benchPos.x,
      y: benchPos.y,
      wx: benchPos.x,
      wy: benchPos.y,
      yaw: Number(frontYaw.toFixed(4)),
      radius: 0.10,
      solid: false,
    },
    {
      modelKey: 'sp_trash_bin',
      role: 'trash_bin',
      x: binPos.x,
      y: binPos.y,
      wx: binPos.x,
      wy: binPos.y,
      yaw: Number(frontYaw.toFixed(4)),
      radius: 0.06,
      solid: false,
    },
  ];
  if (spec.withLamp !== false) {
    ensemble.push({
      modelKey: 'sp_park_lamp',
      role: 'lamp',
      x: lampPos.x,
      y: lampPos.y,
      wx: lampPos.x,
      wy: lampPos.y,
      yaw: Number(frontYaw.toFixed(4)),
      radius: 0.05,
      solid: false,
    });
  }

  return {
    id: spec.id,
    name: spec.name,
    parkId: spec.parkId,
    pathId: spec.pathId || null,
    roadId: spec.roadId || null,
    culDeSacId: spec.culDeSacId || null,
    lakeKey: spec.lakeKey || null,
    anchorKind: pathObj ? 'path' : culObj ? 'culDeSac' : 'road',
    anchorX: Number(proj.x.toFixed(3)),
    anchorY: Number(proj.y.toFixed(3)),
    outNx: Number(outN.x.toFixed(4)),
    outNy: Number(outN.y.toFixed(4)),
    style: spec.style || 'granite_paver',
    cx: Number(cx.toFixed(3)),
    cy: Number(cy.toFixed(3)),
    x: Number(cx.toFixed(3)),
    y: Number(cy.toFixed(3)),
    wx: Number(cx.toFixed(3)),
    wy: Number(cy.toFixed(3)),
    w: Number(width.toFixed(3)),
    d: Number(totalDepth.toFixed(3)),
    width: Number(width.toFixed(3)),
    depth: Number(totalDepth.toFixed(3)),
    visibleDepth: Number(visibleDepth.toFixed(3)),
    tuck: Number(tuck.toFixed(3)),
    yaw: Number(frontYaw.toFixed(4)),
    polyW: Number(width.toFixed(3)),
    polyD: Number(totalDepth.toFixed(3)),
    polyYaw: Number(frontYaw.toFixed(4)),
    obb,
    polygon,
    points: polygon.points,
    ensemble,
  };
}

export const PARK_OVERLOOK_BAYS = [
  buildFlushBenchBay({
    id: 'bay_spielplatz_west',
    name: 'Spielplatz-West-Bankbucht',
    parkId: 'heidelberg_garden',
    culDeSacId: 'wendehammer_spielplatz_west',
    nearX: 2.75,
    nearY: 5.20,
    style: 'cobble_paver',
  }),
  buildFlushBenchBay({
    id: 'bay_westpark_pond',
    name: 'Westpark-Seeterrasse Nord',
    parkId: 'westpark',
    pathId: 'westpark_path',
    lakeKey: 'westparkPond',
    nearX: 1.92,
    nearY: 6.88,
    style: 'granite_paver',
  }),
  buildFlushBenchBay({
    id: 'bay_westpark_south',
    name: 'Westpark-Seeterrasse Süd',
    parkId: 'westpark',
    pathId: 'westpark_path',
    lakeKey: 'westparkPond',
    nearX: 2.38,
    nearY: 8.53,
    style: 'granite_paver',
  }),
  buildFlushBenchBay({
    id: 'bay_olympiasee',
    name: 'Olympiasee-Aussichtsbucht',
    parkId: 'olympiapark',
    pathId: 'olympia_path',
    lakeKey: 'olympiasee',
    nearX: 9.72,
    nearY: 1.74,
    style: 'granite_paver',
  }),
  buildFlushBenchBay({
    id: 'bay_isarauen_west',
    name: 'Isarauen-Uferbucht',
    parkId: 'isarauen_west',
    pathId: 'isarauen_sw_path',
    nearX: 19.86,
    nearY: 11.20,
    preferNormal: [-1, 0],
    style: 'granite_paver',
  }),
  buildFlushBenchBay({
    id: 'bay_allianz_park_1',
    name: 'Allianz-Stadionpark-Bankbucht',
    parkId: 'allianz_stadionpark',
    pathId: 'allianz_park_path',
    nearX: 26.32,
    nearY: 13.66,
    preferNormal: [0, 1],
    style: 'granite_paver',
  }),
];

// ---------------------------------------------------------------------------
// Modul 4.1 & 4.2: Modeled 3D Grand Stone Staircases (`STAIRWAYS_3D`) &
// Natural-Stone Heidelberg Retaining Bastion Walls (`HEIDELBERG_BASTION_WALLS`)
// ---------------------------------------------------------------------------
function buildStairway3D(spec) {
  const table = buildArcLengthTable(spec.controlPoints, {
    closed: false,
    samplesPerSeg: spec.samplesPerSeg || 16,
  });
  const totalLength = Number(table.totalLength.toFixed(4));
  const fromElev = Number((spec.fromElev ?? 0).toFixed(3));
  const toElev = Number((spec.toElev ?? 2.0).toFixed(3));
  const landings = (spec.landings || []).map((ld, idx) => {
    const tMid = (ld.tStart + ld.tEnd) * 0.5;
    const sIdx = Math.min(table.points.length - 1, Math.round(tMid * (table.points.length - 1)));
    const pt = table.points[sIdx];
    const elev = Number((fromElev + (toElev - fromElev) * tMid).toFixed(3));
    return {
      id: `${spec.id}_landing_${idx + 1}`,
      tStart: ld.tStart,
      tEnd: ld.tEnd,
      sStart: Number((ld.tStart * totalLength).toFixed(4)),
      sEnd: Number((ld.tEnd * totalLength).toFixed(4)),
      length: Number(((ld.tEnd - ld.tStart) * totalLength).toFixed(4)),
      x: Number(pt.x.toFixed(4)),
      y: Number(pt.y.toFixed(4)),
      elev,
    };
  });
  const points = table.points.map((p, idx) => {
    const s = table.lengths[idx] ?? 0;
    const t = totalLength > 1e-6 ? clamp(s / totalLength, 0, 1) : 0;
    const n = table.normals[idx] || { x: 0, y: 1 };
    const tg = table.tangents[idx] || { x: 1, y: 0 };
    return {
      x: Number(p.x.toFixed(4)),
      y: Number(p.y.toFixed(4)),
      s: Number(s.toFixed(4)),
      t: Number(t.toFixed(4)),
      elev: Number((fromElev + (toElev - fromElev) * t).toFixed(3)),
      tx: Number(tg.x.toFixed(4)),
      ty: Number(tg.y.toFixed(4)),
      nx: Number(n.x.toFixed(4)),
      ny: Number(n.y.toFixed(4)),
    };
  });
  const riseMeters = Math.abs(toElev - fromElev);
  const stepCount = Math.max(8, Math.round(riseMeters / 0.165));
  return {
    id: spec.id,
    name: spec.name,
    roadId: spec.roadId || null,
    pathId: spec.pathId || null,
    region: spec.region,
    style: spec.style,
    width: spec.width,
    halfWidth: Number((spec.width * 0.5).toFixed(3)),
    hasBalustrade: Boolean(spec.hasBalustrade),
    hasCheekCurbs: Boolean(spec.hasCheekCurbs ?? true),
    balustradeHeight: spec.balustradeHeight ?? (spec.hasBalustrade ? 0.56 : 0.22),
    cheekWidth: spec.cheekWidth ?? (spec.hasBalustrade ? 0.045 : 0.032),
    fromElev,
    toElev,
    bottomPoint: { x: points[0].x, y: points[0].y, elev: fromElev },
    topPoint: { x: points[points.length - 1].x, y: points[points.length - 1].y, elev: toElev },
    totalLength,
    stepCount,
    landingCount: landings.length,
    landings,
    controlPoints: spec.controlPoints,
    points,
    normals: table.normals,
    isStairway: true,
  };
}

export const STAIRWAYS_3D = [
  buildStairway3D({
    id: 'stair_schloss_heidelberg',
    name: 'Große Heidelberger Schlosstreppe',
    roadId: 'schloss_auffahrt',
    region: 'heidelberg',
    style: 'sandstone_grand',
    width: 0.44,
    hasBalustrade: true,
    balustradeHeight: 0.58,
    cheekWidth: 0.046,
    fromElev: ELEVATION_SIDEWALK,
    toElev: 3.15 + ELEVATION_SIDEWALK,
    landings: [
      { tStart: 0.28, tEnd: 0.38 },
      { tStart: 0.62, tEnd: 0.72 },
    ],
    controlPoints: [
      projectExactOuterRoadEdge(3.74, 3.35, roadById('ladenburger_str')),
      [3.48, 3.35],
      [3.22, 3.35],
    ],
  }),
  buildStairway3D({
    id: 'stair_olympiaberg_pergola',
    name: 'Olympiaberg-Granitstufenweg',
    pathId: 'olympia_path',
    region: 'munich',
    style: 'granite_park',
    width: 0.26,
    hasBalustrade: false,
    hasCheekCurbs: true,
    balustradeHeight: 0.20,
    cheekWidth: 0.032,
    fromElev: 0.14,
    toElev: 2.02,
    landings: [{ tStart: 0.45, tEnd: 0.57 }],
    controlPoints: [
      [8.95, 1.74],
      [8.90, 1.52],
      [8.81, 1.28],
      [8.72, 1.06],
    ],
  }),
];

function buildBastionWall(spec) {
  const table = buildArcLengthTable(spec.controlPoints, { closed: false, samplesPerSeg: 10 });
  return {
    id: spec.id,
    name: spec.name,
    region: 'heidelberg',
    style: 'heidelberg_red_sandstone',
    thickness: spec.thickness ?? 0.14,
    minWallHeight: spec.minWallHeight ?? 0.85,
    maxWallHeight: spec.maxWallHeight ?? 1.65,
    hasCoping: true,
    hasButtresses: true,
    controlPoints: spec.controlPoints,
    points: table.points.map((p) => ({ x: Number(p.x.toFixed(4)), y: Number(p.y.toFixed(4)) })),
    normals: table.normals,
    length: Number(table.totalLength.toFixed(4)),
  };
}

// Strictly >= 0.16u clear behind ladenburger_str's west outer sidewalk edge, framing both the grand castle stairs and Helmut's driveway wide open!
export const HEIDELBERG_BASTION_WALLS = [
  buildBastionWall({
    id: 'bastion_hd_south',
    name: 'Schlosshügel-Stützmauer Süd',
    controlPoints: [
      [3.55, 3.68],
      [3.56, 3.88],
      [3.53, 4.10],
      [3.42, 4.30],
    ],
  }),
  buildBastionWall({
    id: 'bastion_hd_central',
    name: 'Schlosshügel-Stützmauer Mitte',
    controlPoints: [
      [3.66, 2.62],
      [3.61, 2.75],
      [3.57, 2.88],
      [3.55, 3.02],
    ],
  }),
];

// Biome-tagged Pokémon habitats strictly OFF road asphalt
export const POKEMON_HABITATS = [
  {
    id: 'hab_olympia_meadow',
    biome: 'urban_park',
    region: 'munich',
    polygon: smoothClosedPoly([
      [7.4, 0.8],
      [9.4, 0.7],
      [9.1, 1.7],
      [7.4, 1.7],
    ]),
  },
  {
    id: 'hab_westpark_meadow',
    biome: 'meadow',
    region: 'munich',
    polygon: smoothClosedPoly([
      [0.65, 8.9],
      [2.6, 8.95],
      [2.6, 10.6],
      [0.65, 10.6],
    ]),
  },
  {
    id: 'hab_isar_river_w',
    biome: 'river',
    region: 'munich',
    polygon: smoothClosedPoly([
      [19.1, 6.2],
      [20.2, 6.2],
      [20.0, 7.5],
      [18.9, 7.4],
    ]),
  },
  {
    id: 'hab_isar_river_e',
    biome: 'river',
    region: 'munich',
    polygon: smoothClosedPoly([
      [24.9, 2.0],
      [26.6, 2.0],
      [26.6, 4.1],
      [24.9, 4.1],
    ]),
  },
  {
    id: 'hab_forest_north',
    biome: 'forest',
    region: 'deggendorf_wald',
    polygon: smoothClosedPoly([
      [27.6, 0.7],
      [31.0, 0.7],
      [31.0, 2.7],
      [27.6, 2.7],
    ]),
  },
  {
    id: 'hab_forest_east',
    biome: 'forest',
    region: 'deggendorf_wald',
    polygon: smoothClosedPoly([
      [34.9, 8.2],
      [37.2, 8.2],
      [37.2, 10.8],
      [34.9, 10.8],
    ]),
  },
  {
    id: 'hab_heidelberg_mystic',
    biome: 'mystic',
    region: 'heidelberg',
    polygon: smoothClosedPoly([
      [0.8, 2.9],
      [2.9, 2.9],
      [2.9, 4.6],
      [0.8, 4.6],
    ]),
  },
  {
    id: 'hab_barranco_beach_w',
    biome: 'beach',
    region: 'algarve',
    polygon: smoothClosedPoly([
      [4.2, 20.0],
      [9.4, 20.0],
      [9.4, 20.8],
      [4.2, 20.8],
    ]),
  },
  {
    id: 'hab_barranco_beach_e',
    biome: 'beach',
    region: 'algarve',
    polygon: smoothClosedPoly([
      [27.8, 19.9],
      [33.4, 19.9],
      [33.4, 20.65],
      [27.8, 20.65],
    ]),
  },
];

// ---------------------------------------------------------------------------
// Utility: Nearest Road Orientation & Water Check
// ---------------------------------------------------------------------------
function isPointInAnyWater(wx, wy, margin = 0) {
  if (pointInPolygon(wx, wy, WATER_POLYGONS.museumsInsel)) return false;
  if (pointInPolygon(wx, wy, WATER_POLYGONS.westSandSpit)) return false;
  for (const gb of WATER_POLYGONS.isarGravelBanks) {
    if (pointInPolygon(wx, wy, gb)) return false;
  }
  const checks = [
    WATER_POLYGONS.isar,
    WATER_POLYGONS.olympiasee,
    WATER_POLYGONS.westparkPond,
    ...WATER_POLYGONS.straitAndSea,
  ];
  for (const poly of checks) {
    if (pointInPolygon(wx, wy, poly)) return true;
    if (margin > 0 && distanceToPolygonEdge(wx, wy, poly) < margin) return true;
  }
  return false;
}

function findNearestRoadProj(wx, wy, opts = {}) {
  const { excludeStairways = true, excludeBridges = false } = opts;
  let best = null;
  for (const r of ROAD_SPLINES) {
    if (excludeStairways && (r.isStairway || r.pedestrianOnly)) continue;
    if (excludeBridges && r.isBridge) continue;
    const p = projectPointToPolyline(wx, wy, r._table.points);
    if (!best || p.dist < best.dist) {
      best = { ...p, road: r };
    }
  }
  return best;
}

function buildPlacedBuilding(raw) {
  const {
    cx,
    cy,
    footprintW = 1.25,
    footprintD = 0.95,
    colliderW = footprintW * 0.9,
    colliderD = footprintD * 0.88,
    explicitYaw,
    doorOffset,
    entranceRadius = 1.65,
    ...rest
  } = raw;

  const nearest = findNearestRoadProj(cx, cy);
  const yaw =
    typeof explicitYaw === 'number'
      ? explicitYaw
      : nearest
        ? yawFacingPoint(cx, cy, nearest.x, nearest.y)
        : 0;

  const fx = Math.sin(yaw);
  const fy = Math.cos(yaw);
  const dOff = typeof doorOffset === 'number' ? doorOffset : colliderD * 0.5 + 0.22;
  const doorX = Number((cx + fx * dOff).toFixed(3));
  const doorY = Number((cy + fy * dOff).toFixed(3));

  const obb = createObb(cx, cy, colliderW, colliderD, yaw, {
    id: rest.id,
    kind: rest.isLandmark ? 'landmark' : 'building',
  });

  return {
    ...rest,
    wx: Number(cx.toFixed(3)),
    wy: Number(cy.toFixed(3)),
    cx: Number(cx.toFixed(3)),
    cy: Number(cy.toFixed(3)),
    yaw: Number(yaw.toFixed(4)),
    doorYaw: Number(yaw.toFixed(4)),
    doorX,
    doorY,
    entranceRadius,
    footprintW,
    footprintD,
    colliderW,
    colliderD,
    tileX: Math.floor(doorX),
    tileY: Math.floor(doorY),
    obb,
  };
}

// ---------------------------------------------------------------------------
// ALL 41 Special Buildings (Preserving real metadata from legacyGame.js)
// ---------------------------------------------------------------------------
const SPECIAL_BUILDING_SPECS = [
  // 1. sendling -> Almbachstraße 14
  {
    id: 'sendling',
    name: 'Almbachstraße 14',
    shortName: 'Almbachstraße 14',
    shortLabel: 'Almbachstraße 14',
    emoji: '🏠',
    category: 'home',
    district: 'München-Sendling',
    archRegion: 'munich',
    cx: 8.0,
    cy: 7.28,
    footprintW: 1.3,
    footprintD: 0.96,
    explicitYaw: Math.PI,
    roofColor: '#10b981',
    accentColor: '#fef08a',
    npcName: 'Euer Liebesnest',
    npcPortrait: 'mausi',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Schatz, ich bin daheim in der Almbachstraße 14!“',
    introMausi: '„Schuhe aus, Beute auf den Tisch – Zeit für Romantik in der Almbachstraße 14!“',
  },
  // 2. autohaus
  {
    id: 'autohaus',
    name: 'Autohaus, Tuning & Schrauberhalle „Siggi“',
    shortName: 'Autohaus',
    shortLabel: 'Autohaus',
    emoji: '🏎️',
    category: 'shop',
    district: 'Landsberger Straße',
    archRegion: 'munich',
    cx: 10.85,
    cy: 7.3,
    footprintW: 1.48,
    footprintD: 1.05,
    explicitYaw: 0,
    roofColor: '#eab308',
    accentColor: '#0f172a',
    npcName: 'Siggi',
    npcPortrait: 'siggi',
    bribeCost: 890,
    bribable: true,
    introProllo: '„Servus Meister! Vier frisch polierte Monats-Angebote, Schweißbrenner oder klackt der Dietrich?“',
    introMausi: '„Tachchen! Siggis Monats-Auswahl steht frisch poliert auf dem Hof!“',
  },
  // 3. tum
  {
    id: 'tum',
    name: 'TUM – Technische Universität München',
    shortName: 'TUM',
    shortLabel: 'TUM',
    emoji: '🎓',
    category: 'training',
    district: 'Maxvorstadt / Garching',
    archRegion: 'munich',
    cx: 12.6,
    cy: 2.62,
    footprintW: 1.65,
    footprintD: 1.15,
    roofColor: '#2563eb',
    accentColor: '#dbeafe',
    npcName: 'Prof. Dr. Streng',
    npcPortrait: 'profStreng',
    bribeCost: 1150,
    bribable: true,
    introProllo: '„Ruhe im Hörsaal! Ohne 1,0-Köpfchen knacken Sie hier weder Mathe-Duell noch Formel!“',
    introMausi: '„Exzellenz-Check an der Tafel – bereit für das echte 1,0-Mathe-Blitzduell?!“',
  },
  // 4. hotel
  {
    id: 'hotel',
    name: 'Hotel „Goldener Schlüssel“ & Viktors Waffenkammer',
    shortName: 'Hotel & Waffen',
    shortLabel: 'Hotel & Waffen',
    emoji: '🏨',
    category: 'underworld',
    district: 'Bahnhofsviertel',
    archRegion: 'munich',
    cx: 18.85,
    cy: 2.95,
    footprintW: 1.5,
    footprintD: 1.1,
    roofColor: '#be123c',
    accentColor: '#fda4af',
    npcName: 'Portier & Waffenschieber Viktor',
    npcPortrait: 'viktor',
    bribeCost: 1280,
    bribable: true,
    introProllo: '„Pssst! Zimmer ohne Ausweis, dicke Knarren für den Ernstfall – aber zahl pünktlich!“',
    introMausi: '„Diskretion ist Ehrensache – solange das Trinkgeld stimmt, Madame!“',
  },
  // 5. bleriot
  {
    id: 'bleriot',
    name: 'Bleriotstr. 45',
    shortName: 'Bleriotstr. 45',
    shortLabel: 'Bleriotstr. 45',
    emoji: '🏡',
    category: 'home',
    district: 'München-Nord',
    archRegion: 'munich',
    cx: 7.25,
    cy: 3.25,
    footprintW: 1.55,
    footprintD: 1.0,
    explicitYaw: 0,
    roofColor: '#f97316',
    accentColor: '#ffedd5',
    npcName: 'Rooftop-Lounge & Kuschelheim',
    npcPortrait: 'prollo',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Lichterketten über München, Balkon-Sprung-Sprint & genau ein edler Sundowner!“',
    introMausi: '„Abendwind auf der Dachterrasse – mixen wir erst Drinks oder knacken wir den Highscore?“',
  },
  // 6. oktoberfest
  {
    id: 'oktoberfest',
    name: 'Oktoberfest & Theresienwiese',
    shortName: 'Oktoberfest',
    shortLabel: 'Oktoberfest',
    emoji: '🎡',
    category: 'event',
    district: 'Theresienwiese',
    archRegion: 'munich',
    cx: 2.15,
    cy: 10.15,
    footprintW: 1.6,
    footprintD: 1.2,
    explicitYaw: Math.PI / 2,
    roofColor: '#0284c7',
    accentColor: '#e0f2fe',
    npcName: 'Schausteller-Boss',
    npcPortrait: 'siggi',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Auf geht’s! Schieß deiner Liebsten ’ne Prachtrose, ab in den Autoscooter oder Showdown im Festzelt-Ring!“',
    introMausi: '„O’zapft is! Zwischen Maßkrug, Schießbude und Autoscooter blüht das pralle Leben!“',
  },
  // 7. bank
  {
    id: 'bank',
    name: 'Großbank am Marienplatz',
    shortName: 'Bank',
    shortLabel: 'Bank',
    emoji: '🏦',
    category: 'heist',
    district: 'Altstadt / Marienplatz',
    archRegion: 'munich',
    cx: 18.45,
    cy: 7.69,
    footprintW: 1.26,
    footprintD: 0.82,
    colliderW: 1.12,
    colliderD: 0.68,
    explicitYaw: -1.85,
    roofColor: '#334155',
    accentColor: '#f8fafc',
    npcName: 'Bankdirektor',
    npcPortrait: 'obermeier',
    bribeCost: 1850,
    bribable: true,
    introProllo: '„Lauschen Sie gut am Panzerschrank – oder planen Sie etwa den großen Geldtransporter-Coup?!“',
    introMausi: '„Feines Gehör schlägt Brechstange – knacken Sie heute unseren Tresor?“',
  },
  // 8. careteria
  {
    id: 'careteria',
    name: 'Careteria & Impro-Theaterbühne',
    shortName: 'Careteria',
    shortLabel: 'Careteria',
    emoji: '☕',
    category: 'social',
    district: 'Glockenbach / Isar',
    archRegion: 'munich',
    cx: 17.72,
    cy: 10.6,
    footprintW: 1.28,
    footprintD: 0.92,
    explicitYaw: Math.PI,
    roofColor: '#b45309',
    accentColor: '#fde68a',
    npcName: 'Alex, Adrian & Nessi',
    npcPortrait: 'alex',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Espresso steht bereit, Bühne frei – Wortgefecht, Pastéis oder Helmuts goldenes Kapitel!“',
    introMausi: '„Willkommen am Stammtisch! Hier zählen Schlagfertigkeit, Freunde und großes Herz!“',
  },
  // 9. juwelier
  {
    id: 'juwelier',
    name: 'Juwelier & Geschenke-Boutique',
    shortName: 'Juwelier',
    shortLabel: 'Juwelier',
    emoji: '💎',
    category: 'shop',
    district: 'Maximilianstraße',
    archRegion: 'munich',
    cx: 16.25,
    cy: 11.05,
    footprintW: 1.22,
    footprintD: 0.84,
    explicitYaw: Math.PI,
    roofColor: '#0f766e',
    accentColor: '#99f6e4',
    npcName: 'Madame Bijou',
    npcPortrait: 'soso',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Funkelnde Liebesbeweise gegen Bares – und nachts schneiden rote Laser durch den Tresorraum!“',
    introMausi: '„Diamanten lügen nie – legal im Samtetui oder lautlos durchs Laser-Gitter!“',
  },
  // 10. mediamarkt
  {
    id: 'mediamarkt',
    name: 'MediaMarkt Euro-Industriepark',
    shortName: 'MediaMarkt',
    shortLabel: 'MediaMarkt',
    emoji: '📺',
    category: 'shop',
    district: 'Euro-Industriepark',
    archRegion: 'munich',
    cx: 8.05,
    cy: 9.92,
    footprintW: 1.48,
    footprintD: 1.04,
    explicitYaw: Math.PI / 2,
    roofColor: '#dc2626',
    accentColor: '#ffffff',
    npcName: 'Chef-Ladendetektiv',
    npcPortrait: 'obermeier',
    bribeCost: 960,
    bribable: true,
    introProllo: '„Ich seh genau auf meine Monitore – zahlen Sie an der Kasse oder rennen Sie?!“',
    introMausi: '„Sonderangebot in Gang vier – aber wehe, der Piepser am Ausgang schrillt!“',
  },
  // 11. mcfit
  {
    id: 'mcfit',
    name: 'McFit, Ring & Love-Worms-Park',
    shortName: 'McFit / Park',
    shortLabel: 'McFit / Park',
    emoji: '💪',
    category: 'training',
    district: 'Sendling-West',
    archRegion: 'munich',
    cx: 2.65,
    cy: 13.65,
    footprintW: 1.48,
    footprintD: 1.02,
    explicitYaw: Math.PI / 2,
    roofColor: '#475569',
    accentColor: '#fbbf24',
    npcName: 'Chris & Danny',
    npcPortrait: 'gamerChris',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Eisen stemmen, Showdown im Ring oder Love-Worms im Park!“',
    introMausi: '„Spätschicht am Eisen, Bomber-Arena mit Danny oder direkt ins Ring-Duell?“',
  },
  // 12. hafenpub
  {
    id: 'hafenpub',
    name: 'Unterwelt-Pub „Zum Rostigen Anker“',
    shortName: 'Hafen-Pub',
    shortLabel: 'Hafen-Pub',
    emoji: '🍺',
    category: 'underworld',
    district: 'Schlachthof / Hafen',
    archRegion: 'munich',
    cx: 8.2,
    cy: 14.08,
    footprintW: 1.34,
    footprintD: 0.96,
    explicitYaw: Math.PI,
    roofColor: '#7c2d12',
    accentColor: '#fdba74',
    npcName: 'Wirtin Hafen-Uschi',
    npcPortrait: 'hafenUschi',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Setz dich an den Tresen, Jungchen – Crewmitglied anheuern, Postzug-Tipp oder Bandenkampf!“',
    introMausi: '„Willkommen im Rostigen Anker! Bei Hafen-Uschi zählt Handschlag statt Schmiergeld!“',
  },
  // 13. polizei
  {
    id: 'polizei',
    name: 'Polizeirevier Ostbahnhof',
    shortName: 'Polizeirevier',
    shortLabel: 'Polizeirevier',
    emoji: '🚔',
    category: 'authority',
    district: 'Ostbahnhof',
    archRegion: 'munich',
    cx: 29.28,
    cy: 6.98,
    footprintW: 1.45,
    footprintD: 1.02,
    explicitYaw: -Math.PI / 2,
    roofColor: '#1d4ed8',
    accentColor: '#93c5fd',
    npcName: 'Kommissar Obermeier',
    npcPortrait: 'obermeier',
    bribeCost: 1650,
    bribable: true,
    introProllo: '„Grüß Gott auf dem Revier! Haben Sie etwa ein schlechtes Gewissen – oder eine Akte dabei?!“',
    introMausi: '„Ordnung muss sein in München – außer ein gewisses Flamingo-Polaroid taucht auf!“',
  },
  // 14. kredithai
  {
    id: 'kredithai',
    name: 'Kredithai & Inkasso „Don Luigi“',
    shortName: 'Kredithai',
    shortLabel: 'Kredithai',
    emoji: '💸',
    category: 'underworld',
    district: 'Hinterhof Ost',
    archRegion: 'munich',
    cx: 29.38,
    cy: 11.82,
    footprintW: 1.28,
    footprintD: 0.92,
    explicitYaw: Math.PI,
    roofColor: '#3f6212',
    accentColor: '#d9f99d',
    npcName: 'Don Luigi Inkasso',
    npcPortrait: 'donLuigi',
    bribeCost: 1450,
    bribable: true,
    introProllo: '„Kredit bis 10.000 € sofort auf die Kralle – und kein Wort über meinen Chihuahua!“',
    introMausi: '„Ciao Cara! Frisches Kapital für große Träume – wähl deine Kreditsumme flexibel!“',
  },
  // 15. braukueche (removed Heisen-Beppi from building title)
  {
    id: 'braukueche',
    name: 'Untergrund-Brauküche',
    shortName: 'Brauküche',
    shortLabel: 'Brauküche',
    emoji: '🧪',
    category: 'underworld',
    district: 'Industriegebiet Ost',
    archRegion: 'munich',
    cx: 29.42,
    cy: 13.08,
    footprintW: 1.38,
    footprintD: 0.96,
    explicitYaw: 0,
    roofColor: '#059669',
    accentColor: '#6ee7b7',
    npcName: 'Labor-Meister',
    npcPortrait: 'heisenBeppi',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Schutzbrille auf! Wenn der Backsteinschornstein dampft, brauen wir flüssiges Gold!“',
    introMausi: '„Präzision am Reaktor – ein falscher Handgriff und halb Giesing hustet!“',
  },
  // 16. festival
  {
    id: 'festival',
    name: 'Isle of Summer & Gleis 44',
    shortName: 'Festival',
    shortLabel: 'Festival',
    emoji: '🎪',
    category: 'event',
    district: 'Isarauen / Rave-Gelände',
    archRegion: 'munich',
    cx: 18.62,
    cy: 6.24,
    footprintW: 1.36,
    footprintD: 0.94,
    colliderW: 1.20,
    colliderD: 0.78,
    explicitYaw: Math.PI,
    roofColor: '#0891b2',
    accentColor: '#a5f3fc',
    npcName: 'Soso, Jakl & Chris',
    npcPortrait: 'soso',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Bass wummert an der Isar – Wimmel-Backstage, Jakls Drop oder der wilde Neon-Trip!“',
    introMausi: '„Glitzer im Gesicht und die halbe Crew am Start – feiert euch warm!“',
  },
  // 17. christiane — CRITICAL USER RULE: House/map label is 'Ladenburger Str. 80', person Christiane stays 'Christiane'!
  {
    id: 'christiane',
    name: 'Bei Christiane · Ladenburger Str. 80',
    shortName: 'Ladenburger Str. 80',
    shortLabel: 'Ladenburger Str. 80',
    addressLabel: 'Ladenburger Str. 80',
    emoji: '🎹',
    category: 'family',
    district: 'Heidelberg · Ladenburger Str. 80',
    archRegion: 'heidelberg',
    cx: 5.42,
    cy: 1.22,
    footprintW: 1.40,
    footprintD: 0.86,
    colliderW: 1.26,
    colliderD: 0.66,
    explicitYaw: 0,
    doorOffset: 0.44,
    roofColor: '#9333ea',
    accentColor: '#f3e8ff',
    npcName: 'Christiane',
    npcPortrait: 'christiane',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Hallo Tobi! Kaffee läuft schon – packst du kurz beim Klavier und der Wasserleitung mit an?“',
    introMausi: '„Schön, dass du in Heidelberg bist, mein Schatz! Kaffee steht schon am Flügel!“',
  },
  // 18. hunding -> Am Brunnenweg 2 (town road signs retain Deggendorf/Hunding/Allhartsmais)
  {
    id: 'hunding',
    name: 'Am Brunnenweg 2',
    shortName: 'Am Brunnenweg 2',
    shortLabel: 'Am Brunnenweg 2',
    emoji: '🌲',
    category: 'family',
    district: 'Bayerischer Wald',
    archRegion: 'deggendorf_wald',
    cx: 35.65,
    cy: 7.45,
    footprintW: 1.5,
    footprintD: 1.08,
    roofColor: '#15803d',
    accentColor: '#bbf7d0',
    npcName: 'Monika, Albert, Oma Thea & Patrick',
    npcPortrait: 'monika',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Servus Am Brunnenweg 2! Kühlschrank bei Monika, Oma Theas Fotoalbum oder Patrick am Eicher-Traktor!“',
    introMausi: '„Daheim Am Brunnenweg 2 – bereit für Oma Theas Fotoalbum, Monikas Kühlschrank oder Patricks Parcours?!“',
  },
  // 19. ayahuasca
  {
    id: 'ayahuasca',
    name: 'Schamanisches Ayahuasca- & Coaching-Retreat',
    shortName: 'Ayahuasca-Coaching',
    shortLabel: 'Ayahuasca-Coaching',
    emoji: '🌿',
    category: 'training',
    district: 'Barranco-Tal · Algarve',
    archRegion: 'tropics',
    cx: 34.48,
    cy: 18.95,
    footprintW: 1.32,
    footprintD: 0.96,
    explicitYaw: -Math.PI / 2,
    roofColor: '#16a34a',
    accentColor: '#fde047',
    npcName: 'Schamane Don Mateo',
    npcPortrait: 'donMateo',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Atme tief durch den Eukalyptus-Wind am Barranco, Amigo – hier wachsen Fokus, Charme und Kraft!“',
    introMausi: '„Willkommen über den Klippen von Barranco – dein Geist ist bereit für Höheres!“',
  },
  // 20. schmuggel_bucht -> Barranco Wohnwagen
  {
    id: 'schmuggel_bucht',
    name: 'Barranco Wohnwagen',
    shortName: 'Barranco Wohnwagen',
    shortLabel: 'Barranco Wohnwagen',
    emoji: '🏝️',
    category: 'underworld',
    district: 'Praia do Barranco',
    archRegion: 'tropics',
    cx: 12.15,
    cy: 20.12,
    footprintW: 1.42,
    footprintD: 0.9,
    explicitYaw: Math.PI,
    roofColor: '#0ea5e9',
    accentColor: '#fef08a',
    npcName: 'Hafen-Uschi',
    npcPortrait: 'hafenUschi',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Sonnenbrille auf am Barranco Wohnwagen! Schmuggelfahrt durch die Karibik-Lagune oder Bandenkampf!“',
    introMausi: '„Atlantik-Brandung am Wohnwagen, Küstenwache am Horizont – willkommen in Praia do Barranco!“',
  },
  // 21. airport_muc
  {
    id: 'airport_muc',
    name: 'Flughafen München',
    shortName: 'Flughafen MUC',
    shortLabel: 'Flughafen MUC',
    emoji: '✈️',
    category: 'airport',
    district: 'Erdinger Moos',
    archRegion: 'munich',
    cx: 13.55,
    cy: 14.12,
    footprintW: 1.72,
    footprintD: 1.12,
    explicitYaw: Math.PI,
    roofColor: '#0284c7',
    accentColor: '#f8fafc',
    npcName: 'Flugkapitän',
    npcPortrait: 'obermeier',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Bitte anschnallen – die Turbinen laufen warm für den nächsten Kurztrip!“',
    introMausi: '„Boarding am Gate – einmal Fernweh buchen oder flink durchs Terminal wuseln?“',
  },
  // 22. airport_ost
  {
    id: 'airport_ost',
    name: 'Flugplatz Deggendorf / Bayerischer Wald',
    shortName: 'Flugplatz Deggendorf',
    shortLabel: 'Flugplatz Deggendorf',
    emoji: '🛩️',
    category: 'airport',
    district: 'Deggendorf / Tor zum Wald',
    archRegion: 'deggendorf_wald',
    cx: 32.15,
    cy: 2.35,
    footprintW: 1.65,
    footprintD: 1.12,
    roofColor: '#0369a1',
    accentColor: '#e0f2fe',
    npcName: 'Buschpilot',
    npcPortrait: 'siggi',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Freie Sicht übers Deggendorfer Rathaus – steig ein in den Propeller-Flitzer!“',
    introMausi: '„Servus am Rollfeld! In fünf Minuten heben wir über den Baumwipfeln ab!“',
  },
  // 23. airport_sued
  {
    id: 'airport_sued',
    name: 'Küsten-Flugplatz Praia do Barranco',
    shortName: 'Flugplatz Süd',
    shortLabel: 'Flugplatz Süd',
    emoji: '🛫',
    category: 'airport',
    district: 'Praia do Barranco',
    archRegion: 'tropics',
    cx: 22.9,
    cy: 20.12,
    footprintW: 1.6,
    footprintD: 0.9,
    explicitYaw: Math.PI,
    roofColor: '#0d9488',
    accentColor: '#ccfbf1',
    npcName: 'Insel-Pilot',
    npcPortrait: 'donMateo',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Atlantikwind an der Piste über Barranco – bereit für den Rückflug nach München?“',
    introMausi: '„Pastel de Nata verputzt? Unser Küsten-Flieger rollt schon auf die Piste!“',
  },
  // 24. absteige_ost
  {
    id: 'absteige_ost',
    name: 'Pension „Ostbahnhof-Eck“',
    shortName: 'Absteige Ost',
    shortLabel: 'Absteige Ost',
    emoji: '🛏️',
    category: 'safehouse',
    district: 'Ostbahnhof-Hinterhof',
    archRegion: 'munich',
    cx: 29.38,
    cy: 9.52,
    footprintW: 1.24,
    footprintD: 0.82,
    explicitYaw: 0,
    roofColor: '#9a3412',
    accentColor: '#fed7aa',
    npcName: 'Pensionswirtin Erna',
    npcPortrait: 'hafenUschi',
    bribeCost: 0,
    bribable: false,
    introProllo: '„45 Mäuse bar, kein Meldezettel – nur leise sein wegen der dünnen Wand!“',
    introMausi: '„Knarrende Dielen, aber kein SEK-Beamter findet hier deine Schätze!“',
  },
  // 25. airbnb_glockenbach -> Airbnb & Therapie Glockenbach
  {
    id: 'airbnb_glockenbach',
    name: 'Airbnb & Therapie Glockenbach',
    shortName: 'Airbnb & Therapie Glockenbach',
    shortLabel: 'Airbnb & Therapie Glockenbach',
    emoji: '🏡',
    category: 'safehouse',
    district: 'Glockenbachviertel',
    archRegion: 'munich',
    cx: 13.85,
    cy: 5.15,
    footprintW: 1.18,
    footprintD: 0.84,
    explicitYaw: Math.PI / 2,
    roofColor: '#7c3aed',
    accentColor: '#ddd6fe',
    npcName: 'Praxis & Smart-Home Glockenbach',
    npcPortrait: 'alex',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Altbau-Versteck mitten im Glockenbach – Beute bunkern oder Gefühlsknoten am Eisberg entwirren!“',
    introMausi: '„Ruhige Praxis-Atmosphäre im Szeneviertel – bereit fürs Eisberg-Knoten-Rätsel?“',
  },
  // 26. airbnb_sued
  {
    id: 'airbnb_sued',
    name: 'Klippen-Airbnb „Quinta do Barranco“',
    shortName: 'Strand-Villa',
    shortLabel: 'Strand-Villa',
    emoji: '🏖️',
    category: 'safehouse',
    district: 'Praia do Barranco',
    archRegion: 'tropics',
    cx: 7.8,
    cy: 17.96,
    footprintW: 1.34,
    footprintD: 0.68,
    explicitYaw: 0,
    doorOffset: 0.5,
    roofColor: '#0284c7',
    accentColor: '#fef08a',
    npcName: 'Concierge Mateo Jr.',
    npcPortrait: 'donMateo',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Blick auf die goldenen Algarve-Klippen – hier liegt deine Beute wie im Paradies!“',
    introMausi: '„Atlantikrauschen auf der Terrasse und zehn geheime Fächer für eure Schätze!“',
  },
  // 27. spielplatz_westpark
  {
    id: 'spielplatz_westpark',
    name: 'Nachbarschafts-Spielplatz Westpark',
    shortName: 'Spielplatz West',
    shortLabel: 'Spielplatz West',
    emoji: '🛝',
    category: 'playground',
    district: 'Sendling-Westpark',
    archRegion: 'munich',
    cx: 1.50,
    cy: 6.05,
    footprintW: 1.28,
    footprintD: 0.92,
    explicitYaw: Math.PI / 2,
    roofColor: '#16a34a',
    accentColor: '#fde08a',
    npcName: 'Wachsame Park-Seniorin',
    npcPortrait: 'omaThea',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Vorsicht an der Rutsche – meine Handtasche schwingt schneller als dein Auto!“',
    introMausi: '„Unter meinen Adleraugen wird hier im Sandkasten kein Unfug getrieben!“',
  },
  // 28. spielplatz_bogenhausen
  {
    id: 'spielplatz_bogenhausen',
    name: 'Schickeria-Spielplatz Bogenhausen',
    shortName: 'Spielplatz Bogenh.',
    shortLabel: 'Spielplatz Bogenh.',
    emoji: '🎠',
    category: 'playground',
    district: 'Bogenhausen / Deggendorf-Route',
    archRegion: 'munich',
    cx: 31.35,
    cy: 9.65,
    footprintW: 1.3,
    footprintD: 0.9,
    explicitYaw: 0,
    roofColor: '#db2777',
    accentColor: '#fbcfe8',
    npcName: 'Park-Aufsicht & Nanny',
    npcPortrait: 'soso',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Finger weg vom Gold-Karussell – hier schaukelt Münchens feiner Nachwuchs!“',
    introMausi: '„Kaschmir-Mützen an der Wippe – und unsere Nannys haben alles scharf im Blick!“',
  },
  // 29. spielplatz_sued
  {
    id: 'spielplatz_sued',
    name: 'Strand- & Dünen-Spielplatz Barranco',
    shortName: 'Strand-Spielplatz',
    shortLabel: 'Strand-Spielplatz',
    emoji: '🏖️',
    category: 'playground',
    district: 'Praia do Barranco',
    archRegion: 'tropics',
    cx: 18.2,
    cy: 20.12,
    footprintW: 1.34,
    footprintD: 0.88,
    explicitYaw: Math.PI,
    roofColor: '#0d9488',
    accentColor: '#fde68a',
    npcName: 'Urlauber-Aufsicht',
    npcPortrait: 'hafenUschi',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Hinter meiner Sonnenbrille entgeht mir zwischen Surfbrett-Stand und Bucht gar nichts!“',
    introMausi: '„Verwöhnte Urlaubs-Kids vor den goldenen Klippen – bleib bloß unauffällig!“',
  },
  // 30. pfandhaus
  {
    id: 'pfandhaus',
    name: 'Pfandhaus, Blüten-Presse & Geldwäsche „Gold-Giesing“',
    shortName: 'Pfandhaus',
    shortLabel: 'Pfandhaus',
    emoji: '⚖️',
    category: 'underworld',
    district: 'Giesing / Isar',
    archRegion: 'munich',
    cx: 15.65,
    cy: 14.05,
    footprintW: 1.36,
    footprintD: 0.94,
    explicitYaw: Math.PI,
    roofColor: '#ca8a04',
    accentColor: '#fef08a',
    npcName: 'Hehler-Harry',
    npcPortrait: 'siggi',
    bribeCost: 790,
    bribable: true,
    introProllo: '„Schieb die heißen Scheine rüber – an der UV-Druckpresse wird alles blütenweiß!“',
    introMausi: '„Diskrete Quittung, frische Stempel-Presse – bei Hehler-Harry fragt keiner nach!“',
  },
  // 31. flohmarkt
  {
    id: 'flohmarkt',
    name: 'Isar-Flohmarkt & Autobörse',
    shortName: 'Flohmarkt',
    shortLabel: 'Flohmarkt',
    emoji: '🚐',
    category: 'market',
    district: 'Isarauen',
    archRegion: 'munich',
    cx: 26.15,
    cy: 7.65,
    footprintW: 1.36,
    footprintD: 0.92,
    explicitYaw: Math.PI / 2,
    roofColor: '#0f766e',
    accentColor: '#fbbf24',
    npcName: 'Trödel-König Beppo',
    npcPortrait: 'albert',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Servus an der Isar! Wendiger Suzuki Carry oder echte Vintage-Schätze zwischen den Ständen?“',
    introMausi: '„Zwischen Vinylkisten und Trödelständen wartet heute das große Schnäppchen!“',
  },
  // 32. cafe_schwabing -> Ganswoanders
  {
    id: 'cafe_schwabing',
    name: 'Ganswoanders',
    shortName: 'Ganswoanders',
    shortLabel: 'Ganswoanders',
    emoji: '🍕',
    category: 'social',
    district: 'München / Hexenhaus-Café',
    archRegion: 'munich',
    cx: 17.12,
    cy: 5.88,
    footprintW: 1.12,
    footprintD: 0.68,
    explicitYaw: -Math.PI * 0.5,
    roofColor: '#b45309',
    accentColor: '#fde68a',
    npcName: 'Ganswoanders-Crew',
    npcPortrait: 'carina',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Willkommen im verwunschenen Ganswoanders-Hexenhaus! Frische Holzofen-Pizza, Schach oder Erotik-Kreuzworträtsel?“',
    introMausi: '„Lichterketten zwischen Baumterrasse und Hexenhäusl – erst Pizza für 100 % HP oder ein freches Rätsel?“',
  },
  // 33. strand_waffen
  {
    id: 'strand_waffen',
    name: 'Strand-Arsenal „Barranco Boom“',
    shortName: 'Strand-Waffen',
    shortLabel: 'Strand-Waffen',
    emoji: '🏝️🔫',
    category: 'underworld',
    district: 'Praia do Barranco',
    archRegion: 'tropics',
    cx: 28.4,
    cy: 20.1,
    footprintW: 1.34,
    footprintD: 0.88,
    explicitYaw: Math.PI,
    roofColor: '#b91c1c',
    accentColor: '#fde047',
    npcName: 'Waffen-Viktor',
    npcPortrait: 'viktor',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Sonnenmilch drauf, Minigun raus – hier am Strand gibt’s die ganz schweren Kaliber!“',
    introMausi: '„Willkommen im Strand-Arsenal von Praia do Barranco! Katana, Railgun oder RPG – was darf’s sein?“',
  },
  // 34. helmut_huette -> IKEA-Filiale (Enlarged 3D blue-and-yellow box store on Northwest Plateau)
  {
    id: 'helmut_huette',
    name: 'IKEA-Filiale',
    shortName: 'IKEA-Filiale',
    shortLabel: 'IKEA-Filiale',
    emoji: '🛋️',
    category: 'endboss',
    isEndboss: true,
    district: 'Nordwest-Plateau',
    archRegion: 'munich',
    cx: 2.08,
    cy: 1.22,
    footprintW: 1.96,
    footprintD: 1.36,
    explicitYaw: 1.15,
    doorOffset: 0.84,
    roofColor: '#0058a3',
    wallColor: '#0058a3',
    accentColor: '#ffdb00',
    npcName: 'Helmut',
    npcPortrait: 'helmut',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Ab zwei Fähigkeiten auf 80 wartet Helmut draußen vor dem Eingang: Zeit für nen IKEA Einkauf!“',
    introMausi: '„Helmut winkt schon vor dem gelb-blauen Eingang – bereit für das große IKEA-Abenteuer?“',
  },
  // 35. werner_hof -> Werners Hof in Allhartsmais
  {
    id: 'werner_hof',
    name: 'Werners Hof',
    shortName: 'Werners Hof',
    shortLabel: 'Werners Hof',
    emoji: '📡',
    category: 'endboss',
    isEndboss: true,
    district: 'Allhartsmais',
    archRegion: 'forest',
    cx: 35.85,
    cy: 3.25,
    footprintW: 1.48,
    footprintD: 1.08,
    roofColor: '#78350f',
    wallColor: '#fef3c7',
    accentColor: '#38bdf8',
    npcName: 'Werner',
    npcPortrait: 'werner',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Aluhut sitzt, Werner schlurft durchs Haus – Zeit für einen Streich in Allhartsmais!“',
    introMausi: '„Beobachten, schleichen, Streiche kombinieren – bring Werner in seinem Haus zur Weißglut!“',
  },
  // 36. lotus_bistro
  {
    id: 'lotus_bistro',
    name: 'Asia-Bistro „Lotus-Glück“',
    shortName: 'Lotus-Bistro',
    shortLabel: 'Lotus-Bistro',
    emoji: '🍜',
    category: 'shop',
    isThemedShop: true,
    district: 'Sendling-Süd',
    archRegion: 'munich',
    cx: 10.85,
    cy: 10.88,
    footprintW: 1.24,
    footprintD: 0.88,
    explicitYaw: 0,
    color: '#dc2626',
    roofColor: '#b91c1c',
    accentColor: '#f97316',
    npcName: 'Meisterin Mai',
    npcPortrait: 'monika',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Dampfende Woks, eiskalter Matcha und 100 % vegane Glückskekse – garantierte Fischsaucen-Freiheit!“',
    introMausi: '„Frisch gerollt, knusprig serviert und mit echter Sendlinger Herzenswärme – was darf’s für euer Picknick sein?“',
  },
  // 37. atelier_rahmen
  {
    id: 'atelier_rahmen',
    name: 'Kunst-Atelier & Papeterie „Feder & Rahmen“',
    shortName: 'Feder & Rahmen',
    shortLabel: 'Feder & Rahmen',
    emoji: '🎨',
    category: 'shop',
    isThemedShop: true,
    district: 'Glockenbach',
    archRegion: 'munich',
    cx: 10.85,
    cy: 9.65,
    footprintW: 1.22,
    footprintD: 0.84,
    explicitYaw: Math.PI,
    color: '#7e22ce',
    roofColor: '#6b21a8',
    accentColor: '#a855f7',
    npcName: 'Galeristin Clara',
    npcPortrait: 'christiane',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Vom handgeschriebenen Liebesbrief bis zur geschweißten Einheitskugel – hier hat jede Romantik einen goldenen Rahmen!“',
    introMausi: '„Feinstes Büttenpapier und echte Galerie-Unikate – Kunst mit Herz und Logik!“',
  },
  // 38. casa_nata
  {
    id: 'casa_nata',
    name: 'Patisserie & Feinkost „Casa Nata“',
    shortName: 'Casa Nata',
    shortLabel: 'Casa Nata',
    emoji: '🥐',
    category: 'shop',
    isThemedShop: true,
    district: 'Glockenbach',
    archRegion: 'munich',
    cx: 13.75,
    cy: 10.85,
    footprintW: 1.24,
    footprintD: 0.86,
    explicitYaw: 0,
    color: '#c2410c',
    roofColor: '#b45309',
    accentColor: '#eab308',
    npcName: 'Bäckerin Sofia',
    npcPortrait: 'mausi',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Noch ofenwarm! Pastéis de Nata wie in Lagos, dunkle Pralinen und knusprige Pistazien-Törtchen!“',
    introMausi: '„Duftet nach Zimt, Vanille und Urlaub – die süßeste Abkürzung zu einem breiten Grinsen!“',
  },
  // 39. bahnwaerter_thiel
  {
    id: 'bahnwaerter_thiel',
    name: 'Bahnwärter Thiel',
    shortName: 'Bahnwärter Thiel',
    shortLabel: 'Bahnwärter Thiel',
    emoji: '🚂',
    category: 'culture',
    isExpansionLocation: true,
    district: 'Schlachthofviertel',
    archRegion: 'munich',
    cx: 10.85,
    cy: 14.1,
    footprintW: 1.46,
    footprintD: 1.04,
    explicitYaw: Math.PI,
    color: '#0f766e',
    roofColor: '#0d9488',
    accentColor: '#f472b6',
    npcName: 'Kulturwärter Leo',
    npcPortrait: 'jakl',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Zwischen U-Bahn-Waggon, Flohmarkt und bunten Containern – schnapp dir Pfandbons, Vinyl oder mal eine Wand neu an!“',
    introMausi: '„Kreativer Kultur-Spot im Schlachthofviertel: Lichterketten, Indie-Platten und beste Stimmung unter dem Waggon!“',
  },
  // 40. sonebite
  {
    id: 'sonebite',
    name: 'SoneBite',
    shortName: 'SoneBite Studio',
    shortLabel: 'SoneBite Studio',
    emoji: '🤸',
    category: 'training',
    isExpansionLocation: true,
    district: 'Schwabing',
    archRegion: 'munich',
    cx: 16.45,
    cy: 2.55,
    footprintW: 1.42,
    footprintD: 1.02,
    color: '#6d28d9',
    roofColor: '#7c3aed',
    accentColor: '#38bdf8',
    npcName: 'Coach Alina',
    npcPortrait: 'carina',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Schluss mit krummem Rücken – hier lernst du endlich saubere Handstände und lockere Moves!“',
    introMausi: '„Warmer Eichenparkett-Flow, klare Beats und jede Menge Körperspannung – bereit für die Session?“',
  },
  // 41. therme_erding (Expansion)
  {
    id: 'therme_erding',
    name: 'Therme Erding',
    shortName: 'Therme Erding',
    shortLabel: 'Therme Erding',
    emoji: '🌴',
    category: 'wellness',
    isExpansionLocation: true,
    district: 'Erding / Nordost',
    archRegion: 'munich',
    cx: 29.0,
    cy: 2.75,
    footprintW: 1.55,
    footprintD: 1.3,
    color: '#0369a1',
    roofColor: '#0284c7',
    accentColor: '#2dd4bf',
    npcName: 'Bademeister Schorsch',
    npcPortrait: 'albert',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Palmen, Glaskuppel, Rutschen und leider ein paar neugierige Spanner – hilf mir kurz, dann entspannst du wie im Urlaub!“',
    introMausi: '„Türkise Lagune, warmer Aufguss und Poolbar unter Palmen – hier lädt euer komplettes Team wieder auf 100 %!“',
  },
  // 42. pokecenter -> Pokécenter / Krankenhaus (Wave 2)
  {
    id: 'pokecenter',
    name: 'Pokécenter / Krankenhaus',
    shortName: 'Pokécenter',
    shortLabel: 'Pokécenter',
    emoji: '🏥',
    category: 'wellness',
    isExpansionLocation: true,
    district: 'München-Zentrum',
    archRegion: 'munich',
    cx: 12.15,
    cy: 5.06,
    footprintW: 1.30,
    footprintD: 0.88,
    explicitYaw: 0,
    color: '#ef4444',
    roofColor: '#dc2626',
    wallColor: '#f8fafc',
    accentColor: '#fca5a5',
    npcName: 'Schwester Joy & Notaufnahme',
    npcPortrait: 'carina',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Willkommen im Pokécenter & Klinikum! Gratis Vollheilung auf 100 HP, frisches Nasenspray oder steht auf dem Flur ein Rollstuhl unbeaufsichtigt?!“',
    introMausi: '„Einmal aufs Heilpult: Euer komplettes Team samt Crew und Pokémon strahlt sofort wieder mit 100 HP!“',
  },
  // 43. kredithai_2 -> Zweite Kreditstube (Wave 2 — allows Tobi & Anni to each own one simultaneously!)
  {
    id: 'kredithai_2',
    name: 'Kreditstube West „Don Matteo“',
    shortName: 'Kreditstube West',
    shortLabel: 'Kreditstube West',
    emoji: '💸',
    category: 'underworld',
    isExpansionLocation: true,
    district: 'Südhafen / Westend',
    archRegion: 'munich',
    cx: 6.45,
    cy: 14.08,
    footprintW: 1.28,
    footprintD: 0.90,
    explicitYaw: Math.PI,
    color: '#15803d',
    roofColor: '#166534',
    wallColor: '#1e293b',
    accentColor: '#4ade80',
    npcName: 'Don Matteo Inkasso',
    npcPortrait: 'donLuigi',
    bribeCost: 1450,
    bribable: true,
    introProllo: '„Willkommen in der Kreditstube West! Bis zu 10.000 € sofort bar auf die Hand – oder übernimmst du den Laden schuldenfrei?!“',
    introMausi: '„Buonasera im Südhafen! Flexibler Kredit bis 10.000 € oder eigene monatliche Unterwelt-Rendite!“',
  },
];

export const SPECIAL_BUILDINGS = SPECIAL_BUILDING_SPECS.map(buildPlacedBuilding);

// ---------------------------------------------------------------------------
// ALL 10 Panoramic Landmarks
// ---------------------------------------------------------------------------
const LANDMARK_SPECS = [
  {
    id: 'frauenkirche',
    name: 'Frauenkirche',
    shortName: 'Frauenkirche',
    region: 'munich',
    isLandmark: true,
    cx: 15.45,
    cy: 8.55,
    footprintW: 1.56,
    footprintD: 0.98,
    colliderW: 1.4,
    colliderD: 0.84,
    explicitYaw: 0,
    doorOffset: 0.64,
    height3D: 32,
    modelKey: 'landmark_frauenkirche',
  },
  {
    id: 'olympiaturm',
    name: 'Olympiaturm',
    shortName: 'Olympiaturm',
    region: 'munich',
    isLandmark: true,
    cx: 10.65,
    cy: 1.05,
    footprintW: 0.9,
    footprintD: 0.9,
    colliderW: 0.72,
    colliderD: 0.72,
    explicitYaw: 0,
    height3D: 48,
    modelKey: 'landmark_olympiaturm',
  },
  {
    id: 'siegestor',
    name: 'Siegestor',
    shortName: 'Siegestor',
    region: 'munich',
    isLandmark: true,
    isPassThroughArch: true,
    cx: 15.45,
    cy: 5.55,
    footprintW: 1.52,
    footprintD: 0.62,
    colliderW: 1.36,
    colliderD: 0.50,
    // Verified from public/assets/models/landmarks/siegestor.glb (size: [12.6, 14.1, 4.03]):
    // At yaw = 0, the triple arch spans East-West (X) across ludwig_blvd with traffic passing N-S (Z) through the central arch.
    explicitYaw: 0,
    height3D: 17.5,
    modelKey: 'landmark_siegestor',
  },
  {
    id: 'allianz_arena',
    name: 'Allianz Arena',
    shortName: 'Allianz Arena',
    region: 'munich',
    isLandmark: true,
    cx: 25.72,
    cy: 11.75,
    footprintW: 2.75,
    footprintD: 1.98,
    colliderW: 2.48,
    colliderD: 1.78,
    explicitYaw: Math.PI * 0.5,
    doorOffset: 1.02,
    height3D: 22,
    modelKey: 'landmark_allianz_arena',
  },
  {
    id: 'bmw_tower',
    name: 'BMW-Vierzylinder',
    shortName: 'BMW-Turm',
    region: 'munich',
    isLandmark: true,
    cx: 12.6,
    cy: 1.05,
    footprintW: 1.05,
    footprintD: 0.92,
    colliderW: 0.88,
    colliderD: 0.76,
    explicitYaw: 0,
    height3D: 30,
    modelKey: 'landmark_bmw_tower',
  },
  {
    id: 'deutsches_museum',
    name: 'Deutsches Museum',
    shortName: 'Deutsches Museum',
    region: 'munich',
    isLandmark: true,
    cx: 22.58,
    cy: 10.36,
    footprintW: 1.24,
    footprintD: 0.8,
    colliderW: 1.12,
    colliderD: 0.7,
    explicitYaw: Math.PI,
    height3D: 18,
    modelKey: 'landmark_deutsches_museum',
  },
  {
    id: 'swm_heizkraftwerk',
    name: 'SWM Heizkraftwerk Süd',
    shortName: 'SWM Kraftwerk',
    region: 'munich',
    isLandmark: true,
    cx: 17.5,
    cy: 14.12,
    footprintW: 1.38,
    footprintD: 0.9,
    colliderW: 1.22,
    colliderD: 0.78,
    explicitYaw: Math.PI,
    height3D: 26,
    modelKey: 'landmark_swm_heizkraftwerk',
  },
  {
    id: 'heidelberger_schloss',
    name: 'Heidelberger Schloss',
    shortName: 'Schloss Heidelberg',
    region: 'heidelberg',
    isLandmark: true,
    cx: 1.62,
    cy: 3.35,
    footprintW: 2.30,
    footprintD: 1.58,
    colliderW: 2.08,
    colliderD: 1.42,
    explicitYaw: Math.PI * 0.5,
    doorOffset: 0.94,
    height3D: 30,
    modelKey: 'landmark_heidelberger_schloss',
  },
  {
    id: 'rathaus_deggendorf',
    name: 'Rathaus Deggendorf',
    shortName: 'Rathaus Deggendorf',
    region: 'deggendorf_wald',
    isLandmark: true,
    cx: 31.35,
    cy: 6.1,
    footprintW: 1.25,
    footprintD: 0.95,
    colliderW: 1.08,
    colliderD: 0.82,
    explicitYaw: Math.PI,
    height3D: 21,
    modelKey: 'landmark_rathaus_deggendorf',
  },
  {
    id: 'barranco_sea_arch',
    name: 'Felsentor Praia do Barranco',
    shortName: 'Algarve Felsentor',
    region: 'algarve',
    isLandmark: true,
    isOffshore: true,
    cx: 6.2,
    cy: 22.45,
    footprintW: 1.9,
    footprintD: 1.1,
    colliderW: 1.6,
    colliderD: 0.9,
    explicitYaw: 0.15,
    height3D: 13,
    modelKey: 'landmark_barranco_sea_arch',
  },
];

export const LANDMARKS = LANDMARK_SPECS.map(buildPlacedBuilding);

// ---------------------------------------------------------------------------
// Collision-Free Placement Validator Helper for Houses, Row-Houses & Trees
// ---------------------------------------------------------------------------
function distToAnyRoad(wx, wy) {
  let min = Infinity;
  let nearest = null;
  for (const r of ROAD_SPLINES) {
    const p = projectPointToPolyline(wx, wy, r._table.points);
    const clearDist = p.dist - (r.halfWidth + r.sidewalkWidth);
    if (clearDist < min) {
      min = clearDist;
      nearest = { ...p, road: r, clearDist };
    }
  }
  return nearest;
}

function isNearDoorOrPortal(wx, wy, pad = 0.72) {
  for (const b of SPECIAL_BUILDINGS) {
    if (dist2D(wx, wy, b.doorX, b.doorY) < pad) return true;
  }
  for (const p of SUBWAY_PORTALS) {
    if (dist2D(wx, wy, p.x, p.y) < pad + 0.25) return true;
    if (dist2D(wx, wy, p.arrivalX, p.arrivalY) < pad + 0.15) return true;
  }
  return false;
}

function canPlaceBox(cx, cy, w, d, yaw, existingObbs, opts = {}) {
  const {
    padObb = 0.12,
    roadMargin = 0.08,
    waterMargin = 0.12,
    railMargin = 0.38,
    doorPad = 0.68,
    allowBeach = false,
    allowPlaza = false,
    region = null,
  } = opts;

  if (cx < 0.7 || cx > WORLD_UNITS_W - 0.7 || cy < 0.7 || cy > WORLD_UNITS_H - 0.7) return false;
  if (isPointInAnyWater(cx, cy, waterMargin)) return false;

  // Leave SW corner (x = 0.5..2.8, y = 12.6..14.9) as natural pine grove (pinienhain_sw)
  if (cx <= 2.95 && cy >= 12.45 && cy <= 15.05) return false;

  // Keep Heidelberg Schlosshügel plateau, castle axis & ramp corridor 100% open
  if (cx <= 4.35 && cy >= 1.85 && cy <= 4.85) return false;

  // Keep squeezed gap between sonebite (16.45, 2.55) and hotel (18.85, 2.95) free of filler houses
  if (cx >= 16.6 && cx <= 18.75 && cy >= 2.15 && cy <= 4.15) return false;

  // Keep Ludwigsbrücke West mainland approach & rail crossing free of filler houses
  if (cx >= 18.9 && cx <= 20.65 && cy >= 9.2 && cy <= 10.95) return false;

  // Keep Allianz Arena monumental stadium & Allianz-Stadionpark open
  if (cx >= 24.5 && cx <= 27.05 && cy >= 10.0 && cy <= 13.85) return false;

  // Keep TUM meadow flanks open (zero stray isolated house beside TUM)
  if (cx >= 11.4 && cx <= 14.9 && cy >= 1.7 && cy <= 3.35) return false;

  // Keep Spielplatz West Wendehammer turnaround clear
  if (dist2D(cx, cy, 2.75, 6.05) < 0.85) return false;

  const halfDiag = Math.hypot(w, d) * 0.5;
  const obb = createObb(cx, cy, w, d, yaw);

  // Check center + corners + edge midpoints against water, beach, plazas, parkPaths, bastions, roads+sidewalks & rail
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  const samplePts = [
    [cx, cy],
    [cx - w * 0.5 * cos - d * 0.5 * sin, cy + w * 0.5 * sin - d * 0.5 * cos],
    [cx + w * 0.5 * cos - d * 0.5 * sin, cy - w * 0.5 * sin - d * 0.5 * cos],
    [cx + w * 0.5 * cos + d * 0.5 * sin, cy - w * 0.5 * sin + d * 0.5 * cos],
    [cx - w * 0.5 * cos + d * 0.5 * sin, cy + w * 0.5 * sin + d * 0.5 * cos],
    [cx - w * 0.5 * cos, cy + w * 0.5 * sin],
    [cx + w * 0.5 * cos, cy - w * 0.5 * sin],
    [cx - d * 0.5 * sin, cy - d * 0.5 * cos],
    [cx + d * 0.5 * sin, cy + d * 0.5 * cos],
  ];
  for (let i = 0; i < samplePts.length; i++) {
    const [px, py] = samplePts[i];
    if (isPointInAnyWater(px, py, 0.06)) return false;
    if (!allowPlaza) {
      for (let pIdx = 0; pIdx < PLAZAS.length; pIdx++) {
        if (pointInPolygon(px, py, PLAZAS[pIdx])) return false;
      }
    }
    for (let ppIdx = 0; ppIdx < PARK_PATHS.length; ppIdx++) {
      const pp = PARK_PATHS[ppIdx];
      const ppp = projectPointToPolyline(px, py, pp.points);
      if (ppp.dist < (pp.width || 0.16) * 0.5 + 0.12) return false;
    }
    for (let bwIdx = 0; bwIdx < HEIDELBERG_BASTION_WALLS.length; bwIdx++) {
      const bw = HEIDELBERG_BASTION_WALLS[bwIdx];
      if (projectPointToPolyline(px, py, bw.points).dist < 0.16) return false;
    }
    if (!allowBeach && pointInPolygon(px, py, WATER_POLYGONS.crescentBeach)) return false;
    if (!allowBeach && pointInPolygon(px, py, WATER_POLYGONS.westSandSpit)) return false;
    for (let rIdx = 0; rIdx < ROAD_SPLINES.length; rIdx++) {
      const rd = ROAD_SPLINES[rIdx];
      const rp = projectPointToPolyline(px, py, rd._table.points);
      if (rp.dist < rd.halfWidth + rd.sidewalkWidth + Math.max(0.04, roadMargin)) return false;
    }
    const railProj = projectPointToPolyline(px, py, RAIL_SPLINE._table.points);
    if (railProj.dist < railMargin) return false;
  }

  // Require houses to sit strictly along drivable roads (and close [0.10, 0.34] front clearance in Bayerischer Wald!)
  const rNear = findNearestRoadProj(cx, cy, { excludeStairways: true, excludeBridges: false });
  if (!rNear || rNear.road.isBridge) return false;
  const rClearDist = rNear.dist - (rNear.road.halfWidth + rNear.road.sidewalkWidth);
  const frontClear = rClearDist - d * 0.5;
  if (region === 'deggendorf_wald' || rNear.road.id === 'bav_forest') {
    if (frontClear < 0.10 || frontClear > 0.34) return false;
  } else if (rClearDist > (allowPlaza ? 0.85 : 0.65) + d * 0.5) {
    return false;
  }

  // Keep special doors & subway portals open
  if (isNearDoorOrPortal(cx, cy, halfDiag * 0.55 + doorPad * 0.4)) return false;

  // Zero overlap against all existing OBBs (>= 0.24 clearance against SPECIAL_BUILDINGS & LANDMARKS!)
  for (let i = 0; i < existingObbs.length; i++) {
    const other = existingObbs[i];
    const isMajor = other.kind === 'building' || other.kind === 'landmark';
    const reqPad = isMajor ? Math.max(padObb, 0.24) : padObb;
    if (obbOverlap(obb, other, reqPad)) return false;
  }
  return true;
}

// ---------------------------------------------------------------------------
// Residential Houses (`Haus-Coup`) & Perimeter Row-Houses
// ---------------------------------------------------------------------------
const RESIDENTIAL_PROFILES = [
  { name: 'WG „Zur Pfandpyramide“', shortLabel: 'Pfand-WG', tier: 1, modelKey: 'house_munich_1' },
  { name: 'Souterrain von Hausmeister Grantler', shortLabel: 'Hausmeister-Eck', tier: 1, modelKey: 'house_munich_2' },
  { name: 'Altbau-Kemenate von Oma Liesl', shortLabel: 'Oma Liesl', tier: 1, modelKey: 'house_munich_3' },
  { name: 'Dachbude von Vinyl-Schorsch', shortLabel: 'Vinyl-Schorsch', tier: 1, modelKey: 'house_munich_1' },
  { name: 'Bastler-Wohnung von Dieter K.', shortLabel: 'Modellbahn-Dieter', tier: 1, modelKey: 'house_munich_2' },
  { name: 'Retro-Bude von Strick-Gerti', shortLabel: 'Strick-Gerti', tier: 1, modelKey: 'house_munich_3' },
  { name: 'Mini-Studio von Lisa-Sophie', shortLabel: 'Matcha-Studio', tier: 1, modelKey: 'house_row_altbau_1' },
  { name: 'Keller-Atelier von Sprüher-Fabi', shortLabel: 'Fabi-Atelier', tier: 1, modelKey: 'house_row_altbau_2' },
  { name: 'Stadthaus von Oberstudienrat Grantlhuber', shortLabel: 'Grantlhuber', tier: 2, modelKey: 'house_row_altbau_1' },
  { name: 'Altbau-Etage von Frau Stimme', shortLabel: 'Frau Stimme', tier: 2, modelKey: 'house_row_altbau_2' },
  { name: 'Gründerzeit-Loft von Start-up-Sören', shortLabel: 'Start-up-Sören', tier: 2, modelKey: 'house_munich_2' },
  { name: 'Maisonette von Sommelier Graf Cork', shortLabel: 'Graf Cork', tier: 2, modelKey: 'house_munich_3' },
  { name: 'Jugendstil-Wohnung von Steuer-Pfennig', shortLabel: 'Steuer-Pfennig', tier: 2, modelKey: 'house_row_altbau_1' },
  { name: 'Galerie-Etage von Baronin Beatrice', shortLabel: 'Baronin Beatrice', tier: 2, modelKey: 'house_row_altbau_2' },
  { name: 'Penthouse von Krypto-Kevin', shortLabel: 'Krypto-Kevin', tier: 3, modelKey: 'house_munich_1' },
  { name: 'Protz-Villa von Dr. Weiß', shortLabel: 'Villa Dr. Weiß', tier: 3, modelKey: 'house_munich_3' },
  { name: 'Sammler-Residenz von Galerie-Gustav', shortLabel: 'Galerie-Gustav', tier: 3, modelKey: 'house_row_altbau_1' },
  { name: 'Tech-Villa von Drohnen-Dorian', shortLabel: 'Drohnen-Dorian', tier: 3, modelKey: 'house_munich_2' },
];

const RESIDENTIAL_CANDIDATES = [
  // Munich Central / Schwabing / Sendling / Ost (stray isolated TUM meadow house removed; Autohaus-north explicitly faces sendling_north!)
  { cx: 10.85, cy: 5.2, region: 'munich', w: 0.88, d: 0.62, explicitYaw: 0 },
  { cx: 8.35, cy: 5.18, region: 'munich', w: 0.88, d: 0.64, explicitYaw: 0 },
  { cx: 7.45, cy: 9.5, region: 'munich', w: 0.86, d: 0.6 },
  { cx: 7.35, cy: 7.55, region: 'munich', w: 0.86, d: 0.6 },
  { cx: 5.45, cy: 7.55, region: 'munich', w: 0.88, d: 0.64 },
  { cx: 5.55, cy: 9.65, region: 'munich', w: 0.88, d: 0.64 },
  { cx: 5.55, cy: 10.9, region: 'munich', w: 0.88, d: 0.64 },
  { cx: 12.25, cy: 14.05, region: 'munich', w: 0.9, d: 0.66, explicitYaw: Math.PI },
  { cx: 29.02, cy: 5.92, region: 'munich', w: 0.86, d: 0.62 },
  { cx: 26.45, cy: 8.45, region: 'munich', w: 0.86, d: 0.6 },
  // Giesinger Wohnring (SE)
  { cx: 30.8, cy: 11.82, region: 'munich', w: 0.9, d: 0.66 },
  { cx: 32.15, cy: 11.92, region: 'munich', w: 0.9, d: 0.66 },
  { cx: 33.4, cy: 12.5, region: 'munich', w: 0.88, d: 0.64 },
  { cx: 32.1, cy: 13.28, region: 'munich', w: 0.9, d: 0.66 },
  { cx: 30.65, cy: 13.3, region: 'munich', w: 0.9, d: 0.66 },
  // Heidelberg (tidy Altstadt half-timbered home Dr. Buch seated level on HEIDELBERG_ALTSTADT_PLAZA facing Ladenburger Str.!)
  { cx: 4.06, cy: 1.44, region: 'heidelberg', w: 0.78, d: 0.54, explicitYaw: 0.38, allowPlaza: true },
  // Bayerischer Wald (every chalet sits close [0.10, 0.34] and parallel along bav_forest!)
  { cx: 30.84, cy: 4.82, region: 'deggendorf_wald', w: 0.86, d: 0.58 },
  { cx: 33.98, cy: 3.40, region: 'deggendorf_wald', w: 0.86, d: 0.58 },
  { cx: 35.25, cy: 5.21, region: 'deggendorf_wald', w: 0.86, d: 0.58 },
  { cx: 33.62, cy: 6.01, region: 'deggendorf_wald', w: 0.86, d: 0.58 },
  { cx: 33.62, cy: 8.60, region: 'deggendorf_wald', w: 0.86, d: 0.58 },
  { cx: 30.03, cy: 7.66, region: 'deggendorf_wald', w: 0.86, d: 0.58 },
  // Algarve north coastal bungalows (strictly dry between y≈17.38 shore and algarve_prom north sidewalk y=18.33!)
  { cx: 9.45, cy: 17.96, region: 'algarve', w: 0.88, d: 0.56, explicitYaw: 0 },
  { cx: 11.2, cy: 17.96, region: 'algarve', w: 0.88, d: 0.56, explicitYaw: 0 },
  { cx: 12.95, cy: 17.96, region: 'algarve', w: 0.88, d: 0.56, explicitYaw: 0 },
  { cx: 14.7, cy: 17.96, region: 'algarve', w: 0.88, d: 0.56, explicitYaw: 0 },
  { cx: 16.45, cy: 17.96, region: 'algarve', w: 0.88, d: 0.56, explicitYaw: 0 },
  { cx: 18.2, cy: 17.96, region: 'algarve', w: 0.88, d: 0.56, explicitYaw: 0 },
  { cx: 19.95, cy: 17.96, region: 'algarve', w: 0.88, d: 0.56, explicitYaw: 0 },
  { cx: 21.7, cy: 17.96, region: 'algarve', w: 0.88, d: 0.56, explicitYaw: 0 },
  { cx: 23.45, cy: 17.96, region: 'algarve', w: 0.88, d: 0.56, explicitYaw: 0 },
  { cx: 25.2, cy: 17.96, region: 'algarve', w: 0.88, d: 0.56, explicitYaw: 0 },
  { cx: 28.9, cy: 17.96, region: 'algarve', w: 0.88, d: 0.56, explicitYaw: 0 },
  { cx: 30.65, cy: 17.96, region: 'algarve', w: 0.88, d: 0.56, explicitYaw: 0 },
];

const ROW_HOUSE_CANDIDATES = [
  // Munich urban frontage blocks (zero TUM meadow houses, zero SW corner meadow houses, zero squeezed hotel/sonebite or stadium houses!)
  { cx: 6.45, cy: 9.65, region: 'munich', modelKey: 'house_munich_2', w: 0.86, d: 0.6 },
  { cx: 6.45, cy: 10.95, region: 'munich', modelKey: 'house_munich_3', w: 0.86, d: 0.6 },
  { cx: 5.55, cy: 12.75, region: 'munich', modelKey: 'house_row_altbau_2', w: 0.86, d: 0.6 },
  { cx: 5.82, cy: 14.08, region: 'munich', modelKey: 'house_munich_1', w: 0.86, d: 0.6 },
  // Giesinger Wohnring outer & inner frontage
  { cx: 32.55, cy: 9.95, region: 'munich', modelKey: 'house_munich_2', w: 0.88, d: 0.62 },
  { cx: 33.95, cy: 10.4, region: 'munich', modelKey: 'house_munich_3', w: 0.88, d: 0.62 },
  { cx: 35.48, cy: 11.7, region: 'munich', modelKey: 'house_row_altbau_1', w: 0.88, d: 0.62 },
  { cx: 35.52, cy: 13.05, region: 'munich', modelKey: 'house_row_altbau_2', w: 0.88, d: 0.62 },
  { cx: 34.85, cy: 14.35, region: 'munich', modelKey: 'house_munich_1', w: 0.88, d: 0.62 },
  { cx: 33.3, cy: 14.98, region: 'munich', modelKey: 'house_munich_2', w: 0.88, d: 0.62 },
  { cx: 31.6, cy: 15.02, region: 'munich', modelKey: 'house_munich_3', w: 0.88, d: 0.62 },
  { cx: 29.85, cy: 15.02, region: 'munich', modelKey: 'house_wald_chalet', w: 0.88, d: 0.62 },
  // Bayerischer Wald chalets (strictly close & parallel along bav_forest!)
  { cx: 32.48, cy: 4.68, region: 'deggendorf_wald', modelKey: 'house_wald_chalet', w: 0.86, d: 0.58 },
  { cx: 33.52, cy: 6.32, region: 'deggendorf_wald', modelKey: 'house_wald_chalet', w: 0.86, d: 0.58 },
  { cx: 33.78, cy: 8.50, region: 'deggendorf_wald', modelKey: 'house_wald_chalet', w: 0.86, d: 0.58 },
  { cx: 29.95, cy: 9.18, region: 'deggendorf_wald', modelKey: 'house_wald_chalet', w: 0.86, d: 0.58 },
  // Algarve north villas
  { cx: 10.32, cy: 17.96, region: 'algarve', modelKey: 'house_algarve_villa', w: 0.86, d: 0.56, explicitYaw: 0 },
  { cx: 12.08, cy: 17.96, region: 'algarve', modelKey: 'house_algarve_villa', w: 0.86, d: 0.56, explicitYaw: 0 },
  { cx: 13.82, cy: 17.96, region: 'algarve', modelKey: 'house_algarve_villa', w: 0.86, d: 0.56, explicitYaw: 0 },
  { cx: 15.58, cy: 17.96, region: 'algarve', modelKey: 'house_algarve_villa', w: 0.86, d: 0.56, explicitYaw: 0 },
  { cx: 17.32, cy: 17.96, region: 'algarve', modelKey: 'house_algarve_villa', w: 0.86, d: 0.56, explicitYaw: 0 },
  { cx: 19.08, cy: 17.96, region: 'algarve', modelKey: 'house_algarve_villa', w: 0.86, d: 0.56, explicitYaw: 0 },
  { cx: 20.82, cy: 17.96, region: 'algarve', modelKey: 'house_algarve_villa', w: 0.86, d: 0.56, explicitYaw: 0 },
  { cx: 22.58, cy: 17.96, region: 'algarve', modelKey: 'house_algarve_villa', w: 0.86, d: 0.56, explicitYaw: 0 },
  { cx: 24.32, cy: 17.96, region: 'algarve', modelKey: 'house_algarve_villa', w: 0.86, d: 0.56, explicitYaw: 0 },
  { cx: 29.78, cy: 17.96, region: 'algarve', modelKey: 'house_algarve_villa', w: 0.86, d: 0.56, explicitYaw: 0 },
];

const occupiedObbs = [
  ...SPECIAL_BUILDINGS.map((b) => b.obb),
  ...LANDMARKS.filter((l) => !l.isOffshore).map((l) => l.obb),
  ...SUBWAY_PORTALS.map((p) => p.obb),
];

const RESIDENTIAL_HOUSES = [];
let resIdx = 0;
const algarveProfiles = [
  { name: 'Casa Sangria am Strand', shortLabel: 'Casa Sangria', tier: 2, modelKey: 'house_algarve_villa' },
  { name: 'Villa Azulejo', shortLabel: 'Villa Azulejo', tier: 3, modelKey: 'house_algarve_villa' },
  { name: 'Bungalow „Onda Azul“', shortLabel: 'Onda Azul', tier: 2, modelKey: 'house_algarve_villa' },
];
const waldProfiles = [
  { name: 'Jäger-Häusl von Förster Sepp', shortLabel: 'Förster Sepp', tier: 2, modelKey: 'house_wald_chalet' },
  { name: 'Blockhütte von Schnitz-Xaver', shortLabel: 'Schnitz-Xaver', tier: 2, modelKey: 'house_wald_chalet' },
  { name: 'Holzhof von Sägewerk-Bertl', shortLabel: 'Sägewerk-Bertl', tier: 1, modelKey: 'house_wald_chalet' },
  { name: 'Moos-Stüberl von Kräuter-Resi', shortLabel: 'Kräuter-Resi', tier: 1, modelKey: 'house_wald_chalet' },
  { name: 'Forst-Kammer von Pilz-Pauli', shortLabel: 'Pilz-Pauli', tier: 1, modelKey: 'house_wald_chalet' },
  { name: 'Imker-Hüttn von Honig-Hannes', shortLabel: 'Honig-Hannes', tier: 2, modelKey: 'house_wald_chalet' },
];
const hdProfiles = [
  { name: 'Neckar-Erker von Dr. Buch', shortLabel: 'Dr. Buch', tier: 2, modelKey: 'house_heidelberg' },
  { name: 'Fachwerk-Häuschen von Wein-Willy', shortLabel: 'Wein-Willy', tier: 2, modelKey: 'house_heidelberg' },
  { name: 'Turmzimmer von Schach-Egon', shortLabel: 'Schach-Egon', tier: 2, modelKey: 'house_heidelberg' },
];

const profileCounters = { munich: 0, heidelberg: 0, deggendorf_wald: 0, algarve: 0 };

for (const c of RESIDENTIAL_CANDIDATES) {
  if (RESIDENTIAL_HOUSES.length >= 32) break;
  const nearest = findNearestRoadProj(c.cx, c.cy);
  const yaw =
    typeof c.explicitYaw === 'number'
      ? c.explicitYaw
      : nearest
        ? yawFacingPoint(c.cx, c.cy, nearest.x, nearest.y)
        : 0;
  if (
    !canPlaceBox(c.cx, c.cy, c.w, c.d, yaw, occupiedObbs, {
      padObb: 0.12,
      roadMargin: c.region === 'algarve' ? 0.04 : 0.08,
      waterMargin: c.region === 'algarve' ? 0.08 : 0.12,
      railMargin: 0.38,
      allowBeach: false,
      allowPlaza: Boolean(c.allowPlaza),
      region: c.region,
    })
  ) {
    continue;
  }
  const pool =
    c.region === 'algarve'
      ? algarveProfiles
      : c.region === 'deggendorf_wald'
        ? waldProfiles
        : c.region === 'heidelberg'
          ? hdProfiles
          : RESIDENTIAL_PROFILES;
  const p = pool[profileCounters[c.region] % pool.length];
  profileCounters[c.region]++;
  resIdx++;

  const fx = Math.sin(yaw);
  const fy = Math.cos(yaw);
  const doorX = Number((c.cx + fx * (c.d * 0.5 + 0.2)).toFixed(3));
  const doorY = Number((c.cy + fy * (c.d * 0.5 + 0.2)).toFixed(3));
  const houseId = `house_${c.region}_${resIdx}`;
  const obb = createObb(c.cx, c.cy, c.w, c.d, yaw, { id: houseId, kind: 'residential' });

  occupiedObbs.push(obb);
  RESIDENTIAL_HOUSES.push({
    houseId,
    id: houseId,
    name: p.name,
    shortLabel: p.shortLabel,
    tier: p.tier,
    modelKey: p.modelKey,
    region: c.region,
    wx: Number(c.cx.toFixed(3)),
    wy: Number(c.cy.toFixed(3)),
    yaw: Number(yaw.toFixed(4)),
    doorX,
    doorY,
    footprintW: c.w,
    footprintD: c.d,
    colliderW: c.w * 0.92,
    colliderD: c.d * 0.92,
    tileX: Math.floor(doorX),
    tileY: Math.floor(doorY),
    obb,
  });
}

const ROW_HOUSES = [];
let rowIdx = 0;
for (const c of ROW_HOUSE_CANDIDATES) {
  if (ROW_HOUSES.length >= 30) break;
  const nearest = findNearestRoadProj(c.cx, c.cy);
  const yaw =
    typeof c.explicitYaw === 'number'
      ? c.explicitYaw
      : nearest
        ? yawFacingPoint(c.cx, c.cy, nearest.x, nearest.y)
        : 0;
  if (
    !canPlaceBox(c.cx, c.cy, c.w, c.d, yaw, occupiedObbs, {
      padObb: 0.12,
      roadMargin: c.region === 'algarve' ? 0.04 : 0.08,
      waterMargin: c.region === 'algarve' ? 0.08 : 0.12,
      railMargin: 0.38,
      allowBeach: false,
      region: c.region,
    })
  ) {
    continue;
  }
  rowIdx++;
  const fx = Math.sin(yaw);
  const fy = Math.cos(yaw);
  const doorX = Number((c.cx + fx * (c.d * 0.5 + 0.2)).toFixed(3));
  const doorY = Number((c.cy + fy * (c.d * 0.5 + 0.2)).toFixed(3));
  const id = `row_${c.region}_${rowIdx}`;
  const obb = createObb(c.cx, c.cy, c.w, c.d, yaw, { id, kind: 'rowHouse' });
  occupiedObbs.push(obb);
  ROW_HOUSES.push({
    id,
    modelKey: c.modelKey,
    region: c.region,
    wx: Number(c.cx.toFixed(3)),
    wy: Number(c.cy.toFixed(3)),
    yaw: Number(yaw.toFixed(4)),
    doorX,
    doorY,
    tileX: Math.floor(doorX),
    tileY: Math.floor(doorY),
    footprintW: c.w,
    footprintD: c.d,
    colliderW: c.w * 0.92,
    colliderD: c.d * 0.92,
    obb,
  });
}

// Deterministic road frontage infill strictly along non-bridge, non-roundabout roads (clearDist <= 0.65)
const rowModelByRegion = {
  munich: ['house_munich_1', 'house_munich_2', 'house_munich_3', 'house_row_altbau_1', 'house_row_altbau_2'],
  heidelberg: ['house_heidelberg'],
  deggendorf_wald: ['house_wald_chalet'],
  algarve: ['house_algarve_villa'],
};
function inferRegion(wx, wy) {
  if (pointInPolygon(wx, wy, WATER_POLYGONS.algarveLand) || wy >= 17.5) return 'algarve';
  if (wx <= 6.8 && wy <= 4.9) return 'heidelberg';
  if (wx >= 27.6 && wy <= 10.9) return 'deggendorf_wald';
  return 'munich';
}
for (const road of ROAD_SPLINES) {
  if (
    road.isBridge ||
    road.isRoundabout ||
    road.isTrafficRing ||
    road.style === 'sand_road' ||
    road.style === 'cobble_street' ||
    road.id === 'ladenburger_str' ||
    road.id.startsWith('spur_')
  ) {
    continue;
  }
  const pts = road._table.points;
  const norms = road._table.normals;
  const isCountryRd = road.style === 'country';
  const bavForestRef = roadById('bav_forest');
  for (let idx = 2; idx < pts.length - 2; idx += 2) {
    if (RESIDENTIAL_HOUSES.length >= 32 && ROW_HOUSES.length >= 30) break;
    if (isCountryRd) {
      const s = road._table.lengths[idx] ?? 0;
      if (s < 1.55 || s > road._table.totalLength - 1.35) continue;
    }
    const p = pts[idx];
    const n = norms[idx];
    for (const sign of [1, -1]) {
      const wantRes = RESIDENTIAL_HOUSES.length < 32;
      const wantRow = ROW_HOUSES.length < 30;
      if (!wantRes && !wantRow) break;
      const w = wantRes ? 0.84 : 0.82;
      const d = 0.58;
      const off = road.halfWidth + road.sidewalkWidth + d * 0.5 + (isCountryRd ? 0.34 : 0.16);
      const cx = p.x + n.x * sign * off;
      const cy = p.y + n.y * sign * off;
      const reg = inferRegion(cx, cy);
      if (reg === 'heidelberg') continue; // Keep Heidelberg Altstadt uncluttered!
      if (reg === 'algarve' && cy > 18.45) continue; // Keep crescent beach & capes open!
      if (
        bavForestRef &&
        !isCountryRd &&
        projectPointToPolyline(cx, cy, bavForestRef._table.points).dist <
          bavForestRef.halfWidth + Math.hypot(w, d) * 0.5 + 0.24
      ) {
        continue;
      }
      const yaw = yawFacingPoint(cx, cy, p.x, p.y);
      if (RESIDENTIAL_HOUSES.some((rh) => dist2D(cx, cy, rh.doorX, rh.doorY) < 0.72)) continue;
      if (
        !canPlaceBox(cx, cy, w, d, yaw, occupiedObbs, {
          padObb: 0.14,
          roadMargin: reg === 'algarve' ? 0.04 : 0.08,
          waterMargin: reg === 'algarve' ? 0.08 : 0.12,
          railMargin: 0.38,
          allowBeach: false,
          region: reg,
        })
      ) {
        continue;
      }
      if (wantRes && (RESIDENTIAL_HOUSES.length <= ROW_HOUSES.length || !wantRow)) {
        const pool =
          reg === 'algarve'
            ? algarveProfiles
            : reg === 'deggendorf_wald'
              ? waldProfiles
              : reg === 'heidelberg'
                ? hdProfiles
                : RESIDENTIAL_PROFILES;
        const prof = pool[profileCounters[reg] % pool.length];
        profileCounters[reg]++;
        resIdx++;
        const fx = Math.sin(yaw);
        const fy = Math.cos(yaw);
        const doorX = Number((cx + fx * (d * 0.5 + 0.2)).toFixed(3));
        const doorY = Number((cy + fy * (d * 0.5 + 0.2)).toFixed(3));
        const houseId = `house_${reg}_${resIdx}`;
        const obb = createObb(cx, cy, w, d, yaw, { id: houseId, kind: 'residential' });
        occupiedObbs.push(obb);
        RESIDENTIAL_HOUSES.push({
          houseId,
          id: houseId,
          name: prof.name,
          shortLabel: prof.shortLabel,
          tier: prof.tier,
          modelKey: prof.modelKey,
          region: reg,
          wx: Number(cx.toFixed(3)),
          wy: Number(cy.toFixed(3)),
          yaw: Number(yaw.toFixed(4)),
          doorX,
          doorY,
          footprintW: w,
          footprintD: d,
          colliderW: w * 0.92,
          colliderD: d * 0.92,
          tileX: Math.floor(doorX),
          tileY: Math.floor(doorY),
          obb,
        });
      } else if (wantRow) {
        rowIdx++;
        const models = rowModelByRegion[reg] || rowModelByRegion.munich;
        const fx = Math.sin(yaw);
        const fy = Math.cos(yaw);
        const doorX = Number((cx + fx * (d * 0.5 + 0.2)).toFixed(3));
        const doorY = Number((cy + fy * (d * 0.5 + 0.2)).toFixed(3));
        const id = `row_${reg}_${rowIdx}`;
        const obb = createObb(cx, cy, w, d, yaw, { id, kind: 'rowHouse' });
        occupiedObbs.push(obb);
        ROW_HOUSES.push({
          id,
          modelKey: models[rowIdx % models.length],
          region: reg,
          wx: Number(cx.toFixed(3)),
          wy: Number(cy.toFixed(3)),
          yaw: Number(yaw.toFixed(4)),
          doorX,
          doorY,
          tileX: Math.floor(doorX),
          tileY: Math.floor(doorY),
          footprintW: w,
          footprintD: d,
          colliderW: w * 0.92,
          colliderD: d * 0.92,
          obb,
        });
      }
    }
  }
}

function getRegionForPoint(wx, wy) {
  if (pointInPolygon(wx, wy, WATER_POLYGONS.algarveLand) || wy >= 17.35) return 'algarve';
  if (wx <= 6.8 && wy <= 4.9) return 'heidelberg';
  if (wx >= 27.6 && wy <= 10.9) return 'deggendorf_wald';
  return 'munich';
}

// Prime heightField early so 3D doorElev / curbElev queries are exact during entrance construction
setHeightFieldBlueprint({
  tileSize3D: TILE_SIZE_3D,
  waterPolygons: WATER_POLYGONS,
  roadSplines: ROAD_SPLINES,
  railSpline: RAIL_SPLINE,
  plazas: PLAZAS,
  microPlateaus: MICRO_PLATEAUS,
  stairways3D: STAIRWAYS_3D,
});

// ---------------------------------------------------------------------------
// Modul 2.2: True Curved Short Spline House Driveways & Walkways
// Every building/house not seated inside a PLAZA gets a 9-point cubic Hermite/Bezier
// spline leaving the doorway perpendicular to the facade and arriving perpendicular
// at the exact outer road/sidewalk edge (dist === road.halfWidth + road.sidewalkWidth, <= 0.0005u!).
// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// v3.9 Modul 2: Real GLB door anchors of the 8 house models (measured from public/assets/models/houses/*.glb,
// GLB metres, bbox-centred). `halfX/halfZ` = half bbox, `doorCx` = door leaf centre (local +X), `wallZ` = front
// wall plane (+Z = house front), `stepOut` = depth of the built-in 2-step stone stoop in front of the wall.
// Used so every residential driveway starts exactly at the modelled front door instead of the parcel centre line.
// ---------------------------------------------------------------------------
export const HOUSE_GLB_DOOR_ANCHORS = Object.freeze({
  house_algarve_villa: { halfX: 4.15, halfZ: 3.987, doorCx: -1.628, wallZ: 2.342, stepOut: 0.81 },
  house_heidelberg: { halfX: 3.882, halfZ: 3.547, doorCx: -1.496, wallZ: 2.817, stepOut: 0.81 },
  house_munich_1: { halfX: 4.05, halfZ: 3.63, doorCx: -1.584, wallZ: 2.9, stepOut: 0.81 },
  house_munich_2: { halfX: 3.99, halfZ: 3.74, doorCx: -1.54, wallZ: 2.62, stepOut: 0.81 },
  house_munich_3: { halfX: 4.162, halfZ: 3.787, doorCx: -1.672, wallZ: 2.831, stepOut: 0.81 },
  house_row_altbau_1: { halfX: 6.191, halfZ: 3.787, doorCx: -3.48, wallZ: 2.831, stepOut: 0.81 },
  house_row_altbau_2: { halfX: 5.85, halfZ: 4.225, doorCx: -3.24, wallZ: 3.105, stepOut: 0.81 },
  house_wald_chalet: { halfX: 4.898, halfZ: 4.188, doorCx: -1.716, wallZ: 3.068, stepOut: 0.81 },
});

/**
 * World-space door anchor of a fitted house GLB (same uniform fit as `fitAndGroundGlb`: 94 % of the parcel,
 * min(scaleX, scaleZ)). Returns the wall threshold point, the front edge of the built-in stoop and the facing.
 */
export function getHouseGlbDoorAnchor(h) {
  const a = h && HOUSE_GLB_DOOR_ANCHORS[h.modelKey || 'house_munich_1'];
  if (!a || !Number.isFinite(h.wx) || !Number.isFinite(h.wy)) return null;
  const fw = h.footprintW || 0.92;
  const fd = h.footprintD || 0.7;
  const scaleM = Math.min((fw * TILE_SIZE_3D * 0.94) / (a.halfX * 2), (fd * TILE_SIZE_3D * 0.94) / (a.halfZ * 2));
  const sU = scaleM / TILE_SIZE_3D; // GLB metre -> world unit
  const yaw = h.yaw || 0;
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const toWorld = (lx, lz) => [h.wx + lx * cy + lz * sy, h.wy - lx * sy + lz * cy];
  const lx = a.doorCx * sU;
  const [wallX, wallY] = toWorld(lx, a.wallZ * sU);
  const [stepX, stepY] = toWorld(lx, (a.wallZ + a.stepOut) * sU);
  return { wallX, wallY, stepX, stepY, outX: sy, outY: cy, scaleU: sU };
}

function buildBuildingAprons() {
  const skipLandmarks = new Set([
    'frauenkirche',
    'olympiaturm',
    'bmw_tower',
    'heidelberger_schloss',
    'allianz_arena',
    'deutsches_museum',
  ]);
  const aprons = [];
  const addApron = (b, kind, width) => {
    const bid = b.id || b.houseId;
    const bCenterX = Number.isFinite(b.wx) ? b.wx : b.cx;
    const bCenterY = Number.isFinite(b.wy) ? b.wy : b.cy;
    // Houses: the driveway must start at the modelled GLB door (built-in 2-step stoop), not at the
    // parcel-centre approach point `b.doorX/doorY` (which sits ~2 m in front of the facade, laterally off the door).
    const glbDoor = kind === 'residential' || kind === 'rowHouse' ? getHouseGlbDoorAnchor(b) : null;
    const doorPtX = glbDoor ? glbDoor.stepX : b.doorX;
    const doorPtY = glbDoor ? glbDoor.stepY : b.doorY;
    const bDx = glbDoor ? -glbDoor.outX : bCenterX - b.doorX;
    const bDy = glbDoor ? -glbDoor.outY : bCenterY - b.doorY;
    const bLen = Math.hypot(bDx, bDy) || 1;
    const inX = bDx / bLen;
    const inY = bDy / bLen;
    const outX = -inX;
    const outY = -inY;

    let backX;
    let backY;
    if (glbDoor) {
      // Anchor backPt 0.02u behind the front wall plane, i.e. tucked under the GLB stoop & door threshold
      backX = Number((glbDoor.wallX + inX * 0.02).toFixed(4));
      backY = Number((glbDoor.wallY + inY * 0.02).toFixed(4));
    } else {
      // Anchor backPt 0.22u inside (doorX, doorY) (clamped <= 0.30u so it sits inside footprintD * 0.5)
      const halfFootD = (b.footprintD || b.colliderD || 0.7) * 0.5;
      const tuckIn = clamp(Math.max(0.22, bLen - halfFootD + 0.01), 0.22, 0.30);
      backX = Number((b.doorX + inX * tuckIn).toFixed(4));
      backY = Number((b.doorY + inY * tuckIn).toFixed(4));
    }

    // Skip any building whose door or threshold already sits inside a stone plaza
    if (
      PLAZAS.some(
        (plz) =>
          pointInPolygon(doorPtX, doorPtY, plz) ||
          pointInPolygon(backX, backY, plz) ||
          distanceToPolygonEdge(doorPtX, doorPtY, plz) <= 0.04
      )
    ) {
      return;
    }

    const nearest = findNearestRoadProj(doorPtX, doorPtY, {
      excludeStairways: true,
      excludeBridges: true,
    });
    if (!nearest) return;

    const swDist = (nearest.road.halfWidth || 0) + (nearest.road.sidewalkWidth || 0);
    const seedX = glbDoor || nearest.dist > 0.06 ? doorPtX : bCenterX;
    const seedY = glbDoor || nearest.dist > 0.06 ? doorPtY : bCenterY;
    const [frontX, frontY] = projectExactOuterRoadEdge(seedX, seedY, nearest.road, 0);

    // Road inward normal at exact outer edge (arriving perpendicular to the road/sidewalk edge)
    const curbProj = projectPointToPolyline(frontX, frontY, nearest.road._table.points);
    let toCenterX = curbProj.x - frontX;
    let toCenterY = curbProj.y - frontY;
    const tcLen = Math.hypot(toCenterX, toCenterY);
    const arriveDirX = tcLen > 1e-6 ? toCenterX / tcLen : outX;
    const arriveDirY = tcLen > 1e-6 ? toCenterY / tcLen : outY;

    const chord = Math.hypot(frontX - backX, frontY - backY);
    if (chord > 2.85) return;

    const backProj = projectPointToPolyline(backX, backY, nearest.road._table.points);
    const backClear = Math.max(0.04, backProj.dist - swDist);
    const h1 = Math.min(chord * 0.35, 0.68, Math.max(0.03, backClear * 0.72));
    const h2 = Math.min(chord * 0.35, 0.68);

    const p0 = [backX, backY];
    const p1 = [backX + outX * h1, backY + outY * h1];
    const p2 = [frontX - arriveDirX * h2, frontY - arriveDirY * h2];
    const p3 = [frontX, frontY];

    const segCount = 8;
    const splinePoints = [];
    for (let i = 0; i <= segCount; i++) {
      if (i === 0) {
        splinePoints.push([backX, backY]);
      } else if (i === segCount) {
        splinePoints.push([frontX, frontY]);
      } else {
        const pt = evalCubicBezier2D(p0, p1, p2, p3, i / segCount);
        splinePoints.push([Number(pt.x.toFixed(4)), Number(pt.y.toFixed(4))]);
      }
    }

    let arcLen = 0;
    let maxSegGrade = 0;
    for (let i = 1; i < splinePoints.length; i++) {
      const [ax, ay] = splinePoints[i - 1];
      const [bx, by] = splinePoints[i];
      const dU = Math.hypot(bx - ax, by - ay);
      arcLen += dU;
      if (dU * TILE_SIZE_3D >= 0.25) {
        const eA = getTerrainBaseElevation(ax, ay);
        const eB = getTerrainBaseElevation(bx, by);
        const g = Math.abs(eB - eA) / (dU * TILE_SIZE_3D);
        if (g > maxSegGrade) maxSegGrade = g;
      }
    }
    // Also check ~1.0m chord grade matching Modul 0.3 slopeLimitCheck
    const totalM = arcLen * TILE_SIZE_3D;
    if (totalM >= 0.4) {
      const eStart = getTerrainBaseElevation(backX, backY);
      const eEnd = getTerrainBaseElevation(frontX, frontY);
      const overallG = Math.abs(eEnd - eStart) / totalM;
      if (overallG > maxSegGrade) maxSegGrade = overallG;
    }

    const tuckEnd = [
      Number((frontX + arriveDirX * 0.06).toFixed(4)),
      Number((frontY + arriveDirY * 0.06).toFixed(4)),
    ];
    const tuckPoints = [...splinePoints, tuckEnd];
    const points = splinePoints.map(([px, py]) => ({ x: px, y: py }));

    const span = clamp(arcLen, 0.16, 2.85);
    const cx = Number(((backX + frontX) * 0.5).toFixed(4));
    const cy = Number(((backY + frontY) * 0.5).toFixed(4));
    const yaw = Number(yawFacingPoint(backX, backY, frontX, frontY).toFixed(4));

    const reg = b.region || b.archRegion || getRegionForPoint(cx, cy);
    let style = 'urban_stoop';
    if (reg === 'heidelberg' || nearest.road.style === 'cobble_street') {
      style = 'cobble_court';
    } else if (
      bid === 'autohaus' ||
      bid === 'mediamarkt' ||
      bid === 'braukueche' ||
      b.category === 'airport' ||
      nearest.road.id === 'bav_forest' ||
      (kind === 'residential' && b.tier === 3)
    ) {
      style = 'driveway';
    } else if (
      kind === 'residential' ||
      kind === 'rowHouse' ||
      b.category === 'home' ||
      b.category === 'family' ||
      b.category === 'safehouse'
    ) {
      style = 'steps_garden';
    }

    const hasSteps = maxSegGrade > 0.172;
    if (hasSteps) {
      style = 'stairway';
    }

    const doorElev = Number(getTerrainBaseElevation(doorPtX, doorPtY).toFixed(3));
    const curbBase = getTerrainBaseElevation(frontX, frontY);
    const curbElev = Number(
      (
        curbBase +
        (nearest.road.sidewalkWidth > 0 &&
        nearest.road.style !== 'country' &&
        nearest.road.style !== 'promenade' &&
        nearest.road.style !== 'sand_road'
          ? ELEVATION_SIDEWALK
          : 0)
      ).toFixed(3)
    );

    // Position front-yard accent metadata strictly near the house/property side (>= 0.24u clear of all roads/sidewalks!)
    const accentPt = evalCubicBezier2D(p0, p1, p2, p3, 0.26);
    const accentRoadInfo = distToAnyRoad(accentPt.x, accentPt.y);
    const safeForAccents =
      !hasSteps &&
      span >= 0.48 &&
      backClear >= 0.30 &&
      Boolean(accentRoadInfo && accentRoadInfo.clearDist >= 0.24);

    const hasGatePillars = Boolean(
      safeForAccents &&
        (style === 'cobble_court' || (style === 'steps_garden' && (kind === 'special' || (b.tier || 1) >= 2)))
    );
    const hasFrontHedge = Boolean(safeForAccents && style === 'steps_garden');
    const hasPlanters = Boolean(
      safeForAccents &&
        (style === 'urban_stoop' || style === 'cobble_court' || (style === 'steps_garden' && (b.tier || 1) >= 2))
    );
    const hasBollards = Boolean(safeForAccents && style === 'driveway' && kind === 'special');

    const surface =
      style === 'cobble_court'
        ? 'heidelberg_cobble'
        : nearest.road.id === 'bav_forest'
          ? 'fine_gravel'
          : style;

    aprons.push({
      id: `apron_${bid}`,
      buildingId: bid,
      roadId: nearest.road.id,
      kind,
      region: reg,
      style,
      surface,
      cx,
      cy,
      x: cx,
      y: cy,
      w: Number(width.toFixed(3)),
      d: Number(span.toFixed(3)),
      span: Number(span.toFixed(3)),
      mouthFlare: 1.38,
      yaw,
      backX,
      backY,
      doorX: glbDoor ? Number(doorPtX.toFixed(4)) : b.doorX,
      doorY: glbDoor ? Number(doorPtY.toFixed(4)) : b.doorY,
      // GLB houses already model a 2-step stone stoop at the door -> renderer must not add a second one
      glbDoorStoop: Boolean(glbDoor),
      frontX,
      frontY,
      roadX: frontX,
      roadY: frontY,
      curbX: frontX,
      curbY: frontY,
      connectionPoint: [frontX, frontY],
      splinePoints,
      points,
      tuckPoints,
      doorElev,
      curbElev,
      maxGrade: Number(maxSegGrade.toFixed(4)),
      hasSteps,
      isStairway: hasSteps,
      hasGatePillars,
      hasFrontHedge,
      hasPlanters,
      hasBollards,
      accentOffsetFromRoad: 0.26,
      accentX: Number(accentPt.x.toFixed(4)),
      accentY: Number(accentPt.y.toFixed(4)),
    });
  };
  for (const b of SPECIAL_BUILDINGS) addApron(b, 'special', 0.44);
  for (const l of LANDMARKS) {
    if (l.isPassThroughArch || l.isOffshore || skipLandmarks.has(l.id)) continue;
    addApron(l, 'landmark', 0.54);
  }
  for (const h of RESIDENTIAL_HOUSES) addApron(h, 'residential', 0.28);
  for (const h of ROW_HOUSES) addApron(h, 'rowHouse', 0.28);
  return aprons;
}

export const BUILDING_APRONS = buildBuildingAprons();
export const BUILDING_ENTRANCES = BUILDING_APRONS;

// ---------------------------------------------------------------------------
// Phase 4.1: Strictly Validated Garden Property Fences & Trimmed Boxwood Hedges
// Every segment is validated across 9 sample points (including all 5 quarter-points)
// for continuous clearDist >= 0.18 AND quantized 0.25-cell spatialField non-sidewalk/non-road!
// ---------------------------------------------------------------------------
function isFenceSegmentValid(x1, y1, x2, y2, ownerId, existingFences) {
  if (Math.hypot(x2 - x1, y2 - y1) < 0.22) return false;
  const mx = (x1 + x2) * 0.5;
  const my = (y1 + y2) * 0.5;
  for (let i = 0; i < existingFences.length; i++) {
    if (dist2D(mx, my, existingFences[i].cx, existingFences[i].cy) < 0.24) return false;
  }

  for (let k = 0; k <= 8; k++) {
    const t = k / 8;
    const px = x1 + (x2 - x1) * t;
    const py = y1 + (y2 - y1) * t;

    if (px < 0.55 || px > WORLD_UNITS_W - 0.55 || py < 0.55 || py > WORLD_UNITS_H - 0.55) {
      return false;
    }

    // 1) Continuous clearance >= 0.18 behind all widened Phase 1 sidewalks & roads
    const rNear = distToAnyRoad(px, py);
    if (!rNear || rNear.clearDist < 0.18) return false;

    // 2) Exact 0.25x0.25 spatialField cell center check so spatialField.isOnRoad / isSidewalk is guaranteed false!
    const cellX = (Math.floor(px / 0.25) + 0.5) * 0.25;
    const cellY = (Math.floor(py / 0.25) + 0.5) * 0.25;
    const rCell = distToAnyRoad(cellX, cellY);
    if (!rCell || rCell.clearDist < 0.03) return false;

    // 3) Clear of all stone plazas (both exact & 0.25 cell)
    for (let pIdx = 0; pIdx < PLAZAS.length; pIdx++) {
      const plz = PLAZAS[pIdx];
      if (
        pointInPolygon(px, py, plz) ||
        pointInPolygon(cellX, cellY, plz) ||
        distanceToPolygonEdge(px, py, plz) < 0.16
      ) {
        return false;
      }
    }

    // 4) Clear of S-Bahn rail (>= 0.48), water (>= 0.20), beaches & park paths
    if (projectPointToPolyline(px, py, RAIL_SPLINE._table.points).dist < 0.48) return false;
    if (isPointInAnyWater(px, py, 0.20)) return false;
    if (pointInPolygon(px, py, WATER_POLYGONS.crescentBeach)) return false;
    if (pointInPolygon(px, py, WATER_POLYGONS.westSandSpit)) return false;
    for (let ppIdx = 0; ppIdx < PARK_PATHS.length; ppIdx++) {
      const pp = PARK_PATHS[ppIdx];
      if (projectPointToPolyline(px, py, pp.points).dist < (pp.width || 0.16) * 0.5 + 0.16) {
        return false;
      }
    }

    // 5) Clear of all special building doors, subway portals & residential front doors (>= 0.56)
    if (isNearDoorOrPortal(px, py, 0.58)) return false;
    for (let hIdx = 0; hIdx < RESIDENTIAL_HOUSES.length; hIdx++) {
      const rh = RESIDENTIAL_HOUSES[hIdx];
      if (dist2D(px, py, rh.doorX, rh.doorY) < 0.56) return false;
    }

    // 6) Never cut through another building OBB
    for (let oIdx = 0; oIdx < occupiedObbs.length; oIdx++) {
      const obb = occupiedObbs[oIdx];
      if (obb.id === ownerId) continue;
      if (obbContainsPoint(obb, px, py, 0.06)) return false;
    }
  }
  return true;
}

function buildPropertyFences() {
  const fences = [];
  const candidates = [...RESIDENTIAL_HOUSES, ...ROW_HOUSES];
  for (let idx = 0; idx < candidates.length; idx++) {
    const h = candidates[idx];
    const yaw = h.yaw || 0;
    const ux = Math.cos(yaw);
    const uy = -Math.sin(yaw);
    const vx = Math.sin(yaw);
    const vy = Math.cos(yaw);

    const sideOut = h.footprintW * 0.5 + 0.10;
    const backOut = h.footprintD * 0.5 + 0.24;
    const frontV = h.footprintD * 0.06; // stops behind front facade, >= 0.65 clear of front door & sidewalk!

    const toWorld = (u, v) => [h.wx + ux * u + vx * v, h.wy + uy * u + vy * v];
    const pFL = toWorld(-sideOut, frontV);
    const pBL = toWorld(-sideOut, -backOut);
    const pBR = toWorld(sideOut, -backOut);
    const pFR = toWorld(sideOut, frontV);

    const preferHedge =
      h.region === 'algarve' ||
      (h.tier === 3 && idx % 2 === 0) ||
      (String(h.modelKey || '').includes('altbau') && idx % 2 === 1);
    const sideKind = preferHedge ? 'trimmed_hedge' : 'picket_fence';
    const backKind =
      h.region === 'algarve'
        ? 'trimmed_hedge'
        : idx % 3 === 1
          ? 'trimmed_hedge'
          : 'picket_fence';

    const segSpecs = [
      { a: pFL, b: pBL, kind: sideKind, side: 'left' },
      { a: pBL, b: pBR, kind: backKind, side: 'back' },
      { a: pBR, b: pFR, kind: sideKind, side: 'right' },
    ];

    const validSegs = [];
    for (const seg of segSpecs) {
      const [x1, y1] = seg.a;
      const [x2, y2] = seg.b;
      if (!isFenceSegmentValid(x1, y1, x2, y2, h.id, [...fences, ...validSegs])) continue;
      validSegs.push({
        houseId: h.id,
        side: seg.side,
        kind: seg.kind,
        modelKey: seg.kind === 'picket_fence' ? 'sp_picket_fence' : 'sp_trimmed_hedge',
        region: h.region,
        x1: Number(x1.toFixed(3)),
        y1: Number(y1.toFixed(3)),
        x2: Number(x2.toFixed(3)),
        y2: Number(y2.toFixed(3)),
        start: [Number(x1.toFixed(3)), Number(y1.toFixed(3))],
        end: [Number(x2.toFixed(3)), Number(y2.toFixed(3))],
        cx: Number(((x1 + x2) * 0.5).toFixed(3)),
        cy: Number(((y1 + y2) * 0.5).toFixed(3)),
        length: Number(Math.hypot(x2 - x1, y2 - y1).toFixed(3)),
        yaw: Number(Math.atan2(x2 - x1, y2 - y1).toFixed(4)),
        height: seg.kind === 'picket_fence' ? 0.95 : 1.05,
      });
    }
    // Require at least 2 connected sides (left+back, right+back, or full U); never emit lone orphan segments!
    const hasBack = validSegs.some((s) => s.side === 'back');
    if (validSegs.length < 2 || !hasBack) continue;
    for (const s of validSegs) {
      fences.push({ id: `fence_${fences.length + 1}`, ...s });
    }
  }
  return fences;
}

export const PROPERTY_FENCES = buildPropertyFences();

// ---------------------------------------------------------------------------
// Trees, Palms, Street Furniture, SimplePoly Park Furniture & Docks/Piers
// ---------------------------------------------------------------------------
const rng = makeSeededRng(36002026);
const TREES = [];
const STREET_FURNITURE = [];
export const PARK_FURNITURE = [];

function isNearPropertyFence(x, y, pad = 0.16) {
  for (let i = 0; i < PROPERTY_FENCES.length; i++) {
    const f = PROPERTY_FENCES[i];
    const dx = f.x2 - f.x1;
    const dy = f.y2 - f.y1;
    const lenSq = dx * dx + dy * dy;
    const t = lenSq > 1e-9 ? clamp(((x - f.x1) * dx + (y - f.y1) * dy) / lenSq, 0, 1) : 0;
    if (dist2D(x, y, f.x1 + dx * t, f.y1 + dy * t) < pad) return true;
  }
  return false;
}

function canPlaceCircle(x, y, r, extraPad = 0.08, { allowBeach = false } = {}) {
  if (x < 0.45 || x > WORLD_UNITS_W - 0.45 || y < 0.45 || y > WORLD_UNITS_H - 0.45) return false;
  if (isPointInAnyWater(x, y, r + 0.14)) return false;
  if (pointInPolygon(x, y, OLYMPIA_TENT_EXCLUSION_POLY)) return false;
  for (let pIdx = 0; pIdx < PLAZAS.length; pIdx++) {
    if (pointInPolygon(x, y, PLAZAS[pIdx])) return false;
  }
  for (let bIdx = 0; bIdx < PARK_OVERLOOK_BAYS.length; bIdx++) {
    if (obbContainsPoint(PARK_OVERLOOK_BAYS[bIdx].obb, x, y, r + 0.12)) return false;
  }
  // Keep Schloss Heidelberg eastern forecourt, bastion walls & grand staircase sightlines unobstructed
  if (x >= 2.25 && x <= 4.38 && y >= 2.40 && y <= 4.10) return false;
  if (!allowBeach && pointInPolygon(x, y, WATER_POLYGONS.crescentBeach)) return false;
  if (!allowBeach && pointInPolygon(x, y, WATER_POLYGONS.westSandSpit)) return false;

  for (let ppIdx = 0; ppIdx < PARK_PATHS.length; ppIdx++) {
    const pp = PARK_PATHS[ppIdx];
    if (projectPointToPolyline(x, y, pp.points).dist < (pp.width || 0.16) * 0.5 + r + 0.12) {
      return false;
    }
  }
  for (let stIdx = 0; stIdx < STAIRWAYS_3D.length; stIdx++) {
    const st = STAIRWAYS_3D[stIdx];
    if (projectPointToPolyline(x, y, st.points).dist < st.halfWidth + r + 0.16) {
      return false;
    }
  }
  for (let bwIdx = 0; bwIdx < HEIDELBERG_BASTION_WALLS.length; bwIdx++) {
    const bw = HEIDELBERG_BASTION_WALLS[bwIdx];
    if (projectPointToPolyline(x, y, bw.points).dist < r + 0.18) {
      return false;
    }
  }
  for (let apIdx = 0; apIdx < BUILDING_APRONS.length; apIdx++) {
    const ap = BUILDING_APRONS[apIdx];
    if (ap.points?.length > 1 && projectPointToPolyline(x, y, ap.points).dist < ap.w * 0.5 + r + 0.10) {
      return false;
    }
  }

  const rInfo = distToAnyRoad(x, y);
  if (rInfo && rInfo.clearDist < r + extraPad) return false;

  const railProj = projectPointToPolyline(x, y, RAIL_SPLINE._table.points);
  if (railProj.dist < r + 0.34) return false;

  if (isNearDoorOrPortal(x, y, r + 0.48)) return false;
  if (isNearPropertyFence(x, y, r + 0.14)) return false;

  for (let i = 0; i < occupiedObbs.length; i++) {
    if (obbContainsPoint(occupiedObbs[i], x, y, r + extraPad)) return false;
  }
  for (let i = 0; i < TREES.length; i++) {
    if (dist2D(x, y, TREES[i].x, TREES[i].y) < r + TREES[i].radius + 0.12) return false;
  }
  return true;
}

// Curated SimplePoly Urban Park Furniture placed before random trees so key park vistas stay crisp!
const PARK_FURNITURE_CANDIDATES = [
  // 1) Olympiapark Promenade, Level Pergola Hilltop, Campus Plaza & Paved Olympiasee Overlook Bay
  { modelKey: 'sp_pergola_gazebo', x: 8.72, y: 1.04, yaw: 0, radius: 0.28, solid: true, parkId: 'olympiapark' },
  { modelKey: 'sp_flowerbed_round', x: 8.08, y: 1.04, yaw: 0, radius: 0.20, solid: false, parkId: 'olympiapark' },
  { modelKey: 'sp_flowerbed_round', x: 9.36, y: 1.04, yaw: 0.25, radius: 0.20, solid: false, parkId: 'olympiapark' },
  { modelKey: 'sp_flowerbed_round', x: 11.62, y: 0.78, yaw: 0, radius: 0.18, solid: false, parkId: 'olympiapark', allowPlazaEdge: true },
  { modelKey: 'sp_flowerbed_round', x: 11.62, y: 1.32, yaw: 0.2, radius: 0.18, solid: false, parkId: 'olympiapark', allowPlazaEdge: true },
  { modelKey: 'sp_park_bench', x: 11.62, y: 1.05, yaw: Math.PI * 0.5, radius: 0.12, solid: false, parkId: 'olympiapark', allowPlazaEdge: true },
  { modelKey: 'sp_park_lamp', x: 11.46, y: 0.72, yaw: 0, radius: 0.07, solid: false, parkId: 'olympiapark', allowPlazaEdge: true },
  { modelKey: 'sp_park_lamp', x: 11.46, y: 1.38, yaw: 0, radius: 0.07, solid: false, parkId: 'olympiapark', allowPlazaEdge: true },
  { modelKey: 'sp_park_lamp', x: 7.78, y: 1.82, yaw: 0, radius: 0.07, solid: false, parkId: 'olympiapark' },
  { modelKey: 'sp_park_lamp', x: 9.75, y: 1.50, yaw: 0, radius: 0.07, solid: false, parkId: 'olympiapark' },
  { modelKey: 'sp_drinking_fountain', x: 7.46, y: 1.98, yaw: -0.6, radius: 0.12, solid: true, parkId: 'olympiapark' },

  // 2) Westpark Lake Loop (benches/bins/lamps on bay_westpark_pond & bay_westpark_south come from PARK_OVERLOOK_BAYS!)
  { modelKey: 'sp_pergola_gazebo', x: 0.85, y: 7.05, yaw: Math.PI * 0.35, radius: 0.28, solid: true, parkId: 'westpark' },
  { modelKey: 'sp_flowerbed_round', x: 2.35, y: 8.85, yaw: 0, radius: 0.20, solid: false, parkId: 'westpark' },
  { modelKey: 'sp_flowerbed_rect', x: 3.18, y: 8.72, yaw: -0.15, radius: 0.22, solid: false, parkId: 'westpark' },
  { modelKey: 'sp_park_lamp', x: 1.22, y: 8.58, yaw: 0, radius: 0.07, solid: false, parkId: 'westpark' },
  { modelKey: 'sp_park_lamp', x: 3.22, y: 6.62, yaw: 0, radius: 0.07, solid: false, parkId: 'westpark' },
  { modelKey: 'sp_drinking_fountain', x: 1.85, y: 6.52, yaw: 0, radius: 0.12, solid: true, parkId: 'westpark' },

  // 3) Schlossgarten Heidelberg, Dead-Level Schlosshof & Helmut Terrace (bench bay_spielplatz_west comes from PARK_OVERLOOK_BAYS!)
  { modelKey: 'sp_flowerbed_round', x: 3.06, y: 2.75, yaw: 0, radius: 0.18, solid: false, parkId: 'heidelberg_garden', allowPlazaEdge: true },
  { modelKey: 'sp_flowerbed_round', x: 3.06, y: 3.95, yaw: 0, radius: 0.18, solid: false, parkId: 'heidelberg_garden', allowPlazaEdge: true },
  { modelKey: 'sp_park_lamp', x: 2.68, y: 2.75, yaw: 0, radius: 0.07, solid: false, parkId: 'heidelberg_garden', allowPlazaEdge: true },
  { modelKey: 'sp_park_lamp', x: 2.68, y: 3.95, yaw: 0, radius: 0.07, solid: false, parkId: 'heidelberg_garden', allowPlazaEdge: true },
  { modelKey: 'sp_park_lamp', x: 2.46, y: 1.72, yaw: 0, radius: 0.07, solid: false, parkId: 'heidelberg_garden', allowPlazaEdge: true },
  { modelKey: 'sp_park_lamp', x: 2.94, y: 1.22, yaw: 0, radius: 0.07, solid: false, parkId: 'heidelberg_garden', allowPlazaEdge: true },

  // 4) Isarauen Riverside Parks (bay_isarauen_west comes from PARK_OVERLOOK_BAYS!)
  { modelKey: 'sp_park_lamp', x: 25.40, y: 1.95, yaw: 0, radius: 0.07, solid: false, parkId: 'isarauen_east' },
  { modelKey: 'sp_flowerbed_round', x: 25.55, y: 4.05, yaw: 0, radius: 0.18, solid: false, parkId: 'isarauen_east' },

  // 5) Allianz-Stadionpark & Esplanade + Transit Bus Shelters (bay_allianz_park_1 comes from PARK_OVERLOOK_BAYS!)
  { modelKey: 'sp_flowerbed_rect', x: 26.82, y: 10.68, yaw: Math.PI * 0.5, radius: 0.20, solid: false, parkId: 'allianz_stadionpark', allowPlazaEdge: true },
  { modelKey: 'sp_flowerbed_rect', x: 26.82, y: 12.82, yaw: Math.PI * 0.5, radius: 0.20, solid: false, parkId: 'allianz_stadionpark', allowPlazaEdge: true },
  { modelKey: 'sp_park_bollard', x: 26.94, y: 11.08, yaw: 0, radius: 0.06, solid: false, parkId: 'allianz_stadionpark', allowPlazaEdge: true },
  { modelKey: 'sp_park_bollard', x: 26.94, y: 12.42, yaw: 0, radius: 0.06, solid: false, parkId: 'allianz_stadionpark', allowPlazaEdge: true },
  { modelKey: 'sp_pergola_gazebo', x: 25.55, y: 13.72, yaw: 0, radius: 0.28, solid: true, parkId: 'allianz_stadionpark' },
  { modelKey: 'sp_drinking_fountain', x: 25.55, y: 14.24, yaw: Math.PI, radius: 0.12, solid: true, parkId: 'allianz_stadionpark' },
  { modelKey: 'sp_park_lamp', x: 25.15, y: 14.12, yaw: 0, radius: 0.07, solid: false, parkId: 'allianz_stadionpark' },
  { modelKey: 'sp_bus_shelter', x: 26.80, y: 13.98, yaw: Math.PI * 0.5, radius: 0.18, solid: true, parkId: 'allianz_stadionpark', allowNearSidewalk: true },
  { modelKey: 'sp_bus_shelter', x: 8.62, y: 3.52, yaw: 0, radius: 0.18, solid: true, parkId: 'olympiapark', allowNearSidewalk: true },
];

for (const cand of PARK_FURNITURE_CANDIDATES) {
  const {
    x,
    y,
    radius = 0.14,
    allowPlazaEdge = false,
    allowNearSidewalk = false,
    onOverlookBay = false,
    bayId = null,
  } = cand;
  if (x < 0.5 || x > WORLD_UNITS_W - 0.5 || y < 0.5 || y > WORLD_UNITS_H - 0.5) continue;
  if (isPointInAnyWater(x, y, onOverlookBay ? 0.04 : radius + 0.12)) continue;
  if (pointInPolygon(x, y, OLYMPIA_TENT_EXCLUSION_POLY)) continue;
  if (!allowPlazaEdge && PLAZAS.some((plz) => pointInPolygon(x, y, plz))) continue;
  const rInfo = distToAnyRoad(x, y);
  const minRoadClr = cand.solid
    ? Math.max(radius + 0.04, 0.08)
    : allowNearSidewalk || allowPlazaEdge
      ? 0.04
      : radius + 0.08;
  if (rInfo && rInfo.clearDist < minRoadClr) continue;
  if (projectPointToPolyline(x, y, RAIL_SPLINE._table.points).dist < radius + 0.40) continue;
  if (isNearDoorOrPortal(x, y, radius + 0.45)) continue;
  if (isNearPropertyFence(x, y, radius + 0.12)) continue;
  if (occupiedObbs.some((o) => obbContainsPoint(o, x, y, radius + 0.12))) continue;
  if (HEIDELBERG_BASTION_WALLS.some((bw) => projectPointToPolyline(x, y, bw.points).dist < radius + 0.12)) {
    continue;
  }
  if (STAIRWAYS_3D.some((st) => projectPointToPolyline(x, y, st.points).dist < st.halfWidth + radius + 0.10)) {
    continue;
  }
  const minPathClear = onOverlookBay ? 0.05 : radius * 0.5;
  if (
    PARK_PATHS.some(
      (pp) => projectPointToPolyline(x, y, pp.points).dist < (pp.width || 0.16) * 0.5 + minPathClear
    )
  ) {
    continue;
  }
  if (
    PARK_FURNITURE.some((pf) => {
      const reqDist = onOverlookBay && pf.onOverlookBay ? 0.15 : radius + pf.radius + 0.10;
      return dist2D(x, y, pf.x, pf.y) < reqDist;
    })
  ) {
    continue;
  }

  PARK_FURNITURE.push({
    id: `pf_${PARK_FURNITURE.length + 1}`,
    kind: cand.modelKey,
    modelKey: cand.modelKey,
    x: Number(x.toFixed(3)),
    y: Number(y.toFixed(3)),
    wx: Number(x.toFixed(3)),
    wy: Number(y.toFixed(3)),
    yaw: Number((cand.yaw || 0).toFixed(4)),
    scale: 1.0,
    radius,
    solid: Boolean(cand.solid),
    parkId: cand.parkId,
    onOverlookBay: Boolean(onOverlookBay),
    bayId,
    region: getRegionForPoint(x, y),
  });
}

// Park & Forest trees
const munichModels = ['tree_oak_1', 'tree_oak_2', 'tree_maple_1', 'tree_maple_2', 'tree_birch_1'];
const forestModels = ['tree_pine_1', 'tree_pine_2', 'tree_oak_1'];
const pineModels = ['tree_pine_1', 'tree_pine_2'];
const palmModels = ['tree_palm_1', 'tree_palm_2'];

// Pinienhain Südwest (lush pine grove in SW corner x = 0.5..2.8, y = 12.6..14.9)
for (let i = 0; i < 60 && TREES.length < 18; i++) {
  const x = 0.55 + rng() * 2.15;
  const y = 12.65 + rng() * 2.15;
  const r = 0.15;
  if (!canPlaceCircle(x, y, r, 0.18)) continue;
  if (PARK_FURNITURE.some((pf) => dist2D(x, y, pf.x, pf.y) < r + pf.radius + 0.18)) continue;
  TREES.push({
    id: `pine_sw_${TREES.length + 1}`,
    x: Number(x.toFixed(3)),
    y: Number(y.toFixed(3)),
    radius: r,
    scale: Number((0.88 + rng() * 0.36).toFixed(2)),
    yaw: Number((rng() * Math.PI * 2).toFixed(3)),
    modelKey: pineModels[Math.floor(rng() * pineModels.length)],
    region: 'munich',
  });
}

// Natural West Palm Spit palms (x = 3.10..5.40, y = 15.0..18.2, flanking widened west_spit_road at x = 4.25)
const westSpitPalms = [
  [3.46, 15.35],
  [5.04, 15.5],
  [3.44, 16.25],
  [5.06, 16.5],
  [3.44, 17.15],
  [5.06, 17.4],
  [3.48, 17.92],
  [5.02, 17.95],
];
for (const [px, py] of westSpitPalms) {
  const r = 0.11;
  if (!pointInPolygon(px, py, WATER_POLYGONS.westSandSpit)) continue;
  const rInfo = distToAnyRoad(px, py);
  if (rInfo && rInfo.clearDist < r + 0.08) continue;
  if (TREES.some((t) => dist2D(px, py, t.x, t.y) < r + t.radius + 0.12)) continue;
  TREES.push({
    id: `palm_spit_${TREES.length + 1}`,
    x: px,
    y: py,
    radius: r,
    scale: Number((0.9 + rng() * 0.3).toFixed(2)),
    yaw: Number((rng() * Math.PI * 2).toFixed(3)),
    modelKey: palmModels[Math.floor(rng() * palmModels.length)],
    region: 'algarve',
  });
}

for (let i = 0; i < 650 && TREES.length < 190; i++) {
  const x = 0.7 + rng() * (WORLD_UNITS_W - 1.4);
  const y = 0.7 + rng() * 14.3;
  const reg = getRegionForPoint(x, y);
  const inPark = PARK_ZONES.some((p) => pointInPolygon(x, y, p.polygon));
  if (!inPark && reg === 'munich' && rng() > 0.24) continue;

  const r = reg === 'deggendorf_wald' ? 0.16 : 0.15;
  if (!canPlaceCircle(x, y, r, 0.24)) continue;
  if (PARK_FURNITURE.some((pf) => dist2D(x, y, pf.x, pf.y) < r + pf.radius + 0.20)) continue;

  const pool =
    reg === 'deggendorf_wald'
      ? forestModels
      : x <= 2.9 && y >= 12.5 && y <= 15.0
        ? pineModels
        : munichModels;
  TREES.push({
    id: `tree_${TREES.length + 1}`,
    x: Number(x.toFixed(3)),
    y: Number(y.toFixed(3)),
    radius: r,
    scale: Number((0.82 + rng() * 0.42).toFixed(2)),
    yaw: Number((rng() * Math.PI * 2).toFixed(3)),
    modelKey: pool[Math.floor(rng() * pool.length)],
    region: reg,
  });
}

// Algarve Palm trees framing Praia do Barranco & promenade
for (let i = 0; i < 160 && TREES.length < 236; i++) {
  const x = 3.2 + rng() * 31.4;
  const y = 18.0 + rng() * 2.7;
  if (y > 20.65) continue;
  const r = 0.14;
  if (!canPlaceCircle(x, y, r, 0.18, { allowBeach: true })) continue;
  if (PARK_FURNITURE.some((pf) => dist2D(x, y, pf.x, pf.y) < r + pf.radius + 0.18)) continue;
  TREES.push({
    id: `palm_${TREES.length + 1}`,
    x: Number(x.toFixed(3)),
    y: Number(y.toFixed(3)),
    radius: r,
    scale: Number((0.85 + rng() * 0.35).toFixed(2)),
    yaw: Number((rng() * Math.PI * 2).toFixed(3)),
    modelKey: palmModels[Math.floor(rng() * palmModels.length)],
    region: 'algarve',
  });
}

// Precompute junction & stairway/cobble mouth exclusion centers so zero streetlight/lantern spawns within < 0.85u
const lampExclusionPts = Object.values(ROAD_NODES).map((coord) => [coord[0], coord[1]]);
for (const rd of ROAD_SPLINES) {
  if ((rd.style === 'cobble_street' || rd.isStairway) && rd._table?.points?.length > 1) {
    const first = rd._table.points[0];
    const last = rd._table.points[rd._table.points.length - 1];
    lampExclusionPts.push([first.x, first.y], [last.x, last.y]);
  }
}

// Street furniture (lanterns/streetlights strictly on flat outer sidewalk edges, benches in central plazas, beach umbrellas)
for (const road of ROAD_SPLINES) {
  if (
    road.isBridge ||
    road.style === 'country' ||
    road.style === 'cobble_street' ||
    road.isRoundabout ||
    road.isStairway ||
    road.pedestrianOnly ||
    (road.sidewalkWidth || 0) < 0.12
  ) {
    continue;
  }
  const step = road.isBridge ? 2.4 : road.style === 'boulevard' ? 2.6 : 3.2;
  const total = road._table.totalLength;
  for (let s = 1.2; s < total - 1.0; s += step) {
    const idx = Math.min(
      road._table.points.length - 1,
      Math.floor((s / Math.max(total, 1e-6)) * (road._table.points.length - 1))
    );
    const p = road._table.points[idx];
    const n = road._table.normals[idx];
    const side = (Math.floor(s / step) % 2 === 0 ? 1 : -1) * (road.halfWidth + road.sidewalkWidth - 0.03);
    const fx = p.x + n.x * side;
    const fy = p.y + n.y * side;
    if (!road.isBridge && getTerrainBaseElevation(fx, fy) > 0.08) continue;
    if (lampExclusionPts.some(([ex, ey]) => dist2D(fx, fy, ex, ey) < 0.85)) continue;
    if (
      ROAD_SPLINES.some(
        (other) =>
          other.id !== road.id &&
          projectPointToPolyline(fx, fy, other._table.points).dist <
            other.halfWidth + (other.sidewalkWidth || 0) + 0.04
      )
    ) {
      continue;
    }
    if (isNearDoorOrPortal(fx, fy, 0.5)) continue;
    if (occupiedObbs.some((o) => obbContainsPoint(o, fx, fy, 0.14))) continue;
    if (BUILDING_APRONS.some((ap) => ap.points?.length > 1 && projectPointToPolyline(fx, fy, ap.points).dist < 0.24)) {
      continue;
    }
    if (SUBWAY_BAYS.some((sb) => pointInPolygon(fx, fy, sb.polygon))) continue;
    if (!road.isBridge && isPointInAnyWater(fx, fy, 0.08)) continue;
    if (STREET_FURNITURE.some((f) => dist2D(fx, fy, f.x, f.y) < 1.2)) continue;
    if (PARK_FURNITURE.some((pf) => dist2D(fx, fy, pf.x, pf.y) < 0.35)) continue;
    STREET_FURNITURE.push({
      id: `lamp_${STREET_FURNITURE.length + 1}`,
      kind: road.style === 'promenade' || road.style === 'sand_road' ? 'lantern' : 'streetlight',
      x: Number(fx.toFixed(3)),
      y: Number(fy.toFixed(3)),
      yaw: Number(Math.atan2(n.x, n.y).toFixed(3)),
      radius: 0.05,
      solid: false,
      region: getRegionForPoint(fx, fy),
    });
  }
}

// Benches & fountains in central plazas (strictly clear of all road & sidewalk corridors!)
const FEATURE_PROPS = [
  { kind: 'fountain', x: 15.45, y: 7.89, radius: 0.18, solid: true, region: 'munich' },
  { kind: 'fountain', x: 31.1, y: 6.75, radius: 0.18, solid: true, region: 'deggendorf_wald' },
  { kind: 'bench', x: 14.45, y: 8.55, radius: 0.1, solid: false, region: 'munich' },
  { kind: 'bench', x: 16.45, y: 8.55, radius: 0.1, solid: false, region: 'munich' },
];
for (const fp of FEATURE_PROPS) {
  const rInfo = distToAnyRoad(fp.x, fp.y);
  if (rInfo && rInfo.clearDist < (fp.radius || 0.12) + 0.04) continue;
  if (occupiedObbs.some((o) => obbContainsPoint(o, fp.x, fp.y, 0.16))) continue;
  if (isPointInAnyWater(fp.x, fp.y, 0.1)) continue;
  STREET_FURNITURE.push({
    id: `prop_${STREET_FURNITURE.length + 1}`,
    ...fp,
    yaw: 0,
  });
}

// Modul 4.1 Floating Hydrant Fix: clamp ALL fire hydrants strictly onto flat (terrainElev <= 0.08 m)
// outer sidewalk edges (dist === road.halfWidth + road.sidewalkWidth - 0.03 u), clear of junctions & doors!
export function snapHydrantToFlatSidewalk(seedX, seedY) {
  let best = null;
  for (const road of ROAD_SPLINES) {
    if (
      road.isBridge ||
      road.isRoundabout ||
      road.isStairway ||
      road.pedestrianOnly ||
      road.style === 'country' ||
      road.style === 'sand_road' ||
      (road.sidewalkWidth || 0) < 0.12
    ) {
      continue;
    }
    const pts = road._table.points;
    const norms = road._table.normals;
    const targetOffset = road.halfWidth + road.sidewalkWidth - 0.03;
    for (let i = 2; i < pts.length - 2; i++) {
      const p = pts[i];
      const n = norms[i];
      for (const sign of [1, -1]) {
        const hx = p.x + n.x * sign * targetOffset;
        const hy = p.y + n.y * sign * targetOffset;
        const dSeed = dist2D(seedX, seedY, hx, hy);
        if (best && dSeed >= best.dSeed) continue;
        const elev = getTerrainBaseElevation(hx, hy);
        if (elev > 0.08 || elev < -0.02) continue;
        if (isPointInAnyWater(hx, hy, 0.10)) continue;
        if (lampExclusionPts.some(([ex, ey]) => dist2D(hx, hy, ex, ey) < 0.65)) continue;
        if (
          ROAD_SPLINES.some(
            (other) =>
              other.id !== road.id &&
              projectPointToPolyline(hx, hy, other._table.points).dist <
                other.halfWidth + (other.sidewalkWidth || 0) + 0.06
          )
        ) {
          continue;
        }
        if (isNearDoorOrPortal(hx, hy, 0.45)) continue;
        if (occupiedObbs.some((o) => obbContainsPoint(o, hx, hy, 0.14))) continue;
        if (
          BUILDING_APRONS.some(
            (ap) => ap.points?.length > 1 && projectPointToPolyline(hx, hy, ap.points).dist < 0.22
          )
        ) {
          continue;
        }
        if (SUBWAY_BAYS.some((sb) => pointInPolygon(hx, hy, sb.polygon))) continue;
        best = {
          dSeed,
          roadId: road.id,
          x: Number(hx.toFixed(4)),
          y: Number(hy.toFixed(4)),
          yaw: Number(Math.atan2(-n.x * sign, -n.y * sign).toFixed(4)),
          terrainElev: Number(elev.toFixed(4)),
        };
      }
    }
  }
  return best;
}

const HYDRANT_SEEDS = [
  { id: 'hydrant_heidelberg', seedX: 4.78, seedY: 2.68 },
  { id: 'hydrant_sendling_north', seedX: 7.55, seedY: 6.52 },
  { id: 'hydrant_westend', seedX: 4.76, seedY: 12.60 },
  { id: 'hydrant_altstadt', seedX: 14.95, seedY: 6.65 },
  { id: 'hydrant_ost_tivoli', seedX: 25.15, seedY: 5.56 },
  { id: 'hydrant_giesing', seedX: 29.65, seedY: 11.45 },
  { id: 'hydrant_algarve', seedX: 6.50, seedY: 19.32 },
];

export const FIRE_HYDRANTS = [];
for (const hs of HYDRANT_SEEDS) {
  const snapped = snapHydrantToFlatSidewalk(hs.seedX, hs.seedY);
  if (!snapped) continue;
  const entry = {
    id: hs.id,
    kind: 'hydrant',
    roadId: snapped.roadId,
    x: snapped.x,
    y: snapped.y,
    wx: snapped.x,
    wy: snapped.y,
    yaw: snapped.yaw,
    terrainElev: snapped.terrainElev,
    radius: 0.05,
    solid: false,
    maxHp: 30,
    region: getRegionForPoint(snapped.x, snapped.y),
  };
  FIRE_HYDRANTS.push(entry);
  STREET_FURNITURE.push(entry);
}

// Beach umbrellas scattered organically along Praia do Barranco (strictly off roads, plazas & paths)
for (let x = 5.2; x <= 31.8; x += 2.65) {
  const ux = x + (rng() - 0.5) * 0.65;
  const uy = 20.38 + Math.sin(((ux - 4) / 28) * Math.PI) * 0.42 + (rng() - 0.5) * 0.18;
  if (isPointInAnyWater(ux, uy, 0.22)) continue;
  const rInfo = distToAnyRoad(ux, uy);
  if (rInfo && rInfo.clearDist < 0.18) continue;
  if (PLAZAS.some((plz) => pointInPolygon(ux, uy, plz))) continue;
  if (PARK_PATHS.some((pp) => projectPointToPolyline(ux, uy, pp.points).dist < (pp.width || 0.16) * 0.5 + 0.18)) {
    continue;
  }
  if (occupiedObbs.some((o) => obbContainsPoint(o, ux, uy, 0.26))) continue;
  if (isNearDoorOrPortal(ux, uy, 0.6)) continue;
  STREET_FURNITURE.push({
    id: `umbrella_${STREET_FURNITURE.length + 1}`,
    kind: 'beach_umbrella',
    x: Number(ux.toFixed(3)),
    y: Number(uy.toFixed(3)),
    yaw: Number((rng() * Math.PI * 2).toFixed(3)),
    radius: 0.14,
    solid: false,
    region: 'algarve',
  });
}

// ---------------------------------------------------------------------------
// Complete Blueprint Object
// ---------------------------------------------------------------------------
export const WORLD_BLUEPRINT = {
  version: BLUEPRINT_VERSION,
  width: WORLD_UNITS_W,
  height: WORLD_UNITS_H,
  tileSize3D: TILE_SIZE_3D,
  tilePx2D: TILE_PX_2D,
  regions: {
    munich: { label: 'München', color: '#22c55e' },
    heidelberg: { label: 'Heidelberg / West', color: '#a855f7' },
    deggendorf_wald: { label: 'Bayerischer Wald / Ost', color: '#15803d' },
    algarve: { label: 'Praia do Barranco (Algarve)', color: '#f59e0b' },
  },
  waterPolygons: WATER_POLYGONS,
  roadNodes: ROAD_NODES,
  roundabouts: ROUNDABOUTS,
  culDeSacCircles: CUL_DE_SAC_CIRCLES,
  flaredJunctions: FLARED_JUNCTIONS,
  roadSplines: ROAD_SPLINES,
  railSpline: RAIL_SPLINE,
  railBridgeSpan: RAIL_BRIDGE_SPAN,
  railCrossings: RAIL_CROSSINGS,
  sbahnStation: SBAHN_STATION,
  subwayPortals: SUBWAY_PORTALS,
  subwayBays: SUBWAY_BAYS,
  stairways3D: STAIRWAYS_3D,
  heidelbergBastionWalls: HEIDELBERG_BASTION_WALLS,
  bastionWalls: HEIDELBERG_BASTION_WALLS,
  parkZones: PARK_ZONES,
  parkPaths: PARK_PATHS,
  parkOverlookBays: PARK_OVERLOOK_BAYS,
  parkPergolaPlateaus: PARK_PERGOLA_PLATEAUS,
  parkFurniture: PARK_FURNITURE,
  microPlateaus: MICRO_PLATEAUS,
  plazas: PLAZAS,
  landmarkPlazas: LANDMARK_PLAZAS,
  heidelbergCobblePlazas: HEIDELBERG_COBBLE_PLAZAS,
  cafeSchwabingTerrace: CAFE_SCHWABING_TERRACE,
  oktoberfestPlaza: OKTOBERFEST_PLAZA,
  schlossPlaza: SCHLOSS_PLAZA,
  helmutPlaza: HELMUT_PLAZA,
  heidelbergAltstadtPlaza: HEIDELBERG_ALTSTADT_PLAZA,
  museumsInselPlaza: MUSEUMS_INSEL_PLAZA,
  allianzEsplanade: ALLIANZ_ESPLANADE,
  olympiaCampusPlaza: OLYMPIA_CAMPUS_PLAZA,
  olympiaPlaza: OLYMPIA_CAMPUS_PLAZA,
  olympiaTentExclusionPoly: OLYMPIA_TENT_EXCLUSION_POLY,
  pokemonHabitats: POKEMON_HABITATS,
  specialBuildings: SPECIAL_BUILDINGS,
  landmarks: LANDMARKS,
  residentialHouses: RESIDENTIAL_HOUSES,
  rowHouses: ROW_HOUSES,
  buildingAprons: BUILDING_APRONS,
  buildingEntrances: BUILDING_ENTRANCES,
  propertyFences: PROPERTY_FENCES,
  trees: TREES,
  streetFurniture: STREET_FURNITURE,
  fireHydrants: FIRE_HYDRANTS,
  snapHydrantToFlatSidewalk,
  piers: PIERS,
};

// Register full blueprint with heightField so getGroundElevation(wx, wy) works out of the box
setHeightFieldBlueprint(WORLD_BLUEPRINT);

export function getWorldBlueprint() {
  return WORLD_BLUEPRINT;
}

export function getSpecialBuildingById(id) {
  return SPECIAL_BUILDINGS.find((b) => b.id === id) || null;
}

export function getLandmarkById(id) {
  return LANDMARKS.find((l) => l.id === id) || null;
}

/**
 * Self-validation helper verifying required counts, zero OBB overlaps,
 * zero road/sidewalk/rail/water intrusions, bleriot & christiane address rules,
 * curved spline aprons, sidewalk-safe propertyFences & subwayPortals, and clear walkable doors/portals.
 */
export function validateBlueprintClearance(bp = WORLD_BLUEPRINT) {
  const issues = [];
  const overlaps = [];

  if (bp.specialBuildings.length !== 41) {
    issues.push(`Expected 41 specialBuildings, got ${bp.specialBuildings.length}`);
  }
  if (bp.landmarks.length !== 10) {
    issues.push(`Expected 10 landmarks, got ${bp.landmarks.length}`);
  }

  const bleriot = bp.specialBuildings.find((b) => b.id === 'bleriot');
  if (!bleriot || bleriot.name !== 'Bleriotstr. 45 (Kuschelheim)') {
    issues.push(`bleriot must be named 'Bleriotstr. 45 (Kuschelheim)', got '${bleriot?.name}'`);
  }

  const christiane = bp.specialBuildings.find((b) => b.id === 'christiane');
  if (
    !christiane ||
    christiane.shortName !== 'Ladenburger Str. 80' ||
    christiane.npcName !== 'Christiane'
  ) {
    issues.push(
      `christiane must have shortName 'Ladenburger Str. 80' and npcName 'Christiane', got shortName='${christiane?.shortName}', npcName='${christiane?.npcName}'`
    );
  }

  const allStructures = [
    ...bp.specialBuildings.map((b) => ({ id: b.id, kind: 'special', obb: b.obb })),
    ...bp.landmarks
      .filter((l) => !l.isOffshore)
      .map((l) => ({
        id: l.id,
        kind: 'landmark',
        obb: l.obb,
        isPassThroughArch: !!l.isPassThroughArch,
      })),
    ...bp.residentialHouses.map((h) => ({ id: h.houseId, kind: 'residential', obb: h.obb })),
    ...bp.rowHouses.map((r) => ({ id: r.id, kind: 'rowHouse', obb: r.obb })),
    ...(bp.subwayPortals || [])
      .filter((p) => p.obb)
      .map((p) => ({ id: p.obb.id || `portal_${p.id}`, kind: 'subwayPortal', obb: p.obb })),
  ];

  // 1) Zero OBB overlaps across all buildings, landmarks, residential/row houses & [U] subway portals
  for (let i = 0; i < allStructures.length; i++) {
    for (let j = i + 1; j < allStructures.length; j++) {
      if (obbOverlap(allStructures[i].obb, allStructures[j].obb, 0)) {
        overlaps.push({
          a: allStructures[i].id,
          aKind: allStructures[i].kind,
          b: allStructures[j].id,
          bKind: allStructures[j].kind,
        });
      }
    }
  }

  // 2) Road/sidewalk, rail (>= 0.36) & water intrusions for special buildings + non-arch/non-offshore landmarks + subway portals
  const railPts = bp.railSpline?._table?.points || [];
  const checkIntrusions = [
    ...bp.specialBuildings.map((b) => ({ id: b.id, kind: 'special', obb: b.obb, cx: b.cx, cy: b.cy })),
    ...bp.landmarks
      .filter((l) => !l.isOffshore && !l.isPassThroughArch)
      .map((l) => ({ id: l.id, kind: 'landmark', obb: l.obb, cx: l.cx, cy: l.cy })),
    ...(bp.subwayPortals || [])
      .filter((p) => p.obb)
      .map((p) => ({ id: p.id, kind: 'subwayPortal', obb: p.obb, cx: p.x, cy: p.y })),
  ];

  for (const s of checkIntrusions) {
    const pts = [{ x: s.cx, y: s.cy }, ...obbCorners(s.obb, 0)];
    let minRoadClear = Infinity;
    let hitRoad = '';
    let minRailDist = Infinity;
    let waterHit = false;
    for (const p of pts) {
      if (isPointInAnyWater(p.x, p.y, 0)) waterHit = true;
      for (const rd of bp.roadSplines) {
        if (rd.isStairway || rd.pedestrianOnly) continue;
        const rp = projectPointToPolyline(p.x, p.y, rd._table.points);
        const clr = rp.dist - (rd.halfWidth + rd.sidewalkWidth);
        if (clr < minRoadClear) {
          minRoadClear = clr;
          hitRoad = rd.id;
        }
      }
      if (railPts.length > 1) {
        const rlp = projectPointToPolyline(p.x, p.y, railPts);
        if (rlp.dist < minRailDist) minRailDist = rlp.dist;
      }
    }
    if (waterHit) {
      issues.push(`${s.kind} ${s.id} intrudes into water`);
    }
    if (minRoadClear < 0.04) {
      issues.push(`${s.kind} ${s.id} intrudes into road/sidewalk ${hitRoad} (clear=${minRoadClear.toFixed(3)})`);
    }
    if (minRailDist < 0.36) {
      issues.push(`${s.kind} ${s.id} too close to rail (dist=${minRailDist.toFixed(3)})`);
    }
  }

  // 3) Walkable special building doors
  for (const b of bp.specialBuildings) {
    if (isPointInAnyWater(b.doorX, b.doorY, 0)) {
      issues.push(`Door inside water for ${b.id} at (${b.doorX}, ${b.doorY})`);
    }
    for (const s of allStructures) {
      if (s.isPassThroughArch) continue;
      if (obbContainsPoint(s.obb, b.doorX, b.doorY, 0.04)) {
        issues.push(`Door for ${b.id} at (${b.doorX}, ${b.doorY}) inside collider ${s.id}`);
      }
    }
  }

  // 4) Walkable subway portals & station bay arrival thresholds
  for (const p of bp.subwayPortals) {
    const selfObbId = p.obb?.id || `portal_${p.id}`;
    if (isPointInAnyWater(p.x, p.y, 0)) {
      issues.push(`Subway portal ${p.id} inside water`);
    }
    if (railPts.length > 1 && projectPointToPolyline(p.x, p.y, railPts).dist < 0.36) {
      issues.push(`Subway portal ${p.id} too close to rail`);
    }
    for (const s of allStructures) {
      if (s.isPassThroughArch || s.id === selfObbId) continue;
      if (obbContainsPoint(s.obb, p.x, p.y, 0.08)) {
        issues.push(`Subway portal ${p.id} inside collider ${s.id}`);
      }
      if (
        Number.isFinite(p.arrivalX) &&
        Number.isFinite(p.arrivalY) &&
        obbContainsPoint(s.obb, p.arrivalX, p.arrivalY, 0.04)
      ) {
        issues.push(`Subway portal ${p.id} arrival point inside collider ${s.id}`);
      }
    }
  }

  // 5) Property fences strictly off all roads & sidewalks
  for (const pf of bp.propertyFences || []) {
    for (let k = 0; k <= 4; k++) {
      const t = k / 4;
      const px = pf.x1 + (pf.x2 - pf.x1) * t;
      const py = pf.y1 + (pf.y2 - pf.y1) * t;
      for (const rd of bp.roadSplines) {
        const rp = projectPointToPolyline(px, py, rd._table.points);
        const clr = rp.dist - (rd.halfWidth + rd.sidewalkWidth);
        if (clr < 0.14) {
          issues.push(`Fence ${pf.id} too close to ${rd.id} (clear=${clr.toFixed(3)})`);
          break;
        }
      }
    }
  }

  return {
    ok: issues.length === 0 && overlaps.length === 0,
    specialBuildingCount: bp.specialBuildings.length,
    landmarkCount: bp.landmarks.length,
    residentialCount: bp.residentialHouses.length,
    rowHouseCount: bp.rowHouses.length,
    subwayPortalCount: (bp.subwayPortals || []).length,
    stairway3DCount: (bp.stairways3D || []).length,
    bastionWallCount: (bp.heidelbergBastionWalls || []).length,
    fireHydrantCount: (bp.fireHydrants || []).length,
    treeCount: bp.trees.length,
    apronCount: (bp.buildingAprons || []).length,
    propertyFenceCount: (bp.propertyFences || []).length,
    parkPathCount: (bp.parkPaths || []).length,
    parkFurnitureCount: (bp.parkFurniture || []).length,
    railCrossingCount: (bp.railCrossings || []).length,
    overlapCount: overlaps.length,
    overlaps,
    issues,
  };
}
