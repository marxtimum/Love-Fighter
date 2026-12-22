// Project Love Fighter v2.9.0 – Neo-Retro Pop-Art House Burglary Minigames
// Supports 3 distinct burglary modes:
//   1. 'stealth_cones'    – 6 themed apartment floorplans with ray-clipped vision cones & Tier 2-3 escape alarm beam
//   2. 'apartment_search' – 4 multi-room floorplans: Phase 1 rummage + pushable rolling desks + noise meter, Phase 2 resident flashlight sweep
//   3. 'sokoban_heist'    – 3 BFS-verified burglary vault puzzles (push wardrobes/safes onto carpet markers to unlock Wandsafe)

import { mountComicStageShell } from '../ui/comicStageShell.js';
import { mountReadyOverlay } from '../ui/readyOverlay.js';
import { showCenteredResultOverlay } from '../ui/centeredResultOverlay.js';

const INK = '#090d16';
const CW = 820;
const CH = 470;
const PLAYER_R = 13;

// Helper to build standard outer boundary walls
function makeOuterWalls(color = '#334155') {
  return [
    { x: 20, y: 20, w: 780, h: 10, kind: 'wall', color, structural: true },
    { x: 20, y: 440, w: 780, h: 10, kind: 'wall', color, structural: true },
    { x: 20, y: 20, w: 10, h: 430, kind: 'wall', color, structural: true },
    { x: 790, y: 20, w: 10, h: 430, kind: 'wall', color, structural: true },
  ];
}

// =============================================================================
// 1. HOUSE_LOOT_POOL (20 humorous household valuables)
// =============================================================================
export const HOUSE_LOOT_POOL = [
  { id: 'siebtraeger', name: 'Siebträger-Maschine', emoji: '☕', value: 420, weight: 1.5, color: '#f59e0b', rarity: 'rare' },
  { id: 'gold_rolex', name: 'Gold-Rolex', emoji: '⌚', value: 980, weight: 0.4, color: '#facc15', rarity: 'epic' },
  { id: 'krypto_ledger', name: 'Krypto-Ledger', emoji: '🔐', value: 1150, weight: 0.3, color: '#38bdf8', rarity: 'epic' },
  { id: 'erbschmuck', name: 'Erbschmuck', emoji: '💎', value: 840, weight: 0.5, color: '#60a5fa', rarity: 'rare' },
  { id: 'ps5_pro', name: 'PS5 Pro', emoji: '🎮', value: 620, weight: 1.2, color: '#818cf8', rarity: 'rare' },
  { id: 'sparschwein', name: 'Porzellan-Sparschwein', emoji: '🐷', value: 310, weight: 0.9, color: '#f472b6', rarity: 'common' },
  { id: 'sammler_vinyl', name: 'Sammler-Vinyl', emoji: '📀', value: 390, weight: 0.6, color: '#a855f7', rarity: 'common' },
  { id: 'nerzmantel', name: 'Nerzmantel', emoji: '🧥', value: 780, weight: 1.3, color: '#fb923c', rarity: 'rare' },
  { id: 'bonsai', name: 'Bonsaibaum', emoji: '🌳', value: 460, weight: 1.4, color: '#4ade80', rarity: 'common' },
  { id: 'rennrad_laufrad', name: 'Rennrad-Laufrad', emoji: '🚲', value: 690, weight: 1.5, color: '#22d3ee', rarity: 'rare' },
  { id: 'thermomix', name: 'Thermomix', emoji: '🍲', value: 760, weight: 1.8, color: '#34d399', rarity: 'rare' },
  { id: 'kaffee_vollautomat', name: 'Kaffee-Vollautomat', emoji: '🫘', value: 540, weight: 1.9, color: '#d97706', rarity: 'rare' },
  { id: 'designer_handtasche', name: 'Designer-Handtasche', emoji: '👜', value: 890, weight: 0.7, color: '#ec4899', rarity: 'epic' },
  { id: 'vintage_kamera', name: 'Vintage-Kamera', emoji: '📷', value: 520, weight: 0.8, color: '#94a3b8', rarity: 'common' },
  { id: 'goldbarren_bp', name: 'Goldbarren-Briefbeschwerer', emoji: '🧱', value: 1320, weight: 2.0, color: '#eab308', rarity: 'epic' },
  { id: 'silberbesteck', name: 'Silberbesteck-Koffer', emoji: '🥄', value: 590, weight: 1.6, color: '#cbd5e1', rarity: 'rare' },
  { id: 'sneaker_box', name: 'Limited-Sneaker-Box', emoji: '👟', value: 480, weight: 0.7, color: '#fb7185', rarity: 'common' },
  { id: 'ebass_vintage', name: 'Vintage E-Bass', emoji: '🎸', value: 740, weight: 1.7, color: '#f97316', rarity: 'rare' },
  { id: 'gartenzwerg', name: 'Swarovski-Gartenzwerg', emoji: '🧙', value: 640, weight: 1.1, color: '#c084fc', rarity: 'rare' },
  { id: 'sparbuch', name: 'Familien-Sparbuch', emoji: '📕', value: 410, weight: 0.3, color: '#ef4444', rarity: 'common' },
];

const DECOY_FINDS = [
  'Alte Tennissocken',
  'Leerer Pizzakarton',
  'Steuerbescheid 2019',
  'Halbe Ketchup-Flasche',
  'Gummi-Ente',
  'Abgelaufener Gutschein',
  'Staubflocken-Kolonie',
  'Sammelkarten (gefälscht)',
  'Ersatz-Batterien (leer)',
  'Tupperdose ohne Deckel',
];

