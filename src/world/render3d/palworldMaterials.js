// Project Love Fighter v3.7.0 — Unified Palworld Stylized-PBR Materials, Fresnel Rim, Surface Maps & Multi-Scale Ground
// Harmonizes all Blender 4.0 GLB assets (special buildings, landmarks, houses, Pokémon, vehicles, nature)
// into a warm, sunlit, cohesive Palworld aesthetic with matte plaster/foliage, procedural architectural PBR maps
// (map, bumpMap, roughnessMap), auto-generated world-scale architectural UVs, rounded-rect AO pads,
// subtle sky/sun Fresnel rim lighting, and crisp multi-scale close-up ground detail (zero harsh wireframes!).

import * as THREE from 'three';

const RIM_COLOR_DEFAULT = new THREE.Color('#fff2cf');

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

function makeCanvas(size = 512) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return c;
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
          m.roughness = Math.min(m.roughness ?? 0.2, 0.22);
          m.metalness = Math.max(m.metalness ?? 0.1, 0.18);
          m.envMapIntensity = 1.15;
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

