// Project Love Fighter v3.2.0 — Continuous Recessed 3D Water Basin, Shader & Solid Shorelines
// Renders a seamless water basin at y = -0.26 extending ±320 units beyond the 380x240 map
// with a distance-field shoreline mask driving emerald Isar current ripples, turquoise Algarve
// ocean swells, animated white shoreline foam, and golden afternoon sun specular glints.
// Also constructs solid masonry canal walls (Munich Isar) and sloped wet-sand banks (Algarve)
// so the drop from y = 0 land to y = -0.26 water has zero floating edges or gaps.

import * as THREE from 'three';
import { TILE_SIZE } from './worldPropsLayout.js';

const WATER_Y = -0.26;
const SKIRT_MARGIN = 320;
const WATER_CHARS = new Set(['~', '=']);

function getTile(grid, x, y) {
  if (!grid || !grid.length) return '~';
  if (y < 0 || y >= grid.length) return '~';
  const row = grid[y];
  if (!row || x < 0 || x >= row.length) return '~';
  return row[x];
}

function isWaterTile(ch) {
  return WATER_CHARS.has(ch);
}

function isLandTile(ch) {
  return !isWaterTile(ch);
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Generates an RGBA shoreline distance & biome DataTexture (5x map resolution for smooth edges).
 *   R: normalized distance to nearest land tile (0 at shore -> 1 at >= 22 world units)
 *   G: biome blend (0 = Munich Isar river, 1 = Algarve Atlantic ocean)
 *   B: sandy shallow glow factor (1 near ',' sand tiles, 0 elsewhere)
 *   A: 255
 */
function buildShorelineDataTexture(grid) {
  const rows = grid.length;
  const cols = grid[0].length;
  const sub = 5;
  const texW = cols * sub;
  const texH = rows * sub;
  const data = new Uint8Array(texW * texH * 4);
  const maxDist = 22.0;

  // Pre-collect land tile center boxes for fast bounded lookup
  const searchTiles = 3;
  const cornerRound = 1.15;

  for (let py = 0; py < texH; py++) {
    const wz = ((py + 0.5) / texH) * rows * TILE_SIZE;
    const baseTy = Math.floor(wz / TILE_SIZE);
    const biome = smoothstep(13.6, 15.8, wz / TILE_SIZE);

    for (let px = 0; px < texW; px++) {
      const wx = ((px + 0.5) / texW) * cols * TILE_SIZE;
      const baseTx = Math.floor(wx / TILE_SIZE);

      let minDist = maxDist;
      let minSandDist = maxDist;

      for (let ty = baseTy - searchTiles; ty <= baseTy + searchTiles; ty++) {
        for (let tx = baseTx - searchTiles; tx <= baseTx + searchTiles; tx++) {
          const ch = getTile(grid, tx, ty);
          if (!isLandTile(ch)) continue;

          // Rounded-box SDF to tile interior for soft organic coastlines
          const cx = (tx + 0.5) * TILE_SIZE;
          const cz = (ty + 0.5) * TILE_SIZE;
          const half = TILE_SIZE * 0.5 - cornerRound;
          const dx = Math.max(Math.abs(wx - cx) - half, 0);
          const dz = Math.max(Math.abs(wz - cz) - half, 0);
          const d = Math.hypot(dx, dz) - cornerRound;

          if (d < minDist) minDist = d;
          if (ch === ',' && d < minSandDist) minSandDist = d;
        }
      }

      const clampedDist = Math.max(0, Math.min(maxDist, minDist));
      const distNorm = clampedDist / maxDist;
      const sandFactor = 1.0 - smoothstep(0.0, 12.0, Math.max(0, minSandDist));

      // Flip V? DataTexture default flipY=false matches shader uv.y = worldZ / worldDepth!
      const idx = (py * texW + px) * 4;
      data[idx] = Math.round(distNorm * 255);
      data[idx + 1] = Math.round(biome * 255);
      data[idx + 2] = Math.round(sandFactor * 255);
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, texW, texH, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.flipY = false;
  tex.needsUpdate = true;
  return tex;
}

// -----------------------------------------------------------------------------
// Custom GLSL Water Shader (Neo-Retro Pop-Art × GTA San Andreas Sunny Afternoon)
// -----------------------------------------------------------------------------
const WATER_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec3 vWorldPos;
  varying float vWaveHeight;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    float w1 = sin(worldPos.x * 0.24 + uTime * 1.55) * cos(worldPos.z * 0.21 - uTime * 1.25);
    float w2 = sin((worldPos.x * 0.42 - worldPos.z * 0.36) + uTime * 2.15) * 0.5;
    float wave = (w1 + w2) * 0.055;
    // Keep waves below land y=0 and Horizon Apron y=-0.06 so ocean never pokes through land!
    worldPos.y += wave;
    vWaveHeight = wave;
    vWorldPos = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const WATER_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform sampler2D uShoreTex;
  uniform vec2 uWorldSize;
  uniform vec3 uSunDir;

  varying vec3 vWorldPos;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 3; i++) {
      v += a * vnoise(p);
      p = p * 2.05 + vec2(17.1, 31.7);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 p = vWorldPos.xz;
    vec2 uv = p / uWorldSize;
    vec2 clampedUv = clamp(uv, 0.0, 1.0);

    // Detect ocean skirt outside the 380x240 map borders
    float outX = max(0.0, max(-p.x, p.x - uWorldSize.x));
    float outZ = max(0.0, max(-p.y, p.y - uWorldSize.y));
    float outDist = length(vec2(outX, outZ));

    vec4 shoreData = texture2D(uShoreTex, clampedUv);
    float shoreDist = min(22.0, shoreData.r * 22.0 + outDist * 0.85);
    float biome = clamp(max(shoreData.g, smoothstep(10.0, 48.0, outDist)), 0.0, 1.0);
    float sandFactor = shoreData.b * (1.0 - smoothstep(0.0, 28.0, outDist));

    // ---- Munich Isar (emerald-turquoise river with downstream flowing current) ----
    vec2 riverFlow = p * vec2(0.16, 0.09) + vec2(0.0, -uTime * 0.72);
    float rRippleA = fbm(riverFlow + vec2(sin(p.y * 0.14 + uTime * 0.5) * 0.6, 0.0));
    float rRippleB = vnoise(p * 0.32 + vec2(0.45 * uTime, -0.95 * uTime));
    float rMix = clamp(rRippleA * 0.65 + rRippleB * 0.35, 0.0, 1.0);

    vec3 isarDeep = vec3(0.106, 0.498, 0.447);     // #1b7f72
    vec3 isarMid  = vec3(0.184, 0.659, 0.600);     // #2fa899
    vec3 isarLite = vec3(0.285, 0.805, 0.735);
    vec3 isarCol = mix(isarDeep, isarMid, smoothstep(0.15, 0.72, rMix));
    isarCol = mix(isarCol, isarLite, smoothstep(0.68, 0.94, rMix) * 0.55);

    // Subtle crisp current streak highlights
    float streak = smoothstep(0.76, 0.86, sin(p.x * 1.15 + rRippleA * 3.4) * 0.5 + 0.5);
    isarCol = mix(isarCol, vec3(0.72, 0.96, 0.92), streak * 0.18 * (1.0 - smoothstep(1.2, 8.0, shoreDist)));

    // ---- Algarve Atlantic (sunny cyan-azure ocean with diagonal swell waves) ----
    vec2 swellDir = normalize(vec2(0.42, -0.91));
    float swellPhase = dot(p, swellDir) * 0.34 - uTime * 1.15;
    float oceanNoise = fbm(p * 0.075 + vec2(-uTime * 0.16, -uTime * 0.22));
    float waveA = sin(swellPhase + oceanNoise * 2.8) * 0.5 + 0.5;
    float waveB = sin(dot(p, vec2(-0.62, -0.78)) * 0.26 - uTime * 0.85 + oceanNoise * 1.9) * 0.5 + 0.5;
    float oceanMix = clamp(waveA * 0.58 + waveB * 0.42, 0.0, 1.0);

    vec3 algDeep = vec3(0.012, 0.412, 0.631);      // #0369a1
    vec3 algMid  = vec3(0.008, 0.518, 0.780);      // #0284c7
    vec3 algShallow = vec3(0.133, 0.722, 0.812);   // #22b8cf
    vec3 algCol = mix(algDeep, algMid, smoothstep(0.18, 0.66, oceanMix));

    // Bright turquoise glow over shallow sandy Algarve water
    float shallowGlow = (1.0 - smoothstep(0.0, 10.5, shoreDist)) * (0.45 + 0.55 * sandFactor);
    algCol = mix(algCol, algShallow, shallowGlow * 0.88);
    // Clean stylized cel wave crest sheen
    float crest = smoothstep(0.84, 0.93, oceanMix);
    algCol = mix(algCol, vec3(0.68, 0.94, 0.99), crest * 0.28);

    // Blend river & ocean smoothly across southern strait
    vec3 col = mix(isarCol, algCol, biome);

    // ---- Animated organic white shoreline / riverbank foam ----
    float foamNoise = fbm(p * 0.48 + vec2(uTime * 0.28, -uTime * 0.24));
    float waveBand = sin(shoreDist * 4.4 - uTime * (biome > 0.5 ? 2.5 : 1.7) + foamNoise * 3.8);

    // Crisp hugging foam line right against canal walls & wet sand
    float innerEdge = 1.0 - smoothstep(0.05, 0.48 + foamNoise * 0.34, shoreDist);
    // Outer lapping surf ribbon
    float outerMax = mix(1.45, 2.75, biome);
    float outerBand = smoothstep(0.32, 0.76, waveBand) * (1.0 - smoothstep(0.18, outerMax, shoreDist));
    outerBand *= smoothstep(0.24, 0.68, foamNoise + 0.22);

    float foamMask = clamp(max(innerEdge * 0.95, outerBand * mix(0.62, 0.92, biome)), 0.0, 1.0);
    vec3 foamCol = mix(vec3(0.90, 0.99, 0.97), vec3(0.98, 0.99, 1.0), biome);
    col = mix(col, foamCol, foamMask);

    // ---- Golden afternoon sun specular glints (cel-pop crisp sparkle) ----
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    vec3 perturbN = normalize(vec3(
      (vnoise(p * 0.45 + vec2(uTime * 0.35, -uTime * 0.25)) - 0.5) * 0.16,
      1.0,
      (vnoise(p * 0.45 + vec2(-uTime * 0.28, uTime * 0.4)) - 0.5) * 0.16
    ));
    vec3 halfVec = normalize(normalize(uSunDir) + viewDir);
    float ndh = max(dot(perturbN, halfVec), 0.0);
    float specSoft = pow(ndh, 46.0) * 0.34;
    float specPop = smoothstep(0.972, 0.986, ndh) * 0.52;
    col += vec3(1.0, 0.94, 0.76) * (specSoft + specPop) * (1.0 - foamMask * 0.55);

    // Soft horizon fade so ocean skirt merges seamlessly into sunny sky
    float fogDist = length(vWorldPos.xz - uWorldSize * 0.5);
    float skyFade = smoothstep(235.0, 480.0, fogDist);
    vec3 skyHorizon = vec3(0.490, 0.827, 0.988); // #7dd3fc matching scene fog
    col = mix(col, skyHorizon, skyFade * 0.88);

    gl_FragColor = vec4(col, 1.0);
  }
`;

// -----------------------------------------------------------------------------
// Solid Shoreline Geometry Helpers (canal walls + wet-sand sloped banks)
// -----------------------------------------------------------------------------
function createGeomBucket() {
  return { pos: [], norm: [], uv: [], col: [] };
}

function pushTri(bucket, a, b, c, n, colA, colB, colC) {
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
    if (colA) bucket.col.push(...colA, ...colB, ...colC);
    return false;
  }
  bucket.pos.push(...a, ...c, ...b);
  bucket.norm.push(...n, ...n, ...n);
  if (colA) bucket.col.push(...colA, ...colC, ...colB);
  return true;
}

function pushQuad(bucket, a, b, c, d, n, colA = null, colB = null, colC = null, colD = null) {
  const flip1 = pushTri(bucket, a, b, c, n, colA, colB, colC);
  if (!flip1) bucket.uv.push(0, 0, 1, 0, 1, 1);
  else bucket.uv.push(0, 0, 1, 1, 1, 0);

  const flip2 = pushTri(bucket, a, c, d, n, colA, colC, colD);
  if (!flip2) bucket.uv.push(0, 0, 1, 1, 0, 1);
  else bucket.uv.push(0, 0, 1, 0, 1, 1);
}

function pushBox(bucket, x0, x1, y0, y1, z0, z1) {
  if (x1 <= x0 + 1e-4 || y1 <= y0 + 1e-4 || z1 <= z0 + 1e-4) return;
  // Top
  pushQuad(bucket, [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0]);
  // North (-Z)
  pushQuad(bucket, [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1]);
  // South (+Z)
  pushQuad(bucket, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
  // West (-X)
  pushQuad(bucket, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]);
  // East (+X)
  pushQuad(bucket, [x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0]);
}

function finalizeBucket(bucket, withColor = false) {
  if (bucket.pos.length === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(bucket.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(bucket.norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(bucket.uv, 2));
  if (withColor && bucket.col.length > 0) {
    geo.setAttribute('color', new THREE.Float32BufferAttribute(bucket.col, 3));
  }
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Builds the continuous recessed 3D water basin (y = -0.26), animated GLSL shader,
 * Munich Isar masonry canal walls, and Algarve sloped wet-sand edges.
 *
 * @param {string[]} grid - Frozen 38x24 ASCII map grid
 * @param {THREE.Texture|null} [gradientMap=null] - Shared Pop-Art cel gradient texture
 * @returns {{ group: THREE.Group, update: (tSec: number) => void, dispose: () => void }}
 */
export function buildWater3D(grid, gradientMap = null) {
  const group = new THREE.Group();
  group.name = 'water3D';

  const disposables = [];
  const rows = grid?.length || 0;
  const cols = grid?.[0]?.length || 0;

  if (rows === 0 || cols === 0) {
    return {
      group,
      update: () => {},
      dispose: () => {},
    };
  }

  const worldW = cols * TILE_SIZE;
  const worldH = rows * TILE_SIZE;

  // 1) Shoreline mask DataTexture
  const shoreTex = buildShorelineDataTexture(grid);
  disposables.push(shoreTex);

  // 2) Continuous recessed water basin extending ±320 units beyond map borders
  const planeW = worldW + SKIRT_MARGIN * 2;
  const planeH = worldH + SKIRT_MARGIN * 2;
  const waterGeo = new THREE.PlaneGeometry(planeW, planeH, 128, 96);
  waterGeo.rotateX(-Math.PI / 2);

  const waterMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uShoreTex: { value: shoreTex },
      uWorldSize: { value: new THREE.Vector2(worldW, worldH) },
      uSunDir: { value: new THREE.Vector3(0.55, 0.72, 0.42).normalize() },
    },
    vertexShader: WATER_VERTEX_SHADER,
    fragmentShader: WATER_FRAGMENT_SHADER,
    depthWrite: true,
  });

  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.name = 'waterBasinSurface';
  waterMesh.position.set(worldW * 0.5, WATER_Y, worldH * 0.5);
  group.add(waterMesh);
  disposables.push(waterGeo, waterMat);

  // 3) Solid Shoreline Edges:
  //    - Munich Isar (y < 15): masonry canal walls + limestone coping lip
  //    - Algarve (y >= 15): sloped golden wet-sand bank aprons down into water
  const canalWallB = createGeomBucket();
  const canalCopingB = createGeomBucket();
  const canalDarkBandB = createGeomBucket();
  const wetSandB = createGeomBucket();

  const sandDryCol = [0.92, 0.81, 0.54]; // sunlit golden dry sand
  const sandWetCol = [0.68, 0.52, 0.29]; // damp amber wet sand near waterline

  for (let ty = 0; ty < rows; ty++) {
    for (let tx = 0; tx < cols; tx++) {
      const ch = getTile(grid, tx, ty);
      if (!isLandTile(ch)) continue;

      const x0 = tx * TILE_SIZE;
      const x1 = x0 + TILE_SIZE;
      const z0 = ty * TILE_SIZE;
      const z1 = z0 + TILE_SIZE;
      const isAlgarve = ty >= 15;

      const sides = [
        { dx: 0, dy: -1, nx: 0, nz: -1 },
        { dx: 0, dy: 1, nx: 0, nz: 1 },
        { dx: -1, dy: 0, nx: -1, nz: 0 },
        { dx: 1, dy: 0, nx: 1, nz: 0 },
      ];

      for (const s of sides) {
        const nb = getTile(grid, tx + s.dx, ty + s.dy);
        if (!isWaterTile(nb)) continue;

        if (!isAlgarve) {
          // Recessed Munich masonry canal wall dropping from y = 0.04 to y = -0.34
          const wallThick = 0.34;
          const capOver = 0.22;
          if (s.dy === -1) {
            pushBox(canalWallB, x0, x1, -0.34, 0.05, z0 - wallThick * 0.5, z0 + wallThick * 0.5);
            pushBox(canalCopingB, x0 - 0.08, x1 + 0.08, 0.04, 0.12, z0 - wallThick * 0.5 - capOver, z0 + wallThick * 0.5 + 0.12);
            pushBox(canalDarkBandB, x0, x1, -0.28, -0.17, z0 - wallThick * 0.5 - 0.03, z0 + wallThick * 0.5);
          } else if (s.dy === 1) {
            pushBox(canalWallB, x0, x1, -0.34, 0.05, z1 - wallThick * 0.5, z1 + wallThick * 0.5);
            pushBox(canalCopingB, x0 - 0.08, x1 + 0.08, 0.04, 0.12, z1 - wallThick * 0.5 - 0.12, z1 + wallThick * 0.5 + capOver);
            pushBox(canalDarkBandB, x0, x1, -0.28, -0.17, z1 - wallThick * 0.5, z1 + wallThick * 0.5 + 0.03);
          } else if (s.dx === -1) {
            pushBox(canalWallB, x0 - wallThick * 0.5, x0 + wallThick * 0.5, -0.34, 0.05, z0, z1);
            pushBox(canalCopingB, x0 - wallThick * 0.5 - capOver, x0 + wallThick * 0.5 + 0.12, 0.04, 0.12, z0 - 0.08, z1 + 0.08);
            pushBox(canalDarkBandB, x0 - wallThick * 0.5 - 0.03, x0 + wallThick * 0.5, -0.28, -0.17, z0, z1);
          } else if (s.dx === 1) {
            pushBox(canalWallB, x1 - wallThick * 0.5, x1 + wallThick * 0.5, -0.34, 0.05, z0, z1);
            pushBox(canalCopingB, x1 - wallThick * 0.5 - 0.12, x1 + wallThick * 0.5 + capOver, 0.04, 0.12, z0 - 0.08, z1 + 0.08);
            pushBox(canalDarkBandB, x1 - wallThick * 0.5, x1 + wallThick * 0.5 + 0.03, -0.28, -0.17, z0, z1);
          }
        } else {
          // Sloped Algarve wet-sand apron from y = 0.01 at shore down to y = -0.32 out 1.15 units
          const out = 1.15;
          const yTop = 0.01;
          const yBot = -0.32;
          const nLen = Math.hypot(out, yTop - yBot) || 1;
          const ny = out / nLen;
          const nHoriz = (yTop - yBot) / nLen;

          if (s.dy === -1) {
            pushQuad(
              wetSandB,
              [x0, yTop, z0 + 0.08],
              [x1, yTop, z0 + 0.08],
              [x1, yBot, z0 - out],
              [x0, yBot, z0 - out],
              [0, ny, -nHoriz],
              sandDryCol, sandDryCol, sandWetCol, sandWetCol
            );
          } else if (s.dy === 1) {
            pushQuad(
              wetSandB,
              [x1, yTop, z1 - 0.08],
              [x0, yTop, z1 - 0.08],
              [x0, yBot, z1 + out],
              [x1, yBot, z1 + out],
              [0, ny, nHoriz],
              sandDryCol, sandDryCol, sandWetCol, sandWetCol
            );
          } else if (s.dx === -1) {
            pushQuad(
              wetSandB,
              [x0 + 0.08, yTop, z1],
              [x0 + 0.08, yTop, z0],
              [x0 - out, yBot, z0],
              [x0 - out, yBot, z1],
              [-nHoriz, ny, 0],
              sandDryCol, sandDryCol, sandWetCol, sandWetCol
            );
          } else if (s.dx === 1) {
            pushQuad(
              wetSandB,
              [x1 - 0.08, yTop, z0],
              [x1 - 0.08, yTop, z1],
              [x1 + out, yBot, z1],
              [x1 + out, yBot, z0],
              [nHoriz, ny, 0],
              sandDryCol, sandDryCol, sandWetCol, sandWetCol
            );
          }
        }
      }
    }
  }

  const addEdgeMesh = (bucket, mat, name, withColor = false) => {
    const geo = finalizeBucket(bucket, withColor);
    if (!geo) return null;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.receiveShadow = true;
    group.add(mesh);
    disposables.push(geo, mat);
    return mesh;
  };

  const canalWallMat = gradientMap
    ? new THREE.MeshToonMaterial({ color: 0x9c9486, gradientMap })
    : new THREE.MeshLambertMaterial({ color: 0x9c9486 });
  const canalCopingMat = gradientMap
    ? new THREE.MeshToonMaterial({ color: 0xd8d0be, gradientMap })
    : new THREE.MeshLambertMaterial({ color: 0xd8d0be });
  const canalDarkBandMat = new THREE.MeshLambertMaterial({ color: 0x56594f });
  const wetSandMat = new THREE.MeshLambertMaterial({ vertexColors: true });

  addEdgeMesh(canalWallB, canalWallMat, 'isarCanalWalls');
  addEdgeMesh(canalCopingB, canalCopingMat, 'isarCanalCoping');
  addEdgeMesh(canalDarkBandB, canalDarkBandMat, 'isarCanalWaterline');
  addEdgeMesh(wetSandB, wetSandMat, 'algarveWetSandEdges', true);

  return {
    group,
    update(tSec) {
      waterMat.uniforms.uTime.value = typeof tSec === 'number' && Number.isFinite(tSec) ? tSec : 0;
    },
    dispose() {
      for (const item of disposables) {
        try {
          item?.dispose?.();
        } catch {
          // Ignore already-disposed resources
        }
      }
      disposables.length = 0;
    },
  };
}
