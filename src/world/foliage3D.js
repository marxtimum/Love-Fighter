// Project Love Fighter v3.2.0 — Instanced 3D Foliage, Willows, River Bollards, Palms & Agaves
// Aesthetic: GTA San Andreas × crisp Neo-Retro Pop-Art cel-shading (golden afternoon)

import * as THREE from 'three';

const TILE_SIZE = 10;
const WATER_Y = -0.26;
const SIDEWALK_Y = 0.14;
const ROAD_CHARS = new Set(['#', 'H', 'U', '=']);

function hash01(seed) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function getTile(grid, tx, ty) {
  if (!Array.isArray(grid) || ty < 0 || ty >= grid.length) return '~';
  const row = grid[ty];
  if (!row || tx < 0 || tx >= row.length) return '~';
  return row[tx];
}

function isNearTile(grid, tx, ty, charSet) {
  return (
    charSet.has(getTile(grid, tx + 1, ty)) ||
    charSet.has(getTile(grid, tx - 1, ty)) ||
    charSet.has(getTile(grid, tx, ty + 1)) ||
    charSet.has(getTile(grid, tx, ty - 1))
  );
}

/**
 * Resolves either world coords ({ x, z, y? } / { wx, wz, wy? }) or tile coords ({ tileX, tileY } / { tx, ty } / { x, y }).
 */
function resolveWorldPos(item, defaultY = 0) {
  if (!item) return null;
  if (Array.isArray(item)) {
    if (item.length >= 3) return { x: item[0], y: item[1], z: item[2] };
    return { x: item[0], y: defaultY, z: item[1] };
  }
  if (typeof item.z === 'number') {
    return {
      x: Number.isFinite(item.x) ? item.x : (item.wx ?? 0),
      y: Number.isFinite(item.y) ? item.y : defaultY,
      z: item.z,
    };
  }
  if (typeof item.wz === 'number') {
    return {
      x: Number.isFinite(item.wx) ? item.wx : (item.x ?? 0),
      y: Number.isFinite(item.wy) ? item.wy : (Number.isFinite(item.y) ? item.y : defaultY),
      z: item.wz,
    };
  }
  if (typeof item.tileX === 'number' && typeof item.tileY === 'number') {
    const cx = Number.isInteger(item.tileX) ? item.tileX + 0.5 : item.tileX;
    const cy = Number.isInteger(item.tileY) ? item.tileY + 0.5 : item.tileY;
    return { x: cx * TILE_SIZE, y: defaultY, z: cy * TILE_SIZE };
  }
  if (typeof item.tx === 'number' && typeof item.ty === 'number') {
    const cx = Number.isInteger(item.tx) ? item.tx + 0.5 : item.tx;
    const cy = Number.isInteger(item.ty) ? item.ty + 0.5 : item.ty;
    return { x: cx * TILE_SIZE, y: defaultY, z: cy * TILE_SIZE };
  }
  if (typeof item.x === 'number' && typeof item.y === 'number') {
    // Pure 2D {x, y} without z: treat small grid-range pairs as tile coords, large as world coords
    if (item.x <= 40 && item.y <= 26) {
      return { x: item.x * TILE_SIZE, y: defaultY, z: item.y * TILE_SIZE };
    }
    return { x: item.x, y: defaultY, z: item.y };
  }
  return null;
}

/**
 * Creates a MeshToonMaterial with smooth instance-aware vertex-shader wind sway.
 * Uses uv.y as the normalized bend factor (0 = anchored, 1 = free swaying tip).
 */
function createWindToonMaterial(colorHex, gradientMap, opts = {}, windUniforms = []) {
  const amp = opts.amp ?? 0.14;
  const freq = opts.freq ?? 1.85;
  const phaseScale = opts.phaseScale ?? 0.24;
  const tipPower = opts.tipPower ?? 1.45;
  const verticalBounce = opts.verticalBounce ?? 0.0;
  const cacheKey = opts.cacheKey ?? `plf_wind_${amp.toFixed(3)}_${freq.toFixed(2)}_${tipPower.toFixed(2)}`;

  const mat = new THREE.MeshToonMaterial({
    color: colorHex,
    gradientMap: gradientMap || undefined,
    side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
  });

  const uTime = { value: 0 };
  windUniforms.push(uTime);

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.uniforms.uWindAmp = { value: amp };
    shader.uniforms.uWindFreq = { value: freq };
    shader.uniforms.uPhaseScale = { value: phaseScale };
    shader.uniforms.uTipPower = { value: tipPower };
    shader.uniforms.uWindBounce = { value: verticalBounce };

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      /* glsl */ `
      #include <common>
      uniform float uTime;
      uniform float uWindAmp;
      uniform float uWindFreq;
      uniform float uPhaseScale;
      uniform float uTipPower;
      uniform float uWindBounce;
      `
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      /* glsl */ `
      #include <begin_vertex>
      float wFactor = pow(clamp(uv.y, 0.0, 1.0), uTipPower);
      #ifdef USE_INSTANCING
        vec2 wAnchor = instanceMatrix[3].xz;
      #else
        vec2 wAnchor = position.xz;
      #endif
      float wPhase = (wAnchor.x * 0.85 + wAnchor.y * 1.15) * uPhaseScale;
      float wGust = sin(uTime * uWindFreq + wPhase) + 0.42 * sin(uTime * (uWindFreq * 1.9) + wPhase * 1.7 + 1.3);
      transformed.x += wGust * uWindAmp * wFactor;
      transformed.z += cos(uTime * (uWindFreq * 0.78) + wPhase * 0.9) * uWindAmp * 0.55 * wFactor;
      transformed.y += wGust * uWindBounce * wFactor;
      `
    );
  };
  mat.customProgramCacheKey = () => cacheKey;
  return mat;
}

function makeToonMat(colorHex, gradientMap, extra = {}) {
  return new THREE.MeshToonMaterial({
    color: colorHex,
    gradientMap: gradientMap || undefined,
    ...extra,
  });
}

/**
 * Merges a small array of plain { pos, norm, uv, idx } parts into one indexed BufferGeometry.
 */
