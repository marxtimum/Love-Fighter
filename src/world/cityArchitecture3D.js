// Project Love Fighter v3.0 — Neo-Retro Pop-Art 3D City Architecture, Landmarks, Bridges, Trees & Beach Props
// Scale: TILE_SIZE = 10 units/tile, Human ≈ 1.75 units tall, Car ≈ 3.6 units long.
// Bold #090d16 comic ink outlines, sunlit Munich Altbau & Algarve Pop-Art palette, zero text on procedural textures.
//
// Animation contract for `createCityIconicExtras3D` & `createLandmark3D`:
//   - `spinners`: Array<THREE.Object3D> with `userData.spinAxis` ('y' | 'z'), `userData.spinSpeed` (rad/s),
//                 plus `userData.spinWheel = true` (Ferris wheel) or `userData.spinDish = true` (radar/satellite).
//   - `bobbers`:  Array<THREE.Object3D> with `userData.bobPhase`, `userData.bobBaseY`, `userData.bobAmp`, `userData.bobSpeed`.

import * as THREE from 'three';

const TILE_SIZE = 10;
const INK_HEX = 0x090d16;
const INK_CSS = '#090d16';

const ROAD_CHARS = new Set(['#', 'H', '=', 'U', 'A']);

let _facadeTextureCache = null;
let _propTextureCache = null;
const _sharedEdgesMatCache = new Map();

// ---------------------------------------------------------------------------
// Deterministic Hashing & Helpers
// ---------------------------------------------------------------------------

function hashStr(s) {
  let h = 2166136261;
  const str = String(s || '');
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function hash01(seed) {
  const h = hashStr(seed);
  return (h % 10000) / 10000;
}

function pick(arr, seed) {
  return arr[hashStr(seed) % arr.length];
}

function safeColorHex(val, fallback = 0xfbbf24) {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim().length > 0) {
    try {
      return new THREE.Color(val).getHex();
    } catch {
      return fallback;
    }
  }
  return fallback;
}

function getInkLineMat(opacity = 0.78) {
  const key = Math.round(opacity * 100);
  if (!_sharedEdgesMatCache.has(key)) {
    _sharedEdgesMatCache.set(
      key,
      new THREE.LineBasicMaterial({ color: INK_HEX, transparent: opacity < 0.99, opacity })
    );
  }
  return _sharedEdgesMatCache.get(key);
}

function addInkEdges(mesh, thresholdAngle = 30, opacity = 0.78) {
  try {
    const edges = new THREE.EdgesGeometry(mesh.geometry, thresholdAngle);
    const lines = new THREE.LineSegments(edges, getInkLineMat(opacity));
    lines.raycast = () => {};
    mesh.add(lines);
  } catch {
    // Ignore non-standard geometries
  }
  return mesh;
}

