// Project Love Fighter v3.8.0 — Spline Pedestrian, Oktoberfest Multi-Visitor Stroll & Rival Patrol Controller
// Phase 6.3: Dedicated 10-node Oktoberfest Festplatz & Sidewalk Waypoint Graph, 4+ active festival visitors,
// 45% scenic Idle & Look-Around Pauses (1.8–3.6 s), static Festplatz obstacle avoidance,
// peer-to-peer & player separation steering (0.55u), and city pedestrian idle pauses.

const RIVAL_QUIPS = [
  'SCHAU MAL!',
  'RESPEKT?',
  'PARKVERBOT!',
  'HIER LANG!',
  'CHECK DIE ZONE!',
  'ALLES KLAR?',
];

const PED_PANIC_QUIPS = ['WHOA!', 'PASS AUF!', 'EY!', 'HILFE!'];

// ---------------------------------------------------------------------------
// Phase 6.3 — Oktoberfest Festplatz & Sidewalk Waypoint Graph (10 walkable nodes)
// Covers `blueprint.oktoberfestPlaza` (x in [1.8, 4.44], y in [8.8, 11.5])
// ---------------------------------------------------------------------------
export const OKTOBERFEST_STROLL_NODES = [
  { id: 0, key: 'north_sidewalk', x: 4.06, y: 8.85, scenic: false, lookAt: { x: 3.62, y: 10.15 } },
  { id: 1, key: 'archway_outer', x: 3.85, y: 10.15, scenic: true, lookAt: { x: 2.55, y: 10.15 } },
  { id: 2, key: 'archway_inner', x: 3.32, y: 10.15, scenic: true, lookAt: { x: 2.35, y: 9.95 } },
  { id: 3, key: 'central_promenade', x: 2.95, y: 10.15, scenic: true, lookAt: { x: 2.15, y: 10.15 } },
  { id: 4, key: 'north_biergarten', x: 3.18, y: 9.52, scenic: true, lookAt: { x: 3.05, y: 9.30 } },
  { id: 5, key: 'festzelt_north_overlook', x: 2.72, y: 9.48, scenic: true, lookAt: { x: 2.15, y: 9.75 } },
  { id: 6, key: 'south_biergarten', x: 3.18, y: 10.78, scenic: true, lookAt: { x: 3.05, y: 10.98 } },
  { id: 7, key: 'zirkuszelt_south_plaza', x: 2.72, y: 10.80, scenic: true, lookAt: { x: 2.15, y: 10.55 } },
  { id: 8, key: 'south_festplatz_exit', x: 3.98, y: 10.95, scenic: false, lookAt: { x: 3.32, y: 10.50 } },
  { id: 9, key: 'south_sidewalk', x: 4.06, y: 11.45, scenic: false, lookAt: { x: 3.85, y: 10.15 } },
];

export const OKTOBERFEST_STROLL_EDGES = [
  [0, 1], // North sidewalk <-> Archway outer threshold
  [0, 4], // North sidewalk <-> North Biergarten open corner (north of bollards)
  [1, 2], // Archway outer <-> Archway inner (straight through wide central bollard & Torbogen opening!)
  [1, 8], // Archway outer <-> South Festplatz exit (along outer curb ramp)
  [1, 9], // Archway outer <-> South sidewalk
  [2, 3], // Archway inner <-> Central Festplatz promenade
  [2, 4], // Archway inner <-> North Biergarten
  [2, 6], // Archway inner <-> South Biergarten
  [3, 4], // Central promenade <-> North Biergarten
  [3, 5], // Central promenade <-> Festzelt & Ferris Wheel north overlook
  [3, 6], // Central promenade <-> South Biergarten
  [3, 7], // Central promenade <-> Zirkuszelt south plaza
  [4, 5], // North Biergarten <-> Festzelt & Ferris Wheel north overlook
  [6, 7], // South Biergarten <-> Zirkuszelt south plaza
  [6, 8], // South Biergarten <-> South Festplatz exit (south of bollards)
  [8, 9], // South Festplatz exit <-> South sidewalk
];

const OKTOBERFEST_ADJ = OKTOBERFEST_STROLL_NODES.map(() => []);
for (const [a, b] of OKTOBERFEST_STROLL_EDGES) {
  if (!OKTOBERFEST_ADJ[a].includes(b)) OKTOBERFEST_ADJ[a].push(b);
  if (!OKTOBERFEST_ADJ[b].includes(a)) OKTOBERFEST_ADJ[b].push(a);
}

const AMBIENT_OKTOBERFEST_VISITORS = [
  {
    id: 'wiesn_gast_1',
    name: 'Wiesn-Besucherin Resi',
    shortName: 'Resi',
    archetypeKey: 'npc_citizen_f',
    preferDistrict: 'oktoberfest',
    style: 'tracht',
    subStyle: 'tracht',
    shirtColor: '#0284c7',
    hairColor: '#b45309',
    skin: '#f5cba7',
    startNode: 4,
    targetNode: 2,
  },
  {
    id: 'wiesn_gast_2',
    name: 'Wiesn-Stammgast Sepp',
    shortName: 'Sepp',
    archetypeKey: 'npc_citizen',
    preferDistrict: 'oktoberfest',
    style: 'tracht',
    subStyle: 'tracht',
    shirtColor: '#15803d',
    hairColor: '#451a03',
    skin: '#eab676',
    startNode: 6,
    targetNode: 3,
  },
  {
    id: 'wiesn_gast_3',
    name: 'Festplatz-Flaneur Lukas',
    shortName: 'Lukas',
    archetypeKey: 'npc_bloods',
    preferDistrict: 'oktoberfest',
    style: 'hipster',
    subStyle: 'hipster',
    shirtColor: '#dc2626',
    hairColor: '#1e293b',
    skin: '#f1c27d',
    startNode: 1,
    targetNode: 2,
  },
  {
    id: 'wiesn_gast_4',
    name: 'Biergarten-Gast Franzi',
    shortName: 'Franzi',
    archetypeKey: 'npc_citizen_f',
    preferDistrict: 'oktoberfest',
    style: 'coffee',
    subStyle: 'coffee',
    shirtColor: '#ec4899',
    hairColor: '#78350f',
    skin: '#f5cba7',
    startNode: 5,
    targetNode: 3,
  },
];

function ptXY(p) {
  if (!p) return null;
  if (Array.isArray(p)) {
    const x = Number(p[0]);
    const y = Number(p[1]);
    return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
  }
  const x = Number(p.x ?? p.wx ?? p.u ?? 0);
  const y = Number(p.y ?? p.wy ?? p.z ?? p.v ?? 0);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

function normalizePoints(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (let i = 0; i < raw.length; i++) {
    const pt = ptXY(raw[i]);
    if (pt) out.push(pt);
  }
  return out;
}

function buildArc(pts, closed = false) {
  const cum = [0];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    cum.push(total);
  }
  if (closed && pts.length > 2) {
    total += Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y);
    cum.push(total);
  }
  return { cum, total };
}

