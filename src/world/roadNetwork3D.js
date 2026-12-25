// Project Love Fighter v3.2.0 — Sharp 3D Road Network, Raised Sidewalks & Ornate Bridges
// Builds crisp procedural tileable asphalt/sidewalk/sandstone textures, sharp lane markings,
// zebra crosswalks, beveled raised concrete sidewalks, roadside planter strips, ornate arched
// stone Isar bridges with turned balusters, and coastal Algarve Strait concrete bridges.
//
// All static layers are merged or instanced to keep total draw calls lean (< 35).

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TILE_SIZE, ROAD_METRICS } from './worldPropsLayout.js';

const ROAD_CHARS = new Set(['#', 'H', '=', 'U']);
const LAND_ROAD_CHARS = new Set(['#', 'H', 'U']);

function getTile(grid, x, y) {
  if (!grid || !grid.length) return '~';
  if (y < 0 || y >= grid.length) return '~';
  const row = grid[y];
  if (!row || x < 0 || x >= row.length) return '~';
  return row[x];
}

function isRoadLike(ch) {
  return ROAD_CHARS.has(ch);
}

function isLandRoad(ch) {
  return LAND_ROAD_CHARS.has(ch);
}

function createRng(seed = 0x524f4144) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getRoadInfo(grid, tx, ty) {
  const ch = getTile(grid, tx, ty);
  const n = isRoadLike(getTile(grid, tx, ty - 1));
  const s = isRoadLike(getTile(grid, tx, ty + 1));
  const w = isRoadLike(getTile(grid, tx - 1, ty));
  const e = isRoadLike(getTile(grid, tx + 1, ty));
  const count = (n ? 1 : 0) + (s ? 1 : 0) + (w ? 1 : 0) + (e ? 1 : 0);
  const neighborHwy =
    (n && getTile(grid, tx, ty - 1) === 'H') ||
    (s && getTile(grid, tx, ty + 1) === 'H') ||
    (w && getTile(grid, tx - 1, ty) === 'H') ||
    (e && getTile(grid, tx + 1, ty) === 'H');
  const isHwy = ch === 'H' || (ch === '=' && neighborHwy);
  const straightX = w && e && !n && !s;
  const straightZ = n && s && !w && !e;
  const asphaltHalf = isHwy ? ROAD_METRICS.highwayAsphaltHalf : ROAD_METRICS.regularAsphaltHalf;
  const curbHalf = isHwy ? ROAD_METRICS.highwayCurbHalf : ROAD_METRICS.regularCurbHalf;
  const sidewalkHalf = isHwy ? ROAD_METRICS.highwaySidewalkHalf : ROAD_METRICS.regularSidewalkHalf;
  return { ch, n, s, w, e, count, isHwy, straightX, straightZ, asphaltHalf, curbHalf, sidewalkHalf };
}