function makeToon(colorHex, gradientMap, opts = {}) {
  return new THREE.MeshToonMaterial({
    color: colorHex,
    gradientMap,
    ...opts,
  });
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function finalizeTexture(canvas, repeatX = 1, repeatY = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function createGableRoofGeometry(width, height, depth) {
  const hw = width * 0.5;
  const hd = depth * 0.5;
  // Two sloped planes + two triangular gable ends, oriented with ridge along X
  const positions = new Float32Array([
    // Front slope (+Z)
    -hw, 0, hd,   hw, 0, hd,    hw, height, 0,
    -hw, 0, hd,   hw, height, 0, -hw, height, 0,
    // Back slope (-Z)
     hw, 0, -hd, -hw, 0, -hd,  -hw, height, 0,
     hw, 0, -hd, -hw, height, 0,  hw, height, 0,
    // Right gable (+X)
     hw, 0, hd,   hw, 0, -hd,   hw, height, 0,
    // Left gable (-X)
    -hw, 0, -hd, -hw, 0, hd,   -hw, height, 0,
  ]);
  const uMax = Math.max(1, width / 3.5);
  const vMax = Math.max(1, Math.hypot(hd, height) / 2.8);
  const uvs = new Float32Array([
    0, 0,  uMax, 0,  uMax, vMax,
    0, 0,  uMax, vMax,  0, vMax,

    0, 0,  uMax, 0,  uMax, vMax,
    0, 0,  uMax, vMax,  0, vMax,

    0, 0,  1, 0,  0.5, 1,
    0, 0,  1, 0,  0.5, 1,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

function createHipRoofGeometry(width, height, depth, ridgeShrink = 0.36) {
  const hw = width * 0.5;
  const hd = depth * 0.5;
  const rx = Math.max(0.2, hw * (1 - ridgeShrink));
  const positions = new Float32Array([
    // Front slope (+Z)
    -hw, 0, hd,   hw, 0, hd,    rx, height, 0,
    -hw, 0, hd,   rx, height, 0, -rx, height, 0,
    // Back slope (-Z)
     hw, 0, -hd, -hw, 0, -hd,  -rx, height, 0,
     hw, 0, -hd, -rx, height, 0,  rx, height, 0,
    // Right hip (+X)
     hw, 0, hd,   hw, 0, -hd,   rx, height, 0,
    // Left hip (-X)
    -hw, 0, -hd, -hw, 0, hd,   -rx, height, 0,
  ]);
  const uMax = Math.max(1, width / 3.2);
  const vMax = Math.max(1, Math.hypot(hd, height) / 2.6);
  const uvs = new Float32Array([
    0, 0,  uMax, 0,  uMax * 0.82, vMax,
    0, 0,  uMax * 0.82, vMax,  uMax * 0.18, vMax,

    0, 0,  uMax, 0,  uMax * 0.82, vMax,
    0, 0,  uMax * 0.82, vMax,  uMax * 0.18, vMax,

    0, 0,  1.2, 0,  0.6, vMax,
    0, 0,  1.2, 0,  0.6, vMax,
  ]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

// ---------------------------------------------------------------------------
// 1. Procedural Pop-Art Facade & Roof Canvas2D Textures (Zero Text)
// ---------------------------------------------------------------------------

function drawFacadeTexture(spec) {
  const S = 256;
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d');

  // Base wall fill with subtle daylight vertical gradient
  const grad = ctx.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0, spec.wallTop);
  grad.addColorStop(0.75, spec.wallMid);
  grad.addColorStop(1, spec.wallBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  // Optional masonry / brick / timber horizontal lines
  if (spec.style === 'brick') {
    ctx.strokeStyle = 'rgba(9,13,22,0.22)';
    ctx.lineWidth = 1.5;
    for (let y = 8; y < S; y += 12) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(S, y);
      ctx.stroke();
      const offset = ((y / 12) % 2) * 14;
      for (let x = offset; x < S; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 12);
        ctx.stroke();
      }
    }
    // Slight varied brick tints
    for (let i = 0; i < 42; i++) {
      const bx = (hashStr(`brx_${i}`) % 9) * 28;
      const by = (hashStr(`bry_${i}`) % 20) * 12;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,200,160,0.12)' : 'rgba(60,10,10,0.16)';
      ctx.fillRect(bx, by, 26, 10);
    }
  } else if (spec.style === 'timber') {
    // Upper wood planks
    ctx.strokeStyle = 'rgba(9,13,22,0.26)';
    ctx.lineWidth = 2;
    for (let y = 0; y < 176; y += 14) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(S, y);
      ctx.stroke();
    }
    // Cream lower stucco half
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(0, 174, S, S - 174);
    // Bold dark timber framing beams
    ctx.fillStyle = '#5c3419';
    ctx.strokeStyle = INK_CSS;
    ctx.lineWidth = 3;
    const beams = [
      [0, 170, S, 10],
      [0, 96, S, 8],
      [6, 0, 10, S],
      [S - 16, 0, 10, S],
      [S * 0.5 - 5, 170, 10, 86],
    ];
    for (const [bx, by, bw, bh] of beams) {
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);
    }
  } else if (spec.style === 'glass') {
    // Sleek reflective curtain-wall gradient & bands
    const gGrad = ctx.createLinearGradient(0, 0, S, S);
    gGrad.addColorStop(0, '#0ea5e9');
    gGrad.addColorStop(0.45, '#1e3a5f');
    gGrad.addColorStop(0.65, '#38bdf8');
    gGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = gGrad;
    ctx.fillRect(0, 0, S, S);

    // Diagonal comic sky reflection ribbons
    ctx.fillStyle = 'rgba(224,242,254,0.22)';
    ctx.beginPath();
    ctx.moveTo(30, 0);
    ctx.lineTo(86, 0);
    ctx.lineTo(0, 140);
    ctx.lineTo(0, 62);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(155, 0);
    ctx.lineTo(205, 0);
    ctx.lineTo(65, S);
    ctx.lineTo(20, S);
    ctx.closePath();
    ctx.fill();

    // Mullion grid
    ctx.strokeStyle = INK_CSS;
    ctx.lineWidth = 4;
    for (let x = 0; x <= S; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, S);
      ctx.stroke();
    }
    for (let y = 0; y <= S; y += 52) {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, y - 5, S, 10);
      ctx.strokeRect(0, y - 5, S, 10);
    }
    // Warm lit interior office strips
    const litCells = [
      [1, 0], [2, 1], [0, 2], [3, 2], [1, 3], [2, 0],
    ];
    for (const [gx, gy] of litCells) {
      ctx.fillStyle = 'rgba(253,224,71,0.52)';
      ctx.fillRect(gx * 64 + 8, gy * 52 + 10, 48, 32);
    }
    // Ground floor sleek dark lobby
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 204, S, 52);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(14, 212, 92, 42);
    ctx.fillRect(150, 212, 92, 42);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(114, 214, 28, 42);
    ctx.strokeStyle = INK_CSS;
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 212, 92, 42);
    ctx.strokeRect(150, 212, 92, 42);
    ctx.strokeRect(114, 214, 28, 42);
    return finalizeTexture(c, 1, 1);
  }

  // Horizontal cornice bands / moldings
  ctx.fillStyle = spec.trimColor;
  ctx.strokeStyle = INK_CSS;
  ctx.lineWidth = 3;
  ctx.fillRect(0, 0, S, 12);
  ctx.strokeRect(-2, 0, S + 4, 12);
  for (const bandY of [66, 124, 182]) {
    ctx.fillStyle = spec.trimColor;
    ctx.fillRect(0, bandY, S, 7);
    ctx.strokeRect(-2, bandY, S + 4, 7);
  }

  // Ground-floor stone plinth band
  ctx.fillStyle = spec.plinthColor;
  ctx.fillRect(0, 240, S, 16);
  ctx.strokeRect(-2, 240, S + 4, 18);

  // Upper 3 stories of windows
  const cols = spec.cols || 4;
  const rows = [20, 79, 137];
  const colW = S / cols;
  const winW = spec.style === 'brick' ? 32 : 28;
  const winH = 36;

  for (let r = 0; r < rows.length; r++) {
    for (let i = 0; i < cols; i++) {
      const cx = (i + 0.5) * colW;
      const wx = cx - winW * 0.5;
      const wy = rows[r];
      const seed = `${spec.key}_${r}_${i}`;
      const isLit = hash01(seed) < (spec.litChance ?? 0.36);

      // Shutters on sides
      if (spec.shutterColor) {
        const shW = 9;
        ctx.fillStyle = spec.shutterColor;
        ctx.strokeStyle = INK_CSS;
        ctx.lineWidth = 2.4;
        ctx.fillRect(wx - shW - 1, wy, shW, winH);
        ctx.strokeRect(wx - shW - 1, wy, shW, winH);
        ctx.fillRect(wx + winW + 1, wy, shW, winH);
        ctx.strokeRect(wx + winW + 1, wy, shW, winH);
        // tiny louver lines
        ctx.beginPath();
        for (let ly = wy + 6; ly < wy + winH - 2; ly += 6) {
          ctx.moveTo(wx - shW, ly);
          ctx.lineTo(wx - 2, ly);
          ctx.moveTo(wx + winW + 2, ly);
          ctx.lineTo(wx + winW + shW, ly);
        }
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Window frame & arch for Altbau/Algarve/brick
      ctx.fillStyle = spec.frameColor || '#f8fafc';
      ctx.strokeStyle = INK_CSS;
      ctx.lineWidth = 3;
      if (spec.arched && r === 0) {
        ctx.beginPath();
        ctx.arc(cx, wy + winW * 0.5, winW * 0.52 + 2, Math.PI, 0);
        ctx.lineTo(wx + winW + 2, wy + winH);
        ctx.lineTo(wx - 2, wy + winH);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        roundRectPath(ctx, wx - 2, wy - 2, winW + 4, winH + 4, 2);
        ctx.fill();
        ctx.stroke();
      }

      // Glass pane fill
      if (isLit) {
        const wg = ctx.createLinearGradient(wx, wy, wx, wy + winH);
        wg.addColorStop(0, '#fef08a');
        wg.addColorStop(1, '#f59e0b');
        ctx.fillStyle = wg;
      } else {
        const wg = ctx.createLinearGradient(wx, wy, wx + winW, wy + winH);
        wg.addColorStop(0, '#38bdf8');
        wg.addColorStop(0.55, '#1e3a5f');
        wg.addColorStop(1, '#0f172a');
        ctx.fillStyle = wg;
      }
      ctx.fillRect(wx, wy + (spec.arched && r === 0 ? 4 : 0), winW, winH - (spec.arched && r === 0 ? 4 : 0));

      // Diagonal glass shine
      if (!isLit) {
        ctx.fillStyle = 'rgba(224,242,254,0.45)';
        ctx.beginPath();
        ctx.moveTo(wx + 3, wy + 5);
        ctx.lineTo(wx + 12, wy + 5);
        ctx.lineTo(wx + 3, wy + 21);
        ctx.closePath();
        ctx.fill();
      }

      // Window mullions & dark ink border
      ctx.strokeStyle = INK_CSS;
      ctx.lineWidth = 2.4;
      ctx.strokeRect(wx, wy + (spec.arched && r === 0 ? 4 : 0), winW, winH - (spec.arched && r === 0 ? 4 : 0));
      ctx.beginPath();
      ctx.moveTo(cx, wy + (spec.arched && r === 0 ? 4 : 0));
      ctx.lineTo(cx, wy + winH);
      ctx.moveTo(wx, wy + winH * 0.48);
      ctx.lineTo(wx + winW, wy + winH * 0.48);
      ctx.stroke();

      // Window sill
      ctx.fillStyle = spec.trimColor;
      ctx.fillRect(wx - 4, wy + winH, winW + 8, 6);
      ctx.strokeRect(wx - 4, wy + winH, winW + 8, 6);

      // Flower box with tiny lush blossoms
      if (spec.flowerBoxes && hash01(`fl_${seed}`) < 0.72) {
        ctx.fillStyle = '#78350f';
        ctx.fillRect(wx - 1, wy + winH - 3, winW + 2, 7);
        ctx.strokeRect(wx - 1, wy + winH - 3, winW + 2, 7);
        ctx.fillStyle = '#16a34a';
        for (let fx = wx + 2; fx < wx + winW - 2; fx += 6) {
          ctx.beginPath();
          ctx.arc(fx + 2, wy + winH - 4, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        const fCols = ['#ef4444', '#ec4899', '#fbbf24'];
        for (let fx = wx + 4; fx < wx + winW - 2; fx += 7) {
          ctx.fillStyle = pick(fCols, `${seed}_${fx}`);
          ctx.beginPath();
          ctx.arc(fx, wy + winH - 6, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // Ground-floor shopfront windows, central arched door & striped awning
  const awY = 189;
  const awH = 16;
  // Shopfront window left & right
  for (const sx of [20, 160]) {
    ctx.fillStyle = spec.shopLit ? '#fde68a' : '#1e3a5f';
    ctx.fillRect(sx, 203, 76, 36);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.moveTo(sx + 6, 205);
    ctx.lineTo(sx + 24, 205);
    ctx.lineTo(sx + 6, 236);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = INK_CSS;
    ctx.lineWidth = 3.2;
    ctx.strokeRect(sx, 203, 76, 36);
    ctx.beginPath();
    ctx.moveTo(sx + 38, 203);
    ctx.lineTo(sx + 38, 239);
    ctx.stroke();
  }

  // Central wooden arched entrance door
  ctx.fillStyle = spec.doorColor || '#78350f';
  ctx.beginPath();
  ctx.arc(S * 0.5, 214, 18, Math.PI, 0);
  ctx.lineTo(S * 0.5 + 18, 250);
  ctx.lineTo(S * 0.5 - 18, 250);
  ctx.closePath();
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = INK_CSS;
  ctx.stroke();
  // Door fanlight & knob
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(S * 0.5, 214, 10, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(S * 0.5 + 9, 232, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Scalloped ground-floor striped awning over left & right shopfronts
  if (spec.awningColorA && spec.awningColorB) {
    for (const ax of [16, 156]) {
      const awW = 84;
      const stripes = 6;
      const sw = awW / stripes;
      for (let s = 0; s < stripes; s++) {
        ctx.fillStyle = s % 2 === 0 ? spec.awningColorA : spec.awningColorB;
        ctx.fillRect(ax + s * sw, awY, sw, awH);
        ctx.beginPath();
        ctx.arc(ax + s * sw + sw * 0.5, awY + awH, sw * 0.5, 0, Math.PI);
        ctx.fill();
        ctx.strokeStyle = INK_CSS;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.strokeStyle = INK_CSS;
      ctx.lineWidth = 3;
      ctx.strokeRect(ax, awY, awW, awH);
    }
  }

  return finalizeTexture(c, 1, 1);
}

function drawRoofTexture(kind) {
  const S = 256;
  const c = makeCanvas(S, S);
  const ctx = c.getContext('2d');

  if (kind === 'roof_terracotta') {
    ctx.fillStyle = '#c2410c';
    ctx.fillRect(0, 0, S, S);
    const tileW = 24;
    const rowH = 20;
    for (let row = 0; row <= S / rowH + 1; row++) {
      const y = row * rowH;
      const off = (row % 2) * (tileW * 0.5);
      for (let x = -tileW; x < S + tileW; x += tileW) {
        const shade = (hashStr(`rt_${row}_${x}`) % 3);
        ctx.fillStyle = shade === 0 ? '#ea580c' : shade === 1 ? '#f97316' : '#c2410c';
        ctx.beginPath();
        ctx.moveTo(x + off, y);
        ctx.lineTo(x + off + tileW, y);
        ctx.lineTo(x + off + tileW, y + rowH - 6);
        ctx.arc(x + off + tileW * 0.5, y + rowH - 6, tileW * 0.5, 0, Math.PI);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = INK_CSS;
        ctx.lineWidth = 2.6;
        ctx.stroke();
        // tiny top highlight rib
        ctx.strokeStyle = 'rgba(255,237,213,0.35)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x + off + 4, y + 4);
        ctx.lineTo(x + off + 4, y + rowH - 6);
        ctx.stroke();
      }
    }
  } else if (kind === 'roof_slate') {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, S, S);
    const tileW = 28;
    const rowH = 22;
    for (let row = 0; row <= S / rowH + 1; row++) {
      const y = row * rowH;
      const off = (row % 2) * (tileW * 0.5);
      for (let x = -tileW; x < S + tileW; x += tileW) {
        const shade = hashStr(`rs_${row}_${x}`) % 3;
        ctx.fillStyle = shade === 0 ? '#334155' : shade === 1 ? '#475569' : '#1e293b';
        ctx.beginPath();
        ctx.moveTo(x + off + tileW * 0.5, y);
        ctx.lineTo(x + off + tileW, y + rowH * 0.5);
        ctx.lineTo(x + off + tileW * 0.5, y + rowH + 4);
        ctx.lineTo(x + off, y + rowH * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = INK_CSS;
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(148,163,184,0.28)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x + off + 4, y + rowH * 0.5);
        ctx.lineTo(x + off + tileW * 0.5, y + 3);
        ctx.stroke();
      }
    }
  } else {
    // roof_copper_green (oxidized Munich verdigris standing-seam copper)
    const cg = ctx.createLinearGradient(0, 0, 0, S);
    cg.addColorStop(0, '#34d399');
    cg.addColorStop(0.5, '#10b981');
    cg.addColorStop(1, '#047857');
    ctx.fillStyle = cg;
    ctx.fillRect(0, 0, S, S);
    // Horizontal cross seams
    ctx.strokeStyle = INK_CSS;
    ctx.lineWidth = 2.5;
    for (let y = 32; y < S; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(S, y);
      ctx.stroke();
    }
    // Bold vertical standing seams + highlight strips
    for (let x = 0; x < S; x += 24) {
      ctx.fillStyle = 'rgba(167,243,208,0.3)';
      ctx.fillRect(x + 2, 0, 5, S);
      ctx.fillStyle = '#065f46';
      ctx.fillRect(x, 0, 4, S);
      ctx.strokeStyle = INK_CSS;
      ctx.lineWidth = 2.4;
      ctx.strokeRect(x, -2, 4, S + 4);
    }
  }

  return finalizeTexture(c, 1, 1);
}

function getPropTextures() {
  if (_propTextureCache) return _propTextureCache;

  const makeStripeTex = (colA, colB, stripes = 8, vertical = true) => {
    const S = 128;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    const step = S / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? colA : colB;
      if (vertical) ctx.fillRect(i * step, 0, step + 1, S);
      else ctx.fillRect(0, i * step, S, step + 1);
      ctx.strokeStyle = INK_CSS;
      ctx.lineWidth = 2;
      if (vertical) {
        ctx.beginPath();
        ctx.moveTo(i * step, 0);
        ctx.lineTo(i * step, S);
        ctx.stroke();
      }
    }
    return finalizeTexture(c, 1, 1);
  };

  const makeBavarianDiamondTex = () => {
    const S = 128;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = '#0284c7';
    const dw = 32;
    const dh = 22;
    for (let row = -1; row < S / dh + 2; row++) {
      for (let col = -1; col < S / dw + 2; col++) {
        if ((row + col) % 2 === 0) {
          const cx = col * dw;
          const cy = row * dh;
          ctx.beginPath();
          ctx.moveTo(cx, cy - dh);
          ctx.lineTo(cx + dw * 0.5, cy);
          ctx.lineTo(cx, cy + dh);
          ctx.lineTo(cx - dw * 0.5, cy);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
    return finalizeTexture(c, 2, 1);
  };

  const makeClockFaceTex = () => {
    const S = 128;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(64, 64, 60, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = INK_CSS;
    ctx.stroke();
    // Hour ticks (zero text!)
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.lineWidth = i % 3 === 0 ? 5 : 3;
      ctx.beginPath();
      ctx.moveTo(64 + Math.cos(a) * 42, 64 + Math.sin(a) * 42);
      ctx.lineTo(64 + Math.cos(a) * 52, 64 + Math.sin(a) * 52);
      ctx.stroke();
    }
    // Hands
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(64, 64);
    ctx.lineTo(64, 28);
    ctx.moveTo(64, 64);
    ctx.lineTo(90, 64);
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(64, 64, 6, 0, Math.PI * 2);
    ctx.fill();
    return finalizeTexture(c, 1, 1);
  };

  const makeContainerTex = (baseHex, darkHex) => {
    const S = 128;
    const c = makeCanvas(S, S);
    const ctx = c.getContext('2d');
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, S, S);
    for (let x = 0; x < S; x += 12) {
      ctx.fillStyle = darkHex;
      ctx.fillRect(x, 0, 5, S);
      ctx.strokeStyle = INK_CSS;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, S);
      ctx.stroke();
    }
    ctx.strokeStyle = INK_CSS;
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, S - 6, S - 6);
    return finalizeTexture(c, 1, 1);
  };

  _propTextureCache = {
    awningRedWhite: makeStripeTex('#ef4444', '#fffbeb', 8, true),
    awningGreenWhite: makeStripeTex('#10b981', '#fefce8', 8, true),
    awningBlueWhite: makeStripeTex('#0284c7', '#f8fafc', 8, true),
    tentBlueWhite: makeStripeTex('#0284c7', '#f8fafc', 12, true),
    tentRedWhite: makeStripeTex('#dc2626', '#fef9c3', 12, true),
    bavarianDiamond: makeBavarianDiamondTex(),
    clockFace: makeClockFaceTex(),
    containerMagenta: makeContainerTex('#ec4899', '#be185d'),
    containerCyan: makeContainerTex('#06b6d4', '#0e7490'),
    containerYellow: makeContainerTex('#facc15', '#ca8a04'),
  };
  return _propTextureCache;
}

export function createPopArtFacadeTextures() {
  if (_facadeTextureCache) return _facadeTextureCache;

  const specs = [
    {
      key: 'terracotta',
      wallTop: '#fb923c', wallMid: '#ea580c', wallBot: '#c2410c',
      trimColor: '#fef3c7', plinthColor: '#78716c', frameColor: '#fffbeb',
      shutterColor: '#166534', doorColor: '#78350f',
      awningColorA: '#f8fafc', awningColorB: '#0d9488',
      arched: true, flowerBoxes: true, shopLit: true, litChance: 0.34,
    },
    {
      key: 'munich_ochre',
      wallTop: '#fde047', wallMid: '#f59e0b', wallBot: '#d97706',
      trimColor: '#fef9c3', plinthColor: '#64748b', frameColor: '#fffbeb',
      shutterColor: '#1d4ed8', doorColor: '#5c3419',
      awningColorA: '#dc2626', awningColorB: '#fffbeb',
      arched: true, flowerBoxes: true, shopLit: true, litChance: 0.4,
    },
    {
      key: 'cream_altbau',
      wallTop: '#fefce8', wallMid: '#fef3c7', wallBot: '#e7e5e4',
      trimColor: '#d6d3d1', plinthColor: '#57534e', frameColor: '#ffffff',
      shutterColor: '#15803d', doorColor: '#713f12',
      awningColorA: '#0284c7', awningColorB: '#f8fafc',
      arched: true, flowerBoxes: true, shopLit: true, litChance: 0.36,
    },
    {
      key: 'altrosa',
      wallTop: '#fbcfe8', wallMid: '#f472b6', wallBot: '#db2777',
      trimColor: '#fff1f2', plinthColor: '#6b7280', frameColor: '#fffbeb',
      shutterColor: '#334155', doorColor: '#881337',
      awningColorA: '#fef08a', awningColorB: '#ec4899',
      arched: true, flowerBoxes: true, shopLit: true, litChance: 0.38,
    },
    {
      key: 'brick_industrial',
      style: 'brick',
      wallTop: '#b91c1c', wallMid: '#991b1b', wallBot: '#7f1d1d',
      trimColor: '#d6d3d1', plinthColor: '#44403c', frameColor: '#e7e5e4',
      shutterColor: null, doorColor: '#451a03',
      awningColorA: '#0f172a', awningColorB: '#f59e0b',
      arched: true, flowerBoxes: false, shopLit: true, litChance: 0.45,
    },
    {
      key: 'modern_glass',
      style: 'glass',
      wallTop: '#38bdf8', wallMid: '#1e3a5f', wallBot: '#0f172a',
      trimColor: '#334155', plinthColor: '#1e293b',
    },
    {
      key: 'algarve_white',
      wallTop: '#ffffff', wallMid: '#f8fafc', wallBot: '#e2e8f0',
      trimColor: '#0ea5e9', plinthColor: '#0284c7', frameColor: '#ffffff',
      shutterColor: '#0ea5e9', doorColor: '#0369a1',
      awningColorA: '#06b6d4', awningColorB: '#fef9c3',
      arched: true, flowerBoxes: true, shopLit: false, litChance: 0.25,
    },
    {
      key: 'timber_chalet',
      style: 'timber',
      wallTop: '#b45309', wallMid: '#92400e', wallBot: '#78350f',
      trimColor: '#d97706', plinthColor: '#57534e', frameColor: '#fef3c7',
      shutterColor: '#166534', doorColor: '#451a03',
      awningColorA: null, awningColorB: null,
      arched: false, flowerBoxes: true, shopLit: true, litChance: 0.48,
    },
  ];

  const out = {};
  for (const s of specs) {
    out[s.key] = drawFacadeTexture(s);
  }
  out.roof_terracotta = drawRoofTexture('roof_terracotta');
  out.roof_slate = drawRoofTexture('roof_slate');
  out.roof_copper_green = drawRoofTexture('roof_copper_green');

  _facadeTextureCache = out;
  return out;
}

// ---------------------------------------------------------------------------
// 2. Shared Architectural Sub-Builders
// ---------------------------------------------------------------------------

function addGroundPlinth(group, w, d, colorHex, gradientMap, height = 0.28) {
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(w, height, d),
    makeToon(colorHex, gradientMap)
  );
  plinth.position.y = height * 0.5;
  addInkEdges(plinth);
  group.add(plinth);
  return height;
}

function addDormer(group, x, y, z, rotY, wallMat, roofMat) {
  const dg = new THREE.Group();
  dg.position.set(x, y, z);
  dg.rotation.y = rotY;
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.95, 1.05), wallMat);
  box.position.y = 0.47;
  addInkEdges(box);
  const roof = new THREE.Mesh(createGableRoofGeometry(1.3, 0.65, 1.25), roofMat);
  roof.rotation.y = Math.PI / 2;
  roof.position.y = 0.95;
  addInkEdges(roof);
  const win = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.55, 0.1),
    new THREE.MeshBasicMaterial({ color: 0xfde047 })
  );
  win.position.set(0, 0.48, 0.53);
  dg.add(box, roof, win);
  group.add(dg);
}

function addChimney(group, x, y, z, h, gradientMap, colorHex = 0x991b1b) {
  const ch = new THREE.Mesh(new THREE.BoxGeometry(0.7, h, 0.7), makeToon(colorHex, gradientMap));
  ch.position.set(x, y + h * 0.5, z);
  addInkEdges(ch);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.2, 0.95), makeToon(0x475569, gradientMap));
  cap.position.set(x, y + h + 0.1, z);
  addInkEdges(cap);
  group.add(ch, cap);
}

function addFrontAwning(group, w, d, y, z, tex, gradientMap) {
  const awning = new THREE.Mesh(
    new THREE.BoxGeometry(w, 0.16, d),
    new THREE.MeshToonMaterial({ map: tex, gradientMap })
  );
  awning.position.set(0, y, z);
  awning.rotation.x = 0.34;
  addInkEdges(awning);
  group.add(awning);
}

function buildMiniPalm(gradientMap, scale = 1) {
  const g = new THREE.Group();
  const trunkMat = makeToon(0x92400e, gradientMap);
  const leafMat = makeToon(0x22c55e, gradientMap);
  const leafDarkMat = makeToon(0x15803d, gradientMap);
  const segs = 4;
  let px = 0;
  let py = 0;
  for (let i = 0; i < segs; i++) {
    const rBot = (0.34 - i * 0.055) * scale;
    const rTop = (0.28 - i * 0.055) * scale;
    const segH = 1.25 * scale;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, segH, 6), trunkMat);
    const lean = i * 0.12 + 0.08;
    seg.position.set(px + Math.sin(lean) * segH * 0.4, py + Math.cos(lean) * segH * 0.5, 0);
    seg.rotation.z = -lean;
    addInkEdges(seg, 45, 0.55);
    g.add(seg);
    px += Math.sin(lean) * segH * 0.85;
    py += Math.cos(lean) * segH * 0.92;
  }

  // Tiny coconuts
  const cocoMat = makeToon(0x5c3419, gradientMap);
  for (let c = 0; c < 3; c++) {
    const a = (c / 3) * Math.PI * 2;
    const coco = new THREE.Mesh(new THREE.SphereGeometry(0.18 * scale, 6, 5), cocoMat);
    coco.position.set(px + Math.cos(a) * 0.22 * scale, py - 0.18 * scale, Math.sin(a) * 0.22 * scale);
    g.add(coco);
  }

  // Arched fronds (2-segment curved blades)
  const fronds = 6;
  for (let f = 0; f < fronds; f++) {
    const ang = (f / fronds) * Math.PI * 2 + scale * 0.4;
    const fg = new THREE.Group();
    fg.position.set(px, py, 0);
    fg.rotation.y = ang;
    const mat = f % 2 === 0 ? leafMat : leafDarkMat;
    const inner = new THREE.Mesh(new THREE.BoxGeometry(1.55 * scale, 0.12 * scale, 0.62 * scale), mat);
    inner.position.set(0.75 * scale, 0.22 * scale, 0);
    inner.rotation.z = 0.28;
    addInkEdges(inner, 45, 0.5);
    const outer = new THREE.Mesh(new THREE.BoxGeometry(1.45 * scale, 0.1 * scale, 0.48 * scale), mat);
    outer.position.set(1.95 * scale, 0.12 * scale, 0);
    outer.rotation.z = -0.45;
    addInkEdges(outer, 45, 0.5);
    fg.add(inner, outer);
    g.add(fg);
  }
  return g;
}

