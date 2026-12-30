// Project Love Fighter v3.8.0 — Spline Traffic Simulation Controller
// Phase 6.1 & 6.2: Full Forward Obstacle Scan (IDM Progressive Braking + Hard 0.88u Non-Clipping Guard),
// Active S-Bahn Level Crossing Stops, Intersection Priority & Rechts-vor-Links Yielding,
// Widened Phase 1 Lane Discipline, and Smooth Cubic-Bézier Junction Turn Traversal.

import {
  pickWeightedTrafficSpec,
  VEHICLE_REGISTRY,
  resolveValidVehicleId,
} from '../../core/vehicleRegistry.js';

const HONK_QUIPS = ['TÜÜT!', 'BEEP!', 'HEY!', 'VORSICHT!', 'SERVUS!', 'BLINKER!'];

const TRAFFIC_RING_IDS = new Set([
  'marien_ring',
  'west_roundabout',
  'east_roundabout',
  'swm_culdesac',
]);

// Standstill & progressive braking distance constants (1u = 10 m)
const HARD_MIN_CAR_GAP = 0.88;     // Baseline hard center-to-center floor for ~4.5 m cars
const STANDSTILL_CAR_GAP = 0.92;   // Target center-to-center standstill spacing
const STOP_TARGET_GAP = 0.96;      // targetSpeed reaches 0 cleanly at gap <= STOP_TARGET_GAP
const STRONG_BRAKE_GAP = 1.25;     // Strong 9.5 u/s^2 braking zone
const SLOWDOWN_START_GAP = 2.55;   // Smooth IDM progressive slowdown begins at 2.55u
const ARC_LOOKAHEAD_DIST = 2.95;   // Same-lane & connected nextLink arc-length lookahead

function getCarLengthM(car) {
  if (Number.isFinite(car?.vehicleLengthM) && car.vehicleLengthM > 1.0) return car.vehicleLengthM;
  const id = resolveValidVehicleId(car?.vehicleId || car?.vehicleIdForHijack, null);
  return (id && VEHICLE_REGISTRY[id]?.targetLength) || 4.5;
}

function pairMinGap(carA, carB, extraPad = 0.43) {
  const halfLenSumU = (getCarLengthM(carA) + getCarLengthM(carB)) * 0.05;
  return Math.max(0.76, halfLenSumU + extraPad);
}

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

function samplePolylineAt(pts, cum, totalLength, dist, closed = false) {
  const n = pts.length;
  if (n === 0) return { x: 12, y: 7, tx: 1, ty: 0, heading: 0 };
  if (n === 1) return { x: pts[0].x, y: pts[0].y, tx: 1, ty: 0, heading: 0 };
  const clamped = closed
    ? ((dist % totalLength) + totalLength) % (totalLength || 1)
    : Math.max(0, Math.min(totalLength, dist));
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

function sampleLaneAt(lane, dist) {
  return samplePolylineAt(lane.pts, lane.cum, lane.length, dist, lane.closed);
}

function evalCubicBezierSample(curve, tRaw) {
  const t = Math.max(0, Math.min(1, tRaw));
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  const { p0, c1, c2, p3 } = curve;

  const x = mt2 * mt * p0.x + 3 * mt2 * t * c1.x + 3 * mt * t2 * c2.x + t2 * t * p3.x;
  const y = mt2 * mt * p0.y + 3 * mt2 * t * c1.y + 3 * mt * t2 * c2.y + t2 * t * p3.y;

  const dxdt =
    3 * mt2 * (c1.x - p0.x) + 6 * mt * t * (c2.x - c1.x) + 3 * t2 * (p3.x - c2.x);
  const dydt =
    3 * mt2 * (c1.y - p0.y) + 6 * mt * t * (c2.y - c1.y) + 3 * t2 * (p3.y - c2.y);
  const dLen = Math.hypot(dxdt, dydt);
  if (dLen > 1e-6) {
    const tx = dxdt / dLen;
    const ty = dydt / dLen;
    return { x, y, tx, ty, heading: Math.atan2(ty, tx) };
  }
  return samplePolylineAt(curve.pts, curve.cum, curve.length, t * curve.length, false);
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
    // Right-hand side normal in (x right, y down) world coords is (-dy, dx)
    const nx = -dy / len;
    const ny = dx / len;
    out.push({
      x: pts[i].x + nx * rightOffset,
      y: pts[i].y + ny * rightOffset,
    });
  }
  return out;
}

/**
 * Classifies road priority tier (Phase 6.2):
 * 4: roundabout / trafficRing (`marien_ring`, `west_roundabout`, `east_roundabout`, `swm_culdesac`)
 * 3: boulevard / highway
 * 2: street / promenade / bridge
 * 1: cobble_street / country / sand_road
 */
function classifyRoadPriority(roadId, rawStyle, roadSpec) {
  const id = String(roadId || '').toLowerCase();
  const style = String(rawStyle || roadSpec?.style || 'street').toLowerCase();
  if (
    TRAFFIC_RING_IDS.has(id) ||
    Boolean(roadSpec?.isRoundabout) ||
    Boolean(roadSpec?.isTrafficRing)
  ) {
    return 4;
  }
  if (style === 'boulevard' || style === 'highway' || style === 'autobahn') {
    return 3;
  }
  if (
    style === 'cobble_street' ||
    style === 'country' ||
    style === 'sand_road' ||
    style === 'forest' ||
    style === 'dirt'
  ) {
    return 1;
  }
  return 2;
}

function computeSpeedMultiplier(priority, rawStyle, speedLimit) {
  const style = String(rawStyle || 'street').toLowerCase();
  const lim = Number(speedLimit) || 40;
  if (style === 'highway' || style === 'autobahn') return 1.0;
  // Normalize km/h limits (20..60) vs legacy unit limits (0.8..2.2)
  const kmh = lim > 5 ? lim : lim * 30;
  if (priority === 4 && kmh <= 28) return 0.72; // compact roundabouts / cul-de-sac
  if (kmh <= 26) return 0.76;
  if (kmh <= 32 || style === 'cobble_street' || style === 'sand_road') return 0.82;
  if (kmh <= 36) return 0.9;
  if (kmh >= 50 || style === 'boulevard') return 1.12;
  return 1.0;
}

function buildCubicTurnCurve(laneA, laneB, startDistOnB, turnSplineRef = null) {
  const maxBackoff = Math.min(0.36, laneA.length * 0.28, Math.max(0.08, (laneB.length - startDistOnB) * 0.28));
  const entryDist = Math.max(0.05, laneA.length - maxBackoff);
  const exitDist = Math.min(laneB.length - 0.06, startDistOnB + maxBackoff);

  const s0 = sampleLaneAt(laneA, entryDist);
  const s3 = sampleLaneAt(laneB, exitDist);
  const chord = Math.hypot(s3.x - s0.x, s3.y - s0.y);

  if (chord < 0.04) {
    if (turnSplineRef && Array.isArray(turnSplineRef.points) && turnSplineRef.points.length >= 2) {
      const rawPts = normalizePoints(turnSplineRef.points);
      const rawArc = buildArc(rawPts);
      if (rawArc.total >= 0.04) {
        const p0 = rawPts[0];
        const p3 = rawPts[rawPts.length - 1];
        return {
          entryDist: Math.max(0.05, laneA.length - 0.04),
          exitDist: Math.min(laneB.length - 0.05, startDistOnB + 0.04),
          p0,
          c1: rawPts[Math.min(rawPts.length - 1, 2)],
          c2: rawPts[Math.max(0, rawPts.length - 3)],
          p3,
          pts: rawPts,
          cum: rawArc.cum,
          length: rawArc.total,
          nodeId: turnSplineRef.nodeId ?? laneA.to ?? null,
          turnSplineRef,
        };
      }
    }
    return null;
  }

  const handleLen = chord * 0.45;
  const p0 = { x: s0.x, y: s0.y };
  const p3 = { x: s3.x, y: s3.y };
  const c1 = { x: p0.x + s0.tx * handleLen, y: p0.y + s0.ty * handleLen };
  const c2 = { x: p3.x - s3.tx * handleLen, y: p3.y - s3.ty * handleLen };

  const steps = 12;
  const pts = [];
  const tmpCurve = { p0, c1, c2, p3 };
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const mt = 1 - t;
    pts.push({
      x: mt * mt * mt * p0.x + 3 * mt * mt * t * c1.x + 3 * mt * t * t * c2.x + t * t * t * p3.x,
      y: mt * mt * mt * p0.y + 3 * mt * mt * t * c1.y + 3 * mt * t * t * c2.y + t * t * t * p3.y,
    });
  }
  const arc = buildArc(pts);
  if (arc.total < 0.04) return null;

  return {
    ...tmpCurve,
    entryDist,
    exitDist,
    pts,
    cum: arc.cum,
    length: arc.total,
    nodeId: turnSplineRef?.nodeId ?? laneA.to ?? null,
    turnSplineRef,
  };
}

