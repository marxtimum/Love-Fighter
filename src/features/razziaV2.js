// Project Love Fighter V2 – Sendlinger Wohnung-Razzia 2.4
// Neo-Retro Pop-Art illustrated floorplan faithful to the real apartment plan:
// Phase 1: Versteck-Sprint (randomized evidence, pushable rolling desks, coffee decoy)
// Phase 2: SEK-Durchsuchung (ray-clipped flashlight cones blocked by walls, pillar & rolling desks)

import { mountComicStageShell } from '../ui/comicStageShell.js';
import { mountReadyOverlay } from '../ui/readyOverlay.js';

const INK = '#090d16';
const CW = 820;
const CH = 470;
const COFFEE_POS = { x: 162, y: 170 };
const DOOR_POS = { x: 458, y: 164 };

// Expanded 16-item humorous evidence pool (shuffled each raid)
const EVIDENCE_POOL = [
  { id: 'cash', emoji: '💶', label: 'Bargeld-Bündel', color: '#22c55e' },
  { id: 'phone', emoji: '📱', label: 'Zweithandy', color: '#38bdf8' },
  { id: 'plate', emoji: '💵', label: 'Blüten-Druckplatte', color: '#eab308' },
  { id: 'picks', emoji: '🗝️', label: 'Dietrich-Set', color: '#f97316' },
  { id: 'file', emoji: '📂', label: 'Geheimakte', color: '#f43f5e' },
  { id: 'watch', emoji: '⌚', label: 'Gold-Chrono', color: '#facc15' },
  { id: 'jewelbox', emoji: '💎', label: 'Juwelier-Kassette', color: '#60a5fa' },
  { id: 'mask', emoji: '🎭', label: 'Sturmhaube', color: '#a855f7' },
  { id: 'scanner', emoji: '📻', label: 'Funk-Scanner', color: '#14b8a6' },
  { id: 'carkeys', emoji: '🔑', label: 'Geklaute Autoschlüssel', color: '#fb923c' },
  { id: 'cards', emoji: '💳', label: 'Klon-Karten', color: '#06b6d4' },
  { id: 'ring', emoji: '💍', label: 'Diamantring', color: '#f472b6' },
  { id: 'receipt', emoji: '🧾', label: 'Gefälschte Quittung', color: '#fde047' },
  { id: 'usb', emoji: '💾', label: 'Steuerfrei-USB', color: '#34d399' },
  { id: 'passport', emoji: '🕶️', label: 'Flucht-Reisepass', color: '#818cf8' },
  { id: 'gloves', emoji: '🧤', label: 'Einbrecher-Handschuhe', color: '#fb7185' },
];

// 16 safe walkable evidence spawn coordinates across all rooms
const EVIDENCE_SPAWNS = [
  { x: 58, y: 224 }, // Balkon deck
  { x: 184, y: 100 }, // Bad 1 center
  { x: 304, y: 104 }, // Bad 2 center
  { x: 598, y: 84 }, // Büro center-left
  { x: 726, y: 74 }, // Büro top-right
  { x: 724, y: 244 }, // Schlafzimmer north
  { x: 718, y: 304 }, // Schlafzimmer above bed
  { x: 146, y: 236 }, // Living near balcony door
  { x: 162, y: 344 }, // Living between dining & kitchen
  { x: 268, y: 340 }, // Living near plants
  { x: 374, y: 282 }, // Living right of pillar
  { x: 404, y: 368 }, // Runner rug left-center
  { x: 452, y: 346 }, // Runner rug right
  { x: 536, y: 274 }, // Living open center-right
  { x: 544, y: 222 }, // Crossroads near Büro & Schlafzimmer
  { x: 262, y: 214 }, // Upper open area below bathrooms
];

// Candidate spawn positions (center coords) for 1–2 pushable rolling desks inside Wohnraum + Küche
const ROLLING_DESK_SPAWNS = [
  { x: 392, y: 238 },
  { x: 488, y: 236 },
  { x: 366, y: 326 },
  { x: 264, y: 216 },
  { x: 416, y: 382 },
  { x: 358, y: 384 },
];

// Structural interior/exterior walls, balcony rails, exterior void clamps, and center pillar
const WALLS = [
  // Exterior void barriers (keep actors strictly inside apartment silhouette)
  { x: 0, y: 0, w: 106, h: 152, structural: false, isVoid: true },
  { x: 0, y: 298, w: 94, h: 172, structural: false, isVoid: true },
  { x: 372, y: 0, w: 112, h: 154, structural: false, isVoid: true },
  { x: 0, y: 446, w: CW, h: 24, structural: false, isVoid: true },
  { x: 798, y: 0, w: 22, h: CH, structural: false, isVoid: true },

  // Balkon wrought-iron railings (non-structural so light/dusk feels airy)
  { x: 18, y: 152, w: 7, h: 148, structural: false, isRail: true },
  { x: 18, y: 152, w: 80, h: 6, structural: false, isRail: true },
  { x: 18, y: 294, w: 80, h: 6, structural: false, isRail: true },

  // Balkon / Wohnraum sliding door wall (opening y: 184..268)
  { x: 94, y: 146, w: 18, h: 8, structural: true },
  { x: 94, y: 152, w: 6, h: 32, structural: true },
  { x: 94, y: 268, w: 6, h: 32, structural: true },

  // Wohnraum lower-left outer wall (below balcony)
  { x: 94, y: 296, w: 7, h: 152, structural: true },

  // BAD 1 outer & divider walls (x: 112..252, y: 24..148; doorway x: 190..236)
  { x: 106, y: 20, w: 6, h: 134, structural: true },
  { x: 106, y: 20, w: 149, h: 6, structural: true },
  { x: 249, y: 20, w: 6, h: 138, structural: true },
  { x: 106, y: 146, w: 84, h: 6, structural: true },
  { x: 236, y: 146, w: 19, h: 6, structural: true },

  // BAD 2 outer & bottom walls (x: 252..372, y: 24..156; doorway x: 294..338)
  { x: 249, y: 20, w: 126, h: 6, structural: true },
  { x: 369, y: 20, w: 6, h: 140, structural: true },
  { x: 249, y: 154, w: 45, h: 6, structural: true },
  { x: 338, y: 154, w: 37, h: 6, structural: true },

  // Flurwand & Wohnungseingangstür (doorway x: 432..482, DOOR_POS = 458, 164)
  { x: 372, y: 154, w: 60, h: 6, structural: true },
  { x: 482, y: 154, w: 7, h: 15, structural: true },

  // BÜRO & CHILLRAUM walls (x: 486..796, y: 24..166; doorway x: 530..578)
  { x: 483, y: 20, w: 6, h: 149, structural: true },
  { x: 483, y: 20, w: 316, h: 6, structural: true },
  { x: 792, y: 20, w: 7, h: 149, structural: true },
  { x: 483, y: 163, w: 47, h: 6, structural: true },
  { x: 578, y: 163, w: 221, h: 6, structural: true },

  // SCHLAFZIMMER walls (x: 642..796, y: 166..446; doorway y: 196..244)
  { x: 639, y: 166, w: 6, h: 30, structural: true },
  { x: 639, y: 244, w: 6, h: 204, structural: true },
  { x: 792, y: 166, w: 7, h: 282, structural: true },
  { x: 639, y: 443, w: 160, h: 6, structural: true },

  // WOHNRAUM + KÜCHE bottom outer wall
  { x: 94, y: 443, w: 551, h: 6, structural: true },

  // Central structural pillar / shaft (.36 m²) casting real flashlight shadows
  { x: 302, y: 266, w: 36, h: 36, structural: true, isPillar: true },
];

// Ray-blocking structural walls (rolling desks are added dynamically during raycasts)
const LIGHT_BLOCKING_WALLS = WALLS.filter((w) => w.structural);

// Non-hiding solid fixed apartment fixtures
const FIXED_FURNITURE = [
  { id: 'bathtub', x: 114, y: 30, w: 36, h: 106 },
  { id: 'klo1', x: 222, y: 78, w: 25, h: 34 },
  { id: 'klo2', x: 342, y: 78, w: 25, h: 34 },
  // Slightly trimmed right edge (184) so BAD 1 doorway (190..236) stays completely unobstructed
  { id: 'kitchen_sink', x: 106, y: 152, w: 78, h: 34 },
  // Shifted slightly left so aisle to central pillar (302) is a comfortable 48px
  { id: 'dining_table', x: 176, y: 268, w: 78, h: 48 },
  { id: 'coffee_table', x: 488, y: 320, w: 84, h: 42 },
  { id: 'tv_console', x: 616, y: 256, w: 22, h: 80 },
];