// =============================================================================
// 2. STEALTH_LAYOUTS (6 distinct Neo-Retro Pop-Art floorplans)
// =============================================================================
export const STEALTH_LAYOUTS = [
  {
    id: 'altbau_wg',
    name: 'Sendlinger Altbau-WG',
    subtitle: 'Dielenboden, Schlafmütze & patrouillierender Dackel',
    tier: 1,
    accent: '#f59e0b',
    theme: { bg: '#1e1b24', wallColor: '#4a3b32', dotColor: 'rgba(255,255,255,0.08)' },
    rooms: [
      { label: 'FLUR', x: 30, y: 30, w: 190, h: 410, floor: '#d6b892', style: 'parquet', rug: { x: 64, y: 120, w: 112, h: 200, color: '#be123c', border: '#fde047' } },
      { label: 'WOHN-WG', x: 220, y: 30, w: 300, h: 240, floor: '#e2c79d', style: 'parquet', rug: { x: 280, y: 100, w: 180, h: 110, color: '#0f766e', border: '#fde68a' } },
      { label: 'KÜCHE', x: 220, y: 270, w: 300, h: 170, floor: '#e2e8f0', style: 'tile' },
      { label: 'SCHLAFZIMMER', x: 520, y: 30, w: 270, h: 410, floor: '#ccb1d9', style: 'terrazzo', rug: { x: 560, y: 130, w: 190, h: 170, color: '#7e22ce', border: '#f472b6' } },
    ],
    walls: [
      ...makeOuterWalls('#4a3b32'),
      // Flur / Wohn-WG + Küche divider (doorway y: 115..195 and y: 315..385)
      { x: 216, y: 30, w: 8, h: 85, kind: 'wall', color: '#4a3b32', structural: true },
      { x: 216, y: 195, w: 8, h: 120, kind: 'wall', color: '#4a3b32', structural: true },
      { x: 216, y: 385, w: 8, h: 55, kind: 'wall', color: '#4a3b32', structural: true },
      // Wohn-WG / Küche divider (opening x: 325..405)
      { x: 224, y: 266, w: 101, h: 8, kind: 'wall', color: '#4a3b32', structural: true },
      { x: 405, y: 266, w: 111, h: 8, kind: 'wall', color: '#4a3b32', structural: true },
      // Schlafzimmer divider (doorway y: 195..275)
      { x: 516, y: 30, w: 8, h: 165, kind: 'wall', color: '#4a3b32', structural: true },
      { x: 516, y: 275, w: 8, h: 165, kind: 'wall', color: '#4a3b32', structural: true },
      // Furniture blockers
      { x: 295, y: 118, w: 125, h: 42, kind: 'sofa', color: '#0284c7', label: 'Sofa', structural: true },
      { x: 310, y: 332, w: 96, h: 54, kind: 'table', color: '#92400e', label: 'WG-Tisch', structural: true },
      { x: 640, y: 92, w: 110, h: 74, kind: 'bed', color: '#be185d', label: 'Bett', structural: true },
      { x: 646, y: 280, w: 104, h: 48, kind: 'wardrobe', color: '#6b4226', label: 'Schrank', structural: true },
      { x: 68, y: 320, w: 64, h: 42, kind: 'shelf', color: '#7c2d12', label: 'Schuhregal', structural: true },
    ],
    spawn: { x: 86, y: 90 },
    escape: { x: 30, y: 196, w: 28, h: 68, label: 'Altbau-Fenster', icon: '🪟' },
    patrols: [
      {
        type: 'resident',
        name: 'Mitbewohner',
        speed: 62,
        coneLen: 150,
        coneHalf: 0.42,
        pause: 0.9,
        color: '#f59e0b',
        path: [{ x: 268, y: 222 }, { x: 468, y: 222 }, { x: 468, y: 76 }, { x: 268, y: 76 }],
      },
      {
        type: 'dackel',
        name: 'Wurst-Dackel',
        speed: 78,
        coneLen: 105,
        coneHalf: 0.5,
        pause: 0.35,
        color: '#fb923c',
        path: [{ x: 575, y: 365 }, { x: 745, y: 365 }, { x: 575, y: 365 }, { x: 575, y: 228 }],
      },
    ],
    lootSpawns: [
      { x: 170, y: 392 },
      { x: 462, y: 392 },
      { x: 268, y: 386 },
      { x: 468, y: 120 },
      { x: 590, y: 106 },
      { x: 750, y: 236 },
      { x: 356, y: 66 },
    ],
    easterEggSpot: { x: 742, y: 400, label: 'Geheime WG-Box' },
  },
  {
    id: 'designer_loft',
    name: 'Schwabinger Designer-Loft',
    subtitle: 'Beton-Optik, Saugroboter & Babyfon-Kamera',
    tier: 1,
    accent: '#06b6d4',
    theme: { bg: '#0f172a', wallColor: '#1e293b', dotColor: 'rgba(56,189,248,0.09)' },
    rooms: [
      { label: 'GALERIE', x: 30, y: 30, w: 360, h: 410, floor: '#cbd5e1', style: 'terrazzo', rug: { x: 105, y: 145, w: 210, h: 170, color: '#0891b2', border: '#facc15' } },
      { label: 'ATELIER', x: 390, y: 30, w: 400, h: 215, floor: '#fde68a', style: 'parquet', rug: { x: 470, y: 78, w: 240, h: 120, color: '#ec4899', border: '#090d16' } },
      { label: 'STUDIO-DECK', x: 390, y: 245, w: 400, h: 195, floor: '#e2e8f0', style: 'tile', rug: { x: 495, y: 290, w: 190, h: 105, color: '#1d4ed8', border: '#38bdf8' } },
    ],
    walls: [
      ...makeOuterWalls('#1e293b'),
      // Half walls for open loft feel with clear shadow pillars
      { x: 386, y: 30, w: 8, h: 105, kind: 'wall', color: '#1e293b', structural: true },
      { x: 386, y: 210, w: 8, h: 95, kind: 'wall', color: '#1e293b', structural: true },
      { x: 386, y: 375, w: 8, h: 65, kind: 'wall', color: '#1e293b', structural: true },
      { x: 394, y: 241, w: 130, h: 8, kind: 'wall', color: '#1e293b', structural: true },
      { x: 612, y: 241, w: 178, h: 8, kind: 'wall', color: '#1e293b', structural: true },
      // Designer islands
      { x: 155, y: 125, w: 110, h: 48, kind: 'sofa', color: '#f43f5e', label: 'Lounge', structural: true },
      { x: 140, y: 280, w: 130, h: 40, kind: 'kitchen', color: '#334155', label: 'Kochinsel', structural: true },
      { x: 525, y: 100, w: 106, h: 52, kind: 'table', color: '#f59e0b', label: 'Esstisch', structural: true },
      { x: 540, y: 320, w: 100, h: 58, kind: 'bed', color: '#4338ca', label: 'Boxspring', structural: true },
      { x: 705, y: 72, w: 46, h: 96, kind: 'shelf', color: '#475569', label: 'Kunstwand', structural: true },
    ],
    spawn: { x: 82, y: 390 },
    escape: { x: 30, y: 66, w: 28, h: 72, label: 'Loft-Terrasse', icon: '🪟' },
    patrols: [
      {
        type: 'saugroboter',
        name: 'Robo-Sauger',
        speed: 92,
        coneLen: 120,
        coneHalf: 0.48,
        pause: 0.2,
        color: '#22d3ee',
        path: [{ x: 96, y: 222 }, { x: 332, y: 222 }, { x: 332, y: 376 }, { x: 96, y: 376 }],
      },
      {
        type: 'camera',
        name: 'Babyfon-Cam',
        x: 774,
        y: 52,
        baseAngle: 2.38,
        sweep: 0.56,
        sweepSpeed: 1.15,
        coneLen: 185,
        coneHalf: 0.36,
        color: '#38bdf8',
      },
      {
        type: 'resident',
        name: 'Architekt',
        speed: 68,
        coneLen: 155,
        coneHalf: 0.4,
        pause: 0.8,
        color: '#facc15',
        path: [{ x: 568, y: 276 }, { x: 568, y: 188 }, { x: 668, y: 188 }, { x: 568, y: 188 }, { x: 568, y: 286 }, { x: 468, y: 286 }, { x: 468, y: 396 }, { x: 696, y: 396 }, { x: 696, y: 286 }],
      },
    ],
    lootSpawns: [
      { x: 240, y: 74 },
      { x: 332, y: 112 },
      { x: 332, y: 392 },
      { x: 468, y: 72 },
      { x: 676, y: 192 },
      { x: 742, y: 388 },
      { x: 462, y: 392 },
    ],
    easterEggSpot: { x: 748, y: 282, label: 'Design-Kapsel' },
  },
  {
    id: 'heidelberg_salon',
    name: 'Heidelberger Altstadt-Salon',
    subtitle: 'Flügel, Kronleuchter, Dackel & Alarm-Lichtschranke',
    tier: 2,
    accent: '#ec4899',
    theme: { bg: '#211326', wallColor: '#581c87', dotColor: 'rgba(244,114,182,0.09)' },
    rooms: [
      { label: 'SALON', x: 30, y: 30, w: 340, h: 250, floor: '#f5d0fe', style: 'parquet', rug: { x: 90, y: 80, w: 220, h: 150, color: '#9d174d', border: '#fde047' } },
      { label: 'BIBLIOTHEK', x: 370, y: 30, w: 420, h: 215, floor: '#d6b282', style: 'parquet', rug: { x: 440, y: 75, w: 270, h: 125, color: '#14532d', border: '#f59e0b' } },
      { label: 'SPEISESAAL', x: 30, y: 280, w: 410, h: 160, floor: '#fef3c7', style: 'tile' },
      { label: 'HERRENZIMMER', x: 440, y: 245, w: 350, h: 195, floor: '#cbd5e1', style: 'terrazzo', rug: { x: 500, y: 290, w: 225, h: 110, color: '#7f1d1d', border: '#fbbf24' } },
    ],
    walls: [
      ...makeOuterWalls('#581c87'),
      { x: 366, y: 30, w: 8, h: 86, kind: 'wall', color: '#581c87', structural: true },
      { x: 366, y: 184, w: 8, h: 96, kind: 'wall', color: '#581c87', structural: true },
      { x: 30, y: 276, w: 120, h: 8, kind: 'wall', color: '#581c87', structural: true },
      { x: 224, y: 276, w: 146, h: 8, kind: 'wall', color: '#581c87', structural: true },
      { x: 436, y: 245, w: 8, h: 66, kind: 'wall', color: '#581c87', structural: true },
      { x: 436, y: 382, w: 8, h: 58, kind: 'wall', color: '#581c87', structural: true },
      { x: 374, y: 241, w: 140, h: 8, kind: 'wall', color: '#581c87', structural: true },
      { x: 590, y: 241, w: 200, h: 8, kind: 'wall', color: '#581c87', structural: true },
      // Furniture
      { x: 148, y: 108, w: 118, h: 78, kind: 'piano', color: '#0f172a', label: 'Flügel', structural: true },
      { x: 495, y: 92, w: 142, h: 42, kind: 'shelf', color: '#78350f', label: 'Bücherwand', structural: true },
      { x: 150, y: 342, w: 162, h: 48, kind: 'table', color: '#991b1b', label: 'Tafel', structural: true },
      { x: 560, y: 318, w: 116, h: 52, kind: 'sofa', color: '#166534', label: 'Chesterfield', structural: true },
    ],
    spawn: { x: 86, y: 392 },
    escape: { x: 762, y: 92, w: 28, h: 72, label: 'Erker-Fenster', icon: '🪟' },
    patrols: [
      {
        type: 'resident',
        name: 'Hofrat',
        speed: 74,
        coneLen: 165,
        coneHalf: 0.42,
        pause: 0.7,
        color: '#f59e0b',
        path: [{ x: 86, y: 222 }, { x: 318, y: 222 }, { x: 318, y: 74 }, { x: 86, y: 74 }],
      },
      {
        type: 'resident',
        name: 'Haushälterin',
        speed: 78,
        coneLen: 155,
        coneHalf: 0.4,
        pause: 0.65,
        color: '#fb7185',
        path: [{ x: 418, y: 188 }, { x: 710, y: 188 }, { x: 710, y: 66 }, { x: 418, y: 66 }],
      },
      {
        type: 'dackel',
        name: 'Baron',
        speed: 88,
        coneLen: 118,
        coneHalf: 0.5,
        pause: 0.3,
        color: '#fb923c',
        path: [{ x: 500, y: 395 }, { x: 728, y: 395 }, { x: 500, y: 395 }, { x: 500, y: 318 }],
      },
      {
        type: 'camera',
        name: 'Salon-Cam',
        x: 774,
        y: 266,
        baseAngle: 2.55,
        sweep: 0.5,
        sweepSpeed: 1.35,
        coneLen: 175,
        coneHalf: 0.36,
        color: '#38bdf8',
      },
    ],
    lootSpawns: [
      { x: 64, y: 152 },
      { x: 320, y: 146 },
      { x: 432, y: 72 },
      { x: 710, y: 188 },
      { x: 378, y: 392 },
      { x: 740, y: 332 },
      { x: 64, y: 322 },
    ],
    easterEggSpot: { x: 742, y: 406, label: 'Kamin-Kassette' },
  },
  {
    id: 'jaeger_haus',
    name: 'Waldhaus des Jägers',
    subtitle: 'Trophäen-Flur, Doppel-Dackel & Wachkamera',
    tier: 2,
    accent: '#22c55e',
    theme: { bg: '#0c1f16', wallColor: '#14532d', dotColor: 'rgba(74,222,128,0.08)' },
    rooms: [
      { label: 'VERANDA', x: 30, y: 30, w: 165, h: 410, floor: '#a3b18a', style: 'parquet' },
      { label: 'KAMINHALLE', x: 195, y: 30, w: 380, h: 410, floor: '#d4a373', style: 'parquet', rug: { x: 260, y: 120, w: 250, h: 225, color: '#7f1d1d', border: '#fde047' } },
      { label: 'WAFFEN-KAMMER', x: 575, y: 30, w: 215, h: 205, floor: '#e2e8f0', style: 'tile' },
      { label: 'SPEISEKAMMER', x: 575, y: 235, w: 215, h: 205, floor: '#fef08a', style: 'terrazzo' },
    ],
    walls: [
      ...makeOuterWalls('#14532d'),
      { x: 191, y: 30, w: 8, h: 98, kind: 'wall', color: '#14532d', structural: true },
      { x: 191, y: 202, w: 8, h: 112, kind: 'wall', color: '#14532d', structural: true },
      { x: 191, y: 386, w: 8, h: 54, kind: 'wall', color: '#14532d', structural: true },
      { x: 571, y: 30, w: 8, h: 72, kind: 'wall', color: '#14532d', structural: true },
      { x: 571, y: 170, w: 8, h: 125, kind: 'wall', color: '#14532d', structural: true },
      { x: 571, y: 365, w: 8, h: 75, kind: 'wall', color: '#14532d', structural: true },
      { x: 579, y: 231, w: 211, h: 8, kind: 'wall', color: '#14532d', structural: true },
      // Central fireplace + trophy blocks
      { x: 344, y: 192, w: 84, h: 84, kind: 'hearth', color: '#475569', label: 'Kamin', structural: true },
      { x: 256, y: 92, w: 88, h: 38, kind: 'sofa', color: '#78350f', label: 'Lederbank', structural: true },
      { x: 432, y: 326, w: 88, h: 42, kind: 'table', color: '#713f12', label: 'Eichentisch', structural: true },
      { x: 660, y: 80, w: 96, h: 44, kind: 'wardrobe', color: '#334155', label: 'Schrank', structural: true },
      { x: 660, y: 306, w: 96, h: 46, kind: 'shelf', color: '#92400e', label: 'Vorräte', structural: true },
    ],
    spawn: { x: 108, y: 244 },
    escape: { x: 30, y: 66, w: 28, h: 72, label: 'Wald-Tür', icon: '🚪' },
    patrols: [
      {
        type: 'resident',
        name: 'Förster',
        speed: 78,
        coneLen: 165,
        coneHalf: 0.42,
        pause: 0.55,
        color: '#facc15',
        path: [{ x: 252, y: 160 }, { x: 516, y: 160 }, { x: 516, y: 300 }, { x: 252, y: 300 }],
      },
      {
        type: 'dackel',
        name: 'Waldi',
        speed: 96,
        coneLen: 115,
        coneHalf: 0.52,
        pause: 0.25,
        color: '#fb923c',
        path: [{ x: 112, y: 84 }, { x: 112, y: 392 }],
      },
      {
        type: 'saugroboter',
        name: 'Mäh-Bot',
        speed: 96,
        coneLen: 120,
        coneHalf: 0.46,
        pause: 0.2,
        color: '#4ade80',
        path: [{ x: 618, y: 186 }, { x: 750, y: 186 }, { x: 618, y: 186 }, { x: 618, y: 58 }],
      },
      {
        type: 'camera',
        name: 'Jagd-Cam',
        x: 562,
        y: 422,
        baseAngle: -2.4,
        sweep: 0.58,
        sweepSpeed: 1.4,
        coneLen: 170,
        coneHalf: 0.36,
        color: '#38bdf8',
      },
    ],
    lootSpawns: [
      { x: 108, y: 392 },
      { x: 386, y: 82 },
      { x: 300, y: 388 },
      { x: 518, y: 82 },
      { x: 730, y: 184 },
      { x: 738, y: 398 },
      { x: 626, y: 274 },
    ],
    easterEggSpot: { x: 744, y: 274, label: 'Geheimes Geweihfach' },
  },
  {
    id: 'algarve_bungalow',
    name: 'Algarve-Urlaubsbungalow',
    subtitle: 'Terrakotta-Fliesen, Pool-Terrasse & scharfer Alarm',
    tier: 3,
    accent: '#fb923c',
    theme: { bg: '#0c2233', wallColor: '#0369a1', dotColor: 'rgba(251,146,60,0.09)' },
    rooms: [
      { label: 'POOL-DECK', x: 30, y: 30, w: 185, h: 410, floor: '#bae6fd', style: 'tile', rug: { x: 54, y: 88, w: 94, h: 280, color: '#0284c7', border: '#ffffff' } },
      { label: 'SONNEN-LOUNGE', x: 215, y: 30, w: 305, h: 225, floor: '#fed7aa', style: 'terrazzo', rug: { x: 275, y: 86, w: 185, h: 118, color: '#ea580c', border: '#fef08a' } },
      { label: 'COCKTAIL-BAR', x: 215, y: 255, w: 305, h: 185, floor: '#fde68a', style: 'parquet' },
      { label: 'MASTER-SUITE', x: 520, y: 30, w: 270, h: 410, floor: '#fecdd3', style: 'terrazzo', rug: { x: 560, y: 140, w: 190, h: 165, color: '#0f766e', border: '#fde047' } },
    ],
    walls: [
      ...makeOuterWalls('#0369a1'),
      { x: 211, y: 30, w: 8, h: 72, kind: 'wall', color: '#0369a1', structural: true },
      { x: 211, y: 172, w: 8, h: 120, kind: 'wall', color: '#0369a1', structural: true },
      { x: 211, y: 362, w: 8, h: 78, kind: 'wall', color: '#0369a1', structural: true },
      { x: 219, y: 251, w: 102, h: 8, kind: 'wall', color: '#0369a1', structural: true },
      { x: 392, y: 251, w: 124, h: 8, kind: 'wall', color: '#0369a1', structural: true },
      { x: 516, y: 30, w: 8, h: 115, kind: 'wall', color: '#0369a1', structural: true },
      { x: 516, y: 215, w: 8, h: 118, kind: 'wall', color: '#0369a1', structural: true },
      { x: 516, y: 400, w: 8, h: 40, kind: 'wall', color: '#0369a1', structural: true },
      // Pool + furniture blockers
      { x: 58, y: 110, w: 82, h: 210, kind: 'pool', color: '#0ea5e9', label: 'Pool', structural: true },
      { x: 300, y: 105, w: 124, h: 46, kind: 'sofa', color: '#f97316', label: 'Daybed', structural: true },
      { x: 292, y: 324, w: 136, h: 42, kind: 'kitchen', color: '#0f766e', label: 'Tiki-Bar', structural: true },
      { x: 632, y: 112, w: 110, h: 82, kind: 'bed', color: '#e11d48', label: 'Himmelbett', structural: true },
      { x: 632, y: 292, w: 104, h: 46, kind: 'wardrobe', color: '#78350f', label: 'Tresor-Schrank', structural: true },
    ],
    spawn: { x: 176, y: 396 },
    escape: { x: 30, y: 50, w: 28, h: 60, label: 'Strand-Tor', icon: '🚪' },
    patrols: [
      {
        type: 'resident',
        name: 'Urlauber',
        speed: 82,
        coneLen: 170,
        coneHalf: 0.42,
        pause: 0.5,
        color: '#facc15',
        path: [{ x: 262, y: 204 }, { x: 472, y: 204 }, { x: 472, y: 66 }, { x: 262, y: 66 }],
      },
      {
        type: 'saugroboter',
        name: 'Pool-Bot',
        speed: 108,
        coneLen: 132,
        coneHalf: 0.48,
        pause: 0.15,
        color: '#38bdf8',
        path: [{ x: 254, y: 292 }, { x: 474, y: 292 }, { x: 474, y: 400 }, { x: 254, y: 400 }],
      },
      {
        type: 'dackel',
        name: 'Fifi',
        speed: 98,
        coneLen: 120,
        coneHalf: 0.52,
        pause: 0.2,
        color: '#fb923c',
        path: [{ x: 576, y: 74 }, { x: 576, y: 392 }, { x: 748, y: 392 }, { x: 576, y: 392 }],
      },
      {
        type: 'camera',
        name: 'Algarve-Cam',
        x: 774,
        y: 254,
        baseAngle: 2.8,
        sweep: 0.65,
        sweepSpeed: 1.55,
        coneLen: 185,
        coneHalf: 0.36,
        color: '#f43f5e',
      },
      {
        type: 'camera',
        name: 'Pool-Cam',
        x: 42,
        y: 424,
        baseAngle: -1.1,
        sweep: 0.52,
        sweepSpeed: 1.4,
        coneLen: 180,
        coneHalf: 0.34,
        color: '#38bdf8',
      },
    ],
    lootSpawns: [
      { x: 176, y: 84 },
      { x: 468, y: 128 },
      { x: 254, y: 396 },
      { x: 466, y: 396 },
      { x: 742, y: 72 },
      { x: 742, y: 240 },
      { x: 586, y: 396 },
    ],
    easterEggSpot: { x: 750, y: 404, label: 'Strand-Tresor' },
  },
  {
    id: 'luxus_villa',
    name: 'Grünwalder Luxus-Villa',
    subtitle: 'Marmor-Foyer, Security-Team, Doppel-Cam & Laser-Flucht',
    tier: 3,
    accent: '#eab308',
    theme: { bg: '#090d16', wallColor: '#713f12', dotColor: 'rgba(250,204,21,0.09)' },
    rooms: [
      { label: 'MARMOR-FOYER', x: 30, y: 30, w: 220, h: 410, floor: '#f8fafc', style: 'tile', rug: { x: 72, y: 120, w: 136, h: 220, color: '#991b1b', border: '#facc15' } },
      { label: 'GALERIE', x: 250, y: 30, w: 300, h: 220, floor: '#fef3c7', style: 'parquet', rug: { x: 305, y: 80, w: 190, h: 118, color: '#1e3a8a', border: '#facc15' } },
      { label: 'WINTERGARTEN', x: 250, y: 250, w: 300, h: 190, floor: '#bbf7d0', style: 'terrazzo' },
      { label: 'TRESOR-SUITE', x: 550, y: 30, w: 240, h: 410, floor: '#e2e8f0', style: 'tile', rug: { x: 586, y: 120, w: 168, h: 210, color: '#4c1d95', border: '#facc15' } },
    ],
    walls: [
      ...makeOuterWalls('#713f12'),
      { x: 246, y: 30, w: 8, h: 74, kind: 'wall', color: '#713f12', structural: true },
      { x: 246, y: 176, w: 8, h: 120, kind: 'wall', color: '#713f12', structural: true },
      { x: 246, y: 368, w: 8, h: 72, kind: 'wall', color: '#713f12', structural: true },
      { x: 254, y: 246, w: 94, h: 8, kind: 'wall', color: '#713f12', structural: true },
      { x: 424, y: 246, w: 122, h: 8, kind: 'wall', color: '#713f12', structural: true },
      { x: 546, y: 30, w: 8, h: 100, kind: 'wall', color: '#713f12', structural: true },
      { x: 546, y: 202, w: 8, h: 112, kind: 'wall', color: '#713f12', structural: true },
      { x: 546, y: 386, w: 8, h: 54, kind: 'wall', color: '#713f12', structural: true },
      // Luxury blockers
      { x: 104, y: 185, w: 66, h: 66, kind: 'hearth', color: '#cbd5e1', label: 'Skulptur', structural: true },
      { x: 336, y: 98, w: 114, h: 48, kind: 'piano', color: '#090d16', label: 'Steinway', structural: true },
      { x: 332, y: 318, w: 118, h: 54, kind: 'sofa', color: '#047857', label: 'Winter-Sofa', structural: true },
      { x: 644, y: 100, w: 96, h: 68, kind: 'bed', color: '#6d28d9', label: 'Königsbett', structural: true },
      { x: 644, y: 274, w: 96, h: 56, kind: 'wardrobe', color: '#b45309', label: 'Gold-Safe', structural: true },
    ],
    spawn: { x: 86, y: 392 },
    escape: { x: 30, y: 58, w: 28, h: 72, label: 'Villa-Pforte', icon: '🚪' },
    patrols: [
      {
        type: 'resident',
        name: 'Butler',
        speed: 86,
        coneLen: 175,
        coneHalf: 0.42,
        pause: 0.45,
        color: '#facc15',
        path: [{ x: 196, y: 110 }, { x: 196, y: 390 }, { x: 76, y: 316 }, { x: 76, y: 146 }],
      },
      {
        type: 'resident',
        name: 'Security',
        speed: 90,
        coneLen: 180,
        coneHalf: 0.42,
        pause: 0.4,
        color: '#ef4444',
        path: [{ x: 292, y: 196 }, { x: 500, y: 196 }, { x: 500, y: 66 }, { x: 292, y: 66 }],
      },
      {
        type: 'saugroboter',
        name: 'Wach-Bot',
        speed: 112,
        coneLen: 135,
        coneHalf: 0.48,
        pause: 0.15,
        color: '#22d3ee',
        path: [{ x: 286, y: 286 }, { x: 508, y: 286 }, { x: 508, y: 404 }, { x: 286, y: 404 }],
      },
      {
        type: 'dackel',
        name: 'Lord Dackel',
        speed: 102,
        coneLen: 122,
        coneHalf: 0.52,
        pause: 0.2,
        color: '#fb923c',
        path: [{ x: 594, y: 72 }, { x: 594, y: 396 }, { x: 748, y: 396 }, { x: 594, y: 396 }],
      },
      {
        type: 'camera',
        name: 'Villa-Cam A',
        x: 774,
        y: 52,
        baseAngle: 2.38,
        sweep: 0.55,
        sweepSpeed: 1.65,
        coneLen: 190,
        coneHalf: 0.36,
        color: '#f43f5e',
      },
      {
        type: 'camera',
        name: 'Villa-Cam B',
        x: 530,
        y: 422,
        baseAngle: -2.35,
        sweep: 0.58,
        sweepSpeed: 1.5,
        coneLen: 180,
        coneHalf: 0.34,
        color: '#38bdf8',
      },
    ],
    lootSpawns: [
      { x: 196, y: 72 },
      { x: 196, y: 394 },
      { x: 498, y: 126 },
      { x: 294, y: 400 },
      { x: 504, y: 398 },
      { x: 748, y: 222 },
      { x: 596, y: 74 },
    ],
    easterEggSpot: { x: 748, y: 402, label: 'Kronjuwelen-Etui' },
  },
];

