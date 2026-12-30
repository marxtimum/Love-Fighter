// Project Love Fighter v3.8.0 (Phase 5) — Third-Person 3D Facade Signs, Storefront Awnings,
// Cobalt-Blue Enameled House Numbers, Street-Name Posts & True-Compass 3D Directional Wayfinding Signposts.
// Designed for crystal-clear legibility at Third-Person (`chase3d`) camera height (`y = 2.2 m – 4.8 m`)
// in the warm Palworld / SimplePoly Urban aesthetic, with 100% off-asphalt placement (`isOnRoad === false`).

import * as THREE from 'three';
import * as HeightField from '../schema/heightField.js';
import {
  clamp,
  dist2D,
  distanceToPolygonEdge,
  obbContainsPoint,
  pointInPolygon,
  projectPointToPolyline,
  sampleByArcLength,
} from '../spline/splineMath.js';
import { ensureArchitecturalUVs, getPalworldSurfaceMaps } from './palworldMaterials.js';

const TILE = 10;

function safeGetPalworldSurfaceMaps(kind) {
  if (typeof document === 'undefined') return null;
  try {
    return getPalworldSurfaceMaps(kind);
  } catch (_) {
    return null;
  }
}

function makeCanvas2D(w, h) {
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(w, h);
  }
  const noop = () => {};
  const grad = { addColorStop: noop };
  const ctx = {
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    font: '16px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    shadowColor: 'transparent',
    shadowBlur: 0,
    fillRect: noop,
    clearRect: noop,
    strokeRect: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    arc: noop,
    ellipse: noop,
    roundRect: noop,
    fill: noop,
    stroke: noop,
    clip: noop,
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    setLineDash: noop,
    fillText: noop,
    strokeText: noop,
    measureText: (t) => ({ width: String(t || '').length * 10 }),
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
  };
  return { width: w, height: h, getContext: () => ctx };
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

const getBaseElev = (wx, wy, bp) =>
  typeof HeightField.getTerrainBaseElevation === 'function'
    ? HeightField.getTerrainBaseElevation(wx, wy, bp)
    : 0;

// Exact 12-point building seating calculation synchronized 1:1 with landmarksAndEstates3D.js
const PERIMETER_12_OFFSETS = [
  [-1.0, -1.0],
  [-0.5, -1.0],
  [0.0, -1.0],
  [0.5, -1.0],
  [1.0, -1.0],
  [1.0, 0.0],
  [1.0, 1.0],
  [0.5, 1.0],
  [0.0, 1.0],
  [-0.5, 1.0],
  [-1.0, 1.0],
  [-1.0, 0.0],
];

function computeBuildingSeating(wx, wy, footprintW, footprintD, yaw, blueprint) {
  const baseY = getBaseElev(wx, wy, blueprint);
  const hw = (footprintW || 1.0) * 0.5;
  const hd = (footprintD || 0.8) * 0.5;
  const cy = Math.cos(yaw || 0);
  const sy = Math.sin(yaw || 0);

  let minCornerY = baseY;
  let maxCornerY = baseY;
  for (let i = 0; i < PERIMETER_12_OFFSETS.length; i++) {
    const lx = PERIMETER_12_OFFSETS[i][0] * hw;
    const lz = PERIMETER_12_OFFSETS[i][1] * hd;
    const cx = wx + lx * cy + lz * sy;
    const cz = wy - lx * sy + lz * cy;
    const e = getBaseElev(cx, cz, blueprint);
    if (e < minCornerY) minCornerY = e;
    if (e > maxCornerY) maxCornerY = e;
  }
  const elevSpread = maxCornerY - minCornerY;
  const isHillside = elevSpread > 0.08 || baseY > 0.2;
  const seatY = isHillside
    ? Math.max(0, baseY - 0.06, maxCornerY - 0.14)
    : Math.max(0, baseY, maxCornerY - 0.08);
  return { baseY, minCornerY, maxCornerY, elevSpread, isHillside, seatY };
}

