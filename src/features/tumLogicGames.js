// Project Love Fighter – TUM Logic Minigames Overhaul (Prof. Strengs Logik-Labor)
// 4 handcrafted Neo-Retro Pop-Art logic & spatial deduction games:
// 0. codebreaker       – Hörsaal-Tresorcode (15 TUM scenarios across 3 rotating rule modes A/B/C)
// 1. laser_mirrors     – Spiegel-Optikbank (12 verified levels with Strahlteiler-Prisma, Farbfilter & Phasen-Portal)
// 2. audimax_alibi     – Wer lügt im Audimax? (20 truth-table-verified TUM cases, Pop-Art portraits & notepad)
// 3. voxel_projections – Architektur-Schattenriss (15 3×3 spatial blueprint structures + rotatable 3D isometric builder)
//
// Zero harsh countdown timers, zero forbidden comic words, 100% keyboard AND mouse operable.

import { mountComicStageShell } from '../ui/comicStageShell.js';
import { mountReadyOverlay } from '../ui/readyOverlay.js';
import { showCenteredResultOverlay } from '../ui/centeredResultOverlay.js';

const INK = '#090d16';
const CW = 860;
const CH = 500;

export const TUM_LOGIC_VARIANTS = [
  {
    id: 'codebreaker',
    shortTitle: 'Hörsaal-Tresorcode',
    title: 'Hörsaal-Tresorcode (3-Modi-Mastermind)',
    icon: '🔐',
    accent: '#f59e0b',
    desc: 'Knacke Prof. Strengs Tresorcode in 3 rotierenden Modi (Klassik, Labor-Duplikate & 5er-Dekanats-Tresor)!',
  },
  {
    id: 'laser_mirrors',
    shortTitle: 'Spiegel-Optikbank',
    title: 'Spiegel-Optikbank im Kybernetik-Hörsaal',
    icon: '🔦',
    accent: '#22d3ee',
    desc: 'Lenke Laserstrahlen über 45°-Spiegel, Strahlteiler-Prismen (┬), Farbfilter & Phasen-Portale (A↔A) in alle Sensoren!',
  },
  {
    id: 'audimax_alibi',
    shortTitle: 'Wer lügt im Audimax?',
    title: 'Wer lügt im Audimax? (Logik-Verhör)',
    icon: '🕵️',
    accent: '#f43f5e',
    desc: 'Prüfe Zeugenaussagen im TUM-Audimax mit deinem Notizblock und überführe die einzig logisch schuldige Person!',
  },
  {
    id: 'voxel_projections',
    shortTitle: 'Architektur-Schattenriss',
    title: 'Architektur-Schattenriss (3D-Voxel-Bauplan)',
    icon: '🏛️',
    accent: '#10b981',
    desc: 'Baue Münchner & TUM-Wahrzeichen in drehbarer 3D-Isometrie passend zu Draufsicht, Vorder- & Seitenansicht!',
  },
];

const LEGACY_VARIANT_MAP = {
  circuit_gates: 'audimax_alibi',
  balance_scale: 'voxel_projections',
};

export function resolveTumVariantId(rawId) {
  if (!rawId) return null;
  const mapped = LEGACY_VARIANT_MAP[rawId] || rawId;
  return TUM_LOGIC_VARIANTS.some((v) => v.id === mapped) ? mapped : null;
}

export function getNextTumLogicVariant(gameState) {
  const len = TUM_LOGIC_VARIANTS.length;
  const raw = Number(gameState?.tumLogicIndex ?? 0);
  const index = ((Number.isFinite(raw) ? Math.floor(raw) : 0) % len + len) % len;
  const nextIndex = (index + 1) % len;
  return {
    variant: TUM_LOGIC_VARIANTS[index],
    index,
    nextIndex,
  };
}

// Rotation trackers so consecutive launches never immediately repeat the exact same scenario/level
let _lastCodebreakerMode = -1;
let _lastCodebreakerScenario = -1;
let _lastOpticsLevel = -1;
let _lastAudimaxCase = -1;
let _lastVoxelStructure = -1;