function buildPopArtDeciduousTree(seed, gradientMap) {
  const g = new THREE.Group();
  const s = 0.85 + hash01(`ts_${seed}`) * 0.45;
  const greens = [0x15803d, 0x16a34a, 0x22c55e, 0x4ade80];
  const trunkMat = makeToon(0x78350f, gradientMap);

  // Soft ground shadow disc
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(2.1 * s, 12).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: INK_HEX, transparent: true, opacity: 0.22 })
  );
  shadow.position.y = 0.06;
  g.add(shadow);

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.26 * s, 0.42 * s, 2.1 * s, 6), trunkMat);
  trunk.position.y = 1.05 * s;
  addInkEdges(trunk, 48, 0.6);
  g.add(trunk);

  // Multi-crown rounded toon spheres
  const blobs = [
    { x: 0, y: 3.15, z: 0, r: 1.55, c: greens[(hashStr(seed) + 1) % greens.length] },
    { x: -0.95, y: 2.75, z: 0.45, r: 1.05, c: greens[hashStr(seed) % greens.length] },
    { x: 0.92, y: 2.8, z: -0.35, r: 1.12, c: greens[(hashStr(seed) + 2) % greens.length] },
    { x: 0.15, y: 3.85, z: 0.35, r: 0.98, c: greens[(hashStr(seed) + 3) % greens.length] },
  ];
  for (const b of blobs) {
    const sphere = new THREE.Mesh(
      new THREE.IcosahedronGeometry(b.r * s, 1),
      makeToon(b.c, gradientMap)
    );
    sphere.position.set(b.x * s, b.y * s, b.z * s);
    addInkEdges(sphere, 46, 0.55);
    g.add(sphere);
  }
  return g;
}

function buildPopArtConifer(seed, gradientMap) {
  const g = new THREE.Group();
  const s = 0.85 + hash01(`cs_${seed}`) * 0.5;
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.7 * s, 10).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: INK_HEX, transparent: true, opacity: 0.24 })
  );
  shadow.position.y = 0.06;
  g.add(shadow);

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * s, 0.36 * s, 1.5 * s, 6), makeToon(0x5c3419, gradientMap));
  trunk.position.y = 0.75 * s;
  g.add(trunk);

  const tiers = [
    { y: 2.35, r: 1.85, h: 2.3, c: 0x14532d },
    { y: 3.65, r: 1.45, h: 2.1, c: 0x166534 },
    { y: 4.85, r: 1.0, h: 1.9, c: 0x15803d },
  ];
  for (const t of tiers) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r * s, t.h * s, 7), makeToon(t.c, gradientMap));
    cone.position.y = t.y * s;
    addInkEdges(cone, 44, 0.65);
    g.add(cone);
  }
  return g;
}

// ---------------------------------------------------------------------------
// 3. Bespoke 3D Landmarks
// ---------------------------------------------------------------------------

