// Project Love Fighter v3.7.0 — Unified Palworld Stylized-PBR Materials, Fresnel Rim, Surface Maps & Multi-Scale Ground
// Harmonizes all Blender 4.0 GLB assets (special buildings, landmarks, houses, Pokémon, vehicles, nature)
// into a warm, sunlit, cohesive Palworld aesthetic with matte plaster/foliage, procedural architectural PBR maps
// (map, bumpMap, roughnessMap), auto-generated world-scale architectural UVs, rounded-rect AO pads,
// subtle sky/sun Fresnel rim lighting, and crisp multi-scale close-up ground detail (zero harsh wireframes!).

import * as THREE from 'three';
import { getHoneyGraphicsState, onHoneyGraphicsChange } from '../honeyPostProcessing3D.js';

const RIM_COLOR_DEFAULT = new THREE.Color('#fff2cf');
const _litWindowMaterials = new Set();

function syncLitWindowMaterials(gfxState) {
  const f = Math.max(0, Math.min(1.5, Number(gfxState?.cityLights ?? 1.0)));
  for (const entry of _litWindowMaterials) {
    if (entry?.mat) {
      entry.mat.emissiveIntensity = entry.baseIntensity * f;
    }
  }
}
onHoneyGraphicsChange(syncLitWindowMaterials);

const _pbrStats = {
  texturedMaterials: 0,
  uvGeneratedMeshes: 0,
};

export function getPalworldPbrStats() {
  return {
    texturedMaterials: _pbrStats.texturedMaterials,
    uvGeneratedMeshes: _pbrStats.uvGeneratedMeshes,
  };
}

function makeSeededRand(tag) {
  let seed = 0x51a7 ^ (tag.length * 919);
  for (let i = 0; i < tag.length; i++) {
    seed = (Math.imul(seed, 31) + tag.charCodeAt(i)) >>> 0;
  }
  return () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates seamless world-scale planar UVs for architectural meshes that lack UV coordinates.
 * Projects vertices onto a surface tangent/bitangent frame derived from each vertex normal.
 */
export function ensureArchitecturalUVs(geometry, meterScale = 1.0, repeatMeters = 2.4) {
  if (!geometry || !geometry.attributes?.position || geometry.attributes.uv) return false;
  if (!geometry.attributes.normal) {
    geometry.computeVertexNormals();
  }

  const pos = geometry.attributes.position;
  const nrm = geometry.attributes.normal;
  const count = pos.count;
  const uvs = new Float32Array(count * 2);
  const safeMeterScale = Number.isFinite(meterScale) && meterScale > 0 ? meterScale : 1.0;
  const safeRepeat = Number.isFinite(repeatMeters) && repeatMeters > 0 ? repeatMeters : 2.4;
  const scale = safeMeterScale / safeRepeat;

  for (let i = 0; i < count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);

    let nx = nrm.getX(i);
    let ny = nrm.getY(i);
    let nz = nrm.getZ(i);
    const nLen = Math.hypot(nx, ny, nz);
    if (nLen > 1e-6) {
      nx /= nLen;
      ny /= nLen;
      nz /= nLen;
    } else {
      nx = 0;
      ny = 1;
      nz = 0;
    }

    let tx, ty, tz, bx, by, bz;
    if (Math.abs(ny) > 0.985) {
      tx = 1;
      ty = 0;
      tz = 0;
      bx = 0;
      by = 0;
      bz = -1;
    } else {
      tx = -nz;
      ty = 0;
      tz = nx;
      const tLen = Math.hypot(tx, tz);
      if (tLen > 1e-6) {
        tx /= tLen;
        tz /= tLen;
      } else {
        tx = 1;
        tz = 0;
      }
      // B = cross(N, T)
      bx = ny * tz - nz * ty;
      by = nz * tx - nx * tz;
      bz = nx * ty - ny * tx;
      const bLen = Math.hypot(bx, by, bz);
      if (bLen > 1e-6) {
        bx /= bLen;
        by /= bLen;
        bz /= bLen;
      } else {
        bx = 0;
        by = 1;
        bz = 0;
      }
    }

    uvs[i * 2] = (px * tx + py * ty + pz * tz) * scale;
    uvs[i * 2 + 1] = (px * bx + py * by + pz * bz) * scale;
  }

  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  _pbrStats.uvGeneratedMeshes++;
  return true;
}

const SURFACE_MAP_SPECS = {
  roof_tile: { repeatMeters: 1.8, bumpScale: 0.085 },
  wood_planks: { repeatMeters: 2.0, bumpScale: 0.065 },
  brick_course: { repeatMeters: 2.0, bumpScale: 0.065 },
  stone_ashlar: { repeatMeters: 2.3, bumpScale: 0.09 },
  cobble_flagstone: { repeatMeters: 2.2, bumpScale: 0.06 },
  stucco_plaster: { repeatMeters: 3.0, bumpScale: 0.032 },
  foliage_leaf: { repeatMeters: 1.6, bumpScale: 0.045 },
  brushed_metal: { repeatMeters: 2.2, bumpScale: 0.022 },
};

function createHeadlessCanvasShim(width, height) {
  const buffer = new Uint8ClampedArray(width * height * 4);
  const noop = () => {};
  const grad = { addColorStop: noop };
  const ctx = {
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    globalAlpha: 1,
    fillRect: noop,
    clearRect: (x = 0, y = 0, w = width, h = height) => {
      if (x <= 0 && y <= 0 && w >= width && h >= height) buffer.fill(0);
    },
    strokeRect: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    arc: noop,
    ellipse: noop,
    roundRect: noop,
    fill: noop,
    stroke: noop,
    clip: noop,
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    setLineDash: noop,
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
    createImageData: (w = width, h = height) => ({
      width: w,
      height: h,
      data: new Uint8ClampedArray(w * h * 4),
    }),
    getImageData: (sx = 0, sy = 0, sw = width, sh = height) => {
      const out = new Uint8ClampedArray(sw * sh * 4);
      for (let row = 0; row < sh; row++) {
        const srcY = sy + row;
        if (srcY < 0 || srcY >= height) continue;
        for (let col = 0; col < sw; col++) {
          const srcX = sx + col;
          if (srcX < 0 || srcX >= width) continue;
          const sIdx = (srcY * width + srcX) * 4;
          const dIdx = (row * sw + col) * 4;
          out[dIdx] = buffer[sIdx];
          out[dIdx + 1] = buffer[sIdx + 1];
          out[dIdx + 2] = buffer[sIdx + 2];
          out[dIdx + 3] = buffer[sIdx + 3];
        }
      }
      return { width: sw, height: sh, data: out };
    },
    putImageData: (imgData, dx = 0, dy = 0) => {
      if (!imgData?.data) return;
      const sw = imgData.width || width;
      const sh = imgData.height || height;
      for (let row = 0; row < sh; row++) {
        const dstY = dy + row;
        if (dstY < 0 || dstY >= height) continue;
        for (let col = 0; col < sw; col++) {
          const dstX = dx + col;
          if (dstX < 0 || dstX >= width) continue;
          const sIdx = (row * sw + col) * 4;
          const dIdx = (dstY * width + dstX) * 4;
          buffer[dIdx] = imgData.data[sIdx];
          buffer[dIdx + 1] = imgData.data[sIdx + 1];
          buffer[dIdx + 2] = imgData.data[sIdx + 2];
          buffer[dIdx + 3] = imgData.data[sIdx + 3];
        }
      }
    },
  };
  return { width, height, _buffer: buffer, getContext: () => ctx };
}

function makeCanvas(width = 512, height = width) {
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    return c;
  }
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(width, height);
  }
  return createHeadlessCanvasShim(width, height);
}

function drawTiled(ctx, size, fn) {
  for (let ox = -1; ox <= 1; ox++) {
    for (let oy = -1; oy <= 1; oy++) {
      fn(ox * size, oy * size);
    }
  }
}

