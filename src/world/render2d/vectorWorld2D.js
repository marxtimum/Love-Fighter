// Project Love Fighter v3.5.0 — Stage 2 `2D-Klassik` Vector World Renderer
// Renders the entire Neo-Retro Pop-Art / Palworld-inspired world map directly from
// the unified world blueprint with 100% geometric parity with the 3D scene.

import {
  drawPokemonSprite,
  drawTopDownPokemonBody,
  POKEMON_CATALOG,
} from '../../core/pokemonSystem.js';

// ---------------------------------------------------------------------------
// Defensive Geometry & Spline Helpers
// ---------------------------------------------------------------------------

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
  if (Array.isArray(spline.samples) && spline.samples.length >= 2) {
    return normalizePoints(spline.samples);
  }
  const ctrl = normalizePoints(spline.points ?? spline.controlPoints ?? spline.pts ?? []);
  if (ctrl.length <= 2) return ctrl;
  return sampleCatmullRom(ctrl, Boolean(spline.closed), 12);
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
}

function paintParksAndPaths(ctx, bp, tilePx, rand) {
  // Lush park zones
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

  // Sunlit cobblestone plazas
  const plazas = extractPolyArray(bp.plazas);
  for (const poly of plazas) {
    const b = polyBounds(poly);
    ctx.save();
    ctx.beginPath();
    traceSmoothPath(ctx, poly, tilePx, true);
    ctx.fillStyle = '#ddd6c5';
    ctx.fill();
    ctx.strokeStyle = '#9c9484';
    ctx.lineWidth = tilePx * 0.045;
    ctx.stroke();
    ctx.clip();
    for (let i = 0; i < 65; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(110,104,92,0.18)';
      ctx.beginPath();
      ctx.arc(
        (b.minX + rand() * (b.maxX - b.minX)) * tilePx,
        (b.minY + rand() * (b.maxY - b.minY)) * tilePx,
        tilePx * 0.025,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.restore();
  }

  // Winding cream gravel park paths
  const parkPaths = Array.isArray(bp.parkPaths) ? bp.parkPaths : [];
  for (const pp of parkPaths) {
    const pts = extractSplinePoints(pp);
    if (pts.length < 2) continue;
    const widthPx = (Number(pp.width ?? (pp.halfWidth ? pp.halfWidth * 2 : 0.24))) * tilePx;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    traceSmoothPath(ctx, pts, tilePx, Boolean(pp.closed));
    ctx.strokeStyle = '#bfb08c';
    ctx.lineWidth = widthPx + tilePx * 0.05;
    ctx.stroke();

    ctx.strokeStyle = pp.color || '#efe4c8';
    ctx.lineWidth = widthPx;
    ctx.stroke();
    ctx.restore();
  }

  // Subtle privet hedges & cobblestone courtyards for Sendling & Bleriotstr. 45
  const specials = Array.isArray(bp.specialBuildings) ? bp.specialBuildings : [];
  for (const b of specials) {
    const id = String(b.id || '').toLowerCase();
    if (!id.includes('sendling') && !id.includes('bleriot')) continue;
    const wx = Number(b.wx ?? b.x ?? 0);
    const wy = Number(b.wy ?? b.y ?? 0);
    const fw = Number(b.footprintW ?? 1.4);
    const fd = Number(b.footprintD ?? 1.1);
    const yaw = Number(b.yaw ?? 0);

    ctx.save();
    ctx.translate(wx * tilePx, wy * tilePx);
    ctx.rotate(yaw);

    // Cobblestone courtyard apron
    const cw = (fw + 0.52) * tilePx;
    const cd = (fd + 0.46) * tilePx;
    roundRectPath(ctx, -cw * 0.5, -cd * 0.5, cw, cd, tilePx * 0.14);
    ctx.fillStyle = '#c8c3b8';
    ctx.fill();
    ctx.strokeStyle = '#8b8579';
    ctx.lineWidth = tilePx * 0.03;
    ctx.stroke();

    // Cobble speckle dots
    for (let k = 0; k < 28; k++) {
      ctx.fillStyle = k % 2 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(92,88,80,0.22)';
      ctx.beginPath();
      ctx.arc((rand() - 0.5) * cw * 0.88, (rand() - 0.5) * cd * 0.88, tilePx * 0.022, 0, Math.PI * 2);
      ctx.fill();
    }

    // Lush rounded privet hedge border around sides & back
    const hw = cw * 0.5;
    const hd = cd * 0.5;
    const hedgeSegs = [
      [-hw, -hd, hw, -hd],
      [-hw, -hd, -hw, hd * 0.82],
      [hw, -hd, hw, hd * 0.82],
    ];
    for (const [x1, y1, x2, y2] of hedgeSegs) {
      ctx.strokeStyle = '#2d6a32';
      ctx.lineWidth = tilePx * 0.13;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = '#4ea148';
      ctx.lineWidth = tilePx * 0.085;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function paintCurvedRoads(ctx, bp, tilePx) {
  const rawSplines = Array.isArray(bp.roadSplines) ? bp.roadSplines : [];
  const roundabouts = Array.isArray(bp.roundabouts) ? bp.roundabouts : [];
  if (rawSplines.length === 0 && roundabouts.length === 0) return;

  const splines = rawSplines
    .map((s) => ({
      ...s,
      style: String(s.style || 'city').toLowerCase(),
      halfWidth: Number(s.halfWidth) || (s.style === 'highway' ? 0.44 : s.style === 'country' || s.style === 'sand_road' ? 0.28 : 0.34),
      sidewalkWidth:
        s.sidewalkWidth !== undefined
          ? Number(s.sidewalkWidth)
          : s.style === 'country' || s.style === 'sand_road'
            ? 0
            : s.style === 'highway'
              ? 0.08
              : 0.14,
      closed: Boolean(s.closed),
      isBridge: Boolean(s.isBridge),
      sampled: extractSplinePoints(s),
    }))
    .filter((s) => s.sampled.length >= 2);

  // Pass 1: ALL sidewalk / bridge-parapet / shoulder ribbons FIRST across every road spline
  for (const s of splines) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    traceSmoothPath(ctx, s.sampled, tilePx, s.closed);
    if (s.style === 'sand_road') {
      // Soft golden sandy road shoulder beneath timber guardrails
      ctx.strokeStyle = 'rgba(182, 148, 86, 0.78)';
      ctx.lineWidth = (s.halfWidth * 2 + 0.22) * tilePx;
      ctx.stroke();
      ctx.strokeStyle = '#d8bf86';
      ctx.lineWidth = (s.halfWidth * 2 + 0.12) * tilePx;
      ctx.stroke();
    } else if (s.style === 'country' || s.style === 'forest' || s.style === 'dirt') {
      ctx.strokeStyle = 'rgba(132, 118, 82, 0.72)';
      ctx.lineWidth = (s.halfWidth * 2 + 0.18) * tilePx;
      ctx.stroke();
    } else if (s.isBridge) {
      // Bridge outer deck drop shadow
      ctx.save();
      ctx.translate(tilePx * 0.05, tilePx * 0.07);
      ctx.strokeStyle = 'rgba(15, 28, 42, 0.34)';
      ctx.lineWidth = (s.halfWidth + s.sidewalkWidth) * 2 * tilePx;
      ctx.stroke();
      ctx.restore();

      ctx.strokeStyle = '#6f675b';
      ctx.lineWidth = (s.halfWidth + s.sidewalkWidth + 0.06) * 2 * tilePx;
      ctx.stroke();
      ctx.strokeStyle = '#ece3d0';
      ctx.lineWidth = (s.halfWidth + s.sidewalkWidth) * 2 * tilePx;
      ctx.stroke();
    } else {
      const totalSw = (s.halfWidth + Math.max(0.06, s.sidewalkWidth)) * 2 * tilePx;
      ctx.strokeStyle = '#8b8374';
      ctx.lineWidth = totalSw + tilePx * 0.04;
      ctx.stroke();
      ctx.strokeStyle = '#ebe3d3';
      ctx.lineWidth = totalSw;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Roundabout outer sidewalk curb bases (seamless with approaching road sidewalks)
  for (const rb of roundabouts) {
    const cx = Number(rb.wx ?? rb.cx ?? rb.x ?? 0) * tilePx;
    const cy = Number(rb.wy ?? rb.cy ?? rb.y ?? 0) * tilePx;
    const outerR = Number(rb.outerRadius ?? rb.radius ?? 0.92) * tilePx;
    const swW = Math.max(0.08, Number(rb.sidewalkWidth ?? 0.12)) * tilePx;
    ctx.save();
    ctx.fillStyle = '#8b8374';
    ctx.beginPath();
    ctx.arc(cx, cy, outerR + swW + tilePx * 0.02, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ebe3d3';
    ctx.beginPath();
    ctx.arc(cx, cy, outerR + swW, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Pass 2: ALL clean asphalt / sand road ribbons directly on top (ZERO dark round junction circles!)
  for (const s of splines) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    traceSmoothPath(ctx, s.sampled, tilePx, s.closed);
    if (s.style === 'highway' || s.style === 'autobahn') {
      ctx.strokeStyle = '#475263';
    } else if (s.style === 'sand_road') {
      ctx.strokeStyle = '#e5cf9c';
    } else if (s.style === 'country' || s.style === 'forest' || s.style === 'dirt') {
      ctx.strokeStyle = '#8b7960';
    } else {
      ctx.strokeStyle = '#546072';
    }
    ctx.lineWidth = s.halfWidth * 2 * tilePx;
    ctx.stroke();
    ctx.restore();
  }

  // Roundabout seamless asphalt lane rings
  for (const rb of roundabouts) {
    const cx = Number(rb.wx ?? rb.cx ?? rb.x ?? 0) * tilePx;
    const cy = Number(rb.wy ?? rb.cy ?? rb.y ?? 0) * tilePx;
    const outerR = Number(rb.outerRadius ?? rb.radius ?? 0.92) * tilePx;
    ctx.save();
    ctx.fillStyle = '#546072';
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Pass 3: Edge lane lines, wooden guardrails on sand_road & dashed curved centerlines
  for (const s of splines) {
    if (s.style === 'sand_road') {
      // Subtle sandy wheel tracks
      ctx.save();
      ctx.beginPath();
      traceSmoothPath(ctx, s.sampled, tilePx, s.closed);
      ctx.strokeStyle = 'rgba(196, 158, 94, 0.42)';
      ctx.lineWidth = s.halfWidth * 1.05 * tilePx;
      ctx.setLineDash([tilePx * 0.28, tilePx * 0.2]);
      ctx.stroke();
      ctx.restore();

      // Wooden guardrail edges (#946234) along both sides of the sand road
      const pts = s.sampled;
      const offset = (s.halfWidth + 0.06) * tilePx;
      for (const side of [-1, 1]) {
        const railPts = [];
        for (let i = 0; i < pts.length; i++) {
          const pPrev = pts[Math.max(0, i - 1)];
          const pNext = pts[Math.min(pts.length - 1, i + 1)];
          const dx = pNext.x - pPrev.x;
          const dy = pNext.y - pPrev.y;
          const len = Math.hypot(dx, dy) || 1;
          railPts.push({
            x: pts[i].x + ((-dy / len) * offset * side) / tilePx,
            y: pts[i].y + ((dx / len) * offset * side) / tilePx,
          });
        }
        ctx.save();
        ctx.beginPath();
        traceSmoothPath(ctx, railPts, tilePx, s.closed);
        ctx.strokeStyle = '#5c3b1e';
        ctx.lineWidth = Math.max(4, tilePx * 0.068);
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.strokeStyle = '#946234';
        ctx.lineWidth = Math.max(2.5, tilePx * 0.044);
        ctx.stroke();

        // Timber guardrail posts
        const arc = buildArcLengthTable(railPts, s.closed);
        for (let d = 0; d <= arc.total; d += 0.42) {
          const sp = sampleAtDist(railPts, arc, d, s.closed);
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
      continue;
    }

    if (s.style === 'country' || s.style === 'forest' || s.style === 'dirt') {
      // Subtle twin gravel wheel tracks
      ctx.save();
      ctx.beginPath();
      traceSmoothPath(ctx, s.sampled, tilePx, s.closed);
      ctx.strokeStyle = 'rgba(215, 198, 166, 0.36)';
      ctx.lineWidth = s.halfWidth * 1.15 * tilePx;
      ctx.setLineDash([tilePx * 0.24, tilePx * 0.22]);
      ctx.stroke();
      ctx.restore();
      continue;
    }

    // Highway crisp white shoulder lines
    if (s.style === 'highway' || s.style === 'autobahn') {
      ctx.save();
      ctx.beginPath();
      traceSmoothPath(ctx, s.sampled, tilePx, s.closed);
      ctx.strokeStyle = 'rgba(241, 245, 249, 0.72)';
      ctx.lineWidth = s.halfWidth * 1.72 * tilePx;
      ctx.stroke();
      ctx.strokeStyle = '#475263';
      ctx.lineWidth = s.halfWidth * 1.60 * tilePx;
      ctx.stroke();
      ctx.restore();
    }

    // Center dashed stripe
    ctx.save();
    ctx.lineCap = 'butt';
    ctx.beginPath();
    traceSmoothPath(ctx, s.sampled, tilePx, s.closed);
    if (s.style === 'highway' || s.style === 'autobahn') {
      ctx.strokeStyle = '#fde68a';
      ctx.lineWidth = Math.max(2.5, tilePx * 0.036);
      ctx.setLineDash([tilePx * 0.32, tilePx * 0.26]);
    } else {
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.85)';
      ctx.lineWidth = Math.max(2, tilePx * 0.028);
      ctx.setLineDash([tilePx * 0.22, tilePx * 0.22]);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Roundabout dashed lane ring, pale stone curb ring, emerald grass center island & Algarve tiny palms
  for (const rb of roundabouts) {
    const cx = Number(rb.wx ?? rb.cx ?? rb.x ?? 0) * tilePx;
    const cy = Number(rb.wy ?? rb.cy ?? rb.y ?? 0) * tilePx;
    const outerR = Number(rb.outerRadius ?? rb.radius ?? 0.92) * tilePx;
    const innerR = Number(rb.innerRadius ?? rb.islandRadius ?? (outerR / tilePx) * 0.48) * tilePx;
    const id = String(rb.id || '').toLowerCase();
    const isAlgarveIsland =
      rb.hasPalm === true ||
      id.includes('west_roundabout') ||
      id.includes('east_roundabout') ||
      id.includes('algarve') ||
      (Number(rb.wy ?? rb.cy ?? rb.y ?? 0) > 15 && !id.includes('swm') && !id.includes('culdesac'));

    ctx.save();
    // Subtle circular dashed lane guide
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
    ctx.lineWidth = Math.max(1.8, tilePx * 0.024);
    ctx.setLineDash([tilePx * 0.16, tilePx * 0.16]);
    ctx.beginPath();
    ctx.arc(cx, cy, (outerR + innerR) * 0.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Pale stone curb ring
    ctx.fillStyle = '#8b8374';
    ctx.beginPath();
    ctx.arc(cx, cy, innerR + tilePx * 0.075, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ebe3d3';
    ctx.beginPath();
    ctx.arc(cx, cy, innerR + tilePx * 0.055, 0, Math.PI * 2);
    ctx.fill();

    // Emerald green grass center island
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

    // Tiny stylized palm on the two Algarve island roundabouts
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

  // Zebra crosswalks at detected road junctions (skipped on highways, dirt/sand roads, and inside roundabouts)
  const junctions = detectJunctions(splines);
  for (const jn of junctions) {
    if (jn.styleA === 'highway' && jn.styleB === 'highway') continue;
    if (jn.styleA === 'country' || jn.styleB === 'country') continue;
    if (jn.styleA === 'sand_road' || jn.styleB === 'sand_road') continue;
    if (jn.styleA === 'forest' || jn.styleB === 'forest' || jn.styleA === 'dirt' || jn.styleB === 'dirt') continue;
    const inRoundabout = roundabouts.some((rb) => {
      const rx = Number(rb.wx ?? rb.cx ?? rb.x ?? 0);
      const ry = Number(rb.wy ?? rb.cy ?? rb.y ?? 0);
      const rRad = Number(rb.outerRadius ?? rb.radius ?? 0.92) + 0.55;
      return Math.hypot(jn.x - rx, jn.y - ry) < rRad;
    });
    if (inRoundabout) continue;

    const distOff = (jn.halfWidth + 0.16) * tilePx;
    const stripeW = tilePx * 0.045;
    const stripeLen = tilePx * 0.16;
    const halfSpan = jn.halfWidth * 0.72 * tilePx;
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(jn.x * tilePx, jn.y * tilePx);
      ctx.rotate(jn.headingA);
      ctx.translate(dir * distOff, 0);
      ctx.fillStyle = 'rgba(248, 250, 252, 0.86)';
      for (let y = -halfSpan; y <= halfSpan; y += stripeW * 2.1) {
        ctx.fillRect(-stripeLen * 0.5, y - stripeW * 0.5, stripeLen, stripeW);
      }
      ctx.restore();
    }
  }

  // Ornate stone bridge parapets on bridge segments
  for (const s of splines) {
    if (!s.isBridge) continue;
    const pts = s.sampled;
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
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.strokeStyle = '#dfd2b8';
      ctx.lineWidth = tilePx * 0.06;
      ctx.stroke();

      // Stone balustrade posts
      const arc = buildArcLengthTable(railPts, false);
      const step = 0.55;
      for (let d = 0; d <= arc.total; d += step) {
        const sp = sampleAtDist(railPts, arc, d, false);
        ctx.fillStyle = '#f3ead6';
        ctx.strokeStyle = '#5c5243';
        ctx.lineWidth = Math.max(1.5, tilePx * 0.018);
        ctx.beginPath();
        ctx.arc(sp.x * tilePx, sp.y * tilePx, tilePx * 0.052, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}

function paintBuildingAprons(ctx, bp, tilePx) {
  const aprons = Array.isArray(bp.buildingAprons) ? bp.buildingAprons : [];
  for (const a of aprons) {
    if (!a) continue;
    const polys = extractPolyArray(a.points ?? a.polygon);
    ctx.save();
    if (polys.length > 0) {
      ctx.beginPath();
      traceSmoothPath(ctx, polys[0], tilePx, true);
      ctx.fillStyle = '#e8e0ce';
      ctx.fill();
      ctx.strokeStyle = '#b0a48e';
      ctx.lineWidth = Math.max(1.4, tilePx * 0.02);
      ctx.stroke();
    } else if (
      Number.isFinite(Number(a.x1)) &&
      Number.isFinite(Number(a.y1)) &&
      Number.isFinite(Number(a.x2)) &&
      Number.isFinite(Number(a.y2))
    ) {
      const rx = Math.min(Number(a.x1), Number(a.x2)) * tilePx;
      const ry = Math.min(Number(a.y1), Number(a.y2)) * tilePx;
      const rw = Math.max(tilePx * 0.14, Math.abs(Number(a.x2) - Number(a.x1)) * tilePx);
      const rd = Math.max(tilePx * 0.14, Math.abs(Number(a.y2) - Number(a.y1)) * tilePx);
      roundRectPath(ctx, rx, ry, rw, rd, tilePx * 0.04);
      ctx.fillStyle = '#e8e0ce';
      ctx.fill();
      ctx.strokeStyle = '#b0a48e';
      ctx.lineWidth = Math.max(1.4, tilePx * 0.02);
      ctx.stroke();
    } else {
      const cx = Number(a.wx ?? a.cx ?? a.x ?? 0) * tilePx;
      const cy = Number(a.wy ?? a.cy ?? a.y ?? 0) * tilePx;
      const rw = Number(a.width ?? a.w ?? a.footprintW ?? 0.85) * tilePx;
      const rd = Number(a.depth ?? a.height ?? a.d ?? a.h ?? a.footprintD ?? 0.55) * tilePx;
      const yaw = Number(a.yaw ?? a.rotation ?? 0);
      ctx.translate(cx, cy);
      ctx.rotate(-yaw);
      roundRectPath(ctx, -rw * 0.5, -rd * 0.5, rw, rd, tilePx * 0.04);
      ctx.fillStyle = '#e8e0ce';
      ctx.fill();
      ctx.strokeStyle = '#b0a48e';
      ctx.lineWidth = Math.max(1.4, tilePx * 0.02);
      ctx.stroke();
    }
    ctx.restore();

    // Neat flat doorstep mat at (a.doorX, a.doorY)
    const dx = Number(a.doorX);
    const dy = Number(a.doorY);
    if (Number.isFinite(dx) && Number.isFinite(dy)) {
      const yaw = Number(a.yaw ?? a.rotation ?? 0);
      const mw = tilePx * 0.22;
      const md = tilePx * 0.12;
      ctx.save();
      ctx.translate(dx * tilePx, dy * tilePx);
      ctx.rotate(-yaw);
      roundRectPath(ctx, -mw * 0.5, -md * 0.5, mw, md, Math.max(2, tilePx * 0.02));
      ctx.fillStyle = '#6c5a46';
      ctx.fill();
      ctx.strokeStyle = '#3f3327';
      ctx.lineWidth = Math.max(1.2, tilePx * 0.014);
      ctx.stroke();
      // Subtle woven mat stripe
      ctx.fillStyle = '#9c8669';
      ctx.fillRect(-mw * 0.34, -md * 0.2, mw * 0.68, md * 0.4);
      ctx.restore();
    }
  }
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
  for (const c of crossings) {
    if (!c) continue;
    const cx = Number(c.wx ?? c.cx ?? c.x ?? 0) * tilePx;
    const cy = Number(c.wy ?? c.cy ?? c.y ?? 0) * tilePx;
    const sz = Number(c.size ?? c.width ?? 0.56) * tilePx;
    const hs = sz * 0.5;
    const yaw = Number(c.yaw ?? c.angle ?? 0);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(yaw);

    // Crisp white square crossing pad
    roundRectPath(ctx, -hs, -hs, sz, sz, Math.max(3, tilePx * 0.035));
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = Math.max(2, tilePx * 0.025);
    ctx.stroke();

    // Subtle recessed rail grooves
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.35)';
    ctx.lineWidth = Math.max(1.5, tilePx * 0.02);
    ctx.beginPath();
    ctx.moveTo(-hs + 3, -tilePx * 0.068);
    ctx.lineTo(hs - 3, -tilePx * 0.068);
    ctx.moveTo(-hs + 3, tilePx * 0.068);
    ctx.lineTo(hs - 3, tilePx * 0.068);
    ctx.stroke();

    // Bold red St. Andrew's cross (Andreaskreuz) with crisp white halo
    const xr = sz * 0.3;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(5, tilePx * 0.075);
    ctx.beginPath();
    ctx.moveTo(-xr, -xr);
    ctx.lineTo(xr, xr);
    ctx.moveTo(-xr, xr);
    ctx.lineTo(xr, -xr);
    ctx.stroke();

    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = Math.max(3, tilePx * 0.044);
    ctx.beginPath();
    ctx.moveTo(-xr, -xr);
    ctx.lineTo(xr, xr);
    ctx.moveTo(-xr, xr);
    ctx.lineTo(xr, -xr);
    ctx.stroke();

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

    // Mooring bollards
    for (const bx of [-wid * 0.42, wid * 0.42]) {
      for (const by of [-len * 0.44, 0, len * 0.44]) {
        ctx.fillStyle = '#633c1b';
        ctx.strokeStyle = '#2d1a0a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(bx, by, tilePx * 0.042, 0, Math.PI * 2);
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
      // Bavarian alpine cabin w/ timber deck & golden star emblem
      ctx.fillStyle = 'rgba(15, 23, 35, 0.35)';
      roundRectPath(ctx, -w * 0.52 + 10, -d * 0.52 + 12, w * 1.04, d * 1.04, 8);
      ctx.fill();
      drawPitchedRoof(ctx, w, d, '#1e3a8a', 'x', '#0f172a');
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(0, 0, tilePx * 0.13, 0, Math.PI * 2);
      ctx.fill();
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
    drawLabelPill(ctx, lm.shortName || lm.name, Math.max(w, d) * 0.58 + 8, tilePx, '#fde68a');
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
      paintCoastalBeachAndOcean(ctx, bp, W, H, tilePx, rand);
      paintInlandWater(ctx, bp, tilePx, rand);
      paintParksAndPaths(ctx, bp, tilePx, rand);
      paintCurvedRoads(ctx, bp, tilePx);
      paintBuildingAprons(ctx, bp, tilePx);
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