export function createLandmark3D(building, textures, gradientMap) {
  const tex = textures || createPopArtFacadeTextures();
  const props = getPropTextures();
  const g = new THREE.Group();
  const id = String(building?.id || 'default');
  const region = building?.archRegion || 'munich';
  const accentHex = safeColorHex(building?.accentColor || building?.roofColor, 0xfbbf24);
  const accentMat = makeToon(accentHex, gradientMap);
  const creamMat = makeToon(0xfef3c7, gradientMap);
  const slateMat = makeToon(0x334155, gradientMap);
  const whiteMat = makeToon(0xf8fafc, gradientMap);
  const darkInkMat = makeToon(0x1e293b, gradientMap);

  let labelHeight = 11.5;

  if (id === 'oktoberfest') {
    // Ground plaza
    addGroundPlinth(g, 8.8, 8.4, 0xd6d3d1, gradientMap, 0.25);

    // Blue/white Bavarian main festival tent (left-back)
    const tentA = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 2.5, 3.8),
      new THREE.MeshToonMaterial({ map: props.bavarianDiamond, gradientMap })
    );
    tentA.position.set(-1.9, 1.5, 1.2);
    addInkEdges(tentA);
    const roofA = new THREE.Mesh(
      createGableRoofGeometry(4.9, 2.2, 4.3),
      new THREE.MeshToonMaterial({ map: props.tentBlueWhite, gradientMap })
    );
    roofA.position.set(-1.9, 2.75, 1.2);
    addInkEdges(roofA);
    g.add(tentA, roofA);

    // Red/white striped tent (front-right)
    const tentB = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 2.1, 2.8),
      creamMat
    );
    tentB.position.set(2.3, 1.3, 2.2);
    addInkEdges(tentB);
    const roofB = new THREE.Mesh(
      new THREE.ConeGeometry(2.65, 2.1, 8),
      new THREE.MeshToonMaterial({ map: props.tentRedWhite, gradientMap })
    );
    roofB.position.set(2.3, 3.4, 2.2);
    addInkEdges(roofB);
    g.add(tentB, roofB);

    // Bunting string with colorful pennant flags
    const flagColors = [0x0284c7, 0xf8fafc, 0xef4444, 0xfacc15];
    for (let i = 0; i < 6; i++) {
      const fx = -1.8 + i * 0.82;
      const fy = 4.65 - Math.abs(i - 2.5) * 0.16;
      const flag = new THREE.Mesh(
        new THREE.ConeGeometry(0.28, 0.55, 3),
        makeToon(flagColors[i % flagColors.length], gradientMap)
      );
      flag.rotation.z = Math.PI;
      flag.position.set(fx, fy, 2.35);
      g.add(flag);
    }

    // Iconic 3D Rotating Ferris Wheel
    const wheelBase = new THREE.Group();
    wheelBase.position.set(1.5, 0.25, -1.9);
    for (const side of [-0.65, 0.65]) {
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 6.2, 0.32), whiteMat);
      legL.position.set(-1.35, 2.9, side);
      legL.rotation.z = -0.22;
      addInkEdges(legL);
      const legR = new THREE.Mesh(new THREE.BoxGeometry(0.32, 6.2, 0.32), whiteMat);
      legR.position.set(1.35, 2.9, side);
      legR.rotation.z = 0.22;
      addInkEdges(legR);
      wheelBase.add(legL, legR);
    }

    const wheelHub = new THREE.Group();
    wheelHub.position.set(0, 5.7, 0);
    wheelHub.userData.spinWheel = true;
    wheelHub.userData.spinAxis = 'z';
    wheelHub.userData.spinSpeed = 0.55;

    const rimMat = makeToon(0xfacc15, gradientMap);
    for (const rz of [-0.45, 0.45]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(4.0, 0.16, 8, 24), rimMat);
      rim.position.z = rz;
      addInkEdges(rim, 40, 0.5);
      wheelHub.add(rim);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.3, 12).rotateX(Math.PI / 2), makeToon(0xef4444, gradientMap));
    wheelHub.add(hub);

    const gondolaCols = [0xef4444, 0x3b82f6, 0xfacc15, 0xec4899, 0x10b981, 0xf97316];
    const spokeCount = 12;
    for (let i = 0; i < spokeCount; i++) {
      const ang = (i / spokeCount) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.12, 8.0, 0.12), whiteMat);
      spoke.rotation.z = ang;
      wheelHub.add(spoke);

      const gx = Math.cos(ang) * 4.0;
      const gy = Math.sin(ang) * 4.0;
      const gondola = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.68, 0.92),
        makeToon(gondolaCols[i % gondolaCols.length], gradientMap)
      );
      gondola.position.set(gx, gy, 0);
      addInkEdges(gondola, 36, 0.7);
      wheelHub.add(gondola);
    }
    wheelBase.add(wheelHub);
    g.add(wheelBase);
    labelHeight = 12.6;
  } else if (id === 'braukueche') {
    addGroundPlinth(g, 8.6, 7.6, 0x78716c, gradientMap, 0.3);
    const brickMat = new THREE.MeshToonMaterial({ map: tex.brick_industrial, gradientMap });
    const copperMat = makeToon(0xd97706, gradientMap);
    const roofMat = new THREE.MeshToonMaterial({ map: tex.roof_slate, gradientMap });

    // Brewery hall
    const hall = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.8, 5.4), brickMat);
    hall.position.set(-0.3, 2.7, -0.3);
    addInkEdges(hall);
    const roof = new THREE.Mesh(createGableRoofGeometry(7.8, 2.2, 6.0), roofMat);
    roof.position.set(-0.3, 5.1, -0.3);
    addInkEdges(roof);
    g.add(hall, roof);

    // Glowing copper brew-kettle bay window
    const bay = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.4, 1.2), darkInkMat);
    bay.position.set(-1.3, 1.6, 2.5);
    addInkEdges(bay);
    const kettle = new THREE.Mesh(new THREE.SphereGeometry(0.95, 14, 10), copperMat);
    kettle.position.set(-1.3, 1.5, 2.75);
    g.add(bay, kettle);
    addFrontAwning(g, 3.0, 1.15, 3.0, 2.95, props.awningGreenWhite, gradientMap);

    // Wooden barrels beside entrance
    const barrelMat = makeToon(0x92400e, gradientMap);
    for (const bx of [1.8, 2.6]) {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.34, 0.85, 8), barrelMat);
      barrel.position.set(bx, 0.72, 2.75);
      addInkEdges(barrel);
      g.add(barrel);
    }

    // Tall brick smokestack chimney with rising subtle puff discs
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.85, 10.6, 10), brickMat);
    stack.position.set(2.9, 5.6, -1.8);
    addInkEdges(stack);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.62, 0.4, 10), slateMat);
    rim.position.set(2.9, 10.9, -1.8);
    addInkEdges(rim);
    g.add(stack, rim);

    const puffMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.68 });
    for (let i = 0; i < 4; i++) {
      const puff = new THREE.Mesh(new THREE.CylinderGeometry(0.55 + i * 0.25, 0.45 + i * 0.2, 0.24, 10), puffMat);
      puff.position.set(2.9 + i * 0.35, 11.7 + i * 0.82, -1.8 - i * 0.2);
      puff.userData.bobPhase = i * 1.1;
      puff.userData.bobBaseY = puff.position.y;
      puff.userData.bobAmp = 0.22;
      puff.userData.bobSpeed = 1.6;
      g.add(puff);
    }
    labelHeight = 15.6;
  } else if (id === 'bank') {
    // Stepped classical stone plinth
    addGroundPlinth(g, 8.6, 7.6, 0xd6d3d1, gradientMap, 0.45);
    const step2 = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.35, 6.8), makeToon(0xe7e5e4, gradientMap));
    step2.position.y = 0.62;
    addInkEdges(step2);
    g.add(step2);

    const stoneMat = new THREE.MeshToonMaterial({ map: tex.cream_altbau, gradientMap });
    const body = new THREE.Mesh(new THREE.BoxGeometry(7.0, 5.2, 4.9), stoneMat);
    body.position.set(0, 3.4, -0.5);
    addInkEdges(body);
    g.add(body);

    // 4 front fluted classical columns
    const colGeo = new THREE.CylinderGeometry(0.36, 0.42, 4.8, 12);
    const capGeo = new THREE.BoxGeometry(0.95, 0.35, 0.95);
    for (const cx of [-2.45, -0.82, 0.82, 2.45]) {
      const col = new THREE.Mesh(colGeo, whiteMat);
      col.position.set(cx, 3.15, 2.35);
      addInkEdges(col, 42, 0.55);
      const cap = new THREE.Mesh(capGeo, creamMat);
      cap.position.set(cx, 5.65, 2.35);
      addInkEdges(cap);
      g.add(col, cap);
    }

    // Architrave + triangular classical pediment
    const entablature = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.72, 6.4), whiteMat);
    entablature.position.set(0, 6.18, 0.15);
    addInkEdges(entablature);
    const pediment = new THREE.Mesh(createGableRoofGeometry(6.6, 1.9, 7.6), makeToon(0xe2e8f0, gradientMap));
    pediment.rotation.y = Math.PI / 2;
    pediment.position.set(0, 6.54, 0.15);
    addInkEdges(pediment);
    // Gold medallion crest inside front pediment
    const crest = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.2, 12).rotateX(Math.PI / 2), makeToon(0xfacc15, gradientMap));
    crest.position.set(0, 7.25, 3.5);
    g.add(entablature, pediment, crest);

    // Arched brass entrance doorway
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.45, 0.25), darkInkMat);
    door.position.set(0, 2.0, 1.98);
    addInkEdges(door);
    const arch = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.26, 12).rotateX(Math.PI / 2), makeToon(0xf59e0b, gradientMap));
    arch.position.set(0, 3.22, 1.98);
    g.add(door, arch);

    // Copper domed skylight cuppola
    const cupola = new THREE.Mesh(
      new THREE.SphereGeometry(1.6, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
      new THREE.MeshToonMaterial({ map: tex.roof_copper_green, gradientMap })
    );
    cupola.position.set(0, 7.9, -0.6);
    g.add(cupola);
    labelHeight = 11.8;
  } else if (id === 'careteria') {
    addGroundPlinth(g, 8.6, 8.2, 0xe7e5e4, gradientMap, 0.24);
    const ochreMat = new THREE.MeshToonMaterial({ map: tex.munich_ochre, gradientMap });
    const roofMat = new THREE.MeshToonMaterial({ map: tex.roof_terracotta, gradientMap });

    const body = new THREE.Mesh(new THREE.BoxGeometry(6.4, 5.2, 4.8), ochreMat);
    body.position.set(0, 2.84, -1.0);
    addInkEdges(body);
    const roof = new THREE.Mesh(createHipRoofGeometry(7.0, 2.1, 5.4, 0.35), roofMat);
    roof.position.set(0, 5.44, -1.0);
    addInkEdges(roof);
    g.add(body, roof);
    addDormer(g, 0, 5.55, 0.65, 0, ochreMat, roofMat);
    addChimney(g, -2.0, 5.6, -1.6, 2.0, gradientMap);

    // Wide red-and-white striped café awning
    addFrontAwning(g, 6.2, 1.65, 2.55, 1.95, props.awningRedWhite, gradientMap);

    // Outdoor café tables & cream umbrellas
    for (const tx of [-2.0, 0, 2.0]) {
      const table = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.1, 10), whiteMat);
      table.position.set(tx, 0.86, 2.85);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.64, 6), slateMat);
      leg.position.set(tx, 0.56, 2.85);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 6), slateMat);
      pole.position.set(tx, 1.62, 2.85);
      const umbrella = new THREE.Mesh(
        new THREE.ConeGeometry(1.15, 0.52, 8),
        creamMat
      );
      umbrella.position.set(tx, 2.48, 2.85);
      addInkEdges(umbrella, 42, 0.6);
      g.add(table, leg, pole, umbrella);
    }
    labelHeight = 10.6;
  } else if (id === 'therme_erding') {
    addGroundPlinth(g, 8.8, 8.4, 0xfef3c7, gradientMap, 0.3);
    // Turquoise splash pool ring
    const pool = new THREE.Mesh(
      new THREE.CylinderGeometry(4.3, 4.3, 0.35, 24),
      new THREE.MeshBasicMaterial({ color: 0x06b6d4 })
    );
    pool.position.y = 0.25;
    g.add(pool);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.0, 2.5, 20), creamMat);
    base.position.y = 1.6;
    addInkEdges(base);
    // Shimmering turquoise-cyan glass dome
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(3.75, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      new THREE.MeshToonMaterial({ color: 0x22d3ee, gradientMap, transparent: true, opacity: 0.86 })
    );
    dome.position.y = 2.85;
    addInkEdges(dome, 34, 0.45);
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.9, 0.9, 10), whiteMat);
    lantern.position.y = 6.7;
    addInkEdges(lantern);
    g.add(base, dome, lantern);

    // Mini palm terrace
    const p1 = buildMiniPalm(gradientMap, 0.65);
    p1.position.set(-3.2, 0.3, 2.7);
    const p2 = buildMiniPalm(gradientMap, 0.58);
    p2.position.set(3.2, 0.3, 2.8);
    g.add(p1, p2);
    labelHeight = 10.2;
  } else if (id === 'tum' || id === 'rathaus') {
    addGroundPlinth(g, 8.6, 7.6, 0xd6d3d1, gradientMap, 0.35);
    const hallMat = new THREE.MeshToonMaterial({ map: tex.cream_altbau, gradientMap });
    const copperMat = new THREE.MeshToonMaterial({ map: tex.roof_copper_green, gradientMap });
    const roofMat = new THREE.MeshToonMaterial({ map: id === 'rathaus' ? tex.roof_slate : tex.roof_terracotta, gradientMap });

    const hall = new THREE.Mesh(new THREE.BoxGeometry(7.8, 5.0, 5.8), hallMat);
    hall.position.set(0, 2.85, -0.3);
    addInkEdges(hall);
    const roof = new THREE.Mesh(createHipRoofGeometry(8.2, 2.1, 6.2, 0.32), roofMat);
    roof.position.set(0, 5.35, -0.3);
    addInkEdges(roof);
    g.add(hall, roof);

    // Grand civic clock / watch tower
    const tower = new THREE.Mesh(new THREE.BoxGeometry(2.7, 10.8, 2.7), hallMat);
    tower.position.set(0, 5.75, 0.25);
    addInkEdges(tower);
    const belfry = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.7, 2.35), makeToon(0xfde68a, gradientMap));
    belfry.position.set(0, 11.95, 0.25);
    addInkEdges(belfry);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.75, 3.8, 4), copperMat);
    spire.rotation.y = Math.PI / 4;
    spire.position.set(0, 14.65, 0.25);
    addInkEdges(spire);
    g.add(tower, belfry, spire);

    // Analog clock faces (front & back, zero text!)
    const clockMat = new THREE.MeshBasicMaterial({ map: props.clockFace });
    for (const cz of [1.62, -1.12]) {
      const clock = new THREE.Mesh(new THREE.CircleGeometry(0.85, 16), clockMat);
      clock.position.set(0, 9.6, cz);
      if (cz < 0) clock.rotation.y = Math.PI;
      g.add(clock);
    }
    labelHeight = 18.2;
  } else if (id === 'bahnwaerter_thiel') {
    addGroundPlinth(g, 8.6, 7.6, 0x44403c, gradientMap, 0.22);
    // Stacked shipping containers (magenta, cyan, yellow)
    const c1 = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 2.4, 2.8),
      new THREE.MeshToonMaterial({ map: props.containerMagenta, gradientMap })
    );
    c1.position.set(-0.3, 1.42, 1.2);
    addInkEdges(c1);
    const c2 = new THREE.Mesh(
      new THREE.BoxGeometry(6.2, 2.4, 2.6),
      new THREE.MeshToonMaterial({ map: props.containerCyan, gradientMap })
    );
    c2.position.set(0.3, 3.82, -0.7);
    c2.rotation.y = 0.2;
    addInkEdges(c2);
    const c3 = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 2.2, 2.4),
      new THREE.MeshToonMaterial({ map: props.containerYellow, gradientMap })
    );
    c3.position.set(1.0, 6.1, 0.25);
    c3.rotation.y = -0.14;
    addInkEdges(c3);
    // Mini railcar roof cabin
    const railcar = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 3.8, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), whiteMat);
    railcar.position.set(-0.8, 6.9, -0.6);
    addInkEdges(railcar);
    g.add(c1, c2, c3, railcar);

    // Warm festoon light bulbs
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    for (let i = 0; i < 6; i++) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 5), bulbMat);
      bulb.position.set(-2.5 + i * 1.0, 2.95, 2.75);
      g.add(bulb);
    }
    labelHeight = 10.8;
  } else if (id === 'werners_hof' || id === 'werner_hof') {
    addGroundPlinth(g, 8.4, 7.6, 0xa8a29e, gradientMap, 0.26);
    const timberMat = new THREE.MeshToonMaterial({ map: tex.timber_chalet, gradientMap });
    const barn = new THREE.Mesh(new THREE.BoxGeometry(7.0, 4.4, 5.4), timberMat);
    barn.position.set(-0.2, 2.46, 0);
    addInkEdges(barn);
    const roof = new THREE.Mesh(createGableRoofGeometry(7.7, 2.9, 6.4), new THREE.MeshToonMaterial({ map: tex.roof_terracotta, gradientMap }));
    roof.position.set(-0.2, 4.66, 0);
    addInkEdges(roof);
    g.add(barn, roof);
    addChimney(g, -2.4, 5.2, -1.2, 1.9, gradientMap);

    // Rotating white satellite dish
    const dishMast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 2.0, 6), slateMat);
    dishMast.position.set(2.4, 6.5, 0.7);
    const dishPivot = new THREE.Group();
    dishPivot.position.set(2.4, 7.55, 0.7);
    dishPivot.userData.spinDish = true;
    dishPivot.userData.spinAxis = 'y';
    dishPivot.userData.spinSpeed = 0.85;
    const dish = new THREE.Mesh(
      new THREE.SphereGeometry(1.45, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.36),
      whiteMat
    );
    dish.rotation.x = Math.PI * 0.75;
    dish.rotation.z = -0.35;
    addInkEdges(dish, 35, 0.65);
    const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 5), makeToon(0xef4444, gradientMap));
    needle.position.set(0.35, 0.55, 0.6);
    needle.rotation.x = 0.6;
    dishPivot.add(dish, needle);
    g.add(dishMast, dishPivot);
    labelHeight = 11.4;
  } else if (id === 'helmut_huette') {
    addGroundPlinth(g, 8.2, 7.6, 0x78716c, gradientMap, 0.3);
    const timberMat = new THREE.MeshToonMaterial({ map: tex.timber_chalet, gradientMap });
    const lodge = new THREE.Mesh(new THREE.BoxGeometry(6.6, 4.2, 5.2), timberMat);
    lodge.position.set(0, 2.4, 0);
    addInkEdges(lodge);
    // Warm glowing eaves light strips
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    const eaveF = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.2, 0.28), glowMat);
    eaveF.position.set(0, 4.38, 3.05);
    const eaveB = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.2, 0.28), glowMat);
    eaveB.position.set(0, 4.38, -3.05);
    const roof = new THREE.Mesh(createGableRoofGeometry(7.6, 3.0, 6.6), new THREE.MeshToonMaterial({ map: tex.roof_slate, gradientMap }));
    roof.position.set(0, 4.5, 0);
    addInkEdges(roof);
    const balcony = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.65, 0.9), makeToon(0x78350f, gradientMap));
    balcony.position.set(0, 2.95, 2.85);
    addInkEdges(balcony);
    addChimney(g, 1.9, 5.2, -1.0, 2.2, gradientMap, 0x57534e);
    g.add(lodge, eaveF, eaveB, roof, balcony);
    labelHeight = 10.6;
  } else if (id === 'mcfit') {
    addGroundPlinth(g, 8.4, 7.4, 0x1e293b, gradientMap, 0.24);
    const glassMat = new THREE.MeshToonMaterial({ map: tex.modern_glass, gradientMap });
    const box = new THREE.Mesh(new THREE.BoxGeometry(7.4, 5.4, 5.8), glassMat);
    box.position.set(0, 2.94, 0);
    addInkEdges(box);
    // Bold red accent fascia
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.72, 6.2), makeToon(0xef4444, gradientMap));
    fascia.position.set(0, 5.5, 0);
    addInkEdges(fascia);
    // Rooftop 3D dumbbell emblem
    const dbBar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 4.2, 8).rotateZ(Math.PI / 2), whiteMat);
    dbBar.position.set(0, 6.95, 0);
    const plateGeo = new THREE.CylinderGeometry(0.95, 0.95, 0.55, 10).rotateZ(Math.PI / 2);
    const pMat = makeToon(0x0f172a, gradientMap);
    for (const px of [-1.75, 1.75]) {
      const p1 = new THREE.Mesh(plateGeo, pMat);
      p1.position.set(px, 6.95, 0);
      addInkEdges(p1);
      g.add(p1);
    }
    const p2Mat = makeToon(0xef4444, gradientMap);
    for (const px of [-2.2, 2.2]) {
      const p2 = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.3, 10).rotateZ(Math.PI / 2), p2Mat);
      p2.position.set(px, 6.95, 0);
      g.add(p2);
    }
    g.add(box, fascia, dbBar);
    labelHeight = 10.6;
  } else if (id === 'strand_waffen') {
    addGroundPlinth(g, 8.2, 7.6, 0xfde68a, gradientMap, 0.2);
    const shack = new THREE.Mesh(new THREE.BoxGeometry(5.8, 3.5, 4.4), new THREE.MeshToonMaterial({ map: tex.algarve_white, gradientMap }));
    shack.position.set(-0.6, 1.95, -0.3);
    addInkEdges(shack);
    const roof = new THREE.Mesh(createGableRoofGeometry(6.5, 1.5, 5.2), new THREE.MeshToonMaterial({ color: 0xef4444, gradientMap }));
    roof.position.set(-0.6, 3.7, -0.3);
    addInkEdges(roof);
    addFrontAwning(g, 4.6, 1.4, 2.35, 2.45, props.awningRedWhite, gradientMap);

    // Colorful leaning surfboards
    const sbCols = [0x06b6d4, 0xfacc15, 0xec4899];
    for (let i = 0; i < 3; i++) {
      const sb = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 2.9, 0.14),
        makeToon(sbCols[i], gradientMap)
      );
      sb.position.set(2.85 + i * 0.45, 1.45, 0.9 - i * 0.55);
      sb.rotation.z = 0.22;
      sb.rotation.y = -0.3;
      addInkEdges(sb);
      g.add(sb);
    }
    const palm = buildMiniPalm(gradientMap, 0.72);
    palm.position.set(-3.4, 0.15, 2.4);
    g.add(shack, roof, palm);
    labelHeight = 8.8;
  } else if (id === 'airport_muc' || id === 'airport_ost' || id === 'airport_sued') {
    addGroundPlinth(g, 8.8, 8.2, 0x475569, gradientMap, 0.25);
    const glassMat = new THREE.MeshToonMaterial({ map: tex.modern_glass, gradientMap });
    const terminal = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.2, 4.4), glassMat);
    terminal.position.set(-0.5, 1.85, 0.9);
    addInkEdges(terminal);
    // Sweeping wing roof canopy
    const wing = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.45, 5.4), whiteMat);
    wing.position.set(-0.5, 3.65, 0.9);
    wing.rotation.z = -0.04;
    addInkEdges(wing);
    // Tall air-traffic control tower
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.95, 10.6, 8), whiteMat);
    shaft.position.set(2.45, 5.5, -1.7);
    addInkEdges(shaft);
    const cab = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.05, 1.85, 8), makeToon(0x0284c7, gradientMap));
    cab.position.set(2.45, 11.4, -1.7);
    addInkEdges(cab);
    const cabRoof = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.7, 0.38, 8), whiteMat);
    cabRoof.position.set(2.45, 12.5, -1.7);
    addInkEdges(cabRoof);
    // Rotating radar bar
    const radar = new THREE.Group();
    radar.position.set(2.45, 13.05, -1.7);
    radar.userData.spinDish = true;
    radar.userData.spinRadar = true;
    radar.userData.spinAxis = 'y';
    radar.userData.spinSpeed = 1.9;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.3, 0.24), makeToon(0xfacc15, gradientMap));
    addInkEdges(bar);
    radar.add(bar);
    g.add(terminal, wing, shaft, cab, cabRoof, radar);
    labelHeight = 16.0;
  } else {
    // Default landmark: Rich multi-story Munich Altbau (or Algarve/alpine variant)
    const facadeKeys =
      region === 'algarve' || region === 'tropics'
        ? ['algarve_white', 'terracotta', 'munich_ochre']
        : region === 'deggendorf_wald'
          ? ['timber_chalet', 'cream_altbau', 'terracotta']
          : ['munich_ochre', 'terracotta', 'cream_altbau', 'altrosa'];
    const roofKeys =
      region === 'algarve' || region === 'tropics'
        ? ['roof_terracotta']
        : region === 'deggendorf_wald'
          ? ['roof_slate', 'roof_terracotta']
          : ['roof_terracotta', 'roof_slate', 'roof_copper_green'];

    const wallMat = new THREE.MeshToonMaterial({ map: tex[pick(facadeKeys, id)], gradientMap });
    const roofMat = new THREE.MeshToonMaterial({ map: tex[pick(roofKeys, `${id}_r`)], gradientMap });
    const h = 4.9 + (hashStr(id) % 3) * 0.95;

    addGroundPlinth(g, 8.2, 7.2, 0xd6d3d1, gradientMap, 0.26);
    const body = new THREE.Mesh(new THREE.BoxGeometry(7.0, h, 5.6), wallMat);
    body.position.set(0, 0.26 + h * 0.5, -0.2);
    addInkEdges(body);
    const roof = new THREE.Mesh(
      hashStr(id) % 2 === 0
        ? createHipRoofGeometry(7.6, 2.35, 6.2, 0.34)
        : createGableRoofGeometry(7.6, 2.55, 6.2),
      roofMat
    );
    roof.position.set(0, 0.26 + h, -0.2);
    addInkEdges(roof);
    g.add(body, roof);

    addDormer(g, -1.65, 0.36 + h, 1.55, 0, wallMat, roofMat);
    addDormer(g, 1.65, 0.36 + h, 1.55, 0, wallMat, roofMat);
    addChimney(g, 2.2, 0.26 + h + 0.3, -1.2, 2.2, gradientMap);
    addFrontAwning(
      g,
      5.2,
      1.3,
      2.3,
      3.0,
      hashStr(id) % 3 === 0 ? props.awningRedWhite : hashStr(id) % 3 === 1 ? props.awningBlueWhite : props.awningGreenWhite,
      gradientMap
    );
    labelHeight = h + 4.4;
  }

  // Subtle ground highlight ring (matches overworld3D.js contract)
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(4.35, 4.95, 24).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: accentHex, transparent: true, opacity: 0.42 })
  );
  ring.position.y = 0.14;
  ring.userData.isRing = true;
  g.add(ring);

  g.userData.labelHeight = labelHeight;
  return g;
}

