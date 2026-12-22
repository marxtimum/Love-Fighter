// Project Love Fighter v2.9.0 – TUM Logic Minigames (Prof. Strengs Logik-Labor)
// 4 relaxed Neo-Retro Pop-Art Canvas2D logic puzzles (820×470):
// 1. circuit_gates  – Quanten-Schaltkreis (2 escalating stages)
// 2. codebreaker    – Hörsaal-Tresorcode (Mastermind, 4 slots, 5 symbols, 7 guesses)
// 3. balance_scale  – Goldkugel-Waage (8 golden spheres, 2 weighings)
// 4. laser_mirrors  – Spiegel-Optikbank (6×5 optics raycast grid, 3 verified puzzles)
//
// Zero harsh countdown failure, zero comic onomatopoeia words, zero edge speech bubbles.
// Full keyboard AND mouse playability across all 4 variants.

import { mountComicStageShell } from '../ui/comicStageShell.js';
import { mountReadyOverlay } from '../ui/readyOverlay.js';
import { showCenteredResultOverlay } from '../ui/centeredResultOverlay.js';

const INK = '#090d16';
const CW = 820;
const CH = 470;

export const TUM_LOGIC_VARIANTS = [
  {
    id: 'circuit_gates',
    shortTitle: 'Quanten-Schaltkreis',
    title: 'Quanten-Schaltkreis für euren Liebes-Laser',
    icon: '🔌',
    accent: '#38bdf8',
    desc: 'Schalte Logikgatter (UND, ODER, NICHT, XOR) so, dass der Liebes-Laser leuchtet!',
  },
  {
    id: 'codebreaker',
    shortTitle: 'Hörsaal-Tresorcode',
    title: 'Hörsaal-Tresorcode (Logik-Mastermind)',
    icon: '🔐',
    accent: '#f59e0b',
    desc: 'Knacke Prof. Strengs 4er-Symbolcode in max. 7 Zügen durch reine Logik!',
  },
  {
    id: 'balance_scale',
    shortTitle: 'Goldkugel-Waage',
    title: 'Goldkugel-Waagen-Detektiv (2 Wägungen)',
    icon: '⚖️',
    accent: '#eab308',
    desc: 'Finde die eine schwerere Goldkugel aus 8 Kugeln mit nur 2 clevere Wägungen!',
  },
  {
    id: 'laser_mirrors',
    shortTitle: 'Spiegel-Optikbank',
    title: 'Spiegel-Optikbank im Kybernetik-Hörsaal',
    icon: '🔦',
    accent: '#22d3ee',
    desc: 'Drehe 45°-Spiegel, bis der Laserstrahl beide Herz-Kristalle & den Sensor trifft!',
  },
];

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

// ---------------------------------------------------------------------------
// Pure helpers (exported/kept clean for easy verification)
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
    // Sound errors must never break minigames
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

function getVariantControlsList(variantId) {
  switch (variantId) {
    case 'circuit_gates':
      return ['[1]–[4] Schalter kippen', '◀/▶ + SPACE/ENTER oder Klick', '[T] Prof.-Streng-Tipp', '[M] 1P/2P Modus'];
    case 'codebreaker':
      return ['◀/▶ Feld · ▲/▼ Symbol', '[1]–[5] Direktwahl · Klick', 'ENTER/SPACE: Prüfen', '[T] Tipp · [M] 1P/2P'];
    case 'balance_scale':
      return ['◀/▶ Kugel wählen', '[L] Links · [R] Rechts · [D] Ablage', '[W]/[SPACE] Wägen · [G]/[ENTER] Lösen', '[T] Tipp · [C] Leeren'];
    case 'laser_mirrors':
      return ['WASD/Pfeile: Cursor', 'SPACE/ENTER oder Klick: Spiegel drehen', '[T] Tipp · [M] 1P/2P'];
    default:
      return ['Tastatur oder Maus', '[T] Tipp', '[M] 1P/2P'];
  }
}

function getShortControlsHint(variantId) {
  switch (variantId) {
    case 'circuit_gates':
      return '[1]–[4] Schalter · ◀/▶ + SPACE/ENTER oder Klick · [T] Tipp · [M] 1P/2P · [ESC] Abbrechen';
    case 'codebreaker':
      return '◀/▶ Feld · ▲/▼ Symbol · [1]–[5] Symbol setzen · ENTER Prüfen · [T] Tipp · [M] 1P/2P';
    case 'balance_scale':
      return '◀/▶ Kugel · [L] Links · [R] Rechts · [D] Ablage · [W]/[SPACE] Wägen · [G]/[ENTER] Lösen · [C] Leeren · [T] Tipp';
    case 'laser_mirrors':
      return 'WASD/Pfeile Cursor · SPACE/ENTER oder Klick dreht Spiegel (/ ↔ \\) · [T] Tipp · [M] 1P/2P';
    default:
      return '[T] Tipp · [M] 1P/2P · [ESC] Abbrechen';
  }
}

// ---------------------------------------------------------------------------
// Optics Puzzles Data & Raycaster (verified mathematically!)
// ---------------------------------------------------------------------------

const OPTICS_COLS = 6;
const OPTICS_ROWS = 5;

const LASER_PUZZLES = [
  {
    id: 'u_loop',
    name: 'Hörsaal N1190: U-Schleife',
    emitterRow: 1,
    sensor: { side: 'right', col: 5, row: 3 },
    crystals: [
      { c: 1, r: 2 },
      { c: 4, r: 1 },
    ],
    blocks: [
      { c: 2, r: 2 },
      { c: 4, r: 3 },
      { c: 0, r: 3 },
    ],
    mirrors: [
      { c: 1, r: 1, init: '\\', sol: '\\' },
      { c: 1, r: 3, init: '/', sol: '\\' },
      { c: 3, r: 3, init: '\\', sol: '/' },
      { c: 3, r: 1, init: '\\', sol: '/' },
      { c: 5, r: 1, init: '/', sol: '\\' },
      { c: 5, r: 3, init: '/', sol: '\\' },
    ],
  },
  {
    id: 'bottom_collector',
    name: 'Optik-Zickzack: Kollektor',
    emitterRow: 0,
    sensor: { side: 'bottom', col: 4, row: 4 },
    crystals: [
      { c: 2, r: 0 },
      { c: 3, r: 4 },
    ],
    blocks: [
      { c: 2, r: 1 },
      { c: 3, r: 3 },
      { c: 5, r: 2 },
    ],
    mirrors: [
      { c: 4, r: 0, init: '\\', sol: '\\' },
      { c: 4, r: 2, init: '\\', sol: '/' },
      { c: 1, r: 2, init: '\\', sol: '/' },
      { c: 1, r: 4, init: '/', sol: '\\' },
      { c: 4, r: 4, init: '/', sol: '\\' },
    ],
  },
  {
    id: 'cyber_column',
    name: 'Kybernetik-Säule: Doppelsprung',
    emitterRow: 4,
    sensor: { side: 'right', col: 5, row: 0 },
    crystals: [
      { c: 2, r: 2 },
      { c: 5, r: 1 },
    ],
    blocks: [
      { c: 1, r: 1 },
      { c: 3, r: 3 },
      { c: 0, r: 2 },
    ],
    mirrors: [
      { c: 2, r: 4, init: '/', sol: '/' },
      { c: 2, r: 1, init: '/', sol: '/' },
      { c: 4, r: 1, init: '/', sol: '\\' },
      { c: 4, r: 3, init: '/', sol: '\\' },
      { c: 5, r: 3, init: '\\', sol: '/' },
      { c: 5, r: 0, init: '\\', sol: '/' },
    ],
  },
];

function reflectDir(dx, dy, mirrorType) {
  if (mirrorType === '/') {
    return { dx: -dy, dy: -dx };
  }
  // mirrorType === '\\'
  return { dx: dy, dy: dx };
}

function traceOpticsBeam(puzzle, mirrorAngles) {
  const blockSet = new Set(puzzle.blocks.map((b) => `${b.c},${b.r}`));
  const crystalMap = new Map(puzzle.crystals.map((cr, idx) => [`${cr.c},${cr.r}`, idx]));
  const mirrorMap = new Map(puzzle.mirrors.map((m, idx) => [`${m.c},${m.r}`, mirrorAngles[idx]]));

  const hitCrystals = new Set();
  let hitSensor = false;
  let c = 0;
  let r = puzzle.emitterRow;
  let dx = 1;
  let dy = 0;

  // Path segments in cell coordinates (center = c + 0.5, r + 0.5)
  const points = [{ x: -0.05, y: r + 0.5 }];
  const visited = new Set();

  for (let step = 0; step < 64; step++) {
    if (c < 0 || c >= OPTICS_COLS || r < 0 || r >= OPTICS_ROWS) {
      // Check exit sensor
      if (
        puzzle.sensor.side === 'right' &&
        c === OPTICS_COLS &&
        r === puzzle.sensor.row &&
        dx === 1 &&
        dy === 0
      ) {
        hitSensor = true;
        points.push({ x: OPTICS_COLS + 0.05, y: r + 0.5 });
      } else if (
        puzzle.sensor.side === 'bottom' &&
        r === OPTICS_ROWS &&
        c === puzzle.sensor.col &&
        dx === 0 &&
        dy === 1
      ) {
        hitSensor = true;
        points.push({ x: c + 0.5, y: OPTICS_ROWS + 0.05 });
      } else if (
        puzzle.sensor.side === 'top' &&
        r === -1 &&
        c === puzzle.sensor.col &&
        dx === 0 &&
        dy === -1
      ) {
        hitSensor = true;
        points.push({ x: c + 0.5, y: -0.05 });
      } else {
        points.push({
          x: clamp(c + 0.5 - dx * 0.5, 0, OPTICS_COLS),
          y: clamp(r + 0.5 - dy * 0.5, 0, OPTICS_ROWS),
        });
      }
      break;
    }

    const key = `${c},${r}`;
    if (blockSet.has(key)) {
      points.push({ x: c + 0.5 - dx * 0.42, y: r + 0.5 - dy * 0.42 });
      break;
    }

    const stateKey = `${c},${r},${dx},${dy}`;
    if (visited.has(stateKey)) {
      points.push({ x: c + 0.5, y: r + 0.5 });
      break;
    }
    visited.add(stateKey);

    points.push({ x: c + 0.5, y: r + 0.5 });

    if (crystalMap.has(key)) {
      hitCrystals.add(crystalMap.get(key));
    }

    if (mirrorMap.has(key)) {
      const next = reflectDir(dx, dy, mirrorMap.get(key));
      dx = next.dx;
      dy = next.dy;
    }

    c += dx;
    r += dy;
  }

  return {
    points,
    hitCrystals,
    hitSensor,
    solved: hitSensor && hitCrystals.size === puzzle.crystals.length,
  };
}

// ---------------------------------------------------------------------------
// Circuit Logic Definitions (2 escalating stages)
// ---------------------------------------------------------------------------

function evalCircuitStage1(s) {
  const [A, B, C, D] = s;
  const g1 = A && B ? 1 : 0; // UND(A,B)
  const g2 = C || D ? 1 : 0; // ODER(C,D)
  const g3 = g2 ? 0 : 1; // NICHT(G2)
  const out = g1 && g3 ? 1 : 0; // UND(G1, NICHT(G2))
  return { g1, g2, g3, out, core1: out, core2: out, solved: out === 1 };
}

