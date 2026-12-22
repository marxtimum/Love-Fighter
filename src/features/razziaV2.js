// Project Love Fighter V2 – Sendlinger Dachgeschoss-Razzia 2.0
// Neo-Retro Pop-Art illustrated attic floorplan with 2 gameplay phases:
// Phase 1: Versteck-Sprint (evidence hiding, Rollkueche tip hazard, Coffee decoy)
// Phase 2: SEK-Durchsuchung (ray-clipped flashlight cones, Obermeier distraction)

import { mountComicStageShell } from '../ui/comicStageShell.js';
import { mountReadyOverlay } from '../ui/readyOverlay.js';

const INK = '#090d16';
const CW = 820;
const CH = 470;
const COFFEE_POS = { x: 215, y: 122 };
const DOOR_POS = { x: 448, y: 438 };

const EVIDENCE_POOL = [
  { id: 'cash', emoji: '💶', label: 'Bargeld-Bündel', x: 256, y: 374, color: '#22c55e' },
  { id: 'phone', emoji: '📱', label: 'Zweithandy', x: 642, y: 186, color: '#38bdf8' },
  { id: 'plate', emoji: '💵', label: 'Druckplatte', x: 472, y: 112, color: '#eab308' },
  { id: 'picks', emoji: '🗝️', label: 'Dietrich-Set', x: 492, y: 392, color: '#f97316' },
  { id: 'file', emoji: '📂', label: 'Geheimakte', x: 696, y: 274, color: '#f43f5e' },
  { id: 'watch', emoji: '⌚', label: 'Gold-Chrono', x: 158, y: 102, color: '#facc15' },
];

// Structural interior walls and balcony rail (used for both collision and ray-clipped cones)
const WALLS = [
  // Outer border thickness for rays
  { x: 0, y: 0, w: 28, h: CH, structural: true },
  { x: 792, y: 0, w: 28, h: CH, structural: true },
  { x: 0, y: 0, w: CW, h: 26, structural: true },
  { x: 0, y: 444, w: CW, h: 26, structural: true },
  // Balcony dusk skyline + wrought-iron railing barrier (walkable balcony starts y >= 84)
  { x: 522, y: 26, w: 270, h: 56, structural: false, isRail: true },
  // Kitchen top counter (collision block)
  { x: 30, y: 28, w: 206, h: 42, structural: false, isCounter: true },
  // Kitchen bottom wall (doorway x: 186..292)
  { x: 28, y: 194, w: 158, h: 10, structural: true },
  // Kitchen right wall (doorway y: 104..194)
  { x: 292, y: 26, w: 10, h: 78, structural: true },
  // Balcony left sliding wall (doorway y: 116..186)
  { x: 522, y: 26, w: 10, h: 90, structural: true },
  { x: 522, y: 186, w: 10, h: 42, structural: true },
  // Balcony bottom wall separating balcony and bathroom
  { x: 522, y: 222, w: 270, h: 10, structural: true },
  // Living room / hallway divider (doorway y: 274..356)
  { x: 326, y: 204, w: 10, h: 70, structural: true },
  { x: 326, y: 356, w: 10, h: 88, structural: true },
  // Study alcove upper wall (wide archway x: 406..522)
  { x: 326, y: 204, w: 80, h: 10, structural: true },
  // Hallway / bathroom divider (doorway y: 290..368)
  { x: 564, y: 222, w: 10, h: 68, structural: true },
  { x: 564, y: 368, w: 10, h: 76, structural: true },
];

// Ray-blocking walls exclude the low railing/counter so flashlight cones feel natural
const LIGHT_BLOCKING_WALLS = WALLS.filter((w) => w.structural);

// Connected doorway waypoint graph for wall-safe officer navigation
const NAV_NODES = {
  entry: { x: 448, y: 410, next: ['hall_mid'] },
  hall_mid: { x: 448, y: 328, next: ['entry', 'hall_top', 'living_door', 'bath_door'] },
  hall_top: { x: 452, y: 224, next: ['hall_mid', 'lounge', 'study_nook'] },
  study_nook: { x: 382, y: 266, next: ['hall_top', 'hall_mid'] },
  lounge: { x: 424, y: 146, next: ['hall_top', 'kitchen_door', 'balcony_door'] },
  kitchen_door: { x: 268, y: 148, next: ['lounge', 'kitchen_mid', 'kitchen_south'] },
  kitchen_mid: { x: 184, y: 132, next: ['kitchen_door', 'kitchen_south'] },
  kitchen_south: { x: 238, y: 218, next: ['kitchen_door', 'kitchen_mid', 'living_mid'] },
  living_door: { x: 318, y: 316, next: ['hall_mid', 'living_mid'] },
  living_mid: { x: 214, y: 320, next: ['living_door', 'kitchen_south', 'living_sofa'] },
  living_sofa: { x: 152, y: 336, next: ['living_mid'] },
  balcony_door: { x: 528, y: 150, next: ['lounge', 'balcony_mid'] },
  balcony_mid: { x: 632, y: 152, next: ['balcony_door'] },
  bath_door: { x: 568, y: 328, next: ['hall_mid', 'bath_mid'] },
  bath_mid: { x: 668, y: 332, next: ['bath_door', 'bath_wash', 'bath_wc'] },
  bath_wash: { x: 626, y: 314, next: ['bath_mid', 'bath_door'] },
  bath_wc: { x: 694, y: 382, next: ['bath_mid'] },
};

const NAV_KEYS = Object.keys(NAV_NODES);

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