// ---------------------------------------------------------------------------
// 4. Iconic Real-3D City Extras, Bridges, Dense Block Filler, Trees & Beach
// ---------------------------------------------------------------------------

function buildFrauenkirche3D(textures, gradientMap) {
  const g = new THREE.Group();
  const brickMat = new THREE.MeshToonMaterial({ map: textures.brick_industrial, gradientMap });
  const roofMat = new THREE.MeshToonMaterial({ map: textures.roof_terracotta, gradientMap });
  const onionMat = new THREE.MeshToonMaterial({ map: textures.roof_copper_green, gradientMap });

  addGroundPlinth(g, 11.2, 7.2, 0xd6d3d1, gradientMap, 0.28);

  // Red-brick cathedral nave
  const nave = new THREE.Mesh(new THREE.BoxGeometry(8.2, 5.4, 4.4), brickMat);
  nave.position.set(1.1, 2.98, 0);
  addInkEdges(nave);
  const naveRoof = new THREE.Mesh(createGableRoofGeometry(8.6, 3.0, 4.8), roofMat);
  naveRoof.position.set(1.1, 5.68, 0);
  addInkEdges(naveRoof);
  g.add(nave, naveRoof);

  // Twin tall towers with iconic green onion domes!
  const onionPts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(1.05, 0.05),
    new THREE.Vector2(1.38, 0.72),
    new THREE.Vector2(1.22, 1.38),
    new THREE.Vector2(0.55, 1.98),
    new THREE.Vector2(0.18, 2.45),
    new THREE.Vector2(0.01, 2.75),
  ];
  const onionGeo = new THREE.LatheGeometry(onionPts, 16);

  for (const tz of [-1.75, 1.75]) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(2.35, 13.4, 2.35), brickMat);
    tower.position.set(-3.4, 6.98, tz);
    addInkEdges(tower);
    const collar = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.45, 2.65), makeToon(0xfef3c7, gradientMap));
    collar.position.set(-3.4, 13.65, tz);
    addInkEdges(collar);
    const dome = new THREE.Mesh(onionGeo, onionMat);
    dome.position.set(-3.4, 13.85, tz);
    addInkEdges(dome, 36, 0.55);
    const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.9, 6), makeToon(0xfacc15, gradientMap));
    finial.position.set(-3.4, 16.9, tz);
    g.add(tower, collar, dome, finial);
  }
  return g;
}