// =============================================================================
// 3. SEARCH_LAYOUTS (4 distinct apartment_search multi-room floorplans)
// =============================================================================
export const SEARCH_LAYOUTS = [
  {
    id: 'sendlinger_altbau',
    name: 'Sendlinger Altbau-Durchsuchung',
    subtitle: 'Schreibtische schieben, Verstecke filzen & ab auf den Balkon!',
    accent: '#f59e0b',
    theme: { bg: '#1e1b24', wallColor: '#3f3f46', dotColor: 'rgba(255,255,255,0.08)' },
    rooms: [
      { label: 'BALKON', x: 30, y: 30, w: 80, h: 410, floor: '#cbd5e1', style: 'tile' },
      { label: 'WOHNRAUM', x: 110, y: 30, w: 355, h: 410, floor: '#e2c79d', style: 'parquet', rug: { x: 185, y: 135, w: 210, h: 175, color: '#0f766e', border: '#fde047' } },
      { label: 'BAD', x: 465, y: 30, w: 155, h: 195, floor: '#e0f2fe', style: 'tile' },
      { label: 'SCHLAFZIMMER', x: 620, y: 30, w: 170, h: 410, floor: '#d8b4fe', style: 'terrazzo' },
      { label: 'KÜCHE', x: 465, y: 225, w: 155, h: 215, floor: '#fef3c7', style: 'tile' },
    ],
    walls: [
      ...makeOuterWalls('#3f3f46'),
      // Balkon slider (doorway y: 180..265)
      { x: 106, y: 30, w: 8, h: 150, kind: 'wall', color: '#3f3f46', structural: true },
      { x: 106, y: 265, w: 8, h: 175, kind: 'wall', color: '#3f3f46', structural: true },
      // Wohnraum / Bad+Küche (doorway y: 110..178 and y: 295..365)
      { x: 461, y: 30, w: 8, h: 80, kind: 'wall', color: '#3f3f46', structural: true },
      { x: 461, y: 178, w: 8, h: 117, kind: 'wall', color: '#3f3f46', structural: true },
      { x: 461, y: 365, w: 8, h: 75, kind: 'wall', color: '#3f3f46', structural: true },
      // Bad / Küche wall
      { x: 469, y: 221, w: 147, h: 8, kind: 'wall', color: '#3f3f46', structural: true },
      // Schlafzimmer wall (doorway y: 270..350)
      { x: 616, y: 30, w: 8, h: 240, kind: 'wall', color: '#3f3f46', structural: true },
      { x: 616, y: 350, w: 8, h: 90, kind: 'wall', color: '#3f3f46', structural: true },
      // Pillar
      { x: 262, y: 204, w: 38, h: 38, kind: 'hearth', color: '#52525b', label: 'Säule', structural: true },
    ],
    spawn: { x: 220, y: 386 },
    frontDoor: { x: 260, y: 30, w: 66, h: 22, label: 'Haustür' },
    escape: { x: 30, y: 186, w: 28, h: 74, label: 'Fluchtbalkon' },
    rollingDesks: [
      { x: 344, y: 130, w: 64, h: 36, label: 'Rollpult', color: '#d97706' },
      { x: 342, y: 306, w: 60, h: 36, label: 'Rollwagen', color: '#0284c7' },
    ],
    searchSpots: [
      { id: 'matratze', label: 'Matratze', emoji: '🛏️', x: 686, y: 80, w: 82, h: 52, color: '#be185d' },
      { id: 'spuelkasten', label: 'Spülkasten', emoji: '🚽', x: 544, y: 54, w: 50, h: 42, color: '#38bdf8' },
      { id: 'buecherwand', label: 'Bücherwand', emoji: '📚', x: 132, y: 52, w: 86, h: 38, color: '#92400e' },
      { id: 'keksdose', label: 'Keksdose', emoji: '🍪', x: 520, y: 374, w: 58, h: 42, color: '#f59e0b' },
      { id: 'wandgemalde', label: 'Wandgemälde-Safe', emoji: '🖼️', x: 688, y: 368, w: 72, h: 40, color: '#7c3aed' },
      { id: 'kleiderschrank', label: 'Kleiderschrank', emoji: '🚪', x: 694, y: 188, w: 74, h: 46, color: '#6b4226' },
      { id: 'kachelofen', label: 'Kachelofen-Fach', emoji: '🔥', x: 134, y: 368, w: 56, h: 48, color: '#059669' },
      { id: 'klavierbank', label: 'Klavierbank', emoji: '🎹', x: 372, y: 52, w: 68, h: 36, color: '#1e293b' },
      { id: 'weinfass', label: 'Weinfass', emoji: '🛢️', x: 540, y: 248, w: 50, h: 44, color: '#9a3412' },
    ],
    patrols: [
      {
        name: 'Bewohner',
        speed: 78,
        coneLen: 165,
        coneHalf: 0.44,
        pause: 0.45,
        color: '#f59e0b',
        path: [{ x: 292, y: 80 }, { x: 204, y: 158 }, { x: 204, y: 332 }, { x: 404, y: 332 }, { x: 416, y: 146 }, { x: 546, y: 146 }],
      },
      {
        name: 'Nachbar',
        speed: 74,
        coneLen: 150,
        coneHalf: 0.42,
        pause: 0.5,
        color: '#38bdf8',
        path: [{ x: 292, y: 84 }, { x: 418, y: 318 }, { x: 552, y: 326 }, { x: 662, y: 310 }, { x: 552, y: 326 }, { x: 418, y: 318 }],
      },
    ],
  },
  {
    id: 'schwabing_penthouse',
    name: 'Schwabing Penthouse-Check',
    subtitle: 'Design-Insel, Garderobenwagen & zwei nervöse Bewohner',
    accent: '#06b6d4',
    theme: { bg: '#0f172a', wallColor: '#1e293b', dotColor: 'rgba(56,189,248,0.09)' },
    rooms: [
      { label: 'LOUNGE', x: 30, y: 30, w: 390, h: 255, floor: '#e2e8f0', style: 'terrazzo', rug: { x: 105, y: 85, w: 220, h: 140, color: '#0284c7', border: '#fde047' } },
      { label: 'ANKLEIDE', x: 420, y: 30, w: 370, h: 215, floor: '#fde68a', style: 'parquet' },
      { label: 'BAR-ZONE', x: 30, y: 285, w: 420, h: 155, floor: '#cbd5e1', style: 'tile' },
      { label: 'DACHTERRASSE', x: 450, y: 245, w: 340, h: 195, floor: '#bae6fd', style: 'tile' },
    ],
    walls: [
      ...makeOuterWalls('#1e293b'),
      { x: 416, y: 30, w: 8, h: 78, kind: 'wall', color: '#1e293b', structural: true },
      { x: 416, y: 176, w: 8, h: 74, kind: 'wall', color: '#1e293b', structural: true },
      { x: 30, y: 281, w: 120, h: 8, kind: 'wall', color: '#1e293b', structural: true },
      { x: 226, y: 281, w: 194, h: 8, kind: 'wall', color: '#1e293b', structural: true },
      { x: 446, y: 245, w: 8, h: 68, kind: 'wall', color: '#1e293b', structural: true },
      { x: 446, y: 382, w: 8, h: 58, kind: 'wall', color: '#1e293b', structural: true },
      { x: 424, y: 241, w: 132, h: 8, kind: 'wall', color: '#1e293b', structural: true },
      { x: 632, y: 241, w: 158, h: 8, kind: 'wall', color: '#1e293b', structural: true },
      { x: 204, y: 140, w: 44, h: 44, kind: 'hearth', color: '#475569', label: 'Kamin', structural: true },
    ],
    spawn: { x: 202, y: 356 },
    frontDoor: { x: 30, y: 118, w: 22, h: 68, label: 'Aufzugstür' },
    escape: { x: 760, y: 312, w: 30, h: 74, label: 'Dachterrasse' },
    rollingDesks: [
      { x: 308, y: 122, w: 64, h: 36, label: 'Design-Tisch', color: '#ec4899' },
      { x: 548, y: 132, w: 60, h: 36, label: 'Kleiderstange', color: '#f59e0b' },
    ],
    searchSpots: [
      { id: 'plattenschrank', label: 'Plattenschrank', emoji: '📀', x: 102, y: 50, w: 72, h: 36, color: '#a855f7' },
      { id: 'sofa_kissen', label: 'Sofa-Ritze', emoji: '🛋️', x: 280, y: 218, w: 82, h: 38, color: '#0284c7' },
      { id: 'kuehlschrank', label: 'Weinkühler', emoji: '🍷', x: 70, y: 366, w: 60, h: 44, color: '#14b8a6' },
      { id: 'espressomach', label: 'Espressotheke', emoji: '☕', x: 316, y: 366, w: 72, h: 44, color: '#d97706' },
      { id: 'schuhwand', label: 'Sneaker-Wand', emoji: '👟', x: 468, y: 50, w: 78, h: 36, color: '#fb7185' },
      { id: 'schminktisch', label: 'Schminktisch', emoji: '💄', x: 678, y: 54, w: 82, h: 40, color: '#ec4899' },
      { id: 'wandsafe', label: 'Wandgemälde-Safe', emoji: '🖼️', x: 694, y: 162, w: 74, h: 40, color: '#7c3aed' },
      { id: 'pflanzkuebel', label: 'Palmen-Kübel', emoji: '🌴', x: 516, y: 368, w: 54, h: 44, color: '#16a34a' },
      { id: 'koffertruhe', label: 'Alu-Koffer', emoji: '🧳', x: 650, y: 268, w: 62, h: 38, color: '#64748b' },
    ],
    patrols: [
      {
        name: 'Penthouse-Boss',
        speed: 84,
        coneLen: 170,
        coneHalf: 0.44,
        pause: 0.4,
        color: '#facc15',
        path: [{ x: 84, y: 152 }, { x: 186, y: 236 }, { x: 372, y: 146 }, { x: 586, y: 146 }, { x: 590, y: 338 }, { x: 586, y: 146 }, { x: 372, y: 146 }, { x: 186, y: 236 }],
      },
      {
        name: 'Hausmeister',
        speed: 78,
        coneLen: 155,
        coneHalf: 0.42,
        pause: 0.5,
        color: '#38bdf8',
        path: [{ x: 88, y: 152 }, { x: 188, y: 344 }, { x: 392, y: 344 }, { x: 594, y: 346 }, { x: 392, y: 344 }, { x: 188, y: 344 }],
      },
    ],
  },
  {
    id: 'heidelberg_villa',
    name: 'Heidelberger Villen-Suche',
    subtitle: 'Weinfass, Klavierbank & ehrgeizige Hausdame',
    accent: '#ec4899',
    theme: { bg: '#211326', wallColor: '#581c87', dotColor: 'rgba(244,114,182,0.09)' },
    rooms: [
      { label: 'FOYER', x: 30, y: 30, w: 205, h: 410, floor: '#f5d0fe', style: 'tile' },
      { label: 'SALON', x: 235, y: 30, w: 325, h: 255, floor: '#e2c79d', style: 'parquet', rug: { x: 305, y: 95, w: 185, h: 125, color: '#9d174d', border: '#facc15' } },
      { label: 'WEINKELLER', x: 235, y: 285, w: 325, h: 155, floor: '#cbd5e1', style: 'terrazzo' },
      { label: 'BIBLIOTHEK', x: 560, y: 30, w: 230, h: 410, floor: '#fde68a', style: 'parquet' },
    ],
    walls: [
      ...makeOuterWalls('#581c87'),
      { x: 231, y: 30, w: 8, h: 90, kind: 'wall', color: '#581c87', structural: true },
      { x: 231, y: 192, w: 8, h: 118, kind: 'wall', color: '#581c87', structural: true },
      { x: 231, y: 382, w: 8, h: 58, kind: 'wall', color: '#581c87', structural: true },
      { x: 239, y: 281, w: 114, h: 8, kind: 'wall', color: '#581c87', structural: true },
      { x: 424, y: 281, w: 132, h: 8, kind: 'wall', color: '#581c87', structural: true },
      { x: 556, y: 30, w: 8, h: 124, kind: 'wall', color: '#581c87', structural: true },
      { x: 556, y: 226, w: 8, h: 214, kind: 'wall', color: '#581c87', structural: true },
    ],
    spawn: { x: 132, y: 356 },
    frontDoor: { x: 96, y: 30, w: 72, h: 22, label: 'Portal' },
    escape: { x: 760, y: 332, w: 30, h: 72, label: 'Gartenfenster' },
    rollingDesks: [
      { x: 352, y: 146, w: 66, h: 36, label: 'Servierwagen', color: '#f59e0b' },
      { x: 632, y: 238, w: 62, h: 36, label: 'Bücherwagen', color: '#06b6d4' },
    ],
    searchSpots: [
      { id: 'garderobe', label: 'Garderobe', emoji: '🧥', x: 52, y: 214, w: 54, h: 54, color: '#92400e' },
      { id: 'schirmstaender', label: 'Schirmständer', emoji: '☂️', x: 52, y: 364, w: 52, h: 46, color: '#334155' },
      { id: 'klavierbank', label: 'Klavierbank', emoji: '🎹', x: 446, y: 56, w: 78, h: 40, color: '#0f172a' },
      { id: 'kaminfach', label: 'Kachelofen-Fach', emoji: '🔥', x: 266, y: 54, w: 68, h: 42, color: '#059669' },
      { id: 'weinfass1', label: 'Weinfass', emoji: '🛢️', x: 266, y: 358, w: 58, h: 48, color: '#9a3412' },
      { id: 'keksdose', label: 'Keksdose', emoji: '🍪', x: 466, y: 364, w: 62, h: 42, color: '#f59e0b' },
      { id: 'buecherwand', label: 'Bücherwand', emoji: '📚', x: 686, y: 56, w: 80, h: 42, color: '#7c2d12' },
      { id: 'wandgemalde', label: 'Wandgemälde-Safe', emoji: '🖼️', x: 694, y: 184, w: 74, h: 40, color: '#7c3aed' },
      { id: 'kleiderschrank', label: 'Geheimschrank', emoji: '🚪', x: 590, y: 364, w: 72, h: 46, color: '#6b4226' },
      { id: 'matratze', label: 'Lese-Diwan', emoji: '🛏️', x: 694, y: 276, w: 72, h: 42, color: '#be185d' },
    ],
    patrols: [
      {
        name: 'Hausdame',
        speed: 82,
        coneLen: 168,
        coneHalf: 0.44,
        pause: 0.45,
        color: '#fb7185',
        path: [{ x: 132, y: 84 }, { x: 132, y: 160 }, { x: 386, y: 230 }, { x: 500, y: 188 }, { x: 660, y: 188 }, { x: 500, y: 188 }, { x: 386, y: 230 }, { x: 132, y: 160 }],
      },
      {
        name: 'Hausherr',
        speed: 78,
        coneLen: 160,
        coneHalf: 0.42,
        pause: 0.5,
        color: '#facc15',
        path: [{ x: 132, y: 84 }, { x: 132, y: 342 }, { x: 392, y: 342 }, { x: 392, y: 170 }, { x: 392, y: 342 }, { x: 132, y: 342 }],
      },
    ],
  },
  {
    id: 'keller_atelier',
    name: 'Kreuzberg Keller-Atelier',
    subtitle: 'Werkbänke, Kistenwagen & enge Fluchtgänge',
    accent: '#22c55e',
    theme: { bg: '#0c1f16', wallColor: '#14532d', dotColor: 'rgba(74,222,128,0.08)' },
    rooms: [
      { label: 'WERKSTATT', x: 30, y: 30, w: 325, h: 410, floor: '#cbd5e1', style: 'tile', rug: { x: 85, y: 140, w: 195, h: 190, color: '#14532d', border: '#4ade80' } },
      { label: 'LOUNGE-ECKE', x: 355, y: 30, w: 235, h: 215, floor: '#e2c79d', style: 'parquet' },
      { label: 'VINYL-RAUM', x: 355, y: 245, w: 235, h: 195, floor: '#d8b4fe', style: 'terrazzo' },
      { label: 'HINTERHOF-FLUR', x: 590, y: 30, w: 200, h: 410, floor: '#fef08a', style: 'tile' },
    ],
    walls: [
      ...makeOuterWalls('#14532d'),
      { x: 351, y: 30, w: 8, h: 86, kind: 'wall', color: '#14532d', structural: true },
      { x: 351, y: 186, w: 8, h: 118, kind: 'wall', color: '#14532d', structural: true },
      { x: 351, y: 374, w: 8, h: 66, kind: 'wall', color: '#14532d', structural: true },
      { x: 359, y: 241, w: 72, h: 8, kind: 'wall', color: '#14532d', structural: true },
      { x: 506, y: 241, w: 84, h: 8, kind: 'wall', color: '#14532d', structural: true },
      { x: 586, y: 30, w: 8, h: 74, kind: 'wall', color: '#14532d', structural: true },
      { x: 586, y: 176, w: 8, h: 140, kind: 'wall', color: '#14532d', structural: true },
      { x: 586, y: 388, w: 8, h: 52, kind: 'wall', color: '#14532d', structural: true },
    ],
    spawn: { x: 178, y: 238 },
    frontDoor: { x: 662, y: 30, w: 68, h: 22, label: 'Stahltür' },
    escape: { x: 30, y: 186, w: 28, h: 74, label: 'Keller-Schacht' },
    rollingDesks: [
      { x: 238, y: 142, w: 62, h: 36, label: 'Werkwagen', color: '#f97316' },
      { x: 438, y: 314, w: 60, h: 36, label: 'Vinyl-Kiste', color: '#a855f7' },
    ],
    searchSpots: [
      { id: 'werkbank', label: 'Werkbank', emoji: '🛠️', x: 100, y: 52, w: 82, h: 38, color: '#475569' },
      { id: 'farbdose', label: 'Farbdosen-Regal', emoji: '🎨', x: 66, y: 364, w: 72, h: 46, color: '#0284c7' },
      { id: 'spuelkasten', label: 'Spülkasten', emoji: '🚽', x: 266, y: 368, w: 58, h: 42, color: '#38bdf8' },
      { id: 'matratze', label: 'Klappmatratze', emoji: '🛏️', x: 400, y: 52, w: 82, h: 46, color: '#be185d' },
      { id: 'keksdose', label: 'Keksdose', emoji: '🍪', x: 516, y: 58, w: 54, h: 40, color: '#f59e0b' },
      { id: 'buecherwand', label: 'Comic-Wand', emoji: '📚', x: 500, y: 366, w: 70, h: 44, color: '#92400e' },
      { id: 'weinfass', label: 'Bierfass', emoji: '🛢️', x: 378, y: 368, w: 52, h: 44, color: '#9a3412' },
      { id: 'kleiderschrank', label: 'Metallspind', emoji: '🚪', x: 696, y: 170, w: 68, h: 52, color: '#334155' },
      { id: 'wandgemalde', label: 'Wandgemälde-Safe', emoji: '🖼️', x: 688, y: 360, w: 76, h: 44, color: '#7c3aed' },
    ],
    patrols: [
      {
        name: 'Atelier-Chef',
        speed: 86,
        coneLen: 168,
        coneHalf: 0.44,
        pause: 0.4,
        color: '#facc15',
        path: [{ x: 690, y: 84 }, { x: 642, y: 142 }, { x: 468, y: 146 }, { x: 300, y: 146 }, { x: 148, y: 318 }, { x: 300, y: 146 }, { x: 468, y: 146 }, { x: 642, y: 142 }],
      },
      {
        name: 'WG-Nachbar',
        speed: 80,
        coneLen: 155,
        coneHalf: 0.42,
        pause: 0.45,
        color: '#4ade80',
        path: [{ x: 690, y: 84 }, { x: 642, y: 350 }, { x: 468, y: 350 }, { x: 468, y: 160 }],
      },
    ],
  },
];