// Connected doorway waypoint graph for wall-safe officer navigation
const NAV_NODES = {
  entry: { x: 456, y: 188, next: ['hall_center', 'bad2_door', 'office_door'] },
  hall_center: { x: 456, y: 256, next: ['entry', 'living_north', 'rug_mid', 'office_hall', 'pillar_east'] },
  living_north: { x: 356, y: 216, next: ['hall_center', 'bad1_door', 'bad2_door', 'pillar_east'] },
  bad2_door: { x: 316, y: 184, next: ['entry', 'living_north', 'bad2_in', 'bad1_door'] },
  bad2_in: { x: 304, y: 114, next: ['bad2_door'] },
  bad1_door: { x: 213, y: 180, next: ['bad2_door', 'living_north', 'bad1_in', 'kitchen_coffee', 'dining_north'] },
  bad1_in: { x: 186, y: 110, next: ['bad1_door'] },
  kitchen_coffee: { x: 156, y: 216, next: ['bad1_door', 'balcony_door', 'dining_north'] },
  dining_north: { x: 214, y: 230, next: ['bad1_door', 'kitchen_coffee', 'pillar_west', 'balcony_door'] },
  balcony_door: { x: 122, y: 226, next: ['kitchen_coffee', 'dining_north', 'balcony_in', 'living_sw'] },
  balcony_in: { x: 58, y: 224, next: ['balcony_door'] },
  pillar_west: { x: 278, y: 288, next: ['dining_north', 'rug_west', 'bad1_door'] },
  pillar_east: { x: 368, y: 286, next: ['living_north', 'hall_center', 'rug_mid'] },
  living_sw: { x: 146, y: 344, next: ['balcony_door', 'kitchen_south'] },
  kitchen_south: { x: 214, y: 356, next: ['living_sw', 'rug_west'] },
  rug_west: { x: 306, y: 334, next: ['pillar_west', 'kitchen_south', 'rug_mid'] },
  rug_mid: { x: 422, y: 346, next: ['rug_west', 'pillar_east', 'hall_center', 'sofa_north'] },
  sofa_north: { x: 536, y: 284, next: ['rug_mid', 'office_hall'] },
  office_hall: { x: 554, y: 222, next: ['hall_center', 'sofa_north', 'office_door', 'bed_door'] },
  office_door: { x: 554, y: 186, next: ['entry', 'office_hall', 'office_in'] },
  office_in: { x: 562, y: 112, next: ['office_door', 'office_east'] },
  office_east: { x: 702, y: 86, next: ['office_in'] },
  bed_door: { x: 626, y: 220, next: ['office_hall', 'bed_in'] },
  bed_in: { x: 716, y: 220, next: ['bed_door', 'bed_mid'] },
  bed_mid: { x: 718, y: 304, next: ['bed_in'] },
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

function shuffleArray(arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh, pad = 0) {
  return (
    ax - pad < bx + bw &&
    ax + aw + pad > bx &&
    ay - pad < by + bh &&
    ay + ah + pad > by
  );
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
          // Inside rect fallback: push out along nearest edge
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
  return { x: clamp(nx, 24 + r, 792 - r), y: clamp(ny, 26 + r, 443 - r) };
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
      const minX = Math.min(oxLeft, oxRight);
      const minY = Math.min(oyTop, oyBottom);
      if (minX < minY) {
        nx += oxLeft < oxRight ? -oxLeft : oxRight;
      } else {
        ny += oyTop < oyBottom ? -oyTop : oyBottom;
      }
    }
  }
  return {
    x: clamp(nx, 26, 792 - rw),
    y: clamp(ny, 26, 443 - rh),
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

function nearestNavNode(x, y) {
  let bestKey = 'hall_center';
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

function drawInkRect(ctx, x, y, w, h, r, fill, stroke = INK, lw = 2.4) {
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
  const phase1Duration = (isPanicRaid ? 24 : 28) + Math.max(0, Number(extraTimeBonus) || 0);
  const phase2Duration = 15.0;
  const totalItems = isPanicRaid ? 6 : 5;

  let phase = 'scramble'; // 'scramble' | 'search' | 'ended'
  let timeLeft = phase1Duration;
  let noise = 0;
  let detectionMeter = 0;
  let decoyActive = false;
  const rollkuecheTipped = false; // Preserved contract field (real apartment uses fixed furniture + rolling desks)
  const hpDamage = 0;
  let finished = false;
  let cleanedUp = false;
  let elapsed = 0;
  let distractCooldown = 0;
  let screenShake = 0;
  let phase2DelayTimer = 0;
  let noisePenaltyFlash = 0;
  let doorOpen = 0; // 0..1

  let carrying = null; // item ref or null
  let hiddenCount = 0;

  // Real apartment hiding spots
  const spots = [
    {
      id: 'waschmaschine_truhe',
      label: 'Waschmaschine & Truhe',
      emoji: '🫧',
      x: 201,
      y: 44,
      w: 86,
      h: 32,
      interactR: 60,
      capacity: 2,
      stored: [],
      solidRects: [{ x: 158, y: 28, w: 86, h: 32 }],
      labelY: 70,
    },
    {
      id: 'bad_regal',
      label: 'Bad-Regal',
      emoji: '🧴',
      x: 311,
      y: 42,
      w: 106,
      h: 28,
      interactR: 60,
      capacity: 2,
      stored: [],
      solidRects: [{ x: 258, y: 28, w: 106, h: 28 }],
      labelY: 66,
    },
    {
      id: 'flur_sideboard',
      label: 'Flur-Sideboard',
      emoji: '🗄️',
      x: 401,
      y: 171,
      w: 50,
      h: 22,
      interactR: 54,
      capacity: 1,
      stored: [],
      solidRects: [{ x: 376, y: 160, w: 50, h: 22 }],
      labelY: 193,
    },
    {
      id: 'buero_schrank',
      label: 'Büro-Schrank',
      emoji: '🚪',
      x: 509,
      y: 87,
      w: 34,
      h: 114,
      interactR: 64,
      capacity: 2,
      stored: [],
      solidRects: [{ x: 492, y: 30, w: 34, h: 114 }],
      labelX: 542,
      labelY: 54,
    },
    {
      id: 'buero_couch',
      label: 'Büro-Couch',
      emoji: '🛋️',
      x: 719,
      y: 141,
      w: 138,
      h: 38,
      interactR: 68,
      capacity: 2,
      stored: [],
      solidRects: [{ x: 650, y: 122, w: 138, h: 38 }],
      labelY: 116,
    },
    {
      id: 'architekten_kasten',
      label: 'Architekten-Kasten',
      emoji: '📐',
      x: 609,
      y: 183,
      w: 58,
      h: 28,
      interactR: 56,
      capacity: 1,
      stored: [],
      solidRects: [{ x: 580, y: 169, w: 58, h: 28 }],
      labelY: 207,
    },
    {
      id: 'bett',
      label: 'Schlafzimmer-Bett',
      emoji: '🛏️',
      x: 719,
      y: 391,
      w: 66,
      h: 94,
      interactR: 68,
      capacity: 2,
      stored: [],
      solidRects: [{ x: 686, y: 344, w: 66, h: 94 }],
      labelY: 334,
    },
    {
      id: 'nachtkaestchen_l',
      label: 'Nachtkästchen',
      emoji: '🪔',
      x: 662,
      y: 419,
      w: 28,
      h: 38,
      interactR: 54,
      capacity: 1,
      stored: [],
      solidRects: [{ x: 648, y: 400, w: 28, h: 38 }],
      hideLabel: true,
    },
    {
      id: 'nachtkaestchen_r',
      label: 'Nachtkästchen',
      emoji: '🪔',
      x: 776,
      y: 419,
      w: 28,
      h: 38,
      interactR: 54,
      capacity: 1,
      stored: [],
      solidRects: [{ x: 762, y: 400, w: 28, h: 38 }],
      hideLabel: true,
    },
    {
      id: 'kuechenzeile',
      label: 'Küchenzeile',
      emoji: '🍳',
      x: 170,
      y: 416,
      w: 124,
      h: 40,
      interactR: 64,
      capacity: 2,
      stored: [],
      solidRects: [{ x: 108, y: 396, w: 124, h: 40 }],
      labelY: 386,
    },
    {
      id: 'pflanzen_truhe',
      label: 'Pflanzen-Truhe',
      emoji: '🪴',
      x: 281,
      y: 403,
      w: 70,
      h: 70,
      interactR: 64,
      capacity: 2,
      stored: [],
      solidRects: [{ x: 246, y: 368, w: 70, h: 70 }],
      labelY: 358,
    },
    {
      id: 'ecksofa',
      label: 'Ecksofa',
      emoji: '🛋️',
      x: 562,
      y: 416,
      w: 140,
      h: 88,
      interactR: 78,
      capacity: 2,
      stored: [],
      // Authentic L-shape around the Couchtisch
      solidRects: [
        { x: 492, y: 396, w: 140, h: 40 },
        { x: 594, y: 344, w: 38, h: 92 },
      ],
      labelX: 544,
      labelY: 388,
    },
    {
      id: 'balkon_kasten',
      label: 'Balkon-Kasten',
      emoji: '🌿',
      x: 59,
      y: 278,
      w: 58,
      h: 24,
      interactR: 58,
      capacity: 1,
      stored: [],
      solidRects: [{ x: 30, y: 266, w: 58, h: 24 }],
      labelY: 258,
    },
  ];

  // Collect all fixed solid collision rectangles (walls + fixed furniture + hiding spot furniture)
  const SPOT_RECTS = spots.flatMap((s) => s.solidRects);
  const STATIC_COLLIDERS = [...WALLS, ...FIXED_FURNITURE, ...SPOT_RECTS];

  // Spawn 1 or 2 pushable rolling desks at varied clear spots inside Wohnraum + Küche
  const rollingDeskW = 58;
  const rollingDeskH = 36;
  const deskCount = Math.random() < 0.55 ? 2 : 1;
  const rollingDesks = [];
  const shuffledDeskSpawns = shuffleArray(ROLLING_DESK_SPAWNS);
  for (const pt of shuffledDeskSpawns) {
    if (rollingDesks.length >= deskCount) break;
    const rx = pt.x - rollingDeskW / 2;
    const ry = pt.y - rollingDeskH / 2;
    const hitsStatic = STATIC_COLLIDERS.some((o) =>
      rectsOverlap(rx, ry, rollingDeskW, rollingDeskH, o.x, o.y, o.w, o.h, 6)
    );
    const tooCloseToOther = rollingDesks.some((d) => dist(d.x, d.y, pt.x, pt.y) < 92);
    if (!hitsStatic && !tooCloseToOther) {
      rollingDesks.push({
        id: `roll_desk_${rollingDesks.length + 1}`,
        x: pt.x,
        y: pt.y,
        w: rollingDeskW,
        h: rollingDeskH,
        pushFlash: 0,
        wheelPhase: 0,
      });
    }
  }
  // Guarantee at least 1 desk spawns even in worst case
  if (rollingDesks.length === 0) {
    rollingDesks.push({
      id: 'roll_desk_1',
      x: 392,
      y: 238,
      w: rollingDeskW,
      h: rollingDeskH,
      pushFlash: 0,
      wheelPhase: 0,
    });
  }

  // Dynamic raycast including both structural walls/pillar AND rolling desks (mobile cover!)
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
    for (const d of rollingDesks) {
      const x1 = d.x - d.w / 2;
      const y1 = d.y - d.h / 2;
      const x2 = d.x + d.w / 2;
      const y2 = d.y + d.h / 2;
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

  // Shuffle both evidence items and safe walkable spawn positions
  const shuffledItems = shuffleArray(EVIDENCE_POOL).slice(0, totalItems);
  const safeSpawns = shuffleArray(EVIDENCE_SPAWNS).filter((sp) => {
    const hitsDesk = rollingDesks.some((d) =>
      rectsOverlap(sp.x - 16, sp.y - 16, 32, 32, d.x - d.w / 2, d.y - d.h / 2, d.w, d.h, 4)
    );
    return !hitsDesk;
  });
  const items = shuffledItems.map((it, idx) => {
    const sp = safeSpawns[idx] || EVIDENCE_SPAWNS[idx % EVIDENCE_SPAWNS.length];
    return {
      ...it,
      x: sp.x,
      y: sp.y,
      hidden: false,
      carried: false,
    };
  });

  // Player starts inside open living room clear of entrance & rolling desks
  const initialPlayerPos = resolveCircleRects(
    456,
    252,
    13,
    [
      ...STATIC_COLLIDERS,
      ...rollingDesks.map((d) => ({ x: d.x - d.w / 2, y: d.y - d.h / 2, w: d.w, h: d.h })),
    ]
  );

  const player = {
    x: initialPlayerPos.x,
    y: initialPlayerPos.y,
    r: 13,
    angle: -Math.PI / 2,
    speed: 178,
    walkPhase: 0,
    moving: false,
    target: null, // { x, y, onArrive?: Function }
  };

  let officers = [];
  const ripples = [];
  const particles = [];
  const notices = [];
  let coffeeSteamTimer = 0;

  // Input state
  const keys = new Set();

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
        r: 2.4 + Math.random() * 2.8,
        life: 0.42 + Math.random() * 0.35,
        maxLife: 0.77,
        color,
        kind: 'dot',
      });
    }
  };

  const spawnSteam = () => {
    particles.push({
      x: COFFEE_POS.x + (Math.random() - 0.5) * 12,
      y: COFFEE_POS.y - 10,
      vx: (Math.random() - 0.5) * 12,
      vy: -26 - Math.random() * 16,
      r: 3.5 + Math.random() * 3.2,
      life: 1.15 + Math.random() * 0.5,
      maxLife: 1.65,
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
      ? '🚨 SENDLINGER WOHNUNGS-RAZZIA 2.4 (NOTFALL!)'
      : '🚨 SENDLINGER WOHNUNGS-RAZZIA 2.4',
    subtitle:
      'Phase 1: Beweise verstecken & Roll-Tische als Deckung schieben · Phase 2: SEK & Obermeier ablenken!',
    controlsHint:
      'WASD / Pfeiltasten oder Klick zum Laufen · Roll-Tische einfach verschieben! · [E] / [SPACE] Verstecken, Kaffee & Ablenken · [R] Bereit für SEK!',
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
    title: 'Wohnungs-Razzia 2.4',
    badge: isPanicRaid ? 'NOTFALL-RAZZIA' : 'ECHTER GRUNDRISS · 2 PHASEN',
    playerColor: '#fbbf24',
    playerLabel: 'DEINE FIGUR IN DER WOHNUNG',
    accentColor: '#ef4444',
    controls: [
      'WASD / Pfeiltasten oder Klick: Laufen & Roll-Tische schieben',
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
        text: isPanicRaid ? 'NOTFALL-RAZZIA' : 'ECHTER GRUNDRISS',
        tone: isPanicRaid ? 'rose' : 'amber',
      },
      {
        text: decoyActive ? '☕ Tarnung aktiv (-35%)' : '☕ Kaffee bereit',
        tone: decoyActive ? 'emerald' : 'ocean',
      },
      {
        text: `🛞 ${rollingDesks.length} Roll-Tisch${rollingDesks.length > 1 ? 'e' : ''}`,
        tone: 'slate',
      },
    ]);
  };

  function spawnOfficers() {
    officers = [];
    const baseRoster = [
      {
        id: 'obermeier',
        name: 'Obermeier',
        isObermeier: true,
        x: 456,
        y: 184,
        angle: Math.PI / 2,
        speed: isPanicRaid ? 96 : 86,
        coneLen: 158,
        coneHalf: 0.44,
        patrolTargets: ['living_north', 'kitchen_coffee', 'balcony_in', 'rug_mid', 'office_east', 'bed_mid'],
        patrolIdx: 0,
        path: [],
        pauseTimer: 0.45,
        luredTimer: 0,
        luredToCoffee: false,
      },
      {
        id: 'sek1',
        name: 'SEK 1',
        isObermeier: false,
        x: 444,
        y: 174,
        angle: Math.PI / 2,
        speed: isPanicRaid ? 90 : 80,
        coneLen: 136,
        coneHalf: 0.39,
        patrolTargets: ['bad2_in', 'bad1_in', 'living_sw', 'sofa_north', 'bed_mid'],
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
        x: 470,
        y: 174,
        angle: Math.PI / 2,
        speed: 92,
        coneLen: 136,
        coneHalf: 0.39,
        patrolTargets: ['office_east', 'bed_mid', 'rug_west', 'balcony_in', 'bad1_in'],
        patrolIdx: 0,
        path: [],
        pauseTimer: 1.35,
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
    spawnRipple(DOOR_POS.x, DOOR_POS.y + 12, 125, '#ef4444');
    addNotice(DOOR_POS.x, DOOR_POS.y + 42, 'SEK stürmt herein!', '#fecaca', 1.8);
    screenShake = 0.25;
    playSfx('playHit');
    syncHud();
  }

  function autoStashRemainingSafely() {
    if (carrying) {
      carrying.carried = false;
      carrying = null;
    }
    for (const it of items) {
      if (it.hidden) continue;
      const safeSpot = spots.find((s) => s.stored.length < s.capacity);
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
    spawnRipple(COFFEE_POS.x, COFFEE_POS.y, 70, '#10b981');
    spawnDust(COFFEE_POS.x, COFFEE_POS.y + 4, 8, '#fde68a');
    for (let i = 0; i < 4; i++) spawnSteam();
    addNotice(COFFEE_POS.x, COFFEE_POS.y + 38, 'Kaffee-Tarnung aktiv! (-35%)', '#bbf7d0', 1.8);
    playSfx('playPickup');
    syncHud();
    return true;
  }

  function stashItemIntoSpot(spot, explicitAction = false) {
    if (!carrying) return false;
    if (spot.stored.length >= spot.capacity) {
      if (explicitAction) {
        addNotice(spot.x, spot.y - 24, 'Voll!', '#fde68a', 0.9);
      }
      return false;
    }

    const it = carrying;
    carrying = null;
    it.carried = false;
    it.hidden = true;
    spot.stored.push(it);
    hiddenCount += 1;

    if (phase === 'scramble') {
      noise = Math.min(100, noise + 11);
    }
    spawnRipple(spot.x, spot.y, 56, '#10b981');
    spawnDust(spot.x, spot.y, 8, '#bbf7d0');
    addNotice(spot.x, spot.y - 26, `Versteckt: ${it.emoji}`, '#bbf7d0', 1.15);
    playSfx('playPickup');

    if (phase === 'scramble' && hiddenCount === totalItems && phase2DelayTimer <= 0) {
      phase2DelayTimer = 0.7;
      addNotice(player.x, player.y - 30, 'Alles versteckt! SEK naht...', '#fef08a', 1.3);
    }
    syncHud();
    return true;
  }

  function triggerDistractObermeier() {
    if (phase !== 'search' || finished || distractCooldown > 0) return false;
    const obermeier = officers.find((o) => o.isObermeier) || officers[0];
    if (!obermeier) return false;

    distractCooldown = 3.5;
    const targetPt = decoyActive
      ? { x: 156, y: 216 }
      : { x: player.x, y: player.y };
    const startNode = nearestNavNode(obermeier.x, obermeier.y);
    const goalNode = nearestNavNode(targetPt.x, targetPt.y);
    obermeier.path = findPath(startNode, goalNode);
    obermeier.pauseTimer = 0;
    obermeier.luredTimer = decoyActive ? 5.4 : 4.0;
    obermeier.luredToCoffee = decoyActive;

    spawnRipple(
      decoyActive ? COFFEE_POS.x : targetPt.x,
      decoyActive ? COFFEE_POS.y : targetPt.y,
      95,
      decoyActive ? '#10b981' : '#38bdf8'
    );
    addNotice(
      decoyActive ? COFFEE_POS.x : targetPt.x,
      decoyActive ? COFFEE_POS.y + 38 : targetPt.y - 28,
      decoyActive ? 'Obermeier riecht Kaffee!' : 'Obermeier abgelenkt!',
      decoyActive ? '#bbf7d0' : '#bae6fd',
      1.6
    );
    playSfx('playPickup');
    syncHud();
    return true;
  }

  function spotDist(px, py, s) {
    let best = Infinity;
    for (const r of s.solidRects) {
      const cx = clamp(px, r.x, r.x + r.w);
      const cy = clamp(py, r.y, r.y + r.h);
      best = Math.min(best, dist(px, py, cx, cy));
    }
    return best;
  }

  function findNearestInteractable() {
    const coffeeDist = dist(player.x, player.y, COFFEE_POS.x, COFFEE_POS.y);
    const canCoffee = !decoyActive && coffeeDist <= 66;

    if (carrying) {
      let bestSpot = null;
      let bestD = Infinity;
      for (const s of spots) {
        const d = spotDist(player.x, player.y, s);
        const reach = Math.max(36, s.interactR - 22);
        if (d <= reach && d < bestD) {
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
    if (finished) return;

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
    extras.push(`🛞 ${rollingDesks.length} Roll-Tisch${rollingDesks.length > 1 ? 'e' : ''} im Einsatz`);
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
      x: clamp((e.clientX - rect.left) * sx, 28, CW - 28),
      y: clamp((e.clientY - rect.top) * sy, 28, CH - 28),
    };
  };

  const onCanvasPointerDown = (e) => {
    if (finished || readyOverlay?.isWaiting()) return;
    const pt = canvasCoordsFromEvent(e);

    // Check click on Coffee station
    if (!decoyActive && dist(pt.x, pt.y, COFFEE_POS.x, COFFEE_POS.y) <= 36) {
      player.target = {
        x: COFFEE_POS.x,
        y: COFFEE_POS.y + 38,
        onArrive: () => brewCoffee(),
      };
      spawnRipple(COFFEE_POS.x, COFFEE_POS.y, 38, '#10b981');
      return;
    }

    // Check click on hiding spot
    for (const s of spots) {
      const hitSpot = s.solidRects.some(
        (r) => pt.x >= r.x - 8 && pt.x <= r.x + r.w + 8 && pt.y >= r.y - 8 && pt.y <= r.y + r.h + 8
      );
      if (hitSpot && carrying) {
        if (spotDist(player.x, player.y, s) <= Math.max(36, s.interactR - 20)) {
          stashItemIntoSpot(s, true);
        } else {
          player.target = {
            x: s.x,
            y: s.y,
            spotRef: s,
            onArrive: () => stashItemIntoSpot(s, true),
          };
          spawnRipple(s.x, s.y, 38, '#38bdf8');
        }
        return;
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
    floorplan: 'real_apartment_v24',
    rollingDesksCount: rollingDesks.length,
    rollingDesks: rollingDesks.map((d) => ({
      id: d.id,
      x: Math.round(d.x),
      y: Math.round(d.y),
      w: d.w,
      h: d.h,
    })),
    evidenceLabels: items.map((it) => it.label),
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
        if (player.target.onArrive) {
          const arrivedSpot =
            player.target.spotRef &&
            spotDist(player.x, player.y, player.target.spotRef) <=
              Math.max(36, player.target.spotRef.interactR - 20);
          if (arrivedSpot || d <= 44) {
            const cb = player.target.onArrive;
            player.target = null;
            cb();
          }
        }
      }
    }

    const mag = Math.hypot(vx, vy);
    player.moving = mag > 0.01;
    if (player.moving) {
      const dirX = vx / mag;
      const dirY = vy / mag;
      const spd = carrying ? player.speed * 0.92 : player.speed;
      let nextX = player.x + dirX * spd * dt;
      let nextY = player.y + dirY * spd * dt;

      // Resolve against static walls & fixed furniture first
      const resolvedStatic = resolveCircleRects(nextX, nextY, player.r, STATIC_COLLIDERS);
      nextX = resolvedStatic.x;
      nextY = resolvedStatic.y;

      // Pushable rolling desks (slide smoothly over parquet & runner rug!)
      let pushedAnyDesk = false;
      for (const d of rollingDesks) {
        const rx = d.x - d.w / 2;
        const ry = d.y - d.h / 2;
        const cx = clamp(nextX, rx, rx + d.w);
        const cy = clamp(nextY, ry, ry + d.h);
        const dx = nextX - cx;
        const dy = nextY - cy;
        const d2 = dx * dx + dy * dy;
        if (d2 < player.r * player.r) {
          // Push desk along player movement vector scaled for weighty caster feel
          const pushDist = spd * 0.72 * dt;
          const prevX = d.x;
          const prevY = d.y;
          const otherDeskRects = rollingDesks
            .filter((o) => o !== d)
            .map((o) => ({ x: o.x - o.w / 2, y: o.y - o.h / 2, w: o.w, h: o.h }));
          const clamped = resolveRectAgainstObstacles(
            rx + dirX * pushDist,
            ry + dirY * pushDist,
            d.w,
            d.h,
            [...STATIC_COLLIDERS, ...otherDeskRects]
          );
          d.x = clamped.x + d.w / 2;
          d.y = clamped.y + d.h / 2;
          const moved = Math.hypot(d.x - prevX, d.y - prevY);
          if (moved > 0.05) {
            pushedAnyDesk = true;
            d.pushFlash = 0.25;
            d.wheelPhase += moved * 0.35;
            if (Math.random() < dt * 10) {
              spawnDust(d.x + (Math.random() - 0.5) * d.w * 0.7, d.y + d.h * 0.45, 1, '#e7d5b8');
            }
          }
          // Keep player cleanly outside desk rect after pushing
          const pOut = resolveCircleRects(nextX, nextY, player.r, [
            { x: d.x - d.w / 2, y: d.y - d.h / 2, w: d.w, h: d.h },
          ]);
          nextX = pOut.x;
          nextY = pOut.y;
        }
      }

      // Final safety pass against static walls (in case desk blocked push-back)
      const finalPos = resolveCircleRects(nextX, nextY, player.r, STATIC_COLLIDERS);
      player.x = finalPos.x;
      player.y = finalPos.y;
      player.angle = Math.atan2(dirY, dirX);
      player.walkPhase += dt * 11;

      if (pushedAnyDesk && phase === 'scramble') {
        noise = Math.min(100, noise + 14 * dt);
      }
    }

    // Decay rolling desk visual feedback
    for (const d of rollingDesks) {
      if (d.pushFlash > 0) d.pushFlash = Math.max(0, d.pushFlash - dt);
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

    // Auto-stash on direct touch with an open hiding spot
    if (carrying) {
      for (const s of spots) {
        if (s.stored.length >= s.capacity) continue;
        if (spotDist(player.x, player.y, s) <= player.r + 7) {
          stashItemIntoSpot(s, false);
          break;
        }
      }
    }
  }

  function updateOfficers(dt) {
    let seenSuspicion = 0;
    const deskRects = rollingDesks.map((d) => ({
      x: d.x - d.w / 2,
      y: d.y - d.h / 2,
      w: d.w,
      h: d.h,
    }));

    for (const o of officers) {
      if (o.luredTimer > 0) {
        o.luredTimer = Math.max(0, o.luredTimer - dt);
      }

      if (o.pauseTimer > 0) {
        o.pauseTimer = Math.max(0, o.pauseTimer - dt);
        o.angle += Math.sin(elapsed * 2.1 + (o.isObermeier ? 0 : 1.7)) * dt * 1.1;
      } else {
        let wp = null;
        if (o.path.length > 0) {
          wp = NAV_NODES[o.path[0]];
        } else if (o.luredTimer > 0 && o.luredToCoffee) {
          wp = { x: 156, y: 216 };
        }

        if (wp) {
          const dx = wp.x - o.x;
          const dy = wp.y - o.y;
          const d = Math.hypot(dx, dy);
          if (d <= 12) {
            if (o.path.length > 0) {
              o.path.shift();
              if (o.path.length === 0) {
                o.pauseTimer = o.luredTimer > 0 && o.luredToCoffee ? 3.0 : 1.05;
                if (o.luredToCoffee && o.luredTimer > 0) {
                  o.angle = -Math.PI / 2;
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
            const nextPos = resolveCircleRects(
              o.x + (dx / d) * spd * dt,
              o.y + (dy / d) * spd * dt,
              12,
              deskRects
            );
            o.x = nextPos.x;
            o.y = nextPos.y;
          }
        } else {
          o.patrolIdx = (o.patrolIdx + 1) % o.patrolTargets.length;
          const nextKey = o.patrolTargets[o.patrolIdx];
          o.path = findPath(nearestNavNode(o.x, o.y), nextKey);
          o.luredToCoffee = false;
        }
      }

      // Ray-clipped cone detection (blocked by walls, pillar & rolling desks!)
      const inCone = (tx, ty) => {
        const d = dist(o.x, o.y, tx, ty);
        if (d > o.coneLen) return false;
        const ang = Math.atan2(ty - o.y, tx - o.x);
        if (Math.abs(normAngle(ang - o.angle)) > o.coneHalf) return false;
        return hasLineOfSight(o.x, o.y, tx, ty);
      };

      for (const it of items) {
        if (!it.hidden && !it.carried && inCone(it.x, it.y)) {
          seenSuspicion += 42;
        }
      }

      if (carrying && inCone(player.x, player.y)) {
        seenSuspicion += 36;
      }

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

    if (decoyActive) {
      coffeeSteamTimer -= dt;
      if (coffeeSteamTimer <= 0) {
        coffeeSteamTimer = 0.24;
        spawnSteam();
      }
    }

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

      if (player.moving) {
        noise = Math.min(100, noise + 5.5 * dt);
      }
      noise = Math.max(0, noise - (player.moving ? 4 : 15) * dt);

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

  // Rendering Functions — Real Apartment Floorplan (Neo-Retro Pop-Art)
  function drawWoodParquet(x, y, w, h, baseColor = '#d9a773', lineColor = 'rgba(92, 52, 24, 0.24)') {
    ctx.save();
    ctx.fillStyle = baseColor;
    ctx.fillRect(x, y, w, h);
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 1.2;
    for (let py = y; py < y + h; py += 16) {
      ctx.beginPath();
      ctx.moveTo(x, py);
      ctx.lineTo(x + w, py);
      ctx.stroke();
      const offset = ((py / 16) | 0) % 2 === 0 ? 0 : 34;
      for (let px = x + offset; px < x + w; px += 68) {
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px, py + 16);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawCeramicTiles(x, y, w, h, tileSize = 18, c1 = '#bae6fd', c2 = '#e0f2fe') {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    for (let ty = y; ty < y + h; ty += tileSize) {
      for (let tx = x; tx < x + w; tx += tileSize) {
        const even = (((tx - x) / tileSize) | 0) + (((ty - y) / tileSize) | 0);
        ctx.fillStyle = even % 2 === 0 ? c1 : c2;
        ctx.fillRect(tx, ty, tileSize, tileSize);
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.18)';
        ctx.lineWidth = 1;
        ctx.strokeRect(tx, ty, tileSize, tileSize);
      }
    }
    ctx.restore();
  }

  function drawApartmentFloors() {
    // Deep warm-slate exterior blueprint canvas backdrop
    ctx.fillStyle = '#1b2435';
    ctx.fillRect(0, 0, CW, CH);

    // Subtle exterior blueprint grid
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx < CW; gx += 32) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, CH);
      ctx.stroke();
    }
    for (let gy = 0; gy < CH; gy += 32) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(CW, gy);
      ctx.stroke();
    }
    ctx.restore();

    // Exterior stairwell landing above the Wohnungseingangstür
    ctx.save();
    ctx.fillStyle = '#334155';
    ctx.fillRect(374, 24, 110, 132);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(374, 24, 110, 132);
    for (let sy = 40; sy <= 112; sy += 18) {
      ctx.fillStyle = '#475569';
      ctx.fillRect(386, sy, 86, 15);
      ctx.strokeStyle = 'rgba(15,23,42,0.45)';
      ctx.strokeRect(386, sy, 86, 15);
    }
    ctx.font = '800 9.5px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(226,232,240,0.65)';
    ctx.fillText('TREPPENHAUS', 429, 136);
    ctx.restore();

    // 1. BALKON (left exterior wooden deck planks)
    drawWoodParquet(24, 158, 70, 138, '#a46c3e', 'rgba(54, 28, 10, 0.34)');
    // Subtle dusk highlight tint on balcony
    ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.fillRect(24, 158, 70, 138);

    // 2. WOHNRAUM + KÜCHE (warm honey wood parquet)
    drawWoodParquet(98, 152, 544, 294, '#dfb17e', 'rgba(92, 52, 24, 0.22)');

    // 3. BAD 1 (top-left cool ceramic tiles)
    drawCeramicTiles(110, 24, 142, 124, 18, '#dbeafe', '#bfdbfe');

    // 4. BAD 2 (top-center-left cool ceramic tiles)
    drawCeramicTiles(252, 24, 120, 132, 18, '#d9f2f7', '#bfe6ef');

    // 5. BÜRO & CHILLRAUM (top-right warm walnut-oak parquet)
    drawWoodParquet(486, 24, 310, 142, '#cfa06e', 'rgba(72, 42, 20, 0.24)');

    // 6. SCHLAFZIMMER (right soft warm oak parquet)
    drawWoodParquet(642, 166, 154, 280, '#d8aa7c', 'rgba(84, 48, 22, 0.22)');

    // Woven decorative runner rug (Läufer / Teppich) in Wohnraum — walkable!
    drawInkRect(ctx, 342, 320, 132, 98, 5, '#9f1239', INK, 2.2);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.strokeRect(350, 328, 116, 82);
    ctx.fillStyle = '#1e3a5f';
    ctx.fillRect(357, 335, 102, 68);
    // Geometric diamond pattern
    ctx.fillStyle = '#e11d48';
    for (const dx of [380, 408, 436]) {
      ctx.beginPath();
      ctx.moveTo(dx, 353);
      ctx.lineTo(dx + 12, 369);
      ctx.lineTo(dx, 385);
      ctx.lineTo(dx - 12, 369);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    // Rug fringes
    ctx.strokeStyle = '#fef3c7';
    ctx.lineWidth = 1.8;
    for (let fy = 328; fy <= 410; fy += 9) {
      ctx.beginPath();
      ctx.moveTo(342, fy);
      ctx.lineTo(336, fy);
      ctx.moveTo(474, fy);
      ctx.lineTo(480, fy);
      ctx.stroke();
    }

    // Subtle crisp room labels + real plan m² sizes
    ctx.save();
    ctx.textAlign = 'center';
    const label = (name, area, x, y) => {
      ctx.font = '900 10px "Space Grotesk", system-ui, sans-serif';
      ctx.fillStyle = 'rgba(9, 13, 22, 0.62)';
      ctx.fillText(name, x, y);
      if (area) {
        ctx.font = '700 8.5px "Space Grotesk", system-ui, sans-serif';
        ctx.fillStyle = 'rgba(9, 13, 22, 0.48)';
        ctx.fillText(area, x, y + 10.5);
      }
    };
    label('BALKON', '3.14 m²', 59, 190);
    label('BAD 1', '7.38 m²', 186, 86);
    label('BAD 2', '6.44 m²', 302, 86);
    label('BÜRO & CHILLRAUM', '17.28 m²', 668, 72);
    label('SCHLAFZIMMER', '18.77 m²', 718, 266);
    label('WOHNRAUM + KÜCHE', '76.49 m²', 382, 246);
    ctx.restore();
  }

  function drawWallsAndOpenings() {
    // Structural walls & central pillar
    for (const w of WALLS) {
      if (!w.structural) continue;
      ctx.fillStyle = 'rgba(9, 13, 22, 0.25)';
      ctx.fillRect(w.x + 2.5, w.y + 2.5, w.w, w.h);
      ctx.fillStyle = w.isPillar ? '#334155' : '#1e293b';
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.strokeRect(w.x, w.y, w.w, w.h);

      if (w.isPillar) {
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '800 8.5px "Space Grotesk", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('.36 m²', w.x + w.w / 2, w.y + w.h / 2 + 0.5);
        ctx.textBaseline = 'alphabetic';
      }
    }

    // Wrought-iron balcony railing
    for (const w of WALLS) {
      if (!w.isRail) continue;
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.strokeRect(w.x, w.y, w.w, w.h);
    }
    // Rail spindles
    ctx.fillStyle = '#0f172a';
    for (let ry = 166; ry < 292; ry += 14) {
      ctx.fillRect(20, ry, 3, 4);
    }
    for (let rx = 32; rx < 92; rx += 14) {
      ctx.fillRect(rx, 153, 4, 3);
      ctx.fillRect(rx, 295, 4, 3);
    }

    // Sliding balcony glass door track (x: 96, y: 184..268)
    ctx.fillStyle = 'rgba(186, 230, 253, 0.55)';
    ctx.fillRect(95, 184, 4, 84);
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(95, 184, 4, 84);

    // Two bright windows along Schlafzimmer right wall (x: 792)
    for (const [wy, wh] of [
      [212, 58],
      [304, 58],
    ]) {
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(792, wy, 7, wh);
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(792, wy, 7, wh);
      // Warm daylight glow cast inward
      const wg = ctx.createLinearGradient(792, 0, 744, 0);
      wg.addColorStop(0, 'rgba(254, 249, 195, 0.34)');
      wg.addColorStop(1, 'rgba(254, 249, 195, 0)');
      ctx.fillStyle = wg;
      ctx.fillRect(744, wy, 48, wh);
    }

    // Subtle interior door swing arcs (matching architectural plan)
    ctx.save();
    ctx.strokeStyle = 'rgba(9, 13, 22, 0.28)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 3]);
    // BAD 1 door (x: 190..236, y: 148)
    ctx.beginPath();
    ctx.arc(236, 146, 40, Math.PI, Math.PI * 1.45);
    ctx.stroke();
    // BAD 2 door (x: 294..338, y: 156)
    ctx.beginPath();
    ctx.arc(338, 154, 40, Math.PI, Math.PI * 1.45);
    ctx.stroke();
    // Büro door (x: 530..578, y: 166)
    ctx.beginPath();
    ctx.arc(578, 163, 42, Math.PI, Math.PI * 1.45);
    ctx.stroke();
    // Schlafzimmer door (x: 642, y: 196..244)
    ctx.beginPath();
    ctx.arc(645, 244, 42, -Math.PI / 2, -0.05);
    ctx.stroke();
    ctx.restore();

    // Police strobe light leaking under Wohnungseingangstür (top-center!)
    const pulse = Math.sin(elapsed * 11) > 0;
    const redAlpha = phase === 'search' ? (pulse ? 0.56 : 0.14) : pulse ? 0.34 : 0.08;
    const blueAlpha = phase === 'search' ? (!pulse ? 0.56 : 0.14) : !pulse ? 0.34 : 0.08;

    ctx.save();
    const rg = ctx.createRadialGradient(DOOR_POS.x - 16, 156, 4, DOOR_POS.x - 16, 196, 86);
    rg.addColorStop(0, `rgba(239,68,68,${redAlpha})`);
    rg.addColorStop(1, 'rgba(239,68,68,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(DOOR_POS.x - 16, 156, 86, 0, Math.PI);
    ctx.fill();

    const bg = ctx.createRadialGradient(DOOR_POS.x + 16, 156, 4, DOOR_POS.x + 16, 196, 86);
    bg.addColorStop(0, `rgba(59,130,246,${blueAlpha})`);
    bg.addColorStop(1, 'rgba(59,130,246,0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(DOOR_POS.x + 16, 156, 86, 0, Math.PI);
    ctx.fill();
    ctx.restore();

    // Wohnungseingangstür swinging inward
    ctx.save();
    ctx.translate(432, 157);
    ctx.rotate(doorOpen * 1.25);
    drawInkRect(ctx, 0, -4, 48, 8, 3, '#7c2d12', INK, 2.2);
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(41, 4, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  function drawFixedFurniture() {
    // 1. Bathtub in BAD 1
    ctx.fillStyle = 'rgba(9,13,22,0.22)';
    ctx.fillRect(117, 33, 36, 106);
    drawInkRect(ctx, 114, 30, 36, 106, 6, '#f8fafc', INK, 2.4);
    drawInkRect(ctx, 119, 36, 26, 94, 10, '#bae6fd', '#38bdf8', 1.8);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(132, 118, 3, 0, Math.PI * 2);
    ctx.fill();

    // 2. Klo in BAD 1 & BAD 2
    for (const [kx, ky] of [
      [222, 78],
      [342, 78],
    ]) {
      ctx.fillStyle = 'rgba(9,13,22,0.2)';
      ctx.fillRect(kx + 2, ky + 3, 25, 34);
      drawInkRect(ctx, kx + 14, ky + 2, 11, 30, 3, '#e2e8f0', INK, 2);
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(kx + 9, ky + 17, 9, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 3. Spüle / Küchenblock below BAD 1
    ctx.fillStyle = 'rgba(9,13,22,0.22)';
    ctx.fillRect(109, 155, 78, 34);
    drawInkRect(ctx, 106, 152, 78, 34, 4, '#e2e8f0', INK, 2.4);
    drawInkRect(ctx, 112, 158, 28, 22, 4, '#cbd5e1', INK, 1.8);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(126, 169, 3, 0, Math.PI * 2);
    ctx.fill();

    // 4. Esstisch mit 4 Stühlen
    const tx = 176;
    const ty = 268;
    const tw = 78;
    const th = 48;
    // 4 tucked wooden chairs
    for (const cx of [tx + 14, tx + 46]) {
      drawInkRect(ctx, cx, ty - 9, 18, 10, 3, '#9a6b43', INK, 1.8);
      drawInkRect(ctx, cx, ty + th - 1, 18, 10, 3, '#9a6b43', INK, 1.8);
    }
    ctx.fillStyle = 'rgba(9,13,22,0.24)';
    ctx.fillRect(tx + 4, ty + 4, tw, th);
    drawInkRect(ctx, tx, ty, tw, th, 6, '#f1e5d1', INK, 2.4);
    // Small centerpiece vase
    ctx.fillStyle = '#22c55e';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(tx + tw / 2, ty + th / 2, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 5. Couchtisch in front of L-sofa
    ctx.fillStyle = 'rgba(9,13,22,0.22)';
    ctx.fillRect(492, 324, 84, 42);
    drawInkRect(ctx, 488, 320, 84, 42, 6, '#b08968', INK, 2.4);
    drawInkRect(ctx, 498, 328, 32, 22, 2, '#f8fafc', INK, 1.4); // magazine
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(552, 341, 6, 0, Math.PI * 2);
    ctx.fill();

    // 6. Slim TV Console & potted plant along bedroom wall
    ctx.fillStyle = 'rgba(9,13,22,0.22)';
    ctx.fillRect(619, 259, 22, 80);
    drawInkRect(ctx, 616, 256, 22, 54, 3, '#334155', INK, 2.2);
    drawInkRect(ctx, 622, 264, 6, 38, 2, '#38bdf8', INK, 1.4); // TV screen edge
    // Potted plant below TV
    ctx.fillStyle = '#16a34a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(627, 324, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.arc(624, 320, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawCoffeeStation() {
    const { x, y } = COFFEE_POS;
    const glow = ctx.createRadialGradient(x, y, 4, x, y, decoyActive ? 42 : 30);
    glow.addColorStop(0, decoyActive ? 'rgba(16,185,129,0.45)' : 'rgba(251,191,36,0.36)');
    glow.addColorStop(1, 'rgba(251,191,36,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, decoyActive ? 42 : 30, 0, Math.PI * 2);
    ctx.fill();

    // Espresso machine on the Küchenblock
    drawInkRect(ctx, x - 15, y - 13, 30, 24, 5, decoyActive ? '#059669' : '#334155', INK, 2.2);
    drawInkRect(ctx, x - 9, y - 8, 18, 9, 2, '#94a3b8', INK, 1.5);
    // Coffee mug
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x, y + 6, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Compact tag
    ctx.font = '900 8.5px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    const label = decoyActive ? '☕ Tarnung aktiv' : '☕ Kaffee';
    const tw = ctx.measureText(label).width + 8;
    drawInkRect(
      ctx,
      x - tw / 2,
      y + 18,
      tw,
      13,
      5,
      decoyActive ? '#bbf7d0' : '#fef08a',
      INK,
      1.6
    );
    ctx.fillStyle = INK;
    ctx.fillText(label, x, y + 27.5);
  }

  function drawHidingSpot(s) {
    const fillRatio = s.stored.length / s.capacity;

    // Loaded aura ring
    if (s.stored.length > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 4.5 + s.x * 0.03);
      const col =
        phase === 'search'
          ? fillRatio >= 1
            ? `rgba(239,68,68,${0.32 + pulse * 0.2})`
            : `rgba(245,158,11,${0.28 + pulse * 0.16})`
          : `rgba(16,185,129,${0.28 + pulse * 0.12})`;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(s.x, s.y, Math.max(s.w, s.h) * 0.42 + 12, 0, Math.PI * 2);
      ctx.fill();
    }

    if (s.id === 'waschmaschine_truhe') {
      // Washer + chest side by side
      drawInkRect(ctx, 158, 28, 34, 32, 4, '#f8fafc', INK, 2.2);
      ctx.fillStyle = '#0ea5e9';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(175, 45, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawInkRect(ctx, 196, 28, 48, 32, 4, '#b08968', INK, 2.2);
      ctx.strokeStyle = '#7f5539';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(202, 34, 36, 20);
    } else if (s.id === 'bad_regal') {
      drawInkRect(ctx, 258, 28, 106, 28, 4, '#e2e8f0', INK, 2.2);
      for (const [bx, col] of [
        [268, '#38bdf8'],
        [286, '#fb7185'],
        [306, '#fef08a'],
        [326, '#34d399'],
        [346, '#c084fc'],
      ]) {
        drawInkRect(ctx, bx, 34, 12, 16, 2, col, INK, 1.4);
      }
    } else if (s.id === 'flur_sideboard') {
      drawInkRect(ctx, 376, 160, 50, 22, 4, '#a47148', INK, 2.2);
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(401, 171, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (s.id === 'buero_schrank') {
      drawInkRect(ctx, 492, 30, 34, 114, 5, '#7f5539', INK, 2.4);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(494, 68);
      ctx.lineTo(524, 68);
      ctx.moveTo(494, 106);
      ctx.lineTo(524, 106);
      ctx.stroke();
      // Handles
      ctx.fillStyle = '#fbbf24';
      for (const hy of [54, 86, 122]) {
        ctx.fillRect(518, hy, 4, 8);
      }
    } else if (s.id === 'buero_couch') {
      drawInkRect(ctx, 650, 122, 138, 38, 8, '#334155', INK, 2.4);
      drawInkRect(ctx, 658, 126, 122, 24, 6, '#38bdf8', INK, 1.8);
      drawInkRect(ctx, 666, 128, 18, 16, 4, '#fbbf24', INK, 1.5);
    } else if (s.id === 'architekten_kasten') {
      drawInkRect(ctx, 580, 169, 58, 28, 4, '#e2e8f0', INK, 2.2);
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(588, 174 + i * 7, 42, 4);
      }
    } else if (s.id === 'bett') {
      drawInkRect(ctx, 686, 344, 66, 94, 7, '#f8fafc', INK, 2.5);
      // Blankets & pillows
      drawInkRect(ctx, 692, 408, 25, 24, 5, '#e2e8f0', INK, 1.8);
      drawInkRect(ctx, 721, 408, 25, 24, 5, '#e2e8f0', INK, 1.8);
      drawInkRect(ctx, 690, 348, 58, 54, 5, '#3b82f6', INK, 2);
      ctx.strokeStyle = '#93c5fd';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(696, 366);
      ctx.lineTo(742, 366);
      ctx.stroke();
    } else if (s.id === 'nachtkaestchen_l' || s.id === 'nachtkaestchen_r') {
      const r = s.solidRects[0];
      drawInkRect(ctx, r.x, r.y, r.w, r.h, 4, '#b08968', INK, 2.2);
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(r.x + r.w / 2, r.y + r.h / 2, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (s.id === 'kuechenzeile') {
      drawInkRect(ctx, 108, 396, 124, 40, 4, '#f1f5f9', INK, 2.4);
      drawInkRect(ctx, 114, 404, 44, 24, 3, '#1e293b', INK, 1.8); // stove
      for (const [bx, by] of [
        [126, 411],
        [146, 411],
        [126, 421],
        [146, 421],
      ]) {
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(bx, by, 3.8, 0, Math.PI * 2);
        ctx.stroke();
      }
      drawInkRect(ctx, 170, 404, 52, 24, 3, '#cbd5e1', INK, 1.6);
    } else if (s.id === 'pflanzen_truhe') {
      drawInkRect(ctx, 246, 368, 70, 70, 6, '#8d5b4c', INK, 2.2);
      for (const [px, py, pr, col] of [
        [264, 386, 13, '#15803d'],
        [292, 388, 12, '#16a34a'],
        [274, 416, 14, '#22c55e'],
        [298, 418, 11, '#15803d'],
        [260, 406, 10, '#4ade80'],
      ]) {
        ctx.fillStyle = col;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (s.id === 'ecksofa') {
      // L-shaped sectional sofa
      ctx.fillStyle = 'rgba(9,13,22,0.24)';
      ctx.fillRect(496, 400, 140, 40);
      ctx.fillRect(598, 348, 38, 92);
      drawInkRect(ctx, 492, 396, 140, 40, 8, '#831843', INK, 2.5);
      drawInkRect(ctx, 594, 344, 38, 92, 8, '#831843', INK, 2.5);
      drawInkRect(ctx, 498, 400, 128, 28, 6, '#f43f5e', INK, 2);
      drawInkRect(ctx, 598, 350, 26, 78, 6, '#f43f5e', INK, 2);
      // Throw pillows
      drawInkRect(ctx, 504, 402, 16, 16, 4, '#fbbf24', INK, 1.5);
      drawInkRect(ctx, 602, 356, 16, 16, 4, '#fbbf24', INK, 1.5);
    } else if (s.id === 'balkon_kasten') {
      drawInkRect(ctx, 30, 266, 58, 24, 5, '#c2410c', INK, 2.2);
      for (const lx of [42, 59, 76]) {
        ctx.fillStyle = '#16a34a';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(lx, 278, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(48, 276, 3.5, 0, Math.PI * 2);
      ctx.arc(69, 279, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Capacity dots
    const dotGap = 9;
    const totalDotW = (s.capacity - 1) * dotGap;
    const dotY = s.hideLabel ? s.y - 24 : (s.labelY || s.y + s.h * 0.5 + 10) - 9;
    const lx = s.labelX || s.x;
    for (let i = 0; i < s.capacity; i++) {
      const dx = lx - totalDotW / 2 + i * dotGap;
      ctx.fillStyle = i < s.stored.length ? '#10b981' : '#f8fafc';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(dx, dotY, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    if (!s.hideLabel) {
      ctx.font = '800 8.5px "Space Grotesk", system-ui, sans-serif';
      ctx.textAlign = 'center';
      const txt = `${s.emoji} ${s.label}`;
      const tw = ctx.measureText(txt).width + 7;
      const ly = s.labelY || s.y + s.h * 0.5 + 12;
      drawInkRect(ctx, lx - tw / 2, ly - 4, tw, 12.5, 4, 'rgba(248,245,236,0.9)', INK, 1.4);
      ctx.fillStyle = INK;
      ctx.fillText(txt, lx, ly + 5.2);
    }
  }

  function drawRollingDesks() {
    for (const d of rollingDesks) {
      const rx = d.x - d.w / 2;
      const ry = d.y - d.h / 2;

      ctx.save();
      // Subtle highlight glow when actively being shoved
      if (d.pushFlash > 0) {
        ctx.fillStyle = `rgba(251, 191, 36, ${d.pushFlash * 1.4})`;
        roundRectPath(ctx, rx - 5, ry - 5, d.w + 10, d.h + 10, 8);
        ctx.fill();
      }

      // Drop shadow
      ctx.fillStyle = 'rgba(9, 13, 22, 0.30)';
      ctx.fillRect(rx + 3, ry + 4, d.w, d.h);

      // 4 visible dark caster wheels protruding at corners
      for (const [wx, wy] of [
        [rx + 4, ry + 2],
        [rx + d.w - 4, ry + 2],
        [rx + 4, ry + d.h - 2],
        [rx + d.w - 4, ry + d.h - 2],
      ]) {
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(wx, wy, 4.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath();
        ctx.arc(
          wx + Math.cos(d.wheelPhase) * 1.5,
          wy + Math.sin(d.wheelPhase) * 1.5,
          1.4,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }

      // Warm oak desk top
      drawInkRect(ctx, rx, ry, d.w, d.h, 5, '#d4a373', INK, 2.5);
      // Inner wood bevel
      ctx.strokeStyle = '#a47148';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(rx + 3, ry + 3, d.w - 6, d.h - 6);

      // Small laptop
      drawInkRect(ctx, rx + 7, ry + 8, 22, 16, 2, '#334155', INK, 1.5);
      drawInkRect(ctx, rx + 9, ry + 10, 18, 9, 1, '#38bdf8', INK, 1);

      // Notepad + yellow sticky note
      drawInkRect(ctx, rx + 34, ry + 7, 15, 19, 1.5, '#f8fafc', INK, 1.2);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(rx + 36, ry + 10, 8, 6);

      // Small coffee mug
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(rx + 46, ry + 27, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Crisp small label
      ctx.font = '900 7.5px "Space Grotesk", system-ui, sans-serif';
      ctx.textAlign = 'center';
      const lbl = 'ROLL-TISCH';
      const tw = ctx.measureText(lbl).width + 6;
      drawInkRect(ctx, d.x - tw / 2, ry + d.h + 2, tw, 11, 4, '#fef08a', INK, 1.4);
      ctx.fillStyle = INK;
      ctx.fillText(lbl, d.x, ry + d.h + 10.2);

      ctx.restore();
    }
  }

  function drawEvidenceItems() {
    for (const it of items) {
      if (it.hidden || it.carried) continue;
      const bob = Math.sin(elapsed * 4.2 + it.x * 0.05) * 2.5;
      ctx.fillStyle = 'rgba(254, 240, 138, 0.38)';
      ctx.beginPath();
      ctx.arc(it.x, it.y, 16 + Math.sin(elapsed * 5) * 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fffbeb';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(it.x, it.y + bob, 12.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = '14.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(it.emoji, it.x, it.y + bob + 1);
      ctx.textBaseline = 'alphabetic';
    }
  }

  function drawOfficerCones() {
    for (const o of officers) {
      const rays = 32;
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

      ctx.fillStyle = 'rgba(9,13,22,0.34)';
      ctx.beginPath();
      ctx.ellipse(2, 7, 14, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(o.angle);
      if (o.isObermeier) {
        drawInkRect(ctx, -9.5, -13, 19, 26, 8, '#d6b282', INK, 2.4);
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(4, -7.5, 2.8, 0, Math.PI * 2);
        ctx.fill();
        drawInkRect(ctx, 8, 5.5, 11, 5.5, 2, '#1e293b', INK, 1.8);
        ctx.fillStyle = '#fde68a';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, 8.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.ellipse(-1, 0, 10.5, 8.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#92400e';
        ctx.fillRect(-5, -4.5, 6.5, 9);
      } else {
        drawInkRect(ctx, -9.5, -13, 19, 26, 6, '#1e293b', INK, 2.4);
        drawInkRect(ctx, -5.5, -8.5, 11, 17, 3, '#334155', INK, 1.5);
        drawInkRect(ctx, 8, 6.5, 11, 5, 2, '#0f172a', INK, 1.8);
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, 8.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(3.5, -5.5, 4.2, 11);
      }
      ctx.restore();

      ctx.font = '900 8.5px "Space Grotesk", system-ui, sans-serif';
      ctx.textAlign = 'center';
      const lbl = o.isObermeier ? 'OBERMEIER' : o.name;
      const tw = ctx.measureText(lbl).width + 7;
      drawInkRect(
        ctx,
        o.x - tw / 2,
        o.y - 28,
        tw,
        12.5,
        4,
        o.isObermeier ? '#fef08a' : '#bae6fd',
        INK,
        1.5
      );
      ctx.fillStyle = INK;
      ctx.fillText(lbl, o.x, o.y - 19);
    }
  }

  function drawPlayer() {
    const isMausi = playerId === 'mausi';
    const jacket = isMausi ? '#ec4899' : '#2563eb';
    const accent = isMausi ? '#fef08a' : '#f59e0b';
    const bob = player.moving ? Math.sin(player.walkPhase) * 2 : 0;

    if (player.target) {
      ctx.strokeStyle = 'rgba(254,240,138,0.8)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(player.target.x, player.target.y, 8 + Math.sin(elapsed * 8) * 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.save();
    ctx.translate(player.x, player.y + bob);

    ctx.fillStyle = 'rgba(9,13,22,0.34)';
    ctx.beginPath();
    ctx.ellipse(2, 8 - bob, 13, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.rotate(player.angle);
    drawInkRect(ctx, -8.5, -12, 17, 24, 7, jacket, INK, 2.4);
    ctx.fillStyle = accent;
    ctx.fillRect(-3, -10, 4.5, 20);
    ctx.fillStyle = '#fde68a';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(2, 0, 8.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isMausi ? '#451a03' : '#1e293b';
    ctx.beginPath();
    ctx.arc(-1, 0, 8.2, Math.PI * 0.45, Math.PI * 1.55);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    if (carrying) {
      const floatY = -26 + Math.sin(elapsed * 7) * 2.5;
      ctx.fillStyle = '#fffbeb';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, floatY, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = '13.5px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(carrying.emoji, 0, floatY + 1);
      ctx.textBaseline = 'alphabetic';
    }

    ctx.restore();
  }

  function drawInteractPrompt() {
    if (finished) return;
    const hit = findNearestInteractable();
    if (!hit) return;

    let label = '';
    const tx = hit.target.x;
    const ty = hit.target.y - 34;
    if (hit.kind === 'coffee') label = '[E] Kaffee brühen';
    else if (hit.kind === 'item') label = `[E] ${hit.target.label}`;
    else if (hit.kind === 'spot') {
      label = hit.target.stored.length >= hit.target.capacity ? 'Voll' : '[E] Verstecken';
    }

    ctx.font = '900 10px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    const tw = ctx.measureText(label).width + 12;
    const px = clamp(tx - tw / 2, 10, CW - tw - 10);
    const py = clamp(ty, 10, CH - 24);
    drawInkRect(ctx, px, py, tw, 17, 8, '#fef08a', INK, 2);
    ctx.fillStyle = INK;
    ctx.fillText(label, px + tw / 2, py + 12);
  }

  function drawEffects() {
    for (const rp of ripples) {
      ctx.save();
      ctx.globalAlpha = clamp(rp.alpha, 0, 1);
      ctx.strokeStyle = rp.color;
      ctx.lineWidth = 2.8;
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
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
      ctx.restore();
    }

    for (const n of notices) {
      ctx.save();
      ctx.globalAlpha = clamp(n.ttl / Math.min(0.45, n.maxTtl), 0, 1);
      ctx.font = '900 10.5px "Space Grotesk", system-ui, sans-serif';
      ctx.textAlign = 'center';
      const tw = ctx.measureText(n.text).width + 12;
      const px = clamp(n.x - tw / 2, 12, CW - tw - 12);
      const py = clamp(n.y, 12, CH - 24);
      drawInkRect(ctx, px, py, tw, 18, 8, n.color, INK, 2);
      ctx.fillStyle = INK;
      ctx.fillText(n.text, px + tw / 2, py + 12.5);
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

    drawApartmentFloors();
    if (phase === 'search') drawOfficerCones();
    drawWallsAndOpenings();
    drawFixedFurniture();
    drawCoffeeStation();
    for (const s of spots) drawHidingSpot(s);
    drawRollingDesks();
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
