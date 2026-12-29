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
  makeSeededRng,
  obbContainsPoint,
  obbCorners,
  obbOverlap,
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
  [8.1, 2.58],
  [8.75, 2.02],
  [9.85, 1.96],
  [10.85, 2.28],
  [11.05, 3.05],
  [10.3, 3.55],
  [9.2, 3.45],
  [8.35, 3.25],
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
  N_POLARLICHT: [2.66, 1.48],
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
    style: 'boulevard',
    halfWidth: 0.42,
    sidewalkWidth: 0.2,
    speedLimit: 45,
    nodes: ['N_SCHWAB_N', 'N_ISAR_NW'],
    controlPoints: [ROAD_NODES.N_SCHWAB_N, [17.55, 4.45], ROAD_NODES.N_ISAR_NW],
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
  // Bleriot- & Olympia-Allee Boulevard starting at N_BLERIOT_W [6.00, 4.55] -> N_SCHWAB_N
  // (NW chord N_WEST_N -> N_BLERIOT_W dissolved so ladenburger_str is the single continuous NW street!)
  {
    id: 'olympia_ave',
    name: 'Bleriot- & Olympia-Allee',
    style: 'boulevard',
    halfWidth: 0.42,
    sidewalkWidth: 0.2,
    speedLimit: 50,
    nodes: ['N_BLERIOT_W', 'N_OLYMPIA_S', 'N_TUM', 'N_SCHWAB_N'],
    controlPoints: [
      ROAD_NODES.N_BLERIOT_W,
      [7.72, 4.45],
      ROAD_NODES.N_OLYMPIA_S,
      [11.0, 4.1],
      ROAD_NODES.N_TUM,
      [13.9, 3.85],
      ROAD_NODES.N_SCHWAB_N,
    ],
  },
  // Single continuous Northwest Street: Ladenburger Straße from N_WEST_N [4.25, 4.65] north through Heidelberg,
  // curving smoothly east past Dr. Buch & Ladenburger Str. 80 (Christiane) and south past Bleriotstr. 45 into N_BLERIOT_W!
  {
    id: 'ladenburger_str',
    name: 'Ladenburger Straße',
    style: 'street',
    halfWidth: 0.34,
    sidewalkWidth: 0.17,
    speedLimit: 35,
    samplesPerSeg: 18,
    nodes: ['N_WEST_N', 'N_HD_SCHLOSS_JCT', 'N_HD_N', 'N_BLERIOT_W'],
    controlPoints: [
      ROAD_NODES.N_WEST_N,
      ROAD_NODES.N_HD_SCHLOSS_JCT,
      ROAD_NODES.N_HD_N,
      [5.18, 2.22],
      [5.68, 2.40],
      [5.86, 3.18],
      ROAD_NODES.N_BLERIOT_W,
    ],
  },
  // Cobblestone Castle Ramp up Schlosshügel all the way across SCHLOSS_PLAZA to Torturm portal [2.52, 3.35]
  {
    id: 'schloss_auffahrt',
    name: 'Schlossberg-Auffahrt',
    style: 'cobble_street',
    halfWidth: 0.30,
    sidewalkWidth: 0.12,
    speedLimit: 25,
    samplesPerSeg: 18,
    nodes: ['N_HD_SCHLOSS_JCT', 'N_SCHLOSS_HOF'],
    controlPoints: [
      ROAD_NODES.N_HD_SCHLOSS_JCT,
      [3.38, 3.35],
      ROAD_NODES.N_SCHLOSS_HOF,
    ],
  },
  // Cobblestone Mountain Trail up Polarlicht-Anhöhe all the way into Helmut (Endboss)'s front veranda steps [2.66, 1.48]
  {
    id: 'polarlicht_weg',
    name: 'Polarlicht-Bergweg',
    style: 'cobble_street',
    halfWidth: 0.28,
    sidewalkWidth: 0.10,
    speedLimit: 25,
    samplesPerSeg: 18,
    nodes: ['N_HD_N', 'N_POLARLICHT'],
    controlPoints: [
      ROAD_NODES.N_HD_N,
      [3.54, 2.03],
      ROAD_NODES.N_POLARLICHT,
    ],
  },
  // Bavarian Forest Loop (NE) with smooth flared entry into N_OST_855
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
  [22.6, 7.15],
  [19.72, 8.05],
  [19.38, 9.42],
  [19.16, 10.78],
  [18.55, 11.78],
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
    if (road.isRoundabout) continue;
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

// Two walkable [U] Subway Portals aligned directly onto front street sidewalks facing street
export const SUBWAY_PORTALS = [
  {
    id: 'westpark',
    name: 'U-Bahn Westpark',
    shortLabel: 'U Westpark',
    x: 6.35,
    y: 6.56,
    yaw: Math.PI,
    arrivalX: 6.35,
    arrivalY: 6.46,
    tileX: 6,
    tileY: 6,
  },
  {
    id: 'sendlinger_tor',
    name: 'U-Bahn Sendlinger Tor',
    shortLabel: 'U Sendlinger Tor',
    x: 14.98,
    y: 10.45,
    yaw: Math.PI,
    arrivalX: 14.98,
    arrivalY: 10.33,
    tileX: 14,
    tileY: 10,
  },
];