// ---------------------------------------------------------------------------
// Curated German Facade Sign, Awning & Landmark Specifications
// ---------------------------------------------------------------------------
const SPECIAL_SIGN_SPECS = {
  sendling: {
    title: 'DACHGESCHOSS SENDLING',
    subtitle: 'LIEBESNEST · MÜNCHEN-SÜD',
    icon: '🏠',
    bgTop: '#065f46',
    bgBot: '#043f2e',
    border: '#fbbf24',
    text: '#fffbeb',
    frame: 'wood',
    mount: 'wall',
    widthM: 2.9,
    heightM: 0.78,
    yM: 3.12,
  },
  autohaus: {
    title: 'AUTOHAUS MÜNCHEN',
    subtitle: 'SIGGIS TUNING & SCHRAUBERHALLE',
    icon: '🏎️',
    bgTop: '#1e293b',
    bgBot: '#0f172a',
    border: '#facc15',
    text: '#fef08a',
    frame: 'iron',
    mount: 'billboard',
    widthM: 3.85,
    heightM: 0.96,
    yM: 3.55,
  },
  tum: {
    title: 'TUM · TECHNISCHE UNI',
    subtitle: 'EXZELLENZ-CAMPUS MÜNCHEN',
    icon: '🎓',
    bgTop: '#1d4ed8',
    bgBot: '#1e3a8a',
    border: '#e0f2fe',
    text: '#ffffff',
    frame: 'steel',
    mount: 'wall',
    widthM: 4.55,
    heightM: 0.56,
    sideX: -1.63, // Centered on main portico architrave in tum.glb (scaled 1.0495x)
    yM: 7.17,     // Spans 6.89..7.45m: cleanly ABOVE columns (6.87m) & BELOW pediment crest (7.49m)!
    zOffsetM: -0.62, // Proud at z=4.925m in front of architrave stone face (4.59m), zero column clip!
    allowHighMount: true,
  },
  hotel: {
    title: 'HOTEL & WAFFEN',
    subtitle: 'GOLDENER SCHLÜSSEL · VIKTOR',
    icon: '🏨',
    bgTop: '#881337',
    bgBot: '#4c0519',
    border: '#fbbf24',
    text: '#fff1f2',
    frame: 'brass',
    mount: 'billboard',
    widthM: 3.45,
    heightM: 0.88,
    yM: 3.48,
  },
  bleriot: {
    title: 'BLERIOTSTR. 45 · KUSCHELHEIM',
    subtitle: 'ROOFTOP-LOUNGE · MÜNCHEN-NORD',
    icon: '🏡',
    bgTop: '#9a3412',
    bgBot: '#6c240c',
    border: '#fde68a',
    text: '#fffbeb',
    frame: 'brass',
    mount: 'wall',
    widthM: 3.5,
    heightM: 0.84,
    yM: 3.3,
  },
  oktoberfest: {
    title: 'FESTZELT THERESIENWIESE',
    subtitle: 'OKTOBERFEST · BIER & RING',
    icon: '🍺',
    bgTop: '#0369a1',
    bgBot: '#0c4a6e',
    border: '#fbbf24',
    text: '#fffbeb',
    frame: 'brass',
    mount: 'wall',
    widthM: 3.8,
    heightM: 0.92,
    yM: 3.62,
  },
  bank: {
    title: 'BANKHAUS ZENTRUM',
    subtitle: 'GROSSBANK AM MARIENPLATZ',
    icon: '🏦',
    bgTop: '#1e293b',
    bgBot: '#0f172a',
    border: '#eab308',
    text: '#f8fafc',
    frame: 'brass',
    mount: 'wall',
    widthM: 3.15,
    heightM: 0.84,
    yM: 3.42,
  },
  careteria: {
    title: 'CARETERIA',
    subtitle: 'ESPRESSO & IMPRO-BÜHNE',
    icon: '☕',
    bgTop: '#78350f',
    bgBot: '#451a03',
    border: '#fcd34d',
    text: '#fffbeb',
    frame: 'wood',
    mount: 'wall',
    widthM: 2.85,
    heightM: 0.78,
    yM: 3.48,
    awning: 'emerald_cream',
  },
  juwelier: {
    title: 'JUWELIER KRONPRINZ',
    subtitle: 'DIAMANTEN & FEINE UHREN',
    icon: '💎',
    bgTop: '#0f2942',
    bgBot: '#081829',
    border: '#fbbf24',
    text: '#fef9c3',
    frame: 'brass',
    mount: 'wall',
    widthM: 2.95,
    heightM: 0.8,
    yM: 3.48,
    awning: 'navy_gold',
  },
  mediamarkt: {
    title: 'MEDIAMARKT',
    subtitle: 'ELEKTRONIK · EURO-INDUSTRIEPARK',
    icon: '📺',
    bgTop: '#dc2626',
    bgBot: '#991b1b',
    border: '#ffffff',
    text: '#ffffff',
    frame: 'steel',
    mount: 'billboard',
    widthM: 3.95,
    heightM: 0.98,
    yM: 3.52,
  },
  mcfit: {
    title: 'MCFIT GYM',
    subtitle: '24H EISEN · RING & PARK',
    icon: '💪',
    bgTop: '#18181b',
    bgBot: '#09090b',
    border: '#facc15',
    text: '#fde047',
    frame: 'iron',
    mount: 'billboard',
    widthM: 3.55,
    heightM: 0.9,
    yM: 3.45,
  },
  hafenpub: {
    title: 'HAFEN-PUB',
    subtitle: 'ZUM ROSTIGEN ANKER',
    icon: '⚓',
    bgTop: '#5c2410',
    bgBot: '#3b1508',
    border: '#f59e0b',
    text: '#ffedd5',
    frame: 'wood',
    mount: 'wall',
    widthM: 2.95,
    heightM: 0.82,
    yM: 3.22,
  },
  polizei: {
    title: 'POLIZEIREVIER',
    subtitle: 'INSPEKTION OSTBAHNHOF',
    icon: '🚔',
    bgTop: '#1e40af',
    bgBot: '#172554',
    border: '#bae6fd',
    text: '#ffffff',
    frame: 'steel',
    mount: 'billboard',
    widthM: 3.5,
    heightM: 0.88,
    yM: 3.52,
  },
  kredithai: {
    title: 'KREDITHAI',
    subtitle: 'INKASSO DON LUIGI · SOFORTGELD',
    icon: '💸',
    bgTop: '#365314',
    bgBot: '#1a2e05',
    border: '#eab308',
    text: '#ecfccb',
    frame: 'brass',
    mount: 'wall',
    widthM: 2.95,
    heightM: 0.8,
    yM: 3.2,
  },
  braukueche: {
    title: 'BRAUKÜCHE',
    subtitle: 'HEISEN-BEPPI · FEINCHEMIE',
    icon: '🧪',
    bgTop: '#064e3b',
    bgBot: '#022c22',
    border: '#6ee7b7',
    text: '#ecfdf5',
    frame: 'iron',
    mount: 'wall',
    widthM: 3.0,
    heightM: 0.82,
    yM: 3.5,
    awning: 'terracotta_cream',
  },
  festival: {
    title: 'ISLE OF SUMMER',
    subtitle: 'GLEIS 44 · OPEN-AIR RAVE',
    icon: '🎪',
    bgTop: '#0e7490',
    bgBot: '#164e63',
    border: '#fde047',
    text: '#ecfeff',
    frame: 'iron',
    mount: 'archway',
    widthM: 2.9,
    heightM: 0.74,
  },
  christiane: {
    // CRITICAL RULE: christiane.glb already has baked 3D 'Ladenburger Str. 80' plaque on ground floor;
    // mount a tasteful wrought-iron projecting guild/musiksalon bracket sign cleanly off to the side!
    title: 'LADENBURGER STR. 80',
    subtitle: 'MUSIKSALON · HEIDELBERG',
    icon: '🎹',
    bgTop: '#3b1d5e',
    bgBot: '#24103d',
    border: '#fbbf24',
    text: '#fef3c7',
    frame: 'brass',
    mount: 'bracket',
    widthM: 1.48,
    heightM: 0.56,
    yM: 3.28,
    sideX: 2.75,
  },
  hunding: {
    title: 'HUNDING · BAYERWALD',
    subtitle: 'FAMILIENHOF & WALDSTUBE',
    icon: '🌲',
    bgTop: '#14532d',
    bgBot: '#052e16',
    border: '#fcd34d',
    text: '#f0fdf4',
    frame: 'wood',
    mount: 'wall',
    widthM: 3.3,
    heightM: 0.84,
    yM: 3.26,
  },
  ayahuasca: {
    title: 'AYAHUASCA RETREAT',
    subtitle: 'SCHAMANEN-COACHING · BARRANCO',
    icon: '🌿',
    bgTop: '#15803d',
    bgBot: '#052e16',
    border: '#fde047',
    text: '#fefce8',
    frame: 'wood',
    mount: 'wall',
    widthM: 2.95,
    heightM: 0.78,
    yM: 3.05,
  },
  schmuggel_bucht: {
    title: 'SCHMUGGEL-BUCHT',
    subtitle: 'KLIPPEN-CASINO · BARRANCO',
    icon: '🏝️',
    bgTop: '#0369a1',
    bgBot: '#082f49',
    border: '#fde047',
    text: '#f0f9ff',
    frame: 'wood',
    mount: 'post',
    widthM: 2.25,
    heightM: 0.64,
  },
  airport_muc: {
    title: 'FLUGHAFEN MÜNCHEN',
    subtitle: 'TERMINAL MUC · ABFLUG',
    icon: '✈️',
    bgTop: '#0284c7',
    bgBot: '#075985',
    border: '#f8fafc',
    text: '#ffffff',
    frame: 'steel',
    mount: 'billboard',
    widthM: 4.15,
    heightM: 0.98,
    yM: 3.72,
  },
  airport_ost: {
    title: 'FLUGPLATZ DEGGENDORF',
    subtitle: 'TOR ZUM BAYERISCHEN WALD',
    icon: '🛩️',
    bgTop: '#0369a1',
    bgBot: '#0c4a6e',
    border: '#e0f2fe',
    text: '#ffffff',
    frame: 'steel',
    mount: 'wall',
    widthM: 3.75,
    heightM: 0.9,
    yM: 3.42,
  },
  airport_sued: {
    title: 'FLUGPLATZ BARRANCO',
    subtitle: 'ALGARVE COASTAL AIRFIELD',
    icon: '🛫',
    bgTop: '#0f766e',
    bgBot: '#134e4a',
    border: '#ccfbf1',
    text: '#ffffff',
    frame: 'steel',
    mount: 'wall',
    widthM: 3.5,
    heightM: 0.86,
    yM: 3.26,
  },
  absteige_ost: {
    title: 'PENSION OSTBAHNHOF',
    subtitle: 'ZIMMER FREI · DISKRET',
    icon: '🛏️',
    bgTop: '#7c2d12',
    bgBot: '#431407',
    border: '#fed7aa',
    text: '#fff7ed',
    frame: 'wood',
    mount: 'wall',
    widthM: 2.75,
    heightM: 0.76,
    yM: 3.08,
  },
  airbnb_glockenbach: {
    title: 'AIRBNB GLOCKENBACH',
    subtitle: 'DESIGN-LOFT · SMART-LOCK',
    icon: '🔑',
    bgTop: '#5b21b6',
    bgBot: '#3b0764',
    border: '#e9d5ff',
    text: '#faf5ff',
    frame: 'iron',
    mount: 'wall',
    widthM: 2.8,
    heightM: 0.76,
    yM: 3.16,
  },
  airbnb_sued: {
    title: 'QUINTA DO BARRANCO',
    subtitle: 'KLIPPEN-VILLA · ALGARVE',
    icon: '🏖️',
    bgTop: '#0369a1',
    bgBot: '#0c4a6e',
    border: '#fde047',
    text: '#fffbeb',
    frame: 'wood',
    mount: 'wall',
    widthM: 2.65,
    heightM: 0.72,
    yM: 2.88,
  },
  spielplatz_westpark: {
    title: 'SPIELPLATZ WESTPARK',
    subtitle: 'NACHBARSCHAFTS-PARK',
    icon: '🛝',
    bgTop: '#15803d',
    bgBot: '#14532d',
    border: '#fde047',
    text: '#fefce8',
    frame: 'wood',
    mount: 'post',
    widthM: 2.2,
    heightM: 0.62,
  },
  spielplatz_bogenhausen: {
    title: 'SPIELPLATZ BOGENHAUSEN',
    subtitle: 'PARK & KARUSSELL',
    icon: '🎠',
    bgTop: '#9d174d',
    bgBot: '#500724',
    border: '#fde68a',
    text: '#fdf2f8',
    frame: 'wood',
    mount: 'post',
    widthM: 2.25,
    heightM: 0.62,
  },
  spielplatz_sued: {
    title: 'STRAND-SPIELPLATZ',
    subtitle: 'PRAIA DO BARRANCO',
    icon: '🏖️',
    bgTop: '#0f766e',
    bgBot: '#134e4a',
    border: '#fde68a',
    text: '#f0fdfa',
    frame: 'wood',
    mount: 'post',
    widthM: 2.2,
    heightM: 0.62,
  },
  pfandhaus: {
    title: 'PFANDHAUS',
    subtitle: 'GOLD-GIESING · SOFORTBARGELD',
    icon: '⚖️',
    bgTop: '#854d0e',
    bgBot: '#422006',
    border: '#fde047',
    text: '#fefce8',
    frame: 'brass',
    mount: 'wall',
    widthM: 2.95,
    heightM: 0.8,
    yM: 3.48,
    awning: 'emerald_cream',
  },
  flohmarkt: {
    title: 'FLOHMARKT & RADL',
    subtitle: 'ISARAUEN · RADLBÖRSE & TRÖDEL',
    icon: '🚲',
    bgTop: '#0f766e',
    bgBot: '#115e59',
    border: '#fbbf24',
    text: '#fffbeb',
    frame: 'wood',
    mount: 'archway',
    widthM: 2.95,
    heightM: 0.74,
  },
  cafe_schwabing: {
    title: 'CAFÉ SCHWABING',
    subtitle: 'BISTRO LUITPOLD · SCHICKERIA',
    icon: '🥂',
    bgTop: '#9d174d',
    bgBot: '#500724',
    border: '#fde68a',
    text: '#fffbeb',
    frame: 'brass',
    mount: 'wall',
    widthM: 2.55,
    heightM: 0.74,
    yM: 3.46,
    awning: 'red_white',
  },
  strand_waffen: {
    title: 'STRAND-ARSENAL',
    subtitle: 'BARRANCO BOOM · SPEZIALBEDARF',
    icon: '🎯',
    bgTop: '#991b1b',
    bgBot: '#450a0a',
    border: '#fde047',
    text: '#fef2f2',
    frame: 'wood',
    mount: 'post',
    widthM: 2.25,
    heightM: 0.64,
  },
  helmut_huette: {
    title: 'HELMUTS POLARLICHT-HÜTTE',
    subtitle: 'GIPFEL-LOGE · ENDBOSS',
    icon: '🏔️',
    bgTop: '#1e3a8a',
    bgBot: '#0f172a',
    border: '#fbbf24',
    text: '#fef3c7',
    frame: 'wood',
    mount: 'wall',
    widthM: 3.15,
    heightM: 0.82,
    yM: 3.68,
    zOffsetM: -0.92, // Flush onto front gable beam above porch now that honor_arch_80 is removed
  },
  werner_hof: {
    title: 'WERNERS SATELLITEN-HOF',
    subtitle: 'OSTKAMM · BAYERISCHER WALD',
    icon: '📡',
    bgTop: '#78350f',
    bgBot: '#451a03',
    border: '#38bdf8',
    text: '#fef3c7',
    frame: 'wood',
    mount: 'wall',
    widthM: 3.3,
    heightM: 0.84,
    yM: 3.22,
    zOffsetM: -0.55, // Flush onto front timber eaves now that honor_arch_80 is removed
  },
  lotus_bistro: {
    title: 'LOTUS BISTRO',
    subtitle: 'WOK · MATCHA & GLÜCKSKEKSE',
    icon: '🍜',
    bgTop: '#b91c1c',
    bgBot: '#7f1d1d',
    border: '#fbbf24',
    text: '#fffbeb',
    frame: 'wood',
    mount: 'wall',
    widthM: 2.85,
    heightM: 0.78,
    yM: 3.48,
    awning: 'red_white',
  },
  atelier_rahmen: {
    title: 'FEDER & RAHMEN',
    subtitle: 'KUNST-ATELIER & PAPETERIE',
    icon: '🎨',
    bgTop: '#581c87',
    bgBot: '#3b0764',
    border: '#fbbf24',
    text: '#faf5ff',
    frame: 'brass',
    mount: 'wall',
    widthM: 2.85,
    heightM: 0.78,
    yM: 3.48,
    awning: 'navy_gold',
  },
  casa_nata: {
    title: 'CASA NATA',
    subtitle: 'PATISSERIE & PASTÉIS DE NATA',
    icon: '🥐',
    bgTop: '#b45309',
    bgBot: '#78350f',
    border: '#fde68a',
    text: '#fffbeb',
    frame: 'brass',
    mount: 'wall',
    widthM: 2.75,
    heightM: 0.78,
    yM: 3.48,
    awning: 'terracotta_cream',
  },
  bahnwaerter_thiel: {
    title: 'BAHNWÄRTER THIEL',
    subtitle: 'CONTAINERDORF · SCHLACHTHOF',
    icon: '🚂',
    bgTop: '#0f766e',
    bgBot: '#042f2e',
    border: '#f472b6',
    text: '#fdf2f8',
    frame: 'iron',
    mount: 'billboard',
    widthM: 3.65,
    heightM: 0.9,
    yM: 3.45,
  },
  sonebite: {
    title: 'SONEBITE STUDIO',
    subtitle: 'TANZ · FLOW & HANDSTAND',
    icon: '🤸',
    bgTop: '#5b21b6',
    bgBot: '#2e1065',
    border: '#38bdf8',
    text: '#f0f9ff',
    frame: 'steel',
    mount: 'wall',
    widthM: 3.35,
    heightM: 0.86,
    yM: 3.36,
  },
  therme_erding: {
    title: 'THERME ERDING',
    subtitle: 'THERMALBAD · PALMEN & SAUNA',
    icon: '🌴',
    bgTop: '#0369a1',
    bgBot: '#083344',
    border: '#2dd4bf',
    text: '#f0fdfa',
    frame: 'steel',
    mount: 'billboard',
    widthM: 3.95,
    heightM: 0.94,
    yM: 3.62,
  },
};

