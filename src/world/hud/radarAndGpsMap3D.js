// Project Love Fighter v3.5.0 — Live Rotating 3D-Chase Radar & GPS Minimap HUD
// Renders a crisp 2x high-DPI vector base map directly from `worldBlueprint` inside
// a Neo-Retro Pop-Art / Palworld glass bezel with Heading-Up / North-Up rotation,
// translucent 3D camera FOV cone, cyan spline GPS route, clamped off-screen chevron,
// district pill, distance readout, and click-to-open full GPS overlay.

const RADAR_SIZE = 196;
const RADAR_CENTER = RADAR_SIZE * 0.5;
const RADAR_RADIUS = 86;
const DPR = 2;
const DEFAULT_ZOOM_RADIUS_TILES = 8.4; // world tiles visible from center to rim
const METERS_PER_TILE = 18; // thematic urban scale for distance pill (e.g. 23 tiles ~ 414 m)

const DEFAULT_REGIONS = [
  { label: 'Heidelberg', xMin: 0, xMax: 6.5, yMin: 0, yMax: 5.5 },
  { label: 'Olympiapark', xMin: 6.5, xMax: 13.5, yMin: 0, yMax: 4.5 },
  { label: 'München · Schwabing', xMin: 13.5, xMax: 21.5, yMin: 0, yMax: 6.5 },
  { label: 'München · Isarauen', xMin: 19.5, xMax: 24.5, yMin: 0, yMax: 15.0 },
  { label: 'München · Westpark', xMin: 0, xMax: 9.5, yMin: 5.5, yMax: 14.5 },
  { label: 'München · Sendling', xMin: 9.5, xMax: 19.5, yMin: 6.5, yMax: 14.8 },
  { label: 'Bayerischer Wald', xMin: 27.5, xMax: 38.5, yMin: 0, yMax: 11.5 },
  { label: 'München · Ost', xMin: 23.0, xMax: 30.0, yMin: 4.0, yMax: 14.5 },
  { label: 'Praia do Barranco', xMin: 0, xMax: 38.5, yMin: 17.5, yMax: 24.5 },
  { label: 'Atlantik · Brücke', xMin: 0, xMax: 38.5, yMin: 14.5, yMax: 17.5 },
];

const DEFAULT_WATER_PONDS = [
  { cx: 10.6, cy: 2.0, rx: 1.55, ry: 0.72, rot: -0.18, label: 'Olympiasee' },
  { cx: 5.2, cy: 9.5, rx: 1.25, ry: 0.62, rot: 0.22, label: 'Westparksee' },
];

const DEFAULT_ISAR_POINTS = [
  [24.4, -0.5],
  [23.2, 2.2],
  [22.3, 4.9],
  [21.6, 7.6],
  [20.8, 10.3],
  [20.1, 13.0],
  [19.8, 15.4],
];

const DEFAULT_RAIL_POINTS = [
  [-0.5, 5.5],
  [6.0, 5.5],
  [11.5, 5.6],
  [16.2, 6.2],
  [20.4, 7.8],
  [25.6, 10.5],
  [31.0, 12.1],
  [38.5, 12.1],
];

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function normalizeAngleDiff(target, current) {
  let d = target - current;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function readPoint(pt) {
  if (!pt) return null;
  if (Array.isArray(pt) && pt.length >= 2) {
    const x = Number(pt[0]);
    const y = Number(pt[1]);
    return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
  }
  const x = Number.isFinite(pt.wx)
    ? pt.wx
    : Number.isFinite(pt.x)
      ? pt.x
      : Number.isFinite(pt.tileX)
        ? pt.tileX + 0.5
        : Number.isFinite(pt.cx)
          ? pt.cx
          : NaN;
  const y = Number.isFinite(pt.wy)
    ? pt.wy
    : Number.isFinite(pt.z) && !Number.isFinite(pt.y)
      ? pt.z
      : Number.isFinite(pt.y)
        ? pt.y
        : Number.isFinite(pt.tileY)
          ? pt.tileY + 0.5
          : Number.isFinite(pt.cy)
            ? pt.cy
            : NaN;
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

function sampleCatmullRom(points, segmentsPerSpan = 8) {
  if (!Array.isArray(points) || points.length < 2) return points || [];
  if (points.length === 2) return points;
  const out = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    for (let s = 0; s < segmentsPerSpan; s++) {
      const t = s / segmentsPerSpan;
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
  out.push(points[points.length - 1]);
  return out;
}

function tracePolyline(ctx, pts, scaleX, scaleY) {
  if (!pts || pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x * scaleX, pts[0].y * scaleY);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x * scaleX, pts[i].y * scaleY);
  }
}

function tracePolygon(ctx, pts, scaleX, scaleY) {
  if (!pts || pts.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x * scaleX, pts[0].y * scaleY);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x * scaleX, pts[i].y * scaleY);
  }
  ctx.closePath();
}

function normalizePointsList(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (let i = 0; i < raw.length; i++) {
    const p = readPoint(raw[i]);
    if (p) out.push(p);
  }
  return out;
}

function extractBlueprintDims(bp) {
  const grid = Array.isArray(bp?.grid)
    ? bp.grid
    : Array.isArray(bp?.mapGrid)
      ? bp.mapGrid
      : Array.isArray(bp?.asciiGrid)
        ? bp.asciiGrid
        : null;
  const gridH = grid?.length || 0;
  const gridW = gridH > 0 ? String(grid[0] || '').length : 0;

  const w = Number(
    bp?.dimensions?.width ??
      bp?.bounds?.width ??
      bp?.width ??
      bp?.cols ??
      (gridW > 0 ? gridW : 38),
  );
  const h = Number(
    bp?.dimensions?.height ??
      bp?.bounds?.height ??
      bp?.height ??
      bp?.rows ??
      (gridH > 0 ? gridH : 24),
  );
  const tileSize = Number(bp?.dimensions?.tileSize ?? bp?.tileSize ?? 1);
  return {
    width: Number.isFinite(w) && w > 0 ? w : 38,
    height: Number.isFinite(h) && h > 0 ? h : 24,
    tileSize: Number.isFinite(tileSize) && tileSize > 0 ? tileSize : 1,
    grid,
  };
}

function getRawCell(grid, x, y) {
  if (!grid || y < 0 || y >= grid.length) return '';
  const row = grid[y];
  if (typeof row === 'string') return row[x] || '';
  if (Array.isArray(row)) return row[x] || '';
  return '';
}

function classifyBuildingKind(b) {
  const hay = `${b?.category || ''} ${b?.kind || ''} ${b?.type || ''} ${b?.id || ''} ${b?.name || ''} ${b?.role || ''}`.toLowerCase();
  if (/boss|endboss|arena|kampf|dojo|trump|nazi|afd|blood|gang|hq/.test(hay)) return 'boss';
  if (/airport|flughafen|flight|plane|heli|u-?bahn|subway|sbahn|station|bahnhof|transit/.test(hay)) return 'transit';
  return 'landmark';
}