// =============================================================================
// 4. SOKOBAN_VAULT_LEVELS (3 BFS-verified-solvable burglary vault levels)
//    Legend: '#' wall, '.' floor, 'G' carpet marker, 'B' heavy wardrobe/safe,
//            'P' player spawn, 'V' glowing Wandsafe, 'E' optional Easter Egg
// =============================================================================
export const SOKOBAN_VAULT_LEVELS = [
  {
    id: 'altbau_vault',
    tier: 1,
    name: 'Altbau-Besenkammer-Tresor',
    subtitle: 'Schiebe 2 schwere Schränke auf die Teppich-Marker → Wandsafe offen!',
    accent: '#f59e0b',
    par: 17,
    grid: [
      '###########',
      '#V..#...E.#',
      '#...#.....#',
      '#..G.B.G..#',
      '#..P...B..#',
      '#...#.....#',
      '###########',
    ],
  },
  {
    id: 'salon_vault',
    tier: 2,
    name: 'Salon-Hinterzimmer-Vault',
    subtitle: '3 Tresor-Schränke auf die Teppiche schieben, dann ab an den Wandsafe!',
    accent: '#ec4899',
    par: 27,
    grid: [
      '###########',
      '#V..#...E.#',
      '#...#..B..#',
      '#..G...G..#',
      '#..B#..B..#',
      '#...#..G..#',
      '#..P......#',
      '###########',
    ],
  },
  {
    id: 'villa_vault',
    tier: 3,
    name: 'Villa-Panikraum-Safe',
    subtitle: '4 schwere Tresore perfekt parken — der Wandsafe wartet im Nord-Alkoven!',
    accent: '#eab308',
    par: 37,
    grid: [
      '###########',
      '#V..#...E.#',
      '#..G.B.G..#',
      '#...B#B...#',
      '#..G.B.G..#',
      '#...P.....#',
      '###########',
    ],
  },
];

// =============================================================================
// Shared Geometry, Math, Pattern & Illustration Helpers
// =============================================================================
function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

function normAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function shuffle(arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function resolveCircleRects(x, y, r, rects) {
  let nx = x;
  let ny = y;
  for (let pass = 0; pass < 3; pass++) {
    for (const w of rects) {
      const cx = clamp(nx, w.x, w.x + w.w);
      const cy = clamp(ny, w.y, w.y + w.h);
      const dx = nx - cx;
      const dy = ny - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 < r * r) {
        if (d2 > 1e-6) {
          const d = Math.sqrt(d2);
          const push = r - d;
          nx += (dx / d) * push;
          ny += (dy / d) * push;
        } else {
          const left = nx - w.x;
          const right = w.x + w.w - nx;
          const top = ny - w.y;
          const bottom = w.y + w.h - ny;
          const m = Math.min(left, right, top, bottom);
          if (m === left) nx = w.x - r;
          else if (m === right) nx = w.x + w.w + r;
          else if (m === top) ny = w.y - r;
          else ny = w.y + w.h + r;
        }
      }
    }
  }
  return {
    x: clamp(nx, 30 + r, 790 - r),
    y: clamp(ny, 30 + r, 440 - r),
  };
}

function resolveRectAgainstObstacles(rx, ry, rw, rh, obstacles) {
  let nx = rx;
  let ny = ry;
  for (let pass = 0; pass < 3; pass++) {
    for (const o of obstacles) {
      if (!rectsOverlap(nx, ny, rw, rh, o.x, o.y, o.w, o.h)) continue;
      const oxLeft = nx + rw - o.x;
      const oxRight = o.x + o.w - nx;
      const oyTop = ny + rh - o.y;
      const oyBottom = o.y + o.h - ny;
      if (Math.min(oxLeft, oxRight) < Math.min(oyTop, oyBottom)) {
        nx += oxLeft < oxRight ? -oxLeft : oxRight;
      } else {
        ny += oyTop < oyBottom ? -oyTop : oyBottom;
      }
    }
  }
  return {
    x: clamp(nx, 30, 790 - rw),
    y: clamp(ny, 30, 440 - rh),
  };
}

function raySegmentHit(ox, oy, dx, dy, maxDist, x1, y1, x2, y2) {
  const sx = x2 - x1;
  const sy = y2 - y1;
  const denom = dx * sy - dy * sx;
  if (Math.abs(denom) < 1e-6) return maxDist;
  const qpx = x1 - ox;
  const qpy = y1 - oy;
  const t = (qpx * sy - qpy * sx) / denom;
  const u = (qpx * dy - qpy * dx) / denom;
  if (t >= 0 && t < maxDist && u >= 0 && u <= 1) return t;
  return maxDist;
}

function castRay(ox, oy, angle, maxDist, blockers) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  let best = maxDist;
  for (const w of blockers) {
    if (w.structural === false) continue;
    const x1 = w.x;
    const y1 = w.y;
    const x2 = w.x + w.w;
    const y2 = w.y + w.h;
    best = raySegmentHit(ox, oy, dx, dy, best, x1, y1, x2, y1);
    best = raySegmentHit(ox, oy, dx, dy, best, x2, y1, x2, y2);
    best = raySegmentHit(ox, oy, dx, dy, best, x2, y2, x1, y2);
    best = raySegmentHit(ox, oy, dx, dy, best, x1, y2, x1, y1);
  }
  return best;
}

