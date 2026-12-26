// Project Love Fighter v3.5.0 — Spline Traffic Simulation Controller
// Follows directed curved right-hand lanes along roadGraph edges (or blueprint roadSplines)
// and syncs seamlessly into the legacy `cd.traffic` array for 2D, 3D, and carjacking.

const TRAFFIC_CATALOG = [
  { kind: 'taxi', color: '#fef3c7', accentColor: '#f59e0b', vehicleIdForHijack: 'bmw_e36', citySpeed: 1.18, highwaySpeed: 1.82 },
  { kind: 'sedan', color: '#14b8a6', accentColor: '#cbd5e1', vehicleIdForHijack: 'opel_corsa_b', citySpeed: 1.04, highwaySpeed: 1.66 },
  { kind: 'sedan', color: '#b8bec7', accentColor: '#334155', vehicleIdForHijack: 'jaguar_xe', citySpeed: 1.18, highwaySpeed: 1.82 },
  { kind: 'sport', color: '#3b82c4', accentColor: '#e2e8f0', vehicleIdForHijack: 'lotus_esprit_v8', citySpeed: 1.36, highwaySpeed: 2.0 },
  { kind: 'van', color: '#f8fafc', accentColor: '#0284c7', vehicleIdForHijack: 'opel_corsa_b', citySpeed: 0.94, highwaySpeed: 1.56 },
  { kind: 'police', color: '#f8fafc', accentColor: '#1d4ed8', vehicleIdForHijack: 'bmw_e36', citySpeed: 1.24, highwaySpeed: 1.88 },
  { kind: 'sport', color: '#090b10', accentColor: '#f59e0b', vehicleIdForHijack: 'ford_mustang', citySpeed: 1.34, highwaySpeed: 1.98 },
  { kind: 'sedan', color: '#7dd3fc', accentColor: '#facc15', vehicleIdForHijack: 'vw_eos', citySpeed: 1.12, highwaySpeed: 1.74 },
  { kind: 'sport', color: '#cbd5e1', accentColor: '#0f172a', vehicleIdForHijack: 'porsche_911', citySpeed: 1.38, highwaySpeed: 2.02 },
  { kind: 'sport', color: '#6d28d9', accentColor: '#0b0b0f', vehicleIdForHijack: 'dodge_challenger', citySpeed: 1.34, highwaySpeed: 1.96 },
  { kind: 'sedan', color: '#1d4ed8', accentColor: '#93c5fd', vehicleIdForHijack: 'bmw_e36', citySpeed: 1.16, highwaySpeed: 1.78 },
  { kind: 'sport', color: '#059669', accentColor: '#fde047', vehicleIdForHijack: 'jaguar_ftype', citySpeed: 1.36, highwaySpeed: 2.02 },
  { kind: 'van', color: '#e2e8f0', accentColor: '#ea580c', vehicleIdForHijack: 'opel_corsa_b', citySpeed: 0.98, highwaySpeed: 1.62 },
  { kind: 'sport', color: '#eab308', accentColor: '#111827', vehicleIdForHijack: 'lamborghini_diablo', citySpeed: 1.42, highwaySpeed: 2.08 },
  { kind: 'sport', color: '#f1f5f9', accentColor: '#0f172a', vehicleIdForHijack: 'ferrari_f40', citySpeed: 1.4, highwaySpeed: 2.06 },
  { kind: 'sport', color: '#f97316', accentColor: '#111827', vehicleIdForHijack: 'go_kart', citySpeed: 1.2, highwaySpeed: 1.7 },
];

const HONK_QUIPS = ['TÜÜT!', 'BEEP!', 'HEY!', 'VORSICHT!', 'SERVUS!', 'BLINKER!'];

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