function evalCircuitStage2(s) {
  const [A, B, C, D] = s;
  const g1 = A !== B ? 1 : 0; // XOR(A,B)
  const g2 = C ? 0 : 1; // NICHT(C)
  const g3 = B !== D ? 1 : 0; // XOR(B,D)
  const g4 = A ? 0 : 1; // NICHT(A)
  const core1 = g1 && g2 ? 1 : 0; // UND(G1,G2)
  const core2 = g3 && g4 ? 1 : 0; // UND(G3,G4)
  return { g1, g2, g3, g4, core1, core2, out: core1 && core2 ? 1 : 0, solved: core1 === 1 && core2 === 1 };
}

const CIRCUIT_STAGES = [
  {
    name: 'Stufe 1/2 · Grundschaltung',
    goalText: 'Ziel: AUSGANG = AN (1) für den Liebes-Laser!',
    initial: [0, 1, 1, 0],
    solution: [1, 1, 0, 0],
    evalFn: evalCircuitStage1,
  },
  {
    name: 'Stufe 2/2 · Doppel-Kern',
    goalText: 'Ziel: Beide Laser-Kerne K1 & K2 gleichzeitig auf AN (1)!',
    initial: [1, 0, 1, 1],
    solution: [0, 1, 0, 0],
    evalFn: evalCircuitStage2,
  },
];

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

  // Blueprint grid
  ctx.save();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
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

  // Ben-Day halftone corner dots (Pop-Art texture)
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.09;
  for (let gx = 0; gx < 10; gx++) {
    for (let gy = 0; gy < 6; gy++) {
      const r = Math.max(0.8, 3.8 - (gx + gy) * 0.28);
      if (r <= 0.9) continue;
      ctx.beginPath();
      ctx.arc(14 + gx * 14, 70 + gy * 14, r, 0, Math.PI * 2);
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
  const bob = Math.sin(t * 2.2) * 1.4;
  ctx.translate(cx, cy + bob);

  // Drop shadow
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(2.5, 2.5, radius, 0, Math.PI * 2);
  ctx.fill();

  // Outer medallion
  ctx.fillStyle = happy ? '#10b981' : '#f59e0b';
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.stroke();

  // Inner circle clip
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, radius - 3, 0, Math.PI * 2);
  ctx.clip();

  if (portraitImg && portraitImg.complete && portraitImg.naturalWidth > 0) {
    ctx.drawImage(portraitImg, -radius, -radius, radius * 2, radius * 2);
  } else {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-radius, -radius, radius * 2, radius * 2);

    // Tweed jacket shoulders
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.ellipse(0, radius * 0.92, radius * 0.78, radius * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Bowtie
    ctx.fillStyle = happy ? '#34d399' : '#fb7185';
    ctx.beginPath();
    ctx.moveTo(0, radius * 0.56);
    ctx.lineTo(-6, radius * 0.44);
    ctx.lineTo(-6, radius * 0.68);
    ctx.closePath();
    ctx.moveTo(0, radius * 0.56);
    ctx.lineTo(6, radius * 0.44);
    ctx.lineTo(6, radius * 0.68);
    ctx.closePath();
    ctx.fill();

    // Head
    ctx.fillStyle = '#f5cba7';
    ctx.beginPath();
    ctx.arc(0, -radius * 0.08, radius * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Silver professor hair tufts
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(-radius * 0.4, -radius * 0.25, radius * 0.22, 0, Math.PI * 2);
    ctx.arc(radius * 0.4, -radius * 0.25, radius * 0.22, 0, Math.PI * 2);
    ctx.arc(0, -radius * 0.46, radius * 0.26, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Round glasses
    ctx.fillStyle = 'rgba(224, 242, 254, 0.72)';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(-radius * 0.19, -radius * 0.08, radius * 0.17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(radius * 0.19, -radius * 0.08, radius * 0.17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-radius * 0.02, -radius * 0.08);
    ctx.lineTo(radius * 0.02, -radius * 0.08);
    ctx.stroke();

    // Eyes
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(-radius * 0.19, -radius * 0.08, 1.8, 0, Math.PI * 2);
    ctx.arc(radius * 0.19, -radius * 0.08, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Moustache & smile
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-radius * 0.2, radius * 0.12);
    ctx.quadraticCurveTo(0, radius * 0.05, radius * 0.2, radius * 0.12);
    ctx.stroke();

    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (happy) {
      ctx.arc(0, radius * 0.14, radius * 0.14, 0.15, Math.PI - 0.15);
    } else {
      ctx.moveTo(-radius * 0.12, radius * 0.22);
      ctx.lineTo(radius * 0.12, radius * 0.22);
    }
    ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

function drawTopBar(ctx, variant, statusText, elapsedSec, twoPlayer, activeTurn, pMeta, t, portraitImg, happy = false) {
  // Panel strip
  ctx.save();
  ctx.fillStyle = 'rgba(9, 13, 22, 0.88)';
  ctx.fillRect(0, 0, CW, 56);
  ctx.fillStyle = variant.accent;
  ctx.fillRect(0, 53, CW, 3);

  // Title chip
  ctx.fillStyle = variant.accent;
  rr(ctx, 14, 10, 194, 34, 9);
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = INK;
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.font = '900 13.5px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${variant.icon} ${variant.shortTitle}`, 24, 27.5);

  // Status text chip
  ctx.fillStyle = 'rgba(30, 41, 59, 0.94)';
  rr(ctx, 218, 10, 316, 34, 9);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 12.5px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(statusText, 376, 27.5);

  // Turn or Player badge
  const turnLabel = twoPlayer
    ? (activeTurn === 0 ? pMeta.label : pMeta.partnerLabel)
    : pMeta.label;
  const turnColor = twoPlayer
    ? (activeTurn === 0 ? pMeta.color : pMeta.partnerColor)
    : pMeta.color;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
  rr(ctx, 544, 10, 118, 34, 9);
  ctx.fill();
  ctx.strokeStyle = turnColor;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = turnColor;
  ctx.beginPath();
  ctx.arc(559, 27, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 11.5px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  const shortName = turnLabel.length > 10 ? `${turnLabel.slice(0, 9)}…` : turnLabel;
  ctx.fillText(twoPlayer ? `Zug: ${shortName}` : shortName, 570, 27.5);

  // Soft flavor clock (never turns red!)
  ctx.fillStyle = 'rgba(30, 41, 59, 0.92)';
  rr(ctx, 670, 10, 74, 34, 9);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '800 12.5px ui-monospace, SFMono-Regular, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`⏱${formatClock(elapsedSec)}`, 707, 27.5);

  // Prof. Streng corner vignette
  drawProfStrengBadge(ctx, 782, 27, 22, t, happy, portraitImg);
  ctx.restore();
}

function drawFooterBar(ctx, text, tone = '#cbd5e1') {
  ctx.save();
  ctx.fillStyle = 'rgba(9, 13, 22, 0.86)';
  ctx.fillRect(0, CH - 30, CW, 30);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, CH - 30);
  ctx.lineTo(CW, CH - 30);
  ctx.stroke();

  ctx.fillStyle = tone;
  ctx.font = '700 12.5px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, CW / 2, CH - 14.5);
  ctx.restore();
}

function drawPopButton(ctx, rect, label, opts = {}) {
  const {
    bg = '#f59e0b',
    fg = INK,
    border = INK,
    font = '900 13px system-ui, -apple-system, sans-serif',
    disabled = false,
    radius = 9,
    glow = null,
  } = opts;
  ctx.save();
  if (disabled) ctx.globalAlpha = 0.45;
  if (glow && !disabled) {
    ctx.shadowColor = glow;
    ctx.shadowBlur = 12;
  }
  ctx.fillStyle = INK;
  rr(ctx, rect.x + 2.5, rect.y + 3, rect.w, rect.h, radius);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.fillStyle = bg;
  rr(ctx, rect.x, rect.y, rect.w, rect.h, radius);
  ctx.fill();
  ctx.lineWidth = 2.6;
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
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = stroke;
  ctx.stroke();
  ctx.restore();
}

function drawScienceSymbol(ctx, symIdx, cx, cy, r) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (symIdx === 0) {
    // 💎 Kristall (Cyan diamond)
    ctx.fillStyle = '#22d3ee';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.88);
    ctx.lineTo(r * 0.72, -r * 0.16);
    ctx.lineTo(0, r * 0.9);
    ctx.lineTo(-r * 0.72, -r * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Facet shine
    ctx.fillStyle = '#cffafe';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.82);
    ctx.lineTo(r * 0.28, -r * 0.16);
    ctx.lineTo(0, r * 0.25);
    ctx.lineTo(-r * 0.28, -r * 0.16);
    ctx.closePath();
    ctx.fill();
  } else if (symIdx === 1) {
    // ⚡ Blitz (Gold bolt)
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(r * 0.18, -r * 0.9);
    ctx.lineTo(-r * 0.56, r * 0.08);
    ctx.lineTo(-r * 0.04, r * 0.08);
    ctx.lineTo(-r * 0.26, r * 0.9);
    ctx.lineTo(r * 0.58, -r * 0.12);
    ctx.lineTo(r * 0.06, -r * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (symIdx === 2) {
    // 🧬 Helix (Hot pink DNA)
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-r * 0.45, -r * 0.75);
    ctx.bezierCurveTo(r * 0.6, -r * 0.3, -r * 0.6, r * 0.3, r * 0.45, r * 0.75);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(r * 0.45, -r * 0.75);
    ctx.bezierCurveTo(-r * 0.6, -r * 0.3, r * 0.6, r * 0.3, -r * 0.45, r * 0.75);
    ctx.stroke();

    // Rungs
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.2;
    [-0.42, 0, 0.42].forEach((yy) => {
      ctx.beginPath();
      ctx.moveTo(-r * 0.28, r * yy);
      ctx.lineTo(r * 0.28, r * yy);
      ctx.stroke();
    });

    ctx.strokeStyle = '#f472b6';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-r * 0.45, -r * 0.75);
    ctx.bezierCurveTo(r * 0.6, -r * 0.3, -r * 0.6, r * 0.3, r * 0.45, r * 0.75);
    ctx.stroke();
    ctx.strokeStyle = '#34d399';
    ctx.beginPath();
    ctx.moveTo(r * 0.45, -r * 0.75);
    ctx.bezierCurveTo(-r * 0.6, -r * 0.3, r * 0.6, r * 0.3, -r * 0.45, r * 0.75);
    ctx.stroke();
  } else if (symIdx === 3) {
    // 🔭 Prisma (Violet triangle prism)
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.85, r * 0.12);
    ctx.lineTo(-r * 0.25, -r * 0.02);
    ctx.stroke();

    ctx.strokeStyle = '#fb7185';
    ctx.beginPath();
    ctx.moveTo(r * 0.28, -r * 0.08);
    ctx.lineTo(r * 0.86, -r * 0.32);
    ctx.stroke();
    ctx.strokeStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(r * 0.28, 0);
    ctx.lineTo(r * 0.88, 0);
    ctx.stroke();
    ctx.strokeStyle = '#34d399';
    ctx.beginPath();
    ctx.moveTo(r * 0.28, r * 0.08);
    ctx.lineTo(r * 0.86, r * 0.3);
    ctx.stroke();

    ctx.fillStyle = '#a78bfa';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.78);
    ctx.lineTo(r * 0.66, r * 0.64);
    ctx.lineTo(-r * 0.66, r * 0.64);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // 🧲 Magnet (Coral horseshoe)
    ctx.strokeStyle = INK;
    ctx.lineWidth = r * 0.62;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.arc(0, -r * 0.02, r * 0.48, Math.PI, 0, true);
    ctx.lineTo(r * 0.48, -r * 0.56);
    ctx.moveTo(-r * 0.48, -r * 0.02);
    ctx.lineTo(-r * 0.48, -r * 0.56);
    ctx.stroke();

    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = r * 0.42;
    ctx.beginPath();
    ctx.arc(0, -r * 0.02, r * 0.48, Math.PI, 0, true);
    ctx.lineTo(r * 0.48, -r * 0.36);
    ctx.moveTo(-r * 0.48, -r * 0.02);
    ctx.lineTo(-r * 0.48, -r * 0.36);
    ctx.stroke();

    // Silver tips
    ctx.fillStyle = '#e2e8f0';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.fillRect(-r * 0.69, -r * 0.62, r * 0.42, r * 0.28);
    ctx.strokeRect(-r * 0.69, -r * 0.62, r * 0.42, r * 0.28);
    ctx.fillRect(r * 0.27, -r * 0.62, r * 0.42, r * 0.28);
    ctx.strokeRect(r * 0.27, -r * 0.62, r * 0.42, r * 0.28);
  }
  ctx.restore();
}

const SYMBOL_NAMES = ['Kristall', 'Blitz', 'Helix', 'Prisma', 'Magnet'];

// ---------------------------------------------------------------------------
// Main Launcher
// ---------------------------------------------------------------------------

export function launchTumLogicGame(container, player, options, deps, onFinish) {
  let variantIdx = 0;
  if (options?.variantId) {
    const found = TUM_LOGIC_VARIANTS.findIndex((v) => v.id === options.variantId);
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
        subtitle: 'TUM Garching · Prof. Strengs Logik-Labor',
        icon: variant.icon,
        goal: variant.desc,
        controls: getVariantControlsList(variant.id),
        risk: 'Kein Zeitdruck! Sieg: <strong>+18 Hirn</strong> (mit Tipp: <strong>+14 Hirn</strong>) · Versuch: <strong>+6 Hirn</strong>.',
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
    let activeTurn = 0; // 0 = player, 1 = partner/KI
    let elapsedSec = 0;
    let animTime = 0;
    let rafId = 0;
    let lastNow = performance.now();
    let readyOverlay = null;
    let resultOverlay = null;
    let statusMessage = '';
    let statusTone = '#cbd5e1';
    let pulseMsgUntil = 0;

    // Load Prof. Streng portrait if supplied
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
    stageEl.style.cssText = 'position:relative; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:8px; padding:10px; background:#0b1220;';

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
    canvas.width = CW;
    canvas.height = CH;
    canvas.style.cssText = `display:block; width:100%; height:auto; aspect-ratio:${CW} / ${CH}; user-select:none; touch-action:none; cursor:pointer;`;
    canvasWrap.appendChild(canvas);

    // Compact Pop-Art toolbar beneath canvas
    const toolbar = document.createElement('div');
    toolbar.style.cssText = `display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; width:100%; max-width:${CW}px; box-sizing:border-box;`;

    const leftBtns = document.createElement('div');
    leftBtns.style.cssText = 'display:flex; flex-wrap:wrap; align-items:center; gap:8px;';

    const hintBtn = document.createElement('button');
    hintBtn.type = 'button';
    hintBtn.id = 'tlg-hint-btn';
    hintBtn.className = 'btn btn-amber';
    hintBtn.style.cssText = `padding:7px 14px; font-size:12.5px; font-weight:900; border:2.5px solid ${INK}; box-shadow:2.5px 2.5px 0 ${INK}; border-radius:9px; background:#facc15; color:${INK}; cursor:pointer;`;
    hintBtn.textContent = '💡 [T] Tipp';

    const modeBtn = document.createElement('button');
    modeBtn.type = 'button';
    modeBtn.id = 'tlg-mode-btn';
    modeBtn.className = 'btn';
    modeBtn.style.cssText = `padding:7px 14px; font-size:12.5px; font-weight:900; border:2.5px solid ${INK}; box-shadow:2.5px 2.5px 0 ${INK}; border-radius:9px; background:${twoPlayer ? '#38bdf8' : '#1e293b'}; color:${twoPlayer ? INK : '#e2e8f0'}; cursor:pointer;`;
    modeBtn.textContent = twoPlayer ? '👥 [M] 2P Team-Duell' : '👤 [M] 1P Solo';

    leftBtns.appendChild(hintBtn);
    leftBtns.appendChild(modeBtn);

    const rewardChip = document.createElement('div');
    rewardChip.id = 'tlg-reward-chip';
    rewardChip.style.cssText = `font-size:12px; font-weight:800; color:#e2e8f0; background:rgba(15,23,42,0.9); border:2px solid ${INK}; box-shadow:2px 2px 0 ${INK}; border-radius:9px; padding:6px 12px;`;

    toolbar.appendChild(leftBtns);
    toolbar.appendChild(rewardChip);

    stageEl.appendChild(canvasWrap);
    stageEl.appendChild(toolbar);

    const ctx = canvas.getContext('2d');

    function updateShellBadges() {
      const hirnPreview = usedHint ? '+14 Hirn (mit Tipp)' : '+18 Hirn';
      rewardChip.textContent = `🧠 Belohnung: ${hirnPreview} · Kein Zeitlimit`;
      shell.setBadges([
        { icon: '🧠', label: usedHint ? '+14 Hirn' : '+18 Hirn', tone: usedHint ? 'amber' : 'emerald' },
        { icon: twoPlayer ? '👥' : '👤', label: twoPlayer ? '2P Team-Duell' : '1P Solo', tone: 'ocean' },
        { icon: '🎯', label: `Züge: ${attempts}`, tone: 'slate' },
      ]);
      modeBtn.textContent = twoPlayer ? '👥 [M] 2P Team-Duell' : '👤 [M] 1P Solo';
      modeBtn.style.background = twoPlayer ? '#38bdf8' : '#1e293b';
      modeBtn.style.color = twoPlayer ? INK : '#e2e8f0';
    }
    updateShellBadges();

    function flashMessage(msg, tone = '#fde047', duration = 2.6) {
      statusMessage = msg;
      statusTone = tone;
      pulseMsgUntil = animTime + duration;
    }

    function advanceTurn() {
      if (twoPlayer) activeTurn = 1 - activeTurn;
    }

    // -----------------------------------------------------------------------
    // Variant States & Hitboxes
    // -----------------------------------------------------------------------

    // --- 1. Circuit Gates ---
    const circuit = {
      stageIdx: 0,
      switches: [...CIRCUIT_STAGES[0].initial],
      cursor: 0,
      hintSwitch: -1,
      stageBannerUntil: 0,
      pendingAdvanceAt: 0,
      switchRects: [],
    };

    // --- 2. Codebreaker ---
    const cbRng = seededRandom(options?.puzzleSeed ?? Math.floor(Math.random() * 99999));
    const cbPool = [0, 1, 2, 3, 4];
    for (let i = cbPool.length - 1; i > 0; i--) {
      const j = Math.floor(cbRng() * (i + 1));
      [cbPool[i], cbPool[j]] = [cbPool[j], cbPool[i]];
    }
    const cbSecret = cbPool.slice(0, 4);
    const cbInitialRow = [0, 1, 2, 3];
    if (cbInitialRow.every((v, idx) => v === cbSecret[idx])) {
      cbInitialRow[0] = (cbInitialRow[0] + 1) % 5;
      cbInitialRow[3] = cbPool[4];
    }
    const codebreaker = {
      secret: cbSecret,
      maxRows: 7,
      rows: [], // { guess: number[], exact: number, misplaced: number }
      active: cbInitialRow,
      locked: [false, false, false, false],
      cursor: 0,
      slotRects: [],
      paletteRects: [],
      submitRect: { x: 0, y: 0, w: 0, h: 0 },
    };

    // --- 3. Balance Scale ---
    const heavyIdx = options?.puzzleSeed != null
      ? ((Math.floor(Number(options.puzzleSeed)) % 8) + 8) % 8
      : Math.floor(Math.random() * 8);
    const balance = {
      heavyIndex: heavyIdx,
      panAssign: [0, 0, 0, 0, 0, 0, 0, 0], // -1 left, 0 tray, 1 right
      selected: 0,
      weighingsLeft: 2,
      history: [],
      knownNormal: new Set(),
      scaleAngle: 0,
      scaleVel: 0,
      targetAngle: 0,
      lastWeighCmp: '',
      sphereRects: [],
      btnLeft: { x: 0, y: 0, w: 0, h: 0 },
      btnRight: { x: 0, y: 0, w: 0, h: 0 },
      btnTray: { x: 0, y: 0, w: 0, h: 0 },
      btnWeigh: { x: 0, y: 0, w: 0, h: 0 },
      btnClear: { x: 0, y: 0, w: 0, h: 0 },
      btnSolve: { x: 0, y: 0, w: 0, h: 0 },
    };

    // --- 4. Laser Mirrors ---
    const opticsIdx = options?.puzzleSeed != null
      ? ((Math.floor(Number(options.puzzleSeed)) % LASER_PUZZLES.length) + LASER_PUZZLES.length) % LASER_PUZZLES.length
      : Math.floor(Math.random() * LASER_PUZZLES.length);
    const opticsPuzzle = LASER_PUZZLES[opticsIdx];
    const optics = {
      puzzle: opticsPuzzle,
      angles: opticsPuzzle.mirrors.map((m) => m.init),
      cursorC: 1,
      cursorR: opticsPuzzle.emitterRow,
      hintMirrorIdx: -1,
      gridX: 112,
      gridY: 74,
      cellSize: 66,
      lastTrace: null,
      winDelayAt: 0,
    };
    optics.lastTrace = traceOpticsBeam(optics.puzzle, optics.angles);

    // -----------------------------------------------------------------------
    // Finish / Abort Dispatch (strictly once, no auto-close)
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
        aborted: true,
      });
    }

    function finish(won, summaryText) {
      if (finished || destroyed) return;
      finished = true;
      readyOverlay?.destroy?.();
      readyOverlay = null;
      const hirnBonus = won ? (usedHint ? 14 : 18) : 6;
      const resolvedSummary = summaryText || (won ? 'Logik-Rätsel gelöst!' : 'Knapp daneben!');
      const modeNote = twoPlayer
        ? ` · 2P-Team (${activeTurn === 0 ? pMeta.label : pMeta.partnerLabel} am Zug)`
        : '';
      const detailLine = won
        ? `🧠 +${hirnBonus} Hirn${usedHint ? ' (mit Prof.-Streng-Tipp)' : ' (ohne Tipp – Meisterleistung!)'} · ${attempts} ${attempts === 1 ? 'Zug' : 'Züge'}${modeNote}`
        : `🧠 +${hirnBonus} Hirn (Lerneffekt!) · ${attempts} ${attempts === 1 ? 'Zug' : 'Züge'}`;

      safeSound(deps, won ? 'playWin' : 'playLose');
      safeSound(deps, won ? 'playSuccess' : 'playError');

      const summaryHtml = `
        <div style="margin-bottom:6px;">${escapeHtml(resolvedSummary)}</div>
        <div style="font-size:13px; color:${won ? '#6ee7b7' : '#fde68a'}; font-weight:800;">${escapeHtml(detailLine)}</div>
      `;

      resultOverlay = showCenteredResultOverlay(stageEl, {
        won,
        stampText: won ? 'GELÖST!' : 'VERSUCH BEENDET',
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
          }),
      });
    }

    // -----------------------------------------------------------------------
    // Variant Actions
    // -----------------------------------------------------------------------

    function toggleCircuitSwitch(idx) {
      if (finished || circuit.pendingAdvanceAt > 0) return;
      if (idx < 0 || idx > 3) return;
      circuit.cursor = idx;
      circuit.switches[idx] = circuit.switches[idx] ? 0 : 1;
      if (circuit.hintSwitch === idx) circuit.hintSwitch = -1;
      attempts++;
      safeSound(deps, 'playHit');
      updateShellBadges();
      advanceTurn();

      const stage = CIRCUIT_STAGES[circuit.stageIdx];
      const res = stage.evalFn(circuit.switches);
      if (res.solved) {
        safeSound(deps, 'playCoin');
        if (circuit.stageIdx === 0) {
          circuit.pendingAdvanceAt = animTime + 1.05;
          flashMessage('Stufe 1 gelöst! Nächster Schaltkreis lädt...', '#34d399', 1.2);
        } else {
          finish(true, 'Beide Liebes-Laser-Schaltkreise erfolgreich gezündet!');
        }
      }
    }

    function advanceCircuitStageNow() {
      if (circuit.stageIdx >= CIRCUIT_STAGES.length - 1) return;
      circuit.stageIdx = 1;
      circuit.switches = [...CIRCUIT_STAGES[1].initial];
      circuit.hintSwitch = -1;
      circuit.pendingAdvanceAt = 0;
      circuit.stageBannerUntil = animTime + 2.2;
      flashMessage('Stufe 2/2: Bringe beide Kerne K1 & K2 auf AN (1)!', '#38bdf8', 3.0);
    }

    function submitCodebreakerGuess() {
      if (finished) return;
      if (codebreaker.rows.length >= codebreaker.maxRows) return;
      const guess = [...codebreaker.active];
      attempts++;

      let exact = 0;
      let misplaced = 0;
      const secretUsed = [false, false, false, false];
      const guessUsed = [false, false, false, false];
      for (let i = 0; i < 4; i++) {
        if (guess[i] === codebreaker.secret[i]) {
          exact++;
          secretUsed[i] = true;
          guessUsed[i] = true;
        }
      }
      for (let i = 0; i < 4; i++) {
        if (guessUsed[i]) continue;
        for (let j = 0; j < 4; j++) {
          if (secretUsed[j]) continue;
          if (guess[i] === codebreaker.secret[j]) {
            misplaced++;
            secretUsed[j] = true;
            break;
          }
        }
      }

      codebreaker.rows.push({ guess, exact, misplaced });
      updateShellBadges();
      advanceTurn();

      if (exact === 4) {
        safeSound(deps, 'playCoin');
        finish(
          true,
          `Tresorcode im ${codebreaker.rows.length}. Zug geknackt! (${guess.map((s) => SYMBOL_NAMES[s]).join(' · ')})`
        );
        return;
      }

      safeSound(deps, 'playHit');
      const hasDup = new Set(guess).size < 4;
      if (hasDup) {
        flashMessage('Hinweis: Im Geheimcode kommen alle 4 Symbole nur einmal vor!', '#fde047', 3.2);
      } else {
        flashMessage(`Ergebnis: ${exact} Exakt · ${misplaced} Falsches Feld`, '#38bdf8', 2.4);
      }

      if (codebreaker.rows.length >= codebreaker.maxRows) {
        finish(
          false,
          `Alle 7 Versuche genutzt. Code war: ${codebreaker.secret.map((s) => SYMBOL_NAMES[s]).join(' · ')}`
        );
      }
    }

    function setCodebreakerSlot(slotIdx, symIdx) {
      if (finished || slotIdx < 0 || slotIdx > 3) return;
      codebreaker.cursor = slotIdx;
      if (codebreaker.locked[slotIdx]) {
        flashMessage('Dieses Feld wurde durch Prof. Streng fixiert!', '#fde047', 1.8);
        return;
      }
      codebreaker.active[slotIdx] = ((symIdx % 5) + 5) % 5;
      safeSound(deps, 'playHit');
    }

    function assignSphere(idx, targetPan) {
      if (finished || idx < 0 || idx > 7) return;
      balance.selected = idx;
      balance.panAssign[idx] = targetPan;
      safeSound(deps, 'playHit');
      const panName = targetPan === -1 ? 'Linke Waagschale' : targetPan === 1 ? 'Rechte Waagschale' : 'Ablage';
      flashMessage(`Kugel ${idx + 1} → ${panName}`, '#fde047', 1.6);
    }

    function clearScalePans() {
      if (finished) return;
      balance.panAssign = [0, 0, 0, 0, 0, 0, 0, 0];
      balance.targetAngle = 0;
      balance.lastWeighCmp = '';
      safeSound(deps, 'playHit');
      flashMessage('Beide Waagschalen geleert.', '#cbd5e1', 1.5);
    }

    function weighScale() {
      if (finished) return;
      if (balance.weighingsLeft <= 0) {
        flashMessage('Keine Wägungen mehr übrig! Wähle jetzt deine Lösung mit [G] / LÖSEN.', '#fb7185', 2.8);
        safeSound(deps, 'playError');
        return;
      }
      const left = [];
      const right = [];
      for (let i = 0; i < 8; i++) {
        if (balance.panAssign[i] === -1) left.push(i);
        else if (balance.panAssign[i] === 1) right.push(i);
      }
      if (left.length === 0 || right.length === 0) {
        flashMessage('Lege mindestens je 1 Kugel links & rechts auf die Waage!', '#fde047', 2.6);
        safeSound(deps, 'playError');
        return;
      }

      const wL = left.reduce((acc, i) => acc + (i === balance.heavyIndex ? 1.5 : 1), 0);
      const wR = right.reduce((acc, i) => acc + (i === balance.heavyIndex ? 1.5 : 1), 0);
      const cmp = wL > wR ? '>' : wR > wL ? '<' : '=';
      balance.targetAngle = cmp === '>' ? -0.26 : cmp === '<' ? 0.26 : 0;
      balance.scaleVel += cmp === '>' ? -1.4 : cmp === '<' ? 1.4 : 0.35;
      balance.lastWeighCmp = cmp;
      balance.weighingsLeft--;
      attempts++;

      const entry = {
        num: balance.history.length + 1,
        left: left.map((i) => i + 1),
        right: right.map((i) => i + 1),
        cmp,
      };
      balance.history.push(entry);
      safeSound(deps, 'playCoin');
      updateShellBadges();
      advanceTurn();

      const verdict =
        cmp === '>'
          ? 'Linke Schale ist SCHWERER!'
          : cmp === '<'
            ? 'Rechte Schale ist SCHWERER!'
            : 'Exakt im GLEICHGEWICHT!';
      flashMessage(`Wägung ${entry.num}: ${verdict}`, cmp === '=' ? '#34d399' : '#fde047', 3.4);
    }

    function submitBalanceGuess(idx = balance.selected) {
      if (finished) return;
      attempts++;
      updateShellBadges();
      if (idx === balance.heavyIndex) {
        finish(
          true,
          `Volltreffer! Kugel #${idx + 1} ist tatsächlich die schwere Goldkugel (${2 - balance.weighingsLeft} Wägung${2 - balance.weighingsLeft === 1 ? '' : 'en'} genutzt).`
        );
      } else {
        finish(
          false,
          `Knapp daneben! Du hast auf #${idx + 1} getippt, aber Kugel #${balance.heavyIndex + 1} war die schwere.`
        );
      }
    }

    function rotateMirrorAt(c, r) {
      if (finished || optics.winDelayAt > 0) return;
      const mIdx = optics.puzzle.mirrors.findIndex((m) => m.c === c && m.r === r);
      if (mIdx < 0) {
        flashMessage('Hier steht kein drehbarer Spiegel – wähle eine Spiegel-Kachel!', '#cbd5e1', 1.6);
        return;
      }
      optics.angles[mIdx] = optics.angles[mIdx] === '/' ? '\\' : '/';
      if (optics.hintMirrorIdx === mIdx) optics.hintMirrorIdx = -1;
      attempts++;
      safeSound(deps, 'playHit');
      updateShellBadges();
      advanceTurn();

      optics.lastTrace = traceOpticsBeam(optics.puzzle, optics.angles);
      if (optics.lastTrace.solved) {
        safeSound(deps, 'playCoin');
        optics.winDelayAt = animTime + 0.55;
        flashMessage('Alle Herz-Kristalle & der Sensor leuchten!', '#34d399', 2.0);
      }
    }

    // -----------------------------------------------------------------------
    // [T] Prof.-Streng-Tipp
    // -----------------------------------------------------------------------

    function applyHint() {
      if (finished) return;
      usedHint = true;
      updateShellBadges();
      safeSound(deps, 'playCoin');

      if (variant.id === 'circuit_gates') {
        const stage = CIRCUIT_STAGES[circuit.stageIdx];
        const mismatch = stage.solution.findIndex((val, i) => circuit.switches[i] !== val);
        if (mismatch >= 0) {
          circuit.hintSwitch = mismatch;
          circuit.cursor = mismatch;
          const label = ['A', 'B', 'C', 'D'][mismatch];
          flashMessage(`Prof. Streng: „Kippe Schalter ${label} (auf ${stage.solution[mismatch] ? 'AN' : 'AUS'})!“`, '#fde047', 4.0);
        } else {
          flashMessage('Prof. Streng: „Alle Schalter stehen bereits perfekt!“', '#34d399', 2.6);
        }
      } else if (variant.id === 'codebreaker') {
        const unlocked = [0, 1, 2, 3].filter((i) => !codebreaker.locked[i] && codebreaker.active[i] !== codebreaker.secret[i]);
        const candidates = unlocked.length > 0 ? unlocked : [0, 1, 2, 3].filter((i) => !codebreaker.locked[i]);
        if (candidates.length > 0) {
          const pick = candidates[0];
          codebreaker.active[pick] = codebreaker.secret[pick];
          codebreaker.locked[pick] = true;
          codebreaker.cursor = pick;
          flashMessage(
            `Prof. Streng: „Feld ${pick + 1} ist fix: ${SYMBOL_NAMES[codebreaker.secret[pick]]}!“`,
            '#fde047',
            4.0
          );
        } else {
          flashMessage('Prof. Streng: „Alle 4 Felder sind bereits richtig gesetzt – drücke PRÜFEN!“', '#34d399', 3.0);
        }
      } else if (variant.id === 'balance_scale') {
        let added = 0;
        for (let i = 0; i < 8 && added < 3; i++) {
          if (i !== balance.heavyIndex && !balance.knownNormal.has(i)) {
            balance.knownNormal.add(i);
            added++;
          }
        }
        if (added > 0) {
          flashMessage(`Prof. Streng: „${added} garantiert normale Kugeln sind grün markiert!“`, '#34d399', 4.0);
        } else {
          flashMessage('Prof. Streng: „Es sind bereits alle möglichen Hinweise markiert.“', '#fde047', 2.4);
        }
      } else if (variant.id === 'laser_mirrors') {
        const wrongIdx = optics.puzzle.mirrors.findIndex((m, i) => optics.angles[i] !== m.sol);
        if (wrongIdx >= 0) {
          optics.angles[wrongIdx] = optics.puzzle.mirrors[wrongIdx].sol;
          optics.cursorC = optics.puzzle.mirrors[wrongIdx].c;
          optics.cursorR = optics.puzzle.mirrors[wrongIdx].r;
          optics.hintMirrorIdx = wrongIdx;
          optics.lastTrace = traceOpticsBeam(optics.puzzle, optics.angles);
          flashMessage(`Prof. Streng: „Spiegel bei (${optics.cursorC + 1}, ${optics.cursorR + 1}) ausgerichtet!“`, '#fde047', 3.5);
          if (optics.lastTrace.solved) {
            optics.winDelayAt = animTime + 0.55;
          }
        } else {
          flashMessage('Prof. Streng: „Alle Spiegel sitzen bereits perfekt!“', '#34d399', 2.6);
        }
      }
    }

    function toggleMode() {
      if (finished) return;
      twoPlayer = !twoPlayer;
      activeTurn = 0;
      updateShellBadges();
      safeSound(deps, 'playHit');
      flashMessage(
        twoPlayer ? '2P Team-Duell aktiviert: Ihr wechselt euch pro Zug ab!' : '1P Solo-Modus aktiviert.',
        '#38bdf8',
        2.5
      );
    }

    // -----------------------------------------------------------------------
    // autoSolve() Hook (synchronous clean victory for tests!)
    // -----------------------------------------------------------------------

    function autoSolve() {
      if (finished || destroyed) return;
      readyOverlay?.destroy?.();
      readyOverlay = null;

      if (variant.id === 'circuit_gates') {
        circuit.stageIdx = 0;
        circuit.switches = [...CIRCUIT_STAGES[0].solution];
        circuit.stageIdx = 1;
        circuit.switches = [...CIRCUIT_STAGES[1].solution];
        circuit.pendingAdvanceAt = 0;
        attempts = Math.max(attempts, 2);
        updateShellBadges();
        finish(true, 'Beide Liebes-Laser-Schaltkreise erfolgreich gezündet!');
      } else if (variant.id === 'codebreaker') {
        codebreaker.active = [...codebreaker.secret];
        codebreaker.locked = [true, true, true, true];
        submitCodebreakerGuess();
      } else if (variant.id === 'balance_scale') {
        balance.selected = balance.heavyIndex;
        submitBalanceGuess(balance.heavyIndex);
      } else if (variant.id === 'laser_mirrors') {
        optics.angles = optics.puzzle.mirrors.map((m) => m.sol);
        optics.lastTrace = traceOpticsBeam(optics.puzzle, optics.angles);
        optics.winDelayAt = 0;
        attempts = Math.max(attempts, 1);
        updateShellBadges();
        finish(true, `Optikbank ausgerichtet: Beide Herz-Kristalle & der Sensor leuchten!`);
      }
    }

    // Expose inspection hook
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
        autoSolve,
        forceFinish: (won = true) =>
          finish(won, won ? 'TUM-Logik Test-Sieg!' : 'TUM-Logik Test-Niederlage!'),
      });
    }

    // -----------------------------------------------------------------------
    // Renderers
    // -----------------------------------------------------------------------

    function renderCircuit() {
      const stage = CIRCUIT_STAGES[circuit.stageIdx];
      const ev = stage.evalFn(circuit.switches);
      const isStage2 = circuit.stageIdx === 1;
      const status = isStage2
        ? `${stage.name} · K1:${ev.core1} K2:${ev.core2}`
        : `${stage.name} · AUSGANG: ${ev.out ? 'AN (1)' : 'AUS (0)'}`;

      drawTopBar(ctx, variant, status, elapsedSec, twoPlayer, activeTurn, pMeta, animTime, profImg, ev.solved);

      // Subtle panel card
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      rr(ctx, 20, 68, CW - 40, 360, 14);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = INK;
      ctx.stroke();

      // Goal subtitle inside board
      ctx.fillStyle = ev.solved ? '#34d399' : '#bae6fd';
      ctx.font = '800 13.5px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(stage.goalText, CW / 2, 92);
      ctx.restore();

      // Helper for glowing neon wire
      const drawWire = (pts, active, colorOn = '#34d399') => {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        // Outer ink
        ctx.beginPath();
        pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
        ctx.strokeStyle = INK;
        ctx.lineWidth = 10;
        ctx.stroke();
        // Base wire
        ctx.strokeStyle = active ? colorOn : '#334155';
        ctx.lineWidth = 5;
        if (active) {
          ctx.shadowColor = colorOn;
          ctx.shadowBlur = 10;
        }
        ctx.stroke();
        // Animated dashed pulse along energized wire
        if (active) {
          ctx.shadowBlur = 0;
          ctx.strokeStyle = '#ecfdf5';
          ctx.lineWidth = 2;
          ctx.setLineDash([7, 11]);
          ctx.lineDashOffset = -animTime * 48;
          ctx.stroke();
        }
        ctx.restore();
      };

      const drawGate = (cx, cy, label, active, subLabel = '') => {
        ctx.save();
        const gw = 92;
        const gh = 54;
        ctx.fillStyle = INK;
        rr(ctx, cx - gw / 2 + 3, cy - gh / 2 + 3.5, gw, gh, 12);
        ctx.fill();
        ctx.fillStyle = active ? '#064e3b' : '#1e293b';
        rr(ctx, cx - gw / 2, cy - gh / 2, gw, gh, 12);
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = active ? '#34d399' : '#64748b';
        ctx.stroke();

        ctx.fillStyle = active ? '#ecfdf5' : '#cbd5e1';
        ctx.font = '900 16px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, cx, cy - (subLabel ? 6 : 0));
        if (subLabel) {
          ctx.fillStyle = active ? '#6ee7b7' : '#94a3b8';
          ctx.font = '800 10.5px ui-monospace, monospace';
          ctx.fillText(subLabel, cx, cy + 14);
        }
        // Output indicator dot
        ctx.fillStyle = active ? '#34d399' : '#475569';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx + gw / 2, cy, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      };

      const switchXs = 82;
      const switchYs = [138, 206, 286, 354];
      const swNames = ['A', 'B', 'C', 'D'];
      circuit.switchRects = [];

      if (!isStage2) {
        // Wires Stage 1: G1=UND(A,B), G2=ODER(C,D), G3=NICHT(G2), OUT=UND(G1,G3)
        const s = circuit.switches;
        drawWire([[switchXs + 48, switchYs[0]], [185, switchYs[0]], [185, 160], [260, 160]], s[0], '#22d3ee');
        drawWire([[switchXs + 48, switchYs[1]], [185, switchYs[1]], [185, 184], [260, 184]], s[1], '#22d3ee');
        drawWire([[switchXs + 48, switchYs[2]], [185, switchYs[2]], [185, 308], [260, 308]], s[2], '#22d3ee');
        drawWire([[switchXs + 48, switchYs[3]], [185, switchYs[3]], [185, 332], [260, 332]], s[3], '#22d3ee');

        drawWire([[352, 172], [478, 172], [478, 234], [516, 234]], ev.g1, '#34d399');
        drawWire([[352, 320], [412, 320]], ev.g2, '#facc15');
        drawWire([[492, 320], [492, 260], [516, 260]], ev.g3, '#34d399');
        drawWire([[608, 247], [676, 247]], ev.out, '#fb7185');

        drawGate(306, 172, 'UND', ev.g1, 'A & B');
        drawGate(306, 320, 'ODER', ev.g2, 'C | D');
        drawGate(452, 320, 'NICHT', ev.g3, '!G2');
        drawGate(562, 247, 'UND', ev.out, 'G1 & !G2');

        // Animated Heart-Laser Emitter
        const lx = 724;
        const ly = 247;
        ctx.save();
        if (ev.out) {
          const glow = ctx.createRadialGradient(lx, ly, 8, lx, ly, 62);
          glow.addColorStop(0, 'rgba(244, 114, 182, 0.85)');
          glow.addColorStop(1, 'rgba(244, 114, 182, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(lx, ly, 62, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = ev.out ? '#be185d' : '#1e293b';
        ctx.strokeStyle = ev.out ? '#fbcfe8' : '#475569';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(lx, ly, 38, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        drawHeart(ctx, lx, ly + 2, 18 + (ev.out ? Math.sin(animTime * 8) * 2.2 : 0), ev.out ? '#fb7185' : '#475569');
        ctx.fillStyle = ev.out ? '#f9a8d4' : '#94a3b8';
        ctx.font = '900 11.5px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ev.out ? 'LASER AN!' : 'LASER AUS', lx, ly + 56);
        ctx.restore();
      } else {
        // Stage 2: G1=XOR(A,B), G2=NICHT(C), K1=UND(G1,G2); G3=XOR(B,D), G4=NICHT(A), K2=UND(G3,G4)
        const s = circuit.switches;
        drawWire([[switchXs + 48, switchYs[0]], [176, switchYs[0]], [176, 146], [260, 146]], s[0], '#22d3ee');
        drawWire([[switchXs + 48, switchYs[1]], [192, switchYs[1]], [192, 170], [260, 170]], s[1], '#22d3ee');
        drawWire([[switchXs + 48, switchYs[2]], [210, switchYs[2]], [210, 232], [260, 232]], s[2], '#22d3ee');
        drawWire([[switchXs + 48, switchYs[1]], [204, switchYs[1]], [204, 294], [260, 294]], s[1], '#22d3ee');
        drawWire([[switchXs + 48, switchYs[3]], [222, switchYs[3]], [222, 318], [260, 318]], s[3], '#22d3ee');
        drawWire([[switchXs + 48, switchYs[0]], [164, switchYs[0]], [164, 376], [260, 376]], s[0], '#22d3ee');

        drawWire([[352, 158], [430, 158], [430, 182], [472, 182]], ev.g1, '#34d399');
        drawWire([[352, 232], [430, 232], [430, 204], [472, 204]], ev.g2, '#facc15');
        drawWire([[352, 306], [430, 306], [430, 326], [472, 326]], ev.g3, '#34d399');
        drawWire([[352, 376], [430, 376], [430, 348], [472, 348]], ev.g4, '#facc15');

        drawWire([[564, 193], [678, 193]], ev.core1, '#fb7185');
        drawWire([[564, 337], [678, 337]], ev.core2, '#38bdf8');

        drawGate(306, 158, 'XOR', ev.g1, 'A ≠ B');
        drawGate(306, 232, 'NICHT', ev.g2, '!C');
        drawGate(306, 306, 'XOR', ev.g3, 'B ≠ D');
        drawGate(306, 376, 'NICHT', ev.g4, '!A');
        drawGate(518, 193, 'UND', ev.core1, 'G1 & G2');
        drawGate(518, 337, 'UND', ev.core2, 'G3 & G4');

        // Two Laser Cores
        const drawCore = (cx, cy, label, on, col) => {
          ctx.save();
          if (on) {
            const g = ctx.createRadialGradient(cx, cy, 5, cx, cy, 48);
            g.addColorStop(0, col);
            g.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = g;
            ctx.globalAlpha = 0.6;
            ctx.beginPath();
            ctx.arc(cx, cy, 48, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
          }
          ctx.fillStyle = on ? col : '#1e293b';
          ctx.strokeStyle = on ? '#f8fafc' : '#475569';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.arc(cx, cy, 30, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          drawHeart(ctx, cx, cy + 2, 13, on ? '#ffffff' : '#475569');
          ctx.fillStyle = on ? '#ecfdf5' : '#94a3b8';
          ctx.font = '900 11.5px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(label, cx, cy + 44);
          ctx.restore();
        };
        drawCore(724, 193, ev.core1 ? 'K1: AN' : 'K1: AUS', ev.core1, '#ec4899');
        drawCore(724, 337, ev.core2 ? 'K2: AN' : 'K2: AUS', ev.core2, '#38bdf8');
      }

      // Draw toggle switches A, B, C, D
      for (let i = 0; i < 4; i++) {
        const rect = { x: switchXs - 46, y: switchYs[i] - 24, w: 94, h: 48 };
        circuit.switchRects.push(rect);
        const on = circuit.switches[i] === 1;
        const isCursor = circuit.cursor === i;
        const isHint = circuit.hintSwitch === i;

        ctx.save();
        if (isHint) {
          const pulse = 0.55 + Math.sin(animTime * 9) * 0.45;
          ctx.strokeStyle = `rgba(250, 204, 21, ${pulse})`;
          ctx.lineWidth = 5;
          rr(ctx, rect.x - 5, rect.y - 5, rect.w + 10, rect.h + 10, 14);
          ctx.stroke();
        } else if (isCursor) {
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 3.5;
          rr(ctx, rect.x - 4, rect.y - 4, rect.w + 8, rect.h + 8, 13);
          ctx.stroke();
        }

        drawPopButton(ctx, rect, `[${i + 1}] ${swNames[i]}: ${on ? '1' : '0'}`, {
          bg: on ? '#10b981' : '#334155',
          fg: on ? '#022c22' : '#e2e8f0',
          font: '900 14px system-ui, sans-serif',
          glow: on ? '#34d399' : null,
        });

        if (isHint) {
          ctx.fillStyle = '#facc15';
          ctx.font = '900 10px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('Kippen!', rect.x + rect.w / 2, rect.y - 10);
        }
        ctx.restore();
      }

      const foot =
        animTime < pulseMsgUntil && statusMessage
          ? statusMessage
          : 'Klicke Schalter [1]–[4] (oder ◀/▶ + SPACE) · Ziel: Alle Laser-Ausgänge auf AN (1)';
      drawFooterBar(ctx, foot, animTime < pulseMsgUntil ? statusTone : '#cbd5e1');
    }

    function renderCodebreaker() {
      const status = `Versuch ${Math.min(codebreaker.rows.length + 1, codebreaker.maxRows)}/${codebreaker.maxRows} · 4 verschiedene Symbole`;
      drawTopBar(ctx, variant, status, elapsedSec, twoPlayer, activeTurn, pMeta, animTime, profImg, false);

      // Left board: 7 guess rows
      const bx = 26;
      const by = 70;
      const bw = 468;
      const bh = 358;
      ctx.save();
      ctx.fillStyle = INK;
      rr(ctx, bx + 4, by + 4, bw, bh, 14);
      ctx.fill();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      rr(ctx, bx, by, bw, bh, 14);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.restore();

      // Header inside guess board
      ctx.fillStyle = '#94a3b8';
      ctx.font = '800 11px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('BISHERIGE VERSUCHE', bx + 20, by + 20);
      ctx.textAlign = 'right';
      ctx.fillText('FEEDBACK (🟢 Exakt · 🟡 Platz)', bx + bw - 18, by + 20);

      for (let r = 0; r < codebreaker.maxRows; r++) {
        const ry = by + 34 + r * 44;
        const entry = codebreaker.rows[r];
        ctx.save();
        ctx.fillStyle = entry ? 'rgba(30, 41, 59, 0.95)' : 'rgba(15, 23, 42, 0.55)';
        rr(ctx, bx + 14, ry, bw - 28, 38, 9);
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = entry ? '#475569' : 'rgba(71, 85, 105, 0.45)';
        ctx.stroke();

        ctx.fillStyle = entry ? '#facc15' : '#64748b';
        ctx.font = '900 12.5px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`#${r + 1}`, bx + 36, ry + 19);

        for (let s = 0; s < 4; s++) {
          const sx = bx + 86 + s * 64;
          ctx.fillStyle = entry ? '#0f172a' : 'rgba(30, 41, 59, 0.45)';
          ctx.strokeStyle = entry ? '#64748b' : 'rgba(100, 116, 139, 0.35)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(sx, ry + 19, 15.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          if (entry) {
            drawScienceSymbol(ctx, entry.guess[s], sx, ry + 19, 11.5);
          }
        }

        // Feedback pegs (4 slots in 2x2 grid or line)
        const pegStartX = bx + 344;
        for (let p = 0; p < 4; p++) {
          const px = pegStartX + p * 26;
          let pegColor = '#1e293b';
          let pegGlow = null;
          if (entry) {
            if (p < entry.exact) {
              pegColor = '#10b981';
              pegGlow = '#34d399';
            } else if (p < entry.exact + entry.misplaced) {
              pegColor = '#facc15';
              pegGlow = '#fde047';
            } else {
              pegColor = '#334155';
            }
          }
          ctx.save();
          if (pegGlow) {
            ctx.shadowColor = pegGlow;
            ctx.shadowBlur = 7;
          }
          ctx.fillStyle = pegColor;
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(px, ry + 19, 7.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      }

      // Right panel: Active row + Symbol Palette + Submit button
      const px = 514;
      const py = 70;
      const pw = 280;
      const ph = 358;
      ctx.save();
      ctx.fillStyle = INK;
      rr(ctx, px + 4, py + 4, pw, ph, 14);
      ctx.fill();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
      rr(ctx, px, py, pw, ph, 14);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#facc15';
      ctx.font = '900 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('AKTIVE EINGABE', px + pw / 2, py + 24);

      // 4 editable slots
      codebreaker.slotRects = [];
      for (let i = 0; i < 4; i++) {
        const sr = { x: px + 18 + i * 62, y: py + 42, w: 56, h: 68 };
        codebreaker.slotRects.push(sr);
        const sel = codebreaker.cursor === i;
        const locked = codebreaker.locked[i];

        ctx.save();
        ctx.fillStyle = locked ? 'rgba(6, 78, 59, 0.95)' : sel ? 'rgba(56, 189, 248, 0.22)' : '#1e293b';
        rr(ctx, sr.x, sr.y, sr.w, sr.h, 11);
        ctx.fill();
        ctx.lineWidth = sel ? 3.5 : 2.5;
        ctx.strokeStyle = locked ? '#34d399' : sel ? '#38bdf8' : INK;
        ctx.stroke();

        drawScienceSymbol(ctx, codebreaker.active[i], sr.x + sr.w / 2, sr.y + 30, 19);

        ctx.fillStyle = locked ? '#6ee7b7' : '#cbd5e1';
        ctx.font = '800 9.5px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(locked ? 'FIX ✓' : `Feld ${i + 1}`, sr.x + sr.w / 2, sr.y + 58);
        ctx.restore();
      }

      // Legend pill
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Wähle Symbol [1]–[5] oder ▲/▼:', px + pw / 2, py + 130);

      // 5 clickable science symbols palette
      codebreaker.paletteRects = [];
      for (let i = 0; i < 5; i++) {
        const col = i < 3 ? i : i - 3;
        const row = i < 3 ? 0 : 1;
        const itemW = 78;
        const itemH = 68;
        const startX = row === 0 ? px + 18 : px + 59;
        const ir = { x: startX + col * (itemW + 6), y: py + 144 + row * 76, w: itemW, h: itemH };
        codebreaker.paletteRects.push(ir);

        const isActiveSym = codebreaker.active[codebreaker.cursor] === i;
        ctx.save();
        ctx.fillStyle = INK;
        rr(ctx, ir.x + 2, ir.y + 2.5, ir.w, ir.h, 10);
        ctx.fill();
        ctx.fillStyle = isActiveSym ? 'rgba(250, 204, 21, 0.22)' : '#1e293b';
        rr(ctx, ir.x, ir.y, ir.w, ir.h, 10);
        ctx.fill();
        ctx.lineWidth = isActiveSym ? 3 : 2.2;
        ctx.strokeStyle = isActiveSym ? '#facc15' : '#475569';
        ctx.stroke();

        drawScienceSymbol(ctx, i, ir.x + ir.w / 2, ir.y + 26, 16);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '800 10.5px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`[${i + 1}] ${SYMBOL_NAMES[i]}`, ir.x + ir.w / 2, ir.y + 56);
        ctx.restore();
      }

      // Submit button
      codebreaker.submitRect = { x: px + 20, y: py + 300, w: pw - 40, h: 44 };
      drawPopButton(ctx, codebreaker.submitRect, '✓ CODE PRÜFEN [ENTER]', {
        bg: '#10b981',
        fg: '#022c22',
        font: '900 14px system-ui, sans-serif',
        glow: '#34d399',
      });

      const foot =
        animTime < pulseMsgUntil && statusMessage
          ? statusMessage
          : '4 verschiedene Symbole · 🟢 Exakte Position · 🟡 Richtiges Symbol, falscher Platz';
      drawFooterBar(ctx, foot, animTime < pulseMsgUntil ? statusTone : '#cbd5e1');
    }

    function renderBalanceScale() {
      const status = `Wägungen übrig: ${balance.weighingsLeft}/2 · Kugel #${balance.selected + 1} gewählt`;
      drawTopBar(ctx, variant, status, elapsedSec, twoPlayer, activeTurn, pMeta, animTime, profImg, false);

      // Legend strip inside board top
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      rr(ctx, 20, 66, CW - 40, 28, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(234, 179, 8, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#fde68a';
      ctx.font = '800 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        'Ziel: Finde die 1 schwerere Goldkugel (1–8) mit max. 2 Wägungen! Tipp: 3 gegen 3 starten.',
        CW / 2,
        80
      );
      ctx.restore();

      // Draw animated brass balance scale
      const pivotX = 330;
      const pivotY = 178;
      const armLen = 165;
      const cosA = Math.cos(balance.scaleAngle);
      const sinA = Math.sin(balance.scaleAngle);
      const leftX = pivotX - cosA * armLen;
      const leftY = pivotY - sinA * armLen;
      const rightX = pivotX + cosA * armLen;
      const rightY = pivotY + sinA * armLen;

      // Pedestal base
      ctx.save();
      ctx.fillStyle = '#78350f';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      rr(ctx, pivotX - 74, 286, 148, 22, 8);
      ctx.fill();
      ctx.stroke();

      // Pillar
      ctx.fillStyle = '#d97706';
      rr(ctx, pivotX - 11, pivotY - 4, 22, 114, 6);
      ctx.fill();
      ctx.stroke();

      // Beam
      ctx.strokeStyle = INK;
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(leftX, leftY);
      ctx.lineTo(rightX, rightY);
      ctx.stroke();

      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(leftX, leftY);
      ctx.lineTo(rightX, rightY);
      ctx.stroke();

      // Pivot crown
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(pivotX, pivotY, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Left & Right hanging pans
      const panDrop = 74;
      const drawPan = (hx, hy, label, count) => {
        const py = hy + panDrop;
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(hx - 62, py);
        ctx.moveTo(hx, hy);
        ctx.lineTo(hx + 62, py);
        ctx.stroke();

        ctx.fillStyle = '#eab308';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(hx - 74, py);
        ctx.lineTo(hx + 74, py);
        ctx.lineTo(hx + 58, py + 18);
        ctx.lineTo(hx - 58, py + 18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = INK;
        ctx.font = '900 10.5px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${label} (${count})`, hx, py + 9.5);
        return { x: hx, y: py };
      };

      const leftItems = [];
      const rightItems = [];
      const trayItems = [];
      for (let i = 0; i < 8; i++) {
        if (balance.panAssign[i] === -1) leftItems.push(i);
        else if (balance.panAssign[i] === 1) rightItems.push(i);
        else trayItems.push(i);
      }

      const lPan = drawPan(leftX, leftY, 'LINKS', leftItems.length);
      const rPan = drawPan(rightX, rightY, 'RECHTS', rightItems.length);
      ctx.restore();

      // History card on right side
      const hx = 588;
      const hy = 104;
      const hw = 212;
      const hh = 200;
      ctx.save();
      ctx.fillStyle = INK;
      rr(ctx, hx + 3, hy + 3, hw, hh, 12);
      ctx.fill();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      rr(ctx, hx, hy, hw, hh, 12);
      ctx.fill();
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = INK;
      ctx.stroke();

      ctx.fillStyle = '#facc15';
      ctx.font = '900 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⚖️ MESSPROTOKOLL', hx + hw / 2, hy + 22);

      for (let r = 0; r < 2; r++) {
        const entry = balance.history[r];
        const ry = hy + 42 + r * 62;
        ctx.fillStyle = entry ? 'rgba(30, 41, 59, 0.96)' : 'rgba(30, 41, 59, 0.45)';
        rr(ctx, hx + 12, ry, hw - 24, 52, 9);
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = entry ? '#eab308' : '#334155';
        ctx.stroke();

        ctx.textAlign = 'center';
        if (entry) {
          ctx.fillStyle = '#94a3b8';
          ctx.font = '800 10px system-ui, sans-serif';
          ctx.fillText(`Wägung ${entry.num}`, hx + hw / 2, ry + 15);
          ctx.fillStyle = '#f8fafc';
          ctx.font = '900 12.5px ui-monospace, monospace';
          ctx.fillText(`[${entry.left.join(',')}] ${entry.cmp} [${entry.right.join(',')}]`, hx + hw / 2, ry + 35);
        } else {
          ctx.fillStyle = '#64748b';
          ctx.font = '700 11.5px system-ui, sans-serif';
          ctx.fillText(`Wägung ${r + 1}: offen`, hx + hw / 2, ry + 26);
        }
      }

      // Weighing counter pill
      ctx.fillStyle = balance.weighingsLeft > 0 ? '#064e3b' : '#7f1d1d';
      rr(ctx, hx + 16, hy + 166, hw - 32, 24, 7);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = '900 11px system-ui, sans-serif';
      ctx.fillText(
        balance.weighingsLeft > 0 ? `Noch ${balance.weighingsLeft} Wägung${balance.weighingsLeft === 1 ? '' : 'en'}` : 'Jetzt Kugel wählen!',
        hx + hw / 2,
        hy + 178.5
      );
      ctx.restore();

      // Tray container below scale
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      rr(ctx, 20, 320, CW - 40, 62, 12);
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = '#475569';
      ctx.stroke();

      ctx.fillStyle = '#64748b';
      ctx.font = '800 10px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('ABLAGE (1–8):', 32, 333);
      ctx.restore();

      // Compute & draw spheres (both on pans and on tray!)
      balance.sphereRects = new Array(8);
      const drawSphere = (i, cx, cy, r = 21) => {
        const isSel = balance.selected === i;
        const isNorm = balance.knownNormal.has(i);
        balance.sphereRects[i] = { x: cx - r, y: cy - r, w: r * 2, h: r * 2 };

        ctx.save();
        if (isSel) {
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
          ctx.stroke();
        }
        const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 2, cx, cy, r);
        if (isNorm) {
          grad.addColorStop(0, '#bbf7d0');
          grad.addColorStop(1, '#10b981');
        } else {
          grad.addColorStop(0, '#fef08a');
          grad.addColorStop(0.65, '#eab308');
          grad.addColorStop(1, '#a16207');
        }
        ctx.fillStyle = grad;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = INK;
        ctx.font = '900 15px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(i + 1), cx, cy + 0.5);

        if (isNorm) {
          ctx.fillStyle = '#065f46';
          ctx.font = '900 9.5px system-ui, sans-serif';
          ctx.fillText('✓', cx + r - 4, cy - r + 5);
        }
        ctx.restore();
      };

      // Draw pan spheres stacked neatly
      leftItems.forEach((idx, pos) => {
        const col = pos % 3;
        const row = Math.floor(pos / 3);
        drawSphere(idx, lPan.x - 36 + col * 36, lPan.y - 18 - row * 34, 16.5);
      });
      rightItems.forEach((idx, pos) => {
        const col = pos % 3;
        const row = Math.floor(pos / 3);
        drawSphere(idx, rPan.x - 36 + col * 36, rPan.y - 18 - row * 34, 16.5);
      });
      // Draw tray spheres in fixed 1..8 slots or compact row
      for (let i = 0; i < 8; i++) {
        if (balance.panAssign[i] === 0) {
          drawSphere(i, 152 + i * 76, 353, 21);
        } else {
          // Draw faint placeholder slot on tray
          ctx.save();
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(152 + i * 76, 353, 19, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
          ctx.font = '800 11px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(balance.panAssign[i] === -1 ? 'L' : 'R', 152 + i * 76, 353);
          ctx.restore();
        }
      }

      // Action button row inside canvas
      const byBtn = 392;
      balance.btnLeft = { x: 20, y: byBtn, w: 112, h: 38 };
      balance.btnRight = { x: 140, y: byBtn, w: 112, h: 38 };
      balance.btnTray = { x: 260, y: byBtn, w: 112, h: 38 };
      balance.btnClear = { x: 380, y: byBtn, w: 108, h: 38 };
      balance.btnWeigh = { x: 496, y: byBtn, w: 142, h: 38 };
      balance.btnSolve = { x: 646, y: byBtn, w: 154, h: 38 };

      drawPopButton(ctx, balance.btnLeft, '[L] LINKS', { bg: '#38bdf8', font: '900 12px system-ui, sans-serif' });
      drawPopButton(ctx, balance.btnRight, '[R] RECHTS', { bg: '#a78bfa', font: '900 12px system-ui, sans-serif' });
      drawPopButton(ctx, balance.btnTray, '[D] ABLAGE', { bg: '#94a3b8', font: '900 12px system-ui, sans-serif' });
      drawPopButton(ctx, balance.btnClear, '[C] LEEREN', { bg: '#475569', fg: '#f8fafc', font: '900 12px system-ui, sans-serif' });
      drawPopButton(ctx, balance.btnWeigh, '[W] WÄGEN', {
        bg: '#facc15',
        disabled: balance.weighingsLeft <= 0,
        font: '900 12.5px system-ui, sans-serif',
      });
      drawPopButton(ctx, balance.btnSolve, `[G] LÖSEN (#${balance.selected + 1})`, {
        bg: '#10b981',
        fg: '#022c22',
        font: '900 12.5px system-ui, sans-serif',
        glow: '#34d399',
      });

      const foot =
        animTime < pulseMsgUntil && statusMessage
          ? statusMessage
          : 'Kugel anklicken (oder ◀/▶) · [L]/[R] auflegen · [W]/[SPACE] wägen · [G]/[ENTER] tippen';
      drawFooterBar(ctx, foot, animTime < pulseMsgUntil ? statusTone : '#cbd5e1');
    }

    function renderLaserMirrors() {
      const p = optics.puzzle;
      const tr = optics.lastTrace || traceOpticsBeam(p, optics.angles);
      const status = `Kristalle: ${tr.hitCrystals.size}/${p.crystals.length} · Sensor: ${tr.hitSensor ? 'AN ✓' : 'AUS'}`;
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
      ctx.lineWidth = 3.5;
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
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
          ctx.lineWidth = 1;
          ctx.strokeRect(cx, cy, cs, cs);
        }
      }

      // Draw Emitter on left wall
      const ex = gx - 24;
      const ey = gy + (p.emitterRow + 0.5) * cs;
      ctx.save();
      ctx.fillStyle = INK;
      rr(ctx, ex - 22 + 2, ey - 18 + 2, 34, 36, 8);
      ctx.fill();
      ctx.fillStyle = '#0284c7';
      rr(ctx, ex - 22, ey - 18, 34, 36, 8);
      ctx.fill();
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = INK;
      ctx.stroke();
      ctx.fillStyle = '#e0f2fe';
      ctx.font = '900 10px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('LASER', ex - 5, ey);
      ctx.restore();

      // Draw Sensor Receiver
      ctx.save();
      let sx = gx + gw + 18;
      let sy = gy + (p.sensor.row + 0.5) * cs;
      if (p.sensor.side === 'bottom') {
        sx = gx + (p.sensor.col + 0.5) * cs;
        sy = gy + gh + 18;
      }
      ctx.fillStyle = tr.hitSensor ? '#10b981' : '#334155';
      ctx.strokeStyle = tr.hitSensor ? '#ecfdf5' : INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sx, sy, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tr.hitSensor ? '#022c22' : '#cbd5e1';
      ctx.font = '900 9.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tr.hitSensor ? 'AN ✓' : 'ZIEL', sx, sy + 0.5);
      ctx.restore();

      // Draw Solid Lab Blocks
      p.blocks.forEach((b) => {
        const bx = gx + b.c * cs + 6;
        const by = gy + b.r * cs + 6;
        const bw = cs - 12;
        ctx.save();
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2.8;
        rr(ctx, bx, by, bw, bw, 8);
        ctx.fill();
        ctx.stroke();
        // Crosshatch stripes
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

      // Draw glowing laser beam
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const drawBeamPath = () => {
        ctx.beginPath();
        tr.points.forEach((pt, idx) => {
          const px = gx + pt.x * cs;
          const py = gy + pt.y * cs;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
      };
      // Soft outer glow
      drawBeamPath();
      ctx.strokeStyle = tr.solved ? 'rgba(52, 211, 153, 0.4)' : 'rgba(34, 211, 238, 0.35)';
      ctx.lineWidth = 14;
      ctx.stroke();
      // Core beam
      drawBeamPath();
      ctx.strokeStyle = tr.solved ? '#34d399' : '#22d3ee';
      ctx.lineWidth = 4.5;
      ctx.stroke();
      // Animated photon dash
      drawBeamPath();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 14]);
      ctx.lineDashOffset = -animTime * 80;
      ctx.stroke();
      ctx.restore();

      // Draw Heart-Crystals
      p.crystals.forEach((cr, idx) => {
        const cx = gx + (cr.c + 0.5) * cs;
        const cy = gy + (cr.r + 0.5) * cs;
        const lit = tr.hitCrystals.has(idx);
        ctx.save();
        if (lit) {
          const g = ctx.createRadialGradient(cx, cy, 3, cx, cy, 32);
          g.addColorStop(0, 'rgba(244, 114, 182, 0.8)');
          g.addColorStop(1, 'rgba(244, 114, 182, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(cx, cy, 32, 0, Math.PI * 2);
          ctx.fill();
        }
        drawHeart(ctx, cx, cy + 2, 14 + (lit ? Math.sin(animTime * 7) * 1.5 : 0), lit ? '#fb7185' : '#64748b');
        ctx.restore();
      });

      // Draw Rotatable 45° Mirrors
      p.mirrors.forEach((m, idx) => {
        const cx = gx + (m.c + 0.5) * cs;
        const cy = gy + (m.r + 0.5) * cs;
        const angle = optics.angles[idx];
        const isHint = optics.hintMirrorIdx === idx;

        ctx.save();
        ctx.translate(cx, cy);
        if (isHint) {
          ctx.strokeStyle = '#facc15';
          ctx.lineWidth = 3.5;
          rr(ctx, -cs * 0.44, -cs * 0.44, cs * 0.88, cs * 0.88, 9);
          ctx.stroke();
        }
        ctx.rotate(angle === '/' ? -Math.PI / 4 : Math.PI / 4);
        // Mirror backing
        ctx.fillStyle = '#090d16';
        rr(ctx, -27, -6.5, 54, 13, 4);
        ctx.fill();
        // Reflective glass strip
        ctx.fillStyle = '#e0f2fe';
        rr(ctx, -24, -4, 48, 8, 3);
        ctx.fill();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      });

      // Cursor highlight
      ctx.save();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3.5;
      rr(ctx, gx + optics.cursorC * cs + 2, gy + optics.cursorR * cs + 2, cs - 4, cs - 4, 8);
      ctx.stroke();
      ctx.restore();

      // Side Legend Card
      const lx = 556;
      const ly = 74;
      const lw = 242;
      const lh = 330;
      ctx.save();
      ctx.fillStyle = INK;
      rr(ctx, lx + 4, ly + 4, lw, lh, 14);
      ctx.fill();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      rr(ctx, lx, ly, lw, lh, 14);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = INK;
      ctx.stroke();

      ctx.fillStyle = '#22d3ee';
      ctx.font = '900 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(p.name, lx + lw / 2, ly + 26);

      const items = [
        { k: 'Herz-Kristalle', v: `${tr.hitCrystals.size} / ${p.crystals.length}`, ok: tr.hitCrystals.size === p.crystals.length },
        { k: 'Ziel-Sensor', v: tr.hitSensor ? 'GETROFFEN ✓' : 'noch dunkel', ok: tr.hitSensor },
        { k: 'Spiegel auf Bank', v: `${p.mirrors.length} drehbar`, ok: false },
      ];
      items.forEach((it, idx) => {
        const iy = ly + 62 + idx * 52;
        ctx.fillStyle = '#1e293b';
        rr(ctx, lx + 16, iy, lw - 32, 42, 9);
        ctx.fill();
        ctx.strokeStyle = it.ok ? '#34d399' : '#334155';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.textAlign = 'left';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '800 11px system-ui, sans-serif';
        ctx.fillText(it.k, lx + 28, iy + 15);
        ctx.fillStyle = it.ok ? '#6ee7b7' : '#f8fafc';
        ctx.font = '900 13px system-ui, sans-serif';
        ctx.fillText(it.v, lx + 28, iy + 32);
      });

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '700 11.5px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Klicke Spiegel oder drücke', lx + lw / 2, ly + 244);
      ctx.fillText('SPACE / ENTER zum Drehen (/ ↔ \\).', lx + lw / 2, ly + 262);
      ctx.fillStyle = '#facc15';
      ctx.font = '800 11.5px system-ui, sans-serif';
      ctx.fillText('💡 Tipp [T] richtet 1 Spiegel aus!', lx + lw / 2, ly + 294);
      ctx.restore();

      const foot =
        animTime < pulseMsgUntil && statusMessage
          ? statusMessage
          : 'Der Laser leuchtet durch Herz-Kristalle hindurch & stoppt an dunklen Blöcken!';
      drawFooterBar(ctx, foot, animTime < pulseMsgUntil ? statusTone : '#cbd5e1');
    }

    function render() {
      if (!ctx) return;
      drawBlueprintBackdrop(ctx, variant.accent);
      if (variant.id === 'circuit_gates') renderCircuit();
      else if (variant.id === 'codebreaker') renderCodebreaker();
      else if (variant.id === 'balance_scale') renderBalanceScale();
      else if (variant.id === 'laser_mirrors') renderLaserMirrors();
    }

    // -----------------------------------------------------------------------
    // Pointer & Keyboard Handlers
    // -----------------------------------------------------------------------

    function onPointerMove(e) {
      if (finished || readyOverlay?.isWaiting?.()) return;
      if (variant.id === 'laser_mirrors') {
        const pt = getCanvasPointer(canvas, e.clientX, e.clientY);
        const c = Math.floor((pt.x - optics.gridX) / optics.cellSize);
        const r = Math.floor((pt.y - optics.gridY) / optics.cellSize);
        if (c >= 0 && c < OPTICS_COLS && r >= 0 && r < OPTICS_ROWS) {
          optics.cursorC = c;
          optics.cursorR = r;
        }
      }
    }

    function onPointerDown(e) {
      if (finished || readyOverlay?.isWaiting?.()) return;
      const pt = getCanvasPointer(canvas, e.clientX, e.clientY);

      if (variant.id === 'circuit_gates') {
        if (circuit.pendingAdvanceAt > 0) {
          advanceCircuitStageNow();
          return;
        }
        const hit = circuit.switchRects.findIndex((r) => pointInRect(pt.x, pt.y, r));
        if (hit >= 0) toggleCircuitSwitch(hit);
      } else if (variant.id === 'codebreaker') {
        const sHit = codebreaker.slotRects.findIndex((r) => pointInRect(pt.x, pt.y, r));
        if (sHit >= 0) {
          codebreaker.cursor = sHit;
          safeSound(deps, 'playHit');
          return;
        }
        const pHit = codebreaker.paletteRects.findIndex((r) => pointInRect(pt.x, pt.y, r));
        if (pHit >= 0) {
          setCodebreakerSlot(codebreaker.cursor, pHit);
          return;
        }
        if (pointInRect(pt.x, pt.y, codebreaker.submitRect)) {
          submitCodebreakerGuess();
        }
      } else if (variant.id === 'balance_scale') {
        const sHit = balance.sphereRects.findIndex((r) => pointInRect(pt.x, pt.y, r));
        if (sHit >= 0) {
          balance.selected = sHit;
          safeSound(deps, 'playHit');
          return;
        }
        if (pointInRect(pt.x, pt.y, balance.btnLeft)) assignSphere(balance.selected, -1);
        else if (pointInRect(pt.x, pt.y, balance.btnRight)) assignSphere(balance.selected, 1);
        else if (pointInRect(pt.x, pt.y, balance.btnTray)) assignSphere(balance.selected, 0);
        else if (pointInRect(pt.x, pt.y, balance.btnClear)) clearScalePans();
        else if (pointInRect(pt.x, pt.y, balance.btnWeigh)) weighScale();
        else if (pointInRect(pt.x, pt.y, balance.btnSolve)) submitBalanceGuess(balance.selected);
      } else if (variant.id === 'laser_mirrors') {
        const c = Math.floor((pt.x - optics.gridX) / optics.cellSize);
        const r = Math.floor((pt.y - optics.gridY) / optics.cellSize);
        if (c >= 0 && c < OPTICS_COLS && r >= 0 && r < OPTICS_ROWS) {
          optics.cursorC = c;
          optics.cursorR = r;
          rotateMirrorAt(c, r);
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

      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        e.preventDefault();
      }

      if (k === 't') {
        applyHint();
        return;
      }
      if (k === 'm') {
        toggleMode();
        return;
      }

      if (variant.id === 'circuit_gates') {
        if (circuit.pendingAdvanceAt > 0) {
          if (k === ' ' || k === 'enter') advanceCircuitStageNow();
          return;
        }
        if (['1', '2', '3', '4'].includes(k)) toggleCircuitSwitch(Number(k) - 1);
        else if (k === 'arrowleft' || k === 'arrowup' || k === 'a' || k === 'w') circuit.cursor = (circuit.cursor + 3) % 4;
        else if (k === 'arrowright' || k === 'arrowdown' || k === 'd' || k === 's') circuit.cursor = (circuit.cursor + 1) % 4;
        else if (k === ' ' || k === 'enter') toggleCircuitSwitch(circuit.cursor);
      } else if (variant.id === 'codebreaker') {
        if (k === 'arrowleft' || k === 'a') codebreaker.cursor = (codebreaker.cursor + 3) % 4;
        else if (k === 'arrowright' || k === 'd') codebreaker.cursor = (codebreaker.cursor + 1) % 4;
        else if (k === 'arrowup' || k === 'w') setCodebreakerSlot(codebreaker.cursor, codebreaker.active[codebreaker.cursor] + 1);
        else if (k === 'arrowdown' || k === 's') setCodebreakerSlot(codebreaker.cursor, codebreaker.active[codebreaker.cursor] + 4);
        else if (['1', '2', '3', '4', '5'].includes(k)) setCodebreakerSlot(codebreaker.cursor, Number(k) - 1);
        else if (k === 'enter' || k === ' ') submitCodebreakerGuess();
      } else if (variant.id === 'balance_scale') {
        if (k === 'arrowleft' || k === 'a') balance.selected = (balance.selected + 7) % 8;
        else if (k === 'arrowright') balance.selected = (balance.selected + 1) % 8;
        else if (k === 'l') assignSphere(balance.selected, -1);
        else if (k === 'r') assignSphere(balance.selected, 1);
        else if (k === 'd' || k === '0') assignSphere(balance.selected, 0);
        else if (k === 'c') clearScalePans();
        else if (k === 'w' || k === ' ') weighScale();
        else if (k === 'g' || k === 'enter') submitBalanceGuess(balance.selected);
        else if (['1', '2', '3', '4', '5', '6', '7', '8'].includes(k)) {
          balance.selected = Number(k) - 1;
          safeSound(deps, 'playHit');
        }
      } else if (variant.id === 'laser_mirrors') {
        if (k === 'arrowleft' || k === 'a') optics.cursorC = (optics.cursorC + OPTICS_COLS - 1) % OPTICS_COLS;
        else if (k === 'arrowright' || k === 'd') optics.cursorC = (optics.cursorC + 1) % OPTICS_COLS;
        else if (k === 'arrowup' || k === 'w') optics.cursorR = (optics.cursorR + OPTICS_ROWS - 1) % OPTICS_ROWS;
        else if (k === 'arrowdown' || k === 's') optics.cursorR = (optics.cursorR + 1) % OPTICS_ROWS;
        else if (k === ' ' || k === 'enter') rotateMirrorAt(optics.cursorC, optics.cursorR);
      }
    }

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    hintBtn.addEventListener('click', applyHint);
    modeBtn.addEventListener('click', toggleMode);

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

        // Auto-advance circuit stage 1 -> stage 2
        if (variant.id === 'circuit_gates' && circuit.pendingAdvanceAt > 0 && animTime >= circuit.pendingAdvanceAt) {
          advanceCircuitStageNow();
        }
        // Smooth balance scale spring physics
        if (variant.id === 'balance_scale') {
          const force = (balance.targetAngle - balance.scaleAngle) * 26;
          balance.scaleVel = (balance.scaleVel + force * dt) * Math.exp(-5.4 * dt);
          balance.scaleAngle += balance.scaleVel * dt;
        }
        // Delayed victory glow for laser optics
        if (variant.id === 'laser_mirrors' && optics.winDelayAt > 0 && animTime >= optics.winDelayAt) {
          optics.winDelayAt = 0;
          finish(true, `Optikbank ausgerichtet: Beide Herz-Kristalle & der Sensor leuchten!`);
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
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
      hintBtn.removeEventListener('click', applyHint);
      modeBtn.removeEventListener('click', toggleMode);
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