const LANDMARK_SIGN_SPECS = {
  deutsches_museum: {
    title: 'DEUTSCHES MUSEUM',
    subtitle: 'MEISTERWERKE DER WISSENSCHAFT',
    icon: '🏛️',
    bgTop: '#1e3a5f',
    bgBot: '#0f172a',
    border: '#fbbf24',
    text: '#fffbeb',
    frame: 'brass',
    mount: 'billboard',
    widthM: 3.7,
    heightM: 0.9,
    yM: 3.62,
  },
  allianz_arena: {
    title: 'ALLIANZ ARENA',
    subtitle: 'STADION MÜNCHEN · ESPLANADE',
    icon: '⚽',
    bgTop: '#1e3a8a',
    bgBot: '#7f1d1d',
    border: '#f8fafc',
    text: '#ffffff',
    frame: 'steel',
    mount: 'billboard',
    widthM: 4.3,
    heightM: 1.02,
    yM: 3.78,
  },
  heidelberger_schloss: {
    title: 'SCHLOSS HEIDELBERG',
    subtitle: 'KURPFÄLZISCHE RESIDENZ',
    icon: '🏰',
    bgTop: '#7c2d12',
    bgBot: '#451a03',
    border: '#fbbf24',
    text: '#fef3c7',
    frame: 'brass',
    mount: 'wall',
    widthM: 3.25,
    heightM: 0.86,
    yM: 3.12,
    sideX: 5.4, // Mounted on north flank wing clear of central arched gatehouse portal & schloss_auffahrt!
  },
  rathaus_deggendorf: {
    title: 'RATHAUS DEGGENDORF',
    subtitle: 'HISTORISCHER STADTPLATZ',
    icon: '🕰️',
    bgTop: '#334155',
    bgBot: '#0f172a',
    border: '#fbbf24',
    text: '#fffbeb',
    frame: 'brass',
    mount: 'wall',
    widthM: 3.25,
    heightM: 0.84,
    yM: 3.45,
  },
};

const AWNING_PALETTES = {
  red_white: ['#c81e1e', '#fffaf0'],
  emerald_cream: ['#067a56', '#fbf6e9'],
  navy_gold: ['#153462', '#f7d97e'],
  terracotta_cream: ['#c24b22', '#fff7e8'],
};

const STREET_DISPLAY_NAMES = {
  ladenburger_str: 'Ladenburger Str.',
  schloss_auffahrt: 'Schlossbergweg',
  polarlicht_weg: 'Polarlichtweg',
  west_spine: 'Westpark-Allee',
  ludwig_blvd: 'Ludwigstraße',
  sendling_north: 'Landsberger Str.',
  sendling_mid_link: 'Sendlinger Spange',
  sendling_tor_str: 'Sendlinger-Tor-Str.',
  media_west_ns: 'Viehhofstraße',
  south_harbor: 'Südhafenstraße',
  marien_ring: 'Marienplatz-Ring',
  marien_ludwigs_link: 'Zweibrückenstr.',
  museumsinsel_ave: 'Museumsinsel',
  ludwigs_ost_link: 'Rosenheimer Str.',
  tivoli_west_ave: 'Tivolistraße',
  tivoli_east_link: 'Tivolistraße',
  tivoli_bridge: 'Tivolibrücke',
  ludwigs_bridge_west: 'Ludwigsbrücke',
  ludwigs_bridge_east: 'Ludwigsbrücke',
  ost_allee: 'Ost-Allee',
  giesinger_ring: 'Giesinger Ring',
  bav_forest: 'Bayerwaldstraße',
  algarve_prom: 'Algarve-Promenade',
  west_spit_road: 'Palmen-Dünenweg',
  east_coast_bridge: 'Algarve-Brücke',
  spur_spielplatz_w: 'Westparkweg',
  spur_ayahuasca: 'Barranco-Weg',
};

function resolveStreetDisplayName(road, wx = 10) {
  if (!road) return '';
  if (road.id === 'olympia_ave') {
    return wx < 8.6 ? 'Bleriotstraße' : 'Olympia-Allee';
  }
  return STREET_DISPLAY_NAMES[road.id] || road.name || road.id || '';
}