function isPointInRegion(wx, wy, reg) {
  if (!reg) return false;
  if (Array.isArray(reg.polygon) && reg.polygon.length >= 3) {
    let inside = false;
    const pts = reg.polygon;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const pi = readPoint(pts[i]);
      const pj = readPoint(pts[j]);
      if (!pi || !pj) continue;
      const intersect = pi.y > wy !== pj.y > wy && wx < ((pj.x - pi.x) * (wy - pi.y)) / (pj.y - pi.y + 1e-9) + pi.x;
      if (intersect) inside = !inside;
    }
    return inside;
  }
  const hasBounds =
    Number.isFinite(Number(reg.xMin ?? reg.bounds?.xMin)) ||
    Number.isFinite(Number(reg.xMax ?? reg.bounds?.xMax)) ||
    Number.isFinite(Number(reg.yMin ?? reg.bounds?.yMin)) ||
    Number.isFinite(Number(reg.yMax ?? reg.bounds?.yMax));
  if (!hasBounds) return false;
  const xMin = Number(reg.xMin ?? reg.bounds?.xMin ?? -Infinity);
  const xMax = Number(reg.xMax ?? reg.bounds?.xMax ?? Infinity);
  const yMin = Number(reg.yMin ?? reg.bounds?.yMin ?? -Infinity);
  const yMax = Number(reg.yMax ?? reg.bounds?.yMax ?? Infinity);
  return wx >= xMin && wx <= xMax && wy >= yMin && wy <= yMax;
}

function resolveRegionLabel(wx, wy, bp) {
  const bpRegions = bp?.regions || bp?.districts;
  if (Array.isArray(bpRegions)) {
    for (let i = 0; i < bpRegions.length; i++) {
      const reg = bpRegions[i];
      if (reg && isPointInRegion(wx, wy, reg)) {
        return reg.label || reg.name || '';
      }
    }
  } else if (bpRegions && typeof bpRegions === 'object') {
    // Check specific districts before broad "munich"
    const entries = Object.entries(bpRegions).sort(([a], [b]) => (a === 'munich' ? 1 : b === 'munich' ? -1 : 0));
    for (let i = 0; i < entries.length; i++) {
      const [, reg] = entries[i];
      if (reg && isPointInRegion(wx, wy, reg)) {
        const lbl = reg.label || reg.name || '';
        if (lbl && lbl !== 'München') return lbl;
      }
    }
  }
  for (let i = 0; i < DEFAULT_REGIONS.length; i++) {
    const reg = DEFAULT_REGIONS[i];
    if (isPointInRegion(wx, wy, reg)) return reg.label;
  }
  return 'München';
}