function clampByte(v) {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function gray(v) {
  const b = clampByte(v);
  return `rgb(${b},${b},${b})`;
}

function warmGray(v, warm = 3) {
  const r = clampByte(v + warm);
  const g = clampByte(v + warm * 0.45);
  const b = clampByte(v - warm * 0.6);
  return `rgb(${r},${g},${b})`;
}

function createSurfaceCanvases(kind, size = 512) {
  const albedoC = makeCanvas(size);
  const bumpC = makeCanvas(size);
  const roughC = makeCanvas(size);
  const aCtx = albedoC.getContext('2d');
  const bCtx = bumpC.getContext('2d');
  const rCtx = roughC.getContext('2d');
  const rand = makeSeededRand(`plf_surf_${kind}`);

  if (kind === 'roof_tile') {
    // Staggered overlapping scalloped roof tiles: crisp under-lip shadow, warm sunlit belly
    aCtx.fillStyle = warmGray(226, 4);
    aCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = gray(60);
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = gray(232);
    rCtx.fillRect(0, 0, size, size);

    const rows = 8;
    const cols = 8;
    const rowH = size / rows;
    const colW = size / cols;

    for (let row = 0; row < rows; row++) {
      const y = row * rowH;
      const off = (row % 2) * (colW * 0.5);
      for (let col = -1; col <= cols; col++) {
        const x = col * colW + off;
        const delta = (rand() - 0.5) * 14;
        const baseLum = 242 + delta;
        const bumpPeak = 188 + (rand() - 0.5) * 28;
        const roughBase = 216 + Math.floor(rand() * 26);

        // Under-lip shadow just below scalloped bottom edge
        drawTiled(aCtx, size, (ox, oy) => {
          const sx = x + ox;
          const sy = y + oy;
          aCtx.fillStyle = 'rgba(138, 128, 118, 0.36)';
          aCtx.beginPath();
          aCtx.moveTo(sx + 1, sy + rowH - 2);
          aCtx.quadraticCurveTo(sx + colW * 0.5, sy + rowH + rowH * 0.24, sx + colW - 1, sy + rowH - 2);
          aCtx.lineTo(sx + colW - 1, sy + rowH + 6);
          aCtx.quadraticCurveTo(sx + colW * 0.5, sy + rowH + rowH * 0.34, sx + 1, sy + rowH + 6);
          aCtx.closePath();
          aCtx.fill();

          // Tile body with vertical gradient (sunlit belly -> darker lip edge)
          const grad = aCtx.createLinearGradient(sx, sy, sx + colW, sy);
          grad.addColorStop(0, warmGray(baseLum - 12, 2));
          grad.addColorStop(0.45, warmGray(baseLum + 10, 4));
          grad.addColorStop(1, warmGray(baseLum - 14, 2));
          aCtx.fillStyle = grad;
          aCtx.beginPath();
          aCtx.moveTo(sx + 1.5, sy);
          aCtx.lineTo(sx + colW - 1.5, sy);
          aCtx.lineTo(sx + colW - 1.5, sy + rowH * 0.86);
          aCtx.quadraticCurveTo(sx + colW * 0.5, sy + rowH * 1.14, sx + 1.5, sy + rowH * 0.86);
          aCtx.closePath();
          aCtx.fill();

          aCtx.strokeStyle = 'rgba(165, 156, 146, 0.32)';
          aCtx.lineWidth = 1.6;
          aCtx.stroke();
        });

        // Bump height: domed belly curving up toward bottom lip
        drawTiled(bCtx, size, (ox, oy) => {
          const sx = x + ox;
          const sy = y + oy;
          const bGrad = bCtx.createLinearGradient(sx, sy, sx, sy + rowH);
          bGrad.addColorStop(0, gray(bumpPeak * 0.58));
          bGrad.addColorStop(0.75, gray(bumpPeak));
          bGrad.addColorStop(1, gray(Math.min(255, bumpPeak + 34)));
          bCtx.fillStyle = bGrad;
          bCtx.beginPath();
          bCtx.moveTo(sx + 2, sy);
          bCtx.lineTo(sx + colW - 2, sy);
          bCtx.lineTo(sx + colW - 2, sy + rowH * 0.86);
          bCtx.quadraticCurveTo(sx + colW * 0.5, sy + rowH * 1.14, sx + 2, sy + rowH * 0.86);
          bCtx.closePath();
          bCtx.fill();
          bCtx.strokeStyle = gray(48);
          bCtx.lineWidth = 2.4;
          bCtx.stroke();
        });

        // Roughness variation per tile
        drawTiled(rCtx, size, (ox, oy) => {
          const sx = x + ox;
          const sy = y + oy;
          rCtx.fillStyle = gray(roughBase);
          rCtx.beginPath();
          rCtx.moveTo(sx + 1.5, sy);
          rCtx.lineTo(sx + colW - 1.5, sy);
          rCtx.lineTo(sx + colW - 1.5, sy + rowH * 0.86);
          rCtx.quadraticCurveTo(sx + colW * 0.5, sy + rowH * 1.14, sx + 1.5, sy + rowH * 0.86);
          rCtx.closePath();
          rCtx.fill();
        });
      }
    }
  } else if (kind === 'wood_planks') {
    // Horizontal hand-painted timber planks with dark grooves, flowing grain, subtle knots
    aCtx.fillStyle = warmGray(240, 4);
    aCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = gray(145);
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = gray(228);
    rCtx.fillRect(0, 0, size, size);

    const planks = 6;
    const pH = size / planks;
    for (let p = 0; p < planks; p++) {
      const y = p * pH;
      const lum = 238 + (rand() - 0.5) * 18;
      const rough = 216 + Math.floor(rand() * 28);
      const bLum = 160 + (rand() - 0.5) * 32;

      aCtx.fillStyle = warmGray(lum, 5);
      aCtx.fillRect(0, y, size, pH);
      bCtx.fillStyle = gray(bLum);
      bCtx.fillRect(0, y, size, pH);
      rCtx.fillStyle = gray(rough);
      rCtx.fillRect(0, y, size, pH);

      // Subtle vertical plank butt joint
      const jointX = Math.floor(rand() * size);
      aCtx.fillStyle = 'rgba(138, 124, 108, 0.42)';
      aCtx.fillRect(jointX, y, 2.5, pH);
      bCtx.fillStyle = gray(52);
      bCtx.fillRect(jointX, y, 3, pH);

      // Flowing horizontal wood grain lines (periodic in x for seamless wrapping)
      const phase = rand() * Math.PI * 2;
      const grainCount = 14;
      for (let g = 0; g < grainCount; g++) {
        const gyBase = y + 4 + (g / grainCount) * (pH - 8);
        const amp = 1.6 + rand() * 2.8;
        const freq = rand() > 0.5 ? 1 : 2;
        const bright = rand() > 0.52;
        aCtx.strokeStyle = bright ? 'rgba(255, 252, 245, 0.34)' : 'rgba(154, 138, 120, 0.20)';
        aCtx.lineWidth = 1.2 + rand() * 1.8;
        bCtx.strokeStyle = bright ? gray(bLum + 18) : gray(bLum - 22);
        bCtx.lineWidth = 1.2 + rand() * 1.5;

        aCtx.beginPath();
        bCtx.beginPath();
        for (let x = 0; x <= size; x += 16) {
          const gy = gyBase + Math.sin((x / size) * Math.PI * 2 * freq + phase + g * 0.45) * amp;
          if (x === 0) {
            aCtx.moveTo(x, gy);
            bCtx.moveTo(x, gy);
          } else {
            aCtx.lineTo(x, gy);
            bCtx.lineTo(x, gy);
          }
        }
        aCtx.stroke();
        bCtx.stroke();
      }

      // Occasional subtle wood knot
      if (rand() < 0.45) {
        const kx = 48 + rand() * (size - 96);
        const ky = y + pH * (0.28 + rand() * 0.44);
        const krx = 12 + rand() * 10;
        const kry = 5 + rand() * 4;
        for (let ring = 3; ring >= 1; ring--) {
          aCtx.strokeStyle = `rgba(148, 132, 114, ${0.14 + (3 - ring) * 0.08})`;
          aCtx.lineWidth = 1.4;
          aCtx.beginPath();
          aCtx.ellipse(kx, ky, krx * (ring / 2.2), kry * (ring / 2.2), 0, 0, Math.PI * 2);
          aCtx.stroke();

          bCtx.strokeStyle = gray(bLum - 28);
          bCtx.lineWidth = 1.2;
          bCtx.beginPath();
          bCtx.ellipse(kx, ky, krx * (ring / 2.2), kry * (ring / 2.2), 0, 0, Math.PI * 2);
          bCtx.stroke();
        }
      }

      // Crisp plank seam groove
      aCtx.fillStyle = 'rgba(130, 118, 104, 0.50)';
      aCtx.fillRect(0, y, size, 3);
      aCtx.fillStyle = 'rgba(255, 253, 248, 0.38)';
      aCtx.fillRect(0, y + 3, size, 2);

      bCtx.fillStyle = gray(38);
      bCtx.fillRect(0, y, size, 4);
      bCtx.fillStyle = gray(208);
      bCtx.fillRect(0, y + 4, size, 3);

      rCtx.fillStyle = gray(246);
      rCtx.fillRect(0, y, size, 4);
    }
  } else if (kind === 'brick_course') {
    // Running-bond masonry bricks with warm cream-sand mortar and per-brick variation
    aCtx.fillStyle = warmGray(222, 4);
    aCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = gray(52);
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = gray(244);
    rCtx.fillRect(0, 0, size, size);

    const rows = 12;
    const cols = 6;
    const rowH = size / rows;
    const colW = size / cols;
    const mortar = 5;

    for (let row = 0; row < rows; row++) {
      const off = (row % 2) * (colW * 0.5);
      const y = row * rowH;
      for (let col = -1; col <= cols; col++) {
        const x = col * colW + off;
        const lum = 240 + (rand() - 0.5) * 20;
        const bLum = 186 + (rand() - 0.5) * 34;
        const rough = 214 + Math.floor(rand() * 28);

        drawTiled(aCtx, size, (ox, oy) => {
          const sx = x + ox + mortar * 0.5;
          const sy = y + oy + mortar * 0.5;
          const bw = colW - mortar;
          const bh = rowH - mortar;
          aCtx.fillStyle = warmGray(lum, 3);
          aCtx.beginPath();
          aCtx.roundRect(sx, sy, bw, bh, 3.5);
          aCtx.fill();

          // Subtle inner highlight bevel
          aCtx.strokeStyle = 'rgba(255, 252, 246, 0.34)';
          aCtx.lineWidth = 1.5;
          aCtx.beginPath();
          aCtx.moveTo(sx + 2, sy + bh - 2);
          aCtx.lineTo(sx + 2, sy + 2);
          aCtx.lineTo(sx + bw - 2, sy + 2);
          aCtx.stroke();
        });

        drawTiled(bCtx, size, (ox, oy) => {
          const sx = x + ox + mortar * 0.5;
          const sy = y + oy + mortar * 0.5;
          bCtx.fillStyle = gray(bLum);
          bCtx.beginPath();
          bCtx.roundRect(sx, sy, colW - mortar, rowH - mortar, 4);
          bCtx.fill();
        });

        drawTiled(rCtx, size, (ox, oy) => {
          const sx = x + ox + mortar * 0.5;
          const sy = y + oy + mortar * 0.5;
          rCtx.fillStyle = gray(rough);
          rCtx.beginPath();
          rCtx.roundRect(sx, sy, colW - mortar, rowH - mortar, 3.5);
          rCtx.fill();
        });
      }
    }

    // Subtle mortar & brick speckles
    for (let i = 0; i < 650; i++) {
      const sx = rand() * size;
      const sy = rand() * size;
      const sr = 1 + rand() * 2.2;
      aCtx.fillStyle = rand() > 0.5 ? 'rgba(255, 252, 246, 0.28)' : 'rgba(162, 152, 140, 0.14)';
      aCtx.fillRect(sx, sy, sr, sr);
      bCtx.fillStyle = rand() > 0.5 ? 'rgba(230,230,230,0.22)' : 'rgba(90,90,90,0.22)';
      bCtx.fillRect(sx, sy, sr, sr);
    }
  } else if (kind === 'stone_ashlar') {
    // Hand-hewn Palworld sandstone/limestone ashlar blocks with chiseled bevels, mortar joints, speckles
    aCtx.fillStyle = warmGray(220, 4);
    aCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = gray(46);
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = gray(244);
    rCtx.fillRect(0, 0, size, size);

    const rows = 6;
    const rowH = size / rows;
    const gap = 6;

    for (let row = 0; row < rows; row++) {
      const y = row * rowH;
      const splits = row % 2 === 0 ? [0, 0.34, 0.72, 1.0] : [0, 0.22, 0.56, 0.86, 1.0];
      for (let i = 0; i < splits.length - 1; i++) {
        const x0 = splits[i] * size;
        const x1 = splits[i + 1] * size;
        const bw = x1 - x0 - gap;
        const bh = rowH - gap;
        const lum = 238 + (rand() - 0.5) * 18;
        const bLum = 188 + (rand() - 0.5) * 32;
        const rough = 216 + Math.floor(rand() * 26);

        drawTiled(aCtx, size, (ox, oy) => {
          const sx = x0 + ox + gap * 0.5;
          const sy = y + oy + gap * 0.5;
          aCtx.fillStyle = warmGray(lum, 3);
          aCtx.beginPath();
          aCtx.roundRect(sx, sy, bw, bh, 5);
          aCtx.fill();

          // Chiseled sunlit top-left bevel and cool lower-right bevel
          aCtx.strokeStyle = 'rgba(255, 253, 248, 0.45)';
          aCtx.lineWidth = 2.6;
          aCtx.beginPath();
          aCtx.moveTo(sx + 4, sy + bh - 4);
          aCtx.lineTo(sx + 4, sy + 4);
          aCtx.lineTo(sx + bw - 4, sy + 4);
          aCtx.stroke();

          aCtx.strokeStyle = 'rgba(150, 140, 128, 0.26)';
          aCtx.lineWidth = 2.4;
          aCtx.beginPath();
          aCtx.moveTo(sx + bw - 3, sy + 5);
          aCtx.lineTo(sx + bw - 3, sy + bh - 3);
          aCtx.lineTo(sx + 5, sy + bh - 3);
          aCtx.stroke();
        });

        drawTiled(bCtx, size, (ox, oy) => {
          const sx = x0 + ox + gap * 0.5;
          const sy = y + oy + gap * 0.5;
          bCtx.fillStyle = gray(bLum - 32);
          bCtx.beginPath();
          bCtx.roundRect(sx, sy, bw, bh, 5);
          bCtx.fill();
          bCtx.fillStyle = gray(bLum);
          bCtx.beginPath();
          bCtx.roundRect(sx + 5, sy + 5, Math.max(4, bw - 10), Math.max(4, bh - 10), 3);
          bCtx.fill();
        });

        drawTiled(rCtx, size, (ox, oy) => {
          const sx = x0 + ox + gap * 0.5;
          const sy = y + oy + gap * 0.5;
          rCtx.fillStyle = gray(rough);
          rCtx.beginPath();
          rCtx.roundRect(sx, sy, bw, bh, 5);
          rCtx.fill();
        });
      }
    }

    // Subtle stone grain & mineral speckles
    for (let i = 0; i < 950; i++) {
      const sx = rand() * size;
      const sy = rand() * size;
      const sr = 1 + rand() * 3;
      const bright = rand() > 0.48;
      aCtx.fillStyle = bright ? 'rgba(255, 253, 246, 0.28)' : 'rgba(148, 138, 126, 0.14)';
      aCtx.fillRect(sx, sy, sr, sr * 0.85);
      bCtx.fillStyle = bright ? 'rgba(235, 235, 235, 0.20)' : 'rgba(72, 72, 72, 0.22)';
      bCtx.fillRect(sx, sy, sr, sr * 0.85);
    }
  } else if (kind === 'cobble_flagstone') {
    // Fitted rounded flagstones / cobblestones with warm sand grout
    aCtx.fillStyle = warmGray(220, 4);
    aCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = gray(50);
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = gray(245);
    rCtx.fillRect(0, 0, size, size);

    const rows = 9;
    const cols = 7;
    const rowH = size / rows;
    const colW = size / cols;

    for (let row = 0; row < rows; row++) {
      const off = (row % 2) * (colW * 0.5);
      const y = row * rowH;
      for (let col = -1; col <= cols; col++) {
        const jx = (rand() - 0.5) * 7;
        const jy = (rand() - 0.5) * 4;
        const x = col * colW + off + jx;
        const yy = y + jy;
        const sw = colW - 8 + (rand() - 0.5) * 4;
        const sh = rowH - 7 + (rand() - 0.5) * 3;
        const lum = 238 + (rand() - 0.5) * 18;
        const bLum = 192 + (rand() - 0.5) * 34;
        const rough = 212 + Math.floor(rand() * 28);

        drawTiled(aCtx, size, (ox, oy) => {
          const sx = x + ox + 4;
          const sy = yy + oy + 3.5;
          aCtx.fillStyle = warmGray(lum, 3);
          aCtx.beginPath();
          aCtx.roundRect(sx, sy, sw, sh, 10);
          aCtx.fill();
          aCtx.strokeStyle = 'rgba(154, 144, 130, 0.28)';
          aCtx.lineWidth = 2;
          aCtx.stroke();
        });

        drawTiled(bCtx, size, (ox, oy) => {
          const sx = x + ox + 4;
          const sy = yy + oy + 3.5;
          const cx = sx + sw * 0.5;
          const cy = sy + sh * 0.5;
          const rad = Math.max(sw, sh) * 0.58;
          const g = bCtx.createRadialGradient(cx, cy, 2, cx, cy, rad);
          g.addColorStop(0, gray(Math.min(255, bLum + 26)));
          g.addColorStop(0.75, gray(bLum - 12));
          g.addColorStop(1, gray(66));
          bCtx.fillStyle = g;
          bCtx.beginPath();
          bCtx.roundRect(sx, sy, sw, sh, 10);
          bCtx.fill();
        });

        drawTiled(rCtx, size, (ox, oy) => {
          const sx = x + ox + 4;
          const sy = yy + oy + 3.5;
          rCtx.fillStyle = gray(rough);
          rCtx.beginPath();
          rCtx.roundRect(sx, sy, sw, sh, 10);
          rCtx.fill();
        });
      }
    }
  } else if (kind === 'foliage_leaf') {
    // Layered painterly leaf clusters
    aCtx.fillStyle = gray(224);
    aCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = gray(74);
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = gray(236);
    rCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 210; i++) {
      const px = rand() * size;
      const py = rand() * size;
      const len = 16 + rand() * 24;
      const wid = 8 + rand() * 11;
      const ang = rand() * Math.PI * 2;
      const lum = 228 + (rand() - 0.5) * 32;
      const bLum = 120 + Math.floor(rand() * 120);
      const rough = 214 + Math.floor(rand() * 30);

      drawTiled(aCtx, size, (ox, oy) => {
        aCtx.save();
        aCtx.translate(px + ox, py + oy);
        aCtx.rotate(ang);
        aCtx.fillStyle = warmGray(lum, 2);
        aCtx.beginPath();
        aCtx.ellipse(0, 0, len, wid, 0, 0, Math.PI * 2);
        aCtx.fill();
        aCtx.strokeStyle = 'rgba(145, 145, 138, 0.20)';
        aCtx.lineWidth = 1.4;
        aCtx.beginPath();
        aCtx.moveTo(-len * 0.72, 0);
        aCtx.lineTo(len * 0.72, 0);
        aCtx.stroke();
        aCtx.restore();
      });

      drawTiled(bCtx, size, (ox, oy) => {
        bCtx.save();
        bCtx.translate(px + ox, py + oy);
        bCtx.rotate(ang);
        bCtx.fillStyle = gray(bLum);
        bCtx.beginPath();
        bCtx.ellipse(0, 0, len, wid, 0, 0, Math.PI * 2);
        bCtx.fill();
        bCtx.strokeStyle = gray(Math.min(255, bLum + 26));
        bCtx.lineWidth = 1.5;
        bCtx.beginPath();
        bCtx.moveTo(-len * 0.68, 0);
        bCtx.lineTo(len * 0.68, 0);
        bCtx.stroke();
        bCtx.restore();
      });

      drawTiled(rCtx, size, (ox, oy) => {
        rCtx.save();
        rCtx.translate(px + ox, py + oy);
        rCtx.rotate(ang);
        rCtx.fillStyle = gray(rough);
        rCtx.beginPath();
        rCtx.ellipse(0, 0, len, wid, 0, 0, Math.PI * 2);
        rCtx.fill();
        rCtx.restore();
      });
    }
  } else if (kind === 'brushed_metal') {
    // Subtle directional brushed metal streaks
    aCtx.fillStyle = gray(242);
    aCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = gray(128);
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = gray(224);
    rCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 900; i++) {
      const y = rand() * size;
      const h = 0.8 + rand() * 2.1;
      const delta = (rand() - 0.5) * 18;
      aCtx.fillStyle = gray(242 + delta);
      aCtx.globalAlpha = 0.42;
      aCtx.fillRect(0, y, size, h);

      bCtx.fillStyle = gray(128 + delta * 2.2);
      bCtx.globalAlpha = 0.45;
      bCtx.fillRect(0, y, size, h);

      rCtx.fillStyle = gray(224 + delta * 1.4);
      rCtx.globalAlpha = 0.42;
      rCtx.fillRect(0, y, size, h);
    }
    aCtx.globalAlpha = 1;
    bCtx.globalAlpha = 1;
    rCtx.globalAlpha = 1;

    // Very soft horizontal sheen bands
    for (let i = 0; i < 8; i++) {
      const y = rand() * size;
      const bw = 24 + rand() * 44;
      drawTiled(aCtx, size, (ox, oy) => {
        if (ox !== 0) return;
        const g = aCtx.createLinearGradient(0, y + oy - bw, 0, y + oy + bw);
        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(0.5, 'rgba(255,255,255,0.12)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        aCtx.fillStyle = g;
        aCtx.fillRect(0, y + oy - bw, size, bw * 2);
      });
    }
  } else {
    // stucco_plaster: soft troweled plaster variation & faint warm mottling (bright neutral-warm)
    aCtx.fillStyle = warmGray(244, 3);
    aCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = gray(128);
    bCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = gray(232);
    rCtx.fillRect(0, 0, size, size);

    for (let i = 0; i < 72; i++) {
      const px = rand() * size;
      const py = rand() * size;
      const rad = 34 + rand() * 72;
      const bright = rand() > 0.48;
      drawTiled(aCtx, size, (ox, oy) => {
        const cx = px + ox;
        const cy = py + oy;
        const g = aCtx.createRadialGradient(cx, cy, 4, cx, cy, rad);
        g.addColorStop(0, bright ? 'rgba(255, 253, 248, 0.24)' : 'rgba(216, 208, 198, 0.16)');
        g.addColorStop(1, 'rgba(244, 241, 236, 0)');
        aCtx.fillStyle = g;
        aCtx.beginPath();
        aCtx.arc(cx, cy, rad, 0, Math.PI * 2);
        aCtx.fill();
      });

      drawTiled(bCtx, size, (ox, oy) => {
        const cx = px + ox;
        const cy = py + oy;
        const g = bCtx.createRadialGradient(cx, cy, 4, cx, cy, rad);
        g.addColorStop(0, bright ? 'rgba(182, 182, 182, 0.28)' : 'rgba(84, 84, 84, 0.26)');
        g.addColorStop(1, 'rgba(128, 128, 128, 0)');
        bCtx.fillStyle = g;
        bCtx.beginPath();
        bCtx.arc(cx, cy, rad, 0, Math.PI * 2);
        bCtx.fill();
      });

      drawTiled(rCtx, size, (ox, oy) => {
        const cx = px + ox;
        const cy = py + oy;
        const g = rCtx.createRadialGradient(cx, cy, 4, cx, cy, rad);
        g.addColorStop(0, bright ? 'rgba(246, 246, 246, 0.26)' : 'rgba(212, 212, 212, 0.24)');
        g.addColorStop(1, 'rgba(232, 232, 232, 0)');
        rCtx.fillStyle = g;
        rCtx.beginPath();
        rCtx.arc(cx, cy, rad, 0, Math.PI * 2);
        rCtx.fill();
      });
    }

    // Subtle troweled sand grains
    for (let i = 0; i < 800; i++) {
      const sx = rand() * size;
      const sy = rand() * size;
      const sr = 1 + rand() * 2.2;
      aCtx.fillStyle = rand() > 0.5 ? 'rgba(255, 253, 248, 0.24)' : 'rgba(196, 188, 178, 0.14)';
      aCtx.fillRect(sx, sy, sr, sr);
      bCtx.fillStyle = rand() > 0.5 ? 'rgba(176, 176, 176, 0.24)' : 'rgba(88, 88, 88, 0.22)';
      bCtx.fillRect(sx, sy, sr, sr);
    }
  }

  return { albedoC, bumpC, roughC };
}