function buildDirectedLanes(blueprint, roadGraph) {
  const roadSpecById = new Map();
  if (blueprint && Array.isArray(blueprint.roadSplines)) {
    for (const r of blueprint.roadSplines) {
      if (r?.id) roadSpecById.set(r.id, r);
    }
  }

  const resolveNode = (nid) => {
    if (nid === null || nid === undefined) return null;
    if (roadGraph?.nodeMap instanceof Map && roadGraph.nodeMap.has(nid)) {
      return roadGraph.nodeMap.get(nid);
    }
    const raw = blueprint?.roadNodes?.[nid];
    if (Array.isArray(raw) && raw.length >= 2) {
      return { id: nid, x: Number(raw[0]), y: Number(raw[1]), degree: 3 };
    }
    return null;
  };

  const turnSplineMap = new Map();
  if (roadGraph && Array.isArray(roadGraph.junctionTurnSplines)) {
    for (const ts of roadGraph.junctionTurnSplines) {
      if (ts?.fromLane && ts?.toLane) {
        turnSplineMap.set(`${ts.fromLane}->${ts.toLane}`, ts);
      }
      if (ts?.fromEdge && ts?.toLane) {
        turnSplineMap.set(`${ts.fromEdge}->${ts.toLane}`, ts);
      }
    }
  }

  // 0) Primary source: precomputed directedLanes from roadGraph (exact right-hand lanes + from/to node IDs)
  if (roadGraph && Array.isArray(roadGraph.directedLanes) && roadGraph.directedLanes.length > 0) {
    const lanes = [];
    for (const dl of roadGraph.directedLanes) {
      const pts = normalizePoints(dl.points || dl.samples || []);
      if (pts.length < 2) continue;
      const arc = buildArc(pts);
      if (arc.total < 0.25) continue;

      const edge = dl.edgeId && roadGraph.edgeMap instanceof Map ? roadGraph.edgeMap.get(dl.edgeId) : null;
      const roadId = dl.roadId || edge?.roadId || '';
      const roadSpec = roadSpecById.get(roadId) || null;
      if (dl.noAiTraffic || edge?.noAiTraffic || roadSpec?.noAiTraffic) continue;
      const rawStyle = String(roadSpec?.style || edge?.style || 'street').toLowerCase();
      const speedLim = Number(dl.speedLimit ?? edge?.speedLimit ?? roadSpec?.speedLimit ?? 40);
      const priority = classifyRoadPriority(roadId, rawStyle, roadSpec);
      const isHwy = rawStyle === 'highway' || rawStyle === 'autobahn';

      lanes.push({
        id: dl.id || `dl_${lanes.length}`,
        edgeId: dl.edgeId || '',
        parentId: dl.edgeId || roadId || `p_${lanes.length}`,
        roadId,
        roadStyle: rawStyle,
        priority,
        speedMult: computeSpeedMultiplier(priority, rawStyle, speedLim),
        halfWidth: Number(roadSpec?.halfWidth ?? edge?.halfWidth ?? 0.36),
        from: dl.from ?? null,
        to: dl.to ?? null,
        fromNode: resolveNode(dl.from),
        toNode: resolveNode(dl.to),
        style: isHwy ? 'highway' : 'city',
        closed: false,
        pts,
        cum: arc.cum,
        length: arc.total,
        start: pts[0],
        end: pts[pts.length - 1],
        startDir: samplePolylineAt(pts, arc.cum, arc.total, 0, false),
        endDir: samplePolylineAt(pts, arc.cum, arc.total, arc.total, false),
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
          const isOpposite = Boolean(a.parentId && b.parentId && a.parentId === b.parentId);
          const signedTurnAngle = wrapAngle(b.startDir.heading - a.endDir.heading);
          const turnAngle = Math.abs(signedTurnAngle);
          const tsRef =
            turnSplineMap.get(`${a.id}->${b.id}`) ||
            (a.edgeId ? turnSplineMap.get(`${a.edgeId}->${b.id}`) : null) ||
            null;
          const turnCurve =
            !isOpposite && (turnAngle > 0.14 || (tsRef && tsRef.length > 0.04))
              ? buildCubicTurnCurve(a, b, 0, tsRef)
              : null;

          candidates.push({
            laneIdx: j,
            startDist: 0,
            entryDist: turnCurve ? turnCurve.entryDist : Math.max(0.05, a.length - 0.08),
            exitDist: turnCurve ? turnCurve.exitDist : 0.05,
            dist: 0,
            signedTurnAngle,
            turnAngle,
            isOpposite,
            turnCurve,
            turnSplineRef: tsRef,
          });
        }
        const good = candidates.filter((c) => !c.isOpposite);
        a.nextLinks = good.length > 0 ? good : candidates;
      }

      // Tag links that lead straight into a 1-arm dead-end so through-traffic prefers main streets
      for (let i = 0; i < lanes.length; i++) {
        for (const link of lanes[i].nextLinks) {
          const targetLane = lanes[link.laneIdx];
          link.leadsToDeadEnd = Boolean(
            targetLane &&
              (targetLane.toNode?.degree ?? 2) <= 1 &&
              targetLane.nextLinks.every((nl) => nl.isOpposite)
          );
        }
      }
      return lanes;
    }
  }

  // 1) Secondary / Fallback: construct directed lanes from roadGraph.edges or blueprint.roadSplines
  const rawEdges = [];
  const graphEdges =
    roadGraph && Array.isArray(roadGraph.edges)
      ? roadGraph.edges
      : roadGraph && Array.isArray(roadGraph.lanes)
        ? roadGraph.lanes
        : null;

  if (graphEdges && graphEdges.length > 0) {
    for (const e of graphEdges) {
      const style = String(e.style || e.roadStyle || 'street').toLowerCase();
      if (style === 'rail' || style === 'pedestrian' || style === 'park' || style === 'footpath') {
        continue;
      }
      const ptsRaw = e.samples || e.points || e.controlPoints || [];
      let pts = normalizePoints(ptsRaw);
      if (pts.length >= 2 && !e.samples && pts.length < 6) {
        pts = sampleCatmullRom(pts, Boolean(e.closed), 6);
      }
      if (pts.length < 2) continue;
      const roadId = e.roadId || e.id || `edge_${rawEdges.length}`;
      const roadSpec = roadSpecById.get(roadId) || e;
      rawEdges.push({
        id: e.id || roadId,
        roadId,
        roadSpec,
        style,
        speedLimit: Number(e.speedLimit ?? roadSpec?.speedLimit ?? 40),
        halfWidth: Number(e.halfWidth ?? roadSpec?.halfWidth) || (style === 'highway' || style === 'boulevard' ? 0.42 : 0.36),
        closed: Boolean(e.closed),
        pts,
        oneWay: Boolean(e.oneWay),
      });
    }
  }

  if (rawEdges.length === 0 && blueprint && Array.isArray(blueprint.roadSplines)) {
    for (const s of blueprint.roadSplines) {
      const style = String(s.style || 'street').toLowerCase();
      if (style === 'footpath') continue;
      const ptsRaw = s._table?.points || s.samples || s.points || s.controlPoints || [];
      let pts = normalizePoints(ptsRaw);
      if (pts.length >= 2 && !s._table?.points && !s.samples) {
        pts = sampleCatmullRom(pts, Boolean(s.closed), 8);
      }
      if (pts.length < 2) continue;
      const roadId = s.id || `spline_${rawEdges.length}`;
      rawEdges.push({
        id: roadId,
        roadId,
        roadSpec: s,
        style,
        speedLimit: Number(s.speedLimit ?? 40),
        halfWidth: Number(s.halfWidth) || (style === 'highway' || style === 'boulevard' ? 0.42 : 0.36),
        closed: Boolean(s.closed),
        pts,
        oneWay: Boolean(s.oneWay),
      });
    }
  }

  // Build bidirectional directed right-hand lanes matching widened Phase 1 roads
  const lanes = [];
  for (const edge of rawEdges) {
    const off = Math.min(0.24, (edge.halfWidth || 0.36) * 0.50);
    const priority = classifyRoadPriority(edge.roadId, edge.style, edge.roadSpec);
    const speedMult = computeSpeedMultiplier(priority, edge.style, edge.speedLimit);
    const isHwy = edge.style === 'highway' || edge.style === 'autobahn';

    const fwdPts = offsetLanePoints(edge.pts, off);
    const fwdArc = buildArc(fwdPts);
    if (fwdArc.total > 0.45) {
      lanes.push({
        id: `${edge.id}_fwd`,
        edgeId: edge.id,
        parentId: edge.id,
        roadId: edge.roadId,
        roadStyle: edge.style,
        priority,
        speedMult,
        halfWidth: edge.halfWidth || 0.36,
        from: null,
        to: null,
        fromNode: null,
        toNode: null,
        style: isHwy ? 'highway' : 'city',
        closed: edge.closed,
        pts: fwdPts,
        cum: fwdArc.cum,
        length: fwdArc.total,
        start: fwdPts[0],
        end: fwdPts[fwdPts.length - 1],
        startDir: samplePolylineAt(fwdPts, fwdArc.cum, fwdArc.total, 0, edge.closed),
        endDir: samplePolylineAt(fwdPts, fwdArc.cum, fwdArc.total, fwdArc.total, edge.closed),
        nextLinks: [],
      });
    }

    if (!edge.oneWay) {
      const revBase = edge.pts.slice().reverse();
      const revPts = offsetLanePoints(revBase, off);
      const revArc = buildArc(revPts);
      if (revArc.total > 0.45) {
        lanes.push({
          id: `${edge.id}_rev`,
          edgeId: edge.id,
          parentId: edge.id,
          roadId: edge.roadId,
          roadStyle: edge.style,
          priority,
          speedMult,
          halfWidth: edge.halfWidth || 0.36,
          from: null,
          to: null,
          fromNode: null,
          toNode: null,
          style: isHwy ? 'highway' : 'city',
          closed: edge.closed,
          pts: revPts,
          cum: revArc.cum,
          length: revArc.total,
          start: revPts[0],
          end: revPts[revPts.length - 1],
          startDir: samplePolylineAt(revPts, revArc.cum, revArc.total, 0, edge.closed),
          endDir: samplePolylineAt(revPts, revArc.cum, revArc.total, revArc.total, edge.closed),
          nextLinks: [],
        });
      }
    }
  }

  for (let i = 0; i < lanes.length; i++) {
    const a = lanes[i];
    if (a.closed) continue;
    const endPos = a.end;
    const endHeading = a.endDir.heading;
    const candidates = [];

    for (let j = 0; j < lanes.length; j++) {
      if (i === j) continue;
      const b = lanes[j];
      const isOpposite = a.parentId === b.parentId;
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
        const signedTurnAngle = wrapAngle(sb.heading - endHeading);
        const turnAngle = Math.abs(signedTurnAngle);
        const turnCurve = !isOpposite && turnAngle > 0.14 ? buildCubicTurnCurve(a, b, bestS, null) : null;
        candidates.push({
          laneIdx: j,
          startDist: bestS,
          entryDist: turnCurve ? turnCurve.entryDist : Math.max(0.05, a.length - 0.08),
          exitDist: turnCurve ? turnCurve.exitDist : Math.min(b.length - 0.1, bestS + 0.05),
          dist: bestDist,
          signedTurnAngle,
          turnAngle,
          isOpposite,
          turnCurve,
          turnSplineRef: null,
        });
      }
    }

    const good = candidates.filter((c) => !c.isOpposite && c.turnAngle < Math.PI * 0.72);
    a.nextLinks = good.length > 0 ? good : candidates;
    if (a.nextLinks.length >= 2) {
      a.toNode = { id: `fn_${i}`, x: endPos.x, y: endPos.y, degree: a.nextLinks.length + 1 };
    }
  }

  return lanes;
}