function buildBaseMapCanvas(bp) {
  const dims = extractBlueprintDims(bp);
  const worldW = dims.width;
  const worldH = dims.height;
  // High-DPI vector base canvas: 2x over pixel-per-tile target for razor-sharp zoomed rotation
  const pxPerTile = Math.max(20, Math.min(34, Math.round(960 / Math.max(worldW, worldH))));
  const canvasW = Math.round(worldW * pxPerTile);
  const canvasH = Math.round(worldH * pxPerTile);

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { canvas, worldW, worldH, pxPerTile };

  const sx = pxPerTile;
  const sy = pxPerTile;

  // 1. Base landmass (warm Bavarian meadow / urban grass)
  const landGrad = ctx.createLinearGradient(0, 0, canvasW * 0.4, canvasH);
  landGrad.addColorStop(0, '#1e3a2f');
  landGrad.addColorStop(0.58, '#234234');
  landGrad.addColorStop(1, '#1b3532');
  ctx.fillStyle = landGrad;
  ctx.fillRect(0, 0, canvasW, canvasH);

  // Subtle city ground tone inside Munich core
  ctx.fillStyle = 'rgba(51, 65, 85, 0.38)';
  ctx.beginPath();
  ctx.roundRect(2.2 * sx, 1.0 * sy, Math.max(10, worldW - 8.5) * sx, Math.min(13.5, worldH * 0.58) * sy, 1.2 * sx);
  ctx.fill();

  // Subtle topo grid hint
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx <= worldW; gx += 4) {
    ctx.beginPath();
    ctx.moveTo(gx * sx, 0);
    ctx.lineTo(gx * sx, canvasH);
    ctx.stroke();
  }
  for (let gy = 0; gy <= worldH; gy += 4) {
    ctx.beginPath();
    ctx.moveTo(0, gy * sy);
    ctx.lineTo(canvasW, gy * sy);
    ctx.stroke();
  }

  // 2. Lush green park polygons & forests from blueprint (or organic defaults)
  const parks = bp?.parks || bp?.parkPolygons || bp?.greenZones || bp?.meadows;
  const forests = bp?.forests || bp?.forestPolygons;
  if (Array.isArray(parks) && parks.length > 0) {
    for (let i = 0; i < parks.length; i++) {
      const pk = parks[i];
      const pts = normalizePointsList(pk?.polygon || pk?.points || pk);
      if (pts.length >= 3) {
        tracePolygon(ctx, pts, sx, sy);
        ctx.fillStyle = pk?.kind === 'forest' ? '#14532d' : '#1f6f4a';
        ctx.fill();
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.32)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else if (Number.isFinite(pk?.cx) && Number.isFinite(pk?.cy)) {
        ctx.beginPath();
        ctx.ellipse(pk.cx * sx, pk.cy * sy, (pk.rx || 2.5) * sx, (pk.ry || 1.8) * sy, pk.rot || 0, 0, Math.PI * 2);
        ctx.fillStyle = '#1f6f4a';
        ctx.fill();
      }
      const pPaths = pk?.paths || pk?.trails;
      if (Array.isArray(pPaths)) {
        ctx.strokeStyle = 'rgba(226, 209, 170, 0.45)';
        ctx.lineWidth = Math.max(1.8, sx * 0.08);
        ctx.lineCap = 'round';
        for (const pth of pPaths) {
          const pathPts = sampleCatmullRom(normalizePointsList(pth?.points || pth), 6);
          if (pathPts.length >= 2) {
            tracePolyline(ctx, pathPts, sx, sy);
            ctx.stroke();
          }
        }
      }
    }
  } else {
    // Organic park blobs derived from classic Munich/Heidelberg/Wald geography
    const defaultParks = [
      { cx: 10.6, cy: 2.1, rx: 4.1, ry: 2.2, rot: -0.06, color: '#1d6b46' }, // Olympiapark
      { cx: 4.5, cy: 9.6, rx: 3.3, ry: 3.6, rot: 0.12, color: '#1b6441' }, // Westpark
      { cx: 21.8, cy: 7.4, rx: 3.1, ry: 6.8, rot: 0.09, color: '#1b6b45' }, // Isarauen / Englischer Garten
      { cx: 33.4, cy: 4.6, rx: 4.8, ry: 4.4, rot: -0.14, color: '#14532d' }, // Bayerischer Wald
      { cx: 2.3, cy: 2.2, rx: 3.0, ry: 2.2, rot: 0.1, color: '#14532d' }, // Heidelberg woods
    ];
    for (const pk of defaultParks) {
      ctx.beginPath();
      ctx.ellipse(pk.cx * sx, pk.cy * sy, pk.rx * sx, pk.ry * sy, pk.rot, 0, Math.PI * 2);
      ctx.fillStyle = pk.color;
      ctx.fill();
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    // Curved park trails
    ctx.strokeStyle = 'rgba(226, 209, 170, 0.36)';
    ctx.lineWidth = Math.max(1.8, sx * 0.07);
    ctx.lineCap = 'round';
    const trails = [
      [{ x: 7.2, y: 2.7 }, { x: 10.4, y: 1.4 }, { x: 13.7, y: 2.2 }],
      [{ x: 2.5, y: 8.6 }, { x: 4.9, y: 10.5 }, { x: 6.8, y: 8.8 }],
      [{ x: 21.1, y: 1.5 }, { x: 20.6, y: 6.5 }, { x: 19.7, y: 12.2 }],
    ];
    for (const tr of trails) {
      tracePolyline(ctx, sampleCatmullRom(tr, 8), sx, sy);
      ctx.stroke();
    }
  }

  if (Array.isArray(forests)) {
    for (const fo of forests) {
      const pts = normalizePointsList(fo?.polygon || fo?.points || fo);
      if (pts.length >= 3) {
        tracePolygon(ctx, pts, sx, sy);
        ctx.fillStyle = '#14532d';
        ctx.fill();
      }
    }
  }

  // Standalone park paths
  const parkPaths = bp?.parkPaths || bp?.paths || bp?.trails;
  if (Array.isArray(parkPaths)) {
    ctx.strokeStyle = 'rgba(226, 209, 170, 0.42)';
    ctx.lineWidth = Math.max(1.8, sx * 0.07);
    ctx.lineCap = 'round';
    for (const pth of parkPaths) {
      const pts = sampleCatmullRom(normalizePointsList(pth?.points || pth), 6);
      if (pts.length >= 2) {
        tracePolyline(ctx, pts, sx, sy);
        ctx.stroke();
      }
    }
  }

  // 3. Grid-derived park/sand/water soft hints when blueprint provides ASCII grid
  if (dims.grid && dims.grid.length > 0) {
    for (let gy = 0; gy < worldH; gy++) {
      for (let gx = 0; gx < worldW; gx++) {
        const ch = getRawCell(dims.grid, gx, gy);
        if (ch === '^') {
          ctx.fillStyle = 'rgba(15, 76, 46, 0.48)';
          ctx.beginPath();
          ctx.arc((gx + 0.5) * sx, (gy + 0.5) * sy, sx * 0.72, 0, Math.PI * 2);
          ctx.fill();
        } else if (ch === '~' && gy < 15) {
          ctx.fillStyle = 'rgba(14, 165, 233, 0.34)';
          ctx.beginPath();
          ctx.arc((gx + 0.5) * sx, (gy + 0.5) * sy, sx * 0.65, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // 4. Turquoise sea + smooth golden crescent beach (Praia do Barranco)
  const beaches = bp?.beaches || bp?.beachPolygons || bp?.sandZones;
  const seaPolys = bp?.seaPolygons || bp?.waterPolygons || bp?.ocean;
  const hasExplicitSea = Array.isArray(seaPolys) && seaPolys.length > 0;
  const hasExplicitBeach = Array.isArray(beaches) && beaches.length > 0;

  if (hasExplicitSea) {
    for (const poly of seaPolys) {
      const pts = normalizePointsList(poly?.polygon || poly?.points || poly);
      if (pts.length >= 3) {
        tracePolygon(ctx, pts, sx, sy);
        const wGrad = ctx.createLinearGradient(0, 14 * sy, 0, canvasH);
        wGrad.addColorStop(0, '#0ea5e9');
        wGrad.addColorStop(0.55, '#06b6d4');
        wGrad.addColorStop(1, '#0369a1');
        ctx.fillStyle = wGrad;
        ctx.fill();
      }
    }
  } else {
    // Open turquoise Atlantic bay separating mainland and Algarve crescent
    const seaGrad = ctx.createLinearGradient(0, 14.3 * sy, 0, canvasH);
    seaGrad.addColorStop(0, '#0284c7');
    seaGrad.addColorStop(0.32, '#06b6d4');
    seaGrad.addColorStop(0.75, '#0891b2');
    seaGrad.addColorStop(1, '#075985');
    ctx.fillStyle = seaGrad;
    ctx.beginPath();
    ctx.moveTo(0, 14.6 * sy);
    ctx.bezierCurveTo(10 * sx, 14.1 * sy, 23 * sx, 14.4 * sy, 31.8 * sx, 13.4 * sy);
    ctx.quadraticCurveTo(35.8 * sx, 12.1 * sy, worldW * sx, 9.8 * sy);
    ctx.lineTo(worldW * sx, canvasH);
    ctx.lineTo(0, canvasH);
    ctx.closePath();
    ctx.fill();

    // Subtle shimmering shallow-water contour bands
    ctx.strokeStyle = 'rgba(165, 243, 252, 0.28)';
    ctx.lineWidth = Math.max(1.5, sx * 0.14);
    ctx.beginPath();
    ctx.moveTo(0, 15.0 * sy);
    ctx.bezierCurveTo(10 * sx, 14.6 * sy, 23 * sx, 14.9 * sy, 32.0 * sx, 13.8 * sy);
    ctx.stroke();
  }

  if (hasExplicitBeach) {
    for (const b of beaches) {
      const pts = normalizePointsList(b?.polygon || b?.points || b);
      if (pts.length >= 3) {
        tracePolygon(ctx, pts, sx, sy);
        const sGrad = ctx.createLinearGradient(0, 17 * sy, 0, 22.5 * sy);
        sGrad.addColorStop(0, '#fde68a');
        sGrad.addColorStop(0.65, '#f5d07a');
        sGrad.addColorStop(1, '#d4a853');
        ctx.fillStyle = sGrad;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 251, 235, 0.65)';
        ctx.lineWidth = Math.max(2, sx * 0.12);
        ctx.stroke();
      }
    }
  } else {
    // Open smooth golden sandy crescent beach — Praia do Barranco
    const beachGrad = ctx.createLinearGradient(0, 17.6 * sy, 0, 22.4 * sy);
    beachGrad.addColorStop(0, '#fef08a');
    beachGrad.addColorStop(0.45, '#f6d378');
    beachGrad.addColorStop(1, '#d9aa4d');
    ctx.fillStyle = beachGrad;
    ctx.beginPath();
    ctx.moveTo(2.4 * sx, 19.6 * sy);
    ctx.bezierCurveTo(8.5 * sx, 17.65 * sy, 29.5 * sx, 17.65 * sy, 35.6 * sx, 19.5 * sy);
    ctx.bezierCurveTo(36.4 * sx, 20.8 * sy, 33.0 * sx, 22.15 * sy, 19.0 * sx, 22.05 * sy);
    ctx.bezierCurveTo(6.0 * sx, 22.15 * sy, 1.8 * sx, 20.9 * sy, 2.4 * sx, 19.6 * sy);
    ctx.closePath();
    ctx.fill();

    // Surf foam rim along shoreline
    ctx.strokeStyle = 'rgba(240, 249, 255, 0.72)';
    ctx.lineWidth = Math.max(2, sx * 0.11);
    ctx.beginPath();
    ctx.moveTo(2.5 * sx, 19.65 * sy);
    ctx.bezierCurveTo(8.6 * sx, 17.7 * sy, 29.4 * sx, 17.7 * sy, 35.5 * sx, 19.55 * sy);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(34.6 * sx, 20.9 * sy);
    ctx.bezierCurveTo(28.0 * sx, 22.25 * sy, 10.0 * sx, 22.25 * sy, 3.2 * sx, 20.95 * sy);
    ctx.stroke();
  }

  // 5. Curved Isar river
  const rivers = bp?.rivers || (bp?.river ? [bp.river] : null) || (bp?.isar ? [bp.isar] : null);
  const drawRiverCurve = (rawPts, widthTiles = 1.45) => {
    const sm = sampleCatmullRom(rawPts, 10);
    if (sm.length < 2) return;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // River gravel bank
    tracePolyline(ctx, sm, sx, sy);
    ctx.strokeStyle = 'rgba(226, 209, 170, 0.42)';
    ctx.lineWidth = (widthTiles + 0.48) * sx;
    ctx.stroke();
    // Main turquoise river channel
    tracePolyline(ctx, sm, sx, sy);
    ctx.strokeStyle = '#0ea5e9';
    ctx.lineWidth = widthTiles * sx;
    ctx.stroke();
    // Bright glacial inner highlight
    tracePolyline(ctx, sm, sx, sy);
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
    ctx.lineWidth = widthTiles * 0.36 * sx;
    ctx.stroke();
  };

  if (Array.isArray(rivers) && rivers.length > 0) {
    for (const rv of rivers) {
      const pts = normalizePointsList(rv?.points || rv?.waypoints || rv?.spline || rv);
      if (pts.length >= 2) drawRiverCurve(pts, Number(rv?.width || 1.4));
    }
  } else {
    drawRiverCurve(
      DEFAULT_ISAR_POINTS.map(([x, y]) => ({ x, y })),
      1.35,
    );
  }

  // 6. Olympiasee & Westpark pond (and any blueprint lakes/ponds)
  const lakes = bp?.lakes || bp?.ponds || DEFAULT_WATER_PONDS;
  if (Array.isArray(lakes)) {
    for (const lk of lakes) {
      const poly = normalizePointsList(lk?.polygon || lk?.points);
      if (poly.length >= 3) {
        tracePolygon(ctx, poly, sx, sy);
      } else {
        const c = readPoint(lk);
        if (!c) continue;
        ctx.beginPath();
        ctx.ellipse(c.x * sx, c.y * sy, (lk.rx || 1.2) * sx, (lk.ry || 0.65) * sy, lk.rot || 0, 0, Math.PI * 2);
      }
      ctx.fillStyle = '#06b6d4';
      ctx.fill();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.72)';
      ctx.lineWidth = Math.max(1.5, sx * 0.08);
      ctx.stroke();
    }
  }

  // 7. Smooth Catmull-Rom road splines & highways
  const roads = bp?.roads || bp?.roadSplines || bp?.streets;
  const drawRoadSpline = (rawPts, widthTiles = 0.62, isHighway = false) => {
    const sm = sampleCatmullRom(rawPts, 8);
    if (sm.length < 2) return;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Sidewalk / border halo
    tracePolyline(ctx, sm, sx, sy);
    ctx.strokeStyle = isHighway ? '#0f172a' : 'rgba(15, 23, 42, 0.85)';
    ctx.lineWidth = (widthTiles + 0.22) * sx;
    ctx.stroke();
    // Asphalt body
    tracePolyline(ctx, sm, sx, sy);
    ctx.strokeStyle = isHighway ? '#475569' : '#334155';
    ctx.lineWidth = widthTiles * sx;
    ctx.stroke();
    // Crisp dashed lane divider
    if (isHighway || widthTiles >= 0.55) {
      ctx.save();
      ctx.setLineDash([Math.max(3, sx * 0.25), Math.max(3, sx * 0.24)]);
      tracePolyline(ctx, sm, sx, sy);
      ctx.strokeStyle = isHighway ? 'rgba(253, 224, 71, 0.68)' : 'rgba(226, 232, 240, 0.42)';
      ctx.lineWidth = Math.max(1, sx * 0.045);
      ctx.stroke();
      ctx.restore();
    }
  };

  if (Array.isArray(roads) && roads.length > 0) {
    for (const rd of roads) {
      const pts = normalizePointsList(rd?.points || rd?.waypoints || rd?.spline || rd);
      if (pts.length >= 2) {
        const isHwy = Boolean(rd?.isHighway || rd?.kind === 'highway' || rd?.tier === 'highway' || Number(rd?.width) >= 0.9);
        const widthT = Number(rd?.widthTiles ?? (isHwy ? 0.82 : 0.52));
        drawRoadSpline(pts, clamp(widthT, 0.28, 1.35), isHwy);
      }
    }
  } else if (dims.grid && dims.grid.length > 0) {
    // Draw connected smooth segments directly from grid '#' (roads) and 'H' (highways)
    const drawGridNetwork = (charTarget, widthT, isHwy) => {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      // Pass 1: halo, Pass 2: asphalt, Pass 3: centerline
      const passes = [
        { color: 'rgba(15, 23, 42, 0.88)', width: (widthT + 0.22) * sx, dash: null },
        { color: isHwy ? '#475569' : '#334155', width: widthT * sx, dash: null },
        { color: isHwy ? 'rgba(253, 224, 71, 0.55)' : 'rgba(226, 232, 240, 0.26)', width: Math.max(1, sx * 0.04), dash: [sx * 0.24, sx * 0.24] },
      ];
      for (const pass of passes) {
        ctx.save();
        ctx.strokeStyle = pass.color;
        ctx.lineWidth = pass.width;
        if (pass.dash) ctx.setLineDash(pass.dash);
        ctx.beginPath();
        for (let gy = 0; gy < worldH; gy++) {
          for (let gx = 0; gx < worldW; gx++) {
            const c = getRawCell(dims.grid, gx, gy);
            if (c !== charTarget) continue;
            const cx = (gx + 0.5) * sx;
            const cy = (gy + 0.5) * sy;
            const right = getRawCell(dims.grid, gx + 1, gy);
            const down = getRawCell(dims.grid, gx, gy + 1);
            const matches = (n) => n === charTarget || n === '=' || (charTarget === '#' && n === 'H');
            if (matches(right)) {
              ctx.moveTo(cx, cy);
              ctx.lineTo(cx + sx, cy);
            }
            if (matches(down)) {
              ctx.moveTo(cx, cy);
              ctx.lineTo(cx, cy + sy);
            }
          }
        }
        ctx.stroke();
        ctx.restore();
      }
    };
    drawGridNetwork('#', 0.44, false);
    drawGridNetwork('H', 0.68, true);
  }

  // 8. Bridges
  const bridges = bp?.bridges;
  const drawBridgeDeck = (p1, p2, widthT = 0.88) => {
    ctx.save();
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(p1.x * sx, p1.y * sy);
    ctx.lineTo(p2.x * sx, p2.y * sy);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = (widthT + 0.22) * sx;
    ctx.stroke();
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = widthT * sx;
    ctx.stroke();
    ctx.restore();
  };

  if (Array.isArray(bridges) && bridges.length > 0) {
    for (const br of bridges) {
      const pts = normalizePointsList(br?.points || [br?.from, br?.to]);
      if (pts.length >= 2) {
        drawBridgeDeck(pts[0], pts[pts.length - 1], Number(br?.widthTiles || 0.82));
      }
    }
  } else {
    // Classic sea bridges + Isar highway bridges
    drawBridgeDeck({ x: 5.5, y: 14.3 }, { x: 5.5, y: 18.6 }, 0.78);
    drawBridgeDeck({ x: 25.5, y: 14.3 }, { x: 25.5, y: 18.6 }, 0.78);
    drawBridgeDeck({ x: 20.8, y: 3.5 }, { x: 24.4, y: 3.5 }, 0.78);
    drawBridgeDeck({ x: 19.8, y: 7.5 }, { x: 23.4, y: 7.5 }, 0.72);
    drawBridgeDeck({ x: 18.8, y: 11.5 }, { x: 22.4, y: 11.5 }, 0.76);
  }

  // 9. S-Bahn rail line & [U] markers
  const railLines = bp?.railLines || bp?.sbahn || bp?.transitLines;
  const drawRail = (rawPts) => {
    const sm = sampleCatmullRom(rawPts, 8);
    if (sm.length < 2) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    tracePolyline(ctx, sm, sx, sy);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.75)';
    ctx.lineWidth = Math.max(3, sx * 0.19);
    ctx.stroke();
    ctx.setLineDash([Math.max(4, sx * 0.28), Math.max(3, sx * 0.22)]);
    tracePolyline(ctx, sm, sx, sy);
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = Math.max(1.6, sx * 0.09);
    ctx.stroke();
    ctx.restore();
  };

  if (Array.isArray(railLines) && railLines.length > 0) {
    for (const rl of railLines) {
      const pts = normalizePointsList(rl?.points || rl?.waypoints || rl);
      if (pts.length >= 2) drawRail(pts);
    }
  } else {
    drawRail(DEFAULT_RAIL_POINTS.map(([x, y]) => ({ x, y })));
  }

  // Subtle building footprints
  const buildings = bp?.specialBuildings || bp?.namedBuildings || bp?.buildings;
  if (Array.isArray(buildings)) {
    for (const b of buildings) {
      const p = readPoint(b);
      if (!p) continue;
      const bw = Number(b?.footprintW ?? b?.w ?? 0.92);
      const bh = Number(b?.footprintH ?? b?.h ?? 0.76);
      const kind = classifyBuildingKind(b);
      ctx.fillStyle =
        kind === 'boss'
          ? 'rgba(239, 68, 68, 0.34)'
          : kind === 'transit'
            ? 'rgba(34, 211, 238, 0.34)'
            : 'rgba(251, 191, 36, 0.26)';
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect((p.x - bw * 0.5) * sx, (p.y - bh * 0.5) * sy, bw * sx, bh * sy, Math.max(2, sx * 0.12));
      ctx.fill();
      ctx.stroke();
    }
  }

  // Residential house footprints (extra subtle)
  const houses = bp?.residentialHouses || bp?.houses;
  if (Array.isArray(houses)) {
    ctx.fillStyle = 'rgba(203, 213, 225, 0.18)';
    for (const h of houses) {
      const p = readPoint(h);
      if (!p) continue;
      ctx.fillRect((p.x - 0.32) * sx, (p.y - 0.28) * sy, 0.64 * sx, 0.56 * sy);
    }
  }

  // [U] Subway station badges baked crisply onto base map
  const stations = bp?.subwayStations || bp?.uBahn || [];
  const uPoints = normalizePointsList(stations);
  if (uPoints.length === 0 && dims.grid) {
    for (let gy = 0; gy < worldH; gy++) {
      for (let gx = 0; gx < worldW; gx++) {
        if (getRawCell(dims.grid, gx, gy) === 'U') {
          uPoints.push({ x: gx + 0.5, y: gy + 0.5 });
        }
      }
    }
  }
  for (const up of uPoints) {
    const ux = up.x * sx;
    const uy = up.y * sy;
    const size = Math.max(9, sx * 0.52);
    ctx.fillStyle = '#0284c7';
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(ux - size * 0.5, uy - size * 0.5, size, size, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.round(size * 0.72)}px "Space Grotesk", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('U', ux, uy + 0.5);
  }

  return { canvas, worldW, worldH, pxPerTile };
}

function normalizeGpsRoute(rawRoute) {
  if (!rawRoute) return { points: [], target: null, distanceMeters: null, targetLabel: '' };
  if (Array.isArray(rawRoute)) {
    const pts = normalizePointsList(rawRoute);
    return {
      points: pts,
      target: pts.length > 0 ? pts[pts.length - 1] : null,
      distanceMeters: null,
      targetLabel: '',
    };
  }
  const pts = normalizePointsList(rawRoute.points || rawRoute.path || rawRoute.waypoints || rawRoute.spline);
  const tgt = readPoint(rawRoute.target) || (pts.length > 0 ? pts[pts.length - 1] : null);
  return {
    points: pts,
    target: tgt,
    distanceMeters: Number.isFinite(rawRoute.distanceMeters) ? rawRoute.distanceMeters : null,
    targetLabel: String(rawRoute.targetLabel || rawRoute.label || ''),
  };
}

export function createRadarAndGpsMap3D(containerEl, deps = {}) {
  if (!containerEl || typeof document === 'undefined') {
    return {
      update() {},
      setVisible() {},
      toggleRotationMode() { return true; },
      getState() { return { visible: false, headingUp: true, mode: 'chase3d', blueprintLoaded: false }; },
      dispose() {},
    };
  }

  // Ensure positioning context so bottom-right anchoring works cleanly
  const parentPos = containerEl.style?.position;
  if (!parentPos || parentPos === 'static') {
    containerEl.style.position = 'relative';
  }

  // Remove stale radar instance if hot-reloaded
  const existing = containerEl.querySelector('#plf-3d-minimap');
  if (existing && existing.parentNode) existing.parentNode.removeChild(existing);

  const root = document.createElement('div');
  root.id = 'plf-3d-minimap';
  root.style.cssText = [
    'position:absolute',
    'right:14px',
    'bottom:14px',
    'z-index:42',
    'width:210px',
    'padding:7px 7px 6px',
    'border-radius:18px',
    'background:rgba(15,23,42,0.88)',
    'backdrop-filter:blur(10px)',
    '-webkit-backdrop-filter:blur(10px)',
    'border:2.5px solid #090d16',
    'box-shadow:0 0 0 1.5px rgba(56,189,248,0.42), 0 10px 26px rgba(2,6,23,0.62)',
    'display:flex',
    'flex-direction:column',
    'align-items:center',
    'gap:5px',
    'user-select:none',
    'font-family:"Space Grotesk",system-ui,-apple-system,sans-serif',
    'color:#f8fafc',
    'pointer-events:auto',
    'transition:opacity 0.18s ease, transform 0.18s ease',
  ].join(';');

  // Relative wrapper for canvas + floating corner buttons
  const dialWrap = document.createElement('div');
  dialWrap.style.cssText = 'position:relative;width:196px;height:196px;flex-shrink:0;';

  const canvas = document.createElement('canvas');
  canvas.width = RADAR_SIZE * DPR;
  canvas.height = RADAR_SIZE * DPR;
  canvas.title = 'Vollbild-GPS-Karte öffnen [M]';
  canvas.style.cssText = [
    'width:196px',
    'height:196px',
    'display:block',
    'border-radius:50%',
    'cursor:pointer',
    'background:#0b1220',
  ].join(';');
  dialWrap.appendChild(canvas);

  const mkCornerBtn = (label, title, sideCss) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = label;
    btn.title = title;
    btn.style.cssText = [
      'position:absolute',
      'top:2px',
      sideCss,
      'z-index:3',
      'height:24px',
      'padding:0 7px',
      'border-radius:999px',
      'border:2px solid #090d16',
      'background:rgba(15,23,42,0.92)',
      'color:#fde047',
      'font-family:inherit',
      'font-size:10.5px',
      'font-weight:900',
      'line-height:1',
      'display:inline-flex',
      'align-items:center',
      'justify-content:center',
      'gap:3px',
      'cursor:pointer',
      'box-shadow:0 2px 6px rgba(2,6,23,0.55)',
      'transition:transform 0.12s ease, background 0.12s ease',
    ].join(';');
    btn.addEventListener('pointerenter', () => { btn.style.transform = 'scale(1.07)'; });
    btn.addEventListener('pointerleave', () => { btn.style.transform = 'scale(1)'; });
    return btn;
  };

  const rotateBtn = mkCornerBtn('🧭', 'Rotation umschalten: Heading-Up / Nord-Up', 'left:0px');
  const mapBtn = mkCornerBtn('🗺️ M', 'Vollbild-GPS-Karte öffnen [M]', 'right:0px');
  mapBtn.style.color = '#38bdf8';
  dialWrap.appendChild(rotateBtn);
  dialWrap.appendChild(mapBtn);

  // Slim bottom district & GPS distance pill
  const pill = document.createElement('div');
  pill.style.cssText = [
    'width:100%',
    'min-height:22px',
    'padding:3px 9px',
    'border-radius:999px',
    'background:rgba(30,41,59,0.94)',
    'border:1.5px solid rgba(148,163,184,0.34)',
    'display:flex',
    'align-items:center',
    'justify-content:space-between',
    'gap:6px',
    'font-size:10.5px',
    'font-weight:800',
    'letter-spacing:0.01em',
    'box-sizing:border-box',
  ].join(';');

  const districtEl = document.createElement('span');
  districtEl.style.cssText = 'overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#f8fafc;flex:1;min-width:0;';
  districtEl.textContent = 'München';

  const distEl = document.createElement('span');
  distEl.style.cssText = 'white-space:nowrap;color:#22d3ee;font-weight:900;flex-shrink:0;';
  distEl.textContent = '';

  pill.appendChild(districtEl);
  pill.appendChild(distEl);

  root.appendChild(dialWrap);
  root.appendChild(pill);
  containerEl.appendChild(root);

  const ctx2d = canvas.getContext('2d');

  // Internal state
  let visible = true;
  let disposed = false;
  let lastMode = 'chase3d';
  let userHeadingUpOverride = null; // null => auto (ON in chase3d, OFF in tilt3d/top3d)
  let currentMapRot = 0; // animated rotation angle applied to world around center
  let cachedBpRef = null;
  let cachedBpVersion = null;
  let baseMap = null;
  let lastDistrictText = '';
  let lastDistText = '';
  let lastBtnMode = null;

  const isHeadingUpEffective = (mode) => {
    if (userHeadingUpOverride !== null) return userHeadingUpOverride;
    return mode === 'chase3d';
  };

  const syncRotateBtnUi = (mode) => {
    const hu = isHeadingUpEffective(mode);
    if (lastBtnMode === hu) return;
    lastBtnMode = hu;
    rotateBtn.textContent = hu ? '🧭▲' : '🧭N';
    rotateBtn.style.color = hu ? '#fde047' : '#cbd5e1';
    rotateBtn.title = hu
      ? 'Heading-Up aktiv (Klicken für Nord-Up)'
      : 'Nord-Up aktiv (Klicken für Heading-Up)';
  };

  const ensureBaseMap = () => {
    const bp = typeof deps.getBlueprint === 'function' ? deps.getBlueprint() : deps.blueprint || null;
    if (!bp) return null;
    const ver = bp.version ?? bp.schemaVersion ?? null;
    if (baseMap && cachedBpRef === bp && cachedBpVersion === ver) return baseMap;
    cachedBpRef = bp;
    cachedBpVersion = ver;
    baseMap = buildBaseMapCanvas(bp);
    return baseMap;
  };

  const onCanvasClick = (e) => {
    e.stopPropagation();
    deps.onOpenFullMap?.();
  };
  const onMapBtnClick = (e) => {
    e.stopPropagation();
    deps.onOpenFullMap?.();
  };
  const onRotateBtnClick = (e) => {
    e.stopPropagation();
    toggleRotationMode();
  };

  canvas.addEventListener('click', onCanvasClick);
  mapBtn.addEventListener('click', onMapBtnClick);
  rotateBtn.addEventListener('click', onRotateBtnClick);

  function setVisible(bool) {
    visible = Boolean(bool);
    root.style.display = visible ? 'flex' : 'none';
  }

  function toggleRotationMode() {
    const next = !isHeadingUpEffective(lastMode);
    userHeadingUpOverride = next;
    syncRotateBtnUi(lastMode);
    return next;
  }

  function getState() {
    return {
      visible,
      mode: lastMode,
      headingUp: isHeadingUpEffective(lastMode),
      blueprintLoaded: Boolean(baseMap),
      district: lastDistrictText,
      distanceLabel: lastDistText,
    };
  }

  function update(dt = 0.016, tSec = 0, ctx = {}) {
    if (disposed || !visible || !ctx2d) return;

    const bm = ensureBaseMap();
    if (!bm) {
      // Gracefully wait silently until blueprint is loaded
      return;
    }

    const bp = cachedBpRef;
    const state = ctx.state ?? deps.getState?.() ?? null;
    const worldSim = ctx.worldSim ?? deps.getWorldSim?.() ?? null;
    const mode = ctx.mode ?? deps.getMode?.() ?? lastMode ?? 'chase3d';
    lastMode = mode;
    syncRotateBtnUi(mode);

    const activeIdx = state?.activePlayerIndex ?? 0;
    const activePlayer = ctx.player ?? deps.getPlayer?.() ?? state?.players?.[activeIdx] ?? null;
    const pPos = readPoint(ctx.playerPos) || readPoint(activePlayer) || { x: bm.worldW * 0.5, y: bm.worldH * 0.5 };
    const partnerPlayer =
      ctx.partner ??
      deps.getPartner?.() ??
      (Array.isArray(state?.players) && state.players.length > 1
        ? state.players[activeIdx === 0 ? 1 : 0]
        : null);
    const partnerPos = readPoint(partnerPlayer);

    const heading = Number.isFinite(ctx.heading)
      ? ctx.heading
      : Number.isFinite(ctx.cameraYaw)
        ? ctx.cameraYaw
        : Number.isFinite(ctx.yaw)
          ? ctx.yaw
          : Number.isFinite(activePlayer?.heading)
            ? activePlayer.heading
            : -Math.PI * 0.5;

    const fovRad = clamp(Number(ctx.fov ?? ctx.cameraFov ?? 1.05), 0.35, 2.2);
    const headingUp = isHeadingUpEffective(mode);
    const targetRot = headingUp ? -(heading + Math.PI * 0.5) : 0;
    const lerpAlpha = 1 - Math.exp(-Math.min(0.1, Math.max(0.001, dt || 0.016)) * 12);
    currentMapRot += normalizeAngleDiff(targetRot, currentMapRot) * lerpAlpha;

    const zoomRadiusTiles = Number(ctx.zoomRadius ?? deps.zoomRadius ?? DEFAULT_ZOOM_RADIUS_TILES);
    const tileToPx = RADAR_RADIUS / Math.max(2, zoomRadiusTiles);
    const pulse = 0.5 + 0.5 * Math.sin((tSec || 0) * 5.2);

    // Clear canvas at 2x DPI
    ctx2d.save();
    ctx2d.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx2d.clearRect(0, 0, RADAR_SIZE, RADAR_SIZE);

    // Subtle dark bezel ring outside radar circle
    ctx2d.beginPath();
    ctx2d.arc(RADAR_CENTER, RADAR_CENTER, RADAR_RADIUS + 4, 0, Math.PI * 2);
    ctx2d.fillStyle = '#090d16';
    ctx2d.fill();

    // Clip to circular radar mask (r = 86)
    ctx2d.save();
    ctx2d.beginPath();
    ctx2d.arc(RADAR_CENTER, RADAR_CENTER, RADAR_RADIUS, 0, Math.PI * 2);
    ctx2d.clip();

    // Deep water background behind world edges
    ctx2d.fillStyle = '#075985';
    ctx2d.fillRect(0, 0, RADAR_SIZE, RADAR_SIZE);

    // World-space rotated layer centered on active player
    ctx2d.save();
    ctx2d.translate(RADAR_CENTER, RADAR_CENTER);
    ctx2d.rotate(currentMapRot);

    // Draw pre-rendered high-DPI blueprint base canvas
    const drawScale = tileToPx / bm.pxPerTile;
    ctx2d.drawImage(
      bm.canvas,
      -pPos.x * tileToPx,
      -pPos.y * tileToPx,
      bm.canvas.width * drawScale,
      bm.canvas.height * drawScale,
    );

    const toLocal = (wx, wy) => ({
      x: (wx - pPos.x) * tileToPx,
      y: (wy - pPos.y) * tileToPx,
    });

    // GPS Spline Route (drawn underneath entity pins)
    const rawRoute = ctx.gpsRoute !== undefined ? ctx.gpsRoute : deps.getGpsRoute?.();
    const route = normalizeGpsRoute(rawRoute);
    const gpsTarget = readPoint(ctx.gpsTarget) || readPoint(deps.getGpsTarget?.()) || route.target;
    const routePts =
      route.points.length >= 2
        ? route.points
        : gpsTarget
          ? [pPos, gpsTarget]
          : [];

    if (routePts.length >= 2) {
      ctx2d.save();
      ctx2d.lineCap = 'round';
      ctx2d.lineJoin = 'round';
      // Glow halo
      ctx2d.beginPath();
      const s0 = toLocal(routePts[0].x, routePts[0].y);
      ctx2d.moveTo(s0.x, s0.y);
      for (let i = 1; i < routePts.length; i++) {
        const si = toLocal(routePts[i].x, routePts[i].y);
        ctx2d.lineTo(si.x, si.y);
      }
      ctx2d.strokeStyle = 'rgba(34, 211, 238, 0.34)';
      ctx2d.lineWidth = 7.5;
      ctx2d.stroke();

      // Crisp cyan spline stroke
      ctx2d.strokeStyle = '#22d3ee';
      ctx2d.lineWidth = 3.2;
      ctx2d.stroke();

      // Animated bright pulse dashes along route
      ctx2d.setLineDash([6, 8]);
      ctx2d.lineDashOffset = -((tSec || 0) * 24);
      ctx2d.strokeStyle = '#ecfeff';
      ctx2d.lineWidth = 1.6;
      ctx2d.stroke();
      ctx2d.restore();
    }

    // Special Building icons/dots
    const buildings =
      ctx.buildings ??
      deps.getBuildings?.() ??
      bp?.specialBuildings ??
      bp?.namedBuildings ??
      bp?.buildings ??
      [];
    if (Array.isArray(buildings)) {
      for (let i = 0; i < buildings.length; i++) {
        const b = buildings[i];
        const bpPos = readPoint(b);
        if (!bpPos) continue;
        const loc = toLocal(bpPos.x, bpPos.y);
        if (Math.hypot(loc.x, loc.y) > RADAR_RADIUS + 8) continue;
        const kind = classifyBuildingKind(b);
        const r = kind === 'boss' ? 4.2 : 3.4;
        ctx2d.beginPath();
        if (kind === 'boss') {
          // Crimson diamond for Endboss / rival HQ
          ctx2d.moveTo(loc.x, loc.y - r - 1);
          ctx2d.lineTo(loc.x + r + 0.5, loc.y);
          ctx2d.lineTo(loc.x, loc.y + r + 1);
          ctx2d.lineTo(loc.x - r - 0.5, loc.y);
          ctx2d.closePath();
          ctx2d.fillStyle = '#ef4444';
        } else if (kind === 'transit') {
          ctx2d.roundRect(loc.x - r, loc.y - r, r * 2, r * 2, 2);
          ctx2d.fillStyle = '#22d3ee';
        } else {
          ctx2d.arc(loc.x, loc.y, r, 0, Math.PI * 2);
          ctx2d.fillStyle = '#fbbf24';
        }
        ctx2d.fill();
        ctx2d.lineWidth = 1.3;
        ctx2d.strokeStyle = '#090d16';
        ctx2d.stroke();
      }
    }

    // Wild Pokémon pulsing emerald green dots
    const wildPokes = ctx.wildPokemon ?? deps.getWildPokemon?.() ?? state?.wildPokemonSpawns ?? [];
    if (Array.isArray(wildPokes)) {
      for (let i = 0; i < wildPokes.length; i++) {
        const wp = wildPokes[i];
        if (!wp || wp.caught || wp.captured || wp.active === false) continue;
        const wPos = readPoint(wp);
        if (!wPos) continue;
        const loc = toLocal(wPos.x, wPos.y);
        if (Math.hypot(loc.x, loc.y) > RADAR_RADIUS + 8) continue;
        ctx2d.beginPath();
        ctx2d.arc(loc.x, loc.y, 3.6 + pulse * 2.2, 0, Math.PI * 2);
        ctx2d.fillStyle = `rgba(52, 211, 153, ${0.22 + (1 - pulse) * 0.28})`;
        ctx2d.fill();
        ctx2d.beginPath();
        ctx2d.arc(loc.x, loc.y, 2.7, 0, Math.PI * 2);
        ctx2d.fillStyle = '#10b981';
        ctx2d.fill();
        ctx2d.lineWidth = 1.1;
        ctx2d.strokeStyle = '#ecfdf5';
        ctx2d.stroke();
      }
    }

    // Police / Street-Gang markers (blue / red)
    const rivals =
      ctx.rivals ??
      ctx.police ??
      deps.getRivals?.() ??
      worldSim?.rivals ??
      worldSim?.police ??
      [];
    if (Array.isArray(rivals)) {
      for (let i = 0; i < rivals.length; i++) {
        const rv = rivals[i];
        const rPos = readPoint(rv);
        if (!rPos) continue;
        const loc = toLocal(rPos.x, rPos.y);
        if (Math.hypot(loc.x, loc.y) > RADAR_RADIUS + 8) continue;
        const idStr = `${rv?.id || ''} ${rv?.role || ''} ${rv?.faction || ''}`.toLowerCase();
        const isPolice = /poliz|police|streife|cop/.test(idStr);
        ctx2d.beginPath();
        ctx2d.arc(loc.x, loc.y, 3.1, 0, Math.PI * 2);
        ctx2d.fillStyle = isPolice ? '#3b82f6' : '#ef4444';
        ctx2d.fill();
        ctx2d.lineWidth = 1.3;
        ctx2d.strokeStyle = isPolice && pulse > 0.5 ? '#ef4444' : '#f8fafc';
        ctx2d.stroke();
      }
    }

    // Partner token pin (pink for Anni, cyan for Tobi)
    if (partnerPos) {
      const loc = toLocal(partnerPos.x, partnerPos.y);
      const d = Math.hypot(loc.x, loc.y);
      const pinColor = activeIdx === 0 ? '#f472b6' : '#38bdf8';
      if (d <= RADAR_RADIUS - 5) {
        ctx2d.beginPath();
        ctx2d.arc(loc.x, loc.y, 4.4, 0, Math.PI * 2);
        ctx2d.fillStyle = pinColor;
        ctx2d.fill();
        ctx2d.lineWidth = 1.8;
        ctx2d.strokeStyle = '#ffffff';
        ctx2d.stroke();
      }
    }

    // GPS target beacon if inside radar radius
    if (gpsTarget) {
      const loc = toLocal(gpsTarget.x, gpsTarget.y);
      if (Math.hypot(loc.x, loc.y) <= RADAR_RADIUS - 6) {
        ctx2d.beginPath();
        ctx2d.arc(loc.x, loc.y, 5.5 + pulse * 4.5, 0, Math.PI * 2);
        ctx2d.strokeStyle = `rgba(34, 211, 238, ${0.8 - pulse * 0.55})`;
        ctx2d.lineWidth = 2;
        ctx2d.stroke();
        ctx2d.beginPath();
        ctx2d.arc(loc.x, loc.y, 4.2, 0, Math.PI * 2);
        ctx2d.fillStyle = '#22d3ee';
        ctx2d.fill();
        ctx2d.lineWidth = 1.6;
        ctx2d.strokeStyle = '#090d16';
        ctx2d.stroke();
      }
    }

    ctx2d.restore(); // end rotated world layer

    // Camera FOV cone + Active Player Arrow (screen-space relative to currentMapRot)
    const arrowScreenAngle = heading + currentMapRot;
    ctx2d.save();
    ctx2d.translate(RADAR_CENTER, RADAR_CENTER);
    ctx2d.rotate(arrowScreenAngle);

    // Translucent 3D camera FOV cone pointing forward along +X in local rotated frame
    const coneLen = RADAR_RADIUS * 0.58;
    const halfFov = fovRad * 0.5;
    const fovGrad = ctx2d.createRadialGradient(0, 0, 2, 0, 0, coneLen);
    fovGrad.addColorStop(0, 'rgba(56, 189, 248, 0.36)');
    fovGrad.addColorStop(0.65, 'rgba(56, 189, 248, 0.14)');
    fovGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx2d.beginPath();
    ctx2d.moveTo(0, 0);
    ctx2d.arc(0, 0, coneLen, -halfFov, halfFov);
    ctx2d.closePath();
    ctx2d.fillStyle = fovGrad;
    ctx2d.fill();

    // Subtle cone edge lines
    ctx2d.strokeStyle = 'rgba(125, 211, 252, 0.42)';
    ctx2d.lineWidth = 1;
    ctx2d.beginPath();
    ctx2d.moveTo(0, 0);
    ctx2d.lineTo(Math.cos(-halfFov) * coneLen * 0.82, Math.sin(-halfFov) * coneLen * 0.82);
    ctx2d.moveTo(0, 0);
    ctx2d.lineTo(Math.cos(halfFov) * coneLen * 0.82, Math.sin(halfFov) * coneLen * 0.82);
    ctx2d.stroke();

    // Crisp Active Player Arrow
    ctx2d.beginPath();
    ctx2d.moveTo(9, 0);
    ctx2d.lineTo(-6.2, -5.6);
    ctx2d.lineTo(-3.4, 0);
    ctx2d.lineTo(-6.2, 5.6);
    ctx2d.closePath();
    ctx2d.fillStyle = activeIdx === 0 ? '#38bdf8' : '#f472b6';
    ctx2d.fill();
    ctx2d.lineWidth = 2;
    ctx2d.strokeStyle = '#ffffff';
    ctx2d.stroke();
    ctx2d.restore();

    // Subtle inner range ring
    ctx2d.beginPath();
    ctx2d.arc(RADAR_CENTER, RADAR_CENTER, RADAR_RADIUS * 0.52, 0, Math.PI * 2);
    ctx2d.strokeStyle = 'rgba(226, 232, 240, 0.12)';
    ctx2d.lineWidth = 1;
    ctx2d.stroke();

    // Subtle vignette glass gloss inside circular mask
    const rimGrad = ctx2d.createRadialGradient(
      RADAR_CENTER,
      RADAR_CENTER,
      RADAR_RADIUS * 0.68,
      RADAR_CENTER,
      RADAR_CENTER,
      RADAR_RADIUS,
    );
    rimGrad.addColorStop(0, 'rgba(2, 6, 23, 0)');
    rimGrad.addColorStop(1, 'rgba(2, 6, 23, 0.42)');
    ctx2d.fillStyle = rimGrad;
    ctx2d.fillRect(0, 0, RADAR_SIZE, RADAR_SIZE);

    ctx2d.restore(); // end circular clip

    // Crisp glowing outer ring bezel
    ctx2d.beginPath();
    ctx2d.arc(RADAR_CENTER, RADAR_CENTER, RADAR_RADIUS, 0, Math.PI * 2);
    ctx2d.strokeStyle = 'rgba(56, 189, 248, 0.65)';
    ctx2d.lineWidth = 2;
    ctx2d.stroke();

    // Pulsing directional chevron clamped at radar rim if GPS destination is outside zoom radius
    if (gpsTarget) {
      const dx = gpsTarget.x - pPos.x;
      const dy = gpsTarget.y - pPos.y;
      const distPx = Math.hypot(dx, dy) * tileToPx;
      if (distPx > RADAR_RADIUS - 6) {
        const ang = Math.atan2(dy, dx) + currentMapRot;
        const rimR = RADAR_RADIUS - 4;
        const cx = RADAR_CENTER + Math.cos(ang) * rimR;
        const cy = RADAR_CENTER + Math.sin(ang) * rimR;
        ctx2d.save();
        ctx2d.translate(cx, cy);
        ctx2d.rotate(ang);
        const s = 6.2 + pulse * 1.6;
        ctx2d.beginPath();
        ctx2d.moveTo(s + 1, 0);
        ctx2d.lineTo(-s * 0.72, -s * 0.85);
        ctx2d.lineTo(-s * 0.34, 0);
        ctx2d.lineTo(-s * 0.72, s * 0.85);
        ctx2d.closePath();
        ctx2d.fillStyle = '#22d3ee';
        ctx2d.fill();
        ctx2d.lineWidth = 1.8;
        ctx2d.strokeStyle = '#090d16';
        ctx2d.stroke();
        ctx2d.restore();
      }
    }

    // Tiny rotating 'N' compass badge on outer radar rim
    const northAng = -Math.PI * 0.5 + currentMapRot;
    const nx = RADAR_CENTER + Math.cos(northAng) * (RADAR_RADIUS + 0.5);
    const ny = RADAR_CENTER + Math.sin(northAng) * (RADAR_RADIUS + 0.5);
    ctx2d.beginPath();
    ctx2d.arc(nx, ny, 8.2, 0, Math.PI * 2);
    ctx2d.fillStyle = '#0f172a';
    ctx2d.fill();
    ctx2d.lineWidth = 1.6;
    ctx2d.strokeStyle = '#ef4444';
    ctx2d.stroke();
    ctx2d.fillStyle = '#f8fafc';
    ctx2d.font = '900 9px "Space Grotesk", system-ui, sans-serif';
    ctx2d.textAlign = 'center';
    ctx2d.textBaseline = 'middle';
    ctx2d.fillText('N', nx, ny + 0.4);

    ctx2d.restore(); // end DPR transform

    // Update slim bottom district pill & GPS distance (only on change)
    const districtLabel =
      ctx.districtLabel ??
      deps.getDistrictLabel?.(pPos.x, pPos.y) ??
      resolveRegionLabel(pPos.x, pPos.y, bp);
    if (districtLabel !== lastDistrictText) {
      lastDistrictText = districtLabel;
      districtEl.textContent = districtLabel;
      districtEl.title = districtLabel;
    }

    let distLabel = '';
    if (gpsTarget) {
      const distTiles = Math.hypot(gpsTarget.x - pPos.x, gpsTarget.y - pPos.y);
      const meters =
        route.distanceMeters !== null
          ? Math.max(0, Math.round(route.distanceMeters))
          : Math.max(0, Math.round((distTiles * METERS_PER_TILE) / 5) * 5);
      distLabel = meters >= 1000 ? `📍 ${(meters / 1000).toFixed(1)} km` : `📍 ${meters} m`;
    }
    if (distLabel !== lastDistText) {
      lastDistText = distLabel;
      distEl.textContent = distLabel;
      distEl.style.display = distLabel ? 'inline' : 'none';
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    canvas.removeEventListener('click', onCanvasClick);
    mapBtn.removeEventListener('click', onMapBtnClick);
    rotateBtn.removeEventListener('click', onRotateBtnClick);
    if (root.parentNode) root.parentNode.removeChild(root);
    baseMap = null;
    cachedBpRef = null;
  }

  syncRotateBtnUi(lastMode);

  return {
    update,
    setVisible,
    toggleRotationMode,
    getState,
    dispose,
  };
}