function sampleCatmullRom(ctrl, closed = false, segSteps = 8) {
  const n = ctrl.length;
  if (n <= 2) return ctrl.slice();
  const out = [];
  const count = closed ? n : n - 1;
  const get = (idx) =>
    closed ? ctrl[((idx % n) + n) % n] : ctrl[Math.max(0, Math.min(n - 1, idx))];
  for (let i = 0; i < count; i++) {
    const p0 = get(i - 1);
    const p1 = get(i);
    const p2 = get(i + 1);
    const p3 = get(i + 2);
    for (let s = 0; s < segSteps; s++) {
      const t = s / segSteps;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push({
        x:
          0.5 *
          (2 * p1.x +
            (-p0.x + p2.x) * t +
            (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
            (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        y:
          0.5 *
          (2 * p1.y +
            (-p0.y + p2.y) * t +
            (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
            (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
      });
    }
  }
  if (!closed) out.push({ x: ctrl[n - 1].x, y: ctrl[n - 1].y });
  return out;
}

function buildArc(pts) {
  const cum = [0];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    cum.push(total);
  }
  return { cum, total };
}

function sampleLaneAt(lane, dist) {
  const pts = lane.pts;
  const n = pts.length;
  if (n === 0) return { x: 12, y: 7, tx: 1, ty: 0, heading: 0 };
  if (n === 1) return { x: pts[0].x, y: pts[0].y, tx: 1, ty: 0, heading: 0 };
  const clamped = lane.closed
    ? ((dist % lane.length) + lane.length) % (lane.length || 1)
    : Math.max(0, Math.min(lane.length, dist));
  const cum = lane.cum;
  for (let i = 0; i < n - 1; i++) {
    if (clamped <= cum[i + 1] || i === n - 2) {
      const span = Math.max(1e-6, cum[i + 1] - cum[i]);
      const t = Math.max(0, Math.min(1, (clamped - cum[i]) / span));
      const a = pts[i];
      const b = pts[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const tx = dx / len;
      const ty = dy / len;
      return {
        x: a.x + dx * t,
        y: a.y + dy * t,
        tx,
        ty,
        heading: Math.atan2(ty, tx),
      };
    }
  }
  const a = pts[n - 2];
  const b = pts[n - 1];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x: b.x, y: b.y, tx: dx / len, ty: dy / len, heading: Math.atan2(dy, dx) };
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

function offsetLanePoints(pts, rightOffset) {
  const n = pts.length;
  if (n < 2 || Math.abs(rightOffset) < 1e-4) return pts.slice();
  const out = [];
  for (let i = 0; i < n; i++) {
    const pPrev = pts[Math.max(0, i - 1)];
    const pNext = pts[Math.min(n - 1, i + 1)];
    const dx = pNext.x - pPrev.x;
    const dy = pNext.y - pPrev.y;
    const len = Math.hypot(dx, dy) || 1;
    // Right-hand side normal in (x right, y down) screen/world coords is (-dy, dx)
    const nx = -dy / len;
    const ny = dx / len;
    out.push({
      x: pts[i].x + nx * rightOffset,
      y: pts[i].y + ny * rightOffset,
    });
  }
  return out;
}

function buildDirectedLanes(blueprint, roadGraph) {
  // 0) Best source: precomputed directedLanes from roadGraph (exact right-hand lanes + from/to node IDs!)
  if (roadGraph && Array.isArray(roadGraph.directedLanes) && roadGraph.directedLanes.length > 0) {
    const lanes = [];
    for (const dl of roadGraph.directedLanes) {
      const pts = normalizePoints(dl.points || dl.samples || []);
      if (pts.length < 2) continue;
      const arc = buildArc(pts);
      const length = Number(dl.length) > 0 ? Number(dl.length) : arc.total;
      if (length < 0.25) continue;
      const speedLim = Number(dl.speedLimit) || 1.25;
      lanes.push({
        id: dl.id || `dl_${lanes.length}`,
        parentId: dl.edgeId || dl.roadId || `p_${lanes.length}`,
        roadId: dl.roadId || '',
        from: dl.from ?? null,
        to: dl.to ?? null,
        style: speedLim >= 1.7 ? 'highway' : 'city',
        closed: false,
        pts,
        cum: arc.cum,
        length: arc.total,
        start: pts[0],
        end: pts[pts.length - 1],
        endDir: sampleLaneAt({ pts, cum: arc.cum, length: arc.total, closed: false }, arc.total),
        nextLinks: [],
      });
    }

    if (lanes.length > 0) {
      const byFrom = new Map();
      for (let i = 0; i < lanes.length; i++) {
        const key = lanes[i].from;
        if (key === null || key === undefined) continue;
        if (!byFrom.has(key)) byFrom.set(key, []);
        byFrom.get(key).push(i);
      }

      for (let i = 0; i < lanes.length; i++) {
        const a = lanes[i];
        const outIds = a.to !== null && a.to !== undefined ? byFrom.get(a.to) || [] : [];
        const candidates = [];
        for (const j of outIds) {
          if (i === j) continue;
          const b = lanes[j];
          const isOpposite = a.parentId && b.parentId && a.parentId === b.parentId;
          const sb = sampleLaneAt(b, 0);
          const turnAngle = Math.abs(wrapAngle(sb.heading - a.endDir.heading));
          candidates.push({ laneIdx: j, startDist: 0, dist: 0, turnAngle, isOpposite });
        }
        const good = candidates.filter((c) => !c.isOpposite);
        a.nextLinks = good.length > 0 ? good : candidates;
      }
      return lanes;
    }
  }

  const rawEdges = [];

  // 1) Secondary: inspect roadGraph.edges or roadGraph.lanes
  const graphEdges =
    roadGraph && Array.isArray(roadGraph.edges)
      ? roadGraph.edges
      : roadGraph && Array.isArray(roadGraph.lanes)
        ? roadGraph.lanes
        : null;

  if (graphEdges && graphEdges.length > 0) {
    for (const e of graphEdges) {
      const style = String(e.style || e.roadStyle || 'city').toLowerCase();
      if (style === 'rail' || style === 'pedestrian' || style === 'park' || style === 'footpath') {
        continue;
      }
      const ptsRaw = e.samples || e.points || e.controlPoints || [];
      let pts = normalizePoints(ptsRaw);
      if (pts.length >= 2 && !e.samples && pts.length < 6) {
        pts = sampleCatmullRom(pts, Boolean(e.closed), 6);
      }
      if (pts.length < 2) continue;
      rawEdges.push({
        id: e.id || `edge_${rawEdges.length}`,
        style,
        halfWidth: Number(e.halfWidth) || (style === 'highway' ? 0.44 : 0.34),
        closed: Boolean(e.closed),
        pts,
        oneWay: Boolean(e.oneWay),
      });
    }
  }

  // 2) Fallback: construct directed lanes straight from blueprint.roadSplines
  if (rawEdges.length === 0 && blueprint && Array.isArray(blueprint.roadSplines)) {
    for (const s of blueprint.roadSplines) {
      const style = String(s.style || 'city').toLowerCase();
      if (style === 'country' || style === 'footpath') continue;
      const ptsRaw = s.samples || s.points || s.controlPoints || [];
      let pts = normalizePoints(ptsRaw);
      if (pts.length >= 2 && !s.samples) {
        pts = sampleCatmullRom(pts, Boolean(s.closed), 8);
      }
      if (pts.length < 2) continue;
      rawEdges.push({
        id: s.id || `spline_${rawEdges.length}`,
        style,
        halfWidth: Number(s.halfWidth) || (style === 'highway' ? 0.44 : 0.34),
        closed: Boolean(s.closed),
        pts,
        oneWay: Boolean(s.oneWay),
      });
    }
  }

  // Build bidirectional directed right-hand lanes
  const lanes = [];
  for (const edge of rawEdges) {
    const off = Math.min(0.24, edge.halfWidth * 0.46);
    const fwdPts = offsetLanePoints(edge.pts, off);
    const fwdArc = buildArc(fwdPts);
    if (fwdArc.total > 0.6) {
      lanes.push({
        id: `${edge.id}_fwd`,
        parentId: edge.id,
        style: edge.style,
        closed: edge.closed,
        pts: fwdPts,
        cum: fwdArc.cum,
        length: fwdArc.total,
        start: fwdPts[0],
        end: fwdPts[fwdPts.length - 1],
        endDir: sampleLaneAt({ pts: fwdPts, cum: fwdArc.cum, length: fwdArc.total, closed: edge.closed }, fwdArc.total),
        nextLinks: [],
      });
    }

    if (!edge.oneWay) {
      const revBase = edge.pts.slice().reverse();
      const revPts = offsetLanePoints(revBase, off);
      const revArc = buildArc(revPts);
      if (revArc.total > 0.6) {
        lanes.push({
          id: `${edge.id}_rev`,
          parentId: edge.id,
          style: edge.style,
          closed: edge.closed,
          pts: revPts,
          cum: revArc.cum,
          length: revArc.total,
          start: revPts[0],
          end: revPts[revPts.length - 1],
          endDir: sampleLaneAt({ pts: revPts, cum: revArc.cum, length: revArc.total, closed: edge.closed }, revArc.total),
          nextLinks: [],
        });
      }
    }
  }

  // Precompute smooth intersection transitions (both endpoint-to-start and mid-spline junctions!)
  for (let i = 0; i < lanes.length; i++) {
    const a = lanes[i];
    if (a.closed) continue;
    const endPos = a.end;
    const endHeading = a.endDir.heading;
    const candidates = [];

    for (let j = 0; j < lanes.length; j++) {
      if (i === j) continue;
      const b = lanes[j];
      // Avoid immediate U-turn onto exact opposite lane unless dead end
      const isOpposite = a.parentId === b.parentId;
      // Check nearest point along b within a generous intersection radius
      let bestDist = Infinity;
      let bestS = 0;
      for (let k = 0; k < b.pts.length - 1; k += 2) {
        const d = Math.hypot(b.pts[k].x - endPos.x, b.pts[k].y - endPos.y);
        if (d < bestDist) {
          bestDist = d;
          bestS = b.cum[k];
        }
      }
      if (bestDist < 1.35 && bestS < b.length - 0.5) {
        const sb = sampleLaneAt(b, bestS);
        const turnAngle = Math.abs(wrapAngle(sb.heading - endHeading));
        candidates.push({ laneIdx: j, startDist: bestS, dist: bestDist, turnAngle, isOpposite });
      }
    }

    // Prefer non-opposite forward-ish links
    const good = candidates.filter((c) => !c.isOpposite && c.turnAngle < Math.PI * 0.72);
    const chosen = good.length > 0 ? good : candidates;
    a.nextLinks = chosen;
  }

  return lanes;
}

export function createSplineTrafficController(blueprint, roadGraph) {
  const lanes = buildDirectedLanes(blueprint, roadGraph);
  const metaMap = new Map();
  let lastArray = [];

  function makeCarEntry(index, totalCount) {
    const spec = TRAFFIC_CATALOG[index % TRAFFIC_CATALOG.length];
    const id = `traffic_${index + 1}`;
    const laneIdx = lanes.length > 0 ? Math.floor((index / Math.max(1, totalCount)) * lanes.length) % lanes.length : 0;
    const lane = lanes[laneIdx];
    const startDist = lane ? ((index * 2.71 + 0.5) % Math.max(0.5, lane.length - 0.2)) : 0;
    const sp = lane ? sampleLaneAt(lane, startDist) : { x: 11 + index * 1.4, y: 7, heading: 0 };
    const isHwy = lane?.style === 'highway' || lane?.style === 'autobahn';
    const speed = isHwy ? spec.highwaySpeed : spec.citySpeed;

    metaMap.set(id, {
      laneIdx,
      dist: startDist,
      speed,
      citySpeed: spec.citySpeed,
      highwaySpeed: spec.highwaySpeed,
      turnBlinkTimer: 0,
      turnBlinkDir: 0,
      honkCooldown: 3 + Math.random() * 6,
      junctionProbeCooldown: 0.4 + Math.random() * 1.2,
    });

    return {
      id,
      kind: spec.kind,
      wx: sp.x,
      wy: sp.y,
      heading: sp.heading,
      speed,
      color: spec.color,
      bodyColor: spec.color,
      accentColor: spec.accentColor,
      vehicleIdForHijack: spec.vehicleIdForHijack,
      bubbleText: null,
      honkTimer: 0,
      blinker: 0,
    };
  }

  function init(count = 14) {
    metaMap.clear();
    const n = Math.max(0, Math.min(36, Number(count) || 14));
    const arr = [];
    for (let i = 0; i < n; i++) {
      arr.push(makeCarEntry(i, n));
    }
    lastArray = arr;
    return arr;
  }

  function ensureMetaForCar(car, index) {
    let m = metaMap.get(car.id);
    if (m && lanes[m.laneIdx]) return m;
    // Snap car to closest directed lane
    let bestLaneIdx = 0;
    let bestS = 0;
    let bestDist = Infinity;
    for (let li = 0; li < lanes.length; li++) {
      const lane = lanes[li];
      for (let k = 0; k < lane.pts.length; k += 2) {
        const d = Math.hypot(lane.pts[k].x - (car.wx ?? 12), lane.pts[k].y - (car.wy ?? 7));
        if (d < bestDist) {
          bestDist = d;
          bestLaneIdx = li;
          bestS = lane.cum[k] ?? 0;
        }
      }
    }
    const spec = TRAFFIC_CATALOG[index % TRAFFIC_CATALOG.length];
    m = {
      laneIdx: bestLaneIdx,
      dist: bestS,
      speed: Number(car.speed) || spec.citySpeed,
      citySpeed: spec.citySpeed,
      highwaySpeed: spec.highwaySpeed,
      turnBlinkTimer: 0,
      turnBlinkDir: 0,
      honkCooldown: 3 + Math.random() * 6,
      junctionProbeCooldown: 0.4 + Math.random() * 1.2,
    };
    metaMap.set(car.id, m);
    return m;
  }

  function relocateNear(car, px = 12, py = 7) {
    if (!car || lanes.length === 0) return;
    let best = null;
    for (let tries = 0; tries < 28; tries++) {
      const laneIdx = Math.floor(Math.random() * lanes.length);
      const lane = lanes[laneIdx];
      const dist = Math.random() * Math.max(0.2, lane.length - 0.5);
      const sp = sampleLaneAt(lane, dist);
      const dPlayer = Math.hypot(sp.x - px, sp.y - py);
      if (dPlayer >= 6.5 && dPlayer <= 15.5) {
        best = { laneIdx, dist, sp };
        break;
      }
      if (!best && dPlayer >= 5.0) {
        best = { laneIdx, dist, sp };
      }
    }
    if (!best) {
      const laneIdx = Math.floor(Math.random() * lanes.length);
      const lane = lanes[laneIdx];
      const dist = lane.length * 0.5;
      best = { laneIdx, dist, sp: sampleLaneAt(lane, dist) };
    }
    car.wx = best.sp.x;
    car.wy = best.sp.y;
    car.heading = best.sp.heading;
    car.bubbleText = null;
    car.honkTimer = 0;
    car.blinker = 0;
    const m = ensureMetaForCar(car, 0);
    m.laneIdx = best.laneIdx;
    m.dist = best.dist;
    m.speed = lanes[best.laneIdx].style === 'highway' ? m.highwaySpeed : m.citySpeed;
  }

  function pickNextLink(lane) {
    const links = lane.nextLinks;
    if (!links || links.length === 0) return null;
    if (links.length === 1) return links[0];
    // Weight slightly toward straight-ahead transitions
    let totalW = 0;
    const weights = links.map((l) => {
      const w = Math.max(0.15, 1.8 - l.turnAngle * 0.85);
      totalW += w;
      return w;
    });
    let r = Math.random() * totalW;
    for (let i = 0; i < links.length; i++) {
      r -= weights[i];
      if (r <= 0) return links[i];
    }
    return links[0];
  }

  function step(dt, playerWx, playerWy, playerSpeed = 0, existingTrafficArray = null) {
    const list = Array.isArray(existingTrafficArray) ? existingTrafficArray : lastArray;
    if (!list || list.length === 0 || lanes.length === 0) return list;
    const stepDt = Math.min(0.05, Math.max(0.001, Number(dt) || 0.016));
    const hasPlayer = Number.isFinite(playerWx) && Number.isFinite(playerWy);

    for (let i = 0; i < list.length; i++) {
      const car = list[i];
      if (!car) continue;
      if (!car.color && car.bodyColor) car.color = car.bodyColor;
      if (!car.bodyColor && car.color) car.bodyColor = car.color;

      const m = ensureMetaForCar(car, i);
      let lane = lanes[m.laneIdx];
      if (!lane) continue;

      // Update timers
      if (car.honkTimer > 0) {
        car.honkTimer = Math.max(0, car.honkTimer - stepDt);
        if (car.honkTimer <= 0.35) car.bubbleText = null;
      }
      if (m.honkCooldown > 0) m.honkCooldown = Math.max(0, m.honkCooldown - stepDt);
      if (m.turnBlinkTimer > 0) {
        m.turnBlinkTimer = Math.max(0, m.turnBlinkTimer - stepDt);
        car.blinker = m.turnBlinkTimer > 0 ? m.turnBlinkDir : 0;
      } else {
        car.blinker = 0;
      }

      const cur = sampleLaneAt(lane, m.dist);
      const fwdX = Math.cos(car.heading ?? cur.heading);
      const fwdY = Math.sin(car.heading ?? cur.heading);

      // Base cruise speed
      const isHwy = lane.style === 'highway' || lane.style === 'autobahn';
      let targetSpeed = isHwy ? m.highwaySpeed : m.citySpeed;
      let blocked = false;
      let playerAhead = false;

      // Longitudinal car-to-car safe spacing
      for (let j = 0; j < list.length; j++) {
        if (i === j) continue;
        const other = list[j];
        if (!other) continue;
        const dx = (other.wx ?? 0) - (car.wx ?? cur.x);
        const dy = (other.wy ?? 0) - (car.wy ?? cur.y);
        const along = dx * fwdX + dy * fwdY;
        const lateral = Math.abs(-dx * fwdY + dy * fwdX);
        if (along > 0.12 && along < 1.55 && lateral < 0.42) {
          if (along < 0.92) {
            targetSpeed = 0;
            blocked = true;
          } else {
            targetSpeed = Math.min(targetSpeed, Math.max(0, (other.speed ?? 0) * 0.85));
          }
          break;
        }
      }

      // Yield gently if player stands or drives right in front
      if (hasPlayer && !blocked) {
        const dx = playerWx - (car.wx ?? cur.x);
        const dy = playerWy - (car.wy ?? cur.y);
        const along = dx * fwdX + dy * fwdY;
        const lateral = Math.abs(-dx * fwdY + dy * fwdX);
        if (along > 0.05 && along < 1.5 && lateral < 0.56) {
          playerAhead = true;
          if (along < 0.95) {
            targetSpeed = 0;
            blocked = true;
          } else {
            targetSpeed = Math.min(targetSpeed, 0.35);
          }
          if (m.honkCooldown <= 0 && (playerSpeed < 0.25 || along < 1.15)) {
            car.honkTimer = 1.65;
            car.bubbleText = HONK_QUIPS[Math.floor(Math.random() * HONK_QUIPS.length)];
            m.honkCooldown = 6.5 + Math.random() * 5.0;
          }
        }
      }

      // Smooth acceleration / braking
      const accel = targetSpeed < m.speed ? (blocked ? 5.8 : 2.6) : 1.7;
      if (m.speed < targetSpeed) m.speed = Math.min(targetSpeed, m.speed + accel * stepDt);
      else m.speed = Math.max(targetSpeed, m.speed - accel * stepDt);

      // Advance along spline
      m.dist += m.speed * stepDt;

      // Transition across intersections at end of segment
      if (lane.closed) {
        if (m.dist >= lane.length) m.dist -= lane.length;
      } else if (m.dist >= lane.length - 0.12) {
        const link = pickNextLink(lane);
        if (link && lanes[link.laneIdx]) {
          const nextLane = lanes[link.laneIdx];
          const prevHeading = cur.heading;
          m.laneIdx = link.laneIdx;
          m.dist = Math.max(0.05, Math.min(nextLane.length - 0.2, link.startDist));
          lane = nextLane;
          const nsp = sampleLaneAt(lane, m.dist);
          const deltaH = wrapAngle(nsp.heading - prevHeading);
          if (Math.abs(deltaH) > 0.38) {
            m.turnBlinkDir = deltaH > 0 ? 1 : -1;
            m.turnBlinkTimer = 1.4;
            car.blinker = m.turnBlinkDir;
          }
        } else {
          // Reverse smoothly onto return lane or loop to start
          const rev = lanes.findIndex((l) => l.parentId === lane.parentId && l !== lane);
          if (rev >= 0) {
            m.laneIdx = rev;
            m.dist = 0.1;
            lane = lanes[rev];
          } else {
            m.dist = 0;
          }
        }
      }

      // Look-ahead tangent interpolation for silky cornering
      const posSample = sampleLaneAt(lane, m.dist);
      const lookSample = sampleLaneAt(lane, Math.min(lane.length, m.dist + 0.38));
      const targetHeading = Math.atan2(
        lookSample.y - posSample.y || posSample.ty,
        lookSample.x - posSample.x || posSample.tx,
      );

      // Gently pull car position toward spline point so lane switches never teleport
      const pull = Math.min(1, stepDt * (playerAhead ? 4.5 : 8.2));
      if (typeof car.wx !== 'number' || typeof car.wy !== 'number' || Math.hypot(posSample.x - car.wx, posSample.y - car.wy) > 3.2) {
        car.wx = posSample.x;
        car.wy = posSample.y;
        car.heading = posSample.heading;
      } else {
        car.wx += (posSample.x - car.wx) * pull;
        car.wy += (posSample.y - car.wy) * pull;
        car.heading = lerpAngle(car.heading ?? posSample.heading, targetHeading, stepDt * 6.8);
      }

      car.speed = m.speed;
    }

    return list;
  }

  return {
    init,
    step,
    relocateNear,
  };
}