function resolveCircleWalls(x, y, r, walls) {
  let nx = x;
  let ny = y;
  for (let pass = 0; pass < 2; pass++) {
    for (const w of walls) {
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
          // Inside rect fallback: push along nearest edge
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
  return { x: clamp(nx, 38, CW - 38), y: clamp(ny, 38, CH - 38) };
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

function castLightRay(ox, oy, angle, maxDist) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  let best = maxDist;
  for (const w of LIGHT_BLOCKING_WALLS) {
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

function hasLineOfSight(ax, ay, bx, by) {
  const d = dist(ax, ay, bx, by);
  if (d < 1) return true;
  const ang = Math.atan2(by - ay, bx - ax);
  const hit = castLightRay(ax, ay, ang, d);
  return hit >= d - 4;
}

function nearestNavNode(x, y) {
  let bestKey = 'hall_mid';
  let bestD = Infinity;
  for (const k of NAV_KEYS) {
    const n = NAV_NODES[k];
    const d = dist(x, y, n.x, n.y);
    if (d < bestD) {
      bestD = d;
      bestKey = k;
    }
  }
  return bestKey;
}

function findPath(startKey, goalKey) {
  if (startKey === goalKey) return [goalKey];
  const queue = [[startKey]];
  const visited = new Set([startKey]);
  while (queue.length) {
    const path = queue.shift();
    const cur = path[path.length - 1];
    const neighbors = NAV_NODES[cur]?.next || [];
    for (const nxt of neighbors) {
      if (nxt === goalKey) return [...path, nxt];
      if (!visited.has(nxt)) {
        visited.add(nxt);
        queue.push([...path, nxt]);
      }
    }
  }
  return [goalKey];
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

function drawInkRect(ctx, x, y, w, h, r, fill, stroke = INK, lw = 2.5) {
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

export function launchRazziaV2(
  container,
  playerId = 'prollo',
  isPanicRaid = false,
  extraTimeBonus = 0,
  deps = {},
  onFinish = () => {}
) {
  const hasHostAbort = Boolean(
    container?.closest?.('.modal-card')?.querySelector?.('.minigame-abort-bar') ||
      container?.classList?.contains?.('minigame-stage-host')
  );

  // Game state
  const phase1Duration = (isPanicRaid ? 23 : 26) + Math.max(0, Number(extraTimeBonus) || 0);
  const phase2Duration = 15.0;
  const totalItems = isPanicRaid ? 6 : 5;

  let phase = 'scramble'; // 'scramble' | 'search' | 'ended'
  let timeLeft = phase1Duration;
  let noise = 0;
  let detectionMeter = 0;
  let decoyActive = false;
  let rollkuecheTipped = false;
  let hpDamage = 0;
  let finished = false;
  let cleanedUp = false;
  let elapsed = 0;
  let stunTimer = 0;
  let distractCooldown = 0;
  let screenShake = 0;
  let phase2DelayTimer = 0;
  let noisePenaltyFlash = 0;
  let rollkuecheArmedByBump = false;
  let rollkuecheWasTouching = false;
  let doorOpen = 0; // 0..1

  let carrying = null; // item ref or null
  let hiddenCount = 0;

  const items = EVIDENCE_POOL.slice(0, totalItems).map((it) => ({
    ...it,
    hidden: false,
    carried: false,
  }));

  const spots = [
    {
      id: 'rollkueche',
      label: 'Rollküche',
      emoji: '🗄️',
      note: 'max. 1!',
      x: 110,
      y: 138,
      w: 72,
      h: 44,
      coreR: 22,
      interactR: 58,
      capacity: 1,
      stored: [],
      tipped: false,
      solid: true,
    },
    {
      id: 'sofa',
      label: 'Ecksofa',
      emoji: '🛋️',
      x: 92,
      y: 334,
      w: 72,
      h: 98,
      coreR: 24,
      interactR: 62,
      capacity: 2,
      stored: [],
      solid: true,
    },
    {
      id: 'waschmaschine',
      label: 'Waschmaschine',
      emoji: '🫧',
      x: 622,
      y: 266,
      w: 58,
      h: 50,
      coreR: 22,
      interactR: 58,
      capacity: 2,
      stored: [],
      solid: true,
    },
    {
      id: 'balkon',
      label: 'Balkon-Kasten',
      emoji: '🪴',
      x: 696,
      y: 116,
      w: 96,
      h: 36,
      coreR: 18,
      interactR: 58,
      capacity: 2,
      stored: [],
      solid: true,
    },
    {
      id: 'aktenordner',
      label: 'DIN-EN-9100 Ordner',
      emoji: '📁',
      x: 372,
      y: 234,
      w: 62,
      h: 30,
      coreR: 16,
      interactR: 54,
      capacity: 1,
      stored: [],
      solid: true,
    },
    {
      id: 'spuelkasten',
      label: 'Spülkasten',
      emoji: '🚽',
      x: 742,
      y: 386,
      w: 44,
      h: 64,
      coreR: 18,
      interactR: 56,
      capacity: 1,
      stored: [],
      solid: true,
    },
    {
      id: 'dielenboden',
      label: 'Loser Dielenboden',
      emoji: '🪵',
      x: 448,
      y: 330,
      w: 76,
      h: 36,
      coreR: 0,
      interactR: 56,
      capacity: 2,
      stored: [],
      solid: false, // Walkable! Creaks and spikes noise
      creakPulse: 0,
    },
  ];

  const player = {
    x: 448,
    y: 376,
    r: 14,
    angle: -Math.PI / 2,
    speed: 178,
    walkPhase: 0,
    moving: false,
    target: null, // { x, y, onArrive?: Function }
  };

  let officers = [];
  const ripples = []; // { x, y, r, maxR, alpha, color }
  const particles = []; // steam, dust, sparkles
  const notices = []; // subtle short diegetic callout tags (no onomatopoeia!)
  let coffeeSteamTimer = 0;

  // Input state
  const keys = new Set();

  // Safe audio cue helper
  const playSfx = (name) => {
    try {
      if (deps?.sound && typeof deps.sound[name] === 'function') {
        deps.sound[name]();
      }
    } catch {
      // Ignore optional sound errors
    }
  };

  const addNotice = (x, y, text, color = '#fef08a', ttl = 1.35) => {
    notices.push({ x, y, text, color, ttl, maxTtl: ttl });
    if (notices.length > 5) notices.shift();
  };

  const spawnRipple = (x, y, maxR = 68, color = '#f59e0b') => {
    ripples.push({ x, y, r: 8, maxR, alpha: 0.95, color });
  };

  const spawnDust = (x, y, count = 4, color = '#fde68a') => {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 18 + Math.random() * 44;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 10,
        r: 2.5 + Math.random() * 3,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        color,
        kind: 'dot',
      });
    }
  };

  const spawnSteam = () => {
    particles.push({
      x: COFFEE_POS.x + (Math.random() - 0.5) * 14,
      y: COFFEE_POS.y - 12,
      vx: (Math.random() - 0.5) * 14,
      vy: -28 - Math.random() * 18,
      r: 4 + Math.random() * 3.5,
      life: 1.2 + Math.random() * 0.5,
      maxLife: 1.7,
      color: 'rgba(255,251,235,0.88)',
      kind: 'steam',
    });
  };

  const computeResult = () => {
    const escapedClean = hiddenCount === totalItems && detectionMeter < 100;
    const loveBonus = escapedClean ? (isPanicRaid ? 280 : 190) : Math.max(0, hiddenCount * 20);
    const penaltyCash = escapedClean
      ? 0
      : Math.max(120, (totalItems - hiddenCount) * 140 + (detectionMeter >= 100 ? 180 : 0));
    return { escapedClean, loveBonus, penaltyCash };
  };

  // Mount Neo-Retro Pop-Art Shell
  const shell = mountComicStageShell(container, {
    title: isPanicRaid
      ? '🚨 SENDLINGER DACHGESCHOSS-RAZZIA 2.0 (NOTFALL!)'
      : '🚨 SENDLINGER DACHGESCHOSS-RAZZIA 2.0',
    subtitle: 'Phase 1: Beweise verstecken (Rollküche beachten!) · Phase 2: SEK & Obermeier ablenken!',
    controlsHint:
      'WASD / Pfeiltasten oder Klick zum Laufen · [E] / [SPACE] Verstecken, Kaffee-Tarnung & Obermeier ablenken · [R] Bereit für SEK!',
    accent: '#ef4444',
    hasHostAbort,
    onAbort: () =>
      finishOnce({
        escapedClean: false,
        hiddenCount,
        totalItems,
        loveBonus: 0,
        penaltyCash: 0,
        hpDamage: 0,
        decoyActive,
        rollkuecheTipped,
        cancelled: true,
      }),
  });

  const stageEl = shell.stageEl;
  stageEl.style.cssText =
    'display:flex; flex-direction:column; gap:8px; width:100%; align-items:stretch; color:#f8fafc;';

  stageEl.innerHTML = `
    <div id="rz-v2-hud" style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px; padding:7px 11px; background:#f8f5ec; color:${INK}; border:3px solid ${INK}; border-radius:12px; box-shadow:3px 3px 0 ${INK}; font-family:var(--v2-font-sans, system-ui, sans-serif);">
      <div style="display:flex; align-items:center; flex-wrap:wrap; gap:8px;">
        <span id="rz-v2-phase" style="display:inline-flex; align-items:center; padding:4px 10px; border-radius:999px; border:2.5px solid ${INK}; background:#f59e0b; color:${INK}; font-size:11.5px; font-weight:900; letter-spacing:0.03em; white-space:nowrap;">PHASE 1: VERSTECK-SPRINT</span>
        <span id="rz-v2-timer" style="display:inline-flex; align-items:center; gap:4px; padding:4px 10px; border-radius:8px; border:2.5px solid ${INK}; background:#fff; color:${INK}; font-family:var(--v2-font-mono, monospace); font-size:13px; font-weight:900; font-variant-numeric:tabular-nums; min-width:74px; justify-content:center;">⏱ ${phase1Duration.toFixed(1)}s</span>
        <span id="rz-v2-count" style="display:inline-flex; align-items:center; gap:4px; padding:4px 10px; border-radius:8px; border:2.5px solid ${INK}; background:#e0f2fe; color:${INK}; font-size:12.5px; font-weight:900; white-space:nowrap;">📦 0/${totalItems} versteckt</span>
        <div id="rz-v2-meter" style="display:inline-flex; align-items:center; gap:6px; padding:3px 9px; border-radius:8px; border:2.5px solid ${INK}; background:#fff; color:${INK}; font-size:12px; font-weight:900; white-space:nowrap;">
          <span id="rz-v2-meter-label">🔊 Lärm</span>
          <span style="display:inline-block; width:74px; height:10px; border:2px solid ${INK}; border-radius:999px; background:#e2e8f0; overflow:hidden; position:relative;">
            <span id="rz-v2-meter-fill" style="display:block; height:100%; width:0%; background:#f59e0b; transition:width 60ms linear;"></span>
          </span>
          <span id="rz-v2-meter-val" style="font-family:var(--v2-font-mono, monospace); font-variant-numeric:tabular-nums; min-width:34px; text-align:right;">0%</span>
        </div>
      </div>
      <button type="button" id="rz-v2-action-btn" style="padding:6px 13px; border-radius:9px; border:2.5px solid ${INK}; box-shadow:2.5px 2.5px 0 ${INK}; background:#10b981; color:#fff; font-size:12.5px; font-weight:900; cursor:pointer; white-space:nowrap;">🚪 Bereit für SEK [R]</button>
    </div>
    <div id="rz-v2-stage" style="position:relative; width:100%; border:3.5px solid ${INK}; border-radius:14px; overflow:hidden; box-shadow:4px 4px 0 ${INK}; background:#182032;">
      <canvas id="rz-v2-canvas" width="${CW}" height="${CH}" style="display:block; width:100%; height:auto; aspect-ratio:${CW} / ${CH}; cursor:pointer;"></canvas>
    </div>
  `;

  const stageWrapEl = stageEl.querySelector('#rz-v2-stage');
  const phaseEl = stageEl.querySelector('#rz-v2-phase');
  const timerEl = stageEl.querySelector('#rz-v2-timer');
  const countEl = stageEl.querySelector('#rz-v2-count');
  const meterLabelEl = stageEl.querySelector('#rz-v2-meter-label');
  const meterFillEl = stageEl.querySelector('#rz-v2-meter-fill');
  const meterValEl = stageEl.querySelector('#rz-v2-meter-val');
  const actionBtn = stageEl.querySelector('#rz-v2-action-btn');
  const canvas = stageEl.querySelector('#rz-v2-canvas');
  const ctx = canvas.getContext('2d');

  // Hi-DPI scaling (logical 820x470 coordinates preserved)
  const dpr = clamp(window.devicePixelRatio || 1, 1, 2);
  canvas.width = Math.round(CW * dpr);
  canvas.height = Math.round(CH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  let readyOverlay = mountReadyOverlay(stageWrapEl, {
    title: 'Dachgeschoss-Razzia 2.0',
    badge: isPanicRaid ? 'NOTFALL-RAZZIA' : '2 PHASEN · VERSTECKEN',
    playerColor: '#fbbf24',
    playerLabel: 'DEINE FIGUR IN DER WOHNUNG',
    accentColor: '#ef4444',
    controls: [
      'WASD / Pfeiltasten oder Klick: Laufen',
      '[E] / [SPACE]: Verstecken & Kaffee-Tarnung',
      '[R]: Bereit für SEK-Durchsuchung',
    ],
    onStart: () => {
      lastTs = performance.now();
    },
  });

  const syncHud = () => {
    if (phase === 'scramble') {
      phaseEl.textContent = 'PHASE 1: VERSTECK-SPRINT';
      phaseEl.style.background = '#f59e0b';
      phaseEl.style.color = INK;
      meterLabelEl.textContent = '🔊 Lärm';
      const pct = clamp(Math.round(noise), 0, 100);
      meterFillEl.style.width = `${pct}%`;
      meterFillEl.style.background =
        noisePenaltyFlash > 0 || pct >= 80 ? '#ef4444' : pct >= 50 ? '#f97316' : '#f59e0b';
      meterValEl.textContent = `${pct}%`;
      actionBtn.textContent = '🚪 Bereit für SEK [R]';
      actionBtn.style.background = '#10b981';
      actionBtn.style.color = '#fff';
      actionBtn.disabled = finished;
      actionBtn.style.opacity = finished ? '0.55' : '1';
    } else if (phase === 'search') {
      phaseEl.textContent = 'PHASE 2: SEK-DURCHSUCHUNG';
      phaseEl.style.background = '#ef4444';
      phaseEl.style.color = '#fff';
      meterLabelEl.textContent = '🔦 Verdacht';
      const pct = clamp(Math.round(detectionMeter), 0, 100);
      meterFillEl.style.width = `${pct}%`;
      meterFillEl.style.background = pct >= 70 ? '#ef4444' : pct >= 40 ? '#f97316' : '#eab308';
      meterValEl.textContent = `${pct}%`;
      if (distractCooldown > 0) {
        actionBtn.textContent = `⏳ Ablenken (${distractCooldown.toFixed(1)}s)`;
        actionBtn.style.background = '#64748b';
        actionBtn.style.color = '#f8fafc';
        actionBtn.disabled = true;
        actionBtn.style.opacity = '0.78';
      } else {
        actionBtn.textContent = '☕ Obermeier ablenken [SPACE]';
        actionBtn.style.background = decoyActive ? '#d97706' : '#2563eb';
        actionBtn.style.color = '#fff';
        actionBtn.disabled = finished;
        actionBtn.style.opacity = finished ? '0.55' : '1';
      }
    } else {
      actionBtn.disabled = true;
      actionBtn.style.opacity = '0.55';
    }

    timerEl.textContent = `⏱ ${Math.max(0, timeLeft).toFixed(1)}s`;
    timerEl.style.background = timeLeft <= 5 && phase !== 'ended' ? '#fee2e2' : '#fff';
    timerEl.style.color = timeLeft <= 5 && phase !== 'ended' ? '#b91c1c' : INK;

    const carryTag = carrying ? ` · ${carrying.emoji}` : '';
    const coffeeTag = decoyActive ? ' · ☕' : '';
    countEl.textContent = `📦 ${hiddenCount}/${totalItems} versteckt${carryTag}${coffeeTag}`;
    countEl.style.background = hiddenCount === totalItems ? '#bbf7d0' : '#e0f2fe';

    shell.setBadges([
      {
        text: isPanicRaid ? 'NOTFALL-RAZZIA' : 'ÜBUNG',
        tone: isPanicRaid ? 'rose' : 'amber',
      },
      {
        text: decoyActive ? '☕ Tarnung aktiv (-35%)' : '☕ Kaffee bereit',
        tone: decoyActive ? 'emerald' : 'ocean',
      },
      ...(rollkuecheTipped ? [{ text: '🗄️ Rollküche gekippt', tone: 'rose' }] : []),
    ]);
  };

  function spawnOfficers() {
    officers = [];
    const baseRoster = [
      {
        id: 'obermeier',
        name: 'Obermeier',
        isObermeier: true,
        x: 448,
        y: 416,
        angle: -Math.PI / 2,
        speed: isPanicRaid ? 96 : 86,
        coneLen: 152,
        coneHalf: 0.44,
        patrolTargets: ['lounge', 'kitchen_mid', 'living_mid', 'bath_mid', 'balcony_mid'],
        patrolIdx: 0,
        path: [],
        pauseTimer: 0.5,
        luredTimer: 0,
        luredToCoffee: false,
      },
      {
        id: 'sek1',
        name: 'SEK 1',
        isObermeier: false,
        x: 422,
        y: 426,
        angle: -Math.PI / 2,
        speed: isPanicRaid ? 90 : 80,
        coneLen: 130,
        coneHalf: 0.39,
        patrolTargets: ['living_mid', 'living_sofa', 'hall_top', 'balcony_mid', 'kitchen_door'],
        patrolIdx: 0,
        path: [],
        pauseTimer: 0.9,
        luredTimer: 0,
        luredToCoffee: false,
      },
    ];
    if (isPanicRaid) {
      baseRoster.push({
        id: 'sek2',
        name: 'SEK 2',
        isObermeier: false,
        x: 474,
        y: 426,
        angle: -Math.PI / 2,
        speed: 92,
        coneLen: 130,
        coneHalf: 0.39,
        patrolTargets: ['bath_mid', 'bath_wc', 'balcony_mid', 'study_nook', 'kitchen_south'],
        patrolIdx: 0,
        path: [],
        pauseTimer: 1.3,
        luredTimer: 0,
        luredToCoffee: false,
      });
    }
    officers = baseRoster;
    for (const o of officers) {
      const start = nearestNavNode(o.x, o.y);
      const goal = o.patrolTargets[0];
      o.path = findPath(start, goal);
    }
  }

  function enterPhase2() {
    if (phase !== 'scramble' || finished) return;
    phase = 'search';
    phase2DelayTimer = 0;
    timeLeft = phase2Duration;
    distractCooldown = 0;
    spawnOfficers();
    spawnRipple(DOOR_POS.x, DOOR_POS.y, 120, '#ef4444');
    addNotice(DOOR_POS.x, DOOR_POS.y - 38, 'SEK stürmt herein!', '#fecaca', 1.8);
    screenShake = 0.25;
    playSfx('playHit');
    syncHud();
  }

  function autoStashRemainingSafely() {
    // If carrying, release back to items pool for safe distribution
    if (carrying) {
      carrying.carried = false;
      carrying = null;
    }
    for (const it of items) {
      if (it.hidden) continue;
      // Prefer non-tipped spots with available capacity; avoid tipping rollkueche
      const safeSpot =
        spots.find((s) => s.id !== 'rollkueche' && !s.tipped && s.stored.length < s.capacity) ||
        spots.find((s) => !s.tipped && s.stored.length < s.capacity);
      if (safeSpot) {
        it.hidden = true;
        it.carried = false;
        safeSpot.stored.push(it);
        hiddenCount += 1;
      }
    }
  }

  function brewCoffee() {
    if (decoyActive) return false;
    decoyActive = true;
    noise = Math.min(100, noise + 4);
    spawnRipple(COFFEE_POS.x, COFFEE_POS.y, 72, '#10b981');
    spawnDust(COFFEE_POS.x, COFFEE_POS.y - 6, 8, '#fde68a');
    for (let i = 0; i < 4; i++) spawnSteam();
    addNotice(COFFEE_POS.x, COFFEE_POS.y - 28, 'Kaffee-Tarnung aktiv! (-35%)', '#bbf7d0', 1.8);
    playSfx('playPickup');
    syncHud();
    return true;
  }

  function triggerRollkuecheTip(spot) {
    if (spot.tipped) return;
    spot.tipped = true;
    rollkuecheTipped = true;
    stunTimer = 1.6;
    noise = Math.min(100, noise + 25);
    hpDamage += 8;
    screenShake = 0.42;
    spawnRipple(spot.x, spot.y, 92, '#ef4444');
    spawnDust(spot.x, spot.y, 14, '#fca5a5');
    addNotice(spot.x, spot.y - 34, 'Überladen! Gekippt! (-8 HP, 1.6s)', '#fecaca', 2.0);
    // Push player gently away
    const ang = Math.atan2(player.y - spot.y, player.x - spot.x) || 0;
    const pushed = resolveCircleWalls(
      player.x + Math.cos(ang) * 24,
      player.y + Math.sin(ang) * 24,
      player.r,
      WALLS
    );
    player.x = pushed.x;
    player.y = pushed.y;
    player.target = null;
    playSfx('playHit');
    syncHud();
  }

  function stashItemIntoSpot(spot, explicitAction = false) {
    if (!carrying || spot.tipped) return false;
    if (spot.stored.length >= spot.capacity) {
      if (spot.id === 'rollkueche') {
        if (explicitAction || rollkuecheArmedByBump) {
          triggerRollkuecheTip(spot);
          rollkuecheArmedByBump = false;
          return true;
        }
        rollkuecheArmedByBump = true;
        spawnRipple(spot.x, spot.y, 50, '#f97316');
        addNotice(spot.x, spot.y - 30, 'MAX 1! Nochmals [E] riskant', '#fed7aa', 1.4);
        return false;
      }
      if (explicitAction) {
        addNotice(spot.x, spot.y - 26, 'Voll!', '#fde68a', 0.9);
      }
      return false;
    }

    const it = carrying;
    carrying = null;
    it.carried = false;
    it.hidden = true;
    spot.stored.push(it);
    hiddenCount += 1;

    const addNoise = spot.id === 'rollkueche' ? 18 : 12;
    if (phase === 'scramble') {
      noise = Math.min(100, noise + addNoise);
    }
    spawnRipple(spot.x, spot.y, 56, '#10b981');
    spawnDust(spot.x, spot.y, 8, '#bbf7d0');
    addNotice(spot.x, spot.y - 28, `Versteckt: ${it.emoji}`, '#bbf7d0', 1.15);
    playSfx('playPickup');

    if (phase === 'scramble' && hiddenCount === totalItems && phase2DelayTimer <= 0) {
      phase2DelayTimer = 0.7;
      addNotice(player.x, player.y - 32, 'Alles versteckt! SEK naht...', '#fef08a', 1.3);
    }
    syncHud();
    return true;
  }

  function triggerDistractObermeier() {
    if (phase !== 'search' || finished || distractCooldown > 0) return false;
    const obermeier = officers.find((o) => o.isObermeier) || officers[0];
    if (!obermeier) return false;

    distractCooldown = 3.5;
    const targetPt = decoyActive ? { x: COFFEE_POS.x, y: COFFEE_POS.y } : { x: player.x, y: player.y };
    const startNode = nearestNavNode(obermeier.x, obermeier.y);
    const goalNode = nearestNavNode(targetPt.x, targetPt.y);
    obermeier.path = findPath(startNode, goalNode);
    obermeier.pauseTimer = 0;
    obermeier.luredTimer = decoyActive ? 5.2 : 4.0;
    obermeier.luredToCoffee = decoyActive;

    spawnRipple(targetPt.x, targetPt.y, 95, decoyActive ? '#10b981' : '#38bdf8');
    addNotice(
      targetPt.x,
      targetPt.y - 28,
      decoyActive ? 'Obermeier riecht Kaffee!' : 'Obermeier abgelenkt!',
      decoyActive ? '#bbf7d0' : '#bae6fd',
      1.6
    );
    playSfx('playPickup');
    syncHud();
    return true;
  }

  function findNearestInteractable() {
    const coffeeDist = dist(player.x, player.y, COFFEE_POS.x, COFFEE_POS.y);
    const canCoffee = !decoyActive && coffeeDist <= 60;

    if (carrying) {
      let bestSpot = null;
      let bestD = Infinity;
      for (const s of spots) {
        if (s.tipped) continue;
        const d = dist(player.x, player.y, s.x, s.y);
        if (d <= s.interactR && d < bestD) {
          bestD = d;
          bestSpot = s;
        }
      }
      if (bestSpot) return { kind: 'spot', target: bestSpot };
      if (canCoffee) return { kind: 'coffee', target: COFFEE_POS };
      return null;
    }

    let bestItem = null;
    let bestItemD = Infinity;
    for (const it of items) {
      if (it.hidden || it.carried) continue;
      const d = dist(player.x, player.y, it.x, it.y);
      if (d <= 48 && d < bestItemD) {
        bestItemD = d;
        bestItem = it;
      }
    }

    if (canCoffee && (!bestItem || coffeeDist < bestItemD)) {
      return { kind: 'coffee', target: COFFEE_POS };
    }
    if (bestItem) return { kind: 'item', target: bestItem };
    return null;
  }

  function performContextAction() {
    if (finished || stunTimer > 0) return;

    const hit = findNearestInteractable();
    if (hit) {
      if (hit.kind === 'coffee') {
        brewCoffee();
        return;
      }
      if (hit.kind === 'item') {
        carrying = hit.target;
        hit.target.carried = true;
        spawnDust(hit.target.x, hit.target.y, 6, '#fef08a');
        addNotice(player.x, player.y - 26, `${hit.target.emoji} aufgenommen`, '#fef08a', 0.95);
        playSfx('playPickup');
        syncHud();
        return;
      }
      if (hit.kind === 'spot') {
        stashItemIntoSpot(hit.target, true);
        return;
      }
    }

    if (phase === 'search') {
      triggerDistractObermeier();
    }
  }

  function endGame(forcedWon = null) {
    if (finished) return;
    readyOverlay?.destroy();
    if (forcedWon === true) {
      autoStashRemainingSafely();
      detectionMeter = Math.min(detectionMeter, 42);
    } else if (forcedWon === false) {
      detectionMeter = 100;
    }

    phase = 'ended';
    finished = true;
    keys.clear();
    player.target = null;

    const { escapedClean, loveBonus, penaltyCash } = computeResult();
    syncHud();

    const stampText = escapedClean ? 'SAUBER DAVON!' : 'ERWISCHT!';
    const summary = escapedClean
      ? `Alle ${totalItems}/${totalItems} Beweise sicher versteckt & SEK ausgetrickst!`
      : detectionMeter >= 100
      ? `Entdeckt! Obermeier & SEK haben dich auffliegen lassen (${hiddenCount}/${totalItems} versteckt).`
      : `Zeit abgelaufen: nur ${hiddenCount}/${totalItems} Beweise rechtzeitig versteckt.`;

    const extras = [];
    if (decoyActive) extras.push('☕ Kaffee-Tarnung aktiv');
    if (rollkuecheTipped) extras.push('🗄️ Rollküche gekippt (-8 HP)');
    if (escapedClean) extras.push(`+${loveBonus} Liebe`);
    else extras.push(`-${penaltyCash}€ Strafe${loveBonus > 0 ? ` · +${loveBonus} Liebe` : ''}`);

    shell.showResult({
      won: escapedClean,
      stampText,
      summary,
      details: extras.join(' · '),
      exitLabel: '🚪 EXIT / Weiter [ENTER]',
      onExit: () => finishOnce(),
    });
  }

  function finishOnce(overridePayload = null) {
    if (cleanedUp) return;
    finished = true;
    const { escapedClean, loveBonus, penaltyCash } = computeResult();
    const payload = overridePayload || {
      escapedClean,
      hiddenCount,
      totalItems,
      loveBonus,
      penaltyCash,
      hpDamage,
      decoyActive,
      rollkuecheTipped,
    };
    cleanup();
    onFinish(payload);
  }

  // Event Handlers
  const onKeyDown = (e) => {
    if (finished) {
      if (e.key === 'Enter' || e.key === ' ' || e.code === 'Space' || e.key === 'Escape') {
        e.preventDefault();
        const exitBtn = container?.querySelector?.('[data-plf-finish-exit="1"]');
        if (exitBtn) exitBtn.click();
        else finishOnce();
      }
      return;
    }
    const k = e.key;
    if (k === 'Escape' && !hasHostAbort) {
      e.preventDefault();
      finishOnce({
        escapedClean: false,
        hiddenCount,
        totalItems,
        loveBonus: 0,
        penaltyCash: 0,
        hpDamage: 0,
        decoyActive,
        rollkuecheTipped,
        cancelled: true,
      });
      return;
    }
    if (readyOverlay?.isWaiting()) return;
    const lower = k.toLowerCase();
    if (
      lower === 'w' ||
      lower === 'a' ||
      lower === 's' ||
      lower === 'd' ||
      k === 'ArrowUp' ||
      k === 'ArrowDown' ||
      k === 'ArrowLeft' ||
      k === 'ArrowRight'
    ) {
      e.preventDefault();
      keys.add(lower);
      player.target = null;
      return;
    }
    if (lower === 'e' || k === ' ' || e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) performContextAction();
      return;
    }
    if (lower === 'r' && phase === 'scramble' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      if (!e.repeat) enterPhase2();
      return;
    }
  };

  const onKeyUp = (e) => {
    keys.delete(e.key.toLowerCase());
  };

  const canvasCoordsFromEvent = (e) => {
    const rect = canvas.getBoundingClientRect();
    const sx = CW / Math.max(1, rect.width);
    const sy = CH / Math.max(1, rect.height);
    return {
      x: clamp((e.clientX - rect.left) * sx, 38, CW - 38),
      y: clamp((e.clientY - rect.top) * sy, 38, CH - 38),
    };
  };

  const onCanvasPointerDown = (e) => {
    if (finished || readyOverlay?.isWaiting()) return;
    const pt = canvasCoordsFromEvent(e);

    // Check click on Coffee station
    if (!decoyActive && dist(pt.x, pt.y, COFFEE_POS.x, COFFEE_POS.y) <= 34) {
      player.target = {
        x: COFFEE_POS.x,
        y: COFFEE_POS.y + 18,
        onArrive: () => brewCoffee(),
      };
      spawnRipple(COFFEE_POS.x, COFFEE_POS.y, 38, '#10b981');
      return;
    }

    // Check click on hiding spot
    for (const s of spots) {
      if (Math.abs(pt.x - s.x) <= s.w * 0.56 && Math.abs(pt.y - s.y) <= s.h * 0.56) {
        if (carrying && !s.tipped) {
          if (dist(player.x, player.y, s.x, s.y) <= s.interactR) {
            stashItemIntoSpot(s, true);
          } else {
            player.target = {
              x: s.x,
              y: s.y,
              onArrive: () => stashItemIntoSpot(s, true),
            };
            spawnRipple(s.x, s.y, 38, s.id === 'rollkueche' ? '#f97316' : '#38bdf8');
          }
          return;
        }
      }
    }

    // Check click on unhidden evidence item
    if (!carrying) {
      for (const it of items) {
        if (it.hidden || it.carried) continue;
        if (dist(pt.x, pt.y, it.x, it.y) <= 28) {
          player.target = {
            x: it.x,
            y: it.y,
            onArrive: () => {
              if (!carrying && !it.hidden && !it.carried) {
                carrying = it;
                it.carried = true;
                spawnDust(it.x, it.y, 6, '#fef08a');
                playSfx('playPickup');
                syncHud();
              }
            },
          };
          spawnRipple(it.x, it.y, 28, '#fef08a');
          return;
        }
      }
    }

    player.target = { x: pt.x, y: pt.y };
    spawnRipple(pt.x, pt.y, 24, '#e2e8f0');
  };

  const onActionBtnClick = () => {
    if (finished || readyOverlay?.isWaiting()) return;
    if (phase === 'scramble') {
      enterPhase2();
    } else if (phase === 'search') {
      triggerDistractObermeier();
    }
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onCanvasPointerDown);
  actionBtn.addEventListener('click', onActionBtnClick);

  // Test Hooks
  const stateHook = () => ({
    phase,
    timeLeft: Number(Math.max(0, timeLeft).toFixed(2)),
    noise: Math.round(noise),
    hiddenCount,
    totalItems,
    decoyActive,
    rollkuecheTipped,
    officersCount: officers.length,
    detectionMeter: Math.round(detectionMeter),
    finished,
    readyWaiting: Boolean(readyOverlay?.isWaiting()),
    hasExitBtn: Boolean(container.querySelector('[data-plf-finish-exit="1"]')),
  });

  const forcePhase2Hook = () => {
    if (finished) return;
    if (readyOverlay?.isWaiting()) readyOverlay.dismiss();
    autoStashRemainingSafely();
    if (phase === 'scramble') enterPhase2();
    else syncHud();
  };

  const forceEndHook = (won = true) => {
    endGame(Boolean(won));
  };

  window.__PLF_RAZZIA_STATE__ = stateHook;
  window.__PLF_RAZZIA_FORCE_PHASE2__ = forcePhase2Hook;
  window.__PLF_RAZZIA_FORCE_END__ = forceEndHook;

  // Update Simulation
  function updatePlayer(dt) {
    if (stunTimer > 0) {
      stunTimer = Math.max(0, stunTimer - dt);
      player.moving = false;
      return;
    }

    let vx = 0;
    let vy = 0;
    if (keys.has('w') || keys.has('arrowup')) vy -= 1;
    if (keys.has('s') || keys.has('arrowdown')) vy += 1;
    if (keys.has('a') || keys.has('arrowleft')) vx -= 1;
    if (keys.has('d') || keys.has('arrowright')) vx += 1;

    if (vx === 0 && vy === 0 && player.target) {
      const dx = player.target.x - player.x;
      const dy = player.target.y - player.y;
      const d = Math.hypot(dx, dy);
      if (d <= 12) {
        const cb = player.target.onArrive;
        player.target = null;
        if (typeof cb === 'function') cb();
      } else {
        vx = dx / d;
        vy = dy / d;
        // Also fire onArrive early if within spot interact range
        if (player.target.onArrive && d <= 42) {
          const cb = player.target.onArrive;
          player.target = null;
          cb();
        }
      }
    }

    const mag = Math.hypot(vx, vy);
    player.moving = mag > 0.01;
    if (player.moving) {
      const nx = vx / mag;
      const ny = vy / mag;
      const spd = carrying ? player.speed * 0.92 : player.speed;
      let nextX = player.x + nx * spd * dt;
      let nextY = player.y + ny * spd * dt;
      const resolved = resolveCircleWalls(nextX, nextY, player.r, WALLS);
      nextX = resolved.x;
      nextY = resolved.y;

      // Gentle push-out from solid furniture cores (keeps player out of sofa/washer graphic)
      for (const s of spots) {
        if (!s.solid || s.coreR <= 0) continue;
        const dx = nextX - s.x;
        const dy = nextY - s.y;
        const d = Math.hypot(dx, dy);
        const minD = player.r + s.coreR;
        if (d < minD && d > 1e-4) {
          nextX += (dx / d) * (minD - d);
          nextY += (dy / d) * (minD - d);
        }
      }
      player.x = nextX;
      player.y = nextY;
      player.angle = Math.atan2(ny, nx);
      player.walkPhase += dt * 11;
    }

    // Check Dielenboden creaking plank noise
    const plank = spots.find((s) => s.id === 'dielenboden');
    if (plank) {
      plank.creakPulse = Math.max(0, plank.creakPulse - dt * 2.2);
      const onPlank =
        Math.abs(player.x - plank.x) <= plank.w * 0.5 &&
        Math.abs(player.y - plank.y) <= plank.h * 0.5;
      if (onPlank && player.moving && phase === 'scramble') {
        noise = Math.min(100, noise + 38 * dt);
        plank.creakPulse = 1;
        if (Math.random() < dt * 8) {
          spawnDust(player.x, player.y + 8, 1, '#fde68a');
        }
      }
    }

    // Auto-pickup evidence on walk-over
    if (!carrying) {
      for (const it of items) {
        if (it.hidden || it.carried) continue;
        if (dist(player.x, player.y, it.x, it.y) <= 28) {
          carrying = it;
          it.carried = true;
          spawnDust(it.x, it.y, 6, '#fef08a');
          addNotice(player.x, player.y - 26, `${it.emoji} aufgenommen`, '#fef08a', 0.95);
          playSfx('playPickup');
          break;
        }
      }
    }

    // Auto-stash on direct bump for safe spots; Rollkueche overloaded only on explicit [E]/2nd bump
    let touchingFullRollkueche = false;
    if (carrying) {
      for (const s of spots) {
        if (s.tipped) continue;
        const d = dist(player.x, player.y, s.x, s.y);
        const bumpD = s.solid ? player.r + s.coreR + 10 : 24;
        if (d <= bumpD) {
          if (s.id === 'rollkueche' && s.stored.length >= s.capacity) {
            touchingFullRollkueche = true;
            if (!rollkuecheWasTouching) {
              stashItemIntoSpot(s, false);
            }
          } else if (s.stored.length < s.capacity) {
            stashItemIntoSpot(s, false);
            break;
          }
        }
      }
    }
    rollkuecheWasTouching = touchingFullRollkueche;
  }

  function updateOfficers(dt) {
    let seenSuspicion = 0;

    for (const o of officers) {
      if (o.luredTimer > 0) {
        o.luredTimer = Math.max(0, o.luredTimer - dt);
      }

      if (o.pauseTimer > 0) {
        o.pauseTimer = Math.max(0, o.pauseTimer - dt);
        // Gentle flashlight sweep while pausing
        o.angle += Math.sin(elapsed * 2.1 + (o.isObermeier ? 0 : 1.7)) * dt * 1.1;
      } else {
        let wp = null;
        if (o.path.length > 0) {
          const n = NAV_NODES[o.path[0]];
          wp = n;
        } else if (o.luredTimer > 0 && o.luredToCoffee) {
          wp = { x: COFFEE_POS.x + 28, y: COFFEE_POS.y + 18 };
        }

        if (wp) {
          const dx = wp.x - o.x;
          const dy = wp.y - o.y;
          const d = Math.hypot(dx, dy);
          if (d <= 10) {
            if (o.path.length > 0) {
              o.path.shift();
              if (o.path.length === 0) {
                o.pauseTimer = o.luredTimer > 0 && o.luredToCoffee ? 2.8 : 1.05;
                if (o.luredToCoffee && o.luredTimer > 0) {
                  addNotice(o.x, o.y - 28, 'Kaffee & Kuchen!', '#bbf7d0', 1.4);
                }
              }
            } else {
              o.pauseTimer = 1.6;
            }
          } else {
            const desiredAngle = Math.atan2(dy, dx);
            const diff = normAngle(desiredAngle - o.angle);
            o.angle += clamp(diff, -5.5 * dt, 5.5 * dt);
            const spd = o.luredTimer > 0 ? o.speed * 1.12 : o.speed;
            o.x += (dx / d) * spd * dt;
            o.y += (dy / d) * spd * dt;
          }
        } else {
          // Pick next patrol room waypoint
          o.patrolIdx = (o.patrolIdx + 1) % o.patrolTargets.length;
          const nextKey = o.patrolTargets[o.patrolIdx];
          o.path = findPath(nearestNavNode(o.x, o.y), nextKey);
          o.luredToCoffee = false;
        }
      }

      // Cone detection check (ray-clipped against structural walls)
      const inCone = (tx, ty) => {
        const d = dist(o.x, o.y, tx, ty);
        if (d > o.coneLen) return false;
        const ang = Math.atan2(ty - o.y, tx - o.x);
        if (Math.abs(normAngle(ang - o.angle)) > o.coneHalf) return false;
        return hasLineOfSight(o.x, o.y, tx, ty);
      };

      // Unhidden floor items inside cone
      for (const it of items) {
        if (!it.hidden && !it.carried && inCone(it.x, it.y)) {
          seenSuspicion += 42;
        }
      }

      // Carrying an unhidden item right in front of an officer
      if (carrying && inCone(player.x, player.y)) {
        seenSuspicion += 36;
      }

      // Loaded hiding spots inside cone
      const decoyMult = decoyActive ? 0.65 : 1;
      for (const s of spots) {
        if (s.stored.length > 0 && inCone(s.x, s.y)) {
          seenSuspicion += 15 * s.stored.length * decoyMult;
        }
      }
    }

    if (seenSuspicion > 0) {
      detectionMeter = Math.min(100, detectionMeter + seenSuspicion * dt);
    } else {
      detectionMeter = Math.max(0, detectionMeter - 10 * dt);
    }
  }

  function update(dt) {
    elapsed += dt;
    if (screenShake > 0) screenShake = Math.max(0, screenShake - dt * 1.4);
    if (noisePenaltyFlash > 0) noisePenaltyFlash = Math.max(0, noisePenaltyFlash - dt);

    // Coffee steam curls
    if (decoyActive) {
      coffeeSteamTimer -= dt;
      if (coffeeSteamTimer <= 0) {
        coffeeSteamTimer = 0.24;
        spawnSteam();
      }
    }

    // Update particles/ripples/notices even on end screen briefly for smoothness
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.r += (rp.maxR - rp.r) * Math.min(1, dt * 6.5) + dt * 28;
      rp.alpha -= dt * 1.45;
      if (rp.alpha <= 0 || rp.r >= rp.maxR) ripples.splice(i, 1);
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'steam') p.r += dt * 4;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = notices.length - 1; i >= 0; i--) {
      const n = notices[i];
      n.ttl -= dt;
      n.y -= dt * 14;
      if (n.ttl <= 0) notices.splice(i, 1);
    }

    if (finished || readyOverlay?.isWaiting()) return;

    updatePlayer(dt);

    if (phase === 'scramble') {
      timeLeft -= dt;

      // Noise mechanics
      if (player.moving) {
        noise = Math.min(100, noise + 6 * dt);
      }
      noise = Math.max(0, noise - (player.moving ? 4 : 14) * dt);

      if (noise >= 100) {
        noise = 35;
        timeLeft = Math.max(0.1, timeLeft - 3.0);
        noisePenaltyFlash = 0.7;
        screenShake = 0.28;
        addNotice(player.x, player.y - 34, 'Zu laut! -3.0s', '#fecaca', 1.4);
        playSfx('playHit');
      }

      if (phase2DelayTimer > 0) {
        phase2DelayTimer -= dt;
        if (phase2DelayTimer <= 0) {
          enterPhase2();
        }
      } else if (timeLeft <= 0) {
        enterPhase2();
      }
    } else if (phase === 'search') {
      doorOpen = Math.min(1, doorOpen + dt * 3.8);
      if (distractCooldown > 0) {
        distractCooldown = Math.max(0, distractCooldown - dt);
      }
      timeLeft -= dt;
      updateOfficers(dt);

      if (detectionMeter >= 100) {
        endGame(false);
        return;
      }
      if (timeLeft <= 0) {
        endGame(null);
        return;
      }
    }

    syncHud();
  }

  // Rendering Functions (Illustrated Neo-Retro Pop-Art Sendling Attic)
  function drawAtticBackground() {
    // Deep dusk framing outside walls
    ctx.fillStyle = '#182032';
    ctx.fillRect(0, 0, CW, CH);

    // Subtle diagonal attic wood rafters on left & right eaves
    ctx.save();
    for (const side of ['left', 'right']) {
      const rx = side === 'left' ? 0 : CW - 28;
      const grad = ctx.createLinearGradient(rx, 0, rx + 28, 0);
      grad.addColorStop(0, side === 'left' ? '#3b2416' : '#6b4226');
      grad.addColorStop(1, side === 'left' ? '#6b4226' : '#3b2416');
      ctx.fillStyle = grad;
      ctx.fillRect(rx, 0, 28, CH);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      for (let y = 36; y < CH; y += 64) {
        ctx.beginPath();
        ctx.moveTo(rx, y);
        ctx.lineTo(rx + 28, y + (side === 'left' ? 14 : -14));
        ctx.stroke();
      }
    }
    ctx.restore();

    // 1. LIVING ROOM + UPPER LOUNGE (warm honey hardwood planks)
    ctx.fillStyle = '#d9a773';
    ctx.fillRect(28, 196, 304, 248);
    ctx.fillRect(294, 26, 232, 184);

    ctx.save();
    ctx.beginPath();
    ctx.rect(28, 196, 304, 248);
    ctx.rect(294, 26, 232, 184);
    ctx.clip();
    ctx.strokeStyle = 'rgba(92, 52, 24, 0.28)';
    ctx.lineWidth = 1.4;
    for (let y = 26; y < 444; y += 18) {
      ctx.beginPath();
      ctx.moveTo(28, y);
      ctx.lineTo(526, y);
      ctx.stroke();
      const offset = ((y / 18) | 0) % 2 === 0 ? 0 : 42;
      for (let x = 34 + offset; x < 526; x += 84) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 18);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Skylight glow rectangle in upper living lounge
    ctx.save();
    ctx.fillStyle = 'rgba(254, 240, 138, 0.28)';
    ctx.beginPath();
    ctx.moveTo(352, 42);
    ctx.lineTo(482, 42);
    ctx.lineTo(466, 134);
    ctx.lineTo(336, 134);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(254, 249, 195, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Skylight muntin bars
    ctx.beginPath();
    ctx.moveTo(417, 42);
    ctx.lineTo(401, 134);
    ctx.moveTo(344, 88);
    ctx.lineTo(474, 88);
    ctx.stroke();
    ctx.restore();

    // Persian-style accent rug in living room
    drawInkRect(ctx, 132, 256, 166, 146, 6, '#9f1239', INK, 2.5);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(141, 265, 148, 128);
    ctx.fillStyle = '#1e3a5f';
    ctx.fillRect(150, 274, 130, 110);
    // Diamond center medallion
    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.moveTo(215, 290);
    ctx.lineTo(256, 329);
    ctx.lineTo(215, 368);
    ctx.lineTo(174, 329);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(215, 329, 11, 0, Math.PI * 2);
    ctx.fill();
    // Rug fringe
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 2;
    for (let x = 140; x <= 290; x += 10) {
      ctx.beginPath();
      ctx.moveTo(x, 256);
      ctx.lineTo(x, 250);
      ctx.moveTo(x, 402);
      ctx.lineTo(x, 408);
      ctx.stroke();
    }

    // 2. KITCHEN (top-left retro cream/charcoal checkerboard)
    const tile = 24;
    ctx.save();
    ctx.beginPath();
    ctx.rect(28, 26, 268, 172);
    ctx.clip();
    for (let gy = 0; gy < 8; gy++) {
      for (let gx = 0; gx < 12; gx++) {
        ctx.fillStyle = (gx + gy) % 2 === 0 ? '#f5efe0' : '#334155';
        ctx.fillRect(28 + gx * tile, 26 + gy * tile, tile, tile);
      }
    }
    ctx.restore();

    // Kitchen counter strip along top wall
    drawInkRect(ctx, 30, 28, 206, 42, 4, '#e2e8f0', INK, 2.5);
    // Butcher strip lip
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(32, 62, 202, 6);
    // Sink basin
    drawInkRect(ctx, 56, 36, 54, 24, 5, '#cbd5e1', INK, 2);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(83, 48, 3.5, 0, Math.PI * 2);
    ctx.fill();
    // Retro 4-burner stove
    drawInkRect(ctx, 148, 34, 64, 28, 4, '#1e293b', INK, 2);
    for (const [bx, by] of [
      [164, 42],
      [196, 42],
      [164, 54],
      [196, 54],
    ]) {
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bx, by, 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 3. BALCONY (top-right terracotta tiles + Munich dusk skyline beyond iron railing)
    const sky = ctx.createLinearGradient(526, 26, 526, 82);
    sky.addColorStop(0, '#1e1b4b');
    sky.addColorStop(0.55, '#831843');
    sky.addColorStop(1, '#f59e0b');
    ctx.fillStyle = sky;
    ctx.fillRect(526, 26, 266, 56);

    // Subtle stars & crescent glow
    ctx.fillStyle = '#fef9c3';
    for (const [sx, sy] of [
      [554, 38],
      [598, 34],
      [650, 40],
      [742, 36],
      [774, 44],
    ]) {
      ctx.beginPath();
      ctx.arc(sx, sy, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Munich dusk roof silhouette with Frauenkirche twin onion domes
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.moveTo(526, 82);
    ctx.lineTo(526, 62);
    ctx.lineTo(558, 56);
    ctx.lineTo(574, 68);
    ctx.lineTo(604, 68);
    ctx.lineTo(618, 52);
    ctx.lineTo(648, 52);
    ctx.lineTo(654, 64);
    ctx.lineTo(676, 64);
    // Twin towers
    ctx.lineTo(676, 36);
    ctx.lineTo(690, 36);
    ctx.lineTo(690, 56);
    ctx.lineTo(698, 56);
    ctx.lineTo(698, 34);
    ctx.lineTo(712, 34);
    ctx.lineTo(712, 62);
    ctx.lineTo(756, 54);
    ctx.lineTo(792, 66);
    ctx.lineTo(792, 82);
    ctx.closePath();
    ctx.fill();
    // Onion domes
    ctx.beginPath();
    ctx.arc(683, 35, 7, 0, Math.PI * 2);
    ctx.arc(705, 33, 7, 0, Math.PI * 2);
    ctx.fill();
    // Warm lit distant attic windows
    ctx.fillStyle = '#fbbf24';
    for (const [wx, wy] of [
      [548, 66],
      [626, 60],
      [636, 60],
      [742, 66],
      [764, 68],
    ]) {
      ctx.fillRect(wx, wy, 5, 6);
    }

    // Terracotta balcony tiles
    ctx.save();
    ctx.beginPath();
    ctx.rect(526, 82, 266, 144);
    ctx.clip();
    for (let y = 82; y < 228; y += 24) {
      for (let x = 526; x < 792; x += 24) {
        ctx.fillStyle = ((x / 24 + y / 24) | 0) % 2 === 0 ? '#c2593f' : '#b24c34';
        ctx.fillRect(x, y, 24, 24);
        ctx.strokeStyle = 'rgba(67, 20, 7, 0.35)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(x, y, 24, 24);
      }
    }
    ctx.restore();

    // Wrought-iron balcony railing
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(526, 74, 266, 8);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(526, 74, 266, 8);
    for (let rx = 538; rx < 790; rx += 16) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(rx, 66, 3, 14);
    }

    // 4. HALLWAY / STUDY (center-bottom warm walnut + runner)
    ctx.fillStyle = '#c49b72';
    ctx.fillRect(332, 208, 236, 236);
    ctx.save();
    ctx.beginPath();
    ctx.rect(332, 208, 236, 236);
    ctx.clip();
    ctx.strokeStyle = 'rgba(68, 40, 20, 0.25)';
    ctx.lineWidth = 1.3;
    for (let x = 332; x < 568; x += 20) {
      ctx.beginPath();
      ctx.moveTo(x, 208);
      ctx.lineTo(x, 444);
      ctx.stroke();
    }
    ctx.restore();
    // Hallway runner rug
    drawInkRect(ctx, 412, 224, 72, 198, 5, '#334155', INK, 2);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(419, 231, 58, 184);

    // 5. BATHROOM (bottom-right cool slate/teal ceramic tiles)
    ctx.save();
    ctx.beginPath();
    ctx.rect(568, 228, 224, 216);
    ctx.clip();
    for (let y = 228; y < 444; y += 22) {
      for (let x = 568; x < 792; x += 22) {
        ctx.fillStyle = ((x / 22 + y / 22) | 0) % 2 === 0 ? '#bae6fd' : '#7dd3fc';
        ctx.fillRect(x, y, 22, 22);
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, 22, 22);
      }
    }
    ctx.restore();

    // Shower corner & teal bath mat
    ctx.fillStyle = 'rgba(224, 242, 254, 0.72)';
    ctx.beginPath();
    ctx.moveTo(792, 228);
    ctx.lineTo(792, 316);
    ctx.arc(792, 228, 88, Math.PI / 2, Math.PI, false);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(792, 228, 88, Math.PI / 2, Math.PI, false);
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(762, 258, 5, 0, Math.PI * 2);
    ctx.fill();

    drawInkRect(ctx, 648, 344, 54, 34, 8, '#0d9488', INK, 2);

    // Subtle crisp room floor labels
    ctx.save();
    ctx.font = '800 10.5px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(9,13,22,0.52)';
    ctx.fillText('KÜCHE', 156, 212);
    ctx.fillText('WOHNZIMMER', 216, 434);
    ctx.fillText('BALKON', 606, 214);
    ctx.fillText('FLUR / BÜRO', 448, 222);
    ctx.fillText('BAD', 636, 432);
    ctx.restore();
  }

  function drawWalls() {
    for (const w of WALLS) {
      if (!w.structural) continue;
      // Drop shadow on floor
      ctx.fillStyle = 'rgba(9, 13, 22, 0.24)';
      ctx.fillRect(w.x + 3, w.y + 3, w.w, w.h);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(w.x, w.y, w.w, w.h);
    }

    // Bottom-center entry door + police strobe light leaking under threshold
    const pulse = Math.sin(elapsed * 11) > 0;
    const redAlpha = phase === 'search' ? (pulse ? 0.56 : 0.14) : pulse ? 0.34 : 0.08;
    const blueAlpha = phase === 'search' ? (!pulse ? 0.56 : 0.14) : !pulse ? 0.34 : 0.08;

    // Leaking red & blue strobe wedges
    ctx.save();
    const rg = ctx.createRadialGradient(DOOR_POS.x - 18, 444, 4, DOOR_POS.x - 18, 412, 92);
    rg.addColorStop(0, `rgba(239,68,68,${redAlpha})`);
    rg.addColorStop(1, 'rgba(239,68,68,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(DOOR_POS.x - 18, 444, 92, Math.PI, 0);
    ctx.fill();

    const bg = ctx.createRadialGradient(DOOR_POS.x + 18, 444, 4, DOOR_POS.x + 18, 412, 92);
    bg.addColorStop(0, `rgba(59,130,246,${blueAlpha})`);
    bg.addColorStop(1, 'rgba(59,130,246,0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(DOOR_POS.x + 18, 444, 92, Math.PI, 0);
    ctx.fill();
    ctx.restore();

    // Door frame gap cutout
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(412, 442, 72, 12);

    // Animated swinging entry door leaf
    ctx.save();
    ctx.translate(414, 444);
    ctx.rotate(-doorOpen * 1.28);
    drawInkRect(ctx, 0, -5, 68, 10, 3, '#7c2d12', INK, 2.5);
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(58, -6, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  function drawCoffeeStation() {
    const { x, y } = COFFEE_POS;
    // Soft glow halo
    const glow = ctx.createRadialGradient(x, y, 6, x, y, decoyActive ? 46 : 36);
    glow.addColorStop(0, decoyActive ? 'rgba(16,185,129,0.42)' : 'rgba(251,191,36,0.34)');
    glow.addColorStop(1, 'rgba(251,191,36,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, decoyActive ? 46 : 36, 0, Math.PI * 2);
    ctx.fill();

    // Small round bistro coffee & cake pedestal
    ctx.fillStyle = 'rgba(9,13,22,0.28)';
    ctx.beginPath();
    ctx.ellipse(x + 2, y + 5, 22, 17, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = decoyActive ? '#ecfdf5' : '#fef3c7';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(x, y, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Coffee mug
    drawInkRect(ctx, x - 12, y - 7, 11, 11, 3, '#78350f', INK, 2);
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.arc(x - 6.5, y - 1.5, 3.4, 0, Math.PI * 2);
    ctx.fill();

    // Slice of cake on small plate
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(x + 7, y + 4, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.moveTo(x + 3, y + 1);
    ctx.lineTo(x + 12, y + 2);
    ctx.lineTo(x + 8, y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Crisp status tag underneath
    ctx.font = '900 9.5px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    const label = decoyActive ? '☕ Tarnung aktiv' : '☕ Kaffee & Kuchen';
    const tw = ctx.measureText(label).width + 10;
    drawInkRect(
      ctx,
      x - tw / 2,
      y + 21,
      tw,
      15,
      6,
      decoyActive ? '#bbf7d0' : '#fef08a',
      INK,
      1.8
    );
    ctx.fillStyle = INK;
    ctx.fillText(label, x, y + 32);
  }

  function drawHidingSpot(s) {
    const { x, y, w, h } = s;
    const fillRatio = s.stored.length / s.capacity;

    // Warmth ring when loaded (especially readable in Phase 2)
    if (s.stored.length > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 4.5 + x * 0.03);
      const col =
        phase === 'search'
          ? fillRatio >= 1
            ? `rgba(239,68,68,${0.32 + pulse * 0.2})`
            : `rgba(245,158,11,${0.28 + pulse * 0.16})`
          : `rgba(16,185,129,${0.28 + pulse * 0.12})`;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(w, h) * 0.62, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(x, y);

    if (s.id === 'rollkueche') {
      if (s.tipped) {
        ctx.rotate(0.46);
      }
      // Caster wheels
      for (const [wx, wy] of [
        [-w / 2 + 8, h / 2 - 2],
        [w / 2 - 8, h / 2 - 2],
        [-w / 2 + 8, -h / 2 + 2],
        [w / 2 - 8, -h / 2 + 2],
      ]) {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(wx, wy, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Drop shadow
      ctx.fillStyle = 'rgba(9,13,22,0.28)';
      ctx.fillRect(-w / 2 + 4, -h / 2 + 5, w, h);
      // Slide-out drawers if tipped
      if (s.tipped) {
        drawInkRect(ctx, -w / 2 + 6, h / 2 - 4, w - 12, 16, 3, '#cbd5e1', INK, 2);
        drawInkRect(ctx, -w / 2 + 12, h / 2 + 6, w - 24, 14, 3, '#94a3b8', INK, 2);
        // Spilled utensil silhouette
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(w / 2 - 6, h / 2 + 10);
        ctx.lineTo(w / 2 + 14, h / 2 + 22);
        ctx.stroke();
      }
      // Metallic cart body + butcher top
      drawInkRect(ctx, -w / 2, -h / 2, w, h, 6, s.tipped ? '#94a3b8' : '#cbd5e1', INK, 2.8);
      drawInkRect(ctx, -w / 2 + 4, -h / 2 + 4, w - 8, 12, 3, '#d97706', INK, 1.8);
      // 3 visible drawer fronts + chrome pulls
      for (let i = 0; i < 3; i++) {
        const dx = -w / 2 + 6 + i * 20;
        drawInkRect(ctx, dx, 0, 18, 16, 2, '#e2e8f0', INK, 1.5);
        ctx.fillStyle = '#475569';
        ctx.fillRect(dx + 4, 7, 10, 2.6);
      }
    } else if (s.id === 'sofa') {
      // Drop shadow
      ctx.fillStyle = 'rgba(9,13,22,0.28)';
      ctx.fillRect(-w / 2 + 5, -h / 2 + 5, w, h);
      // Backrest & arms (plum/coral pop-art sectional)
      drawInkRect(ctx, -w / 2, -h / 2, w, h, 10, '#831843', INK, 2.8);
      drawInkRect(ctx, -w / 2 + 14, -h / 2 + 12, w - 20, h - 24, 7, '#f43f5e', INK, 2.2);
      // Cushion seam
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-w / 2 + 14, 0);
      ctx.lineTo(w / 2 - 6, 0);
      ctx.stroke();
      // Tuft dimples
      ctx.fillStyle = '#9f1239';
      for (const cy of [-20, 20]) {
        ctx.beginPath();
        ctx.arc(8, cy, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      // Goldenrod throw pillow
      ctx.save();
      ctx.translate(-8, -24);
      ctx.rotate(-0.3);
      drawInkRect(ctx, -10, -10, 20, 20, 5, '#fbbf24', INK, 2);
      ctx.restore();
    } else if (s.id === 'waschmaschine') {
      ctx.fillStyle = 'rgba(9,13,22,0.26)';
      ctx.fillRect(-w / 2 + 4, -h / 2 + 4, w, h);
      drawInkRect(ctx, -w / 2, -h / 2, w, h, 6, '#f8fafc', INK, 2.8);
      // Soap drawer + dials
      drawInkRect(ctx, -w / 2 + 6, -h / 2 + 6, 16, 8, 2, '#cbd5e1', INK, 1.5);
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(6, -h / 2 + 10, 3.5, 0, Math.PI * 2);
      ctx.arc(17, -h / 2 + 10, 3.5, 0, Math.PI * 2);
      ctx.fill();
      // Chrome porthole with swirling cyan water
      ctx.fillStyle = '#94a3b8';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 6, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.arc(0, 6, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 6, 6, elapsed * 2.5, elapsed * 2.5 + Math.PI * 1.1);
      ctx.stroke();
    } else if (s.id === 'balkon') {
      ctx.fillStyle = 'rgba(9,13,22,0.28)';
      ctx.fillRect(-w / 2 + 3, -h / 2 + 4, w, h);
      drawInkRect(ctx, -w / 2, -h / 2, w, h, 6, '#c2410c', INK, 2.8);
      ctx.fillStyle = '#451a03';
      ctx.fillRect(-w / 2 + 5, -h / 2 + 5, w - 10, h - 10);
      // Lush leaves + red geraniums
      for (const lx of [-32, -16, 0, 16, 32]) {
        ctx.fillStyle = lx % 32 === 0 ? '#16a34a' : '#22c55e';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(lx, (lx % 2 === 0 ? -2 : 3), 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      for (const [fx, fy] of [
        [-28, -2],
        [-4, -5],
        [20, -1],
        [34, 3],
      ]) {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(fx, fy, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    } else if (s.id === 'aktenordner') {
      ctx.fillStyle = 'rgba(9,13,22,0.28)';
      ctx.fillRect(-w / 2 + 3, -h / 2 + 4, w, h);
      drawInkRect(ctx, -w / 2, -h / 2, w, h, 4, '#92400e', INK, 2.6);
      // Blue DIN-EN-9100 binders
      const colors = ['#1d4ed8', '#2563eb', '#1e40af', '#0284c7', '#1d4ed8', '#2563eb'];
      for (let i = 0; i < 6; i++) {
        const bx = -w / 2 + 5 + i * 8.8;
        drawInkRect(ctx, bx, -h / 2 + 4, 7.6, h - 8, 1.5, colors[i], INK, 1.2);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(bx + 1.5, -h / 2 + 9, 4.5, 7);
      }
    } else if (s.id === 'spuelkasten') {
      ctx.fillStyle = 'rgba(9,13,22,0.24)';
      ctx.fillRect(-w / 2 + 3, -h / 2 + 4, w, h);
      // Elevated cistern
      drawInkRect(ctx, -w / 2 + 4, -h / 2 + 2, w - 8, 22, 4, '#f8fafc', INK, 2.6);
      // Dual flush chrome button
      ctx.fillStyle = '#94a3b8';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, -h / 2 + 13, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Bowl oval
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(0, 12, 16, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (s.id === 'dielenboden') {
      const lift = s.creakPulse > 0 ? Math.sin(elapsed * 40) * 1.5 : 0;
      // Dark subfloor gap
      drawInkRect(ctx, -w / 2, -h / 2, w, h, 3, '#29150b', INK, 2);
      // Slightly crooked lifted floorboards
      ctx.save();
      ctx.translate(0, lift);
      ctx.rotate(-0.045);
      drawInkRect(ctx, -w / 2 + 3, -h / 2 + 4, w - 6, 12, 2, '#b47440', INK, 1.8);
      drawInkRect(ctx, -w / 2 + 3, 2, w - 6, 12, 2, '#c6864f', INK, 1.8);
      // Nail heads
      ctx.fillStyle = '#1e293b';
      for (const nx of [-w / 2 + 9, w / 2 - 9]) {
        ctx.beginPath();
        ctx.arc(nx, -8, 1.7, 0, Math.PI * 2);
        ctx.arc(nx, 8, 1.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.restore();

    // Capacity dots & compact label pill
    const dotGap = 11;
    const totalDotW = (s.capacity - 1) * dotGap;
    const pillY = y + h * 0.5 + 8;
    for (let i = 0; i < s.capacity; i++) {
      const dx = x - totalDotW / 2 + i * dotGap;
      ctx.fillStyle = s.tipped
        ? '#ef4444'
        : i < s.stored.length
        ? '#10b981'
        : '#f8fafc';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(dx, pillY - 5, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.font = '800 9.5px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    const text = s.tipped
      ? `${s.emoji} GEKIPPT!`
      : s.note
      ? `${s.emoji} ${s.label} (${s.note})`
      : `${s.emoji} ${s.label}`;
    const tw = ctx.measureText(text).width + 8;
    drawInkRect(
      ctx,
      x - tw / 2,
      pillY + 2,
      tw,
      14,
      5,
      s.tipped ? '#fecaca' : 'rgba(248,245,236,0.92)',
      INK,
      1.6
    );
    ctx.fillStyle = s.tipped ? '#991b1b' : INK;
    ctx.fillText(text, x, pillY + 12.2);
  }

  function drawEvidenceItems() {
    for (const it of items) {
      if (it.hidden || it.carried) continue;
      const bob = Math.sin(elapsed * 4.2 + it.x * 0.05) * 3;
      // Glowing amber ring so players spot items instantly
      ctx.fillStyle = 'rgba(254, 240, 138, 0.38)';
      ctx.beginPath();
      ctx.arc(it.x, it.y, 17 + Math.sin(elapsed * 5) * 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fffbeb';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(it.x, it.y + bob, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = '15px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(it.emoji, it.x, it.y + bob + 1);
      ctx.textBaseline = 'alphabetic';
    }
  }

  function drawOfficerCones() {
    for (const o of officers) {
      const rays = 24;
      const startA = o.angle - o.coneHalf;
      const endA = o.angle + o.coneHalf;
      const alert = detectionMeter > 30;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(o.x, o.y);
      for (let i = 0; i <= rays; i++) {
        const a = startA + ((endA - startA) * i) / rays;
        const r = castLightRay(o.x, o.y, a, o.coneLen);
        ctx.lineTo(o.x + Math.cos(a) * r, o.y + Math.sin(a) * r);
      }
      ctx.closePath();

      const grad = ctx.createRadialGradient(o.x, o.y, 8, o.x, o.y, o.coneLen);
      if (alert) {
        grad.addColorStop(0, 'rgba(239, 68, 68, 0.44)');
        grad.addColorStop(1, 'rgba(239, 68, 68, 0.06)');
      } else if (o.isObermeier) {
        grad.addColorStop(0, 'rgba(245, 158, 11, 0.42)');
        grad.addColorStop(1, 'rgba(245, 158, 11, 0.06)');
      } else {
        grad.addColorStop(0, 'rgba(56, 189, 248, 0.34)');
        grad.addColorStop(1, 'rgba(245, 158, 11, 0.05)');
      }
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = alert ? 'rgba(239,68,68,0.55)' : 'rgba(245,158,11,0.45)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawOfficers() {
    for (const o of officers) {
      ctx.save();
      ctx.translate(o.x, o.y);

      // Shadow
      ctx.fillStyle = 'rgba(9,13,22,0.34)';
      ctx.beginPath();
      ctx.ellipse(2, 8, 15, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(o.angle);

      if (o.isObermeier) {
        // Kommissar Obermeier: trenchcoat + badge + fedora
        drawInkRect(ctx, -10, -14, 20, 28, 8, '#d6b282', INK, 2.6);
        // Badge gleam
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(4, -8, 3, 0, Math.PI * 2);
        ctx.fill();
        // Flashlight arm
        drawInkRect(ctx, 8, 6, 12, 6, 2, '#1e293b', INK, 1.8);
        // Head + Fedora
        ctx.fillStyle = '#fde68a';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.ellipse(-1, 0, 11, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#92400e';
        ctx.fillRect(-5, -5, 7, 10);
      } else {
        // SEK officer: tactical vest + helmet + cyan visor
        drawInkRect(ctx, -10, -14, 20, 28, 6, '#1e293b', INK, 2.6);
        drawInkRect(ctx, -6, -9, 12, 18, 3, '#334155', INK, 1.5);
        // Flashlight arm
        drawInkRect(ctx, 8, 7, 12, 5.5, 2, '#0f172a', INK, 1.8);
        // Tactical helmet
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Glowing visor
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(4, -6, 4.5, 12);
      }
      ctx.restore();

      // Compact role tag
      ctx.font = '900 9px "Space Grotesk", system-ui, sans-serif';
      ctx.textAlign = 'center';
      const lbl = o.isObermeier ? 'OBERMEIER' : o.name;
      const tw = ctx.measureText(lbl).width + 8;
      drawInkRect(
        ctx,
        o.x - tw / 2,
        o.y - 30,
        tw,
        13,
        4,
        o.isObermeier ? '#fef08a' : '#bae6fd',
        INK,
        1.5
      );
      ctx.fillStyle = INK;
      ctx.fillText(lbl, o.x, o.y - 20.5);
    }
  }

  function drawPlayer() {
    const isMausi = playerId === 'mausi';
    const jacket = isMausi ? '#ec4899' : '#2563eb';
    const accent = isMausi ? '#fef08a' : '#f59e0b';
    const bob = player.moving ? Math.sin(player.walkPhase) * 2.2 : 0;

    ctx.save();
    ctx.translate(player.x, player.y);

    // Subtle target ring for click-to-move
    ctx.restore();
    if (player.target) {
      ctx.strokeStyle = 'rgba(254,240,138,0.8)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(player.target.x, player.target.y, 9 + Math.sin(elapsed * 8) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.save();
    ctx.translate(player.x, player.y + bob);

    // Drop shadow
    ctx.fillStyle = 'rgba(9,13,22,0.34)';
    ctx.beginPath();
    ctx.ellipse(2, 9 - bob, 14, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rotate body slightly toward movement direction
    ctx.save();
    ctx.rotate(player.angle);
    if (stunTimer > 0) ctx.rotate(Math.sin(elapsed * 20) * 0.25);

    // Shoulders / jacket
    drawInkRect(ctx, -9, -13, 18, 26, 7, jacket, INK, 2.6);
    // Accent stripe
    ctx.fillStyle = accent;
    ctx.fillRect(-3, -11, 5, 22);
    // Head
    ctx.fillStyle = '#fde68a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(2, 0, 9.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Hair / cap
    ctx.fillStyle = isMausi ? '#451a03' : '#1e293b';
    ctx.beginPath();
    ctx.arc(-1, 0, 8.8, Math.PI * 0.45, Math.PI * 1.55);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Stun indicator (tiny rotating stars, no text words)
    if (stunTimer > 0) {
      for (let i = 0; i < 3; i++) {
        const a = elapsed * 6 + (i * Math.PI * 2) / 3;
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 16, -18 + Math.sin(a) * 5, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Carried evidence icon floating above player
    if (carrying) {
      const floatY = -28 + Math.sin(elapsed * 7) * 2.5;
      ctx.fillStyle = '#fffbeb';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, floatY, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = '14px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(carrying.emoji, 0, floatY + 1);
      ctx.textBaseline = 'alphabetic';
    }

    ctx.restore();
  }

  function drawInteractPrompt() {
    if (finished || stunTimer > 0) return;
    const hit = findNearestInteractable();
    if (!hit) return;

    let label = '';
    let tx = hit.target.x;
    let ty = hit.target.y - 36;
    if (hit.kind === 'coffee') label = '[E] Kaffee brühen';
    else if (hit.kind === 'item') label = `[E] ${hit.target.label}`;
    else if (hit.kind === 'spot') {
      label =
        hit.target.stored.length >= hit.target.capacity
          ? hit.target.id === 'rollkueche'
            ? '[E] MAX 1! (Riskant)'
            : 'Voll'
          : '[E] Verstecken';
    }

    ctx.font = '900 10.5px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    const tw = ctx.measureText(label).width + 14;
    const px = clamp(tx - tw / 2, 10, CW - tw - 10);
    const py = clamp(ty, 10, CH - 26);
    drawInkRect(ctx, px, py, tw, 18, 9, '#fef08a', INK, 2);
    ctx.fillStyle = INK;
    ctx.fillText(label, px + tw / 2, py + 12.8);
  }

  function drawEffects() {
    for (const rp of ripples) {
      ctx.save();
      ctx.globalAlpha = clamp(rp.alpha, 0, 1);
      ctx.strokeStyle = rp.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      if (p.kind === 'dot') {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.restore();
    }

    for (const n of notices) {
      ctx.save();
      ctx.globalAlpha = clamp(n.ttl / Math.min(0.45, n.maxTtl), 0, 1);
      ctx.font = '900 11px "Space Grotesk", system-ui, sans-serif';
      ctx.textAlign = 'center';
      const tw = ctx.measureText(n.text).width + 14;
      const px = clamp(n.x - tw / 2, 12, CW - tw - 12);
      const py = clamp(n.y, 12, CH - 26);
      drawInkRect(ctx, px, py, tw, 19, 9, n.color, INK, 2);
      ctx.fillStyle = INK;
      ctx.fillText(n.text, px + tw / 2, py + 13);
      ctx.restore();
    }

    if (noisePenaltyFlash > 0 || (phase === 'search' && detectionMeter >= 75)) {
      const a =
        noisePenaltyFlash > 0
          ? noisePenaltyFlash * 0.45
          : (0.2 + 0.15 * Math.sin(elapsed * 12)) * ((detectionMeter - 75) / 25);
      ctx.strokeStyle = `rgba(239,68,68,${clamp(a, 0, 0.65)})`;
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, CW - 10, CH - 10);
    }
  }

  function render() {
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (screenShake > 0) {
      const sx = (Math.random() - 0.5) * 8 * screenShake;
      const sy = (Math.random() - 0.5) * 8 * screenShake;
      ctx.translate(sx, sy);
    }

    drawAtticBackground();
    // Draw walkable loose plank before cones/actors
    const plank = spots.find((s) => s.id === 'dielenboden');
    if (plank) drawHidingSpot(plank);
    if (phase === 'search') drawOfficerCones();
    drawWalls();
    drawCoffeeStation();
    for (const s of spots) {
      if (s.id !== 'dielenboden') drawHidingSpot(s);
    }
    drawEvidenceItems();
    drawPlayer();
    if (phase === 'search') drawOfficers();
    drawInteractPrompt();
    drawEffects();

    ctx.restore();
  }

  // Main Animation Loop
  let rafId = 0;
  let lastTs = performance.now();

  const loop = (ts) => {
    if (cleanedUp) return;
    const dt = clamp((ts - lastTs) / 1000, 0, 0.05);
    lastTs = ts;
    update(dt);
    render();
    rafId = requestAnimationFrame(loop);
  };

  syncHud();
  render();
  rafId = requestAnimationFrame(loop);

  function cleanup() {
    if (cleanedUp) return;
    cleanedUp = true;
    finished = true;
    readyOverlay?.destroy();
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    canvas.removeEventListener('pointerdown', onCanvasPointerDown);
    actionBtn.removeEventListener('click', onActionBtnClick);

    if (window.__PLF_RAZZIA_STATE__ === stateHook) delete window.__PLF_RAZZIA_STATE__;
    if (window.__PLF_RAZZIA_FORCE_PHASE2__ === forcePhase2Hook)
      delete window.__PLF_RAZZIA_FORCE_PHASE2__;
    if (window.__PLF_RAZZIA_FORCE_END__ === forceEndHook) delete window.__PLF_RAZZIA_FORCE_END__;

    try {
      if (document.activeElement && container?.contains?.(document.activeElement)) {
        document.activeElement.blur();
      }
    } catch {
      // Ignore blur errors
    }
    shell.destroy();
  }

  return cleanup;
}
