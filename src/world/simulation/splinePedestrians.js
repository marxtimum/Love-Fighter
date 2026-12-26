// Project Love Fighter v3.5.0 — Spline Pedestrian & Rival Patrol Controller
// Drives pedestrians, patrolling street gangs, Poser, and Ordnungsamt smoothly along
// sidewalks, plazas, park trails, and promenades (`roadGraph.pedestrianPaths`).

const RIVAL_QUIPS = [
  'SCHAU MAL!',
  'RESPEKT?',
  'PARKVERBOT!',
  'HIER LANG!',
  'CHECK DIE ZONE!',
  'ALLES KLAR?',
];

const PED_PANIC_QUIPS = ['WHOA!', 'PASS AUF!', 'EY!', 'HILFE!'];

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

  // 1) Primary source: roadGraph.pedestrianPaths
  if (roadGraph && Array.isArray(roadGraph.pedestrianPaths) && roadGraph.pedestrianPaths.length > 0) {
    for (const p of roadGraph.pedestrianPaths) {
      if (Array.isArray(p)) {
        pushPath(p, 'sidewalk', false);
      } else if (p && typeof p === 'object') {
        pushPath(
          p.samples || p.points || p.controlPoints || [],
          String(p.kind || 'sidewalk'),
          Boolean(p.closed),
          p.id || null,
        );
      }
    }
  }

  // 2) Park paths from blueprint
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

  // 3) Supplement with crisp sidewalk offsets along blueprint roadSplines
  if (paths.length < 4 && blueprint && Array.isArray(blueprint.roadSplines)) {
    for (const s of blueprint.roadSplines) {
      const style = String(s.style || 'city').toLowerCase();
      if (style === 'highway' || style === 'autobahn') continue;
      const basePts = normalizePoints(s.samples || s.points || s.controlPoints || []);
      if (basePts.length < 2) continue;
      const hw = Number(s.halfWidth) || (style === 'country' ? 0.25 : 0.34);
      const sw = s.sidewalkWidth !== undefined ? Number(s.sidewalkWidth) : 0.14;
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

export function createSplinePedestrianController(blueprint, roadGraph) {
  const walkPaths = collectWalkPaths(blueprint, roadGraph);
  const pedMeta = new Map();
  const localRivalState = new Map();

  const mapW = Number(blueprint?.width) || 38;
  const mapH = Number(blueprint?.height) || 24;

  function ensurePedMeta(ped, idx) {
    let m = pedMeta.get(ped.id ?? idx);
    if (m && walkPaths[m.pathIdx]) return m;
    if (walkPaths.length === 0) {
      m = { pathIdx: -1, dist: 0, dir: idx % 2 === 0 ? 1 : -1, baseSpeed: 0.34 + (idx % 4) * 0.05 };
      pedMeta.set(ped.id ?? idx, m);
      return m;
    }
    const wx = typeof ped.wx === 'number' ? ped.wx : 12;
    const wy = typeof ped.wy === 'number' ? ped.wy : 7;
    const snap = findNearestPathAndDist(walkPaths, wx, wy);
    // If far from any path, spread neatly across walkPaths
    const pathIdx = snap.gap < 3.5 ? snap.pathIdx : idx % walkPaths.length;
    const path = walkPaths[pathIdx];
    const dist =
      snap.gap < 3.5
        ? snap.dist
        : ((idx * 1.93 + 0.4) % Math.max(0.4, path.length));
    m = {
      pathIdx,
      dist,
      dir: idx % 2 === 0 ? 1 : -1,
      baseSpeed: 0.32 + (idx % 5) * 0.045,
      homePauseTimer: 0,
    };
    pedMeta.set(ped.id ?? idx, m);
    return m;
  }

  function stepPedestrians(dt, pedestrians, px, py, inCar = false, playerSpeed = 0) {
    if (!Array.isArray(pedestrians) || pedestrians.length === 0) return pedestrians;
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
      const m = ensurePedMeta(ped, i);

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
        ped.walkPhase = (ped.walkPhase ?? 0) + panicSpeed * stepDt * 10.5;
        continue;
      }

      const path = walkPaths[m.pathIdx];
      if (!path) {
        // Gentle local stroll fallback when no paths exist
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
        } else if (m.dist <= 0.08) {
          m.dist = 0.08;
          m.dir = 1;
        }
      }

      const target = samplePath(path, m.dist);
      const lookDist = path.closed
        ? m.dist + m.dir * 0.25
        : Math.max(0, Math.min(path.length, m.dist + m.dir * 0.25));
      const look = samplePath(path, lookDist);
      const moveHeading = Math.atan2(look.y - target.y, look.x - target.x);
      const dx = target.x - wx;
      const dy = target.y - wy;
      const gap = Math.hypot(dx, dy);

      if (gap > 2.2) {
        // Smoothly steer toward assigned sidewalk instead of snapping
        const stepLen = Math.min(gap, speed * 1.45 * stepDt);
        ped.wx = wx + (dx / (gap || 1)) * stepLen;
        ped.wy = wy + (dy / (gap || 1)) * stepLen;
        ped.heading = lerpAngle(ped.heading ?? moveHeading, Math.atan2(dy, dx), stepDt * 6.0);
      } else {
        const pull = Math.min(1, stepDt * 5.5);
        ped.wx = wx + dx * pull;
        ped.wy = wy + dy * pull;
        ped.heading = lerpAngle(ped.heading ?? moveHeading, moveHeading, stepDt * 6.5);
      }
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

      // Tick cooldowns & bypass timers so player can NEVER get trapped in a gang loop!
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

      // Occasional dramatic pose / speech bubble pause
      if ((rm.poseDuration ?? 0) > 0) {
        rm.poseDuration = Math.max(0, rm.poseDuration - stepDt);
        r.isMoving = false;
        r.isPosing = r.id === 'poser';
        if (hasPlayer && Math.hypot(px - wx, py - wy) < 3.5 && !isOnCooldown) {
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

      // Advance smoothly along patrol path
      const path = walkPaths[ls.pathIdx];
      if (!path) {
        r.isMoving = false;
        continue;
      }

      // If player is right next to a bypassed/surrendered gang, politely step aside!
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

      if (gap > 2.4) {
        const stepLen = Math.min(gap, speed * 1.3 * stepDt);
        r.wx = wx + (dx / (gap || 1)) * stepLen;
        r.wy = wy + (dy / (gap || 1)) * stepLen;
      } else {
        const pull = Math.min(1, stepDt * 6.0);
        r.wx = wx + dx * pull;
        r.wy = wy + dy * pull;
      }

      const lookDist = path.closed
        ? ls.dist + ls.dir * 0.3
        : Math.max(0, Math.min(path.length, ls.dist + ls.dir * 0.3));
      const look = samplePath(path, lookDist);
      const aimHeading = Math.atan2(look.y - target.y, look.x - target.x);
      r.heading = lerpAngle(r.heading ?? aimHeading, aimHeading, stepDt * 7.2);
      r.walkPhase = (r.walkPhase ?? 0) + speed * stepDt * 8.8;
      r.isMoving = true;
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