// ---------------------------------------------------------------------------
// Parks, Paths, Plazas & Pokémon Habitats
// ---------------------------------------------------------------------------
export const PARK_ZONES = [
  {
    id: 'olympiapark',
    name: 'Olympiapark',
    biome: 'urban_park',
    region: 'munich',
    polygon: smoothClosedPoly([
      [7.1, 0.4],
      [11.9, 0.45],
      [12.1, 3.3],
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

// Scenic curved park walkways strictly off roads, water, S-Bahn rail & buildings
export const PARK_PATHS = [
  {
    id: 'olympia_path',
    name: 'Olympiapark-Uferpromenade',
    parkId: 'olympiapark',
    style: 'park_gravel',
    width: 0.18,
    points: buildArcLengthTable(
      [
        [8.42, 3.80],
        [8.22, 3.35],
        [7.98, 2.55],
        [8.12, 1.62],
        [8.85, 1.48],
        [9.65, 1.52],
        [10.45, 1.66],
        [11.35, 2.02],
        [11.45, 2.75],
        [11.42, 3.45],
      ],
      { samplesPerSeg: 12 }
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
        [2.75, 6.70],
        [2.32, 6.78],
        [1.32, 6.92],
        [1.04, 7.65],
        [1.38, 8.42],
        [2.45, 8.56],
        [3.70, 8.40],
      ],
      { samplesPerSeg: 12 }
    ).points,
  },
  {
    id: 'heidelberg_garden_path',
    name: 'Schlossgarten-Panoramaweg',
    parkId: 'heidelberg_garden',
    style: 'cobble_walk',
    width: 0.16,
    points: buildArcLengthTable(
      [
        [3.38, 4.78],
        [2.75, 5.06],
        [1.95, 5.14],
        [1.18, 5.04],
      ],
      { samplesPerSeg: 18 }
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
        [25.16, 4.24],
        [25.06, 3.35],
        [25.24, 2.45],
        [25.16, 1.45],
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
        [19.92, 9.95],
        [19.92, 10.65],
        [19.84, 11.40],
        [19.58, 12.02],
        [19.04, 12.34],
      ],
      { samplesPerSeg: 10 }
    ).points,
  },
  {
    id: 'allianz_park_path',
    name: 'Allianz-Stadionpark-Promenade',
    parkId: 'allianz_stadionpark',
    style: 'paved_walk',
    width: 0.18,
    points: buildArcLengthTable(
      [
        [26.68, 12.52],
        [26.78, 13.18],
        [26.22, 13.66],
        [25.55, 13.72],
        [25.88, 14.18],
        [26.48, 14.20],
        [27.02, 14.16],
      ],
      { samplesPerSeg: 12 }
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
        [5.35, 19.92],
        [7.05, 20.18],
        [8.85, 20.32],
        [10.45, 20.18],
      ],
      { samplesPerSeg: 10 }
    ).points,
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
    radius: 0.32,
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

// Continuous Bavarian Festplatz forecourt connecting Oktoberfest tent flush to west_spine sidewalk (x = 3.89)
const OKTOBERFEST_PLAZA_POLY = createPolygon([
  [2.15, 9.25],
  [3.89, 9.25],
  [3.89, 11.05],
  [2.15, 11.05],
]);

export const OKTOBERFEST_PLAZA = {
  id: 'oktoberfest_plaza',
  name: 'Theresienwiese Festplatz',
  minX: 2.15,
  maxX: 3.89,
  minY: 9.25,
  maxY: 11.05,
  cx: 3.02,
  cy: 10.15,
  width: 1.74,
  depth: 1.8,
  archX: 3.62,
  archY: 10.15,
  curbX: 3.89,
  polygon: OKTOBERFEST_PLAZA_POLY,
  points: OKTOBERFEST_PLAZA_POLY.points,
};

// Cobblestone Schlosshof-Vorplatz directly in front of Schloss Heidelberg atop dead-level +4.65 m Schlosshügel (dense 20-point perimeter)
// Tagged surface: 'heidelberg_cobble' so 3D & 2D render one unified warm Heidelberg cobblestone network with ZERO pale concrete plates!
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

export const HEIDELBERG_COBBLE_PLAZAS = [SCHLOSS_PLAZA];

// Grand paved Allianz Arena Esplanade tucked 0.8 m underneath Allianz Arena's east concourse & overlapping ost_allee west sidewalk (dense 20-point perimeter)
const ALLIANZ_ESPLANADE_POLY = makeDenseRectPolygon(26.15, 27.15, 10.95, 12.55, 5);

export const ALLIANZ_ESPLANADE = {
  id: 'allianz_esplanade',
  name: 'Allianz-Arena-Esplanade',
  minX: 26.15,
  maxX: 27.15,
  minY: 10.95,
  maxY: 12.55,
  cx: 26.65,
  cy: 11.75,
  width: 1.00,
  depth: 1.60,
  curbX: 26.98,
  polygon: ALLIANZ_ESPLANADE_POLY,
  points: ALLIANZ_ESPLANADE_POLY.points,
};

// Paved terrace plaza flush from ludwig_blvd east sidewalk (16.02) under Café Schwabing west facade (17.75)
const CAFE_SCHWABING_TERRACE_POLY = makeDenseRectPolygon(16.02, 17.75, 5.12, 6.26, 5);
CAFE_SCHWABING_TERRACE_POLY.surface = 'cafe_terrace';

export const CAFE_SCHWABING_TERRACE = {
  id: 'cafe_schwabing_terrace',
  name: 'Café Schwabing Terrasse',
  surface: 'cafe_terrace',
  minX: 16.02,
  maxX: 17.75,
  minY: 5.12,
  maxY: 6.26,
  cx: 16.885,
  cy: 5.69,
  width: 1.73,
  depth: 1.14,
  curbX: 16.07,
  polygon: CAFE_SCHWABING_TERRACE_POLY,
  points: CAFE_SCHWABING_TERRACE_POLY.points,
};

// Level, granite-curbed Paved Park Bench Overlook Bays attached flush to scenic park walkways
function buildOverlookBay(spec) {
  const { cx, cy, w, d, yaw = 0, polyW = w, polyD = d, polyYaw = yaw } = spec;
  const polygon = makeDenseObbPolygon(cx, cy, polyW, polyD, polyYaw, 5);
  const obb = createObb(cx, cy, polyW, polyD, polyYaw, { id: spec.id, kind: 'overlookBay' });
  return {
    ...spec,
    cx: Number(cx.toFixed(3)),
    cy: Number(cy.toFixed(3)),
    x: Number(cx.toFixed(3)),
    y: Number(cy.toFixed(3)),
    wx: Number(cx.toFixed(3)),
    wy: Number(cy.toFixed(3)),
    w: Number(w.toFixed(3)),
    d: Number(d.toFixed(3)),
    width: Number(w.toFixed(3)),
    depth: Number(d.toFixed(3)),
    yaw: Number(yaw.toFixed(4)),
    obb,
    polygon,
    points: polygon.points,
  };
}

export const PARK_OVERLOOK_BAYS = [
  buildOverlookBay({
    id: 'bay_olympiasee',
    name: 'Olympiasee-Aussichtsbucht',
    parkId: 'olympiapark',
    pathId: 'olympia_path',
    style: 'granite_paver',
    cx: 8.95,
    cy: 1.72,
    w: 0.56,
    d: 0.30,
    yaw: 0.05,
  }),
  buildOverlookBay({
    id: 'bay_westpark_pond',
    name: 'Westpark-Seeterrasse',
    parkId: 'westpark',
    pathId: 'westpark_path',
    style: 'granite_paver',
    cx: 2.42,
    cy: 6.94,
    w: 0.52,
    d: 0.28,
    yaw: 0,
  }),
  buildOverlookBay({
    id: 'bay_isarauen_west',
    name: 'Isarauen-Uferbucht',
    parkId: 'isarauen_west',
    pathId: 'isarauen_sw_path',
    style: 'granite_paver',
    cx: 19.72,
    cy: 11.25,
    w: 0.30,
    d: 0.52,
    yaw: Math.PI * 0.5,
    polyW: 0.52,
    polyD: 0.30,
    polyYaw: Math.PI * 0.5,
  }),
  buildOverlookBay({
    id: 'bay_heidelberg_garden',
    name: 'Schlossgarten-Aussichtsbucht',
    parkId: 'heidelberg_garden',
    pathId: 'heidelberg_garden_path',
    style: 'cobble_paver',
    cx: 1.38,
    cy: 5.24,
    w: 0.48,
    d: 0.26,
    yaw: Math.PI,
  }),
];

export const MICRO_PLATEAUS = DEFAULT_MICRO_PLATEAUS.map((mp) => ({ ...mp }));

// Raised stone plazas (SCHLOSS_PLAZA_POLY carries surface: 'heidelberg_cobble'; pale granite renderers should skip it!)
export const PLAZAS = [
  smoothClosedPoly([
    [14.1, 7.8],
    [16.4, 7.8],
    [16.4, 9.6],
    [14.1, 9.6],
  ]),
  smoothClosedPoly([
    [14.8, 4.95],
    [16.1, 4.95],
    [16.1, 6.05],
    [14.8, 6.05],
  ]),
  smoothClosedPoly([
    [30.3, 5.6],
    [32.1, 5.6],
    [32.1, 6.9],
    [30.3, 6.9],
  ]),
  OKTOBERFEST_PLAZA_POLY,
  SCHLOSS_PLAZA_POLY,
  ALLIANZ_ESPLANADE_POLY,
  CAFE_SCHWABING_TERRACE_POLY,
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

function findNearestRoadProj(wx, wy) {
  let best = null;
  for (const r of ROAD_SPLINES) {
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
  // 1. sendling
  {
    id: 'sendling',
    name: 'Dachgeschoss-Paradies Sendling',
    shortName: 'Dachgeschoss Sendling',
    shortLabel: 'Dachgeschoss Sendling',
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
    introProllo: '„Schatz, ich bin daheim – und die Rollküche steht sogar noch aufrecht!“',
    introMausi: '„Schuhe aus, Beute auf den Tisch – Zeit für Romantik unterm Sendlinger Dach!“',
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
    introProllo: '„Servus Meister! Heute ’nen ehrlichen Gebrauchten, Schweißbrenner oder klackt der Dietrich?“',
    introMausi: '„Tachchen! Siggis Tachos sind alle garantiert nur rückwärts geputzt!“',
  },
  // 3. tum
  {
    id: 'tum',
    name: 'TUM – Technische Universität München',
    shortName: 'TUM (Uni)',
    shortLabel: 'TUM (Uni)',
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
  // 5. bleriot — CRITICAL RENAME
  {
    id: 'bleriot',
    name: 'Bleriotstr. 45 (Kuschelheim)',
    shortName: 'Bleriotstr. 45 (Kuschelheim)',
    shortLabel: 'Bleriotstr. 45 (Kuschelheim)',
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
    name: 'McFit (23:30 Uhr), Ring & Love-Worms-Park',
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
    introProllo: '„23:28 Uhr auf der Uhr – Eisen stemmen, Showdown im Ring oder Love-Worms im Park!“',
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
    introProllo: '„Setz dich an den Tresen, Jungchen – Crew anheuern, Postzug-Tipp oder Richtmikrofon!“',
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
    introProllo: '„Tausend Mäuse sofort auf die Kralle – und kein Wort über meinen Chihuahua!“',
    introMausi: '„Ciao Cara! Frisches Kapital für große Träume – zu familienfreundlichen 5 %!“',
  },
  // 15. braukueche
  {
    id: 'braukueche',
    name: 'Untergrund-Brauküche „Heisen-Beppi“',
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
    npcName: 'Dr. Heisen-Beppi',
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
    cy: 6.14,
    footprintW: 1.36,
    footprintD: 0.94,
    colliderW: 1.20,
    colliderD: 0.78,
    explicitYaw: Math.PI,
    roofColor: '#0891b2',
    accentColor: '#a5f3fc',
    npcName: 'Soso, Jakl & Chris (Techno)',
    npcPortrait: 'soso',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Bass wummert an der Isar – Wimmel-Backstage, Jakls Drop oder der wilde Neon-Trip!“',
    introMausi: '„Glitzer im Gesicht und die halbe Crew am Start – feiert euch warm!“',
  },
  // 17. christiane — CRITICAL USER RULE: House/map label is 'Ladenburger Str. 80', person Christiane stays 'Christiane'!
  {
    id: 'christiane',
    name: 'Bei Christiane · Ladenburger Str. 80 (Heidelberg)',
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
    introProllo: '„Hallo Tobi! Kaffee läuft schon – packst du kurz beim Klavier im Musikzimmer mit an?“',
    introMausi: '„Schön, dass du in Heidelberg bist, mein Schatz! Kaffee steht schon am Flügel!“',
  },
  // 18. hunding
  {
    id: 'hunding',
    name: 'Deggendorf, Hunding & Allhartsmais (Bayerischer Wald)',
    shortName: 'Hunding / Wald',
    shortLabel: 'Hunding / Wald',
    emoji: '🌲',
    category: 'family',
    district: 'Deggendorf & Hunding (Wald)',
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
    introProllo: '„Servus im Bayerischen Wald! Tupper bei Monika, Oma Thea besuchen oder Patrick einspannen!“',
    introMausi: '„Daheim zwischen Wald und Hof – bereit für Oma Thea oder das große Aluhut-Finale bei Werner?!“',
  },
  // 19. ayahuasca
  {
    id: 'ayahuasca',
    name: 'Schamanisches Ayahuasca- & Coaching-Retreat',
    shortName: 'Ayahuasca-Coaching',
    shortLabel: 'Ayahuasca-Coaching',
    emoji: '🌿',
    category: 'training',
    district: 'Barranco-Tal (Algarve / Portugal)',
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
    introProllo: '„Atme tief durch den Eukalyptus-Wind am Barranco, Amigo – hier wachsen Charme und Urkraft!“',
    introMausi: '„Willkommen über den Klippen von Barranco – dein Geist ist bereit für Höheres!“',
  },
  // 20. schmuggel_bucht
  {
    id: 'schmuggel_bucht',
    name: 'Schmuggel-Bucht & Klippen-Casino Barranco',
    shortName: 'Schmuggel-Bucht',
    shortLabel: 'Schmuggel-Bucht',
    emoji: '🏝️',
    category: 'underworld',
    district: 'Praia do Barranco (Portugal)',
    archRegion: 'tropics',
    cx: 12.15,
    cy: 20.12,
    footprintW: 1.42,
    footprintD: 0.9,
    explicitYaw: Math.PI,
    roofColor: '#0ea5e9',
    accentColor: '#fef08a',
    npcName: 'Hafen-Uschi (Süd-Filiale)',
    npcPortrait: 'hafenUschi',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Sonnenbrille auf! Die Schnellboote schaukeln voll heißer Fracht vor den Algarve-Klippen!“',
    introMausi: '„Atlantik-Brandung am Steg, Küstenwache am Horizont – willkommen in Praia do Barranco!“',
  },
  // 21. airport_muc
  {
    id: 'airport_muc',
    name: 'Flughafen München (Terminal)',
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
    district: 'Praia do Barranco (Portugal)',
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
  // 25. airbnb_glockenbach
  {
    id: 'airbnb_glockenbach',
    name: 'Design-Airbnb Glockenbach (Code-Lock)',
    shortName: 'Airbnb Glockenbach',
    shortLabel: 'Airbnb Glockenbach',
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
    npcName: 'Smart-Lock Terminal',
    npcPortrait: 'alex',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Piep-piep, Tür ist offen – feinstes Altbau-Versteck mitten im Szeneviertel!“',
    introMausi: '„Frische Bohnen in der Siebträger-Küche und null neugierige Nachbarn!“',
  },
  // 26. airbnb_sued
  {
    id: 'airbnb_sued',
    name: 'Klippen-Airbnb „Quinta do Barranco“',
    shortName: 'Strand-Villa',
    shortLabel: 'Strand-Villa',
    emoji: '🏖️',
    category: 'safehouse',
    district: 'Praia do Barranco (Portugal)',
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
    accentColor: '#fde047',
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
    district: 'Praia do Barranco (Portugal)',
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
    introMausi: '„Diskrete Quittung, frische Druckplatten – bei Hehler-Harry fragt keiner nach!“',
  },
  // 31. flohmarkt
  {
    id: 'flohmarkt',
    name: 'Isar-Flohmarkt & Radlbörse',
    shortName: 'Flohmarkt & Radl',
    shortLabel: 'Flohmarkt & Radl',
    emoji: '🚲',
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
    introProllo: '„Klingeling an der Isar! Flinkes Radl unterm Hintern oder echte Schätze zwischen den Ständen?“',
    introMausi: '„Zwischen Vinylkisten, Maßkrügen und Stadträdern wartet heute das große Schnäppchen!“',
  },
  // 32. cafe_schwabing
  {
    id: 'cafe_schwabing',
    name: 'Schickeria-Bistro „Café Luitpold“',
    shortName: 'Café Schwabing',
    shortLabel: 'Café Schwabing',
    emoji: '🥂',
    category: 'social',
    district: 'Schwabing',
    archRegion: 'munich',
    cx: 17.12,
    cy: 5.69,
    footprintW: 1.12,
    footprintD: 0.68,
    explicitYaw: -Math.PI * 0.5,
    roofColor: '#be185d',
    accentColor: '#fde68a',
    npcName: 'Soso & Carina',
    npcPortrait: 'carina',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Bussi links, Bussi rechts – Richtmikrofon auf die VIP-Loge oder Carinas Crazy-Frog-Rettung!“',
    introMausi: '„Setz dich an den Marmortisch, Liebling – halb Schwabing plaudert heute Geheimnisse aus!“',
  },
  // 33. strand_waffen
  {
    id: 'strand_waffen',
    name: 'Strand-Arsenal „Barranco Boom“',
    shortName: 'Strand-Waffen',
    shortLabel: 'Strand-Waffen',
    emoji: '🏝️🔫',
    category: 'underworld',
    district: 'Praia do Barranco (Portugal)',
    archRegion: 'tropics',
    cx: 28.4,
    cy: 20.1,
    footprintW: 1.34,
    footprintD: 0.88,
    explicitYaw: Math.PI,
    roofColor: '#b91c1c',
    accentColor: '#fde047',
    npcName: 'Waffen-Viktor (Strand-Filiale)',
    npcPortrait: 'viktor',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Sonnenmilch drauf, Minigun raus – hier am Strand gibt’s die ganz schweren Kaliber!“',
    introMausi: '„Willkommen im Strand-Arsenal von Praia do Barranco! Katana, Railgun oder RPG – was darf’s sein?“',
  },
  // 34. helmut_huette (Endboss)
  {
    id: 'helmut_huette',
    name: 'Helmuts Polarlicht-Hütte (Endboss)',
    shortName: 'Helmut (Endboss)',
    shortLabel: 'Helmut (Endboss)',
    emoji: '🏔️',
    category: 'endboss',
    isEndboss: true,
    district: 'Nordwest-Gipfel (Polarlicht)',
    archRegion: 'alps',
    cx: 2.15,
    cy: 1.25,
    footprintW: 1.38,
    footprintD: 1.0,
    explicitYaw: 1.15,
    doorOffset: 0.62,
    roofColor: '#1e3a8a',
    wallColor: '#92400e',
    accentColor: '#fbbf24',
    npcName: 'Helmut',
    npcPortrait: 'helmut',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Das Polarlicht wartet! Zeig, dass du bereit für das große Finale bist!“',
    introMausi: '„Komm rein ans Kaminfeuer – das goldene Kapitel für Helmut wartet!“',
  },
  // 35. werner_hof (Endboss)
  {
    id: 'werner_hof',
    name: 'Werners Satelliten-Hof (Endboss)',
    shortName: 'Werner (Endboss)',
    shortLabel: 'Werner (Endboss)',
    emoji: '📡',
    category: 'endboss',
    isEndboss: true,
    district: 'Bayerischer Wald (Ostkamm)',
    archRegion: 'forest',
    cx: 35.85,
    cy: 3.25,
    footprintW: 1.42,
    footprintD: 1.04,
    roofColor: '#78350f',
    wallColor: '#fef3c7',
    accentColor: '#38bdf8',
    npcName: 'Werner',
    npcPortrait: 'werner',
    bribeCost: 0,
    bribable: false,
    introProllo: '„Aluhut sitzt, Schüssel glüht – bist du bereit für das große Finale?“',
    introMausi: '„Die Sendung mit der Maus läuft gleich an – zeig, was in dir steckt!“',
  },
  // 36. lotus_bistro (Themed Shop)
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
  // 37. atelier_rahmen (Themed Shop)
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
    introMausi: '„Feinstes Büttenpapier, Gala-Urkunden und echte Galerie-Unikate – Kunst mit Herz und Logik!“',
  },
  // 38. casa_nata (Themed Shop)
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
  // 39. bahnwaerter_thiel (Expansion)
  {
    id: 'bahnwaerter_thiel',
    name: 'Bahnwärter Thiel (Containerdorf)',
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
  // 40. sonebite (Expansion)
  {
    id: 'sonebite',
    name: 'SoneBite (Tanzstudio)',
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
    introProllo: '„Schluss mit krummem Rücken – im Spiegel-Studio lernst du endlich saubere Handstände und lockere Moves!“',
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

  // Check center + corners + edge midpoints against water, beach, plazas, parkPaths, roads+sidewalks & rail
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
    for (let pIdx = 0; pIdx < PLAZAS.length; pIdx++) {
      if (pointInPolygon(px, py, PLAZAS[pIdx])) return false;
    }
    for (let ppIdx = 0; ppIdx < PARK_PATHS.length; ppIdx++) {
      const pp = PARK_PATHS[ppIdx];
      const ppp = projectPointToPolyline(px, py, pp.points);
      if (ppp.dist < (pp.width || 0.16) * 0.5 + 0.12) return false;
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

  // Require houses to sit strictly along roads (and close [0.10, 0.34] front clearance in Bayerischer Wald!)
  const rNear = distToAnyRoad(cx, cy);
  if (!rNear || rNear.road.isBridge) return false;
  const frontClear = rNear.clearDist - d * 0.5;
  if (region === 'deggendorf_wald' || rNear.road.id === 'bav_forest') {
    if (frontClear < 0.10 || frontClear > 0.34) return false;
  } else if (rNear.clearDist > 0.65 + d * 0.5) {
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
  { cx: 10.85, cy: 5.2, region: 'munich', w: 0.88, d: 0.62, explicitYaw: Math.PI },
  { cx: 12.15, cy: 5.18, region: 'munich', w: 0.88, d: 0.66, explicitYaw: Math.PI },
  { cx: 7.45, cy: 9.5, region: 'munich', w: 0.86, d: 0.6 },
  { cx: 7.35, cy: 7.55, region: 'munich', w: 0.86, d: 0.6 },
  { cx: 5.45, cy: 7.55, region: 'munich', w: 0.88, d: 0.64 },
  { cx: 5.55, cy: 9.65, region: 'munich', w: 0.88, d: 0.64 },
  { cx: 5.55, cy: 10.9, region: 'munich', w: 0.88, d: 0.64 },
  { cx: 6.85, cy: 14.08, region: 'munich', w: 0.9, d: 0.66 },
  { cx: 28.76, cy: 5.75, region: 'munich', w: 0.86, d: 0.62 },
  { cx: 26.45, cy: 8.45, region: 'munich', w: 0.86, d: 0.6 },
  // Giesinger Wohnring (SE)
  { cx: 30.8, cy: 11.82, region: 'munich', w: 0.9, d: 0.66 },
  { cx: 32.15, cy: 11.92, region: 'munich', w: 0.9, d: 0.66 },
  { cx: 33.4, cy: 12.5, region: 'munich', w: 0.88, d: 0.64 },
  { cx: 32.1, cy: 13.28, region: 'munich', w: 0.9, d: 0.66 },
  { cx: 30.65, cy: 13.3, region: 'munich', w: 0.9, d: 0.66 },
  // Heidelberg (tidy Altstadt half-timbered home Dr. Buch cleanly aligned with flush stone walkway into sidewalk!)
  { cx: 3.98, cy: 1.22, region: 'heidelberg', w: 0.82, d: 0.56 },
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
  for (let idx = 2; idx < pts.length - 2; idx += 2) {
    if (RESIDENTIAL_HOUSES.length >= 32 && ROW_HOUSES.length >= 30) break;
    const p = pts[idx];
    const n = norms[idx];
    for (const sign of [1, -1]) {
      const wantRes = RESIDENTIAL_HOUSES.length < 32;
      const wantRow = ROW_HOUSES.length < 30;
      if (!wantRes && !wantRow) break;
      const w = wantRes ? 0.84 : 0.82;
      const d = 0.58;
      const off = road.halfWidth + road.sidewalkWidth + d * 0.5 + 0.16;
      const cx = p.x + n.x * sign * off;
      const cy = p.y + n.y * sign * off;
      const reg = inferRegion(cx, cy);
      if (reg === 'heidelberg') continue; // Keep Heidelberg Altstadt uncluttered!
      if (reg === 'algarve' && cy > 18.45) continue; // Keep crescent beach & capes open!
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
});

// ---------------------------------------------------------------------------
// Phase 4.2: Modeled 3D Building Entrances & Seamless Sidewalk Aprons (span <= 1.80, 0 disconnected doors!)
// ---------------------------------------------------------------------------
function buildBuildingAprons() {
  const skipLandmarks = new Set([
    'frauenkirche',
    'olympiaturm',
    'bmw_tower',
    'heidelberger_schloss',
    'allianz_arena',
  ]);
  const aprons = [];
  const addApron = (b, kind, width) => {
    const bid = b.id || b.houseId;
    const bCenterX = Number.isFinite(b.wx) ? b.wx : b.cx;
    const bCenterY = Number.isFinite(b.wy) ? b.wy : b.cy;
    const bDx = bCenterX - b.doorX;
    const bDy = bCenterY - b.doorY;
    const bLen = Math.hypot(bDx, bDy) || 1;
    const inX = bDx / bLen;
    const inY = bDy / bLen;
    const outX = -inX;
    const outY = -inY;

    // Anchor back 0.26 world units inside (doorX, doorY) toward (b.wx, b.wy), tucked underneath the building wall
    const backX = b.doorX + inX * 0.26;
    const backY = b.doorY + inY * 0.26;

    // Skip any building whose door or threshold already sits inside a stone plaza (e.g. oktoberfest, heidelberger_schloss, allianz_arena)
    if (
      PLAZAS.some(
        (plz) =>
          pointInPolygon(b.doorX, b.doorY, plz) ||
          pointInPolygon(backX, backY, plz) ||
          distanceToPolygonEdge(b.doorX, b.doorY, plz) <= 0.06
      )
    ) {
      return;
    }

    const nearest = findNearestRoadProj(b.doorX, b.doorY);
    if (!nearest) return;
    const swDist = nearest.road.halfWidth + nearest.road.sidewalkWidth;
    const targetFrontDist = Math.max(nearest.road.halfWidth * 0.55, swDist - 0.10);
    const dx = b.doorX - nearest.x;
    const dy = b.doorY - nearest.y;
    const len = Math.hypot(dx, dy);

    let rawRoadX;
    let rawRoadY;
    let rawFrontX;
    let rawFrontY;
    if (len >= targetFrontDist + 0.04) {
      const rx = dx / len;
      const ry = dy / len;
      const curbDist = Math.min(len, swDist);
      rawRoadX = nearest.x + rx * curbDist;
      rawRoadY = nearest.y + ry * curbDist;
      rawFrontX = nearest.x + rx * targetFrontDist;
      rawFrontY = nearest.y + ry * targetFrontDist;
    } else {
      rawFrontX = b.doorX + outX * 0.12;
      rawFrontY = b.doorY + outY * 0.12;
      rawRoadX = rawFrontX;
      rawRoadY = rawFrontY;
    }

    const vx = rawFrontX - backX;
    const vy = rawFrontY - backY;
    const rawSpan = Math.hypot(vx, vy);
    const ux = rawSpan > 1e-6 ? vx / rawSpan : outX;
    const uy = rawSpan > 1e-6 ? vy / rawSpan : outY;

    // Cap span <= 1.80 so every single building & house has an unbroken walkway into its sidewalk
    const span = clamp(rawSpan, 0.28, 1.80);
    const frontX = Number((backX + ux * span).toFixed(3));
    const frontY = Number((backY + uy * span).toFixed(3));
    const roadX = Number(rawRoadX.toFixed(3));
    const roadY = Number(rawRoadY.toFixed(3));
    const cx = Number(((backX + frontX) * 0.5).toFixed(3));
    const cy = Number(((backY + frontY) * 0.5).toFixed(3));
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
      (kind === 'residential' && b.tier === 3)
    ) {
      style = 'driveway';
    } else if (
      kind === 'residential' ||
      b.category === 'home' ||
      b.category === 'family' ||
      b.category === 'safehouse'
    ) {
      style = 'steps_garden';
    }

    const doorElev = Number(getTerrainBaseElevation(b.doorX, b.doorY).toFixed(3));
    const curbBase = getTerrainBaseElevation(frontX, frontY);
    const curbElev = Number(
      (
        curbBase +
        (nearest.road.sidewalkWidth > 0 && nearest.road.style !== 'country' ? ELEVATION_SIDEWALK : 0)
      ).toFixed(3)
    );
    const hasGatePillars = Boolean(
      style === 'cobble_court' || (style === 'steps_garden' && (kind === 'special' || (b.tier || 1) >= 2))
    );
    const hasFrontHedge = Boolean(style === 'steps_garden' && span >= 0.46);

    const surface = style === 'cobble_court' ? 'heidelberg_cobble' : style;

    aprons.push({
      id: `apron_${bid}`,
      buildingId: bid,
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
      yaw,
      backX: Number(backX.toFixed(3)),
      backY: Number(backY.toFixed(3)),
      doorX: b.doorX,
      doorY: b.doorY,
      roadX: frontX,
      roadY: frontY,
      curbX: roadX,
      curbY: roadY,
      doorElev,
      curbElev,
      hasGatePillars,
      hasFrontHedge,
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
  for (let pIdx = 0; pIdx < PLAZAS.length; pIdx++) {
    if (pointInPolygon(x, y, PLAZAS[pIdx])) return false;
  }
  for (let bIdx = 0; bIdx < PARK_OVERLOOK_BAYS.length; bIdx++) {
    if (obbContainsPoint(PARK_OVERLOOK_BAYS[bIdx].obb, x, y, r + 0.12)) return false;
  }
  // Keep Schloss Heidelberg eastern forecourt & ramp sightline completely unobstructed
  if (x >= 2.25 && x <= 4.38 && y >= 2.70 && y <= 4.00) return false;
  if (!allowBeach && pointInPolygon(x, y, WATER_POLYGONS.crescentBeach)) return false;
  if (!allowBeach && pointInPolygon(x, y, WATER_POLYGONS.westSandSpit)) return false;

  for (let ppIdx = 0; ppIdx < PARK_PATHS.length; ppIdx++) {
    const pp = PARK_PATHS[ppIdx];
    if (projectPointToPolyline(x, y, pp.points).dist < (pp.width || 0.16) * 0.5 + r + 0.12) {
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
  // 1) Olympiapark Promenade, Level Pergola Hilltop & Paved Olympiasee Overlook Bay
  { modelKey: 'sp_pergola_gazebo', x: 8.72, y: 1.04, yaw: 0, radius: 0.28, solid: true, parkId: 'olympiapark' },
  { modelKey: 'sp_flowerbed_round', x: 8.08, y: 1.04, yaw: 0, radius: 0.20, solid: false, parkId: 'olympiapark' },
  { modelKey: 'sp_flowerbed_round', x: 9.36, y: 1.04, yaw: 0.25, radius: 0.20, solid: false, parkId: 'olympiapark' },
  { modelKey: 'sp_flowerbed_rect', x: 10.24, y: 1.38, yaw: 0.12, radius: 0.22, solid: false, parkId: 'olympiapark' },
  { modelKey: 'sp_park_bench', x: 8.95, y: 1.72, yaw: 0.05, radius: 0.12, solid: false, parkId: 'olympiapark', onOverlookBay: true, bayId: 'bay_olympiasee' },
  { modelKey: 'sp_trash_bin', x: 9.14, y: 1.71, yaw: 0.05, radius: 0.08, solid: false, parkId: 'olympiapark', onOverlookBay: true, bayId: 'bay_olympiasee' },
  { modelKey: 'sp_park_lamp', x: 8.75, y: 1.73, yaw: 0.05, radius: 0.07, solid: false, parkId: 'olympiapark', onOverlookBay: true, bayId: 'bay_olympiasee' },
  { modelKey: 'sp_park_lamp', x: 7.78, y: 1.82, yaw: 0, radius: 0.07, solid: false, parkId: 'olympiapark' },
  { modelKey: 'sp_park_lamp', x: 9.95, y: 1.36, yaw: 0, radius: 0.07, solid: false, parkId: 'olympiapark' },
  { modelKey: 'sp_drinking_fountain', x: 7.46, y: 1.98, yaw: -0.6, radius: 0.12, solid: true, parkId: 'olympiapark' },

  // 2) Westpark Lake Loop & Paved Westpark Pond Overlook Bay
  { modelKey: 'sp_pergola_gazebo', x: 0.85, y: 7.05, yaw: Math.PI * 0.35, radius: 0.28, solid: true, parkId: 'westpark' },
  { modelKey: 'sp_park_bench', x: 2.42, y: 6.94, yaw: 0, radius: 0.12, solid: false, parkId: 'westpark', onOverlookBay: true, bayId: 'bay_westpark_pond' },
  { modelKey: 'sp_trash_bin', x: 2.60, y: 6.94, yaw: 0, radius: 0.08, solid: false, parkId: 'westpark', onOverlookBay: true, bayId: 'bay_westpark_pond' },
  { modelKey: 'sp_park_lamp', x: 2.23, y: 6.94, yaw: 0, radius: 0.07, solid: false, parkId: 'westpark', onOverlookBay: true, bayId: 'bay_westpark_pond' },
  { modelKey: 'sp_flowerbed_round', x: 2.35, y: 8.85, yaw: 0, radius: 0.20, solid: false, parkId: 'westpark' },
  { modelKey: 'sp_flowerbed_rect', x: 3.18, y: 8.72, yaw: -0.15, radius: 0.22, solid: false, parkId: 'westpark' },
  { modelKey: 'sp_park_bench', x: 1.95, y: 8.76, yaw: Math.PI, radius: 0.12, solid: false, parkId: 'westpark' },
  { modelKey: 'sp_trash_bin', x: 1.76, y: 8.74, yaw: 0, radius: 0.08, solid: false, parkId: 'westpark' },
  { modelKey: 'sp_park_lamp', x: 1.22, y: 8.58, yaw: 0, radius: 0.07, solid: false, parkId: 'westpark' },
  { modelKey: 'sp_park_lamp', x: 3.22, y: 6.62, yaw: 0, radius: 0.07, solid: false, parkId: 'westpark' },
  { modelKey: 'sp_drinking_fountain', x: 1.85, y: 6.52, yaw: 0, radius: 0.12, solid: true, parkId: 'westpark' },

  // 3) Schlossgarten Heidelberg & Dead-Level Schlosshof Terrace (ZERO tilted-grass props!)
  { modelKey: 'sp_flowerbed_round', x: 3.06, y: 2.75, yaw: 0, radius: 0.18, solid: false, parkId: 'heidelberg_garden', allowPlazaEdge: true },
  { modelKey: 'sp_flowerbed_round', x: 3.06, y: 3.95, yaw: 0, radius: 0.18, solid: false, parkId: 'heidelberg_garden', allowPlazaEdge: true },
  { modelKey: 'sp_park_lamp', x: 2.68, y: 2.75, yaw: 0, radius: 0.07, solid: false, parkId: 'heidelberg_garden', allowPlazaEdge: true },
  { modelKey: 'sp_park_lamp', x: 2.68, y: 3.95, yaw: 0, radius: 0.07, solid: false, parkId: 'heidelberg_garden', allowPlazaEdge: true },
  { modelKey: 'sp_park_lamp', x: 3.58, y: 2.83, yaw: 0, radius: 0.07, solid: false, parkId: 'heidelberg_garden', allowNearSidewalk: true },
  { modelKey: 'sp_park_lamp', x: 3.58, y: 3.87, yaw: 0, radius: 0.07, solid: false, parkId: 'heidelberg_garden', allowNearSidewalk: true },
  { modelKey: 'sp_park_bench', x: 1.38, y: 5.26, yaw: Math.PI, radius: 0.12, solid: false, parkId: 'heidelberg_garden', onOverlookBay: true, bayId: 'bay_heidelberg_garden' },
  { modelKey: 'sp_trash_bin', x: 1.56, y: 5.26, yaw: Math.PI, radius: 0.08, solid: false, parkId: 'heidelberg_garden', onOverlookBay: true, bayId: 'bay_heidelberg_garden' },
  { modelKey: 'sp_park_lamp', x: 1.20, y: 5.26, yaw: 0, radius: 0.07, solid: false, parkId: 'heidelberg_garden', onOverlookBay: true, bayId: 'bay_heidelberg_garden' },

  // 4) Isarauen Riverside Parks & Paved Isarauen Overlook Bay
  { modelKey: 'sp_park_bench', x: 25.44, y: 2.55, yaw: -Math.PI * 0.5, radius: 0.12, solid: false, parkId: 'isarauen_east' },
  { modelKey: 'sp_park_bench', x: 25.42, y: 3.55, yaw: -Math.PI * 0.5, radius: 0.12, solid: false, parkId: 'isarauen_east' },
  { modelKey: 'sp_trash_bin', x: 25.44, y: 2.74, yaw: -Math.PI * 0.5, radius: 0.08, solid: false, parkId: 'isarauen_east' },
  { modelKey: 'sp_park_lamp', x: 25.40, y: 1.95, yaw: 0, radius: 0.07, solid: false, parkId: 'isarauen_east' },
  { modelKey: 'sp_flowerbed_round', x: 25.55, y: 4.05, yaw: 0, radius: 0.18, solid: false, parkId: 'isarauen_east' },
  { modelKey: 'sp_park_bench', x: 19.76, y: 11.25, yaw: Math.PI * 0.5, radius: 0.12, solid: false, parkId: 'isarauen_west', onOverlookBay: true, bayId: 'bay_isarauen_west' },
  { modelKey: 'sp_trash_bin', x: 19.76, y: 11.09, yaw: Math.PI * 0.5, radius: 0.08, solid: false, parkId: 'isarauen_west', onOverlookBay: true, bayId: 'bay_isarauen_west' },
  { modelKey: 'sp_park_lamp', x: 19.76, y: 11.41, yaw: 0, radius: 0.07, solid: false, parkId: 'isarauen_west', onOverlookBay: true, bayId: 'bay_isarauen_west' },

  // 5) Allianz-Stadionpark & Esplanade + Transit Bus Shelters
  { modelKey: 'sp_flowerbed_rect', x: 26.82, y: 10.68, yaw: Math.PI * 0.5, radius: 0.20, solid: false, parkId: 'allianz_stadionpark', allowPlazaEdge: true },
  { modelKey: 'sp_flowerbed_rect', x: 26.82, y: 12.82, yaw: Math.PI * 0.5, radius: 0.20, solid: false, parkId: 'allianz_stadionpark', allowPlazaEdge: true },
  { modelKey: 'sp_park_bollard', x: 26.94, y: 11.08, yaw: 0, radius: 0.06, solid: false, parkId: 'allianz_stadionpark', allowPlazaEdge: true },
  { modelKey: 'sp_park_bollard', x: 26.94, y: 12.42, yaw: 0, radius: 0.06, solid: false, parkId: 'allianz_stadionpark', allowPlazaEdge: true },
  { modelKey: 'sp_pergola_gazebo', x: 25.55, y: 13.72, yaw: 0, radius: 0.28, solid: true, parkId: 'allianz_stadionpark' },
  { modelKey: 'sp_park_bench', x: 26.05, y: 14.22, yaw: Math.PI, radius: 0.12, solid: false, parkId: 'allianz_stadionpark' },
  { modelKey: 'sp_trash_bin', x: 26.25, y: 14.18, yaw: 0, radius: 0.08, solid: false, parkId: 'allianz_stadionpark' },
  { modelKey: 'sp_drinking_fountain', x: 26.52, y: 13.72, yaw: -Math.PI * 0.5, radius: 0.12, solid: true, parkId: 'allianz_stadionpark' },
  { modelKey: 'sp_park_lamp', x: 25.15, y: 14.12, yaw: 0, radius: 0.07, solid: false, parkId: 'allianz_stadionpark' },
  { modelKey: 'sp_bus_shelter', x: 26.76, y: 13.15, yaw: Math.PI * 0.5, radius: 0.18, solid: true, parkId: 'allianz_stadionpark', allowNearSidewalk: true },
  { modelKey: 'sp_bus_shelter', x: 8.55, y: 3.68, yaw: 0, radius: 0.18, solid: true, parkId: 'olympiapark', allowNearSidewalk: true },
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
  if (!allowPlazaEdge && PLAZAS.some((plz) => pointInPolygon(x, y, plz))) continue;
  const rInfo = distToAnyRoad(x, y);
  const minRoadClr = allowNearSidewalk || allowPlazaEdge ? 0.04 : radius + 0.08;
  if (rInfo && rInfo.clearDist < minRoadClr) continue;
  if (projectPointToPolyline(x, y, RAIL_SPLINE._table.points).dist < radius + 0.40) continue;
  if (isNearDoorOrPortal(x, y, radius + 0.45)) continue;
  if (isNearPropertyFence(x, y, radius + 0.12)) continue;
  if (occupiedObbs.some((o) => obbContainsPoint(o, x, y, radius + 0.12))) continue;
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

// Precompute junction & cobble_street mouth exclusion centers so zero streetlight/lantern spawns within < 0.85u
const lampExclusionPts = Object.values(ROAD_NODES).map((coord) => [coord[0], coord[1]]);
for (const rd of ROAD_SPLINES) {
  if (rd.style === 'cobble_street' && rd._table?.points?.length > 1) {
    const first = rd._table.points[0];
    const last = rd._table.points[rd._table.points.length - 1];
    lampExclusionPts.push([first.x, first.y], [last.x, last.y]);
  }
}

// Street furniture (lanterns along sidewalks, benches in central plazas, beach umbrellas)
for (const road of ROAD_SPLINES) {
  if (road.style === 'country' || road.isRoundabout) continue;
  const step = road.isBridge ? 2.4 : road.style === 'boulevard' ? 2.6 : 3.2;
  const total = road._table.totalLength;
  for (let s = 1.2; s < total - 1.0; s += step) {
    const idx = Math.min(
      road._table.points.length - 1,
      Math.floor((s / Math.max(total, 1e-6)) * (road._table.points.length - 1))
    );
    const p = road._table.points[idx];
    const n = road._table.normals[idx];
    const side = (Math.floor(s / step) % 2 === 0 ? 1 : -1) * (road.halfWidth + Math.max(0.08, road.sidewalkWidth * 0.72));
    const fx = p.x + n.x * side;
    const fy = p.y + n.y * side;
    if (lampExclusionPts.some(([ex, ey]) => dist2D(fx, fy, ex, ey) < 0.85)) continue;
    if (
      ROAD_SPLINES.some(
        (other) =>
          other.id !== road.id &&
          projectPointToPolyline(fx, fy, other._table.points).dist < other.halfWidth + 0.08
      )
    ) {
      continue;
    }
    if (isNearDoorOrPortal(fx, fy, 0.5)) continue;
    if (occupiedObbs.some((o) => obbContainsPoint(o, fx, fy, 0.14))) continue;
    if (!road.isBridge && isPointInAnyWater(fx, fy, 0.08)) continue;
    if (STREET_FURNITURE.some((f) => dist2D(fx, fy, f.x, f.y) < 1.2)) continue;
    if (PARK_FURNITURE.some((pf) => dist2D(fx, fy, pf.x, pf.y) < 0.35)) continue;
    STREET_FURNITURE.push({
      id: `lamp_${STREET_FURNITURE.length + 1}`,
      kind:
        road.style === 'promenade' || road.style === 'sand_road' || road.style === 'cobble_street'
          ? 'lantern'
          : 'streetlight',
      x: Number(fx.toFixed(3)),
      y: Number(fy.toFixed(3)),
      yaw: Number(Math.atan2(n.x, n.y).toFixed(3)),
      radius: 0.05,
      solid: false,
      region: getRegionForPoint(fx, fy),
    });
  }
}

// Benches & fountains in central plazas
const FEATURE_PROPS = [
  { kind: 'fountain', x: 15.45, y: 7.75, radius: 0.2, solid: true, region: 'munich' },
  { kind: 'fountain', x: 31.1, y: 6.75, radius: 0.18, solid: true, region: 'deggendorf_wald' },
  { kind: 'bench', x: 14.45, y: 8.55, radius: 0.1, solid: false, region: 'munich' },
  { kind: 'bench', x: 16.45, y: 8.55, radius: 0.1, solid: false, region: 'munich' },
];
for (const fp of FEATURE_PROPS) {
  if (occupiedObbs.some((o) => obbContainsPoint(o, fp.x, fp.y, 0.16))) continue;
  if (isPointInAnyWater(fp.x, fp.y, 0.1)) continue;
  STREET_FURNITURE.push({
    id: `prop_${STREET_FURNITURE.length + 1}`,
    ...fp,
    yaw: 0,
  });
}

// Beach umbrellas scattered organically along Praia do Barranco
for (let x = 5.2; x <= 31.8; x += 2.65) {
  const ux = x + (rng() - 0.5) * 0.65;
  const uy = 20.38 + Math.sin(((ux - 4) / 28) * Math.PI) * 0.42 + (rng() - 0.5) * 0.18;
  if (isPointInAnyWater(ux, uy, 0.22)) continue;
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

// Docks & Piers
export const PIERS = [
  { id: 'pier_olympiasee', name: 'Olympiasee-Steg', x: 9.32, y: 2.14, length: 0.78, width: 0.26, yaw: 0 },
  { id: 'pier_westpark', name: 'Westpark-Holzsteg', x: 3.04, y: 7.45, length: 0.62, width: 0.24, yaw: -Math.PI / 2 },
  { id: 'pier_barranco_west', name: 'Algarve-Steg West', x: 10.2, y: 21.1, length: 1.4, width: 0.36, yaw: Math.PI },
  { id: 'pier_barranco_east', name: 'Algarve-Steg Ost', x: 25.4, y: 21.1, length: 1.4, width: 0.36, yaw: Math.PI },
];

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
  parkZones: PARK_ZONES,
  parkPaths: PARK_PATHS,
  parkOverlookBays: PARK_OVERLOOK_BAYS,
  parkPergolaPlateaus: PARK_PERGOLA_PLATEAUS,
  parkFurniture: PARK_FURNITURE,
  microPlateaus: MICRO_PLATEAUS,
  plazas: PLAZAS,
  heidelbergCobblePlazas: HEIDELBERG_COBBLE_PLAZAS,
  cafeSchwabingTerrace: CAFE_SCHWABING_TERRACE,
  oktoberfestPlaza: OKTOBERFEST_PLAZA,
  schlossPlaza: SCHLOSS_PLAZA,
  allianzEsplanade: ALLIANZ_ESPLANADE,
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
 * capped aprons, sidewalk-safe propertyFences, and clear walkable doors/portals.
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
  ];

  // 1) Zero OBB overlaps across all buildings, landmarks, residential & row houses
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

  // 2) Road/sidewalk, rail (>= 0.36) & water intrusions for special buildings + non-arch/non-offshore landmarks
  const railPts = bp.railSpline?._table?.points || [];
  const checkIntrusions = [
    ...bp.specialBuildings.map((b) => ({ id: b.id, kind: 'special', obb: b.obb, cx: b.cx, cy: b.cy })),
    ...bp.landmarks
      .filter((l) => !l.isOffshore && !l.isPassThroughArch)
      .map((l) => ({ id: l.id, kind: 'landmark', obb: l.obb, cx: l.cx, cy: l.cy })),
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

  // 4) Walkable subway portals
  for (const p of bp.subwayPortals) {
    if (isPointInAnyWater(p.x, p.y, 0)) {
      issues.push(`Subway portal ${p.id} inside water`);
    }
    if (railPts.length > 1 && projectPointToPolyline(p.x, p.y, railPts).dist < 0.36) {
      issues.push(`Subway portal ${p.id} too close to rail`);
    }
    for (const s of allStructures) {
      if (s.isPassThroughArch) continue;
      if (obbContainsPoint(s.obb, p.x, p.y, 0.08)) {
        issues.push(`Subway portal ${p.id} inside collider ${s.id}`);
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
