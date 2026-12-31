// Project Love Fighter v3.9.0 — Stage 2 `2D-Klassik` Vector World (`Komplettkarte`) Renderer
// Renders the entire Neo-Retro Pop-Art / Palworld-inspired world map directly from
// the unified v3.9 world blueprint with 100% geometric parity with the 3D scene:
// all 24 plazas + Olympia-Zeltdach motif, continuous flared `bav_forest` bellmouths,
// 9-point curved spline `buildingAprons`, all 10 connected `parkPaths`, Heidelberg
// retaining bastion walls & 3D grand staircases, bridge-safe quays, and recessed `[U]` bays.

import {
  drawPokemonSprite,
  drawTopDownPokemonBody,
  POKEMON_CATALOG,
} from '../../core/pokemonSystem.js';

// ---------------------------------------------------------------------------
// Defensive Geometry & Spline Helpers
// ---------------------------------------------------------------------------

function clamp2D(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep2D(e0, e1, x) {
  if (e0 === e1) return x >= e1 ? 1 : 0;
  const t = clamp2D((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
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

function extractSplinePoints(spline) {
  if (!spline) return [];
  if (Array.isArray(spline)) return normalizePoints(spline);
  const closed = Boolean(spline.closed);
  if (Array.isArray(spline._table?.points) && spline._table.points.length >= 2) {
    const pts = normalizePoints(spline._table.points);
    if (
      closed &&
      pts.length > 2 &&
      Math.hypot(pts[pts.length - 1].x - pts[0].x, pts[pts.length - 1].y - pts[0].y) < 1e-4
    ) {
      pts.pop();
    }
    return pts;
  }
  if (Array.isArray(spline.samples) && spline.samples.length >= 2) {
    return normalizePoints(spline.samples);
  }
  if (Array.isArray(spline.points) && spline.points.length >= 8 && !spline.controlPoints) {
    return normalizePoints(spline.points);
  }
  const ctrl = normalizePoints(spline.points ?? spline.controlPoints ?? spline.pts ?? []);
  if (ctrl.length <= 2) return ctrl;
  return sampleCatmullRom(ctrl, closed, 12);
}

function sampleCatmullRom(ctrl, closed = false, segSteps = 10) {
  const n = ctrl.length;
  if (n < 2) return ctrl.slice();
  if (n === 2) return ctrl.slice();
  const out = [];
  const count = closed ? n : n - 1;
  const get = (idx) => {
    if (closed) return ctrl[((idx % n) + n) % n];
    return ctrl[Math.max(0, Math.min(n - 1, idx))];
  };
  for (let i = 0; i < count; i++) {
    const p0 = get(i - 1);
    const p1 = get(i);
    const p2 = get(i + 1);
    const p3 = get(i + 2);
    for (let s = 0; s < segSteps; s++) {
      const t = s / segSteps;
      const t2 = t * t;
      const t3 = t2 * t;
      const x =
        0.5 *
        (2 * p1.x +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
      const y =
        0.5 *
        (2 * p1.y +
          (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
      out.push({ x, y });
    }
  }
  if (!closed) out.push({ x: ctrl[n - 1].x, y: ctrl[n - 1].y });
  return out;
}

function traceLinearPolyPath(ctx, pts, tilePx, closed = true) {
  if (!pts || pts.length < 2) return;
  ctx.moveTo(pts[0].x * tilePx, pts[0].y * tilePx);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x * tilePx, pts[i].y * tilePx);
  }
  if (closed) ctx.closePath();
}

function computePolylineNormals2D(pts) {
  const n = pts.length;
  const out = [];
  for (let i = 0; i < n; i++) {
    const pPrev = pts[Math.max(0, i - 1)];
    const pNext = pts[Math.min(n - 1, i + 1)];
    const dx = pNext.x - pPrev.x;
    const dy = pNext.y - pPrev.y;
    const len = Math.hypot(dx, dy) || 1;
    const tx = dx / len;
    const ty = dy / len;
    out.push({ tx, ty, nx: -ty, ny: tx });
  }
  return out;
}

function buildVariableWidthRibbon2D(pts, halfWidthAt) {
  if (!pts || pts.length < 2) return { left: [], right: [], polygon: [], frames: [] };
  const frames = computePolylineNormals2D(pts);
  const left = [];
  const right = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const u = n > 1 ? i / (n - 1) : 0;
    const hw = Math.max(0.01, Number(halfWidthAt(u, i)) || 0.1);
    const f = frames[i];
    left.push({ x: pts[i].x + f.nx * hw, y: pts[i].y + f.ny * hw });
    right.push({ x: pts[i].x - f.nx * hw, y: pts[i].y - f.ny * hw });
  }
  return {
    left,
    right,
    polygon: [...left, ...right.slice().reverse()],
    frames,
  };
}

function traceSmoothPath(ctx, pts, tilePx, closed = false) {
  if (!pts || pts.length < 2) return;
  if (pts.length === 2) {
    ctx.moveTo(pts[0].x * tilePx, pts[0].y * tilePx);
    ctx.lineTo(pts[1].x * tilePx, pts[1].y * tilePx);
    if (closed) ctx.closePath();
    return;
  }
  if (closed) {
    const n = pts.length;
    const startX = ((pts[n - 1].x + pts[0].x) * 0.5) * tilePx;
    const startY = ((pts[n - 1].y + pts[0].y) * 0.5) * tilePx;
    ctx.moveTo(startX, startY);
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const next = pts[(i + 1) % n];
      const midX = ((p.x + next.x) * 0.5) * tilePx;
      const midY = ((p.y + next.y) * 0.5) * tilePx;
      ctx.quadraticCurveTo(p.x * tilePx, p.y * tilePx, midX, midY);
    }
    ctx.closePath();
  } else {
    ctx.moveTo(pts[0].x * tilePx, pts[0].y * tilePx);
    for (let i = 1; i < pts.length - 1; i++) {
      const p = pts[i];
      const next = pts[i + 1];
      const midX = ((p.x + next.x) * 0.5) * tilePx;
      const midY = ((p.y + next.y) * 0.5) * tilePx;
      ctx.quadraticCurveTo(p.x * tilePx, p.y * tilePx, midX, midY);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last.x * tilePx, last.y * tilePx);
  }
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function polyBounds(pts) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY, cx: (minX + maxX) * 0.5, cy: (minY + maxY) * 0.5 };
}

function pointInPoly2D(x, y, poly) {
  if (!poly || poly.length < 3) return false;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const hit = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

function buildArcLengthTable(pts, closed = false) {
  const cum = [0];
  let total = 0;
  const n = pts.length;
  for (let i = 1; i < n; i++) {
    const dx = pts[i].x - pts[i - 1].x;
    const dy = pts[i].y - pts[i - 1].y;
    total += Math.hypot(dx, dy);
    cum.push(total);
  }
  if (closed && n > 2) {
    const dx = pts[0].x - pts[n - 1].x;
    const dy = pts[0].y - pts[n - 1].y;
    total += Math.hypot(dx, dy);
    cum.push(total);
  }
  return { cum, total };
}

function sampleAtDist(pts, arc, dist, closed = false) {
  const n = pts.length;
  if (n === 0) return { x: 0, y: 0, heading: 0 };
  if (n === 1) return { x: pts[0].x, y: pts[0].y, heading: 0 };
  const clamped = closed
    ? ((dist % arc.total) + arc.total) % (arc.total || 1)
    : Math.max(0, Math.min(arc.total, dist));
  const segCount = closed ? n : n - 1;
  for (let i = 0; i < segCount; i++) {
    const d0 = arc.cum[i];
    const d1 = arc.cum[i + 1];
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
  const last = pts[n - 1];
  const prev = pts[n - 2];
  return { x: last.x, y: last.y, heading: Math.atan2(last.y - prev.y, last.x - prev.x) };
}

function shadeHex(hex, amt) {
  if (typeof hex !== 'string' || !hex.startsWith('#')) return hex || '#888888';
  const clean = hex.slice(1);
  const full =
    clean.length === 3
      ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
      : clean.slice(0, 6);
  const num = parseInt(full, 16);
  if (!Number.isFinite(num)) return hex;
  const r = Math.max(0, Math.min(255, ((num >> 16) & 255) + amt));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (num & 255) + amt));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, Math.abs(w) * 0.5, Math.abs(h) * 0.5));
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

function extractPolyArray(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    if (raw.length === 0) return [];
    const first = raw[0];
    // Already array of points?
    if (Array.isArray(first) && first.length === 2 && typeof first[0] === 'number') {
      return [normalizePoints(raw)];
    }
    if (first && typeof first === 'object' && ('x' in first || 'wx' in first) && !('points' in first) && !('polygon' in first)) {
      return [normalizePoints(raw)];
    }
    // Array of polygon objects or arrays of points
    return raw
      .map((item) => {
        if (!item) return [];
        if (Array.isArray(item)) return normalizePoints(item);
        if (Array.isArray(item.points)) return normalizePoints(item.points);
        if (item.polygon && Array.isArray(item.polygon.points)) return normalizePoints(item.polygon.points);
        if (Array.isArray(item.polygon)) return normalizePoints(item.polygon);
        if (Array.isArray(item.controlPoints)) return sampleCatmullRom(normalizePoints(item.controlPoints), true, 8);
        return [];
      })
      .filter((p) => p.length >= 3);
  }
  if (typeof raw === 'object') {
    if (Array.isArray(raw.points)) {
      const pts = normalizePoints(raw.points);
      return pts.length >= 3 ? [pts] : [];
    }
    if (raw.polygon && Array.isArray(raw.polygon.points)) {
      const pts = normalizePoints(raw.polygon.points);
      return pts.length >= 3 ? [pts] : [];
    }
    if (Array.isArray(raw.polygon)) {
      const pts = normalizePoints(raw.polygon);
      return pts.length >= 3 ? [pts] : [];
    }
  }
  return [];
}

function createOffscreenCanvas(w, h) {
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
  }
  return null;
}

function detectJunctions(splines) {
  const junctions = [];
  const sampled = splines.map((s) => ({
    style: s.style || 'city',
    halfWidth: Number(s.halfWidth) || 0.34,
    pts: s.sampled,
  }));
  for (let i = 0; i < sampled.length; i++) {
    const a = sampled[i];
    for (let j = i + 1; j < sampled.length; j++) {
      const b = sampled[j];
      for (let ia = 0; ia < a.pts.length; ia += 2) {
        const pa = a.pts[ia];
        for (let ib = 0; ib < b.pts.length; ib += 2) {
          const pb = b.pts[ib];
          const d = Math.hypot(pa.x - pb.x, pa.y - pb.y);
          if (d < 0.38) {
            const mx = (pa.x + pb.x) * 0.5;
            const my = (pa.y + pb.y) * 0.5;
            let dup = false;
            for (const jn of junctions) {
              if (Math.hypot(jn.x - mx, jn.y - my) < 1.35) {
                dup = true;
                break;
              }
            }
            if (!dup) {
              const paPrev = a.pts[Math.max(0, ia - 1)];
              const paNext = a.pts[Math.min(a.pts.length - 1, ia + 1)];
              junctions.push({
                x: mx,
                y: my,
                halfWidth: Math.max(a.halfWidth, b.halfWidth),
                headingA: Math.atan2(paNext.y - paPrev.y, paNext.x - paPrev.x),
                styleA: a.style,
                styleB: b.style,
              });
            }
          }
        }
      }
    }
  }
  return junctions;
}

// ---------------------------------------------------------------------------
// Layer Painters
// ---------------------------------------------------------------------------