const _surfaceMapCache = new Map();

export function getPalworldSurfaceMaps(kind = 'stucco_plaster') {
  const resolvedKind = Object.prototype.hasOwnProperty.call(SURFACE_MAP_SPECS, kind)
    ? kind
    : 'stucco_plaster';
  if (_surfaceMapCache.has(resolvedKind)) {
    return _surfaceMapCache.get(resolvedKind);
  }

  const spec = SURFACE_MAP_SPECS[resolvedKind];
  const { albedoC, bumpC, roughC } = createSurfaceCanvases(resolvedKind, 512);

  const configureTex = (canvas, isColor) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  const entry = {
    map: configureTex(albedoC, true),
    bumpMap: configureTex(bumpC, false),
    roughnessMap: configureTex(roughC, false),
    bumpScale: spec.bumpScale,
    repeatMeters: spec.repeatMeters,
  };
  _surfaceMapCache.set(resolvedKind, entry);
  return entry;
}

function classifySurfaceKind(name) {
  if (/roof|terra|terracotta|shingle|thatch|(?:^|[\s_])tile/i.test(name) && !/floor/i.test(name)) {
    return 'roof_tile';
  }
  if (/wood|cedar|timber|deck|door|log|barrel|crate|chest|lounger|bench|bamboo|drift|shut|shutter|fascia|firewood/i.test(name)) {
    return 'wood_planks';
  }
  if (/brick|bordeaux|burgundy/i.test(name)) {
    return 'brick_course';
  }
  if (/cobble|pave|plaza|drive/i.test(name)) {
    return 'cobble_flagstone';
  }
  if (/stone|plinth|granite|limestone|sandstone|coping|ochre/i.test(name)) {
    return 'stone_ashlar';
  }
  if (/leaf|hedge|shrub|grass|fern|pitch/i.test(name)) {
    return 'foliage_leaf';
  }
  if (/steel|metal|copper|patina|iron|brass|bronze|silver|truss|anthracite|chrome/i.test(name)) {
    return 'brushed_metal';
  }
  return 'stucco_plaster';
}

/**
 * Generates a high-resolution, seamless procedural multi-scale ground detail texture
 * for a given biome so `chase3d` close-up ground stays razor sharp at 1 m distance.
 */