function samplePath(path, dist) {
  const pts = path.pts;
  const n = pts.length;
  if (n === 0) return { x: 12, y: 7, heading: 0 };
  if (n === 1) return { x: pts[0].x, y: pts[0].y, heading: 0 };
  const total = Math.max(1e-5, path.length);
  const clamped = path.closed
    ? ((dist % total) + total) % total
    : Math.max(0, Math.min(total, dist));
  const segCount = path.closed ? n : n - 1;
  for (let i = 0; i < segCount; i++) {
    const d0 = path.cum[i];
    const d1 = path.cum[i + 1];
    if (clamped <= d1 || i === segCount - 1) {
      const span = Math.max(1e-6, d1 - d0);
      const t = Math.max(0, Math.min(1, (clamped - d0) / span));
      const a = pts[i];
      const b = pts[(i + 1) % n];
      return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        heading: Math.atan2(b.y - a.y, b.x - a.x),
      };
    }
  }
  return { x: pts[0].x, y: pts[0].y, heading: 0 };
}

function wrapAngle(a) {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

function lerpAngle(current, target, alpha) {
  const diff = wrapAngle(target - current);
  return current + diff * Math.max(0, Math.min(1, alpha));
}

function offsetPoints(pts, off) {
  const n = pts.length;
  if (n < 2 || Math.abs(off) < 1e-4) return pts.slice();
  const out = [];
  for (let i = 0; i < n; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(n - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    out.push({
      x: pts[i].x + (-dy / len) * off,
      y: pts[i].y + (dx / len) * off,
    });
  }
  return out;
}

function collectWalkPaths(blueprint, roadGraph) {
  const paths = [];

  const pushPath = (rawPts, kind = 'sidewalk', closed = false, id = null) => {
    const pts = normalizePoints(rawPts);
    if (pts.length < 2) return;
    const arc = buildArc(pts, closed);
    if (arc.total < 0.8) return;
    paths.push({
      id: id || `ped_${paths.length}`,
      kind,
      closed: Boolean(closed),
      pts,
      cum: arc.cum,
      length: arc.total,
    });
  };

  if (roadGraph && Array.isArray(roadGraph.pedestrianPaths) && roadGraph.pedestrianPaths.length > 0) {
    for (const p of roadGraph.pedestrianPaths) {
      if (Array.isArray(p)) {
        pushPath(p, 'sidewalk', false);
      } else if (p && typeof p === 'object') {
        pushPath(
          p.samples || p.points || p.controlPoints || [],
          String(p.kind || p.side || 'sidewalk'),
          Boolean(p.closed),
          p.id || null,
        );
      }
    }
  }

  if (blueprint && Array.isArray(blueprint.parkPaths)) {
    for (const pp of blueprint.parkPaths) {
      pushPath(
        pp.samples || pp.points || pp.controlPoints || [],
        'park',
        Boolean(pp.closed),
        pp.id || null,
      );
    }
  }

  if (paths.length < 4 && blueprint && Array.isArray(blueprint.roadSplines)) {
    for (const s of blueprint.roadSplines) {
      const style = String(s.style || 'city').toLowerCase();
      if (style === 'highway' || style === 'autobahn') continue;
      const basePts = normalizePoints(s._table?.points || s.samples || s.points || s.controlPoints || []);
      if (basePts.length < 2) continue;
      const hw = Number(s.halfWidth) || (style === 'country' ? 0.25 : 0.36);
      const sw = s.sidewalkWidth !== undefined ? Number(s.sidewalkWidth) : 0.16;
      const off = hw + Math.max(0.08, sw * 0.55);
      for (const side of [-1, 1]) {
        const op = offsetPoints(basePts, side * off);
        pushPath(op, style === 'country' ? 'trail' : 'sidewalk', Boolean(s.closed), `${s.id || 'road'}_sw_${side}`);
      }
    }
  }

  return paths;
}

function findNearestPathAndDist(paths, wx, wy) {
  let bestIdx = 0;
  let bestS = 0;
  let bestD = Infinity;
  for (let pi = 0; pi < paths.length; pi++) {
    const p = paths[pi];
    for (let k = 0; k < p.pts.length; k++) {
      const d = Math.hypot(p.pts[k].x - wx, p.pts[k].y - wy);
      if (d < bestD) {
        bestD = d;
        bestIdx = pi;
        bestS = p.cum[k] ?? 0;
      }
    }
  }
  return { pathIdx: bestIdx, dist: bestS, gap: bestD };
}

/**
 * Builds static circular & line-segment Festplatz prop obstacles:
 * - Archway left & right columns (`x = 3.62, y = 10.15 ± 0.27`)
 * - North & South decorative bollard chain segments (`x = curbX - 0.15, y = 10.15 ± 0.32..0.75`)
 * - 4 Biergarten wooden table + parasol clusters
 * - `oktoberfest` Festzelt building footprint circles
 */
function buildOktoberfestObstacles(blueprint) {
  const plaza = blueprint?.oktoberfestPlaza || {};
  const oktBuilding = (blueprint?.specialBuildings || []).find((b) => b && b.id === 'oktoberfest');

  const minX = Number.isFinite(Number(plaza.minX)) ? Number(plaza.minX) : 2.75;
  const minY = Number.isFinite(Number(plaza.minY)) ? Number(plaza.minY) : 9.25;
  const maxY = Number.isFinite(Number(plaza.maxY)) ? Number(plaza.maxY) : 11.05;
  const archX = Number.isFinite(Number(plaza.archX)) ? Number(plaza.archX) : 3.62;
  const archY = Number.isFinite(Number(plaza.archY)) ? Number(plaza.archY) : 10.15;
  const curbX = Number.isFinite(Number(plaza.curbX)) ? Number(plaza.curbX) : 3.89;
  const bollardX = curbX - 0.15;

  const westSpan = Math.max(0.55, archX - minX - 0.35);
  const rowX1 = minX + Math.min(0.38, westSpan * 0.36);
  const rowX2 = Math.min(archX - 0.22, rowX1 + 0.34);
  const northTableY = minY + 0.28;
  const southTableY = maxY - 0.28;

  const circles = [
    // Archway left/north & right/south columns (leaves wide 5.4 m central portal open at y = 10.15!)
    { id: 'arch_col_n', x: archX, y: archY - 0.27, r: 0.105 },
    { id: 'arch_col_s', x: archX, y: archY + 0.27, r: 0.105 },

    // 4 Biergarten table & parasol clusters
    { id: 'bier_table_nw', x: rowX1, y: northTableY, r: 0.085 },
    { id: 'bier_table_ne', x: rowX2, y: northTableY, r: 0.085 },
    { id: 'bier_table_sw', x: rowX1, y: southTableY, r: 0.085 },
    { id: 'bier_table_se', x: rowX2, y: southTableY, r: 0.085 },
  ];

  // Oktoberfest Festzelt tent footprint circular hull (keeps walkers east of tent wall x >= 2.66)
  const tentCx = Number(oktBuilding?.cx ?? 2.15);
  const tentCy = Number(oktBuilding?.cy ?? 10.15);
  for (const dy of [-0.44, 0, 0.44]) {
    circles.push({
      id: `tent_hull_${dy}`,
      x: tentCx,
      y: tentCy + dy,
      r: 0.46,
    });
  }

  // Bollard chain line segments flanking the wide central entrance opening (y = archY ± 0.32..0.75)
  const segments = [
    { id: 'bollards_north', x1: bollardX, y1: archY - 0.75, x2: bollardX, y2: archY - 0.33, r: 0.075 },
    { id: 'bollards_south', x1: bollardX, y1: archY + 0.33, x2: bollardX, y2: archY + 0.75, r: 0.075 },
  ];

  return { circles, segments };
}

function findNearestOktoberfestNode(wx, wy) {
  let bestId = 2;
  let bestD = Infinity;
  for (let i = 0; i < OKTOBERFEST_STROLL_NODES.length; i++) {
    const nd = OKTOBERFEST_STROLL_NODES[i];
    const d = Math.hypot(nd.x - wx, nd.y - wy);
    if (d < bestD) {
      bestD = d;
      bestId = i;
    }
  }
  return bestId;
}

function isOktoberfestCandidate(ped) {
  if (!ped) return false;
  if (ped.isOktoberfestVisitor) return true;
  if (String(ped.preferDistrict || '').toLowerCase() === 'oktoberfest') return true;
  const wx = Number(ped.wx);
  const wy = Number(ped.wy);
  if (Number.isFinite(wx) && Number.isFinite(wy) && wx < 5.0 && wy >= 8.6 && wy <= 11.7) {
    return true;
  }
  return false;
}

export function createSplinePedestrianController(blueprint, roadGraph) {
  const walkPaths = collectWalkPaths(blueprint, roadGraph);
  const oktObstacles = buildOktoberfestObstacles(blueprint);
  const pedMeta = new Map();
  const oktMeta = new Map();
  const localRivalState = new Map();
  const seededArrays = new WeakSet();

  const mapW = Number(blueprint?.width) || 38;
  const mapH = Number(blueprint?.height) || 24;

  function pickNextOktoberfestNode(currentNode, prevNode, visitCounts) {
    const neighbors = OKTOBERFEST_ADJ[currentNode] || [2];
    const candidates =
      neighbors.length > 1 ? neighbors.filter((nid) => nid !== prevNode) : neighbors;

    // Weight inversely by visit count so every visitor explores all corners of the Festplatz
    let totalW = 0;
    const weights = candidates.map((nid) => {
      const visits = visitCounts.get(nid) || 0;
      const w = 1.0 / (1 + visits * 0.85) + Math.random() * 0.35;
      totalW += w;
      return w;
    });

    let r = Math.random() * totalW;
    for (let i = 0; i < candidates.length; i++) {
      r -= weights[i];
      if (r <= 0) return candidates[i];
    }
    return candidates[0];
  }

  function ensureOktoberfestVisitorsSeeded(pedestrians) {
    if (seededArrays.has(pedestrians)) return;
    seededArrays.add(pedestrians);

    let existingOktCount = 0;
    const existingIds = new Set();

    for (let i = 0; i < pedestrians.length; i++) {
      const ped = pedestrians[i];
      if (!ped) continue;
      if (ped.id) existingIds.add(ped.id);
      if (isOktoberfestCandidate(ped)) {
        ped.isOktoberfestVisitor = true;
        if (!ped.archetypeKey && String(ped.preferDistrict || '').toLowerCase() === 'oktoberfest') {
          ped.archetypeKey = 'npc_bloods'; // Iconic red-hoodie/jacket regular at Oktoberfest!
        }
        // If spawned far outside the forecourt box by legacy grid bounds, snap cleanly onto Festplatz promenade
        const wx = Number(ped.wx);
        const wy = Number(ped.wy);
        if (!Number.isFinite(wx) || !Number.isFinite(wy) || wx > 4.45 || wx < 2.55 || wy < 8.7 || wy > 11.6) {
          const startNd = OKTOBERFEST_STROLL_NODES[3];
          ped.wx = startNd.x;
          ped.wy = startNd.y;
        }
        existingOktCount++;
      }
    }

    // Ensure at least 4 active Oktoberfest festival visitors on the Festplatz
    let tplIdx = 0;
    while (existingOktCount < 4 && tplIdx < AMBIENT_OKTOBERFEST_VISITORS.length) {
      const tpl = AMBIENT_OKTOBERFEST_VISITORS[tplIdx++];
      let id = tpl.id;
      let suffix = 1;
      while (existingIds.has(id)) {
        id = `${tpl.id}_${++suffix}`;
      }
      existingIds.add(id);

      const startNd = OKTOBERFEST_STROLL_NODES[tpl.startNode];
      const targetNd = OKTOBERFEST_STROLL_NODES[tpl.targetNode];
      const heading = Math.atan2(targetNd.y - startNd.y, targetNd.x - startNd.x);

      pedestrians.push({
        id,
        name: tpl.name,
        shortName: tpl.shortName,
        archetypeKey: tpl.archetypeKey,
        preferDistrict: 'oktoberfest',
        isOktoberfestVisitor: true,
        isRealCharacter: true,
        isGangRecruit: false,
        style: tpl.style,
        subStyle: tpl.subStyle,
        wx: startNd.x,
        wy: startNd.y,
        heading,
        speed: 0.4,
        isPaused: false,
        isMoving: true,
        walkPhase: tplIdx * 1.1,
        shirtColor: tpl.shirtColor,
        hairColor: tpl.hairColor,
        skin: tpl.skin,
        panicTimer: 0,
        bubbleText: null,
        bubbleTimer: 0,
      });

      existingOktCount++;
    }
  }

  function ensureOktoberfestMeta(ped, idx) {
    const key = ped.id ?? `okt_${idx}`;
    let m = oktMeta.get(key);
    if (m) return m;

    const wx = Number.isFinite(Number(ped.wx)) ? Number(ped.wx) : OKTOBERFEST_STROLL_NODES[2].x;
    const wy = Number.isFinite(Number(ped.wy)) ? Number(ped.wy) : OKTOBERFEST_STROLL_NODES[2].y;
    const curNode = findNearestOktoberfestNode(wx, wy);
    const visitCounts = new Map([[curNode, 1]]);
    const targetNode = pickNextOktoberfestNode(curNode, -1, visitCounts);

    const g = (((idx + 1) * 0.61803398875) % 1 + 1) % 1;
    m = {
      curNode,
      prevNode: -1,
      targetNode,
      baseSpeed: 0.28 + g * 0.16,
      pauseTimer: 0,
      scenicSkips: g > 0.5 ? 1 : 0,
      baseHeading: Number(ped.heading) || 0,
      lookPhase: g * Math.PI * 2,
      lookFreq: 1.55 + g * 0.9,
      visitCounts,
      visitedNodes: new Set([curNode]),
    };
    oktMeta.set(key, m);
    return m;
  }

  function computeOktoberfestAvoidance(wx, wy, desiredVx, desiredVy, selfIdx, pedestrians, px, py, hasPlayer) {
    let steerX = 0;
    let steerY = 0;
    const pedPad = 0.055;

    // 1) Static circular Festplatz obstacles (archway columns, Biergarten tables, tent footprint)
    for (let i = 0; i < oktObstacles.circles.length; i++) {
      const c = oktObstacles.circles[i];
      const dx = wx - c.x;
      const dy = wy - c.y;
      const d = Math.hypot(dx, dy);
      const safeR = c.r + pedPad + 0.07;
      if (d < safeR && d > 1e-5) {
        const nx = dx / d;
        const ny = dy / d;
        const weight = ((safeR - d) / safeR) * 0.85;
        // Tangential slide component in direction of motion so visitors glide smoothly around props
        const t1x = -ny;
        const t1y = nx;
        const sign = t1x * desiredVx + t1y * desiredVy >= 0 ? 1 : -1;
        steerX += (nx * 0.65 + t1x * sign * 0.75) * weight;
        steerY += (ny * 0.65 + t1y * sign * 0.75) * weight;
      }
    }

    // 2) Static bollard chain line segments
    for (let i = 0; i < oktObstacles.segments.length; i++) {
      const s = oktObstacles.segments[i];
      const sx = s.x2 - s.x1;
      const sy = s.y2 - s.y1;
      const lenSq = sx * sx + sy * sy || 1e-6;
      const t = Math.max(0, Math.min(1, ((wx - s.x1) * sx + (wy - s.y1) * sy) / lenSq));
      const cx = s.x1 + sx * t;
      const cy = s.y1 + sy * t;
      const dx = wx - cx;
      const dy = wy - cy;
      const d = Math.hypot(dx, dy);
      const safeR = s.r + pedPad + 0.07;
      if (d < safeR && d > 1e-5) {
        const nx = dx / d;
        const ny = dy / d;
        const weight = ((safeR - d) / safeR) * 0.95;
        const t1x = -ny;
        const t1y = nx;
        const sign = t1x * desiredVx + t1y * desiredVy >= 0 ? 1 : -1;
        steerX += (nx * 0.7 + t1x * sign * 0.7) * weight;
        steerY += (ny * 0.7 + t1y * sign * 0.7) * weight;
      }
    }

    // 3) Peer-to-peer pedestrian separation steering (repulsion within 0.55u)
    for (let j = 0; j < pedestrians.length; j++) {
      if (j === selfIdx) continue;
      const other = pedestrians[j];
      if (!other) continue;
      const ox = Number(other.wx);
      const oy = Number(other.wy);
      if (!Number.isFinite(ox) || !Number.isFinite(oy)) continue;
      const dx = wx - ox;
      const dy = wy - oy;
      const d = Math.hypot(dx, dy);
      if (d < 0.55 && d > 1e-4) {
        const nx = dx / d;
        const ny = dy / d;
        const strength = ((0.55 - d) / 0.55) * 0.78;
        // Polite right-hand pass-by bias (-ny, nx)
        steerX += (nx * 0.82 - ny * 0.44) * strength;
        steerY += (ny * 0.82 + nx * 0.44) * strength;
      }
    }

    // 4) Player separation steering (repulsion within 0.55u so visitors never walk through Tobi/Anni!)
    if (hasPlayer) {
      const dx = wx - px;
      const dy = wy - py;
      const d = Math.hypot(dx, dy);
      if (d < 0.55 && d > 1e-4) {
        const nx = dx / d;
        const ny = dy / d;
        const strength = ((0.55 - d) / 0.55) * 0.92;
        steerX += (nx * 0.85 - ny * 0.4) * strength;
        steerY += (ny * 0.85 + nx * 0.4) * strength;
      }
    }

    return { steerX, steerY };
  }

  function resolveHardObstaclePushout(x, y, selfIdx = -1, pedestrians = null, px = NaN, py = NaN, hasPlayer = false) {
    let rx = x;
    let ry = y;
    const pad = 0.04;

    if (Array.isArray(pedestrians)) {
      for (let j = 0; j < pedestrians.length; j++) {
        if (j === selfIdx) continue;
        const other = pedestrians[j];
        if (!other) continue;
        const ox = Number(other.wx);
        const oy = Number(other.wy);
        if (!Number.isFinite(ox) || !Number.isFinite(oy)) continue;
        const dx = rx - ox;
        const dy = ry - oy;
        const d = Math.hypot(dx, dy);
        if (d < 0.34 && d > 1e-5) {
          rx = ox + (dx / d) * 0.34;
          ry = oy + (dy / d) * 0.34;
        }
      }
    }
    if (hasPlayer) {
      const dx = rx - px;
      const dy = ry - py;
      const d = Math.hypot(dx, dy);
      if (d < 0.36 && d > 1e-5) {
        rx = px + (dx / d) * 0.36;
        ry = py + (dy / d) * 0.36;
      }
    }

    for (let i = 0; i < oktObstacles.circles.length; i++) {
      const c = oktObstacles.circles[i];
      const dx = rx - c.x;
      const dy = ry - c.y;
      const d = Math.hypot(dx, dy);
      const minR = c.r + pad;
      if (d < minR) {
        if (d > 1e-5) {
          rx = c.x + (dx / d) * minR;
          ry = c.y + (dy / d) * minR;
        } else {
          rx = c.x + minR;
        }
      }
    }

    for (let i = 0; i < oktObstacles.segments.length; i++) {
      const s = oktObstacles.segments[i];
      const sx = s.x2 - s.x1;
      const sy = s.y2 - s.y1;
      const lenSq = sx * sx + sy * sy || 1e-6;
      const t = Math.max(0, Math.min(1, ((rx - s.x1) * sx + (ry - s.y1) * sy) / lenSq));
      const cx = s.x1 + sx * t;
      const cy = s.y1 + sy * t;
      const dx = rx - cx;
      const dy = ry - cy;
      const d = Math.hypot(dx, dy);
      const minR = s.r + pad;
      if (d < minR) {
        if (d > 1e-5) {
          rx = cx + (dx / d) * minR;
          ry = cy + (dy / d) * minR;
        } else {
          rx = cx + minR;
        }
      }
    }

    return { x: rx, y: ry };
  }

  function stepOktoberfestVisitor(ped, idx, stepDt, pedestrians, px, py, hasPlayer) {
    ped.isOktoberfestVisitor = true;
    const m = ensureOktoberfestMeta(ped, idx);

    // 1) Active scenic Idle & Look-Around Pause (1.8 – 3.6 s)
    if (m.pauseTimer > 0) {
      m.pauseTimer = Math.max(0, m.pauseTimer - stepDt);
      m.lookPhase += stepDt * m.lookFreq;
      ped.speed = 0;
      ped.isPaused = true;
      ped.isMoving = false;
      ped.heading = wrapAngle(m.baseHeading + Math.sin(m.lookPhase) * 0.48);
      return;
    }

    const wx = Number(ped.wx ?? OKTOBERFEST_STROLL_NODES[m.curNode].x);
    const wy = Number(ped.wy ?? OKTOBERFEST_STROLL_NODES[m.curNode].y);
    let targetNd = OKTOBERFEST_STROLL_NODES[m.targetNode] || OKTOBERFEST_STROLL_NODES[2];

    let dx = targetNd.x - wx;
    let dy = targetNd.y - wy;
    let distToTarget = Math.hypot(dx, dy);

    // 2) Waypoint arrival -> pick varied next neighbor (avoiding 180° U-turn) + ~45% scenic pause
    if (distToTarget <= 0.22) {
      const reachedId = m.targetNode;
      const reachedNode = OKTOBERFEST_STROLL_NODES[reachedId];
      m.prevNode = m.curNode;
      m.curNode = reachedId;
      m.visitedNodes.add(reachedId);
      m.visitCounts.set(reachedId, (m.visitCounts.get(reachedId) || 0) + 1);
      ped.currentOktoberfestNode = reachedId;

      m.targetNode = pickNextOktoberfestNode(m.curNode, m.prevNode, m.visitCounts);
      targetNd = OKTOBERFEST_STROLL_NODES[m.targetNode];

      if (reachedNode?.scenic) {
        const shouldPause = m.scenicSkips >= 1 || Math.random() < 0.45;
        if (shouldPause) {
          m.scenicSkips = 0;
          m.pauseTimer = 1.8 + Math.random() * 1.8;
          const lookAt = reachedNode.lookAt || { x: 2.35, y: 10.15 };
          m.baseHeading = Math.atan2(lookAt.y - wy, lookAt.x - wx);
          m.lookPhase = 0;
          ped.speed = 0;
          ped.isPaused = true;
          ped.isMoving = false;
          ped.heading = m.baseHeading;
          return;
        }
        m.scenicSkips++;
      }

      dx = targetNd.x - wx;
      dy = targetNd.y - wy;
      distToTarget = Math.hypot(dx, dy);
    }

    // 3) Smooth strolling + obstacle & separation steering
    const dirX = distToTarget > 1e-5 ? dx / distToTarget : 1;
    const dirY = distToTarget > 1e-5 ? dy / distToTarget : 0;
    const moveSpeed = m.baseSpeed;

    const { steerX, steerY } = computeOktoberfestAvoidance(
      wx,
      wy,
      dirX * moveSpeed,
      dirY * moveSpeed,
      idx,
      pedestrians,
      px,
      py,
      hasPlayer
    );

    let vx = dirX * moveSpeed + steerX;
    let vy = dirY * moveSpeed + steerY;
    const vMag = Math.hypot(vx, vy);
    const maxSpd = moveSpeed * 1.22;
    const actualSpeed = vMag > 1e-4 ? Math.min(maxSpd, Math.max(moveSpeed * 0.55, vMag)) : moveSpeed;
    if (vMag > 1e-4) {
      vx = (vx / vMag) * actualSpeed;
      vy = (vy / vMag) * actualSpeed;
    } else {
      vx = dirX * moveSpeed;
      vy = dirY * moveSpeed;
    }

    const rawNx = Math.max(1.82, Math.min(4.42, wx + vx * stepDt));
    const rawNy = Math.max(8.78, Math.min(11.52, wy + vy * stepDt));
    const pushed = resolveHardObstaclePushout(rawNx, rawNy, idx, pedestrians, px, py, hasPlayer);

    ped.wx = pushed.x;
    ped.wy = pushed.y;
    const aimHeading = Math.atan2(vy, vx);
    ped.heading = lerpAngle(ped.heading ?? aimHeading, aimHeading, Math.min(1, stepDt * 7.5));
    ped.speed = actualSpeed;
    ped.isPaused = false;
    ped.isMoving = true;
    ped.walkPhase = (ped.walkPhase ?? 0) + actualSpeed * stepDt * 8.8;
    ped.currentOktoberfestNode = m.curNode;
  }

  const PED_ARCHETYPE_POOL = [
    'npc_citizen',
    'npc_citizen_f',
    'npc_oma',
    'npc_polizei',
    'npc_citizen',
    'npc_bloods',
    'npc_citizen_f',
  ];
  const PED_SHIRT_TINTS = [
    '#2563eb',
    '#059669',
    '#d97706',
    '#7c3aed',
    '#db2777',
    '#0891b2',
    '#dc2626',
    '#4f46e5',
    '#65a30d',
    '#c2410c',
  ];

  function goldenJitter(seed) {
    return (((seed + 1) * 0.61803398875) % 1 + 1) % 1;
  }

  function assignPedIdentityIfMissing(ped, idx, pathIdx, dist) {
    const usedNearbyArchetypes = new Set();
    const usedNearbyTints = new Set();
    for (const [, meta] of pedMeta.entries()) {
      if (meta.pathIdx === pathIdx && Math.abs(meta.dist - dist) < 2.2) {
        if (meta.archetypeKey) usedNearbyArchetypes.add(meta.archetypeKey);
        if (meta.shirtColor) usedNearbyTints.add(meta.shirtColor);
      }
    }

    let arch = ped.archetypeKey;
    if (!arch || arch === 'npc_trump' || usedNearbyArchetypes.has(arch)) {
      const start = Math.floor(goldenJitter(idx * 3 + 7) * PED_ARCHETYPE_POOL.length);
      for (let k = 0; k < PED_ARCHETYPE_POOL.length; k++) {
        const cand = PED_ARCHETYPE_POOL[(start + k) % PED_ARCHETYPE_POOL.length];
        if (!usedNearbyArchetypes.has(cand)) {
          arch = cand;
          break;
        }
      }
      if (!arch || arch === 'npc_trump') {
        arch = idx % 2 === 0 ? 'npc_citizen' : 'npc_citizen_f';
      }
      ped.archetypeKey = arch;
    }

    if (!ped.shirtColor || usedNearbyTints.has(ped.shirtColor)) {
      const startT = Math.floor(goldenJitter(idx * 5 + 11) * PED_SHIRT_TINTS.length);
      let chosenTint = PED_SHIRT_TINTS[startT];
      for (let k = 0; k < PED_SHIRT_TINTS.length; k++) {
        const cand = PED_SHIRT_TINTS[(startT + k) % PED_SHIRT_TINTS.length];
        if (!usedNearbyTints.has(cand)) {
          chosenTint = cand;
          break;
        }
      }
      ped.shirtColor = chosenTint;
    }
    if (ped.tintHex == null) {
      ped.tintHex = Number.parseInt(String(ped.shirtColor).replace('#', ''), 16) || 0x2563eb;
    }
  }

  function staggerDistOnPath(path, rawDist, pathIdx, idx) {
    const L = Math.max(0.4, path.length);
    const minSep = 0.9;
    let cand = path.closed ? ((rawDist % L) + L) % L : Math.max(0.08, Math.min(L - 0.08, rawDist));

    const isClear = (d) => {
      for (const [, other] of pedMeta.entries()) {
        if (other.pathIdx !== pathIdx) continue;
        let gap = Math.abs(other.dist - d);
        if (path.closed) gap = Math.min(gap, L - gap);
        if (gap < minSep) return false;
      }
      return true;
    };

    if (isClear(cand)) return cand;
    for (let step = 1; step <= 14; step++) {
      const offset = step * minSep + goldenJitter(idx + step) * 0.35;
      for (const sgn of [1, -1]) {
        const test = path.closed
          ? ((rawDist + sgn * offset) % L + L) % L
          : Math.max(0.08, Math.min(L - 0.08, rawDist + sgn * offset));
        if (isClear(test)) return test;
      }
    }
    return cand;
  }

  function ensurePedMeta(ped, idx) {
    let m = pedMeta.get(ped.id ?? idx);
    if (m && (m.pathIdx === -1 || walkPaths[m.pathIdx])) return m;
    const gSpd = goldenJitter(idx);
    const gDir = goldenJitter(idx * 7 + 3);
    const gIdle = goldenJitter(idx * 11 + 5);
    const baseSpeed = 0.26 + gSpd * 0.18; // staggered non-monotonically in 0.26..0.44

    if (walkPaths.length === 0) {
      assignPedIdentityIfMissing(ped, idx, -1, idx * 1.1);
      m = {
        pathIdx: -1,
        dist: 0,
        dir: gDir >= 0.5 ? 1 : -1,
        baseSpeed,
        archetypeKey: ped.archetypeKey,
        shirtColor: ped.shirtColor,
        idlePauseTimer: 0,
        nextIdleCountdown: 4.0 + gIdle * 7.5,
        pauseBaseHeading: Number(ped.heading) || 0,
        lookPhase: gSpd * Math.PI * 2,
      };
      pedMeta.set(ped.id ?? idx, m);
      return m;
    }
    const wx = typeof ped.wx === 'number' ? ped.wx : 12;
    const wy = typeof ped.wy === 'number' ? ped.wy : 7;
    const snap = findNearestPathAndDist(walkPaths, wx, wy);
    const pathIdx = snap.gap < 3.5 ? snap.pathIdx : idx % walkPaths.length;
    const path = walkPaths[pathIdx];
    const baseDist =
      snap.gap < 3.5
        ? snap.dist
        : (gSpd * Math.max(0.4, path.length));
    const dist = staggerDistOnPath(path, baseDist, pathIdx, idx);
    assignPedIdentityIfMissing(ped, idx, pathIdx, dist);

    const initDir = gDir >= 0.5 ? 1 : -1;
    // Always snap initial coordinates onto the sidewalk path and align heading with walking direction (zero Moonwalk!)
    const sp = samplePath(path, dist);
    ped.wx = sp.x;
    ped.wy = sp.y;
    ped.heading = initDir < 0 ? wrapAngle(sp.heading + Math.PI) : sp.heading;

    m = {
      pathIdx,
      dist,
      dir: initDir,
      baseSpeed,
      archetypeKey: ped.archetypeKey,
      shirtColor: ped.shirtColor,
      idlePauseTimer: 0,
      nextIdleCountdown: 3.8 + gIdle * 8.2,
      pauseBaseHeading: Number(ped.heading) || 0,
      lookPhase: gSpd * Math.PI * 2,
    };
    pedMeta.set(ped.id ?? idx, m);
    return m;
  }

  function stepPedestrians(dt, pedestrians, px, py, inCar = false, playerSpeed = 0) {
    if (!Array.isArray(pedestrians)) return pedestrians;
    ensureOktoberfestVisitorsSeeded(pedestrians);
    if (pedestrians.length === 0) return pedestrians;

    const stepDt = Math.min(0.05, Math.max(0.001, Number(dt) || 0.016));
    const hasPlayer = Number.isFinite(px) && Number.isFinite(py);

    for (let i = 0; i < pedestrians.length; i++) {
      const ped = pedestrians[i];
      if (!ped) continue;

      if (ped.bubbleTimer > 0) {
        ped.bubbleTimer = Math.max(0, ped.bubbleTimer - stepDt);
        if (ped.bubbleTimer <= 0) ped.bubbleText = null;
      }
      if (ped.panicTimer > 0) {
        ped.panicTimer = Math.max(0, ped.panicTimer - stepDt);
      }

      const wx = Number(ped.wx ?? 12);
      const wy = Number(ped.wy ?? 7);

      // Fast oncoming car triggers panic sidestep away from vehicle
      if (hasPlayer && inCar && playerSpeed > 2.4) {
        const dPlayer = Math.hypot(wx - px, wy - py);
        if (dPlayer < 1.55 && (ped.panicTimer ?? 0) <= 0.25) {
          ped.panicTimer = 1.6;
          ped.heading = Math.atan2(wy - py, wx - px);
          ped.bubbleText = PED_PANIC_QUIPS[Math.floor(Math.random() * PED_PANIC_QUIPS.length)];
          ped.bubbleTimer = 1.2;
        }
      }

      if ((ped.panicTimer ?? 0) > 0) {
        const panicSpeed = 0.88;
        const h = Number(ped.heading ?? 0);
        const nx = Math.max(0.6, Math.min(mapW - 0.6, wx + Math.cos(h) * panicSpeed * stepDt));
        const ny = Math.max(0.6, Math.min(mapH - 0.6, wy + Math.sin(h) * panicSpeed * stepDt));
        ped.wx = nx;
        ped.wy = ny;
        ped.speed = panicSpeed;
        ped.isPaused = false;
        ped.isMoving = true;
        ped.walkPhase = (ped.walkPhase ?? 0) + panicSpeed * stepDt * 10.5;
        continue;
      }

      // Route Oktoberfest visitors through the 10-node Festplatz & Biergarten stroll graph!
      if (isOktoberfestCandidate(ped)) {
        stepOktoberfestVisitor(ped, i, stepDt, pedestrians, px, py, hasPlayer);
        continue;
      }

      // Regular city & park pedestrian controller
      const m = ensurePedMeta(ped, i);

      // Occasional 1.5–2.5 s window-shopping / park overlook idle pauses for city pedestrians
      if (m.idlePauseTimer > 0) {
        m.idlePauseTimer = Math.max(0, m.idlePauseTimer - stepDt);
        m.lookPhase += stepDt * 1.75;
        ped.speed = 0;
        ped.isPaused = true;
        ped.isMoving = false;
        ped.heading = wrapAngle(m.pauseBaseHeading + Math.sin(m.lookPhase) * 0.34);
        continue;
      }

      m.nextIdleCountdown -= stepDt;
      if (m.nextIdleCountdown <= 0) {
        m.idlePauseTimer = 1.5 + Math.random() * 1.0;
        m.nextIdleCountdown = 7.5 + Math.random() * 7.5;
        m.pauseBaseHeading = Number(ped.heading ?? 0);
        m.lookPhase = 0;
        ped.speed = 0;
        ped.isPaused = true;
        ped.isMoving = false;
        continue;
      }

      const path = walkPaths[m.pathIdx];
      if (!path) {
        const h = Number(ped.heading ?? 0);
        const spd = m.baseSpeed;
        const nx = wx + Math.cos(h) * spd * stepDt;
        const ny = wy + Math.sin(h) * spd * stepDt;
        if (nx < 1 || nx > mapW - 1 || ny < 1 || ny > mapH - 1) {
          ped.heading = wrapAngle(h + Math.PI * 0.78);
        } else {
          ped.wx = nx;
          ped.wy = ny;
        }
        ped.speed = spd;
        ped.isPaused = false;
        ped.isMoving = true;
        ped.walkPhase = (ped.walkPhase ?? 0) + spd * stepDt * 8.5;
        continue;
      }

      const speed = m.baseSpeed;
      m.dist += m.dir * speed * stepDt;
      if (path.closed) {
        if (m.dist >= path.length) m.dist -= path.length;
        if (m.dist < 0) m.dist += path.length;
      } else {
        if (m.dist >= path.length - 0.08) {
          m.dist = path.length - 0.08;
          m.dir = -1;
          ped.heading = wrapAngle((ped.heading ?? 0) + Math.PI);
          if (path.kind === 'park' && Math.random() < 0.38) {
            m.idlePauseTimer = 1.5 + Math.random() * 1.0;
            m.pauseBaseHeading = Number(ped.heading ?? 0);
            m.lookPhase = 0;
          }
        } else if (m.dist <= 0.08) {
          m.dist = 0.08;
          m.dir = 1;
          ped.heading = wrapAngle((ped.heading ?? 0) + Math.PI);
        }
      }

      const target = samplePath(path, m.dist);
      let tx = target.x;
      let ty = target.y;

      // Gentle player sidestep so city pedestrians never walk right through Tobi/Anni
      if (hasPlayer) {
        const dP = Math.hypot(tx - px, ty - py);
        if (dP < 0.52 && dP > 1e-4) {
          tx += ((tx - px) / dP) * (0.52 - dP);
          ty += ((ty - py) / dP) * (0.52 - dP);
        }
      }

      const lookDist = path.closed
        ? m.dist + m.dir * 0.25
        : Math.max(0, Math.min(path.length, m.dist + m.dir * 0.25));
      const look = samplePath(path, lookDist);
      const moveHeading = Math.atan2(look.y - target.y, look.x - target.x);
      const dx = tx - wx;
      const dy = ty - wy;
      const gap = Math.hypot(dx, dy);

      let nx;
      let ny;
      if (gap > 0.45) {
        const stepLen = Math.min(gap, speed * 1.35 * stepDt);
        nx = wx + (dx / (gap || 1)) * stepLen;
        ny = wy + (dy / (gap || 1)) * stepLen;
      } else {
        const pull = Math.min(1, stepDt * 7.5);
        nx = wx + dx * pull;
        ny = wy + dy * pull;
      }
      const actualDx = nx - wx;
      const actualDy = ny - wy;
      const actualDisp = Math.hypot(actualDx, actualDy);
      const trueHeading = actualDisp > 1e-4 ? Math.atan2(actualDy, actualDx) : moveHeading;
      ped.wx = nx;
      ped.wy = ny;
      ped.heading = lerpAngle(ped.heading ?? trueHeading, trueHeading, Math.min(1, stepDt * 12.0));
      ped.speed = speed;
      ped.isPaused = false;
      ped.isMoving = actualDisp > 1e-5;
      ped.walkPhase = (ped.walkPhase ?? 0) + speed * stepDt * 8.8;
    }

    return pedestrians;
  }

  function ensureRivalMeta(rival, rivalMeta, idx) {
    let rm = null;
    if (rivalMeta instanceof Map) {
      rm = rivalMeta.get(rival.id);
      if (!rm) {
        rm = {};
        rivalMeta.set(rival.id, rm);
      }
    } else if (rivalMeta && typeof rivalMeta === 'object') {
      rm = rivalMeta[rival.id];
      if (!rm) {
        rm = {};
        rivalMeta[rival.id] = rm;
      }
    }

    let ls = localRivalState.get(rival.id);
    if (!ls) {
      const wx = typeof rival.wx === 'number' ? rival.wx : (rival.x ?? 12) + 0.5;
      const wy = typeof rival.wy === 'number' ? rival.wy : (rival.y ?? 7) + 0.5;
      const snap = walkPaths.length > 0 ? findNearestPathAndDist(walkPaths, wx, wy) : { pathIdx: -1, dist: 0, gap: 99 };
      const pathIdx = walkPaths.length > 0 ? (snap.gap < 5 ? snap.pathIdx : idx % walkPaths.length) : -1;
      ls = {
        pathIdx,
        dist: pathIdx >= 0 ? snap.dist : 0,
        dir: idx % 2 === 0 ? 1 : -1,
        patrolSpeed: rival.id === 'poser' ? 0.46 : 0.54,
        poseTimer: 4.5 + Math.random() * 4.5,
      };
      localRivalState.set(rival.id, ls);
    }

    return { rm: rm || {}, ls };
  }

  function stepRivals(dt, rivals, rivalMeta, px, py) {
    if (!Array.isArray(rivals) || rivals.length === 0) return rivals;
    const stepDt = Math.min(0.05, Math.max(0.001, Number(dt) || 0.016));
    const hasPlayer = Number.isFinite(px) && Number.isFinite(py);
    const nowMs = Date.now();

    for (let i = 0; i < rivals.length; i++) {
      const r = rivals[i];
      if (!r) continue;
      const { rm, ls } = ensureRivalMeta(r, rivalMeta, i);

      if (rm.encounterCooldown > 0) rm.encounterCooldown = Math.max(0, rm.encounterCooldown - stepDt);
      if (rm.bypassTimer > 0) rm.bypassTimer = Math.max(0, rm.bypassTimer - stepDt);
      if (rm.postBattleCooldown > 0) rm.postBattleCooldown = Math.max(0, rm.postBattleCooldown - stepDt);
      if (r.bypassTimer > 0) r.bypassTimer = Math.max(0, r.bypassTimer - stepDt);
      if (rm.bubbleTimer > 0) {
        rm.bubbleTimer = Math.max(0, rm.bubbleTimer - stepDt);
        if (rm.bubbleTimer <= 0) r.bubbleText = null;
      }

      const isOnCooldown =
        (rm.encounterCooldown ?? 0) > 0 ||
        (rm.bypassTimer ?? 0) > 0 ||
        (rm.postBattleCooldown ?? 0) > 0 ||
        (r.bypassTimer ?? 0) > 0 ||
        (r.safePassUntil && nowMs < r.safePassUntil);

      const wx = typeof r.wx === 'number' ? r.wx : (r.x ?? 12) + 0.5;
      const wy = typeof r.wy === 'number' ? r.wy : (r.y ?? 7) + 0.5;

      // Forward Line-of-Sight Aggro Cone for Street Gangs (avoidable from behind or opposite sidewalk!)
      r.sightConeRange = 2.35;
      r.sightConeHalfAngle = 0.72; // ~41° half-angle
      if (r.isStreetGang && hasPlayer && !isOnCooldown) {
        const pdx = px - wx;
        const pdy = py - wy;
        const pDist = Math.hypot(pdx, pdy);
        const angToPlayer = Math.atan2(pdy, pdx);
        const angDiff = Math.abs(wrapAngle(angToPlayer - (r.heading ?? 0)));
        const inForwardCone = pDist <= r.sightConeRange && angDiff <= r.sightConeHalfAngle;
        const inBumpRadius = pDist <= 0.50;

        if (inForwardCone || inBumpRadius) {
          r.isAlerted = true;
          r.isPursuing = true;
          rm.poseDuration = 0;
          r.isPosing = false;
          r.heading = lerpAngle(r.heading ?? angToPlayer, angToPlayer, Math.min(1, stepDt * 10.5));
          if (!r.bubbleText || (rm.bubbleTimer ?? 0) <= 0.1) {
            r.bubbleText = '🚨 „Ey, stehenbleiben!!“';
            rm.bubbleTimer = 1.6;
          }
          if (pDist <= 0.84) {
            r.pendingGangTrigger = true;
            rm.encounterCooldown = 9.0;
            r.isAlerted = false;
            r.isPursuing = false;
            r.isMoving = false;
            continue;
          }
          const chaseSpeed = 1.12;
          r.wx = Math.max(0.6, Math.min(mapW - 0.6, wx + Math.cos(r.heading) * chaseSpeed * stepDt));
          r.wy = Math.max(0.6, Math.min(mapH - 0.6, wy + Math.sin(r.heading) * chaseSpeed * stepDt));
          r.walkPhase = (r.walkPhase ?? 0) + chaseSpeed * stepDt * 10.2;
          r.isMoving = true;
          r.x = Math.max(0, Math.min(mapW - 1, Math.floor(r.wx)));
          r.y = Math.max(0, Math.min(mapH - 1, Math.floor(r.wy)));
          continue;
        }
        r.isAlerted = false;
        r.isPursuing = false;
      } else {
        r.isAlerted = false;
        r.isPursuing = false;
      }

      if ((rm.poseDuration ?? 0) > 0) {
        rm.poseDuration = Math.max(0, rm.poseDuration - stepDt);
        r.isMoving = false;
        r.isPosing = r.id === 'poser';
        if (!r.isStreetGang && hasPlayer && Math.hypot(px - wx, py - wy) < 3.5 && !isOnCooldown) {
          r.heading = lerpAngle(r.heading ?? 0, Math.atan2(py - wy, px - wx), stepDt * 6.0);
        }
        if (rm.poseDuration <= 0) {
          r.isPosing = false;
          ls.poseTimer = 6.5 + Math.random() * 4.5;
        }
        continue;
      }

      ls.poseTimer -= stepDt;
      if (ls.poseTimer <= 0 && !isOnCooldown) {
        rm.poseDuration = r.id === 'poser' ? 2.1 : 1.4;
        r.isMoving = false;
        r.isPosing = r.id === 'poser';
        r.bubbleText = RIVAL_QUIPS[Math.floor(Math.random() * RIVAL_QUIPS.length)];
        rm.bubbleTimer = rm.poseDuration + 0.4;
        continue;
      }

      const path = walkPaths[ls.pathIdx];
      if (!path) {
        r.isMoving = false;
        continue;
      }

      let speed = ls.patrolSpeed;
      let sidestepX = 0;
      let sidestepY = 0;
      if (hasPlayer && isOnCooldown) {
        const dPlayer = Math.hypot(wx - px, wy - py);
        if (dPlayer < 1.35 && dPlayer > 0.01) {
          sidestepX = ((wx - px) / dPlayer) * 0.48;
          sidestepY = ((wy - py) / dPlayer) * 0.48;
          speed = ls.patrolSpeed * 1.15;
        }
      }

      ls.dist += ls.dir * speed * stepDt;
      if (path.closed) {
        if (ls.dist >= path.length) ls.dist -= path.length;
        if (ls.dist < 0) ls.dist += path.length;
      } else {
        if (ls.dist >= path.length - 0.1) {
          ls.dist = path.length - 0.1;
          ls.dir = -1;
        } else if (ls.dist <= 0.1) {
          ls.dist = 0.1;
          ls.dir = 1;
        }
      }

      const target = samplePath(path, ls.dist);
      const tx = Math.max(0.6, Math.min(mapW - 0.6, target.x + sidestepX));
      const ty = Math.max(0.6, Math.min(mapH - 0.6, target.y + sidestepY));
      const dx = tx - wx;
      const dy = ty - wy;
      const gap = Math.hypot(dx, dy);

      let nx;
      let ny;
      if (gap > 0.5) {
        const stepLen = Math.min(gap, speed * 1.3 * stepDt);
        nx = wx + (dx / (gap || 1)) * stepLen;
        ny = wy + (dy / (gap || 1)) * stepLen;
      } else {
        const pull = Math.min(1, stepDt * 7.0);
        nx = wx + dx * pull;
        ny = wy + dy * pull;
      }

      const lookDist = path.closed
        ? ls.dist + ls.dir * 0.3
        : Math.max(0, Math.min(path.length, ls.dist + ls.dir * 0.3));
      const look = samplePath(path, lookDist);
      const actualDisp = Math.hypot(nx - wx, ny - wy);
      const aimHeading = actualDisp > 1e-4 ? Math.atan2(ny - wy, nx - wx) : Math.atan2(look.y - target.y, look.x - target.x);
      r.wx = nx;
      r.wy = ny;
      r.heading = lerpAngle(r.heading ?? aimHeading, aimHeading, Math.min(1, stepDt * 10.5));
      r.walkPhase = (r.walkPhase ?? 0) + speed * stepDt * 8.8;
      r.isMoving = actualDisp > 1e-5;
      r.isPosing = false;
      r.x = Math.max(0, Math.min(mapW - 1, Math.floor(r.wx)));
      r.y = Math.max(0, Math.min(mapH - 1, Math.floor(r.wy)));
    }

    return rivals;
  }

  return {
    stepPedestrians,
    stepRivals,
  };
}