function buildOlympiaturm3D(gradientMap) {
  const g = new THREE.Group();
  const concreteMat = makeToon(0xf1f5f9, gradientMap);
  const cyanMat = makeToon(0x06b6d4, gradientMap);

  addGroundPlinth(g, 9.6, 8.2, 0x86efac, gradientMap, 0.16);

  // Tapered iconic Olympiaturm shaft
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 1.25, 18.0, 12), concreteMat);
  shaft.position.set(-1.5, 9.1, -0.5);
  addInkEdges(shaft, 40, 0.6);
  g.add(shaft);

  // Multi-deck saucer observation pod
  const pod1 = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 1.55, 1.15, 16), concreteMat);
  pod1.position.set(-1.5, 13.4, -0.5);
  addInkEdges(pod1);
  const podBand = new THREE.Mesh(new THREE.CylinderGeometry(2.18, 2.18, 0.45, 16), cyanMat);
  podBand.position.set(-1.5, 14.1, -0.5);
  const pod2 = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.05, 0.9, 16), concreteMat);
  pod2.position.set(-1.5, 14.7, -0.5);
  addInkEdges(pod2);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.2, 4.6, 6), makeToon(0xef4444, gradientMap));
  antenna.position.set(-1.5, 20.1, -0.5);
  g.add(pod1, podBand, pod2, antenna);

  // Sweeping cyan Olympic tent canopy right beside the tower
  const tentMat = new THREE.MeshToonMaterial({
    color: 0x38bdf8,
    gradientMap,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });
  const peaks = [
    { x: 1.5, z: 0.8, r: 2.8, h: 2.6 },
    { x: 3.1, z: -0.9, r: 2.2, h: 2.1 },
    { x: 0.6, z: -1.6, r: 2.0, h: 1.9 },
  ];
  for (const p of peaks) {
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(p.r, p.h, 8, 1, true), tentMat);
    canopy.position.set(p.x, p.h * 0.5 + 1.0, p.z);
    addInkEdges(canopy, 35, 0.5);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, p.h + 1.5, 6), makeToon(0x334155, gradientMap));
    mast.position.set(p.x, (p.h + 1.5) * 0.5, p.z);
    g.add(canopy, mast);
  }
  return g;
}

function buildSiegestor3D(gradientMap) {
  const g = new THREE.Group();
  const stoneMat = makeToon(0xfef3c7, gradientMap);
  const trimMat = makeToon(0xf8fafc, gradientMap);
  const bronzeMat = makeToon(0xd97706, gradientMap);

  addGroundPlinth(g, 7.6, 3.8, 0xd6d3d1, gradientMap, 0.24);

  // 4 piers framing 3 triumphal arches
  const pierXs = [-2.75, -1.05, 1.05, 2.75];
  for (let i = 0; i < pierXs.length; i++) {
    const pw = i === 0 || i === 3 ? 1.1 : 0.8;
    const pier = new THREE.Mesh(new THREE.BoxGeometry(pw, 3.8, 2.4), stoneMat);
    pier.position.set(pierXs[i], 2.14, 0);
    addInkEdges(pier);
    g.add(pier);
  }
  // Upper entablature attic
  const attic = new THREE.Mesh(new THREE.BoxGeometry(7.0, 1.65, 2.55), trimMat);
  attic.position.set(0, 4.78, 0);
  addInkEdges(attic);
  // Central Bavaria quadriga silhouette in warm bronze
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.45, 1.3), stoneMat);
  base.position.set(0, 5.82, 0);
  const chariot = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 0.95), bronzeMat);
  chariot.position.set(0, 6.45, 0);
  addInkEdges(chariot);
  const statuette = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 1.1, 7), bronzeMat);
  statuette.position.set(0, 7.35, 0);
  g.add(attic, base, chariot, statuette);
  return g;
}

function buildBridgeTile3D(runAlongX, gradientMap) {
  const g = new THREE.Group();
  const stoneMat = makeToon(0xcbd5e1, gradientMap);
  const capMat = makeToon(0x94a3b8, gradientMap);
  const redMat = makeToon(0xef4444, gradientMap);
  const whiteMat = makeToon(0xf8fafc, gradientMap);
  const lampPostMat = makeToon(0x1e293b, gradientMap);
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

  const span = TILE_SIZE + 0.25;
  const sideOffset = TILE_SIZE * 0.455;

  // Under-deck stone girder skirting
  const deck = new THREE.Mesh(new THREE.BoxGeometry(span, 0.42, TILE_SIZE * 0.94), capMat);
  deck.position.y = -0.18;
  g.add(deck);

  for (const side of [-sideOffset, sideOffset]) {
    // Raised stone/steel side parapet wall
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(span, 1.1, 0.72), stoneMat);
    parapet.position.set(0, 0.55, side);
    addInkEdges(parapet);
    const coping = new THREE.Mesh(new THREE.BoxGeometry(span + 0.1, 0.24, 0.92), capMat);
    coping.position.set(0, 1.18, side);
    addInkEdges(coping);
    g.add(parapet, coping);

    // Red/white reflector posts
    for (const px of [-3.4, 0, 3.4]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.65, 0.32), px === 0 ? whiteMat : redMat);
      post.position.set(px, 1.56, side);
      addInkEdges(post);
      g.add(post);
    }

    // Classic Munich streetlamp at center of each parapet
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 2.7, 6), lampPostMat);
    pole.position.set(0, 2.45, side);
    const globe = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), glowMat);
    globe.position.set(0, 3.92, side);
    g.add(pole, globe);
  }

  if (!runAlongX) {
    g.rotation.y = Math.PI / 2;
  }
  return g;
}

function buildFillerBlockEnsemble3D(x, y, textures, gradientMap, isEdgeEast) {
  const g = new THREE.Group();
  const seed = `blk_${x}_${y}`;
  const facadeKeys = isEdgeEast
    ? ['timber_chalet', 'cream_altbau', 'terracotta']
    : ['terracotta', 'munich_ochre', 'cream_altbau', 'altrosa'];
  const roofKeys = ['roof_terracotta', 'roof_slate', 'roof_copper_green'];

  const wallA = new THREE.MeshToonMaterial({ map: textures[pick(facadeKeys, seed)], gradientMap });
  const roofA = new THREE.MeshToonMaterial({ map: textures[pick(roofKeys, `${seed}_ra`)], gradientMap });
  const wallB = new THREE.MeshToonMaterial({ map: textures[pick(facadeKeys, `${seed}_wb`)], gradientMap });
  const roofB = new THREE.MeshToonMaterial({ map: textures[pick(roofKeys, `${seed}_rb`)], gradientMap });

  addGroundPlinth(g, 8.6, 8.4, 0xd6d3d1, gradientMap, 0.2);

  const variant = hashStr(seed) % 3;
  const h1 = 4.2 + hash01(`${seed}_h1`) * 2.4;
  const h2 = 3.8 + hash01(`${seed}_h2`) * 2.2;

  if (variant === 0) {
    // Twin-house Munich Altbau ensemble
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(3.9, h1, 5.2), wallA);
    b1.position.set(-2.05, 0.2 + h1 * 0.5, -0.4);
    addInkEdges(b1);
    const r1 = new THREE.Mesh(createGableRoofGeometry(4.3, 1.8, 5.7), roofA);
    r1.position.set(-2.05, 0.2 + h1, -0.4);
    addInkEdges(r1);

    const b2 = new THREE.Mesh(new THREE.BoxGeometry(3.8, h2, 4.9), wallB);
    b2.position.set(2.0, 0.2 + h2 * 0.5, -0.2);
    addInkEdges(b2);
    const r2 = new THREE.Mesh(createHipRoofGeometry(4.2, 1.65, 5.4, 0.35), roofB);
    r2.position.set(2.0, 0.2 + h2, -0.2);
    addInkEdges(r2);

    g.add(b1, r1, b2, r2);
    addDormer(g, -2.05, 0.28 + h1, 1.35, 0, wallA, roofA);
    addChimney(g, 1.8, 0.2 + h2 + 0.3, -1.0, 1.6, gradientMap);
  } else {
    // L-shaped Munich Altbau courtyard ensemble
    const wingA = new THREE.Mesh(new THREE.BoxGeometry(7.2, h1, 3.6), wallA);
    wingA.position.set(-0.2, 0.2 + h1 * 0.5, -1.6);
    addInkEdges(wingA);
    const rA = new THREE.Mesh(createGableRoofGeometry(7.6, 1.9, 4.1), roofA);
    rA.position.set(-0.2, 0.2 + h1, -1.6);
    addInkEdges(rA);

    const wingB = new THREE.Mesh(new THREE.BoxGeometry(3.5, h2, 4.2), wallB);
    wingB.position.set(variant === 1 ? -2.05 : 1.65, 0.2 + h2 * 0.5, 1.4);
    addInkEdges(wingB);
    const rB = new THREE.Mesh(createGableRoofGeometry(4.6, 1.6, 3.9), roofB);
    rB.rotation.y = Math.PI / 2;
    rB.position.set(variant === 1 ? -2.05 : 1.65, 0.2 + h2, 1.4);
    addInkEdges(rB);

    g.add(wingA, rA, wingB, rB);
    addChimney(g, -1.6, 0.2 + h1 + 0.4, -2.0, 1.5, gradientMap);
  }

  // Tiny courtyard fence & hedge
  const fenceMat = makeToon(0x78350f, gradientMap);
  const hedgeMat = makeToon(0x16a34a, gradientMap);
  const fz = 3.65;
  const fence = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.55, 0.16), fenceMat);
  fence.position.set(variant === 1 ? 1.8 : -1.5, 0.46, fz);
  addInkEdges(fence);
  const hedge = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.78, 0.72), hedgeMat);
  hedge.position.set(variant === 1 ? 1.8 : -1.5, 0.58, fz - 0.5);
  addInkEdges(hedge, 40, 0.55);
  g.add(fence, hedge);

  g.rotation.y = (hashStr(`${seed}_rot`) % 4) * (Math.PI / 2);
  return g;
}