// ---------------------------------------------------------------------------
// High-DPI CanvasTexture Generators (512×144 Facade, Awning, House#, Street, Arrow)
// ---------------------------------------------------------------------------
function createFacadeSignTexture(spec, disposables) {
  const w = 512;
  const h = 144;
  const c = makeCanvas2D(w, h);
  const ctx = c.getContext('2d');

  // Rich two-tone background gradient
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, spec.bgTop || '#1e293b');
  g.addColorStop(1, spec.bgBot || '#0f172a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Subtle top satin sheen
  const sheen = ctx.createLinearGradient(0, 0, 0, h * 0.46);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, w, h * 0.46);

  // Double inner architectural pinstripe border
  ctx.strokeStyle = spec.border || '#fbbf24';
  ctx.lineWidth = 5;
  drawRoundedRectPath(ctx, 9, 9, w - 18, h - 18, 12);
  ctx.stroke();

  ctx.globalAlpha = 0.42;
  ctx.lineWidth = 2;
  drawRoundedRectPath(ctx, 17, 17, w - 34, h - 34, 8);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Corner brass rivets
  ctx.fillStyle = spec.border || '#fbbf24';
  for (const [rx, ry] of [
    [24, 24],
    [w - 24, 24],
    [24, h - 24],
    [w - 24, h - 24],
  ]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Left emblem medallion
  const medX = 62;
  const medY = h * 0.5;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
  ctx.beginPath();
  ctx.arc(medX, medY, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = spec.border || '#fbbf24';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(medX, medY, 35, 0, Math.PI * 2);
  ctx.stroke();

  ctx.font = '38px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(spec.icon || '★', medX, medY + 2);

  // Auto-fitted bold German headline
  const textCenterX = 294;
  const maxTextW = w - 142;
  const title = String(spec.title || 'MÜNCHEN');
  let fontSize = 42;
  while (fontSize > 23) {
    ctx.font = `900 ${fontSize}px "Inter", "Space Grotesk", "Segoe UI", sans-serif`;
    if (ctx.measureText(title).width <= maxTextW) break;
    fontSize -= 2;
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
  ctx.fillText(title, textCenterX + 2, 56 + 3);
  ctx.fillStyle = spec.text || '#ffffff';
  ctx.fillText(title, textCenterX, 56);

  // Crisp divider bar & German subtitle
  ctx.fillStyle = spec.border || '#fbbf24';
  ctx.globalAlpha = 0.58;
  ctx.fillRect(textCenterX - Math.min(140, maxTextW * 0.42), 86, Math.min(280, maxTextW * 0.84), 2.2);
  ctx.globalAlpha = 1;

  if (spec.subtitle) {
    let subSize = 19;
    const sub = String(spec.subtitle);
    while (subSize > 13) {
      ctx.font = `700 ${subSize}px "Inter", "Space Grotesk", "Segoe UI", sans-serif`;
      if (ctx.measureText(sub).width <= maxTextW) break;
      subSize -= 1;
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillText(sub, textCenterX + 1.5, 108 + 1.5);
    ctx.fillStyle = spec.border || '#fde68a';
    ctx.fillText(sub, textCenterX, 108);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  disposables.push(tex);
  return tex;
}

function createAwningStripeTexture(paletteKey, disposables) {
  const [cA, cB] = AWNING_PALETTES[paletteKey] || AWNING_PALETTES.red_white;
  const w = 256;
  const h = 256;
  const c = makeCanvas2D(w, h);
  const ctx = c.getContext('2d');

  const stripes = 8;
  const sw = w / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? cA : cB;
    ctx.fillRect(i * sw, 0, sw + 1, h);
  }

  // Subtle woven canvas fabric shading along slope
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(0, 0, 0, 0.14)');
  g.addColorStop(0.28, 'rgba(255, 255, 255, 0.08)');
  g.addColorStop(0.88, 'rgba(0, 0, 0, 0.06)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0.22)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Crisp gold/cream trim ribbon near bottom valance hem
  ctx.fillStyle = 'rgba(255, 248, 220, 0.72)';
  ctx.fillRect(0, h - 16, w, 5);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  disposables.push(tex);
  return tex;
}

function createHouseNumberTexture(numStr, disposables) {
  const w = 160;
  const h = 128;
  const c = makeCanvas2D(w, h);
  const ctx = c.getContext('2d');

  // Classic German cobalt-blue enameled steel plaque (#0b3d91)
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#1249a8');
  g.addColorStop(1, '#092c6e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Crisp white enamel border & mounting screw eyelets
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 7;
  drawRoundedRectPath(ctx, 10, 10, w - 20, h - 20, 16);
  ctx.stroke();

  ctx.fillStyle = '#cbd5e1';
  for (const [sx, sy] of [
    [24, h * 0.5],
    [w - 24, h * 0.5],
  ]) {
    ctx.beginPath();
    ctx.arc(sx, sy, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.font = '900 66px "Inter", "Space Grotesk", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(4, 15, 42, 0.48)';
  ctx.fillText(String(numStr), w * 0.5 + 2, h * 0.53 + 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(numStr), w * 0.5, h * 0.53);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  disposables.push(tex);
  return tex;
}

function createStreetBladeTexture(streetName, disposables) {
  const w = 512;
  const h = 112;
  const c = makeCanvas2D(w, h);
  const ctx = c.getContext('2d');

  // Authentic Munich/German cobalt-blue & white enameled street-name blade
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#0f439c');
  g.addColorStop(1, '#092b68');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 6;
  drawRoundedRectPath(ctx, 8, 8, w - 16, h - 16, 12);
  ctx.stroke();

  let fontSize = 48;
  const label = String(streetName || 'Hauptstraße');
  while (fontSize > 26) {
    ctx.font = `800 ${fontSize}px "Inter", "Space Grotesk", "Segoe UI", sans-serif`;
    if (ctx.measureText(label).width <= w - 52) break;
    fontSize -= 2;
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(4, 12, 34, 0.48)';
  ctx.fillText(label, w * 0.5 + 2, h * 0.53 + 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, w * 0.5, h * 0.53);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  disposables.push(tex);
  return tex;
}

function createWayfindingArrowTexture(icon, label, distMeters, arrowSide, accentColor, disposables) {
  const w = 512;
  const h = 128;
  const c = makeCanvas2D(w, h);
  const ctx = c.getContext('2d');

  // Warm Palworld / SimplePoly Urban cream-ivory & charcoal-green/gold directional blade
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#fffdf7');
  g.addColorStop(1, '#f3ead8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Colored destination accent chevron band on the pointing end
  const bandW = 74;
  ctx.fillStyle = accentColor || '#0284c7';
  if (arrowSide === 'right') {
    ctx.fillRect(w - bandW, 0, bandW, h);
  } else {
    ctx.fillRect(0, 0, bandW, h);
  }

  // Crisp charcoal outer border
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 7;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  // Bold directional arrow glyph inside the colored end band
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 48px "Inter", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (arrowSide === 'right') {
    ctx.fillText('▸', w - bandW * 0.48, h * 0.5);
  } else {
    ctx.fillText('◂', bandW * 0.48, h * 0.5);
  }

  // Icon + Destination Label + Distance pill in meters
  const contentX0 = arrowSide === 'right' ? 18 : bandW + 14;
  const contentW = w - bandW - 32;
  const iconX = contentX0 + 30;
  ctx.font = '36px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';
  ctx.fillText(icon || '📍', iconX, h * 0.5 + 2);

  const textAreaX = iconX + 30;
  const textAreaW = contentW - 64;
  let titleSize = 33;
  const titleStr = String(label || 'Zentrum');
  while (titleSize > 20) {
    ctx.font = `900 ${titleSize}px "Inter", "Space Grotesk", "Segoe UI", sans-serif`;
    if (ctx.measureText(titleStr).width <= textAreaW) break;
    titleSize -= 1.5;
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0f172a';
  ctx.fillText(titleStr, textAreaX, 46);

  // Distance badge (`e.g. 145 m`)
  const distStr = `${Math.max(10, Math.round(distMeters))} m`;
  ctx.fillStyle = accentColor || '#0284c7';
  drawRoundedRectPath(ctx, textAreaX, 74, 108, 34, 9);
  ctx.fill();

  ctx.font = '800 22px "Inter", "Space Grotesk", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(distStr, textAreaX + 54, 92);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  disposables.push(tex);
  return tex;
}

// ---------------------------------------------------------------------------
// Strict Off-Road & Collision Validator (`isOnRoad === false` Continuous + 0.25 Cell!)
// ---------------------------------------------------------------------------
function isPointInWater(wx, wy, wp, margin = 0) {
  if (!wp) return false;
  if (wp.museumsInsel && pointInPolygon(wx, wy, wp.museumsInsel)) return false;
  if (wp.westSandSpit && pointInPolygon(wx, wy, wp.westSandSpit)) return false;
  if (Array.isArray(wp.isarGravelBanks)) {
    for (let i = 0; i < wp.isarGravelBanks.length; i++) {
      if (pointInPolygon(wx, wy, wp.isarGravelBanks[i])) return false;
    }
  }
  const polys = [
    wp.isar,
    wp.olympiasee,
    wp.westparkPond,
    ...(Array.isArray(wp.straitAndSea) ? wp.straitAndSea : []),
  ];
  for (let i = 0; i < polys.length; i++) {
    const poly = polys[i];
    if (!poly) continue;
    if (pointInPolygon(wx, wy, poly)) return true;
    if (margin > 0 && distanceToPolygonEdge(wx, wy, poly) < margin) return true;
  }
  return false;
}

/**
 * Checks whether (wx, wy) touches road asphalt in EITHER continuous spline projection
 * OR the quantized 0.25×0.25 spatialField grid cell (`spatialField.isOnRoad(wx, wy)`).
 */
function isPointOnAnyRoadAsphalt(wx, wy, roads, extraPad = 0.02) {
  const cellX = (Math.floor(wx / 0.25) + 0.5) * 0.25;
  const cellY = (Math.floor(wy / 0.25) + 0.5) * 0.25;
  for (let i = 0; i < roads.length; i++) {
    const rd = roads[i];
    const pts = rd?._table?.points;
    if (!pts?.length) continue;
    const hw = rd.halfWidth ?? 0.36;
    if (projectPointToPolyline(wx, wy, pts).dist <= hw + extraPad) return true;
    if (projectPointToPolyline(cellX, cellY, pts).dist <= hw + 0.005) return true;
  }
  return false;
}

function createPlacementValidator(blueprint) {
  const roads = blueprint?.roadSplines || [];
  const railPts = blueprint?.railSpline?._table?.points || [];
  const wp = blueprint?.waterPolygons || null;
  const worldW = blueprint?.width || 38;
  const worldH = blueprint?.height || 24;

  const allObbs = [
    ...(blueprint?.specialBuildings || []).map((b) => b.obb),
    ...(blueprint?.landmarks || [])
      .filter((l) => !l.isOffshore && !l.isPassThroughArch)
      .map((l) => l.obb),
    ...(blueprint?.residentialHouses || []).map((h) => h.obb),
    ...(blueprint?.rowHouses || []).map((r) => r.obb),
  ].filter(Boolean);

  const doorsAndPortals = [];
  for (const b of blueprint?.specialBuildings || []) {
    if (Number.isFinite(b.doorX) && Number.isFinite(b.doorY)) {
      doorsAndPortals.push({ x: b.doorX, y: b.doorY, r: 0.42 });
    }
  }
  for (const h of blueprint?.residentialHouses || []) {
    if (Number.isFinite(h.doorX) && Number.isFinite(h.doorY)) {
      doorsAndPortals.push({ x: h.doorX, y: h.doorY, r: 0.34 });
    }
  }
  for (const p of blueprint?.subwayPortals || []) {
    if (Number.isFinite(p.x) && Number.isFinite(p.y)) {
      doorsAndPortals.push({ x: p.x, y: p.y, r: 0.52 });
    }
    if (Number.isFinite(p.arrivalX) && Number.isFinite(p.arrivalY)) {
      doorsAndPortals.push({ x: p.arrivalX, y: p.arrivalY, r: 0.42 });
    }
  }

  function isValidOuterSidewalkPost(wx, wy, placedPosts, minPostSpacing = 0.48) {
    if (wx < 0.55 || wx > worldW - 0.55 || wy < 0.55 || wy > worldH - 0.55) return false;
    if (isPointInWater(wx, wy, wp, 0.14)) return false;

    // 1) Strictly outside EVERY road's asphalt AND onto outer sidewalk corner:
    //    dist >= road.halfWidth + road.sidewalkWidth * 0.72, PLUS 0.25-cell spatialField.isOnRoad === false!
    if (isPointOnAnyRoadAsphalt(wx, wy, roads, 0.04)) return false;
    for (let i = 0; i < roads.length; i++) {
      const rd = roads[i];
      const pts = rd?._table?.points;
      if (!pts?.length) continue;
      const hw = rd.halfWidth ?? 0.36;
      const sw = rd.sidewalkWidth ?? 0.16;
      const reqDist = hw + Math.max(0.09, sw * 0.74);
      const proj = projectPointToPolyline(wx, wy, pts);
      if (proj.dist < reqDist) return false;
    }

    // 2) Clear of S-Bahn tracks
    if (railPts.length > 1 && projectPointToPolyline(wx, wy, railPts).dist < 0.44) return false;

    // 3) Clear of all building/landmark/house colliders
    for (let i = 0; i < allObbs.length; i++) {
      if (obbContainsPoint(allObbs[i], wx, wy, 0.09)) return false;
    }

    // 4) Clear of all doors & U-Bahn portals
    for (let i = 0; i < doorsAndPortals.length; i++) {
      const dp = doorsAndPortals[i];
      if (dist2D(wx, wy, dp.x, dp.y) < dp.r) return false;
    }

    // 5) Pairwise spacing from existing posts (enforce >= 1.35u inside Heidelberg to eliminate signpost clutter!)
    const isHeidelberg = wx < 6.8 && wy < 4.9;
    const effectiveSpacing = isHeidelberg ? Math.max(minPostSpacing, 1.35) : minPostSpacing;
    for (let i = 0; i < placedPosts.length; i++) {
      if (dist2D(wx, wy, placedPosts[i].x, placedPosts[i].y) < effectiveSpacing) return false;
    }
    return true;
  }

  return {
    roads,
    wp,
    allObbs,
    isValidOuterSidewalkPost,
    isOnRoad: (wx, wy) => isPointOnAnyRoadAsphalt(wx, wy, roads, 0.02),
  };
}

/**
 * Finds the crispest outer sidewalk corner spot around junction `(nx, ny)` by probing
 * angular wedge bisectors between incident road arms first, then a full radial ring fallback.
 */
function findOuterSidewalkCornerSpot(nx, ny, armAngles, validator, placedPosts, minSpacing = 0.48) {
  const candidateAngles = [];
  if (armAngles.length >= 2) {
    const sorted = armAngles.slice().sort((a, b) => a - b);
    for (let i = 0; i < sorted.length; i++) {
      const a0 = sorted[i];
      const a1 = i + 1 < sorted.length ? sorted[i + 1] : sorted[0] + Math.PI * 2;
      const gap = a1 - a0;
      if (gap > 0.45) {
        const mid = a0 + gap * 0.5;
        candidateAngles.push(mid, mid - 0.14, mid + 0.14, mid - 0.28, mid + 0.28);
      }
    }
  }
  for (let k = 0; k < 24; k++) {
    candidateAngles.push((k / 24) * Math.PI * 2 + 0.26);
  }

  for (let r = 0.54; r <= 1.28; r += 0.06) {
    for (let i = 0; i < candidateAngles.length; i++) {
      const ang = candidateAngles[i];
      const wx = nx + Math.cos(ang) * r;
      const wy = ny + Math.sin(ang) * r;
      if (validator.isValidOuterSidewalkPost(wx, wy, placedPosts, minSpacing)) {
        return { x: Number(wx.toFixed(3)), y: Number(wy.toFixed(3)) };
      }
    }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Main Phase 5 Builder: buildWayfindingSignage3D(scene, blueprint, roadGraph)
// ---------------------------------------------------------------------------
export function buildWayfindingSignage3D(scene, blueprint, roadGraph = null) {
  const group = new THREE.Group();
  group.name = 'Phase5WayfindingSignage3D';
  if (scene && typeof scene.add === 'function') {
    scene.add(group);
  }

  const facadeGroup = new THREE.Group();
  facadeGroup.name = 'FacadeSignsAndBillboards3D';
  const awningGroup = new THREE.Group();
  awningGroup.name = 'StorefrontAwnings3D';
  const houseNumberGroup = new THREE.Group();
  houseNumberGroup.name = 'HouseNumberPlaques3D';
  const streetSignGroup = new THREE.Group();
  streetSignGroup.name = 'StreetNamePosts3D';
  const wayfindingGroup = new THREE.Group();
  wayfindingGroup.name = 'DirectionalWayfindingPosts3D';
  group.add(facadeGroup, awningGroup, houseNumberGroup, streetSignGroup, wayfindingGroup);

  const disposables = [];
  const animatedEmissives = [];
  const swayingHangingSigns = [];

  if (!blueprint) {
    return {
      group,
      stats: {
        facadeSignCount: 0,
        awningCount: 0,
        houseNumberCount: 0,
        streetSignCount: 0,
        wayfindingPostCount: 0,
        totalSignageCount: 0,
      },
      update: () => {},
      dispose: () => {},
    };
  }

  const validator = createPlacementValidator(blueprint);
  const placedPosts = [];

  // Shared Palworld Stylized-PBR materials
  const woodMaps = safeGetPalworldSurfaceMaps('wood_planks');
  const metalMaps = safeGetPalworldSurfaceMaps('brushed_metal');
  const ashlarMaps = safeGetPalworldSurfaceMaps('stone_ashlar');

  const frameMaterials = {
    brass: new THREE.MeshStandardMaterial({
      color: 0xd99b26,
      bumpMap: metalMaps?.bumpMap ?? null,
      bumpScale: 0.015,
      roughness: 0.34,
      metalness: 0.78,
    }),
    iron: new THREE.MeshStandardMaterial({
      color: 0x222c38,
      bumpMap: metalMaps?.bumpMap ?? null,
      bumpScale: 0.018,
      roughness: 0.44,
      metalness: 0.74,
    }),
    steel: new THREE.MeshStandardMaterial({
      color: 0x64748b,
      bumpMap: metalMaps?.bumpMap ?? null,
      bumpScale: 0.015,
      roughness: 0.36,
      metalness: 0.82,
    }),
    wood: new THREE.MeshStandardMaterial({
      color: 0x8b5a2b,
      map: woodMaps?.map ?? null,
      bumpMap: woodMaps?.bumpMap ?? null,
      bumpScale: 0.035,
      roughness: 0.78,
      metalness: 0.04,
    }),
  };
  const timberPostMat = new THREE.MeshStandardMaterial({
    color: 0x7c4d25,
    map: woodMaps?.map ?? null,
    bumpMap: woodMaps?.bumpMap ?? null,
    bumpScale: 0.04,
    roughness: 0.82,
    metalness: 0.03,
  });
  const granitePlinthMat = new THREE.MeshStandardMaterial({
    color: 0xdad4c8,
    map: ashlarMaps?.map ?? null,
    bumpMap: ashlarMaps?.bumpMap ?? null,
    bumpScale: 0.04,
    roughness: 0.82,
    metalness: 0.02,
  });
  const cobaltRimMat = new THREE.MeshStandardMaterial({
    color: 0x0b3b8c,
    roughness: 0.36,
    metalness: 0.22,
  });
  const creamBladeCoreMat = new THREE.MeshStandardMaterial({
    color: 0xe7decb,
    roughness: 0.58,
    metalness: 0.08,
  });
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfde68a,
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });

  disposables.push(
    frameMaterials.brass,
    frameMaterials.iron,
    frameMaterials.steel,
    frameMaterials.wood,
    timberPostMat,
    granitePlinthMat,
    cobaltRimMat,
    creamBladeCoreMat,
    lampBulbMat
  );

  // Shared reusable 3D hardware geometries
  const wallBracketBarGeo = new THREE.BoxGeometry(0.055, 0.055, 0.38);
  const wallAnchorPlateGeo = new THREE.BoxGeometry(0.14, 0.22, 0.025);
  const lampArmGeo = new THREE.BoxGeometry(0.035, 0.035, 0.38);
  const lampHoodGeo = new THREE.ConeGeometry(0.11, 0.12, 8);
  const lampLensGeo = new THREE.SphereGeometry(0.05, 8, 6);
  const housePlaqueBoxGeo = new THREE.BoxGeometry(0.38, 0.3, 0.036);
  const housePlaqueFaceGeo = new THREE.PlaneGeometry(0.35, 0.27);
  const housePlaqueMountGeo = new THREE.BoxGeometry(0.24, 0.16, 0.18);

  const streetPostShaftGeo = new THREE.CylinderGeometry(0.042, 0.048, 2.85, 10);
  const streetPostBaseGeo = new THREE.CylinderGeometry(0.085, 0.11, 0.44, 10);
  const streetPostCollarGeo = new THREE.CylinderGeometry(0.062, 0.062, 0.055, 10);
  const streetPostFinialGeo = new THREE.SphereGeometry(0.068, 10, 8);
  const streetBladeCoreGeo = new THREE.BoxGeometry(1.06, 0.22, 0.032);
  const streetBladeFaceGeo = new THREE.PlaneGeometry(1.02, 0.195);

  const wayPostPlinthGeo = new THREE.CylinderGeometry(0.16, 0.19, 0.42, 8);
  const wayPostTimberGeo = new THREE.CylinderGeometry(0.072, 0.082, 3.25, 8);
  const wayPostRingGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.05, 8);
  const wayPostCapGeo = new THREE.ConeGeometry(0.125, 0.18, 8);
  ensureArchitecturalUVs(wayPostPlinthGeo, 1.0, 2.0);
  ensureArchitecturalUVs(wayPostTimberGeo, 1.0, 2.0);

  disposables.push(
    wallBracketBarGeo,
    wallAnchorPlateGeo,
    lampArmGeo,
    lampHoodGeo,
    lampLensGeo,
    housePlaqueBoxGeo,
    housePlaqueFaceGeo,
    housePlaqueMountGeo,
    streetPostShaftGeo,
    streetPostBaseGeo,
    streetPostCollarGeo,
    streetPostFinialGeo,
    streetBladeCoreGeo,
    streetBladeFaceGeo,
    wayPostPlinthGeo,
    wayPostTimberGeo,
    wayPostRingGeo,
    wayPostCapGeo
  );

  /**
   * Builds a 3D beveled-frame signboard (single- or double-sided) with optional gooseneck billboard lamps.
   */
  function createFramedSignboard3D(spec, tex, { doubleSided = false, withGooseneckLamps = false } = {}) {
    const board = new THREE.Group();
    const w = spec.widthM || 3.0;
    const h = spec.heightM || 0.82;
    const thick = 0.09;
    const bar = 0.065;
    const frameMat = frameMaterials[spec.frame] || frameMaterials.brass;

    const coreGeo = new THREE.BoxGeometry(w - bar, h - bar, thick);
    const hBarGeo = new THREE.BoxGeometry(w + 0.04, bar, thick + 0.036);
    const vBarGeo = new THREE.BoxGeometry(bar, h + 0.02, thick + 0.036);
    const faceGeo = new THREE.PlaneGeometry(w - bar * 1.15, h - bar * 1.15);
    ensureArchitecturalUVs(coreGeo, 1.0, 2.0);
    disposables.push(coreGeo, hBarGeo, vBarGeo, faceGeo);

    const core = new THREE.Mesh(coreGeo, frameMat);
    core.castShadow = true;
    core.receiveShadow = true;
    board.add(core);

    for (const sy of [-1, 1]) {
      const hb = new THREE.Mesh(hBarGeo, frameMat);
      hb.position.y = sy * (h * 0.5);
      hb.castShadow = true;
      board.add(hb);
    }
    for (const sx of [-1, 1]) {
      const vb = new THREE.Mesh(vBarGeo, frameMat);
      vb.position.x = sx * (w * 0.5);
      vb.castShadow = true;
      board.add(vb);
    }

    const baseEmissive = withGooseneckLamps ? 0.3 : 0.22;
    const faceMat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0xfff5d6,
      emissiveMap: tex,
      emissiveIntensity: baseEmissive,
      roughness: 0.42,
      metalness: 0.06,
    });
    disposables.push(faceMat);
    animatedEmissives.push({
      mat: faceMat,
      base: baseEmissive,
      amp: withGooseneckLamps ? 0.055 : 0.025,
      phase: (w * 3.7 + h * 7.1) % (Math.PI * 2),
    });

    const frontFace = new THREE.Mesh(faceGeo, faceMat);
    frontFace.position.z = thick * 0.5 + 0.004;
    board.add(frontFace);

    if (doubleSided) {
      const backFace = new THREE.Mesh(faceGeo, faceMat);
      backFace.position.z = -thick * 0.5 - 0.004;
      backFace.rotation.y = Math.PI;
      board.add(backFace);
    }

    if (withGooseneckLamps) {
      const lampOffsets = w >= 3.6 ? [-w * 0.3, w * 0.3] : [0];
      for (const lx of lampOffsets) {
        const arm = new THREE.Mesh(lampArmGeo, frameMaterials.iron);
        arm.position.set(lx, h * 0.5 + 0.14, 0.16);
        arm.rotation.x = 0.18;
        const hood = new THREE.Mesh(lampHoodGeo, frameMaterials.iron);
        hood.position.set(lx, h * 0.5 + 0.11, 0.34);
        const bulb = new THREE.Mesh(lampLensGeo, lampBulbMat);
        bulb.position.set(lx, h * 0.5 + 0.05, 0.34);
        board.add(arm, hood, bulb);
      }
    }

    return board;
  }

  /**
   * Builds a pitched 3D striped storefront awning (`Markise`) with front valance & wrought-iron struts.
   */
  function createStorefrontAwning3D(widthM, projM, dropM, paletteKey) {
    const ag = new THREE.Group();
    const stripeTex = createAwningStripeTexture(paletteKey, disposables);
    stripeTex.repeat.set(Math.max(1, Math.round(widthM / 1.1)), 1);

    const clothMat = new THREE.MeshStandardMaterial({
      map: stripeTex,
      roughness: 0.78,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    disposables.push(clothMat);

    // Wall roller cassette housing
    const cassetteGeo = new THREE.CylinderGeometry(0.055, 0.055, widthM + 0.08, 8);
    cassetteGeo.rotateZ(Math.PI * 0.5);
    const cassette = new THREE.Mesh(cassetteGeo, frameMaterials.iron);
    cassette.position.set(0, dropM, 0.03);
    cassette.castShadow = true;
    ag.add(cassette);
    disposables.push(cassetteGeo);

    // Pitched striped canopy hood + vertical front valance flap
    const slopeLen = Math.hypot(projM, dropM);
    const slopeAngle = Math.atan2(dropM, projM);
    const hoodGeo = new THREE.BoxGeometry(widthM, 0.032, slopeLen);
    const hood = new THREE.Mesh(hoodGeo, clothMat);
    hood.position.set(0, dropM * 0.5, projM * 0.5 + 0.02);
    hood.rotation.x = slopeAngle;
    hood.castShadow = true;
    hood.receiveShadow = true;
    ag.add(hood);

    const valanceH = 0.21;
    const valanceGeo = new THREE.BoxGeometry(widthM, valanceH, 0.028);
    const valance = new THREE.Mesh(valanceGeo, clothMat);
    valance.position.set(0, -valanceH * 0.46, projM + 0.02);
    valance.castShadow = true;
    ag.add(valance);

    // Twin sleek wrought-iron side support struts
    const strutLen = Math.hypot(projM * 0.92, dropM * 0.78);
    const strutGeo = new THREE.CylinderGeometry(0.018, 0.018, strutLen, 6);
    disposables.push(hoodGeo, valanceGeo, strutGeo);

    for (const sx of [-widthM * 0.46, widthM * 0.46]) {
      const strut = new THREE.Mesh(strutGeo, frameMaterials.iron);
      strut.position.set(sx, -dropM * 0.16, projM * 0.46 + 0.02);
      strut.rotation.x = Math.PI * 0.5 - Math.atan2(dropM * 0.65, projM * 0.92);
      ag.add(strut);
    }

    return ag;
  }

  let facadeSignCount = 0;
  let awningCount = 0;
  let houseNumberCount = 0;
  let streetSignCount = 0;
  let wayfindingPostCount = 0;

  // -------------------------------------------------------------------------
  // 5.1A — 3D Facade Signs, Open-Venue Entrance Archways/Posts & 3D Awnings
  // -------------------------------------------------------------------------
  const mountTargets = [
    ...(blueprint.specialBuildings || []).map((b) => ({
      item: b,
      spec: SPECIAL_SIGN_SPECS[b.id] || {
        title: String(b.shortName || b.name || b.id).toUpperCase(),
        subtitle: String(b.district || 'MÜNCHEN').toUpperCase(),
        icon: b.emoji || '★',
        bgTop: '#1e293b',
        bgBot: '#0f172a',
        border: '#fbbf24',
        text: '#ffffff',
        frame: 'brass',
        mount: 'wall',
        widthM: 3.0,
        heightM: 0.82,
        yM: 3.3,
      },
    })),
    ...(blueprint.landmarks || [])
      .filter((l) => Boolean(LANDMARK_SIGN_SPECS[l.id]))
      .map((l) => ({ item: l, spec: LANDMARK_SIGN_SPECS[l.id] })),
  ];

  for (const { item: b, spec } of mountTargets) {
    const fw = b.footprintW || 1.25;
    const fd = b.footprintD || 0.95;
    const seating = computeBuildingSeating(b.wx, b.wy, fw, fd, b.yaw || 0, blueprint);
    const seatY = seating.seatY;

    // Exact outward unit vector & yaw from (b.wx, b.wy) -> (b.doorX, b.doorY)
    const ddx = (Number.isFinite(b.doorX) ? b.doorX : b.wx) - b.wx;
    const ddy = (Number.isFinite(b.doorY) ? b.doorY : b.wy) - b.wy;
    const dLen = Math.hypot(ddx, ddy);
    const outUx = dLen > 1e-4 ? ddx / dLen : Math.sin(b.yaw || 0);
    const outUy = dLen > 1e-4 ? ddy / dLen : Math.cos(b.yaw || 0);
    const outwardYaw = Math.atan2(outUx, outUy);
    // Lateral right vector in world 2D corresponding to local +X under rotation.y = outwardYaw
    const latUx = Math.cos(outwardYaw);
    const latUy = -Math.sin(outwardYaw);

    // Fitted front facade wall distance along +Z in meters (matches fitAndGroundGlb 0.94 parcel fit)
    const halfWallDepthM = fd * TILE * 0.47;
    const fittedWidthM = fw * TILE * 0.94;
    const tex = createFacadeSignTexture(spec, disposables);

    if (spec.mount === 'post' || spec.mount === 'archway') {
      // Open-air venue (Flohmarkt, Spielplätze, Strand-Arsenal, Schmuggel-Bucht, Festival):
      // Ground a timber/iron post signboard or entrance archway cleanly beside (doorX, doorY), strictly off asphalt!
      const baseDoorX = Number.isFinite(b.doorX) ? b.doorX : b.wx + outUx * (fd * 0.5 + 0.16);
      const baseDoorY = Number.isFinite(b.doorY) ? b.doorY : b.wy + outUy * (fd * 0.5 + 0.16);

      let chosenSpot = null;
      const lateralTrials = spec.mount === 'archway' ? [0.0, 0.2, -0.2] : [0.22, -0.22, 0.3, -0.3];
      const backTrials = [0.04, 0.1, 0.16, -0.04];
      for (const backU of backTrials) {
        for (const latU of lateralTrials) {
          const px = baseDoorX - outUx * backU + latUx * latU;
          const py = baseDoorY - outUy * backU + latUy * latU;
          // Ensure neither center nor side legs touch road asphalt or water
          const spanHalfU = ((spec.widthM || 2.3) * 0.52) / TILE;
          const legAx = px - latUx * spanHalfU;
          const legAy = py - latUy * spanHalfU;
          const legBx = px + latUx * spanHalfU;
          const legBy = py + latUy * spanHalfU;
          if (
            !validator.isOnRoad(px, py) &&
            !validator.isOnRoad(legAx, legAy) &&
            !validator.isOnRoad(legBx, legBy) &&
            !isPointInWater(px, py, validator.wp, 0.08)
          ) {
            chosenSpot = { x: px, y: py };
            break;
          }
        }
        if (chosenSpot) break;
      }

      if (chosenSpot) {
        const groundY = getBaseElev(chosenSpot.x, chosenSpot.y, blueprint);
        const sg = new THREE.Group();
        sg.name = `venue_sign_${b.id}`;
        sg.position.set(chosenSpot.x * TILE, groundY, chosenSpot.y * TILE);
        sg.rotation.y = outwardYaw;

        const wM = spec.widthM || 2.25;
        const hM = spec.heightM || 0.64;
        const postMat = spec.frame === 'iron' ? frameMaterials.iron : timberPostMat;

        if (spec.mount === 'archway') {
          // Charming 2-post open-venue entrance portal archway (clear walkthrough height 2.85 m, banner at y = 3.24 m!)
          const archH = 3.55;
          const halfSpan = Math.max(1.45, wM * 0.52);
          const legGeo = new THREE.CylinderGeometry(0.075, 0.09, archH + 0.25, 8);
          const plinthGeo = new THREE.BoxGeometry(0.34, 0.34, 0.34);
          const lintelGeo = new THREE.BoxGeometry(halfSpan * 2 + 0.44, 0.12, 0.22);
          ensureArchitecturalUVs(legGeo, 1.0, 2.0);
          ensureArchitecturalUVs(plinthGeo, 1.0, 2.0);
          disposables.push(legGeo, plinthGeo, lintelGeo);

          for (const side of [-1, 1]) {
            const plinth = new THREE.Mesh(plinthGeo, granitePlinthMat);
            plinth.position.set(side * halfSpan, 0.08, 0);
            plinth.castShadow = true;
            const leg = new THREE.Mesh(legGeo, postMat);
            leg.position.set(side * halfSpan, archH * 0.5 - 0.1, 0);
            leg.castShadow = true;
            sg.add(plinth, leg);
          }

          const lintel = new THREE.Mesh(lintelGeo, postMat);
          lintel.position.set(0, archH, 0);
          lintel.castShadow = true;
          sg.add(lintel);

          const board = createFramedSignboard3D(spec, tex, { doubleSided: true, withGooseneckLamps: false });
          board.position.set(0, 3.16, 0);
          sg.add(board);
        } else {
          // Twin-legged timber/iron post signboard beside entrance at eye-friendly chase3d height (y = 2.32 m)
          const postH = 2.75;
          const legX = wM * 0.42;
          const legGeo = new THREE.CylinderGeometry(0.058, 0.068, postH + 0.24, 8);
          const capRoofGeo = new THREE.BoxGeometry(wM + 0.26, 0.08, 0.26);
          ensureArchitecturalUVs(legGeo, 1.0, 2.0);
          ensureArchitecturalUVs(capRoofGeo, 1.0, 2.0);
          disposables.push(legGeo, capRoofGeo);

          for (const side of [-1, 1]) {
            const leg = new THREE.Mesh(legGeo, postMat);
            leg.position.set(side * legX, postH * 0.5 - 0.1, 0);
            leg.castShadow = true;
            sg.add(leg);
          }

          const roofCap = new THREE.Mesh(capRoofGeo, timberPostMat);
          roofCap.position.set(0, postH + 0.03, 0);
          roofCap.castShadow = true;
          sg.add(roofCap);

          const board = createFramedSignboard3D(spec, tex, { doubleSided: true, withGooseneckLamps: false });
          board.position.set(0, 2.32, 0);
          sg.add(board);
        }

        facadeGroup.add(sg);
        facadeSignCount++;
      }
      continue;
    }

    // Wall-mounted, Billboard, or Projecting Wrought-Iron Bracket Sign anchored to building slot
    const anchor = new THREE.Group();
    anchor.name = `facade_sign_${b.id}`;
    anchor.position.set(b.wx * TILE, seatY, b.wy * TILE);
    anchor.rotation.y = outwardYaw;

    if (spec.mount === 'bracket') {
      // Classic Heidelberg wrought-iron projecting guild/musiksalon bracket sign cleanly off to the side
      const sideX = clamp(spec.sideX ?? 2.65, -fittedWidthM * 0.45, fittedWidthM * 0.45);
      const yMount = clamp(spec.yM ?? 3.25, 2.85, 3.95);
      const zMount = halfWallDepthM + 0.04;

      // Verify projecting sign world coordinate is 100% off road asphalt
      const worldCheckX = b.wx + (latUx * sideX + outUx * (zMount + 0.9)) / TILE;
      const worldCheckY = b.wy + (latUy * sideX + outUy * (zMount + 0.9)) / TILE;
      const finalSideX = validator.isOnRoad(worldCheckX, worldCheckY) ? -sideX : sideX;

      const armLen = (spec.widthM || 1.48) + 0.34;
      const ironArmGeo = new THREE.BoxGeometry(0.05, 0.05, armLen);
      const braceGeo = new THREE.BoxGeometry(0.04, 0.04, armLen * 0.72);
      const chainGeo = new THREE.CylinderGeometry(0.014, 0.014, 0.16, 6);
      disposables.push(ironArmGeo, braceGeo, chainGeo);

      const bracketRig = new THREE.Group();
      bracketRig.position.set(finalSideX, yMount, zMount);

      const backPlate = new THREE.Mesh(wallAnchorPlateGeo, frameMaterials.iron);
      backPlate.position.set(0, 0.08, -0.02);
      const topArm = new THREE.Mesh(ironArmGeo, frameMaterials.iron);
      topArm.position.set(0, 0.36, armLen * 0.5 - 0.06);
      topArm.castShadow = true;
      const diagBrace = new THREE.Mesh(braceGeo, frameMaterials.iron);
      diagBrace.position.set(0, 0.14, armLen * 0.28);
      diagBrace.rotation.x = -0.52;
      bracketRig.add(backPlate, topArm, diagBrace);

      // Double-sided hanging signboard rotated 90° so pedestrians approaching from either side read it clearly!
      const hangPivot = new THREE.Group();
      hangPivot.position.set(0, 0.34, armLen * 0.52);
      for (const cz of [-0.42, 0.42]) {
        const link = new THREE.Mesh(chainGeo, frameMaterials.brass);
        link.position.set(0, -0.08, cz);
        hangPivot.add(link);
      }
      const board = createFramedSignboard3D(spec, tex, { doubleSided: true, withGooseneckLamps: false });
      board.rotation.y = Math.PI * 0.5;
      board.position.set(0, -0.44, 0);
      hangPivot.add(board);
      swayingHangingSigns.push({ pivot: hangPivot, phase: (b.wx + b.wy) * 1.9 });

      bracketRig.add(hangPivot);
      anchor.add(bracketRig);
      facadeGroup.add(anchor);
      facadeSignCount++;
    } else {
      // Crisp 3D Wall-Mounted Framed Signboard or Illuminated Commercial Billboard (`y = seatY + 2.85..3.95 m`, or entablature mount when allowHighMount)
      const maxYSign = spec.allowHighMount ? 7.6 : 3.95;
      const ySign = clamp(spec.yM ?? 3.38, 2.85, maxYSign);
      const xSign = clamp(spec.sideX ?? 0, -fittedWidthM * 0.36, fittedWidthM * 0.36);
      const clampedSpec = {
        ...spec,
        widthM: Math.min(spec.widthM || 3.1, Math.max(2.1, fittedWidthM * 0.78)),
      };
      const bxSpan = clampedSpec.widthM * 0.34;
      let zSign = halfWallDepthM + 0.14 + (spec.zOffsetM || 0);

      // Safeguard: if an approach ramp reaches right up to a porch step, recess zSign cleanly off road asphalt
      for (let pull = 0; pull <= 2.4; pull += 0.3) {
        const candZ = zSign - pull;
        const cWx = b.wx + (latUx * xSign + outUx * candZ) / TILE;
        const cWy = b.wy + (latUy * xSign + outUy * candZ) / TILE;
        const lWx = b.wx + (latUx * (xSign - bxSpan) + outUx * candZ) / TILE;
        const lWy = b.wy + (latUy * (xSign - bxSpan) + outUy * candZ) / TILE;
        const rWx = b.wx + (latUx * (xSign + bxSpan) + outUx * candZ) / TILE;
        const rWy = b.wy + (latUy * (xSign + bxSpan) + outUy * candZ) / TILE;
        if (!validator.isOnRoad(cWx, cWy) && !validator.isOnRoad(lWx, lWy) && !validator.isOnRoad(rWx, rWy)) {
          zSign = candZ;
          break;
        }
      }

      const isBillboard = spec.mount === 'billboard';
      const board = createFramedSignboard3D(clampedSpec, tex, {
        doubleSided: false,
        withGooseneckLamps: isBillboard,
      });
      board.position.set(xSign, ySign, zSign);
      anchor.add(board);

      // Twin 3D iron/brass wall mounting brackets & anchor plates connecting sign cleanly into the facade wall
      for (const bx of [-bxSpan, bxSpan]) {
        for (const by of [-0.2, 0.2]) {
          const strut = new THREE.Mesh(wallBracketBarGeo, frameMaterials.iron);
          strut.position.set(xSign + bx, ySign + by, zSign - 0.2);
          anchor.add(strut);
        }
        const plate = new THREE.Mesh(wallAnchorPlateGeo, frameMaterials.iron);
        plate.position.set(xSign + bx, ySign, zSign - 0.37);
        anchor.add(plate);
      }

      facadeGroup.add(anchor);
      facadeSignCount++;
    }

    // 5.1B — Charming 3D Striped Storefront Awnings (`Markisen`) above café, bistro & shop ground-floor fronts
    if (spec.awning) {
      const awningW = clamp(fittedWidthM * 0.56, 2.4, 4.35);
      const awningProj = 0.84;
      const awningDrop = 0.42;
      const tipWorldX = b.wx + (outUx * (halfWallDepthM + awningProj)) / TILE;
      const tipWorldY = b.wy + (outUy * (halfWallDepthM + awningProj)) / TILE;
      if (!validator.isOnRoad(tipWorldX, tipWorldY)) {
        const awWrap = new THREE.Group();
        awWrap.name = `awning_${b.id}`;
        awWrap.position.set(b.wx * TILE, seatY + 2.52, b.wy * TILE);
        awWrap.rotation.y = outwardYaw;
        const awningMesh = createStorefrontAwning3D(awningW, awningProj, awningDrop, spec.awning);
        awningMesh.position.z = halfWallDepthM + 0.02;
        awWrap.add(awningMesh);
        awningGroup.add(awWrap);
        awningCount++;
      }
    }
  }

  // -------------------------------------------------------------------------
  // 5.1C — Cobalt-Blue Enameled 3D House-Number Plaques (`Hausnummern`)
  // -------------------------------------------------------------------------
  const houseNumberTargets = [
    ...(blueprint.residentialHouses || []).map((h, idx) => ({
      item: h,
      label: String(2 + idx * 2),
    })),
  ];
  const bleriotHome = (blueprint.specialBuildings || []).find((b) => b.id === 'bleriot');
  if (bleriotHome) houseNumberTargets.push({ item: bleriotHome, label: '45' });
  const sendlingHome = (blueprint.specialBuildings || []).find((b) => b.id === 'sendling');
  if (sendlingHome) houseNumberTargets.push({ item: sendlingHome, label: '12' });

  for (let i = 0; i < houseNumberTargets.length; i++) {
    const { item: h, label } = houseNumberTargets[i];
    const fw = h.footprintW || 0.88;
    const fd = h.footprintD || 0.62;
    const seating = computeBuildingSeating(h.wx, h.wy, fw, fd, h.yaw || 0, blueprint);

    const ddx = (Number.isFinite(h.doorX) ? h.doorX : h.wx) - h.wx;
    const ddy = (Number.isFinite(h.doorY) ? h.doorY : h.wy) - h.wy;
    const dLen = Math.hypot(ddx, ddy);
    const outUx = dLen > 1e-4 ? ddx / dLen : Math.sin(h.yaw || 0);
    const outUy = dLen > 1e-4 ? ddy / dLen : Math.cos(h.yaw || 0);
    const outwardYaw = Math.atan2(outUx, outUy);

    // house_row_altbau_1 is width-clamped so its front wall sits at ~0.408 * fd * TILE; all others sit at 0.47 * fd * TILE
    const depthRatio = h.modelKey === 'house_row_altbau_1' ? 0.41 : 0.47;
    const frontWallZ = fd * TILE * depthRatio;
    const sideOffsetM = clamp(fw * TILE * 0.16, 0.92, 1.38);

    const tex = createHouseNumberTexture(label, disposables);
    const faceMat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0x1e40af,
      emissiveMap: tex,
      emissiveIntensity: 0.18,
      roughness: 0.32,
      metalness: 0.12,
    });
    disposables.push(faceMat);

    const hg = new THREE.Group();
    hg.name = `house_num_${h.houseId || h.id}_${label}`;
    hg.position.set(h.wx * TILE, seating.seatY + 2.05, h.wy * TILE);
    hg.rotation.y = outwardYaw;

    const plaque = new THREE.Mesh(housePlaqueBoxGeo, cobaltRimMat);
    plaque.position.set(sideOffsetM, 0, frontWallZ + 0.035);
    plaque.castShadow = true;

    const face = new THREE.Mesh(housePlaqueFaceGeo, faceMat);
    face.position.set(sideOffsetM, 0, frontWallZ + 0.055);

    const mountBlock = new THREE.Mesh(housePlaqueMountGeo, frameMaterials.iron);
    mountBlock.position.set(sideOffsetM, 0, frontWallZ - 0.05);

    hg.add(plaque, face, mountBlock);
    houseNumberGroup.add(hg);
    houseNumberCount++;
  }

  // -------------------------------------------------------------------------
  // 5.2A — 3D Street-Name Posts (`Straßenschilder`) at Major Intersections
  // -------------------------------------------------------------------------
  const rawNodes = [];
  if (Array.isArray(roadGraph?.nodes) && roadGraph.nodes.length > 0) {
    for (const nd of roadGraph.nodes) {
      if (Number.isFinite(nd.x) && Number.isFinite(nd.y)) {
        rawNodes.push({ id: nd.id, x: nd.x, y: nd.y });
      }
    }
  } else if (blueprint.roadNodes && typeof blueprint.roadNodes === 'object') {
    for (const [id, coord] of Object.entries(blueprint.roadNodes)) {
      const nx = coord?.x ?? coord?.[0];
      const ny = coord?.y ?? coord?.[1];
      if (Number.isFinite(nx) && Number.isFinite(ny)) {
        rawNodes.push({ id, x: nx, y: ny });
      }
    }
  }

  const nodeById = new Map();
  for (const nd of rawNodes) nodeById.set(nd.id, nd);

  const bladeTexCache = new Map();
  const getStreetBladeMat = (name) => {
    if (bladeTexCache.has(name)) return bladeTexCache.get(name);
    const tex = createStreetBladeTexture(name, disposables);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0x1d4ed8,
      emissiveMap: tex,
      emissiveIntensity: 0.2,
      roughness: 0.34,
      metalness: 0.14,
    });
    disposables.push(mat);
    bladeTexCache.set(name, mat);
    return mat;
  };

  for (const nd of rawNodes) {
    // Collect distinct named streets incident to this intersection node
    const streetEntries = new Map();
    const armAngles = [];

    for (const rd of validator.roads) {
      if (!rd?._table?.points?.length) continue;
      if (rd.isRoundabout && rd.isSwmCuldesac) continue;
      const attached = Array.isArray(rd.nodes) && rd.nodes.includes(nd.id);
      const proj = projectPointToPolyline(nd.x, nd.y, rd._table.points);
      if (!attached && proj.dist > 0.26) continue;

      const l0 = rd._table.lengths[proj.segIndex] ?? 0;
      const l1 = rd._table.lengths[proj.segIndex + 1] ?? rd._table.totalLength;
      const sAt = l0 + proj.t * (l1 - l0);
      const sm = sampleByArcLength(rd._table, sAt);

      if (sAt <= rd._table.totalLength - 0.18 || rd.closed) {
        armAngles.push(Math.atan2(sm.ty, sm.tx));
      }
      if (sAt >= 0.18 || rd.closed) {
        armAngles.push(Math.atan2(-sm.ty, -sm.tx));
      }

      if (rd.isBridge || rd.style === 'country') continue;
      const dispName = resolveStreetDisplayName(rd, nd.x);
      if (!dispName || streetEntries.has(dispName)) continue;

      streetEntries.set(dispName, {
        name: dispName,
        tx: sm.tx,
        ty: sm.ty,
        priority: rd.style === 'boulevard' || rd.style === 'promenade' ? 2 : 1,
      });
    }

    if (streetEntries.size < 2) continue;

    const hdPostSpacing = nd.x < 6.8 && nd.y < 4.9 ? 1.35 : 0.56;
    const spot = findOuterSidewalkCornerSpot(nd.x, nd.y, armAngles, validator, placedPosts, hdPostSpacing);
    if (!spot) continue;

    // Pick top 2 distinct perpendicular/intersecting street blades
    const blades = Array.from(streetEntries.values())
      .sort((a, b) => b.priority - a.priority)
      .slice(0, 2);

    // Verify blade overhang endpoints (0.55 m = 0.055u from post) also never overhang road asphalt
    let overhangHitsRoad = false;
    for (const bl of blades) {
      for (const sgn of [-1, 1]) {
        if (validator.isOnRoad(spot.x + bl.tx * sgn * 0.055, spot.y + bl.ty * sgn * 0.055)) {
          overhangHitsRoad = true;
          break;
        }
      }
      if (overhangHitsRoad) break;
    }
    if (overhangHitsRoad) continue;

    placedPosts.push({ x: spot.x, y: spot.y, kind: 'street', nodeId: nd.id });
    const groundY = getBaseElev(spot.x, spot.y, blueprint);

    const postGroup = new THREE.Group();
    postGroup.name = `street_post_${nd.id}`;
    postGroup.position.set(spot.x * TILE, groundY, spot.y * TILE);

    // Grounded charcoal tubular steel post (2.85 m tall above terrain + subterranean plinth anchor)
    const baseFlute = new THREE.Mesh(streetPostBaseGeo, frameMaterials.iron);
    baseFlute.position.y = 0.1;
    baseFlute.castShadow = true;

    const shaft = new THREE.Mesh(streetPostShaftGeo, frameMaterials.iron);
    shaft.position.y = 1.425;
    shaft.castShadow = true;

    const finial = new THREE.Mesh(streetPostFinialGeo, frameMaterials.brass);
    finial.position.y = 2.89;
    postGroup.add(baseFlute, shaft, finial);

    const bladeHeights = [2.72, 2.45];
    for (let bIdx = 0; bIdx < blades.length; bIdx++) {
      const bl = blades[bIdx];
      const by = bladeHeights[bIdx];
      const bladeWrap = new THREE.Group();
      bladeWrap.position.y = by;
      // Rotate so blade's local +X runs strictly parallel to its road spline tangent (tx, ty)
      bladeWrap.rotation.y = Math.atan2(-bl.ty, bl.tx);

      const collar = new THREE.Mesh(streetPostCollarGeo, frameMaterials.brass);
      bladeWrap.add(collar);

      // Offset slightly from post center like authentic German cantilevered street-name blades
      const bladeShiftX = 0.24;
      const core = new THREE.Mesh(streetBladeCoreGeo, cobaltRimMat);
      core.position.x = bladeShiftX;
      core.castShadow = true;

      const bMat = getStreetBladeMat(bl.name);
      const front = new THREE.Mesh(streetBladeFaceGeo, bMat);
      front.position.set(bladeShiftX, 0, 0.018);
      const back = new THREE.Mesh(streetBladeFaceGeo, bMat);
      back.position.set(bladeShiftX, 0, -0.018);
      back.rotation.y = Math.PI;

      bladeWrap.add(core, front, back);
      postGroup.add(bladeWrap);
    }

    streetSignGroup.add(postGroup);
    streetSignCount++;
  }

  // -------------------------------------------------------------------------
  // 5.2B — 3D Directional Wayfinding Signposts (`Richtungswegweiser`) at 10 Strategic Junctions
  // -------------------------------------------------------------------------
  const findPoiCoords = (id, fallbackX, fallbackY) => {
    const sb = (blueprint.specialBuildings || []).find((b) => b.id === id);
    if (sb) return { x: sb.wx, y: sb.wy };
    const lm = (blueprint.landmarks || []).find((l) => l.id === id);
    if (lm) return { x: lm.wx, y: lm.wy };
    return { x: fallbackX, y: fallbackY };
  };

  const WAYFINDING_POIS = {
    schloss: {
      icon: '🏰',
      label: 'Schloss Heidelberg',
      accent: '#b45309',
      ...findPoiCoords('heidelberger_schloss', 1.62, 3.35),
    },
    ladenburger80: {
      icon: '🏠',
      label: 'Ladenburger Str. 80',
      accent: '#7c3aed',
      ...findPoiCoords('christiane', 5.45, 1.28),
    },
    oktoberfest: {
      icon: '🎪',
      label: 'Oktoberfest',
      accent: '#0284c7',
      ...findPoiCoords('oktoberfest', 2.15, 10.15),
    },
    tum_olympia: {
      icon: '🎓',
      label: 'TUM / Olympiapark',
      accent: '#1d4ed8',
      ...findPoiCoords('tum', 12.6, 2.62),
    },
    museum: {
      icon: '🏛️',
      label: 'Deutsches Museum',
      accent: '#0f766e',
      ...findPoiCoords('deutsches_museum', 22.58, 10.36),
    },
    allianz: {
      icon: '⚽',
      label: 'Allianz Arena',
      accent: '#dc2626',
      ...findPoiCoords('allianz_arena', 25.72, 11.75),
    },
    therme: {
      icon: '🌴',
      label: 'Therme Erding',
      accent: '#0891b2',
      ...findPoiCoords('therme_erding', 29.0, 2.75),
    },
    barranco: {
      icon: '🏖️',
      label: 'Praia do Barranco',
      accent: '#d97706',
      x: 18.5,
      y: 19.7,
    },
  };

  const STRATEGIC_WAYFINDING_JUNCTIONS = [
    { nodeId: 'N_WEST_N', fallback: [4.25, 4.65], targets: ['schloss', 'ladenburger80', 'oktoberfest'] },
    { nodeId: 'N_BLERIOT_W', fallback: [5.95, 4.55], targets: ['ladenburger80', 'tum_olympia', 'schloss'] },
    { nodeId: 'N_WEST_MID', fallback: [4.25, 8.55], targets: ['oktoberfest', 'schloss', 'barranco'] },
    { nodeId: 'N_SCHWAB_N', fallback: [15.45, 3.85], targets: ['tum_olympia', 'therme', 'museum'] },
    { nodeId: 'N_MARIEN_W', fallback: [13.5, 8.55], targets: ['oktoberfest', 'tum_olympia', 'museum'] },
    { nodeId: 'N_MARIEN_E', fallback: [17.4, 8.55], targets: ['museum', 'allianz', 'tum_olympia'] },
    { nodeId: 'N_OST_510', fallback: [27.6, 5.1], targets: ['therme', 'allianz', 'museum'] },
    { nodeId: 'N_OST_1065', fallback: [27.6, 10.65], targets: ['allianz', 'therme', 'barranco'] },
    { nodeId: 'N_OST_1425', fallback: [27.6, 14.25], targets: ['barranco', 'allianz', 'museum'] },
    { nodeId: 'N_SH_SEND', fallback: [12.25, 12.95], targets: ['oktoberfest', 'museum', 'barranco'] },
  ];

  // Shared 3D directional arrow blade geometries extending along local +Z (from post at z=0 out to tip at z=1.18 m)
  const arrowShaftLen = 0.98;
  const arrowBladeH = 0.25;
  const arrowThick = 0.036;
  const arrowBodyGeo = new THREE.BoxGeometry(arrowThick, arrowBladeH, arrowShaftLen);
  const arrowTipGeo = new THREE.ConeGeometry(arrowBladeH * 0.56, 0.22, 4);
  arrowTipGeo.rotateY(Math.PI * 0.25);
  arrowTipGeo.rotateX(Math.PI * 0.5); // Cone apex points directly along local +Z!
  arrowTipGeo.scale(arrowThick / (arrowBladeH * 0.8), 1, 1);
  const arrowFaceGeo = new THREE.PlaneGeometry(arrowShaftLen - 0.02, arrowBladeH - 0.02);
  disposables.push(arrowBodyGeo, arrowTipGeo, arrowFaceGeo);

  for (const jSpec of STRATEGIC_WAYFINDING_JUNCTIONS) {
    const nd = nodeById.get(jSpec.nodeId);
    const jx = nd ? nd.x : jSpec.fallback[0];
    const jy = nd ? nd.y : jSpec.fallback[1];

    // Gather incident arm angles at this junction
    const armAngles = [];
    for (const rd of validator.roads) {
      if (!rd?._table?.points?.length) continue;
      const proj = projectPointToPolyline(jx, jy, rd._table.points);
      if (proj.dist > 0.34) continue;
      const l0 = rd._table.lengths[proj.segIndex] ?? 0;
      const l1 = rd._table.lengths[proj.segIndex + 1] ?? rd._table.totalLength;
      const sm = sampleByArcLength(rd._table, l0 + proj.t * (l1 - l0));
      armAngles.push(Math.atan2(sm.ty, sm.tx), Math.atan2(-sm.ty, -sm.tx));
    }

    const hdWaySpacing = jx < 6.8 && jy < 4.9 ? 1.35 : 0.52;
    const spot = findOuterSidewalkCornerSpot(jx, jy, armAngles, validator, placedPosts, hdWaySpacing);
    if (!spot) continue;

    placedPosts.push({ x: spot.x, y: spot.y, kind: 'wayfinding', nodeId: jSpec.nodeId });
    const groundY = getBaseElev(spot.x, spot.y, blueprint);

    const wg = new THREE.Group();
    wg.name = `wayfinding_post_${jSpec.nodeId}`;
    wg.position.set(spot.x * TILE, groundY, spot.y * TILE);

    // Sturdy SimplePoly charcoal/timber signpost (3.25 m tall, grounded solidly into terrain)
    const plinth = new THREE.Mesh(wayPostPlinthGeo, granitePlinthMat);
    plinth.position.y = 0.08;
    plinth.castShadow = true;
    plinth.receiveShadow = true;

    const post = new THREE.Mesh(wayPostTimberGeo, timberPostMat);
    post.position.y = 1.625;
    post.castShadow = true;

    const topCap = new THREE.Mesh(wayPostCapGeo, frameMaterials.brass);
    topCap.position.y = 3.34;
    wg.add(plinth, post, topCap);

    const bladeYs = [2.98, 2.62, 2.26];
    for (let tIdx = 0; tIdx < jSpec.targets.length && tIdx < bladeYs.length; tIdx++) {
      const poi = WAYFINDING_POIS[jSpec.targets[tIdx]];
      if (!poi) continue;

      const distMeters = Math.hypot(poi.x - spot.x, poi.y - spot.y) * TILE;
      // True 3D compass yaw pointing local +Z directly from (spot.x, spot.y) -> (poi.x, poi.y)!
      const compassYaw = Math.atan2(poi.x - spot.x, poi.y - spot.y);

      const bladeGroup = new THREE.Group();
      bladeGroup.position.y = bladeYs[tIdx];
      bladeGroup.rotation.y = compassYaw;

      const collar = new THREE.Mesh(wayPostRingGeo, frameMaterials.iron);
      bladeGroup.add(collar);

      const zBodyCenter = 0.07 + arrowShaftLen * 0.5;
      const body = new THREE.Mesh(arrowBodyGeo, frameMaterials.iron);
      body.position.z = zBodyCenter;
      body.castShadow = true;

      const tip = new THREE.Mesh(arrowTipGeo, frameMaterials.brass);
      tip.position.z = 0.07 + arrowShaftLen + 0.105;
      tip.castShadow = true;
      bladeGroup.add(body, tip);

      // Double-sided unmirrored textures:
      // -X side: viewer has +Z (tip) on their RIGHT -> arrowSide = 'right'
      // +X side: viewer has +Z (tip) on their LEFT  -> arrowSide = 'left'
      const texRight = createWayfindingArrowTexture(
        poi.icon,
        poi.label,
        distMeters,
        'right',
        poi.accent,
        disposables
      );
      const texLeft = createWayfindingArrowTexture(
        poi.icon,
        poi.label,
        distMeters,
        'left',
        poi.accent,
        disposables
      );
      const matRight = new THREE.MeshStandardMaterial({
        map: texRight,
        emissive: 0xfff8e7,
        emissiveMap: texRight,
        emissiveIntensity: 0.16,
        roughness: 0.48,
        metalness: 0.04,
      });
      const matLeft = new THREE.MeshStandardMaterial({
        map: texLeft,
        emissive: 0xfff8e7,
        emissiveMap: texLeft,
        emissiveIntensity: 0.16,
        roughness: 0.48,
        metalness: 0.04,
      });
      disposables.push(matRight, matLeft);

      const faceNegX = new THREE.Mesh(arrowFaceGeo, matRight);
      faceNegX.position.set(-arrowThick * 0.5 - 0.003, 0, zBodyCenter);
      faceNegX.rotation.y = -Math.PI * 0.5;

      const facePosX = new THREE.Mesh(arrowFaceGeo, matLeft);
      facePosX.position.set(arrowThick * 0.5 + 0.003, 0, zBodyCenter);
      facePosX.rotation.y = Math.PI * 0.5;

      bladeGroup.add(faceNegX, facePosX);
      wg.add(bladeGroup);
    }

    wayfindingGroup.add(wg);
    wayfindingPostCount++;
  }

  const totalSignageCount =
    facadeSignCount + awningCount + houseNumberCount + streetSignCount + wayfindingPostCount;

  function update(tSec = 0, _camera = null, mode = null) {
    const chaseBoost = mode === 'chase3d' ? 0.04 : 0.0;
    for (let i = 0; i < animatedEmissives.length; i++) {
      const item = animatedEmissives[i];
      item.mat.emissiveIntensity =
        item.base + chaseBoost + Math.sin(tSec * 1.85 + item.phase) * item.amp;
    }
    for (let i = 0; i < swayingHangingSigns.length; i++) {
      const h = swayingHangingSigns[i];
      h.pivot.rotation.z = Math.sin(tSec * 1.55 + h.phase) * 0.024;
    }
  }

  function dispose() {
    if (group.parent) {
      group.parent.remove(group);
    }
    for (let i = 0; i < disposables.length; i++) {
      disposables[i]?.dispose?.();
    }
    disposables.length = 0;
  }

  return {
    group,
    stats: {
      facadeSignCount,
      awningCount,
      houseNumberCount,
      streetSignCount,
      wayfindingPostCount,
      totalSignageCount,
      samplePosts: placedPosts,
    },
    update,
    dispose,
  };
}