function mergeParts(parts) {
  let totalVerts = 0;
  let totalIdx = 0;
  for (const p of parts) {
    totalVerts += p.pos.length / 3;
    totalIdx += p.idx.length;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new Uint32Array(totalIdx);

  let vOff = 0;
  let iOff = 0;
  for (const p of parts) {
    positions.set(p.pos, vOff * 3);
    normals.set(p.norm, vOff * 3);
    uvs.set(p.uv, vOff * 2);
    for (let k = 0; k < p.idx.length; k++) {
      indices[iOff + k] = p.idx[k] + vOff;
    }
    vOff += p.pos.length / 3;
    iOff += p.idx.length;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  return geo;
}

/**
 * Crossed curved 5-blade grass tuft geometry (base y=0, tips y=0.52..0.84).
 * Normals blended softly upward for sunny even cel-shading.
 */
function createGrassTuftGeometry() {
  const bladeConfigs = [
    { angle: 0.0, height: 0.78, width: 0.14, lean: 0.36, off: 0.05 },
    { angle: 1.26, height: 0.68, width: 0.13, lean: 0.31, off: 0.08 },
    { angle: 2.52, height: 0.82, width: 0.14, lean: 0.4, off: 0.06 },
    { angle: 3.78, height: 0.62, width: 0.12, lean: 0.28, off: 0.09 },
    { angle: 5.04, height: 0.74, width: 0.13, lean: 0.34, off: 0.07 },
  ];

  const parts = [];
  const segs = 3;

  for (const b of bladeConfigs) {
    const ca = Math.cos(b.angle);
    const sa = Math.sin(b.angle);
    const tx = -sa;
    const tz = ca;

    const pos = [];
    const norm = [];
    const uv = [];
    const idx = [];

    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const arch = b.lean * t * t;
      const cy = b.height * (t - 0.12 * t * t * t);
      const cx = ca * (b.off + arch);
      const cz = sa * (b.off + arch);
      const halfW = b.width * (1 - t * 0.88);

      // Softly blended upward normal prevents dark back-lit silhouettes on sunny lawns
      const nx = ca * 0.28;
      const ny = 0.92;
      const nz = sa * 0.28;
      const nl = Math.hypot(nx, ny, nz) || 1;

      if (s === segs) {
        pos.push(cx, cy, cz);
        norm.push(nx / nl, ny / nl, nz / nl);
        uv.push(0.5, 1.0);
      } else {
        pos.push(cx - tx * halfW, cy, cz - tz * halfW);
        pos.push(cx + tx * halfW, cy, cz + tz * halfW);
        norm.push(nx / nl, ny / nl, nz / nl, nx / nl, ny / nl, nz / nl);
        uv.push(0, t, 1, t);
      }
    }

    for (let s = 0; s < segs - 1; s++) {
      const r0 = s * 2;
      const r1 = (s + 1) * 2;
      idx.push(r0, r0 + 1, r1 + 1, r0, r1 + 1, r1);
    }
    const lastPair = (segs - 1) * 2;
    const tip = segs * 2;
    idx.push(lastPair, lastPair + 1, tip);

    parts.push({ pos, norm, uv, idx });
  }

  return mergeParts(parts);
}

/**
 * Hanging curved willow frond ribbon (uv.y = 0 anchored at crown top, uv.y = 1 swaying tip at bottom).
 */
function createWillowDrapeGeometry() {
  const segs = 5;
  const length = 3.45;
  const pos = [];
  const norm = [];
  const uv = [];
  const idx = [];

  for (let s = 0; s <= segs; s++) {
    const t = s / segs;
    const y = -length * t;
    const out = Math.sin(t * 1.45) * 0.42;
    const halfW = 0.21 * (1 - t * 0.66) + 0.04 * Math.sin(t * Math.PI);

    pos.push(-halfW, y, out);
    pos.push(halfW, y, out);
    norm.push(0, 0.28, 0.96, 0, 0.28, 0.96);
    uv.push(0, t, 1, t);
  }
  for (let s = 0; s < segs; s++) {
    const r0 = s * 2;
    const r1 = (s + 1) * 2;
    idx.push(r0, r0 + 1, r1 + 1, r0, r1 + 1, r1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Arched V-folded palm frond blade pointing along +X (uv.y = 0 at trunk crown, uv.y = 1 at drooping tip).
 */
function createPalmFrondGeometry() {
  const segs = 6;
  const len = 3.65;
  const pos = [];
  const uv = [];
  const idx = [];

  for (let s = 0; s <= segs; s++) {
    const t = s / segs;
    const x = len * t;
    const archY = Math.sin(t * Math.PI * 0.85) * 0.95 - t * t * 1.65;
    const halfW = Math.sin(Math.pow(t, 0.72) * Math.PI) * 0.62 + (s === 0 ? 0.06 : 0.0);
    const droopV = -halfW * 0.36;

    // 3 vertices across: left leaflet edge, raised spine ridge, right leaflet edge
    pos.push(x, archY + droopV, -halfW);
    pos.push(x, archY + 0.05, 0);
    pos.push(x, archY + droopV, halfW);
    uv.push(0, t, 0.5, t, 1, t);
  }

  for (let s = 0; s < segs; s++) {
    const a = s * 3;
    const b = (s + 1) * 3;
    idx.push(a, b, b + 1, a, b + 1, a + 1);
    idx.push(a + 1, b + 1, b + 2, a + 1, b + 2, a + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Stylized Mediterranean coastal agave succulent rosette (2 spiral tiers of curved thick blades).
 */
function createAgaveRosetteGeometry() {
  const parts = [];
  const tiers = [
    { count: 7, len: 1.42, width: 0.28, pitch: 0.42, bend: 0.36, yOff: 0.08 },
    { count: 5, len: 1.05, width: 0.23, pitch: 0.88, bend: 0.22, yOff: 0.14 },
  ];

  for (let ti = 0; ti < tiers.length; ti++) {
    const tier = tiers[ti];
    for (let i = 0; i < tier.count; i++) {
      const yaw = (i / tier.count) * Math.PI * 2 + ti * 0.52;
      const ca = Math.cos(yaw);
      const sa = Math.sin(yaw);
      const sx = -sa;
      const sz = ca;

      const pos = [];
      const norm = [];
      const uv = [];
      const idx = [];
      const segs = 3;

      for (let s = 0; s <= segs; s++) {
        const t = s / segs;
        const r = tier.len * t * Math.cos(tier.pitch * (1 - t * 0.22));
        const y = tier.yOff + tier.len * t * Math.sin(tier.pitch) - tier.bend * t * t;
        const w = tier.width * (1 - t * 0.92);
        const cx = ca * r;
        const cz = sa * r;
        if (s === segs) {
          pos.push(cx, y, cz);
          norm.push(ca * 0.35, 0.88, sa * 0.35);
          uv.push(0.5, 1);
        } else {
          pos.push(cx - sx * w, y + w * 0.24, cz - sz * w);
          pos.push(cx, y - w * 0.08, cz);
          pos.push(cx + sx * w, y + w * 0.24, cz + sz * w);
          norm.push(ca * 0.25 - sx * 0.3, 0.9, sa * 0.25 - sz * 0.3);
          norm.push(ca * 0.25, 0.96, sa * 0.25);
          norm.push(ca * 0.25 + sx * 0.3, 0.9, sa * 0.25 + sz * 0.3);
          uv.push(0, t, 0.5, t, 1, t);
        }
      }

      for (let s = 0; s < segs - 1; s++) {
        const a = s * 3;
        const b = (s + 1) * 3;
        idx.push(a, b, b + 1, a, b + 1, a + 1);
        idx.push(a + 1, b + 1, b + 2, a + 1, b + 2, a + 2);
      }
      const lp = (segs - 1) * 3;
      const tip = segs * 3;
      idx.push(lp, tip, lp + 1, lp + 1, tip, lp + 2);
      parts.push({ pos, norm, uv, idx });
    }
  }

  const merged = mergeParts(parts);
  merged.computeVertexNormals();
  return merged;
}

/**
 * Creates a tapered curved trunk BufferGeometry along a CatmullRomCurve3.
 */
function createTaperedBranchGeometry(curve, tubularSegs, radialSegs, rStart, rEnd) {
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const pos = [];
  const uv = [];
  const idx = [];

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const p = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    // Slight ridge wave on roots/bark
    const r = rStart + (rEnd - rStart) * t;
    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const ang = u * Math.PI * 2;
      const sin = Math.sin(ang);
      const cos = Math.cos(ang);
      const vx = p.x + r * (cos * N.x + sin * B.x);
      const vy = p.y + r * (cos * N.y + sin * B.y);
      const vz = p.z + r * (cos * N.z + sin * B.z);
      pos.push(vx, vy, vz);
      uv.push(u, t);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      idx.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a segmented Algarve curved palm trunk along a gentle S/arc curve.
 */
function createSegmentedPalmTrunkGeometry(curve, segments = 10, radialSegs = 7, rBase = 0.42, rTop = 0.19) {
  const parts = [];
  const up = new THREE.Vector3(0, 1, 0);
  const quat = new THREE.Quaternion();
  const dir = new THREE.Vector3();

  for (let i = 0; i < segments; i++) {
    const t0 = i / segments;
    const t1 = (i + 1) / segments;
    const p0 = curve.getPointAt(t0);
    const p1 = curve.getPointAt(t1);
    const mid = p0.clone().add(p1).multiplyScalar(0.5);
    const segLen = p0.distanceTo(p1) * 1.12;
    dir.copy(p1).sub(p0).normalize();
    quat.setFromUnitVectors(up, dir);

    const baseR = rBase + (rTop - rBase) * t0;
    const topR = rBase + (rTop - rBase) * t1;
    // Slight flared bark collar on each segment for authentic palm silhouette
    const cyl = new THREE.CylinderGeometry(topR * 1.09, baseR * 0.94, segLen, radialSegs, 1);
    cyl.applyQuaternion(quat);
    cyl.translate(mid.x, mid.y, mid.z);

    parts.push({
      pos: Array.from(cyl.attributes.position.array),
      norm: Array.from(cyl.attributes.normal.array),
      uv: Array.from(cyl.attributes.uv.array),
      idx: Array.from(cyl.index.array),
    });
    cyl.dispose();
  }

  return mergeParts(parts);
}

/**
 * Fallback deterministic generators from grid when layout arrays are absent or empty.
 */
function deriveGrassFromGrid(grid, targetCount = 2100) {
  if (!Array.isArray(grid) || grid.length === 0) return [];
  const h = grid.length;
  const w = grid[0].length;
  const candidates = [];
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      const ch = getTile(grid, tx, ty);
      if (ch === '.' || ch === '^') {
        candidates.push({ tx, ty, weight: isNearTile(grid, tx, ty, new Set(['~'])) ? 1.35 : 1.0 });
      }
    }
  }
  if (candidates.length === 0) return [];

  const tufts = [];
  const perTile = Math.max(1, Math.ceil(targetCount / candidates.length));
  for (const c of candidates) {
    const n = Math.max(1, Math.round(perTile * c.weight));
    for (let i = 0; i < n && tufts.length < targetCount; i++) {
      const s = `g_${c.tx}_${c.ty}_${i}`;
      const ox = (hash01(`${s}_x`) - 0.5) * (TILE_SIZE * 0.9);
      const oz = (hash01(`${s}_z`) - 0.5) * (TILE_SIZE * 0.9);
      tufts.push({
        x: (c.tx + 0.5) * TILE_SIZE + ox,
        y: 0,
        z: (c.ty + 0.5) * TILE_SIZE + oz,
        scale: 0.72 + hash01(`${s}_sc`) * 0.68,
        rot: hash01(`${s}_r`) * Math.PI * 2,
      });
    }
  }
  return tufts;
}

function deriveFlowerBushesFromGrid(grid) {
  if (!Array.isArray(grid) || grid.length === 0) return [];
  const h = grid.length;
  const w = grid[0].length;
  const out = [];
  for (let ty = 0; ty < Math.min(h, 16); ty++) {
    for (let tx = 0; tx < w; tx++) {
      if (getTile(grid, tx, ty) !== '.') continue;
      if (!isNearTile(grid, tx, ty, ROAD_CHARS) && hash01(`fb_p_${tx}_${ty}`) > 0.38) continue;
      if (hash01(`fb_k_${tx}_${ty}`) > 0.55) continue;
      const count = hash01(`fb_c_${tx}_${ty}`) > 0.58 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const s = `fb_${tx}_${ty}_${i}`;
        out.push({
          x: (tx + 0.5) * TILE_SIZE + (hash01(`${s}_x`) - 0.5) * 6.8,
          y: SIDEWALK_Y * 0.5,
          z: (ty + 0.5) * TILE_SIZE + (hash01(`${s}_z`) - 0.5) * 6.8,
          scale: 0.75 + hash01(`${s}_sc`) * 0.5,
        });
      }
    }
  }
  return out;
}

function deriveWillowsAndBollardsFromGrid(grid) {
  const willows = [];
  const bollards = [];
  if (!Array.isArray(grid) || grid.length === 0) return { willows, bollards };

  const h = Math.min(grid.length, 15);
  const w = grid[0].length;
  const WATER = new Set(['~']);

  for (let ty = 1; ty < h; ty++) {
    for (let tx = 1; tx < w - 1; tx++) {
      const ch = getTile(grid, tx, ty);
      if (ch === '.' && isNearTile(grid, tx, ty, WATER)) {
        if (hash01(`wil_${tx}_${ty}`) < 0.42) {
          // Shift slightly toward nearest water edge
          let dx = 0;
          let dz = 0;
          if (getTile(grid, tx + 1, ty) === '~') dx = 1;
          else if (getTile(grid, tx - 1, ty) === '~') dx = -1;
          if (getTile(grid, tx, ty + 1) === '~') dz = 1;
          else if (getTile(grid, tx, ty - 1) === '~') dz = -1;
          willows.push({
            x: (tx + 0.5) * TILE_SIZE + dx * 2.8 + (hash01(`wx_${tx}_${ty}`) - 0.5) * 2.2,
            y: 0,
            z: (ty + 0.5) * TILE_SIZE + dz * 2.8 + (hash01(`wz_${tx}_${ty}`) - 0.5) * 2.2,
            scale: 0.88 + hash01(`ws_${tx}_${ty}`) * 0.36,
            leanAngle: Math.atan2(dz || 0.2, dx || 0.3),
          });
        }
      }
      if (ch === '~' && isNearTile(grid, tx, ty, new Set(['.']))) {
        if (hash01(`bol_${tx}_${ty}`) < 0.52) {
          // Place bollard pair close to land bank
          let dx = 0;
          let dz = 0;
          if (getTile(grid, tx + 1, ty) === '.') dx = 1;
          else if (getTile(grid, tx - 1, ty) === '.') dx = -1;
          if (getTile(grid, tx, ty + 1) === '.') dz = 1;
          else if (getTile(grid, tx, ty - 1) === '.') dz = -1;
          const bx = (tx + 0.5) * TILE_SIZE + dx * 3.4;
          const bz = (ty + 0.5) * TILE_SIZE + dz * 3.4;
          bollards.push({ x: bx, z: bz, height: 1.05 + hash01(`bh_${tx}_${ty}`) * 0.35 });
          bollards.push({
            x: bx + (dz !== 0 ? 1.45 : 0),
            z: bz + (dx !== 0 ? 1.45 : 0),
            height: 0.85 + hash01(`bh2_${tx}_${ty}`) * 0.35,
          });
        }
      }
    }
  }
  return { willows, bollards };
}

function derivePalmsAndAgavesFromGrid(grid) {
  const palms = [];
  const agaves = [];
  if (!Array.isArray(grid) || grid.length === 0) return { palms, agaves };

  const h = grid.length;
  const w = grid[0].length;
  for (let ty = 18; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      if (getTile(grid, tx, ty) !== ',') continue;
      const seed = `alg_${tx}_${ty}`;
      if (hash01(`pm_${seed}`) < 0.34) {
        palms.push({
          x: (tx + 0.5) * TILE_SIZE + (hash01(`px_${seed}`) - 0.5) * 6.0,
          y: 0,
          z: (ty + 0.5) * TILE_SIZE + (hash01(`pz_${seed}`) - 0.5) * 6.0,
          scale: 0.85 + hash01(`ps_${seed}`) * 0.48,
          leanDir: hash01(`pd_${seed}`) * Math.PI * 2,
        });
      }
      if (hash01(`ag_${seed}`) < 0.55) {
        const cnt = 1 + (hash01(`agc_${seed}`) > 0.5 ? 1 : 0);
        for (let i = 0; i < cnt; i++) {
          const sa = `${seed}_${i}`;
          agaves.push({
            x: (tx + 0.5) * TILE_SIZE + (hash01(`ax_${sa}`) - 0.5) * 7.6,
            y: 0,
            z: (ty + 0.5) * TILE_SIZE + (hash01(`az_${sa}`) - 0.5) * 7.6,
            scale: 0.72 + hash01(`as_${sa}`) * 0.58,
            rot: hash01(`ar_${sa}`) * Math.PI * 2,
          });
        }
      }
    }
  }
  return { palms, agaves };
}

/**
 * Builds all instanced 3D foliage: grass tufts with wind sway, flowering bushes,
 * weeping willows & wooden river bollards along Isar (y < 15), and curved Algarve
 * palms & coastal agaves near ',' beach tiles (y >= 18).
 */
export function buildFoliage3D(layout = {}, grid = [], gradientMap = null) {
  const group = new THREE.Group();
  group.name = 'Foliage3D';

  const windUniforms = [];
  const disposableGeos = [];
  const disposableMats = [];
  const trackGeo = (g) => {
    disposableGeos.push(g);
    return g;
  };
  const trackMat = (m) => {
    disposableMats.push(m);
    return m;
  };

  const counts = {
    grassTufts: 0,
    flowerBushes: 0,
    bushLobes: 0,
    flowerDots: 0,
    willows: 0,
    willowFronds: 0,
    riverBollards: 0,
    palms: 0,
    palmFronds: 0,
    agaves: 0,
  };

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  // =========================================================================
  // 1) INSTANCED 3D GRASS TUFTS (1,800–2,400 instances, single draw call!)
  // =========================================================================
  const rawGrass = Array.isArray(layout?.grassClusters) && layout.grassClusters.length > 0
    ? layout.grassClusters
    : deriveGrassFromGrid(grid, 2100);

  // Expand clusters if entries represent cluster centers with count/radius
  const grassItems = [];
  for (let i = 0; i < rawGrass.length; i++) {
    const entry = rawGrass[i];
    const p = resolveWorldPos(entry, 0);
    if (!p) continue;
    if (entry && typeof entry.count === 'number' && entry.count > 1) {
      const radius = Number.isFinite(entry.radius) ? entry.radius : 3.2;
      for (let k = 0; k < entry.count; k++) {
        const s = `gc_${i}_${k}`;
        const a = hash01(`${s}_a`) * Math.PI * 2;
        const r = Math.sqrt(hash01(`${s}_r`)) * radius;
        grassItems.push({
          x: p.x + Math.cos(a) * r,
          y: p.y,
          z: p.z + Math.sin(a) * r,
          scale: (entry.scale ?? 1) * (0.68 + hash01(`${s}_s`) * 0.68),
          rot: hash01(`${s}_rot`) * Math.PI * 2,
          color: entry.color || null,
        });
      }
    } else {
      grassItems.push({
        x: p.x,
        y: p.y,
        z: p.z,
        scale: entry?.scale ?? (0.75 + hash01(`gt_${i}_s`) * 0.65),
        rot: entry?.rotY ?? entry?.rot ?? entry?.rotation ?? (hash01(`gt_${i}_r`) * Math.PI * 2),
        color: entry?.color || null,
        biome: entry?.biome || null,
        hueShift: entry?.hueShift ?? 0,
      });
    }
  }

  // Clamp cleanly so grass draw stays silky fast
  const MAX_GRASS = 2400;
  const grassCount = Math.min(grassItems.length, MAX_GRASS);
  if (grassCount > 0) {
    const grassGeo = trackGeo(createGrassTuftGeometry());
    const grassMat = trackMat(
      createWindToonMaterial(
        0xffffff,
        gradientMap,
        {
          amp: 0.16,
          freq: 2.1,
          phaseScale: 0.28,
          tipPower: 1.5,
          doubleSide: true,
          cacheKey: 'plf_grass_wind_v1',
        },
        windUniforms
      )
    );
    const grassMesh = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
    grassMesh.name = 'GrassTuftsInstanced';
    grassMesh.frustumCulled = false;
    grassMesh.receiveShadow = true;
    grassMesh.castShadow = false;

    const grassPalette = [
      '#bef264', // sunlit Palworld chartreuse tip
      '#a3e635', // golden-lit lime
      '#d9f99d', // bright meadow highlight
      '#84cc16', // rich sunlit lime
      '#4ade80', // vibrant spring green
      '#22c55e', // crisp emerald contrast
      '#15803d', // deep shadow-blade contrast
      '#fde047', // occasional sunny dandelion/buttercup tuft
    ];
    const dunePalette = ['#bef264', '#a3b354', '#eab308'];
    const riverPalette = ['#4ade80', '#a3e635', '#16a34a'];
    const hillPalette = ['#a3e635', '#84cc16', '#22c55e'];

    for (let i = 0; i < grassCount; i++) {
      const g = grassItems[i];
      const sc = (g.scale || 1.0) * 1.58;
      dummy.position.set(g.x, g.y, g.z);
      dummy.rotation.set(0, g.rot, 0);
      dummy.scale.set(sc, sc * (0.95 + hash01(`gy_${i}`) * 0.48), sc);
      dummy.updateMatrix();
      grassMesh.setMatrixAt(i, dummy.matrix);

      const pal =
        g.biome === 'dune'
          ? dunePalette
          : g.biome === 'riverbank'
            ? riverPalette
            : g.biome === 'hill'
              ? hillPalette
              : grassPalette;
      color.set(pal[Math.floor(hash01(`gcol_${i}`) * pal.length)]);
      if (g.hueShift) color.offsetHSL(g.hueShift * 0.3, 0, 0);
      grassMesh.setColorAt(i, color);
    }
    grassMesh.instanceMatrix.needsUpdate = true;
    if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
    group.add(grassMesh);
    counts.grassTufts = grassCount;
  }

  // =========================================================================
  // 2) FLOWERING SIDEWALK & PARK BUSHES (clustered domes + pastel dots)
  // =========================================================================
  const bushList = Array.isArray(layout?.flowerBushes) && layout.flowerBushes.length > 0
    ? layout.flowerBushes
    : deriveFlowerBushesFromGrid(grid);

  const lobeTransforms = [];
  const flowerTransforms = [];
  const bushPalette = ['#4d9a3d', '#5eab45', '#6cb34d', '#3e8636', '#79b446'];
  const flowerPalette = ['#f9a8d4', '#fbcfe8', '#fef9c3', '#fffbeb', '#fda4af', '#e9d5ff'];

  for (let i = 0; i < bushList.length; i++) {
    const b = bushList[i];
    const p = resolveWorldPos(b, SIDEWALK_Y * 0.35);
    if (!p) continue;
    const sc = b.scale ?? 1.0;
    const lobeCount = 3 + (hash01(`bln_${i}`) > 0.45 ? 1 : 0);
    const blossomHex = b.colorHex || b.flowerColor || null;

    for (let l = 0; l < lobeCount; l++) {
      const s = `bl_${i}_${l}`;
      const ang = (l / lobeCount) * Math.PI * 2 + hash01(`${s}_a`) * 0.7;
      const dist = (l === 0 ? 0.08 : 0.46 + hash01(`${s}_d`) * 0.24) * sc;
      const rx = (0.58 + hash01(`${s}_rx`) * 0.24) * sc;
      const ry = (0.44 + hash01(`${s}_ry`) * 0.22) * sc;
      const rz = (0.55 + hash01(`${s}_rz`) * 0.24) * sc;
      const lx = p.x + Math.cos(ang) * dist;
      const ly = p.y + ry * 0.62;
      const lz = p.z + Math.sin(ang) * dist;

      lobeTransforms.push({
        x: lx,
        y: ly,
        z: lz,
        rx,
        ry,
        rz,
        rotY: b.rotY ?? hash01(`${s}_ry2`) * Math.PI * 2,
        color: b.foliageColor || bushPalette[Math.floor(hash01(`${s}_c`) * bushPalette.length)],
      });

      // Tiny pastel pink/cream flower dots clustered on sunny outer upper hemisphere
      const dots = 2 + (hash01(`${s}_fd`) > 0.45 ? 1 : 0);
      for (let f = 0; f < dots; f++) {
        const fs = `${s}_f_${f}`;
        const fa = hash01(`${fs}_a`) * Math.PI * 2;
        const fe = 0.25 + hash01(`${fs}_e`) * 0.9;
        const fr = 0.96;
        flowerTransforms.push({
          x: lx + Math.cos(fa) * Math.cos(fe) * rx * fr,
          y: ly + Math.sin(fe) * ry * fr,
          z: lz + Math.sin(fa) * Math.cos(fe) * rz * fr,
          scale: (0.85 + hash01(`${fs}_sc`) * 0.55) * sc,
          color:
            blossomHex && f < 2
              ? blossomHex
              : flowerPalette[Math.floor(hash01(`${fs}_c`) * flowerPalette.length)],
        });
      }
    }
    counts.flowerBushes++;
  }

  if (lobeTransforms.length > 0) {
    const lobeGeo = trackGeo(new THREE.IcosahedronGeometry(1, 0));
    const lobeMat = trackMat(makeToonMat(0xffffff, gradientMap));
    const lobeMesh = new THREE.InstancedMesh(lobeGeo, lobeMat, lobeTransforms.length);
    lobeMesh.name = 'FlowerBushLobesInstanced';
    lobeMesh.castShadow = false;
    lobeMesh.receiveShadow = true;

    for (let i = 0; i < lobeTransforms.length; i++) {
      const l = lobeTransforms[i];
      dummy.position.set(l.x, l.y, l.z);
      dummy.rotation.set(0, l.rotY, 0);
      dummy.scale.set(l.rx, l.ry, l.rz);
      dummy.updateMatrix();
      lobeMesh.setMatrixAt(i, dummy.matrix);
      color.set(l.color);
      lobeMesh.setColorAt(i, color);
    }
    lobeMesh.instanceMatrix.needsUpdate = true;
    if (lobeMesh.instanceColor) lobeMesh.instanceColor.needsUpdate = true;
    group.add(lobeMesh);
    counts.bushLobes = lobeTransforms.length;
  }

  if (flowerTransforms.length > 0) {
    const flowerGeo = trackGeo(new THREE.OctahedronGeometry(0.12, 0));
    const flowerMat = trackMat(makeToonMat(0xffffff, gradientMap));
    const flowerMesh = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerTransforms.length);
    flowerMesh.name = 'FlowerBushDotsInstanced';
    flowerMesh.castShadow = false;
    flowerMesh.receiveShadow = false;

    for (let i = 0; i < flowerTransforms.length; i++) {
      const f = flowerTransforms[i];
      dummy.position.set(f.x, f.y, f.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(f.scale);
      dummy.updateMatrix();
      flowerMesh.setMatrixAt(i, dummy.matrix);
      color.set(f.color);
      flowerMesh.setColorAt(i, color);
    }
    flowerMesh.instanceMatrix.needsUpdate = true;
    if (flowerMesh.instanceColor) flowerMesh.instanceColor.needsUpdate = true;
    group.add(flowerMesh);
    counts.flowerDots = flowerTransforms.length;
  }

  // =========================================================================
  // 3) WEEPING WILLOWS (Trauerweiden) & WOODEN RIVER BOLLARDS (Isar y < 15)
  // =========================================================================
  const derivedRiver = deriveWillowsAndBollardsFromGrid(grid);
  const rawWillows =
    (Array.isArray(layout?.weepingWillows) && layout.weepingWillows.length > 0 && layout.weepingWillows) ||
    (Array.isArray(layout?.riverWillows) && layout.riverWillows.length > 0 && layout.riverWillows) ||
    (Array.isArray(layout?.willows) && layout.willows.length > 0 && layout.willows) ||
    derivedRiver.willows;

  const barkMat = trackMat(makeToonMat(0x6b4e38, gradientMap));
  const willowCanopyTransforms = [];
  const willowFrondTransforms = [];
  const willowCanopyPalette = ['#79b141', '#88bf4a', '#689e36'];
  const willowFrondPalette = ['#87bc4a', '#99ca5a', '#70a538'];

  const willowGroup = new THREE.Group();
  willowGroup.name = 'WeepingWillows';

  for (let i = 0; i < rawWillows.length; i++) {
    const w = rawWillows[i];
    const p = resolveWorldPos(w, 0);
    if (!p) continue;
    // Keep Isar willows on riverbank rows y < 15 (world z < 155)
    if (p.z > 158 && !w.force) continue;

    const sc = w.scale ?? (0.9 + hash01(`ws_${i}`) * 0.35);
    const leanDir = w.leanAngle ?? (hash01(`wl_${i}`) * Math.PI * 2);
    const lx = Math.cos(leanDir);
    const lz = Math.sin(leanDir);
    const h = 4.9 * sc;

    // Gnarled leaning trunk
    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.15, 0),
      new THREE.Vector3(lx * 0.55 * sc, h * 0.35, lz * 0.55 * sc),
      new THREE.Vector3(lx * 0.95 * sc, h * 0.72, lz * 0.95 * sc),
      new THREE.Vector3(lx * 0.8 * sc, h, lz * 0.8 * sc),
    ]);
    const trunkGeo = trackGeo(createTaperedBranchGeometry(trunkCurve, 10, 7, 0.48 * sc, 0.24 * sc));
    const trunkMesh = new THREE.Mesh(trunkGeo, barkMat);
    trunkMesh.position.set(p.x, p.y, p.z);
    trunkMesh.castShadow = true;
    trunkMesh.receiveShadow = true;
    willowGroup.add(trunkMesh);

    const crownCenter = new THREE.Vector3(p.x + lx * 0.8 * sc, p.y + h, p.z + lz * 0.8 * sc);

    // 2 spreading curved main limbs
    for (let b = 0; b < 2; b++) {
      const ba = leanDir + (b === 0 ? 1.15 : -1.15) + (hash01(`wba_${i}_${b}`) - 0.5) * 0.4;
      const limbStart = trunkCurve.getPointAt(0.68);
      const limbEnd = new THREE.Vector3(
        limbStart.x + Math.cos(ba) * 1.9 * sc,
        h * 0.96,
        limbStart.z + Math.sin(ba) * 1.9 * sc
      );
      const limbMid = limbStart.clone().lerp(limbEnd, 0.5);
      limbMid.y += 0.45 * sc;
      const limbGeo = trackGeo(
        createTaperedBranchGeometry(new THREE.CatmullRomCurve3([limbStart, limbMid, limbEnd]), 6, 5, 0.22 * sc, 0.1 * sc)
      );
      const limbMesh = new THREE.Mesh(limbGeo, barkMat);
      limbMesh.position.set(p.x, p.y, p.z);
      limbMesh.castShadow = true;
      willowGroup.add(limbMesh);
    }

    // Soft rounded upper canopy domes
    const domeCount = 4;
    for (let d = 0; d < domeCount; d++) {
      const da = (d / domeCount) * Math.PI * 2 + hash01(`wd_${i}_${d}`) * 0.5;
      const dr = (d === 0 ? 0.2 : 1.15) * sc;
      willowCanopyTransforms.push({
        x: crownCenter.x + Math.cos(da) * dr,
        y: crownCenter.y + (d === 0 ? 0.55 : 0.05) * sc,
        z: crownCenter.z + Math.sin(da) * dr,
        rx: (d === 0 ? 1.95 : 1.45) * sc,
        ry: (d === 0 ? 1.25 : 0.98) * sc,
        rz: (d === 0 ? 1.95 : 1.45) * sc,
        color: willowCanopyPalette[Math.floor(hash01(`wcc_${i}_${d}`) * willowCanopyPalette.length)],
      });
    }

    // Cascading willow drape fronds hanging around crown rim
    const frondCount = 18;
    for (let f = 0; f < frondCount; f++) {
      const fs = `wf_${i}_${f}`;
      const fa = (f / frondCount) * Math.PI * 2 + (hash01(`${fs}_a`) - 0.5) * 0.22;
      const ringR = (1.55 + hash01(`${fs}_r`) * 0.95) * sc;
      willowFrondTransforms.push({
        x: crownCenter.x + Math.cos(fa) * ringR,
        y: crownCenter.y + (0.05 + hash01(`${fs}_y`) * 0.5) * sc,
        z: crownCenter.z + Math.sin(fa) * ringR,
        rotY: -fa + Math.PI * 0.5,
        scaleX: (0.9 + hash01(`${fs}_sx`) * 0.42) * sc,
        scaleY: (0.85 + hash01(`${fs}_sy`) * 0.42) * sc,
        color: willowFrondPalette[Math.floor(hash01(`${fs}_c`) * willowFrondPalette.length)],
      });
    }

    counts.willows++;
  }
  group.add(willowGroup);

  if (willowCanopyTransforms.length > 0) {
    const wcGeo = trackGeo(new THREE.IcosahedronGeometry(1, 1));
    const wcMat = trackMat(makeToonMat(0xffffff, gradientMap));
    const wcMesh = new THREE.InstancedMesh(wcGeo, wcMat, willowCanopyTransforms.length);
    wcMesh.name = 'WillowCanopiesInstanced';
    wcMesh.castShadow = true;
    wcMesh.receiveShadow = true;

    for (let i = 0; i < willowCanopyTransforms.length; i++) {
      const c = willowCanopyTransforms[i];
      dummy.position.set(c.x, c.y, c.z);
      dummy.rotation.set(0, hash01(`wcr_${i}`) * Math.PI * 2, 0);
      dummy.scale.set(c.rx, c.ry, c.rz);
      dummy.updateMatrix();
      wcMesh.setMatrixAt(i, dummy.matrix);
      color.set(c.color);
      wcMesh.setColorAt(i, color);
    }
    wcMesh.instanceMatrix.needsUpdate = true;
    if (wcMesh.instanceColor) wcMesh.instanceColor.needsUpdate = true;
    group.add(wcMesh);
  }

  if (willowFrondTransforms.length > 0) {
    const wfGeo = trackGeo(createWillowDrapeGeometry());
    const wfMat = trackMat(
      createWindToonMaterial(
        0xffffff,
        gradientMap,
        {
          amp: 0.24,
          freq: 1.45,
          phaseScale: 0.19,
          tipPower: 1.35,
          doubleSide: true,
          cacheKey: 'plf_willow_drape_v1',
        },
        windUniforms
      )
    );
    const wfMesh = new THREE.InstancedMesh(wfGeo, wfMat, willowFrondTransforms.length);
    wfMesh.name = 'WillowFrondsInstanced';
    wfMesh.castShadow = false;
    wfMesh.receiveShadow = true;

    for (let i = 0; i < willowFrondTransforms.length; i++) {
      const f = willowFrondTransforms[i];
      dummy.position.set(f.x, f.y, f.z);
      dummy.rotation.set(0, f.rotY, 0);
      dummy.scale.set(f.scaleX, f.scaleY, f.scaleX);
      dummy.updateMatrix();
      wfMesh.setMatrixAt(i, dummy.matrix);
      color.set(f.color);
      wfMesh.setColorAt(i, color);
    }
    wfMesh.instanceMatrix.needsUpdate = true;
    if (wfMesh.instanceColor) wfMesh.instanceColor.needsUpdate = true;
    group.add(wfMesh);
    counts.willowFronds = willowFrondTransforms.length;
  }

  // Wooden River Bollards sticking out of the water edge (y = -0.26 up to ~1.1)
  const bollardList = Array.isArray(layout?.riverBollards) && layout.riverBollards.length > 0
    ? layout.riverBollards
    : derivedRiver.bollards;

  if (bollardList.length > 0) {
    const validBollards = bollardList
      .map((b, i) => {
        const p = resolveWorldPos(b, WATER_Y);
        if (!p) return null;
        return {
          x: p.x,
          z: p.z,
          height: b.height ?? (1.1 + hash01(`rbh_${i}`) * 0.42),
          radius: b.radius ?? (0.21 + hash01(`rbr_${i}`) * 0.05),
          tiltX: (hash01(`rbtx_${i}`) - 0.5) * 0.14,
          tiltZ: (hash01(`rbtz_${i}`) - 0.5) * 0.14,
        };
      })
      .filter(Boolean);

    if (validBollards.length > 0) {
      const postGeo = trackGeo(new THREE.CylinderGeometry(0.9, 1.0, 1.0, 8));
      postGeo.translate(0, 0.5, 0);
      const postMat = trackMat(makeToonMat(0xffffff, gradientMap));
      const postsMesh = new THREE.InstancedMesh(postGeo, postMat, validBollards.length);
      postsMesh.name = 'RiverBollardsInstanced';
      postsMesh.castShadow = true;
      postsMesh.receiveShadow = true;

      const ropeGeo = trackGeo(new THREE.TorusGeometry(0.98, 0.15, 6, 12).rotateX(Math.PI / 2));
      const ropeMat = trackMat(makeToonMat(0xcbb38a, gradientMap));
      const ropeMesh = new THREE.InstancedMesh(ropeGeo, ropeMat, validBollards.length);
      ropeMesh.name = 'RiverBollardRopesInstanced';

      const woodPalette = ['#7c5838', '#6b4a2e', '#8e6742', '#705136'];

      for (let i = 0; i < validBollards.length; i++) {
        const b = validBollards[i];
        const totalH = b.height - WATER_Y + 0.15;
        dummy.position.set(b.x, WATER_Y - 0.15, b.z);
        dummy.rotation.set(b.tiltX, 0, b.tiltZ);
        dummy.scale.set(b.radius, totalH, b.radius);
        dummy.updateMatrix();
        postsMesh.setMatrixAt(i, dummy.matrix);
        color.set(woodPalette[i % woodPalette.length]);
        postsMesh.setColorAt(i, color);

        dummy.position.set(b.x, WATER_Y - 0.15 + totalH * 0.72, b.z);
        dummy.scale.set(b.radius * 0.96, b.radius * 0.96, b.radius * 0.96);
        dummy.updateMatrix();
        ropeMesh.setMatrixAt(i, dummy.matrix);
      }
      postsMesh.instanceMatrix.needsUpdate = true;
      if (postsMesh.instanceColor) postsMesh.instanceColor.needsUpdate = true;
      ropeMesh.instanceMatrix.needsUpdate = true;
      group.add(postsMesh, ropeMesh);
      counts.riverBollards = validBollards.length;
    }
  }

  // =========================================================================
  // 4) STYLIZED CURVED ALGARVE PALMS & COASTAL AGAVES (beach y >= 18)
  // =========================================================================
  const derivedCoast = derivePalmsAndAgavesFromGrid(grid);
  const rawPalms =
    (Array.isArray(layout?.palms) && layout.palms.length > 0 && layout.palms) ||
    (Array.isArray(layout?.algarvePalms) && layout.algarvePalms.length > 0 && layout.algarvePalms) ||
    derivedCoast.palms;

  const palmTrunkMat = trackMat(makeToonMat(0x9e7448, gradientMap));
  const palmFrondTransforms = [];
  const coconutTransforms = [];
  const palmFrondPalette = ['#4b9e38', '#5fb040', '#3d8932', '#6ebf4a'];

  const palmsGroup = new THREE.Group();
  palmsGroup.name = 'AlgarvePalms';

  for (let i = 0; i < rawPalms.length; i++) {
    const pm = rawPalms[i];
    const p = resolveWorldPos(pm, 0);
    if (!p) continue;
    const sc = pm.scale ?? (0.88 + hash01(`psc_${i}`) * 0.44);
    const leanDir = pm.leanDir ?? (hash01(`pld_${i}`) * Math.PI * 2);
    const leanDist = (1.5 + hash01(`pldist_${i}`) * 1.15) * sc;
    const height = (6.6 + hash01(`ph_${i}`) * 1.9) * sc;
    const lx = Math.cos(leanDir);
    const lz = Math.sin(leanDir);

    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.08, 0),
      new THREE.Vector3(lx * leanDist * 0.25, height * 0.35, lz * leanDist * 0.25),
      new THREE.Vector3(lx * leanDist * 0.72, height * 0.72, lz * leanDist * 0.72),
      new THREE.Vector3(lx * leanDist, height, lz * leanDist),
    ]);
    const trunkGeo = trackGeo(createSegmentedPalmTrunkGeometry(trunkCurve, 10, 7, 0.4 * sc, 0.18 * sc));
    const trunkMesh = new THREE.Mesh(trunkGeo, palmTrunkMat);
    trunkMesh.position.set(p.x, p.y, p.z);
    trunkMesh.castShadow = true;
    trunkMesh.receiveShadow = true;
    palmsGroup.add(trunkMesh);

    const crownX = p.x + lx * leanDist;
    const crownY = p.y + height;
    const crownZ = p.z + lz * leanDist;

    // 3 coconuts clustered beneath crown
    for (let c = 0; c < 3; c++) {
      const ca = (c / 3) * Math.PI * 2 + leanDir;
      coconutTransforms.push({
        x: crownX + Math.cos(ca) * 0.24 * sc,
        y: crownY - 0.18 * sc,
        z: crownZ + Math.sin(ca) * 0.24 * sc,
        scale: 0.22 * sc,
      });
    }

    // 9 arched fronds radiating in 2 slightly staggered vertical tiers
    const frondCount = 9;
    for (let f = 0; f < frondCount; f++) {
      const fs = `pf_${i}_${f}`;
      const yaw = (f / frondCount) * Math.PI * 2 + (hash01(`${fs}_y`) - 0.5) * 0.22;
      const pitch = f % 3 === 0 ? 0.22 : f % 2 === 0 ? 0.04 : -0.14;
      palmFrondTransforms.push({
        x: crownX,
        y: crownY + (f % 3 === 0 ? 0.18 : 0.0) * sc,
        z: crownZ,
        yaw,
        pitch,
        scale: (0.88 + hash01(`${fs}_s`) * 0.26) * sc,
        color: palmFrondPalette[Math.floor(hash01(`${fs}_c`) * palmFrondPalette.length)],
      });
    }

    counts.palms++;
  }
  group.add(palmsGroup);

  if (coconutTransforms.length > 0) {
    const cocoGeo = trackGeo(new THREE.SphereGeometry(1, 7, 6));
    const cocoMat = trackMat(makeToonMat(0x5c3a21, gradientMap));
    const cocoMesh = new THREE.InstancedMesh(cocoGeo, cocoMat, coconutTransforms.length);
    cocoMesh.name = 'PalmCoconutsInstanced';
    for (let i = 0; i < coconutTransforms.length; i++) {
      const c = coconutTransforms[i];
      dummy.position.set(c.x, c.y, c.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(c.scale);
      dummy.updateMatrix();
      cocoMesh.setMatrixAt(i, dummy.matrix);
    }
    cocoMesh.instanceMatrix.needsUpdate = true;
    group.add(cocoMesh);
  }

  if (palmFrondTransforms.length > 0) {
    const pfGeo = trackGeo(createPalmFrondGeometry());
    const pfMat = trackMat(
      createWindToonMaterial(
        0xffffff,
        gradientMap,
        {
          amp: 0.19,
          freq: 1.65,
          phaseScale: 0.16,
          tipPower: 1.4,
          verticalBounce: 0.11,
          doubleSide: true,
          cacheKey: 'plf_palm_frond_v1',
        },
        windUniforms
      )
    );
    const pfMesh = new THREE.InstancedMesh(pfGeo, pfMat, palmFrondTransforms.length);
    pfMesh.name = 'PalmFrondsInstanced';
    pfMesh.castShadow = true;
    pfMesh.receiveShadow = true;

    for (let i = 0; i < palmFrondTransforms.length; i++) {
      const f = palmFrondTransforms[i];
      dummy.position.set(f.x, f.y, f.z);
      dummy.rotation.set(0, f.yaw, f.pitch);
      dummy.scale.setScalar(f.scale);
      dummy.updateMatrix();
      pfMesh.setMatrixAt(i, dummy.matrix);
      color.set(f.color);
      pfMesh.setColorAt(i, color);
    }
    pfMesh.instanceMatrix.needsUpdate = true;
    if (pfMesh.instanceColor) pfMesh.instanceColor.needsUpdate = true;
    group.add(pfMesh);
    counts.palmFronds = palmFrondTransforms.length;
  }

  // Coastal Agaves (also pick up kind === 'agave' from layout.coastalCliffs!)
  const layoutCliffAgaves = Array.isArray(layout?.coastalCliffs)
    ? layout.coastalCliffs
        .filter((c) => String(c?.kind || c?.type || '').toLowerCase() === 'agave')
        .map((c) => ({ x: c.x, y: c.y ?? 0, z: c.z, scale: c.scale ?? Math.max(0.75, (c.w ?? 1.8) * 0.42), rot: c.rotY ?? 0 }))
    : [];
  const rawAgaves =
    (Array.isArray(layout?.agaves) && layout.agaves.length > 0 && layout.agaves) ||
    (Array.isArray(layout?.coastalAgaves) && layout.coastalAgaves.length > 0 && layout.coastalAgaves) ||
    (layoutCliffAgaves.length > 0 ? layoutCliffAgaves : derivedCoast.agaves);

  const agaveItems = rawAgaves
    .map((a, i) => {
      const p = resolveWorldPos(a, 0);
      if (!p) return null;
      return {
        x: p.x,
        y: p.y,
        z: p.z,
        scale: a.scale ?? (0.75 + hash01(`ags_${i}`) * 0.55),
        rot: a.rot ?? a.rotation ?? (hash01(`agr_${i}`) * Math.PI * 2),
      };
    })
    .filter(Boolean);

  if (agaveItems.length > 0) {
    const agaveGeo = trackGeo(createAgaveRosetteGeometry());
    const agaveMat = trackMat(makeToonMat(0xffffff, gradientMap, { side: THREE.DoubleSide }));
    const agaveMesh = new THREE.InstancedMesh(agaveGeo, agaveMat, agaveItems.length);
    agaveMesh.name = 'CoastalAgavesInstanced';
    agaveMesh.castShadow = true;
    agaveMesh.receiveShadow = true;

    const agavePalette = ['#4b8b7e', '#5ca291', '#3f766a', '#6cae97'];
    for (let i = 0; i < agaveItems.length; i++) {
      const a = agaveItems[i];
      dummy.position.set(a.x, a.y, a.z);
      dummy.rotation.set(0, a.rot, 0);
      dummy.scale.setScalar(a.scale);
      dummy.updateMatrix();
      agaveMesh.setMatrixAt(i, dummy.matrix);
      color.set(agavePalette[i % agavePalette.length]);
      agaveMesh.setColorAt(i, color);
    }
    agaveMesh.instanceMatrix.needsUpdate = true;
    if (agaveMesh.instanceColor) agaveMesh.instanceColor.needsUpdate = true;
    group.add(agaveMesh);
    counts.agaves = agaveItems.length;
  }

  // CRITICAL: Three.js defaults InstancedMesh boundingSphere to the tiny origin prototype at (0,0,0),
  // which culls all 2,116+ grass tufts, bushes, willows & palm fronds whenever (0,0,0) leaves view!
  group.traverse((obj) => {
    if (obj.isInstancedMesh) {
      obj.frustumCulled = false;
      obj.computeBoundingSphere?.();
    }
  });

  function update(tSec = 0) {
    for (let i = 0; i < windUniforms.length; i++) {
      windUniforms[i].value = tSec;
    }
  }

  function dispose() {
    for (const g of disposableGeos) g.dispose();
    for (const m of disposableMats) m.dispose();
  }

  return { group, update, dispose, counts };
}