function buildBeachUmbrellaAndLounger(seed, gradientMap) {
  const g = new THREE.Group();
  const palettes = [
    [0xef4444, 0xf8fafc],
    [0x06b6d4, 0xfef9c3],
    [0xfacc15, 0xf8fafc],
    [0xec4899, 0xf8fafc],
  ];
  const [colA, colB] = pick(palettes, seed);
  const woodMat = makeToon(0xb45309, gradientMap);
  const towelCols = [0xfda4af, 0x6ee7b7, 0x7dd3fc, 0xfde047];
  const towelMat = makeToon(pick(towelCols, `${seed}_t`), gradientMap);

  // Casually angled umbrella
  const umb = new THREE.Group();
  const tilt = (hash01(`${seed}_ti`) - 0.5) * 0.24;
  umb.rotation.z = tilt;
  umb.rotation.x = 0.12;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 3.2, 6), woodMat);
  pole.position.y = 1.6;
  umb.add(pole);
  const segs = 8;
  for (let i = 0; i < segs; i++) {
    const theta0 = (i / segs) * Math.PI * 2;
    const wedge = new THREE.Mesh(
      new THREE.ConeGeometry(1.75, 0.72, 1, 1, false, theta0, (Math.PI * 2) / segs),
      makeToon(i % 2 === 0 ? colA : colB, gradientMap)
    );
    wedge.position.y = 3.15;
    umb.add(wedge);
  }
  const umbOutline = new THREE.Mesh(
    new THREE.RingGeometry(1.7, 1.78, 12).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: INK_HEX, side: THREE.DoubleSide })
  );
  umbOutline.position.y = 2.8;
  umb.add(umbOutline);
  g.add(umb);

  // Tiny wooden sun lounger + pastel towel beside it
  const lounger = new THREE.Group();
  lounger.position.set(1.65, 0.18, 0.4);
  lounger.rotation.y = (hash01(`${seed}_lr`) - 0.5) * 0.4;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.24, 2.25), woodMat);
  addInkEdges(frame);
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.16, 0.9), woodMat);
  back.position.set(0, 0.34, -0.82);
  back.rotation.x = 0.55;
  const towel = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 1.55), towelMat);
  towel.position.set(0, 0.16, 0.22);
  lounger.add(frame, back, towel);
  g.add(lounger);

  return g;
}

function buildWoodenPier3D(lengthTiles, gradientMap) {
  const g = new THREE.Group();
  const deckMat = makeToon(0xb45309, gradientMap);
  const postMat = makeToon(0x78350f, gradientMap);
  const totalLen = lengthTiles * TILE_SIZE;
  const pierW = 4.6;

  // Plank deck
  for (let z = 0; z < totalLen; z += 1.0) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(pierW, 0.26, 0.88), deckMat);
    plank.position.set(0, 0.65, z + 0.5);
    addInkEdges(plank, 45, 0.5);
    g.add(plank);
  }
  // Pilings & bollards
  for (let z = 1.2; z <= totalLen; z += 4.2) {
    for (const px of [-2.05, 2.05]) {
      const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 2.8, 7), postMat);
      piling.position.set(px, 0.15, z);
      addInkEdges(piling);
      g.add(piling);
    }
  }
  // Warm pier end lantern
  const lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.2, 6), makeToon(0x1e293b, gradientMap));
  lampPost.position.set(1.85, 1.75, totalLen - 0.8);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfde047 }));
  lamp.position.set(1.85, 2.95, totalLen - 0.8);
  g.add(lampPost, lamp);
  return g;
}

function buildLifeguardTower3D(gradientMap) {
  const g = new THREE.Group();
  const redMat = makeToon(0xef4444, gradientMap);
  const whiteMat = makeToon(0xf8fafc, gradientMap);

  // Diagonal stilts
  for (const sx of [-1.2, 1.2]) {
    for (const sz of [-1.2, 1.2]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.26, 3.8, 0.26), whiteMat);
      leg.position.set(sx * 0.9, 1.85, sz * 0.9);
      leg.rotation.z = sx > 0 ? 0.12 : -0.12;
      leg.rotation.x = sz > 0 ? -0.12 : 0.12;
      addInkEdges(leg);
      g.add(leg);
    }
  }
  // Deck & red/white cabin
  const deck = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.28, 3.5), whiteMat);
  deck.position.y = 3.55;
  addInkEdges(deck);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.1, 2.5), whiteMat);
  cabin.position.y = 4.75;
  addInkEdges(cabin);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.55, 2.56), redMat);
  stripe.position.y = 4.45;
  const win = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.72, 1.6), makeToon(0x38bdf8, gradientMap));
  win.position.y = 5.15;
  const roof = new THREE.Mesh(createHipRoofGeometry(3.15, 0.95, 3.15, 0.25), redMat);
  roof.position.y = 5.8;
  addInkEdges(roof);
  // Access ladder facing front (+Z)
  const ladder = new THREE.Mesh(new THREE.BoxGeometry(0.85, 3.7, 0.16), redMat);
  ladder.position.set(0, 1.82, 1.9);
  ladder.rotation.x = -0.25;
  addInkEdges(ladder);
  g.add(deck, cabin, stripe, win, roof, ladder);
  return g;
}

function findNearestClearDot(grid, targetX, targetY, blockedSet, maxRadius = 4) {
  const h = grid.length;
  const w = grid[0]?.length || 0;
  let best = null;
  let bestDist = Infinity;
  for (let dy = -maxRadius; dy <= maxRadius; dy++) {
    for (let dx = -maxRadius; dx <= maxRadius; dx++) {
      const tx = Math.round(targetX) + dx;
      const ty = Math.round(targetY) + dy;
      if (tx < 0 || ty < 0 || tx >= w || ty >= h) continue;
      if (grid[ty][tx] !== '.') continue;
      const key = `${tx},${ty}`;
      if (blockedSet.has(key)) continue;
      const dist = Math.hypot(tx + 0.5 - targetX, ty + 0.5 - targetY);
      if (dist < bestDist) {
        bestDist = dist;
        best = { x: tx, y: ty };
      }
    }
  }
  return best;
}