function buildRailTracker(blueprint) {
  const rail = blueprint?.railSpline;
  const crossings = Array.isArray(blueprint?.railCrossings) ? blueprint.railCrossings : [];
  if (!rail || crossings.length === 0) return null;

  const pts = normalizePoints(rail._table?.points || rail.samples || rail.points || rail.controlPoints || []);
  if (pts.length < 2) return null;
  const finalPts = pts.length < 16 && !rail._table?.points ? sampleCatmullRom(pts, Boolean(rail.closed), 12) : pts;
  const arc = buildArc(finalPts);
  if (arc.total < 0.5) return null;

  return {
    pts: finalPts,
    cum: arc.cum,
    totalLength: arc.total,
    closed: Boolean(rail.closed),
    crossings: crossings
      .map((rc) => ({
        id: rc.id || '',
        roadId: rc.roadId || '',
        x: Number(rc.x ?? rc.wx),
        y: Number(rc.y ?? rc.wy),
      }))
      .filter((rc) => Number.isFinite(rc.x) && Number.isFinite(rc.y)),
  };
}

export function createSplineTrafficController(blueprint, roadGraph) {
  const lanes = buildDirectedLanes(blueprint, roadGraph);
  const railTracker = buildRailTracker(blueprint);
  const metaMap = new Map();
  let lastArray = [];
  let simTimeSec = 0;

  function getLaneCruiseSpeed(lane, m) {
    if (!lane) return m.citySpeed;
    if (lane.style === 'highway' || lane.roadStyle === 'autobahn') return m.highwaySpeed;
    return m.citySpeed * (lane.speedMult ?? 1.0);
  }

  function pickNextLink(lane) {
    const links = lane?.nextLinks;
    if (!links || links.length === 0) return null;
    if (links.length === 1) return links[0];

    let totalW = 0;
    const weights = links.map((l) => {
      if (l.isOpposite) {
        totalW += 0.02;
        return 0.02;
      }
      let w = Math.max(0.18, 1.85 - l.turnAngle * 0.8);
      if (l.leadsToDeadEnd) w *= 0.06;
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

  function chooseSpacedSpawnSlots(totalCount) {
    const slots = [];
    if (lanes.length === 0 || totalCount <= 0) return slots;

    // Prefer longer, non-dead-end through lanes so cars start cleanly separated across the map
    const candidateLanes = lanes
      .map((lane, idx) => ({ lane, idx }))
      .filter(({ lane }) => lane.length >= 1.15)
      .sort((a, b) => b.lane.length - a.lane.length);

    const pool = candidateLanes.length > 0 ? candidateLanes : lanes.map((lane, idx) => ({ lane, idx }));
    const usedEdges = new Set();

    for (let c = 0; c < totalCount; c++) {
      let chosen = null;

      // Pass 1: distinct parent edge + >= 1.65u Euclidean separation from all placed cars
      for (let pass = 0; pass < 3 && !chosen; pass++) {
        const minSep = pass === 0 ? 1.65 : pass === 1 ? 1.18 : 0.96;
        const requireNewEdge = pass === 0;

        for (let k = 0; k < pool.length; k++) {
          const entry = pool[(c * 5 + k * 3) % pool.length];
          const lane = entry.lane;
          if (requireNewEdge && usedEdges.has(lane.parentId)) continue;

          const margin = Math.min(0.48, lane.length * 0.25);
          const usable = Math.max(0.1, lane.length - margin * 2);
          for (const frac of [0.46, 0.22, 0.74]) {
            const d = margin + usable * ((frac + c * 0.19) % 1);
            const sp = sampleLaneAt(lane, d);
            let ok = true;
            for (let s = 0; s < slots.length; s++) {
              const prev = slots[s];
              if (Math.hypot(sp.x - prev.sp.x, sp.y - prev.sp.y) < minSep) {
                ok = false;
                break;
              }
            }
            if (ok) {
              chosen = { laneIdx: entry.idx, dist: d, sp, parentId: lane.parentId };
              break;
            }
          }
          if (chosen) break;
        }
      }

      if (!chosen) {
        const fallbackIdx = (c * 3) % lanes.length;
        const lane = lanes[fallbackIdx];
        const d = Math.min(lane.length * 0.5, Math.max(0.2, lane.length - 0.4));
        chosen = { laneIdx: fallbackIdx, dist: d, sp: sampleLaneAt(lane, d), parentId: lane.parentId };
      }

      usedEdges.add(chosen.parentId);
      slots.push(chosen);
    }

    return slots;
  }

  function makeCarEntry(index, slot) {
    const spec = pickWeightedTrafficSpec();
    const id = `traffic_${index + 1}`;
    const laneIdx = slot ? slot.laneIdx : 0;
    const lane = lanes[laneIdx];
    const startDist = slot ? slot.dist : 0;
    const sp = slot ? slot.sp : { x: 11 + index * 1.4, y: 7, heading: 0 };
    const speed = getLaneCruiseSpeed(lane, spec);

    metaMap.set(id, {
      laneIdx,
      dist: startDist,
      speed,
      citySpeed: spec.citySpeed,
      highwaySpeed: spec.highwaySpeed,
      plannedLink: null,
      activeTurn: null,
      junctionWaitTimer: 0,
      maxJunctionWait: 3.7 + (index % 5) * 0.14, // ~4.0 s anti-deadlock timeout
      turnBlinkTimer: 0,
      turnBlinkDir: 0,
      honkCooldown: 3 + Math.random() * 6,
    });

    return {
      id,
      kind: spec.kind,
      wx: sp.x,
      wy: sp.y,
      heading: sp.heading,
      speed,
      isBraking: false,
      color: spec.color,
      bodyColor: spec.bodyColor,
      accentColor: spec.accentColor,
      variantIndex: spec.variantIndex,
      vehicleId: spec.vehicleId,
      vehicleIdForHijack: spec.vehicleIdForHijack,
      vehicleLengthM: spec.vehicleLengthM,
      vehicleWidthM: spec.vehicleWidthM,
      bubbleText: null,
      honkTimer: 0,
      blinker: 0,
    };
  }

  function init(count = 14) {
    metaMap.clear();
    simTimeSec = 0;
    const n = Math.max(0, Math.min(36, Number(count) || 14));
    const slots = chooseSpacedSpawnSlots(n);
    const arr = [];
    for (let i = 0; i < n; i++) {
      arr.push(makeCarEntry(i, slots[i]));
    }
    lastArray = arr;
    return arr;
  }

  function ensureMetaForCar(car, index) {
    let m = metaMap.get(car.id);
    if (m && lanes[m.laneIdx]) return m;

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
    const validId = resolveValidVehicleId(car.vehicleId || car.vehicleIdForHijack, null);
    const regSpec = validId ? VEHICLE_REGISTRY[validId] : null;
    const spec = regSpec || pickWeightedTrafficSpec();
    if (!regSpec) {
      car.vehicleId = spec.vehicleId;
      car.vehicleIdForHijack = spec.vehicleIdForHijack;
      car.kind = spec.kind;
      car.color = spec.color;
      car.bodyColor = spec.bodyColor;
      car.accentColor = spec.accentColor;
      car.variantIndex = spec.variantIndex;
      car.vehicleLengthM = spec.vehicleLengthM;
      car.vehicleWidthM = spec.vehicleWidthM;
    } else {
      car.vehicleId = regSpec.id;
      car.vehicleIdForHijack = regSpec.id;
      if (!Number.isFinite(car.vehicleLengthM)) car.vehicleLengthM = regSpec.targetLength;
      if (!Number.isFinite(car.vehicleWidthM)) car.vehicleWidthM = regSpec.targetWidth;
    }
    m = {
      laneIdx: bestLaneIdx,
      dist: bestS,
      speed: Number(car.speed) || spec.citySpeed,
      citySpeed: spec.citySpeed,
      highwaySpeed: spec.highwaySpeed,
      plannedLink: null,
      activeTurn: null,
      junctionWaitTimer: 0,
      maxJunctionWait: 3.7 + (index % 5) * 0.14,
      turnBlinkTimer: 0,
      turnBlinkDir: 0,
      honkCooldown: 3 + Math.random() * 6,
    };
    metaMap.set(car.id, m);
    return m;
  }

  function relocateNear(car, px = 12, py = 7) {
    if (!car || lanes.length === 0) return;
    let best = null;
    for (let tries = 0; tries < 36; tries++) {
      const laneIdx = Math.floor(Math.random() * lanes.length);
      const lane = lanes[laneIdx];
      if (lane.length < 1.0) continue;
      const dist = 0.35 + Math.random() * Math.max(0.2, lane.length - 0.7);
      const sp = sampleLaneAt(lane, dist);
      const dPlayer = Math.hypot(sp.x - px, sp.y - py);
      let clearOfPeers = true;
      for (let k = 0; k < lastArray.length; k++) {
        const peer = lastArray[k];
        if (!peer || peer === car) continue;
        if (Math.hypot(sp.x - (peer.wx ?? 0), sp.y - (peer.wy ?? 0)) < 1.65) {
          clearOfPeers = false;
          break;
        }
      }
      if (!clearOfPeers) continue;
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
    const nextSpec = pickWeightedTrafficSpec();
    car.kind = nextSpec.kind;
    car.color = nextSpec.color;
    car.bodyColor = nextSpec.bodyColor;
    car.accentColor = nextSpec.accentColor;
    car.variantIndex = nextSpec.variantIndex;
    car.vehicleId = nextSpec.vehicleId;
    car.vehicleIdForHijack = nextSpec.vehicleIdForHijack;
    car.vehicleLengthM = nextSpec.vehicleLengthM;
    car.vehicleWidthM = nextSpec.vehicleWidthM;
    car.wx = best.sp.x;
    car.wy = best.sp.y;
    car.heading = best.sp.heading;
    car.bubbleText = null;
    car.honkTimer = 0;
    car.blinker = 0;
    car.isBraking = false;
    const m = ensureMetaForCar(car, 0);
    m.laneIdx = best.laneIdx;
    m.dist = best.dist;
    m.citySpeed = nextSpec.citySpeed;
    m.highwaySpeed = nextSpec.highwaySpeed;
    m.plannedLink = null;
    m.activeTurn = null;
    m.junctionWaitTimer = 0;
    m.speed = getLaneCruiseSpeed(lanes[best.laneIdx], m);
    car.speed = m.speed;
  }

  /**
   * Computes exact forward arc-length gap from car `i` to car `j` across same-lane,
   * active cubic-Bézier turns, and up to 2 connected `nextLink` hops (up to 2.8u ahead).
   */
  function computeForwardArcGap(i, mI, j, mJ) {
    const laneI = lanes[mI.laneIdx];
    if (!laneI) return Infinity;

    // Effective lane positions of car J (can straddle fromLane -> toLane during an activeTurn)
    const jPositions = [];
    if (mJ.activeTurn) {
      jPositions.push({
        laneIdx: mJ.activeTurn.fromLaneIdx,
        dist: mJ.activeTurn.entryDist + mJ.activeTurn.s,
      });
      jPositions.push({
        laneIdx: mJ.activeTurn.toLaneIdx,
        dist: mJ.activeTurn.exitDist - (mJ.activeTurn.curve.length - mJ.activeTurn.s),
      });
    } else {
      jPositions.push({ laneIdx: mJ.laneIdx, dist: mJ.dist });
    }

    let bestGap = Infinity;

    if (mI.activeTurn) {
      const at = mI.activeTurn;
      const remTurn = Math.max(0, at.curve.length - at.s);

      // 1) Both inside turns from same lane or into same target lane
      if (mJ.activeTurn) {
        if (mJ.activeTurn.fromLaneIdx === at.fromLaneIdx) {
          const diff = mJ.activeTurn.s - at.s;
          if (diff > 0.001 || (Math.abs(diff) <= 0.001 && j < i)) {
            bestGap = Math.min(bestGap, Math.max(0.02, diff));
          }
        }
        if (mJ.activeTurn.toLaneIdx === at.toLaneIdx) {
          const remJ = Math.max(0, mJ.activeTurn.curve.length - mJ.activeTurn.s);
          const diff = remTurn - remJ;
          if (diff > 0.02) bestGap = Math.min(bestGap, diff);
        }
      }

      // 2) Car J ahead on target outgoing lane `at.toLaneIdx`
      const toLane = lanes[at.toLaneIdx];
      for (const jp of jPositions) {
        if (jp.laneIdx === at.toLaneIdx && jp.dist >= at.exitDist - 0.35) {
          const g = remTurn + (jp.dist - at.exitDist);
          if (g > 0 && g <= ARC_LOOKAHEAD_DIST) bestGap = Math.min(bestGap, g);
        }
      }

      // 3) Second hop past short outgoing lane
      if (toLane && !toLane.closed && remTurn + (toLane.length - at.exitDist) < ARC_LOOKAHEAD_DIST) {
        const baseToEnd = remTurn + Math.max(0, toLane.length - at.exitDist);
        for (const nl of toLane.nextLinks) {
          if (nl.isOpposite) continue;
          const hopStart = nl.exitDist ?? nl.startDist ?? 0;
          const curveLen = nl.turnCurve ? nl.turnCurve.length : 0;
          for (const jp of jPositions) {
            if (jp.laneIdx === nl.laneIdx && jp.dist >= hopStart - 0.25) {
              const g = baseToEnd + curveLen + (jp.dist - hopStart);
              if (g > 0 && g <= ARC_LOOKAHEAD_DIST) bestGap = Math.min(bestGap, g);
            }
          }
        }
      }

      return bestGap;
    }

    // Car I is on regular lane `mI.laneIdx` at `mI.dist`
    for (const jp of jPositions) {
      if (jp.laneIdx === mI.laneIdx) {
        if (laneI.closed) {
          const dArc = ((jp.dist - mI.dist) % laneI.length + laneI.length) % laneI.length;
          if (dArc > 0.001 && dArc < Math.min(ARC_LOOKAHEAD_DIST, laneI.length * 0.65)) {
            bestGap = Math.min(bestGap, dArc);
          }
        } else {
          const dArc = jp.dist - mI.dist;
          if (dArc > 0.001 || (Math.abs(dArc) <= 0.001 && j < i)) {
            const g = Math.max(0.01, dArc);
            if (g <= ARC_LOOKAHEAD_DIST) bestGap = Math.min(bestGap, g);
          }
        }
      }
    }

    // Lookahead across connected `nextLink` (and 2nd hop if next lane is short)
    if (!laneI.closed) {
      const linksToCheck = mI.plannedLink ? [mI.plannedLink] : laneI.nextLinks;
      for (const link of linksToCheck) {
        if (!link || link.isOpposite) continue;
        const entryOnCur = link.entryDist ?? laneI.length;
        const remCur = Math.max(0, entryOnCur - mI.dist);
        const turnLen = link.turnCurve ? link.turnCurve.length : 0;
        const distToNext = remCur + turnLen;
        if (distToNext > ARC_LOOKAHEAD_DIST) continue;

        const nextStart = link.exitDist ?? link.startDist ?? 0;
        for (const jp of jPositions) {
          if (jp.laneIdx === link.laneIdx && jp.dist >= nextStart - 0.35) {
            const g = distToNext + (jp.dist - nextStart);
            if (g > 0.02 && g <= ARC_LOOKAHEAD_DIST) {
              bestGap = Math.min(bestGap, g);
            }
          }
        }

        const nextLane = lanes[link.laneIdx];
        if (nextLane && !nextLane.closed) {
          const nextEntryEnd = Math.max(0, nextLane.length - 0.2 - nextStart);
          const distAfterNext = distToNext + nextEntryEnd;
          if (distAfterNext < ARC_LOOKAHEAD_DIST) {
            for (const nl2 of nextLane.nextLinks) {
              if (nl2.isOpposite) continue;
              const s2 = nl2.exitDist ?? nl2.startDist ?? 0;
              const t2 = nl2.turnCurve ? nl2.turnCurve.length : 0;
              for (const jp of jPositions) {
                if (jp.laneIdx === nl2.laneIdx && jp.dist >= s2 - 0.25) {
                  const g2 = distAfterNext + t2 + (jp.dist - s2);
                  if (g2 > 0.02 && g2 <= ARC_LOOKAHEAD_DIST) {
                    bestGap = Math.min(bestGap, g2);
                  }
                }
              }
            }
          }
        }
      }
    }

    return bestGap;
  }

  function getActiveRailCrossings(nowSec) {
    if (!railTracker || railTracker.crossings.length === 0) return [];
    // Matches live 3D S-Bahn ping-pong loop speed in `splineRoadsAndRail3D.js` (`(tSec * 0.055) % 2`)
    const cycle = (nowSec * 0.055) % 2;
    const u = cycle < 1 ? cycle : 2 - cycle;
    const s = Math.max(0.8, Math.min(railTracker.totalLength - 0.8, u * railTracker.totalLength));
    const trainSample = samplePolylineAt(
      railTracker.pts,
      railTracker.cum,
      railTracker.totalLength,
      s,
      railTracker.closed
    );

    const active = [];
    for (let i = 0; i < railTracker.crossings.length; i++) {
      const rc = railTracker.crossings[i];
      const dTrain = Math.hypot(trainSample.x - rc.x, trainSample.y - rc.y);
      if (dTrain <= 2.6) {
        active.push(rc);
      }
    }
    return active;
  }

  function step(dt, playerWx, playerWy, playerSpeed = 0, existingTrafficArray = null) {
    const list = Array.isArray(existingTrafficArray) ? existingTrafficArray : lastArray;
    if (!list || list.length === 0 || lanes.length === 0) return list;
    const stepDt = Math.min(0.05, Math.max(0.001, Number(dt) || 0.016));
    const hasPlayer = Number.isFinite(playerWx) && Number.isFinite(playerWy);

    simTimeSec += stepDt;
    const liveClockSec =
      typeof window !== 'undefined' && typeof performance !== 'undefined'
        ? performance.now() * 0.001
        : simTimeSec;
    const activeCrossings = getActiveRailCrossings(liveClockSec);

    // Ensure metadata & pre-choose upcoming `plannedLink` + early blinkers before scanning
    const metas = new Array(list.length);
    for (let i = 0; i < list.length; i++) {
      const car = list[i];
      if (!car) continue;
      if (!car.color && car.bodyColor) car.color = car.bodyColor;
      if (!car.bodyColor && car.color) car.bodyColor = car.color;
      const m = ensureMetaForCar(car, i);
      metas[i] = m;

      const lane = lanes[m.laneIdx];
      if (!lane) continue;

      if (!m.activeTurn && !lane.closed) {
        const rem = lane.length - m.dist;
        if (rem <= ARC_LOOKAHEAD_DIST && !m.plannedLink) {
          m.plannedLink = pickNextLink(lane);
        }
        if (rem <= 1.60 && m.plannedLink) {
          const turnDir =
            Math.abs(m.plannedLink.signedTurnAngle) > 0.32
              ? m.plannedLink.signedTurnAngle > 0
                ? 1
                : -1
              : 0;
          if (turnDir !== 0) {
            m.turnBlinkDir = turnDir;
            m.turnBlinkTimer = Math.max(m.turnBlinkTimer, 0.55);
          }
        }
      }
    }

    for (let i = 0; i < list.length; i++) {
      const car = list[i];
      const m = metas[i];
      if (!car || !m) continue;
      let lane = lanes[m.laneIdx];
      if (!lane) continue;

      // Update honk & blinker timers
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

      const curSample = m.activeTurn
        ? evalCubicBezierSample(
            m.activeTurn.curve,
            m.activeTurn.s / Math.max(1e-5, m.activeTurn.curve.length)
          )
        : sampleLaneAt(lane, m.dist);

      const cx = typeof car.wx === 'number' ? car.wx : curSample.x;
      const cy = typeof car.wy === 'number' ? car.wy : curSample.y;
      const carHeading = typeof car.heading === 'number' ? car.heading : curSample.heading;
      const fwdX = Math.cos(carHeading);
      const fwdY = Math.sin(carHeading);

      const activeLaneForSpeed = m.activeTurn ? lanes[m.activeTurn.toLaneIdx] || lane : lane;
      let cruiseSpeed = getLaneCruiseSpeed(activeLaneForSpeed, m);
      if (m.activeTurn) {
        // Gentle cornering speed moderation inside curved intersection turns
        cruiseSpeed *= 0.84;
      }

      let targetSpeed = cruiseSpeed;
      let minGap = Infinity;
      let leadSpeed = null;
      let minLeadArcGap = Infinity;
      let hardStopMaxDist = Infinity;
      let playerAhead = false;

      const isTurningOrMerging =
        Boolean(m.activeTurn) ||
        car.blinker !== 0 ||
        (!lane.closed && lane.length - m.dist < 1.15);
      const lateralCorridor = isTurningOrMerging ? 0.72 : 0.46;

      // -----------------------------------------------------------------------
      // 1) FULL FORWARD OBSTACLE SCAN ACROSS ALL OTHER VEHICLES (NO early break!)
      // -----------------------------------------------------------------------
      let myHardMinGap = HARD_MIN_CAR_GAP;
      let myStandstillGap = STANDSTILL_CAR_GAP;
      let myStopTargetGap = STOP_TARGET_GAP;
      for (let j = 0; j < list.length; j++) {
        if (i === j) continue;
        const other = list[j];
        const mJ = metas[j];
        if (!other || !mJ) continue;

        const pHard = pairMinGap(car, other, 0.43);
        const pStop = pHard + 0.08;
        const pStand = pHard + 0.04;
        const pGapShift = pStop - STOP_TARGET_GAP;

        // 1a) Same-lane & connected nextLink arc-length lookahead
        const arcGap = computeForwardArcGap(i, m, j, mJ);
        if (arcGap < minLeadArcGap) {
          minLeadArcGap = arcGap;
          myHardMinGap = pHard;
        }
        if (arcGap - pGapShift < minGap) {
          minGap = arcGap - pGapShift;
          leadSpeed = other.speed ?? mJ.speed ?? 0;
          myStandstillGap = pStand;
          myStopTargetGap = pStop;
        }

        // 1b) 2D oriented bounding corridor scan (`along > -0.10 && along < 2.85`)
        const ox = other.wx ?? 0;
        const oy = other.wy ?? 0;
        const dx = ox - cx;
        const dy = oy - cy;
        const euclid = Math.hypot(dx, dy);
        if (euclid > 3.05) continue;

        const along = dx * fwdX + dy * fwdY;
        const lateral = Math.abs(-dx * fwdY + dy * fwdX);
        if (along <= -0.10 || along >= 2.85 || lateral >= lateralCorridor) continue;

        const otherHeading = other.heading ?? 0;
        const headingCos = Math.cos(otherHeading - carHeading);

        // Ignore oncoming cars passing safely in their own opposite right-hand lane
        const isSafeOncomingPass =
          headingCos < -0.58 &&
          lateral >= 0.25 &&
          !m.activeTurn &&
          !mJ.activeTurn &&
          car.blinker >= 0;
        if (isSafeOncomingPass) continue;

        // Asymmetric tie-breaker when nearly side-by-side (`-0.10 < along <= 0.14`) so only trailing car yields
        const oFwdX = Math.cos(otherHeading);
        const oFwdY = Math.sin(otherHeading);
        const myAlongFromOther = -dx * oFwdX - dy * oFwdY;
        const otherIsLead =
          along > 0.14 ||
          myAlongFromOther < -0.12 ||
          (Math.abs(along - myAlongFromOther) <= 0.26 && j < i);
        if (!otherIsLead) continue;

        const effectiveGap = lateral < 0.28 ? Math.max(0.05, along) : euclid;
        if (effectiveGap - pGapShift < minGap) {
          minGap = effectiveGap - pGapShift;
          leadSpeed = other.speed ?? mJ.speed ?? 0;
          myStandstillGap = pStand;
          myStopTargetGap = pStop;
        }
        if (effectiveGap < minLeadArcGap && along > 0.02) {
          minLeadArcGap = effectiveGap;
          myHardMinGap = Math.max(myHardMinGap, pHard);
        }
      }

      // -----------------------------------------------------------------------
      // 2) PLAYER CLEARANCE CHECK (min clearance 1.05u, progressive slowdown at 2.3u)
      // -----------------------------------------------------------------------
      if (hasPlayer) {
        const dxP = playerWx - cx;
        const dyP = playerWy - cy;
        const alongP = dxP * fwdX + dyP * fwdY;
        const lateralP = Math.abs(-dxP * fwdY + dyP * fwdX);
        if (alongP > -0.12 && alongP < 2.32 && lateralP < 0.62) {
          playerAhead = true;
          // Shift player distance so 1.05u maps to STOP_TARGET_GAP (0.96u)
          const mappedPlayerGap = Math.max(0.05, alongP - (1.05 - STOP_TARGET_GAP));
          if (mappedPlayerGap < minGap) {
            minGap = mappedPlayerGap;
            leadSpeed = Math.max(0, playerSpeed);
          }
          if (alongP <= 1.05) {
            targetSpeed = 0;
            if (!m.activeTurn) hardStopMaxDist = Math.min(hardStopMaxDist, m.dist);
          } else {
            const tP = (alongP - 1.05) / (2.30 - 1.05);
            targetSpeed = Math.min(targetSpeed, cruiseSpeed * tP * tP);
          }
          if (m.honkCooldown <= 0 && (playerSpeed < 0.25 || alongP < 1.25)) {
            car.honkTimer = 1.65;
            car.bubbleText = HONK_QUIPS[Math.floor(Math.random() * HONK_QUIPS.length)];
            m.honkCooldown = 6.5 + Math.random() * 5.0;
          }
        }
      }

      // -----------------------------------------------------------------------
      // 3) ACTIVE S-BAHN LEVEL CROSSINGS (`blueprint.railCrossings`)
      //    When S-Bahn is within 2.6u of a crossing, cars within 1.8u stop cleanly at dist >= 0.85u!
      // -----------------------------------------------------------------------
      if (activeCrossings.length > 0 && !m.activeTurn) {
        for (let k = 0; k < activeCrossings.length; k++) {
          const rc = activeCrossings[k];
          if (rc.roadId && lane.roadId && rc.roadId !== lane.roadId) continue;
          const dxR = rc.x - cx;
          const dyR = rc.y - cy;
          const dXing = Math.hypot(dxR, dyR);
          if (dXing > 1.85) continue;
          const alongR = dxR * fwdX + dyR * fwdY;
          const latR = Math.abs(-dxR * fwdY + dyR * fwdX);
          // Only stop cars approaching the barrier (cars already on tracks < 0.45u clear out safely!)
          if (alongR >= 0.45 && latR < 0.68) {
            const distToBarrier = Math.max(0, alongR - 0.86);
            const virtualGap = STOP_TARGET_GAP + distToBarrier;
            if (virtualGap < minGap) {
              minGap = virtualGap;
              leadSpeed = 0;
            }
            hardStopMaxDist = Math.min(hardStopMaxDist, m.dist + distToBarrier);
          }
        }
      }

      // -----------------------------------------------------------------------
      // 4) INTERSECTION PRIORITY, RECHTS-VOR-LINKS & CONFLICT YIELDING (Phase 6.2)
      // -----------------------------------------------------------------------
      const node = lane.toNode;
      const isMultiArmApproach =
        !m.activeTurn &&
        !lane.closed &&
        Boolean(node) &&
        (node.degree ?? 0) >= 3 &&
        m.dist >= lane.length - 1.15 &&
        m.dist <= lane.length - 0.22;

      if (isMultiArmApproach) {
        const stopDist = Math.max(0.15, lane.length - 0.52);
        const nx = node.x;
        const ny = node.y;
        const inSample = lane.endDir;
        // Right-hand unit normal in (x right, y down) coords is (-ty, tx)
        const rightX = -inSample.ty;
        const rightY = inSample.tx;
        const myTurnAngle = m.plannedLink?.signedTurnAngle ?? 0;
        const iAmTurningLeft = myTurnAngle < -0.32;

        let hasPriorityConflict = false;

        for (let j = 0; j < list.length; j++) {
          if (i === j) continue;
          const other = list[j];
          const mJ = metas[j];
          if (!other || !mJ) continue;
          if (!mJ.activeTurn && mJ.laneIdx === m.laneIdx) continue; // handled by same-lane lookahead

          const ox = other.wx ?? 0;
          const oy = other.wy ?? 0;
          const dOtherNode = Math.hypot(ox - nx, oy - ny);
          if (dOtherNode > 1.55) continue;

          const otherLane = lanes[mJ.laneIdx];
          if (!otherLane) continue;

          // Case A: Other vehicle is actively committed inside the junction turn / box (< 0.95u of node)
          const otherStopDist = Math.max(0.15, otherLane.length - 0.46);
          const otherCommittedInBox =
            dOtherNode < 0.95 &&
            (mJ.activeTurn?.nodeId === node.id ||
              (otherLane.to === node.id && !mJ.activeTurn && mJ.dist > otherStopDist) ||
              (otherLane.from === node.id && !mJ.activeTurn && mJ.dist < 0.45));

          if (otherCommittedInBox) {
            hasPriorityConflict = true;
            break;
          }

          // Case B: Other vehicle is approaching the SAME junction node within 1.4u
          const otherApproachingSameNode =
            !mJ.activeTurn &&
            otherLane.to === node.id &&
            otherLane.length - mJ.dist <= 1.40;

          if (otherApproachingSameNode) {
            const pI = lane.priority;
            const pJ = otherLane.priority;

            if (pJ > pI) {
              // Yield to higher-priority road (e.g. roundabout/ring > boulevard > street > cobble/country/sand)
              hasPriorityConflict = true;
              break;
            }

            if (pJ === pI) {
              const armVx = (ox - nx) / Math.max(0.05, dOtherNode);
              const armVy = (oy - ny) / Math.max(0.05, dOtherNode);
              const rightDot = armVx * rightX + armVy * rightY;
              const frontDot = armVx * inSample.tx + armVy * inSample.ty;

              // Rechts vor links: other car approaches from our right-hand side!
              if (rightDot > 0.35) {
                hasPriorityConflict = true;
                break;
              }

              // Left-turner yields to oncoming straight / right-turning vehicle on equal-priority road
              const otherTurningLeft = (mJ.plannedLink?.signedTurnAngle ?? 0) < -0.32;
              if (iAmTurningLeft && frontDot > 0.55 && (!otherTurningLeft || j < i)) {
                hasPriorityConflict = true;
                break;
              }
            }
          }
        }

        if (hasPriorityConflict && m.dist <= stopDist + 0.10) {
          m.junctionWaitTimer += stepDt;
          // 4.0 s max-wait anti-deadlock timeout (only release if immediate bumper ahead is clear!)
          if (m.junctionWaitTimer < m.maxJunctionWait || minGap < 1.12) {
            const distToStopBar = Math.max(0, stopDist - m.dist);
            const stopVirtualGap = STOP_TARGET_GAP + distToStopBar;
            if (stopVirtualGap < minGap) {
              minGap = stopVirtualGap;
              leadSpeed = 0;
            }
            hardStopMaxDist = Math.min(hardStopMaxDist, stopDist);
          }
        } else if (!hasPriorityConflict) {
          m.junctionWaitTimer = Math.max(0, m.junctionWaitTimer - stepDt * 2.0);
        }
      } else {
        m.junctionWaitTimer = 0;
      }

      // -----------------------------------------------------------------------
      // 5) IDM PROGRESSIVE BRAKING + HARD NON-CLIPPING SEPARATION GUARD
      // -----------------------------------------------------------------------
      if (minGap <= STOP_TARGET_GAP) {
        targetSpeed = 0;
      } else if (minGap < SLOWDOWN_START_GAP) {
        const u = (minGap - STOP_TARGET_GAP) / (SLOWDOWN_START_GAP - STOP_TARGET_GAP);
        const smooth = u * u * (3 - 2 * u);
        let allowed = cruiseSpeed * smooth;
        if (leadSpeed !== null && minGap < 1.75) {
          allowed = Math.min(allowed, leadSpeed * u + cruiseSpeed * smooth * 0.32);
        }
        targetSpeed = Math.min(targetSpeed, Math.max(0, allowed));
      }

      // Smooth acceleration vs strong progressive braking (9.5 u/s^2 when gap < 1.25u!)
      if (m.speed < targetSpeed) {
        const accel = 1.75;
        m.speed = Math.min(targetSpeed, m.speed + accel * stepDt);
      } else if (m.speed > targetSpeed) {
        const decel = minGap < STRONG_BRAKE_GAP ? 9.5 : minGap < 1.85 ? 6.2 : 3.4;
        m.speed = Math.max(targetSpeed, m.speed - decel * stepDt);
      }

      // Clamp advancement so a car can NEVER advance closer than myHardMinGap behind a leading car!
      let stepAdvance = m.speed * stepDt;
      if (minLeadArcGap < Infinity) {
        const maxLeadAdv = Math.max(0, minLeadArcGap - myHardMinGap);
        if (stepAdvance > maxLeadAdv) {
          stepAdvance = maxLeadAdv;
          m.speed = Math.min(m.speed, stepAdvance / stepDt);
        }
      }
      if (!m.activeTurn && hardStopMaxDist < Infinity) {
        const maxStopAdv = Math.max(0, hardStopMaxDist - m.dist);
        if (stepAdvance > maxStopAdv) {
          stepAdvance = maxStopAdv;
          m.speed = Math.min(m.speed, stepAdvance / stepDt);
        }
      }
      if (minGap <= STOP_TARGET_GAP && m.speed < 0.06) {
        stepAdvance = 0;
        m.speed = 0;
      }

      // -----------------------------------------------------------------------
      // 6) ADVANCE ALONG LANE OR SMOOTH CUBIC-BÉZIER JUNCTION TURN (`m.activeTurn`)
      // -----------------------------------------------------------------------
      const prevDist = m.dist;
      const prevTurnS = m.activeTurn ? m.activeTurn.s : 0;
      const prevLaneIdx = m.laneIdx;
      const prevActiveTurn = m.activeTurn ? { ...m.activeTurn } : null;

      if (m.activeTurn) {
        m.activeTurn.s += stepAdvance;
        const cLen = Math.max(1e-5, m.activeTurn.curve.length);
        m.activeTurn.t = Math.min(1, m.activeTurn.s / cLen);

        if (m.activeTurn.s >= cLen) {
          const overflow = m.activeTurn.s - cLen;
          m.laneIdx = m.activeTurn.toLaneIdx;
          lane = lanes[m.laneIdx];
          m.dist = Math.min(Math.max(0.02, lane.length - 0.08), m.activeTurn.exitDist + overflow);
          m.activeTurn = null;
          m.plannedLink = null;
          m.junctionWaitTimer = 0;
        }
      } else {
        m.dist += stepAdvance;

        if (lane.closed) {
          if (m.dist >= lane.length) m.dist -= lane.length;
        } else {
          const link = m.plannedLink || (lane.length - m.dist <= 0.45 ? pickNextLink(lane) : null);
          const triggerDist = link?.turnCurve ? link.entryDist : lane.length - 0.10;

          if (m.dist >= triggerDist) {
            const chosenLink = link || pickNextLink(lane);
            if (chosenLink && lanes[chosenLink.laneIdx]) {
              const nextLane = lanes[chosenLink.laneIdx];
              const deltaH = chosenLink.signedTurnAngle ?? 0;
              if (Math.abs(deltaH) > 0.32) {
                m.turnBlinkDir = deltaH > 0 ? 1 : -1;
                m.turnBlinkTimer = Math.max(m.turnBlinkTimer, 0.95);
                car.blinker = m.turnBlinkDir;
              }

              if (chosenLink.turnCurve && chosenLink.turnCurve.length >= 0.05) {
                const overflow = Math.max(0, m.dist - triggerDist);
                m.activeTurn = {
                  nodeId: chosenLink.turnCurve.nodeId ?? lane.to ?? null,
                  fromLaneIdx: m.laneIdx,
                  toLaneIdx: chosenLink.laneIdx,
                  entryDist: triggerDist,
                  exitDist: chosenLink.exitDist,
                  curve: chosenLink.turnCurve,
                  s: Math.min(chosenLink.turnCurve.length * 0.98, overflow),
                  t: Math.min(0.98, overflow / chosenLink.turnCurve.length),
                };
                m.plannedLink = null;
                m.junctionWaitTimer = 0;
              } else {
                const overflow = Math.max(0, m.dist - triggerDist);
                m.laneIdx = chosenLink.laneIdx;
                lane = nextLane;
                m.dist = Math.max(
                  0.04,
                  Math.min(nextLane.length - 0.15, (chosenLink.startDist || 0) + overflow)
                );
                m.plannedLink = null;
                m.junctionWaitTimer = 0;
              }
            } else {
              // Dead-end fallback: reverse cleanly onto return lane only if entrance is clear
              const rev = lanes.findIndex((l) => l.parentId === lane.parentId && l !== lane);
              if (rev >= 0) {
                m.laneIdx = rev;
                m.dist = 0.08;
                lane = lanes[rev];
                m.plannedLink = null;
              } else {
                m.dist = 0.05;
                m.plannedLink = null;
              }
            }
          }
        }
      }

      // Sample new pose from active cubic-Bézier turn curve or directed lane
      let posSample;
      let targetHeading;
      if (m.activeTurn) {
        const cLen = Math.max(1e-5, m.activeTurn.curve.length);
        const tNow = Math.max(0, Math.min(1, m.activeTurn.s / cLen));
        posSample = evalCubicBezierSample(m.activeTurn.curve, tNow);
        const lookS = evalCubicBezierSample(
          m.activeTurn.curve,
          Math.min(1, (m.activeTurn.s + 0.24) / cLen)
        );
        targetHeading =
          Math.hypot(lookS.x - posSample.x, lookS.y - posSample.y) > 0.02
            ? Math.atan2(lookS.y - posSample.y, lookS.x - posSample.x)
            : posSample.heading;
      } else {
        lane = lanes[m.laneIdx];
        posSample = sampleLaneAt(lane, m.dist);
        const lookDist = lane.closed
          ? m.dist + 0.32
          : Math.min(lane.length, m.dist + 0.32);
        const lookSample = sampleLaneAt(lane, lookDist);
        targetHeading =
          Math.hypot(lookSample.x - posSample.x, lookSample.y - posSample.y) > 0.02
            ? Math.atan2(lookSample.y - posSample.y, lookSample.x - posSample.x)
            : posSample.heading;
      }

      // Final 2D non-clipping guard before committing `(wx, wy)`:
      // Never allow forward motion to reduce Euclidean gap below pairMinGap to any non-oncoming car!
      let blockedBy2DGuard = false;
      if (stepAdvance > 0) {
        for (let j = 0; j < list.length; j++) {
          if (i === j) continue;
          const other = list[j];
          if (!other) continue;
          const ox = other.wx ?? 0;
          const oy = other.wy ?? 0;
          const nextD = Math.hypot(ox - posSample.x, oy - posSample.y);
          if (nextD >= pairMinGap(car, other, 0.43)) continue;

          const prevD = Math.hypot(ox - cx, oy - cy);
          if (nextD >= prevD - 1e-5) continue; // moving away, allow separation!

          const otherH = other.heading ?? 0;
          const hCos = Math.cos(otherH - targetHeading);
          const lat = Math.abs(-(ox - posSample.x) * Math.sin(targetHeading) + (oy - posSample.y) * Math.cos(targetHeading));
          if (hCos < -0.58 && lat >= 0.25 && !m.activeTurn && !metas[j]?.activeTurn) {
            continue; // opposite lane passing side-by-side
          }

          const alongNext =
            (ox - posSample.x) * Math.cos(targetHeading) +
            (oy - posSample.y) * Math.sin(targetHeading);
          if (alongNext > -0.15) {
            blockedBy2DGuard = true;
            break;
          }
        }
      }

      if (blockedBy2DGuard) {
        m.laneIdx = prevLaneIdx;
        m.dist = prevDist;
        if (prevActiveTurn) {
          m.activeTurn = prevActiveTurn;
          m.activeTurn.s = prevTurnS;
        } else {
          m.activeTurn = null;
        }
        m.speed = 0;
        posSample = m.activeTurn
          ? evalCubicBezierSample(
              m.activeTurn.curve,
              m.activeTurn.s / Math.max(1e-5, m.activeTurn.curve.length)
            )
          : sampleLaneAt(lanes[m.laneIdx], m.dist);
      }

      // Tightly track the right-hand lane / cubic-Bézier turn spline without cutting corners
      if (
        typeof car.wx !== 'number' ||
        typeof car.wy !== 'number' ||
        Math.hypot(posSample.x - car.wx, posSample.y - car.wy) > 2.4
      ) {
        car.wx = posSample.x;
        car.wy = posSample.y;
        car.heading = posSample.heading;
      } else {
        const pull = Math.min(1, stepDt * (playerAhead ? 12.0 : 20.0));
        car.wx += (posSample.x - car.wx) * pull;
        car.wy += (posSample.y - car.wy) * pull;
        car.heading = lerpAngle(car.heading ?? posSample.heading, targetHeading, Math.min(1, stepDt * 11.5));
      }

      car.speed = m.speed;
      car.isBraking = targetSpeed < m.speed - 0.12 || m.speed < 0.08;
    }

    return list;
  }

  return {
    init,
    step,
    relocateNear,
  };
}