// -----------------------------------------------------------------------------
// Procedural Seamless CanvasTextures
// -----------------------------------------------------------------------------
function createAsphaltTexture(variant = 'road') {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = createRng(variant === 'highway' ? 0x11aa22 : 0x33bb44);

  // Base slate charcoal asphalt
  ctx.fillStyle = variant === 'highway' ? '#2c333e' : '#3a424e';
  ctx.fillRect(0, 0, size, size);

  // Subtle macro weathering patches (wrap-safe by drawing wrapped copies)
  for (let i = 0; i < 42; i++) {
    const px = rng() * size;
    const py = rng() * size;
    const r = 18 + rng() * 44;
    const alpha = 0.03 + rng() * 0.04;
    ctx.fillStyle = rng() < 0.5 ? `rgba(18, 22, 28, ${alpha})` : `rgba(110, 120, 134, ${alpha * 0.8})`;
    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        ctx.beginPath();
        ctx.arc(px + ox * size, py + oy * size, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Subtle vertical & horizontal tire wear sheen bands (blends subtly across both axes)
  const addWearBand = (horizontal) => {
    const centers = [0.28, 0.72];
    for (const c of centers) {
      const pos = c * size;
      const bandW = size * 0.14;
      const grad = horizontal
        ? ctx.createLinearGradient(0, pos - bandW, 0, pos + bandW)
        : ctx.createLinearGradient(pos - bandW, 0, pos + bandW, 0);
      grad.addColorStop(0, 'rgba(15, 19, 25, 0)');
      grad.addColorStop(0.5, 'rgba(15, 19, 25, 0.09)');
      grad.addColorStop(1, 'rgba(15, 19, 25, 0)');
      ctx.fillStyle = grad;
      if (horizontal) ctx.fillRect(0, pos - bandW, size, bandW * 2);
      else ctx.fillRect(pos - bandW, 0, bandW * 2, size);
    }
  };
  addWearBand(false);
  addWearBand(true);

  // Fine crisp mineral aggregate speckles (quartz + basalt grain)
  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = rng();
    let delta = 0;
    if (n < 0.07) delta = 22 + rng() * 18; // bright mineral speck
    else if (n < 0.24) delta = -14 - rng() * 14; // dark basalt speck
    else delta = (rng() - 0.5) * 14;
    d[i] = Math.max(0, Math.min(255, d[i] + delta));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + delta));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + delta + 1));
  }
  ctx.putImageData(img, 0, 0);

  // Subtle sealed tar cracks (hairline dark seams)
  ctx.strokeStyle = 'rgba(14, 17, 22, 0.34)';
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';
  for (let c = 0; c < 6; c++) {
    let x = rng() * size;
    let y = rng() * size;
    let ang = rng() * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const segs = 6 + Math.floor(rng() * 6);
    for (let s = 0; s < segs; s++) {
      ang += (rng() - 0.5) * 1.1;
      x += Math.cos(ang) * (10 + rng() * 18);
      y += Math.sin(ang) * (10 + rng() * 18);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createSidewalkSlabTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = createRng(0x55aa77);

  // Warm sunlit travertine-concrete base
  ctx.fillStyle = '#ddd8cd';
  ctx.fillRect(0, 0, size, size);

  const cells = 4;
  const step = size / cells;

  // Individual slab subtle tonal variation + beveled edges
  for (let gy = 0; gy < cells; gy++) {
    for (let gx = 0; gx < cells; gx++) {
      const shade = Math.round((rng() - 0.5) * 14);
      ctx.fillStyle = `rgb(${220 + shade}, ${215 + shade}, ${204 + shade})`;
      ctx.fillRect(gx * step, gy * step, step, step);

      // Sunlit top-left bevel highlight
      ctx.fillStyle = 'rgba(255, 253, 246, 0.52)';
      ctx.fillRect(gx * step + 2, gy * step + 2, step - 4, 2.5);
      ctx.fillRect(gx * step + 2, gy * step + 2, 2.5, step - 4);

      // Shaded bottom-right bevel seam
      ctx.fillStyle = 'rgba(72, 68, 60, 0.22)';
      ctx.fillRect(gx * step + 2, (gy + 1) * step - 4, step - 4, 2.5);
      ctx.fillRect((gx + 1) * step - 4, gy * step + 2, 2.5, step - 4);
    }
  }

  // Fine sand grain
  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const jitter = (rng() - 0.5) * 12;
    d[i] = Math.max(0, Math.min(255, d[i] + jitter));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + jitter));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + jitter));
  }
  ctx.putImageData(img, 0, 0);

  // Crisp recessed slab joint lines
  ctx.strokeStyle = 'rgba(42, 40, 36, 0.48)';
  ctx.lineWidth = 2.4;
  for (let i = 0; i <= cells; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createSandstoneTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = createRng(0x885522);

  ctx.fillStyle = '#d7c5a5';
  ctx.fillRect(0, 0, size, size);

  const rows = 8;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const blockW = size / cols;
    const offset = r % 2 === 0 ? 0 : blockW * 0.5;
    for (let c = -1; c <= cols; c++) {
      const bx = c * blockW + offset;
      const by = r * rowH;
      const v = Math.round((rng() - 0.5) * 20);
      ctx.fillStyle = `rgb(${214 + v}, ${196 + v}, ${163 + v})`;
      ctx.fillRect(bx + 1, by + 1, blockW - 2, rowH - 2);
      ctx.strokeStyle = 'rgba(72, 60, 44, 0.34)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(bx + 1, by + 1, blockW - 2, rowH - 2);
      // Top light chamfer
      ctx.fillStyle = 'rgba(255, 248, 232, 0.32)';
      ctx.fillRect(bx + 2, by + 2, blockW - 4, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

// -----------------------------------------------------------------------------
// Geometry Bucket Builder (guarantees outward winding & clean attributes)
// -----------------------------------------------------------------------------
function createGeomBucket() {
  return { pos: [], norm: [], uv: [] };
}

function pushTri(bucket, a, b, c, n) {
  const ux = b[0] - a[0];
  const uy = b[1] - a[1];
  const uz = b[2] - a[2];
  const vx = c[0] - a[0];
  const vy = c[1] - a[1];
  const vz = c[2] - a[2];
  const cx = uy * vz - uz * vy;
  const cy = uz * vx - ux * vz;
  const cz = ux * vy - uy * vx;
  const dot = cx * n[0] + cy * n[1] + cz * n[2];

  if (dot >= 0) {
    bucket.pos.push(...a, ...b, ...c);
    bucket.norm.push(...n, ...n, ...n);
    return false;
  } else {
    bucket.pos.push(...a, ...c, ...b);
    bucket.norm.push(...n, ...n, ...n);
    return true;
  }
}

function pushQuad(bucket, a, b, c, d, n, uvA, uvB, uvC, uvD) {
  const flipped = pushTri(bucket, a, b, c, n);
  if (!flipped) bucket.uv.push(...uvA, ...uvB, ...uvC);
  else bucket.uv.push(...uvA, ...uvC, ...uvB);

  const flipped2 = pushTri(bucket, a, c, d, n);
  if (!flipped2) bucket.uv.push(...uvA, ...uvC, ...uvD);
  else bucket.uv.push(...uvA, ...uvD, ...uvC);
}

function pushFlatRectXZ(bucket, x0, x1, z0, z1, y, uvScale = 0.14) {
  if (x1 <= x0 + 1e-4 || z1 <= z0 + 1e-4) return;
  const a = [x0, y, z0];
  const b = [x0, y, z1];
  const c = [x1, y, z1];
  const d = [x1, y, z0];
  pushQuad(
    bucket,
    a,
    b,
    c,
    d,
    [0, 1, 0],
    [x0 * uvScale, z0 * uvScale],
    [x0 * uvScale, z1 * uvScale],
    [x1 * uvScale, z1 * uvScale],
    [x1 * uvScale, z0 * uvScale]
  );
}

function pushBox(bucket, x0, x1, y0, y1, z0, z1, uvScale = 0.25) {
  if (x1 <= x0 + 1e-4 || y1 <= y0 + 1e-4 || z1 <= z0 + 1e-4) return;
  // Top (+Y)
  pushFlatRectXZ(bucket, x0, x1, z0, z1, y1, uvScale);
  // North (-Z)
  pushQuad(
    bucket,
    [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
    [0, 0, -1],
    [x0 * uvScale, y0 * uvScale], [x1 * uvScale, y0 * uvScale],
    [x1 * uvScale, y1 * uvScale], [x0 * uvScale, y1 * uvScale]
  );
  // South (+Z)
  pushQuad(
    bucket,
    [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1],
    [0, 0, 1],
    [x0 * uvScale, y0 * uvScale], [x1 * uvScale, y0 * uvScale],
    [x1 * uvScale, y1 * uvScale], [x0 * uvScale, y1 * uvScale]
  );
  // West (-X)
  pushQuad(
    bucket,
    [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0],
    [-1, 0, 0],
    [z0 * uvScale, y0 * uvScale], [z1 * uvScale, y0 * uvScale],
    [z1 * uvScale, y1 * uvScale], [z0 * uvScale, y1 * uvScale]
  );
  // East (+X)
  pushQuad(
    bucket,
    [x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0],
    [1, 0, 0],
    [z0 * uvScale, y0 * uvScale], [z1 * uvScale, y0 * uvScale],
    [z1 * uvScale, y1 * uvScale], [z0 * uvScale, y1 * uvScale]
  );
}

function finalizeBucket(bucket) {
  if (bucket.pos.length === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(bucket.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(bucket.norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(bucket.uv, 2));
  geo.computeBoundingSphere();
  return geo;
}

function normalizeForMerge(rawGeo) {
  const g = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    const count = g.attributes.position.count;
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
  }
  return g;
}

function createArchedFasciaGeometry(spanLen, topY, bottomY, thickness, archCount = 1) {
  const half = spanLen * 0.5;
  const h = topY - bottomY;
  const shape = new THREE.Shape();
  shape.moveTo(-half, bottomY);

  const segW = spanLen / archCount;
  const archR = Math.min(segW * 0.36, h * 0.72);
  const archCenterY = bottomY - 0.04;

  for (let i = 0; i < archCount; i++) {
    const cx = -half + (i + 0.5) * segW;
    shape.lineTo(cx - archR, bottomY);
    shape.absarc(cx, archCenterY, archR, Math.PI, 0, true);
  }
  shape.lineTo(half, bottomY);
  shape.lineTo(half, topY);
  shape.lineTo(-half, topY);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 10,
  });
  geo.translate(0, 0, -thickness * 0.5);
  return geo;
}

function createTurnedBalusterGeometry() {
  // Classic carved Bavarian sandstone baluster profile (height = 0.74)
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.115, 0.0),
    new THREE.Vector2(0.115, 0.09),
    new THREE.Vector2(0.068, 0.16),
    new THREE.Vector2(0.105, 0.28),
    new THREE.Vector2(0.092, 0.42),
    new THREE.Vector2(0.056, 0.53),
    new THREE.Vector2(0.088, 0.62),
    new THREE.Vector2(0.11, 0.68),
    new THREE.Vector2(0.11, 0.74),
    new THREE.Vector2(0.0, 0.74),
  ];
  const geo = new THREE.LatheGeometry(pts, 8);
  geo.computeVertexNormals();
  return geo;
}

// -----------------------------------------------------------------------------
// Main Builder
// -----------------------------------------------------------------------------
/**
 * Builds the sharp 3D road, sidewalk, marking, planter, and bridge network.
 *
 * @param {string[]} grid - Frozen 38x24 ASCII map grid
 * @param {THREE.Texture|null} [gradientMap=null] - Shared Pop-Art cel gradient texture
 * @returns {{ group: THREE.Group, stats: object }}
 */
export function buildRoadNetwork3D(grid, gradientMap = null) {
  const group = new THREE.Group();
  group.name = 'roadNetwork3D';

  const rows = grid?.length || 0;
  const cols = grid?.[0]?.length || 0;
  if (rows === 0 || cols === 0) {
    return {
      group,
      stats: {
        roadTileCount: 0,
        highwayTileCount: 0,
        bridgeTileCount: 0,
        isarBridgeCount: 0,
        algarveBridgeCount: 0,
        underpassTileCount: 0,
        intersectionCount: 0,
        crosswalkCount: 0,
        planterStripCount: 0,
        balusterCount: 0,
        pillarCount: 0,
        drawCalls: 0,
      },
    };
  }

  const asphaltRoadTex = createAsphaltTexture('road');
  const asphaltHwyTex = createAsphaltTexture('highway');
  const sidewalkTex = createSidewalkSlabTexture();
  const sandstoneTex = createSandstoneTexture();

  // Geometry buckets
  const roadAsphaltB = createGeomBucket();
  const hwyAsphaltB = createGeomBucket();
  const markWhiteB = createGeomBucket();
  const markAmberB = createGeomBucket();
  const sidewalkTopB = createGeomBucket();
  const curbBevelB = createGeomBucket();
  const planterSoilB = createGeomBucket();
  const planterGrassB = createGeomBucket();
  const isarStoneB = createGeomBucket();
  const isarTrimB = createGeomBucket();
  const algarveConcB = createGeomBucket();
  const algarveRailB = createGeomBucket();
  const underpassDarkB = createGeomBucket();

  const isarFasciaGeos = [];
  const balusterMatrices = [];
  const pillarMatrices = [];
  const dummy = new THREE.Object3D();

  const stats = {
    roadTileCount: 0,
    highwayTileCount: 0,
    bridgeTileCount: 0,
    isarBridgeCount: 0,
    algarveBridgeCount: 0,
    underpassTileCount: 0,
    intersectionCount: 0,
    crosswalkCount: 0,
    planterStripCount: 0,
    balusterCount: 0,
    pillarCount: 0,
    drawCalls: 0,
  };

  const Y_ROAD = 0.055;
  const Y_MARK = 0.068;
  const Y_CURB_BOT = 0.04;
  const Y_SW_TOP = 0.14;
  const HALF_T = TILE_SIZE * 0.5;

  const pushSlopedCurb = (x0, z0, x1, z1, y0, y1, nx, nz) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 1e-4) return;
    // Direction pointing away from asphalt (into sidewalk)
    const bx = nx * 0.16;
    const bz = nz * 0.16;
    const nLen = Math.hypot(nx, y1 - y0, nz) || 1;
    const normal = [-nx / nLen, 0.72, -nz / nLen];
    const nl = Math.hypot(...normal) || 1;
    const nn = [normal[0] / nl, normal[1] / nl, normal[2] / nl];
    pushQuad(
      curbBevelB,
      [x0, y0, z0],
      [x1, y0, z1],
      [x1 + bx, y1, z1 + bz],
      [x0 + bx, y1, z0 + bz],
      nn,
      [0, 0],
      [len * 0.25, 0],
      [len * 0.25, 1],
      [0, 1]
    );
  };

  for (let ty = 0; ty < rows; ty++) {
    for (let tx = 0; tx < cols; tx++) {
      const info = getRoadInfo(grid, tx, ty);
      if (!isRoadLike(info.ch)) continue;

      const cx = (tx + 0.5) * TILE_SIZE;
      const cz = (ty + 0.5) * TILE_SIZE;
      const xMin = tx * TILE_SIZE;
      const xMax = xMin + TILE_SIZE;
      const zMin = ty * TILE_SIZE;
      const zMax = zMin + TILE_SIZE;

      const aH = info.asphaltHalf;
      const cH = info.curbHalf;
      const sH = info.sidewalkHalf;
      const asphaltB = info.isHwy ? hwyAsphaltB : roadAsphaltB;

      stats.roadTileCount++;
      if (info.isHwy) stats.highwayTileCount++;
      if (info.ch === 'U') stats.underpassTileCount++;
      if (info.ch === '=') stats.bridgeTileCount++;
      if (info.count >= 3 && isLandRoad(info.ch)) stats.intersectionCount++;

      // -----------------------------------------------------------------------
      // A) Sharp 3D asphalt surface (core + connected arms, world-space UVs!)
      // -----------------------------------------------------------------------
      const yDeck = info.ch === '=' ? 0.09 : Y_ROAD;
      const yMark = info.ch === '=' ? 0.104 : Y_MARK;

      // Center core
      pushFlatRectXZ(asphaltB, cx - aH, cx + aH, cz - aH, cz + aH, yDeck, 0.1);
      // Extend to connected road neighbors for seamless junctions
      if (info.n) pushFlatRectXZ(asphaltB, cx - aH, cx + aH, zMin, cz - aH, yDeck, 0.1);
      if (info.s) pushFlatRectXZ(asphaltB, cx - aH, cx + aH, cz + aH, zMax, yDeck, 0.1);
      if (info.w) pushFlatRectXZ(asphaltB, xMin, cx - aH, cz - aH, cz + aH, yDeck, 0.1);
      if (info.e) pushFlatRectXZ(asphaltB, cx + aH, xMax, cz - aH, cz + aH, yDeck, 0.1);

      // -----------------------------------------------------------------------
      // B) Road markings (dashed white, double amber highway, shoulder, zebra)
      // -----------------------------------------------------------------------
      if (info.straightX) {
        if (info.isHwy) {
          // Double amber center divider
          pushFlatRectXZ(markAmberB, xMin, xMax, cz - 0.18, cz - 0.06, yMark, 0.2);
          pushFlatRectXZ(markAmberB, xMin, xMax, cz + 0.06, cz + 0.18, yMark, 0.2);
          // Crisp white shoulder edge lines
          pushFlatRectXZ(markWhiteB, xMin, xMax, cz - aH + 0.22, cz - aH + 0.34, yMark, 0.2);
          pushFlatRectXZ(markWhiteB, xMin, xMax, cz + aH - 0.34, cz + aH - 0.22, yMark, 0.2);
        } else {
          // Crisp dashed white centerlines (2 clean dashes per tile)
          pushFlatRectXZ(markWhiteB, xMin + 0.9, xMin + 3.8, cz - 0.09, cz + 0.09, yMark, 0.2);
          pushFlatRectXZ(markWhiteB, xMin + 6.2, xMin + 9.1, cz - 0.09, cz + 0.09, yMark, 0.2);
          // Subtle crisp outer edge guide line on bridges
          if (info.ch === '=') {
            pushFlatRectXZ(markWhiteB, xMin, xMax, cz - aH + 0.18, cz - aH + 0.28, yMark, 0.2);
            pushFlatRectXZ(markWhiteB, xMin, xMax, cz + aH - 0.28, cz + aH - 0.18, yMark, 0.2);
          }
        }
      } else if (info.straightZ) {
        if (info.isHwy) {
          pushFlatRectXZ(markAmberB, cx - 0.18, cx - 0.06, zMin, zMax, yMark, 0.2);
          pushFlatRectXZ(markAmberB, cx + 0.06, cx + 0.18, zMin, zMax, yMark, 0.2);
          pushFlatRectXZ(markWhiteB, cx - aH + 0.22, cx - aH + 0.34, zMin, zMax, yMark, 0.2);
          pushFlatRectXZ(markWhiteB, cx + aH - 0.34, cx + aH - 0.22, zMin, zMax, yMark, 0.2);
        } else {
          pushFlatRectXZ(markWhiteB, cx - 0.09, cx + 0.09, zMin + 0.9, zMin + 3.8, yMark, 0.2);
          pushFlatRectXZ(markWhiteB, cx - 0.09, cx + 0.09, zMin + 6.2, zMin + 9.1, yMark, 0.2);
          if (info.ch === '=') {
            pushFlatRectXZ(markWhiteB, cx - aH + 0.18, cx - aH + 0.28, zMin, zMax, yMark, 0.2);
            pushFlatRectXZ(markWhiteB, cx + aH - 0.28, cx + aH - 0.18, zMin, zMax, yMark, 0.2);
          }
        }
      } else if (info.count >= 3 && isLandRoad(info.ch) && info.ch !== 'U') {
        // Sharp white zebra crosswalks on each connected intersection arm
        const stripes = 5;
        const span = aH * 1.72;
        const stripeW = 0.42;
        const cwLen = 1.25;
        const cwOff = aH + 0.12;

        const addZebraHorizontal = (zCenter) => {
          for (let i = 0; i < stripes; i++) {
            const t = (i + 0.5) / stripes - 0.5;
            const sx = cx + t * span;
            pushFlatRectXZ(markWhiteB, sx - stripeW * 0.5, sx + stripeW * 0.5, zCenter - cwLen * 0.5, zCenter + cwLen * 0.5, yMark, 0.2);
          }
          stats.crosswalkCount++;
        };
        const addZebraVertical = (xCenter) => {
          for (let i = 0; i < stripes; i++) {
            const t = (i + 0.5) / stripes - 0.5;
            const sz = cz + t * span;
            pushFlatRectXZ(markWhiteB, xCenter - cwLen * 0.5, xCenter + cwLen * 0.5, sz - stripeW * 0.5, sz + stripeW * 0.5, yMark, 0.2);
          }
          stats.crosswalkCount++;
        };

        if (info.n && cz - cwOff > zMin + 0.3) addZebraHorizontal(Math.max(zMin + 0.72, cz - cwOff + 0.35));
        if (info.s && cz + cwOff < zMax - 0.3) addZebraHorizontal(Math.min(zMax - 0.72, cz + cwOff - 0.35));
        if (info.w && cx - cwOff > xMin + 0.3) addZebraVertical(Math.max(xMin + 0.72, cx - cwOff + 0.35));
        if (info.e && cx + cwOff < xMax - 0.3) addZebraVertical(Math.min(xMax - 0.72, cx + cwOff - 0.35));
      }

      // -----------------------------------------------------------------------
      // C) Bridges ('='): Ornate Stone Isar vs Clean Concrete Algarve Strait
      // -----------------------------------------------------------------------
      if (info.ch === '=') {
        const runAlongX = info.w || info.e;
        const deckHalf = info.isHwy ? ROAD_METRICS.bridgeHwyDeckHalf : ROAD_METRICS.bridgeDeckHalf;
        const isIsar = ty < 15;
        const walkTopY = isIsar ? 0.22 : 0.2;
        const deckBotY = isIsar ? -0.35 : -0.38;

        if (isIsar) {
          stats.isarBridgeCount++;

          // Raised sandstone pedestrian walkways on both sides + arched stone side fascia
          if (runAlongX) {
            pushBox(isarStoneB, xMin, xMax, 0.0, walkTopY, cz - deckHalf, cz - aH, 0.22);
            pushBox(isarStoneB, xMin, xMax, 0.0, walkTopY, cz + aH, cz + deckHalf, 0.22);
            // Underside slab keeping bridge solid
            pushBox(isarStoneB, xMin, xMax, deckBotY, 0.08, cz - aH, cz + aH, 0.16);

            // Arched sandstone fascia wall on north and south faces
            for (const side of [-1, 1]) {
              const fg = createArchedFasciaGeometry(TILE_SIZE, walkTopY + 0.04, deckBotY, 0.38, 1);
              fg.translate(cx, 0, cz + side * (deckHalf - 0.18));
              isarFasciaGeos.push(fg);

              // Molded cornice band under balustrade + plinth rail
              pushBox(isarTrimB, xMin, xMax, walkTopY, walkTopY + 0.14, cz + side * deckHalf - (side > 0 ? 0.42 : 0), cz + side * deckHalf + (side > 0 ? 0 : 0.42), 0.25);
              // Top molded handrail cap
              const railZ = cz + side * (deckHalf - 0.21);
              pushBox(isarTrimB, xMin, xMax, walkTopY + 0.88, walkTopY + 1.04, railZ - 0.17, railZ + 0.17, 0.25);

              // Turned stone balusters
              const balCount = 7;
              for (let i = 0; i < balCount; i++) {
                const bx = xMin + 0.95 + (i / (balCount - 1)) * (TILE_SIZE - 1.9);
                dummy.position.set(bx, walkTopY + 0.14, railZ);
                dummy.rotation.set(0, 0, 0);
                dummy.scale.set(1, 1, 1);
                dummy.updateMatrix();
                balusterMatrices.push(dummy.matrix.clone());
              }

              // Square carved end pillars with stepped caps
              for (const endX of [xMin + 0.28, xMax - 0.28]) {
                dummy.position.set(endX, walkTopY + 0.56, railZ);
                dummy.rotation.set(0, 0, 0);
                dummy.scale.set(1, 1, 1);
                dummy.updateMatrix();
                pillarMatrices.push(dummy.matrix.clone());
              }
            }
            // Cutwater stone pier buttress dropping into river at east seam
            pushBox(isarTrimB, xMax - 0.34, xMax + 0.34, deckBotY - 0.18, walkTopY + 0.08, cz - deckHalf - 0.32, cz + deckHalf + 0.32, 0.22);
          } else {
            pushBox(isarStoneB, cx - deckHalf, cx - aH, 0.0, walkTopY, zMin, zMax, 0.22);
            pushBox(isarStoneB, cx + aH, cx + deckHalf, 0.0, walkTopY, zMin, zMax, 0.22);
            pushBox(isarStoneB, cx - aH, cx + aH, deckBotY, 0.08, zMin, zMax, 0.16);

            for (const side of [-1, 1]) {
              const fg = createArchedFasciaGeometry(TILE_SIZE, walkTopY + 0.04, deckBotY, 0.38, 1);
              fg.rotateY(Math.PI * 0.5);
              fg.translate(cx + side * (deckHalf - 0.18), 0, cz);
              isarFasciaGeos.push(fg);

              const railX = cx + side * (deckHalf - 0.21);
              pushBox(isarTrimB, railX - 0.21, railX + 0.21, walkTopY, walkTopY + 0.14, zMin, zMax, 0.25);
              pushBox(isarTrimB, railX - 0.17, railX + 0.17, walkTopY + 0.88, walkTopY + 1.04, zMin, zMax, 0.25);

              const balCount = 7;
              for (let i = 0; i < balCount; i++) {
                const bz = zMin + 0.95 + (i / (balCount - 1)) * (TILE_SIZE - 1.9);
                dummy.position.set(railX, walkTopY + 0.14, bz);
                dummy.rotation.set(0, 0, 0);
                dummy.scale.set(1, 1, 1);
                dummy.updateMatrix();
                balusterMatrices.push(dummy.matrix.clone());
              }
              for (const endZ of [zMin + 0.28, zMax - 0.28]) {
                dummy.position.set(railX, walkTopY + 0.56, endZ);
                dummy.rotation.set(0, 0, 0);
                dummy.scale.set(1, 1, 1);
                dummy.updateMatrix();
                pillarMatrices.push(dummy.matrix.clone());
              }
            }
          }
        } else {
          // Clean sunlit coastal concrete Algarve Strait bridge
          stats.algarveBridgeCount++;
          if (runAlongX) {
            pushBox(algarveConcB, xMin, xMax, deckBotY, walkTopY, cz - deckHalf, cz - aH, 0.2);
            pushBox(algarveConcB, xMin, xMax, deckBotY, walkTopY, cz + aH, cz + deckHalf, 0.2);
            pushBox(algarveConcB, xMin, xMax, deckBotY, 0.08, cz - aH, cz + aH, 0.16);
            for (const side of [-1, 1]) {
              const rz = cz + side * (deckHalf - 0.18);
              pushBox(algarveRailB, xMin, xMax, walkTopY, walkTopY + 0.72, rz - 0.14, rz + 0.14, 0.25);
              pushBox(algarveConcB, xMin, xMax, walkTopY + 0.72, walkTopY + 0.86, rz - 0.19, rz + 0.19, 0.25);
            }
          } else {
            pushBox(algarveConcB, cx - deckHalf, cx - aH, deckBotY, walkTopY, zMin, zMax, 0.2);
            pushBox(algarveConcB, cx + aH, cx + deckHalf, deckBotY, walkTopY, zMin, zMax, 0.2);
            pushBox(algarveConcB, cx - aH, cx + aH, deckBotY, 0.08, zMin, zMax, 0.16);
            for (const side of [-1, 1]) {
              const rx = cx + side * (deckHalf - 0.18);
              pushBox(algarveRailB, rx - 0.14, rx + 0.14, walkTopY, walkTopY + 0.72, zMin, zMax, 0.25);
              pushBox(algarveConcB, rx - 0.19, rx + 0.19, walkTopY + 0.72, walkTopY + 0.86, zMin, zMax, 0.25);
            }
            // Twin sturdy coastal piers descending cleanly into turquoise strait
            pushBox(algarveConcB, cx - deckHalf + 0.35, cx - deckHalf + 1.55, deckBotY - 0.24, walkTopY, cz - 0.65, cz + 0.65, 0.2);
            pushBox(algarveConcB, cx + deckHalf - 1.55, cx + deckHalf - 0.35, deckBotY - 0.24, walkTopY, cz - 0.65, cz + 0.65, 0.2);
          }
        }
        continue;
      }

      // -----------------------------------------------------------------------
      // D) Underpass ('U') subtle crisp tunnel-lip accents
      // -----------------------------------------------------------------------
      if (info.ch === 'U') {
        if (info.w && info.e) {
          pushBox(underpassDarkB, xMin + 0.4, xMax - 0.4, 0.04, 0.48, cz - sH, cz - aH - 0.12, 0.2);
          pushBox(underpassDarkB, xMin + 0.4, xMax - 0.4, 0.04, 0.48, cz + aH + 0.12, cz + sH, 0.2);
        } else {
          pushBox(underpassDarkB, cx - sH, cx - aH - 0.12, 0.04, 0.48, zMin + 0.4, zMax - 0.4, 0.2);
          pushBox(underpassDarkB, cx + aH + 0.12, cx + sH, 0.04, 0.48, zMin + 0.4, zMax - 0.4, 0.2);
        }
      }

      // -----------------------------------------------------------------------
      // E) Raised 3D Concrete Sidewalks (y=0.14) with Beveled Curb Sides (y=0.04)
      // -----------------------------------------------------------------------
      const swExtN = info.n ? zMin : cz - sH;
      const swExtS = info.s ? zMax : cz + sH;
      const swExtW = info.w ? xMin : cx - sH;
      const swExtE = info.e ? xMax : cx + sH;

      // North sidewalk strip (if no road to north)
      if (!info.n) {
        pushFlatRectXZ(sidewalkTopB, swExtW, swExtE, cz - sH, cz - cH, Y_SW_TOP, 0.24);
        pushSlopedCurb(cx - aH, cz - aH, cx + aH, cz - aH, Y_CURB_BOT, Y_SW_TOP, 0, -1);
        // Outer back apron dropping gently to ground y=0
        pushBox(curbBevelB, swExtW, swExtE, 0.0, Y_SW_TOP, cz - sH - 0.02, cz - sH + 0.04, 0.2);
      }
      // South sidewalk strip
      if (!info.s) {
        pushFlatRectXZ(sidewalkTopB, swExtW, swExtE, cz + cH, cz + sH, Y_SW_TOP, 0.24);
        pushSlopedCurb(cx + aH, cz + aH, cx - aH, cz + aH, Y_CURB_BOT, Y_SW_TOP, 0, 1);
        pushBox(curbBevelB, swExtW, swExtE, 0.0, Y_SW_TOP, cz + sH - 0.04, cz + sH + 0.02, 0.2);
      }
      // West sidewalk strip
      if (!info.w) {
        pushFlatRectXZ(sidewalkTopB, cx - sH, cx - cH, swExtN, swExtS, Y_SW_TOP, 0.24);
        pushSlopedCurb(cx - aH, cz + aH, cx - aH, cz - aH, Y_CURB_BOT, Y_SW_TOP, -1, 0);
        pushBox(curbBevelB, cx - sH - 0.02, cx - sH + 0.04, 0.0, Y_SW_TOP, swExtN, swExtS, 0.2);
      }
      // East sidewalk strip
      if (!info.e) {
        pushFlatRectXZ(sidewalkTopB, cx + cH, cx + sH, swExtN, swExtS, Y_SW_TOP, 0.24);
        pushSlopedCurb(cx + aH, cz - aH, cx + aH, cz + aH, Y_CURB_BOT, Y_SW_TOP, 1, 0);
        pushBox(curbBevelB, cx + sH - 0.04, cx + sH + 0.02, 0.0, Y_SW_TOP, swExtN, swExtS, 0.2);
      }

      // Inner corner sidewalk pads for L/T/4-way junctions (between adjacent road arms!)
      const addCornerPad = (dx, dz) => {
        const px0 = dx < 0 ? xMin : cx + cH;
        const px1 = dx < 0 ? cx - cH : xMax;
        const pz0 = dz < 0 ? zMin : cz + cH;
        const pz1 = dz < 0 ? cz - cH : zMax;
        pushFlatRectXZ(sidewalkTopB, px0, px1, pz0, pz1, Y_SW_TOP, 0.24);
        // Inner vertical/beveled curb lips facing both road arms
        const ix = dx < 0 ? cx - aH : cx + aH;
        const iz = dz < 0 ? cz - aH : cz + aH;
        pushSlopedCurb(dx < 0 ? xMin : xMax, iz, ix, iz, Y_CURB_BOT, Y_SW_TOP, 0, dz);
        pushSlopedCurb(ix, dz < 0 ? zMin : zMax, ix, iz, Y_CURB_BOT, Y_SW_TOP, dx, 0);
      };
      if (info.n && info.w) addCornerPad(-1, -1);
      if (info.n && info.e) addCornerPad(1, -1);
      if (info.s && info.w) addCornerPad(-1, 1);
      if (info.s && info.e) addCornerPad(1, 1);

      // Fill curb seam strips between side curbs and adjacent corner pads on straight edges
      if (info.n && !info.w) pushFlatRectXZ(sidewalkTopB, cx - cH, cx - aH, zMin, cz - aH, Y_SW_TOP, 0.24);
      if (info.n && !info.e) pushFlatRectXZ(sidewalkTopB, cx + aH, cx + cH, zMin, cz - aH, Y_SW_TOP, 0.24);
      if (info.s && !info.w) pushFlatRectXZ(sidewalkTopB, cx - cH, cx - aH, cz + aH, zMax, Y_SW_TOP, 0.24);
      if (info.s && !info.e) pushFlatRectXZ(sidewalkTopB, cx + aH, cx + cH, cz + aH, zMax, Y_SW_TOP, 0.24);
      if (info.w && !info.n) pushFlatRectXZ(sidewalkTopB, xMin, cx - aH, cz - cH, cz - aH, Y_SW_TOP, 0.24);
      if (info.w && !info.s) pushFlatRectXZ(sidewalkTopB, xMin, cx - aH, cz + aH, cz + cH, Y_SW_TOP, 0.24);
      if (info.e && !info.n) pushFlatRectXZ(sidewalkTopB, cx + aH, xMax, cz - cH, cz - aH, Y_SW_TOP, 0.24);
      if (info.e && !info.s) pushFlatRectXZ(sidewalkTopB, cx + aH, xMax, cz + aH, cz + cH, Y_SW_TOP, 0.24);

      // Extend curb edges along straight arms past corner center
      if (info.n && !info.w) pushSlopedCurb(cx - aH, cz - aH, cx - aH, zMin, Y_CURB_BOT, Y_SW_TOP, -1, 0);
      if (info.n && !info.e) pushSlopedCurb(cx + aH, zMin, cx + aH, cz - aH, Y_CURB_BOT, Y_SW_TOP, 1, 0);
      if (info.s && !info.w) pushSlopedCurb(cx - aH, zMax, cx - aH, cz + aH, Y_CURB_BOT, Y_SW_TOP, -1, 0);
      if (info.s && !info.e) pushSlopedCurb(cx + aH, cz + aH, cx + aH, zMax, Y_CURB_BOT, Y_SW_TOP, 1, 0);
      if (info.w && !info.n) pushSlopedCurb(xMin, cz - aH, cx - aH, cz - aH, Y_CURB_BOT, Y_SW_TOP, 0, -1);
      if (info.w && !info.s) pushSlopedCurb(cx - aH, cz + aH, xMin, cz + aH, Y_CURB_BOT, Y_SW_TOP, 0, 1);
      if (info.e && !info.n) pushSlopedCurb(cx + aH, cz - aH, xMax, cz - aH, Y_CURB_BOT, Y_SW_TOP, 0, -1);
      if (info.e && !info.s) pushSlopedCurb(xMax, cz + aH, cx + aH, cz + aH, Y_CURB_BOT, Y_SW_TOP, 0, 1);

      // -----------------------------------------------------------------------
      // F) Slim Green Planter Strip Insets on wide straight avenue blocks
      // -----------------------------------------------------------------------
      if (!info.isHwy && info.ch === '#' && (tx + ty) % 2 === 0 && ty < 18) {
        if (info.straightX) {
          for (const side of [-1, 1]) {
            const nb = getTile(grid, tx, ty + side);
            if (nb !== '.' && nb !== '^') continue;
            const zOut = cz + side * (sH - 0.14);
            const zIn = cz + side * (sH - 0.56);
            const z0 = Math.min(zOut, zIn);
            const z1 = Math.max(zOut, zIn);
            pushBox(planterSoilB, xMin + 1.4, xMax - 1.4, Y_SW_TOP - 0.01, Y_SW_TOP + 0.02, z0, z1, 0.3);
            pushFlatRectXZ(planterGrassB, xMin + 1.54, xMax - 1.54, z0 + 0.08, z1 - 0.08, Y_SW_TOP + 0.026, 0.3);
            stats.planterStripCount++;
          }
        } else if (info.straightZ) {
          for (const side of [-1, 1]) {
            const nb = getTile(grid, tx + side, ty);
            if (nb !== '.' && nb !== '^') continue;
            const xOut = cx + side * (sH - 0.14);
            const xIn = cx + side * (sH - 0.56);
            const x0 = Math.min(xOut, xIn);
            const x1 = Math.max(xOut, xIn);
            pushBox(planterSoilB, x0, x1, Y_SW_TOP - 0.01, Y_SW_TOP + 0.02, zMin + 1.4, zMax - 1.4, 0.3);
            pushFlatRectXZ(planterGrassB, x0 + 0.08, x1 - 0.08, zMin + 1.54, zMax - 1.54, Y_SW_TOP + 0.026, 0.3);
            stats.planterStripCount++;
          }
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Materials (crisp cel-friendly shading with zero Z-fighting)
  // ---------------------------------------------------------------------------
  const addMergedMesh = (bucket, material, name, castShadow = false) => {
    const geo = finalizeBucket(bucket);
    if (!geo) return null;
    const mesh = new THREE.Mesh(geo, material);
    mesh.name = name;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    group.add(mesh);
    stats.drawCalls++;
    return mesh;
  };

  const asphaltRoadMat = new THREE.MeshLambertMaterial({
    map: asphaltRoadTex,
    color: 0xffffff,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const asphaltHwyMat = new THREE.MeshLambertMaterial({
    map: asphaltHwyTex,
    color: 0xf4f6f9,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const markWhiteMat = new THREE.MeshBasicMaterial({
    color: 0xf6f8fc,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const markAmberMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const sidewalkMat = gradientMap
    ? new THREE.MeshToonMaterial({ map: sidewalkTex, color: 0xffffff, gradientMap })
    : new THREE.MeshLambertMaterial({ map: sidewalkTex, color: 0xffffff });
  const curbMat = gradientMap
    ? new THREE.MeshToonMaterial({ color: 0xc2bcb0, gradientMap })
    : new THREE.MeshLambertMaterial({ color: 0xc2bcb0 });
  const planterSoilMat = new THREE.MeshLambertMaterial({ color: 0x5b4631 });
  const planterGrassMat = gradientMap
    ? new THREE.MeshToonMaterial({ color: 0x4ca64a, gradientMap })
    : new THREE.MeshLambertMaterial({ color: 0x4ca64a });
  const isarStoneMat = gradientMap
    ? new THREE.MeshToonMaterial({ map: sandstoneTex, color: 0xffffff, gradientMap })
    : new THREE.MeshLambertMaterial({ map: sandstoneTex, color: 0xffffff });
  const isarTrimMat = gradientMap
    ? new THREE.MeshToonMaterial({ color: 0xe6d7b9, gradientMap })
    : new THREE.MeshLambertMaterial({ color: 0xe6d7b9 });
  const algarveConcMat = gradientMap
    ? new THREE.MeshToonMaterial({ color: 0xddd8ce, gradientMap })
    : new THREE.MeshLambertMaterial({ color: 0xddd8ce });
  const algarveRailMat = gradientMap
    ? new THREE.MeshToonMaterial({ color: 0xe2e8f0, gradientMap })
    : new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
  const underpassDarkMat = gradientMap
    ? new THREE.MeshToonMaterial({ color: 0x475569, gradientMap })
    : new THREE.MeshLambertMaterial({ color: 0x475569 });

  addMergedMesh(roadAsphaltB, asphaltRoadMat, 'roadAsphalt');
  addMergedMesh(hwyAsphaltB, asphaltHwyMat, 'highwayAsphalt');
  addMergedMesh(markWhiteB, markWhiteMat, 'markingsWhite');
  addMergedMesh(markAmberB, markAmberMat, 'markingsAmber');
  addMergedMesh(sidewalkTopB, sidewalkMat, 'sidewalksTop');
  addMergedMesh(curbBevelB, curbMat, 'sidewalkCurbs');
  addMergedMesh(planterSoilB, planterSoilMat, 'planterSoil');
  addMergedMesh(planterGrassB, planterGrassMat, 'planterGrass');
  addMergedMesh(isarStoneB, isarStoneMat, 'isarBridgeDeck');
  addMergedMesh(isarTrimB, isarTrimMat, 'isarBridgeTrim');
  addMergedMesh(algarveConcB, algarveConcMat, 'algarveBridgeDeck');
  addMergedMesh(algarveRailB, algarveRailMat, 'algarveBridgeRail');
  addMergedMesh(underpassDarkB, underpassDarkMat, 'underpassWalls');

  // Merged arched stone fascia for Isar bridges (1 draw call!)
  if (isarFasciaGeos.length > 0) {
    const normalized = isarFasciaGeos.map(normalizeForMerge);
    const mergedFascia = mergeGeometries(normalized, false);
    for (const g of isarFasciaGeos) g.dispose();
    for (const g of normalized) g.dispose();
    if (mergedFascia) {
      const fasciaMesh = new THREE.Mesh(mergedFascia, isarStoneMat);
      fasciaMesh.name = 'isarBridgeArches';
      group.add(fasciaMesh);
      stats.drawCalls++;
    }
  }

  // Instanced turned sandstone balusters (1 draw call for all bridges!)
  if (balusterMatrices.length > 0) {
    const balGeo = createTurnedBalusterGeometry();
    const balInst = new THREE.InstancedMesh(balGeo, isarTrimMat, balusterMatrices.length);
    balInst.name = 'isarBridgeBalusters';
    for (let i = 0; i < balusterMatrices.length; i++) {
      balInst.setMatrixAt(i, balusterMatrices[i]);
    }
    balInst.instanceMatrix.needsUpdate = true;
    group.add(balInst);
    stats.balusterCount = balusterMatrices.length;
    stats.drawCalls++;
  }

  // Instanced carved sandstone bridge pillars with caps (1 draw call!)
  if (pillarMatrices.length > 0) {
    const base = new THREE.BoxGeometry(0.46, 0.92, 0.46);
    const cap = new THREE.BoxGeometry(0.58, 0.14, 0.58);
    cap.translate(0, 0.52, 0);
    const pillarGeo = mergeGeometries([normalizeForMerge(base), normalizeForMerge(cap)], false);
    base.dispose();
    cap.dispose();
    const pillarInst = new THREE.InstancedMesh(pillarGeo, isarTrimMat, pillarMatrices.length);
    pillarInst.name = 'isarBridgePillars';
    for (let i = 0; i < pillarMatrices.length; i++) {
      pillarInst.setMatrixAt(i, pillarMatrices[i]);
    }
    pillarInst.instanceMatrix.needsUpdate = true;
    group.add(pillarInst);
    stats.pillarCount = pillarMatrices.length;
    stats.drawCalls++;
  }

  return { group, stats };
}