export function createCityIconicExtras3D(grid, textures, gradientMap, occupiedSet) {
  const tex = textures || createPopArtFacadeTextures();
  const group = new THREE.Group();
  const spinners = [];
  const bobbers = [];
  let blockHouseCount = 0;
  let treeCount = 0;

  if (!Array.isArray(grid) || grid.length === 0) {
    return { group, spinners, bobbers, blockHouseCount, treeCount };
  }

  const h = grid.length;
  const w = grid[0].length;
  const blocked = new Set(occupiedSet || []);
  const getTile = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? '~' : grid[y][x]);
  const isNear = (x, y, charSet) =>
    charSet.has(getTile(x + 1, y)) ||
    charSet.has(getTile(x - 1, y)) ||
    charSet.has(getTile(x, y + 1)) ||
    charSet.has(getTile(x, y - 1));
  const WATER_SET = new Set(['~']);

  // 1) 3D Frauenkirche at (13.85, 6.88) -> anchored cleanly on its park block (13,6)-(14,6)
  const fkPos = { x: 13.85, y: 6.42 };
  if (getTile(13, 6) === '.' && getTile(14, 6) === '.' && !blocked.has('13,6') && !blocked.has('14,6')) {
    const fk = buildFrauenkirche3D(tex, gradientMap);
    fk.position.set(fkPos.x * TILE_SIZE, 0, fkPos.y * TILE_SIZE);
    group.add(fk);
    blocked.add('13,6');
    blocked.add('14,6');
  } else {
    const alt = findNearestClearDot(grid, 13.85, 6.88, blocked, 3);
    if (alt) {
      const fk = buildFrauenkirche3D(tex, gradientMap);
      fk.position.set((alt.x + 0.5) * TILE_SIZE, 0, (alt.y + 0.5) * TILE_SIZE);
      fk.scale.setScalar(0.84);
      group.add(fk);
      blocked.add(`${alt.x},${alt.y}`);
    }
  }

  // 2) 3D Olympiaturm + sweeping cyan Olympic tent canopy near (17, 1.5) / (12, 1.5)
  const olyTile =
    findNearestClearDot(grid, 17, 1.5, blocked, 3) ||
    findNearestClearDot(grid, 12, 1.5, blocked, 3);
  if (olyTile) {
    const oly = buildOlympiaturm3D(gradientMap);
    oly.position.set((olyTile.x + 0.5) * TILE_SIZE, 0, (olyTile.y + 0.5) * TILE_SIZE);
    group.add(oly);
    blocked.add(`${olyTile.x},${olyTile.y}`);
  }

  // 3) 3D Siegestor near (16, 5)
  const sgTile =
    getTile(16, 5) === '.' && !blocked.has('16,5')
      ? { x: 16, y: 5 }
      : findNearestClearDot(grid, 16, 5, blocked, 4);
  if (sgTile) {
    const sg = buildSiegestor3D(gradientMap);
    sg.position.set((sgTile.x + 0.5) * TILE_SIZE, 0, (sgTile.y + 0.5) * TILE_SIZE);
    group.add(sg);
    blocked.add(`${sgTile.x},${sgTile.y}`);
  }

  // 4) 3D Road Bridges over every '=' water crossing tile
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (grid[y][x] !== '=') continue;
      const horiz = ROAD_CHARS.has(getTile(x - 1, y)) || ROAD_CHARS.has(getTile(x + 1, y));
      const vert = ROAD_CHARS.has(getTile(x, y - 1)) || ROAD_CHARS.has(getTile(x, y + 1));
      const runAlongX = horiz || !vert;
      const bridge = buildBridgeTile3D(runAlongX, gradientMap);
      bridge.position.set((x + 0.5) * TILE_SIZE, 0, (y + 0.5) * TILE_SIZE);
      group.add(bridge);
    }
  }

  // 5) Dense Munich City Block Filler (L-shaped & twin-house Altbau ensembles)
  for (let y = 1; y <= 14; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (getTile(x, y) !== '.') continue;
      const key = `${x},${y}`;
      if (blocked.has(key)) continue;
      if (isNear(x, y, WATER_SET)) continue; // Keep Isar riverbanks green & leafy!
      if (!isNear(x, y, ROAD_CHARS)) continue;

      // Leave occasional lush green pocket parks (~22%) so trees & city breathe
      const isEastForest = x >= 28;
      if (hash01(`fill_${x}_${y}`) < (isEastForest ? 0.52 : 0.22)) continue;

      const ens = buildFillerBlockEnsemble3D(x, y, tex, gradientMap, isEastForest);
      ens.position.set((x + 0.5) * TILE_SIZE, 0, (y + 0.5) * TILE_SIZE);
      group.add(ens);
      blocked.add(key);
      blockHouseCount++;
    }
  }

  // 6) Lush Pop-Art Tree Clusters along Isar riverbanks, parks & conifers in Deggendorf/Bayerischer Wald
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = getTile(x, y);
      if (ch !== '.' && ch !== '^') continue;
      const key = `${x},${y}`;
      if (blocked.has(key)) continue;

      const riverbank = isNear(x, y, WATER_SET);
      const isConiferZone = x >= 27 || y <= 3 || ch === '^';
      const chance = riverbank ? 0.85 : ch === '^' ? 0.9 : 0.62;
      if (hash01(`tr_${x}_${y}`) > chance) continue;

      const count = riverbank || ch === '^' ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const seed = `tree_${x}_${y}_${i}`;
        const tree = isConiferZone
          ? buildPopArtConifer(seed, gradientMap)
          : buildPopArtDeciduousTree(seed, gradientMap);
        const ox = (hash01(`tx_${seed}`) - 0.5) * (count > 1 ? 5.2 : 4.2);
        const oz = (hash01(`tz_${seed}`) - 0.5) * (count > 1 ? 5.2 : 4.2);
        tree.position.set((x + 0.5) * TILE_SIZE + ox, 0, (y + 0.5) * TILE_SIZE + oz);
        group.add(tree);
        treeCount++;
      }
    }
  }

  // 7) Algarve Beach Props (',' tiles, y >= 18)
  const beachTiles = [];
  for (let y = 18; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (grid[y][x] === ',' && !blocked.has(`${x},${y}`)) {
        beachTiles.push({ x, y });
      }
    }
  }

  let placedLifeguard = false;
  let placedPier = false;

  for (const bt of beachTiles) {
    const key = `${bt.x},${bt.y}`;
    const seed = `alg_${bt.x}_${bt.y}`;
    const southWater = getTile(bt.x, bt.y + 1) === '~';

    // Wooden pier extending south into the turquoise ocean (center bay)
    if (!placedPier && bt.y === 21 && bt.x >= 15 && bt.x <= 17 && southWater) {
      const pier = buildWoodenPier3D(2.15, gradientMap);
      pier.position.set((bt.x + 0.5) * TILE_SIZE, 0, (bt.y + 0.45) * TILE_SIZE);
      group.add(pier);
      blocked.add(key);
      placedPier = true;
      continue;
    }

    // Red-and-white lifeguard tower on central sunlit beach
    if (!placedLifeguard && bt.y === 20 && bt.x >= 15 && bt.x <= 18 && !isNear(bt.x, bt.y, ROAD_CHARS)) {
      const tower = buildLifeguardTower3D(gradientMap);
      tower.position.set((bt.x + 0.5) * TILE_SIZE, 0, (bt.y + 0.5) * TILE_SIZE);
      group.add(tower);
      blocked.add(key);
      placedLifeguard = true;
      continue;
    }

    const roll = hash01(seed);
    if (roll < 0.24) {
      const palm = buildMiniPalm(gradientMap, 0.85 + hash01(`ps_${seed}`) * 0.4);
      const ox = (hash01(`px_${seed}`) - 0.5) * 4.2;
      const oz = (hash01(`pz_${seed}`) - 0.5) * 4.2;
      palm.position.set((bt.x + 0.5) * TILE_SIZE + ox, 0, (bt.y + 0.5) * TILE_SIZE + oz);
      group.add(palm);
      treeCount++;
    } else if (bt.y >= 20 && roll >= 0.24 && roll < 0.46) {
      const set = buildBeachUmbrellaAndLounger(seed, gradientMap);
      const ox = (hash01(`ux_${seed}`) - 0.5) * 2.6;
      const oz = (hash01(`uz_${seed}`) - 0.5) * 2.6;
      set.position.set((bt.x + 0.5) * TILE_SIZE + ox, 0, (bt.y + 0.5) * TILE_SIZE + oz);
      group.add(set);
    }
  }

  // Fallback lifeguard tower if central band was occupied
  if (!placedLifeguard && beachTiles.length > 0) {
    const pickTile = beachTiles.find((t) => t.y >= 20) || beachTiles[0];
    const tower = buildLifeguardTower3D(gradientMap);
    tower.position.set((pickTile.x + 0.5) * TILE_SIZE, 0, (pickTile.y + 0.5) * TILE_SIZE);
    group.add(tower);
  }

  // Floating swim-zone buoy line bobbing gently on the Algarve ocean surface
  const buoyCount = 12;
  const buoyStartX = 9.5 * TILE_SIZE;
  const buoyEndX = 25.5 * TILE_SIZE;
  const buoyZ = 22.35 * TILE_SIZE;
  const ropePts = [];
  for (let i = 0; i < buoyCount; i++) {
    const t = i / (buoyCount - 1);
    const bx = buoyStartX + (buoyEndX - buoyStartX) * t;
    const bz = buoyZ + Math.sin(t * Math.PI) * 5.2;
    ropePts.push(new THREE.Vector3(bx, 0.22, bz));

    const buoy = new THREE.Group();
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, 10, 8),
      makeToon(i % 2 === 0 ? 0xf97316 : 0xfacc15, gradientMap)
    );
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.08, 6, 12).rotateX(Math.PI / 2),
      makeToon(0xf8fafc, gradientMap)
    );
    addInkEdges(sphere, 46, 0.5);
    buoy.add(sphere, band);
    buoy.position.set(bx, 0.26, bz);
    buoy.userData.bobPhase = i * 0.65;
    buoy.userData.bobBaseY = 0.26;
    buoy.userData.bobAmp = 0.14;
    buoy.userData.bobSpeed = 2.4;
    group.add(buoy);
    bobbers.push(buoy);
  }
  const ropeCurve = new THREE.CatmullRomCurve3(ropePts);
  const rope = new THREE.Mesh(
    new THREE.TubeGeometry(ropeCurve, 28, 0.07, 5, false),
    new THREE.MeshBasicMaterial({ color: 0xf8fafc })
  );
  group.add(rope);

  // Collect any internal animated puff discs or spinners into returned arrays
  group.traverse((obj) => {
    if (obj.userData?.spinWheel || obj.userData?.spinDish) spinners.push(obj);
    else if (obj.userData?.bobPhase !== undefined && !bobbers.includes(obj)) bobbers.push(obj);
  });

  return { group, spinners, bobbers, blockHouseCount, treeCount };
}

// ---------------------------------------------------------------------------
// 5. Charming Gable-Roofed Residential House 3D
// ---------------------------------------------------------------------------

export function createResidentialHouse3D(house, textures, gradientMap) {
  const tex = textures || createPopArtFacadeTextures();
  const props = getPropTextures();
  const g = new THREE.Group();
  const seed = String(house?.houseId || `${house?.tileX}_${house?.tileY}`);
  const region = house?.region || 'munich';

  let wallKey = 'cream_altbau';
  let roofKey = 'roof_terracotta';
  let awningTex = props.awningRedWhite;

  if (region === 'heidelberg') {
    wallKey = pick(['terracotta', 'altrosa'], seed);
    roofKey = 'roof_slate';
    awningTex = props.awningGreenWhite;
  } else if (region === 'deggendorf_wald') {
    wallKey = 'timber_chalet';
    roofKey = pick(['roof_slate', 'roof_terracotta'], seed);
    awningTex = null;
  } else if (region === 'algarve') {
    wallKey = 'algarve_white';
    roofKey = 'roof_terracotta';
    awningTex = props.awningBlueWhite;
  } else {
    wallKey = pick(['munich_ochre', 'cream_altbau', 'terracotta', 'altrosa'], seed);
    roofKey = pick(['roof_terracotta', 'roof_slate', 'roof_copper_green'], `${seed}_r`);
    awningTex = hashStr(seed) % 2 === 0 ? props.awningRedWhite : props.awningBlueWhite;
  }

  const wallMat = new THREE.MeshToonMaterial({ map: tex[wallKey], gradientMap });
  const roofMat = new THREE.MeshToonMaterial({ map: tex[roofKey], gradientMap });

  const bodyW = 4.9 + hash01(`${seed}_w`) * 0.6;
  const bodyD = 4.3 + hash01(`${seed}_d`) * 0.5;
  const bodyH = 2.6 + hash01(`${seed}_h`) * 0.7; // total with gable ≈ 4.2–5.2 units

  addGroundPlinth(g, bodyW + 0.9, bodyD + 0.9, 0xd6d3d1, gradientMap, 0.22);

  const body = new THREE.Mesh(new THREE.BoxGeometry(bodyW, bodyH, bodyD), wallMat);
  body.position.y = 0.22 + bodyH * 0.5;
  addInkEdges(body);
  g.add(body);

  const roofH = 1.65 + hash01(`${seed}_rh`) * 0.35;
  const roof = new THREE.Mesh(
    createGableRoofGeometry(bodyW + 0.65, roofH, bodyD + 0.75),
    roofMat
  );
  roof.position.y = 0.22 + bodyH;
  addInkEdges(roof);
  g.add(roof);

  if (region === 'deggendorf_wald') {
    const balcony = new THREE.Mesh(
      new THREE.BoxGeometry(bodyW * 0.68, 0.48, 0.65),
      makeToon(0x78350f, gradientMap)
    );
    balcony.position.set(0, 0.22 + bodyH * 0.68, bodyD * 0.5 + 0.3);
    addInkEdges(balcony);
    g.add(balcony);
  } else if (awningTex) {
    addFrontAwning(g, 2.2, 0.78, 1.55, bodyD * 0.5 + 0.42, awningTex, gradientMap);
  }

  addChimney(g, bodyW * 0.26, 0.22 + bodyH + roofH * 0.35, -bodyD * 0.22, 1.35, gradientMap);

  // Subtle facing towards adjacent road
  const adj = house?.adjacentRoad;
  if (adj === 'north') g.rotation.y = Math.PI;
  else if (adj === 'east') g.rotation.y = Math.PI / 2;
  else if (adj === 'west') g.rotation.y = -Math.PI / 2;

  return g;
}

// ---------------------------------------------------------------------------
// 6. Auto-Sized Crisp Pop-Art Pill Badge Sprite (ZERO Truncation!)
// ---------------------------------------------------------------------------

export function createCompactBadgeSprite(
  text,
  borderColor = '#fbbf24',
  bgColor = 'rgba(9,13,22,0.92)',
  textColor = '#f8fafc'
) {
  const label = String(text || '');
  const heightPx = 48;
  const font = '800 22px "Space Grotesk", "Inter", "Segoe UI", Arial, sans-serif';

  const measureCanvas = makeCanvas(16, 16);
  const mCtx = measureCanvas.getContext('2d');
  mCtx.font = font;
  const textW = Math.ceil(mCtx.measureText(label).width);

  const padX = 18;
  const pillW = Math.max(70, textW + padX * 2);
  const pillH = 36;
  const canvasW = pillW + 14;
  const canvas = makeCanvas(canvasW, heightPx);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvasW, heightPx);

  // Hard comic drop shadow
  ctx.fillStyle = INK_CSS;
  roundRectPath(ctx, 8, 8, pillW, pillH, 12);
  ctx.fill();

  // Main pill body
  ctx.fillStyle = bgColor;
  roundRectPath(ctx, 4, 4, pillW, pillH, 12);
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = borderColor;
  ctx.stroke();

  // Crisp centered text (no clipping / no ellipsis!)
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = textColor;
  ctx.fillText(label, 4 + pillW * 0.5, 4 + pillH * 0.5 + 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  const aspect = canvasW / heightPx;
  const worldH = 1.58;
  sprite.scale.set(worldH * aspect, worldH, 1);
  sprite.renderOrder = 25;
  sprite.userData.aspect = aspect;
  sprite.userData.baseHeight = worldH;
  sprite.userData.baseWidth = worldH * aspect;
  return sprite;
}