function paintTerrainAndRegions(ctx, bp, W, H, tilePx, rand) {
  // Bright sunlit meadow grass base
  const baseGrad = ctx.createLinearGradient(0, 0, W, H);
  baseGrad.addColorStop(0, '#72c25f');
  baseGrad.addColorStop(0.45, '#5db352');
  baseGrad.addColorStop(0.75, '#68b959');
  baseGrad.addColorStop(1, '#4ca14c');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, W, H);

  // Painterly regional tints matching Munich, Heidelberg, Bavarian Forest, Algarve
  const regionTints = [
    // Heidelberg / West warm garden green
    { x: 3.8 * tilePx, y: 3.5 * tilePx, r: 9.5 * tilePx, inner: 'rgba(164, 214, 102, 0.42)', outer: 'rgba(164, 214, 102, 0)' },
    // Munich emerald meadow heart
    { x: 15.5 * tilePx, y: 7.5 * tilePx, r: 14.5 * tilePx, inner: 'rgba(98, 194, 96, 0.34)', outer: 'rgba(98, 194, 96, 0)' },
    // Bavarian Forest deep pine green (NE / East)
    { x: 33.0 * tilePx, y: 4.8 * tilePx, r: 10.5 * tilePx, inner: 'rgba(42, 114, 62, 0.48)', outer: 'rgba(42, 114, 62, 0)' },
    // Sunny central plaza warmth
    { x: 14.2 * tilePx, y: 10.0 * tilePx, r: 6.5 * tilePx, inner: 'rgba(205, 226, 134, 0.28)', outer: 'rgba(205, 226, 134, 0)' },
    // Algarve warm sandy peninsula transition
    { x: 19.0 * tilePx, y: 17.5 * tilePx, r: 19.0 * tilePx, inner: 'rgba(229, 200, 128, 0.56)', outer: 'rgba(229, 200, 128, 0)' },
    { x: 26.0 * tilePx, y: 16.5 * tilePx, r: 12.0 * tilePx, inner: 'rgba(218, 189, 114, 0.40)', outer: 'rgba(218, 189, 114, 0)' },
  ];
  for (const t of regionTints) {
    const g = ctx.createRadialGradient(t.x, t.y, t.r * 0.08, t.x, t.y, t.r);
    g.addColorStop(0, t.inner);
    g.addColorStop(1, t.outer);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  // Soft painterly contour hills in NW (Heidelberg) and NE (Bavarian Forest)
  const hillPatches = [
    { x: 2.2, y: 1.4, rx: 3.1, ry: 1.9, rot: -0.25, col: 'rgba(92, 152, 74, 0.22)' },
    { x: 1.4, y: 0.9, rx: 1.9, ry: 1.1, rot: -0.18, col: 'rgba(130, 168, 92, 0.28)' },
    { x: 35.8, y: 3.2, rx: 4.0, ry: 3.4, rot: 0.22, col: 'rgba(34, 92, 48, 0.28)' },
    { x: 33.4, y: 1.5, rx: 3.2, ry: 2.2, rot: -0.12, col: 'rgba(40, 108, 56, 0.26)' },
    { x: 10.5, y: 4.8, rx: 4.5, ry: 2.8, rot: 0.14, col: 'rgba(132, 206, 98, 0.2)' },
  ];
  for (const h of hillPatches) {
    ctx.save();
    ctx.translate(h.x * tilePx, h.y * tilePx);
    ctx.rotate(h.rot);
    ctx.fillStyle = h.col;
    ctx.beginPath();
    ctx.ellipse(0, 0, h.rx * tilePx, h.ry * tilePx, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Subtle sunlit meadow grass mottling & wildflowers
  for (let i = 0; i < 420; i++) {
    const gx = rand() * W;
    const gy = rand() * (H * 0.78);
    const rx = (0.28 + rand() * 0.85) * tilePx;
    const ry = rx * (0.45 + rand() * 0.35);
    ctx.fillStyle =
      rand() > 0.45 ? 'rgba(162, 224, 114, 0.09)' : 'rgba(42, 116, 48, 0.08)';
    ctx.beginPath();
    ctx.ellipse(gx, gy, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tiny grass blade tufts & daisies for tactile storybook richness
  const flowerCols = ['#fef08a', '#ffffff', '#fbcfe8', '#fde68a'];
  for (let i = 0; i < 360; i++) {
    const fx = rand() * W;
    const fy = rand() * (H * 0.72);
    if (rand() < 0.65) {
      ctx.strokeStyle = 'rgba(34, 98, 40, 0.34)';
      ctx.lineWidth = Math.max(1.5, tilePx * 0.015);
      ctx.beginPath();
      ctx.moveTo(fx - 4, fy + 4);
      ctx.lineTo(fx - 7, fy - 4);
      ctx.moveTo(fx, fy + 4);
      ctx.lineTo(fx, fy - 6);
      ctx.moveTo(fx + 4, fy + 4);
      ctx.lineTo(fx + 7, fy - 3);
      ctx.stroke();
    } else {
      ctx.fillStyle = flowerCols[Math.floor(rand() * flowerCols.length)];
      ctx.beginPath();
      ctx.arc(fx, fy, Math.max(2, tilePx * 0.022), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function paintCoastalBeachAndOcean(ctx, bp, W, H, tilePx, rand) {
  const wpObj = bp.waterPolygons && !Array.isArray(bp.waterPolygons) ? bp.waterPolygons : null;

  // Smooth Algarve bay / coastal sea water polygons (drawn first so land & crescent beach layer cleanly above)
  const waterPolys = wpObj
    ? extractPolyArray(wpObj.straitAndSea)
    : extractPolyArray(bp.waterPolygons);
  for (const poly of waterPolys) {
    const b = polyBounds(poly);
    const isOcean = b.maxY > (bp.height || 24) - 3.5 || (b.maxX - b.minX) > 16;

    ctx.save();
    ctx.beginPath();
    traceSmoothPath(ctx, poly, tilePx, true);

    if (isOcean) {
      // Smooth white surf foam contour ribbon along shoreline
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.84)';
      ctx.lineWidth = tilePx * 0.22;
      ctx.lineJoin = 'round';
      ctx.stroke();

      ctx.strokeStyle = 'rgba(116, 232, 236, 0.72)';
      ctx.lineWidth = tilePx * 0.42;
      ctx.stroke();

      const oceanGrad = ctx.createLinearGradient(0, b.minY * tilePx, 0, b.maxY * tilePx);
      oceanGrad.addColorStop(0, '#44d9d6');
      oceanGrad.addColorStop(0.28, '#1bb4c9');
      oceanGrad.addColorStop(0.65, '#0d7fb4');
      oceanGrad.addColorStop(1, '#08588f');
      ctx.fillStyle = oceanGrad;
      ctx.fill();

      ctx.clip();
      for (let r = 0; r < 3; r++) {
        ctx.save();
        ctx.translate(0, (r + 1) * tilePx * 0.36);
        ctx.beginPath();
        traceSmoothPath(ctx, poly, tilePx, true);
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.42 - r * 0.12})`;
        ctx.lineWidth = tilePx * (0.075 - r * 0.015);
        ctx.setLineDash([tilePx * 0.65, tilePx * 0.35]);
        ctx.lineDashOffset = r * tilePx * 0.3;
        ctx.stroke();
        ctx.restore();
      }
      ctx.setLineDash([]);

      for (let i = 0; i < 120; i++) {
        const wx = (b.minX + rand() * (b.maxX - b.minX)) * tilePx;
        const wy = (b.minY + rand() * (b.maxY - b.minY)) * tilePx;
        const wl = (0.18 + rand() * 0.55) * tilePx;
        ctx.strokeStyle = 'rgba(220, 252, 255, 0.28)';
        ctx.lineWidth = Math.max(1.5, tilePx * 0.016);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(wx - wl * 0.5, wy);
        ctx.lineTo(wx + wl * 0.5, wy);
        ctx.stroke();
      }
    } else {
      const g = ctx.createLinearGradient(0, b.minY * tilePx, 0, b.maxY * tilePx);
      g.addColorStop(0, '#4ed4d8');
      g.addColorStop(1, '#1a90b8');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.lineWidth = tilePx * 0.06;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Golden sand spit bridging the SW lagoon (Palmen-Nehrung West)
  if (wpObj && wpObj.westSandSpit) {
    const spitPolys = extractPolyArray(wpObj.westSandSpit);
    for (const poly of spitPolys) {
      const b = polyBounds(poly);
      ctx.save();
      ctx.beginPath();
      traceSmoothPath(ctx, poly, tilePx, true);

      // Soft lagoon surf foam contour
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.lineWidth = tilePx * 0.17;
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Soft green dune shoulder band along the spit flanks
      ctx.strokeStyle = 'rgba(130, 188, 92, 0.86)';
      ctx.lineWidth = tilePx * 0.11;
      ctx.stroke();

      const sg = ctx.createLinearGradient(b.minX * tilePx, b.minY * tilePx, b.maxX * tilePx, b.maxY * tilePx);
      sg.addColorStop(0, '#f3dfaa');
      sg.addColorStop(0.5, '#eccb7f');
      sg.addColorStop(1, '#d8b065');
      ctx.fillStyle = sg;
      ctx.fill();

      ctx.strokeStyle = '#c49b52';
      ctx.lineWidth = tilePx * 0.038;
      ctx.stroke();

      ctx.clip();
      // Subtle soft green dune shoulder patches inside the sand spit
      for (let i = 0; i < 6; i++) {
        const dx = (b.minX + (0.14 + rand() * 0.72) * (b.maxX - b.minX)) * tilePx;
        const dy = (b.minY + (0.18 + rand() * 0.64) * (b.maxY - b.minY)) * tilePx;
        ctx.fillStyle = 'rgba(104, 168, 76, 0.34)';
        ctx.beginPath();
        ctx.ellipse(
          dx,
          dy,
          tilePx * (0.16 + rand() * 0.18),
          tilePx * (0.065 + rand() * 0.065),
          (rand() - 0.5) * 0.55,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
      for (let i = 0; i < 90; i++) {
        const sx = (b.minX + rand() * (b.maxX - b.minX)) * tilePx;
        const sy = (b.minY + rand() * (b.maxY - b.minY)) * tilePx;
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255, 250, 232, 0.34)' : 'rgba(154, 114, 52, 0.2)';
        ctx.beginPath();
        ctx.arc(sx, sy, 1.4 + rand() * 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // Algarve landmass shelf (warm coastal olive-gold limestone peninsula)
  if (wpObj && wpObj.algarveLand) {
    const landPolys = extractPolyArray(wpObj.algarveLand);
    for (const poly of landPolys) {
      const b = polyBounds(poly);
      ctx.save();
      ctx.beginPath();
      traceSmoothPath(ctx, poly, tilePx, true);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = tilePx * 0.16;
      ctx.stroke();
      const lg = ctx.createLinearGradient(0, b.minY * tilePx, 0, b.maxY * tilePx);
      lg.addColorStop(0, '#a3cb68');
      lg.addColorStop(0.5, '#d6c684');
      lg.addColorStop(1, '#e8ce8c');
      ctx.fillStyle = lg;
      ctx.fill();
      ctx.strokeStyle = '#c4a664';
      ctx.lineWidth = tilePx * 0.04;
      ctx.stroke();
      ctx.restore();
    }
  }

  // Golden crescent sand beach (Praia do Barranco)
  const beachPolys = extractPolyArray(bp.coastBeachPolygon ?? wpObj?.crescentBeach);
  for (const poly of beachPolys) {
    ctx.save();
    ctx.beginPath();
    traceSmoothPath(ctx, poly, tilePx, true);
    ctx.strokeStyle = 'rgba(186, 178, 102, 0.68)';
    ctx.lineWidth = tilePx * 0.28;
    ctx.lineJoin = 'round';
    ctx.stroke();

    const b = polyBounds(poly);
    const sandGrad = ctx.createLinearGradient(0, b.minY * tilePx, 0, b.maxY * tilePx);
    sandGrad.addColorStop(0, '#f3dfaa');
    sandGrad.addColorStop(0.55, '#eccb7f');
    sandGrad.addColorStop(1, '#d8b065');
    ctx.fillStyle = sandGrad;
    ctx.fill();

    ctx.strokeStyle = '#c49b52';
    ctx.lineWidth = tilePx * 0.05;
    ctx.stroke();
    ctx.clip();

    for (let i = 0; i < 480; i++) {
      const sx = (b.minX + rand() * (b.maxX - b.minX)) * tilePx;
      const sy = (b.minY + rand() * (b.maxY - b.minY)) * tilePx;
      ctx.fillStyle =
        rand() > 0.5 ? 'rgba(255, 250, 232, 0.36)' : 'rgba(154, 114, 52, 0.22)';
      ctx.beginPath();
      ctx.arc(sx, sy, 1.5 + rand() * 3.0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Organic offshore rock islets & sea arch out in the sea (never boxy inland SW/SE blocks!)
  const rocks = Array.isArray(bp.offshoreRocks)
    ? bp.offshoreRocks
    : Array.isArray(wpObj?.offshoreRocks)
      ? wpObj.offshoreRocks
      : [];
  for (let i = 0; i < rocks.length; i++) {
    const rk = rocks[i];
    const pts = Array.isArray(rk.points) ? normalizePoints(rk.points) : [];
    const rx = Number(rk.wx ?? rk.x ?? 0) * tilePx;
    const ry = Number(rk.wy ?? rk.y ?? 0) * tilePx;
    const radX = Number(rk.rx ?? rk.radius ?? rk.size ?? 0.65) * tilePx;
    const radY = Number(rk.ry ?? rk.radius ?? (rk.size ? rk.size * 0.72 : 0.48)) * tilePx;
    const isArch = Boolean(rk.isArch || rk.kind === 'arch');

    ctx.save();
    if (pts.length >= 3) {
      // Foam halo around custom rock polygon
      ctx.beginPath();
      traceSmoothPath(ctx, pts, tilePx, true);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = tilePx * 0.14;
      ctx.stroke();
      ctx.fillStyle = '#c88e5a';
      ctx.fill();
      ctx.strokeStyle = '#6c4324';
      ctx.lineWidth = tilePx * 0.04;
      ctx.stroke();

      // Sunlit ochre top highlight
      const b = polyBounds(pts);
      ctx.save();
      ctx.translate(b.cx * tilePx - tilePx * 0.04, b.cy * tilePx - tilePx * 0.05);
      ctx.scale(0.68, 0.68);
      ctx.translate(-b.cx * tilePx, -b.cy * tilePx);
      ctx.beginPath();
      traceSmoothPath(ctx, pts, tilePx, true);
      ctx.fillStyle = '#e2b578';
      ctx.fill();
      ctx.restore();
    } else {
      ctx.translate(rx, ry);
      ctx.rotate(Number(rk.yaw ?? rk.rotation ?? i * 0.65));

      // Surf foam halo ring
      ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
      ctx.beginPath();
      ctx.ellipse(0, 0, radX * 1.24, radY * 1.28, 0, 0, Math.PI * 2);
      ctx.fill();

      // Water drop shadow
      ctx.fillStyle = 'rgba(6, 48, 78, 0.35)';
      ctx.beginPath();
      ctx.ellipse(radX * 0.12, radY * 0.18, radX * 1.05, radY * 1.02, 0, 0, Math.PI * 2);
      ctx.fill();

      // Organic limestone/ochre islet silhouette
      const rockGrad = ctx.createLinearGradient(-radX, -radY, radX, radY);
      rockGrad.addColorStop(0, '#e8bc7a');
      rockGrad.addColorStop(0.55, '#c6834b');
      rockGrad.addColorStop(1, '#8c532c');
      ctx.fillStyle = rockGrad;
      ctx.beginPath();
      const lobes = 9;
      for (let k = 0; k <= lobes; k++) {
        const ang = (k / lobes) * Math.PI * 2;
        const wob = 0.84 + 0.2 * Math.sin(ang * 3 + i * 1.7) + 0.08 * Math.cos(ang * 5);
        const px = Math.cos(ang) * radX * wob;
        const py = Math.sin(ang) * radY * wob;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#5c361d';
      ctx.lineWidth = Math.max(2, tilePx * 0.03);
      ctx.stroke();

      if (isArch) {
        // Sea arch water cutout
        ctx.fillStyle = '#0d7fb4';
        ctx.beginPath();
        ctx.ellipse(0, radY * 0.05, radX * 0.32, radY * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = tilePx * 0.03;
        ctx.stroke();
      } else {
        // Sunlit top cap
        ctx.fillStyle = '#f0ca8c';
        ctx.beginPath();
        ctx.ellipse(-radX * 0.14, -radY * 0.14, radX * 0.56, radY * 0.44, -0.2, 0, Math.PI * 2);
        ctx.fill();
        // Tiny green coastal shrub on bigger islets
        if (radX > tilePx * 0.55) {
          ctx.fillStyle = '#559648';
          ctx.beginPath();
          ctx.arc(radX * 0.12, -radY * 0.12, tilePx * 0.12, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#7ec462';
          ctx.beginPath();
          ctx.arc(radX * 0.09, -radY * 0.16, tilePx * 0.07, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }
}

function paintInlandWater(ctx, bp, tilePx, rand) {
  const wpObj = bp.waterPolygons && !Array.isArray(bp.waterPolygons) ? bp.waterPolygons : null;

  // Isar gravel banks first
  const gravelPolys = extractPolyArray(bp.isarGravelBanks ?? wpObj?.isarGravelBanks);
  for (const poly of gravelPolys) {
    ctx.save();
    ctx.beginPath();
    traceSmoothPath(ctx, poly, tilePx, true);
    ctx.fillStyle = '#e2dcc9';
    ctx.fill();
    ctx.strokeStyle = '#b9b19a';
    ctx.lineWidth = tilePx * 0.035;
    ctx.stroke();
    ctx.clip();
    const b = polyBounds(poly);
    for (let i = 0; i < 160; i++) {
      const gx = (b.minX + rand() * (b.maxX - b.minX)) * tilePx;
      const gy = (b.minY + rand() * (b.maxY - b.minY)) * tilePx;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.45)' : 'rgba(130,126,114,0.32)';
      ctx.beginPath();
      ctx.arc(gx, gy, 1.5 + rand() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Curved Isar River
  const isarPolys = extractPolyArray(bp.isarPolygon ?? wpObj?.isar);
  for (const poly of isarPolys) {
    ctx.save();
    ctx.beginPath();
    traceSmoothPath(ctx, poly, tilePx, true);

    ctx.strokeStyle = 'rgba(224, 219, 200, 0.85)';
    ctx.lineWidth = tilePx * 0.18;
    ctx.lineJoin = 'round';
    ctx.stroke();

    const b = polyBounds(poly);
    const rg = ctx.createLinearGradient(b.minX * tilePx, b.minY * tilePx, b.maxX * tilePx, b.maxY * tilePx);
    rg.addColorStop(0, '#55d2d8');
    rg.addColorStop(0.5, '#26a9c4');
    rg.addColorStop(1, '#1d8fb4');
    ctx.fillStyle = rg;
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = tilePx * 0.04;
    ctx.stroke();

    ctx.clip();
    ctx.strokeStyle = 'rgba(218, 250, 255, 0.34)';
    ctx.lineWidth = tilePx * 0.025;
    ctx.lineCap = 'round';
    for (let i = 0; i < 65; i++) {
      const rx = (b.minX + rand() * (b.maxX - b.minX)) * tilePx;
      const ry = (b.minY + rand() * (b.maxY - b.minY)) * tilePx;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.quadraticCurveTo(rx - tilePx * 0.08, ry + tilePx * 0.25, rx + tilePx * 0.04, ry + tilePx * 0.48);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Museumsinsel
  const islandSource = bp.museumsinsel ?? bp.museumsInsel ?? wpObj?.museumsInsel;
  if (islandSource) {
    const islandPolys = extractPolyArray(islandSource);
    for (const poly of islandPolys) {
      ctx.save();
      ctx.beginPath();
      traceSmoothPath(ctx, poly, tilePx, true);
      ctx.fillStyle = '#ddd6c2';
      ctx.fill();
      ctx.strokeStyle = '#9b937e';
      ctx.lineWidth = tilePx * 0.03;
      ctx.stroke();
      ctx.restore();
    }
  }

  // Olympiasee & Westpark Pond
  const ponds = [
    ...extractPolyArray(bp.olympiasee ?? wpObj?.olympiasee),
    ...extractPolyArray(bp.westparkPond ?? wpObj?.westparkPond),
  ];
  for (const poly of ponds) {
    const b = polyBounds(poly);
    ctx.save();
    ctx.beginPath();
    traceSmoothPath(ctx, poly, tilePx, true);

    ctx.strokeStyle = '#d9d2be';
    ctx.lineWidth = tilePx * 0.12;
    ctx.stroke();

    const pg = ctx.createRadialGradient(
      (b.cx - 0.18) * tilePx,
      (b.cy - 0.15) * tilePx,
      tilePx * 0.1,
      b.cx * tilePx,
      b.cy * tilePx,
      Math.max(b.maxX - b.minX, b.maxY - b.minY) * tilePx * 0.65,
    );
    pg.addColorStop(0, '#5ad8de');
    pg.addColorStop(0.65, '#25a2bf');
    pg.addColorStop(1, '#1a7598');
    ctx.fillStyle = pg;
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = tilePx * 0.03;
    ctx.stroke();

    for (let i = 0; i < 6; i++) {
      const lx = (b.cx + (rand() - 0.5) * (b.maxX - b.minX) * 0.55) * tilePx;
      const ly = (b.cy + (rand() - 0.5) * (b.maxY - b.minY) * 0.55) * tilePx;
      const lr = tilePx * (0.04 + rand() * 0.025);
      ctx.fillStyle = '#4ea64e';
      ctx.beginPath();
      ctx.arc(lx, ly, lr, 0.35, Math.PI * 2 - 0.15);
      ctx.lineTo(lx, ly);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Bridgehead-safe 2D stone river & harbor quay coping walls (Isar, Museumsinsel, Mainland Harbor)
  paintStoneQuays2D(ctx, bp, tilePx);
}

function distanceToPolyEdge2D(wx, wy, poly) {
  if (!poly || poly.length < 2) return Infinity;
  return projectPointToPolyline2D(wx, wy, poly, true).dist;
}

/**
 * Modul 3.1 (2D Parity): Crisp stone quay walls (`Uferkais`) along Isar west/east banks,
 * Museumsinsel perimeter, and northern mainland harbor wall — strictly clipped outside
 * ALL bridge decks & sidewalks (`east_coast_bridge`, `tivoli_bridge`, `ludwigs_bridge_west/east`),
 * `railBridgeSpan`, gravel banks, and piers so quay lines NEVER cross any bridge!
 */
function paintStoneQuays2D(ctx, bp, tilePx) {
  const wpObj = bp.waterPolygons && !Array.isArray(bp.waterPolygons) ? bp.waterPolygons : null;
  if (!wpObj) return;

  const bridgeCorridors = (Array.isArray(bp.roadSplines) ? bp.roadSplines : [])
    .filter((r) => r && (r.isBridge || String(r.style || '').toLowerCase() === 'bridge'))
    .map((r) => ({
      id: r.id || '',
      pts: extractSplinePoints(r),
      closed: Boolean(r.closed),
      clearHalfW: (Number(r.halfWidth) || 0.36) + (r.sidewalkWidth !== undefined ? Number(r.sidewalkWidth) : 0.19) + 0.16,
    }))
    .filter((r) => r.pts.length >= 2);

  const railBridgePts = bp.railBridgeSpan ? extractSplinePoints(bp.railBridgeSpan) : [];
  const gravelPolys = extractPolyArray(bp.isarGravelBanks ?? wpObj.isarGravelBanks);
  const piers = Array.isArray(bp.piers) ? bp.piers : [];
  const isarPolys = extractPolyArray(bp.isarPolygon ?? wpObj.isar);
  const isarMain = isarPolys[0] || null;
  const westSpitPolys = extractPolyArray(wpObj.westSandSpit);
  const westSpitMain = westSpitPolys[0] || null;

  const isExcludedFromQuay = (wx, wy, extraBridgePad = 0) => {
    for (let i = 0; i < bridgeCorridors.length; i++) {
      const br = bridgeCorridors[i];
      if (projectPointToPolyline2D(wx, wy, br.pts, br.closed).dist <= br.clearHalfW + extraBridgePad) {
        return true;
      }
    }
    if (railBridgePts.length >= 2 && projectPointToPolyline2D(wx, wy, railBridgePts, false).dist <= 0.38) {
      return true;
    }
    for (let i = 0; i < gravelPolys.length; i++) {
      if (pointInPoly2D(wx, wy, gravelPolys[i]) || distanceToPolyEdge2D(wx, wy, gravelPolys[i]) <= 0.18) {
        return true;
      }
    }
    for (let i = 0; i < piers.length; i++) {
      const pr = piers[i];
      const px = Number(pr.wx ?? pr.x ?? 0);
      const py = Number(pr.wy ?? pr.y ?? 0);
      const yaw = Number(pr.yaw ?? 0);
      const dx = wx - px;
      const dy = wy - py;
      const c = Math.cos(-yaw);
      const s = Math.sin(-yaw);
      const lx = dx * c - dy * s;
      const ly = dx * s + dy * c;
      if (
        Math.abs(lx) <= (Number(pr.width) || 0.3) * 0.5 + 0.26 &&
        Math.abs(ly) <= (Number(pr.length) || 1.0) * 0.5 + 0.26
      ) {
        return true;
      }
    }
    return false;
  };

  const runs = [];
  const collectQuayRunsFromPoly = (poly, filterMidFn, extraBridgePad = 0) => {
    if (!poly || poly.length < 3) return;
    let current = [];
    const flush = () => {
      if (current.length >= 2) runs.push(current);
      current = [];
    };
    for (let i = 0; i < poly.length; i++) {
      const p0 = poly[i];
      const p1 = poly[(i + 1) % poly.length];
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const segLen = Math.hypot(dx, dy);
      if (segLen < 1e-5) continue;
      const subCount = Math.max(1, Math.ceil(segLen / 0.18));
      for (let s = 0; s < subCount; s++) {
        const t0 = s / subCount;
        const t1 = (s + 1) / subCount;
        const a = { x: p0.x + dx * t0, y: p0.y + dy * t0 };
        const b = { x: p0.x + dx * t1, y: p0.y + dy * t1 };
        const mx = (a.x + b.x) * 0.5;
        const my = (a.y + b.y) * 0.5;
        if (!filterMidFn(mx, my) || isExcludedFromQuay(mx, my, extraBridgePad) || isExcludedFromQuay(a.x, a.y, extraBridgePad * 0.5) || isExcludedFromQuay(b.x, b.y, extraBridgePad * 0.5)) {
          flush();
          continue;
        }
        if (current.length === 0) current.push(a, b);
        else current.push(b);
      }
    }
    flush();
  };

  // (a) Isar west & east stone quays
  if (isarMain) {
    collectQuayRunsFromPoly(isarMain, (_mx, my) => my >= 0.05 && my <= 15.02, 0.02);
  }

  // (b) Museumsinsel perimeter stone quay
  const islandPolys = extractPolyArray(bp.museumsinsel ?? bp.museumsInsel ?? wpObj.museumsInsel);
  for (const ip of islandPolys) {
    collectQuayRunsFromPoly(ip, () => true, 0.02);
  }

  // (c) Northern mainland harbor stone quay along Algarve Strait
  const straitPolys = extractPolyArray(wpObj.straitAndSea);
  if (straitPolys[0]) {
    collectQuayRunsFromPoly(
      straitPolys[0],
      (mx, my) => {
        if (my < 14.85 || my > 15.55 || mx < 5.52 || mx > 37.6) return false;
        if (isarMain && pointInPoly2D(mx, my + 0.05, isarMain)) return false;
        if (westSpitMain && (pointInPoly2D(mx, my, westSpitMain) || distanceToPolyEdge2D(mx, my, westSpitMain) < 0.25)) {
          return false;
        }
        return true;
      },
      0.04
    );
  }

  let segCount = 0;
  for (const run of runs) {
    if (run.length < 2) continue;
    segCount += run.length - 1;
    ctx.save();
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    traceLinearPolyPath(ctx, run, tilePx, false);
    ctx.strokeStyle = 'rgba(54, 50, 43, 0.62)';
    ctx.lineWidth = Math.max(3.2, tilePx * 0.052);
    ctx.stroke();

    ctx.beginPath();
    traceLinearPolyPath(ctx, run, tilePx, false);
    ctx.strokeStyle = '#e3dac7';
    ctx.lineWidth = Math.max(1.8, tilePx * 0.030);
    ctx.stroke();
    ctx.restore();
  }
  _lastVector2DStats.quaySegmentCount = segCount;
}

function normalizeAngle2D(a) {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

/**
 * Shared warm Heidelberg cobblestone renderer matching `schloss_plaza`, `helmut_plaza`, & `heidelberg_altstadt_plaza`
 * (warm sandstone-grey `#8c8275` base, pale sandstone/granite rim `#cfc7b8`, staggered mortar & stone sett courses).
 */
function fillHeidelbergCobblePoly2D(ctx, poly, tilePx) {
  if (!poly || poly.length < 3) return;
  const b = polyBounds(poly);
  ctx.save();
  ctx.beginPath();
  traceSmoothPath(ctx, poly, tilePx, true);
  ctx.fillStyle = '#8c8275';
  ctx.fill();
  ctx.strokeStyle = '#cfc7b8';
  ctx.lineWidth = Math.max(2, tilePx * 0.034);
  ctx.stroke();

  ctx.clip();
  const rowStep = Math.max(6, tilePx * 0.14);
  const settW = Math.max(2.2, tilePx * 0.036);
  const settH = Math.max(2.0, tilePx * 0.026);
  const minX = b.minX * tilePx;
  const maxX = b.maxX * tilePx;
  const minY = b.minY * tilePx;
  const maxY = b.maxY * tilePx;
  let rowIdx = 0;
  for (let py = minY; py <= maxY + rowStep; py += rowStep, rowIdx++) {
    ctx.strokeStyle = 'rgba(54, 46, 38, 0.26)';
    ctx.lineWidth = Math.max(1, tilePx * 0.011);
    ctx.beginPath();
    ctx.moveTo(minX, py);
    ctx.lineTo(maxX, py);
    ctx.stroke();
    const shift = (rowIdx % 2) * settW * 0.9;
    for (let px = minX + shift; px <= maxX + settW; px += settW * 1.85) {
      ctx.fillStyle = (rowIdx + Math.round(px)) % 2 === 0 ? 'rgba(232, 221, 204, 0.34)' : 'rgba(92, 82, 70, 0.28)';
      ctx.fillRect(px, py + Math.max(1, rowStep * 0.18), settW * 0.85, settH);
    }
  }
  ctx.restore();
}

/**
 * Draws the subtle architectural 5-sail translucent cyan `Olympia-Zeltdach` tensile canopy motif
 * & stepped circular podium ring around `olympiaturm` at `(10.65, 1.05)` on `olympia_campus_plaza`.
 */
function drawOlympiaZeltdachCanopyMotif2D(ctx, bp, tilePx) {
  const olyLm = (Array.isArray(bp.landmarks) ? bp.landmarks : []).find((l) =>
    String(l?.id || '').toLowerCase().includes('olympiaturm')
  );
  const bmwLm = (Array.isArray(bp.landmarks) ? bp.landmarks : []).find((l) =>
    String(l?.id || '').toLowerCase().includes('bmw')
  );
  const ox = Number(olyLm?.wx ?? olyLm?.cx ?? 10.65) * tilePx;
  const oy = Number(olyLm?.wy ?? olyLm?.cy ?? 1.05) * tilePx;
  const bx = Number(bmwLm?.wx ?? bmwLm?.cx ?? 12.60) * tilePx;
  const by = Number(bmwLm?.wy ?? bmwLm?.cy ?? 1.05) * tilePx;

  ctx.save();

  // Connecting modernist granite esplanade runner between Olympiaturm podium and BMW-Vierzylinder plinth
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.38)';
  ctx.lineWidth = tilePx * 0.26;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ox, oy);
  ctx.lineTo(bx, by);
  ctx.stroke();

  // Subtle BMW-Vierzylinder circular architectural plinth ring
  ctx.fillStyle = 'rgba(241, 245, 249, 0.72)';
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.48)';
  ctx.lineWidth = Math.max(1.4, tilePx * 0.016);
  ctx.beginPath();
  ctx.arc(bx, by, tilePx * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Stepped circular Olympiaturm concrete/granite podium rings at (10.65, 1.05)
  const podOuterR = tilePx * 0.48;
  const podInnerR = tilePx * 0.33;
  const podGrad = ctx.createRadialGradient(ox - podOuterR * 0.2, oy - podOuterR * 0.2, podOuterR * 0.1, ox, oy, podOuterR);
  podGrad.addColorStop(0, '#f8fafc');
  podGrad.addColorStop(0.7, '#e2e8f0');
  podGrad.addColorStop(1, '#cbd5e1');
  ctx.fillStyle = podGrad;
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = Math.max(1.6, tilePx * 0.02);
  ctx.beginPath();
  ctx.arc(ox, oy, podOuterR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(100, 116, 139, 0.38)';
  ctx.lineWidth = Math.max(1, tilePx * 0.011);
  ctx.beginPath();
  ctx.arc(ox, oy, podInnerR, 0, Math.PI * 2);
  ctx.stroke();
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(ox + Math.cos(a) * podInnerR * 0.55, oy + Math.sin(a) * podInnerR * 0.55);
    ctx.lineTo(ox + Math.cos(a) * podOuterR, oy + Math.sin(a) * podOuterR);
    ctx.stroke();
  }

  // 5-sail sweeping translucent cyan `Olympia-Zeltdach` tensile canopy motif around `(10.65, 1.05)`
  const sailAngles = [-2.62, -1.42, -0.22, 0.96, 2.14];
  const outerR = tilePx * 0.66;
  const collarR = tilePx * 0.19;
  for (let s = 0; s < 5; s++) {
    const aMid = sailAngles[s];
    const span = 0.52 + (s % 2) * 0.05;
    const rPeak = outerR * (s % 2 === 0 ? 1.0 : 0.91);
    const aL = aMid - span;
    const aR = aMid + span;

    const pIn = {
      x: ox + Math.cos(aMid) * collarR,
      y: oy + Math.sin(aMid) * collarR,
    };
    const pL = {
      x: ox + Math.cos(aL) * (rPeak * 0.84),
      y: oy + Math.sin(aL) * (rPeak * 0.84),
    };
    const pPeak = {
      x: ox + Math.cos(aMid + 0.06) * rPeak,
      y: oy + Math.sin(aMid + 0.06) * rPeak,
    };
    const pR = {
      x: ox + Math.cos(aR) * (rPeak * 0.82),
      y: oy + Math.sin(aR) * (rPeak * 0.82),
    };
    // Concave hyperbolic catenary control points
    const cInL = {
      x: ox + Math.cos(aMid - span * 0.45) * (rPeak * 0.44),
      y: oy + Math.sin(aMid - span * 0.45) * (rPeak * 0.44),
    };
    const cOutL = {
      x: ox + Math.cos(aMid - span * 0.48) * (rPeak * 0.74),
      y: oy + Math.sin(aMid - span * 0.48) * (rPeak * 0.74),
    };
    const cOutR = {
      x: ox + Math.cos(aMid + span * 0.52) * (rPeak * 0.74),
      y: oy + Math.sin(aMid + span * 0.52) * (rPeak * 0.74),
    };
    const cInR = {
      x: ox + Math.cos(aMid + span * 0.45) * (rPeak * 0.44),
      y: oy + Math.sin(aMid + span * 0.45) * (rPeak * 0.44),
    };

    ctx.beginPath();
    ctx.moveTo(pIn.x, pIn.y);
    ctx.quadraticCurveTo(cInL.x, cInL.y, pL.x, pL.y);
    ctx.quadraticCurveTo(cOutL.x, cOutL.y, pPeak.x, pPeak.y);
    ctx.quadraticCurveTo(cOutR.x, cOutR.y, pR.x, pR.y);
    ctx.quadraticCurveTo(cInR.x, cInR.y, pIn.x, pIn.y);
    ctx.closePath();

    const sg = ctx.createRadialGradient(pIn.x, pIn.y, tilePx * 0.04, pPeak.x, pPeak.y, rPeak);
    sg.addColorStop(0, 'rgba(165, 243, 252, 0.36)');
    sg.addColorStop(0.55, 'rgba(34, 211, 238, 0.24)');
    sg.addColorStop(1, 'rgba(14, 165, 233, 0.16)');
    ctx.fillStyle = sg;
    ctx.fill();

    ctx.strokeStyle = 'rgba(8, 145, 178, 0.56)';
    ctx.lineWidth = Math.max(1.4, tilePx * 0.015);
    ctx.stroke();

    // Subtle Frei-Otto tensile cable-net ribs radiating to mast peak
    ctx.strokeStyle = 'rgba(14, 116, 144, 0.26)';
    ctx.lineWidth = Math.max(1, tilePx * 0.009);
    for (let r = 1; r <= 3; r++) {
      const u = r / 4;
      const rx = pL.x + (pR.x - pL.x) * u;
      const ry = pL.y + (pR.y - pL.y) * u;
      ctx.beginPath();
      ctx.moveTo(pIn.x, pIn.y);
      ctx.quadraticCurveTo((pIn.x + pPeak.x) * 0.5, (pIn.y + pPeak.y) * 0.5, rx, ry);
      ctx.stroke();
    }

    // Guy-cable & tubular steel mast finial node at sail peak
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.48)';
    ctx.lineWidth = Math.max(1.1, tilePx * 0.011);
    ctx.beginPath();
    ctx.moveTo(pIn.x, pIn.y);
    ctx.lineTo(pPeak.x, pPeak.y);
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = Math.max(1.2, tilePx * 0.012);
    ctx.beginPath();
    ctx.arc(pPeak.x, pPeak.y, Math.max(2.2, tilePx * 0.022), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Renders all 24 unified v3.9 plazas (`bp.plazas`, `bp.landmarkPlazas`, `bp.olympiaCampusPlaza`,
 * `bp.heidelbergCobblePlazas`, `bp.subwayBays`) cleanly below buildings and connected flush
 * to sidewalks/shoulders, styled distinctly by `surface` and `id`.
 */
function paintUnifiedPlazas2D(ctx, bp, tilePx) {
  const oktRaw = bp.oktoberfestPlaza;
  const cafeRaw = bp.cafeSchwabingTerrace;
  const collected = [];

  const matchesExisting = (poly) => {
    const b = polyBounds(poly);
    return collected.some(
      (it) =>
        Math.hypot(it.bounds.cx - b.cx, it.bounds.cy - b.cy) < 0.14 &&
        Math.abs(it.bounds.maxX - it.bounds.minX - (b.maxX - b.minX)) < 0.25
    );
  };

  const addEntry = (item, fallbackId = '', fallbackSurface = '') => {
    if (!item) return;
    const polys = extractPolyArray(item.polygon ?? item);
    for (const poly of polys) {
      if (!poly || poly.length < 3 || matchesExisting(poly)) continue;
      const bounds = polyBounds(poly);
      const id = String(item.id || fallbackId || '').toLowerCase();
      let surface = String(
        item.surface || item.polygon?.surface || fallbackSurface || ''
      ).toLowerCase();

      // Infer id/surface when raw polygons from `bp.plazas` are passed without wrapper metadata
      let resolvedId = id;
      if (!resolvedId) {
        if (Math.hypot(bounds.cx - 11.65, bounds.cy - 1.12) < 0.45) resolvedId = 'olympia_campus_plaza';
        else if (Math.hypot(bounds.cx - 22.58, bounds.cy - 10.35) < 0.45) resolvedId = 'museums_insel_plaza';
        else if (Math.hypot(bounds.cx - 31.18, bounds.cy - 6.13) < 0.45) resolvedId = 'deggendorf_rathaus_plaza';
        else if (Math.hypot(bounds.cx - 29.18, bounds.cy - 6.98) < 0.45) resolvedId = 'polizei_forecourt_plaza';
        else if (Math.hypot(bounds.cx - 17.50, bounds.cy - 14.05) < 0.45) resolvedId = 'swm_forecourt_plaza';
        else if (Math.hypot(bounds.cx - 29.00, bounds.cy - 2.95) < 0.55) resolvedId = 'therme_erding_plaza';
        else if (Math.hypot(bounds.cx - 32.15, bounds.cy - 2.60) < 0.55) resolvedId = 'flugplatz_deggendorf_plaza';
        else if (Math.hypot(bounds.cx - 26.62, bounds.cy - 11.84) < 0.55) resolvedId = 'allianz_esplanade';
        else if (Math.hypot(bounds.cx - 15.45, bounds.cy - 8.55) < 0.45) resolvedId = 'marienplatz_plaza';
        else if (Math.hypot(bounds.cx - 14.68, bounds.cy - 5.57) < 0.35) resolvedId = 'siegestor_west_plaza';
        else if (Math.hypot(bounds.cx - 25.18, bounds.cy - 1.44) < 0.35) resolvedId = 'isarauen_overlook_plaza';
        else if (Math.hypot(bounds.cx - 2.78, bounds.cy - 3.35) < 0.35) resolvedId = 'schloss_plaza';
        else if (Math.hypot(bounds.cx - 2.55, bounds.cy - 1.50) < 0.50) resolvedId = 'helmut_plaza';
        else if (Math.hypot(bounds.cx - 4.95, bounds.cy - 1.52) < 0.45) resolvedId = 'heidelberg_altstadt_plaza';
      }
      if (!surface) {
        if (
          resolvedId === 'schloss_plaza' ||
          resolvedId === 'helmut_plaza' ||
          resolvedId === 'heidelberg_altstadt_plaza'
        ) {
          surface = 'heidelberg_cobble';
        } else if (bounds.cy > 17.5) {
          surface = 'coastal_sandstone';
        }
      }

      collected.push({
        id: resolvedId,
        surface,
        poly,
        bounds,
        meta: item,
      });
    }
  };

  if (bp.olympiaCampusPlaza || bp.olympiaPlaza) {
    addEntry(bp.olympiaCampusPlaza || bp.olympiaPlaza, 'olympia_campus_plaza', 'olympia_campus');
  }
  for (const lp of Array.isArray(bp.landmarkPlazas) ? bp.landmarkPlazas : []) {
    addEntry(lp);
  }
  for (const cp of Array.isArray(bp.heidelbergCobblePlazas) ? bp.heidelbergCobblePlazas : []) {
    addEntry(cp, '', 'heidelberg_cobble');
  }
  for (const sb of Array.isArray(bp.subwayBays) ? bp.subwayBays : []) {
    addEntry(sb, sb?.id || 'subway_bay', 'subway_bay');
  }
  for (const raw of Array.isArray(bp.plazas) ? bp.plazas : []) {
    addEntry(raw);
  }

  const matchesSpecBounds = (b, spec) => {
    if (!spec || !Number.isFinite(Number(spec.minX)) || !Number.isFinite(Number(spec.maxX))) return false;
    return (
      Math.abs(b.cx - (Number(spec.minX) + Number(spec.maxX)) * 0.5) < 0.25 &&
      Math.abs(b.cy - (Number(spec.minY) + Number(spec.maxY)) * 0.5) < 0.25
    );
  };

  let drawnPlazas = 0;
  let drawnSubwayBays = 0;

  for (const entry of collected) {
    const { id, surface, poly, bounds: b, meta } = entry;
    // Dedicated rich renderers handle Café Schwabing terrace & Oktoberfest Festplatz; still count toward 24 plazas
    if (surface === 'cafe_terrace' || id === 'cafe_schwabing_terrace' || matchesSpecBounds(b, cafeRaw)) {
      drawnPlazas++;
      continue;
    }
    if (surface === 'oktoberfest_plaza' || id === 'oktoberfest_plaza' || matchesSpecBounds(b, oktRaw)) {
      drawnPlazas++;
      continue;
    }

    drawnPlazas++;

    // 1) Heidelberg Cobble Plazas (`schloss_plaza`, `helmut_plaza`, `heidelberg_altstadt_plaza`)
    if (surface === 'heidelberg_cobble') {
      fillHeidelbergCobblePoly2D(ctx, poly, tilePx);
      if (id === 'schloss_plaza') {
        // Ceremonial Neckar-sandstone courtyard axis inlay from grand staircase crest [3.22, 3.35] to Torturm [2.52, 3.35]
        ctx.save();
        const ry = 3.35 * tilePx;
        const rx0 = Math.max(b.minX + 0.06, 2.46) * tilePx;
        const rx1 = (b.maxX - 0.01) * tilePx;
        const rw = Math.max(4, rx1 - rx0);
        const rh = 0.34 * tilePx;
        roundRectPath(ctx, rx0, ry - rh * 0.5, rw, rh, tilePx * 0.03);
        ctx.fillStyle = 'rgba(214, 158, 128, 0.34)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(238, 214, 194, 0.56)';
        ctx.lineWidth = Math.max(1.2, tilePx * 0.014);
        ctx.stroke();
        ctx.restore();
      }
      continue;
    }

    // 2) Recessed Transit Station Bays (`subway_bay` — `Haltestellen-Bucht` pads behind sidewalk for `[U]` portals!)
    if (surface === 'subway_bay' || id.startsWith('subway_bay')) {
      drawnSubwayBays++;
      const yaw = Number(meta?.yaw);
      const wWorld = Number(meta?.width ?? meta?.w ?? 0.68);
      const dWorld = Number(meta?.fullDepth ?? meta?.depth ?? meta?.d ?? 0.56);
      const cxWorld = Number(meta?.cx ?? b.cx);
      const cyWorld = Number(meta?.cy ?? b.cy);

      if (Number.isFinite(yaw) && Number.isFinite(cxWorld) && Number.isFinite(cyWorld)) {
        const bwPx = wWorld * tilePx;
        const bdPx = dWorld * tilePx;
        const hw = bwPx * 0.5;
        const hd = bdPx * 0.5;
        const rad = Math.min(tilePx * 0.045, hw * 0.25);

        ctx.save();
        // Local +Y faces the road/sidewalk (+Z in Three.js with `yaw = atan2(toRoadDx, toRoadDy)`), -Y is rear of bay
        ctx.translate(cxWorld * tilePx, cyWorld * tilePx);
        ctx.rotate(-yaw);

        roundRectPath(ctx, -hw, -hd, bwPx, bdPx, rad);
        const bg = ctx.createLinearGradient(0, hd, 0, -hd);
        bg.addColorStop(0, '#ebe3d3');
        bg.addColorStop(0.35, '#dfe5ec');
        bg.addColorStop(1, '#cfd7e2');
        ctx.fillStyle = bg;
        ctx.fill();

        // Crisp transit tile paver grid
        ctx.save();
        roundRectPath(ctx, -hw, -hd, bwPx, bdPx, rad);
        ctx.clip();
        const step = Math.max(6, tilePx * 0.095);
        ctx.strokeStyle = 'rgba(100, 116, 139, 0.26)';
        ctx.lineWidth = Math.max(1, tilePx * 0.009);
        for (let lx = -hw + step; lx < hw; lx += step) {
          ctx.beginPath();
          ctx.moveTo(lx, -hd);
          ctx.lineTo(lx, hd);
          ctx.stroke();
        }
        for (let ly = -hd + step; ly < hd; ly += step) {
          ctx.beginPath();
          ctx.moveTo(-hw, ly);
          ctx.lineTo(hw, ly);
          ctx.stroke();
        }
        // Tactile white/amber transit boarding guidance strip near sidewalk threshold (+hd)
        const stripY = hd - tilePx * 0.055;
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-hw + tilePx * 0.05, stripY, bwPx - tilePx * 0.10, Math.max(2, tilePx * 0.022));
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(-hw + tilePx * 0.05, stripY + Math.max(1, tilePx * 0.007), bwPx - tilePx * 0.10, Math.max(1, tilePx * 0.009));
        ctx.restore();

        // 3-sided granite U-curb around rear (-hd) and flanks, OPEN on road-facing (+hd) sidewalk threshold!
        const traceRearUCurb = () => {
          ctx.beginPath();
          ctx.moveTo(-hw, hd - tilePx * 0.015);
          ctx.lineTo(-hw, -hd + rad);
          ctx.quadraticCurveTo(-hw, -hd, -hw + rad, -hd);
          ctx.lineTo(hw - rad, -hd);
          ctx.quadraticCurveTo(hw, -hd, hw, -hd + rad);
          ctx.lineTo(hw, hd - tilePx * 0.015);
        };
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        traceRearUCurb();
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = Math.max(2.2, tilePx * 0.034);
        ctx.stroke();

        traceRearUCurb();
        ctx.strokeStyle = '#f1f5f9';
        ctx.lineWidth = Math.max(1.1, tilePx * 0.016);
        ctx.stroke();

        ctx.restore();
      } else {
        ctx.save();
        ctx.beginPath();
        traceSmoothPath(ctx, poly, tilePx, true);
        ctx.fillStyle = '#dce3eb';
        ctx.fill();
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = Math.max(1.8, tilePx * 0.028);
        ctx.stroke();
        ctx.restore();
      }
      continue;
    }

    // 3) Algarve Warm Golden Coastal Sandstone Terraces (`coastal_sandstone` — 6 Algarve venues)
    if (surface === 'coastal_sandstone') {
      ctx.save();
      ctx.beginPath();
      traceSmoothPath(ctx, poly, tilePx, true);
      const cg = ctx.createLinearGradient(b.minX * tilePx, b.minY * tilePx, b.maxX * tilePx, b.maxY * tilePx);
      cg.addColorStop(0, '#f6e4ba');
      cg.addColorStop(0.52, '#ecd093');
      cg.addColorStop(1, '#deb972');
      ctx.fillStyle = cg;
      ctx.fill();
      ctx.strokeStyle = '#b68a4c';
      ctx.lineWidth = Math.max(1.8, tilePx * 0.028);
      ctx.stroke();

      ctx.clip();
      const stepX = Math.max(8, tilePx * 0.14);
      const stepY = Math.max(7, tilePx * 0.11);
      ctx.strokeStyle = 'rgba(138, 96, 42, 0.24)';
      ctx.lineWidth = Math.max(1, tilePx * 0.01);
      let row = 0;
      for (let py = b.minY * tilePx + stepY; py < b.maxY * tilePx; py += stepY, row++) {
        ctx.beginPath();
        ctx.moveTo(b.minX * tilePx, py);
        ctx.lineTo(b.maxX * tilePx, py);
        ctx.stroke();
        const shift = (row % 2) * stepX * 0.5;
        for (let px = b.minX * tilePx + shift; px < b.maxX * tilePx; px += stepX) {
          ctx.beginPath();
          ctx.moveTo(px, py - stepY);
          ctx.lineTo(px, py);
          ctx.stroke();
          if ((row + Math.round(px / stepX)) % 3 === 0) {
            ctx.fillStyle = 'rgba(255, 250, 235, 0.28)';
            ctx.fillRect(px + 1.5, py - stepY + 1.5, stepX * 0.45, stepY * 0.45);
          }
        }
      }
      ctx.restore();
      continue;
    }

    // 4) Olympia & BMW Campus Esplanade (`olympia_campus_plaza`) + 5-sail translucent cyan `Olympia-Zeltdach` motif!
    if (id === 'olympia_campus_plaza') {
      ctx.save();
      ctx.beginPath();
      traceSmoothPath(ctx, poly, tilePx, true);
      const og = ctx.createLinearGradient(b.minX * tilePx, b.minY * tilePx, b.maxX * tilePx, b.maxY * tilePx);
      og.addColorStop(0, '#eef2f6');
      og.addColorStop(0.55, '#e2e8f0');
      og.addColorStop(1, '#d5dde7');
      ctx.fillStyle = og;
      ctx.fill();
      ctx.strokeStyle = '#8b95a3';
      ctx.lineWidth = Math.max(2, tilePx * 0.03);
      ctx.stroke();

      ctx.clip();
      const slab = Math.max(9, tilePx * 0.18);
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.20)';
      ctx.lineWidth = Math.max(1, tilePx * 0.009);
      for (let px = b.minX * tilePx; px <= b.maxX * tilePx; px += slab) {
        ctx.beginPath();
        ctx.moveTo(px, b.minY * tilePx);
        ctx.lineTo(px, b.maxY * tilePx);
        ctx.stroke();
      }
      for (let py = b.minY * tilePx; py <= b.maxY * tilePx; py += slab) {
        ctx.beginPath();
        ctx.moveTo(b.minX * tilePx, py);
        ctx.lineTo(b.maxX * tilePx, py);
        ctx.stroke();
      }

      drawOlympiaZeltdachCanopyMotif2D(ctx, bp, tilePx);
      ctx.restore();
      continue;
    }

    // 5) Specific Civic, Industrial, Resort, Airfield & Cultural Forecourt Plazas
    const isSwm = id === 'swm_forecourt_plaza';
    const isAirfield = id === 'flugplatz_deggendorf_plaza';
    const isTherme = id === 'therme_erding_plaza';
    const isMuseum = id === 'museums_insel_plaza';
    const isDeggendorf = id === 'deggendorf_rathaus_plaza' || id === 'polizei_forecourt_plaza';
    const isAllianz = id === 'allianz_esplanade';
    const isOverlookRotunda = id === 'isarauen_overlook_plaza';

    ctx.save();
    ctx.beginPath();
    traceSmoothPath(ctx, poly, tilePx, true);

    const pg = ctx.createLinearGradient(b.minX * tilePx, b.minY * tilePx, b.maxX * tilePx, b.maxY * tilePx);
    if (isSwm) {
      pg.addColorStop(0, '#d5dbe2');
      pg.addColorStop(1, '#c1cad4');
    } else if (isAirfield) {
      pg.addColorStop(0, '#dae0e6');
      pg.addColorStop(1, '#c6cfd8');
    } else if (isTherme) {
      pg.addColorStop(0, '#f4ebd7');
      pg.addColorStop(1, '#e5d6b8');
    } else if (isAllianz) {
      pg.addColorStop(0, '#e8ecf1');
      pg.addColorStop(1, '#d5dce5');
    } else if (isMuseum) {
      pg.addColorStop(0, '#efe7d6');
      pg.addColorStop(1, '#dfd3bc');
    } else {
      pg.addColorStop(0, '#ebe3d3');
      pg.addColorStop(1, '#dad0bc');
    }
    ctx.fillStyle = pg;
    ctx.fill();

    ctx.strokeStyle = isSwm
      ? '#64707d'
      : isAirfield
        ? '#707d8a'
        : isTherme
          ? '#9e8d6f'
          : isAllianz
            ? '#8793a1'
            : '#968b78';
    ctx.lineWidth = Math.max(1.8, tilePx * (isOverlookRotunda ? 0.036 : 0.028));
    ctx.stroke();

    ctx.clip();
    const stepX = Math.max(8, tilePx * (isAirfield || isSwm ? 0.20 : 0.15));
    const stepY = Math.max(7, tilePx * (isAirfield || isSwm ? 0.18 : 0.13));
    ctx.strokeStyle =
      isSwm || isAirfield ? 'rgba(71, 85, 105, 0.24)' : 'rgba(112, 100, 82, 0.22)';
    ctx.lineWidth = Math.max(1, tilePx * 0.009);
    let rIdx = 0;
    for (let py = b.minY * tilePx + stepY; py < b.maxY * tilePx; py += stepY, rIdx++) {
      ctx.beginPath();
      ctx.moveTo(b.minX * tilePx, py);
      ctx.lineTo(b.maxX * tilePx, py);
      ctx.stroke();
      const shift = isAirfield || isSwm ? 0 : (rIdx % 2) * stepX * 0.5;
      for (let px = b.minX * tilePx + shift; px < b.maxX * tilePx; px += stepX) {
        ctx.beginPath();
        ctx.moveTo(px, py - stepY);
        ctx.lineTo(px, py);
        ctx.stroke();
      }
    }

    if (isMuseum) {
      // Neoclassical Ehrenhof compass medallion south of museumsinsel_ave
      const mx = b.cx * tilePx;
      const my = (b.minY + (b.maxY - b.minY) * 0.38) * tilePx;
      const mr = tilePx * 0.22;
      ctx.strokeStyle = 'rgba(124, 104, 74, 0.36)';
      ctx.lineWidth = Math.max(1.2, tilePx * 0.014);
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(mx, my, mr * 0.52, 0, Math.PI * 2);
      ctx.stroke();
    } else if (isDeggendorf && id === 'deggendorf_rathaus_plaza') {
      // Bavarian civic Marktplatz fountain ring around (31.10, 6.75)
      const fx = 31.10 * tilePx;
      const fy = 6.72 * tilePx;
      ctx.strokeStyle = 'rgba(120, 104, 82, 0.38)';
      ctx.lineWidth = Math.max(1.4, tilePx * 0.016);
      ctx.beginPath();
      ctx.arc(fx, fy, tilePx * 0.24, 0, Math.PI * 2);
      ctx.stroke();
    } else if (isTherme) {
      // Turquoise thermal lagoon mosaic accent ribbon
      ctx.strokeStyle = 'rgba(6, 182, 212, 0.34)';
      ctx.lineWidth = Math.max(2, tilePx * 0.026);
      ctx.beginPath();
      traceSmoothPath(ctx, poly, tilePx, true);
      ctx.stroke();
    } else if (isAirfield) {
      // Subtle yellow airfield apron taxiway guidance stripe
      const ay = (b.maxY - 0.16) * tilePx;
      ctx.strokeStyle = 'rgba(234, 179, 8, 0.58)';
      ctx.lineWidth = Math.max(1.6, tilePx * 0.018);
      ctx.setLineDash([tilePx * 0.14, tilePx * 0.10]);
      ctx.beginPath();
      ctx.moveTo((b.minX + 0.18) * tilePx, ay);
      ctx.lineTo((b.maxX - 0.18) * tilePx, ay);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (isSwm) {
      // Industrial clinker-brick header border & amber service-yard safety stripe
      ctx.strokeStyle = 'rgba(159, 65, 52, 0.38)';
      ctx.lineWidth = Math.max(2, tilePx * 0.024);
      ctx.beginPath();
      traceSmoothPath(ctx, poly, tilePx, true);
      ctx.stroke();
    } else if (isOverlookRotunda) {
      // Scenic river overlook rotunda concentric stone ring
      ctx.strokeStyle = 'rgba(98, 88, 72, 0.38)';
      ctx.lineWidth = Math.max(1.2, tilePx * 0.013);
      ctx.beginPath();
      ctx.arc(b.cx * tilePx, b.cy * tilePx, tilePx * 0.18, 0, Math.PI * 2);
      ctx.stroke();
    } else if (id === 'marienplatz_plaza') {
      // Marienplatz fountain plaza ring at (15.45, 7.89)
      ctx.strokeStyle = 'rgba(120, 106, 86, 0.34)';
      ctx.lineWidth = Math.max(1.4, tilePx * 0.016);
      ctx.beginPath();
      ctx.arc(15.45 * tilePx, 7.89 * tilePx, tilePx * 0.25, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  _lastVector2DStats.plazaCount = drawnPlazas;
  _lastVector2DStats.subwayBayCount = drawnSubwayBays;
}

/**
 * Draws park zone grass biome tints BEFORE coastal ocean and inland lakes so Olympiasee & Westpark-Weiher
 * are never painted over by opaque park green.
 */
function paintParkBiomeZones(ctx, bp, tilePx) {
  const parkZones = Array.isArray(bp.parkZones) ? bp.parkZones : [];
  for (const pz of parkZones) {
    const polys = extractPolyArray(pz);
    const pts = polys[0] || extractSplinePoints(pz);
    if (!pts || pts.length < 3) continue;
    ctx.save();
    ctx.beginPath();
    traceSmoothPath(ctx, pts, tilePx, true);
    const biome = String(pz.biome || '').toLowerCase();
    ctx.fillStyle =
      pz.color ||
      (biome.includes('forest') ? '#499e4e' : biome.includes('sand') ? '#ead49a' : '#61be58');
    ctx.fill();
    ctx.strokeStyle = 'rgba(42, 118, 46, 0.42)';
    ctx.lineWidth = tilePx * 0.045;
    ctx.stroke();

    ctx.clip();
    const b = polyBounds(pts);
    ctx.fillStyle = 'rgba(205, 244, 152, 0.12)';
    const step = tilePx * 0.55;
    for (let sx = b.minX * tilePx - tilePx; sx < b.maxX * tilePx + tilePx; sx += step * 2) {
      ctx.fillRect(sx, b.minY * tilePx - tilePx, step, (b.maxY - b.minY + 2) * tilePx);
    }
    ctx.restore();
  }
}

function drawPergolaPlateau2D(ctx, plateau, tilePx) {
  const cx = Number(plateau.cx ?? plateau.x ?? 0);
  const cy = Number(plateau.cy ?? plateau.y ?? 0);
  if (!Number.isFinite(cx) || !Number.isFinite(cy)) return;
  const rWorld = Number(plateau.radius) || 0.32;
  const rPx = Math.max(tilePx * 0.18, rWorld * tilePx);
  const px = cx * tilePx;
  const py = cy * tilePx;
  const isWestpark = String(plateau.parkId || plateau.id || '').includes('westpark');
  const yaw = isWestpark ? Math.PI * 0.35 : Number(plateau.yaw) || 0;

  ctx.save();
  ctx.translate(px, py);

  // Subtle patio contact shadow
  ctx.fillStyle = 'rgba(15, 28, 22, 0.22)';
  ctx.beginPath();
  ctx.arc(3, 4, rPx * 1.03, 0, Math.PI * 2);
  ctx.fill();

  // Octagonal/circular warm cobblestone stone patio under pergola
  const sides = 8;
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = yaw + (i / sides) * Math.PI * 2 + Math.PI / sides;
    const vx = Math.cos(a) * rPx * 1.02;
    const vy = Math.sin(a) * rPx * 1.02;
    if (i === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  }
  ctx.closePath();

  const patioGrad = ctx.createRadialGradient(-rPx * 0.2, -rPx * 0.2, rPx * 0.08, 0, 0, rPx * 1.02);
  patioGrad.addColorStop(0, '#e3d8c6');
  patioGrad.addColorStop(0.68, '#d0c2ac');
  patioGrad.addColorStop(1, '#b8a890');
  ctx.fillStyle = patioGrad;
  ctx.fill();
  ctx.strokeStyle = '#7c705f';
  ctx.lineWidth = Math.max(1.8, tilePx * 0.026);
  ctx.stroke();

  // Inner cobble radial ring & stone joints
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(98, 86, 68, 0.34)';
  ctx.lineWidth = Math.max(1, tilePx * 0.011);
  ctx.beginPath();
  ctx.arc(0, 0, rPx * 0.62, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < sides; i++) {
    const a = yaw + (i / sides) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * rPx * 0.22, Math.sin(a) * rPx * 0.22);
    ctx.lineTo(Math.cos(a) * rPx * 1.04, Math.sin(a) * rPx * 1.04);
    ctx.stroke();
  }
  ctx.restore();

  // Timber pergola roof lattice centered directly atop the stone patio
  ctx.rotate(yaw);
  const pw = rPx * 1.24;
  const pd = rPx * 1.24;
  const hw = pw * 0.5;
  const hd = pd * 0.5;

  // Soft lattice drop shadow onto patio
  ctx.fillStyle = 'rgba(26, 20, 14, 0.22)';
  ctx.fillRect(-hw + 3, -hd + 3, pw, pd);

  // Outer timber rim beams
  ctx.strokeStyle = '#5c3a1e';
  ctx.lineWidth = Math.max(2.4, tilePx * 0.028);
  ctx.strokeRect(-hw, -hd, pw, pd);

  // Crossed sunlit cedar slats
  ctx.strokeStyle = '#b47d46';
  ctx.lineWidth = Math.max(1.6, tilePx * 0.018);
  const slats = 4;
  for (let s = 0; s < slats; s++) {
    const y = -hd + ((s + 0.5) / slats) * pd;
    ctx.beginPath();
    ctx.moveTo(-hw - 2, y);
    ctx.lineTo(hw + 2, y);
    ctx.stroke();
  }
  // Longitudinal rafters
  ctx.strokeStyle = '#8d5c2f';
  ctx.lineWidth = Math.max(1.8, tilePx * 0.022);
  for (const fx of [-hw * 0.55, hw * 0.55]) {
    ctx.beginPath();
    ctx.moveTo(fx, -hd - 2);
    ctx.lineTo(fx, hd + 2);
    ctx.stroke();
  }

  // 4 corner timber posts
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      ctx.fillStyle = '#6c4223';
      ctx.strokeStyle = '#3b2210';
      ctx.lineWidth = Math.max(1, tilePx * 0.01);
      ctx.beginPath();
      ctx.arc(sx * hw, sy * hd, Math.max(2.2, tilePx * 0.026), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}

function paintPergolaPlateaus2D(ctx, bp, tilePx) {
  const pergolaPlateaus = Array.isArray(bp.parkPergolaPlateaus) ? bp.parkPergolaPlateaus : [];
  for (const plateau of pergolaPlateaus) {
    if (!plateau) continue;
    drawPergolaPlateau2D(ctx, plateau, tilePx);
  }
}

/**
 * Modul 2.3 (2D Parity): Draws all 10 connected scenic curved `bp.parkPaths` continuously
 * from endpoint to endpoint (with flush border-free mouth tucks into abutting sidewalks, plazas,
 * piers, and `bav_forest`) plus all 4 granite-curbed `bp.parkOverlookBays`.
 */
function paintParksPathsAndDetails(ctx, bp, tilePx) {
  const parkPaths = Array.isArray(bp.parkPaths) ? bp.parkPaths : [];

  // Two-pass path painting (borders first with `butt` caps at thresholds, then core fills with +0.022u endpoint tucks)
  // so path junctions (e.g. `olympia_campus_west_link` -> `olympia_path`) and sidewalk/plaza thresholds fuse with 0 dark seam lines!
  const preparedPaths = [];
  for (let pIdx = 0; pIdx < parkPaths.length; pIdx++) {
    const pp = parkPaths[pIdx];
    const pts = extractSplinePoints(pp);
    if (pts.length < 2) continue;
    const closed = Boolean(pp.closed);
    const style = String(pp.style || pp.kind || 'gravel').toLowerCase();
    const widthWorld = Number(pp.width ?? (pp.halfWidth ? pp.halfWidth * 2 : 0.18)) || 0.18;
    const widthPx = Math.max(tilePx * 0.10, widthWorld * tilePx);

    const isWood = style.includes('wood') || style.includes('boardwalk') || style.includes('plank');
    const isCobble = style.includes('cobble');
    const isPaved = style.includes('paved') || style.includes('stone') || style.includes('paver');
    const isSand = !isWood && (style.includes('sand') || style.includes('beach'));

    const borderCol = isWood
      ? '#5a3b1e'
      : isCobble
        ? '#786f62'
        : isPaved
          ? '#8a8275'
          : isSand
            ? '#c8ab6e'
            : '#a59575';
    const coreCol =
      pp.color ||
      (isWood
        ? '#c78f54'
        : isCobble
          ? '#cbc0ae'
          : isPaved
            ? '#e3dcd0'
            : isSand
              ? '#f2dfab'
              : '#efe4c8');

    // Extend core fill +0.022u outward at open endpoints so it bridges across outer sidewalk/plaza borders seamlessly
    let corePts = pts;
    if (!closed && pts.length >= 2) {
      const p0 = pts[0];
      const p1 = pts[1];
      const d0Len = Math.hypot(p0.x - p1.x, p0.y - p1.y) || 1;
      const pn = pts[pts.length - 1];
      const pn1 = pts[pts.length - 2];
      const dnLen = Math.hypot(pn.x - pn1.x, pn.y - pn1.y) || 1;
      const tuck = 0.022;
      corePts = [
        { x: p0.x + ((p0.x - p1.x) / d0Len) * tuck, y: p0.y + ((p0.y - p1.y) / d0Len) * tuck },
        ...pts,
        { x: pn.x + ((pn.x - pn1.x) / dnLen) * tuck, y: pn.y + ((pn.y - pn1.y) / dnLen) * tuck },
      ];
    }

    preparedPaths.push({
      pIdx,
      pp,
      pts,
      corePts,
      closed,
      widthWorld,
      widthPx,
      isWood,
      isCobble,
      isPaved,
      borderCol,
      coreCol,
    });
  }

  // Pass A: Path outer curb/earth borders (`butt` cap stops cleanly at sidewalk/plaza edge)
  for (const item of preparedPaths) {
    ctx.save();
    ctx.lineCap = item.closed ? 'round' : 'butt';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    traceSmoothPath(ctx, item.pts, tilePx, item.closed);
    ctx.strokeStyle = item.borderCol;
    ctx.lineWidth = item.widthPx + tilePx * 0.044;
    ctx.stroke();
    ctx.restore();
  }

  // Pass B: Path core fill + tactile plank / paver / pebble detail
  for (const item of preparedPaths) {
    const { pIdx, pts, corePts, closed, widthPx, isWood, isCobble, isPaved, coreCol } = item;
    ctx.save();
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    traceSmoothPath(ctx, corePts, tilePx, closed);
    ctx.strokeStyle = coreCol;
    ctx.lineWidth = widthPx;
    ctx.stroke();

    const pArc = buildArcLengthTable(pts, closed);
    if (pArc.total > 0.20) {
      if (isWood) {
        ctx.strokeStyle = 'rgba(74, 46, 22, 0.42)';
        ctx.lineWidth = Math.max(1.2, tilePx * 0.014);
        for (let d = 0.08; d < pArc.total; d += 0.12) {
          const sm = sampleAtDist(pts, pArc, d, closed);
          const nx = -Math.sin(sm.heading) * widthPx * 0.46;
          const ny = Math.cos(sm.heading) * widthPx * 0.46;
          ctx.beginPath();
          ctx.moveTo(sm.x * tilePx - nx, sm.y * tilePx - ny);
          ctx.lineTo(sm.x * tilePx + nx, sm.y * tilePx + ny);
          ctx.stroke();
        }
      } else if (isPaved || isCobble) {
        ctx.strokeStyle = isCobble ? 'rgba(84, 74, 60, 0.28)' : 'rgba(116, 108, 94, 0.24)';
        ctx.lineWidth = Math.max(1, tilePx * 0.01);
        for (let d = 0.10; d < pArc.total - 0.04; d += 0.14) {
          const sm = sampleAtDist(pts, pArc, d, closed);
          const nx = -Math.sin(sm.heading) * widthPx * 0.44;
          const ny = Math.cos(sm.heading) * widthPx * 0.44;
          ctx.beginPath();
          ctx.moveTo(sm.x * tilePx - nx, sm.y * tilePx - ny);
          ctx.lineTo(sm.x * tilePx + nx, sm.y * tilePx + ny);
          ctx.stroke();
        }
      } else {
        for (let d = 0.12; d < pArc.total; d += 0.20) {
          const sm = sampleAtDist(pts, pArc, d, closed);
          const jitter = (((Math.round(d * 37) + pIdx * 11) % 3) - 1) * widthPx * 0.2;
          const px = sm.x * tilePx - Math.sin(sm.heading) * jitter;
          const py = sm.y * tilePx + Math.cos(sm.heading) * jitter;
          ctx.fillStyle = 'rgba(156, 138, 104, 0.28)';
          ctx.beginPath();
          ctx.arc(px, py, Math.max(1.4, tilePx * 0.016), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }
  _lastVector2DStats.parkPathCount = preparedPaths.length;

  // Granite-curbed paved Park Overlook Bays (`blueprint.parkOverlookBays`) attached seamlessly to 2D park paths
  const pathRuns2D = preparedPaths.map((r) => ({
    id: String(r.pp.id || ''),
    pts: r.pts,
    closed: r.closed,
    halfWidth: r.widthWorld * 0.5,
  }));

  const snapOverlookBayToPath2D = (id, anchorX, anchorY, lakeCenter, preferredPathId, rawW = 0.54, rawD = 0.28, explicitYaw = null) => {
    const wUnits = rawW >= 1.5 ? rawW / 10 : rawW;
    const dUnits = rawD >= 1.0 ? rawD / 10 : rawD;
    let bestAnchor = null;
    for (let pass = 0; pass < 2 && !bestAnchor; pass++) {
      for (let i = 0; i < pathRuns2D.length; i++) {
        const run = pathRuns2D[i];
        if (pass === 0 && preferredPathId && !run.id.includes(String(preferredPathId))) continue;
        const pr = projectPointToPolyline2D(anchorX, anchorY, run.pts, run.closed);
        if (!bestAnchor || pr.dist < bestAnchor.dist) {
          const segA = run.pts[pr.segIndex];
          const segB = run.pts[(pr.segIndex + 1) % run.pts.length];
          const tdx = segB.x - segA.x;
          const tdy = segB.y - segA.y;
          const tLen = Math.hypot(tdx, tdy) || 1;
          bestAnchor = {
            x: pr.x,
            y: pr.y,
            dist: pr.dist,
            nx: -tdy / tLen,
            ny: tdx / tLen,
            halfWidth: run.halfWidth,
          };
        }
      }
    }
    if (!bestAnchor) {
      return {
        id,
        cx: anchorX,
        cy: anchorY,
        wUnits,
        dUnits,
        yaw: Number.isFinite(explicitYaw) ? explicitYaw : 0,
      };
    }
    let nx = bestAnchor.nx;
    let ny = bestAnchor.ny;
    const toTargetX = (lakeCenter?.x ?? anchorX) - bestAnchor.x;
    const toTargetY = (lakeCenter?.y ?? anchorY) - bestAnchor.y;
    if (nx * toTargetX + ny * toTargetY < 0) {
      nx = -nx;
      ny = -ny;
    }
    const hd = dUnits * 0.5;
    const centerOff = Math.max(0.08, (bestAnchor.halfWidth || 0.09) - 0.025) + hd;
    const cx = bestAnchor.x + nx * centerOff;
    const cy = bestAnchor.y + ny * centerOff;
    const yaw = Number.isFinite(explicitYaw) ? explicitYaw : Math.atan2(nx, ny);
    return {
      id,
      cx,
      cy,
      anchorX: bestAnchor.x,
      anchorY: bestAnchor.y,
      wUnits,
      dUnits,
      yaw,
    };
  };

  const rawOverlookBays = Array.isArray(bp.parkOverlookBays) ? bp.parkOverlookBays : [];
  const baySpecs2D = [];

  for (let i = 0; i < rawOverlookBays.length; i++) {
    const b = rawOverlookBays[i];
    if (!b) continue;
    const bx = Number(b.cx ?? b.x ?? b.wx);
    const by = Number(b.cy ?? b.y ?? b.wy);
    if (!Number.isFinite(bx) || !Number.isFinite(by)) continue;
    baySpecs2D.push({
      id: b.id || `overlook_bay_${i + 1}`,
      cx: bx,
      cy: by,
      wUnits: Number(b.width ?? b.w ?? 0.44),
      dUnits: Number(b.depth ?? b.d ?? 0.22),
      yaw: Number(b.yaw ?? 0),
      anchorKind: b.anchorKind || (b.roadId ? 'road' : 'path'),
      style: b.style || 'granite_paver',
      ensemble: Array.isArray(b.ensemble) ? b.ensemble : null,
    });
  }

  for (let bIdx = 0; bIdx < baySpecs2D.length; bIdx++) {
    const bay = baySpecs2D[bIdx];
    const bwPx = Math.max(tilePx * 0.24, bay.wUnits * tilePx);
    const bdPx = Math.max(tilePx * 0.16, bay.dUnits * tilePx);
    const hw = bwPx * 0.5;
    const hd = bdPx * 0.5;
    const rad = Math.min(tilePx * 0.045, hw * 0.28, hd * 0.42);
    const isCobble = String(bay.style || '').includes('cobble');

    ctx.save();
    ctx.translate(bay.cx * tilePx, bay.cy * tilePx);
    ctx.rotate(-bay.yaw); // Local +Y = Three.js +Z (OPEN front mouth facing path/sidewalk/water!)

    // Subtle ground drop shadow behind rear corners
    ctx.fillStyle = 'rgba(15, 28, 38, 0.18)';
    roundRectPath(ctx, -hw + 2, -hd + 2, bwPx, bdPx - 2, rad);
    ctx.fill();

    // Paver/cobble bay deck — square open +Y mouth tucked under path/sidewalk, rounded rear corners (-Y)
    const traceBayDeck = () => {
      ctx.beginPath();
      ctx.moveTo(-hw, hd);
      ctx.lineTo(-hw, -hd + rad);
      ctx.quadraticCurveTo(-hw, -hd, -hw + rad, -hd);
      ctx.lineTo(hw - rad, -hd);
      ctx.quadraticCurveTo(hw, -hd, hw, -hd + rad);
      ctx.lineTo(hw, hd);
      ctx.closePath();
    };
    traceBayDeck();
    const bayGrad = ctx.createLinearGradient(0, hd, 0, -hd);
    bayGrad.addColorStop(0, isCobble ? '#ebe3d3' : '#e6ded0');
    bayGrad.addColorStop(1, isCobble ? '#dad0bf' : '#d5ccbc');
    ctx.fillStyle = bayGrad;
    ctx.fill();

    ctx.save();
    traceBayDeck();
    ctx.clip();
    const courseStepX = Math.max(7, tilePx * 0.10);
    const courseStepY = Math.max(5, tilePx * 0.075);
    ctx.strokeStyle = 'rgba(110, 102, 88, 0.24)';
    ctx.lineWidth = Math.max(0.9, tilePx * 0.008);
    let rIdx = 0;
    for (let ly = -hd + courseStepY; ly < hd; ly += courseStepY, rIdx++) {
      ctx.beginPath();
      ctx.moveTo(-hw, ly);
      ctx.lineTo(hw, ly);
      ctx.stroke();
      const xShift = (rIdx % 2) * (courseStepX * 0.5);
      for (let lx = -hw + xShift; lx < hw; lx += courseStepX) {
        ctx.beginPath();
        ctx.moveTo(lx, ly - courseStepY);
        ctx.lineTo(lx, ly);
        ctx.stroke();
      }
    }
    ctx.restore();

    // 3-sided granite U-curb around rear (-Y) & flanks ONLY, OPEN at front (+Y) path/sidewalk threshold!
    const curbEndY = hd - tilePx * 0.045;
    const traceRearUCurb = () => {
      ctx.beginPath();
      ctx.moveTo(-hw, curbEndY);
      ctx.lineTo(-hw, -hd + rad);
      ctx.quadraticCurveTo(-hw, -hd, -hw + rad, -hd);
      ctx.lineTo(hw - rad, -hd);
      ctx.quadraticCurveTo(hw, -hd, hw, -hd + rad);
      ctx.lineTo(hw, curbEndY);
    };
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    traceRearUCurb();
    ctx.strokeStyle = '#756d60';
    ctx.lineWidth = Math.max(2.0, tilePx * 0.028);
    ctx.stroke();

    traceRearUCurb();
    ctx.strokeStyle = '#ece4d4';
    ctx.lineWidth = Math.max(1.0, tilePx * 0.014);
    ctx.stroke();

    // Top-down park bench icon matching 3D (backrest at rear -Y, open wood seat facing +Y path/sidewalk/water!)
    const benchW = tilePx * 0.16;
    const benchD = tilePx * 0.055;
    const benchY = -tilePx * 0.045;
    // Shadow
    ctx.fillStyle = 'rgba(20, 24, 28, 0.24)';
    ctx.fillRect(-benchW * 0.5 + 1.5, benchY - benchD * 0.5 + 1.5, benchW, benchD);
    // Warm timber seat facing +Y
    ctx.fillStyle = '#a16236';
    ctx.fillRect(-benchW * 0.5, benchY - benchD * 0.2, benchW, benchD * 0.72);
    // Dark backrest bar at rear -Y
    ctx.fillStyle = '#4a2c18';
    ctx.fillRect(-benchW * 0.52, benchY - benchD * 0.52, benchW * 1.04, benchD * 0.34);

    // Side trash bin (+0.155u, -0.025u) & lamp (-0.160u, -0.030u)
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.arc(0.155 * tilePx, -0.025 * tilePx, Math.max(2.0, tilePx * 0.022), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(-0.160 * tilePx, -0.030 * tilePx, Math.max(2.0, tilePx * 0.020), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }
  _lastVector2DStats.parkOverlookBayCount = baySpecs2D.length;
}

/**
 * Modul 4.2 (2D Parity): Warm Neckar-sandstone fortified retaining walls (`bp.heidelbergBastionWalls`)
 * along the east toe of `Schlosshügel` with cast hillside shadow, battered masonry base,
 * projecting buttress pilasters (`Strebepfeiler`) framing the grand staircase portals, and stone coping.
 */
function paintHeidelbergBastionWalls2D(ctx, bp, tilePx) {
  const walls = Array.isArray(bp.heidelbergBastionWalls)
    ? bp.heidelbergBastionWalls
    : Array.isArray(bp.bastionWalls)
      ? bp.bastionWalls
      : [];
  let drawn = 0;

  for (const w of walls) {
    if (!w) continue;
    const pts = Array.isArray(w.points) && w.points.length >= 2 ? normalizePoints(w.points) : extractSplinePoints(w);
    if (pts.length < 2) continue;
    const arc = buildArcLengthTable(pts, false);
    if (arc.total < 0.05) continue;

    const thickPx = Math.max(4, tilePx * 0.058);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 1) Subtle downhill retaining shadow cast onto lower Schlossgarten slope
    ctx.save();
    ctx.translate(tilePx * 0.022, tilePx * 0.018);
    ctx.beginPath();
    traceSmoothPath(ctx, pts, tilePx, false);
    ctx.strokeStyle = 'rgba(28, 16, 12, 0.24)';
    ctx.lineWidth = thickPx * 1.16;
    ctx.stroke();
    ctx.restore();

    // 2) Clean sandstone wall body + subtle coping crest (no chunky projecting boxes!)
    ctx.beginPath();
    traceSmoothPath(ctx, pts, tilePx, false);
    ctx.strokeStyle = '#5c2d1e';
    ctx.lineWidth = thickPx;
    ctx.stroke();

    ctx.beginPath();
    traceSmoothPath(ctx, pts, tilePx, false);
    ctx.strokeStyle = '#c47356';
    ctx.lineWidth = thickPx * 0.78;
    ctx.stroke();

    if (w.hasCoping !== false) {
      ctx.beginPath();
      traceSmoothPath(ctx, pts, tilePx, false);
      ctx.strokeStyle = '#e8b89b';
      ctx.lineWidth = thickPx * 0.40;
      ctx.stroke();
    }

    ctx.restore();
    drawn++;
  }

  _lastVector2DStats.bastionWallCount = drawn;
}

/**
 * Modul 4.1 (2D Parity): Crisp architectural top-down stepped stone staircases (`bp.stairways3D` &
 * `sp.isStairway` fallbacks: `stair_schloss_heidelberg`, `stair_polarlicht_helmut`, `stair_olympiaberg_pergola`)
 * with individual stone treads, deep riser shadows, sunlit nosings, intermediate landings (`Zwischenpodeste`),
 * and cheek balustrades + carved portal/landing newel finials!
 */
function paintStairways3DIn2D(ctx, bp, tilePx) {
  const rawStairs = Array.isArray(bp.stairways3D) ? bp.stairways3D.slice() : [];
  const coveredRoadIds = new Set(rawStairs.map((st) => st?.roadId).filter(Boolean));

  // Synthesize stairway specs for any `sp.isStairway` in `bp.roadSplines` not already in `bp.stairways3D`
  const rawSplines = Array.isArray(bp.roadSplines) ? bp.roadSplines : [];
  const nonStairRoads = rawSplines
    .filter((r) => r && !r.isStairway)
    .map((r) => ({
      pts: extractSplinePoints(r),
      closed: Boolean(r.closed),
      outerHw: (Number(r.halfWidth) || 0.34) + (r.sidewalkWidth !== undefined ? Number(r.sidewalkWidth) : 0.16),
    }))
    .filter((r) => r.pts.length >= 2);

  for (const sp of rawSplines) {
    if (!sp || !sp.isStairway || coveredRoadIds.has(sp.id)) continue;
    const fullPts = extractSplinePoints(sp);
    if (fullPts.length < 2) continue;
    const filtered = fullPts.filter((p) =>
      nonStairRoads.every((nr) => projectPointToPolyline2D(p.x, p.y, nr.pts, nr.closed).dist >= nr.outerHw - 0.02)
    );
    const pts = filtered.length >= 2 ? filtered : fullPts;
    rawStairs.push({
      id: `stair_${sp.id}`,
      roadId: sp.id,
      region: 'heidelberg',
      style: 'sandstone_grand',
      width: (Number(sp.halfWidth) || 0.2) * 2,
      hasBalustrade: true,
      cheekWidth: 0.044,
      stepCount: 14,
      landings: [{ tStart: 0.44, tEnd: 0.56 }],
      points: pts,
    });
  }

  let drawn = 0;
  for (const st of rawStairs) {
    if (!st) continue;
    const rawPts =
      Array.isArray(st.points) && st.points.length >= 2 ? normalizePoints(st.points) : extractSplinePoints(st);
    if (rawPts.length < 2) continue;

    // Tuck bottom & top thresholds +0.018u into abutting sidewalk / plaza / pergola patio for 0-gap threshold contact
    const p0 = rawPts[0];
    const p1 = rawPts[1];
    const d0 = Math.hypot(p0.x - p1.x, p0.y - p1.y) || 1;
    const pn = rawPts[rawPts.length - 1];
    const pn1 = rawPts[rawPts.length - 2];
    const dn = Math.hypot(pn.x - pn1.x, pn.y - pn1.y) || 1;
    const tuck = 0.018;
    const pts = [
      { x: p0.x + ((p0.x - p1.x) / d0) * tuck, y: p0.y + ((p0.y - p1.y) / d0) * tuck },
      ...rawPts,
      { x: pn.x + ((pn.x - pn1.x) / dn) * tuck, y: pn.y + ((pn.y - pn1.y) / dn) * tuck },
    ];

    const arc = buildArcLengthTable(pts, false);
    if (arc.total < 0.05) continue;

    const style = String(st.style || '').toLowerCase();
    const isSandstone = style.includes('sandstone') || String(st.region || '').toLowerCase() === 'heidelberg';
    const hasBalustrade = Boolean(st.hasBalustrade ?? isSandstone);
    const widthWorld = Number(st.width ?? (st.halfWidth ? st.halfWidth * 2 : 0.36)) || 0.36;
    const treadSpanPx = Math.max(tilePx * 0.16, widthWorld * tilePx);
    const cheekPx = Math.max(2.2, tilePx * 0.024);
    const outerWidthPx = treadSpanPx + cheekPx * 2;
    const landings = Array.isArray(st.landings) ? st.landings : [];

    const baseColA = isSandstone ? '#d69d80' : '#dfd9cd';
    const baseColB = isSandstone ? '#c5876a' : '#cfc8ba';
    const landingCol = isSandstone ? '#e0b398' : '#eae4d8';
    const nosingCol = isSandstone ? '#f5d4be' : '#f8f5ee';
    const riserShadowCol = isSandstone ? 'rgba(92, 48, 34, 0.36)' : 'rgba(64, 58, 50, 0.34)';
    const cheekOuterCol = isSandstone ? '#5c2d1e' : '#575147';
    const cheekCoreCol = isSandstone ? '#bd6a4f' : '#968e80';
    const cheekCapCol = isSandstone ? '#f0c7ad' : '#ece6d9';

    ctx.save();
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';

    // 1) Staircase drop shadow
    ctx.save();
    ctx.translate(tilePx * 0.025, tilePx * 0.032);
    ctx.beginPath();
    traceSmoothPath(ctx, pts, tilePx, false);
    ctx.strokeStyle = 'rgba(18, 16, 14, 0.28)';
    ctx.lineWidth = outerWidthPx + tilePx * 0.02;
    ctx.stroke();
    ctx.restore();

    // 2) Continuous stone carriage & tread bed
    ctx.beginPath();
    traceSmoothPath(ctx, pts, tilePx, false);
    ctx.strokeStyle = cheekOuterCol;
    ctx.lineWidth = outerWidthPx;
    ctx.stroke();

    ctx.beginPath();
    traceSmoothPath(ctx, pts, tilePx, false);
    ctx.strokeStyle = baseColA;
    ctx.lineWidth = treadSpanPx;
    ctx.stroke();

    // 3) Individual stepped stone treads, intermediate landings (`Zwischenpodeste`), riser shadows & nosings!
    const rawStepCount = Math.max(8, Math.min(24, Number(st.stepCount) || Math.round(arc.total / 0.045)));
    const stepPitch = arc.total / rawStepCount;
    const halfTread = treadSpanPx * 0.49;

    // Paint intermediate landings as broad inlaid stone slabs first
    const isInsideLanding = (tNorm) =>
      landings.some((ld) => tNorm >= Number(ld.tStart) - 0.008 && tNorm <= Number(ld.tEnd) + 0.008);

    for (const ld of landings) {
      const s0 = clamp2D(Number(ld.tStart) * arc.total, 0, arc.total);
      const s1 = clamp2D(Number(ld.tEnd) * arc.total, 0, arc.total);
      if (s1 - s0 < 0.015) continue;
      const ldPts = slicePolyline2D(pts, arc, s0, s1, false);
      if (ldPts.length >= 2) {
        ctx.save();
        ctx.lineCap = 'butt';
        ctx.beginPath();
        traceSmoothPath(ctx, ldPts, tilePx, false);
        ctx.strokeStyle = landingCol;
        ctx.lineWidth = treadSpanPx;
        ctx.stroke();

        // Decorative inlaid stone border frame on the landing platform
        const midSm = sampleAtDist(pts, arc, (s0 + s1) * 0.5, false);
        const ldLenPx = Math.max(5, (s1 - s0) * tilePx);
        ctx.translate(midSm.x * tilePx, midSm.y * tilePx);
        ctx.rotate(midSm.heading);
        ctx.strokeStyle = isSandstone ? 'rgba(92, 42, 28, 0.42)' : 'rgba(96, 88, 76, 0.36)';
        ctx.lineWidth = Math.max(1, tilePx * 0.011);
        ctx.strokeRect(-ldLenPx * 0.38, -halfTread * 0.78, ldLenPx * 0.76, halfTread * 1.56);
        ctx.restore();
      }
    }

    // Paint crisp transverse stepped treads along every flight segment outside landings
    const treadDepthPx = Math.max(2.4, stepPitch * tilePx);
    for (let k = 0; k < rawStepCount; k++) {
      const dMid = (k + 0.5) * stepPitch;
      const tNorm = dMid / arc.total;
      if (isInsideLanding(tNorm)) continue;

      const sm = sampleAtDist(pts, arc, dMid, false);
      ctx.save();
      ctx.translate(sm.x * tilePx, sm.y * tilePx);
      ctx.rotate(sm.heading);

      // Alternating stone tread tone
      ctx.fillStyle = k % 2 === 0 ? baseColA : baseColB;
      ctx.fillRect(-treadDepthPx * 0.5, -halfTread, treadDepthPx, halfTread * 2);

      // Sunlit front step nosing highlight (facing downhill toward -X)
      ctx.strokeStyle = nosingCol;
      ctx.lineWidth = Math.max(1.1, tilePx * 0.012);
      ctx.beginPath();
      ctx.moveTo(-treadDepthPx * 0.44, -halfTread);
      ctx.lineTo(-treadDepthPx * 0.44, halfTread);
      ctx.stroke();

      // Deep architectural riser shadow line right below nosing
      ctx.strokeStyle = riserShadowCol;
      ctx.lineWidth = Math.max(1.3, tilePx * 0.015);
      ctx.beginPath();
      ctx.moveTo(-treadDepthPx * 0.5, -halfTread);
      ctx.lineTo(-treadDepthPx * 0.5, halfTread);
      ctx.stroke();

      ctx.restore();
    }

    // Crisp riser lines at start & end of each intermediate landing too
    for (const ld of landings) {
      for (const tEdge of [Number(ld.tStart), Number(ld.tEnd)]) {
        if (!Number.isFinite(tEdge)) continue;
        const sm = sampleAtDist(pts, arc, clamp2D(tEdge * arc.total, 0, arc.total), false);
        ctx.save();
        ctx.translate(sm.x * tilePx, sm.y * tilePx);
        ctx.rotate(sm.heading);
        ctx.strokeStyle = riserShadowCol;
        ctx.lineWidth = Math.max(1.5, tilePx * 0.017);
        ctx.beginPath();
        ctx.moveTo(0, -halfTread);
        ctx.lineTo(0, halfTread);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 4) Flanking stone cheek walls / balustrades (`Wangenmauern & Balustraden`) + square portal/landing newel posts!
    const cheekOffsetWorld = (treadSpanPx * 0.5 + cheekPx * 0.5) / tilePx;
    const frames = computePolylineNormals2D(pts);
    for (const side of [-1, 1]) {
      const railPts = pts.map((p, idx) => ({
        x: p.x + frames[idx].nx * cheekOffsetWorld * side,
        y: p.y + frames[idx].ny * cheekOffsetWorld * side,
      }));

      ctx.beginPath();
      traceSmoothPath(ctx, railPts, tilePx, false);
      ctx.strokeStyle = cheekOuterCol;
      ctx.lineWidth = cheekPx + Math.max(1.6, tilePx * 0.018);
      ctx.stroke();

      ctx.beginPath();
      traceSmoothPath(ctx, railPts, tilePx, false);
      ctx.strokeStyle = cheekCoreCol;
      ctx.lineWidth = cheekPx * 0.82;
      ctx.stroke();

      ctx.beginPath();
      traceSmoothPath(ctx, railPts, tilePx, false);
      ctx.strokeStyle = cheekCapCol;
      ctx.lineWidth = cheekPx * 0.44;
      ctx.stroke();

      if (hasBalustrade) {
        const rArc = buildArcLengthTable(railPts, false);
        // Turned stone balusters along the handrail
        for (let d = 0.08; d < rArc.total - 0.06; d += 0.09) {
          const bSm = sampleAtDist(railPts, rArc, d, false);
          ctx.fillStyle = cheekCapCol;
          ctx.strokeStyle = cheekOuterCol;
          ctx.lineWidth = Math.max(0.9, tilePx * 0.009);
          ctx.beginPath();
          ctx.arc(bSm.x * tilePx, bSm.y * tilePx, Math.max(1.4, cheekPx * 0.28), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Square carved newel posts with stone ball finials at bottom portal, landing breaks, and top summit!
        const postTs = [0.02, 0.98];
        for (const ld of landings) {
          if (Number.isFinite(Number(ld.tStart))) postTs.push(Number(ld.tStart));
          if (Number.isFinite(Number(ld.tEnd))) postTs.push(Number(ld.tEnd));
        }
        const postSize = Math.max(4.2, cheekPx * 1.18);
        for (const ptNorm of postTs) {
          const pSm = sampleAtDist(railPts, rArc, clamp2D(ptNorm * rArc.total, 0, rArc.total), false);
          ctx.save();
          ctx.translate(pSm.x * tilePx, pSm.y * tilePx);
          ctx.rotate(pSm.heading);
          ctx.fillStyle = cheekCoreCol;
          ctx.strokeStyle = cheekOuterCol;
          ctx.lineWidth = Math.max(1.1, tilePx * 0.012);
          ctx.fillRect(-postSize * 0.5, -postSize * 0.5, postSize, postSize);
          ctx.strokeRect(-postSize * 0.5, -postSize * 0.5, postSize, postSize);

          ctx.fillStyle = nosingCol;
          ctx.beginPath();
          ctx.arc(0, 0, postSize * 0.30, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    }

    ctx.restore();
    drawn++;
  }

  _lastVector2DStats.stairwayCount = drawn;
}

function projectPointToPolyline2D(x, y, pts, closed = false) {
  const n = pts.length;
  if (n === 0) return { dist: Infinity, x: 0, y: 0, segIndex: 0, t: 0 };
  if (n === 1) return { dist: Math.hypot(x - pts[0].x, y - pts[0].y), x: pts[0].x, y: pts[0].y, segIndex: 0, t: 0 };
  let bestSq = Infinity;
  let best = { dist: Infinity, x: pts[0].x, y: pts[0].y, segIndex: 0, t: 0 };
  const segCount = closed && n > 2 ? n : n - 1;
  for (let i = 0; i < segCount; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    const t = lenSq > 1e-12 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / lenSq)) : 0;
    const px = a.x + dx * t;
    const py = a.y + dy * t;
    const dSq = (x - px) * (x - px) + (y - py) * (y - py);
    if (dSq < bestSq) {
      bestSq = dSq;
      best = { dist: Math.sqrt(dSq), x: px, y: py, segIndex: i, t };
    }
  }
  return best;
}

function slicePolyline2D(pts, arc, d0, d1, closed = false) {
  const lo = Math.max(0, Math.min(arc.total, d0));
  const hi = Math.max(0, Math.min(arc.total, d1));
  if (hi - lo < 0.02 || pts.length < 2) return [];
  const out = [];
  const pStart = sampleAtDist(pts, arc, lo, closed);
  out.push({ x: pStart.x, y: pStart.y });
  const maxIdx = closed ? pts.length : pts.length - 1;
  for (let i = 1; i < maxIdx; i++) {
    const d = arc.cum[i];
    if (d > lo + 1e-3 && d < hi - 1e-3) {
      out.push({ x: pts[i].x, y: pts[i].y });
    }
  }
  const pEnd = sampleAtDist(pts, arc, hi, closed);
  out.push({ x: pEnd.x, y: pEnd.y });
  return out;
}

function pushWrappedArcCut2D(cutsList, totalLength, sCenter, halfSpan, closed = false) {
  if (totalLength <= 1e-6 || halfSpan <= 1e-5) return;
  if (!closed) {
    const a = Math.max(0, sCenter - halfSpan);
    const b = Math.min(totalLength, sCenter + halfSpan);
    if (b - a > 1e-5) cutsList.push([a, b]);
    return;
  }
  const c = ((sCenter % totalLength) + totalLength) % totalLength;
  const h = Math.min(halfSpan, totalLength * 0.49);
  const lo = c - h;
  const hi = c + h;
  if (lo < 0) {
    cutsList.push([0, Math.min(totalLength, hi)]);
    cutsList.push([Math.max(0, totalLength + lo), totalLength]);
  } else if (hi > totalLength) {
    cutsList.push([lo, totalLength]);
    cutsList.push([0, Math.min(totalLength, hi - totalLength)]);
  } else {
    cutsList.push([lo, hi]);
  }
}

function computeTrimmedIntervals2D(pts, arc, circles, closed = false, extraArcCuts = []) {
  const L = arc.total;
  const hasCircles = Array.isArray(circles) && circles.length > 0;
  const hasExtra = Array.isArray(extraArcCuts) && extraArcCuts.length > 0;
  if (L <= 0.025 || (!hasCircles && !hasExtra)) return [[0, L]];

  const cuts = [];
  if (hasExtra) {
    for (let i = 0; i < extraArcCuts.length; i++) {
      const a = Math.max(0, extraArcCuts[i][0]);
      const b = Math.min(L, extraArcCuts[i][1]);
      if (b - a > 1e-5) cuts.push([a, b]);
    }
  }

  if (hasCircles) {
    const segCount = closed ? pts.length : pts.length - 1;
    for (let i = 0; i < segCount; i++) {
      const s0 = arc.cum[i];
      const s1 = arc.cum[i + 1];
      const p0 = pts[i];
      const p1 = pts[(i + 1) % pts.length];
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const A = dx * dx + dy * dy;
      if (A <= 1e-12) continue;
      for (let j = 0; j < circles.length; j++) {
        const c = circles[j];
        const r = c.trimR;
        const fx = p0.x - c.x;
        const fy = p0.y - c.y;
        const B = 2 * (fx * dx + fy * dy);
        const C = fx * fx + fy * fy - r * r;
        const disc = B * B - 4 * A * C;
        if (disc <= 0) continue;
        const sq = Math.sqrt(disc);
        const t1 = Math.max(0, Math.min(1, (-B - sq) / (2 * A)));
        const t2 = Math.max(0, Math.min(1, (-B + sq) / (2 * A)));
        if (t2 > t1 + 1e-5) {
          cuts.push([s0 + t1 * (s1 - s0), s0 + t2 * (s1 - s0)]);
        }
      }
    }
  }

  if (cuts.length === 0) return [[0, L]];
  cuts.sort((a, b) => a[0] - b[0]);
  const merged = [cuts[0].slice()];
  for (let i = 1; i < cuts.length; i++) {
    const prev = merged[merged.length - 1];
    if (cuts[i][0] <= prev[1] + 1e-3) prev[1] = Math.max(prev[1], cuts[i][1]);
    else merged.push(cuts[i].slice());
  }
  const kept = [];
  let cur = 0;
  for (const [cA, cB] of merged) {
    if (cA - cur >= 0.03) kept.push([cur, cA]);
    cur = Math.max(cur, cB);
  }
  if (L - cur >= 0.03) kept.push([cur, L]);
  return kept;
}

function resolveOktoberfestPlaza2D(bp) {
  const oktBuilding = (Array.isArray(bp.specialBuildings) ? bp.specialBuildings : []).find(
    (b) => b && String(b.id || '').toLowerCase() === 'oktoberfest'
  );
  if (!bp.oktoberfestPlaza && !oktBuilding) return null;
  const westSpine = (Array.isArray(bp.roadSplines) ? bp.roadSplines : []).find((r) => r && r.id === 'west_spine');
  const outerSidewalkX =
    4.25 - ((Number(westSpine?.halfWidth) || 0.36) + (westSpine?.sidewalkWidth !== undefined ? Number(westSpine.sidewalkWidth) : 0.19));
  const raw = bp.oktoberfestPlaza || {
    minX: 1.42,
    maxX: outerSidewalkX + 0.02,
    minY: 9.25,
    maxY: 11.05,
    archX: 3.56,
    archY: Number(oktBuilding?.wy ?? oktBuilding?.cy ?? 10.15),
    curbX: outerSidewalkX,
  };
  const curbX = Number.isFinite(Number(raw.curbX)) ? Number(raw.curbX) : outerSidewalkX;
  return {
    minX: Number.isFinite(Number(raw.minX)) ? Number(raw.minX) : 1.42,
    maxX: Number.isFinite(Number(raw.maxX)) ? Number(raw.maxX) : curbX + 0.02,
    minY: Number.isFinite(Number(raw.minY)) ? Number(raw.minY) : 9.25,
    maxY: Number.isFinite(Number(raw.maxY)) ? Number(raw.maxY) : 11.05,
    archX: Number.isFinite(Number(raw.archX)) ? Number(raw.archX) : 3.56,
    archY: Number.isFinite(Number(raw.archY)) ? Number(raw.archY) : 10.15,
    curbX,
    polygon: raw.polygon || null,
  };
}

let _lastVector2DStats = {
  placedCrosswalkCenters: [],
  cobbleStreetCount: 0,
  modeledEntranceCount: 0,
  propertyFenceCount: 0,
  parkOverlookBayCount: 0,
  parkPathCount: 0,
  plazaCount: 0,
  subwayBayCount: 0,
  flaredBellmouthCount: 0,
  stairwayCount: 0,
  bastionWallCount: 0,
  quaySegmentCount: 0,
  maxJunctionHubRatio: 0.96,
};

export function getLastVector2DStats() {
  return _lastVector2DStats;
}

function paintCurvedRoads(ctx, bp, tilePx) {
  const rawSplines = Array.isArray(bp.roadSplines) ? bp.roadSplines : [];
  const roundabouts = Array.isArray(bp.roundabouts) ? bp.roundabouts : [];
  if (rawSplines.length === 0 && roundabouts.length === 0) return;

  const oktSpec = resolveOktoberfestPlaza2D(bp);
  const skipSpurOkt = Boolean(oktSpec);

  // Count cobble_street entries across rawSplines for telemetry while excluding `isStairway`
  // (`schloss_auffahrt`, `polarlicht_weg`) from flat road ribbons — rendered as stepped stone staircases!
  let cobbleStreetCount = 0;
  for (const rs of rawSplines) {
    if (String(rs?.style || '').toLowerCase() === 'cobble_street') cobbleStreetCount++;
  }

  const splines = rawSplines
    .filter((s) => s && !s.isStairway && !(skipSpurOkt && s.id === 'spur_oktoberfest'))
    .map((s) => {
      const style = String(s.style || 'city').toLowerCase();
      const isCountry = style === 'country' || style === 'forest' || style === 'dirt';
      const isSandRoad = style === 'sand_road';
      const isUnpaved = isCountry || isSandRoad;
      const isCobble = style === 'cobble_street';
      const isRing = Boolean(s.isRoundabout || s.isTrafficRing || s.id === 'marien_ring');
      const closed = Boolean(s.closed);
      const sampled = extractSplinePoints(s);
      const arc = buildArcLengthTable(sampled, closed);
      return {
        ...s,
        style,
        isCountry,
        isSandRoad,
        isUnpaved,
        isCobble,
        isRing,
        isRoundabout: Boolean(s.isRoundabout),
        halfWidth:
          Number(s.halfWidth) ||
          (style === 'highway' ? 0.44 : isUnpaved ? 0.28 : 0.34),
        sidewalkWidth:
          isCobble
            ? Math.max(0.08, s.sidewalkWidth !== undefined ? Number(s.sidewalkWidth) : 0.14)
            : s.sidewalkWidth !== undefined
              ? Number(s.sidewalkWidth)
              : isUnpaved
                ? 0
                : style === 'highway'
                  ? 0.08
                  : 0.14,
        closed,
        isBridge: Boolean(s.isBridge || style === 'bridge'),
        sampled,
        arc,
      };
    })
    .filter((s) => s.sampled.length >= 2);

  const pavedSplines = splines.filter((s) => !s.isUnpaved);
  const ringSplines = pavedSplines.filter((s) => s.isRing);

  const roundaboutHasRingSpline = (rb) => {
    const rbId = String(rb.id || '');
    const rx = Number(rb.wx ?? rb.cx ?? rb.x ?? 0);
    const ry = Number(rb.wy ?? rb.cy ?? rb.y ?? 0);
    const rad = Number(rb.radius ?? rb.outerRadius ?? 0.76);
    for (const rs of ringSplines) {
      if (rbId && (rs.id === rbId || rs.roundaboutId === rbId)) return true;
      const p = projectPointToPolyline2D(rx, ry, rs.sampled, rs.closed);
      if (Math.abs(p.dist - rad) < 0.25) return true;
    }
    return false;
  };

  // Modul 1.2 (2D Parity): Trim unpaved (`country` / `sand_road`) splines ONLY to the intersecting
  // paved road's ASPHALT edge (`curbHw - 0.025`), NEVER outside the outer sidewalk, so `bav_forest`
  // renders continuously across `ost_allee`'s east sidewalk right to `ost_allee`'s asphalt edge
  // at BOTH `N_OST_510` and `N_OST_855`!
  const sandTransitionAprons = [];
  for (const s of splines) {
    s.renderPts = s.sampled;
    s.trimStartInfo = null;
    s.trimEndInfo = null;
    if (!s.isUnpaved || s.closed || s.arc.total <= 0.05) continue;

    const checkEnd = (isStart) => {
      const L = s.arc.total;
      const ep = isStart ? s.sampled[0] : s.sampled[s.sampled.length - 1];
      const probeS = isStart ? Math.min(L * 0.45, 0.14) : Math.max(L * 0.55, L - 0.14);
      const inwardPt = sampleAtDist(s.sampled, s.arc, probeS, false);
      let best = null;
      let bestDist = Infinity;

      for (const psp of pavedSplines) {
        const pOuter = psp.halfWidth + Math.max(0.06, psp.sidewalkWidth);
        const proj = projectPointToPolyline2D(ep.x, ep.y, psp.sampled, psp.closed);
        if (proj.dist > pOuter + 0.04) continue;
        const dIn = projectPointToPolyline2D(inwardPt.x, inwardPt.y, psp.sampled, psp.closed).dist;
        if (dIn <= proj.dist + 1e-4) continue;
        if (proj.dist < bestDist) {
          bestDist = proj.dist;
          best = { sp: psp, curbHw: psp.halfWidth, outerHw: pOuter };
        }
      }
      if (!best) return null;

      const targetCurb = Math.max(0.06, best.curbHw - 0.025);
      const targetOuter = best.outerHw + 0.04;
      let curbS = 0;
      let outerS = targetOuter;
      const maxScan = Math.min(L * 0.85, targetOuter * 2.1);
      for (let k = 0; k <= 28; k++) {
        const off = (maxScan * k) / 28;
        const q = isStart ? off : L - off;
        const pt = sampleAtDist(s.sampled, s.arc, q, false);
        const d = projectPointToPolyline2D(pt.x, pt.y, best.sp.sampled, best.sp.closed).dist;
        if (d < targetCurb) curbS = Math.max(curbS, off);
        if (d < targetOuter) outerS = Math.max(outerS, off);
      }
      return {
        pavedSp: best.sp,
        nodeX: ep.x,
        nodeY: ep.y,
        curbHw: best.curbHw,
        outerHw: best.outerHw,
        curbS: Math.min(curbS, L * 0.45),
        outerS: Math.min(outerS, L * 0.72),
      };
    };

    s.trimStartInfo = checkEnd(true);
    s.trimEndInfo = checkEnd(false);

    // v3.10: Country gravel roads (`bav_forest`) tuck deep (0.16 u) under the paved asphalt hub so Pass 1C
    // cleanly interrupts the white sidewalk at BOTH N_OST_510 & N_OST_855 before Pass 2 caps the asphalt!
    const rawS0 = s.isCountry
      ? (s.trimStartInfo ? Math.min(0.16, s.trimStartInfo.curbS * 0.5) : 0)
      : (s.trimStartInfo ? s.trimStartInfo.curbS : 0);
    const rawS1 = s.isCountry
      ? (s.trimEndInfo ? s.arc.total - Math.min(0.16, s.trimEndInfo.curbS * 0.5) : s.arc.total)
      : (s.trimEndInfo ? s.arc.total - s.trimEndInfo.curbS : s.arc.total);
    const s0 = Math.min(rawS0, Math.max(0, s.arc.total - 0.05));
    const s1 = Math.max(s0 + 0.04, rawS1);
    s.trimmedS0 = s0;
    s.trimmedS1 = s1;
    const sliced = slicePolyline2D(s.sampled, s.arc, s0, s1, false);
    if (sliced.length >= 2) s.renderPts = sliced;

    if (s.isSandRoad) {
      if (s.trimStartInfo) {
        sandTransitionAprons.push({
          spline: s,
          curbSample: sampleAtDist(s.sampled, s.arc, s0, false),
          mouthSample: sampleAtDist(s.sampled, s.arc, Math.min(s.arc.total, s0 + 0.24), false),
        });
      }
      if (s.trimEndInfo) {
        sandTransitionAprons.push({
          spline: s,
          curbSample: sampleAtDist(s.sampled, s.arc, s1, false),
          mouthSample: sampleAtDist(s.sampled, s.arc, Math.max(0, s1 - 0.24), false),
        });
      }
    }
  }

  // Build aligned trumpet-flared mouth data (`countryBellmouths2D`) along `bav_forest` at BOTH `N_OST_510` & `N_OST_855`
  const rawFlaredJunctions = Array.isArray(bp.flaredJunctions) ? bp.flaredJunctions : [];
  const countryBellmouths2D = [];
  const addCountryBellmouth = (s, atStart, radiusHint = 0.72) => {
    const trimInfo = atStart ? s.trimStartInfo : s.trimEndInfo;
    const L = s.arc.total;
    if (L < 0.4) return;
    const startOffsetS = 0.16;
    const flareLen = clamp2D(0.90, 0.75, L * 0.42);
    const endOffsetS = Math.min(L * 0.46, startOffsetS + flareLen);
    if (endOffsetS - startOffsetS < 0.18) return;

    const steps = 20;
    const fPts = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const distFromEnd = startOffsetS + (endOffsetS - startOffsetS) * u;
      const arcS = atStart ? distFromEnd : L - distFromEnd;
      const sm = sampleAtDist(s.sampled, s.arc, arcS, false);
      fPts.push({ x: sm.x, y: sm.y });
    }

    const tailHw = s.halfWidth;
    const throatHw = tailHw * 1.44;
    const halfWidthFn = (u) => {
      const fillet = 1 - smoothstep2D(0.0, 1.0, u);
      return tailHw + (throatHw - tailHw) * fillet;
    };

    const gravelRib = buildVariableWidthRibbon2D(fPts, (u) => halfWidthFn(u));
    const vergeRib = buildVariableWidthRibbon2D(fPts, (u) => halfWidthFn(u) + 0.044);
    const earthRib = buildVariableWidthRibbon2D(fPts, (u) => halfWidthFn(u) + 0.092);
    const retDist = Math.min(L * 0.35, Math.max(0.54, trimInfo?.outerHw ?? 0.55));
    const retArcS = atStart ? retDist : L - retDist;
    const retSm = sampleAtDist(s.sampled, s.arc, retArcS, false);
    const retU = clamp2D((retDist - startOffsetS) / Math.max(0.05, endOffsetS - startOffsetS), 0, 1);
    const retLat = halfWidthFn(retU) + 0.045;
    const retNx = -Math.sin(retSm.heading);
    const retNy = Math.cos(retSm.heading);

    countryBellmouths2D.push({
      splineId: s.id,
      atStart,
      nodeX: trimInfo ? trimInfo.nodeX : fPts[0].x,
      nodeY: trimInfo ? trimInfo.nodeY : fPts[0].y,
      throatSample: fPts[0],
      neckSample: fPts[Math.min(fPts.length - 1, 4)],
      throatHw,
      tailHw,
      curbReturnPts: [
        { x: retSm.x + retNx * retLat, y: retSm.y + retNy * retLat },
        { x: retSm.x - retNx * retLat, y: retSm.y - retNy * retLat },
      ],
      fPts,
      gravelRib,
      vergeRib,
      earthRib,
    });
  };

  for (const s of splines) {
    if (!s.isCountry || s.closed) continue;
    for (const atStart of [true, false]) {
      const ep = atStart ? s.sampled[0] : s.sampled[s.sampled.length - 1];
      const matchedFj = rawFlaredJunctions.find(
        (fj) =>
          (!fj?.roadId || fj.roadId === s.id) &&
          Math.hypot(Number(fj?.x ?? fj?.cx ?? NaN) - ep.x, Number(fj?.y ?? fj?.cy ?? NaN) - ep.y) < 0.65
      );
      const trimInfo = atStart ? s.trimStartInfo : s.trimEndInfo;
      if (matchedFj || trimInfo) {
        addCountryBellmouth(s, atStart, matchedFj?.radius ?? 0.72);
      }
    }
  }
  _lastVector2DStats.flaredBellmouthCount = countryBellmouths2D.length;

  // Modul 3.1: Compute safe bridge parapet & shadow intervals `[bridgeSpanS0, bridgeSpanS1]` so bridge parapets
  // NEVER cross transverse roads/sidewalks (e.g. `giesinger_ring` at `N_OST_1425` or `algarve_prom` at `N_BR_SE`)!
  for (const s of pavedSplines) {
    if (!s.isBridge || s.closed) continue;
    const L = s.arc.total;
    const computeBridgeInset = (isStart) => {
      let inset = 0.08;
      const bSm = sampleAtDist(s.sampled, s.arc, isStart ? Math.min(L * 0.5, 0.12) : Math.max(L * 0.5, L - 0.12), false);
      const maxScan = Math.min(L * 0.45, 0.95);
      for (const other of pavedSplines) {
        if (other === s || other.isBridge) continue;
        const ep = isStart ? s.sampled[0] : s.sampled[s.sampled.length - 1];
        const pr0 = projectPointToPolyline2D(ep.x, ep.y, other.sampled, other.closed);
        const oOuter = other.halfWidth + Math.max(0.06, other.sidewalkWidth);
        if (pr0.dist > oOuter + 0.12) continue;
        const d0 = other.arc.cum[pr0.segIndex] ?? 0;
        const d1 = other.arc.cum[pr0.segIndex + 1] ?? other.arc.total;
        const oSm = sampleAtDist(other.sampled, other.arc, d0 + pr0.t * (d1 - d0), other.closed);
        const parallelCos = Math.abs(Math.cos(bSm.heading - oSm.heading));
        if (parallelCos < 0.75) {
          // Transverse intersecting street (e.g. `giesinger_ring` or `algarve_prom`): trim parapet outside its outer sidewalk!
          for (let k = 0; k <= 24; k++) {
            const off = (maxScan * k) / 24;
            const pt = sampleAtDist(s.sampled, s.arc, isStart ? off : L - off, false);
            if (projectPointToPolyline2D(pt.x, pt.y, other.sampled, other.closed).dist < oOuter + 0.045) {
              inset = Math.max(inset, off);
            }
          }
        }
      }
      return Math.min(inset, L * 0.42);
    };
    s.bridgeSpanS0 = computeBridgeInset(true);
    s.bridgeSpanS1 = Math.max(s.bridgeSpanS0 + 0.12, L - computeBridgeInset(false));
  }

  // Endpoint Corner & Dead-End Classifier for Open Paved Splines (including bridgehead-to-mainland joins!)
  const endToEndCornerBridges = [];
  const seenCornerKeys = new Set();
  for (const s of pavedSplines) {
    s.roundCapStart = false;
    s.roundCapEnd = false;
    if (s.closed) continue;

    for (const isStart of [true, false]) {
      const ep = isStart ? s.sampled[0] : s.sampled[s.sampled.length - 1];
      let touchesRing = false;
      let touchesThrough = false;
      const peerEnds = [];

      for (const other of pavedSplines) {
        if (other === s) continue;
        const proj = projectPointToPolyline2D(ep.x, ep.y, other.sampled, other.closed);
        if (proj.dist > 0.24) continue;
        if (other.isRing) {
          touchesRing = true;
          continue;
        }
        const d0 = other.arc.cum[proj.segIndex] ?? 0;
        const d1 = other.arc.cum[proj.segIndex + 1] ?? other.arc.total;
        const sAt = d0 + proj.t * (d1 - d0);
        if (other.closed || (sAt > 0.24 && sAt < other.arc.total - 0.24)) {
          touchesThrough = true;
        } else {
          peerEnds.push({ sp: other, atStart: sAt <= 0.24 });
        }
      }

      if (!touchesRing && !touchesThrough) {
        if (peerEnds.length === 0) {
          if (!s.isBridge) {
            if (isStart) s.roundCapStart = true;
            else s.roundCapEnd = true;
          }
        } else {
          const peer = peerEnds[0].sp;
          const key = `${Math.round(ep.x * 20)}_${Math.round(ep.y * 20)}`;
          if (!seenCornerKeys.has(key)) {
            seenCornerKeys.add(key);
            const pA = sampleAtDist(
              s.sampled,
              s.arc,
              isStart ? Math.min(s.arc.total, 0.26) : Math.max(0, s.arc.total - 0.26),
              false
            );
            const pB = sampleAtDist(
              peer.sampled,
              peer.arc,
              peerEnds[0].atStart ? Math.min(peer.arc.total, 0.26) : Math.max(0, peer.arc.total - 0.26),
              false
            );
            const outerA = s.halfWidth + Math.max(0.06, s.sidewalkWidth);
            const outerB = peer.halfWidth + Math.max(0.06, peer.sidewalkWidth);
            endToEndCornerBridges.push({
              pts: [
                { x: pA.x, y: pA.y },
                { x: ep.x, y: ep.y },
                { x: pB.x, y: pB.y },
              ],
              minOuterHw: Math.min(outerA, outerB),
              minHw: Math.min(s.halfWidth, peer.halfWidth),
              isCobble: s.isCobble && peer.isCobble,
              isHwy:
                (s.style === 'highway' || s.style === 'autobahn') &&
                (peer.style === 'highway' || peer.style === 'autobahn'),
            });
          }
        }
      }
    }
  }

  // Collect traffic-ring merges & non-ring paved junctions + pre-plan crosswalks
  const pavedJunctions = [];
  const trafficRingNodes2D = [];
  const stripeExclusions = [];
  // Suppress `ost_allee` center dashes cleanly across both `bav_forest` flared bellmouth throats (`N_OST_510` & `N_OST_855`)!
  for (const bm of countryBellmouths2D) {
    stripeExclusions.push({ x: bm.nodeX, y: bm.nodeY, trimR: 0.52 });
  }

  const perSplineArcCuts = new Map();
  const addSplineArcCut = (spId, a, b) => {
    if (!spId || b - a <= 1e-5) return;
    let list = perSplineArcCuts.get(spId);
    if (!list) {
      list = [];
      perSplineArcCuts.set(spId, list);
    }
    list.push([a, b]);
  };
  const addArmOutboundCut = (arm, distTo) => {
    const L = arm.sp.arc?.total ?? 0;
    if (L <= 1e-5 || distTo <= 1e-5) return;
    if (arm.sp.closed) {
      let list = perSplineArcCuts.get(arm.sp.id);
      if (!list) {
        list = [];
        perSplineArcCuts.set(arm.sp.id, list);
      }
      pushWrappedArcCut2D(list, L, arm.sNode + arm.dir * distTo * 0.5, distTo * 0.5, true);
    } else if (arm.dir > 0) {
      addSplineArcCut(arm.sp.id, Math.max(0, arm.sNode), Math.min(L, arm.sNode + distTo));
    } else {
      addSplineArcCut(arm.sp.id, Math.max(0, arm.sNode - distTo), Math.min(L, arm.sNode));
    }
  };

  const rawNodes = bp.roadNodes && typeof bp.roadNodes === 'object' ? bp.roadNodes : null;
  const isNearRoundabout = (x, y) =>
    roundabouts.some((rb) => {
      const rx = Number(rb.wx ?? rb.cx ?? rb.x ?? 0);
      const ry = Number(rb.wy ?? rb.cy ?? rb.y ?? 0);
      const outerR = Number(rb.outerRadius ?? rb.radius ?? 0.68);
      return Math.hypot(x - rx, y - ry) <= outerR + 0.42;
    });

  if (rawNodes) {
    const entries = Array.isArray(rawNodes)
      ? rawNodes.map((n, i) => [n.id || `n_${i}`, [n.x ?? n[0], n.y ?? n[1]]])
      : Object.entries(rawNodes);
    for (const [nid, coord] of entries) {
      const nx = Number(coord?.x ?? coord?.[0]);
      const ny = Number(coord?.y ?? coord?.[1]);
      if (!Number.isFinite(nx) || !Number.isFinite(ny)) continue;

      const arms = [];
      const roadIds = new Set();
      let touchesRing = isNearRoundabout(nx, ny);
      const ringIncList = [];

      for (const sp of pavedSplines) {
        const attached = Array.isArray(sp.nodes) && sp.nodes.includes(nid);
        const proj = projectPointToPolyline2D(nx, ny, sp.sampled, sp.closed);
        if (!attached && proj.dist > 0.24) continue;

        const d0 = sp.arc.cum[proj.segIndex] ?? 0;
        const d1 = sp.arc.cum[proj.segIndex + 1] ?? sp.arc.total;
        const sAt = d0 + proj.t * (d1 - d0);

        if (sp.isRing) {
          touchesRing = true;
          ringIncList.push({ sp, sAt });
        }
        roadIds.add(sp.id);

        const eps = 0.22;
        if (sp.closed) {
          const fwd = sampleAtDist(sp.sampled, sp.arc, sAt + 0.15, true);
          const rev = sampleAtDist(sp.sampled, sp.arc, sAt - 0.15, true);
          arms.push({ sp, sNode: sAt, dir: 1, heading: Math.atan2(fwd.y - ny, fwd.x - nx) });
          arms.push({ sp, sNode: sAt, dir: -1, heading: Math.atan2(rev.y - ny, rev.x - nx) });
        } else {
          if (sAt <= sp.arc.total - eps) {
            const fwd = sampleAtDist(sp.sampled, sp.arc, Math.min(sp.arc.total, sAt + 0.2), false);
            arms.push({ sp, sNode: sAt, dir: 1, heading: Math.atan2(fwd.y - ny, fwd.x - nx) });
          }
          if (sAt >= eps) {
            const rev = sampleAtDist(sp.sampled, sp.arc, Math.max(0, sAt - 0.2), false);
            arms.push({ sp, sNode: sAt, dir: -1, heading: Math.atan2(rev.y - ny, rev.x - nx) });
          }
        }
      }

      if (touchesRing) {
        if (ringIncList.length === 0) {
          for (const rSp of ringSplines) {
            const p = projectPointToPolyline2D(nx, ny, rSp.sampled, rSp.closed);
            if (p.dist <= rSp.halfWidth + 0.28) {
              const d0 = rSp.arc.cum[p.segIndex] ?? 0;
              const d1 = rSp.arc.cum[p.segIndex + 1] ?? rSp.arc.total;
              ringIncList.push({ sp: rSp, sAt: d0 + p.t * (d1 - d0) });
            }
          }
        }
        let ringHw = 0.25;
        let isCuldesacRing = false;
        for (const rInc of ringIncList) {
          ringHw = Math.max(ringHw, rInc.sp.halfWidth);
          if (rInc.sp.isSwmCuldesac) isCuldesacRing = true;
        }
        trafficRingNodes2D.push({
          id: nid,
          x: nx,
          y: ny,
          ringHw,
          isCuldesacRing,
          ringIncList,
          arms,
        });
        continue;
      }

      const isOktNode = Boolean(oktSpec) && Math.hypot(nx - 4.25, ny - oktSpec.archY) < 0.45 && arms.length >= 2;
      if (arms.length < 2 || (roadIds.size < 2 && !isOktNode)) continue;

      if (arms.length === 2 && !isOktNode) {
        const dAng = Math.abs(Math.cos(arms[0].heading - arms[1].heading));
        if (Math.cos(arms[0].heading - arms[1].heading) < -0.84 && dAng > 0.84) continue;
      }

      let maxHw = 0;
      let minHw = Infinity;
      let allHwy = true;
      let allCobble = true;
      for (const a of arms) {
        if (a.sp.halfWidth > maxHw) maxHw = a.sp.halfWidth;
        if (a.sp.halfWidth < minHw) minHw = a.sp.halfWidth;
        if (a.sp.style !== 'highway' && a.sp.style !== 'autobahn') allHwy = false;
        if (!a.sp.isCobble) allCobble = false;
      }
      const clearR = maxHw + 0.10;
      stripeExclusions.push({ x: nx, y: ny, trimR: clearR * 0.94 });
      pavedJunctions.push({
        id: nid,
        x: nx,
        y: ny,
        arms,
        maxHw,
        minHw,
        clearR,
        allHwy,
        allCobble,
        isOktNode,
        plannedCrosswalks: [],
      });
    }
  } else {
    for (const jn of detectJunctions(pavedSplines)) {
      if (isNearRoundabout(jn.x, jn.y)) continue;
      const clearR = jn.halfWidth + 0.10;
      stripeExclusions.push({ x: jn.x, y: jn.y, trimR: clearR * 0.94 });
      pavedJunctions.push({
        id: `det_${pavedJunctions.length}`,
        x: jn.x,
        y: jn.y,
        arms: [
          { sp: { halfWidth: jn.halfWidth, isBridge: false, isRing: false, isCobble: false, style: jn.styleA, arc: { total: 4 } }, sNode: 2, dir: 1, heading: jn.headingA },
          { sp: { halfWidth: jn.halfWidth, isBridge: false, isRing: false, isCobble: false, style: jn.styleB, arc: { total: 4 } }, sNode: 2, dir: -1, heading: jn.headingA + Math.PI },
        ],
        maxHw: jn.halfWidth,
        minHw: jn.halfWidth,
        clearR,
        allHwy: jn.styleA === 'highway' && jn.styleB === 'highway',
        allCobble: jn.styleA === 'cobble_street' && jn.styleB === 'cobble_street',
        isOktNode: false,
        plannedCrosswalks: [],
      });
    }
  }

  // Global 2D Crosswalk Planner
  const placedCrosswalkCenters = [];
  const CW_HALF_DEPTH = 0.13;
  const MIN_CROSSWALK_SPLINE_LEN = 1.50;
  const MIN_CROSSWALK_SPACING = 0.92;
  const MAX_CROSSWALK_HEADING_DELTA = 0.065;
  const MIN_RAIL_CROSSWALK_CLEARANCE = 0.85;
  const SUPPRESSED_CROSSWALK_NODES = new Set(['N_WEST_605', 'N_SCHWAB_N', 'N_OST_510', 'N_OST_855']);
  const rawRailCrossings2D = Array.isArray(bp.railCrossings) ? bp.railCrossings : [];
  const railPts2D = bp.railSpline ? extractSplinePoints(bp.railSpline) : [];
  const railClosed2D = Boolean(bp.railSpline?.closed);

  const measureArmCrosswalkCurvature2D = (arm, cwDist) => {
    const sp = arm.sp;
    if (!sp?.sampled || !sp.arc || sp.arc.total <= 1e-5) return Infinity;
    const closed = Boolean(sp.closed);
    const sThroat = arm.sNode + arm.dir * 0.10;
    const sMidApproach = arm.sNode + arm.dir * (cwDist * 0.55);
    const sCenter = arm.sNode + arm.dir * cwDist;
    const probeSpan = CW_HALF_DEPTH * 1.2;
    const samples = [
      sampleAtDist(sp.sampled, sp.arc, sThroat, closed),
      sampleAtDist(sp.sampled, sp.arc, sMidApproach, closed),
      sampleAtDist(sp.sampled, sp.arc, sCenter - probeSpan, closed),
      sampleAtDist(sp.sampled, sp.arc, sCenter, closed),
      sampleAtDist(sp.sampled, sp.arc, sCenter + probeSpan, closed),
    ];
    let maxDelta = 0;
    for (let i = 0; i < samples.length; i++) {
      for (let j = i + 1; j < samples.length; j++) {
        const dAng = Math.abs(normalizeAngle2D(samples[j].heading - samples[i].heading));
        if (dAng > maxDelta) maxDelta = dAng;
      }
    }
    return maxDelta;
  };

  const canPlaceCrosswalk2D = (arm, cwDist, jnX = 0, jnY = 0) => {
    const sp = arm.sp;
    if (!sp || sp.isRing || sp.isBridge || sp.isCobble) return null;
    if (sp.style === 'highway' || sp.style === 'autobahn' || sp.style === 'cobble_street') return null;
    const totalL = sp.arc?.total ?? 0;
    if (totalL < MIN_CROSSWALK_SPLINE_LEN) return null;

    const avail = sp.closed ? totalL * 0.5 : arm.dir > 0 ? totalL - arm.sNode : arm.sNode;
    if (avail < cwDist + CW_HALF_DEPTH + 0.18) return null;

    const headingDelta = measureArmCrosswalkCurvature2D(arm, cwDist);
    if (headingDelta > MAX_CROSSWALK_HEADING_DELTA) return null;

    let cx, cy, heading;
    if (sp.sampled) {
      const pt = sampleAtDist(sp.sampled, sp.arc, arm.sNode + arm.dir * cwDist, Boolean(sp.closed));
      const ahead = sampleAtDist(sp.sampled, sp.arc, arm.sNode + arm.dir * (cwDist + 0.08), Boolean(sp.closed));
      cx = pt.x;
      cy = pt.y;
      heading = Math.atan2(ahead.y - pt.y, ahead.x - pt.x);
    } else {
      cx = jnX + Math.cos(arm.heading) * cwDist;
      cy = jnY + Math.sin(arm.heading) * cwDist;
      heading = arm.heading;
    }

    for (let i = 0; i < rawRailCrossings2D.length; i++) {
      const rc = rawRailCrossings2D[i];
      const rx = Number(rc?.x ?? rc?.wx ?? NaN);
      const ry = Number(rc?.y ?? rc?.wy ?? NaN);
      if (Number.isFinite(rx) && Number.isFinite(ry) && Math.hypot(cx - rx, cy - ry) < MIN_RAIL_CROSSWALK_CLEARANCE) {
        return null;
      }
    }
    if (railPts2D.length >= 2 && projectPointToPolyline2D(cx, cy, railPts2D, railClosed2D).dist < MIN_RAIL_CROSSWALK_CLEARANCE) {
      return null;
    }

    // Never place a zebra crosswalk inside a `bav_forest` flared gravel bellmouth throat!
    for (let i = 0; i < countryBellmouths2D.length; i++) {
      const bm = countryBellmouths2D[i];
      if (Math.hypot(cx - bm.nodeX, cy - bm.nodeY) < bm.throatHw + 0.32) return null;
    }

    for (let i = 0; i < placedCrosswalkCenters.length; i++) {
      const prev = placedCrosswalkCenters[i];
      if (Math.hypot(cx - prev.x, cy - prev.y) < MIN_CROSSWALK_SPACING) {
        return null;
      }
    }

    const tx = Math.cos(heading);
    const ty = Math.sin(heading);
    const nx = -ty;
    const ny = tx;
    const cwHalfW = sp.halfWidth * 0.94;
    for (const rSp of ringSplines) {
      for (const sgnT of [-1, 1]) {
        for (const sgnN of [-1, 1]) {
          const px = cx + tx * sgnT * CW_HALF_DEPTH + nx * sgnN * cwHalfW;
          const py = cy + ty * sgnT * CW_HALF_DEPTH + ny * sgnN * cwHalfW;
          if (projectPointToPolyline2D(px, py, rSp.sampled, rSp.closed).dist < rSp.halfWidth + 0.03) {
            return null;
          }
        }
      }
    }

    return { x: cx, y: cy, heading, cwDist, headingDelta };
  };

  const scanRadialClearDist2D = (arm, ringIncList, targetRingDist) => {
    const sp = arm.sp;
    if (!sp.sampled || ringIncList.length === 0) return targetRingDist;
    const L = sp.arc.total;
    const avail = sp.closed ? L * 0.5 : arm.dir > 0 ? L - arm.sNode : arm.sNode;
    const maxScan = Math.min(avail * 0.88, Math.max(targetRingDist * 3.0, 1.48));
    if (maxScan <= 0.04) return Math.min(avail, targetRingDist);
    const steps = 28;
    let lastInside = 0;
    for (let k = 0; k <= steps; k++) {
      const d = (maxScan * k) / steps;
      const pt = sampleAtDist(sp.sampled, sp.arc, arm.sNode + arm.dir * d, Boolean(sp.closed));
      let minRingD = Infinity;
      for (let r = 0; r < ringIncList.length; r++) {
        const rd = projectPointToPolyline2D(pt.x, pt.y, ringIncList[r].sp.sampled, ringIncList[r].sp.closed).dist;
        if (rd < minRingD) minRingD = rd;
      }
      if (minRingD < targetRingDist) lastInside = d;
    }
    return Math.min(maxScan, Math.max(targetRingDist, lastInside + maxScan / steps));
  };

  // Plan ALL Traffic-Ring radial merges
  const plannedRingMerges2D = [];
  for (const rn of trafficRingNodes2D) {
    const radialArms = rn.arms
      .filter((a) => !a.sp.isRing && !a.sp.isUnpaved)
      .sort((a, b) => b.sp.halfWidth - a.sp.halfWidth);
    if (radialArms.length === 0) continue;

    let maxRadialHw = 0;
    for (const ra of radialArms) {
      if (ra.sp.halfWidth > maxRadialHw) maxRadialHw = ra.sp.halfWidth;
    }

    for (const rInc of rn.ringIncList) {
      let list = perSplineArcCuts.get(rInc.sp.id);
      if (!list) {
        list = [];
        perSplineArcCuts.set(rInc.sp.id, list);
      }
      pushWrappedArcCut2D(list, rInc.sp.arc.total, rInc.sAt, maxRadialHw * 0.85, rInc.sp.closed);
    }

    const isMarienOvalThroat =
      String(rn.id || '').toUpperCase().includes('MARIEN') ||
      rn.ringIncList.some((rInc) => String(rInc.sp?.id || '').toLowerCase() === 'marien_ring');

    for (const arm of radialArms) {
      let chosenCw = null;
      if (!rn.isCuldesacRing && !isMarienOvalThroat && !arm.sp.isCobble) {
        const dOuter = scanRadialClearDist2D(arm, rn.ringIncList, rn.ringHw + 0.04);
        for (const extra of [0.16, 0.24, 0.32]) {
          const hit = canPlaceCrosswalk2D(arm, dOuter + extra, rn.x, rn.y);
          if (hit) {
            chosenCw = hit;
            break;
          }
        }
      }

      if (chosenCw) {
        placedCrosswalkCenters.push({ x: chosenCw.x, y: chosenCw.y, id: `${rn.id}_${arm.sp.id}` });
        const minStopTrim = scanRadialClearDist2D(arm, rn.ringIncList, rn.ringHw + 0.30);
        const trimDist = Math.max(minStopTrim, chosenCw.cwDist + CW_HALF_DEPTH + 0.05);
        addArmOutboundCut(arm, trimDist);
        plannedRingMerges2D.push({
          arm,
          hasCrosswalk: true,
          cw: chosenCw,
          collarStart: Math.min(0.10, rn.ringHw * 0.30),
          collarEnd: trimDist,
        });
      } else {
        const trimDist = scanRadialClearDist2D(arm, rn.ringIncList, rn.ringHw + 0.10);
        addArmOutboundCut(arm, trimDist);
        plannedRingMerges2D.push({
          arm,
          hasCrosswalk: false,
          cw: null,
          collarStart: Math.min(0.10, rn.ringHw * 0.30),
          collarEnd: trimDist,
        });
      }
    }
  }

  // Plan ALL Non-Ring Urban Junction Crosswalks
  for (const jn of pavedJunctions) {
    if (jn.allHwy || jn.allCobble) continue;
    if (SUPPRESSED_CROSSWALK_NODES.has(String(jn.id || ''))) continue;
    if (jn.arms.length < 3 && !jn.isOktNode) continue;
    for (const arm of jn.arms) {
      const hit = canPlaceCrosswalk2D(arm, jn.clearR + 0.08, jn.x, jn.y);
      if (hit) {
        placedCrosswalkCenters.push({ x: hit.x, y: hit.y, id: `${jn.id}_${arm.sp.id || 'arm'}` });
        addArmOutboundCut(arm, hit.cwDist + CW_HALF_DEPTH + 0.05);
        jn.plannedCrosswalks.push({ arm, cw: hit });
      }
    }
  }

  // Pass 1C-Shadow: Elevated bridge water drop-shadows FIRST (underneath sidewalks so bridgeheads have 0 dark seams!)
  for (const s of pavedSplines) {
    if (!s.isBridge) continue;
    const spanPts = slicePolyline2D(s.sampled, s.arc, s.bridgeSpanS0 ?? 0, s.bridgeSpanS1 ?? s.arc.total, false);
    if (spanPts.length < 2) continue;
    ctx.save();
    ctx.translate(tilePx * 0.05, tilePx * 0.07);
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    traceSmoothPath(ctx, spanPts, tilePx, false);
    ctx.strokeStyle = 'rgba(15, 28, 42, 0.34)';
    ctx.lineWidth = (s.halfWidth + s.sidewalkWidth) * 2 * tilePx;
    ctx.stroke();
    ctx.restore();
  }

  // Pass 1A: ALL paved sidewalk outer curb outlines with round caps (smooth corner/junction/bridgehead fillets!)
  for (const s of pavedSplines) {
    const totalSw = (s.halfWidth + Math.max(0.06, s.sidewalkWidth)) * 2 * tilePx;
    const borderR = (totalSw + tilePx * 0.04) * 0.5;
    const curbCol = s.isCobble ? '#6e675d' : s.isBridge ? '#6f675b' : '#8b8374';
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    traceSmoothPath(ctx, s.sampled, tilePx, s.closed);
    ctx.strokeStyle = curbCol;
    ctx.lineWidth = borderR * 2;
    ctx.stroke();
    ctx.restore();
  }
  for (const cb of endToEndCornerBridges) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    traceSmoothPath(ctx, cb.pts, tilePx, false);
    ctx.strokeStyle = cb.isCobble ? '#6e675d' : '#8b8374';
    ctx.lineWidth = cb.minOuterHw * 2 * tilePx + tilePx * 0.04;
    ctx.stroke();
    ctx.restore();
  }
  for (const rb of roundabouts) {
    if (roundaboutHasRingSpline(rb)) continue;
    const cx = Number(rb.wx ?? rb.cx ?? rb.x ?? 0) * tilePx;
    const cy = Number(rb.wy ?? rb.cy ?? rb.y ?? 0) * tilePx;
    const outerR = Number(rb.outerRadius ?? (Number(rb.radius ?? 0.76) + Number(rb.halfWidth ?? 0.32))) * tilePx;
    const swW = Math.max(0.08, Number(rb.sidewalkWidth ?? 0.12)) * tilePx;
    ctx.save();
    ctx.fillStyle = '#8b8374';
    ctx.beginPath();
    ctx.arc(cx, cy, outerR + swW + tilePx * 0.02, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const culDeSacCircles = Array.isArray(bp.culDeSacCircles) ? bp.culDeSacCircles : [];
  for (const cd of culDeSacCircles) {
    const cx = Number(cd?.cx ?? cd?.x ?? NaN) * tilePx;
    const cy = Number(cd?.cy ?? cd?.y ?? NaN) * tilePx;
    const r = Number(cd?.radius ?? 0.52) * tilePx;
    const sw = Math.max(0.08, Number(cd?.sidewalkWidth ?? 0.16)) * tilePx;
    if (!Number.isFinite(cx) || !Number.isFinite(cy) || !Number.isFinite(r)) continue;
    ctx.save();
    ctx.fillStyle = '#8b8374';
    ctx.beginPath();
    ctx.arc(cx, cy, r + sw + tilePx * 0.02, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Pass 1B: ALL paved sidewalk fills SECOND (fuses all sidewalks, corners & bridgehead decks into one clean continuous pedestrian network!)
  for (const s of pavedSplines) {
    const totalSw = (s.halfWidth + Math.max(0.06, s.sidewalkWidth)) * 2 * tilePx;
    const fillCol = s.isCobble ? '#e8e3d9' : s.isBridge ? '#ece3d0' : '#ebe3d3';
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    traceSmoothPath(ctx, s.sampled, tilePx, s.closed);
    ctx.strokeStyle = fillCol;
    ctx.lineWidth = totalSw;
    ctx.stroke();
    ctx.restore();
  }
  for (const cb of endToEndCornerBridges) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    traceSmoothPath(ctx, cb.pts, tilePx, false);
    ctx.strokeStyle = cb.isCobble ? '#e8e3d9' : '#ebe3d3';
    ctx.lineWidth = cb.minOuterHw * 2 * tilePx;
    ctx.stroke();
    ctx.restore();
  }
  for (const rb of roundabouts) {
    if (roundaboutHasRingSpline(rb)) continue;
    const cx = Number(rb.wx ?? rb.cx ?? rb.x ?? 0) * tilePx;
    const cy = Number(rb.wy ?? rb.cy ?? rb.y ?? 0) * tilePx;
    const outerR = Number(rb.outerRadius ?? (Number(rb.radius ?? 0.76) + Number(rb.halfWidth ?? 0.32))) * tilePx;
    const swW = Math.max(0.08, Number(rb.sidewalkWidth ?? 0.12)) * tilePx;
    ctx.save();
    ctx.fillStyle = '#ebe3d3';
    ctx.beginPath();
    ctx.arc(cx, cy, outerR + swW, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const cd of culDeSacCircles) {
    const cx = Number(cd?.cx ?? cd?.x ?? NaN) * tilePx;
    const cy = Number(cd?.cy ?? cd?.y ?? NaN) * tilePx;
    const r = Number(cd?.radius ?? 0.52) * tilePx;
    const sw = Math.max(0.08, Number(cd?.sidewalkWidth ?? 0.16)) * tilePx;
    if (!Number.isFinite(cx) || !Number.isFinite(cy) || !Number.isFinite(r)) continue;
    ctx.save();
    ctx.fillStyle = '#ebe3d3';
    ctx.beginPath();
    ctx.arc(cx, cy, r + sw, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Fuse open-front mouths of bp.subwayBays & road-anchored bp.parkOverlookBays seamlessly over Pass 1A curb line!
  const bayThroats = [
    ...(Array.isArray(bp.subwayBays) ? bp.subwayBays : []),
    ...(Array.isArray(bp.parkOverlookBays)
      ? bp.parkOverlookBays.filter((b) => b && (b.anchorKind === 'road' || Boolean(b.roadId)))
      : []),
  ];
  for (const b of bayThroats) {
    const bx = Number(b?.cx ?? b?.x ?? b?.wx);
    const by = Number(b?.cy ?? b?.y ?? b?.wy);
    const bw = Number(b?.width ?? b?.w ?? 0.44);
    const bd = Number(b?.fullDepth ?? b?.depth ?? b?.d ?? 0.22);
    const byaw = Number(b?.yaw ?? 0);
    if (!Number.isFinite(bx) || !Number.isFinite(by)) continue;
    ctx.save();
    ctx.translate(bx * tilePx, by * tilePx);
    ctx.rotate(-byaw);
    ctx.fillStyle = '#ebe3d3';
    ctx.fillRect(-bw * 0.49 * tilePx, -bd * 0.10 * tilePx, bw * 0.98 * tilePx, bd * 0.65 * tilePx);
    ctx.restore();
  }

  // Pass 1C (Modul 1.2): Continuous `bav_forest` (`country`) & `sand_road` Earth/Dune Shoulders, Flared Bellmouths
  // (`N_OST_510` & `N_OST_855`), and Natural Gravel/Sand Carriageways painted OVER `Pass 1A/1B` sidewalks
  // (cleanly interrupting `ost_allee` sidewalk curbs across BOTH mouths!) and UNDER `Pass 2` paved asphalt!
  for (const s of splines) {
    if (!s.isUnpaved) continue;
    const ptsToDraw = s.renderPts;
    if (!ptsToDraw || ptsToDraw.length < 2) continue;
    ctx.save();
    ctx.lineCap = s.trimStartInfo || s.trimEndInfo ? 'butt' : 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    traceSmoothPath(ctx, ptsToDraw, tilePx, s.closed);
    if (s.isSandRoad) {
      ctx.strokeStyle = 'rgba(182, 148, 86, 0.80)';
      ctx.lineWidth = (s.halfWidth * 2 + 0.22) * tilePx;
      ctx.stroke();
      ctx.strokeStyle = '#d8bf86';
      ctx.lineWidth = (s.halfWidth * 2 + 0.11) * tilePx;
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(96, 76, 52, 0.82)';
      ctx.lineWidth = (s.halfWidth * 2 + 0.19) * tilePx;
      ctx.stroke();
      ctx.strokeStyle = '#7b654a';
      ctx.lineWidth = (s.halfWidth * 2 + 0.09) * tilePx;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Flared trumpet bellmouth earth shoulders (`N_OST_510` & `N_OST_855`)
  for (const bm of countryBellmouths2D) {
    ctx.save();
    ctx.beginPath();
    traceLinearPolyPath(ctx, bm.earthRib.polygon, tilePx, true);
    ctx.fillStyle = 'rgba(96, 76, 52, 0.84)';
    ctx.fill();

    ctx.beginPath();
    traceLinearPolyPath(ctx, bm.vergeRib.polygon, tilePx, true);
    ctx.fillStyle = '#7b654a';
    ctx.fill();
    ctx.restore();
  }

  // Unpaved natural gravel (`bav_forest`) & sand (`west_spit_road`, `spur_ayahuasca`) core carriageways
  for (const s of splines) {
    if (!s.isUnpaved) continue;
    const ptsToDraw = s.renderPts;
    if (!ptsToDraw || ptsToDraw.length < 2) continue;
    ctx.save();
    ctx.lineCap = s.trimStartInfo || s.trimEndInfo ? 'butt' : 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    traceSmoothPath(ctx, ptsToDraw, tilePx, s.closed);
    ctx.strokeStyle = s.isSandRoad ? '#e5cf9c' : '#9c886e';
    ctx.lineWidth = s.halfWidth * 2 * tilePx;
    ctx.stroke();
    ctx.restore();
  }

  // Flared trumpet bellmouth compacted gravel cores (`N_OST_510` & `N_OST_855`) + rounded curb-return end-stones!
  for (const bm of countryBellmouths2D) {
    ctx.save();
    ctx.beginPath();
    traceLinearPolyPath(ctx, bm.gravelRib.polygon, tilePx, true);
    ctx.fillStyle = '#9c886e';
    ctx.fill();

    const retPts = Array.isArray(bm.curbReturnPts) ? bm.curbReturnPts : [];
    for (const cPt of retPts) {
      if (!cPt) continue;
      ctx.fillStyle = '#8b8374';
      ctx.beginPath();
      ctx.arc(cPt.x * tilePx, cPt.y * tilePx, Math.max(2.4, tilePx * 0.026), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#dfd8ca';
      ctx.beginPath();
      ctx.arc(cPt.x * tilePx, cPt.y * tilePx, Math.max(1.4, tilePx * 0.015), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Pass 2A: Warm cobble_street driveways (`polarlicht_weg`) painted UNDER main asphalt carriageways with round caps
  for (const s of pavedSplines) {
    if (!s.isCobble) continue;
    const ptsToDraw = s.sampled;
    if (!ptsToDraw || ptsToDraw.length < 2) continue;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    traceSmoothPath(ctx, ptsToDraw, tilePx, s.closed);
    ctx.strokeStyle = '#cfc7b8';
    ctx.lineWidth = (s.halfWidth * 2 + 0.036) * tilePx;
    ctx.stroke();
    ctx.strokeStyle = '#8c8275';
    ctx.lineWidth = s.halfWidth * 2 * tilePx;
    ctx.stroke();
    ctx.restore();
  }

  // Pass 2B: ALL clean paved asphalt carriageways with round caps (ZERO curb lines cutting across ANY junction, bridgehead, or Wendehammer!)
  for (const s of pavedSplines) {
    if (s.isCobble) continue;
    const ptsToDraw = s.sampled;
    if (!ptsToDraw || ptsToDraw.length < 2) continue;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    traceSmoothPath(ctx, ptsToDraw, tilePx, s.closed);
    ctx.strokeStyle = s.style === 'highway' || s.style === 'autobahn' ? '#475263' : '#546072';
    ctx.lineWidth = s.halfWidth * 2 * tilePx;
    ctx.stroke();
    ctx.restore();
  }
  for (const cd of culDeSacCircles) {
    const cx = Number(cd?.cx ?? cd?.x ?? NaN) * tilePx;
    const cy = Number(cd?.cy ?? cd?.y ?? NaN) * tilePx;
    const r = Number(cd?.radius ?? 0.52) * tilePx;
    if (!Number.isFinite(cx) || !Number.isFinite(cy) || !Number.isFinite(r)) continue;
    ctx.save();
    ctx.fillStyle = '#546072';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const cb of endToEndCornerBridges) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    traceSmoothPath(ctx, cb.pts, tilePx, false);
    ctx.strokeStyle = cb.isCobble ? '#8c8275' : cb.isHwy ? '#475263' : '#546072';
    ctx.lineWidth = cb.minHw * 2 * tilePx;
    ctx.stroke();
    ctx.restore();
  }

  // Flared sandy transition aprons for `sand_road` (`west_spit_road`, `spur_ayahuasca`)
  for (const ap of sandTransitionAprons) {
    const s = ap.spline;
    const cX = ap.curbSample.x * tilePx;
    const cY = ap.curbSample.y * tilePx;
    const mX = ap.mouthSample.x * tilePx;
    const mY = ap.mouthSample.y * tilePx;
    const dx = mX - cX;
    const dy = mY - cY;
    const len = Math.hypot(dx, dy);
    if (len < 2) continue;

    const ang = Math.atan2(dy, dx);
    const wCurb = (s.halfWidth * 1.32 + 0.06) * tilePx;
    const wMouth = s.halfWidth * tilePx;

    ctx.save();
    ctx.translate(cX, cY);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(0, -wCurb);
    ctx.quadraticCurveTo(len * 0.36, -wMouth * 1.06, len, -wMouth);
    ctx.lineTo(len, wMouth);
    ctx.quadraticCurveTo(len * 0.36, wMouth * 1.06, 0, wCurb);
    ctx.closePath();

    const grad = ctx.createLinearGradient(0, 0, len, 0);
    grad.addColorStop(0.0, 'rgba(84, 96, 114, 0.45)');
    grad.addColorStop(0.35, 'rgba(218, 200, 158, 0.65)');
    grad.addColorStop(1.0, 'rgba(229, 207, 156, 0.0)');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();
  }

  // Fallback seamless asphalt lane rings ONLY for roundabouts without a roadSpline entry
  for (const rb of roundabouts) {
    if (roundaboutHasRingSpline(rb)) continue;
    const cx = Number(rb.wx ?? rb.cx ?? rb.x ?? 0) * tilePx;
    const cy = Number(rb.wy ?? rb.cy ?? rb.y ?? 0) * tilePx;
    const outerR = Number(rb.outerRadius ?? (Number(rb.radius ?? 0.76) + Number(rb.halfWidth ?? 0.32))) * tilePx;
    ctx.save();
    ctx.fillStyle = '#546072';
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Clean unmarked asphalt merge collars from traffic rings out to incoming radial streets' stop bars
  for (const pm of plannedRingMerges2D) {
    const sp = pm.arm.sp;
    if (sp.isCobble || !sp.sampled) continue;
    const L = sp.arc.total;
    const dA = pm.arm.dir > 0 ? pm.arm.sNode + pm.collarStart : pm.arm.sNode - pm.collarEnd;
    const dB = pm.arm.dir > 0 ? pm.arm.sNode + pm.collarEnd : pm.arm.sNode - pm.collarStart;
    const segPts = slicePolyline2D(sp.sampled, sp.arc, Math.max(0, dA), Math.min(L, dB), sp.closed);
    if (segPts.length >= 2) {
      ctx.save();
      ctx.lineCap = 'butt';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      traceSmoothPath(ctx, segPts, tilePx, false);
      ctx.strokeStyle = sp.style === 'highway' || sp.style === 'autobahn' ? '#475263' : '#546072';
      ctx.lineWidth = sp.halfWidth * 2 * tilePx;
      ctx.stroke();
      ctx.restore();
    }
  }

  // Pass 3: Natural mineral gravel texture on `bav_forest` (ZERO white highway lines!), sand_road guardrails,
  // cobble courses, traffic-ring mouth-opened dashes & trimmed road centerlines
  for (const s of splines) {
    if (s.isSandRoad) {
      if (s.renderPts.length >= 2) {
        ctx.save();
        ctx.beginPath();
        traceSmoothPath(ctx, s.renderPts, tilePx, false);
        ctx.strokeStyle = 'rgba(196, 158, 94, 0.34)';
        ctx.lineWidth = s.halfWidth * 0.92 * tilePx;
        ctx.stroke();
        ctx.restore();
      }

      const railS0 = s.trimStartInfo ? Math.max(0.78, s.trimStartInfo.outerS + 0.18) : 0.05;
      const railS1 = s.trimEndInfo
        ? Math.max(0, s.arc.total - Math.max(0.78, s.trimEndInfo.outerS + 0.18))
        : s.arc.total - 0.05;
      if (railS1 - railS0 >= 0.35) {
        const railCenterPts = slicePolyline2D(s.sampled, s.arc, railS0, railS1, false);
        const offset = (s.halfWidth + 0.06) * tilePx;
        for (const side of [-1, 1]) {
          const railPts = [];
          for (let i = 0; i < railCenterPts.length; i++) {
            const pPrev = railCenterPts[Math.max(0, i - 1)];
            const pNext = railCenterPts[Math.min(railCenterPts.length - 1, i + 1)];
            const dx = pNext.x - pPrev.x;
            const dy = pNext.y - pPrev.y;
            const len = Math.hypot(dx, dy) || 1;
            railPts.push({
              x: railCenterPts[i].x + ((-dy / len) * offset * side) / tilePx,
              y: railCenterPts[i].y + ((dx / len) * offset * side) / tilePx,
            });
          }
          ctx.save();
          ctx.beginPath();
          traceSmoothPath(ctx, railPts, tilePx, false);
          ctx.strokeStyle = '#5c3b1e';
          ctx.lineWidth = Math.max(4, tilePx * 0.068);
          ctx.lineCap = 'round';
          ctx.stroke();
          ctx.strokeStyle = '#946234';
          ctx.lineWidth = Math.max(2.5, tilePx * 0.044);
          ctx.stroke();

          const rArc = buildArcLengthTable(railPts, false);
          for (let d = 0; d <= rArc.total; d += 0.44) {
            const sp = sampleAtDist(railPts, rArc, d, false);
            ctx.fillStyle = '#946234';
            ctx.strokeStyle = '#4a2e16';
            ctx.lineWidth = Math.max(1.2, tilePx * 0.015);
            ctx.beginPath();
            ctx.arc(sp.x * tilePx, sp.y * tilePx, Math.max(2.2, tilePx * 0.036), 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          ctx.restore();
        }
      }
      continue;
    }

    if (s.isCountry) {
      // Modul 1.2: Natural Bavarian Forest gravel road — ZERO white highway edge lines, ZERO white/cream dashed centerlines!
      // Instead: warm sunlit gravel crown, subtle continuous dual wheel-track ruts, and fine 1.4–2.5 px mineral pebble speckles.
      if (s.renderPts.length >= 2) {
        const cFrames = computePolylineNormals2D(s.renderPts);
        ctx.save();
        ctx.lineCap = 'butt';
        ctx.lineJoin = 'round';

        // Warm sunlit central gravel crown
        ctx.beginPath();
        traceSmoothPath(ctx, s.renderPts, tilePx, false);
        ctx.strokeStyle = 'rgba(206, 186, 156, 0.30)';
        ctx.lineWidth = s.halfWidth * 0.56 * tilePx;
        ctx.stroke();

        // Continuous organic dual wheel-track ruts
        const trackOff = s.halfWidth * 0.44;
        for (const side of [-1, 1]) {
          const trackPts = s.renderPts.map((p, idx) => ({
            x: p.x + cFrames[idx].nx * trackOff * side,
            y: p.y + cFrames[idx].ny * trackOff * side,
          }));
          ctx.beginPath();
          traceSmoothPath(ctx, trackPts, tilePx, false);
          ctx.strokeStyle = 'rgba(104, 84, 60, 0.28)';
          ctx.lineWidth = Math.max(1.8, s.halfWidth * 0.28 * tilePx);
          ctx.stroke();
        }

        // Fine 1.4–2.4 px mineral pebble speckles along `bav_forest`
        const cArc = buildArcLengthTable(s.renderPts, false);
        const pebbleCols = ['rgba(196, 174, 146, 0.36)', 'rgba(105, 79, 54, 0.30)', 'rgba(184, 159, 130, 0.34)'];
        let pIdx = 0;
        for (let d = 0.08; d < cArc.total - 0.06; d += 0.11, pIdx++) {
          const sm = sampleAtDist(s.renderPts, cArc, d, false);
          const lat = (((pIdx * 17) % 11) / 5 - 1) * s.halfWidth * 0.78;
          const px = (sm.x - Math.sin(sm.heading) * lat) * tilePx;
          const py = (sm.y + Math.cos(sm.heading) * lat) * tilePx;
          ctx.fillStyle = pebbleCols[pIdx % pebbleCols.length];
          ctx.beginPath();
          ctx.arc(px, py, 1.1 + (pIdx % 3) * 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      continue;
    }

    if (s.isCobble) {
      const totalL = s.arc.total;
      const halfSpanPx = s.halfWidth * 0.82 * tilePx;
      const settW = Math.max(2.2, tilePx * 0.036);
      const settH = Math.max(2.0, tilePx * 0.026);
      ctx.save();
      let rowIdx = 0;
      const dStart = s.trimStartInfo ? Math.max(0.38, s.trimStartInfo.innerS + 0.06) : 0.09;
      const dEnd = s.trimEndInfo ? totalL - Math.max(0.12, s.trimEndInfo.innerS) : totalL - 0.06;
      for (let d = dStart; d < dEnd; d += 0.14, rowIdx++) {
        const sm = sampleAtDist(s.sampled, s.arc, d, s.closed);
        ctx.save();
        ctx.translate(sm.x * tilePx, sm.y * tilePx);
        ctx.rotate(sm.heading);

        ctx.strokeStyle = 'rgba(54, 46, 38, 0.26)';
        ctx.lineWidth = Math.max(1, tilePx * 0.011);
        ctx.beginPath();
        ctx.moveTo(0, -halfSpanPx);
        ctx.lineTo(0, halfSpanPx);
        ctx.stroke();

        const shift = (rowIdx % 2) * settW * 0.7;
        for (let y = -halfSpanPx + shift; y <= halfSpanPx - settW * 0.5; y += settW * 1.45) {
          ctx.fillStyle = (rowIdx + Math.round(y)) % 2 === 0 ? 'rgba(232, 221, 204, 0.34)' : 'rgba(92, 82, 70, 0.28)';
          ctx.fillRect(-settH * 0.5, y, settH, settW * 0.82);
        }
        ctx.restore();
      }
      ctx.restore();
      continue;
    }

    const extraCuts = perSplineArcCuts.get(s.id) || [];
    const circleCuts = s.isRing ? [] : stripeExclusions;
    const kept = computeTrimmedIntervals2D(s.sampled, s.arc, circleCuts, s.closed, extraCuts);

    for (const [d0, d1] of kept) {
      const segPts = slicePolyline2D(s.sampled, s.arc, d0, d1, s.closed);
      if (segPts.length < 2) continue;

      if (s.style === 'highway' || s.style === 'autobahn') {
        ctx.save();
        ctx.lineCap = 'butt';
        ctx.beginPath();
        traceSmoothPath(ctx, segPts, tilePx, false);
        ctx.strokeStyle = 'rgba(241, 245, 249, 0.72)';
        ctx.lineWidth = s.halfWidth * 1.72 * tilePx;
        ctx.stroke();
        ctx.strokeStyle = '#475263';
        ctx.lineWidth = s.halfWidth * 1.60 * tilePx;
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.lineCap = 'butt';
      ctx.beginPath();
      traceSmoothPath(ctx, segPts, tilePx, false);
      if (s.style === 'highway' || s.style === 'autobahn') {
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = Math.max(2.5, tilePx * 0.036);
        ctx.setLineDash([tilePx * 0.32, tilePx * 0.26]);
      } else if (s.isRing) {
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.78)';
        ctx.lineWidth = Math.max(1.9, tilePx * 0.025);
        ctx.setLineDash([tilePx * 0.18, tilePx * 0.18]);
      } else {
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.85)';
        ctx.lineWidth = Math.max(2, tilePx * 0.028);
        ctx.setLineDash([tilePx * 0.22, tilePx * 0.22]);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  // Roundabout pale stone curb ring, emerald grass center island & Algarve tiny palms
  for (const rb of roundabouts) {
    const hasRingSp = roundaboutHasRingSpline(rb);
    const cx = Number(rb.wx ?? rb.cx ?? rb.x ?? 0) * tilePx;
    const cy = Number(rb.wy ?? rb.cy ?? rb.y ?? 0) * tilePx;
    const outerR = Number(rb.outerRadius ?? (Number(rb.radius ?? 0.76) + Number(rb.halfWidth ?? 0.32))) * tilePx;
    const innerR = Number(rb.innerRadius ?? rb.islandRadius ?? (outerR / tilePx) * 0.36) * tilePx;
    const id = String(rb.id || '').toLowerCase();
    const isAlgarveIsland =
      rb.hasPalm === true ||
      id.includes('west_roundabout') ||
      id.includes('east_roundabout') ||
      id.includes('algarve') ||
      (Number(rb.wy ?? rb.cy ?? rb.y ?? 0) > 15 && !id.includes('swm') && !id.includes('culdesac'));

    ctx.save();
    if (!hasRingSp) {
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
      ctx.lineWidth = Math.max(1.8, tilePx * 0.024);
      ctx.setLineDash([tilePx * 0.16, tilePx * 0.16]);
      ctx.beginPath();
      ctx.arc(cx, cy, (outerR + innerR) * 0.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.fillStyle = '#8b8374';
    ctx.beginPath();
    ctx.arc(cx, cy, innerR + tilePx * 0.075, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ebe3d3';
    ctx.beginPath();
    ctx.arc(cx, cy, innerR + tilePx * 0.055, 0, Math.PI * 2);
    ctx.fill();

    const ig = ctx.createRadialGradient(cx - innerR * 0.22, cy - innerR * 0.22, innerR * 0.08, cx, cy, innerR);
    ig.addColorStop(0, '#72d462');
    ig.addColorStop(0.65, '#46a846');
    ig.addColorStop(1, '#2f7e34');
    ctx.fillStyle = ig;
    ctx.beginPath();
    ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9e9584';
    ctx.lineWidth = Math.max(1.5, tilePx * 0.02);
    ctx.stroke();

    if (isAlgarveIsland) {
      const pr = Math.max(tilePx * 0.18, innerR * 0.72);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = 'rgba(15, 30, 18, 0.28)';
      ctx.beginPath();
      ctx.ellipse(pr * 0.26, pr * 0.34, pr * 0.85, pr * 0.48, 0.3, 0, Math.PI * 2);
      ctx.fill();
      const fronds = 6;
      for (let f = 0; f < fronds; f++) {
        const a = (f / fronds) * Math.PI * 2 + 0.25;
        ctx.save();
        ctx.rotate(a);
        ctx.fillStyle = f % 2 === 0 ? '#2f9e44' : '#58cc62';
        ctx.strokeStyle = '#154720';
        ctx.lineWidth = Math.max(1.2, tilePx * 0.012);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(pr * 0.52, -pr * 0.28, pr, 0);
        ctx.quadraticCurveTo(pr * 0.52, pr * 0.28, 0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#6c4223';
      ctx.beginPath();
      ctx.arc(0, 0, pr * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // Zebra crosswalk painter
  const drawZebraCrosswalk2D = (cw, roadHalfWidth) => {
    const hwPx = roadHalfWidth * tilePx;
    const stripeLen = Math.max(6, tilePx * 0.155);
    const halfSpan = hwPx * 0.94;
    const fullSpan = halfSpan * 2;
    const targetPitch = Math.max(4.5, tilePx * 0.086);
    const count = Math.max(4, Math.round(fullSpan / targetPitch));
    const pitch = fullSpan / count;
    const stripeW = Math.max(2.0, pitch * 0.48);

    ctx.save();
    ctx.translate(cw.x * tilePx, cw.y * tilePx);
    ctx.rotate(cw.heading);

    ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
    for (let i = 0; i < count; i++) {
      const yCenter = -halfSpan + (i + 0.5) * pitch;
      ctx.fillRect(-stripeLen * 0.5, yCenter - stripeW * 0.5, stripeLen, stripeW);
    }

    const stopX = stripeLen * 0.68;
    ctx.fillStyle = 'rgba(248, 250, 252, 0.94)';
    ctx.fillRect(stopX, -halfSpan, Math.max(2.4, tilePx * 0.03), halfSpan * 0.94);
    ctx.restore();
  };

  for (const pm of plannedRingMerges2D) {
    if (pm.hasCrosswalk && pm.cw) {
      drawZebraCrosswalk2D(pm.cw, pm.arm.sp.halfWidth);
    }
  }

  for (const jn of pavedJunctions) {
    ctx.save();
    ctx.fillStyle = jn.allCobble ? '#8c8275' : jn.allHwy ? '#475263' : '#546072';
    ctx.beginPath();
    ctx.arc(jn.x * tilePx, jn.y * tilePx, jn.minHw * 0.96 * tilePx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    for (const item of jn.plannedCrosswalks) {
      drawZebraCrosswalk2D(item.cw, item.arm.sp.halfWidth);
    }
  }

  // Ornate stone bridge parapets & square bridgehead abutment pillars strictly on `[bridgeSpanS0, bridgeSpanS1]`
  for (const s of pavedSplines) {
    if (!s.isBridge) continue;
    const pts = slicePolyline2D(s.sampled, s.arc, s.bridgeSpanS0 ?? 0, s.bridgeSpanS1 ?? s.arc.total, false);
    if (pts.length < 2) continue;
    const offset = (s.halfWidth + Math.max(0.08, s.sidewalkWidth) + 0.015) * tilePx;
    for (const side of [-1, 1]) {
      const railPts = [];
      for (let i = 0; i < pts.length; i++) {
        const pPrev = pts[Math.max(0, i - 1)];
        const pNext = pts[Math.min(pts.length - 1, i + 1)];
        const dx = pNext.x - pPrev.x;
        const dy = pNext.y - pPrev.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        railPts.push({
          x: pts[i].x + (nx * offset * side) / tilePx,
          y: pts[i].y + (ny * offset * side) / tilePx,
        });
      }
      ctx.save();
      ctx.beginPath();
      traceSmoothPath(ctx, railPts, tilePx, false);
      ctx.strokeStyle = '#4a4338';
      ctx.lineWidth = tilePx * 0.095;
      ctx.lineCap = 'butt';
      ctx.stroke();
      ctx.strokeStyle = '#dfd2b8';
      ctx.lineWidth = tilePx * 0.06;
      ctx.stroke();

      const arc = buildArcLengthTable(railPts, false);
      const step = 0.55;
      for (let d = step * 0.5; d < arc.total - 0.12; d += step) {
        const sp = sampleAtDist(railPts, arc, d, false);
        ctx.fillStyle = '#f3ead6';
        ctx.strokeStyle = '#5c5243';
        ctx.lineWidth = Math.max(1.5, tilePx * 0.018);
        ctx.beginPath();
        ctx.arc(sp.x * tilePx, sp.y * tilePx, tilePx * 0.048, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // Square stone bridgehead abutment pillars (`Brückenköpfe`) at start & end of parapet flank
      const abutSize = Math.max(6, tilePx * 0.092);
      for (const endD of [0, arc.total]) {
        const aSm = sampleAtDist(railPts, arc, endD, false);
        ctx.save();
        ctx.translate(aSm.x * tilePx, aSm.y * tilePx);
        ctx.rotate(aSm.heading);
        ctx.fillStyle = '#ede3cf';
        ctx.strokeStyle = '#4a4338';
        ctx.lineWidth = Math.max(1.5, tilePx * 0.018);
        ctx.fillRect(-abutSize * 0.5, -abutSize * 0.5, abutSize, abutSize);
        ctx.strokeRect(-abutSize * 0.5, -abutSize * 0.5, abutSize, abutSize);
        ctx.restore();
      }
      ctx.restore();
    }
  }

  _lastVector2DStats.placedCrosswalkCenters = placedCrosswalkCenters;
  _lastVector2DStats.cobbleStreetCount = cobbleStreetCount;
  _lastVector2DStats.maxJunctionHubRatio = 0.96;
}

/**
 * Phase 2 (2D Parity): Café Schwabing flagstone terrace flush from `ludwig_blvd` east sidewalk (`curbX: 16.07`)
 * to the café west facade (`maxX: 17.75`), with parasols & tables tucked neatly behind the curb.
 */
function paintCafeSchwabingTerrace2D(ctx, bp, tilePx) {
  const spec = bp.cafeSchwabingTerrace;
  if (!spec) return;
  const minX = Number(spec.minX);
  const maxX = Number(spec.maxX);
  const minY = Number(spec.minY);
  const maxY = Number(spec.maxY);
  if (!Number.isFinite(minX) || !Number.isFinite(maxX) || !Number.isFinite(minY) || !Number.isFinite(maxY)) return;
  const curbX = Number.isFinite(Number(spec.curbX)) ? Number(spec.curbX) : minX + 0.05;

  const px = minX * tilePx;
  const py = minY * tilePx;
  const pw = Math.max(8, (maxX - minX) * tilePx);
  const ph = Math.max(8, (maxY - minY) * tilePx);

  ctx.save();

  // Warm flagstone terrace deck flush to ludwig_blvd's east sidewalk
  roundRectPath(ctx, px, py, pw, ph, tilePx * 0.055);
  const terrGrad = ctx.createLinearGradient(px, py, px + pw, py + ph);
  terrGrad.addColorStop(0, '#eae0cf');
  terrGrad.addColorStop(0.55, '#dfd2bd');
  terrGrad.addColorStop(1, '#d2c2a8');
  ctx.fillStyle = terrGrad;
  ctx.fill();
  ctx.strokeStyle = '#998b75';
  ctx.lineWidth = Math.max(1.8, tilePx * 0.025);
  ctx.stroke();

  // Tactile flagstone tile joints
  ctx.save();
  roundRectPath(ctx, px, py, pw, ph, tilePx * 0.055);
  ctx.clip();
  const stepX = Math.max(8, tilePx * 0.14);
  const stepY = Math.max(7, tilePx * 0.12);
  ctx.strokeStyle = 'rgba(116, 102, 82, 0.24)';
  ctx.lineWidth = Math.max(1, tilePx * 0.01);
  let rIdx = 0;
  for (let ty = py + stepY; ty < py + ph; ty += stepY, rIdx++) {
    ctx.beginPath();
    ctx.moveTo(px, ty);
    ctx.lineTo(px + pw, ty);
    ctx.stroke();
    const xOff = (rIdx % 2) * stepX * 0.5;
    for (let tx = px + xOff; tx < px + pw; tx += stepX) {
      ctx.beginPath();
      ctx.moveTo(tx, ty - stepY);
      ctx.lineTo(tx, ty);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Subtle curb border line separating café seating from street sidewalk
  const curbPx = curbX * tilePx;
  ctx.strokeStyle = '#b9aa92';
  ctx.lineWidth = Math.max(1.6, tilePx * 0.022);
  ctx.beginPath();
  ctx.moveTo(curbPx, py + tilePx * 0.04);
  ctx.lineTo(curbPx, py + ph - tilePx * 0.04);
  ctx.stroke();

  // Outdoor café tables + terracotta/cream parasols neatly inside the terrace behind `curbX`
  const innerMinX = curbX + 0.26;
  const innerMaxX = maxX - 0.52;
  const cols = innerMaxX > innerMinX ? [innerMinX + 0.14, Math.min(innerMaxX, innerMinX + 0.58)] : [innerMinX + 0.1];
  const rows = [minY + 0.28, maxY - 0.28];
  let idx = 0;
  for (const txWorld of cols) {
    for (const tyWorld of rows) {
      const tx = txWorld * tilePx;
      const ty = tyWorld * tilePx;
      const pr = tilePx * 0.105;

      ctx.save();
      ctx.translate(tx, ty);

      // Soft parasol shadow
      ctx.fillStyle = 'rgba(26, 20, 14, 0.22)';
      ctx.beginPath();
      ctx.arc(3, 4, pr, 0, Math.PI * 2);
      ctx.fill();

      // Tiny flanking café chairs
      ctx.fillStyle = '#5c3c24';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(side * pr * 0.92, 0, Math.max(1.8, tilePx * 0.024), 0, Math.PI * 2);
        ctx.fill();
      }

      // 8-wedge warm terracotta & cream striped café parasol
      for (let wIdx = 0; wIdx < 8; wIdx++) {
        const a0 = (wIdx / 8) * Math.PI * 2 + idx * 0.25;
        const a1 = ((wIdx + 1) / 8) * Math.PI * 2 + idx * 0.25;
        ctx.fillStyle = wIdx % 2 === 0 ? '#c2593f' : '#fdf6e7';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, pr, a0, a1);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = '#6f2e1e';
      ctx.lineWidth = Math.max(1.1, tilePx * 0.012);
      ctx.beginPath();
      ctx.arc(0, 0, pr, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(1.4, tilePx * 0.016), 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
      idx++;
    }
  }

  ctx.restore();
}

/**
 * Phase 1.3 (2D Parity): Oktoberfest Festplatz Forecourt connecting `oktoberfest` flush to `west_spine`'s west curb!
 */
function paintOktoberfestForecourt2D(ctx, bp, tilePx) {
  const spec = resolveOktoberfestPlaza2D(bp);
  if (!spec) return;
  const { minX, maxX, minY, maxY, archX, archY, curbX } = spec;

  const px = minX * tilePx;
  const py = minY * tilePx;
  const pw = Math.max(10, (maxX - minX) * tilePx);
  const ph = Math.max(10, (maxY - minY) * tilePx);

  ctx.save();

  // 1) Warm Bavarian cobblestone & blue-white diamond-inlaid forecourt deck flush to west_spine sidewalk
  roundRectPath(ctx, px, py, pw, ph, tilePx * 0.08);
  const deckGrad = ctx.createLinearGradient(px, py, px + pw, py + ph);
  deckGrad.addColorStop(0, '#ebe2d1');
  deckGrad.addColorStop(0.5, '#e3d8c4');
  deckGrad.addColorStop(1, '#dad0bc');
  ctx.fillStyle = deckGrad;
  ctx.fill();
  ctx.strokeStyle = '#9c9280';
  ctx.lineWidth = Math.max(1.8, tilePx * 0.025);
  ctx.stroke();

  ctx.save();
  roundRectPath(ctx, px, py, pw, ph, tilePx * 0.08);
  ctx.clip();

  // Subtle cobblestone courses & Bavarian blue-white lozenge medallions
  const step = tilePx * 0.28;
  for (let gy = py + step * 0.5; gy < py + ph; gy += step) {
    for (let gx = px + step * 0.5; gx < px + pw; gx += step) {
      ctx.fillStyle = 'rgba(2, 132, 199, 0.17)';
      ctx.beginPath();
      ctx.moveTo(gx, gy - tilePx * 0.055);
      ctx.lineTo(gx + tilePx * 0.042, gy);
      ctx.lineTo(gx, gy + tilePx * 0.055);
      ctx.lineTo(gx - tilePx * 0.042, gy);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();

  // 2) Lowered Granite Curb Ramp along `west_spine` street edge
  const rampH = Math.min(0.72, (maxY - minY) * 0.44) * tilePx;
  const rampW = tilePx * 0.07;
  const rampX = (curbX - 0.055) * tilePx;
  const rampY = archY * tilePx - rampH * 0.5;
  roundRectPath(ctx, rampX, rampY, rampW, rampH, Math.max(2, tilePx * 0.015));
  ctx.fillStyle = '#dcd6c8';
  ctx.fill();
  ctx.strokeStyle = '#7c7567';
  ctx.lineWidth = Math.max(1.2, tilePx * 0.014);
  ctx.stroke();

  // 3) 6 Decorative Cast-Iron & Granite Bollards (`Poller`) + chains flanking central entrance
  const bollardX = (curbX - 0.15) * tilePx;
  const bollardYs = [
    archY - 0.74,
    archY - 0.53,
    archY - 0.32,
    archY + 0.32,
    archY + 0.53,
    archY + 0.74,
  ].map((v) => v * tilePx);

  ctx.strokeStyle = '#222c38';
  ctx.lineWidth = Math.max(1.4, tilePx * 0.016);
  for (const [iA, iB] of [
    [0, 1],
    [1, 2],
    [3, 4],
    [4, 5],
  ]) {
    ctx.beginPath();
    ctx.moveTo(bollardX, bollardYs[iA]);
    ctx.lineTo(bollardX, bollardYs[iB]);
    ctx.stroke();
  }
  for (const by of bollardYs) {
    ctx.fillStyle = '#ded8cc';
    ctx.beginPath();
    ctx.arc(bollardX, by, Math.max(2.6, tilePx * 0.032), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = Math.max(1, tilePx * 0.01);
    ctx.beginPath();
    ctx.arc(bollardX, by, Math.max(1.8, tilePx * 0.02), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 4) 4 Wooden Biergarten Table + Twin Bench Sets with Blue/White Striped Parasols & Flower Planters
  const westSpan = Math.max(0.55, archX - minX - 0.35);
  const rowX1 = minX + Math.min(0.38, westSpan * 0.36);
  const rowX2 = Math.min(archX - 0.22, rowX1 + 0.34);
  const tableCoords = [
    [rowX1, minY + 0.28],
    [rowX2, minY + 0.28],
    [rowX1, maxY - 0.28],
    [rowX2, maxY - 0.28],
  ];

  for (let i = 0; i < tableCoords.length; i++) {
    const tx = tableCoords[i][0] * tilePx;
    const ty = tableCoords[i][1] * tilePx;
    const tw = tilePx * 0.19;
    const td = tilePx * 0.07;

    ctx.save();
    ctx.translate(tx, ty);

    // Table + twin benches
    ctx.fillStyle = 'rgba(15, 23, 35, 0.22)';
    ctx.fillRect(-tw * 0.5 + 2, -td * 1.45 + 3, tw, td * 2.9);

    ctx.fillStyle = '#c8833e';
    ctx.strokeStyle = '#5c3818';
    ctx.lineWidth = Math.max(1, tilePx * 0.012);
    ctx.fillRect(-tw * 0.5, -td * 0.5, tw, td);
    ctx.strokeRect(-tw * 0.5, -td * 0.5, tw, td);
    for (const byOff of [-td * 1.15, td * 0.8]) {
      ctx.fillRect(-tw * 0.48, byOff, tw * 0.96, td * 0.36);
      ctx.strokeRect(-tw * 0.48, byOff, tw * 0.96, td * 0.36);
    }

    // 8-wedge Bavarian Blue-and-White Striped Parasol
    const pr = tilePx * 0.115;
    for (let wIdx = 0; wIdx < 8; wIdx++) {
      const a0 = (wIdx / 8) * Math.PI * 2 + i * 0.3;
      const a1 = ((wIdx + 1) / 8) * Math.PI * 2 + i * 0.3;
      ctx.fillStyle = wIdx % 2 === 0 ? '#0284c7' : '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, pr, a0, a1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = '#0c4a6e';
    ctx.lineWidth = Math.max(1.2, tilePx * 0.013);
    ctx.beginPath();
    ctx.arc(0, 0, pr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1.5, tilePx * 0.018), 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // Flower planter boxes framing north & south borders
  const planterCoords = [
    [rowX1, minY + 0.065],
    [rowX2 + 0.12, minY + 0.065],
    [rowX1, maxY - 0.065],
    [rowX2 + 0.12, maxY - 0.065],
  ];
  const flowerPalette = ['#ef4444', '#facc15', '#38bdf8', '#ffffff'];
  for (let p = 0; p < planterCoords.length; p++) {
    const bx = planterCoords[p][0] * tilePx;
    const by = planterCoords[p][1] * tilePx;
    const bw = tilePx * 0.15;
    const bh = tilePx * 0.046;
    roundRectPath(ctx, bx - bw * 0.5, by - bh * 0.5, bw, bh, 3);
    ctx.fillStyle = '#7c4d25';
    ctx.fill();
    ctx.fillStyle = '#389e48';
    ctx.fillRect(bx - bw * 0.42, by - bh * 0.3, bw * 0.84, bh * 0.6);
    for (let f = -1; f <= 1; f++) {
      ctx.fillStyle = flowerPalette[(p + f + 4) % flowerPalette.length];
      ctx.beginPath();
      ctx.arc(bx + f * bw * 0.26, by, Math.max(1.5, tilePx * 0.014), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 5) Iconic Bavarian Blue-and-White Entrance Archway (`Torbogen`, ~5.4 m span) + Festoon Bulbs
  const ax = archX * tilePx;
  const ay = archY * tilePx;
  const spanPx = 0.56 * tilePx;
  const barThick = Math.max(9, tilePx * 0.11);

  // Drop shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
  roundRectPath(ctx, ax - barThick * 0.5 + 4, ay - spanPx * 0.5 + 5, barThick, spanPx, barThick * 0.35);
  ctx.fill();

  // Royal-blue & gold arched header banner bar
  roundRectPath(ctx, ax - barThick * 0.5, ay - spanPx * 0.5, barThick, spanPx, barThick * 0.35);
  ctx.fillStyle = '#0369a1';
  ctx.fill();
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = Math.max(2, tilePx * 0.022);
  ctx.stroke();

  // Twin blue-white diamond column caps at north & south ends of the archway
  for (const dir of [-1, 1]) {
    const colY = ay + dir * (spanPx * 0.5 - barThick * 0.22);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = Math.max(2, tilePx * 0.022);
    ctx.beginPath();
    ctx.arc(ax, colY, barThick * 0.56, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(ax, colY, barThick * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  // Warm glowing festoon bulbs (`Lichterkette`) along archway crest
  for (let b = -3; b <= 3; b++) {
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(ax - barThick * 0.42, ay + b * (spanPx * 0.11), Math.max(1.4, tilePx * 0.013), 0, Math.PI * 2);
    ctx.fill();
  }

  // Vertical crisp gold/white banner title `WIESN` / `OKTOBERFEST`
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(-Math.PI * 0.5);
  ctx.fillStyle = '#fffbeb';
  ctx.font = `900 ${Math.max(7, Math.round(tilePx * 0.056))}px "Inter", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('OKTOBERFEST', 0, 0.5);
  ctx.restore();

  ctx.restore();
}

function paintBuildingAprons(ctx, bp, tilePx) {
  const aprons = Array.isArray(bp.buildingAprons) ? bp.buildingAprons : [];
  const plazaPolys = [
    ...extractPolyArray(bp.plazas),
    ...(bp.oktoberfestPlaza ? extractPolyArray(bp.oktoberfestPlaza.polygon ?? bp.oktoberfestPlaza) : []),
  ];
  const buildingById = new Map();
  for (const item of [
    ...(Array.isArray(bp.specialBuildings) ? bp.specialBuildings : []),
    ...(Array.isArray(bp.landmarks) ? bp.landmarks : []),
    ...(Array.isArray(bp.residentialHouses) ? bp.residentialHouses : []),
  ]) {
    const key = item?.id || item?.houseId;
    if (key) buildingById.set(key, item);
  }

  const rawSplines = Array.isArray(bp.roadSplines) ? bp.roadSplines : [];
  const roadCheckList = rawSplines.map((s) => {
    const style = String(s.style || 'city').toLowerCase();
    const isUnpaved = style === 'sand_road' || style === 'country' || style === 'forest' || style === 'dirt';
    const hw = Number(s.halfWidth) || 0.34;
    const sw =
      style === 'cobble_street'
        ? Math.max(0.08, s.sidewalkWidth !== undefined ? Number(s.sidewalkWidth) : 0.14)
        : s.sidewalkWidth !== undefined
          ? Number(s.sidewalkWidth)
          : isUnpaved
            ? 0
            : 0.14;
    return {
      pts: extractSplinePoints(s),
      closed: Boolean(s.closed),
      outerHw: hw + sw,
      paintedHw: isUnpaved ? hw : hw + Math.max(0.06, sw),
    };
  });
  const railPts = bp.railSpline ? extractSplinePoints(bp.railSpline) : [];

  const isInsideAnyPlaza2D = (wx, wy) => {
    for (let i = 0; i < plazaPolys.length; i++) {
      if (pointInPoly2D(wx, wy, plazaPolys[i])) return true;
    }
    return false;
  };

  const isClearOfRoads2D = (wx, wy, minClear = 0.12) => {
    for (let i = 0; i < roadCheckList.length; i++) {
      const r = roadCheckList[i];
      if (r.pts.length < 2) continue;
      if (projectPointToPolyline2D(wx, wy, r.pts, r.closed).dist <= r.outerHw + minClear) return false;
    }
    if (railPts.length >= 2 && projectPointToPolyline2D(wx, wy, railPts, false).dist < 0.38) {
      return false;
    }
    return true;
  };

  const blossomPalette = ['#ef4444', '#facc15', '#38bdf8', '#f472b6', '#ffffff'];
  let entranceCount = 0;

  for (let idx = 0; idx < aprons.length; idx++) {
    const a = aprons[idx];
    if (!a) continue;

    const rawD = Number(a.d ?? a.depth ?? a.span ?? 0);
    if (rawD > 2.85) continue;

    const fallbackYaw = Number(a.yaw ?? a.rotation ?? 0);
    const fUx = Math.sin(fallbackYaw);
    const fUy = Math.cos(fallbackYaw);
    const cx = Number(a.cx ?? a.x ?? a.wx);
    const cy = Number(a.cy ?? a.y ?? a.wy);
    const halfSpanGuess = (rawD > 0 ? rawD : 0.36) * 0.38;

    const doorX = Number.isFinite(Number(a.doorX))
      ? Number(a.doorX)
      : Number.isFinite(cx)
        ? cx - fUx * halfSpanGuess
        : NaN;
    const doorY = Number.isFinite(Number(a.doorY))
      ? Number(a.doorY)
      : Number.isFinite(cy)
        ? cy - fUy * halfSpanGuess
        : NaN;
    const roadX = Number.isFinite(Number(a.roadX ?? a.curbX))
      ? Number(a.roadX ?? a.curbX)
      : Number.isFinite(cx)
        ? cx + fUx * halfSpanGuess
        : NaN;
    const roadY = Number.isFinite(Number(a.roadY ?? a.curbY))
      ? Number(a.roadY ?? a.curbY)
      : Number.isFinite(cy)
        ? cy + fUy * halfSpanGuess
        : NaN;

    if (!Number.isFinite(doorX) || !Number.isFinite(doorY) || !Number.isFinite(roadX) || !Number.isFinite(roadY)) {
      continue;
    }

    const dx = roadX - doorX;
    const dy = roadY - doorY;
    const rawDoorSpan = Math.hypot(dx, dy);
    if (rawDoorSpan > 2.85) continue;
    if (isInsideAnyPlaza2D(doorX, doorY) && isInsideAnyPlaza2D(roadX, roadY)) continue;

    const ux = rawDoorSpan > 1e-4 ? dx / rawDoorSpan : fUx;
    const uy = rawDoorSpan > 1e-4 ? dy / rawDoorSpan : fUy;
    const hasExplicitCenter = Number.isFinite(cx) && Number.isFinite(cy);
    const backX = Number.isFinite(Number(a.backX ?? a.facadeX))
      ? Number(a.backX ?? a.facadeX)
      : hasExplicitCenter
        ? 2 * cx - roadX
        : doorX - ux * 0.16;
    const backY = Number.isFinite(Number(a.backY ?? a.facadeY))
      ? Number(a.backY ?? a.facadeY)
      : hasExplicitCenter
        ? 2 * cy - roadY
        : doorY - uy * 0.16;
    const span = Math.hypot(roadX - backX, roadY - backY);
    if (span > 2.85 || (isInsideAnyPlaza2D(backX, backY) && isInsideAnyPlaza2D(roadX, roadY))) continue;

    // Guarantee ZERO gap on building facade side by extending walkway start underneath the building footprint
    let extraBackTuck = 0.035;
    const ownerB = a.buildingId ? buildingById.get(a.buildingId) : null;
    if (ownerB && Number.isFinite(Number(ownerB.cx ?? ownerB.wx)) && Number.isFinite(Number(ownerB.cy ?? ownerB.wy))) {
      const bcx = Number(ownerB.cx ?? ownerB.wx);
      const bcy = Number(ownerB.cy ?? ownerB.wy);
      const projFromCenter = (backX - bcx) * ux + (backY - bcy) * uy;
      const safeInner = Math.min(projFromCenter, Math.min(ownerB.footprintW ?? 0.9, ownerB.footprintD ?? 0.9) * 0.24);
      extraBackTuck = Math.max(0.035, Math.min(0.65, projFromCenter - safeInner));
    }

    // Guarantee ZERO gap on road/sidewalk side by extending walkway end into painted 2D sidewalk/carriageway
    let extraFrontTuck = 0.04;
    let bestSwDeficit = Infinity;
    for (let rIdx = 0; rIdx < roadCheckList.length; rIdx++) {
      const r = roadCheckList[rIdx];
      if (r.pts.length < 2) continue;
      const pr = projectPointToPolyline2D(roadX, roadY, r.pts, r.closed);
      const deficit = pr.dist - r.paintedHw;
      if (deficit < bestSwDeficit) bestSwDeficit = deficit;
    }
    if (bestSwDeficit > -0.04 && bestSwDeficit < 0.55) {
      extraFrontTuck = Math.max(0.04, bestSwDeficit + 0.055);
    }

    // Angle in 2D canvas where local +X points from facade (backX, backY) -> road along (ux, uy)
    const ang = Math.atan2(uy, ux);
    const walkW = Math.max(0.24, Math.min(0.56, Number(a.w ?? a.width ?? 0.34)));
    const walkHalfW = walkW * 0.5;
    const walkPxW = walkW * tilePx;
    const spanPx = Math.max(tilePx * 0.14, span * tilePx);
    const kind = String(a.kind || '').toLowerCase();
    const isResidential = kind === 'residential' || String(a.id || '').includes('house_');
    const isGrand = kind === 'landmark' || kind === 'special';

    ctx.save();
    ctx.translate(backX * tilePx, backY * tilePx);
    ctx.rotate(ang);

    // 1) Stepped stone entrance walkway tucked seamlessly under building footprint (`x0`) and into sidewalk (`x1`)
    const x0 = -tilePx * extraBackTuck;
    const x1 = spanPx + tilePx * extraFrontTuck;
    const curbXLocal = x1 - tilePx * 0.03;
    const totalLenPx = Math.max(tilePx * 0.18, x1 - x0);
    const isHeidelbergCobble =
      String(a.surface || '').toLowerCase() === 'heidelberg_cobble' ||
      String(a.style || '').toLowerCase() === 'cobble_court';
    roundRectPath(ctx, x0, -walkPxW * 0.5, totalLenPx, walkPxW, Math.max(2.5, tilePx * 0.025));
    ctx.fillStyle = isHeidelbergCobble ? '#8c8275' : '#d9ceba';
    ctx.fill();
    ctx.strokeStyle = isHeidelbergCobble ? '#cfc7b8' : '#928673';
    ctx.lineWidth = Math.max(1.3, tilePx * (isHeidelbergCobble ? 0.02 : 0.016));
    ctx.stroke();

    if (isHeidelbergCobble) {
      // Exact same warm cobblestone mortar courses & stone setts as `schloss_auffahrt` / `polarlicht_weg`
      const rowStep = Math.max(5, tilePx * 0.12);
      const settW = Math.max(2.2, tilePx * 0.034);
      const settH = Math.max(2.0, tilePx * 0.024);
      let row = 0;
      for (let px = x0 + rowStep * 0.5; px < x1 - rowStep * 0.4; px += rowStep, row++) {
        ctx.strokeStyle = 'rgba(54, 46, 38, 0.26)';
        ctx.lineWidth = Math.max(1, tilePx * 0.011);
        ctx.beginPath();
        ctx.moveTo(px, -walkPxW * 0.44);
        ctx.lineTo(px, walkPxW * 0.44);
        ctx.stroke();
        const shift = (row % 2) * settW * 0.7;
        for (let py = -walkPxW * 0.40 + shift; py <= walkPxW * 0.40 - settW * 0.4; py += settW * 1.45) {
          ctx.fillStyle = (row + Math.round(py)) % 2 === 0 ? 'rgba(232, 221, 204, 0.34)' : 'rgba(92, 82, 70, 0.28)';
          ctx.fillRect(px - settH * 0.5, py, settH, settW * 0.82);
        }
      }
    } else {
      // Subtle alternating warm stone pavers along the walkway
      const paverStep = Math.max(6, tilePx * 0.11);
      let row = 0;
      for (let px = x0 + tilePx * 0.08; px < x1 - paverStep * 0.8; px += paverStep, row++) {
        const pH = walkPxW * 0.38;
        ctx.fillStyle = row % 2 === 0 ? '#e6ddcc' : '#cbbca5';
        ctx.fillRect(px + 1, -walkPxW * 0.41, paverStep * 0.78, pH);
        ctx.fillStyle = row % 2 === 0 ? '#cbbca5' : '#e6ddcc';
        ctx.fillRect(px + 1, walkPxW * 0.03, paverStep * 0.78, pH);
      }
    }

    // 2) Lowered granite curb cut (`Bordsteinabsenkung`) + flanking end-stones at outer sidewalk edge
    const curbBarThick = Math.max(2.5, tilePx * 0.034);
    roundRectPath(ctx, curbXLocal - curbBarThick * 0.5, -walkPxW * 0.46, curbBarThick, walkPxW * 0.92, 2);
    ctx.fillStyle = isHeidelbergCobble ? '#cfc7b8' : '#e5dfd3';
    ctx.fill();
    ctx.strokeStyle = isHeidelbergCobble ? '#6e675d' : '#756c5e';
    ctx.lineWidth = Math.max(1, tilePx * 0.012);
    ctx.stroke();
    for (const side of [-1, 1]) {
      const ey = side * (walkPxW * 0.5 + tilePx * 0.018);
      ctx.fillStyle = isHeidelbergCobble ? '#bfb7a8' : '#dcd2c0';
      ctx.fillRect(curbXLocal - curbBarThick * 0.55, ey - tilePx * 0.018, curbBarThick * 1.1, tilePx * 0.036);
    }

    // 3) Sculpted 2-step granite/sandstone stoop + woven welcome mat snug at doorway facade
    const stoopW1 = Math.min(tilePx * 0.44, walkPxW * 0.96);
    const stoopD1 = Math.max(6, tilePx * 0.13);
    const stoopX0 = tilePx * 0.01;
    roundRectPath(ctx, stoopX0, -stoopW1 * 0.5, stoopD1, stoopW1, 2.5);
    ctx.fillStyle = isHeidelbergCobble ? '#b4a998' : '#cfc4b1';
    ctx.fill();
    ctx.strokeStyle = '#6e6456';
    ctx.lineWidth = Math.max(1.1, tilePx * 0.013);
    ctx.stroke();

    const stoopW2 = stoopW1 * 0.84;
    const stoopD2 = stoopD1 * 0.72;
    roundRectPath(ctx, stoopX0, -stoopW2 * 0.5, stoopD2, stoopW2, 2);
    ctx.fillStyle = isHeidelbergCobble ? '#cfc7b8' : '#ebe3d3';
    ctx.fill();
    ctx.stroke();

    const mw = Math.min(tilePx * 0.19, stoopW2 * 0.64);
    const md = Math.max(4, tilePx * 0.085);
    roundRectPath(ctx, stoopX0 + tilePx * 0.01, -mw * 0.5, md, mw, 2);
    ctx.fillStyle = '#6c5742';
    ctx.fill();
    ctx.fillStyle = '#9c8467';
    ctx.fillRect(stoopX0 + tilePx * 0.01 + md * 0.22, -mw * 0.34, md * 0.56, mw * 0.68);

    ctx.restore();

    // 4) Flanking stone gate pillars or terracotta flower planters + residential low green boxwood front-yard hedges!
    if (span >= 0.26) {
      const flankOff = walkHalfW + 0.055;
      let gcx = backX + ux * Math.max(0.10, Math.min(span - 0.12, span * 0.52));
      let gcy = backY + uy * Math.max(0.10, Math.min(span - 0.12, span * 0.52));
      for (const frac of [0.54, 0.40, 0.26, 0.14]) {
        const candX = backX + ux * (span * frac);
        const candY = backY + uy * (span * frac);
        if (
          isClearOfRoads2D(candX + uy * flankOff, candY - ux * flankOff, 0.12) &&
          isClearOfRoads2D(candX - uy * flankOff, candY + ux * flankOff, 0.12)
        ) {
          gcx = candX;
          gcy = candY;
          break;
        }
      }
      const usePillar = typeof a.hasGatePillars === 'boolean' ? a.hasGatePillars : isGrand || idx % 2 === 0;
      const showFrontHedge = isResidential || Boolean(a.hasFrontHedge);

      for (const side of [-1, 1]) {
        const fx = gcx + uy * side * flankOff;
        const fy = gcy - ux * side * flankOff;
        if (isClearOfRoads2D(fx, fy, 0.12)) {
          ctx.save();
          ctx.translate(fx * tilePx, fy * tilePx);
          if (usePillar) {
            const ps = Math.max(3.5, tilePx * 0.042);
            ctx.fillStyle = 'rgba(15, 23, 35, 0.24)';
            ctx.fillRect(-ps * 0.5 + 1.5, -ps * 0.5 + 2, ps, ps);
            ctx.fillStyle = '#dfd8ca';
            ctx.strokeStyle = '#6b6254';
            ctx.lineWidth = Math.max(1, tilePx * 0.011);
            ctx.fillRect(-ps * 0.5, -ps * 0.5, ps, ps);
            ctx.strokeRect(-ps * 0.5, -ps * 0.5, ps, ps);
            ctx.fillStyle = '#f3ead8';
            ctx.beginPath();
            ctx.arc(0, 0, ps * 0.32, 0, Math.PI * 2);
            ctx.fill();
          } else {
            const pr = Math.max(2.6, tilePx * 0.028);
            ctx.fillStyle = '#c2633e';
            ctx.strokeStyle = '#69321d';
            ctx.lineWidth = Math.max(1, tilePx * 0.01);
            ctx.beginPath();
            ctx.arc(0, 0, pr, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#3ca14b';
            ctx.beginPath();
            ctx.arc(0, 0, pr * 0.72, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = blossomPalette[(idx + (side > 0 ? 1 : 0)) % blossomPalette.length];
            ctx.beginPath();
            ctx.arc(-pr * 0.18, -pr * 0.18, Math.max(1.2, pr * 0.34), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        if (showFrontHedge) {
          const hOff0 = flankOff + 0.048;
          const hOff1 = flankOff + 0.235;
          const hx0 = gcx + uy * side * hOff0;
          const hy0 = gcy - ux * side * hOff0;
          const hx1 = gcx + uy * side * hOff1;
          const hy1 = gcy - ux * side * hOff1;
          const hmx = (hx0 + hx1) * 0.5;
          const hmy = (hy0 + hy1) * 0.5;

          if (isClearOfRoads2D(hx0, hy0, 0.12) && isClearOfRoads2D(hmx, hmy, 0.12) && isClearOfRoads2D(hx1, hy1, 0.12)) {
            ctx.save();
            ctx.lineCap = 'round';
            ctx.strokeStyle = '#27632d';
            ctx.lineWidth = Math.max(3.2, tilePx * 0.046);
            ctx.beginPath();
            ctx.moveTo(hx0 * tilePx, hy0 * tilePx);
            ctx.lineTo(hx1 * tilePx, hy1 * tilePx);
            ctx.stroke();

            ctx.strokeStyle = '#4fb34b';
            ctx.lineWidth = Math.max(2.0, tilePx * 0.028);
            ctx.beginPath();
            ctx.moveTo(hx0 * tilePx, hy0 * tilePx);
            ctx.lineTo(hx1 * tilePx, hy1 * tilePx);
            ctx.stroke();
            ctx.restore();
          }
        }
      }
    }

    entranceCount++;
  }

  _lastVector2DStats.modeledEntranceCount = entranceCount;
}

/**
 * Phase 4 (2D Parity): Renders `blueprint.propertyFences` (hedges, picket/wood fences, wrought-iron & low stone garden walls).
 */
function paintPropertyFences2D(ctx, bp, tilePx) {
  const rawList = Array.isArray(bp.propertyFences)
    ? bp.propertyFences
    : Array.isArray(bp.fences)
      ? bp.fences
      : [];
  if (rawList.length === 0) {
    _lastVector2DStats.propertyFenceCount = 0;
    return;
  }

  const extractFencePolylines = (f) => {
    const out = [];
    if (!f) return out;
    if (Array.isArray(f.segments) && f.segments.length > 0) {
      for (const seg of f.segments) {
        if (!seg) continue;
        if (Array.isArray(seg)) {
          const pts = normalizePoints(seg);
          if (pts.length >= 2) out.push({ pts, closed: false });
        } else if (Array.isArray(seg.points)) {
          const pts = normalizePoints(seg.points);
          if (pts.length >= 2) out.push({ pts, closed: Boolean(seg.closed) });
        } else {
          const pA = ptXY(seg.start ?? seg.from) || (Number.isFinite(Number(seg.x1 ?? seg.ax)) ? { x: Number(seg.x1 ?? seg.ax), y: Number(seg.y1 ?? seg.ay) } : null);
          const pB = ptXY(seg.end ?? seg.to) || (Number.isFinite(Number(seg.x2 ?? seg.bx)) ? { x: Number(seg.x2 ?? seg.bx), y: Number(seg.y2 ?? seg.by) } : null);
          if (pA && pB) out.push({ pts: [pA, pB], closed: false });
        }
      }
      if (out.length > 0) return out;
    }

    const spPts = extractSplinePoints(f);
    if (spPts.length >= 2) {
      out.push({ pts: spPts, closed: Boolean(f.closed) });
      return out;
    }

    const pStart = ptXY(f.start ?? f.from) || (Number.isFinite(Number(f.x1 ?? f.ax)) ? { x: Number(f.x1 ?? f.ax), y: Number(f.y1 ?? f.ay) } : null);
    const pEnd = ptXY(f.end ?? f.to) || (Number.isFinite(Number(f.x2 ?? f.bx)) ? { x: Number(f.x2 ?? f.bx), y: Number(f.y2 ?? f.by) } : null);
    if (pStart && pEnd) {
      out.push({ pts: [pStart, pEnd], closed: false });
      return out;
    }

    const cx = Number(f.cx ?? f.x ?? f.wx);
    const cy = Number(f.cy ?? f.y ?? f.wy);
    const w = Number(f.w ?? f.width ?? 0);
    const d = Number(f.d ?? f.depth ?? 0);
    if (Number.isFinite(cx) && Number.isFinite(cy) && w > 0.1 && d > 0.1) {
      const yaw = Number(f.yaw ?? f.rotation ?? 0);
      const ca = Math.cos(yaw);
      const sa = Math.sin(yaw);
      const toW = (lx, ly) => ({
        x: cx + lx * ca + ly * sa,
        y: cy - lx * sa + ly * ca,
      });
      const hw = w * 0.5;
      const hd = d * 0.5;
      const bl = toW(-hw, -hd);
      const br = toW(hw, -hd);
      const fr = toW(hw, hd);
      const fl = toW(-hw, hd);
      if (f.openFront !== false) {
        const gw = Math.min(w * 0.6, Math.max(0.26, Number(f.gateWidth ?? 0.34)));
        const gl = toW(-gw * 0.5, hd);
        const gr = toW(gw * 0.5, hd);
        out.push({ pts: [gl, fl, bl, br, fr, gr], closed: false });
      } else {
        out.push({ pts: [bl, br, fr, fl], closed: true });
      }
    }
    return out;
  };

  let drawnCount = 0;
  for (const f of rawList) {
    if (!f) continue;
    const style = String(f.style || f.kind || f.type || 'wood').toLowerCase();
    const isHedge = style.includes('hedge') || style.includes('boxwood') || style.includes('privet');
    const isIron = style.includes('iron') || style.includes('metal') || style.includes('wrought') || style.includes('villa');
    const isStone = style.includes('stone') || style.includes('wall') || style.includes('granite') || style.includes('sandstone');

    const polylines = extractFencePolylines(f);
    if (polylines.length === 0) continue;

    for (const pl of polylines) {
      const { pts, closed } = pl;
      if (pts.length < 2) continue;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (isHedge) {
        ctx.beginPath();
        traceSmoothPath(ctx, pts, tilePx, closed);
        ctx.strokeStyle = '#245929';
        ctx.lineWidth = Math.max(4, tilePx * 0.072);
        ctx.stroke();

        ctx.strokeStyle = '#47a143';
        ctx.lineWidth = Math.max(2.6, tilePx * 0.048);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(134, 224, 108, 0.55)';
        ctx.lineWidth = Math.max(1.4, tilePx * 0.02);
        ctx.setLineDash([tilePx * 0.08, tilePx * 0.06]);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (isStone) {
        ctx.beginPath();
        traceSmoothPath(ctx, pts, tilePx, closed);
        ctx.strokeStyle = '#63594d';
        ctx.lineWidth = Math.max(3.5, tilePx * 0.056);
        ctx.stroke();

        ctx.strokeStyle = '#d6cbb9';
        ctx.lineWidth = Math.max(2.2, tilePx * 0.034);
        ctx.stroke();
      } else if (isIron) {
        ctx.beginPath();
        traceSmoothPath(ctx, pts, tilePx, closed);
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = Math.max(2.2, tilePx * 0.028);
        ctx.stroke();

        const arc = buildArcLengthTable(pts, closed);
        for (let d = 0; d <= arc.total + 1e-4; d += Math.max(0.24, arc.total / Math.max(2, Math.round(arc.total / 0.34)))) {
          const sm = sampleAtDist(pts, arc, Math.min(arc.total, d), closed);
          ctx.fillStyle = '#dfd8ca';
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = Math.max(1, tilePx * 0.01);
          ctx.beginPath();
          ctx.arc(sm.x * tilePx, sm.y * tilePx, Math.max(1.8, tilePx * 0.022), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      } else {
        // Warm wooden picket / garden rail fence
        ctx.beginPath();
        traceSmoothPath(ctx, pts, tilePx, closed);
        ctx.strokeStyle = '#4e3219';
        ctx.lineWidth = Math.max(2.8, tilePx * 0.038);
        ctx.stroke();

        ctx.strokeStyle = style.includes('white') || style.includes('picket') ? '#ece5d8' : '#b87f49';
        ctx.lineWidth = Math.max(1.6, tilePx * 0.022);
        ctx.stroke();

        const arc = buildArcLengthTable(pts, closed);
        for (let d = 0; d <= arc.total + 1e-4; d += 0.28) {
          const sm = sampleAtDist(pts, arc, Math.min(arc.total, d), closed);
          ctx.fillStyle = '#8f5d30';
          ctx.strokeStyle = '#3f2712';
          ctx.lineWidth = Math.max(1, tilePx * 0.01);
          ctx.beginPath();
          ctx.arc(sm.x * tilePx, sm.y * tilePx, Math.max(1.6, tilePx * 0.02), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }

      ctx.restore();
    }
    drawnCount++;
  }

  _lastVector2DStats.propertyFenceCount = drawnCount;
}

function normalizeBridgeSpans(raw) {
  if (!raw) return [];
  const items = Array.isArray(raw) ? raw : [raw];
  const spans = [];
  for (const it of items) {
    if (!it) continue;
    if (Array.isArray(it) && it.length >= 2) {
      const a = ptXY(it[0]);
      const b = ptXY(it[1]);
      if (a && b) spans.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, width: 0.52 });
      continue;
    }
    const pts = extractSplinePoints(it);
    if (pts.length >= 2) {
      spans.push({
        x1: pts[0].x,
        y1: pts[0].y,
        x2: pts[pts.length - 1].x,
        y2: pts[pts.length - 1].y,
        width: Number(it.width ?? (it.halfWidth ? it.halfWidth * 2 : 0.52)),
      });
      continue;
    }
    const pStart = ptXY(it.start ?? it.from);
    const pEnd = ptXY(it.end ?? it.to);
    const x1 = Number(it.x1 ?? it.startX ?? pStart?.x);
    const y1 = Number(it.y1 ?? it.startY ?? pStart?.y);
    const x2 = Number(it.x2 ?? it.endX ?? pEnd?.x);
    const y2 = Number(it.y2 ?? it.endY ?? pEnd?.y);
    if (Number.isFinite(x1) && Number.isFinite(y1) && Number.isFinite(x2) && Number.isFinite(y2)) {
      spans.push({ x1, y1, x2, y2, width: Number(it.width ?? 0.52) });
    }
  }
  return spans;
}

function paintRailBridgeDeck(ctx, bp, tilePx) {
  const spans = normalizeBridgeSpans(bp.railBridgeSpan);
  for (const sp of spans) {
    const dx = (sp.x2 - sp.x1) * tilePx;
    const dy = (sp.y2 - sp.y1) * tilePx;
    const len = Math.hypot(dx, dy);
    if (len < 4) continue;
    const cx = ((sp.x1 + sp.x2) * 0.5) * tilePx;
    const cy = ((sp.y1 + sp.y2) * 0.5) * tilePx;
    const ang = Math.atan2(dy, dx);
    const w = Math.max(tilePx * 0.44, sp.width * tilePx);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);

    // Water shadow
    ctx.fillStyle = 'rgba(10, 26, 44, 0.34)';
    ctx.fillRect(-len * 0.5 + 6, -w * 0.5 + 9, len, w);

    // Slate-blue steel girder deck
    ctx.fillStyle = '#3e566e';
    ctx.strokeStyle = '#1e2f40';
    ctx.lineWidth = Math.max(2.5, tilePx * 0.03);
    ctx.fillRect(-len * 0.5, -w * 0.5, len, w);
    ctx.strokeRect(-len * 0.5, -w * 0.5, len, w);

    // Cross steel girders
    ctx.strokeStyle = '#53708d';
    ctx.lineWidth = Math.max(1.5, tilePx * 0.02);
    const step = tilePx * 0.38;
    for (let x = -len * 0.5 + step * 0.5; x < len * 0.5; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, -w * 0.48);
      ctx.lineTo(x, w * 0.48);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function paintRailBridgeTrusses(ctx, bp, tilePx) {
  const spans = normalizeBridgeSpans(bp.railBridgeSpan);
  for (const sp of spans) {
    const dx = (sp.x2 - sp.x1) * tilePx;
    const dy = (sp.y2 - sp.y1) * tilePx;
    const len = Math.hypot(dx, dy);
    if (len < 4) continue;
    const cx = ((sp.x1 + sp.x2) * 0.5) * tilePx;
    const cy = ((sp.y1 + sp.y2) * 0.5) * tilePx;
    const ang = Math.atan2(dy, dx);
    const hw = Math.max(tilePx * 0.22, sp.width * tilePx * 0.5);
    const bayStep = tilePx * 0.52;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);

    for (const side of [-1, 1]) {
      const yEdge = side * hw;
      // Diagonal truss webbing hints
      ctx.strokeStyle = '#6283a3';
      ctx.lineWidth = Math.max(1.6, tilePx * 0.02);
      ctx.beginPath();
      for (let x = -len * 0.5; x < len * 0.5; x += bayStep) {
        const xNext = Math.min(len * 0.5, x + bayStep);
        ctx.moveTo(x, yEdge);
        ctx.lineTo((x + xNext) * 0.5, yEdge - side * tilePx * 0.055);
        ctx.lineTo(xNext, yEdge);
      }
      ctx.stroke();

      // Main slate-blue steel top chord
      ctx.strokeStyle = '#25394d';
      ctx.lineWidth = Math.max(4, tilePx * 0.068);
      ctx.beginPath();
      ctx.moveTo(-len * 0.5, yEdge);
      ctx.lineTo(len * 0.5, yEdge);
      ctx.stroke();
      ctx.strokeStyle = '#537291';
      ctx.lineWidth = Math.max(2.2, tilePx * 0.036);
      ctx.stroke();

      // Subtle red-orange truss nodes along the girders
      for (let x = -len * 0.5; x <= len * 0.5 + 1; x += bayStep) {
        ctx.fillStyle = '#e05a2b';
        ctx.strokeStyle = '#7c2d12';
        ctx.lineWidth = Math.max(1.2, tilePx * 0.015);
        ctx.beginPath();
        ctx.arc(x, yEdge, Math.max(2.8, tilePx * 0.038), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

function paintRailSpline(ctx, bp, tilePx) {
  if (!bp.railSpline) return;
  const pts = extractSplinePoints(bp.railSpline);
  if (pts.length < 2) return;
  const closed = Boolean(bp.railSpline.closed);

  // Ballast gravel bed
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  traceSmoothPath(ctx, pts, tilePx, closed);
  ctx.strokeStyle = '#6c685e';
  ctx.lineWidth = tilePx * 0.34;
  ctx.stroke();
  ctx.strokeStyle = '#9c9689';
  ctx.lineWidth = tilePx * 0.28;
  ctx.stroke();
  ctx.restore();

  // Slate-blue steel truss railway bridge deck beneath sleepers & rails
  paintRailBridgeDeck(ctx, bp, tilePx);

  // Wooden sleepers
  const arc = buildArcLengthTable(pts, closed);
  ctx.save();
  ctx.strokeStyle = '#5a402c';
  ctx.lineWidth = Math.max(3, tilePx * 0.042);
  ctx.lineCap = 'round';
  const step = 0.14;
  const halfTie = tilePx * 0.115;
  for (let d = 0; d <= arc.total; d += step) {
    const sp = sampleAtDist(pts, arc, d, closed);
    const nx = -Math.sin(sp.heading);
    const ny = Math.cos(sp.heading);
    ctx.beginPath();
    ctx.moveTo(sp.x * tilePx - nx * halfTie, sp.y * tilePx - ny * halfTie);
    ctx.lineTo(sp.x * tilePx + nx * halfTie, sp.y * tilePx + ny * halfTie);
    ctx.stroke();
  }
  ctx.restore();

  // Twin steel rails
  const gauge = tilePx * 0.068;
  for (const side of [-1, 1]) {
    const rPts = pts.map((p, i) => {
      const pPrev = pts[Math.max(0, i - 1)];
      const pNext = pts[Math.min(pts.length - 1, i + 1)];
      const dx = pNext.x - pPrev.x;
      const dy = pNext.y - pPrev.y;
      const len = Math.hypot(dx, dy) || 1;
      return {
        x: p.x + ((-dy / len) * gauge * side) / tilePx,
        y: p.y + ((dx / len) * gauge * side) / tilePx,
      };
    });
    ctx.save();
    ctx.beginPath();
    traceSmoothPath(ctx, rPts, tilePx, closed);
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = Math.max(3, tilePx * 0.032);
    ctx.stroke();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = Math.max(1.5, tilePx * 0.017);
    ctx.stroke();
    ctx.restore();
  }

  // Side steel truss chords & subtle red-orange truss nodes on top
  paintRailBridgeTrusses(ctx, bp, tilePx);
}

function paintRailCrossings(ctx, bp, tilePx) {
  const crossings = Array.isArray(bp.railCrossings) ? bp.railCrossings : [];
  if (crossings.length === 0) return;

  const roadById = new Map();
  for (const r of Array.isArray(bp.roadSplines) ? bp.roadSplines : []) {
    if (r && r.id) roadById.set(r.id, r);
  }

  for (const c of crossings) {
    if (!c) continue;
    const cx = Number(c.wx ?? c.cx ?? c.x ?? 0) * tilePx;
    const cy = Number(c.wy ?? c.cy ?? c.y ?? 0) * tilePx;
    const roadSp = c.roadId ? roadById.get(c.roadId) : null;
    const roadHalfWidth = Number(c.roadHalfWidth ?? roadSp?.halfWidth ?? (c.width ? Number(c.width) * 0.5 : 0.36));
    const roadSidewalkWidth = Number(c.roadSidewalkWidth ?? roadSp?.sidewalkWidth ?? 0.19);
    const roadAngle = Number(c.roadAngle ?? c.yaw ?? c.angle ?? 0);
    const railAngle = Number(c.railAngle ?? roadAngle + Math.PI * 0.5);

    const rawSin = Math.sin(railAngle - roadAngle);
    const sinSkew = Math.max(0.55, Math.abs(rawSin));
    const halfRailSpan = (roadHalfWidth * tilePx) / sinSkew;
    const outerRailSpan = ((roadHalfWidth + roadSidewalkWidth) * tilePx) / sinSkew;
    const panelRoadHalf = (0.124 * tilePx) / sinSkew;
    const rampRoadOuter = (0.255 * tilePx) / sinSkew;

    const uRail = { x: Math.cos(railAngle), y: Math.sin(railAngle) };
    const uRoad = { x: Math.cos(roadAngle), y: Math.sin(roadAngle) };
    const pt = (s, t) => ({
      x: cx + uRail.x * s + uRoad.x * t,
      y: cy + uRail.y * s + uRoad.y * t,
    });
    const fillSkewQuad = (s0, s1, t0, t1, fillCol, strokeCol = null, lw = 1.5) => {
      const p0 = pt(s0, t0);
      const p1 = pt(s1, t0);
      const p2 = pt(s1, t1);
      const p3 = pt(s0, t1);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p3.x, p3.y);
      ctx.closePath();
      if (fillCol) {
        ctx.fillStyle = fillCol;
        ctx.fill();
      }
      if (strokeCol) {
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = lw;
        ctx.stroke();
      }
    };

    ctx.save();

    // 1) Tapered dark-asphalt approach ramps aligned 1:1 with road asphalt edges
    fillSkewQuad(-halfRailSpan, halfRailSpan, -rampRoadOuter, -panelRoadHalf, '#4b5668');
    fillSkewQuad(-halfRailSpan, halfRailSpan, panelRoadHalf, rampRoadOuter, '#4b5668');

    // Sidewalk pedestrian crossing plates when sidewalk exists
    if (roadSidewalkWidth > 0.02) {
      fillSkewQuad(-outerRailSpan, -halfRailSpan, -panelRoadHalf, panelRoadHalf, '#dad3c5', '#8c8577', 1.2);
      fillSkewQuad(halfRailSpan, outerRailSpan, -panelRoadHalf, panelRoadHalf, '#dad3c5', '#8c8577', 1.2);
    }

    // 2) Flush skewed elastomeric Strail crossing deck matching road width 1:1 (zero overhang into grass!)
    fillSkewQuad(
      -halfRailSpan,
      halfRailSpan,
      -panelRoadHalf,
      panelRoadHalf,
      '#464f5d',
      '#cbd5e1',
      Math.max(1.8, tilePx * 0.02)
    );

    // Twin gleaming steel rail grooves across the skewed crossing pad
    for (const rOff of [-0.075 * tilePx, 0.075 * tilePx]) {
      const tRail = rOff / sinSkew;
      const a = pt(-outerRailSpan, tRail);
      const b = pt(outerRailSpan, tRail);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = Math.max(2.6, tilePx * 0.03);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = Math.max(1.3, tilePx * 0.015);
      ctx.stroke();
    }

    // 3) Red-white barrier posts & miniature St. Andrew's crosses cleanly OUTSIDE the widened sidewalk!
    const lateralOff = (roadHalfWidth + roadSidewalkWidth + 0.045) * tilePx;
    const cotSkew = Math.cos(railAngle - roadAngle) / (Math.abs(rawSin) >= 0.55 ? rawSin : rawSin >= 0 ? 0.55 : -0.55);
    const nRoad = { x: -Math.sin(roadAngle), y: Math.cos(roadAngle) };

    for (const side of [-1, 1]) {
      const lz = -side * lateralOff;
      const railShift = side * (lz * cotSkew);
      const alongOff = Math.max(rampRoadOuter + tilePx * 0.055, Math.max(0, -railShift) + tilePx * 0.235);
      const bx = cx + uRoad.x * (side * alongOff) + nRoad.x * lz;
      const by = cy + uRoad.y * (side * alongOff) + nRoad.y * lz;

      // Short angled red-white barrier arm hint reaching partly toward oncoming lane
      const armReach = Math.min(roadHalfWidth * 0.72 * tilePx, tilePx * 0.26);
      const tipX = bx - nRoad.x * Math.sign(lz) * armReach;
      const tipY = by - nRoad.y * Math.sign(lz) * armReach;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(3, tilePx * 0.034);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
      ctx.strokeStyle = '#ef4444';
      ctx.setLineDash([Math.max(3, tilePx * 0.04), Math.max(3, tilePx * 0.04)]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Barrier housing post & crisp Andreaskreuz X emblem outside sidewalk
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = Math.max(1.4, tilePx * 0.016);
      ctx.beginPath();
      ctx.arc(bx, by, Math.max(3.2, tilePx * 0.038), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const xr = Math.max(3.5, tilePx * 0.045);
      const sx = bx + nRoad.x * Math.sign(lz) * (tilePx * 0.055);
      const sy = by + nRoad.y * Math.sign(lz) * (tilePx * 0.055);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(3.6, tilePx * 0.045);
      ctx.beginPath();
      ctx.moveTo(sx - xr, sy - xr);
      ctx.lineTo(sx + xr, sy + xr);
      ctx.moveTo(sx - xr, sy + xr);
      ctx.lineTo(sx + xr, sy - xr);
      ctx.stroke();
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = Math.max(2, tilePx * 0.026);
      ctx.stroke();
    }

    ctx.restore();
  }
}

function paintSBahnStation(ctx, bp, tilePx) {
  const st = bp.sbahnStation;
  if (!st) return;

  let x1 = Number(st.x1 ?? st.minX ?? st.startX);
  let x2 = Number(st.x2 ?? st.maxX ?? st.endX);
  let cy = Number(st.wy ?? st.cy ?? st.y);
  const depth = Number(st.depth ?? st.height ?? st.d ?? 0.56);

  if (!Number.isFinite(x1) || !Number.isFinite(x2)) {
    const cx = Number(st.wx ?? st.cx ?? st.x ?? 10.85);
    const width = Number(st.width ?? st.length ?? st.w ?? 2.8);
    x1 = cx - width * 0.5;
    x2 = cx + width * 0.5;
  }
  if (!Number.isFinite(cy)) cy = Number(st.topY ?? st.northY ?? 11.45) + depth * 0.5;

  const px = Math.min(x1, x2) * tilePx;
  const pw = Math.max(tilePx * 1.2, Math.abs(x2 - x1) * tilePx);
  const pd = Math.max(tilePx * 0.34, depth * tilePx);
  const py = cy * tilePx - pd * 0.5;

  ctx.save();
  // Drop shadow
  ctx.fillStyle = 'rgba(15, 23, 35, 0.28)';
  roundRectPath(ctx, px + 5, py + 7, pw, pd, tilePx * 0.05);
  ctx.fill();

  // Raised light-grey concrete platform
  roundRectPath(ctx, px, py, pw, pd, tilePx * 0.05);
  ctx.fillStyle = '#d8dee6';
  ctx.fill();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = Math.max(2, tilePx * 0.024);
  ctx.stroke();

  // Yellow tactile safety stripe along track-facing north edge
  ctx.fillStyle = '#facc15';
  ctx.fillRect(px + tilePx * 0.06, py + tilePx * 0.03, pw - tilePx * 0.12, Math.max(3, tilePx * 0.035));

  // Sky-blue modern canopy roof
  const roofW = pw * 0.72;
  const roofD = pd * 0.62;
  const roofX = px + (pw - roofW) * 0.5;
  const roofY = py + (pd - roofD) * 0.56;
  const rg = ctx.createLinearGradient(roofX, roofY, roofX, roofY + roofD);
  rg.addColorStop(0, '#7dd3fc');
  rg.addColorStop(0.55, '#38bdf8');
  rg.addColorStop(1, '#0284c7');
  roundRectPath(ctx, roofX, roofY, roofW, roofD, tilePx * 0.05);
  ctx.fillStyle = rg;
  ctx.fill();
  ctx.strokeStyle = '#0c4a6e';
  ctx.lineWidth = Math.max(2, tilePx * 0.024);
  ctx.stroke();

  // White structural canopy ribs
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = Math.max(1.4, tilePx * 0.018);
  const ribs = 5;
  for (let i = 1; i < ribs; i++) {
    const rx = roofX + (roofW * i) / ribs;
    ctx.beginPath();
    ctx.moveTo(rx, roofY + 2);
    ctx.lineTo(rx, roofY + roofD - 2);
    ctx.stroke();
  }

  // Classic green German S-Bahn [S] badge centered on canopy
  const badgeR = Math.max(tilePx * 0.13, roofD * 0.42);
  const bx = roofX + roofW * 0.5;
  const by = roofY + roofD * 0.5;
  ctx.fillStyle = '#16a34a';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(2.2, tilePx * 0.026);
  ctx.beginPath();
  ctx.arc(bx, by, badgeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.round(badgeR * 1.32)}px "Inter", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('S', bx, by + 1);

  if (st.label || st.name) {
    ctx.translate(px + pw * 0.5, 0);
    drawLabelPill(ctx, st.label || st.name, py + pd + 6, tilePx, '#86efac');
  }
  ctx.restore();
}

function paintPiers(ctx, bp, tilePx) {
  const piers = Array.isArray(bp.piers) ? bp.piers : [];
  for (const pier of piers) {
    const px = Number(pier.wx ?? pier.x ?? 0) * tilePx;
    const py = Number(pier.wy ?? pier.y ?? 0) * tilePx;
    const len = Number(pier.length ?? 1.8) * tilePx;
    const wid = Number(pier.width ?? 0.45) * tilePx;
    const yaw = Number(pier.yaw ?? 0);

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(yaw);

    // Water shadow
    ctx.fillStyle = 'rgba(6, 48, 78, 0.35)';
    roundRectPath(ctx, -wid * 0.5 + 8, -len * 0.5 + 10, wid, len, 6);
    ctx.fill();

    // Timber base
    roundRectPath(ctx, -wid * 0.5, -len * 0.5, wid, len, 5);
    ctx.fillStyle = '#a87444';
    ctx.fill();
    ctx.strokeStyle = '#4a2e16';
    ctx.lineWidth = Math.max(2, tilePx * 0.025);
    ctx.stroke();

    // Planks
    ctx.strokeStyle = '#6c4523';
    ctx.lineWidth = Math.max(1.5, tilePx * 0.015);
    const plankStep = tilePx * 0.1;
    for (let y = -len * 0.5 + plankStep; y < len * 0.5; y += plankStep) {
      ctx.beginPath();
      ctx.moveTo(-wid * 0.48, y);
      ctx.lineTo(wid * 0.48, y);
      ctx.stroke();
    }

    // Subtle mooring bollard pins (no oversized circles on Westpark-Weiher or Olympiasee piers)
    for (const bx of [-wid * 0.42, wid * 0.42]) {
      for (const by of [-len * 0.44, 0, len * 0.44]) {
        ctx.fillStyle = '#5c381a';
        ctx.strokeStyle = '#2d1a0a';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(bx, by, tilePx * 0.016, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

function paintSubwayPortals(ctx, bp, tilePx) {
  const portals = Array.isArray(bp.subwayPortals) ? bp.subwayPortals : [];
  for (const p of portals) {
    const x = Number(p.wx ?? p.x ?? 0) * tilePx;
    const y = Number(p.wy ?? p.y ?? 0) * tilePx;
    const s = tilePx * 0.24;

    ctx.save();
    ctx.translate(x, y);
    // Drop shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    roundRectPath(ctx, -s + 3, -s + 4, s * 2, s * 2, s * 0.28);
    ctx.fill();

    // Munich U-Bahn blue badge
    roundRectPath(ctx, -s, -s, s * 2, s * 2, s * 0.28);
    ctx.fillStyle = '#0065b0';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2.5, tilePx * 0.025);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.round(s * 1.38)}px "Inter", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('U', 0, 1);

    const portalLabel = p.label || p.shortLabel || p.name;
    if (portalLabel) {
      const lbl = String(portalLabel).slice(0, 18);
      ctx.font = `800 ${Math.round(tilePx * 0.095)}px "Inter", system-ui, sans-serif`;
      const tw = ctx.measureText(lbl).width + 12;
      roundRectPath(ctx, -tw * 0.5, s + 5, tw, tilePx * 0.145, 6);
      ctx.fillStyle = 'rgba(10, 24, 48, 0.84)';
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.fillText(lbl, 0, s + 5 + tilePx * 0.075);
    }
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Architectural Building & Landmark Renderers
// ---------------------------------------------------------------------------

function drawLabelPill(ctx, text, y, tilePx, accent = '#ffffff') {
  if (!text) return;
  const label = String(text).trim();
  if (!label) return;
  const fs = Math.round(tilePx * 0.105);
  ctx.save();
  ctx.font = `800 ${fs}px "Inter", system-ui, sans-serif`;
  const tw = ctx.measureText(label).width + 14;
  const th = fs + 7;
  roundRectPath(ctx, -tw * 0.5, y, tw, th, th * 0.45);
  ctx.fillStyle = 'rgba(15, 23, 36, 0.82)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, y + th * 0.52);
  ctx.restore();
}

function drawPitchedRoof(ctx, w, h, baseColor, ridgeAxis = 'x', strokeColor = '#1a2230') {
  const hw = w * 0.5;
  const hh = h * 0.5;
  ctx.save();
  roundRectPath(ctx, -hw, -hh, w, h, 5);
  ctx.fillStyle = baseColor;
  ctx.fill();

  if (ridgeAxis === 'x') {
    ctx.fillStyle = shadeHex(baseColor, 26);
    ctx.fillRect(-hw, -hh, w, hh);
    ctx.fillStyle = shadeHex(baseColor, -26);
    ctx.fillRect(-hw, 0, w, hh);
    ctx.strokeStyle = shadeColor(baseColor);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-hw + 3, 0);
    ctx.lineTo(hw - 3, 0);
    ctx.stroke();
  } else {
    ctx.fillStyle = shadeHex(baseColor, 26);
    ctx.fillRect(-hw, -hh, hw, h);
    ctx.fillStyle = shadeHex(baseColor, -26);
    ctx.fillRect(0, -hh, hw, h);
    ctx.strokeStyle = shadeColor(baseColor);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -hh + 3);
    ctx.lineTo(0, hh - 3);
    ctx.stroke();
  }

  roundRectPath(ctx, -hw, -hh, w, h, 5);
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

function shadeColor(hex) {
  return shadeHex(hex, 54);
}

function paintRowHouses(ctx, bp, tilePx, rand) {
  const rows = Array.isArray(bp.rowHouses) ? bp.rowHouses : [];
  const paletteByRegion = {
    munich: ['#c85a3a', '#d87a4a', '#b64d36', '#d16b42', '#e1a965'],
    heidelberg: ['#b3473e', '#586270', '#c46b4b', '#8d4839'],
    deggendorf_wald: ['#6b4f3a', '#5a6354', '#7a5236', '#4a5d4a'],
    algarve: ['#d4683a', '#c85b35', '#df7d4a', '#d98a4a'],
  };
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const x = Number(r.wx ?? r.x ?? 0) * tilePx;
    const y = Number(r.wy ?? r.y ?? 0) * tilePx;
    const w = Number(r.footprintW ?? 0.72) * tilePx;
    const d = Number(r.footprintD ?? 0.56) * tilePx;
    const yaw = Number(r.yaw ?? 0);
    const region = String(r.region || 'munich').toLowerCase();
    const cols = paletteByRegion[region] || paletteByRegion.munich;
    const roof = r.roofColor || cols[Math.floor(rand() * cols.length)];

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(yaw);

    // Sun drop shadow (NW -> SE)
    ctx.fillStyle = 'rgba(15, 25, 36, 0.28)';
    roundRectPath(ctx, -w * 0.5 + 8, -d * 0.5 + 10, w, d, 5);
    ctx.fill();

    // Cream wall apron peek
    ctx.fillStyle = region === 'algarve' ? '#fffdf5' : '#f3ead8';
    roundRectPath(ctx, -w * 0.52, -d * 0.52, w * 1.04, d * 1.04, 5);
    ctx.fill();

    drawPitchedRoof(ctx, w, d, roof, w >= d ? 'x' : 'y', '#18212e');

    // Tiny chimney
    ctx.fillStyle = '#d1d5db';
    ctx.strokeStyle = '#18212e';
    ctx.lineWidth = 1.5;
    ctx.fillRect(w * 0.16, -d * 0.26, tilePx * 0.08, tilePx * 0.08);
    ctx.strokeRect(w * 0.16, -d * 0.26, tilePx * 0.08, tilePx * 0.08);
    ctx.restore();
  }
}

function paintResidentialHouses(ctx, bp, tilePx) {
  const houses = Array.isArray(bp.residentialHouses) ? bp.residentialHouses : [];
  for (let i = 0; i < houses.length; i++) {
    const h = houses[i];
    const x = Number(h.wx ?? h.x ?? 0) * tilePx;
    const y = Number(h.wy ?? h.y ?? 0) * tilePx;
    const w = Number(h.footprintW ?? 0.66) * tilePx;
    const d = Number(h.footprintD ?? 0.54) * tilePx;
    const yaw = Number(h.yaw ?? 0);
    const region = String(h.region || 'munich').toLowerCase();
    const isAlgarve = region.includes('algarve');
    const isForest = region.includes('wald') || region.includes('deggendorf');
    const isHeid = region.includes('heidelberg');

    const roof = h.roofColor || (isAlgarve ? '#d9723b' : isForest ? '#5c4632' : isHeid ? '#a54a42' : '#c65a3a');
    const wall = isAlgarve ? '#fffdf7' : isForest ? '#e7dbc6' : '#f4ebdc';

    // Tiny walkway toward door
    if (typeof h.doorX === 'number' && typeof h.doorY === 'number') {
      ctx.save();
      ctx.strokeStyle = '#dfd5c0';
      ctx.lineWidth = tilePx * 0.11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(h.doorX * tilePx, h.doorY * tilePx);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(yaw);

    // Shadow
    ctx.fillStyle = 'rgba(14, 24, 34, 0.3)';
    roundRectPath(ctx, -w * 0.5 + 8, -d * 0.5 + 10, w, d, 5);
    ctx.fill();

    // Wall base rim
    ctx.fillStyle = wall;
    roundRectPath(ctx, -w * 0.54, -d * 0.54, w * 1.08, d * 1.08, 6);
    ctx.fill();

    drawPitchedRoof(ctx, w, d, roof, 'x', '#18212e');

    // Skylight / solar panel on modern houses
    if (i % 3 === 0) {
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.fillRect(-w * 0.24, -d * 0.34, w * 0.24, d * 0.2);
      ctx.strokeRect(-w * 0.24, -d * 0.34, w * 0.24, d * 0.2);
    }
    ctx.restore();
  }
}

function drawLandmarkSilhouette(ctx, b, tilePx) {
  const id = String(b.id || b.name || '').toLowerCase();
  const w = Number(b.footprintW ?? 1.4) * tilePx;
  const d = Number(b.footprintD ?? 1.2) * tilePx;
  const hw = w * 0.5;
  const hh = d * 0.5;

  if (id.includes('frauenkirche')) {
    // Iconic red brick nave + twin green copper onion domes!
    ctx.fillStyle = 'rgba(15, 23, 35, 0.34)';
    roundRectPath(ctx, -hw + 12, -hh + 14, w, d, 10);
    ctx.fill();

    drawPitchedRoof(ctx, w * 0.88, d * 0.62, '#a84b36', 'x', '#261410');

    // Twin iconic domes at west end
    for (const dy of [-d * 0.22, d * 0.22]) {
      const r = tilePx * 0.23;
      const dx = -w * 0.36;
      ctx.fillStyle = 'rgba(15, 23, 35, 0.3)';
      ctx.beginPath();
      ctx.arc(dx + 8, dy + 9, r, 0, Math.PI * 2);
      ctx.fill();

      const dg = ctx.createRadialGradient(dx - r * 0.28, dy - r * 0.28, r * 0.1, dx, dy, r);
      dg.addColorStop(0, '#86efac');
      dg.addColorStop(0.55, '#2b9373');
      dg.addColorStop(1, '#145340');
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0c2920';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Spire dot
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(dx, dy, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
    return true;
  }

  if (id.includes('olympiaturm') || id.includes('olympia')) {
    // Swirling translucent tensile stadium tents + central tower pod!
    const tents = [
      { x: -w * 0.28, y: d * 0.14, rx: w * 0.32, ry: d * 0.26, rot: -0.3 },
      { x: w * 0.18, y: d * 0.18, rx: w * 0.28, ry: d * 0.24, rot: 0.35 },
      { x: 0, y: -d * 0.22, rx: w * 0.34, ry: d * 0.22, rot: 0.1 },
    ];
    for (const t of tents) {
      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.rotate(t.rot);
      ctx.fillStyle = 'rgba(224, 242, 254, 0.72)';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, t.rx, t.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.5)';
      ctx.lineWidth = 1.5;
      for (let k = -2; k <= 2; k++) {
        ctx.beginPath();
        ctx.moveTo(k * t.rx * 0.35, -t.ry);
        ctx.lineTo(k * t.rx * 0.2, t.ry);
        ctx.stroke();
      }
      ctx.restore();
    }
    // Tall shadow cast SE by tower
    ctx.strokeStyle = 'rgba(15, 23, 35, 0.25)';
    ctx.lineWidth = tilePx * 0.11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(tilePx * 0.65, tilePx * 0.72);
    ctx.stroke();

    // Tower white pod
    const pr = tilePx * 0.25;
    const pg = ctx.createRadialGradient(-pr * 0.3, -pr * 0.3, pr * 0.1, 0, 0, pr);
    pg.addColorStop(0, '#ffffff');
    pg.addColorStop(0.7, '#cbd5e1');
    pg.addColorStop(1, '#64748b');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.arc(0, 0, pr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#0ea5e9';
    ctx.beginPath();
    ctx.arc(0, 0, pr * 0.42, 0, Math.PI * 2);
    ctx.fill();
    return true;
  }

  if (id.includes('allianz')) {
    // Luminous white ETFE cushion ring + emerald pitch!
    const rx = Math.max(hw, tilePx * 0.78);
    const ry = Math.max(hh, tilePx * 0.56);
    ctx.fillStyle = 'rgba(15, 23, 35, 0.32)';
    ctx.beginPath();
    ctx.ellipse(10, 12, rx * 1.04, ry * 1.04, 0, 0, Math.PI * 2);
    ctx.fill();

    // Outer luminous cushion ring
    const ag = ctx.createRadialGradient(-rx * 0.25, -ry * 0.25, rx * 0.15, 0, 0, rx);
    ag.addColorStop(0, '#ffffff');
    ag.addColorStop(0.78, '#f1f5f9');
    ag.addColorStop(1, '#fca5a5');
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Cushion seam lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.65)';
    ctx.lineWidth = 1.6;
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * rx * 0.55, Math.sin(a) * ry * 0.55);
      ctx.lineTo(Math.cos(a) * rx, Math.sin(a) * ry);
      ctx.stroke();
    }

    // Inner football pitch
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 0.56, ry * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -ry * 0.42);
    ctx.lineTo(0, ry * 0.42);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, ry * 0.16, 0, Math.PI * 2);
    ctx.stroke();
    return true;
  }

  if (id.includes('bmw')) {
    // Iconic silver four-cylinder cloverleaf roof!
    const cr = tilePx * 0.24;
    const offsets = [
      [-cr * 0.62, -cr * 0.62],
      [cr * 0.62, -cr * 0.62],
      [-cr * 0.62, cr * 0.62],
      [cr * 0.62, cr * 0.62],
    ];
    ctx.fillStyle = 'rgba(15, 23, 35, 0.34)';
    for (const [ox, oy] of offsets) {
      ctx.beginPath();
      ctx.arc(ox + 10, oy + 12, cr, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const [ox, oy] of offsets) {
      const bg = ctx.createRadialGradient(ox - cr * 0.25, oy - cr * 0.25, cr * 0.1, ox, oy, cr);
      bg.addColorStop(0, '#f8fafc');
      bg.addColorStop(0.65, '#cbd5e1');
      bg.addColorStop(1, '#64748b');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(ox, oy, cr, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2.8;
      ctx.stroke();
    }
    // Classic BMW roundel center cap
    const br = cr * 0.48;
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, 0, br, 0, Math.PI * 2);
    ctx.fill();
    for (let q = 0; q < 4; q++) {
      ctx.fillStyle = q % 2 === 0 ? '#0ea5e9' : '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, br * 0.72, (q * Math.PI) / 2, ((q + 1) * Math.PI) / 2);
      ctx.closePath();
      ctx.fill();
    }
    return true;
  }

  if (id.includes('swm') || id.includes('heizkraftwerk')) {
    // Red-brick turbine hall + iconic red/white striped smokestacks!
    ctx.fillStyle = 'rgba(15, 23, 35, 0.34)';
    roundRectPath(ctx, -hw + 10, -hh + 12, w, d, 6);
    ctx.fill();
    drawPitchedRoof(ctx, w, d * 0.85, '#9f4134', 'x', '#1f1614');

    // Twin red-white striped chimneys
    for (const cy of [-d * 0.25, d * 0.25]) {
      const cx = w * 0.26;
      ctx.fillStyle = 'rgba(15,23,35,0.28)';
      ctx.beginPath();
      ctx.ellipse(cx + 22, cy + 26, tilePx * 0.14, tilePx * 0.1, 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, tilePx * 0.13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(cx, cy, tilePx * 0.088, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1f2937';
      ctx.beginPath();
      ctx.arc(cx, cy, tilePx * 0.042, 0, Math.PI * 2);
      ctx.fill();
    }
    return true;
  }

  if (id.includes('therme_erding') || id.includes('therme')) {
    // Sweeping turquoise glass dome with arched ribs & palm terrace!
    const rx = Math.max(hw, tilePx * 0.72);
    const ry = Math.max(hh, tilePx * 0.58);
    ctx.fillStyle = 'rgba(15, 23, 35, 0.3)';
    ctx.beginPath();
    ctx.ellipse(9, 11, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    const tg = ctx.createRadialGradient(-rx * 0.25, -ry * 0.25, rx * 0.08, 0, 0, rx);
    tg.addColorStop(0, '#a5f3fc');
    tg.addColorStop(0.55, '#06b6d4');
    tg.addColorStop(1, '#0284c7');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f3954';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Curved structural white dome ribs
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2.5;
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath();
      ctx.moveTo(0, -ry);
      ctx.quadraticCurveTo(k * rx * 0.38, 0, 0, ry);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 0.56, ry * 0.48, 0, 0, Math.PI * 2);
    ctx.stroke();
    return true;
  }

  if (id.includes('oktoberfest') || id.includes('wiesn') || id.includes('theresienwiese')) {
    // Festive Bavarian beer tent + giant Ferris wheel!
    const tw = w * 0.85;
    const td = d * 0.6;
    ctx.fillStyle = 'rgba(15,23,35,0.3)';
    roundRectPath(ctx, -tw * 0.55 + 8, -td * 0.3 + 10, tw, td, 8);
    ctx.fill();
    // Blue-white Bavarian striped marquee
    ctx.save();
    roundRectPath(ctx, -tw * 0.55, -td * 0.3, tw, td, 8);
    ctx.clip();
    for (let s = -tw * 0.6; s < tw * 0.6; s += tilePx * 0.14) {
      ctx.fillStyle = Math.round(s / (tilePx * 0.14)) % 2 === 0 ? '#0284c7' : '#f8fafc';
      ctx.fillRect(s, -td * 0.35, tilePx * 0.14, td * 1.1);
    }
    ctx.restore();
    roundRectPath(ctx, -tw * 0.55, -td * 0.3, tw, td, 8);
    ctx.strokeStyle = '#0f2942';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Ferris wheel beside the tent
    const fx = w * 0.35;
    const fy = -d * 0.25;
    const fr = tilePx * 0.3;
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(fx, fy, fr, 0, Math.PI * 2);
    ctx.stroke();
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + Math.cos(a) * fr, fy + Math.sin(a) * fr);
      ctx.stroke();
      ctx.fillStyle = k % 2 === 0 ? '#ef4444' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(fx + Math.cos(a) * fr, fy + Math.sin(a) * fr, tilePx * 0.04, 0, Math.PI * 2);
      ctx.fill();
    }
    return true;
  }

  if (id.includes('heidelberger_schloss') || id.includes('schloss_heidelberg')) {
    // Warm Neckar sandstone castle complex with inner cobblestone courtyard,
    // pitched dark slate roofs (Ottheinrichsbau / Friedrichsbau / Ruprechtsbau), and round corner towers!
    // Drop shadow
    ctx.fillStyle = 'rgba(20, 14, 12, 0.36)';
    roundRectPath(ctx, -hw + 11, -hh + 13, w, d, 8);
    ctx.fill();

    // Outer sandstone fortress curtain walls (slightly inset behind SCHLOSS_PLAZA)
    roundRectPath(ctx, -hw * 0.90, -hh * 0.90, w * 0.90, d * 0.90, 7);
    ctx.fillStyle = '#c47456';
    ctx.fill();
    ctx.strokeStyle = '#5c2d1e';
    ctx.lineWidth = Math.max(1.8, tilePx * 0.018);
    ctx.stroke();

    // Inner cobblestone Schlosshof courtyard
    const cw = w * 0.56;
    const ch = d * 0.48;
    roundRectPath(ctx, -cw * 0.5, -ch * 0.5, cw, ch, 4);
    ctx.fillStyle = '#92877a';
    ctx.fill();
    ctx.strokeStyle = '#5c3426';
    ctx.lineWidth = Math.max(1.5, tilePx * 0.015);
    ctx.stroke();

    // Subtle courtyard well / stone rosette
    ctx.fillStyle = '#cfc7b8';
    ctx.beginPath();
    ctx.arc(0, 0, tilePx * 0.065, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(0, 0, tilePx * 0.032, 0, Math.PI * 2);
    ctx.fill();

    // Main north/south/west palace wings with pitched dark slate roofs
    const wingThick = d * 0.25;
    // West wing (Ottheinrichsbau / Friedrichsbau)
    ctx.save();
    ctx.translate(0, hh * 0.90 - wingThick * 0.56);
    drawPitchedRoof(ctx, w * 0.80, wingThick, '#475569', 'x', '#1e293b');
    ctx.restore();
    // South wing (Ruprechtsbau)
    ctx.save();
    ctx.translate(-hw * 0.90 + w * 0.14, 0);
    drawPitchedRoof(ctx, w * 0.22, d * 0.74, '#3d4a5c', 'y', '#1e293b');
    ctx.restore();
    // North wing (Gläserner Saalbau / library wing)
    ctx.save();
    ctx.translate(hw * 0.90 - w * 0.14, 0);
    drawPitchedRoof(ctx, w * 0.22, d * 0.74, '#515f73', 'y', '#1e293b');
    ctx.restore();
    // Front east gatehouse (Torturm facing SCHLOSS_PLAZA at -hh when yaw = PI/2)
    ctx.save();
    ctx.translate(0, -hh * 0.90 + wingThick * 0.48);
    drawPitchedRoof(ctx, w * 0.40, wingThick * 0.82, '#a9553c', 'x', '#351a12');
    ctx.restore();

    // Refined sandstone corner turret bases + conical dark slate tower roofs
    const towers = [
      { x: -hw * 0.78, y: -hh * 0.72, r: tilePx * 0.11 }, // Torturm/Krautturm
      { x: hw * 0.78, y: -hh * 0.72, r: tilePx * 0.11 },  // Apothekerturm
      { x: -hw * 0.78, y: hh * 0.72, r: tilePx * 0.13 },  // Dicker Turm
      { x: hw * 0.78, y: hh * 0.72, r: tilePx * 0.12 },   // Glockenturm
    ];
    for (const tw of towers) {
      ctx.fillStyle = 'rgba(18, 12, 10, 0.34)';
      ctx.beginPath();
      ctx.arc(tw.x + 6, tw.y + 7, tw.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#cf7f60';
      ctx.strokeStyle = '#3b1c14';
      ctx.lineWidth = Math.max(2, tilePx * 0.02);
      ctx.beginPath();
      ctx.arc(tw.x, tw.y, tw.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const tg = ctx.createRadialGradient(
        tw.x - tw.r * 0.28,
        tw.y - tw.r * 0.28,
        tw.r * 0.08,
        tw.x,
        tw.y,
        tw.r * 0.82
      );
      tg.addColorStop(0, '#64748b');
      tg.addColorStop(0.65, '#334155');
      tg.addColorStop(1, '#1e293b');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.arc(tw.x, tw.y, tw.r * 0.82, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = Math.max(1.4, tilePx * 0.015);
      ctx.stroke();

      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(tw.x, tw.y, Math.max(1.8, tw.r * 0.15), 0, Math.PI * 2);
      ctx.fill();
    }
    return true;
  }

  if (id.includes('siegestor')) {
    // Symmetric East-West triple triumphal arch spanning cleanly across `ludwig_blvd` (`x = 15.45`)!
    // Drop shadow
    ctx.fillStyle = 'rgba(15, 23, 35, 0.30)';
    roundRectPath(ctx, -hw + 8, -hh + 10, w, d, 6);
    ctx.fill();

    // Main cream limestone attic cornice
    roundRectPath(ctx, -hw, -hh, w, d, 5);
    ctx.fillStyle = '#efe6d5';
    ctx.fill();
    ctx.strokeStyle = '#5c5346';
    ctx.lineWidth = Math.max(2.4, tilePx * 0.025);
    ctx.stroke();

    // Inner recessed roof terrace
    roundRectPath(ctx, -hw * 0.90, -hh * 0.72, w * 0.90, d * 0.72, 3);
    ctx.fillStyle = '#dfd3be';
    ctx.fill();
    ctx.strokeStyle = '#9c8f7a';
    ctx.lineWidth = Math.max(1.4, tilePx * 0.014);
    ctx.stroke();

    // Subtle pier division markings for the 3 arches (central wide carriageway arch + flanking side arches)
    const pierXs = [-hw * 0.38, hw * 0.38];
    ctx.strokeStyle = 'rgba(92, 83, 70, 0.55)';
    ctx.lineWidth = Math.max(2, tilePx * 0.02);
    for (const px of pierXs) {
      ctx.beginPath();
      ctx.moveTo(px, -hh * 0.95);
      ctx.lineTo(px, hh * 0.95);
      ctx.stroke();
    }

    // Center bronze Bavaria Quadriga plinth medallion
    ctx.fillStyle = '#8b6e42';
    ctx.strokeStyle = '#3b2b14';
    ctx.lineWidth = Math.max(1.5, tilePx * 0.015);
    roundRectPath(ctx, -w * 0.16, -d * 0.24, w * 0.32, d * 0.48, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(2.4, tilePx * 0.048), 0, Math.PI * 2);
    ctx.fill();
    return true;
  }

  return false;
}

function paintSpecialBuildings(ctx, bp, tilePx) {
  const list = Array.isArray(bp.specialBuildings) ? bp.specialBuildings : [];
  for (const b of list) {
    const x = Number(b.wx ?? b.x ?? 0) * tilePx;
    const y = Number(b.wy ?? b.y ?? 0) * tilePx;
    const w = Number(b.footprintW ?? 1.25) * tilePx;
    const d = Number(b.footprintD ?? 1.0) * tilePx;
    const yaw = Number(b.yaw ?? 0);
    const id = String(b.id || '').toLowerCase();
    const isEndboss = Boolean(b.isEndboss || id.includes('helmut_huette') || id.includes('werner_hof'));
    const roof = b.roofColor || '#c85a3a';
    const accent = b.accentColor || '#fbbf24';

    ctx.save();
    ctx.translate(x, y);

    // Golden Endboss honor ring beneath Helmut's Hütte & Werner's Hof!
    if (isEndboss) {
      const er = Math.max(w, d) * 0.72;
      const eg = ctx.createRadialGradient(0, 0, er * 0.45, 0, 0, er * 1.18);
      eg.addColorStop(0, 'rgba(251, 191, 36, 0.08)');
      eg.addColorStop(0.75, 'rgba(251, 191, 36, 0.36)');
      eg.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(0, 0, er * 1.18, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = Math.max(4, tilePx * 0.048);
      ctx.setLineDash([tilePx * 0.22, tilePx * 0.1]);
      ctx.beginPath();
      ctx.arc(0, 0, er * 0.92, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.rotate(yaw);

    if (drawLandmarkSilhouette(ctx, b, tilePx)) {
      ctx.rotate(-yaw);
      ctx.restore();
      continue;
    }

    if (id.includes('sendling')) {
      // Cream/terracotta home with blue skylight accent & red entry awning!
      ctx.fillStyle = 'rgba(15, 23, 35, 0.3)';
      roundRectPath(ctx, -w * 0.5 + 10, -d * 0.5 + 12, w, d, 8);
      ctx.fill();
      ctx.fillStyle = '#fff5e4';
      roundRectPath(ctx, -w * 0.54, -d * 0.54, w * 1.08, d * 1.08, 9);
      ctx.fill();
      drawPitchedRoof(ctx, w, d, '#cf5e3f', 'x', '#241410');

      // Blue skylight accent
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2.5;
      roundRectPath(ctx, -w * 0.22, -d * 0.32, w * 0.44, d * 0.22, 4);
      ctx.fill();
      ctx.stroke();

      // Red entry awning at south side
      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = '#1f0b0b';
      ctx.lineWidth = 2.5;
      roundRectPath(ctx, -w * 0.24, d * 0.42, w * 0.48, tilePx * 0.16, 4);
      ctx.fill();
      ctx.stroke();
    } else if (id.includes('bleriot')) {
      // Sage-grey architectural complex with glass bay & inner courtyard
      ctx.fillStyle = 'rgba(15, 23, 35, 0.3)';
      roundRectPath(ctx, -w * 0.5 + 10, -d * 0.5 + 12, w, d, 9);
      ctx.fill();
      roundRectPath(ctx, -w * 0.5, -d * 0.5, w, d, 8);
      ctx.fillStyle = '#8b9d96';
      ctx.fill();
      ctx.strokeStyle = '#1f2d2a';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      // Glass bay window wing
      roundRectPath(ctx, -w * 0.32, d * 0.2, w * 0.64, d * 0.24, 5);
      ctx.fillStyle = '#7dd3fc';
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Sunny roof skylight court
      roundRectPath(ctx, -w * 0.24, -d * 0.24, w * 0.48, d * 0.3, 6);
      ctx.fillStyle = '#a3cf88';
      ctx.fill();
      ctx.strokeStyle = '#2d5a32';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (id.includes('autohaus') || id.includes('werkstatt')) {
      // Glass showroom wing + angled service bays
      ctx.fillStyle = 'rgba(15,23,35,0.32)';
      roundRectPath(ctx, -w * 0.5 + 10, -d * 0.5 + 12, w, d, 8);
      ctx.fill();

      roundRectPath(ctx, -w * 0.5, -d * 0.5, w, d, 8);
      ctx.fillStyle = '#334155';
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      // Luminous glass showroom strip
      roundRectPath(ctx, -w * 0.46, d * 0.14, w * 0.92, d * 0.3, 5);
      ctx.fillStyle = '#bae6fd';
      ctx.fill();
      ctx.stroke();

      // Roof service bay skylights
      for (let k = -1; k <= 1; k++) {
        ctx.fillStyle = k === 0 ? accent : '#94a3b8';
        ctx.fillRect(k * w * 0.28 - w * 0.1, -d * 0.34, w * 0.2, d * 0.3);
      }
    } else if (id.includes('spielplatz')) {
      // Warm golden sandbox, bright slide, swing set, safety turf!
      roundRectPath(ctx, -w * 0.52, -d * 0.52, w * 1.04, d * 1.04, 16);
      ctx.fillStyle = '#84cc66';
      ctx.fill();
      ctx.strokeStyle = '#2d6a32';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Sandbox
      roundRectPath(ctx, -w * 0.4, -d * 0.36, w * 0.48, d * 0.56, 12);
      ctx.fillStyle = '#f2d48e';
      ctx.fill();
      ctx.strokeStyle = '#8b5e34';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Bright slide
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2.5;
      roundRectPath(ctx, w * 0.1, -d * 0.32, w * 0.18, d * 0.62, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(w * 0.08, -d * 0.36, w * 0.22, d * 0.16);

      // Swing frame bar
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-w * 0.36, d * 0.34);
      ctx.lineTo(w * 0.02, d * 0.34);
      ctx.stroke();
    } else if (id.includes('bahnwaerter') || id.includes('thiel')) {
      // Colorful stacked shipping containers & rail waggon roof
      const cols = ['#0d9488', '#f472b6', '#f59e0b', '#3b82f6'];
      for (let k = 0; k < 4; k++) {
        const cy = -d * 0.4 + k * (d * 0.24);
        roundRectPath(ctx, -w * 0.44 + (k % 2) * 8, cy, w * 0.82, d * 0.19, 3);
        ctx.fillStyle = cols[k];
        ctx.fill();
        ctx.strokeStyle = '#111827';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
    } else if (id.includes('helmut_huette')) {
      // IKEA-Filiale blue & yellow Pop-Art warehouse + Helmut outside when active player has 2x 80!
      ctx.fillStyle = 'rgba(15, 23, 35, 0.35)';
      roundRectPath(ctx, -w * 0.5 + 10, -d * 0.5 + 12, w, d, 8);
      ctx.fill();

      roundRectPath(ctx, -w * 0.5, -d * 0.5, w, d, 7);
      ctx.fillStyle = '#0058a3';
      ctx.fill();
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 3.6;
      ctx.stroke();

      // Yellow IKEA fascia band & oval badge
      ctx.fillStyle = '#ffda1a';
      roundRectPath(ctx, -w * 0.44, d * 0.18, w * 0.88, d * 0.24, 5);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(0, -d * 0.08, w * 0.28, d * 0.2, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#ffda1a';
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0058a3';
      ctx.font = `900 ${Math.max(11, Math.round(tilePx * 0.15))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('IKEA', 0, -d * 0.075);

      // Show Helmut standing & waving in front of IKEA entrance when active player has 2x >= 80 stats
      const gs = typeof window !== 'undefined' ? window.__PLF_API__?.getState?.() : null;
      const ap = gs?.players?.[gs?.activePlayerIndex ?? 0];
      const st = ap?.stats;
      const readyCount = st ? [st.kraft >= 80, st.hirn >= 80, st.charme >= 80].filter(Boolean).length : 0;
      if (readyCount >= 2) {
        const hx = w * 0.22;
        const hy = d * 0.62;
        ctx.fillStyle = 'rgba(250, 204, 21, 0.34)';
        ctx.beginPath();
        ctx.arc(hx, hy, tilePx * 0.18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffda1a';
        ctx.strokeStyle = '#090d16';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(hx, hy, tilePx * 0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (id.includes('cafe_schwabing')) {
      // Ganswoanders crooked timber Hexenhaus with shingled roof, turret & wood-oven chimney!
      ctx.fillStyle = 'rgba(15, 23, 35, 0.34)';
      roundRectPath(ctx, -w * 0.5 + 9, -d * 0.5 + 11, w, d, 10);
      ctx.fill();

      ctx.save();
      ctx.rotate(-0.045);
      roundRectPath(ctx, -w * 0.48, -d * 0.46, w * 0.96, d * 0.92, 10);
      ctx.fillStyle = '#6b3a19';
      ctx.fill();
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 3.5;
      ctx.stroke();
      drawPitchedRoof(ctx, w * 0.92, d * 0.86, '#92400e', 'x', '#1c1008');

      // Crooked witch-hat turret & glowing amber dormer
      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.arc(-w * 0.26, -d * 0.2, tilePx * 0.17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(-w * 0.26, -d * 0.2, tilePx * 0.07, 0, Math.PI * 2);
      ctx.fill();

      // Brick pizza oven chimney
      ctx.fillStyle = '#b91c1c';
      roundRectPath(ctx, w * 0.18, -d * 0.3, tilePx * 0.16, tilePx * 0.16, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (id.includes('pokecenter')) {
      // Pokécenter / Krankenhaus crimson dome roof with white equator & glowing cross!
      ctx.fillStyle = 'rgba(15, 23, 35, 0.32)';
      roundRectPath(ctx, -w * 0.5 + 9, -d * 0.5 + 11, w, d, 14);
      ctx.fill();

      roundRectPath(ctx, -w * 0.5, -d * 0.5, w, d, 14);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      // Crimson Poké-dome
      roundRectPath(ctx, -w * 0.44, -d * 0.44, w * 0.88, d * 0.78, 16);
      ctx.fillStyle = '#e11d48';
      ctx.fill();
      ctx.stroke();

      // White Pokéball equator stripe & center cross disc
      ctx.fillStyle = '#090d16';
      ctx.fillRect(-w * 0.43, -d * 0.08, w * 0.86, d * 0.08);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -d * 0.04, tilePx * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Red clinic cross
      ctx.fillStyle = '#e11d48';
      const cw = tilePx * 0.07;
      const cl = tilePx * 0.21;
      ctx.fillRect(-cw * 0.5, -d * 0.04 - cl * 0.5, cw, cl);
      ctx.fillRect(-cl * 0.5, -d * 0.04 - cw * 0.5, cl, cw);
    } else if (id.includes('kredithai')) {
      // Kreditstube emerald-brass roof with golden € crest
      ctx.fillStyle = 'rgba(15, 23, 35, 0.34)';
      roundRectPath(ctx, -w * 0.5 + 9, -d * 0.5 + 11, w, d, 8);
      ctx.fill();

      roundRectPath(ctx, -w * 0.5, -d * 0.5, w, d, 8);
      ctx.fillStyle = id === 'kredithai_2' ? '#14532d' : '#365314';
      ctx.fill();
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(0, -d * 0.04, tilePx * 0.17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#090d16';
      ctx.font = `900 ${Math.max(11, Math.round(tilePx * 0.16))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('€', 0, -d * 0.035);
    } else if (id.includes('werner_hof')) {
      // Grand Bavarian farmstead L-wing w/ solar accent
      ctx.fillStyle = 'rgba(15, 23, 35, 0.35)';
      roundRectPath(ctx, -w * 0.5 + 10, -d * 0.5 + 12, w, d, 8);
      ctx.fill();
      drawPitchedRoof(ctx, w, d * 0.7, '#7c3a1d', 'x', '#26140c');
      drawPitchedRoof(ctx, w * 0.46, d * 0.65, '#8c4422', 'y', '#26140c');
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-w * 0.36, -d * 0.25, w * 0.3, d * 0.18);
    } else {
      // Rich Neo-Retro Pop-Art building block with shadow, roof rim, skylight & awning!
      ctx.fillStyle = 'rgba(15, 23, 35, 0.32)';
      roundRectPath(ctx, -w * 0.5 + 9, -d * 0.5 + 11, w, d, 8);
      ctx.fill();

      // Cream wall halo
      ctx.fillStyle = '#f5efe2';
      roundRectPath(ctx, -w * 0.52, -d * 0.52, w * 1.04, d * 1.04, 8);
      ctx.fill();

      drawPitchedRoof(ctx, w, d, roof, w >= d ? 'x' : 'y', '#141c27');

      // Decorative accent skylight / emblem
      ctx.fillStyle = accent;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      roundRectPath(ctx, -w * 0.18, -d * 0.18, w * 0.36, d * 0.36, 5);
      ctx.fill();
      ctx.stroke();

      // Front striped awning
      ctx.fillStyle = accent;
      roundRectPath(ctx, -w * 0.26, d * 0.43, w * 0.52, tilePx * 0.12, 4);
      ctx.fill();
      ctx.stroke();
    }

    ctx.rotate(-yaw);
    ctx.restore();
  }
}

function paintLandmarks(ctx, bp, tilePx) {
  const list = Array.isArray(bp.landmarks) ? bp.landmarks : [];
  const seenIds = new Set();
  for (const lm of list) {
    if (!lm) continue;
    const key = String(lm.id || lm.shortName || lm.name || '').toLowerCase().trim();
    if (key && seenIds.has(key)) continue;
    if (key) seenIds.add(key);

    const x = Number(lm.wx ?? lm.cx ?? lm.x ?? 0) * tilePx;
    const y = Number(lm.wy ?? lm.cy ?? lm.y ?? 0) * tilePx;
    const yaw = Number(lm.yaw ?? lm.explicitYaw ?? 0);
    const w = Number(lm.footprintW ?? 1.4) * tilePx;
    const d = Number(lm.footprintD ?? 1.2) * tilePx;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(yaw);
    const drewCustom = drawLandmarkSilhouette(ctx, lm, tilePx);
    if (!drewCustom) {
      // Stylized monumental plinth + copper dome/roof fallback
      const r = Math.max(w, d) * 0.44;
      ctx.fillStyle = 'rgba(15, 23, 35, 0.3)';
      ctx.beginPath();
      ctx.arc(8, 10, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e6dfd0';
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.rotate(-yaw);
    let labelOffsetY = Math.max(w, d) * 0.58 + 8;
    if (key.includes('heidelberger_schloss') || key.includes('schloss_heidelberg') || key.includes('schloss heidelberg')) {
      const lmWy = Number(lm.wy ?? lm.cy ?? lm.y ?? 0);
      const lmD = Number(lm.footprintD ?? 1.2);
      const targetWy = Math.min(2.65, lmWy + lmD * 0.28);
      labelOffsetY = (targetWy - lmWy) * tilePx;
    }
    drawLabelPill(ctx, lm.shortName || lm.name, labelOffsetY, tilePx, '#fde68a');
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Stylized Trees & Coastal Palms
// ---------------------------------------------------------------------------

function paintTreesAndPalms(ctx, bp, tilePx, rand) {
  const trees = Array.isArray(bp.trees) ? bp.trees : [];
  for (let i = 0; i < trees.length; i++) {
    const t = trees[i];
    const x = Number(t.wx ?? t.x ?? 0) * tilePx;
    const y = Number(t.wy ?? t.y ?? 0) * tilePx;
    const kind = String(t.kind || t.type || t.modelKey || 'deciduous').toLowerCase();
    const scale = Number(t.scale ?? 1.0);
    const r = tilePx * 0.24 * Math.max(0.55, Math.min(1.65, scale));

    ctx.save();
    ctx.translate(x, y);

    if (kind.includes('palm')) {
      // Soft contact shadow
      ctx.fillStyle = 'rgba(20, 32, 24, 0.24)';
      ctx.beginPath();
      ctx.ellipse(r * 0.45, r * 0.55, r * 1.15, r * 0.65, 0.35, 0, Math.PI * 2);
      ctx.fill();

      // Radiating curved palm fronds
      const fronds = 7;
      const baseRot = rand() * Math.PI * 2;
      for (let f = 0; f < fronds; f++) {
        const a = baseRot + (f / fronds) * Math.PI * 2;
        const fl = r * (1.28 + (f % 2) * 0.14);
        ctx.save();
        ctx.rotate(a);
        ctx.fillStyle = f % 2 === 0 ? '#2f9e44' : '#4ec95b';
        ctx.strokeStyle = '#154720';
        ctx.lineWidth = Math.max(1.8, tilePx * 0.015);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(fl * 0.55, -r * 0.36, fl, 0);
        ctx.quadraticCurveTo(fl * 0.55, r * 0.36, 0, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Central sunlit rib
        ctx.strokeStyle = 'rgba(218, 255, 160, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(fl * 0.85, 0);
        ctx.stroke();
        ctx.restore();
      }
      // Coconut cluster crown center
      ctx.fillStyle = '#6c4223';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind.includes('pine') || kind.includes('conifer') || kind.includes('spruce') || kind.includes('wald')) {
      // Soft ground shadow
      ctx.fillStyle = 'rgba(12, 26, 16, 0.28)';
      ctx.beginPath();
      ctx.ellipse(r * 0.35, r * 0.42, r * 1.05, r * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Layered star-tier spruce conifer silhouette
      const tiers = [
        { rad: r * 1.05, col: '#1f5e35' },
        { rad: r * 0.78, col: '#2d7a46' },
        { rad: r * 0.5, col: '#409c5a' },
      ];
      for (let ti = 0; ti < tiers.length; ti++) {
        const { rad, col } = tiers[ti];
        ctx.fillStyle = col;
        ctx.strokeStyle = '#11331c';
        ctx.lineWidth = ti === 0 ? 2.5 : 1.5;
        ctx.beginPath();
        const spikes = 7;
        const rotOff = ti * 0.45 + i * 0.3;
        for (let k = 0; k < spikes * 2; k++) {
          const ang = rotOff + (k / (spikes * 2)) * Math.PI * 2;
          const dist = k % 2 === 0 ? rad : rad * 0.62;
          const px = Math.cos(ang) * dist;
          const py = Math.sin(ang) * dist;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#73d47d';
      ctx.beginPath();
      ctx.arc(-r * 0.14, -r * 0.14, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Stylized Pop-Art deciduous canopy
      ctx.fillStyle = 'rgba(14, 28, 16, 0.26)';
      ctx.beginPath();
      ctx.ellipse(r * 0.34, r * 0.42, r * 1.04, r * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();

      const darkCol = i % 3 === 0 ? '#2b8a3e' : '#358e42';
      const midCol = i % 3 === 0 ? '#40b44e' : '#53b856';
      const hiCol = '#8ee068';

      ctx.fillStyle = darkCol;
      ctx.strokeStyle = '#15381b';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Secondary painterly lobes
      ctx.fillStyle = midCol;
      ctx.beginPath();
      ctx.arc(-r * 0.22, -r * 0.18, r * 0.62, 0, Math.PI * 2);
      ctx.arc(r * 0.25, -r * 0.08, r * 0.46, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = hiCol;
      ctx.beginPath();
      ctx.arc(-r * 0.28, -r * 0.3, r * 0.32, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

export function renderVectorWorldStaticBuffer(staticCanvas, blueprint, opts = {}) {
  const bp = blueprint || {};
  const mapW = Number(bp.width) || 38;
  const mapH = Number(bp.height) || 24;
  const tilePx = Number(opts.tilePx ?? bp.tilePx2D) || 140;
  const W = Math.round(mapW * tilePx);
  const H = Math.round(mapH * tilePx);

  if (staticCanvas) {
    staticCanvas.width = W;
    staticCanvas.height = H;
    const ctx = staticCanvas.getContext('2d');
    if (ctx) {
      const rand = mulberry32(Number(opts.seed) || 3502026);
      ctx.clearRect(0, 0, W, H);

      paintTerrainAndRegions(ctx, bp, W, H, tilePx, rand);
      paintParkBiomeZones(ctx, bp, tilePx);
      paintCoastalBeachAndOcean(ctx, bp, W, H, tilePx, rand);
      paintInlandWater(ctx, bp, tilePx, rand);
      paintParksPathsAndDetails(ctx, bp, tilePx, rand);
      paintPergolaPlateaus2D(ctx, bp, tilePx);
      paintUnifiedPlazas2D(ctx, bp, tilePx);
      paintBuildingAprons(ctx, bp, tilePx);
      paintCurvedRoads(ctx, bp, tilePx);
      paintCafeSchwabingTerrace2D(ctx, bp, tilePx);
      paintOktoberfestForecourt2D(ctx, bp, tilePx);
      paintHeidelbergBastionWalls2D(ctx, bp, tilePx);
      paintStairways3DIn2D(ctx, bp, tilePx);
      paintPropertyFences2D(ctx, bp, tilePx);
      paintRailSpline(ctx, bp, tilePx);
      paintRailCrossings(ctx, bp, tilePx);
      paintSBahnStation(ctx, bp, tilePx);
      paintPiers(ctx, bp, tilePx);
      paintRowHouses(ctx, bp, tilePx, rand);
      paintResidentialHouses(ctx, bp, tilePx);
      paintLandmarks(ctx, bp, tilePx);
      paintSpecialBuildings(ctx, bp, tilePx);
      paintSubwayPortals(ctx, bp, tilePx);
      paintTreesAndPalms(ctx, bp, tilePx, rand);
    }
  }

  // Generate high-quality 50% and 25% mipmap canvases for silky 60-FPS zoom-out!
  const halfCanvas = createOffscreenCanvas(W * 0.5, H * 0.5);
  const quarterCanvas = createOffscreenCanvas(W * 0.25, H * 0.25);

  if (staticCanvas && halfCanvas) {
    const hCtx = halfCanvas.getContext('2d');
    if (hCtx) {
      hCtx.imageSmoothingEnabled = true;
      hCtx.imageSmoothingQuality = 'high';
      hCtx.drawImage(staticCanvas, 0, 0, halfCanvas.width, halfCanvas.height);
    }
  }
  if (halfCanvas && quarterCanvas) {
    const qCtx = quarterCanvas.getContext('2d');
    if (qCtx) {
      qCtx.imageSmoothingEnabled = true;
      qCtx.imageSmoothingQuality = 'high';
      qCtx.drawImage(halfCanvas, 0, 0, quarterCanvas.width, quarterCanvas.height);
    }
  }

  return { halfCanvas, quarterCanvas };
}

export function drawVectorGpsRoute2D(ctx, routePoints, tSec, tilePx = 140) {
  if (!ctx || !Array.isArray(routePoints) || routePoints.length < 2) return;
  const pts = normalizePoints(routePoints);
  if (pts.length < 2) return;

  const t = Number(tSec) || 0;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Soft wide cyan ambient glow
  ctx.beginPath();
  traceSmoothPath(ctx, pts, tilePx, false);
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.28)';
  ctx.lineWidth = tilePx * 0.28;
  ctx.stroke();

  // Dark contrast framing stroke
  ctx.strokeStyle = 'rgba(8, 47, 73, 0.72)';
  ctx.lineWidth = tilePx * 0.14;
  ctx.stroke();

  // Bright cyan core ribbon
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = tilePx * 0.088;
  ctx.stroke();

  // Animated flowing chevron dashes
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = tilePx * 0.044;
  ctx.setLineDash([tilePx * 0.18, tilePx * 0.24]);
  ctx.lineDashOffset = -t * tilePx * 1.15;
  ctx.stroke();
  ctx.setLineDash([]);

  // Pulsing destination beacon
  const dest = pts[pts.length - 1];
  const pulse = 0.5 + 0.5 * Math.sin(t * 5.2);
  ctx.fillStyle = `rgba(34, 211, 238, ${0.22 + pulse * 0.22})`;
  ctx.beginPath();
  ctx.arc(dest.x * tilePx, dest.y * tilePx, tilePx * (0.24 + pulse * 0.12), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#06b6d4';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(dest.x * tilePx, dest.y * tilePx, tilePx * 0.11, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawVectorSBahn2D(ctx, blueprint, tSec, tilePx = 140) {
  if (!ctx || !blueprint || !blueprint.railSpline) return;
  const pts = extractSplinePoints(blueprint.railSpline);
  if (pts.length < 2) return;
  const closed = Boolean(blueprint.railSpline.closed);
  const arc = buildArcLengthTable(pts, closed);
  if (arc.total < 0.5) return;

  const t = Number(tSec) || 0;
  // Smooth back-and-forth ping-pong with gentle station dwell
  const cycleSec = 28;
  const u = (t % cycleSec) / cycleSec;
  const ping = u < 0.5 ? u * 2 : (1 - u) * 2;
  const eased = 0.5 - 0.5 * Math.cos(ping * Math.PI);
  const margin = Math.min(arc.total * 0.08, 1.3);
  const headDist = margin + eased * Math.max(0.1, arc.total - margin * 2);
  const carLen = 0.88;
  const gap = 0.96;

  // Twin articulated Munich S-Bahn coaches (white/blue livery)
  for (let c = 0; c < 2; c++) {
    const dirSign = u < 0.5 ? 1 : -1;
    const d = headDist - c * gap * dirSign;
    const sp = sampleAtDist(pts, arc, d, closed);
    const L = carLen * tilePx;
    const W = 0.23 * tilePx;

    ctx.save();
    ctx.translate(sp.x * tilePx, sp.y * tilePx);
    ctx.rotate(sp.heading);

    // Track shadow
    ctx.fillStyle = 'rgba(15, 23, 35, 0.34)';
    roundRectPath(ctx, -L * 0.5 + 5, -W * 0.5 + 6, L, W, 10);
    ctx.fill();

    // Coach body (white/silver)
    roundRectPath(ctx, -L * 0.5, -W * 0.5, L, W, 10);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Signature Munich S-Bahn roof blue band
    roundRectPath(ctx, -L * 0.44, -W * 0.34, L * 0.88, W * 0.68, 6);
    ctx.fillStyle = '#0284c7';
    ctx.fill();

    // Crisp side window & AC pods
    ctx.fillStyle = '#e2e8f0';
    roundRectPath(ctx, -L * 0.22, -W * 0.22, L * 0.16, W * 0.44, 3);
    ctx.fill();
    roundRectPath(ctx, L * 0.08, -W * 0.22, L * 0.16, W * 0.44, 3);
    ctx.fill();

    // Cab windshield & headlights on lead end
    if (c === 0) {
      const frontX = dirSign > 0 ? L * 0.42 : -L * 0.48;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(frontX, -W * 0.32, L * 0.06, W * 0.64);
      const lampX = dirSign > 0 ? L * 0.5 : -L * 0.5;
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(lampX, -W * 0.22, 4, 0, Math.PI * 2);
      ctx.arc(lampX, W * 0.22, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Little green [S] dot emblem
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.arc(0, 0, W * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawCompanionPokemon2D(ctx, state, companionState, tSec, tilePx = 140) {
  if (!ctx || !companionState || !companionState.active) return;
  const pokeId =
    companionState.pokeId ||
    state?.activePokemonId ||
    state?.pokemonTeam?.[0] ||
    state?.pokemonBox?.[0] ||
    null;
  if (!pokeId) return;

  const wx = Number(companionState.wx);
  const wy = Number(companionState.wy);
  if (!Number.isFinite(wx) || !Number.isFinite(wy)) return;

  const sx = wx * tilePx;
  const sy = wy * tilePx;
  const t = Number(tSec) || 0;
  const hop = Math.abs(Math.sin(Number(companionState.hopPhase ?? t * 6.5))) * (companionState.speed > 0.08 ? 8 : 3);
  const heading = Number(companionState.heading ?? 0);
  const size = Math.round(tilePx * 0.36);

  ctx.save();
  // Soft elliptical contact shadow
  ctx.fillStyle = 'rgba(15, 23, 35, 0.3)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 4, size * 0.38, size * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle buddy ring
  ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(sx, sy + 4, size * 0.44, size * 0.24, 0, 0, Math.PI * 2);
  ctx.stroke();

  let drew = false;
  try {
    if (typeof drawTopDownPokemonBody === 'function') {
      drawTopDownPokemonBody(ctx, pokeId, sx, sy - hop, heading, companionState.hopPhase ?? 0, t, 0.92);
      drew = true;
    } else if (typeof drawPokemonSprite === 'function') {
      drawPokemonSprite(ctx, pokeId, sx, sy - hop - 6, size, t);
      drew = true;
    }
  } catch {
    drew = false;
  }

  if (!drew) {
    const entry = POKEMON_CATALOG?.[pokeId];
    const col = entry?.color || '#fbbf24';
    ctx.fillStyle = col;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(sx, sy - hop, size * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