function isPointInVisionCone(px, py, enemy, blockers) {
  const d = dist(enemy.x, enemy.y, px, py);
  if (d > enemy.coneLen) return false;
  const ang = Math.atan2(py - enemy.y, px - enemy.x);
  const diff = Math.abs(normAngle(ang - enemy.angle));
  if (diff > enemy.coneHalf) return false;
  const hit = castRay(enemy.x, enemy.y, ang, enemy.coneLen, blockers);
  return d <= hit + 5;
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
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

function drawInkRect(ctx, x, y, w, h, r, fill, stroke = INK, lw = 2.2) {
  roundRectPath(ctx, x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke && lw > 0) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

const patternCache = new Map();
function getHalftonePattern(ctx, color = 'rgba(9,13,22,0.12)', spacing = 10, radius = 1.6) {
  if (typeof document === 'undefined') return null;
  const key = `${color}|${spacing}|${radius}`;
  if (patternCache.has(key)) return patternCache.get(key);
  const off = document.createElement('canvas');
  off.width = spacing;
  off.height = spacing;
  const octx = off.getContext('2d');
  if (!octx) return null;
  octx.fillStyle = color;
  octx.beginPath();
  octx.arc(spacing * 0.25, spacing * 0.25, radius, 0, Math.PI * 2);
  octx.arc(spacing * 0.75, spacing * 0.75, radius, 0, Math.PI * 2);
  octx.fill();
  const pat = ctx.createPattern(off, 'repeat');
  patternCache.set(key, pat);
  return pat;
}

function drawRooms(ctx, rooms) {
  for (const r of rooms) {
    ctx.save();
    ctx.fillStyle = r.floor;
    ctx.fillRect(r.x, r.y, r.w, r.h);

    ctx.beginPath();
    ctx.rect(r.x, r.y, r.w, r.h);
    ctx.clip();

    if (r.style === 'parquet') {
      ctx.strokeStyle = 'rgba(92,58,33,0.16)';
      ctx.lineWidth = 1;
      for (let py = r.y; py < r.y + r.h; py += 16) {
        ctx.beginPath();
        ctx.moveTo(r.x, py);
        ctx.lineTo(r.x + r.w, py);
        ctx.stroke();
      }
      for (let py = r.y, row = 0; py < r.y + r.h; py += 16, row++) {
        const off = (row % 2) * 28;
        for (let px = r.x + off; px < r.x + r.w; px += 56) {
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px, py + 16);
          ctx.stroke();
        }
      }
    } else if (r.style === 'tile') {
      ctx.strokeStyle = 'rgba(15,23,42,0.11)';
      ctx.lineWidth = 1;
      for (let py = r.y; py < r.y + r.h; py += 24) {
        ctx.beginPath();
        ctx.moveTo(r.x, py);
        ctx.lineTo(r.x + r.w, py);
        ctx.stroke();
      }
      for (let px = r.x; px < r.x + r.w; px += 24) {
        ctx.beginPath();
        ctx.moveTo(px, r.y);
        ctx.lineTo(px, r.y + r.h);
        ctx.stroke();
      }
    } else {
      const pat = getHalftonePattern(ctx, 'rgba(9,13,22,0.09)', 14, 1.5);
      if (pat) {
        ctx.fillStyle = pat;
        ctx.fillRect(r.x, r.y, r.w, r.h);
      }
    }

    if (r.rug) {
      const rg = r.rug;
      drawInkRect(ctx, rg.x, rg.y, rg.w, rg.h, 8, rg.color, INK, 2.2);
      const rgPat = getHalftonePattern(ctx, 'rgba(255,255,255,0.11)', 11, 1.6);
      if (rgPat) {
        ctx.save();
        roundRectPath(ctx, rg.x + 2, rg.y + 2, rg.w - 4, rg.h - 4, 6);
        ctx.clip();
        ctx.fillStyle = rgPat;
        ctx.fillRect(rg.x, rg.y, rg.w, rg.h);
        ctx.restore();
      }
      if (rg.border) {
        ctx.strokeStyle = rg.border;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(rg.x + 7, rg.y + 7, rg.w - 14, rg.h - 14);
        ctx.setLineDash([]);
      }
    }

    // Room floor watermark label
    ctx.font = '900 10px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(9,13,22,0.34)';
    ctx.fillText(r.label, r.x + 10, r.y + 18);
    ctx.restore();
  }
}

function drawWallsAndFurniture(ctx, walls) {
  for (const w of walls) {
    // Ground drop shadow
    ctx.fillStyle = 'rgba(9,13,22,0.22)';
    ctx.fillRect(w.x + 4, w.y + 4, w.w, w.h);

    if (w.kind === 'wall' || !w.kind) {
      ctx.fillStyle = w.color || '#334155';
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.strokeRect(w.x, w.y, w.w, w.h);
    } else if (w.kind === 'sofa') {
      drawInkRect(ctx, w.x, w.y, w.w, w.h, 8, w.color || '#0284c7', INK, 2.2);
      drawInkRect(ctx, w.x + 6, w.y + 6, w.w - 12, Math.max(10, w.h * 0.34), 4, 'rgba(255,255,255,0.22)', INK, 1.4);
      const mid = w.x + w.w / 2;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(mid, w.y + w.h * 0.42);
      ctx.lineTo(mid, w.y + w.h - 4);
      ctx.stroke();
    } else if (w.kind === 'bed') {
      drawInkRect(ctx, w.x, w.y, w.w, w.h, 7, '#f8fafc', INK, 2.2);
      drawInkRect(ctx, w.x + 6, w.y + 6, w.w / 2 - 10, 16, 4, '#e2e8f0', INK, 1.5);
      drawInkRect(ctx, w.x + w.w / 2 + 4, w.y + 6, w.w / 2 - 10, 16, 4, '#e2e8f0', INK, 1.5);
      drawInkRect(ctx, w.x + 2, w.y + 26, w.w - 4, w.h - 28, 5, w.color || '#be185d', INK, 1.8);
    } else if (w.kind === 'table') {
      drawInkRect(ctx, w.x, w.y, w.w, w.h, 6, w.color || '#92400e', INK, 2.2);
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(w.x + 6, w.y + 6, w.w - 12, w.h - 12);
    } else if (w.kind === 'wardrobe' || w.kind === 'shelf') {
      drawInkRect(ctx, w.x, w.y, w.w, w.h, 4, w.color || '#6b4226', INK, 2.2);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(w.x + w.w / 2 - 6, w.y + w.h - 8, 4, 4);
      ctx.fillRect(w.x + w.w / 2 + 2, w.y + w.h - 8, 4, 4);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(w.x + w.w / 2, w.y + 3);
      ctx.lineTo(w.x + w.w / 2, w.y + w.h - 3);
      ctx.stroke();
    } else if (w.kind === 'kitchen') {
      drawInkRect(ctx, w.x, w.y, w.w, w.h, 5, w.color || '#334155', INK, 2.2);
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(w.x + 22, w.y + w.h / 2, 7, 0, Math.PI * 2);
      ctx.arc(w.x + 42, w.y + w.h / 2, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    } else if (w.kind === 'piano') {
      drawInkRect(ctx, w.x, w.y, w.w, w.h, 10, '#0f172a', INK, 2.4);
      drawInkRect(ctx, w.x + 12, w.y + w.h - 14, w.w - 24, 10, 2, '#f8fafc', INK, 1.4);
      ctx.fillStyle = INK;
      for (let kx = w.x + 18; kx < w.x + w.w - 20; kx += 9) {
        ctx.fillRect(kx, w.y + w.h - 14, 4, 6);
      }
    } else if (w.kind === 'pool') {
      drawInkRect(ctx, w.x, w.y, w.w, w.h, 10, '#0ea5e9', INK, 2.4);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 2;
      for (let py = w.y + 24; py < w.y + w.h - 18; py += 34) {
        ctx.beginPath();
        ctx.moveTo(w.x + 12, py);
        ctx.quadraticCurveTo(w.x + w.w / 2, py - 8, w.x + w.w - 12, py);
        ctx.stroke();
      }
    } else if (w.kind === 'hearth') {
      drawInkRect(ctx, w.x, w.y, w.w, w.h, 6, w.color || '#475569', INK, 2.4);
      drawInkRect(ctx, w.x + 7, w.y + 7, w.w - 14, w.h - 14, 3, 'rgba(255,255,255,0.14)', INK, 1.5);
    }
  }
}

function drawVisionCone(ctx, enemy, blockers, alertLevel = 0) {
  const rays = 36;
  const startA = enemy.angle - enemy.coneHalf;
  const endA = enemy.angle + enemy.coneHalf;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(enemy.x, enemy.y);
  for (let i = 0; i <= rays; i++) {
    const a = startA + ((endA - startA) * i) / rays;
    const r = castRay(enemy.x, enemy.y, a, enemy.coneLen, blockers);
    ctx.lineTo(enemy.x + Math.cos(a) * r, enemy.y + Math.sin(a) * r);
  }
  ctx.closePath();

  const grad = ctx.createRadialGradient(enemy.x, enemy.y, 8, enemy.x, enemy.y, enemy.coneLen);
  if (alertLevel > 0.35 || enemy.seeing) {
    grad.addColorStop(0, 'rgba(239,68,68,0.48)');
    grad.addColorStop(1, 'rgba(239,68,68,0.08)');
    ctx.strokeStyle = 'rgba(239,68,68,0.72)';
  } else if (enemy.type === 'saugroboter' || enemy.type === 'camera') {
    grad.addColorStop(0, 'rgba(56,189,248,0.38)');
    grad.addColorStop(1, 'rgba(56,189,248,0.06)');
    ctx.strokeStyle = 'rgba(56,189,248,0.55)';
  } else if (enemy.type === 'dackel') {
    grad.addColorStop(0, 'rgba(251,146,60,0.42)');
    grad.addColorStop(1, 'rgba(251,146,60,0.07)');
    ctx.strokeStyle = 'rgba(251,146,60,0.58)';
  } else {
    grad.addColorStop(0, 'rgba(250,204,21,0.40)');
    grad.addColorStop(1, 'rgba(250,204,21,0.06)');
    ctx.strokeStyle = 'rgba(245,158,11,0.55)';
  }
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
}

function drawIllustratedEnemy(ctx, e, elapsed) {
  ctx.save();
  ctx.translate(e.x, e.y);

  // Ground shadow
  if (e.type !== 'camera') {
    ctx.fillStyle = 'rgba(9,13,22,0.32)';
    ctx.beginPath();
    ctx.ellipse(2, 7, 13, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.rotate(e.angle);

  if (e.type === 'dackel') {
    const wag = Math.sin(elapsed * 14) * 4;
    // Wagging tail
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.lineTo(-20, wag);
    ctx.stroke();
    // Paws
    const stride = Math.sin(elapsed * 11) * 2.5;
    ctx.fillStyle = '#451a03';
    ctx.fillRect(-7 + stride, -9, 5, 4);
    ctx.fillRect(-7 - stride, 5, 5, 4);
    ctx.fillRect(4 - stride, -9, 5, 4);
    ctx.fillRect(4 + stride, 5, 5, 4);
    // Long body
    drawInkRect(ctx, -13, -6.5, 23, 13, 6.5, '#92400e', INK, 2.2);
    // Collar
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(6, -6, 3.5, 12);
    // Head + snout
    drawInkRect(ctx, 6, -5.5, 14, 11, 5, '#b45309', INK, 2);
    // Floppy ears
    drawInkRect(ctx, 5, -9, 7, 5, 2.5, '#451a03', INK, 1.5);
    drawInkRect(ctx, 5, 4, 7, 5, 2.5, '#451a03', INK, 1.5);
    // Nose
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(19.5, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.type === 'saugroboter') {
    // Side brush spinner
    ctx.save();
    ctx.translate(10, -8);
    ctx.rotate(elapsed * 10);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-5, 0); ctx.lineTo(5, 0);
    ctx.moveTo(0, -5); ctx.lineTo(0, 5);
    ctx.stroke();
    ctx.restore();
    // Chassis disc
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Inner top plate
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(-1, 0, 8.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // LED bumper strip
    ctx.strokeStyle = e.seeing ? '#ef4444' : '#22d3ee';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 10.6, -0.75, 0.75);
    ctx.stroke();
    // Sensor turret
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.type === 'camera') {
    // Wall bracket
    drawInkRect(ctx, -9, -6, 10, 12, 3, '#475569', INK, 2);
    // Camera body
    drawInkRect(ctx, -3, -8, 17, 16, 4, '#f8fafc', INK, 2.2);
    // Lens barrel
    drawInkRect(ctx, 11, -5, 6, 10, 2, '#0f172a', INK, 1.8);
    // Blink LED
    ctx.fillStyle = e.seeing || Math.sin(elapsed * 8) > 0 ? '#ef4444' : '#38bdf8';
    ctx.beginPath();
    ctx.arc(4, -4, 2.4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Sleepy resident / guard in bathrobe holding flashlight
    drawInkRect(ctx, -9.5, -13, 19, 26, 8, e.color || '#f59e0b', INK, 2.3);
    // Belt stripe
    ctx.fillStyle = 'rgba(9,13,22,0.22)';
    ctx.fillRect(-3, -12, 4, 24);
    // Flashlight arm
    drawInkRect(ctx, 7, 5.5, 11, 5.2, 2, '#1e293b', INK, 1.8);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(16, 6.2, 3, 3.8);
    // Head
    ctx.fillStyle = '#fde68a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.arc(0, 0, 8.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Hair / nightcap
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.arc(-2, 0, 7.6, Math.PI * 0.45, Math.PI * 1.55);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Crisp compact name tag
  if (e.name && e.type !== 'camera') {
    ctx.font = '900 8.5px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    const tw = ctx.measureText(e.name).width + 8;
    drawInkRect(ctx, e.x - tw / 2, e.y - 29, tw, 12.5, 4, e.seeing ? '#fecaca' : '#fef9c3', INK, 1.4);
    ctx.fillStyle = INK;
    ctx.fillText(e.name, e.x, e.y - 20);
  }
}

function drawIllustratedPlayer(ctx, p, playerMeta, elapsed, lootCount = 0, pushing = false) {
  const isMausi = playerMeta.isMausi;
  const jacket = isMausi ? '#ec4899' : '#2563eb';
  const stripe = isMausi ? '#fef08a' : '#f59e0b';
  const bob = p.moving ? Math.sin(p.walkPhase || 0) * 1.8 : 0;

  if (p.target) {
    ctx.strokeStyle = 'rgba(250,204,21,0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(p.target.x, p.target.y, 8 + Math.sin(elapsed * 8) * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.save();
  ctx.translate(p.x, p.y + bob);

  // Drop shadow
  ctx.fillStyle = 'rgba(9,13,22,0.36)';
  ctx.beginPath();
  ctx.ellipse(2, 8 - bob, 13, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.rotate(p.angle);

  // Growing loot sack on back
  if (lootCount > 0) {
    const sr = Math.min(12, 6 + lootCount * 1.3);
    ctx.fillStyle = '#d6b282';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(-10 - sr * 0.3, 0, sr * 0.85, sr, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-10, -3.5, 3.2, 7);
  }

  // Arms extending forward (pushing pose when moving rolling desk)
  if (pushing) {
    drawInkRect(ctx, 6, -11, 9, 5, 2.5, jacket, INK, 1.8);
    drawInkRect(ctx, 6, 6, 9, 5, 2.5, jacket, INK, 1.8);
  }

  // Shoulders / jacket
  drawInkRect(ctx, -8.5, -12, 17, 24, 7, jacket, INK, 2.4);
  ctx.fillStyle = stripe;
  ctx.fillRect(-3, -10, 4.5, 20);
  // Head
  ctx.fillStyle = '#fde68a';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(2.2, 0, 8.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Hair / burglar beanie
  ctx.fillStyle = isMausi ? '#451a03' : '#0f172a';
  ctx.beginPath();
  ctx.arc(-1, 0, 8, Math.PI * 0.45, Math.PI * 1.55);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Loot count badge floating gently above player when carrying
  if (lootCount > 0) {
    const fy = -26 + Math.sin(elapsed * 6) * 2;
    drawInkRect(ctx, -14, fy - 7, 28, 13, 5, '#fef08a', INK, 1.6);
    ctx.font = '900 9px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = INK;
    ctx.fillText(`💰${lootCount}`, 0, fy + 2.5);
  }
  ctx.restore();
}

function drawEscapeZone(ctx, esc, unlocked, elapsed, alarmState = null) {
  ctx.save();
  const pulse = 0.65 + 0.35 * Math.sin(elapsed * 6);
  const bg = unlocked ? `rgba(16,185,129,${0.32 + pulse * 0.25})` : 'rgba(245,158,11,0.22)';
  const stroke = unlocked ? '#10b981' : '#f59e0b';
  drawInkRect(ctx, esc.x, esc.y, esc.w, esc.h, 6, bg, stroke, 2.8);

  // Alarm beam overlay (Tier 2-3 stealth_cones)
  if (alarmState && alarmState.enabled) {
    const beamColor = alarmState.phase === 'red' ? '#ef4444' : alarmState.phase === 'amber' ? '#f59e0b' : '#22c55e';
    const mx = esc.x + esc.w / 2;
    ctx.fillStyle = beamColor;
    ctx.beginPath();
    ctx.arc(mx, esc.y + 4, 4.5, 0, Math.PI * 2);
    ctx.arc(mx, esc.y + esc.h - 4, 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (alarmState.phase === 'red') {
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 4;
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(mx, esc.y + 6);
      ctx.lineTo(mx, esc.y + esc.h - 6);
      ctx.stroke();
      ctx.shadowBlur = 0;
    } else if (alarmState.phase === 'amber') {
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(mx, esc.y + 6);
      ctx.lineTo(mx, esc.y + esc.h - 6);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // Crisp icon + label tag
  const cx = esc.x < 120 ? esc.x + esc.w + 46 : esc.x - 46;
  const cy = esc.y + esc.h / 2;
  ctx.font = '900 10px "Space Grotesk", system-ui, sans-serif';
  ctx.textAlign = 'center';
  const lbl = unlocked ? `${esc.icon || '🪟'} FLUCHT!` : `${esc.icon || '🪟'} ZU`;
  drawInkRect(ctx, cx - 36, cy - 11, 72, 22, 6, unlocked ? '#d1fae5' : '#fef3c7', INK, 1.8);
  ctx.fillStyle = INK;
  ctx.fillText(lbl, cx, cy + 3.5);
  ctx.restore();
}

function drawEasterEgg(ctx, spot, collected, elapsed) {
  if (collected || !spot) return;
  const bob = Math.sin(elapsed * 5.2) * 2.5;
  ctx.save();
  ctx.translate(spot.x, spot.y + bob);
  const pulse = 15 + Math.sin(elapsed * 7) * 3;
  ctx.fillStyle = 'rgba(244,114,182,0.28)';
  ctx.beginPath();
  ctx.arc(0, 0, pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2;
  ctx.stroke();
  drawInkRect(ctx, -12, -12, 24, 24, 6, '#ec4899', INK, 2);
  ctx.font = '14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('🎁', 0, 1);
  ctx.restore();
}

function drawCanvasMeter(ctx, x, y, w, h, label, pct, color) {
  drawInkRect(ctx, x, y, w, h, 7, 'rgba(9,13,22,0.86)', INK, 2);
  const fillW = Math.max(0, Math.min(1, pct / 100)) * (w - 8);
  if (fillW > 0) {
    roundRectPath(ctx, x + 4, y + 4, fillW, h - 8, 4);
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.font = '900 10px "Space Grotesk", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(`${label} ${Math.round(pct)}%`, x + w / 2, y + h / 2 + 0.5);
}

function safePlaySound(sound, name, ...args) {
  try {
    sound?.[name]?.(...args);
  } catch {
    // ignore missing audio hooks
  }
}

function getPlayerMeta(player) {
  const id = String(player?.id || player?.charId || '').toLowerCase();
  const name = String(player?.name || (id === 'mausi' ? 'Mausi' : 'Du'));
  const isMausi = id.includes('mausi') || name.toLowerCase().includes('mausi');
  const kraft = clamp(Number(player?.stats?.kraft ?? 50), 0, 100);
  const hirn = clamp(Number(player?.stats?.hirn ?? 50), 0, 100);
  return {
    isMausi,
    name,
    color: isMausi ? '#ec4899' : '#38bdf8',
    kraft,
    hirn,
  };
}

function getCanvasPointerPos(canvas, e) {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return { x: CW / 2, y: CH / 2 };
  return {
    x: ((e.clientX - rect.left) / rect.width) * CW,
    y: ((e.clientY - rect.top) / rect.height) * CH,
  };
}

function pickLayout(pool, house, tier) {
  if (house?.layoutId) {
    const exact = pool.find((l) => l.id === house.layoutId);
    if (exact) return exact;
  }
  const byTier = pool.filter((l) => l.tier === tier);
  const source = byTier.length ? byTier : pool;
  return source[Math.floor(Math.random() * source.length)];
}

// =============================================================================
// 5. MAIN EXPORT: launchHouseBurglary
// =============================================================================
export function launchHouseBurglary(container, house, player, mode = 'stealth_cones', deps = {}, onFinish = null) {
  if (!container || typeof document === 'undefined') {
    throw new Error('launchHouseBurglary requires a valid DOM container element.');
  }

  const activeMode =
    mode === 'apartment_search' || mode === 'sokoban_heist' || mode === 'stealth_cones'
      ? mode
      : 'stealth_cones';
  const tier = clamp(Math.round(Number(house?.tier || 1)), 1, 3);
  const lootGoal = tier === 1 ? 3 : tier === 2 ? 4 : 5;
  const houseName = String(house?.name || (activeMode === 'sokoban_heist' ? 'Tresor-Raum' : 'Ziel-Wohnung'));
  const playerMeta = getPlayerMeta(player);
  const sound = deps?.sound || null;
  const hasHostAbort = Boolean(container.closest?.('.modal-card')?.querySelector?.('.minigame-abort-bar'));

  let destroyed = false;
  let finished = false;
  let exitDispatched = false;
  let finishPayload = null;
  let resultOverlay = null;
  let readyOverlay = null;
  let rafId = 0;
  let lastT = performance.now();
  let elapsed = 0;
  let phase = 'ready';
  let layoutId = '';
  let lootCollected = 0;
  let lootNames = [];
  let cashLoot = 0;
  let gotEasterEgg = false;
  let reasonIfCaught = '';

  const keys = new Set();

  // Pick mode layout before mounting shell so title/accent match immediately
  const stealthLayout = activeMode === 'stealth_cones' ? pickLayout(STEALTH_LAYOUTS, house, tier) : null;
  const searchLayout = activeMode === 'apartment_search'
    ? (house?.layoutId ? SEARCH_LAYOUTS.find((l) => l.id === house.layoutId) : null) ||
      SEARCH_LAYOUTS[Math.floor(Math.random() * SEARCH_LAYOUTS.length)]
    : null;
  const sokoLevel = activeMode === 'sokoban_heist'
    ? SOKOBAN_VAULT_LEVELS[Math.min(tier - 1, SOKOBAN_VAULT_LEVELS.length - 1)]
    : null;

  layoutId = stealthLayout?.id || searchLayout?.id || sokoLevel?.id || 'altbau_wg';
  const accent = stealthLayout?.accent || searchLayout?.accent || sokoLevel?.accent || '#f59e0b';
  const modeLabel =
    activeMode === 'stealth_cones'
      ? 'SCHLEICH-EINBRUCH'
      : activeMode === 'apartment_search'
      ? 'WOHNUNG FILZEN'
      : 'TRESOR-SOKOBAN';

  const controlsHint =
    activeMode === 'stealth_cones'
      ? 'WASD / Pfeile oder Klick: Bewegen · Beute greifen → Fluchtfenster erreichen · ESC: Abbrechen'
      : activeMode === 'apartment_search'
      ? 'WASD / Pfeile (Shift: Sprint) oder Klick · SPACE / ENTER / Klick: Versteck filzen · Rollwagen schieben · ESC: Abbrechen'
      : 'WASD / Pfeile / Klick: Bewegen & Schieben · Z: Rückgängig · R: Reset · ESC: Abbrechen';

  container.innerHTML = '';
  const shell = mountComicStageShell(container, {
    title: `${houseName} · ${modeLabel}`,
    subtitle: stealthLayout?.subtitle || searchLayout?.subtitle || sokoLevel?.subtitle || '',
    accent,
    badges: [],
    controlsHint,
    hasHostAbort,
    onAbort: () => handleAbort(),
  });

  // Assign required #hb-abort-btn id when shell renders its own abort button
  if (!hasHostAbort) {
    const abortBtn = shell.headerEl.querySelector('[data-plf-abort="1"]');
    if (abortBtn) abortBtn.id = 'hb-abort-btn';
  }

  const canvas = document.createElement('canvas');
  canvas.id = 'hb-canvas';
  canvas.className = 'minigame-canvas';
  canvas.width = CW;
  canvas.height = CH;
  canvas.style.cssText = `display:block; width:100%; max-width:${CW}px; height:auto; aspect-ratio:${CW}/${CH}; margin:0 auto; border:3px solid ${INK}; border-radius:10px; box-shadow:4px 4px 0 ${INK}; background:${INK}; cursor:pointer;`;
  shell.stageEl.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  // ---------------------------------------------------------------------------
  // Mode-specific state initialization
  // ---------------------------------------------------------------------------
  // STEALTH_CONES state
  const scState = stealthLayout
    ? (() => {
        const pickedLoot = shuffle(HOUSE_LOOT_POOL).slice(0, lootGoal);
        const spots = shuffle(stealthLayout.lootSpawns).slice(0, lootGoal);
        const lootItems = pickedLoot.map((item, i) => ({
          ...item,
          x: spots[i]?.x ?? stealthLayout.spawn.x + 60,
          y: spots[i]?.y ?? stealthLayout.spawn.y + 40,
          collected: false,
        }));
        const enemies = stealthLayout.patrols.map((pt) => {
          if (pt.type === 'camera') {
            return {
              ...pt,
              angle: pt.baseAngle,
              seeing: false,
            };
          }
          return {
            ...pt,
            x: pt.path[0].x,
            y: pt.path[0].y,
            wpIdx: 1 % pt.path.length,
            angle: Math.atan2(pt.path[1].y - pt.path[0].y, pt.path[1].x - pt.path[0].x),
            pauseT: 0,
            seeing: false,
          };
        });
        return {
          player: { x: stealthLayout.spawn.x, y: stealthLayout.spawn.y, angle: 0, moving: false, walkPhase: 0, target: null },
          lootItems,
          enemies,
          detection: 0,
          weightCarried: 0,
          alarmTimer: 0,
          alarmEnabled: tier >= 2,
          easterEggSpot: stealthLayout.easterEggSpot,
        };
      })()
    : null;

  // APARTMENT_SEARCH state
  const asState = searchLayout
    ? (() => {
        const pickedLoot = shuffle(HOUSE_LOOT_POOL).slice(0, lootGoal);
        const spotIndices = shuffle(searchLayout.searchSpots.map((_, i) => i));
        const lootMap = new Map();
        for (let i = 0; i < Math.min(lootGoal, spotIndices.length); i++) {
          lootMap.set(spotIndices[i], pickedLoot[i]);
        }
        const eggSpotIdx = spotIndices[Math.min(lootGoal, spotIndices.length - 1)] ?? 0;
        const spots = searchLayout.searchSpots.map((sp, i) => ({
          ...sp,
          searched: false,
          progress: 0,
          rummaging: false,
          hasLoot: lootMap.get(i) || null,
          isEasterEgg: i === eggSpotIdx,
          decoyLabel: DECOY_FINDS[Math.floor(Math.random() * DECOY_FINDS.length)],
        }));
        const desks = searchLayout.rollingDesks.map((d) => ({ ...d, moving: false }));
        const residentCount = tier === 1 ? 1 : 2;
        const residents = searchLayout.patrols.slice(0, residentCount).map((pt, i) => ({
          ...pt,
          x: searchLayout.frontDoor.x + searchLayout.frontDoor.w / 2 + (i - 0.5) * 14,
          y: searchLayout.frontDoor.y + searchLayout.frontDoor.h + 18,
          wpIdx: 0,
          angle: Math.PI / 2,
          pauseT: 0,
          seeing: false,
          type: 'resident',
        }));
        return {
          player: { x: searchLayout.spawn.x, y: searchLayout.spawn.y, angle: -Math.PI / 2, moving: false, walkPhase: 0, target: null, targetSpotIdx: -1 },
          desks,
          spots,
          residents,
          noise: 0,
          detection: 0,
          phase1Timer: tier === 1 ? 28 : tier === 2 ? 25 : 22,
          phase2Timer: tier === 1 ? 15 : tier === 2 ? 13.5 : 12,
          doorOpen: false,
          bannerText: '',
          bannerTimer: 0,
          pushingDesk: false,
        };
      })()
    : null;

  // SOKOBAN_HEIST state
  const skState = sokoLevel
    ? (() => {
        const rows = sokoLevel.grid.length;
        const cols = sokoLevel.grid[0].length;
        const walls = new Set();
        const goals = new Set();
        const boxes = [];
        let px = 0;
        let py = 0;
        let vault = { x: 1, y: 1 };
        let egg = { x: 8, y: 1 };
        for (let y = 0; y < rows; y++) {
          for (let x = 0; x < cols; x++) {
            const c = sokoLevel.grid[y][x];
            const k = `${x},${y}`;
            if (c === '#') walls.add(k);
            if (c === 'G') goals.add(k);
            if (c === 'B') boxes.push({ x, y });
            if (c === 'P') { px = x; py = y; }
            if (c === 'V') vault = { x, y };
            if (c === 'E') egg = { x, y };
          }
        }
        return {
          rows,
          cols,
          walls,
          goals,
          boxes,
          player: { x: px, y: py, dir: 0 },
          vault,
          egg,
          moves: 0,
          pushes: 0,
          undos: 0,
          history: [],
          autoPath: [],
          autoTimer: 0,
          vaultUnlocked: false,
        };
      })()
    : null;

  const floatingNotes = [];
  function pushNote(x, y, text, color = '#fef08a') {
    floatingNotes.push({ x, y, text, color, life: 1.25 });
  }

  function updateBadges() {
    if (destroyed) return;
    if (activeMode === 'stealth_cones' && scState) {
      const bagPenalty = getStealthSpeedFactor();
      shell.setBadges([
        { icon: '🏷️', label: `Tier ${tier}`, tone: tier >= 3 ? 'danger' : tier === 2 ? 'warn' : 'info' },
        { icon: '💎', label: `Beute ${lootCollected}/${lootGoal}`, tone: lootCollected >= lootGoal ? 'ok' : 'warn' },
        { icon: '💪', label: `Tempo ${Math.round(bagPenalty * 100)}%`, tone: 'info' },
        { icon: '🎁', label: gotEasterEgg ? 'Easter Egg ✓' : 'Geheim-Box?', tone: gotEasterEgg ? 'ok' : '' },
      ]);
    } else if (activeMode === 'apartment_search' && asState) {
      const tVal = phase === 'search_phase2' ? asState.phase2Timer : asState.phase1Timer;
      shell.setBadges([
        { icon: '🏷️', label: phase === 'search_phase2' ? 'Phase 2: FLUCHT!' : 'Phase 1: FILZEN', tone: phase === 'search_phase2' ? 'danger' : 'warn' },
        { icon: '💎', label: `Beute ${lootCollected}/${lootGoal}`, tone: lootCollected >= lootGoal ? 'ok' : 'warn' },
        { icon: '⏱️', label: `${Math.max(0, tVal).toFixed(1)}s`, tone: tVal < 5 ? 'danger' : 'info' },
        { icon: '🎁', label: gotEasterEgg ? 'Easter Egg ✓' : 'Geheim-Spot?', tone: gotEasterEgg ? 'ok' : '' },
      ]);
    } else if (activeMode === 'sokoban_heist' && skState) {
      const onGoal = skState.boxes.filter((b) => skState.goals.has(`${b.x},${b.y}`)).length;
      shell.setBadges([
        { icon: '🏷️', label: `Tier ${tier} Vault`, tone: tier >= 3 ? 'danger' : tier === 2 ? 'warn' : 'info' },
        { icon: '📦', label: `Tresore ${onGoal}/${skState.boxes.length}`, tone: skState.vaultUnlocked ? 'ok' : 'warn' },
        { icon: '👣', label: `Züge ${skState.moves} (Par ${sokoLevel.par})`, tone: 'info' },
        { icon: '🎁', label: gotEasterEgg ? 'Easter Egg ✓' : 'Bonus?', tone: gotEasterEgg ? 'ok' : '' },
      ]);
    }
  }

  function getStealthSpeedFactor() {
    if (!scState) return 1;
    const kraftBuffer = 0.25 + (playerMeta.kraft / 100) * 0.65; // high kraft cuts weight penalty up to 90%
    const rawPenalty = scState.weightCarried * 0.055 * (1 - kraftBuffer);
    return clamp(1 - rawPenalty, 0.68, 1);
  }

  function getAlarmState() {
    if (!scState || !scState.alarmEnabled) return { enabled: false, phase: 'off' };
    const greenDur = tier === 3 ? 2.1 : 2.6;
    const amberDur = 1.0;
    const redDur = tier === 3 ? 1.9 : 1.5;
    const cycle = greenDur + amberDur + redDur;
    const t = scState.alarmTimer % cycle;
    if (t < greenDur) return { enabled: true, phase: 'green' };
    if (t < greenDur + amberDur) return { enabled: true, phase: 'amber' };
    return { enabled: true, phase: 'red' };
  }

  // ---------------------------------------------------------------------------
  // Finish / Result / Abort Flow
  // ---------------------------------------------------------------------------
  function dispatchExit() {
    if (exitDispatched || destroyed) return;
    exitDispatched = true;
    const payload = finishPayload || {
      won: false,
      cancelled: true,
      mode: activeMode,
      tier,
      layoutId,
      cashLoot: 0,
      gotEasterEgg: false,
      lootNames: [],
      summary: 'Einbruch abgebrochen.',
      reasonIfCaught: '',
    };
    cleanup();
    if (typeof onFinish === 'function') {
      onFinish(payload);
    }
  }

  function handleAbort() {
    if (destroyed || exitDispatched) return;
    if (finished) {
      dispatchExit();
      return;
    }
    safePlaySound(sound, 'bump');
    finishPayload = {
      won: false,
      cancelled: true,
      mode: activeMode,
      tier,
      layoutId,
      cashLoot: 0,
      gotEasterEgg: false,
      lootNames: [],
      summary: 'Einbruch vorzeitig abgebrochen.',
      reasonIfCaught: '',
    };
    dispatchExit();
  }

  function finalizeGame({ won, egg = gotEasterEgg, reason = '', customCash = null, customSummary = '' }) {
    if (finished || destroyed) return;
    if (readyOverlay?.isWaiting?.()) {
      readyOverlay.destroy();
    }
    finished = true;
    phase = 'finished';
    gotEasterEgg = Boolean(egg);
    reasonIfCaught = won ? '' : String(reason || 'Erwischt!');

    if (won) {
      const tierMult = tier === 3 ? 1.45 : tier === 2 ? 1.2 : 1.0;
      const baseCash = customCash != null
        ? customCash
        : Math.max(tier * 450, Math.round(cashLoot * tierMult));
      const eggBonus = gotEasterEgg ? tier * 250 : 0;
      cashLoot = baseCash + eggBonus;
      if (lootCollected < 1 && activeMode === 'sokoban_heist') {
        lootCollected = lootGoal;
      }
      if (!lootNames.length && activeMode === 'sokoban_heist') {
        lootNames = shuffle(HOUSE_LOOT_POOL).slice(0, lootGoal).map((i) => i.name);
      }
      safePlaySound(sound, 'cashRegister');
      safePlaySound(sound, 'loveFanfare');
    } else {
      cashLoot = 0;
      safePlaySound(sound, 'siren');
    }

    const summaryText =
      customSummary ||
      (won
        ? `Beute gesichert (${cashLoot} €${gotEasterEgg ? ' inkl. 🎁 Bonus!' : ''}) — sauber entkommen!`
        : reasonIfCaught || 'Der Einbruch ist aufgeflogen!');

    finishPayload = {
      won: Boolean(won),
      cancelled: false,
      mode: activeMode,
      tier,
      layoutId,
      cashLoot,
      gotEasterEgg,
      lootNames: lootNames.slice(),
      summary: summaryText,
      reasonIfCaught,
    };

    const itemsLine = lootNames.length ? `<div style="margin-top:6px;font-size:13px;color:#cbd5e1;">Beute: ${escapeHtmlInline(lootNames.join(', '))}</div>` : '';
    const eggLine = gotEasterEgg ? `<div style="margin-top:4px;font-size:13px;color:#f472b6;font-weight:900;">🎁 Geheimes Easter Egg gefunden (+${tier * 250} €)!</div>` : '';
    const summaryHtml = won
      ? `<div style="color:#fde047;font-size:19px;font-weight:900;">+${cashLoot} € Beute!</div><div style="margin-top:4px;">${escapeHtmlInline(summaryText)}</div>${itemsLine}${eggLine}`
      : `<div style="color:#fca5a5;font-size:17px;font-weight:900;">${escapeHtmlInline(reasonIfCaught || 'Erwischt!')}</div><div style="margin-top:4px;color:#cbd5e1;font-size:13.5px;">Beute verloren. Beim nächsten Mal leiser und cleverer vorgehen!</div>`;

    resultOverlay = showCenteredResultOverlay(shell.stageEl, {
      won,
      stampText: won ? 'GEKNACKT!' : 'ERWISCHT!',
      summaryHtml,
      exitBtnId: 'hb-exit-btn',
      exitLabel: '🚪 EXIT / Weiter [ENTER]',
      accentColor: won ? '#10b981' : '#ef4444',
      onExit: dispatchExit,
    });
    updateBadges();
  }

  function escapeHtmlInline(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // Expose debug / test state hook
  if (typeof window !== 'undefined') {
    window.__PLF_HOUSE_BURGLARY_STATE__ = () => ({
      mode: activeMode,
      tier,
      layoutId,
      phase,
      lootCollected,
      lootGoal,
      gotEasterEgg,
      readyWaiting: Boolean(readyOverlay?.isWaiting?.()),
      finished,
      hasExitBtn: Boolean(shell.stageEl?.querySelector('#hb-exit-btn')),
      forceFinish: (won = true, egg = true) => {
        if (won && lootCollected < lootGoal) {
          const extras = shuffle(HOUSE_LOOT_POOL).slice(0, lootGoal - lootCollected);
          for (const it of extras) {
            lootNames.push(it.name);
            cashLoot += it.value;
          }
          lootCollected = lootGoal;
        }
        finalizeGame({
          won: Boolean(won),
          egg: Boolean(egg),
          reason: won ? '' : 'Vom Testmodus gestoppt.',
        });
      },
    });
  }

  // ---------------------------------------------------------------------------
  // Ready Overlay
  // ---------------------------------------------------------------------------
  const readyConfig =
    activeMode === 'stealth_cones'
      ? {
          title: stealthLayout.name,
          badge: `TIER ${tier} · SCHLEICH-EINBRUCH`,
          controls: [
            'WASD / Pfeile / Klick: Bewegen',
            `${lootGoal} Wertsachen schnappen`,
            tier >= 2 ? 'Alarmstrahl am Fenster beachten!' : 'Sichtkegel meiden',
            '🎁 Geheime Bonus-Box optional',
          ],
          rewardText: `Ziel: ${lootGoal} Beutestücke → Fluchtfenster!`,
        }
      : activeMode === 'apartment_search'
      ? {
          title: searchLayout.name,
          badge: `TIER ${tier} · WOHNUNG FILZEN`,
          controls: [
            'WASD / Pfeile (Shift: Sprint) / Klick',
            'SPACE / ENTER / Klick: Versteck filzen',
            'Rollwagen schieben (blockt Licht!)',
            'Lärm-Pegel unter 100% halten',
          ],
          rewardText: `Phase 1: ${lootGoal} Beutestücke finden → Phase 2: Balkon-Flucht!`,
        }
      : {
          title: sokoLevel.name,
          badge: `TIER ${tier} · TRESOR-SOKOBAN`,
          controls: [
            'WASD / Pfeile / Klick: Bewegen & Schieben',
            'Z: Rückgängig · R: Reset',
            'Alle Tresore auf Teppiche schieben',
            'Dann zum glühenden Wandsafe!',
          ],
          rewardText: `Par: ${sokoLevel.par} Züge · 🎁 Bonus im Ost-Raum!`,
        };

  readyOverlay = mountReadyOverlay(shell.stageEl, {
    ...readyConfig,
    playerColor: playerMeta.color,
    playerLabel: `${playerMeta.name} · Kraft ${playerMeta.kraft}`,
    accentColor: accent,
    onStart: () => {
      phase = activeMode === 'apartment_search' ? 'search_phase1' : activeMode === 'sokoban_heist' ? 'sokoban' : 'stealth';
      lastT = performance.now();
      safePlaySound(sound, 'click');
      updateBadges();
    },
  });

  // ---------------------------------------------------------------------------
  // Mode Update Functions
  // ---------------------------------------------------------------------------
  function updatePatrols(list, dt, blockers, targetPlayer, onDetectionHit) {
    let anySeeing = false;
    let closestFactor = 0;
    for (const e of list) {
      if (e.type === 'camera') {
        e.angle = e.baseAngle + Math.sin(elapsed * e.sweepSpeed) * e.sweep;
      } else {
        const wp = e.path[e.wpIdx];
        if (!wp) continue;
        if (e.pauseT > 0) {
          e.pauseT -= dt;
          e.angle += Math.sin(elapsed * 2.5) * 0.6 * dt;
        } else {
          const dx = wp.x - e.x;
          const dy = wp.y - e.y;
          const d = Math.hypot(dx, dy);
          if (d < 8) {
            e.wpIdx = (e.wpIdx + 1) % e.path.length;
            e.pauseT = e.pause || 0.35;
          } else {
            const desiredA = Math.atan2(dy, dx);
            const diff = normAngle(desiredA - e.angle);
            e.angle += clamp(diff, -5 * dt, 5 * dt);
            const step = Math.min(d, e.speed * dt);
            e.x += (dx / d) * step;
            e.y += (dy / d) * step;
          }
        }
      }
      const sees = isPointInVisionCone(targetPlayer.x, targetPlayer.y, e, blockers);
      e.seeing = sees;
      if (sees) {
        anySeeing = true;
        const d = dist(e.x, e.y, targetPlayer.x, targetPlayer.y);
        const f = clamp(1.35 - d / e.coneLen, 0.45, 1.35);
        if (f > closestFactor) closestFactor = f;
      }
    }
    onDetectionHit(anySeeing, closestFactor);
  }

  function stepKeyboardVector() {
    let ix = 0;
    let iy = 0;
    if (keys.has('arrowleft') || keys.has('a')) ix -= 1;
    if (keys.has('arrowright') || keys.has('d')) ix += 1;
    if (keys.has('arrowup') || keys.has('w')) iy -= 1;
    if (keys.has('arrowdown') || keys.has('s')) iy += 1;
    if (ix !== 0 || iy !== 0) {
      const len = Math.hypot(ix, iy);
      return { dx: ix / len, dy: iy / len, hasKey: true };
    }
    return { dx: 0, dy: 0, hasKey: false };
  }

  function updateStealth(dt) {
    const s = scState;
    const p = s.player;
    s.alarmTimer += dt;

    const kb = stepKeyboardVector();
    let vx = 0;
    let vy = 0;
    const baseSpeed = 195 * getStealthSpeedFactor();

    if (kb.hasKey) {
      p.target = null;
      vx = kb.dx * baseSpeed;
      vy = kb.dy * baseSpeed;
    } else if (p.target) {
      const dx = p.target.x - p.x;
      const dy = p.target.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d < 8) {
        p.target = null;
      } else {
        vx = (dx / d) * baseSpeed;
        vy = (dy / d) * baseSpeed;
      }
    }

    p.moving = Math.abs(vx) + Math.abs(vy) > 1;
    if (p.moving) {
      p.angle = Math.atan2(vy, vx);
      p.walkPhase += dt * 12;
      const resolved = resolveCircleRects(p.x + vx * dt, p.y + vy * dt, PLAYER_R, stealthLayout.walls);
      p.x = resolved.x;
      p.y = resolved.y;
    }

    // Collect loot items
    for (const item of s.lootItems) {
      if (item.collected) continue;
      if (dist(p.x, p.y, item.x, item.y) <= PLAYER_R + 18) {
        item.collected = true;
        lootCollected++;
        cashLoot += item.value;
        lootNames.push(item.name);
        s.weightCarried += item.weight;
        safePlaySound(sound, 'shinySparkle');
        pushNote(item.x, item.y - 16, `+${item.name}`, '#fde047');
        updateBadges();
      }
    }

    // Easter Egg pickup
    if (!gotEasterEgg && s.easterEggSpot && dist(p.x, p.y, s.easterEggSpot.x, s.easterEggSpot.y) <= PLAYER_R + 20) {
      gotEasterEgg = true;
      safePlaySound(sound, 'shinySparkle');
      pushNote(s.easterEggSpot.x, s.easterEggSpot.y - 16, '🎁 Geheim-Bonus!', '#f472b6');
      updateBadges();
    }

    // Vision cones & detection
    updatePatrols(s.enemies, dt, stealthLayout.walls, p, (anySeeing, factor) => {
      if (anySeeing) {
        const rate = (tier === 3 ? 112 : tier === 2 ? 96 : 78) * factor;
        s.detection = clamp(s.detection + rate * dt, 0, 100);
        if (s.detection >= 100) {
          finalizeGame({ won: false, reason: 'Im Sichtkegel entdeckt!' });
        }
      } else {
        s.detection = clamp(s.detection - 42 * dt, 0, 100);
      }
    });

    // Escape zone check (and Tier 2-3 alarm beam check)
    const esc = stealthLayout.escape;
    const inEscape = p.x + PLAYER_R > esc.x && p.x - PLAYER_R < esc.x + esc.w && p.y + PLAYER_R > esc.y && p.y - PLAYER_R < esc.y + esc.h;
    if (inEscape) {
      const alarm = getAlarmState();
      if (alarm.enabled && alarm.phase === 'red') {
        finalizeGame({ won: false, reason: 'Vom roten Alarmstrahl am Fenster erfasst!' });
        return;
      }
      if (lootCollected >= lootGoal) {
        finalizeGame({ won: true });
      }
    }
  }

  function startRummage(spotIdx) {
    if (!asState || spotIdx < 0) return;
    const sp = asState.spots[spotIdx];
    if (!sp || sp.searched || sp.rummaging) return;
    sp.rummaging = true;
    const noiseBump = Math.round((20 - playerMeta.hirn * 0.06) * (sp.isEasterEgg ? 0.7 : 1));
    asState.noise = clamp(asState.noise + noiseBump, 0, 100);
    safePlaySound(sound, 'click');
    if (asState.noise >= 100) {
      finalizeGame({ won: false, reason: 'Zu viel Lärm beim Filzen — Nachbar rief die Polizei!' });
    }
  }

  function triggerSearchInteract() {
    if (!asState || finished) return;
    const p = asState.player;
    let bestIdx = -1;
    let bestD = 54;
    for (let i = 0; i < asState.spots.length; i++) {
      const sp = asState.spots[i];
      if (sp.searched || sp.rummaging) continue;
      const cx = sp.x + sp.w / 2;
      const cy = sp.y + sp.h / 2;
      const d = dist(p.x, p.y, cx, cy) - Math.max(sp.w, sp.h) * 0.35;
      if (d < bestD) {
        bestD = d;
        bestIdx = i;
      }
    }
    if (bestIdx !== -1) startRummage(bestIdx);
  }

  function triggerSearchPhase2(reasonBanner = 'Bewohner sperrt auf! Ab zum Balkon!') {
    if (phase === 'search_phase2' || !asState) return;
    phase = 'search_phase2';
    asState.doorOpen = true;
    asState.bannerText = reasonBanner;
    asState.bannerTimer = 2.6;
    safePlaySound(sound, 'siren');
    updateBadges();
  }

  function updateSearch(dt) {
    const s = asState;
    const p = s.player;
    s.pushingDesk = false;
    if (s.bannerTimer > 0) s.bannerTimer -= dt;

    // Timer
    if (phase === 'search_phase1') {
      s.phase1Timer -= dt;
      if (s.phase1Timer <= 0) {
        s.phase1Timer = 0;
        triggerSearchPhase2('Zeit um — Bewohner kommt rein!');
      }
    } else if (phase === 'search_phase2') {
      s.phase2Timer -= dt;
      if (s.phase2Timer <= 0) {
        s.phase2Timer = 0;
        finalizeGame({ won: false, reason: 'Zu spät! Auf der Flucht erwischt.' });
        return;
      }
    }

    // Player movement + rolling desk pushing
    const kb = stepKeyboardVector();
    const sprinting = keys.has('shift') && kb.hasKey;
    const speed = sprinting ? 236 : 185;
    let vx = 0;
    let vy = 0;

    if (kb.hasKey) {
      p.target = null;
      p.targetSpotIdx = -1;
      vx = kb.dx * speed;
      vy = kb.dy * speed;
    } else if (p.target) {
      const dx = p.target.x - p.x;
      const dy = p.target.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d < 10) {
        p.target = null;
        if (p.targetSpotIdx >= 0) {
          startRummage(p.targetSpotIdx);
          p.targetSpotIdx = -1;
        }
      } else {
        vx = (dx / d) * speed;
        vy = (dy / d) * speed;
      }
    }

    // Auto-start click-targeted spot once close enough
    if (p.targetSpotIdx >= 0) {
      const sp = s.spots[p.targetSpotIdx];
      if (sp && !sp.searched && !sp.rummaging) {
        const cx = sp.x + sp.w / 2;
        const cy = sp.y + sp.h / 2;
        if (dist(p.x, p.y, cx, cy) - Math.max(sp.w, sp.h) * 0.35 < 34) {
          startRummage(p.targetSpotIdx);
          p.target = null;
          p.targetSpotIdx = -1;
        }
      } else {
        p.targetSpotIdx = -1;
      }
    }

    p.moving = Math.abs(vx) + Math.abs(vy) > 1;
    if (p.moving) {
      p.angle = Math.atan2(vy, vx);
      p.walkPhase += dt * (sprinting ? 15 : 11);
      let nx = p.x + vx * dt;
      let ny = p.y + vy * dt;

      // Push rolling desks if player collides with them
      for (const d of s.desks) {
        const cx = clamp(nx, d.x, d.x + d.w);
        const cy = clamp(ny, d.y, d.y + d.h);
        const ddx = nx - cx;
        const ddy = ny - cy;
        if (ddx * ddx + ddy * ddy < (PLAYER_R + 1) * (PLAYER_R + 1)) {
          s.pushingDesk = true;
          const pushX = vx * 0.62 * dt;
          const pushY = vy * 0.62 * dt;
          const others = [...searchLayout.walls, ...s.desks.filter((o) => o !== d)];
          const moved = resolveRectAgainstObstacles(d.x + pushX, d.y + pushY, d.w, d.h, others);
          d.x = moved.x;
          d.y = moved.y;
          d.moving = true;
        } else {
          d.moving = false;
        }
      }

      const solidBlockers = [...searchLayout.walls, ...s.desks];
      const resolved = resolveCircleRects(nx, ny, PLAYER_R, solidBlockers);
      p.x = resolved.x;
      p.y = resolved.y;

      // Noise update
      if (phase === 'search_phase1') {
        const delta = sprinting ? 14 : s.pushingDesk ? 8 : -7;
        s.noise = clamp(s.noise + delta * dt, 0, 100);
        if (s.noise >= 100) {
          finalizeGame({ won: false, reason: 'Lärm-Pegel bei 100% — Nachbar alarmierte die Polizei!' });
          return;
        }
      }
    } else if (phase === 'search_phase1') {
      s.noise = clamp(s.noise - 15 * dt, 0, 100);
    }

    // Complete rummaging animations
    for (const sp of s.spots) {
      if (!sp.rummaging || sp.searched) continue;
      sp.progress += dt / 0.45;
      if (sp.progress >= 1) {
        sp.progress = 1;
        sp.rummaging = false;
        sp.searched = true;
        const sx = sp.x + sp.w / 2;
        const sy = sp.y;
        if (sp.isEasterEgg && !gotEasterEgg) {
          gotEasterEgg = true;
          safePlaySound(sound, 'shinySparkle');
          pushNote(sx, sy - 10, '🎁 Geheim-Bonus!', '#f472b6');
        }
        if (sp.hasLoot) {
          lootCollected++;
          cashLoot += sp.hasLoot.value;
          lootNames.push(sp.hasLoot.name);
          safePlaySound(sound, 'shinySparkle');
          pushNote(sx, sy - 24, `${sp.hasLoot.emoji} ${sp.hasLoot.name}!`, '#fde047');
          if (phase === 'search_phase1' && lootCollected >= lootGoal) {
            triggerSearchPhase2('Alle Beutestücke! Bewohner sperrt auf → Balkon!');
          }
        } else if (!sp.isEasterEgg) {
          safePlaySound(sound, 'bump');
          pushNote(sx, sy - 12, `Nur: ${sp.decoyLabel}`, '#cbd5e1');
        }
        updateBadges();
      }
    }

    // Phase 2 residents with wall- AND rolling-desk-occluded flashlight cones
    if (phase === 'search_phase2') {
      const lightBlockers = [...searchLayout.walls, ...s.desks];
      updatePatrols(s.residents, dt, lightBlockers, p, (anySeeing, factor) => {
        if (anySeeing) {
          const rate = (tier === 3 ? 115 : tier === 2 ? 98 : 84) * factor;
          s.detection = clamp(s.detection + rate * dt, 0, 100);
          if (s.detection >= 100) {
            finalizeGame({ won: false, reason: 'Von der Taschenlampe der Bewohner erfasst!' });
          }
        } else {
          s.detection = clamp(s.detection - 38 * dt, 0, 100);
        }
      });
    }

    // Escape balcony check
    const esc = searchLayout.escape;
    const inEsc = p.x + PLAYER_R > esc.x && p.x - PLAYER_R < esc.x + esc.w && p.y + PLAYER_R > esc.y && p.y - PLAYER_R < esc.y + esc.h;
    if (inEsc && (phase === 'search_phase2' || lootCollected >= lootGoal)) {
      if (lootCollected >= 1) {
        const partial = lootCollected < lootGoal;
        finalizeGame({
          won: true,
          customSummary: partial
            ? `Teilerfolg! ${lootCollected}/${lootGoal} Wertsachen über den Balkon gerettet (+${Math.round(cashLoot * (tier === 3 ? 1.45 : tier === 2 ? 1.2 : 1)) + (gotEasterEgg ? tier * 250 : 0)} €)!`
            : `Volltreffer! Alle ${lootCollected}/${lootGoal} Wertsachen über den Balkon gerettet!`,
        });
      } else {
        finalizeGame({ won: false, reason: 'Mit leeren Händen über den Balkon geflohen!' });
      }
    }
  }

  // ---------------------------------------------------------------------------
  // SOKOBAN_HEIST Actions
  // ---------------------------------------------------------------------------
  function sokoKey(x, y) {
    return `${x},${y}`;
  }

  function sokoHasBox(x, y) {
    return skState.boxes.findIndex((b) => b.x === x && b.y === y);
  }

  function sokoSaveHistory() {
    skState.history.push({
      player: { ...skState.player },
      boxes: skState.boxes.map((b) => ({ ...b })),
      moves: skState.moves,
      pushes: skState.pushes,
      gotEasterEgg,
      vaultUnlocked: skState.vaultUnlocked,
    });
    if (skState.history.length > 200) skState.history.shift();
  }

  function sokoUndo() {
    if (!skState || !skState.history.length || finished || readyOverlay?.isWaiting?.()) return;
    const prev = skState.history.pop();
    skState.player = prev.player;
    skState.boxes = prev.boxes;
    skState.moves = prev.moves;
    skState.pushes = prev.pushes;
    skState.undos++;
    gotEasterEgg = prev.gotEasterEgg;
    skState.vaultUnlocked = prev.vaultUnlocked;
    skState.autoPath = [];
    safePlaySound(sound, 'click');
    updateBadges();
  }

  function sokoReset() {
    if (!skState || finished) return;
    const rows = sokoLevel.grid.length;
    const cols = sokoLevel.grid[0].length;
    skState.boxes = [];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const c = sokoLevel.grid[y][x];
        if (c === 'B') skState.boxes.push({ x, y });
        if (c === 'P') skState.player = { x, y, dir: 0 };
      }
    }
    skState.moves = 0;
    skState.pushes = 0;
    skState.history = [];
    skState.autoPath = [];
    skState.vaultUnlocked = false;
    gotEasterEgg = false;
    safePlaySound(sound, 'bump');
    updateBadges();
  }

  function sokoStep(dx, dy) {
    if (!skState || finished || phase !== 'sokoban') return false;
    const nx = skState.player.x + dx;
    const ny = skState.player.y + dy;
    if (skState.walls.has(sokoKey(nx, ny))) return false;
    const bi = sokoHasBox(nx, ny);
    if (bi !== -1) {
      const bx = nx + dx;
      const by = ny + dy;
      if (skState.walls.has(sokoKey(bx, by)) || sokoHasBox(bx, by) !== -1) {
        safePlaySound(sound, 'bump');
        return false;
      }
      sokoSaveHistory();
      skState.boxes[bi].x = bx;
      skState.boxes[bi].y = by;
      skState.pushes++;
      if (skState.goals.has(sokoKey(bx, by))) {
        safePlaySound(sound, 'shinySparkle');
      } else {
        safePlaySound(sound, 'click');
      }
    } else {
      sokoSaveHistory();
      safePlaySound(sound, 'tone', 280, 0.04);
    }

    skState.player.x = nx;
    skState.player.y = ny;
    skState.player.dir = Math.atan2(dy, dx);
    skState.moves++;

    // Easter Egg bonus pickup
    if (!gotEasterEgg && nx === skState.egg.x && ny === skState.egg.y) {
      gotEasterEgg = true;
      safePlaySound(sound, 'shinySparkle');
    }

    // Unlock Wandsafe when all boxes are on carpet markers
    const wasUnlocked = skState.vaultUnlocked;
    skState.vaultUnlocked = skState.boxes.every((b) => skState.goals.has(sokoKey(b.x, b.y)));
    if (!wasUnlocked && skState.vaultUnlocked) {
      safePlaySound(sound, 'loveFanfare');
    }

    updateBadges();

    // Stepping onto unlocked Wandsafe wins the vault heist!
    if (skState.vaultUnlocked && nx === skState.vault.x && ny === skState.vault.y) {
      const chosenLoot = shuffle(HOUSE_LOOT_POOL).slice(0, lootGoal);
      lootNames = chosenLoot.map((i) => i.name);
      lootCollected = lootGoal;
      const rawCash = chosenLoot.reduce((sum, i) => sum + i.value, 0);
      const parBonus = skState.moves <= sokoLevel.par + 4 ? 220 : 0;
      finalizeGame({
        won: true,
        customCash: Math.round(rawCash * (tier === 3 ? 1.45 : tier === 2 ? 1.2 : 1.0)) + parBonus,
        customSummary: `Wandsafe geknackt in ${skState.moves} Zügen (Par ${sokoLevel.par})${parBonus ? ' · Effizienz-Bonus!' : ''}!`,
      });
    }
    return true;
  }

  function sokoFindWalkPath(tx, ty) {
    const start = sokoKey(skState.player.x, skState.player.y);
    const goal = sokoKey(tx, ty);
    if (start === goal) return [];
    const q = [{ x: skState.player.x, y: skState.player.y, path: [] }];
    const seen = new Set([start]);
    const dirs = [[0, -1], [0, 1], [-1, 0], [1, 0]];
    while (q.length) {
      const cur = q.shift();
      for (const [dx, dy] of dirs) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        const k = sokoKey(nx, ny);
        if (seen.has(k) || skState.walls.has(k) || sokoHasBox(nx, ny) !== -1) continue;
        const nextPath = [...cur.path, [dx, dy]];
        if (k === goal) return nextPath;
        seen.add(k);
        q.push({ x: nx, y: ny, path: nextPath });
      }
    }
    return [];
  }

  function getSokobanLayoutMetrics() {
    const padX = 48;
    const padY = 48;
    const tile = Math.floor(Math.min((CW - padX * 2) / skState.cols, (CH - padY * 2) / skState.rows));
    const ox = Math.floor((CW - skState.cols * tile) / 2);
    const oy = Math.floor((CH - skState.rows * tile) / 2) + 8;
    return { tile, ox, oy };
  }

  function updateSokoban(dt) {
    if (!skState || !skState.autoPath.length) return;
    skState.autoTimer -= dt;
    if (skState.autoTimer <= 0) {
      const [dx, dy] = skState.autoPath.shift();
      if (!sokoStep(dx, dy)) {
        skState.autoPath = [];
      }
      skState.autoTimer = 0.085;
    }
  }

  // ---------------------------------------------------------------------------
  // Rendering
  // ---------------------------------------------------------------------------
  function renderStealth() {
    ctx.fillStyle = stealthLayout.theme.bg;
    ctx.fillRect(0, 0, CW, CH);

    drawRooms(ctx, stealthLayout.rooms);

    // Vision cones (below characters & walls' outlines feel crisp)
    for (const e of scState.enemies) {
      drawVisionCone(ctx, e, stealthLayout.walls, scState.detection / 100);
    }

    drawWallsAndFurniture(ctx, stealthLayout.walls);
    drawEscapeZone(ctx, stealthLayout.escape, lootCollected >= lootGoal, elapsed, getAlarmState());
    drawEasterEgg(ctx, scState.easterEggSpot, gotEasterEgg, elapsed);

    // Loot valuables
    for (const item of scState.lootItems) {
      if (item.collected) continue;
      const bob = Math.sin(elapsed * 4.5 + item.x * 0.05) * 2.5;
      ctx.save();
      ctx.translate(item.x, item.y + bob);
      ctx.fillStyle = 'rgba(250,204,21,0.28)';
      ctx.beginPath();
      ctx.arc(0, 0, 16 + Math.sin(elapsed * 6) * 2.5, 0, Math.PI * 2);
      ctx.fill();
      drawInkRect(ctx, -13, -13, 26, 26, 7, item.color || '#facc15', INK, 2.1);
      ctx.font = '15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.emoji, 0, 1);
      ctx.restore();
    }

    for (const e of scState.enemies) {
      drawIllustratedEnemy(ctx, e, elapsed);
    }
    drawIllustratedPlayer(ctx, scState.player, playerMeta, elapsed, lootCollected, false);

    // In-canvas clean detection meter
    drawCanvasMeter(
      ctx,
      18,
      CH - 36,
      195,
      24,
      'ENTDECKUNG',
      scState.detection,
      scState.detection > 60 ? '#ef4444' : scState.detection > 25 ? '#f59e0b' : '#22c55e'
    );
  }

  function renderSearch() {
    ctx.fillStyle = searchLayout.theme.bg;
    ctx.fillRect(0, 0, CW, CH);

    drawRooms(ctx, searchLayout.rooms);

    // Phase 2 flashlight cones occluded by walls AND rolling desks
    if (phase === 'search_phase2') {
      const lightBlockers = [...searchLayout.walls, ...asState.desks];
      for (const r of asState.residents) {
        drawVisionCone(ctx, r, lightBlockers, asState.detection / 100);
      }
    }

    drawWallsAndFurniture(ctx, searchLayout.walls);

    // Front door indicator
    const fd = searchLayout.frontDoor;
    drawInkRect(
      ctx,
      fd.x,
      fd.y,
      fd.w,
      fd.h,
      4,
      asState.doorOpen ? '#ef4444' : '#64748b',
      INK,
      2
    );
    ctx.font = '900 8.5px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(asState.doorOpen ? 'OFFEN!' : fd.label, fd.x + fd.w / 2, fd.y + fd.h / 2 + 3);

    // Escape balcony
    drawEscapeZone(ctx, { ...searchLayout.escape, icon: '🪟' }, phase === 'search_phase2' || lootCollected >= lootGoal, elapsed);

    // Searchable furniture spots
    for (const sp of asState.spots) {
      const cx = sp.x + sp.w / 2;
      const cy = sp.y + sp.h / 2;
      const near = !sp.searched && dist(asState.player.x, asState.player.y, cx, cy) - Math.max(sp.w, sp.h) * 0.35 < 54;
      ctx.save();
      if (!sp.searched) {
        ctx.fillStyle = sp.isEasterEgg
          ? `rgba(244,114,182,${0.25 + 0.2 * Math.sin(elapsed * 7)})`
          : near
          ? 'rgba(250,204,21,0.34)'
          : 'rgba(250,204,21,0.14)';
        roundRectPath(ctx, sp.x - 4, sp.y - 4, sp.w + 8, sp.h + 8, 9);
        ctx.fill();
      }
      drawInkRect(ctx, sp.x, sp.y, sp.w, sp.h, 7, sp.searched ? '#94a3b8' : sp.color, sp.isEasterEgg && !sp.searched ? '#ec4899' : INK, near ? 2.8 : 2.1);
      ctx.font = '15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sp.searched ? '✓' : sp.isEasterEgg ? '🎁' : sp.emoji, cx, cy - 4);
      ctx.font = '900 8px "Space Grotesk", system-ui, sans-serif';
      ctx.fillStyle = sp.searched ? '#334155' : '#f8fafc';
      ctx.fillText(sp.label.slice(0, 14), cx, cy + 12);

      // Rummaging circular progress indicator
      if (sp.rummaging) {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, cy, 18, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * sp.progress);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Pushable rolling desks / wardrobe carts
    for (const d of asState.desks) {
      ctx.fillStyle = 'rgba(9,13,22,0.28)';
      ctx.fillRect(d.x + 4, d.y + 4, d.w, d.h);
      drawInkRect(ctx, d.x, d.y, d.w, d.h, 5, d.color, INK, 2.3);
      // Caster wheels
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(d.x + 7, d.y + 6, 3, 0, Math.PI * 2);
      ctx.arc(d.x + d.w - 7, d.y + 6, 3, 0, Math.PI * 2);
      ctx.arc(d.x + 7, d.y + d.h - 6, 3, 0, Math.PI * 2);
      ctx.arc(d.x + d.w - 7, d.y + d.h - 6, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = '900 8px "Space Grotesk", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(d.label, d.x + d.w / 2, d.y + d.h / 2 + 3);
    }

    if (phase === 'search_phase2') {
      for (const r of asState.residents) {
        drawIllustratedEnemy(ctx, r, elapsed);
      }
    }
    drawIllustratedPlayer(ctx, asState.player, playerMeta, elapsed, lootCollected, asState.pushingDesk);

    // Bottom HUD meters
    if (phase === 'search_phase2') {
      drawCanvasMeter(
        ctx,
        18,
        CH - 36,
        200,
        24,
        'ENTDECKUNG',
        asState.detection,
        asState.detection > 60 ? '#ef4444' : asState.detection > 25 ? '#f59e0b' : '#22c55e'
      );
    } else {
      drawCanvasMeter(
        ctx,
        18,
        CH - 36,
        200,
        24,
        'LÄRM-PEGEL',
        asState.noise,
        asState.noise > 75 ? '#ef4444' : asState.noise > 45 ? '#f59e0b' : '#38bdf8'
      );
    }

    // Center phase transition banner
    if (asState.bannerTimer > 0 && asState.bannerText) {
      drawInkRect(ctx, CW / 2 - 205, 36, 410, 32, 9, '#fef08a', INK, 2.6);
      ctx.font = '900 13px "Space Grotesk", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = INK;
      ctx.fillText(asState.bannerText, CW / 2, 56);
    }
  }

  function renderSokoban() {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, CW, CH);
    const pat = getHalftonePattern(ctx, 'rgba(255,255,255,0.06)', 16, 1.8);
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, CW, CH);
    }

    const { tile, ox, oy } = getSokobanLayoutMetrics();
    // Outer frame card
    drawInkRect(ctx, ox - 10, oy - 10, skState.cols * tile + 20, skState.rows * tile + 20, 12, '#1e293b', INK, 3);

    for (let y = 0; y < skState.rows; y++) {
      for (let x = 0; x < skState.cols; x++) {
        const tx = ox + x * tile;
        const ty = oy + y * tile;
        const k = sokoKey(x, y);
        if (skState.walls.has(k)) {
          drawInkRect(ctx, tx + 1, ty + 1, tile - 2, tile - 2, 5, '#475569', INK, 2);
          ctx.fillStyle = 'rgba(255,255,255,0.1)';
          ctx.fillRect(tx + 5, ty + 5, tile - 10, 6);
        } else {
          ctx.fillStyle = (x + y) % 2 === 0 ? '#e7d5bc' : '#dcc3a1';
          ctx.fillRect(tx, ty, tile, tile);
          ctx.strokeStyle = 'rgba(9,13,22,0.08)';
          ctx.lineWidth = 1;
          ctx.strokeRect(tx, ty, tile, tile);

          if (skState.goals.has(k)) {
            drawInkRect(ctx, tx + 7, ty + 7, tile - 14, tile - 14, 8, 'rgba(236,72,153,0.28)', '#ec4899', 2.4);
            ctx.fillStyle = '#ec4899';
            ctx.beginPath();
            ctx.arc(tx + tile / 2, ty + tile / 2, 5, 0, Math.PI * 2);
            ctx.fill();
          }

          if (x === skState.vault.x && y === skState.vault.y) {
            const pulse = 0.7 + 0.3 * Math.sin(elapsed * 6);
            drawInkRect(
              ctx,
              tx + 4,
              ty + 4,
              tile - 8,
              tile - 8,
              9,
              skState.vaultUnlocked ? `rgba(16,185,129,${0.65 + pulse * 0.25})` : '#64748b',
              skState.vaultUnlocked ? '#fde047' : INK,
              2.6
            );
            ctx.font = `${Math.round(tile * 0.44)}px system-ui, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(skState.vaultUnlocked ? '🔓' : '🔒', tx + tile / 2, ty + tile / 2 + 1);
          }
        }
      }
    }

    // Easter Egg
    if (!gotEasterEgg) {
      drawEasterEgg(
        ctx,
        { x: ox + skState.egg.x * tile + tile / 2, y: oy + skState.egg.y * tile + tile / 2 },
        false,
        elapsed
      );
    }

    // Heavy wardrobes / safes (B)
    for (const b of skState.boxes) {
      const tx = ox + b.x * tile;
      const ty = oy + b.y * tile;
      const onGoal = skState.goals.has(sokoKey(b.x, b.y));
      drawInkRect(ctx, tx + 5, ty + 5, tile - 10, tile - 10, 8, onGoal ? '#10b981' : '#b45309', INK, 2.5);
      // Brass handles / cross bracing
      ctx.strokeStyle = onGoal ? '#d1fae5' : '#fde68a';
      ctx.lineWidth = 2;
      ctx.strokeRect(tx + 12, ty + 12, tile - 24, tile - 24);
      ctx.font = `${Math.round(tile * 0.34)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(onGoal ? '✅' : '🗄️', tx + tile / 2, ty + tile / 2 + 1);
    }

    // Player
    const px = ox + skState.player.x * tile + tile / 2;
    const py = oy + skState.player.y * tile + tile / 2;
    drawIllustratedPlayer(
      ctx,
      { x: px, y: py, angle: skState.player.dir, moving: false, walkPhase: 0, target: null },
      playerMeta,
      elapsed,
      gotEasterEgg ? 1 : 0,
      false
    );

    // Compact bottom status strip
    const statusMsg = skState.vaultUnlocked
      ? 'Wandsafe OFFEN! Lauf auf das grüne 🔓-Feld!'
      : 'Alle 🗄️ Tresore auf die pinken Teppich-Marker schieben!';
    drawInkRect(ctx, CW / 2 - 220, CH - 34, 440, 24, 7, 'rgba(9,13,22,0.88)', INK, 2);
    ctx.font = '900 11px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = skState.vaultUnlocked ? '#34d399' : '#fde047';
    ctx.fillText(statusMsg, CW / 2, CH - 18);
  }

  function renderFloatingNotes(dt) {
    for (let i = floatingNotes.length - 1; i >= 0; i--) {
      const n = floatingNotes[i];
      n.life -= dt;
      n.y -= 24 * dt;
      if (n.life <= 0) {
        floatingNotes.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = Math.min(1, n.life * 1.4);
      ctx.font = '900 11px "Space Grotesk", system-ui, sans-serif';
      ctx.textAlign = 'center';
      const tw = ctx.measureText(n.text).width + 12;
      drawInkRect(ctx, n.x - tw / 2, n.y - 10, tw, 19, 5, '#0f172a', INK, 1.8);
      ctx.fillStyle = n.color;
      ctx.fillText(n.text, n.x, n.y + 3);
      ctx.restore();
    }
  }

  function loop(now) {
    if (destroyed) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
    lastT = now;
    elapsed += dt;

    if (!finished && !readyOverlay?.isWaiting?.()) {
      if (activeMode === 'stealth_cones') updateStealth(dt);
      else if (activeMode === 'apartment_search') updateSearch(dt);
      else if (activeMode === 'sokoban_heist') updateSokoban(dt);
      if (Math.floor((elapsed - dt) * 4) !== Math.floor(elapsed * 4)) {
        updateBadges();
      }
    }

    if (activeMode === 'stealth_cones') renderStealth();
    else if (activeMode === 'apartment_search') renderSearch();
    else renderSokoban();

    renderFloatingNotes(dt);

    rafId = requestAnimationFrame(loop);
  }

  // ---------------------------------------------------------------------------
  // Keyboard & Pointer Input Listeners
  // ---------------------------------------------------------------------------
  function onKeyDown(e) {
    if (destroyed) return;
    const k = String(e.key || '').toLowerCase();

    if (finished) {
      if (k === 'enter' || k === ' ' || k === 'escape') {
        e.preventDefault();
        e.stopPropagation();
        dispatchExit();
      }
      return;
    }

    if (k === 'escape') {
      e.preventDefault();
      e.stopPropagation();
      handleAbort();
      return;
    }

    if (readyOverlay?.isWaiting?.()) return;

    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
      e.preventDefault();
    }
    keys.add(k);

    if (activeMode === 'apartment_search' && (k === ' ' || k === 'enter' || k === 'e')) {
      triggerSearchInteract();
    } else if (activeMode === 'sokoban_heist') {
      skState.autoPath = [];
      if (k === 'arrowup' || k === 'w') sokoStep(0, -1);
      else if (k === 'arrowdown' || k === 's') sokoStep(0, 1);
      else if (k === 'arrowleft' || k === 'a') sokoStep(-1, 0);
      else if (k === 'arrowright' || k === 'd') sokoStep(1, 0);
      else if (k === 'z' || k === 'backspace') sokoUndo();
      else if (k === 'r') sokoReset();
    }
  }

  function onKeyUp(e) {
    keys.delete(String(e.key || '').toLowerCase());
  }

  function onPointerDown(e) {
    if (destroyed || finished || readyOverlay?.isWaiting?.()) return;
    const pt = getCanvasPointerPos(canvas, e);

    if (activeMode === 'stealth_cones') {
      scState.player.target = { x: clamp(pt.x, 42, 778), y: clamp(pt.y, 42, 428) };
    } else if (activeMode === 'apartment_search') {
      // Check if clicking directly on an unsearched furniture spot
      let clickedSpotIdx = -1;
      for (let i = 0; i < asState.spots.length; i++) {
        const sp = asState.spots[i];
        if (!sp.searched && pt.x >= sp.x - 10 && pt.x <= sp.x + sp.w + 10 && pt.y >= sp.y - 10 && pt.y <= sp.y + sp.h + 10) {
          clickedSpotIdx = i;
          break;
        }
      }
      if (clickedSpotIdx !== -1) {
        const sp = asState.spots[clickedSpotIdx];
        const cx = sp.x + sp.w / 2;
        const cy = sp.y + sp.h / 2;
        if (dist(asState.player.x, asState.player.y, cx, cy) - Math.max(sp.w, sp.h) * 0.35 < 54) {
          startRummage(clickedSpotIdx);
        } else {
          asState.player.target = { x: cx, y: cy + sp.h * 0.45 };
          asState.player.targetSpotIdx = clickedSpotIdx;
        }
      } else {
        asState.player.target = { x: clamp(pt.x, 42, 778), y: clamp(pt.y, 42, 428) };
        asState.player.targetSpotIdx = -1;
      }
    } else if (activeMode === 'sokoban_heist') {
      const { tile, ox, oy } = getSokobanLayoutMetrics();
      const tx = Math.floor((pt.x - ox) / tile);
      const ty = Math.floor((pt.y - oy) / tile);
      if (tx < 0 || tx >= skState.cols || ty < 0 || ty >= skState.rows) return;
      const dx = tx - skState.player.x;
      const dy = ty - skState.player.y;
      if (Math.abs(dx) + Math.abs(dy) === 1) {
        skState.autoPath = [];
        sokoStep(dx, dy);
      } else if (!skState.walls.has(sokoKey(tx, ty)) && sokoHasBox(tx, ty) === -1) {
        const path = sokoFindWalkPath(tx, ty);
        if (path.length) {
          skState.autoPath = path;
          skState.autoTimer = 0;
        }
      }
    }
  }

  function cleanup() {
    if (destroyed) return;
    destroyed = true;
    cancelAnimationFrame(rafId);
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp);
      if (window.__PLF_HOUSE_BURGLARY_STATE__) {
        try {
          delete window.__PLF_HOUSE_BURGLARY_STATE__;
        } catch {
          window.__PLF_HOUSE_BURGLARY_STATE__ = undefined;
        }
      }
    }
    canvas.removeEventListener('pointerdown', onPointerDown);
    readyOverlay?.destroy?.();
    resultOverlay?.destroy?.();
    shell.destroy();
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp);
  }
  canvas.addEventListener('pointerdown', onPointerDown);

  updateBadges();
  rafId = requestAnimationFrame(loop);

  return cleanup;
}
