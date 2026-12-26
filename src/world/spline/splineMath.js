// Project Love Fighter v3.5.0 – Spline, Polygon & OBB Math Utilities
// Clean ES module with zero external dependencies.

export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(edge0, edge1, x) {
  if (edge0 === edge1) return x >= edge1 ? 1 : 0;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function normalizeAngle(a) {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

export function dist2D(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function makeSeededRng(seed = 20260350) {
  let s = (seed >>> 0) || 1;
  return function rng() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function toPt(p) {
  if (Array.isArray(p)) return { x: Number(p[0]) || 0, y: Number(p[1]) || 0 };
  return { x: Number(p?.x) || 0, y: Number(p?.y) || 0 };
}

function normalizePts(pts) {
  return Array.isArray(pts) ? pts.map(toPt) : [];
}

/**
 * Evaluate a Catmull-Rom spline in 2D at normalized parameter t in [0, 1].
 * Accepts control points as [[x,y], ...] or [{x,y}, ...].
 */
export function evalCatmullRom2D(pts, t, closed = false) {
  const n = pts.length;
  if (n === 0) return { x: 0, y: 0 };
  if (n === 1) return toPt(pts[0]);

  const tt = closed ? ((t % 1) + 1) % 1 : clamp(t, 0, 1);
  const segCount = closed ? n : n - 1;
  const scaled = tt * segCount;
  const seg = Math.min(segCount - 1, Math.floor(scaled));
  const u = scaled - seg;
  const u2 = u * u;
  const u3 = u2 * u;

  const get = (idx) => {
    if (closed) return toPt(pts[((idx % n) + n) % n]);
    if (idx < 0) return toPt(pts[0]);
    if (idx >= n) return toPt(pts[n - 1]);
    return toPt(pts[idx]);
  };

  const p0 = get(seg - 1);
  const p1 = get(seg);
  const p2 = get(seg + 1);
  const p3 = get(seg + 2);

  const x =
    0.5 *
    (2 * p1.x +
      (-p0.x + p2.x) * u +
      (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * u2 +
      (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * u3);
  const y =
    0.5 *
    (2 * p1.y +
      (-p0.y + p2.y) * u +
      (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * u2 +
      (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * u3);

  return { x, y };
}

/**
 * Evaluate a 2D cubic Bezier curve at parameter t in [0, 1].
 */
export function evalCubicBezier2D(p0, p1, p2, p3, t) {
  const a = toPt(p0);
  const b = toPt(p1);
  const c = toPt(p2);
  const d = toPt(p3);
  const u = clamp(t, 0, 1);
  const mu = 1 - u;
  const mu2 = mu * mu;
  const mu3 = mu2 * mu;
  const u2 = u * u;
  const u3 = u2 * u;
  return {
    x: mu3 * a.x + 3 * mu2 * u * b.x + 3 * mu * u2 * c.x + u3 * d.x,
    y: mu3 * a.y + 3 * mu2 * u * b.y + 3 * mu * u2 * c.y + u3 * d.y,
  };
}

/**
 * Build an arc-length parameterized lookup table from Catmull-Rom control points.
 * Returns { points, lengths, totalLength, tangents, normals, closed }.
 */
export function buildArcLengthTable(pts, { closed = false, samplesPerSeg = 16 } = {}) {
  const ctrl = normalizePts(pts);
  const n = ctrl.length;
  if (n === 0) {
    return { points: [], lengths: [], totalLength: 0, tangents: [], normals: [], closed: !!closed };
  }
  if (n === 1) {
    return {
      points: [{ x: ctrl[0].x, y: ctrl[0].y }],
      lengths: [0],
      totalLength: 0,
      tangents: [{ x: 1, y: 0 }],
      normals: [{ x: 0, y: 1 }],
      closed: !!closed,
    };
  }

  const segCount = closed ? n : n - 1;
  const steps = Math.max(4, Math.round(samplesPerSeg));
  const totalSamples = segCount * steps;
  const points = [];
  for (let i = 0; i <= totalSamples; i++) {
    const t = i / totalSamples;
    points.push(evalCatmullRom2D(ctrl, t, closed));
  }
  if (closed && points.length > 1) {
    points[points.length - 1] = { x: points[0].x, y: points[0].y };
  }

  const lengths = [0];
  let totalLength = 0;
  for (let i = 1; i < points.length; i++) {
    totalLength += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    lengths.push(totalLength);
  }

  const tangents = [];
  const normals = [];
  const last = points.length - 1;
  for (let i = 0; i <= last; i++) {
    const prev = i === 0 ? (closed ? points[last - 1] : points[0]) : points[i - 1];
    const next = i === last ? (closed ? points[1] : points[last]) : points[i + 1];
    let tx = next.x - prev.x;
    let ty = next.y - prev.y;
    const len = Math.hypot(tx, ty);
    if (len > 1e-8) {
      tx /= len;
      ty /= len;
    } else {
      tx = 1;
      ty = 0;
    }
    tangents.push({ x: tx, y: ty });
    normals.push({ x: -ty, y: tx });
  }

  return { points, lengths, totalLength, tangents, normals, closed: !!closed };
}

/**
 * Sample a precomputed arc-length table at distance s.
 * Returns { x, y, tx, ty, nx, ny, angle, s }.
 */
export function sampleByArcLength(table, s) {
  const { points, lengths, totalLength, tangents, normals, closed } = table;
  const n = points.length;
  if (n === 0) {
    return { x: 0, y: 0, tx: 1, ty: 0, nx: 0, ny: 1, angle: 0, s: 0 };
  }
  if (n === 1 || totalLength <= 1e-8) {
    const t = tangents[0] || { x: 1, y: 0 };
    const nm = normals[0] || { x: 0, y: 1 };
    return {
      x: points[0].x,
      y: points[0].y,
      tx: t.x,
      ty: t.y,
      nx: nm.x,
      ny: nm.y,
      angle: Math.atan2(t.y, t.x),
      s: 0,
    };
  }

  const cs = closed ? ((s % totalLength) + totalLength) % totalLength : clamp(s, 0, totalLength);

  // Binary search for segment [lo, lo + 1]
  let lo = 0;
  let hi = n - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (lengths[mid] <= cs) lo = mid;
    else hi = mid;
  }

  const l0 = lengths[lo];
  const l1 = lengths[hi];
  const frac = l1 > l0 + 1e-9 ? (cs - l0) / (l1 - l0) : 0;

  const p0 = points[lo];
  const p1 = points[hi];
  const t0 = tangents[lo];
  const t1 = tangents[hi];

  let tx = lerp(t0.x, t1.x, frac);
  let ty = lerp(t0.y, t1.y, frac);
  const tlen = Math.hypot(tx, ty);
  if (tlen > 1e-8) {
    tx /= tlen;
    ty /= tlen;
  } else {
    tx = t0.x;
    ty = t0.y;
  }

  return {
    x: lerp(p0.x, p1.x, frac),
    y: lerp(p0.y, p1.y, frac),
    tx,
    ty,
    nx: -ty,
    ny: tx,
    angle: Math.atan2(ty, tx),
    s: cs,
  };
}

/**
 * Offset a polyline along its per-vertex normals by a scalar offset.
 */
export function offsetPolyline(points, normals, offset) {
  const n = points.length;
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    const p = toPt(points[i]);
    const nm = normals[i] || { x: 0, y: 1 };
    out[i] = { x: p.x + nm.x * offset, y: p.y + nm.y * offset };
  }
  return out;
}

/**
 * Compute polyline length.
 */
export function polylineLength(points, closed = false) {
  let len = 0;
  for (let i = 1; i < points.length; i++) {
    const a = toPt(points[i - 1]);
    const b = toPt(points[i]);
    len += Math.hypot(b.x - a.x, b.y - a.y);
  }
  if (closed && points.length > 2) {
    const a = toPt(points[points.length - 1]);
    const b = toPt(points[0]);
    len += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return len;
}

/**
 * Project point (x, y) onto the closest segment of a polyline.
 * Returns { dist, x, y, segIndex, t, tx, ty, nx, ny }.
 */
export function projectPointToPolyline(x, y, points) {
  const n = points.length;
  if (n === 0) {
    return { dist: Infinity, x: 0, y: 0, segIndex: 0, t: 0, tx: 1, ty: 0, nx: 0, ny: 1 };
  }
  if (n === 1) {
    const p = toPt(points[0]);
    return {
      dist: Math.hypot(x - p.x, y - p.y),
      x: p.x,
      y: p.y,
      segIndex: 0,
      t: 0,
      tx: 1,
      ty: 0,
      nx: 0,
      ny: 1,
    };
  }

  let bestDistSq = Infinity;
  let best = null;

  for (let i = 0; i < n - 1; i++) {
    const a = toPt(points[i]);
    const b = toPt(points[i + 1]);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    const t = lenSq > 1e-12 ? clamp(((x - a.x) * dx + (y - a.y) * dy) / lenSq, 0, 1) : 0;
    const px = a.x + dx * t;
    const py = a.y + dy * t;
    const dSq = (x - px) * (x - px) + (y - py) * (y - py);
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      const segLen = Math.sqrt(lenSq) || 1;
      const tx = dx / segLen;
      const ty = dy / segLen;
      best = {
        dist: Math.sqrt(dSq),
        x: px,
        y: py,
        segIndex: i,
        t,
        tx,
        ty,
        nx: -ty,
        ny: tx,
      };
    }
  }

  return best;
}

/**
 * Create a cached polygon wrapper with AABB and centroid.
 */
export function createPolygon(pts) {
  const points = normalizePts(pts);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let sx = 0;
  let sy = 0;

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
    sx += p.x;
    sy += p.y;
  }

  const inv = points.length > 0 ? 1 / points.length : 0;
  return {
    points,
    minX,
    maxX,
    minY,
    maxY,
    cx: sx * inv,
    cy: sy * inv,
  };
}

function getPolyPoints(poly) {
  if (!poly) return [];
  if (Array.isArray(poly)) return poly;
  if (Array.isArray(poly.points)) return poly.points;
  return [];
}

/**
 * Ray-casting point-in-polygon check. Works with raw arrays or createPolygon() objects.
 */
export function pointInPolygon(x, y, poly) {
  if (!Array.isArray(poly) && poly && typeof poly.minX === 'number') {
    if (x < poly.minX || x > poly.maxX || y < poly.minY || y > poly.maxY) return false;
  }
  const pts = getPolyPoints(poly);
  const n = pts.length;
  if (n < 3) return false;

  let inside = false;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const pi = Array.isArray(pts[i]) ? { x: pts[i][0], y: pts[i][1] } : pts[i];
    const pj = Array.isArray(pts[j]) ? { x: pts[j][0], y: pts[j][1] } : pts[j];
    const intersects =
      pi.y > y !== pj.y > y && x < ((pj.x - pi.x) * (y - pi.y)) / (pj.y - pi.y + 1e-12) + pi.x;
    if (intersects) inside = !inside;
  }
  return inside;
}

/**
 * Minimum Euclidean distance from (x, y) to the closest edge of a closed polygon.
 */
export function distanceToPolygonEdge(x, y, poly) {
  const pts = getPolyPoints(poly);
  const n = pts.length;
  if (n === 0) return Infinity;
  if (n === 1) {
    const p = toPt(pts[0]);
    return Math.hypot(x - p.x, y - p.y);
  }

  let bestSq = Infinity;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const a = Array.isArray(pts[j]) ? { x: pts[j][0], y: pts[j][1] } : pts[j];
    const b = Array.isArray(pts[i]) ? { x: pts[i][0], y: pts[i][1] } : pts[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    const t = lenSq > 1e-12 ? clamp(((x - a.x) * dx + (y - a.y) * dy) / lenSq, 0, 1) : 0;
    const px = a.x + dx * t;
    const py = a.y + dy * t;
    const dSq = (x - px) * (x - px) + (y - py) * (y - py);
    if (dSq < bestSq) bestSq = dSq;
  }
  return Math.sqrt(bestSq);
}

/**
 * Signed distance to a closed polygon: negative inside, positive outside.
 */
export function signedDistanceToPolygon(x, y, poly) {
  const d = distanceToPolygonEdge(x, y, poly);
  return pointInPolygon(x, y, poly) ? -d : d;
}

/**
 * Create an Oriented Bounding Box matching Three.js Y-up rotation.y = yaw:
 *   local +X (width)  -> u = (cos(yaw), -sin(yaw))
 *   local +Z (depth)  -> v = (sin(yaw),  cos(yaw))  (front door side)
 */
export function createObb(cx, cy, w, d, yaw = 0, meta = {}) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return {
    ...meta,
    cx,
    cy,
    w,
    d,
    hw: w * 0.5,
    hd: d * 0.5,
    yaw,
    cos: c,
    sin: s,
    ux: c,
    uy: -s,
    vx: s,
    vy: c,
  };
}

function getObbAxes(obb) {
  if (typeof obb.ux === 'number' && typeof obb.vx === 'number') {
    return {
      ux: obb.ux,
      uy: obb.uy,
      vx: obb.vx,
      vy: obb.vy,
      hw: obb.hw ?? obb.w * 0.5,
      hd: obb.hd ?? obb.d * 0.5,
    };
  }
  const yaw = obb.yaw || 0;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return {
    ux: c,
    uy: -s,
    vx: s,
    vy: c,
    hw: obb.hw ?? obb.w * 0.5,
    hd: obb.hd ?? obb.d * 0.5,
  };
}

export function obbCorners(obb, pad = 0) {
  const { ux, uy, vx, vy, hw, hd } = getObbAxes(obb);
  const ehw = hw + pad;
  const ehd = hd + pad;
  return [
    { x: obb.cx - ux * ehw - vx * ehd, y: obb.cy - uy * ehw - vy * ehd },
    { x: obb.cx + ux * ehw - vx * ehd, y: obb.cy + uy * ehw - vy * ehd },
    { x: obb.cx + ux * ehw + vx * ehd, y: obb.cy + uy * ehw + vy * ehd },
    { x: obb.cx - ux * ehw + vx * ehd, y: obb.cy - uy * ehw + vy * ehd },
  ];
}

/**
 * Test whether point (x, y) is contained within an OBB (with optional expansion pad).
 */
export function obbContainsPoint(obb, x, y, pad = 0) {
  const { ux, uy, vx, vy, hw, hd } = getObbAxes(obb);
  const dx = x - obb.cx;
  const dy = y - obb.cy;
  const lu = dx * ux + dy * uy;
  const lv = dx * vx + dy * vy;
  return Math.abs(lu) <= hw + pad && Math.abs(lv) <= hd + pad;
}

/**
 * Test overlap between two OBBs using the Separating Axis Theorem (SAT).
 */
export function obbOverlap(a, b, pad = 0) {
  const A = getObbAxes(a);
  const B = getObbAxes(b);
  const ahw = A.hw + pad * 0.5;
  const ahd = A.hd + pad * 0.5;
  const bhw = B.hw + pad * 0.5;
  const bhd = B.hd + pad * 0.5;

  const dx = b.cx - a.cx;
  const dy = b.cy - a.cy;

  const axes = [
    [A.ux, A.uy],
    [A.vx, A.vy],
    [B.ux, B.uy],
    [B.vx, B.vy],
  ];

  for (let i = 0; i < 4; i++) {
    const ax = axes[i][0];
    const ay = axes[i][1];
    const dist = Math.abs(dx * ax + dy * ay);
    const rA =
      ahw * Math.abs(A.ux * ax + A.uy * ay) + ahd * Math.abs(A.vx * ax + A.vy * ay);
    const rB =
      bhw * Math.abs(B.ux * ax + B.uy * ay) + bhd * Math.abs(B.vx * ax + B.vy * ay);
    if (dist >= rA + rB) return false;
  }
  return true;
}

/**
 * Resolve circle vs OBB penetration.
 * Returns { hit, pushX, pushY, pen, nx, ny }.
 */
export function circleVsObbResolve(cx, cy, r, obb) {
  const { ux, uy, vx, vy, hw, hd } = getObbAxes(obb);
  const dx = cx - obb.cx;
  const dy = cy - obb.cy;
  const lu = dx * ux + dy * uy;
  const lv = dx * vx + dy * vy;

  const cu = clamp(lu, -hw, hw);
  const cv = clamp(lv, -hd, hd);

  const du = lu - cu;
  const dv = lv - cv;
  const distSq = du * du + dv * dv;

  if (distSq >= r * r) {
    return { hit: false, pushX: 0, pushY: 0, pen: 0, nx: 0, ny: 0 };
  }

  let lnx = 0;
  let lny = 0;
  let pen = 0;

  if (distSq > 1e-10) {
    const d = Math.sqrt(distSq);
    lnx = du / d;
    lny = dv / d;
    pen = r - d;
  } else {
    // Circle center is inside the OBB — push out along shallowest face.
    const penU = hw - Math.abs(lu);
    const penV = hd - Math.abs(lv);
    if (penU < penV) {
      lnx = lu >= 0 ? 1 : -1;
      lny = 0;
      pen = penU + r;
    } else {
      lnx = 0;
      lny = lv >= 0 ? 1 : -1;
      pen = penV + r;
    }
  }

  const nx = ux * lnx + vx * lny;
  const ny = uy * lnx + vy * lny;
  return {
    hit: true,
    pushX: nx * pen,
    pushY: ny * pen,
    pen,
    nx,
    ny,
  };
}

/**
 * 2D line segment intersection (p1->p2 vs p3->p4). Returns { x, y, t, u } or null.
 */
export function segmentIntersection2D(p1, p2, p3, p4) {
  const a = toPt(p1);
  const b = toPt(p2);
  const c = toPt(p3);
  const d = toPt(p4);
  const rX = b.x - a.x;
  const rY = b.y - a.y;
  const sX = d.x - c.x;
  const sY = d.y - c.y;
  const denom = rX * sY - rY * sX;
  if (Math.abs(denom) < 1e-9) return null;
  const qmpX = c.x - a.x;
  const qmpY = c.y - a.y;
  const t = (qmpX * sY - qmpY * sX) / denom;
  const u = (qmpX * rY - qmpY * rX) / denom;
  if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
    return { x: a.x + t * rX, y: a.y + t * rY, t, u };
  }
  return null;
}

/**
 * Compute world-space yaw so local +Z front faces toward (targetX, targetY) from (fromX, fromY).
 */
export function yawFacingPoint(fromX, fromY, targetX, targetY) {
  return Math.atan2(targetX - fromX, targetY - fromY);
}