function createBiomeDetailCanvas(kind = 'meadow', size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const rand = makeSeededRand(kind);

  if (kind === 'sand') {
    ctx.fillStyle = '#f2da9a';
    ctx.fillRect(0, 0, size, size);
    // Soft wind-rippled sand dunes
    for (let y = 0; y < size; y += 22) {
      ctx.strokeStyle = 'rgba(214, 178, 108, 0.25)';
      ctx.lineWidth = 6;
      ctx.beginPath();
      for (let x = 0; x <= size; x += 32) {
        const wy = y + Math.sin((x / size) * Math.PI * 2 + y * 0.08) * 5;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255, 252, 232, 0.45)' : 'rgba(196, 154, 88, 0.28)';
      ctx.fillRect(rand() * size, rand() * size, 2 + rand() * 3, 2 + rand() * 2);
    }
  } else if (kind === 'cobble') {
    ctx.fillStyle = '#cbc3b4';
    ctx.fillRect(0, 0, size, size);
    const rowH = 32;
    const colW = 46;
    for (let row = 0; row < size / rowH; row++) {
      const off = (row % 2) * (colW * 0.5);
      for (let col = -1; col < size / colW + 1; col++) {
        const x = col * colW + off + 2;
        const y = row * rowH + 2;
        const v = 186 + Math.floor(rand() * 34);
        ctx.fillStyle = `rgb(${v + 8}, ${v + 2}, ${v - 8})`;
        ctx.beginPath();
        ctx.roundRect(x, y, colW - 4, rowH - 4, 6);
        ctx.fill();
        ctx.strokeStyle = 'rgba(92, 86, 76, 0.26)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  } else if (kind === 'gravel') {
    ctx.fillStyle = '#dfd4bc';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 1200; i++) {
      const r = 1.5 + rand() * 3.8;
      ctx.fillStyle = rand() > 0.45 ? 'rgba(255, 250, 238, 0.48)' : 'rgba(156, 140, 112, 0.34)';
      ctx.beginPath();
      ctx.arc(rand() * size, rand() * size, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Rich sunlit Palworld emerald meadow with subtle painterly patches & tiny blades
    ctx.fillStyle = kind === 'forest' ? '#4f9142' : '#6cc24e';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 42; i++) {
      const px = rand() * size;
      const py = rand() * size;
      const rad = 32 + rand() * 68;
      const bright = rand() > 0.48;
      for (let ox = -1; ox <= 1; ox++) {
        for (let oy = -1; oy <= 1; oy++) {
          const cx = px + ox * size;
          const cy = py + oy * size;
          const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
          if (kind === 'forest') {
            g.addColorStop(0, bright ? 'rgba(104, 168, 76, 0.22)' : 'rgba(46, 98, 42, 0.24)');
            g.addColorStop(1, 'rgba(79, 145, 66, 0)');
          } else {
            g.addColorStop(0, bright ? 'rgba(152, 224, 96, 0.22)' : 'rgba(72, 152, 58, 0.18)');
            g.addColorStop(1, 'rgba(108, 194, 78, 0)');
          }
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(cx, cy, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Crisp subtle grass blade tufts visible right in front of the player in chase3d
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    for (let i = 0; i < 480; i++) {
      const bx = rand() * size;
      const by = rand() * size;
      ctx.strokeStyle = rand() > 0.45 ? 'rgba(174, 236, 114, 0.34)' : 'rgba(44, 112, 40, 0.28)';
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + (rand() - 0.5) * 6, by - 5 - rand() * 7);
      ctx.stroke();
    }
  }

  return canvas;
}

const _texCache = new Map();

export function getSeamlessDetailTexture(kind = 'meadow', repeatX = 1, repeatY = 1) {
  let base = _texCache.get(kind);
  if (!base) {
    const canvas = createBiomeDetailCanvas(kind, 512);
    base = new THREE.CanvasTexture(canvas);
    base.colorSpace = THREE.SRGBColorSpace;
    base.wrapS = THREE.RepeatWrapping;
    base.wrapT = THREE.RepeatWrapping;
    base.anisotropy = 8;
    base.needsUpdate = true;
    _texCache.set(kind, base);
  }
  if (repeatX === 1 && repeatY === 1) return base;
  const clone = base.clone();
  clone.repeat.set(repeatX, repeatY);
  clone.wrapS = THREE.RepeatWrapping;
  clone.wrapT = THREE.RepeatWrapping;
  clone.anisotropy = 8;
  clone.needsUpdate = true;
  return clone;
}

/**
 * Injects a subtle, warm Palworld Fresnel rim-light term into a MeshStandardMaterial
 * so silhouettes pop warmly against blue sky and lush emerald grass without black ink outlines.
 */
export function attachPalworldRimShader(material, { strength = 0.22, power = 2.6, color = RIM_COLOR_DEFAULT } = {}) {
  if (!material || material.userData?.plfRimPatched || !material.isMeshStandardMaterial) return material;
  material.userData = material.userData || {};
  material.userData.plfRimPatched = true;
  const rimCol = color instanceof THREE.Color ? color.clone() : new THREE.Color(color);
  material.customProgramCacheKey = () => `plf_pal_rim_${strength.toFixed(2)}_${power.toFixed(1)}`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPlfRimColor = { value: rimCol };
    shader.uniforms.uPlfRimStrength = { value: strength };
    shader.uniforms.uPlfRimPower = { value: power };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform vec3 uPlfRimColor;
uniform float uPlfRimStrength;
uniform float uPlfRimPower;`
      )
      .replace(
        '#include <dithering_fragment>',
        `{
  vec3 _rvDir = normalize(vViewPosition);
  float _rvFres = pow(clamp(1.0 - max(dot(normalize(normal), _rvDir), 0.0), 0.0, 1.0), uPlfRimPower);
  gl_FragColor.rgb += uPlfRimColor * (_rvFres * uPlfRimStrength);
}
#include <dithering_fragment>`
      );
  };
  material.needsUpdate = true;
  return material;
}

/**
 * Harmonizes every material & shadow setting inside a loaded GLB root according to its asset category.
 * For architectural categories ('building', 'transit', 'bridge'), auto-generates world-scale UVs
 * and attaches procedural tactile Palworld PBR maps (map, bumpMap, roughnessMap) without losing GLB hues.
 * Removes any legacy harsh black edge-lines (`LineSegments`).
 */
export function applyPalworldStyle(root, category = 'building', opts = {}) {
  if (!root) return root;
  const meterScale = opts.meterScale ?? 1.0;
  const rimStrength =
    opts.rimStrength ??
    (category === 'pokemon' ? 0.3 : category === 'hero' ? 0.24 : category === 'car' ? 0.2 : 0.14);
  const castShadow = opts.castShadow ?? category !== 'ground';
  const receiveShadow = opts.receiveShadow ?? true;
  const isArchitectural = category === 'building' || category === 'transit' || category === 'bridge';

  const seenMats = new Set();
  const clonedByMat = new Map();
  const linesToRemove = [];

  root.traverse((obj) => {
    if (obj.isLineSegments || obj.isLine) {
      if (obj.userData?.isOutlineEdge || /edge|outline/i.test(obj.name || '')) {
        linesToRemove.push(obj);
      }
      return;
    }
    if (!obj.isMesh) return;
    obj.castShadow = castShadow;
    obj.receiveShadow = receiveShadow;

    const isArrayMat = Array.isArray(obj.material);
    const mats = isArrayMat ? obj.material : [obj.material];
    let arrayMutated = false;

    for (let i = 0; i < mats.length; i++) {
      const m = mats[i];
      if (!m) continue;

      const combinedName = (String(m.name || '') + ' ' + String(obj.name || '')).toLowerCase();
      const isGlass = /glass|window|glazing|dome|vitrine|screen|water|pool/.test(combinedName);
      const isMetal = /metal|chrome|steel|brass|copper|gold|iron|rail|rim/.test(combinedName);
      const isGlow = /glow|neon|lamp|light|bulb|flame|ember|beacon/.test(combinedName);

      if (isGlow || m.isMeshBasicMaterial) continue;

      if (m.isMeshStandardMaterial) {
        if (isArchitectural && !m.map && !isGlass && !m.userData?.plfSurfaceKind) {
          const surfaceKind = classifySurfaceKind(combinedName);
          const maps = getPalworldSurfaceMaps(surfaceKind);
          ensureArchitecturalUVs(obj.geometry, meterScale, maps.repeatMeters);

          let byKind = clonedByMat.get(m);
          if (!byKind) {
            byKind = new Map();
            clonedByMat.set(m, byKind);
          }
          let cm = byKind.get(surfaceKind);
          if (!cm) {
            cm = m.clone();
            cm.userData = { ...(m.userData || {}), plfSurfaceKind: surfaceKind };
            cm.map = maps.map;
            cm.bumpMap = maps.bumpMap;
            cm.bumpScale = maps.bumpScale;
            cm.roughnessMap = maps.roughnessMap;
            if (cm.color) {
              cm.color = cm.color.clone();
              cm.color.r = Math.min(1.0, cm.color.r * 1.05);
              cm.color.g = Math.min(1.0, cm.color.g * 1.05);
              cm.color.b = Math.min(1.0, cm.color.b * 1.05);
            }
            if (surfaceKind === 'brushed_metal') {
              cm.roughness = 0.35;
            } else {
              cm.roughness = Math.max(0.85, Math.min(cm.roughness ?? 0.88, 0.92));
              if (!isMetal) cm.metalness = Math.min(cm.metalness ?? 0.0, 0.08);
            }
            if (rimStrength > 0 && !cm.transparent) {
              attachPalworldRimShader(cm, {
                strength: rimStrength,
                power: 2.9,
              });
            }
            cm.needsUpdate = true;
            byKind.set(surfaceKind, cm);
            _pbrStats.texturedMaterials++;
          }

          if (isArrayMat) {
            mats[i] = cm;
            arrayMutated = true;
          } else {
            obj.material = cm;
          }
          continue;
        }

        if (seenMats.has(m)) continue;
        seenMats.add(m);

        if (isGlass) {
          m.roughness = Math.min(m.roughness ?? 0.2, 0.16);
          m.metalness = Math.max(m.metalness ?? 0.1, 0.22);
          m.envMapIntensity = 1.45;
          if (isArchitectural && !/water|pool|fountain/.test(combinedName) && !m.userData?.plfEveningWindow) {
            m.userData = { ...(m.userData || {}), plfEveningWindow: true };
            // Warm cozy interior light on architectural windows (triggers soft Bloom & wet asphalt reflection!)
            const baseInt = /dome|vitrine|showroom|lobby/.test(combinedName) ? 1.65 : 1.38;
            m.emissive = new THREE.Color('#ffb347');
            m.emissiveIntensity = baseInt * Math.max(0, Number(getHoneyGraphicsState().cityLights) || 0);
            _litWindowMaterials.add({ mat: m, baseIntensity: baseInt });
          }
        } else if (isMetal || category === 'car') {
          m.roughness = Math.max(0.18, Math.min(m.roughness ?? 0.35, 0.42));
        } else if (category === 'pokemon') {
          m.roughness = Math.max(0.56, Math.min(m.roughness ?? 0.68, 0.78));
          m.metalness = 0.0;
        } else if (category === 'nature') {
          m.roughness = Math.max(0.76, m.roughness ?? 0.84);
          m.metalness = 0.0;
        } else {
          // Soft matte Palworld plaster/brick/timber/roof tiles
          m.roughness = Math.max(0.70, Math.min(m.roughness ?? 0.82, 0.90));
          if (!isMetal) m.metalness = Math.min(m.metalness ?? 0.0, 0.08);
        }

        if (rimStrength > 0 && !isGlass && !m.transparent) {
          attachPalworldRimShader(m, {
            strength: rimStrength,
            power: category === 'pokemon' ? 2.3 : 2.9,
          });
        }
      }
    }

    if (arrayMutated) {
      obj.material = mats;
    }
  });

  for (const ln of linesToRemove) ln.parent?.remove(ln);
  return root;
}

/**
 * Creates a soft rounded contact-shadow decal disc directly under characters, trees, cars, and buildings.
 */
let _aoDiscTex = null;
export function createSoftGroundAoDisc(radiusX = 1.0, radiusZ = 1.0, opacity = 0.3) {
  if (!_aoDiscTex) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    g.addColorStop(0, 'rgba(18, 28, 38, 0.78)');
    g.addColorStop(0.55, 'rgba(22, 34, 46, 0.34)');
    g.addColorStop(1, 'rgba(22, 34, 46, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    _aoDiscTex = new THREE.CanvasTexture(c);
    _aoDiscTex.needsUpdate = true;
  }
  const geo = new THREE.PlaneGeometry(radiusX * 2, radiusZ * 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: _aoDiscTex,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.04;
  mesh.renderOrder = 1;
  return mesh;
}

/**
 * Creates a soft rounded-rectangle contact-shadow AO decal pad directly beneath buildings and landmarks.
 */
let _aoRoundedRectTex = null;
export function createRoundedRectAoPad(widthM, depthM, opacity = 0.38) {
  if (!_aoRoundedRectTex) {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, size, size);

    // Layered soft blur-like concentric rounded rects for crisp yet feathered building contact shadow
    const layers = [
      { pad: 4, r: 44, alpha: 0.06 },
      { pad: 10, r: 40, alpha: 0.09 },
      { pad: 18, r: 34, alpha: 0.14 },
      { pad: 26, r: 28, alpha: 0.22 },
      { pad: 34, r: 22, alpha: 0.32 },
      { pad: 42, r: 16, alpha: 0.45 },
    ];
    for (const l of layers) {
      ctx.fillStyle = `rgba(18, 28, 38, ${l.alpha})`;
      ctx.beginPath();
      ctx.roundRect(l.pad, l.pad, size - l.pad * 2, size - l.pad * 2, l.r);
      ctx.fill();
    }

    _aoRoundedRectTex = new THREE.CanvasTexture(c);
    _aoRoundedRectTex.anisotropy = 4;
    _aoRoundedRectTex.needsUpdate = true;
  }

  const geo = new THREE.PlaneGeometry(widthM * 1.16, depthM * 1.16);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: _aoRoundedRectTex,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.032;
  mesh.renderOrder = 1;
  return mesh;
}

// ============================================================================
// Modul 1.2, Modul 2.1 & Modul 4.1 — Seamless Procedural Ground, Skirt, Curb
// & Heidelberg Neckar Sandstone Bastion PBR Textures / Materials
// ============================================================================

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep01(edge0, edge1, x) {
  if (edge1 <= edge0) return x < edge0 ? 0 : 1;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function parseHexSrgb(hex, fallback = { r: 141, g: 115, b: 85 }) {
  if (hex instanceof THREE.Color) {
    const str = hex.getHexString(THREE.SRGBColorSpace);
    const n = parseInt(str, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }
  if (typeof hex === 'number' && Number.isFinite(hex)) {
    const n = hex >>> 0;
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }
  if (typeof hex === 'string') {
    const s = hex.trim().replace(/^#/, '');
    if (s.length === 3) {
      const r = parseInt(s[0] + s[0], 16);
      const g = parseInt(s[1] + s[1], 16);
      const b = parseInt(s[2] + s[2], 16);
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
        return { r, g, b };
      }
    } else if (s.length >= 6) {
      const n = parseInt(s.slice(0, 6), 16);
      if (Number.isFinite(n)) {
        return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
      }
    }
  }
  return fallback;
}

const INV_SQRT2 = 0.7071067811865475;

function hashLattice2D(ix, iy, seed) {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

function gradDot2D(hash, dx, dy) {
  switch (hash & 7) {
    case 0:
      return dx;
    case 1:
      return -dx;
    case 2:
      return dy;
    case 3:
      return -dy;
    case 4:
      return (dx + dy) * INV_SQRT2;
    case 5:
      return (-dx + dy) * INV_SQRT2;
    case 6:
      return (dx - dy) * INV_SQRT2;
    default:
      return (-dx - dy) * INV_SQRT2;
  }
}

/**
 * Toroidally periodic 2D Perlin gradient noise in [-1, 1] over u, v in [0, 1).
 * Guaranteed C^2 seamless across u = 0 <-> 1 and v = 0 <-> 1 for integer periods.
 */
function periodicGradNoise2D(u, v, periodX, periodY, seed = 1) {
  const px = periodX | 0;
  const py = periodY | 0;
  const x = u * px;
  const y = v * py;
  const ix0 = x >= 0 ? x | 0 : Math.floor(x);
  const iy0 = y >= 0 ? y | 0 : Math.floor(y);
  const fx = x - ix0;
  const fy = y - iy0;

  let wx0 = ix0 >= 0 && ix0 < px ? ix0 : ix0 % px;
  if (wx0 < 0) wx0 += px;
  let wy0 = iy0 >= 0 && iy0 < py ? iy0 : iy0 % py;
  if (wy0 < 0) wy0 += py;
  const wx1 = wx0 + 1 === px ? 0 : wx0 + 1;
  const wy1 = wy0 + 1 === py ? 0 : wy0 + 1;

  const d00 = gradDot2D(hashLattice2D(wx0, wy0, seed), fx, fy);
  const d10 = gradDot2D(hashLattice2D(wx1, wy0, seed), fx - 1, fy);
  const d01 = gradDot2D(hashLattice2D(wx0, wy1, seed), fx, fy - 1);
  const d11 = gradDot2D(hashLattice2D(wx1, wy1, seed), fx - 1, fy - 1);

  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);

  const nx0 = d00 + (d10 - d00) * ux;
  const nx1 = d01 + (d11 - d01) * ux;
  const val = (nx0 + (nx1 - nx0) * uy) * 1.4142;
  return val < -1 ? -1 : val > 1 ? 1 : val;
}

function periodicFbm2D(u, v, basePeriodX, basePeriodY, octaves = 4, gain = 0.5, seed = 1) {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  let px = Math.max(1, basePeriodX | 0);
  let py = Math.max(1, basePeriodY | 0);
  for (let o = 0; o < octaves; o++) {
    sum += amp * periodicGradNoise2D(u, v, px, py, seed + o * 97);
    norm += amp;
    amp *= gain;
    px <<= 1;
    py <<= 1;
  }
  return norm > 0 ? sum / norm : 0;
}

function cloneTextureWithRepeat(tex, repeatX = 1, repeatY = 1) {
  if (!tex || (repeatX === 1 && repeatY === 1)) return tex;
  const cloned = tex.clone();
  cloned.wrapS = tex.wrapS;
  cloned.wrapT = tex.wrapT;
  cloned.colorSpace = tex.colorSpace;
  cloned.anisotropy = tex.anisotropy;
  cloned.repeat.set(repeatX, repeatY);
  cloned.needsUpdate = true;
  return cloned;
}

// ----------------------------------------------------------------------------
// 1. Modul 1.2 — Natural Bavarian Forest Dirt/Gravel Road (`bav_forest`)
// ----------------------------------------------------------------------------

let _naturalForestRoadCache = null;

function getNaturalForestRoadBaseMaps() {
  if (_naturalForestRoadCache) return _naturalForestRoadCache;

  const size = 512;
  const invSize = 1 / size;
  const mask = size - 1;
  const albedoC = makeCanvas(size, size);
  const bumpC = makeCanvas(size, size);
  const roughC = makeCanvas(size, size);
  const aCtx = albedoC.getContext('2d');
  const bCtx = bumpC.getContext('2d');
  const rCtx = roughC.getContext('2d');

  const aImg = aCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const aData = aImg.data;
  const bData = bImg.data;
  const rData = rImg.data;

  // Warm forest loam & crushed-gravel palette (ZERO white highway lines, ZERO 22px polka-dot blobs!)
  const LOAM_RAMP = [
    parseHexSrgb('#7c5e40'), // deep forest loam
    parseHexSrgb('#8b6c4c'), // primary warm forest loam
    parseHexSrgb('#9a7b59'), // sunlit earth & crushed gravel
    parseHexSrgb('#a68967'), // compacted warm crushed mineral gravel
  ];
  const SHOULDER_HUMUS = parseHexSrgb('#745a3e');
  const rampMaxIdx = LOAM_RAMP.length - 1;

  // Precompute symmetric periodic outer-shoulder profile along U
  const shoulderByX = new Float32Array(size);
  for (let px = 0; px < size; px++) {
    shoulderByX[px] = Math.pow(0.5 + 0.5 * Math.cos(px * invSize * Math.PI * 2), 3.2);
  }
  const invTrackVar = -1 / (2 * 0.072 * 0.072);
  const invCrownVar = -1 / (2 * 0.082 * 0.082);

  for (let py = 0; py < size; py++) {
    const v = py * invSize;
    // Gentle periodic wheel-track meander along V
    const wander =
      0.01 * Math.sin(v * Math.PI * 2) + 0.005 * Math.cos(v * Math.PI * 4 + 1.15);
    const leftCenter = 0.28 + wander;
    const rightCenter = 0.72 + wander;
    const crownCenter = 0.5 + wander * 0.45;

    for (let px = 0; px < size; px++) {
      const u = px * invSize;

      // Multi-scale organic Perlin-style earth & crushed-gravel FBM
      const nMacro = periodicFbm2D(u, v, 4, 4, 2, 0.54, 103);
      const nMid = periodicFbm2D(u, v, 14, 10, 2, 0.55, 227);
      const nFine = periodicGradNoise2D(u, v, 52, 48, 359);
      const nMicro = periodicGradNoise2D(u, v, 128, 128, 487);

      // Subtle longitudinal compacted twin wheel-track bands at u ≈ 0.28 and u ≈ 0.72
      const dLeft = u - leftCenter;
      const dRight = u - rightCenter;
      const trackL = Math.exp(dLeft * dLeft * invTrackVar);
      const trackR = Math.exp(dRight * dRight * invTrackVar);
      const track = trackL + trackR > 1 ? 1 : trackL + trackR;

      // Softer uncompacted center crown around u ≈ 0.50
      const dCrown = u - crownCenter;
      const crown = Math.exp(dCrown * dCrown * invCrownVar);
      const shoulder = shoulderByX[px];

      // Compacted wheel tracks shift warmer/smoother toward #9a7b59..#a68967;
      // center crown & outer edges retain richer loose forest loam (#7c5e40..#8b6c4c)
      const coarseDamp = 1 - 0.3 * track;
      const tSoil = clamp01(
        0.45 +
          0.25 * nMacro +
          0.18 * nMid * coarseDamp +
          0.11 * nFine +
          0.06 * nMicro +
          0.18 * track -
          0.07 * crown -
          0.08 * shoulder
      );

      const rk = tSoil * rampMaxIdx;
      const rIdx = rk >= rampMaxIdx - 1 ? rampMaxIdx - 1 : rk | 0;
      const rf = rk - rIdx;
      const c0 = LOAM_RAMP[rIdx];
      const c1 = LOAM_RAMP[rIdx + 1];
      let cr = c0.r + (c1.r - c0.r) * rf;
      let cg = c0.g + (c1.g - c0.g) * rf;
      let cb = c0.b + (c1.b - c0.b) * rf;

      if (shoulder > 0.02 || crown > 0.05) {
        const hm = clamp01(shoulder * 0.24 + crown * 0.1);
        cr += (SHOULDER_HUMUS.r - cr) * hm;
        cg += (SHOULDER_HUMUS.g - cg) * hm;
        cb += (SHOULDER_HUMUS.b - cb) * hm;
      }

      const idx = (py * size + px) * 4;
      aData[idx] = clampByte(cr);
      aData[idx + 1] = clampByte(cg);
      aData[idx + 2] = clampByte(cb);
      aData[idx + 3] = 255;

      // Matching bump height: pressed wheel tracks sit slightly lower & smoother than crown/shoulders
      const reliefAmp = 34 + (1 - track) * 20;
      const bumpVal = clampByte(
        132 - track * 16 + crown * 6 + (0.36 * nMid * coarseDamp + 0.4 * nFine + 0.26 * nMicro) * reliefAmp
      );
      bData[idx] = bumpVal;
      bData[idx + 1] = bumpVal;
      bData[idx + 2] = bumpVal;
      bData[idx + 3] = 255;

      // Matching roughness: compacted gravel tracks slightly smoother (~0.87) vs loose loam (~0.95)
      const roughVal = clampByte(241 - track * 20 + (0.5 * nFine + 0.5 * nMicro) * 12);
      rData[idx] = roughVal;
      rData[idx + 1] = roughVal;
      rData[idx + 2] = roughVal;
      rData[idx + 3] = 255;
    }
  }

  // Hundreds of tiny 1–3 px natural mineral pebble speckles (#b89f82, #694f36, #c4ae92 at alpha 0.15..0.32)
  const PEBBLE_COLORS = [
    parseHexSrgb('#b89f82'),
    parseHexSrgb('#694f36'),
    parseHexSrgb('#c4ae92'),
  ];
  const rand = makeSeededRand('plf_bav_forest_road_v2');
  const pebbleCount = 1450;

  for (let i = 0; i < pebbleCount; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    // Strictly 1.0..3.0 px diameter (radius 0.52..1.48 px)
    const rx = 0.52 + rand() * 0.96;
    const ry = 0.5 + rand() * 0.88;
    const pCol = PEBBLE_COLORS[i % PEBBLE_COLORS.length];
    const isDarkPebble = i % PEBBLE_COLORS.length === 1;
    const alphaPeak = 0.15 + rand() * 0.17; // strictly in [0.15, 0.32]

    const x0 = Math.floor(cx - rx - 0.5);
    const x1 = Math.ceil(cx + rx + 0.5);
    const y0 = Math.floor(cy - ry - 0.5);
    const y1 = Math.ceil(cy + ry + 0.5);

    for (let yy = y0; yy <= y1; yy++) {
      const dy = (yy + 0.5 - cy) / ry;
      const wy = yy & mask;
      for (let xx = x0; xx <= x1; xx++) {
        const dx = (xx + 0.5 - cx) / rx;
        const d2 = dx * dx + dy * dy;
        if (d2 >= 1) continue;
        const falloff = 1 - d2;
        const a = alphaPeak * falloff;
        const wx = xx & mask;
        const pIdx = (wy * size + wx) * 4;

        aData[pIdx] = clampByte(aData[pIdx] * (1 - a) + pCol.r * a);
        aData[pIdx + 1] = clampByte(aData[pIdx + 1] * (1 - a) + pCol.g * a);
        aData[pIdx + 2] = clampByte(aData[pIdx + 2] * (1 - a) + pCol.b * a);

        const bumpDelta = (isDarkPebble ? 18 : 30) * falloff;
        const nb = clampByte(bData[pIdx] + bumpDelta);
        bData[pIdx] = nb;
        bData[pIdx + 1] = nb;
        bData[pIdx + 2] = nb;

        const nr = clampByte(rData[pIdx] - 14 * falloff);
        rData[pIdx] = nr;
        rData[pIdx + 1] = nr;
        rData[pIdx + 2] = nr;
      }
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const makeTex = (canvas, isColor) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  const map = makeTex(albedoC, true);
  const bumpMap = makeTex(bumpC, false);
  const roughnessMap = makeTex(roughC, false);
  map.userData = { bumpMap, roughnessMap, bumpScale: 0.028 };

  _naturalForestRoadCache = { map, bumpMap, roughnessMap, bumpScale: 0.028 };
  return _naturalForestRoadCache;
}

/**
 * Generates a 512x512 seamless tileable procedural CanvasTexture for the Bavarian Forest
 * dirt/gravel road (`bav_forest`) — ZERO white highway lines, ZERO 22px polka-dot circles.
 */
export function createNaturalForestRoadTexture(options = {}) {
  const base = getNaturalForestRoadBaseMaps();
  const repeatX = options.repeatX ?? 1;
  const repeatY = options.repeatY ?? 1;
  if (repeatX === 1 && repeatY === 1) return base.map;
  const tex = cloneTextureWithRepeat(base.map, repeatX, repeatY);
  tex.userData = {
    bumpMap: cloneTextureWithRepeat(base.bumpMap, repeatX, repeatY),
    roughnessMap: cloneTextureWithRepeat(base.roughnessMap, repeatX, repeatY),
    bumpScale: base.bumpScale,
  };
  return tex;
}

/**
 * Creates a natural Bavarian Forest dirt/gravel MeshStandardMaterial (`roughness: 0.92, metalness: 0.02`)
 * with matching bump/roughness maps and optional vertex-alpha / UV lateral edge feathering.
 */
export function createNaturalForestRoadMaterial(options = {}) {
  const base = getNaturalForestRoadBaseMaps();
  const repeatX = options.repeatX ?? 1;
  const repeatY = options.repeatY ?? 1;
  const map = cloneTextureWithRepeat(base.map, repeatX, repeatY);
  const bumpMap = cloneTextureWithRepeat(base.bumpMap, repeatX, repeatY);
  const roughnessMap = cloneTextureWithRepeat(base.roughnessMap, repeatX, repeatY);

  const edgeFeatherWidth =
    options.edgeFeather === true
      ? 0.085
      : Number.isFinite(options.edgeFeather) && options.edgeFeather > 0
        ? Math.min(0.45, options.edgeFeather)
        : 0;
  const useVertexColors = Boolean(options.vertexColors || options.vertexAlpha);
  const isTransparent = Boolean(options.transparent || options.vertexAlpha || edgeFeatherWidth > 0);

  const mat = new THREE.MeshStandardMaterial({
    map,
    bumpMap,
    bumpScale: options.bumpScale ?? base.bumpScale,
    roughnessMap,
    roughness: options.roughness ?? 0.92,
    metalness: options.metalness ?? 0.02,
    vertexColors: useVertexColors,
    transparent: isTransparent,
    depthWrite: options.depthWrite ?? !Boolean(options.vertexAlpha || edgeFeatherWidth > 0),
    polygonOffset: Boolean(options.polygonOffset),
    polygonOffsetFactor: options.polygonOffsetFactor ?? 0,
    polygonOffsetUnits: options.polygonOffsetUnits ?? 0,
  });

  if (edgeFeatherWidth > 0) {
    mat.customProgramCacheKey = () => `plf_forest_road_feather_${edgeFeatherWidth.toFixed(3)}`;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uPlfEdgeFeather = { value: edgeFeatherWidth };
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
uniform float uPlfEdgeFeather;`
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
#ifdef USE_MAP
{
  float _plfLatU = fract(vMapUv.x);
  float _plfFeather = smoothstep(0.0, uPlfEdgeFeather, _plfLatU) * smoothstep(0.0, uPlfEdgeFeather, 1.0 - _plfLatU);
  diffuseColor.a *= _plfFeather;
}
#endif`
        );
    };
  }

  _pbrStats.texturedMaterials++;
  return mat;
}

// ----------------------------------------------------------------------------
// 2. Modul 1.2 & Modul 2.1 — Soft Dirt/Grass Edge Skirt Shader (`512 × 128`)
// ----------------------------------------------------------------------------

const _softDirtSkirtTexCache = new Map();

/**
 * Builds a 512x128 seamless procedural RGBA CanvasTexture (`wrapS = RepeatWrapping`,
 * `wrapT = ClampToEdgeWrapping`) fading organically from warm earthy dust/loam at `v = 0`
 * (inner path/curb edge, `alpha ≈ 0.88`) to warm grassy earth at `v = 1` (outer grass edge, `alpha = 0.0`)
 * with multi-frequency 2D Perlin-style soil/tuft wisps along `U`.
 */
export function createSoftDirtSkirtTexture(options = {}) {
  const innerHexKey = String(options.innerHex ?? '#8d7355').toLowerCase();
  const innerHiKey = String(options.innerHighlightHex ?? (options.innerHex ? '' : '#9c8468')).toLowerCase();
  const outerHexKey = String(options.outerHex ?? '#6f7d4e').toLowerCase();
  const maxAlpha = clamp01(options.maxAlpha ?? 0.88);
  const cacheKey = `${innerHexKey}|${innerHiKey}|${outerHexKey}|${maxAlpha.toFixed(3)}`;

  let baseTex = _softDirtSkirtTexCache.get(cacheKey);
  if (!baseTex) {
    const width = 512;
    const height = 128;
    const canvas = makeCanvas(width, height);
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(width, height);
    const data = img.data;

    const innerBase = parseHexSrgb(options.innerHex ?? '#8d7355');
    const innerWarm = innerHiKey
      ? parseHexSrgb(innerHiKey)
      : {
          r: Math.min(255, innerBase.r + 15),
          g: Math.min(255, innerBase.g + 15),
          b: Math.min(255, innerBase.b + 16),
        };
    const outerGrass = parseHexSrgb(options.outerHex ?? '#6f7d4e');

    // Precompute multi-frequency periodic organic reach & inner-edge modulation along U (512 px)
    const reachByU = new Float32Array(width);
    const innerModByU = new Float32Array(width);
    for (let px = 0; px < width; px++) {
      const u = px / width;
      const nLobe = periodicFbm2D(u, 0.25, 6, 4, 3, 0.55, 601);
      const nWisp = periodicFbm2D(u, 0.62, 22, 6, 3, 0.58, 719);
      const nTuft = periodicGradNoise2D(u, 0.37, 72, 8, 829);
      // Organic soil/tuft reach undulates between ~0.46 and ~0.95 of V (never a rigid ruler line!)
      reachByU[px] = Math.max(0.45, Math.min(0.96, 0.73 + 0.14 * nLobe + 0.09 * nWisp + 0.05 * nTuft));
      innerModByU[px] = 1 + 0.045 * periodicGradNoise2D(u, 0.11, 16, 4, 907);
    }

    // Note: Three.js CanvasTexture defaults to flipY = true, so canvas bottom (py = height - 1)
    // maps to UV v = 0.0 (inner path/curb edge) and canvas top (py = 0) maps to UV v = 1.0 (outer grass edge).
    for (let py = 0; py < height; py++) {
      const v = 1 - py / (height - 1);
      const baseColorProg = smoothstep01(0.05, 0.86, v);
      const grainMask = (1 - smoothstep01(0.0, 0.72, v)) * 11;

      for (let px = 0; px < width; px++) {
        const u = px / width;

        const nColor = periodicFbm2D(u, v * 0.5, 10, 4, 2, 0.55, 1013);
        const nPocket = periodicFbm2D(u, v, 28, 6, 2, 0.55, 1151);
        const nSpeck = periodicGradNoise2D(u, v, 96, 24, 1277);

        // Mottled warm dust/loam (#8d7355 <-> #9c8468) transitioning into grassy earth (#6f7d4e)
        const dustMix = clamp01(0.48 + 0.42 * nColor + 0.18 * nSpeck);
        const ir = innerBase.r + (innerWarm.r - innerBase.r) * dustMix;
        const ig = innerBase.g + (innerWarm.g - innerBase.g) * dustMix;
        const ib = innerBase.b + (innerWarm.b - innerBase.b) * dustMix;
        const colorProgress = clamp01(baseColorProg + 0.12 * nColor * (1 - v));
        const cr = ir + (outerGrass.r - ir) * colorProgress;
        const cg = ig + (outerGrass.g - ig) * colorProgress;
        const cb = ib + (outerGrass.b - ib) * colorProgress;

        // Subtle close-up mineral dust grain in the inner loam zone
        const grainShift = grainMask * nSpeck;

        const reach = reachByU[px];
        let alpha = 0;
        if (py === 0 || v >= 0.992) {
          // Strictly 0.0 at v = 1.0 so ClampToEdgeWrapping never leaves an outer quad fringe
          alpha = 0;
        } else if (v <= 0.001) {
          alpha = clamp01(maxAlpha * innerModByU[px]);
        } else if (v < reach) {
          const t = v / reach;
          // Irregular 2D wispy pockets in mid-skirt while keeping v=0 anchored & v>=reach at 0
          const wispWarp = clamp01(t + 0.14 * nPocket * Math.sin(Math.PI * t));
          const falloff = Math.pow(1 - smoothstep01(0.04, 1.0, wispWarp), 1.22);
          alpha = clamp01(maxAlpha * innerModByU[px] * falloff);
        }

        const idx = (py * width + px) * 4;
        // Bleed local grassy-earth RGB even where alpha === 0 to prevent dark bilinear filtering halos
        data[idx] = clampByte(cr + grainShift);
        data[idx + 1] = clampByte(cg + grainShift * 0.9);
        data[idx + 2] = clampByte(cb + grainShift * 0.75);
        data[idx + 3] = clampByte(alpha * 255);
      }
    }

    ctx.putImageData(img, 0, 0);

    baseTex = new THREE.CanvasTexture(canvas);
    baseTex.colorSpace = THREE.SRGBColorSpace;
    baseTex.wrapS = THREE.RepeatWrapping;
    baseTex.wrapT = THREE.ClampToEdgeWrapping;
    baseTex.anisotropy = 8;
    baseTex.needsUpdate = true;
    _softDirtSkirtTexCache.set(cacheKey, baseTex);
  }

  const repeatX = options.repeatX ?? 1;
  const repeatY = options.repeatY ?? 1;
  return cloneTextureWithRepeat(baseTex, repeatX, repeatY);
}

/**
 * Creates the 0.40–0.55 m Soft Dirt/Grass Edge Skirt MeshStandardMaterial used along outer edges
 * of `bav_forest`, `PARK_PATHS`, `BUILDING_APRONS`, plazas, and road-to-forest transitions.
 */
export function createSoftDirtSkirtMaterial(options = {}) {
  const map = createSoftDirtSkirtTexture(options);
  const mat = new THREE.MeshStandardMaterial({
    map,
    transparent: true,
    depthWrite: false,
    roughness: options.roughness ?? 0.95,
    metalness: options.metalness ?? 0.0,
    opacity: options.opacity ?? 1.0,
    polygonOffset: options.polygonOffset ?? true,
    polygonOffsetFactor: options.polygonOffsetFactor ?? -1,
    polygonOffsetUnits: options.polygonOffsetUnits ?? -1,
    vertexColors: Boolean(options.vertexColors),
    side: options.side ?? THREE.FrontSide,
  });
  _pbrStats.texturedMaterials++;
  return mat;
}

// ----------------------------------------------------------------------------
// 3. Modul 2.1 — 3D Beveled Path Curb & Staircase Material (`256 × 256`)
// ----------------------------------------------------------------------------

const _path3DCurbCache = new Map();

function getPath3DCurbBaseMaps(variant = 'granite') {
  const resolved = variant === 'sandstone' ? 'sandstone' : 'granite';
  if (_path3DCurbCache.has(resolved)) return _path3DCurbCache.get(resolved);

  const size = 256;
  const step = 64; // Cut-stone joints every 64 px (4x4 dressed blocks per 256x256 tile)
  const albedoC = makeCanvas(size, size);
  const bumpC = makeCanvas(size, size);
  const roughC = makeCanvas(size, size);
  const aCtx = albedoC.getContext('2d');
  const bCtx = bumpC.getContext('2d');
  const rCtx = roughC.getContext('2d');

  const aImg = aCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const aData = aImg.data;
  const bData = bImg.data;
  const rData = rImg.data;

  const isSandstone = resolved === 'sandstone';
  // 'granite': warm light grey-beige #cfc8bc | 'sandstone': warm Heidelberg sandstone #c99b78
  const baseCol = isSandstone ? parseHexSrgb('#c99b78') : parseHexSrgb('#cfc8bc');
  const mortarCol = isSandstone ? parseHexSrgb('#8f684d') : parseHexSrgb('#958d7f');
  const hiCol = isSandstone ? parseHexSrgb('#e4bea0') : parseHexSrgb('#ebe5da');
  const loCol = isSandstone ? parseHexSrgb('#a47657') : parseHexSrgb('#ada598');

  for (let py = 0; py < size; py++) {
    const v = py / size;
    const blockY = Math.floor(py / step);
    const localY = py % step;
    const dHoriz = Math.min(localY, step - localY);

    for (let px = 0; px < size; px++) {
      const u = px / size;
      const blockX = Math.floor(px / step);
      // Stagger horizontal cut-stone joints on alternate 64 px courses while keeping primary 64 px rhythm
      const localX = px % step;
      const dVert = Math.min(localX, step - localX);

      // Subtle deterministic per-block tonal shift
      const bHash = hashLattice2D(blockX, blockY, isSandstone ? 3109 : 2111);
      const blockDelta = (((bHash & 255) / 255) - 0.5) * (isSandstone ? 14 : 10);

      // Fine dressed crystalline granite grain or warm sedimentary sandstone grain
      const nMed = periodicFbm2D(u, v, 8, 8, 3, 0.55, isSandstone ? 3203 : 2207);
      const nFine = periodicFbm2D(u, v, 32, 32, 2, 0.6, isSandstone ? 3307 : 2311);
      const nCrystal = periodicGradNoise2D(u, v, 86, 86, isSandstone ? 3413 : 2423);
      const strata = isSandstone
        ? Math.sin((py * 0.22 + (bHash & 15) + nMed * 2.2)) * 4.5
        : 0;

      const grain = nMed * 5.5 + nFine * 6.5 + nCrystal * (isSandstone ? 5.5 : 8.5) + strata;
      let r = baseCol.r + blockDelta + grain;
      let g = baseCol.g + blockDelta * 0.88 + grain * 0.92;
      let b = baseCol.b + blockDelta * 0.76 + grain * 0.84;

      let bump = 176 + nFine * 18 + nCrystal * 16;
      let rough = (isSandstone ? 226 : 216) + nFine * 12;

      // Cut-stone joints every 64 px with dressed bevel highlight & recessed mortar seam
      const wobble = nFine * 0.35;
      const dv = dVert + wobble;
      const dh = dHoriz + wobble;

      if (dv < 1.45 || dh < 1.05) {
        const jointMix = dv < 1.45 ? 0.82 : 0.62;
        const grit = nCrystal * 8;
        r = r * (1 - jointMix) + (mortarCol.r + grit) * jointMix;
        g = g * (1 - jointMix) + (mortarCol.g + grit) * jointMix;
        b = b * (1 - jointMix) + (mortarCol.b + grit) * jointMix;
        bump = dv < 1.45 ? 48 : 78;
        rough = 244;
      } else if (dv < 4.8 || dh < 3.8) {
        // Dressed stone chamfer arris adjacent to 64 px joint
        const isSunlitSide =
          (localX >= 1.45 && localX < 4.8) || (localY >= 1.05 && localY < 3.8);
        const edgeT = Math.min(
          dv < 4.8 ? (dv - 1.45) / 3.35 : 1,
          dh < 3.8 ? (dh - 1.05) / 2.75 : 1
        );
        const bevelStrength = (1 - clamp01(edgeT)) * 0.42;
        const target = isSunlitSide ? hiCol : loCol;
        r = r * (1 - bevelStrength) + target.r * bevelStrength;
        g = g * (1 - bevelStrength) + target.g * bevelStrength;
        b = b * (1 - bevelStrength) + target.b * bevelStrength;
        bump = 124 + clamp01(edgeT) * 52;
      }

      const idx = (py * size + px) * 4;
      aData[idx] = clampByte(r);
      aData[idx + 1] = clampByte(g);
      aData[idx + 2] = clampByte(b);
      aData[idx + 3] = 255;

      const bByte = clampByte(bump);
      bData[idx] = bByte;
      bData[idx + 1] = bByte;
      bData[idx + 2] = bByte;
      bData[idx + 3] = 255;

      const rByte = clampByte(rough);
      rData[idx] = rByte;
      rData[idx + 1] = rByte;
      rData[idx + 2] = rByte;
      rData[idx + 3] = 255;
    }
  }

  // Fine 1–2 px crystalline mineral flecks (quartz & mica for granite; quartz & iron-oxide for sandstone)
  const fleckColors = isSandstone
    ? [parseHexSrgb('#e7c7a9'), parseHexSrgb('#9a6c4e'), parseHexSrgb('#dcb28e')]
    : [parseHexSrgb('#ece7de'), parseHexSrgb('#8b8377'), parseHexSrgb('#dfd8cb')];
  const fleckRand = makeSeededRand(`plf_curb_flecks_${resolved}`);
  const mask = size - 1;
  for (let i = 0; i < 420; i++) {
    const fx = Math.floor(fleckRand() * size) & mask;
    const fy = Math.floor(fleckRand() * size) & mask;
    // Skip cut-stone mortar grooves
    if (fx % step < 2 || fx % step > step - 3 || fy % step < 2 || fy % step > step - 3) continue;
    const fc = fleckColors[i % fleckColors.length];
    const fa = 0.14 + fleckRand() * 0.13;
    const span = fleckRand() > 0.62 ? 2 : 1;
    for (let dy = 0; dy < span; dy++) {
      for (let dx = 0; dx < span; dx++) {
        const pIdx = (((fy + dy) & mask) * size + ((fx + dx) & mask)) * 4;
        aData[pIdx] = clampByte(aData[pIdx] * (1 - fa) + fc.r * fa);
        aData[pIdx + 1] = clampByte(aData[pIdx + 1] * (1 - fa) + fc.g * fa);
        aData[pIdx + 2] = clampByte(aData[pIdx + 2] * (1 - fa) + fc.b * fa);
      }
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const makeTex = (canvas, isColor) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  const map = makeTex(albedoC, true);
  const bumpMap = makeTex(bumpC, false);
  const roughnessMap = makeTex(roughC, false);
  map.userData = { bumpMap, roughnessMap, bumpScale: 0.022, variant: resolved };

  const entry = { map, bumpMap, roughnessMap, bumpScale: 0.022, variant: resolved };
  _path3DCurbCache.set(resolved, entry);
  return entry;
}

/**
 * Generates a 256x256 seamless dressed granite ('granite', #cfc8bc) or warm Heidelberg sandstone
 * ('sandstone', #c99b78) CanvasTexture with cut-stone joints every 64 px and fine mineral grain.
 */
export function createPath3DCurbTexture(variant = 'granite', options = {}) {
  const opts = typeof variant === 'object' && variant !== null ? variant : options;
  const resolvedVariant =
    typeof variant === 'string' ? variant : (opts.variant ?? 'granite');
  const base = getPath3DCurbBaseMaps(resolvedVariant);
  const repeatX = opts.repeatX ?? 1;
  const repeatY = opts.repeatY ?? 1;
  if (repeatX === 1 && repeatY === 1) return base.map;
  const tex = cloneTextureWithRepeat(base.map, repeatX, repeatY);
  tex.userData = {
    bumpMap: cloneTextureWithRepeat(base.bumpMap, repeatX, repeatY),
    roughnessMap: cloneTextureWithRepeat(base.roughnessMap, repeatX, repeatY),
    bumpScale: base.bumpScale,
    variant: base.variant,
  };
  return tex;
}

/**
 * Creates a 3D dressed stone MeshStandardMaterial ('granite' #cfc8bc or 'sandstone' #c99b78)
 * for 3D beveled path curb chamfers (`3D-Randstein-Fase`), park/grand staircase risers & cheek balustrades.
 */
export function createPath3DCurbMaterial(variant = 'granite', options = {}) {
  const opts = typeof variant === 'object' && variant !== null ? variant : options;
  const resolvedVariant =
    typeof variant === 'string' ? variant : (opts.variant ?? 'granite');
  const base = getPath3DCurbBaseMaps(resolvedVariant);
  const repeatX = opts.repeatX ?? 1;
  const repeatY = opts.repeatY ?? 1;

  const mat = new THREE.MeshStandardMaterial({
    map: cloneTextureWithRepeat(base.map, repeatX, repeatY),
    bumpMap: cloneTextureWithRepeat(base.bumpMap, repeatX, repeatY),
    bumpScale: opts.bumpScale ?? base.bumpScale,
    roughnessMap: cloneTextureWithRepeat(base.roughnessMap, repeatX, repeatY),
    roughness: opts.roughness ?? (base.variant === 'sandstone' ? 0.87 : 0.84),
    metalness: opts.metalness ?? 0.02,
    vertexColors: Boolean(opts.vertexColors),
    polygonOffset: Boolean(opts.polygonOffset),
    polygonOffsetFactor: opts.polygonOffsetFactor ?? 0,
    polygonOffsetUnits: opts.polygonOffsetUnits ?? 0,
  });

  const rimStrength = opts.rimStrength ?? 0.1;
  if (rimStrength > 0 && !mat.transparent) {
    attachPalworldRimShader(mat, { strength: rimStrength, power: 2.9 });
  }

  _pbrStats.texturedMaterials++;
  return mat;
}

// ----------------------------------------------------------------------------
// 4. Modul 4.1 — Heidelberg Neckar Sandstone Coursed Ashlar Bastion (`512 × 512`)
// ----------------------------------------------------------------------------

let _sandstoneBastionCache = null;

function getSandstoneBastionBaseMaps() {
  if (_sandstoneBastionCache) return _sandstoneBastionCache;

  const size = 512;
  const albedoC = makeCanvas(size, size);
  const bumpC = makeCanvas(size, size);
  const roughC = makeCanvas(size, size);
  const aCtx = albedoC.getContext('2d');
  const bCtx = bumpC.getContext('2d');
  const rCtx = roughC.getContext('2d');

  const aImg = aCtx.createImageData(size, size);
  const bImg = bCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const aData = aImg.data;
  const bData = bImg.data;
  const rData = rImg.data;

  // Authentic Heidelberg Neckar Buntsandstein palette (#b97a5b, #c68868, #a86c4f, #cfa181)
  const BLOCK_PALETTE = [
    parseHexSrgb('#b97a5b'),
    parseHexSrgb('#c68868'),
    parseHexSrgb('#a86c4f'),
    parseHexSrgb('#cfa181'),
  ];
  const MORTAR_DEEP = parseHexSrgb('#7f6352');
  const MORTAR_SAND = parseHexSrgb('#a58974');

  // 8 varied historic ashlar courses summing strictly to 512 px; running-bond widths sum to 512 px
  // with alternating half-block offsets so zero vertical joints align (even across 0 <-> 512 wrap!)
  const COURSES = [
    { h: 68, offset: 4, widths: [134, 120, 132, 126] },
    { h: 60, offset: 72, widths: [126, 132, 124, 130] },
    { h: 66, offset: 14, widths: [124, 134, 122, 132] },
    { h: 58, offset: 78, widths: [130, 122, 134, 126] },
    { h: 70, offset: 8, widths: [138, 118, 130, 126] },
    { h: 60, offset: 70, widths: [128, 130, 122, 132] },
    { h: 66, offset: 18, widths: [122, 132, 128, 130] },
    { h: 64, offset: 74, widths: [124, 134, 126, 128] },
  ];

  // Precompute course lookup for every y in [0, 512)
  const courseAtY = new Int32Array(size);
  const localYAtY = new Int32Array(size);
  let yCursor = 0;
  for (let c = 0; c < COURSES.length; c++) {
    const ch = COURSES[c].h;
    for (let k = 0; k < ch && yCursor < size; k++, yCursor++) {
      courseAtY[yCursor] = c;
      localYAtY[yCursor] = k;
    }
  }

  for (let py = 0; py < size; py++) {
    const v = py / size;
    const cIdx = courseAtY[py];
    const course = COURSES[cIdx];
    const localY = localYAtY[py];
    const courseH = course.h;

    for (let px = 0; px < size; px++) {
      const u = px / size;

      // Locate block index and localX inside toroidally shifted running-bond course
      const shiftedX = (px - course.offset + size) & (size - 1);
      let bIdx = 0;
      let accW = 0;
      for (let i = 0; i < course.widths.length; i++) {
        const w = course.widths[i];
        if (shiftedX < accW + w) {
          bIdx = i;
          break;
        }
        accW += w;
      }
      const blockW = course.widths[bIdx];
      const localX = shiftedX - accW;

      const blockHash = hashLattice2D(bIdx + cIdx * 7, cIdx * 13 + 3, 4507);
      // Cycle palette so horizontally adjacent ashlar stones always contrast naturally
      const palIdx = (bIdx + cIdx * 3 + ((blockHash >>> 4) & 1)) % BLOCK_PALETTE.length;
      const baseStone = BLOCK_PALETTE[palIdx];
      const toneShift = (((blockHash & 255) / 255) - 0.5) * 12;

      // Multi-scale stone weathering, sedimentary strata & fine mineral noise
      const nMacro = periodicFbm2D(u, v, 6, 6, 2, 0.55, 4603);
      const nGrain = periodicFbm2D(u, v, 28, 28, 2, 0.58, 4721);
      const nSpeck = periodicGradNoise2D(u, v, 112, 112, 4831);

      // Hand-hewn mortar edge wobble
      const wobble = nGrain * 0.95 + nMacro * 0.55;
      const dL = localX + wobble;
      const dR = blockW - localX - wobble;
      const dT = localY + wobble;
      const dB = courseH - localY - wobble;
      const dEdge = Math.min(dL, dR, dT, dB);

      const halfMortar = 2.6;
      const bevelSpan = 6.2;

      let r, g, b, bump, rough;

      if (dEdge < halfMortar) {
        // Recessed sandy-lime mortar joint
        const mortarT = clamp01(0.45 + 0.35 * nGrain + 0.25 * nSpeck);
        const depthFade = 0.88 + 0.12 * clamp01(dEdge / halfMortar);
        r = (MORTAR_DEEP.r + (MORTAR_SAND.r - MORTAR_DEEP.r) * mortarT) * depthFade;
        g = (MORTAR_DEEP.g + (MORTAR_SAND.g - MORTAR_DEEP.g) * mortarT) * depthFade;
        b = (MORTAR_DEEP.b + (MORTAR_SAND.b - MORTAR_DEEP.b) * mortarT) * depthFade;
        bump = 32 + clamp01(dEdge / halfMortar) * 24 + nSpeck * 6;
        rough = 246;
      } else {
        // Sedimentary quarry bedding whisper + weathered diagonal mason's chisel grain (Scharrierung)
        const strataPhase = ((blockHash >>> 8) & 63) * 0.1;
        const strata = Math.sin(localY * 0.23 + strataPhase + nMacro * 2.1) * 4.2;

        const chiselAngle = ((blockHash >>> 14) & 1) === 0 ? 1 : -1;
        const chiselCoord = localX * 0.82 + localY * 0.56 * chiselAngle;
        const chiselMask = (0.38 + 0.62 * (0.5 + 0.5 * nMacro)) * smoothstep01(halfMortar + 3.5, halfMortar + 9.0, dEdge);
        const chiselWave = Math.sin(chiselCoord * 1.48 + strataPhase) * chiselMask;

        const stoneDetail =
          toneShift + nMacro * 6.5 + nGrain * 7.0 + nSpeck * 6.5 + strata + chiselWave * 4.8;

        r = baseStone.r + stoneDetail;
        g = baseStone.g + stoneDetail * 0.82;
        b = baseStone.b + stoneDetail * 0.7;

        const blockBaseBump = 176 + (((blockHash >>> 16) & 31) - 15);
        bump = blockBaseBump + nMacro * 10 + nGrain * 15 + nSpeck * 11 + chiselWave * 12;
        rough = 218 + nGrain * 14 - chiselWave * 4;

        // Hand-dressed ashlar margin bevel (sunlit top/left arris, warm shaded bottom/right undercut)
        if (dEdge < halfMortar + bevelSpan) {
          const bt = smoothstep01(halfMortar, halfMortar + bevelSpan, dEdge);
          const bevelAmt = 1 - bt;
          const sunWeight =
            (dT < halfMortar + bevelSpan ? 1 - smoothstep01(halfMortar, halfMortar + bevelSpan, dT) : 0) +
            (dL < halfMortar + bevelSpan ? 0.75 * (1 - smoothstep01(halfMortar, halfMortar + bevelSpan, dL)) : 0);
          const shadeWeight =
            (dB < halfMortar + bevelSpan ? 1 - smoothstep01(halfMortar, halfMortar + bevelSpan, dB) : 0) +
            (dR < halfMortar + bevelSpan ? 0.75 * (1 - smoothstep01(halfMortar, halfMortar + bevelSpan, dR)) : 0);
          const lightBias = (sunWeight - shadeWeight) * 20;

          r += lightBias;
          g += lightBias * 0.82;
          b += lightBias * 0.7;
          bump = 68 + bt * (bump - 68);
          rough = rough + bevelAmt * 12;
        }
      }

      const idx = (py * size + px) * 4;
      aData[idx] = clampByte(r);
      aData[idx + 1] = clampByte(g);
      aData[idx + 2] = clampByte(b);
      aData[idx + 3] = 255;

      const bByte = clampByte(bump);
      bData[idx] = bByte;
      bData[idx + 1] = bByte;
      bData[idx + 2] = bByte;
      bData[idx + 3] = 255;

      const rByte = clampByte(rough);
      rData[idx] = rByte;
      rData[idx + 1] = rByte;
      rData[idx + 2] = rByte;
      rData[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const makeTex = (canvas, isColor) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 8;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  const map = makeTex(albedoC, true);
  const bumpMap = makeTex(bumpC, false);
  const roughnessMap = makeTex(roughC, false);
  map.userData = { bumpMap, roughnessMap, bumpScale: 0.035 };

  _sandstoneBastionCache = { map, bumpMap, roughnessMap, bumpScale: 0.035 };
  return _sandstoneBastionCache;
}

/**
 * Generates a 512x512 seamless coursed ashlar red/warm Neckar sandstone masonry CanvasTexture
 * (`#b97a5b`, `#c68868`, `#a86c4f`, `#cfa181`) with mortar joints and weathered chisel grain.
 */
export function createSandstoneBastionTexture(options = {}) {
  const base = getSandstoneBastionBaseMaps();
  const repeatX = options.repeatX ?? 1;
  const repeatY = options.repeatY ?? 1;
  if (repeatX === 1 && repeatY === 1) return base.map;
  const tex = cloneTextureWithRepeat(base.map, repeatX, repeatY);
  tex.userData = {
    bumpMap: cloneTextureWithRepeat(base.bumpMap, repeatX, repeatY),
    roughnessMap: cloneTextureWithRepeat(base.roughnessMap, repeatX, repeatY),
    bumpScale: base.bumpScale,
  };
  return tex;
}

/**
 * Creates the Heidelberg `3D-Naturstein-Stützmauer / Burg-Bastion` MeshStandardMaterial
 * (`roughness: 0.86`, `bumpScale: 0.035`) with coursed ashlar Neckar sandstone map + bumpMap + roughnessMap.
 */
export function createSandstoneBastionMaterial(options = {}) {
  const base = getSandstoneBastionBaseMaps();
  const repeatX = options.repeatX ?? 1;
  const repeatY = options.repeatY ?? 1;

  const mat = new THREE.MeshStandardMaterial({
    map: cloneTextureWithRepeat(base.map, repeatX, repeatY),
    bumpMap: cloneTextureWithRepeat(base.bumpMap, repeatX, repeatY),
    bumpScale: options.bumpScale ?? base.bumpScale,
    roughnessMap: cloneTextureWithRepeat(base.roughnessMap, repeatX, repeatY),
    roughness: options.roughness ?? 0.86,
    metalness: options.metalness ?? 0.02,
    vertexColors: Boolean(options.vertexColors),
    polygonOffset: Boolean(options.polygonOffset),
    polygonOffsetFactor: options.polygonOffsetFactor ?? 0,
    polygonOffsetUnits: options.polygonOffsetUnits ?? 0,
  });

  const rimStrength = options.rimStrength ?? 0.12;
  if (rimStrength > 0 && !mat.transparent) {
    attachPalworldRimShader(mat, { strength: rimStrength, power: 2.9 });
  }

  _pbrStats.texturedMaterials++;
  return mat;
}