// ---------------------------------------------------------------------------
// Pure Helpers
// ---------------------------------------------------------------------------

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function rr(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function safeSound(deps, method, ...args) {
  try {
    const fn = deps?.sound?.[method];
    if (typeof fn === 'function') fn.call(deps.sound, ...args);
  } catch {
    // Ignore audio errors
  }
}

function hasHostAbortFor(container) {
  return Boolean(container?.closest?.('.modal-card')?.querySelector?.('.minigame-abort-bar'));
}

function getPlayerMeta(player) {
  const id = player?.id || player?.playerId || 'prollo';
  const isMausi = id === 'mausi';
  return {
    isMausi,
    label: player?.name || (isMausi ? 'Mausi' : 'Tobi'),
    color: player?.color || (isMausi ? '#ec4899' : '#facc15'),
    partnerLabel: isMausi ? 'Tobi / KI' : 'Mausi / KI',
    partnerColor: isMausi ? '#38bdf8' : '#ec4899',
  };
}

function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function pointInRect(px, py, r) {
  return Boolean(r) && px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

function pointInPoly(px, py, poly) {
  if (!Array.isArray(poly) || poly.length < 3) return false;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function getCanvasPointer(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return { x: CW / 2, y: CH / 2 };
  return {
    x: clamp(((clientX - rect.left) / rect.width) * CW, 0, CW),
    y: clamp(((clientY - rect.top) / rect.height) * CH, 0, CH),
  };
}

function seededRandom(seed) {
  let s = (Math.abs(Math.floor(seed)) + 1) % 2147483647;
  if (s <= 0) s = 1337;
  return () => {
    s = (s * 48271) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function wrapLines(ctx, text, maxWidth) {
  const words = String(text || '').split(/\s+/);
  const lines = [];
  let current = '';
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = w;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

// ---------------------------------------------------------------------------
// GAME 1 DATA: Hörsaal-Tresorcode (15 TUM Scenarios across Modes A, B, C)
// ---------------------------------------------------------------------------

export const CODE_TOKENS = [
  { id: 0, short: 'Rot', labName: 'Rubin', color: '#ef4444', light: '#fecaca', warm: true },
  { id: 1, short: 'Gelb', labName: 'Blitz', color: '#facc15', light: '#fef08a', warm: true },
  { id: 2, short: 'Orange', labName: 'Plasma', color: '#f97316', light: '#fed7aa', warm: true },
  { id: 3, short: 'Cyan', labName: 'Kristall', color: '#22d3ee', light: '#cffafe', warm: false },
  { id: 4, short: 'Grün', labName: 'Helix', color: '#22c55e', light: '#bbf7d0', warm: false },
  { id: 5, short: 'Violett', labName: 'Prisma', color: '#a855f7', light: '#e9d5ff', warm: false },
];

export const CODEBREAKER_SCENARIOS = [
  // Mode A: Classic 4-slot unique code out of 6 choices (7 attempts)
  { id: 'n1190_klausur', mode: 'A', slots: 4, maxAttempts: 7, allowDuplicates: false, title: 'Hörsaal N1190 · Klausuren-Tresor', badge: 'MODUS A · 4 SLOTS · KEINE DUPLIKATE' },
  { id: 'garching_kaffee', mode: 'A', slots: 4, maxAttempts: 7, allowDuplicates: false, title: 'Fachschaft Garching · Siebträger-Safe', badge: 'MODUS A · 4 SLOTS · KEINE DUPLIKATE' },
  { id: 'physik_vitrine', mode: 'A', slots: 4, maxAttempts: 7, allowDuplicates: false, title: 'Physik-Sammlung · Foucault-Vitrine', badge: 'MODUS A · 4 SLOTS · KEINE DUPLIKATE' },
  { id: 'mensa_rezept', mode: 'A', slots: 4, maxAttempts: 7, allowDuplicates: false, title: 'StuWerk Mensa · Kaiserschmarrn-Safe', badge: 'MODUS A · 4 SLOTS · KEINE DUPLIKATE' },
  { id: 'mi_bibliothek', mode: 'A', slots: 4, maxAttempts: 7, allowDuplicates: false, title: 'MI-Bibliothek · Sonderbestand-Tresor', badge: 'MODUS A · 4 SLOTS · KEINE DUPLIKATE' },

  // Mode B: 4-slot TUM Lab Symbol Code where duplicates ARE allowed + 1-slot reveal hint (-15% bonus) (7 attempts)
  { id: 'frm2_schleuse', mode: 'B', slots: 4, maxAttempts: 7, allowDuplicates: true, title: 'FRM-II Reaktor · Schleusen-Symbolcode', badge: 'MODUS B · LABOR-CODE · DUPLIKATE MÖGLICH!' },
  { id: 'biochem_synthese', mode: 'B', slots: 4, maxAttempts: 7, allowDuplicates: true, title: 'Biochemie-Labor · Peptid-Synthesecode', badge: 'MODUS B · LABOR-CODE · DUPLIKATE MÖGLICH!' },
  { id: 'mirmi_robotik', mode: 'B', slots: 4, maxAttempts: 7, allowDuplicates: true, title: 'MIRMI Robotik · Servo-Kalibrierung', badge: 'MODUS B · LABOR-CODE · DUPLIKATE MÖGLICH!' },
  { id: 'kryo_supraleiter', mode: 'B', slots: 4, maxAttempts: 7, allowDuplicates: true, title: 'Walther-Meißner · Kryostat-Sequenz', badge: 'MODUS B · LABOR-CODE · DUPLIKATE MÖGLICH!' },
  { id: 'mpq_quanten', mode: 'B', slots: 4, maxAttempts: 7, allowDuplicates: true, title: 'Quantenoptik · Photonen-Matrixcode', badge: 'MODUS B · LABOR-CODE · DUPLIKATE MÖGLICH!' },

  // Mode C: 5-slot Dekanats-Meistertresor out of 6 colors (8 attempts) + upfront deduction clue
  { id: 'dekanat_meister', mode: 'C', slots: 5, maxAttempts: 8, allowDuplicates: false, title: 'Stammgelände · Dekanats-Meistertresor', badge: 'MODUS C · 5 SLOTS · 8 ZÜGE + START-HINWEIS' },
  { id: 'exzellenz_safe', mode: 'C', slots: 5, maxAttempts: 8, allowDuplicates: false, title: 'Exzellenz-Stiftung · Goldkassette', badge: 'MODUS C · 5 SLOTS · 8 ZÜGE + START-HINWEIS' },
  { id: 'thiersch_archiv', mode: 'C', slots: 5, maxAttempts: 8, allowDuplicates: true, title: 'Thiersch-Turm · Ehrendoktor-Archiv', badge: 'MODUS C · 5 SLOTS · DUPLIKATE + START-HINWEIS' },
  { id: 'rektorat_siegel', mode: 'C', slots: 5, maxAttempts: 8, allowDuplicates: false, title: 'Arcisstraße · Rektorats-Siegelkammer', badge: 'MODUS C · 5 SLOTS · 8 ZÜGE + START-HINWEIS' },
  { id: 'senatssaal_safe', mode: 'C', slots: 5, maxAttempts: 8, allowDuplicates: true, title: 'Senatssaal · Geheimprotokoll-Tresor', badge: 'MODUS C · 5 SLOTS · DUPLIKATE + START-HINWEIS' },
];

function buildCodebreakerClue(secret, scenario, rng) {
  if (scenario.mode === 'A') {
    return 'Regel: 4 verschiedene Elemente aus 6 Farben — kein Symbol kommt doppelt vor.';
  }
  if (scenario.mode === 'B') {
    return 'Labor-Regel: Duplikate SIND erlaubt (ein Symbol kann 2× im 4er-Code stecken)!';
  }
  // Mode C: Upfront verified deduction clue!
  const warmCount = secret.filter((s) => CODE_TOKENS[s].warm).length;
  const firstLastDiff = secret[0] !== secret[secret.length - 1];
  const absentColors = CODE_TOKENS.filter((t) => !secret.includes(t.id));
  const clues = [
    `Hinweis: Der Code enthält genau ${warmCount} warme ${warmCount === 1 ? 'Farbe' : 'Farben'} (Rot/Gelb/Orange).`,
    firstLastDiff
      ? `Hinweis: An Position 1 und Position ${secret.length} liegen unterschiedliche Farben (${CODE_TOKENS[secret[0]].warm ? 'Pos. 1 ist warm' : 'Pos. 1 ist kühl'}).`
      : `Hinweis: An Position 1 und Position ${secret.length} liegt exakt dieselbe Farbe!`,
  ];
  if (absentColors.length > 0) {
    const pickAbsent = absentColors[Math.floor(rng() * absentColors.length)];
    clues.push(
      `Hinweis: ${pickAbsent.short} kommt nicht vor & der Code hat genau ${warmCount} warme ${warmCount === 1 ? 'Farbe' : 'Farben'} (Rot/Gelb/Orange).`
    );
  }
  return clues[Math.floor(rng() * clues.length)];
}

export function evaluateCodeGuess(secret, guess) {
  const n = secret.length;
  let exact = 0;
  let misplaced = 0;
  const sUsed = new Array(n).fill(false);
  const gUsed = new Array(n).fill(false);
  for (let i = 0; i < n; i++) {
    if (guess[i] === secret[i]) {
      exact++;
      sUsed[i] = true;
      gUsed[i] = true;
    }
  }
  for (let i = 0; i < n; i++) {
    if (gUsed[i]) continue;
    for (let j = 0; j < n; j++) {
      if (sUsed[j]) continue;
      if (guess[i] === secret[j]) {
        misplaced++;
        sUsed[j] = true;
        break;
      }
    }
  }
  return { exact, misplaced };
}

// ---------------------------------------------------------------------------
// GAME 2 DATA: Spiegel-Optikbank (12 Handcrafted, Programmatically Verified Levels)
// ---------------------------------------------------------------------------

export const OPTICS_COLS = 7;
export const OPTICS_ROWS = 5;

const BEAM_COLOR_HEX = {
  cyan: '#22d3ee',
  red: '#fb7185',
  green: '#4ade80',
  violet: '#c084fc',
};

const BEAM_COLOR_LABELS = {
  cyan: 'Cyan',
  red: 'Rot',
  green: 'Grün',
  violet: 'Violett',
};

export const LASER_PUZZLES = [
  {
    id: 'lvl01_slalom',
    name: '01 · N1190: Klassischer Slalom',
    emitterRow: 1,
    sensors: [{ side: 'right', col: 6, row: 3 }],
    crystals: [{ c: 1, r: 2 }, { c: 4, r: 1 }],
    blocks: [{ c: 2, r: 1 }, { c: 4, r: 3 }, { c: 0, r: 3 }],
    filters: [],
    portals: [],
    mirrors: [
      { c: 1, r: 1, init: '/', sol: '\\' },
      { c: 1, r: 3, init: '/', sol: '\\' },
      { c: 3, r: 3, init: '\\', sol: '/' },
      { c: 3, r: 1, init: '\\', sol: '/' },
      { c: 5, r: 1, init: '/', sol: '\\' },
      { c: 5, r: 3, init: '/', sol: '\\' },
    ],
  },
  {
    id: 'lvl02_periskop',
    name: '02 · Garching: Doppel-Periskop',
    emitterRow: 3,
    sensors: [{ side: 'bottom', col: 3, row: 4 }],
    crystals: [{ c: 2, r: 2 }, { c: 4, r: 2 }],
    blocks: [{ c: 4, r: 3 }, { c: 1, r: 1 }, { c: 6, r: 2 }],
    filters: [],
    portals: [],
    mirrors: [
      { c: 2, r: 3, init: '\\', sol: '/' },
      { c: 2, r: 0, init: '\\', sol: '/' },
      { c: 5, r: 0, init: '/', sol: '\\' },
      { c: 5, r: 2, init: '\\', sol: '/' },
      { c: 3, r: 2, init: '\\', sol: '/' },
    ],
  },
  {
    id: 'lvl03_splitter_intro',
    name: '03 · Optiklabor: Strahlteiler-Prisma (┬)',
    emitterRow: 2,
    sensors: [
      { side: 'right', col: 6, row: 1 },
      { side: 'right', col: 6, row: 4 },
    ],
    crystals: [{ c: 1, r: 2 }, { c: 4, r: 0 }],
    blocks: [{ c: 3, r: 1 }, { c: 6, r: 2 }, { c: 1, r: 4 }],
    filters: [],
    portals: [],
    mirrors: [
      { c: 2, r: 2, init: '\\', sol: '/', splitter: true },
      { c: 4, r: 2, init: '/', sol: '\\' },
      { c: 4, r: 4, init: '/', sol: '\\' },
      { c: 2, r: 0, init: '\\', sol: '/' },
      { c: 5, r: 0, init: '/', sol: '\\' },
      { c: 5, r: 1, init: '/', sol: '\\' },
    ],
  },
  {
    id: 'lvl04_portal_warp',
    name: '04 · Quanten-Tunnel: Phasen-Portal A↔A',
    emitterRow: 0,
    sensors: [{ side: 'top', col: 6, row: 0 }],
    crystals: [{ c: 1, r: 0 }, { c: 4, r: 2 }],
    blocks: [
      { c: 3, r: 0 },
      { c: 3, r: 1 },
      { c: 3, r: 2 },
      { c: 3, r: 3 },
      { c: 3, r: 4 },
    ],
    filters: [],
    portals: [{ label: 'A', a: { c: 1, r: 2 }, b: { c: 5, r: 1 } }],
    mirrors: [
      { c: 2, r: 0, init: '/', sol: '\\' },
      { c: 2, r: 2, init: '\\', sol: '/' },
      { c: 4, r: 1, init: '\\', sol: '/' },
      { c: 4, r: 3, init: '/', sol: '\\' },
      { c: 6, r: 3, init: '\\', sol: '/' },
    ],
  },
  {
    id: 'lvl05_color_filter',
    name: '05 · Spektrometer: Rot- & Grün-Filter',
    emitterRow: 2,
    sensors: [
      { side: 'right', col: 6, row: 0, color: 'red' },
      { side: 'right', col: 6, row: 3, color: 'green' },
    ],
    crystals: [{ c: 3, r: 2 }, { c: 3, r: 4 }],
    blocks: [{ c: 5, r: 2 }, { c: 2, r: 0 }, { c: 6, r: 4 }],
    filters: [
      { c: 2, r: 2, color: 'red' },
      { c: 1, r: 3, color: 'green' },
    ],
    portals: [],
    mirrors: [
      { c: 1, r: 2, init: '/', sol: '\\', splitter: true },
      { c: 4, r: 2, init: '\\', sol: '/' },
      { c: 4, r: 0, init: '\\', sol: '/' },
      { c: 1, r: 4, init: '/', sol: '\\' },
      { c: 5, r: 4, init: '\\', sol: '/' },
      { c: 5, r: 3, init: '\\', sol: '/' },
    ],
  },
  {
    id: 'lvl06_spiral_core',
    name: '06 · FRM-II: Spiral-Resonator',
    emitterRow: 0,
    sensors: [{ side: 'bottom', col: 3, row: 4 }],
    crystals: [{ c: 6, r: 2 }, { c: 2, r: 4 }],
    blocks: [{ c: 2, r: 2 }, { c: 5, r: 2 }],
    filters: [],
    portals: [],
    mirrors: [
      { c: 6, r: 0, init: '/', sol: '\\' },
      { c: 6, r: 4, init: '\\', sol: '/' },
      { c: 1, r: 4, init: '/', sol: '\\' },
      { c: 1, r: 1, init: '\\', sol: '/' },
      { c: 4, r: 1, init: '/', sol: '\\' },
      { c: 4, r: 3, init: '\\', sol: '/' },
      { c: 3, r: 3, init: '\\', sol: '/' },
    ],
  },
  {
    id: 'lvl07_t_fork',
    name: '07 · Max-Planck-Bank: T-Verzweigung',
    emitterRow: 2,
    sensors: [
      { side: 'top', col: 4, row: 0 },
      { side: 'right', col: 6, row: 4 },
    ],
    crystals: [{ c: 3, r: 0 }, { c: 5, r: 3 }],
    blocks: [{ c: 3, r: 2 }, { c: 1, r: 0 }, { c: 4, r: 3 }],
    filters: [],
    portals: [],
    mirrors: [
      { c: 2, r: 2, init: '\\', sol: '/' },
      { c: 2, r: 1, init: '\\', sol: '/', splitter: true },
      { c: 2, r: 0, init: '\\', sol: '/' },
      { c: 4, r: 0, init: '\\', sol: '/' },
      { c: 5, r: 1, init: '/', sol: '\\' },
      { c: 5, r: 4, init: '/', sol: '\\' },
    ],
  },
  {
    id: 'lvl08_portal_splitter',
    name: '08 · Kybernetik: Warp-Interferometer',
    emitterRow: 1,
    sensors: [
      { side: 'right', col: 6, row: 1 },
      { side: 'bottom', col: 4, row: 4 },
    ],
    crystals: [{ c: 5, r: 0 }, { c: 2, r: 3 }],
    blocks: [{ c: 4, r: 1 }, { c: 2, r: 2 }, { c: 5, r: 3 }],
    filters: [],
    portals: [{ label: 'A', a: { c: 3, r: 1 }, b: { c: 4, r: 0 } }],
    mirrors: [
      { c: 1, r: 1, init: '/', sol: '\\', splitter: true },
      { c: 6, r: 0, init: '/', sol: '\\' },
      { c: 6, r: 1, init: '/', sol: '\\' },
      { c: 1, r: 3, init: '/', sol: '\\' },
      { c: 4, r: 3, init: '/', sol: '\\' },
    ],
  },
  {
    id: 'lvl09_violet_prism',
    name: '09 · Walther-Meißner: Violett-Warp',
    emitterRow: 4,
    sensors: [{ side: 'right', col: 6, row: 1, color: 'violet' }],
    crystals: [{ c: 1, r: 2 }, { c: 5, r: 2 }],
    blocks: [{ c: 3, r: 1 }, { c: 3, r: 2 }, { c: 3, r: 3 }, { c: 2, r: 4 }],
    filters: [{ c: 1, r: 3, color: 'violet' }],
    portals: [{ label: 'A', a: { c: 2, r: 1 }, b: { c: 4, r: 3 } }],
    mirrors: [
      { c: 1, r: 4, init: '\\', sol: '/' },
      { c: 1, r: 1, init: '\\', sol: '/' },
      { c: 5, r: 3, init: '\\', sol: '/' },
      { c: 5, r: 1, init: '\\', sol: '/' },
    ],
  },
  {
    id: 'lvl10_backscatter',
    name: '10 · Audimax-Optik: 180°-Rückstreuung',
    emitterRow: 2,
    sensors: [{ side: 'left', col: 0, row: 4 }],
    crystals: [{ c: 2, r: 2 }, { c: 4, r: 3 }],
    blocks: [{ c: 5, r: 2 }, { c: 3, r: 1 }, { c: 2, r: 4 }],
    filters: [],
    portals: [],
    mirrors: [
      { c: 4, r: 2, init: '\\', sol: '/' },
      { c: 4, r: 0, init: '\\', sol: '/' },
      { c: 6, r: 0, init: '/', sol: '\\' },
      { c: 6, r: 3, init: '\\', sol: '/' },
      { c: 1, r: 3, init: '\\', sol: '/' },
      { c: 1, r: 4, init: '\\', sol: '/' },
    ],
  },
  {
    id: 'lvl11_dual_spectrum',
    name: '11 · Exzellenz-Cluster: Dual-Spektrum',
    emitterRow: 1,
    sensors: [
      { side: 'right', col: 6, row: 3, color: 'red' },
      { side: 'bottom', col: 6, row: 4, color: 'green' },
    ],
    crystals: [{ c: 3, r: 1 }, { c: 4, r: 4 }],
    blocks: [{ c: 2, r: 3 }, { c: 4, r: 2 }, { c: 6, r: 1 }],
    filters: [
      { c: 1, r: 1, color: 'green' },
      { c: 4, r: 1, color: 'red' },
    ],
    portals: [{ label: 'A', a: { c: 3, r: 2 }, b: { c: 3, r: 4 } }],
    mirrors: [
      { c: 2, r: 1, init: '/', sol: '\\', splitter: true },
      { c: 5, r: 1, init: '/', sol: '\\' },
      { c: 5, r: 3, init: '/', sol: '\\' },
      { c: 2, r: 2, init: '/', sol: '\\' },
      { c: 6, r: 4, init: '/', sol: '\\' },
    ],
  },
  {
    id: 'lvl12_master_exam',
    name: '12 · Prof. Strengs Meisterprüfung',
    emitterRow: 3,
    sensors: [
      { side: 'right', col: 6, row: 1, color: 'violet' },
      { side: 'bottom', col: 6, row: 4, color: 'cyan' },
    ],
    crystals: [{ c: 2, r: 0 }, { c: 3, r: 4 }],
    blocks: [{ c: 3, r: 2 }, { c: 5, r: 2 }, { c: 0, r: 1 }],
    filters: [{ c: 3, r: 0, color: 'violet' }],
    portals: [{ label: 'A', a: { c: 2, r: 1 }, b: { c: 2, r: 4 } }],
    mirrors: [
      { c: 1, r: 3, init: '\\', sol: '/' },
      { c: 1, r: 1, init: '\\', sol: '/', splitter: true },
      { c: 1, r: 0, init: '\\', sol: '/' },
      { c: 4, r: 0, init: '/', sol: '\\' },
      { c: 4, r: 1, init: '/', sol: '\\' },
      { c: 4, r: 4, init: '\\', sol: '/' },
      { c: 4, r: 3, init: '\\', sol: '/' },
      { c: 6, r: 3, init: '/', sol: '\\' },
    ],
  },
];

function reflectDir(dx, dy, mirrorType) {
  if (mirrorType === '/') {
    return { dx: -dy, dy: -dx };
  }
  return { dx: dy, dy: dx };
}

export function traceOpticsBeam(puzzle, mirrorAngles) {
  const blockSet = new Set((puzzle.blocks || []).map((b) => `${b.c},${b.r}`));
  const crystalMap = new Map((puzzle.crystals || []).map((cr, idx) => [`${cr.c},${cr.r}`, idx]));
  const filterMap = new Map((puzzle.filters || []).map((f) => [`${f.c},${f.r}`, f.color]));
  const mirrorMap = new Map(
    (puzzle.mirrors || []).map((m, idx) => [
      `${m.c},${m.r}`,
      { angle: mirrorAngles[idx], splitter: Boolean(m.splitter), idx },
    ])
  );
  const portalMap = new Map();
  (puzzle.portals || []).forEach((p) => {
    portalMap.set(`${p.a.c},${p.a.r}`, { target: p.b, label: p.label });
    portalMap.set(`${p.b.c},${p.b.r}`, { target: p.a, label: p.label });
  });

  const sensors = puzzle.sensors || (puzzle.sensor ? [puzzle.sensor] : []);
  const hitSensors = new Set();
  const hitCrystals = new Set();
  const segments = []; // Array<{ points: Array<{x,y}>, color: string }>
  const globalVisited = new Set();

  const queue = [
    {
      c: 0,
      r: puzzle.emitterRow,
      dx: 1,
      dy: 0,
      color: 'cyan',
      startPt: { x: -0.06, y: puzzle.emitterRow + 0.5 },
    },
  ];

  let safety = 0;
  while (queue.length > 0 && safety++ < 48) {
    const ray = queue.shift();
    let { c, r, dx, dy, color } = ray;
    let pts = [ray.startPt];

    for (let step = 0; step < 64; step++) {
      if (c < 0 || c >= OPTICS_COLS || r < 0 || r >= OPTICS_ROWS) {
        let matchedExitPt = null;
        sensors.forEach((sn, sIdx) => {
          const colorOk = !sn.color || sn.color === color;
          if (sn.side === 'right' && c === OPTICS_COLS && r === sn.row && dx === 1 && dy === 0) {
            matchedExitPt = { x: OPTICS_COLS + 0.08, y: r + 0.5 };
            if (colorOk) hitSensors.add(sIdx);
          } else if (sn.side === 'left' && c === -1 && r === sn.row && dx === -1 && dy === 0) {
            matchedExitPt = { x: -0.08, y: r + 0.5 };
            if (colorOk) hitSensors.add(sIdx);
          } else if (sn.side === 'bottom' && r === OPTICS_ROWS && c === sn.col && dx === 0 && dy === 1) {
            matchedExitPt = { x: c + 0.5, y: OPTICS_ROWS + 0.08 };
            if (colorOk) hitSensors.add(sIdx);
          } else if (sn.side === 'top' && r === -1 && c === sn.col && dx === 0 && dy === -1) {
            matchedExitPt = { x: c + 0.5, y: -0.08 };
            if (colorOk) hitSensors.add(sIdx);
          }
        });
        if (matchedExitPt) {
          pts.push(matchedExitPt);
        } else {
          pts.push({
            x: clamp(c + 0.5 - dx * 0.5, 0, OPTICS_COLS),
            y: clamp(r + 0.5 - dy * 0.5, 0, OPTICS_ROWS),
          });
        }
        break;
      }

      const key = `${c},${r}`;
      if (blockSet.has(key)) {
        pts.push({ x: c + 0.5 - dx * 0.42, y: r + 0.5 - dy * 0.42 });
        break;
      }

      const stateKey = `${c},${r},${dx},${dy},${color}`;
      if (globalVisited.has(stateKey)) {
        pts.push({ x: c + 0.5, y: r + 0.5 });
        break;
      }
      globalVisited.add(stateKey);

      const centerPt = { x: c + 0.5, y: r + 0.5 };
      pts.push(centerPt);

      if (crystalMap.has(key)) {
        hitCrystals.add(crystalMap.get(key));
      }

      if (filterMap.has(key)) {
        const nextColor = filterMap.get(key);
        if (nextColor !== color) {
          segments.push({ points: pts, color });
          color = nextColor;
          pts = [centerPt];
        }
      }

      if (portalMap.has(key)) {
        const warp = portalMap.get(key);
        segments.push({ points: pts, color });
        c = warp.target.c + dx;
        r = warp.target.r + dy;
        pts = [{ x: warp.target.c + 0.5, y: warp.target.r + 0.5 }];
        continue;
      }

      if (mirrorMap.has(key)) {
        const m = mirrorMap.get(key);
        const refl = reflectDir(dx, dy, m.angle);
        if (m.splitter) {
          // Spawn reflected branch while current ray continues straight!
          queue.push({
            c: c + refl.dx,
            r: r + refl.dy,
            dx: refl.dx,
            dy: refl.dy,
            color,
            startPt: centerPt,
          });
        } else {
          dx = refl.dx;
          dy = refl.dy;
        }
      }

      c += dx;
      r += dy;
    }

    if (pts.length >= 2) {
      segments.push({ points: pts, color });
    }
  }

  const totalSensors = sensors.length;
  const totalCrystals = (puzzle.crystals || []).length;
  return {
    segments,
    hitCrystals,
    hitSensors,
    totalSensors,
    totalCrystals,
    solved: hitSensors.size === totalSensors && hitCrystals.size === totalCrystals,
  };
}

export function verifyAllOpticsLevels() {
  const report = [];
  for (const lvl of LASER_PUZZLES) {
    const occupied = new Set();
    let cellConflict = null;
    const mark = (c, r, tag) => {
      const k = `${c},${r}`;
      if (c < 0 || c >= OPTICS_COLS || r < 0 || r >= OPTICS_ROWS) cellConflict = `OOB ${tag} at ${k}`;
      if (occupied.has(k)) cellConflict = `Overlap ${tag} at ${k}`;
      occupied.add(k);
    };
    (lvl.blocks || []).forEach((b) => mark(b.c, b.r, 'block'));
    (lvl.crystals || []).forEach((c) => mark(c.c, c.r, 'crystal'));
    (lvl.filters || []).forEach((f) => mark(f.c, f.r, 'filter'));
    (lvl.mirrors || []).forEach((m) => mark(m.c, m.r, 'mirror'));
    (lvl.portals || []).forEach((p) => {
      mark(p.a.c, p.a.r, 'portalA');
      mark(p.b.c, p.b.r, 'portalB');
    });

    const initRes = traceOpticsBeam(lvl, lvl.mirrors.map((m) => m.init));
    const solRes = traceOpticsBeam(lvl, lvl.mirrors.map((m) => m.sol));
    const ok = !cellConflict && !initRes.solved && solRes.solved;
    report.push({
      id: lvl.id,
      ok,
      cellConflict,
      initSolved: initRes.solved,
      solSolved: solRes.solved,
      sensorsHit: `${solRes.hitSensors.size}/${solRes.totalSensors}`,
      crystalsHit: `${solRes.hitCrystals.size}/${solRes.totalCrystals}`,
    });
  }
  return {
    allValid: report.every((r) => r.ok),
    count: report.length,
    report,
  };
}

// ---------------------------------------------------------------------------
// GAME 3 DATA: Wer lügt im Audimax? (20 Truth-Table-Verified TUM Cases)
// ---------------------------------------------------------------------------

export const AUDIMAX_RULES = {
  ONE_TRUTH: {
    id: 'ONE_TRUTH',
    banner: '📜 Grundregel: Genau EINE Person sagt die Wahrheit — alle anderen lügen!',
    check: (truths) => truths.filter(Boolean).length === 1,
  },
  TWO_TRUTHS: {
    id: 'TWO_TRUTHS',
    banner: '📜 Grundregel: Genau ZWEI Personen sagen die Wahrheit!',
    check: (truths) => truths.filter(Boolean).length === 2,
  },
  ONLY_CULPRIT_LIES: {
    id: 'ONLY_CULPRIT_LIES',
    banner: '📜 Grundregel: Alle Unschuldigen sagen die Wahrheit — nur die schuldige Person lügt!',
    check: (truths, culpritIdx) => truths.every((t, idx) => t === (idx !== culpritIdx)),
  },
  THREE_TRUTHS: {
    id: 'THREE_TRUTHS',
    banner: '📜 Grundregel: Genau DREI Personen sagen die Wahrheit — nur eine Person lügt!',
    check: (truths) => truths.filter(Boolean).length === 3,
  },
};

export const TUM_CHARACTER_CAST = {
  max: { name: 'Max', role: 'Fachschaft', bg: '#38bdf8', hair: '#78350f', shirt: '#0284c7', glasses: false, prop: 'hoodie' },
  lisa: { name: 'Lisa', role: 'Tutorin', bg: '#f472b6', hair: '#facc15', shirt: '#be185d', glasses: true, prop: 'clipboard' },
  kevin: { name: 'Kevin', role: 'Erstsemester', bg: '#facc15', hair: '#ea580c', shirt: '#16a34a', glasses: false, prop: 'cap' },
  brezn: { name: 'Dr. Brezn', role: 'Assistent', bg: '#fb923c', hair: '#94a3b8', shirt: '#f8fafc', glasses: true, prop: 'brezn' },
  sina: { name: 'Sina', role: 'Laborleiterin', bg: '#34d399', hair: '#1e293b', shirt: '#e2e8f0', glasses: true, prop: 'labcoat' },
  basti: { name: 'Basti', role: 'HiWi', bg: '#a78bfa', hair: '#451a03', shirt: '#6d28d9', glasses: false, prop: 'headphones' },
  mia: { name: 'Mia', role: 'Architektur', bg: '#2dd4bf', hair: '#be123c', shirt: '#0f766e', glasses: false, prop: 'beret' },
  lukas: { name: 'Lukas', role: 'Robotik-AG', bg: '#60a5fa', hair: '#0f172a', shirt: '#1d4ed8', glasses: true, prop: 'hoodie' },
};

export const AUDIMAX_CASES = [
  // 1 (3 suspects, ONE_TRUTH -> culprit 1: Lisa)
  {
    id: 'case01_goldbrezn',
    title: 'Die verschwundene Gold-Brezn aus dem StuCafé',
    ruleId: 'ONE_TRUTH',
    hint: 'Vergleiche Max und Kevin: Wenn Max selbst schuldig wäre, hätte Kevin recht UND Lisa auch — das wären 2 Wahrheiten!',
    suspects: [
      { charId: 'max', quote: '„Ich habe die Gold-Brezn nicht angerührt!“', evalTruth: (c) => c !== 0 },
      { charId: 'lisa', quote: '„Ich war es definitiv auch nicht!“', evalTruth: (c) => c !== 1 },
      { charId: 'kevin', quote: '„Max hat sich die Gold-Brezn geschnappt!“', evalTruth: (c) => c === 0 },
    ],
  },
  // 2 (3 suspects, ONE_TRUTH -> culprit 2: Kevin)
  {
    id: 'case02_beamer',
    title: 'Der vertauschte Beamer-Stecker vor der Mathe-Klausur',
    ruleId: 'ONE_TRUTH',
    hint: 'Dr. Brezn und Kevin behaupten beide, Kevin sei unschuldig. Da nur EINE Aussage wahr sein darf, müssen beide lügen!',
    suspects: [
      { charId: 'lisa', quote: '„Ich habe das Beamer-Kabel garantiert nicht umgesteckt!“', evalTruth: (c) => c !== 0 },
      { charId: 'brezn', quote: '„Kevin ist völlig unschuldig!“', evalTruth: (c) => c !== 2 },
      { charId: 'kevin', quote: '„Genau, ich war es wirklich nicht!“', evalTruth: (c) => c !== 2 },
    ],
  },
  // 3 (3 suspects, ONE_TRUTH -> culprit 0: Basti)
  {
    id: 'case03_weissbier',
    title: 'Das heimliche Weißbier im Stickstoff-Kryotank',
    ruleId: 'ONE_TRUTH',
    hint: 'Basti und Sina widersprechen sich direkt über Mia — also sagt genau einer der beiden die Wahrheit. Folglich muss Mias Aussage gelogen sein!',
    suspects: [
      { charId: 'basti', quote: '„Mia hat ihr Weißbier im Kryotank gekühlt!“', evalTruth: (c) => c === 2 },
      { charId: 'sina', quote: '„Unsinn, Mia war das auf keinen Fall!“', evalTruth: (c) => c !== 2 },
      { charId: 'mia', quote: '„Entweder Sina oder ich haben den Tank geöffnet!“', evalTruth: (c) => c === 1 || c === 2 },
    ],
  },
  // 4 (3 suspects, TWO_TRUTHS -> culprit 0: Max)
  {
    id: 'case04_technojingle',
    title: 'Techno-Jingle auf dem Audimax-Saalmikrofon',
    ruleId: 'TWO_TRUTHS',
    hint: 'Wäre Lukas schuldig, würde Basti lügen und Max Recht haben (nur 1 oder 3 Wahrheiten? Prüfe Max!).',
    suspects: [
      { charId: 'max', quote: '„Ich habe das Mischpult nicht angefasst!“', evalTruth: (c) => c !== 0 },
      { charId: 'lukas', quote: '„Max oder Basti haben den Techno-Beat eingespielt!“', evalTruth: (c) => c === 0 || c === 2 },
      { charId: 'basti', quote: '„Lukas war es jedenfalls nicht!“', evalTruth: (c) => c !== 1 },
    ],
  },
  // 5 (3 suspects, TWO_TRUTHS -> culprit 1: Dr. Brezn)
  {
    id: 'case05_kaffeemaschine',
    title: 'Die entführte Siebträgermaschine der Fachschaft',
    ruleId: 'TWO_TRUTHS',
    hint: 'Lisa und Mia stützen sich gegenseitig: Beide Aussagen werden gleichzeitig wahr, wenn Dr. Brezn der Täter ist!',
    suspects: [
      { charId: 'lisa', quote: '„Dr. Brezn hat die Maschine in sein Büro gerollt!“', evalTruth: (c) => c === 1 },
      { charId: 'brezn', quote: '„Lisa war es selbst!“', evalTruth: (c) => c === 0 },
      { charId: 'mia', quote: '„Lisa sagt hier die volle Wahrheit!“', evalTruth: (c) => c === 1 },
    ],
  },
  // 6 (3 suspects, TWO_TRUTHS -> culprit 2: Sina)
  {
    id: 'case06_handtuch_reihe1',
    title: 'Das reservierte Badetuch in Hörsaal-Reihe 1',
    ruleId: 'TWO_TRUTHS',
    hint: 'Wenn Kevin unschuldig wäre UND Sina unschuldig wäre, bliebe nur Max — doch dann wäre nur eine Aussage wahr!',
    suspects: [
      { charId: 'max', quote: '„Sina hat um 6 Uhr früh ihr Handtuch ausgelegt!“', evalTruth: (c) => c === 2 },
      { charId: 'kevin', quote: '„Ich schwöre, ich sitze immer ganz hinten!“', evalTruth: (c) => c !== 1 },
      { charId: 'sina', quote: '„Kevin hat das Handtuch hingelegt!“', evalTruth: (c) => c === 1 },
    ],
  },
  // 7 (3 suspects, ONLY_CULPRIT_LIES -> culprit 2: Lukas)
  {
    id: 'case07_mechanik_loesung',
    title: 'Das verschwundene Mechanik-Musterlösungsblatt',
    ruleId: 'ONLY_CULPRIT_LIES',
    hint: 'Da alle Unschuldigen die Wahrheit sagen, kann Basti nicht lügen, ohne selbst schuldig zu sein — prüfe, wem Sina widerspricht!',
    suspects: [
      { charId: 'basti', quote: '„Sina hat das Lösungsblatt definitiv nicht eingesteckt!“', evalTruth: (c) => c !== 1 },
      { charId: 'sina', quote: '„Lukas hat das Blatt vor der Übung kopiert!“', evalTruth: (c) => c === 2 },
      { charId: 'lukas', quote: '„Sina erzählt ein Märchen!“', evalTruth: (c) => c !== 2 },
    ],
  },
  // 8 (3 suspects, ONLY_CULPRIT_LIES -> culprit 0: Kevin)
  {
    id: 'case08_kolloquium_pizza',
    title: 'Die Familienpizza-Lieferung mitten ins Kolloquium',
    ruleId: 'ONLY_CULPRIT_LIES',
    hint: 'Alle Unschuldigen sagen die Wahrheit: Wenn Kevin unschuldig wäre, müsste Dr. Brezn der Besteller sein — aber dann würde Mia als Unschuldige lügen!',
    suspects: [
      { charId: 'kevin', quote: '„Dr. Brezn hat die Quattro-Formaggi bestellt!“', evalTruth: (c) => c === 1 },
      { charId: 'brezn', quote: '„Kevin hat per App in den Hörsaal bestellt!“', evalTruth: (c) => c === 0 },
      { charId: 'mia', quote: '„Dr. Brezn hat garantiert nichts bestellt!“', evalTruth: (c) => c !== 1 },
    ],
  },
  // 9 (3 suspects, ONLY_CULPRIT_LIES -> culprit 1: Mia)
  {
    id: 'case09_mensaplan',
    title: 'Der gehackte Mensa-Plan („5× Kaiserschmarrn“)',
    ruleId: 'ONLY_CULPRIT_LIES',
    hint: 'Nur die schuldige Person lügt! Schau auf Max und Lisa: Beide belasten dieselbe Person.',
    suspects: [
      { charId: 'max', quote: '„Mia hat das Mensa-Display umprogrammiert!“', evalTruth: (c) => c === 1 },
      { charId: 'mia', quote: '„Lisa war am Terminal eingeloggt!“', evalTruth: (c) => c === 2 },
      { charId: 'lisa', quote: '„Max war es auf keinen Fall!“', evalTruth: (c) => c !== 0 },
    ],
  },
  // 10 (3 suspects, ONE_TRUTH -> culprit 0: Dr. Brezn)
  {
    id: 'case10_spezifleck',
    title: 'Der klebrige Spezi-Fleck auf dem Dekanats-Teppich',
    ruleId: 'ONE_TRUTH',
    hint: 'Sina und Lukas machen entgegengesetzte Aussagen über Lukas. Damit ist die einzige Wahrheit bereits zwischen ihnen vergeben!',
    suspects: [
      { charId: 'brezn', quote: '„Entweder Sina oder Lukas hat das Spezi verschüttet!“', evalTruth: (c) => c === 1 || c === 2 },
      { charId: 'sina', quote: '„Lukas ist mit dem Becher gestolpert!“', evalTruth: (c) => c === 2 },
      { charId: 'lukas', quote: '„Ich war es nicht!“', evalTruth: (c) => c !== 2 },
    ],
  },
  // 11 (4 suspects, ONE_TRUTH -> culprit 3: Basti)
  {
    id: 'case11_kreide_tafel',
    title: 'Gummikreide an der großen Audimax-Schiebetafel',
    ruleId: 'ONE_TRUTH',
    hint: 'Lisa und Basti behaupten beide, Basti sei unschuldig. Würde das stimmen, gäbe es mindestens zwei wahre Aussagen!',
    suspects: [
      { charId: 'max', quote: '„Ich habe keine Gummikreide hingelegt!“', evalTruth: (c) => c !== 0 },
      { charId: 'lisa', quote: '„Basti hat mit dem Streich nichts zu tun!“', evalTruth: (c) => c !== 3 },
      { charId: 'kevin', quote: '„Max war an der Tafel!“', evalTruth: (c) => c === 0 },
      { charId: 'basti', quote: '„Lisa sagt die Wahrheit — ich war es nicht!“', evalTruth: (c) => c !== 3 },
    ],
  },
  // 12 (4 suspects, ONE_TRUTH -> culprit 1: Sina)
  {
    id: 'case12_quietscheentchen',
    title: 'Das Quietscheentchen im Teilchenbeschleuniger',
    ruleId: 'ONE_TRUTH',
    hint: 'Sina, Mia und Lukas behaupten alle drei, Sina sei unschuldig. Da nur EINE Aussage wahr sein darf, müssen alle drei lügen!',
    suspects: [
      { charId: 'brezn', quote: '„Ich war den ganzen Tag in München!“', evalTruth: (c) => c !== 0 },
      { charId: 'sina', quote: '„Ich würde niemals Entchen ins Labor schmuggeln!“', evalTruth: (c) => c !== 1 },
      { charId: 'mia', quote: '„Sina ist völlig unschuldig!“', evalTruth: (c) => c !== 1 },
      { charId: 'lukas', quote: '„Dr. Brezn war es!“', evalTruth: (c) => c === 0 },
    ],
  },
  // 13 (4 suspects, ONE_TRUTH -> culprit 2: Kevin)
  {
    id: 'case13_mate_kuehlschrank',
    title: 'Der geplünderte Mate-Kühlschrank der Informatik',
    ruleId: 'ONE_TRUTH',
    hint: 'Max und Kevin verteidigen beide Kevin — unter der 1-Wahrheits-Regel können zwei identische Entlastungen niemals wahr sein!',
    suspects: [
      { charId: 'max', quote: '„Kevin trinkt überhaupt keine Mate — er war es nicht!“', evalTruth: (c) => c !== 2 },
      { charId: 'lisa', quote: '„Basti hat den letzten Kasten geleert!“', evalTruth: (c) => c === 3 },
      { charId: 'kevin', quote: '„Genau wie Max sagt: Ich war es nicht!“', evalTruth: (c) => c !== 2 },
      { charId: 'basti', quote: '„Ich habe meine eigene Wasserflasche dabei!“', evalTruth: (c) => c !== 3 },
    ],
  },
  // 14 (4 suspects, TWO_TRUTHS -> culprit 0: Lukas)
  {
    id: 'case14_statistik_alarm',
    title: 'Der Toastbrot-Fehlalarm vor der Statistik-Abgabe',
    ruleId: 'TWO_TRUTHS',
    hint: 'Jeder direkte Einzelfingerzeig (auf Sina oder Mia) liefert höchstens 1 Wahrheit — nur wenn Sina UND Mia gleichzeitig recht haben, kommst du auf 2 Wahrheiten!',
    suspects: [
      { charId: 'lukas', quote: '„Sina hat den Toaster überhitzt!“', evalTruth: (c) => c === 1 },
      { charId: 'sina', quote: '„Lukas oder Dr. Brezn war in der Teeküche!“', evalTruth: (c) => c === 0 || c === 3 },
      { charId: 'mia', quote: '„Lukas hat den Toast verbrannt!“', evalTruth: (c) => c === 0 },
      { charId: 'brezn', quote: '„Mia hat den Feueralarm ausgelöst!“', evalTruth: (c) => c === 2 },
    ],
  },
  // 15 (4 suspects, TWO_TRUTHS -> culprit 2: Mia)
  {
    id: 'case15_maschinenbau_maskottchen',
    title: 'Das entführte Zahnrad-Maskottchen der Maschinenbauer',
    ruleId: 'TWO_TRUTHS',
    hint: 'Prüfe Bastis Oder-Aussage: Nur wenn sie zusammen mit einer zweiten Beschuldigung wahr wird, erreichst du genau ZWEI Wahrheiten!',
    suspects: [
      { charId: 'max', quote: '„Mia hat das goldene Zahnrad ausgeliehen!“', evalTruth: (c) => c === 2 },
      { charId: 'lisa', quote: '„Max steckt dahinter!“', evalTruth: (c) => c === 0 },
      { charId: 'mia', quote: '„Basti war es!“', evalTruth: (c) => c === 3 },
      { charId: 'basti', quote: '„Lisa oder Mia war abends in der Werkstatt!“', evalTruth: (c) => c === 1 || c === 2 },
    ],
  },
  // 16 (4 suspects, ONLY_CULPRIT_LIES -> culprit 3: Dr. Brezn)
  {
    id: 'case16_nobel_schilder',
    title: 'Vertauschte Namensschilder beim Gastvortrag',
    ruleId: 'ONLY_CULPRIT_LIES',
    hint: 'Alle 3 Unschuldigen müssen die Wahrheit sagen! Wenn Dr. Brezn die Wahrheit sagen würde, müsste Lisa lügen — aber was sagen Max und Sina?',
    suspects: [
      { charId: 'max', quote: '„Lisa hat die Schilder garantiert nicht vertauscht!“', evalTruth: (c) => c !== 1 },
      { charId: 'lisa', quote: '„Dr. Brezn wollte neben dem Ehrengast sitzen!“', evalTruth: (c) => c === 3 },
      { charId: 'sina', quote: '„Max war nicht am Rednerpult!“', evalTruth: (c) => c !== 0 },
      { charId: 'brezn', quote: '„Lisa hat die Schilder umgestellt!“', evalTruth: (c) => c === 1 },
    ],
  },
  // 17 (4 suspects, ONLY_CULPRIT_LIES -> culprit 1: Kevin)
  {
    id: 'case17_makerspace_schoko',
    title: 'Schoko-Brezn im 3D-Drucker des MakerSpace',
    ruleId: 'ONLY_CULPRIT_LIES',
    hint: 'Nur der Täter lügt! Da Lukas und Mia beide Basti bzw. Lukas entlasten, schau wer als Einziger gegen den Strom schwimmt.',
    suspects: [
      { charId: 'basti', quote: '„Kevin wollte testen, ob man Schokolade drucken kann!“', evalTruth: (c) => c === 1 },
      { charId: 'kevin', quote: '„Lukas hat den Drucker gestartet!“', evalTruth: (c) => c === 2 },
      { charId: 'lukas', quote: '„Mia war es definitiv nicht!“', evalTruth: (c) => c !== 3 },
      { charId: 'mia', quote: '„Basti sagt die volle Wahrheit!“', evalTruth: (c) => c === 1 },
    ],
  },
  // 18 (4 suspects, THREE_TRUTHS -> culprit 2: Lisa)
  {
    id: 'case18_parabelrutsche',
    title: 'Nacht-Rutschrekord auf der Garchinger Parabelrutsche',
    ruleId: 'THREE_TRUTHS',
    hint: 'Genau DREI Personen sagen die Wahrheit — nur eine Person lügt! Lisa und Kevin widersprechen sich direkt.',
    suspects: [
      { charId: 'max', quote: '„Ich lag um 2 Uhr nachts längst im Bett!“', evalTruth: (c) => c !== 0 },
      { charId: 'basti', quote: '„Max oder Lisa ist mit der Isomatte gerutscht!“', evalTruth: (c) => c === 0 || c === 2 },
      { charId: 'lisa', quote: '„Kevin hat den Nacht-Rekord aufgestellt!“', evalTruth: (c) => c === 3 },
      { charId: 'kevin', quote: '„Ich war es nicht!“', evalTruth: (c) => c !== 3 },
    ],
  },
  // 19 (4 suspects, THREE_TRUTHS -> culprit 0: Mia)
  {
    id: 'case19_lernzentrum_lan',
    title: 'Das abgesteckte LAN-Kabel im Lernzentrum',
    ruleId: 'THREE_TRUTHS',
    hint: 'Mia und Dr. Brezn widersprechen sich direkt — einer von beiden lügt also garantiert! Damit müssen Sina UND Lukas beide die Wahrheit sagen.',
    suspects: [
      { charId: 'mia', quote: '„Ich habe das blaue Netzwerkkabel nicht angerührt!“', evalTruth: (c) => c !== 0 },
      { charId: 'sina', quote: '„Mia oder Lukas hat das Kabel abgesteckt!“', evalTruth: (c) => c === 0 || c === 2 },
      { charId: 'lukas', quote: '„Ich arbeite nur über WLAN — ich war es nicht!“', evalTruth: (c) => c !== 2 },
      { charId: 'brezn', quote: '„Mia war am Router-Schrank!“', evalTruth: (c) => c === 0 },
    ],
  },
  // 20 (4 suspects, TWO_TRUTHS -> culprit 3: Max)
  {
    id: 'case20_konfetti_lueftung',
    title: 'Blau-weißes Konfetti aus der Audimax-Lüftung',
    ruleId: 'TWO_TRUTHS',
    hint: 'Bei Dr. Brezn, Sina oder Kevin als Täter wäre jeweils nur eine einzige Aussage wahr — prüfe, wann Sinas und Kevins Aussagen beide stimmen!',
    suspects: [
      { charId: 'brezn', quote: '„Sina hat das Konfetti in den Schacht gekippt!“', evalTruth: (c) => c === 1 },
      { charId: 'sina', quote: '„Kevin oder Max steckt hinter dem Konfetti!“', evalTruth: (c) => c === 2 || c === 3 },
      { charId: 'kevin', quote: '„Max hat die Lüftungsklappe geöffnet!“', evalTruth: (c) => c === 3 },
      { charId: 'max', quote: '„Dr. Brezn war am Lüftungsgitter!“', evalTruth: (c) => c === 0 },
    ],
  },
];

export function solveAudimaxCase(caseDef) {
  const rule = AUDIMAX_RULES[caseDef.ruleId];
  const n = caseDef.suspects.length;
  const validCulprits = [];
  const table = [];

  for (let c = 0; c < n; c++) {
    const truths = caseDef.suspects.map((s) => Boolean(s.evalTruth(c)));
    const matchesRule = Boolean(rule?.check(truths, c));
    table.push({ culpritIdx: c, truths, matchesRule });
    if (matchesRule) validCulprits.push(c);
  }

  const culpritIdx = validCulprits.length === 1 ? validCulprits[0] : -1;
  return {
    culpritIdx,
    isUnique: validCulprits.length === 1,
    validCulprits,
    table,
  };
}

export function buildAudimaxProofText(caseDef, sol) {
  const cIdx = sol.culpritIdx;
  if (cIdx < 0) return '';
  const culpritChar = TUM_CHARACTER_CAST[caseDef.suspects[cIdx].charId];
  const row = sol.table[cIdx];
  const parts = caseDef.suspects.map((s, idx) => {
    const ch = TUM_CHARACTER_CAST[s.charId];
    return `${ch.name}: ${row.truths[idx] ? 'WAHR ✓' : 'LÜGE ✗'}`;
  });
  return `Eindeutige Lösung: ${culpritChar.name} (${culpritChar.role})! Dann gilt [${parts.join(' · ')}] — erfüllt exakt die Grundregel.`;
}

export function verifyAllAudimaxCases() {
  const report = AUDIMAX_CASES.map((c) => {
    const sol = solveAudimaxCase(c);
    return {
      id: c.id,
      suspectCount: c.suspects.length,
      ruleId: c.ruleId,
      isUnique: sol.isUnique,
      culpritIdx: sol.culpritIdx,
      validCulprits: sol.validCulprits,
    };
  });
  return {
    allValid: report.every((r) => r.isUnique && r.culpritIdx >= 0),
    count: report.length,
    report,
  };
}

// ---------------------------------------------------------------------------
// GAME 4 DATA: Architektur-Schattenriss (15 Handcrafted 3×3 Voxel Structures)
// ---------------------------------------------------------------------------

export const VOXEL_STRUCTURES = [
  { id: 'olympia_turm', name: '01 · Olympiaturm', subtitle: 'Zentraler 3er-Fernsehturm auf Kreuzsockel', grid: [[0, 1, 0], [1, 3, 1], [0, 1, 0]] },
  { id: 'audimax_stufen', name: '02 · Audimax-Stufenbau', subtitle: 'Ansteigende Hörsaal-Ränge von Vorne nach Hinten', grid: [[3, 3, 3], [2, 2, 2], [1, 1, 1]] },
  { id: 'isar_bruecke', name: '03 · Isar-Brückenbogen', subtitle: 'Zwei kräftige Brückenpfeiler mit Mittelsteg', grid: [[1, 0, 1], [3, 1, 3], [1, 0, 1]] },
  { id: 'sendlinger_tor', name: '04 · Sendlinger Torbogen', subtitle: 'Flankierende Stadttürme mit offenem Torhof', grid: [[3, 1, 3], [1, 0, 1], [2, 0, 2]] },
  { id: 'sternwarte', name: '05 · Sternwarte Bogenhausen', subtitle: 'Kuppel-Turm mit abgestufter Beobachtungsterrasse', grid: [[2, 2, 0], [2, 3, 1], [0, 1, 1]] },
  { id: 'pinakothek_eck', name: '06 · Pinakothek-Eckflügel', subtitle: 'Markanter Museums-L-Flügel mit Eckturm', grid: [[3, 2, 1], [2, 0, 0], [1, 0, 0]] },
  { id: 'parabel_halle', name: '07 · Garchinger Parabelbau', subtitle: 'Geschwungene Diagonale mit zwei Hochpunkten', grid: [[3, 0, 1], [2, 1, 0], [1, 2, 3]] },
  { id: 'frauenkirche', name: '08 · Frauenkirchen-Türme', subtitle: 'Zwei hohe Westtürme vor dem Kirchenschiff', grid: [[3, 1, 3], [1, 2, 1], [0, 2, 0]] },
  { id: 'siegestor', name: '09 · Siegestor-Atrium', subtitle: 'Monumentaler Mittelbogen mit Seitenkolonnaden', grid: [[2, 3, 2], [1, 0, 1], [1, 0, 1]] },
  { id: 'mathe_pyramide', name: '10 · MI-Stufenpyramide', subtitle: 'Abgestufte Zikkurat-Ecke der Mathematik', grid: [[3, 2, 1], [2, 2, 1], [1, 1, 1]] },
  { id: 'museum_zinne', name: '11 · Deutsches-Museum-Turm', subtitle: 'Wetterturm rechts hinten über dem Ausstellungshof', grid: [[1, 0, 3], [1, 2, 2], [1, 0, 1]] },
  { id: 'maximilianeum', name: '12 · Maximilianeum-Fassade', subtitle: 'Hoher Mittelrisalit mit vorgelagerten Eckpavillons', grid: [[1, 3, 1], [1, 2, 1], [2, 0, 2]] },
  { id: 'alte_muenze', name: '13 · Alte-Münze-Arkadenhof', subtitle: 'Umlaufender Renaissance-Hof mit freier Mitte', grid: [[2, 2, 2], [2, 0, 1], [1, 1, 1]] },
  { id: 'nymphenburg', name: '14 · Nymphenburger Pavillon', subtitle: 'Barocke Mittelrotunde mit Freitreppe', grid: [[0, 2, 0], [2, 3, 2], [1, 0, 1]] },
  { id: 'bavaria_sockel', name: '15 · Bavaria & Ruhmeshalle', subtitle: 'Ehrenhalle im Rücken mit Vorplatz-Stufen', grid: [[2, 3, 2], [0, 2, 0], [1, 1, 1]] },
];

export function computeVoxelSilhouettes(grid) {
  // Draufsicht (Von Oben): 3x3 booleans (r=0..2 Hinten->Vorne, c=0..2 Links->Rechts)
  const top = [0, 1, 2].map((r) => [0, 1, 2].map((c) => (grid[r][c] > 0 ? 1 : 0)));
  // Vorderansicht (Von Vorne): max height per column c=0..2 (Links, Mitte, Rechts)
  const front = [0, 1, 2].map((c) => Math.max(grid[0][c], grid[1][c], grid[2][c]));
  // Seitenansicht (Von Rechts): looking from right (c=2 -> c=0), left-to-right columns are Vorne (r=2), Mitte (r=1), Hinten (r=0)
  const sideRows = [2, 1, 0]; // [Vorne, Mitte, Hinten]
  const side = sideRows.map((r) => Math.max(grid[r][0], grid[r][1], grid[r][2]));
  let blockCount = 0;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) blockCount += grid[r][c];
  }
  return { top, front, side, blockCount };
}

export function computeOptimalBlocksForSilhouette(targetSil) {
  // Exact minimum block count over all 3x3 grids (0..3) matching top, front, and side silhouettes
  const maxAllowed = [0, 1, 2].map((r) =>
    [0, 1, 2].map((c) => {
      if (!targetSil.top[r][c]) return 0;
      const sideIdx = 2 - r; // r=2->0 (Vorne), r=1->1 (Mitte), r=0->2 (Hinten)
      return Math.min(targetSil.front[c], targetSil.side[sideIdx]);
    })
  );

  let best = Infinity;
  const cur = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];

  function dfs(idx, sumSoFar) {
    if (sumSoFar >= best) return;
    if (idx === 9) {
      for (let c = 0; c < 3; c++) {
        if (Math.max(cur[0][c], cur[1][c], cur[2][c]) !== targetSil.front[c]) return;
      }
      const sideOrder = [2, 1, 0];
      for (let s = 0; s < 3; s++) {
        const r = sideOrder[s];
        if (Math.max(cur[r][0], cur[r][1], cur[r][2]) !== targetSil.side[s]) return;
      }
      best = sumSoFar;
      return;
    }
    const r = Math.floor(idx / 3);
    const c = idx % 3;
    if (!targetSil.top[r][c]) {
      cur[r][c] = 0;
      dfs(idx + 1, sumSoFar);
      return;
    }
    const hi = maxAllowed[r][c];
    for (let h = 1; h <= hi; h++) {
      cur[r][c] = h;
      dfs(idx + 1, sumSoFar + h);
    }
  }

  dfs(0, 0);
  return Number.isFinite(best) ? best : targetSil.blockCount;
}

export function compareVoxelBuild(playerGrid, targetSil) {
  const pSil = computeVoxelSilhouettes(playerGrid);
  const topColMatch = [0, 1, 2].map((c) => [0, 1, 2].every((r) => pSil.top[r][c] === targetSil.top[r][c]));
  const topRowMatch = [0, 1, 2].map((r) => [0, 1, 2].every((c) => pSil.top[r][c] === targetSil.top[r][c]));
  const frontColMatch = [0, 1, 2].map((c) => pSil.front[c] === targetSil.front[c]);
  const sideColMatch = [0, 1, 2].map((s) => pSil.side[s] === targetSil.side[s]);
  const topAll = topRowMatch.every(Boolean);
  const frontAll = frontColMatch.every(Boolean);
  const sideAll = sideColMatch.every(Boolean);
  return {
    playerSil: pSil,
    topColMatch,
    topRowMatch,
    frontColMatch,
    sideColMatch,
    topAll,
    frontAll,
    sideAll,
    allMatched: topAll && frontAll && sideAll,
  };
}

export function verifyAllVoxelStructures() {
  const seenKeys = new Set();
  const report = VOXEL_STRUCTURES.map((st) => {
    const sil = computeVoxelSilhouettes(st.grid);
    const opt = computeOptimalBlocksForSilhouette(sil);
    const cmp = compareVoxelBuild(st.grid, sil);
    const key = JSON.stringify({ t: sil.top, f: sil.front, s: sil.side });
    const uniqueSilhouette = !seenKeys.has(key);
    seenKeys.add(key);
    return {
      id: st.id,
      ok: cmp.allMatched && opt > 0 && opt <= sil.blockCount && uniqueSilhouette,
      blocks: sil.blockCount,
      optimalBlocks: opt,
      uniqueSilhouette,
    };
  });
  return {
    allValid: report.every((r) => r.ok),
    count: report.length,
    report,
  };
}

// ---------------------------------------------------------------------------
// Controls & Hints Text
// ---------------------------------------------------------------------------

function getVariantControlsList(variantId) {
  switch (variantId) {
    case 'codebreaker':
      return [
        '◀/▶ oder A/D: Slot wählen · ▲/▼ oder W/S: Farbe/Symbol',
        '[1]–[6] Direktwahl oder Klick in die Farbpalette',
        'ENTER / SPACE: Code prüfen',
        '[H] / [T] 1 Slot enthüllen (-15 % Bonus) · [M] 1P/2P',
      ];
    case 'laser_mirrors':
      return [
        'WASD / Pfeiltasten: Optik-Cursor bewegen',
        'SPACE / ENTER oder Klick: Spiegel & Strahlteiler drehen (/ ↔ \\)',
        'Strahlteiler (┬) teilt Laser in 2 Strahlen · Portal (A↔A) teleportiert!',
        '[H] / [T] 1 Bauteil ausrichten · [M] 1P/2P',
      ];
    case 'audimax_alibi':
      return [
        '◀/▶ oder A/D (bzw. [1]–[4]): Verdächtige Person wählen',
        'W/S oder LEERTASTE (oder Klick): Notiz umschalten (🤔/✅/❌)',
        'ENTER oder „🚨 Überführen!“: Täter überführen',
        '[H] Logik-Tipp (-20 % Bonus) · [ESC] Abbrechen',
      ];
    case 'voxel_projections':
      return [
        'WASD / Pfeiltasten: 3×3 Baufeld-Cursor bewegen',
        'Linksklick oder ENTER / SPACE / [+]: Block stapeln (0→1→2→3)',
        'Rechtsklick (Shift+Klick) oder BACKSPACE / DELETE / [X] / [-]: Abtragen',
        '[Q]/[E] 3D-Ansicht um 90° drehen · [R] Reset · [H] Hilfs-Säule (-20 %)',
      ];
    default:
      return ['Tastatur oder Maus', '[H] Tipp', '[ESC] Abbrechen'];
  }
}

function getShortControlsHint(variantId) {
  switch (variantId) {
    case 'codebreaker':
      return '◀/▶ Slot · ▲/▼ oder [1–6] Farbe/Symbol · ENTER Prüfen · [H] 1 Slot enthüllen (-15 %) · [M] 1P/2P';
    case 'laser_mirrors':
      return 'WASD/Pfeile Cursor · Klick oder SPACE/ENTER dreht Spiegel & Strahlteiler (/ ↔ \\) · [H] Tipp · [M] 1P/2P';
    case 'audimax_alibi':
      return '◀/▶ oder [1–4] Person · W/S/SPACE Notiz (🤔/✅/❌) · ENTER Überführen · [H] Logik-Tipp (-20 %)';
    case 'voxel_projections':
      return 'WASD/Pfeile Cursor · Klick/SPACE/ENTER/+ Stapeln · Rechtsklick/X/- Abtragen · [Q/E] 90° Drehen · [R] Reset · [H] Hilfe';
    default:
      return '[H] Tipp · [M] 1P/2P · [ESC] Abbrechen';
  }
}

// ---------------------------------------------------------------------------
// Shared Pop-Art Canvas2D Drawing Helpers
// ---------------------------------------------------------------------------

function drawBlueprintBackdrop(ctx, accent) {
  const grad = ctx.createLinearGradient(0, 0, 0, CH);
  grad.addColorStop(0, '#0f2035');
  grad.addColorStop(0.55, '#0b1628');
  grad.addColorStop(1, '#08111e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CW, CH);

  ctx.save();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.075)';
  ctx.lineWidth = 1;
  for (let x = 20; x < CW; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, CH);
    ctx.stroke();
  }
  for (let y = 20; y < CH; y += 28) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(CW, y);
    ctx.stroke();
  }

  // Ben-Day halftone corner dots
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.09;
  for (let gx = 0; gx < 10; gx++) {
    for (let gy = 0; gy < 6; gy++) {
      const r = Math.max(0.8, 3.8 - (gx + gy) * 0.28);
      if (r <= 0.9) continue;
      ctx.beginPath();
      ctx.arc(14 + gx * 14, 68 + gy * 14, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(CW - 14 - gx * 14, CH - 24 - gy * 14, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawProfStrengBadge(ctx, cx, cy, radius, t, happy = false, portraitImg = null) {
  ctx.save();
  const bob = Math.sin(t * 2.2) * 1.2;
  ctx.translate(cx, cy + bob);

  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(2.5, 2.5, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = happy ? '#10b981' : '#f59e0b';
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2.8;
  ctx.strokeStyle = INK;
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, radius - 3, 0, Math.PI * 2);
  ctx.clip();

  if (portraitImg && portraitImg.complete && portraitImg.naturalWidth > 0) {
    ctx.drawImage(portraitImg, -radius, -radius, radius * 2, radius * 2);
  } else {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.ellipse(0, radius * 0.92, radius * 0.78, radius * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5cba7';
    ctx.beginPath();
    ctx.arc(0, -radius * 0.08, radius * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = 'rgba(224, 242, 254, 0.75)';
    ctx.beginPath();
    ctx.arc(-radius * 0.19, -radius * 0.08, radius * 0.16, 0, Math.PI * 2);
    ctx.arc(radius * 0.19, -radius * 0.08, radius * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

function drawTopBar(ctx, variant, statusText, elapsedSec, twoPlayer, activeTurn, pMeta, t, portraitImg, happy = false) {
  ctx.save();
  ctx.fillStyle = 'rgba(9, 13, 22, 0.9)';
  ctx.fillRect(0, 0, CW, 52);
  ctx.fillStyle = variant.accent;
  ctx.fillRect(0, 49, CW, 3);

  // Title chip
  ctx.fillStyle = variant.accent;
  rr(ctx, 12, 9, 202, 32, 9);
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = INK;
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.font = '900 13px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${variant.icon} ${variant.shortTitle}`, 22, 25.5);

  // Status text chip (auto-fit & clipped so long level titles never bleed outside the pill)
  ctx.fillStyle = 'rgba(30, 41, 59, 0.95)';
  rr(ctx, 222, 9, 366, 32, 9);
  ctx.fill();
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.stroke();

  ctx.save();
  rr(ctx, 228, 10, 354, 30, 7);
  ctx.clip();
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 12px system-ui, -apple-system, sans-serif';
  if (ctx.measureText(statusText).width > 346) {
    ctx.font = '800 10.5px system-ui, -apple-system, sans-serif';
  }
  ctx.textAlign = 'center';
  ctx.fillText(statusText, 405, 25.5, 346);
  ctx.restore();

  // Turn or Player badge
  const turnLabel = twoPlayer ? (activeTurn === 0 ? pMeta.label : pMeta.partnerLabel) : pMeta.label;
  const turnColor = twoPlayer ? (activeTurn === 0 ? pMeta.color : pMeta.partnerColor) : pMeta.color;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
  rr(ctx, 596, 9, 124, 32, 9);
  ctx.fill();
  ctx.strokeStyle = turnColor;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = turnColor;
  ctx.beginPath();
  ctx.arc(610, 25, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 11.5px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  const shortName = turnLabel.length > 10 ? `${turnLabel.slice(0, 9)}…` : turnLabel;
  ctx.fillText(twoPlayer ? `Zug: ${shortName}` : shortName, 620, 25.5);

  // Relaxed elapsed time badge (no countdown stress!)
  ctx.fillStyle = 'rgba(30, 41, 59, 0.92)';
  rr(ctx, 728, 9, 76, 32, 9);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '800 12px ui-monospace, SFMono-Regular, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`⏱${formatClock(elapsedSec)}`, 766, 25.5);

  drawProfStrengBadge(ctx, 832, 25, 19, t, happy, portraitImg);
  ctx.restore();
}

function drawFooterBar(ctx, text, tone = '#cbd5e1') {
  ctx.save();
  ctx.fillStyle = 'rgba(9, 13, 22, 0.9)';
  ctx.fillRect(0, CH - 28, CW, 28);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, CH - 28);
  ctx.lineTo(CW, CH - 28);
  ctx.stroke();

  ctx.fillStyle = tone;
  ctx.font = '700 12px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, CW / 2, CH - 13.5);
  ctx.restore();
}

function drawPopButton(ctx, rect, label, opts = {}) {
  const {
    bg = '#f59e0b',
    fg = INK,
    border = INK,
    font = '900 12.5px system-ui, -apple-system, sans-serif',
    disabled = false,
    radius = 9,
    glow = null,
  } = opts;
  ctx.save();
  if (disabled) ctx.globalAlpha = 0.45;
  if (glow && !disabled) {
    ctx.shadowColor = glow;
    ctx.shadowBlur = 10;
  }
  ctx.fillStyle = INK;
  rr(ctx, rect.x + 2.5, rect.y + 2.5, rect.w, rect.h, radius);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.fillStyle = bg;
  rr(ctx, rect.x, rect.y, rect.w, rect.h, radius);
  ctx.fill();
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = border;
  ctx.stroke();

  ctx.fillStyle = fg;
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 0.5);
  ctx.restore();
}

function drawHeart(ctx, cx, cy, size, fill, stroke = INK) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  const s = size;
  ctx.moveTo(0, s * 0.48);
  ctx.bezierCurveTo(-s * 1.15, -s * 0.25, -s * 0.65, -s * 1.1, 0, -s * 0.45);
  ctx.bezierCurveTo(s * 0.65, -s * 1.1, s * 1.15, -s * 0.25, 0, s * 0.48);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = stroke;
  ctx.stroke();
  ctx.restore();
}

// Crisp 6-token Pop-Art Color + Lab Symbol renderer for Codebreaker
function drawCodeToken(ctx, tokenIdx, cx, cy, r) {
  const tk = CODE_TOKENS[tokenIdx] || CODE_TOKENS[0];
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Colored medallion backing so color clues (warm/cool) are unmistakable
  ctx.fillStyle = tk.color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner specular crescent
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.arc(-r * 0.24, -r * 0.24, r * 0.42, 0, Math.PI * 2);
  ctx.fill();

  // Distinct high-contrast lab glyph inside medallion
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  if (tokenIdx === 0) {
    // Rot: Hexagon Rubin
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 2;
      const px = Math.cos(a) * r * 0.48;
      const py = Math.sin(a) * r * 0.48;
      i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (tokenIdx === 1) {
    // Gelb: Blitz
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.moveTo(r * 0.14, -r * 0.56);
    ctx.lineTo(-r * 0.36, r * 0.05);
    ctx.lineTo(-r * 0.03, r * 0.05);
    ctx.lineTo(-r * 0.18, r * 0.56);
    ctx.lineTo(r * 0.38, -r * 0.08);
    ctx.lineTo(r * 0.04, -r * 0.08);
    ctx.closePath();
    ctx.fill();
  } else if (tokenIdx === 2) {
    // Orange: Plasma-Kern (ring + core)
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.54, r * 0.22, 0.55, 0, Math.PI * 2);
    ctx.stroke();
  } else if (tokenIdx === 3) {
    // Cyan: Kristall-Raute
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.54);
    ctx.lineTo(r * 0.42, 0);
    ctx.lineTo(0, r * 0.54);
    ctx.lineTo(-r * 0.42, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (tokenIdx === 4) {
    // Grün: Bio-Helix / Plus-Kreuz
    const w = r * 0.2;
    const l = r * 0.48;
    ctx.beginPath();
    ctx.moveTo(-w, -l);
    ctx.lineTo(w, -l);
    ctx.lineTo(w, -w);
    ctx.lineTo(l, -w);
    ctx.lineTo(l, w);
    ctx.lineTo(w, w);
    ctx.lineTo(w, l);
    ctx.lineTo(-w, l);
    ctx.lineTo(-w, w);
    ctx.lineTo(-l, w);
    ctx.lineTo(-l, -w);
    ctx.lineTo(-w, -w);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Violett: Quanten-Prisma Dreieck
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.5);
    ctx.lineTo(r * 0.46, r * 0.4);
    ctx.lineTo(-r * 0.46, r * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

// Stylized Pop-Art Suspect Portrait for Audimax Interrogation
function drawSuspectPortrait(ctx, charDef, cx, cy, rad, selected = false) {
  ctx.save();
  ctx.translate(cx, cy);

  // Drop shadow
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(2.5, 2.5, rad, 0, Math.PI * 2);
  ctx.fill();

  // Halftone Pop-Art ring
  ctx.fillStyle = charDef.bg;
  ctx.beginPath();
  ctx.arc(0, 0, rad, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = selected ? 3.4 : 2.5;
  ctx.strokeStyle = selected ? '#fde047' : INK;
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, rad - 2.5, 0, Math.PI * 2);
  ctx.clip();

  // Subtle Pop-Art dot backdrop
  ctx.fillStyle = 'rgba(9,13,22,0.16)';
  for (let dx = -rad; dx <= rad; dx += 8) {
    for (let dy = -rad; dy <= rad; dy += 8) {
      ctx.beginPath();
      ctx.arc(dx, dy, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Shoulders / outfit
  ctx.fillStyle = charDef.shirt;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, rad * 0.88, rad * 0.78, rad * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Collar / hoodie detail
  if (charDef.prop === 'labcoat' || charDef.prop === 'brezn') {
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(-6, rad * 0.42);
    ctx.lineTo(6, rad * 0.42);
    ctx.lineTo(0, rad * 0.75);
    ctx.closePath();
    ctx.fill();
  }

  // Neck & Head
  ctx.fillStyle = '#f5cba7';
  ctx.beginPath();
  ctx.arc(0, -rad * 0.06, rad * 0.46, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair / headwear
  ctx.fillStyle = charDef.hair;
  ctx.beginPath();
  ctx.arc(0, -rad * 0.22, rad * 0.46, Math.PI * 1.05, Math.PI * 1.95);
  ctx.fill();
  ctx.stroke();

  if (charDef.prop === 'cap') {
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(0, -rad * 0.26, rad * 0.45, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
    ctx.fillRect(-rad * 0.1, -rad * 0.3, rad * 0.62, 5);
  } else if (charDef.prop === 'beret') {
    ctx.fillStyle = '#be123c';
    ctx.beginPath();
    ctx.ellipse(-3, -rad * 0.48, rad * 0.46, rad * 0.18, -0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (charDef.prop === 'headphones') {
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -rad * 0.06, rad * 0.52, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-rad * 0.56, -rad * 0.14, 6, 12);
    ctx.fillRect(rad * 0.5 - 2, -rad * 0.14, 6, 12);
  }

  // Eyes
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(-rad * 0.17, -rad * 0.06, 2.1, 0, Math.PI * 2);
  ctx.arc(rad * 0.17, -rad * 0.06, 2.1, 0, Math.PI * 2);
  ctx.fill();

  // Optional glasses
  if (charDef.glasses) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.fillStyle = 'rgba(224,242,254,0.35)';
    ctx.beginPath();
    ctx.arc(-rad * 0.17, -rad * 0.06, rad * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rad * 0.17, -rad * 0.06, rad * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-rad * 0.02, -rad * 0.06);
    ctx.lineTo(rad * 0.02, -rad * 0.06);
    ctx.stroke();
  }

  // Expressive Pop-Art smile / smirk
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, rad * 0.11, rad * 0.14, 0.15, Math.PI - 0.2);
  ctx.stroke();

  if (charDef.prop === 'brezn') {
    ctx.font = `${Math.round(rad * 0.44)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🥨', rad * 0.34, rad * 0.56);
  }

  ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Main Launcher
// ---------------------------------------------------------------------------

export function launchTumLogicGame(container, player, options, deps, onFinish) {
  let variantIdx = 0;
  const resolvedId = resolveTumVariantId(options?.variantId);
  if (resolvedId) {
    const found = TUM_LOGIC_VARIANTS.findIndex((v) => v.id === resolvedId);
    variantIdx = found >= 0 ? found : 0;
  } else {
    const rawIdx = Number(options?.variantIndex ?? 0);
    const len = TUM_LOGIC_VARIANTS.length;
    variantIdx = ((Number.isFinite(rawIdx) ? Math.floor(rawIdx) : 0) % len + len) % len;
  }

  const variant = TUM_LOGIC_VARIANTS[variantIdx];
  const displayTitle = options?.title || variant.title;
  const pMeta = getPlayerMeta(player);

  let destroyed = false;
  let innerCleanup = null;
  let closeBrief = null;

  if (typeof deps?.showBriefing === 'function') {
    closeBrief = deps.showBriefing(
      container,
      {
        title: `${variant.icon} ${displayTitle}`,
        subtitle: 'TUM Garching & Stammgelände · Prof. Strengs Logik-Labor',
        icon: variant.icon,
        goal: variant.desc,
        controls: getVariantControlsList(variant.id),
        risk: 'Kein Zeitdruck! Sieg: <strong>+18 Hirn</strong> (mit Tipp: <strong>+14 Hirn</strong>) · Training: <strong>+6 Hirn</strong>.',
        accentColor: variant.accent,
      },
      () => {
        if (!destroyed) innerCleanup = startGame();
      }
    );
  } else {
    innerCleanup = startGame();
  }

  function startGame() {
    let cleanedUp = false;
    let finished = false;
    let exitDispatched = false;
    let usedHint = false;
    let attempts = 0;
    let twoPlayer = Boolean(options?.twoPlayer);
    let activeTurn = 0;
    let elapsedSec = 0;
    let animTime = 0;
    let rafId = 0;
    let lastNow = performance.now();
    let readyOverlay = null;
    let resultOverlay = null;
    let statusMessage = '';
    let statusTone = '#cbd5e1';
    let pulseMsgUntil = 0;

    let profImg = null;
    if (deps?.portraits?.profStreng && typeof Image !== 'undefined') {
      try {
        const img = new Image();
        img.src = deps.portraits.profStreng;
        profImg = img;
      } catch {
        profImg = null;
      }
    }

    const hasHostAbort = Boolean(deps?.hasHostAbort ?? hasHostAbortFor(container));

    container.innerHTML = '';
    const shell = mountComicStageShell(container, {
      title: `${variant.icon} ${displayTitle}`,
      subtitle: `TUM Logik-Labor · ${variant.shortTitle}`,
      portraitUrl: deps?.portraits?.profStreng || '',
      badges: [
        { icon: '🧠', label: '+18 Hirn', tone: 'emerald' },
        { icon: '👥', label: twoPlayer ? '2P Team-Duell' : '1P Solo', tone: 'ocean' },
      ],
      controlsHint: getShortControlsHint(variant.id),
      accent: variant.accent,
      onAbort: () => handleAbort(),
      hasHostAbort,
    });

    const shellAbortBtn = shell.headerEl?.querySelector?.('[data-plf-abort="1"]');
    if (shellAbortBtn) {
      shellAbortBtn.id = 'tlg-abort-btn';
    }

    const stageEl = shell.stageEl;
    stageEl.style.cssText =
      'position:relative; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:8px; padding:10px; background:#0b1220;';

    const canvasWrap = document.createElement('div');
    canvasWrap.style.cssText = [
      'position:relative',
      'width:100%',
      `max-width:${CW}px`,
      `border:3.5px solid ${INK}`,
      'border-radius:14px',
      'overflow:hidden',
      `box-shadow:5px 5px 0 ${INK}`,
      'background:#0b1628',
    ].join(';');

    const canvas = document.createElement('canvas');
    canvas.id = 'tlg-canvas';
    const dpr = typeof window !== 'undefined' ? clamp(window.devicePixelRatio || 1, 1, 2) : 1;
    canvas.width = Math.round(CW * dpr);
    canvas.height = Math.round(CH * dpr);
    canvas.style.cssText = `display:block; width:100%; height:auto; aspect-ratio:${CW} / ${CH}; user-select:none; touch-action:none; cursor:pointer;`;
    canvasWrap.appendChild(canvas);

    // Compact Pop-Art toolbar beneath canvas
    const toolbar = document.createElement('div');
    toolbar.style.cssText = `display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; width:100%; max-width:${CW}px; box-sizing:border-box;`;

    const leftBtns = document.createElement('div');
    leftBtns.style.cssText = 'display:flex; flex-wrap:wrap; align-items:center; gap:7px;';

    const makeToolBtn = (id, label, bg, fg = INK) => {
      const b = document.createElement('button');
      b.type = 'button';
      if (id) b.id = id;
      b.className = 'btn';
      b.style.cssText = `padding:6px 12px; font-size:12px; font-weight:900; border:2.5px solid ${INK}; box-shadow:2.5px 2.5px 0 ${INK}; border-radius:9px; background:${bg}; color:${fg}; cursor:pointer;`;
      b.textContent = label;
      return b;
    };

    const hintLabelByVariant = {
      codebreaker: '💡 1 Slot enthüllen (-15 % Bonus) [H]',
      laser_mirrors: '💡 1 Bauteil ausrichten (-15 % Bonus) [H]',
      audimax_alibi: '💡 Logik-Tipp (-20 % Bonus) [H]',
      voxel_projections: '💡 1 Hilfs-Säule (-20 % Bonus) [H]',
    };
    const hintBtn = makeToolBtn('tlg-hint-btn', hintLabelByVariant[variant.id] || '💡 Tipp [H]', '#facc15', INK);
    leftBtns.appendChild(hintBtn);

    let rotLeftBtn = null;
    let rotRightBtn = null;
    let resetVoxelBtn = null;
    if (variant.id === 'voxel_projections') {
      rotLeftBtn = makeToolBtn('tlg-rot-q-btn', '↺ 90° [Q]', '#38bdf8', INK);
      rotRightBtn = makeToolBtn('tlg-rot-e-btn', '↻ 90° [E]', '#38bdf8', INK);
      resetVoxelBtn = makeToolBtn('tlg-reset-btn', '🧹 Reset [R]', '#334155', '#f8fafc');
      leftBtns.appendChild(rotLeftBtn);
      leftBtns.appendChild(rotRightBtn);
      leftBtns.appendChild(resetVoxelBtn);
    }

    const modeBtn = makeToolBtn(
      'tlg-mode-btn',
      twoPlayer ? '👥 [M] 2P Team-Duell' : '👤 [M] 1P Solo',
      twoPlayer ? '#38bdf8' : '#1e293b',
      twoPlayer ? INK : '#e2e8f0'
    );
    leftBtns.appendChild(modeBtn);

    const rewardChip = document.createElement('div');
    rewardChip.id = 'tlg-reward-chip';
    rewardChip.style.cssText = `font-size:12px; font-weight:800; color:#e2e8f0; background:rgba(15,23,42,0.9); border:2px solid ${INK}; box-shadow:2px 2px 0 ${INK}; border-radius:9px; padding:6px 12px;`;

    toolbar.appendChild(leftBtns);
    toolbar.appendChild(rewardChip);

    stageEl.appendChild(canvasWrap);
    stageEl.appendChild(toolbar);

    const ctx = canvas.getContext('2d');
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    function flashMessage(msg, tone = '#fde047', duration = 3.2) {
      statusMessage = msg;
      statusTone = tone;
      pulseMsgUntil = animTime + duration;
    }

    function advanceTurn() {
      if (twoPlayer) activeTurn = 1 - activeTurn;
    }

    // -----------------------------------------------------------------------
    // Initialize Variant 0: Hörsaal-Tresorcode (15 scenarios across Modes A/B/C)
    // -----------------------------------------------------------------------
    const cbRng = seededRandom(options?.puzzleSeed ?? Math.floor(Math.random() * 999999) + 17);
    let cbScenarioIdx = 0;
    if (options?.scenarioIndex != null) {
      cbScenarioIdx = ((Math.floor(Number(options.scenarioIndex)) % CODEBREAKER_SCENARIOS.length) + CODEBREAKER_SCENARIOS.length) % CODEBREAKER_SCENARIOS.length;
    } else if (options?.ruleMode) {
      const pool = CODEBREAKER_SCENARIOS.map((s, idx) => ({ s, idx })).filter((x) => x.s.mode === options.ruleMode);
      cbScenarioIdx = pool.length ? pool[Math.floor(cbRng() * pool.length)].idx : 0;
    } else {
      const nextModeIdx = (_lastCodebreakerMode + 1) % 3;
      _lastCodebreakerMode = nextModeIdx;
      const targetMode = ['A', 'B', 'C'][nextModeIdx];
      const pool = CODEBREAKER_SCENARIOS.map((s, idx) => ({ s, idx })).filter(
        (x) => x.s.mode === targetMode && x.idx !== _lastCodebreakerScenario
      );
      const chosen = pool[Math.floor(cbRng() * pool.length)] || { idx: 0 };
      cbScenarioIdx = chosen.idx;
      _lastCodebreakerScenario = cbScenarioIdx;
    }
    const cbScenario = CODEBREAKER_SCENARIOS[cbScenarioIdx];
    const cbSecret = [];
    if (!cbScenario.allowDuplicates) {
      const bag = [0, 1, 2, 3, 4, 5];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(cbRng() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      for (let i = 0; i < cbScenario.slots; i++) cbSecret.push(bag[i]);
    } else {
      for (let i = 0; i < cbScenario.slots; i++) {
        cbSecret.push(Math.floor(cbRng() * 6));
      }
      // In Mode B ensure at least 1 duplicate pair so duplicate logic feels distinctive
      if (cbScenario.mode === 'B' && new Set(cbSecret).size === cbScenario.slots) {
        const a = Math.floor(cbRng() * cbScenario.slots);
        const b = (a + 1 + Math.floor(cbRng() * (cbScenario.slots - 1))) % cbScenario.slots;
        cbSecret[b] = cbSecret[a];
      }
    }
    const cbStartRow = Array.from({ length: cbScenario.slots }, (_, i) => i % 6);
    if (cbStartRow.every((v, i) => v === cbSecret[i])) {
      cbStartRow[0] = (cbStartRow[0] + 1) % 6;
    }
    const codebreaker = {
      scenario: cbScenario,
      secret: cbSecret,
      slots: cbScenario.slots,
      maxRows: cbScenario.maxAttempts,
      clueText: buildCodebreakerClue(cbSecret, cbScenario, cbRng),
      rows: [],
      active: cbStartRow,
      locked: new Array(cbScenario.slots).fill(false),
      cursor: 0,
      slotRects: [],
      paletteRects: [],
      submitRect: { x: 0, y: 0, w: 0, h: 0 },
      hintRect: { x: 0, y: 0, w: 0, h: 0 },
    };

    // -----------------------------------------------------------------------
    // Initialize Variant 1: Spiegel-Optikbank (12 verified levels)
    // -----------------------------------------------------------------------
    let opticsIdx = 0;
    if (options?.puzzleSeed != null || options?.levelIndex != null) {
      const raw = Number(options.levelIndex ?? options.puzzleSeed ?? 0);
      opticsIdx = ((Math.floor(raw) % LASER_PUZZLES.length) + LASER_PUZZLES.length) % LASER_PUZZLES.length;
    } else {
      let pick = Math.floor(Math.random() * LASER_PUZZLES.length);
      if (pick === _lastOpticsLevel) pick = (pick + 1) % LASER_PUZZLES.length;
      opticsIdx = pick;
      _lastOpticsLevel = opticsIdx;
    }
    const opticsPuzzle = LASER_PUZZLES[opticsIdx];
    const optics = {
      levelIndex: opticsIdx,
      puzzle: opticsPuzzle,
      angles: opticsPuzzle.mirrors.map((m) => m.init),
      cursorC: opticsPuzzle.mirrors[0]?.c ?? 1,
      cursorR: opticsPuzzle.mirrors[0]?.r ?? opticsPuzzle.emitterRow,
      hintMirrorIdx: -1,
      gridX: 74,
      gridY: 74,
      cellSize: 64,
      lastTrace: null,
      winDelayAt: 0,
    };
    optics.lastTrace = traceOpticsBeam(optics.puzzle, optics.angles);

    // -----------------------------------------------------------------------
    // Initialize Variant 2: Wer lügt im Audimax? (20 truth-table-verified cases)
    // -----------------------------------------------------------------------
    const pickTwoAudimaxCases = () => {
      if (options?.caseIndex != null || options?.puzzleSeed != null) {
        const first = ((Math.floor(Number(options.caseIndex ?? options.puzzleSeed ?? 0)) % AUDIMAX_CASES.length) + AUDIMAX_CASES.length) % AUDIMAX_CASES.length;
        const second = (first + 10) % AUDIMAX_CASES.length;
        return [first, second];
      }
      let c1 = Math.floor(Math.random() * AUDIMAX_CASES.length);
      if (c1 === _lastAudimaxCase) c1 = (c1 + 3) % AUDIMAX_CASES.length;
      // Pick 1 three-suspect case and 1 four-suspect case for variety!
      const wantFourSecond = AUDIMAX_CASES[c1].suspects.length === 3;
      const pool2 = AUDIMAX_CASES.map((c, idx) => ({ c, idx })).filter(
        (x) => x.idx !== c1 && (wantFourSecond ? x.c.suspects.length === 4 : x.c.suspects.length === 3)
      );
      const c2 = pool2.length ? pool2[Math.floor(Math.random() * pool2.length)].idx : (c1 + 1) % AUDIMAX_CASES.length;
      _lastAudimaxCase = c2;
      return [c1, c2];
    };
    const chosenCaseIndices = pickTwoAudimaxCases();
    const makeAudimaxRoundState = (caseIndex) => {
      const caseDef = AUDIMAX_CASES[caseIndex];
      const solution = solveAudimaxCase(caseDef);
      return {
        caseIndex,
        caseDef,
        solution,
        proofText: buildAudimaxProofText(caseDef, solution),
        notes: new Array(caseDef.suspects.length).fill(0), // 0 = Offen, 1 = Sagt Wahrheit, 2 = Lügt
        eliminated: new Set(),
        hintShown: false,
      };
    };
    const audimax = {
      caseQueue: chosenCaseIndices,
      stageIdx: 0, // 0 -> Fall 1/2, 1 -> Fall 2/2
      triesLeft: 2,
      current: makeAudimaxRoundState(chosenCaseIndices[0]),
      selectedSuspect: 0,
      solvedProofs: [],
      betweenCasesBanner: false,
      cardRects: [],
      noteRects: [],
      accuseRects: [],
      nextCaseRect: { x: 0, y: 0, w: 0, h: 0 },
    };

    // -----------------------------------------------------------------------
    // Initialize Variant 3: Architektur-Schattenriss (15 3×3 Voxel Structures)
    // -----------------------------------------------------------------------
    let voxelIdx = 0;
    if (options?.structureIndex != null || options?.puzzleSeed != null) {
      const raw = Number(options.structureIndex ?? options.puzzleSeed ?? 0);
      voxelIdx = ((Math.floor(raw) % VOXEL_STRUCTURES.length) + VOXEL_STRUCTURES.length) % VOXEL_STRUCTURES.length;
    } else {
      let pick = Math.floor(Math.random() * VOXEL_STRUCTURES.length);
      if (pick === _lastVoxelStructure) pick = (pick + 1) % VOXEL_STRUCTURES.length;
      voxelIdx = pick;
      _lastVoxelStructure = voxelIdx;
    }
    const voxelStruct = VOXEL_STRUCTURES[voxelIdx];
    const targetSil = computeVoxelSilhouettes(voxelStruct.grid);
    const optimalBlocks = computeOptimalBlocksForSilhouette(targetSil);
    const voxel = {
      structureIndex: voxelIdx,
      structure: voxelStruct,
      targetSil,
      optimalBlocks,
      grid: [
        [0, 0, 0],
        [0, 0, 0],
        [0, 0, 0],
      ],
      helperCells: new Set(),
      cursorR: 1,
      cursorC: 1,
      hoverR: -1,
      hoverC: -1,
      rot: 0, // 0, 1, 2, 3 (90° steps)
      comparison: null,
      hitPolys: [], // front-to-back hit test polygons { r, c, poly }
      btnRotL: { x: 0, y: 0, w: 0, h: 0 },
      btnRotR: { x: 0, y: 0, w: 0, h: 0 },
      btnAdd: { x: 0, y: 0, w: 0, h: 0 },
      btnSub: { x: 0, y: 0, w: 0, h: 0 },
      btnReset: { x: 0, y: 0, w: 0, h: 0 },
      winDelayAt: 0,
    };
    voxel.comparison = compareVoxelBuild(voxel.grid, voxel.targetSil);

    function updateShellBadges() {
      const hirnPreview = usedHint ? '+14 Hirn (mit Tipp)' : '+18 Hirn';
      const extraCashText = variant.id === 'audimax_alibi' ? ' + 220 € Prämie' : variant.id === 'voxel_projections' ? ' + Effizienz-Bonus' : '';
      rewardChip.textContent = `🧠 Belohnung: ${hirnPreview}${extraCashText} · Kein Zeitlimit`;

      const badges = [
        { icon: '🧠', label: usedHint ? '+14 Hirn' : '+18 Hirn', tone: usedHint ? 'amber' : 'emerald' },
        { icon: twoPlayer ? '👥' : '👤', label: twoPlayer ? '2P Team-Duell' : '1P Solo', tone: 'ocean' },
      ];
      if (variant.id === 'codebreaker') {
        badges.push({ icon: '🔐', label: `Modus ${codebreaker.scenario.mode} · ${codebreaker.rows.length}/${codebreaker.maxRows}`, tone: 'dark' });
      } else if (variant.id === 'laser_mirrors') {
        const tr = optics.lastTrace;
        badges.push({ icon: '🔦', label: `Sensoren ${tr.hitSensors.size}/${tr.totalSensors}`, tone: tr.solved ? 'emerald' : 'dark' });
      } else if (variant.id === 'audimax_alibi') {
        badges.push({ icon: '🕵️', label: `Fall ${audimax.stageIdx + 1}/2 · Versuche: ${audimax.triesLeft}`, tone: 'dark' });
      } else if (variant.id === 'voxel_projections') {
        const curBlocks = voxel.comparison.playerSil.blockCount;
        badges.push({ icon: '🧱', label: `Blöcke ${curBlocks}/${voxel.optimalBlocks}`, tone: voxel.comparison.allMatched ? 'emerald' : 'dark' });
      }
      shell.setBadges(badges);

      modeBtn.textContent = twoPlayer ? '👥 [M] 2P Team-Duell' : '👤 [M] 1P Solo';
      modeBtn.style.background = twoPlayer ? '#38bdf8' : '#1e293b';
      modeBtn.style.color = twoPlayer ? INK : '#e2e8f0';
    }
    updateShellBadges();

    // -----------------------------------------------------------------------
    // Finish & Abort Dispatch
    // -----------------------------------------------------------------------

    function dispatchFinishOnce(payload) {
      if (exitDispatched || destroyed) return;
      exitDispatched = true;
      cleanup();
      if (typeof onFinish === 'function') {
        onFinish(payload);
      }
    }

    function handleAbort() {
      if (finished || exitDispatched || destroyed) return;
      finished = true;
      dispatchFinishOnce({
        won: false,
        variantId: variant.id,
        variantIndex: variantIdx,
        usedHint,
        attempts,
        summary: `${variant.shortTitle} abgebrochen.`,
        hirnBonus: 6,
        cashBonus: 0,
        aborted: true,
      });
    }

    function finish(won, summaryText, extraHtml = '', cashBonus = 0) {
      if (finished || destroyed) return;
      finished = true;
      readyOverlay?.destroy?.();
      readyOverlay = null;
      const hirnBonus = won ? (usedHint ? 14 : 18) : 6;
      const resolvedSummary = summaryText || (won ? 'Logik-Prüfung gelöst!' : 'Knapp daneben!');
      const cashNote = won && cashBonus > 0 ? ` · 💶 +${cashBonus} € Campus-Prämie` : '';
      const modeNote = twoPlayer ? ` · 2P-Team (${activeTurn === 0 ? pMeta.label : pMeta.partnerLabel})` : '';
      const detailLine = won
        ? `🧠 +${hirnBonus} Hirn${usedHint ? ' (mit Tipp)' : ' (ohne Tipp – Spitzenleistung!)'}${cashNote} · ${attempts} ${attempts === 1 ? 'Aktion' : 'Aktionen'}${modeNote}`
        : `🧠 +${hirnBonus} Hirn (Trainingseffekt!) · ${attempts} ${attempts === 1 ? 'Aktion' : 'Aktionen'}`;

      safeSound(deps, won ? 'playWin' : 'playLose');
      safeSound(deps, won ? 'playSuccess' : 'playError');

      const summaryHtml = `
        <div style="margin-bottom:6px;">${escapeHtml(resolvedSummary)}</div>
        ${extraHtml ? `<div style="margin:8px 0; padding:8px 10px; border-radius:8px; background:rgba(15,23,42,0.85); border:1.5px solid rgba(148,163,184,0.35); font-size:12px; color:#e2e8f0; text-align:left; line-height:1.45;">${extraHtml}</div>` : ''}
        <div style="font-size:13px; color:${won ? '#6ee7b7' : '#fde68a'}; font-weight:800;">${escapeHtml(detailLine)}</div>
      `;

      resultOverlay = showCenteredResultOverlay(stageEl, {
        won,
        stampText: won ? 'GELÖST!' : 'PRÜFUNG BEENDET',
        summaryHtml,
        exitBtnId: 'tlg-exit-btn',
        exitLabel: '🚪 EXIT / Weiter [ENTER]',
        accentColor: won ? '#10b981' : '#f59e0b',
        onExit: () =>
          dispatchFinishOnce({
            won: Boolean(won),
            variantId: variant.id,
            variantIndex: variantIdx,
            usedHint,
            attempts,
            summary: resolvedSummary,
            hirnBonus,
            cashBonus: won ? cashBonus : 0,
          }),
      });
    }

    // -----------------------------------------------------------------------
    // Variant 0 Actions: Hörsaal-Tresorcode
    // -----------------------------------------------------------------------

    function setCodebreakerSlot(slotIdx, symIdx) {
      if (finished || slotIdx < 0 || slotIdx >= codebreaker.slots) return;
      codebreaker.cursor = slotIdx;
      if (codebreaker.locked[slotIdx]) {
        flashMessage(`Position ${slotIdx + 1} ist bereits entschlüsselt & fixiert!`, '#fde047', 1.8);
        return;
      }
      codebreaker.active[slotIdx] = ((symIdx % 6) + 6) % 6;
      safeSound(deps, 'playHit');
    }

    function submitCodebreakerGuess() {
      if (finished || codebreaker.rows.length >= codebreaker.maxRows) return;
      const guess = [...codebreaker.active];
      attempts++;
      const { exact, misplaced } = evaluateCodeGuess(codebreaker.secret, guess);
      codebreaker.rows.push({ guess, exact, misplaced });
      updateShellBadges();
      advanceTurn();

      if (exact === codebreaker.slots) {
        safeSound(deps, 'playCoin');
        const names = guess.map((g) => `${CODE_TOKENS[g].short} (${CODE_TOKENS[g].labName})`).join(' · ');
        finish(
          true,
          `${codebreaker.scenario.title} im ${codebreaker.rows.length}. Zug geknackt! [${names}]`,
          '',
          usedHint ? 120 : 160
        );
        return;
      }

      safeSound(deps, 'playHit');
      if (!codebreaker.scenario.allowDuplicates && new Set(guess).size < codebreaker.slots) {
        flashMessage('Tipp: In diesem Modus kommen keine Farben doppelt vor!', '#fde047', 3.0);
      } else {
        flashMessage(`Analyse: ${exact}× Exakt (Grün) · ${misplaced}× Richtige Farbe, anderer Slot (Gelb)`, '#38bdf8', 2.8);
      }

      if (codebreaker.rows.length >= codebreaker.maxRows) {
        const solNames = codebreaker.secret.map((g) => CODE_TOKENS[g].short).join(' · ');
        finish(false, `Alle ${codebreaker.maxRows} Versuche genutzt. Der Tresorcode lautete: ${solNames}`);
      }
    }

    // -----------------------------------------------------------------------
    // Variant 1 Actions: Spiegel-Optikbank
    // -----------------------------------------------------------------------

    function rotateMirrorAt(c, r) {
      if (finished || optics.winDelayAt > 0) return;
      const mIdx = optics.puzzle.mirrors.findIndex((m) => m.c === c && m.r === r);
      if (mIdx < 0) {
        flashMessage('Wähle einen drehbaren Spiegel oder ein Strahlteiler-Prisma (┬)!', '#cbd5e1', 1.8);
        return;
      }
      optics.angles[mIdx] = optics.angles[mIdx] === '/' ? '\\' : '/';
      if (optics.hintMirrorIdx === mIdx) optics.hintMirrorIdx = -1;
      attempts++;
      safeSound(deps, 'playHit');
      optics.lastTrace = traceOpticsBeam(optics.puzzle, optics.angles);
      updateShellBadges();
      advanceTurn();

      if (optics.lastTrace.solved) {
        safeSound(deps, 'playCoin');
        optics.winDelayAt = animTime + 0.55;
        flashMessage('Perfekte Resonanz! Alle Ziel-Sensoren & Kristalle leuchten!', '#34d399', 2.2);
      }
    }

    // -----------------------------------------------------------------------
    // Variant 2 Actions: Wer lügt im Audimax?
    // -----------------------------------------------------------------------

    function toggleAudimaxNote(idx, delta = 1) {
      if (finished || audimax.betweenCasesBanner) return;
      const cur = audimax.current;
      if (idx < 0 || idx >= cur.notes.length) return;
      audimax.selectedSuspect = idx;
      cur.notes[idx] = (cur.notes[idx] + delta + 3) % 3;
      safeSound(deps, 'playHit');
    }

    function advanceAudimaxNextCase() {
      if (!audimax.betweenCasesBanner || finished) return;
      audimax.betweenCasesBanner = false;
      audimax.stageIdx = 1;
      audimax.current = makeAudimaxRoundState(audimax.caseQueue[1]);
      audimax.selectedSuspect = 0;
      updateShellBadges();
      flashMessage('Fall 2 / 2 im Audimax gestartet — prüfe die neue Grundregel!', '#38bdf8', 3.0);
    }

    function accuseAudimaxSuspect(idx) {
      if (finished) return;
      if (audimax.betweenCasesBanner) {
        advanceAudimaxNextCase();
        return;
      }
      const cur = audimax.current;
      if (idx < 0 || idx >= cur.caseDef.suspects.length) return;
      if (cur.eliminated.has(idx)) {
        flashMessage('Diese Person wurde bereits logisch entlastet!', '#fde047', 2.0);
        return;
      }
      audimax.selectedSuspect = idx;
      attempts++;
      advanceTurn();

      const chosenChar = TUM_CHARACTER_CAST[cur.caseDef.suspects[idx].charId];
      if (idx === cur.solution.culpritIdx) {
        safeSound(deps, 'playCoin');
        audimax.solvedProofs.push(`<strong>Fall ${audimax.stageIdx + 1} (${escapeHtml(cur.caseDef.title)}):</strong> ${escapeHtml(cur.proofText)}`);
        updateShellBadges();
        if (audimax.stageIdx === 0) {
          audimax.betweenCasesBanner = true;
          flashMessage(`Richtig! ${chosenChar.name} überführt — drücke ENTER oder Klick für Fall 2/2!`, '#34d399', 6.0);
        } else {
          const cashBonus = usedHint ? 175 : 220;
          finish(
            true,
            `Beide Audimax-Fälle mit scharfer Wahrheitstabellen-Logik aufgeklärt!`,
            audimax.solvedProofs.join('<br/>'),
            cashBonus
          );
        }
      } else {
        audimax.triesLeft--;
        cur.eliminated.add(idx);
        safeSound(deps, 'playError');
        updateShellBadges();

        const wrongRow = cur.solution.table[idx];
        const trueCount = wrongRow.truths.filter(Boolean).length;
        const contradiction = `Widerspruch bei ${chosenChar.name}: Dann wären ${trueCount} Aussagen wahr (${wrongRow.truths.map((t) => (t ? 'W' : 'L')).join('/')}) — verletzt die Grundregel!`;

        if (audimax.triesLeft <= 0) {
          const allProofs = [
            ...audimax.solvedProofs,
            `<strong>Logischer Beweis (${escapeHtml(cur.caseDef.title)}):</strong> ${escapeHtml(cur.proofText)}`,
          ].join('<br/>');
          finish(false, contradiction, allProofs, 0);
        } else {
          flashMessage(`${contradiction} (Noch 1 Versuch übrig!)`, '#fb7185', 4.5);
        }
      }
    }

    // -----------------------------------------------------------------------
    // Variant 3 Actions: Architektur-Schattenriss (3D Voxel Projections)
    // -----------------------------------------------------------------------

    function updateVoxelStateAndCheckWin() {
      voxel.comparison = compareVoxelBuild(voxel.grid, voxel.targetSil);
      updateShellBadges();
      if (voxel.comparison.allMatched && voxel.winDelayAt === 0 && !finished) {
        safeSound(deps, 'playCoin');
        voxel.winDelayAt = animTime + 0.55;
        flashMessage('Alle 3 Schattenrisse (Oben, Vorne, Rechts) stimmen zu 100 % überein!', '#34d399', 2.4);
      }
    }

    function modifyVoxelCell(r, c, delta) {
      if (finished || voxel.winDelayAt > 0) return;
      if (r < 0 || r > 2 || c < 0 || c > 2) return;
      voxel.cursorR = r;
      voxel.cursorC = c;
      const key = `${r},${c}`;
      if (voxel.helperCells.has(key)) {
        flashMessage('Diese Hilfs-Säule ist bereits auf exakt richtiger Zielhöhe fixiert!', '#fde047', 2.0);
        return;
      }
      const prev = voxel.grid[r][c];
      const next = clamp(prev + delta, 0, 3);
      if (next === prev) {
        if (delta > 0) {
          flashMessage('Max. Bauhöhe 3 erreicht (Rechtsklick / [X] / [-] zum Abtragen).', '#cbd5e1', 1.8);
        }
        return;
      }
      voxel.grid[r][c] = next;
      attempts++;
      safeSound(deps, 'playHit');
      advanceTurn();
      updateVoxelStateAndCheckWin();
    }

    function rotateVoxelView(step) {
      if (finished) return;
      voxel.rot = ((voxel.rot + step) % 4 + 4) % 4;
      safeSound(deps, 'playHit');
    }

    function resetVoxelBoard() {
      if (finished || voxel.winDelayAt > 0) return;
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          if (!voxel.helperCells.has(`${r},${c}`)) {
            voxel.grid[r][c] = 0;
          }
        }
      }
      safeSound(deps, 'playHit');
      updateVoxelStateAndCheckWin();
      flashMessage('3×3 Bauplatte zurückgesetzt.', '#cbd5e1', 1.8);
    }

    function moveVoxelCursorScreen(dCol, dRow) {
      // Map screen arrow movement cleanly through current camera rotation
      let dr = dRow;
      let dc = dCol;
      if (voxel.rot === 1) {
        dr = -dCol;
        dc = dRow;
      } else if (voxel.rot === 2) {
        dr = -dRow;
        dc = -dCol;
      } else if (voxel.rot === 3) {
        dr = dCol;
        dc = -dRow;
      }
      voxel.cursorR = (voxel.cursorR + dr + 3) % 3;
      voxel.cursorC = (voxel.cursorC + dc + 3) % 3;
    }

    // -----------------------------------------------------------------------
    // Hint & Mode Actions
    // -----------------------------------------------------------------------

    function applyHint() {
      if (finished) return;
      usedHint = true;
      updateShellBadges();
      safeSound(deps, 'playCoin');

      if (variant.id === 'codebreaker') {
        const indices = Array.from({ length: codebreaker.slots }, (_, i) => i);
        const wrongUnlocked = indices.filter((i) => !codebreaker.locked[i] && codebreaker.active[i] !== codebreaker.secret[i]);
        const pool = wrongUnlocked.length > 0 ? wrongUnlocked : indices.filter((i) => !codebreaker.locked[i]);
        if (pool.length > 0) {
          const pick = pool[0];
          const tok = CODE_TOKENS[codebreaker.secret[pick]];
          codebreaker.active[pick] = tok.id;
          codebreaker.locked[pick] = true;
          codebreaker.cursor = pick;
          flashMessage(`Slot ${pick + 1} enthüllt (-15 % Bonus): ${tok.short} (${tok.labName})!`, '#fde047', 4.0);
        } else {
          flashMessage('Alle Slots sind bereits entschlüsselt — drücke ENTER zum Öffnen!', '#34d399', 3.0);
        }
      } else if (variant.id === 'laser_mirrors') {
        const wrongIdx = optics.puzzle.mirrors.findIndex((m, i) => optics.angles[i] !== m.sol);
        if (wrongIdx >= 0) {
          const targetM = optics.puzzle.mirrors[wrongIdx];
          optics.angles[wrongIdx] = targetM.sol;
          optics.cursorC = targetM.c;
          optics.cursorR = targetM.r;
          optics.hintMirrorIdx = wrongIdx;
          optics.lastTrace = traceOpticsBeam(optics.puzzle, optics.angles);
          updateShellBadges();
          flashMessage(
            `${targetM.splitter ? 'Strahlteiler' : 'Spiegel'} bei (${targetM.c + 1}, ${targetM.r + 1}) ausgerichtet!`,
            '#fde047',
            3.5
          );
          if (optics.lastTrace.solved) {
            optics.winDelayAt = animTime + 0.55;
          }
        } else {
          flashMessage('Alle optischen Bauteile stehen bereits perfekt!', '#34d399', 2.6);
        }
      } else if (variant.id === 'audimax_alibi') {
        audimax.current.hintShown = true;
        flashMessage(`💡 Tipp: ${audimax.current.caseDef.hint}`, '#fde047', 6.0);
      } else if (variant.id === 'voxel_projections') {
        const candidates = [];
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 3; c++) {
            const k = `${r},${c}`;
            if (!voxel.helperCells.has(k) && voxel.grid[r][c] !== voxel.structure.grid[r][c]) {
              candidates.push({ r, c });
            }
          }
        }
        if (candidates.length > 0) {
          candidates.sort((a, b) => voxel.structure.grid[b.r][b.c] - voxel.structure.grid[a.r][a.c]);
          const pick = candidates[0];
          const targetH = voxel.structure.grid[pick.r][pick.c];
          voxel.grid[pick.r][pick.c] = targetH;
          voxel.helperCells.add(`${pick.r},${pick.c}`);
          voxel.cursorR = pick.r;
          voxel.cursorC = pick.c;
          flashMessage(`Hilfs-Säule gesetzt (-20 % Bonus): Feld (${pick.c + 1}, ${pick.r + 1}) hat Höhe ${targetH}!`, '#fde047', 3.6);
          updateVoxelStateAndCheckWin();
        } else {
          flashMessage('Dein Bauwerk entspricht bereits dem Ziel!', '#34d399', 2.4);
        }
      }
    }

    function toggleMode() {
      if (finished) return;
      twoPlayer = !twoPlayer;
      activeTurn = 0;
      updateShellBadges();
      safeSound(deps, 'playHit');
      flashMessage(twoPlayer ? '2P Team-Duell aktiviert: Zugwechsel nach jeder Aktion!' : '1P Solo-Modus aktiviert.', '#38bdf8', 2.2);
    }

    // -----------------------------------------------------------------------
    // Deterministic Test Hooks: forceWin / forceLose / autoSolve
    // -----------------------------------------------------------------------

    function forceWin() {
      if (finished || destroyed) return;
      readyOverlay?.destroy?.();
      readyOverlay = null;
      attempts = Math.max(attempts, 1);

      if (variant.id === 'codebreaker') {
        codebreaker.active = [...codebreaker.secret];
        codebreaker.locked = new Array(codebreaker.slots).fill(true);
        submitCodebreakerGuess();
      } else if (variant.id === 'laser_mirrors') {
        optics.angles = optics.puzzle.mirrors.map((m) => m.sol);
        optics.lastTrace = traceOpticsBeam(optics.puzzle, optics.angles);
        optics.winDelayAt = 0;
        updateShellBadges();
        finish(true, `${optics.puzzle.name}: Alle Sensoren & Kristalle leuchten!`, '', 160);
      } else if (variant.id === 'audimax_alibi') {
        audimax.betweenCasesBanner = false;
        const c1 = makeAudimaxRoundState(audimax.caseQueue[0]);
        const c2 = makeAudimaxRoundState(audimax.caseQueue[1]);
        const proofs = [
          `<strong>Fall 1 (${escapeHtml(c1.caseDef.title)}):</strong> ${escapeHtml(c1.proofText)}`,
          `<strong>Fall 2 (${escapeHtml(c2.caseDef.title)}):</strong> ${escapeHtml(c2.proofText)}`,
        ].join('<br/>');
        finish(true, 'Beide Audimax-Fälle logisch einwandfrei gelöst!', proofs, usedHint ? 175 : 220);
      } else if (variant.id === 'voxel_projections') {
        voxel.grid = voxel.structure.grid.map((row) => [...row]);
        voxel.comparison = compareVoxelBuild(voxel.grid, voxel.targetSil);
        voxel.winDelayAt = 0;
        updateShellBadges();
        finish(
          true,
          `${voxel.structure.name} perfekt nach Schattenriss konstruiert (${voxel.comparison.playerSil.blockCount} Blöcke, Optimal: ${voxel.optimalBlocks})!`,
          '',
          usedHint ? 150 : 200
        );
      }
    }

    function forceLose() {
      if (finished || destroyed) return;
      readyOverlay?.destroy?.();
      readyOverlay = null;
      const extraProof =
        variant.id === 'audimax_alibi'
          ? `<strong>Logischer Beweis:</strong> ${escapeHtml(audimax.current.proofText)}`
          : '';
      finish(false, `${variant.shortTitle}: Versuch beendet.`, extraProof, 0);
    }

    if (typeof window !== 'undefined') {
      window.__PLF_TUM_LOGIC_STATE__ = () => ({
        variantId: variant.id,
        variantIndex: variantIdx,
        readyWaiting: Boolean(readyOverlay?.isWaiting?.()),
        finished,
        usedHint,
        attempts,
        mode: twoPlayer ? '2p' : '1p',
        hasExitBtn: Boolean(stageEl?.querySelector('#tlg-exit-btn')),
        codebreakerMode: variant.id === 'codebreaker' ? codebreaker.scenario.mode : null,
        codebreakerScenarioId: variant.id === 'codebreaker' ? codebreaker.scenario.id : null,
        opticsLevelId: variant.id === 'laser_mirrors' ? optics.puzzle.id : null,
        audimaxCaseId: variant.id === 'audimax_alibi' ? audimax.current.caseDef.id : null,
        audimaxStage: variant.id === 'audimax_alibi' ? audimax.stageIdx + 1 : null,
        voxelStructureId: variant.id === 'voxel_projections' ? voxel.structure.id : null,
        voxelRotation: variant.id === 'voxel_projections' ? voxel.rot * 90 : null,
        voxelBlocks: variant.id === 'voxel_projections' ? voxel.comparison.playerSil.blockCount : null,
        voxelOptimalBlocks: variant.id === 'voxel_projections' ? voxel.optimalBlocks : null,
        autoSolve: forceWin,
        forceWin,
        forceLose,
        forceFinish: (won = true) => (won ? forceWin() : forceLose()),
      });
    }

    // -----------------------------------------------------------------------
    // RENDERERS
    // -----------------------------------------------------------------------

    function renderCodebreaker() {
      const sc = codebreaker.scenario;
      const status = `${sc.title} · Zug ${Math.min(codebreaker.maxRows, codebreaker.rows.length + 1)}/${codebreaker.maxRows}`;
      drawTopBar(ctx, variant, status, elapsedSec, twoPlayer, activeTurn, pMeta, animTime, profImg, false);

      // Upfront Rule / Clue Banner
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
      rr(ctx, 16, 58, CW - 32, 34, 9);
      ctx.fill();
      ctx.strokeStyle = sc.mode === 'C' ? '#facc15' : sc.mode === 'B' ? '#38bdf8' : '#f59e0b';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = sc.mode === 'C' ? '#fde047' : '#bae6fd';
      ctx.font = '800 11.5px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`📌 ${codebreaker.clueText}`, 28, 75.5, CW - 308);

      ctx.fillStyle = sc.mode === 'C' ? '#f59e0b' : sc.mode === 'B' ? '#0284c7' : '#334155';
      rr(ctx, CW - 270, 63, 246, 24, 7);
      ctx.fill();
      ctx.fillStyle = sc.mode === 'C' ? INK : '#f8fafc';
      ctx.font = '900 10.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(sc.badge, CW - 147, 75.5);
      ctx.restore();

      // Left Board: History Rows
      const lx = 16;
      const ly = 98;
      const lw = 486;
      const lh = 366;
      ctx.save();
      ctx.fillStyle = INK;
      rr(ctx, lx + 3, ly + 3, lw, lh, 12);
      ctx.fill();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.93)';
      rr(ctx, lx, ly, lw, lh, 12);
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = INK;
      ctx.stroke();

      const rowH = codebreaker.maxRows === 8 ? 41 : 46;
      const rowGap = 3;
      const slotSpacing = codebreaker.slots === 5 ? 54 : 62;

      for (let r = 0; r < codebreaker.maxRows; r++) {
        const ry = ly + 10 + r * (rowH + rowGap);
        const entry = codebreaker.rows[r];
        const isCurrent = r === codebreaker.rows.length && !finished;

        ctx.fillStyle = entry ? 'rgba(30, 41, 59, 0.95)' : isCurrent ? 'rgba(245, 158, 11, 0.14)' : 'rgba(15, 23, 42, 0.55)';
        rr(ctx, lx + 12, ry, lw - 24, rowH - 2, 8);
        ctx.fill();
        ctx.lineWidth = isCurrent ? 2.2 : 1.4;
        ctx.strokeStyle = isCurrent ? '#f59e0b' : entry ? '#475569' : 'rgba(71,85,105,0.4)';
        ctx.stroke();

        ctx.fillStyle = isCurrent ? '#fde047' : '#94a3b8';
        ctx.font = '900 12px ui-monospace, monospace';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(`#${r + 1}`, lx + 22, ry + (rowH - 2) / 2);

        for (let s = 0; s < codebreaker.slots; s++) {
          const sx = lx + 78 + s * slotSpacing;
          const sy = ry + (rowH - 2) / 2;
          if (entry) {
            drawCodeToken(ctx, entry.guess[s], sx, sy, 15);
          } else {
            ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
            ctx.strokeStyle = isCurrent ? 'rgba(250, 204, 21, 0.45)' : 'rgba(100, 116, 139, 0.35)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(sx, sy, 13, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        }

        // Feedback pegs on right of row
        const pegBaseX = lx + 356;
        const pegY = ry + (rowH - 2) / 2;
        if (entry) {
          const pegs = [];
          for (let i = 0; i < entry.exact; i++) pegs.push('#22c55e');
          for (let i = 0; i < entry.misplaced; i++) pegs.push('#facc15');
          while (pegs.length < codebreaker.slots) pegs.push('#1e293b');

          pegs.forEach((col, pIdx) => {
            const px = pegBaseX + pIdx * 22;
            ctx.fillStyle = col;
            ctx.strokeStyle = INK;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(px, pegY, 7.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          });
        } else if (isCurrent) {
          ctx.fillStyle = '#fde047';
          ctx.font = '800 11px system-ui, sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText('← Aktiver Versuch', pegBaseX - 8, pegY);
        }
      }
      ctx.restore();

      // Right Panel: Active Code Selector + 6-Color Palette + Hint & Submit Buttons
      const rx = 516;
      const ry = 98;
      const rw = 328;
      const rh = 366;
      ctx.save();
      ctx.fillStyle = INK;
      rr(ctx, rx + 3, ry + 3, rw, rh, 12);
      ctx.fill();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
      rr(ctx, rx, ry, rw, rh, 12);
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = INK;
      ctx.stroke();

      ctx.fillStyle = '#facc15';
      ctx.font = '900 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`EINGABE (${codebreaker.slots} POSITIONEN)`, rx + rw / 2, ry + 22);

      // Active slots
      codebreaker.slotRects = [];
      const slotW = codebreaker.slots === 5 ? 54 : 64;
      const slotGap = 6;
      const totalSlotsW = codebreaker.slots * slotW + (codebreaker.slots - 1) * slotGap;
      const startSX = rx + (rw - totalSlotsW) / 2;

      for (let s = 0; s < codebreaker.slots; s++) {
        const bx = startSX + s * (slotW + slotGap);
        const by = ry + 38;
        const bh = 66;
        const isCur = codebreaker.cursor === s;
        const isLock = codebreaker.locked[s];
        codebreaker.slotRects.push({ x: bx, y: by, w: slotW, h: bh });

        ctx.fillStyle = isCur ? '#1e3a5f' : '#1e293b';
        rr(ctx, bx, by, slotW, bh, 10);
        ctx.fill();
        ctx.lineWidth = isCur ? 3.2 : 2;
        ctx.strokeStyle = isCur ? '#fde047' : isLock ? '#22c55e' : '#475569';
        ctx.stroke();

        drawCodeToken(ctx, codebreaker.active[s], bx + slotW / 2, by + 27, 17.5);
        ctx.fillStyle = isLock ? '#4ade80' : '#cbd5e1';
        ctx.font = '800 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(isLock ? 'FIX ✓' : `Pos ${s + 1}`, bx + slotW / 2, by + 56);
      }

      // 6-Element Palette (2 rows × 3 columns)
      ctx.fillStyle = '#94a3b8';
      ctx.font = '800 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('6 ELEMENTE (KLICK ODER TASTEN [1]–[6]):', rx + rw / 2, ry + 124);

      codebreaker.paletteRects = [];
      for (let i = 0; i < 6; i++) {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const pw = 96;
        const ph = 52;
        const px = rx + 14 + col * (pw + 6);
        const py = ry + 136 + row * (ph + 8);
        const tok = CODE_TOKENS[i];
        codebreaker.paletteRects.push({ x: px, y: py, w: pw, h: ph });

        ctx.fillStyle = '#1e293b';
        rr(ctx, px, py, pw, ph, 9);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = tok.color;
        ctx.stroke();

        drawCodeToken(ctx, i, px + 20, py + ph / 2, 14);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#f8fafc';
        ctx.font = '900 10.5px system-ui, sans-serif';
        ctx.fillText(`[${i + 1}] ${tok.short}`, px + 38, py + 19, 53);
        ctx.fillStyle = tok.warm ? '#fdba74' : '#7dd3fc';
        ctx.font = '700 9.5px system-ui, sans-serif';
        ctx.fillText(tok.warm ? 'warm' : 'kühl', px + 38, py + 35);
      }

      // Canvas Hint Button + Submit Button
      codebreaker.hintRect = { x: rx + 14, y: ry + 262, w: rw - 28, h: 36 };
      drawPopButton(ctx, codebreaker.hintRect, '💡 1 Slot enthüllen (-15 % Bonus) [H]', {
        bg: '#fde047',
        fg: INK,
        font: '900 11.5px system-ui, sans-serif',
      });

      codebreaker.submitRect = { x: rx + 14, y: ry + 308, w: rw - 28, h: 44 };
      drawPopButton(ctx, codebreaker.submitRect, '🔓 CODE PRÜFEN [ENTER]', {
        bg: '#10b981',
        fg: '#022c22',
        font: '900 13.5px system-ui, sans-serif',
        glow: '#34d399',
      });

      ctx.restore();

      const foot =
        animTime < pulseMsgUntil && statusMessage
          ? statusMessage
          : 'Grüner Punkt = richtige Farbe am richtigen Platz · Gelber Punkt = richtige Farbe am falschen Platz';
      drawFooterBar(ctx, foot, animTime < pulseMsgUntil ? statusTone : '#cbd5e1');
    }

    function renderLaserMirrors() {
      const p = optics.puzzle;
      const tr = optics.lastTrace || traceOpticsBeam(p, optics.angles);
      const status = `${p.name} · Sensoren: ${tr.hitSensors.size}/${tr.totalSensors} · Kristalle: ${tr.hitCrystals.size}/${tr.totalCrystals}`;
      drawTopBar(ctx, variant, status, elapsedSec, twoPlayer, activeTurn, pMeta, animTime, profImg, tr.solved);

      const gx = optics.gridX;
      const gy = optics.gridY;
      const cs = optics.cellSize;
      const gw = OPTICS_COLS * cs;
      const gh = OPTICS_ROWS * cs;

      // Board frame
      ctx.save();
      ctx.fillStyle = INK;
      rr(ctx, gx - 8 + 4, gy - 8 + 4, gw + 16, gh + 16, 14);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      rr(ctx, gx - 8, gy - 8, gw + 16, gh + 16, 14);
      ctx.fill();
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = tr.solved ? '#34d399' : '#22d3ee';
      ctx.stroke();
      ctx.restore();

      // Grid cells
      for (let r = 0; r < OPTICS_ROWS; r++) {
        for (let c = 0; c < OPTICS_COLS; c++) {
          const cx = gx + c * cs;
          const cy = gy + r * cs;
          ctx.fillStyle = (c + r) % 2 === 0 ? '#16243a' : '#121f33';
          ctx.fillRect(cx, cy, cs, cs);
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
          ctx.lineWidth = 1;
          ctx.strokeRect(cx, cy, cs, cs);
        }
      }

      // Emitter on left wall
      const ex = gx - 24;
      const ey = gy + (p.emitterRow + 0.5) * cs;
      ctx.save();
      ctx.fillStyle = INK;
      rr(ctx, ex - 22 + 2, ey - 17 + 2, 36, 34, 8);
      ctx.fill();
      ctx.fillStyle = '#0284c7';
      rr(ctx, ex - 22, ey - 17, 36, 34, 8);
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = '#e0f2fe';
      ctx.font = '900 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('LASER', ex - 4, ey);
      ctx.restore();

      // Sensors (supports 1 or 2+ sensors, color-matched!)
      (p.sensors || []).forEach((sn, sIdx) => {
        ctx.save();
        let sx = gx + gw + 19;
        let sy = gy + (sn.row + 0.5) * cs;
        if (sn.side === 'bottom') {
          sx = gx + (sn.col + 0.5) * cs;
          sy = gy + gh + 19;
        } else if (sn.side === 'top') {
          sx = gx + (sn.col + 0.5) * cs;
          sy = gy - 19;
        } else if (sn.side === 'left') {
          sx = gx - 22;
          sy = gy + (sn.row + 0.5) * cs;
        }
        const hit = tr.hitSensors.has(sIdx);
        const reqHex = sn.color ? BEAM_COLOR_HEX[sn.color] : '#34d399';
        ctx.fillStyle = hit ? reqHex : '#1e293b';
        ctx.strokeStyle = sn.color ? reqHex : hit ? '#ecfdf5' : '#94a3b8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sx, sy, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = hit ? INK : '#f8fafc';
        ctx.font = '900 8.5px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const lbl = hit ? 'AN ✓' : sn.color ? BEAM_COLOR_LABELS[sn.color].toUpperCase() : 'ZIEL';
        ctx.fillText(lbl, sx, sy + 0.5);
        ctx.restore();
      });

      // Solid Lab Blocks
      (p.blocks || []).forEach((b) => {
        const bx = gx + b.c * cs + 6;
        const by = gy + b.r * cs + 6;
        const bw = cs - 12;
        ctx.save();
        ctx.fillStyle = '#090d16';
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2.6;
        rr(ctx, bx, by, bw, bw, 8);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bx + 10, by + 10);
        ctx.lineTo(bx + bw - 10, by + bw - 10);
        ctx.moveTo(bx + bw - 10, by + 10);
        ctx.lineTo(bx + 10, by + bw - 10);
        ctx.stroke();
        ctx.restore();
      });

      // Color Filters
      (p.filters || []).forEach((f) => {
        const cx = gx + (f.c + 0.5) * cs;
        const cy = gy + (f.r + 0.5) * cs;
        const hex = BEAM_COLOR_HEX[f.color] || '#fb7185';
        ctx.save();
        ctx.fillStyle = hex;
        ctx.globalAlpha = 0.28;
        rr(ctx, cx - 22, cy - 22, 44, 44, 10);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = hex;
        ctx.lineWidth = 2.8;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 9px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`FILTER`, cx, cy - 5);
        ctx.fillStyle = hex;
        ctx.fillText(BEAM_COLOR_LABELS[f.color].toUpperCase(), cx, cy + 7);
        ctx.restore();
      });

      // Phase Portals (A <-> A)
      (p.portals || []).forEach((ptl) => {
        [ptl.a, ptl.b].forEach((node) => {
          const cx = gx + (node.c + 0.5) * cs;
          const cy = gy + (node.r + 0.5) * cs;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 3.2;
          ctx.setLineDash([6, 4]);
          ctx.lineDashOffset = -animTime * 24;
          ctx.beginPath();
          ctx.arc(0, 0, 22, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
          ctx.beginPath();
          ctx.arc(0, 0, 17, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fde047';
          ctx.font = '900 13px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${ptl.label}↔`, 0, 1);
          ctx.restore();
        });
      });

      // Multi-branch Glowing Laser Beams
      tr.segments.forEach((seg) => {
        const bHex = BEAM_COLOR_HEX[seg.color] || '#22d3ee';
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const traceSeg = () => {
          ctx.beginPath();
          seg.points.forEach((pt, idx) => {
            const px = gx + pt.x * cs;
            const py = gy + pt.y * cs;
            idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
          });
        };
        traceSeg();
        ctx.strokeStyle = bHex;
        ctx.globalAlpha = 0.32;
        ctx.lineWidth = 13;
        ctx.stroke();

        ctx.globalAlpha = 1;
        traceSeg();
        ctx.strokeStyle = bHex;
        ctx.lineWidth = 4.2;
        ctx.stroke();

        traceSeg();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.setLineDash([7, 13]);
        ctx.lineDashOffset = -animTime * 78;
        ctx.stroke();
        ctx.restore();
      });

      // Heart-Crystals
      (p.crystals || []).forEach((cr, idx) => {
        const cx = gx + (cr.c + 0.5) * cs;
        const cy = gy + (cr.r + 0.5) * cs;
        const lit = tr.hitCrystals.has(idx);
        ctx.save();
        if (lit) {
          const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 28);
          g.addColorStop(0, 'rgba(244, 114, 182, 0.8)');
          g.addColorStop(1, 'rgba(244, 114, 182, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(cx, cy, 28, 0, Math.PI * 2);
          ctx.fill();
        }
        drawHeart(ctx, cx, cy + 2, 13 + (lit ? Math.sin(animTime * 7) * 1.4 : 0), lit ? '#fb7185' : '#64748b');
        ctx.restore();
      });

      // Rotatable 45° Mirrors & Strahlteiler-Prismen (┬)
      p.mirrors.forEach((m, idx) => {
        const cx = gx + (m.c + 0.5) * cs;
        const cy = gy + (m.r + 0.5) * cs;
        const angle = optics.angles[idx];
        const isSplitter = Boolean(m.splitter);
        const isHint = optics.hintMirrorIdx === idx;

        ctx.save();
        ctx.translate(cx, cy);
        if (isHint) {
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 3.2;
          rr(ctx, -cs * 0.44, -cs * 0.44, cs * 0.88, cs * 0.88, 9);
          ctx.stroke();
        }
        if (isSplitter) {
          // Half-silvered prism cube frame
          ctx.fillStyle = 'rgba(236, 72, 153, 0.18)';
          ctx.strokeStyle = '#f472b6';
          ctx.lineWidth = 2.2;
          rr(ctx, -21, -21, 42, 42, 7);
          ctx.fill();
          ctx.stroke();
        }
        ctx.rotate(angle === '/' ? -Math.PI / 4 : Math.PI / 4);
        ctx.fillStyle = INK;
        rr(ctx, -25, -6, 50, 12, 4);
        ctx.fill();
        ctx.fillStyle = isSplitter ? '#fbcfe8' : '#e0f2fe';
        rr(ctx, -22, -3.5, 44, 7, 3);
        ctx.fill();
        ctx.strokeStyle = isSplitter ? '#ec4899' : '#38bdf8';
        ctx.lineWidth = 1.6;
        if (isSplitter) ctx.setLineDash([5, 3]);
        ctx.stroke();
        ctx.restore();

        if (isSplitter) {
          ctx.save();
          ctx.fillStyle = '#fde047';
          ctx.font = '900 10px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('┬ TEILER', cx, cy + 25);
          ctx.restore();
        }
      });

      // Cursor highlight
      ctx.save();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3.2;
      rr(ctx, gx + optics.cursorC * cs + 2, gy + optics.cursorR * cs + 2, cs - 4, cs - 4, 8);
      ctx.stroke();
      ctx.restore();

      // Right Legend Panel
      const lx = 560;
      const ly = 68;
      const lw = 282;
      const lh = 390;
      ctx.save();
      ctx.fillStyle = INK;
      rr(ctx, lx + 4, ly + 4, lw, lh, 14);
      ctx.fill();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
      rr(ctx, lx, ly, lw, lh, 14);
      ctx.fill();
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = INK;
      ctx.stroke();

      ctx.fillStyle = '#22d3ee';
      ctx.font = '900 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(p.name, lx + lw / 2, ly + 24);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '800 11px system-ui, sans-serif';
      ctx.fillText(`Optikbank ${optics.levelIndex + 1} von ${LASER_PUZZLES.length}`, lx + lw / 2, ly + 42);

      const splitterCount = p.mirrors.filter((m) => m.splitter).length;
      const items = [
        { k: 'Ziel-Sensoren', v: `${tr.hitSensors.size} / ${tr.totalSensors} aktiv`, ok: tr.hitSensors.size === tr.totalSensors },
        { k: 'Herz-Kristalle', v: `${tr.hitCrystals.size} / ${tr.totalCrystals} beleuchtet`, ok: tr.hitCrystals.size === tr.totalCrystals },
        {
          k: 'Spezial-Optik auf Bank',
          v:
            [
              splitterCount > 0 ? `${splitterCount}× Strahlteiler (┬)` : '',
              (p.portals || []).length > 0 ? 'Portal A↔A' : '',
              (p.filters || []).length > 0 ? `${p.filters.length}× Farbfilter` : '',
            ]
              .filter(Boolean)
              .join(' · ') || 'Klassische 45°-Spiegel',
          ok: true,
        },
      ];
      items.forEach((it, idx) => {
        const iy = ly + 58 + idx * 54;
        ctx.fillStyle = '#1e293b';
        rr(ctx, lx + 14, iy, lw - 28, 44, 9);
        ctx.fill();
        ctx.strokeStyle = it.ok ? '#34d399' : '#334155';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.textAlign = 'left';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '800 10.5px system-ui, sans-serif';
        ctx.fillText(it.k, lx + 24, iy + 15);
        ctx.fillStyle = it.ok ? '#6ee7b7' : '#f8fafc';
        ctx.font = '900 12px system-ui, sans-serif';
        ctx.fillText(it.v, lx + 24, iy + 32);
      });

      // Optics mini-guide
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.textAlign = 'left';
      const guide = [
        '• Spiegel (/ \\): reflektiert 90°',
        '• Strahlteiler (┬): teilt in 2 Strahlen',
        '  (1× geradeaus + 1× 90° reflektiert!)',
        '• Portal (A↔A): Beamt Strahl weiter',
        '• Farbfilter: Färbt Strahl für Zielsensor',
      ];
      guide.forEach((ln, gIdx) => {
        ctx.fillText(ln, lx + 18, ly + 238 + gIdx * 18);
      });

      ctx.fillStyle = '#fde047';
      ctx.font = '800 11.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Klick oder SPACE/ENTER zum Drehen!', lx + lw / 2, ly + 350);
      ctx.fillStyle = '#38bdf8';
      ctx.fillText('💡 [H] richtet 1 Bauteil exakt aus', lx + lw / 2, ly + 370);
      ctx.restore();

      const foot =
        animTime < pulseMsgUntil && statusMessage
          ? statusMessage
          : 'Tipp: Strahlteiler (┬) beleuchten zwei Ziel-Sensoren gleichzeitig!';
      drawFooterBar(ctx, foot, animTime < pulseMsgUntil ? statusTone : '#cbd5e1');
    }

    function renderAudimaxAlibi() {
      const cur = audimax.current;
      const cDef = cur.caseDef;
      const rule = AUDIMAX_RULES[cDef.ruleId];
      const n = cDef.suspects.length;
      const status = `Fall ${audimax.stageIdx + 1}/2 · ${cDef.title}`;
      drawTopBar(ctx, variant, status, elapsedSec, twoPlayer, activeTurn, pMeta, animTime, profImg, audimax.betweenCasesBanner);

      // Top Rule Banner
      ctx.save();
      ctx.fillStyle = '#1e1b4b';
      rr(ctx, 16, 58, CW - 32, 38, 10);
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = '#f43f5e';
      ctx.stroke();

      ctx.fillStyle = '#fde047';
      ctx.font = '900 13px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(rule.banner, 28, 77);

      ctx.fillStyle = '#0f172a';
      rr(ctx, CW - 146, 64, 118, 26, 7);
      ctx.fill();
      ctx.fillStyle = '#fda4af';
      ctx.font = '900 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`Versuche: ${'❤️'.repeat(audimax.triesLeft)}`, CW - 87, 77.5);
      ctx.restore();

      // Suspect Cards Grid (3 or 4 columns)
      audimax.cardRects = [];
      audimax.noteRects = [];
      audimax.accuseRects = [];

      const gap = n === 4 ? 10 : 16;
      const totalPad = 32;
      const cardW = Math.floor((CW - totalPad - gap * (n - 1)) / n);
      const cardY = 104;
      const cardH = cur.hintShown || audimax.betweenCasesBanner ? 314 : 352;

      const noteMeta = [
        { label: '🤔 Notiz: Offen', bg: '#1e293b', fg: '#cbd5e1', border: '#475569' },
        { label: '✅ Sagt Wahrheit', bg: '#065f46', fg: '#ecfdf5', border: '#34d399' },
        { label: '❌ Lügt', bg: '#7f1d1d', fg: '#fee2e2', border: '#f87171' },
      ];

      cDef.suspects.forEach((sus, idx) => {
        const ch = TUM_CHARACTER_CAST[sus.charId];
        const cx = 16 + idx * (cardW + gap);
        const isSel = audimax.selectedSuspect === idx;
        const isElim = cur.eliminated.has(idx);
        const cardRect = { x: cx, y: cardY, w: cardW, h: cardH };
        audimax.cardRects.push(cardRect);

        ctx.save();
        if (isElim) ctx.globalAlpha = 0.52;

        // Card Ink Shadow & Body
        ctx.fillStyle = INK;
        rr(ctx, cx + 3.5, cardY + 3.5, cardW, cardH, 13);
        ctx.fill();

        ctx.fillStyle = isSel ? '#172554' : '#0f172a';
        rr(ctx, cx, cardY, cardW, cardH, 13);
        ctx.fill();
        ctx.lineWidth = isSel ? 3.4 : 2.4;
        ctx.strokeStyle = isSel ? '#fde047' : '#334155';
        ctx.stroke();

        // Key index badge [1..4]
        ctx.fillStyle = isSel ? '#fde047' : '#1e293b';
        rr(ctx, cx + 10, cardY + 10, 26, 22, 6);
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.fillStyle = isSel ? INK : '#cbd5e1';
        ctx.font = '900 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(idx + 1), cx + 23, cardY + 21.5);

        // Stylized Pop-Art Portrait + Name & Role
        const pRad = n === 4 ? 26 : 30;
        drawSuspectPortrait(ctx, ch, cx + cardW / 2, cardY + 42, pRad, isSel);

        ctx.fillStyle = '#f8fafc';
        ctx.font = '900 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ch.name, cx + cardW / 2, cardY + 86);
        ctx.fillStyle = ch.bg;
        ctx.font = '800 11px system-ui, sans-serif';
        ctx.fillText(ch.role, cx + cardW / 2, cardY + 102);

        // Speech Bubble with thick Pop-Art border
        const bx = cx + 10;
        const by = cardY + 116;
        const bw = cardW - 20;
        const bh = cardH - 210;

        ctx.fillStyle = '#fffbeb';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        rr(ctx, bx, by, bw, bh, 11);
        ctx.fill();
        ctx.stroke();

        // Bubble pointer triangle pointing up to portrait
        ctx.beginPath();
        ctx.moveTo(cx + cardW / 2 - 7, by);
        ctx.lineTo(cx + cardW / 2, by - 8);
        ctx.lineTo(cx + cardW / 2 + 7, by);
        ctx.closePath();
        ctx.fillStyle = '#fffbeb';
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = INK;
        ctx.font = n === 4 ? '700 11.5px system-ui, sans-serif' : '700 12.5px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const lines = wrapLines(ctx, sus.quote, bw - 16);
        const lineH = n === 4 ? 15.5 : 17;
        const startLY = by + bh / 2 - ((lines.length - 1) * lineH) / 2;
        lines.forEach((ln, lIdx) => {
          ctx.fillText(ln, bx + bw / 2, startLY + lIdx * lineH);
        });

        // Personal Notepad Toggle Button
        const nm = noteMeta[cur.notes[idx]];
        const noteRect = { x: cx + 10, y: cardY + cardH - 84, w: cardW - 20, h: 32 };
        audimax.noteRects.push(noteRect);
        drawPopButton(ctx, noteRect, nm.label, {
          bg: nm.bg,
          fg: nm.fg,
          border: nm.border,
          font: '800 11px system-ui, sans-serif',
          radius: 8,
        });

        // Accuse Action Button
        const accRect = { x: cx + 10, y: cardY + cardH - 44, w: cardW - 20, h: 34 };
        audimax.accuseRects.push(accRect);
        drawPopButton(ctx, accRect, isElim ? 'Entlastet ✓' : '🚨 Überführen!', {
          bg: isElim ? '#334155' : '#f43f5e',
          fg: '#ffffff',
          disabled: isElim,
          font: '900 12px system-ui, sans-serif',
          radius: 8,
          glow: isSel && !isElim ? '#fb7185' : null,
        });

        ctx.restore();
      });

      // Deduction Hint or Between-Case Proof Strip
      if (audimax.betweenCasesBanner) {
        ctx.save();
        ctx.fillStyle = '#064e3b';
        rr(ctx, 16, 426, CW - 32, 38, 10);
        ctx.fill();
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.fillStyle = '#ecfdf5';
        ctx.font = '800 11.5px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const shortProof = cur.proofText.length > 86 ? `${cur.proofText.slice(0, 85)}…` : cur.proofText;
        ctx.fillText(`✅ ${shortProof}`, 28, 445);

        audimax.nextCaseRect = { x: CW - 208, y: 431, w: 182, h: 28 };
        drawPopButton(ctx, audimax.nextCaseRect, 'Weiter zu Fall 2/2 [ENTER] ▶', {
          bg: '#fde047',
          fg: INK,
          font: '900 11px system-ui, sans-serif',
          radius: 7,
        });
        ctx.restore();
      } else if (cur.hintShown) {
        ctx.save();
        ctx.fillStyle = 'rgba(30, 41, 59, 0.96)';
        rr(ctx, 16, 426, CW - 32, 38, 10);
        ctx.fill();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#fde68a';
        ctx.font = '800 11.5px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`💡 ${cDef.hint}`, CW / 2, 445);
        ctx.restore();
      }

      const foot =
        animTime < pulseMsgUntil && statusMessage
          ? statusMessage
          : '◀/▶ oder [1–4] Person wählen · [SPACE] / [W/S] Notiz umschalten · [ENTER] Überführen · [H] Logik-Tipp';
      drawFooterBar(ctx, foot, animTime < pulseMsgUntil ? statusTone : '#cbd5e1');
    }

    function renderVoxelProjections() {
      const cmp = voxel.comparison;
      const curBlocks = cmp.playerSil.blockCount;
      const status = `${voxel.structure.name} · Blöcke: ${curBlocks} (Optimal: ${voxel.optimalBlocks}) · Ansicht: ${voxel.rot * 90}°`;
      drawTopBar(ctx, variant, status, elapsedSec, twoPlayer, activeTurn, pMeta, animTime, profImg, cmp.allMatched);

      // LEFT PANEL: 3 Orthographic Target Silhouettes
      const lx = 16;
      const ly = 60;
      const lw = 312;
      const lh = 404;
      ctx.save();
      ctx.fillStyle = INK;
      rr(ctx, lx + 3.5, ly + 3.5, lw, lh, 13);
      ctx.fill();
      ctx.fillStyle = 'rgba(12, 24, 44, 0.96)';
      rr(ctx, lx, ly, lw, lh, 13);
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = cmp.allMatched ? '#34d399' : '#38bdf8';
      ctx.stroke();

      ctx.fillStyle = '#38bdf8';
      ctx.font = '900 12.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('📐 ZIEL-SCHATTENRISSE (BAUPLAN)', lx + lw / 2, ly + 20);

      const cell = 24;
      const drawOrthoGrid = (ox, oy, title, subAxis, isFilledFn, isPlayerFilledFn, colChecks, allOk, accentCol) => {
        ctx.save();
        ctx.fillStyle = allOk ? '#34d399' : '#f8fafc';
        ctx.font = '900 11px system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`${title} ${allOk ? '✓' : ''}`, ox, oy - 14);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 9.5px system-ui, sans-serif';
        ctx.fillText(subAxis, ox, oy - 3);

        for (let gr = 0; gr < 3; gr++) {
          for (let gc = 0; gc < 3; gc++) {
            const x = ox + gc * (cell + 3);
            const y = oy + gr * (cell + 3);
            const want = isFilledFn(gr, gc);
            const have = isPlayerFilledFn(gr, gc);
            ctx.fillStyle = want
              ? have
                ? accentCol
                : 'rgba(56, 189, 248, 0.28)'
              : have
                ? 'rgba(244, 63, 94, 0.45)'
                : '#091220';
            rr(ctx, x, y, cell, cell, 4);
            ctx.fill();
            ctx.lineWidth = want ? 2 : 1.2;
            ctx.strokeStyle = want ? (have ? '#ecfdf5' : accentCol) : have ? '#fb7185' : 'rgba(148,163,184,0.22)';
            ctx.stroke();

            if (want && !have) {
              // Crisp blueprint target cross
              ctx.fillStyle = accentCol;
              ctx.beginPath();
              ctx.arc(x + cell / 2, y + cell / 2, 3, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }

        // Column match ticks underneath
        for (let gc = 0; gc < 3; gc++) {
          const ok = colChecks[gc];
          ctx.fillStyle = ok ? '#34d399' : '#64748b';
          ctx.font = '900 10.5px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(ok ? '✓' : '·', ox + gc * (cell + 3) + cell / 2, oy + 3 * (cell + 3) + 9);
        }
        ctx.restore();
      };

      // 1. Draufsicht (Von Oben) - top centered or top-left with legend
      drawOrthoGrid(
        lx + 18,
        ly + 52,
        '1. DRAUFSICHT',
        'Von Oben (L → R, Hinten ↑ Vorne ↓)',
        (r, c) => voxel.targetSil.top[r][c] === 1,
        (r, c) => cmp.playerSil.top[r][c] === 1,
        cmp.topColMatch,
        cmp.topAll,
        '#10b981'
      );

      // Row checks on right of Draufsicht
      const rowLabels = ['H', 'M', 'V'];
      for (let r = 0; r < 3; r++) {
        const ok = cmp.topRowMatch[r];
        ctx.fillStyle = ok ? '#34d399' : '#94a3b8';
        ctx.font = '800 10px ui-monospace, monospace';
        ctx.textAlign = 'left';
        ctx.fillText(`${rowLabels[r]} ${ok ? '✓' : ''}`, lx + 104, ly + 66 + r * 27);
      }

      // Optimal block counter card next to Draufsicht
      ctx.fillStyle = '#1e293b';
      rr(ctx, lx + 144, ly + 48, 152, 86, 10);
      ctx.fill();
      ctx.strokeStyle = curBlocks <= voxel.optimalBlocks && cmp.allMatched ? '#34d399' : '#475569';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.font = '800 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('BAUSTEIN-ZÄHLER', lx + 220, ly + 65);
      ctx.fillStyle = curBlocks > voxel.optimalBlocks ? '#fde047' : '#f8fafc';
      ctx.font = '900 18px ui-monospace, monospace';
      ctx.fillText(`${curBlocks} / ${voxel.optimalBlocks}`, lx + 220, ly + 90);
      ctx.fillStyle = '#6ee7b7';
      ctx.font = '700 9.5px system-ui, sans-serif';
      ctx.fillText(`Optimal: ${voxel.optimalBlocks} Blöcke`, lx + 220, ly + 112);

      // 2. Vorderansicht (Von Vorne) - bottom left
      drawOrthoGrid(
        lx + 18,
        ly + 190,
        '2. VORDERANSICHT',
        'Von Vorne ↙ (L · M · R)',
        (gr, gc) => voxel.targetSil.front[gc] >= 3 - gr,
        (gr, gc) => cmp.playerSil.front[gc] >= 3 - gr,
        cmp.frontColMatch,
        cmp.frontAll,
        '#f59e0b'
      );
      ['L', 'M', 'R'].forEach((lb, i) => {
        ctx.fillStyle = '#94a3b8';
        ctx.font = '800 9.5px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(lb, lx + 18 + i * 27 + 12, ly + 292);
      });

      // 3. Seitenansicht (Von Rechts) - bottom right
      drawOrthoGrid(
        lx + 168,
        ly + 190,
        '3. SEITENANSICHT',
        'Von Rechts ↘ (V · M · H)',
        (gr, gc) => voxel.targetSil.side[gc] >= 3 - gr,
        (gr, gc) => cmp.playerSil.side[gc] >= 3 - gr,
        cmp.sideColMatch,
        cmp.sideAll,
        '#38bdf8'
      );
      ['V', 'M', 'H'].forEach((lb, i) => {
        ctx.fillStyle = '#94a3b8';
        ctx.font = '800 9.5px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(lb, lx + 168 + i * 27 + 12, ly + 292);
      });

      // Match summary bar at bottom of left panel
      const matchedViews = [cmp.topAll, cmp.frontAll, cmp.sideAll].filter(Boolean).length;
      ctx.fillStyle = matchedViews === 3 ? '#064e3b' : '#1e293b';
      rr(ctx, lx + 14, ly + 312, lw - 28, 78, 10);
      ctx.fill();
      ctx.strokeStyle = matchedViews === 3 ? '#34d399' : '#334155';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = '900 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`Ansichten erfüllt: ${matchedViews} / 3`, lx + lw / 2, ly + 332);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 10.5px system-ui, sans-serif';
      ctx.fillText(voxel.structure.subtitle, lx + lw / 2, ly + 352);
      ctx.fillStyle = '#fde047';
      ctx.font = '800 10.5px system-ui, sans-serif';
      ctx.fillText('Tipp: Gepunktet = fehlt · Rot = zu viel!', lx + lw / 2, ly + 372);
      ctx.restore();

      // RIGHT PANEL: Interactive 3D Isometric 3×3 Builder
      const rx = 342;
      const ry = 60;
      const rw = 502;
      const rh = 404;
      ctx.save();
      ctx.fillStyle = INK;
      rr(ctx, rx + 3.5, ry + 3.5, rw, rh, 13);
      ctx.fill();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
      rr(ctx, rx, ry, rw, rh, 13);
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = cmp.allMatched ? '#34d399' : INK;
      ctx.stroke();

      // Header inside 3D stage
      ctx.fillStyle = '#10b981';
      ctx.font = '900 13px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`🏛️ 3D-BAUPLATTE · ${voxel.structure.name.toUpperCase()}`, rx + 16, ry + 23);

      // On-canvas camera rotation buttons
      voxel.btnRotL = { x: rx + rw - 170, y: ry + 9, w: 74, h: 26 };
      voxel.btnRotR = { x: rx + rw - 88, y: ry + 9, w: 74, h: 26 };
      drawPopButton(ctx, voxel.btnRotL, '↺ [Q] -90°', { bg: '#1e293b', fg: '#38bdf8', border: '#38bdf8', font: '900 10.5px system-ui, sans-serif', radius: 7 });
      drawPopButton(ctx, voxel.btnRotR, '[E] +90° ↻', { bg: '#1e293b', fg: '#38bdf8', border: '#38bdf8', font: '900 10.5px system-ui, sans-serif', radius: 7 });

      // Isometric Projection Math
      const originX = rx + rw / 2;
      const originY = ry + 158;
      const tw = 56; // half tile width
      const th = 29; // half tile height
      const bh = 34; // vertical height per block tier

      const toRotUV = (r, c) => {
        if (voxel.rot === 0) return { u: c, v: r };
        if (voxel.rot === 1) return { u: 2 - r, v: c };
        if (voxel.rot === 2) return { u: 2 - c, v: 2 - r };
        return { u: r, v: 2 - c };
      };

      const isoPt = (u, v, z = 0) => ({
        x: originX + (u - v) * tw,
        y: originY + (u + v) * th - z * bh,
      });

      // Base foundation plinth under the 3x3 grid
      const pTop = isoPt(0, 0, 0);
      const pRight = isoPt(3, 0, 0);
      const pBot = isoPt(3, 3, 0);
      const pLeft = isoPt(0, 3, 0);
      const plinthDrop = 14;

      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(pLeft.x, pLeft.y);
      ctx.lineTo(pBot.x, pBot.y);
      ctx.lineTo(pBot.x, pBot.y + plinthDrop);
      ctx.lineTo(pLeft.x, pLeft.y + plinthDrop);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(pBot.x, pBot.y);
      ctx.lineTo(pRight.x, pRight.y);
      ctx.lineTo(pRight.x, pRight.y + plinthDrop);
      ctx.lineTo(pBot.x, pBot.y + plinthDrop);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Dynamic Orientation Labels ("Vorne ↙" & "Rechts ↘" rotating with camera!)
      const frontArrows = ['Vorne ↙', 'Vorne ↖', 'Vorne ↗', 'Vorne ↘'];
      const rightArrows = ['Rechts ↘', 'Rechts ↙', 'Rechts ↖', 'Rechts ↗'];
      // World Front edge midpoint is (r=3, c=1.5); World Right edge midpoint is (r=1.5, c=3)
      const worldToUVContinuous = (wr, wc) => {
        if (voxel.rot === 0) return { u: wc, v: wr };
        if (voxel.rot === 1) return { u: 3 - wr, v: wc };
        if (voxel.rot === 2) return { u: 3 - wc, v: 3 - wr };
        return { u: wr, v: 3 - wc };
      };
      const fUV = worldToUVContinuous(3.42, 1.5);
      const rUV = worldToUVContinuous(1.5, 3.42);
      const fPos = isoPt(fUV.u, fUV.v, -0.1);
      const rPos = isoPt(rUV.u, rUV.v, -0.1);

      const drawAxisPill = (pt, text, bg, fg) => {
        ctx.save();
        ctx.font = '900 11px system-ui, sans-serif';
        const w = ctx.measureText(text).width + 16;
        ctx.fillStyle = INK;
        rr(ctx, pt.x - w / 2 + 2, pt.y - 11 + 2, w, 22, 7);
        ctx.fill();
        ctx.fillStyle = bg;
        rr(ctx, pt.x - w / 2, pt.y - 11, w, 22, 7);
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = fg;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, pt.x, pt.y + 0.5);
        ctx.restore();
      };
      drawAxisPill(fPos, frontArrows[voxel.rot], '#f59e0b', INK);
      drawAxisPill(rPos, rightArrows[voxel.rot], '#38bdf8', INK);

      // Sort 9 cells back-to-front by (u + v)
      const cells = [];
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          const { u, v } = toRotUV(r, c);
          cells.push({ r, c, u, v, depth: u + v });
        }
      }
      cells.sort((a, b) => a.depth - b.depth || a.u - b.u);

      const tierPalettes = [
        // z=0 (Tier 1: Sandstone / Terracotta Gold)
        { top: '#fbbf24', left: '#d97706', right: '#b45309', win: '#fef3c7' },
        // z=1 (Tier 2: Sky / Cyan Architectural Glass)
        { top: '#38bdf8', left: '#0284c7', right: '#0369a1', win: '#e0f2fe' },
        // z=2 (Tier 3: Mint / Emerald Crown)
        { top: '#34d399', left: '#059669', right: '#047857', win: '#ecfdf5' },
      ];

      const drawOrderPolys = [];

      cells.forEach(({ r, c, u, v }) => {
        const h = voxel.grid[r][c];
        const isCur = voxel.cursorR === r && voxel.cursorC === c;
        const isHov = voxel.hoverR === r && voxel.hoverC === c;
        const isHelp = voxel.helperCells.has(`${r},${c}`);

        // Base tile corners
        const b0 = isoPt(u, v, 0);
        const b1 = isoPt(u + 1, v, 0);
        const b2 = isoPt(u + 1, v + 1, 0);
        const b3 = isoPt(u, v + 1, 0);

        ctx.fillStyle = isCur ? '#1e3a5f' : (r + c) % 2 === 0 ? '#24344d' : '#1c2a40';
        ctx.strokeStyle = isCur ? '#fde047' : 'rgba(148, 163, 184, 0.4)';
        ctx.lineWidth = isCur ? 2.8 : 1.5;
        ctx.beginPath();
        ctx.moveTo(b0.x, b0.y);
        ctx.lineTo(b1.x, b1.y);
        ctx.lineTo(b2.x, b2.y);
        ctx.lineTo(b3.x, b3.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        if (h === 0) {
          // Subtle height '0' dot on empty tile
          const mid = isoPt(u + 0.5, v + 0.5, 0);
          ctx.fillStyle = isCur ? '#fde047' : 'rgba(148,163,184,0.45)';
          ctx.font = '800 10px ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(isHelp ? '0✓' : '0', mid.x, mid.y);
          drawOrderPolys.push({ r, c, poly: [b0, b1, b2, b3] });
        } else {
          // Draw stacked 3D isometric blocks z = 0 .. h-1
          for (let z = 0; z < h; z++) {
            const pal = tierPalettes[z] || tierPalettes[2];
            const t0 = isoPt(u, v, z + 1);
            const t1 = isoPt(u + 1, v, z + 1);
            const t2 = isoPt(u + 1, v + 1, z + 1);
            const t3 = isoPt(u, v + 1, z + 1);
            const d1 = isoPt(u + 1, v, z);
            const d2 = isoPt(u + 1, v + 1, z);
            const d3 = isoPt(u, v + 1, z);

            // Left visible face (t3 -> t2 -> d2 -> d3)
            ctx.fillStyle = pal.left;
            ctx.strokeStyle = INK;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(t3.x, t3.y);
            ctx.lineTo(t2.x, t2.y);
            ctx.lineTo(d2.x, d2.y);
            ctx.lineTo(d3.x, d3.y);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Right visible face (t2 -> t1 -> d1 -> d2)
            ctx.fillStyle = pal.right;
            ctx.beginPath();
            ctx.moveTo(t2.x, t2.y);
            ctx.lineTo(t1.x, t1.y);
            ctx.lineTo(d1.x, d1.y);
            ctx.lineTo(d2.x, d2.y);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Architectural window slit accents on faces
            const wl = isoPt(u + 0.5, v + 1, z + 0.55);
            const wr = isoPt(u + 1, v + 0.5, z + 0.55);
            ctx.fillStyle = pal.win;
            ctx.globalAlpha = 0.65;
            ctx.beginPath();
            ctx.arc(wl.x, wl.y, 3.2, 0, Math.PI * 2);
            ctx.arc(wr.x, wr.y, 3.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;

            // Top face (t0 -> t1 -> t2 -> t3)
            ctx.fillStyle = pal.top;
            ctx.beginPath();
            ctx.moveTo(t0.x, t0.y);
            ctx.lineTo(t1.x, t1.y);
            ctx.lineTo(t2.x, t2.y);
            ctx.lineTo(t3.x, t3.y);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            if (z === h - 1) {
              const topMid = isoPt(u + 0.5, v + 0.5, h);
              ctx.fillStyle = INK;
              ctx.font = '900 12px ui-monospace, monospace';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(isHelp ? `${h}★` : String(h), topMid.x, topMid.y);
            }
          }

          // Full 6-vertex prism silhouette polygon for crisp mouse hit testing!
          const top0 = isoPt(u, v, h);
          const top1 = isoPt(u + 1, v, h);
          const top3 = isoPt(u, v + 1, h);
          drawOrderPolys.push({ r, c, poly: [top0, top1, b1, b2, b3, top3] });
        }

        // Cursor / Hover glowing roof rim
        if (isCur || isHov) {
          const ct0 = isoPt(u, v, h);
          const ct1 = isoPt(u + 1, v, h);
          const ct2 = isoPt(u + 1, v + 1, h);
          const ct3 = isoPt(u, v + 1, h);
          ctx.save();
          ctx.strokeStyle = isCur ? '#fde047' : '#ffffff';
          ctx.lineWidth = isCur ? 3.4 : 2;
          ctx.beginPath();
          ctx.moveTo(ct0.x, ct0.y);
          ctx.lineTo(ct1.x, ct1.y);
          ctx.lineTo(ct2.x, ct2.y);
          ctx.lineTo(ct3.x, ct3.y);
          ctx.closePath();
          ctx.stroke();
          ctx.restore();
        }
      });

      // Store in reverse (front-to-back) so mouse clicks hit foreground towers first
      voxel.hitPolys = drawOrderPolys.reverse();

      // Quick action buttons at bottom of 3D panel for mouse/touch convenience
      const curH = voxel.grid[voxel.cursorR][voxel.cursorC];
      voxel.btnAdd = { x: rx + 16, y: ry + rh - 44, w: 162, h: 32 };
      voxel.btnSub = { x: rx + 186, y: ry + rh - 44, w: 158, h: 32 };
      voxel.btnReset = { x: rx + 352, y: ry + rh - 44, w: 134, h: 32 };
      drawPopButton(ctx, voxel.btnAdd, `➕ Stapeln (${curH}→${Math.min(3, curH + 1)}) [SPACE]`, {
        bg: '#10b981',
        fg: '#022c22',
        disabled: curH >= 3,
        font: '900 11px system-ui, sans-serif',
        radius: 8,
      });
      drawPopButton(ctx, voxel.btnSub, `➖ Abtragen [X / Rechtsklick]`, {
        bg: '#f43f5e',
        fg: '#ffffff',
        disabled: curH <= 0,
        font: '900 11px system-ui, sans-serif',
        radius: 8,
      });
      drawPopButton(ctx, voxel.btnReset, '🧹 Reset [R]', {
        bg: '#334155',
        fg: '#f8fafc',
        font: '900 11px system-ui, sans-serif',
        radius: 8,
      });

      ctx.restore();

      const foot =
        animTime < pulseMsgUntil && statusMessage
          ? statusMessage
          : 'Linksklick / [SPACE] stapelt (0→3) · Rechtsklick / Shift+Klick / [X] trägt ab · [Q/E] dreht 3D-Ansicht';
      drawFooterBar(ctx, foot, animTime < pulseMsgUntil ? statusTone : '#cbd5e1');
    }

    function render() {
      if (!ctx) return;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawBlueprintBackdrop(ctx, variant.accent);
      if (variant.id === 'codebreaker') renderCodebreaker();
      else if (variant.id === 'laser_mirrors') renderLaserMirrors();
      else if (variant.id === 'audimax_alibi') renderAudimaxAlibi();
      else if (variant.id === 'voxel_projections') renderVoxelProjections();
      ctx.restore();
    }

    // -----------------------------------------------------------------------
    // Pointer & Keyboard Handlers
    // -----------------------------------------------------------------------

    function onContextMenu(e) {
      if (variant.id === 'voxel_projections') {
        e.preventDefault();
      }
    }

    function onPointerMove(e) {
      if (finished || readyOverlay?.isWaiting?.()) return;
      const pt = getCanvasPointer(canvas, e.clientX, e.clientY);
      if (variant.id === 'laser_mirrors') {
        const c = Math.floor((pt.x - optics.gridX) / optics.cellSize);
        const r = Math.floor((pt.y - optics.gridY) / optics.cellSize);
        if (c >= 0 && c < OPTICS_COLS && r >= 0 && r < OPTICS_ROWS) {
          optics.cursorC = c;
          optics.cursorR = r;
        }
      } else if (variant.id === 'voxel_projections') {
        const hit = voxel.hitPolys.find((hp) => pointInPoly(pt.x, pt.y, hp.poly));
        voxel.hoverR = hit ? hit.r : -1;
        voxel.hoverC = hit ? hit.c : -1;
      }
    }

    function onPointerDown(e) {
      if (finished || readyOverlay?.isWaiting?.()) return;
      const pt = getCanvasPointer(canvas, e.clientX, e.clientY);

      if (variant.id === 'codebreaker') {
        const sHit = codebreaker.slotRects.findIndex((r) => pointInRect(pt.x, pt.y, r));
        if (sHit >= 0) {
          codebreaker.cursor = sHit;
          safeSound(deps, 'playHit');
          return;
        }
        const pHit = codebreaker.paletteRects.findIndex((r) => pointInRect(pt.x, pt.y, r));
        if (pHit >= 0) {
          setCodebreakerSlot(codebreaker.cursor, pHit);
          // Auto-advance cursor to next unlocked slot for snappy mouse entry
          for (let step = 1; step <= codebreaker.slots; step++) {
            const nxt = (codebreaker.cursor + step) % codebreaker.slots;
            if (!codebreaker.locked[nxt]) {
              codebreaker.cursor = nxt;
              break;
            }
          }
          return;
        }
        if (pointInRect(pt.x, pt.y, codebreaker.hintRect)) {
          applyHint();
          return;
        }
        if (pointInRect(pt.x, pt.y, codebreaker.submitRect)) {
          submitCodebreakerGuess();
        }
      } else if (variant.id === 'laser_mirrors') {
        const c = Math.floor((pt.x - optics.gridX) / optics.cellSize);
        const r = Math.floor((pt.y - optics.gridY) / optics.cellSize);
        if (c >= 0 && c < OPTICS_COLS && r >= 0 && r < OPTICS_ROWS) {
          optics.cursorC = c;
          optics.cursorR = r;
          rotateMirrorAt(c, r);
        }
      } else if (variant.id === 'audimax_alibi') {
        if (audimax.betweenCasesBanner) {
          if (pointInRect(pt.x, pt.y, audimax.nextCaseRect) || pt.y > 100) {
            advanceAudimaxNextCase();
          }
          return;
        }
        const noteHit = audimax.noteRects.findIndex((r) => pointInRect(pt.x, pt.y, r));
        if (noteHit >= 0) {
          toggleAudimaxNote(noteHit, e.button === 2 ? -1 : 1);
          return;
        }
        const accHit = audimax.accuseRects.findIndex((r) => pointInRect(pt.x, pt.y, r));
        if (accHit >= 0) {
          accuseAudimaxSuspect(accHit);
          return;
        }
        const cardHit = audimax.cardRects.findIndex((r) => pointInRect(pt.x, pt.y, r));
        if (cardHit >= 0) {
          audimax.selectedSuspect = cardHit;
          safeSound(deps, 'playHit');
        }
      } else if (variant.id === 'voxel_projections') {
        if (pointInRect(pt.x, pt.y, voxel.btnRotL)) {
          rotateVoxelView(-1);
          return;
        }
        if (pointInRect(pt.x, pt.y, voxel.btnRotR)) {
          rotateVoxelView(1);
          return;
        }
        if (pointInRect(pt.x, pt.y, voxel.btnAdd)) {
          modifyVoxelCell(voxel.cursorR, voxel.cursorC, 1);
          return;
        }
        if (pointInRect(pt.x, pt.y, voxel.btnSub)) {
          modifyVoxelCell(voxel.cursorR, voxel.cursorC, -1);
          return;
        }
        if (pointInRect(pt.x, pt.y, voxel.btnReset)) {
          resetVoxelBoard();
          return;
        }
        const hit = voxel.hitPolys.find((hp) => pointInPoly(pt.x, pt.y, hp.poly));
        if (hit) {
          const isRemove = e.button === 2 || e.shiftKey;
          if (isRemove) e.preventDefault();
          modifyVoxelCell(hit.r, hit.c, isRemove ? -1 : 1);
        }
      }
    }

    function onKeyDown(e) {
      if (destroyed) return;
      if (typeof document !== 'undefined' && document.getElementById('plf-keybind-overlay')) return;
      const k = e.key.toLowerCase();

      if (finished) {
        if (e.repeat) return;
        if (k === 'enter' || k === ' ' || k === 'escape') {
          e.preventDefault();
          e.stopPropagation();
          const exitBtn = stageEl?.querySelector('#tlg-exit-btn');
          if (exitBtn) exitBtn.click();
          else dispatchFinishOnce({ won: false, variantId: variant.id, variantIndex: variantIdx, usedHint, attempts, summary: 'Beendet.', hirnBonus: 6 });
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

      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'backspace', 'delete'].includes(k)) {
        e.preventDefault();
      }

      if (k === 'h' || k === 't') {
        applyHint();
        return;
      }
      if (k === 'm') {
        toggleMode();
        return;
      }

      if (variant.id === 'codebreaker') {
        const nSlots = codebreaker.slots;
        if (k === 'arrowleft' || k === 'a') codebreaker.cursor = (codebreaker.cursor + nSlots - 1) % nSlots;
        else if (k === 'arrowright' || k === 'd') codebreaker.cursor = (codebreaker.cursor + 1) % nSlots;
        else if (k === 'arrowup' || k === 'w') setCodebreakerSlot(codebreaker.cursor, codebreaker.active[codebreaker.cursor] + 1);
        else if (k === 'arrowdown' || k === 's') setCodebreakerSlot(codebreaker.cursor, codebreaker.active[codebreaker.cursor] + 5);
        else if (['1', '2', '3', '4', '5', '6'].includes(k)) setCodebreakerSlot(codebreaker.cursor, Number(k) - 1);
        else if (k === 'enter' || k === ' ') submitCodebreakerGuess();
      } else if (variant.id === 'laser_mirrors') {
        if (k === 'arrowleft' || k === 'a') optics.cursorC = (optics.cursorC + OPTICS_COLS - 1) % OPTICS_COLS;
        else if (k === 'arrowright' || k === 'd') optics.cursorC = (optics.cursorC + 1) % OPTICS_COLS;
        else if (k === 'arrowup' || k === 'w') optics.cursorR = (optics.cursorR + OPTICS_ROWS - 1) % OPTICS_ROWS;
        else if (k === 'arrowdown' || k === 's') optics.cursorR = (optics.cursorR + 1) % OPTICS_ROWS;
        else if (k === ' ' || k === 'enter') rotateMirrorAt(optics.cursorC, optics.cursorR);
      } else if (variant.id === 'audimax_alibi') {
        if (audimax.betweenCasesBanner) {
          if (k === 'enter' || k === ' ') advanceAudimaxNextCase();
          return;
        }
        const nSus = audimax.current.caseDef.suspects.length;
        if (k === 'arrowleft' || k === 'a') {
          audimax.selectedSuspect = (audimax.selectedSuspect + nSus - 1) % nSus;
          safeSound(deps, 'playHit');
        } else if (k === 'arrowright' || k === 'd') {
          audimax.selectedSuspect = (audimax.selectedSuspect + 1) % nSus;
          safeSound(deps, 'playHit');
        } else if (['1', '2', '3', '4'].includes(k) && Number(k) <= nSus) {
          audimax.selectedSuspect = Number(k) - 1;
          safeSound(deps, 'playHit');
        } else if (k === 'w' || k === ' ' || k === 'arrowup') {
          toggleAudimaxNote(audimax.selectedSuspect, 1);
        } else if (k === 's' || k === 'arrowdown') {
          toggleAudimaxNote(audimax.selectedSuspect, -1);
        } else if (k === 'enter') {
          accuseAudimaxSuspect(audimax.selectedSuspect);
        }
      } else if (variant.id === 'voxel_projections') {
        if (k === 'arrowleft' || k === 'a') moveVoxelCursorScreen(-1, 0);
        else if (k === 'arrowright' || k === 'd') moveVoxelCursorScreen(1, 0);
        else if (k === 'arrowup' || k === 'w') moveVoxelCursorScreen(0, -1);
        else if (k === 'arrowdown' || k === 's') moveVoxelCursorScreen(0, 1);
        else if (k === 'q') rotateVoxelView(-1);
        else if (k === 'e') rotateVoxelView(1);
        else if (k === 'r') resetVoxelBoard();
        else if (k === 'enter' || k === ' ' || k === '+') modifyVoxelCell(voxel.cursorR, voxel.cursorC, 1);
        else if (k === 'backspace' || k === 'delete' || k === 'x' || k === '-') modifyVoxelCell(voxel.cursorR, voxel.cursorC, -1);
      }
    }

    canvas.addEventListener('contextmenu', onContextMenu);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    hintBtn.addEventListener('click', applyHint);
    modeBtn.addEventListener('click', toggleMode);
    const onRotLeft = () => rotateVoxelView(-1);
    const onRotRight = () => rotateVoxelView(1);
    rotLeftBtn?.addEventListener('click', onRotLeft);
    rotRightBtn?.addEventListener('click', onRotRight);
    resetVoxelBtn?.addEventListener('click', resetVoxelBoard);

    readyOverlay = mountReadyOverlay(canvasWrap, {
      title: variant.shortTitle,
      badge: 'TUM LOGIK-LABOR · KEIN ZEITLIMIT',
      playerColor: pMeta.color,
      playerLabel: twoPlayer ? `${pMeta.label} & ${pMeta.partnerLabel}` : `${pMeta.label}: BEREIT FÜR LOGIK!`,
      rewardText: 'Sieg: +18 Hirn (mit Tipp +14 Hirn)',
      accentColor: variant.accent,
      controls: getVariantControlsList(variant.id),
      onStart: () => {
        lastNow = performance.now();
      },
    });

    function tick(now) {
      if (destroyed || cleanedUp) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;
      animTime += dt;

      if (!finished && !readyOverlay?.isWaiting?.()) {
        elapsedSec += dt;

        if (variant.id === 'laser_mirrors' && optics.winDelayAt > 0 && animTime >= optics.winDelayAt) {
          optics.winDelayAt = 0;
          finish(true, `${optics.puzzle.name}: Alle Ziel-Sensoren & Herz-Kristalle leuchten!`, '', usedHint ? 120 : 160);
        }
        if (variant.id === 'voxel_projections' && voxel.winDelayAt > 0 && animTime >= voxel.winDelayAt) {
          voxel.winDelayAt = 0;
          const curBlocks = voxel.comparison.playerSil.blockCount;
          const isOptimal = curBlocks <= voxel.optimalBlocks;
          const cashBonus = (usedHint ? 140 : 180) + (isOptimal ? 40 : 0);
          finish(
            true,
            `${voxel.structure.name} gebaut! Alle 3 Schattenrisse erfüllt (${curBlocks} Blöcke${isOptimal ? ' · Optimaler Materialeinsatz!' : `, Optimal wäre ${voxel.optimalBlocks}`})!`,
            '',
            cashBonus
          );
        }
      }

      render();
      rafId = requestAnimationFrame(tick);
    }

    render();
    rafId = requestAnimationFrame(tick);

    function cleanup() {
      if (cleanedUp) return;
      cleanedUp = true;
      cancelAnimationFrame(rafId);
      readyOverlay?.destroy?.();
      readyOverlay = null;
      resultOverlay?.destroy?.();
      resultOverlay = null;
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
      hintBtn.removeEventListener('click', applyHint);
      modeBtn.removeEventListener('click', toggleMode);
      rotLeftBtn?.removeEventListener('click', onRotLeft);
      rotRightBtn?.removeEventListener('click', onRotRight);
      resetVoxelBtn?.removeEventListener('click', resetVoxelBoard);
      shell.destroy();
    }

    return cleanup;
  }

  return () => {
    destroyed = true;
    closeBrief?.();
    innerCleanup?.();
  };
}
